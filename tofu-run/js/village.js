// ─────────────────────────────────────────────────────────────
// Village — chalets of larch on stone, a lodge with a glass
// front, the church, and the street between them: lanterns,
// bollards, ski racks. Half a metre of snow lies on every roof.
// Lamplight falls on the snow through the shade picture (shade.js).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, hash, clamp } from './config.js';
import { courseX, pisteHalf, heightAt, LIFT, LOOP, barrierAt, wallOf } from './terrain.js';
import { m4 } from './kit.js';
import { Builder, builtMaterial, facadeReady, Flock, WOOD, STONE, LAMP } from './build.js';

const SITE_MAX = 0.36;                  // steepest ground (rise per metre, about 20°) a building is put on
const CHURCH = 35;                      // the village has one church: in the 100 m from s = 3500 of every descent
const EAVES = 3.2;                      // metres between two walls: the eaves reach out 1.35 to 1.75 on either side
const STOREY = 2.75, PITCH = Math.tan(22 * Math.PI / 180);
const WALL = { c: 0x8f8a82, l: STONE }, SNOW = { c: 0xf1f4f8 };

export class Village {
  constructor(scene) {
    this.ready = facadeReady();
    this.live = new Map();
    this.buildings = [];                // every wall, post and rack standing, as wallOf() in terrain.js wants them
    const mat = builtMaterial({ shade: true });
    // kinds of building: footprint and height, how many may stand at once, how common they are; how high the front is lit
    // and how strongly; and the walls, where those are not simply the footprint: [middle x, z, half width, depth, height]
    const K = (geom, w, d, h, cap, share, label, glow, walls = [[0, 0, w / 2, d / 2, h]]) => ({ flock: new Flock(scene, geom, mat, cap), w, d, h, r: Math.hypot(w, d) / 2, share, label, glow, walls });
    this.kinds = [
      K(chalet({ w: 10, d: 13, stone: 1, floors: 2, shutter: 0x33463c }), 10, 13, 9, 14, 0.4, 'a chalet', [4, 0.45]),
      K(chalet({ w: 8.4, d: 10, stone: 1, floors: 2, shutter: 0x6b2a22, turned: true }), 8.4, 10, 8.4, 14, 0.4, 'a chalet', [4, 0.40]),
      K(chalet({ w: 15, d: 19, stone: 1, floors: 3, shutter: 0x2f3b45, glass: true }), 15, 19, 12.5, 6, 0.2, 'the lodge', [5.6, 1]),
      K(church(), 11, 27, 38, 1, 0, 'the village church', [4, 0.4], [[0, -3, 5.15, 10.15, 12.4], [0, 9.2, 2.5, 2.6, 38]]),
    ];
    // iron lantern posts, 4 m; bollards, 1 m, their light in a slot under the cap; racks full of skis
    const iron = { c: 0x17191c, f: 0.05 };
    const lantern = new Builder().tube([0, -0.3, 0], [0, 0.5, 0], 0.085, iron, 8, 0.06).tube([0, 0.5, 0], [0, 3.45, 0], 0.045, iron, 8, 0.035)
      .tube([0, 3.45, 0], [0, 3.52, 0], 0.13, iron, 8).tube([0, 3.52, 0], [0, 3.86, 0], 0.10, { c: 0xffb660, l: LAMP }, 6, 0.145, false)
      .tube([0, 3.86, 0], [0, 4.06, 0], 0.20, iron, 6, 0.03).tube([0, 3.93, 0], [0, 4.12, 0], 0.17, SNOW, 6, 0.04);
    this.lanterns = new Flock(scene, lantern.geometry(), mat, 60);
    const bollard = new Builder().box(0.15, 1.2, 0.15, 0, -0.45, 0, { c: 0x6f5b4b, l: WOOD }).box(0.12, 0.13, 0.12, 0, 0.75, 0, { c: 0xffb25a, l: LAMP })
      .box(0.17, 0.10, 0.17, 0, 0.88, 0, iron).tube([0, 0.98, 0], [0, 1.08, 0], 0.10, SNOW, 8, 0.05);
    this.bollards = new Flock(scene, bollard.geometry(), mat, 90);
    this.racks = new Flock(scene, rack(), mat, 24);
  }

  apply() { /* windows and lamps burn through burn() in props.js */ }
  update() { }

