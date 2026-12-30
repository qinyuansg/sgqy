'use strict';
/**
 * AI controller. Drives an Actor through the same input struct the player uses, so bots obey identical movement,
 * recoil, spread and cooldown rules. It knows only what a person in its place could know: what is in front of its
 * eyes, what it can hear, what it remembers. skill 0..1 scales reaction, aim, turning speed, caution and tricks.
 *
 * Plans: hunt (from post to post along cover, watch, close in on where the enemy was), fight (keep moving at a good
 * range and shoot), hide (behind cover: reload, drink, catch breath, then pop up, peek or go round).
 * The longer a round lasts, the bolder everybody gets.
 */
var M = require('./math');
var B = require('./ballistics');

var _reach = [], _aim = [0, 0, 0], _at = [0, 0, 0];

function Bot(actor, match, skill) {
  this.a = actor;
  this.m = match;
  this.path = []; this.pi = 0;
  actor.bot = this;
  var self = this;
  this._bias = function (n) { return self._cost(n); };
  this.setSkill(skill);
  this.reset();
}

/** 0 .. 1; below 0 a rival for beginners: his aim is wider still, and he thinks twice before the next shot. */
Bot.prototype.setSkill = function (s) {
  this.slack = M.clamp01(-s);
  s = M.clamp01(s);
  this.skill = s;
  this.reaction = M.lerp(1, 0.17, s);
  this.ready = M.lerp(1.5, 0.9, s);             // no shot sooner after "Begin": everybody needs a moment, and nobody is hit before he can move
  this.aimErr = M.lerp(0.062, 0.0095, s) * (1 + 2 * this.slack);
  this.turnRate = M.lerp(2.4, 7.5, s);
  this.aimDamp = M.lerp(7, 13, s);
  this.follow = M.lerp(7, 10, s);               // how quickly a change of the target's course is noticed (1/s)
  this.track = M.lerp(0.8, 0.97, s);            // smooth pursuit: share of the target's angular speed that the eye keeps up with
  this.spreadMul = M.lerp(1.9, 1.0, s);
  this.headBias = s > 0.55 ? (s - 0.55) * 1.3 : 0;
  this.jumpiness = M.lerp(0.02, 0.25, s);
  this.utilRate = M.lerp(0.15, 1, s);
  this.memory = M.lerp(2.5, 5, s);
  this.caution = M.lerp(0.85, 0.72, s);
  this.ears = M.lerp(0.55, 1, s);
};

Bot.prototype.reset = function () {
  this.target = null;                           // the enemy it thinks about
  this.body = null;                             // what it looks at: that enemy or his paper double
  this.visible = false;
  this.seeT = 0;                                // seconds in sight without a break
  this.mx = 0; this.my = 0; this.mz = 0; this.memT = 99; this.memBy = null;         // last known place of an enemy and its age
  this.thinkT = Math.random() * 0.2; this.liveT = 0;
  this.plan = 'hunt'; this.nerve = this.caution;
  this.exposeT = M.rand(1, 2.2);                // how much longer it dares to stay in the open
  this.hideT = 0; this.coverLow = false; this.pops = 0;             // behind cover: time left, crouching, times it popped up here
  this.standT = 0;                              // looks over its low cover
  this.holdT = 0;                               // waits and watches
  this.path.length = 0; this.pi = 0; this.repathT = 0; this.moveT = 0; this.noSmoothT = 0;
  this.goalN = -1; this.post = -1; this.lastPost = -1; this.slow = false;
  this.vx = 0; this.vz = 0;                     // perceived velocity of the target
  this.errX = 0; this.errY = 0; this.errT = 0; this.aimHead = false;
  this.burstT = 0; this.pauseT = 0;
  this.stuckT = 0; this.sx = this.a.x; this.sz = this.a.z; this.slideT = 0;
  this.campT = 0; this.cx = this.sx; this.cz = this.sz;
  this.utilT = 1 + Math.random() * 3; this.tossT = 0; this.tossYaw = 0; this.tossPitch = 0;
  this.craneId = 0; this.craneWant = false; this.craneT = 0;
  this.echoId = -1; this.doubt = 0;
  this.pref = 11;                               // distance that suits the weapon in hand
  this.side = Math.random() < 0.5 ? -1 : 1;     // which way round it prefers to go this round
  this.look = 0; this.lookT = 0; this.sway = Math.random() * 6;
  this.front = this.a.z > 0 ? -1 : 1;           // the others start on the other side
  this.shotAt = 0;                              // seconds the target has been shooting in plain sight
};

/* ---------------------------------------------------------------- senses */

Bot.prototype.onHurt = function (by) {
  if (!by || by === this.a || !by.alive) return;
  if (!this.visible) this._remember(by, 1.2);
};

