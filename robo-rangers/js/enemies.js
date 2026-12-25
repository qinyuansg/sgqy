// ─────────────────────────────────────────────────────────────
// enemies — monsters, goo nests, the Goo King, and the spawner
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { MONSTERS, SPAWN_TABLE, NESTS, POI, ZONES, MONSTER_COLOR, ELITE_COLOR } from './config.js';
import { clamp, damp, dampAngle, lerp, rand, pick, dist2, TAU, angleDelta } from './util.js';
import { heightAt, zoneAt } from './world.js';
import { MAT } from './geo.js';
import * as Models from './models.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const HOME_R = 90;

class Enemy {
  constructor(sys) { this.sys = sys; this.G = sys.G; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.knock = new THREE.Vector3(); this.home = new THREE.Vector3(); this.goal = new THREE.Vector3(); }

  init(type, x, z, o = {}) {
    const G = this.G, def = MONSTERS[type];
    this.type = type; this.def = def;
    this.elite = !!o.elite; this.tutorial = !!o.tutorial; this.nest = o.nest || null; this.boss = type === 'king';
    this.scale = this.elite ? 1.35 : 1;
    this.rad = def.r * this.scale; this.height = def.h * this.scale;
    const tier = this.boss ? 1 : 1 + (ZONES[o.zone || 'meadow'].tier - 1) * 0.22;
    this.maxHp = this.hp = def.hp * G.diff.enemyHp * (this.elite ? 2.4 : 1) * (this.tutorial ? 0.5 : tier);
    this.dmg = def.dmg * G.diff.enemyDmg * (this.elite ? 1.3 : 1) * (this.boss ? 1 : 1 + (tier - 1) * 0.6);
    this.alive = true; this.immune = false; this.state = 'spawn'; this.t = 0; this.anim = rand(10);
    this.atkCool = rand(0.5, 1.5); this.yaw = rand(TAU); this.aggro = false; this.flashT = 0; this.air = 0; this.sub = 0; this.count = 0; this.wanderT = 0; this.seen = false;
    this.pos.set(x, heightAt(x, z), z); this.home.copy(this.pos); this.goal.copy(this.pos);
    this.vel.set(0, 0, 0); this.knock.set(0, 0, 0);
    if (def.move === 'fly') this.pos.y += 6;
    this.mesh = this.sys.takeMesh(type, this.elite);
    this.parts = this.mesh.userData;
    this.mesh.visible = true; this.mesh.scale.setScalar(0.01);
    this.mesh.position.copy(this.pos);
    if (this.parts.goo) { this.parts.goo.visible = true; this.parts.bad.visible = true; this.parts.good.visible = false; }
    if (this.boss) { this.state = 'sleep'; this.mesh.scale.setScalar(1); this.immune = false; }
    return this;
  }

  center(out) { return out.set(this.pos.x, this.pos.y + (this.def.move === 'fly' ? 0 : this.height * 0.5), this.pos.z); }

  hit(dmg, dir, source, push = 0) {
    if (!this.alive) return;
    const G = this.G;
    this.hp -= dmg; this.aggro = true;
    this.flashT = 0.09; this._flash(true);
    if (push && !this.boss && this.def.move !== 'root') this.knock.addScaledVector(dir, push / (0.6 + this.rad));
    if (source !== 'nuke' && source !== 'nest') {
      this.center(_v); _v.y += this.height * 0.45; _v.x += rand(-0.4, 0.4);
      G.fx.text(_v, String(Math.max(1, Math.round(dmg))), dmg >= 40 ? 'dmg big' : 'dmg');
      G.fx.burst(this.center(_v2), MONSTER_COLOR[this.type], 4, 4, { size: 0.4, life: 0.3 });
      G.audio.sfx('hit', { at: this.pos });
    }
    if (this.boss) { G.ui.targetBar(this.def.name, this.hp / this.maxHp, true); if (this.state === 'sleep') this.wake(); }
    if (this.hp <= 0) this.die(source);
  }

  _flash(on) {
    for (const m of this.parts.flashParts) {
      if (on) { if (!m.userData.mat) m.userData.mat = m.material; m.material = MAT.flash; }
      else if (m.userData.mat) m.material = m.userData.mat;
    }
  }

