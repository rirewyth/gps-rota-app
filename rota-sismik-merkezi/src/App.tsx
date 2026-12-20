import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  Compass,
  Database,
  Flame,
  History,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AlertCriteria,
  DataSourceStatus,
  EarthquakeEvent,
  FaultSegment,
  GnssStation,
  RegionFilter,
  TimeRangeFilter,
} from './types/seismic';
import { fetchLiveSeismicData, haversineKm, isInRegion } from './services/seismicApi';
import { ACTIVE_FAULTS, GNSS_STATIONS } from './data/scientificData';
import { SeismicMap, type MapStyleMode } from './components/SeismicMap';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { DeformationPanel } from './components/DeformationPanel';
import { HistoricalArchive } from './components/HistoricalArchive';
import { AlertSystemPanel } from './components/AlertSystemPanel';

type ActiveTab = 'map' | 'analysis' | 'deformation' | 'history' | 'alerts' | 'sources';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('7d');
  const [region, setRegion] = useState<RegionFilter>('turkey');
  const [minMagFilter, setMinMagFilter] = useState<number>(1.0);

  const [events, setEvents] = useState<EarthquakeEvent[]>([]);
  const [sources, setSources] = useState<DataSourceStatus[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastSync, setLastSync] = useState<number | null>(null);

  // Map toggles
  const [is3D, setIs3D] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [showFaults, setShowFaults] = useState<boolean>(true);
  const [showGnss, setShowGnss] = useState<boolean>(true);
  const [mapStyleMode, setMapStyleMode] = useState<MapStyleMode>('dark');

  // Timeline playback
  const [timelineProgress, setTimelineProgress] = useState<number>(100);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Detail drawers
  const [selectedEvent, setSelectedEvent] = useState<EarthquakeEvent | null>(null);
  const [selectedFault, setSelectedFault] = useState<FaultSegment | null>(null);
  const [selectedGnss, setSelectedGnss] = useState<GnssStation | null>(null);

  // Alert criteria
  const [alertCriteria, setAlertCriteria] = useState<AlertCriteria>({
    id: 'default',
    enabled: true,
    minMagnitude: 4.0,
    region: 'turkey',
    useRadius: false,
    centerLat: 41.0082,
    centerLon: 28.9784,
    radiusKm: 250,
  });
  const [soundEnabled] = useState<boolean>(true);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const playSeismicAlertTone = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // AudioContext blocked before user interaction
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchLiveSeismicData(timeRange);
      if (seenIdsRef.current.size > 0 && alertCriteria.enabled) {
        const newMatches = res.events.filter(
          (ev) =>
            !seenIdsRef.current.has(ev.id) &&
            ev.mag >= alertCriteria.minMagnitude &&
            isInRegion(ev.lat, ev.lon, alertCriteria.region)
        );
        if (newMatches.length > 0) {
          if (soundEnabled) playSeismicAlertTone();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const top = newMatches[0];
            new Notification(`ROTA+ Sismik Uyarı: M ${top.mag.toFixed(1)}`, {
              body: `${top.place} • Derinlik: ${top.depthKm.toFixed(1)} km (${top.mergedSources.join('+')})`,
            });
          }
        }
      }
      res.events.forEach((ev) => seenIdsRef.current.add(ev.id));
      setEvents(res.events);
      setSources(res.sources);
      setLastSync(Date.now());
    } finally {
      setLoading(false);
    }
  }, [timeRange, alertCriteria, soundEnabled, playSeismicAlertTone]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 60_000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Timeline animation
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setTimelineProgress((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 2);
      });
    }, 150);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const filteredEvents = useMemo(() => {
    const base = events.filter(
      (ev) => ev.mag >= minMagFilter && isInRegion(ev.lat, ev.lon, region)
    );
    if (timelineProgress >= 100 || base.length === 0) return base;

    const times = base.map((e) => e.time);
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const cutoff = minT + ((maxT - minT) * timelineProgress) / 100;
    return base.filter((e) => e.time <= cutoff);
  }, [events, minMagFilter, region, timelineProgress]);

  const clearSelection = () => {
    setSelectedEvent(null);
    setSelectedFault(null);
    setSelectedGnss(null);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-gray-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-gray-800 bg-[#15191F]/90 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FF5500]/15 border border-[#FF5500]/50 flex items-center justify-center">
            <Activity className="w-5 h-5 text-[#FF5500]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold tracking-wide text-white">
                ROTA+ SİSMİK İZLEME VE FAY ANALİZ MERKEZİ
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#00FFCC]/10 text-[#00FFCC] border border-[#00FFCC]/30">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00FFCC] animate-seismic-pulse" />
                CANLI AKIŞ
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              Çoklu Kaynak Doğrulamalı Deprem İzleme, Aktif Fay &amp; Kabuk Deformasyonu Platformu
            </p>
          </div>
        </div>

        {/* Global Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex rounded-lg bg-[#0B0D10] border border-gray-800 p-0.5">
            {(['1h', '24h', '7d', '30d'] as TimeRangeFilter[]).map((tr) => (
              <button
                key={tr}
                onClick={() => setTimeRange(tr)}
                className={`px-2.5 py-1 rounded-md transition ${
                  timeRange === tr
                    ? 'bg-[#FF5500] text-white font-semibold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tr === '1h' ? '1 Saat' : tr === '24h' ? '24 Saat' : tr === '7d' ? '7 Gün' : '30 Gün'}
              </button>
            ))}
          </div>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as RegionFilter)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0B0D10] border border-gray-800 text-gray-200"
          >
            <option value="turkey">Türkiye Geneli</option>
            <option value="marmara">Marmara Bölgesi</option>
            <option value="ege">Ege Bölgesi</option>
            <option value="dogu_anadolu">Doğu Anadolu</option>
            <option value="all">Dünya Geneli</option>
          </select>

          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-gray-800 hover:border-[#00FFCC] text-gray-200 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#00FFCC] ${loading ? 'animate-spin' : ''}`} />
            <span>{lastSync ? new Date(lastSync).toLocaleTimeString('tr-TR') : 'Yenile'}</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b border-gray-800 bg-[#0B0D10] px-4 flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'map', label: 'Canlı Harita', icon: MapIcon },
          { id: 'analysis', label: 'Deprem Analiz Paneli', icon: BarChart3 },
          { id: 'deformation', label: 'Gerilim & Deformasyon', icon: Compass },
          { id: 'history', label: 'Tarihsel Arşiv', icon: History },
          { id: 'alerts', label: 'Bildirim Sistemi', icon: Bell },
          { id: 'sources', label: 'Veri Kaynakları', icon: Database },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition ${
                active
                  ? 'border-[#FF5500] text-white'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FF5500]' : ''}`} />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="flex-1 p-4 max-w-[1600px] w-full mx-auto">
        {activeTab === 'map' && (
          <div className="space-y-3">
            {/* Map Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#15191F] p-2.5 rounded-xl border border-gray-800 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIs3D(!is3D)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                    is3D
                      ? 'bg-[#FF5500]/20 border-[#FF5500] text-[#FF5500]'
                      : 'bg-[#0B0D10] border-gray-800 text-gray-300'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" /> {is3D ? '3D Görünüm' : '2D Görünüm'}
                </button>
                <button
                  onClick={() => setShowHeatmap(!showHeatmap)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                    showHeatmap
                      ? 'bg-[#FF5500]/20 border-[#FF5500] text-[#FF5500]'
                      : 'bg-[#0B0D10] border-gray-800 text-gray-300'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" /> Yoğunluk (Heatmap)
                </button>
                <button
                  onClick={() => setShowFaults(!showFaults)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                    showFaults
                      ? 'bg-[#00FFCC]/15 border-[#00FFCC] text-[#00FFCC]'
                      : 'bg-[#0B0D10] border-gray-800 text-gray-300'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" /> Aktif Faylar
                </button>
                <button
                  onClick={() => setShowGnss(!showGnss)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                    showGnss
                      ? 'bg-[#00FFCC]/15 border-[#00FFCC] text-[#00FFCC]'
                      : 'bg-[#0B0D10] border-gray-800 text-gray-300'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" /> GNSS İstasyonları
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={mapStyleMode}
                  onChange={(e) => setMapStyleMode(e.target.value as MapStyleMode)}
                  className="px-2 py-1 rounded bg-[#0B0D10] border border-gray-800 text-gray-200"
                  title="Harita Altlığı"
                >
                  <option value="dark">Koyu Harita</option>
                  <option value="satellite">Uydu</option>
                  <option value="topo">Topoğrafik</option>
                </select>
                <button
                  onClick={() => {
                    const header = 'id,time_utc,place,mag,magType,depthKm,lat,lon,sources\n';
                    const rows = filteredEvents
                      .map((e) =>
                        [
                          e.id,
                          new Date(e.time).toISOString(),
                          `"${e.place.replace(/"/g, '""')}"`,
                          e.mag,
                          e.magType,
                          e.depthKm,
                          e.lat,
                          e.lon,
                          e.mergedSources.join('+'),
                        ].join(',')
                      )
                      .join('\n');
                    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `rota-sismik-${region}-${timeRange}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-2.5 py-1 rounded bg-[#0B0D10] border border-gray-800 hover:border-[#00FFCC] text-gray-200"
                >
                  CSV İndir
                </button>
                <span className="text-gray-400">Min:</span>
                <select
                  value={minMagFilter}
                  onChange={(e) => setMinMagFilter(Number(e.target.value))}
                  className="px-2 py-1 rounded bg-[#0B0D10] border border-gray-800 text-white"
                >
                  <option value={1.0}>M 1.0+</option>
                  <option value={2.5}>M 2.5+</option>
                  <option value={3.0}>M 3.0+</option>
                  <option value={4.0}>M 4.0+</option>
                  <option value={5.0}>M 5.0+</option>
                </select>
                <span className="text-gray-400 ml-2">
                  Gösterilen: <strong className="text-white">{filteredEvents.length}</strong>
                </span>
              </div>
            </div>

            {/* Map + Live Feed + Detail Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Left Live Seismic Feed */}
              <div className="lg:col-span-3 p-3 rounded-xl bg-[#15191F] border border-gray-800 h-[560px] flex flex-col">
                <div className="flex items-center justify-between border-b border-gray-800 pb-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#FF5500] animate-seismic-pulse" />
                    Canlı Sismik Akış
                  </span>
                  <span className="text-[11px] font-mono text-[#00FFCC]">
                    {filteredEvents.length} kayıt
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {filteredEvents.slice(0, 60).map((ev) => {
                    const isSelected = selectedEvent?.id === ev.id;
                    const magColor =
                      ev.mag >= 5
                        ? 'text-red-400 bg-red-500/15 border-red-500/40'
                        : ev.mag >= 4
                        ? 'text-[#FF5500] bg-[#FF5500]/15 border-[#FF5500]/40'
                        : ev.mag >= 3
                        ? 'text-yellow-400 bg-yellow-500/15 border-yellow-500/40'
                        : 'text-[#00FFCC] bg-[#00FFCC]/10 border-[#00FFCC]/30';
                    return (
                      <button
                        key={ev.id}
                        onClick={() => {
                          clearSelection();
                          setSelectedEvent(ev);
                        }}
                        className={`w-full text-left p-2 rounded-lg border transition flex items-center gap-2.5 ${
                          isSelected
                            ? 'bg-[#0B0D10] border-[#FF5500]'
                            : 'bg-[#0B0D10]/70 border-gray-800/80 hover:border-gray-600'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-lg border flex items-center justify-center font-mono font-bold text-xs shrink-0 ${magColor}`}
                        >
                          {ev.mag.toFixed(1)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-white truncate">{ev.place}</div>
                          <div className="text-[10px] text-gray-400 flex items-center justify-between mt-0.5">
                            <span>{ev.depthKm.toFixed(1)} km • {ev.mergedSources.join('+')}</span>
                            <span>{new Date(ev.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className={`${
                  selectedEvent || selectedFault || selectedGnss
                    ? 'lg:col-span-6'
                    : 'lg:col-span-9'
                } h-[560px] rounded-xl border border-gray-800 bg-[#15191F] relative`}
              >
                <SeismicMap
                  events={filteredEvents}
                  faults={ACTIVE_FAULTS}
                  gnssStations={GNSS_STATIONS}
                  is3D={is3D}
                  showHeatmap={showHeatmap}
                  showFaults={showFaults}
                  showGnss={showGnss}
                  region={region}
                  mapStyleMode={mapStyleMode}
                  onSelectEvent={(ev) => {
                    clearSelection();
                    setSelectedEvent(ev);
                  }}
                  onSelectFault={(f) => {
                    clearSelection();
                    setSelectedFault(f);
                  }}
                  onSelectGnss={(s) => {
                    clearSelection();
                    setSelectedGnss(s);
                  }}
                />
                {/* Map Legend */}
                <div className="absolute bottom-3 left-3 bg-[#0B0D10]/90 backdrop-blur border border-gray-800 rounded-lg px-3 py-2 text-[10px] text-gray-300 flex flex-wrap items-center gap-3 pointer-events-none">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#00FFCC]" /> M &lt; 3</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" /> M 3.0-3.9</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" /> M 4.0-4.9</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#FF5500]" /> M 5.0+</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#FF5500]" /> KAFZ / Faylar</span>
                </div>
              </div>

              {(selectedEvent || selectedFault || selectedGnss) && (
                <div className="lg:col-span-3 p-4 rounded-xl bg-[#15191F] border border-gray-800 h-[560px] overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#00FFCC]">
                      {selectedEvent
                        ? 'Deprem Ayrıntısı'
                        : selectedFault
                        ? 'Aktif Fay Segmenti'
                        : 'GNSS/GPS İstasyonu'}
                    </span>
                    <button
                      onClick={clearSelection}
                      className="p-1 rounded hover:bg-gray-800 text-gray-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {selectedEvent && (
                    <div className="space-y-2.5 text-xs">
                      <div className="text-base font-bold text-white">{selectedEvent.place}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-lg bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Büyüklük</div>
                          <div className="text-lg font-bold text-[#FF5500] font-mono">
                            {selectedEvent.mag.toFixed(1)} {selectedEvent.magType}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Derinlik</div>
                          <div className="text-lg font-bold text-[#00FFCC] font-mono">
                            {selectedEvent.depthKm.toFixed(1)} km
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1 text-gray-300">
                        <div>
                          <span className="text-gray-500">Tarih / Saat:</span>{' '}
                          {new Date(selectedEvent.time).toLocaleString('tr-TR')}
                        </div>
                        <div>
                          <span className="text-gray-500">Koordinatlar:</span>{' '}
                          {selectedEvent.lat.toFixed(4)}°N, {selectedEvent.lon.toFixed(4)}°E
                        </div>
                        <div>
                          <span className="text-gray-500">Doğrulanan Kaynaklar:</span>{' '}
                          <span className="text-[#00FFCC]">
                            {selectedEvent.mergedSources.join(' + ')}
                          </span>
                        </div>
                        {(() => {
                          let closestFault = ACTIVE_FAULTS[0];
                          let minDist = Infinity;
                          for (const f of ACTIVE_FAULTS) {
                            for (const [flon, flat] of f.coordinates) {
                              const d = haversineKm(selectedEvent.lat, selectedEvent.lon, flat, flon);
                              if (d < minDist) {
                                minDist = d;
                                closestFault = f;
                              }
                            }
                          }
                          return (
                            <div className="p-2 rounded bg-[#0B0D10] border border-gray-800 mt-2">
                              <div className="text-gray-400">En Yakın Aktif Fay Segmenti</div>
                              <div className="text-white font-medium mt-0.5">{closestFault.system}</div>
                              <div className="text-[#FF5500] font-mono">
                                ~{minDist.toFixed(1)} km mesafe
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      {selectedEvent.url && (
                        <a
                          href={selectedEvent.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block mt-2 text-[#00FFCC] underline"
                        >
                          Resmi Kaynak Kaydını Aç →
                        </a>
                      )}
                    </div>
                  )}

                  {selectedFault && (
                    <div className="space-y-2.5 text-xs">
                      <div className="text-sm font-bold text-white">{selectedFault.name}</div>
                      <div className="text-[#FF5500] font-medium">{selectedFault.system}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 rounded bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Fay Tipi</div>
                          <div className="text-white font-medium">{selectedFault.faultType}</div>
                        </div>
                        <div className="p-2 rounded bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Uzunluk / Kayma</div>
                          <div className="text-[#00FFCC] font-medium">
                            ~{selectedFault.lengthKm} km • {selectedFault.slipRateMmYr}
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-300">{selectedFault.segmentInfo}</p>
                      <div>
                        <div className="font-semibold text-white mb-1">Tarihsel Depremler</div>
                        <ul className="list-disc list-inside text-gray-400 space-y-0.5">
                          {selectedFault.historicalEarthquakes.map((hq) => (
                            <li key={hq}>{hq}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-white mb-1">Bilimsel Araştırmalar</div>
                        <ul className="list-disc list-inside text-gray-400 space-y-0.5">
                          {selectedFault.scientificResearch.map((sr) => (
                            <li key={sr}>{sr}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-2 rounded bg-[#0B0D10] border border-gray-800 text-gray-300">
                        <strong className="text-[#00FFCC]">GNSS/GPS:</strong> {selectedFault.gnssData}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Kaynak: {selectedFault.source} ({selectedFault.lastUpdated})
                      </div>
                    </div>
                  )}

                  {selectedGnss && (
                    <div className="space-y-2.5 text-xs">
                      <div className="text-sm font-bold text-white">{selectedGnss.name}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 rounded bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Yatay Hız</div>
                          <div className="text-lg font-bold text-[#00FFCC] font-mono">
                            {selectedGnss.speedMmYr} mm/yıl
                          </div>
                        </div>
                        <div className="p-2 rounded bg-[#0B0D10] border border-gray-800">
                          <div className="text-gray-400">Azimut (Yön)</div>
                          <div className="text-lg font-bold text-white font-mono">
                            {selectedGnss.azimuthDeg}°
                          </div>
                        </div>
                      </div>
                      <div className="text-gray-300">
                        Referans Çerçevesi: {selectedGnss.referenceFrame}
                      </div>
                      <div className="text-gray-400">
                        Belirsizlik: ±{selectedGnss.uncertaintyMmYr} mm/yıl
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Timeline */}
            <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800 flex flex-wrap items-center gap-3 text-xs">
              <button
                onClick={() => {
                  if (timelineProgress >= 100) setTimelineProgress(0);
                  setIsPlaying(!isPlaying);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF5500] text-white font-semibold"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Durdur' : 'Zaman Çizelgesini Oynat'}
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setTimelineProgress(100);
                }}
                className="p-1.5 rounded-lg bg-[#0B0D10] border border-gray-800 text-gray-300 hover:text-white"
                title="Sıfırla"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={timelineProgress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setTimelineProgress(Number(e.target.value));
                }}
                className="flex-1 accent-[#00FFCC]"
              />
              <span className="font-mono text-[#00FFCC] w-12 text-right">
                %{timelineProgress}
              </span>
            </div>
          </div>
        )}

        {activeTab === 'analysis' && <AnalysisDashboard events={filteredEvents} />}
        {activeTab === 'deformation' && <DeformationPanel />}
        {activeTab === 'history' && <HistoricalArchive />}
        {activeTab === 'alerts' && (
          <AlertSystemPanel
            criteria={alertCriteria}
            onChange={setAlertCriteria}
            events={events}
            onSelectEvent={(ev) => {
              setSelectedEvent(ev);
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'sources' && (
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 flex items-center gap-3 text-xs text-gray-300">
              <ShieldCheck className="w-5 h-5 text-[#00FFCC] shrink-0" />
              <span>
                ROTA+ Sismik İzleme Merkezi kesinlikle sahte deprem verisi üretmez. Birden fazla
                kaynaktan gelen aynı depremler koordinat, zaman ve büyüklük eşleştirmesiyle
                birleştirilir. Erişilemeyen ulusal ağlar için şeffaf entegrasyon durumu gösterilir.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{src.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        src.status === 'online'
                          ? 'bg-[#00FFCC]/15 text-[#00FFCC]'
                          : src.status === 'proxy_required'
                          ? 'bg-[#FF5500]/15 text-[#FF5500]'
                          : 'bg-red-500/15 text-red-400'
                      }`}
                    >
                      {src.status === 'online'
                        ? 'Aktif Bağlantı'
                        : src.status === 'proxy_required'
                        ? 'Proxy / Entegrasyon Bekleniyor'
                        : 'Bağlantı Hatası'}
                    </span>
                  </div>
                  <div className="text-gray-400">Veri Türü: {src.dataType}</div>
                  <div className="text-gray-300">{src.note}</div>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
                    <span>Kayıt Sayısı: {src.count}</span>
                    <span>
                      Son Güncelleme:{' '}
                      {src.lastUpdated ? new Date(src.lastUpdated).toLocaleTimeString('tr-TR') : '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
