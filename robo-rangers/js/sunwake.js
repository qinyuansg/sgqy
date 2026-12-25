// ─────────────────────────────────────────────────────────────
// sunwake — the Sun Locks. A solar storm broke the light path
// between the islands; eighteen hovering locks hold it shut.
// Hit a lock twice with any tool: the first hit lights one mark,
// the second swings the jaws open, Pip cheers, and when all three
// locks of an island are open its light path comes back on.
//
// Uses SunLock.glb (Float / Unlock clips) and Splash.glb
// (Splash_Hit) from the Sunwake pack, and its recorded sounds.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { ISLES, ISLE_ORDER, POI, NESTS } from './config.js';
import { clamp, damp, dampAngle, rand, dist2, segPointDistSq } from './util.js';
import { heightAt, groundAt, waterLevel, zoneAt, DOCKS, DECK_Y } from './world.js';
import { spawn } from './assets.js';
import { Geo, MAT } from './geo.js';
import { GFX } from './gfx.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
const HOVER = 1.345;                          // lock centre above the ground, metres (pack spec)
const RADIUS = 0.6;                           // hit sphere: the ring is 1.10 m across
// two inland spots per island, as offsets from its centre (snapped to safe ground at start-up); the third lock sits on the pier
const SPOTS = {
  home: [[-170, 60], [150, -120]], storm: [[90, 130], [-120, -90]], dune: [[-140, 60], [130, -110]],
  ember: [[-150, 130], [60, 190]], frost: [[140, 80], [-130, 120]], moon: [[150, 60], [-140, 90], [40, 150]],
};
export const LOCKS_PER_ISLE = 3, LOCK_TOTAL = ISLE_ORDER.length * LOCKS_PER_ISLE;

export class Sunwake {
  constructor(G) {
    this.G = G;
    this.locks = []; this.splashes = []; this.focus = null; this.told = false; this.nearT = 0;
    this._place();
    this._splashPool();
    for (const id of G.save.lit) this._light(id, true);
  }