  die(source) {
    const G = this.G;
    this.alive = false; this._flash(false);
    this.center(_v);
    G.bus.emit('kill', { type: this.type, source, pos: this.pos, elite: this.elite, e: this });
    if (this.def.rescue) {
      // the goo pops off and the robot is good again
      this.state = 'rescued'; this.t = 0; this.immune = true;
      this.parts.goo.visible = false; this.parts.bad.visible = false; this.parts.good.visible = true;
      _v.y = this.pos.y + this.height * 1.2;
      G.fx.pop(_v, 0x9b4dff, 1);
      G.fx.text(_v, 'RESCUED!', 'good', 1.2, 1.4);
      G.audio.sfx('rescue', { at: this.pos });
      G.bus.emit('rescue', { pos: this.pos });
      G.pickups.loot(this.pos, { coins: rand(this.def.coins[0], this.def.coins[1]), parts: 1 });
      return;
    }
    if (this.boss) { this.state = 'dying'; this.t = 0; this.immune = true; G.audio.sfx('roar', { pitch: 0.7 }); return; }
    G.fx.pop(_v, this.elite ? ELITE_COLOR : MONSTER_COLOR[this.type], this.scale * (this.type === 'brute' ? 2 : 1));
    G.audio.sfx('pop', { at: this.pos, pitch: this.type === 'brute' ? 0.6 : rand(0.9, 1.2) });
    const [a, b] = this.def.coins;
    G.pickups.loot(this.pos, { coins: Math.round(rand(a, b) * (this.elite ? 3 : 1)), parts: this.type === 'brute' ? 2 : this.elite ? 2 : Math.random() < 0.24 ? 1 : 0, heart: G.player.hp < G.player.maxHp * 0.6 && Math.random() < 0.18 });
    this.sys.release(this);
  }

  // ---------- behaviour ----------
  update(dt) {
    const G = this.G, def = this.def, tp = G.targetPos;
    this.t += dt; this.anim += dt;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this._flash(false); }
    if (this.state === 'rescued') return this._rescued(dt);
    if (this.boss) return this._boss(dt);

    const px = this.pos.x, pz = this.pos.z;
    const dx = tp.x - px, dz = tp.z - pz, dist = Math.hypot(dx, dz);
    if (this.state === 'spawn') {
      const k = Math.min(1, this.t / 0.45);
      this.mesh.scale.setScalar(this.scale * (k < 1 ? k * (1.25 - 0.25 * k) : 1));
      if (k >= 1) this.state = 'idle';
    }
    // lose interest when the hero is safe at base
    const safe = G.safeAtBase && !this.tutorial;
    if (!safe && (dist < def.aggro || this.aggro) && dist < 120 && !this.tutorial) { if (this.state === 'idle') { this.state = 'chase'; if (!this.seen) { this.seen = true; G.bus.emit('seen', this.type); } } }
    else if (this.state === 'chase') { this.state = 'idle'; this.aggro = false; }
    this.atkCool -= dt;

