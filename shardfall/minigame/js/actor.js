'use strict';
/**
 * Actor: one courier (player or AI). Owns the body: walking, sprinting, jumping, climbing, sliding, wading,
 * the gait that moves the eyes, stance-shaped hit volumes, weapon timers and status effects.
 * Shots, blows and damage are resolved in combat.js and ballistics.js, reached through `game`.
 * Units are metres, seconds and radians; all speeds are those of a fit 72 kg person.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Assets = require('./assets');
var World = require('./world').World;

var GRAV = 9.81, MASS = 72, RAD = 0.30;
var H_STAND = 1.78, H_CROUCH = 1.20, H_SLIDE = 0.95;
var EYE_STAND = 1.62, EYE_CROUCH = 1.05, EYE_SLIDE = 0.80;
var RUN = 5.2, STRAFE = 4.7, BACK = 4.1, SPRINT = 7.2, CRAWL = 2.1;
var ACCEL = 30, BRAKE = 36, AIR = 4;
var JUMP_V = 3.55, STEP = 0.32, STEP_AIR = 0.2, SNAP = 0.34;
var LEDGE = 0.46, CLIMB = 1.6, TUCK = 0.45;              // below LEDGE it is just a high step
var SLIDE_FROM = 5.5, SLIDE_V = 7.6, SLIDE_END = 2.6;
var GALE = 0.0055, LEAN = 0.5;                           // drag of a robed person who stands up, in m/s2 per (m/s)2: 1.2 kg/m3 x 0.6 m2 x 1.1 / 2 / 72 kg; so many seconds of it a runner's feet cannot make good
/** sliding friction per surface (wet stone, packed snow, boards, damp moss, loose gravel, dry sandstone) */
var MU = { stone: 0.32, snow: 0.18, wood: 0.35, moss: 0.4, gravel: 0.5, sandstone: 0.55, sand: 0.6, ceramic: 0.3, bronze: 0.3 };

var ECHO_HZ = 20, ECHO_T = 2.4, ECHO_N = Math.round(ECHO_HZ * ECHO_T), ECHO_F = 8;

var echoes = 0;                                           // running number of paper doubles
var _b = m4.create(), _t = m4.create(), _l = m4.create(), _w = m4.create(), _p = [0, 0, 0], _d = [0, 0];
var ALLY_GLOW = 0x35d6ff, ENEMY_GLOW = 0xff5b3d;

function Actor(o) {
  this.id = o.id;
  this.name = o.name;
  this.team = o.team;
  this.isPlayer = !!o.isPlayer;
  this.rating = o.rating || 0;
  this.friendly = !!o.friendly;          // same team as the local player
  this.courier = o.courier || 'ibis';    // 'ibis' | 'hart'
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
    this.slots.push({ id: ids[i], def: def, ammo: def.mag || 0, rest: 0, mesh: Assets.weapon(ids[i], this.finishes[ids[i]] || 'stock') });
  }
  this.util = { id: o.loadout.utility, def: D.WEAPONS[o.loadout.utility], cd: 0 };
  this.input = { mx: 0, mz: 0, jump: false, crouch: false, fire: false, ads: false, reload: false, slot: -1, util: false };
  this.stats = { kills: 0, deaths: 0, damage: 0, headshots: 0, bySlot: {}, byWeapon: {}, utility: 0 };
  this._mantle = { t: 0, dur: 1, y0: 0, y1: 0, x0: 0, z0: 0, dx: 0, dz: 0, d: 0, aside: 0, rise: 0, over: 0, vault: false };
  this.hit = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, head: false, amount: 0, t: -99 };     // the last hit taken: flinching, falling
  this.bones = new Float32Array(POINTS);                  // see readBody()
  this.trail = this.util.def.kind === 'dash' ? new Float32Array(ECHO_N * ECHO_F) : null;    // the last 2.4 s of the owner's path
  this.maxHp = o.maxHp || D.MAX_HP;
  this.perk = null;                                       // folds of the Crossing, see perks.js
  this.loadK = 1; this.airJumps = 0;                      // how fast he reloads; jumps he has in mid-air
  this.pace0 = o.pace || 1; this.hitK = o.hitK || 0;      // his own speed and strength, 0 = ordinary
  this.warden = !!o.warden;                               // stands stagger and sand better
  this.x = 0; this.y = 0; this.z = 0;
  this.reset(0, 0, 0, 0);
  this.twin = this.trail ? twin(this) : null;             // the paper double; actor.echo = twin while it is out
}

/** Another weapon in slot i. */
Actor.prototype.arm = function (i, id, finish) {
  var def = D.WEAPONS[id];
  this.loadout[D.SLOTS[i]] = id; this.finishes[id] = finish || 'stock';
  this.slots[i] = { id: id, def: def, ammo: def.mag || 0, rest: 0, mesh: Assets.weapon(id, this.finishes[id]) };
  this.reloading = false; this.burstLeft = 0; this.meleeT = 0;
};

Actor.RAD = RAD;
Actor.GRAV = GRAV;
Actor.MASS = MASS;
Actor.H = H_STAND;

Actor.prototype.reset = function (x, y, z, yaw) {
  this.x = x; this.y = y; this.z = z;
  this.px = x; this.py = y; this.pz = z;                  // where the body was one frame ago
  this.vx = 0; this.vy = 0; this.vz = 0;
  this.yaw = yaw; this.pitch = 0;
  this.h = H_STAND;
  this.eye = EYE_STAND; this.eyeV = 0;
  this.onGround = true; this.baseY = y;                   // baseY: height of the last solid ground
  this.airT = 0; this.jumpBuf = 0; this.leap = false;     // leap: left the ground by jumping, not by walking off an edge
  this.djumpT = 0;                                        // kept for the plain figure below: nobody jumps in mid-air
  this.overT = 0;
  this.burnT = 0; this.burnC = 0; this.burnK = 0; this.burnBy = null; this.silt = 0; this.siltT = 0;     // fire and sand, see perks.js
  this.ward = 0; this.wardMax = 0; this.wardBy = 'paper'; this.guardT = 0; this.veilT = 0; this.markT = 0;
  this.paceK = this.pace0; this.handK = 1; this.airLeft = this.airJumps;
  this.crouching = false;
  this.sliding = false; this.slideT = 0; this.slideCd = 0;
  this.sprinting = false;
  this.mantle = null; this.pushT = 0;                     // { t, dur, y0, y1 } while climbing over a ledge
  this.wade = 0;                                          // water depth at the feet
  this.surf = 'stone'; this.ground = -1;                  // surface and index of the solid underfoot
  this.hp = this.maxHp; this.alive = true;
  this.slot = 0;
  for (var i = 0; i < 3; i++) { this.slots[i].ammo = this.slots[i].def.mag || 0; this.slots[i].rest = 0; }
  this.util.cd = 0;
  this.fireT = 0; this.burstLeft = 0; this.bloom = 0;
  this.swapT = 0.25; this.reloadT = 0; this.reloading = false;
  this.meleeT = 0; this.meleeHit = -1; this.meleeRate = 1; this.meleeOn = 0;
  this.parryT = 0; this.parried = false;                  // the opening fan turns darts back while parryT > 0
  this.ads = 0;
  this.stun = 0; this.swayA = 0; this.swayT = 0; this.swayX = 0; this.swayY = 0;    // staggered by a Soul Bell: slower, unsteady aim
  this.drinkT = 0; this.healLeft = 0; this.healRate = 0;
  this.kick = 0;                                          // how far recoil has lifted the muzzle (radians); settles back
  this.stepUp = 0; this.stepV = 0;                        // eye offset that smooths steps
  this.landDip = 0; this.dipV = 0; this.landSlow = 0;     // knees after a landing
  this.walkPhase = 0; this.side = 0;                      // gait: one step per PI; side 0 = left foot next
  this.recoil = 0;
  this.hitFlash = 0;
  this.lastHurtBy = null; this.lastHurtT = 99; this.lastShotT = -99;
  this.damagedThisRound = false;
  this.emote = 0;
  this.speed = 0;
  this.spawnT = 0;
  this.emptyClick = 0;
  this.echo = null; this.trailN = 0; this.trailT = 0;
  this.noise = 0;                                         // metres at which bots can hear this courier right now
  this.lungeT = 0; this.lungeX = 0; this.lungeZ = 0;      // a step towards the target of a stroke
  this.reelT = 0;                                         // pushed off balance: the feet have little grip
  this.knockT = 0;                                        // match time until which running into somebody makes no new sound
  this.meleeNew = false; this.slammed = -1;
  this.drawT = 0; this.tossT = 0;                         // hands busy with a throw; seconds until the thing leaves the hand
  this.hit.t = -99;
  this.readBody();
  var inp = this.input;
  inp.mx = 0; inp.mz = 0; inp.jump = false; inp.crouch = false; inp.fire = false; inp.ads = false; inp.reload = false; inp.slot = -1; inp.util = false;
};

