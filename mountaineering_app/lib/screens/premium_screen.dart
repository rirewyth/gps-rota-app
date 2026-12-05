import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:animate_do/animate_do.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'dart:ui';
import 'dart:async';
import 'dart:io' show Platform;
import '../services/premium_service.dart';
import '../services/tactical_styles.dart';
import 'legal_screen.dart';

class PremiumScreen extends StatefulWidget {
  const PremiumScreen({Key? key}) : super(key: key);

  @override
  State<PremiumScreen> createState() => _PremiumScreenState();
}

class _PremiumScreenState extends State<PremiumScreen> {
  List<ProductDetails> _products = [];
  bool _loading = true;
  bool _purchasing = false;
  final PageController _pageController = PageController();
  int _currentPage = 0;
  bool _isPremium = false;
  bool _acceptedTerms = false;
  String _selectedPlanId = 'rota_premium_12m';
  late StreamSubscription<bool> _purchaseSub;

  ProductDetails? _findProduct(String id) {
    for (final p in _products) {
      if (p.id == id) return p;
    }
    return null;
  }

  String _formatMonthlyEquivalent(ProductDetails? prod, int months, String fallback) {
    if (prod == null || prod.rawPrice <= 0) return fallback;
    final perMonth = prod.rawPrice / months;
    final symbol = prod.currencySymbol.isNotEmpty ? prod.currencySymbol : prod.currencyCode;
    return '$symbol${perMonth.toStringAsFixed(2).replaceAll('.', ',')}/ay';
  }

  String? _computeSavingsBadge(ProductDetails? yearly, ProductDetails? halfYear) {
    final yMonthly = (yearly != null && yearly.rawPrice > 0) ? yearly.rawPrice / 12.0 : (500.0 / 12.0);
    final hMonthly = (halfYear != null && halfYear.rawPrice > 0) ? halfYear.rawPrice / 6.0 : (450.0 / 6.0);
    if (hMonthly <= 0 || yMonthly >= hMonthly) return null;
    final pct = (((hMonthly - yMonthly) / hMonthly) * 100).floor();
    if (pct <= 0) return null;
    return '%$pct TASARRUF';
  }

  final List<Map<String, dynamic>> _features = [
    {
      'icon': Icons.route_rounded,
      'title': 'Profesyonel GPX Dışa Aktarma',
      'desc': 'Rotalarınızı Garmin, Strava ve Suunto uyumlu standart .gpx dosyası olarak dışa aktarın.',
      'color': Colors.amber,
    },
    {
      'icon': Icons.auto_graph_rounded,
      'title': 'Akıllı Eğim & Zirve Analizi',
      'desc': 'Naismith kuralıyla tırmanış süresi, maksimum eğim açısı ve >30° dik eğim/çığ riski analizi.',
      'color': Colors.cyanAccent,
    },
    {
      'icon': Icons.verified,
      'title': 'Onaylı Mavi Tik',
      'desc': 'Profilinizde ve gönderilerinizde onaylı mavi tik rozeti sergileyin.',
      'color': Colors.blueAccent,
    },
    {
      'icon': Icons.radar,
      'title': 'Canlı İzleme',
      'desc': 'Bir aktivite sırasında konumunuzu arkadaşlarınızla ve sevdiklerinizle paylaşın.',
      'color': Colors.blue,
    },
    {
      'icon': Icons.view_in_ar,
      'title': '3D Dağ Görünümü',
      'desc': 'Mapbox altyapısı ile dağları ve vadileri 3 boyutlu olarak inceleyin, gerçek arazi yapısını görün.',
      'color': Colors.teal,
    },
    {
      'icon': Icons.track_changes,
      'title': 'Night Ops',
      'desc': 'Gözlerinizi yormayan, gece görüşünü koruyan özel taktiksel kırmızı arayüz.',
      'color': Colors.redAccent,
    },
    {
      'icon': Icons.layers,
      'title': 'Taktiksel Katmanlar',
      'desc': 'Gece operasyonları ve düşük görüş için optimize edilmiş taktiksel karanlık mod haritaları.',
      'color': Colors.indigo,
    },
    {
      'icon': Icons.psychology,
      'title': 'AI Rota Danışmanı',
      'desc': 'Rotadan saptığınızda size en güvenli dönüş yolunu yapay zeka ile anlık olarak sunar.',
      'color': Colors.purpleAccent,
    },
    {
      'icon': Icons.public,
      'title': 'Küresel Uydu Takibi',
      'desc': 'Tüm dünyayı kapsayan yüksek çözünürlüklü uydu görüntüleri ile rotanızı her detayda planlayın.',
      'color': Colors.blueGrey,
    },
    {
      'icon': Icons.terrain,
      'title': 'Topografik Haritalar',
      'desc': 'Çevrimdışı ve detaylı dağ haritalarına, izohips eğrilerine erişin.',
      'color': Colors.green,
    },
    {
      'icon': Icons.block,
      'title': 'Reklamsız Deneyim',
      'desc': 'Tüm reklamları kaldırın, dikkatinizi sadece doğaya ve güvenliğinize verin.',
      'color': Colors.grey,
    },
    {
      'icon': Icons.wb_cloudy,
      'title': 'Hava Durumu & Radar',
      'desc': 'Hava değişimlerini ve fırtına uyarılarını önceden fark edin.',
      'color': Colors.amber,
    },
    {
      'icon': Icons.route,
      'title': 'Sınırsız Rota',
      'desc': 'Sınır olmadan rota planlayın, kaydedin ve arkadaşlarınızla paylaşın.',
      'color': Colors.orange,
    },
  ];

