// ─────────────────────────────────────────────────────────────
// enemies — monsters with elements, status effects and weak
// spots, goo nests, the Goo King, and the spawner
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { MONSTERS, SPAWN_TABLE, NESTS, POI, ZONES, MONSTER_COLOR, ELITE_COLOR, ELEMENTS, ZONE_EL, elMul, counterOf } from './config.js';
import { clamp, damp, dampAngle, lerp, rand, pick, dist2, TAU, angleDelta } from './util.js';
import { gravityAt, lobDir } from './physics.js';
import { heightAt, zoneAt, waterLevel } from './world.js';
import { MAT } from './geo.js';
import * as Models from './models.js';
import * as Models2 from './models2.js';
import { BossCtrl } from './bosses.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const HOME_R = 90;
const model = (type) => Models[type] || Models2[type];
const AIRBORNE = { fly: 1, hover: 1 };

class Enemy {
  constructor(sys) {
    this.sys = sys; this.G = sys.G; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.knock = new THREE.Vector3(); this.home = new THREE.Vector3(); this.goal = new THREE.Vector3();
    this.st = { burn: 0, chill: 0, frozen: 0, shock: 0, crack: 0, poison: 0, dazzle: 0, wet: 0 };
  }

  init(type, x, z, o = {}) {
    const G = this.G, def = MONSTERS[type];
    this.type = type; this.def = def;
    this.elite = !!o.elite; this.tutorial = !!o.tutorial; this.nest = o.nest || null; this.boss = def.move === 'boss'; this.wave = !!o.wave;
    this.scale = (this.elite ? 1.35 : 1) * (o.scale || 1);
    this.rad = def.r * this.scale; this.height = def.h * this.scale;
    const zone = o.zone || 'meadow';
    // elemental affix from the island it lives on
    this.el = o.el || def.el || 'goo'; this.affix = false;
    if (!o.el && !this.boss && !def.rescue && !def.decoy && !this.tutorial && ZONE_EL[zone] && ZONE_EL[zone] !== def.el && Math.random() < 0.42) { this.el = ZONE_EL[zone]; this.affix = true; }
    this.weak = this.affix || o.el ? counterOf(this.el) : def.weak;
    const tier = this.boss ? 1 : 1 + (ZONES[zone].tier - 1) * 0.22 + (o.power || 0);
    this.maxHp = this.hp = def.hp * G.diff.enemyHp * (this.elite ? 2.4 : 1) * (this.tutorial ? 0.5 : tier) * (def.decoy ? 1 / G.diff.enemyHp : 1);
    this.dmg = def.dmg * G.diff.enemyDmg * (this.elite ? 1.3 : 1) * (this.boss ? 1 : 1 + (tier - 1) * 0.6);
    this.alive = true; this.immune = false; this.state = 'spawn'; this.t = 0; this.anim = rand(10);
    this.atkCool = rand(0.5, 1.5); this.yaw = rand(TAU); this.aggro = !!o.aggro; this.flashT = 0; this.air = 0; this.sub = 0; this.count = 0; this.wanderT = 0; this.seen = false;
    this.armor = 1; this.wpClosed = false; this.wpY = undefined; this.wpR = 0; this.stagger = 0; this.cold = 0; this.burnDps = 0; this.poisonDps = 0; this.stTick = 0; this.tgt = null; this.tgtT = 0; this.fade = 1; this.lastBy = null;
    for (const k in this.st) this.st[k] = 0;
    this.pos.set(x, heightAt(x, z), z); this.home.copy(this.pos); this.goal.copy(this.pos);
    this.vel.set(0, 0, 0); this.knock.set(0, 0, 0);
    if (def.move === 'fly') this.pos.y += 6;
    if (def.move === 'hover') this.pos.y += 3.4;
    const color = this.elite ? ELITE_COLOR : this.affix ? _c.set(MONSTER_COLOR[type]).lerp(_c2.set(ELEMENTS[this.el].color), 0.62).getHex() : MONSTER_COLOR[type];
    this.color = color;
    this.mesh = this.sys.takeMesh(type, color);
    this.parts = this.mesh.userData;
    this.mesh.visible = true; this.mesh.scale.setScalar(0.01);
    this.mesh.position.copy(this.pos);
    if (this.parts.goo && this.parts.bad) { this.parts.goo.visible = true; this.parts.bad.visible = true; this.parts.good.visible = false; }
    if (this.parts.mound) { this.parts.mound.visible = false; this.parts.top.visible = true; }
    if (this.parts.mat) this.parts.mat.opacity = 0.8;
    this.ctrl = null;
    if (type === 'king') { this.state = 'sleep'; this.mesh.scale.setScalar(1); }
    else if (this.boss) { this.ctrl = new BossCtrl(this); this.mesh.scale.setScalar(1); }
    return this;
  }

  center(out) { return out.set(this.pos.x, this.pos.y + (AIRBORNE[this.def.move] ? 0 : this.height * 0.5), this.pos.z); }
  /** weak spot centre → returns its radius, or 0 when there is none right now */
  weakPoint(out) {
    if (this.wpY !== undefined) { out.set(this.pos.x, this.pos.y + this.wpY, this.pos.z); return this.wpClosed ? 0 : this.wpR; }
    const wp = this.def.wp;
    if (!wp || this.wpClosed) return 0;
    out.set(this.pos.x, this.pos.y + this.height * wp[0], this.pos.z);
    return this.rad * wp[1] + 0.25;
  }