Actor.prototype.cur = function () { return this.slots[this.slot]; };

/** Height of the eyes in the world: where the camera sits (without head bob) and where shots start. */
Actor.prototype.eyeY = function () { return this.y + this.eye - this.stepUp - this.landDip; };

/** Current hip/ADS spread half-angle in degrees. */
Actor.prototype.spread = function () {
  var def = this.slots[this.slot].def;
  if (def.kind === 'melee') return 0;
  var s = def.spread + def.moveSpread * Math.min(1, this.speed / RUN) + (this.onGround ? 0 : 0.8) + this.bloom;
  s *= M.lerp(1, def.adsMul, this.ads);
  if (this.crouching && this.onGround) s *= 0.8;
  if (this.stun > 0) s += 1.5;
  return s;
};

/** Hands are busy: no shooting while throwing, drinking or climbing. */
Actor.prototype.busy = function () { return this.drinkT > 0 || this.drawT > 0 || (this.mantle !== null && this.mantle.y1 - this.mantle.y0 > LEDGE); };

/* --------------------------------------------------------------- movement */

/** Top running speed for a unit direction on the ground plane: forwards, sideways and backwards differ. */
Actor.prototype._pace = function (mx, mz) {
  var s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = -(mx * s + mz * c), r = mx * c - mz * s;
  f /= f > 0 ? RUN : BACK; r /= STRAFE;
  return 1 / Math.sqrt(f * f + r * r);
};

/** Shift by a small offset while respecting walls; the velocity is kept (pushes from other bodies). */
Actor.prototype.nudge = function (w, dx, dz) {
  var vx = this.vx, vz = this.vz;
  this.stepUp += w.moveBody(this, RAD, dx, dz, this.onGround ? STEP : 0);
  this.vx = vx; this.vz = vz;
};

/**
 * Momentum from outside in newton seconds: blasts, pellets, mallets. A climber who still hangs in front of the edge loses
 * the grip and drops; once the hips are over it, the way there has to be finished.
 */
Actor.prototype.shove = function (jx, jy, jz) {
  this.vx += jx / MASS; this.vz += jz / MASS;
  this.reelT = Math.min(0.45, this.reelT + Math.sqrt(jx * jx + jz * jz) / MASS / 7);
  if (jy > 0) { this.vy = Math.max(this.vy, 0) + jy / MASS; if (this.vy > 0.6) { this.onGround = false; this.airT = 1; } }
  if (this.mantle && this.mantle.t < this.mantle.over * this.mantle.dur) { this.mantle = null; this.onGround = false; this.airT = 1; }
};

Actor.prototype.updateMove = function (dt, w, game) {
  this.px = this.x; this.py = this.y; this.pz = this.z;
  if (this.overT > 0) this.overT -= dt;
  if (this.slideCd > 0) this.slideCd -= dt;
  if (this.landSlow > 0) this.landSlow = Math.max(0, this.landSlow - dt * 2.2);
  if (this.spawnT < 10) this.spawnT += dt;
  if (this.reelT > 0) this.reelT -= dt;
  if (this.noise > 0) this.noise = Math.max(0, this.noise - 40 * dt);
  if (this.input.jump) { this.jumpBuf = 0.12; this.input.jump = false; }
  var phase = this.walkPhase;
  // long frames are cut in halves so that 30 fps and 60 fps move alike
  var n = Math.ceil(dt / 0.021), h = dt / n;
  for (var i = 0; i < n; i++) this._step(h, w, game);
  this.speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
  if (this.jumpBuf > 0) this.jumpBuf -= dt;
  this._gait(dt, w, game);
  if (this.trail) this._record(dt, phase);
};

