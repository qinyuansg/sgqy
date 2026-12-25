// ─────────────────────────────────────────────────────────────
// audio — a small, physically minded sound engine on WebAudio.
//
//  · every world sound has a place: HRTF / equal-power panning from
//    the listener's real position and facing
//  · level falls with the inverse-distance law (−6 dB per doubling)
//    from a per-source reference distance, so a cannon carries
//    further than a footstep
//  · air soaks up the highs with distance (low-pass), and the sound
//    arrives late by distance ÷ 343 m/s: lightning first, thunder after
//  · Doppler shift from the listener's and the source's velocity
//  · one shared convolution reverb and a hillside echo, set by terrain
//  · footsteps depend on the ground: grass, sand, rock, timber, snow…
//  · engines are built from firing frequency, gears, blade-pass and
//    wind / water rush rather than a single drone
//  · the Moon has no air: world sound does not travel, only what
//    shakes your suit and boots gets through
//
// Four recorded sounds come from the Sunwake pack (Launch, Impact,
// Unlock, Pip); everything else is synthesised live.
// ─────────────────────────────────────────────────────────────
import { clamp } from './util.js';
import { SOUND_AIR } from './physics.js';
import { ASSETS } from './assets.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

// c: u interface · o carried by the hero · f hit feedback (placed, never delayed) · w world (placed, delayed by the speed of sound)
// ref: metres at which the source is at full level · rev: reverb send · echo: hillside echo send
const W = (ref, rev = 0.3, echo = 0) => ({ c: 'w', ref, rev, echo });
const F = (ref) => ({ c: 'f', ref, rev: 0.15, echo: 0 });
const SPEC = {
  pew: W(4, 0.3), zap: W(3.5, 0.25), scatter: W(7, 0.4, 0.2), cannon: W(14, 0.5, 0.6), boom: W(18, 0.6, 0.7), nuke: W(260, 0.7, 0.8),
  thunder: W(140, 0.5, 0.5), rail: W(10, 0.45, 0.5), rocket: W(8, 0.4, 0.2), arc: W(5, 0.3), flame: W(5, 0.3), disc: W(4, 0.3), laser: W(5, 0.3),
  beam: W(8, 0.4), hum: W(3, 0.2), bubble: W(3.5, 0.3), impact: W(4, 0.35), unlock: W(7, 0.45, 0.2), pip: W(3, 0.3), bolt: W(2.5, 0.2), steam: W(3, 0.3),
  roar: W(22, 0.6, 0.6), growl: W(6, 0.35), spit: W(4, 0.3), chomp: W(3, 0.2), thump: W(10, 0.4, 0.2), dig: W(8, 0.4), stagger: W(10, 0.4),
  splash: W(5, 0.3), ice: W(5, 0.4), freeze: W(5, 0.4), fuse: W(3, 0.2), launch: W(120, 0.6, 0.5), whoosh: W(6, 0.3), land: W(3, 0.25), step: W(1.4, 0.2),
  rescue: W(4, 0.3), talk: W(3, 0.2), ability: W(6, 0.3), bounce: W(3, 0.2), drop: W(6, 0.3), siren: W(30, 0.5, 0.3), alert: W(8, 0.3),
  hit: F(5), weak: F(6), crit: F(6), kill: F(6), pop: F(6), shield: F(4), coin: F(3), part: F(3), heal: F(3), capsule: F(5), chest: F(5), card: F(4), ring: F(6),
};
const UI = new Set(['click', 'buy', 'deny', 'swap', 'levelup', 'fanfare', 'mission', 'badge', 'legend', 'combo', 'beep', 'enter', 'exit', 'coin', 'part', 'heal', 'chest', 'card', 'capsule', 'ring', 'alert', 'siren', 'talk']);
// how much the land around answers back: [reverb, echo]
const TERRAIN = { forest: [0.55, 0.15], taiga: [0.5, 0.2], canyon: [0.8, 0.9], spire: [0.6, 0.6], volcano: [0.5, 0.6], glacier: [0.55, 0.8], crater: [0.6, 0.5], marsh: [0.35, 0.1], sea: [0.12, 0.05] };

export class AudioSys {
  constructor() {
    this.ctx = null; this.sfxOn = true; this.musicOn = true;
    this.listener = null; this.last = {}; this.intensity = 0;
    this.eng = null; this.step = 0; this.nextT = 0; this.mood = 'home'; this.amb = null;
    this.samples = {}; this.live = 0; this.foot = 0;
    this.env = { moon: false, night: 0, wind: 0, rain: 0, shore: 0, zone: 'meadow', surface: 'grass', rev: 0.3, echo: 0.2, riding: false };
    this.lv = { x: 0, y: 0, z: 0 }; this.lp = null;                 // listener velocity and last position
    this.fw = { x: 0, y: 0, z: -1 }; this.rt = { x: 1, y: 0, z: 0 };
    this.windK = 0; this.rainK = 0; this.birdT = 3; this.bugT = 1; this.gullT = 9; this.lavaT = 1; this.breath = 0;
    this.engK = 0; this.engType = null;
    // good ears on desktops and strong phones; cheap panning elsewhere
    this.hrtf = (navigator.hardwareConcurrency || 4) >= 6;
  }