  applyStatus(el, dmg, potent) {
    const st = this.st, k = potent ? 2 : 1, b = this.boss;
    switch (el) {
      case 'fire': if (st.wet > 0) { st.wet = 0; this.center(_v); this.G.fx.puff(_v, _v2.set(0, 2.5, 0), 1.2, 0.8, 0xffffff, 0xd8e4ee, 1.6, -1.5, 1); break; }   // water boils off first: no flames on a soaked monster
        st.burn = 3 * k; this.burnDps = Math.max(this.burnDps, Math.min(dmg * 0.4, this.maxHp * (b ? 0.003 : 0.07)) + 2); break;
      case 'ice':
        st.chill = 2.8 * k;
        if (!b) { this.cold += Math.min(0.6, dmg / this.maxHp * 1.6 + 0.16); if (this.cold >= 1 && st.frozen <= 0) { st.frozen = 1.8 * k; this.cold = 0; this.center(_v); this.G.fx.burst(_v, 0xbfeaff, 14, 5, { size: 0.6, life: 0.6 }); this.G.audio.sfx('ice', { at: this.pos }); } }
        break;
      case 'volt': if (!b) st.shock = 0.4; break;
      case 'earth': st.crack = 4.5 * k; break;
      case 'toxin': st.poison = 5 * k; this.poisonDps = Math.max(this.poisonDps, Math.min(dmg * 0.25, this.maxHp * (b ? 0.002 : 0.05)) + 1.5); break;
      case 'light': st.dazzle = 3.5 * k; break;
    }
  }

  /** drenched by a bubble: fires go out, Volt and Ice bite harder for a few seconds */
  soak(sec = 5) {
    const st = this.st, G = this.G;
    if (st.burn > 0) { st.burn = 0; this.burnDps = 0; this.center(_v); G.fx.puff(_v, _v2.set(0, 2.5, 0), 1.3, 0.9, 0xffffff, 0xd8e4ee, 1.6, -1.5, 1); G.audio.sfx('steam', { at: this.pos, vol: 0.5 }); }
    if (st.wet <= 0 && !this.boss) { this.center(_v); _v.y += this.height * 0.6; G.fx.text(_v, 'SOAKED', 'dmg el-ice', 1.2, 0.8); }
    st.wet = Math.max(st.wet, sec);
    if (this.el === 'fire' && !this.boss) st.chill = Math.max(st.chill, 1.6);           // embers splutter and slow
  }

  /** o: { el, crit, weak, by, item, quiet, chained, potent } → damage dealt */
  hit(dmg, dir, source, push = 0, o = {}) {
    if (!this.alive) return 0;
    const G = this.G, st = this.st, el = o.el && o.el !== 'goo' ? o.el : null;
    let mul = this.armor;
    if (el) mul *= elMul(el, this);
    if (st.crack > 0) mul *= 1.25;
    if (st.frozen > 0) mul *= 1.3;
    if (st.wet > 0 && el) mul *= el === 'volt' || el === 'ice' ? 1.35 : el === 'fire' ? 0.7 : 1;      // water conducts, freezes — and does not burn
    if (this.stagger > 0) mul *= 1.6;
    dmg *= mul;
    this.hp -= dmg; this.aggro = true; if (o.by) this.lastBy = o.by;
    // a blink per hit, rate-limited so stream weapons do not paint the monster solid white
    if (G.time >= (this.flashNext || 0)) { this.flashT = this.boss ? 0.06 : 0.085; this.flashNext = G.time + (this.boss ? 0.45 : 0.22); this._flash(true); }
    if (push && !this.boss && this.def.move !== 'root') this.knock.addScaledVector(dir, push * (st.crack > 0 ? 1.6 : 1) / (0.6 + this.rad));
    const passive = source === 'dot' || source === 'zone';
    if (el && !passive) this.applyStatus(el, dmg, o.potent);
    if (el === 'volt' && !o.chained && !passive && source !== 'weather') {
      let best = null, bd = 9.5;
      for (const e of this.sys.list) { if (e === this || !e.alive || e.immune) continue; const d = e.pos.distanceTo(this.pos); if (d < bd) { bd = d; best = e; } }
      if (best) { G.hazards.bolt(this.center(_v).clone(), best.center(_v2).clone(), 0xffe890, 0.14, 0.16, 0.12); best.hit(dmg * 0.4, dir, source, 0, { el: 'volt', chained: true, by: o.by, quiet: false }); }
    }
    if (source !== 'nuke' && source !== 'nest' && !o.quiet) {
      this.center(_v); _v.y += this.height * 0.45; _v.x += rand(-0.4, 0.4);
      const big = o.crit || o.weak || dmg >= 60;
      G.fx.text(_v, (o.weak ? '◎ ' : '') + String(Math.max(1, Math.round(dmg))) + (o.crit ? '!' : ''), 'dmg' + (big ? ' big' : '') + (o.weak ? ' weak' : '') + (o.crit ? ' crit' : '') + (el ? ' el-' + el : '') + (passive ? ' dot' : '') + (mul < 0.8 ? ' resist' : ''), passive ? 0.9 : 1.6, passive ? 0.6 : 0.9);
      if (!passive) { G.fx.burst(this.center(_v2), el ? ELEMENTS[el].color : this.color, o.weak ? 9 : 4, o.weak ? 7 : 4, { size: o.weak ? 0.6 : 0.4, life: 0.3 }); G.audio.sfx(o.weak ? 'weak' : 'hit', { at: this.pos }); }
    }
    if ((source === 'player' || o.by === 'player') && !passive) G.onHit?.(this, dmg, o, this.hp <= 0);
    if (this.ctrl) this.ctrl.onHit(dmg, o, el);
    else if (this.boss) { G.ui.bossBar(this, this.hp / this.maxHp); if (this.state === 'sleep') this.wake(); }
    if (this.hp <= 0) this.die(source, o);
    return dmg;
  }

  _flash(on) {
    for (const m of this.parts.flashParts) {
      if (on) { if (!m.userData.mat) m.userData.mat = m.material; m.material = this.boss || this.rad > 2.4 ? MAT.flashBig : MAT.flash; }
      else if (m.userData.mat) m.material = m.userData.mat;
    }
  }

