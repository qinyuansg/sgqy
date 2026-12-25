// ─────────────────────────────────────────────────────────────
// vehicles — buggy, tank, helicopter, plane, boat. Arcade handling:
// nothing stalls, nothing crashes, everything is fun to hold.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { POI, VEHICLES, WORLD } from './config.js';
import { clamp, damp, dampAngle, lerp, rand, dist2, angleDelta } from './util.js';
import { gravityAt, lobDir } from './physics.js';
import { heightAt, waterLevel, DOCKS } from './world.js';
import { Geo, MAT } from './geo.js';
import * as Models from './models.js';
import * as Models2 from './models2.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3();
const SPEC = {
  buggy: { radius: 1.9, cam: [8.5, 3.0, -0.2], armor: 0.6, yaw: Math.PI, eyeY: 1.4 },
  tank:  { radius: 2.7, cam: [11.5, 4.4, -0.22], armor: 0.35, yaw: Math.PI, eyeY: 2 },
  heli:  { radius: 2.4, cam: [13, 5.4, -0.3], armor: 0.6, yaw: Math.PI, eyeY: 1.8 },
  plane: { radius: 2.6, cam: [13.5, 3.4, -0.14], armor: 0.5, yaw: Math.PI / 2, eyeY: 1.6 },
  boat:  { radius: 2.6, cam: [12.5, 4.2, -0.2], armor: 0.5, yaw: 0, eyeY: 1.8 },
};

function padlock() {
  const g = new Geo().box(0.9, 0.75, 0.4, 0xffc928, { p: [0, 0, 0] }).tor(0.3, 0.09, 0xdfe6f2, { p: [0, 0.42, 0], arc: Math.PI, ts: 10 }).box(0.16, 0.28, 0.44, 0x14224a, { p: [0, -0.02, 0] });
  return g.mesh(MAT.glowFogless, false);
}

class Vehicle {
  constructor(sys, type) {
    this.sys = sys; this.G = sys.G; this.type = type; this.def = VEHICLES[type];
    Object.assign(this, SPEC[type]);
    this.mesh = type === 'boat' ? Models2.boat() : Models[type]();
    this.mesh.rotation.order = 'YXZ';
    this.mesh.traverse((o) => { if (o.isMesh && !o.material.transparent && o.material !== MAT.glow) o.castShadow = true; });
    this.parts = this.mesh.userData;
    if (this.parts.wheels) for (const w of this.parts.wheels) w.rotation.order = 'YXZ';
    this.G.scene.add(this.mesh);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    if (type === 'boat') { const d = DOCKS.home; this.home = { x: d.boat[0], z: d.boat[1], yaw: Math.atan2(d.ca, d.sa) }; this.parts.muzzles = [new THREE.Vector3(0.6, 1.25, 1.9), new THREE.Vector3(-0.6, 1.25, 1.9)]; }
    else this.home = { x: POI.pads[type][0], z: POI.pads[type][1], yaw: SPEC[type].yaw };
    this.lock = padlock(); this.G.scene.add(this.lock);
    this.reset();
  }

  reset() {
    this.pos.set(this.home.x, this.type === 'boat' ? 0 : heightAt(this.home.x, this.home.z) + 0.3, this.home.z);
    this.yaw = this.home.yaw; this.pitch = 0; this.roll = 0; this.speed = 0; this.vy = 0; this.air = false; this.prevGv = 0; this.squat = 0; this.lean = 0; this.heave = 0; this.heaveV = 0; this.slip = 0;
    this.vel.set(0, 0, 0); this.cool = 0; this.bombCool = 0; this.side = 0; this.rotorV = 0; this.flying = false; this.awayT = 0; this.steer = 0;
    this.camYaw = this.yaw + Math.PI; this.camPitch = this.cam[2]; this.camOff = 0; this.lookIdle = 9; this.recoil = 0;
    this._sync();
  }

