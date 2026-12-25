// ─────────────────────────────────────────────────────────────
// Audio — 100% procedural WebAudio: wind bed, carve scrape,
// powder rumble, rail hiss, a generative soundtrack that builds
// with speed, and every one-shot effect in the game
// ─────────────────────────────────────────────────────────────
import { clamp, smoothstep } from './config.js';

const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.26];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

// soundtrack: two four-bar phrases, one bar per chord → [bass, ...chord tones] as MIDI notes
const PHRASES = [
  [[45, 57, 60, 64, 67, 71], [41, 57, 60, 64, 65, 69], [48, 55, 60, 64, 67, 71], [43, 55, 59, 62, 64, 67]],
  [[38, 57, 60, 62, 65, 69], [45, 55, 57, 60, 64, 67], [41, 57, 60, 64, 65, 69], [43, 55, 60, 62, 67, 69]],
];
const ARP = [0, -1, 2, -1, 3, -1, 2, 4, -1, 2, -1, 3, -1, 4, 1, -1];
const STEP = 60 / 96 / 4; // a sixteenth at 96 BPM

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.held = false;
    this.sfxOn = true;
    this.musicOn = true;
    this.intensity = 0;   // 0 menu … 1 flat out
  }

  ensure() {
    if (this.ctx) {
      // 'interrupted' is what iOS reports after a call or app switch
      if (this.ctx.state !== 'running' && !this.held) this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 1 : 0;
    this.music = ctx.createGain(); this.music.gain.value = this.musicOn ? 0.8 : 0;
    this.sfx.connect(this.master); this.music.connect(this.master);

    // a small hall, built from decaying noise
    const irLen = Math.floor(ctx.sampleRate * 2.2);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
    }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.5;
    this.verb.connect(verbOut); verbOut.connect(this.master);
    this.verbSend = ctx.createGain(); this.verbSend.gain.value = 0.35;
    this.music.connect(this.verbSend); this.verbSend.connect(this.verb);
    this.sfxVerb = ctx.createGain(); this.sfxVerb.gain.value = 0.18;
    this.sfx.connect(this.sfxVerb); this.sfxVerb.connect(this.verb);

    // shared noise buffer
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const noiseVoice = (type, freq, q = 1) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.sfx);
      src.start();
      return { src, f, g };
    };

    this.wind = noiseVoice('bandpass', 500, 0.6);
    this.wind2 = noiseVoice('bandpass', 1400, 2.5);
    this.carve = noiseVoice('highpass', 2600);
    this.powder = noiseVoice('lowpass', 260);
    this.grind = noiseVoice('bandpass', 3400, 5);

    // pad — three slow triangles that follow the chords
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass'; padFilter.frequency.value = 900;
    this.padGain.connect(padFilter); padFilter.connect(this.music);
    this.padOsc = [130.81, 196.0, 261.63].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f; o.detune.value = [0, 4, -5][i];
      const g = ctx.createGain(); g.gain.value = 0.33;
      o.connect(g); g.connect(this.padGain);
      o.start();
      return o;
    });
    this.padGain.gain.setTargetAtTime(0.075, ctx.currentTime, 3);

    this.step = 0;
    this.nextT = 0;
    this.seq = setInterval(() => this._schedule(), 25);
  }

  // ---------- soundtrack ----------
  _schedule() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') { this.nextT = 0; return; }
    if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05;
    while (this.nextT < ctx.currentTime + 0.14) {
      if (this.musicOn && !this.muted) this._playStep(this.step, this.nextT);
      this.nextT += STEP;
      this.step = (this.step + 1) % 128;
    }
  }

  _playStep(step, t) {
    const s = step % 16, bar = Math.floor(step / 16);
    const chord = PHRASES[Math.floor(bar / 4) % 2][bar % 4];
    const I = this.intensity;
    const drums = smoothstep(0.3, 0.6, I), low = smoothstep(0.08, 0.3, I);

    if (s === 0) {
      [chord[0] + 12, chord[2], chord[4]].forEach((m, i) =>
        this.padOsc[i].frequency.setTargetAtTime(hz(m), t, 0.4));
    }
    // plucked arpeggio: quarter notes when idle, the whole figure at speed
    const a = ARP[s];
    if (a >= 0 && (s % 4 === 0 || I > 0.2)) {
      this._pluck(hz(chord[1 + a] + 12), t, 0.07 + I * 0.05, 1400 + I * 2600);
    }
    if (low > 0.01 && (s === 0 || s === 6 || s === 10 || (s === 14 && I > 0.6))) {
      this._bass(hz(chord[0]), t, 0.2 * low);
    }
    if (drums > 0.01) {
      if (s === 0 || s === 8 || (s === 11 && I > 0.75)) this._kick(t, 0.36 * drums);
      if (s === 4 || s === 12) this._nz(0.13, 1800, 'bandpass', 0.11 * drums, t, this.music);
      if (s % 4 === 2 || (I > 0.7 && s % 2 === 1)) this._nz(0.035, 7500, 'highpass', 0.045 * drums, t, this.music);
    }
  }

  _pluck(f, t, vol, cutoff) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(400, t + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(lp); lp.connect(g); g.connect(this.music);
    o.start(t); o.stop(t + 0.55);
  }

  _bass(f, t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(lp); lp.connect(g); g.connect(this.music);
    o.start(t); o.stop(t + 0.46);
  }

  _kick(t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(125, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(this.music);
    o.start(t); o.stop(t + 0.26);
  }

  // Silence everything while the game is paused or in the background,
  // without touching the player's sound settings.
  hold(on) {
    this.held = on;
    if (!this.ctx) return;
    if (on) this.ctx.suspend();
    else this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1);
  }
  setSfx(on) {
    this.sfxOn = on;
    if (this.ctx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }
  setMusic(on) {
    this.musicOn = on;
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.2);
  }

  update(dt, state) {
    // the band follows the ride: faster, boosting or on a combo → more layers
    const want = state.running
      ? clamp(0.22 + clamp(state.speed / 40, 0, 1.2) * 0.5 + (state.boosting ? 0.25 : 0) + state.combo * 0.02, 0, 1)
      : 0;
    this.intensity += (want - this.intensity) * clamp(dt * 1.2, 0, 1);
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const sp = clamp(state.speed / 40, 0, 1.3);
    this.wind.g.gain.setTargetAtTime(sp * sp * 0.22 + (state.boosting ? 0.1 : 0), t, 0.12);
    this.wind.f.frequency.setTargetAtTime(350 + sp * 900, t, 0.15);
    this.wind2.g.gain.setTargetAtTime(sp * sp * 0.09 + (state.boosting ? 0.12 : 0), t, 0.1);
    this.wind2.f.frequency.setTargetAtTime(900 + sp * 2400, t, 0.15);
    const carve = state.grounded ? clamp(state.carve, 0, 1.6) : 0;
    this.carve.g.gain.setTargetAtTime(carve * 0.1 * sp, t, 0.06);
    this.powder.g.gain.setTargetAtTime(state.powder && state.grounded ? sp * 0.34 : 0, t, 0.1);
    this.grind.g.gain.setTargetAtTime(state.grinding ? 0.16 : 0, t, 0.03);
  }

  _tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // absolute-time noise hit into any bus
  _nz(dur, freq, type, vol, t, bus, sweepTo = 0) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  _noiseBurst(dur, freq, type, vol, when = 0, sweepTo = 0) {
    if (!this.ctx) return;
    this._nz(dur, freq, type, vol, this.ctx.currentTime + when, this.sfx, sweepTo);
  }

  orb(combo = 0) {
    const n = PENTA[clamp(combo, 0, PENTA.length - 1)];
    this._tone(n * 2, 0.22, 'sine', 0.16);
    this._tone(n * 3, 0.3, 'sine', 0.05, 0.03);
  }

  boost() {
    this._noiseBurst(0.8, 260, 'lowpass', 0.4, 0, 3800);
    this._tone(90, 0.7, 'sawtooth', 0.1, 0, 160);
    this._tone(523, 0.5, 'sine', 0.08, 0.05, 260);
  }

  boostDenied() { this._tone(180, 0.16, 'square', 0.07, 0, -60); }

  delivery() {
    [0, 2, 4, 7].forEach((s, i) =>
      this._tone(PENTA[0] * 2 * Math.pow(2, s / 12), 0.35, 'sine', 0.14, i * 0.07));
    this._noiseBurst(0.4, 4000, 'highpass', 0.06, 0.1);
  }

  missed() { this._tone(196, 0.3, 'sine', 0.1, 0, -60); this._tone(147, 0.4, 'sine', 0.1, 0.12, -40); }

  crash() {
    this._noiseBurst(0.7, 900, 'lowpass', 0.65, 0, 120);
    this._tone(60, 0.5, 'sine', 0.4, 0, -35);
  }

  land(impact) {
    this._noiseBurst(0.22, 600, 'lowpass', clamp(impact * 0.04, 0.05, 0.3));
  }

  launch() { this._noiseBurst(0.35, 1200, 'bandpass', 0.12, 0, 2600); }
  ollie() { this._noiseBurst(0.12, 900, 'bandpass', 0.16, 0, 2400); this._tone(150, 0.12, 'sine', 0.12, 0, 120); }

  // a landed trick: a brighter, taller chord the bigger it was (tier 0–4)
  trick(tier) {
    const base = 523.25 * Math.pow(2, tier * 2 / 12);
    [0, 4, 7, 12].slice(0, 2 + Math.min(tier, 2)).forEach((s, i) =>
      this._tone(base * Math.pow(2, s / 12), 0.4, 'triangle', 0.11, i * 0.05));
    this._noiseBurst(0.3, 5200, 'highpass', 0.05);
  }
  sketchy() { this._noiseBurst(0.3, 500, 'lowpass', 0.3, 0, 140); this._tone(130, 0.22, 'square', 0.05, 0, -50); }
  grindOn() { this._noiseBurst(0.18, 4200, 'bandpass', 0.2); this._tone(1320, 0.16, 'triangle', 0.06); }
  nearMiss() { this._noiseBurst(0.32, 700, 'bandpass', 0.22, 0, 3200); this._tone(880, 0.14, 'sine', 0.06, 0.04); }
  link(n) { this._tone(PENTA[clamp(n, 0, 7)] * 1.5, 0.12, 'triangle', 0.05); }

  mission() {
    [0, 7, 12, 16].forEach((s, i) => this._tone(659.26 * Math.pow(2, s / 12), 0.45, 'sine', 0.12, i * 0.08));
  }
  rankUp() {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) =>
      this._tone(392 * Math.pow(2, s / 12), 0.7, 'triangle', 0.12, i * 0.09));
    this._noiseBurst(1.2, 6000, 'highpass', 0.07, 0.3);
  }
  coin() { this._tone(1568, 0.09, 'square', 0.035); this._tone(2093, 0.14, 'square', 0.03, 0.05); }
  ui() { this._tone(880, 0.07, 'sine', 0.07); }
  buy() { this._tone(659, 0.12, 'triangle', 0.1); this._tone(988, 0.2, 'triangle', 0.1, 0.07); this._tone(1319, 0.3, 'triangle', 0.08, 0.14); }
  helmet() { this._noiseBurst(0.4, 800, 'lowpass', 0.5, 0, 150); this._tone(330, 0.3, 'triangle', 0.12, 0.1, 200); }

  surge() {
    this._tone(220, 0.5, 'sawtooth', 0.09, 0, -80);
    this._tone(233, 0.5, 'sawtooth', 0.09, 0.02, -80);
  }

  countdown(final) {
    if (final) { this._tone(880, 0.5, 'sine', 0.22); this._tone(1320, 0.4, 'sine', 0.1, 0.03); }
    else this._tone(440, 0.18, 'sine', 0.16);
  }

  zone() {
    this._noiseBurst(1.1, 300, 'bandpass', 0.14, 0, 5000);
    [0, 7, 12].forEach((s, i) => this._tone(329.63 * Math.pow(2, s / 12), 0.7, 'sine', 0.1, i * 0.12));
  }
}

// (for the moment) calls of the new game that this version of the sound does not know yet
for (const n of ['flow', 'denied', 'treeLoad', 'helmet', 'crash', 'sketchy', 'land', 'launch', 'pop', 'trick', 'link', 'gate', 'missed', 'setDone', 'nearMiss', 'delivery', 'parcel', 'surge', 'caught', 'fence', 'zone', 'mission', 'rankUp', 'coin', 'ui', 'buy', 'countdown'])
  AudioSys.prototype[n] ??= function () {};
