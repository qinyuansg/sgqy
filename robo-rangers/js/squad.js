// ─────────────────────────────────────────────────────────────
// squad — NPC rangers who fight beside you. Each one thinks in
// "intents" (move / aim / fire / ability), exactly what a remote
// player would send, so real co-op can slot in later (net.js).
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { SQUAD, SQUAD_ORDER, BOND, BOND_PERK, WEAPONS, ELEMENTS } from './config.js';
import { clamp, damp, dampAngle, rand, pick, TAU } from './util.js';
import { gravityAt, lobDir } from './physics.js';
import { heightAt, waterLevel } from './world.js';
import { ranger, poseRanger, sideArm } from './models2.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const SLOTS = [[-2.6, -2.2], [2.8, -2.6], [0.2, -4.4]];
const BARKS = {
  blaze: { kill: ['Got one!', 'Ha! Too slow!', 'Boom! Did you see that?'], hurt: ['Ow! Not fair!', 'That one stung!'], down: ['I… need a hand here!'], up: ['Thanks, partner. I owe you one.'], ability: ['Fire in the sky!'], boss: ['It is HUGE. I love it. Let\'s go!'], help: ['Hang on! I am coming!', 'Pop one and get up, partner!'], idle: ['Race you to the next nest?', 'I bet I pop more than you today.'] },
  patch: { kill: ['Sorry, little monster!', 'One less to worry about.'], hurt: ['Eep!', 'I\'m okay! I think!'], down: ['Help… please…'], up: ['Thank you! I knew you would come.'], ability: ['Stay in the bubble!'], boss: ['Deep breath. We can do this. Together.'], help: ['Don\'t move! I\'m on my way!', 'I\'ve got you! Hold on!'], idle: ['Your suit has a scratch. Hold still…', 'Did you drink some water today?'] },
  anvil: { kill: ['Stay down.', 'Clear.'], hurt: ['Is that all?', 'Hmph.'], down: ['Go on… without me…'], up: ['Back on my feet. Thank you, friend.'], ability: ['Behind me!'], boss: ['Stand firm. I will hold its eye.'], help: ['On your feet, friend. I am coming.'], idle: ['Good ground here. Solid.', 'Orla would be proud of you.'] },
  orla:  { kill: ['Clean shot.', 'Just like I taught you.'], hurt: ['Careless of me.'], down: ['Don\'t stop… keep fighting…'], up: ['You came back for me. Again.'], ability: ['Marked. Take the shot!'], boss: ['Watch its pattern. Every giant has a rhythm.'], help: ['Ranger down! Cover me, I am going in.'], idle: ['You have grown so much, Ranger.', 'Eyes up. The sky tells you what comes next.'] },
};

class Mate {
  constructor(sq, id) {
    this.sq = sq; this.G = sq.G; this.id = id; this.def = SQUAD[id];
    this.pos = new THREE.Vector3(); this.aim = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.maxHp = this.hp = this.def.hp; this.down = false; this.downT = 0; this.reviveK = 0;
    this.cool = rand(0.2, 1); this.abil = rand(6, 12); this.taunt = 0; this.t = rand(9); this.phase = 0; this.pitch = 0; this.recoil = 0; this.cheer = 0;
    this.target = null; this.thinkT = 0; this.slot = 0; this.sinceHit = 9; this.barkT = rand(15, 40); this.hold = new THREE.Vector3(); this.active = false;
    this.intent = { mx: 0, mz: 0, fire: false, ability: false };
    this.mesh = ranger({ suit: this.def.suit, helm: this.def.helm, pack: id === 'blaze' ? 'jet' : id === 'patch' ? 'tank' : id === 'anvil' ? 'none' : 'antenna' });
    this.mesh.scale.setScalar(id === 'anvil' ? 0.96 : id === 'patch' ? 0.84 : 0.9);       // 1.57–1.80 m: a squad of different builds
    this.parts = this.mesh.userData;
    this.gun = sideArm(this.def.color, this.def.weapon === 'cannon' || this.def.weapon === 'rail');
    this.parts.hand.add(this.gun);
    this.mesh.visible = false; this.G.scene.add(this.mesh);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.def.color, transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
    this.ring.visible = false; this.G.scene.add(this.ring);
  }
  get bond() { const xp = this.G.save.squad.bond[this.id] || 0; let l = 1; while (l < 5 && xp >= BOND[l]) l++; return l; }
  get dmgMul() { return (1 + this.G.save.level * 0.16) * (this.bond >= 2 ? 1.15 : 1) * (1 + this.G.save.cores.length * 0.1); }

