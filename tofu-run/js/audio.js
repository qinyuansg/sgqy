// ─────────────────────────────────────────────────────────────
// audio.js — what a skier hears.
//
//   the wind     two streams of turbulence, one at each ear,
//                louder and brighter with the speed of the air
//   the skis     one voice each: hiss when they glide, a rip on
//                the edge, a scrape when they slip, a chatter on
//                ice, a soft "fff" in powder — and the buzz of
//                crossing the ridges of a groomed piste, whose
//                pitch is speed × sine of the angle ÷ 3.4 cm
//   the body     clothes flapping, breath, boots, poles, falls
//   the others   skis and boards of whoever is near, on the
//                right side and duller when they are behind
//   the place    trees in the wind, the gondola, a church bell
//   the band     a pad and a plucked string that step back as
//                you get faster and come forward in the air
//
// Everything that sounds all the time is made of nodes built
// once; everything that sounds once is a clip from sounds.js.
// ─────────────────────────────────────────────────────────────
import { PHYS, REAL, clamp, damp, lerp, smoothstep } from './config.js';
import { LIFT, liftTowerZ } from './terrain.js';
import { RATE, LOOPS, pieces } from './sounds.js';

const TAU = Math.PI * 2, C = 328;                       // m/s, sound in air of −5 °C
const dB = x => Math.pow(10, x / 20), rnd = Math.random, spread = () => rnd() * 2 - 1;
const note = m => 440 * Math.pow(2, (m - 69) / 12);

//   wind, gusts (m/s) · trees soughing · echo of the surroundings · how fresh the corduroy is (all 0 … 1)
const PLACES = [
  { wind: 4.5, gust: 5.0, trees: 0.20, echo: 0.10, fresh: 0.95 },    // the ridge at dawn
  { wind: 2.5, gust: 2.5, trees: 0.30, echo: 0.20, fresh: 0.60 },    // the wide bowl at noon
  { wind: 1.2, gust: 1.6, trees: 1.00, echo: 0.45, fresh: 0.35 },    // the forest
  { wind: 0.8, gust: 1.0, trees: 0.40, echo: 0.65, fresh: 0.30 },    // between the houses
  { wind: 0.6, gust: 0.8, trees: 0.45, echo: 0.30, fresh: 1.00 },    // a cold, still night on a new piste
];

// the band, in G: one bar each — a low note, and the four of the pad (MIDI numbers)
const SONG = [
  [43, 55, 62, 69, 71], [40, 55, 62, 66, 71], [48, 55, 62, 64, 71], [50, 57, 62, 64, 66],
  [47, 55, 62, 67, 71], [48, 55, 60, 64, 71], [45, 55, 60, 64, 74], [50, 57, 62, 67, 69],
  [40, 55, 62, 66, 71], [47, 57, 62, 66, 69], [48, 55, 62, 64, 71], [43, 55, 62, 67, 71],
  [45, 55, 60, 64, 71], [47, 57, 62, 66, 69], [48, 55, 59, 64, 66], [50, 57, 62, 66, 69],
];
const SCALE = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83];  // the tune: G pentatonic
const BEAT = 60 / 72, STEP = BEAT / 4;
const UP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];          // the same scale, for rewards that climb

// ---------- small tools ----------
// Filters, panners and gains work out their settings once per block instead of once per sample: half the price.
const calm = p => { try { p.automationRate = 'k-rate'; } catch (e) { /* older engines do as they like */ } return p; };
// a change of less than one per cent is not worth a message to the audio thread
function set(p, v, t, tc) {
  if (p._v !== undefined && Math.abs(v - p._v) <= Math.max(1e-4, Math.abs(p._v) * 0.01)) return;
  p._v = v;
  p.setTargetAtTime(v, t, tc);
}

class Kit {
  constructor(ctx) { this.ctx = ctx; this.top = ctx.sampleRate * 0.45; }
  gain(v = 0, fast = false) { const g = this.ctx.createGain(); g.gain.value = v; if (!fast) calm(g.gain); return g; }
  filter(type, f, q, db) {
    const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, this.top);
    if (q !== undefined) b.Q.value = q; if (db !== undefined) b.gain.value = db;
    calm(b.frequency); calm(b.Q); calm(b.gain); calm(b.detune);
    return b;
  }
  loop(buffer) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(0, rnd() * buffer.duration * 0.9); return s; }
  pan(p = 0) {
    if (!this.ctx.createStereoPanner) return this.gain(1);
    const n = this.ctx.createStereoPanner(); n.pan.value = p; calm(n.pan); return n;
  }
  // a wave of short pulses: n overtones, each 1/k^soft as strong
  pulse(f, n, soft) {
    const re = new Float32Array(n + 1), im = new Float32Array(n + 1), o = this.ctx.createOscillator();
    for (let k = 1; k <= n; k++) re[k] = 1 / Math.pow(k, soft);
    o.setPeriodicWave(this.ctx.createPeriodicWave(re, im)); o.frequency.value = f; calm(o.frequency); o.start();
    return o;
  }
  // chain nodes: a → b → c …
  wire(...n) { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; }
}

// ---------- the wind at both ears ----------
class Wind {
  constructor(K, B, out) {
    const both = K.ctx.createChannelMerger(2);
    this.ears = ['pinkA', 'pinkB'].map((name, i) => {
      const src = K.loop(B[name]), low = K.filter('lowpass', 300, 0.6), high = K.filter('bandpass', 1200, 0.9), airy = K.gain(), ear = K.gain(0, true);
      const shake = K.loop(B[i ? 'lfoB' : 'lfoA']), depth = K.gain();
      K.wire(src, low, ear); K.wire(src, high, airy, ear); K.wire(shake, depth).connect(ear.gain);
      ear.connect(both, 0, i);
      return { low, high, airy, ear, shake, depth };
    });
    both.connect(out);
  }