/** Note where somebody is; err = uncertainty in metres. */
Bot.prototype._remember = function (o, err) {
  this.mx = o.x + M.rand(-err, err); this.my = o.y; this.mz = o.z + M.rand(-err, err);
  this.memT = 0; this.memBy = o.owner || o;
  if (!this.target || !this.visible) this.target = this.memBy;
};

/** Is a body in the field of view and not hidden? The feet do not count. */
Bot.prototype._sees = function (o, d) {
  var a = this.a, w = this.m.world, ey = a.eyeY();
  if (d > this.m.sight || (o.veilT > 0 && d > 2.5)) return false;             // a sandstorm, a veil of sand
  if (d > 2 && Math.abs(M.angleDiff(a.yaw, M.yawTo(o.x - a.x, o.z - a.z))) > (o === this.body ? 1.35 : 1.05)) return false;
  o.spot(true, _at);
  if (w.clear(a.x, ey, a.z, _at[0], _at[1], _at[2])) return true;
  o.spot(false, _at);
  return w.clear(a.x, ey, a.z, _at[0], _at[1], _at[2]);
};

/** Look around, listen, pick somebody to deal with. Runs about seven times a second. */
Bot.prototype._sense = function (dt) {
  var a = this.a, acts = this.m.actors, best = null, body = null, bs = 1e9, i, o, e, d, s;
  for (i = 0; i < acts.length; i++) {
    o = acts[i];
    if (o.team === a.team) continue;
    e = o.echo;
    if (e && !(this.echoId === e.id && this.doubt < 0)) {
      // a paper double looks real until it has been watched for a while
      d = Math.sqrt((e.x - a.x) * (e.x - a.x) + (e.z - a.z) * (e.z - a.z));
      if (this._sees(e, d)) {
        if (this.echoId !== e.id) { this.echoId = e.id; this.doubt = M.lerp(2.6, 0.5, this.skill) * M.rand(0.6, 1.3) - (e.live ? 0 : 0.4); }
        this.doubt -= dt;
        if (this.doubt > 0 && d - 26 < bs) { bs = d - 26; best = o; body = e; }
      }
    }
    if (!o.alive) continue;
    d = Math.sqrt((o.x - a.x) * (o.x - a.x) + (o.z - a.z) * (o.z - a.z));
    if (this._sees(o, d)) { s = d - 30 - (o === this.target ? 4 : 0); if (s < bs) { bs = s; best = o; body = o; } }
    else if (o.noise * this.ears > d && (this.memT > 0.6 || this.memBy === o)) this._remember(o, 0.4 + d * 0.1);
  }
  var was = this.visible;
  this.visible = !!best;
  if (best) {
    if (body !== this.body) { this.seeT = 0; this.errT = 0; this.vx = body.vx * 0.3; this.vz = body.vz * 0.3; }
    this.target = best; this.body = body;
  } else {
    if (was) {
      // lost: keep an eye on the corner for a moment before going after them
      this.seeT = 0;
      if (this.plan !== 'hide' && Math.random() < this.nerve) this.holdT = M.rand(0.5, 2.1);
    }
    if (this.target && !this.target.alive) this.target = this.memBy && this.memBy.alive ? this.memBy : null;
    if (!this.target) for (i = 0; i < acts.length; i++) if (acts[i].alive && acts[i].team !== a.team) { this.target = acts[i]; break; }
    if (this.memBy && !this.memBy.alive) { this.memT = 99; this.memBy = null; }
  }
};

/* ----------------------------------------------------------------- plans */

/** Extra cost of a node on the way: keep out of open places, prefer one side, do not run into the enemy's arms. */
Bot.prototype._cost = function (n) {
  var nav = this.m.nav, c = nav.expo[n] * this.nerve * 1.4 + (nav.px[n] * this.side > -2 ? 0 : 0.4);
  if (this.memT < 6) {
    var dx = nav.px[n] - this.mx, dz = nav.pz[n] - this.mz, d = dx * dx + dz * dz;
    if (d < 25) c += 0.5;
  }
  return c;
};

Bot.prototype._go = function (node, straight) {
  var nav = this.m.nav, a = this.a;
  this.goalN = node;
  nav.path(nav.nearest(a.x, a.y, a.z), node, this.path, straight ? null : this._bias);
  this.pi = 0;
};

