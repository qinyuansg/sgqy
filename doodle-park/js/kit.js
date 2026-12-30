// A box of soft modelling clay: rounded solids that merge into one painted mesh, shade each other, and can really be sliced.
import * as THREE from 'three';
import { clay } from './mat.js';
const { sin, cos, PI, max, min, abs, hypot, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = new THREE.Color(), rgb = c => { C.set(c); return [C.r, C.g, C.b]; };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// ---- shapes: { p, n, i } around the origin ----
const grid = (nu, nv, f, closeU) => { const p = [], n = [], i = []; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const [a, b] = f(u / nu, v / nv, u, v); p.push(...a); n.push(...b); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1; i.push(a, b, d, a, d, c); } return { p, n, i }; };
function sBox(w, h, d, r, seg, top = 1, topz = 1) {
  const H = [w / 2, h / 2, d / 2]; r = min(r, H[0] * .98, H[1] * .98, H[2] * .98); const p = [], n = [], I = [], ax = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  const line = s => { const o = []; for (let k = 0; k <= seg; k++) o.push(-s + r * (1 - cos(k / seg * PI / 2)) * .9999); for (let k = seg; k >= 0; k--) o.push(s - r * (1 - cos(k / seg * PI / 2)) * .9999); return o; };
  for (const [a, b, c] of ax) for (const sg of [1, -1]) { const A = line(H[a]), B = line(H[b]), k0 = p.length / 3; for (const y of B) for (const x of A) { const v = [0, 0, 0]; v[a] = x; v[b] = y; v[c] = sg * H[c]; const q = v.map((t, k) => max(-(H[k] - r), min(H[k] - r, t))), dl = v.map((t, k) => t - q[k]), l = hypot(...dl) || 1, m = dl.map(t => t / l); p.push(...q.map((t, k) => t + m[k] * r)); n.push(...m); } const nx = A.length; for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const e = k0 + j * nx + i, f = e + 1, g = e + nx, z = g + 1; sg > 0 ? I.push(e, f, z, e, z, g) : I.push(e, z, f, e, g, z); } }
  if (top !== 1 || topz !== 1) for (let k = 0; k < p.length; k += 3) { const t = p[k + 1] / h + .5, s = 1 + (top - 1) * t, u = 1 + (topz - 1) * t, ds = (top - 1) / h, du = (topz - 1) / h; const nx = n[k] / s, nz = n[k + 2] / u, ny = n[k + 1] - nx * p[k] * ds - nz * p[k + 2] * du, l = hypot(nx, ny, nz); n[k] = nx / l; n[k + 1] = ny / l; n[k + 2] = nz / l; p[k] *= s; p[k + 2] *= u; }
  return { p, n, i: I };
}
// Spin a profile [[r, y, nr, ny], …] around y.
const spin = (pr, seg) => grid(seg, pr.length - 1, (u, v, i, j) => { const a = -u * PI * 2, [r, y, nr, ny] = pr[j]; return [[cos(a) * r, y, sin(a) * r], [cos(a) * nr, ny, sin(a) * nr]]; });
function sCyl(r1, r2, h, b, seg, bs) { b = min(b, h * .49, max(r1, r2) * .9); const pr = [], sl = (r1 - r2) / h, l = hypot(1, sl), b1 = min(b, r1 * .95), b2 = min(b, r2 * .95); pr.push([0, -h / 2, 0, -1]); for (let k = 0; k <= bs; k++) { const a = -PI / 2 + k / bs * PI / 2; pr.push([r1 - b1 + cos(a) * b1, -h / 2 + b1 + sin(a) * b1, cos(a), sin(a) + (k === bs ? sl : 0)]); } for (let k = 0; k <= bs; k++) { const a = k / bs * PI / 2; pr.push([r2 - b2 + cos(a) * b2, h / 2 - b2 + sin(a) * b2, cos(a), sin(a) + (k ? 0 : sl)]); } pr.push([0, h / 2, 0, 1]); return spin(pr, seg); }
const sBall = (r, seg) => { const m = max(6, seg * .6 | 0); return spin(Array.from({ length: m + 1 }, (_, k) => { const a = -PI / 2 + k / m * PI; return [max(0, cos(a)) * r, sin(a) * r, cos(a), sin(a)]; }), seg); };
const sCap = (r, len, seg) => { const m = max(3, seg >> 2), pr = []; for (let k = 0; k <= m; k++) { const a = -PI / 2 + k / m * PI / 2; pr.push([max(0, cos(a)) * r, -len / 2 + sin(a) * r, cos(a), sin(a)]); } for (let k = 0; k <= m; k++) { const a = k / m * PI / 2; pr.push([max(0, cos(a)) * r, len / 2 + sin(a) * r, cos(a), sin(a)]); } return spin(pr, seg); };
const sTor = (R, r, su, sv, arc) => { const g = grid(su, sv, (u, v) => { const a = u * arc, b = v * PI * 2, x = cos(a), y = sin(a); return [[(R + cos(b) * r) * x, (R + cos(b) * r) * y, sin(b) * r], [cos(b) * x, cos(b) * y, sin(b)]]; }); return g; };
function sTube(pts, r, sv, su, taper) {
  const c = new THREE.CatmullRomCurve3(pts.map(q => q.isVector3 ? q : V(...q))), n = su || pts.length * 5, F = c.computeFrenetFrames(n, false), R = t => typeof r === 'function' ? r(t) : r * (taper ? 1 + (taper - 1) * t : 1), caps = 3, rows = []; for (let k = 0; k < caps; k++) { const a = PI / 2 * (1 - k / caps); rows.push([0, cos(a), -sin(a)]); } for (let k = 0; k <= n; k++) rows.push([k / n, 1, 0]); for (let k = caps - 1; k >= 0; k--) { const a = PI / 2 * (1 - k / caps); rows.push([1, cos(a), sin(a)]); }
  return grid(sv, rows.length - 1, (u, v, i, j) => { const [t, w, e] = rows[j], k = Math.round(t * n), P = c.getPointAt(t), N = F.normals[k], B = F.binormals[k], T = F.tangents[k], a = u * PI * 2, d = V().addScaledVector(N, cos(a)).addScaledVector(B, sin(a)), rr = R(t); P.addScaledVector(d, rr * w).addScaledVector(T, rr * e); d.multiplyScalar(w).addScaledVector(T, e).normalize(); return [[P.x, P.y, P.z], [d.x, d.y, d.z]]; });
}
// Pillow from an outline radius(angle): stars, hearts, flowers, petals, badges.
function sPuff(out, depth, rings, seg, pw = 2.4) {
  const p = [], i = [], ring = [], Z = t => depth * (1 - t ** pw) ** (1 / 2.1); for (const s of [1, -1]) { const c = p.length / 3; p.push(0, 0, s * depth); let prev = null; for (let k = 1; k <= rings; k++) { const t = k === rings ? 1 : (k / rings) ** .8, row = []; for (let a = 0; a < seg; a++) { if (k === rings && s < 0) { row.push(ring[a]); continue; } const th = a / seg * PI * 2, r = out(th) * t; row.push(p.length / 3); p.push(-sin(th) * r, cos(th) * r, k === rings ? 0 : s * Z(t)); } if (k === rings && s > 0) ring.push(...row); for (let a = 0; a < seg; a++) { const b = (a + 1) % seg; const T = prev ? [[prev[a], row[a], row[b]], [prev[a], row[b], prev[b]]] : [[c, row[a], row[b]]]; for (const q of T) i.push(...(s > 0 ? q : [q[0], q[2], q[1]])); } prev = row; } } return { p, n: normals(p, i), i };
}
export function normals(p, i) { const n = new Array(p.length).fill(0); for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } } for (let k = 0; k < n.length; k += 3) { const l = hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } return n; }
export const OUT = {
  star: (R, k = .52, soft = .5) => a => { const u = abs(((a / (PI * 2) * 5 + .5) % 1) - .5) * 2, s = u * (1 - soft) + u * u * (3 - 2 * u) * soft; return R * (1 - (1 - k) * s); },
  heart: R => a => { const t = a > PI ? PI * 2 - a : a; return R * (.62 + .46 * sin(min(PI, t * 1.32)) ** 1.1 * (t < 1.25 ? .62 + .38 * (t / 1.25) : 1) - .02 * t + (t > 2.2 ? .34 * ((t - 2.2) / .94) ** 2 : 0)); },
  flower: (R, n = 5, k = .3) => a => R * (1 - k + k * abs(cos(a * n / 2)) ** .7), round: R => () => R,
  drop: R => a => { const t = a > PI ? PI * 2 - a : a; return R * (.66 + .5 * (1 - min(1, t / 1.1)) ** 1.6); },
};

