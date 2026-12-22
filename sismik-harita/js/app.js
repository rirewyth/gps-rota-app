// Main Application Controller

const App = {
  filters: {
    rangeDays: 7,
    magMin: 0,
    magMax: 9,
    depthMin: 0,
    depthMax: 300,
    sources: ['Kandilli', 'AFAD', 'USGS', 'EMSC', 'GFZ'],
    geoScope: 'region',
    search: '',
    sort: 'time'
  },

  async init() {
    UI.init();
    MapController.init(async () => {
      await this.loadData();
      setInterval(() => this.loadData(), 30000);
    });
    this.bindControls();
  },

  async loadData() {
    const data = await SeismicAPI.fetchEarthquakes(this.filters.rangeDays);
    UI.allEarthquakes = data;
    this.applyFilters();
  },

  applyFilters() {
    const now = Date.now();
    const cutoff = now - this.filters.rangeDays * 86400000;
    const q = this.filters.search.trim().toLowerCase();

    let list = UI.allEarthquakes.filter(eq => {
      if (eq.time < cutoff) return false;
      if (eq.magnitude < this.filters.magMin || eq.magnitude > this.filters.magMax) return false;
      if (eq.depth < this.filters.depthMin || eq.depth > this.filters.depthMax) return false;
      if (this.filters.geoScope === 'region' && !eq.isTurkeyRegion) return false;
      if (this.filters.geoScope === 'world' && eq.magnitude < 4.0) return false;
      if (!eq.sources.some(s => this.filters.sources.includes(s))) return false;
      if (q && !eq.location.toLowerCase().includes(q)) return false;
      return true;
    });

    if (this.filters.sort === 'mag') list.sort((a, b) => b.magnitude - a.magnitude);
    else if (this.filters.sort === 'depth') list.sort((a, b) => a.depth - b.depth);
    else list.sort((a, b) => b.time - a.time);

    UI.filteredEarthquakes = list;
    UI.renderList(list);
    UI.updateStats(list);
    MapController.updateEarthquakes(list);
  },

  bindControls() {
    // Time range pills
    document.querySelectorAll('#timeRangePills .pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#timeRangePills .pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mapDays = { today: 1, yesterday: 2, '3d': 3, '7d': 7, '30d': 30 };
        this.filters.rangeDays = mapDays[btn.dataset.range] || 7;
        this.loadData();
      });
    });

    // Magnitude sliders
    const magMin = document.getElementById('magMin');
    const magMax = document.getElementById('magMax');
    const updateMag = () => {
      this.filters.magMin = Math.min(Number(magMin.value), Number(magMax.value));
      this.filters.magMax = Math.max(Number(magMin.value), Number(magMax.value));
      document.getElementById('magRangeVal').textContent = `${this.filters.magMin.toFixed(1)} – ${this.filters.magMax >= 9 ? '9.0+' : this.filters.magMax.toFixed(1)}`;
      this.applyFilters();
    };
    magMin.addEventListener('input', updateMag);
    magMax.addEventListener('input', updateMag);

    // Depth sliders
    const depthMin = document.getElementById('depthMin');
    const depthMax = document.getElementById('depthMax');
    const updateDepth = () => {
      this.filters.depthMin = Math.min(Number(depthMin.value), Number(depthMax.value));
      this.filters.depthMax = Math.max(Number(depthMin.value), Number(depthMax.value));
      document.getElementById('depthRangeVal').textContent = `${this.filters.depthMin} km – ${this.filters.depthMax >= 300 ? 'Tümü' : this.filters.depthMax + ' km'}`;
      this.applyFilters();
    };
    depthMin.addEventListener('input', updateDepth);
    depthMax.addEventListener('input', updateDepth);

    // Source pills
    document.querySelectorAll('#sourcePills .src-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        this.filters.sources = Array.from(document.querySelectorAll('#sourcePills .src-pill.active')).map(b => b.dataset.src);
        this.applyFilters();
      });
    });

    // Geo scope
    document.querySelectorAll('input[name="geoScope"]').forEach(r => {
      r.addEventListener('change', () => {
        this.filters.geoScope = r.value;
        if (r.value === 'world') MapController.map.flyTo({ center: [20, 20], zoom: 1.8 });
        else MapController.map.flyTo({ center: [35, 38.9], zoom: 5.3 });
        this.applyFilters();
      });
    });

    // Search (debounced for performance)
    const searchInput = document.getElementById('locationSearch');
    let searchTimer;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        this.filters.search = searchInput.value;
        this.applyFilters();
      }, 180);
    });

    // Sort
    document.getElementById('sortSelect').addEventListener('change', (e) => {
      this.filters.sort = e.target.value;
      this.applyFilters();
    });

    // Map styles
    document.querySelectorAll('#mapStyleGrid .style-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('#mapStyleGrid .style-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        MapController.setStyle(card.dataset.style);
      });
    });

    // Layers
    document.getElementById('layerFaults').addEventListener('change', e => MapController.toggleLayer('faults-layer', e.target.checked));
    document.getElementById('layerHeatmap').addEventListener('change', e => MapController.toggleLayer('eq-heatmap', e.target.checked));

    // Historical presets
    document.querySelectorAll('.hist-item').forEach(btn => {
      btn.addEventListener('click', () => {
        MapController.flyTo(Number(btn.dataset.lat), Number(btn.dataset.lng), Number(btn.dataset.zoom));
        UI.showToast(btn.dataset.title);
      });
    });

    // Toolbar tools
    document.getElementById('btnMeasure').addEventListener('click', (e) => {
      MapController.measureMode = !MapController.measureMode;
      e.currentTarget.classList.toggle('active', MapController.measureMode);
      if (MapController.measureMode) UI.showToast('Mesafe ölçmek için haritada iki noktaya tıklayın');
    });

    document.getElementById('btnCoordRead').addEventListener('click', (e) => {
      MapController.coordMode = !MapController.coordMode;
      e.currentTarget.classList.toggle('active', MapController.coordMode);
      if (MapController.coordMode) UI.showToast('Koordinat okumak için haritaya tıklayın');
    });

    document.getElementById('btnClearTools').addEventListener('click', () => MapController.clearTools());

    document.getElementById('btnHowOften').addEventListener('click', () => {
      MapController.howOftenMode = true;
      document.getElementById('rightListView').classList.remove('active');
      document.getElementById('rightHowOftenView').classList.add('active');
      UI.showToast('Haritada bir noktaya tıklayın');
    });

    document.getElementById('btnCloseHowOften').addEventListener('click', () => {
      MapController.howOftenMode = false;
      document.getElementById('rightHowOftenView').classList.remove('active');
      document.getElementById('rightListView').classList.add('active');
    });

    document.querySelectorAll('#hoRadiusPills .pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#hoRadiusPills .pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        UI.howOftenRadius = Number(btn.dataset.radius);
      });
    });

    document.getElementById('btnLocateMe').addEventListener('click', () => {
      navigator.geolocation?.getCurrentPosition(pos => {
        MapController.flyTo(pos.coords.latitude, pos.coords.longitude, 9);
      }, () => UI.showToast('Konum izni alınamadı'));
    });

    document.getElementById('compassWidget').addEventListener('click', () => {
      MapController.map.easeTo({ bearing: 0, pitch: 0 });
    });

    document.getElementById('btnNotify').addEventListener('click', () => {
      UI.showToast('Canlı bildirimler tarayıcı için aktif edildi');
    });

    document.getElementById('btnResetFilters').addEventListener('click', () => {
      location.reload();
    });

    // Time Replay Player
    const replayBar = document.getElementById('replayBar');
    const replaySlider = document.getElementById('replaySlider');
    const replayTimeLabel = document.getElementById('replayTimeLabel');
    let replayIdx = 0;
    let replaySpeed = 1;

    document.getElementById('btnReplay').addEventListener('click', () => {
      replayBar.style.display = replayBar.style.display === 'none' ? 'flex' : 'none';
    });

    document.getElementById('btnCloseReplay').addEventListener('click', () => {
      clearInterval(UI.replayTimer);
      UI.replayTimer = null;
      replayBar.style.display = 'none';
      MapController.updateEarthquakes(UI.filteredEarthquakes);
    });

    document.querySelectorAll('.speed-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        replaySpeed = Number(btn.dataset.speed);
      });
    });

    document.getElementById('btnReplayPlay').addEventListener('click', (e) => {
      const icon = e.currentTarget.querySelector('i');
      if (UI.replayTimer) {
        clearInterval(UI.replayTimer);
        UI.replayTimer = null;
        icon.className = 'las la-play';
        return;
      }
      const chronological = [...UI.filteredEarthquakes].sort((a, b) => a.time - b.time);
      if (!chronological.length) return;
      icon.className = 'las la-pause';
      UI.replayTimer = setInterval(() => {
        replayIdx = (replayIdx + replaySpeed) % chronological.length;
        const pct = Math.round((replayIdx / chronological.length) * 100);
        replaySlider.value = pct;
        const slice = chronological.slice(0, replayIdx + 1);
        MapController.updateEarthquakes(slice);
        replayTimeLabel.textContent = new Date(chronological[replayIdx].time).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      }, 120);
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
