/*
 * AudioEngine – every sound is synthesised live with the Web Audio API,
 * so there are no audio files to download or license.
 * Browsers only start audio after a user gesture; resume() is called on first interaction.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.lastPlayed = {};
    try { this.muted = localStorage.getItem('gc-muted') === '1'; } catch (e) { /* storage blocked */ }
  }

  /* ---------- setup ---------- */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(this.ctx.destination);
    // 2 s of white noise reused by every effect
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('gc-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }
  toggle() { this.setMuted(!this.muted); return !this.muted; }

  ready(key, minGap = 0) {
    if (this.muted || !this.init()) return false;
    const now = performance.now();
    if (minGap && now - (this.lastPlayed[key] || 0) < minGap) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  /* ---------- building blocks ---------- */
  noise(t, dur, { type = 'bandpass', freq = 3000, q = 0.7, gain = 0.2, attack = 0.005, freqEnd = null, out = this.master } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  tone(t, dur, f0, f1, gain = 0.15, type = 'sine') {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /* random pops scattered over time: the "crackle" in oil and on a grill */
  crackle(t, dur, density, lo, hi, gain) {
    const n = Math.floor(dur * density);
    for (let i = 0; i < n; i++) {
      const at = t + Math.random() * dur;
      const fall = 1 - (at - t) / dur;               // fades with the sound
      this.noise(at, 0.012 + Math.random() * 0.02, {
        type: 'bandpass', freq: lo + Math.random() * (hi - lo), q: 2 + Math.random() * 4,
        gain: gain * fall * (0.4 + Math.random() * 0.8), attack: 0.001
      });
    }
  }

  bubbles(t, dur, count, gain = 0.05) {
    for (let i = 0; i < count; i++) {
      const at = t + Math.random() * dur;
      const f = 500 + Math.random() * 900;
      this.tone(at, 0.05 + Math.random() * 0.05, f, f * (1.6 + Math.random()), gain * (0.5 + Math.random()));
    }
  }

  /* ---------- food sounds ---------- */
  /** Meat hitting a hot griddle: broadband hiss plus sharp pops. */
  sizzle(strong = false) {
    if (!this.ready('sizzle', strong ? 0 : 450)) return;
    const t = this.ctx.currentTime, d = strong ? 1.3 : 0.65, k = strong ? 1 : 0.55;
    this.noise(t, d, { type: 'highpass', freq: 3200, q: 0.5, gain: 0.16 * k, attack: 0.03 });
    this.noise(t, d * 0.8, { type: 'bandpass', freq: 6500, q: 0.8, gain: 0.12 * k, attack: 0.02 });
    this.crackle(t, d, strong ? 70 : 38, 1800, 7500, 0.18 * k);
  }

  /** Fries dropping into oil: bubbly, higher, wetter. */
  fry(strong = false) {
    if (!this.ready('fry', strong ? 0 : 450)) return;
    const t = this.ctx.currentTime, d = strong ? 1.2 : 0.6, k = strong ? 1 : 0.55;
    this.noise(t, d, { type: 'bandpass', freq: 4800, q: 0.6, gain: 0.15 * k, attack: 0.02 });
    this.crackle(t, d, strong ? 90 : 50, 2500, 9000, 0.14 * k);
    this.bubbles(t, d, strong ? 10 : 5, 0.025);
  }

  /** Pizza oven: low crackling fire with a soft whoosh. */
  oven(strong = false) {
    if (!this.ready('oven', strong ? 0 : 450)) return;
    const t = this.ctx.currentTime, d = strong ? 1.3 : 0.7, k = strong ? 1 : 0.6;
    this.noise(t, d, { type: 'lowpass', freq: 700, q: 0.4, gain: 0.3 * k, attack: 0.1, freqEnd: 250 });
    this.crackle(t, d, strong ? 26 : 14, 500, 3200, 0.3 * k);
  }

  /** Soda over ice: hiss, fizz and rising bubbles. */
  fizz(strong = false) {
    if (!this.ready('fizz', strong ? 0 : 450)) return;
    const t = this.ctx.currentTime, d = strong ? 1.5 : 0.8, k = strong ? 1 : 0.6;
    this.noise(t, d, { type: 'highpass', freq: 7000, q: 0.5, gain: 0.13 * k, attack: 0.02 });
    this.crackle(t, d, strong ? 80 : 40, 5000, 11000, 0.08 * k);
    this.bubbles(t, d, strong ? 14 : 7, 0.04 * k);
  }

  /** Liquid poured into a glass: pitch climbs as the glass fills. */
  pour() {
    if (!this.ready('pour')) return;
    const t = this.ctx.currentTime, d = 1.1;
    this.noise(t, d, { type: 'bandpass', freq: 450, q: 3, gain: 0.22, attack: 0.05, freqEnd: 1700 });
    this.noise(t, d, { type: 'highpass', freq: 5500, q: 0.4, gain: 0.05, attack: 0.05 });
    this.bubbles(t, d, 10, 0.045);
  }

  /** Straw sip: rising slurp, then a gulp. */
  sip() {
    if (!this.ready('sip')) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.55, { type: 'bandpass', freq: 900, q: 6, gain: 0.2, attack: 0.08, freqEnd: 3200 });
    this.noise(t + 0.5, 0.18, { type: 'bandpass', freq: 3000, q: 8, gain: 0.08 });   // straw rattle
    this.tone(t + 0.62, 0.16, 190, 85, 0.22);                                         // gulp
    this.tone(t + 0.8, 0.14, 170, 80, 0.16);
  }

  /** A layer landing on the plate. */
  drop(heavy = false) {
    if (!this.ready('drop', 40)) return;
    const t = this.ctx.currentTime;
    this.tone(t, heavy ? 0.22 : 0.14, heavy ? 150 : 210, heavy ? 48 : 80, heavy ? 0.3 : 0.2);
    this.noise(t, 0.08, { type: 'lowpass', freq: 900, gain: heavy ? 0.22 : 0.12, attack: 0.002 });
  }

  /** Bite into something crisp. */
  crunch(big = true) {
    if (!this.ready('crunch')) return;
    const t = this.ctx.currentTime, bites = big ? 2 : 1;
    for (let b = 0; b < bites; b++) {
      const t0 = t + b * 0.13;
      for (let i = 0; i < 9; i++) {
        const at = t0 + i * (0.006 + Math.random() * 0.012);
        this.noise(at, 0.03 + Math.random() * 0.03, {
          type: 'bandpass', freq: 1400 + Math.random() * 3600, q: 1.4,
          gain: (0.5 - i * 0.035) * 0.55, attack: 0.001
        });
      }
      this.tone(t0, 0.07, 140, 60, 0.18);   // jaw thump
    }
  }

  /* ---------- interface sounds ---------- */
  click() {
    if (!this.ready('click', 40)) return;
    const t = this.ctx.currentTime;
    this.tone(t, 0.06, 900, 620, 0.09, 'triangle');
    this.noise(t, 0.025, { type: 'highpass', freq: 4000, gain: 0.06, attack: 0.001 });
  }
  pop() {
    if (!this.ready('pop', 30)) return;
    this.tone(this.ctx.currentTime, 0.09, 380, 900, 0.12);
  }
  whoosh(up = true) {
    if (!this.ready('whoosh', 120)) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.35, { type: 'bandpass', freq: up ? 400 : 2200, q: 0.9, gain: 0.14, attack: 0.1, freqEnd: up ? 2200 : 400 });
  }
  remove() {
    if (!this.ready('remove', 60)) return;
    this.tone(this.ctx.currentTime, 0.12, 420, 200, 0.1, 'triangle');
  }
  /** Order confirmed: a short, bright three-note chime. */
  chime() {
    if (!this.ready('chime')) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(t + i * 0.11, 0.55, f, f, 0.11, 'sine');
      this.tone(t + i * 0.11, 0.4, f * 2, f * 2, 0.03, 'sine');
    });
  }

  /** Category-specific hover/select sound. */
  forCategory(cat, strong = false) {
    ({ burger: () => this.sizzle(strong), pizza: () => this.oven(strong), fries: () => this.fry(strong), drink: () => this.fizz(strong) }[cat] || (() => {}))();
  }
  /** "Added to cart" sound depends on what you ordered. */
  forAdd(cat) {
    if (cat === 'drink') { this.pour(); setTimeout(() => this.sip(), 900); }
    else { this.crunch(true); this.pop(); }
  }
}
const audioEngine = new AudioEngine();