Actor.prototype._step = function (dt, w, game) {
  var inp = this.input, def = this.slots[this.slot].def, mx = inp.mx, mz = inp.mz, ml = Math.sqrt(mx * mx + mz * mz), g, k;
  if (this.mantle) { this._climb(dt, w, game); return; }
  if (ml > 0.001) { mx /= ml; mz /= ml; if (ml > 1) ml = 1; } else ml = 0;
  var hs = Math.sqrt(this.vx * this.vx + this.vz * this.vz), sk = ((game && game.speedK) || 1) * (this.overT > 0 ? D.OVERDRIVE.speed : 1) * this.paceK;

  /* ---- stance ---- */
  if (this.sliding) {
    this.slideT += dt;
    if (!inp.crouch || hs < SLIDE_END || this.wade > 0.2) this._endSlide(game);
  } else if (inp.crouch && !this.crouching && this.onGround && hs >= SLIDE_FROM && this.slideCd <= 0 && ml > 0.3 && this.wade < 0.1) {
    // drop into a slide: the push-off sets the speed, friction does the rest
    k = Math.max(hs, SLIDE_V) / hs;
    this.vx *= k; this.vz *= k;
    this.sliding = true; this.slideT = 0; this.sprinting = false;
    if (game) game.onActorEvent(this, 'slide');
  }
  var low = inp.crouch || this.sliding;
  if (!low && this.crouching && !w.free(this.x, this.z, RAD - 0.01, this.y + STEP + 0.01, this.y + H_STAND)) low = true;       // no head room to stand up
  this.crouching = low;
  this.h = this.sliding ? H_SLIDE : (low ? H_CROUCH : H_STAND);
  g = this.sliding ? EYE_SLIDE : (low ? EYE_CROUCH : EYE_STAND);
  if (g < this.eye) { this.eye = M.damp(this.eye, g, 15, dt); this.eyeV = 0; }
  else { this.eye -= g; M.settle(this, 'eye', 'eyeV', this.slideCd > 0 ? 12 : 17, dt); this.eye += g; }           // up with a soft start and a soft end, as fast as the body the others see (SLIDE, LOW in anim.js)

  /* ---- speed over ground ---- */
  var water = w.waterAt(this.x, this.z), ax, az, al;
  this.wade = water && this.y < water.y ? water.y - this.y : 0;
  var air = game && game.shots, gx = 0, gz = 0;                      // what the gale of a twist gives him beyond the drag of still air (the breeze of the courts is not worth a word)
  if (air && air.windX !== undefined) {
    gx = air.windX - this.vx; gz = air.windZ - this.vz; al = Math.sqrt(gx * gx + gz * gz); k = GALE * this.h / H_STAND;
    gx = (gx * al + this.vx * hs) * k; gz = (gz * al + this.vz * hs) * k;
  }
  if (this.lungeT > 0) this.lungeT -= dt;
  if (this.onGround && (w.flag[this.ground] & World.SLIP)) {         // on top of a vat or a lantern: slide off
    w.off(this.ground, this.x, this.z, RAD - 0.01, _d);
    k = Math.min(1, 14 * dt);
    this.vx += (_d[0] * 2.6 - this.vx) * k; this.vz += (_d[1] * 2.6 - this.vz) * k;
  } else if (this.sliding) {
    // lean to steer a little, or to brake; who sits on the ground cannot push himself along
    al = Math.max(0, mx * this.vx + mz * this.vz) / (hs * hs || 1);
    ax = (mx - this.vx * al) * ml * 3 * dt; az = (mz - this.vz * al) * ml * 3 * dt;
    k = Math.max(0, hs - (MU[this.surf] || 0.4) * GRAV * dt) / (hs || 1);
    this.vx = this.vx * k + ax + gx * dt; this.vz = this.vz * k + az + gz * dt;
  } else {
    var top = ml ? this._pace(mx, mz) : 0;
    this.sprinting = this.onGround ? ml > 0.86 && !low && !inp.fire && this.fireT <= 0 && this.ads < 0.3 && this.stun <= 0 && this.drinkT <= 0 &&
      -(mx * Math.sin(this.yaw) + mz * Math.cos(this.yaw)) > 0.7 : this.sprinting && ml > 0.5;
    if (this.sprinting) top = SPRINT;
    if (low) top = CRAWL;
    top *= (def.mob || 1) * sk * M.lerp(1, 0.55, Math.min(1, this.wade / 0.3)) * (1 - 0.6 * this.landSlow);
    if (this.ads > 0.3) top *= 0.62;
    if (this.stun > 0) top *= 0.5;
    if (this.drinkT > 0) top *= 0.55;
    top *= ml;
    if (this.onGround) {
      if (this.lungeT > 0) { mx = this.lungeX; mz = this.lungeZ; top = 6.5; }
      ax = mx * top - this.vx; az = mz * top - this.vz;
      if (ml && water && this.wade > 0.1) { ax += water.flow[0] * 0.6; az += water.flow[1] * 0.6; }                  // the current carries a lifted leg along; who stands still stands fast
      ax += gx * LEAN * ml; az += gz * LEAN * ml;                    // and so does the gale
      al = Math.sqrt(ax * ax + az * az);
      k = (this.reelT > 0 ? 7 : (top < 0.05 || ax * this.vx + az * this.vz < 0 ? BRAKE : ACCEL)) * dt;
      if (al > k) { ax *= k / al; az *= k / al; }
      this.vx += ax; this.vz += az;
    } else if (ml) {                                                 // in the air a body can hardly change its path
      k = Math.min(AIR * dt, Math.max(0, top - (this.vx * mx + this.vz * mz)));
      this.vx += mx * k; this.vz += mz * k;
      al = Math.sqrt(this.vx * this.vx + this.vz * this.vz); k = Math.max(hs, top);
      if (al > k) { this.vx *= k / al; this.vz *= k / al; }
    }
    if (!this.onGround) { this.vx += gx * dt; this.vz += gz * dt; }  // nothing to hold on to
  }

  /* ---- sideways, with steps and ledges ---- */
  k = w.moveBody(this, RAD, this.vx * dt, this.vz * dt, this.onGround ? STEP : (this.vy < 1.5 ? STEP_AIR : 0));
  this.stepUp += k;
  if (k > 0.1 && this.sliding) this._endSlide(game);                 // a stair riser stops a slide
  if (w.wall < 0) this.pushT = 0;
  else if (this._ledge(w, mx, mz, ml, dt, game)) return;

  /* ---- jump: pressed a moment early or a moment late still counts ---- */
  if (this.jumpBuf > 0 && this.stun <= 0 && (this.onGround || (!this.leap && this.airT < 0.08))) {
    this.vy = JUMP_V * (this.wade > 0.2 ? 0.85 : 1);
    this.onGround = false; this.airT = 0; this.leap = true; this.jumpBuf = 0; this.lungeT = 0;
    if (this.sliding) this._endSlide(game);
    if (game) game.onActorEvent(this, 'jump');
  } else if (this.jumpBuf > 0 && this.airLeft > 0 && !this.onGround && this.airT > 0.14 && this.stun <= 0) {
    // the fold Second Step: once more from nothing but air, and with it a new direction
    this.airLeft--; this.vy = JUMP_V * 0.92; this.airT = 0.13; this.jumpBuf = 0; this.djumpT = 0.3;
    if (ml) { k = Math.max(hs, RUN * 0.9 * sk); this.vx = mx * k; this.vz = mz * k; }
    if (game) game.onActorEvent(this, 'airjump');
  }

  /* ---- up and down ---- */
  if (this.onGround) {
    g = w.support(this.x, this.z, RAD - 0.01, this.y + 0.01);
    if (this.y - g <= SNAP) { this.stepUp -= this.y - g; this.y = g; this.vy = 0; } else { this.onGround = false; this.airT = 0; this.vy = 0; }
  } else {
    var y = this.y + this.vy * dt - 0.5 * GRAV * dt * dt;
    if (y > this.y) {
      g = w.ceiling(this.x, this.z, RAD - 0.01, this.y + this.h - 0.05) - this.h;
      if (y > g) { y = Math.max(this.y, g); this.vy = 0; }
    } else {
      g = w.support(this.x, this.z, RAD - 0.01, this.y + 0.001);
      if (g >= y) { k = Math.sqrt(this.vy * this.vy + 2 * GRAV * Math.max(0, this.y - g)); this.y = y = g; this._land(w, game, k); }
    }
    this.y = y;
    if (!this.onGround) { this.vy -= GRAV * dt; this.airT += dt; }
  }
  if (this.onGround) {
    this.airT = 0; this.leap = false; this.baseY = this.y; this.airLeft = this.airJumps;
    this.ground = w.supI;
    if (w.supI >= 0) { k = w.surf[w.supI]; this.surf = game && game.lying ? game.lying(k, this.x, this.y, this.z) : k; }        // with the snow, sand, moss or gravel that lies on it
  }
  if (this.y < -12) { g = w.spawns[this.team][0]; this.x = g.x; this.y = g.y; this.z = g.z; this.vx = this.vy = this.vz = 0; }       // safety net

  /* ---- eyes: follow the stair line under the centre of the body, not the edge of the next step ---- */
  k = 0;
  if (this.onGround) { k = this.y - w.support(this.x, this.z, 0.05, this.y + 0.01); if (k > SNAP) k = 0; }
  this.stepUp -= k; M.settle(this, 'stepUp', 'stepV', 17, dt); this.stepUp += k;
  M.settle(this, 'landDip', 'dipV', 12, dt);
};