/** A place near by where the enemy at (mx, my, mz) cannot see us; low cover counts for somebody who crouches. */
Bot.prototype._cover = function (again) {
  var nav = this.m.nav, w = this.m.world, a = this.a, ex = this.mx, ey = this.my + 1.6, ez = this.mz, best = -1, bs = 1e9, low = false, i, n, k;
  var cur = nav.nearest(a.x, a.y, a.z);
  nav.reach(cur, 9, _reach);
  for (i = 0; i < 18 && _reach.length; i++) {
    // near places are tried first
    k = i < 3 ? i : Math.floor(Math.pow(Math.random(), 1.6) * _reach.length);
    n = _reach[Math.min(k, _reach.length - 1)];
    var x = nav.px[n], y = nav.py[n], z = nav.pz[n], dx = x - a.x, dz = z - a.z, dn = Math.sqrt(dx * dx + dz * dz), de = Math.sqrt((x - ex) * (x - ex) + (z - ez) * (z - ez));
    if (de < 3.5 || nav.wet[n] > 0.1 || (again && dn < 2.5) || w.clear(ex, ey, ez, x, y + 1.05, z)) continue;
    var standing = w.clear(ex, ey, ez, x, y + 1.6, z), s = dn + (standing ? -0.6 : 0) + Math.abs(de - this.pref) * 0.25 + Math.random();
    if (s < bs) { bs = s; best = n; low = standing; }
  }
  this.coverLow = low;
  return best;
};

/** The nearest place from which the last known position can be seen. */
Bot.prototype._peek = function () {
  var nav = this.m.nav, w = this.m.world, a = this.a, best = -1, bs = 1e9, i, n, s;
  nav.reach(nav.nearest(a.x, a.y, a.z), 4, _reach);
  for (i = 1; i < _reach.length; i += 1 + (Math.random() < 0.5 ? 1 : 0)) {
    n = _reach[i];
    s = M.len(nav.px[n] - a.x, 0, nav.pz[n] - a.z) + Math.random() * 1.5 - nav.low[n] * 0.8 + Math.abs(M.len(nav.px[n] - this.mx, 0, nav.pz[n] - this.mz) - this.pref) * 0.2;
    if (s < bs && w.clear(nav.px[n], nav.py[n] + 1.55, nav.pz[n], this.mx, this.my + 1.5, this.mz)) { bs = s; best = n; }
  }
  return best;
};

/** Where to wait and watch next: a post six to eight metres on, first on the chosen side, later nearer to the enemy. */
Bot.prototype._nextPost = function () {
  var nav = this.m.nav, P = nav.posts, a = this.a, t = this.target, best = -1, bs = 1e9, i, n, s, W = this.m.world.perches;
  // intuition: after a while without contact it feels where the others are, so that a round never stalls
  var hint = t ? M.clamp((this.liveT - 8) * 0.09, 0, 1.5) : 0;
  for (i = 0; i < P.length; i++) {
    n = P[i];
    if (n === this.post || n === this.lastPost) continue;
    s = Math.abs(M.len(nav.px[n] - a.x, 0, nav.pz[n] - a.z) - 7) * 0.4 + Math.random() * 5 - nav.px[n] * this.side * (this.liveT < 8 ? 0.3 : 0.1);
    if (hint) s += M.len(nav.px[n] - t.x, 0, nav.pz[n] - t.z) * hint;
    if (s < bs) { bs = s; best = n; }
  }
  if (best < 0) { i = Math.floor(Math.random() * W.length); best = nav.nearest(W[i][0], W[i][1], W[i][2]); }         // the survey is not ready
  this.lastPost = this.post; this.post = best;
  return best;
};

/** Hunt, fight or hide? */
Bot.prototype._decide = function () {
  var a = this.a, near = this.visible ? M.len(this.body.x - a.x, 0, this.body.z - a.z) : 99, i;
  var engaged = this.visible && this.seeT > this.reaction * 0.5;
  this.nerve = this.caution * (1 - M.smooth((this.liveT - 24) / 26));
  if (this.plan === 'hide') {
    if (a.drinkT > 0) return;
    if (engaged && (this.pi >= this.path.length || near < 4) && !(a.reloading && a.reloadT > 0.4 && near > 4)) this._show(true);         // somebody has come round the corner
    else if ((this.pi >= this.path.length && this.hideT <= 0) || (this.target && this.target.stun > 0.8 && !a.reloading)) this._show(false);
    return;
  }
  // reasons to break the line of sight; against somebody who staggers there are none
  if (this.memT < 2.5 && near > 4 && !(this.target && this.target.stun > 0.4)) {
    var heal = a.util.def.kind === 'heal' && a.util.cd <= 0 && a.hp < 80, why = 0;
    if (a.reloading && a.reloadT > 0.6) why = 1;
    else if (heal) why = 0.8;
    else if (this.exposeT <= 0) why = 0.9;
    else if (a.lastHurtT < 0.3) why = a.hp < 70 ? 0.5 : 0.2;
    if (this.target && this.target.hp < 40) why *= 0.4;                              // finish it
    if (why && Math.random() < why * this.nerve) {
      i = this._cover(this.pops > 2);
      if (i >= 0) {
        if (this.pops > 2) this.pops = 0;
        this.plan = 'hide'; this.standT = 0; this.holdT = 0; this._go(i, true);
        this.hideT = M.rand(0.5, 2) + (a.reloading ? a.reloadT * 0.7 : 0) + (heal ? 1.3 : 0);
        return;
      }
    }
    if (this.exposeT <= 0) this.exposeT = M.rand(0.5, 1.2);
  }
  this.plan = engaged ? 'fight' : 'hunt';
};

