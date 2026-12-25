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

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4();

export class Lift {
  constructor(scene) {
    this.scene = scene;
    this.k0 = -1;                         // index of the first tower standing
    this.top = new Float64Array(TOWERS);  // rope height at each standing tower
    this.towers = [];                     // for near()
    const still = builtMaterial({ shade: true }), moving = builtMaterial({ bare: true, shade: true });
    this.pylons = new Flock(scene, tower(), still, TOWERS);
    this.pylonAt = Array.from({ length: TOWERS }, () => this.pylons.add(_m.identity()));
    this.cabins = new Flock(scene, cabin(), moving, 40);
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
    // cabins ride down on the near rope and up on the far one
    const gap = LIFT.cabinGap, zTop = k0 === 0 ? MOUTH - 2 : liftTowerZ(k0), zEnd = liftTowerZ(k0 + TOWERS - 1);
    let n = 0;
    for (const side of [-1, 1]) {
      const off = (((ctx.time * LIFT.speed * -side) % gap) + gap) % gap;
      for (let z = Math.floor((zTop - off) / gap) * gap + off; z > zEnd; z -= gap) {
        const swing = 0.012 * Math.sin(ctx.time * 1.1 + z * 0.01 + side);
        _m.makeRotationZ(swing).setPosition(LIFT.x + side * ARM, this.ropeY(z), z);
        if (n < this.cabins.who.length) this.cabins.set(this.cabins.who[n], _m); else if (!this.cabins.add(_m)) break;
        n++;
      }
    }
    while (this.cabins.who.length > n) this.cabins.remove(this.cabins.who[this.cabins.who.length - 1]);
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

// ---------- a cabin: the origin is the rope, right above its middle ----------
function cabin() {
  const red = { c: 0xb02a20, f: 0.05 }, dark = { c: 0x1d2024, f: 0.06 }, steel = { c: 0x7d8287, f: 0.18 };
  const B = new Builder(), y0 = -FLOOR;
  // body: 2.50 m across the rope, 2.10 m along it, 2.35 m high, corners rounded to about 35 cm
  const rings = [[0, 0.80, 0.68], [0.10, 1.05, 0.88], [0.45, 1.22, 1.02], [0.52, 1.24, 1.04], [1.35, 1.25, 1.05], [1.95, 1.16, 0.98], [2.05, 1.13, 0.95], [2.24, 0.98, 0.82], [2.34, 0.66, 0.55], [2.36, 0, 0]]
    .map(([y, x, z]) => ({ y: y0 + y, x, z }));
  const N = 24, glazed = { c: 0x0d1013, f: 0.10 };
  B.loft(rings, N, 5, (j, i) => {
    const post = i % 6 === 2 || i % 6 === 3 || (i % 12 === 11 && i < 12);         // corner posts, and the split between the doors
    if (j < 2) return dark;
    if (j < 3) return red;
    if (j < 6) return post ? red : glazed;
    return j < 7 ? red : { c: 0x3a3d42, f: 0.05 };
  });
  B.tri(V(-0.5, y0, 0.5), V(-0.5, y0, -0.5), V(0.5, y0, 0), dark);
  // people inside, as shapes behind the glass
  // hanger: two arms up from the roof to a cranked beam, then to the grip on the rope
  B.tube([0.38, y0 + 2.30, 0], [0.38, -1.75, 0], 0.055, dark, 8).tube([-0.38, y0 + 2.30, 0], [-0.38, -1.75, 0], 0.055, dark, 8);
  B.box(0.98, 0.16, 0.16, 0, -1.83, 0, dark);
  B.tube([0, -1.75, 0], [0.34, -1.05, 0], 0.075, dark, 8).tube([0.34, -1.05, 0], [0.30, -0.22, 0], 0.075, dark, 8);
  B.box(0.42, 0.34, 0.95, 0.12, -0.30, 0, steel);
  for (const z of [-0.36, 0.36]) B.tube([0.30, 0.02, z], [0.38, 0.02, z], 0.11, dark, 10);
  // ski racks on the door leaves, half full
  const ski = [0x174b52, 0xd8d5cf, 0x222831, 0xb9a53a, 0x8d2f3f, 0x3f6d9e];
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) {
    B.box(0.15, 0.24, 0.55, s * 1.31, y0 + 0.28, z, dark);
    for (let k = 0; k < 3; k++) {
      const c = ski[(k + (s > 0 ? 3 : 0) + (z > 0 ? 1 : 0)) % 6], len = 1.55 + 0.07 * k;
      B.box(0.012, len, 0.085, s * (1.29 + 0.03 * (k % 2)), y0 + 0.36, z + (k - 1) * 0.15, { c, f: 0.05 }, 0, 0, s * 0.02);
    }
  }
  return B.geometry();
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
  // two cabins waiting at the platform
  return B.geometry();
}
