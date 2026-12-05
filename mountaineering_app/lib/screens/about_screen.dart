import 'package:flutter/material.dart';
import 'legal_screen.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:package_info_plus/package_info_plus.dart';
import '../services/tactical_styles.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({Key? key}) : super(key: key);

  static const Color kOrange = TacticalStyles.kPrimaryContainer;
  static const Color kBackground = TacticalStyles.kSurface;

  Future<void> _launchEmail(String email, String subject) async {
    final Uri emailLaunchUri = Uri(
      scheme: 'mailto',
      path: email,
      query: 'subject=$subject',
    );
    try {
      await launchUrl(emailLaunchUri);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBackground,
      appBar: AppBar(
        backgroundColor: TacticalStyles.kSurfaceLowest,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios, color: kOrange, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: TacticalStyles.appBarPill('HAKKINDA', icon: Icons.info_outline_rounded),
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            const SizedBox(height: 32),
            Center(
              child: Column(
                children: [
                  Container(
                    width: 100,
                    height: 100,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: kOrange.withOpacity(0.5), width: 2),
                      boxShadow: [
                        BoxShadow(color: kOrange.withOpacity(0.1), blurRadius: 20, spreadRadius: 5)
                      ],
                    ),
                    child: ClipOval(child: Image.asset('assets/icon/tactical_logo.png', fit: BoxFit.cover)),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'ROTA+',
                    style: TacticalStyles.displayHero(color: TacticalStyles.kOnSurface, size: 32)
                        .copyWith(letterSpacing: 4),
                  ),
                  Text(
                    'Acil Durum & SOS Rehberi',
                    style: TacticalStyles.body(color: TacticalStyles.kOnSurfaceVariant, size: 12),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                children: [
                  FutureBuilder<PackageInfo>(
                    future: PackageInfo.fromPlatform(),
                    builder: (context, snapshot) {
                      final version = snapshot.hasData
                          ? '${snapshot.data!.version}+${snapshot.data!.buildNumber}'
                          : 'Yükleniyor...';
                      return _buildInfoTile('Versiyon', version, showArrow: false);
                    },
                  ),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile('Gizlilik ve Aydınlatma Metni', '', onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.privacy)),
                    );
                  }),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile('Kullanım Koşulları', '', onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.terms)),
                    );
                  }),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile('Ön Bilgilendirme ve Abonelik', '', onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.distanceSales)),
                    );
                  }),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile('Yer Sağlayıcı ve Telif Politikası', '', onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.hostingCopyright)),
                    );
                  }),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile(
                    'Destek İletişim',
                    'appacildurum@gmail.com',
                    onTap: () => _launchEmail('appacildurum@gmail.com', 'Rota+ Destek Talebi'),
                  ),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                  _buildInfoTile(
                    'Hukuk ve Telif Bildirimi',
                    'appacildurum@gmail.com',
                    onTap: () => _launchEmail('appacildurum@gmail.com', 'Rota+ Hukuk / Telif Bildirimi'),
                  ),
                  const Divider(color: TacticalStyles.kOutlineVariant, height: 1),
                ],
              ),
            ),
            const SizedBox(height: 36),
            Padding(
              padding: const EdgeInsets.only(bottom: 30, left: 20, right: 20),
              child: Text(
                '© 2026 Rota+ (Sercan ORAL). Tüm hakları saklıdır.\nİletişim: appacildurum@gmail.com',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'Helvetica',
                  fontFamilyFallback: const ['Helvetica Neue', 'Arial', 'sans-serif'],
                  fontFeatures: const [FontFeature.tabularFigures()],
                  color: TacticalStyles.kOnSurfaceVariant.withOpacity(0.6),
                  fontSize: 10.5,
                  height: 1.5,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoTile(String title, String trailing, {VoidCallback? onTap, bool showArrow = true}) {
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      title: Text(
        title,
        style: const TextStyle(
          fontFamily: 'Helvetica',
          fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
          fontFeatures: [FontFeature.tabularFigures()],
          color: TacticalStyles.kOnSurface,
          fontSize: 14.5,
          fontWeight: FontWeight.w500,
        ),
      ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (trailing.isNotEmpty)
            Text(
              trailing,
              style: const TextStyle(
                fontFamily: 'Helvetica',
                fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                fontFeatures: [FontFeature.tabularFigures()],
                color: TacticalStyles.kOnSurfaceVariant,
                fontSize: 12,
              ),
            ),
          if (showArrow)
            const Padding(
              padding: EdgeInsets.only(left: 8),
              child: Icon(Icons.chevron_right, color: TacticalStyles.kOnSurfaceVariant, size: 20),
            ),
        ],
      ),
    );
  }
}
