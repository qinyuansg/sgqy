'use strict';
/**
 * Actor: one Striker (player or AI). Handles the kinematic character controller,
 * weapon timers, status effects and the procedural third-person animation.
 * Combat resolution (ray casts, damage) lives in combat.js and is called through `game`.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Assets = require('./assets');
var Models = require('./models');

var GRAV = 22, JUMP_V = 7.7, STEP = 0.55, RAD = 0.38, H_STAND = 1.8, H_CROUCH = 1.15;
var WALK = 6.0, SPRINT = 8.2, CROUCH_SPEED = 3.1, SLIDE_SPEED = 11.4;

var _b = m4.create(), _t = m4.create(), _l = m4.create(), _w = m4.create();
var ALLY_GLOW = 0x35d6ff, ENEMY_GLOW = 0xff5b3d;

function Actor(o) {
  this.id = o.id;
  this.name = o.name;
  this.team = o.team;
  this.isPlayer = !!o.isPlayer;
  this.rating = o.rating || 0;
  this.friendly = !!o.friendly;          // same team as the local player
  this.palette = o.palette || 'glacier';
  var pal = D.PALETTES[this.palette] || D.PALETTES.glacier;
  this.glow = this.friendly ? ALLY_GLOW : ENEMY_GLOW;
  this.glowRGB = M.hex(this.glow);
  this.parts = Assets.striker(pal.body, pal.trim, this.glow);
  this.loadout = o.loadout;              // { primary, secondary, melee, utility }
  this.finishes = o.finishes || {};
  this.slots = [];
  var ids = [o.loadout.primary, o.loadout.secondary, o.loadout.melee];
  for (var i = 0; i < 3; i++) {
    var def = D.WEAPONS[ids[i]];
    this.slots.push({ id: ids[i], def: def, ammo: def.mag || 0, mesh: Assets.weapon(ids[i], this.finishes[ids[i]] || 'stock') });
  }
  this.util = { id: o.loadout.utility, def: D.WEAPONS[o.loadout.utility], cd: 0 };
  this.input = { mx: 0, mz: 0, jump: false, crouch: false, fire: false, ads: false, reload: false, slot: -1, util: false };
  this.stats = { kills: 0, deaths: 0, damage: 0, headshots: 0, bySlot: {}, byWeapon: {}, utility: 0 };
  this.x = 0; this.y = 0; this.z = 0;
  this.reset(0, 0, 0, 0);
}

Actor.RAD = RAD;
Actor.GRAV = GRAV;

Actor.prototype.reset = function (x, y, z, yaw) {
  this.x = x; this.y = y; this.z = z;
  this.vx = 0; this.vy = 0; this.vz = 0;
  this.yaw = yaw; this.pitch = 0;
  this.h = H_STAND;
  this.eye = H_STAND - 0.18;
  this.onGround = true;
  this.airT = 0;
  this.airJumps = 1; this.jumpWas = false; this.djumpT = 0;
  this.overT = 0;
  this.crouching = false;
  this.sliding = false; this.slideT = 0; this.slideCd = 0;
  this.hp = D.MAX_HP; this.alive = true;
  this.slot = 0;
  for (var i = 0; i < 3; i++) this.slots[i].ammo = this.slots[i].def.mag || 0;
  this.util.cd = 0;
  this.fireT = 0; this.burstLeft = 0; this.bloom = 0;
  this.swapT = 0.25; this.reloadT = 0; this.reloading = false;
  this.meleeT = 0; this.meleeHit = -1; this.meleeRate = 1;
  this.ads = 0;
  this.stun = 0; this.healLeft = 0; this.healRate = 0;
  this.dashT = 0; this.dashX = 0; this.dashZ = 0;
  this.padCd = 0;
  this.stepUp = 0;
  this.landDip = 0;
  this.walkPhase = 0;
  this.stepAcc = 0;
  this.recoil = 0;
  this.hitFlash = 0;
  this.lastHurtBy = null; this.lastHurtT = 99;
  this.damagedThisRound = false;
  this.emote = 0;
  this.speed = 0;
  this.spawnT = 0;
  this.emptyClick = 0;
  var inp = this.input;
  inp.mx = 0; inp.mz = 0; inp.jump = false; inp.crouch = false; inp.fire = false; inp.ads = false; inp.reload = false; inp.slot = -1; inp.util = false;
};

Actor.prototype.cur = function () { return this.slots[this.slot]; };

Actor.prototype.eyeY = function () { return this.y + this.eye; };

/** Current hip/ADS spread half-angle in degrees. */
Actor.prototype.spread = function () {
  var def = this.slots[this.slot].def;
  if (def.kind === 'melee') return 0;
  var s = def.spread + def.moveSpread * Math.min(1, this.speed / 6) + (this.onGround ? 0 : 1.2) + this.bloom;
  s *= M.lerp(1, def.adsMul, this.ads);
  if (this.crouching && this.onGround) s *= 0.8;
  if (this.stun > 0) s += 3;
  return s;
};

