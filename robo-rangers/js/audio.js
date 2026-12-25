// ─────────────────────────────────────────────────────────────
// audio — everything is synthesised live with WebAudio:
// sound effects, vehicle engines and a gentle generative soundtrack
// ─────────────────────────────────────────────────────────────
import { clamp } from './util.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioSys {
  constructor() {
    this.ctx = null; this.sfxOn = true; this.musicOn = true;
    this.listener = null; this.last = {}; this.intensity = 0;
    this.eng = null; this.step = 0; this.nextT = 0; this.mood = 'home'; this.amb = null;
  }

  /** must be called from a tap/click */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain(); this.master.gain.value = 0.85;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
      this.master.connect(comp); comp.connect(ctx.destination);
      this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.5; this.musicBus.connect(this.master);
      const len = ctx.sampleRate * 2; this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._engineInit(); this._ambInit();
      this.nextT = ctx.currentTime + 0.2;
      this.timer = setInterval(() => this._music(), 60);
    } catch { this.ctx = null; }
  }
  setEnabled(sfx, music) {
    this.sfxOn = sfx; this.musicOn = music;
    if (this.ctx) { this.sfxBus.gain.value = sfx ? 1 : 0; this.musicBus.gain.setTargetAtTime(music ? 0.5 : 0, this.ctx.currentTime, 0.2); }
  }
  suspend(on) { if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }

  // ---------- primitives ----------
  tone(type, f0, f1, dur, vol, when = 0, bus = this.sfxBus, attack = 0.005) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
  }
  noise(ftype, f0, f1, dur, vol, when = 0, q = 0.8) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  arp(type, notes, stepDur, noteDur, vol, p = 1) { notes.forEach((n, i) => this.tone(type, NOTE(n) * p, NOTE(n) * p, noteDur, vol, i * stepDur)); }

  // ---------- sound effects ----------
  sfx(name, o = {}) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || -1) < 0.035) return;
    this.last[name] = now;
    let v = o.vol ?? 1; const p = o.pitch ?? 1;
    if (o.at && this.listener) { const d = this.listener.distanceTo(o.at); v *= Math.pow(clamp(1 - d / 85, 0, 1), 1.6); if (v < 0.02) return; }
    const T = (ty, a, b, d, vol, w) => this.tone(ty, a * p, b * p, d, vol * v, w), N = (ty, a, b, d, vol, w, q) => this.noise(ty, a, b, d, vol * v, w, q);
    switch (name) {
      case 'pew': T('square', 980, 300, 0.11, 0.1); T('sine', 1400, 500, 0.08, 0.1); break;
      case 'zap': T('sawtooth', 1500, 520, 0.06, 0.075); break;
      case 'scatter': N('bandpass', 1800, 500, 0.16, 0.4); T('square', 520, 140, 0.14, 0.1); break;
      case 'cannon': N('lowpass', 700, 70, 0.4, 0.75); T('sine', 150, 38, 0.32, 0.6); break;
      case 'boom': N('lowpass', 1100, 50, 0.7, 0.85); T('sine', 100, 28, 0.55, 0.7); break;
      case 'nuke': N('lowpass', 1600, 30, 3.2, 1.0); T('sine', 70, 20, 3.0, 0.9); N('lowpass', 300, 40, 4.5, 0.6, 0.5); T('sawtooth', 60, 30, 1.5, 0.3); break;
      case 'pop': T('sine', 420, 1150, 0.075, 0.3); N('highpass', 2500, 5000, 0.04, 0.14); break;
      case 'hit': T('square', 330, 190, 0.045, 0.07); break;
      case 'coin': T('triangle', 988, 988, 0.07, 0.17); T('triangle', 1319, 1319, 0.16, 0.17, 0.06); break;
      case 'part': this.arp('triangle', [76, 81, 88], 0.045, 0.1, 0.14 * v, p); break;
      case 'heal': this.arp('sine', [72, 76, 79], 0.07, 0.18, 0.2 * v); break;
      case 'chest': this.arp('triangle', [72, 76, 79, 84], 0.07, 0.25, 0.2 * v); N('highpass', 3000, 6000, 0.3, 0.08); break;
      case 'levelup': this.arp('square', [72, 76, 79, 84, 88], 0.085, 0.3, 0.11 * v); this.arp('triangle', [60, 64, 67, 72, 76], 0.085, 0.4, 0.2 * v); break;
      case 'fanfare': this.arp('triangle', [67, 72, 76, 79, 84], 0.11, 0.5, 0.22 * v); this.arp('square', [55, 60, 64, 67, 72], 0.11, 0.5, 0.08 * v); break;
      case 'mission': this.arp('triangle', [76, 79, 84], 0.09, 0.3, 0.2 * v); break;
      case 'badge': this.arp('sine', [84, 88, 91, 96], 0.06, 0.25, 0.16 * v); break;
      case 'card': T('sine', 880, 1760, 0.35, 0.14); this.arp('triangle', [79, 83, 86, 91], 0.07, 0.3, 0.15 * v); break;
      case 'jump': T('sine', 300, 540, 0.12, 0.13); break;
      case 'land': N('lowpass', 320, 120, 0.1, 0.4); break;
      case 'step': N('lowpass', 520, 220, 0.05, 0.28); break;
      case 'hurt': T('sawtooth', 240, 105, 0.22, 0.2); N('lowpass', 900, 200, 0.12, 0.25); break;
      case 'shield': T('sine', 1250, 700, 0.16, 0.16); break;
      case 'thump': T('sine', 120, 46, 0.2, 0.5); N('lowpass', 420, 100, 0.16, 0.4); break;
      case 'siren': for (let i = 0; i < 3; i++) { T('sawtooth', 520, 900, 0.35, 0.07, i * 0.7); T('sawtooth', 900, 520, 0.35, 0.07, i * 0.7 + 0.35); } break;
      case 'beep': T('square', 880, 880, 0.07, 0.1); break;
      case 'rescue': this.arp('triangle', [76, 81, 85, 88], 0.07, 0.25, 0.2 * v); break;
      case 'roar': T('sawtooth', 120, 62, 1.0, 0.4); N('lowpass', 500, 120, 1.0, 0.5); T('square', 61, 40, 1.0, 0.2); break;
      case 'growl': T('sawtooth', 95, 58, 0.45, 0.3); break;
      case 'spit': N('bandpass', 950, 300, 0.16, 0.5, 0, 2); T('sine', 320, 140, 0.14, 0.14); break;
      case 'laser': T('sawtooth', 720, 210, 0.2, 0.1); break;
      case 'chomp': N('highpass', 1800, 900, 0.06, 0.4); T('square', 190, 120, 0.06, 0.14); break;
      case 'whoosh': N('bandpass', 300, 1800, 0.5, 0.35, 0, 1.2); break;
      case 'bolt': for (let i = 0; i < 3; i++) { const f = 900 + Math.random() * 700; T('sine', f, f * 1.2, 0.06, 0.09, i * 0.07); } break;
      case 'enter': T('sine', 420, 840, 0.18, 0.18); break;
      case 'exit': T('sine', 840, 420, 0.18, 0.18); break;
      case 'beam': T('sine', 300, 2400, 0.5, 0.14); T('triangle', 600, 3000, 0.5, 0.07); break;
      case 'drop': T('sine', 1200, 380, 0.6, 0.12); break;
      case 'swap': N('highpass', 2000, 1200, 0.05, 0.25); T('triangle', 520, 700, 0.08, 0.12, 0.04); break;
      case 'click': T('sine', 720, 900, 0.045, 0.14); break;
      case 'buy': T('triangle', 784, 784, 0.08, 0.18); T('triangle', 1175, 1175, 0.2, 0.18, 0.08); break;
      case 'deny': T('square', 170, 150, 0.16, 0.12); break;
      case 'ring': T('triangle', 1320, 1320, 0.25, 0.16); T('triangle', 1760, 1760, 0.3, 0.14, 0.08); break;
      case 'combo': T('triangle', 660, 1320, 0.14, 0.14); break;
      // ---- v2: elements, new weapons, hit feel ----
      case 'thunder': N('lowpass', 2400, 60, 1.6, 0.9); N('highpass', 5000, 1500, 0.09, 0.5); T('sine', 90, 30, 1.2, 0.5, 0.03); break;
      case 'ice': T('triangle', 2400, 3600, 0.09, 0.12); T('triangle', 3200, 1800, 0.22, 0.1, 0.05); N('highpass', 6000, 3000, 0.18, 0.16); break;
      case 'weak': T('triangle', 1568, 2093, 0.07, 0.16); T('sine', 2637, 2637, 0.14, 0.12, 0.045); break;
      case 'crit': T('square', 880, 1760, 0.06, 0.1); N('highpass', 4000, 8000, 0.07, 0.22); T('sine', 180, 70, 0.14, 0.4); break;
      case 'kill': T('sine', 240, 60, 0.16, 0.45); N('lowpass', 1400, 200, 0.12, 0.3); break;
      case 'fuse': for (let i = 0; i < 4; i++) T('square', 900 + i * 180, 900 + i * 180, 0.05, 0.1, i * 0.11); break;
      case 'dig': N('lowpass', 500, 140, 0.5, 0.55); T('sine', 70, 45, 0.4, 0.3); break;
      case 'stagger': T('sawtooth', 330, 70, 0.5, 0.25); N('bandpass', 2500, 400, 0.4, 0.5, 0, 1.5); this.arp('triangle', [88, 84, 79], 0.06, 0.2, 0.14 * v); break;
      case 'alert': T('square', 660, 660, 0.1, 0.1); T('square', 880, 880, 0.14, 0.1, 0.13); break;
      case 'legend': this.arp('triangle', [72, 79, 84, 88, 91, 96], 0.07, 0.6, 0.2 * v); this.arp('sine', [60, 67, 72], 0.14, 0.8, 0.2 * v); N('highpass', 5000, 9000, 0.7, 0.1); break;
      case 'dash': N('bandpass', 500, 3200, 0.2, 0.4, 0, 1.4); T('sine', 300, 760, 0.14, 0.1); break;
      case 'rail': T('sawtooth', 2400, 160, 0.28, 0.16); N('highpass', 7000, 1500, 0.22, 0.3); T('sine', 110, 40, 0.3, 0.5); break;
      case 'hum': T('sawtooth', 210, 230, 0.2, 0.05); T('sine', 1260, 1330, 0.2, 0.05); break;
      case 'rocket': N('bandpass', 400, 2200, 0.4, 0.4, 0, 1); T('sawtooth', 160, 420, 0.3, 0.1); break;
      case 'arc': for (let i = 0; i < 4; i++) { const f = 1200 + Math.random() * 2600; T('sawtooth', f, f * 0.4, 0.04, 0.07, i * 0.025); } N('highpass', 4000, 9000, 0.12, 0.2); break;
      case 'flame': N('bandpass', 700, 1500, 0.3, 0.35, 0, 0.6); break;
      case 'disc': T('triangle', 700, 1500, 0.12, 0.14); T('sine', 1900, 900, 0.2, 0.08, 0.03); break;
      case 'bounce': T('triangle', 1300, 1900, 0.06, 0.1); break;
      case 'ability': T('sine', 440, 1320, 0.3, 0.14); this.arp('triangle', [79, 84, 91], 0.06, 0.22, 0.14 * v); break;
      case 'capsule': N('highpass', 1500, 6000, 0.35, 0.14); this.arp('triangle', [67, 72, 76, 79, 84], 0.06, 0.2, 0.16 * v); break;
      case 'talk': { const f = 520 + Math.random() * 260; T('triangle', f * p, f * 1.1 * p, 0.05, 0.08); break; }
      case 'launch': N('lowpass', 300, 2600, 3.5, 0.9); T('sawtooth', 50, 140, 3.5, 0.3); break;
      case 'freeze': T('sine', 1800, 600, 0.35, 0.14); N('highpass', 3000, 7000, 0.3, 0.2); break;
      case 'splash': N('bandpass', 900, 300, 0.35, 0.45, 0, 0.7); break;
    }
  }

  // ---------- engines ----------
  _engineInit() {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 30;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    const g = ctx.createGain(); g.gain.value = 0;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500;
    const ng = ctx.createGain(); ng.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 12; const lg = ctx.createGain(); lg.gain.value = 0;
    lfo.connect(lg); lg.connect(ng.gain);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfxBus);
    n.connect(nf); nf.connect(ng); ng.connect(this.sfxBus);
    o.start(); o2.start(); n.start(); lfo.start();
    this.eng = { o, o2, f, g, nf, ng, lfo, lg };
  }
  engine(type, k = 0, spool = 1) {
    const e = this.eng; if (!e) return;
    const t = this.ctx.currentTime, set = (param, val) => param.setTargetAtTime(val, t, 0.08);
    if (!type) { set(e.g.gain, 0); set(e.ng.gain, 0); set(e.lg.gain, 0); return; }
    const S = { buggy: [62, 150, 0.075, 0, 0], tank: [40, 70, 0.11, 0.05, 0], heli: [70, 90, 0.035, 0.16, 13], plane: [85, 125, 0.06, 0.1, 30], boat: [48, 110, 0.06, 0.07, 0] }[type];
    const f = S[0] + (S[1] - S[0]) * k;
    set(e.o.frequency, f); set(e.o2.frequency, f * 0.5); set(e.f.frequency, 260 + k * 900);
    set(e.g.gain, S[2] * (0.6 + k * 0.5) * spool); set(e.ng.gain, S[3] * spool * 0.5); set(e.lg.gain, S[3] * spool * 0.5);
    e.lfo.frequency.value = S[4] || 1; set(e.nf.frequency, type === 'heli' ? 380 : 700 + k * 600);
  }

  // ---------- weather bed: wind and rain, driven by the sky ----------
  _ambInit() {
    const ctx = this.ctx, mk = (type, freq, q) => { const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.sfxBus); n.start(0, Math.random()); return { f, g }; };
    this.amb = { wind: mk('bandpass', 420, 0.7), rain: mk('highpass', 2600, 0.4) };
  }
  ambience(wind = 0, rain = 0) {
    const a = this.amb; if (!a) return;
    const t = this.ctx.currentTime;
    a.wind.g.gain.setTargetAtTime(clamp(wind, 0, 1) * 0.16, t, 0.6); a.wind.f.frequency.setTargetAtTime(300 + wind * 500 + Math.sin(t * 0.7) * 120 * wind, t, 0.5);
    a.rain.g.gain.setTargetAtTime(clamp(rain, 0, 1) * 0.1, t, 0.8);
  }

  // ---------- soundtrack ----------
  _music() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const stepDur = 60 / (TEMPO[this.mood] || 104) / 2;        // 8th notes
    if (this.nextT < ctx.currentTime - 0.5) this.nextT = ctx.currentTime + 0.05;
    while (this.nextT < ctx.currentTime + 0.18) {
      if (this.musicOn) this._step(this.step, this.nextT - ctx.currentTime, stepDur);
      this.step++; this.nextT += stepDur;
    }
  }
  _step(s, when, sd) {
    const CH = CHORDS[this.mood] || CHORDS.home;
    const bar = Math.floor(s / 8) % 4, i = s % 8, ch = CH[bar], hot = this.mood === 'boss' ? Math.max(0.7, this.intensity) : this.intensity, bus = this.musicBus;
    const w = Math.max(0, when);
    if (i === 0) for (let k = 1; k < 4; k++) this.tone('sine', NOTE(ch[k]), NOTE(ch[k]), sd * 7.5, 0.05, w, bus, 0.25);
    if (i === 0 || i === 4 || (hot > 0.5 && i === 6)) this.tone('triangle', NOTE(ch[0]), NOTE(ch[0]), sd * 1.8, 0.2, w, bus, 0.01);
    const pat = [1, 2, 3, 2, 1, 3, 2, 3], melody = [0, -1, 12, -1, 7, -1, 12, 0];
    const long = Math.floor(s / 32) % 2;
    if (i % 2 === 0 || hot > 0.3 || long) this.tone('triangle', NOTE(ch[pat[i]] + 12), NOTE(ch[pat[i]] + 12), sd * 0.9, 0.05 + hot * 0.03, w, bus, 0.005);
    if (long && melody[i] >= 0 && bar % 2 === 0) this.tone('square', NOTE(ch[3] + melody[i]), NOTE(ch[3] + melody[i]), sd * 1.4, 0.025, w, bus, 0.01);
    if (hot > 0.25) {
      if (i % 4 === 0) { const t = ctx_time(this) + w; const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.32 * hot, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.2); }
      if (i % 2 === 1) { const t = ctx_time(this) + w; const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = this.ctx.createGain(); g.gain.setValueAtTime(0.07 * hot, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); n.connect(f); f.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + 0.07); }
    }
  }
}
const ctx_time = (a) => a.ctx.currentTime;
const CHORDS = {
  home:  [[48, 64, 67, 72], [43, 62, 67, 71], [45, 64, 69, 72], [41, 60, 65, 69]],   // C  G  Am F   bright
  storm: [[45, 60, 64, 69], [41, 60, 65, 69], [43, 62, 67, 70], [40, 59, 64, 68]],   // Am F  Gm E   uneasy
  dune:  [[50, 62, 65, 69], [51, 63, 67, 70], [50, 62, 65, 69], [48, 60, 64, 67]],   // Dm Eb Dm C   desert
  ember: [[40, 59, 64, 67], [41, 60, 65, 68], [43, 62, 67, 71], [40, 59, 64, 67]],   // Em Fm G  Em  hot
  frost: [[53, 65, 69, 72], [48, 64, 67, 72], [50, 65, 69, 74], [46, 62, 65, 70]],   // F  C  Dm Bb  glassy
  moon:  [[48, 67, 72, 76], [53, 69, 72, 77], [45, 64, 72, 76], [55, 67, 74, 79]],   // wide open fifths
  boss:  [[38, 57, 62, 65], [36, 55, 60, 64], [34, 53, 58, 62], [33, 57, 61, 64]],   // Dm C  Bb A   driving
};
const TEMPO = { home: 104, storm: 96, dune: 100, ember: 112, frost: 88, moon: 76, boss: 132 };
