// ─────────────────────────────────────────────────────────────
// Lift — the ten-seat gondola that runs dead straight down the
// rider's left: tube towers with their sheave trains, two 64 mm
// ropes hanging in parabolas, red cabins 4.9 m from rope to
// floor, and the summit station they leave from.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { heightAt, LIFT, liftTowerZ } from './terrain.js';
import { lit, m4 } from './kit.js';
import { Builder, builtMaterial, Flock, WOOD, STONE, GLASS, LAMP } from './build.js';

const ARM = 3.2;            // the ropes run this far either side of the line
const TOWERS = 8;           // towers standing at any time: one or two behind the rider, the rest ahead
const SEGS = 14;            // straight pieces per span of rope
const TOWER0 = liftTowerZ(0);
const MOUTH = 9;            // z where the ropes come out of the summit station
const FLOOR = 4.9;          // rope to cabin floor
const NEAR = 170;           // up to here one can see into the cabins

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _e = new THREE.Euler();

export class Lift {
  constructor(scene) {
    this.scene = scene;
    this.k0 = -1;                         // index of the first tower standing
    this.top = new Float64Array(TOWERS);  // rope height at each standing tower
    this.towers = [];                     // for near()
    const still = builtMaterial({ shade: true }), moving = builtMaterial({ bare: true, shade: true });
    this.pylons = new Flock(scene, tower(), still, TOWERS);
    this.pylonAt = Array.from({ length: TOWERS }, () => this.pylons.add(_m.identity()));
    // close by: the cabin, its panes, and what rides up in it; beyond, one plain body
    const c = cabin(), pane = builtMaterial({ bare: true, shade: true, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.cabins = new Flock(scene, c.body, moving, 16);
    this.panes = new Flock(scene, c.panes, pane, 16);
    this.load = new Flock(scene, load(), moving, 8);
    this.distant = new Flock(scene, distant(), moving, 40);
    this._rope();

    this.station = new THREE.Mesh(station(), still);
    this.station.position.set(LIFT.x, 0, 24); this.station.frustumCulled = false; this.station.visible = false;
    scene.add(this.station);
  }

  // The rope is a tube three-sided in section. Far away it would be thinner than a
  // pixel and flicker, so it is never drawn thinner than about two thirds of one.
  _rope() {
    const rings = (TOWERS - 1) * SEGS + 1 + SEGS, n = rings * 2 * 3, g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = (i % 3) / 3 * 6.28319 + 1.5708; nor[i * 3] = Math.cos(a); nor[i * 3 + 1] = Math.sin(a); }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    for (let side = 0; side < 2; side++) for (let i = 0; i < rings - 1; i++) for (let k = 0; k < 3; k++) {
      const o = (side * rings + i) * 3, a = o + k, b = o + (k + 1) % 3, c = a + 3, d = b + 3;
      idx.push(a, b, c, b, d, c);
    }
    g.setIndex(idx);
    this.rings = rings;
    this.pxU = { value: 0.001 };
    this.rope = new THREE.Mesh(g, lit({
      color: 0x33373c, side: THREE.DoubleSide, solid: true, key: 'rope',
      patch: sh => {
        sh.uniforms.uPx = this.pxU;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;')
          .replace('#include <begin_vertex>', 'vec3 transformed = position + objectNormal * max( 0.032, uPx * distance( position, cameraPosition ) );');
      },
    }));
    this.rope.frustumCulled = false;
    this.scene.add(this.rope);
  }

  // height of the rope at z: tower top to tower top, less the sag
  ropeY(z) {
    if (z > TOWER0 && this.k0 === 0) {
      const t = (z - TOWER0) / (MOUTH - TOWER0);
      return this.top[0] + (this.mouthY - this.top[0]) * t - 0.6 * 4 * t * (1 - t);
    }
    const f = (TOWER0 - z) / LIFT.span - this.k0, j = Math.min(Math.max(Math.floor(f), 0), TOWERS - 2), t = f - j;
    return this.top[j] + (this.top[j + 1] - this.top[j]) * t - LIFT.sag * 4 * t * (1 - t);
  }

  apply() { /* lit by LIGHT (kit.js) */ }

  update(dt, ctx) {
    const pz = ctx.player.z, k0 = Math.max(0, Math.floor((TOWER0 - pz) / LIFT.span) - 1);
    if (ctx.camera) this.pxU.value = 0.33 * 2 * Math.tan(ctx.camera.fov * Math.PI / 360) / (ctx.height || 900);
    if (k0 !== this.k0) {
      this.k0 = k0;
      this.towers.length = 0;
      for (let j = 0; j < TOWERS; j++) {
        const z = liftTowerZ(k0 + j), g = heightAt(LIFT.x, z);
        this.top[j] = g + LIFT.towerH;
        this.pylons.set(this.pylonAt[j], _m.makeTranslation(LIFT.x, g, z));
        this.towers.push({ x: LIFT.x, z, r: 0.7, top: g + LIFT.towerH, label: 'a lift tower' });
      }
      const base = heightAt(LIFT.x, 24);
      this.mouthY = base + 6 + 5.6;
      this.station.visible = k0 === 0; this.station.position.y = base + 6;
      const p = this.rope.geometry.attributes.position, first = k0 === 0 ? MOUTH : liftTowerZ(k0);
      let i = 0;
      for (const side of [-1, 1]) for (let r = 0; r < this.rings; r++) {
        // the first span reaches back to the station when the line begins here
        const z = r < SEGS ? first + (liftTowerZ(k0) - first) * r / SEGS : liftTowerZ(k0) - (r - SEGS) / SEGS * LIFT.span;
        const y = this.ropeY(z);
        for (let q = 0; q < 3; q++) p.setXYZ(i++, LIFT.x + side * ARM, y, z);
      }
      p.needsUpdate = true;
    }
    // cabins ride down on the near rope and up on the far one, their doors looking away from the line
    const gap = LIFT.cabinGap, zTop = k0 === 0 ? MOUTH - 2 : liftTowerZ(k0), zEnd = liftTowerZ(k0 + TOWERS - 1);
    const all = [this.cabins, this.panes, this.load, this.distant], n = [0, 0, 0, 0];
    const show = k => { const f = all[k]; if (n[k] < f.who.length) f.set(f.who[n[k]], _m); else if (!f.add(_m)) return; n[k]++; };
    for (const side of [-1, 1]) {
      const off = (((ctx.time * LIFT.speed * -side) % gap) + gap) % gap;
      for (let z = Math.floor((zTop - off) / gap) * gap + off; z > zEnd; z -= gap) {
        _m.makeRotationFromEuler(_e.set(0, side < 0 ? Math.PI : 0, 0.012 * Math.sin(ctx.time * 1.1 + z * 0.01 + side), 'ZYX')).setPosition(LIFT.x + side * ARM, this.ropeY(z), z);
        if (Math.abs(z - pz) > NEAR) { show(3); continue; }
        show(0); show(1);
        if (side < 0) show(2);
      }
    }
    all.forEach((f, k) => { while (f.who.length > n[k]) f.remove(f.who[f.who.length - 1]); });
  }

  fill(chunk) {
    for (let k = Math.max(0, Math.ceil((TOWER0 - chunk.z0) / LIFT.span)); liftTowerZ(k) > chunk.z1; k++) {
      chunk.shade.pole(LIFT.x, liftTowerZ(k), LIFT.towerH, 0.36);
    }
    if (chunk.index === -1) { chunk.keepOut.push({ x: LIFT.x, z: 24, r: 24 }); chunk.shade.house(LIFT.x, 24, 10, 8); }
  }
  free() { /* towers and ropes move along with the rider */ }

  near(z, out) {
    for (const t of this.towers) if (Math.abs(t.z - z) < 12) out.push(t);
  }
}

// ---------- a cabin: the origin is the rope, right above its middle; the doors look toward +x ----------
const RED = { c: 0xc23a1e, f: 0.05 }, DARK = { c: 0x1d2024, f: 0.06 }, STEEL = { c: 0x7d8287, f: 0.18 }, ROOF = { c: 0x34373b, f: 0.05 };
// 2.50 m from the doors to the back, 2.10 m along the rope. Rings: height over the floor, half-width, half-length, radius of the corners
const RINGS = [[0, 0, 0, 0], [0, 0.86, 0.72, 0.20], [0.12, 1.09, 0.92, 0.24], [0.34, 1.16, 0.975, 0.25], [0.90, 1.24, 1.04, 0.26], [0.94, 1.243, 1.043, 0.26],
  [1.42, 1.25, 1.05, 0.26], [1.98, 1.14, 0.96, 0.25], [2.07, 1.09, 0.92, 0.24], [2.20, 0.93, 0.78, 0.22], [2.29, 0.62, 0.52, 0.18], [2.31, 0, 0, 0]];
// Round the walls, doors first: where something begins (−1 … 1 along the wall) and what it is: glass, rubber, red post
const END = [[-1, 'g'], [-0.52, 'r'], [-0.48, 'g'], [-0.02, 'r'], [0.02, 'g'], [0.48, 'r'], [0.52, 'g']];
const WALLS = [[[-1, 'r'], [-0.93, 'g'], [-0.045, 'r'], [0.045, 'g'], [0.93, 'r']], END, [[-1, 'g'], [-0.35, 'r'], [-0.31, 'g'], [0.31, 'r'], [0.35, 'g']], END];

function cabin() {
  const B = new Builder(), G = new Builder(), y0 = -FLOOR, glazed = { c: 0x0b0e12, f: 0.08 }, lining = { c: 0x202327 };
  const round = WALLS.flatMap((w, q) => [...w.map(([t, k]) => ({ q, t, k })), ...[...'rppr'].map((k, i) => ({ q, a: i * Math.PI / 8, k }))]), n = round.length;
  const at = (j, i) => {
    const { q, t, a } = round[(i + n) % n], [y, X, Z, R] = RINGS[j], out = q % 2 ? Z : X, half = (q % 2 ? X : Z) - R;
    const u = a === undefined ? out : out - R + R * Math.cos(a), v = a === undefined ? t * half : half + R * Math.sin(a);
    return V(...[[u, y0 + y, v], [-v, y0 + y, u], [-u, y0 + y, -v], [v, y0 + y, -u]][q]);
  };
  const nor = (j, i) => {
    const v = at(Math.min(j + 1, RINGS.length - 1), i).sub(at(Math.max(j - 1, 0), i)).cross(at(j, i + 1).sub(at(j, i - 1)));
    return v.lengthSq() > 1e-12 ? v.normalize() : v.set(0, j ? 1 : -1, 0);
  };
  for (let j = 0; j < RINGS.length - 1; j++) for (let i = 0; i < n; i++) {
    const k = round[i].k, wall = j === 3 || j === 5 || j === 6, P = [at(j, i + 1), at(j, i), at(j + 1, i), at(j + 1, i + 1)], N = [nor(j, i + 1), nor(j, i), nor(j + 1, i), nor(j + 1, i + 1)];
    if (wall && k === 'g') { G.quad(...P, glazed, N); continue; }
    B.quad(...P, j < 2 ? DARK : j > 7 ? ROOF : j === 2 || j === 7 || k === 'p' ? RED : DARK, N);
    if (j >= 2 && j <= 7) B.quad(...P.reverse(), lining, N.reverse().map(v => v.negate()));       // the same from inside
  }
  // floor, ceiling with its light, two benches
  const flat = (y, x, z, up, s) => B.quad(...(up ? [[-x, z], [x, z], [x, -z], [-x, -z]] : [[-x, -z], [x, -z], [x, z], [-x, z]]).map(([a, b]) => V(a, y0 + y, b)), s);
  flat(0.13, 1.08, 0.91, true, { c: 0x17191c }); flat(1.99, 1.12, 0.94, false, { c: 0x2c2f33 }); flat(1.98, 0.75, 0.10, false, { c: 0xffd9a0, l: LAMP });
  for (const s of [-1, 1]) B.box(2.0, 0.07, 0.42, 0, y0 + 0.44, s * 0.68, { c: 0x3a3026 }).box(2.0, 0.40, 0.05, 0, y0 + 0.52, s * 0.90, { c: 0x26282b });
  // the hanger: a frame on the roof, a swan-neck past the rope, the grip with its rollers and springs
  for (const z of [-0.42, 0.42]) B.tube([0, y0 + 2.27, z], [0, -2.22, z], 0.055, DARK, 7);
  B.box(0.17, 0.17, 1.14, 0, -2.30, 0, ROOF);
  const neck = [[0, -2.16], [0.15, -2.04], [0.34, -1.74], [0.44, -1.32], [0.44, -0.86], [0.36, -0.44], [0.20, -0.16]];
  neck.slice(1).forEach((p, i) => B.tube([...neck[i], 0], [...p, 0], 0.088 - 0.004 * i, ROOF, 8, 0.084 - 0.004 * i));
  B.box(0.34, 0.24, 0.62, 0.15, -0.27, 0, ROOF).box(0.13, 0.15, 1.16, 0.20, -0.12, 0, STEEL).tube([0.31, -0.10, -0.40], [0.31, -0.10, 0.40], 0.062, STEEL, 8);
  for (const z of [-0.52, -0.33, 0.33, 0.52]) B.tube([0.10, 0.05, z], [0.24, 0.05, z], 0.085, DARK, 8);
  // baskets for the skis, one to a door leaf
  for (const z of [-0.42, 0.42]) {
    B.box(0.13, 0.20, 0.60, 1.26, y0 + 0.20, z, { c: 0x565b60, f: 0.10 }).box(0.05, 0.05, 0.60, 1.31, y0 + 1.10, z, DARK);
    for (let k = -2; k < 3; k++) B.box(0.02, 0.21, 0.025, 1.325, y0 + 0.195, z + k * 0.145, DARK);
  }
  return { body: B.geometry(), panes: G.geometry() };
}

// ---------- six people on their way up, and their skis outside the doors ----------
function load() {
  const B = new Builder(), y0 = -FLOOR, coats = [0x2c4a66, 0x9a3322, 0x3c4a3c, 0x2b2e34, 0xb5893a, 0x553a50], hats = [0xd8d5cf, 0x24272c, 0xc9c5bd, 0x6d2a22, 0x2b3a4c, 0xe0ddd6];
  const shape = (x, z, rows, s, k = 2.4) => B.at(new THREE.Matrix4().makeTranslation(x, y0, z)).loft(rows.map(([y, a, b]) => ({ y, x: a, z: b })), 8, k, () => s).at(null);
  [[-0.74, -1], [-0.16, -1], [0.62, -1], [-0.52, 1], [0.20, 1], [0.78, 1]].forEach(([x, s], i) => {
    const h = [0, 0.04, -0.03, 0.05, -0.02, 0.02][i], coat = { c: coats[i] };
    shape(x, s * 0.70, [[0.50, 0.17, 0.12], [0.62, 0.20, 0.14], [0.98 + h, 0.225, 0.13], [1.09 + h, 0.15, 0.09], [1.14 + h, 0.06, 0.06]], coat);
    shape(x, s * 0.66, [[1.12 + h, 0.05, 0.05], [1.18 + h, 0.105, 0.115], [1.28 + h, 0.125, 0.14], [1.37 + h, 0.095, 0.11], [1.41 + h, 0, 0]], { c: hats[i], f: 0.05 }, 2);
    B.box(0.34, 0.15, 0.46, x, y0 + 0.50, s * 0.46, { c: 0x24262b }).box(0.30, 0.38, 0.15, x, y0 + 0.13, s * 0.26, { c: 0x1c1e22 });
  });
  const ski = [0xd2502a, 0xd8d5cf, 0x222831, 0x174b52, 0xc9a23a, 0x8d2f3f, 0x3f6d9e, 0x2a2d33];
  for (const z of [-0.42, 0.42]) for (let k = 0; k < 4; k++) {
    const s = { c: ski[k + (z > 0 ? 4 : 0)], f: 0.05 }, len = 1.42 + 0.06 * ((k * 3) % 4), zz = z + (k - 1.5) * 0.145, lean = [0.05, -0.03, 0.02, -0.05][k];
    B.box(0.016, len, 0.085, 1.27, y0 + 0.28, zz, s, 0, lean, 0.02).box(0.016, 0.17, 0.080, 1.27 - 0.02 * len, y0 + 0.28 + len * 0.995, zz + lean * len, s, 0, lean, -0.32);
  }
  return B.geometry();
}

// ---------- a cabin more than 170 m away ----------
function distant() {
  const B = new Builder(), y0 = -FLOOR, glazed = { c: 0x141a21, f: 0.10 };
  const rings = [[0, 0.86, 0.72], [0.12, 1.09, 0.92], [0.34, 1.16, 0.975], [1.20, 1.25, 1.05], [1.98, 1.14, 0.96], [2.07, 1.09, 0.92], [2.31, 0, 0]].map(([y, x, z]) => ({ y: y0 + y, x, z }));
  B.loft(rings, 16, 5, (j, i) => (j < 1 ? DARK : j === 1 || j === 4 ? RED : j === 5 ? ROOF : i % 4 === 1 ? RED : glazed));
  return B.tube([0, y0 + 2.27, 0], [0.42, -1.3, 0], 0.09, ROOF, 5).tube([0.42, -1.3, 0], [0.18, -0.1, 0], 0.09, ROOF, 5).box(0.34, 0.30, 1.0, 0.15, -0.27, 0, STEEL).geometry();
}

// ---------- a tower: the origin is the snow, the ropes lie LIFT.towerH above it ----------
function tower() {
  const steel = { c: 0x8f959b, f: 0.16 }, dark = { c: 0x34383d, f: 0.06 }, h = LIFT.towerH;
  const B = new Builder().tube([0, -1.2, 0], [0, h + 0.4, 0], 0.42, steel, 14, 0.29).tube([0, -1.2, 0], [0, 0.35, 0], 0.62, { c: 0x8a857d, l: STONE }, 14);
  B.box(ARM * 2 + 1.0, 0.42, 0.36, 0, h - 1.05, 0, steel);
  for (const s of [-1, 1]) {
    // the sheave train: eight rubber-lined wheels under the rope on a rocking beam, 5.75 m long
    B.box(0.10, 0.30, 5.9, s * ARM - 0.12, h - 0.62, 0, dark).box(0.10, 0.30, 5.9, s * ARM + 0.12, h - 0.62, 0, dark);
    for (let k = 0; k < 8; k++) {
      const z = (k - 3.5) * 0.75;
      B.tube([s * ARM - 0.07, h - 0.29, z], [s * ARM + 0.07, h - 0.29, z], 0.25, { c: 0x4a4e53, f: 0.08 }, 12);
    }
    // catwalk with its railing
    B.box(0.62, 0.05, 6.1, s * (ARM + 0.62), h - 0.78, 0, dark);
    for (const z of [-3, -1, 1, 3]) B.tube([s * (ARM + 0.92), h - 0.75, z], [s * (ARM + 0.92), h + 0.35, z], 0.022, steel, 5, 0.022, false);
    for (const y of [-0.2, 0.35]) B.tube([s * (ARM + 0.92), h + y, -3.05], [s * (ARM + 0.92), h + y, 3.05], 0.02, steel, 5, 0.02, false);
    B.tube([s * ARM, h - 0.9, 0], [s * ARM, h + 1.55, 0], 0.07, steel, 6);
  }
  B.box(ARM * 2 + 0.6, 0.16, 0.16, 0, h + 1.5, 0, steel);
  // ladder in its cage, facing uphill
  for (const x of [-0.2, 0.2]) B.tube([x, 0.6, 0.52], [x, h - 0.9, 0.42], 0.018, steel, 4, 0.018, false);
  for (let y = 0.9; y < h - 1; y += 0.6) B.tube([-0.2, y, 0.51], [0.2, y, 0.51], 0.012, steel, 4, 0.012, false);
  return B.geometry();
}

// ---------- the summit station: the origin is its platform, the ropes leave toward −z at 5.6 m ----------
function station() {
  const B = new Builder(), steel = { c: 0x2b2f34, f: 0.05 }, larch = { c: 0x8a7867, l: WOOD }, wall = { c: 0x8c877e, l: STONE };
  const W = 7.2, z0 = -14, z1 = 15;
  B.box(W * 2 + 1.6, 13, z1 - z0 + 3, 0, -13, (z0 + z1) / 2, wall);                            // terrace on its stone base
  B.box(1.1, 5.9, 11, -W + 0.55, 0, z1 - 6, wall).box(W * 2, 5.9, 1.0, 0, 0, z1 - 0.5, larch);    // wall toward the hill
  B.box(0.35, 5.9, 12, W - 0.2, 0, z1 - 6.4, larch);
  for (let i = 0; i < 12; i++) B.box(0.10, 5.9, 0.12, W + 0.02, 0, z1 - 0.8 - i * 1.02, { c: 0x9c8874, l: WOOD });    // slats
  for (const s of [-1, 1]) for (const z of [-12, -5, 2]) {
    B.box(0.42, 6.2, 0.62, s * (W - 0.3), 0, z, steel);
    if (z < 0) B.box(0.10, 0.10, 6.4, s * (W - 0.3), 1.05, z + 3.5, steel).box(0.10, 0.10, 6.4, s * (W - 0.3), 0.55, z + 3.5, steel);
  }
  // glazing toward the piste, lit from inside
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) B.window(1.15, 1.5, W + 0.02, 0.7 + k * 1.68, -4.4 + i * 1.22, Math.PI / 2, (i * 3 + k) % 4, 0x24282c);
  // the roof: a folded plate, rising toward the valley, half a metre of snow on it
  const roof = [[-W - 2.2, 6.1], [0, 6.9], [W + 2.2, 6.1], [W + 2.2, 6.6], [0, 7.5], [-W - 2.2, 6.6]];
  const snow = [[-W - 1.9, 6.62], [0, 7.4], [W + 1.9, 6.62], [W + 2.0, 6.9], [W + 1.7, 7.15], [0.6, 8.0], [-0.6, 8.0], [-W - 1.7, 7.15], [-W - 2.0, 6.9]];
  const tilt = new THREE.Matrix4().makeRotationX(0.055);
  B.at(tilt).extrude(roof, z0 - 4.5, z1 + 1.5, steel).extrude(snow, z0 - 4.0, z1 + 1.1, { c: 0xf0f3f7 }, true);
  for (let i = 0; i < 11; i++) B.box(W * 2 + 3.6, 0.05, 0.16, 0, 6.05, z0 - 4 + i * 1.6, { c: 0xa08a72, l: WOOD });
  B.at(null);
  // the bullwheel, 6.1 m across, spokes and all, and the beam it hangs from
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * 6.28319, b = (i + 1) / 28 * 6.28319, R = 3.05;
    B.tube([Math.cos(a) * R, 5.6, 4 + Math.sin(a) * R], [Math.cos(b) * R, 5.6, 4 + Math.sin(b) * R], 0.10, { c: 0xa8291f, f: 0.05 }, 6, 0.10, false);
    if (i % 4 === 0) B.tube([0, 5.62, 4], [Math.cos(a) * R, 5.6, 4 + Math.sin(a) * R], 0.07, { c: 0xa8291f, f: 0.05 }, 6);
  }
  B.tube([0, 4.9, 4], [0, 6.4, 4], 0.35, steel, 12).box(1.0, 0.55, 14, 0, 6.0, 0, steel);
  for (const s of [-1, 1]) {
    B.box(0.30, 0.45, 17, s * ARM, 5.95, -4.5, steel);
    for (let k = 0; k < 14; k++) B.tube([s * ARM - 0.06, 5.32, -12 + k * 1.05], [s * ARM + 0.06, 5.32, -12 + k * 1.05], 0.24, { c: 0x4a4e53, f: 0.08 }, 10);
  }
  for (const [x, z] of [[-4, -8], [4, -8], [-4, 1], [4, 1], [0, -3]]) B.box(0.5, 0.06, 0.5, x, 5.7, z, { c: 0xffd9a0, l: LAMP });
  return B.geometry();
}
