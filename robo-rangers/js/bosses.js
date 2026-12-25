// ─────────────────────────────────────────────────────────────
// bosses — one controller drives every island boss: phases, a
// shared library of telegraphed attacks, a stagger meter that
// rewards weak-spot hits, intro and defeat sequences.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { BOSSES, POI, ELEMENTS } from './config.js';
import { clamp, damp, dampAngle, lerp, rand, TAU } from './util.js';
import { gravityAt } from './physics.js';
import { heightAt, waterLevel } from './world.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const KIND = { volt: 'bolt', fire: 'meteor', ice: 'spike', earth: 'quake', light: 'orbital', goo: 'geyser', toxin: 'geyser' };
// how each boss carries itself: hover height, preferred distance, weak-spot height and size
const STYLE = {
  voltra:      { hover: 9,  keep: 26, wpY: 0,   wpR: 2.0, speed: 13, orbit: 1 },
  skitterking: { hover: 0,  keep: 13, wpY: 3.8, wpR: 1.9, speed: 7,  orbit: 0 },
  magmaw:      { hover: 0,  keep: 17, wpY: 6.0, wpR: 1.9, speed: 4.2, orbit: 0 },
  glacia:      { hover: 0,  keep: 24, wpY: 5.8, wpR: 1.5, speed: 8,  orbit: 0.6 },
  nova:        { hover: 0,  keep: 30, wpY: 6.7, wpR: 2.0, speed: 6,  orbit: 0.4 },
};

export class BossCtrl {
  constructor(e) {
    this.e = e; this.G = e.G;
    this.def = BOSSES[e.def.bossId]; this.style = STYLE[e.type];
    const [ax, az, ar, ay] = POI.arenas[this.def.id];
    this.arena = { x: ax, z: az, r: ar, y: ay };
    this.state = 'sleep'; this.t = 0; this.phase = 0; this.idx = 0; this.fighting = false;
    this.wind = 0; this.strike = 0; this.move = 0; this.tail = 0; this.attack = null; this.step = 0; this.stepT = 0;
    this.breakMax = 1; this.breakV = 0; this.gooK = 1;
    this.from = new THREE.Vector3(); this.to = new THREE.Vector3(); this.aim = new THREE.Vector3();
    this.beam = null; this.touchT = 0; this.enrageT = 0;
    e.pos.set(ax, this.ground(ax, az), az); e.wpY = this.style.wpY; e.wpR = this.style.wpR; e.wpClosed = false;
    e.immune = true; e.state = 'sleep';
    e.maxHp = e.hp = this.def.hp * this.G.diff.enemyHp * (this.G.rush ? 0.6 : 1);
    this.breakMax = e.maxHp * 0.11;
  }

  ground(x, z) { return Math.max(heightAt(x, z), waterLevel(x)); }
  get tp() { return this.G.targetPos; }
  dmg(k = 1) { return this.e.dmg * k * (1 + this.phase * 0.12); }
  say(text) { this.G.ui.caption(text); this.G.after(2.6, () => { if (!this.G.cine) this.G.ui.caption(null); }); }

  onHit(dmg, o, el) {
    const G = this.G, e = this.e;
    if (this.state === 'sleep') return;
    if (this.state !== 'stun') {
      this.breakV += dmg * (o.weak ? 2.2 : 0.35) * (el && el === e.weak ? 1.8 : 1);
      if (this.breakV >= this.breakMax && this.state !== 'dying' && this.state !== 'shift') this.stun();
    }
    G.ui.bossBar(e, e.hp / e.maxHp, this.state === 'stun' ? 1 : this.breakV / this.breakMax, this.phase);
    const want = e.hp < e.maxHp * 0.34 ? 2 : e.hp < e.maxHp * 0.67 ? 1 : 0;
    if (want > this.phase && e.hp > 0) this.shift(want);
  }

