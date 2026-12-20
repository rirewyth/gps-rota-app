import type {
  DataSourceStatus,
  EarthquakeEvent,
  RegionFilter,
  TimeRangeFilter,
} from '../types/seismic';

const TIME_RANGE_MS: Record<TimeRangeFilter, number> = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isInRegion(lat: number, lon: number, region: RegionFilter): boolean {
  switch (region) {
    case 'turkey':
      return lat >= 35.5 && lat <= 42.5 && lon >= 25.5 && lon <= 45.0;
    case 'marmara':
      return lat >= 39.8 && lat <= 41.6 && lon >= 26.0 && lon <= 30.8;
    case 'ege':
      return lat >= 36.2 && lat <= 40.2 && lon >= 24.5 && lon <= 29.5;
    case 'dogu_anadolu':
      return lat >= 36.8 && lat <= 41.5 && lon >= 37.5 && lon <= 44.8;
    case 'all':
    default:
      return true;
  }
}

function toIsoStringSeconds(ms: number): string {
  return new Date(ms).toISOString().split('.')[0];
}

async function fetchUsgs(startTimeMs: number, minMag: number): Promise<EarthquakeEvent[]> {
  const startStr = toIsoStringSeconds(startTimeMs);
  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startStr}&minmagnitude=${minMag}&limit=1000&orderby=time`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const data = await res.json();

  if (!Array.isArray(data.features)) return [];
  return data.features
    .filter((f: any) => f.geometry && Array.isArray(f.geometry.coordinates))
    .map((f: any): EarthquakeEvent => {
      const [lon, lat, depth] = f.geometry.coordinates;
      const props = f.properties || {};
      return {
        id: `usgs-${f.id}`,
        title: props.title || props.place || 'Bilinmeyen Konum',
        place: props.place || 'Konum bilgisi yok',
        mag: Number(props.mag ?? 0),
        magType: props.magType || 'Mw',
        depthKm: Number(depth ?? 0),
        lat: Number(lat),
        lon: Number(lon),
        time: Number(props.time ?? Date.now()),
        source: 'USGS',
        mergedSources: ['USGS'],
        url: props.url,
        tsunami: Boolean(props.tsunami),
        felt: props.felt ?? null,
        status: props.status || 'reviewed',
      };
    });
}

async function fetchEmsc(startTimeMs: number, minMag: number): Promise<EarthquakeEvent[]> {
  const startStr = toIsoStringSeconds(startTimeMs);
  // EMSC FDSNWS API
  const url = `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&starttime=${startStr}&minmagnitude=${minMag}&limit=600`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`EMSC HTTP ${res.status}`);
  const data = await res.json();

  if (!Array.isArray(data.features)) return [];
  return data.features
    .filter((f: any) => f.geometry && Array.isArray(f.geometry.coordinates))
    .map((f: any): EarthquakeEvent => {
      const [lon, lat, depthRaw] = f.geometry.coordinates;
      const props = f.properties || {};
      const timeMs = props.time ? Date.parse(props.time) : Date.now();
      return {
        id: `emsc-${f.id || props.unid || `${lat}-${lon}-${timeMs}`}`,
        title: props.flynn_region || 'Akdeniz / Avrasya Bölgesi',
        place: props.flynn_region || 'Konum bilgisi yok',
        mag: Number(props.mag ?? 0),
        magType: props.magtype || 'ML',
        depthKm: Math.abs(Number(depthRaw ?? 0)),
        lat: Number(lat),
        lon: Number(lon),
        time: Number.isNaN(timeMs) ? Date.now() : timeMs,
        source: 'EMSC',
        mergedSources: ['EMSC'],
        url: props.unid ? `https://www.seismicportal.eu/eventdetails.html?unid=${props.unid}` : undefined,
        status: 'automatic/reviewed',
      };
    });
}

/**
 * Mükerrer kayıtları koordinat (< 35 km), zaman (±60 sn) ve büyüklük (±0.4) kriterleriyle birleştirir.
 */
