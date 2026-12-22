import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';
import 'package:battery_plus/battery_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:torch_light/torch_light.dart';

/// 1. Otomatik Düşme / Çarpma Algılama (İvmeölçer)
class FallDetectionService {
  StreamSubscription<AccelerometerEvent>? _sub;
  DateTime? _lastTrigger;
  bool _isRunning = false;
  int _consecutiveHighG = 0;

  bool get isRunning => _isRunning;

  void start({required void Function() onFallDetected}) {
    if (_isRunning) return;
    _isRunning = true;
    _consecutiveHighG = 0;
    _sub = accelerometerEventStream().listen((event) {
      final double magnitude = sqrt(
        event.x * event.x + event.y * event.y + event.z * event.z,
      );
      // ~20.0G+ (196.1 m/s^2) ardışık ani darbe eşiği (tekil hafif sarsıntıları filtreler)
      if (magnitude > 196.1) {
        _consecutiveHighG++;
        if (_consecutiveHighG >= 2) {
          _consecutiveHighG = 0;
          final now = DateTime.now();
          if (_lastTrigger == null ||
              now.difference(_lastTrigger!).inSeconds > 20) {
            _lastTrigger = now;
            onFallDetected();
          }
        }
      } else {
        _consecutiveHighG = 0;
      }
    }, onError: (_) {});
  }

  void stop() {
    _sub?.cancel();
    _sub = null;
    _consecutiveHighG = 0;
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

  Uint8List _buildSirenWavBytes({int durationMs = 1200}) {
    const int sampleRate = 44100;
    final int numSamples = (sampleRate * durationMs) ~/ 1000;
    final int dataSize = numSamples * 2;
    final ByteData bd = ByteData(44 + dataSize);

    bd.setUint8(0, 0x52); bd.setUint8(1, 0x49); bd.setUint8(2, 0x46); bd.setUint8(3, 0x46);
    bd.setUint32(4, 36 + dataSize, Endian.little);
    bd.setUint8(8, 0x57); bd.setUint8(9, 0x41); bd.setUint8(10, 0x56); bd.setUint8(11, 0x45);
    bd.setUint8(12, 0x66); bd.setUint8(13, 0x6D); bd.setUint8(14, 0x74); bd.setUint8(15, 0x20);
    bd.setUint32(16, 16, Endian.little);
    bd.setUint16(20, 1, Endian.little);
    bd.setUint16(22, 1, Endian.little);
    bd.setUint32(24, sampleRate, Endian.little);
    bd.setUint32(28, sampleRate * 2, Endian.little);
    bd.setUint16(32, 2, Endian.little);
    bd.setUint16(34, 16, Endian.little);
    bd.setUint8(36, 0x64); bd.setUint8(37, 0x61); bd.setUint8(38, 0x74); bd.setUint8(39, 0x61);
    bd.setUint32(40, dataSize, Endian.little);

    for (int i = 0; i < numSamples; i++) {
      final double t = i / sampleRate;
      final double freq = (i < numSamples ~/ 2) ? 960.0 : 720.0;
      final double sample = sin(2 * pi * freq * t);
      bd.setInt16(44 + i * 2, (sample * 32000).toInt(), Endian.little);
    }
    return bd.buffer.asUint8List();
  }

  Future<void> start() async {
    if (_isActive) return;
    _isActive = true;

    // Sesli düdük / siren döngüsü (16-bit PCM WAV)
    try {
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/rescue_siren.wav');
      if (!await file.exists()) {
        await file.writeAsBytes(_buildSirenWavBytes());
      }
      await _audioPlayer.setFilePath(file.path);
      await _audioPlayer.setVolume(1.0);
      await _audioPlayer.setLoopMode(LoopMode.one);
      _audioPlayer.play();
    } catch (e) {
      debugPrint('RescueBeacon audio error: $e');
    }

    // Görsel SOS Mors kodu flaş döngüsü kaldırıldı (yalnızca ses)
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
  }

  void dispose() {
    stop();
    _audioPlayer.dispose();
  }
}