  die(source, o = {}) {
    const G = this.G;
    this.alive = false; this._flash(false);
    this.center(_v);
    G.bus.emit('kill', { type: this.type, source, pos: this.pos, elite: this.elite, e: this, el: o.el, by: o.by || this.lastBy, weak: !!o.weak, crit: !!o.crit, item: o.item });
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
    if (this.boss) { this.state = 'dying'; this.t = 0; this.immune = true; G.audio.sfx('roar', { pitch: 0.7 }); if (this.ctrl) this.ctrl.die(); return; }
    if (this.def.decoy) { G.fx.burst(_v, 0xdff6ff, 26, 12, { size: 0.7, life: 0.7, gravity: 12 }); G.audio.sfx('ice', { at: this.pos }); this.sys.release(this); return; }
    const big = this.type === 'brute' || this.type === 'golem';
    G.fx.pop(_v, this.color, this.scale * (big ? 2 : 1));
    G.audio.sfx('pop', { at: this.pos, pitch: big ? 0.6 : rand(0.9, 1.2) });
    // walking bombs go off — and take their friends with them
    if (this.type === 'boomer' && source !== 'nest') G.hazards.strike({ x: this.pos.x, z: this.pos.z, r: 6.5, delay: 0.32, dmg: this.dmg * (source === 'self' ? 1 : 0.8), el: 'fire', kind: 'burst', owner: 'weather', linger: 2.5, by: o.by || this.lastBy });
    if (source !== 'self') G.loot.drop(this, o);
    this.sys.release(this);
  }

  _pickTgt() {
    const G = this.G; this.tgtT = rand(0.8, 1.4);
    let best = null, bd = G.invulnerable ? 1e9 : this.pos.distanceTo(G.targetPos);
    if (G.squad) for (const m of G.squad.active) { if (m.down) continue; const d = this.pos.distanceTo(m.pos) * (m.taunt > 0 ? 0.4 : 1.35); if (d < bd) { bd = d; best = m; } }
    this.tgt = best;
  }
  /** hurt whatever this monster is chasing */
  strike(dmg, from) { const t = this.tgt; if (this.st.poison > 0) dmg *= 0.7; return t ? t.hurt(dmg, from, this.el) : this.G.hurt(dmg, from, this.el); }

  _status(dt) {
    const st = this.st, G = this.G;
    for (const k in st) if (st[k] > 0) st[k] -= dt;
    if (this.cold > 0) this.cold = Math.max(0, this.cold - dt * 0.12);
    this.stTick -= dt;
    if (this.stTick > 0) return;
    this.stTick = 0.5;
    if (st.burn > 0) { this.hit(this.burnDps * 0.5, UP, 'dot', 0, { el: 'fire' }); if (!this.alive) return; this.center(_v); G.fx.puff(_v, _v2.set(0, 3, 0), 0.9, 0.5, 0xffc060, 0x402010, 0.8, -3, 1); } else this.burnDps = 0;
    if (st.poison > 0) { this.hit(this.poisonDps * 0.5, UP, 'dot', 0, { el: 'toxin' }); if (!this.alive) return; this.center(_v); G.fx.spark(_v.x + rand(-0.4, 0.4), _v.y + 0.5, _v.z, 0x8dff4a, 0.8, 0.5); } else this.poisonDps = 0;
    if (st.chill > 0 || st.frozen > 0) { this.center(_v); G.fx.spark(_v.x + rand(-0.5, 0.5), _v.y + rand(-0.3, 0.6), _v.z + rand(-0.5, 0.5), 0xbfeaff, 0.7, 0.5); }
    if (st.crack > 0) { this.center(_v); G.fx.spark(_v.x, _v.y + this.height * 0.3, _v.z, 0xd89a5a, 0.7, 0.4); }
    if (st.wet > 0) { this.center(_v); G.fx.burst(_v.set(_v.x + rand(-this.rad, this.rad) * 0.6, _v.y - this.height * 0.2, _v.z + rand(-this.rad, this.rad) * 0.6), 0x9fe8f0, 2, 0.6, { size: 0.22, life: 0.5, up: 0, gravity: 9.81 }); }
    if (this.affix && Math.random() < 0.7) { this.center(_v); G.fx.spark(_v.x + rand(-this.rad, this.rad), _v.y + rand(-0.4, 0.8), _v.z + rand(-this.rad, this.rad), ELEMENTS[this.el].color, 0.8, 0.5); }
  }

  // ---------- behaviour ----------
  update(dt) {
    const G = this.G, def = this.def;
    this.t += dt; this.anim += dt;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this._flash(false); }
    if (this.state === 'rescued') return this._rescued(dt);
    this._status(dt);
    // a boss keeps updating while it falls apart
    if (this.boss) { if (!this.alive && this.state !== 'dying') return; return this.ctrl ? this.ctrl.update(dt) : this._boss(dt); }
    if (!this.alive) return;
    if ((this.tgtT -= dt) <= 0) this._pickTgt();
    const tgt = this.tgt && !this.tgt.down ? this.tgt : null, tp = tgt ? tgt.aim : G.targetPos, tRad = tgt ? 0.5 : G.targetRadius;
    const st = this.st;

    const px = this.pos.x, pz = this.pos.z;
    const dx = tp.x - px, dz = tp.z - pz, dist = Math.hypot(dx, dz);
    if (this.state === 'spawn') {
      const k = Math.min(1, this.t / 0.45);
      this.mesh.scale.setScalar(this.scale * (k < 1 ? k * (1.25 - 0.25 * k) : 1));
      if (k >= 1) this.state = 'idle';
    }
    // lose interest when the hero is safe at base
    const safe = !tgt && G.safeAtBase && !this.tutorial && !this.wave;
    if (!safe && (dist < def.aggro || this.aggro) && dist < 130 && !this.tutorial) { if (this.state === 'idle') { this.state = 'chase'; if (!this.seen) { this.seen = true; G.bus.emit('seen', this.type); } } }
    else if (this.state === 'chase') { this.state = 'idle'; this.aggro = false; }
    const stunned = st.frozen > 0 || st.shock > 0;
    if (!stunned) this.atkCool -= dt * (st.chill > 0 ? 0.6 : 1);

