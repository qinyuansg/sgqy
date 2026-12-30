// Cardboard toys: every solid is a list of convex parts, crayon-coloured with a black marker outline.
// Because parts are convex they can really be sliced by any plane.
import * as THREE from 'three';
import { crayonTex } from './assets.js';
const { sin, cos, PI, max, min, abs } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = c => new THREE.Color(c);
let matFill, matLine;
const mats = () => { matFill ||= new THREE.MeshLambertMaterial({ map: crayonTex(), vertexColors: true }); matLine ||= new THREE.MeshBasicMaterial({ color: 0x1d1b22, side: THREE.BackSide }); return [matFill, matLine]; };
export const lineMat = () => mats()[1];

export class Toy {
  constructor() { this.parts = []; this.m = null; }
  add(faces, c, o = {}) { this.parts.push({ faces, c, cap: o.cap, line: o.line ?? .045, tag: o.tag }); return this; }
  box(w, h, d, x, y, z, c, o = {}) {
    const a = w / 2, b = h / 2, e = d / 2, tx = (o.top ?? 1) * a, tz = (o.topz ?? 1) * e, sx = o.shift || 0, P = [V(-a, -b, -e), V(a, -b, -e), V(a, -b, e), V(-a, -b, e), V(-tx + sx, b, -tz), V(tx + sx, b, -tz), V(tx + sx, b, tz), V(-tx + sx, b, tz)];
    return this.add([[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]].map(f => f.map(i => place(P[i], x, y, z, o))), c, o);
  }
  // Prism around an axis: wheels, barrels, cups, logs.
  cyl(r, len, x, y, z, c, o = {}) {
    const n = o.seg || 12, r2 = r * (o.taper ?? 1), A = [], B = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n * PI * 2; A.push(V(cos(t) * r, -len / 2, sin(t) * r)); B.push(V(cos(t) * r2, len / 2, sin(t) * r2)); }
    const ax = o.axis || 'y', q = p => { if (ax === 'x') p = V(p.y, p.x, p.z).setY(-p.x); else if (ax === 'z') p = V(p.x, -p.z, p.y); return place(p, x, y, z, o); }, F = [A.map(q), B.map(q).reverse()];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([B[i], B[j], A[j], A[i]].map(q)); }
    return this.add(F, c, o);
  }
  cone(r, h, x, y, z, c, o = {}) { return this.cyl(r, h, x, y, z, c, { ...o, taper: .04 }); }
  ball(r, x, y, z, c, o = {}) {
    const n = o.seg || 10, m = 6, rows = []; for (let j = 0; j <= m; j++) { const a = -PI / 2 + PI * j / m, R = max(.06 * r, cos(a) * r); rows.push(Array.from({ length: n }, (_, i) => place(V(cos(i / n * PI * 2) * R, sin(a) * r * (o.sy || 1), sin(i / n * PI * 2) * R), x, y, z, o))); }
    const F = [rows[0].slice(), rows[m].slice().reverse()]; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([rows[j + 1][i], rows[j + 1][k], rows[j][k], rows[j][i]]); } return this.add(F, c, o);
  }
  wheel(r, w, x, y, z, c = 0x2a2a33, hub = 0xffd23f) { this.cyl(r, w, x, y, z, c, { axis: 'x', seg: 14, cap: 0x55555f }); return this.cyl(r * .45, w + .08, x, y, z, hub, { axis: 'x', seg: 8, line: .02, cap: hub }); }
  // One mesh for fill, one for the outline.
  build(shadow = true) {
    const g = new THREE.Group(); this.parts.forEach(fixWinding); const [f, l] = geos(this.parts), [mf, ml] = mats(); const a = new THREE.Mesh(f, mf), b = new THREE.Mesh(l, ml); a.castShadow = shadow; a.receiveShadow = true; g.add(b, a); g.userData.toy = this; return g;
  }
}
function place(p, x, y, z, o) { if (o.rx) p.applyAxisAngle(V(1, 0, 0), o.rx); if (o.rz) p.applyAxisAngle(V(0, 0, 1), o.rz); if (o.ry) p.applyAxisAngle(V(0, 1, 0), o.ry); return p.clone().add(V(x, y, z)); }
const centre = p => { const c = V(0, 0, 0); let n = 0; for (const f of p.faces) for (const v of f) { c.add(v); n++; } return c.multiplyScalar(1 / max(1, n)); };
const nrm = f => { const n = V(0, 0, 0); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); };
function fixWinding(p) { if (p.ok) return; const c = centre(p); p.faces = p.faces.map(f => { const n = nrm(f); return n.dot(f[0].clone().sub(c)) < 0 ? f.slice().reverse() : f; }); p.ok = true; }
export function volume(parts) { let v = 0; for (const p of parts) { fixWinding(p); const c = centre(p); for (const f of p.faces) for (let i = 1; i < f.length - 1; i++) { const a = f[0].clone().sub(c), b = f[i].clone().sub(c), d = f[i + 1].clone().sub(c); v += a.dot(b.cross(d)) / 6; } } return abs(v); }
function geos(parts) {
  const P = [], N = [], U = [], C = [], LP = []; 
  for (const p of parts) {
    const ce = centre(p), c0 = col(p.c), cc = col(p.cap ?? 0xffe9a8);
    p.faces.forEach(f => {
      const n = nrm(f), c = f.cap ? cc : c0, ax = abs(n.x), ay = abs(n.y), az = abs(n.z), uv = v => ay > ax && ay > az ? [v.x, v.z] : ax > az ? [v.z, v.y] : [v.x, v.y];
      for (let i = 1; i < f.length - 1; i++) for (const v of [f[0], f[i], f[i + 1]]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); const q = uv(v); U.push(q[0] * .42 + ce.x * .13, q[1] * .42 + ce.y * .17); C.push(c.r, c.g, c.b); }
      if (p.line) for (let i = 1; i < f.length - 1; i++) for (const v of [f[0], f[i], f[i + 1]]) { const d = v.clone().sub(ce), L = d.length() || 1; d.multiplyScalar(1 + p.line * 1.35 / L); LP.push(ce.x + d.x, ce.y + d.y, ce.z + d.z); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); return [g, l];
}
// Split one convex part by the plane n·p = d. Returns [below, above], either may be null.
function split(p, n, d) {
  const E = 1e-4; let lo = false, hi = false; for (const f of p.faces) for (const v of f) { const s = v.dot(n) - d; if (s < -E) lo = true; if (s > E) hi = true; }
  if (!hi) return [p, null]; if (!lo) return [null, p];
  const A = [], B = [], cut = [];
  for (const f of p.faces) {
    const a = [], b = []; for (let i = 0; i < f.length; i++) { const u = f[i], v = f[(i + 1) % f.length], su = u.dot(n) - d, sv = v.dot(n) - d; if (su <= 0) a.push(u); if (su >= 0) b.push(u); if (su * sv < 0) { const q = u.clone().lerp(v, su / (su - sv)); a.push(q); b.push(q); cut.push(q); } else if (su === 0) cut.push(u); }
    if (a.length > 2) { a.cap = f.cap; A.push(a); } if (b.length > 2) { b.cap = f.cap; B.push(b); }
  }
  if (cut.length > 2) {
    const c = V(0, 0, 0); cut.forEach(v => c.add(v)); c.multiplyScalar(1 / cut.length); const t1 = cut[0].clone().sub(c); if (t1.length() < 1e-5) t1.copy(cut[1]).sub(c); t1.normalize(); const t2 = n.clone().cross(t1);
    const s = cut.map(v => { const q = v.clone().sub(c); return { v, a: Math.atan2(q.dot(t2), q.dot(t1)) }; }).sort((x, y) => x.a - y.a).map(o => o.v).filter((v, i, r) => !i || v.distanceTo(r[i - 1]) > 1e-4);
    if (s.length > 2) { const f1 = s.slice(), f2 = s.slice().reverse(); f1.cap = f2.cap = true; A.push(f1); B.push(f2); }
  }
  const mk = F => F.length > 3 ? { ...p, faces: F, ok: false } : null; return [mk(A), mk(B)];
}
const keepCap = p => { const caps = p.faces.map(f => f.cap); if (p.ok) return p; const c = centre(p); p.faces = p.faces.map((f, i) => { const n = nrm(f), g = n.dot(f[0].clone().sub(c)) < 0 ? f.slice().reverse() : f; g.cap = caps[i]; return g; }); p.ok = true; return p; };
export function slice(parts, n, d) { const lo = [], hi = []; for (const p of parts) { const [a, b] = split(p, n, d); if (a) lo.push(keepCap(a)); if (b) hi.push(keepCap(b)); } return [lo, hi]; }
export function meshOf(parts, shadow = true) { const t = new Toy(); t.parts = parts; return t.build(shadow); }
export function bounds(parts) { const b = new THREE.Box3(); for (const p of parts) for (const f of p.faces) for (const v of f) b.expandByPoint(v); return b; }

// ---- The ten rides you can drive. Body top sits near y = 1 so the hero can stand on it. ----
export function vehicle(id) {
  const t = new Toy();
  const base = (c, w = 1.55, h = .62, d = 1.5, y = .62, o = {}) => t.box(w, h, d, 0, y, 0, c, o);
  switch (id) {
    case 'sun': base(0x3aa6d8); t.box(1.7, .16, 1.0, 0, 1.0, 0, 0xffc93c); for (const s of [-1, 1]) { t.box(.14, 1.9, .14, s * .84, 1.75, -.5, 0xf25b3a, { rz: s * .1 }); t.cyl(.05, 1.5, s * .62, 1.75, .1, 0xfff2c9, { seg: 6, line: .02 }); } t.box(1.7, .16, .16, 0, 2.72, -.5, 0xf25b3a); for (const s of [-1, 1]) for (const z of [-.45, .45]) t.wheel(.3, .22, s * .8, .3, z, 0x2a2a33, 0xffd23f); break;
    case 'zebra': base(0xffffff, 1.6, .5, 1.6, .62); t.box(1.64, .18, 1.64, 0, .5, 0, 0x2f63d6, { line: .02 }); t.box(1.5, .3, .9, 0, 1.0, .05, 0x23232b); t.box(.42, .24, .3, -.4, 1.27, .35, 0xf23d3d, { cap: 0xff9b9b }); t.box(.42, .24, .3, .4, 1.27, .35, 0x3d7bf2, { cap: 0x9bc1ff }); t.box(.36, .2, .08, -.5, .62, .84, 0xf23d3d, { line: .02 }); t.box(.36, .2, .08, .5, .62, .84, 0xf23d3d, { line: .02 }); for (const s of [-1, 1]) for (const z of [-.5, .5]) t.wheel(.33, .24, s * .8, .33, z); break;
    case 'cloud': t.box(1.7, .66, 1.7, 0, .55, 0, 0xffd23f, { top: 1.12, topz: 1.08, cap: 0xfff6c9 }); t.box(1.2, .14, 1.2, 0, .95, 0, 0x4fb5f0); t.cyl(.17, 1.9, -.98, .5, 0, 0xf2617a, { axis: 'z', seg: 10 }); t.cyl(.17, 1.9, .98, .5, 0, 0xf2617a, { axis: 'z', seg: 10 }); t.cyl(.17, 1.7, 0, .5, .95, 0x6fcf5f, { axis: 'x', seg: 10 }); break;
    case 'dino': base(0x3f9b63, 1.35, .5, 1.6, .75, { cap: 0xc9f2a0 }); for (const s of [-1, 1]) { t.box(.36, .62, 1.9, s * .82, .36, 0, 0x2c3b33, { topz: .82, cap: 0x7c9a84 }); for (const z of [-.6, 0, .6]) t.cyl(.2, .42, s * .82, .3, z, 0xffd23f, { axis: 'x', seg: 8, line: .02 }); } t.cyl(.62, .3, 0, 1.12, 0, 0x57bd7d, { seg: 12, cap: 0xc9f2a0 }); t.cyl(.15, 1.3, 0, 1.12, -1.05, 0x2c3b33, { axis: 'z', seg: 10 }); t.cyl(.21, .26, 0, 1.12, -1.68, 0xf25b3a, { axis: 'z', seg: 10 }); break;
    case 'giraffe': base(0xea4b17, 1.5, .5, 1.7, .6, { cap: 0xffd9a0 }); t.box(1.6, .14, 1.8, 0, .92, 0, 0xffdf50); t.cyl(.42, .8, 0, 1.2, -.75, 0xf9a044, { axis: 'z', seg: 12, cap: 0xffd9a0 }); t.cyl(.15, .5, 0, 1.78, -.95, 0x2c2c36, { seg: 10, taper: 1.35 }); t.box(1.46, .5, .14, 0, 1.2, .78, 0xf9a044); for (const s of [-1, 1]) for (const z of [-.6, 0, .6]) t.wheel(.27, .2, s * .78, .27, z, 0x2c2c36, 0xffdf50); break;
    case 'teapot': t.cyl(1.15, .16, 0, .22, 0, 0xffffff, { seg: 16, taper: .85, cap: 0xffd9e6 }); t.cyl(.66, .74, 0, .66, 0, 0xff9db0, { seg: 14, taper: 1.38, cap: 0xffe3ea }); t.cyl(.93, .12, 0, 1.04, 0, 0xffffff, { seg: 14 }); t.box(.16, .5, .2, 1.05, .7, 0, 0xffffff); t.box(.3, .13, .2, .92, .9, 0, 0xffffff, { line: .03 }); t.cyl(.8, .06, 0, 1.1, 0, 0x9b5a34, { seg: 14, line: 0 }); break;
    case 'snow': base(0xffc2dd, 1.4, .7, 1.4, .72, { cap: 0xfff3f8 }); t.box(1.6, .13, 1.6, 0, 1.12, 0, 0xffffff); t.box(1.42, .16, 1.42, 0, .62, 0, 0x74d3e8, { line: .02 }); for (const s of [-1, 1]) t.wheel(.42, .16, s * .82, .42, .1, 0x7a4a2c, 0xffd23f); t.cone(.17, .42, -.78, 1.28, .62, 0xe8a552, { rx: PI, seg: 8 }); t.ball(.2, -.78, 1.58, .62, 0xff7aa8, { seg: 8, line: .03 }); t.box(1.2, .1, .1, 0, 1.0, 1.0, 0x7a4a2c); break;
    case 'rocket': base(0x3b3f52, 1.5, .52, 1.5, .62, { cap: 0xb9c0dd }); t.box(1.3, .4, .8, 0, .62, -1.0, 0xe33b32, { top: .75, topz: .5 }); t.box(1.56, .16, 1.54, 0, .62, 0, 0xc7ccd8, { line: .02 }); t.box(1.46, .56, .18, 0, 1.12, .7, 0xe33b32); for (const s of [-1, 1]) { t.box(.14, .3, 1.3, s * .72, 1.0, 0, 0xe33b32); for (const z of [-.45, .45]) t.wheel(.24, .2, s * .78, .26, z, 0x1d1f29, 0xc7ccd8); t.cone(.2, .5, s * .45, .5, .98, 0xffb13d, { rx: PI / 2, seg: 8 }); } break;
    case 'glove': t.cyl(1.05, .34, 0, .42, 0, 0x23232b, { seg: 16 }); t.cyl(.95, .5, 0, .72, 0, 0x57bfe8, { seg: 16, cap: 0xd6f3ff }); t.cyl(.72, .1, 0, 1.0, 0, 0xffd23f, { seg: 14, line: .02 }); t.cyl(.045, 2.2, .55, 1.9, .55, 0xb9c0dd, { seg: 6, line: .02 }); t.ball(.14, .55, 3.05, .55, 0xf23d3d, { seg: 8, line: .03 }); break;
    case 'monkey': { const c = [0xf25b3a, 0xffd23f, 0x6fcf5f, 0x4fb5f0, 0xb57be0, 0xff9db0]; let i = 0; for (const x of [-.52, 0, .52]) for (const z of [-.38, .38]) t.box(.52, .55, .76, x, .62, z, c[i++], { line: .035 }); t.box(1.7, .14, 1.66, 0, .97, 0, 0xffffff); for (const s of [-1, 1]) for (const z of [-.5, .5]) t.wheel(.3, .22, s * .84, .3, z, 0x2a2a33, 0xff9db0); break; }
  }
  return t;
}
// The block the player rides: really gets smaller when sliced, and can be glued back.
export class Block {
  constructor(id) { this.id = id; this.g = new THREE.Group(); this.reset(); }
  reset() { this.parts = vehicle(this.id).parts; this.v0 = volume(this.parts); this.vol = 1; this.swap(); this.cuts = 0; }
  swap() { if (this.mesh) { this.g.remove(this.mesh); this.mesh.children.forEach(m => m.geometry.dispose()); } this.mesh = meshOf(this.parts); this.g.add(this.mesh); const b = this.box = bounds(this.parts); this.hw = max(.3, (b.max.x - b.min.x) / 2); this.cx = (b.max.x + b.min.x) / 2; this.seat(); }
  // Where can the hero stand now? Highest flat-ish spot near the middle of what is left.
  seat() { let best = 0, sx = 0, n = 0; for (const p of this.parts) { const b = bounds([p]); const w = b.max.x - b.min.x, d = b.max.z - b.min.z; if (w * d > .55 || (this.vol < .5 && w * d > .12)) { if (b.max.y > best && b.max.y < 1.4) best = b.max.y; sx += (b.max.x + b.min.x) / 2 * w; n += w; } } if (!best) best = min(1.2, this.box.max.y); this.topY = best; this.seatX = n ? sx / n : this.cx; this.minY = this.box.min.y; }
  // Plane is given in block space. Returns null when it only grazes.
  cut(n, d) {
    const [a, b] = slice(this.parts, n, d), va = volume(a), vb = volume(b), tot = va + vb, small = min(va, vb) / this.v0; if (small < .025 || !tot) return null; const keep = va >= vb ? a : b, off = va >= vb ? b : a, side = va >= vb ? 1 : -1;
    if (max(va, vb) / this.v0 < .16) return { tiny: true }; this.parts = keep; this.vol = max(va, vb) / this.v0; this.cuts++; this.swap(); const m = meshOf(off), c = bounds(off).getCenter(new THREE.Vector3()); m.children.forEach(q => q.geometry.translate(-c.x, -c.y, -c.z)); return { mesh: m, c, side, frac: small };
  }
}