/** Leave cover: from behind low cover stand up, otherwise step out just far enough, or go round. */
Bot.prototype._show = function (seen) {
  this.plan = seen ? 'fight' : 'hunt';
  this.exposeT = M.rand(0.8, 1.9);
  this.repathT = 0; this.moveT = 0; this.holdT = 0;
  if (seen) return;
  var fresh = this.memT < 9, n;
  this.pops++;
  if (this.coverLow && this.pops < 4 && fresh) { this.standT = M.rand(0.9, 1.7); this.exposeT = this.standT; return; }
  if (fresh && Math.random() < 0.65 && (n = this._peek()) >= 0) { this._go(n, true); this.repathT = 1.5; this.slow = false; return; }
  this.side = -this.side;                                                              // come back from the other side
};

/* ---------------------------------------------------------------- update */

Bot.prototype.update = function (dt) {
  var a = this.a, inp = a.input;
  inp.fire = false; inp.ads = false; inp.crouch = false; inp.mx = 0; inp.mz = 0;
  if (!a.alive || this.m.phase !== 'live') return;
  this.liveT += dt; this.memT += dt;
  this.thinkT -= dt;
  if (this.thinkT <= 0) {
    var k = 0.11 + Math.random() * 0.07;
    this._sense(k - this.thinkT);
    this._decide();
    this.thinkT = k;
  }
  var t = this.visible ? this.body : null;
  if (t) {
    this.seeT += dt; this.exposeT -= dt;
    if (this.seeT > this.reaction * 0.4) { this.mx = t.x; this.my = t.y; this.mz = t.z; this.memT = 0; this.memBy = this.target; }
    this.vx = M.damp(this.vx, t.vx, this.follow, dt); this.vz = M.damp(this.vz, t.vz, this.follow, dt);
  }
  if (this.plan === 'hide' && this.pi >= this.path.length) this.hideT -= dt;
  this._choose(t);
  this._aim(dt, t);
  this._trigger(dt, t);
  this._tricks(dt, t);
  this._move(dt, t);
  this._unstick(dt);
};

/** Distance to an enemy at which a weapon is at its best. */
function suits(def) {
  return def.kind === 'melee' ? 2 : def.kind === 'sniper' ? 17 : def.kind === 'shotgun' ? 4.5 : M.clamp(def.range[0] * 0.7, 5, 14);
}

/** Weapon choice and reloading. */
Bot.prototype._choose = function (t) {
  var a = this.a, inp = a.input, prim = a.slots[0], sec = a.slots[1], want = a.slot, d = t ? M.len(t.x - a.x, 0, t.z - a.z) : 99;
  if (t) {
    if (d < (prim.def.kind === 'shotgun' ? 1.5 : 2.1) && this.skill > 0.15) want = 2;
    else if (a.slot === 2 && d < 3.4) want = 2;
    else if (d < 4 && this.skill > 0.4 && prim.ammo <= 0 && t.hp <= a.slots[2].def.dmg) want = 2;          // empty, and one stroke will do
    else if (prim.def.kind === 'launcher' && d < 5 && sec.ammo > 0) want = 1;
    else if (prim.def.kind === 'shotgun' && d > (a.slot === 1 ? 8 : 10.5) && sec.ammo > 0 && this.skill > 0.2) want = 1;
    else if (prim.ammo <= 0 && sec.ammo > 0 && d < 24 && this.skill > 0.25) want = 1;
    else if (a.slot === 1 && prim.ammo <= 0 && sec.ammo > 0) want = 1;
    else want = 0;
  } else if (a.slot !== 0 && this.memT > 0.8) want = 0;
  if (want !== a.slot && a.meleeT <= 0 && a.burstLeft <= 0 && a.tossT <= 0) inp.slot = want;
  this.pref = suits(prim.ammo > 0 || prim.def.kind !== 'launcher' ? prim.def : sec.def);
  var s = a.cur();
  if (s.def.mag && !a.reloading && (this.plan === 'hide' ? s.ammo < s.def.mag * 0.7 : !t && this.memT > 1.4 && s.ammo < s.def.mag * 0.6)) inp.reload = true;
};