Actor.prototype._endSlide = function (game) {
  this.sliding = false; this.slideCd = 0.45;
  // he gets up over the right foot, which lies stretched out in front: its step comes next (walkPhase / PI - 0.3 is about to pass an odd number)
  if (this.slideT > 0.2) this.walkPhase = Math.PI * (1.28 + 2 * Math.ceil(this.walkPhase / Math.PI / 2 - 0.64));
  if (game) game.onActorEvent(this, 'slideEnd');
};

/** Touch down with v metres a second: knees bend, a hard landing costs speed for a moment. */
Actor.prototype._land = function (w, game, v) {
  var d = w.depth(this.x, this.y, this.z);
  if (w.supI >= 0) this.surf = w.surf[w.supI];                       // the floor he comes down on, no longer the one he left
  if (d > 0.05) { if (game && v > 1.5) game.onActorEvent(this, 'splash', v); v *= Math.max(0.4, 1 - d * 1.6); }
  this.onGround = true; this.vy = 0;
  this.dipV = Math.min(9, this.dipV + v * 0.8);
  if (v > 5) {
    var k = Math.min(1, (v - 5) / 4);
    this.landSlow = 0.35 + 0.65 * k;
    this.vx *= 1 - 0.45 * k; this.vz *= 1 - 0.45 * k;
  }
  if (game && v > 1.8) game.onActorEvent(this, 'land', v);
};

/* ---- climbing ---- */

/** Thickness of solid i along a direction; round things count as thick. */
function thickness(w, i, dx, dz) {
  if (w.r[i] > 0) return 9;
  return Math.abs(dx) > 0.95 ? w.x1[i] - w.x0[i] : (Math.abs(dz) > 0.95 ? w.z1[i] - w.z0[i] : 9);
}

/** Room for a crouching body over ground at height y? */
function fits(w, x, z, y) { return w.free(x, z, RAD - 0.005, y + 0.02, y + H_CROUCH); }

/** Sideways corrections tried when a post stands beside the landing spot (m). */
var ASIDE = [0, 0.1, -0.1, 0.22, -0.22];

/**
 * The body touches a wall while pushing in direction (mx, mz): climb it when its edge is within reach.
 * High steps go at once, higher ledges when running or jumping at them, never while aiming, shooting or reeling.
 */
Actor.prototype._ledge = function (w, mx, mz, ml, dt, game) {
  var i = w.wall, k = 0, x, z;
  if (i < 0 || !ml || (w.flag[i] & (World.SLIP | World.PLAYER))) return false;
  var into = -(mx * w.wx + mz * w.wz), top = w.y1[i], inp = this.input, dx = -w.wx, dz = -w.wz, d = RAD + 0.16, vault = false;
  if (into < 0.5 || this.stun > 0 || top - this.y > CLIMB) return false;
  // it will stand on the highest thing over there, which need not be the one it leans against (flights of stairs from the side)
  top = Math.max(top, w.support(this.x + dx * d, this.z + dz * d, RAD - 0.02, this.y + CLIMB));
  var dh = top - this.y, on = w.supI >= 0 && w.y1[w.supI] > w.y1[i] ? w.supI : i;
  if (dh < STEP_AIR - 0.02 || top - this.baseY > CLIMB + 0.02) return false;
  if (dh > LEDGE) {
    if (inp.fire || this.ads > 0.3 || this.drinkT > 0 || this.reelT > 0 || (inp.crouch && this.onGround)) { this.pushT = 0; return false; }
    if (this.onGround && this.jumpBuf <= 0) {
      if (into < 0.78 || ml < 0.8) { this.pushT = 0; return false; }
      this.pushT += dt;
      if (this.pushT < (this.sprinting ? 0.04 : 0.2)) return false;
    } else if (!this.onGround && this.vy > 2.2) return false;                    // still rising fast: let the jump work
  }
  if (!w.free(this.x, this.z, RAD - 0.02, this.y + this.h - 0.1, top + H_CROUCH)) return false;
  // thin things (a screen, the rim of the basin) are vaulted in one go
  var depth = thickness(w, i, dx, dz);
  if (dh > LEDGE && depth < 0.75) {
    var far = depth + 2 * RAD + 0.03;
    if (w.free(this.x + dx * far, this.z + dz * far, RAD, top + 0.02 - TUCK, top + H_CROUCH) && w.free(this.x + dx * (far - 0.4), this.z + dz * (far - 0.4), RAD, top + 0.02, top + H_CROUCH)) { d = far; vault = true; }
  }
  if (!vault) for (;; k++) {
    if (k === ASIDE.length) return false;
    x = this.x - dz * ASIDE[k]; z = this.z + dx * ASIDE[k];
    if (fits(w, x + dx * d, z + dz * d, top) && fits(w, x + dx * d * 0.5, z + dz * d * 0.5, top) &&
      (!k || (w.free(x, z, RAD - 0.02, this.y + STEP, top + H_CROUCH) && Math.abs(w.support(x + dx * d, z + dz * d, RAD - 0.02, top + 0.05) - top) < 0.05))) break;
  }
  var m = this._mantle;
  m.t = 0; m.on = on; m.y0 = this.y; m.y1 = top; m.x0 = this.x; m.z0 = this.z; m.dx = dx; m.dz = dz; m.d = d; m.aside = ASIDE[k]; m.vault = vault;
  m.dur = dh < LEDGE ? 0.28 : M.lerp(0.35, 0.55, M.clamp01((dh - 0.45) / 1.1));
  m.rise = 0.64;
  // the legs are tucked while the hips pass the edge, so the way over starts before the feet are up
  m.over = m.rise * (dh > TUCK ? 0.5 - Math.sin(Math.asin(2 * TUCK / dh - 1) / 3) : 0);
  this.mantle = m;
  this.pushT = 0; this.jumpBuf = 0; this.sprinting = false;
  if (this.sliding) this._endSlide(game);
  if (game) game.onActorEvent(this, 'mantle', dh);
  return true;
};