  place(i) {
    const p = this.G.player, [ox, oz] = SLOTS[i % SLOTS.length], s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    this.slot = i;
    this.pos.set(p.pos.x + c * ox - s * -oz, 0, p.pos.z - s * ox - c * -oz);
    this.pos.y = Math.max(heightAt(this.pos.x, this.pos.z), waterLevel(this.pos.x) - 1);
    this.vel.set(0, 0, 0);
  }

  say(kind, force) {
    const sq = this.sq, lines = BARKS[this.id][kind];
    if (!lines || (!force && sq.barkCool > 0)) return;
    sq.barkCool = 5;
    this.G.ui.squadSay(this, pick(lines));
  }

  hurt(dmg, from, el) {
    if (this.down || this.G.calm) return false;
    if (this.sinceHit < 0.5) return false;
    this.sinceHit = 0;
    this.hp -= dmg * (this.id === 'anvil' ? 0.6 : 1) * 0.8;
    this.G.fx.burst(this.aim, 0xffffff, 4, 4, { size: 0.4, life: 0.3 });
    if (this.hp <= 0) { this.hp = 0; this.down = true; this.downT = 0; this.reviveK = 0; this.say('down', true); this.G.audio.sfx('hurt', { at: this.pos, pitch: 0.7 }); this.G.bus.emit('mateDown', this); }
    else if (Math.random() < 0.15) this.say('hurt');
    return true;
  }
  revive(by) {
    this.down = false; this.hp = this.maxHp * 0.6; this.cheer = 1.2;
    this.G.fx.confetti(_v.copy(this.pos).setY(this.pos.y + 1.6), 18); this.G.audio.sfx('heal');
    this.say('up', true);
    if (by === 'player') { this.G.save.stats.revives++; this.G.bus.emit('revive', this); this.sq.addBond(this.id, 15); }
  }

