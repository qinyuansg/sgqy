'use strict';
/**
 * AI controller. Drives an Actor through the same input struct the player uses,
 * so bots obey identical movement, recoil, spread and cooldown rules.
 * skill 0..1 scales reaction time, aim error, turn speed and tactics.
 */
var M = require('./math');

var _path = [], _reach = [];

function Bot(actor, match, skill) {
  this.a = actor;
  this.m = match;
  actor.bot = this;
  this.setSkill(skill);
  this.reset();
}

Bot.prototype.setSkill = function (s) {
  s = M.clamp01(s);
  this.skill = s;
  this.reaction = M.lerp(0.75, 0.17, s);
  this.aimErr = M.lerp(0.095, 0.014, s);
  this.turnRate = M.lerp(2.4, 7.5, s);
  this.aimDamp = M.lerp(4.5, 13, s);
  this.spreadMul = M.lerp(1.9, 1.0, s);
  this.headBias = s > 0.55 ? (s - 0.55) * 1.3 : 0;
  this.jumpiness = M.lerp(0.02, 0.3, s);
  this.utilRate = M.lerp(0.15, 1, s);
  this.memory = M.lerp(2.5, 5, s);
};

Bot.prototype.reset = function () {
  this.target = null;
  this.visible = false;
  this.seeT = 0;
  this.lastSeen = null;
  this.lastSeenT = 99;
  this.thinkT = Math.random() * 0.2;
  this.path = [];
  this.pi = 0;
  this.repathT = 0;
  this.moveT = 0;
  this.errX = 0; this.errY = 0; this.errT = 0;
  this.burstT = 0; this.pauseT = 0;
  this.stuckT = 0; this.sx = this.a.x; this.sz = this.a.z;
  this.noSmoothT = 0;
  this.aimHead = false;
  this.wantSlot = 0;
  this.calmT = 0;
  this.liveT = 0;
  this.utilT = 1 + Math.random() * 3;
  this.shardId = 0; this.shardWant = false; this.shardT = 0;
};

Bot.prototype.onHurt = function (attacker) {
  if (attacker && attacker !== this.a && attacker.alive) {
    this.lastSeen = [attacker.x, attacker.y, attacker.z];
    this.lastSeenT = 0;
    if (!this.target || !this.visible) this.target = attacker;
  }
};

Bot.prototype._canSee = function (o) {
  var a = this.a, w = this.m.world, ey = a.eyeY();
  return w.clear(a.x, ey, a.z, o.x, o.y + o.h - 0.2, o.z) || w.clear(a.x, ey, a.z, o.x, o.y + o.h * 0.5, o.z);
};

Bot.prototype._pickTarget = function () {
  var a = this.a, acts = this.m.actors, best = null, bs = 1e9, seen = false;
  for (var i = 0; i < acts.length; i++) {
    var o = acts[i];
    if (!o.alive || o.team === a.team) continue;
    var dx = o.x - a.x, dz = o.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
    var vis = this._canSee(o);
    var score = d - (vis ? 30 : 0) - (o === this.target ? 4 : 0);
    if (score < bs) { bs = score; best = o; seen = vis; }
  }
  this.target = best;
  this.visible = seen;
};

Bot.prototype._setPath = function (toNode) {
  var nav = this.m.nav, a = this.a;
  var from = nav.nearest(a.x, a.y, a.z);
  nav.path(from, toNode, _path);
  this.path = _path.slice();
  this.pi = 0;
};

