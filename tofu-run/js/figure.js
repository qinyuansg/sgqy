// ─────────────────────────────────────────────────────────────
// figure.js — people on snow. A Figure is one skinned mesh: a
// body at true size (a woman of 1.68 m, a man of 1.80 m) in ski
// clothes, with boots, bindings, skis or a snowboard, poles and
// a pack. pose() places the skis, then the pelvis, and solves
// the legs and arms to fit — knees and elbows bend because the
// hips came down, not because somebody keyed them.
//
// Figure space: the origin lies on the snow under the boots,
// +x to the skier's right, +y away from the snow, −z ahead.
// Angles in radians; leaning, looking and turning right count positive.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './config.js';
import { lit, LIGHT_BODY, noiseTexture } from './kit.js';

// ---------- the skeleton, standing straight ----------
const BONES = ['pelvis', 'lumbar', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'poleL', 'uarmR', 'farmR', 'handR', 'poleR',
  'thighL', 'shankL', 'footL', 'skiL', 'thighR', 'shankR', 'footR', 'skiR', 'pack', 'hair0', 'hair1', 'hair2', 'hair3'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const REST = {
  pelvis: [0, 0.969, 0.07], lumbar: [0, 1.114, 0.095], chest: [0, 1.294, 0.11], head: [0, 1.60, 0.078], pack: [0, 1.22, 0.24],
  uarm: [0.165, 1.424, 0.08], farm: [0.165, 1.124, 0.08], hand: [0.165, 0.874, 0.08], pole: [0.165, 0.799, 0.08],
  thigh: [0.085, 0.969, 0.07], shank: [0.108, 0.554, 0.07], foot: [0.130, 0.149, 0.07], ski: [0.130, 0, 0],
  hair0: [0, 1.555, 0.185], hair1: [0, 1.445, 0.185], hair2: [0, 1.335, 0.185], hair3: [0, 1.225, 0.185],
};
const pivot = n => {
  const side = /[LR]$/.test(n) ? n.slice(-1) : '', p = REST[side ? n.slice(0, -1) : n];
  return [side === 'L' ? -p[0] : p[0], p[1], p[2]];
};
const THIGH = 0.4156, SHANK = 0.4056, UPPER = 0.30, FORE = 0.25, SKI = 1.63;

// ---------- collecting the skin ----------
// Everything is lofted from rings. A ring: { p: centre, a, b: half-width and half-depth, k: 2 round … 6 boxy, w: [[bone, weight], …] }
class Skin {
  constructor() { this.pos = []; this.col = []; this.mat = []; this.rest = []; this.si = []; this.sw = []; this.idx = []; this.n = 0; }
  // s: { c: colour, fold: depth of creases in metres, f: reflectance (above 0.5: metal of that colour), kind: 0 plain, 1 ski, 2 picture }
  vert(x, y, z, s, w, rest = null) {
    const c = s.col ??= new THREE.Color(s.c);
    this.pos.push(x, y, z); this.col.push(c.r, c.g, c.b); this.mat.push(s.fold ?? 0, s.f ?? 0.03, s.kind ?? 0, s.id ?? 0);
    this.rest.push(...(rest ?? [x, y, z]));
    let q = 0; for (const [, v] of w) q += v;
    for (let i = 0; i < 4; i++) { this.si.push(w[i] ? B[w[i][0]] : 0); this.sw.push(w[i] ? w[i][1] / q : 0); }
    return this.n++;
  }
  // rings stacked along an axis: 'y' (limbs, torso) or 'z' (boots); n facets; ends closed unless told otherwise
  loft(rings, n, s, { axis = 'y', close = 3, surf = null } = {}) {
    const first = this.n;
    rings.forEach((r, j) => {
      for (let i = 0; i < n; i++) {
        const t = i / n * 6.28319, c = Math.cos(t), q = Math.sin(t), k = r.k ?? 2;
        const f = k === 2 ? 1 : 1 / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(q), k), 1 / k);
        const u = r.a * c * f, v = r.b * q * f, d = r.d ? r.d(t) : 0;
        const st = surf ? surf(t, j, r) ?? s : s;
        if (axis === 'y') this.vert(r.p[0] + u, r.p[1] + d, r.p[2] + v, st, r.w);
        else this.vert(r.p[0] + u, r.p[1] + v, r.p[2] + d, st, r.w);
      }
    });
    const m = rings.length, up = axis === 'y' ? Math.sign(rings[m - 1].p[1] - rings[0].p[1]) : -Math.sign(rings[m - 1].p[2] - rings[0].p[2]);
    const face = (a, b, c) => (up > 0 ? this.idx.push(a, b, c) : this.idx.push(a, c, b));
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) {
      const a = first + j * n + i, b = first + j * n + (i + 1) % n, c = a + n, d = b + n;
      face(a, c, b); face(b, c, d);
    }
    for (const [e, j, dir] of [[1, 0, 1], [2, m - 1, -1]]) if (close & e) {
      const r = rings[j], o = this.vert(r.p[0], r.p[1], r.p[2], surf ? surf(0, j, r) ?? s : s, r.w);
      for (let i = 0; i < n; i++) { const a = first + j * n + i, b = first + j * n + (i + 1) % n; if (dir > 0) face(o, a, b); else face(o, b, a); }
    }
    return this;
  }
  // an ellipsoid
  ball(p, r, s, w, n = 10, m = 6) {
    const rings = [];
    for (let j = 0; j <= m; j++) { const t = -1.5708 + (j + 0.35 * (j === 0) - 0.35 * (j === m)) / m * 3.14159; rings.push({ p: [p[0], p[1] + Math.sin(t) * r[1], p[2]], a: Math.cos(t) * r[0], b: Math.cos(t) * r[2], w }); }
    return this.loft(rings, n, s);
  }
  // a box with hard edges, centre p, turned by quaternion q
  box(p, size, s, w, q = null) {
    const v = new THREE.Vector3(), at = (i, j, k) => { v.set(i * size[0] / 2, j * size[1] / 2, k * size[2] / 2); if (q) v.applyQuaternion(q); return [v.x + p[0], v.y + p[1], v.z + p[2]]; };
    for (const f of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
      [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) this.quad(f.map(c => at(...c)), s, w);
    return this;
  }
  quad(c, s, w, rests = null) {
    const o = c.map((p, i) => this.vert(...p, s, w, rests?.[i]));
    this.idx.push(o[0], o[1], o[2], o[0], o[2], o[3]);
    return this;
  }
  // a flat strap through points, `wide` across, lying on what is under it (out: which way it faces at each point)
  strap(pts, out, wide, s, w) {
    const P = pts.map(p => new THREE.Vector3(...p)), first = this.n;
    P.forEach((p, i) => {
      const t = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize(), o = new THREE.Vector3(...out[i]).normalize(), side = t.clone().cross(o).normalize();
      for (const [e, h] of [[-1, 0], [-0.8, 0.012], [0.8, 0.012], [1, 0]]) { const q = p.clone().addScaledVector(side, e * wide / 2).addScaledVector(o, h); this.vert(q.x, q.y, q.z, s, w); }
    });
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 3; k++) { const a = first + i * 4 + k; this.idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    return this;
  }
  // a round tube bent smoothly through points, r[i] thick there and hanging on the bones w[i]; ends closed
  hose(pts, r, n, s, w) {
    const e = pts.length - 1, m = e * 2 + 1, P = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))).getPoints(m - 1), first = this.n, t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    P.forEach((p, i) => {
      t.subVectors(P[Math.min(i + 1, m - 1)], P[Math.max(i - 1, 0)]).normalize(); a.crossVectors(t, up).normalize(); b.crossVectors(a, t);
      const thick = (r[i >> 1] + r[(i + 1) >> 1]) / 2;
      for (let k = 0; k < n; k++) { const c = Math.cos(k / n * 6.28319) * thick, q = Math.sin(k / n * 6.28319) * thick; this.vert(p.x + a.x * c + b.x * q, p.y + a.y * c + b.y * q, p.z + a.z * c + b.z * q, s, w[i >> 1]); }
    });
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const q = first + j * n + i, e = first + j * n + (i + 1) % n; this.idx.push(q, q + n, e, e, q + n, e + n); }
    for (const [j, k] of [[0, 1], [m - 1, 0]]) { const o = this.vert(...pts[k ? 0 : e], s, w[k ? 0 : e]); for (let i = 0; i < n; i++) { const q = first + j * n + i, e = first + j * n + (i + 1) % n; if (k) this.idx.push(o, q, e); else this.idx.push(o, e, q); } }
    return this;
  }
  // what the body hides from the sky: between the legs, under the arms, beneath hem and helmet
  occlude(from, f) {
    for (let i = from; i < this.n; i++) { const k = f(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]); for (let j = 0; j < 3; j++) this.col[i * 3 + j] *= k; }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('color', F(this.col, 3)); g.setAttribute('aMat', F(this.mat, 4)); g.setAttribute('aRest', F(this.rest, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', F(this.sw, 4));
    g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

const mixW = (a, b, t) => (t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]);
const at = (t, ...stops) => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, b] = [stops[i - 1], stops[i]]; return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); } return stops[stops.length - 1][1]; };