/* --------------------------------------------------------------- movement */

Actor.prototype._moveAxis = function (w, axis, d) {
  if (d === 0) return;
  var nx = this.x + (axis === 0 ? d : 0), nz = this.z + (axis === 2 ? d : 0);
  var n = w.overlaps(nx - RAD, this.y + 0.03, nz - RAD, nx + RAD, this.y + this.h, nz + RAD);
  if (!n) { this.x = nx; this.z = nz; return; }
  var c = w.c, t = w.tmp, i, top = -1e9;
  if (this.onGround || this.airT < 0.12) {
    for (i = 0; i < n; i++) { var ty = c[t[i] + 4]; if (ty > top) top = ty; }
    if (top > this.y && top - this.y <= STEP && !w.hits(nx - RAD, top + 0.03, nz - RAD, nx + RAD, top + this.h, nz + RAD)) {
      this.stepUp += top - this.y;
      this.x = nx; this.z = nz; this.y = top;
      return;
    }
    n = w.overlaps(nx - RAD, this.y + 0.03, nz - RAD, nx + RAD, this.y + this.h, nz + RAD);
  }
  var lim, p;
  if (axis === 0) {
    if (d > 0) { lim = 1e9; for (i = 0; i < n; i++) if (c[t[i]] < lim) lim = c[t[i]]; p = lim - RAD - 0.001; if (p > this.x) this.x = p; }
    else { lim = -1e9; for (i = 0; i < n; i++) if (c[t[i] + 3] > lim) lim = c[t[i] + 3]; p = lim + RAD + 0.001; if (p < this.x) this.x = p; }
    this.vx = 0;
  } else {
    if (d > 0) { lim = 1e9; for (i = 0; i < n; i++) if (c[t[i] + 2] < lim) lim = c[t[i] + 2]; p = lim - RAD - 0.001; if (p > this.z) this.z = p; }
    else { lim = -1e9; for (i = 0; i < n; i++) if (c[t[i] + 5] > lim) lim = c[t[i] + 5]; p = lim + RAD + 0.001; if (p < this.z) this.z = p; }
    this.vz = 0;
  }
};

/** Push by a small horizontal offset while respecting walls (used to separate actors). */
Actor.prototype.nudge = function (w, dx, dz) {
  var vx = this.vx, vz = this.vz;
  this._moveAxis(w, 0, dx);
  this._moveAxis(w, 2, dz);
  this.vx = vx; this.vz = vz;
};