/** Hands on the edge, pull up, body over. */
Actor.prototype._climb = function (dt, w, game) {
  var m = this.mantle, x = this.x, z = this.z, u, p, k;
  m.t += dt;
  u = Math.min(1, m.t / m.dur);
  this.y = m.y0 + (m.y1 - m.y0) * M.smooth(u / m.rise);
  p = M.clamp01((u - m.over) / (1 - m.over));
  p = m.d * (m.vault ? p : p * (0.45 + 0.55 * p));
  k = m.aside && m.aside * M.smooth(u / (m.over || 0.3));
  this.x = m.x0 + m.dx * p - m.dz * k; this.z = m.z0 + m.dz * p + m.dx * k;
  this.vx = (this.x - x) / dt; this.vz = (this.z - z) / dt; this.vy = 0;
  this.onGround = false; this.airT = 0; this.wade = 0;
  this.eye = M.damp(this.eye, EYE_CROUCH + 0.25, 12, dt); this.eyeV = 0;
  M.settle(this, 'stepUp', 'stepV', 17, dt);
  M.settle(this, 'landDip', 'dipV', 12, dt);
  if (u < 1) return;
  this.mantle = null;
  this.crouching = !w.free(this.x, this.z, RAD - 0.005, this.y + 0.02, this.y + H_STAND);
  this.h = this.crouching ? H_CROUCH : H_STAND;
  p = m.vault ? 3.6 : 2.4;
  this.vx = m.dx * p; this.vz = m.dz * p;
  this.onGround = !m.vault; this.leap = m.vault; this.surf = w.surf[m.on];
  if (game) game.onActorEvent(this, 'mantled');
};

/* ---- gait ---- */

/**
 * Steps a second of a person who moves with v m/s: walking 1.9, running 3, sprinting 3.4; the step is speed / cadence long.
 * dir = cosine between the way and the view. The animation (Anim.cadence) uses the same formula.
 */
Actor.cadence = function (v, dir, low, wade) {
  var f = Math.min(1.35 + 0.42 * v, 2.2 + 0.165 * v);
  if (low) f = 1.3 + 0.75 * v;
  if (wade > 0.1) f = 1.1 + 0.5 * v;
  if (dir < 0) f *= 1 - 0.1 * dir;                                    // shorter, quicker steps backwards
  return M.clamp(f, 1.2, 3.5);
};

/** One step is PI of walkPhase, so feet never slide. On stairs (stepUp is what the eye has to catch up with) the steps are up to a quarter shorter. */
Actor.prototype._gait = function (dt, w, game) {
  if (!this.onGround || this.sliding || this.speed < 0.5) return;
  var before = Math.floor(this.walkPhase / Math.PI - 0.3), dir = -(this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw)) / this.speed;
  this.walkPhase += Math.PI * Actor.cadence(this.speed, dir, this.crouching, this.wade) * (1 + Math.min(0.3, Math.abs(this.stepUp) * 1.5)) * dt;
  var n = Math.floor(this.walkPhase / Math.PI - 0.3);
  if (n === before) return;
  this.side = n & 1;                                                  // the foot that comes down now
  if (game) game.onActorEvent(this, 'step');
};

/* ------------------------------------------------------------ paper echo */

/**
 * A double for `a`: an object with the state of a courier who only walks. What it does not hold itself (courier,
 * weapons, finishes, methods) it reads from its owner, so it can be drawn and hit like anybody else. paper = 1 marks it.
 */
function twin(a) {
  var e = Object.create(a), own = {
    owner: a, paper: 1, id: 0, live: false, t: 0, clock: 0, n: 0, path: new Float32Array(ECHO_N * ECHO_F), bot: null, echo: null, twin: null, isPlayer: false, bones: new Float32Array(POINTS),
    x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, eye: EYE_STAND, h: H_STAND, speed: 0, walkPhase: 0, side: 0,
    onGround: true, airT: 0, sliding: false, slideT: 0, crouching: false, sprinting: false, mantle: null, wade: 0, stepUp: 0, landDip: 0,
    reloading: false, ads: 0, recoil: 0, kick: 0, fireT: 0, meleeT: 0, parryT: 0, drinkT: 0, drawT: 0, tossT: 0, swapT: 0, stun: 0, swayA: 0, swayX: 0, swayY: 0, overT: 0, hitFlash: 0, spawnT: 9, lastShotT: -99, lastHurtT: 99,
    hit: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, head: false, amount: 0, t: -99 },
    input: { mx: 0, mz: 0, jump: false, crouch: false, fire: false, ads: false, reload: false, slot: -1, util: false }
  };
  for (var k in own) e[k] = own[k];
  return e;
}

/** Notes the path every 1/20 s, to the point: the marks lie between the pictures, so that the double walks as evenly as its owner did. */
Actor.prototype._record = function (dt, phase) {
  for (this.trailT += dt; this.trailT >= 1 / ECHO_HZ;) {
    this.trailT -= 1 / ECHO_HZ;
    var o = (this.trailN++ % ECHO_N) * ECHO_F, t = this.trail, k = Math.max(0, 1 - this.trailT / dt);
    t[o] = M.lerp(this.px, this.x, k); t[o + 1] = M.lerp(this.py, this.y, k); t[o + 2] = M.lerp(this.pz, this.z, k);
    t[o + 3] = this.yaw; t[o + 4] = this.eye; t[o + 5] = M.lerp(phase, this.walkPhase, k);
    t[o + 6] = this.pitch; t[o + 7] = this.sliding ? 1 : (this.onGround || this.mantle ? (this.crouching ? 2 : 0) : 4);
  }
};

/** Fold a paper double that walks the last 2.4 s again. False when there is no path yet. */
Actor.prototype.foldEcho = function () {
  if (!this.trail || this.trailN < 6) return false;
  var e = this.twin, n = Math.min(this.trailN, ECHO_N);
  for (var i = 0; i < n; i++) for (var k = 0; k < ECHO_F; k++) e.path[i * ECHO_F + k] = this.trail[((this.trailN - n + i) % ECHO_N) * ECHO_F + k];
  e.id = ++echoes; e.n = n; e.clock = 0; e.live = true; e.t = ECHO_T + 1.2;             // walks, then stands still for a moment
  this._playEcho(e, 0);
  this.echo = e;
  return true;
};

Actor.prototype._playEcho = function (e, dt) {
  var f = Math.min(e.n - 1.001, e.clock * ECHO_HZ), i = Math.floor(f) * ECHO_F, k = f - Math.floor(f), j = i + ECHO_F, p = e.path, x = e.x, y = e.y, z = e.z, how = p[i + 7];
  e.x = M.lerp(p[i], p[j], k); e.y = M.lerp(p[i + 1], p[j + 1], k); e.z = M.lerp(p[i + 2], p[j + 2], k);
  e.yaw = p[i + 3] + M.angleDiff(p[i + 3], p[j + 3]) * k; e.pitch = M.lerp(p[i + 6], p[j + 6], k);
  e.eye = M.lerp(p[i + 4], p[j + 4], k); e.h = e.eye + 0.16; e.walkPhase = M.lerp(p[i + 5], p[j + 5], k);
  e.side = Math.floor(e.walkPhase / Math.PI) & 1;
  e.sliding = how === 1; e.crouching = how === 2; e.onGround = how !== 4;
  e.slideT = e.sliding ? e.slideT + dt : 0; e.airT = e.onGround ? 0 : e.airT + dt;
  if (dt > 0) { e.px = x; e.py = y; e.pz = z; e.vx = (e.x - x) / dt; e.vy = e.onGround ? 0 : (e.y - y) / dt; e.vz = (e.z - z) / dt; }
  else { e.px = e.x; e.py = e.y; e.pz = e.z; e.vx = 0; e.vy = 0; e.vz = 0; }
  e.speed = Math.sqrt(e.vx * e.vx + e.vz * e.vz); e.sprinting = e.speed > 6;
  e.readBody();
};