  /** must be called from a tap/click */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain(); this.master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
      this.master.connect(comp); comp.connect(ctx.destination);
      this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.4; this.musicBus.connect(this.master);
      const lp = (to) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.5; f.connect(to); return f; };
      this.uiBus = ctx.createGain(); this.uiBus.connect(this.sfxBus);
      this.ownBus = lp(this.sfxBus);                               // what the hero carries: heard through the suit on the Moon
      this.worldBus = lp(this.sfxBus);                             // everything out in the world
      this.ambBus = ctx.createGain(); this.ambBus.connect(this.sfxBus);
      const len = ctx.sampleRate * 2; this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._space(); this._engineInit(); this._ambInit(); this._decode();
      this.nextT = ctx.currentTime + 0.2;
      this.timer = setInterval(() => this._music(), 60);
      this.setEnabled(this.sfxOn, this.musicOn);
    } catch { this.ctx = null; }
  }
  setEnabled(sfx, music) {
    this.sfxOn = sfx; this.musicOn = music;
    if (this.ctx) { this.sfxBus.gain.value = sfx ? 1 : 0; this.musicBus.gain.setTargetAtTime(music ? 0.4 : 0, this.ctx.currentTime, 0.2); }
  }
  suspend(on) { if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }

  /** the recorded sounds of the Sunwake pack */
  _decode() {
    const ctx = this.ctx;
    for (const name in ASSETS.sounds) {
      const buf = ASSETS.sounds[name]; if (!buf || this.samples[name]) continue;
      try { const p = ctx.decodeAudioData(buf.slice(0), (b) => { this.samples[name] = b; }, () => {}); if (p && p.catch) p.catch(() => {}); } catch { /* fall back to the synth */ }
    }
  }
  /** reverb (a generated outdoor impulse response) and a single hillside echo */
  _space() {
    const ctx = this.ctx, sr = ctx.sampleRate, n = Math.floor(sr * 1.7), ir = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lpv = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, early = t < 0.09 ? (Math.random() < 0.012 ? rnd(0.5, 1) : 0) : 0;         // a few sparse early reflections, then a diffuse tail
        const tail = (Math.random() * 2 - 1) * Math.exp(-t * 3.6) * (t < 0.02 ? t / 0.02 : 1);
        const a = 0.2 + 0.75 * Math.min(1, t * 2.2);                                              // the tail darkens as it decays
        lpv += (tail - lpv) * (1 - a * 0.9); d[i] = lpv * 0.9 + early * (ch ? -1 : 1) * 0.5;
      }
    }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir;
    this.revGain = ctx.createGain(); this.revGain.gain.value = 0.3;
    this.reverb.connect(this.revGain); this.revGain.connect(this.sfxBus);
    this.echoIn = ctx.createGain();
    const dl = ctx.createDelay(1.5); dl.delayTime.value = 0.46;
    const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 1500;
    const fb = ctx.createGain(); fb.gain.value = 0.27;
    this.echoGain = ctx.createGain(); this.echoGain.gain.value = 0.2;
    this.echoIn.connect(dl); dl.connect(ef); ef.connect(fb); fb.connect(dl); ef.connect(this.echoGain); this.echoGain.connect(this.sfxBus);
    this.echoDelay = dl;
  }

  // ---------- primitives ----------
  tone(type, f0, f1, dur, vol, when = 0, bus = this.uiBus, attack = 0.005) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
  }
  noise(ftype, f0, f1, dur, vol, when = 0, q = 0.8, bus = this.uiBus, attack = 0) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.Q.value = q; f.frequency.setValueAtTime(Math.max(20, f0), t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    if (attack > 0) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  arp(type, notes, stepDur, noteDur, vol, p = 1, bus = this.uiBus, when = 0) { notes.forEach((n, i) => this.tone(type, NOTE(n) * p, NOTE(n) * p, noteDur, vol, when + i * stepDur, bus)); }
  /** play a decoded recording. Returns false when it is not ready (the caller then synthesises a stand-in) */
  _sample(name, bus, when, rate, vol) {
    const b = this.samples[name]; if (!b) return false;
    const ctx = this.ctx, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g); g.connect(bus); s.start(ctx.currentTime + when);
    return true;
  }

  /** build the path from a source to the ears. Returns { out, dly, p, d } or null when it cannot be heard */
  _route(name, o) {
    const ctx = this.ctx, env = this.env, L = this.listener;
    let v = o.vol ?? 1, p = o.pitch ?? 1, d = 0, dly = 0;
    const at = o.at && L ? o.at : null;
    const spec = at ? (SPEC[name] || W(4)) : null;
    const out = ctx.createGain();
    if (!at) {
      out.gain.value = v;
      out.connect(UI.has(name) ? this.uiBus : this.ownBus);
      if (!UI.has(name) && this.revGain && !env.moon) { const s = ctx.createGain(); s.gain.value = 0.16; out.connect(s); s.connect(this.reverb); }
      return { out, dly: 0, p, d: 0 };
    }
    const dx = at.x - L.x, dy = at.y - L.y, dz = at.z - L.z;
    d = Math.hypot(dx, dy, dz);
    const ref = spec.ref, g = ref / Math.max(ref, d);                    // inverse-distance law
    if (env.moon) {
      // no air: only what travels through the ground reaches your boots, and not from far
      v *= 0.45 * clamp(1 - d / (ref * 6 + 20), 0, 1);
      if (v * g < 0.004) return null;
    } else {
      if (v * g < (spec.c === 'w' && ref >= 14 ? 0.0015 : 0.006)) return null;
      if (this.live > 40 && v * g < 0.08) return null;                  // crowded: let the faint ones go
      if (spec.c === 'w') dly = Math.min(d / SOUND_AIR, 9);             // sound takes its time
      // Doppler: closing speed of listener and source along the line between them
      if (d > 2) {
        const ux = dx / d, uy = dy / d, uz = dz / d, lvr = this.lv.x * ux + this.lv.y * uy + this.lv.z * uz;
        const sv = o.vel ? -(o.vel.x * ux + o.vel.y * uy + o.vel.z * uz) : 0;
        p *= clamp((SOUND_AIR + lvr) / (SOUND_AIR - sv), 0.75, 1.35);
      }
    }
    out.gain.value = v;
    let node = out;
    // air absorption: the highs go first (about 3 dB per 100 m at 4 kHz)
    const cut = env.moon ? 260 : 22000 / (1 + d / 55);
    if (cut < 16000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, cut); f.Q.value = 0.5; node.connect(f); node = f; }
    if (d > 1.2) {
      const pn = ctx.createPanner();
      pn.panningModel = this.hrtf && this.live < 14 ? 'HRTF' : 'equalpower';
      pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.maxDistance = 10000; pn.rolloffFactor = 1;
      if (pn.positionX) { pn.positionX.value = at.x; pn.positionY.value = at.y; pn.positionZ.value = at.z; } else pn.setPosition(at.x, at.y, at.z);
      node.connect(pn); pn.connect(this.worldBus);
    } else node.connect(this.worldBus);
    if (!env.moon) {
      // the reverberant field falls off more slowly than the direct sound, so distant sources sound "far"
      const rs = spec.rev * Math.sqrt(g);
      if (rs > 0.01) { const s = ctx.createGain(); s.gain.value = rs; node.connect(s); s.connect(this.reverb); }
      const es = spec.echo * g;
      if (es > 0.02 && env.echo > 0.05) { const s = ctx.createGain(); s.gain.value = es; node.connect(s); s.connect(this.echoIn); }
    }
    this.live++; setTimeout(() => { this.live--; }, (dly + 1.2) * 1000);
    return { out, dly, p, d };
  }

  // ---------- sound effects ----------
  /** o: { vol, pitch, at: Vector3, vel: Vector3 (source velocity, for Doppler), surface } */
  sfx(name, o = {}) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || -1) < 0.035) return;
    this.last[name] = now;
    const r = this._route(name, o); if (!r) return;
    const { out, dly, p, d } = r, env = this.env;
    const T = (ty, a, b, dur, vol, w = 0, atk) => this.tone(ty, a * p, b * p, dur, vol, w + dly, out, atk);
    const N = (ty, a, b, dur, vol, w = 0, q, atk) => this.noise(ty, a, b, dur, vol, w + dly, q, out, atk);
    const A = (ty, notes, sd, nd, vol) => this.arp(ty, notes, sd, nd, vol, p, out, dly);
    const S = (nm, vol = 1, rate = 1, w = 0) => this._sample(nm, out, w + dly, rate * p, vol);
    const click = (vol = 0.3, w = 0) => N('highpass', 4200, 2600, 0.012, vol, w);          // a latch, a relay, a trigger
    switch (name) {
      // ---- tools ----
      case 'pew': click(0.22); T('square', 980, 300, 0.11, 0.085); T('sine', 1400, 500, 0.08, 0.09); N('bandpass', 1300, 420, 0.07, 0.22, 0.004, 0.9); T('sine', 150, 62, 0.06, 0.22); break;
      case 'zap': click(0.14); T('sawtooth', 1500, 520, 0.06, 0.1); N('highpass', 5200, 3000, 0.03, 0.14); T('sine', 180, 90, 0.04, 0.1); break;
      case 'scatter': N('highpass', 5200, 2400, 0.012, 0.6); N('bandpass', 1800, 420, 0.17, 0.5, 0.002, 0.6); T('sine', 135, 46, 0.16, 0.5); T('square', 520, 140, 0.12, 0.07); click(0.2, 0.2); click(0.16, 0.27); break;
      case 'cannon': N('highpass', 6000, 2400, 0.014, 0.9); N('lowpass', 950, 62, 0.5, 0.85, 0.002); T('sine', 128, 30, 0.42, 0.75, 0.002); N('bandpass', 320, 180, 0.05, 0.3, 0.14, 1.4); N('lowpass', 240, 50, 1.1, 0.25, 0.1, 0.4); break;
      case 'boom': {
        N('highpass', 5600, 1800, 0.018, 0.9); N('lowpass', 1800, 45, 0.95, 0.95, 0.004); T('sine', 86, 24, 0.75, 0.8, 0.004);
        N('lowpass', 210, 38, 1.7, 0.4, 0.08, 0.4);                                         // the ground keeps rolling
        if (d < 70) for (let i = 0, n = 5 + Math.floor(Math.random() * 5); i < n; i++) N('bandpass', rnd(900, 3800), rnd(500, 1500), 0.03, rnd(0.05, 0.16), rnd(0.25, 1.15), 2.5);   // grit coming back down
        break;
      }
      case 'nuke': N('highpass', 5000, 900, 0.05, 0.8); N('lowpass', 1600, 30, 3.4, 0.8, 0.01); T('sine', 62, 18, 3.4, 0.75, 0.01); N('lowpass', 300, 36, 6.0, 0.6, 0.6, 0.4); T('sawtooth', 56, 28, 1.6, 0.25, 0.02); N('lowpass', 160, 30, 4.5, 0.4, 2.2, 0.4); break;
      case 'rail': N('highpass', 8000, 3000, 0.008, 0.8); T('sawtooth', 2400, 160, 0.28, 0.14); N('highpass', 7000, 1500, 0.24, 0.28, 0.004); T('sine', 112, 38, 0.32, 0.5); T('sine', 3200, 3900, 0.5, 0.02, 0.05, 0.2); break;
      case 'hum': T('sawtooth', 210, 230, 0.2, 0.05); T('sine', 1260, 1330, 0.2, 0.05); break;
      case 'rocket': click(0.25); N('bandpass', 400, 2200, 0.45, 0.42, 0.01, 1); T('sawtooth', 160, 420, 0.3, 0.09); N('lowpass', 300, 120, 0.3, 0.3); break;
      case 'arc': for (let i = 0; i < 4; i++) { const f = 1200 + Math.random() * 2600; T('sawtooth', f, f * 0.4, 0.04, 0.07, i * 0.025); } N('highpass', 4000, 9000, 0.12, 0.2); T('sine', 100, 100, 0.12, 0.08); break;
      case 'flame': N('bandpass', 700, 1500, 0.32, 0.34, 0, 0.6, 0.03); N('lowpass', 240, 150, 0.32, 0.3, 0, 0.5, 0.03); break;
      case 'disc': click(0.22); T('triangle', 700, 1500, 0.12, 0.2); T('sine', 1900, 900, 0.2, 0.1, 0.03); N('bandpass', 1100, 2600, 0.14, 0.12, 0, 1.2); break;
      case 'bounce': T('triangle', 1300, 1900, 0.06, 0.1); N('highpass', 3000, 2000, 0.02, 0.1); break;
      case 'laser': T('sawtooth', 720, 210, 0.2, 0.1); N('highpass', 5000, 3000, 0.05, 0.08); break;
      case 'beam': T('sine', 300, 2400, 0.5, 0.14); T('triangle', 600, 3000, 0.5, 0.07); break;
      case 'swap': N('highpass', 2000, 1200, 0.05, 0.22); click(0.2, 0.05); T('triangle', 520, 700, 0.08, 0.08, 0.04); N('bandpass', 700, 500, 0.06, 0.12, 0.09, 2); break;
      // ---- Sunwake recordings (with synthesised stand-ins) ----
      case 'bubble': if (!S('Launch', 0.9, rnd(0.96, 1.05))) { T('sine', 300, 920, 0.12, 0.22); N('bandpass', 900, 2400, 0.14, 0.2, 0, 1.2); } T('sine', 120, 58, 0.07, 0.14); break;
      case 'impact': if (!S('Impact', 0.8)) { N('bandpass', 1500, 320, 0.4, 0.5, 0, 0.7); T('sine', 620, 1500, 0.08, 0.12); } break;
      case 'unlock': if (!S('Unlock', 0.9)) { T('triangle', 196, 196, 0.5, 0.2); A('triangle', [67, 74, 79, 86], 0.1, 0.6, 0.18); N('highpass', 5000, 9000, 0.8, 0.06); } break;
      case 'pip': if (!S('Pip', 0.9)) for (let i = 0; i < 3; i++) T('sine', 1300 + i * 260, 1800 + i * 300, 0.08, 0.12, i * 0.09); break;
      case 'bolt': for (let i = 0; i < 3; i++) { const f = 900 + Math.random() * 700; T('sine', f, f * 1.2, 0.06, 0.2, i * 0.07); T('triangle', f * 2, f * 2.4, 0.05, 0.05, i * 0.07); } break;
      case 'steam': N('highpass', 3800, 6500, 0.55, 0.3, 0, 0.5, 0.03); N('bandpass', 1200, 800, 0.3, 0.12, 0, 0.6, 0.02); break;
      // ---- the body ----
      case 'step': this._step_(o.surface || env.surface, T, N, 1); break;
      case 'land': this._step_(o.surface || env.surface, T, N, 2.6); N('lowpass', 260, 90, 0.14, 0.4); N('highpass', 2600, 1800, 0.05, 0.08, 0.03); break;
      case 'jump':
        if (p > 1.15) { N('bandpass', 600, 2600, 0.2, 0.3, 0, 1.1); T('sine', 160, 90, 0.12, 0.16); }           // second jump: a puff from the boot jets
        else { N('highpass', 1400, 3000, 0.09, 0.1, 0, 0.6, 0.01); N('lowpass', 300, 140, 0.06, 0.22); }       // cloth and a push off the ground
        break;
      case 'hurt': T('sawtooth', 240, 105, 0.22, 0.16); N('lowpass', 900, 200, 0.12, 0.3); T('sine', 90, 50, 0.12, 0.3); break;
      case 'dash': N('bandpass', 500, 3200, 0.2, 0.4, 0, 1.4); T('sine', 300, 760, 0.14, 0.08); break;
      case 'whoosh': N('bandpass', 300, 1800, 0.5, 0.35, 0, 1.2, 0.08); break;
      case 'splash': N('bandpass', 1500, 320, 0.5, 0.5, 0, 0.7); N('lowpass', 300, 90, 0.2, 0.4); for (let i = 0; i < 5; i++) T('sine', rnd(700, 1900), rnd(1200, 2600), 0.03, 0.05, rnd(0.12, 0.55)); break;
      case 'shield': T('sine', 1250, 700, 0.16, 0.16); N('highpass', 5000, 3000, 0.05, 0.08); break;
      // ---- monsters ----
      case 'pop': T('sine', 420, 1150, 0.075, 0.3); N('highpass', 2500, 5000, 0.04, 0.14); N('bandpass', 700, 240, 0.09, 0.2, 0.01, 0.9); break;
      case 'hit': T('square', 330, 190, 0.045, 0.11); N('lowpass', 900, 300, 0.035, 0.24); break;
      case 'weak': T('triangle', 1568, 2093, 0.07, 0.22); T('sine', 2637, 2637, 0.14, 0.16, 0.045); break;
      case 'crit': T('square', 880, 1760, 0.06, 0.1); N('highpass', 4000, 8000, 0.07, 0.22); T('sine', 180, 70, 0.14, 0.4); break;
      case 'kill': T('sine', 240, 60, 0.16, 0.45); N('lowpass', 1400, 200, 0.12, 0.3); break;
      case 'roar': T('sawtooth', 120, 62, 1.0, 0.36); N('lowpass', 520, 120, 1.0, 0.5, 0, 0.8, 0.05); T('square', 61, 40, 1.0, 0.2); N('bandpass', 760, 420, 0.9, 0.3, 0.05, 3, 0.1); T('sine', 44, 30, 1.1, 0.4); break;
      case 'growl': T('sawtooth', 95, 58, 0.45, 0.3); N('bandpass', 520, 300, 0.4, 0.2, 0, 3, 0.04); break;
      case 'spit': N('bandpass', 950, 300, 0.16, 0.5, 0, 2); T('sine', 320, 140, 0.14, 0.14); break;
      case 'chomp': N('highpass', 1800, 900, 0.06, 0.4); T('square', 190, 120, 0.06, 0.14); break;
      case 'thump': T('sine', 120, 42, 0.22, 0.55); N('lowpass', 420, 90, 0.18, 0.45); N('lowpass', 180, 50, 0.6, 0.2, 0.05, 0.4); break;
      case 'dig': N('lowpass', 500, 140, 0.5, 0.55); T('sine', 70, 45, 0.4, 0.3); for (let i = 0; i < 6; i++) N('bandpass', rnd(600, 2000), 500, 0.03, 0.1, rnd(0.05, 0.45), 2); break;
      case 'stagger': T('sawtooth', 330, 70, 0.5, 0.25); N('bandpass', 2500, 400, 0.4, 0.5, 0, 1.5); A('triangle', [88, 84, 79], 0.06, 0.2, 0.14); break;
      // ---- weather ----
      case 'thunder': {
        const far = clamp(d / 700, 0, 1), len = 2.4 + far * 2.6 + Math.random();
        if (d < 260) { N('highpass', 5200, 1500, 0.06, 1.0 * (1 - far)); N('bandpass', 2400, 520, 0.24, 0.8 * (1 - far), 0.012, 0.7); }     // close: the crack of the channel itself
        for (let i = 0, n = 4 + Math.floor(Math.random() * 4); i < n; i++) N('lowpass', rnd(240, 460) - far * 150, 46, rnd(0.9, 2.3), rnd(0.35, 0.75), i ? Math.random() * len * 0.8 : 0.02, 0.4, 0.05);   // then the rolling, as sound from each part of the bolt arrives
        T('sine', 60, 25, len, 0.5, 0.04, 0.08);
        break;
      }
      case 'ice': T('triangle', 2400, 3600, 0.09, 0.12); T('triangle', 3200, 1800, 0.22, 0.1, 0.05); N('highpass', 6000, 3000, 0.18, 0.16); break;
      case 'freeze': T('sine', 1800, 600, 0.35, 0.14); N('highpass', 3000, 7000, 0.3, 0.2); for (let i = 0; i < 5; i++) N('highpass', rnd(4000, 8000), 3000, 0.015, 0.12, rnd(0.05, 0.35)); break;
      // ---- machines ----
      case 'enter': N('lowpass', 420, 160, 0.09, 0.4); click(0.2, 0.05); N('bandpass', 900, 500, 0.08, 0.16, 0.16, 1.5); T('sine', 420, 840, 0.14, 0.06, 0.2); break;     // seat, latch, harness, chime
      case 'exit': click(0.2); N('bandpass', 900, 500, 0.08, 0.16, 0.05, 1.5); N('lowpass', 380, 150, 0.1, 0.35, 0.16); break;
      case 'launch': N('lowpass', 300, 2600, 3.5, 0.9, 0, 0.6, 0.3); T('sawtooth', 50, 140, 3.5, 0.3, 0, 0.3); N('lowpass', 140, 60, 4.5, 0.6, 0, 0.4, 0.5); break;
      case 'drop': T('sine', 1200, 380, 0.6, 0.12); N('bandpass', 2400, 600, 0.6, 0.12, 0, 1.5, 0.05); break;
      case 'siren': for (let i = 0; i < 3; i++) { T('sawtooth', 520, 900, 0.35, 0.07, i * 0.7); T('sawtooth', 900, 520, 0.35, 0.07, i * 0.7 + 0.35); } break;
      case 'fuse': for (let i = 0; i < 4; i++) T('square', 900 + i * 180, 900 + i * 180, 0.05, 0.1, i * 0.11); break;
      case 'beep': T('square', 880, 880, 0.07, 0.1); break;
      case 'alert': T('square', 660, 660, 0.1, 0.1); T('square', 880, 880, 0.14, 0.1, 0.13); break;
      case 'talk': { const f = 520 + Math.random() * 260; T('triangle', f, f * 1.1, 0.05, 0.08); break; }
      case 'ability': T('sine', 440, 1320, 0.3, 0.14); A('triangle', [79, 84, 91], 0.06, 0.22, 0.14); break;
      // ---- rewards and interface: bright, clean, never placed far away ----
      case 'coin': T('triangle', 988, 988, 0.07, 0.17); T('triangle', 1319, 1319, 0.16, 0.17, 0.06); break;
      case 'part': A('triangle', [76, 81, 88], 0.045, 0.1, 0.14); break;
      case 'heal': A('sine', [72, 76, 79], 0.07, 0.18, 0.2); break;
      case 'chest': A('triangle', [72, 76, 79, 84], 0.07, 0.25, 0.2); N('highpass', 3000, 6000, 0.3, 0.08); N('lowpass', 500, 200, 0.08, 0.3); break;
      case 'levelup': A('square', [72, 76, 79, 84, 88], 0.085, 0.3, 0.11); A('triangle', [60, 64, 67, 72, 76], 0.085, 0.4, 0.2); break;
      case 'fanfare': A('triangle', [67, 72, 76, 79, 84], 0.11, 0.5, 0.22); A('square', [55, 60, 64, 67, 72], 0.11, 0.5, 0.08); break;
      case 'mission': A('triangle', [76, 79, 84], 0.09, 0.3, 0.2); break;
      case 'badge': A('sine', [84, 88, 91, 96], 0.06, 0.25, 0.16); break;
      case 'card': T('sine', 880, 1760, 0.35, 0.14); A('triangle', [79, 83, 86, 91], 0.07, 0.3, 0.15); break;
      case 'rescue': A('triangle', [76, 81, 85, 88], 0.07, 0.25, 0.2); break;
      case 'click': T('sine', 720, 900, 0.045, 0.14); break;
      case 'buy': T('triangle', 784, 784, 0.08, 0.18); T('triangle', 1175, 1175, 0.2, 0.18, 0.08); break;
      case 'deny': T('square', 170, 150, 0.16, 0.12); break;
      case 'ring': T('triangle', 1320, 1320, 0.25, 0.16); T('triangle', 1760, 1760, 0.3, 0.14, 0.08); break;
      case 'combo': T('triangle', 660, 1320, 0.14, 0.14); break;
      case 'legend': A('triangle', [72, 79, 84, 88, 91, 96], 0.07, 0.6, 0.2); A('sine', [60, 67, 72], 0.14, 0.8, 0.2); N('highpass', 5000, 9000, 0.7, 0.1); break;
      case 'capsule': N('highpass', 1500, 6000, 0.35, 0.14); A('triangle', [67, 72, 76, 79, 84], 0.06, 0.2, 0.16); break;
    }
  }

  /** one footfall. k: 1 a step, larger for a landing */
  _step_(surface, T, N, k) {
    this.foot ^= 1;
    const j = (this.foot ? 1.05 : 0.95) * rnd(0.93, 1.07), v = Math.min(1.6, k);       // left and right boots never sound identical
    switch (surface) {
      case 'sand': case 'ash': N('bandpass', 900 * j, 420, 0.12, 0.34 * v, 0, 0.5, 0.008); N('lowpass', 260, 110, 0.06, 0.2 * v); break;
      case 'rock': N('lowpass', 760 * j, 240, 0.04, 0.42 * v); N('highpass', 3800 * j, 2400, 0.008, 0.2 * v); N('bandpass', 1500, 900, 0.03, 0.06 * v, 0.02, 3); break;
      case 'wood': T('sine', 196 * j, 118, 0.07, 0.34 * v); N('lowpass', 640 * j, 200, 0.045, 0.34 * v); N('highpass', 3000, 2000, 0.007, 0.14 * v); T('sine', 92 * j, 70, 0.12, 0.14 * v, 0.01); break;      // a hollow deck over water
      case 'metal': N('lowpass', 900 * j, 300, 0.035, 0.34 * v); T('sine', 820 * j, 800 * j, 0.11, 0.04 * v); T('sine', 1930 * j, 1900 * j, 0.07, 0.02 * v); break;
      case 'snow': for (let i = 0; i < 3; i++) N('bandpass', rnd(1500, 2300) * j, 1200, 0.022, 0.26 * v, i * 0.022, 1.6); N('lowpass', 300, 120, 0.07, 0.24 * v); break;                                        // the crunch of packing snow
      case 'water': N('bandpass', 1300 * j, 480, 0.2, 0.36 * v, 0, 0.7, 0.01); N('lowpass', 320, 110, 0.1, 0.24 * v); T('sine', rnd(700, 1400), rnd(1300, 2100), 0.03, 0.05 * v, 0.07); break;
      case 'moon': N('lowpass', 300 * j, 110, 0.07, 0.5 * v); T('sine', 70, 48, 0.08, 0.2 * v); break;                                                                                                         // felt through the boot, not heard through air
      default: N('lowpass', 460 * j, 170, 0.055, 0.34 * v); N('highpass', 3200 * j, 5200, 0.07, 0.07 * v, 0.004, 0.5, 0.01); break;                                                                             // grass: a soft thud and the blades brushing past
    }
  }

  // ---------- engines ----------
  // Each machine is a firing tone (cylinders / blades passing), a chopped band of noise (rotor wash, track links, exhaust pulses),
  // a rush that grows with the square of speed (wind, tyres, wake) and a faint turbine or gearbox whine.
  _engineInit() {
    const ctx = this.ctx, bus = this.ownBus;
    const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
    const src = () => { const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; n.start(0, Math.random()); return n; };
    const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const flt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const o1 = osc('sawtooth', 40), o2 = osc('square', 20), o3 = osc('triangle', 80);
    const g3 = gain(0.4), lp = flt('lowpass', 400, 1.2), g = gain(0);
    const ws = ctx.createWaveShaper(); const curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.4); } ws.curve = curve;
    o1.connect(lp); o2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(ws); ws.connect(g); g.connect(bus);
    const chopF = flt('bandpass', 500, 0.8), chopG = gain(0), lfo = osc('sine', 10), lfoG = gain(0);
    src().connect(chopF); chopF.connect(chopG); chopG.connect(bus); lfo.connect(lfoG); lfoG.connect(chopG.gain);
    const rushF = flt('bandpass', 1200, 0.5), rushG = gain(0); src().connect(rushF); rushF.connect(rushG); rushG.connect(bus);
    const whine = osc('sine', 2000), whineG = gain(0); whine.connect(whineG); whineG.connect(bus);
    this.eng = { o1, o2, o3, lp, g, chopF, chopG, lfo, lfoG, rushF, rushG, whine, whineG };
  }
  /** type: vehicle or null · k: speed ÷ top speed · spool: rotor / engine run-up 0–1 */
  engine(type, k = 0, spool = 1) {
    const e = this.eng; if (!e) return;
    const t = this.ctx.currentTime, set = (param, val, tc = 0.07) => param.setTargetAtTime(val, t, tc);
    if (!type) { set(e.g.gain, 0); set(e.chopG.gain, 0); set(e.lfoG.gain, 0); set(e.rushG.gain, 0); set(e.whineG.gain, 0); this.engType = null; return; }
    // load: accelerating opens the throttle (louder, brighter), coasting closes it
    const load = clamp((k - this.engK) * 30, -1, 1); this.engK += (k - this.engK) * 0.2; this.engType = type;
    const m = this.env.moon ? 0.55 : 1;
    let f, bright, vol, chopHz = 10, chop = 0, chopBand = 500, rush = 0, rushBand = 1200, whine = 0, whineHz = 2000;
    switch (type) {
      case 'buggy': {
        // twin-cylinder four-stroke through four gears: revs climb, the box shifts, revs drop and climb again
        const gr = Math.min(3, Math.floor(k * 4)), rev = gr === 0 ? k * 4 : 0.42 + 0.58 * (k * 4 - gr);
        f = 24 + rev * 84; bright = 380 + rev * 1500 + load * 500; vol = 0.085 * (0.55 + rev * 0.4 + Math.max(0, load) * 0.35);
        chop = 0.04 * (0.4 + rev); chopHz = f * 0.5; chopBand = 420 + rev * 500;                 // exhaust pulses
        rush = 0.11 * k * k; rushBand = 900 + k * 900;                                           // tyres on dirt
        break;
      }
      case 'tank':
        f = 21 + k * 30; bright = 260 + k * 560 + load * 200; vol = 0.13 * (0.7 + k * 0.4 + Math.max(0, load) * 0.3);
        chop = 0.1 * Math.min(1, k * 3); chopHz = 5 + k * 22; chopBand = 1700;                    // track links slapping the sprockets
        rush = 0.05 * k; rushBand = 500; whine = 0.012 * (0.4 + k); whineHz = 950 + k * 700;       // turbocharger
        break;
      case 'heli':
        // two blades at ~380 rpm pass 12.6 times a second: that is the "whop"
        f = 46 + spool * 34; bright = 220 + spool * 380; vol = 0.045 * spool;
        chop = 0.34 * spool * (0.75 + k * 0.5); chopHz = 12.6 * Math.max(0.12, spool); chopBand = 210 + k * 140;
        rush = 0.05 * k * k + 0.03 * spool; rushBand = 1500; whine = 0.016 * spool; whineHz = 1500 + spool * 1900;      // turbine
        break;
      case 'plane':
        // propeller: two blades, 840 → 2550 rpm = 28 → 85 Hz blade-pass
        f = 28 + (0.35 + k * 0.65) * 57; bright = 420 + k * 1300 + load * 300; vol = 0.075 * (0.6 + k * 0.45);
        chop = 0.07; chopHz = f; chopBand = 330 + k * 300;
        rush = 0.2 * k * k; rushBand = 700 + k * 1400;                                            // air over the wings
        break;
      default: // boat: outboard motor and the wake
        f = 30 + k * 66; bright = 340 + k * 1000 + load * 400; vol = 0.07 * (0.6 + k * 0.45 + Math.max(0, load) * 0.3);
        chop = 0.05; chopHz = f * 0.5; chopBand = 600;
        rush = 0.05 + 0.22 * k * k; rushBand = 520 + k * 700;                                     // water along the hull
    }
    set(e.o1.frequency, f); set(e.o2.frequency, f * 0.5); set(e.o3.frequency, f * 2.01);
    set(e.lp.frequency, Math.max(160, bright)); set(e.g.gain, vol * spool * m);
    e.lfo.frequency.setTargetAtTime(Math.max(0.5, chopHz), t, 0.1);
    set(e.chopF.frequency, chopBand); set(e.chopG.gain, chop * 0.5 * m); set(e.lfoG.gain, chop * 0.5 * m);
    set(e.rushF.frequency, rushBand, 0.2); set(e.rushG.gain, this.env.moon ? 0 : rush, 0.2);
    set(e.whine.frequency, whineHz, 0.15); set(e.whineG.gain, whine * m);
  }

  // ---------- the air itself: wind, rain, surf, and on the Moon only your own suit ----------
  _ambInit() {
    const ctx = this.ctx, bus = this.ambBus;
    const mk = (type, freq, q) => { const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; n.connect(f); f.connect(g); g.connect(bus); n.start(0, Math.random()); return { f, g }; };
    const a = (this.amb = { wind: mk('bandpass', 420, 0.7), howl: mk('bandpass', 760, 9), leaves: mk('highpass', 3600, 0.5), rain: mk('highpass', 2600, 0.4), patter: mk('bandpass', 900, 0.6), surf: mk('lowpass', 900, 0.5), hiss: mk('highpass', 2400, 0.4), breath: mk('bandpass', 700, 1.2) });
    // the suit: fans and a pump, only ever heard on the Moon
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 118; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 360; const g = ctx.createGain(); g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(bus); o.start(); a.suit = g;
  }
  ambience(wind = 0, rain = 0) { this.windK = clamp(wind, 0, 1); this.rainK = clamp(rain, 0, 1); }

  /**
   * once a frame. cam: the camera (ears) · env: { moon, night 0–1, shore 0–1, zone, surface, riding }
   */
  update(dt, cam, env) {
    if (env) Object.assign(this.env, env);
    const ctx = this.ctx, e = this.env;
    // listener velocity, for Doppler
    if (cam) {
      const p = cam.position;
      if (this.lp && dt > 0) { const k = Math.min(1, dt * 8); this.lv.x += ((p.x - this.lp.x) / dt - this.lv.x) * k; this.lv.y += ((p.y - this.lp.y) / dt - this.lv.y) * k; this.lv.z += ((p.z - this.lp.z) / dt - this.lv.z) * k; if (Math.hypot(this.lv.x, this.lv.y, this.lv.z) > 400) this.lv.x = this.lv.y = this.lv.z = 0; }
      (this.lp || (this.lp = { x: 0, y: 0, z: 0 })).x = p.x; this.lp.y = p.y; this.lp.z = p.z;
    }
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (cam) {
      const m = cam.matrixWorld.elements, L = ctx.listener, p = cam.position;
      const fx = -m[8], fy = -m[9], fz = -m[10], ux = m[4], uy = m[5], uz = m[6];
      this.fw.x = fx; this.fw.y = fy; this.fw.z = fz; this.rt.x = m[0]; this.rt.y = m[1]; this.rt.z = m[2];
      if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz; }
      else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
    }
    // the space around the listener
    const tr = TERRAIN[e.zone] || [0.3, 0.2];
    e.rev = tr[0]; e.echo = e.moon ? 0 : tr[1];
    this.revGain.gain.setTargetAtTime(e.moon ? 0 : 0.2 + tr[0] * 0.5, t, 0.4);
    this.echoGain.gain.setTargetAtTime(e.moon ? 0 : tr[1] * 0.5, t, 0.4);
    this.worldBus.frequency.setTargetAtTime(e.moon ? 300 : 20000, t, 0.15);
    this.ownBus.frequency.setTargetAtTime(e.moon ? 950 : 20000, t, 0.15);
    // beds
    const a = this.amb, w = e.moon ? 0 : this.windK, r = e.moon ? 0 : this.rainK, air = e.moon ? 0 : 1;
    const gust = 0.75 + 0.25 * Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1.3);
    const speed = Math.min(1, Math.hypot(this.lv.x, this.lv.y, this.lv.z) / 45);            // air rushing past your own ears
    a.wind.g.gain.setTargetAtTime((0.03 + w * 0.17) * gust * air + speed * speed * 0.2 * air, t, 0.5);
    a.wind.f.frequency.setTargetAtTime(300 + w * 520 + Math.sin(t * 0.7) * 120 * w + speed * 500, t, 0.5);
    a.howl.g.gain.setTargetAtTime(Math.max(0, w - 0.55) * 0.09 * gust, t, 0.8);
    a.howl.f.frequency.setTargetAtTime(620 + Math.sin(t * 0.23) * 160 + Math.sin(t * 0.61) * 90, t, 0.6);
    const leafy = e.zone === 'forest' || e.zone === 'meadow' || e.zone === 'taiga' || e.zone === 'marsh' ? 1 : 0.2;
    a.leaves.g.gain.setTargetAtTime((0.006 + w * 0.05) * leafy * gust * air, t, 0.6);
    a.rain.g.gain.setTargetAtTime(r * 0.1, t, 0.8);
    a.patter.g.gain.setTargetAtTime(r * 0.07 * (e.riding ? 1.5 : 1), t, 0.8);               // drops on the canopy when you are in a cab
    // surf: each wave builds, breaks and hisses back down the sand about every seven seconds
    const ph = (t * 0.14) % 1, swell = ph < 0.35 ? ph / 0.35 : Math.exp(-(ph - 0.35) * 5);
    a.surf.g.gain.setTargetAtTime(e.shore * air * (0.03 + swell * 0.13) * (1 + w * 0.6), t, 0.25);
    a.surf.f.frequency.setTargetAtTime(500 + swell * 1300, t, 0.3);
    a.hiss.g.gain.setTargetAtTime(e.shore * air * Math.max(0, ph - 0.35) * Math.exp(-(ph - 0.35) * 4) * 0.2, t, 0.2);
    // Moon: your suit's fans, and your own breathing in the helmet
    a.suit.gain.setTargetAtTime(e.moon ? 0.012 : 0, t, 0.5);
    this.breath += dt * 0.27; const br = Math.sin(this.breath * Math.PI * 2);
    a.breath.g.gain.setTargetAtTime(e.moon ? Math.max(0, br) * 0.035 + Math.max(0, -br) * 0.02 : 0, t, 0.12);
    a.breath.f.frequency.setTargetAtTime(br > 0 ? 900 : 520, t, 0.2);
    if (!this.sfxOn || e.moon) return;
    // wildlife: birds by day where there are trees, crickets at night, gulls along the shore, lava spitting on the ember isle
    const calm = Math.max(0, 1 - w * 1.4 - r * 1.2), day = 1 - e.night, L = this.listener;
    const around = (r0, r1, up) => { const an = Math.random() * 6.283, rr = rnd(r0, r1); return { x: L.x + Math.cos(an) * rr, y: L.y + up, z: L.z + Math.sin(an) * rr }; };
    if (!L) return;
    if (leafy === 1 && (this.birdT -= dt * day * calm) <= 0) { this.birdT = rnd(1.2, 5.5); this._bird(around(12, 45, rnd(3, 11))); }
    if (e.night > 0.5 && e.zone !== 'glacier' && e.zone !== 'volcano' && e.zone !== 'sea' && (this.bugT -= dt * calm) <= 0) { this.bugT = rnd(0.5, 1.4); this._cricket(this.bugAt && Math.random() < 0.8 ? this.bugAt : (this.bugAt = around(6, 22, -1))); }
    if (e.shore > 0.4 && (this.gullT -= dt * day * calm) <= 0) { this.gullT = rnd(7, 19); this._gull(around(25, 80, rnd(10, 30))); }
    if ((e.zone === 'volcano' || e.zone === 'ash') && (this.lavaT -= dt) <= 0) { this.lavaT = rnd(0.25, 1.6); const r2 = this._route('spit', { at: around(8, 40, -1), vol: rnd(0.2, 0.5) }); if (r2) { this.noise('bandpass', rnd(600, 2600), 400, 0.03, 0.5, r2.dly, 2.5, r2.out); if (Math.random() < 0.3) this.noise('lowpass', 300, 80, 0.5, 0.5, r2.dly, 0.5, r2.out); } }
  }
  _bird(at) {
    const r = this._route('talk', { at, vol: rnd(0.25, 0.6) }); if (!r) return;
    const kind = Math.floor(Math.random() * 3), base = rnd(2600, 4200);
    if (kind === 0) for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) this.tone('sine', base, base * rnd(1.15, 1.5), 0.07, 0.2, r.dly + i * 0.11, r.out, 0.01);          // rising chips
    else if (kind === 1) for (let i = 0, n = 5 + Math.floor(Math.random() * 6); i < n; i++) this.tone('sine', base * (i % 2 ? 1.18 : 1), base * (i % 2 ? 1 : 1.18), 0.045, 0.16, r.dly + i * 0.055, r.out, 0.008);   // a trill
    else { this.tone('sine', base * 1.3, base * 0.8, 0.22, 0.2, r.dly, r.out, 0.02); this.tone('sine', base * 0.8, base * 1.1, 0.16, 0.18, r.dly + 0.26, r.out, 0.02); }                // a two-note whistle
  }
  _cricket(at) {
    const r = this._route('talk', { at, vol: rnd(0.12, 0.25) }); if (!r) return;
    const f = rnd(4100, 4700);
    for (let i = 0; i < 3; i++) this.tone('sine', f, f, 0.02, 0.2, r.dly + i * 0.034, r.out, 0.004);
  }
  _gull(at) {
    const r = this._route('roar', { at, vol: rnd(0.08, 0.2) }); if (!r) return;
    for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) { const w = r.dly + i * 0.33; this.tone('sawtooth', 1500, 950, 0.24, 0.12, w, r.out, 0.03); this.tone('sine', 2900, 1900, 0.24, 0.1, w, r.out, 0.03); }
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
