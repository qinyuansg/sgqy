'use strict';
/**
 * First-person presentation for the local player: camera feel (bob, shake, kick, FOV)
 * and the animated weapon viewmodel with arms and muzzle flash.
 */
var M = require('./math');
var m4 = M.m4;
var Assets = require('./assets');
var Models = require('./models');

var BASE_FOV = 60 * M.DEG;

/** hip offset [x,y,z], ads height (sight line above the grip), two-handed */
var VM = {
  pulsar: { hip: [0.17, -0.185, -0.34], ads: 0.160, two: true },
  hornet: { hip: [0.17, -0.18, -0.36], ads: 0.139, two: true },
  breaker: { hip: [0.17, -0.185, -0.33], ads: 0.139, two: true },
  tricore: { hip: [0.17, -0.185, -0.33], ads: 0.161, two: true },
  farsight: { hip: [0.17, -0.19, -0.3], ads: 0.146, two: true },
  comet: { hip: [0.2, -0.22, -0.3], ads: 0.206, two: true },
  sidekick: { hip: [0.16, -0.16, -0.42], ads: 0.119, two: false },
  zip: { hip: [0.16, -0.16, -0.42], ads: 0.125, two: false },
  verdict: { hip: [0.16, -0.165, -0.42], ads: 0.133, two: false },
  shiv: { hip: [0.2, -0.2, -0.42], melee: true },
  arcblade: { hip: [0.24, -0.26, -0.44], melee: true },
  quake: { hip: [0.26, -0.3, -0.42], melee: true }
};

function View(match) {
  this.m = match;
  this.shake = 0;
  this.fovKick = 0;
  this.kick = 0;        // visual pitch kick (radians)
  this.rec = 0;         // viewmodel recoil 0..1+
  this.flash = 0;
  this.flashCol = [1, 0.9, 0.6];
  this.swayX = 0; this.swayY = 0;
  this.lastYaw = 0; this.lastPitch = 0;
  this.sprint = 0;
  this.fov = BASE_FOV;
  this.vmProj = m4.create();
  this._cw = m4.create();
  this._m = m4.create();
  this._a = m4.create();
  this._p = [0, 0, 0];
  this.roll = 0;
  this.t = 0;
  this.swingT = 0; this.swingDur = 1;
  this.lowT = 0;
}

View.prototype.reset = function (p) {
  this.shake = 0; this.kick = 0; this.rec = 0; this.flash = 0; this.swayX = 0; this.swayY = 0; this.fovKick = 0;
  this.lastYaw = p.yaw; this.lastPitch = p.pitch; this.swingT = 0;
};

View.prototype.fire = function (def) {
  this.flash = 0.055;
  this.flashCol = M.hex(def.tracer || 0xffe0a0);
  this.rec = Math.min(1.5, this.rec + 0.35 + def.recoil * 0.3);
  this.kick = Math.min(0.09, this.kick + def.recoil * 0.011);
  if (def.recoil > 2) this.shake = Math.max(this.shake, 0.22);
};

View.prototype.swing = function (def) { this.swingT = def.rate; this.swingDur = def.rate; };

View.prototype.update = function (dt, p) {
  this.t += dt;
  this.shake = Math.max(0, this.shake - dt * 2.6);
  this.kick = M.damp(this.kick, 0, 9, dt);
  this.rec = M.damp(this.rec, 0, 13, dt);
  this.fovKick = M.damp(this.fovKick, 0, 5, dt);
  if (this.flash > 0) this.flash -= dt;
  if (this.swingT > 0) this.swingT -= dt;
  var dyaw = M.angleDiff(this.lastYaw, p.yaw), dp = p.pitch - this.lastPitch;
  this.lastYaw = p.yaw; this.lastPitch = p.pitch;
  var inv = dt > 0 ? 1 / dt : 0;
  this.swayX = M.damp(this.swayX, M.clamp(dyaw * inv * 0.02, -0.07, 0.07), 10, dt);
  this.swayY = M.damp(this.swayY, M.clamp(dp * inv * 0.02, -0.06, 0.06), 10, dt);
  var sprinting = p.speed > 7.2 && p.onGround && !p.input.fire && p.ads < 0.1 && !p.sliding && p.fireT <= 0;
  this.sprint = M.damp(this.sprint, sprinting ? 1 : 0, 9, dt);
  // strafe roll: project velocity on the right vector
  var side = p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw);
  var targetRoll = -side * 0.0045 + (p.sliding ? 0.07 : 0);
  this.roll = M.damp(this.roll, targetRoll, 8, dt);
};