    let speed = 0, wantYaw = this.yaw;
    const chase = this.state === 'chase';
    if (chase) wantYaw = Math.atan2(dx, dz);
    else if (this.state === 'idle' && def.move !== 'root') {
      // wander near home
      if (this.t > this.wanderT) { this.wanderT = this.t + rand(2, 5); const a = rand(TAU), r = rand(2, 9); this.goal.set(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r); }
      const gx = this.goal.x - px, gz = this.goal.z - pz;
      if (Math.hypot(gx, gz) > 1) { wantYaw = Math.atan2(gx, gz); speed = def.speed * 0.3; }
    }
    this.yaw = dampAngle(this.yaw, wantYaw, def.move === 'root' ? 4 : 6, dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let y = heightAt(px, pz), scaleY = 1, tilt = 0;
    const parts = this.parts;
    const reach = this.rad + G.targetRadius + 0.35;

    switch (def.move) {
      case 'hop': {
        const period = chase ? 0.72 : 1.3, ph = (this.anim % period) / period;
        if (chase) speed = def.speed * (ph > 0.3 ? 1.5 : 0.1);
        const hop = ph > 0.3 ? Math.sin(((ph - 0.3) / 0.7) * Math.PI) : 0;
        y += hop * (chase ? 0.9 : 0.4);
        scaleY = ph < 0.3 ? 1 - Math.sin((ph / 0.3) * Math.PI) * 0.22 : 1 + hop * 0.18;
        parts.eyes.scale.y = (this.anim % 3.1) < 0.12 ? 0.15 : 1;
        break;
      }
      case 'run': {
        if (chase) speed = def.speed;
        const sw = Math.sin(this.anim * (chase ? 16 : 6));
        parts.legL.rotation.x = sw * 0.8; parts.legR.rotation.x = -sw * 0.8;
        y += Math.abs(sw) * 0.08;
        parts.jaw.rotation.x = -(0.25 + (chase ? Math.abs(Math.sin(this.anim * 9)) * 0.55 : Math.sin(this.anim * 2) * 0.1 + 0.1));
        break;
      }
      case 'root': {
        const head = parts.head;
        head.position.y = 1.7 + Math.sin(this.anim * 2.2) * 0.08; head.rotation.z = Math.sin(this.anim * 1.4) * 0.12;
        if (chase && dist < def.range) {
          const wind = clamp(1 - this.atkCool / 0.5, 0, 1);
          head.scale.setScalar(1 + (this.atkCool < 0.5 ? wind * 0.3 : 0));
          if (this.atkCool <= 0) {
            this.atkCool = rand(2.0, 2.8);
            this._muzzle(_o); _d.copy(tp).sub(_o); const d3 = _d.length(), tt = d3 / 15;
            _d.y += 0.5 * 7 * tt * tt; _d.normalize();
            G.combat.fire({ origin: _o, dir: _d, speed: 15, dmg: this.dmg, color: 0xb04dff, owner: 'enemy', round: true, gravity: 7, size: 1.5, range: 70 });
            G.audio.sfx('spit', { at: this.pos });
          }
        } else head.scale.setScalar(1);
        break;
      }
      case 'fly': {
        // circle, then swoop through the hero
        const ground = y; y = this.pos.y;
        let targetY = ground + 6 + Math.sin(this.anim * 1.3) * 0.8;
        if (chase) {
          if (this.sub === 0) this.sub = this.anim + rand(1.5, 3);
          const swoop = this.anim > this.sub;
          if (swoop) { targetY = tp.y + 0.2; speed = def.speed * 1.5; if (this.anim > this.sub + 2.2 || dist < 1.2) this.sub = this.anim + rand(2, 3.5); }
          else { speed = def.speed * 0.7; wantYaw = Math.atan2(dx, dz) + 1.2; this.yaw = dampAngle(this.yaw, wantYaw, 3, dt); if (dist > 22) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 6, dt); }
        } else { speed = def.speed * 0.25; this.sub = 0; }
        y = damp(y, Math.max(targetY, ground + 1), 2.6, dt);
        const flap = Math.sin(this.anim * 18) * 0.7;
        parts.wingL.rotation.z = flap; parts.wingR.rotation.z = -flap;
        tilt = 0.25;
        break;
      }
      case 'walk': {
        const sw = Math.sin(this.anim * (this.type === 'brute' ? 4.5 : 8));
        if (this.type === 'brute') {
          if (this.state === 'slam') {
            const k = this.t / 0.85;
            parts.armL.rotation.x = parts.armR.rotation.x = k < 1 ? -k * 2.6 : -2.6 + Math.min(1, (k - 1) * 7) * 3.0;
            if (k >= 1 && !this.count) { this.count = 1; G.combat.shock(_v.copy(this.pos).addScaledVector(_v2.set(fx, 0, fz), 2.2), 7.5, this.dmg, 'enemy'); }
            if (k > 1.6) { this.state = 'chase'; this.atkCool = 2.2; this.count = 0; }
          } else {
            if (chase && dist > reach + 2.5) speed = def.speed;
            if (chase && dist < reach + 4 && this.atkCool <= 0) { this.state = 'slam'; this.t = 0; G.audio.sfx('growl', { at: this.pos }); }
            parts.armL.rotation.x = sw * 0.45 * (speed ? 1 : 0.2); parts.armR.rotation.x = -sw * 0.45 * (speed ? 1 : 0.2);
          }
          y += Math.abs(sw) * 0.1 * (speed ? 1 : 0);
        } else {
          // glitch bot keeps its distance and shoots
          if (chase) {
            if (dist > def.range * 0.7) speed = def.speed; else if (dist < 9) speed = -def.speed * 0.6;
            if (dist < def.range && this.atkCool <= 0) {
              this.atkCool = rand(1.3, 2.0);
              this._muzzle(_o); _d.copy(tp).sub(_o).normalize();
              G.combat.fire({ origin: _o, dir: _d, speed: 24, dmg: this.dmg, color: 0xff3344, owner: 'enemy', size: 1.3, range: 60 });
              G.audio.sfx('laser', { at: this.pos });
            }
          }
          parts.legL.rotation.x = sw * 0.6 * (speed ? 1 : 0); parts.legR.rotation.x = -sw * 0.6 * (speed ? 1 : 0);
          parts.head.rotation.z = Math.sin(this.anim * 9) * 0.06; parts.head.rotation.y = Math.sin(this.anim * 2.3) * 0.2;
        }
        break;
      }
    }

