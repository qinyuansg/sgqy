// ─────────────────────────────────────────────────────────────
// weapons — pooled projectiles, explosions, shockwaves, the nuke
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { NUKE, POI } from './config.js';
import { rand, segPointDistSq, dist2, TAU, clamp } from './util.js';
import { heightAt } from './world.js';
import { Geo, MAT } from './geo.js';

const _c = new THREE.Color(), _d = new THREE.Object3D(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _w = new THREE.Color(0xffffff);
const MAXP = 110;

export class Combat {
  constructor(G) {
    this.G = G;
    const geo = new THREE.CylinderGeometry(0.07, 0.11, 1.5, 6).rotateX(Math.PI / 2);
    this.im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MAXP);
    this.im.frustumCulled = false; this.im.renderOrder = 6;
    _d.scale.setScalar(0); _d.updateMatrix();
    for (let i = 0; i < MAXP; i++) { this.im.setMatrixAt(i, _d.matrix); this.im.setColorAt(i, _c.set(0xffffff)); }
    G.scene.add(this.im);
    // solid cores so shells / goo balls read against a bright sky
    this.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MAXP);
    this.balls.frustumCulled = false;
    for (let i = 0; i < MAXP; i++) { this.balls.setMatrixAt(i, _d.matrix); this.balls.setColorAt(i, _c.set(0xffffff)); }
    G.scene.add(this.balls);
    this.items = [];
    for (let i = 0; i < MAXP; i++) this.items.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), prev: new THREE.Vector3() });
    this.head = 0;
    this.nuke = null;

    const mg = new Geo().cyl(0.9, 0.9, 5, 0xf4f7ff, { p: [0, 0, 0], seg: 10 }).cone(0.9, 2.2, 0xff4d5e, { p: [0, -3.6, 0], r: [Math.PI, 0, 0], seg: 10 })
      .box(0.12, 1.6, 1.6, 0xff4d5e, { p: [0, 2.4, 0.9] }).box(0.12, 1.6, 1.6, 0xff4d5e, { p: [0, 2.4, -0.9] }).box(1.6, 1.6, 0.12, 0xff4d5e, { p: [0.9, 2.4, 0] }).box(1.6, 1.6, 0.12, 0xff4d5e, { p: [-0.9, 2.4, 0] })
      .cyl(0.92, 0.92, 0.5, 0xffd23f, { p: [0, -1.2, 0], seg: 10 });
    this.missile = mg.mesh(MAT.shiny, false);
    this.missile.visible = false;
    G.scene.add(this.missile);
  }

  /** o: { origin, dir, speed, dmg, color, owner, shell, splash, range, push, size, gravity, round } */
  fire(o) {
    const it = this.items[this.head]; this.head = (this.head + 1) % MAXP;
    it.alive = true; it.p.copy(o.origin); it.prev.copy(o.origin); it.v.copy(o.dir).multiplyScalar(o.speed);
    it.dmg = o.dmg; it.owner = o.owner; it.splash = o.splash || 0; it.grav = o.gravity ?? (o.shell ? 9 : 0);
    it.life = (o.range || 120) / o.speed; it.color = o.color; it.size = o.size || 1; it.push = o.push || 0;
    it.round = !!(o.shell || o.round); it.t = 0; it.src = o.src || null;
    return it;
  }

  shock(pos, radius, dmg, owner) {
    const G = this.G;
    _v.copy(pos); _v.y = Math.max(heightAt(pos.x, pos.z), 0) + 0.25;
    G.fx.ring(_v, owner === 'enemy' ? 0xd87aff : 0x35e4ff, 0.6, radius, 0.45);
    G.fx.burst(_v, 0xffffff, 10, radius * 1.4, { size: 0.5, life: 0.4, up: 2, gravity: 10 });
    G.audio.sfx('thump', { at: pos });
    if (owner === 'enemy') {
      if (G.targetGrounded && dist2(pos.x, pos.z, G.targetPos.x, G.targetPos.z) < radius + G.targetRadius) G.hurt(dmg, pos);
    } else {
      for (const e of G.enemies.list) if (e.alive && e.pos.distanceTo(pos) < radius + e.rad) e.hit(dmg, _v2.copy(e.pos).sub(pos).normalize(), owner, 8);
    }
    G.fx.shake(clamp(1 - G.camera.position.distanceTo(pos) / 40, 0, 1) * 0.6);
  }

  explode(pos, radius, dmg, owner) {
    const G = this.G;
    G.fx.boom(pos, radius * 0.55, owner === 'enemy' ? 0xc070ff : 0xffb04a);
    G.audio.sfx('boom', { at: pos });
    G.fx.shake(clamp(1 - G.camera.position.distanceTo(pos) / 60, 0, 1) * 0.9);
    if (owner === 'enemy') {
      if (G.targetPos.distanceTo(pos) < radius + G.targetRadius) G.hurt(dmg, pos);
      return;
    }
    for (const e of G.enemies.list) {
      if (!e.alive) continue;
      const d = e.center(_v).distanceTo(pos) - e.rad;
      if (d < radius) e.hit(dmg * (1 - 0.6 * clamp(d / radius, 0, 1)), _v2.copy(e.pos).sub(pos).setY(0.4).normalize(), owner, 9);
    }
    for (const n of G.enemies.nests) if (n.alive && n.core.distanceTo(pos) < radius + 5) n.hit(dmg * 0.8, owner);
  }

  // ---------- the big one ----------
  launchNuke(target) {
    if (this.nuke) return false;
    const G = this.G;
    const start = new THREE.Vector3(target.x + 70, target.y + 280, target.z - 50);
    this.nuke = { t: 0, phase: 0, target: target.clone(), start, beep: 0, emit: 0, kills: 0 };
    this.missile.visible = true; this.missile.position.copy(start);
    _q.setFromUnitVectors(_v.set(0, -1, 0), _v2.copy(target).sub(start).normalize());
    this.missile.quaternion.copy(_q);
    G.audio.sfx('siren');
    return true;
  }

  _nuke(dt) {
    const n = this.nuke, G = this.G, fx = G.fx, FALL = 2.3;
    n.t += dt;
    if (n.phase === 0) {
      const k = Math.min(1, n.t / FALL);
      this.missile.position.lerpVectors(n.start, n.target, k * k);
      n.beep -= dt;
      if (n.beep <= 0) { n.beep = 0.32; fx.ring(_v.copy(n.target).setY(n.target.y + 0.4), 0xff4d5e, NUKE.radius * 0.9, 2, 0.32); G.audio.sfx('beep', { pitch: 1 + k }); }
      fx.puff(this.missile.position, _v.set(rand(-1, 1), rand(1, 3), rand(-1, 1)), 1.4, 0.7, 0xfff2c0, 0x888899, 1.5, -1, 1);
      fx.spark(this.missile.position.x, this.missile.position.y + 3, this.missile.position.z, 0xffa040, 4, 0.25);
      if (k >= 1) { n.phase = 1; n.t = 0; this.missile.visible = false; this._detonate(n); }
      return;
    }
    // mushroom cloud
    n.emit -= dt;
    const p = n.target;
    if (n.t < 2.3 && n.emit <= 0) {
      n.emit = 0.03;
      _v.set(p.x + rand(-4, 4), p.y + 2 + n.t * 10, p.z + rand(-4, 4));
      fx.puff(_v, _v2.set(rand(-1, 1), 20, rand(-1, 1)), rand(4.5, 6.5), rand(2.6, 3.6), n.t < 0.6 ? 0xfff0b0 : 0xffb060, 0x5a4c58, 0.7, -1.5, 0.7);
      if (n.t > 0.45) {
        const a = rand(TAU), r = rand(4, 16), hgt = Math.min(62, 18 + n.t * 26);
        _v.set(p.x + Math.cos(a) * r, p.y + hgt + rand(-3, 3), p.z + Math.sin(a) * r);
        fx.puff(_v, _v2.set(Math.cos(a) * 8, 5, Math.sin(a) * 8), rand(6.5, 9.5), rand(3.2, 4.6), n.t < 1 ? 0xffe090 : 0xff9a50, 0x6a5864, 0.6, -0.6, 0.8);
      }
      if (n.t < 0.7) for (let i = 0; i < 3; i++) {
        const a = rand(TAU), r = 6 + n.t * 80;
        _v.set(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); _v.y = Math.max(heightAt(_v.x, _v.z), 0) + 1;
        fx.puff(_v, _v2.set(Math.cos(a) * 16, 2, Math.sin(a) * 16), rand(2.5, 4), rand(0.9, 1.5), 0xf2e2b8, 0x9a8f88, 1.2, -1, 1.5);
      }
    }
    if (n.t > 7) this.nuke = null;
  }

  _detonate(n) {
    const G = this.G, fx = G.fx, p = n.target;
    G.audio.sfx('nuke');
    G.ui.whiteout();
    G.haptic([60, 40, 200]);
    fx.shake(1.6);
    fx.flash(p, 0xfff6d0, 46, 0.9, 400);
    fx.ring(_v.copy(p).setY(p.y + 0.6), 0xffffff, 4, NUKE.radius * 1.25, 1.1);
    fx.ring(_v.copy(p).setY(p.y + 1.2), 0xffb060, 2, NUKE.radius * 0.9, 1.6);
    fx.burst(p, 0xffd070, 60, 60, { size: 2.2, life: 1.4, up: 20, gravity: 14, spread: 4 });
    fx.debris(p, 0x6a5864, 40, 34, { size: 0.7, life: 2.2 });
    let kills = 0;
    for (const e of G.enemies.list) {
      if (!e.alive) continue;
      const d = e.pos.distanceTo(p);
      if (d > NUKE.radius) continue;
      if (e.boss) e.hit(Math.min(NUKE.dmg, e.maxHp * 0.3), _v.set(0, 1, 0), 'nuke', 0);
      else { e.hit(99999, _v.copy(e.pos).sub(p).setY(2).normalize(), 'nuke', 20); kills++; }
    }
    for (const nest of G.enemies.nests) if (nest.alive && nest.core.distanceTo(p) < NUKE.radius) nest.hit(NUKE.dmg, 'nuke');
    let shield = false;
    if (G.world.shieldUp && dist2(p.x, p.z, POI.crater[0], POI.crater[1]) < 96 + NUKE.radius * 0.8) shield = true;
    G.bus.emit('nuke', { kills, pos: p, shield });
  }

  // ---------- per frame ----------
  update(dt) {
    const G = this.G, world = G.world, enemies = G.enemies.list;
    let any = false;
    for (let i = 0; i < MAXP; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      any = true;
      it.prev.copy(it.p);
      it.v.y -= it.grav * dt;
      it.p.addScaledVector(it.v, dt);
      it.life -= dt; it.t += dt;
      let dead = it.life <= 0, hitEnemy = null;
      const p = it.p, q = it.prev;

      if (it.owner !== 'enemy') {
        for (const e of enemies) {
          if (!e.alive || e.immune) continue;
          e.center(_v);
          const rr = e.rad + 0.3 + it.size * 0.12;
          if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, _v.x, _v.y, _v.z) < rr * rr) { hitEnemy = e; break; }
        }
        if (hitEnemy) {
          hitEnemy.hit(it.dmg, _v2.copy(it.v).normalize(), it.owner, it.push);
          dead = true;
        } else {
          for (const n of G.enemies.nests) {
            if (!n.alive) continue;
            const inCore = segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, n.core.x, n.core.y, n.core.z) < 12;
            const inMound = dist2(p.x, p.z, n.pos.x, n.pos.z) < 5.2 && p.y < n.pos.y + 5;
            if (inCore || inMound) { n.hit(it.dmg * (inCore ? 1.5 : 1), it.owner); dead = true; if (!it.splash) G.fx.burst(p, 0xff8af0, 6, 6, { size: 0.5, life: 0.3 }); break; }
          }
        }
        if (!dead && world.shieldUp) {
          const dx = p.x - POI.crater[0], dz = p.z - POI.crater[1];
          if (dx * dx + p.y * p.y + dz * dz < 96 * 96) { dead = true; world.shieldMat.uniforms.uHit.value = 1; G.fx.burst(p, 0xd87aff, 8, 5, { size: 0.6, life: 0.4 }); G.audio.sfx('shield', { at: p }); G.nudge('shieldShot'); }
        }
      } else {
        const tp = G.targetPos;
        const rr = G.targetRadius + 0.35 * it.size;
        if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, tp.x, tp.y, tp.z) < rr * rr) { G.hurt(it.dmg, q); dead = true; G.fx.burst(p, it.color, 8, 5, { size: 0.5, life: 0.3 }); }
      }
      if (!dead) {
        const gy = Math.max(heightAt(p.x, p.z), 0);
        if (p.y < gy) { p.y = gy + 0.1; dead = true; if (!it.splash) { G.fx.burst(p, it.color, 5, 4, { size: 0.4, life: 0.3, up: 2 }); } }
        else if (world.blocked(p.x, p.y, p.z)) { dead = true; if (!it.splash) G.fx.burst(p, it.color, 5, 4, { size: 0.4, life: 0.3 }); }
      }
      if (dead) {
        if (it.splash && it.life > 0) this.explode(p, it.splash, it.dmg, it.owner);
        it.alive = false;
        _d.scale.setScalar(0); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix); this.balls.setMatrixAt(i, _d.matrix);
        continue;
      }
      // draw
      _d.position.copy(p);
      _d.quaternion.setFromUnitVectors(_z, _v.copy(it.v).normalize());
      if (it.round) {
        _d.scale.set(it.size * 2.6, it.size * 2.6, it.size * 0.5); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix);
        _d.scale.setScalar(it.size * 0.2); _d.updateMatrix(); this.balls.setMatrixAt(i, _d.matrix);
        this.balls.setColorAt(i, _c.set(it.color).lerp(_w, 0.35));
        if (Math.random() < 0.7) G.fx.spark(p.x, p.y, p.z, it.color, 0.9 * it.size, 0.28);
      } else { _d.scale.set(it.size, it.size, it.size * Math.min(1, it.t * 14)); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix); }
      this.im.setColorAt(i, _c.set(it.color));
    }
    if (any || this._dirty) { this.im.instanceMatrix.needsUpdate = true; this.im.instanceColor.needsUpdate = true; this.balls.instanceMatrix.needsUpdate = true; this.balls.instanceColor.needsUpdate = true; }
    this._dirty = any;
    if (this.nuke) this._nuke(dt);
  }
}