// ---------- the ski, seen from above: full width d metres ahead of the middle of the boot ----------
const TIP = 0.54 * SKI, TAIL = 0.46 * SKI;
function skiWidth(d) {
  const w = v => 0.081 + v * v / (v < 0 ? 20 : 11.7);
  if (d > TIP - 0.085) { const u = (d - TIP + 0.085) / 0.085; return w(TIP - 0.085) * Math.sqrt(Math.max(1 - u * u, 0)); }
  if (d < -TAIL + 0.057) { const u = (-TAIL + 0.057 - d) / 0.057; return w(-TAIL + 0.057) * (1 - 0.22 * u ** 4); }
  return w(d);
}

// o: { q: facets (1 fine … 0.5 coarse), man, colours …, pack, hair, poles, board }
function body(o) {
  const S = new Skin(), n = v => Math.max(6, Math.round(v * o.q)), man = o.man ? 1 : 0;
  const coat = { c: o.coat, fold: 0.009, f: 0.022 }, sleeve = { ...coat, id: 1 }, legs = { c: o.legs, fold: 0.010, f: 0.012, id: 2 }, dark = { c: 0x1b1c1f, fold: 0.001 }, black = { c: 0x0c0d0e }, shell = { c: 0x25272a, f: 0.045 };
  const steel = { c: 0xc4c6c9, f: 0.9 };
  // jacket: hem, waist, chest, shoulders, collar
  const wT = y => (y < 1.11 ? mixW('pelvis', 'lumbar', smoothstep(0.98, 1.11, y)) : mixW('lumbar', 'chest', smoothstep(1.13, 1.29, y)));
  const wide = 1 + 0.13 * man, deep = 1 + 0.10 * man, hem = 0.888 - 0.075 * man;
  const T = [[hem + 0.02, 0.150, 0.095, 0.082], [hem, 0.186, 0.128, 0.082], [0.96, 0.184, 0.128, 0.086], [1.03, 0.165 + 0.02 * man, 0.118, 0.092], [1.07, 0.152 + 0.03 * man, 0.110, 0.095], [1.10, 0.147 + 0.03 * man, 0.107, 0.097], [1.14, 0.150 + 0.02 * man, 0.109, 0.099],
    [1.20, 0.157 + 0.01 * man, 0.114, 0.100], [1.28, 0.168, 0.123, 0.100], [1.36, 0.176, 0.128, 0.100], [1.41, 0.174, 0.121, 0.098], [1.445, 0.156, 0.108, 0.093], [1.472, 0.118, 0.092, 0.089], [1.494, 0.082, 0.079, 0.086], [1.525, 0.070, 0.073, 0.084], [1.548, 0.071, 0.074, 0.083], [1.545, 0.058, 0.060, 0.083]];
  S.loft(T.map(([y, a, b, z], j) => ({ p: [0, y, z], a: a * wide, b: b * deep, k: 2.35, w: wT(y), j })), n(24), coat, { surf: (t, j) => (j === 0 || j === T.length - 1 ? dark : null) });
  S.occlude(0, (x, y, z) => 1 - 0.45 * smoothstep(0.12, 0.17, Math.abs(x)) * smoothstep(1.02, 1.12, y) * smoothstep(1.46, 1.38, y) - 0.4 * smoothstep(1.47, 1.50, y));
  S.ball([0, 1.478, 0.196], [0.118 * wide, 0.052, 0.045], coat, [['chest', 1]], n(14), 6);           // the hood, stowed

  // neck, gaiter over mouth and nose, cheeks behind the goggles
  const hd = [['head', 1]];
  S.loft([[1.47, 0.050, 0.055, 0.082], [1.53, 0.055, 0.060, 0.076], [1.57, 0.062, 0.070, 0.062]].map(([y, a, b, z]) => ({ p: [0, y, z], a, b, w: mixW('chest', 'head', smoothstep(1.47, 1.56, y)) })), n(12), { c: o.gaiter, fold: 0.003 });
  S.ball([0, 1.580, 0.040], [0.064, 0.074, 0.070], { c: o.gaiter, fold: 0.003 }, hd, n(14), 7);
  S.ball([0, 1.603, -0.030], [0.016, 0.022, 0.020], { c: o.gaiter }, hd, 8, 5);
  S.ball([0, 1.645, 0.055], [0.069, 0.062, 0.080], { c: o.skin ?? 0xc4866a }, hd, n(12), 6);

  // helmet: an ellipsoid cut along a rim that is high over the brow and low at the neck
  const hs = 1 + 0.035 * man, C = [0, 1.654, 0.083], R = [0.1125 * hs, 0.118 * hs, 0.140 * hs], N = n(26), M = Math.max(6, Math.round(9 * o.q));
  const rim = t => { const a = Math.abs(Math.atan2(Math.cos(t), -Math.sin(t))); return at(a, [0, 0.030], [0.79, 0.006], [1.5, -0.062], [2.36, -0.082], [3.2, -0.088]); };   // a: angle from straight ahead
  const hm = { c: o.helmet, f: 0.05, id: 3 }, rows = [];
  for (let j = 0; j <= M; j++) rows.push(j / M);
  const base = S.n;
  for (const v of rows) for (let i = 0; i < N; i++) {
    const t = i / N * 6.28319, lo = Math.asin(clamp(rim(t) / R[1], -1, 1)), phi = lerp(1.45, lo, v ** 0.85), c = Math.cos(phi), brim = v === 1 && Math.sin(t) < -0.75 ? 0.012 : 0;
    S.vert(C[0] + Math.cos(t) * c * R[0], C[1] + Math.sin(phi) * R[1], C[2] + Math.sin(t) * (c * R[2] + brim), hm, hd);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = base + j * N + i, b = base + j * N + (i + 1) % N, c = a + N, d = b + N; S.idx.push(a, b, c, b, d, c); }
  const crown = S.vert(C[0], C[1] + R[1] * 0.998, C[2], hm, hd);
  for (let i = 0; i < N; i++) S.idx.push(crown, base + (i + 1) % N, base + i);
  // its lining, ear pads and vents
  const lip = S.n;
  for (const q of [1, 0.86]) for (let i = 0; i < N; i++) { const t = i / N * 6.28319, phi = Math.asin(clamp(rim(t) / R[1], -1, 1)), c = Math.cos(phi) * q; S.vert(Math.cos(t) * c * R[0], C[1] + rim(t) + (q < 1 ? 0.004 : 0), C[2] + Math.sin(t) * c * R[2], black, hd); }
  for (let i = 0; i < N; i++) { const a = lip + i, b = lip + (i + 1) % N; S.idx.push(a, b, a + N, b, b + N, a + N); }
  for (const s of [-1, 1]) S.ball([s * 0.080 * hs, 1.583, 0.088], [0.017, 0.046, 0.050], dark, hd, n(10), 6);
  const slot = (az, el, w, h, turn = 0) => {
    const c = Math.cos(el), p = [Math.sin(az) * c * R[0] * 1.004, C[1] + Math.sin(el) * R[1] * 1.004, C[2] - Math.cos(az) * c * R[2] * 1.004];
    const nn = new THREE.Vector3((p[0]) / R[0] ** 2, (p[1] - C[1]) / R[1] ** 2, (p[2] - C[2]) / R[2] ** 2).normalize(), x = new THREE.Vector3(0, 1, 0).cross(nn).normalize(), y = nn.clone().cross(x);
    const X = x.clone().multiplyScalar(Math.cos(turn)).addScaledVector(y, Math.sin(turn)), Y = nn.clone().cross(X), q = (i, j) => [0, 1, 2].map(k => p[k] + X.getComponent(k) * i * w / 2 + Y.getComponent(k) * j * h / 2 + nn.getComponent(k) * 0.0012);
    S.quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], black, hd);
  };
  if (o.q > 0.7) {
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) slot(s * (0.62 + i * 0.62), 0.86, 0.052, 0.011, s * 0.35); slot(Math.PI - s * 0.33, 0.30, 0.026, 0.007); slot(Math.PI - s * 0.36, 0.10, 0.024, 0.007); }
    slot(Math.PI, 0.42, 0.030, 0.007); slot(Math.PI, 0.62, 0.009, 0.022);
  }
  // goggles: a mirror bent round the face, its frame, and the strap round the helmet
  const G = (rx, y, r) => { const t = rx / r; return [Math.sin(t) * r, 1.638 + y, 0.075 + 0.012 - Math.cos(t) * r * 1.06]; };
  const lens = { c: o.lens, f: 0.92 }, fr = { c: 0x151517, f: 0.05 };
  for (const [w, h, r, s] of [[0.180, 0.104, 0.1115, fr], [0.160, 0.086, 0.1145, lens]]) {
    const first = S.n, U = 12;
    for (let i = 0; i <= U; i++) { const x = (i / U - 0.5) * w, e = Math.abs(i / U - 0.5) * 2, top = h / 2 * (1 - 0.28 * e ** 4), bot = -h / 2 * (1 - 0.36 * e ** 4) + 0.018 * Math.max(0, 1 - e * 4); for (const y of [bot, 0, top]) S.vert(...G(x, y, r), s, hd); }
    for (let i = 0; i < U; i++) for (let k = 0; k < 2; k++) { const a = first + i * 3 + k; S.idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  {
    const first = S.n, U = n(22);
    for (let i = 0; i <= U; i++) { const a = 0.95 + (6.28319 - 1.9) * i / U, yy = -0.004 - 0.012 * Math.cos(a); for (const y of [-0.021, 0.021]) { const e = Math.asin((yy + y) / R[1]), c = Math.cos(e) * 1.022; S.vert(Math.sin(a) * c * R[0], C[1] + yy + y, C[2] - Math.cos(a) * c * R[2], { c: o.strapC ?? 0x151513, fold: 0.0005 }, hd); } }
    for (let i = 0; i < U; i++) { const a = first + i * 2; S.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }

  // arms and gloves, legs and boots, twice
  for (const s of [-1, 1]) {
    const H = s < 0 ? 'L' : 'R', x = s * 0.165, uarm = 'uarm' + H, farm = 'farm' + H, hand = [['hand' + H, 1]], fat = 1 + 0.13 * man;
    const arm0 = S.n, wa = y => (y > 1.40 ? mixW(uarm, 'chest', smoothstep(1.40, 1.50, y) * 0.7) : mixW(farm, uarm, smoothstep(1.075, 1.175, y)));
    S.loft([[1.486, 0.016], [1.479, 0.034], [1.458, 0.052], [1.428, 0.062], [1.38, 0.0635], [1.30, 0.060], [1.22, 0.057], [1.17, 0.056], [1.145, 0.0565], [1.124, 0.0575], [1.10, 0.0555], [1.06, 0.053], [0.98, 0.0495], [0.91, 0.0465], [0.893, 0.0455], [0.897, 0.030]]
      .map(([y, r]) => ({ p: [x * (1 + 0.04 * man), y, 0.08], a: r * fat, b: r * fat * 1.03, w: wa(y) })), n(13), sleeve);
    S.occlude(arm0, (px, y) => 1 - 0.45 * smoothstep(0.02, -0.05, s * (px - x)) * smoothstep(0.95, 1.05, y));
    const glove = { c: o.glove ?? 0x1c1d20, fold: 0.002, f: 0.022 };
    if (o.poles && o.q > 0.7) {
      // cuff, wrist strap and back of the hand; then the fist, which stays closed round the grip however the pole hangs
      S.loft([[0.935, 0.034, 0.036, 0], [0.893, 0.0365, 0.0385, 0], [0.878, 0.037, 0.039, 0], [0.876, 0.039, 0.041, 0], [0.862, 0.039, 0.041, 0], [0.860, 0.037, 0.039, 0], [0.846, 0.0375, 0.042, 0.003], [0.830, 0.037, 0.045, 0.008], [0.814, 0.033, 0.045, 0.013], [0.800, 0.024, 0.040, 0.017], [0.792, 0.008, 0.022, 0.019]]
        .map(([y, a, b, c]) => ({ p: [x + s * c, y, 0.078], a: a * fat, b: b * fat, k: 2.5, w: hand })), n(14), glove, { surf: (t, j) => (j === 3 || j === 4 ? { c: 0x2c2e32, f: 0.03 } : null) });
      const pw = [['pole' + H, 1]], at3 = (u, y, z) => [x + s * u, 0.799 + y, 0.08 + z];
      [[0.0435, 0.0124], [0.0215, 0.0128], [-0.0005, 0.0122], [-0.0210, 0.0108]].forEach(([y, r]) => {
        S.hose([[0.020, 0.024], [0.034, 0.010], [0.0375, -0.008], [0.029, -0.026], [0.008, -0.0325], [-0.014, -0.030], [-0.0285, -0.016], [-0.029, 0.002], [-0.021, 0.016], [-0.006, 0.022]].map(([u, z]) => at3(u, y, z)),
          [0.7, 1.03, 1.10, 1.04, 0.98, 1.02, 0.98, 0.93, 0.86, 0.6].map(k => k * r), 10, glove, Array(10).fill(pw));
      });
      // the thumb, from the wrist along the inner side, over the ends of the first two fingers
      const both = u => [['hand' + H, 1 - u], ['pole' + H, u]];
      S.hose([[x - s * 0.006, 0.866, 0.056], [x - s * 0.022, 0.848, 0.050], at3(-0.036, 0.041, 0.014), at3(-0.043, 0.039, -0.004), at3(-0.038, 0.035, -0.021), at3(-0.030, 0.033, -0.031)],
        [0.012, 0.0165, 0.0165, 0.0145, 0.0130, 0.0070], 10, glove, [both(0), both(0), both(0.7), both(1), both(1), both(1)]);
    } else {
      S.loft([[0.935, 0.036], [0.89, 0.0385], [0.868, 0.040], [0.850, 0.043], [0.825, 0.050], [0.795, 0.0525], [0.768, 0.048], [0.752, 0.034], [0.748, 0.012]].map(([y, r]) => ({ p: [x, y, 0.078], a: r * fat * 0.92, b: r * fat, k: 2.4, w: hand })), n(12), glove);
      S.ball([x - s * 0.030, 0.815, 0.036], [0.017, 0.034, 0.019], glove, hand, 8, 5);
    }
    if (o.poles) {
      const w = [['pole' + H, 1]], P = (y, r) => ({ p: [x, 0.799 + y, 0.08], a: r, b: r * (y > -0.066 ? 1.12 : 1), w }), grip = { c: 0x161719, f: 0.03 }, shaft = { c: o.poleC ?? 0x101113, f: 0.09 };
      S.loft([P(0.0745, 0.014), P(0.0720, 0.0205), P(0.066, 0.0225), P(0.058, 0.0215), P(0.050, 0.0165), P(0.020, 0.016), P(-0.040, 0.016), P(-0.052, 0.019), P(-0.062, 0.018), P(-0.068, 0.010)], n(12), grip);
      S.loft([P(-0.066, 0.0092), P(-0.5, 0.0088), P(-1.0, 0.0075), P(-1.02, 0.007), P(-1.06, 0.005), P(-1.085, 0.002)], 6, shaft);
      S.loft([P(-0.992, 0.008), P(-1.012, 0.030), P(-1.020, 0.0385), P(-1.025, 0.034), P(-1.022, 0.008)], 10, grip);
    }

    // trousers: one tube from hip to boot
    const leg0 = S.n, hx = y => s * at(y, [0.209, 0.127], [0.554, 0.108], [0.969, 0.090]), wl = y => (y > 0.86 ? mixW('thigh' + H, 'pelvis', smoothstep(0.86, 1.0, y) * 0.75) : mixW('shank' + H, 'thigh' + H, smoothstep(0.485, 0.625, y)));
    S.loft([[0.985, 0.055, 0.070], [0.95, 0.084, 0.098], [0.90, 0.096, 0.108], [0.84, 0.0975, 0.105], [0.76, 0.094, 0.099], [0.68, 0.090, 0.095], [0.62, 0.087, 0.093], [0.585, 0.086, 0.094], [0.554, 0.086, 0.096], [0.52, 0.084, 0.092], [0.46, 0.082, 0.091], [0.38, 0.080, 0.092], [0.30, 0.0795, 0.092], [0.235, 0.080, 0.092], [0.207, 0.0785, 0.091], [0.215, 0.055, 0.065]]
      .map(([y, a, b]) => ({ p: [hx(y), y, 0.072], a: a * fat, b: b * fat, k: 2.15, w: wl(y) })), n(15), legs, { surf: (t, j) => (j === 15 ? black : null) });

    S.occlude(leg0, (px, y) => 1 - 0.5 * smoothstep(0.02, -0.06, s * px - Math.abs(hx(y))) * smoothstep(0.30, 0.62, y) - 0.25 * smoothstep(0.80, 0.92, y));
    // boot: a boxy lower shell, the cuff under the trouser leg, a sole, two buckles
    const fx = s * 0.130, ft = [['foot' + H, 1]], bs = o.board ? 1.05 : 1;
    S.loft([[0.1475, 0.034, 0.030, 0.095], [0.142, 0.040, 0.044, 0.110], [0.115, 0.046, 0.058, 0.128], [0.06, 0.050, 0.066, 0.137], [0.00, 0.0515, 0.058, 0.130], [-0.05, 0.052, 0.042, 0.115], [-0.10, 0.048, 0.031, 0.103], [-0.13, 0.039, 0.024, 0.095], [-0.146, 0.026, 0.017, 0.088]]
      .map(([z, a, b, y]) => ({ p: [fx, y, z], a: a * bs, b: b * bs, k: 3, w: ft })), n(12), { c: o.boot ?? 0x26282b, f: 0.05 }, { axis: 'z' });
    S.loft([[0.13, 0.054, 0.066], [0.18, 0.057, 0.070], [0.25, 0.058, 0.070], [0.32, 0.054, 0.064]].map(([y, a, b]) => ({ p: [s * at(y, [0.149, 0.130], [0.554, 0.108]), y, 0.07], a, b, w: mixW('foot' + H, 'shank' + H, smoothstep(0.13, 0.22, y)) })), n(12), { c: o.boot ?? 0x26282b, f: 0.05 });
    S.box([fx, 0.058, 0.128], [0.069, 0.030, 0.040], shell, ft).box([fx, 0.054, -0.133], [0.069, 0.020, 0.030], shell, ft).box([fx, 0.056, 0], [0.085, 0.022, 0.225], shell, ft);
    if (o.q > 0.7 && !o.board) for (const [y, z] of [[0.160, -0.030], [0.138, -0.082]]) {
      S.box([fx + s * 0.050, y - 0.012, z], [0.007, 0.012, 0.040], steel, ft); S.box([fx, y + 0.010, z], [0.075, 0.006, 0.014], steel, ft);
    }

    if (!o.board) {
      // ski: 1.63 m, cut from the width function; top, bevelled edges, base
      const w = [['ski' + H, 1]], top = { c: o.ski, f: 0.05, kind: 1, id: 1 }, side = { c: 0x111214, f: 0.04 }, edge = { c: 0xb9bcc0, f: 0.9 }, fine = o.q > 0.7, mid = fine ? 20 : 12, arc = fine ? 12 : 5, sta = [-TAIL, -TAIL + 0.015, -TAIL + 0.040];
      for (let i = 0; i <= mid; i++) sta.push(lerp(-TAIL + 0.057, TIP - 0.085, i / mid));
      for (let i = 1; i <= arc; i++) sta.push(TIP - 0.085 + 0.085 * Math.sin(i / arc * 1.5708));          // close together where it is round
      const K = sta.length - 1;
      const prof = d => ({ w: Math.max(skiWidth(d), 0.004), t: at(d, [-TAIL, 0.005], [0, 0.014], [TIP - 0.2, 0.007], [TIP, 0.004]), y: 0.052 * Math.max(0, (d - TIP + 0.23) / 0.23) ** 2.1 + 0.012 * Math.max(0, (-TAIL + 0.06 - d) / 0.06) ** 2 });
      const strip = (f, st) => { const a0 = S.n; sta.forEach(d => { const q = prof(d); for (const [u, v] of f(q)) S.vert(fx + u, q.y + v, -d, st, w, [u, d, s]); }); for (let i = 0; i < K; i++) { const a = a0 + i * 2; S.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
      strip(q => [[-q.w / 2 + 0.002, q.t], [q.w / 2 - 0.002, q.t]], top);
      for (const e of [-1, 1]) {
        const o2 = f => (e > 0 ? f : q => f(q).reverse());
        strip(o2(q => [[e * (q.w / 2 - 0.002), q.t], [e * q.w / 2, q.t * 0.55]]), steel); strip(o2(q => [[e * q.w / 2, q.t * 0.55], [e * q.w / 2, 0.002]]), side); strip(o2(q => [[e * q.w / 2, 0.002], [e * (q.w / 2 - 0.002), 0]]), edge);
      }
      strip(q => [[q.w / 2 - 0.002, 0], [-q.w / 2 + 0.002, 0]], { c: o.base ?? 0x16181b, f: 0.05 });
      // binding: toe piece, heel piece with its lever, steel between them
      const hs2 = { c: 0x2f3032, f: 0.045 };
      S.loft([[-0.112, 0.024, 0.008, 0.026], [-0.150, 0.036, 0.024, 0.040], [-0.185, 0.033, 0.024, 0.040], [-0.235, 0.022, 0.016, 0.032], [-0.262, 0.017, 0.010, 0.026]].map(([z, a, b, y]) => ({ p: [fx, y, z], a, b, k: 4, w })), n(10), hs2, { axis: 'z' });
      S.loft([[0.298, 0.022, 0.012, 0.026], [0.270, 0.031, 0.026, 0.044], [0.215, 0.033, 0.036, 0.056], [0.170, 0.032, 0.036, 0.062], [0.148, 0.026, 0.018, 0.066]].map(([z, a, b, y]) => ({ p: [fx, y, z], a, b, k: 4, w })), n(10), hs2, { axis: 'z' });
      S.box([fx, 0.022, 0.09], [0.062, 0.016, 0.16], hs2, w).box([fx, 0.020, -0.09], [0.058, 0.012, 0.10], hs2, w);
      S.box([fx, 0.070, -0.150], [0.052, 0.004, 0.012], steel, w).box([fx, 0.096, 0.205], [0.022, 0.006, 0.070], steel, w);
      for (const e of [-1, 1]) S.box([fx + e * 0.046, 0.030, 0.165], [0.006, 0.006, 0.11], steel, w);
    }
  }
  S.loft([[1.0, 0.148, 0.105, 0.082], [0.95, 0.165, 0.114, 0.080], [0.90, 0.158, 0.110, 0.078], [0.85, 0.118, 0.098, 0.076], [0.81, 0.060, 0.080, 0.074], [0.80, 0.02, 0.04, 0.074]].map(([y, a, b, z]) => ({ p: [0, y, z], a: a * wide, b: b * deep, k: 2.3, w: [['pelvis', 1]] })), n(18), legs);

  if (o.board) snowboard(S, o, n);
  if (o.hair) {
    const wh = y => { const u = clamp((1.555 - y) / 0.11, 0, 3.99), i = Math.floor(u); return i > 2 ? [['hair3', 1]] : mixW('hair' + i, 'hair' + (i + 1), smoothstep(0.55, 1, u - i)); }, H = { c: o.hair, f: 0.035, kind: 3 };
    S.loft([[1.575, 0.012, 0.012], [1.555, 0.021, 0.019], [1.52, 0.031, 0.025], [1.45, 0.037, 0.027], [1.36, 0.034, 0.024], [1.27, 0.027, 0.019], [1.18, 0.018, 0.012], [1.115, 0.004, 0.003]].map(([y, a, b]) => ({ p: [0, y, 0.185], a, b, w: wh(y) })), n(10), H);
    S.loft([[1.565, 0.023], [1.555, 0.027], [1.543, 0.025]].map(([y, r]) => ({ p: [0, y, 0.185], a: r, b: r, w: [['hair0', 1]] })), 10, { c: 0xa25426 });
  }
  if (o.pack) pack(S, o, n);
  return S.geometry();
}

// an insulated pack, 27 × 42 × 15 cm (a man's: 30 × 48 × 17), straps over the shoulders and round the hips
function pack(S, o, n) {
  const m = o.man ? 1 : 0, W = 0.135 + 0.015 * m, D = 0.078 + 0.010 * m, y0 = 0.985 - 0.03 * m, y1 = 1.405 + 0.03 * m, z = 0.308 + 0.02 * m, w = [['pack', 1]], ch = [['chest', 1]];
  const cloth = { c: o.pack, fold: 0.006, f: 0.03 }, web = { c: 0x17171a };
  S.loft([[y0, 0.72, 0.6], [y0 + 0.008, 0.9, 0.84], [y0 + 0.03, 1, 1], [y0 + 0.14, 1.01, 1.03], [y1 - 0.092, 1.01, 1.03], [y1 - 0.088, 0.985, 0.995], [y1 - 0.078, 0.985, 0.995], [y1 - 0.074, 1.01, 1.02], [y1 - 0.03, 1, 0.98], [y1 - 0.008, 0.92, 0.84], [y1, 0.76, 0.6]].map(([y, a, b]) => ({ p: [0, y, z], a: W * a, b: D * b, k: 4.2, w })), n(28), cloth, { surf: (t, j) => (j === 5 || j === 6 ? web : null) });
  // its outer face carries the printed panel
  const f = z + D * 1.035 + 0.003, pw = W * 0.80, p0 = y0 + 0.045, p1 = y1 - 0.100;
  S.quad([[-pw, p0, f], [pw, p0, f], [pw, p1, f], [-pw, p1, f]], { c: 0xffffff, kind: 2 }, w, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  S.strap([[-0.030, y1 - 0.004, z], [-0.020, y1 + 0.028, z], [0.020, y1 + 0.028, z], [0.030, y1 - 0.004, z]], [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], 0.018, web, w);
  for (const s of [-1, 1]) {
    S.box([s * (W + 0.004), (y0 + y1) / 2, z - 0.01], [0.006, (y1 - y0) * 0.72, 0.020], web, w);
    const q = 1 + 0.10 * m;
    S.strap([[s * 0.070, 1.385, 0.226], [s * 0.078 * q, 1.482, 0.155], [s * 0.088 * q, 1.482, 0.045], [s * 0.100 * q, 1.425, -0.018], [s * 0.112 * q, 1.330, -0.034 * q], [s * 0.128 * q, 1.220, -0.018 * q], [s * 0.150 * q, 1.120, 0.045], [s * 0.155 * q, 1.060, 0.140], [s * 0.130, 1.040, 0.225]],
      [[0, 0.5, 1], [0, 1, 0.3], [0, 1, -0.6], [0, 0.4, -1], [0, 0, -1], [s * 0.4, 0, -1], [s, 0, -0.5], [s, 0, 0.2], [s, 0, 0.6]].map(v => v.map((c, i) => (i === 0 ? c : c))), 0.050, { c: 0x34373e }, ch);
  }
  S.strap([[-0.105, 1.335, -0.040], [0, 1.335, -0.048], [0.105, 1.335, -0.040]], [[0, 0, -1], [0, 0, -1], [0, 0, -1]], 0.020, web, ch);
}

// 1.58 m, 25.5 cm at the waist; strap bindings 55 cm apart. It hangs on the bone skiL.
function snowboard(S, o, n) {
  const w = [['skiL', 1]], K = 26, L = 1.58, bx = -0.130, hw = d => { const a = Math.abs(d), e = d > 0 ? 0.20 : 0.17, r = L / 2 - e; return a < r ? 0.1275 + a * a / 16.2 : (0.1275 + r * r / 16.2) * Math.sqrt(Math.max(1 - ((a - r) / e) ** 2.2, 0)); };
  const pr = d => ({ w: Math.max(hw(d), 0.004), y: (d > 0 ? 0.055 : 0.045) * Math.max(0, (Math.abs(d) - 0.58) / 0.21) ** 2, t: 0.010 - 0.005 * Math.abs(d) / 0.79 });
  const sta = Array.from({ length: K + 1 }, (_, i) => { const u = i / K * 2 - 1; return Math.sign(u) * (L / 2) * (1 - (1 - Math.abs(u)) ** 1.25); });
  const strip = (f, st) => { const a0 = S.n; for (const d of sta) { const q = pr(d); for (const [u, v] of f(q)) S.vert(bx + u, q.y + v, -d, st, w, [u, d, 0]); } for (let i = 0; i < K; i++) { const a = a0 + i * 2; S.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  strip(q => [[-q.w, q.t], [q.w, q.t]], { c: o.ski, f: 0.05, kind: 1, id: 2 });
  strip(q => [[q.w, 0], [-q.w, 0]], { c: o.base, f: 0.06 });
  for (const e of [-1, 1]) strip(q => (e > 0 ? [[q.w, q.t], [q.w, 0]] : [[-q.w, 0], [-q.w, q.t]]), { c: 0x9da0a4, f: 0.9 });
  // bindings: baseplate, highback, straps; each boot turned out a little
  for (const [s, H, z, a] of [[-1, 'L', -0.275, 0.42], [1, 'R', 0.275, 0.10]]) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2 + a), P = (x, y, zz) => { const v = new THREE.Vector3(x, y, zz).applyQuaternion(q); return [bx + v.x, y, z + v.z]; }, d = { c: 0x202123, f: 0.04 };
    S.box(P(0, 0.018, 0), [0.125, 0.014, 0.25], d, w, q).box(P(0, 0.150, -0.02), [0.128, 0.030, 0.060], { c: o.band ?? 0x333538 }, w, q).box(P(0, 0.105, -0.115), [0.116, 0.024, 0.045], d, w, q);
    // highback: a shell round the calf, leaning forward
    const first = S.n, U = 8, V = 4;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const v = j / V, t = (i / U - 0.5) * lerp(2.5, 1.7, v), r = lerp(0.068, 0.074, v); S.vert(...P(Math.sin(t) * r, 0.03 + v * 0.235 - 0.02 * (Math.abs(t) > 0.7) * v, 0.075 + Math.cos(t) * r - v * 0.035), d, w); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const k = first + j * (U + 1) + i, m = k + U + 1; S.idx.push(k, k + 1, m, k + 1, m + 1, m); }
  }
}

// ---------- the material ----------
const FIG_PARS = /* glsl */`
  varying vec4 vMat; varying vec3 vRest; varying float vHead; uniform float uNoHead, uWorld; uniform sampler2D uNoise, uPrint; uniform vec3 uTrim; uniform vec4 uBand;
  // smooth noise, one unit per cell
  float sn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return textureLod( uNoise, ( i + f + 0.5 ) / 256.0, 0.0 ).a; }
  float near1( float x, float c, float w ) { x = ( x - c ) / w; return exp( - x * x ); }
  // creases, in metres: soft waves everywhere, and rings of folds where elbows, knees, waist and hems give
  float crease( vec3 q ) {
    vec2 c = vec2( q.x + q.z * 0.8, q.y );
    float w = sn( c * vec2( 13.0, 17.0 ) + 7.0 ), e = sn( c * vec2( 31.0, 47.0 ) + 31.0 );
    float a = vMat.w < 0.5 ? 0.85 * near1( q.y, 1.09, 0.05 ) + 0.35 * near1( q.y, 1.40, 0.06 )
      : vMat.w < 1.5 ? near1( q.y, 1.124, 0.07 ) + 0.5 * near1( q.y, 1.42, 0.04 ) + 0.45 * near1( q.y, 0.94, 0.04 )
      : near1( q.y, 0.554, 0.08 ) + 0.75 * near1( q.y, 0.27, 0.05 ) + 0.5 * near1( q.y, 0.86, 0.05 );
    float ring = sin( ( q.y + 0.42 * ( q.x - q.z ) ) * 165.0 + 9.0 * w + 3.0 * e );
    return 1.15 * w + 0.32 * e + 0.55 * a * ring * ( 0.35 + 0.65 * e );
  }`;
const FIG = /* glsl */`
  float matt = 0.0;                                  // snow on something shiny takes its shine away
  if ( uNoHead * vHead > 0.3 ) discard;
  vec3 rest = vRest;
  if ( vMat.z > 2.5 ) {
    // hair: strands
    vec2 st = vec2( atan( rest.x, rest.z - 0.185 ) * 5.0, rest.y * 7.0 );
    diffuseColor.rgb *= 0.55 + 0.75 * sn( st * vec2( 2.0, 1.0 ) + 3.0 ) + 0.35 * sn( st * vec2( 6.0, 1.5 ) );
  } else if ( vMat.z > 1.5 ) diffuseColor.rgb = texture2D( uPrint, rest.xy ).rgb;     // the printed panel on the pack
  else if ( vMat.z > 0.5 ) {
    // ski: two slanting bars across the shovel and before the tail; on the board a pinstripe
    float px = fwidth( rest.y ) + fwidth( rest.x ) + 1e-4, bars = 0.0;
    if ( vMat.w < 1.5 ) {
      float u = rest.y + rest.x * 0.64;
      for ( int k = 0; k < 4; k ++ ) { float c = k == 0 ? 0.751 : k == 1 ? 0.712 : k == 2 ? -0.560 : -0.599; bars += 1.0 - smoothstep( 0.0148 - px * 0.5, 0.0148 + px * 0.5, abs( u - c ) ); }
    } else bars = 1.0 - smoothstep( 0.006 - px * 0.5, 0.006 + px * 0.5, abs( rest.x - 0.092 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, uTrim, clamp( bars, 0.0, 1.0 ) );
    // snow on top: crumbs of 3, 7 and 16 mm; what is too small to see at this distance melts into a veil
    float lies = smoothstep( 0.42, 1.0, 0.62 * sn( rest.xy * vec2( 23.0, 9.0 ) ) + 0.36 * sn( rest.xy * vec2( 71.0, 43.0 ) + 5.0 ) + 1.3 * abs( rest.x ) ) * ( 1.0 - 0.6 * smoothstep( 0.68, 0.82, rest.y ) );
    vec3 seen = vec3( 0.28, 0.34, 0.38 ) * ( 1.0 - smoothstep( vec3( 0.002, 0.005, 0.012 ), vec3( 0.006, 0.014, 0.032 ), vec3( px ) ) );
    float crumb = dot( seen, vec3( sn( rest.xy * 310.0 ), sn( rest.xy * 143.0 + 9.0 ), sn( rest.xy * 62.0 + 21.0 ) ) - 0.5 ) + 0.5;
    float soft = 0.05 + 0.5 * ( 1.0 - seen.x - seen.y - seen.z ), snow = smoothstep( - soft, soft, crumb - 1.02 + 0.66 * lies );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.84, 0.90 ), snow * 0.92 ); matt = snow;
  } else if ( vMat.w > 2.5 && vMat.w < 3.5 ) {
    if ( uBand.a > 0.5 ) { float e = fwidth( rest.x ); diffuseColor.rgb = mix( uBand.rgb, diffuseColor.rgb, smoothstep( 0.011 - e, 0.011 + e, abs( rest.x ) ) ); }
  } else if ( vMat.x > 0.0004 ) {
    if ( vMat.x > 0.0085 && vMat.w < 1.5 ) {
      float e = length( vec3( length( fwidth( rest ) ) ) ) * 0.5, ink = 0.0;
      if ( vMat.w < 0.5 && rest.z < 0.08 ) {
        // front zip, two chest pockets, two hand pockets
        ink = 1.0 - smoothstep( 0.0035, 0.0035 + e, abs( rest.x ) );
        float ax = abs( rest.x );
        ink = max( ink, ( 1.0 - smoothstep( 0.0028, 0.0028 + e, abs( ax - 0.074 ) ) ) * step( abs( rest.y - 1.335 ), 0.072 ) );
        ink = max( ink, ( 1.0 - smoothstep( 0.0030, 0.0030 + e, abs( ax - 0.118 + ( rest.y - 1.02 ) * 0.36 ) ) ) * step( abs( rest.y - 1.02 ), 0.070 ) );
      }
      if ( uBand.a > 0.5 ) diffuseColor.rgb = mix( uBand.rgb, diffuseColor.rgb, smoothstep( 0.024 - e, 0.024 + e, abs( rest.y - 1.318 ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.017, 0.015, 0.016 ), ink * 0.9 );
    }
    vec3 qx = dFdx( rest ), qy = dFdy( rest );
    float h = crease( rest ), grain = length( qx ) + length( qy );
    if ( grain < 0.022 ) {                                                    // farther off one cannot see them; at the rim of a sliver the differences run wild
      vec3 dpx = dFdx( - vViewPosition ), dpy = dFdy( - vViewPosition ), r1 = cross( dpy, normal ), r2 = cross( normal, dpx );
      float det = dot( dpx, r1 ), amp = vMat.x * ( 1.0 - smoothstep( 0.006, 0.022, grain ) );
      vec3 bent = abs( det ) * normal - sign( det ) * amp * ( ( crease( rest + qx ) - h ) * r1 + ( crease( rest + qy ) - h ) * r2 );
      float l2 = dot( bent, bent );
      if ( l2 > 1e-26 && l2 < 1e6 ) normal = bent * inversesqrt( l2 );
    }
    diffuseColor.rgb *= 0.80 + 0.26 * smoothstep( 0.1, 1.1, h );
  }`;
const FIG_SHEEN = /* glsl */`
  {
    vec3 eyeW = normalize( cameraPosition - wP ), Rw = reflect( - eyeW, wN );
    float metal = step( 0.5, vMat.y ), hard = step( 0.04, vMat.y ), fr = pow( clamp( 1.0 - dot( wN, eyeW ), 0.0, 1.0 ), 5.0 );
    vec3 F = metal > 0.5 ? diffuseColor.rgb : vec3( vMat.y + fr * mix( 0.06, 0.40, hard ) );
    vec3 under = mix( uGndE * 0.318, uHor, smoothstep( -0.25, 0.0, Rw.y ) );
    vec3 env = mix( under, skyIn( Rw ), smoothstep( -0.02, 0.05, Rw.y ) );
    float tight = metal > 0.5 ? 180.0 : vMat.z > 0.5 && vMat.z < 1.5 ? 420.0 : mix( 9.0, 50.0, hard ), hl = pow( max( dot( normalize( uSunW + eyeW ), wN ), 0.0 ), tight ) * ( tight + 8.0 ) * 0.04;
    float key = sunFace * sunVis * ( uFloodE.x > 0.0 ? 1.0 : keyShadow );
    totalEmissiveRadiance += F * ( 1.0 - matt ) * ( env * skyVis * ( metal > 0.5 ? 0.9 : 0.6 ) + uSunE * hl * key );
    if ( uFloodE.x > 0.0 ) totalEmissiveRadiance += F * floodAt( wP, wN, keyShadow ) * 0.25;
    if ( metal > 0.5 ) diffuseColor.rgb *= 0.25;
  }`;

function material(o) {
  const U = { uNoise: { value: noiseTexture() }, uPrint: { value: o.print ?? null }, uTrim: { value: new THREE.Color(o.trim) }, uBand: { value: new THREE.Vector4(0, 0, 0, 0) }, uBend: { value: new THREE.Vector2() }, uNoHead: { value: 0 }, uWorld: { value: 1 } };
  if (o.band) { const c = new THREE.Color(o.band); U.uBand.value.set(c.r, c.g, c.b, 1); }
  const m = lit({
    vertexColors: true, shade: true, solid: true, key: 'figure',
    patch: sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; attribute vec3 aRest; uniform vec2 uBend; varying vec4 vMat; varying vec3 vRest; varying float vHead;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat; vRest = aRest;\n vHead = dot( skinWeight, step( abs( skinIndex - 3.0 ), vec4( 0.1 ) ) + step( vec4( 20.5 ), skinIndex ) );\n if ( abs( aMat.z - 1.0 ) < 0.1 || ( aMat.z < 0.5 && position.y < 0.08 && abs( position.z ) > 0.32 ) ) transformed.y += ( position.x < 0.0 ? uBend.x : uBend.y ) * max( abs( position.z ) - 0.12, 0.0 ) * max( abs( position.z ) - 0.12, 0.0 );');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FIG_PARS}`)
        .replace('#include <normal_fragment_maps>', FIG)
        .replace('#include <lights_fragment_end>', `${FIG_SHEEN}\n#include <lights_fragment_end>`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = uWorld;');
    },
  });
  m.userData.u = U;
  return m;
}

// the panel on the pack: a label, webbing, a reflective strip; 256 × 384
export function print({ base, label, ink, text, strip }) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 384);
  for (let y = 0; y < 384; y += 3) { g.fillStyle = `rgba(255,255,255,${0.02 + 0.02 * ((y / 3) % 2)})`; g.fillRect(0, y, 256, 1); }
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 0, 5, 384); g.fillRect(251, 0, 5, 384); g.fillRect(0, 379, 256, 5);
  g.fillStyle = '#121214'; g.fillRect(34, 200, 26, 184); g.fillRect(196, 200, 26, 184);
  g.fillStyle = label; g.beginPath(); g.roundRect(22, 40, 212, 118, 12); g.fill();
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 92; do { g.font = `900 ${s}px Inter, "Helvetica Neue", Arial, sans-serif`; s -= 4; } while (g.measureText(text).width > 188);
  g.fillText(text, 128, 101);
  g.fillStyle = strip; g.fillRect(0, 236, 256, 26);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// The braid, link by link, in the chest's space (f: where the link begins, d: where it wants to go, a unit vector). It lies on
// the back, or beside the pack at her right: never through either, and never forward through the neck.
const LINK = 0.11, _e1 = new THREE.Vector3(), _d1 = new THREE.Vector3();
function lay(f, d, pack) {
  const low = (Math.min(0.17, f.z + 0.055) - f.z) / LINK;
  if (d.z < low) {
    const z = Math.min(low, 0.95), r = Math.hypot(d.x, d.y), k = Math.sqrt(1 - z * z);
    if (r > 0.05) d.set(d.x / r * k, d.y / r * k, z); else d.set(0, -k, z);
  }
  const inside = v => {
    _e1.copy(f).addScaledVector(v, LINK);
    const r = 0.06, a = Math.abs(_e1.x) - 0.150 + r, b = Math.abs(_e1.y - 1.18) - 0.235 + r, c = _e1.z - (pack ? 0.395 : 0.255) + r;      // back and pack: a box with round edges, open to the front
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r < 0.022;
  };
  if (!inside(d)) return;
  // turned toward the way out until there is room
  const x = pack ? 0.93 : 0, y = pack ? 0.33 : 0.29, z = pack ? 0.16 : 0.957, all = Math.acos(clamp(d.x * x + d.y * y + d.z * z, -1, 1)), s = Math.max(Math.sin(all), 1e-3);
  const at = u => { const a = Math.sin((1 - u) * all) / s, b = Math.sin(u * all) / s; return _d1.set(d.x * a + x * b, d.y * a + y * b, d.z * a + z * b); };
  let lo = 0, hi = 1;
  for (let i = 1; i <= 10; i++) if (!inside(at(i / 10))) { lo = (i - 1) / 10; hi = i / 10; break; }
  for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (inside(at(m))) lo = m; else hi = m; }
  d.copy(at(hi)).normalize();
}

// ---------- posing ----------
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
// yaw right, lean right, pitch forward
const turn = (yaw, roll, pitch, out) => out.setFromEuler(_e.set(-pitch, -yaw, -roll, 'YZX'));

export class Figure {
  constructor(o) {
    o = { q: 1, coat: 0xc8482c, legs: 0x2d303c, helmet: 0xe6e1d9, gaiter: 0x2c5d66, lens: 0xe8904e, ski: 0x0c4149, trim: 0xf07a22, poles: true, ...o };
    this.o = o; this.k = o.child ? 0.69 : o.man ? 1.071 : 1;        // a man of 1.80 m, a child of 1.16 m
    this.big = new THREE.Vector3().setScalar(o.child ? 1.26 : 1);      // children have large heads
    this.group = new THREE.Group();
    this.bones = BONES.map(() => new THREE.Bone());
    this.at = {};                                  // bone name → { p: position, q: rotation }, in figure space (unscaled)
    BONES.forEach((n, i) => { this.at[n] = { p: new THREE.Vector3(...pivot(n)), q: new THREE.Quaternion(), b: this.bones[i] }; });
    const inv = BONES.map(n => new THREE.Matrix4().makeTranslation(...pivot(n).map(v => -v)));
    this.material = material(o);
    this.mesh = new THREE.SkinnedMesh(body(o), this.material);
    this.mesh.bindMode = 'detached';
    this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4());
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.scale.setScalar(this.k);
    this.group.add(this.mesh);
    this.hair = [0, 1, 2, 3].map(() => new THREE.Vector3(0, -1, 0));
    this.bounce = 0; this.bounceV = 0;
    this.P = Figure.pose();
    this.solve(this.P);
  }

  // colours of the skis (or board) and of the jacket, for the shop
  paint(top, trim, coat = null) {
    const c = new THREE.Color(top), g = this.mesh.geometry, C = g.attributes.color, M = g.attributes.aMat;
    for (let i = 0; i < M.count; i++) if (M.getZ(i) === 1) C.setXYZ(i, c.r, c.g, c.b);
    if (coat !== null) {
      const a = new THREE.Color(this.o.coat), b = new THREE.Color(coat), f = [b.r / a.r, b.g / a.g, b.b / a.b];
      for (let i = 0; i < M.count; i++) if (M.getZ(i) === 0 && M.getW(i) < 1.5 && Math.abs(M.getX(i) - 0.009) < 1e-4) C.setXYZ(i, C.getX(i) * f[0], C.getY(i) * f[1], C.getZ(i) * f[2]);
      this.o.coat = coat;
    }
    C.needsUpdate = true; this.material.userData.u.uTrim.value.set(trim);
  }

  set headless(on) { this.material.userData.u.uNoHead.value = on ? 1 : 0; }
  // the one the camera follows: marked in the picture (alpha 0), so that post.js leaves it out of the motion blur
  set mine(on) { this.material.userData.u.uWorld.value = on ? 0 : 1; }

  // everything solve() listens to
  static pose() {
    return {
      yawL: 0, yawR: 0, edgeL: 0, edgeR: 0, liftL: 0, liftR: 0, pitchL: 0, pitchR: 0,   // skis: heading, edging, height above the snow, tips up
      stance: 0.27, lead: 0,             // m between the skis; m the right ski is ahead of the left
      lean: 0, leg: 0.72, back: 0.10,    // body: inclination, hip to ankle (0.42 … 0.82 m), hips behind the ankles
      hip: 0, twist: 0,                  // angulation: how far the trunk straightens up out of the lean; trunk turned against the skis
      trunk: 0.52, tuck: 0,              // trunk forward (0.17 upright … 1.35 tuck); arms from free (0) to tucked (1)
      look: 0, gaze: 0,                  // head turned; chin up (+) or down (−) from level
      armL: null, armR: null,            // hand positions [out, up, ahead] from the shoulder line's middle, in the trunk's heading
      pole: 0.80, poleOut: 0.18,         // poles: angle swept back from vertical, and outward
      plantL: 0, plantR: 0,              // 0 … 1: that basket reaches forward to the snow
      wind: 0, sway: 0,                  // air speed (m/s) and sideways pull (m/s²) for hair and pack
      up: null,                          // which way is up in figure space (default +y): for hair and the level head
      offL: null, offR: null,            // a ski that has come off: { p, q } in figure space
    };
  }

  _leg(H, hip, P, inward) {
    const s = H === 'L' ? -1 : 1, F = this.at['foot' + H], T = this.at['thigh' + H], K = this.at['shank' + H];
    _d.subVectors(F.p, hip); let l = _d.length();
    const max = THIGH + SHANK - 0.004; if (l > max) l = max;
    _d.normalize();
    const a = (THIGH * THIGH - SHANK * SHANK + l * l) / (2 * l), h = Math.sqrt(Math.max(THIGH * THIGH - a * a, 0));
    // the knee goes the way its ski points, a little toward the middle of the turn
    _a.set(inward + (this.o.board ? 0 : -s * 0.05), 0, -1).normalize().applyQuaternion(F.q);
    _a.addScaledVector(_d, -_a.dot(_d)).normalize();
    K.p.copy(hip).addScaledVector(_d, a).addScaledVector(_a, h);
    T.p.copy(hip);
    this._along(T.q, _b.subVectors(hip, K.p), _a); this._along(K.q, _b.subVectors(K.p, F.p), _a);
  }
  // a limb whose long axis (rest: +y) lies along `up`, its front toward `ahead`
  _along(q, up, ahead) {
    const y = _c.copy(up).normalize(), z = _v.copy(ahead).negate(); z.addScaledVector(y, -z.dot(y)).normalize();
    const x = this._x ??= new THREE.Vector3(); x.crossVectors(y, z);
    q.setFromRotationMatrix((this._m ??= new THREE.Matrix4()).makeBasis(x, y, z));
  }

  _arm(H, target, bend) {
    const U = this.at['uarm' + H], F = this.at['farm' + H], W = this.at['hand' + H];
    _d.subVectors(target, U.p); let l = _d.length(); const max = UPPER + FORE - 0.004;
    _d.normalize(); if (l > max) l = max;
    const a = (UPPER * UPPER - FORE * FORE + l * l) / (2 * l), h = Math.sqrt(Math.max(UPPER * UPPER - a * a, 0));
    _a.copy(bend).addScaledVector(_d, -bend.dot(_d)).normalize();
    F.p.copy(U.p).addScaledVector(_d, a).addScaledVector(_a, h);
    W.p.copy(U.p).addScaledVector(_d, l);
    // the hollow of the elbow faces away from where it bends to
    _b.copy(_a).negate();
    const n = this._n ??= new THREE.Vector3(); n.copy(_b);
    this._along(U.q, _b.subVectors(U.p, F.p), n); this._along(F.q, _b.subVectors(F.p, W.p), n);
    W.q.copy(F.q);
  }

  solve(P, dt = 0) {
    const A = this.at, o = this.o, put = (n, parent, rest) => A[n].p.set(rest[0] - REST_OF[parent][0], rest[1] - REST_OF[parent][1], rest[2] - REST_OF[parent][2]).applyQuaternion(A[parent].q).add(A[parent].p);
    const up = P.up ?? Y;
    // 1. skis (or the board) on the snow, boots on them
    if (o.board) {
      turn(P.yawL, P.edgeL, -P.pitchL, A.skiL.q); A.skiL.p.set(0, P.liftL + Math.abs(Math.sin(P.edgeL)) * 0.127, 0);
      A.skiR.p.copy(A.skiL.p); A.skiR.q.copy(A.skiL.q);
      for (const [H, z, a] of [['L', -0.275, 0.42], ['R', 0.275, 0.10]]) {
        const q = A['foot' + H].q.copy(A.skiL.q).multiply(_q.setFromAxisAngle(Y, -Math.PI / 2 + a));
        A['foot' + H].p.set(0, 0.022, z).applyQuaternion(A.skiL.q).add(A.skiL.p).add(_v.set(0, 0.105, 0.070).applyQuaternion(q));
      }
    } else for (const [H, s] of [['L', -1], ['R', 1]]) {
      const K = A['ski' + H], E = P['edge' + H];
      turn(P['yaw' + H], E, -P['pitch' + H], K.q);
      K.p.set(s * P.stance / 2, P['lift' + H] + Math.abs(Math.sin(E)) * 0.040, -s * P.lead / 2);
      A['foot' + H].q.copy(K.q); A['foot' + H].p.set(0, 0.149, 0.07).applyQuaternion(K.q).add(K.p);
    }
    // 2. the pelvis over the middle of the feet, along the lean
    const feet = _b.copy(A.footL.p).add(A.footR.p).multiplyScalar(0.5), pel = A.pelvis;
    const facing = o.board ? 1.0 : P.twist * 0.45, roll = P.lean - P.hip * 0.45;
    pel.p.set(Math.sin(P.lean) * P.leg, Math.cos(P.lean) * P.leg, P.back).add(feet);
    turn(facing, roll, P.trunk * 0.42, pel.q);
    // 3. legs; if one cannot reach, the pelvis comes down
    for (let i = 0; i < 3; i++) {
      let far = 0;
      for (const [H, s] of [['L', -1], ['R', 1]]) { _v.set(s * 0.085, 0, 0).applyQuaternion(pel.q).add(pel.p); far = Math.max(far, _v.distanceTo(A['foot' + H].p) - (THIGH + SHANK - 0.006)); }
      if (far <= 0) break;
      pel.p.addScaledVector(_v.set(Math.sin(P.lean), Math.cos(P.lean), 0), -far * 1.05);
    }
    for (const [H, s] of [['L', -1], ['R', 1]]) this._leg(H, (this._h ??= new THREE.Vector3()).set(s * 0.085, 0, 0).applyQuaternion(pel.q).add(pel.p), P, Math.sin(P.lean) * 0.18);
    // 4. spine
    const yaw = o.board ? 0.85 + P.twist : P.twist;
    put('lumbar', 'pelvis', REST.lumbar); turn(facing + (yaw - facing) * 0.5, P.lean - P.hip * 0.75, P.trunk * 0.74, A.lumbar.q);
    put('chest', 'lumbar', REST.chest); turn(yaw, P.lean - P.hip, P.trunk, A.chest.q);
    put('head', 'chest', REST.head);
    // the head stays nearly level whatever the body does, chin up by `gaze`
    turn(P.look, (P.lean - P.hip) * 0.35, -P.gaze, A.head.q);
    if (P.up) A.head.q.premultiply(_q.setFromUnitVectors(Y, _v.copy(up).lerp(Y, 0.3).normalize()));
    // 5. arms: free hands ahead and out, or tucked under the chin
    const k = P.tuck, C = A.chest, away = this._aw ??= new THREE.Vector3(), tgt = this._tg ??= new THREE.Vector3(), mid = this._mi ??= new THREE.Vector3();
    mid.set(0, 0.130, -0.03).applyQuaternion(C.q).add(C.p);
    const yq = (this._yq ??= new THREE.Quaternion()).setFromEuler(_e.set(0, -yaw, -(P.lean - P.hip) * 0.8, 'YZX'));
    for (const [H, s] of [['L', -1], ['R', 1]]) {
      put('uarm' + H, 'chest', [s * REST.uarm[0], REST.uarm[1], REST.uarm[2]]);
      const free = P['arm' + H] ?? ARM, pl = P['plant' + H];
      tgt.set(s * lerp(free[0] + pl * 0.04, 0.07, k), lerp(free[1] + pl * 0.10, -0.115, k), -lerp(free[2] + pl * 0.14, 0.375, k)).applyQuaternion(yq).add(mid);
      away.set(s * lerp(0.75, 0.55, k), lerp(-0.70, -0.9, k), lerp(0.55, 0.1, k)).applyQuaternion(yq);
      this._arm(H, tgt, away);
      if (o.poles) {
        // the shaft: hangs back and out; in a tuck it runs under the arm, along the ribs; planted, it reaches ahead
        const back = lerp(lerp(P.pole, 1.62, k), -0.42, pl), out = lerp(P.poleOut, 0.27, k), G = A['pole' + H];
        G.p.set(0, -0.075, 0).applyQuaternion(A['hand' + H].q).add(A['hand' + H].p);
        _d.set(s * Math.sin(out), -Math.cos(back) * Math.cos(out), Math.sin(back) * Math.cos(out)).applyQuaternion(yq);
        // a basket never goes through the snow
        const low = G.p.y + _d.y * 1.03; if (low < 0.015 + (P.lift ?? 0)) { _d.y = Math.min((0.015 - G.p.y) / 1.03, 0.4); _d.normalize(); }
        this._along(G.q, _d.negate(), _v.set(0, 0, -1).applyQuaternion(yq));
      }
    }
    // 6. what hangs on her: the pack on a soft spring, the hair in the wind
    if (dt > 0) {
      const g = -this.bounce * 1400 - this.bounceV * 37; this.bounceV += g * dt; this.bounce += this.bounceV * dt;
    }
    A.pack.q.copy(C.q); put('pack', 'chest', REST.pack); A.pack.p.addScaledVector(_v.set(0, 1, 0).applyQuaternion(C.q), clamp(this.bounce, -0.03, 0.03));
    if (o.hair) {
      _d.copy(up).negate().add(_v.set(-P.sway * 0.05, 0, 0.0032 * P.wind * P.wind));
      let from = _b.set(0, REST.hair0[1] - REST.head[1], REST.hair0[2] - REST.head[2]).applyQuaternion(A.head.q).add(A.head.p);
      const back = (this._back ??= new THREE.Quaternion()).copy(C.q).invert(), f = this._f ??= new THREE.Vector3();
      this.t = (this.t ?? 0) + dt * (3 + P.wind * 0.35);
      this.hair.forEach((h, i) => {
        const gust = 0.05 * Math.min(P.wind / 12, 1.4);
        f.copy(from).sub(C.p).applyQuaternion(back).add(_a.set(...REST.chest));
        _a.copy(_d).normalize(); _a.y += Math.sin(this.t - i * 0.9) * gust * (1 + i * 0.6); _a.x += Math.cos(this.t * 1.31 - i * 0.9) * gust;
        if (o.pack && f.x < 0.17) _a.add(_v.set(0.45, 0, 0).applyQuaternion(C.q));           // it slips off the pack to her right
        h.lerp(_a.normalize(), dt > 0 ? 1 - Math.exp(-dt * (16 - i * 2.5)) : 1).normalize();
        h.applyQuaternion(back); lay(f, h, o.pack); h.applyQuaternion(C.q);
        const J = A['hair' + i]; J.p.copy(from); this._along(J.q, _c.copy(h).negate().clone(), _v.set(0, 0, -1).applyQuaternion(A.head.q)); from = _b.copy(from).addScaledVector(h, LINK);
      });
    }
    // skis that came off lie where they fell
    for (const H of ['L', 'R']) if (P['off' + H]) { A['ski' + H].p.copy(P['off' + H].p).divideScalar(this.k); A['ski' + H].q.copy(P['off' + H].q); }
    const bend = E => (o.board ? 0.05 : 0.055) * Math.min(Math.abs(Math.tan(clamp(E, -1.1, 1.1))), 1.9), u = this.material.userData.u.uBend.value;
    u.set(bend(P.edgeL), bend(o.board ? P.edgeL : P.edgeR));
    // rest → pose
    for (const n of BONES) { const J = A[n]; J.b.matrixWorld.compose(J.p, J.q, n === 'head' ? this.big : ONE); }
    return this;
  }

  dispose() { this.group.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.skeleton.dispose(); }
}
const ONE = new THREE.Vector3(1, 1, 1);
const REST_OF = REST;
const ARM = [0.27, -0.33, 0.33];                // hands: 27 cm out, 33 cm below the shoulders and 33 cm ahead