    // move
    let nx = px + fx * speed * dt + this.knock.x * dt, nz = pz + fz * speed * dt + this.knock.z * dt;
    this.knock.multiplyScalar(Math.max(0, 1 - 5 * dt));
    if (def.move !== 'fly' && heightAt(nx, nz) < -0.2) { nx = px; nz = pz; }
    if (!this.tutorial) {
      const hd = dist2(nx, nz, POI.base[0], POI.base[1]);
      if (hd < HOME_R) { const k = HOME_R / Math.max(hd, 1); nx = POI.base[0] + (nx - POI.base[0]) * k; nz = POI.base[1] + (nz - POI.base[1]) * k; }
    }
    this.vel.set((nx - px) / dt, 0, (nz - pz) / dt);
    this.pos.x = nx; this.pos.z = nz;
    if (def.move !== 'fly' && def.move !== 'root') G.world.collide(this.pos, this.rad * 0.6, this.pos.y);
    this.pos.y = y;

    // touch damage
    if (chase && def.attack !== 'spit' && def.attack !== 'laser' && def.attack !== 'slam' && this.atkCool <= 0) {
      const dy = Math.abs(tp.y - (this.pos.y + (def.move === 'fly' ? 0 : this.height * 0.5)));
      if (dist < reach && dy < this.height * 0.5 + 1.6) { this.atkCool = 1.1; if (G.hurt(this.dmg, this.pos)) { this.knock.set(-fx * 6, 0, -fz * 6); G.audio.sfx('chomp', { at: this.pos }); } }
    }

    const m = this.mesh;
    m.position.copy(this.pos);
    m.rotation.set(tilt, this.yaw, 0);
    if (this.state !== 'spawn') m.scale.set(this.scale * (2 - scaleY) ** 0.5, this.scale * scaleY, this.scale * (2 - scaleY) ** 0.5);