  // ---------- placement ----------
  /** nearest safe, dry, fairly level ground to (x, z) */
  _snap(x, z) {
    const G = this.G, ok = (px, pz) => {
      const h = groundAt(px, pz); if (h < waterLevel(px) + 1.6) return false;
      if (Math.abs(groundAt(px + 3, pz) - h) > 1.5 || Math.abs(groundAt(px, pz + 3) - h) > 1.5) return false;
      const zn = zoneAt(px, pz); if (zn === 'sea' || zn === 'volcano') return false;
      if (G.world.blocked(px, h + 1, pz)) return false;
      for (const n of NESTS) if (dist2(px, pz, n.pos[0], n.pos[1]) < 34) return false;
      for (const k in POI.arenas) { const a = POI.arenas[k]; if (dist2(px, pz, a[0], a[1]) < a[2] + 14) return false; }
      return true;
    };
    for (let r = 0; r < 140; r += 7) for (let a = 0; a < 6.28; a += r ? 0.7 : 7) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (ok(px, pz)) return [px, pz]; }
    return [x, z];
  }
  _place() {
    const G = this.G, open = G.save.locks;
    for (const isle of ISLE_ORDER) {
      const I = ISLES[isle], spots = [];
      const d = DOCKS[isle];
      if (d) { const k = d.deck, t = k.len - 9; spots.push({ x: k.x0 + k.ca * t, z: k.z0 + k.sa * t, y: DECK_Y + HOVER, yaw: Math.atan2(-k.ca, -k.sa), pier: true }); }
      for (const o of SPOTS[isle]) { const [x, z] = this._snap(I.c[0] + o[0], I.c[1] + o[1]); spots.push({ x, z, y: groundAt(x, z) + HOVER, yaw: Math.atan2(I.c[0] - x, I.c[1] - z) }); }
      spots.length = LOCKS_PER_ISLE;
      spots.forEach((s, i) => {
        const id = `${isle}-${i}`, inst = spawn('SunLock');
        const L = { id, isle, i, pos: new THREE.Vector3(s.x, s.y, s.z), home: new THREE.Vector3(s.x, s.y, s.z), yaw: s.yaw, hits: 0, open: open.includes(id), inst, nudge: new THREE.Vector3(), nudgeV: new THREE.Vector3(), t: rand(10), glow: 1, pier: !!s.pier, pillar: null, mesh: null, seq: 0 };
        if (inst) {
          L.mesh = inst.root; L.mesh.position.copy(L.pos); L.mesh.rotation.y = L.yaw;
          L.crystal = inst.node('SunCrystal');
          if (L.open) { const a = inst.play('Unlock', { loop: false, hold: true, fade: 0 }); if (a) { a.time = a.getClip().duration; inst.update(0); } }
          else inst.play('Float', { fade: 0 });
        } else {
          // stand-in when the model is missing: a gold ring with a diamond
          L.mesh = new Geo().tor(0.48, 0.07, 0xffbf39, { ts: 28 }).ball(0.2, 0xffe890, { d: 0, s: [0.8, 1.2, 0.5] }).mesh(MAT.glow, false);
          L.mesh.position.copy(L.pos); L.mesh.rotation.y = L.yaw;
        }
        G.scene.add(L.mesh);
        // a thin shaft of light so a lock can be found from across the island
        const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.34, 46, 10, 1, true).translate(0, 23, 0), new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        pm.position.set(s.x, s.y + 0.7, s.z); pm.renderOrder = 4; pm.visible = !L.open; G.scene.add(pm); L.pillar = pm;
        this.locks.push(L);
      });
    }
  }
  _splashPool() {
    for (let i = 0; i < 5; i++) {
      const inst = spawn('Splash'); if (!inst) break;
      inst.root.visible = false; inst.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
      this.G.scene.add(inst.root);
      this.splashes.push({ inst, t: 0 });
    }
    this.sp = 0;
  }

  // ---------- queries ----------
  count(isle) { let n = 0; for (const L of this.locks) if (L.open && (!isle || L.isle === isle)) n++; return n; }
  /** closed locks as aim-assist targets (only within 75 m, and a monster always wins a tie) */
  eachTarget(test, origin) {
    for (const L of this.locks) {
      if (L.open || !L.near || L.seq !== 0) continue;
      const dx = L.pos.x - origin.x, dz = L.pos.z - origin.z; if (dx * dx + dz * dz > 75 * 75) continue;
      test(L.pos.x, L.pos.y, L.pos.z, RADIUS, L, null, 0.3);
    }
  }
  /** did a shot travelling q → p touch a closed lock? */
  hitSegment(q, p, shot) {
    for (const L of this.locks) {
      if (L.open || !L.near) continue;
      if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, L.pos.x, L.pos.y, L.pos.z) < RADIUS * RADIUS) { this.strike(L, _v.copy(p).sub(q).normalize(), shot); return L; }
    }
    return null;
  }
  /** first closed lock along a ray (instant weapons). Returns distance or -1 and strikes it */
  rayHit(origin, dir, range, shot) {
    let best = null, bd = range;
    for (const L of this.locks) {
      if (L.open || !L.near) continue;
      _v2.copy(L.pos).sub(origin); const along = _v2.dot(dir); if (along < 0 || along > bd) continue;
      if (_v2.lengthSq() - along * along < RADIUS * RADIUS) { bd = along; best = L; }
    }
    if (!best) return -1;
    this.strike(best, dir, shot);
    return bd;
  }

  // ---------- effects ----------
  /** a water crown facing the viewer (Splash.glb · Splash_Hit, 0.5 s) */
  splash(pos, scale = 1.29, toward = null) {
    const G = this.G;
    if (!this.splashes.length) { G.fx.ring(pos, 0x7ff4f0, 0.2, 1.1 * scale, 0.35); G.fx.burst(pos, 0xbffbff, 10, 5, { size: 0.35, life: 0.45, up: 2, gravity: 9.81 }); return; }
    const s = this.splashes[this.sp]; this.sp = (this.sp + 1) % this.splashes.length;
    const r = s.inst.root;
    r.position.copy(pos); r.scale.setScalar(scale);
    _v.copy(toward || G.camera.position).sub(pos); if (_v.lengthSq() < 1e-6) _v.set(0, 0, 1);
    r.quaternion.setFromUnitVectors(_z, _v.normalize());
    r.visible = true; s.t = 0.5;
    s.inst.play('Splash_Hit', { loop: false, hold: true, fade: 0 });
    s.inst.update(0);
    G.fx.burst(pos, 0xbffbff, 6, 4, { size: 0.28, life: 0.5, up: 1.5, gravity: 9.81 });
  }

  /** one confirmed hit on a closed lock */
  strike(L, dir, shot) {
    const G = this.G;
    if (L.open || L.seq > 0) return;                       // already opening: extra taps do nothing
    if (shot && shot.owner && shot.owner !== 'player' && shot.owner !== 'veh' && shot.by !== 'player') return;
    L.hits++;
    // the splash sits 17 cm in front of the ring, toward the shooter
    _v.copy(G.camera.position).sub(L.pos).normalize();
    this.splash(_v2.copy(L.pos).addScaledVector(_v, 0.17), 1.29);
    L.nudgeV.addScaledVector(dir, 1.1);                    // a few centimetres of springy give
    L.glow = 3.2;
    G.audio.sfx('impact', { at: L.pos, vol: L.hits === 1 ? 0.92 : 1 });
    G.haptic(10);
    if (L.hits === 1) {
      G.ui.targetBar('Sun Lock  ◆ ◇', 0.5);
      if (L.inst && L.inst.actions.Float) L.inst.actions.Float.timeScale = 2.2;
    } else {
      L.seq = 0.001;                                       // start the unlock sequence
      G.ui.targetBar('Sun Lock  ◆ ◆', 1);
    }
  }

  _open(L) {
    const G = this.G, s = G.save, I = ISLES[L.isle];
    L.open = true;
    if (!s.locks.includes(L.id)) s.locks.push(L.id);
    s.stats.locks = s.locks.length;
    if (L.pillar) L.pillar.visible = false;
    const n = this.count(L.isle), tier = I.tier;
    G.fx.ring(L.pos, 0xffd76a, 0.5, 5, 0.7); G.fx.ring(L.pos, 0x7ff4f0, 0.3, 3.2, 0.5);
    G.fx.flash(L.pos, 0xffe2a0, 5, 0.35, 30);
    G.fx.burst(L.pos, 0xffd76a, 26, 7, { size: 0.5, life: 0.9, up: 4, gravity: 6 });
    G.fx.text(_v.copy(L.pos).setY(L.pos.y + 1.1), `SUN LOCK ${n}/${LOCKS_PER_ISLE}`, 'dmg big crit', 2.2, 1.6);
    G.pickups.loot(_v.copy(L.pos).setY(L.pos.y - HOVER + 0.3), { coins: 40 + tier * 22, parts: 2 + (tier >> 1), heart: true, spread: 1.6, up: 5 });
    G.addXp(60 + tier * 30);
    G.bus.emit('lock', { id: L.id, isle: L.isle, n, total: s.locks.length });
    G.ui.toast(`Sun Lock open · ${I.name} ${n}/${LOCKS_PER_ISLE}`, 'sun');
    G.haptic([20, 40, 60]);
    if (n >= LOCKS_PER_ISLE && !s.lit.includes(L.isle)) G.after(1.7, () => this._restore(L.isle, L.pos));
    else if (s.locks.length === 1) G.after(2.2, () => G.bolt.say('You did it! Three locks light a whole island. The gold beams show where they are.', 6));
    G.saveSoon();
  }

  /** all three locks of an island are open */
  _restore(isle, at) {
    const G = this.G, s = G.save, I = ISLES[isle];
    if (s.lit.includes(isle)) return;
    s.lit.push(isle);
    this._light(isle, false);
    G.audio.sfx('fanfare'); G.audio.sfx('unlock', { vol: 0.8, pitch: 0.75 });
    G.ui.announce('LIGHT PATH RESTORED', I.name, 3.2);
    G.fx.confetti(at, 60);
    G.loot.capsule(_v.copy(at).setY(at.y - HOVER + 0.2), { tier: I.tier + 2, minRar: s.lit.length >= ISLE_ORDER.length ? 4 : 2 });
    G.addXp(200 + I.tier * 80); s.coins += 150 * I.tier; s.stats.coins += 150 * I.tier;
    G.bolt.cheer(true);
    G.bolt.say(s.lit.length >= ISLE_ORDER.length ? 'Every island is shining again. The whole sea can see the way home!' : isle === 'home' ? 'The Sunport lamp is back on! Ships can find the harbour again.' : `${I.name} is glowing again. Everything you do here earns a little more XP now.`, 6, true);
    G.bus.emit('lit', { isle, n: s.lit.length });
    G.saveSoon();
  }
  /** the visible change in the world once an island is lit */
  _light(isle, silent) {
    const w = this.G.world;
    if (isle === 'home' && w.tower) w.tower.lit = true;
    const b = w.beacons.find((k) => k.id === isle);
    if (b) b.gold = true;
    if (!silent && b) this.G.fx.ring(_v.set(b.x, b.y + 6, b.z), 0xffd76a, 1, 12, 1.2);
  }

  // ---------- per frame ----------
  update(dt) {
    const G = this.G, cam = G.camera.position, tp = G.targetPos, hdr = GFX.hdr ? 1 : 0.5;
    let focus = null, fd = 30 * 30, anyNear = false;
    for (const L of this.locks) {
      const dx = L.home.x - cam.x, dz = L.home.z - cam.z, d2 = dx * dx + dz * dz;
      L.near = d2 < 170 * 170;
      const show = d2 < 620 * 620;
      if (L.mesh.visible !== show) L.mesh.visible = show;
      if (L.pillar && !L.open) { L.pillar.visible = d2 < 900 * 900; L.pillar.material.opacity = clamp(Math.sqrt(d2) / 60, 0.08, 0.5) * hdr * (0.85 + Math.sin(G.time * 2 + L.t) * 0.15); }
      if (!L.near) continue;
      L.t += dt;
      // spring back from the last nudge
      L.nudgeV.addScaledVector(L.nudge, -140 * dt).multiplyScalar(Math.max(0, 1 - 9 * dt)); L.nudge.addScaledVector(L.nudgeV, dt);
      L.pos.copy(L.home).add(L.nudge);
      if (!L.pier) L.pos.y += Math.sin(L.t * 1.3) * 0.035;
      L.mesh.position.copy(L.pos);
      // turn to face whoever is near, like a sunflower
      if (!L.open && d2 < 45 * 45) L.yaw = dampAngle(L.yaw, Math.atan2(tp.x - L.home.x, tp.z - L.home.z), 2.2, dt);
      L.mesh.rotation.y = L.yaw;
      L.glow = damp(L.glow, 1, 5, dt);
      if (L.inst) {
        // the crystal swells a little when struck. Float does not drive its scale, so last frame's pulse is taken off first
        if (L.crystal && L.cs) L.crystal.scale.divideScalar(L.cs);
        L.inst.update(dt);
        if (L.crystal) { L.cs = 1 + Math.max(0, L.glow - 1) * 0.08; L.crystal.scale.multiplyScalar(L.cs); }
      } else L.mesh.rotation.z += dt * (L.open ? 0.2 : 1);
      // the unlock sequence: sound 140 ms after contact, jaws swing, Pip answers a moment later
      if (L.seq > 0) {
        const before = L.seq; L.seq += dt;
        if (before < 0.14 && L.seq >= 0.14) { G.audio.sfx('unlock', { at: L.pos }); if (L.inst) L.inst.play('Unlock', { loop: false, hold: true, fade: 0.05 }); G.fx.shake(0.12); }
        if (before < 0.8 && L.seq >= 0.8) this._open(L);
        if (before < 1.1 && L.seq >= 1.1) { G.bolt.cheer(true); L.seq = -1; }
      }
      if (!L.open && d2 < fd) { fd = d2; focus = L; }
      if (!L.open && d2 < 60 * 60) anyNear = true;
    }
    this.focus = focus && focus.hits > 0 ? focus.pos : null;
    // Pip points out the first lock you come across
    if (anyNear && !this.told && !G.calm && G.save.locks.length === 0) { this.nearT += dt; if (this.nearT > 1.5) { this.told = true; G.bolt.say('A Sun Lock! Hit it twice with any tool and it will open.', 6); } }
    // splash clips retire after half a second
    for (const s of this.splashes) if (s.t > 0) { s.t -= dt; s.inst.update(dt); if (s.t <= 0) s.inst.root.visible = false; }
    // travel beacons know whether they are switched on; a lit island turns its beacon gold
    for (const b of G.world.beacons) { b.on = G.save.beacons.includes(b.id); if (b.gold && !b.goldDone) { b.goldDone = true; b.core.material = GOLD; } }
  }
}
const GOLD = MAT.glow.clone(); GOLD.color.setRGB(2.4, 1.7, 0.5);