  // How the ground lies under a building of radius r at (x, z): { g: gradient, x, z: uphill direction },
  // or null where nothing may be built: under the lift, on steep ground.
  _site(x, z, r) {
    if (Math.abs(x - LIFT.x) < r + 7) return null;
    const gx = (heightAt(x + r, z) - heightAt(x - r, z)) / (2 * r), gz = (heightAt(x, z + r) - heightAt(x, z - r)) / (2 * r);
    const g = Math.hypot(gx, gz);
    if (g > SITE_MAX) return null;
    return { g, x: gx, z: gz };
  }

  // is there room for these walls beside what stands already?
  _room(all) {
    for (const a of all) for (const b of this.buildings) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + EAVES && Math.min(gap(a, b), gap(b, a)) < EAVES) return false;
    }
    return true;
  }

  fill(chunk) {
    const rec = { put: [], buildings: [] }, ci = chunk.index;
    const put = (flock, m) => { const h = flock.add(m); if (h) rec.put.push([flock, h]); return h; };

    // buildings: here and there on the heights, a street in the village
    const parish = ci % (LOOP / CFG.chunkLen) === CHURCH;
    const n = ci < 0 ? 0 : Math.max(parish ? 1 : 0, Math.floor(chunk.look.village * CFG.chunkLen / 100 + hash(ci * 3.7 + 0.5)));
    for (let b = 0; b < n; b++) {
      let seed = ci * 131 + b * 17;
      const rnd = () => hash(seed++ * 1.71);
      let pick = rnd(), k = 0;
      if (parish && b === 0) k = 3; else while (k < 2 && (pick -= this.kinds[k].share) > 0) k++;
      const z0 = chunk.z0 - (b + 0.15 + rnd() * 0.7) / n * CFG.chunkLen;
      for (let t = 0; t < (k === 3 ? 60 : 12); t++) {
        const kind = this.kinds[t < 6 || k === 3 ? k : 1];                 // a small one fits where a big one does not
        const side = rnd() < 0.62 ? 1 : -1, e = kind.r + 5 + rnd() * rnd() * 26, room = kind.r + 2.5;
        const z = clamp(z0 + (t ? (rnd() - 0.5) * (k === 3 ? 160 : 34) : 0), chunk.z1 + room, chunk.z0 - room);   // whole within its chunk, or the trees of the next would not know of it
        const x = courseX(z) + side * (pisteHalf(z) + e), site = this._site(x, z, kind.r);
        if (!site) continue;
        // the front looks at the piste, a little down the valley
        const yaw = -side * Math.PI / 2 + side * (0.25 + rnd() * 0.5) * (rnd() < 0.8 ? 1 : -1), y = heightAt(x, z) - 0.15 + site.g * 1.2;
        const c = Math.cos(yaw), s = Math.sin(yaw), all = [];
        const solid = (ox, oz, w, d, h, label) => all.push({ x: x + ox * c + oz * s, z: z + oz * c - ox * s, w, d, c, s, r: Math.hypot(w, d), top: y + h, label, all });
        for (const w of kind.walls) solid(...w, kind.label);
        if (!this._room(all)) continue;
        if (!put(kind.flock, m4(x, y, z, 1, 1, 1, yaw))) break;
        chunk.keepOut.push({ x, z, r: room });
        chunk.shade.house(x, z, kind.h * 0.8, Math.min(kind.w, kind.d) * 0.62);
        // light falls out of the front windows
        const out = kind.d / 2 + 2.6;
        chunk.shade.front(x + s * kind.d / 2, z + c * kind.d / 2, s, c, kind.w * 0.42, kind.glow[0], kind.glow[1]);
        if (k !== 3 && rnd() < 0.7) {
          const q = kind.w * 0.3, rx = x + s * (out - 1.4) + c * q, rz = z + c * (out - 1.4) - s * q, ry = heightAt(rx, rz);
          if (put(this.racks, m4(rx, ry, rz, 1, 1, 1, yaw))) solid(q + 1.35, out - 1.35, 2.65, 0.3, ry - y + 1.5, 'a ski rack');
        }
        this.buildings.push(...all); rec.buildings.push(...all);
        break;
      }
    }

    // the street: a lantern every 25 m on both sides, three bollards in between
    if (chunk.look.lamps > 0.75 && chunk.look.flood < 0.3) {
      for (let i = 0; i < 16; i++) for (const side of [-1, 1]) {
        const z = chunk.z0 - (i + 0.5) * CFG.chunkLen / 16, tall = i % 4 === (side > 0 ? 0 : 2);
        if (!tall && barrierAt(z, side) < 9 && i % 2) continue;
        const x = courseX(z) + side * (pisteHalf(z) + (tall ? 2.5 : 1.7)), y = heightAt(x, z);
        if (!put(tall ? this.lanterns : this.bollards, _m.makeTranslation(x, y, z))) continue;
        chunk.shade.lamp(x, z, tall ? 4 : 1.05, tall ? 1 : 0.7);
        chunk.keepOut.push({ x, z, r: 3 });
        if (tall) { const post = { x, z, r: 0.14, top: y + 4, label: 'a lantern' }; this.buildings.push(post); rec.buildings.push(post); }
      }
    }
    this.live.set(ci, rec);
  }

  free(chunk) {
    const rec = this.live.get(chunk.index);
    if (!rec) return;
    for (const [flock, h] of rec.put) flock.remove(h);
    for (const b of rec.buildings) this.buildings.splice(this.buildings.indexOf(b), 1);
    this.live.delete(chunk.index);
  }

  near(z, out) {
    for (const b of this.buildings) if (Math.abs(b.z - z) < 30) out.push(b);
  }
}
const _m = new THREE.Matrix4(), _o = { x: 0, z: 0 };