  /** decide what to do — the same shape of data a network player would send */
  think(dt) {
    const G = this.G, sq = this.sq, it = this.intent, pl = G.player, order = G.save.squad.order;
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = rand(0.25, 0.45);
      // choose a target: the hero's target first, then whatever is closest
      const reach = order === 'attack' ? 60 : 38;
      let best = null, bs = 1e9;
      for (const e of G.enemies.list) {
        if (!e.alive || e.immune || e.tutorial || (e.ctrl && e.ctrl.state === 'sleep') || (e.type === 'king' && e.state === 'sleep')) continue;
        const d = e.pos.distanceTo(this.pos), dp = e.pos.distanceTo(pl.pos);
        if (dp > reach && d > 22) continue;
        let s = d + (pl.target && pl.target.ref === e ? -14 : 0) + (e.state === 'chase' ? -5 : 4) + (e.boss ? -6 : 0);
        if (this.id === 'orla' && (e.elite || e.boss)) s -= 12;
        if (s < bs) { bs = s; best = e; }
      }
      this.target = best;
    }
    // where to stand
    const [ox, oz] = SLOTS[this.slot % SLOTS.length], s = Math.sin(pl.yaw), c = Math.cos(pl.yaw);
    let gx = pl.pos.x + c * ox + s * oz, gz = pl.pos.z - s * ox + c * oz;
    if (order === 'hold') { gx = this.hold.x; gz = this.hold.z; }
    const t = this.target;
    if (t && order !== 'hold') {
      // keep a fighting distance from the target, loosely near the hero
      const want = this.id === 'anvil' ? 6 : this.id === 'orla' ? 24 : 13;
      _v.set(this.pos.x - t.pos.x, 0, this.pos.z - t.pos.z); const d = _v.length() || 1;
      const side = Math.sin(this.t * 0.6 + this.slot * 2) * 5;
      gx = t.pos.x + (_v.x / d) * want + (-_v.z / d) * side; gz = t.pos.z + (_v.z / d) * want + (_v.x / d) * side;
      const back = Math.hypot(gx - pl.pos.x, gz - pl.pos.z), leash = order === 'attack' ? 45 : 24;
      if (back > leash) { gx = pl.pos.x + (gx - pl.pos.x) * leash / back; gz = pl.pos.z + (gz - pl.pos.z) * leash / back; }
    }
    // stay out of the hero's line of fire: nobody likes a teammate's back filling the screen
    if (order !== 'hold') {
      const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = gx - pl.pos.x, rz = gz - pl.pos.z, along = rx * fx + rz * fz;
      if (along > 1 && along < 70) {
        const lat = rx * -fz + rz * fx, lane = 3.2 + along * 0.07;
        if (Math.abs(lat) < lane) { const push = lane * (Math.abs(lat) > 0.8 ? Math.sign(lat) : this.slot % 2 ? 1 : -1) - lat; gx += -fz * push; gz += fx * push; }
      }
    }
    // step out of danger circles
    const hz = G.hazards.danger(this.pos.x, this.pos.z);
    if (hz) { _v.set(this.pos.x - hz.x, 0, this.pos.z - hz.z); const d = _v.length() || 1; gx = this.pos.x + (_v.x / d) * 8; gz = this.pos.z + (_v.z / d) * 8; }
    // a fallen friend comes first for the medic
    const fallen = sq.active.find((m) => m.down && m !== this);
    if (fallen && (this.id === 'patch' || !t)) { gx = fallen.pos.x + 1; gz = fallen.pos.z; }
    if (G.downed && (this.id === 'patch' || this.bond >= 4)) { gx = pl.pos.x + 1; gz = pl.pos.z + 0.5; }
    const dx = gx - this.pos.x, dz = gz - this.pos.z, d = Math.hypot(dx, dz);
    it.mx = d > 1.2 ? dx / d : 0; it.mz = d > 1.2 ? dz / d : 0; it.run = d > 9 || !!hz;
    it.fire = !!t && !G.calm && t.pos.distanceTo(this.pos) < (WEAPONS[this.def.weapon].range || 60) * 0.8;
    it.ability = this.abil <= 0 && this._wantAbility();
  }
  _wantAbility() {
    const G = this.G, pl = G.player;
    let chasing = 0; for (const e of G.enemies.list) if (e.alive && e.state === 'chase' && e.pos.distanceTo(pl.pos) < 30) chasing++;
    switch (this.id) {
      case 'blaze': return !!this.target && (chasing >= 2 || this.target.boss);
      case 'patch': return pl.hp < pl.maxHp * 0.55 || this.sq.active.some((m) => !m.down && m.hp < m.maxHp * 0.45) || pl.status.burn > 0 || pl.status.poison > 0;
      case 'anvil': return chasing >= 3 || (this.target && this.target.boss && pl.hp < pl.maxHp * 0.7);
      case 'orla': return !!this.target && (this.target.elite || this.target.boss || this.target.maxHp > 250);
    }
    return false;
  }

  ability() {
    const G = this.G, pl = G.player, t = this.target, fast = this.bond >= 3 ? 0.75 : 1;
    this.cheer = 0.8; this.say('ability');
    G.audio.sfx('ability', { at: this.pos });
    G.fx.ring(_v.copy(this.pos).setY(this.pos.y + 0.3), this.def.color, 0.5, 5, 0.4);
    switch (this.id) {
      case 'blaze':        // a salvo of seeking fire rockets
        this.abil = 16 * fast;
        for (let i = 0; i < 5; i++) G.after(i * 0.12, () => { if (this.down) return; _v.copy(this.aim).setY(this.aim.y + 0.6); _d.set(rand(-0.5, 0.5), 1, rand(-0.5, 0.5)).normalize(); G.combat.fire({ origin: _v, dir: _d, speed: 30, dmg: 26 * this.dmgMul, color: 0xff7a2a, owner: 'player', by: this.id, el: 'fire', round: true, size: 1.4, splash: 3.5, homing: 3.5, target: this.target, range: 140 }); G.audio.sfx('rocket', { at: this.pos, vol: 0.5 }); });
        break;
      case 'patch':        // a healing bubble around the hero
        this.abil = 20 * fast;
        this.sq.bubble = { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y, t: 6, r: 7 };
        pl.cleanse(); G.ui.toast('Heal Bubble!', 'heart');
        break;
      case 'anvil':        // everyone looks at Anvil; the hero gets a shield
        this.abil = 22 * fast; this.taunt = 7;
        pl.shield = Math.min(Math.max(pl.maxShield, 40), pl.shield + 30);
        G.combat.shock(this.pos, 9, 30 * this.dmgMul, 'player', 'earth');
        G.ui.toast('Shield Wall!', 'shield');
        break;
      case 'orla':         // one perfect shot that marks the target
        this.abil = 18 * fast;
        if (t) { _v.copy(this.aim).setY(this.aim.y + 0.5); t.center(_v2); _d.copy(_v2).sub(_v).normalize(); G.combat.rail(_v, _d, { dmg: 160 * this.dmgMul, color: 0xfff2a8, owner: 'player', by: this.id, el: 'light', crit: 1, weakMul: 2, range: 120, perks: [] }); t.st.dazzle = 8; t.st.crack = 6; G.audio.sfx('rail', { at: this.pos }); }
        break;
    }
    this.sq.addBond(this.id, 2);
  }

  /** carry out an intent */
  act(dt) {
    const G = this.G, it = this.intent, def = this.def;
    this.t += dt; this.cool -= dt; this.abil -= dt; this.taunt -= dt; this.sinceHit += dt; this.cheer = Math.max(0, this.cheer - dt); this.recoil = damp(this.recoil, 0, 12, dt);
    if (this.sinceHit > 5 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 6 * dt);
    const sp = (it.run ? 9.5 : 6.2) * (this.id === 'anvil' ? 0.85 : 1);
    this.vel.x = damp(this.vel.x, it.mx * sp, 9, dt); this.vel.z = damp(this.vel.z, it.mz * sp, 9, dt);
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt, wl = waterLevel(nx);
    this.pos.x = nx; this.pos.z = nz;
    G.world.collide(this.pos, 0.45, this.pos.y);
    this.pos.y = damp(this.pos.y, Math.max(heightAt(this.pos.x, this.pos.z), wl - 1.0), 14, dt);
    const t = this.target, hs = Math.hypot(this.vel.x, this.vel.z);
    if (t) { t.center(_v); this.yaw = dampAngle(this.yaw, Math.atan2(_v.x - this.pos.x, _v.z - this.pos.z), 10, dt); this.pitch = damp(this.pitch, Math.atan2(_v.y - (this.pos.y + 1.3), Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z)), 8, dt); }
    else { if (hs > 0.6) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 8, dt); this.pitch = damp(this.pitch, 0, 6, dt); }
    this.aim.set(this.pos.x, this.pos.y + 0.95, this.pos.z);

    if (it.fire && t && this.cool <= 0) {
      const w = WEAPONS[def.weapon];
      this.cool = 1 / (w.rate * 0.55) + rand(0, 0.15);
      _v.set(this.pos.x + Math.sin(this.yaw) * 0.6, this.pos.y + 1.25, this.pos.z + Math.cos(this.yaw) * 0.6);
      t.center(_v2); if (t.vel && w.speed) _v2.addScaledVector(t.vel, _v2.distanceTo(_v) / w.speed);
      if (w.shell) lobDir(_d, _v, _v2, w.speed, gravityAt(_v.x)); else _d.copy(_v2).sub(_v).normalize();
      _d.x += rand(-0.03, 0.03); _d.y += rand(-0.02, 0.02);
      const dmg = w.dmg * 0.34 * this.dmgMul, shot = { dmg, color: def.color, owner: 'player', by: this.id, el: def.el, crit: 0.05, perks: [], range: w.range || 100, push: 2 };
      if (w.kind === 'rail') G.combat.rail(_v, _d, shot);
      else G.combat.fire({ ...shot, origin: _v, dir: _d, speed: w.speed, shell: w.shell, splash: w.splash || 0, size: w.shell ? 1.6 : 0.9 });
      this.recoil = 1;
      G.audio.sfx(w.shell ? 'cannon' : def.weapon === 'zapper' ? 'zap' : def.weapon === 'rail' ? 'rail' : 'pew', { at: this.pos, vol: 0.4 });
    }
    if (it.ability) this.ability();

    this.phase += dt * (4 + hs * 1.1);
    const m = this.mesh;
    m.position.copy(this.pos); m.rotation.y = this.yaw;
    poseRanger(this.parts, { t: this.t, phase: this.phase, speed: clamp(hs / 6.4, 0, 1.5), aim: this.pitch, shoot: this.recoil, cheer: this.cheer > 0 ? 1 : 0, armed: !!t || this.recoil > 0.05 });
  }

  updateDown(dt) {
    const G = this.G, pl = G.player;
    this.t += dt; this.downT += dt;
    poseRanger(this.parts, { t: this.t, phase: 0, speed: 0, down: Math.min(1, this.downT * 3) });
    this.mesh.position.copy(this.pos);
    this.aim.set(this.pos.x, this.pos.y + 0.4, this.pos.z);
    // stand close to pick a friend back up
    let helper = !G.vehicle && !G.downed && pl.pos.distanceTo(this.pos) < 3 ? 'player' : null;
    if (!helper) for (const m of this.sq.active) if (m !== this && !m.down && m.pos.distanceTo(this.pos) < 2.5) helper = m.id;
    const speed = helper === 'patch' ? 1.1 : helper === 'player' ? 0.6 : helper ? 0.35 : -0.25;
    this.reviveK = clamp(this.reviveK + speed * dt, 0, 1);
    this.ring.visible = true; this.ring.position.set(this.pos.x, this.pos.y + 0.15, this.pos.z); this.ring.scale.setScalar(1 + this.reviveK * 1.4 + Math.sin(this.t * 6) * 0.06);
    if (helper === 'player') G.ui.reviveBar(this.def.call, this.reviveK);
    if (this.reviveK >= 1) { this.ring.visible = false; this.revive(helper); }
    else if (this.downT > 40) { this.ring.visible = false; this.revive(null); }       // they always get back up eventually
  }
}