/** Turn the head like a person: a limited turning speed, an error that wanders, a lead that lags behind reality. */
Bot.prototype._aim = function (dt, t) {
  var a = this.a, def = a.cur().def, yaw = a.yaw, pitch = 0, c = this.m.crane, S = this.m.shots;
  this.aligned = false;
  var turn = 0;                                                                                                  // angular speed of the target, matched while tracking
  if (this.tossT > 0 || a.tossT > 0) { yaw = this.tossYaw; pitch = 0.2; }
  else if (t) {
    var dx = t.x - a.x, dz = t.z - a.z, d = Math.sqrt(dx * dx + dz * dz), gun = def.kind !== 'melee';
    this.errT -= dt;
    if (this.errT <= 0) {
      this.errT = 0.22 + Math.random() * 0.3;
      var e = this.aimErr * (1 + Math.sqrt(this.vx * this.vx + this.vz * this.vz) * 0.07) * (this.seeT < 0.5 ? 1.7 : 1) * (a.stun > 0 ? 3 : 1);
      this.errX = (Math.random() + Math.random() - 1) * e;
      this.errY = (Math.random() + Math.random() - 1) * e * 0.8;
      this.aimHead = Math.random() < this.headBias;
    }
    t.spot(this.aimHead, _at);
    if (gun) {
      if (def.kind === 'launcher' && t.onGround !== false) { _at[0] = t.x; _at[1] = t.y + 0.12; _at[2] = t.z; }                     // at the feet
      // aim into the wind as far as experience goes
      var ft = B.flight(def, d), air = def.k * def.v0 * ft * ft * 0.5 * this.skill;
      B.aim(def, a.x, a.eyeY(), a.z, _at[0] - (S.windX || 0) * air, _at[1], _at[2] - (S.windZ || 0) * air, this.vx, 0, this.vz, _aim);
      yaw = _aim[0] + this.errX; pitch = _aim[1] + this.errY - a.kick * M.lerp(0.2, 0.9, this.skill);
      this.lead = _aim[0]; this.rise = _aim[1];
    } else { yaw = M.yawTo(dx, dz); pitch = M.pitchTo(dx, _at[1] - a.eyeY(), dz); this.lead = yaw; this.rise = pitch; }
    turn = d > 1.5 ? ((this.vx * this.track - a.vx) * dz - dx * (this.vz * this.track - a.vz)) / (d * d) : 0;
    var off = Math.abs(M.angleDiff(a.yaw, this.lead)) + Math.abs(a.pitch - this.rise) * 0.7;
    this.aligned = off < (gun ? Math.max(0.04, 0.75 / Math.max(1, d)) : 0.6);
  } else if (this.craneShot(c)) {
    B.aim(def, a.x, a.eyeY(), a.z, c.x, c.y, c.z, c.vx, c.vy, c.vz, _aim);
    yaw = _aim[0] + this.errX; pitch = _aim[1] + this.errY;
    this.aligned = Math.abs(M.angleDiff(a.yaw, yaw)) + Math.abs(a.pitch - pitch) < 0.05;
    this.errT -= dt;
    if (this.errT <= 0) { this.errT = 0.3; this.errX = M.rand(-1, 1) * this.aimErr; this.errY = M.rand(-1, 1) * this.aimErr; }
  } else if (this.memT < 4 && !(this.memT > 1 && a.sprinting)) {
    yaw = M.yawTo(this.mx - a.x, this.mz - a.z); pitch = M.pitchTo(this.mx - a.x, this.my + 1.2 - a.eyeY(), this.mz - a.z);
  } else if (a.speed > 1) {
    // on the way: look ahead, now and then to a side
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = M.rand(0.5, 1.6); this.look = Math.random() < 0.4 ? M.rand(-0.9, 0.9) : 0; }
    yaw = M.yawTo(a.vx, a.vz) + this.look;
  } else if (this.target) {                                                                                      // waiting: sweep the likely directions
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = M.rand(0.6, 1.5); this.look = M.rand(-0.8, 0.8); }
    yaw = M.yawTo(-a.x * 0.3, this.front * 6 - a.z * 0.2) + this.look;
    if (this.memT < 12) yaw = M.yawTo(this.mx - a.x, this.mz - a.z) + this.look * 0.5;
  }
  var lim = this.turnRate * dt * (a.stun > 0 ? 0.4 : 1), k = 1 - Math.exp(-this.aimDamp * dt);
  a.yaw = M.wrapAngle(a.yaw + M.clamp(turn * dt + M.angleDiff(a.yaw, yaw) * k, -lim, lim));
  a.pitch = M.clamp(a.pitch + M.clamp((pitch - a.pitch) * k, -lim, lim), -1.3, 1.3);
};

/** Worth a shot at the flying crane? */
Bot.prototype.craneShot = function (c) {
  if (!c || c.state !== 'glide' || !this.craneWant || this.skill < 0.3 || this.memT < 2) return false;
  var a = this.a, k = a.cur().def.kind, d = M.len(c.x - a.x, c.y - a.y, c.z - a.z);
  return k !== 'melee' && k !== 'launcher' && d < 22 && this.m.world.clear(a.x, a.eyeY(), a.z, c.x, c.y, c.z);
};