// How near b comes to the wall of a: the points where two boxes are nearest include a corner of one of them.
function gap(a, b) {
  if (!b.w) return wallOf(a, b.x, b.z, _o) - b.r;
  let l = wallOf(a, b.x, b.z, _o);
  for (const i of [-b.w, b.w]) for (const k of [-b.d, b.d]) l = Math.min(l, wallOf(a, b.x + i * b.c + k * b.s, b.z + k * b.c - i * b.s, _o));
  return l;
}

// ---------- buildings: the front looks toward +z, the origin is the floor in the middle ----------
function roof(B, w, d, eave, over, gable) {
  const H = w / 2 + over, R = eave + w / 2 * PITCH, dark = { c: 0x5a493c, l: WOOD }, y = x => R - Math.abs(x) * PITCH, z = d / 2 + gable;
  B.extrude([[0, R], [H, y(H)], [H, y(H) + 0.18], [0, R + 0.19]], -z, z, dark).extrude([[-H, y(H)], [0, R], [0, R + 0.19], [-H, y(H) + 0.18]], -z, z, dark);
  // verge boards and the ends of the purlins under them
  for (const s of [-1, 1]) {
    B.extrude([[0, R - 0.16], [H, y(H) - 0.16], [H, y(H) + 0.2], [0, R + 0.21]], s * z - 0.04, s * z + 0.04, dark);
    B.extrude([[-H, y(H) - 0.16], [0, R - 0.16], [0, R + 0.21], [-H, y(H) + 0.2]], s * z - 0.04, s * z + 0.04, dark);
    for (const f of [0, -0.27, 0.27, -0.5, 0.5]) B.box(0.22, 0.26, gable + 0.25, f * w, y(f * w) - 0.27, s * (d / 2 + gable / 2 - 0.1), dark);
  }
  const t = x => y(x) + 0.19;
  B.extrude([[-H + 0.02, t(H)], [0, t(0)], [H - 0.02, t(H)], [H + 0.10, t(H) + 0.18], [H + 0.05, t(H) + 0.40], [H - 0.22, t(H) + 0.60], [0.7, t(0.7) + 0.62], [0, t(0) + 0.52],
    [-0.7, t(0.7) + 0.62], [-H + 0.22, t(H) + 0.60], [-H - 0.05, t(H) + 0.40], [-H - 0.10, t(H) + 0.18]], -z + 0.12, z - 0.12, SNOW, true);
  return R;
}

