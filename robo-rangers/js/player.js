// ─────────────────────────────────────────────────────────────
// player — first-person controller, aim assist, weapon viewmodel
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { PLAYER, POI, WEAPONS, WEAPON_ORDER, WORLD, weaponDmgMul } from './config.js';
import { clamp, damp, lerp, angleDelta, dist2, rand, T } from './util.js';
import { heightAt } from './world.js';
import * as Models from './models.js';

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3();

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
    this.stepT = 0; this.glide = false;

    // ---- viewmodel lives in its own tiny scene so it never clips the world ----
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    this.vmHemi = new THREE.HemisphereLight(0xffffff, 0x667799, 1.9);
    this.vmSun = new THREE.DirectionalLight(0xffffff, 1.8); this.vmSun.position.set(-0.5, 1, 0.6);
    this.vmScene.add(this.vmHemi, this.vmSun, this.vmCam);
    this.vmRoot = new THREE.Group(); this.vmScene.add(this.vmRoot);
    this.vmHolder = new THREE.Group(); this.vmHolder.rotation.y = Math.PI; this.vmRoot.add(this.vmHolder);
    this.vm = {};
    for (const id of WEAPON_ORDER) { const m = Models.weaponModel(id); m.visible = false; this.vmHolder.add(m); this.vm[id] = m; }
    this.muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.vmHolder.add(this.muzzleFlash);
    this.setWeapon(G.save.weapon, true);
  }

  get maxHp() { return PLAYER.maxHp + this.G.save.skills.str * 12; }
  get maxShield() { return this.G.has('shield') ? 40 : 0; }
  get speedMul() { const s = this.G.save.skills.agi; return 1 + s * 0.045 + (s >= 6 ? 0.12 : 0) + (this.G.has('turbo') ? 0.12 : 0); }
  get maxJumps() { const s = this.G.save.skills.agi; return s >= 10 ? 3 : s >= 3 ? 2 : 1; }
  get dmgMul() { return 1 + this.G.save.skills.str * 0.1; }

  setWeapon(id, instant) {
    if (!this.G.save.weapons[id]) return false;
    if (this.G.save.weapon === id && !instant) return false;
    this.G.save.weapon = id; this.nextWeapon = id;
    if (instant) { for (const k in this.vm) this.vm[k].visible = k === id; this.swapT = 1; this.shown = id; }
    else { this.swapT = 0; this.G.audio.sfx('swap'); }
    return true;
  }
  cycleWeapon() {
    const owned = WEAPON_ORDER.filter((w) => this.G.save.weapons[w]);
    if (owned.length < 2) return;
    this.setWeapon(owned[(owned.indexOf(this.G.save.weapon) + 1) % owned.length]);
  }

  place(x, z, yaw) { this.pos.set(x, heightAt(x, z) + 0.05, z); this.vel.set(0, 0, 0); if (yaw !== undefined) this.yaw = yaw; this.onGround = true; }

  // ---------- per frame ----------
  update(dt, input) {
    const G = this.G, world = G.world;
    // look
    this.yaw -= input.lookX;
    this.pitch = clamp(this.pitch - input.lookY * (G.save.settings.invert ? -1 : 1), -1.35, 1.35);
    this.swayX = damp(this.swayX, clamp(input.lookX * 6, -1, 1), 10, dt);
    this.swayY = damp(this.swayY, clamp(input.lookY * 6, -1, 1), 10, dt);

    // move
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const ground = heightAt(this.pos.x, this.pos.z);
    const swimming = ground < -1.15;
    const sp = PLAYER.speed * this.speedMul * (swimming ? 0.62 : 1);
    const wx = (-sy * input.move.y + cy * input.move.x) * sp, wz = (-cy * input.move.y - sy * input.move.x) * sp;
    const acc = this.onGround ? PLAYER.accel : PLAYER.accel * 0.45;
    this.vel.x = damp(this.vel.x, wx, acc, dt); this.vel.z = damp(this.vel.z, wz, acc, dt);

    // jump / jet
    if (input.take('jump')) {
      if (this.onGround || swimming) { this.vel.y = PLAYER.jump * (1 + G.save.skills.agi * 0.025); this.onGround = false; this.jumps = 1; G.audio.sfx('jump'); }
      else if (this.jumps < this.maxJumps) {
        this.vel.y = PLAYER.jump * 0.95; this.jumps++; G.audio.sfx('jump', { pitch: 1.3 });
        G.fx.ring(_o.copy(this.pos), 0x35e4ff, 0.3, 1.6, 0.3);
      }
    }
    this.jetting = false;
    if (G.has('jet') && !this.onGround && input.jump && this.vel.y < 7 && this.fuel > 0 && this.jumps >= 1) {
      this.vel.y = Math.min(7, this.vel.y + 46 * dt); this.fuel -= dt / 3.2; this.jetting = true;
      if (Math.random() < 0.6) G.fx.spark(this.pos.x + rand(-0.2, 0.2), this.pos.y, this.pos.z + rand(-0.2, 0.2), 0x6fe8ff, 0.5, 0.3);
    }
    if (this.onGround) this.fuel = Math.min(1, this.fuel + dt * 0.8);

    this.vel.y -= PLAYER.gravity * dt;
    if (this.glide && this.vel.y < -5.5) this.vel.y = -5.5;          // parachute after bailing out of an aircraft
    this.pos.addScaledVector(this.vel, dt);
    world.collide(this.pos, PLAYER.radius, this.pos.y);

    // island bounds + goo shield
    const d = Math.hypot(this.pos.x, this.pos.z);
    if (d > WORLD.BOUND) { this.pos.x *= WORLD.BOUND / d; this.pos.z *= WORLD.BOUND / d; G.nudge('edge'); }
    if (world.shieldUp) {
      const cd = dist2(this.pos.x, this.pos.z, POI.crater[0], POI.crater[1]);
      if (cd < 97.5 && cd > 1) { const k = 97.5 / cd; this.pos.x = POI.crater[0] + (this.pos.x - POI.crater[0]) * k; this.pos.z = POI.crater[1] + (this.pos.z - POI.crater[1]) * k; G.nudge('shield'); world.shieldMat.uniforms.uHit.value = 0.5; }
    }

    // ground
    const g2 = Math.max(heightAt(this.pos.x, this.pos.z), -1.15);
    if (this.pos.y <= g2) {
      if (!this.onGround) {
        const fall = -this.vel.y;
        if (fall > 6) { this.landDip = Math.min(0.35, fall * 0.018); G.audio.sfx('land'); }
        if (fall > 13 && G.save.skills.str >= 6) { G.combat.shock(this.pos, 6, 40 * this.dmgMul, 'player'); }
      }
      this.pos.y = g2; this.vel.y = 0; this.onGround = true; this.jumps = 0; this.glide = false;
    } else if (this.pos.y > g2 + 0.25) this.onGround = false;

    // bob + footsteps
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.bobAmt = damp(this.bobAmt, this.onGround ? clamp(hs / sp, 0, 1) : 0, 8, dt);
    this.bob += dt * hs * 1.55;
    if (this.onGround && hs > 2) { this.stepT -= dt * hs; if (this.stepT <= 0) { this.stepT = 3.4; G.audio.sfx('step', { vol: swimming ? 0.5 : 0.25 }); } }
    this.landDip = damp(this.landDip, 0, 9, dt);
    this.tilt = damp(this.tilt, -input.move.x * 0.022 * this.bobAmt, 6, dt);

    this.eye.set(this.pos.x, this.pos.y + PLAYER.eye + Math.sin(this.bob * 2) * 0.045 * this.bobAmt - this.landDip, this.pos.z);

    this.tick(dt);
    this._aimAndFire(dt, input);
    this._viewmodel(dt);
  }

  /** health and shield regen — also runs while riding a vehicle */
  tick(dt) {
    const G = this.G;
    this.sinceHit += dt;
    if (this.sinceHit > 3.5 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + G.diff.regen * dt);
    if (G.has('medic') && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 2.2 * dt);
    if (this.sinceHit > 4 && this.shield < this.maxShield) this.shield = Math.min(this.maxShield, this.shield + 14 * dt);
  }

  /** forward vector from yaw/pitch */
  forward(out) { const cp = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }

  _aimAndFire(dt, input) {
    const G = this.G, w = WEAPONS[G.save.weapon];
    this.forward(_f);
    const range = w.range || 95;
    const t = G.enemies.pickTarget(this.eye, _f, G.diff.cone, range);
    this.target = t;
    this.lock = damp(this.lock, t ? 1 : 0, 14, dt);
    if (t && G.diff.pull > 0) {
      // gentle camera magnetism toward the target
      _d.copy(t.point).sub(this.eye);
      const ty = Math.atan2(-_d.x, -_d.z), tp = Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      const k = Math.min(1, G.diff.pull * dt * 2.4);
      this.yaw += angleDelta(this.yaw, ty) * k; this.pitch += (tp - this.pitch) * k;
    }
    this.cool -= dt;
    const auto = G.save.settings.autofire ?? G.diff.autofire;
    const want = (input.fire || (auto && t && !t.passive)) && this.swapT >= 1;
    if (want && this.cool <= 0) {
      const rate = w.rate * (1 + G.save.skills.agi * 0.04);
      this.cool = 1 / rate;
      this._shoot(w, t);
    }
  }

  _shoot(w, t) {
    const G = this.G, cam = G.camera;
    this.forward(_f);
    _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _o.copy(this.eye).addScaledVector(_r, 0.24).addScaledVector(_f, 0.75); _o.y -= 0.2;
    if (t) {
      const lead = t.dist / w.speed;
      _a.copy(t.point); if (t.vel) _a.addScaledVector(t.vel, lead * 0.9);
      if (w.shell) _a.y += Math.min(6, 0.5 * 9 * lead * lead);
    } else {
      let dist = G.world.rayGround(this.eye, _f, 90); if (dist < 0) dist = 90;
      _a.copy(this.eye).addScaledVector(_f, Math.max(dist, 6));
      if (w.shell) _a.y += Math.min(5, dist * 0.035);
    }
    _d.copy(_a).sub(_o).normalize();
    const lvl = G.save.weapons[G.save.weapon] || 1;
    const dmg = w.dmg * weaponDmgMul(lvl) * this.dmgMul;
    for (let i = 0; i < w.pellets; i++) {
      T.v1.copy(_d);
      if (w.spread) { T.v1.x += rand(-1, 1) * w.spread; T.v1.y += rand(-1, 1) * w.spread * 0.6; T.v1.z += rand(-1, 1) * w.spread; T.v1.normalize(); }
      G.combat.fire({ origin: _o, dir: T.v1, speed: w.speed, dmg, color: w.color, owner: 'player', shell: w.shell, splash: w.splash ? w.splash * (G.save.skills.str >= 10 ? 1.4 : 1) : 0, range: w.range || 120, push: G.save.skills.str >= 3 ? 5 : 1.5, size: w.shell ? 1.8 : w.pellets > 1 ? 0.8 : 1 });
    }
    this.recoil = w.shell ? 1 : w.pellets > 1 ? 0.8 : 0.4;
    this.kick += w.shell ? 0.05 : 0.012;
    this.muzzleFlash.material.opacity = 1; this.muzzleFlash.material.color.set(w.color);
    this.muzzleFlash.scale.setScalar(w.shell ? 2.4 : 1.2 + Math.random() * 0.6);
    G.audio.sfx(w.shell ? 'cannon' : G.save.weapon === 'zapper' ? 'zap' : G.save.weapon === 'scatter' ? 'scatter' : 'pew');
    if (w.shell) G.fx.shake(0.3);
    G.haptic(w.shell ? 25 : 6);
  }

  _viewmodel(dt) {
    // weapon swap: drop → switch → raise
    if (this.swapT < 1) {
      const before = this.swapT; this.swapT = Math.min(1, this.swapT + dt * 3.4);
      if (before < 0.5 && this.swapT >= 0.5) { for (const k in this.vm) this.vm[k].visible = k === this.nextWeapon; this.shown = this.nextWeapon; }
    }
    const sw = Math.sin(this.swapT * Math.PI);
    this.recoil = damp(this.recoil, 0, 16, dt);
    this.kick = damp(this.kick, 0, 7, dt);
    const r = this.vmRoot, b = this.bob, k = this.bobAmt;
    const cannon = this.shown === 'cannon';
    r.position.set(
      0.25 + Math.cos(b) * 0.012 * k - this.swayX * 0.02,
      -0.235 + Math.abs(Math.sin(b)) * -0.014 * k + this.swayY * 0.015 - sw * 0.32 - this.landDip * 0.2 + (cannon ? 0.03 : 0) + Math.sin(this.G.time * 1.6) * 0.004,
      -0.6 + this.recoil * 0.07,
    );
    r.rotation.set(this.recoil * 0.22 + this.swayY * 0.05 - sw * 0.7, -0.07 - this.swayX * 0.07, this.tilt * 2 - this.swayX * 0.05);
    const m = this.vm[this.shown];
    if (m) { this.muzzleFlash.position.copy(m.userData.muzzle); }
    this.muzzleFlash.material.opacity = Math.max(0, this.muzzleFlash.material.opacity - dt * 14);
  }

  applyCamera(cam, shake) {
    cam.position.copy(this.eye);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + this.kick + shake.y * 0.01, this.yaw + shake.x * 0.01, this.tilt + shake.z * 0.012);
  }

  // ---------- damage ----------
  hurt(dmg, from) {
    const G = this.G;
    if (this.sinceHit < PLAYER.hurtCooldown || G.invulnerable) return false;
    this.sinceHit = 0;
    if (this.shield > 0) { const s = Math.min(this.shield, dmg); this.shield -= s; dmg -= s; G.audio.sfx('shield'); }
    if (dmg > 0) {
      this.hp -= dmg;
      G.ui.hurtFlash(from, this);
      G.audio.sfx('hurt'); G.fx.shake(0.45); G.haptic(40);
      if (from) { _d.set(this.pos.x - from.x, 0, this.pos.z - from.z).normalize(); this.vel.x += _d.x * 7; this.vel.z += _d.z * 7; this.vel.y = Math.max(this.vel.y, 3.5); this.onGround = false; }
    }
    if (this.hp <= 0) { this.hp = 0; G.playerDown(); }
    return true;
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
}
