/* Starlight Kitchen: presents. Twelve small toys the child wins and lines up on the kitchen windowsill.
   Each one is modelled in code from simple solids, stands on y = 0 with its best side toward +z, fits a footprint of
   about 0.3 and is between 0.18 and 0.42 tall (the balloon reaches higher). A toy that moves carries
   userData.update(dt, t); call it every frame with the game clock. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, G, mesh, group } from './mats.js';

export const DECOR_IDS = ['duck', 'cactus', 'rocket', 'snowglobe', 'teapot', 'fishbowl', 'cupcake', 'rainbow', 'car', 'starlamp', 'dino', 'balloon'];

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const WHITE = 0xf3efe6;                                   // the kit's off-white: pure white burns out under the key light
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const own = new Map();                                    // geometry and materials that every copy of a toy can share
const once = (key, make) => { let v = own.get(key); if (!v) own.set(key, v = make()); return v; };

/* ---------- shapes the kit does not have ---------- */

/* A ball pushed into another shape: warp() moves each point of a unit sphere to where it belongs.
   The result is one smooth skin with no seam down the back. */
function blob(warp, seg = 28, rows = Math.round(seg * .7)) {
  let g = new THREE.SphereGeometry(1, seg, rows);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { warp(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
/* where a direction from the middle of such a blob lands on its skin, and which way the skin faces there */
function skinOf(warp) {
  return (x, y, z, lift = 0) => {
    const d = V(x, y, z).normalize(), u = V(0, 1, 0).cross(d);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    const w = d.clone().cross(u), e = 2e-3;
    const p = warp(d.clone()), pu = warp(d.clone().addScaledVector(u, e).normalize()), pw = warp(d.clone().addScaledVector(w, e).normalize());
    const n = pu.sub(p).cross(pw.sub(p)).normalize();
    if (n.dot(d) < 0) n.negate();
    return [p.addScaledVector(n, lift), n];
  };
}
/* the same for a plain ellipsoid: latitude up from the equator, longitude round from the front */
function onBall(c, r, lat, lon, lift = 0) {
  const d = V(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
  const p = V(d.x * r[0], d.y * r[1], d.z * r[2]), n = V(p.x / (r[0] * r[0]), p.y / (r[1] * r[1]), p.z / (r[2] * r[2])).normalize();
  return [p.addScaledVector(n, lift).add(V(c[0], c[1], c[2])), n];
}
/* stand something on a surface: its own +z points along the normal */
function put(o, [p, n]) { o.position.copy(p); o.quaternion.setFromUnitVectors(FRONT, n); return o; }
/* turn something so that its x, y and z axes point along three given directions */
function face(o, x, y, z) { o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); return o; }

/* a round patch of colour lying on a blob's skin like a painted dot: dir is where its middle is, radius is in world units */
function sticker(warp, dir, radius, { lift = .0012, seg = 14, rings = 2 } = {}) {
  const d0 = V(dir[0], dir[1], dir[2]).normalize(), u = V(0, 1, 0).cross(d0);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const w = d0.clone().cross(u), e = 2e-3, at = skinOf(warp), p0 = warp(d0.clone());
  const su = radius * e / warp(d0.clone().addScaledVector(u, e).normalize()).distanceTo(p0), sw = radius * e / warp(d0.clone().addScaledVector(w, e).normalize()).distanceTo(p0);
  const pos = [], nor = [], idx = [];
  const add = (rho, phi) => {
    const d = d0.clone().addScaledVector(u, Math.cos(phi) * rho * su).addScaledVector(w, Math.sin(phi) * rho * sw), [p, n] = at(d.x, d.y, d.z, lift);
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
  };
  add(0, 0);
  for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) add(j / rings, i / seg * TAU);
  for (let i = 0; i < seg; i++) idx.push(0, 1 + i, 1 + (i + 1) % seg);
  for (let j = 1; j < rings; j++) for (let i = 0; i < seg; i++) { const a = 1 + (j - 1) * seg + i, b = 1 + (j - 1) * seg + (i + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

/* a smooth curve through profile points [[radius, height], ...], sampled n times; stop < 1 ends it early */
function curvy(pts, n = 16, stop = 1) {
  const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n * stop); return [Math.max(0, p.x), p.y]; });
}
/* a lathe profile whose marked corners [radius, height, cut] are rounded off, as turned wood and moulded plastic are */
function turned(pts, seg = 28, n = 3) {
  const out = [];
  pts.forEach(([x, y, cut = 0], i) => {
    if (!cut || i === 0 || i === pts.length - 1) { out.push([x, y]); return; }
    const a = pts[i - 1], b = pts[i + 1];
    let ax = a[0] - x, ay = a[1] - y, bx = b[0] - x, by = b[1] - y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by), d = Math.min(cut, la * .5, lb * .5);
    ax = x + ax / la * d; ay = y + ay / la * d; bx = x + bx / lb * d; by = y + by / lb * d;
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]); }
  });
  return G.lathe(out, seg);
}
/* a round tube along a curve; the radius may change along it (a function of 0..1); both ends are closed with domes */
function tube(curve, radius, seg = 16, sides = 10) {
  const rad = typeof radius === 'function' ? radius : () => radius;
  const F = curve.computeFrenetFrames(seg, false), rings = [], CAP = 3;
  const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1), r0 = rad(0), r1 = rad(1);
  for (let k = CAP; k >= 1; k--) { const a = k / (CAP + .4) * HALF; rings.push([p0.clone().addScaledVector(F.tangents[0], -Math.sin(a) * r0), Math.cos(a) * r0, 0]); }
  for (let i = 0; i <= seg; i++) rings.push([curve.getPointAt(i / seg), rad(i / seg), i]);
  for (let k = 1; k <= CAP; k++) { const a = k / (CAP + .4) * HALF; rings.push([p1.clone().addScaledVector(F.tangents[seg], Math.sin(a) * r1), Math.cos(a) * r1, seg]); }
  const pos = [], idx = [], N = rings.length;
  for (const [c, r, f] of rings) {
    const n = F.normals[f], b = F.binormals[f];
    for (let j = 0; j < sides; j++) {
      const a = j / sides * TAU, cs = Math.cos(a) * r, sn = Math.sin(a) * r;
      pos.push(c.x + n.x * cs + b.x * sn, c.y + n.y * cs + b.y * sn, c.z + n.z * cs + b.z * sn);
    }
  }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, b, c, b, d, c);
  }
  const e0 = p0.clone().addScaledVector(F.tangents[0], -r0), e1 = p1.clone().addScaledVector(F.tangents[seg], r1), first = N * sides;
  pos.push(e0.x, e0.y, e0.z, e1.x, e1.y, e1.z);
  for (let j = 0; j < sides; j++) { idx.push(first, (j + 1) % sides, j); idx.push(first + 1, (N - 1) * sides + j, (N - 1) * sides + (j + 1) % sides); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/* a flat outline through corner points [x, y, cut]: each marked corner is rounded off over that distance */
function outline(pts) {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach(([x, y, cut = 0], i) => {
    if (!cut) { if (i) s.lineTo(x, y); else s.moveTo(x, y); return; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let ax = a[0] - x, ay = a[1] - y, bx = b[0] - x, by = b[1] - y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by), d = Math.min(cut, la * .5, lb * .5);
    ax = x + ax / la * d; ay = y + ay / la * d; bx = x + bx / lb * d; by = y + by / lb * d;
    if (i) s.lineTo(ax, ay); else s.moveTo(ax, ay);
    s.quadraticCurveTo(x, y, bx, by);
  });
  s.closePath();
  return s;
}
/* a five-pointed star outline, one point up, with soft points and soft dips */
function starShape(R, r, tip, dip) {
  return outline(Array.from({ length: 10 }, (_, i) => { const a = HALF + i * Math.PI / 5, d = i % 2 ? r : R; return [Math.cos(a) * d, Math.sin(a) * d, i % 2 ? dip : tip]; }));
}
/* give a flat outline thickness and soft, rounded edges. depth is the whole thickness, centred on z = 0.
   grow: the rounding swells outward from the outline (a cushion); otherwise it is cut into it and the outline keeps its size. */
function puff(shape, depth, bevel, { steps = 3, curve = 6, thick = bevel, grow = false, crease = .9 } = {}) {
  const flat = Math.max(1e-4, depth - thick * 2);
  let g = new THREE.ExtrudeGeometry(shape, { depth: flat, bevelEnabled: true, bevelThickness: thick, bevelSize: bevel, bevelOffset: grow ? 0 : -bevel, bevelSegments: steps, curveSegments: curve });
  g.translate(0, 0, -flat / 2);
  g.deleteAttribute('uv');
  g.scale(100, 100, 100);                                 // toCreasedNormals matches corners on a 0.01 grid, far too coarse at toy size
  g = toCreasedNormals(g, crease);
  g.scale(.01, .01, .01);
  return g;
}
/* a thin round dot to stick on a surface (its flat side is z) */
const lens = (r, h, seg = 10) => once(`lens:${r}:${h}:${seg}`, () => new THREE.SphereGeometry(1, seg, 4).scale(r, r, h));
/* a short rounded stick along y, with far fewer triangles than the kit's capsule */
const pill = (r, len, seg = 8) => once(`pill:${r}:${len}:${seg}`, () => new THREE.CapsuleGeometry(r, len, 3, seg));
/* a glossy bead eye with white glints, looking along +z; white: the radius of an eye-white behind it */
function eye(r, { white = 0, seg = 14, glints = 1 } = {}) {
  const e = group([
    mesh(G.ball(r, r * 1.08, r * .62, seg), M.eye(), { shadow: false }),
    mesh(G.ball(r * .3, r * .3, r * .16, 8), M.glow(0xffffff, 1.05), { x: -r * .3, y: r * .4, z: r * .5, shadow: false }),
  ]);
  if (glints > 1) e.add(mesh(G.ball(r * .15, r * .15, r * .1, 6), M.glow(0xffffff, .9), { x: r * .32, y: -r * .3, z: r * .54, shadow: false }));
  if (white) e.add(mesh(lens(white, white * .42, 14), M.gloss(WHITE, { rough: .3 }), { z: -r * .3, shadow: false }));
  return e;
}
/* The kit's glass, plus a pale edge where the surface curves away from the eye: that edge is what makes a clear
   ball read as glass against the night window. One material for every glass toy. */
const glass = () => once('glass', () => {
  const m = M.glass(0xffffff, .1).clone();
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float decorRim = pow( 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 2.2 );
      outgoingLight = mix( outgoingLight, vec3( 0.78, 0.89, 1.0 ), decorRim * 0.6 );
      diffuseColor.a = mix( diffuseColor.a, 0.75, decorRim );
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'decor-glass';
  return m;
});
/* see-through layers of one toy share one origin, so they are always drawn in the order they were made */
function layer(geo, mat) { const m = mesh(geo, mat, { shadow: false }); m.userData.keep = true; return m; }
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- putting a toy together ---------- */

/* Fuse everything that never moves into one mesh per material, so a sill full of toys costs a handful of draw calls.
   Groups marked live (the animated ones) and meshes marked keep stay as they are. */
function bake(root) {
  const buckets = new Map(), kept = [];
  const walk = (o, m) => {
    for (const c of o.children) {
      if (c.userData.live || c.userData.keep) { kept.push([c, m]); continue; }
      c.updateMatrix();
      const cm = new THREE.Matrix4().multiplyMatrices(m, c.matrix);
      if (!c.isMesh) { walk(c, cm); continue; }
      const key = `${c.material.uuid}|${c.castShadow}|${c.receiveShadow}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, b = { mat: c.material, cast: c.castShadow, receive: c.receiveShadow, geos: [] });
      b.geos.push(fused(c.geometry, cm, c.material.vertexColors ? c.userData.tint || PLAIN : null));
    }
  };
  walk(root, new THREE.Matrix4());
  root.clear();
  for (const b of buckets.values()) {
    const m = new THREE.Mesh(b.geos.length > 1 ? mergeGeometries(b.geos) : b.geos[0], b.mat);
    m.castShadow = b.cast; m.receiveShadow = b.receive;
    root.add(m);
  }
  const I = new THREE.Matrix4();
  for (const [c, m] of kept) {
    if (m.equals(I)) root.add(c);
    else { const h = new THREE.Group(); m.decompose(h.position, h.quaternion, h.scale); h.add(c); root.add(h); }
    if (c.userData.live) bake(c);
  }
  return root;
}
/* a copy of a geometry moved to its place in the toy, reduced to what every part has: positions, normals, an index */
function fused(geo, matrix, tint) {
  const g = new THREE.BufferGeometry(), n = geo.attributes.position.count;
  g.setAttribute('position', geo.attributes.position.clone());
  g.setAttribute('normal', geo.attributes.normal.clone());
  if (tint) { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([tint.r, tint.g, tint.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i);
  if (matrix.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(idx);
  return g.applyMatrix4(matrix);
}
/* turn: which way the toy faces on the sill; s: overall size */
function toy(parts, { turn = 0, s = 1, update } = {}) {
  const root = group([group(parts, { ry: turn, s })]);
  bake(root);
  if (update) { root.userData.update = update; update(0, 0); }
  return root;
}
const live = g => { g.userData.live = true; return g; };
/* Parts that differ only in colour (the arches of the rainbow, sprinkles, pebbles) share one material; each part
   carries its own colour and the baker writes it into the vertices, so they all go to the screen in one draw call. */
const PLAIN = new THREE.Color(1, 1, 1);
const painted = (key, base) => once('painted:' + key, () => { const m = base().clone(); m.vertexColors = true; return m; });
function tinted(geo, mat, color, opts) { const m = mesh(geo, mat, opts); m.userData.tint = new THREE.Color(color); return m; }

/* ---------- 1. rubber duck ---------- */
function duck() {
  const yellow = M.gloss(0xffd622, { rough: .3 }), orange = M.gloss(0xff7a14, { rough: .34 });
  const body = v => {
    const back = smooth(.3, 1, -v.z);                     // 0 over the chest, 1 at the tip of the tail
    v.set(v.x * .098 * (1 - back * .5), v.y * .09 * (1 - back * .48) + back * back * .072, v.z * .11 - back * back * .004);
    v.y = Math.max(v.y, -.066) + .066;                    // a flat bottom to sit on
    return v;
  };
  const HC = [0, .203, .046], HR = [.071, .068, .071];
  const bob = live(group([
    mesh(blob(body, 28), yellow, { receive: true }),
    mesh(G.ball(HR[0], HR[1], HR[2], 24), yellow, { y: HC[1], z: HC[2], receive: true }),
    mesh(G.ball(.038, .014, .038, 14), orange, { y: HC[1] - .012, z: HC[2] + HR[2] - .003, rx: -.16 }),
    mesh(G.ball(.028, .0105, .027, 12), orange, { y: HC[1] - .028, z: HC[2] + HR[2] - .012, rx: .26 }),
  ]));
  for (const s of [-1, 1]) {
    bob.add(put(eye(.0155, { seg: 12 }), onBall(HC, HR, .3, s * .7, -.003)));
    bob.add(mesh(G.ball(.016, .036, .058, 12), yellow, { x: s * .088, y: .094, z: -.012, rx: .4, rz: -s * .12, receive: true }));
  }
  return toy([bob], {
    turn: .93, s: .9,
    update: (dt, t) => {                                  // rocks from side to side and squashes a little, as soft rubber does
      const a = Math.sin(t * 1.9) * .04, b = Math.sin(t * 1.3 + 1) * .02, k = Math.cos(t * 3.8) * .016;
      bob.rotation.set(b, 0, a);
      bob.scale.set(1 + k, 1 - k * 1.5, 1 + k);
      bob.position.y = Math.abs(a) * .068 + Math.abs(b) * .076;   // the edge it tips over stays on the ground
    },
  });
}

/* ---------- 2. cactus in a pot ---------- */
function cactus() {
  const terra = M.gloss(0xd9703c, { rough: .6, coat: .25, coatRough: .4 }), green = M.skin(0x49ad58, { rough: .5 });
  const pink = M.skin(0xff6aa9, { rough: .45 }), spine = M.matte(WHITE, .6);
  const RIBS = 8, CY = .2;
  const ball = v => {
    const side = Math.sqrt(Math.max(0, 1 - v.y * v.y));   // ribs are deepest round the middle and close up at the poles
    const k = 1 + .095 * Math.cos(Math.atan2(v.z, v.x) * RIBS) * Math.pow(side, .7);
    return v.set(v.x * .088 * k, v.y * .098 + CY, v.z * .088 * k);
  };
  const at = skinOf(ball), dot = once('spine', () => new THREE.SphereGeometry(.0095, 8, 5));
  const parts = [
    mesh(turned([[0, 0], [.066, 0, .008], [.088, .096, .003], [.104, .096, .005], [.107, .128, .007], [.09, .128, .004], [.088, .114]], 24, 2), terra, { receive: true }),
    mesh(G.disc(.089, 20), M.matte(0x5b3a24, .9), { y: .116, rx: -HALF, shadow: false }),
    mesh(blob(ball, 40, 16), green, { receive: true }),
  ];
  for (let i = 0; i < RIBS; i++) {
    const a = i / RIBS * TAU;
    for (const lat of i % 2 ? [-.15, .38, .82] : [.1, .6]) parts.push(put(mesh(dot, spine, { shadow: false }), at(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat), .003)));
  }
  const top = CY + .098;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; parts.push(mesh(G.ball(.03, .0085, .018, 8), pink, { x: Math.cos(a) * .031, y: top + .009, z: Math.sin(a) * .031, ry: -a, rz: .42 })); }
  parts.push(mesh(G.ball(.016, .0125, .016, 10), M.gloss(0xffd23f, { rough: .4 }), { y: top + .012 }));
  return toy(parts, { turn: .2 });
}

/* ---------- 3. rocket ---------- */
function rocket() {
  const white = M.gloss(WHITE, { rough: .3 }), red = M.gloss(0xe8423a, { rough: .3 }), gold = M.gloss(0xffc93c, { rough: .3 });
  const side = [[.044, .063], [.058, .085], [.07, .13], [.076, .18], [.076, .215], [.071, .25], [.062, .285]];
  const band = curvy(side.slice(0, 4), 36).filter(p => p[1] > .097 && p[1] < .126).map(p => [p[0] + .0012, p[1]]);
  const fin = new THREE.Shape();
  fin.moveTo(.04, .215); fin.quadraticCurveTo(.108, .2, .13, .1); fin.lineTo(.141, .02); fin.quadraticCurveTo(.143, 0, .127, 0);
  fin.lineTo(.113, 0); fin.quadraticCurveTo(.1, 0, .099, .014); fin.quadraticCurveTo(.094, .078, .04, .1); fin.closePath();
  const finGeo = puff(fin, .028, .008, { steps: 2, curve: 5 });
  const parts = [
    mesh(G.lathe([[0, .06], [.038, .06], ...curvy(side, 12)], 28), white, { receive: true }),
    mesh(G.lathe([[.052, .281], ...curvy([[.0645, .281], [.0645, .29], [.057, .315], [.044, .345], [.029, .372], [.013, .392], [0, .398], [-.013, .392]], 11, 6 / 7)], 28), red),
    mesh(G.lathe(band, 28), red, {}),
    mesh(G.lathe([[0, .028], [.036, .028], [.041, .033], [.03, .066]], 20), M.gloss(0x4a4e5c, { rough: .4 }), {}),
    mesh(G.torus(.03, .0085, 20, 6), gold, { y: .2, z: .0715 }),
    mesh(G.ball(.026, .026, .01, 12), M.gloss(0x6cc6f4, { rough: .12 }), { y: .2, z: .0725, shadow: false }),
  ];
  for (const a of [Math.PI, Math.PI / 3, -Math.PI / 3]) parts.push(mesh(finGeo, red, { ry: a - HALF }));
  return toy(parts);
}

/* ---------- 4. snow globe ---------- */
function snowglobe() {
  const wood = M.gloss(0xb8743a, { rough: .5, coat: .7, coatRough: .25 }), snow = M.matte(0xf4f2ec, .9), leaf = M.matte(0x23a04e, .7);
  const C = .157, R = .108, RI = .103, FLOOR = .124, TOP = C + RI - .014;
  const inner = y => Math.sqrt(Math.max(0, RI * RI - (y - C) * (y - C)));
  const N = 14, flakes = new THREE.InstancedMesh(G.ball(.0068, .0068, .0068, 6), M.glow(WHITE, 1), N);   // unlit, so every speck stays white
  flakes.castShadow = false; flakes.userData.keep = true;
  flakes.boundingSphere = new THREE.Sphere(V(0, C, 0), R);
  const seeds = Array.from({ length: N }, (_, i) => ({ a: i * 2.4, f: .5 + .45 * ((i * .618) % 1), v: .011 + .008 * ((i * .37) % 1), p: (i * .283) % 1, w: .4 + ((i * .71) % 1) * .5 }));
  const m4 = new THREE.Matrix4();
  const fall = t => {                                     // each speck drifts down, sinks into the drift and starts again at the top
    for (let i = 0; i < N; i++) {
      const s = seeds[i], k = (t * s.v / (TOP - FLOOR) + s.p) % 1, y = lerp(TOP, FLOOR, k);
      const r = inner(y) * .9 * s.f, a = s.a + Math.sin(t * s.w + i) * .5 + t * .06, size = smooth(0, .08, k);
      flakes.setMatrixAt(i, m4.makeScale(size, size, size).setPosition(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    flakes.instanceMatrix.needsUpdate = true;
  };
  return toy([
    mesh(turned([[0, 0], [.106, 0, .008], [.112, .03, .012], [.09, .046, .008], [.086, .072, .006], [.07, .078]], 28, 2), wood, { receive: true }),
    mesh(G.torus(.0885, .0055, 24, 6), M.metal(0xe0b050, .32), { y: .058, rx: HALF, shadow: false }),
    mesh(G.lathe([[0, .074], [inner(.078), .078], [inner(.092), .092], [inner(.106), .106], [inner(.118), .118], [.08, .124], [.05, .13], [.02, .134], [0, .135]], 24), snow, { receive: true }),
    mesh(G.cyl(.012, .014, .03, 10), wood, { y: .143, receive: true }),
    mesh(G.cone(.054, .06, 20), leaf, { y: .172 }), mesh(G.cone(.043, .054, 20), leaf, { y: .2 }), mesh(G.cone(.031, .046, 20), leaf, { y: .225 }),
    mesh(G.ball(.0085, .0085, .0085, 10), M.glow(0xffd76a, 1.7), { y: .25, shadow: false }),
    flakes,
    layer(new THREE.SphereGeometry(R, 28, 14, 0, TAU, 0, 2.5).translate(0, C, 0), glass()),
  ], { update: (dt, t) => fall(t) });
}

/* ---------- 5. teapot ---------- */
function teapot() {
  const lilac = M.gloss(0xbb9bff, { rough: .25 }), cream = M.gloss(WHITE, { rough: .3 }), pink = M.gloss(0xff8fb1, { rough: .3 });
  const C = [0, .09, 0], R = [.094, .082, .094], pot = v => v.set(v.x * R[0], v.y * R[1] + C[1], v.z * R[2]);
  const spout = new THREE.CatmullRomCurve3([V(.062, .068, 0), V(.108, .07, 0), V(.137, .1, 0), V(.153, .146, 0)]);
  const parts = [
    mesh(G.ball(R[0], R[1], R[2], 28), lilac, { y: C[1], receive: true }),
    mesh(turned([[0, 0], [.058, 0, .005], [.062, .014, .005], [.05, .022]], 20, 2), lilac, { receive: true }),
    mesh(G.lathe([[.04, .156], [.0545, .156], [.056, .161], [.047, .171], [.03, .179], [.012, .1835], [0, .184]], 20), lilac, { receive: true }),
    mesh(G.torus(.0535, .0042, 20, 6), cream, { y: .158, rx: HALF, shadow: false }),
    mesh(G.ball(.0175, .0175, .0175, 12), pink, { y: .198 }),
    mesh(tube(spout, u => lerp(.03, .0125, Math.pow(u, .8)), 12, 12), lilac, { receive: true }),
    put(mesh(lens(.0085, .003), M.gloss(0x7257b8, { rough: .4 }), { shadow: false }), [spout.getPointAt(1).addScaledVector(spout.getTangentAt(1), .0108), spout.getTangentAt(1)]),
    mesh(G.torus(.044, .0125, 16, 8, Math.PI * 1.16), lilac, { x: -.086, y: .094, rz: Math.PI * .42, receive: true }),
  ];
  for (const turn of [0, Math.PI]) for (const [lat, lons] of [[.52, [0, .85, -.85]], [0, [.42, -.42]], [-.5, [0, .85, -.85]]]) {
    for (const lon of lons) parts.push(mesh(sticker(pot, [Math.cos(lat) * Math.sin(lon + turn), Math.sin(lat), Math.cos(lat) * Math.cos(lon + turn)], .0165, { seg: 16 }), cream, { shadow: false }));
  }
  return toy(parts, { turn: .22 });
}

/* ---------- 6. fish bowl ---------- */
function fishbowl() {
  const C = .112, R = .125, RW = .119, LEVEL = .168, TOP = .2095;
  const arc = (rad, y0, y1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(Math.asin((y0 - C) / rad), Math.asin((y1 - C) / rad), i / n); return [Math.cos(a) * rad, C + Math.sin(a) * rad]; });
  /* the water is the far inside wall of the bowl, painted blue: whatever swims in front of it keeps its own colour */
  const water = once('water', () => new THREE.MeshStandardMaterial({ color: 0x2f9af0, emissive: 0x1b78d8, emissiveIntensity: .35, roughness: .8, envMapIntensity: .3, side: THREE.BackSide }));
  const surface = once('surface', () => new THREE.MeshPhysicalMaterial({ color: 0xa6e1ff, roughness: .1, transparent: true, opacity: .55, depthWrite: false, clearcoat: 1, envMapIntensity: 1.4 }));
  const orange = M.gloss(0xff8a1f, { rough: .3 }), finM = M.gloss(0xffa53a, { rough: .35 }), leaf = M.gloss(0x3fbf5a, { rough: .4 });

  const body = v => { const back = smooth(-.2, 1, -v.z); return v.set(v.x * .024 * (1 - back * .55), v.y * .034 * (1 - back * .5), v.z * .046); };
  const at = skinOf(body);
  const tail = live(group([
    mesh(G.ball(.005, .014, .032, 8), finM, { y: .013, z: -.02, rx: .6, shadow: false }),
    mesh(G.ball(.005, .014, .032, 8), finM, { y: -.013, z: -.02, rx: -.6, shadow: false }),
  ], { z: -.04 }));
  const fish = live(group([
    mesh(blob(body, 16), orange, {}),
    mesh(G.ball(.004, .017, .025, 8), finM, { y: .03, z: -.006, rx: .35, shadow: false }),
    tail,
  ]));
  for (const s of [-1, 1]) {
    fish.add(put(eye(.0072, { white: .0108, seg: 10 }), at(s * .8, .3, .62, .0008)));
    fish.add(mesh(G.ball(.014, .0045, .01, 8), finM, { x: s * .022, y: -.014, z: .008, rz: s * .6, ry: -s * .4, shadow: false }));
  }
  const weed = live(group([], { y: .027 }));
  for (const [h, tilt, turn, w] of [[.1, .06, 0, .012], [.074, -.3, 1.2, .011], [.062, .32, 2.6, .01]]) weed.add(group([mesh(G.ball(w, h / 2, w * .5, 8), leaf, { y: h / 2, shadow: false })], { rz: tilt, ry: turn }));

  const parts = [
    mesh(G.lathe([[0, .006], ...arc(RW, .006, LEVEL, 9)], 24), water, {}),
    mesh(G.lathe([[0, .006], [.05, .006], [.071, .02], [.06, .027], [.032, .031], [0, .032]], 20), M.matte(0xf0d49a, .85), { shadow: false }),
    weed, fish,
    layer(G.disc(Math.sqrt(RW * RW - (LEVEL - C) * (LEVEL - C)), 28).clone().rotateX(-HALF).translate(0, LEVEL, 0), surface),
    layer(G.lathe([[0, 0], ...arc(R, 0, TOP, 13)], 28), glass()),
    layer(new THREE.TorusGeometry(.0785, .0075, 6, 28).rotateX(HALF).translate(0, TOP + .002, 0), M.glass(0xeaf6ff, .5)),
  ];
  const stones = [[.04, .033, .03, .017, 0xf3efe6], [-.042, .033, .024, .016, 0xffb38a], [0, .035, .05, .015, 0xc8b6ff], [-.016, .034, -.044, .017, 0xffb38a], [.05, .03, -.02, .015, 0xc8b6ff]];
  const pebble = painted('pebble', () => M.gloss(0xffffff, { rough: .5, coat: .4 }));
  for (const [x, y, z, r, c] of stones) parts.push(tinted(G.ball(r, r * .62, r * .85, 8), pebble, c, { x, y, z, ry: x * 40, shadow: false }));
  return toy(parts, {
    update: (dt, t) => {                                  // round and round the weed, tail going
      const th = t * .55 + HALF;
      fish.position.set(Math.cos(th) * .052, .1 + Math.sin(t * .8) * .008, Math.sin(th) * .046);
      fish.rotation.y = -th + Math.sin(t * 5) * .1;
      tail.rotation.y = Math.sin(t * 5 - .8) * .55;
      weed.rotation.z = Math.sin(t * 1.1) * .07;
    },
  });
}

/* ---------- 7. cupcake ---------- */
function cupcake() {
  const icing = M.gloss(0xff8fb8, { rough: .42, coat: .5, coatRough: .3 }), paper = M.matte(0x4fb3f7, .65);
  const cup = once('cup', () => {                         // a pleated paper case
    const n = 36, pos = [], idx = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = i / n * TAU, r = (k ? .1 : .068) * (i % 2 ? .955 : 1.045); pos.push(Math.cos(a) * r, k * .105, Math.sin(a) * r); }
    for (let i = 0; i < n; i++) { const a = i, b = (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d, n * 2, a, b); }
    pos.push(0, 0, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    return flat;
  });
  const pts = [], TURNS = 2.75;
  for (let i = 0; i <= 44; i++) { const s = i / 44, a = -HALF + s * TURNS * TAU, r = lerp(.066, .005, s); pts.push(V(Math.cos(a) * r, .137 + s * .098, Math.sin(a) * r)); }
  const swirl = new THREE.CatmullRomCurve3(pts), fat = u => lerp(.031, .0115, Math.pow(u, 1.15));
  const parts = [
    mesh(cup, paper, { receive: true }),
    mesh(G.lathe([[0, .09], [.092, .09], [.108, .106], [.106, .12], [.09, .134], [.05, .142], [0, .144]], 28), M.crumb(0xd89a55), { receive: true }),
    mesh(G.cone(.062, .115, 16), icing, { y: .19, receive: true }),
    mesh(tube(swirl, fat, 66, 10), icing, { receive: true }),
    mesh(G.ball(.026, .025, .026, 16), M.gloss(0xe0262e, { rough: .15 }), { y: .264 }),
    mesh(G.torus(.018, .003, 10, 5, 1.5), M.matte(0x4c7a2b, .6), { x: -.018, y: .283, rz: .1, shadow: false }),
  ];
  const rnd = seeded(7), cap = pill(.0055, .013, 6), sugar = painted('sugar', () => M.gloss(0xffffff, { rough: .35 }));
  const cols = [0xffe066, 0x7fd8ff, 0xf3efe6, 0x8fe388, 0xb79bff];
  for (let i = 0; i < 14; i++) {
    const u = .04 + i / 14 * .8, p = swirl.getPointAt(u), out = V(p.x, 0, p.z).normalize(), lift = .35 + rnd() * .8, spin = rnd() * Math.PI;
    const n = out.clone().multiplyScalar(Math.cos(lift)).addScaledVector(UP, Math.sin(lift)), round = V(-out.z, 0, out.x);
    const along = round.clone().multiplyScalar(Math.cos(spin)).addScaledVector(n.clone().cross(round), Math.sin(spin));
    const m = tinted(cap, sugar, cols[i % cols.length], { shadow: false });
    m.position.copy(p).addScaledVector(n, fat(u) + .0015);
    parts.push(face(m, along.clone().cross(n), along, n));
  }
  return toy(parts);
}

/* ---------- 8. stacking rainbow ---------- */
function rainbow() {
  const COLS = [0xe5403c, 0xf78a2c, 0xf8cf3e, 0x58bf5f, 0x3d9fe8, 0x9670dd], R0 = .15, TH = .0215, STEP = .024, LEG = .03;
  const wood = painted('wood', () => M.matte(0xffffff, .7));
  return toy(COLS.map((c, i) => {
    const ro = R0 - i * STEP, ri = ro - TH, s = new THREE.Shape();
    s.moveTo(-ro, 0); s.lineTo(-ro, LEG); s.absarc(0, LEG, ro, Math.PI, 0, true); s.lineTo(ro, 0);
    s.lineTo(ri, 0); s.lineTo(ri, LEG); s.absarc(0, LEG, ri, 0, Math.PI, false); s.lineTo(-ri, 0); s.closePath();
    return tinted(puff(s, .08, .004, { steps: 2, curve: Math.round(5 + 7 * ro / R0) }), wood, c, { receive: true });
  }), { turn: -.35 });
}

/* ---------- 9. toy car ---------- */
function car() {
  const red = M.gloss(0xe5332f, { rough: .28 }), white = M.gloss(WHITE, { rough: .3 }), tyre = M.matte(0x2e2d38, .7);
  const wheel = turned([[0, -.022], [.047, -.022, .012], [.047, .022, .012], [0, .022]], 20, 2);
  const parts = [
    mesh(new RoundedBoxGeometry(.27, .088, .15, 4, .038), red, { y: .076, receive: true }),
    mesh(puff(outline([[-.092, .1], [.064, .1], [.03, .186, .02], [-.066, .186, .02]]), .12, .012, { steps: 2 }), M.gloss(0x8ad2ff, { rough: .15 }), {}),
    mesh(new RoundedBoxGeometry(.114, .03, .127, 2, .014), red, { x: -.018, y: .192, receive: true }),
    mesh(G.box(.014, .08, .1245), red, { x: -.018, y: .14, receive: true }),
  ];
  for (const x of [-.083, .083]) for (const s of [-1, 1]) {
    parts.push(mesh(wheel, tyre, { x, y: .047, z: s * .07, rx: HALF }));
    parts.push(mesh(lens(.026, .009, 14), white, { x, y: .047, z: s * .091 }));
  }
  for (const s of [-1, 1]) parts.push(mesh(G.ball(.012, .017, .017, 10), M.gloss(0xffe9a0, { rough: .15 }), { x: .132, y: .088, z: s * .046, shadow: false }));
  for (const x of [-.134, .134]) parts.push(mesh(pill(.011, .1), white, { x, y: .05, rx: HALF }));
  return toy(parts, { turn: -2.5, s: .92 });
}

/* ---------- 10. star night-light ---------- */
function starlamp() {
  const GLOW = 1.28;
  const lamp = M.lamp(0x6a4208, 0xffb52a, GLOW);          // its own material: the glow breathes
  lamp.roughness = .55;
  /* The flat face stays just under the brightness that blooms, so the eyes and the smile stay crisp (bloom would
     wash light over them); the rounded rim is brighter, and that is where the soft halo comes from. */
  lamp.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDecorRim;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDecorRim = 1.0 - abs( normal.z );');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDecorRim;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 + 1.3 * smoothstep( 0.12, 0.7, vDecorRim );');
  };
  lamp.customProgramCacheKey = () => 'decor-lamp';
  const star = once('star', () => puff(starShape(.1105, .039, .03, .032), .075, .024, { steps: 4, curve: 8, thick: .026, grow: true }));
  star.computeBoundingBox();
  const cy = .036 - star.boundingBox.min.y - .014, dark = M.matte(0x6b3410, .6);
  const parts = [
    mesh(turned([[0, 0], [.098, 0, .012], [.102, .02, .012], [.086, .034, .01], [0, .037]], 28), M.gloss(0x6f9ff0, { rough: .3 }), { receive: true }),
    mesh(star, lamp, { y: cy, shadow: false }),               // a light does not throw a shadow of itself
    mesh(G.torus(.019, .0042, 14, 6, Math.PI * .8), dark, { y: cy - .005, z: .0375, rz: Math.PI * 1.1, shadow: false }),
  ];
  for (const s of [-1, 1]) parts.push(mesh(G.ball(.0115, .0135, .0065, 12), M.eye(), { x: s * .033, y: cy + .014, z: .0375, shadow: false }));
  return toy(parts, { update: (dt, t) => { lamp.emissiveIntensity = GLOW + Math.sin(t * 1.4) * .14; } });
}

/* ---------- 11. dinosaur ---------- */
function dino() {
  const green = M.skin(0x5cbf4f, { rough: .5, coat: .4 }), pale = M.skin(0xdcf2a0, { rough: .55, coat: .3 }), plateM = M.gloss(0xff9838, { rough: .4 }), line = M.matte(0x2a6030, .6);
  const body = v => {
    const w = 1 - v.y * .16;                              // pear-shaped: wider at the hips
    v.set(v.x * .09 * w, v.y * .102, v.z * .094 * w);
    v.y = Math.max(v.y, -.094) + .094;
    return v;
  };
  const skull = v => {
    const f = smooth(-.1, 1, v.z);                        // toward the snout: lower and a little narrower
    return v.set(v.x * .08 * (1 - f * .12), v.y * .068 * (1 - f * (v.y > 0 ? .3 : .05)), v.z * (v.z > 0 ? .1 : .078));
  };
  const onBody = skinOf(body), onHead = skinOf(skull);
  const plate = once('plate', () => puff(outline([[-.024, -.008, .004], [.024, -.008, .004], [0, .04, .012]]), .016, .005, { steps: 1, curve: 4 }));
  /* a back plate standing on the spine: n is "out", and the plate lies in the plane that splits the dino in two */
  const spike = ([p, n], size) => { n.setX(0).normalize(); const t = V(0, n.z, -n.y), m = mesh(plate, plateM, { s: size }); m.position.copy(p); return face(m, t, n, t.clone().cross(n)); };

  const head = group([mesh(blob(skull, 22), green, { receive: true })], { y: .252, z: .03, ry: .5 });
  for (const s of [-1, 1]) {
    head.add(put(eye(.02, { seg: 12, glints: 2 }), onHead(s * .62, .42, .66, -.006)));
    head.add(mesh(sticker(skull, [s * .78, -.2, .6], .014, { seg: 12 }), M.matte(0xff8fa0, .7), { shadow: false }));
    head.add(mesh(sticker(skull, [s * .17, .3, 1], .0045, { seg: 8, rings: 1 }), line, { shadow: false }));
  }
  const grin = [];
  for (let i = -5; i <= 5; i++) { const a = i / 5 * 1.05, lat = -.36 + .26 * (i / 5) * (i / 5); grin.push(onHead(Math.sin(a) * Math.cos(lat), Math.sin(lat), Math.cos(a) * Math.cos(lat), -.001)[0]); }
  head.add(mesh(tube(new THREE.CatmullRomCurve3(grin), .0042, 12, 5), line, { shadow: false }));
  head.add(spike(onHead(0, 1, -.2, -.004), .95), spike(onHead(0, .55, -.84, -.004), 1.05));

  const tailLine = new THREE.CatmullRomCurve3([V(0, .075, -.04), V(0, .05, -.1), V(.03, .03, -.15), V(.075, .018, -.168), V(.112, .014, -.152)]);
  const thick = u => lerp(.052, .011, Math.pow(u, .8));
  const parts = [
    mesh(blob(body, 20), green, { receive: true }),
    mesh(G.ball(.066, .08, .07, 14), pale, { y: .088, z: .034, shadow: false }),
    mesh(tube(tailLine, thick, 9, 8), green, { receive: true }),
    head,
    spike(onBody(0, .5, -.87, -.004), 1.2), spike(onBody(0, .02, -1, -.004), 1.3), spike(onBody(0, -.45, -.9, -.004), 1.1),
  ];
  for (const u of [.42, .64]) {
    const p = tailLine.getPointAt(u), t = tailLine.getTangentAt(u).negate(), n = UP.clone().addScaledVector(t, -t.y).normalize();
    const m = mesh(plate, plateM, { s: u < .5 ? .85 : .62 }); m.position.copy(p).addScaledVector(n, thick(u) - .004);
    parts.push(face(m, t, n, t.clone().cross(n)));
  }
  for (const s of [-1, 1]) {
    parts.push(mesh(G.ball(.042, .05, .052, 10), green, { x: s * .074, y: .058, z: .012, receive: true }));
    parts.push(mesh(G.ball(.036, .022, .05, 12), green, { x: s * .058, y: .022, z: .062, receive: true }));
    parts.push(mesh(pill(.016, .028), green, { x: s * .058, y: .148, z: .08, rx: 1.15, rz: -s * .25, receive: true }));
  }
  return toy(parts, { turn: -1.1, s: .93 });
}

/* ---------- 12. balloon ---------- */
function balloon() {
  const red = M.gloss(0xe93a3a, { rough: .15, coat: 1, coatRough: .1 }), LEN = .2, BASE = .03;
  const skin = v => { const low = Math.max(0, -v.y), k = 1 - .3 * low * low; return v.set(v.x * .086 * k, v.y * (v.y < 0 ? .125 : .092) + .146, v.z * .086 * k); };
  const bag = live(group([
    mesh(blob(skin, 28), red, {}),
    mesh(G.cone(.013, .024, 12), red, { y: .011 }),
    mesh(G.torus(.0095, .004, 12, 6), red, { y: .002, rx: HALF }),
  ], { y: LEN }));
  const tether = live(group([mesh(G.cyl(.004, .004, LEN, 6), M.matte(WHITE, .7), { y: LEN / 2, shadow: false }), bag], { y: BASE }));
  return toy([
    mesh(puff(starShape(.056, .026, .016, .018), BASE, .009, { steps: 3, curve: 5, grow: true }), M.gloss(0xffb42e, { rough: .5, coat: .3, coatRough: .4 }), { y: BASE / 2, rx: -HALF, receive: true }),
    mesh(G.ball(.008, .006, .008, 10), M.matte(WHITE, .7), { y: BASE + .001, shadow: false }),
    tether,
  ], {
    update: (dt, t) => {                                  // the string leans, the balloon lags a little behind it
      const a = Math.sin(t * .8) * .07 + Math.sin(t * 1.9 + 1) * .02, b = Math.sin(t * .6 + 2) * .04;
      tether.rotation.set(b, 0, a);
      bag.rotation.set(-b * .5, 0, -a * .5 + Math.sin(t * 1.3) * .03);
    },
  });
}

/* ---------- anything else: a wrapped present ---------- */
function giftbox() {
  const box = M.gloss(0xff6f91, { rough: .4 }), ribbon = M.gloss(0xffd23f, { rough: .35 });
  const parts = [
    mesh(new RoundedBoxGeometry(.2, .15, .2, 3, .02), box, { y: .075, receive: true }),
    mesh(new RoundedBoxGeometry(.216, .046, .216, 3, .015), box, { y: .156 }),
    mesh(G.box(.036, .18, .222), ribbon, { y: .092 }), mesh(G.box(.222, .18, .036), ribbon, { y: .092 }),
    mesh(G.ball(.017, .015, .017, 12), ribbon, { y: .19 }),
  ];
  for (const s of [-1, 1]) parts.push(mesh(G.torus(.026, .011, 16, 8), ribbon, { x: s * .03, y: .202, rz: s * .5, ry: HALF * .2 * s }));
  return toy(parts, { turn: .5 });
}

const MAKERS = new Map(Object.entries({ duck, cactus, rocket, snowglobe, teapot, fishbowl, cupcake, rainbow, car, starlamp, dino, balloon }));

export function buildDecor(id) {
  const g = (MAKERS.get(id) || giftbox)();
  g.name = 'decor-' + id;
  g.userData.decor = id;
  return g;
}