  // v: m/s of the air; tuck 0 … 1; side: angle it comes from (+ from the left); phones: a full range of tones can be heard
  set(v, tuck, side, phones, t, tc) {
    v = clamp(v, 0, 45);
    const vl = v <= 30 ? v : 30 + (v - 30) * 0.5, A = 0.40 * Math.pow(vl / 20, 1.5) * (1 - 0.3 * tuck) * (phones ? 1 : 0.8);
    const fc = (40 + 14 * v) * (1 - 0.1 * tuck) * (phones ? 1 : 2.5), airy = phones ? 0.25 * smoothstep(6, 25, v) : 0.9 * smoothstep(2, 14, v);
    const turn = Math.sin(side), rough = (0.12 + 0.30 * smoothstep(12, 35, v)) * (1 - 0.5 * tuck);
    for (let i = 0; i < 2; i++) {
      const e = this.ears[i], lee = i ? turn : -turn, g = A * dB(lee > 0 ? 4 * lee : 2 * lee);    // the ear out of the wind hears it loudest
      set(e.ear.gain, g, t, tc); set(e.depth.gain, g * rough, t, tc); set(e.shake.playbackRate, clamp(v / 12, 0.3, 3.5) * (i ? 1.13 : 1), t, tc);
      set(e.low.frequency, fc * (lee > 0 ? 1 - 0.2 * lee : 1 - 0.15 * lee), t, tc); set(e.high.frequency, 500 + 45 * v, t, tc); set(e.airy.gain, airy, t, tc);
    }
  }
}

// ---------- one ski ----------
class Ski {
  constructor(K, B, out, pan) {
    const N = this.N = {
      gate: K.gain(1), body: K.filter('bandpass', 1500, 0.8), bodyG: K.gain(), hiss: K.filter('bandpass', 4000, 0.7), hissG: K.gain(), soft: K.filter('lowpass', 900, 0.5), softG: K.gain(),
      ridge: K.filter('peaking', 300, 4, 0), snow: K.filter('lowpass', 14000, 0.5), touch: K.gain(1, true), pan: K.pan(pan),
      cord: K.pulse(100, 8, 1), cordG: K.gain(), chat: K.pulse(24, 8, 0), chatG: K.gain(), gritG: K.gain(),
    };
    // the gate comes first: behind it everything rests while the ski is off the snow
    const src = K.loop(B.white);
    K.wire(src, N.gate, N.body, N.bodyG, N.ridge); K.wire(N.gate, N.hiss, N.hissG, N.ridge); K.wire(N.gate, N.soft, N.softG, N.ridge);
    K.wire(N.ridge, N.snow, N.touch, N.pan, out);
    K.wire(N.cord, N.cordG).connect(N.touch.gain); K.wire(N.chat, N.chatG).connect(N.touch.gain); K.wire(K.loop(B.grit), N.gritG).connect(N.touch.gain);
    this.j = 0;
  }

  // v m/s; load on this ski in g; edge 0 … 1; slip m/s across the ski; h hardness, soft 0 … 1 (powder), cord 0 … 1 (fresh
  // corduroy); across: sine of the angle between the way it goes and the ridges; tcg: how quickly it touches down or leaves
  set(v, load, edge, slip, h, soft, cord, across, wide, t, tc, tcg) {
    const N = this.N, on = load > 0.02 && v > 0.3;
    set(N.gate.gain, on ? 1 : 0, t, tcg);
    if (!on) return;
    load = Math.min(load, 3); v = Math.min(v, 45);
    const k = Math.pow(v / 20, 0.8), skid = clamp(slip / 4, 0, 1), ice = smoothstep(0.75, 1, h);
    set(N.hissG.gain, 0.075 * k * Math.pow(load, 0.3) * (0.5 + 0.8 * h) * (1 - 0.8 * soft) * (1 - 0.5 * edge), t, tc);
    set(N.bodyG.gain, 0.29 * k * Math.pow(load, 0.7) * (edge * (1 - skid) + 1.6 * skid) * (0.6 + 0.6 * h) * (1 - 0.5 * soft), t, tc);
    set(N.softG.gain, 0.32 * k * Math.sqrt(load) * soft, t, tc);
    set(N.hiss.frequency, (2200 + 90 * v) * (0.8 + 0.5 * h), t, tc);
    set(N.body.frequency, (500 + 40 * v) * (0.7 + h) * (1 + 0.5 * skid), t, tc); set(N.body.Q, 0.8 + 2.2 * ice, t, tc);
    set(N.soft.frequency, 500 + 25 * v, t, tc); set(N.snow.frequency, lerp(14000, 1700, soft), t, tc);
    this.j += (spread() - this.j) * 0.25;                          // no two ridges are quite the same
    const fr = clamp(v * across / REAL.corduroyPitch, 8, 2000), ribs = cord * (1 - soft) * (1 - ice) * smoothstep(0.03, 0.25, across) * (1 - 0.6 * skid);
    set(N.cord.frequency, fr * (1 + 0.05 * this.j), t, tc); set(N.cordG.gain, 0.8 * ribs * (1 - smoothstep(250, 600, fr)), t, tc);
    set(N.ridge.frequency, fr, t, tc); set(N.ridge.gain, 9 * ribs, t, tc);
    set(N.chat.frequency, (22 + 8 * clamp(v / 30, 0, 1)) * (1 + 0.1 * this.j), t, tc);
    set(N.chatG.gain, 0.9 * ice * smoothstep(0.3, 1, edge + skid) * smoothstep(0.8, 2, load * clamp(v / 15, 0, 1.5)), t, tc);
    set(N.gritG.gain, 0.45 * skid * (1 - 0.5 * soft), t, tc);
    if (N.pan.pan) set(N.pan.pan, wide, t, 0.1);
  }
}

// ---------- hood and sleeves ----------
class Cloth {
  constructor(K, B, out) {
    this.sides = [-0.55, 0.55].map((p, i) => {
      const gate = K.gain(), band = K.filter('bandpass', 2000, 0.8), am = K.gain(0.35, true), flap = K.pulse(20, 6, 0), depth = K.gain(0.65);
      K.wire(K.loop(B.white), gate, band, am, K.pan(p), out); K.wire(flap, depth).connect(am.gain);
      return { gate, band, flap, k: i ? 1.17 : 1, j: 0 };
    });
  }
  set(v, tuck, t, tc) {
    v = clamp(v, 0, 45);
    const a = 0.10 * Math.pow(v / 20, 2.2) * (1 - 0.75 * tuck) * smoothstep(5, 9, v);
    for (const s of this.sides) {
      set(s.gate.gain, a, t, tc);
      if (a < 1e-4) continue;
      s.j += (spread() - s.j) * 0.4;
      set(s.band.frequency, 1800 + 30 * v, t, tc); set(s.flap.frequency, (10 + 0.9 * v) * s.k * (1 + 0.2 * s.j), t, tc);
    }
  }
}