Actor.prototype.updateMove = function (dt, w, game) {
  var inp = this.input, i;
  var def = this.slots[this.slot].def;
  var wasGround = this.onGround, jumped = false;
  // match rules (mutators) and the Overdrive buff scale gravity and speed
  var gk = (game && game.gravK) || 1, sk = ((game && game.speedK) || 1) * (this.overT > 0 ? D.OVERDRIVE.speed : 1);
  if (this.overT > 0) this.overT -= dt;
  if (this.djumpT > 0) this.djumpT -= dt;
  if (this.padCd > 0) this.padCd -= dt;
  if (this.slideCd > 0) this.slideCd -= dt;
  if (this.spawnT < 10) this.spawnT += dt;

  var mx = inp.mx, mz = inp.mz;
  var ml = Math.sqrt(mx * mx + mz * mz);
  if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
  var hs = Math.sqrt(this.vx * this.vx + this.vz * this.vz);

  // crouch / slide state
  var wantCrouch = inp.crouch;
  if (this.sliding) {
    this.slideT += dt;
    if (!wantCrouch || hs < 4.2 || this.slideT > 1.15) { this.sliding = false; this.slideCd = 0.35; }
  } else if (wantCrouch && !this.crouching && this.onGround && hs > 6.6 && this.slideCd <= 0 && ml > 0.3) {
    this.sliding = true; this.slideT = 0;
    var k = Math.max(hs, SLIDE_SPEED) / (hs || 1);
    this.vx *= k; this.vz *= k;
    if (game) game.onActorEvent(this, 'slide');
  }
  var low = wantCrouch || this.sliding;
  if (!low && this.crouching) {
    // only stand up when there is head room
    if (w.hits(this.x - RAD, this.y + H_CROUCH, this.z - RAD, this.x + RAD, this.y + H_STAND, this.z + RAD)) low = true;
  }
  this.crouching = low;
  this.h = low ? H_CROUCH : H_STAND;
  this.eye = M.damp(this.eye, (low ? (this.sliding ? 0.8 : 0.95) : H_STAND - 0.18), 16, dt);

  // horizontal velocity
  var maxSp;
  if (this.dashT > 0) {
    this.dashT -= dt;
    this.vx = this.dashX * 22; this.vz = this.dashZ * 22;
    if (this.vy < -2) this.vy = -2;
  } else if (this.sliding) {
    var fr = Math.max(0, 1 - 0.9 * dt);
    this.vx *= fr; this.vz *= fr;
    // a little steering
    this.vx += mx * 6 * dt; this.vz += mz * 6 * dt;
  } else {
    var sprint = ml > 0.86 && !inp.fire && this.ads < 0.3 && !this.crouching;
    maxSp = this.crouching ? CROUCH_SPEED : (sprint ? SPRINT : WALK);
    maxSp *= (def.mob || 1) * sk;
    if (this.ads > 0.3) maxSp *= 0.62;
    if (this.stun > 0) maxSp *= 0.5;
    var tx = mx * maxSp, tz = mz * maxSp;
    var dx = tx - this.vx, dz = tz - this.vz;
    var dl = Math.sqrt(dx * dx + dz * dz);
    var acc;
    if (this.onGround) acc = (ml > 0.05 ? 62 : 48) * dt;
    else {
      acc = (ml > 0.05 ? 16 : 0) * dt;
      // keep momentum in the air: never brake below current speed just because the stick is partial
      if (hs > maxSp && ml > 0.05) { tx = mx * hs; tz = mz * hs; dx = tx - this.vx; dz = tz - this.vz; dl = Math.sqrt(dx * dx + dz * dz); }
    }
    if (dl > 0.0001) {
      var s = Math.min(1, acc / dl);
      this.vx += dx * s; this.vz += dz * s;
    }
  }

  // jump, plus one more in mid-air that can change direction
  var wantJump = inp.jump;
  if (wantJump && (this.onGround || this.airT < 0.1) && this.vy <= 0.1 && this.stun <= 0) {
    this.vy = JUMP_V;
    this.onGround = false; this.airT = 1;
    this.airJumps = 1;
    jumped = true;
    if (this.sliding) { this.sliding = false; this.slideCd = 0.3; }
    if (game) game.onActorEvent(this, 'jump');
  } else if (wantJump && !this.jumpWas && !this.onGround && this.airJumps > 0 && this.airT > 0.12 && this.stun <= 0 && this.dashT <= 0) {
    this.airJumps--;
    this.vy = JUMP_V * 0.95;
    if (ml > 0.3) {
      var keep = Math.max(hs, WALK * sk);
      this.vx = M.lerp(this.vx, mx / ml * keep, 0.75); this.vz = M.lerp(this.vz, mz / ml * keep, 0.75);
    }
    this.djumpT = 0.35;
    if (game) game.onActorEvent(this, 'djump');
  }
  this.jumpWas = wantJump;
  inp.jump = false;

  this.vy -= GRAV * gk * dt;
  if (this.vy < -40) this.vy = -40;

  // move + collide, axis by axis
  this._moveAxis(w, 0, this.vx * dt);
  this._moveAxis(w, 2, this.vz * dt);

  var ny = this.y + this.vy * dt, c = w.c, t = w.tmp, n;
  if (this.vy <= 0) {
    n = w.overlaps(this.x - RAD, ny, this.z - RAD, this.x + RAD, this.y + 0.1, this.z + RAD);
    var ground = -1e9;
    for (i = 0; i < n; i++) { var top = c[t[i] + 4]; if (top <= this.y + 0.04 && top > ground) ground = top; }
    if (ground > -1e8 && ground >= ny) {
      if (!this.onGround) {
        var fall = -this.vy;
        if (fall > 5) { this.landDip = Math.min(0.28, fall * 0.016); if (game) game.onActorEvent(this, 'land', fall); }
      }
      this.y = ground; this.vy = 0; this.onGround = true; this.airJumps = 1;
    } else { this.y = ny; this.onGround = false; }
  } else {
    n = w.overlaps(this.x - RAD, this.y + this.h, this.z - RAD, this.x + RAD, ny + this.h + 0.02, this.z + RAD);
    if (n) {
      var bottom = 1e9;
      for (i = 0; i < n; i++) if (c[t[i] + 1] < bottom) bottom = c[t[i] + 1];
      this.y = Math.min(ny, bottom - this.h - 0.02);
      this.vy = 0;
    } else this.y = ny;
    this.onGround = false;
  }
  // snap down small steps so stairs feel smooth
  if (wasGround && !this.onGround && !jumped && this.vy <= 0) {
    var g = w.groundY(this.x, this.y, this.z, RAD, 0.04);
    if (g > -999 && this.y - g <= STEP) {
      this.stepUp -= this.y - g;
      this.y = g; this.vy = 0; this.onGround = true; this.airJumps = 1;
    }
  }
  if (this.onGround) this.airT = 0; else this.airT += dt;
  // safety net: never fall out of the world
  if (this.y < -30) { this.y = 2; this.x = 0; this.z = this.team === 'a' ? 16 : -16; this.vy = 0; }

  // launch pads
  if (this.onGround && this.padCd <= 0) {
    for (i = 0; i < w.pads.length; i++) {
      var p = w.pads[i];
      var px = this.x - p.x, pz = this.z - p.z;
      if (px * px + pz * pz < 1.0 && Math.abs(this.y - p.y) < 0.4) {
        this.vx = p.vx; this.vy = p.vy; this.vz = p.vz;
        this.onGround = false; this.airT = 1; this.padCd = 0.6;
        this.airJumps = 1;
        this.sliding = false;
        p.t = 1;
        if (game) game.onActorEvent(this, 'pad');
        break;
      }
    }
  }

  this.speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
  this.stepUp = M.damp(this.stepUp, 0, 14, dt);
  if (Math.abs(this.stepUp) > 0.8) this.stepUp = this.stepUp > 0 ? 0.8 : -0.8;
  this.landDip = M.damp(this.landDip, 0, 9, dt);

  // footsteps
  if (this.onGround && !this.sliding && this.speed > 1.5) {
    this.walkPhase += this.speed * dt * 1.75;
    this.stepAcc += this.speed * dt;
    if (this.stepAcc > 2.3) { this.stepAcc = 0; if (game) game.onActorEvent(this, 'step'); }
  } else if (!this.onGround) {
    this.walkPhase += dt * 3;
  }
};