function chalet({ w, d, stone, floors, shutter, turned = false, glass = false }) {
  const B = new Builder(), larch = { c: 0x7a6656, l: WOOD }, pale = { c: 0xa08c78, l: WOOD }, y1 = stone * STOREY + 0.35, eave = floors * STOREY + 0.75;
  B.box(w, y1 + 5, d, 0, -5, 0, WALL).box(w - 0.12, eave - y1, d - 0.12, 0, y1, 0, larch);
  B.extrude([[-w / 2 + 0.06, eave], [w / 2 - 0.06, eave], [0, eave + (w / 2 - 0.06) * PITCH]], -d / 2 + 0.06, d / 2 - 0.06, larch);
  B.box(w + 0.1, 0.22, d + 0.1, 0, y1 - 0.12, 0, larch);
  const R = roof(B, w, d, eave, 1.35, 1.75), f = d / 2;
  let q = 0;
  const win = (ww, h, x, y, z, ry) => {
    B.window(ww, h, x, y, z, ry, (q = (q * 5 + 3) % 16) % 4);
    if (ww > 1.4) return;
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const k of [-1, 1]) B.box(0.46, h, 0.05, x + c * k * (ww / 2 + 0.29), y, z - s * k * (ww / 2 + 0.29), { c: shutter, l: WOOD }, ry);
  };
  if (glass) {
    // a glass front two storeys high, posts of steel-bound timber between the panes
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) B.window(1.62, 1.28, -w / 2 + 2.6 + i * 1.75, 0.5 + k * 1.36, f, 0, (i * 7 + k * 3) % 4, 0x1c1a18);
    for (let i = 0; i <= 6; i++) B.box(0.16, 5.7, 0.26, -w / 2 + 1.72 + i * 1.75, 0.3, f + 0.1, { c: 0x4c3e33, l: WOOD });
    B.box(1.3, 2.3, 0.14, w / 2 - 1.5, 0.05, f + 0.03, { c: 0x5a4636, l: WOOD }).box(0.9, 1.9, 0.04, w / 2 - 1.5, 0.25, f + 0.11, { c: 0xffc074, l: LAMP });
  } else {
    win(turned ? 1.8 : 2.3, 1.7, -w * 0.25, 0.75, f, 0); win(turned ? 1.8 : 2.3, 1.7, w * 0.27, 0.75, f, 0);
    B.box(1.1, 2.15, 0.12, 0, 0.05, f + 0.03, { c: 0x5e4433, l: WOOD }).box(0.16, 0.22, 0.12, 0.8, 2.0, f + 0.1, { c: 0xffc074, l: LAMP });
  }
  // the balcony runs across the front on the first timber floor
  const by = (glass ? 2 : 1) * STOREY + 0.35 + (glass ? 0.2 : 0), bw = w - 0.4;
  B.box(bw, 0.16, 1.35, 0, by - 0.16, f + 0.67, larch).box(bw, 0.80, 0.05, 0, by + 0.10, f + 1.28, pale).box(bw + 0.1, 0.09, 0.14, 0, by + 0.94, f + 1.28, larch);
  for (const x of [-1, -0.34, 0.34, 1]) B.box(0.16, eave - by + 0.4, 0.16, x * (bw / 2 - 0.1), by, f + 1.28, larch).box(0.14, 0.14, 1.3, x * (bw / 2 - 0.1), by - 0.34, f + 0.65, larch);
  B.box(bw, 0.10, 0.18, 0, by + 1.03, f + 1.28, SNOW);
  const up = y => { for (const x of [-0.31, 0, 0.31]) win(x ? 1.05 : 1.25, x ? 1.3 : 1.95, x * w, y + (x ? 0.85 : 0.12), f - 0.06, 0); };
  for (let k = glass ? 2 : 1; k < floors; k++) up(k * STOREY + 0.4);
  win(0.95, 0.95, 0, eave + 0.15, f - 0.06, 0);
  for (const s of [-1, 1]) for (let k = 0; k < floors; k++) for (let i = 0, m = Math.floor(d / 3.3); i < m; i++) {
    win(1.05, 1.25, s * (w / 2 - (k ? 0.06 : 0)), k * STOREY + 0.4 + 0.85, (i - (m - 1) / 2) * d / m * 0.94, s * Math.PI / 2);
  }
  B.box(0.95, 2.1, 0.75, w * 0.2, R - w * 0.2 * PITCH - 0.2, -d * 0.18, WALL).box(1.1, 0.12, 0.9, w * 0.2, R - w * 0.2 * PITCH + 1.9, -d * 0.18, WALL);
  B.box(0.9, 0.3, 0.7, w * 0.2, R - w * 0.2 * PITCH + 2.02, -d * 0.18, SNOW);
  return B.geometry();
}

