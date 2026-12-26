// ─────────────────────────────────────────────────────────────
// course.js — what the courier rides through: sets of race
// gates with a blue line on the snow, and the drop points where
// the tofu goes. Laid out from the numbers alone, so the same
// mountain always has the same course. Dimensions are those of
// the ski federation's rules for giant slalom.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { hash, clamp, smoothstep } from './config.js';
import { courseX, courseSlope, pisteHalf, heightAt, onHitLine } from './terrain.js';
import { difficulty } from './zones.js';
import { lit, m4 } from './kit.js';
import { Builder, builtMaterial, Flock, breeze, WOOD, LAMP, CLOTH } from './build.js';
import { dye } from './dye.js';

const CYCLE = 470;                      // metres from one set of gates, or one drop, to the next
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);

// ---------- where the gates stand ----------
// Set k: n gates, `gap` metres apart down the hill, turn and turn about `a` metres left and right of a lane c.
const _sets = new Map();
export function gateSet(k) {
  let g = _sets.get(k);
  if (g) return g;
  const r = i => hash(k * 13.7 + i * 5.3 + 0.9);
  const n = 5 + Math.floor(r(1) * 3), hard = difficulty(150 + k * CYCLE), a = clamp(1.8 + (hard - 1) * 2.6, 1.8, 3.0), gap = 46 - Math.min((hard - 1) * 5, 3);
  const side = r(2) < 0.5 ? -1 : 1;
  let s = 150 + k * CYCLE + (r(3) - 0.5) * 40, c = 0;
  // a lane that keeps every gate and the way between them off the jumps
  const fits = lane => {
    for (let i = 0; i <= n * 2; i++) {
      const z = -(s + (i - 1) * gap / 2), room = pisteHalf(z) - Math.abs(lane) - a;
      if (room < 2.6) return false;
      for (const e of [-1, 0, 1]) if (onHitLine(courseX(z) + lane + e * a, z, 30, 62, 0.6)) return false;
    }
    return true;
  };
  search: for (let t = 0; t < 14; t++, s += 14) {
    const want = (r(4 + t) * 2 - 1) * 7;
    for (let w = 0; w < 26; w++) { c = want + (w % 2 ? 1 : -1) * Math.ceil(w / 2); if (fits(c)) break search; }
  }
  g = { k, n, s, gap, a, c, side, line: a + 0.55 };
  if (_sets.size > 300) _sets.clear();
  _sets.set(k, g);
  return g;
}
// the blue line through set g, metres right of the centre line at s
export const lineAt = (g, s) => g.c + g.side * g.line * Math.cos((s - g.s) / g.gap * Math.PI) * smoothstep(-1, -0.25, (s - g.s) / g.gap);

// Drop k: a lane `half` metres to either side of a point d across the piste; it narrows as the mountain gets harder
const _drops = new Map();
export function dropAt(k) {
  let g = _drops.get(k);
  if (g) return g;
  const first = k === 0, set = gateSet(k), r = hash(k * 7.7 + 4.1) * 2 - 1;
  let s = Math.max(set.s + (set.n - 1) * set.gap + 34, 384 + k * CYCLE), d = 0;
  const half = first ? 5.4 : clamp(4.7 - (difficulty(s) - 1) * 2.4, 3.1, 4.7);
  // never where riders come down from a jump
  for (let i = 0; i < 30; i++, s += 8) {
    d = r * (pisteHalf(-s) - half - 2.6) * (first ? 0.3 : 1);
    if (!onHitLine(courseX(-s) + d, -s, 25, 70, half + 0.5)) break;
  }
  g = { k, s, d, half };
  if (_drops.size > 300) _drops.clear();
  _drops.set(k, g);
  return g;
}

export class Course {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map();
    this.gates = [];                    // race gates standing: { set, i, x, z, d, off: side of the line, … }
    this.drops = [];                    // drop points standing: { x, z, d, half, tx, tz: down the piste, nx, nz: to the right, … }
    this.hard = [];
    const built = builtMaterial({ shade: true }), cloth = builtMaterial({ shade: true, bare: true, cloth: true });

