// MapLibre GL JS Controller

const MapController = {
  map: null,
  currentStyle: 'dark',
  lastEarthquakesGeoJSON: { type: 'FeatureCollection', features: [] },
  popup: null,
  measurePoints: [],
  measureMode: false,
  howOftenMode: false,
  coordMode: false,

  styles: {
    dark: {
      version: 8,
      sources: {
        esriDark: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: '© Esri, HERE, Garmin'
        },
        esriDarkRef: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256
        }
      },
      layers: [
        { id: 'esri-dark-base', type: 'raster', source: 'esriDark' },
        { id: 'esri-dark-ref', type: 'raster', source: 'esriDarkRef', paint: { 'raster-opacity': 0.85 } }
      ]
    },
    light: {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors'
        }
      },
      layers: [{ id: 'osm-light', type: 'raster', source: 'osm' }]
    },
    topo: {
      version: 8,
      sources: {
        topo: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: '© Esri'
        }
      },
      layers: [{ id: 'topo-layer', type: 'raster', source: 'topo' }]
    },
    satellite: {
      version: 8,
      sources: {
        sat: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: '© Esri'
        }
      },
      layers: [{ id: 'sat-layer', type: 'raster', source: 'sat' }]
    }
  },

  faultLinesGeoJSON: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Kuzey Anadolu Fayı (KAF)' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [26.2, 40.3], [27.5, 40.7], [28.9, 40.75], [30.4, 40.7],
            [32.5, 40.9], [34.8, 40.95], [36.5, 40.6], [38.2, 40.2],
            [39.5, 39.7], [41.0, 39.2]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Doğu Anadolu Fayı (DAF)' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [36.1, 36.2], [36.8, 37.1], [37.6, 37.8], [38.6, 38.2],
            [39.5, 38.6], [40.5, 38.9], [41.0, 39.2]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Ege Graben Sistemi' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [26.8, 38.4], [27.6, 38.3], [28.5, 38.1], [29.1, 37.9]
          ]
        }
      }
    ]
  },

  init(onReady) {
    this.map = new maplibregl.Map({
      container: 'map',
      style: this.styles.dark,
      center: [35.0, 38.9],
      zoom: 5.3,
      pitch: 0,
      bearing: 0
    });

    this.map.on('load', () => {
      this.setupLayers();
      if (onReady) onReady();
    });

    this.map.on('move', () => this.updateCompass());
    this.map.on('rotate', () => this.updateCompass());
    this.map.on('pitch', () => this.updateCompass());

    this.map.on('click', (e) => this.handleMapClick(e));
  },

  setupLayers() {
    // Fault lines
    if (!this.map.getSource('faults')) {
      this.map.addSource('faults', { type: 'geojson', data: this.faultLinesGeoJSON });
      this.map.addLayer({
        id: 'faults-layer',
        type: 'line',
        source: 'faults',
        paint: {
          'line-color': '#ff6b4a',
          'line-width': 2.2,
          'line-dasharray': [3, 2],
          'line-opacity': 0.85
        }
      });
    }

    // Earthquakes source
    if (!this.map.getSource('earthquakes')) {
      this.map.addSource('earthquakes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });

      // Heatmap layer (hidden by default)
      this.map.addLayer({
        id: 'eq-heatmap',
        type: 'heatmap',
        source: 'earthquakes',
        layout: { visibility: 'none' },
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'magnitude'], 1, 0.2, 6, 1],
          'heatmap-intensity': 1.2,
          'heatmap-radius': 24,
          'heatmap-opacity': 0.75
        }
      });

      // Circles layer
      this.map.addLayer({
        id: 'eq-circles',
        type: 'circle',
        source: 'earthquakes',
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['get', 'magnitude'],
            1, 4,
            3, 8,
            5, 16,
            7, 28
          ],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.82,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#ffffff'
        }
      });

      this.map.on('mouseenter', 'eq-circles', () => {
        this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', 'eq-circles', () => {
        this.map.getCanvas().style.cursor = '';
      });
      this.map.on('click', 'eq-circles', (e) => {
        if (this.measureMode || this.howOftenMode || this.coordMode) return;
        const f = e.features[0];
        if (f) this.showPopup(f.properties, e.lngLat);
      });
    }

    // Measure line source
    if (!this.map.getSource('measure')) {
      this.map.addSource('measure', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
      this.map.addLayer({
        id: 'measure-line',
        type: 'line',
        source: 'measure',
        paint: { 'line-color': '#3b82f6', 'line-width': 2.5, 'line-dasharray': [2, 2] }
      });
    }
  },

  setStyle(styleKey) {
    if (!this.styles[styleKey]) return;
    this.currentStyle = styleKey;
    this.map.setStyle(this.styles[styleKey]);
    this.map.once('style.load', () => {
      this.setupLayers();
      const src = this.map.getSource('earthquakes');
      if (src && this.lastEarthquakesGeoJSON) {
        src.setData(this.lastEarthquakesGeoJSON);
      }
    });
  },

  updateEarthquakes(list) {
    const features = list.map(eq => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [eq.lng, eq.lat] },
      properties: {
        ...eq,
        sourcesStr: eq.sources.join(', '),
        color: SeismicAPI.getDepthColor(eq.depth)
      }
    }));
    this.lastEarthquakesGeoJSON = { type: 'FeatureCollection', features };
    const src = this.map.getSource('earthquakes');
    if (src) src.setData(this.lastEarthquakesGeoJSON);
  },

  flyTo(lat, lng, zoom = 8) {
    this.map.flyTo({ center: [lng, lat], zoom, speed: 1.4 });
  },

  showPopup(props, lngLat) {
    if (this.popup) this.popup.remove();
    const magClass = props.magnitude >= 4 ? 'mag-high' : props.magnitude >= 2.5 ? 'mag-med' : 'mag-low';
    const dateStr = new Date(Number(props.time)).toLocaleString('tr-TR');

    const html = `
      <div class="popup-head">
        <span class="popup-mag ${magClass}">${props.magnitude}</span>
        <div>
          <div class="popup-title">${props.location}</div>
          <div class="mono" style="font-size:10px;color:var(--primary)">${props.sismikId} · ${props.magType}</div>
        </div>
      </div>
      <div class="popup-meta">
        <div><strong>Tarih:</strong> ${dateStr}</div>
        <div><strong>Derinlik:</strong> ${props.depth} km</div>
        <div><strong>Koordinat:</strong> <span class="mono">${Number(props.lat).toFixed(4)}°K, ${Number(props.lng).toFixed(4)}°D</span></div>
        <div><strong>Kaynaklar:</strong> ${props.sourcesStr}</div>
      </div>
      <div class="popup-actions">
        <button class="popup-btn" onclick="UI.openDetail('${props.id}')">Detay</button>
        <button class="popup-btn" onclick="MapController.flyTo(${props.lat}, ${props.lng}, 10)">Yakınlaştır</button>
      </div>
    `;

    this.popup = new maplibregl.Popup({ offset: 12 })
      .setLngLat(lngLat || [props.lng, props.lat])
      .setHTML(html)
      .addTo(this.map);
  },

  toggleLayer(layerId, visible) {
    if (this.map.getLayer(layerId)) {
      this.map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
    }
  },

  handleMapClick(e) {
    const { lat, lng } = e.lngLat;
    if (this.coordMode) {
      UI.showToast(`Koordinat: ${lat.toFixed(4)}°K, ${lng.toFixed(4)}°D`);
      this.coordMode = false;
      document.getElementById('btnCoordRead').classList.remove('active');
    } else if (this.measureMode) {
      this.measurePoints.push([lng, lat]);
      if (this.measurePoints.length >= 2) {
        const p1 = this.measurePoints[this.measurePoints.length - 2];
        const p2 = this.measurePoints[this.measurePoints.length - 1];
        const km = SeismicAPI.haversineKm(p1[1], p1[0], p2[1], p2[0]);
        UI.showToast(`Ölçülen Mesafe: ${km.toFixed(1)} km`);
        this.map.getSource('measure').setData({
          type: 'FeatureCollection',
          features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: this.measurePoints } }]
        });
      } else {
        UI.showToast('İkinci noktayı seçin...');
      }
    } else if (this.howOftenMode) {
      UI.calculateHowOften(lat, lng);
    }
  },

  clearTools() {
    this.measurePoints = [];
    this.measureMode = false;
    this.coordMode = false;
    if (this.map.getSource('measure')) {
      this.map.getSource('measure').setData({ type: 'FeatureCollection', features: [] });
    }
    document.querySelectorAll('.tb-icon-btn').forEach(b => {
      if (b.id !== 'btnFollowLatest') b.classList.remove('active');
    });
    UI.showToast('Ölçümler temizlendi');
  },

  updateCompass() {
    const pitch = Math.round(this.map.getPitch());
    const zoom = Math.round(this.map.getZoom());
    const bearing = this.map.getBearing();
    document.getElementById('compassMeta').textContent = `P ${pitch}° · Z${zoom}`;
    document.getElementById('compassNeedle').style.transform = `rotate(${-bearing}deg)`;
  }
};
