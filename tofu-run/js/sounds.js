// ─────────────────────────────────────────────────────────────
// sounds.js — the raw material of the sound: endless noise for
// wind and snow, and every single noise the game makes (knocks,
// landings, bells, a plucked string), worked out sample by
// sample from decaying tones and filtered noise. No recordings.
//
// All of it is made in small pieces while the menu is showing,
// so that the first touch of the screen does not stutter.
// ─────────────────────────────────────────────────────────────
export const RATE = 48000;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

// a small random generator of our own: the sounds are the same on every device
function dice(seed) {
  let s = (seed * 2654435761 >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// second-order filters (Bristow-Johnson)
function biquad(type, f, q, c) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  if (type === 'low') { c[0] = (1 - cs) / 2 / a0; c[1] = (1 - cs) / a0; c[2] = c[0]; }
  else if (type === 'high') { c[0] = (1 + cs) / 2 / a0; c[1] = -(1 + cs) / a0; c[2] = c[0]; }
  else { c[0] = al / a0; c[1] = 0; c[2] = -al / a0; }
  c[3] = -2 * cs / a0; c[4] = (1 - al) / a0;
  return c;
}

// pink noise (Kellett's filter), closed into a loop
function pink(rnd, sec, lowest) {
  const fade = Math.floor(0.05 * RATE), n = Math.floor(sec * RATE), raw = new Float32Array(n + fade), c = biquad('high', lowest, 0.7071, []);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = -12000; i < raw.length; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
    const x = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    if (i >= 0) raw[i] = y;
  }
  const d = raw.slice(0, n);
  for (let i = 0; i < fade; i++) { const a = i / fade * Math.PI / 2; d[i] = raw[i] * Math.sin(a) + raw[n + i] * Math.cos(a); }
  return d;
}

// a smooth random curve through `rate` points a second, closed into a loop: gusts, trembling, grains
function wander(rnd, sec, rate) {
  const n = Math.floor(sec * RATE), m = Math.max(4, Math.round(sec * rate)), p = Float32Array.from({ length: m }, () => rnd() * 2 - 1), d = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / n * m, k = Math.floor(x), u = (1 - Math.cos((x - k) * Math.PI)) / 2; d[i] = p[k % m] * (1 - u) + p[(k + 1) % m] * u; }
  return d;
}

export const LOOPS = {
  white: () => { const r = dice(11), d = new Float32Array(Math.floor(3.1 * RATE)); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; return d; },
  pinkA: () => pink(dice(12), 5.3, 30),
  pinkB: () => pink(dice(13), 7.1, 30),
  lfoA: () => wander(dice(14), 8.9, 12),
  lfoB: () => wander(dice(15), 6.7, 12),
  // sparse grains, about 300 a second
  grit: () => { const d = wander(dice(16), 4.3, 300); let top = 0; for (let i = 0; i < d.length; i++) { const v = Math.max(0, d[i]); d[i] = v * v; if (d[i] > top) top = d[i]; } for (let i = 0; i < d.length; i++) d[i] = d[i] / top * 2 - 0.5; return d; },
};

// ---------- a clip: a strip of sound that things are struck, blown and rubbed on ----------
class Clip {
  constructor(sec, seed) { this.d = new Float32Array(Math.ceil(sec * RATE)); this.rnd = dice(seed); }

  // A burst of filtered noise. type 'band' | 'low' | 'high'; f Hz, to: where f moves within `over` s; q; a loudness;
  // atk attack, hold, tau decay (s); soft: pink-ish instead of white
  noise(t, o) {
    const { type = 'band', f, to = f, q = 1, a, atk = 0.001, hold = 0, tau, soft = false } = o, over = o.over ?? tau * 3;
    const d = this.d, i0 = Math.floor(t * RATE), n = Math.min(d.length - i0, Math.floor((atk + hold + tau * 7) * RATE)), rnd = this.rnd, c = biquad(type, f, q, []), nA = atk * RATE, nH = nA + hold * RATE, k = Math.exp(-1 / (tau * RATE));
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 1, s = 0;
    for (let i = 0; i < n; i++) {
      if (to !== f && !(i & 63)) biquad(type, f * Math.pow(to / f, Math.min(i / RATE / over, 1)), q, c);
      let x = rnd() * 2 - 1;
      if (soft) { s += 0.12 * (x - s); x = s * 2.6 + x * 0.12; }
      const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      if (i >= nH) e *= k;
      d[i0 + i] += y * a * (i < nA ? i / nA : e);
    }
    return this;
  }