    // tidy up far-away ambient monsters
    if (!this.nest && !this.tutorial && dist > 165) this.sys.release(this);
  }

  _muzzle(out) { return out.copy(this.parts.muzzle).multiplyScalar(this.scale).applyAxisAngle(_v2.set(0, 1, 0), this.yaw).add(this.pos); }

  _rescued(dt) {
    const m = this.mesh, k = this.t;
    if (k < 1.3) { m.position.y = this.pos.y + Math.abs(Math.sin(k * 9)) * 0.5; m.rotation.y = this.yaw + k * 9; this.parts.legL.rotation.x = this.parts.legR.rotation.x = 0; }
    else {
      const up = k - 1.3; m.position.y = this.pos.y + up * up * 26; m.rotation.y += dt * 14;
      this.G.fx.spark(m.position.x, m.position.y, m.position.z, 0x6fe8ff, 1.1, 0.4);
      if (up > 1.5) this.sys.release(this);
    }
  }

  // ---------- the Goo King ----------
  wake() {
    if (this.state !== 'sleep') return;
    this.state = 'intro'; this.t = 0; this.G.bus.emit('bossIntro', this);
  }
  _boss(dt) {
    const G = this.G, tp = G.targetPos, m = this.mesh, parts = this.parts;
    const dx = tp.x - this.pos.x, dz = tp.z - this.pos.z, dist = Math.hypot(dx, dz);
    const rage = this.hp < this.maxHp * 0.5;
    let sy = 1 + Math.sin(this.anim * 2.2) * 0.03, y = heightAt(this.pos.x, this.pos.z);
    parts.crown.rotation.z = Math.sin(this.anim * 3) * 0.08; parts.crown.position.y = 7.75 + Math.sin(this.anim * 2.2) * 0.12;
    parts.eyes.scale.y = (this.anim % 4) < 0.15 ? 0.2 : 1;
    const toHome = dist2(this.pos.x, this.pos.z, POI.crater[0], POI.crater[1]);
    switch (this.state) {
      case 'sleep':
        if (dist < 70 && !G.world.shieldUp) this.wake();
        sy = 0.9 + Math.sin(this.anim * 1.2) * 0.04;
        break;
      case 'intro':
        sy = 1 + Math.sin(this.t * 14) * 0.08 * clamp(this.t, 0, 1);
        if (this.t > 3.2) { this.state = 'rest'; this.t = 1.2; }
        break;
      case 'rest':
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 3, dt);
        if (this.t > (rage ? 1.5 : 2.3)) {
          if (dist2(tp.x, tp.z, POI.crater[0], POI.crater[1]) > 135) { this.goal.set(POI.crater[0], 0, POI.crater[1]); this.state = 'windup'; this.count = toHome > 8 ? 99 : 0; this.t = 0; if (toHome <= 8) { this.state = 'sleep'; G.ui.targetBar(null); } }
          else if (this.sub % 2 === 0) { this.state = 'windup'; this.count = rage ? 4 : 3; this.t = 0; }
          else { this.state = 'spit'; this.count = rage ? 8 : 5; this.t = 0; }
          this.sub++;
        }
        break;
      case 'windup':
        sy = 1 - Math.min(1, this.t / 0.45) * 0.3;
        this.yaw = dampAngle(this.yaw, this.count === 99 ? Math.atan2(this.goal.x - this.pos.x, this.goal.z - this.pos.z) : Math.atan2(dx, dz), 8, dt);
        if (this.t > 0.45) {
          this.state = 'hop'; this.t = 0; this.home.copy(this.pos);
          if (this.count !== 99) { const r = Math.min(dist, 17); this.goal.set(this.pos.x + (dx / (dist || 1)) * r, 0, this.pos.z + (dz / (dist || 1)) * r); }
          else { const gd = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z); if (gd > 20) this.goal.set(this.pos.x + (this.goal.x - this.pos.x) / gd * 20, 0, this.pos.z + (this.goal.z - this.pos.z) / gd * 20); }
          G.audio.sfx('whoosh', { at: this.pos, pitch: 0.6 });
        }
        break;
      case 'hop': {
        const k = Math.min(1, this.t / 0.85);
        this.pos.x = lerp(this.home.x, this.goal.x, k); this.pos.z = lerp(this.home.z, this.goal.z, k);
        y = heightAt(this.pos.x, this.pos.z) + Math.sin(k * Math.PI) * 9;
        sy = 1 + Math.sin(k * Math.PI) * 0.25;
        if (k >= 1) {
          G.combat.shock(this.pos, 14, this.dmg, 'enemy');
          G.fx.shake(0.8);
          if (this.count !== 99 && this.sys.count('gloop', true) < 5) for (let i = 0; i < 2; i++) { const a = rand(TAU); this.sys.spawn('gloop', this.pos.x + Math.cos(a) * 7, this.pos.z + Math.sin(a) * 7, { zone: 'crater', nest: this }); }
          if (this.count === 99) { this.state = 'rest'; this.t = 5; }
          else { this.count--; if (this.count > 0) { this.state = 'windup'; this.t = 0.15; } else { this.state = 'rest'; this.t = 0; } }
        }
        break;
      }
      case 'spit':
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 6, dt);
        sy = 1 + Math.sin(this.t * 20) * 0.05;
        if (this.t > 0.3) {
          this.t = 0; this.count--;
          _o.set(this.pos.x + Math.sin(this.yaw) * 4.6, this.pos.y + 3.2, this.pos.z + Math.cos(this.yaw) * 4.6);
          _d.copy(tp).sub(_o); const tt = _d.length() / 21; _d.y += 0.5 * 6 * tt * tt; _d.x += rand(-3, 3); _d.z += rand(-3, 3); _d.normalize();
          G.combat.fire({ origin: _o, dir: _d, speed: 21, dmg: this.dmg * 0.6, color: 0xb04dff, owner: 'enemy', round: true, gravity: 6, size: 2.2, range: 110, splash: 3.2 });
          G.audio.sfx('spit', { at: this.pos, pitch: 0.7 });
          if (this.count <= 0) { this.state = 'rest'; this.t = 0; }
        }
        break;
      case 'dying': {
        sy = 1 + Math.sin(this.t * 30) * 0.12;
        if (Math.random() < dt * 14) { _v.set(this.pos.x + rand(-4, 4), this.pos.y + rand(1, 8), this.pos.z + rand(-4, 4)); G.fx.pop(_v, 0xa24dff, 1.6); G.audio.sfx('pop', { pitch: rand(0.6, 1.3) }); }
        if (this.t > 2.4) {
          this.center(_v); G.fx.pop(_v, 0xa24dff, 6); G.fx.boom(_v, 9, 0xd87aff); G.fx.confetti(_v, 80); G.fx.shake(1.4);
          G.audio.sfx('nuke', { pitch: 1.4 });
          G.pickups.loot(this.pos, { coins: 180, parts: 12, heart: true, spread: 3 });
          G.bus.emit('boss', this);
          G.ui.targetBar(null);
          this.sys.release(this);
          return;
        }
        break;
      }
    }
    // body slam on contact
    this.atkCool -= dt;
    if (this.state !== 'sleep' && this.state !== 'dying' && this.state !== 'intro' && dist < this.rad + G.targetRadius && Math.abs(tp.y - this.pos.y) < 9 && this.atkCool <= 0) { this.atkCool = 1.2; G.hurt(this.dmg * 0.7, this.pos); }
    this.pos.y = y;
    m.position.copy(this.pos); m.rotation.set(0, this.yaw, 0);
    const sxz = Math.sqrt(Math.max(0.3, 2 - sy));
    m.scale.set(sxz, sy, sxz);
    if (this.state !== 'sleep' && this.state !== 'dying' && dist < 150) G.ui.targetBar(this.def.name, this.hp / this.maxHp, true);
  }
}

