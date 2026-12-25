// ─────────────────────────────────────────────────────────────
// world — the island: height field, biomes, goo corruption,
// water, sky + day cycle, instanced scenery, colliders, minimap
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { WORLD, POI, NESTS, CARD_SPOTS } from './config.js';
import { clamp, lerp, smooth, fbm, noise2, mulberry32, dist2, TAU } from './util.js';
import { Geo, MAT } from './geo.js';
import * as Models from './models.js';

const { SIZE, N } = WORLD;
const CELL = SIZE / N, HALF = SIZE / 2, NV = N + 1;
const H = new Float32Array(NV * NV);

export const LAKES = [
  { x: -94, z: -14, r: 27, level: 0 },
  { x: -248, z: 64, r: 23, level: 0 },
];

// ---------- height field ----------
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

function naturalHeight(x, z) {
  const d = Math.hypot(x, z);
  const cd = dist2(x, z, POI.crater[0], POI.crater[1]);
  const md = dist2(x, z, POI.mountain[0], POI.mountain[1]);

  // island mask (1 inland → 0 open sea), with a wobbly coast
  const wob = (fbm(x * 0.006 + 11.3, z * 0.006 - 4.2, 3) - 0.5) * 90;
  let m = 1 - smooth(WORLD.RADIUS - 85, WORLD.RADIUS, d + wob);
  m = Math.max(m, 1 - smooth(108, 132, cd), 1 - smooth(130, 172, md));

  // rolling base
  let h = 5 + fbm(x * 0.007 + 3.1, z * 0.007 + 8.7, 4) * 15;

  // woods: lumpy
  const fw = 1 - smooth(110, 230, dist2(x, z, -240, 10));
  h += fw * (fbm(x * 0.021, z * 0.021, 3) - 0.42) * 15;

  // dunes + mesas
  const dw = 1 - smooth(110, 215, dist2(x, z, 270, -40));
  const dune = Math.sin(x * 0.05 + fbm(x * 0.011, z * 0.011, 2) * 7) * 2.2;
  const mn = fbm(x * 0.013 + 40, z * 0.013 + 17, 3);
  const mesa = smooth(0.55, 0.585, mn) * 15 + smooth(0.66, 0.69, mn) * 9;
  h += dw * (dune + mesa);

  // the mountain
  const ridge = 1 - Math.abs(fbm(x * 0.013 + 7, z * 0.013 + 3, 4) * 2 - 1);
  h += 84 * Math.exp(-(md * md) / (2 * 92 * 92)) * (0.74 + 0.38 * ridge);

  // goo crater: ring wall with a gate on the north side
  const rim = Math.exp(-Math.pow((cd - 80) / 15, 2)) * 27;
  const ang = Math.atan2(x - POI.crater[0], -(z - POI.crater[1]));
  const gate = 1 - smooth(0.2, 0.42, Math.abs(ang));
  h += rim * (1 - gate);
  h = lerp(h, 5.5, 1 - smooth(52, 76, cd));
  h = lerp(h, 6, gate * (1 - smooth(70, 120, cd)) * 0.9);

  return lerp(-10, h, m);
}

const STAMPS = [];
function buildStamps() {
  STAMPS.push({ kind: 'c', x: POI.base[0], z: POI.base[1], r: 52, f: 36, h: 8 });
  STAMPS.push({ kind: 's', a: POI.runway[0], b: POI.runway[1], r: 12, f: 18, h: 8 });
  for (const n of NESTS) {
    const peak = n.id === 's2';
    STAMPS.push({ kind: 'c', x: n.pos[0], z: n.pos[1], r: peak ? 20 : 15, f: peak ? 26 : 20, h: peak ? 76 : Math.max(4, naturalHeight(n.pos[0], n.pos[1])) });
  }
  for (const c of CARD_SPOTS) if (c.pos && c.tower) STAMPS.push({ kind: 'c', x: c.pos[0], z: c.pos[1], r: 6, f: 9, h: Math.max(4, naturalHeight(c.pos[0], c.pos[1])) });
}

function finalHeight(x, z) {
  let h = naturalHeight(x, z);
  for (const s of STAMPS) {
    const d = s.kind === 'c' ? dist2(x, z, s.x, s.z) : segDist(x, z, s.a, s.b);
    if (d < s.r + s.f) h = lerp(h, s.h, 1 - smooth(s.r, s.r + s.f, d));
  }
  for (const l of LAKES) {
    const d = dist2(x, z, l.x, l.z);
    if (d < l.r + 26) {
      h = lerp(h, l.level + 1.1, 1 - smooth(l.r + 4, l.r + 26, d));
      h = lerp(h, l.level - 3.2, 1 - smooth(l.r * 0.35, l.r + 2, d));
    }
  }
  return h;
}

