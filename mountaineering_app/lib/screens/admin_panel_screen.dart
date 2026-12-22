import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:image_picker/image_picker.dart';
import 'package:image/image.dart' as img;
import 'profile_screen.dart';
import '../services/routing_service.dart';
import '../services/tactical_styles.dart';

class AdminPanelScreen extends StatefulWidget {
  const AdminPanelScreen({Key? key}) : super(key: key);

  @override
  State<AdminPanelScreen> createState() => _AdminPanelScreenState();
}

class _AdminPanelScreenState extends State<AdminPanelScreen>
    with SingleTickerProviderStateMixin {
  static const Color kOrange = TacticalStyles.kPrimaryContainer;
  static const Color kBackground = TacticalStyles.kSurface;
  static const Color kCardBg = TacticalStyles.kSurfaceLow;
  static const Color kGreen = TacticalStyles.kTertiary;

  late TabController _tabController;

  // Duyuru
  final TextEditingController _duyuruBaslikCtrl = TextEditingController();
  final TextEditingController _duyuruIcerikCtrl = TextEditingController();
  String _duyuruSeviye = 'normal'; // normal | warning | critical
  bool _duyuruGonderiyor = false;
  String? _duyuruImageBase64;

  // Fire marker
  final TextEditingController _fireNameCtrl = TextEditingController();
  final TextEditingController _fireLatCtrl = TextEditingController();
  final TextEditingController _fireLngCtrl = TextEditingController();
  final TextEditingController _fireDescCtrl = TextEditingController();
  final TextEditingController _fireTeamCtrl = TextEditingController();
  String _fireStatus = 'Aktif';

  // Stats
  int _totalUsers = 0;
  int _premiumUsers = 0;
  int _totalPosts = 0;

  // Data
  List<QueryDocumentSnapshot> _users = [];
  List<QueryDocumentSnapshot> _posts = [];
  bool _isLoading = true;
  String _searchQuery = '';

  // Map markers (real user locations)
  List<Map<String, dynamic>> _liveMarkers = [];
  List<QueryDocumentSnapshot> _guideApps = [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 9, vsync: this);
    _loadAll();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _duyuruBaslikCtrl.dispose();
    _duyuruIcerikCtrl.dispose();
    _fireNameCtrl.dispose();
    _fireLatCtrl.dispose();
    _fireLngCtrl.dispose();
    _fireDescCtrl.dispose();
    _fireTeamCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _isLoading = true);
    await Future.wait([_loadUsers(), _loadPosts(), _loadMapData(), _loadGuideApps()]);
    if (mounted) setState(() => _isLoading = false);
  }

  Future<void> _loadUsers() async {
    try {
      final snap = await FirebaseFirestore.instance
          .collection('users')
          .orderBy('kayit_tarihi', descending: true)
          .limit(100)
          .get();
      if (!mounted) return;
      setState(() {
        _users = snap.docs;
        _totalUsers = snap.docs.length;
        _premiumUsers = snap.docs.where((d) => d.data()['is_premium'] == true).length;
      });
    } catch (e) {
      // Try without ordering if index missing
      try {
        final snap = await FirebaseFirestore.instance.collection('users').limit(100).get();
        if (!mounted) return;
        setState(() {
          _users = snap.docs;
          _totalUsers = snap.docs.length;
          _premiumUsers = snap.docs.where((d) => d.data()['is_premium'] == true).length;
        });
      } catch (_) {}
    }
  }

  Future<void> _loadPosts() async {
    try {
      final snap = await FirebaseFirestore.instance
          .collection('posts')
          .orderBy('timestamp', descending: true)
          .limit(100)
          .get();
      if (!mounted) return;
      setState(() {
        _posts = snap.docs;
        _totalPosts = snap.docs.length;
      });
    } catch (_) {}
  }

  Future<void> _loadMapData() async {
    final List<Map<String, dynamic>> markers = [];
    try {
      final snap = await FirebaseFirestore.instance.collection('users').get();
      for (final doc in snap.docs) {
        final data = doc.data();
        // Try sub-collection last location
        try {
          final locSnap = await FirebaseFirestore.instance
              .collection('users')
              .doc(doc.id)
              .collection('location_history')
              .orderBy('cihaz_senkronizasyon_saati', descending: true)
              .limit(1)
              .get();
          if (locSnap.docs.isNotEmpty) {
            final loc = locSnap.docs.first.data();
            final lat = (loc['enlem'] as num?)?.toDouble();
            final lng = (loc['boylam'] as num?)?.toDouble();
            if (lat != null && lng != null) {
              markers.add({
                'lat': lat,
                'lng': lng,
                'name': data['name'] ?? 'Kullanıcı',
                'is_premium': data['is_premium'] ?? false,
                'is_online': data['is_online'] ?? false,
                'pic': data['profile_pic_url'] ?? '',
              });
            }
          }
        } catch (_) {}
      }
    } catch (_) {}
    if (mounted) setState(() => _liveMarkers = markers);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBackground,
      appBar: AppBar(
        backgroundColor: TacticalStyles.kSurfaceLowest,
        title: Text('ROTA+ ADMİN',
            style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], 
                fontWeight: FontWeight.w800, fontSize: 16, color: kOrange)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: TacticalStyles.kOnSurface),
            onPressed: _loadAll,
            tooltip: 'Yenile',
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: kOrange))
          : Column(
              children: [
                // Stat Cards
                Container(
                  padding: const EdgeInsets.all(12),
                  color: kBackground,
                  child: Column(
                    children: [
                      Row(children: [
                        _buildStatCard('KULLANICI', _totalUsers.toString(), Icons.people, TacticalStyles.kSecondaryContainer),
                        const SizedBox(width: 10),
                        _buildStatCard('PREMİUM', _premiumUsers.toString(), Icons.star, Colors.amber),
                      ]),
                      const SizedBox(height: 10),
                      Row(children: [
                        _buildStatCard('GÖNDERI', _totalPosts.toString(), Icons.article, kGreen),
                        const SizedBox(width: 10),
                        _buildStatCard('CANLI', _liveMarkers.where((m) => m['is_online'] == true).length.toString(), Icons.location_on, TacticalStyles.kError),
                      ]),
                    ],
                  ),
                ),

                // TabBar
                Container(
                  color: TacticalStyles.kSurfaceLowest,
                  child: TabBar(
                    controller: _tabController,
                    indicatorColor: kOrange,
                    labelColor: kOrange,
                    unselectedLabelColor: TacticalStyles.kOnSurfaceVariant,
                    isScrollable: true,
                    labelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 10),
                    tabs: const [
                      Tab(icon: Icon(Icons.people, size: 18), text: 'KULLANICILAR'),
                      Tab(icon: Icon(Icons.article, size: 18), text: 'GÖNDERİLER'),
                      Tab(icon: Icon(Icons.map, size: 18), text: 'CANLI HARİTA'),
                      Tab(icon: Icon(Icons.verified_user, size: 18), text: 'BAŞVURULAR'),
                      Tab(icon: Icon(Icons.bar_chart, size: 18), text: 'İSTATİSTİK'),
                      Tab(icon: Icon(Icons.campaign, size: 18), text: 'DUYURULAR'),
                      Tab(icon: Icon(Icons.report, size: 18), text: 'ŞİKAYETLER'),
                      Tab(icon: Icon(Icons.local_fire_department, size: 18), text: 'YANGINLAR'),
                      Tab(icon: Icon(Icons.warning_amber_rounded, size: 18), text: 'İHBARLAR'),
                    ],
                  ),
                ),

                Expanded(
                  child: TabBarView(
                    controller: _tabController,
                    children: [
                      _buildUsersTab(),
                      _buildPostsTab(),
                      _buildLiveMapTab(),
                      _buildGuideAppsTab(),
                      _buildStatsTab(),
                      _buildAnnouncementsTab(),
                      _buildReportsTab(),
                      _buildFiresTab(),
                      _buildDisasterIncidentsTab(),
                    ],
                  ),
                ),
              ],
            ),
    );
  }

  // ── USERS TAB ────────────────────────────────────────────────────
  Widget _buildUsersTab() {
    final filtered = _users.where((doc) {
      final data = doc.data() as Map<String, dynamic>;
      final name = (data['name'] ?? '').toString().toLowerCase();
      final email = (data['email'] ?? '').toString().toLowerCase();
      return _searchQuery.isEmpty || name.contains(_searchQuery) || email.contains(_searchQuery);
    }).toList();

    return Column(
      children: [
        // Search bar
        Padding(
          padding: const EdgeInsets.all(12),
          child: TextField(
            onChanged: (v) => setState(() => _searchQuery = v.toLowerCase()),
            style: const TextStyle(color: Colors.white),
            decoration: InputDecoration(
              hintText: 'Kullanıcı ara...',
              hintStyle: const TextStyle(color: Colors.white38),
              prefixIcon: const Icon(Icons.search, color: Colors.white38),
              filled: true,
              fillColor: kCardBg,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide.none),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: kOrange)),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(children: [
            const Icon(Icons.people, color: kOrange, size: 14),
            const SizedBox(width: 6),
            Text('${filtered.length} kullanıcı', style: const TextStyle(color: Colors.white54, fontSize: 12)),
          ]),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            itemCount: filtered.length,
            itemBuilder: (ctx, i) {
              final doc = filtered[i];
              final data = doc.data() as Map<String, dynamic>;
              final isAdmin = data['is_admin'] == true;
              final isPremium = data['is_premium'] == true;
              final isOnline = data['is_online'] == true;
              final name = data['name'] ?? 'Kullanıcı';
              final email = data['email'] ?? '';
              final pic = data['profile_pic_url'] ?? '';
              final Timestamp? kayit = data['kayit_tarihi'];
              final roles = (data['roles'] as List<dynamic>?) ?? [];

              return GestureDetector(
                onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => ProfileScreen(targetUserId: doc.id))),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isAdmin ? kOrange.withOpacity(0.08) : kCardBg,
                    border: Border.all(color: isAdmin ? kOrange.withOpacity(0.3) : Colors.white10),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      Stack(
                        children: [
                          CircleAvatar(
                            radius: 22,
                            backgroundColor: kOrange.withOpacity(0.2),
                            backgroundImage: pic.startsWith('base64:')
                                ? MemoryImage(base64Decode(pic.substring(7))) as ImageProvider
                                : (pic.isNotEmpty ? NetworkImage(pic) as ImageProvider : null),
                            child: pic.isEmpty ? Text(name[0].toUpperCase(), style: const TextStyle(color: kOrange, fontWeight: FontWeight.bold)) : null,
                          ),
                          if (isOnline)
                            Positioned(
                              bottom: 0, right: 0,
                              child: Container(
                                width: 11, height: 11,
                                decoration: BoxDecoration(color: Colors.greenAccent, shape: BoxShape.circle, border: Border.all(color: Colors.black, width: 2)),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(children: [
                              Text(name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                              const SizedBox(width: 6),
                              if (isAdmin) _badge('ADMİN', kOrange),
                              if (isPremium && !isAdmin) _badge('PREMIUM', Colors.amber),
                              ...roles.where((r) => r != 'Admin' && r != 'Premium').map((r) => _badge(r.toString(), Colors.purpleAccent)),
                            ]),
                            Text(email, style: const TextStyle(color: Colors.white38, fontSize: 11)),
                            if (kayit != null)
                              Text('Kayıt: ${_formatTs(kayit)}', style: const TextStyle(color: Colors.white24, fontSize: 10)),
                          ],
                        ),
                      ),
                      PopupMenuButton<String>(
                        color: TacticalStyles.kSurfaceHigh,
                        icon: const Icon(Icons.more_vert, color: TacticalStyles.kOnSurfaceVariant, size: 20),
                        onSelected: (v) => _userAction(doc.id, v, isPremium, isAdmin, name),
                        itemBuilder: (ctx) => [
                          PopupMenuItem(value: 'premium', child: Row(children: [Icon(isPremium ? Icons.star_border : Icons.star, color: Colors.amber, size: 18), const SizedBox(width: 8), Text(isPremium ? "Premium'u Kaldır" : 'Premium Yap', style: const TextStyle(color: Colors.white))])),
                          const PopupMenuItem(value: 'badge', child: Row(children: [Icon(Icons.badge, color: Colors.purpleAccent, size: 18), SizedBox(width: 8), Text('Rozet Düzenle', style: TextStyle(color: Colors.white))])),
                          const PopupMenuItem(value: 'admin', child: Row(children: [Icon(Icons.shield, color: kOrange, size: 18), SizedBox(width: 8), Text('Admin Yap/Kaldır', style: TextStyle(color: Colors.white))])),
                          PopupMenuItem(value: 'sil', child: Row(children: [const Icon(Icons.delete_outline, color: Colors.redAccent, size: 18), const SizedBox(width: 8), Text(name + ' Sil', style: const TextStyle(color: Colors.redAccent))])),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  void _userAction(String uid, String action, bool isPremium, bool isAdmin, String name) async {
    if (action == 'premium') {
      final newStatus = !isPremium;
      try {
        final doc = await FirebaseFirestore.instance.collection('users').doc(uid).get();
        final currentRoles = List<String>.from(doc.data()?['roles'] ?? []);
        
        if (newStatus) {
          if (!currentRoles.contains('Premium')) currentRoles.add('Premium');
        } else {
          currentRoles.remove('Premium');
        }

        await FirebaseFirestore.instance.collection('users').doc(uid).update({
          'is_premium': newStatus,
          'is_premium_fixed': newStatus,
          'roles': currentRoles,
          if (newStatus) 'premium_expiry': Timestamp.fromDate(DateTime.now().add(const Duration(days: 3650))) // 10 Yıllık Premium
          else 'premium_expiry': FieldValue.delete(),
        });
        
        _showSnack(newStatus ? '✓ $name premium yapıldı (10 Yıllık + Sabit)!' : 'Premium kaldırıldı.');
        _loadUsers();
      } catch (e) {
        _showSnack('Hata oluştu: $e', error: true);
      }
    } else if (action == 'admin') {
      await FirebaseFirestore.instance.collection('users').doc(uid).update({'is_admin': !isAdmin});
      _showSnack(isAdmin ? 'Admin yetkisi kaldırıldı.' : '✓ $name admin yapıldı!');
      _loadUsers();
    } else if (action == 'badge') {
      _showBadgeDialog(uid, name);
    } else if (action == 'sil') {
      final conf = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          backgroundColor: kCardBg,
          title: Text('$name Silinsin mi?', style: const TextStyle(color: Colors.white)),
          content: const Text('Firestore kaydı silinecek.', style: TextStyle(color: Colors.white70)),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('İPTAL')),
            ElevatedButton(style: ElevatedButton.styleFrom(backgroundColor: Colors.red.shade900), onPressed: () => Navigator.pop(ctx, true), child: const Text('SİL')),
          ],
        ),
      );
      if (conf == true) {
        await FirebaseFirestore.instance.collection('users').doc(uid).delete();
        _showSnack('Kullanıcı silindi.');
        _loadUsers();
      }
    }
  }

  void _showBadgeDialog(String uid, String name) async {
    final allBadges = ['VIP', 'Moderatör', 'Rehber', 'Kurtarma Ekibi', 'Doktor', 'Uzman', 'Beta Tester'];
    final doc = await FirebaseFirestore.instance.collection('users').doc(uid).get();
    final current = List<String>.from((doc.data()?['roles'] as List<dynamic>?) ?? []);
    final selected = List<String>.from(current);

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          backgroundColor: kCardBg,
          title: Text('$name - Rozetler', style: const TextStyle(color: kOrange, fontWeight: FontWeight.bold)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: allBadges.map((b) => CheckboxListTile(
              value: selected.contains(b),
              onChanged: (v) => setS(() { if (v == true) selected.add(b); else selected.remove(b); }),
              title: Text(b, style: const TextStyle(color: Colors.white)),
              activeColor: kOrange,
              checkColor: Colors.black,
            )).toList(),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('İPTAL', style: TextStyle(color: Colors.white54))),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: kOrange),
              onPressed: () async {
                await FirebaseFirestore.instance.collection('users').doc(uid).update({'roles': selected});
                if (ctx.mounted) { Navigator.pop(ctx); _showSnack('✓ Rozetler güncellendi.'); _loadUsers(); }
              },
              child: const Text('KAYDET', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );
  }

  // ── POSTS TAB ────────────────────────────────────────────────────
  Widget _buildPostsTab() {
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: _posts.length,
      itemBuilder: (ctx, i) {
        final doc = _posts[i];
        final data = doc.data() as Map<String, dynamic>;
        final user = data['user'] ?? 'Kullanıcı';
        final desc = data['desc'] ?? '';
        final likes = (data['likes'] as List<dynamic>?)?.length ?? 0;
        final Timestamp? ts = data['timestamp'];
        final postType = data['postType'] ?? 'normal';
        final imageUrl = data['imageUrl'] ?? '';

        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          decoration: BoxDecoration(color: kCardBg, borderRadius: BorderRadius.circular(10), border: Border.all(color: Colors.white10)),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: kOrange.withOpacity(0.15),
              child: postType == 'route'
                  ? const Icon(Icons.route, color: kOrange, size: 18)
                  : (imageUrl.isNotEmpty ? const Icon(Icons.image, color: kOrange, size: 18) : const Icon(Icons.article, color: kOrange, size: 18)),
            ),
            title: Text(user, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (desc.isNotEmpty) Text(desc, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white54, fontSize: 11)),
                Row(children: [
                  const Icon(Icons.favorite, color: Colors.redAccent, size: 12),
                  const SizedBox(width: 3),
                  Text('$likes', style: const TextStyle(color: Colors.white38, fontSize: 10)),
                  const SizedBox(width: 10),
                  if (ts != null) Text(_formatTs(ts), style: const TextStyle(color: Colors.white24, fontSize: 10)),
                ]),
              ],
            ),
            trailing: IconButton(
              icon: const Icon(Icons.delete_outline, color: Colors.redAccent, size: 20),
              onPressed: () async {
                final conf = await showDialog<bool>(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    backgroundColor: kCardBg,
                    title: const Text('Gönderiyi Sil', style: TextStyle(color: Colors.white)),
                    content: Text('"$user" kullanıcısının gönderisi silinsin mi?', style: const TextStyle(color: Colors.white70)),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('İPTAL')),
                      ElevatedButton(style: ElevatedButton.styleFrom(backgroundColor: Colors.red.shade900), onPressed: () => Navigator.pop(ctx, true), child: const Text('SİL')),
                    ],
                  ),
                );
                if (conf == true) {
                  await FirebaseFirestore.instance.collection('posts').doc(doc.id).delete();
                  _showSnack('Gönderi silindi.');
                  _loadPosts();
                }
              },
            ),
          ),
        );
      },
    );
  }

  // ── LIVE MAP TAB ─────────────────────────────────────────────────
  Widget _buildLiveMapTab() {
    final onlineCount = _liveMarkers.where((m) => m['is_online'] == true).length;
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          color: kCardBg,
          child: Row(children: [
            Container(width: 10, height: 10, decoration: const BoxDecoration(color: Colors.greenAccent, shape: BoxShape.circle)),
            const SizedBox(width: 8),
            Text('$onlineCount çevrimiçi kullanıcı  ·  ${_liveMarkers.length} konum kaydı',
                style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.bold)),
            const Spacer(),
            GestureDetector(
              onTap: _loadMapData,
              child: const Icon(Icons.refresh, color: Colors.white38, size: 18),
            ),
          ]),
        ),
        Expanded(
          child: _liveMarkers.isEmpty
              ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Icon(Icons.location_off, color: Colors.white12, size: 48),
                  const SizedBox(height: 12),
                  const Text('Henüz konum verisi yok.\nKullanıcılar konum paylaşırsa burada görünür.', style: TextStyle(color: Colors.white30, fontSize: 12), textAlign: TextAlign.center),
                ]))
              : FlutterMap(
                  options: MapOptions(
                    initialCenter: _liveMarkers.isNotEmpty
                        ? LatLng(_liveMarkers.first['lat'], _liveMarkers.first['lng'])
                        : const LatLng(39.5, 34.5),
                    initialZoom: _liveMarkers.length == 1 ? 10.0 : 6.0,
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
                      subdomains: const ['a', 'b', 'c'],
                      userAgentPackageName: 'com.rota_plus.mountaineering.app',
                    ),
                    MarkerLayer(
                      markers: _liveMarkers.map((m) {
                        final isOnline = m['is_online'] == true;
                        return Marker(
                          point: LatLng(m['lat'], m['lng']),
                          width: 48,
                          height: 58,
                          child: GestureDetector(
                            onTap: () => _showMarkerInfo(context, m),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Stack(children: [
                                  Container(
                                    width: 36, height: 36,
                                    decoration: BoxDecoration(
                                      color: isOnline ? kGreen.withOpacity(0.2) : kOrange.withOpacity(0.2),
                                      shape: BoxShape.circle,
                                      border: Border.all(color: isOnline ? kGreen : kOrange, width: 2),
                                    ),
                                    child: const Icon(Icons.person_pin_circle, color: Colors.white, size: 18),
                                  ),
                                  if (isOnline)
                                    Positioned(
                                      top: 0, right: 0,
                                      child: Container(width: 10, height: 10, decoration: const BoxDecoration(color: Colors.greenAccent, shape: BoxShape.circle)),
                                    ),
                                ]),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                  decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(4)),
                                  child: Text(m['name'].toString().split(' ').first, style: const TextStyle(color: Colors.white, fontSize: 8)),
                                ),
                              ],
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ],
                ),
        ),
        Container(
          padding: const EdgeInsets.all(10),
          color: kCardBg,
          child: const Row(children: [
            Icon(Icons.info_outline, color: Colors.white24, size: 14),
            SizedBox(width: 8),
            Expanded(child: Text('Kullanıcıların gerçek son konumları gösterilmektedir. Yeşil = çevrimiçi, Turuncu = çevrimdışı.',
                style: TextStyle(color: Colors.white30, fontSize: 10, fontStyle: FontStyle.italic))),
          ]),
        ),
      ],
    );
  }

  void _showMarkerInfo(BuildContext ctx, Map<String, dynamic> m) {
    showModalBottomSheet(
      context: ctx,
      backgroundColor: kCardBg,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (_) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Row(children: [
            Container(width: 10, height: 10, decoration: BoxDecoration(color: m['is_online'] == true ? Colors.greenAccent : Colors.white38, shape: BoxShape.circle)),
            const SizedBox(width: 8),
            Text(m['name'], style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)),
            const SizedBox(width: 8),
            if (m['is_premium'] == true) _badge('PREMIUM', Colors.amber),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            const Icon(Icons.location_on, color: kOrange, size: 14),
            const SizedBox(width: 6),
            Text('${m['lat'].toStringAsFixed(5)}, ${m['lng'].toStringAsFixed(5)}', style: const TextStyle(color: Colors.white54, fontSize: 12)),
          ]),
          const SizedBox(height: 4),
          Text(m['is_online'] == true ? '🟢 Şu an çevrimiçi' : '⚫ Çevrimdışı', style: const TextStyle(color: Colors.white54, fontSize: 12)),
        ]),
      ),
    );
  }

  // ── GUIDE APPS TAB ──────────────────────────────────────────────
  Widget _buildGuideAppsTab() {
    if (_guideApps.isEmpty) {
      return const Center(child: Text('Bekleyen başvuru bulunamadı.', style: TextStyle(color: Colors.white38)));
    }
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: _guideApps.length,
      itemBuilder: (ctx, i) {
        final doc = _guideApps[i];
        final data = doc.data() as Map<String, dynamic>;
        final name = data['name'] ?? 'Kullanıcı';
        final email = data['email'] ?? '';
        final status = data['status'] ?? 'pending';
        final isPdf = data['is_pdf'] == true;
        final base64Cert = data['certificate_base64'] ?? '';
        final fileName = data['file_name'] ?? 'belge.png';

        return Container(
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: kCardBg,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: status == 'pending' ? kOrange.withOpacity(0.3) : Colors.white10),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(backgroundColor: kOrange.withOpacity(0.1), child: Icon(isPdf ? Icons.picture_as_pdf : Icons.image, color: kOrange, size: 20)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                      Text(email, style: const TextStyle(color: Colors.white38, fontSize: 11)),
                    ]),
                  ),
                  _badge(status.toUpperCase(), status == 'approved' ? kGreen : (status == 'rejected' ? Colors.redAccent : Colors.amber)),
                ],
              ),
              const SizedBox(height: 12),
              const Divider(color: Colors.white10),
              const SizedBox(height: 8),
              Text('Dosya: $fileName', style: const TextStyle(color: Colors.white70, fontSize: 12)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(backgroundColor: Colors.blueGrey.shade800, padding: const EdgeInsets.symmetric(vertical: 8)),
                      icon: const Icon(Icons.visibility, size: 16),
                      label: const Text('DOSYAYI GÖR', style: TextStyle(fontSize: 11)),
                      onPressed: () => _viewCertificate(name, base64Cert, isPdf),
                    ),
                  ),
                  if (status == 'pending') ...[
                    const SizedBox(width: 8),
                    IconButton(
                      icon: const Icon(Icons.check_circle, color: kGreen),
                      onPressed: () => _processGuideApp(doc.id, data['uid'], true),
                    ),
                    IconButton(
                      icon: const Icon(Icons.cancel, color: Colors.redAccent),
                      onPressed: () => _processGuideApp(doc.id, data['uid'], false),
                    ),
                  ],
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  void _viewCertificate(String name, String base64Data, bool isPdf) {
    if (base64Data.startsWith('base64:')) base64Data = base64Data.substring(7);
    final bytes = base64Decode(base64Data);

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: kCardBg,
        title: Text(name + ' - Sertifika', style: const TextStyle(color: TacticalStyles.kOnSurface, fontSize: 14)),
        content: SizedBox(
          width: double.maxFinite,
          height: 400,
          child: isPdf
              ? const Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.picture_as_pdf, color: TacticalStyles.kError, size: 64), SizedBox(height: 16), Text('PDF içeriği burada gösterilecek (PDF Viewer entegrasyonu gerekir)', style: TextStyle(color: TacticalStyles.kOnSurfaceVariant, fontSize: 12), textAlign: TextAlign.center)]))
              : InteractiveViewer(child: Image.memory(bytes)),
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('KAPAT'))],
      ),
    );
  }

  void _processGuideApp(String appId, String userUid, bool approved) async {
    try {
      if (approved) {
        // Kullanıcıya REHBER rozeti ekle
        final userDoc = await FirebaseFirestore.instance.collection('users').doc(userUid).get();
        List roles = List.from((userDoc.data()?['roles'] as List?) ?? []);
        if (!roles.contains('Rehber')) roles.add('Rehber');
        await FirebaseFirestore.instance.collection('users').doc(userUid).update({'roles': roles});
      }
      
      await FirebaseFirestore.instance.collection('guide_applications').doc(appId).update({
        'status': approved ? 'approved' : 'rejected',
      });
      
      _showSnack(approved ? '✓ Başvuru onaylandı!' : 'Başvuru reddedildi.');
      _loadGuideApps();
      _loadUsers();
    } catch (e) {
      _showSnack('İşlem başarısız: $e', error: true);
    }
  }

  // ── ANNOUNCEMENTS TAB ──────────────────────────────────────────────
  Widget _buildAnnouncementsTab() {
    return Column(
      children: [
        // ── Duyuru Oluşturma Formu ──────────────────────────────────
        Container(
          margin: const EdgeInsets.all(12),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: kCardBg,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: kOrange.withOpacity(0.3)),
          ),
          child: StatefulBuilder(
            builder: (ctx, setS) => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.campaign, color: kOrange, size: 20),
                    const SizedBox(width: 8),
                    Text('Yeni Duyuru',
                        style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], 
                            color: kOrange, fontWeight: FontWeight.w900, fontSize: 15)),
                  ],
                ),
                const SizedBox(height: 12),
                // Başlık
                TextField(
                  controller: _duyuruBaslikCtrl,
                  style: const TextStyle(color: TacticalStyles.kOnSurface),
                  decoration: InputDecoration(
                    hintText: 'Duyuru başlığı...',
                    hintStyle: const TextStyle(color: TacticalStyles.kOnSurfaceVariant, fontSize: 13),
                    filled: true,
                    fillColor: TacticalStyles.kSurfaceLowest,
                    border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8), borderSide: BorderSide.none),
                    focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: kOrange)),
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  ),
                ),
                const SizedBox(height: 8),
                // İçerik
                TextField(
                  controller: _duyuruIcerikCtrl,
                  style: const TextStyle(color: TacticalStyles.kOnSurface, fontSize: 13),
                  maxLines: 3,
                  decoration: InputDecoration(
                    hintText: 'Duyuru içeriği...',
                    hintStyle: const TextStyle(color: TacticalStyles.kOnSurfaceVariant, fontSize: 13),
                    filled: true,
                    fillColor: TacticalStyles.kSurfaceLowest,
                    border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8), borderSide: BorderSide.none),
                    focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: kOrange)),
                    contentPadding: const EdgeInsets.all(12),
                  ),
                ),
                const SizedBox(height: 10),
                // Fotoğraf Ekleme (Opsiyonel)
                Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: () async {
                        final picked = await ImagePicker().pickImage(
                          source: ImageSource.gallery,
                          maxWidth: 800,
                          maxHeight: 800,
                          imageQuality: 55,
                        );
                        if (picked == null) return;
                        var bytes = await picked.readAsBytes();
                        if (bytes.length > 550000) {
                          final decoded = img.decodeImage(bytes);
                          if (decoded != null) {
                            final resized = decoded.width > 720 ? img.copyResize(decoded, width: 720) : decoded;
                            bytes = img.encodeJpg(resized, quality: 55);
                          }
                        }
                        final encoded = base64Encode(bytes);
                        if (encoded.length > 900000) {
                          _showSnack('Fotoğraf boyutu çok büyük, daha küçük bir görsel seçin.', error: true);
                          return;
                        }
                        setS(() => _duyuruImageBase64 = encoded);
                      },
                      icon: const Icon(Icons.add_photo_alternate_outlined, color: kOrange, size: 18),
                      label: Text(
                        _duyuruImageBase64 == null ? 'Fotoğraf Ekle' : 'Fotoğrafı Değiştir',
                        style: const TextStyle(color: kOrange, fontSize: 12, fontWeight: FontWeight.bold),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: BorderSide(color: kOrange.withOpacity(0.5)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                    ),
                    if (_duyuruImageBase64 != null) ...[
                      const SizedBox(width: 10),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(6),
                        child: Image.memory(
                          base64Decode(_duyuruImageBase64!),
                          width: 42,
                          height: 42,
                          fit: BoxFit.cover,
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, color: Colors.redAccent, size: 18),
                        tooltip: 'Fotoğrafı Kaldır',
                        onPressed: () => setS(() => _duyuruImageBase64 = null),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 10),
                // Seviye Seçimi
                Row(
                  children: [
                    const Text('Seviye: ', style: TextStyle(color: Colors.white54, fontSize: 12)),
                    const SizedBox(width: 8),
                    for (final sev in [
                      ('normal', Colors.blue, Icons.info_outline),
                      ('warning', Colors.amber, Icons.warning_amber_outlined),
                      ('critical', Colors.redAccent, Icons.error_outline),
                    ])
                      GestureDetector(
                        onTap: () => setS(() => _duyuruSeviye = sev.$1),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          margin: const EdgeInsets.only(right: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: _duyuruSeviye == sev.$1
                                ? sev.$2.withOpacity(0.2)
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: _duyuruSeviye == sev.$1
                                  ? sev.$2
                                  : Colors.white24,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(sev.$3, color: sev.$2, size: 13),
                              const SizedBox(width: 4),
                              Text(
                                sev.$1.toUpperCase(),
                                style: TextStyle(
                                    color: sev.$2, fontSize: 10, fontWeight: FontWeight.bold),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: kOrange,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: _duyuruGonderiyor
                        ? const SizedBox(
                            width: 18, height: 18,
                            child: CircularProgressIndicator(color: Colors.black, strokeWidth: 2))
                        : const Icon(Icons.send, color: Colors.black, size: 18),
                    label: Text(
                      _duyuruGonderiyor ? 'GÖNDERİLİYOR...' : 'DUYURUYU YAYINLA',
                      style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], 
                          color: Colors.black, fontWeight: FontWeight.w900, fontSize: 13),
                    ),
                    onPressed: _duyuruGonderiyor ? null : () => _duyuruYayinla(setS),
                  ),
                ),
              ],
            ),
          ),
        ),

        // ── Mevcut Duyurular ────────────────────────────────────────
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          child: Row(
            children: [
              const Icon(Icons.list_alt, color: Colors.white38, size: 14),
              const SizedBox(width: 6),
              Text('Mevcut Duyurular',
                  style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], 
                      color: Colors.white38, fontSize: 12, fontWeight: FontWeight.bold)),
            ],
          ),
        ),
        Expanded(
          child: StreamBuilder<QuerySnapshot>(
            stream: FirebaseFirestore.instance
                .collection('announcements')
                .orderBy('timestamp', descending: true)
                .limit(50)
                .snapshots(),
            builder: (ctx, snap) {
              if (snap.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator(color: kOrange));
              }
              final docs = snap.data?.docs ?? [];
              if (docs.isEmpty) {
                return const Center(
                  child: Text('Henüz duyuru yok.',
                      style: TextStyle(color: Colors.white38, fontSize: 13)),
                );
              }
              return ListView.builder(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                itemCount: docs.length,
                itemBuilder: (ctx, i) {
                  final d = docs[i].data() as Map<String, dynamic>;
                  final sev = d['level'] ?? 'normal';
                  final Color sevColor = sev == 'critical'
                      ? Colors.redAccent
                      : sev == 'warning'
                          ? Colors.amber
                          : Colors.blue;
                  final IconData sevIcon = sev == 'critical'
                      ? Icons.error_outline
                      : sev == 'warning'
                          ? Icons.warning_amber_outlined
                          : Icons.info_outline;
                  final Timestamp? ts = d['timestamp'];

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: sevColor.withOpacity(0.07),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: sevColor.withOpacity(0.35)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(sevIcon, color: sevColor, size: 18),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(d['title'] ?? '',
                                  style: TextStyle(
                                      color: sevColor,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13)),
                              if ((d['body'] ?? '').isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text(d['body'] ?? '',
                                      style: const TextStyle(
                                          color: Colors.white70, fontSize: 12)),
                                ),
                              if ((d['imageBase64'] ?? '').toString().isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 8),
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(8),
                                    child: Image.memory(
                                      base64Decode(d['imageBase64']),
                                      height: 110,
                                      width: double.infinity,
                                      fit: BoxFit.cover,
                                    ),
                                  ),
                                ),
                              if (ts != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text(_formatTs(ts),
                                      style: const TextStyle(
                                          color: Colors.white24, fontSize: 10)),
                                ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline, color: Colors.white24, size: 18),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(),
                          onPressed: () async {
                            await FirebaseFirestore.instance
                                .collection('announcements')
                                .doc(docs[i].id)
                                .delete();
                            _showSnack('Duyuru silindi.');
                          },
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
        ),
      ],
    );
  }

  Future<void> _duyuruYayinla(StateSetter setS) async {
    final baslik = _duyuruBaslikCtrl.text.trim();
    final icerik = _duyuruIcerikCtrl.text.trim();
    if (baslik.isEmpty) {
      _showSnack('Başlık boş olamaz!', error: true);
      return;
    }
    setS(() => _duyuruGonderiyor = true);
    try {
      await FirebaseFirestore.instance.collection('announcements').add({
        'title': baslik,
        'body': icerik,
        'level': _duyuruSeviye,
        'imageBase64': _duyuruImageBase64 ?? '',
        'timestamp': FieldValue.serverTimestamp(),
      });
      _duyuruBaslikCtrl.clear();
      _duyuruIcerikCtrl.clear();
      setS(() => _duyuruImageBase64 = null);
      _showSnack('✓ Duyuru yayınlandı!');
    } catch (e) {
      _showSnack('Hata: $e', error: true);
    } finally {
      setS(() => _duyuruGonderiyor = false);
    }
  }

  // ── STATS TAB ────────────────────────────────────────────────────
  Widget _buildStatsTab() {
    final premiumPct = _totalUsers > 0 ? (_premiumUsers / _totalUsers * 100).toStringAsFixed(1) : '0';
    final onlineNow = _liveMarkers.where((m) => m['is_online'] == true).length;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        _buildStatSection('📊 Kullanıcı İstatistikleri', [
          _statRow('Toplam Kullanıcı', '$_totalUsers'),
          _statRow('Premium Üye', '$_premiumUsers (%$premiumPct)'),
          _statRow('Şu An Çevrimiçi', '$onlineNow'),
          _statRow('Konum Verisi Olan', '${_liveMarkers.length}'),
        ]),
        const SizedBox(height: 16),
        _buildStatSection('📝 İçerik İstatistikleri', [
          _statRow('Toplam Gönderi', '$_totalPosts'),
          _statRow('Rota Paylaşımı', '${_posts.where((d) => (d.data() as Map)['postType'] == 'route').length}'),
          _statRow('Fotoğraflı Gönderi', '${_posts.where((d) => ((d.data() as Map)['imageUrl'] ?? '').toString().isNotEmpty).length}'),
        ]),
        const SizedBox(height: 16),
        _buildStatSection('🌍 Platform', [
          _statRow('Firestore Koleksiyonları', 'users, posts, chats, notifications'),
          _statRow('Veri Kaynağı', '☁️ Firebase Firestore (Gerçek Zamanlı)'),
        ]),
      ],
    );
  }

  Widget _buildStatSection(String title, List<Widget> children) {
    return Container(
      decoration: BoxDecoration(color: kCardBg, borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.white10)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.all(14),
            child: Text(title, style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: Colors.white, fontWeight: FontWeight.bold, fontSize: 14)),
          ),
          const Divider(height: 1, color: Colors.white10),
          ...children,
        ],
      ),
    );
  }

  Widget _statRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      child: Row(children: [
        Expanded(child: Text(label, style: const TextStyle(color: Colors.white54, fontSize: 13))),
        Text(value, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
      ]),
    );
  }

  // ── HELPERS ──────────────────────────────────────────────────────
  Widget _badge(String text, Color color) {
    return Container(
      margin: const EdgeInsets.only(right: 4),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(color: color.withOpacity(0.2), borderRadius: BorderRadius.circular(4), border: Border.all(color: color.withOpacity(0.5))),
      child: Text(text, style: TextStyle(color: color, fontSize: 8, fontWeight: FontWeight.bold)),
    );
  }

  Widget _buildStatCard(String title, String value, IconData icon, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: kCardBg, borderRadius: BorderRadius.circular(8), border: Border.all(color: color.withOpacity(0.2))),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [Icon(icon, color: color, size: 18), const Spacer(), if (value != '0') Container(width: 6, height: 6, decoration: BoxDecoration(color: color, shape: BoxShape.circle))]),
            const SizedBox(height: 8),
            Text(value, style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w900)),
            const SizedBox(height: 2),
            Text(title, style: const TextStyle(color: Colors.white38, fontSize: 9, fontWeight: FontWeight.bold)),
          ],
        ),
      ),
    );
  }

  String _formatTs(Timestamp ts) {
    final d = ts.toDate();
    return '${d.day.toString().padLeft(2, '0')}.${d.month.toString().padLeft(2, '0')}.${d.year} ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
  }

  Future<void> _loadGuideApps() async {
    try {
      final snap = await FirebaseFirestore.instance.collection('guide_applications').orderBy('timestamp', descending: true).get();
      if (!mounted) return;
      setState(() => _guideApps = snap.docs);
    } catch (_) {
      try {
        final snap = await FirebaseFirestore.instance.collection('guide_applications').get();
        if (!mounted) return;
        setState(() => _guideApps = snap.docs);
      } catch (_) {}
    }
  }

  void _showSnack(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg),
      backgroundColor: error ? TacticalStyles.kErrorContainer : TacticalStyles.kSurfaceHigh,
      duration: const Duration(seconds: 2),
    ));
  }
  Widget _buildReportsTab() {
    return StreamBuilder<QuerySnapshot>(
      stream: FirebaseFirestore.instance.collection('reports').limit(50).snapshots(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator(color: kOrange));
        }
        if (snapshot.hasError) {
          return Center(child: Text("Hata oluştu: ${snapshot.error}", style: const TextStyle(color: Colors.red)));
        }
        if (!snapshot.hasData || snapshot.data!.docs.isEmpty) {
          return const Center(child: Text("Henüz şikayet yok.", style: TextStyle(color: Colors.white54, fontSize: 16)));
        }

        // Tarihe göre manuel sıralama (Index hatasını önlemek için)
        final reports = snapshot.data!.docs.toList();
        reports.sort((a, b) {
          final t1 = (a.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
          final t2 = (b.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
          if (t1 == null || t2 == null) return 0;
          return t2.compareTo(t1); // descending
        });

        return ListView.builder(
          padding: const EdgeInsets.all(12),
          itemCount: reports.length,
          itemBuilder: (context, index) {
            final doc = reports[index];
            final data = doc.data() as Map<String, dynamic>;
            final type = (data['type'] ?? 'unknown').toString();
            final targetType = (data['targetType'] ?? (type == 'report_post' ? 'post' : '')).toString();
            final targetId = (data['targetId'] ?? data['post_id'] ?? '').toString();
            final parentId = (data['parentId'] ?? data['post_id'] ?? '').toString();
            final reporter = (data['reporter'] ?? '').toString();
            final reason = (data['reason'] ?? '').toString();
            final details = (data['details'] ?? '').toString();
            final targetPreview = (data['targetPreview'] ?? '').toString();
            final contactEmail = (data['contactEmail'] ?? '').toString();

            bool isPostReport = type == 'report_post' || targetType == 'post';
            bool isRemovableContent = isPostReport ||
                targetType == 'comment' ||
                targetType == 'chat_message' ||
                targetType == 'team_message';

            String badgeTitle = 'KULLANICI ENGELLEME';
            if (isPostReport) {
              badgeTitle = 'GÖNDERİ ŞİKAYETİ';
            } else if (targetType == 'comment') {
              badgeTitle = 'YORUM ŞİKAYETİ';
            } else if (targetType == 'chat_message') {
              badgeTitle = 'MESAJ ŞİKAYETİ';
            } else if (targetType == 'profile') {
              badgeTitle = 'PROFİL ŞİKAYETİ';
            } else if (targetType.isNotEmpty) {
              badgeTitle = 'İÇERİK ŞİKAYETİ (${targetType.toUpperCase()})';
            }

            return Card(
              color: kCardBg,
              margin: const EdgeInsets.only(bottom: 12),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(isRemovableContent ? Icons.flag : Icons.person_off, color: isRemovableContent ? Colors.orange : Colors.red, size: 20),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            badgeTitle,
                            style: TextStyle(color: isRemovableContent ? Colors.orange : Colors.red, fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ),
                    const Divider(color: Colors.white10, height: 24),
                    Text('Şikayet Eden UID: $reporter', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    if (reason.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text('Gerekçe: $reason', style: const TextStyle(color: Colors.amber, fontSize: 12, fontWeight: FontWeight.bold)),
                    ],
                    if (details.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text('Açıklama: $details', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    ],
                    if (contactEmail.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text('İletişim: $contactEmail', style: const TextStyle(color: Colors.lightBlueAccent, fontSize: 11.5)),
                    ],
                    if (!isPostReport && targetPreview.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text('Bildirilen İçerik: "$targetPreview"', style: const TextStyle(color: Colors.white, fontStyle: FontStyle.italic, fontSize: 12)),
                    ],
                    const SizedBox(height: 4),
                    if (isPostReport && targetId.isNotEmpty) ...[
                      FutureBuilder<DocumentSnapshot>(
                        future: FirebaseFirestore.instance.collection('posts').doc(targetId).get(),
                        builder: (context, postSnap) {
                          if (postSnap.connectionState == ConnectionState.waiting) {
                            return const Padding(
                              padding: EdgeInsets.symmetric(vertical: 8.0),
                              child: CircularProgressIndicator(color: kOrange),
                            );
                          }
                          if (!postSnap.hasData || !postSnap.data!.exists) {
                            return const Text('⚠️ Gönderi bulunamadı (silinmiş olabilir)', style: TextStyle(color: Colors.redAccent));
                          }
                          final postData = postSnap.data!.data() as Map<String, dynamic>;
                          final String postText = (postData['desc'] ?? postData['text'] ?? '').toString();
                          final String? postImageUrl = postData['imageUrl']?.toString();

                          return Container(
                            margin: const EdgeInsets.only(top: 8),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.black26,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.white12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Şikayet Edilen Gönderi:', style: TextStyle(color: Colors.orange, fontWeight: FontWeight.bold, fontSize: 12)),
                                const SizedBox(height: 6),
                                if (postText.isNotEmpty)
                                  Text('"$postText"', style: const TextStyle(color: Colors.white, fontStyle: FontStyle.italic)),
                                if (postImageUrl != null && postImageUrl.isNotEmpty) ...[
                                  const SizedBox(height: 8),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(6),
                                    child: postImageUrl.startsWith('base64:')
                                        ? Image.memory(
                                            base64Decode(postImageUrl.substring(7)),
                                            height: 120,
                                            width: double.infinity,
                                            fit: BoxFit.cover,
                                          )
                                        : Image.network(
                                            postImageUrl,
                                            height: 120,
                                            width: double.infinity,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                                          ),
                                  ),
                                ],
                                const SizedBox(height: 8),
                                Text('Post ID: $targetId', style: const TextStyle(color: Colors.white38, fontSize: 10)),
                              ],
                            ),
                          );
                        },
                      ),
                    ] else ...[
                      Text('Hedef / Engellenen UID: ${data['blocked_user'] ?? data['reported_user'] ?? ''}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    ],
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () async {
                            await FirebaseFirestore.instance.collection('reports').doc(doc.id).delete();
                            _showSnack('Rapor silindi/kapatıldı.');
                          },
                          child: const Text('RAPORU SİL', style: TextStyle(color: Colors.white54)),
                        ),
                        const SizedBox(width: 8),
                        if (isRemovableContent)
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(backgroundColor: Colors.red.shade900),
                            onPressed: () async {
                              if (isPostReport && targetId.isNotEmpty) {
                                await FirebaseFirestore.instance.collection('posts').doc(targetId).delete();
                              } else if (targetType == 'comment' && parentId.isNotEmpty && targetId.isNotEmpty) {
                                await FirebaseFirestore.instance.collection('posts').doc(parentId).collection('comments').doc(targetId).delete();
                              } else if (targetType == 'chat_message' && parentId.isNotEmpty && targetId.isNotEmpty) {
                                await FirebaseFirestore.instance.collection('chats').doc(parentId).collection('messages').doc(targetId).update({
                                  'deleted': true,
                                  'text': 'Bu mesaj moderasyon tarafından kaldırıldı.',
                                });
                              } else if (targetType == 'team_message' && parentId.isNotEmpty && targetId.isNotEmpty) {
                                await FirebaseFirestore.instance.collection('teams').doc(parentId).collection('messages').doc(targetId).delete();
                              }
                              await FirebaseFirestore.instance.collection('moderation_logs').add({
                                'action': 'remove_content',
                                'reportId': doc.id,
                                'targetType': targetType,
                                'targetId': targetId,
                                'parentId': parentId,
                                'reason': reason,
                                'timestamp': FieldValue.serverTimestamp(),
                              });
                              await FirebaseFirestore.instance.collection('reports').doc(doc.id).delete();
                              _showSnack('İçerik kaldırıldı ve işlem kaydedildi!');
                            },
                            icon: const Icon(Icons.delete, size: 16, color: Colors.white),
                            label: const Text('İÇERİĞİ KALDIR', style: TextStyle(color: Colors.white)),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildFiresTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('YENİ YANGIN BİLDİRİMİ', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kOrange, fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _fireNameCtrl,
                  style: const TextStyle(color: Colors.white),
                  decoration: InputDecoration(
                    labelText: 'Yangın Adı/Lokasyonu',
                    labelStyle: const TextStyle(color: Colors.white54),
                    filled: true,
                    fillColor: kCardBg,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                icon: const Icon(Icons.search, color: kOrange),
                onPressed: () async {
                  if (_fireNameCtrl.text.isEmpty) return;
                  try {
                    // Need to import routing_service.dart at top of file
                    final results = await RoutingService.searchLocation(_fireNameCtrl.text);
                    if (results.isNotEmpty) {
                      setState(() {
                        _fireLatCtrl.text = results.first.lat.toString();
                        _fireLngCtrl.text = results.first.lon.toString();
                      });
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Koordinatlar bulundu!')));
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Lokasyon bulunamadı.')));
                    }
                  } catch (e) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Hata: $e')));
                  }
                },
                tooltip: 'Lokasyondan Koordinat Bul',
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _fireLatCtrl,
                  style: const TextStyle(color: Colors.white),
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(
                    labelText: 'Enlem (Lat)',
                    labelStyle: const TextStyle(color: Colors.white54),
                    filled: true,
                    fillColor: kCardBg,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: TextField(
                  controller: _fireLngCtrl,
                  style: const TextStyle(color: Colors.white),
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(
                    labelText: 'Boylam (Lng)',
                    labelStyle: const TextStyle(color: Colors.white54),
                    filled: true,
                    fillColor: kCardBg,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.white,
                side: const BorderSide(color: kOrange),
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              icon: const Icon(Icons.map, color: kOrange),
              label: const Text('HARİTADAN SEÇ'),
              onPressed: () async {
                final LatLng? picked = await Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const _AdminMapPickerScreen()),
                );
                if (picked != null) {
                  setState(() {
                    _fireLatCtrl.text = picked.latitude.toString();
                    _fireLngCtrl.text = picked.longitude.toString();
                  });
                }
              },
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _fireDescCtrl,
            style: const TextStyle(color: Colors.white),
            decoration: InputDecoration(
              labelText: 'Açıklama (Opsiyonel)',
              labelStyle: const TextStyle(color: Colors.white54),
              filled: true,
              fillColor: kCardBg,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _fireTeamCtrl,
            style: const TextStyle(color: Colors.white),
            decoration: InputDecoration(
              labelText: 'Atanan Ekip (Opsiyonel)',
              labelStyle: const TextStyle(color: Colors.white54),
              filled: true,
              fillColor: kCardBg,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _fireStatus,
            dropdownColor: kCardBg,
            style: const TextStyle(color: Colors.white),
            decoration: InputDecoration(
              labelText: 'Durum',
              labelStyle: const TextStyle(color: Colors.white54),
              filled: true,
              fillColor: kCardBg,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
            ),
            items: const [
              DropdownMenuItem(value: 'Aktif', child: Text('Aktif (Büyüyor)')),
              DropdownMenuItem(value: 'Kısmi Kontrol Altında', child: Text('Kısmi Kontrol Altında')),
              DropdownMenuItem(value: 'Kontrol Altında', child: Text('Kontrol Altında')),
              DropdownMenuItem(value: 'Soğutma', child: Text('Soğutma')),
              DropdownMenuItem(value: 'Söndürüldü', child: Text('Söndürüldü')),
            ],
            onChanged: (v) => setState(() => _fireStatus = v!),
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.redAccent,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
              icon: const Icon(Icons.local_fire_department, color: Colors.white),
              label: const Text('HARİTAYA ATEŞ PİNİ EKLE', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              onPressed: _addFirePin,
            ),
          ),
          const SizedBox(height: 32),
          Text('MEVCUT YANGINLAR', style: TextStyle(fontFamily: 'Helvetica', fontFamilyFallback: ['Helvetica Neue', 'Arial', 'sans-serif'], fontFeatures: [FontFeature.tabularFigures()], color: kOrange, fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          StreamBuilder<QuerySnapshot>(
            stream: FirebaseFirestore.instance.collection('fires').limit(50).snapshots(),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator(color: kOrange));
              }
              if (snapshot.hasError) {
                return Text("Hata: ${snapshot.error}", style: const TextStyle(color: Colors.red));
              }
              if (!snapshot.hasData || snapshot.data!.docs.isEmpty) {
                return const Text("Kayıtlı yangın bulunmuyor.", style: TextStyle(color: Colors.white54));
              }

              final docs = snapshot.data!.docs.toList();
              docs.sort((a, b) {
                final t1 = (a.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
                final t2 = (b.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
                if (t1 == null || t2 == null) return 0;
                return t2.compareTo(t1); // descending
              });

              return ListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: docs.length,
                itemBuilder: (ctx, i) {
                  final doc = docs[i];
                  final data = doc.data() as Map<String, dynamic>;
                  final name = data['name'] ?? 'Bilinmiyor';
                  final status = data['status'] ?? 'Aktif';
                  final lat = data['lat'] ?? 0.0;
                  final lng = data['lng'] ?? 0.0;
                  
                  return Card(
                    color: kCardBg,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: BorderSide(
                        color: status == 'Söndürüldü' 
                            ? Colors.grey.withOpacity(0.3) 
                            : (status == 'Kontrol Altında' ? Colors.orange.withOpacity(0.3) : Colors.redAccent.withOpacity(0.3))
                      ),
                    ),
                    margin: const EdgeInsets.only(bottom: 12),
                    child: ListTile(
                      leading: Icon(
                        Icons.local_fire_department, 
                        color: status == 'Söndürüldü' ? Colors.grey : (status == 'Kontrol Altında' ? Colors.orange : Colors.redAccent),
                      ),
                      title: Text(name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                      subtitle: Text('Durum: $status\nKonum: ${lat.toStringAsFixed(4)}, ${lng.toStringAsFixed(4)}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                      trailing: PopupMenuButton<String>(
                        color: TacticalStyles.kSurfaceHigh,
                        icon: const Icon(Icons.edit, color: TacticalStyles.kOnSurfaceVariant),
                        onSelected: (val) async {
                          if (val == 'delete') {
                            await FirebaseFirestore.instance.collection('fires').doc(doc.id).delete();
                            if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Yangın kaydı silindi.')));
                          } else {
                            await FirebaseFirestore.instance.collection('fires').doc(doc.id).update({
                              'status': val,
                              'update_time': DateTime.now().toIso8601String(),
                            });
                            if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Durum güncellendi: $val')));
                          }
                        },
                        itemBuilder: (ctx) => [
                          const PopupMenuItem(value: 'Aktif', child: Text('Aktif (Büyüyor)', style: TextStyle(color: Colors.redAccent))),
                          const PopupMenuItem(value: 'Kısmi Kontrol Altında', child: Text('Kısmi Kontrol Altında', style: TextStyle(color: Colors.orangeAccent))),
                          const PopupMenuItem(value: 'Kontrol Altında', child: Text('Kontrol Altında', style: TextStyle(color: Colors.orange))),
                          const PopupMenuItem(value: 'Soğutma', child: Text('Soğutma', style: TextStyle(color: Colors.lightBlue))),
                          const PopupMenuItem(value: 'Söndürüldü', child: Text('Söndürüldü', style: TextStyle(color: Colors.grey))),
                          const PopupMenuDivider(),
                          const PopupMenuItem(value: 'delete', child: Text('Kaydı Sil', style: TextStyle(color: Colors.red))),
                        ],
                      ),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
    );
  }

  Future<void> _addFirePin() async {
    if (_fireNameCtrl.text.isEmpty || _fireLatCtrl.text.isEmpty || _fireLngCtrl.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Lütfen tüm alanları doldurun!')));
      return;
    }
    try {
      await FirebaseFirestore.instance.collection('fires').add({
        'name': _fireNameCtrl.text.trim(),
        'description': _fireDescCtrl.text.trim(),
        'assigned_team': _fireTeamCtrl.text.trim(),
        'lat': double.tryParse(_fireLatCtrl.text.trim().replaceAll(',', '.')) ?? 0.0,
        'lng': double.tryParse(_fireLngCtrl.text.trim().replaceAll(',', '.')) ?? 0.0,
        'status': _fireStatus,
        'update_time': DateTime.now().toIso8601String(),
        'timestamp': FieldValue.serverTimestamp(),
      });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Ateş pini başarıyla eklendi!'), backgroundColor: Colors.green));
      _fireNameCtrl.clear();
      _fireLatCtrl.clear();
      _fireLngCtrl.clear();
      _fireDescCtrl.clear();
      _fireTeamCtrl.clear();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Hata: $e'), backgroundColor: Colors.red));
    }
  }

  // ── İHBARLAR SEKME (DEPREM / SEL / YANGIN) ─────────────────────────────────
  Widget _buildDisasterIncidentsTab() {
    return StreamBuilder<QuerySnapshot>(
      stream: FirebaseFirestore.instance
          .collection('disaster_reports')
          .limit(50)
          .snapshots(),
      builder: (context, snap) {
        if (snap.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator(color: kOrange));
        }
        final docs = (snap.data?.docs ?? []).toList()
          ..sort((a, b) {
            final ta = (a.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
            final tb = (b.data() as Map<String, dynamic>)['timestamp'] as Timestamp?;
            return (tb?.millisecondsSinceEpoch ?? 0).compareTo(ta?.millisecondsSinceEpoch ?? 0);
          });

        if (docs.isEmpty) {
          return const Center(
            child: Text('Henüz afet/olay ihbarı yok.', style: TextStyle(color: Colors.white54)),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(12),
          itemCount: docs.length,
          itemBuilder: (ctx, i) {
            final doc = docs[i];
            final d = doc.data() as Map<String, dynamic>;
            final type = (d['disasterType'] ?? 'İhbar').toString();
            final name = (d['reporterName'] ?? 'Operatör').toString();
            final phone = (d['reporterPhone'] ?? '-').toString();
            final reporterIp = (d['reporterIp'] ?? '').toString();
            final summary = (d['summary'] ?? '').toString();
            final dtStr = (d['dateTimeStr'] ?? '').toString();
            final fullAddress = (d['fullAddress'] ?? '').toString();
            final lat = (d['lat'] as num?)?.toDouble();
            final lng = (d['lng'] as num?)?.toDouble();
            final imgB64 = (d['imageBase64'] ?? '').toString();
            final status = (d['status'] ?? 'YENİ').toString();

            final Color badgeColor = status == 'ÇÖZÜLDÜ'
                ? kGreen
                : (status == 'SEVK EDİLDİ' ? Colors.cyanAccent : kOrange);

            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(14),
              decoration: TacticalStyles.glassCardDecoration(
                radius: 14,
                borderColor: badgeColor.withValues(alpha: 0.4),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: Colors.redAccent.withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: Colors.redAccent.withValues(alpha: 0.5)),
                        ),
                        child: Text(
                          type.toUpperCase(),
                          style: const TextStyle(color: Colors.redAccent, fontSize: 10.5, fontWeight: FontWeight.bold),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: badgeColor.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          status,
                          style: TextStyle(color: badgeColor, fontSize: 10, fontWeight: FontWeight.bold),
                        ),
                      ),
                      const Spacer(),
                      if (dtStr.isNotEmpty)
                        Text(dtStr, style: const TextStyle(color: Colors.white54, fontSize: 11)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('👤 $name   •   📞 $phone', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13)),
                  if (reporterIp.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text('🌐 IP: $reporterIp', style: const TextStyle(color: Colors.white54, fontSize: 11)),
                  ],
                  if (fullAddress.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text('🏠 $fullAddress', style: const TextStyle(color: Colors.amberAccent, fontSize: 12)),
                  ],
                  if (lat != null && lng != null) ...[
                    const SizedBox(height: 4),
                    Text('📍 ${lat.toStringAsFixed(5)}, ${lng.toStringAsFixed(5)}', style: const TextStyle(color: Colors.cyanAccent, fontSize: 11.5)),
                  ],
                  const SizedBox(height: 8),
                  Text(summary, style: const TextStyle(color: Colors.white70, fontSize: 13, height: 1.4)),
                  if (imgB64.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.memory(
                        base64Decode(imgB64),
                        width: double.infinity,
                        height: 170,
                        fit: BoxFit.cover,
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      for (final st in ['İNCELENİYOR', 'SEVK EDİLDİ', 'ÇÖZÜLDÜ'])
                        Padding(
                          padding: const EdgeInsets.only(right: 6),
                          child: OutlinedButton(
                            onPressed: () => doc.reference.update({'status': st}),
                            style: OutlinedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              minimumSize: Size.zero,
                              side: const BorderSide(color: Colors.white24),
                            ),
                            child: Text(st, style: const TextStyle(color: Colors.white70, fontSize: 10)),
                          ),
                        ),
                      const Spacer(),
                      IconButton(
                        icon: const Icon(Icons.delete_outline, color: Colors.redAccent, size: 18),
                        onPressed: () => doc.reference.delete(),
                      ),
                    ],
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}

class _AdminMapPickerScreen extends StatefulWidget {
  const _AdminMapPickerScreen({Key? key}) : super(key: key);

  @override
  State<_AdminMapPickerScreen> createState() => _AdminMapPickerScreenState();
}

class _AdminMapPickerScreenState extends State<_AdminMapPickerScreen> {
  LatLng? _selectedPoint;
  final MapController _mapController = MapController();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Haritadan Konum Seç'),
        backgroundColor: TacticalStyles.kSurfaceLowest,
        actions: [
          if (_selectedPoint != null)
            IconButton(
              icon: const Icon(Icons.check, color: TacticalStyles.kTertiary),
              onPressed: () => Navigator.pop(context, _selectedPoint),
            )
        ],
      ),
      body: FlutterMap(
        mapController: _mapController,
        options: MapOptions(
          initialCenter: LatLng(39.0, 35.0), // Default Turkey
          initialZoom: 5,
          onTap: (tapPosition, point) {
            setState(() {
              _selectedPoint = point;
            });
          },
        ),
        children: [
          TileLayer(
            urlTemplate: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
            subdomains: const ['a', 'b', 'c'],
            userAgentPackageName: 'RotaPlus_Tactical_v1.0',
          ),
          if (_selectedPoint != null)
            MarkerLayer(
              markers: [
                Marker(
                  point: _selectedPoint!,
                  width: 40,
                  height: 40,
                  child: const Icon(Icons.location_on, color: Colors.red, size: 40),
                )
              ],
            ),
        ],
      ),
    );
  }
}