  stun() {
    const G = this.G, e = this.e;
    this.state = 'stun'; this.t = 0; this.breakV = 0; this.attack = null; this.beamOff();
    e.stagger = 5; e.center(_v);
    G.fx.ring(_v, 0xffe14a, 1, 14, 0.5); G.fx.burst(_v, 0xffe14a, 30, 16, { size: 0.9, life: 0.8 });
    G.audio.sfx('stagger'); G.fx.shake(0.6); G.slowmo(0.35, 0.5);
    G.ui.announce('STAGGERED!', 'Hit the weak spot now!', 1.8);
    G.bus.emit('stagger', e);
  }

  shift(to) {
    const G = this.G, e = this.e;
    this.phase = to; this.state = 'shift'; this.t = 0; this.idx = 0; this.attack = null; this.beamOff();
    e.immune = true;
    G.audio.sfx('roar', { pitch: 0.8 + to * 0.15 }); G.fx.shake(1);
    G.combat.shock(e.pos, 22, 0, 'enemy');
    G.ui.announce(to === 2 ? 'FINAL PHASE!' : 'PHASE 2!', `${this.def.name} is getting angry`, 2.2);
    if (this.def.id === 'storm') G.weather.set('storm', 200);
    if (this.def.id === 'frost' && to === 2) G.weather.set('blizzard', 200);
    if (this.def.id === 'ember') G.weather.set('cinders', 200);
    if (this.def.id === 'dune' && to === 2) G.weather.set('sandstorm', 200);
    if (this.def.id === 'moon') this.say(to === 1 ? 'NOVA: "…Ranger? I was supposed to keep them safe…"' : 'NOVA: "The goo… it is in my eye. Please. Get it out."');
  }

  die() {
    this.state = 'dying'; this.t = 0; this.beamOff(); this.attack = null;
    this.G.slowmo(0.2, 1.4);
  }

  beamOff() { if (this.beam) { this.beam.visible = false; } this.beamOn = false; }

  // ---------- the attack library ----------
  begin(name) {
    const G = this.G, e = this.e, tp = this.tp;
    this.attack = name; this.state = 'attack'; this.t = 0; this.step = 0; this.stepT = 0; this.wind = 0; this.strike = 0;
    this.aim.copy(tp); this.from.copy(e.pos);
    const loud = { beam: 1, storm: 1, meteor: 1, blizzard: 1, quake: 1, charge: 1, dive: 1 };
    G.audio.sfx(loud[name] ? 'roar' : 'growl', { at: e.pos, pitch: 1.1 });
  }

