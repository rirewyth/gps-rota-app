import 'package:flutter/material.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../services/tactical_styles.dart';

/// 5651 sayılı Kanun (hukuka aykırı içerik) ve 5846 sayılı FSEK (telif hakkı uyar-kaldır)
/// kapsamında yapılandırılmış içerik / kullanıcı şikayet formu.
class ReportContentSheet {
  static const List<Map<String, String>> reasons = [
    {'code': 'copyright_5846', 'label': 'Telif Hakkı İhlali'},
    {'code': 'defamation_5651', 'label': 'Hakaret, Tehdit veya Kişilik Hakları İhlali'},
    {'code': 'privacy_violation', 'label': 'Özel Hayatın Gizliliği / Kişisel Veri İhlali'},
    {'code': 'hate_violence', 'label': 'Müstehcenlik, Şiddet veya Nefret Söylemi'},
    {'code': 'spam_false', 'label': 'Spam, Yanıltıcı veya Asılsız İhbar'},
    {'code': 'other', 'label': 'Diğer Hukuka Aykırı İçerik'},
  ];

  static Future<void> show(
    BuildContext context, {
    required String targetType, // 'post' | 'comment' | 'profile' | 'chat_message' | 'team_message'
    required String targetId,
    required String reportedUserId,
    String? parentId, // postId for comments, chatId for chat messages, teamId for team messages
    String? targetPreview,
  }) async {
    final currentUser = FirebaseAuth.instance.currentUser;
    if (currentUser == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Bildirim göndermek için giriş yapmalısınız.')),
      );
      return;
    }

    String selectedCode = reasons.first['code']!;
    final detailsCtrl = TextEditingController();
    final contactEmailCtrl = TextEditingController(text: currentUser.email ?? '');
    bool submitting = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: TacticalStyles.kSurfaceLow,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final isCopyright = selectedCode == 'copyright_5846';
          final selectedLabel = reasons.firstWhere((r) => r['code'] == selectedCode)['label']!;

          return Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              18,
              20,
              MediaQuery.of(ctx).viewInsets.bottom + 24,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: 14),
                      decoration: BoxDecoration(
                        color: Colors.white24,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const Row(
                    children: [
                      Icon(Icons.flag_rounded, color: TacticalStyles.kPrimaryContainer, size: 22),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'İçerik veya Telif İhlali Bildir',
                          style: TextStyle(
                            color: TacticalStyles.kOnSurface,
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Bildiriminiz en geç 24 saat içinde incelenir. Telif veya hukuka aykırılık tespitinde içerik kaldırılır.',
                    style: TextStyle(color: TacticalStyles.kOnSurfaceVariant, fontSize: 12),
                  ),
                  const SizedBox(height: 14),
                  ...reasons.map((r) {
                    final code = r['code']!;
                    return RadioListTile<String>(
                      contentPadding: EdgeInsets.zero,
                      dense: true,
                      activeColor: TacticalStyles.kPrimaryContainer,
                      value: code,
                      groupValue: selectedCode,
                      title: Text(
                        r['label']!,
                        style: const TextStyle(color: TacticalStyles.kOnSurface, fontSize: 13),
                      ),
                      onChanged: (v) {
                        if (v != null) setSheetState(() => selectedCode = v);
                      },
                    );
                  }),
                  const SizedBox(height: 10),
                  TextField(
                    controller: detailsCtrl,
                    maxLines: 3,
                    style: const TextStyle(color: TacticalStyles.kOnSurface, fontSize: 13),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: TacticalStyles.kSurfaceLowest,
                      hintText: isCopyright
                          ? 'Hak sahipliği açıklaması ve eser bilgisini yazın...'
                          : 'Kısa açıklama ekleyin (isteğe bağlı)...',
                      hintStyle: const TextStyle(color: Colors.white38, fontSize: 12),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: TacticalStyles.kOutlineVariant),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: contactEmailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    style: const TextStyle(color: TacticalStyles.kOnSurface, fontSize: 13),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: TacticalStyles.kSurfaceLowest,
                      labelText: 'Geri Dönüş E-posta Adresiniz',
                      labelStyle: const TextStyle(color: Colors.white54, fontSize: 12),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: TacticalStyles.kOutlineVariant),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: TacticalStyles.kPrimaryContainer,
                        foregroundColor: Colors.black,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      onPressed: submitting
                          ? null
                          : () async {
                              setSheetState(() => submitting = true);
                              try {
                                final typeKey = targetType == 'post' ? 'report_post' : 'report_$targetType';
                                await FirebaseFirestore.instance.collection('reports').add({
                                  'type': typeKey,
                                  'targetType': targetType,
                                  'targetId': targetId,
                                  'post_id': targetType == 'post' ? targetId : (parentId ?? ''),
                                  'parentId': parentId ?? '',
                                  'targetPreview': (targetPreview ?? '').trim(),
                                  'reporter': currentUser.uid,
                                  'reported_user': reportedUserId,
                                  'reasonCode': selectedCode,
                                  'reason': selectedLabel,
                                  'details': detailsCtrl.text.trim(),
                                  'contactEmail': contactEmailCtrl.text.trim(),
                                  'status': 'OPEN',
                                  'timestamp': FieldValue.serverTimestamp(),
                                });
                                if (ctx.mounted) Navigator.pop(ctx);
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: Text('Bildiriminiz alındı. 24 saat içinde incelenecektir.'),
                                      backgroundColor: Colors.green,
                                    ),
                                  );
                                }
                              } catch (e) {
                                setSheetState(() => submitting = false);
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text('Bildirim gönderilemedi: $e'), backgroundColor: Colors.red),
                                  );
                                }
                              }
                            },
                      child: submitting
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(color: Colors.black, strokeWidth: 2),
                            )
                          : const Text(
                              'BİLDİRİMİ GÖNDER',
                              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                            ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
