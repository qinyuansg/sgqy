'use strict';
/**
 * A paper soldier: folded in a moment, brave, not clever. He comes straight at the courier in the sand-coloured dress of the
 * paper he was cut from, lifts his blade where everybody can see it, and strikes. Every fourth or so carries a small crossbow
 * and stays back. He drives his Actor through the same input as a player and the bots do (see bot.js, whose interface this has).
 *
 * Fairness: a blow is announced for almost half a second, a dart for a whole one, and never more than two of the host strike at
 * the same time (match.trek.turns).
 */
var M = require('./math');
var B = require('./ballistics');
var Audio = require('./audio');

var _at = [0, 0, 0], _aim = [0, 0, 0];
var RISE = 0.75, WIND = 0.42, DRAW = 0.85;

function Soldier(actor, match) {
  this.a = actor; this.m = match;
  this.path = []; this.pi = 0;
  actor.bot = this;
  this.skill = 0.2; this.spreadMul = 1.6; this.slack = 0;
  this.archer = false;
  this.reset();
}

Soldier.prototype.reset = function () {
  this.target = null; this.body = null; this.visible = false; this.seeT = 0;
  this.mx = this.my = this.mz = 0; this.memT = 9; this.holdT = 0; this.utilT = 9;
  this.path.length = 0; this.pi = 0; this.pathT = 0; this.senseT = Math.random() * 0.2;
  this.state = 'come'; this.t = 0; this.rest = M.rand(0.2, 0.8); this.side = Math.random() < 0.5 ? -1 : 1;
  this.stuckT = 0; this.sx = this.a.x; this.sz = this.a.z; this.turn = false;
};
Soldier.prototype.onHurt = function () {};
Soldier.prototype._remember = function (o) { this.mx = o.x; this.my = o.y; this.mz = o.z; this.memT = 0; };

/** Leaves his place in the line of those who may strike. */
Soldier.prototype.drop = function () { if (this.turn) { this.turn = false; this.m.trek.turns--; } };

Soldier.prototype._go = function (x, y, z) {
  var nav = this.m.nav, a = this.a;
  nav.path(nav.nearest(a.x, a.y, a.z), nav.nearest(x, y, z), this.path, null);
  this.pi = 0;
};

Soldier.prototype._sense = function () {
  var a = this.a, p = this.m.player, e = p.echo, o = p, d;
  if (e && e.live && M.len(e.x - a.x, 0, e.z - a.z) < M.len(p.x - a.x, 0, p.z - a.z)) o = e;       // he falls for a paper double
  this.target = p.alive ? p : null; this.body = o;
  d = M.len(o.x - a.x, 0, o.z - a.z);
  this.visible = false;
  if (!p.alive || p.veilT > 0 && d > 2.5 || d > this.m.sight + 2) return;
  o.spot(false, _at);
  this.visible = this.m.world.clear(a.x, a.eyeY(), a.z, _at[0], _at[1], _at[2]);
  if (this.visible) this._remember(o); else if (this.memT > 1.2) this._remember(o);
};

Soldier.prototype.update = function (dt) {
  var a = this.a, m = this.m, inp = a.input, o, dx, dz, d, yaw, k;
  inp.fire = inp.ads = inp.crouch = false; inp.mx = inp.mz = 0;
  if (!a.alive || m.phase !== 'live') { this.drop(); return; }
  if (a.spawnT < RISE) return;                                                  // he is still being folded
  this.memT += dt; this.t += dt; this.rest -= dt; this.pathT -= dt;
  if ((this.senseT -= dt) <= 0) { this.senseT = 0.16 + Math.random() * 0.06; this._sense(); }
  o = this.body;
  if (!o || !this.target) return;
  if (this.visible) this.seeT += dt; else this.seeT = 0;
  if (a.slot !== (this.archer ? 1 : 2) && a.meleeT <= 0) inp.slot = this.archer ? 1 : 2;
  dx = (this.visible ? o.x : this.mx) - a.x; dz = (this.visible ? o.z : this.mz) - a.z; d = Math.sqrt(dx * dx + dz * dz) || 1;
  yaw = M.yawTo(dx, dz);
  if (this.archer) yaw = this._bow(dt, o, d, yaw); else this._blade(dt, o, d);
  this._walk(dt);
  if (this.state === 'come' && a.speed > 1 && !(this.visible && d < 7)) yaw = M.yawTo(a.vx, a.vz);
  k = (this.state === 'come' ? 7 : 4.2) * dt * (a.stun > 0 ? 0.3 : 1);
  a.yaw = M.wrapAngle(a.yaw + M.clamp(M.angleDiff(a.yaw, yaw), -k, k));
  if (!this.archer || this.state === 'come') a.pitch = M.damp(a.pitch, M.clamp(M.pitchTo(dx, (o.y + 1.1) - a.eyeY(), dz), -0.9, 0.9), 8, dt);
};