export function heightAt(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, N - 0.0001), gz = clamp((z + HALF) / CELL, 0, N - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const i = iz * NV + ix;
  const h00 = H[i], h10 = H[i + 1], h01 = H[i + NV], h11 = H[i + NV + 1];
  if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
export function normalAt(x, z, out) {
  const e = 1.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}
/** water surface height at a spot (sea and lakes share level 0) */
export const waterLevel = () => 0;

// ---------- zones ----------
const SEEDS = [['forest', -240, 10], ['desert', 270, -40], ['snow', 0, -270], ['meadow', 0, 60], ['meadow', -150, 230], ['meadow', 170, 220], ['meadow', 40, -90]];
export function zoneAt(x, z) {
  if (dist2(x, z, POI.crater[0], POI.crater[1]) < 104) return 'crater';
  if (dist2(x, z, POI.base[0], POI.base[1]) < 88) return 'home';
  const jx = x + (noise2(x * 0.02, z * 0.02) - 0.5) * 50, jz = z + (noise2(x * 0.02 + 50, z * 0.02 + 50) - 0.5) * 50;
  let best = 'meadow', bd = 1e9;
  for (const s of SEEDS) { const d = dist2(jx, jz, s[1], s[2]); if (d < bd) { bd = d; best = s[0]; } }
  return best;
}

// ---------- palette ----------
const C = (hex) => new THREE.Color(hex);
const PAL = {
  meadow: [C(0x6fd14c), C(0x93e15e)], home: [C(0x7ad856), C(0x9be866)],
  forest: [C(0x2f9457), C(0x49b565)], desert: [C(0xf2c877), C(0xe6ad5c)],
  snow: [C(0xeef5ff), C(0xd4e6fa)], crater: [C(0x66597d), C(0x7d6d96)],
  sand: C(0xf7e4ad), wet: C(0xd9cf96), sea: C(0x86b9a8),
  rock: C(0x8d93a0), rockDesert: C(0xcb7445), rockSnow: C(0x9eabc4), mesaTop: C(0xdd8a4f),
  tundra: C(0x9cc9a8), path: C(0xe6c48c), asphalt: C(0x4b5468),
  goo: [C(0x7a35d6), C(0x5a22b0)], cleanCrater: [C(0x7ad856), C(0x93e15e)],
};
const PATHS = [
  [[0, 58], [0, 74], [-10, 100]],
  [[4, 20], [30, -40], [62, -78]],
  [[-40, 40], [-110, 50], [-150, 56], [-192, -20]],
  [[50, 60], [110, 30], [190, 4], [222, -96]],
  [[0, 90], [-6, 150], [0, 214]],
  [[-20, 0], [-40, -90], [-70, -160], [-96, -200]],
];

// ─────────────────────────────────────────────────────────────
export class World {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.detail = opts.detail ?? 1;           // scenery density multiplier
    this.time = 0.06;                          // day cycle 0..1
    this.dayLength = 540;
    this.colliders = new Map();
    this.props = [];                           // instanced sector meshes for distance culling
    this.nestFade = {};                        // nest id → 0..1 corruption strength
    this.craterGoo = 1;
    for (const n of NESTS) this.nestFade[n.id] = 1;
    this.poi = { cards: {}, towers: [] };

    buildStamps();
    for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) H[iz * NV + ix] = finalHeight(ix * CELL - HALF, iz * CELL - HALF);

    this._resolvePoi();
    this._buildTerrain();
    this._buildWater();
    this._buildSky();
    this._buildLights();
    this._buildScenery();
    this._buildStructures();
    this._buildMap();
  }

  // ---------- POIs that depend on the height field ----------
  _resolvePoi() {
    for (const c of CARD_SPOTS) {
      let x, z;
      if (c.pos) { [x, z] = c.pos; } else {
        // walk outward along an angle until we reach the beach
        const ca = Math.cos(c.beach), sa = Math.sin(c.beach);
        let r = 250; x = ca * r; z = sa * r;
        while (r < 480 && heightAt(ca * (r + 6), sa * (r + 6)) > 2.2) { r += 3; x = ca * r; z = sa * r; }
        c.resolved = [x, z];
      }
      this.poi.cards[c.card] = new THREE.Vector3(x, heightAt(x, z), z);
      if (c.tower) this.poi.towers.push({ x, z, card: c.card });
    }
  }

  // ---------- terrain ----------
  _vertexBase(ix, iz, out) {
    const x = ix * CELL - HALF, z = iz * CELL - HALF, h = H[iz * NV + ix];
    const zone = this._zoneGrid[iz * NV + ix];
    const n = fbm(x * 0.05, z * 0.05, 2);
    const pal = PAL[zone];
    out.copy(pal[0]).lerp(pal[1], n);
    return { x, z, h, zone, n };
  }

  _buildTerrain() {
    const pos = new Float32Array(NV * NV * 3);
    const col = new Float32Array(NV * NV * 3);
    this.baseCol = new Float32Array(NV * NV * 3);
    this._zoneGrid = new Array(NV * NV);
    const tmp = new THREE.Color(), nrm = new THREE.Vector3();

    for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
      const i = iz * NV + ix, x = ix * CELL - HALF, z = iz * CELL - HALF;
      pos[i * 3] = x; pos[i * 3 + 1] = H[i]; pos[i * 3 + 2] = z;
      this._zoneGrid[i] = zoneAt(x, z);
    }
    // zone colour, then blur so biomes melt into each other
    let zc = new Float32Array(NV * NV * 3);
    for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
      this._vertexBase(ix, iz, tmp);
      const i = (iz * NV + ix) * 3; zc[i] = tmp.r; zc[i + 1] = tmp.g; zc[i + 2] = tmp.b;
    }
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(zc.length);
      for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
        let r = 0, g = 0, b = 0, c = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx > N || jz > N) continue;
          const j = (jz * NV + jx) * 3; r += zc[j]; g += zc[j + 1]; b += zc[j + 2]; c++;
        }
        const i = (iz * NV + ix) * 3; o[i] = r / c; o[i + 1] = g / c; o[i + 2] = b / c;
      }
      zc = o;
    }
    // overrides: beach, rock, snow line, mesa tops, paths, runway
    for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
      const i = iz * NV + ix, x = ix * CELL - HALF, z = iz * CELL - HALF, h = H[i];
      const zone = this._zoneGrid[i];
      tmp.setRGB(zc[i * 3], zc[i * 3 + 1], zc[i * 3 + 2]);
      normalAt(x, z, nrm);
      if (zone === 'snow') tmp.lerp(PAL.tundra, 1 - smooth(14, 30, h));
      else if (h > 44) tmp.lerp(PAL.snow[0], smooth(44, 54, h));
      if (zone === 'desert' && h > 24) tmp.lerp(PAL.mesaTop, smooth(24, 30, h) * 0.8);
      const steep = 1 - smooth(0.74, 0.88, nrm.y);
      if (steep > 0) tmp.lerp(zone === 'desert' ? PAL.rockDesert : zone === 'snow' ? PAL.rockSnow : PAL.rock, steep);
      if (zone !== 'crater') tmp.lerp(PAL.sand, 1 - smooth(1.6, 3.4, h));
      if (h < 0.6) tmp.lerp(PAL.wet, 1 - smooth(-0.6, 0.6, h));
      if (h < -1) tmp.lerp(PAL.sea, smooth(-1, -7, h));
      let pd = 99;
      for (const p of PATHS) for (let k = 0; k < p.length - 1; k++) pd = Math.min(pd, segDist(x, z, p[k], p[k + 1]));
      if (h > 1.5) tmp.lerp(PAL.path, (1 - smooth(1.5, 5, pd)) * 0.85);
      const rd = segDist(x, z, POI.runway[0], POI.runway[1]);
      tmp.lerp(PAL.asphalt, 1 - smooth(6.5, 9, rd));
      const j = 1 + (noise2(x * 0.9, z * 0.9) - 0.5) * 0.09;
      this.baseCol[i * 3] = tmp.r * j; this.baseCol[i * 3 + 1] = tmp.g * j; this.baseCol[i * 3 + 2] = tmp.b * j;
    }
    this.gridCol = col;
    col.set(this.baseCol);

    // Faceted look without derivative tricks: each chunk owns un-indexed triangles
    // with true face normals, and every triangle gets one flat colour.
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.terrain = new THREE.Group();
    this.chunks = [];
    const CH = World.CH, per = N / CH;
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), fn = new THREE.Vector3();
    for (let cz = 0; cz < CH; cz++) for (let cx = 0; cx < CH; cx++) {
      const P = new Float32Array(per * per * 18), Nn = new Float32Array(per * per * 18), Cc = new Float32Array(per * per * 18);
      let k = 0, lo = 1e9, hi = -1e9;
      for (let iz = cz * per; iz < (cz + 1) * per; iz++) for (let ix = cx * per; ix < (cx + 1) * per; ix++) {
        const a = iz * NV + ix, b = a + 1, c = a + NV, d = c + 1;
        for (const tri of [[a, c, b], [b, c, d]]) {
          va.fromArray(pos, tri[0] * 3); vb.fromArray(pos, tri[1] * 3); vc.fromArray(pos, tri[2] * 3);
          fn.subVectors(vb, va).cross(vc.sub(va)).normalize();
          for (const vi of tri) {
            P[k] = pos[vi * 3]; P[k + 1] = pos[vi * 3 + 1]; P[k + 2] = pos[vi * 3 + 2];
            Nn[k] = fn.x; Nn[k + 1] = fn.y; Nn[k + 2] = fn.z; k += 3;
          }
        }
        lo = Math.min(lo, H[a], H[d]); hi = Math.max(hi, H[a], H[d]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
      const ca = new THREE.BufferAttribute(Cc, 3);
      g.setAttribute('color', ca);
      const w = per * CELL;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((cx + 0.5) * w - HALF, (lo + hi) / 2, (cz + 0.5) * w - HALF), Math.hypot(w * 0.71, (hi - lo) / 2 + 4));
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      this.terrain.add(m);
      this.chunks.push(ca);
    }
    this.scene.add(this.terrain);
    this.recolor();
  }

  /** copy grid colours onto the flat-shaded faces of the cells in a grid rectangle */
  _paintFaces(x0, x1, z0, z1) {
    const col = this.gridCol, CH = World.CH, per = N / CH;
    x0 = clamp(x0, 0, N - 1); x1 = clamp(x1, 0, N - 1); z0 = clamp(z0, 0, N - 1); z1 = clamp(z1, 0, N - 1);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const ci = Math.floor(iz / per) * CH + Math.floor(ix / per);
      const attr = this.chunks[ci], arr = attr.array;
      let o = ((iz % per) * per + (ix % per)) * 18;
      const a = (iz * NV + ix) * 3, b = a + 3, c = a + NV * 3, d = c + 3;
      const r1 = (col[a] + col[c] + col[b]) / 3, g1 = (col[a + 1] + col[c + 1] + col[b + 1]) / 3, b1 = (col[a + 2] + col[c + 2] + col[b + 2]) / 3;
      const r2 = (col[b] + col[c] + col[d]) / 3, g2 = (col[b + 1] + col[c + 1] + col[d + 1]) / 3, b2 = (col[b + 2] + col[c + 2] + col[d + 2]) / 3;
      for (let v = 0; v < 3; v++) { arr[o++] = r1; arr[o++] = g1; arr[o++] = b1; }
      for (let v = 0; v < 3; v++) { arr[o++] = r2; arr[o++] = g2; arr[o++] = b2; }
      attr.needsUpdate = true;
    }
  }

  /** recompute corrupted colours. With (x,z,r) only touches that disc. */
  recolor(x, z, r) {
    const col = this.gridCol, base = this.baseCol;
    let x0 = 0, x1 = N, z0 = 0, z1 = N;
    if (x !== undefined) {
      x0 = clamp(Math.floor((x - r + HALF) / CELL), 0, N); x1 = clamp(Math.ceil((x + r + HALF) / CELL), 0, N);
      z0 = clamp(Math.floor((z - r + HALF) / CELL), 0, N); z1 = clamp(Math.ceil((z + r + HALF) / CELL), 0, N);
    }
    const goo = new THREE.Color(), cc = new THREE.Color();
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const i = iz * NV + ix, vx = ix * CELL - HALF, vz = iz * CELL - HALF;
      let g = 0;
      for (const n of NESTS) {
        const f = this.nestFade[n.id]; if (f <= 0) continue;
        const d = dist2(vx, vz, n.pos[0], n.pos[1]);
        if (d < 50) g = Math.max(g, (1 - smooth(16, 50, d + (noise2(vx * 0.1, vz * 0.1) - 0.5) * 16)) * f);
      }
      let r0 = base[i * 3], g0 = base[i * 3 + 1], b0 = base[i * 3 + 2];
      if (this._zoneGrid[i] === 'crater' && H[i] > 0.5) {
        // the crater heals to bright grass once the king is gone
        const n = noise2(vx * 0.07, vz * 0.07);
        cc.copy(PAL.cleanCrater[0]).lerp(PAL.cleanCrater[1], n);
        const k = (1 - this.craterGoo) * (1 - smooth(60, 78, dist2(vx, vz, POI.crater[0], POI.crater[1])));
        r0 = lerp(r0, cc.r, k); g0 = lerp(g0, cc.g, k); b0 = lerp(b0, cc.b, k);
        g = Math.max(g, this.craterGoo * (1 - smooth(30, 62, dist2(vx, vz, POI.crater[0], POI.crater[1]))) * 0.8);
      }
      if (g > 0 && H[i] > -0.5) {
        goo.copy(PAL.goo[0]).lerp(PAL.goo[1], noise2(vx * 0.13 + 9, vz * 0.13));
        const k = g * 0.9;
        col[i * 3] = lerp(r0, goo.r, k); col[i * 3 + 1] = lerp(g0, goo.g, k); col[i * 3 + 2] = lerp(b0, goo.b, k);
      } else { col[i * 3] = r0; col[i * 3 + 1] = g0; col[i * 3 + 2] = b0; }
    }
    this._paintFaces(x0 - 1, x1, z0 - 1, z1);
  }

  // ---------- water ----------
  _buildWater() {
    const data = new Uint8Array(NV * NV * 4);
    for (let i = 0; i < NV * NV; i++) { data[i * 4] = clamp((H[i] + 20) / 40, 0, 1) * 255; data[i * 4 + 3] = 255; }
    const tex = new THREE.DataTexture(data, NV, NV, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.heightTex = tex;
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uH: { value: tex }, uT: { value: 0 }, uCam: { value: new THREE.Vector3() },
        uDeep: { value: new THREE.Color(0x1273c4) }, uShallow: { value: new THREE.Color(0x4fe3d8) },
        uSky: { value: new THREE.Color(0xa9dcff) }, uFog: { value: new THREE.Color(0xbfe4ff) },
        uFogNear: { value: 120 }, uFogFar: { value: 560 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vW; uniform sampler2D uH; uniform float uT, uFogNear, uFogFar;
        uniform vec3 uCam, uDeep, uShallow, uSky, uFog, uSun;
        void main(){
          vec2 uv = (vW.xz + ${HALF.toFixed(1)}) / ${SIZE.toFixed(1)};
          float h = -10.0;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) h = texture2D(uH, uv).r * 40.0 - 20.0;
          float depth = clamp(-h / 6.0, 0.0, 1.0);
          vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 1.0, depth));
          float w1 = sin(vW.x*0.33 + uT*1.3 + sin(vW.z*0.21 + uT*0.7)*2.0) * sin(vW.z*0.29 - uT*1.1 + sin(vW.x*0.17)*2.0);
          float w2 = sin(vW.x*1.1 - uT*2.1) * sin(vW.z*1.3 + uT*1.7);
          float dcam = distance(uCam, vW); float nearK = 1.0 - smoothstep(40.0, 160.0, dcam);
          w2 *= nearK; col += w1*0.04*(0.35 + 0.65*nearK) + w2*0.015;
          vec3 V = normalize(uCam - vW);
          vec3 Nw = normalize(vec3(w1*0.12 + w2*0.08, 1.0, w2*0.12 - w1*0.06));
          float fr = pow(1.0 - max(dot(V, Nw), 0.0), 3.0);
          col = mix(col, uSky, fr*0.6);
          float spec = pow(max(dot(reflect(-uSun, Nw), V), 0.0), 90.0);
          col += spec * 0.7 * (0.3 + 0.7*nearK);
          float edge = -h + sin(uT*1.6 + vW.x*0.35 + vW.z*0.28)*0.22;
          float foam = (1.0 - smoothstep(0.15, 0.75, edge)) * step(-0.25, edge);
          foam += (1.0 - smoothstep(0.0, 0.12, abs(edge - 1.25 - sin(uT*0.9)*0.25))) * 0.45;
          col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0)*0.85);
          float a = mix(0.62, 0.93, depth) + foam*0.3;
          col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dcam));
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000, 1, 1).rotateX(-Math.PI / 2), this.waterMat);
    water.position.y = 0; water.renderOrder = 2;
    this.scene.add(water);
  }

  // ---------- sky ----------
  _buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uStars: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vDir; uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uStars;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          vec3 c = mix(uHor, uTop, pow(clamp(d.y, 0.0, 1.0), 0.5));
          c = mix(c, uHor, 1.0 - smoothstep(-0.3, 0.0, d.y));
          float s = max(dot(d, uSunDir), 0.0);
          c += uSunCol * (smoothstep(0.9988, 0.9993, s) * 1.2 + pow(s, 28.0)*0.28 + pow(s, 6.0)*0.08);
          if (uStars > 0.01) {
            vec3 g = floor(d*140.0);
            float st = step(0.9965, hash(g)) * smoothstep(0.05, 0.3, d.y);
            c += st * uStars * (0.6 + 0.4*hash(g + 1.0));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    // clouds
    const g = new Geo();
    g.ball(9, 0xffffff, { p: [0, 0, 0], s: [1.6, 0.7, 1.1] }).ball(7, 0xffffff, { p: [10, 1, 2], s: [1.3, 0.7, 1] })
      .ball(6, 0xf2f6ff, { p: [-10, -1, -1], s: [1.4, 0.6, 1] }).ball(5, 0xffffff, { p: [3, 3, -3], s: [1.2, 0.8, 1] });
    const count = 34, rng = mulberry32(77);
    this.cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x8898b8, emissiveIntensity: 0.5 });
    this.clouds = new THREE.InstancedMesh(g.build(), this.cloudMat, count);
    this.cloudData = [];
    for (let i = 0; i < count; i++) this.cloudData.push({ x: (rng() - 0.5) * 1500, y: 120 + rng() * 70, z: (rng() - 0.5) * 1500, s: 1 + rng() * 1.8, v: 1.5 + rng() * 2 });
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe9ff, 0x7d9a5a, 1.5);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 2.6);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -58; sc.right = 58; sc.top = 58; sc.bottom = -58; sc.near = 1; sc.far = 400;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.5;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.scene.fog = new THREE.Fog(0xbfe4ff, 110, 560);
    this.sunDir = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
  }

  // ---------- colliders ----------
  addCollider(x, z, r, top = 1e9) {
    const c = { x, z, r, top };
    const x0 = Math.floor((x - r) / 16), x1 = Math.floor((x + r) / 16), z0 = Math.floor((z - r) / 16), z1 = Math.floor((z + r) / 16);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const k = (cx + 64) * 256 + (cz + 64);
      if (!this.colliders.has(k)) this.colliders.set(k, []);
      this.colliders.get(k).push(c);
    }
    return c;
  }
  removeCollider(c) {
    for (const list of this.colliders.values()) { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }
  }
  /** push a circle out of static obstacles. Mutates p (x,z). Returns true on contact. */
  collide(p, r, y = -1e9) {
    let hit = false;
    const x0 = Math.floor((p.x - r) / 16), x1 = Math.floor((p.x + r) / 16), z0 = Math.floor((p.z - r) / 16), z1 = Math.floor((p.z + r) / 16);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const list = this.colliders.get((cx + 64) * 256 + (cz + 64));
      if (!list) continue;
      for (const c of list) {
        if (y > c.top) continue;
        const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; p.x += dx * k; p.z += dz * k; hit = true; }
      }
    }
    return hit;
  }
  /** is a point inside any static obstacle? */
  blocked(x, y, z) {
    const list = this.colliders.get((Math.floor(x / 16) + 64) * 256 + (Math.floor(z / 16) + 64));
    if (!list) return false;
    for (const c of list) { if (y > c.top) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) return true; }
    return false;
  }

  /** march a ray against the terrain. Returns distance or -1. */
  rayGround(o, d, max = 300) {
    let t = 0, prev = 0;
    const step = 2.5;
    while (t < max) {
      t += step;
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < Math.max(heightAt(x, z), 0)) {
        let a = prev, b = t;
        for (let i = 0; i < 6; i++) { const m = (a + b) / 2; const mx = o.x + d.x * m, mz = o.z + d.z * m; if (o.y + d.y * m < Math.max(heightAt(mx, mz), 0)) b = m; else a = m; }
        return b;
      }
      prev = t;
    }
    return -1;
  }

  // ---------- scenery ----------
  _buildScenery() {
    const rng = mulberry32(20261225);
    const SECT = 4, sw = SIZE / SECT;
    const defs = {
      tree: { geo: Models.treeRound(), shadow: true },
      pine: { geo: Models.pine(false), shadow: true },
      snowpine: { geo: Models.pine(true), shadow: true },
      palm: { geo: Models.palm(), shadow: true },
      cactus: { geo: Models.cactus(), shadow: true },
      rock: { geo: Models.rock(), shadow: true },
      dead: { geo: Models.deadTree(), shadow: true },
      grass: { geo: Models.grassTuft(), shadow: false },
      flower: { geo: Models.flower(), shadow: false },
      shroom: { geo: Models.mushroom(), shadow: false },
      crystal: { geo: Models.crystal(), shadow: false, mat: MAT.glow },
    };
    const lists = {};
    for (const k in defs) lists[k] = Array.from({ length: SECT * SECT }, () => []);
    const put = (type, x, z, s, tint = 0xffffff, sink = 0) => {
      const sx = clamp(Math.floor((x + HALF) / sw), 0, SECT - 1), sz = clamp(Math.floor((z + HALF) / sw), 0, SECT - 1);
      lists[type][sz * SECT + sx].push({ x, y: heightAt(x, z) - sink, z, s, ry: rng() * TAU, tint });
    };
    const clearOf = (x, z) => {
      if (dist2(x, z, POI.base[0], POI.base[1]) < 60) return false;
      if (segDist(x, z, POI.runway[0], [POI.runway[1][0] + 40, POI.runway[1][1]]) < 20) return false;
      for (const n of NESTS) if (dist2(x, z, n.pos[0], n.pos[1]) < 19) return false;
      for (const t of this.poi.towers) if (dist2(x, z, t.x, t.z) < 8) return false;
      for (const p of PATHS) for (let k = 0; k < p.length - 1; k++) if (segDist(x, z, p[k], p[k + 1]) < 4.5) return false;
      return true;
    };
    const nrm = new THREE.Vector3();
    const greens = [0xffffff, 0xe8ffd8, 0xd6f5c0, 0xfff6c8];

    // big stuff: trees, rocks
    const step = 8.5;
    for (let gz = -HALF + 20; gz < HALF - 20; gz += step) for (let gx = -HALF + 20; gx < HALF - 20; gx += step) {
      const x = gx + (rng() - 0.5) * step, z = gz + (rng() - 0.5) * step;
      const h = heightAt(x, z), roll = rng();
      if (h < 1.3) continue;
      const zone = zoneAt(x, z);
      normalAt(x, z, nrm);
      if (!clearOf(x, z)) continue;
      const clump = fbm(x * 0.02 + 5, z * 0.02 + 9, 2);
      const s = 0.8 + rng() * 0.7;
      if (nrm.y < 0.72) { if (roll < 0.12) put('rock', x, z, 1 + rng() * 2.2, 0xffffff, 0.4); continue; }
      if (h < 3.2 && zone !== 'crater') { if (roll < 0.09 * this.detail) { put('palm', x, z, s * 1.1); this.addCollider(x, z, 0.4, h + 6); } continue; }
      switch (zone) {
        case 'meadow': case 'home':
          if (roll < (clump > 0.55 ? 0.3 : 0.035)) { put('tree', x, z, s * 1.15, greens[Math.floor(rng() * greens.length)]); this.addCollider(x, z, 0.5 * s, h + 5); }
          else if (roll < 0.36 + 0.03) { if (rng() < 0.08) { put('rock', x, z, 0.6 + rng(), 0xffffff, 0.3); } }
          break;
        case 'forest':
          if (roll < 0.36) { const t = rng() < 0.55 ? 'pine' : 'tree'; put(t, x, z, s * 1.35, t === 'tree' ? 0xbfe6c0 : 0xffffff); this.addCollider(x, z, 0.5 * s, h + 6); }
          else if (roll < 0.4) { put('rock', x, z, 0.8 + rng() * 1.6, 0xd8f0dc, 0.35); }
          else if (roll < 0.47) put('shroom', x, z, 0.8 + rng() * 1.4);
          break;
        case 'desert':
          if (roll < 0.05) { put('cactus', x, z, s * 1.2); this.addCollider(x, z, 0.45, h + 3); }
          else if (roll < 0.1) { const rs = 1 + rng() * 2.4; put('rock', x, z, rs, 0xffb98a, 0.4); if (rs > 1.8) this.addCollider(x, z, rs * 0.75, h + rs); }
          break;
        case 'snow':
          if (h < 58 && roll < (clump > 0.5 ? 0.22 : 0.05)) { put('snowpine', x, z, s * 1.3); this.addCollider(x, z, 0.5 * s, h + 6); }
          else if (roll < 0.26 && rng() < 0.3) { const rs = 1 + rng() * 2; put('rock', x, z, rs, 0xdfeaff, 0.4); if (rs > 1.8) this.addCollider(x, z, rs * 0.75, h + rs); }
          break;
        case 'crater':
          if (roll < 0.1) { put('dead', x, z, s * 1.2); this.addCollider(x, z, 0.4, h + 4); }
          else if (roll < 0.2) put('crystal', x, z, 0.8 + rng() * 1.6);
          break;
      }
    }
    // crystals ring the nests
    for (const n of NESTS) for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, r = 19 + rng() * 16;
      const x = n.pos[0] + Math.cos(a) * r, z = n.pos[1] + Math.sin(a) * r;
      if (heightAt(x, z) > 1.5) put('crystal', x, z, 0.7 + rng() * 1.3);
    }
    // small stuff: grass and flowers
    const sstep = 5.2 / Math.sqrt(this.detail);
    const petals = [0xff6ec7, 0xffe14a, 0xffffff, 0xff8a3c, 0xb58cff, 0x6ee4ff];
    for (let gz = -HALF + 30; gz < HALF - 30; gz += sstep) for (let gx = -HALF + 30; gx < HALF - 30; gx += sstep) {
      const x = gx + (rng() - 0.5) * sstep, z = gz + (rng() - 0.5) * sstep;
      const h = heightAt(x, z), roll = rng();
      if (h < 3.4) continue;
      const zone = zoneAt(x, z);
      if (zone !== 'meadow' && zone !== 'home' && zone !== 'forest') continue;
      if (segDist(x, z, POI.runway[0], POI.runway[1]) < 10) continue;
      if (roll < 0.34) put('grass', x, z, 0.5 + rng() * 0.6, zone === 'forest' ? 0x9fd8a8 : 0xffffff);
      else if (roll < 0.4 && zone !== 'forest') put('flower', x, z, 0.8 + rng() * 0.7, petals[Math.floor(rng() * petals.length)]);
    }

    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    for (const type in defs) {
      const d = defs[type];
      lists[type].forEach((list, si) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(d.geo, d.mat || MAT.lambert, list.length);
        list.forEach((o, i) => {
          dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.ry, 0); dummy.scale.setScalar(o.s); dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, tint.set(o.tint));
        });
        im.castShadow = d.shadow; im.receiveShadow = false;
        im.computeBoundingSphere();
        im.userData.small = !d.shadow;
        this.scene.add(im);
        this.props.push(im);
      });
    }
  }

  // ---------- buildings & landmarks ----------
  _buildStructures() {
    const put = (mesh, x, z, ry = 0, y) => { mesh.position.set(x, y ?? heightAt(x, z), z); mesh.rotation.y = ry; this.scene.add(mesh); return mesh; };
    // workshop dome
    this.workshop = put(Models.workshop(), POI.workshop[0], POI.workshop[1], 0.6);
    this.addCollider(POI.workshop[0], POI.workshop[1], 8.6, 20);
    // launch pads
    this.pads = {};
    const padCol = { buggy: 0xff9a2e, tank: 0x3f8cff, heli: 0xff4d5e, plane: 0xffd23f };
    for (const k in POI.pads) this.pads[k] = put(Models.pad(padCol[k]), POI.pads[k][0], POI.pads[k][1], 0, 8.02);
    // runway paint + hangar arch
    put(Models.runwayMarks(POI.runway[1][0] - POI.runway[0][0]), POI.runway[0][0], POI.runway[0][1], 0, 8.06);
    // flag
    put(Models.flagPole(0x35e4ff), 6, 52);
    this.addCollider(6, 52, 0.4, 20);
    // radio towers hold tech cards
    this.towerLights = [];
    for (const t of this.poi.towers) { const m = put(Models.radioTower(), t.x + 3.5, t.z - 3.5); this.addCollider(t.x + 3.5, t.z - 3.5, 1.6, 40); this.towerLights.push(m.userData.light); }
    // lighthouse on the beach
    const lh = this.poi.cards.magnets;
    const lm = put(Models.lighthouse(), lh.x - 5, lh.z - 4); this.addCollider(lh.x - 5, lh.z - 4, 2.6, 40);
    this.towerLights.push(lm.userData.light);
    // fences + crates dress the base
    const crate = Models.crates();
    for (const [x, z, r] of [[-12, 12, 0.3], [24, 14, 1.2], [-44, 44, 2.1], [38, 58, 0.8]]) { put(new THREE.Mesh(crate, MAT.lambert), x, z, r).castShadow = true; this.addCollider(x, z, 1.5, 12); }

    // goo shield over the crater
    this.shieldMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uFade: { value: 1 } },
      vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `
        precision highp float; varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uT, uHit, uFade;
        void main(){
          float fr = pow(1.0 - abs(dot(vN, vV)), 2.0);
          vec2 g = vec2(atan(vP.x, vP.z)*9.0, vP.y*0.11);
          float hex = abs(sin(g.x + uT*0.4)) * abs(sin(g.y*3.14159 - uT*0.6));
          float lines = smoothstep(0.06, 0.0, abs(hex - 0.5)) * 0.5;
          float band = 0.5 + 0.5*sin(vP.y*0.25 - uT*2.0);
          vec3 c = mix(vec3(0.55,0.2,1.0), vec3(1.0,0.45,0.95), band) * (0.9 + uHit*1.5);
          float a = (0.2 + fr*0.5 + lines + uHit*0.3) * uFade;
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(96, 40, 20, 0, TAU, 0, Math.PI * 0.55), this.shieldMat);
    this.shield.position.set(POI.crater[0], 0, POI.crater[1]);
    this.shield.renderOrder = 3;
    this.scene.add(this.shield);
    this.shieldUp = true;
  }

  setShield(up) { this.shieldUp = up; this.shield.visible = up; }

  // ---------- minimap ----------
  _buildMap() {
    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = this.mapCanvas.height = NV;
    this.redrawMap();
  }
  redrawMap() {
    const ctx = this.mapCanvas.getContext('2d');
    const img = ctx.createImageData(NV, NV), d = img.data, col = this.gridCol;
    const lin = (v) => Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255;
    for (let i = 0; i < NV * NV; i++) {
      const h = H[i];
      if (h < 0) { const k = smooth(0, -6, h); d[i * 4] = lerp(110, 38, k); d[i * 4 + 1] = lerp(220, 140, k); d[i * 4 + 2] = lerp(225, 220, k); }
      else {
        const sh = clamp(1 + (H[Math.min(i + 1, NV * NV - 1)] - h) * 0.05, 0.75, 1.25);
        d[i * 4] = lin(col[i * 3]) * sh; d[i * 4 + 1] = lin(col[i * 3 + 1]) * sh; d[i * 4 + 2] = lin(col[i * 3 + 2]) * sh;
      }
      d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // ---------- per frame ----------
  update(dt, cam, focus) {
    this.time = (this.time + dt / this.dayLength) % 1;
    this._sky(this.time);
    this.elapsed = (this.elapsed || 0) + dt;
    this.waterMat.uniforms.uT.value = this.elapsed;
    this.waterMat.uniforms.uCam.value.copy(cam.position);
    this.shieldMat.uniforms.uT.value = this.elapsed;
    this.shieldMat.uniforms.uHit.value = Math.max(0, this.shieldMat.uniforms.uHit.value - dt * 2.5);
    this.sky.position.copy(cam.position);
    this.sky.scale.setScalar(cam.far * 0.9);

    // sun shadow follows the action, snapped to texels so it does not swim
    const texel = 116 / this.sun.shadow.mapSize.x * 2;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 160);

    // clouds drift
    const dummy = World._d;
    for (let i = 0; i < this.cloudData.length; i++) {
      const c = this.cloudData[i];
      c.x += c.v * dt; if (c.x > 800) c.x = -800;
      dummy.position.set(c.x, c.y, c.z); dummy.scale.setScalar(c.s); dummy.updateMatrix();
      this.clouds.setMatrixAt(i, dummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;

    // blink tower lights
    const blink = Math.sin(this.elapsed * 4) > 0.2 ? 1 : 0.15;
    for (const l of this.towerLights) l.scale.setScalar(0.6 + blink * 0.6);
    if (this.workshop.userData.gear) this.workshop.userData.gear.rotation.y += dt * 0.6;

    // hide far scenery
    const far = this.scene.fog.far;
    for (const p of this.props) {
      const s = p.boundingSphere;
      const d = Math.hypot(s.center.x - cam.position.x, s.center.z - cam.position.z) - s.radius;
      p.visible = d < (p.userData.small ? 150 : far + 20);
    }
  }

  _sky(t) {
    const K = World.SKY;
    let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], k = smooth(a.t, b.t, t);
    const u = this.skyMat.uniforms;
    u.uTop.value.set(a.top).lerp(World._c.set(b.top), k);
    u.uHor.value.set(a.hor).lerp(World._c.set(b.hor), k);
    this.sun.color.set(a.sun).lerp(World._c.set(b.sun), k);
    this.sun.intensity = lerp(a.sunI, b.sunI, k);
    this.hemi.intensity = lerp(a.hemi, b.hemi, k);
    this.hemi.color.copy(u.uHor.value).lerp(World._c.set(0xffffff), 0.45);
    const el = lerp(a.el, b.el, k) * Math.PI / 180, az = 0.9 + t * 2.2;
    this.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    u.uSunDir.value.copy(this.sunDir);
    u.uSunCol.value.copy(this.sun.color);
    u.uStars.value = lerp(a.stars || 0, b.stars || 0, k);
    this.scene.fog.color.copy(u.uHor.value);
    const w = this.waterMat.uniforms;
    w.uFog.value.copy(u.uHor.value); w.uSky.value.copy(u.uHor.value).lerp(u.uTop.value, 0.3);
    w.uSun.value.copy(this.sunDir);
    w.uFogNear.value = this.scene.fog.near; w.uFogFar.value = this.scene.fog.far;
    this.night = u.uStars.value;
  }
}
World.CH = 4;
World._d = new THREE.Object3D();
World._c = new THREE.Color();
World.SKY = [
  { t: 0.00, top: 0x2f8fff, hor: 0xb4e0ff, sun: 0xfff3d6, sunI: 2.5, hemi: 1.55, el: 40 },
  { t: 0.32, top: 0x1f7dff, hor: 0xa6daff, sun: 0xffffff, sunI: 2.8, hemi: 1.6, el: 64 },
  { t: 0.56, top: 0x3f7fe8, hor: 0xffd9ae, sun: 0xffdcaa, sunI: 2.5, hemi: 1.45, el: 30 },
  { t: 0.68, top: 0x5b5fd0, hor: 0xffa878, sun: 0xff9d60, sunI: 2.1, hemi: 1.25, el: 11 },
  { t: 0.78, top: 0x1a2668, hor: 0x5468c8, sun: 0xa9bfff, sunI: 1.35, hemi: 1.2, el: 48, stars: 1 },
  { t: 0.92, top: 0x1d2c74, hor: 0x7f86dc, sun: 0xb4c6ff, sunI: 1.35, hemi: 1.2, el: 42, stars: 0.8 },
  { t: 1.00, top: 0x2f8fff, hor: 0xb4e0ff, sun: 0xfff3d6, sunI: 2.5, hemi: 1.55, el: 40 },
];
