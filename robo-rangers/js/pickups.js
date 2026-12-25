// ─────────────────────────────────────────────────────────────
// pickups — coins & parts (instanced), treasure chests,
// tech cards, sky rings
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { CARDS, CARD_SPOTS, NESTS, POI, ISLES } from './config.js';
import { Geo } from './geo.js';
import { HOT } from './models2.js';
import { rand, pick, dist2, mulberry32, TAU, clamp } from './util.js';
import { gravityAt } from './physics.js';
import { heightAt, normalAt, zoneAt, waterLevel } from './world.js';
import { MAT } from './geo.js';
import * as Models from './models.js';

const _d = new THREE.Object3D(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _n = new THREE.Vector3();
const CHEST_RESET = 15 * 60 * 1000;

export class Pickups {
  constructor(G) {
    this.G = G;
    const mk = (geo, max, mat = MAT.shiny) => {
      const im = new THREE.InstancedMesh(geo, mat, max);
      im.frustumCulled = false; im.count = 0; G.scene.add(im);
      return { im, max, n: 0 };
    };
    this.kinds = {
      coin: mk(Models.coinGeo(), 240), gear: mk(Models.gearPartGeo(), 50), chip: mk(Models.chipGeo(), 50),
      cell: mk(Models.cellGeo(), 50), heart: mk(Models.heartGeo(), 16),
      scrap: mk(new Geo().box(0.3, 0.08, 0.22, 0xc8d2e0, { r: [0.3, 0.4, 0.1] }).box(0.2, 0.06, 0.26, 0x8792a8, { p: [0.05, 0.06, 0], r: [0.1, -0.6, 0.3] }).build(), 50),
      orb: mk(new Geo().orb(0.22, 0x6aff9a, {}).orb(0.12, 0xffffff, {}).build(), 40, HOT),
    };
    this.items = [];
    this.streak = 0; this.streakT = 0;
    this._chests(); this._cards(); this._rings();
    G.bus.on('nest', (n) => this.dropCard(n.def.card, n.pos));
  }

  // ---------- loose loot ----------
  spawn(type, pos, vel, value = 1) {
    if (this.items.length > 330) return;
    this.items.push({ type, p: pos.clone(), v: vel.clone(), t: 0, rest: false, value, ph: rand(TAU), pull: false });
  }
  loot(pos, o) {
    const sp = o.spread || 1, up = o.up || 0;
    const fling = (type, value) => {
      const a = rand(TAU), s = rand(1.0, 3.0) * sp;
      this.spawn(type, _v.set(pos.x, pos.y + 1, pos.z), _v2.set(Math.cos(a) * s, rand(4, 6.7) + up * 0.67, Math.sin(a) * s), value);     // tossed 0.8–2.3 m up
    };
    let c = Math.round(o.coins || 0);
    if (c > 0) { const n = Math.min(c, c > 60 ? 22 : 12), each = Math.floor(c / n); for (let i = 0; i < n; i++) fling('coin', i === 0 ? c - each * (n - 1) : each); }
    for (let i = 0; i < (o.parts || 0); i++) fling(pick(['gear', 'chip', 'cell']), 1);
    for (let i = 0; i < (o.scrap || 0); i++) fling('scrap', 1);
    for (let i = 0; i < (o.orbs || 0); i++) fling('orb', 1);
    if (o.heart) fling('heart', 1);
  }

  _collect(it) {
    const G = this.G;
    if (it.type === 'coin') {
      this.streak = this.streakT > 0 ? Math.min(this.streak + 1, 14) : 0; this.streakT = 0.7;
      G.addCoins(it.value);
      G.audio.sfx('coin', { pitch: 1 + this.streak * 0.06 });
    } else if (it.type === 'heart') { G.player.heal(30); G.audio.sfx('heal'); G.fx.text(_v.copy(G.targetPos), '+♥', 'good'); }
    else if (it.type === 'orb') { G.player.heal(G.player.maxHp * 0.08 + 4); G.audio.sfx('heal', { pitch: 1.5, vol: 0.5 }); }
    else { G.addPart(it.type, 1); G.audio.sfx('part'); }
  }

  // ---------- chests ----------
  _chests() {
    const G = this.G, rng = mulberry32(4242);
    this.chests = [];
    let guard = 0;
    const place = (cx, cz, rMin, rMax, want, home) => {
      let made = 0;
      while (made < want && guard++ < 9000) {
        const a = rng() * TAU, r = rMin + rng() * (rMax - rMin);
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = heightAt(x, z);
        if (h < 3 || (home && dist2(x, z, POI.base[0], POI.base[1]) < 105)) continue;
        if (zoneAt(x, z) === 'crater' || normalAt(x, z, _n).y < 0.9) continue;
        if (NESTS.some((n) => dist2(x, z, n.pos[0], n.pos[1]) < 30)) continue;
        if (this.chests.some((c) => dist2(x, z, c.pos.x, c.pos.z) < 55)) continue;
        if (G.world.blocked(x, h + 0.5, z)) continue;
        const mesh = Models.chest(); mesh.position.set(x, h, z); mesh.rotation.y = rng() * TAU;
        const beam = Models.beam(0xffd23f, 0.9, 26); beam.position.set(x, h, z);
        G.scene.add(mesh, beam);
        const id = 'c' + this.chests.length;
        const open = Date.now() - (G.save.chests[id] || 0) < CHEST_RESET;
        mesh.userData.lid.rotation.x = open ? -1.9 : 0; beam.visible = !open;
        this.chests.push({ id, pos: new THREE.Vector3(x, h, z), mesh, beam, open, k: open ? 1 : 0, rich: !home });
        made++;
      }
    };
    place(0, 0, 110, 410, 26, true);
    for (const id of ['storm', 'dune', 'ember', 'frost', 'moon']) { guard = 0; place(ISLES[id].c[0], ISLES[id].c[1], 40, ISLES[id].r - 60, 9, false); }
    this.chestCheck = 5;
  }

  // ---------- tech cards ----------
  _cards() {
    this.cards = [];
    const G = this.G;
    for (const c of CARD_SPOTS) if (!G.save.cards.includes(c.card)) this._card(c.card, G.world.poi.cards[c.card]);
    for (const n of NESTS) if (G.save.nests.includes(n.id) && !G.save.cards.includes(n.card)) this._card(n.card, _v.set(n.pos[0] + 7, heightAt(n.pos[0] + 7, n.pos[1]), n.pos[1]));
  }
  _card(id, pos) {
    const hex = new THREE.Color(CARDS[id].color).getHex();
    const mesh = Models.cardMesh(hex); mesh.scale.setScalar(1.5);
    const beam = Models.beam(hex, 1.1, 46);
    const p = pos.clone();
    mesh.position.set(p.x, p.y + 1.9, p.z); beam.position.copy(p);
    this.G.scene.add(mesh, beam);
    this.cards.push({ id, pos: p, mesh, beam, t: 0 });
  }
  dropCard(id, pos) {
    if (this.G.save.cards.includes(id) || this.cards.some((c) => c.id === id)) return;
    const x = pos.x + 7, z = pos.z;
    this._card(id, _v.set(x, heightAt(x, z), z));
  }
  cardPos(id) { const c = this.cards.find((k) => k.id === id); return c ? c.pos : null; }

  // ---------- sky rings ----------
  _rings() {
    this.rings = [];
    const N = 14;
    for (let i = 0; i < N; i++) {
      const a = 0.34 - (i / N) * TAU, r = 255 + Math.sin(i * 1.7) * 30;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = Math.max(heightAt(x, z), 0) + 32 + Math.sin(i * 1.3) * 9;
      const mesh = Models.ringMesh(7);
      mesh.position.set(x, y, z);
      mesh.rotation.y = -a;           // face along the loop
      this.G.scene.add(mesh);
      this.rings.push({ pos: new THREE.Vector3(x, y, z), mesh, alive: true, t: 0 });
    }
  }
  nextRing() { let best = null, bd = 1e9; for (const r of this.rings) if (r.alive) { const d = r.pos.distanceTo(this.G.targetPos); if (d < bd) { bd = d; best = r; } } return best; }

  // ---------- per frame ----------
  update(dt) {
    const G = this.G, tp = G.targetPos, inVeh = !!G.vehicle;
    const magnet = (G.has('magnet') ? 12 : 4.2) + (inVeh ? 5 : 0) + (G.save.diff === 'easy' ? 2 : 0);
    const grab = inVeh ? 3 : 1.2;
    this.streakT -= dt;
    for (const k in this.kinds) this.kinds[k].n = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const dx = tp.x - it.p.x, dy = tp.y - 0.4 - it.p.y, dz = tp.z - it.p.z, d = Math.hypot(dx, dy, dz);
      if (it.t > 0.45 && (d < magnet || it.pull)) {
        it.pull = true; it.rest = false;
        const s = Math.min(34, 10 + it.t * 26) * dt / Math.max(d, 0.001);
        it.p.x += dx * s; it.p.y += dy * s; it.p.z += dz * s;
        if (d < grab) { this._collect(it); this.items.splice(i, 1); continue; }
      } else if (!it.rest) {
        it.v.y -= gravityAt(it.p.x) * dt; it.p.addScaledVector(it.v, dt);          // loot is thrown and falls like anything else
        const g = Math.max(heightAt(it.p.x, it.p.z), waterLevel(it.p.x)) + 0.55;
        if (it.p.y < g) { it.p.y = g; if (Math.abs(it.v.y) < 2) { it.rest = true; it.v.set(0, 0, 0); } else { it.v.y *= -0.38; it.v.x *= 0.6; it.v.z *= 0.6; } }
      }
      if (it.t > 45) { this.items.splice(i, 1); continue; }
      const kind = this.kinds[it.type];
      if (kind.n >= kind.max) continue;
      const fade = it.t > 42 ? (45 - it.t) / 3 : Math.min(1, it.t * 6);
      _d.position.set(it.p.x, it.p.y + (it.rest ? Math.sin(G.time * 3 + it.ph) * 0.12 : 0), it.p.z);
      _d.rotation.set(0, G.time * 3.5 + it.ph, 0);
      _d.scale.setScalar((it.type === 'coin' ? 1.25 : 1.5) * fade);
      _d.updateMatrix(); kind.im.setMatrixAt(kind.n++, _d.matrix);
    }
    for (const k in this.kinds) { const kd = this.kinds[k]; kd.im.count = kd.n; kd.im.instanceMatrix.needsUpdate = true; }

    // chests pop open when you walk up
    for (const c of this.chests) {
      const d = dist2(c.pos.x, c.pos.z, tp.x, tp.z);
      c.mesh.visible = c.beam.visible || d < 200; if (d > 600) continue;
      if (!c.open && d < (inVeh ? 5 : 2.8) && Math.abs(tp.y - c.pos.y) < 6) {
        c.open = true; c.beam.visible = false;
        G.save.chests[c.id] = Date.now();
        this.loot(c.pos, { coins: rand(35, 70) * (c.rich ? 2.2 : 1), parts: Math.round(rand(2, 4)), scrap: c.rich ? 3 : 1, heart: Math.random() < 0.4, spread: 1.2 });
        if (Math.random() < (c.rich ? 0.6 : 0.22)) G.loot.capsule(c.pos, { minRar: c.rich ? 1 : 0 });
        G.fx.confetti(_v.copy(c.pos).setY(c.pos.y + 1), 26); G.fx.flash(_v, 0xffe9a0, 2.5, 0.3);
        G.audio.sfx('chest');
        G.bus.emit('chest', c);
      }
      c.k = clamp(c.k + (c.open ? dt * 4 : -dt * 4), 0, 1);
      c.mesh.userData.lid.rotation.x = -1.9 * (1 - Math.pow(1 - c.k, 3));
      if (!c.open) c.mesh.scale.setScalar(1 + Math.sin(G.time * 4) * 0.03);
    }
    this.chestCheck -= dt;
    if (this.chestCheck <= 0) {
      this.chestCheck = 10;
      for (const c of this.chests) if (c.open && Date.now() - (G.save.chests[c.id] || 0) > CHEST_RESET) { c.open = false; c.beam.visible = true; }
    }

    // cards
    for (let i = this.cards.length - 1; i >= 0; i--) {
      const c = this.cards[i]; c.t += dt;
      c.mesh.rotation.y = c.t * 1.8; c.mesh.position.y = c.pos.y + 1.9 + Math.sin(c.t * 2.2) * 0.25;
      const d = dist2(c.pos.x, c.pos.z, tp.x, tp.z);
      if (d < (inVeh ? 6 : 2.4) && Math.abs(tp.y - c.pos.y) < 9) {
        G.scene.remove(c.mesh, c.beam); this.cards.splice(i, 1);
        G.fx.confetti(_v.copy(c.pos).setY(c.pos.y + 2), 30);
        G.collectCard(c.id);
      }
    }

    // rings
    for (const r of this.rings) {
      if (!r.alive) { r.t -= dt; if (r.t <= 0) { r.alive = true; r.mesh.visible = true; } continue; }
      r.mesh.rotation.z += dt * 0.8;
      r.mesh.scale.setScalar(1 + Math.sin(G.time * 3) * 0.04);
      if (G.airborne && r.pos.distanceTo(tp) < 8.5) {
        r.alive = false; r.t = 50; r.mesh.visible = false;
        G.fx.burst(r.pos, 0xffd23f, 30, 16, { size: 1.2, life: 0.7 }); G.fx.ring(r.pos, 0xffffff, 2, 12, 0.4);
        G.audio.sfx('ring');
        G.addCoins(15, r.pos);
        G.bus.emit('ring', r);
      }
    }
  }
}
