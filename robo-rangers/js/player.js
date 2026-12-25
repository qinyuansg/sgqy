// ─────────────────────────────────────────────────────────────
// player — first/third-person controller, aim assist, ten weapon
// archetypes, dash, elemental status effects, weapon viewmodel
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { PLAYER, POI, WEAPONS, WEAPON_ORDER, ELEMENTS, RARITY, weaponStats } from './config.js';
import { clamp, damp, lerp, angleDelta, dist2, rand, T } from './util.js';
import { gravityAt, lobDir } from './physics.js';
import { heightAt, waterLevel, onMoon } from './world.js';
import * as Models from './models.js';
import * as Models2 from './models2.js';
import { MAT } from './geo.js';
import { glowMat } from './gfx.js';
import { ToolRig } from './viewmodel.js';

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _fx = { goo: 0, lava: 0, ice: 0 };
const CLASSIC = { blaster: 1, zapper: 1, scatter: 1, cannon: 1 };
const SFX = { bubble: 'bubble', blaster: 'pew', zapper: 'zap', scatter: 'scatter', cannon: 'cannon', rail: 'rail', beam: 'hum', seeker: 'rocket', arc: 'arc', flame: 'flame', disc: 'disc' };

export class Player {
  constructor(G) {
    this.G = G;
    this.pos = new THREE.Vector3(POI.spawn[0], heightAt(POI.spawn[0], POI.spawn[1]), POI.spawn[1]);
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = true; this.jumps = 0; this.fuel = 1;
    this.hp = this.maxHp; this.shield = 0; this.sinceHit = 99;
    this.cool = 0; this.bob = 0; this.bobAmt = 0; this.recoil = 0; this.landDip = 0; this.tilt = 0;
    this.swapT = 1; this.swayX = 0; this.swayY = 0; this.kick = 0;
    this.target = null; this.lock = 0;
    this.vehicle = null;
    this.eye = new THREE.Vector3(this.pos.x, this.pos.y + PLAYER.eye, this.pos.z);
    this.aimFrom = this.eye.clone();
    this.stepT = 0; this.glide = false;
    // new: dash, status effects, buffs
    this.dashT = 0; this.dashCool = 0; this.dashDir = new THREE.Vector3(); this.iframes = 0;
    this.status = { burn: 0, chill: 0, poison: 0, shock: 0 }; this.statusTick = 0;
    this.frenzy = 0; this.firing = false; this.shootT = 9; this.speedNow = 0; this.swimming = false; this.lavaT = 0; this.heat = 0;

    // ---- viewmodel lives in its own tiny scene so it never clips the world ----
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    this.vmHemi = new THREE.HemisphereLight(0xffffff, 0x667799, 1.9);
    this.vmSun = new THREE.DirectionalLight(0xffffff, 1.8); this.vmSun.position.set(-0.5, 1, 0.6);
    this.vmScene.add(this.vmHemi, this.vmSun, this.vmCam);
    this.vmRoot = new THREE.Group(); this.vmScene.add(this.vmRoot);
    this.vmHolder = new THREE.Group(); this.vmHolder.rotation.y = Math.PI; this.vmRoot.add(this.vmHolder);
    this.vm = {};
    this.accent = glowMat({ vertexColors: false, gain: 1.25 });       // recoloured per weapon (element / rarity)
    this.accentCol = new THREE.Color(0x35e4ff);
    // the Sunwake tool body dresses up as every weapon family; the old box models are the fallback
    this.rig = new ToolRig(this.accent);
    this.muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.muzzleFlash.frustumCulled = false;
    if (this.rig.ok) {
      this.rig.root.position.set(0.05, -0.135, -0.12); this.rig.root.rotation.set(0, 0.1, -0.03);     // grip 0.72 m ahead of the eye, 0.30 m right, 0.37 m down: a one-handed hold at arm's length
      this.vmRoot.add(this.rig.root); this.rig.root.add(this.muzzleFlash);
    } else {
      this.rig = null;
      for (const id of WEAPON_ORDER) {
        let m;
        if (CLASSIC[id] || id === 'bubble') { m = Models.weaponModel(id === 'bubble' ? 'blaster' : id); m.children[1].material = this.accent; }
        else { const p = Models2.weaponParts(id); m = new THREE.Group(); m.add(p.g.mesh(MAT.shiny, false), new THREE.Mesh(p.a.build(), this.accent)); m.userData.muzzle = p.muzzle; }
        m.visible = false; this.vmHolder.add(m); this.vm[id] = m;
      }
      this.vmHolder.add(this.muzzleFlash);
    }
    this.refreshWeapon(true);
  }