export function deduplicateEarthquakes(events: EarthquakeEvent[]): EarthquakeEvent[] {
  const sorted = [...events].sort((a, b) => b.time - a.time);
  const merged: EarthquakeEvent[] = [];

  for (const ev of sorted) {
    const duplicate = merged.find((existing) => {
      const timeDiff = Math.abs(existing.time - ev.time);
      if (timeDiff > 60_000) return false;
      const magDiff = Math.abs(existing.mag - ev.mag);
      if (magDiff > 0.45) return false;
      const distKm = haversineKm(existing.lat, existing.lon, ev.lat, ev.lon);
      return distKm <= 35;
    });

    if (duplicate) {
      if (!duplicate.mergedSources.includes(ev.source)) {
        duplicate.mergedSources.push(ev.source);
      }
    } else {
      merged.push({ ...ev, mergedSources: [...ev.mergedSources] });
    }
  }

  return merged;
}

export async function fetchLiveSeismicData(timeRange: TimeRangeFilter): Promise<{
  events: EarthquakeEvent[];
  sources: DataSourceStatus[];
}> {
  const now = Date.now();
  const startTimeMs = now - TIME_RANGE_MS[timeRange];
  const minMag = timeRange === '30d' ? 2.5 : timeRange === '7d' ? 2.0 : 1.0;

  const sources: DataSourceStatus[] = [];
  const allEvents: EarthquakeEvent[] = [];

  const [usgsResult, emscResult] = await Promise.allSettled([
    fetchUsgs(startTimeMs, minMag),
    fetchEmsc(startTimeMs, minMag),
  ]);

  if (usgsResult.status === 'fulfilled') {
    allEvents.push(...usgsResult.value);
    sources.push({
      id: 'USGS',
      name: 'USGS Earthquake Hazards Program',
      dataType: 'Küresel Canlı Sismik Katalog (GeoJSON)',
      status: 'online',
      lastUpdated: now,
      count: usgsResult.value.length,
      note: 'Doğrudan FDSNWS API bağlantısı aktif.',
      url: 'https://earthquake.usgs.gov/fdsnws/event/1/',
    });
  } else {
    sources.push({
      id: 'USGS',
      name: 'USGS Earthquake Hazards Program',
      dataType: 'Küresel Canlı Sismik Katalog (GeoJSON)',
      status: 'error',
      lastUpdated: null,
      count: 0,
      note: `Bağlantı hatası: ${usgsResult.reason?.message || 'Bilinmeyen hata'}`,
      url: 'https://earthquake.usgs.gov/fdsnws/event/1/',
    });
  }

  if (emscResult.status === 'fulfilled') {
    allEvents.push(...emscResult.value);
    sources.push({
      id: 'EMSC',
      name: 'EMSC SeismicPortal',
      dataType: 'Avrupa-Akdeniz & Türkiye Canlı Sismik Akışı',
      status: 'online',
      lastUpdated: now,
      count: emscResult.value.length,
      note: 'Doğrudan FDSNWS API bağlantısı aktif.',
      url: 'https://www.seismicportal.eu/fdsnws/event/1/',
    });
  } else {
    sources.push({
      id: 'EMSC',
      name: 'EMSC SeismicPortal',
      dataType: 'Avrupa-Akdeniz & Türkiye Canlı Sismik Akışı',
      status: 'error',
      lastUpdated: null,
      count: 0,
      note: `Bağlantı hatası: ${emscResult.reason?.message || 'Bilinmeyen hata'}`,
      url: 'https://www.seismicportal.eu/fdsnws/event/1/',
    });
  }

  // AFAD ve Kandilli doğrudan tarayıcıdan CORS kısıtlamasına takıldığı için şeffaf durum bildirimi:
  sources.push({
    id: 'AFAD',
    name: 'AFAD Deprem Dairesi Başkanlığı',
    dataType: 'Ulusal Deprem Gözlem Ağı (TR)',
    status: 'proxy_required',
    lastUpdated: null,
    count: 0,
    note: 'Sunucu tarafı CORS/Proxy köprüsü (Firebase Cloud Functions) entegrasyonu bekleniyor.',
    url: 'https://deprem.afad.gov.tr/last-earthquakes.html',
  });

  sources.push({
    id: 'KANDILLI',
    name: 'B.Ü. Kandilli Rasathanesi (KOERI)',
    dataType: 'Ulusal Deprem İzleme ve Değerlendirme Merkezi',
    status: 'proxy_required',
    lastUpdated: null,
    count: 0,
    note: 'Sunucu tarafı CORS/Proxy köprüsü (Firebase Cloud Functions) entegrasyonu bekleniyor.',
    url: 'http://www.koeri.boun.edu.tr/scripts/lst0.asp',
  });

  const deduplicated = deduplicateEarthquakes(allEvents);
  return { events: deduplicated, sources };
}
