import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { EarthquakeEvent, FaultSegment, GnssStation, RegionFilter } from '../types/seismic';

export type MapStyleMode = 'dark' | 'satellite' | 'topo';

interface SeismicMapProps {
  events: EarthquakeEvent[];
  faults: FaultSegment[];
  gnssStations: GnssStation[];
  is3D: boolean;
  showHeatmap: boolean;
  showFaults: boolean;
  showGnss: boolean;
  region: RegionFilter;
  mapStyleMode: MapStyleMode;
  onSelectEvent: (ev: EarthquakeEvent) => void;
  onSelectFault: (fault: FaultSegment) => void;
  onSelectGnss: (station: GnssStation) => void;
}

const REGION_VIEWPORTS: Record<RegionFilter, { center: [number, number]; zoom: number }> = {
  all: { center: [28.0, 26.0], zoom: 2.1 },
  turkey: { center: [35.2, 39.0], zoom: 5.5 },
  marmara: { center: [28.4, 40.75], zoom: 7.4 },
  ege: { center: [26.8, 38.2], zoom: 6.7 },
  dogu_anadolu: { center: [40.5, 38.8], zoom: 6.5 },
};

export const SeismicMap: React.FC<SeismicMapProps> = ({
  events,
  faults,
  gnssStations,
  is3D,
  showHeatmap,
  showFaults,
  showGnss,
  region,
  mapStyleMode,
  onSelectEvent,
  onSelectFault,
  onSelectGnss,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          'osm-tiles': {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors | ROTA+ Sismik',
          },
        },
        layers: [
          {
            id: 'osm-layer',
            type: 'raster',
            source: 'osm-tiles',
            minzoom: 0,
            maxzoom: 19,
            paint: {
              'raster-brightness-max': 0.58,
              'raster-contrast': 0.25,
              'raster-saturation': -0.5,
            },
          },
        ],
      },
      center: REGION_VIEWPORTS.turkey.center,
      zoom: REGION_VIEWPORTS.turkey.zoom,
      pitch: 0,
      bearing: 0,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    const initLayers = () => {
      if (map.getSource('faults-src')) return;
      // Faults source & layer
      map.addSource('faults-src', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: faults.map((f) => ({
            type: 'Feature',
            properties: { id: f.id, name: f.name, color: f.color },
            geometry: { type: 'LineString', coordinates: f.coordinates },
          })),
        },
      });

      map.addLayer({
        id: 'faults-line',
        type: 'line',
        source: 'faults-src',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3,
          'line-opacity': 0.85,
        },
      });

      // Earthquakes source
      map.addSource('eq-src', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: eventsRef.current.map((ev) => ({
            type: 'Feature',
            properties: { id: ev.id, mag: ev.mag, title: ev.title },
            geometry: { type: 'Point', coordinates: [ev.lon, ev.lat] },
          })),
        },
      });

      // Heatmap layer
      map.addLayer({
        id: 'eq-heat',
        type: 'heatmap',
        source: 'eq-src',
        layout: { visibility: 'none' },
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'mag'], 1, 0.1, 7, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1, 9, 3],
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0, 'rgba(11, 13, 16, 0)',
            0.2, '#00FFCC',
            0.5, '#FACC15',
            0.8, '#FF5500',
            1, '#EF4444',
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 9, 28],
          'heatmap-opacity': 0.78,
        },
      });

      // Earthquake circles
      map.addLayer({
        id: 'eq-circles',
        type: 'circle',
        source: 'eq-src',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['get', 'mag'],
            1, 4,
            3, 7,
            5, 13,
            7, 22,
          ],
          'circle-color': [
            'step',
            ['get', 'mag'],
            '#00FFCC',
            3.0, '#38BDF8',
            4.0, '#FACC15',
            5.0, '#FF5500',
            6.0, '#EF4444',
          ],
          'circle-opacity': 0.82,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#0B0D10',
        },
      });

      // GNSS stations source & layer
      map.addSource('gnss-src', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: gnssStations.map((s) => ({
            type: 'Feature',
            properties: { id: s.id, name: s.name, speed: s.speedMmYr },
            geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
          })),
        },
      });

      map.addLayer({
        id: 'gnss-points',
        type: 'circle',
        source: 'gnss-src',
        layout: { visibility: showGnss ? 'visible' : 'none' },
        paint: {
          'circle-radius': 6,
          'circle-color': '#00FFCC',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      // Click handlers
      map.on('click', 'eq-circles', (e: any) => {
        const feature = e.features?.[0];
        if (!feature?.properties?.id) return;
        const found = eventsRef.current.find((ev) => ev.id === feature.properties?.id);
        if (found) onSelectEvent(found);
      });

      map.on('click', 'faults-line', (e: any) => {
        const feature = e.features?.[0];
        if (!feature?.properties?.id) return;
        const found = faults.find((f) => f.id === feature.properties?.id);
        if (found) onSelectFault(found);
      });

      map.on('click', 'gnss-points', (e: any) => {
        const feature = e.features?.[0];
        if (!feature?.properties?.id) return;
        const found = gnssStations.find((s) => s.id === feature.properties?.id);
        if (found) onSelectGnss(found);
      });

      ['eq-circles', 'faults-line', 'gnss-points'].forEach((layer) => {
        map.on('mouseenter', layer, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layer, () => {
          map.getCanvas().style.cursor = '';
        });
      });
    };

    map.on('load', initLayers);
    map.on('style.load', initLayers);

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const eventsRef = useRef<EarthquakeEvent[]>(events);
  eventsRef.current = events;
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const gnssMarkersRef = useRef<maplibregl.Marker[]>([]);

  // GNSS Tectonic Velocity Vector Arrows
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    gnssMarkersRef.current.forEach((m) => m.remove());
    gnssMarkersRef.current = [];
    if (!showGnss) return;

    gnssStations.forEach((s) => {
      const el = document.createElement('div');
      el.style.cursor = 'pointer';
      el.title = `${s.name} (${s.speedMmYr} mm/yıl, ${s.azimuthDeg}°)`;
      el.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;">
          <svg width="28" height="28" viewBox="0 0 24 24" style="transform:rotate(${s.azimuthDeg}deg);filter:drop-shadow(0 0 4px #00FFCC);">
            <path d="M12 2L17 12H13.5V22H10.5V12H7L12 2Z" fill="#00FFCC" stroke="#0B0D10" stroke-width="1.2"/>
          </svg>
          <span style="font-size:9px;font-weight:700;color:#00FFCC;background:rgba(11,13,16,0.85);padding:1px 4px;border-radius:4px;border:1px solid rgba(0,255,204,0.4);margin-top:-2px;">
            ${s.id} ${s.speedMmYr}mm
          </span>
        </div>
      `;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectGnss(s);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([s.lon, s.lat])
        .addTo(map);
      gnssMarkersRef.current.push(marker);
    });
  }, [gnssStations, showGnss, onSelectGnss]);

  // Guaranteed DOM Markers for earthquakes so they always render clearly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    events.slice(0, 150).forEach((ev) => {
      const el = document.createElement('div');
      const size = Math.max(10, Math.min(28, ev.mag * 4.5));
      const color =
        ev.mag >= 5
          ? '#FF5500'
          : ev.mag >= 4
          ? '#FACC15'
          : ev.mag >= 3
          ? '#38BDF8'
          : '#00FFCC';

      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderRadius = '50%';
      el.style.backgroundColor = color;
      el.style.opacity = '0.88';
      el.style.border = '2px solid #0B0D10';
      el.style.boxShadow = `0 0 10px ${color}`;
      el.style.cursor = 'pointer';
      el.title = `M ${ev.mag.toFixed(1)} - ${ev.place}`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectEvent(ev);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([ev.lon, ev.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [events, onSelectEvent]);

  // Update earthquake GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('eq-src') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: events.map((ev) => ({
        type: 'Feature',
        properties: { id: ev.id, mag: ev.mag, title: ev.title },
        geometry: { type: 'Point', coordinates: [ev.lon, ev.lat] },
      })),
    });
  }, [events]);

  // Toggle 2D/3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? 55 : 0,
      bearing: is3D ? -15 : 0,
      duration: 600,
    });
  }, [is3D]);

  // Toggle layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getLayer('eq-heat')) {
      map.setLayoutProperty('eq-heat', 'visibility', showHeatmap ? 'visible' : 'none');
    }
    if (map.getLayer('faults-line')) {
      map.setLayoutProperty('faults-line', 'visibility', showFaults ? 'visible' : 'none');
    }
    if (map.getLayer('gnss-points')) {
      map.setLayoutProperty('gnss-points', 'visibility', showGnss ? 'visible' : 'none');
    }
  }, [showHeatmap, showFaults, showGnss]);

  // Switch base map tiles (Dark OSM / Satellite / Topo)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('osm-tiles') as any;
    if (!src || typeof src.setTiles !== 'function') return;
    if (mapStyleMode === 'satellite') {
      src.setTiles([
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ]);
      map.setPaintProperty('osm-layer', 'raster-brightness-max', 0.95);
      map.setPaintProperty('osm-layer', 'raster-saturation', 0);
    } else if (mapStyleMode === 'topo') {
      src.setTiles([
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      ]);
      map.setPaintProperty('osm-layer', 'raster-brightness-max', 0.85);
      map.setPaintProperty('osm-layer', 'raster-saturation', -0.15);
    } else {
      src.setTiles(['https://tile.openstreetmap.org/{z}/{x}/{y}.png']);
      map.setPaintProperty('osm-layer', 'raster-brightness-max', 0.58);
      map.setPaintProperty('osm-layer', 'raster-saturation', -0.5);
    }
  }, [mapStyleMode]);

  // Region flyTo
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const vp = REGION_VIEWPORTS[region];
    map.flyTo({ center: vp.center, zoom: vp.zoom, duration: 900 });
  }, [region]);

  return <div ref={containerRef} className="w-full h-full rounded-xl overflow-hidden" />;
};