  get maxHp() { return PLAYER.maxHp + this.G.save.skills.str * 12 + this.G.save.cores.length * 10; }
  get maxShield() { return this.G.has('shield') ? 40 : 0; }
  get speedMul() { const s = this.G.save.skills.agi; return (1 + s * 0.045 + (s >= 6 ? 0.12 : 0) + (this.G.has('turbo') ? 0.12 : 0)) * (this.status.chill > 0 ? 0.62 : 1); }
  get maxJumps() { const s = this.G.save.skills.agi; return s >= 10 ? 3 : s >= 3 ? 2 : 1; }
  get dmgMul() { return (1 + this.G.save.skills.str * 0.1) * (1 + this.G.save.cores.length * 0.06); }
  get dashMax() { return Math.max(1.1, 2.4 - this.G.save.skills.agi * 0.09); }
  get item() { return this.G.loot.equipped(); }

  /** show the equipped weapon (after a swap, a pickup or an upgrade) */
  refreshWeapon(instant = true) {
    const it = this.G.loot ? this.item : this.G.save.inv[0];
    const id = it.type;
    this.accentCol.set(it.el && it.el !== 'goo' ? ELEMENTS[it.el].color : it.rar >= 1 ? RARITY[it.rar].color : WEAPONS[id].color);
    this.nextWeapon = id;
    if (instant || this.shown === undefined) { this._dress(id); this.swapT = 1; this.shown = id; this._accent(); }
    else if (this.shown !== id || this.shownUid !== it.uid) { this.swapT = 0; }
    this.shownUid = it.uid;
  }
  _dress(id) { if (this.rig) this.rig.show(id, this.accentCol); else for (const k in this.vm) this.vm[k].visible = k === id; }
  _accent() { if (this.rig) this.rig.tint(this.accentCol); const g = this.accent.userData.gain || 1; this.accent.color.copy(this.accentCol).multiplyScalar(this.G.post && this.G.post.on ? 1.5 * g : 1); }
  setSlot(i) {
    const s = this.G.save;
    if (!s.loadout[i] || s.slot === i) return false;
    s.slot = i; this.G.audio.sfx('swap'); this.refreshWeapon(false); this.G.ui.weaponPing?.();
    return true;
  }
  cycleWeapon(dir = 1) {
    const s = this.G.save;
    for (let k = 1; k <= 3; k++) { const i = (s.slot + dir * k + 6) % 3; if (s.loadout[i]) return this.setSlot(i); }
    return false;
  }

  place(x, z, yaw) { this.pos.set(x, Math.max(heightAt(x, z), waterLevel(x) - 1.15) + 0.05, z); this.vel.set(0, 0, 0); if (yaw !== undefined) this.yaw = yaw; this.onGround = true; }