Bot.prototype._trigger = function (dt, t) {
  var a = this.a, inp = a.input, def = a.cur().def, d;
  if (this.pauseT > 0) this.pauseT -= dt;
  if (!t) {
    if (this.aligned && this.pauseT <= 0 && this.craneShot(this.m.crane)) { inp.fire = true; if (def.kind !== 'auto') this.pauseT = 0.2; }
    return;
  }
  d = M.len(t.x - a.x, 0, t.z - a.z);
  if (def.scope) inp.ads = d > 6 && this.plan !== 'hide';
  else if (def.kind !== 'melee' && d > 16 && this.skill > 0.3 && this.plan === 'fight') inp.ads = true;
  if (this.seeT < this.reaction || this.liveT < this.ready || this.m.truce || (this.plan === 'hide' && this.pi < this.path.length && this.skill < 0.5)) return;
  if (def.kind === 'melee') {
    if (d < def.reach + (def.lunge || 0) * 0.8 + 0.1 && this.aligned && this.pauseT <= 0) { inp.fire = true; this._hesitate(def.rate); }
    // the fan: open it against somebody who keeps shooting
    this.shotAt = this.m.time - this.target.lastShotT < 0.3 ? this.shotAt + dt : 0;
    if (def.parry && d > 2.2 && this.shotAt > this.reaction && Math.random() < this.skill * 3 * dt) inp.ads = true;
    return;
  }
  if (!this.aligned || this.pauseT > 0 || d > def.range[1] || (def.kind === 'launcher' && d < 4)) return;
  inp.fire = true;
  if (def.kind === 'auto') {
    // bursts: nobody holds the trigger forever
    if (this.burstT <= 0) this.burstT = 0.3 + Math.random() * 0.7 + this.skill * 0.4;
    this.burstT -= dt;
    if (this.burstT <= 0) this.pauseT = (0.15 + Math.random() * 0.4) * (1.25 - this.skill * 0.6) + this.slack * M.rand(0.6, 1.8);
  } else {
    if (def.kind !== 'burst') this.pauseT = Math.random() * 0.16 * (1.4 - this.skill);
    this._hesitate(def.burst ? 0.5 : 60 / def.rpm);
  }
};

/** Below strength 0 he thinks for a moment after every shot or blow; t = what the weapon itself needs until the next. */
Bot.prototype._hesitate = function (t) { if (this.slack && this.a.fireT <= 0) this.pauseT = t + this.slack * M.rand(1, 3); };

/* --------------------------------------------------------------- utility */

Bot.prototype._tricks = function (dt, t) {
  var a = this.a, inp = a.input, u = a.util.def, m = this.m, d, chance = this.utilRate;
  if (this.tossT > 0) {
    this.tossT -= dt;
    inp.fire = false;
    if (Math.abs(M.angleDiff(a.yaw, this.tossYaw)) < 0.06) { a.throwPitch = this.tossPitch; inp.util = true; this.tossT = 0; }
    return;
  }
  this.utilT -= dt;
  if (a.echo && a.echo.live) {
    // trade places when it gets hot and the double stands somewhere safer
    if (a.lastHurtT < 0.3 && Math.random() < dt * 8 * chance && !m.world.clear(this.mx, this.my + 1.6, this.mz, a.echo.x, a.echo.y + 1.4, a.echo.z)) inp.util = true;
    return;
  }
  if (a.util.cd > 0 || this.utilT > 0 || a.stun > 0 || a.busy()) return;
  this.utilT = 0.4;
  if (u.kind === 'heal') {
    if (a.hp < 90 && (!t || a.hp < 40) && a.lastHurtT > 0.6 && Math.random() < chance) inp.util = true;
  } else if (u.kind === 'dash') {
    if ((t && Math.random() < 0.22 * chance) || (a.lastHurtT < 1 && Math.random() < 0.5 * chance)) inp.util = true;
  } else if (u.kind === 'throw' && this.memT < 4 && !this.m.truce) {
    d = M.len(this.mx - a.x, 0, this.mz - a.z);
    if (d < u.radius + 0.6 || Math.random() > (t ? 0.04 : 0.6) * chance) return;                      // best from cover, not in the middle of a shoot-out
    d -= 0.25;                                                       // from the hand, not from the eyes
    var h = this.my + 0.14 - a.eyeY(), low = B.lob(u, d, h, false);
    if (low === false) return;
    // flat when the way is free, else over the top of whatever is in between
    if (!this._free(u, low)) { low = B.lob(u, d, h, true); if (low === false || low > 1.25 || !this._free(u, low)) return; }
    this.tossYaw = M.yawTo(this.mx - a.x, this.mz - a.z) + M.rand(-1, 1) * this.aimErr; this.tossPitch = low; this.tossT = 0.7;
  }
};

/** Does a throw with this pitch pass over the obstacles on its way? */
Bot.prototype._free = function (def, pitch) {
  var a = this.a, dx = this.mx - a.x, dz = this.mz - a.z, d = Math.sqrt(dx * dx + dz * dz), c = Math.cos(pitch) * def.v0, s = Math.sin(pitch) * def.v0, T = d / c * 0.9;
  var x = a.x, y = a.eyeY(), z = a.z;
  for (var i = 1; i <= 5; i++) {
    var t = T * i / 5, q = c * t / d, nx = a.x + dx * q, ny = a.eyeY() + s * t - 4.905 * t * t, nz = a.z + dz * q;
    if (!this.m.world.open(x, y, z, nx, ny, nz)) return false;
    x = nx; y = ny; z = nz;
  }
  return true;
};