// ─────────────────────────────────────────────────────────────
class Nest {
  constructor(sys, def) {
    this.sys = sys; this.G = sys.G; this.def = def; this.id = def.id;
    const [x, z] = def.pos;
    this.pos = new THREE.Vector3(x, heightAt(x, z), z);
    this.core = new THREE.Vector3(x, this.pos.y + 6.4, z);
    this.rad = 3; this.spawnT = 1; this.pulse = 0; this.t = 0;
    this.alive = !this.G.save.nests.includes(def.id);
    this.maxHp = this.hp = def.hp * this.G.diff.enemyHp;
    if (this.alive) this._build(); else this._flag(false);
  }
  _build() {
    this.mesh = Models.nest();
    this.mesh.position.copy(this.pos);
    this.G.scene.add(this.mesh);
    this.collider = this.G.world.addCollider(this.pos.x, this.pos.z, 5, this.pos.y + 6);
  }
  _flag(celebrate) {
    this.flag = Models.flagPole(0x58d16a);
    this.flag.position.copy(this.pos);
    this.G.scene.add(this.flag);
    if (celebrate) this.flag.scale.setScalar(0.01);
  }
  hit(dmg, owner) {
    if (!this.alive) return;
    const G = this.G;
    this.hp -= dmg; this.pulse = 1;
    G.ui.targetBar(this.def.name, Math.max(0, this.hp / this.maxHp), false);
    if (owner !== 'nuke') { G.fx.text(_v.copy(this.core).add(_v2.set(rand(-1, 1), 2.2, rand(-1, 1))), String(Math.round(dmg)), 'dmg'); G.audio.sfx('hit', { at: this.pos, pitch: 0.7 }); }
    if (this.hp <= 0) this.destroy();
  }
  destroy() {
    const G = this.G;
    this.alive = false; this.fade = 1;
    G.fx.boom(this.core, 7, 0xd87aff); G.fx.pop(this.core, 0xff5ad8, 4); G.fx.confetti(this.core, 50);
    G.audio.sfx('boom', { pitch: 0.7 }); G.audio.sfx('fanfare');
    G.fx.shake(0.9);
    G.pickups.loot(this.pos, { coins: 30 + ZONES[this.def.zone].tier * 12, parts: 5, heart: true, spread: 2.2, up: 6 });
    G.world.removeCollider(this.collider);
    for (const e of this.sys.list) if (e.alive && e.nest === this) e.hit(99999, _v.set(0, 1, 0), 'nest', 0);
    this._flag(true);
    G.save.nests.push(this.id);
    G.ui.targetBar(null);
    G.bus.emit('nest', this);
  }
  update(dt) {
    const G = this.G;
    if (!this.alive) {
      if (this.fade > 0) {
        // goo melts away, colour floods back
        this.fade = Math.max(0, this.fade - dt / 3);
        G.world.nestFade[this.id] = this.fade;
        G.world.recolor(this.pos.x, this.pos.z, 56);
        const k = this.fade;
        this.mesh.scale.set(0.3 + k * 0.7, k, 0.3 + k * 0.7); this.mesh.position.y = this.pos.y - (1 - k) * 2;
        this.flag.scale.setScalar(Math.min(1, (1 - k) * 2.2));
        if (Math.random() < dt * 12) { const a = rand(TAU), r = rand(4, 40); _v.set(this.pos.x + Math.cos(a) * r, 0, this.pos.z + Math.sin(a) * r); _v.y = heightAt(_v.x, _v.z) + 0.3; G.fx.burst(_v, 0x9bff7a, 5, 3, { size: 0.5, life: 0.7, up: 4, gravity: 3 }); }
        if (this.fade === 0) { G.scene.remove(this.mesh); this.mesh = null; G.world.redrawMap(); }
      }
      return;
    }
    this.t += dt;
    const p = this.mesh.userData;
    this.pulse = Math.max(0, this.pulse - dt * 5);
    p.core.scale.setScalar(1 + Math.sin(this.t * 3.2) * 0.09 + this.pulse * 0.3);
    p.ring.rotation.x = this.t * 1.2; p.ring.rotation.y = this.t * 0.8;
    const d = dist2(this.pos.x, this.pos.z, G.targetPos.x, G.targetPos.z);
    if (d < 85) {
      this.spawnT -= dt;
      const cap = 3 + ZONES[this.def.zone].tier;
      if (this.spawnT <= 0 && this.guardCount() < cap) {
        this.spawnT = 2.6 / G.diff.spawn;
        const a = rand(TAU), r = rand(7, 13);
        this.sys.spawn(pick(SPAWN_TABLE[this.def.zone]), this.pos.x + Math.cos(a) * r, this.pos.z + Math.sin(a) * r, { zone: this.def.zone, nest: this });
      }
    }
  }
}
Nest.prototype.guardCount = function () { let n = 0; for (const e of this.sys.list) if (e.alive && e.nest === this) n++; return n; };

