/* Starlight Kitchen: the food. Every ingredient, topping and finished dish is modelled here in code from turned,
   swept and cut-out shapes: chunky toy food with a little gloss. No model files and no image files.
   Each model stands on the table at y = 0, is centred on x and z, and shows its best side to +z. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, G, mesh, group } from './mats.js';

const PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const blend = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t));
const once = make => { let v; return () => (v === undefined ? (v = make()) : v); };
/* the same "random" numbers every time, so a food always looks the same */
const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/* a smooth curve through [x, y] knots, for the thickness along a banana or a fish */
function ramp(k) {
  const m = k.map((p, i) => { const a = k[Math.max(0, i - 1)], b = k[Math.min(k.length - 1, i + 1)]; return (b[1] - a[1]) / ((b[0] - a[0]) || 1); });
  return x => {
    const L = k.length - 1;
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[L][0]) return k[L][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

/* ---------- materials that take their colour from the vertices, so one mesh can be many colours ---------- */
const own = new Map();
const keep = (key, make) => { let m = own.get(key); if (!m) { m = make(); own.set(key, m); } return m; };
const grained = (key, base) => keep(key, () => { const m = base.clone(); m.vertexColors = true; m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; return m; });
const V = {
  skin: (rough = .5, coat = .35) => keep(`skin:${rough}:${coat}`, () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: .35, sheen: .2, sheenRoughness: .6, sheenColor: new THREE.Color(0xfff0d8) })),
  gloss: (rough = .28, coat = 1, coatRough = .12) => keep(`gloss:${rough}:${coat}:${coatRough}`, () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: coatRough })),
  crumb: () => grained('crumb', M.crumb(0xffffff)),
};
/* finishes used again and again. Anything flat and shiny mirrors the kitchen's big lamp as one white glare,
   so plates, pools of soup and melted cheese get a much softer shine than round things do. */
const glaze = () => V.gloss(.34, .7, .3);                                  // bowls and cups
const china = () => V.gloss(.52, .3, .5);                                  // flat plates
const wet = c => M.gloss(c, { rough: .55, coat: .25, coatRough: .5 });       // the top of a soup, a blanket of melted cheese
const GREEN = 0x4caf3f;

/* ---------- shape tools ---------- */
function put(geo, mat, o = {}) { const m = mesh(geo, mat, o); if (o.order) m.rotation.order = o.order; return m; }
function pose(children, o = {}) { const g = group(children, o); if (o.order) g.rotation.order = o.order; return g; }

/* smooth shading that ignores seams: vertices in the same place share one normal */
function smooth(g) {
  g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal, at = new Map();
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, e = at.get(k);
    if (e) e.push(i); else at.set(k, [i]);
  }
  for (const list of at.values()) if (list.length > 1) {
    let x = 0, y = 0, z = 0;
    for (const i of list) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of list) N.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

/* a smooth outline through a few [r, y] points */
function curve2(pts, n = 16) {
  return new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n).map(v => [Math.max(0, v.x), v.y]);
}

/* Spin an outline round the y axis. Points are [r, y] or [r, y, colour]; a colour carries on until the next one, and two
   points in the same place make a hard colour edge. Go from the bottom centre, out and up, to the top centre.
   bump(angle, j, r, y) -> [r, y] reshapes it (lobes, kernels); paint(angle, j) -> colour overrides the outline's own.
   arc [a, b] turns only part of the way: angles run from +x round toward +z. */
function turn(outline, seg = 24, { bump, paint, arc } = {}) {
  const n = outline.length, a0 = arc ? PI / 2 - arc[1] : 0, len = arc ? arc[1] - arc[0] : TAU;
  const g = new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(p[0], p[1])), seg, a0, len), P = g.attributes.position;
  const phiAt = i => a0 + (arc ? i : i % seg) / seg * len;
  g.deleteAttribute('uv');
  if (bump) for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) {
    const phi = phiAt(i), q = bump(phi, j, outline[j][0], outline[j][1]);
    P.setXYZ(i * n + j, q[0] * Math.sin(phi), q[1], q[0] * Math.cos(phi));
  }
  if (paint || outline.some(p => p[2] !== undefined)) {
    const col = new Float32Array(P.count * 3), k = new THREE.Color();
    let last = 0xffffff;
    const base = outline.map(p => (last = p[2] ?? last));
    for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) k.set(paint ? paint(phiAt(i), j) : base[j]).toArray(col, (i * n + j) * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  return smooth(g);
}

/* a wedge cut out of a turned shape between two angles, with flat cut faces (a slice of pizza, half a strawberry) */
function wedge(outline, seg, a, b, { cut = 0xffffff, bump, paint } = {}) {
  const face = new THREE.ShapeGeometry(new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1]))));
  face.deleteAttribute('uv');
  return fuse([[turn(outline, seg, { arc: [a, b], bump, paint })], [face, { ry: -a, sz: -1, c: cut }], [face, { ry: -b, c: cut }]]);
}

/* where the surface of a turned shape is at a height, and which way it faces: for sticking seeds on.
   (the outline must climb steadily.) A part placed with at() has its local +z pointing out of the surface. */
function surfaceOf(out) {
  const r = y => {
    for (let i = 1; i < out.length; i++) if (out[i][1] >= y) { const a = out[i - 1], b = out[i]; return lerp(a[0], b[0], clamp((y - a[1]) / ((b[1] - a[1]) || 1e-9))); }
    return out[out.length - 1][0];
  };
  const at = (y, phi, lift = 0, more) => {
    const d = .003, s = (r(y + d) - r(y - d)) / (2 * d), l = Math.hypot(1, s), nr = 1 / l, ny = -s / l, rr = r(y) + nr * lift;
    return { x: rr * Math.sin(phi), y: y + ny * lift, z: rr * Math.cos(phi), rx: -Math.atan2(ny, nr), ry: phi, order: 'YXZ', ...more };
  };
  return { r, at };
}

/* a spot on a dome (half an ellipsoid R wide and H high, sitting on y0) and the way it faces. tilt 0 = the top, 1 = the edge.
   Angles run from +x round toward +z. */
function domeAt(R, H, y0, tilt, a, lift = 0, more) {
  const t = tilt * PI / 2, s = Math.sin(t), c = Math.cos(t);
  let nx = s * Math.cos(a) / R, ny = c / H, nz = s * Math.sin(a) / R;
  const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  return { x: R * s * Math.cos(a) + nx * lift, y: y0 + H * c + ny * lift, z: R * s * Math.sin(a) + nz * lift, dir: [nx, ny, nz], ...more };
}
/* the same spot for a flat thing (a slice of mushroom, cut in the xy plane): it leans back against the dome, top uphill */
function leanOn(R, H, y0, tilt, a, lift = 0, more) {
  const p = domeAt(R, H, y0, tilt, a, lift);
  return { x: p.x, y: p.y, z: p.z, rx: -(PI / 2 - Math.acos(clamp(p.dir[1], -1, 1))), ry: PI / 2 - a, order: 'YXZ', ...more };
}

/* A soft tube whose round or oval section changes along a smooth path through pts; both ends close.
   size(u, t) -> radius, or [across, along `up`] half sizes. paint(u, angle, t) -> colour. u runs 0..1 over this piece,
   t over the whole path (from..to). `up` must not point along the start of the path. fold creases it like a leaf.
   blunt ends are cut flat instead of drawn to a point. */