export class Squad {
  constructor(G) {
    this.G = G;
    this.mates = {}; this.active = []; this.barkCool = 0; this.bubble = null; this.meter = 0; this.strikeT = 0; this.hidden = false;
    this.max = G.lowPower ? 2 : 3;
    this.sync(true);
    G.bus.on('kill', (k) => {
      if (k.by && k.by !== 'player' && this.mates[k.by]) { const m = this.mates[k.by]; this.addBond(k.by, 1); this.charge(5); if (Math.random() < 0.12) m.say('kill'); }
      else if (this.active.length) { this.charge(2.5); for (const m of this.active) this.addBond(m.id, 0.34); }
    });
    G.bus.on('bossdown', () => { for (const m of this.active) { this.addBond(m.id, 40); m.cheer = 3; } });
    G.bus.on('bossIntro2', () => { const m = this.active.find((x) => !x.down); if (m) G.after(3.6, () => m.say('boss', true)); });
  }

  unlocked(id) { return this.G.save.story >= SQUAD[id].join || this.G.save.squad.bond[id] !== undefined; }
  roster() { return SQUAD_ORDER.filter((id) => this.unlocked(id)); }
  /** make the active list match the save (and add new friends automatically) */
  sync(place) {
    const G = this.G, s = G.save.squad;
    for (const id of this.roster()) { if (s.bond[id] === undefined) { s.bond[id] = 0; if (s.active.length < this.max && !s.active.includes(id)) s.active.push(id); } }
    s.active = s.active.filter((id) => this.unlocked(id)).slice(0, this.max);
    for (const id of SQUAD_ORDER) {
      const on = s.active.includes(id);
      if (on && !this.mates[id]) this.mates[id] = new Mate(this, id);
      const m = this.mates[id];
      if (m) { if (on && !m.active) { m.active = true; m.place(s.active.indexOf(id)); m.down = false; m.hp = m.maxHp; } if (!on) { m.active = false; m.mesh.visible = false; m.ring.visible = false; } }
    }
    this.active = s.active.map((id) => this.mates[id]);
    this.active.forEach((m, i) => { m.slot = i; if (place) m.place(i); });
    G.ui.squadPlates?.();
  }
  toggle(id) {
    const s = this.G.save.squad, i = s.active.indexOf(id);
    if (i >= 0) s.active.splice(i, 1); else if (s.active.length < this.max) s.active.push(id); else { this.G.audio.sfx('deny'); return false; }
    this.sync(true); this.G.audio.sfx('click'); this.G.saveSoon();
    return true;
  }
  order(o) {
    const s = this.G.save.squad, list = ['follow', 'attack', 'hold'];
    s.order = o || list[(list.indexOf(s.order) + 1) % 3];
    for (const m of this.active) m.hold.copy(m.pos);
    const text = { follow: 'Squad: stay close', attack: 'Squad: attack!', hold: 'Squad: hold here' }[s.order];
    this.G.ui.hint(text, 2); this.G.audio.sfx('beep', { pitch: 1.4 });
    this.G.ui.squadPlates?.();
  }
  addBond(id, n) {
    const s = this.G.save.squad, m = this.mates[id]; if (!m || s.bond[id] === undefined) return;
    const before = m.bond; s.bond[id] += n;
    if (m.bond > before) { this.G.ui.announce(`BOND LEVEL ${m.bond}!`, `${m.def.call}: ${BOND_PERK[m.bond]}`, 2.8); this.G.audio.sfx('levelup'); m.cheer = 2; this.G.bus.emit('bond', { id, level: m.bond }); this.G.saveSoon(); }
  }
  charge(n) { if (this.strikeT <= 0) this.meter = Math.min(100, this.meter + n); }
  /** area damage to squad members (explosions, strikes) */
  areaHit(x, z, r, dmg, el) { for (const m of this.active) if (!m.down && Math.hypot(m.pos.x - x, m.pos.z - z) < r) m.hurt(dmg, null, el); }
  /** bring everyone to the hero (after travel, vehicles, respawn) */
  regroup() { this.active.forEach((m, i) => { m.place(i); if (m.down) { m.down = false; m.hp = m.maxHp * 0.5; m.ring.visible = false; } }); }

