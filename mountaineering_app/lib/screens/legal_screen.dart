import 'package:flutter/material.dart';
import '../services/tactical_styles.dart';

enum LegalType { terms, privacy, distanceSales, hostingCopyright }

class LegalScreen extends StatelessWidget {
  final LegalType type;
  const LegalScreen({Key? key, required this.type}) : super(key: key);

  static const Color kOrange = TacticalStyles.kPrimaryContainer;
  static const Color kBackground = TacticalStyles.kSurface;

  String get _title {
    switch (type) {
      case LegalType.terms:
        return 'Kullanım Koşulları';
      case LegalType.privacy:
        return 'Gizlilik ve Aydınlatma Metni';
      case LegalType.distanceSales:
        return 'Ön Bilgilendirme ve Abonelik';
      case LegalType.hostingCopyright:
        return 'Yer Sağlayıcı ve Telif Politikası';
    }
  }

  String get _content {
    switch (type) {
      case LegalType.terms:
        return _termsText;
      case LegalType.privacy:
        return _privacyText;
      case LegalType.distanceSales:
        return _distanceSalesText;
      case LegalType.hostingCopyright:
        return _hostingCopyrightText;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBackground,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.close, color: kOrange, size: 24),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          _title,
          style: const TextStyle(
            fontFamily: 'Helvetica',
            fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
            fontFeatures: [FontFeature.tabularFigures()],
            color: TacticalStyles.kOnSurface,
            fontWeight: FontWeight.bold,
            fontSize: 17,
          ),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Son Güncelleme: 06 Aralık 2026',
              style: TextStyle(
                fontFamily: 'Helvetica',
                fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                fontFeatures: [FontFeature.tabularFigures()],
                color: kOrange,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 20),
            SelectableText(
              _content,
              style: const TextStyle(
                fontFamily: 'Helvetica',
                fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
                fontFeatures: [FontFeature.tabularFigures()],
                color: TacticalStyles.kOnSurfaceVariant,
                fontSize: 13.5,
                height: 1.65,
              ),
            ),
            const SizedBox(height: 48),
          ],
        ),
      ),
    );
  }

  static const String _termsText = '''
1. GİRİŞ VE KAPSAM
ROTA+ ("Uygulama"), doğa sporları, trekking, ekip koordinasyonu ve afet/acil durum desteği amacıyla geliştirilmiş bir yazılım platformudur. Uygulamaya kayıt olarak veya kullanarak bu Kullanım Koşullarını kabul etmiş olursunuz.

2. KRİTİK UYARI VE FERAGATNAME
ROTA+, resmi acil çağrı merkezlerinin (112, AFAD vb.) yerini tutmaz. Hayati tehlike durumunda öncelikle 112 Acil Çağrı Merkezini aramalısınız. GPS, mobil şebeke, SMS ve bulut servisleri donanım, sinyal ve çevresel koşullara bağlıdır; kesintisiz çalışacağı garanti edilemez.

3. KULLANIM LİSANSI VE FİKRİ MÜLKİYET
Uygulama yazılımı, tasarımı ve ROTA+ markasına ait içerikler üzerindeki fikri mülkiyet hakları ROTA+ geliştiricisine aittir. Kullanıcıya yalnızca kişisel, ticari olmayan kullanım lisansı tanınır.

4. KULLANICI İÇERİKLERİ (UGC), TELİF (5846) VE YER SAĞLAYICI (5651) KURALLARI
Kullanıcılar sosyal akış, yorumlar, profil, ekip sohbeti ve ihbar ekranlarında paylaştıkları tüm metin, fotoğraf, ses ve rota içeriklerinden bizzat sorumludur.
- Hakaret, tehdit, nefret söylemi, müstehcenlik, şiddete teşvik, kişisel veri ifşası, asılsız afet ihbarı ve üçüncü kişilere ait telifli eserlerin izinsiz paylaşımı yasaktır.
- Uygulama içi "Şikayet Et" kanalı veya appacildurum@gmail.com adresine iletilen 5651 sayılı Kanun ve 5846 sayılı FSEK kapsamındaki bildirimler en geç 24 saat içinde incelenir; hukuka veya telife aykırı içerikler kaldırılır ve ihlalde bulunan hesaplar askıya alınır veya kapatılır.

5. ABONELİK VE ÜCRETLENDİRME
ROTA+ Premium abonelikleri Apple App Store ve Google Play Store uygulama içi satın alma altyapısı üzerinden sunulur. Fiyat, yenileme, iptal ve cayma koşulları "Ön Bilgilendirme ve Abonelik" metninde ayrıntılı olarak yer alır.

6. DEĞİŞİKLİKLER VE İLETİŞİM
Koşullarda yapılan güncellemeler uygulama içinde ve acildurumapp.com/privacy.html adresinde yayımlanır. İletişim: appacildurum@gmail.com
''';

  static const String _privacyText = '''
6698 SAYILI KİŞİSEL VERİLERİN KORUNMASI KANUNU (KVKK m.10) KAPSAMINDA AYDINLATMA METNİ VE GİZLİLİK POLİTİKASI

1. VERİ SORUMLUSU KİMLİĞİ
Veri Sorumlusu: ROTA+ (ROTA+ Emniyetteyim)
Unvan / Ad-Soyad: Sercan ORAL
MERSİS / VKN: 646887952
Adres: İzmir / Türkiye
E-posta (Destek / KVKK / Hukuk): appacildurum@gmail.com
KEP: sercan.oral@hs9.kep.tr

2. İŞLENEN KİŞİSEL VERİ KATEGORİLERİ
Uygulamanın sunduğu özelliklere bağlı olarak aşağıdaki veriler toplanır ve işlenir:
- Kimlik ve Hesap Verileri: Ad-soyad, kullanıcı adı (@handle), e-posta adresi, kimlik doğrulama belirteçleri (Firebase Auth, Google Sign-In, Sign in with Apple), kulüp/dernek üyelik bilgisi.
- İletişim ve Acil Durum Verileri: Kullanıcının girdiği acil durum irtibat kişisi adı ve telefon numarası, afet ihbarında girilen telefon numarası ve açık adres (il/ilçe/mahalle/sokak).
- Özel Nitelikli Sağlık ve Fiziksel Veriler (Yalnızca Açık Rızanızla - KVKK m.6): Kan grubu, kronik hastalık/alerji/tıbbi notlar, boy, kilo ve yaş bilgileri. Bu alanlar isteğe bağlıdır; açık rıza vermemeniz halinde buluta kaydedilmez.
- Konum Verileri: Hassas GPS enlem/boylam, irtifa, hız, canlı ekip konumu ve kaydedilen rota geçmişi. Android cihazlarda yalnızca ön plan konum izni (ACCESS_FINE_LOCATION / ACCESS_COARSE_LOCATION) ile kullanıcının başlattığı canlı rota kaydı, ekip radarı veya acil durum (SOS) oturumları aktifken kalıcı bildirim eşliğinde çalışan Ön Plan Konum Hizmeti (FOREGROUND_SERVICE_LOCATION) kullanılır; Android'de arka plan konum izni (ACCESS_BACKGROUND_LOCATION) talep edilmez ve uygulama kapalıyken GPS konum verisi toplanmaz (iOS'ta kullanıcı tercihine bağlı isteğe bağlı "Her Zaman" izni sunulabilir). Erken uyarı mesafe kontrollerinde yalnızca ön planda önbelleğe alınmış son konum kullanılır. Konum verileri hiçbir koşulda reklam (Google AdMob) veya reklam hedeflemesi amacıyla kullanılmaz.
- Kullanıcı İçerikleri ve Medya (Bulutta Saklanır): Sosyal akış gönderileri ve fotoğrafları, yorumlar, profil fotoğrafı, rehberlik sertifikası görseli, afet ihbar fotoğrafları, 1-1 sohbet mesajları, ekip sohbeti fotoğraf delilleri ve ekip bas-konuş (PTT/walkie-talkie) ses kayıtları. (AR Pusula kamera önizlemesi cihaz içinde anlık işlenir ve kaydedilmez; ancak yukarıda sayılan yüklenen fotoğraf ve ekip ses kayıtları Cloud Firestore üzerinde saklanır.)
- İşlem Güvenliği ve Cihaz Verileri: Afet ihbarı sırasında asılsız ihbarı önlemek amacıyla alınan genel IP adresi, FCM bildirim jetonu, cihaz modeli/işletim sistemi ve pil seviyesi.
- Abonelik ve İşlem Verileri: Google Play / App Store üzerinden yapılan Premium abonelik ürün kimliği, bitiş tarihi ve aktiflik durumu (kart bilgileriniz tarafımızca görülmez ve saklanmaz).
- Reklam ve Pazarlama Verileri: Ücretsiz sürümde Google AdMob reklamlarının gösterimi amacıyla cihaz/reklam kimliği (iOS IDFA - yalnızca ATT izniyle / Android AAID), IP adresi ve reklam etkileşim verileri. Kişiselleştirilmiş reklam tercihini ilk açılışta reddedebilirsiniz; bu durumda yalnızca kişiselleştirilmemiş reklam istekleri gönderilir. Konum verileriniz hiçbir koşulda reklam gösterimi veya reklam hedeflemesi amacıyla kullanılmaz.

3. İŞLEME AMAÇLARI VE HUKUKİ SEBEPLER (KVKK m.5 ve m.6)
- Üyelik, kimlik doğrulama, ekip koordinasyonu, rota kaydı, bildirim ve abonelik sunumu: Sözleşmenin kurulması ve ifası (KVKK m.5/2-c).
- 5651/5846 şikayet yönetimi, asılsız afet ihbarının önlenmesi ve sistem güvenliği: Hukuki yükümlülüğün yerine getirilmesi ve meşru menfaat (KVKK m.5/2-ç, f).
- Sağlık/tıbbi profil verilerinin (kan grubu, alerji, tıbbi bilgi) işlenmesi: Açık rıza (KVKK m.6/3-a).
- Kişiselleştirilmiş reklam (AdMob) ve ticari elektronik ileti gönderimi: Açık rıza (KVKK m.5/1 ve 6563 sayılı ETK).

4. KİŞİSEL VERİLERİN AKTARILMASI VE YURT DIŞINA AKTARIM (KVKK m.9)
Hizmetin teknik altyapısı gereği verileriniz aşağıdaki yurt içi ve yurt dışı hizmet sağlayıcılarına aktarılabilmektedir:
- Google LLC / Firebase (ABD / AB bulut altyapısı): Kimlik doğrulama, Cloud Firestore veritabanı, anlık bildirim (FCM), Google Sign-In, Google Play Faturalandırma ve Google AdMob reklam servisi.
- Apple Inc. (ABD): Sign in with Apple ve App Store uygulama içi abonelik işlemleri.
- Harita, Rota, Hava Durumu ve Yardımcı API Sağlayıcıları (Yalnızca ilgili ekran kullanıldığında IP adresi, koordinat veya arama sorgusu iletilir): Mapbox (ABD), Google Maps/Places (ABD), Esri ArcGIS (ABD), CARTO (ABD/AB), OpenStreetMap / OpenTopoMap / CyclOSM / Nominatim / Overpass / Valhalla / BRouter / OSRM / Photon (AB), Open-Meteo (İsviçre/AB), Yandex Geocode (Rusya - yalnızca arama yedeği olarak), ipify (ABD - yalnızca afet ihbarında IP tespiti), aprs.fi (Finlandiya) ve Kandilli/Orhan Aydoğdu Deprem API (Türkiye).
- Web İletişim Formu: support.html üzerinden iletilen destek mesajları Formspree Inc. (ABD) altyapısı aracılığıyla tarafımıza iletilir.
- Yurt Dışı Aktarım Hukuki Dayanağı (KVKK m.9): Yurt dışındaki hizmet sağlayıcılara aktarım, KVKK m.9 uyarınca Kurul tarafından ilan edilen standart sözleşme / uygun güvencelerin sağlanması veya bu güvencelerin bulunmadığı hallerde ilgili kişinin arızi/açık rızasına dayanılarak gerçekleştirilir.

5. TOPLAMA YÖNTEMİ VE SAKLAMA SÜRELERİ
Veriler mobil uygulama arayüzleri, cihaz sensörleri/GPS, web iletişim formu ve mağaza ödeme SDK'ları aracılığıyla otomatik veya kısmen otomatik yollarla toplanır.
- Hesap, profil, sağlık, rota ve kullanıcı içerikleri: Hesabınız aktif olduğu sürece saklanır; uygulama içinden "Hesabı Kalıcı Olarak Sil" işlemini yaptığınızda hesabınız ve ilişkili kayıtlarınız (profil, konum geçmişi, rotalar, gönderiler, rehberlik başvurusu ve yerel veritabanı) silinir.
- Hukuki uyuşmazlık, 5651/5846 şikayet ve mali abonelik kayıtları: İlgili mevzuatta öngörülen zamanaşımı ve saklama süreleri (2 ila 10 yıl) boyunca muhafaza edilir.

6. İLGİLİ KİŞİNİN HAKLARI (KVKK m.11) VE BAŞVURU USULÜ
KVKK m.11 uyarınca veri sorumlusuna başvurarak;
(a) kişisel verinizin işlenip işlenmediğini öğrenme,
(b) işlenmişse bilgi talep etme,
(c) işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,
(ç) yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,
(d) eksik veya yanlış işlenmişse düzeltilmesini isteme,
(e) KVKK m.7 şartları çerçevesinde silinmesini veya yok edilmesini isteme,
(f) (d) ve (e) bentleri uyarınca yapılan işlemlerin aktarılan üçüncü kişilere bildirilmesini isteme,
(g) münhasıran otomatik sistemlerle analiz sonucu aleyhinize bir sonucun ortaya çıkmasına itiraz etme,
(ğ) kanuna aykırı işleme sebebiyle zarara uğramanız halinde zararın giderilmesini talep etme haklarına sahipsiniz.

Başvurularınızı appacildurum@gmail.com adresine veya KEP (sercan.oral@hs9.kep.tr) üzerinden (Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ'e uygun kimlik doğrulayıcı bilgilerle) iletebilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak sonuçlandırılır.
''';

  static const String _distanceSalesText = '''
6502 SAYILI TÜKETİCİNİN KORUNMASI HAKKINDA KANUN VE MESAFELİ SÖZLEŞMELER YÖNETMELİĞİ KAPSAMINDA ÖN BİLGİLENDİRME FORMU VE ABONELİK KOŞULLARI

1. HİZMET SAĞLAYICI BİLGİLERİ
Satıcı / Sağlayıcı: ROTA+ (Sercan ORAL)
MERSİS / VKN: 646887952
Adres: İzmir / Türkiye
E-posta: appacildurum@gmail.com | KEP: sercan.oral@hs9.kep.tr

2. HİZMETİN TEMEL NİTELİKLERİ, FİYAT VE YENİLEME PERİYODU
- Ürün: ROTA+ Premium Dijital Abonelik (reklamsız kullanım, çevrimdışı/3D haritalar, GPX dışa aktarma, fırtına/barometre/hipotermi araçları, canlı izleme ve PRO özellikler).
- Planlar: 6 Aylık Abonelik (rota_premium_6m) ve 12 Aylık Abonelik (rota_premium_12m).
- Toplam Fiyat: Tüm vergiler dahil güncel satış tutarı, satın alma ekranında Apple App Store veya Google Play Store tarafından canlı olarak gösterilen tutardır.
- Ödeme Şekli: Ödeme, satın alma onayınızla birlikte Apple App Store veya Google Play hesabınız üzerinden tahsil edilir.

3. ÜCRETSİZ DENEME VE OTOMATİK YENİLEME KOŞULLARI
- Seçtiğiniz plan mağaza tarafından ücretsiz deneme teklifiyle sunuluyorsa, deneme süresi bitmeden en az 24 saat önce iptal etmediğiniz takdirde deneme sonunda seçili planın tam tutarı hesabınızdan otomatik olarak tahsil edilir.
- Aboneliğiniz, mevcut dönemin bitiminden en az 24 saat önce iptal edilmediği sürece seçilen periyot (6 ay veya 1 yıl) boyunca aynı koşul ve güncel mağaza fiyatı üzerinden otomatik olarak yenilenir.

4. NASIL İPTAL EDİLİR?
Aboneliğinizi dilediğiniz zaman hiçbir ceza ödemeden iptal edebilirsiniz:
- iOS (App Store): Ayarlar → Apple Hesabınız → Abonelikler → ROTA+ → Aboneliği İptal Et.
- Android (Google Play): Google Play Store → Profil Simgesi → Ödemeler ve Abonelikler → Abonelikler → ROTA+ → Aboneliği İptal Et.
İptal sonrası mevcut ödeme döneminin sonuna kadar Premium özelliklerden yararlanmaya devam edersiniz.

5. CAYMA HAKKI VE İSTİSNASI (6502 m.48 & Mesafeli Sözleşmeler Yön. m.15/ğ)
- Mesafeli Sözleşmeler Yönetmeliği m.15/1-(ğ) uyarınca elektronik ortamda anında ifa edilen hizmetler ve tüketiciye anında teslim edilen gayrimaddi mallarda, ifaya tüketicinin onayı ile başlanması halinde 14 günlük cayma hakkı kullanılamaz.
- Bununla birlikte Apple App Store (reportaproblem.apple.com) ve Google Play Store (play.google.com/store/account) üzerinden ilgili mağazanın iade politikası kapsamında iade talebinde bulunma hakkınız saklıdır.

6. UYUŞMAZLIK ÇÖZÜMÜ
Tüketici şikayet ve itirazlarınızda, Ticaret Bakanlığınca her yıl ilan edilen parasal sınırlar dahilinde yerleşim yerinizin bulunduğu veya tüketici işleminin yapıldığı yerdeki Tüketici Hakem Heyetlerine veya Tüketici Mahkemelerine başvurabilirsiniz.
''';

  static const String _hostingCopyrightText = '''
5651 SAYILI KANUN YER SAĞLAYICI KÜNYESİ VE 5846 SAYILI FSEK TELİF (UYAR-KALDIR) POLİTİKASI

1. YER SAĞLAYICI BİLGİLERİ (5651 SAYILI KANUN m.5)
Platform Adı: ROTA+ Emniyetteyim (acildurumapp.com)
Yer Sağlayıcı: Sercan ORAL (ROTA+)
MERSİS / VKN: 646887952
Tebligat Adresi: İzmir / Türkiye
Hukuk / Bildirim / Destek E-postası: appacildurum@gmail.com
KEP Adresi: sercan.oral@hs9.kep.tr

2. HUKUKA AYKIRI İÇERİK BİLDİRİMİ (5651 SAYILI KANUN)
ROTA+ üzerinde kullanıcılar tarafından oluşturulan gönderi, yorum, profil, mesaj ve paylaşımlar yer sağlayıcı sıfatıyla barındırılmaktadır. Hukuka aykırı, kişilik haklarını ihlal eden veya suç teşkil eden içerikleri:
- Uygulama içinde ilgili gönderi, yorum, profil veya mesaj menüsündeki "Şikayet Et" butonundan,
- Web üzerinden acildurumapp.com/support.html adresindeki bildirim formundan ("5651 / 5846 İçerik Kaldırma" seçilerek),
- Doğrudan appacildurum@gmail.com adresine e-posta göndererek bildirebilirsiniz.
Bildirimler en geç 24 saat içinde değerlendirilerek hukuka aykırı içerikler sistemden kaldırılır.

3. TELİF HAKKI İHLALİ BİLDİRİMİ — UYAR-KALDIR (5846 SAYILI FSEK EK m.4)
Hak sahibi olduğunuz fotoğraf, metin, ses kaydı veya diğer fikir ve sanat eserlerinin izniniz dışında ROTA+ üzerinde paylaşıldığını düşünüyorsanız, aşağıdaki bilgilerle birlikte appacildurum@gmail.com adresine veya uygulama içi "Şikayet Et → Telif Hakkı İhlali (5846 FSEK)" seçeneğiyle bildirimde bulunabilirsiniz:
1) Hak sahibinin adı-soyadı/unvanı ve iletişim bilgileri,
2) İhlale konu eserin tanımı ve hak sahipliğini gösteren belge/bağlantı,
3) ROTA+ üzerinde ihlalin bulunduğu gönderi/profil/içerik kimliği veya ekran görüntüsü,
4) Beyanın doğruluğuna ilişkin açık beyan.
Usulüne uygun telif bildirimleri alındığında ilgili içerik yasal süre içinde (en geç 72 saat; hedef 24 saat) yayından kaldırılır ve bildirim sahibine bilgi verilir.
''';
}