// ─────────────────────────────────────────────────────────────
export class Enemies {
  constructor(G) {
    this.G = G;
    this.list = []; this.free = []; this.meshPool = {};
    this.nests = NESTS.map((n) => new Nest(this, n));
    for (const n of this.nests) if (!n.alive) G.world.nestFade[n.id] = 0;
    G.world.recolor(); G.world.redrawMap();
    this.spawnT = 2; this.maxAmbient = G.lowPower ? 9 : 13;
    this.king = null;
    this._pick = { point: new THREE.Vector3(), vel: null, dist: 0, ref: null };
  }

  takeMesh(type, elite) {
    const key = type + (elite ? '+' : '');
    const pool = this.meshPool[key] || (this.meshPool[key] = []);
    let m = pool.pop();
    if (!m) {
      m = Models[type](elite ? ELITE_COLOR : MONSTER_COLOR[type]);
      m.userData.key = key;
      m.traverse((o) => { if (o.isMesh && o.material !== MAT.glow) o.castShadow = true; });
      this.G.scene.add(m);
    }
    return m;
  }
  release(e) {
    e.alive = false; e.state = 'gone';
    if (e.mesh) { e._flash(false); e.mesh.visible = false; this.meshPool[e.mesh.userData.key].push(e.mesh); e.mesh = null; }
    if (e === this.king) this.king = null;
  }
  spawn(type, x, z, o = {}) {
    if (heightAt(x, z) < 0.5) return null;
    const e = this.free.pop() || new Enemy(this);
    e.init(type, x, z, o);
    this.list.push(e);
    this.G.fx.burst(e.center(_v), MONSTER_COLOR[type], 8, 4, { size: 0.6, life: 0.4, up: 2 });
    return e;
  }
  count(type, guardsOnly) { let n = 0; for (const e of this.list) if (e.alive && (!type || e.type === type) && (!guardsOnly || e.nest)) n++; return n; }

  spawnTutorial(px, pz, yaw) {
    for (let i = 0; i < 3; i++) {
      const a = yaw + (i - 1) * 0.5, r = 15 + i * 2;
      this.spawn('gloop', px - Math.sin(a) * r, pz - Math.cos(a) * r, { tutorial: true });
    }
  }
  ensureKing() {
    if (this.king || this.G.save.kingDown || this.G.world.shieldUp) return;
    this.king = this.spawn('king', POI.crater[0], POI.crater[1], { zone: 'crater' });
  }

  /** best aim-assist target inside a cone */
  pickTarget(origin, dir, cone, range) {
    let best = null, bs = 1e9;
    const out = this._pick;
    const test = (cx, cy, cz, rad, ref, vel) => {
      const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z, d = Math.hypot(vx, vy, vz);
      if (d > range || d < 0.5) return;
      const ang = Math.acos(clamp((vx * dir.x + vy * dir.y + vz * dir.z) / d, -1, 1));
      const allow = cone + Math.atan(rad / d) * 0.8;
      if (ang > allow) return;
      const s = ang / allow + (d / range) * 0.35;
      if (s < bs) { bs = s; best = ref; out.point.set(cx, cy, cz); out.vel = vel; out.dist = d; out.ref = ref; }
    };
    for (const e of this.list) { if (!e.alive || e.immune) continue; e.center(_v); test(_v.x, _v.y, _v.z, e.rad, e, e.vel); }
    for (const n of this.nests) if (n.alive) test(n.core.x, n.core.y, n.core.z, 2.2, n, null);
    return best ? out : null;
  }