  // ---------- per frame ----------
  update(dt, input) {
    const G = this.G, world = G.world, moon = onMoon(this.pos.x);
    // look
    this.yaw -= input.lookX;
    this.pitch = clamp(this.pitch - input.lookY * (G.save.settings.invert ? -1 : 1), -1.35, 1.35);
    this.swayX = damp(this.swayX, clamp(input.lookX * 6, -1, 1), 10, dt);
    this.swayY = damp(this.swayY, clamp(input.lookY * 6, -1, 1), 10, dt);

    // move
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const ground = heightAt(this.pos.x, this.pos.z), wl = waterLevel(this.pos.x);
    const swimming = this.swimming = ground < wl - 1.15;
    world.fxAt(this.pos.x, this.pos.z, _fx);
    const icy = this.onGround && _fx.ice > 0.55 && !swimming;
    const sp = PLAYER.speed * this.speedMul * (swimming ? 0.62 : 1) * (G.downed ? 0.35 : 1);
    const wx = (-sy * input.move.y + cy * input.move.x) * sp, wz = (-cy * input.move.y - sy * input.move.x) * sp;
    const acc = this.onGround ? (icy ? 2.2 : PLAYER.accel) : PLAYER.accel * 0.45;
    this.vel.x = damp(this.vel.x, wx, acc, dt); this.vel.z = damp(this.vel.z, wz, acc, dt);

    // dash: a quick burst that dodges everything
    this.dashCool -= dt; this.iframes -= dt;
    if (input.take('dash') && this.dashCool <= 0 && !G.downed) {
      const ml = Math.hypot(input.move.x, input.move.y);
      if (ml > 0.2) this.dashDir.set((-sy * input.move.y + cy * input.move.x) / ml, 0, (-cy * input.move.y - sy * input.move.x) / ml);
      else this.dashDir.set(-sy, 0, -cy);
      this.dashT = G.has('hydro') ? 0.3 : 0.22; this.dashCool = this.dashMax; this.iframes = this.dashT + 0.2;
      G.audio.sfx('dash'); G.fx.ring(_o.copy(this.pos).setY(this.pos.y + 0.6), 0x9fe8ff, 0.4, 2.4, 0.25); G.haptic(12);
      G.bus.emit('dash');
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.x = this.dashDir.x * 25; this.vel.z = this.dashDir.z * 25; if (this.vel.y < 0) this.vel.y *= 0.5;
      if (Math.random() < 0.8) G.fx.spark(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(0.3, 1.4), this.pos.z + rand(-0.3, 0.3), 0x9fe8ff, 0.7, 0.25);
    }

    // jump / jet
    const jumpV = PLAYER.jump * (1 + G.save.skills.agi * 0.025);
    if (input.take('jump') && !G.downed) {
      if (this.onGround || swimming) { this.vel.y = jumpV; this.onGround = false; this.jumps = 1; G.audio.sfx('jump'); }
      else if (this.jumps < this.maxJumps) {
        this.vel.y = PLAYER.jump * 0.95; this.jumps++; G.audio.sfx('jump', { pitch: 1.3 });
        G.fx.ring(_o.copy(this.pos), 0x35e4ff, 0.3, 1.6, 0.3);
      }
    }
    this.jetting = false;
    if (G.has('jet') && !this.onGround && input.jump && this.vel.y < 7 && this.fuel > 0 && this.jumps >= 1) {
      this.vel.y = Math.min(7, this.vel.y + (gravityAt(this.pos.x) + 12) * dt); this.fuel -= dt / 3.2; this.jetting = true;      // thrust: weight plus 12 m/s²
      if (Math.random() < 0.6) G.fx.spark(this.pos.x + rand(-0.2, 0.2), this.pos.y, this.pos.z + rand(-0.2, 0.2), 0x6fe8ff, 0.5, 0.3);
    }
    if (this.onGround) this.fuel = Math.min(1, this.fuel + dt * 0.8);

    this.vel.y -= gravityAt(this.pos.x) * dt;                       // 9.81 m/s² on Earth, 1.62 on the Moon
    if (!moon && this.vel.y < -54) this.vel.y = -54;                 // terminal velocity of a falling person in air; the Moon has none
    if (this.glide && this.vel.y < -5.5) this.vel.y = -5.5;          // parachute after bailing out of an aircraft
    this.pos.addScaledVector(this.vel, dt);
    world.collide(this.pos, PLAYER.radius, this.pos.y);

    // island bounds + goo shield
    if (world.clampBounds(this.pos)) G.nudge('edge');
    if (world.shieldUp) {
      const cd = dist2(this.pos.x, this.pos.z, POI.crater[0], POI.crater[1]);
      if (cd < 97.5 && cd > 1) { const k = 97.5 / cd; this.pos.x = POI.crater[0] + (this.pos.x - POI.crater[0]) * k; this.pos.z = POI.crater[1] + (this.pos.z - POI.crater[1]) * k; G.nudge('shield'); world.shieldMat.uniforms.uHit.value = 0.5; }
    }

    // ground
    const g2 = Math.max(heightAt(this.pos.x, this.pos.z), wl - 1.15);
    if (this.pos.y <= g2) {
      if (!this.onGround) {
        const fall = -this.vel.y;
        if (fall > 3) { this.landDip = Math.min(0.35, fall * 0.04); G.audio.sfx('land', { vol: clamp(fall / 9, 0.35, 1) }); }
        if (fall > (moon ? 4.2 : 7) && G.save.skills.str >= 6) { G.combat.shock(this.pos, G.has('hydro') ? 8.5 : 6, (G.has('hydro') ? 70 : 40) * this.dmgMul, 'player'); }
      }
      this.pos.y = g2; this.vel.y = 0; this.onGround = true; this.jumps = 0; this.glide = false;
    } else if (this.pos.y > g2 + 0.25) this.onGround = false;

    // standing in lava hurts (the Heat Core lets you cross for a moment)
    if (this.onGround && _fx.lava > 0.5 && !swimming) {
      this.lavaT += dt;
      if (this.lavaT > (G.has('thermal') ? 2.2 : 0.15)) { this.lavaT = G.has('thermal') ? 1.6 : -0.45; G.hurt(9 * G.diff.enemyDmg + 3, null, 'fire', true); G.nudge('lava'); }
      if (Math.random() < 0.3) G.fx.puff(_o.copy(this.pos), _d.set(0, 3, 0), 0.8, 0.5, 0xffb040, 0x402010, 0.8, -3, 1);
    } else this.lavaT = Math.max(0, this.lavaT - dt);

    // bob + footsteps
    const hs = this.speedNow = Math.hypot(this.vel.x, this.vel.z);
    this.bobAmt = damp(this.bobAmt, this.onGround ? clamp(hs / sp, 0, 1) : 0, 8, dt);
    this.bob += dt * hs * 1.55;
    if (this.onGround && hs > 2) { this.stepT -= dt * hs; if (this.stepT <= 0) { this.stepT = 3.4; G.audio.sfx('step', { vol: swimming ? 0.7 : 0.55 }); if (swimming) G.fx.burst(_o.set(this.pos.x, wl + 0.05, this.pos.z), 0xdff6ff, 4, 2.5, { size: 0.4, life: 0.4, up: 2, gravity: 9 }); } }
    this.landDip = damp(this.landDip, 0, 9, dt);
    this.tilt = damp(this.tilt, -input.move.x * 0.022 * this.bobAmt + (this.dashT > 0 ? -input.move.x * 0.05 : 0), 6, dt);

    this.eye.set(this.pos.x, this.pos.y + PLAYER.eye + Math.sin(this.bob * 2) * 0.045 * this.bobAmt - this.landDip - (G.downed ? 0.75 : 0), this.pos.z);

    this.tick(dt);
    this._aimAndFire(dt, input);
    this._viewmodel(dt);
  }