/** Advance the double; clears actor.echo when it has folded up. */
Actor.prototype.updateEcho = function (dt) {
  var e = this.echo;
  if (!e) return;
  e.t -= dt; e.clock += dt;
  if (e.t <= 0) { this.echo = null; return; }
  this._playEcho(e, dt);
};

/** Trade places with the double, which then stands where the owner was, on the ground at height y. */
Actor.prototype.swapEcho = function (y) {
  var e = this.echo, x = this.x, z = this.z, yaw = this.yaw;
  if (!e || !e.live) return false;
  this.x = this.px = e.x; this.y = this.py = e.y; this.z = this.pz = e.z;
  this.vx = e.vx; this.vz = e.vz; this.vy = 0;
  this.onGround = false; this.airT = 0; this.mantle = null; this.sliding = false;
  this.baseY = e.y; this.stepUp = 0; this.stepV = 0;
  for (var i = 0; i < e.n; i++) {
    var o = i * ECHO_F, q = e.path;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = yaw; q[o + 4] = EYE_STAND; q[o + 5] = e.walkPhase; q[o + 6] = 0; q[o + 7] = 0;
  }
  this._playEcho(e, 0);
  e.live = false; e.t = Math.min(e.t, 1.2);
  this.trailN = 0;
  return true;
};

/* ---------------------------------------------------------------- weapons */

Actor.prototype.startReload = function (game) {
  var s = this.slots[this.slot];
  if (this.reloading || !s.def.mag || s.ammo >= s.def.mag || this.swapT > 0 || this.drinkT > 0) return;
  this.reloading = true;
  this.reloadT = s.def.reload * ((game && game.reloadK) || 1) / this.loadK;
  this.burstLeft = 0;
  if (game) game.onActorEvent(this, 'reload');
};

/** A throw is broken off: the thing goes back to the belt and is at hand again a second later. */
Actor.prototype.keepToss = function () {
  if (this.tossT <= 0) return;
  this.tossT = 0; this.drawT = 0; this.util.cd = 1;
  this.stats.utility--;
};

/** Long frames are cut in halves: the fastest gun looses a shot every 57 ms, and only one shot leaves at a time. */
Actor.prototype.updateWeapons = function (dt, game) {
  if (dt > 0.05) { this._handle(dt / 2, game); this._handle(dt / 2, game); } else this._handle(dt, game);
};

Actor.prototype._handle = function (dt, game) {
  var inp = this.input, s = this.slots[this.slot], def = s.def, i;
  if (this.fireT > 0) this.fireT -= dt * this.handK;
  for (i = 0; i < 3; i++) if (this.slots[i].rest > 0) this.slots[i].rest -= dt;
  if (this.swapT > 0) this.swapT -= dt;
  if (this.util.cd > 0) this.util.cd -= dt;
  if (this.hitFlash > 0) this.hitFlash -= dt;
  if (this.emptyClick > 0) this.emptyClick -= dt;
  if (this.parryT > 0) this.parryT -= dt;
  if (this.drawT > 0) this.drawT -= dt;
  this.lastHurtT += dt;
  this.bloom = Math.max(0, this.bloom - (def.bloomMax ? def.bloomMax * 2.6 : 3) * dt);
  this.recoil = M.damp(this.recoil, 0, 12, dt);
  this.kick = M.damp(this.kick, 0, 9, dt);
  this._stagger(dt);

  // a throw: the arm swings for a moment, then the thing leaves the hand
  if (this.tossT > 0) {
    this.tossT -= dt;
    if (this.stun > 0) this.keepToss();
    else if (this.tossT <= 1e-6) { this.tossT = 0; if (game) game.letGo(this, this.util.def); }
  }

  // tea: warms from the second gulp on, a hit makes the rest spill
  if (this.drinkT > 0) this.drinkT -= dt;
  if (this.healLeft > 0 && this.drinkT < 0.8) {
    var h = Math.min(this.healLeft, this.healRate * dt);
    this.healLeft -= h;
    this.hp = Math.min(this.maxHp, this.hp + h);
  }

  // weapon switch
  if (inp.slot >= 0 && inp.slot < 3 && inp.slot !== this.slot && this.meleeT <= 0 && this.drinkT <= 0) {
    this.keepToss();
    s.rest = this.fireT;                                   // the pause after its last shot or blow goes on while it is away: changing back and forth wins no time
    this.slot = inp.slot;
    s = this.slots[this.slot]; def = s.def;
    this.swapT = def.kind === 'melee' ? 0.22 : 0.3;
    this.fireT = Math.max(Math.min(this.fireT, 0.1), s.rest);
    this.reloading = false; this.burstLeft = 0; this.bloom = 0;
    if (game) game.onActorEvent(this, 'swap');
  }
  inp.slot = -1;

  // reload; both hands are needed to climb or drink
  var busy = this.busy();
  if (this.reloading && !busy) {
    this.reloadT -= dt;
    if (this.reloadT <= 0) { this.reloading = false; s.ammo = def.mag; if (this.perk && this.perk.lv.tinder) this.perk.tinder = 4; }
  }
  if (inp.reload) { this.startReload(game); inp.reload = false; }

  // aim down sights
  var canAds = inp.ads && def.kind !== 'melee' && !this.reloading && this.swapT <= 0 && !this.sliding && !busy;
  this.ads = M.damp(this.ads, canAds ? 1 : 0, def.scope ? 11 : 16, dt);
  if (Math.abs(this.ads - (canAds ? 1 : 0)) < 0.01) this.ads = canAds ? 1 : 0;

  // utility; the second tap on Paper Echo trades places with the double
  if (inp.util) {
    inp.util = false;
    if (this.echo && this.echo.live && game) game.swapEcho(this);
    else if (this.util.cd <= 0 && !busy && game && game.useUtility(this, this.util.def)) {
      this.util.cd = this.util.def.cd;
      this.stats.utility++;
    }
  }

  // a swing in progress: it can connect during a short window after the wind-up
  if (this.meleeT > 0) {
    this.meleeT -= dt;
    if (this.meleeHit >= 0) this.meleeHit -= dt;
    if (this.meleeHit < 0 && this.meleeOn > 0) {
      this.meleeOn -= dt;
      if (game && game.melee(this, def)) this.meleeOn = 0;
      else if (this.meleeOn <= 0 && def.miss && !this.parried) this.fireT = def.miss;           // over-extended
    }
  }

  if (this.swapT > 0 || busy) return;

  if (def.kind === 'melee') {
    if (this.fireT <= 0 && (inp.fire || (def.parry && inp.ads))) {
      this.fireT = def.rate; this.meleeT = def.rate; this.meleeRate = def.rate; this.parried = false;
      if (def.parry) this.parryT = def.parry;                         // the fan snaps open: darts are turned back
      if (inp.fire) { this.meleeHit = def.windup; this.meleeOn = 0.1; }
      else { this.meleeHit = -1; this.meleeOn = 0; this.fireT = def.parry + def.miss; }          // opened just to guard
      if (game) game.onActorEvent(this, 'swing');
    }
    return;
  }

  // burst continuation
  if (this.burstLeft > 0 && this.fireT <= 0 && !this.reloading) {
    if (s.ammo > 0) {
      this._shoot(s, def, game);
      this.burstLeft--;
      this.fireT += this.burstLeft > 0 ? 60 / def.rpm : def.burstGap;
    } else this.burstLeft = 0;
  }

  if (inp.fire && this.fireT <= 0 && !this.reloading && this.burstLeft <= 0) {
    if (s.ammo <= 0) {
      if (this.emptyClick <= 0) { this.emptyClick = 0.4; if (game) game.onActorEvent(this, 'empty'); }
      this.startReload(game);
    } else if (def.scope && this.ads < 0.85 && !this.isPlayer) {
      // AI waits for the scope
    } else {
      this._shoot(s, def, game);
      if (def.kind === 'burst') this.burstLeft = Math.min(def.burst - 1, s.ammo);
      // fireT keeps the remainder of the last frame, so the rate of fire does not depend on the frame rate
      this.fireT += def.kind === 'burst' && this.burstLeft <= 0 ? def.burstGap : 60 / def.rpm;
    }
  }
  // auto reload when dry
  if (s.ammo <= 0 && !this.reloading && this.fireT <= 0 && this.burstLeft <= 0) this.startReload(game);
};