Bot.prototype.update = function (dt) {
  var a = this.a, m = this.m, inp = a.input, nav = m.nav;
  inp.fire = false; inp.ads = false; inp.crouch = false; inp.mx = 0; inp.mz = 0;
  if (!a.alive) return;
  if (m.phase !== 'live') {
    // face the arena centre while waiting
    return;
  }
  this.liveT += dt;
  this.thinkT -= dt;
  if (this.thinkT <= 0) {
    this.thinkT = 0.12 + Math.random() * 0.08;
    this._pickTarget();
  }
  var t = this.target;
  if (t && !t.alive) { t = null; this.target = null; this.visible = false; }
  var def = a.cur().def;
  var dist = 0, dx = 0, dy = 0, dz = 0;
  if (t) {
    dx = t.x - a.x; dz = t.z - a.z; dy = (t.y + t.h * 0.6) - a.eyeY();
    dist = Math.sqrt(dx * dx + dz * dz);
  }
  if (t && this.visible) {
    this.seeT += dt;
    this.lastSeen = [t.x, t.y, t.z];
    this.lastSeenT = 0;
    this.calmT = 0;
  } else {
    this.seeT = 0;
    this.lastSeenT += dt;
    this.calmT += dt;
    // sound cue: gunfire reveals a position; and never let a round stall for long
    if (t && ((t.lastShotT !== undefined && m.time - t.lastShotT < 0.3 && dist < 34) || this.lastSeenT > this.memory)) {
      this.lastSeen = [t.x, t.y, t.z];
      if (this.lastSeenT > this.memory) this.lastSeenT = this.memory * 0.5;
    }
  }

  /* ---------------- weapon choice ---------------- */
  var prim = a.slots[0], sec = a.slots[1];
  var want = 0;
  if (t && this.visible) {
    if (dist < 2.8 && this.skill > 0.15) want = 2;
    else if (a.slot === 2 && dist < 4.5) want = 2;
    else if (prim.ammo <= 0 && sec.ammo > 0 && dist < 26 && this.skill > 0.25) want = 1;
    else if (prim.def.kind === 'launcher' && dist < 5.5 && sec.ammo > 0) want = 1;
    else if (a.slot === 1 && a.reloading === false && sec.ammo > 0 && prim.ammo <= 0) want = 1;
  } else if (a.slot === 1 && sec.ammo <= 0) want = 0;
  if (want !== a.slot && a.meleeT <= 0 && a.burstLeft <= 0) inp.slot = want;
  if (!this.visible && this.calmT > 1.2 && !a.reloading && a.slot < 2 && a.cur().ammo < a.cur().def.mag * 0.6) inp.reload = true;

  /* ---------------- aim ---------------- */
  var wantYaw = a.yaw, wantPitch = 0, aligned = false;
  if (t && this.visible) {
    this.errT -= dt;
    if (this.errT <= 0) {
      this.errT = 0.22 + Math.random() * 0.3;
      var tv = Math.sqrt(t.vx * t.vx + t.vz * t.vz);
      var e = this.aimErr * (1 + tv * 0.09) * (this.seeT < 0.5 ? 1.7 : 1) * (a.stun > 0 ? 3 : 1);
      this.errX = (Math.random() + Math.random() - 1) * e;
      this.errY = (Math.random() + Math.random() - 1) * e * 0.7;
      this.aimHead = Math.random() < this.headBias;
    }
    var ty = t.y + (this.aimHead ? t.h - 0.2 : t.h * 0.62);
    var lead = def.kind === 'launcher' ? dist / def.projSpeed : 0;
    var ax = t.x + t.vx * lead - a.x, az = t.z + t.vz * lead - a.z, ay = ty - a.eyeY();
    if (def.kind === 'launcher') ay = (t.y + 0.15) - a.eyeY() + 0.5 * def.projGravity * lead * lead; // aim at feet
    wantYaw = M.yawTo(ax, az) + this.errX;
    wantPitch = M.pitchTo(ax, ay, az) + this.errY;
    var trueYaw = M.yawTo(dx, dz), truePitch = M.pitchTo(dx, dy, dz);
    var off = Math.abs(M.angleDiff(a.yaw, trueYaw)) + Math.abs(a.pitch - truePitch) * 0.7;
    var cone = Math.max(0.05, Math.atan(0.5 / Math.max(1, dist)) * 2.2);
    if (def.kind === 'melee') cone = 0.6;
    aligned = off < cone;
  } else if (this.lastSeen && this.lastSeenT < 3.5) {
    wantYaw = M.yawTo(this.lastSeen[0] - a.x, this.lastSeen[2] - a.z);
    wantPitch = M.pitchTo(this.lastSeen[0] - a.x, this.lastSeen[1] + 1.1 - a.eyeY(), this.lastSeen[2] - a.z);
  } else if (a.speed > 1) {
    wantYaw = M.yawTo(a.vx, a.vz);
  }
  var dyaw = M.angleDiff(a.yaw, wantYaw);
  var stepMax = this.turnRate * dt * (a.stun > 0 ? 0.4 : 1);
  var turn = dyaw * (1 - Math.exp(-this.aimDamp * dt));
  a.yaw = M.wrapAngle(a.yaw + M.clamp(turn, -stepMax, stepMax));
  var dp = (wantPitch - a.pitch) * (1 - Math.exp(-this.aimDamp * dt));
  a.pitch = M.clamp(a.pitch + M.clamp(dp, -stepMax, stepMax), -1.3, 1.3);

  /* ---------------- fire ---------------- */
  if (t && this.visible && this.seeT > this.reaction && this.liveT > 0.4) {
    if (def.kind === 'melee') {
      if (dist < def.reach + 0.5 && aligned) inp.fire = true;
    } else {
      if (def.scope) inp.ads = dist > 7;
      else if (dist > 20 && this.skill > 0.3) inp.ads = true;
      if (this.pauseT > 0) this.pauseT -= dt;
      else if (aligned) {
        if (def.kind === 'auto') {
          if (this.burstT <= 0) this.burstT = 0.3 + Math.random() * 0.7 + this.skill * 0.4;
          inp.fire = true;
          this.burstT -= dt;
          if (this.burstT <= 0) this.pauseT = (0.12 + Math.random() * 0.35) * (1.2 - this.skill * 0.6);
        } else {
          inp.fire = true;
          if (def.kind !== 'burst') this.pauseT = Math.random() * 0.12 * (1.4 - this.skill);
        }
        if (def.kind === 'launcher' && dist < 4.5) inp.fire = false;
      }
    }
  }

  /* ---------------- utility ---------------- */
  this.utilT -= dt;
  var ud = a.util.def;
  if (a.util.cd <= 0 && this.utilT <= 0 && a.stun <= 0 && t) {
    this.utilT = 0.5;
    var chance = this.utilRate;
    if (ud.kind === 'heal') {
      if (a.hp < 85 && (!this.visible || a.hp < 45) && Math.random() < chance) inp.util = true;
    } else if (ud.kind === 'dash') {
      if (this.visible && ((a.slot === 2 && dist > 4 && dist < 12) || (a.hp < 60 && Math.random() < 0.3 * chance) || Math.random() < 0.08 * chance)) inp.util = true;
    } else if (ud.kind === 'throw') {
      var known = this.lastSeen && this.lastSeenT < 3;
      if (known && dist > 7 && dist < 24 && Math.random() < 0.3 * chance) {
        var lx = this.lastSeen[0] - a.x, lz = this.lastSeen[2] - a.z, ld = Math.sqrt(lx * lx + lz * lz);
        var arg = 16 * ld / (17 * 17);
        if (arg < 0.98) {
          a.yaw = M.yawTo(lx, lz);
          a.pitch = 0.5 * Math.asin(arg) - 0.14 + 0.05;
          inp.util = true;
        }
      }
    }
  }

  /* ---------------- movement ---------------- */
  this.repathT -= dt;
  this.moveT -= dt;
  if (this.noSmoothT > 0) this.noSmoothT -= dt;
  var cur = nav.nearest(a.x, a.y, a.z);
  // the star shard: decide once per drop whether to go for it, then break off to grab it when it is safe enough
  var sh = m.shard, chase = false, sdx = 0, sdz = 0, sd = 0;
  if (sh && sh.state !== 'taken') {
    if (sh.id !== this.shardId) { this.shardId = sh.id; this.shardT = 0; this.shardWant = Math.random() < 0.35 + this.skill * 0.55; }
    // a shard that has been lying there for a while is not worth dying for: give up on it
    if (this.shardWant && sh.state === 'idle') { this.shardT += dt; if (this.shardT > 7) this.shardWant = false; }
    if (this.shardWant) {
      sdx = sh.x - a.x; sdz = sh.z - a.z; sd = Math.sqrt(sdx * sdx + sdz * sdz);
      chase = !(t && this.visible) || (sd < 9 && a.hp > 45);
    }
  }
  if (chase) {
    if (this.repathT <= 0 || this.pi >= this.path.length) {
      this.repathT = 0.5 + Math.random() * 0.3;
      var sg = nav.nearest(sh.x, sh.y, sh.z);
      if (sg >= 0 && sg !== cur) this._setPath(sg);
    }
    var sn = nav.nearest(sh.x, sh.y, sh.z);
    if (sd < 2.6 && sd > 0.2 && Math.abs(a.y - sh.y) < 1 && sn >= 0 && nav.lineWalk(a.x, a.y, a.z, sn)) { this.path.length = 0; this.pi = 0; inp.mx = sdx / sd; inp.mz = sdz / sd; }
  } else if (t && this.visible && def.kind !== 'melee') {
    // combat footwork: hop between nearby spots that keep the preferred range
    if (this.moveT <= 0 || this.pi >= this.path.length) {
      this.moveT = 0.55 + Math.random() * 0.9;
      var pref = def.range ? Math.min(22, Math.max(5, def.range[0] * 0.75)) : 10;
      if (def.kind === 'sniper') pref = 22;
      if (def.kind === 'shotgun') pref = 5;
      var hide = a.hp < 50 && (a.util.def.kind === 'heal' && a.util.cd <= 0 || this.skill > 0.5 && a.reloading);
      nav.reach(cur, 6, _reach);
      var bestN = -1, bestS = -1e9;
      var ux = dist > 0.01 ? dx / dist : 0, uz = dist > 0.01 ? dz / dist : 1;
      for (var k = 0; k < 9; k++) {
        var n = _reach[Math.floor(Math.random() * _reach.length)];
        if (n === undefined || n === cur) continue;
        var nx = nav.px[n], ny = nav.py[n], nz = nav.pz[n];
        var ndx = t.x - nx, ndz = t.z - nz, nd = Math.sqrt(ndx * ndx + ndz * ndz);
        var los = m.world.clear(nx, ny + 1.5, nz, t.x, t.y + t.h * 0.6, t.z);
        var mvx = nx - a.x, mvz = nz - a.z, ml = Math.sqrt(mvx * mvx + mvz * mvz) || 1;
        var lateral = Math.abs(mvx * uz - mvz * ux) / ml;
        var sc = -Math.abs(nd - pref) * 0.9 + (los ? (hide ? -3 : 2.5) : (hide ? 3 : -2)) + lateral * 1.6 + Math.random() * 1.5 + (ny > a.y + 0.5 ? 0.6 : 0);
        if (sc > bestS) { bestS = sc; bestN = n; }
      }
      if (bestN >= 0) this._setPath(bestN);
    }
    if (a.onGround && Math.random() < this.jumpiness * dt * 2 && dist < 18) inp.jump = true;
    // a second hop in mid-air throws off the other side's aim
    else if (!a.onGround && a.airJumps > 0 && a.vy < 1 && a.airT > 0.25 && Math.random() < this.jumpiness * dt * 5) inp.jump = true;
  } else if (t) {
    if (this.repathT <= 0 || this.pi >= this.path.length) {
      this.repathT = 0.5 + Math.random() * 0.3;
      var goal;
      if (this.visible || (this.lastSeen && this.lastSeenT < this.memory)) {
        var ls = this.visible ? [t.x, t.y, t.z] : this.lastSeen;
        goal = nav.nearest(ls[0], ls[1], ls[2]);
      } else goal = nav.nearest(t.x, t.y, t.z);
      if (goal >= 0 && goal !== cur) this._setPath(goal);
    }
  }

  // follow the path
  if (this.pi < this.path.length) {
    var node = this.path[this.pi];
    // skip ahead when the way is clear
    if (this.noSmoothT <= 0 && a.onGround) {
      for (var ahead = Math.min(this.path.length - 1, this.pi + 3); ahead > this.pi; ahead--) {
        var cand = this.path[ahead];
        if (Math.abs(nav.py[cand] - a.y) < 0.6 && nav.lineWalk(a.x, a.y, a.z, cand)) { this.pi = ahead; node = cand; break; }
      }
    }
    var tx = nav.px[node] - a.x, tz = nav.pz[node] - a.z, td = Math.sqrt(tx * tx + tz * tz);
    var hy = nav.py[node] - a.y;
    if (td < 0.42 && (Math.abs(hy) < 0.9 || !a.onGround)) {
      this.pi++;
    } else {
      inp.mx = tx / (td || 1); inp.mz = tz / (td || 1);
      // jump when the next node needs it, and hop again if the first one is falling short
      if (a.onGround && hy > 0.6 && hy < 1.3 && td < 1.5) inp.jump = true;
      else if (!a.onGround && a.airJumps > 0 && a.vy < -1 && hy > 0.4 && td < 2.5) inp.jump = true;
    }
    if (td < 0.42 && this.pi < this.path.length) {
      var nn = this.path[this.pi];
      inp.mx = nav.px[nn] - a.x; inp.mz = nav.pz[nn] - a.z;
      var l2 = Math.sqrt(inp.mx * inp.mx + inp.mz * inp.mz) || 1;
      inp.mx /= l2; inp.mz /= l2;
    }
  }
  if (inp.fire && def.kind !== 'melee') { inp.mx *= 0.85; inp.mz *= 0.85; }

  // stuck recovery
  this.stuckT += dt;
  if (this.stuckT > 0.9) {
    var mvd = Math.abs(a.x - this.sx) + Math.abs(a.z - this.sz);
    if (mvd < 0.35 && (inp.mx !== 0 || inp.mz !== 0)) {
      inp.jump = true;
      this.noSmoothT = 2;
      this.repathT = 0; this.moveT = 0;
      this.path.length = 0; this.pi = 0;
    }
    this.stuckT = 0; this.sx = a.x; this.sz = a.z;
  }
};

module.exports = Bot;