  /** health, shield and status effects — also runs while riding a vehicle */
  tick(dt) {
    const G = this.G, st = this.status;
    this.sinceHit += dt; this.shootT += dt; this.frenzy -= dt;
    if (this.sinceHit > 3.5 && this.hp < this.maxHp && !G.downed) this.hp = Math.min(this.maxHp, this.hp + G.diff.regen * dt);
    if (G.has('medic') && this.hp < this.maxHp && !G.downed) this.hp = Math.min(this.maxHp, this.hp + 2.2 * dt);
    if (this.sinceHit > 4 && this.shield < this.maxShield) this.shield = Math.min(this.maxShield, this.shield + 14 * dt);
    for (const k in st) if (st[k] > 0) st[k] -= dt;
    this.statusTick -= dt;
    if (this.statusTick <= 0) {
      this.statusTick = 0.7;
      const dot = (st.burn > 0 ? 3 : 0) + (st.poison > 0 ? 2 : 0);
      if (dot > 0 && this.hp > dot + 1 && !G.invulnerable) { this.hp -= dot * G.diff.enemyDmg * 1.4; G.ui.statusTick?.(st.burn > 0 ? 'fire' : 'toxin'); }
    }
  }

  /** forward vector from yaw/pitch */
  forward(out) { const cp = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }

  _aimAndFire(dt, input) {
    const G = this.G, it = this.item, w = WEAPONS[it.type];
    this.forward(_f);
    const range = w.range || 95;
    const t = G.enemies.pickTarget(this.aimFrom, _f, G.diff.cone * (w.kind === 'flame' ? 2 : 1), w.kind === 'flame' ? range * 1.4 : range);
    this.target = t;
    this.lock = damp(this.lock, t ? 1 : 0, 14, dt);
    if (t && G.diff.pull > 0) {
      // gentle camera magnetism toward the target
      _d.copy(t.point).sub(this.aimFrom);
      const ty = Math.atan2(-_d.x, -_d.z), tp = Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      const k = Math.min(1, G.diff.pull * dt * 2.4);
      this.yaw += angleDelta(this.yaw, ty) * k; this.pitch += (tp - this.pitch) * k;
    }
    this.cool -= dt;
    const auto = G.save.settings.autofire ?? G.diff.autofire;
    const want = this.firing = (input.fire || (auto && t && !t.passive)) && this.swapT >= 1 && !G.squadMenu;
    const st = weaponStats(it);
    if (w.kind === 'beam') {
      // a held ray: damage every frame the trigger is down
      if (want) { this._origin(); this._aimPoint(w, t); _d.copy(_a).sub(_o).normalize(); G.combat.beamTick(_o, _d, this._shot(it, w, st, st.dmg), dt); this.recoil = Math.max(this.recoil, 0.12); this.shootT = 0; this._flash(w, 0.9 + Math.random() * 0.5); if (this.cool <= 0) { this.cool = 0.16; if (this.rig) this.rig.fire(true); G.audio.sfx('hum', { vol: 0.5 }); G.haptic(4); } }
      return;
    }
    if (want && this.cool <= 0) {
      const rate = st.rate * (1 + G.save.skills.agi * 0.04) * (this.frenzy > 0 ? 1.3 : 1) * (1 + Math.min(G.combo, 30) * 0.006) * (this.status.chill > 0 ? 0.8 : 1);
      this.cool = 1 / rate;
      this._shoot(it, w, st, t);
      if (it.perks.includes('twin') && Math.random() < 0.2 && w.kind !== 'flame') this._shoot(it, w, st, t, true);
    }
  }

  _origin() {
    this.forward(_f);
    _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _o.copy(this.eye).addScaledVector(_r, 0.24).addScaledVector(_f, 0.75); _o.y -= 0.2;
  }
  _aimPoint(w, t) {
    const G = this.G;
    if (t) {
      const lead = w.speed ? t.dist / w.speed : 0;
      _a.copy(t.point); if (t.vel && lead) _a.addScaledVector(t.vel, lead * 0.9);
      if (w.shell) { lobDir(_d, _o, _a, w.speed, gravityAt(_o.x)); _a.copy(_o).addScaledVector(_d, 40); }      // solve the arc exactly
    } else {
      let dist = G.world.rayGround(this.aimFrom, _f, 90); if (dist < 0) dist = 90;
      _a.copy(this.aimFrom).addScaledVector(_f, Math.max(dist, 6));
      if (w.shell) _a.y += Math.min(5, dist * 0.035);
    }
  }
  /** the stats every shot carries */
  _shot(it, w, st, dmg) {
    const G = this.G, s = G.save.skills;
    return { dmg: dmg * this.dmgMul, color: it.el !== 'goo' ? ELEMENTS[it.el].color : w.color, owner: 'player', by: 'player', item: it, perks: it.perks, el: it.el, crit: st.crit, weakMul: it.perks.includes('hunter') ? 2.8 : 2, potent: it.perks.includes('status'), push: s.str >= 3 ? 5 : 1.5, range: w.range || 120, chain: w.chain };
  }
  _flash(w, size) { this.muzzleFlash.material.opacity = 1; this.muzzleFlash.material.color.copy(this.accentCol); this.muzzleFlash.scale.setScalar(size); }