    let speed = 0, wantYaw = this.yaw;
    const chase = this.state === 'chase' && !stunned;
    if (chase) wantYaw = Math.atan2(dx, dz);
    else if (this.state === 'idle' && def.move !== 'root' && !stunned) {
      // wander near home
      if (this.t > this.wanderT) { this.wanderT = this.t + rand(2, 5); const a = rand(TAU), r = rand(2, 9); this.goal.set(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r); }
      const gx = this.goal.x - px, gz = this.goal.z - pz;
      if (Math.hypot(gx, gz) > 1) { wantYaw = Math.atan2(gx, gz); speed = def.speed * 0.3; }
    }
    if (!stunned) this.yaw = dampAngle(this.yaw, wantYaw, def.move === 'root' ? 4 : 6, dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let y = heightAt(px, pz), scaleY = 1, tilt = 0;
    const parts = this.parts;
    const reach = this.rad + tRad + 0.35;
    const elCol = ELEMENTS[this.el].color;

    if (!stunned) switch (def.move) {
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
      case 'swarm': {
        // skitters zig-zag in and nip
        if (chase) { speed = def.speed; this.yaw += Math.sin(this.anim * 5 + this.home.x) * 0.9 * dt * 3; }
        const sw = Math.sin(this.anim * (speed ? 30 : 8)) * 0.35;
        parts.legsA.rotation.x = sw; parts.legsB.rotation.x = -sw;
        parts.body.rotation.x = Math.sin(this.anim * 14) * 0.05;
        break;
      }
      case 'bomb': {
        const sw = Math.sin(this.anim * (chase ? 15 : 6));
        parts.legL.rotation.x = sw * 0.8; parts.legR.rotation.x = -sw * 0.8; y += Math.abs(sw) * 0.1;
        if (this.state === 'fuse') {
          const k = this.t / 0.85;
          scaleY = 1 + Math.sin(this.t * 40) * 0.06 + k * 0.25; parts.core.scale.setScalar(1 + k * 0.5);
          if (Math.random() < 0.5) G.fx.spark(px + rand(-0.5, 0.5), y + 2.4, pz + rand(-0.5, 0.5), 0xffd060, 0.8, 0.3);
          if (k >= 1) { this.hp = 0; this.die('self'); return; }
        } else {
          parts.core.scale.setScalar(1 + Math.sin(this.anim * 6) * 0.05);
          if (chase) { speed = def.speed; if (dist < reach + 2.2) { this.state = 'fuse'; this.t = 0; G.audio.sfx('fuse', { at: this.pos }); } }
        }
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
            this._muzzle(_o); lobDir(_d, _o, tp, 18, gravityAt(_o.x));
            G.combat.fire({ origin: _o, dir: _d, speed: 18, dmg: this.dmg, color: elCol, owner: 'enemy', round: true, gravity: gravityAt(_o.x), size: 1.5, range: 70, el: this.el });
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
      case 'hover': {
        // stingers and jellies hang in the air, strafe, and attack from range
        const ground = Math.max(y, waterLevel(px)); y = this.pos.y;
        const jelly = this.type === 'jelly';
        y = damp(y, ground + (jelly ? 3.2 : 4.2) + Math.sin(this.anim * 1.7) * 0.5, 2.5, dt);
        if (chase) {
          const want = def.range * 0.62;
          if (dist > want + 3) speed = def.speed; else if (dist < want - 4) speed = -def.speed * 0.7;
          else { this.knock.x += fz * Math.sin(this.anim * 0.9 + this.home.z) * dt * 9; this.knock.z -= fx * Math.sin(this.anim * 0.9 + this.home.z) * dt * 9; }
          if (dist < def.range && this.atkCool <= 0) {
            if (jelly) { this.atkCool = rand(3.2, 4.4); G.hazards.strike({ x: tp.x + rand(-1.5, 1.5), z: tp.z + rand(-1.5, 1.5), r: 3.6, delay: 1.15, dmg: this.dmg, el: 'volt', kind: 'bolt', owner: 'enemy' }); G.audio.sfx('bolt', { at: this.pos }); this.sub = 1; }
            else { this.atkCool = rand(1.7, 2.5); this._muzzle(_o); _d.copy(tp).sub(_o).normalize(); G.combat.fire({ origin: _o, dir: _d, speed: 30, dmg: this.dmg, color: 0xb8ff4a, owner: 'enemy', size: 1.1, range: 60, el: 'toxin' }); G.audio.sfx('spit', { at: this.pos, pitch: 1.6 }); }
          }
        } else speed = def.speed * 0.2;
        if (jelly) { const pulse = Math.sin(this.anim * 3.2); parts.dome.scale.set(1 + pulse * 0.08, 1 - pulse * 0.1, 1 + pulse * 0.08); parts.tent.scale.y = 1 + pulse * 0.15; this.sub = Math.max(0, this.sub - dt * 1.4); parts.core.scale.setScalar(1 + this.sub * 0.8 + pulse * 0.05); }
        else { const flap = Math.sin(this.anim * 55) * 0.5; parts.wingL.rotation.z = 0.3 + flap; parts.wingR.rotation.z = -0.3 - flap; parts.tail.rotation.x = Math.sin(this.anim * 3) * 0.15 - (this.atkCool < 0.4 ? 0.5 : 0); tilt = 0.15; }
        break;
      }
      case 'ghost': {
        // wisps fade out (untouchable), drift somewhere new, then fade back in to attack
        const period = 5.2, ph = this.anim % period, solid = ph < 3.2 || def.decoy;
        const want = solid ? Math.min(1, (ph + 0.001) * 2.5, (3.2 - ph) * 2.5 + (def.decoy ? 9 : 0)) : 0;
        this.fade = damp(this.fade, clamp(want, 0, 1), 8, dt);
        this.immune = this.fade < 0.35;
        if (parts.mat) parts.mat.opacity = 0.12 + this.fade * 0.72;
        if (parts.face) parts.face.visible = this.fade > 0.3;
        y += 0.5 + Math.sin(this.anim * 1.8) * 0.3;
        if (chase) {
          if (!solid) { speed = def.speed * 2.2; wantYaw = Math.atan2(dx, dz) + (this.home.x % 2 > 1 ? 1.3 : -1.3); this.yaw = dampAngle(this.yaw, wantYaw, 5, dt); }
          else if (dist > def.range * 0.6) speed = def.speed;
          if (solid && this.fade > 0.8 && dist < def.range && this.atkCool <= 0) {
            this.atkCool = rand(1.9, 2.7);
            this._muzzle(_o); _d.copy(tp).sub(_o).normalize();
            G.combat.fire({ origin: _o, dir: _d, speed: 16, dmg: this.dmg, color: 0x9fe8ff, owner: 'enemy', round: true, size: 1.4, range: 60, el: 'ice', homing: 1.4 });
            G.audio.sfx('spit', { at: this.pos, pitch: 1.9 });
          }
        }
        if (parts.pose) { parts.pose({ t: this.anim, move: 0, wind: this.atkCool < 0.5 ? 1 - this.atkCool * 2 : 0, strike: 0, stun: false }); y -= 1.2; }
        break;
      }
      case 'burrow': {
        // dig → chase under the sand → burst out under the hero → fight → dig again
        const under = this.state === 'dig' || this.sub === 1;
        if (this.state === 'chase' && this.sub === 0 && this.count <= 0 && dist > 7) { this.sub = 1; this.count = 0; G.audio.sfx('dig', { at: this.pos }); }
        if (this.sub === 1) {
          this.immune = true; parts.top.visible = false; parts.mound.visible = true; parts.mound.rotation.y += dt * 3;
          if (chase) speed = def.speed * 1.5;
          if (Math.random() < 0.5) G.fx.puff(_v.set(px + rand(-0.8, 0.8), y + 0.3, pz + rand(-0.8, 0.8)), _v2.set(0, 2, 0), 0.9, 0.5, 0xc8a880, 0x8a6a4a, 1, 2, 1);
          if (dist < 2.2 || !chase) { this.sub = 2; this.t = 0; G.hazards.strike({ x: px, z: pz, r: 4.2, delay: 0.7, dmg: this.dmg, el: 'earth', kind: 'quake', owner: 'enemy' }); }
        } else if (this.sub === 2) {
          speed = 0; parts.mound.scale.setScalar(1 + this.t * 0.6);
          if (this.t > 0.7) { this.sub = 0; this.immune = false; parts.top.visible = true; parts.mound.visible = false; parts.mound.scale.setScalar(1); this.count = rand(4.5, 7); this.air = 0.5; G.fx.debris(this.pos, 0xa08060, 8, 9, { size: 0.5, life: 1 }); }
        } else {
          this.count -= dt; this.air = Math.max(0, this.air - dt * 1.6); y += Math.sin(Math.min(1, this.air * 2) * Math.PI) * 1.6;
          if (chase && dist > reach) speed = def.speed * 0.55;
          const sw = Math.sin(this.anim * 9);
          parts.clawL.rotation.y = 0.5 + sw * 0.2; parts.clawR.rotation.y = -0.5 - sw * 0.2;
          parts.tail.rotation.x = Math.sin(this.anim * 2) * 0.1 + (this.atkCool < 0.35 ? 0.9 : 0);
        }
        break;
      }
      case 'golem': {
        const sw = Math.sin(this.anim * 3.6);
        if (this.state === 'stomp' || this.state === 'throw') {
          const k = this.t / 0.95; this.wpClosed = false; this.armor = 1;
          parts.armL.rotation.x = parts.armR.rotation.x = k < 1 ? -k * 2.7 : -2.7 + Math.min(1, (k - 1) * 7) * 3.1;
          parts.heart.scale.setScalar(1 + Math.min(1, k) * 0.25);
          if (k >= 1 && !this.count) {
            this.count = 1;
            if (this.state === 'stomp') { G.combat.shock(_v.copy(this.pos).addScaledVector(_v2.set(fx, 0, fz), 2.4), 9.5, this.dmg, 'enemy', this.el); if (this.el !== 'earth' && this.el !== 'goo') G.hazards.zone({ x: px + fx * 2.4, z: pz + fz * 2.4, r: 5, life: 3.5, el: this.el, dps: this.dmg * 0.3 }); }
            else { this._muzzle(_o); lobDir(_d, _o, tp, 25, gravityAt(_o.x)); G.combat.fire({ origin: _o, dir: _d, speed: 25, dmg: this.dmg * 0.8, color: elCol, owner: 'enemy', round: true, gravity: gravityAt(_o.x), size: 2.6, range: 90, splash: 4.5, el: this.el }); G.audio.sfx('whoosh', { at: this.pos, pitch: 0.7 }); }
          }
          if (k > 2.4) { this.state = 'chase'; this.atkCool = 2.6; this.count = 0; }
        } else {
          this.wpClosed = true; this.armor = 0.55; parts.heart.scale.setScalar(0.8 + Math.sin(this.anim * 3) * 0.04);
          if (chase && dist > reach + 3) speed = def.speed;
          if (chase && this.atkCool <= 0) { if (dist < reach + 5) { this.state = 'stomp'; this.t = 0; G.audio.sfx('growl', { at: this.pos, pitch: 0.7 }); } else if (dist < def.range) { this.state = 'throw'; this.t = 0; G.audio.sfx('growl', { at: this.pos }); } }
          parts.armL.rotation.x = sw * 0.4 * (speed ? 1 : 0.2); parts.armR.rotation.x = -sw * 0.4 * (speed ? 1 : 0.2);
          y += Math.abs(sw) * 0.12 * (speed ? 1 : 0);
        }
        break;
      }
      case 'walk': {
        const sw = Math.sin(this.anim * (this.type === 'brute' ? 4.5 : 8));
        if (this.type === 'brute') {
          if (this.state === 'slam') {
            const k = this.t / 0.85;
            parts.armL.rotation.x = parts.armR.rotation.x = k < 1 ? -k * 2.6 : -2.6 + Math.min(1, (k - 1) * 7) * 3.0;
            if (k >= 1 && !this.count) { this.count = 1; G.combat.shock(_v.copy(this.pos).addScaledVector(_v2.set(fx, 0, fz), 2.2), 7.5, this.dmg, 'enemy', this.el); }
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
              G.combat.fire({ origin: _o, dir: _d, speed: 24, dmg: this.dmg, color: this.affix ? elCol : 0xff3344, owner: 'enemy', size: 1.3, range: 60, el: this.el });
              G.audio.sfx('laser', { at: this.pos });
            }
          }
          parts.legL.rotation.x = sw * 0.6 * (speed ? 1 : 0); parts.legR.rotation.x = -sw * 0.6 * (speed ? 1 : 0);
          parts.head.rotation.z = Math.sin(this.anim * 9) * 0.06; parts.head.rotation.y = Math.sin(this.anim * 2.3) * 0.2;
        }
        break;
      }
    }
    else if (AIRBORNE[def.move]) y = this.pos.y;
    if (st.chill > 0) speed *= 0.55;

    // move
    let nx = px + fx * speed * dt + this.knock.x * dt, nz = pz + fz * speed * dt + this.knock.z * dt;
    this.knock.multiplyScalar(Math.max(0, 1 - 5 * dt));
    const flying = AIRBORNE[def.move] || def.move === 'ghost';
    if (!flying && heightAt(nx, nz) < waterLevel(nx) - 0.2) { nx = px; nz = pz; }
    if (!this.tutorial) {
      const hd = dist2(nx, nz, POI.base[0], POI.base[1]);
      if (hd < HOME_R) { const k = HOME_R / Math.max(hd, 1); nx = POI.base[0] + (nx - POI.base[0]) * k; nz = POI.base[1] + (nz - POI.base[1]) * k; }
    }
    this.vel.set((nx - px) / dt, 0, (nz - pz) / dt);
    this.pos.x = nx; this.pos.z = nz;
    if (!flying && def.move !== 'root' && this.sub !== 1) G.world.collide(this.pos, this.rad * 0.6, this.pos.y);
    this.pos.y = y;

    // touch damage
    if (chase && !this.immune && (def.attack === 'melee' || def.attack === 'swoop' || def.attack === 'sting') && this.atkCool <= 0) {
      const dy = Math.abs(tp.y - (this.pos.y + (AIRBORNE[def.move] ? 0 : this.height * 0.5)));
      if (dist < reach && dy < this.height * 0.5 + 1.6) { this.atkCool = def.move === 'swarm' ? 0.8 : 1.1; if (this.strike(this.dmg, this.pos)) { this.knock.set(-fx * 6, 0, -fz * 6); G.audio.sfx('chomp', { at: this.pos }); } }
    }

    const m = this.mesh;
    m.position.copy(this.pos);
    m.rotation.set(tilt, this.yaw, st.frozen > 0 ? 0.12 : 0);
    if (this.state !== 'spawn') m.scale.set(this.scale * (2 - scaleY) ** 0.5, this.scale * scaleY, this.scale * (2 - scaleY) ** 0.5);

    // tidy up far-away ambient monsters
    if (!this.nest && !this.tutorial && !this.wave && Math.hypot(G.targetPos.x - px, G.targetPos.z - pz) > 175) this.sys.release(this);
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
          if (dist2(tp.x, tp.z, POI.crater[0], POI.crater[1]) > 135) { this.goal.set(POI.crater[0], 0, POI.crater[1]); this.state = 'windup'; this.count = toHome > 8 ? 99 : 0; this.t = 0; if (toHome <= 8) { this.state = 'sleep'; G.ui.bossBar(null); this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2); } }
          else if (this.sub % 3 === 0) { this.state = 'windup'; this.count = rage ? 4 : 3; this.t = 0; }
          else if (this.sub % 3 === 1) { this.state = 'spit'; this.count = rage ? 8 : 5; this.t = 0; }
          else { this.state = 'rain'; this.count = rage ? 12 : 7; this.t = 0; G.audio.sfx('roar', { at: this.pos, pitch: 1.2 }); }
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
          if (rage) G.after(0.45, () => { if (this.alive) G.combat.shock(this.pos, 24, this.dmg * 0.7, 'enemy'); });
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
          lobDir(_d, _o, _v.set(tp.x + rand(-3, 3), tp.y, tp.z + rand(-3, 3)), 27, gravityAt(_o.x));
          G.combat.fire({ origin: _o, dir: _d, speed: 27, dmg: this.dmg * 0.6, color: 0xb04dff, owner: 'enemy', round: true, gravity: gravityAt(_o.x), size: 2.2, range: 110, splash: 3.2, el: 'goo' });
          G.audio.sfx('spit', { at: this.pos, pitch: 0.7 });
          if (this.count <= 0) { this.state = 'rest'; this.t = 0; }
        }
        break;
      case 'rain':
        // goo rains from the sky: step out of the circles
        sy = 1.1 + Math.sin(this.t * 26) * 0.06;
        if (this.t > 0.28) {
          this.t = 0; this.count--;
          const a = rand(TAU), r = this.count % 3 === 0 ? 0 : rand(3, 16);
          G.hazards.strike({ x: tp.x + Math.cos(a) * r, z: tp.z + Math.sin(a) * r, r: 4.4, delay: 1.25, dmg: this.dmg * 0.7, el: 'goo', kind: 'geyser', owner: 'enemy', linger: rage ? 4 : 0, lingerDps: this.dmg * 0.25 });
          if (this.count <= 0) { this.state = 'rest'; this.t = 0; }
        }
        break;
      case 'dying': {
        sy = 1 + Math.sin(this.t * 30) * 0.12;
        if (Math.random() < dt * 14) { _v.set(this.pos.x + rand(-4, 4), this.pos.y + rand(1, 8), this.pos.z + rand(-4, 4)); G.fx.pop(_v, 0xa24dff, 1.6); G.audio.sfx('pop', { pitch: rand(0.6, 1.3) }); }
        if (this.t > 2.4) {
          this.center(_v); G.fx.pop(_v, 0xa24dff, 6); G.fx.boom(_v, 9, 0xd87aff); G.fx.confetti(_v, 80); G.fx.shake(1.4);
          G.audio.sfx('nuke', { pitch: 1.4 });
          G.pickups.loot(this.pos, { coins: 180, parts: 12, heart: true, spread: 3 }); G.loot.bossDrop(this.pos, 3);
          G.bus.emit('boss', this);
          G.ui.bossBar(null);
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
    if (this.state !== 'sleep' && this.state !== 'dying' && dist < 150) G.ui.bossBar(this, this.hp / this.maxHp);
  }
}

