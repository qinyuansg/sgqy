// ─────────────────────────────────────────────────────────────
// world — the archipelago façade: terrain, ocean, sky, flora,
// landmarks, colliders and maps behind one object the rest of
// the game talks to.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { WORLD, POI, NESTS, CARD_SPOTS, ISLES } from './config.js';
import { clamp, smooth, fbm, mulberry32, dist2, TAU } from './util.js';
import { Geo, MAT } from './geo.js';
import { GFX, pbr, glowMat } from './gfx.js';
import * as Models from './models.js';
import { Terrain, EARTH, MOON, DOCKS, DECKS, DECK_Y, PIER_SEG, PIER_N, heightAt, groundAt, deckRails, normalAt, zoneAt, isleAt, regionAt, waterLevel, onMoon, pathDist, LAKES } from './terrain.js';
import { Water } from './water.js';
import { Sky } from './sky.js';
import { Grass, floraDefs, LEAF } from './flora.js';
import { staticModel, spawn } from './assets.js';

export { heightAt, groundAt, normalAt, zoneAt, isleAt, regionAt, waterLevel, onMoon, LAKES, DOCKS, DECKS, DECK_Y };

const SECT = 12, SW = WORLD.SIZE / SECT, HALF = WORLD.SIZE / 2;
const ckey = (cx, cz) => (cx + 512) * 4096 + (cz + 512);