  @override
  void initState() {
    super.initState();
    _checkStatus();
    _loadProducts();
    _purchaseSub = PremiumService.purchaseStatusStream.listen((success) {
      if (mounted) {
        if (success) {
          _checkStatus();
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Satın alım başarılı! Premium aktif edildi.'), backgroundColor: Colors.green),
          );
        } else {
          showDialog(
            context: context,
            builder: (ctx) => AlertDialog(
              backgroundColor: TacticalStyles.kSurfaceLow,
              title: const Text('İşlem Tamamlanamadı', style: TextStyle(color: TacticalStyles.kOnSurface)),
              content: const Text('Satın alma işlemi başarısız oldu veya iptal edildi.', style: TextStyle(color: TacticalStyles.kOnSurfaceVariant)),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Tamam', style: TextStyle(color: TacticalStyles.kTertiary)),
                ),
              ],
            ),
          );
        }
      }
    });
  }

  @override
  void dispose() {
    _purchaseSub.cancel();
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _checkStatus() async {
    final status = await PremiumService.isPremium();
    if (mounted) setState(() => _isPremium = status);
  }

  Future<void> _loadProducts() async {
    final prods = await PremiumService.fetchProducts();
    if (mounted) {
      setState(() {
        _products = prods;
        _loading = false;
      });
    }
  }

  void _buyProduct(ProductDetails prod) async {
    setState(() => _purchasing = true);
    try {
      await PremiumService.buyProduct(prod);
    } catch (e) {
      if (mounted) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            backgroundColor: TacticalStyles.kSurfaceLow,
            title: const Text('Satın Alma Başarısız', style: TextStyle(color: TacticalStyles.kOnSurface)),
            content: Text(e.toString().replaceAll('Exception: ', ''), style: const TextStyle(color: TacticalStyles.kOnSurfaceVariant)),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Tamam', style: TextStyle(color: TacticalStyles.kTertiary)),
              )
            ]
          )
        );
      }
    } finally {
      if (mounted) setState(() => _purchasing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    const Color kGreen = TacticalStyles.kTertiary;
    const Color kDarkBg = TacticalStyles.kSurface;

    return Scaffold(
      backgroundColor: kDarkBg,
      appBar: AppBar(
        backgroundColor: kDarkBg,
        elevation: 0,
        centerTitle: true,
        title: TacticalStyles.appBarPill('ROTA+ PRO', color: Colors.amber, icon: Icons.workspace_premium_rounded),
        leading: IconButton(
          icon: const Icon(Icons.close, color: TacticalStyles.kOnSurfaceVariant),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            const SizedBox(height: 10),
            Text(
              'ROTA+ Premium\nAbonesi Ol',
              textAlign: TextAlign.center,
              style: TacticalStyles.displayHero(
                size: 30,
                color: TacticalStyles.kOnSurface,
              ).copyWith(height: 1.15),
            ),
            const SizedBox(height: 30),
            
            // Feature Slider
            SizedBox(
              height: 250,
              child: PageView.builder(
                controller: _pageController,
                onPageChanged: (idx) => setState(() => _currentPage = idx),
                itemCount: _features.length,
                itemBuilder: (ctx, i) {
                  return FadeIn(
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: _features[i]['color'].withOpacity(0.15),
                            shape: BoxShape.circle,
                            border: Border.all(color: _features[i]['color'].withOpacity(0.3)),
                          ),
                          child: Icon(_features[i]['icon'], size: 60, color: _features[i]['color']),
                        ),
                        const SizedBox(height: 20),
                        Text(
                          _features[i]['title'],
                          style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 20, fontWeight: FontWeight.bold, color: TacticalStyles.kOnSurface),
                        ),
                        const SizedBox(height: 8),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 40),
                          child: Text(
                            _features[i]['desc'],
                            textAlign: TextAlign.center,
                            style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 14, color: TacticalStyles.kOnSurfaceVariant, height: 1.4),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
            
            // Dots Indicator
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(_features.length, (index) {
                return Container(
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _currentPage == index ? kGreen : TacticalStyles.kOutlineVariant,
                  ),
                );
              }),
            ),
            
            const SizedBox(height: 40),
            
            // Pricing / Status Section
            if (_isPremium)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: kGreen.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: kGreen.withOpacity(0.3)),
                  ),
                  child: Column(
                    children: [
                      const Icon(Icons.stars, color: kGreen, size: 48),
                      const SizedBox(height: 16),
                      Text(
                        'TEBRİKLER!',
                        style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 20, fontWeight: FontWeight.bold, color: TacticalStyles.kOnSurface),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Siz bir ROTA+ Premium üyesisiniz. Tüm ayrıcalıklı özelliklerin keyfini çıkarın.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: TacticalStyles.kOnSurfaceVariant, fontSize: 14),
                      ),
                    ],
                  ),
                ),
              )
            else ...[
              Builder(
                builder: (context) {
                  final yearlyProd = _findProduct(PremiumService.id12Months);
                  final halfYearProd = _findProduct(PremiumService.id6Months);
                  final selectedProd = _findProduct(_selectedPlanId);
                  final isYearly = _selectedPlanId == PremiumService.id12Months;
                  final storeName = Platform.isAndroid ? 'Google Play' : 'App Store';

                  final yearlyPrice = yearlyProd?.price ?? '₺500';
                  final halfYearPrice = halfYearProd?.price ?? '₺450';
                  final selectedPrice = selectedProd?.price ?? (isYearly ? yearlyPrice : halfYearPrice);
                  final selectedPeriod = isYearly ? '1 Yıl' : '6 Ay';
                  final savingsBadge = _computeSavingsBadge(yearlyProd, halfYearProd);

                  return Column(
                    children: [
                      // Pricing Cards
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: _loading
                            ? const CircularProgressIndicator(color: kGreen)
                            : Row(
                                children: [
                                  Expanded(
                                    child: _buildPriceCard(
                                      title: '1 Yıl',
                                      price: yearlyPrice,
                                      monthlyPrice: _formatMonthlyEquivalent(yearlyProd, 12, '₺41,67/ay'),
                                      savings: savingsBadge,
                                      isHighlighted: isYearly,
                                      onTap: () => setState(() => _selectedPlanId = PremiumService.id12Months),
                                    ),
                                  ),
                                  const SizedBox(width: 15),
                                  Expanded(
                                    child: _buildPriceCard(
                                      title: '6 Ay',
                                      price: halfYearPrice,
                                      monthlyPrice: _formatMonthlyEquivalent(halfYearProd, 6, '₺75,00/ay'),
                                      isHighlighted: !isYearly,
                                      onTap: () => setState(() => _selectedPlanId = PremiumService.id6Months),
                                    ),
                                  ),
                                ],
                              ),
                      ),

                      const SizedBox(height: 22),

                      // 6502 TKHK & Mesafeli Sözleşmeler Yönetmeliği — Açık Ön Bilgilendirme Kutusu
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: TacticalStyles.kSurfaceLow,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: TacticalStyles.kOutlineVariant),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'ABONELİK ÖZETİ VE ÖN BİLGİLENDİRME',
                                style: TextStyle(
                                  fontFamily: 'Helvetica',
                                  fontFamilyFallback: const ['Helvetica Neue', 'Arial', 'sans-serif'],
                                  fontFeatures: const [FontFeature.tabularFigures()],
                                  color: kGreen,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.6,
                                ),
                              ),
                              const SizedBox(height: 10),
                              _buildDisclosureBullet(
                                'Seçili Plan ve Toplam Fiyat: ',
                                '$selectedPeriod — $selectedPrice (tüm vergiler dahil, güncel $storeName fiyatı geçerlidir).',
                              ),
                              _buildDisclosureBullet(
                                'Deneme ve Otomatik Yenileme: ',
                                '$storeName hesabınız ücretsiz deneme teklifine uygunsa, deneme süresi bitmeden en az 24 saat önce iptal edilmediğinde $selectedPrice/$selectedPeriod otomatik tahsil edilir. Abonelik, mevcut dönem bitiminden en az 24 saat önce iptal edilmediği sürece her $selectedPeriod sonunda otomatik yenilenir.',
                              ),
                              _buildDisclosureBullet(
                                'Nasıl İptal Edilir: ',
                                Platform.isAndroid
                                    ? 'Google Play Store → Profil → Ödemeler ve Abonelikler → Abonelikler → ROTA+ yolundan dilediğiniz zaman iptal edebilirsiniz.'
                                    : 'Ayarlar → Apple Hesabınız → Abonelikler → ROTA+ yolundan dilediğiniz zaman iptal edebilirsiniz.',
                              ),
                              _buildDisclosureBullet(
                                'Cayma Hakkı: ',
                                'Dijital hizmetin onayınızla anında başlatılması halinde 14 günlük cayma hakkı istisnası uygulanır; $storeName iade politikası ve yasal tüketici haklarınız saklıdır.',
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 12,
                                runSpacing: 6,
                                children: [
                                  _buildLegalChip(context, 'Ön Bilgilendirme & Abonelik', LegalType.distanceSales),
                                  _buildLegalChip(context, 'Kullanım Koşulları', LegalType.terms),
                                  _buildLegalChip(context, 'Gizlilik Politikası', LegalType.privacy),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 14),

                      // Açık Ödeme Yükümlülüğü Onay Kutusu
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => setState(() => _acceptedTerms = !_acceptedTerms),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: TacticalStyles.kSurfaceLow,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: _acceptedTerms ? kGreen : TacticalStyles.kOutlineVariant,
                              ),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Checkbox(
                                  value: _acceptedTerms,
                                  activeColor: kGreen,
                                  checkColor: TacticalStyles.kOnTertiary,
                                  visualDensity: VisualDensity.compact,
                                  onChanged: (v) => setState(() => _acceptedTerms = v ?? false),
                                ),
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.only(top: 4),
                                    child: Text(
                                      'Ön Bilgilendirme Formu\'nu, $selectedPeriod boyunca $selectedPrice tutarında otomatik yenileme ve iptal şartlarını, dijital hizmetin anında ifasına başlanmasıyla cayma hakkı koşullarını okudum; ödeme yükümlülüğü altına girdiğimi onaylıyorum.',
                                      style: const TextStyle(
                                        fontFamily: 'Helvetica',
                                        fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                                        fontFeatures: [FontFeature.tabularFigures()],
                                        color: TacticalStyles.kOnSurface,
                                        fontSize: 12.5,
                                        height: 1.4,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),

                      const SizedBox(height: 18),

                      // Ödemeyi Onaylama Butonu
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: Container(
                          width: double.infinity,
                          height: 60,
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: _acceptedTerms
                                  ? const [TacticalStyles.kTertiaryContainer, TacticalStyles.kTertiary]
                                  : [Colors.grey.shade800, Colors.grey.shade700],
                            ),
                            borderRadius: BorderRadius.circular(30),
                            boxShadow: _acceptedTerms
                                ? [
                                    BoxShadow(
                                      color: TacticalStyles.kTertiary.withOpacity(0.25),
                                      blurRadius: 12,
                                      offset: const Offset(0, 4),
                                    ),
                                  ]
                                : [],
                          ),
                          child: ElevatedButton(
                            onPressed: () {
                              if (!_acceptedTerms) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Devam etmek için ön bilgilendirme ve ödeme onay kutusunu işaretleyin.'),
                                    backgroundColor: Colors.orange,
                                  ),
                                );
                                return;
                              }
                              if (_loading) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Lütfen ürünlerin yüklenmesini bekleyin...')),
                                );
                                return;
                              }
                              if (_products.isEmpty) {
                                setState(() => _loading = true);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Ürünler yeniden sorgulanıyor... Lütfen bekleyin.')),
                                );
                                _loadProducts().then((_) {
                                  if (mounted && _products.isEmpty) {
                                    showDialog(
                                      context: context,
                                      builder: (ctx) => AlertDialog(
                                        backgroundColor: TacticalStyles.kSurfaceLow,
                                        title: const Text('Bağlantı Hatası', style: TextStyle(color: TacticalStyles.kOnSurface)),
                                        content: Text(
                                          '$storeName ürünleri yüklenemedi. Lütfen internet bağlantınızı kontrol edin veya $storeName hesabınızla giriş yaptığınızdan emin olun.\n\nHata: ${PremiumService.lastError}',
                                          style: const TextStyle(color: TacticalStyles.kOnSurfaceVariant),
                                        ),
                                        actions: [
                                          TextButton(
                                            onPressed: () => Navigator.pop(ctx),
                                            child: const Text('Tamam', style: TextStyle(color: TacticalStyles.kTertiary)),
                                          ),
                                        ],
                                      ),
                                    );
                                  }
                                });
                                return;
                              }

                              final prod = selectedProd ?? _products.first;
                              _buyProduct(prod);
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.transparent,
                              shadowColor: Colors.transparent,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                            ),
                            child: _purchasing
                                ? const SizedBox(
                                    height: 24,
                                    width: 24,
                                    child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                  )
                                : Text(
                                    'Ödemeyi Onayla • $selectedPrice / $selectedPeriod',
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      fontFamily: 'Helvetica',
                                      fontFamilyFallback: const ['Helvetica Neue', 'Arial', 'sans-serif'],
                                      fontFeatures: const [FontFeature.tabularFigures()],
                                      fontSize: 15.5,
                                      fontWeight: FontWeight.bold,
                                      color: _acceptedTerms ? TacticalStyles.kOnTertiary : Colors.white70,
                                    ),
                                  ),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ],
            const SizedBox(height: 14),
            TextButton(
              onPressed: () async {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Satın alımlar kontrol ediliyor...')),
                );
                
                try {
                  await InAppPurchase.instance.restorePurchases();
                } catch (e) {
                  debugPrint('Restore error: $e');
                }
                
                // Admin panelinden veya veritabanından verilmiş premium kontrolü
                bool isPrem = await PremiumService.isPremium();
                if (isPrem) {
                  setState(() {
                    _isPremium = true;
                  });
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Premium hesabınız başarıyla doğrulandı!', style: TextStyle(color: TacticalStyles.kTertiary))),
                    );
                  }
                } else {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Aktif bir premium abonelik bulunamadı.', style: TextStyle(color: TacticalStyles.kError))),
                    );
                  }
                }
              },
              child: Text('Satın Alımları Geri Yükle', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: TacticalStyles.kOnSurfaceVariant, fontSize: 12)),
            ),
            const SizedBox(height: 10),
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text('ŞİMDİ DEĞİL', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: TacticalStyles.kOnSurfaceVariant, fontWeight: FontWeight.bold)),
            ),
            const SizedBox(height: 30),
          ],
        ),
      ),
    );
  }

  Widget _buildDisclosureBullet(String label, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 7),
      child: RichText(
        text: TextSpan(
          style: const TextStyle(
            fontFamily: 'Helvetica',
            fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
            fontFeatures: [FontFeature.tabularFigures()],
            color: TacticalStyles.kOnSurfaceVariant,
            fontSize: 12.5,
            height: 1.42,
          ),
          children: [
            TextSpan(
              text: '• $label',
              style: const TextStyle(
                color: TacticalStyles.kOnSurface,
                fontWeight: FontWeight.w700,
              ),
            ),
            TextSpan(text: text),
          ],
        ),
      ),
    );
  }

  Widget _buildLegalChip(BuildContext context, String label, LegalType type) {
    return GestureDetector(
      onTap: () => Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => LegalScreen(type: type)),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: TacticalStyles.kTertiary,
          fontSize: 12,
          fontWeight: FontWeight.w700,
          decoration: TextDecoration.underline,
        ),
      ),
    );
  }

  Widget _buildPriceCard({
    required String title,
    required String price,
    required String monthlyPrice,
    String? savings,
    bool isHighlighted = false,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: TacticalStyles.kSurfaceLow,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: isHighlighted ? TacticalStyles.kTertiary : TacticalStyles.kOutlineVariant, width: 2),
          boxShadow: isHighlighted ? [BoxShadow(color: TacticalStyles.kTertiary.withOpacity(0.15), blurRadius: 12)] : [],
        ),
        child: Column(
          children: [
            if (savings != null)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 4),
                decoration: const BoxDecoration(
                  color: TacticalStyles.kTertiaryContainer,
                  borderRadius: BorderRadius.only(topLeft: Radius.circular(11), topRight: Radius.circular(11)),
                ),
                child: Text(
                  savings,
                  textAlign: TextAlign.center,
                  style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
                ),
              ),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 10),
              child: Column(
                children: [
                  Text(title, style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 18, fontWeight: FontWeight.bold, color: TacticalStyles.kOnSurfaceVariant)),
                  const SizedBox(height: 10),
                  Text(price, style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 24, fontWeight: FontWeight.w800, color: TacticalStyles.kOnSurface)),
                  const SizedBox(height: 4),
                  Text(monthlyPrice, style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], fontSize: 12, color: TacticalStyles.kOnSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
