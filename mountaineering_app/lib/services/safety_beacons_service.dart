import 'dart:async';
import 'dart:math';
import 'package:battery_plus/battery_plus.dart';
import 'package:just_audio/just_audio.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:torch_light/torch_light.dart';

/// 1. Otomatik Düşme / Çarpma Algılama (İvmeölçer)
class FallDetectionService {
  StreamSubscription<AccelerometerEvent>? _sub;
  DateTime? _lastTrigger;
  bool _isRunning = false;

  bool get isRunning => _isRunning;

  void start({required void Function() onFallDetected}) {
    if (_isRunning) return;
    _isRunning = true;
    _sub = accelerometerEventStream().listen((event) {
      final double magnitude = sqrt(
        event.x * event.x + event.y * event.y + event.z * event.z,
      );
      // ~2.7G+ ani çarpma eşiği (normal yerçekimi ~9.81 m/s^2)
      if (magnitude > 26.5) {
        final now = DateTime.now();
        if (_lastTrigger == null ||
            now.difference(_lastTrigger!).inSeconds > 20) {
          _lastTrigger = now;
          onFallDetected();
        }
      }
    }, onError: (_) {});
  }

  void stop() {
    _sub?.cancel();
    _sub = null;
    _isRunning = false;
  }
}

/// 2. Düşük Pil "Son Konum Mührü" (%5 ve altı)
class LowBatterySealService {
  final Battery _battery = Battery();
  Timer? _timer;
  bool _sealedThisSession = false;

  void start({required void Function(int level) onLowBatterySeal}) {
    _timer?.cancel();
    _check(onLowBatterySeal);
    _timer = Timer.periodic(const Duration(minutes: 1), (_) {
      _check(onLowBatterySeal);
    });
  }

  Future<void> _check(void Function(int level) onLowBatterySeal) async {
    if (_sealedThisSession) return;
    try {
      final level = await _battery.batteryLevel;
      final state = await _battery.batteryState;
      if (level <= 5 && state != BatteryState.charging) {
        _sealedThisSession = true;
        onLowBatterySeal(level);
      }
    } catch (_) {}
  }

  void resetSession() {
    _sealedThisSession = false;
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
  }
}

/// 3. Sesli & Görsel Kurtarma İşaretçisi (Flaş SOS Mors + Düdük)
class RescueBeaconService {
  final AudioPlayer _audioPlayer = AudioPlayer();
  bool _isActive = false;
  bool _loopRunning = false;

  bool get isActive => _isActive;

  Future<void> start() async {
    if (_isActive) return;
    _isActive = true;

    // Sesli düdük / siren döngüsü
    try {
      await _audioPlayer.setAsset('assets/audio/sos_siren.mp3');
      await _audioPlayer.setLoopMode(LoopMode.one);
      _audioPlayer.play();
    } catch (_) {}

    // Görsel SOS Mors kodu flaş döngüsü (... --- ...)
    _runMorseFlashLoop();
  }

  Future<void> _runMorseFlashLoop() async {
    if (_loopRunning) return;
    _loopRunning = true;
    const List<int> sosPatternMs = [
      180, 150, 180, 150, 180, 350, // S (...)
      500, 150, 500, 150, 500, 350, // O (---)
      180, 150, 180, 150, 180, 900, // S (...)
    ];

    while (_isActive) {
      for (int i = 0; i < sosPatternMs.length; i++) {
        if (!_isActive) break;
        final bool on = i % 2 == 0;
        try {
          if (on) {
            await TorchLight.enableTorch();
          } else {
            await TorchLight.disableTorch();
          }
        } catch (_) {}
        await Future.delayed(Duration(milliseconds: sosPatternMs[i]));
      }
    }

    try {
      await TorchLight.disableTorch();
    } catch (_) {}
    _loopRunning = false;
  }

  Future<void> stop() async {
    _isActive = false;
    try {
      await _audioPlayer.stop();
    } catch (_) {}
    try {
      await TorchLight.disableTorch();
    } catch (_) {}
  }

  void dispose() {
    stop();
    _audioPlayer.dispose();
  }
}