  get occupied() { return this.sys.current === this; }
  forward(out) { const cp = Math.cos(this.pitch); return out.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); }
  get dmgMul() { return (this.G.has('gearbox') ? 1.6 : 1) * (1 + this.G.save.skills.str * 0.08); }

  _sync() {
    this.mesh.position.copy(this.pos); this.mesh.position.y -= this.heave || 0;
    this.mesh.rotation.set(-this.pitch - (this.squat || 0), this.yaw, this.roll + (this.lean || 0));
  }
  _terrainTilt(dt, len, wid) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = this.pos.x, z = this.pos.z;
    const hf = heightAt(x + s * len, z + c * len), hb = heightAt(x - s * len, z - c * len);
    const hl = heightAt(x + c * wid, z - s * wid), hr = heightAt(x - c * wid, z + s * wid);
    this.pitch = damp(this.pitch, Math.atan2(hf - hb, len * 2), 9, dt);
    this.roll = damp(this.roll, Math.atan2(hl - hr, wid * 2), 9, dt);
  }
  _bump(minSpeed, dmg, reach) {
    const G = this.G, sp = Math.abs(this.speed);
    if (sp < minSpeed) return;
    for (const e of G.enemies.list) {
      if (!e.alive || e.immune || e.def.move === 'fly') continue;
      if (dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z) > reach + e.rad) continue;
      if (e.boss) { this.speed *= -0.4; continue; }
      _v.set(e.pos.x - this.pos.x, 1.2, e.pos.z - this.pos.z).normalize();
      e.hit((dmg + sp * 3.5) * this.dmgMul, _v, 'bump', 16);
      if (e.type === 'brute') this.speed *= 0.4;
      G.fx.shake(0.25); G.haptic(20);
    }
  }
  _aimFire(o) {
    // shared gun logic: aim assist from a point along a direction
    const G = this.G;
    const t = G.enemies.pickTarget(o.from, o.dir, o.cone, o.range);
    const auto = G.save.settings.autofire ?? G.diff.autofire;
    this.cool -= o.dt;
    if (!(o.fire || (auto && t)) || this.cool > 0) return false;
    this.cool = 1 / o.rate;
    if (t) { _a.copy(t.point); if (t.vel) _a.addScaledVector(t.vel, (t.dist / o.speed) * 0.9); }
    else { let d = G.world.rayGround(o.from, o.dir, o.range); if (d < 0) d = o.range; _a.copy(o.from).addScaledVector(o.dir, Math.max(d, 12)); if (o.shell) _a.y += Math.min(8, d * 0.06); }
    const mz = this.parts.muzzles; this.side = (this.side + 1) % mz.length;
    const holder = o.holder || this.mesh;
    holder.updateWorldMatrix(true, false);
    _o.copy(mz[this.side]).applyMatrix4(holder.matrixWorld);
    if (o.shell && t) lobDir(_d, _o, _a, o.speed, gravityAt(_o.x)); else _d.copy(_a).sub(_o).normalize();
    G.combat.fire({ origin: _o, dir: _d, speed: o.speed, dmg: o.dmg * this.dmgMul, color: o.color, owner: 'veh', shell: o.shell, splash: o.splash, range: o.range + 30, push: 3, size: o.size || 1.2 });
    G.fx.flash(_o, o.color, o.shell ? 1.6 : 0.6, 0.08);
    G.audio.sfx(o.shell ? 'cannon' : 'pew', { vol: o.shell ? 1 : 0.6, pitch: o.shell ? 0.8 : 0.85 });
    return true;
  }

  // ---------- drive / fly ----------
  update(dt, input) {
    const G = this.G, on = this.occupied;
    const mx = on ? input.move.x : 0, my = on ? input.move.y : 0;
    const turbo = G.has('turbo') ? 1.18 : 1, ace = G.has('ace') ? 1.25 : 1;
    if (on) {
      this.lookIdle = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.0005 ? 0 : this.lookIdle + dt;
      this.camPitch = clamp(this.camPitch - input.lookY, -1.1, 0.45);
    }
    this.recoil = damp(this.recoil, 0, 9, dt);

    switch (this.type) {
      case 'buggy': {
        // A 420 kg buggy in real units: 0–100 km/h in about five seconds, 1 g of braking,
        // and tyres that let go at about 1.5 g sideways (more on Tiny Hero, so little drivers stay on the track).
        const max = this.def.speed * turbo, v = this.speed, g = gravityAt(this.pos.x), av = Math.abs(v);
        let a;
        if (this.air) a = -Math.sign(v) * 0.0026 * v * v;                                              // wheels off the ground: only the air slows it
        else if (my !== 0 && Math.sign(my) !== Math.sign(v) && av > 1) a = my * g * 1.0;               // brakes
        else if (my !== 0) a = my * 8.6 * (1 - Math.pow(clamp(av / max, 0, 1), 2));                    // pull fades toward top speed
        else a = -Math.sign(v) * Math.min(av / Math.max(dt, 1e-3), 0.9 + 0.0026 * v * v);              // rolling resistance and drag
        this.speed = clamp(v + a * dt, -10, max);
        this.steer = damp(this.steer, mx, 9, dt);
        const want = this.steer * lerp(2.3, 1.25, av / max) * clamp(v / 5, -1, 1);                     // what the front wheels ask for
        const grip = ((G.save.diff === 'easy' ? 2.3 : 1.5) * g) / Math.max(av, 4);                     // what the tyres can give: ω = a ÷ v
        const yawRate = clamp(want, -grip, grip);
        this.slip = damp(this.slip, !this.air && Math.abs(want) > grip * 1.08 && av > 9 ? 1 : 0, 8, dt);
        if (!this.air) this.yaw -= yawRate * dt;
        // weight transfer: the nose dives under braking, the tail squats on the throttle, the body leans out of corners
        this.squat = damp(this.squat, this.air ? 0 : clamp(a * 0.009, -0.09, 0.07), 7, dt);
        this.lean = damp(this.lean, this.air ? 0 : clamp(-v * yawRate * 0.006, -0.11, 0.11), 7, dt);
        this.heaveV += (-this.heave * 160 - this.heaveV * 14) * dt; this.heave = clamp(this.heave + this.heaveV * dt, -0.12, 0.2);   // springs and dampers
        const px = this.pos.x, pz = this.pos.z;
        this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
        if (G.world.collide(this.pos, 1.5, this.pos.y) && Math.abs(this.speed) > 8) { this.speed *= 0.55; G.audio.sfx('thump', { vol: 0.5 }); G.fx.shake(0.2); }
        if (heightAt(this.pos.x, this.pos.z) < -0.8) { this.pos.x = px; this.pos.z = pz; this.speed *= -0.3; }
        this._bounds();
        const gy = heightAt(this.pos.x, this.pos.z);
        if (this.air) {
          this.vy -= gravityAt(this.pos.x) * dt; this.pos.y += this.vy * dt;
          this.pitch = damp(this.pitch, clamp(this.vy * 0.025, -0.4, 0.3), 3, dt); this.roll = damp(this.roll, 0, 3, dt);
          if (this.pos.y <= gy) { this.pos.y = gy; this.air = false; this.heaveV += Math.min(3.2, -this.vy * 0.4); if (this.vy < -4.5) { G.audio.sfx('thump', { vol: 0.6 }); G.audio.sfx('land', { vol: 0.8 }); G.fx.shake(0.3); G.fx.burst(this.pos, 0xe8d8b0, 10, 5, { size: 0.7, life: 0.5, up: 2 }); } this.prevGv = 0; }
        } else {
          const gv = (gy - this.pos.y) / dt;
          if (gv < this.prevGv - 7 && Math.abs(this.speed) > 13 && this.prevGv > 1.6) { this.air = true; this.vy = Math.min(this.prevGv, 9); }        // crest a rise fast enough and the ground falls away under the wheels
          else { this.pos.y = gy; this._terrainTilt(dt, 1.3, 1.0); }
          this.prevGv = damp(this.prevGv, gv, 12, dt);
        }
        const w = this.parts.wheels;
        for (let i = 0; i < 4; i++) { w[i].rotation.x += (this.speed * dt) / 0.54; if (i < 2) w[i].rotation.y = -this.steer * 0.42; }
        this._bump(6, 45, 2.0);
        if (on) {
          this.forward(_f); _o.copy(this.pos); _o.y += 1.4;
          this._aimFire({ dt, fire: input.fire, from: _o, dir: _f, cone: 0.3, range: 70, rate: 7, speed: 130, dmg: 13, color: 0x35e4ff });
          if (this.lookIdle > 1.2 && Math.abs(this.speed) > 3) this.camOff = damp(this.camOff, 0, 3, dt); else this.camOff -= input.lookX;
          this.camYaw = dampAngle(this.camYaw, this.yaw + Math.PI + this.camOff, 6, dt);
          if (this.slip > 0.5 && Math.random() < 0.5) { G.fx.puff(_v.copy(this.pos).addScaledVector(_f, -1.4).add(_v2.set(rand(-0.9, 0.9), 0.1, rand(-0.9, 0.9))), _v2.set(rand(-2, 2), rand(0.5, 1.4), rand(-2, 2)), 0.3, 0.7, 0xe8dcc0, 0xc8bca0, 2.2, -0.4, 1); if (Math.random() < 0.12) G.audio.sfx('whoosh', { vol: 0.25, pitch: 1.6 }); }
          if (Math.abs(this.speed) > 10 && !this.air && Math.random() < 0.35) { G.fx.puff(_v.copy(this.pos).addScaledVector(_f, -1.9).add(_v2.set(rand(-0.7, 0.7), 0.15, rand(-0.7, 0.7))), _v2.set(rand(-1, 1), rand(0.6, 1.6), rand(-1, 1)), 0.16, 0.45, 0xe8dcc0, 0xc8bca0, 1.6, -0.5, 1); }
        }
        break;
      }
      case 'tank': {
        this.speed = damp(this.speed, my * this.def.speed * turbo, 2.6, dt);
        this.yaw -= mx * 0.9 * dt * (my < -0.3 ? -1 : 1);                                               // 52° a second: a 40-tonne hull does not spin like a toy
        this.squat = damp(this.squat, -this.recoil * 0.06, 12, dt);                                     // the hull rocks back when the gun fires
        const px = this.pos.x, pz = this.pos.z;
        this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
        G.world.collide(this.pos, 2.4, this.pos.y);
        if (heightAt(this.pos.x, this.pos.z) < -0.9) { this.pos.x = px; this.pos.z = pz; this.speed = 0; }
        this._bounds();
        this.pos.y = heightAt(this.pos.x, this.pos.z);
        this._terrainTilt(dt, 2.2, 1.6);
        this._bump(1.5, 70, 2.9);
        if (on) {
          this.camYaw -= input.lookX;
          // turret tracks the camera
          const ty = angleDelta(this.yaw, this.camYaw - Math.PI);
          this.parts.turret.rotation.y = dampAngle(this.parts.turret.rotation.y, ty, 10, dt);
          const bp = clamp(this.camPitch + 0.3, -0.12, 0.55);
          this.parts.barrel.rotation.x = damp(this.parts.barrel.rotation.x, -bp, 10, dt);
          this.parts.barrel.position.z = 1.3 - this.recoil * 0.7;
          G.camera.getWorldDirection(_f);
          if (this._aimFire({ dt, fire: input.fire, from: G.camera.position, dir: _f, cone: 0.1, range: 130, rate: 1.25, speed: 62, dmg: 130, color: 0xffb04a, shell: true, splash: 8.5, size: 2.2, holder: this.parts.barrel })) { this.recoil = 1; G.fx.shake(0.45); G.haptic(30); }
          if (Math.abs(this.speed) > 3 && Math.random() < 0.3) G.fx.puff(_v.copy(this.pos).add(_v2.set(rand(-1.6, 1.6), 0.3, rand(-1.6, 1.6))), _v2.set(0, 1.5, 0), 0.5, 0.6, 0xe0d4b8, 0xb8ac94, 1.3, -0.3, 1);
        }
        break;
      }
      case 'heli': {
        this.rotorV = damp(this.rotorV, on ? 1 : this.flying ? 0.75 : 0, 2.4, dt);
        this.parts.rotor.rotation.y += this.rotorV * 30 * dt; this.parts.tail.rotation.x += this.rotorV * 40 * dt;
        const gy = Math.max(heightAt(this.pos.x, this.pos.z), 0);
        if (on) {
          this.camYaw -= input.lookX;
          this.yaw = dampAngle(this.yaw, this.camYaw - Math.PI, 5, dt);
          const s = Math.sin(this.camYaw), c = Math.cos(this.camYaw), top = this.def.speed * ace;
          const wx = (-s * my + c * mx) * top, wz = (-c * my - s * mx) * top;
          const lift = this.rotorV > 0.6;
          this.vel.x = damp(this.vel.x, lift && this.flying ? wx : 0, 2.2, dt); this.vel.z = damp(this.vel.z, lift && this.flying ? wz : 0, 2.2, dt);
          const wantUp = input.jump ? 10 : input.down ? -10 : this.flying && G.save.diff === 'easy' && this.pos.y - gy < 7 && Math.hypot(wx, wz) > 4 ? 4 : 0;
          this.vel.y = damp(this.vel.y, lift ? wantUp : 0, 3, dt);
        } else { this.vel.x = damp(this.vel.x, 0, 2, dt); this.vel.z = damp(this.vel.z, 0, 2, dt); this.vel.y = damp(this.vel.y, this.flying ? -7 : 0, 2, dt); }
        this.pos.addScaledVector(this.vel, dt);
        G.world.collide(this.pos, 2.2, this.pos.y);
        this._bounds();
        const g2 = Math.max(heightAt(this.pos.x, this.pos.z), 0);
        if (this.pos.y <= g2 + 0.02) { this.pos.y = g2; if (this.vel.y < 0) this.vel.y = 0; if (this.flying && Math.hypot(this.vel.x, this.vel.z) < 3) { this.flying = false; } }
        else if (this.pos.y > g2 + 0.4) this.flying = true;
        if (this.pos.y > 190) { this.pos.y = 190; this.vel.y = Math.min(0, this.vel.y); }
        if (on && input.jump && !this.flying && this.rotorV > 0.6) this.flying = true;
        const fwd = -(this.vel.x * Math.sin(this.camYaw) + this.vel.z * Math.cos(this.camYaw)), side = this.vel.x * Math.cos(this.camYaw) - this.vel.z * Math.sin(this.camYaw);
        this.pitch = damp(this.pitch, this.flying ? -fwd * 0.013 : 0, 4, dt);
        this.roll = damp(this.roll, this.flying ? -side * 0.016 : 0, 4, dt);
        this.speed = Math.hypot(this.vel.x, this.vel.z);
        if (on) {
          G.camera.getWorldDirection(_f);
          this._aimFire({ dt, fire: input.fire, from: G.camera.position, dir: _f, cone: 0.16, range: 150, rate: 9, speed: 150, dmg: 12, color: 0xff7ad9 });
          if (this.flying && this.pos.y - g2 < 9 && Math.random() < 0.4) { const a = rand(6.28), r = rand(2, 5); G.fx.puff(_v.set(this.pos.x + Math.cos(a) * r, g2 + 0.3, this.pos.z + Math.sin(a) * r), _v2.set(Math.cos(a) * 5, 1, Math.sin(a) * 5), 0.5, 0.6, 0xf0e8d0, 0xd0c8b0, 1.2, 0, 1.5); }
        }
        break;
      }
      case 'boat': {
        // a planing hull: thrust fades toward top speed, and water drag grows with the square of speed
        const max = this.def.speed * turbo, v0 = this.speed;
        const thrust = my !== 0 ? my * (my > 0 ? 6.5 : 4) * (1 - 0.8 * clamp(Math.abs(v0) / max, 0, 1)) : 0;
        this.speed = clamp(v0 + (thrust - Math.sign(v0) * (0.25 * Math.abs(v0) + (my === 0 ? 0.03 : 0.004) * v0 * v0)) * dt, -8, max);
        this.steer = damp(this.steer, mx, 5, dt);
        this.yaw -= this.steer * 1.5 * clamp(this.speed / 6, -1, 1) * dt;
        const px = this.pos.x, pz = this.pos.z;
        this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
        // boats need water under the keel; the bow rides up a little on beaches
        if (heightAt(this.pos.x + Math.sin(this.yaw) * 2.5, this.pos.z + Math.cos(this.yaw) * 2.5) > -0.75 || heightAt(this.pos.x, this.pos.z) > -0.9) { this.pos.x = px; this.pos.z = pz; if (Math.abs(this.speed) > 6) { G.audio.sfx('thump', { vol: 0.4 }); G.fx.shake(0.15); } this.speed *= -0.25; }
        this._bounds();
        const sw = G.world.sea ? G.world.sea.wave : 0.3;
        const wy = G.world.waveHeight(this.pos.x, this.pos.z);
        const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw);
        const wf = G.world.waveHeight(this.pos.x + s2 * 3, this.pos.z + c2 * 3), wb = G.world.waveHeight(this.pos.x - s2 * 3, this.pos.z - c2 * 3);
        const wl = G.world.waveHeight(this.pos.x + c2 * 1.5, this.pos.z - s2 * 1.5), wr = G.world.waveHeight(this.pos.x - c2 * 1.5, this.pos.z + s2 * 1.5);
        this.pos.y = damp(this.pos.y, wy - 0.25 + Math.abs(this.speed) * 0.006, 6, dt);
        // the bow climbs as the hull gets "over the hump" onto the plane (about a third of top speed), then settles
        const pk = clamp(Math.abs(this.speed) / max, 0, 1), bow = 0.13 * Math.sin(Math.PI * Math.min(1, pk / 0.7) * 0.5) * (1 - 0.55 * clamp((pk - 0.35) / 0.65, 0, 1));
        this.pitch = damp(this.pitch, Math.atan2(wf - wb, 6) + bow, 5, dt);
        this.roll = damp(this.roll, Math.atan2(wl - wr, 3) + this.steer * clamp(this.speed / max, 0, 1) * 0.28, 5, dt);
        this._bump(8, 30, 2.6);
        if (on) {
          this.forward(_f); _o.copy(this.pos); _o.y += 1.8;
          this._aimFire({ dt, fire: input.fire, from: _o, dir: _f, cone: 0.3, range: 90, rate: 6, speed: 130, dmg: 16, color: 0x35e4ff });
          if (this.lookIdle > 1.2 && Math.abs(this.speed) > 3) this.camOff = damp(this.camOff, 0, 3, dt); else this.camOff -= input.lookX;
          this.camYaw = dampAngle(this.camYaw, this.yaw + Math.PI + this.camOff, 5, dt);
        }
        // wake and spray
        if (Math.abs(this.speed) > 5 && Math.random() < 0.7) {
          this.forward(_f);
          for (const side of [-1, 1]) G.fx.puff(_v.set(this.pos.x - _f.x * 2.6 + c2 * side * 1.1, 0.15, this.pos.z - _f.z * 2.6 - s2 * side * 1.1), _v2.set(c2 * side * 2.5 - _f.x * 2, rand(1.5, 3.5) + sw, -s2 * side * 2.5 - _f.z * 2), 0.35, 0.7, 0xffffff, 0xcfeaff, 1.6, 6, 1);
          if (Math.abs(this.speed) > 18 && Math.random() < 0.35) G.fx.burst(_v.set(this.pos.x + _f.x * 3.2, 0.3, this.pos.z + _f.z * 3.2), 0xe8f8ff, 4, 5, { size: 0.5, life: 0.45, up: 4, gravity: 12 });
        }
        break;
      }
      case 'plane': {
        this.parts.prop.rotation.z += (on || this.flying ? 34 : 0) * dt;
        const top = this.def.speed * ace;
        const gy = Math.max(heightAt(this.pos.x, this.pos.z), 0);
        if (on) {
          // thrust against drag, and height traded for speed: a climb costs g·sin(pitch), a dive pays it back
          const gp = gravityAt(this.pos.x);
          this.speed = clamp(this.speed + (4.6 * (1 - 0.62 * Math.pow(this.speed / top, 2)) - (this.flying ? gp * Math.sin(this.pitch) * 0.55 : 0)) * dt, 0, top * 1.18);
          if (!this.flying) {
            // take-off roll: steer on the ground, lift off by itself
            this.yaw -= mx * 0.9 * dt * clamp(this.speed / 12, 0, 1);
            this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
            G.world.collide(this.pos, 2.4, this.pos.y);
            this.pos.y = Math.max(heightAt(this.pos.x, this.pos.z), 0) + 0.02;
            this.pitch = damp(this.pitch, this.speed > 20 ? 0.16 : 0, 3, dt); this.roll = damp(this.roll, 0, 5, dt);
            if (this.speed > 24) { this.flying = true; this.pitch = 0.2; G.audio.sfx('whoosh'); G.bolt.say('We are flying!', 2.5); }
          } else {
            this.roll = damp(this.roll, -mx * 1.08, 3.2, dt);                                           // up to 62° of bank: a 2.1 g turn
            this.yaw += ((gp * Math.tan(this.roll)) / Math.max(this.speed, 18)) * (G.save.diff === 'easy' ? 1.5 : 1) * dt;      // a balanced turn: ω = g·tan(bank) ÷ v
            let wantPitch = my * 0.6;
            if (this.speed < 22) wantPitch = Math.min(wantPitch, -0.12);                                  // too slow to hold the nose up: it drops and the speed comes back
            const alt = this.pos.y - gy;
            // look ahead so hills are climbed automatically
            const ahead = Math.max(heightAt(this.pos.x + Math.sin(this.yaw) * 45, this.pos.z + Math.cos(this.yaw) * 45), 0);
            if (this.pos.y - ahead < 16) wantPitch = Math.max(wantPitch, 0.5);
            if (alt < 8) wantPitch = Math.max(wantPitch, 0.2 + (8 - alt) * 0.05);
            if (this.pos.y > 215) wantPitch = Math.min(wantPitch, -0.15);
            this.pitch = damp(this.pitch, wantPitch, 2.6, dt);
            const d = Math.hypot(this.pos.x, this.pos.z);
            if (d > WORLD.BOUND - 130) this.yaw = dampAngle(this.yaw, Math.atan2(-this.pos.x, -this.pos.z), 1.2, dt);
            this.forward(_f);
            this.pos.addScaledVector(_f, this.speed * dt);
            if (this.pos.y < gy + 2) { this.pos.y = gy + 2; this.pitch = Math.max(this.pitch, 0.15); }
          }
          this.forward(_f); _o.copy(this.pos); _o.y += 1.4;
          this._aimFire({ dt, fire: input.fire, from: _o, dir: _f, cone: 0.24, range: 170, rate: 10, speed: 170, dmg: 12, color: 0xffe14a });
          this.bombCool -= dt;
          if (this.flying && input.take('jump') && this.bombCool <= 0) {
            this.bombCool = 0.8;
            // the bomb leaves with most of the aircraft's own velocity, pushed down at 5 m/s, then falls freely
            _d.copy(_f).multiplyScalar(this.speed * 0.72); _d.y -= 5; const bs = _d.length(); _d.normalize();
            G.combat.fire({ origin: _v.copy(this.pos).setY(this.pos.y - 0.5), dir: _d, speed: bs, dmg: 150 * this.dmgMul, color: 0xff8a3c, owner: 'veh', shell: true, gravity: gp, splash: 10, range: 400, size: 2.4 });
            G.audio.sfx('drop');
          }
          if (this.lookIdle > 1) this.camOff = damp(this.camOff, 0, 3, dt); else this.camOff -= input.lookX;
          this.camYaw = dampAngle(this.camYaw, this.yaw + Math.PI + this.camOff, 5, dt);
        } else if (!this.flying) { this.speed = damp(this.speed, 0, 2, dt); this.pitch = damp(this.pitch, 0, 4, dt); this.roll = damp(this.roll, 0, 4, dt); }
        break;
      }
    }
    this._sync();

    // left far behind? fly itself home (autopilot)
    if (!on && this.type !== 'boat') {
      const far = dist2(this.pos.x, this.pos.z, G.targetPos.x, G.targetPos.z) > 230;
      const offHome = dist2(this.pos.x, this.pos.z, this.home.x, this.home.z) > 4 || this.flying;
      this.awayT = offHome && (far || (this.type === 'plane' && this.flying)) ? this.awayT + dt : 0;
      if (this.awayT > (this.type === 'plane' ? 0.1 : 25)) this.beamTo(null);
    }
    const locked = !this.sys.unlocked(this.type);
    this.lock.visible = locked;
    if (locked) { this.lock.position.set(this.pos.x, this.pos.y + 5 + Math.sin(G.time * 2) * 0.2, this.pos.z); this.lock.rotation.y = G.time * 1.5; this.lock.scale.setScalar(1.6); }
  }

  _bounds(limit) {
    if (this.G.world.clampBounds(this.pos, limit)) { if (this.type !== 'heli') this.speed *= 0.5; this.G.nudge('edge'); }
    if (this.G.world.shieldUp) {
      const cd = Math.hypot(this.pos.x - POI.crater[0], this.pos.y, this.pos.z - POI.crater[1]);
      if (cd < 99 + this.radius) { const k = (99 + this.radius) / Math.max(cd, 1); this.pos.x = POI.crater[0] + (this.pos.x - POI.crater[0]) * k; this.pos.z = POI.crater[1] + (this.pos.z - POI.crater[1]) * k; this.speed *= 0.5; this.G.world.shieldMat.uniforms.uHit.value = 0.6; this.G.nudge('shield'); }
    }
  }

  /** teleport with a sparkle. pos null → home pad */
  beamTo(p) {
    const G = this.G;
    G.fx.burst(_v.copy(this.pos).setY(this.pos.y + 1.5), 0x6fe8ff, 26, 8, { size: 1, life: 0.6 });
    if (!p) this.reset();
    else { this.reset(); this.pos.set(p.x, this.type === 'boat' ? 0 : heightAt(p.x, p.z) + 0.3, p.z); this.yaw = p.yaw ?? this.yaw; this.camYaw = this.yaw + Math.PI; this._sync(); }
    G.fx.burst(_v.copy(this.pos).setY(this.pos.y + 1.5), 0x6fe8ff, 26, 8, { size: 1, life: 0.6 });
    G.fx.ring(_v.copy(this.pos).setY(this.pos.y + 0.3), 0x6fe8ff, 0.5, 5, 0.5);
  }

  applyCamera(cam, dt, shake) {
    const [dist, up] = this.cam;
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    _f.set(-Math.sin(this.camYaw) * cp, sp, -Math.cos(this.camYaw) * cp);
    const extra = this.type === 'plane' ? this.speed * 0.06 : this.type === 'buggy' ? Math.abs(this.speed) * 0.05 : 0;
    _v.copy(this.pos); _v.y += up;
    _o.copy(_v).addScaledVector(_f, -(dist + extra));
    const floor = Math.max(heightAt(_o.x, _o.z), waterLevel(_o.x)) + 1.2;
    if (_o.y < floor) _o.y = floor;
    if (!this.camInit) { cam.position.copy(_o); this.camInit = true; }
    cam.position.x = damp(cam.position.x, _o.x, 14, dt); cam.position.y = damp(cam.position.y, _o.y, 10, dt); cam.position.z = damp(cam.position.z, _o.z, 14, dt);
    _v.addScaledVector(_f, 14);
    _v.x += shake.x * 0.25; _v.y += shake.y * 0.25;
    cam.lookAt(_v);
  }
}