// ---------- breath ----------
class Breath {
  constructor(K, B, out) {
    this.gate = K.gain(); this.a = K.filter('bandpass', 650, 1.6); this.b = K.filter('bandpass', 1700, 2.5);
    K.wire(K.loop(B.pinkA), this.gate, this.a, out); K.wire(this.gate, this.b, K.gain(0.7), out);
    this.next = 0;
  }
  // in … out …, planned a little ahead
  run(t, effort, loud) {
    if (this.next < t) this.next = t + 0.05;
    while (this.next < t + 0.25) {
      const T = 60 / lerp(14, 46, effort), A = 0.48 * (0.25 + 0.75 * effort) * loud, g = this.gate.gain, n = this.next, e = n + 0.42 * T;
      if (A > 0.004) {
        this.a.frequency.setValueAtTime(1100, n); this.b.frequency.setValueAtTime(2400, n);
        g.setTargetAtTime(A * 0.6, n, 0.10 * T); g.setTargetAtTime(0, n + 0.28 * T, 0.048 * T);
        this.a.frequency.setValueAtTime(650, e); this.b.frequency.setValueAtTime(1700, e);
        g.setTargetAtTime(A, e, 0.06 * T); g.setTargetAtTime(0, e + 0.225 * T, 0.10 * T);
      }
      this.next += T;
    }
  }
}

// ---------- somebody else's skis, or board ----------
class Other {
  constructor(K, B, out) {
    this.gate = K.gain(); this.band = K.filter('bandpass', 1500, 0.8); this.far = K.filter('lowpass', 16000, 0.5); this.pan = K.pan();
    K.wire(K.loop(B.white), this.gate, this.band, this.far, this.pan, out);
    this.who = null; this.d = 0; this.close = 0;
  }
  off(t) { set(this.gate.gain, 0, t, 0.06); this.who = null; }
  // who; where: right and behind (m); v: their speed; a: how loud at `ref` metres; low: pitch of the thing
  set(who, right, back, v, a, ref, low, dt, t, tc) {
    const d = Math.max(0.5, Math.hypot(right, back)), behind = clamp(back / d, 0, 1);
    if (this.who !== who) { this.who = who; this.close = 0; } else if (dt > 0) this.close += (clamp((this.d - d) / dt, -40, 40) - this.close) * damp(20, dt);
    this.d = d;
    set(this.band.frequency, (500 + 40 * v) * 1.2 * low * clamp(C / (C - this.close), 0.8, 1.25), t, tc);
    if (this.pan.pan) set(this.pan.pan, clamp(right / d, -1, 1) * (1 - 0.25 * behind), t, tc);
    set(this.far.frequency, clamp(20000 / (1 + d / 25), 700, 16000) * (1 - 0.55 * behind), t, tc);
    set(this.gate.gain, a * Math.pow(clamp(v, 0, 40) / 20, 0.8) * ref / Math.max(ref, d) * dB(-2 * behind), t, tc);
  }
}

// ─────────────────────────────────────────────────────────────
export class AudioSys {
  constructor() {
    this.ctx = null; this.muted = this.held = false; this.sfxOn = this.musicOn = true; this.phones = false;
    this.raw = {}; this.clips = {}; this.todo = pieces();
    this.gust = 0; this.gustTo = 0; this.gustT = 0; this.effort = 0.2; this.near = 0; this.beatT = 0;
    this.quiet = 0; this.wasEdge = 0; this.dug = 0; this.lift = [0, 0];
    this.next = 0; this.step = 0; this.bar = 0; this.tune = 4; this.level = 0; this.flowing = 0;
  }

  // Work out a few more sounds, for about `ms` milliseconds. Called while nothing much is going on.
  prepare(ms = 5) {
    if (!this.todo) return true;
    const t0 = performance.now();
    do {
      const n = this.todo.next();
      if (n.done) { this.todo = null; break; }
      const [name, v, make] = n.value, d = make();
      if (name in LOOPS) this.raw[name] = d;
      else { (this.raw[name] ??= [])[v] = d; if (this.ctx) this._clip(name, v, d); }
    } while (performance.now() - t0 < ms);
    if (this.ctx && !this.wind) this._build();
    return !this.todo;
  }