function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.detail = GFX.tier.detail;
    this.colliders = new Map();
    this.props = [];
    this.elapsed = 0;
    this.poi = { cards: {}, towers: [] };

    this.terrain = new Terrain(scene);
    this.nestFade = this.terrain.nestFade;
    this.sky = new Sky(scene, renderer);
    this.sun = this.sky.sun; this.hemi = this.sky.hemi; this.sunDir = this.sky.sunDir;
    this.water = new Water(scene);
    this.grass = new Grass(scene);
    this.sea = { wave: 1, rain: 0, murk: 0 };

    this._resolvePoi();
    this._buildScenery();
    this._buildStructures();
    this.mapCanvas = document.createElement('canvas');
    this.moonCanvas = document.createElement('canvas');
    this.redrawMap();
    this.terrain.drawMap(this.moonCanvas, MOON);
  }

  get craterGoo() { return this.terrain.craterGoo; }
  set craterGoo(v) { this.terrain.craterGoo = v; }
  get night() { return this.sky.night; }
  get time() { return this.sky.time; }
  set time(v) { this.sky.time = v; }
  recolor(x, z, r) { this.terrain.recolor(x, z, r); }
  redrawMap() { this.terrain.drawMap(this.mapCanvas, EARTH); }
  /** keep a position inside the playable sea (or the Moon's crater ring). Returns true when it had to push. */
  clampBounds(p, limit) {
    const moon = p.x > 3000, cx = moon ? WORLD.MOON.c[0] : 0, cz = moon ? WORLD.MOON.c[1] : 0, b = limit ?? (moon ? WORLD.MOON.BOUND : WORLD.BOUND);
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d <= b) return false;
    p.x = cx + (dx * b) / d; p.z = cz + (dz * b) / d;
    return true;
  }
  /** which map image (and its world rectangle) covers a point */
  mapFrame(x) {
    return x > 3000 ? { canvas: this.moonCanvas, ox: MOON.ox, oz: MOON.oz, size: MOON.size, moon: true } : { canvas: this.mapCanvas, ox: EARTH.ox, oz: EARTH.oz, size: EARTH.size, moon: false };
  }
  fxAt(x, z, out) { return this.terrain.fxAt(x, z, out); }
  /** water surface height including swell (Earth only) */
  waveHeight(x, z) { return this.water.heightAt(x, z); }

  // ---------- POIs that depend on the height field ----------
  _resolvePoi() {
    for (const c of CARD_SPOTS) {
      let x, z;
      if (c.pos) { [x, z] = c.pos; } else {
        const ca = Math.cos(c.beach), sa = Math.sin(c.beach);
        let r = 250; x = ca * r; z = sa * r;
        while (r < 480 && heightAt(ca * (r + 6), sa * (r + 6)) > 2.2) { r += 3; x = ca * r; z = sa * r; }
        c.resolved = [x, z];
      }
      this.poi.cards[c.card] = new THREE.Vector3(x, heightAt(x, z), z);
      if (c.tower) this.poi.towers.push({ x, z, card: c.card });
    }
    this.docks = DOCKS;
    for (const id in DOCKS) { const d = DOCKS[id]; d.y = heightAt(d.land[0], d.land[1]); }
  }

  // ---------- colliders ----------
  addCollider(x, z, r, top = 1e9) {
    const c = { x, z, r, top };
    const x0 = Math.floor((x - r) / 16), x1 = Math.floor((x + r) / 16), z0 = Math.floor((z - r) / 16), z1 = Math.floor((z + r) / 16);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const k = ckey(cx, cz);
      if (!this.colliders.has(k)) this.colliders.set(k, []);
      this.colliders.get(k).push(c);
    }
    return c;
  }
  removeCollider(c) {
    const x0 = Math.floor((c.x - c.r) / 16), x1 = Math.floor((c.x + c.r) / 16), z0 = Math.floor((c.z - c.r) / 16), z1 = Math.floor((c.z + c.r) / 16);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) { const list = this.colliders.get(ckey(cx, cz)); if (!list) continue; const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }
  }
  /** push a circle out of static obstacles. Mutates p (x,z). Returns true on contact. */
  collide(p, r, y = -1e9) {
    let hit = y > -1e8 && deckRails(p, r, y);
    const x0 = Math.floor((p.x - r) / 16), x1 = Math.floor((p.x + r) / 16), z0 = Math.floor((p.z - r) / 16), z1 = Math.floor((p.z + r) / 16);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const list = this.colliders.get(ckey(cx, cz));
      if (!list) continue;
      for (const c of list) {
        if (y > c.top) continue;
        const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; p.x += dx * k; p.z += dz * k; hit = true; }
      }
    }
    return hit;
  }
  blocked(x, y, z) {
    const list = this.colliders.get(ckey(Math.floor(x / 16), Math.floor(z / 16)));
    if (!list) return false;
    for (const c of list) { if (y > c.top) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) return true; }
    return false;
  }
  /** march a ray against the terrain and sea. Returns distance or -1. */
  rayGround(o, d, max = 300) {
    let t = 0, prev = 0;
    const step = 2.5, wl = waterLevel(o.x);
    while (t < max) {
      t += step;
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < Math.max(heightAt(x, z), wl)) {
        let a = prev, b = t;
        for (let i = 0; i < 6; i++) { const m = (a + b) / 2; const mx = o.x + d.x * m, mz = o.z + d.z * m; if (o.y + d.y * m < Math.max(heightAt(mx, mz), wl)) b = m; else a = m; }
        return b;
      }
      prev = t;
    }
    return -1;
  }

  // ---------- scenery ----------
  _buildScenery() {
    const rng = mulberry32(20261225);
    const defs = floraDefs();
    defs.cactus = { parts: [{ geo: Models.cactus(), mat: MAT.lambert, shadow: true }], r: 0.45, top: 3 };
    defs.crystal = { parts: [{ geo: Models.crystal(), mat: MAT.glow, shadow: false }], small: true };
    defs.flower = { parts: [{ geo: Models.flower(), mat: MAT.lambert, shadow: false }], small: true };
    const sectors = new Map();
    const sect = (x, z) => {
      const k = x > 3000 ? 9999 : clamp(Math.floor((z + HALF) / SW), 0, SECT - 1) * SECT + clamp(Math.floor((x + HALF) / SW), 0, SECT - 1);
      let s = sectors.get(k);
      if (!s) { s = { lists: {}, far: [], cx: 0, cz: 0, n: 0 }; sectors.set(k, s); }
      return s;
    };
    const put = (type, x, z, s, tint = 0xffffff, sink = 0, lod = null) => {
      const sc = sect(x, z), y = heightAt(x, z) - sink;
      (sc.lists[type] || (sc.lists[type] = [])).push({ x, y, z, s, ry: rng() * TAU, tint });
      sc.cx += x; sc.cz += z; sc.n++;
      if (lod) sc.far.push({ x, y, z, s, lod, tint });
      const d = defs[type];
      if (d.r) this.addCollider(x, z, d.r * s, y + d.top * s);
    };
    const nearPoi = (x, z) => {
      if (dist2(x, z, POI.base[0], POI.base[1]) < 60) return true;
      if (dist2(x, z, POI.rocket[0], POI.rocket[1]) < 18) return true;
      if (segDist(x, z, POI.runway[0], [POI.runway[1][0] + 40, POI.runway[1][1]]) < 20) return true;
      for (const n of NESTS) if (dist2(x, z, n.pos[0], n.pos[1]) < 20) return true;
      for (const t of this.poi.towers) if (dist2(x, z, t.x, t.z) < 8) return true;
      for (const k in POI.arenas) { const a = POI.arenas[k]; if (dist2(x, z, a[0], a[1]) < a[2] + 4) return true; }
      for (const id in DOCKS) { const d = DOCKS[id]; if (dist2(x, z, d.land[0], d.land[1]) < 15 || segDist(x, z, d.land, d.tip) < 8) return true; }
      if (dist2(x, z, POI.moonLanding[0], POI.moonLanding[1]) < 26) return true;
      return pathDist(x, z) < 4.5;
    };
    const nrm = new THREE.Vector3();
    const greens = [0xffffff, 0xe6f2d8, 0xd9ecc6, 0xf4eecb];
    const T = (i) => 'tree' + i;

    const place = (x, z) => {
      const h = heightAt(x, z), roll = rng();
      if (h < 1.25) return;
      const zone = zoneAt(x, z);
      if (zone === 'sea') return;
      normalAt(x, z, nrm);
      if (nearPoi(x, z)) return;
      const clump = fbm(x * 0.02 + 5, z * 0.02 + 9, 2), s = 0.8 + rng() * 0.7;
      const rockOf = { desert: 'mesarock', dunes: 'mesarock', canyon: 'mesarock', ash: 'basaltrock', volcano: 'basaltrock', crater: 'basaltrock', moon: 'moonrock' }[zone] || 'rock';
      if (nrm.y < 0.72) { if (roll < 0.16) put(rng() < 0.3 ? 'boulder' : rockOf, x, z, 1.2 + rng() * 2.6, 0xffffff, 0.5); return; }
      const warm = zone !== 'crater' && zone !== 'taiga' && zone !== 'glacier' && zone !== 'ash' && zone !== 'volcano' && zone !== 'snow' && zone !== 'moon' && zone !== 'marsh' && zone !== 'spire';
      if (h < 3.3 && warm) { if (roll < 0.1 * this.detail) put('palm', x, z, s * 1.1, 0xffffff, 0, 'palm'); else if (roll < 0.14) put(rockOf, x, z, 0.5 + rng(), 0xffffff, 0.3); return; }
      switch (zone) {
        case 'meadow': case 'home':
          if (roll < (clump > 0.55 ? 0.3 : 0.03)) put(rng() < 0.12 ? 'oak' : T(Math.floor(rng() * 3)), x, z, s * 1.15, greens[Math.floor(rng() * 4)], 0, 'broad');
          else if (roll < 0.34 && clump > 0.5) put('bush', x, z, 0.8 + rng() * 0.8);
          else if (roll < 0.36) put('rock', x, z, 0.5 + rng() * 1.2, 0xffffff, 0.3);
          else if (roll < 0.4) put('flower', x, z, 0.9 + rng() * 0.8, [0xff6ec7, 0xffe14a, 0xffffff, 0xff8a3c, 0xb58cff][Math.floor(rng() * 5)]);
          break;
        case 'forest':
          if (roll < 0.34) { const pineT = rng() < 0.55; put(pineT ? 'pine' + Math.floor(rng() * 2) : rng() < 0.25 ? 'oak' : T(Math.floor(rng() * 3)), x, z, s * 1.3, pineT ? 0xffffff : 0xcfe6c8, 0, pineT ? 'pine' : 'broad'); }
          else if (roll < 0.44) put('fern', x, z, 1 + rng() * 1.2);
          else if (roll < 0.47) put('boulder', x, z, 0.9 + rng() * 1.8, 0xd8ead8, 0.4);
          else if (roll < 0.5) put('glowshroom', x, z, 0.8 + rng() * 1.2);
          else if (roll < 0.54) put('bush', x, z, 0.9 + rng() * 0.9, 0xcfe6c8);
          break;
        case 'desert': case 'dunes':
          if (roll < 0.035) put('cactus', x, z, s * 1.2);
          else if (roll < 0.075) put('mesarock', x, z, 1 + rng() * 2.6, 0xffffff, 0.4);
          else if (roll < 0.085) put('dead', x, z, s);
          break;
        case 'canyon':
          if (roll < 0.05) put('mesarock', x, z, 1.2 + rng() * 3.2, 0xffffff, 0.5);
          else if (roll < 0.075) put('cactus', x, z, s * 1.3);
          else if (roll < 0.09) put('dead', x, z, s * 1.1);
          else if (h < 11 && roll < 0.13) put('bush', x, z, 0.8 + rng() * 0.6, 0xd8d0a0);
          break;
        case 'snow': case 'taiga':
          if (h < 62 && roll < (clump > 0.48 ? 0.24 : 0.05)) put('snowpine' + Math.floor(rng() * 2), x, z, s * 1.3, 0xffffff, 0, 'snowpine');
          else if (roll < 0.28 && rng() < 0.3) put('rock', x, z, 1 + rng() * 2.2, 0xe8f0ff, 0.4);
          else if (zone === 'taiga' && roll < 0.3) put('ice', x, z, 0.8 + rng() * 1.6);
          break;
        case 'glacier':
          if (roll < 0.05) put('ice', x, z, 1 + rng() * 2.6);
          else if (roll < 0.08) put('rock', x, z, 1 + rng() * 2.5, 0xe8f0ff, 0.5);
          break;
        case 'crater':
          if (roll < 0.1) put(rng() < 0.5 ? 'dead' : 'charred', x, z, s * 1.2);
          else if (roll < 0.2) put('crystal', x, z, 0.8 + rng() * 1.6);
          break;
        case 'marsh':
          if (roll < (clump > 0.45 ? 0.2 : 0.06)) put('mangrove' + Math.floor(rng() * 2), x, z, s * 1.05, 0xd8e8d0, 0.3, 'broad');
          else if (roll < 0.3) put('reed', x, z, 1 + rng() * 1.3);
          else if (roll < 0.36) put('fern', x, z, 1 + rng() * 1.4);
          else if (roll < 0.4) put('glowshroom', x, z, 1 + rng() * 1.6);
          else if (roll < 0.43) put('dead', x, z, s * 1.2);
          break;
        case 'spire':
          if (roll < 0.06) put('boulder', x, z, 1 + rng() * 2.5, 0xd0d8e8, 0.5);
          else if (roll < 0.09) put('dead', x, z, s * 1.2);
          break;
        case 'ash':
          if (roll < 0.07) put('charred', x, z, s * 1.2);
          else if (roll < 0.13) put('basaltrock', x, z, 1 + rng() * 2.4, 0xffffff, 0.4);
          else if (roll < 0.16) put('obsidian', x, z, 0.8 + rng() * 1.4);
          break;
        case 'volcano':
          if (roll < 0.06) put('obsidian', x, z, 1 + rng() * 2);
          else if (roll < 0.12) put('basaltrock', x, z, 1 + rng() * 3, 0xffffff, 0.5);
          break;
        case 'moon':
          if (roll < 0.06) put('moonrock', x, z, 0.6 + rng() * rng() * 4.5, 0xffffff, 0.4);
          break;
        case 'islet':
          if (roll < 0.25) put('palm', x, z, s, 0xffffff, 0, 'palm');
          else if (roll < 0.4) put('bush', x, z, 0.8 + rng() * 0.6);
          break;
      }
    };
    const step = 8.5 / Math.sqrt(clamp(this.detail, 0.5, 1));
    const fill = (cx, cz, R) => { for (let gz = cz - R; gz < cz + R; gz += step) for (let gx = cx - R; gx < cx + R; gx += step) place(gx + (rng() - 0.5) * step, gz + (rng() - 0.5) * step); };
    for (const id of ['home', 'storm', 'dune', 'ember', 'frost']) fill(ISLES[id].c[0], ISLES[id].c[1], id === 'home' ? 500 : ISLES[id].r + 50);
    fill(ISLES.moon.c[0], ISLES.moon.c[1], 390);
    for (const [x, z, r] of [[-560, -420, 40], [520, 560, 40], [640, -620, 40], [-640, 600, 40], [-1300, -520, 50], [1250, 700, 50], [-900, 1050, 50], [900, -1000, 50]]) fill(x, z, r);
    // crystals ring the nests
    for (const n of NESTS) for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, r = 20 + rng() * 16, x = n.pos[0] + Math.cos(a) * r, z = n.pos[1] + Math.sin(a) * r;
      if (heightAt(x, z) > 1.5) put('crystal', x, z, 0.7 + rng() * 1.3);
    }

    // build instanced near meshes and one merged far mesh per sector
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    const leafMat = defs.tree0.parts[1].mat;
    const LOD = { broad: [LEAF.broad, 3.0, 3.4, 3.0], pine: [LEAF.pine, 2.2, 4.4, 0.4], snowpine: [LEAF.snowpine, 2.2, 4.4, 0.4], palm: [LEAF.broad, 2.0, 1.6, 5.2] };
    for (const sc of sectors.values()) {
      const near = [], cx = sc.cx / sc.n, cz = sc.cz / sc.n;
      for (const type in sc.lists) {
        const d = defs[type], list = sc.lists[type];
        for (const part of d.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
          list.forEach((o, i) => {
            dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, o.ry, 0); dummy.scale.setScalar(o.s); dummy.updateMatrix();
            im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, tint.set(o.tint));
          });
          im.castShadow = part.shadow; im.receiveShadow = !d.small && part.mat !== leafMat;
          im.computeBoundingSphere();
          im.userData.small = !!d.small; im.matrixAutoUpdate = false;
          this.scene.add(im); near.push(im);
        }
      }
      let far = null;
      if (sc.far.length) {
        const pos = [], nor = [], uv = [], col = [];
        for (const o of sc.far) {
          const [tile, w, hh, base] = LOD[o.lod], u0 = (tile % 4) / 4, v0 = Math.floor(tile / 4) / 2;
          tint.set(o.tint);
          for (let q = 0; q < 2; q++) {
            const ca = Math.cos(q * 1.571 + o.x), sa = Math.sin(q * 1.571 + o.x), W = w * o.s, y0 = o.y + base * o.s, y1 = y0 + hh * 2 * o.s;
            const P = [[-W, y0], [W, y0], [W, y1], [-W, y1]], U = [[u0, v0 + 0.5], [u0 + 0.25, v0 + 0.5], [u0 + 0.25, v0], [u0, v0]];
            for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(o.x + P[i][0] * ca, P[i][1], o.z + P[i][0] * sa); nor.push(0, 1, 0); uv.push(U[i][0], U[i][1]); col.push(tint.r * 0.8, tint.g * 0.8, tint.b * 0.8); }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeBoundingSphere();
        far = new THREE.Mesh(g, leafMat); far.matrixAutoUpdate = false; far.visible = false;
        this.scene.add(far);
      }
      let rad = 0;
      for (const type in sc.lists) for (const o of sc.lists[type]) rad = Math.max(rad, Math.hypot(o.x - cx, o.z - cz));
      this.props.push({ near, far, cx, cz, rad });
    }
  }

  // ---------- buildings & landmarks ----------
  _buildStructures() {
    const put = (mesh, x, z, ry = 0, y) => { mesh.position.set(x, y ?? heightAt(x, z), z); mesh.rotation.y = ry; this.scene.add(mesh); return mesh; };
    const shadowed = (m) => { m.traverse((o) => { if (o.isMesh && o.castShadow) o.receiveShadow = false; }); return m; };
    this.workshop = put(shadowed(Models.workshop()), POI.workshop[0], POI.workshop[1], 0.6);
    this.addCollider(POI.workshop[0], POI.workshop[1], 8.6, 20);
    this.pads = {};
    const padCol = { buggy: 0xff9a2e, tank: 0x3f8cff, heli: 0xff4d5e, plane: 0xffd23f };
    for (const k in POI.pads) this.pads[k] = put(Models.pad(padCol[k]), POI.pads[k][0], POI.pads[k][1], 0, 8.02);
    put(Models.runwayMarks(POI.runway[1][0] - POI.runway[0][0]), POI.runway[0][0], POI.runway[0][1], 0, 8.06);
    put(Models.flagPole(0x35e4ff), 6, 52); this.addCollider(6, 52, 0.4, 20);
    this.towerLights = [];
    for (const t of this.poi.towers) { const m = put(Models.radioTower(), t.x + 3.5, t.z - 3.5); this.addCollider(t.x + 3.5, t.z - 3.5, 1.6, 40); this.towerLights.push(m.userData.light); }
    const lh = this.poi.cards.magnets;
    if (lh) { const lm = put(Models.lighthouse(), lh.x - 5, lh.z - 4); this.addCollider(lh.x - 5, lh.z - 4, 2.6, 40); this.towerLights.push(lm.userData.light); }
    const crate = Models.crates();
    for (const [x, z, r] of [[-12, 12, 0.3], [24, 14, 1.2], [-44, 44, 2.1], [38, 58, 0.8]]) { const m = put(new THREE.Mesh(crate, MAT.lambert), x, z, r); m.castShadow = true; this.addCollider(x, z, 1.5, 12); }

    // concrete apron for the base and runway
    const conc = new THREE.MeshStandardMaterial({ map: GFX.tex.concreteA, normalMap: GFX.tex.concreteN, roughness: 0.85 });
    conc.color.setRGB(2.6, 2.6, 2.7);
    const apron = (w, d, x, z, rep) => {
      const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]);
      const m = new THREE.Mesh(g, conc); m.position.set(x, 8.03, z); m.receiveShadow = true; this.scene.add(m);
    };
    apron(POI.runway[1][0] - POI.runway[0][0] + 16, 16, (POI.runway[0][0] + POI.runway[1][0]) / 2, POI.runway[0][1], [18, 2]);
    for (const k in POI.pads) apron(13, 13, POI.pads[k][0], POI.pads[k][1], [2, 2]);

    // docks: a pier on piles running out over the sea (Sunwake Pier.glb, 4 m segments), a lamp at the far end,
    // and a travel beacon ashore with its heart-panel kiosk (Beacon.glb)
    const wood = new THREE.MeshStandardMaterial({ map: GFX.tex.barkA, normalMap: GFX.tex.barkN, roughness: 0.9, color: 0x8a7460, vertexColors: true });
    const pierTpl = GFX.name !== 'low' ? staticModel('Pier') : null;
    this.beacons = [];
    this.lamps = [];
    this.piers = [];
    const _m = new THREE.Object3D();
    for (const id in DOCKS) {
      const d = DOCKS[id], k = d.deck, yaw = Math.atan2(d.ca, d.sa), L = k.len, mid = [k.x0 + d.ca * L / 2, k.z0 + d.sa * L / 2];
      // piles and cross-braces (always drawn), built along +z from the shore end
      const g = new Geo();
      for (let t = 0; t <= L + 0.01; t += PIER_SEG) for (const sx of [-1.7, 1.7]) g.cyl(0.15, 0.17, 4.6, 0xffffff, { p: [sx, -2.55, t], seg: 8, jit: 0.2 });
      for (let t = PIER_SEG; t <= L + 0.01; t += PIER_SEG * 2) g.box(3.5, 0.14, 0.14, 0xffffff, { p: [0, -1.0, t], r: [0, 0, 0.32], jit: 0.2 }).box(3.5, 0.14, 0.14, 0xffffff, { p: [0, -1.0, t], r: [0, 0, -0.32], jit: 0.2 });
      const piles = new THREE.Mesh(this._uvBox(g.build()), wood); piles.castShadow = true;
      put(piles, k.x0, k.z0, yaw, DECK_Y);
      // the plain timber deck: far-away stand-in, and the whole pier on low graphics or if the model is missing
      const fg = new Geo();
      for (let t = 0.5; t < L; t += 1.0) fg.box(4.0, 0.14, 0.94, 0xffffff, { p: [0, -0.07, t], jit: 0.22 });
      for (let t = 0; t <= L + 0.01; t += PIER_SEG) for (const sx of [-1.86, 1.86]) fg.cyl(0.07, 0.08, 0.9, 0xf2ead8, { p: [sx, 0.45, t], seg: 6 });
      for (const sx of [-1.86, 1.86]) fg.box(0.09, 0.07, L, 0xf2ead8, { p: [sx, 0.86, L / 2] });
      const far = new THREE.Mesh(this._uvBox(fg.build()), wood); far.castShadow = true; far.receiveShadow = true;
      put(far, k.x0, k.z0, yaw, DECK_Y);
      let near = null;
      if (pierTpl) {
        near = new THREE.Group();
        for (const src of pierTpl.children) {
          const im = new THREE.InstancedMesh(src.geometry, src.material, PIER_N);
          for (let i = 0; i < PIER_N; i++) { _m.position.set(0, 0, PIER_SEG * (i + 0.5)); _m.rotation.set(0, 0, 0); _m.scale.set(1, 1, 1); _m.updateMatrix(); im.setMatrixAt(i, _m.matrix); }
          im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox();
          im.castShadow = true; im.receiveShadow = true;
          near.add(im);
        }
        put(near, k.x0, k.z0, yaw, DECK_Y);
        near.visible = false;
      }
      this.piers.push({ id, near, far, x: mid[0], z: mid[1] });
      const ex = k.x0 + d.ca * (L - 1.2), ez = k.z0 + d.sa * (L - 1.2);
      const lamp = new Geo().cyl(0.06, 0.08, 2.6, 0x16284a, { p: [0, 1.3, 0] }).tor(0.16, 0.03, 0xe98a2c, { p: [0, 2.5, 0], r: [Math.PI / 2, 0, 0] }).cyl(0.2, 0.12, 0.12, 0x16284a, { p: [0, 2.9, 0], seg: 12 }).mesh(MAT.shiny);
      const bulb = new Geo().orb(0.17, 0xffd9a0, { p: [0, 2.72, 0] }).mesh(MAT.glow, false);
      lamp.add(bulb); put(lamp, ex - d.sa * 1.86, ez + d.ca * 1.86, 0, DECK_Y);
      this.lamps.push(bulb);
      // beacon pylon
      const b = new Geo();
      b.cyl(1.5, 1.9, 0.5, 0x3a4660, { p: [0, 0.25, 0], seg: 12 }).cyl(0.35, 0.5, 5, 0x8792a8, { p: [0, 3, 0], seg: 10 }).tor(1.2, 0.09, 0x8792a8, { p: [0, 4.6, 0], r: [Math.PI / 2, 0, 0] });
      const pyl = b.mesh(MAT.shiny);
      const core = new Geo().ball(0.55, 0x35e4ff, { p: [0, 6.1, 0], d: 0, s: [0.8, 1.4, 0.8] }).tor(1.0, 0.05, 0x9ff4ff, { p: [0, 6.1, 0], r: [Math.PI / 2, 0, 0] }).mesh(MAT.glow, false);
      pyl.add(core);
      const bx = d.land[0] - d.sa * 8, bz = d.land[1] + d.ca * 8;
      put(pyl, bx, bz); this.addCollider(bx, bz, 1.4, 20);
      const beacon = { id, x: bx, z: bz, y: heightAt(bx, bz), core, name: ISLES[id].name, kiosk: null };
      const kiosk = spawn('Beacon');
      if (kiosk) {
        // the kiosk faces the path between the pylon and the pier
        const kx = bx + d.sa * 2.6, kz = bz - d.ca * 2.6;
        kiosk.root.position.set(kx, heightAt(kx, kz), kz); kiosk.root.rotation.y = Math.atan2(d.sa, -d.ca);
        this.scene.add(kiosk.root); this.addCollider(kx, kz, 0.42, 6);
        kiosk.play('Heartbeat', { fade: 0 });
        beacon.kiosk = kiosk; beacon.kx = kx; beacon.kz = kz;
      }
      this.beacons.push(beacon);
    }

    // Sunport: the shell tower (ShellTower.glb, 15.3 m) on a terrace above the home harbour, with a turning lamp
    this.tower = null;
    const towerTpl = staticModel('ShellTower'), tw = DOCKS.home.tower;
    if (towerTpl && tw) {
      const d = DOCKS.home, t = towerTpl.clone();
      const ty = heightAt(tw[0], tw[1]) - 0.1, ry = Math.atan2(d.x - tw[0], d.z - tw[1]) - 0.5;      // front toward the harbour mouth
      put(t, tw[0], tw[1], ry, ty);
      this.addCollider(tw[0], tw[1], 7.4, ty + 12);
      const lens = new THREE.Vector3(1.48, 14.04, -0.27).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(t.position);
      // two soft beams that sweep the sea, a glow at the lens and a light for the terrace
      const beamGeo = new THREE.CylinderGeometry(0.35, 11, 150, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 75);
      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uK: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.86, 0.5) } },
        vertexShader: 'varying float vL; varying vec3 vN; varying vec3 vV; void main(){ vL = position.z / 150.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float uK; uniform vec3 uCol; varying float vL; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = edge * (1.0 - smoothstep(0.0, 1.0, vL)) * (0.25 + 0.75 * exp(-vL * 5.0)); gl_FragColor = vec4(uCol * a * uK, 1.0); }',
      });
      const head = new THREE.Group(); head.position.copy(lens);
      const b1 = new THREE.Mesh(beamGeo, beamMat), b2 = new THREE.Mesh(beamGeo, beamMat); b2.rotation.y = Math.PI; b1.rotation.x = b2.rotation.x = 0.035;
      b1.frustumCulled = b2.frustumCulled = false; b1.renderOrder = b2.renderOrder = 5;
      head.add(b1, b2);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false })); head.add(glow);
      const lamp = new THREE.PointLight(0xffd890, 0, 60, 1.6); head.add(lamp);
      this.scene.add(head);
      this.tower = { mesh: t, head, beamMat, glow, lamp, lens, x: tw[0], z: tw[1], lit: false, k: 0 };
    }

    // rocket on its pad at Robo Base, and the lander on the Moon
    this.rocket = put(this._rocket(), POI.rocket[0], POI.rocket[1], 0, 8);
    this.addCollider(POI.rocket[0], POI.rocket[1], 3.2, 40);
    this.lander = put(this._rocket(true), POI.moonLanding[0], POI.moonLanding[1], 0.4);
    this.addCollider(POI.moonLanding[0], POI.moonLanding[1], 3.2, 40);

    // boss arenas: a ring of pylons in each island's style
    this.arenaFx = [];
    const ring = (key, n, make, inset = 0) => {
      const a = POI.arenas[key];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * TAU + 0.2, x = a[0] + Math.cos(ang) * (a[2] - inset), z = a[1] + Math.sin(ang) * (a[2] - inset);
        const m = make(i); put(m, x, z, -ang, Math.min(heightAt(x, z), a[3] + 1.5) - 0.4); this.addCollider(x, z, 1.3, 60);
      }
    };
    ring('storm', 8, () => {
      const m = new Geo().cyl(0.5, 0.9, 9, 0x4a5670, { p: [0, 4.5, 0], seg: 8 }).cyl(0.12, 0.2, 5, 0xc8d4e8, { p: [0, 11.5, 0], seg: 6 }).tor(0.9, 0.12, 0xc8a040, { p: [0, 7, 0], r: [Math.PI / 2, 0, 0] }).tor(0.75, 0.12, 0xc8a040, { p: [0, 8.2, 0], r: [Math.PI / 2, 0, 0] }).mesh(MAT.shiny);
      const tip = new Geo().ball(0.34, 0x9fd8ff, { p: [0, 14.2, 0] }).mesh(MAT.glow, false); m.add(tip); this.arenaFx.push({ mesh: tip, kind: 'storm' });
      return m;
    }, 2);
    ring('dune', 10, (i) => new Geo().box(2.4, 7 + (i % 3) * 2.5, 2.4, 0xc89868, { p: [0, 3.5 + (i % 3) * 1.25, 0], jit: 0.2, r: [0, 0.3 * i, 0.04 * ((i % 3) - 1)] }).box(3.2, 0.8, 3.2, 0xd8a878, { p: [0, 7.4 + (i % 3) * 2.5, 0], r: [0, 0.3 * i, 0] }).mesh(pbr({ roughness: 0.95 }, { bump: 1.2, scale: 0.4 })), 1);
    ring('ember', 9, () => {
      const m = new Geo().cone(1.6, 9, 0x1a1618, { p: [0, 4.5, 0], seg: 5, jit: 0.3 }).cone(0.9, 5, 0x241c1c, { p: [1.1, 2.5, 0.4], seg: 5, r: [0, 0, -0.3] }).mesh(pbr({ roughness: 0.18, metalness: 0.4 }));
      const v = new Geo().box(0.16, 5, 0.16, 0xff7a20, { p: [0.4, 3.4, 0.75], r: [0.16, 0, 0.1] }).box(0.12, 3, 0.12, 0xffb040, { p: [-0.5, 2.4, 0.6], r: [0.2, 0, -0.2] }).mesh(MAT.glow, false); m.add(v);
      return m;
    }, 1);
    ring('frost', 9, (i) => new Geo().cone(1.3, 7 + (i % 2) * 3, 0xa8dcff, { p: [0, 3.5 + (i % 2) * 1.5, 0], seg: 5, top: 0xf4fcff }).cone(0.8, 4, 0xbfe6ff, { p: [0.9, 2, 0.5], seg: 5, r: [0, 0, -0.35], top: 0xffffff }).mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86 })), 0);
    ring('moon', 8, () => {
      const m = new Geo().box(2.2, 12, 0.9, 0x1c1e2a, { p: [0, 6, 0] }).mesh(pbr({ roughness: 0.2, metalness: 0.8 }));
      const v = new Geo().box(1.4, 0.14, 0.95, 0xfff2a8, { p: [0, 9.5, 0] }).box(0.14, 5, 0.95, 0xfff2a8, { p: [0, 6.6, 0] }).mesh(MAT.glow, false); m.add(v); this.arenaFx.push({ mesh: v, kind: 'moon' });
      return m;
    }, 2);

    // goo shield over the crater
    this.shieldMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uFade: { value: 1 }, uGain: { value: GFX.hdr ? 1.15 : 1 }, uNoise: GFX.u.noise },
      vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `
        precision highp float; varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uT, uHit, uFade, uGain; uniform sampler2D uNoise;
        void main(){
          float fr = pow(1.0 - abs(dot(vN, vV)), 2.2);
          vec2 g = vec2(atan(vP.x, vP.z) * 9.0, vP.y * 0.11);
          float hex = abs(sin(g.x + uT * 0.4)) * abs(sin(g.y * 3.14159 - uT * 0.6));
          float lines = smoothstep(0.06, 0.0, abs(hex - 0.5)) * 0.5;
          float flow = texture2D(uNoise, vec2(atan(vP.x, vP.z) * 0.6, vP.y * 0.012 - uT * 0.03)).a;
          float band = 0.5 + 0.5 * sin(vP.y * 0.25 - uT * 2.0);
          vec3 c = mix(vec3(0.5, 0.16, 1.0), vec3(1.0, 0.4, 0.95), band) * (0.7 + uHit * 1.6 + smoothstep(0.7, 0.95, flow) * 1.2) * uGain;
          float a = (0.1 + fr * 0.5 + lines * 0.7 + uHit * 0.3 + smoothstep(0.75, 0.95, flow) * 0.2) * uFade;
          gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(96, 48, 24, 0, TAU, 0, Math.PI * 0.55), this.shieldMat);
    this.shield.position.set(POI.crater[0], 0, POI.crater[1]);
    this.shield.renderOrder = 3;
    this.scene.add(this.shield);
    this.shieldUp = true;
  }

  /** give a merged Geo box-uv coordinates so tiling textures work on it */
  _uvBox(g) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i) * 0.22; uv[i * 2 + 1] = p.getZ(i) * 0.9; }
      else if (ax >= az) { uv[i * 2] = p.getZ(i) * 0.5; uv[i * 2 + 1] = p.getY(i) * 0.5; }
      else { uv[i * 2] = p.getX(i) * 0.5; uv[i * 2 + 1] = p.getY(i) * 0.5; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  _rocket(lander) {
    const g = new Geo();
    g.cyl(4.2, 4.6, 0.6, 0x4a5266, { p: [0, 0.3, 0], seg: 16 });
    g.cyl(1.25, 1.45, 9, 0xf4f7ff, { p: [0, 7, 0], seg: 18 }).cone(1.25, 3.4, 0xff4d5e, { p: [0, 13.2, 0], seg: 18 });
    g.cyl(1.47, 1.47, 0.5, 0x35a0ff, { p: [0, 9.6, 0], seg: 18 }).cyl(1.0, 1.5, 1.4, 0x2a3350, { p: [0, 1.9, 0], seg: 14 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; g.box(0.16, 3.6, 2.0, 0xff4d5e, { p: [Math.cos(a) * 1.9, 3.3, Math.sin(a) * 1.9], r: [0, -a + Math.PI / 2, 0] }); g.cyl(0.1, 0.1, 3.4, 0x8792a8, { p: [Math.cos(a) * 2.5, 1.5, Math.sin(a) * 2.5], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], seg: 6 }); }
    const m = g.mesh(MAT.shiny);
    const win = new Geo().orb(0.5, 0x7fe8ff, { p: [0, 10.6, 1.12], s: [1, 1, 0.4] }).orb(0.22, lander ? 0xffd23f : 0x6dff7a, { p: [0, 14.9, 0] }).mesh(MAT.glow, false);
    m.add(win); m.userData.light = win;
    return m;
  }

  setShield(up) { this.shieldUp = up; this.shield.visible = up; }

  // ---------- per frame ----------
  update(dt, cam, focus) {
    this.elapsed += dt;
    GFX.u.time.value = this.elapsed;
    GFX.u.camPos.value.copy(cam.position);
    this.sky.update(dt, cam, focus);
    const far = this.scene.fog ? this.scene.fog.far : GFX.tier.far;
    this.water.update(cam, { wave: this.sea.wave, rain: this.sea.rain, murk: this.sea.murk, fog: this.scene.fog ? [this.scene.fog.near, this.scene.fog.far] : null });
    this.grass.update(cam);
    this.shieldMat.uniforms.uT.value = this.elapsed;
    this.shieldMat.uniforms.uHit.value = Math.max(0, this.shieldMat.uniforms.uHit.value - dt * 2.5);

    const blink = Math.sin(this.elapsed * 4) > 0.2 ? 1 : 0.15;
    for (const l of this.towerLights) l.scale.setScalar(0.6 + blink * 0.6);
    if (this.workshop.userData.gear) this.workshop.userData.gear.rotation.y += dt * 0.6;
    const cxx = cam.position.x, czz = cam.position.z;
    for (const b of this.beacons) {
      b.core.rotation.y += dt * 1.4; b.core.position.y = Math.sin(this.elapsed * 2 + b.x) * 0.15;
      if (b.kiosk && Math.abs(b.x - cxx) + Math.abs(b.z - czz) < 90) b.kiosk.update(b.on ? dt : dt * 0.25);
    }
    // piers: the detailed model up close, plain timber from afar
    for (const p of this.piers) { const near = !!p.near && Math.abs(p.x - cxx) + Math.abs(p.z - czz) < 300; if (p.near) p.near.visible = near; p.far.visible = !near; }
    // the Sunport lamp turns once every twelve seconds; it burns brightest at night and in foul weather
    const tw = this.tower;
    if (tw) {
      tw.head.rotation.y -= dt * 0.52;
      const want = clamp(this.sky.night * 1.2 + this.sea.murk * 0.8 + 0.12, 0, 1) * (tw.lit ? 1 : 0.22 + 0.1 * Math.sin(this.elapsed * 23) * Math.sin(this.elapsed * 3.1));
      tw.k += (want - tw.k) * Math.min(1, dt * 2);
      tw.beamMat.uniforms.uK.value = tw.k * (GFX.hdr ? 1.5 : 0.55);
      tw.glow.material.color.setRGB(1, 0.88, 0.62).multiplyScalar((GFX.hdr ? 1.2 : 0.8) + tw.k * (GFX.hdr ? 5 : 0.4));
      tw.lamp.intensity = GFX.tier.shadow ? tw.k * 260 : 0;
    }
    for (const a of this.arenaFx) a.mesh.scale.setScalar(a.kind === 'storm' ? 0.8 + Math.random() * 0.5 : 1);

    // level of detail for scenery sectors
    const nearD = 240 + 200 * clamp(this.detail, 0.5, 1.25), cx = cam.position.x, cz = cam.position.z;
    for (const p of this.props) {
      const d = Math.hypot(p.cx - cx, p.cz - cz) - p.rad;
      const near = d < nearD, vis = d < far + 40;
      for (const m of p.near) m.visible = near && (!m.userData.small || d < 130);
      if (p.far) p.far.visible = vis && !near;
    }
  }
}
