import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:sensors_plus/sensors_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../storage_helper.dart';

class EarthquakeModel {
  final String date;
  final double mag;
  final double lat;
  final double lng;
  final String location;
  final double depth;
  final DateTime? originTimeUtc;

  EarthquakeModel({
    required this.date,
    required this.mag,
    required this.lat,
    required this.lng,
    required this.location,
    required this.depth,
    this.originTimeUtc,
  });

  factory EarthquakeModel.fromJson(Map<String, dynamic> json) {
    final dateStr = (json['date_time'] ?? json['date'] ?? '').toString();
    return EarthquakeModel(
      date: dateStr,
      mag: (json['mag'] as num).toDouble(),
      lat: (json['geojson']['coordinates'][1] as num).toDouble(),
      lng: (json['geojson']['coordinates'][0] as num).toDouble(),
      location: (json['title'] ?? json['lokasyon'] ?? '').toString(),
      depth: (json['depth'] as num).toDouble(),
      originTimeUtc: EarthquakeService.parseOriginTimeUtc(dateStr),
    );
  }
}

/// 3-Katmanlı Deprem Erken Uyarı Motoru:
/// 1) Kitle Kaynaklı Akıllı Telefon P-Dalgası Algılama Ağı (sensors_plus STA/LTA + Firestore)
/// 2) EMSC SeismicPortal Gerçek Zamanlı WebSocket Akışı (saniye altı itme)
/// 3) Kandilli / APRS Yedek Akışı + Gerçek Kalan S-Dalgası Süresi Hesabı
class EarthquakeService {
  static final EarthquakeService _instance = EarthquakeService._internal();
  factory EarthquakeService() => _instance;
  EarthquakeService._internal() {
    _initNotifications();
  }

  static const String _apiUrl = 'https://api.orhanaydogdu.com.tr/deprem/kandilli/live';
  static const String _emscWsUrl = 'wss://www.seismicportal.eu/standing_order/websocket';
  static const double _sWaveSpeedKmPerSec = 3.5;

  // P-dalgası sensör eşikleri (sabit duran cihaz için)
  static const double _calmAccelThreshold = 0.18; // m/s²
  static const double _pWaveSpikeThreshold = 0.48; // m/s²
  static const int _minCalmSamplesBeforeArm = 25;
  static const int _clusterMinDevices = 3;
  static const double _clusterRadiusKm = 35.0;
  static const int _clusterWindowMs = 6000;

  Timer? _monitorTimer;
  Timer? _wsReconnectTimer;
  WebSocket? _emscSocket;
  StreamSubscription? _emscSub;
  StreamSubscription<UserAccelerometerEvent>? _accelSub;
  StreamSubscription<QuerySnapshot>? _liveAlertSub;

  Position? _currentPos;
  String? _lastNotifiedDate;
  bool _isMonitoring = false;
  int _calmSampleCount = 0;
  int _consecutiveSpikes = 0;
  DateTime? _lastTriggerSentAt;
  final Set<String> _alertedEventIds = <String>{};

  final FlutterLocalNotificationsPlugin _notifications = FlutterLocalNotificationsPlugin();

  Function(double magnitude, double secondsLeft, String location, double lat, double lng)? onWarning;

  static DateTime? parseOriginTimeUtc(String raw) {
    final s = raw.trim();
    if (s.isEmpty) return null;
    try {
      // ISO-8601 (EMSC vb.)
      if (s.contains('T')) {
        return DateTime.parse(s).toUtc();
      }
      // Kandilli formatı: "2026.05.01 09:24:10" veya "2026-05-01 09:24:10" (TRT = UTC+3)
      final normalized = s.replaceAll('.', '-');
      final parts = normalized.split(RegExp(r'\s+'));
      if (parts.length >= 2) {
        final dt = DateTime.parse('${parts[0]}T${parts[1]}Z');
        return dt.subtract(const Duration(hours: 3));
      }
    } catch (_) {}
    return null;
  }

  /// Gerçek kalan S-dalgası süresini (saniye) hesaplar: (mesafe / 3.5) - geçenSüre
  static double computeRemainingWaveSeconds({
    required double distanceKm,
    required DateTime? originTimeUtc,
  }) {
    final totalTravelSec = distanceKm / _sWaveSpeedKmPerSec;
    if (originTimeUtc == null) return 0;
    final elapsedSec = DateTime.now().toUtc().difference(originTimeUtc).inMilliseconds / 1000.0;
    if (elapsedSec < 0) return totalTravelSec;
    return math.max(0.0, totalTravelSec - elapsedSec);
  }

