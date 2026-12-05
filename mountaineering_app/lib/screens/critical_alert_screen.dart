import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:just_audio/just_audio.dart';
import 'package:vibration/vibration.dart';
import 'package:animate_do/animate_do.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/tactical_styles.dart';

class CriticalAlertScreen extends StatefulWidget {
  final double magnitude;
  final double secondsLeft;
  final String location;
  final double lat;
  final double lng;

  const CriticalAlertScreen({
    Key? key,
    required this.magnitude,
    required this.secondsLeft,
    required this.location,
    required this.lat,
    required this.lng,
  }) : super(key: key);

  @override
  State<CriticalAlertScreen> createState() => _CriticalAlertScreenState();
}

class _CriticalAlertScreenState extends State<CriticalAlertScreen> {
  late Timer _timer;
  late double _remainingSeconds;
  final AudioPlayer _audioPlayer = AudioPlayer();
  bool _isAlarmStopped = false;
  bool _showSafetyCheck = false;

  @override
  void initState() {
    super.initState();
    _remainingSeconds = widget.secondsLeft;
    _startCountdown();
    _playAlarm();
  }

  void _startCountdown() {
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_remainingSeconds > 0) {
        setState(() {
          _remainingSeconds--;
        });
      } else {
        _timer.cancel();
        if (mounted) {
          setState(() => _showSafetyCheck = true);
        }
      }
    });
  }

  Future<void> _playAlarm() async {
    await _audioPlayer.setLoopMode(LoopMode.one);
    await _audioPlayer.setAsset('assets/audio/siren.mp3');
    _audioPlayer.play();
    
    if (await Vibration.hasVibrator() ?? false) {
      Vibration.vibrate(pattern: [500, 500, 500, 500], repeat: 0);
    }
  }

  void _stopAlarm() {
    _audioPlayer.stop();
    Vibration.cancel();
    setState(() {
      _isAlarmStopped = true;
      _showSafetyCheck = true;
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    _audioPlayer.dispose();
    Vibration.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: TacticalStyles.kSurface,
      body: Stack(
        children: [
          // Background Glow
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  colors: [
                    TacticalStyles.kErrorContainer.withOpacity(0.25),
                    Colors.transparent,
                  ],
                  radius: 0.8,
                ),
              ),
            ),
          ),

          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
              child: Column(
                children: [
                  // Header
                  FadeInDown(
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                          decoration: BoxDecoration(
                            color: TacticalStyles.kErrorContainer,
                            borderRadius: BorderRadius.circular(30),
                            border: Border.all(color: TacticalStyles.kError, width: 2),
                          ),
                          child: const Text(
                            'KRİTİK DEPREM UYARISI',
                            style: TextStyle(
                              fontFamily: 'Helvetica',
                              fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                              fontFeatures: [FontFeature.tabularFigures()],
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 1.5,
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          widget.location.toUpperCase(),
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: 'Helvetica',
                            fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                            fontFeatures: [FontFeature.tabularFigures()],
                            color: TacticalStyles.kOnSurfaceVariant,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            height: 1.3,
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 18),

                  // Magnitude & Timer
                  Pulse(
                    infinite: true,
                    child: Container(
                      width: 186,
                      height: 186,
                      decoration: BoxDecoration(
                        color: TacticalStyles.kSurfaceLow,
                        shape: BoxShape.circle,
                        border: Border.all(color: TacticalStyles.kError, width: 4),
                        boxShadow: [
                          BoxShadow(
                            color: TacticalStyles.kErrorContainer.withOpacity(0.35),
                            blurRadius: 24,
                            spreadRadius: 6,
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            'M ${widget.magnitude.toStringAsFixed(1)}',
                            style: const TextStyle(
                              fontFamily: 'Helvetica',
                              fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                              fontFeatures: [FontFeature.tabularFigures()],
                              color: TacticalStyles.kOnSurface,
                              fontSize: 42,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const Divider(color: TacticalStyles.kOutlineVariant, indent: 42, endIndent: 42),
                          Text(
                            _remainingSeconds > 0
                                ? '${_remainingSeconds.ceil()} sn'
                                : 'DALGA ULAŞTI',
                            style: TextStyle(
                              fontFamily: 'Helvetica',
                              fontFamilyFallback: const ['Helvetica Neue', 'Arial', 'sans-serif'],
                              fontFeatures: const [FontFeature.tabularFigures()],
                              color: _remainingSeconds > 0
                                  ? TacticalStyles.kPrimaryContainer
                                  : TacticalStyles.kError,
                              fontSize: _remainingSeconds > 0 ? 24 : 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _remainingSeconds > 0 ? 'S-DALGASI VARIŞ' : 'ÇÖK • KAPAN • TUTUN',
                            style: const TextStyle(
                              color: TacticalStyles.kOnSurfaceVariant,
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 18),

                  // Map Preview (CARTO Dark Matter + Esri fallback — 403 hatası yok)
                  Expanded(
                    child: Container(
                      width: double.infinity,
                      decoration: BoxDecoration(
                        color: TacticalStyles.kSurfaceLowest,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: TacticalStyles.kOutlineVariant, width: 1),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: FlutterMap(
                        options: MapOptions(
                          initialCenter: LatLng(widget.lat, widget.lng),
                          initialZoom: 8.0,
                        ),
                        children: [
                          TileLayer(
                            urlTemplate: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
                            fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                            userAgentPackageName: 'com.rotaplus.emniyetteyim',
                          ),
                          CircleLayer(
                            circles: [
                              CircleMarker(
                                point: LatLng(widget.lat, widget.lng),
                                radius: 50000,
                                useRadiusInMeter: true,
                                color: TacticalStyles.kErrorContainer.withOpacity(0.22),
                                borderColor: TacticalStyles.kError,
                                borderStrokeWidth: 2,
                              ),
                            ],
                          ),
                          MarkerLayer(
                            markers: [
                              Marker(
                                point: LatLng(widget.lat, widget.lng),
                                width: 64,
                                height: 64,
                                child: Pulse(
                                  infinite: true,
                                  child: const Icon(
                                    Icons.stars,
                                    color: TacticalStyles.kError,
                                    size: 36,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 18),

                  // Action Buttons
                  Column(
                    children: [
                      if (_showSafetyCheck)
                        FadeInUp(
                          child: Column(
                            children: [
                              const Text(
                                'DURUMUNUZ NEDİR?',
                                style: TextStyle(
                                  fontFamily: 'Helvetica',
                                  fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                                  fontFeatures: [FontFeature.tabularFigures()],
                                  color: TacticalStyles.kOnSurface,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                ),
                              ),
                              const SizedBox(height: 12),
                              Row(
                                children: [
                                  Expanded(
                                    child: ElevatedButton.icon(
                                      onPressed: () => _updateSafetyStatus('safe'),
                                      icon: const Icon(Icons.check_circle),
                                      label: const Text('GÜVENDEYİM'),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: TacticalStyles.kTertiaryContainer,
                                        foregroundColor: Colors.white,
                                        padding: const EdgeInsets.symmetric(vertical: 14),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: ElevatedButton.icon(
                                      onPressed: () => _updateSafetyStatus('assistance_needed'),
                                      icon: const Icon(Icons.warning),
                                      label: const Text('YARDIM LAZIM'),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: TacticalStyles.kPrimaryContainer,
                                        foregroundColor: Colors.white,
                                        padding: const EdgeInsets.symmetric(vertical: 14),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                            ],
                          ),
                        ),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => Navigator.pop(context),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: TacticalStyles.kOnSurface,
                                side: const BorderSide(color: TacticalStyles.kOutlineVariant),
                                padding: const EdgeInsets.symmetric(vertical: 15),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              ),
                              child: const Text('KAPAT'),
                            ),
                          ),
                          const SizedBox(width: 16),
                          if (!_isAlarmStopped)
                            Expanded(
                              child: ElevatedButton(
                                onPressed: _stopAlarm,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: TacticalStyles.kErrorContainer,
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(vertical: 15),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                ),
                                child: const Text('ALARMI DURDUR'),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _updateSafetyStatus(String status) async {
    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (uid == null) return;
    
    await FirebaseFirestore.instance.collection('users').doc(uid).update({
      'safety_status': status,
      'last_safety_update': FieldValue.serverTimestamp(),
    });
    
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(status == 'safe' ? 'Durumunuz "Güvende" olarak güncellendi.' : 'Yardım çağrınız ekibe iletildi!'),
          backgroundColor: status == 'safe' ? Colors.green : Colors.orange,
        ),
      );
      if (status == 'safe') {
        Navigator.pop(context);
      }
    }
  }
}