/** Run up, wait for a turn, lift the blade, strike, step back. */
Soldier.prototype._blade = function (dt, o, d) {
  var a = this.a, m = this.m, inp = a.input, reach = a.slots[2].def.reach, x, z, k;
  if (this.state === 'wind') {
    if (a.stun > 0 || d > reach + 1.9) { this.state = 'come'; this.drop(); this.rest = 0.5; return; }
    if (d > reach * 0.72) { inp.mx = (o.x - a.x) / d; inp.mz = (o.z - a.z) / d; }                  // the last step belongs to the blow
    if (this.t > WIND) { inp.fire = true; if (a.meleeT > 0) { this.state = 'back'; this.t = 0; this.rest = M.rand(0.7, 1.5); } else if (this.t > WIND + 0.4) { this.state = 'come'; this.drop(); } }
    return;
  }
  if (this.state === 'back') {
    if (this.t > 0.35) this.drop();
    if (this.t > 0.7) this.state = 'come';
    else if (this.t > 0.3) { inp.mx = -(o.x - a.x) / d * 0.5; inp.mz = -(o.z - a.z) / d * 0.5; }
    this.path.length = this.pi = 0;
    return;
  }
  if (this.visible && d < reach + 0.7 && Math.abs(o.y - a.y) < 1.3) {
    this.path.length = this.pi = 0;
    if (this.rest <= 0 && a.stun <= 0 && a.fireT <= 0 && m.trek.turns < 2) {
      this.state = 'wind'; this.t = 0; this.turn = true; m.trek.turns++;
      if (m.fx.glint) m.fx.glint(a);
      Audio.play3d('robe', a.x, a.y + 1.4, a.z, 0.7, 1.15);
      return;
    }
    // not his turn yet: he circles
    x = (o.z - a.z) / d * this.side; z = -(o.x - a.x) / d * this.side; inp.mx = x * 0.55; inp.mz = z * 0.55;
    return;
  }
  if (this.pathT <= 0 || this.pi >= this.path.length) {
    this.pathT = M.clamp(d * 0.07, 0.3, 0.9) + Math.random() * 0.15;
    // the host does not come in single file: from further off everybody heads for his own side
    k = d > 6 ? Math.min(3, d * 0.25) * this.side : 0;
    this._go(this.mx + (this.mz - a.z) / d * k, this.my, this.mz - (this.mx - a.x) / d * k);
  }
};

/** Keep a dozen metres away, stand, draw for everybody to see, loose one dart. */
Soldier.prototype._bow = function (dt, o, d, yaw) {
  var a = this.a, inp = a.input, def = a.slots[1].def, e;
  if (this.state === 'wind') {
    inp.ads = true;
    if (!this.visible || a.stun > 0) { this.state = 'come'; this.rest = 0.6; return yaw; }
    o.spot(false, _at);
    // he aims where one was a moment ago: whoever keeps moving is missed
    if (this.t < DRAW * 0.72) { this.ax = _at[0]; this.ay = _at[1]; this.az = _at[2]; this.lx = o.vx * 0.35; this.lz = o.vz * 0.35; }
    B.aim(def, a.x, a.eyeY(), a.z, this.ax, this.ay, this.az, this.lx, 0, this.lz, _aim);
    a.pitch = M.damp(a.pitch, _aim[1], 12, dt);
    if (this.t > DRAW) { inp.fire = true; this.state = 'come'; this.rest = M.rand(1.3, 2.4); this.side = -this.side; this.pathT = 0; }
    return _aim[0];
  }
  if (this.visible && d > 5 && d < 24 && this.rest <= 0 && a.cur().def === def && a.swapT <= 0) {
    this.state = 'wind'; this.t = 0; this.path.length = this.pi = 0;
    if (this.m.fx.glint) this.m.fx.glint(a);
    return yaw;
  }
  if (a.cur().ammo <= 2 && !a.reloading) inp.reload = true;
  if (this.pathT <= 0 || (this.pi >= this.path.length && this.rest > 0.5)) {
    this.pathT = 1.4;
    if (!this.visible || d > 15) this._go(this.mx, this.my, this.mz);
    else {
      e = d < 7 ? -4.5 : 0.5;                                                     // too near: back off; otherwise to the side
      this._go(a.x + (o.x - a.x) / d * e + (o.z - a.z) / d * this.side * 4, a.y, a.z + (o.z - a.z) / d * e - (o.x - a.x) / d * this.side * 4);
    }
  }
  if (this.visible && d < 13 && d > 7 && this.rest < 0.4) this.path.length = this.pi = 0;
  return yaw;
};

Soldier.prototype._walk = function (dt) {
  var a = this.a, nav = this.m.nav, inp = a.input, i, n, dx, dz, d;
  if (this.pi < this.path.length) {
    if (a.onGround) for (i = Math.min(this.path.length - 1, this.pi + 4); i > this.pi; i -= 2) if (nav.lineWalk(a.x, a.y, a.z, this.path[i])) { this.pi = i; break; }
    n = this.path[this.pi]; dx = nav.px[n] - a.x; dz = nav.pz[n] - a.z; d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.35 && ++this.pi < this.path.length) { n = this.path[this.pi]; dx = nav.px[n] - a.x; dz = nav.pz[n] - a.z; d = Math.sqrt(dx * dx + dz * dz); }
    if (d > 0.01 && this.pi < this.path.length) { inp.mx = dx / d; inp.mz = dz / d; }
  }
  if ((this.stuckT += dt) > 0.7) {
    if (Math.abs(a.x - this.sx) + Math.abs(a.z - this.sz) < 0.25 && (inp.mx || inp.mz) && !a.mantle) { inp.jump = true; this.path.length = this.pi = 0; this.pathT = 0; this.side = -this.side; }
    this.stuckT = 0; this.sx = a.x; this.sz = a.z;
  }
};

module.exports = Soldier;
