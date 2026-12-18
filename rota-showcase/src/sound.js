class TacticalAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.windGain = null;
    this.windFilter = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startWind() {
    const ctx = this.ensureContext();
    if (!ctx || this.windGain) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 260;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.02;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.windFilter = filter;
    this.windGain = gain;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.startWind();
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 0.2);
      }
      this.playClick();
    } else if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
    return this.enabled;
  }

  setScrollVelocity(speed) {
    if (!this.enabled || !this.windFilter || !this.windGain || !this.ctx) return;
    const clamped = Math.min(1, Math.abs(speed) / 40);
    this.windFilter.frequency.setTargetAtTime(240 + clamped * 520, this.ctx.currentTime, 0.12);
    this.windGain.gain.setTargetAtTime(0.025 + clamped * 0.06, this.ctx.currentTime, 0.12);
  }

  playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(920, 0.045, "triangle", 0.045);
  }

  playRadarPing() {
    if (!this.enabled) return;
    this.playTone(1080, 0.14, "sine", 0.06, 0);
    this.playTone(760, 0.22, "sine", 0.04, 0.09);
  }

  playStormAlarm() {
    if (!this.enabled) return;
    this.playTone(620, 0.14, "sawtooth", 0.035, 0);
    this.playTone(480, 0.18, "sawtooth", 0.035, 0.18);
  }

  playQuakeRumble() {
    if (!this.enabled) return;
    this.playTone(58, 0.55, "triangle", 0.11, 0);
    this.playTone(44, 0.65, "sine", 0.09, 0.12);
  }

  playMorseSOS() {
    if (!this.enabled) return;
    const dot = 0.08;
    const dash = 0.22;
    let t = 0;
    // S (...)
    for (let i = 0; i < 3; i++) { this.playTone(820, dot, "sine", 0.06, t); t += dot + 0.07; }
    t += 0.1;
    // O (---)
    for (let i = 0; i < 3; i++) { this.playTone(820, dash, "sine", 0.06, t); t += dash + 0.07; }
    t += 0.1;
    // S (...)
    for (let i = 0; i < 3; i++) { this.playTone(820, dot, "sine", 0.06, t); t += dot + 0.07; }
  }

  playWhistle() {
    if (!this.enabled) return;
    this.playTone(2860, 0.35, "sine", 0.045, 0);
    this.playTone(3120, 0.35, "sine", 0.035, 0.02);
  }
}

export const soundEngine = new TacticalAudioEngine();