Actor.prototype._shoot = function (s, def, game) {
  s.ammo--;
  if (game) game.shoot(this, def);
  this.bloom = Math.min(def.bloomMax || 0, this.bloom + (def.bloom || 0));
  this.recoil = Math.min(1.6, this.recoil + def.recoil * 0.5);
  // the muzzle climbs with the momentum of the shot; a crouched or aiming shooter holds it better
  var k = def.recoil * 0.011 * (this.crouching ? 0.8 : 1) * M.lerp(1, 0.75, this.ads);
  this.kick = Math.min(0.09, this.kick + k);
  this.yaw = M.wrapAngle(this.yaw + k * M.rand(-0.25, 0.25));
};

/** Staggered: the view and the aim swim. The offset is added to the look angles and taken back again. */
Actor.prototype._stagger = function (dt) {
  if (this.stun <= 0 && !this.swayA) return;
  if (this.stun > 0) this.stun -= dt;
  this.swayA = this.stun > 0 ? M.damp(this.swayA, Math.min(1, this.stun), 8, dt) : (this.swayA > 0.01 ? M.damp(this.swayA, 0, 6, dt) : 0);
  this.swayT += dt;
  var x = Math.sin(this.swayT * 3.1) * 0.075 * this.swayA, y = Math.sin(this.swayT * 4.3 + 1) * 0.045 * this.swayA;
  this.yaw = M.wrapAngle(this.yaw + x - this.swayX); this.pitch = M.clamp(this.pitch + y - this.swayY, -1.45, 1.45);
  this.swayX = x; this.swayY = y;
};

/* ------------------------------------------------------------ hit volumes */

/** Ray against a capsule from a to b: distance or -1; 0 from inside when it goes deeper. The direction must be normalised. */
function rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r) {
  var ux = bx - ax, uy = by - ay, uz = bz - az, px = ox - ax, py = oy - ay, pz = oz - az;
  var uu = ux * ux + uy * uy + uz * uz, ud = ux * dx + uy * dy + uz * dz, up = ux * px + uy * py + uz * pz;
  var dp = dx * px + dy * py + dz * pz, pp = px * px + py * py + pz * pz, s = up <= 0 ? 0 : (up >= uu ? 1 : up / uu);
  if (pp - s * (2 * up - s * uu) < r * r) return dp - s * ud < 0 ? 0 : -1;
  var a = uu - ud * ud, b = uu * dp - up * ud, c = uu * pp - up * up - r * r * uu, h = b * b - a * c, y = up;
  if (a > 1e-9 * uu) {
    if (h < 0) return -1;
    var t = (-b - Math.sqrt(h)) / a;
    y = up + t * ud;
    if (y > 0 && y < uu) return t;
  } else y = ud > 0 ? -1 : uu + 1;                                    // along the axis: only the near cap counts
  if (y >= uu) { px = ox - bx; py = oy - by; pz = oz - bz; }
  b = dx * px + dy * py + dz * pz;
  h = b * b - (px * px + py * py + pz * pz) + r * r;
  return h < 0 ? -1 : -b - Math.sqrt(h);
}

/** Points of a body in actor.bones, three numbers each, left before right. The first seven come from the drawn figure. */
var JOINTS = ['head', 'chest', 'hips', 'footL', 'footR', 'handL', 'handR'];
var HEAD = 0, CHEST = 3, HIPS = 6, FOOT = 9, HAND = 15, KNEE = 21, HIP = 27, ARM = 33, POINTS = 39;

/** Capsules between them: from, to, radius, zone (0 torso, 1 head, 2 arms and legs); a person 1.78 m tall and 0.46 m across the shoulders. */
var SHAPE = [
  HEAD, HEAD, 0.122, 1, HIPS, CHEST, 0.195, 0, ARM, ARM + 3, 0.095, 2,
  HIP, KNEE, 0.115, 2, KNEE, FOOT, 0.085, 2, HIP + 3, KNEE + 3, 0.115, 2, KNEE + 3, FOOT + 3, 0.085, 2,
  ARM, HAND, 0.06, 2, ARM + 3, HAND + 3, 0.06, 2
];
var FOREARMS = 28;                                                    // raised arms do not shield the body: they count when the rest is missed

/** The seven joints [right, up, forwards] of the usual poses, as the drawn figure holds them. */
var STAND = [0, 1.62, 0.12, 0, 1.26, 0.02, 0, 0.93, 0, -0.1, 0, 0.2, 0.1, 0, -0.16, 0.02, 1.3, 0.47, 0.1, 1.26, 0.22];
var CROUCH = [0.02, 1.07, 0.23, 0.01, 0.76, 0.07, 0, 0.47, -0.03, -0.14, 0, 0.38, 0.16, 0, -0.17, 0.1, 0.8, 0.53, 0.11, 0.76, 0.3];
var SLIDE = [-0.18, 0.8, -0.22, -0.14, 0.43, -0.22, -0.03, 0.15, -0.11, 0.1, 0.04, 0.29, 0.16, 0.11, 0.82, -0.1, 0.48, 0.2, -0.08, 0.43, -0.06];