/** Position the gameplay camera at the player's eyes. */
View.prototype.applyCamera = function (cam, p) {
  var def = p.cur().def;
  var sp = Math.min(1, p.speed / 8) * (p.onGround && !p.sliding ? 1 : 0);
  var bobY = Math.abs(Math.sin(p.walkPhase)) * 0.045 * sp * (1 - p.ads * 0.7);
  var bobX = Math.cos(p.walkPhase) * 0.02 * sp * (1 - p.ads * 0.7);
  var sh = this.shake, t = this.t;
  var sx = (Math.sin(t * 61) + Math.sin(t * 37.7)) * 0.5 * sh, sy = (Math.sin(t * 53.3 + 1) + Math.sin(t * 29.1)) * 0.5 * sh;
  var rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  cam.pos[0] = p.x + rx * bobX;
  cam.pos[1] = p.y + p.eye - p.stepUp - p.landDip - bobY + sy * 0.05;
  cam.pos[2] = p.z + rz * bobX;
  cam.yaw = p.yaw + sx * 0.02;
  cam.pitch = M.clamp(p.pitch + this.kick + sy * 0.018, -1.5, 1.5);
  cam.roll = this.roll + sx * 0.02;
  var zoom = M.lerp(1, def.zoom || 1, p.ads);
  var fov = 2 * Math.atan(Math.tan(BASE_FOV / 2) / zoom);
  fov += (this.sprint * 4 + this.fovKick + (p.sliding ? 5 : 0)) * M.DEG * (1 - p.ads);
  this.fov = M.damp(this.fov, fov, 18, 0.016);
  cam.fovY = this.fov;
  cam.near = 0.08; cam.far = 400;
};