// ─────────────────────────────────────────────────────────────
class Nest {
  constructor(sys, def) {
    this.sys = sys; this.G = sys.G; this.def = def; this.id = def.id;
    const [x, z] = def.pos;
    this.pos = new THREE.Vector3(x, heightAt(x, z), z);
    this.core = new THREE.Vector3(x, this.pos.y + 6.4, z);
    this.rad = 3; this.spawnT = 1; this.pulse = 0; this.t = 0; this.el = ZONE_EL[def.zone] || null; this.castT = 4;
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
    if (owner === 'player') G.onHit?.(this, dmg, {}, this.hp <= 0);
    if (owner !== 'nuke') { G.fx.text(_v.copy(this.core).add(_v2.set(rand(-1, 1), 2.2, rand(-1, 1))), String(Math.round(dmg)), 'dmg'); G.audio.sfx('hit', { at: this.pos, pitch: 0.7 }); }
    if (this.hp <= 0) this.destroy();
  }
  destroy() {
    const G = this.G;
    this.alive = false; this.fade = 1;
    G.fx.boom(this.core, 7, 0xd87aff); G.fx.pop(this.core, 0xff5ad8, 4); G.fx.confetti(this.core, 50);
    G.audio.sfx('boom', { pitch: 0.7 }); G.audio.sfx('fanfare');
    G.fx.shake(0.9);
    G.pickups.loot(this.pos, { coins: 30 + ZONES[this.def.zone].tier * 12, parts: 5, heart: true, spread: 2.2, up: 6 }); G.loot.capsule(this.pos, { tier: ZONES[this.def.zone].tier });
    G.world.removeCollider(this.collider);
    for (const e of this.sys.list) if (e.alive && e.nest === this) { e.immune = false; e.armor = 1; e.hit(99999, _v.set(0, 1, 0), 'nest', 0); }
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
        this.sys.spawnPack(pick(SPAWN_TABLE[this.def.zone] || SPAWN_TABLE.meadow), this.pos.x + Math.cos(a) * r, this.pos.z + Math.sin(a) * r, { zone: this.def.zone, nest: this });
      }
      // elemental nests fight back
      if (this.el && d < 46 && !G.calm) {
        this.castT -= dt;
        if (this.castT <= 0) {
          this.castT = rand(4.5, 7);
          const tp = G.targetPos, kind = { volt: 'bolt', fire: 'meteor', ice: 'spike', earth: 'quake', light: 'orbital' }[this.el] || 'burst';
          for (let i = 0; i < 3; i++) { const a = rand(TAU), r = i ? rand(3, 9) : 0; G.hazards.strike({ x: tp.x + Math.cos(a) * r, z: tp.z + Math.sin(a) * r, r: 3.8, delay: 1.3 + i * 0.3, dmg: 14 * G.diff.enemyDmg, el: this.el, kind, owner: 'enemy' }); }
          this.pulse = 1; G.audio.sfx('growl', { at: this.pos, pitch: 1.4 });
        }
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
    this.king = null; this.bosses = {};
    this._pick = { point: new THREE.Vector3(), vel: null, dist: 0, ref: null };
  }