  _shoot(it, w, st, t, twin) {
    const G = this.G;
    this._origin(); this._aimPoint(w, t);
    _d.copy(_a).sub(_o).normalize();
    if (twin) { _d.x += rand(-0.03, 0.03); _d.y += rand(-0.02, 0.02); _d.normalize(); }
    const kind = w.kind, shot = this._shot(it, w, st, kind === 'flame' ? st.dmg / w.rate * 3.2 : st.dmg);
    if (kind === 'rail') G.combat.rail(_o, _d, shot);
    else if (kind === 'arc') G.combat.arc(_o, _d, shot, t && t.ref && t.ref.hit && t.ref.center ? t.ref : null);
    else for (let i = 0; i < w.pellets; i++) {
      T.v1.copy(_d);
      if (w.spread) { T.v1.x += rand(-1, 1) * w.spread; T.v1.y += rand(-1, 1) * w.spread * 0.6; T.v1.z += rand(-1, 1) * w.spread; T.v1.normalize(); }
      G.combat.fire({ ...shot, origin: _o, dir: T.v1, speed: w.speed, shell: w.shell, splash: w.splash ? w.splash * (G.save.skills.str >= 10 ? 1.4 : 1) : 0,
        size: kind === 'shell' ? 1.8 : kind === 'bubble' ? 1.5 : kind === 'disc' ? 1.6 : kind === 'homing' ? 1.3 : w.pellets > 1 ? 0.8 : 1, round: kind === 'disc' || kind === 'homing' || kind === 'bubble',
        pierce: it.perks.includes('pierce') ? 1 : 0, homing: kind === 'homing' ? 3.2 : 0, target: kind === 'homing' && t && t.ref && t.ref.center ? t.ref : null,
        bounce: kind === 'disc' ? w.bounce : 0, flame: kind === 'flame', gravity: kind === 'flame' ? -1.5 : kind === 'bubble' ? 0.5 : undefined,
        bubble: kind === 'bubble', drag: kind === 'bubble' ? 1.05 : 0 });
    }
    const kick = w.kick ?? 0.4;
    this.recoil = Math.max(this.recoil, kick);
    this.kick += kick * (kind === 'flame' ? 0.004 : 0.03) * (G.save.settings.shake ?? 1);
    this.shootT = 0;
    this._flash(w, 1.1 + kick * 1.4 + Math.random() * 0.5);
    if (this.rig && (kind !== 'flame' || Math.random() < 0.3)) this.rig.fire(w.rate > 6);
    if (kind !== 'flame' || Math.random() < 0.25) G.audio.sfx(SFX[it.type] || 'pew', kind === 'flame' ? { vol: 0.5 } : undefined);
    if (kick >= 0.8) G.fx.shake(0.14 + kick * 0.16);
    G.haptic(kick >= 0.8 ? 25 : 6);
  }