/** Knee of a leg of two equal bones; an ankle that is out of reach is drawn in. */
function bend(B, h, k, f, fx, fz) {
  var x = B[f] - B[h], y = B[f + 1] - B[h + 1], z = B[f + 2] - B[h + 2], d = M.len(x, y, z) || 1e-3, q, e, nx, ny, nz;
  if (d > 0.87) { q = 0.87 / d; x *= q; y *= q; z *= q; d = 0.87; B[f] = B[h] + x; B[f + 1] = B[h + 1] + y; B[f + 2] = B[h + 2] + z; }
  q = (x * fx + y * 0.6 + z * fz) / (d * d); nx = fx - x * q; ny = 0.6 - y * q; nz = fz - z * q;            // forwards and up, square to the leg
  e = Math.sqrt(Math.max(0, 0.189 - d * d / 4)) / (M.len(nx, ny, nz) || 1);
  B[k] = B[h] + x / 2 + nx * e; B[k + 1] = B[h + 1] + y / 2 + ny * e; B[k + 2] = B[h + 2] + z / 2 + nz * e;
}

/**
 * Where head, trunk and limbs are, relative to the feet and in world directions. Called once a frame after the figure has
 * been animated, so that what is seen is what is hit; while there is no figure, the stance has to do.
 */
Actor.prototype.readBody = function () {
  var B = this.bones, v = this.view, k, i, j, o, I, q = _p, s = Math.sin(this.yaw), c = Math.cos(this.yaw), x, y, z, real = false;
  if (v && this.paper) v = v.ghost;
  k = v && v.kit;
  if (k && k.owner === v && k.anim && k.I) {
    for (i = 0, I = k.I; i < 7; i++) { j = i * 3; k.anim.socket(JOINTS[i], q, I); B[j] = q[0] - I.x; B[j + 1] = q[1] - I.y - this.stepUp; B[j + 2] = q[2] - I.z; }
    real = B[HEAD + 1] > B[HIPS + 1] + 0.2 && B[HEAD + 1] < 2.3 && B[HEAD] * B[HEAD] + B[HEAD + 2] * B[HEAD + 2] < 1;
  }
  if (!real) this._stance(B, s, c);
  x = B[CHEST] - B[HIPS]; y = B[CHEST + 1] - B[HIPS + 1]; z = B[CHEST + 2] - B[HIPS + 2];
  B[CHEST] += x * 0.28 - s * 0.04; B[CHEST + 1] += y * 0.28; B[CHEST + 2] += z * 0.28 - c * 0.04;            // up to the shoulders
  for (i = 0; i < 2; i++) {
    o = i * 3; j = i ? 1 : -1;
    B[HIP + o] = B[HIPS] + j * c * 0.105; B[HIP + o + 1] = B[HIPS + 1] - 0.03; B[HIP + o + 2] = B[HIPS + 2] - j * s * 0.105;
    B[ARM + o] = B[CHEST] + j * c * 0.18; B[ARM + o + 1] = B[CHEST + 1]; B[ARM + o + 2] = B[CHEST + 2] - j * s * 0.18;
    B[FOOT + o + 1] += 0.07;                                          // sole to ankle
    bend(B, HIP + o, KNEE + o, FOOT + o, -s, -c);
  }
  B[HIPS] += x * 0.15; B[HIPS + 1] += y * 0.15; B[HIPS + 2] += z * 0.15;
};

Actor.prototype._stance = function (B, s, c) {
  var P = this.sliding ? SLIDE : CROUCH, k = M.clamp01((EYE_STAND - this.eye) / (EYE_STAND - (this.sliding ? EYE_SLIDE : EYE_CROUCH)));
  var v = this.speed, lean = this.sliding ? 0 : 0.1 * M.clamp01((v - RUN) / 2), down = this.stepUp + this.landDip * 0.6, i, r, f, a, x, z;
  for (i = 0; i < 21; i += 3) {
    r = M.lerp(STAND[i], P[i], k); f = M.lerp(STAND[i + 2], P[i + 2], k) + (i === HEAD ? lean : (i === CHEST ? lean * 0.6 : 0));
    B[i] = r * c - f * s; B[i + 1] = M.lerp(STAND[i + 1], P[i + 1], k) - down; B[i + 2] = -r * s - f * c;
  }
  if (v < 0.5 || this.sliding) return;
  // the feet swing along the way with the gait
  a = Math.min(0.78, 0.34 + 0.06 * v) / v; x = this.vx * a; z = this.vz * a; a = this.walkPhase - 0.3;
  for (i = 0; i < 2; i++, a += Math.PI) {
    r = i ? 0.06 : -0.06; f = Math.cos(a);
    B[FOOT + i * 3] = r * c + x * f; B[FOOT + i * 3 + 1] = Math.max(0, -Math.sin(a)) * 0.05 * v - down; B[FOOT + i * 3 + 2] = -r * s + z * f;
  }
};

/** Centre of the head or of the trunk in the world: what others look at and aim at. */
Actor.prototype.spot = function (head, out) {
  var B = this.bones, i = head ? HEAD : HIPS, j = head ? HEAD : CHEST;
  out[0] = this.x + (B[i] + B[j]) * 0.5; out[1] = this.y + (B[i + 1] + B[j + 1]) * 0.5; out[2] = this.z + (B[i + 2] + B[j + 2]) * 0.5;
  return out;
};

/**
 * Ray against a courier: distance or -1. Sets Actor.hitHead and Actor.hitZone (0 torso, 1 head, 2 arms and legs).
 * `fat` widens everything (gentle help for touch aiming).
 */
Actor.rayBody = function (a, ox, oy, oz, dx, dy, dz, maxT, fat) {
  var B = a.bones, best = maxT, zone = -1, i, p, q, t, r = 1.25 + (fat = fat || 0);
  ox -= a.x; oy -= a.y; oz -= a.z;
  // cheap rejection: a sphere around the whole body
  p = a.eye * 0.55 - oy; t = -ox * dx + p * dy - oz * dz;
  if (ox * ox + p * p + oz * oz - (t > 0 ? t * t : 0) > r * r) return -1;
  for (i = 0; i < SHAPE.length && !(i === FOREARMS && zone >= 0); i += 4) {
    p = SHAPE[i]; q = SHAPE[i + 1];
    t = rayCapsule(ox, oy, oz, dx, dy, dz, B[p], B[p + 1], B[p + 2], B[q], B[q + 1], B[q + 2], SHAPE[i + 2] + fat);
    if (t >= 0 && t < best) { best = t; zone = SHAPE[i + 3]; }
  }
  Actor.hitHead = zone === 1; Actor.hitZone = zone;
  return zone < 0 ? -1 : best;
};
Actor.hitHead = false; Actor.hitZone = 0;
Actor.rayCapsule = rayCapsule;

Actor.prototype.rayHit = function (ox, oy, oz, dx, dy, dz, maxT, fat) { return Actor.rayBody(this, ox, oy, oz, dx, dy, dz, maxT, fat); };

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
