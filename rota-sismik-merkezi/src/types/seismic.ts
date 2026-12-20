export type TimeRangeFilter = '1h' | '24h' | '7d' | '30d';
export type RegionFilter = 'all' | 'turkey' | 'marmara' | 'ege' | 'dogu_anadolu';
export type DataSourceId = 'USGS' | 'EMSC' | 'AFAD' | 'KANDILLI';

export interface EarthquakeEvent {
  id: string;
  title: string;
  place: string;
  mag: number;
  magType: string;
  depthKm: number;
  lat: number;
  lon: number;
  time: number; // UTC ms
  source: DataSourceId;
  mergedSources: DataSourceId[];
  url?: string;
  tsunami?: boolean;
  felt?: number | null;
  status: string;
}

export interface DataSourceStatus {
  id: DataSourceId;
  name: string;
  dataType: string;
  status: 'online' | 'proxy_required' | 'error';
  lastUpdated: number | null;
  count: number;
  note: string;
  url: string;
}

export interface FaultSegment {
  id: string;
  name: string;
  system: string;
  faultType: string;
  lengthKm: number;
  slipRateMmYr: string;
  segmentInfo: string;
  historicalEarthquakes: string[];
  scientificResearch: string[];
  gnssData: string;
  source: string;
  lastUpdated: string;
  color: string;
  coordinates: [number, number][];
}

export interface GnssStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  velocityNorthMmYr: number;
  velocityEastMmYr: number;
  azimuthDeg: number;
  speedMmYr: number;
  uncertaintyMmYr: number;
  network: string;
  referenceFrame: string;
  lastUpdated: string;
}

export interface CoulombModelCase {
  id: string;
  eventTitle: string;
  date: string;
  magnitude: number;
  targetFault: string;
  modeledStressChangeBar: string;
  uncertaintyNote: string;
  reference: string;
  summary: string;
}

export interface HistoricalEarthquake {
  id: string;
  year: number;
  dateStr: string;
  name: string;
  region: RegionFilter | 'world';
  faultSystem: string;
  mag: number;
  depthKm: number;
  lat: number;
  lon: number;
  affectedAreas: string;
  source: string;
}

export interface AlertCriteria {
  id: string;
  enabled: boolean;
  minMagnitude: number;
  region: RegionFilter;
  useRadius: boolean;
  centerLat: number;
  centerLon: number;
  radiusKm: number;
}
