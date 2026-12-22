// UI Controller

const UI = {
  allEarthquakes: [],
  filteredEarthquakes: [],
  howOftenRadius: 50,
  replayTimer: null,

  init() {
    this.bindAccordions();
    this.bindPanelToggles();
    this.bindModals();
    this.bindTheme();
    this.bindLegend();
  },

  bindAccordions() {
    document.querySelectorAll('.accordion-header').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.toggle('open');
      });
    });
  },

  bindPanelToggles() {
    const left = document.getElementById('leftPanel');
    const leftBtn = document.getElementById('btnToggleLeft');
    leftBtn.addEventListener('click', () => {
      left.classList.toggle('collapsed');
      leftBtn.classList.toggle('shifted');
      leftBtn.querySelector('i').className = left.classList.contains('collapsed') ? 'las la-angle-right' : 'las la-angle-left';
    });

    const right = document.getElementById('rightPanel');
    const rightBtn = document.getElementById('btnToggleRight');
    rightBtn.addEventListener('click', () => {
      right.classList.toggle('collapsed');
      rightBtn.classList.toggle('shifted');
      rightBtn.querySelector('i').className = right.classList.contains('collapsed') ? 'las la-angle-left' : 'las la-angle-right';
    });

    document.getElementById('btnCloseEarlyWarning')?.addEventListener('click', () => {
      document.getElementById('earlyWarningCard').style.display = 'none';
    });
  },

  bindTheme() {
    const btn = document.getElementById('btnThemeToggle');
    btn.addEventListener('click', () => {
      const html = document.documentElement;
      const isDark = html.getAttribute('data-theme') === 'dark';
      const next = isDark ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      btn.querySelector('i').className = next === 'dark' ? 'las la-sun' : 'las la-moon';
      MapController.setStyle(next);
    });
  },

  bindLegend() {
    document.getElementById('btnLegendToggle').addEventListener('click', () => {
      document.getElementById('legendPanel').classList.toggle('open');
    });
  },

  bindModals() {
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).style.display = 'none';
      });
    });

    document.getElementById('btnFeltReport').addEventListener('click', () => {
      document.getElementById('feltModal').style.display = 'flex';
    });

    document.querySelectorAll('.int-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.int-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    document.getElementById('btnSubmitFelt').addEventListener('click', () => {
      document.getElementById('feltModal').style.display = 'none';
      this.showToast('Sarsıntı bildiriminiz kaydedildi. Teşekkürler!');
    });

    document.getElementById('btnCompare').addEventListener('click', () => {
      this.populateCompareModal();
      document.getElementById('compareModal').style.display = 'flex';
    });

    document.getElementById('btnAudioAlert')?.addEventListener('click', (e) => {
      e.currentTarget.classList.toggle('active');
      const on = e.currentTarget.classList.contains('active');
      if (on) this.playAlertTone();
      this.showToast(on ? 'Sesli uyarı (M4.0+) aktif edildi' : 'Sesli uyarı kapatıldı');
    });
  },

  playAlertTone() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (_) {}
  },

  renderList(list) {
    const container = document.getElementById('eqList');
    document.getElementById('filteredCountText').textContent = `${list.length} deprem listeleniyor`;

    if (!list.length) {
      container.innerHTML = '<div class="loading-state">Filtrelere uygun deprem bulunamadı.</div>';
      return;
    }

    container.innerHTML = list.slice(0, 150).map(eq => {
      const magClass = eq.magnitude >= 4 ? 'mag-high' : eq.magnitude >= 2.5 ? 'mag-med' : 'mag-low';
      return `
        <div class="eq-item" onclick="UI.focusEarthquake('${eq.id}')">
          <div class="eq-mag-badge ${magClass} mono">${eq.magnitude.toFixed(1)}</div>
          <div class="eq-info">
            <div class="eq-loc" title="${eq.location}">${eq.location}</div>
            <div class="eq-meta">
              <span>${SeismicAPI.relativeTime(eq.time)}</span>
              <span>↓${eq.depth} km</span>
              <span class="eq-src-tag">${eq.source}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  updateStats(list) {
    const total = list.length;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCount = list.filter(e => e.time >= todayStart.getTime()).length;
    const maxMag = total ? Math.max(...list.map(e => e.magnitude)).toFixed(1) : '0.0';
    const avgMag = total ? (list.reduce((s, e) => s + e.magnitude, 0) / total).toFixed(1) : '0.0';

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statToday').textContent = todayCount;
    document.getElementById('statAvg').textContent = avgMag;
    document.getElementById('statMax').textContent = maxMag;

    document.getElementById('statTotalInline').textContent = total;
    document.getElementById('statTodayInline').textContent = todayCount;
    document.getElementById('statMaxInline').textContent = maxMag;
    document.getElementById('act7dCount').textContent = total;
    document.getElementById('lastUpdateText').textContent = `Canlı • ${new Date().toLocaleTimeString('tr-TR')}`;
  },

  focusEarthquake(id) {
    const eq = this.allEarthquakes.find(e => e.id === id);
    if (!eq) return;
    MapController.flyTo(eq.lat, eq.lng, 8.5);
    MapController.showPopup({ ...eq, sourcesStr: eq.sources.join(', ') }, [eq.lng, eq.lat]);
  },

  openDetail(id) {
    const eq = this.allEarthquakes.find(e => e.id === id);
    if (!eq) return;
    document.getElementById('detailTitle').textContent = `${eq.location} — M${eq.magnitude}`;
    const energyJoules = Math.pow(10, 4.8 + 1.5 * eq.magnitude);
    const hiroshima = (energyJoules / 6.3e13).toFixed(4);
    const tntTons = (energyJoules / 4.184e9).toFixed(1);
    const feltRadiusKm = Math.round(Math.pow(10, 0.45 * eq.magnitude) * 4);
    const maxMMI = Math.min(12, Math.max(1, Math.round(1.5 * eq.magnitude - 1.2 * Math.log10(Math.max(1, eq.depth)))));

    const toDMS = (deg, pos, neg) => {
      const dir = deg >= 0 ? pos : neg;
      const abs = Math.abs(deg);
      const d = Math.floor(abs);
      const m = Math.floor((abs - d) * 60);
      const s = (((abs - d) * 60 - m) * 60).toFixed(1);
      return `${d}°${m}'${s}"${dir}`;
    };

    const cities = [
      { name: 'İstanbul', lat: 41.0082, lng: 28.9784 },
      { name: 'Ankara', lat: 39.9334, lng: 32.8597 },
      { name: 'İzmir', lat: 38.4237, lng: 27.1428 },
      { name: 'Bursa', lat: 40.1885, lng: 29.0610 },
      { name: 'Antalya', lat: 36.8969, lng: 30.7133 },
      { name: 'Adana', lat: 37.0000, lng: 35.3213 },
      { name: 'Van', lat: 38.4891, lng: 43.4089 }
    ].map(c => {
      const km = SeismicAPI.haversineKm(eq.lat, eq.lng, c.lat, c.lng);
      return { ...c, km: Math.round(km), pSec: (km / 6.0).toFixed(1), sSec: (km / 3.5).toFixed(1) };
    }).sort((a, b) => a.km - b.km).slice(0, 4);

    const mmiColors = ['#10b981','#22c55e','#84cc16','#eab308','#f59e0b','#f97316','#ef4444','#dc2626','#b91c1c','#991b1b'];
    const mmiBars = mmiColors.map((c, idx) => `<div class="mmi-step ${idx < maxMMI ? 'active' : ''}" style="background:${c}"></div>`).join('');

    document.getElementById('detailBody').innerHTML = `
      <aside class="detail-toc">
        <button class="toc-link active" onclick="UI.scrollToDetailSection('sec-overview', this)">Genel Bakış</button>
        <button class="toc-link" onclick="UI.scrollToDetailSection('sec-loc', this)">01 · Konum &amp; Harita</button>
        <button class="toc-link" onclick="UI.scrollToDetailSection('sec-energy', this)">02 · Sismik Enerji</button>
        <button class="toc-link" onclick="UI.scrollToDetailSection('sec-ps', this)">03 · P/S Dalgası &amp; Şehirler</button>
        <button class="toc-link" onclick="document.getElementById('detailModal').style.display='none'">← Haritaya Dön</button>
      </aside>
      <div class="detail-main">
        <div id="sec-overview" class="stats-grid">
          <div class="stat-card"><div class="stat-val mono">${eq.magnitude} ${eq.magType}</div><div class="stat-lbl">Büyüklük</div></div>
          <div class="stat-card"><div class="stat-val mono">${eq.depth} km</div><div class="stat-lbl">Derinlik</div></div>
          <div class="stat-card"><div class="stat-val mono">${eq.sismikId}</div><div class="stat-lbl">Sismik ID</div></div>
          <div class="stat-card"><div class="stat-val mono">MMI ${maxMMI}</div><div class="stat-lbl">Max Şiddet</div></div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-secondary)">Tahmini Şiddet Skalası (MMI ${maxMMI}/10)</div>
          <div class="mmi-bar">${mmiBars}</div>
        </div>

        <div id="sec-loc" class="detail-section">
          <div class="detail-sec-title">01 · Konum &amp; Koordinatlar</div>
          <div class="detail-kv-grid">
            <div class="detail-kv"><span>Ondalık (WGS84)</span><strong class="mono">${eq.lat.toFixed(4)}°K, ${eq.lng.toFixed(4)}°D</strong></div>
            <div class="detail-kv"><span>DMS Formatı</span><strong class="mono">${toDMS(eq.lat, 'K', 'G')} ${toDMS(eq.lng, 'D', 'B')}</strong></div>
            <div class="detail-kv"><span>Tarih / Saat</span><strong>${new Date(eq.time).toLocaleString('tr-TR')}</strong></div>
            <div class="detail-kv"><span>Tahmini Hissedilme</span><strong>~${feltRadiusKm} km yarıçap</strong></div>
          </div>
        </div>

        <div id="sec-energy" class="detail-section">
          <div class="detail-sec-title">02 · Sismik Enerji &amp; Kaynaklar</div>
          <div class="detail-kv-grid">
            <div class="detail-kv"><span>Açığa Çıkan Enerji</span><strong class="mono">${energyJoules.toExponential(2)} J</strong></div>
            <div class="detail-kv"><span>TNT Eşdeğeri</span><strong class="mono">${Number(tntTons).toLocaleString('tr-TR')} Ton</strong></div>
            <div class="detail-kv"><span>Hiroşima Eşdeğeri</span><strong class="mono">${hiroshima}x</strong></div>
            <div class="detail-kv"><span>Ağ &amp; Kaynaklar</span><strong>${eq.sources.join(', ')}</strong></div>
          </div>
        </div>

        <div id="sec-ps" class="detail-section">
          <div class="detail-sec-title">03 · P/S Dalgası Varış Süresi &amp; Yakın Şehirler</div>
          <div class="detail-kv-grid">
            ${cities.map(c => `<div class="detail-kv"><span>${c.name} (${c.km} km)</span><strong class="mono">P: ${c.pSec}s · S: ${c.sSec}s</strong></div>`).join('')}
          </div>
        </div>
      </div>
    `;
    document.getElementById('detailModal').style.display = 'flex';
  },

  scrollToDetailSection(secId, btn) {
    document.querySelectorAll('.detail-toc .toc-link').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const target = document.getElementById(secId);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  openInfoTab(tab) {
    const titles = {
      istatistik: 'Sismik İstatistikler',
      sensor: 'Sismik Telefon Sensör Ağı',
      uyarilar: 'Canlı Deprem Uyarıları',
      ozellikler: 'FATİH KARAMIK Sistem Özellikleri',
      yenilikler: 'Son Yenilikler',
      uygulama: 'Mobil Uygulama',
      api: 'Açık Sismik API',
      rss: 'RSS Akışı',
      kaynaklar: 'Veri Kaynakları',
      gizlilik: 'Gizlilik Politikası'
    };
    const contents = {
      istatistik: `<p>Toplam <strong>${this.filteredEarthquakes.length}</strong> deprem analiz ediliyor. En yüksek büyüklük: <strong>M${Math.max(0, ...this.filteredEarthquakes.map(e => e.magnitude)).toFixed(1)}</strong>.</p>`,
      sensor: `<p><strong>12.480</strong> aktif mobil sensör ile anlık P-dalgası erken uyarı ağı.</p>`,
      uyarilar: `<p>M4.0 ve üzeri depremlerde tarayıcı üzerinden anlık bildirim alabilirsiniz.</p>`,
      ozellikler: `<p>Kandilli, AFAD, EMSC ve USGS verilerini tek haritada birleştiren gerçek zamanlı sismik izleme platformu.</p>`,
      yenilikler: `<p>v2.0: Esri harita katmanları, Kandilli canlı akışı, Zaman Oynatıcı ve detaylı enerji analizi eklendi.</p>`,
      uygulama: `<p>Mobil PWA desteği ile ana ekranınıza ekleyerek uygulama gibi kullanabilirsiniz.</p>`,
      api: `<p>Veriler EMSC FDSNWS, USGS GeoJSON ve Kandilli canlı JSON uç noktalarından 30 saniyede bir çekilir.</p>`,
      rss: `<p>Canlı sismik akış JSON/GeoJSON formatında işlenmektedir.</p>`,
      kaynaklar: `<p>Kandilli Rasathanesi (KOERI), AFAD, EMSC, USGS, GFZ.</p>`,
      gizlilik: `<p>Konum verileriniz yalnızca tarayıcınızda mesafe ve şiddet tahmini için kullanılır, sunucuya kaydedilmez.</p>`
    };
    document.getElementById('detailTitle').textContent = titles[tab] || 'Bilgi';
    document.getElementById('detailBody').innerHTML = `<div style="font-size:13px;line-height:1.7;color:var(--text-secondary);">${contents[tab] || ''}</div>`;
    document.getElementById('detailModal').style.display = 'flex';
  },

  populateCompareModal() {
    const s1 = document.getElementById('compareSelect1');
    const s2 = document.getElementById('compareSelect2');
    const opts = this.filteredEarthquakes.slice(0, 40).map(e =>
      `<option value="${e.id}">M${e.magnitude} — ${e.location}</option>`
    ).join('');
    s1.innerHTML = opts;
    s2.innerHTML = opts;
    if (this.filteredEarthquakes.length > 1) s2.selectedIndex = 1;

    const renderBox = (id, boxId) => {
      const eq = this.allEarthquakes.find(e => e.id === id);
      if (!eq) return;
      document.getElementById(boxId).innerHTML = `
        <div><strong>Büyüklük:</strong> M${eq.magnitude} (${eq.magType})</div>
        <div><strong>Derinlik:</strong> ${eq.depth} km</div>
        <div><strong>Tarih:</strong> ${new Date(eq.time).toLocaleString('tr-TR')}</div>
        <div><strong>Kaynak:</strong> ${eq.source}</div>
      `;
    };

    s1.onchange = () => renderBox(s1.value, 'compareBox1');
    s2.onchange = () => renderBox(s2.value, 'compareBox2');
    renderBox(s1.value, 'compareBox1');
    renderBox(s2.value, 'compareBox2');
  },

  calculateHowOften(lat, lng) {
    document.getElementById('hoCoordsText').textContent = `${lat.toFixed(3)}°K, ${lng.toFixed(3)}°D (${this.howOftenRadius} km)`;
    const nearby = this.allEarthquakes.filter(e => SeismicAPI.haversineKm(lat, lng, e.lat, e.lng) <= this.howOftenRadius);
    document.getElementById('hoCountVal').textContent = nearby.length;
    document.getElementById('hoMaxVal').textContent = nearby.length ? `M${Math.max(...nearby.map(e => e.magnitude)).toFixed(1)}` : '-';
  },

  showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2800);
  }
};