const _c = new THREE.Vector3(), _T = new THREE.Vector3(), _T0 = new THREE.Vector3(), _N = new THREE.Vector3(), _B = new THREE.Vector3(), _q = new THREE.Quaternion(), _k = new THREE.Color();
function sweep(pts, size, { n = 16, m = 10, up = [0, 1, 0], from = 0, to = 1, even = false, blunt = false, paint, fold = 0 } = {}) {
  const path = pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const pos = [], col = [], idx = [], rings = [];
  const tint = (u, a, t) => { if (paint) { _k.set(paint(u, a, t)); col.push(_k.r, _k.g, _k.b); } };
  _N.set(up[0], up[1], up[2]);
  for (let i = 0; i <= n; i++) {
    const u = even ? i / n : .5 - .5 * Math.cos(PI * i / n), t = from + (to - from) * u;
    path.getPointAt(t, _c); path.getTangentAt(t, _T);
    if (i) _N.applyQuaternion(_q.setFromUnitVectors(_T0, _T));
    _N.addScaledVector(_T, -_N.dot(_T));
    if (_N.lengthSq() < 1e-8) _N.set(_T.y, _T.z, _T.x).addScaledVector(_T, -(_T.x * _T.y + _T.y * _T.z + _T.z * _T.x));
    _N.normalize(); _B.crossVectors(_T, _N); _T0.copy(_T);
    if (i === 0 || i === n) { pos.push(_c.x, _c.y, _c.z); tint(u, 0, t); if (!blunt) continue; }
    const s = size(u, t), w = s.length ? s[0] : s, h = s.length ? s[1] : s;
    rings.push(pos.length / 3);
    for (let j = 0; j < m; j++) {
      const a = j / m * TAU, ca = Math.cos(a), sa = Math.sin(a), hh = ca * h + fold * Math.abs(sa) * w, ww = sa * w;
      pos.push(_c.x + _N.x * hh + _B.x * ww, _c.y + _N.y * hh + _B.y * ww, _c.z + _N.z * hh + _B.z * ww);
      tint(u, a, t);
    }
  }
  const first = rings[0], last = rings[rings.length - 1], p0 = 0, p1 = blunt ? last - 1 : pos.length / 3 - 1;
  for (let j = 0; j < m; j++) { const k = (j + 1) % m; idx.push(p0, first + k, first + j, p1, last + j, last + k); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, a = rings[i] + j, b = rings[i] + k, c = rings[i + 1] + j, d = rings[i + 1] + k;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* a closed loop of round tube along f(t) -> [x, y, z], t from 0 to 1: one strand of noodle */
class Loop extends THREE.Curve {
  constructor(f) { super(); this.f = f; }
  getPoint(t, o = new THREE.Vector3()) { const p = this.f(t); return o.set(p[0], p[1], p[2]); }
}
const strand = (f, r, n = 48, m = 5) => new THREE.TubeGeometry(new Loop(f), n, r, m, true);

/* One geometry from many placed copies: far fewer draw calls than a mesh for every seed, grain and kernel.
   Each part is [geometry, { x, y, z, rx, ry, rz, order, s, sx, sy, sz, dir: [x, y, z] (then turns +y that way), c: colour }]. */
const _m4 = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _col = new THREE.Color();
function fuse(parts) {
  let nv = 0, ni = 0, colored = false;
  for (const p of parts) {
    const g = p[0];
    nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count;
    if ((p[1] && p[1].c !== undefined) || g.attributes.color) colored = true;
  }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = colored ? new Float32Array(nv * 3).fill(1) : null;
  const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v0 = 0, i0 = 0;
  for (const [g, o = {}] of parts) {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = 'XYZ', s = 1, sx, sy, sz, dir, c } = o;
    _q1.setFromEuler(_e.set(rx, ry, rz, order));
    if (dir) _q1.premultiply(_q2.setFromUnitVectors(_Y, _v.set(dir[0], dir[1], dir[2]).normalize()));
    _m4.compose(_p.set(x, y, z), _q1, _s.set(sx ?? s, sy ?? s, sz ?? s));
    _n3.getNormalMatrix(_m4);
    const P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, n = P.count, flip = _m4.determinant() < 0;
    if (c !== undefined) _col.set(c);
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m4).toArray(pos, (v0 + i) * 3);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize().toArray(nor, (v0 + i) * 3);
      if (col) { if (c !== undefined) _col.toArray(col, (v0 + i) * 3); else if (K) { col[(v0 + i) * 3] = K.getX(i); col[(v0 + i) * 3 + 1] = K.getY(i); col[(v0 + i) * 3 + 2] = K.getZ(i); } }
    }
    const I = g.index ? g.index.array : null, count = I ? I.length : n;
    for (let i = 0; i < count; i += 3) {
      const a = I ? I[i] : i, b = I ? I[i + 1] : i + 1, d = I ? I[i + 2] : i + 2;
      idx[i0 + i] = v0 + a; idx[i0 + i + 1] = v0 + (flip ? d : b); idx[i0 + i + 2] = v0 + (flip ? b : d);
    }
    v0 += n; i0 += count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
const bits = (geo, spots, c) => fuse(spots.map(o => [geo, c === undefined ? o : { c, ...o }]));

/* A thick cut-out of a flat outline with softened edges. It lies in the xy plane, `depth` thick and centred on z.
   face / edge colour the two flat sides and the rim between them (bread and its crust). */
function slab(shape, depth, { bevel = .008, bseg = 2, cseg = 12, crease = .75, steps = 1, face, edge } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, steps, curveSegments: cseg, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bseg });
  g.deleteAttribute('uv');
  g.translate(0, 0, bevel - depth / 2);
  toCreasedNormals(g, crease);
  if (face !== undefined) {
    const col = new Float32Array(g.attributes.position.count * 3), k = new THREE.Color();
    for (const gr of g.groups) { k.set(gr.materialIndex ? (edge ?? face) : face); for (let i = gr.start; i < gr.start + gr.count; i++) k.toArray(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  g.clearGroups();
  return g;
}
const lying = (geo, d) => geo.rotateX(PI / 2).translate(0, d / 2, 0);      // a slab laid flat on y = 0: outline x -> x, y -> z

/* an outline with rounded corners from [x, y, radius] points */
function roundPoly(pts) {
  const s = new THREE.Shape(), n = pts.length, V2 = (a, b) => new THREE.Vector2(a, b);
  for (let i = 0; i < n; i++) {
    const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n];
    const d1 = V2(p[0] - c[0], p[1] - c[1]).normalize(), d2 = V2(q[0] - c[0], q[1] - c[1]).normalize();
    const cut = (c[2] || .01) / Math.tan(Math.acos(clamp(d1.dot(d2), -1, 1)) / 2);
    const a = [c[0] + d1.x * cut, c[1] + d1.y * cut], b = [c[0] + d2.x * cut, c[1] + d2.y * cut];
    if (i === 0) s.moveTo(a[0], a[1]); else s.lineTo(a[0], a[1]);
    s.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  }
  s.closePath();
  return s;
}

/* a wobbly round outline: melted cheese, fried egg white, a pool of honey. square > 0 pulls it toward a rounded square */
function blob(R, waves = [], { n = 44, square = 0, sx = 1, sy = 1 } = {}) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    let r = R * lerp(1, 1 / Math.pow(Math.cos(a) ** 4 + Math.sin(a) ** 4, .25), square);
    for (const [f, amp, ph] of waves) r += R * amp * Math.sin(f * a + ph);
    pts.push(new THREE.Vector2(Math.cos(a) * r * sx, Math.sin(a) * r * sy));
  }
  return new THREE.Shape(pts);
}

/* the classic slice of bread, w wide and h tall, standing on y = 0 */
function breadOutline(w, h) {
  const s = new THREE.Shape(), a = w / 2;
  s.moveTo(-a * .8, 0); s.lineTo(a * .8, 0); s.quadraticCurveTo(a * .9, 0, a * .9, h * .1); s.lineTo(a * .86, h * .52);
  s.bezierCurveTo(a * 1.18, h * .6, a * 1.1, h, 0, h); s.bezierCurveTo(-a * 1.1, h, -a * 1.18, h * .6, -a * .86, h * .52);
  s.lineTo(-a * .9, h * .1); s.quadraticCurveTo(-a * .9, 0, -a * .8, 0);
  return s;
}

/* put a finished model on the table: its lowest point at y = 0, and (unless told not to) centred on x and z */
function seat(obj, centre = true) {
  const b = new THREE.Box3().setFromObject(obj, true);
  obj.position.y -= b.min.y;
  if (centre) { obj.position.x -= (b.min.x + b.max.x) / 2; obj.position.z -= (b.min.z + b.max.z) / 2; }
  return group([obj]);
}

/* ---------- parts shared by several foods ---------- */
/* a leaf: flat, pointed, creased down the middle. It grows from the origin along +y, its upper face toward +z, tip curling back */
const BLADE = ramp([[0, .12], [.12, .5], [.38, 1], [.62, .88], [.86, .45], [1, .08]]), BROAD = ramp([[0, .2], [.14, .78], [.4, 1], [.68, .86], [.9, .45], [1, .1]]);
function leafGeo(len, wid, { curl = .25, thick = .004, fold = .3, n = 8, m = 8, blade = BLADE } = {}) {
  return sweep([[0, 0, 0], [0, len * .4, -curl * len * .12], [0, len * .75, -curl * len * .5], [0, len, -curl * len]], u => [wid * blade(u), thick], { n, m, up: [0, 0, 1], fold });
}

/* a bowl, cup or pot turned from its outside outline (foot to rim); the inside wall follows `th` behind, down to `floor`.
   out / inn / lip are colours; band [y0, y1, colour] paints a stripe round the outside. */
function vessel(ctrl, { th = .012, seg = 34, n = 12, out = 0xffffff, inn = 0xffffff, lip, band, floor = 0 } = {}) {
  const o = curve2(ctrl, n), top = o[o.length - 1], pts = [[0, o[0][1], out]];
  const shade = y => (band && y > band[0] && y < band[1] ? band[2] : out);
  o.forEach(([r, y], i) => {
    if (i && band) for (const edge of [band[0], band[1]]) {
      const p = o[i - 1];
      if (p[1] < edge && y >= edge) { const t = (edge - p[1]) / (y - p[1]), rr = lerp(p[0], r, t); pts.push([rr, edge, shade(edge - 1e-4)], [rr, edge, shade(edge + 1e-4)]); }
    }
    pts.push([r, y, shade(y)]);
  });
  const rimC = lip ?? inn;
  pts.push([top[0], top[1], rimC]);
  for (let k = 1; k <= 3; k++) { const a = k / 3 * PI; pts.push([top[0] - th / 2 + th / 2 * Math.cos(a), top[1] + th / 2 * Math.sin(a), rimC]); }
  pts.push([top[0] - th, top[1], inn]);
  for (let i = o.length - 2; i >= 0 && o[i][1] > floor; i--) pts.push([Math.max(.001, o[i][0] - th), o[i][1], inn]);
  pts.push([pts[pts.length - 1][0] * .98, floor, inn], [0, floor, inn]);
  return turn(pts, seg);
}

/* the top of a soup: a disc that rises a little in the middle, facing up */
function pool(R, y, rise = .006, seg = 32) {
  return turn([1, .92, .78, .55, .28, 0].map(k => [R * k, y + rise * (1 - k * k)]), seg);
}
const poolY = (R, y, rise, r) => y + rise * (1 - (r / R) ** 2);
/* how high the top of some shapes is at (x, z), or `none` where there is nothing: for draping honey over a heap of fruit */
function topOf(geos) {
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), solid = geos.map(g => new THREE.Mesh(g));
  return (x, z, none = 0) => {
    for (const d of [3e-5, -7e-5, 1.3e-4]) {      // a ray that lands exactly on the edge between two triangles can miss both, so try beside it
      ray.set(from.set(x + d, 2, z + d * .7), down);
      const hit = ray.intersectObjects(solid, false)[0];
      if (hit) return hit.point.y;
    }
    return none;
  };
}
/* something runny poured over a heap: a blanket that follows whatever is underneath, out to a wavy edge(angle) -> radius */
function poured(top, edge, { rings = 12, seg = 36, lift = .005 } = {}) {
  return turn([...Array(rings + 1)].map((_, j) => [0, j]), seg, { bump: (phi, j) => {
    const r = (1 - j / rings) * edge(phi);
    return [r, top(r * Math.sin(phi), r * Math.cos(phi)) + (j ? lift : -lift)];
  } });
}
/* n small things spread over a soup without bunching up (a sunflower spiral, jittered) */
function scatter(n, R, seed, each) {
  const rnd = dice(seed), out = [];
  for (let i = 0; i < n; i++) { const r = R * Math.sqrt((i + .6) / n), a = i * 2.39996 + rnd() * .6; out.push(each(r * Math.cos(a), r * Math.sin(a), r, rnd, i)); }
  return out;
}

/* a plate with a coloured rim; food sits on it at y = PLATE */
const PLATE = .017;
function plate(rim = 0x5cc8ff, base = 0xf6f0e4) {
  return put(turn([[0, 0, base], [.1, 0], [.116, .004], [.17, .012], [.214, .022], [.232, .028], [.237, .033], [.233, .038], [.226, .0375, base], [.226, .0375, rim], [.2, .0315, rim], [.2, .0315, base], [.16, .022], [.12, .017], [0, .016]], 40), china(), { receive: true });
}

/* a heap of rice: a lumpy dome with loose grains lying all over it */
function riceHeap(R, H, { n = 150, seed = 1, grain = .015, base = 0xf1e9d6, tints = [0xffffff, 0xfbf5e8, 0xfffaf0] } = {}) {
  const out = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; out.push([R * Math.cos(a), H * Math.sin(a)]); }
  const lump = (phi, j) => 1 + Math.sin(PI * j / 8) * (.04 * Math.sin(3 * phi + j * 1.1) * Math.sin(5 * phi - j * .8 + 1) + .022 * Math.sin(7 * phi + j * 2));
  const dome = turn(out, 24, { bump: (phi, j, r, y) => [r * lump(phi, j), y * lump(phi, j)] });
  const rnd = dice(seed), g = new THREE.SphereGeometry(1, 5, 3).scale(grain, grain * .42, grain * .46), parts = [[dome, { c: base }]];
  for (let i = 0; i < n; i++) {
    const tilt = Math.min(.97, Math.acos(1 - (i + .5) / n) / (PI / 2));
    parts.push([g, domeAt(R, H, 0, tilt, i * 2.39996 + rnd() * .5, grain * .2, { ry: rnd() * TAU, rx: (rnd() - .5) * .8, rz: (rnd() - .5) * .8, c: tints[Math.floor(rnd() * tints.length)] })]);
  }
  return fuse(parts);
}