  /** the squad button: everyone uses their move at once */
  teamStrike() {
    const G = this.G, up = this.active.filter((m) => !m.down);
    if (!up.length) { G.audio.sfx('deny'); return false; }
    if (this.meter < 100) {
      // not charged: just fire any ability that is ready
      let any = false; for (const m of up) if (m.abil <= 0) { m.ability(); any = true; }
      if (!any) { G.audio.sfx('deny'); G.ui.hint(`Team Strike is charging: ${Math.round(this.meter)}%`, 2.2); }
      return any;
    }
    this.meter = 0; this.strikeT = 3;
    G.slowmo(0.35, 0.9); G.audio.sfx('fanfare'); G.ui.announce('TEAM STRIKE!', up.map((m) => m.def.call).join(' + '), 2);
    up.forEach((m, i) => G.after(0.15 + i * 0.25, () => { m.abil = 0; m.ability(); }));
    // …and a combined blast on whatever the hero is looking at
    const t = G.player.target;
    G.after(0.9, () => {
      const p = t && t.point ? t.point : G.targetPos;
      const power = 60 + G.save.level * 14 + up.reduce((a, m) => a + m.bond * 12, 0);
      for (let i = 0; i < 4 + up.length; i++) { const a = rand(TAU), r = i ? rand(2, 9) : 0; G.hazards.strike({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, r: 6, delay: 0.5 + i * 0.12, dmg: power, el: G.has('uplink') ? 'light' : pick(up).def.el, kind: G.has('uplink') ? 'orbital' : 'meteor', owner: 'player', by: 'player' }); }
    });
    G.bus.emit('teamStrike');
    return true;
  }