    // a giant-slalom panel: two 30 mm poles 1.83 m out of the snow, each on a ribbed rubber hinge, 75 × 50 cm of
    // cloth between them from 1 m up, with a sleeve round either pole and a strap that holds it. The origin is the
    // foot of the turning pole; the panel reaches toward −x. Mirrored for the other side.
    const panel = (color, m) => {
      const B = new Builder(), w = 0.75, rubber = { c: 0x17181a, f: 0.03 }, pole = { c: color, f: 0.05 }, sleeve = { c: color, f: 0.02 }, web = { c: color, l: CLOTH, f: 0.02 };
      for (const x of [0, -w * m]) {
        B.tube([x, 0.08, 0], [x, 1.83, 0], 0.015, pole, 9).tube([x, -0.2, 0], [x, 0.112, 0], 0.019, rubber, 9);
        for (let k = 0; k < 5; k++) B.tube([x, 0.010 + k * 0.020, 0], [x, 0.021 + k * 0.020, 0], 0.025, rubber, 9);
        B.tube([x, 0.990, 0], [x, 1.503, 0], 0.0205, sleeve, 9).tube([x, 1.503, 0], [x, 1.533, 0], 0.0225, rubber, 9);
      }
      // u: 0 at the turning pole … 1; v: 0 … 1 up. It billows, and pulls in slanting folds
      const wave = (u, v, a, long, k) => Math.sin((u * w * Math.cos(a) + v * 0.5 * Math.sin(a)) / long * 6.28319 + k);
      const fold = (u, v) => Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.7 * (0.024 * (0.8 + 0.2 * v) + 0.0125 * wave(u, v, -0.72, 0.24, 0.6) + 0.0085 * wave(u, v, 0.55, 0.31, 2.1) + 0.0032 * wave(u, v, -1.0, 0.15, 4.0));
      const NX = 18, NY = 10, at = (i, j) => {
        const q = i / NX, u = m > 0 ? 1 - q : q, v = j / NY, e = 0.01, z = fold(u, v);
        const n = new THREE.Vector3((fold(u + e, v) - fold(u - e, v)) / (2 * e * w) * m, -(fold(u, v + e) - fold(u, v - e)) / (2 * e * 0.5), 1).normalize();
        return { p: new THREE.Vector3((q - (m > 0 ? 1 : 0)) * w, 1 + 0.5 * v - 0.014 * Math.sin(Math.PI * u) * v, z), n, q, v: 0.996 - 0.992 * v };
      };
      for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
        const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], uv = (k, back) => [0.004 + 0.992 * (back ? 1 - k.q : k.q), k.v];
        B.quad(...c.map(k => k.p), web, c.map(k => k.n), c.map(k => uv(k, false)));
        c.reverse(); B.quad(...c.map(k => k.p), web, c.map(k => k.n.clone().negate()), c.map(k => uv(k, true)));
      }
      return B.geometry();
    };
    const mk = c => ({ [-1]: new Flock(scene, panel(c, -1), cloth, 24), 1: new Flock(scene, panel(c, 1), cloth, 24) });
    this.red = mk(0xc4142a); this.blue = mk(0x0c4cab);
    for (const f of [this.red, this.blue]) for (const s of [-1, 1]) f[s].mesh.castShadow = true;

    // a drop point: two larch posts in red pads, a banner between them, a stand with a lamp beside the right one
    const larch = { c: 0x8a7867, l: WOOD }, iron = { c: 0x23262a, f: 0.06 }, snow = { c: 0xf1f4f8 }, red = { c: 0x9c1f22, f: 0.03 }, cream = { c: 0xe9e2d2 };
    this.posts = new Flock(scene, new Builder()
      .tube([0, -0.8, 0], [0, 4.75, 0], 0.085, larch, 10, 0.07).tube([0, 4.75, 0], [0, 4.9, 0], 0.09, snow, 8, 0.03)
      .tube([0, -0.2, 0], [0, 1.75, 0], 0.21, red, 14, 0.205).tube([0, 0.95, 0], [0, 1.25, 0], 0.2125, cream, 14, 0.2125, false).geometry(), built, 12);
    const S = new Builder().box(1.9, 1.05, 1.0, 0, -0.1, 0, larch).box(2.05, 0.07, 1.2, 0, 0.95, 0.03, { c: 0xb09a82, l: WOOD });
    for (const x of [-0.88, 0.88]) for (const z of [-0.42, 0.42]) S.box(0.09, 1.45, 0.09, x, 0.95, z, larch);
    S.box(1.85, 1.3, 0.06, 0, 1.0, -0.45, larch).extrude([[-1.25, 2.28], [0, 2.72], [1.25, 2.28], [1.25, 2.36], [0, 2.80], [-1.25, 2.36]], -0.85, 0.85, larch)
      .extrude([[-1.2, 2.37], [0, 2.80], [1.2, 2.37], [1.26, 2.46], [1.18, 2.60], [0.12, 3.02], [-0.12, 3.02], [-1.18, 2.60], [-1.26, 2.46]], -0.8, 0.8, snow, true)
      .tube([0, 2.42, 0.5], [0, 2.30, 0.5], 0.11, iron, 8, 0.12).tube([0, 2.30, 0.5], [0, 2.16, 0.5], 0.09, { c: 0xffb660, l: LAMP }, 8, 0.10);
    for (const [x, y, c] of [[-0.62, 1.02, 0], [-0.62, 1.20, 1], [-0.30, 1.02, 1], [0.55, 1.02, 0]]) parcel(S, x, y, -0.2, c * 0.2);
    this.stands = new Flock(scene, S.geometry(), built, 6);
    this.parcel = parcel(new Builder(), 0, -0.09, 0, 0).geometry(); this.parcelMat = builtMaterial({ shade: true, bare: true });

    // the banner: cloth on two ropes, 5.4 × 0.95 m to the unit, text on both faces
    const N = 16, P = [], U = [], I = [], w = i => i / N * 2 - 1, sag = x => -0.10 * (1 - x * x);
    for (const back of [0, 1]) for (let i = 0; i <= N; i++) for (const v of [0, 1]) {
      P.push(w(i), 3.52 + v * 0.95 + sag(w(i)), 0.05 * Math.sin(i * 1.3 + v) * (1 - w(i) ** 6) + (back ? -0.004 : 0.004));
      U.push(back ? 1 - i / N : i / N, v);
    }
    for (const b of [0, 1]) for (let i = 0; i < N; i++) { const a = b * (N + 1) * 2 + i * 2, q = b ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3]; I.push(...q); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    this.banners = new Flock(scene, g, lit({ key: 'banner', shade: true, solid: true, map: bannerPicture() }), 6);
    this.bent = [];                     // gates that are swinging
  }

  apply() { /* lit by LIGHT (kit.js) */ }

  // ---------- what stands in a chunk ----------
  fill(chunk) {
    const rec = { put: [], gates: [], drops: [], hard: [], dye: null }, strips = [], s0 = -chunk.z0, s1 = -chunk.z1;
    const put = (flock, m) => { const h = flock.add(m); if (h) rec.put.push([flock, h]); return h; };
    for (let k = Math.max(0, Math.floor((s0 - 650) / CYCLE)); k <= Math.floor(s1 / CYCLE); k++) {
      if (chunk.index < 0) break;
      const G = gateSet(k);
      for (let i = 0; i < G.n; i++) {
        const s = G.s + i * G.gap;
        if (s < s0 || s >= s1) continue;
        const z = -s, off = i % 2 ? -G.side : G.side, d = G.c + off * G.a, x = courseX(z) + d, red = i % 2 === 0;
        const gate = { set: G, i, x, z, d, off, red, yaw: -Math.atan(courseSlope(z)), y: heightAt(x, z), flock: (red ? this.red : this.blue)[off], h: null, tilt: 0, spin: 0, dir: 0, done: false };
        gate.h = put(gate.flock, this._stand(gate));
        if (!gate.h) continue;
        rec.gates.push(gate);
        chunk.shade.pole(x, z, 1.83, 0.05); chunk.shade.pole(x - off * 0.75, z, 1.83, 0.05);
      }
      // the line, as far as it runs through this chunk
      const a = Math.max(G.s - 22, s0), b = Math.min(G.s + (G.n - 1) * G.gap + 14, s1);
      if (b > a + 1) { const pts = []; for (let s = a; s < b; s += 3) pts.push([lineAt(G, s), s]); pts.push([lineAt(G, b), b]); strips.push({ pts, half: 0.085 }); }

      const D = dropAt(k);
      if (D.s >= s0 && D.s < s1) this._drop(chunk, rec, put, D, strips);
    }
    if (strips.length) { rec.dye = dye(strips); this.scene.add(rec.dye); }
    this.gates.push(...rec.gates); this.drops.push(...rec.drops); this.hard.push(...rec.hard);
    this.live.set(chunk.index, rec);
  }

  _stand(g) {
    _q.setFromAxisAngle(Y, g.yaw);
    if (g.tilt) _q.multiply(_q2.setFromAxisAngle(_p.set(Math.cos(g.dir), 0, Math.sin(g.dir)), g.tilt));
    return _m.compose(_p.set(g.x, g.y, g.z), _q, ONE);
  }

  _drop(chunk, rec, put, D, strips) {
    const z = -D.s, m = courseSlope(z), l = 1 / Math.hypot(1, m), yaw = -Math.atan(m), x = courseX(z) + D.d;
    const drop = { ...D, x, z, tx: m * l, tz: -l, nx: l, nz: m * l, done: false, stand: null };
    for (const s of [-1, 1]) {
      const px = x + drop.nx * D.half * s, pz = z + drop.nz * D.half * s, y = heightAt(px, pz);
      put(this.posts, m4(px, y, pz, 1, 1, 1, yaw));
      chunk.shade.pole(px, pz, 4.8, 0.14); chunk.shade.well(px, pz, 0.7, 0.5);
      rec.hard.push({ x: px, z: pz, r: 0.34, top: y + 4.8, label: 'a drop-point post' });
    }
    const yl = heightAt(x - drop.nx * D.half, z - drop.nz * D.half), yr = heightAt(x + drop.nx * D.half, z + drop.nz * D.half);
    put(this.banners, m4(x, (yl + yr) / 2, z, D.half, 1, 1, yaw, 0, Math.atan2(yr - yl, D.half * 2)));
    // the stand is on the side with more room
    const s = D.d > 0 ? -1 : 1, sx = x + drop.nx * (D.half + 1.7) * s + drop.tx * 0.6, sz = z + drop.nz * (D.half + 1.7) * s + drop.tz * 0.6, sy = heightAt(sx, sz) - 0.12;
    put(this.stands, m4(sx, sy, sz, 1, 1, 1, yaw));
    drop.stand = new THREE.Vector3(sx, sy + 1.12, sz);
    chunk.shade.house(sx, sz, 2.6, 1.05); chunk.shade.lamp(sx - drop.tx * 1.4, sz - drop.tz * 1.4, 4.5, 0.9);
    rec.hard.push({ x: sx, z: sz, r: 1.05, top: sy + 2.8, label: 'the drop stand' });
    strips.push({ pts: [[D.d - D.half + 0.25, D.s], [D.d + D.half - 0.25, D.s]], half: 0.16 });
    rec.drops.push(drop);
  }

  free(chunk) {
    const rec = this.live.get(chunk.index);
    if (!rec) return;
    for (const [flock, h] of rec.put) flock.remove(h);
    if (rec.dye) { this.scene.remove(rec.dye); rec.dye.geometry.dispose(); }
    for (const [list, own] of [[this.gates, rec.gates], [this.drops, rec.drops], [this.hard, rec.hard], [this.bent, rec.gates]]) {
      for (const o of own) { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); }
    }
    this.live.delete(chunk.index);
  }

  // A rider ran into the pole: it folds away at its hinge and comes back up.
  hit(g, speed, side) {
    g.spin = clamp(speed * 0.55, 3, 13); g.dir = side * 0.5;
    if (!this.bent.includes(g)) this.bent.push(g);
  }

  update(dt) {
    breeze(dt);
    for (let i = this.bent.length - 1; i >= 0; i--) {
      const g = this.bent[i];
      for (let k = 0; k < 4; k++) {
        g.spin += (-95 * g.tilt - 3.6 * g.spin) * dt / 4; g.tilt += g.spin * dt / 4;
        if (g.tilt > 1.45) { g.tilt = 1.45; g.spin *= -0.3; }
      }
      if (Math.abs(g.tilt) + Math.abs(g.spin) * 0.1 < 0.004) { g.tilt = g.spin = 0; this.bent.splice(i, 1); }
      // tilt is measured about the axis across the hill: positive falls downhill
      g.flock.set(g.h, this._stand({ ...g, tilt: -g.tilt }));
    }
  }

  near(z, out) { for (const h of this.hard) if (Math.abs(h.z - z) < 12) out.push(h); }
}