  Future<void> _initNotifications() async {
    const android = AndroidInitializationSettings('ic_notification');
    const darwin = DarwinInitializationSettings();
    const settings = InitializationSettings(android: android, iOS: darwin);
    await _notifications.initialize(settings);
  }

  Future<void> _showNotification(String title, String body, {required String eventId}) async {
    const androidDetails = AndroidNotificationDetails(
      'earthquake_alerts',
      'Deprem Uyarıları',
      channelDescription: 'Kritik deprem erken uyarı kanalı',
      importance: Importance.max,
      priority: Priority.high,
      ticker: 'ticker',
      playSound: true,
      enableVibration: true,
      fullScreenIntent: true,
    );
    const darwinDetails = DarwinNotificationDetails();
    const platformDetails = NotificationDetails(android: androidDetails, iOS: darwinDetails);
    await _notifications.show(
      eventId.hashCode & 0x7fffffff,
      title,
      body,
      platformDetails,
    );
  }

  Future<bool> _markEventAlerted(String eventId) async {
    if (_alertedEventIds.contains(eventId)) return false;
    final prefs = await SharedPreferences.getInstance();
    await prefs.reload();
    final saved = prefs.getStringList('notified_eq_ids_v1') ?? <String>[];
    if (saved.contains(eventId)) {
      _alertedEventIds.add(eventId);
      return false;
    }
    _alertedEventIds.add(eventId);
    saved.add(eventId);
    final trimmed = saved.length > 100 ? saved.sublist(saved.length - 100) : saved;
    await prefs.setStringList('notified_eq_ids_v1', trimmed);
    return true;
  }