  // A tone that dies away: something struck. f → to within `over`; second: share of the octave above
  tone(t, o) {
    const { f, to = f, a, atk = 0.001, hold = 0, tau, second = 0, am = 0, amf = 0 } = o, over = o.over ?? tau * 2;
    const d = this.d, i0 = Math.floor(t * RATE), n = Math.min(d.length - i0, Math.floor((atk + hold + tau * 7) * RATE)), nA = atk * RATE, nH = nA + hold * RATE, k = Math.exp(-1 / (tau * RATE));
    let ph = 0, e = 1, w = f;
    for (let i = 0; i < n; i++) {
      if (to !== f && !(i & 15)) w = f * Math.pow(to / f, Math.min(i / RATE / over, 1));
      ph += TAU * w / RATE;
      if (i >= nH) e *= k;
      d[i0 + i] += (Math.sin(ph) + second * Math.sin(2 * ph)) * a * (i < nA ? i / nA : e) * (am ? 1 - am * (0.5 + 0.5 * Math.sin(TAU * amf * i / RATE)) : 1);
    }
    return this;
  }

  // a plucked string: noise going round in a short loop, losing its edge (Karplus and Strong)
  string(t, o) {
    const { f, a, bright = 0.5, tau } = o, d = this.d, L = Math.max(2, Math.floor(RATE / f - 0.5)), frac = RATE / f - 0.5 - L, buf = new Float32Array(L + 1), i0 = Math.floor(t * RATE);
    let s = 0, m = 0; for (let i = 0; i <= L; i++) { s += bright * ((this.rnd() * 2 - 1) - s); buf[i] = s; m += s / (L + 1); }
    for (let i = 0; i <= L; i++) buf[i] -= m;
    const loss = Math.exp(-1 / (tau * f)), N = L + 1; let p = 0, z = 0;
    for (let i = i0; i < d.length; i++) {
      const x = buf[p], y = buf[(p + 1) % N], v = mix(y, x, frac), out = (v + z) * 0.5 * loss; z = v;
      d[i] += v * a * Math.min((i - i0) / 60, 1); buf[p] = out; p = (p + 1) % N;
    }
    return this;
  }

  // what the valley sends back: a few late, dull copies
  echo(times, k, dull) {
    const d = this.d, src = d.slice();
    for (const [n, t] of times.entries()) {
      const o = Math.floor(t * RATE), g = k * Math.pow(0.6, n), c = TAU * dull / RATE; let s = 0;
      for (let i = o; i < d.length; i++) { s += Math.min(c, 1) * (src[i - o] - s); d[i] += s * g; }
    }
    return this;
  }

  // loudest point at 1, the end faded out
  done() {
    const d = this.d; let top = 1e-9;
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) top = v; }
    const f = Math.min(d.length, 960);
    for (let i = 0; i < d.length; i++) d[i] = d[i] / top * Math.min((d.length - i) / f, 1);
    return d;
  }
}