/* ---------------------------------------------------------------- weapons */

Actor.prototype.startReload = function (game) {
  var s = this.slots[this.slot];
  if (this.reloading || !s.def.mag || s.ammo >= s.def.mag || this.swapT > 0) return;
  this.reloading = true;
  this.reloadT = s.def.reload * ((game && game.reloadK) || 1);
  this.burstLeft = 0;
  if (game) game.onActorEvent(this, 'reload');
};

Actor.prototype.updateWeapons = function (dt, game) {
  var inp = this.input, s = this.slots[this.slot], def = s.def;
  if (this.fireT > 0) this.fireT -= dt;
  if (this.swapT > 0) this.swapT -= dt;
  if (this.util.cd > 0) this.util.cd -= dt;
  if (this.stun > 0) this.stun -= dt;
  if (this.hitFlash > 0) this.hitFlash -= dt;
  if (this.emptyClick > 0) this.emptyClick -= dt;
  this.lastHurtT += dt;
  this.bloom = Math.max(0, this.bloom - (def.bloomMax ? def.bloomMax * 2.6 : 3) * dt);
  this.recoil = M.damp(this.recoil, 0, 12, dt);

  // heal over time
  if (this.healLeft > 0) {
    var h = Math.min(this.healLeft, this.healRate * dt);
    this.healLeft -= h;
    this.hp = Math.min(D.MAX_HP, this.hp + h);
  }

  // weapon switch
  if (inp.slot >= 0 && inp.slot < 3 && inp.slot !== this.slot && this.meleeT <= 0) {
    this.slot = inp.slot;
    s = this.slots[this.slot]; def = s.def;
    this.swapT = def.kind === 'melee' ? 0.22 : 0.3;
    this.reloading = false; this.burstLeft = 0; this.bloom = 0;
    if (game) game.onActorEvent(this, 'swap');
  }
  inp.slot = -1;

  // reload
  if (this.reloading) {
    this.reloadT -= dt;
    if (this.reloadT <= 0) { this.reloading = false; s.ammo = def.mag; }
  }
  if (inp.reload) { this.startReload(game); inp.reload = false; }

  // aim down sights
  var canAds = inp.ads && def.kind !== 'melee' && !this.reloading && this.swapT <= 0 && !this.sliding;
  this.ads = M.damp(this.ads, canAds ? 1 : 0, def.scope ? 11 : 16, dt);
  if (Math.abs(this.ads - (canAds ? 1 : 0)) < 0.01) this.ads = canAds ? 1 : 0;

  // utility
  if (inp.util) {
    inp.util = false;
    if (this.util.cd <= 0 && this.stun <= 0) {
      this.util.cd = this.util.def.cd;
      this.stats.utility++;
      if (game) game.useUtility(this, this.util.def);
    }
  }

  // melee swing in progress
  if (this.meleeT > 0) {
    this.meleeT -= dt;
    if (this.meleeHit >= 0) {
      this.meleeHit -= dt;
      if (this.meleeHit < 0 && game) game.melee(this, def);
    }
  }

  if (this.swapT > 0 || this.stun > 1.6) return;

  if (def.kind === 'melee') {
    if (inp.fire && this.fireT <= 0) {
      this.fireT = def.rate; this.meleeT = def.rate; this.meleeRate = def.rate; this.meleeHit = def.windup;
      if (game) game.onActorEvent(this, 'swing');
    }
    return;
  }

  // burst continuation
  if (this.burstLeft > 0 && this.fireT <= 0 && !this.reloading) {
    if (s.ammo > 0) {
      this._shoot(s, def, game);
      this.burstLeft--;
      this.fireT = this.burstLeft > 0 ? 60 / def.rpm : def.burstGap;
    } else this.burstLeft = 0;
  }

  if (inp.fire && this.fireT <= 0 && !this.reloading && this.burstLeft <= 0) {
    if (s.ammo <= 0) {
      if (this.emptyClick <= 0) { this.emptyClick = 0.4; if (game) game.onActorEvent(this, 'empty'); }
      this.startReload(game);
    } else if (def.scope && this.ads < 0.85 && !this.isPlayer) {
      // AI waits for the scope
    } else if (def.kind === 'burst') {
      this.burstLeft = def.burst - 1;
      this._shoot(s, def, game);
      this.fireT = this.burstLeft > 0 ? 60 / def.rpm : def.burstGap;
    } else {
      this._shoot(s, def, game);
      this.fireT = 60 / def.rpm;
    }
  }
  // auto reload when dry
  if (s.ammo <= 0 && !this.reloading && this.fireT <= 0 && this.burstLeft <= 0) this.startReload(game);
};