// ---- distance fields, only used to shade parts that touch ----
const SDF = { box: (x, y, z, s) => { const a = abs(x) - s[0] / 2, b = abs(y) - s[1] / 2, c = abs(z) - s[2] / 2; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0); }, ball: (x, y, z, s) => { const k = hypot(x / s[0], y / s[1], z / s[2]); return (k - 1) * min(s[0], s[1], s[2]); }, cyl: (x, y, z, s) => { const r = s[0] + (s[1] - s[0]) * (y / s[2] + .5), a = hypot(x, z) - r, b = abs(y) - s[2] / 2; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); }, cap: (x, y, z, s) => hypot(x, y - max(-s[1] / 2, min(s[1] / 2, y)), z) - s[0], tor: (x, y, z, s) => hypot(hypot(x, y) - s[0], z) - s[1] };

export class Kit {
  constructor() { this.s = []; this.mx = null; }
  /** Everything added inside fn is moved, turned and scaled together. */
  at(x, y, z, o, fn) { const keep = this.mx, m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), V(o.s || 1, o.sy || o.s || 1, o.s || 1)); this.mx = keep ? keep.clone().multiply(m) : m; fn(this); this.mx = keep; return this; }
  add(g, x, y, z, c, o = {}, sdf) {
    E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); Q.setFromEuler(E); M4.compose(V(x, y, z), Q, V(o.sx || 1, o.sy || 1, o.sz || 1)); const m = this.mx ? this.mx.clone().multiply(M4) : M4.clone(), nm = new THREE.Matrix3().getNormalMatrix(m), n = g.p.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3), v = V(), lo = 1e9; let y0 = 1e9, y1 = -1e9; for (let k = 1; k < g.p.length; k += 3) { y0 = min(y0, g.p[k]); y1 = max(y1, g.p[k]); }
    const a = rgb(c), b = o.c2 != null ? rgb(o.c2) : null; for (let k = 0; k < n; k++) { v.fromArray(g.p, k * 3); let col = a; if (b) { const t = (v.y - y0) / (y1 - y0 || 1), u = min(1, max(0, (t - (o.g0 ?? 0)) / ((o.g1 ?? 1) - (o.g0 ?? 0)))); col = a.map((q, i) => q + (b[i] - q) * u); } if (o.paint) { const r = o.paint(v.x, v.y, v.z, g.n[k * 3], g.n[k * 3 + 1], g.n[k * 3 + 2]); if (r != null) col = rgb(r); } K.set(col, k * 3); v.applyMatrix4(m).toArray(P, k * 3); v.fromArray(g.n, k * 3).applyMatrix3(nm).normalize().toArray(N, k * 3); }
    let I = g.i; if (m.determinant() < 0) { I = I.slice(); for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } }
    const ce = V().setFromMatrixPosition(m); this.s.push({ P, N, K, I, cap: rgb(o.cap ?? c), gl: o.glow ? 1 : o.gl ?? .16, fo: o.glow ? 1 : o.foil || 0, tag: o.tag, sdf: sdf && { f: SDF[sdf[0]], s: sdf[1], inv: m.clone().invert(), k: m.getMaxScaleOnAxis(), c: ce, r: sdf[2] * m.getMaxScaleOnAxis() }, solid: o.solid !== false && !!sdf && sdf[0] !== 'tor', noao: o.noao }); return this;
  }
  box(w, h, d, x, y, z, c, o = {}) { return this.add(sBox(w, h, d, o.r ?? min(w, h, d) * .22, o.seg ?? 2, o.top, o.topz), x, y, z, c, o, ['box', [w * max(1, ((o.top ?? 1) + 1) / 2), h, d], hypot(w, h, d) / 2]); }
  cyl(r, h, x, y, z, c, o = {}) { const q = o.axis === 'x' ? { ...o, rz: (o.rz || 0) + PI / 2 } : o.axis === 'z' ? { ...o, rx: (o.rx || 0) + PI / 2 } : o, r2 = r * (o.top ?? 1); return this.add(sCyl(r, r2, h, o.r ?? min(r, h) * .22, o.seg || 18, o.bs ?? 2), x, y, z, c, q, ['cyl', [r, r2, h], hypot(max(r, r2), h / 2)]); }
  cone(r, h, x, y, z, c, o = {}) { return this.cyl(r, h, x, y, z, c, { r: r * .3, ...o, top: o.top ?? .12 }); }
  ball(r, x, y, z, c, o = {}) { const s = [r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)]; return this.add(sBall(r, o.seg || 16), x, y, z, c, o, ['ball', [r, r, r], max(...s)]); }
  cap(r, len, x, y, z, c, o = {}) { const q = o.axis === 'x' ? { ...o, rz: (o.rz || 0) + PI / 2 } : o.axis === 'z' ? { ...o, rx: (o.rx || 0) + PI / 2 } : o; return this.add(sCap(r, len, o.seg || 12), x, y, z, c, q, ['cap', [r, len], r + len / 2]); }
  tor(R, r, x, y, z, c, o = {}) { return this.add(sTor(R, r, o.su || 28, o.seg || 9, o.arc || PI * 2), x, y, z, c, o, o.arc ? null : ['tor', [R, r], R + r]); }
  tube(pts, r, c, o = {}) { return this.add(sTube(pts, r, o.seg || 8, o.su, o.taper), 0, 0, 0, c, o); }
  puff(out, depth, x, y, z, c, o = {}) { return this.add(sPuff(out, depth, o.rings || 4, o.seg || 40, o.pw), x, y, z, c, o); }
  star(R, d, x, y, z, c, o = {}) { return this.puff(OUT.star(R, o.k, o.soft), d, x, y, z, c, { seg: 40, rings: 4, gl: .5, ...o }); }
  heart(R, d, x, y, z, c, o = {}) { return this.puff(OUT.heart(R), d, x, y, z, c, { seg: 36, rings: 4, gl: .5, ...o }); }
  wheel(r, w, x, y, z, c = 0x35334a, hub = 0xffc93c) { return this.cyl(r, w, x, y, z, c, { axis: 'x', seg: 20, r: w * .38, cap: 0x6a677f }).cyl(r * .52, w + .07, x, y, z, hub, { axis: 'x', seg: 14, gl: .55, cap: hub }); }
  lathe(pr, x, y, z, c, o = {}) { const q = pr.map(([r, h], k) => { const a = pr[max(0, k - 1)], b = pr[min(pr.length - 1, k + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = hypot(dr, dy) || 1; return [r, h, dy / l, -dr / l]; }); return this.add(spin(q, o.seg || 24), x, y, z, c, o); }
  // Soft contact shading from the neighbours' distance fields.
  shade(ground) {
    const S = this.s.filter(q => q.sdf && !q.noao), v = V(), w = V(), hs = [.05, .13, .28, .5], ws = [.42, .28, .18, .12]; for (const q of this.s) { const n = q.P.length / 3; q.A = new Float32Array(n); for (let k = 0; k < n; k++) { const x = q.P[k * 3], y = q.P[k * 3 + 1], z = q.P[k * 3 + 2], nx = q.N[k * 3], ny = q.N[k * 3 + 1], nz = q.N[k * 3 + 2]; let o = 0; for (let j = 0; j < 4; j++) { const h = hs[j]; v.set(x + nx * h, y + ny * h, z + nz * h); let d = ground != null ? min(h, v.y - ground) : h; for (const t of S) { if (t === q) continue; const e = v.distanceTo(t.sdf.c) - t.sdf.r; if (e > d) continue; w.copy(v).applyMatrix4(t.sdf.inv); const f = t.sdf.f(w.x, w.y, w.z, t.sdf.s) * t.sdf.k; if (f < d) d = f; } o += ws[j] * max(0, min(1, (h - d) / h)); } q.A[k] = min(.92, o * .95); } } this.shaded = true; return this;
  }
  geo(o = {}) { if (o.ao !== false && !this.shaded) this.shade(o.ground); return bake(this.s); }
  build(o = {}) { const m = new THREE.Mesh(this.geo(o), o.mat || clay(o.look || {})); m.castShadow = o.shadow !== false; m.receiveShadow = true; return m; }
}
/** Shapes that are shared stay on the graphics card; everything that belonged to one scene alone is freed with it. */
export const keep = g => { g.keep = true; return g; };
export const scrap = o => o.traverse(m => { if (m.geometry && !m.geometry.keep) m.geometry.dispose(); });
export function bake(S) {
  let n = 0, m = 0; for (const q of S) { n += q.P.length / 3; m += q.I.length; } const P = new Float32Array(n * 3), N = new Int8Array(n * 4), K = new Uint8Array(n * 4), A = new Uint8Array(n * 4), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let a = 0, b = 0;
  for (const q of S) { const c = q.P.length / 3; P.set(q.P, a * 3); for (let k = 0; k < c; k++) { for (let j = 0; j < 3; j++) { N[(a + k) * 4 + j] = q.N[k * 3 + j] * 127; K[(a + k) * 4 + j] = sqrt(max(0, q.K[k * 3 + j])) * 255; } K[(a + k) * 4 + 3] = 255; A[(a + k) * 4] = (q.A ? q.A[k] : 0) * 255; const g = q.G ? q.G[k] : q.gl; A[(a + k) * 4 + 1] = g * 255; A[(a + k) * 4 + 2] = q.fo * 255; A[(a + k) * 4 + 3] = 255 * (1 - g * .75); } for (let k = 0; k < q.I.length; k++) I[b + k] = q.I[k] + a; a += c; b += q.I.length; }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(K, 4), 3, 0, true)); g.setAttribute('aM', new THREE.BufferAttribute(A, 4, true)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

// ---- slicing: every solid is convex, so a plane always gives a clean cut face ----
function split(q, n, d) {
  const c = q.P.length / 3, S = new Float32Array(c); let lo = 0, hi = 0; for (let k = 0; k < c; k++) { S[k] = q.P[k * 3] * n.x + q.P[k * 3 + 1] * n.y + q.P[k * 3 + 2] * n.z - d; if (S[k] < -1e-4) lo = 1; if (S[k] > 1e-4) hi = 1; } if (!hi) return [q, null]; if (!lo) return [null, q];
  if (!q.solid) { let m = 0; for (let k = 0; k < c; k++) m += S[k]; return m < 0 ? [q, null] : [null, q]; }
  const side = () => ({ P: [], N: [], K: [], A: [], G: [], I: [], map: new Map() }), O = [side(), side()], cut = [];
  const put = (o, k) => { let i = o.map.get(k); if (i == null) { i = o.P.length / 3; o.map.set(k, i); o.P.push(q.P[k * 3], q.P[k * 3 + 1], q.P[k * 3 + 2]); o.N.push(q.N[k * 3], q.N[k * 3 + 1], q.N[k * 3 + 2]); o.K.push(q.K[k * 3], q.K[k * 3 + 1], q.K[k * 3 + 2]); o.A.push(q.A ? q.A[k] : 0); o.G.push(q.G ? q.G[k] : q.gl); } return i; };
  const mid = (o, a, b) => { const key = a < b ? a * 1e5 + b + .5 : b * 1e5 + a + .5; let i = o.map.get(key); if (i == null) { const t = S[a] / (S[a] - S[b]), L = (A, k) => A[a * 3 + k] + (A[b * 3 + k] - A[a * 3 + k]) * t; i = o.P.length / 3; o.map.set(key, i); for (let k = 0; k < 3; k++) { o.P.push(L(q.P, k)); o.N.push(L(q.N, k)); o.K.push(L(q.K, k)); } const g = q.G || null; o.A.push(q.A ? q.A[a] + (q.A[b] - q.A[a]) * t : 0); o.G.push(g ? g[a] : q.gl); if (o === O[0]) cut.push([o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2]]); } return i; };
  for (let k = 0; k < q.I.length; k += 3) { const T = [q.I[k], q.I[k + 1], q.I[k + 2]]; for (const s of [0, 1]) { const o = O[s], sg = s ? 1 : -1, poly = []; for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3], x = S[a] * sg, y = S[b] * sg; if (x >= 0) poly.push(put(o, a)); if (x * y < 0) poly.push(mid(o, a, b)); } for (let e = 1; e < poly.length - 1; e++) o.I.push(poly[0], poly[e], poly[e + 1]); } }
  if (cut.length > 2) { const ce = [0, 1, 2].map(k => cut.reduce((s, p) => s + p[k], 0) / cut.length), t1 = V(cut[0][0] - ce[0], cut[0][1] - ce[1], cut[0][2] - ce[2]).normalize(), t2 = n.clone().cross(t1), R = cut.map(p => { const v = V(p[0] - ce[0], p[1] - ce[1], p[2] - ce[2]); return { p, a: Math.atan2(v.dot(t2), v.dot(t1)) }; }).sort((x, y) => x.a - y.a); for (const s of [0, 1]) { const o = O[s], sg = s ? -1 : 1, b = o.P.length / 3, w = (p, a) => { o.P.push(...p); o.N.push(n.x * sg, n.y * sg, n.z * sg); o.K.push(...q.cap); o.A.push(a); o.G.push(.05); }; w(ce, 0); for (const r of R) w(r.p, .12); for (let k = 0; k < R.length; k++) { const x = b + 1 + k, y = b + 1 + (k + 1) % R.length; s ? o.I.push(b, y, x) : o.I.push(b, x, y); } } }
  return O.map(o => o.I.length ? { ...q, P: Float32Array.from(o.P), N: Float32Array.from(o.N), K: Float32Array.from(o.K), A: Float32Array.from(o.A), G: Float32Array.from(o.G), I: o.I } : null);
}
export function slice(S, n, d) { const lo = [], hi = []; for (const q of S) { const [a, b] = split(q, n, d); if (a) lo.push(a); if (b) hi.push(b); } return [lo, hi]; }
export function volume(S) { let v = 0; for (const q of S) { if (!q.solid) continue; for (let k = 0; k < q.I.length; k += 3) { const [a, b, c] = [q.I[k] * 3, q.I[k + 1] * 3, q.I[k + 2] * 3], P = q.P; v += (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6; } } return abs(v); }
export function bounds(S) { const b = new THREE.Box3(), v = V(); for (const q of S) for (let k = 0; k < q.P.length; k += 3) b.expandByPoint(v.fromArray(q.P, k)); return b; }