// ---------- everything that makes a noise once ----------
// name: [variants, seconds, (clip, random number, which variant) → …]
export const SHOTS = {
  // carbide tip on firm snow, a short ring of the tube, the basket pressing in
  pole: [3, 0.28, (c, r) => c.noise(0, { f: 4500 * (0.9 + 0.2 * r()), q: 0.8, a: 0.6, atk: 0.0005, tau: 0.006 }).tone(0, { f: 1850, a: 0.05, tau: 0.018 }).tone(0, { f: 3300, a: 0.03, tau: 0.010 }).noise(0.006, { f: 1050, q: 1.2, a: 0.7, atk: 0.004, tau: 0.045 })],

  // two skis on a groomed slope from a metre or two, the snow they throw, the pack knocking on the back
  land: [3, 0.7, (c, r) => {
    const gap = 0.018 + 0.03 * r();
    c.tone(0, { f: 92, to: 46, over: 0.07, a: 0.34, atk: 0.003, tau: 0.065 }).noise(0, { f: 380, q: 2.5, a: 1.5, atk: 0.002, tau: 0.028 });
    c.noise(0, { f: 2500, q: 0.8, a: 0.42, atk: 0.0008, tau: 0.012 }).noise(gap, { f: 2800, q: 0.8, a: 0.32, atk: 0.0008, tau: 0.012 });
    c.noise(0.01, { type: 'low', f: 3500, q: 0.8, a: 0.75, atk: 0.008, tau: 0.09, soft: true });
    c.noise(0.05 + 0.02 * r(), { f: 520, q: 6, a: 0.5, atk: 0.002, tau: 0.025 });
    for (let i = 0; i < 3; i++) c.noise(0.06 + 0.1 * r(), { f: 6000, q: 3, a: 0.10, atk: 0.0005, tau: 0.003 });
  }],
  // the same into soft snow: a long, low pfff
  landSoft: [2, 1.3, c => c.tone(0, { f: 80, to: 40, over: 0.12, a: 0.25, atk: 0.006, tau: 0.12 }).noise(0, { f: 300, q: 1.5, a: 0.8, atk: 0.006, tau: 0.05 }).noise(0.01, { type: 'low', f: 1500, to: 700, over: 0.6, q: 0.8, a: 1.0, atk: 0.03, tau: 0.22, soft: true })],
  // skis coming off the lip
  leave: [2, 0.4, c => c.noise(0, { f: 2600, to: 5200, over: 0.12, q: 0.8, a: 0.6, atk: 0.02, tau: 0.045 }).noise(0, { type: 'low', f: 1200, q: 0.8, a: 0.5, atk: 0.01, tau: 0.05, soft: true })],

  // a shoulder against a hinged race gate: hollow pole, panel, the pole whipping back
  gate: [2, 0.7, (c, r) => {
    c.noise(0, { f: 600, q: 4, a: 1.2, atk: 0.001, tau: 0.020 }).noise(0, { f: 1900, q: 3, a: 0.6, atk: 0.0005, tau: 0.012 }).noise(0.004, { f: 1500, q: 0.7, a: 0.5, atk: 0.002, tau: 0.040 });
    for (let i = 1; i < 5; i++) c.noise(i * (0.10 + 0.015 * r()), { f: 800, q: 2, a: 0.5 * Math.pow(0.45, i), atk: 0.002, tau: 0.025 });
  }],

  net: [2, 1.5, (c, r) => { c.noise(0, { type: 'low', f: 3000, to: 600, over: 0.5, q: 0.8, a: 1.4, atk: 0.04, tau: 0.25, soft: true }); for (let i = 0; i < 4; i++) c.noise(0.05 + 0.3 * r(), { f: 500 + 400 * r(), q: 5, a: 0.6, atk: 0.001, tau: 0.018 }); }],
  // split chestnut slats, one after the other
  paling: [2, 0.8, (c, r) => { for (let i = 0; i < 6; i++) { const t = i * 0.045 + 0.02 * r(), k = Math.pow(0.75, i); c.noise(t, { f: 780 + 500 * r(), q: 7, a: 1.3 * k, atk: 0.0008, tau: 0.020 }).noise(t, { f: 2400, q: 2, a: 0.35 * k, atk: 0.0005, tau: 0.008 }); } c.tone(0, { f: 150, a: 0.09, atk: 0.002, tau: 0.05 }); }],
  rail: [2, 0.7, c => c.tone(0, { f: 175, a: 0.15, atk: 0.001, tau: 0.075 }).tone(0, { f: 430, a: 0.18, atk: 0.001, tau: 0.040 }).noise(0, { f: 1700, q: 1.2, a: 0.7, atk: 0.0006, tau: 0.012 }).noise(0.03, { f: 900, q: 5, a: 0.5, atk: 0.002, tau: 0.03 })],

  // a trunk under its bark, twigs breaking
  tree: [2, 0.8, (c, r) => {
    c.tone(0, { f: 180, a: 0.18, tau: 0.060 }).tone(0, { f: 410, a: 0.24, tau: 0.035 }).tone(0, { f: 760, a: 0.22, tau: 0.020 }).noise(0, { f: 2200, q: 1, a: 0.8, atk: 0.0005, tau: 0.008 });
    for (let i = 0; i < 12; i++) c.noise(0.01 + 0.35 * r() * r(), { type: 'high', f: 2500 + 2500 * r(), q: 1, a: 0.28 * r(), atk: 0.0005, tau: 0.004 });
  }],
  // … and the snow of the whole tree coming down
  dump: [2, 2.4, (c, r) => { c.noise(0, { type: 'low', f: 1100, to: 500, over: 1.2, q: 0.8, a: 1.0, atk: 0.16, hold: 0.1, tau: 0.32, soft: true }); for (let i = 0; i < 26; i++) c.noise(0.15 + 1.3 * r(), { f: 500 + 900 * r(), q: 1.2, a: 0.16 + 0.34 * r(), atk: 0.004, tau: 0.018 + 0.02 * r() }); }],

  // a body going over in the snow, kit and all
  tumble: [4, 0.6, (c, r) => {
    c.tone(0, { f: 95, to: 55, over: 0.08, a: 0.2, atk: 0.004, tau: 0.06 }).noise(0, { f: 360, q: 1.5, a: 1.2, atk: 0.003, tau: 0.035 }).noise(0, { f: 900, q: 0.7, a: 0.9, atk: 0.006, tau: 0.09 });
    for (let i = 0; i < 2; i++) c.noise(0.02 + 0.09 * r(), { f: 2500 + 1500 * r(), q: 4, a: 0.35, atk: 0.0005, tau: 0.006 });
  }],
  // a binding: opens, or snaps shut
  click: [2, 0.2, c => c.noise(0, { f: 2500, q: 3, a: 1, atk: 0.0004, tau: 0.008 }).noise(0.001, { f: 5200, q: 3, a: 0.7, atk: 0.0004, tau: 0.006 }).tone(0.001, { f: 300, a: 0.06, tau: 0.020 })],
  // plastic boots under load
  creak: [3, 0.25, (c, r) => { const n = 7 + Math.floor(4 * r()); for (let i = 0; i < n; i++) { const t = i * (0.011 - 0.0004 * i); c.noise(t, { f: 900, q: 9, a: 0.8 * Math.sin(Math.PI * (i + 1) / (n + 1)), atk: 0.0008, tau: 0.004 }).noise(t, { f: 2100, q: 8, a: 0.5 * Math.sin(Math.PI * (i + 1) / (n + 1)), atk: 0.0008, tau: 0.003 }); } }],
  // breath knocked, or pushed, out of somebody
  huff: [3, 0.45, (c, r) => { const p = 0.92 + 0.16 * r(); c.noise(0, { f: 700 * p, q: 1.8, a: 1, atk: 0.025, hold: 0.02, tau: 0.055, soft: true }).noise(0, { f: 1750 * p, to: 1300 * p, over: 0.2, q: 3, a: 0.8, atk: 0.02, hold: 0.02, tau: 0.045 }); }],
  gasp: [2, 0.5, c => c.noise(0, { f: 1200, to: 1700, over: 0.25, q: 2, a: 1, atk: 0.12, tau: 0.035 }).noise(0, { f: 2700, q: 3, a: 0.7, atk: 0.14, tau: 0.03 })],

  // something standing still that goes by close, at speed
  whoosh: [3, 0.7, (c, r) => { const p = 0.85 + 0.3 * r(); c.noise(0, { f: 1500 * p, to: 520 * p, over: 0.34, q: 0.9, a: 1, atk: 0.13, tau: 0.075, soft: true }).noise(0.02, { f: 4200 * p, to: 1500, over: 0.3, q: 0.8, a: 0.35, atk: 0.10, tau: 0.045 }); }],
  // cloth and velcro torn open
  rip: [1, 0.4, (c, r) => { for (let i = 0; i < 34; i++) c.noise(0.2 * Math.pow(i / 34, 0.8), { f: 2600 + 2600 * r(), q: 1.5, a: 0.4 + 0.6 * r(), atk: 0.0004, tau: 0.0035 }); }],
  zip: [1, 0.45, (c, r) => { for (let i = 0; i < 60; i++) c.noise(0.33 * i / 60, { f: 2200 + 2600 * i / 60, q: 5, a: 0.5 + 0.3 * r(), atk: 0.0004, tau: 0.002 }); }],
  // a box set down on a wooden counter
  box: [2, 0.35, c => c.tone(0, { f: 165, a: 0.10, atk: 0.001, tau: 0.035 }).noise(0, { f: 420, q: 4, a: 1, atk: 0.001, tau: 0.024 }).noise(0.012, { f: 1300, q: 3, a: 0.4, atk: 0.001, tau: 0.012 })],
  // polycarbonate shell
  shell: [1, 0.5, c => c.noise(0, { f: 1250, q: 6, a: 1.4, atk: 0.0005, tau: 0.024 }).noise(0, { f: 2650, q: 6, a: 0.8, atk: 0.0005, tau: 0.014 }).tone(0, { f: 140, to: 90, a: 0.12, atk: 0.001, tau: 0.05 })],

  // the bell on the counter of a drop point
  desk: [1, 2.2, c => { for (const [f, a, tau] of [[2349, 1, 0.42], [2356, 0.6, 0.40], [5010, 0.5, 0.16], [8300, 0.3, 0.06]]) c.tone(0, { f, a, atk: 0.0006, tau }); c.noise(0, { f: 3500, q: 1, a: 0.5, atk: 0.0004, tau: 0.004 }); }],
  cow: [2, 0.9, (c, r, v) => { const f = [587, 494][v]; for (const [k, a, tau] of [[1, 1, 0.22], [1.48, 0.8, 0.16], [2.02, 0.6, 0.11], [2.71, 0.45, 0.08], [3.64, 0.3, 0.05]]) c.tone(0, { f: f * k, a: a * 0.2, atk: 0.0008, tau }); c.noise(0, { type: 'high', f: 3000, q: 0.7, a: 0.15, atk: 0.0005, tau: 0.004 }); }],
  // the village church, somewhere below, and the other side of the valley
  church: [1, 5.5, c => { for (const [k, a, t60] of [[0.5, 0.6, 9], [1, 0.9, 7], [1.2, 1, 5], [1.5, 0.3, 3], [2, 1, 3.5], [2.51, 0.4, 2], [3.01, 0.3, 1.5], [4.1, 0.2, 1]]) c.tone(0, { f: 392 * k, a: a * 0.12, atk: 0.004, tau: t60 / 6.91 }); c.noise(0, { f: 1800, q: 1, a: 0.1, atk: 0.001, tau: 0.006 }).echo([0.7, 1.25], 0.25, 1500); }],
  // gloved hands
  claps: [2, 2.0, (c, r) => { for (let p = 0; p < 7; p++) { const every = 0.20 + 0.06 * r(), k = 0.4 + 0.6 * r(), f = 620 + 420 * r(); for (let t = 0.15 * r(); t < 1.75; t += every * (0.92 + 0.16 * r())) c.noise(t, { f, q: 1.3, a: k * Math.min(1, 1.6 * (1.85 - t)), atk: 0.002, tau: 0.014, soft: true }); } }],
  // a grip rolling over the ten sheaves of a lift tower
  sheave: [2, 1.4, (c, r) => { for (let i = 0; i < 10; i++) { const t = i * 0.092 + 0.008 * r(), k = (0.7 + 0.3 * r()) * (i % 2 ? 0.8 : 1); c.noise(t, { f: 160, q: 3, a: k * 0.9, atk: 0.002, tau: 0.025 }).noise(t, { f: 1400, q: 6, a: k * 0.5, atk: 0.0008, tau: 0.018 }).noise(t, { f: 2700, q: 8, a: k * 0.3, atk: 0.0005, tau: 0.010 }); } }],

  // the clock at the start of a race
  tick: [1, 0.16, c => c.tone(0, { f: 988, a: 1, atk: 0.003, hold: 0.09, tau: 0.008, second: 0.15 })],
  go: [1, 0.75, c => c.tone(0, { f: 1480, a: 1, atk: 0.003, hold: 0.55, tau: 0.025, second: 0.15 })],

  // the menus: a fingertip on wood, a small tuned bar (G5), and the same turned down
  tap: [2, 0.09, c => c.noise(0, { f: 1150, q: 5, a: 1, atk: 0.0008, tau: 0.008 }).tone(0, { f: 620, a: 0.3, tau: 0.010 })],
  bar: [1, 1.4, c => c.tone(0, { f: 784, a: 1, atk: 0.002, tau: 0.24, second: 0.06 }).tone(0, { f: 784 * 5.4, a: 0.16, atk: 0.0008, tau: 0.022 }).tone(0, { f: 392, a: 0.12, atk: 0.003, tau: 0.16 })],
  dull: [1, 0.3, c => c.tone(0, { f: 196, to: 170, a: 1, atk: 0.003, tau: 0.045, second: 0.25 }).noise(0, { f: 500, q: 3, a: 0.4, atk: 0.001, tau: 0.012 })],

  // the band: a plucked string at G3 and at G4, a felt-covered drum
  low: [1, 3.2, c => c.string(0, { f: 196, a: 1, bright: 0.22, tau: 0.95 }).echo([0.11, 0.19, 0.31], 0.16, 1600)],
  high: [1, 2.8, c => c.string(0, { f: 392, a: 1, bright: 0.30, tau: 0.75 }).echo([0.11, 0.19, 0.31, 0.47], 0.20, 2200)],
  drum: [1, 0.45, c => c.tone(0, { f: 118, to: 54, over: 0.09, a: 1, atk: 0.003, tau: 0.075 }).noise(0, { f: 420, q: 1.4, a: 0.30, atk: 0.002, tau: 0.016 })],
};

// Everything there is to work out, one piece at a time and the longest first: [name, variant, () → samples]
export function* pieces() {
  for (const k in LOOPS) yield [k, 0, LOOPS[k]];
  const list = [];
  for (const k in SHOTS) for (let v = 0; v < SHOTS[k][0]; v++) list.push([k, v, 100 + list.length]);
  list.sort((a, b) => SHOTS[b[0]][1] - SHOTS[a[0]][1]);
  for (const [k, v, seed] of list) yield [k, v, () => { const c = new Clip(SHOTS[k][1], seed); SHOTS[k][2](c, c.rnd, v); return c.done(); }];
}
