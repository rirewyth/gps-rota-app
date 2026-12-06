import 'dart:io';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_state.dart';

class LocationPermissionHelper {
  static const String kCachedLastLatKey = 'cached_last_lat';
  static const String kCachedLastLngKey = 'cached_last_lng';
  static const Duration _kCacheMinInterval = Duration(minutes: 3);
  static const double _kCacheMinDistanceMeters = 250.0;

  static Future<LocationPermission>? _pendingRequest;
  static DateTime? _lastCachedAt;
  static double? _lastCachedLat;
  static double? _lastCachedLng;

  /// Checks whether location services are enabled and foreground/always
  /// location permission is already granted without showing any dialog.
  static Future<bool> hasLocationPermission() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return false;
      final permission = await Geolocator.checkPermission();
      return permission == LocationPermission.whileInUse ||
          permission == LocationPermission.always;
    } catch (_) {
      return false;
    }
  }

  /// Caches the most recent foreground location fix into SharedPreferences
  /// (`cached_last_lat`, `cached_last_lng`) for background services that do not
  /// read GPS directly. Always writes on the first fix, then throttles writes
  /// to at least 3 minutes or >= 250 meters of movement.
  static Future<void> cacheLastKnownLocation(double lat, double lng) async {
    if (!lat.isFinite || !lng.isFinite || (lat == 0.0 && lng == 0.0)) return;

    final now = DateTime.now();
    final isFirstFix =
        _lastCachedAt == null || _lastCachedLat == null || _lastCachedLng == null;

    if (!isFirstFix) {
      final elapsed = now.difference(_lastCachedAt!);
      final movedMeters = Geolocator.distanceBetween(
        _lastCachedLat!,
        _lastCachedLng!,
        lat,
        lng,
      );
      if (elapsed < _kCacheMinInterval &&
          movedMeters < _kCacheMinDistanceMeters) {
        return;
      }
    }

    _lastCachedAt = now;
    _lastCachedLat = lat;
    _lastCachedLng = lng;

    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setDouble(kCachedLastLatKey, lat);
      await prefs.setDouble(kCachedLastLngKey, lng);
    } catch (e) {
      debugPrint('LocationPermissionHelper cache error: $e');
    }
  }

  /// Single-flight location permission check and request so concurrent callers
  /// never stack multiple disclosure or OS permission dialogs.
  static Future<LocationPermission> checkAndRequestLocationPermission(
    BuildContext context,
  ) {
    final inFlight = _pendingRequest;
    if (inFlight != null) {
      return inFlight;
    }

    final future = _checkAndRequestInternal(context);
    _pendingRequest = future;
    future.whenComplete(() {
      if (identical(_pendingRequest, future)) {
        _pendingRequest = null;
      }
    });
    return future;
  }

  static Future<LocationPermission> _checkAndRequestInternal(
    BuildContext context,
  ) async {
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      return LocationPermission.denied;
    }

    LocationPermission permission = await Geolocator.checkPermission();

    if (permission == LocationPermission.denied) {
      if (!context.mounted) {
        return LocationPermission.denied;
      }
      final bool? agreed = await _showProminentDisclosure(context);

      if (agreed == true) {
        permission = await Geolocator.requestPermission();
      } else {
        return LocationPermission.denied;
      }
    }

    return permission;
  }

  /// iOS'a özel: Yalnızca kullanıcı Hareketsizlik Sensörü için arka planda çalışmayı
  /// onayladığında "Her Zaman İzin Ver" (Always) konum iznini ister.
  static Future<LocationPermission> requestIosBackgroundLocationPermission(
    BuildContext context,
  ) async {
    if (!Platform.isIOS) {
      return Geolocator.checkPermission();
    }
    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied && context.mounted) {
      permission = await checkAndRequestLocationPermission(context);
    }
    if (permission == LocationPermission.whileInUse && context.mounted) {
      final bool? alwaysAgreed = await _showAlwaysLocationDisclosure(context);
      if (alwaysAgreed == true) {
        permission = await Geolocator.requestPermission();
      }
    }
    return permission;
  }

  static Future<bool?> _showProminentDisclosure(BuildContext context) {
    final bool isEn = AppState.localeNotifier.value.languageCode == 'en';

    final String title = isEn ? 'Location Access' : 'Konum Erişimi';
    final String body = isEn
        ? 'ROTA+ collects your location data to enable live route recording, team radar location sharing, and emergency (SOS) tracking.\n\n'
            'Location access is used only while you are using the app and during active tracking sessions that you start (shown with a persistent notification). On Android, location is not collected when the app is closed.\n\n'
            'Your location data is used strictly for safety and tracking features and is never used for advertising. You can manage or revoke this permission anytime in device settings.'
        : 'ROTA+, canlı rota kaydı, ekip radarı konum paylaşımı ve acil durum (SOS) takibi özelliklerini çalıştırmak için konum verilerinizi toplar.\n\n'
            'Konum erişimi yalnızca uygulamayı kullanırken ve sizin başlattığınız aktif takip oturumları sırasında (kalıcı bildirim gösterilerek) çalışır; Android cihazlarda uygulama kapalıyken konum verisi toplanmaz.\n\n'
            'Konum verileriniz yalnızca güvenlik ve takip özellikleri için kullanılır; reklam amacıyla kesinlikle kullanılmaz. İstediğiniz zaman cihaz ayarlarından kapatabilirsiniz.';
    final String declineLabel = isEn ? 'Not Now' : 'Şimdi Değil';
    final String agreeLabel =
        isEn ? 'Agree and Continue' : 'Kabul Et ve Devam Et';

    return showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, result) {
          if (!didPop && ctx.mounted) {
            Navigator.pop(ctx, false);
          }
        },
        child: AlertDialog(
          backgroundColor: const Color(0xFF141414),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          title: Row(
            children: [
              const Icon(Icons.location_on, color: Color(0xFFFF6B00)),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          content: SingleChildScrollView(
            child: Text(
              body,
              style: const TextStyle(
                color: Colors.white70,
                height: 1.5,
                fontSize: 14,
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(
                declineLabel,
                style: const TextStyle(color: Colors.white60),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFF6B00),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(
                agreeLabel,
                style: const TextStyle(
                  color: Colors.black,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// iOS'a özel: Arka planda konum için "Her Zaman İzin Ver" diyaloğu
  static Future<bool?> _showAlwaysLocationDisclosure(BuildContext context) {
    final bool isEn = AppState.localeNotifier.value.languageCode == 'en';

    final String title =
        isEn ? 'Background Location Access' : 'Arka Plan Konum İzni';
    final String body = isEn
        ? 'To keep active route recording, team radar, and emergency (SOS) tracking running while your phone is locked or in your pocket:\n\n'
            'Select "Always Allow" in the next prompt or device settings.\n\n'
            'Location data is used only for your active safety and tracking features and is never used for advertising.'
        : 'Rota kaydı, ekip radarı ve acil durum (SOS) takibinin telefonunuz cebinizdeyken veya ekran kilitliyken kesintisiz çalışması için:\n\n'
            'Açılan ekranda konum iznini "Her Zaman İzin Ver" olarak seçebilirsiniz.\n\n'
            'Konum verileriniz yalnızca güvenlik ve takip özellikleri için kullanılır; reklam amacıyla kullanılmaz.';
    final String declineLabel = isEn ? 'Not Now' : 'Şimdi Değil';
    final String agreeLabel =
        isEn ? 'Agree and Continue' : 'Kabul Et ve Devam Et';

    return showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, result) {
          if (!didPop && ctx.mounted) {
            Navigator.pop(ctx, false);
          }
        },
        child: AlertDialog(
          backgroundColor: const Color(0xFF141414),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          title: Row(
            children: [
              const Icon(Icons.shield_outlined, color: Color(0xFFFF6B00)),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          content: SingleChildScrollView(
            child: Text(
              body,
              style: const TextStyle(
                color: Colors.white70,
                height: 1.6,
                fontSize: 14,
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(
                declineLabel,
                style: const TextStyle(color: Colors.white60),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFF6B00),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(
                agreeLabel,
                style: const TextStyle(
                  color: Colors.black,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