/* -------------------------------------------------------------- movement */

Bot.prototype._move = function (dt, t) {
  var a = this.a, m = this.m, inp = a.input, nav = m.nav, def = a.cur().def, c = m.crane, n;
  this.repathT -= dt; this.moveT -= dt;
  if (this.noSmoothT > 0) this.noSmoothT -= dt;
  if (this.standT > 0) this.standT -= dt;
  if (this.holdT > 0) this.holdT -= dt;

  // the Golden Crane: decide once whether to go for it, break off for it when it is safe enough
  var chase = false, cd = 0;
  if (c && c.state !== 'taken') {
    if (c.id !== this.craneId) { this.craneId = c.id; this.craneT = 0; this.craneWant = Math.random() < 0.35 + this.skill * 0.55; }
    if (c.state === 'perch' && this.craneWant) { this.craneT += dt; if (this.craneT > 7) this.craneWant = false; }      // not worth dying for
    if (this.craneWant && (c.state === 'perch' || (c.state === 'glide' && c.s > c.len * 0.35))) {
      var p = m.world.perches[c.perch];
      cd = M.len(p[0] - a.x, 0, p[2] - a.z);
      chase = !t || (cd < 6 && a.hp > 45);
      if (chase && this.plan === 'hide' && cd > 5) chase = false;
      if (chase && (this.repathT <= 0 || this.pi >= this.path.length)) {
        this.repathT = 0.5 + Math.random() * 0.3;
        n = nav.nearest(p[0], p[1], p[2]);
        if (cd > 1) this._go(n, cd < 6);
      }
      if (chase && cd < 1.6) { this.path.length = 0; this.pi = 0; if (cd > 0.3) { inp.mx = (p[0] - a.x) / cd; inp.mz = (p[2] - a.z) / cd; } }
    }
  }
  if (!chase) {
    if (this.plan === 'hide') {
      if (this.pi >= this.path.length && this.coverLow) inp.crouch = true;
    } else if (this.standT > 0) { this.path.length = this.pi = 0; if (t && this.moveT <= 0) this._footwork(t, def, 2); }          // looking over low cover
    else if (t && def.kind === 'melee') { if (this.repathT <= 0 || this.pi >= this.path.length) { this.repathT = 0.35; this._go(nav.nearest(t.x, t.y, t.z), true); } }
    else if (t) { if (this.plan === 'fight') this._footwork(t, def, 6); }
    else this._hunt();
  }
  this._walk(t, def);
  if (this.slideT > 0) this.slideT -= dt;
  if (this.pi < this.path.length) inp.crouch = this._slides();
};

/** Slide over a straight stretch: into cover, or to get under the aim of somebody who is hitting. */
Bot.prototype._slides = function () {
  var a = this.a, nav = this.m.nav, n = this.path[this.pi], d = M.len(nav.px[n] - a.x, 0, nav.pz[n] - a.z);
  if (a.sliding) return d > 0.6 && a.slideT < 0.8;
  if (this.slideT > 0 || a.speed < 5.7 || a.slideCd > 0 || !a.onGround || d < 1.8 || (this.plan !== 'hide' && a.lastHurtT > 0.7)) return false;
  this.slideT = 2;                                         // one decision per dash
  return Math.random() < 0.15 + this.skill * 0.5;
};

/** Combat footwork: hop between spots near by that keep a good distance, sideways rather than back and forth. */
Bot.prototype._footwork = function (t, def, far) {
  var a = this.a, nav = this.m.nav, w = this.m.world, dx = t.x - a.x, dz = t.z - a.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (this.moveT > 0 && this.pi < this.path.length) return;
  this.moveT = 0.5 + Math.random() * 0.9;
  var pref = suits(def), best = -1, bs = -1e9, cur = nav.nearest(a.x, a.y, a.z);
  nav.reach(cur, far, _reach);
  for (var i = 0; i < 8; i++) {
    var n = _reach[Math.floor(Math.random() * _reach.length)];
    if (n === undefined || n === cur) continue;
    var x = nav.px[n], y = nav.py[n], z = nav.pz[n], ex = t.x - x, ez = t.z - z, mx = x - a.x, mz = z - a.z, ml = Math.sqrt(mx * mx + mz * mz) || 1;
    var s = -Math.abs(Math.sqrt(ex * ex + ez * ez) - pref) * 0.8 + Math.abs(mx * dz - mz * dx) / ml / d * 1.8 + Math.random() * 1.5 + (y > a.y + 0.4 ? 0.7 : 0) - (nav.wet[n] > 0.1 ? 2.5 : 0);
    if (w.clear(x, y + 1.55, z, t.x, t.y + t.h * 0.7, t.z)) { s += 2.2; if (!w.clear(x, y + 1, z, t.x, t.y + 1.5, t.z)) s += 1.2 * this.skill; }      // chest-high cover in front is best
    else s -= 2;
    if (s > bs) { bs = s; best = n; }
  }
  if (best >= 0) this._go(best, true);
  if (a.onGround && d < 14 && Math.random() < this.jumpiness * 0.7) a.input.jump = true;
};