  _viewmodel(dt) {
    // weapon swap: drop → switch → raise
    if (this.swapT < 1) {
      const before = this.swapT; this.swapT = Math.min(1, this.swapT + dt * 3.4);
      if (before < 0.5 && this.swapT >= 0.5) { this._dress(this.nextWeapon); this.shown = this.nextWeapon; this._accent(); }
    }
    const sw = Math.sin(this.swapT * Math.PI);
    this.recoil = damp(this.recoil, 0, 16, dt);
    this.kick = damp(this.kick, 0, 7, dt);
    const r = this.vmRoot, b = this.bob, k = this.bobAmt;
    const heavy = this.shown === 'cannon' || this.shown === 'seeker';
    const dash = this.dashT > 0 ? 0.08 : 0;
    r.position.set(
      0.25 + Math.cos(b) * 0.012 * k - this.swayX * 0.02,
      -0.235 + Math.abs(Math.sin(b)) * -0.014 * k + this.swayY * 0.015 - sw * 0.32 - this.landDip * 0.2 + (heavy ? 0.03 : 0) + Math.sin(this.G.time * 1.6) * 0.004 - dash,
      -0.6 + this.recoil * 0.09 + dash,
    );
    r.rotation.set(this.recoil * 0.24 + this.swayY * 0.05 - sw * 0.7 - (this.G.downed ? 0.3 : 0), -0.07 - this.swayX * 0.07, this.tilt * 2 - this.swayX * 0.05 + (this.G.downed ? 0.5 : 0));
    const m = this.vm[this.shown];
    if (this.rig) { this.rig.update(dt); this.muzzleFlash.position.copy(this.rig.muzzle); }
    else if (m) { this.muzzleFlash.position.copy(m.userData.muzzle); }
    this.muzzleFlash.material.opacity = Math.max(0, this.muzzleFlash.material.opacity - dt * 14);
  }

  applyCamera(cam, shake) {
    const G = this.G, tp = G.save.settings.view === 'tp';
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + this.kick + shake.y * 0.01, this.yaw + shake.x * 0.01, this.tilt + shake.z * 0.012);
    this.hideVm = tp;
    if (tp) {
      // over-the-shoulder: pull back along the view, never under the ground
      this.forward(_f); _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      let back = 4.4;
      for (let i = 0; i < 4; i++) { _d.copy(this.eye).addScaledVector(_f, -back).addScaledVector(_r, 0.75); _d.y += 0.55; if (_d.y > Math.max(heightAt(_d.x, _d.z), waterLevel(_d.x)) + 0.5 && !G.world.blocked(_d.x, _d.y, _d.z)) break; back *= 0.6; }
      cam.position.copy(_d);
    } else cam.position.copy(this.eye);
    this.aimFrom.copy(cam.position);
  }

  // ---------- damage ----------
  /** el: the element of the attack (leaves a status effect) · soft: damage over time, no flinch */
  hurt(dmg, from, el, soft) {
    const G = this.G;
    if (G.invulnerable || this.iframes > 0) { if (this.iframes > 0 && !soft) G.bus.emit('dodge'); return false; }
    if (!soft && this.sinceHit < PLAYER.hurtCooldown) return false;
    if (!soft) this.sinceHit = 0; else this.sinceHit = Math.min(this.sinceHit, 2);
    if (G.has('plating')) dmg *= 0.75;
    if (this.shield > 0) { const s = Math.min(this.shield, dmg); this.shield -= s; dmg -= s; if (!soft) G.audio.sfx('shield'); }
    if (dmg > 0) {
      this.hp -= dmg;
      G.ui.hurtFlash(from, this, el);
      if (!soft) { G.audio.sfx('hurt'); G.fx.shake(0.45); G.haptic(40); }
      if (from && !soft) { _d.set(this.pos.x - from.x, 0, this.pos.z - from.z).normalize(); const kb = el === 'earth' ? 13 : 7; this.vel.x += _d.x * kb; this.vel.z += _d.z * kb; this.vel.y = Math.max(this.vel.y, el === 'earth' ? 6 : 3.5); this.onGround = false; }
      // the element leaves something behind
      const st = this.status;
      if (el === 'fire') st.burn = 3; else if (el === 'ice') st.chill = 2.6; else if (el === 'toxin') st.poison = 4; else if (el === 'volt') { st.shock = 0.5; this.shield = Math.max(0, this.shield - 10); }
      if (el && el !== 'goo' && !soft) G.ui.statusPing?.(el);
    }
    if (this.hp <= 0) { this.hp = 0; G.playerDown(); }
    return true;
  }
  heal(n) { if (this.G.downed) return; this.hp = Math.min(this.maxHp, this.hp + n); }
  cleanse() { for (const k in this.status) this.status[k] = 0; }
}