/* strands of noodle wound round a ring, weaving over and under each other */
const WHEAT = [0xffe08f, 0xf6cd70];
function skein(R, rho, y0, count, { r = .01, seed = 3, n = 48, flat = .8, wav = .006, tints = WHEAT, a0 = -.5, a1 = PI + .5 } = {}) {
  const rnd = dice(seed), parts = [];
  for (let k = 0; k < count; k++) {
    const base = lerp(a0, a1, (k + .5) / count), p1 = rnd() * TAU, p2 = rnd() * TAU, p3 = rnd() * TAU, f = 6 + Math.floor(rnd() * 3), tw = (rnd() < .5 ? -1 : 1) * (.4 + rnd() * .3);
    parts.push([strand(t => {
      const th = t * TAU, a = base + tw * Math.sin(2 * th + p1), rr = rho + wav * Math.sin(f * th + p2), rad = R + rr * Math.cos(a);
      return [rad * Math.cos(th), y0 + flat * rr * Math.sin(a) + wav * Math.cos(f * th + p3), rad * Math.sin(th)];
    }, r, n), { c: tints[k % tints.length] }]);
  }
  return parts;
}

/* a strawberry standing on its tip: body, seeds and leafy top. berryLo is a lighter one for fruit salad, centred on its middle */
const BERRY = [[0, 0], [.022, .005], [.056, .048], [.089, .112], [.099, .158], [.087, .194], [.05, .212], [0, .208]];
const berryRed = y => blend(0xe8203a, 0xff6a5c, ease(.165, .215, y) * .8);
const berry = once(() => {
  const out = curve2(BERRY, 22), S = surfaceOf(out);
  const seed = new THREE.SphereGeometry(1, 6, 4).scale(.0066, .0088, .0036), dots = [];
  [[.028, 4], [.055, 6], [.083, 8], [.111, 9], [.139, 10], [.165, 9], [.187, 7]].forEach(([y, n], k) => {
    for (let i = 0; i < n; i++) dots.push([seed, S.at(y, (i + (k % 2) * .5) / n * TAU + k * .37, -.0014)]);
  });
  const sepal = sweep([[0, .207, 0], [.03, .223, 0], [.06, .221, 0], [.088, .209, 0], [.106, .208, 0]], u => [.022 * Math.sin(PI * u ** .8) ** .8 + .002, .0045], { n: 8, m: 6, fold: .25 });
  const tops = [0, 1, 2, 3, 4, 5].map(i => [sepal, { ry: i * TAU / 6 + .3, s: 1 - (i % 2) * .12 }]);
  tops.push([sweep([[0, .2, 0], [.002, .225, 0], [.012, .248, .004]], u => .0075 + .002 * u, { n: 8, m: 6 })]);
  return { body: turn(out.map(([r, y]) => [r, y, berryRed(y)]), 26), seeds: fuse(dots), top: fuse(tops) };
});
const berryLo = once(() => {
  const out = curve2(BERRY, 10), S = surfaceOf(out);
  const seed = new THREE.SphereGeometry(1, 4, 2).scale(.0085, .011, .004), dots = [];
  [[.045, 5], [.098, 7], [.152, 8]].forEach(([y, n], k) => { for (let i = 0; i < n; i++) dots.push([seed, S.at(y, (i + (k % 2) * .5) / n * TAU, -.0012)]); });
  return { body: turn(out.map(([r, y]) => [r, y, berryRed(y)]), 14).translate(0, -.105, 0), seeds: fuse(dots).translate(0, -.105, 0) };
});
const SEED = () => M.skin(0xffe9a8, { rough: .5 });
function berryMeshes(o = {}) {
  const b = berry();
  return group([put(b.body, V.skin(.36, .65)), put(b.seeds, SEED()), put(b.top, M.skin(0x45a53c))], o);
}

/* a mushroom, shared by the ingredient and the dishes that use it */
const STEM = 0xf7ecd9, CAP = 0xb46c36;
const shroom = once(() => {
  const gill = 0xead6b6;
  const dome = curve2([[.119, .104], [.116, .121], [.099, .153], [.067, .182], [.03, .197], [0, .2]], 12);
  const cap = turn([[.026, .104, gill], [.062, .09, gill], [.098, .087, gill], [.113, .093, gill], [.119, .104, gill], ...dome.map(([r, y]) => [r, y, blend(CAP, 0xc98549, ease(.15, .2, y) * .7)])], 28);
  const stem = turn(curve2([[0, 0], [.034, .001], [.043, .012], [.04, .04], [.033, .075], [.03, .108]], 10).concat([[0, .108]]), 20);
  return { cap, stem };
});
/* a mushroom sliced down the middle: pale inside, brown round the edge. Centred on its middle, d thick */
function shroomSlice(d = .014) {
  const s = new THREE.Shape();
  s.moveTo(-.013, .004); s.quadraticCurveTo(-.013, 0, -.009, 0); s.lineTo(.009, 0); s.quadraticCurveTo(.013, 0, .013, .004); s.lineTo(.012, .026);
  s.quadraticCurveTo(.03, .018, .039, .024); s.bezierCurveTo(.05, .032, .034, .066, 0, .066); s.bezierCurveTo(-.034, .066, -.05, .032, -.039, .024);
  s.quadraticCurveTo(-.03, .018, -.012, .026); s.closePath();
  return slab(s, d, { bevel: .004, cseg: 8, face: 0xf8eeda, edge: 0xb06d38 }).translate(0, -.033, 0);
}

/* a cob of corn (or a cut wheel of it): pillowy kernels in rows, darker in the creases so they read from far away */
function kernelled(rad, len, rows, cols, { y0 = 0, deep = .16, a = 0xffd93b, b = 0xe9981a } = {}) {
  const n = rows * 4, out = [];
  for (let j = 0; j <= n; j++) out.push([rad(j / n), y0 + j / n * len]);
  const pillow = (phi, j) => { const u = phi / TAU * cols, c = Math.floor(u + 1e-6) % cols, v = j / 4 + (c % 2) * .5; return Math.pow(Math.abs(Math.sin(PI * u) * Math.sin(PI * v)), .45); };
  return turn(out, cols * 3, { bump: (phi, j, r, y) => [r * (1 - deep + deep * pillow(phi, j)), y], paint: (phi, j) => blend(b, a, pillow(phi, j) ** .8) });
}

/* half a boiled egg, cut face up: the white and the yolk */
const eggHalf = once(() => {
  const squeeze = g => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * (1 - .22 * P.getZ(i))); return g; };
  const shell = squeeze(new THREE.SphereGeometry(1, 16, 6, 0, TAU, PI / 2, PI / 2)).scale(.04, .03, .052);
  const face = squeeze(new THREE.CircleGeometry(1, 16).rotateX(-PI / 2)).scale(.04, 1, .052);
  shell.deleteAttribute('uv'); face.deleteAttribute('uv');
  return { white: fuse([[smooth(shell)], [face]]), yolk: new THREE.SphereGeometry(1, 14, 8).scale(.023, .01, .023).translate(0, .002, -.007) };
});

/* a fish, nose toward -x, standing on its fins: body, fins, and an eye on each side */
function fishMeshes() {
  const hh = ramp([[0, .008], [.04, .028], [.18, .058], [.4, .072], [.62, .062], [.82, .036], [1, .016]]), ww = ramp([[0, .7], [.3, .56], [1, .4]]);
  const belly = new THREE.Color(0xf4f8f6), side = new THREE.Color(0x5ab4ef), back = new THREE.Color(0x2b86d6), k = new THREE.Color();
  const body = put(sweep([[-.125, .092, 0], [-.06, .094, 0], [.01, .097, 0], [.07, .102, 0]], u => [hh(u) * ww(u), hh(u)], { n: 22, m: 14, paint: (u, a) => k.copy(belly).lerp(side, ease(-.75, -.1, Math.cos(a))).lerp(back, ease(.1, .9, Math.cos(a))) }), V.skin(.3, .8), { receive: true });
  const FIN = 0x2a7fd0, flat = (pts, d = .012) => slab(roundPoly(pts), d, { bevel: .0045, cseg: 5 });
  const gill = s => { const pts = []; for (let i = 0; i <= 5; i++) { const a = .5 + i * .37; pts.push([-.068 + .015 * Math.sin(i / 5 * PI), .094 + .0675 * Math.cos(a), s * .0385 * Math.sin(a)]); } return [sweep(pts, () => .0032, { n: 10, m: 5, up: [1, 0, 0] }), { c: 0x1c63ad }]; };
  const fins = put(fuse([
    [flat([[0, .013, .004], [.08, .084, .014], [.054, 0, .012], [.08, -.084, .014], [0, -.013, .004]], .013), { x: .06, y: .102, c: FIN }],            // tail
    [flat([[-.055, -.014, .004], [-.022, .05, .012], [.05, .03, .01], [.042, -.014, .004]]), { x: -.012, y: .152, c: FIN }],                              // back
    [flat([[-.02, .014, .004], [.03, .014, .004], [.024, -.03, .009]]), { x: .022, y: .06, c: FIN }],                                                     // belly
    ...[-1, 1].map(s => [flat([[-.018, .012, .004], [.02, .012, .004], [.03, -.027, .009]]), { x: -.045, y: .03, z: s * .016, rx: s * .5, c: FIN }]),
    ...[-1, 1].map(s => [new THREE.SphereGeometry(1, 12, 6).scale(.027, .015, .005), { x: -.036, y: .07, z: s * .041, ry: -s * .45, rz: -.5, c: FIN }]),
    gill(1), gill(-1)]), V.skin(.4, .6));
  const two = (geo, x, y, z, turnY) => fuse([-1, 1].map(s => [geo, { x, y, z: s * z, ry: -s * turnY }]));
  return [body, fins,
    put(two(G.ball(.0155, .0155, .006, 10), -.092, .107, .0335, .3), M.gloss(0xffffff, { rough: .25 })),
    put(two(G.ball(.0095, .0095, .005, 8), -.0935, .107, .0375, .3), M.eye()),
    put(two(G.ball(.0032, .0032, .0025, 6), -.0965, .1105, .0415, 0), M.glow(0xffffff, 1.05))];
}