/** Nobody in sight: watch from a post, then close in on where the enemy was last noticed, or go on to the next post. */
Bot.prototype._hunt = function () {
  var nav = this.m.nav, a = this.a, cur, n, d, known = this.memT < this.memory + 1;
  if (this.holdT > 0) {
    this.path.length = this.pi = 0;
    cur = nav.nearest(a.x, a.y, a.z);
    if (nav.low[cur]) a.input.crouch = Math.sin(this.liveT * 2.2 + this.sway) < 0.2;      // up and down behind low cover
    return;
  }
  if (this.repathT > 0 && this.pi < this.path.length) return;
  d = this.goalN < 0 ? 0 : M.len(nav.px[this.goalN] - a.x, 0, nav.pz[this.goalN] - a.z);
  if (d < 1.2 && this.goalN >= 0) {                                                       // arrived: watch, for a shorter time as the round goes on
    this.goalN = -1;
    if (Math.random() < 0.35 + this.nerve * 0.6) { this.holdT = M.rand(0.7, 3) * (0.3 + this.nerve); return; }
  }
  this.repathT = 1 + Math.random() * 0.6;
  if (known && M.len(this.mx - a.x, 0, this.mz - a.z) > 2) { this._go(nav.nearest(this.mx, this.my, this.mz), false); this.goalN = -1; }
  else { n = this.goalN < 0 ? this._nextPost() : this.goalN; if (n >= 0) this._go(n, false); }
  // steps are heard: nobody runs where somebody may be near
  d = known || this.memT < 8 ? M.len(this.mx - a.x, 0, this.mz - a.z) : 12 + this.liveT * -0.3;
  this.slow = d < 10 && Math.random() < 0.3 + this.nerve * 0.65;
};

/** Follow the path: cut corners where the way is clear, push against ledges to climb them. */
Bot.prototype._walk = function (t, def) {
  var a = this.a, nav = this.m.nav, inp = a.input, n, dx, dz, d, i;
  if (this.pi >= this.path.length) return;
  if (this.noSmoothT <= 0 && a.onGround) {
    for (i = Math.min(this.path.length - 1, this.pi + 5); i > this.pi; i -= 2) if (nav.lineWalk(a.x, a.y, a.z, this.path[i])) { this.pi = i; break; }
  }
  n = this.path[this.pi];
  dx = nav.px[n] - a.x; dz = nav.pz[n] - a.z; d = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.3 && Math.abs(nav.py[n] - a.y) < 0.6) {
    if (++this.pi >= this.path.length) return;
    n = this.path[this.pi]; dx = nav.px[n] - a.x; dz = nav.pz[n] - a.z; d = Math.sqrt(dx * dx + dz * dz);
  }
  if (d < 0.01) return;
  inp.mx = dx / d; inp.mz = dz / d;
  // under fire with a steady aim nobody runs at full speed, and nobody runs round a corner
  if ((inp.fire && def.kind !== 'melee') || (this.plan === 'hunt' && this.slow && !t)) { inp.mx *= 0.8; inp.mz *= 0.8; }
};

/** Pushing somewhere without getting anywhere: try a hop and a new way. Too long in one place: move on. */
Bot.prototype._unstick = function (dt) {
  var a = this.a, inp = a.input;
  if (M.len(a.x - this.cx, 0, a.z - this.cz) > 1.5) { this.cx = a.x; this.cz = a.z; this.campT = 0; }
  this.campT += dt;
  if (this.campT > 6 && !this.visible && a.drinkT <= 0) {
    this.campT = 0; this.holdT = 0; this.standT = 0; this.coverLow = false; this.pops = 0; this.memT += 9;
    this.plan = 'hunt'; this.exposeT = M.rand(1, 2);
    this._go(this._nextPost(), false); this.repathT = 1.5; this.slow = false;
  }
  this.stuckT += dt;
  if (this.stuckT < 0.8) return;
  if (Math.abs(a.x - this.sx) + Math.abs(a.z - this.sz) < 0.3 && (inp.mx !== 0 || inp.mz !== 0) && !a.mantle) {
    inp.jump = true;
    this.noSmoothT = 2; this.repathT = 0; this.moveT = 0; this.path.length = 0; this.pi = 0;
  }
  this.stuckT = 0; this.sx = a.x; this.sz = a.z;
};

module.exports = Bot;