  takeMesh(type, color) {
    const key = type + '|' + color;
    const pool = this.meshPool[key] || (this.meshPool[key] = []);
    let m = pool.pop();
    if (!m) {
      m = model(type)(color);
      m.userData.key = key;
      m.traverse((o) => { if (o.isMesh && o.material !== MAT.glow && !o.material.transparent && o.material.isMeshStandardMaterial) o.castShadow = true; });
      this.G.scene.add(m);
    }
    return m;
  }
  release(e) {
    e.alive = false; e.state = 'gone';
    if (e.mesh) { e._flash(false); e.mesh.visible = false; this.meshPool[e.mesh.userData.key].push(e.mesh); e.mesh = null; }
    if (e === this.king) this.king = null;
    for (const id in this.bosses) if (this.bosses[id] === e) delete this.bosses[id];
  }
  spawn(type, x, z, o = {}) {
    if (heightAt(x, z) < waterLevel(x) + 0.5 && !AIRBORNE[MONSTERS[type].move] && !MONSTERS[type].bossId) return null;
    const e = this.free.pop() || new Enemy(this);
    e.init(type, x, z, o);
    this.list.push(e);
    this.G.fx.burst(e.center(_v), e.color, 8, 4, { size: 0.6, life: 0.4, up: 2 });
    return e;
  }
  /** a zone is calm once every nest on its island is freed (and its boss is beaten) */
  zoneFreed(zone) {
    const isle = ZONES[zone].isle, s = this.G.save;
    if (!isle) return false;
    if (isle === 'moon') return s.bosses.includes('moon');
    const ns = this.nests.filter((n) => ZONES[n.def.zone].isle === isle && (isle !== 'home' || n.def.zone === zone));
    return ns.length > 0 && ns.every((n) => !n.alive) && (isle === 'home' || s.bosses.includes(isle));
  }
  /** pack monsters (skitters) arrive together */
  spawnPack(type, x, z, o = {}) {
    const n = MONSTERS[type].pack || 1;
    let first = null;
    for (let i = 0; i < n; i++) { const a = rand(TAU), r = i ? rand(1, 3.5) : 0; const e = this.spawn(type, x + Math.cos(a) * r, z + Math.sin(a) * r, i ? { ...o, elite: false } : o); first = first || e; }
    return first;
  }
  /** wake the island boss when the hero walks into its arena */
  ensureBosses() {
    const G = this.G, tp = G.targetPos;
    for (const id in POI.arenas) {
      if (G.save.bosses.includes(id) && !G.rush) continue;
      const [ax, az, ar] = POI.arenas[id], b = this.bosses[id];
      const d = dist2(tp.x, tp.z, ax, az);
      if (!b && d < ar + 150) { const def = Object.values(MONSTERS).find((m) => m.bossId === id); const type = Object.keys(MONSTERS).find((k) => MONSTERS[k] === def); this.bosses[id] = this.spawn(type, ax, az, { zone: id === 'moon' ? 'moon' : 'meadow' }); }
      else if (b && (!b.alive && b.state === 'gone')) delete this.bosses[id];
      else if (b && d > ar + 260 && b.ctrl && b.ctrl.state === 'sleep') { this.release(b); delete this.bosses[id]; }
    }
  }
  /** send wandering monsters away (before a challenge starts) */
  clearAmbient() { for (const e of this.list) if (e.alive && !e.boss && !e.nest && !e.wave && !e.tutorial) this.release(e); }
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
  pickTarget(origin, dir, cone, range, props = true) {
    let best = null, bs = 1e9;
    const out = this._pick;
    const test = (cx, cy, cz, rad, ref, vel, bias = 0) => {
      const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z, d = Math.hypot(vx, vy, vz);
      if (d > range || d < 0.5) return;
      const ang = Math.acos(clamp((vx * dir.x + vy * dir.y + vz * dir.z) / d, -1, 1));
      const allow = cone + Math.atan(rad / d) * 0.8;
      if (ang > allow) return;
      const s = ang / allow + (d / range) * 0.35 + bias;
      if (s < bs) { bs = s; best = ref; out.point.set(cx, cy, cz); out.vel = vel; out.dist = d; out.ref = ref; }
    };
    for (const e of this.list) { if (!e.alive || e.immune || (e.ctrl && e.ctrl.state === 'sleep')) continue; e.center(_v); test(_v.x, _v.y, _v.z, e.rad, e, e.vel); }
    for (const n of this.nests) if (n.alive) test(n.core.x, n.core.y, n.core.z, 2.2, n, null);
    if (props && this.G.sun) this.G.sun.eachTarget(test, origin);          // closed Sun Locks, when no monster is a better pick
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
      const a = L[i]; if (!a.alive || a.boss || a.def.move === 'root' || a.sub === 1) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (!b.alive || b.boss || b.def.move === 'root') continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, rr = a.rad + b.rad, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 0.0001) { const d = Math.sqrt(d2), k = ((rr - d) / d) * 0.5; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
      }
    }
    this._ambient(dt);
    this.ensureKing(); this.ensureBosses();
  }

  _ambient(dt) {
    const G = this.G, tp = G.targetPos;
    this.spawnT -= dt;
    if (this.spawnT > 0 || G.calm || G.mode) return;
    this.spawnT = 0.7;
    const zone = zoneAt(tp.x, tp.z);
    if (zone === 'home' || zone === 'sea') return;
    for (const id in this.bosses) { const b = this.bosses[id]; if (b && b.ctrl && b.ctrl.fighting) return; }
    let ambient = 0;
    for (const e of this.list) if (e.alive && !e.nest && !e.tutorial && !e.boss) ambient++;
    const freed = this.zoneFreed(zone);
    let want = zone === 'crater' ? (G.world.shieldUp || G.save.kingDown ? 0 : 4) : freed ? 3 : this.maxAmbient * (0.55 + Math.min(ZONES[zone].tier, 6) * 0.1);
    want = Math.round(want * G.diff.spawn);
    if (G.airborne) want = Math.min(want, 6);
    if (ambient >= want) return;
    // try a few spots on a ring around the hero, preferring ones off-screen
    G.camera.getWorldDirection(_d);
    for (let k = 0; k < 6; k++) {
      const a = rand(TAU), r = rand(36, 62);
      const x = tp.x + Math.cos(a) * r, z = tp.z + Math.sin(a) * r;
      if (heightAt(x, z) < waterLevel(x) + 1) continue;
      if (dist2(x, z, POI.base[0], POI.base[1]) < HOME_R + 14) continue;
      const z2 = zoneAt(x, z);
      if (z2 === 'home' || z2 === 'sea' || !ZONES[z2]) continue;
      if (z2 === 'crater' && (G.world.shieldUp || G.save.kingDown)) continue;
      if (G.world.shieldUp && dist2(x, z, POI.crater[0], POI.crater[1]) < 104) continue;
      const facing = (Math.cos(a) * _d.x + Math.sin(a) * _d.z);
      if (facing > 0.5 && r < 52 && k < 4) continue;
      if (G.world.blocked(x, heightAt(x, z) + 0.5, z)) continue;
      const fz = this.zoneFreed(z2);
      const type = fz ? 'gloop' : pick(SPAWN_TABLE[z2] || SPAWN_TABLE.meadow);
      this.spawnPack(type, x, z, { zone: z2, elite: !fz && Math.random() < 0.07 });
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