  update(dt) {
    const G = this.G, pl = G.player;
    this.barkCool -= dt; this.strikeT -= dt;
    const hide = !!G.vehicle || G.state !== 'play';
    if (hide !== this.hidden) { this.hidden = hide; if (!hide) this.regroup(); }
    for (const m of this.active) {
      m.mesh.visible = !hide;
      if (hide) { m.ring.visible = false; m.aim.copy(G.targetPos); continue; }
      // never get left behind
      if (m.pos.distanceTo(pl.pos) > 75) m.place(m.slot);
      if (m.down) m.updateDown(dt);
      else { if (G.net.drives(m)) G.net.intentFor(m); else m.think(dt); m.act(dt); m.ring.visible = false; }
      if (!G.calm && (m.barkT -= dt) <= 0) { m.barkT = rand(40, 90); if (!m.target && !m.down) m.say('idle'); }
    }
    // a downed hero can be picked up by a friend
    if (G.downed) { const helper = this.active.find((m) => !m.down && (m.id === 'patch' || m.bond >= 4) && m.pos.distanceTo(pl.pos) < 3); if (helper) G.secondWind(dt * (helper.id === 'patch' ? 0.5 : 0.3), helper); }
    // heal bubble
    const b = this.bubble;
    if (b) {
      b.t -= dt;
      if (Math.random() < 0.5) { const a = rand(TAU), r = rand(b.r); G.fx.spark(b.x + Math.cos(a) * r, b.y + rand(0.2, 2.4), b.z + Math.sin(a) * r, 0x6aff9a, 0.9, 0.6); }
      if (Math.hypot(pl.pos.x - b.x, pl.pos.z - b.z) < b.r) pl.heal(9 * dt);
      for (const m of this.active) if (!m.down && Math.hypot(m.pos.x - b.x, m.pos.z - b.z) < b.r) m.hp = Math.min(m.maxHp, m.hp + 14 * dt);
      if (b.t <= 0) this.bubble = null;
    }
  }
}