/** Queue the weapon + arms. Call after cam.update(). */
View.prototype.drawViewmodel = function (r, cam, p, fx) {
  var s = p.cur(), def = s.def, cfg = VM[s.id];
  if (!cfg) return;
  var hideForScope = def.scope && p.ads > 0.8;
  m4.perspective(this.vmProj, 56 * M.DEG, cam.aspect, 0.02, 6);
  // camera -> world
  var cw = this._cw, R = cam.right, U = cam.up, F = cam.fwd;
  cw[0] = R[0]; cw[1] = R[1]; cw[2] = R[2]; cw[3] = 0;
  cw[4] = U[0]; cw[5] = U[1]; cw[6] = U[2]; cw[7] = 0;
  cw[8] = -F[0]; cw[9] = -F[1]; cw[10] = -F[2]; cw[11] = 0;
  cw[12] = cam.pos[0]; cw[13] = cam.pos[1]; cw[14] = cam.pos[2]; cw[15] = 1;

  var sp = Math.min(1, p.speed / 8) * (p.onGround && !p.sliding ? 1 : 0);
  var ads = cfg.melee ? 0 : p.ads;
  var bobX = Math.cos(p.walkPhase) * 0.011 * sp * (1 - ads * 0.85);
  var bobY = -Math.abs(Math.sin(p.walkPhase)) * 0.013 * sp * (1 - ads * 0.85);
  var idle = Math.sin(this.t * 1.7) * 0.003;
  var x = M.lerp(cfg.hip[0], 0, ads) + bobX - this.swayX * 0.25;
  var y = M.lerp(cfg.hip[1], -(cfg.ads || 0.12), ads) + bobY + idle + this.swayY * 0.22 - p.landDip * 0.25;
  var z = M.lerp(cfg.hip[2], cfg.hip[2] + 0.06, ads) + this.rec * 0.05;
  var rotX = this.rec * 0.07 * (1 - ads * 0.5) + this.swayY * 0.5;
  var rotY = this.swayX * 0.6;
  var rotZ = this.swayX * 0.5;

  // sprint pose
  var spr = this.sprint;
  if (!cfg.melee) { rotY += 0.42 * spr; x -= 0.05 * spr; y -= 0.03 * spr; rotX -= 0.12 * spr; }
  else { y -= 0.02 * spr; rotX += 0.15 * spr; }
  if (p.sliding) rotZ += 0.22;

  // reload dip
  if (p.reloading && def.reload) {
    var rt = 1 - p.reloadT / def.reload, k = Math.sin(Math.PI * M.clamp01(rt));
    y -= 0.15 * k; rotX -= 0.55 * k; rotZ += 0.5 * k;
  }
  // raise after swap
  if (p.swapT > 0) { var sw = M.clamp01(p.swapT / 0.3); y -= 0.26 * sw * sw; rotX -= 0.8 * sw; }

  var m = this._m, a = this._a;
  m4.translate(m, cw, x, y, z);
  if (cfg.melee) {
    // blades are held upright and slash across the screen
    var st = this.swingT > 0 ? 1 - this.swingT / this.swingDur : -1;
    var ay = -0.25, ax = 0.95, az = s.id === 'quake' ? 0.15 : 1.0, tx = 0, ty = 0, tz = 0;   // blades show their flat side
    if (st >= 0) {
      var heavy = s.id === 'quake';
      var wind = heavy ? 0.26 : 0.14;
      if (st < wind) { var u = M.easeOut(st / wind); ay += 0.5 * u; ax += (heavy ? 0.7 : 0.25) * u; tx = 0.05 * u; ty = (heavy ? 0.12 : 0.04) * u; }
      else {
        var v = M.easeOut(Math.min(1, (st - wind) / 0.22)), back = M.smooth(M.clamp01((st - wind - 0.3) / (1 - wind - 0.3)));
        var sweep = v * (1 - back);
        if (heavy) { ax += 0.7 - 2.0 * sweep - 0.7 * back; ty = 0.12 * (1 - v) - 0.1 * sweep; tz = -0.12 * sweep; }
        else { ay += 0.5 - 1.9 * sweep - 0.5 * back; ax += 0.25 - 0.75 * sweep - 0.25 * back; tx = 0.05 - 0.3 * sweep - 0.05 * back; tz = -0.1 * sweep; az -= 0.5 * sweep; }
      }
    }
    m4.translate(m, m, tx, ty, tz);
    m4.rotateY(m, m, ay + rotY);
    m4.rotateX(m, m, ax + rotX);
    m4.rotateZ(m, m, az + rotZ);
  } else {
    m4.rotateY(m, m, rotY);
    m4.rotateX(m, m, rotX);
    m4.rotateZ(m, m, rotZ);
  }
  if (!hideForScope) {
    r.draw(s.mesh, m, 2, null, 0.55);
    // right forearm from the grip toward the bottom-right corner
    if (cfg.melee) {
      // the hand follows the grip, but the forearm always comes in from the bottom-right corner
      var gp = this._p, ci;
      m4.transformPoint(gp, m, 0, 0, 0.05);
      for (ci = 0; ci < 12; ci++) a[ci] = cw[ci];
      a[12] = gp[0]; a[13] = gp[1]; a[14] = gp[2]; a[15] = 1;
      m4.rotateX(a, a, -0.75);
      m4.rotateY(a, a, 0.42);
      m4.scale(a, a, 0.85, 0.85, 0.85);
    } else {
      m4.translate(a, m, 0.012, -0.075, 0.03);
      m4.rotateX(a, a, -0.42);
      m4.rotateY(a, a, 0.22);
    }
    r.draw(Assets.fpArm, a, 2, null, 0.4);
  }
  // muzzle flash
  if (this.flash > 0 && !cfg.melee) {
    var mz = Models.WEAPON_PARTS[s.id].muzzle, pp = this._p;
    m4.transformPoint(pp, m, mz[0], mz[1], mz[2] - 0.04);
    var f = this.flash / 0.055, c = this.flashCol;
    if (!hideForScope) {
      fx.spriteVm(pp[0], pp[1], pp[2], 0.11 + 0.08 * f, c, 0.9 * f);
      fx.spriteVm(pp[0], pp[1], pp[2], 0.05 + 0.03 * f, [1, 1, 1], f);
    }
  }
};

View.BASE_FOV = BASE_FOV;
module.exports = View;