// a carton of tofu, 26 × 18 × 18 cm: kraft board, a red band, a white label
function parcel(B, x, y, z, ry) {
  B.box(0.26, 0.18, 0.18, x, y, z, { c: 0xe6dcc6 }, ry).box(0.264, 0.05, 0.184, x, y + 0.065, z, { c: 0xb3251f }, ry);
  return B.box(0.13, 0.085, 0.186, x, y + 0.047, z, { c: 0xf6f4ee }, ry);
}

function bannerPicture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 176;
  const g = c.getContext('2d');
  g.fillStyle = '#9b1f20'; g.fillRect(0, 0, 1024, 176);
  g.fillStyle = '#e9e2d2'; g.fillRect(0, 10, 1024, 7); g.fillRect(0, 159, 1024, 7);
  // a block of tofu on either side of the words
  for (const x of [118, 906]) {
    g.fillStyle = '#f3eee2'; g.beginPath(); g.roundRect(x - 44, 62, 88, 62, 8); g.fill();
    g.fillStyle = '#d8cfbb'; g.beginPath(); g.moveTo(x - 44, 70); g.lineTo(x - 26, 48); g.lineTo(x + 60, 48); g.lineTo(x + 44, 70); g.fill();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3eee2';
  g.font = '800 92px Inter, "Helvetica Neue", Arial, sans-serif';
  if (g.letterSpacing !== undefined) g.letterSpacing = '10px';
  g.fillText('TOFU DROP', 517, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