Actor.prototype._shoot = function (s, def, game) {
  s.ammo--;
  if (game) game.shoot(this, def);
  this.bloom = Math.min(def.bloomMax || 0, this.bloom + (def.bloom || 0));
  this.recoil = Math.min(1.6, this.recoil + (def.recoil || 0.5) * 0.5);
};

/* -------------------------------------------------------------- hit boxes */

/**
 * Ray vs this actor. Returns distance or -1; sets Actor.hitHead.
 * Head = sphere, body = box around the collider.
 */
Actor.prototype.rayHit = function (ox, oy, oz, dx, dy, dz, maxT, fat) {
  fat = fat || 0;
  var best = -1, head = false;
  // head sphere
  var hr = 0.27 + fat, hy = this.y + this.h - 0.2;
  var lx = this.x - ox, ly = hy - oy, lz = this.z - oz;
  var tca = lx * dx + ly * dy + lz * dz;
  if (tca > 0) {
    var d2 = lx * lx + ly * ly + lz * lz - tca * tca;
    if (d2 < hr * hr) {
      var th = tca - Math.sqrt(hr * hr - d2);
      if (th > 0 && th < maxT) { best = th; head = true; }
    }
  }
  // body box
  var bw = 0.34 + fat, y0 = this.y, y1 = this.y + this.h - 0.42;
  var tmin = 0, tmax = maxT, t1, t2, tt, ok = true;
  var mins = [this.x - bw, y0, this.z - bw], maxs = [this.x + bw, y1, this.z + bw], o = [ox, oy, oz], d = [dx, dy, dz];
  for (var a = 0; a < 3 && ok; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < mins[a] || o[a] > maxs[a]) ok = false; }
    else {
      t1 = (mins[a] - o[a]) / d[a]; t2 = (maxs[a] - o[a]) / d[a];
      if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) ok = false;
    }
  }
  if (ok && (best < 0 || tmin < best)) { best = tmin; head = false; }
  Actor.hitHead = head;
  return best;
};
Actor.hitHead = false;

