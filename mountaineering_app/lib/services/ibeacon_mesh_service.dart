import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'package:flutter/services.dart';

class IBeaconDevice {
  final String uuid;
  final int major;
  final int minor;
  final int rssi;
  final String proximity;

  const IBeaconDevice({
    required this.uuid,
    required this.major,
    required this.minor,
    required this.rssi,
    required this.proximity,
  });

  String get id => '$uuid:$major:$minor';

  /// RSSI bazlı tahmini mesafe (metre) - Sıcak/Soğuk Radarı
  double get estimatedMeters {
    if (rssi >= 0 || rssi <= -100) return 99.0;
    const int txPower = -59;
    final double ratio = (txPower - rssi) / (10.0 * 2.4);
    return double.parse(pow(10, ratio).toStringAsFixed(1));
  }

  /// Sıcak / Soğuk Radar Durumu
  String get radarZoneLabel {
    final m = estimatedMeters;
    if (m <= 2.5) return '🔥 ÇOK SICAK (~${m}m)';
    if (m <= 8.0) return '🟠 SICAK (~${m}m)';
    if (m <= 20.0) return '🟡 ILIK (~${m}m)';
    return '🔵 SOĞUK (~${m}m)';
  }

  String get displayName => 'ROTA+ iBeacon #$minor • $radarZoneLabel';

  factory IBeaconDevice.fromMap(Map<dynamic, dynamic> map) {
    return IBeaconDevice(
      uuid: (map['uuid'] ?? '').toString(),
      major: (map['major'] as num?)?.toInt() ?? 0,
      minor: (map['minor'] as num?)?.toInt() ?? 0,
      rssi: (map['rssi'] as num?)?.toInt() ?? -100,
      proximity: (map['proximity'] ?? 'unknown').toString(),
    );
  }
}

/// Apple CoreLocation + CoreBluetooth iBeacon mesh service for iOS.
class IBeaconMeshService {
  static const String meshUuid = 'E2C56DB5-DFFB-48D2-B060-D0F5A71096E0';
  static const MethodChannel _channel =
      MethodChannel('com.rotaplus.emniyetteyim/ibeacon');
  static const EventChannel _eventChannel =
      EventChannel('com.rotaplus.emniyetteyim/ibeacon_events');

  StreamSubscription<dynamic>? _sub;
  final StreamController<List<IBeaconDevice>> _beaconsController =
      StreamController<List<IBeaconDevice>>.broadcast();

  Stream<List<IBeaconDevice>> get beaconsStream => _beaconsController.stream;

  Future<bool> startRanging({String uuid = meshUuid}) async {
    if (!Platform.isIOS) return false;
    try {
      _sub ??= _eventChannel.receiveBroadcastStream().listen((event) {
        if (event is List) {
          final devices = event
              .whereType<Map>()
              .map((m) => IBeaconDevice.fromMap(m))
              .toList();
          _beaconsController.add(devices);
        }
      }, onError: (_) {});

      final res = await _channel.invokeMethod<bool>('startRanging', {
        'uuid': uuid,
      });
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<void> stopRanging() async {
    if (!Platform.isIOS) return;
    try {
      await _channel.invokeMethod('stopRanging');
    } catch (_) {}
  }

  Future<bool> startAdvertising({
    String uuid = meshUuid,
    int major = 1,
    int minor = 101,
  }) async {
    if (!Platform.isIOS) return false;
    try {
      final res = await _channel.invokeMethod<bool>('startAdvertising', {
        'uuid': uuid,
        'major': major,
        'minor': minor,
      });
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<void> stopAdvertising() async {
    if (!Platform.isIOS) return;
    try {
      await _channel.invokeMethod('stopAdvertising');
    } catch (_) {}
  }

  void dispose() {
    _sub?.cancel();
    _sub = null;
    _beaconsController.close();
  }
}
