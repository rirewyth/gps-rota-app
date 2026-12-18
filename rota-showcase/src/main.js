import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import QRCode from "qrcode";
import { soundEngine } from "./sound.js";
import { initTerrain3D } from "./terrain3d.js";
import { initTrailSimulator } from "./trailSim.js";
import { downloadEmergencyCardPNG } from "./emergencyCard.js";

gsap.registerPlugin(ScrollTrigger);

const FRAME_COUNT = 178;
const INITIAL_GATE = 24;

const canvas = document.getElementById("sequence-canvas");
const ctx = canvas.getContext("2d");
const fxCanvas = document.getElementById("hero-fx-canvas");
const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;

const preloader = document.getElementById("preloader");
const preloaderBar = document.getElementById("preloader-bar");
const preloaderPct = document.getElementById("preloader-pct");
const preloaderStatus = document.getElementById("preloader-status");

const header = document.getElementById("site-header");
const heroHud = document.getElementById("hero-hud");
const scrollCue = document.getElementById("scroll-cue");
const hudStage = document.getElementById("hud-stage");
const hudCoord = document.getElementById("hud-coord");
const hudAlt = document.getElementById("hud-alt");

const frames = new Array(FRAME_COUNT);
const seqState = { frame: 0, progress: 0 };
let loadedCount = 0;
let uiUnlocked = false;

// Atmospheric rain/mist particles over hero canvas
const particles = Array.from({ length: 64 }, () => ({
  x: Math.random(),
  y: Math.random(),
  len: 12 + Math.random() * 20,
  speed: 0.012 + Math.random() * 0.018,
  alpha: 0.15 + Math.random() * 0.35
}));

function framePath(index) {
  const num = String(index + 1).padStart(3, "0");
  return `/sequence/frame_${num}.webp`;
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (fxCanvas && fxCtx) {
    fxCanvas.width = Math.floor(w * dpr);
    fxCanvas.height = Math.floor(h * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  renderFrame(seqState.frame);
}

function getReadyFrame(idx) {
  const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, idx));
  const img = frames[clamped];
  if (img && img.complete && img.naturalWidth > 0) return img;
  for (let offset = 1; offset < FRAME_COUNT; offset++) {
    const prev = frames[clamped - offset];
    if (prev && prev.complete && prev.naturalWidth > 0) return prev;
  }
  return null;
}

