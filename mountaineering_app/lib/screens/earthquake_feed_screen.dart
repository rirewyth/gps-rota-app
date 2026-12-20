import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import 'package:share_plus/share_plus.dart';
import 'package:mountaineering_app/services/earthquake_service.dart';
import '../services/tactical_styles.dart';

class EarthquakeFeedScreen extends StatefulWidget {
  const EarthquakeFeedScreen({Key? key}) : super(key: key);

  @override
  State<EarthquakeFeedScreen> createState() => _EarthquakeFeedScreenState();
}

class _EarthquakeFeedScreenState extends State<EarthquakeFeedScreen> {
  static const Color kOrange = TacticalStyles.kPrimaryContainer;
  static const Color kBackground = TacticalStyles.kSurface;

  final EarthquakeService _quakeService = EarthquakeService();
  final TextEditingController _searchController = TextEditingController();
  List<EarthquakeModel> _quakes = [];
  Position? _userPosition;
  bool _isLoading = true;
  double _minMagFilter = 0.0; // 0.0 = Tümü, 3.0, 4.0, 5.0
  bool _sortByMagnitude = false;
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _loadUserPosition();
    _fetch();
  }

  Future<void> _loadUserPosition() async {
    try {
      final last = await Geolocator.getLastKnownPosition();
      if (last != null && mounted) {
        setState(() => _userPosition = last);
        return;
      }
      final perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.always || perm == LocationPermission.whileInUse) {
        final pos = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.low);
        if (mounted) setState(() => _userPosition = pos);
      }
    } catch (_) {}
  }

  double? _distanceKm(EarthquakeModel q) {
    if (_userPosition == null || (q.lat == 0 && q.lng == 0)) return null;
    return Geolocator.distanceBetween(
          _userPosition!.latitude,
          _userPosition!.longitude,
          q.lat,
          q.lng,
        ) /
        1000.0;
  }

  void _showEpicenterSheet(EarthquakeModel q, Color accentColor, double? distKm) {
    final parts = q.date.trim().split(RegExp(r'\s+'));
    final datePart = parts.isNotEmpty ? parts[0] : q.date;
    final timePart = parts.length > 1 ? parts[1] : '--:--';

    // S ve P dalgası tahmini etki yarıçapları (metre) - büyüklük ve derinliğe göre
    final double depthFactor = q.depth < 15 ? 1.25 : (q.depth > 40 ? 0.8 : 1.0);
    final double pWaveKm = (math.pow(10, 0.42 * q.mag) * 1.8 * depthFactor).clamp(15.0, 450.0);
    final double sWaveKm = (pWaveKm * 0.58).clamp(8.0, 260.0);
    final double zoomLevel = q.mag >= 6.0 ? 7.2 : (q.mag >= 4.5 ? 8.2 : 9.2);

    final String impactForecast;
    final String buildingForecast;
    if (q.mag < 3.5) {
      impactForecast = 'Çok hafif sarsıntı. Genellikle hissedilmez; yalnızca merkez üssüne çok yakın kapalı alanlarda hafif titreşim olabilir.';
      buildingForecast = 'Tahmini Etkilenen Yapı: Yok (0)';
    } else if (q.mag < 4.5) {
      impactForecast = 'Eşyaların belirgin şekilde sallanması ve hissedilmesi beklenir. Pencerelerde hafif tıkırtı oluşabilir.';
      buildingForecast = 'Tahmini Etkilenen Yapı: Sadece çok eski/hasarlı yapılarda minimal risk';
    } else if (q.mag < 5.5) {
      impactForecast = 'Eşyaların devrilmesi, raflardan düşmesi ve sıvalarda hafif çatlaklar oluşması öngörülür.';
      buildingForecast = q.depth < 15
          ? 'Tahmini Etkilenen Yapı: ~50 - 300 hafif/orta riskli yapı'
          : 'Tahmini Etkilenen Yapı: ~10 - 80 hafif çatlak riski';
    } else if (q.mag < 6.5) {
      impactForecast = 'Güçlü sarsıntı. Duvarlarda çatlaklar, bacalarda devrilme ve zayıf yapılarda orta/ağır hasar riski.';
      buildingForecast = q.depth < 15
          ? 'Tahmini Etkilenen Yapı: ~500 - 3.500+ yapı (yüksek risk)'
          : 'Tahmini Etkilenen Yapı: ~150 - 1.000 yapı';
    } else {
      impactForecast = 'Yıkıcı sarsıntı. Geniş alanda ağır yapısal hasar, zemin sıvılaşması ve altyapı kesintisi riski.';
      buildingForecast = 'Tahmini Etkilenen Yapı: 5.000+ yapı (kritik afet düzeyi)';
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (ctx) => Scaffold(
          backgroundColor: TacticalStyles.kSurface,
          appBar: AppBar(
            backgroundColor: TacticalStyles.kSurfaceLowest,
            elevation: 0,
            iconTheme: const IconThemeData(color: TacticalStyles.kOnSurface),
            title: Text(
              'Rasathane & Etki Analizi',
              style: TacticalStyles.headline(
                color: TacticalStyles.kOnSurface,
                fontSize: 17,
                fontWeight: FontWeight.w700,
              ),
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.share_rounded, color: TacticalStyles.kPrimaryContainer),
                tooltip: 'Deprem Bilgisini Paylaş',
                onPressed: () {
                  Share.share(
                    '🌍 DEPREM BİLGİSİ\n'
                    '📍 Konum: ${q.location}\n'
                    '📊 Şiddet: M ${q.mag.toStringAsFixed(1)}\n'
                    '📏 Derinlik: ${q.depth.toStringAsFixed(1)} km\n'
                    '🕒 Tarih: ${q.date}\n'
                    '🌊 P-Dalgası Etki: ~${pWaveKm.toStringAsFixed(0)} km | S-Dalgası: ~${sWaveKm.toStringAsFixed(0)} km\n\n'
                    '📲 Canlı Deprem & Acil Durum Takibi:\n'
                    'https://acildurumapp.com',
                  );
                },
              ),
            ],
          ),
          body: Column(
            children: [
              Expanded(
                flex: 5,
                child: Stack(
                  children: [
                    FlutterMap(
                      options: MapOptions(
                        initialCenter: LatLng(q.lat, q.lng),
                        initialZoom: zoomLevel,
                      ),
                      children: [
                        TileLayer(
                          urlTemplate: 'https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/tiles/256/{z}/{x}/{y}@2x?access_token=pk.eyJ1Ijoic2VyY2Fub3JhbGwiLCJhIjoiY21vdGxneTR1MDZkNjJ1czl5OG4xZGRtNSJ9.aZd3CyiISCcxlcR0hXkhhQ',
                          userAgentPackageName: 'com.rotaplus.mountaineering',
                        ),
                        CircleLayer(
                          circles: [
                            // P-Dalgası (Dış halka - hızlı birincil dalga)
                            CircleMarker(
                              point: LatLng(q.lat, q.lng),
                              radius: pWaveKm * 1000,
                              useRadiusInMeter: true,
                              color: Colors.amber.withOpacity(0.10),
                              borderColor: Colors.amber.withOpacity(0.65),
                              borderStrokeWidth: 2,
                            ),
                            // S-Dalgası (İç halka - yıkıcı ikincil dalga)
                            CircleMarker(
                              point: LatLng(q.lat, q.lng),
                              radius: sWaveKm * 1000,
                              useRadiusInMeter: true,
                              color: Colors.redAccent.withOpacity(0.18),
                              borderColor: Colors.redAccent.withOpacity(0.85),
                              borderStrokeWidth: 2,
                            ),
                          ],
                        ),
                        MarkerLayer(
                          markers: [
                            Marker(
                              point: LatLng(q.lat, q.lng),
                              width: 44,
                              height: 44,
                              child: Icon(
                                Icons.location_on,
                                color: Colors.redAccent.shade200,
                                size: 40,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    Positioned(
                      top: 10,
                      left: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: TacticalStyles.kSurfaceLowest.withOpacity(0.9),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: TacticalStyles.kOutlineVariant),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(width: 10, height: 10, decoration: const BoxDecoration(color: Colors.amber, shape: BoxShape.circle)),
                                const SizedBox(width: 6),
                                Text('P-Dalgası (~${pWaveKm.toStringAsFixed(0)} km)', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600)),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(width: 10, height: 10, decoration: const BoxDecoration(color: Colors.redAccent, shape: BoxShape.circle)),
                                const SizedBox(width: 6),
                                Text('S-Dalgası (~${sWaveKm.toStringAsFixed(0)} km)', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600)),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                flex: 6,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 42,
                            height: 42,
                            decoration: BoxDecoration(
                              color: accentColor.withOpacity(0.18),
                              shape: BoxShape.circle,
                              border: Border.all(color: accentColor, width: 1.5),
                            ),
                            child: Center(
                              child: Text(
                                q.mag.toStringAsFixed(1),
                                style: TacticalStyles.headline(
                                  color: accentColor,
                                  fontSize: 15,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              q.location,
                              style: TacticalStyles.headline(
                                color: TacticalStyles.kOnSurface,
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: accentColor.withOpacity(0.10),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: accentColor.withOpacity(0.35)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Icon(Icons.analytics_outlined, color: accentColor, size: 18),
                                const SizedBox(width: 6),
                                Text(
                                  'SİSMİK ETKİ & HASAR ÖNGÖRÜSÜ',
                                  style: TacticalStyles.labelCaps(color: accentColor, fontSize: 11, fontWeight: FontWeight.w800),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(impactForecast, style: TacticalStyles.body(color: TacticalStyles.kOnSurface, fontSize: 12.5)),
                            const SizedBox(height: 6),
                            Text(buildingForecast, style: TacticalStyles.body(color: TacticalStyles.kOnSurfaceVariant, fontSize: 11.5, fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(child: _detailTile(Icons.calendar_today_outlined, datePart, 'Tarih')),
                          const SizedBox(width: 10),
                          Expanded(child: _detailTile(Icons.access_time_rounded, timePart, 'Saat')),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(child: _detailTile(Icons.vertical_align_center_rounded, '${q.depth.toStringAsFixed(1)} km', 'Derinlik')),
                          const SizedBox(width: 10),
                          Expanded(child: _detailTile(Icons.near_me_outlined, distKm != null ? distKm.toStringAsFixed(2) : '-', 'Mesafe (km)')),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(child: _detailTile(Icons.public_rounded, q.lat.toStringAsFixed(4), 'Enlem')),
                          const SizedBox(width: 10),
                          Expanded(child: _detailTile(Icons.public_rounded, q.lng.toStringAsFixed(4), 'Boylam')),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detailTile(IconData icon, String value, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: TacticalStyles.kSurfaceLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TacticalStyles.kOutlineVariant.withOpacity(0.5)),
      ),
      child: Row(
        children: [
          Icon(icon, color: TacticalStyles.kOnSurfaceVariant, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TacticalStyles.headline(
                    color: TacticalStyles.kOnSurface,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  label,
                  style: TacticalStyles.body(
                    color: TacticalStyles.kOnSurfaceVariant,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetch() async {
    setState(() => _isLoading = true);
    try {
      final kandilli = await _quakeService.getRecentEarthquakes(minMag: 0.0);
      final aprs = await _quakeService.getAprsTacticalFeed();
      if (mounted) {
        setState(() {
          _quakes = [...aprs, ...kandilli];
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<EarthquakeModel> get _filteredQuakes {
    final qLower = _searchQuery.trim().toLowerCase();
    final filtered = _quakes.where((q) {
      if (q.mag < _minMagFilter) return false;
      if (qLower.isNotEmpty && !q.location.toLowerCase().contains(qLower)) {
        return false;
      }
      return true;
    }).toList();

    if (_sortByMagnitude) {
      filtered.sort((a, b) => b.mag.compareTo(a.mag));
    }
    return filtered;
  }

  @override
  Widget build(BuildContext context) {
    final visibleQuakes = _filteredQuakes;
    return Scaffold(
      backgroundColor: kBackground,
      appBar: AppBar(
        backgroundColor: TacticalStyles.kSurfaceLowest,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: TacticalStyles.kOnSurface),
          onPressed: () => Navigator.pop(context),
        ),
        titleSpacing: 0,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: TacticalStyles.kError.withOpacity(0.14),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: TacticalStyles.kError.withOpacity(0.35)),
              ),
              child: const Icon(Icons.sensors_rounded, color: TacticalStyles.kError, size: 18),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      Text(
                        'ROTA+',
                        style: TacticalStyles.headline(
                          color: TacticalStyles.kOnSurface,
                          fontWeight: FontWeight.w700,
                          fontSize: 18,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          decoration: BoxDecoration(
                            color: TacticalStyles.kError.withOpacity(0.14),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            'DEPREM TAKİBİ',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TacticalStyles.labelMicro(
                              color: TacticalStyles.kError,
                              fontSize: 8.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.8,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  Text(
                    'Kandilli & APRS Canlı Sismik Akış',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TacticalStyles.labelCaps(
                      color: TacticalStyles.kOnSurfaceVariant,
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.3,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: () => _show24HourMapModal(context),
            icon: const Icon(Icons.map_rounded, color: TacticalStyles.kPrimaryContainer, size: 18),
            label: const Text(
              '24S HARİTA',
              style: TextStyle(color: TacticalStyles.kPrimaryContainer, fontSize: 11, fontWeight: FontWeight.bold),
            ),
          ),
          IconButton(
            onPressed: _fetch,
            icon: const Icon(Icons.refresh_rounded, color: TacticalStyles.kOnSurfaceVariant),
          ),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: SizedBox(height: 1, child: ColoredBox(color: TacticalStyles.kOutlineVariant)),
        ),
      ),
      body: Column(
        children: [
          // ── ARAMA VE FİLTRELEME ÇUBUĞU ───────────────────────────────────
          Container(
            color: TacticalStyles.kSurfaceLowest,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(
              children: [
                Container(
                  decoration: TacticalStyles.recessedDecoration(radius: 14),
                  child: TextField(
                    controller: _searchController,
                    onChanged: (val) => setState(() => _searchQuery = val),
                    style: TacticalStyles.body(color: TacticalStyles.kOnSurface, fontSize: 13),
                    decoration: InputDecoration(
                      hintText: 'Bölge veya şehir ara (örn. Marmara, İzmir)...',
                      hintStyle: TacticalStyles.body(color: TacticalStyles.kOutline, fontSize: 12.5),
                      prefixIcon: const Icon(Icons.search_rounded, color: TacticalStyles.kOnSurfaceVariant, size: 19),
                      suffixIcon: _searchQuery.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close_rounded, color: TacticalStyles.kOutline, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _searchQuery = '');
                              },
                            )
                          : null,
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            _buildMagFilterChip('TÜMÜ', 0.0),
                            const SizedBox(width: 6),
                            _buildMagFilterChip('M 3.0+', 3.0),
                            const SizedBox(width: 6),
                            _buildMagFilterChip('M 4.0+', 4.0),
                            const SizedBox(width: 6),
                            _buildMagFilterChip('M 5.0+', 5.0),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    TacticalPressable(
                      onTap: () {
                        HapticFeedback.selectionClick();
                        setState(() => _sortByMagnitude = !_sortByMagnitude);
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                        decoration: BoxDecoration(
                          color: _sortByMagnitude
                              ? kOrange.withOpacity(0.16)
                              : TacticalStyles.kSurfaceHigh.withOpacity(0.85),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: _sortByMagnitude
                                ? kOrange.withOpacity(0.55)
                                : TacticalStyles.kOutlineVariant,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              _sortByMagnitude ? Icons.bar_chart_rounded : Icons.schedule_rounded,
                              size: 13,
                              color: _sortByMagnitude ? kOrange : TacticalStyles.kOnSurfaceVariant,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              _sortByMagnitude ? 'ŞİDDET' : 'SON',
                              style: TacticalStyles.labelMicro(
                                color: _sortByMagnitude ? kOrange : TacticalStyles.kOnSurfaceVariant,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // ── LİSTE ALANI ───────────────────────────────────────────────────
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: kOrange))
                : visibleQuakes.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.sensors_off_rounded, color: TacticalStyles.kOutline, size: 42),
                              const SizedBox(height: 12),
                              Text(
                                'Seçili filtreye uygun sismik kayıt bulunamadı.',
                                textAlign: TextAlign.center,
                                style: TacticalStyles.body(color: TacticalStyles.kOnSurfaceVariant, fontSize: 13),
                              ),
                            ],
                          ),
                        ),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                        itemCount: visibleQuakes.length,
                        itemBuilder: (context, index) {
                          final q = visibleQuakes[index];
                          final isCritical = q.mag >= 5.0;
                          final isSignificant = q.mag >= 4.0;
                          final accentColor = isCritical
                              ? TacticalStyles.kError
                              : (isSignificant ? kOrange : TacticalStyles.kSecondary);
                          final distKm = _distanceKm(q);

                          return Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: TacticalPressable(
                              onTap: () => _showEpicenterSheet(q, accentColor, distKm),
                              child: Container(
                                padding: const EdgeInsets.all(14),
                                decoration: TacticalStyles.glassCardDecoration(
                                  radius: 16,
                                  borderColor: isSignificant
                                      ? accentColor.withOpacity(0.40)
                                      : TacticalStyles.kOutlineVariant,
                                ),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 48,
                                      height: 48,
                                      decoration: BoxDecoration(
                                        color: accentColor.withOpacity(0.16),
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(color: accentColor.withOpacity(0.40)),
                                      ),
                                      child: Center(
                                        child: Text(
                                          q.mag.toStringAsFixed(1),
                                          style: TacticalStyles.headline(
                                            color: accentColor,
                                            fontWeight: FontWeight.w800,
                                            fontSize: 17,
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 14),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            q.location,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: TacticalStyles.headline(
                                              color: TacticalStyles.kOnSurface,
                                              fontWeight: FontWeight.w700,
                                              fontSize: 13.5,
                                            ),
                                          ),
                                          const SizedBox(height: 5),
                                          Wrap(
                                            spacing: 10,
                                            runSpacing: 4,
                                            crossAxisAlignment: WrapCrossAlignment.center,
                                            children: [
                                              Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  const Icon(Icons.schedule_rounded, size: 12, color: TacticalStyles.kOnSurfaceVariant),
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    q.date,
                                                    style: TacticalStyles.body(color: TacticalStyles.kOnSurfaceVariant, fontSize: 11),
                                                  ),
                                                ],
                                              ),
                                              Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  const Icon(Icons.layers_outlined, size: 12, color: TacticalStyles.kOnSurfaceVariant),
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    '${q.depth.toStringAsFixed(1)} km',
                                                    style: TacticalStyles.body(color: TacticalStyles.kOnSurfaceVariant, fontSize: 11),
                                                  ),
                                                ],
                                              ),
                                              if (distKm != null)
                                                Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    const Icon(Icons.near_me_outlined, size: 12, color: TacticalStyles.kSecondary),
                                                    const SizedBox(width: 3),
                                                    Text(
                                                      '${distKm.toStringAsFixed(0)} km',
                                                      style: TacticalStyles.labelMicro(color: TacticalStyles.kSecondary, fontSize: 10.5, fontWeight: FontWeight.w700),
                                                    ),
                                                  ],
                                                ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                    const Icon(Icons.chevron_right_rounded, color: TacticalStyles.kOutline, size: 18),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildMagFilterChip(String label, double minMag) {
    final selected = _minMagFilter == minMag;
    return TacticalPressable(
      onTap: () {
        HapticFeedback.selectionClick();
        setState(() => _minMagFilter = minMag);
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? kOrange : TacticalStyles.kSurfaceHigh.withOpacity(0.85),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? kOrange : TacticalStyles.kOutlineVariant,
          ),
        ),
        child: Text(
          label,
          style: TacticalStyles.labelMicro(
            color: selected ? Colors.white : TacticalStyles.kOnSurfaceVariant,
            fontSize: 10.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }

  void _show24HourMapModal(BuildContext context) {
    final quakes = _filteredQuakes;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: TacticalStyles.kSurfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SizedBox(
        height: MediaQuery.of(ctx).size.height * 0.82,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
              child: Row(
                children: [
                  const Icon(Icons.public_rounded, color: TacticalStyles.kPrimaryContainer),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'SON 24 SAAT DEPREM HARİTASI (${quakes.length})',
                      style: TacticalStyles.headline(fontSize: 14, color: TacticalStyles.kOnSurface),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: TacticalStyles.kOutline),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
            ),
            Expanded(
              child: FlutterMap(
                options: const MapOptions(
                  initialCenter: LatLng(39.0, 35.2),
                  initialZoom: 5.5,
                ),
                children: [
                  TileLayer(
                    urlTemplate: 'https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/tiles/256/{z}/{x}/{y}@2x?access_token=pk.eyJ1Ijoic2VyY2Fub3JhbGwiLCJhIjoiY21vdGxneTR1MDZkNjJ1czl5OG4xZGRtNSJ9.aZd3CyiISCcxlcR0hXkhhQ',
                    userAgentPackageName: 'com.rotaplus.mountaineering',
                  ),
                  MarkerLayer(
                    markers: quakes.map((q) {
                      final color = q.mag >= 5.0
                          ? TacticalStyles.kError
                          : (q.mag >= 4.0 ? TacticalStyles.kPrimaryContainer : Colors.amber);
                      final size = q.mag >= 5.0 ? 38.0 : (q.mag >= 4.0 ? 32.0 : 26.0);
                      return Marker(
                        point: LatLng(q.lat, q.lng),
                        width: size,
                        height: size,
                        child: GestureDetector(
                          onTap: () {
                            Navigator.pop(ctx);
                            _showEpicenterSheet(q, color, null);
                          },
                          child: Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: color.withValues(alpha: 0.88),
                              border: Border.all(color: Colors.white, width: 1.5),
                              boxShadow: [
                                BoxShadow(
                                  color: color.withValues(alpha: 0.45),
                                  blurRadius: 6,
                                ),
                              ],
                            ),
                            child: Center(
                              child: Text(
                                q.mag.toStringAsFixed(1),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