  /** returns true when the attack is finished */
  run(dt) {
    const G = this.G, e = this.e, tp = this.tp, hz = G.hazards, el = this.def.el, kind = KIND[el];
    const t = this.t, ph = this.phase, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    const every = (sec, n, fn) => { this.stepT -= dt; if (this.stepT <= 0 && this.step < n) { this.stepT = sec; fn(this.step++); } return this.step >= n && this.stepT <= 0; };
    const face = (k = 5) => { e.yaw = dampAngle(e.yaw, Math.atan2(tp.x - e.pos.x, tp.z - e.pos.z), k, dt); };
    const muzzle = (out) => out.copy(e.parts.muzzle || _v.set(0, e.height * 0.6, e.rad)).applyAxisAngle(_v2.set(0, 1, 0), e.yaw).add(e.pos);
    switch (this.attack) {
      case 'bolts': {          // lightning walks toward the hero
        face(); this.wind = clamp(t * 2, 0, 1);
        return every(0.34 - ph * 0.05, 6 + ph * 3, (i) => { const a = rand(TAU), r = i % 3 === 0 ? 0 : rand(3, 13); hz.strike({ x: tp.x + Math.cos(a) * r, z: tp.z + Math.sin(a) * r, r: 4.2, delay: 1.05, dmg: this.dmg(0.8), el, kind: el === 'light' ? 'orbital' : 'bolt' }); }) && t > 3;
      }
      case 'meteor': {
        face(); this.wind = clamp(t * 1.5, 0, 1);
        return every(0.3, 8 + ph * 3, (i) => { const a = rand(TAU), r = i % 4 === 0 ? 0 : rand(4, 20); hz.strike({ x: tp.x + Math.cos(a) * r, z: tp.z + Math.sin(a) * r, r: 5, delay: 1.7, dmg: this.dmg(1), el, kind: el === 'light' ? 'orbital' : 'meteor', linger: el === 'fire' ? 4 : 0 }); }) && t > 4.2;
      }
      case 'storm': {          // rings of strikes closing in, with a gap to slip through
        this.wind = 1;
        return every(0.9, 3 + ph, (i) => { const R = 30 - i * 7.5, n = Math.round(R * 0.75), gap = rand(TAU); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; if (Math.abs(((a - gap + Math.PI * 3) % TAU) - Math.PI) < 0.55) continue; hz.strike({ x: e.pos.x + Math.cos(a) * R, z: e.pos.z + Math.sin(a) * R, r: 3.4, delay: 1.25, dmg: this.dmg(0.9), el, kind, quiet: k % 4 !== 0 }); } }) && t > 5;
      }
      case 'spikes': {         // fans of spikes race across the floor
        face(3); this.wind = clamp(t * 1.6, 0, 1);
        return every(1.0, 2 + ph, () => { const base = Math.atan2(tp.x - e.pos.x, tp.z - e.pos.z), n = 1 + ph * 2; for (let k = 0; k < n; k++) { const a = base + (k - (n - 1) / 2) * 0.42; hz.line(e.pos.x + Math.sin(a) * 5, e.pos.z + Math.cos(a) * 5, e.pos.x + Math.sin(a) * 46, e.pos.z + Math.cos(a) * 46, { r: 2.8, delay: 0.75, span: 0.9, dmg: this.dmg(0.9), el, kind: el === 'ice' ? 'spike' : kind, quiet: true }); } this.strike = 0.01; }) && t > 3.4;
      }
      case 'orbs': {           // slow seeking orbs
        face(); this.wind = clamp(t * 2, 0, 1);
        return every(0.42, 4 + ph * 2, () => { muzzle(_o); _d.copy(tp).sub(_o).normalize(); _d.x += rand(-0.5, 0.5); _d.y += rand(0.1, 0.5); _d.z += rand(-0.5, 0.5); _d.normalize(); G.combat.fire({ origin: _o, dir: _d, speed: 15, dmg: this.dmg(0.7), color: ELEMENTS[el].color, owner: 'enemy', round: true, size: 2, range: 120, el, homing: 1.7 }); G.audio.sfx('spit', { at: e.pos, pitch: 0.8 }); }) && t > 3.2;
      }
      case 'chain': {          // a spray of fast bolts
        face(8); this.wind = clamp(t * 3, 0, 1);
        return every(0.12, 12 + ph * 6, (i) => { muzzle(_o); _d.copy(tp).sub(_o).normalize(); const s = Math.sin(i * 0.9) * 0.22; _d.x += fz * s; _d.z -= fx * s; _d.normalize(); G.combat.fire({ origin: _o, dir: _d, speed: 34, dmg: this.dmg(0.45), color: ELEMENTS[el].color, owner: 'enemy', size: 1.3, range: 90, el }); if (i % 3 === 0) G.audio.sfx('laser', { at: e.pos, pitch: 1.3 }); }) && t > 2.6;
      }
      case 'mortar': {         // lobbed shells that leave burning pools
        face(); this.wind = clamp(t * 2, 0, 1);
        return every(0.5, 4 + ph * 2, () => { muzzle(_o); const gNow = gravityAt(_o.x); const ax = tp.x + rand(-6, 6), az = tp.z + rand(-6, 6); _d.set(ax - _o.x, 0, az - _o.z); const d = _d.length(), tt = Math.max(d / 22, 0.4); _d.y = this.ground(ax, az) - _o.y + 0.5 * gNow * tt * tt; const sp = _d.length() / tt; _d.normalize(); G.combat.fire({ origin: _o, dir: _d, speed: sp, dmg: this.dmg(0.8), color: ELEMENTS[el].color, owner: 'enemy', round: true, gravity: gNow, size: 2.8, range: 160, splash: 5, el }); hz.strike({ x: ax, z: az, r: 5, delay: tt + 0.05, dmg: 0, el, kind: 'burst', linger: 4, lingerDps: this.dmg(0.25), quiet: true }); this.strike = 0.01; G.audio.sfx('cannon', { at: e.pos }); }) && t > 3.4;
      }
      case 'slam': case 'claws': case 'sting': {   // close-range telegraphed smashes
        const n = this.attack === 'claws' ? 2 + ph : 1 + (ph > 0 ? 1 : 0), tele = this.attack === 'sting' ? 0.75 : 1.0;
        const cyc = tele + 0.7, k = (t % cyc) / tele, i = Math.floor(t / cyc);
        if (i >= n) return true;
        if (this.step === i) { this.step++; const reach = this.attack === 'sting' ? 0 : 0.55; this.aim.set(lerp(tp.x, e.pos.x, reach), 0, lerp(tp.z, e.pos.z, reach)); hz.strike({ x: this.aim.x, z: this.aim.z, r: this.attack === 'slam' ? 8 : this.attack === 'sting' ? 4.5 : 6, delay: tele, dmg: this.dmg(this.attack === 'slam' ? 1.3 : 1), el: this.attack === 'sting' ? 'toxin' : el, kind: this.attack === 'sting' ? 'geyser' : 'quake', linger: this.attack === 'sting' ? 4 : 0, push: 14 }); }
        if (k < 1) { face(6); this.wind = k; this.strike = 0; this.tail = this.attack === 'sting' ? k : 0; } else { this.wind = 0; this.strike = Math.min(1, (k - 1) * 3 + 0.01); if (this.attack === 'sting') this.tail = -1; }
        return false;
      }
      case 'quake': case 'rings': {    // shockwaves to jump over
        this.wind = clamp(t * 1.5, 0, 1);
        return every(0.85, 3 + ph, (i) => { this.strike = 0.01; G.combat.shock(e.pos, 16 + i * 9, this.dmg(0.8), 'enemy', el); if (this.attack === 'rings') for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + i; hz.zone({ x: e.pos.x + Math.cos(a) * (10 + i * 7), z: e.pos.z + Math.sin(a) * (10 + i * 7), r: 3.5, life: 5, el, dps: this.dmg(0.3) }); } }) && t > 3.6;
      }
      case 'summon': {
        this.wind = clamp(t, 0, 1);
        if (!this.step && t > 0.8) { this.step = 1; const have = G.enemies.list.filter((x) => x.alive && x.nest === e).length; for (let i = have; i < 3 + ph * 2; i++) { const a = rand(TAU), r = rand(8, 16); G.enemies.spawnPack(this.def.minion, e.pos.x + Math.cos(a) * r, e.pos.z + Math.sin(a) * r, { zone: this.def.id === 'moon' ? 'moon' : 'meadow', nest: e, el: this.def.el, aggro: true, power: 0.5 + ph * 0.3 }); } G.audio.sfx('growl', { at: e.pos, pitch: 1.5 }); }
        return t > 1.8;
      }
      case 'dive': case 'charge': {    // rush straight through the hero along a marked lane
        const tele = 1.1, dur = 0.9;
        if (!this.step) { this.step = 1; _d.set(tp.x - e.pos.x, 0, tp.z - e.pos.z); const d = Math.max(_d.length(), 1); _d.multiplyScalar(1 / d); this.to.set(e.pos.x + _d.x * (d + 16), 0, e.pos.z + _d.z * (d + 16)); this.clampToArena(this.to); hz.line(e.pos.x, e.pos.z, this.to.x, this.to.z, { r: 4.2, delay: tele, span: 0.5, dmg: this.dmg(1.1), el, kind: 'burst', quiet: true, push: 16 }); }
        if (t < tele) { this.wind = t / tele; e.yaw = dampAngle(e.yaw, Math.atan2(this.to.x - e.pos.x, this.to.z - e.pos.z), 8, dt); return false; }
        const k = clamp((t - tele) / dur, 0, 1); this.wind = 0; this.move = 1;
        e.pos.x = lerp(this.from.x, this.to.x, k); e.pos.z = lerp(this.from.z, this.to.z, k);
        if (this.attack === 'dive') this.diveY = -Math.sin(k * Math.PI) * (this.style.hover - 1.5);
        if (k >= 1) { this.diveY = 0; G.fx.shake(0.5); return true; }
        return false;
      }
      case 'burrow': {         // vanish underground and erupt beneath the hero
        const top = e.parts.top, mound = e.parts.mound;
        if (t < 0.7) { this.wind = t / 0.7; return false; }
        if (!this.step) { this.step = 1; e.immune = true; if (top) { top.visible = false; mound.visible = true; } G.audio.sfx('dig', { at: e.pos }); this.stepT = 0; this.count = 2 + ph; }
        if (this.count > 0) {
          this.move = 1; _d.set(tp.x - e.pos.x, 0, tp.z - e.pos.z); const d = _d.length();
          if (d > 1.5) { e.pos.x += (_d.x / d) * 17 * dt; e.pos.z += (_d.z / d) * 17 * dt; this.clampToArena(e.pos); }
          if (Math.random() < 0.6) G.fx.puff(_v.set(e.pos.x + rand(-3, 3), e.pos.y + 0.4, e.pos.z + rand(-3, 3)), _v2.set(0, 3, 0), 1.6, 0.6, 0xc8a880, 0x8a6a4a, 1, 2, 1);
          this.stepT -= dt;
          if (d < 4 && this.stepT <= 0) { this.stepT = 1.5; this.count--; hz.strike({ x: e.pos.x, z: e.pos.z, r: 8, delay: 0.85, dmg: this.dmg(1.1), el: 'earth', kind: 'quake', push: 16 }); }
          return false;
        }
        if (this.stepT > 0.6) { this.stepT -= dt; return false; }
        e.immune = false; if (top) { top.visible = true; mound.visible = false; } G.fx.debris(e.pos, 0xa08060, 16, 14, { size: 0.7, life: 1.2 }); G.fx.shake(0.7);
        return true;
      }
      case 'blink': {          // teleport, leaving a burst behind
        if (t < 0.5) { this.wind = t * 2; return false; }
        if (!this.step) { this.step = 1; hz.strike({ x: e.pos.x, z: e.pos.z, r: 7, delay: 0.6, dmg: this.dmg(0.9), el, kind }); const a = rand(TAU), r = rand(14, this.arena.r - 6); e.center(_v); G.fx.burst(_v, ELEMENTS[el].color, 24, 10, { size: 0.8, life: 0.6 }); e.pos.x = this.arena.x + Math.cos(a) * r; e.pos.z = this.arena.z + Math.sin(a) * r; e.center(_v); G.fx.burst(_v, ELEMENTS[el].color, 24, 10, { size: 0.8, life: 0.6 }); G.audio.sfx('whoosh', { at: e.pos, pitch: 1.5 }); }
        return t > 1;
      }
      case 'clones': {         // decoys that shatter in one hit
        this.wind = clamp(t * 1.4, 0, 1);
        if (!this.step && t > 0.7) { this.step = 1; const n = 2 + ph, a0 = rand(TAU); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; G.enemies.spawn('mirror', this.arena.x + Math.cos(a) * 20, this.arena.z + Math.sin(a) * 20, { nest: e, aggro: true }); } const a = a0 + Math.PI / n; e.pos.x = this.arena.x + Math.cos(a) * 20; e.pos.z = this.arena.z + Math.sin(a) * 20; G.audio.sfx('ice', { at: e.pos, pitch: 0.6 }); this.say('Which one is the real Glacia?'); }
        return t > 1.6;
      }
      case 'breath': {         // a slow sweeping cone of frost
        face(1.1); this.wind = 1;
        return every(0.22, 14 + ph * 4, () => { for (let k = 1; k <= 4; k++) { const a = e.yaw + rand(-0.32, 0.32), r = k * 7 + rand(-1, 1); hz.zone({ x: e.pos.x + Math.sin(a) * r, z: e.pos.z + Math.cos(a) * r, r: 3.2, life: 1.4, el, dps: this.dmg(1.1) }); } muzzle(_o); G.fx.puff(_o, _v2.set(fx * 22, 0, fz * 22), 2.4, 1, 0xffffff, ELEMENTS[el].color, 1.4, 0, 0.6); }) && t > 4;
      }
      case 'blizzard': {
        if (!this.step) { this.step = 1; G.weather.set('blizzard', 60); this.say('The air turns to ice…'); }
        this.attack = 'spikes'; return false;
      }
      case 'beam': {           // a sweeping ray: jump over it or outrun it
        const tele = 1.2, dur = 2.6 + ph * 0.5, R = 62;
        if (!this.beam) { this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.beam.frustumCulled = false; G.scene.add(this.beam); }
        if (!this.step) { this.step = 1; this.sweep = Math.atan2(tp.x - e.pos.x, tp.z - e.pos.z) - 0.9 * (Math.random() < 0.5 ? 1 : -1); this.sweepDir = this.sweep < Math.atan2(tp.x - e.pos.x, tp.z - e.pos.z) ? 1 : -1; }
        const live = t > tele, b = this.beam, col = ELEMENTS[el].color;
        if (live) this.sweep += this.sweepDir * (1.8 / dur) * dt * (1 + ph * 0.15);
        e.yaw = dampAngle(e.yaw, this.sweep, 10, dt); this.wind = live ? 1 : t / tele;
        muzzle(_o); _o.y = Math.max(_o.y - (this.style.hover ? 0 : e.height * 0.25), this.ground(e.pos.x, e.pos.z) + 1.3);
        b.visible = true; b.position.copy(_o); b.rotation.set(0, this.sweep, 0);
        const w = live ? 1.5 + Math.sin(t * 40) * 0.25 : 0.12;
        _v.set(_o.x + Math.sin(this.sweep) * R, 0, _o.z + Math.cos(this.sweep) * R); _v.y = this.ground(_v.x, _v.z) + 1.2; b.lookAt(_v);
        b.scale.set(w, w, R); b.material.color.set(col).multiplyScalar(live ? 4 : 1.2); b.material.opacity = live ? 0.9 : 0.5;
        if (live) {
          for (let i = 0; i < 3; i++) { const r = rand(4, R); G.fx.spark(_o.x + Math.sin(this.sweep) * r, _o.y + rand(-0.5, 0.5), _o.z + Math.cos(this.sweep) * r, col, 1.6, 0.3); }
          // hit test: distance from the hero to the beam line, and they must not be above it
          const hit = (px, py, pz) => { const rx = px - _o.x, rz = pz - _o.z, along = rx * Math.sin(this.sweep) + rz * Math.cos(this.sweep); if (along < 0 || along > R) return false; const side = Math.abs(rx * Math.cos(this.sweep) - rz * Math.sin(this.sweep)); const by = lerp(_o.y, _v.y, along / R); return side < 1.6 && py - by < 1.4 && py - by > -3; };
          if (hit(tp.x, tp.y, tp.z)) G.hurt(this.dmg(1.1), _o, el);
          if (G.squad) for (const m of G.squad.active) if (!m.down && hit(m.pos.x, m.pos.y + 0.9, m.pos.z)) m.hurt(this.dmg(0.5), _o, el);
        }
        if (t > tele + dur) { this.beamOff(); return true; }
        return false;
      }
    }
    return true;
  }

  clampToArena(p) { const a = this.arena, dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), R = a.r - 3; if (d > R) { p.x = a.x + (dx / d) * R; p.z = a.z + (dz / d) * R; } }

  // ---------- per frame ----------
  update(dt) {
    const G = this.G, e = this.e, tp = this.tp, a = this.arena, st = this.style;
    this.t += dt; this.move = damp(this.move, 0, 4, dt);
    const dx = tp.x - e.pos.x, dz = tp.z - e.pos.z, dist = Math.hypot(dx, dz);
    const pd = Math.hypot(tp.x - a.x, tp.z - a.z);
    this.diveY = this.diveY || 0;
    let hover = st.hover;

    switch (this.state) {
      case 'sleep':
        e.immune = true; this.fighting = false;
        if (pd < a.r + 6 && !G.calm && !G.airborne && Math.abs(tp.y - (this.ground(a.x, a.z))) < 30) { this.state = 'intro'; this.t = 0; e.immune = true; this.fighting = true; G.bus.emit('bossIntro2', { e, def: this.def }); }
        hover = st.hover * 0.4;
        break;
      case 'intro':
        e.yaw = dampAngle(e.yaw, Math.atan2(dx, dz), 3, dt); this.wind = clamp(Math.sin(this.t * 1.2), 0, 1);
        if (this.t > 3.4) { this.state = 'idle'; this.t = 0; e.immune = false; this.wind = 0; G.ui.bossBar(e, 1, 0, 0); }
        break;
      case 'idle': {
        // reposition around the hero, then pick the next move
        e.yaw = dampAngle(e.yaw, Math.atan2(dx, dz), 4, dt);
        const want = st.keep, sp = st.speed * (e.st.chill > 0 ? 0.8 : 1);
        let mx = 0, mz = 0;
        if (dist > want + 4) { mx = dx / dist; mz = dz / dist; } else if (dist < want - 6) { mx = -dx / dist; mz = -dz / dist; }
        if (st.orbit) { mx += (dz / (dist || 1)) * st.orbit; mz -= (dx / (dist || 1)) * st.orbit; }
        const ml = Math.hypot(mx, mz);
        if (ml > 0.1) { e.pos.x += (mx / ml) * sp * dt; e.pos.z += (mz / ml) * sp * dt; this.move = 1; this.clampToArena(e.pos); }
        this.wind = damp(this.wind, 0, 6, dt); this.strike = 0; this.tail = damp(this.tail, 0, 4, dt);
        const rest = Math.max(0.7, 1.9 - this.phase * 0.45) * (G.diff.enemyDmg < 0.5 ? 1.5 : 1);
        if (this.t > rest) { const list = this.def.phases[this.phase]; this.begin(list[this.idx % list.length]); this.idx++; }
        // the hero ran away: calm down and heal
        if (pd > a.r * 2.4 + 30) { this.state = 'sleep'; this.t = 0; e.hp = e.maxHp; this.phase = 0; this.idx = 0; this.breakV = 0; G.ui.bossBar(null); G.bus.emit('bossReset', e); for (const x of G.enemies.list) if (x.alive && x.nest === e) x.hit(99999, _v.set(0, 1, 0), 'nest', 0); }
        break;
      }
      case 'attack':
        if (this.run(dt)) { this.state = 'idle'; this.t = 0; this.attack = null; e.immune = false; }
        if (this.strike > 0) this.strike = Math.min(1.2, this.strike + dt * 3);
        break;
      case 'stun':
        this.wind = 0; this.strike = 0; hover = 1.5;
        if (this.t > 5) { this.state = 'idle'; this.t = 0; e.stagger = 0; }
        break;
      case 'shift':
        this.wind = clamp(Math.sin(this.t * 3), 0, 1);
        if (Math.random() < 0.6) { e.center(_v); G.fx.spark(_v.x + rand(-e.rad, e.rad) * 1.5, _v.y + rand(-2, 4), _v.z + rand(-e.rad, e.rad) * 1.5, ELEMENTS[this.def.el].color, 2, 0.5); }
        if (this.t > 1.7) { this.state = 'idle'; this.t = 0.4; e.immune = false; }
        break;
      case 'dying': {
        hover = st.hover * 0.5; this.wind = 0;
        if (this.def.id === 'moon') this.gooK = Math.max(0, 1 - this.t / 2.6);
        if (Math.random() < dt * 16) { _v.set(e.pos.x + rand(-e.rad, e.rad), e.pos.y + rand(1, e.height), e.pos.z + rand(-e.rad, e.rad)); G.fx.pop(_v, this.def.id === 'moon' ? 0x9b4dff : e.color, 1.8); G.audio.sfx('pop', { pitch: rand(0.6, 1.3) }); }
        if (this.t > 3) return this.finish();
        break;
      }
    }

    // body contact
    this.touchT -= dt;
    if (this.fighting && this.state !== 'stun' && this.state !== 'dying' && !e.immune && dist < e.rad + G.targetRadius + 0.4 && Math.abs(tp.y - (e.pos.y + e.height * 0.4)) < e.height * 0.7 && this.touchT <= 0) { this.touchT = 1.1; G.hurt(this.dmg(0.6), e.pos, this.def.el); }

    const gy = this.ground(e.pos.x, e.pos.z);
    this.hoverY = damp(this.hoverY ?? hover, hover, 2.5, dt);
    e.pos.y = gy + this.hoverY + this.diveY;
    const m = e.mesh;
    m.position.copy(e.pos); m.rotation.set(0, e.yaw, 0);
    const dying = this.state === 'dying', sc = dying && this.def.id !== 'moon' ? 1 + Math.sin(this.t * 30) * 0.05 : 1;
    m.scale.setScalar(sc);
    if (e.parts.pose) e.parts.pose({ t: e.anim, move: this.move, wind: this.wind, strike: this.strike, stun: this.state === 'stun', phase: this.phase, tail: this.tail, gooK: this.gooK });
    e.vel.set(0, 0, 0);
    e.wpClosed = this.state === 'sleep' || this.state === 'intro';
    if (this.fighting && this.state !== 'sleep' && pd < 220) G.ui.bossBar(e, Math.max(0, e.hp / e.maxHp), this.state === 'stun' ? 1 - this.t / 5 : this.breakV / this.breakMax, this.phase);
  }

  finish() {
    const G = this.G, e = this.e, id = this.def.id;
    e.center(_v);
    if (id === 'moon') {
      // NOVA is cleaned, not destroyed
      G.fx.confetti(_v, 120); G.fx.flash(_v, 0xfff2a8, 30, 0.8, 200); G.audio.sfx('rescue'); G.audio.sfx('fanfare');
    } else { G.fx.pop(_v, e.color, 7); G.fx.boom(_v, 10, ELEMENTS[this.def.el].color); G.fx.confetti(_v, 90); G.audio.sfx('nuke', { pitch: 1.5 }); }
    G.fx.shake(1.4);
    for (const x of G.enemies.list) if (x.alive && x.nest === e) x.hit(99999, _v2.set(0, 1, 0), 'nest', 0);
    G.pickups.loot(e.pos, { coins: 150 + this.def.power * 0.2, parts: 14, heart: true, spread: 3.5 });
    G.loot.bossDrop(e.pos, 2 + (id === 'moon' ? 1 : 0), this.def);
    G.ui.bossBar(null);
    this.fighting = false;
    G.bus.emit('bossdown', { id, def: this.def, pos: e.pos.clone() });
    if (this.beam) { G.scene.remove(this.beam); this.beam = null; }
    G.enemies.release(e);
  }
}