/* ---------- ingredients ---------- */
const FOOD = {
  carrot() {
    const out = curve2([[0, 0], [.015, .003], [.027, .036], [.042, .1], [.056, .158], [.062, .188], [.055, .207], [.03, .216], [0, .217]], 20), S = surfaceOf(out);
    const body = put(turn(out.map(([r, y]) => [r, y, blend(0xffa035, 0xf57c12, y / .2)]), 22), V.skin(.48, .45), { receive: true });
    const marks = put(fuse([[.045, .3, 1.1], [.075, 1.9, .9], [.1, 3.6, 1.0], [.125, .9, 1.1], [.15, 2.6, .9], [.172, 4.4, 1.0], [.182, .2, .8]]
      .map(([y, a, arc]) => [new THREE.TorusGeometry(S.r(y) - .0012, .0028, 6, 10, arc), { y, rx: PI / 2, ry: a, order: 'YXZ' }])), M.skin(0xd9650a, { rough: .6 }));
    const tuft = (a, lean, len, w, c) => {
      const d = [Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)], at = (k, bend) => [d[0] * len * k * bend, .2 + d[1] * len * k, d[2] * len * k * bend];
      return [sweep([[0, .2, 0], at(.45, .55), at(1, 1)], u => { const k = Math.sin(PI * u ** 1.35) ** .6; return [w * k + .003, w * .62 * k + .003]; }, { n: 9, m: 8, up: [Math.cos(a + .01), 0, Math.sin(a + .01)] }), { c }];
    };
    const leaves = put(fuse([tuft(0, .05, .094, .03, 0x4fb548), tuft(.1, .58, .088, .026, 0x3f9f3d), tuft(1.9, .62, .084, .025, 0x5cc04e), tuft(-1.8, .62, .086, .025, 0x3f9f3d), tuft(3.0, .4, .07, .022, 0x5cc04e)]), V.skin(.55, .3));
    return seat(group([group([body, marks, leaves], { rz: PI / 2 - .23 })], { ry: .22 }));
  },

  tomato() {
    const out = curve2([[0, 0], [.05, .002], [.098, .04], [.117, .096], [.106, .15], [.072, .186], [.03, .193], [0, .181]], 22);
    const body = put(turn(out, 30, { bump: (phi, j, r, y) => [r * (1 + .032 * Math.cos(phi * 5 + .4) * (y / .19) ** 2 + .012 * Math.cos(phi * 2)), y] }), M.gloss(0xe6342a, { rough: .32, coat: .8, coatRough: .2 }), { receive: true });
    const sepal = sweep([[0, .184, 0], [.024, .2, 0], [.05, .2, 0], [.076, .193, 0]], u => [.017 * Math.sin(PI * u ** .8) ** .8 + .002, .0045], { n: 8, m: 6, fold: .25 });
    const top = [0, 1, 2, 3, 4].map(i => [sepal, { ry: i * TAU / 5 + .5, s: 1 - (i % 2) * .1 }]);
    top.push([sweep([[0, .18, 0], [.002, .203, 0], [.009, .226, .004]], u => .0075 + .002 * u, { n: 8, m: 6 })]);
    return seat(group([body, put(fuse(top), M.skin(0x3f9b3d))], { rz: -.06 }));
  },

  banana() {
    const R = .15, A = 1.12, pts = [];
    for (let i = 0; i <= 8; i++) { const a = lerp(-A, A, i / 8); pts.push([R * Math.sin(a), R * (1 - Math.cos(a)), 0]); }
    const rad = ramp([[0, .011], [.07, .0112], [.13, .0175], [.22, .034], [.4, .041], [.62, .041], [.8, .034], [.92, .02], [.975, .012], [1, .01]]);
    const paint = u => (u < .02 ? 0x6a4c26 : u > .975 ? 0x4a3521 : blend(0xffd632, 0xb9be3a, 1 - ease(.05, .2, u)).lerp(new THREE.Color(0xc9b934), ease(.86, .96, u) * .7));
    const b = put(sweep(pts, u => [rad(u), rad(u) * 1.06], { n: 26, m: 10, up: [0, 0, 1], paint }), V.skin(.45, .5), { receive: true });
    return seat(group([group([b], { rx: -.38, rz: -.1 })], { ry: .3 }));
  },

  strawberry() { return seat(berryMeshes({ rz: -.2, rx: .16 })); },

  milk() {
    const W = 0xfffcf4, B = 0x8ecbf7;
    const bottle = put(turn([[0, 0, W], [.058, 0], [.07, .005], [.076, .018], [.078, .05], [.078, .078, W], [.078, .078, B], [.078, .128, B], [.078, .128, W], [.075, .15], [.064, .176], [.05, .198], [.044, .212], [.044, .224], [.05, .228], [.051, .236], [.046, .242], [0, .242]], 32), V.gloss(.25, 1, .18), { receive: true });
    const cap = put(turn([[.04, .226], [.053, .226], [.055, .232], [.055, .25], [.049, .259], [.03, .263], [0, .264]], 28), M.gloss(0x3d8fe6, { rough: .3, coatRough: .2 }));
    return group([bottle, cap]);
  },

  bread() {
    const w = .18, h = .17, e = .016, tint = { face: 0xf9e7bd, edge: 0xb9742f, cseg: 10 };
    const thin = slab(breadOutline(w, h), e * 2, { bevel: .007, ...tint }), parts = [[slab(breadOutline(w, h), .09, { bevel: .011, ...tint }), { z: -.06 }]];
    /* slices fall like dominoes: each rests its top edge on the one behind */
    let zp = -.015 - e, tp = 0, yp = 0;
    for (const th of [.22, .46]) {
      const yc = e * Math.sin(th), t = (yc + h * Math.cos(th) - e * Math.sin(th) - yp - e * Math.sin(tp)) / Math.cos(tp);
      const zc = zp + e * Math.cos(tp) - t * Math.sin(tp) + h * Math.sin(th) + e * Math.cos(th);
      zp = zc; tp = th; yp = yc;
      parts.push([thin, { y: yc, z: zc, rx: -th }]);
    }
    return seat(group([put(fuse(parts), V.crumb(), { receive: true })], { ry: .5 }));
  },

  cheese() {
    const holes = [[-.068, .072, .028], [-.004, .036, .02], [.043, .0245, .0085], [-.092, .024, .0095]], bevel = .007;
    const s = roundPoly([[-.12, 0, .012], [.125, 0, .01], [-.12, .16, .012]]);
    for (const [x, y, r] of holes) { const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); }
    const g = slab(s, .125, { bevel, cseg: 14, steps: 2 }), P = g.attributes.position, col = new Float32Array(P.count * 3);
    /* the walls of the holes are painted darker, deepest in the middle, so they read as holes without any shadow */
    const body = new THREE.Color(0xffc62b), k = new THREE.Color(), d = (i, [x, y]) => Math.hypot(P.getX(i) - x, P.getY(i) - y);
    for (let i = 0; i < P.count; i += 3) {
      const hole = holes.find(h => d(i, h) < h[2] + bevel + 1e-4 && d(i + 1, h) < h[2] + bevel + 1e-4 && d(i + 2, h) < h[2] + bevel + 1e-4);
      for (let j = i; j < i + 3; j++) (hole ? k.set(0xe59812).lerp(_k.set(0xb8690a), 1 - Math.abs(P.getZ(j)) / .0625) : k.copy(body)).toArray(col, j * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dent = (k2, z, r) => [new THREE.SphereGeometry(1, 12, 6).scale(r, .003, r), { x: -.12 + .245 * k2 + .547 * .0003, y: .16 - .16 * k2 + .0003, z, rz: -.579, c: 0xdc8f10 }];
    return seat(group([put(fuse([[g], dent(.36, -.02, .017), dent(.66, .026, .012), dent(.16, .03, .009)]), V.skin(.42, .5), { receive: true })], { ry: -.4 }));
  },

  rice() {
    const bowl = put(vessel([[.046, 0], [.05, .01], [.066, .022], [.094, .058], [.111, .1], [.117, .132]], { th: .009, seg: 30, out: 0x3f86e0, inn: 0xfffaf2, floor: .1 }), V.gloss(.3, .9, .2), { receive: true });
    const heap = put(riceHeap(.105, .072, { n: 120, seed: 7, grain: .012 }), V.skin(.55, .25), { y: .122 });
    return group([bowl, heap]);
  },

  egg() {
    const pts = [];
    for (let i = 0; i <= 22; i++) { const t = i / 22 * PI; pts.push([.073 * Math.sin(t) * (1 + .2 * Math.cos(t)), .098 * (1 - Math.cos(t))]); }
    return seat(group([put(turn(pts, 28), M.skin(0xfff1df, { rough: .42, coat: .3 }), { receive: true })], { rz: -.28, rx: .1 }));
  },

  corn() {
    const cob = put(kernelled(ramp([[0, .03], [.05, .048], [.3, .056], [.62, .052], [.86, .038], [.96, .022], [1, .004]]), .2, 10, 12), V.skin(.42, .5), { receive: true });
    const husk = (a, len, c) => {
      const cx = Math.cos(a), cz = Math.sin(a), P = (r, y) => [cx * r, y, cz * r];
      return [sweep([P(.012, -.008), P(.056, .02), P(.068, .07), P(.086, len * .8), P(.122, len)], u => [.046 * Math.sin(PI * u ** .85) ** .7 + .004, .0055], { n: 10, m: 8, up: [cx, 0, cz], fold: -.4 }), { c }];
    };
    const leaves = put(fuse([husk(PI, .12, 0x8fce52), husk(PI + 1.95, .1, 0x6db844), husk(PI - 1.95, .105, 0x7cc44b), [new THREE.CylinderGeometry(.018, .024, .03, 10), { y: -.012, c: 0xa9d86a }]]), V.skin(.6, .25));
    return seat(group([group([cob, leaves], { rz: -(PI / 2 - .14) })], { ry: -.3 }));
  },

  noodles() {
    const parts = skein(.076, .036, .046, 9, { r: .0105, seed: 5 });
    parts.push([new THREE.TorusGeometry(.076, .03, 8, 24).rotateX(PI / 2), { y: .042, sy: .8, c: 0xdcae58 }]);
    parts.push([sweep([[.03, .07, .04], [.0, .105, .03], [-.03, .118, .0], [-.035, .1, -.03]], () => .0105, { n: 14, m: 5, up: [0, 0, 1] }), { c: WHEAT[0] }]);
    return seat(group([put(fuse(parts), V.skin(.5, .35), { receive: true })]));
  },

  fish() { return seat(group([group(fishMeshes(), { rz: .06 })], { ry: .3 })); },

  mushroom() {
    const { cap, stem } = shroom(), capM = V.skin(.42, .5), stemM = M.skin(STEM, { rough: .6, coat: .15 });
    const big = group([put(stem, stemM, { receive: true }), put(cap, capM, { receive: true })], { x: -.022, z: -.02 });
    const small = seat(group([put(stem, stemM), put(cap, capM)], { s: .52, rz: -.3, ry: .4 }), false);
    small.position.set(.066, 0, .075);
    return seat(group([big, small], { s: .93 }));
  },

  honey() {
    const A = 0xf2a013, D = 0xd9820c, L = 0xffb62e, GL = 0xffe9bd;
    const side = curve2([[.06, 0], [.08, .008], [.093, .04], [.096, .09], [.09, .132], [.073, .156]], 14);
    const jar = put(turn([[0, 0, D], ...side.map(([r, y]) => [r, y, blend(D, A, y / .09)]), [.071, .166, GL], [.078, .17, GL], [.079, .186, GL], [.073, .191, GL], [.066, .189, GL], [.064, .178, GL], [.064, .178, L], [.052, .1835, L], [.032, .1875, L], [0, .189, L]], 32), V.gloss(.32, .7, .3), { receive: true });
    const drip = (a, len) => {
      const P = (r, y) => [r * Math.cos(a), y, r * Math.sin(a)], w = ramp([[0, .007], [.2, .0105], [.8, .0095], [.93, .013], [1, .008]]), h = ramp([[0, .006], [.8, .0065], [.93, .0095], [1, .006]]);
      return [sweep([P(.058, .186), P(.074, .1935), P(.0825, .184), P(.082, .165), P(.092, .14), P(.0985, .14 - len * .5), P(.098, .14 - len)], u => [w(u), h(u)], { n: 16, m: 8 })];
    };
    const yaw = .5, tw = ramp([[0, .009], [.3, .0042], [.75, .0042], [.92, .0098], [1, .006]]);
    const honey = put(fuse([drip(1.1, .075), drip(2.5, .04), drip(-.4, .05),
      [sweep([[.114, -.012, 0], [.114, -.045, 0], [.114, -.078, 0]], u => tw(u), { n: 12, m: 8, up: [0, 0, 1] }), { y: .1985, ry: yaw }],
      [G.ball(.026, .011, .02, 12), { x: .114 * Math.cos(yaw), y: .191, z: -.114 * Math.sin(yaw), ry: yaw }]]), M.gloss(0xffab1c, { rough: .28, coat: .9, coatRough: .22 }));
    const dipper = put(fuse([[G.capsule(.0075, .2, 8), { rz: PI / 2, x: .015 }], [G.ball(.026, .012, .012, 10), { x: .114 }],
      ...[.014, .02, .0225, .02, .014].map((r, i) => [new THREE.SphereGeometry(1, 12, 6).scale(.0052, r, r), { x: .092 + i * .011 }])]), M.matte(0xc9965a, .55), { y: .1985, ry: yaw });
    return seat(group([jar, honey, dipper]));
  },

  salt() {
    const glass = put(turn(curve2([[.045, 0], [.058, .006], [.064, .03], [.06, .08], [.05, .125], [.04, .15], [.038, .16]], 14), 28), M.glass(0xe6f6ff, .34));
    const salt = put(turn([[0, .006], [.05, .008], [.057, .03], [.054, .075], [.048, .1], [.03, .112], [0, .106]], 24), M.matte(0xffffff, .8));
    const cap = put(turn([[.03, .15], [.043, .152], [.045, .176], [.04, .19], [.028, .2], [.012, .205], [0, .206]], 24), M.metal(0xd5dbe2, .5));
    const holes = put(fuse([[0, 0], [.016, 0], [.016, TAU / 5], [.016, TAU * 2 / 5], [.016, TAU * 3 / 5], [.016, TAU * 4 / 5]].map(([r, a]) => [G.ball(.0038, .0016, .0038, 8), { x: r * Math.cos(a), z: r * Math.sin(a), y: r ? .2035 : .2062 }])), M.matte(0x2a2e35, .6));
    const rnd = dice(4), grains = put(fuse([[.075, .5], [.09, 1.1], [.07, 1.7], [.085, 2.4], [.1, .2], [.065, 2.9], [.095, 1.8]].map(([r, a]) => [G.box(.009, .009, .009), { x: r * Math.cos(a), z: r * Math.sin(a), y: .0045, ry: rnd() * 3 }])), M.gloss(0xffffff, { rough: .4 }));
    return group([salt, cap, holes, grains, glass]);
  },

  herb() {
    const greens = [0x4fb548, 0x3a9a3e, 0x67c456], leaves = [];
    const add = (az, pitch, len, wid, y, off, c) => leaves.push([leafGeo(len, wid, { curl: .45, blade: BROAD, n: 9 }), { x: -Math.sin(az) * off, y, z: -Math.cos(az) * off, rx: -pitch, ry: az, order: 'YXZ', c: greens[c] }]);
    for (let i = 0; i < 5; i++) add(i * TAU / 5 + .3, 1.02, .1 - (i % 2) * .012, .04, .088, .012, i % 3);
    for (let i = 0; i < 3; i++) add(i * TAU / 3 + 1.3, .5, .108, .042, .098, .006, (i + 1) % 3);
    add(.4, .08, .112, .04, .104, 0, 2);
    const stems = [0, 1, 2, 3, 4].map(i => { const a = i * TAU / 5 + .4, cx = Math.cos(a), cz = Math.sin(a); return [sweep([[cx * .04, .004, cz * .04], [cx * .014, .045, cz * .014], [cx * .008, .105, cz * .008]], () => .0072, { n: 6, m: 6, up: [cz, 0, -cx] })]; });
    const twine = put(new THREE.TorusGeometry(.02, .0068, 6, 14).rotateX(PI / 2), M.matte(0xf3e2bf, .8), { y: .055 });
    return seat(group([put(fuse(stems), M.skin(0x86c95a)), twine, put(fuse(leaves), V.skin(.5, .4), { receive: true })]));
  },

  lemon() {
    const half = curve2([[.075, 0], [.066, .042], [.042, .072], [.018, .086], [.01, .094], [0, .098]], 12), yel = M.skin(0xffe033, { rough: .5, coat: .4 });
    const whole = turn([...half.slice().reverse().map(([r, y]) => [r, -y]), ...half.slice(1)], 28);
    const P = 0xfff27e, W = 0xfffbe6;
    const face = [[turn([[0, 0, P], [.058, 0, P], [.061, 0, P], [.061, 0, W], [.074, 0, W]], 28)], [G.ball(.007, .002, .007, 8), { y: -.001, c: W }]];
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; face.push([G.box(.052, .002, .0045), { x: Math.cos(a) * .032, z: Math.sin(a) * .032, y: -.0006, ry: -a, c: W }]); }
    const cut = seat(pose([put(turn(half, 28), yel), put(fuse(face), V.gloss(.3, .7, .25))], { rx: -(PI / 2 + .55), ry: -.35, order: 'YXZ' }), false);
    cut.position.set(.06, 0, .062);
    const fruit = group([put(whole, yel, { receive: true }), put(fuse([[G.ball(.008, .005, .008, 8), { y: .099 }], [leafGeo(.06, .02), { y: .098, rz: -1.2, rx: .5 }]]), M.skin(GREEN))], { x: -.035, y: .075, z: -.03, rz: PI / 2, ry: .35 });
    return seat(group([fruit, cut], { s: .93 }));
  },

  ice() {
    const cube = new RoundedBoxGeometry(.105, .105, .105, 3, .024), core = new RoundedBoxGeometry(.064, .064, .064, 2, .02);
    const shell = M.glass(0x9fd6ff, .7), frost = M.gloss(0xe2f4ff, { rough: .5, coat: .3 });
    const one = o => group([put(core, frost), put(cube, shell)], o);
    return seat(group([one({ x: -.058, y: .0525, z: .012, ry: .3 }), one({ x: .058, y: .0525, z: -.016, ry: -.45 }), one({ x: .004, y: .148, z: 0, ry: .95, rx: .2, rz: .16 })]));
  },

  cherry() {
    const fruit = turn(curve2([[0, 0], [.03, .003], [.058, .034], [.064, .066], [.054, .098], [.03, .116], [.01, .113], [0, .107]], 18), 24), red = M.gloss(0xc2132c, { rough: .2, coat: 1, coatRough: .1 });
    const J = [.008, .222, 0], sr = u => .0058 + .0025 * u * u;
    const stems = put(fuse([
      [sweep([[-.0748, .098, .018], [-.064, .15, .013], [-.034, .198, .005], J], sr, { n: 12, m: 6, up: [0, 0, 1] })],
      [sweep([[.0749, .09, -.016], [.07, .145, -.012], [.044, .195, -.005], J], sr, { n: 12, m: 6, up: [0, 0, 1] })],
      [G.ball(.011, .008, .011, 10), { x: J[0], y: J[1] + .002 }]]), M.skin(0x7d9a36, { rough: .6 }));
    const leaf = put(leafGeo(.085, .028), M.skin(0x45a53c), { x: J[0], y: J[1], rz: -1.32, rx: .15 });
    return seat(group([put(fruit, red, { x: -.062, z: .018, rz: .12, receive: true }), put(fruit, red, { x: .06, z: -.016, rz: -.15, s: .93, receive: true }), stems, leaf]));
  },

  sock() {
    const path = new THREE.CatmullRomCurve3([[-.052, .258, 0], [-.05, .19, 0], [-.046, .12, 0], [-.04, .078, 0], [-.018, .05, 0], [.02, .043, 0], [.07, .04, 0], [.108, .042, 0]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const w = ramp([[0, .05], [.12, .049], [.35, .045], [.5, .044], [.6, .048], [.72, .041], [.88, .039], [1, .036]]);
    const size = k => (u, t) => { const end = t > .89 ? Math.sqrt(Math.max(0, 1 - ((t - .89) / .11) ** 2)) : 1; return [w(t) * k * end, .031 * k * end]; };
    const opt = { m: 14, up: [0, 0, 1] }, band = (a, b) => [sweep(path, size(1.045), { ...opt, n: 4, from: a, to: b, even: true, blunt: true })];
    const base = put(sweep(path, size(1), { ...opt, n: 32 }), M.felt(0xfff1d6), { receive: true });
    const stripes = put(fuse([band(.17, .225), band(.285, .34), band(.4, .455), band(.67, .72), band(.765, .815)]), M.felt(0x2fc4ad));
    const trim = put(fuse([[sweep(path, size(1.09), { ...opt, n: 6, from: 0, to: .115, even: true, blunt: true })], [sweep(path, size(1.045), { ...opt, n: 12, from: .865, to: 1 })],
      [new THREE.SphereGeometry(1, 16, 10).scale(.04, .036, .0325), { x: -.045, y: .062, rz: .5 }]]), M.felt(0xff5d7a));
    const mouth = put(G.ball(.044, .005, .024, 16), M.felt(0x8f2440), { x: -.052, y: .2595 });
    return seat(group([base, stripes, trim, mouth], { ry: -.25 }));
  },

  duck() {
    const Y = M.gloss(0xfccb1c, { rough: .4, coat: .5, coatRough: .32 }), O = M.gloss(0xff8a1f, { rough: .38, coat: .6, coatRough: .25 });
    const w = ramp([[0, .012], [.12, .03], [.4, .08], [.7, .09], [.92, .065], [1, .03]]), h = ramp([[0, .01], [.12, .024], [.4, .058], [.7, .066], [.92, .05], [1, .025]]);
    const body = put(sweep([[0, .13, -.118], [0, .082, -.075], [0, .066, 0], [0, .08, .072]], u => [w(u), h(u)], { n: 18, m: 16 }), Y, { receive: true });
    const head = put(G.ball(.064, .06, .062, 24), Y, { y: .168, z: .05, receive: true });
    const beak = put(fuse([[G.ball(.03, .011, .03, 14), { y: .158, z: .112, rx: .15 }], [G.ball(.024, .008, .022, 12), { y: .146, z: .105, rx: -.05 }]]), O);
    const eyes = put(fuse([-1, 1].map(s => [G.ball(.0115, .013, .007, 12), { x: s * .03, y: .185, z: .1005, ry: s * .5, rx: -.25, order: 'YXZ' }])), M.eye());
    const glints = put(fuse([-1, 1].map(s => [G.ball(.0036, .0036, .003, 8), { x: s * .03 - .003, y: .1895, z: .107 }])), M.glow(0xffffff, 1.05));
    const wings = put(fuse([-1, 1].map(s => [G.ball(.018, .034, .05, 14), { x: s * .083, y: .084, z: -.012, rz: s * .22, rx: -.25 }])), Y);
    return seat(group([body, head, beak, eyes, glints, wings], { ry: .6 }));
  },
};

/* ---------- finished dishes ---------- */
const CREAM = 0xf8f0e3, HONEY = () => M.gloss(0xf59c12, { rough: .4, coat: .6, coatRough: .35 });
const fleck = () => new THREE.SphereGeometry(1, 6, 4).scale(.009, .003, .006);
const DISH = {
  soup() {
    const bowl = put(vessel([[.085, 0], [.09, .012], [.125, .03], [.185, .078], [.22, .128], [.228, .152]], { out: 0xf6ecd9, inn: CREAM, band: [.108, .136, 0x4aa3e8], floor: .1 }), glaze(), { receive: true });
    const R = .208, top = .12, rise = .008;
    const liquid = put(pool(R, top, rise), wet(0xff8d26), { receive: true });
    const pts = [];
    for (let i = 0; i <= 22; i++) { const s = i / 22, a = 2.2 + s * TAU * 1.6, r = .03 + s * .118; pts.push([Math.cos(a) * r, poolY(R, top, rise, r) + .0012, Math.sin(a) * r]); }
    const swirl = put(sweep(pts, u => [.013 * Math.sin(PI * u) ** .5 + .002, .003], { n: 46, m: 6, even: true }), wet(0xfff4de));
    const leaf = put(fuse([[leafGeo(.075, .024), { rx: -(PI / 2 - .3), ry: .5, order: 'YXZ' }], [leafGeo(.055, .019), { rx: -(PI / 2 - .35), ry: 2.9, order: 'YXZ' }]]), M.skin(GREEN), { y: top + rise + .003, x: .01, z: .01 });
    return group([bowl, liquid, swirl, leaf]);
  },

  smoothie() {
    const glass = put(turn([[0, 0], [.066, 0], [.075, .005], [.079, .02], [.091, .16], [.108, .328], [.107, .334], [.103, .336], [.1, .332], [.085, .16], [.073, .032], [0, .028]], 36), M.glass(0xffffff, .26));
    const P1 = 0xff86ab, P2 = 0xffbdd0;
    const drink = put(turn([[0, .03, P1], [.07, .03, P1], [.0725, .036, P1], [.0845, .16, P1], [.0962, .286, P1], [.0962, .286, P2], [.085, .298, P2], [.05, .309, P2], [0, .313, P2]], 32), V.skin(.55, .3), { receive: true });
    const sp = [[-.03, .1, -.02], [-.005, .25, -.028], [.03, .385, -.036], [.05, .42, -.037], [.085, .436, -.036], [.125, .44, -.035]];
    const straw = put(sweep(sp, () => .0105, { n: 30, m: 10, even: true, blunt: true, up: [0, 0, 1] }), M.gloss(0xffffff, { rough: .35 }));
    const stripes = put(fuse([0, 1, 2, 3, 4, 5, 6, 7].map(i => [sweep(sp, () => .0113, { n: 2, m: 10, even: true, blunt: true, up: [0, 0, 1], from: .34 + i * .08, to: .34 + i * .08 + .038 })])), M.gloss(0x2fc4ad, { rough: .35 }));
    const fruit = berryMeshes({ x: -.086, y: .3, z: .07, s: .5, rz: .5, rx: .35 });
    return group([drink, straw, stripes, fruit, glass]);
  },

  pizza() {
    const N = 8, A0 = .3, A1 = A0 + TAU / N, y0 = .026;      // the slice between A0 and A1 is pulled out; angles run from +x round toward +z
    const board = put(turn([[0, 0], [.215, 0], [.232, .004], [.238, .013], [.232, .022], [.215, .026], [0, .026]], 40), M.gloss(0x8a5630, { rough: .6, coat: .3, coatRough: .5 }), { receive: true });
    const CR = 0xd49038, DO = 0xf2cf8f;
    const base = [[0, 0, CR], [.19, 0], [.204, .006], [.208, .02], [.2, .034], [.186, .038], [.174, .032], [.168, .02, CR], [.168, .02, DO], [0, .018, DO]];
    const sauce = [[.167, .019], [.165, .023], [.1, .0225], [0, .0225]], melt = [[.156, .0225], [.153, .028], [.14, .0297], [0, .0292]];
    const wavy = (phi, j, r, y) => [j < 2 ? r * (1 + .04 * Math.sin(phi * 9 + 1) + .025 * Math.sin(phi * 14 + 2)) : r, y];
    const round = turn([[0, 0, 0xd9352a], [.02, 0, 0xd9352a], [.026, .003, 0xb81f17], [.026, .006, 0xb81f17], [.021, .009, 0xd9352a], [0, .0095, 0xe04a35]], 14), leafy = new THREE.SphereGeometry(1, 8, 4).scale(.02, .004, .011);
    const spots = [], herbs = [];
    for (let i = 0; i < N; i++) {
      const a = A0 + (i + .5) * TAU / N, r = i % 2 ? .122 : .098;
      spots.push({ a, x: Math.cos(a) * r, z: Math.sin(a) * r, ry: i });
      if (i % 2) spots.push({ a, x: Math.cos(a) * .052, z: Math.sin(a) * .052, ry: i * 2 });
      else herbs.push({ a, x: Math.cos(a - .12) * .055, z: Math.sin(a - .12) * .055, ry: i * 1.7, rz: .15 });
      herbs.push({ a, x: Math.cos(a + .2) * (i % 2 ? .085 : .138), z: Math.sin(a + .2) * (i % 2 ? .085 : .138), ry: i * 2.3 + 1, rz: -.12 });
    }
    const part = (a, b) => {
      const seg = Math.max(6, Math.round((b - a) / TAU * 48)), inside = o => o.a > a && o.a < b;
      return [
        put(wedge(base, seg, a, b, { cut: 0xf7deae }), V.crumb(), { y: y0, receive: true }),
        put(wedge(sauce, seg, a, b, { cut: 0xd8331f }), M.gloss(0xd8331f, { rough: .55, coat: .2, coatRough: .5 }), { y: y0 }),
        put(wedge(melt, seg, a, b, { cut: 0xffd24a, bump: wavy }), M.gloss(0xffd24a, { rough: .6, coat: .2, coatRough: .55 }), { y: y0, receive: true }),
        put(bits(round, spots.filter(inside)), V.skin(.55, .25), { y: y0 + .0285 }),
        put(bits(leafy, herbs.filter(inside)), M.skin(0x3f9f3d), { y: y0 + .032 }),
      ];
    };
    const cuts = [];
    for (let i = 2; i < N; i++) { const a = A0 + i * TAU / N; cuts.push([G.box(.15, .002, .0035), { x: Math.cos(a) * .09, z: Math.sin(a) * .09, ry: -a }]); }
    const mid = (A0 + A1) / 2;
    return group([board, ...part(A1, A0 + TAU), put(fuse(cuts), M.matte(0xd9962e, .6), { y: y0 + .0285 }),
      group(part(A0, A1), { x: Math.cos(mid) * .042, z: Math.sin(mid) * .042, ry: -.06 })]);
  },

  rice() {
    const bowl = put(vessel([[.075, 0], [.08, .02], [.1, .032], [.165, .08], [.205, .135], [.215, .165]], { out: 0xd8432e, inn: CREAM, band: [.132, .15, 0xfbe9c8], floor: .12 }), glaze(), { receive: true });
    const R = .188, H = .1, y0 = .152;
    const heap = put(riceHeap(R, H, { n: 170, seed: 21, grain: .0155, base: 0xf0dcae, tints: [0xfff4d6, 0xf9e6b8, 0xfffaea] }), V.skin(.55, .25), { y: y0, receive: true });
    const rnd = dice(8), egg = [], corn = [], green = [];
    const lump = new THREE.SphereGeometry(1, 10, 6), kern = new THREE.SphereGeometry(1, 8, 5).scale(.012, .0095, .014), chive = new THREE.CylinderGeometry(.006, .006, .012, 6);
    [[.12, .3], [.42, 1.5], [.5, 3.1], [.38, 4.6], [.72, .6], [.76, 2.3], [.7, 3.9], [.74, 5.4]].forEach(([t, a]) => {
      const p = domeAt(R, H, 0, t, a, .008);
      egg.push([lump, { ...p, sx: .032, sy: .016, sz: .023, ry: rnd() * 3 }], [lump, { ...p, x: p.x + .016, z: p.z + .008, y: p.y + .004, sx: .021, sy: .014, sz: .019, ry: rnd() * 3 }], [lump, { ...p, x: p.x - .01, z: p.z + .014, y: p.y + .002, sx: .017, sy: .012, sz: .015, ry: rnd() * 3 }]);
    });
    for (let i = 0; i < 16; i++) corn.push([kern, domeAt(R, H, 0, .18 + .72 * ((i * .618) % 1), i * 2.4 + 1 + rnd() * .4, .006, { ry: rnd() * 6 })]);
    for (let i = 0; i < 12; i++) green.push([chive, domeAt(R, H, 0, .1 + .8 * ((i * .618 + .3) % 1), i * 2.4 + 2.2 + rnd() * .4, .006, { rx: PI / 2, ry: rnd() * 6 })]);
    return group([bowl, heap, put(fuse(egg), M.skin(0xffdf55, { rough: .55, coat: .3 }), { y: y0 }), put(fuse(corn), M.skin(0xffa81c, { rough: .4, coat: .5 }), { y: y0 }), put(fuse(green), M.skin(GREEN), { y: y0 })]);
  },

  noodles() {
    const bowl = put(vessel([[.08, 0], [.085, .015], [.11, .03], [.17, .075], [.215, .125], [.24, .165]], { out: 0x1f8a8f, inn: 0xfff3dc, band: [.138, .15, 0xfff3dc], floor: .1 }), glaze(), { receive: true });
    const R = .205, top = .128, rise = .006;
    const broth = put(pool(R, top, rise), wet(0xd99a3c), { receive: true });
    const strands = skein(.075, .05, .146, 8, { r: .0105, seed: 12, flat: .42, n: 40 });
    strands.push(...skein(.03, .022, .168, 3, { r: .0105, seed: 13, flat: .5, n: 28, wav: .004 }));
    const noodles = put(fuse(strands), V.skin(.5, .4), { receive: true });
    const fish = pose(fishMeshes(), { x: -.035, y: .152, z: -.06, s: .7, rx: -.55, ry: .25, rz: .1, order: 'YXZ' });
    const cut = shroomSlice();
    const slices = put(fuse([[-.105, .182, .075, -1.0, -.7, .3], [-.03, .19, .125, -1.05, -.1, -.2], [.04, .186, .13, -1.1, .3, .25]].map(([x, y, z, rx, ry, rz]) => [cut, { x, y, z, rx, ry, rz, order: 'YXZ', s: 1.2 }])), V.skin(.55, .25));
    const sticks = put(fuse([-1, 1].map(s => [new THREE.CylinderGeometry(.0062, .0042, .47, 8).rotateZ(PI / 2), { z: s * .011, x: s * .004 }])), M.gloss(0xd9a066, { rough: .5, coat: .3 }), { x: .097, y: .1785, z: .042, ry: 1.02 });
    const rnd = dice(31), ring = new THREE.TorusGeometry(.009, .004, 5, 8).rotateX(PI / 2);
    const green = put(fuse(scatter(10, .19, 5, (x, z, r) => [ring, { x, y: poolY(R, top, rise, r) + .003, z, ry: rnd() * 3 }]).filter((_, i) => i > 4)), M.skin(GREEN));
    return group([bowl, broth, noodles, fish, slices, sticks, green]);
  },

  pancakes() {
    const T = 0xc47a2c, T2 = 0xdc9c4c, S = 0xf7dba2, y0 = PLATE;
    const cake = turn([[0, 0, T], [.118, 0, T], [.14, .003, T2], [.151, .011, S], [.155, .021, S], [.151, .031, S], [.14, .039, T2], [.118, .042, T2], [.07, .042, T], [0, .042, T]], 30);
    const lay = [[0, 0, 0], [.008, -.006, 1.1], [-.007, .004, 2.3], [.004, .007, .7]];
    const stack = put(fuse(lay.map(([x, z, ry], i) => [cake, { x, z, ry, y: y0 + i * .04 }])), V.crumb(), { receive: true });
    const top = y0 + 3 * .04 + .042, cx = .004, cz = .007;
    const w = ramp([[0, .012], [.3, .013], [.8, .0105], [.93, .0145], [1, .009]]), h = ramp([[0, .005], [.8, .0065], [.93, .0105], [1, .007]]);
    const drip = (a, len) => {
      const P = (r, y) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
      return [sweep([P(.05, top + .003), P(.12, top + .003), P(.15, top - .003), P(.1605, top - .018), P(.1615, top - .03 - len * .4), P(.161, top - .03 - len)], u => [w(u), h(u)], { n: 18, m: 8 })];
    };
    const honey = put(fuse([[lying(slab(blob(.088, [[3, .1, .5], [5, .07, 2], [7, .04, 1]]), .008, { bevel: .003 }), .008), { x: cx, y: top - .001, z: cz }],
      drip(.9, .075), drip(2.2, .03), drip(-.35, .045), drip(3.6, .012), drip(4.9, .06), drip(1.55, .0)]), HONEY(), { receive: true });
    const puddle = put(lying(slab(blob(.03, [[3, .15, 1]]), .006, { bevel: .0025 }), .006), HONEY(), { x: cx + .165 * Math.cos(.9), y: PLATE + .006, z: cz + .165 * Math.sin(.9) });
    const butter = put(new RoundedBoxGeometry(.062, .024, .062, 2, .007), M.gloss(0xfff0a0, { rough: .55, coat: .2, coatRough: .5 }), { x: cx + .008, y: top + .017, z: cz - .004, ry: .5, rz: .05 });
    return group([plate(0x5cc8ff), stack, honey, puddle, butter]);
  },

  stew() {
    const E = 0x2e9e73, I = 0xfff3dc;
    const pot = put(vessel([[.125, 0], [.16, .008], [.186, .04], [.2, .1], [.202, .165]], { th: .013, out: E, inn: I, floor: .11 }), V.gloss(.3, 1, .15), { receive: true });
    const handles = put(fuse([-1, 1].map(s => [new THREE.TorusGeometry(.042, .014, 8, 14, PI).rotateX(-PI / 2), { x: s * .193, y: .138, ry: -s * PI / 2 }])), M.gloss(E, { rough: .3, coatRough: .15 }));
    const R = .187, top = .136, rise = .004;
    const gravy = put(pool(R, top, rise), wet(0xc8742a), { receive: true });
    const coin = fuse([[new THREE.CylinderGeometry(.035, .033, .028, 14), { c: 0xff8a1f }], [new THREE.CylinderGeometry(.017, .017, .003, 10), { y: .014, c: 0xffb04d }]]);
    const wheel = fuse([[kernelled(() => .041, .038, 2, 10, { y0: -.019 })], [new THREE.CylinderGeometry(.035, .035, .039, 12), { c: 0xffd84a }], [new THREE.CylinderGeometry(.014, .014, .041, 8), { c: 0xfff3c4 }]]);
    const half = shroomSlice(.03), veg = [], y = top + .006;
    [[-.128, -.015, .75, .3], [.1, -.09, .6, -.3], [.0, .105, .9, .1], [.142, .02, .7, -.5], [-.04, -.115, .5, .2], [-.03, -.01, .85, -.2]].forEach(([x, z, rx, rz], i) => veg.push([coin, { x, y: y + .008, z, rx, rz, ry: i }]));
    [[.045, -.03, .95, -.2], [-.09, .085, 1.0, .25], [.095, .09, .95, -.15]].forEach(([x, z, rx, rz], i) => veg.push([wheel, { x, y: y + .016, z, rx, rz, ry: i * 2 }]));
    [[-.075, .03, -.75, .5, .2], [.035, .045, -.8, -.3, -.15], [-.1, -.08, -.6, .7, .1], [.085, -.02, -.7, -.6, -.2]].forEach(([x, z, rx, ry, rz]) => veg.push([half, { x, y: y + .028, z, rx, ry, rz, order: 'YXZ', s: 1.25 }]));
    const rnd = dice(17), green = put(fuse(scatter(12, .17, 9, (x, z, r) => [fleck(), { x, y: poolY(R, top, rise, r) + .002, z, ry: rnd() * 6 }])), M.skin(GREEN));
    return group([pot, handles, gravy, put(fuse(veg), V.skin(.45, .45), { receive: true }), green]);
  },

  toast() {
    const d = .044, y0 = PLATE + .002, z0 = .14;
    const bread = put(slab(breadOutline(.29, .285), d, { bevel: .011, cseg: 10, face: 0xe0a455, edge: 0xa9682c }).rotateX(-PI / 2).translate(0, d / 2, 0), V.crumb(), { y: y0, z: z0, receive: true });
    const cy = y0 + d, w = ramp([[0, .014], [.5, .013], [.85, .016], [1, .01]]);
    const run = (x, len) => [sweep([[x, cy + .003, .06], [x, cy + .003, z0 - .012], [x, cy - .008, z0 + .002], [x, cy - .02 - len * .5, z0 + .004], [x, cy - .02 - len, z0 + .003]], u => [w(u), .0065], { n: 12, m: 8 })];
    const cheese = put(fuse([[lying(slab(blob(.118, [[3, .04, 1], [5, .03, 2]], { square: .75 }), .012, { bevel: .005 }), .012), { y: cy - .002, z: -.004 }], run(-.06, .012), run(.02, .02), run(.085, .004)]), wet(0xffb52e), { receive: true });
    const white = put(lying(slab(blob(.082, [[2, .08, .4], [3, .09, 2], [5, .05, 1]]), .013, { bevel: .006 }), .013), M.gloss(0xfbf7ee, { rough: .5, coat: .3, coatRough: .45 }), { x: .008, y: cy + .009, z: -.012, receive: true });
    const yolk = put(G.ball(.036, .026, .036, 20), M.gloss(0xffa91f, { rough: .2, coat: 1, coatRough: .1 }), { x: .0, y: cy + .024, z: -.006 });
    const rnd = dice(23), green = put(fuse([[-.05, .03], [.06, -.05], [.045, .04], [-.045, -.055], [-.07, -.01], [.07, .005]].map(([x, z]) => [fleck(), { x, y: cy + .0225, z, ry: rnd() * 6, s: .8 }])), M.skin(0x3f9f3d));
    return group([plate(0xffc93c), bread, cheese, white, yolk, green]);
  },

  tomatoNoodles() {
    const bowl = put(vessel([[.08, 0], [.085, .012], [.125, .032], [.185, .085], [.215, .135], [.222, .16]], { out: 0x7fd9bd, inn: CREAM, floor: .1 }), glaze(), { receive: true });
    const R = .202, top = .126, rise = .006;
    const sauce = put(pool(R, top, rise), wet(0xe6481f), { receive: true });
    const strands = skein(.07, .05, .146, 8, { r: .0105, seed: 44, flat: .45, n: 44 });
    strands.push(...skein(.028, .02, .17, 3, { r: .0105, seed: 45, flat: .5, n: 28, wav: .004 }));
    const noodles = put(fuse(strands), V.skin(.5, .4), { receive: true });
    const chunk = new THREE.SphereGeometry(1, 12, 8).scale(.036, .022, .024);
    const tomato = put(bits(chunk, [[.15, .0, .3], [-.14, .06, 1.2], [-.1, -.13, 2.2], [.07, -.15, .9], [.02, .165, 2.8], [-.165, -.04, .2]].map(([x, z, ry]) => ({ x, y: top + .012, z, ry, rz: .2 }))), M.gloss(0xe6342a, { rough: .32, coat: .7, coatRough: .25 }));
    const eg = eggHalf(), spot = [{ x: -.03, y: .204, z: .04, ry: .6, rx: .4, rz: .12 }];
    const white = put(bits(eg.white, spot), M.gloss(0xfffdf8, { rough: .35, coat: .5, coatRough: .3 })), yolk = put(bits(eg.yolk, spot), M.gloss(0xffb01f, { rough: .25, coat: .8, coatRough: .2 }));
    /* soft scrambled curds here and there */
    const rnd = dice(51), lump = new THREE.SphereGeometry(1, 10, 6), curds = [];
    [[.105, .178, .075], [.085, .176, -.07], [-.1, .176, -.055], [.0, .182, -.115], [-.12, .168, .09]].forEach(([x, y, z]) => curds.push([lump, { x, y, z, sx: .03, sy: .016, sz: .022, ry: rnd() * 3 }], [lump, { x: x + .016, y: y + .004, z: z + .008, sx: .02, sy: .014, sz: .018, ry: rnd() * 3 }]));
    const ring = new THREE.TorusGeometry(.009, .004, 5, 8).rotateX(PI / 2);
    const green = put(fuse(scatter(10, .185, 7, (x, z, r) => [ring, { x, y: poolY(R, top, rise, r) + .003, z, ry: rnd() * 3 }]).filter((_, i) => i > 4)), M.skin(GREEN));
    return group([bowl, sauce, noodles, tomato, white, yolk, put(fuse(curds), M.skin(0xffdf55, { rough: .55, coat: .3 })), green]);
  },

  cornSoup() {
    const C = 0x9b84e8;
    const cup = put(vessel([[.08, 0], [.085, .012], [.12, .03], [.168, .075], [.186, .125], [.187, .156]], { out: C, inn: CREAM, floor: .1 }), glaze(), { receive: true });
    const handles = put(fuse([-1, 1].map(s => [new THREE.TorusGeometry(.042, .014, 8, 14, PI), { x: s * .183, y: .108, rz: -s * PI / 2 }])), M.gloss(C, { rough: .34, coat: .7, coatRough: .3 }));
    const R = .17, top = .126, rise = .006;
    const soup = put(pool(R, top, rise), wet(0xffe07a), { receive: true });
    const kern = new THREE.SphereGeometry(1, 8, 5).scale(.013, .009, .016), rnd = dice(61);
    const corn = put(fuse(scatter(18, .15, 3, (x, z, r) => [kern, { x, y: poolY(R, top, rise, r) + .003, z, ry: rnd() * 6 }])), M.skin(0xffb81c, { rough: .4, coat: .6 }));
    const wisp = (a, r, len) => { const pts = []; for (let i = 0; i <= 4; i++) { const t = a + (i / 4 - .5) * len, rr = r + .012 * Math.sin(i * 1.7 + a); pts.push([Math.cos(t) * rr, poolY(R, top, rise, rr) + .0015, Math.sin(t) * rr]); } return [sweep(pts, u => [.008 * Math.sin(PI * u) ** .6 + .0015, .0022], { n: 12, m: 6 })]; };
    const egg = put(fuse([wisp(.4, .08, 1.1), wisp(2.3, .11, .8), wisp(4.1, .07, 1.2), wisp(5.5, .125, .6), wisp(3.2, .035, 1.6)]), wet(0xfff8d8));
    const green = put(fuse(scatter(9, .14, 14, (x, z, r) => [fleck(), { x, y: poolY(R, top, rise, r) + .002, z, ry: rnd() * 6 }])), M.skin(GREEN));
    const spoon = put(fuse([[new THREE.SphereGeometry(1, 14, 8).scale(.036, .012, .027), { x: .07, y: .136, z: .06, ry: -.6 }],
      [sweep([[.085, .134, .07], [.13, .15, .1], [.185, .176, .137], [.235, .186, .17]], u => [.012 + .003 * u, .0055], { n: 10, m: 8 })]]), M.gloss(0xffffff, { rough: .3, coatRough: .2 }));
    return group([cup, handles, soup, corn, egg, green, spoon]);
  },

  fruitSalad() {
    /* a footed dessert cup, so that it is not one more bowl of soup */
    const CUP = [[.098, 0], [.105, .008], [.094, .018], [.05, .03], [.036, .05], [.044, .072], [.1, .094], [.165, .13], [.2, .168], [.207, .198]];
    const cup = put(vessel(CUP, { n: 20, th: .011, out: 0xff9dba, inn: CREAM, floor: .14 }), glaze(), { receive: true });
    const b = berryLo(), R = .15, H = .072, y0 = .19, bodies = [], seeds = [], rounds = [];
    const PEEL = 0xffd83a, FLESH = 0xfff1c2;
    const coin = fuse([[turn([[0, 0, FLESH], [.03, 0, FLESH], [.034, .0015, PEEL], [.038, .006, PEEL], [.038, .014, PEEL], [.034, .0185, PEEL], [.03, .02, FLESH], [0, .02, FLESH]], 14)],
      ...[0, 1, 2].map(i => [new THREE.SphereGeometry(1, 5, 3).scale(.0045, .0015, .0028), { x: Math.cos(i * TAU / 3) * .007, y: .0205, z: Math.sin(i * TAU / 3) * .007, ry: -i * TAU / 3, c: 0x9a6b2f }])]).translate(0, -.01, 0);
    const lie = (spin, more) => ({ rx: PI / 2, ry: spin, order: 'YXZ', s: .5, ...more });      // a strawberry laid on its side on the heap
    const whole = o => { bodies.push([b.body, o]); seeds.push([b.seeds, o]); };
    for (let i = 0; i < 6; i++) {
      const a = .52 + i * TAU / 6;
      if (i % 2) whole(domeAt(R, H, y0, .52, a, .026, lie(i * 1.9 + .4))); else rounds.push([coin, domeAt(R, H, y0, .5, a, .014, { rx: .2, ry: i, s: 1.15 })]);
    }
    for (let i = 0; i < 8; i++) {
      const a = .13 + i * TAU / 8;
      if (i % 2) whole(domeAt(R, H, y0, .85, a, .016, lie(i * 2.3))); else rounds.push([coin, domeAt(R, H, y0, .85, a, .012, { rx: -.15, ry: i * 2, s: 1.15 })]);
    }
    const slices = fuse(rounds), bed = new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, PI / 2).scale(R - .006, H - .004, R - .006).translate(0, y0 - .002, 0);
    /* honey poured over the middle: it runs out between the fruit (two streams go on over the rim), and one last strawberry sits in it */
    const top = topOf([fuse(bodies), slices, bed]), side = surfaceOf(curve2(CUP, 20));
    const w = ramp([[0, .014], [.5, .012], [.88, .0135], [1, .0075]]), h = ramp([[0, .006], [.85, .006], [.94, .0085], [1, .005]]);
    const stream = (a, over) => {
      const at = r => a + .14 * Math.sin(r * 60 + a * 3) * Math.min(1, (.2 - r) * 25), pts = [];      // it wanders a little on the way out
      for (let r = .04; r < (over ? .188 : .162); r += .006) pts.push([r, Math.max(top(Math.cos(at(r)) * r, Math.sin(at(r)) * r, y0) + .003, over && r > .15 ? .2 : 0)]);
      const path = pts.map((q, i) => [q[0], Math.max(q[1], (pts[Math.max(0, i - 1)][1] + q[1] + pts[Math.min(pts.length - 1, i + 1)][1]) / 3)]);
      if (over) path.push([.201, .2065], [.2115, .197], [side.r(.197 - over * .5) + .0045, .197 - over * .5], [side.r(.197 - over) + .0045, .197 - over]);
      return [sweep(path.map(([r, y]) => [Math.cos(at(r)) * r, y, Math.sin(at(r)) * r]), u => [w(u), h(u)], { n: 28, m: 6 })];
    };
    const gap = i => .52 + (i + .5) * TAU / 6;
    const honey = put(fuse([[poured(top, phi => .064 + .007 * Math.sin(3 * phi + 1), { rings: 5, seg: 24, lift: .006 })],
      stream(gap(0), .05), stream(gap(1), .028), stream(gap(2), 0), stream(gap(3), 0), stream(gap(4), 0), stream(gap(5), .012)]), HONEY(), { receive: true });
    whole({ x: .004, y: top(0, 0) + .036, z: .004, rx: PI - .25, rz: .22, s: .5 });
    const mint = put(fuse([[leafGeo(.062, .024, { blade: BROAD }), { rx: -.95, ry: .4, order: 'YXZ' }], [leafGeo(.05, .02, { blade: BROAD }), { rx: -1.05, ry: 2.7, order: 'YXZ' }]]), M.skin(GREEN), { x: .05, y: top(.05, -.03) + .003, z: -.03 });
    return group([cup, put(bed, M.skin(0xffe9b0, { rough: .7, coat: .1 })), put(fuse(bodies), V.skin(.36, .65), { receive: true }), put(fuse(seeds), SEED()), put(slices, V.skin(.5, .4), { receive: true }), honey, mint]);
  },

  mushroomRice() {
    const bowl = put(vessel([[.08, 0], [.085, .014], [.12, .032], [.18, .082], [.212, .13], [.22, .158]], { out: 0x9a5a34, inn: 0xfff2dc, band: [.128, .142, 0xf3d9a8], floor: .12 }), glaze(), { receive: true });
    const R = .188, H = .1, y0 = .148;
    const heap = put(riceHeap(R, H, { n: 150, seed: 33, grain: .0155 }), V.skin(.55, .25), { y: y0, receive: true });
    /* melted cheese: a blanket over the top that runs down the heap in tongues */
    const edge = phi => .5 + .17 * Math.sin(3 * phi + .5) + .1 * Math.sin(5 * phi + 2) + .05 * Math.sin(8 * phi + 1), N = 9;
    const melt = put(turn([...Array(N + 1)].map((_, j) => [0, j]), 36, { bump: (phi, j) => {
      const s = 1 - j / N, t = s * edge(phi) * PI / 2, d = s > .86 ? lerp(.014, -.003, (s - .86) / .14) : .014;
      return [(R + d) * Math.sin(t), y0 + (H + d) * Math.cos(t)];
    } }), M.gloss(0xffc02e, { rough: .4, coat: .5, coatRough: .32 }), { receive: true });
    const cut = shroomSlice();
    const tops = [[.5, 1.25, .35], [.56, 2.2, -.4], [.52, .35, -.3], [.6, 3.3, .5], [.6, 5.6, -.5]].map(([t, a, rz]) => [cut, leanOn(R, H, y0, t, a, .022, { rz, s: 1.35 })]);
    tops.push([cut, leanOn(R, H, y0, .14, 4.3, .022, { rz: .25, s: 1.3 })]);
    const green = [];
    for (let i = 0; i < 12; i++) green.push([fleck(), domeAt(R, H, y0, .25 + .7 * ((i * .618) % 1), i * 2.4 + .5, .016, { ry: i * 1.3 })]);
    return group([bowl, heap, melt, put(fuse(tops), V.skin(.45, .4), { receive: true }), put(fuse(green), M.skin(0x3f9f3d))]);
  },
};