  Future<List<EarthquakeModel>> getRecentEarthquakes({double minMag = 4.0}) async {
    try {
      final response = await http
          .get(Uri.parse(_apiUrl))
          .timeout(const Duration(seconds: 6));
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data['status'] == true) {
          final List list = data['result'];
          return list
              .map((e) => EarthquakeModel.fromJson(e))
              .where((q) => q.mag >= minMag)
              .toList();
        }
      }
    } catch (e) {
      debugPrint('Earthquake API Error: $e');
    }
    return [];
  }

  void startMonitoring({
    required Position currentPos,
    Function(double magnitude, double secondsLeft, String location, double lat, double lng)? onWarning,
  }) {
    _currentPos = currentPos;
    if (onWarning != null) this.onWarning = onWarning;
    _isMonitoring = true;

    // 1) Kitle kaynaklı P-dalgası ivmeölçer + canlı küme dinleyici (Deprem Ağı Pro modeli)
    _startCrowdPWaveSensor();
    _listenLiveCrowdAlerts();

    // 2) EMSC gerçek zamanlı WebSocket akışı
    _connectEmscWebSocket();

    // 3) Hızlı Kandilli / APRS yedek akışı (10 sn)
    _monitorTimer?.cancel();
    _monitorTimer = Timer.periodic(const Duration(seconds: 10), (_) => _pollOfficialFeeds());
  }

  // ── KATMAN 1: Kitle Kaynaklı P-Dalgası Algılama (Deprem Ağı Pro Mimarisi) ──

  void _startCrowdPWaveSensor() {
    _accelSub?.cancel();
    _calmSampleCount = 0;
    _consecutiveSpikes = 0;

    try {
      _accelSub = userAccelerometerEventStream(
        samplingPeriod: const Duration(milliseconds: 200),
      ).listen((event) {
        final mag = math.sqrt(event.x * event.x + event.y * event.y + event.z * event.z);

        if (mag <= _calmAccelThreshold) {
          if (_calmSampleCount < _minCalmSamplesBeforeArm + 10) {
            _calmSampleCount++;
          }
          _consecutiveSpikes = 0;
          return;
        }

        // Telefon en az ~5 saniyedir sabitken ani sismik P-dalgası sıçraması geldi mi?
        if (_calmSampleCount >= _minCalmSamplesBeforeArm && mag >= _pWaveSpikeThreshold) {
          _consecutiveSpikes++;
          if (_consecutiveSpikes >= 2) {
            _calmSampleCount = 0;
            _consecutiveSpikes = 0;
            _reportLocalPWaveTrigger(mag);
          }
        } else {
          // Kullanıcı telefonu eline aldı / yürüyor -> sensör bekleme moduna dön
          _calmSampleCount = 0;
          _consecutiveSpikes = 0;
        }
      }, onError: (e) {
        debugPrint('P-Wave sensor error: $e');
      });
    } catch (e) {
      debugPrint('P-Wave sensor init error: $e');
    }
  }

  Future<void> _reportLocalPWaveTrigger(double peakAccel) async {
    final pos = _currentPos;
    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (pos == null || uid == null) return;

    final now = DateTime.now();
    if (_lastTriggerSentAt != null && now.difference(_lastTriggerSentAt!).inSeconds < 30) {
      return; // Aynı cihazdan 30 sn içinde tekrar tetikleme gönderme
    }
    _lastTriggerSentAt = now;

    final nowMs = now.toUtc().millisecondsSinceEpoch;
    try {
      await FirebaseFirestore.instance.collection('seismic_triggers').add({
        'uid': uid,
        'lat': pos.latitude,
        'lng': pos.longitude,
        'peakAccel': peakAccel,
        'clientMs': nowMs,
        'timestamp': FieldValue.serverTimestamp(),
      });

      // Son 6 saniyedeki yakın cihaz tetiklemelerini kümele
      final cutoffMs = nowMs - _clusterWindowMs;
      final recentSnap = await FirebaseFirestore.instance
          .collection('seismic_triggers')
          .where('clientMs', isGreaterThanOrEqualTo: cutoffMs)
          .get();

      final distinctUids = <String>{};
      double sumLat = 0;
      double sumLng = 0;
      double maxAccel = peakAccel;

      for (final doc in recentSnap.docs) {
        final d = doc.data();
        final otherUid = (d['uid'] ?? '').toString();
        final oLat = (d['lat'] as num?)?.toDouble();
        final oLng = (d['lng'] as num?)?.toDouble();
        if (otherUid.isEmpty || oLat == null || oLng == null) continue;

        final distKm = Geolocator.distanceBetween(pos.latitude, pos.longitude, oLat, oLng) / 1000.0;
        if (distKm <= _clusterRadiusKm && distinctUids.add(otherUid)) {
          sumLat += oLat;
          sumLng += oLng;
          final a = (d['peakAccel'] as num?)?.toDouble() ?? 0;
          if (a > maxAccel) maxAccel = a;
        }
      }

      // En az 3 farklı sabit telefon 35 km içinde 6 saniyede tetiklendiyse ANLIK ERKEN UYARI yayınla!
      if (distinctUids.length >= _clusterMinDevices) {
        final centerLat = sumLat / distinctUids.length;
        final centerLng = sumLng / distinctUids.length;
        final estMag = (4.2 + math.min(3.3, (maxAccel - 0.45) * 1.4)).clamp(4.2, 7.5);
        final bucketId = 'eew_${nowMs ~/ 20000}_${centerLat.toStringAsFixed(1)}_${centerLng.toStringAsFixed(1)}';

        await FirebaseFirestore.instance.collection('live_eew_alerts').doc(bucketId).set({
          'estimatedMag': double.parse(estMag.toStringAsFixed(1)),
          'lat': centerLat,
          'lng': centerLng,
          'location': 'ERKEN UYARI AĞI (${distinctUids.length} CİHAZ)',
          'detectedAtMs': nowMs,
          'deviceCount': distinctUids.length,
          'timestamp': FieldValue.serverTimestamp(),
        }, SetOptions(merge: true));
      }
    } catch (e) {
      debugPrint('Seismic trigger sync error: $e');
    }
  }

  void _listenLiveCrowdAlerts() {
    _liveAlertSub?.cancel();
    final startMs = DateTime.now().toUtc().millisecondsSinceEpoch - 15000;
    try {
      _liveAlertSub = FirebaseFirestore.instance
          .collection('live_eew_alerts')
          .where('detectedAtMs', isGreaterThanOrEqualTo: startMs)
          .snapshots()
          .listen((snap) async {
        for (final change in snap.docChanges) {
          if (change.type != DocumentChangeType.added) continue;
          final d = change.doc.data();
          if (d == null) continue;
          final lat = (d['lat'] as num?)?.toDouble();
          final lng = (d['lng'] as num?)?.toDouble();
          final mag = (d['estimatedMag'] as num?)?.toDouble() ?? 4.5;
          final detectedMs = (d['detectedAtMs'] as num?)?.toInt();
          final loc = (d['location'] ?? 'CANLI P-DALGASI UYARISI').toString();
          if (lat == null || lng == null || detectedMs == null) continue;

          final originUtc = DateTime.fromMillisecondsSinceEpoch(detectedMs, isUtc: true);
          await _evaluateAndTriggerAlert(
            eventId: 'crowd_${change.doc.id}',
            mag: mag,
            lat: lat,
            lng: lng,
            location: loc,
            originTimeUtc: originUtc,
            isEarlyWarningNetwork: true,
          );
        }
      }, onError: (e) {
        debugPrint('Live EEW listener error: $e');
      });
    } catch (e) {
      debugPrint('Live EEW setup error: $e');
    }
  }

  // ── KATMAN 2: EMSC SeismicPortal Gerçek Zamanlı WebSocket ─────────────────

  Future<void> _connectEmscWebSocket() async {
    if (!_isMonitoring) return;
    _wsReconnectTimer?.cancel();
    try {
      await _emscSub?.cancel();
      await _emscSocket?.close();
    } catch (_) {}

    try {
      _emscSocket = await WebSocket.connect(_emscWsUrl).timeout(const Duration(seconds: 8));
      _emscSocket!.pingInterval = const Duration(seconds: 25);

      _emscSub = _emscSocket!.listen(
        (rawMessage) async {
          try {
            final parsed = json.decode(rawMessage.toString()) as Map<String, dynamic>;
            final data = parsed['data'] as Map<String, dynamic>?;
            final props = data?['properties'] as Map<String, dynamic>?;
            if (props == null) return;

            final lat = (props['lat'] as num?)?.toDouble();
            final lng = (props['lon'] as num?)?.toDouble();
            final mag = (props['mag'] as num?)?.toDouble();
            final region = (props['flynn_region'] ?? 'TÜRKİYE / ÇEVRESİ').toString();
            final timeStr = (props['time'] ?? '').toString();
            final unid = (props['unid'] ?? timeStr).toString();
            if (lat == null || lng == null || mag == null) return;

            // Türkiye ve yakın çevresi filtresi
            if (lat < 34.0 || lat > 44.0 || lng < 24.0 || lng > 46.0) return;
            if (mag < 4.0) return;

            final originUtc = parseOriginTimeUtc(timeStr);
            await _evaluateAndTriggerAlert(
              eventId: 'emsc_$unid',
              mag: mag,
              lat: lat,
              lng: lng,
              location: region,
              originTimeUtc: originUtc,
              isEarlyWarningNetwork: false,
            );
          } catch (_) {}
        },
        onError: (_) => _scheduleWsReconnect(),
        onDone: () => _scheduleWsReconnect(),
      );
    } catch (e) {
      debugPrint('EMSC WebSocket error: $e');
      _scheduleWsReconnect();
    }
  }

  void _scheduleWsReconnect() {
    if (!_isMonitoring) return;
    _wsReconnectTimer?.cancel();
    _wsReconnectTimer = Timer(const Duration(seconds: 15), () {
      if (_isMonitoring) _connectEmscWebSocket();
    });
  }

  // ── KATMAN 3: Kandilli & APRS Yedek Akışı ─────────────────────────────────

  Future<void> _pollOfficialFeeds() async {
    if (!_isMonitoring) return;
    final quakes = await getRecentEarthquakes();
    final aprsQuakes = await getAprsTacticalFeed();
    final allQuakes = [...quakes, ...aprsQuakes];

    if (allQuakes.isEmpty) return;
    allQuakes.sort((a, b) => b.date.compareTo(a.date));

    if (_lastNotifiedDate == null) {
      _lastNotifiedDate = allQuakes.first.date;
      return;
    }

    for (final quake in allQuakes) {
      if (quake.date.compareTo(_lastNotifiedDate!) <= 0) break;
      if (quake.mag < 4.0) continue;

      await _evaluateAndTriggerAlert(
        eventId: 'official_${quake.date}_${quake.mag}',
        mag: quake.mag,
        lat: quake.lat,
        lng: quake.lng,
        location: quake.location,
        originTimeUtc: quake.originTimeUtc,
        isEarlyWarningNetwork: false,
      );
    }

    if (allQuakes.first.date.compareTo(_lastNotifiedDate!) > 0) {
      _lastNotifiedDate = allQuakes.first.date;
    }
  }

  Future<void> _evaluateAndTriggerAlert({
    required String eventId,
    required double mag,
    required double lat,
    required double lng,
    required String location,
    required DateTime? originTimeUtc,
    required bool isEarlyWarningNetwork,
  }) async {
    final pos = _currentPos;
    if (pos == null) return;

    // 3 dakikadan eski katalog depremleri için sahte erken uyarı sayacı açma
    if (originTimeUtc != null) {
      final ageSec = DateTime.now().toUtc().difference(originTimeUtc).inSeconds;
      if (ageSec > 180) return;
    }

    final shouldNotify = await _markEventAlerted(eventId);
    if (!shouldNotify) return;

    final double minMag = await StorageHelper.getEqMinMag();
    final double maxDist = await StorageHelper.getEqMaxDist();
    final bool generalEnabled = await StorageHelper.getEqGeneralNotif();

    final double distKm = Geolocator.distanceBetween(pos.latitude, pos.longitude, lat, lng) / 1000.0;
    final double remainingSec = computeRemainingWaveSeconds(
      distanceKm: distKm,
      originTimeUtc: originTimeUtc,
    );

    if (generalEnabled && mag >= 4.0) {
      final subtitle = remainingSec > 0
          ? '$location • M${mag.toStringAsFixed(1)} (~${remainingSec.ceil()} sn)'
          : '$location • M${mag.toStringAsFixed(1)}';
      await _showNotification(
        isEarlyWarningNetwork ? '🚨 DEPREM ERKEN UYARISI' : 'Deprem Bildirimi (M4.0+)',
        subtitle,
        eventId: eventId,
      );
    }

    if (mag >= minMag && distKm < maxDist) {
      if (!generalEnabled) {
        final body = remainingSec > 0
            ? 'M${mag.toStringAsFixed(1)} • $location • S-dalgasına ~${remainingSec.ceil()} sn!'
            : 'M${mag.toStringAsFixed(1)} • $location';
        await _showNotification('🚨 KRİTİK DEPREM UYARISI', body, eventId: eventId);
      }
      onWarning?.call(mag, remainingSec, location, lat, lng);
    }
  }

  Future<List<EarthquakeModel>> getAprsTacticalFeed() async {
    try {
      final apiKey = await StorageHelper.getAprsApiKey();
      if (apiKey.isEmpty) return [];
      final url = 'https://api.aprs.fi/api/get?name=AFAD,KANDILLI&what=loc&apikey=$apiKey&format=json';
      final response = await http.get(Uri.parse(url)).timeout(const Duration(seconds: 6));

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data['result'] == 'ok' && data['entries'] != null) {
          final List entries = data['entries'];
          return entries.map((e) {
            final comment = (e['comment'] ?? '').toString();
            double mag = 0.0;
            final magMatch = RegExp(r'(?:M|MAG)\s*(\d+\.\d+)').firstMatch(comment.toUpperCase());
            if (magMatch != null) mag = double.tryParse(magMatch.group(1) ?? '0.0') ?? 0.0;
            final epochSec = int.tryParse(e['time'].toString()) ?? 0;
            final originUtc = DateTime.fromMillisecondsSinceEpoch(epochSec * 1000, isUtc: true);

            return EarthquakeModel(
              date: originUtc.toIso8601String(),
              mag: mag,
              lat: double.parse(e['lat'].toString()),
              lng: double.parse(e['lng'].toString()),
              location: '[APRS] ${e['name']}: $comment',
              depth: 0.0,
              originTimeUtc: originUtc,
            );
          }).toList();
        }
      }
    } catch (e) {
      debugPrint('APRS Error: $e');
    }
    return [];
  }

  void stopMonitoring() {
    _isMonitoring = false;
    _monitorTimer?.cancel();
    _wsReconnectTimer?.cancel();
    _accelSub?.cancel();
    _liveAlertSub?.cancel();
    _emscSub?.cancel();
    try {
      _emscSocket?.close();
    } catch (_) {}
  }
}