  update(dt) {
    const G = this.G;
    for (const n of this.nests) n.update(dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (e.state === 'gone') { this.list.splice(i, 1); this.free.push(e); continue; }
      e.update(dt);
    }
    // soft separation so monsters do not stack
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (!a.alive || a.boss || a.def.move === 'root') continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (!b.alive || b.boss || b.def.move === 'root') continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, rr = a.rad + b.rad, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 0.0001) { const d = Math.sqrt(d2), k = ((rr - d) / d) * 0.5; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
      }
    }
    this._ambient(dt);
    this.ensureKing();
  }

  _ambient(dt) {
    const G = this.G, tp = G.targetPos;
    this.spawnT -= dt;
    if (this.spawnT > 0 || G.calm) return;
    this.spawnT = 0.7;
    const zone = zoneAt(tp.x, tp.z);
    if (zone === 'home') return;
    let ambient = 0;
    for (const e of this.list) if (e.alive && !e.nest && !e.tutorial && !e.boss) ambient++;
    const freed = this.nests.filter((n) => n.def.zone === zone).every((n) => !n.alive);
    let want = zone === 'crater' ? (G.world.shieldUp || G.save.kingDown ? 0 : 4) : freed ? 3 : this.maxAmbient * (0.55 + ZONES[zone].tier * 0.1);
    want = Math.round(want * G.diff.spawn);
    if (G.airborne) want = Math.min(want, 6);
    if (ambient >= want) return;
    // try a few spots on a ring around the hero, preferring ones off-screen
    G.camera.getWorldDirection(_d);
    for (let k = 0; k < 6; k++) {
      const a = rand(TAU), r = rand(36, 62);
      const x = tp.x + Math.cos(a) * r, z = tp.z + Math.sin(a) * r;
      if (heightAt(x, z) < 1) continue;
      if (dist2(x, z, POI.base[0], POI.base[1]) < HOME_R + 14) continue;
      const z2 = zoneAt(x, z);
      if (z2 === 'home') continue;
      if (z2 === 'crater' && (G.world.shieldUp || G.save.kingDown)) continue;
      if (G.world.shieldUp && dist2(x, z, POI.crater[0], POI.crater[1]) < 104) continue;
      const facing = (Math.cos(a) * _d.x + Math.sin(a) * _d.z);
      if (facing > 0.5 && r < 52 && k < 4) continue;
      if (G.world.blocked(x, heightAt(x, z) + 0.5, z)) continue;
      const fz = this.nests.filter((n) => n.def.zone === z2).every((n) => !n.alive);
      const type = fz ? 'gloop' : pick(SPAWN_TABLE[z2] || SPAWN_TABLE.meadow);
      this.spawn(type, x, z, { zone: z2, elite: !fz && Math.random() < 0.06 });
      break;
    }
  }
}

// ─────────────────────────────────────────────────────────────
/** rescued robots potter about the base */
export class BaseBots {
  constructor(G) { this.G = G; this.bots = []; this.sync(); }
  sync() {
    const want = Math.min(this.G.save.stats.rescued, 10);
    const cols = [0x35e4ff, 0xff6ec7, 0x8dff4a, 0xffd23f, 0xff8a3c, 0xb58cff];
    while (this.bots.length < want) {
      const m = Models.miniBot(cols[this.bots.length % cols.length]);
      const a = rand(TAU), r = rand(8, 30);
      const b = { m, x: POI.base[0] + Math.cos(a) * r, z: POI.base[1] + Math.sin(a) * r, yaw: rand(TAU), gx: 0, gz: 0, t: 0, ph: rand(9) };
      b.gx = b.x; b.gz = b.z;
      this.G.scene.add(m); this.bots.push(b);
    }
  }
  update(dt) {
    if (dist2(this.G.targetPos.x, this.G.targetPos.z, POI.base[0], POI.base[1]) > 160) return;
    for (const b of this.bots) {
      b.t -= dt; b.ph += dt;
      if (b.t <= 0) { b.t = rand(2, 6); const a = rand(TAU), r = rand(6, 34); b.gx = POI.base[0] + Math.cos(a) * r; b.gz = POI.base[1] + Math.sin(a) * r; }
      const dx = b.gx - b.x, dz = b.gz - b.z, d = Math.hypot(dx, dz);
      let hop = 0;
      if (d > 0.6) { b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 5, dt); b.x += Math.sin(b.yaw) * 2.2 * dt; b.z += Math.cos(b.yaw) * 2.2 * dt; hop = Math.abs(Math.sin(b.ph * 9)) * 0.12; }
      _v.set(b.x, 0, b.z); this.G.world.collide(_v, 0.5); b.x = _v.x; b.z = _v.z;
      b.m.position.set(b.x, heightAt(b.x, b.z) + hop, b.z); b.m.rotation.y = b.yaw;
    }
  }
}