function drawCoverImage(img, alpha = 1) {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  const iw = img.naturalWidth || 1280;
  const ih = img.naturalHeight || 720;

  const scale = Math.max(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (cw - dw) * 0.5;
  const dy = (ch - dh) * 0.5;

  ctx.globalAlpha = alpha;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function renderFrame(exactFrame) {
  const baseIdx = Math.floor(exactFrame);
  const nextIdx = Math.min(FRAME_COUNT - 1, baseIdx + 1);
  const frac = Math.max(0, Math.min(1, exactFrame - baseIdx));

  const imgA = getReadyFrame(baseIdx);
  const imgB = getReadyFrame(nextIdx);
  if (!imgA) return;

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  drawCoverImage(imgA, 1);
  if (imgB && imgB !== imgA && frac > 0.02) {
    drawCoverImage(imgB, frac);
  }
  ctx.globalAlpha = 1;
}

// Atmospheric rain/mist + lightning flash over hero canvas
let lightningAlpha = 0;
function runHeroParticles() {
  if (!fxCtx) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  fxCtx.clearRect(0, 0, w, h);

  // Rain intensity peaks during Storm/Flood (0.25..0.78), fades completely to 0 in Studio (0.85+)
  const p = seqState.progress;
  const intensity = p < 0.2 ? 0.35 : p < 0.78 ? 1.0 : Math.max(0, 1 - (p - 0.78) / 0.1);

  if (intensity > 0.02 && window.scrollY < window.innerHeight * 4) {
    // Occasional distant storm lightning flash during scene 2-3
    if (p > 0.26 && p < 0.72 && Math.random() < 0.008) {
      lightningAlpha = 0.22;
    }
    if (lightningAlpha > 0.005) {
      fxCtx.fillStyle = `rgba(215, 232, 255, ${lightningAlpha})`;
      fxCtx.fillRect(0, 0, w, h);
      lightningAlpha *= 0.84;
    }

    fxCtx.strokeStyle = `rgba(240, 239, 233, ${0.24 * intensity})`;
    fxCtx.lineWidth = 1;
    for (const pt of particles) {
      pt.y += pt.speed * (0.65 + intensity);
      pt.x -= pt.speed * 0.18;
      if (pt.y > 1.05) { pt.y = -0.05; pt.x = Math.random(); }
      if (pt.x < -0.05) pt.x = 1.05;
      const px = pt.x * w;
      const py = pt.y * h;
      fxCtx.beginPath();
      fxCtx.moveTo(px, py);
      fxCtx.lineTo(px - 3.5, py + pt.len);
      fxCtx.stroke();
    }
  }
  requestAnimationFrame(runHeroParticles);
}

function unlockExperience() {
  if (uiUnlocked) return;
  uiUnlocked = true;
  preloaderStatus.textContent = "SİSTEM HAZIR";
  preloaderBar.style.width = "100%";
  preloaderPct.textContent = "100%";
  resizeCanvas();

  setTimeout(() => {
    preloader.classList.add("is-done");
    initScrollExperience();
    requestAnimationFrame(runHeroParticles);
  }, 240);
}

function preloadFrames() {
  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(i);
    img.onload = () => {
      loadedCount++;
      if (!uiUnlocked) {
        const pct = Math.min(100, Math.round((loadedCount / INITIAL_GATE) * 100));
        preloaderBar.style.width = `${pct}%`;
        preloaderPct.textContent = `${pct}%`;
        if (loadedCount >= INITIAL_GATE) unlockExperience();
      }
      if (Math.abs(i - seqState.frame) <= 1) renderFrame(seqState.frame);
    };
    img.onerror = () => {
      loadedCount++;
      if (!uiUnlocked && loadedCount >= INITIAL_GATE) unlockExperience();
    };
    frames[i] = img;
  }
  setTimeout(unlockExperience, 3500);
}

function updateHudByProgress(p) {
  seqState.progress = p;
  if (p < 0.28) {
    hudStage.textContent = "SAHNE 01 / ZİRVE MONOLİTİ";
    hudCoord.textContent = "40.9175° N  41.1583° E";
    hudAlt.textContent = "İRTİFA 3.420 M";
  } else if (p < 0.56) {
    hudStage.textContent = "SAHNE 02 / FIRTINA & SEL RİSKİ";
    hudCoord.textContent = "40.8920° N  41.1240° E";
    hudAlt.textContent = "ŞEBEKE ZAYIF";
  } else if (p < 0.82) {
    hudStage.textContent = "SAHNE 03 / ARAZİDE SOS SİNYALİ";
    hudCoord.textContent = "40.8614° N  41.0985° E";
    hudAlt.textContent = "OFFLINE GPS AKTİF";
  } else {
    hudStage.textContent = "SAHNE 04 / ROTA+ SOS ÜNİTESİ";
    hudCoord.textContent = "40.8401° N  41.0710° E";
    hudAlt.textContent = "HAZIR";
  }

  const hudOpacity = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.14) : 1;
  heroHud.style.opacity = String(hudOpacity);
  scrollCue.style.opacity = String(Math.max(0, 1 - p * 6));
}