/* -------------------------------------------------------------- rendering */

/**
 * Queue the third-person model. opts: { shadowOnly, pose: 'idle'|'emote', time }
 */
Actor.prototype.draw = function (r, time, opts) {
  opts = opts || {};
  var flags = opts.shadowOnly ? 4 : 1;
  var p = this.parts, s = this.slots[this.slot], def = s.def;
  var sp = Math.min(1, this.speed / 6.5);
  var swing = Math.sin(this.walkPhase) * 0.8 * sp;
  var bob = Math.abs(Math.cos(this.walkPhase)) * 0.05 * sp;
  var air = this.onGround ? 0 : 1;
  var hip = 0.86, lean = -0.1 * sp, legL = swing, legR = -swing, bodyPitch = 0;
  if (this.sliding) { hip = 0.42; lean = 0.55; legL = 1.35; legR = 1.1; }
  else if (this.crouching) { hip = 0.56; lean = -0.3; legL = 1.0 + swing * 0.4; legR = 0.55 - swing * 0.4; }
  else if (air) { legL = 0.5; legR = -0.25; if (this.djumpT > 0) { legL = 1.25; legR = 1.05; } }
  var breathe = Math.sin(time * 2.2 + this.id) * 0.012;
  var emote = opts.emote || 0, emT = time * 6;
  var flash = this.hitFlash > 0 ? [1, 1, 1, Math.min(0.75, this.hitFlash * 6)] : null;
  var spawnGlow = this.spawnT < 0.5 ? [this.glowRGB[0], this.glowRGB[1], this.glowRGB[2], (0.5 - this.spawnT) * 1.6] : null;
  if (!flash) flash = spawnGlow;
  // Overdrive: a pulsing golden charge over the whole frame
  if (!flash && this.overT > 0) flash = [1, 0.82, 0.36, (0.2 + 0.12 * Math.sin(time * 14)) * Math.min(1, this.overT * 2)];
  var yOff = this.stepUp ? -this.stepUp * 0.5 : 0;
  var hop = emote === 1 ? Math.abs(Math.sin(emT)) * 0.22 : 0;

  m4.fromTranslation(_b, this.x, this.y + yOff + hop, this.z);
  m4.rotateY(_b, _b, this.yaw + (emote === 2 ? time * 5 : 0));

  // torso
  m4.translate(_t, _b, 0, hip + bob + breathe, 0);
  m4.rotateX(_t, _t, lean + bodyPitch);
  if (emote === 1) m4.rotateZ(_t, _t, Math.sin(emT) * 0.12);
  r.draw(p.torso, _t, flags, null, 0.45, flash);

  // head
  m4.translate(_l, _t, 0, 0.62, 0);
  m4.rotateX(_l, _l, this.pitch * 0.7 - lean * 0.6);
  if (emote === 1) m4.rotateZ(_l, _l, Math.sin(emT + 1) * 0.2);
  r.draw(p.head, _l, flags, null, 0.45, flash);

  // arms
  var aim = opts.relax ? 0.72 : Math.PI / 2 + this.pitch * 0.9;
  var melee = def.kind === 'melee';
  var rArm, lArmY = -0.5, lArm;
  if (emote === 1) {
    m4.translate(_l, _t, 0.39, 0.5, 0); m4.rotateZ(_l, _l, 0.5); m4.rotateX(_l, _l, Math.PI - 0.3 + Math.sin(emT) * 0.4);
    r.draw(p.armR, _l, flags, null, 0.45, flash);
    m4.translate(_w, _l, 0, -0.6, 0);
    m4.translate(_l, _t, -0.39, 0.5, 0); m4.rotateZ(_l, _l, -0.5); m4.rotateX(_l, _l, Math.PI - 0.3 + Math.sin(emT + Math.PI) * 0.4);
    r.draw(p.armL, _l, flags, null, 0.45, flash);
    m4.rotateX(_w, _w, -Math.PI / 2);
    r.draw(s.mesh, _w, flags, null, 0.4, null);
  } else {
    if (melee) {
      var mt = this.meleeT > 0 ? 1 - this.meleeT / this.meleeRate : -1;
      rArm = mt >= 0 ? (2.4 - M.easeOut(Math.min(1, mt * 2.2)) * 2.0) : 0.9 + swing * 0.3;
      lArm = -swing * 0.8 + 0.2;
      lArmY = 0;
    } else {
      rArm = aim - this.recoil * 0.12;
      lArm = aim;
      if (def.slot === 'secondary') lArmY = -0.7;
    }
    if (this.reloading) { rArm -= 0.5; lArm -= 0.9; }
    m4.translate(_l, _t, 0.39, 0.5, 0);
    m4.rotateY(_l, _l, melee ? 0 : 0.12);
    m4.rotateX(_l, _l, rArm);
    r.draw(p.armR, _l, flags, null, 0.45, flash);
    // weapon in the right hand
    m4.translate(_w, _l, 0, -0.6, melee ? 0 : -0.03);
    m4.rotateX(_w, _w, -Math.PI / 2);
    r.draw(s.mesh, _w, flags, null, 0.4, null);

    m4.translate(_l, _t, -0.39, 0.5, 0);
    m4.rotateY(_l, _l, melee ? 0 : lArmY);
    m4.rotateX(_l, _l, lArm);
    r.draw(p.armL, _l, flags, null, 0.45, flash);
  }

  // legs
  m4.translate(_l, _b, 0.14, hip + bob, 0);
  m4.rotateX(_l, _l, legR + (emote === 1 ? Math.sin(emT) * 0.3 : 0));
  r.draw(p.legR, _l, flags, null, 0.45, flash);
  m4.translate(_l, _b, -0.14, hip + bob, 0);
  m4.rotateX(_l, _l, legL + (emote === 1 ? -Math.sin(emT) * 0.3 : 0));
  r.draw(p.legL, _l, flags, null, 0.45, flash);
};