/* ---------- the public list ---------- */
export const FOOD_IDS = ['carrot', 'tomato', 'banana', 'strawberry', 'milk', 'bread', 'cheese', 'rice', 'egg', 'corn', 'noodles', 'fish', 'mushroom', 'honey',
  'salt', 'herb', 'lemon', 'ice', 'cherry', 'sock', 'duck'];
export const DISH_IDS = ['soup', 'smoothie', 'pizza', 'rice', 'noodles', 'pancakes', 'stew', 'toast', 'tomatoNoodles', 'cornSoup', 'fruitSalad', 'mushroomRice'];

/* each model is built once; after that a build is a cheap copy that shares the geometry and the materials */
const made = new Map();
function build(kind, table, id) {
  const key = kind + ':' + id;
  let proto = made.get(key);
  if (!proto) {
    try {
      if (!Object.prototype.hasOwnProperty.call(table, id)) throw new Error('no such ' + kind);
      proto = table[id]();
    } catch (err) {
      console.error(`foods: could not build ${kind} "${id}":`, err);
      proto = group([put(G.ball(.1, .1, .1, 16), M.matte(0xbfc6cc), { y: .1 })]);
    }
    proto.name = kind + '-' + id;
    made.set(key, proto);
  }
  return proto.clone(true);
}
export function buildFood(id) { return build('food', FOOD, id); }
export function buildDish(id) { return build('dish', DISH, id); }