  _clip(name, v, d) { const b = this.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); (this.clips[name] ??= [])[v] = b; }

  // Has to be called from a touch or a key: no page may make a sound before that.
  ensure() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.held) this._wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // keep to the mute switch, and let the player's own music play on
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* not on this system */ }
    this.ctx = new AC({ latencyHint: 'interactive' });
    if (this.ctx.state !== 'running') this._wake();
    for (const k in this.raw) if (!(k in LOOPS)) this.raw[k].forEach((d, v) => this._clip(k, v, d));
    this._build();
  }

  // After a phone call or another app iOS leaves the sound "interrupted"; now and then it does not come back at all.
  _wake() {
    const ctx = this.ctx;
    ctx.resume?.()?.then(() => {
      const t = ctx.currentTime;
      setTimeout(() => {
        if (this.ctx !== ctx || this.held || document.hidden || ctx.currentTime > t || ctx.state !== 'running') return;
        ctx.close?.().catch(() => {}); this.ctx = null; this.wind = null; this.clips = {}; this.ensure();
      }, 700);
    }).catch(() => {});
  }

  // ---------- the wiring ----------
  _build() {
    if (Object.keys(LOOPS).some(k => !this.raw[k])) return;       // the noise is not ready yet
    const ctx = this.ctx, K = this.K = new Kit(ctx), B = {};
    for (const k in LOOPS) { const d = this.raw[k], b = B[k] = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); }

    // own (body and skis), act (single noises), air, far (the world, through the ear pads) → head (snow in the ears) → sum ← ui, band
    this.master = K.gain(0); this.sfx = K.gain(this.sfxOn ? 1 : 0); this.uiG = K.gain(this.sfxOn ? 1 : 0); this.music = K.gain(this.musicOn ? 1 : 0);
    this.own = K.gain(1); this.act = K.gain(1); this.cue = K.gain(1); this.air = K.gain(1); this.far = K.gain(1); this.head = K.filter('lowpass', 20000, 0.5);
    this.bass = K.filter('highpass', this.phones ? 30 : 180, 0.7);
    const pads = K.filter('highshelf', 3000, undefined, -6), lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    K.wire(this.own, this.head); K.wire(this.act, this.own); K.wire(this.cue, this.uiG); K.wire(this.air, this.head); K.wire(this.far, pads, this.head);
    K.wire(this.head, this.sfx, this.bass); this.uiG.connect(this.bass); this.music.connect(this.bass);
    K.wire(this.bass, lim, K.gain(0.84), this.master, ctx.destination);        // 0.84 takes back what the limiter adds
    // trunks, rocks and walls answer: two late, dull copies
    this.echo = K.gain(); const dull = K.filter('lowpass', 2500, 0.5), back = K.gain(0.3), two = ctx.createChannelMerger(2);
    this.own.connect(this.echo); pads.connect(this.echo); this.echo.connect(dull);
    [0.137, 0.211].forEach((s, i) => { const d = ctx.createDelay(0.5); d.delayTime.value = s; dull.connect(d); d.connect(two, 0, i); if (!i) K.wire(d, back, dull); });
    two.connect(this.head);

    this.wind = new Wind(K, B, this.air);
    this.skis = [new Ski(K, B, this.own, -0.3), new Ski(K, B, this.own, 0.3)];
    this.cloth = new Cloth(K, B, this.own);
    this.breath = new Breath(K, B, this.own);
    this.rook = new Other(K, B, this.far);
    this.others = [0, 1, 2].map(() => new Other(K, B, this.far));

    // the trees, or the open mountain: two streams that swell with the gusts
    const both = ctx.createChannelMerger(2);
    this.trees = ['pinkB', 'pinkA'].map((k, i) => { const g = K.gain(), f = K.filter('bandpass', 700, 0.6); K.wire(K.loop(B[k]), g, f).connect(both, 0, i); return { g, f }; });
    both.connect(this.far);

    // the rope of the gondola
    this.hum = K.gain(); this.humPan = K.pan();
    [[100, 1], [200, 0.6], [300, 0.35], [400, 0.15]].forEach(([f, a]) => { const o = ctx.createOscillator(); o.frequency.value = f; K.wire(o, K.gain(a), this.hum); o.start(); });
    K.wire(this.hum, this.humPan, this.far);

    // the band: two pads that take turns
    this.tone = K.filter('lowpass', 1500, 0.5); this.padG = K.gain(1); this.pluckG = K.gain(1);
    K.wire(this.padG, this.tone, this.music); K.wire(this.pluckG, this.music);
    this.pads = [0, 1].map(() => { const g = K.gain(); g.connect(this.padG); return { g, o: [0, 1, 2, 3].map(i => { const o = ctx.createOscillator(); o.type = 'triangle'; o.detune.value = [-4, 3, -2, 5][i]; K.wire(o, K.gain([0.30, 0.26, 0.20, 0.16][i]), g); o.start(); return o; }) }; });

    this.next = 0; this.breath.next = 0;
    this._level(0.4);
  }

  get on() { return !!this.wind && !this.muted && !this.held && (this.offline || this.ctx.state === 'running'); }

  // ---------- volume ----------
  _level(tc = 0.05) { if (this.wind) this.master.gain.setTargetAtTime(this.muted || this.held ? 0 : 1, this.ctx.currentTime, tc); }
  setMuted(m) { this.muted = m; this._level(); }
  setSfx(on) { this.sfxOn = on; if (this.wind) for (const g of [this.sfx, this.uiG]) g.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05); }
  setMusic(on) { this.musicOn = on; if (this.wind) this.music.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.2); }
  // Headphones carry the low half of the wind and the thud of a landing; the speaker of a phone does not, and gets a mix of its own.
  setPhones(on) { this.phones = on; if (this.wind) this.bass.frequency.setTargetAtTime(on ? 30 : 180, this.ctx.currentTime, 0.1); }

  // Silence while the game is paused or in the background. It fades: cutting it off would click.
  hold(on) {
    this.held = on;
    if (!this.ctx) return;
    if (!on) { this._wake(); this._level(0.08); return; }
    this._level(0.012);
    if (document.hidden) this.ctx.suspend(); else setTimeout(() => { if (this.held) this.ctx?.suspend(); }, 80);
  }

  // ---------- one clip ----------
  // g loudness, r speed (and pitch), p −1 left … 1 right, at seconds from now, low: how dull (Hz), v: which variant
  hit(name, { g = 1, r = 1, p = 0, at = 0, low = 0, bus = this.act, v = -1 } = {}) {
    const list = this.clips[name];
    if (!list || !this.on || g < 0.002) return;
    const ctx = this.ctx, s = ctx.createBufferSource(), G = ctx.createGain();
    s.buffer = list[v >= 0 ? v % list.length : Math.floor(rnd() * list.length)] ?? list[0]; s.playbackRate.value = r; G.gain.value = g;
    let n = s;
    if (low) { const f = this.K.filter('lowpass', low, 0.5); n.connect(f); n = f; }
    n.connect(G); n = G;
    if (p && ctx.createStereoPanner) { const q = ctx.createStereoPanner(); q.pan.value = clamp(p, -1, 1); n.connect(q); n = q; }
    n.connect(bus); s.start(ctx.currentTime + at);
  }
  _bar(semi, g, at = 0, p = 0) { this.hit('bar', { r: Math.pow(2, semi / 12), g, at, p, bus: this.cue }); }

  // ears full of snow for a moment, from `at` for `s` seconds
  _muffle(f, at, s) {
    if (!this.on) return;
    const q = this.head.frequency, t = this.ctx.currentTime + at;
    q.setTargetAtTime(f, t, 0.012); q.setTargetAtTime(20000, t + s, 0.10);
  }

  // ---------- every frame ----------
  update(dt, S) {
    this.S = S;
    if (!this.on || !(dt > 0)) return;
    const t = this.ctx.currentTime, tc = 0.045, a = PLACES[S.zone.ia], b = PLACES[S.zone.ib], k = S.zone.k, P = f => lerp(a[f], b[f], k);
    const fell = S.state === 'crash', v = fell ? S.tumble : S.moving ? S.speed : 0, over = S.state === 'gameover' || S.state === 'menu' || S.state === 'countdown';

    // gusts come and go
    this.gustT -= dt;
    if (this.gustT <= 0) { this.gustTo = this.gustTo > 0.4 ? rnd() * 0.25 : 0.5 + 0.5 * rnd(); this.gustT = this.gustTo > 0.4 ? 1.5 + rnd() * 2 : 4 + rnd() * 8; }
    this.gust += (this.gustTo - this.gust) * damp(this.gustTo > this.gust ? 0.9 : 0.45, dt);
    const blow = P('wind') + P('gust') * this.gust, tuck = S.boosting ? 1 : S.tuck ? 0.85 : 0;
    this.wind.set(Math.sqrt(v * v + blow * blow + v * blow * 0.5) * (S.inHead ? 1.05 : 1), tuck, (S.spin || 0) + S.slip * 0.4 + 0.12 * Math.sin(t * 0.7), this.phones, t, tc);
    this.cloth.set(Math.hypot(v, blow * 0.7), tuck, t, tc);

    // the skis
    const n = S.load / (PHYS.mass * PHYS.g), edge = smoothstep(0.08, 0.6, Math.atan(Math.abs(S.carve))), out = 0.5 + 0.35 * edge, soft = clamp(S.sink / 0.085, 0, 1);
    let l = 0, r = 0, slip = v * Math.abs(Math.sin(S.slip)), eL = edge, eR = edge;
    if (fell) { l = r = v > 0.5 ? 0.5 : 0; slip = Math.min(v * 0.4, 5); }                    // a body sliding on its back
    else if (S.moving && S.contact) {
      l = n * (S.edge > 0 ? out : 1 - out); r = n - l;
      if (S.push > 0.6 && v < 10) { const w = 0.5 + 0.5 * S.stride; l = n * w; r = n * (1 - w); eL = w; eR = 1 - w; slip = Math.max(slip, 1.4); }   // skating off: one ski, then the other
    }
    const h = clamp(0.5 + 0.5 * S.hard - 0.4 * soft, 0, 1), cord = S.groomed * P('fresh'), across = Math.abs(Math.sin(S.heading - S.course)), wide = S.inHead ? 0.45 : 0.3;
    const tcg = clamp(REAL.skiLength / Math.max(v, 1), 0.04, 0.2) / 3;
    this.skis[0].set(v, l, eL, slip, h, fell ? Math.max(soft, 0.6) : soft, cord, across, -wide, t, tc, tcg);
    this.skis[1].set(v, r, eR, slip, h, fell ? Math.max(soft, 0.6) : soft, cord, across, wide, t, tc, tcg);

    // poles go in when the picture shows it; boots creak now and then as the weight changes sides
    const q = S.stance;
    if (q && S.moving) {
      if (q.plantT < this.lastPlant) this._pole(q.plantS * 0.35, 0.16);
      this.lastPlant = q.plantT;
      const dig = q.push > 0.4 && S.push > 0.6 ? 1 - Math.cos(q.phase * TAU) > 1.2 : false;
      if (dig && !this.dug) { this._pole(-0.4, 0.14); this._pole(0.4, 0.14, 0.012); }
      this.dug = dig;
    }
    const side = S.edge > 0.35 ? 1 : S.edge < -0.35 ? -1 : 0;
    if (side && side !== this.wasEdge) { if (this.wasEdge && S.contact && v < 24 && rnd() < 0.3) this.hit('creak', { g: 0.05 + 0.05 * rnd(), r: 0.9 + 0.2 * rnd(), p: side * 0.2 }); this.wasEdge = side; }

    // breath: harder after hard turns; the wind drowns it from walking pace on
    const want = clamp(0.2 + 0.5 * (n * (S.moving && S.contact ? 1 : 0) - 1) + (S.push > 0.6 && S.moving ? 0.6 : 0) + (fell || S.state === 'gameover' && this.after > 0 ? 0.8 : 0), 0.08, 1);
    this.effort += (want - this.effort) * damp(want > this.effort ? 0.3 : 0.07, dt);
    this.after = Math.max(0, (this.after ?? 0) - dt);
    this.breath.run(t, this.effort, t < this.quiet || S.state === 'menu' ? 0 : (1 - smoothstep(4, 14, v)) * (S.state === 'gameover' ? 0.55 * smoothstep(0, 4, this.after) : 1));

    // what sounds once has to be heard over all this: it grows with the speed
    const din = smoothstep(7, 30, v);
    set(this.act.gain, 1 + 0.7 * din, t, 0.1); set(this.cue.gain, 1 + 1.5 * din, t, 0.1);

    this._world(dt, S, P, v, t, tc);
    this._band(dt, S, v, over, fell, t);
  }

  _pole(p, g, at = 0) { const S = this.S; this.hit('pole', { g: g * (0.75 + 0.5 * rnd()) * (0.6 + 0.6 * S.hard), r: 0.92 + 0.16 * rnd(), p, at, low: S.sink > 0.03 ? 1400 : 0 }); }

  // ---------- what is around ----------
  _world(dt, S, P, v, t, tc) {
    // the rider's ears, turned the way the picture is
    const m = S.camera.matrixWorld.elements, rl = Math.hypot(m[0], m[2]) || 1, rx = m[0] / rl, rz = m[2] / rl, x0 = S.x, z0 = S.z, place = this.place ??= [0, 0];
    const at = (x, z) => { const dx = x - x0, dz = z - z0; place[0] = dx * rx + dz * rz; place[1] = -dx * rz + dz * rx; return Math.hypot(dx, dz); };

    set(this.echo.gain, 0.16 * P('echo'), t, 0.3);
    const gone = S.state === 'crash' ? 0.5 : 1, sough = (0.05 + 0.24 * P('trees')) * (0.25 + 0.75 * this.gust) * gone;
    set(this.trees[0].g.gain, sough, t, 0.4); set(this.trees[1].g.gain, sough * (0.8 + 0.2 * Math.sin(t * 0.31)), t, 0.4);
    const f = 420 + 380 * P('trees') + 300 * this.gust; set(this.trees[0].f.frequency, f, t, 0.4); set(this.trees[1].f.frequency, f * 1.12, t, 0.4);

    // Rook: a board is one wide ski, louder on the heel side. You hear him before you see him.
    const R = S.rival, moving = S.moving || S.state === 'crash';
    if (moving && R.speed > 1 && Math.abs(R.gap) < 60) {
      at(R.x, R.z);
      const heel = R.side < 0 ? 1.4 : 1;
      this.rook.set(R, place[0], place[1], R.speed, 0.30 * heel * (0.45 + 0.55 * clamp(Math.abs(R.side) / 700, 0, 1)), 6, 0.72, dt, t, tc);
    } else this.rook.off(t);

    // the three nearest of the others; each keeps its voice as long as it is near
    const near = this.found ??= []; near.length = 0;
    if (S.state !== 'menu') for (const q of S.people) { if (q.idle || !q.group.visible && q.z < z0) continue; const d = Math.hypot(q.x - x0, q.z - z0); if (d < 45) { q._d = d; near.push(q); } }
    near.sort((a, b) => a._d - b._d); if (near.length > 3) near.length = 3;
    for (const o of this.others) if (o.who && !near.includes(o.who)) o.off(t);
    for (const q of near) {
      const o = this.others.find(o => o.who === q) ?? this.others.find(o => !o.who);
      if (!o) continue;
      at(q.x, q.z);
      o.set(q, place[0], place[1], q.fall ? 4 : q.v, 0.36 * (q.wedge ? 0.8 : 0.35 + 0.65 * clamp(Math.abs(q.m.side ?? 0) / 500, 0, 1)), 2, q.wedge ? 0.85 : 1, dt, t, tc);
    }

    // the gondola: its rope hums; every cabin that rolls over a tower rattles
    const d = at(LIFT.x, z0), rope = 10 / Math.max(10, Math.hypot(d, 12));
    set(this.hum.gain, 0.05 * Math.pow(rope, 1.4) * (1 + 0.3 * Math.sin(t * 25)), t, 0.03);
    if (this.humPan.pan) set(this.humPan.pan, clamp(place[0] / Math.max(d, 1), -1, 1) * 0.9, t, 0.1);
    for (let i = 0; i < 2; i++) {
      const w = (((i ? 1 : -1) * LIFT.speed * S.time + 60) % LIFT.cabinGap + LIFT.cabinGap) % LIFT.cabinGap;
      if (Math.abs(w - this.lift[i]) > LIFT.cabinGap / 2) for (let k = Math.max(0, Math.round((-z0 - 60) / LIFT.span)), j = k; j <= k + 1; j++) {
        const e = at(LIFT.x, liftTowerZ(j)), far = Math.hypot(e, 12);
        if (far < 140) this.hit('sheave', { g: 0.34 * Math.min(1, 12 / far), p: place[0] / e * 0.9, low: clamp(20000 / (1 + far / 25), 700, 16000), r: 0.95 + 0.1 * rnd(), bus: this.far });
      }
      this.lift[i] = w;
    }

    // your own heart, when he is right behind you
    this.near += ((S.running && !R.caught ? smoothstep(32, 7, R.gap) : 0) - this.near) * damp(2, dt);
    this.beatT -= dt;
    if (this.near > 0.05 && this.beatT <= 0) {
      const g = 0.22 + 0.30 * this.near;
      this.hit('drum', { g, r: 0.85 }); this.hit('drum', { g: g * 0.7, r: 0.72, at: 0.17 });
      this.beatT = lerp(0.95, 0.50, this.near);
    }
  }

  // ---------- the band ----------
  _band(dt, S, v, over, fell, t) {
    // it steps back as you get faster; it comes forward in the air, and while you are in flow
    const air = S.moving && !S.contact && S.airTime > 0.4;
    this.flowing += ((S.boosting && S.moving ? 1 : 0) - this.flowing) * damp(S.boosting ? 6 : 2, dt);
    const want = dB(over ? 0 : -11 * smoothstep(8, 22, v) + (air ? 6 : 0) + 8 * this.flowing) * (fell || S.state === 'caught' ? 0.4 : 1);
    this.level += (want - this.level) * damp(air || S.boosting ? 7 : fell ? 6 : 1.6, dt);
    set(this.padG.gain, 0.115 * this.level, t, 0.06); set(this.pluckG.gain, this.level, t, 0.06);
    set(this.tone.frequency, fell ? 220 : over ? 1500 : air ? 2600 : lerp(900, 2300, this.flowing), t, air ? 0.12 : 0.4);

    if (!this.next || this.next < t - 0.5) this.next = t + 0.08;
    while (this.next < t + 0.14) { if (this.musicOn) this._step(this.next - t, over, fell || S.state === 'caught'); this.next += STEP; this.step = (this.step + 1) % 16; if (!this.step) this.bar = (this.bar + 1) % SONG.length; }
  }

  _step(at, over, sad) {
    const s = this.step, chord = SONG[this.bar], t = this.ctx.currentTime + at, flow = this.flowing, bus = this.pluckG;
    if (s === 0) {
      const I = this.turn = this.turn ? 0 : 1, on = this.pads[I], off = this.pads[1 - I];
      on.o.forEach((o, i) => o.frequency.setValueAtTime(note(chord[i + 1]), t));
      on.g.gain.setTargetAtTime(1, t, 0.35); off.g.gain.setTargetAtTime(0, t, 0.5);
    }
    if (sad) return;
    const low = (m, g) => this.hit('low', { g, r: Math.pow(2, (m - 55) / 12), at, bus }), high = (m, g, p) => this.hit('high', { g, r: Math.pow(2, (m - 67) / 12), at, p, bus });
    if (s === 0 || s === 10 && this.bar % 2) low(chord[0] + 12, 0.17);
    if (flow > 0.3) {
      // in flow: a pulse, and the chord running up and down
      if (s % 4 === 0) this.hit('drum', { g: 0.30 * flow, r: 1, at, bus }); else if (s === 7 || s === 14) this.hit('drum', { g: 0.16 * flow, r: 1.2, at, bus });
      const up = [1, 2, 3, 4, 3, 2, 4, 3][s % 8]; high(chord[up] + (s & 1 ? 12 : 0), (s % 4 ? 0.075 : 0.11) * flow, (s & 1) ? 0.35 : -0.35);
      return;
    }
    // otherwise a tune that wanders, with room to breathe
    if (s % 2) return;
    const strong = s % 8 === 0;
    if (rnd() > (strong ? 0.62 : over ? 0.30 : 0.16)) return;
    this.tune = clamp(this.tune + Math.round(spread() * 2.4), 0, SCALE.length - 1);
    let m = SCALE[this.tune];
    if (strong) { let best = 99; for (let i = 1; i < 5; i++) for (const o of [0, 12]) { const d = Math.abs(chord[i] + o - m); if (d < best) { best = d; m = chord[i] + o; } } }
    high(m, 0.10 + 0.05 * rnd(), spread() * 0.4);
  }

  // ---------- moves ----------
  pop() { this.hit('huff', { g: 0.10, r: 1.15 }); this.hit('creak', { g: 0.08 }); }
  launch() { const v = this.S?.speed ?? 15; this.hit('leave', { g: 0.12 + 0.16 * clamp(v / 30, 0, 1) }); }
  // impact: m/s straight into the slope; depth: metres of soft snow
  land(impact, depth = 0) {
    const k = clamp(impact / 5, 0.08, 1.3), soft = clamp(depth / 0.25, 0, 1), g = 0.62 * Math.pow(k, 1.2);
    if (soft < 0.9) this.hit('land', { g: g * (1 - 0.7 * soft), r: 1.12 - 0.14 * k });
    if (soft > 0.1) this.hit('landSoft', { g: 0.75 * g * soft + 0.05, r: 1.1 - 0.15 * k });
    if (impact > 3) this.hit('huff', { g: 0.05 + 0.10 * k, at: 0.03, r: 0.95 });
  }
  sketchy() { this.hit('land', { g: 0.45, r: 0.9 }); this.hit('tumble', { g: 0.30, at: 0.08 }); this.hit('gasp', { g: 0.16, at: 0.10 }); this.hit('click', { g: 0.08, at: 0.05, p: 0.3 }); }
  fence(kind, hit) {
    const g = 0.18 + 0.55 * clamp(hit / 12, 0, 1), p = (this.S?.d ?? 0) > 0 ? 0.5 : -0.5;
    this.hit(kind === 'net' ? 'net' : kind === 'rail' ? 'rail' : 'paling', { g, p }); this.hit('huff', { g: 0.4 * g, at: 0.02 });
  }
  treeLoad() { this.hit('dump', { g: 0.55, at: 0.12 }); }
  helmet() { this.hit('shell', { g: 0.6 }); this.hit('huff', { g: 0.2, at: 0.03 }); this._muffle(700, 0, 0.35); this._ring(); }
  _ring() {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 3150; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 0.05); g.gain.setTargetAtTime(0, t + 0.25, 0.35);
    o.connect(g); g.connect(this.own); o.start(t); o.stop(t + 2.4);
  }

  // A fall is a story: the blow, the bindings letting go, over and over with snow in the ears,
  // then nothing at all — and breath.
  crash(speed, why = '') {
    if (why === 'tree') this.hit('tree', { g: 0.75 }); else if (why === 'skier') { this.hit('tumble', { g: 0.7, r: 1.1 }); this.hit('click', { g: 0.3, at: 0.02, p: -0.4 }); }
    else if (/net/.test(why)) this.hit('net', { g: 0.6 }); else if (/fence/.test(why)) this.hit(/rail/.test(why) ? 'rail' : 'paling', { g: 0.7 });
    else if (/tower|mast|post|pole/.test(why)) this.hit('rail', { g: 0.75, r: 0.8 }); else this.hit('land', { g: 0.6, r: 0.85 });
    this.hit('huff', { g: 0.32, at: 0.03, r: 0.9 }); this.hit('click', { g: 0.24, at: 0.06, p: -0.3 }); this.hit('click', { g: 0.2, at: 0.17, p: 0.4 });
    const n = clamp(Math.round(speed / 7) + 1, 2, 5); let at = 0.30, k = 1;
    for (let i = 0; i < n; i++) {
      this.hit('tumble', { g: 0.52 * k, at, p: spread() * 0.4, r: 0.78 + 0.16 * rnd() }); this._muffle(600, at, 0.20);
      if (i === 1) this.hit('huff', { g: 0.18, at: at + 0.02, r: 0.85 });
      at += 0.26 + 0.18 * rnd(); k *= 0.82;
    }
    if (this.on) this.quiet = this.ctx.currentTime + at + 0.5;
    this.after = 9; this.effort = 0.95;
  }

  // ---------- on the course ----------
  // the n-th gate in a row; brushed: a shoulder touched it; dx: metres to the right
  gate(n, brushed, dx = 0) {
    const p = clamp(dx / 2.5, -0.8, 0.8), v = this.S?.speed ?? 20;
    if (brushed) this.hit('gate', { g: 0.50, p, r: 0.95 + 0.1 * rnd() }); else this.hit('whoosh', { g: 0.06 + 0.12 * clamp(v / 30, 0, 1), p, r: 0.9 + 0.3 * clamp(v / 30, 0, 1) });
    if (n > 0 || !brushed) this._bar(UP[clamp(n, 0, UP.length - 1)] - 5, 0.075, 0.02, p * 0.4);
  }
  setDone() { [0, 7, 12].forEach((s, i) => this._bar(s, 0.085, i * 0.09)); this._bells(0.13, 5); this.hit('claps', { g: 0.10, at: 0.15, low: 3000, bus: this.far }); }
  _bells(g, n) { for (let i = 0; i < n; i++) this.hit('cow', { g: g * (0.6 + 0.4 * rnd()), at: i * (0.17 + 0.05 * rnd()), p: 0.5, v: i % 2, r: 0.97 + 0.06 * rnd(), bus: this.far, low: 6000 }); }
  // something that stands still goes by, dx metres to the right
  pass(dx, big = 1) {
    const v = this.S?.speed ?? 0, d = Math.abs(dx);
    if (v < 8 || d > 7) return;
    this.hit('whoosh', { g: 0.42 * big * Math.pow(v / 30, 1.5) * (1 - d / 8), p: clamp(dx / 3, -0.9, 0.9), r: 0.6 + 0.6 * clamp(v / 30, 0, 1.2) });
  }
  nearMiss(kind, dx = 0) {
    const p = clamp(dx / 2, -0.9, 0.9);
    this.hit('whoosh', { g: 0.5, p, r: kind === 'skier' ? 1.05 : 0.95 });
    if (kind === 'tree') this.hit('tree', { g: 0.05, p, at: 0.03, r: 1.5 }); else this.hit('gasp', { g: 0.10, p, at: 0.05 });
  }
  link(n) { this._bar(UP[clamp(Math.floor(n / 4), 0, 6)], 0.07); }
  trick(tier) { [0, 4, 7, 12, 16].slice(0, 2 + Math.min(tier, 3)).forEach((s, i) => this._bar(s, 0.075, 0.10 + i * 0.06, (i % 2 ? 1 : -1) * 0.25)); if (tier > 2) this.hit('claps', { g: 0.08, at: 0.2, low: 2600, bus: this.far }); }
  missed(k = 1) { this.hit('dull', { g: 0.16 * k, bus: this.cue }); this.hit('dull', { g: 0.14 * k, r: 0.84, at: 0.14, bus: this.cue }); }

  // a parcel flies across the counter, and somebody rings the bell
  delivery(perfect) {
    this.hit('zip', { g: 0.05 }); this.hit('desk', { g: 0.20, at: 0.26, p: 0.2, bus: this.cue }); if (perfect) this.hit('desk', { g: 0.16, at: 0.44, p: 0.2, bus: this.cue });
    [0, 4, 7].forEach((s, i) => this._bar(s, 0.07, 0.30 + i * 0.07));
  }
  parcel() { this.hit('box', { g: 0.34 }); }

  // ---------- Rook ----------
  surge() { const p = (this.S?.rival.side0 ?? 1) * 0.5; for (let i = 0; i < 3; i++) this.hit('leave', { g: 0.42, p, r: 0.7 + 0.04 * i, at: i * 0.27, bus: this.far, low: 6000 }); this.hit('low', { g: 0.16, r: 0.5, bus: this.cue }); this.hit('low', { g: 0.14, r: 0.53, at: 0.05, bus: this.cue }); }
  caught() {
    const p = (this.S?.rival.side0 ?? 1) * 0.6;
    this.hit('whoosh', { g: 0.5, p }); this.hit('rip', { g: 0.34, p, at: 0.10 }); this.hit('box', { g: 0.4, p, at: 0.24 }); this.hit('huff', { g: 0.2, at: 0.16 });
    [55, 51].forEach((m, i) => this.hit('low', { g: 0.22, r: Math.pow(2, (m - 55) / 12) * 0.5, at: 0.4 + i * 0.55, bus: this.cue }));
  }

  // ---------- places ----------
  zone() {
    const i = (this.S?.zone.ia ?? 0);
    [-12, -5, 2].forEach((s, k) => this._bar(s, 0.09, k * 0.05));
    if (i === 0) { this.gustTo = 1; this.gustT = 2.5; }
    else if (i === 1) this._bells(0.10, 8);
    else if (i === 2) this.hit('dump', { g: 0.22, p: -0.6, low: 2400, at: 0.4, bus: this.far });
    else if (i === 3) for (let k = 0; k < 5; k++) this.hit('church', { g: 0.17, p: 0.35, at: 0.5 + k * 2.2, low: 2200, bus: this.far });
    else for (let k = 0; k < 4; k++) this.hit('click', { g: 0.20 / (k + 1), r: 0.45, p: -0.5, at: 0.3 + k * 0.32, low: 3000, bus: this.far });
  }
  flow() { this.hit('gasp', { g: 0.12 }); this.hit('whoosh', { g: 0.30, r: 0.7, at: 0.05 }); this.hit('creak', { g: 0.07, at: 0.1 }); this._bar(-12, 0.12, 0.05); this._bar(-5, 0.10, 0.12); this._bar(0, 0.08, 0.19); }
  denied() { this.hit('dull', { g: 0.10, bus: this.cue }); }

  // ---------- the clock, and the menus ----------
  countdown(final) { this.hit(final ? 'go' : 'tick', { g: final ? 0.15 : 0.13, bus: this.cue }); }
  ui() { this.hit('tap', { g: 0.10, bus: this.cue }); }
  coin() { this._bar(14, 0.03); }
  buy() { this.hit('zip', { g: 0.10, bus: this.cue }); this._bar(0, 0.09, 0.16); this._bar(7, 0.09, 0.25); }
  mission() { [7, 12, 16].forEach((s, i) => this._bar(s, 0.075, i * 0.08)); }
  rankUp() { [0, 4, 7, 12, 16, 19].forEach((s, i) => this._bar(s, 0.10, i * 0.09)); this.hit('claps', { g: 0.16, at: 0.3, bus: this.cue }); if (this.on) for (let i = 0; i < 7; i++) this.hit('cow', { g: 0.07, at: 0.3 + i * 0.18, p: 0.4, v: i % 2, bus: this.cue, low: 6000 }); }
}