function church() {
  const B = new Builder(), white = { c: 0xe4dfd4 }, W = 10, L = 20, eave = 7.2, k = 1.05, R = eave + W / 2 * k, slate = { c: 0x77777a, f: 0.05 };
  B.box(W, eave + 4, L, 0, -4, -3, white).extrude([[-W / 2, eave], [W / 2, eave], [0, R]], -13, 7, white).box(W + 0.3, 1.2, L + 0.3, 0, -0.3, -3, WALL);
  const H = W / 2 + 0.6, y = x => R + 0.1 - Math.abs(x) * k;
  for (const s of [1, -1]) {
    const q = [[0, y(0)], [H, y(H)], [H, y(H) + 0.25], [0, y(0) + 0.25]], up = [[0.2, y(0) + 0.05], [H - 0.1, y(H) + 0.25], [H - 0.05, y(H) + 0.5], [H - 0.5, y(H - 0.5) + 0.62], [0.2, y(0) + 0.62]];
    const f = p => (s > 0 ? p : p.map(([a, b]) => [-a, b]).reverse());
    B.extrude(f(q), -13.5, 7.4, slate).extrude(f(up), -13.4, 7.3, SNOW, true);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.window(1.0, 3.0, s * W / 2, 2.4, -10.5 + i * 4.6, s * Math.PI / 2, i % 4);
  // the tower, 5 m square, its clock, and a slate spire with snow on the weather side
  B.box(5, 26, 5, 0, -4, 9.2, white).box(5.4, 0.35, 5.4, 0, 21.9, 9.2, slate).box(5.3, 0.3, 5.3, 0, 15.5, 9.2, white);
  B.tube([0, 22.2, 9.2], [0, 25, 9.2], 3.55, slate, 8, 2.3).tube([0, 25, 9.2], [0, 38, 9.2], 2.3, slate, 8, 0.05).tube([0, 38, 9.2], [0, 39.6, 9.2], 0.05, { c: 0xb08d3c, f: 0.4 }, 5).box(0.7, 0.09, 0.09, 0, 38.9, 9.2, { c: 0xb08d3c, f: 0.4 });
  const at = (a, r, y0) => [Math.sin(a) * r, y0, 9.2 + Math.cos(a) * r];
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    B.tube(at(a, 2.52, 18.6), at(a, 2.6, 18.6), 1.05, { c: 0x23211f }, 20).tube(at(a, 2.6, 18.6), at(a, 2.63, 18.6), 0.93, { c: 0xffdca0, l: LAMP }, 20);
    B.window(1.1, 1.9, ...at(a, 2.5, 12.6), a, 1);
  }
  B.box(1.9, 3.0, 0.2, 0, 0, 11.75, { c: 0x5e4433, l: WOOD }).box(0.2, 0.3, 0.2, 1.4, 2.6, 11.85, { c: 0xffc074, l: LAMP });
  return B.geometry();
}

// a rack with seven pairs of skis standing in it, a bench beside it
function rack() {
  const B = new Builder(), wood = { c: 0x7c6756, l: WOOD };
  for (const x of [-1.25, 1.25]) B.box(0.10, 1.3, 0.10, x, -0.2, 0, wood);
  B.box(2.6, 0.09, 0.12, 0, 0.98, 0, wood).box(2.6, 0.09, 0.12, 0, 0.32, 0, wood);
  [0x174b52, 0xe0ddd6, 0x222831, 0xc7502b, 0x3f6d9e, 0xb9a53a, 0x8d2f3f].forEach((c, i) => {
    for (const s of [-1, 1]) B.box(0.10, 1.62 + 0.05 * (i % 3), 0.02, -1.05 + i * 0.35 + s * 0.055, 0.02, 0.10 + 0.02 * s, { c, f: 0.05 }, 0, -0.13, s * 0.02);
  });
  B.box(2.0, 0.12, 0.42, 3.0, 0.36, 0.1, wood).box(0.18, 0.4, 0.36, 2.2, -0.04, 0.1, wood).box(0.18, 0.4, 0.36, 3.8, -0.04, 0.1, wood).box(1.9, 0.12, 0.36, 3.0, 0.48, 0.1, SNOW);
  return B.geometry();
}