function initScrollExperience() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const lenis = new Lenis({
    lerp: prefersReduced ? 1 : 0.085,
    smoothWheel: !prefersReduced
  });

  lenis.on("scroll", (e) => {
    ScrollTrigger.update();
    soundEngine.setScrollVelocity(e.velocity || 0);
  });
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  let journeyTrigger = null;

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        soundEngine.playClick();
        const progressAttr = anchor.dataset.journeyProgress;
        if (progressAttr !== undefined && journeyTrigger) {
          const p = parseFloat(progressAttr);
          const y = journeyTrigger.start + (journeyTrigger.end - journeyTrigger.start) * p;
          lenis.scrollTo(y, { duration: 1.25 });
        } else {
          lenis.scrollTo(targetEl, { duration: 1.1 });
        }
      }
    });
  });

  // 1. ACT 1: Scroll-Scrubbed Canvas Sequence
  gsap.to(seqState, {
    frame: FRAME_COUNT - 1,
    ease: "none",
    scrollTrigger: {
      trigger: "#hero-sequence",
      start: "top top",
      end: "+=3000",
      pin: true,
      scrub: 0.35,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        renderFrame(seqState.frame);
        updateHudByProgress(self.progress);
      }
    }
  });

  ScrollTrigger.create({
    trigger: "#studio-reveal",
    start: "top 100px",
    onEnter: () => header.classList.add("is-light"),
    onLeaveBack: () => header.classList.remove("is-light")
  });

  // 2. ACT 2: Studio Reveal
  gsap.from("#studio-headline span", {
    y: 55,
    opacity: 0,
    duration: 0.85,
    stagger: 0.12,
    ease: "power3.out",
    scrollTrigger: { trigger: "#studio-reveal", start: "top 72%", once: true }
  });

  gsap.from("#studio-vehicle-wrap", {
    y: 36,
    opacity: 0,
    duration: 0.95,
    ease: "power3.out",
    scrollTrigger: { trigger: "#studio-vehicle-wrap", start: "top 86%", once: true }
  });

  // 3. ACT 3: 5-Panel Editorial Diagonal Choreography
  const roadKm = document.getElementById("road-km");
  const roadElev = document.getElementById("road-elev");
  const roadProgress = document.getElementById("road-progress");
  const roadDashes = document.getElementById("road-dashes");
  const travelingVehicle = document.getElementById("traveling-vehicle");
  const elevProgressPath = document.getElementById("elevation-progress-path");
  const elevLen = elevProgressPath ? elevProgressPath.getTotalLength() : 0;

  if (elevProgressPath) {
    gsap.set(elevProgressPath, { strokeDasharray: elevLen, strokeDashoffset: elevLen });
  }

  const statsAnimated = { done: false };
  function triggerStatsCount() {
    if (statsAnimated.done) return;
    statsAnimated.done = true;
    document.querySelectorAll(".stat-val").forEach((el) => {
      const target = Number(el.dataset.target || 0);
      const suffix = el.dataset.suffix ?? "";
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 1.1,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = `${Math.round(obj.val)}${suffix}`;
        }
      });
    });
  }

  const journeyTl = gsap.timeline({
    scrollTrigger: {
      trigger: "#journey-track",
      start: "top top",
      end: "+=5200",
      pin: true,
      scrub: 0.65,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = self.progress;
        const elev = Math.round(1840 + p * 1580);
        const pct = Math.round(p * 100);
        const activeIdx = p < 0.17 ? 0 : p < 0.40 ? 1 : p < 0.63 ? 2 : p < 0.86 ? 3 : 4;
        const scenarios = [
          "SENARYO: DOĞADA KAYBOLMA",
          "SENARYO: DEPREM & SİSTEM AKIŞI",
          "SENARYO: 3D SAHA TAHLİYE PLANI",
          "SENARYO: SEL, FIRTINA & EKİP",
          "SENARYO: ARKA PLAN SOS"
        ];
        roadKm.textContent = scenarios[activeIdx];
        roadElev.textContent = `RAKIM: ${elev.toLocaleString("tr-TR")} M`;
        roadProgress.textContent = `İLERLEME: ${pct}%`;

        document.querySelectorAll(".rail-node").forEach((n, idx) => {
          n.classList.toggle("active", idx === activeIdx);
        });

        const maxTravel = Math.max(120, window.innerWidth * 0.87);
        gsap.set(travelingVehicle, { x: p * maxTravel });
        gsap.set(roadDashes, { xPercent: -p * 55 });

        if (elevProgressPath) {
          elevProgressPath.style.strokeDashoffset = String(elevLen * (1 - p));
        }

        if (p > 0.62) {
          triggerStatsCount();
        }
      }
    }
  });

  journeyTl
    .to("#panel-1 .panel-shell", { opacity: 0, x: -48, duration: 0.14, ease: "power1.in" }, 0.18)
    .fromTo(
      "#section-overview",
      { clipPath: "polygon(125% 0%, 125% 0%, 103% 100%, 103% 100%)" },
      { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, -22% 100%)", duration: 0.22, ease: "power2.inOut" },
      0.19
    )
    .set("#section-overview", { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)" }, 0.41)
    .fromTo("#section-overview .panel-shell", { opacity: 0.15, x: 32 }, { opacity: 1, x: 0, duration: 0.14, ease: "power2.out" }, 0.28)

    .to("#section-overview .panel-shell", { opacity: 0, x: -48, duration: 0.14, ease: "power1.in" }, 0.64)
    .fromTo(
      "#section-siteplan",
      { clipPath: "polygon(125% 0%, 125% 0%, 103% 100%, 103% 100%)" },
      { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, -22% 100%)", duration: 0.22, ease: "power2.inOut" },
      0.65
    )
    .set("#section-siteplan", { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)" }, 0.87)
    .fromTo("#section-siteplan .panel-shell", { opacity: 0.15, x: 32 }, { opacity: 1, x: 0, duration: 0.14, ease: "power2.out" }, 0.74)

    .to("#section-siteplan .panel-shell", { opacity: 0, x: -48, duration: 0.14, ease: "power1.in" }, 1.10)
    .fromTo(
      "#section-scenarios",
      { clipPath: "polygon(125% 0%, 125% 0%, 103% 100%, 103% 100%)" },
      { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, -22% 100%)", duration: 0.22, ease: "power2.inOut" },
      1.11
    )
    .set("#section-scenarios", { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)" }, 1.33)
    .fromTo("#section-scenarios .panel-shell", { opacity: 0.15, x: 32 }, { opacity: 1, x: 0, duration: 0.14, ease: "power2.out" }, 1.20)

    .to("#section-scenarios .panel-shell", { opacity: 0, x: -48, duration: 0.14, ease: "power1.in" }, 1.58)
    .fromTo(
      "#section-sos",
      { clipPath: "polygon(125% 0%, 125% 0%, 103% 100%, 103% 100%)" },
      { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, -22% 100%)", duration: 0.22, ease: "power2.inOut" },
      1.59
    )
    .set("#section-sos", { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)" }, 1.81)
    .fromTo("#section-sos .panel-shell", { opacity: 0.15, x: 32 }, { opacity: 1, x: 0, duration: 0.14, ease: "power2.out" }, 1.68)
    .to({}, { duration: 0.18 }, 1.82);

  journeyTrigger = journeyTl.scrollTrigger;

  // 4. ACT 4: Closing CTA
  gsap.from(".closing-left > *", {
    y: 36,
    opacity: 0,
    duration: 0.8,
    stagger: 0.1,
    ease: "power3.out",
    scrollTrigger: { trigger: "#start-expedition", start: "top 75%", once: true }
  });
}

function initInteractiveDemos() {
  // Sound Toggle
  const soundToggle = document.getElementById("sound-toggle");
  const soundLabel = document.getElementById("sound-label");
  soundToggle?.addEventListener("click", () => {
    const on = soundEngine.toggle();
    soundToggle.classList.toggle("is-on", on);
    soundToggle.setAttribute("aria-pressed", String(on));
    if (soundLabel) soundLabel.textContent = on ? "SES: AÇIK" : "SES: KAPALI";
  });

  // Live Phone Screen Demo (#studio-reveal)
  const phoneTabs = document.querySelectorAll("[data-phone-tab]");
  const phonePanes = document.querySelectorAll(".pls-pane");
  phoneTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      soundEngine.playClick();
      const target = tab.dataset.phoneTab;
      phoneTabs.forEach((t) => t.classList.toggle("active", t === tab));
      phonePanes.forEach((p) => p.classList.toggle("active", p.id === `pls-pane-${target}`));
    });
  });

  const plsSosBtn = document.getElementById("pls-sos-btn");
  const plsSosSub = document.getElementById("pls-sos-sub");
  const plsSosReadout = document.getElementById("pls-sos-readout");
  let phoneSosActive = false;
  plsSosBtn?.addEventListener("click", () => {
    phoneSosActive = !phoneSosActive;
    plsSosBtn.classList.toggle("is-triggered", phoneSosActive);
    soundEngine.playRadarPing();
    if (phoneSosActive) {
      plsSosSub.textContent = "ACİL SOS AKTİF";
      plsSosReadout.textContent = "KONUM KİLİTLENDİ • KUYRUK HAZIR";
    } else {
      plsSosSub.textContent = "DOKUN & TEST ET";
      plsSosReadout.textContent = "40.9175° N • 41.1583° E";
    }
  });

  const plsBaroVal = document.getElementById("pls-baro-val");
  const plsBaroState = document.getElementById("pls-baro-state");
  const plsBaroTest = document.getElementById("pls-baro-test");
  let stormTested = false;
  plsBaroTest?.addEventListener("click", () => {
    stormTested = !stormTested;
    if (stormTested) {
      plsBaroVal.textContent = "982 hPa";
      plsBaroState.textContent = "ANİ DÜŞÜŞ • FIRTINA / SEL RİSKİ";
      plsBaroState.classList.add("is-storm");
      plsBaroTest.textContent = "Normale Sıfırla";
      soundEngine.playStormAlarm();
    } else {
      plsBaroVal.textContent = "1013 hPa";
      plsBaroState.textContent = "HAVA STABİL";
      plsBaroState.classList.remove("is-storm");
      plsBaroTest.textContent = "Basınç Düşüşü Testi";
      soundEngine.playClick();
    }
  });

  const plsMorseLamp = document.getElementById("pls-morse-lamp");
  const plsMorseBtn = document.getElementById("pls-morse-btn");
  const plsWhistleBtn = document.getElementById("pls-whistle-btn");
  let morseBusy = false;
  plsMorseBtn?.addEventListener("click", () => {
    if (morseBusy) return;
    morseBusy = true;
    soundEngine.playMorseSOS();
    plsMorseLamp.textContent = "... --- ...";
    const pattern = [100, 100, 100, 100, 100, 220, 260, 100, 260, 100, 260, 220, 100, 100, 100, 100, 100];
    let t = 0;
    pattern.forEach((dur, i) => {
      setTimeout(() => plsMorseLamp.classList.toggle("is-lit", i % 2 === 0), t);
      t += dur;
    });
    setTimeout(() => {
      plsMorseLamp.classList.remove("is-lit");
      plsMorseLamp.textContent = "MORS TAMAMLANDI";
      morseBusy = false;
    }, t + 100);
  });

  plsWhistleBtn?.addEventListener("click", () => {
    soundEngine.playWhistle();
    plsMorseLamp.textContent = "ENKAZ DÜDÜĞÜ AKTİF";
    plsMorseLamp.classList.add("is-lit");
    setTimeout(() => {
      plsMorseLamp.classList.remove("is-lit");
      plsMorseLamp.textContent = "MORS HAZIR";
    }, 550);
  });

  // Low Power (%4) Battery Toggle inside Live Phone
  const phoneScreen = document.getElementById("phone-live-screen");
  const batteryBtn = document.getElementById("pls-battery-btn");
  const plsSignal = document.getElementById("pls-signal");
  let lowPowerActive = false;
  batteryBtn?.addEventListener("click", () => {
    lowPowerActive = !lowPowerActive;
    soundEngine.playClick();
    phoneScreen?.classList.toggle("is-low-power", lowPowerActive);
    if (lowPowerActive) {
      batteryBtn.textContent = "%4 ULTRA GÜÇ";
      if (plsSignal) plsSignal.textContent = "15 DK ARALIK";
      if (plsSosReadout) plsSosReadout.textContent = "ULTRA GÜÇ AKTİF • ~18 SAAT";
    } else {
      batteryBtn.textContent = "PİL %84";
      if (plsSignal) plsSignal.textContent = "OFFLINE HAZIR";
      if (plsSosReadout) plsSosReadout.textContent = "40.9175° N • 41.1583° E";
    }
  });

  // AR Compass Viewfinder inside Live Phone
  const arViewport = document.getElementById("pls-ar-viewport");
  const arHorizon = document.getElementById("pls-ar-horizon");
  const arBearing = document.getElementById("pls-ar-bearing");
  arViewport?.addEventListener("pointermove", (e) => {
    const rect = arViewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    if (arHorizon) {
      arHorizon.style.transform = `translate(${-nx * 28}px, ${-ny * 18}px) rotate(${nx * -9}deg)`;
    }
    const deg = Math.round((312 + nx * 90 + 360) % 360);
    const dir = deg < 23 || deg >= 338 ? "K" : deg < 68 ? "KD" : deg < 113 ? "D" : deg < 293 ? "B" : "KB";
    const pitch = Math.round(-ny * 24);
    if (arBearing) {
      arBearing.textContent = `${String(deg).padStart(3, "0")}° ${dir} • EĞİM ${pitch >= 0 ? "+" : ""}${pitch}°`;
    }
  });

  // Panel 2: Offline Mode Simulator + Lost in Fog Trail Simulator
  const btnOnline = document.getElementById("btn-mode-online");
  const btnOffline = document.getElementById("btn-mode-offline");
  const btnTrail = document.getElementById("btn-mode-trail");
  const deviceFrame = document.getElementById("offline-device-frame");
  const bpStatsPane = document.getElementById("bp-mode-stats");
  const bpTrailPane = document.getElementById("bp-mode-trail");
  const signalBadge = document.getElementById("signal-badge");
  const deviceModeChip = document.getElementById("device-mode-chip");
  const netStateLabel = document.getElementById("net-state-label");
  const sqliteStateLabel = document.getElementById("sqlite-state-label");
  const vectorStateLabel = document.getElementById("vector-state-label");

  initTrailSimulator({
    canvas: document.getElementById("trail-sim-canvas"),
    fogBtn: document.getElementById("btn-trail-fog"),
    returnBtn: document.getElementById("btn-trail-return"),
    resetBtn: document.getElementById("btn-trail-reset"),
    statusEl: document.getElementById("trail-sim-status"),
    onPing: () => soundEngine.playRadarPing(),
    onClickSound: () => soundEngine.playClick()
  });

  function setPanel2Mode(mode) {
    soundEngine.playClick();
    btnOnline?.classList.toggle("active", mode === "online");
    btnOffline?.classList.toggle("active", mode === "offline");
    btnTrail?.classList.toggle("active", mode === "trail");
    deviceFrame?.classList.toggle("is-offline", mode !== "online");

    if (bpStatsPane) bpStatsPane.hidden = mode === "trail";
    if (bpTrailPane) bpTrailPane.hidden = mode !== "trail";

    if (mode === "trail") {
      signalBadge.textContent = "SİS • OFFLINE İZ";
      deviceModeChip.textContent = "GERİ DÖNÜŞ İZİ AKTİF";
    } else if (mode === "offline") {
      signalBadge.textContent = "ŞEBEKE YOK • 0/4";
      deviceModeChip.textContent = "OFFLINE AFET HARİTASI";
      netStateLabel.textContent = "KESİLDİ • ÇEVRİMDIŞI MOD";
      sqliteStateLabel.textContent = "SON KONUM KİLİTLİ (SQLite)";
      vectorStateLabel.textContent = "3 GÜVENLİ TOPLANMA / SIĞINAK YÖNÜ";
    } else {
      signalBadge.textContent = "4G • 4/4";
      deviceModeChip.textContent = "ONLINE HARİTA";
      netStateLabel.textContent = "ÇEVRİMİÇİ • SENKRONİZE";
      sqliteStateLabel.textContent = "AKTİF • 128 NOKTA/SAAT";
      vectorStateLabel.textContent = "AÇIK ALAN / TOPLANMA NOKTASI";
    }
  }
  btnOnline?.addEventListener("click", () => setPanel2Mode("online"));
  btnOffline?.addEventListener("click", () => setPanel2Mode("offline"));
  btnTrail?.addEventListener("click", () => setPanel2Mode("trail"));

  // Panel 3: Three.js 3D Terrain Simulator
  const terrainCanvas = document.getElementById("terrain-3d-canvas");
  const terrain3D = initTerrain3D(terrainCanvas);
  const terrainModeBtns = document.querySelectorAll("[data-terrain-mode]");
  const floodSlider = document.getElementById("flood-slider");
  const floodLevelVal = document.getElementById("flood-level-val");
  const terrainStatusTag = document.getElementById("terrain-status-tag");

  terrainModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.terrainMode;
      terrainModeBtns.forEach((b) => b.classList.toggle("active", b === btn));
      terrain3D?.setMode(m);

      if (m === "flood") {
        soundEngine.playStormAlarm();
        if (floodSlider) { floodSlider.value = "6"; floodLevelVal.textContent = "+6.0 M"; }
        terrain3D?.setFloodMeters(6);
        terrainStatusTag.textContent = "TAŞKIN RİSKİ • YÜKSEK ROTA AKTİF";
      } else if (m === "earthquake") {
        soundEngine.playQuakeRumble();
        if (floodSlider) { floodSlider.value = "0"; floodLevelVal.textContent = "+0.0 M"; }
        terrainStatusTag.textContent = "SİSMİK DALGA • TOPLANMA ROTASI";
      } else {
        soundEngine.playRadarPing();
        if (floodSlider) { floodSlider.value = "0"; floodLevelVal.textContent = "+0.0 M"; }
        terrainStatusTag.textContent = "KAÇIŞ ROTASI AKTİF";
      }
    });
  });

  floodSlider?.addEventListener("input", () => {
    const val = parseFloat(floodSlider.value);
    floodLevelVal.textContent = `+${val.toFixed(1)} M`;
    terrain3D?.setFloodMeters(val);
    terrainStatusTag.textContent = val > 4 ? "KRİTİK TAŞKIN • VADİYİ TERK ET" : "SU SEVİYESİ İZLENİYOR";
  });

  // Panel 5: SOS Pipeline Simulator
  const sosTrigger = document.getElementById("sos-demo-trigger");
  const sosBtnText = document.getElementById("sos-btn-text");
  const sosSteps = Array.from(document.querySelectorAll(".sos-step"));
  const sosSmsBox = document.getElementById("sos-sms-preview");
  const sosSmsStatus = document.getElementById("sos-sms-status");
  let sosRunning = false;

  sosTrigger?.addEventListener("click", () => {
    if (sosRunning) return;
    sosRunning = true;
    soundEngine.playRadarPing();
    sosSteps.forEach((s) => s.classList.remove("is-active"));
    sosSmsBox?.classList.remove("is-sent");

    sosBtnText.textContent = "KOORDİNATLAR DERLENİYOR...";
    if (sosSmsStatus) sosSmsStatus.textContent = "DERLENİYOR";
    sosSteps[0]?.classList.add("is-active");

    setTimeout(() => {
      sosBtnText.textContent = "ŞEBEKE YOK → KUYRUĞA ALINDI";
      if (sosSmsStatus) sosSmsStatus.textContent = "KUYRUKTA (SİNYAL BEKLİYOR)";
      sosSteps[1]?.classList.add("is-active");
    }, 900);

    setTimeout(() => {
      soundEngine.playMorseSOS();
      sosBtnText.textContent = "1 DİŞ SİNYAL YAKALANDI → İLETİLDİ";
      if (sosSmsStatus) sosSmsStatus.textContent = "GÖZLEMCİYE İLETİLDİ";
      sosSmsBox?.classList.add("is-sent");
      sosSteps[2]?.classList.add("is-active");
    }, 2000);

    setTimeout(() => {
      sosBtnText.textContent = "SOS AKIŞINI TEKRAR SİMÜLE ET";
      sosRunning = false;
    }, 3600);
  });

  // Closing: Scannable QR Code Hub
  const qrContainer = document.getElementById("qr-svg-container");
  const qrTabs = document.querySelectorAll("[data-qr]");
  const STORE_URLS = {
    ios: "https://apps.apple.com/app/rota-plus-emniyetteyim/id6778343329",
    android: "https://play.google.com/store/apps/details?id=com.rotaplus"
  };

  async function renderQR(platform) {
    if (!qrContainer) return;
    const url = STORE_URLS[platform] || STORE_URLS.ios;
    try {
      const svg = await QRCode.toString(url, {
        type: "svg",
        margin: 1,
        color: { dark: "#111315", light: "#FFFFFF" }
      });
      qrContainer.innerHTML = svg;
    } catch {
      qrContainer.textContent = "QR";
    }
  }
  renderQR("ios");

  qrTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      soundEngine.playClick();
      qrTabs.forEach((t) => t.classList.toggle("active", t === tab));
      renderQR(tab.dataset.qr);
    });
  });

  // Closing: Card Mode Tabs + Team Readiness Calculator
  const cardTabs = document.querySelectorAll("[data-card-tab]");
  const cardPanes = document.querySelectorAll(".card-pane");
  cardTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      soundEngine.playClick();
      const target = tab.dataset.cardTab;
      cardTabs.forEach((t) => t.classList.toggle("active", t === tab));
      cardPanes.forEach((p) => p.classList.toggle("active", p.id === `card-pane-${target}` || (target === "form" && p.id === "demo-form")));
    });
  });

  const calcActivity = document.getElementById("calc-activity");
  const calcPeople = document.getElementById("calc-people");
  const calcDays = document.getElementById("calc-days");
  const calcPeopleVal = document.getElementById("calc-people-val");
  const calcDaysVal = document.getElementById("calc-days-val");
  const calcMapsOut = document.getElementById("calc-maps-out");
  const calcObserversOut = document.getElementById("calc-observers-out");
  const calcModuleOut = document.getElementById("calc-module-out");

  function updateCalculator() {
    if (!calcActivity || !calcPeople || !calcDays) return;
    const act = calcActivity.value;
    const people = Number(calcPeople.value);
    const days = Number(calcDays.value);
    calcPeopleVal.textContent = `${people} Kişi`;
    calcDaysVal.textContent = `${days} Gün`;

    const maps = Math.max(1, Math.ceil(days / 2));
    const observers = Math.max(2, Math.min(10, Math.ceil(people / 3) + 1));
    calcMapsOut.textContent = `${maps} Çevrimdışı Bölge Haritası`;
    calcObserversOut.textContent = `${observers} Sabit Gözlemci Numarası`;

    if (act === "quake") {
      calcModuleOut.textContent = "Deprem Akışı + Enkaz Düdüğü + SOS SMS";
    } else if (act === "alpine") {
      calcModuleOut.textContent = "GPX Rota + Zirve AR + Hipotermi Kalkanı";
    } else {
      calcModuleOut.textContent = "Barometre Fırtına Uyarısı + Mesh Radar";
    }
  }
  calcActivity?.addEventListener("change", updateCalculator);
  calcPeople?.addEventListener("input", updateCalculator);
  calcDays?.addEventListener("input", updateCalculator);
  updateCalculator();

  // Emergency Card PNG Exporter
  const downloadCardBtn = document.getElementById("download-card-btn");
  const cardDownloadFeedback = document.getElementById("card-download-feedback");
  downloadCardBtn?.addEventListener("click", () => {
    soundEngine.playRadarPing();
    const actOption = calcActivity?.options?.[calcActivity.selectedIndex]?.text || "Afet Hazırlığı";
    const ok = downloadEmergencyCardPNG({
      name: document.getElementById("calc-name")?.value?.trim(),
      blood: document.getElementById("calc-blood")?.value,
      ice: document.getElementById("calc-ice")?.value?.trim(),
      activityLabel: actOption,
      people: calcPeople?.value || "4",
      days: calcDays?.value || "3",
      mapsText: calcMapsOut?.textContent || "",
      observersText: calcObserversOut?.textContent || "",
      moduleText: calcModuleOut?.textContent || ""
    });
    if (ok && cardDownloadFeedback) {
      cardDownloadFeedback.hidden = false;
    }
  });

  // Demo Contact Form
  const demoForm = document.getElementById("demo-form");
  const formFeedback = document.getElementById("form-feedback");
  demoForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    soundEngine.playRadarPing();
    formFeedback.hidden = false;
    demoForm.reset();
  });
}

window.addEventListener("resize", resizeCanvas);
initInteractiveDemos();
preloadFrames();