// ─────────────────────────────────────────────────────────────
export class Vehicles {
  constructor(G) {
    this.G = G; this.current = null; this.last = null;
    this.list = ['buggy', 'tank', 'heli', 'plane', 'boat'].map((t) => new Vehicle(this, t));
    this.by = {}; for (const v of this.list) this.by[v.type] = v;
  }
  unlocked(type) { return this.G.save.nests.length >= VEHICLES[type].need; }

  /** vehicle close enough to board (or null) */
  near(pos) {
    let best = null, bd = 1e9;
    for (const v of this.list) { const d = Math.hypot(v.pos.x - pos.x, v.pos.z - pos.z) - v.radius; if (d < (v.type === 'boat' ? 13 : 3.6) && Math.abs(v.pos.y - pos.y) < 6 && d < bd) { bd = d; best = v; } }
    return best;
  }
  enter(v) {
    const G = this.G;
    this.current = v; this.last = v; v.camInit = false; v.camYaw = v.yaw + Math.PI; v.camOff = 0; v.camPitch = v.cam[2];
    if (v.type === 'tank' || v.type === 'heli') v.camYaw = G.player.yaw;
    G.fx.ring(_v.copy(v.pos).setY(v.pos.y + 0.3), 0xffffff, 1, 5, 0.4);
    G.audio.sfx('enter');
    G.bus.emit('ride', v.type);
  }
  exit() {
    const v = this.current, G = this.G, p = G.player;
    if (!v) return;
    this.current = null;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    const air = v.flying && v.pos.y - Math.max(heightAt(v.pos.x, v.pos.z), 0) > 3;
    let dock = null;
    if (v.type === 'boat') for (const id in DOCKS) { const d = DOCKS[id]; if (Math.hypot(v.pos.x - d.tip[0], v.pos.z - d.tip[1]) < 34) dock = d; }
    if (dock) { p.pos.set(dock.tip[0] - dock.ca * 7, 0, dock.tip[1] - dock.sa * 7); p.pos.y = heightAt(p.pos.x, p.pos.z); p.vel.set(0, 0, 0); v.speed = 0; }
    else if (air) { p.pos.copy(v.pos); p.pos.y -= 0.5; p.vel.set(v.vel.x * 0.4, 2, v.vel.z * 0.4); p.onGround = false; p.jumps = 1; p.glide = true; }
    else {
      // step out on the left side, or wherever is free
      for (const side of [1, -1, 0]) { const ox = side ? c * (v.radius + 1.3) * side : -s * (v.radius + 1.6), oz = side ? -s * (v.radius + 1.3) * side : -c * (v.radius + 1.6); p.pos.set(v.pos.x + ox, 0, v.pos.z + oz); if (!G.world.blocked(p.pos.x, v.pos.y + 1, p.pos.z) && heightAt(p.pos.x, p.pos.z) > -1) break; }
      p.pos.y = Math.max(heightAt(p.pos.x, p.pos.z), v.pos.y - 1); p.vel.set(0, 0, 0);
    }
    p.yaw = dock ? Math.atan2(dock.ca, dock.sa) : v.type === 'tank' || v.type === 'heli' ? v.camYaw : v.yaw + Math.PI; p.pitch = 0;
    if (v.type === 'buggy' || v.type === 'tank') v.speed *= 0.2;
    G.audio.sfx('exit');
    G.audio.engine(null);
  }
  /** bring the last vehicle to the hero (Vehicle Beamer module) */
  call() {
    const G = this.G, p = G.player, v = this.last || this.by.buggy;
    if (this.current || !this.unlocked(v.type) || v.type === 'boat') return false;
    p.forward(_f); _f.y = 0; _f.normalize();
    let x = p.pos.x + _f.x * 7, z = p.pos.z + _f.z * 7;
    if (heightAt(x, z) < 0.2) { x = p.pos.x; z = p.pos.z; }
    v.beamTo({ x, z, yaw: Math.atan2(_f.x, _f.z) });
    G.audio.sfx('beam');
    return true;
  }
  update(dt, input) {
    const boat = this.by.boat, pp = this.G.player.pos;
    if (!this.current && this.unlocked('boat')) {
      for (const id in DOCKS) {
        const d = DOCKS[id];
        if (Math.hypot(pp.x - d.tip[0], pp.z - d.tip[1]) < 26 && Math.hypot(boat.pos.x - d.boat[0], boat.pos.z - d.boat[1]) > 40) { boat.beamTo({ x: d.boat[0], z: d.boat[1], yaw: Math.atan2(d.ca, d.sa) }); this.G.audio.sfx('beam', { vol: 0.5 }); }
      }
    }
    for (const v of this.list) v.update(dt, input);
    const v = this.current;
    if (v) this.G.audio.engine(v.type, clamp(Math.abs(v.speed) / v.def.speed, 0, 1), v.type === 'heli' ? v.rotorV : 1);
  }
}