/** Break the model into tumbling parts (death effect). */
Actor.prototype.shatter = function (fx, dirX, dirZ, power) {
  var p = this.parts, hip = this.crouching ? 0.56 : 0.86;
  var list = [[p.torso, 0, hip, 0], [p.head, 0, hip + 0.62, 0], [p.armR, 0.39, hip + 0.5, 0], [p.armL, -0.39, hip + 0.5, 0], [p.legR, 0.14, hip, 0], [p.legL, -0.14, hip, 0]];
  var floor = this.y;
  for (var i = 0; i < list.length; i++) {
    m4.fromTranslation(_b, this.x, this.y, this.z);
    m4.rotateY(_b, _b, this.yaw);
    m4.translate(_b, _b, list[i][1], list[i][2], list[i][3]);
    fx.addDebris(list[i][0], _b, dirX * power * M.rand(0.5, 1.2) + M.rand(-2, 2), M.rand(3, 7), dirZ * power * M.rand(0.5, 1.2) + M.rand(-2, 2), M.rand(2.6, 3.6), null, floor);
  }
  var s = this.slots[this.slot];
  m4.fromTranslation(_b, this.x, this.y + 1.1, this.z);
  m4.rotateY(_b, _b, this.yaw);
  fx.addDebris(s.mesh, _b, M.rand(-2, 2), M.rand(4, 6), M.rand(-2, 2), 3.2, null, floor);
  // crystal shards
  var g = this.glowRGB;
  for (i = 0; i < 9; i++) {
    m4.fromTranslation(_b, this.x + M.rand(-0.3, 0.3), this.y + M.rand(0.5, 1.6), this.z + M.rand(-0.3, 0.3));
    m4.scale(_b, _b, M.rand(0.7, 1.5), M.rand(0.7, 1.5), M.rand(0.7, 1.5));
    fx.addDebris(Assets.props.shard, _b, dirX * power * M.rand(0.2, 1) + M.rand(-4, 4), M.rand(3, 9), dirZ * power * M.rand(0.2, 1) + M.rand(-4, 4), M.rand(1.6, 2.8), g, floor);
  }
};

module.exports = Actor;
