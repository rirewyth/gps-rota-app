import 'package:flutter/material.dart';
import 'package:flutter/gestures.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../storage_helper.dart';
import '../database_helper.dart';
import 'package:animate_do/animate_do.dart';
import 'register_screen.dart';
import 'legal_screen.dart';
import '../services/cloud_sync_service.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_fonts/google_fonts.dart';
import 'onboarding_screen.dart';
import '../services/tactical_styles.dart';

const Color kOrange = TacticalStyles.kPrimaryContainer;
const Color kBackground = TacticalStyles.kSurface;
const Color kCardBg = TacticalStyles.kSurfaceLow;
const Color kGreen = TacticalStyles.kTertiary;

class LoginScreen extends StatefulWidget {
  final String? reactivationMessage;
  const LoginScreen({Key? key, this.reactivationMessage}) : super(key: key);

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _obscure = true;
  bool _oauthLegalAccepted = false;
  String _errorMessage = '';

  @override
  void initState() {
    super.initState();
    if (widget.reactivationMessage != null) {
      _errorMessage = widget.reactivationMessage!;
    }
    _checkReactivation();
  }

  Future<void> _checkReactivation() async {
    final prefs = await SharedPreferences.getInstance();
    final reactivated = prefs.getBool('account_reactivated') ?? false;
    if (reactivated) {
      await prefs.setBool('account_reactivated', false);
      if (mounted) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            backgroundColor: kCardBg,
            shape: RoundedRectangleBorder(side: const BorderSide(color: kGreen), borderRadius: BorderRadius.circular(14)),
            title: Text('HESAP AKTİF EDİLDİ', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kGreen, fontWeight: FontWeight.bold)),
            content: Text('Tekrar hoş geldiniz! Silme işleminiz iptal edildi ve hesabınız başarıyla aktif edildi.', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white70)),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: Text('TAMAM', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kGreen, fontWeight: FontWeight.bold)),
              ),
            ],
          ),
        );
      }
    }
  }

  Future<void> _ensureMandatoryName() async {
    final user = FirebaseAuth.instance.currentUser;
    String? existing = (await StorageHelper.getUserName())?.trim();
    if ((existing == null || existing.isEmpty) && user?.displayName != null && user!.displayName!.trim().isNotEmpty) {
      existing = user.displayName!.trim();
      await StorageHelper.saveUserName(existing);
    }
    if ((existing == null || existing.isEmpty) && user != null) {
      try {
        final doc = await FirebaseFirestore.instance.collection('users').doc(user.uid).get();
        final fsName = (doc.data()?['name'] ?? doc.data()?['ad'] ?? '').toString().trim();
        if (fsName.isNotEmpty) {
          existing = fsName;
          await StorageHelper.saveUserName(fsName);
        }
      } catch (_) {}
    }
    if (existing != null && existing.isNotEmpty) return;
    if (!mounted) return;

    final nameCtrl = TextEditingController();
    String localErr = '';
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => PopScope(
          canPop: false,
          child: AlertDialog(
            backgroundColor: kCardBg,
            shape: RoundedRectangleBorder(side: const BorderSide(color: kOrange), borderRadius: BorderRadius.circular(14)),
            title: Text('İSİM ZORUNLU', style: TacticalStyles.headline(color: kOrange, size: 18)),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Devam etmek ve ekip/acil durum kayıtlarında görünebilmek için adınızı girin:', style: TextStyle(color: Colors.white70, fontSize: 13)),
                const SizedBox(height: 12),
                TextField(
                  controller: nameCtrl,
                  autofocus: true,
                  textInputAction: TextInputAction.done,
                  style: const TextStyle(color: Colors.white),
                  decoration: const InputDecoration(
                    filled: true,
                    fillColor: TacticalStyles.kSurfaceLowest,
                    hintText: 'Ad Soyad',
                    hintStyle: TextStyle(color: Colors.white24),
                    enabledBorder: OutlineInputBorder(borderSide: BorderSide(color: TacticalStyles.kOutlineVariant)),
                    focusedBorder: OutlineInputBorder(borderSide: BorderSide(color: kOrange)),
                  ),
                ),
                if (localErr.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(localErr, style: const TextStyle(color: Colors.redAccent, fontSize: 12, fontWeight: FontWeight.bold)),
                ],
              ],
            ),
            actions: [
              ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: kOrange),
                onPressed: () async {
                  final entered = nameCtrl.text.trim();
                  if (entered.length < 2) {
                    setDlgState(() => localErr = 'Lütfen geçerli bir isim girin.');
                    return;
                  }
                  await StorageHelper.saveUserName(entered);
                  if (user != null) {
                    try {
                      await user.updateDisplayName(entered);
                      await FirebaseFirestore.instance.collection('users').doc(user.uid).set({'name': entered}, SetOptions(merge: true));
                    } catch (_) {}
                  }
                  if (ctx.mounted) Navigator.pop(ctx);
                },
                child: const Text('DEVAM ET', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _login() async {
    final email = _emailController.text.trim();
    final sifre = _passwordController.text;

    if (email.isEmpty || sifre.isEmpty) {
      if (mounted) setState(() => _errorMessage = 'KİMLİK VERİLERİ EKSİK');
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    try {
      final userCred = await CloudSyncService.signIn(email, sifre);
      if (!mounted) return;

      final isLogged = await StorageHelper.isUserLoggedIn();
      if ((userCred != null && userCred.user != null) || isLogged) {
        final kullanici = await DatabaseHelper.instance.kullaniciBul(email);
        if (!mounted) return;

        if (kullanici == null) {
          setState(() {
            _isLoading = false;
            _errorMessage = 'PROFİL SENKRONİZASYON HATASI';
          });
          return;
        }

        if ((kullanici['is_admin'] as int) == 1) {
          // Admin da ilk girişte onboarding görsün
          final prefs = await SharedPreferences.getInstance();
          if (mounted) {
            await StorageHelper.setSosActive(false);
          }
          await _ensureMandatoryName();
          if (!mounted) return;
          final onboardingDone = prefs.getBool('onboarding_complete_v1') ?? false;
          if (!onboardingDone && mounted) {
            Navigator.pushReplacement(context, MaterialPageRoute(
              builder: (_) => const OnboardingScreen(nextRoute: '/admin'),
            ));
          } else if (mounted) {
            Navigator.of(context).pushReplacementNamed('/admin');
          }
        } else {
          if (mounted) {
            await StorageHelper.setSosActive(false);
          }
          await _ensureMandatoryName();
          if (!mounted) return;
          // İlk giriş kontrolü — onboarding göster
          final prefs = await SharedPreferences.getInstance();
          final onboardingDone = prefs.getBool('onboarding_complete_v1') ?? false;
          if (!onboardingDone && mounted) {
            Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const OnboardingScreen()));
          } else if (mounted) {
            Navigator.of(context).pushReplacementNamed('/home');
          }
        }
      } else {
         setState(() {
           _isLoading = false;
           _errorMessage = 'ERİŞİM REDDEDİLDİ';
         });
      }
    } on FirebaseAuthException catch (e) {
      String msg = 'E-posta veya şifre hatalı.';
      if (e.code == 'invalid-email') msg = 'Geçersiz e-posta adresi.';
      
      setState(() {
        _isLoading = false;
        _errorMessage = msg.toUpperCase();
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'SİSTEMSEL HATA: $e';
      });
    }
  }

  void _googleLogin() async {
    if (!_oauthLegalAccepted) {
      setState(() => _errorMessage = 'GOOGLE/APPLE İLE DEVAM ETMEDEN ÖNCE KVKK VE KOŞULLARI ONAYLAYIN');
      return;
    }
    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    try {
      final userCred = await CloudSyncService.signInWithGoogle();
      if (!mounted) return;

      if (userCred != null && userCred.user != null) {
        if (mounted) {
          await StorageHelper.setSosActive(false);
        }
        await _ensureMandatoryName();
        if (!mounted) return;
        // İlk giriş kontrolü — onboarding göster
        final prefs = await SharedPreferences.getInstance();
        final onboardingDone = prefs.getBool('onboarding_complete_v1') ?? false;
        if (!onboardingDone && mounted) {
          Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const OnboardingScreen()));
        } else if (mounted) {
          Navigator.of(context).pushReplacementNamed('/home');
        }
      } else {
        setState(() => _isLoading = false);
      }
    } catch (e) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'GOOGLE GİRİŞ HATASI: $e';
      });
    }
  }

  void _appleLogin() async {
    if (!_oauthLegalAccepted) {
      setState(() => _errorMessage = 'GOOGLE/APPLE İLE DEVAM ETMEDEN ÖNCE KVKK VE KOŞULLARI ONAYLAYIN');
      return;
    }
    setState(() {
      _isLoading = true;
      _errorMessage = '';
    });

    try {
      final userCred = await CloudSyncService.signInWithApple();
      if (!mounted) return;

      if (userCred != null && userCred.user != null) {
        if (mounted) {
          await StorageHelper.setSosActive(false);
        }
        await _ensureMandatoryName();
        if (!mounted) return;
        // İlk giriş kontrolü — onboarding göster
        final prefs = await SharedPreferences.getInstance();
        final onboardingDone = prefs.getBool('onboarding_complete_v1') ?? false;
        if (!onboardingDone && mounted) {
          Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const OnboardingScreen()));
        } else if (mounted) {
          Navigator.of(context).pushReplacementNamed('/home');
        }
      } else {
        setState(() => _isLoading = false);
      }
    } catch (e) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'APPLE GİRİŞ HATASI: $e';
      });
    }
  }

  void _showForgotPasswordDialog() {
    final emailCtrl = TextEditingController(text: _emailController.text);
    
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: kCardBg,
        shape: RoundedRectangleBorder(side: const BorderSide(color: kOrange), borderRadius: BorderRadius.circular(14)),
        title: Text('ŞİFRE SIFIRLAMA', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kOrange, fontWeight: FontWeight.bold)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Hesabınıza bağlı e-posta adresini girin. Size bir sıfırlama bağlantısı göndereceğiz.', style: TextStyle(color: Colors.white70, fontSize: 13)),
            const SizedBox(height: 16),
            TextField(
              controller: emailCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                filled: true,
                fillColor: TacticalStyles.kSurfaceLowest,
                hintText: 'ornek@rota.plus',
                hintStyle: TextStyle(color: Colors.white24),
                enabledBorder: OutlineInputBorder(borderSide: BorderSide(color: TacticalStyles.kOutlineVariant)),
                focusedBorder: OutlineInputBorder(borderSide: BorderSide(color: kOrange)),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('İPTAL', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: kOrange),
            onPressed: () async {
              final email = emailCtrl.text.trim();
              if (email.isEmpty) return;
              
              Navigator.pop(ctx);
              
              try {
                await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
                    content: Text('Sıfırlama bağlantısı gönderildi! Lütfen e-postanızı (Spam dahil) kontrol edin.'),
                    backgroundColor: Colors.green,
                  ));
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                    content: Text('Bir hata oluştu veya bu e-posta kayıtlı değil.'),
                    backgroundColor: Colors.redAccent,
                  ));
                }
              }
            },
            child: const Text('GÖNDER', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBackground,
      body: Stack(
        children: [
          // Background Glow
          Positioned(
            top: -100,
            right: -100,
            child: Container(
              width: 300,
              height: 300,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kOrange.withOpacity(0.05),
              ),
            ),
          ),
          
          SingleChildScrollView(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: 80),
                  
                  // Tactical Logo & Title
                  Center(
                    child: Column(
                      children: [
                        FadeIn(
                          duration: const Duration(milliseconds: 900),
                          child: Container(
                            width: 144,
                            height: 144,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: kOrange.withOpacity(0.24),
                                  blurRadius: 32,
                                  spreadRadius: 4,
                                ),
                              ],
                            ),
                            child: Image.asset('assets/icon/tactical_logo.png', fit: BoxFit.contain),
                          ),
                        ),
                        const SizedBox(height: 20),
                        Text('ROTA+', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white, fontWeight: FontWeight.w900, fontSize: 36, letterSpacing: 2)),
                        Text('ACİL DURUM APP', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kOrange, fontSize: 16, letterSpacing: 3, fontWeight: FontWeight.bold)),
                      ],
                    ),
                  ),
                  
                  const SizedBox(height: 50),
                  
                  Text('OPERASYONEL GİRİŞ', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white, fontWeight: FontWeight.bold, fontSize: 24)),
                  const SizedBox(height: 8),
                  Text('Güvenli ağ erişimi için kimlik bilgilerinizi doğrulayın.', style: TextStyle(color: Colors.white38, fontSize: 13)),
                  
                  const SizedBox(height: 40),
                  
                  // Hata Mesajı
                  if (_errorMessage.isNotEmpty)
                    FadeInDown(
                      duration: const Duration(milliseconds: 300),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 24),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.red.withOpacity(0.1),
                          border: Border.all(color: Colors.redAccent.withOpacity(0.3)),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.gpp_bad, color: Colors.redAccent, size: 20),
                            const SizedBox(width: 12),
                            Expanded(child: Text(_errorMessage, style: const TextStyle(color: Colors.redAccent, fontSize: 12, fontWeight: FontWeight.bold))),
                          ],
                        ),
                      ),
                    ),
                  
                  // Form Fields
                  FadeInLeft(
                    delay: const Duration(milliseconds: 200),
                    child: _buildTacticalField('KULLANICI E-POSTA', _emailController, Icons.email_outlined, false),
                  ),
                  const SizedBox(height: 20),
                  FadeInLeft(
                    delay: const Duration(milliseconds: 400),
                    child: _buildTacticalField('GÜVENLİK ANAHTARI', _passwordController, Icons.lock_outline, true),
                  ),
                  
                  // Forgot Password
                  FadeInLeft(
                    delay: const Duration(milliseconds: 500),
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: _showForgotPasswordDialog,
                        child: Text('Şifremi Unuttum', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white54, fontSize: 13, fontWeight: FontWeight.w500)),
                      ),
                    ),
                  ),
                  
                  const SizedBox(height: 16),
                  
                  // Login Button
                  FadeInUp(
                    delay: const Duration(milliseconds: 600),
                    child: GestureDetector(
                      onTap: _isLoading ? null : _login,
                      child: Container(
                        width: double.infinity,
                        height: 56,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: _isLoading ? [Colors.grey.shade900, Colors.grey.shade800] : [const Color(0xFFFF9D42), kOrange],
                          ),
                          borderRadius: BorderRadius.circular(8),
                          boxShadow: _isLoading ? [] : [
                            BoxShadow(color: kOrange.withOpacity(0.3), blurRadius: 15, offset: const Offset(0, 5)),
                          ],
                        ),
                        child: _isLoading
                          ? const Center(child: SizedBox(width: 24, height: 24, child: CircularProgressIndicator(color: Colors.black, strokeWidth: 2)))
                          : Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text('SİSTEME ERİŞ', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.black, fontWeight: FontWeight.bold, fontSize: 18, letterSpacing: 1.5)),
                                const SizedBox(width: 12),
                                const Icon(Icons.security, color: Colors.black, size: 20),
                              ],
                            ),
                      ),
                    ),
                  ),
                  
                  const SizedBox(height: 18),

                  // KVKK & Kullanım Koşulları Onayı (Google / Apple ile giriş öncesi zorunlu)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: kCardBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: _oauthLegalAccepted ? kOrange.withOpacity(0.5) : TacticalStyles.kOutlineVariant,
                      ),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Checkbox(
                          value: _oauthLegalAccepted,
                          activeColor: kOrange,
                          checkColor: Colors.black,
                          visualDensity: VisualDensity.compact,
                          onChanged: (v) => setState(() => _oauthLegalAccepted = v ?? false),
                        ),
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: RichText(
                              text: TextSpan(
                                style: const TextStyle(color: Colors.white60, fontSize: 11.5, height: 1.4),
                                children: [
                                  const TextSpan(text: 'Google/Apple ile devam ederek '),
                                  TextSpan(
                                    text: 'Gizlilik ve Aydınlatma Metni',
                                    style: const TextStyle(color: kOrange, fontWeight: FontWeight.bold, decoration: TextDecoration.underline),
                                    recognizer: TapGestureRecognizer()
                                      ..onTap = () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.privacy))),
                                  ),
                                  const TextSpan(text: ' ve '),
                                  TextSpan(
                                    text: 'Kullanım Koşulları',
                                    style: const TextStyle(color: kOrange, fontWeight: FontWeight.bold, decoration: TextDecoration.underline),
                                    recognizer: TapGestureRecognizer()
                                      ..onTap = () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LegalScreen(type: LegalType.terms))),
                                  ),
                                  const TextSpan(text: '\'nı okuduğumu onaylıyorum.'),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 14),
                  
                  // Google Login Button
                  FadeInUp(
                    delay: const Duration(milliseconds: 700),
                    child: GestureDetector(
                      onTap: _isLoading ? null : _googleLogin,
                      child: Container(
                        width: double.infinity,
                        height: 56,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              width: 24,
                              height: 24,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(color: Colors.black26, width: 1.2),
                              ),
                              alignment: Alignment.center,
                              child: const Text(
                                'G',
                                style: TextStyle(color: Colors.black87, fontWeight: FontWeight.w900, fontSize: 15),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Text('GOOGLE İLE DEVAM ET', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.black, fontWeight: FontWeight.bold, fontSize: 16, letterSpacing: 1)),
                          ],
                        ),
                      ),
                    ),
                  ),
                  
                  const SizedBox(height: 16),
                  
                  // Apple Login Button
                  FadeInUp(
                    delay: const Duration(milliseconds: 800),
                    child: GestureDetector(
                      onTap: _isLoading ? null : _appleLogin,
                      child: Container(
                        width: double.infinity,
                        height: 56,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.apple, color: Colors.black, size: 28),
                            const SizedBox(width: 8),
                            Text('APPLE İLE DEVAM ET', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.black, fontWeight: FontWeight.bold, fontSize: 16, letterSpacing: 1)),
                          ],
                        ),
                      ),
                    ),
                  ),
                  
                  const SizedBox(height: 30),
                  
                  // Footer Links
                  Center(
                    child: Column(
                      children: [
                        TextButton(
                          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const RegisterScreen())),
                          child: RichText(
                            text: TextSpan(
                              text: 'Henüz kaydınız yok mu? ',
                              style: const TextStyle(color: Colors.white38, fontSize: 13),
                              children: [
                                TextSpan(text: 'YENİ HESAP AÇ', style: TextStyle(color: kOrange, fontWeight: FontWeight.bold)),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 40),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(width: 8, height: 8, decoration: const BoxDecoration(color: kGreen, shape: BoxShape.circle)),
                            const SizedBox(width: 10),
                            Text('SİSTEM DURUMU: OPTİMAL', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white24, fontSize: 11, letterSpacing: 1)),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 40),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTacticalField(String label, TextEditingController controller, IconData icon, bool isPassword) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TacticalStyles.labelCaps(color: kOrange, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.4)),
        const SizedBox(height: 8),
        Container(
          decoration: TacticalStyles.recessedDecoration(radius: 16),
          child: TextField(
            controller: controller,
            obscureText: isPassword ? _obscure : false,
            style: TacticalStyles.body(color: TacticalStyles.kOnSurface, fontSize: 14.5),
            decoration: InputDecoration(
              prefixIcon: Icon(icon, color: TacticalStyles.kOnSurfaceVariant, size: 20),
              suffixIcon: isPassword ? IconButton(
                icon: Icon(_obscure ? Icons.visibility_off : Icons.visibility, color: TacticalStyles.kOnSurfaceVariant, size: 20),
                onPressed: () => setState(() => _obscure = !_obscure),
              ) : null,
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
              hintText: isPassword ? '••••••••' : 'ornek@rota.plus',
              hintStyle: const TextStyle(color: Colors.white24),
            ),
          ),
        ),
      ],
    );
  }
}

