// Live Seismic Data API (USGS + EMSC CORS-enabled public endpoints)

const SeismicAPI = {
  async fetchEarthquakes(days = 7) {
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    const startISO = start.toISOString();
    const endISO = end.toISOString();

    const emscUrl = `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=1000&start=${startISO}&end=${endISO}&minmag=1.0`;
    const usgsUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startISO}&endtime=${endISO}&minmagnitude=2.5&limit=500`;
    const kandilliUrl = `https://api.orhanaydogdu.com.tr/deprem/kandilli/live`;

    const results = [];

    try {
      const [emscRes, usgsRes, kandilliRes] = await Promise.allSettled([
        fetch(emscUrl).then(r => r.ok ? r.json() : null),
        fetch(usgsUrl).then(r => r.ok ? r.json() : null),
        fetch(kandilliUrl).then(r => r.ok ? r.json() : null)
      ]);

      if (kandilliRes.status === 'fulfilled' && kandilliRes.value?.result) {
        for (const k of kandilliRes.value.result) {
          const coords = k.geojson?.coordinates;
          if (!coords) continue;
          const [lng, lat] = coords;
          const ts = new Date(k.date_time || k.date).getTime();
          if (isNaN(ts)) continue;
          results.push({
            id: k.earthquake_id || `kandilli-${ts}-${lat}`,
            sismikId: this.makeSismikId(lat, lng, ts),
            magnitude: Number((k.mag || 0).toFixed(1)),
            magType: 'ML',
            depth: Math.max(0, Number((k.depth || 5).toFixed(1))),
            lat,
            lng,
            location: k.title || 'Türkiye',
            time: ts,
            source: 'Kandilli',
            sources: ['Kandilli'],
            isTurkeyRegion: true
          });
        }
      }

      if (emscRes.status === 'fulfilled' && emscRes.value?.features) {
        for (const f of emscRes.value.features) {
          const p = f.properties;
          const [lng, lat, depth] = f.geometry.coordinates;
          results.push({
            id: f.id || p.unid || `emsc-${Math.random().toString(36).slice(2, 8)}`,
            sismikId: this.makeSismikId(lat, lng, p.time),
            magnitude: Number((p.mag || 0).toFixed(1)),
            magType: p.magtype || 'ML',
            depth: Math.max(0, Number((Math.abs(depth) || 5).toFixed(1))),
            lat,
            lng,
            location: p.flynn_region || 'Bilinmeyen Konum',
            time: new Date(p.time).getTime(),
            source: this.mapAgency(p.auth || 'EMSC'),
            sources: [this.mapAgency(p.auth || 'EMSC'), 'EMSC'],
            isTurkeyRegion: this.inTurkeyRegion(lat, lng)
          });
        }
      }

      if (usgsRes.status === 'fulfilled' && usgsRes.value?.features) {
        for (const f of usgsRes.value.features) {
          const p = f.properties;
          const [lng, lat, depth] = f.geometry.coordinates;
          results.push({
            id: f.id || `usgs-${Math.random().toString(36).slice(2, 8)}`,
            sismikId: this.makeSismikId(lat, lng, p.time),
            magnitude: Number((p.mag || 0).toFixed(1)),
            magType: p.magType || 'Mw',
            depth: Math.max(0, Number((depth || 10).toFixed(1))),
            lat,
            lng,
            location: p.place || 'Global',
            time: p.time,
            source: 'USGS',
            sources: ['USGS'],
            isTurkeyRegion: this.inTurkeyRegion(lat, lng)
          });
        }
      }
    } catch (err) {
      console.warn('API fetch warning:', err);
    }

    // Deduplicate by proximity + time (within 15km & 60s)
    const deduped = this.deduplicate(results);
    deduped.sort((a, b) => b.time - a.time);
    return deduped;
  },

  mapAgency(auth) {
    const a = (auth || '').toUpperCase();
    if (a.includes('KOERI') || a.includes('ISK')) return 'Kandilli';
    if (a.includes('AFAD') || a.includes('DDA')) return 'AFAD';
    if (a.includes('GFZ')) return 'GFZ';
    if (a.includes('USGS') || a.includes('NEIC')) return 'USGS';
    return 'EMSC';
  },

  inTurkeyRegion(lat, lng) {
    return lat >= 34.0 && lat <= 43.0 && lng >= 25.0 && lng <= 46.0;
  },

  makeSismikId(lat, lng, time) {
    const d = new Date(time);
    const yy = String(d.getUTCFullYear()).slice(-2);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const code = Math.abs(Math.round((lat * 10 + lng) % 99)).toString().padStart(2, '0');
    const prefix = this.inTurkeyRegion(lat, lng) ? 'TR' : 'GL';
    return `S${code}-${prefix}${yy}${mm}`;
  },

  deduplicate(list) {
    const kept = [];
    for (const item of list) {
      const dup = kept.find(
        k => Math.abs(k.time - item.time) < 60000 &&
             Math.abs(k.lat - item.lat) < 0.15 &&
             Math.abs(k.lng - item.lng) < 0.15
      );
      if (dup) {
        if (!dup.sources.includes(item.source)) dup.sources.push(item.source);
      } else {
        kept.push(item);
      }
    }
    return kept;
  },

  getDepthColor(depth) {
    if (depth < 5) return '#ef4444';
    if (depth < 10) return '#f97316';
    if (depth < 15) return '#eab308';
    if (depth < 25) return '#22d3ee';
    if (depth < 50) return '#3b82f6';
    return '#a855f7';
  },

  relativeTime(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return `${diff} saniye önce`;
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins} dakika önce`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} saat önce`;
    const days = Math.floor(hrs / 24);
    return `${days} gün önce`;
  },

  haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
};
