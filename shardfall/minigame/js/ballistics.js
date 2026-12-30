'use strict';
/**
 * Ballistics: every dart, ball, rocket and thrown thing is a body that flies through the court under gravity
 * and drag, and is swept against walls, water, cloth, hanging props and couriers, so nothing is ever skipped.
 *
 * Sights: a shot leaves the barrel SIGHT metres below the eye, tilted up so that it crosses the line of sight
 * at ZERO metres. table()/aim() tell bots and the touch aim help how long a shot takes and how far it falls.
 * Projectiles are pooled; nothing is allocated while shooting.
 */
var M = require('./math');
var m4 = M.m4;
var Actor = require('./actor');
var Audio = require('./audio');
var Greybox = require('./greybox');
var World = require('./world').World;

var G = 9.81, ZERO = 15, SIGHT = 0.07, FAR = 60;
var BULLET = 0, ROCKET = 1, THROWN = 2;
var GRAZE = Math.sin(22 * M.DEG);             // flatter than this a projectile glances off hard surfaces
var FLAT = 0.2;                               // thrown things: flattest angle (sine) for which a contact is solved exactly
var WATER_DRAG = 800;                         // water is that much denser than air
var HARD = { stone: 1, sandstone: 1, bronze: 1, ceramic: 1 };
/** thrown things: [bounce, sliding loss per bounce, rolling resistance] per surface; a bundle of tubes does not roll like a ball */
var BOUNCE = {
  stone: [0.36, 0.22, 0.28], sandstone: [0.32, 0.26, 0.34], wood: [0.42, 0.2, 0.26], bronze: [0.45, 0.15, 0.24], ceramic: [0.4, 0.2, 0.26], plaster: [0.28, 0.3, 0.32],
  snow: [0.08, 0.55, 0.9], sand: [0.1, 0.5, 0.8], moss: [0.14, 0.45, 0.6], gravel: [0.16, 0.45, 0.65], leaf: [0.18, 0.45, 0.6], cloth: [0.08, 0.5, 0.6], paper: [0.2, 0.3, 0.4]
};

var SOFT = { snow: 1, sand: 1, moss: 1 };      // floors, see tread in combat.js

/** Lasting sounds of things in the air: first part of the id, name, volume, radius in metres. */
var HUM = { comet: ['rocket', 'rocket_loop', 0.9, 22], frag: ['fuse', 'fuse_loop', 0.8, 12] };

var shots = 0;

function Shot() {
  this.num = shots++;                           // two that fly at the same time never share a sound
  this.type = BULLET; this.def = null; this.owner = null;
  this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
  this.dx = 0; this.dy = 0; this.dz = 0;        // displacement of the current step
  this.k = 0; this.t = 0; this.life = 0; this.s = 0;   // drag, age, time limit, distance flown
  this.ox = 0; this.oy = 0; this.oz = 0;        // where the eye sees it leave the barrel, relative to the true path
  this.glances = 0; this.wet = false; this.heard = false; this.roll = false; this.spin = 0; this.wob = 0;
  this.past = null;                             // paper lantern it has flown through
  this.mesh = null; this.hit = null; this.vat = null;  // thrown things: mesh, last body touched, vat they swim in
  this.hum = null; this.loop = ''; this.tick = 0;      // lasting sound and its id; metres to the next knock of what rolls
  this.mul = 1; this.soft = ''; this.seek = null; this.bend = 0;       // folds of the Crossing: weight, kind of damage, whom it follows and how sharply (radians a metre)
}

function Ballistics(match) {
  this.m = match;
  this.live = [];                               // flying now
  this.pool = [];
  this.windX = this.windZ = undefined;          // crosswind of the rules in m/s; undefined in still air (leaves and cloth have a breeze of their own)
  this.back = this.part = this.to = this.on = 1;    // shares of the frame, see update() and _fly()
  this.mat = m4.create();
  this.at = [0, 0, 0];
}

/** How the floor answers a thrown thing p that lies on solid i or falls on it: the snow, sand, moss or gravel on top counts, see lying() in combat.js. */
function under(g, i, p) {
  var s = i >= 0 ? g.world.surf[i] : 'stone';
  return BOUNCE[g.lying ? g.lying(s, p.x, p.y, p.z) : s] || BOUNCE.stone;
}

/* ------------------------------------------------------------- equations */

/** One time step: drag against the air, gravity, thrust. Displacement goes to dx, dy, dz; the velocity is updated. */
function step(p, dt, wx, wz) {
  var ax = 0, ay = 0, az = 0, h;
  if (p.type === ROCKET && p.t < p.def.burn) {  // the motor pushes along the body, which the tail keeps in line with the path
    h = p.def.thrust / (Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1);
    ax = p.vx * h; ay = p.vy * h; az = p.vz * h;
  }
  var rx = p.vx - wx, ry = p.vy, rz = p.vz - wz, u = p.k * Math.sqrt(rx * rx + ry * ry + rz * rz) * dt;
  var f = 1 / (1 + u), s = u > 1e-3 ? Math.log(1 + u) / u : 1 - u / 2;
  ay -= G;
  p.dx = (wx + rx * s) * dt + 0.5 * ax * dt * dt; p.dy = ry * s * dt + 0.5 * ay * dt * dt; p.dz = (wz + rz * s) * dt + 0.5 * az * dt * dt;
  p.vx = wx + rx * f + ax * dt; p.vy = ry * f + ay * dt; p.vz = wz + rz * f + az * dt;
}

var tables = {}, _s = new Shot();

/**
 * Flight table of a weapon: time[d] and drop[d] (metres below the line of the barrel, fired level) for d = 0..60 m,
 * tilt of the barrel against the line of sight = zh + zg * cos(pitch).
 */
function table(def) {
  var T = tables[def.id];
  if (T) return T;
  T = tables[def.id] = { time: new Float32Array(FAR + 1), drop: new Float32Array(FAR + 1), speed: new Float32Array(FAR + 1), zh: SIGHT / ZERO, zg: 0 };
  var p = _s, dt = 1 / 240, d = 1, x, y, t, v;
  p.type = def.kind === 'launcher' ? ROCKET : BULLET; p.def = def; p.k = def.k; p.t = 0;
  p.x = 0; p.y = 0; p.z = 0; p.vx = def.v0; p.vy = 0; p.vz = 0;
  T.speed[0] = def.v0;
  while (d <= FAR && p.t < 6) {
    x = p.x; y = p.y; t = p.t;
    step(p, dt, 0, 0);
    p.x += p.dx; p.y += p.dy; p.t += dt;
    v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    while (d <= FAR && p.x >= d) { var f = (d - x) / (p.x - x); T.time[d] = t + dt * f; T.drop[d] = -(y + (p.y - y) * f); T.speed[d] = v; d++; }
  }
  for (; d <= FAR; d++) { T.time[d] = T.time[d - 1] + 0.1; T.drop[d] = T.drop[d - 1] + 1; T.speed[d] = T.speed[d - 1]; }
  T.zg = T.drop[ZERO] / ZERO;
  return T;
}

function look(a, d) {
  if (d >= FAR) return a[FAR];
  var i = Math.floor(d);
  return a[i] + (a[i + 1] - a[i]) * (d - i);
}

/** Seconds a shot needs for d metres. */
function flight(def, d) { return look(table(def).time, d); }

/** How far below the line of sight a shot passes at d metres (negative: above it). */
function below(def, d, pitch) {
  var T = table(def), c = Math.cos(pitch || 0);
  return SIGHT + look(T.drop, d) * c - d * (T.zh + T.zg * c);
}

/**
 * Where to look so that a shot from the eye (ex, ey, ez) meets a point that moves with (vx, vy, vz).
 * out = [yaw, pitch, seconds of flight].
 */
function aim(def, ex, ey, ez, tx, ty, tz, vx, vy, vz, out) {
  var dx = tx - ex, dy = ty - ey, dz = tz - ez, d = Math.sqrt(dx * dx + dy * dy + dz * dz), t = 0;
  for (var i = 0; i < 3; i++) {
    t = flight(def, d);
    dx = tx + vx * t - ex; dy = ty + vy * t - ey; dz = tz + vz * t - ez;
    d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  out[0] = M.yawTo(dx, dz);
  out[1] = M.pitchTo(dx, dy, dz);
  out[1] += below(def, d, out[1]) / Math.max(1, d);
  out[2] = t;
  return out;
}

/** Distance at which a thrown thing comes down through height dy. */
function lands(def, pitch, dy) {
  var p = _s, dt = 1 / 40, x, y;
  p.type = THROWN; p.def = def; p.k = def.k;
  p.x = 0; p.y = 0; p.z = 0; p.vx = Math.cos(pitch) * def.v0; p.vy = Math.sin(pitch) * def.v0; p.vz = 0;
  for (var i = 0; i < 160; i++) {
    x = p.x; y = p.y;
    step(p, dt, 0, 0);
    p.x += p.dx; p.y += p.dy;
    if (p.vy < 0 && p.y <= dy) return y > dy ? x + (p.x - x) * (y - dy) / (y - p.y) : x;
  }
  return x;
}

/**
 * Pitch to throw something so that it comes down `dist` metres away and dy higher than the hand; the low arc, or the
 * high one. The drag-free answer is corrected with test flights. Returns false when it is out of reach.
 */
function lob(def, dist, dy, high) {
  var v2 = def.v0 * def.v0, d = dist, a = 0;
  for (var i = 0; i < 4; i++) {
    var q = v2 * v2 - G * (G * d * d + 2 * dy * v2);
    if (q < 0 || d < 0.1) return false;
    a = Math.atan((v2 + (high ? 1 : -1) * Math.sqrt(q)) / (G * d));
    d += dist - lands(def, a, dy);                                 // aim that much further (or shorter)
  }
  return a;
}

/* --------------------------------------------------------------- launching */

Ballistics.prototype.clear = function () {
  while (this.live.length) this._free(this.live.length - 1);
};

Ballistics.prototype._free = function (i) {
  var L = this.live, p = L[i];
  if (p.hum && Audio.loopStop) Audio.loopStop(p.loop);
  p.owner = null; p.hit = null; p.past = null; p.vat = null; p.seek = null;
  L[i] = L[L.length - 1]; L.length--;
  this.pool.push(p);
};

Ballistics.prototype._new = function (type, owner, def, x, y, z, vx, vy, vz) {
  var p = this.pool.pop() || new Shot();
  p.type = type; p.def = def; p.owner = owner;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
  p.k = def.k; p.t = 0; p.s = 0; p.life = 4;
  p.ox = 0; p.oy = 0; p.oz = 0;
  p.glances = 0; p.wet = false; p.heard = false; p.roll = false; p.spin = Math.random() * 6; p.wob = Math.random() * 6;
  p.mesh = null;
  p.mul = 1; p.soft = ''; p.seek = null; p.bend = 0; p.told = false;
  p.hum = HUM[def.id] || null;
  if (p.hum) p.loop = p.hum[0] + p.num;
  this.live.push(p);
  return p;
};

/**
 * Fire along a line of sight from the eye. (dx, dy, dz) is the direction the shooter aims in, spread included;
 * muz = where the barrel is seen to end.
 */
Ballistics.prototype.fire = function (owner, def, ex, ey, ez, dx, dy, dz, muz) {
  var T = table(def), h = Math.sqrt(dx * dx + dz * dz), a = T.zh + T.zg * h, c = Math.cos(a), s = Math.sin(a), v = def.v0;
  // up = perpendicular to the direction in the vertical plane
  var ux = h > 1e-4 ? -dx * dy / h : 0, uy = h, uz = h > 1e-4 ? -dz * dy / h : -1;
  var p = this._new(def.kind === 'launcher' ? ROCKET : BULLET, owner, def, ex - ux * SIGHT, ey - uy * SIGHT, ez - uz * SIGHT,
    (dx * c + ux * s) * v, (dy * c + uy * s) * v, (dz * c + uz * s) * v);
  if (muz) { p.ox = muz[0] - p.x; p.oy = muz[1] - p.y; p.oz = muz[2] - p.z; }
  if (p.type === ROCKET) p.life = 3;
  return p;
};

var HAND = 0.25, LEFT = 0.15;                 // where a throw starts: metres in front of the eyes and beside them, still within the body (a wall may be there)

/** Throw a utility with the left hand; part of the runner's speed goes with it. hand = where the hand is seen. */
Ballistics.prototype.toss = function (a, def, pitch, mesh, hand) {
  var c = Math.cos(pitch), sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), v = def.v0;
  var p = this._new(THROWN, a, def, a.x - sy * HAND - cy * LEFT, a.eyeY() - 0.08, a.z - cy * HAND + sy * LEFT,
    -sy * c * v + a.vx * 0.5, Math.sin(pitch) * v + Math.max(0, a.vy) * 0.5, -cy * c * v + a.vz * 0.5);
  if (hand) { p.ox = hand[0] - p.x; p.oy = hand[1] - p.y; p.oz = hand[2] - p.z; }
  p.life = def.fuse; p.mesh = mesh; p.spin = 0;              // upright, as the hand held it
  return p;
};

/* ------------------------------------------------------------------ flight */

Ballistics.prototype.update = function (dt) {
  if (dt <= 0) return;
  var n = Math.ceil(dt / 0.0168), h = dt / n, i, j, p, L = this.live;
  for (j = 0; j < n; j++) {
    this.back = 1 - j / n; this.part = 1 / n;    // which part of the frame this step covers: couriers have already moved
    for (i = L.length - 1; i >= 0; i--) {
      p = L[i];
      if (!(p.type === THROWN ? this._tumble(p, h) : this._fly(p, h))) this._free(i);
    }
  }
  for (i = 0; i < L.length; i++) this._trail(L[i], dt);
};

/** Move a dart, ball or rocket through one step. Returns false when it is gone. */
Ballistics.prototype._fly = function (p, dt) {
  var g = this.m, w = g.world, left = dt, e;
  if (p.type === ROCKET) this._wobble(p, dt);
  if (p.seek) this._steer(p, dt);
  for (e = 0; e < 6 && left > 1e-6; e++) {
    var vx = p.vx, vy = p.vy, vz = p.vz;
    step(p, left, this.windX || 0, this.windZ || 0);
    var len = Math.sqrt(p.dx * p.dx + p.dy * p.dy + p.dz * p.dz);
    if (len < 1e-6) break;
    var ux = p.dx / len, uy = p.dy / len, uz = p.dz / len, best = len, what = 0, t;
    /* what is in the way? 1 wall, 2 prop, 3 water, 4 courier, 5 paper double */
    this.to = this.back - this.part * (1 - left / dt); this.on = this.part * left / dt;       // couriers: way that is left at the beginning, way they go meanwhile
    t = w.raycast(p.x, p.y, p.z, ux, uy, uz, len, World.PLAYER);
    var nx = w.hitN[0], ny = w.hitN[1], nz = w.hitN[2], wall = w.hitI, target = null, head = false, zone = 0;
    if (t >= 0) { best = t; what = 1; }
    if (g.props) {
      t = g.props.sweep(p.x, p.y, p.z, ux, uy, uz, best, p.past);
      if (t >= 0) { best = t; what = 2; nx = g.props.hitN[0]; ny = g.props.hitN[1]; nz = g.props.hitN[2]; }
    }
    if (!p.wet && uy < 0 && w.water.length) {
      t = this._waterline(w, p, ux, uy, uz, best);
      if (t >= 0) { best = t; what = 3; }
    }
    for (var i = 0; i < g.actors.length; i++) {
      var o = g.actors[i];
      if (o.team === p.owner.team) continue;
      if (o.echo) {
        t = this._sweepBody(p, o.echo, len, best);
        if (t >= 0) { best = t; what = 5; target = o; }
      }
      if (!o.alive) continue;
      t = this._sweepBody(p, o, len, best);
      if (t >= 0) { best = t; what = 4; target = o; head = Actor.hitHead; zone = Actor.hitZone; }
    }
    if (g.sweepCrane(p.x, p.y, p.z, ux, uy, uz, best) >= 0) g.takeCrane(p.owner, true);           // paper does not stop anything
    this._whiz(p, ux, uy, uz, best);
    p.x += ux * best; p.y += uy * best; p.z += uz * best;
    p.s += best;
    p.t += left * best / len;
    if (!what) break;
    t = best / len; left *= 1 - t;                                // velocity at that moment, not at the end of the step
    p.vx = vx + (p.vx - vx) * t; p.vy = vy + (p.vy - vy) * t; p.vz = vz + (p.vz - vz) * t;
    if (what === 4) return this._hitBody(p, target, head, zone, ux, uy, uz);
    if (what === 5) { if (this._hitEcho(p, target, ux, uz)) return false; continue; }        // it is torn and gone, the dart flies on
    if (what === 3) { if (!this._hitWater(p, ux, uy, uz)) return false; continue; }
    if (what === 2) { if (!this._hitProp(p, nx, ny, nz, ux, uy, uz)) return false; continue; }
    if (w.flag[wall] & World.SOFT) {
      // cloth lets a dart through, swings, and costs it a little energy
      this._slow(p, 0.985);
      if (g.props) g.props.brush(wall, p.x, p.y, p.z, p.def.mass * p.vx, p.def.mass * p.vz);
      g.fx.surfaceHit('cloth', p.x, p.y, p.z, nx, ny, nz, ux, uy, uz, this._energy(p));
      Audio.play3d('hit_cloth', p.x, p.y, p.z, 0.6);
      p.x += ux * 0.002; p.y += uy * 0.002; p.z += uz * 0.002;
      continue;
    }
    if (!this._hitWall(p, w.surf[wall], wall, nx, ny, nz, ux, uy, uz)) return false;
  }
  if (p.t > p.life || p.y < -4 || p.x > 60 || p.x < -60 || p.z > 60 || p.z < -60) {
    if (p.type === ROCKET && p.y > -4) g.explode(p.x, p.y, p.z, p.def, p.owner, p.mul);
    return false;
  }
  return !(p.wet && p.vx * p.vx + p.vy * p.vy + p.vz * p.vz < 9);          // spent in the water
};

function kinetic(p) { return 0.5 * p.def.mass * (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz); }
Ballistics.prototype._energy = kinetic;
Ballistics.prototype._slow = function (p, f) { p.vx *= f; p.vy *= f; p.vz *= f; };

/** Paper rockets flutter while the motor burns. */
Ballistics.prototype._wobble = function (p, dt) {
  if (p.t > p.def.burn || p.t < 0.06) return;
  p.wob += dt * 23;
  var a = 0.3 * dt * Math.cos(p.wob), b = 0.2 * dt * Math.sin(p.wob * 1.3), vx = p.vx, vz = p.vz;
  p.vx = vx - vz * a; p.vz = vz + vx * a; p.vy += b * Math.sqrt(vx * vx + vz * vz);
};

/** The crosswind of an omen is over. */
Ballistics.prototype.calm = function () { this.windX = this.windZ = undefined; };

/** A dart with the fold Curving Flight turns towards the one it follows, a little with every metre, and flies on straight once it is past him. */
Ballistics.prototype._steer = function (p, dt) {
  var o = p.seek, v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz), at = this.at, d, c, a, k;
  if (!o.alive || v < 8) { p.seek = null; return; }
  o.spot(false, at);
  at[0] -= p.x; at[1] -= p.y; at[2] -= p.z; d = Math.sqrt(at[0] * at[0] + at[1] * at[1] + at[2] * at[2]) || 1;
  c = (at[0] * p.vx + at[1] * p.vy + at[2] * p.vz) / (d * v);
  if (c < 0.3 || d < 0.7) { p.seek = null; return; }
  a = Math.acos(Math.min(1, c));
  if (a < 0.002) return;
  k = Math.min(1, p.bend * v * dt / a);
  p.vx += (at[0] / d * v - p.vx) * k; p.vy += (at[1] / d * v - p.vy) * k; p.vz += (at[2] / d * v - p.vz) * k;
  k = v / (Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1); p.vx *= k; p.vy *= k; p.vz *= k;
};

/** Distance along the ray to a water surface within maxT, or -1. */
Ballistics.prototype._waterline = function (w, p, ux, uy, uz, maxT) {
  for (var i = 0; i < w.water.length; i++) {
    var v = w.water[i];
    if (p.y < v.y) continue;
    var t = (v.y - p.y) / uy, x = p.x + ux * t, z = p.z + uz * t;
    if (t < maxT && x > v.min[0] && x < v.max[0] && z > v.min[1] && z < v.max[1]) return t;
  }
  return -1;
};

/** Sweep against a moving courier: both paths are straight during the step, so look at it from the courier's place. */
Ballistics.prototype._sweepBody = function (p, o, len, maxT) {
  var mx = (o.x - o.px) * this.to, my = (o.y - o.py) * this.to, mz = (o.z - o.pz) * this.to, q = this.on / this.to;
  var dx = p.dx - mx * q, dy = p.dy - my * q, dz = p.dz - mz * q, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (l < 1e-6) return -1;
  var fat = p.owner.isPlayer && this.m.aimHelp ? 0.05 : 0;
  var t = Actor.rayBody(o, p.x + mx, p.y + my, p.z + mz, dx / l, dy / l, dz / l, maxT / len * l, fat);
  return t < 0 ? -1 : t / l * len;
};

/** An enemy projectile passes close to the head of the local player. */
Ballistics.prototype._whiz = function (p, ux, uy, uz, len) {
  var a = this.m.player;
  if (p.heard || !a.alive || p.owner.team === a.team) return;
  var dx = a.x - p.x, dy = a.eyeY() - p.y, dz = a.z - p.z, t = dx * ux + dy * uy + dz * uz;
  if (t < 0 || t > len || dx * dx + dy * dy + dz * dz - t * t > 1.44) return;
  p.heard = true;
  var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
  if (v < 30) return;
  // fly = it travels on from the closest point and really passes the ear
  dx = p.x + ux * t; dy = p.y + uy * t; dz = p.z + uz * t; t = M.clamp(0.7 + v / 300, 0.75, 1.5);
  if (Audio.fly) Audio.fly('whiz', dx, dy, dz, p.vx, p.vy, p.vz, 0.8, t); else Audio.play3d('whiz', dx, dy, dz, 0.8, t);
};

/* -------------------------------------------------------------- collisions */

function loud(e) { return Math.min(1.2, 0.3 + 0.24 * Math.log(1 + e) / Math.LN10); }

/** A blow with e joules on a surface sounds from the air in front of it, so that the wall counts for whoever is behind it and for nobody else. */
function knock(name, p, nx, ny, nz, e) { Audio.play3d(name, p.x + nx * 0.1, p.y + ny * 0.1, p.z + nz * 0.1, loud(e), M.rand(0.94, 1.06)); }

/** Meets a wall: stand in soft material, glance off hard material at a flat angle, or break. True = flies on. */
Ballistics.prototype._hitWall = function (p, surf, i, nx, ny, nz, ux, uy, uz) {
  var g = this.m, e = kinetic(p), w = g.world, v = ny > 0.5 ? vat(g, i) : null, into;
  if (g.coach && p.owner === g.player && p.type === BULLET && surf !== 'air' && g.coach.wall(p) && g.hud.covered) g.hud.covered();
  if (p.type === ROCKET) { g.explode(p.x + nx * 0.08, p.y + ny * 0.08, p.z + nz * 0.08, p.def, p.owner, p.mul); return false; }
  if (surf === 'air') return false;
  if (v && within(p, v)) {
    if (this._overRim(p, v, ux, uy, uz)) { this._dive(p, v.level, ux, uy, uz, e); return false; }
    nx = (v.x - p.x) / v.open; ny = 0; nz = (v.z - p.z) / v.open; p.glances = 2;       // it breaks on the wall behind
  }
  into = -(ux * nx + uy * ny + uz * nz);
  if (e > 1.5) {
    g.fx.surfaceHit(surf, p.x, p.y, p.z, nx, ny, nz, ux, uy, uz, e);
    knock('hit_' + (ny > 0.7 && g.lying ? g.lying(surf, p.x, p.y, p.z) : surf), p, nx, ny, nz, e);
  }
  if (HARD[surf] && into < GRAZE && p.glances < 2) return this._glance(p, nx, ny, nz);
  if (i >= 0 && w.role[i] === 'vat' && g.props) g.props.puncture(i, p.x, p.y, p.z, nx, ny, nz, e * into * into, p.def);
  if (p.def.dart && !HARD[surf]) g.fx.stick(p.def.id, p.x, p.y, p.z, ux, uy, uz);
  return false;
};

Ballistics.prototype._glance = function (p, nx, ny, nz) {
  var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz), vn = p.vx * nx + p.vy * ny + p.vz * nz;
  // three quarters of the speed along the surface remain, a third of the speed into it comes back out
  p.vx = (p.vx - vn * nx) * 0.75 - vn * 0.33 * nx; p.vy = (p.vy - vn * ny) * 0.75 - vn * 0.33 * ny; p.vz = (p.vz - vn * nz) * 0.75 - vn * 0.33 * nz;
  var s = v * 0.02;
  p.vx += M.rand(-s, s); p.vy += M.rand(-s, s); p.vz += M.rand(-s, s);
  vn = p.vx * nx + p.vy * ny + p.vz * nz;
  if (vn < 0.2) { p.vx += nx * (0.2 - vn); p.vy += ny * (0.2 - vn); p.vz += nz * (0.2 - vn); }
  p.x += nx * 0.004; p.y += ny * 0.004; p.z += nz * 0.004;
  p.glances++; p.heard = true; p.ox = p.oy = p.oz = 0;
  if (v > 40) Audio.play3d('ricochet', p.x, p.y, p.z, 0.6, M.rand(0.85, 1.2));
  return true;
};

/** The vat that solid i is, or null. */
function vat(g, i) {
  if (i < 0 || !g.props || g.world.role[i] !== 'vat') return null;
  for (var k = 0, V = g.props.vats; k < V.length; k++) if (V[k].i === i) return V[k];
  return null;
}

/** Over its opening, not over the rim? */
function within(p, v) { return (p.x - v.x) * (p.x - v.x) + (p.z - v.z) * (p.z - v.z) < v.open * v.open; }

/** A dart flies on from the opening of a vat: true when it reaches the dye, false when it is so flat that it meets the wall behind first. */
Ballistics.prototype._overRim = function (p, v, ux, uy, uz) {
  var x = p.x - v.x, z = p.z - v.z, a = ux * ux + uz * uz, b = x * ux + z * uz, t = (p.y - v.level) / Math.max(1e-3, -uy);
  var wall = a > 1e-9 ? (Math.sqrt(Math.max(0, b * b - a * (x * x + z * z - v.open * v.open))) - b) / a : 1e9, dye = t <= wall;
  if (!dye) t = wall;
  p.x += ux * t; p.y += uy * t; p.z += uz * t;
  return dye;
};

/** Splash of a projectile with e joules at the height y. */
Ballistics.prototype._dive = function (p, y, ux, uy, uz, e) {
  var g = this.m;
  g.fx.splash(p.x, y, p.z, Math.min(0.5, 0.05 + e * 0.0012));
  g.fx.surfaceHit('water', p.x, y, p.z, 0, 1, 0, ux, uy, uz, e);
  Audio.play3d('hit_water', p.x, y, p.z, loud(e) * 0.8);
};

Ballistics.prototype._hitWater = function (p, ux, uy, uz) {
  var g = this.m;
  this._dive(p, p.y, ux, uy, uz, kinetic(p));
  if (p.type === ROCKET) { g.explode(p.x, p.y + 0.05, p.z, p.def, p.owner, p.mul); return false; }
  if (-uy < 0.1 && p.glances < 2) return this._glance(p, 0, 1, 0);     // skips like a flat stone
  p.wet = true; p.k = p.def.k * WATER_DRAG; p.heard = true;
  p.y -= 0.002;
  return true;
};

/** Bell, gong, lantern or wheel: it takes the momentum and rings. */
Ballistics.prototype._hitProp = function (p, nx, ny, nz, ux, uy, uz) {
  var g = this.m, it = g.props.hitItem, m = p.def.mass, e = kinetic(p), thin = it.kind === 'lantern', q = thin ? 0.25 : 1;
  g.props.strike(it, p.x, p.y, p.z, p.vx * m * q, p.vy * m * q, p.vz * m * q);
  if (p.type === ROCKET) { g.explode(p.x + nx * 0.08, p.y + ny * 0.08, p.z + nz * 0.08, p.def, p.owner, p.mul); return false; }
  g.fx.surfaceHit(it.surf, p.x, p.y, p.z, nx, ny, nz, ux, uy, uz, e);
  if (thin) {                                                                // a paper lantern does not stop a dart
    this._slow(p, 0.86);
    p.past = it;
    Audio.play3d('hit_paper', p.x, p.y, p.z, 0.7);
    return true;
  }
  var into = -(ux * nx + uy * ny + uz * nz);
  if (it.surf === 'wood') { knock('hit_wood', p, nx, ny, nz, e); return false; }
  return into < GRAZE && p.glances < 2 && this._glance(p, nx, ny, nz);
};

Ballistics.prototype._hitBody = function (p, o, head, zone, ux, uy, uz) {
  var g = this.m, def = p.def;
  // an opening fan turns projectiles back to where its owner looks
  if (o.parryT > 0 && -(ux * -Math.sin(o.yaw) + uz * -Math.cos(o.yaw)) > 0.35) {
    var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) * 0.85, cp = Math.cos(o.pitch), r = M.rand(-0.012, 0.012);
    p.owner = o; p.heard = false; p.ox = p.oy = p.oz = 0; p.s = 9; p.seek = null;
    p.vx = -Math.sin(o.yaw + r) * cp * v; p.vy = Math.sin(o.pitch + 0.01) * v; p.vz = -Math.cos(o.yaw + r) * cp * v;
    // from in front of his chest, but no farther than his body keeps clear of the walls
    p.x = o.x - Math.sin(o.yaw) * 0.29; p.z = o.z - Math.cos(o.yaw) * 0.29; p.y = o.eyeY() - 0.1;
    g.onParry(o, p);
    return true;
  }
  if (p.type === ROCKET) {
    g.hold = true;                                                             // blow and blast are one: see explode()
    g.hitBody(o, p.owner, def, 1, 0, p.x, p.y, p.z, ux, uy, uz, p.mul, p.soft);
    g.explode(p.x - ux * 0.05, p.y - uy * 0.05, p.z - uz * 0.05, def, p.owner, p.mul);
    return false;
  }
  var q = (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) / (def.v0 * def.v0);
  g.hitBody(o, p.owner, def, q, head ? 1 : zone, p.x, p.y, p.z, ux, uy, uz, p.mul, p.soft);
  return false;
};

/** A paper double tears when it is hit; only a rocket goes off on it. */
Ballistics.prototype._hitEcho = function (p, o, ux, uz) {
  this.m.tearEcho(o, ux, uz);
  if (p.type !== ROCKET) { this._slow(p, 0.97); return false; }
  this.m.explode(p.x, p.y, p.z, p.def, p.owner, p.mul);
  return true;
};

/* ------------------------------------------------------------ thrown things */

/** Bundles and bells bounce, roll, float and drift until the fuse has burnt down. Returns false when it went off. */
Ballistics.prototype._tumble = function (p, dt) {
  var g = this.m, w = g.world, P = g.props, r = p.def.len, left = dt, e, t, n, v, B;
  p.t += dt;
  if (p.t >= p.life) { g.explode(p.x, p.vat ? w.y1[p.vat.i] : p.y + 0.05, p.z, p.def, p.owner, p.mul); return false; }            // out of a vat the blast goes upwards
  // the hand that is seen lets go of it beside its true path; it has joined that after three metres
  n = Math.exp(-10 * dt); p.ox *= n; p.oy *= n; p.oz *= n;
  if (p.vat) return this._swim(p, dt);
  var water = w.waterAt(p.x, p.z), sunk = water ? water.y - (p.y - r) : 0;
  if (sunk > 0) {
    // half the weight of the water it displaces: floats half under, brakes hard, drifts with the current
    if (!p.wet) { p.wet = true; g.fx.splash(p.x, water.y, p.z, 0.25); Audio.play3d('splash', p.x, water.y, p.z, 0.7); }
    v = Math.exp(-4 * dt);
    p.vx = water.flow[0] + (p.vx - water.flow[0]) * v; p.vz = water.flow[1] + (p.vz - water.flow[1]) * v; p.vy *= v;
    p.vy += 2 * G * Math.min(1, sunk / (2 * r)) * dt; p.roll = false;
  } else p.wet = false;
  if (p.roll) {
    // rolling: friction by surface until it drops off an edge
    t = w.support(p.x, p.z, 0.01, p.y);
    if (p.y - r - t > 0.03) p.roll = false;
    else if (this._sink(p, w.supI)) return true;
    else {
      B = under(g, w.supI, p);
      v = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
      n = v - B[2] * G * dt; p.vy = 0; p.y = t + r;
      if (n < 0.01) {                                                              // it lies still: what is left of the speed only keeps its heading
        if (v > 0.01) { p.vx *= 0.01 / v; p.vz *= 0.01 / v; }
        onSide(p, dt);
        return true;
      }
      p.vx *= n / v; p.vz *= n / v; p.spin += v / r * dt;
      if ((p.tick -= v * dt) < 0) { p.tick = 0.2 + 0.03 * v; this._clack(p, Math.min(0.3, 0.05 + 0.05 * v), w.supI >= 0 ? w.surf[w.supI] : 'stone', true); }
    }
  }
  // it tumbles through the air; slow or afloat it turns onto its side
  if (p.wet || (p.roll && v < 1.2)) onSide(p, dt); else if (!p.roll) p.spin += dt * 7;
  for (e = 0; e < 4 && left > 1e-6; e++) {
    step(p, left, (this.windX || 0) * 0.3, (this.windZ || 0) * 0.3);
    if (p.roll) { p.dy = 0; p.vy = 0; }
    var len = Math.sqrt(p.dx * p.dx + p.dy * p.dy + p.dz * p.dz);
    if (len < 1e-7) return true;
    /* what is in the way? 1 wall, 2 cloth, 3 prop */
    var ux = p.dx / len, uy = p.dy / len, uz = p.dz / len, go = len, what = 0, hit, nx = 0, ny = 0, nz = 0;
    t = w.raycast(p.x, p.y, p.z, ux, uy, uz, len + r / FLAT, World.PLAYER);
    hit = w.hitI;
    if (t >= 0 && (w.flag[hit] & World.SOFT)) { if (t < len) { go = t; what = 2; } }
    else if (t >= 0) {
      // the ball touches a surface r / into before its centre would get there
      nx = w.hitN[0]; ny = w.hitN[1]; nz = w.hitN[2];
      t = Math.max(0, t - r / Math.max(FLAT, -(ux * nx + uy * ny + uz * nz)));
      if (t < len) { go = t; what = 1; }
    }
    if (P && (t = P.sweep(p.x, p.y, p.z, ux, uy, uz, go + r)) >= 0) { go = Math.max(0, t - r); what = 3; nx = P.hitN[0]; ny = P.hitN[1]; nz = P.hitN[2]; }
    if (len > 0.01 && this._bump(p, ux, uy, uz, go)) return true;
    p.x += ux * go; p.y += uy * go; p.z += uz * go; p.s += go;
    if (!what) {
      // free flight; a very flat one, or one across an edge, may still have ended with its underside in the floor
      if (!p.roll && p.vy < 0 && (t = w.support(p.x, p.z, 0.02, p.y)) > p.y - r) { p.y = t + r; this._bounce(p, w.supI, w.surf[w.supI], 0, 1, 0); }
      return true;
    }
    left *= 1 - go / len;
    if (what === 2) {                                                              // cloth catches it; it drops at the hem
      if (P) P.brush(hit, p.x, p.y, p.z, p.vx * p.def.mass * 20, p.vz * p.def.mass * 20);
      p.x += ux * 0.01; p.y += uy * 0.01; p.z += uz * 0.01;
      p.vx *= 0.2; p.vz *= 0.2; p.vy *= 0.5;
      Audio.play3d('hit_cloth', p.x, p.y, p.z, 0.5);
      continue;
    }
    if (what === 3) {                                                              // bell, gong or lantern: takes what the thing loses
      B = p.def.mass; t = p.vx; n = p.vy; v = p.vz; hit = P.hitItem;
      this._bounce(p, -1, hit.surf, nx, ny, nz);
      P.strike(hit, p.x + ux * r, p.y + uy * r, p.z + uz * r, (t - p.vx) * B, (n - p.vy) * B, (v - p.vz) * B);
      continue;
    }
    this._bounce(p, hit, w.surf[hit], nx, ny, nz);
    if (p.roll || p.vat) return true;
  }
  return true;
};

/** Things are drawn with the heading of their speed: when that has turned round, from (vx, vz), the tilt changes sides and the thing itself keeps its attitude. */
function turned(p, vx, vz) { if (vx * p.vx + vz * p.vz < 0) p.spin = -p.spin; }

function onSide(p, dt) { p.spin += ((Math.floor(p.spin / Math.PI) + 0.5) * Math.PI - p.spin) * (1 - Math.exp(-9 * dt)); }

/** Change of velocity where a thrown thing touches solid i (-1: none of the court); slow ones start to roll. */
Ballistics.prototype._bounce = function (p, i, surf, nx, ny, nz) {
  var n = p.vx * nx + p.vy * ny + p.vz * nz, B = ny > 0.7 && i >= 0 ? under(this.m, i, p) : BOUNCE[surf] || BOUNCE.stone, q = 1 - B[1], x = p.vx, z = p.vz;
  if (n >= 0 || (ny > 0.5 && this._sink(p, i))) return;
  p.vx = (p.vx - n * nx) * q - n * B[0] * nx; p.vy = (p.vy - n * ny) * q - n * B[0] * ny; p.vz = (p.vz - n * nz) * q - n * B[0] * nz;
  turned(p, x, z);
  if (n < -1) this._clack(p, Math.min(1, 0.25 - n * 0.09), i < 0 ? '' : surf, ny > 0.7);
  if (ny > 0.7 && p.vy < 0.55) { p.roll = true; p.vy = 0; p.tick = 0.2; }
};

/** A bundle or a bell knocks on a surface ('': on a thing that rings itself): it clatters on hard ones, soft ones swallow that and answer with a crunch or a thud. */
Ballistics.prototype._clack = function (p, vol, surf, floor) {
  var g = this.m, on = surf && g.tread ? g.tread(surf, p.x, floor ? p.y : 99, p.z) : '', soft = SOFT[on];
  Audio.play3d(p.def.id === 'stun' ? 'lantern_hit' : 'bounce', p.x, p.y, p.z, soft ? vol * 0.35 : vol, M.rand(0.92, 1.08));
  if (on && (soft || vol > 0.3)) Audio.play3d('step_' + on, p.x, p.y, p.z, vol * (soft ? 0.8 : 0.45), M.rand(1.2, 1.35));
};

/** A thing over the opening of vat i drops into the dye. */
Ballistics.prototype._sink = function (p, i) {
  var v = vat(this.m, i);
  if (!v || !within(p, v)) return false;
  this._dive(p, v.level, 0, -1, 0, 40);
  p.vat = v; p.roll = false; p.vx *= 0.35; p.vz *= 0.35;
  return true;
};

/** Afloat in the dye of a vat: goes under, comes up again and bobs there until the fuse has burnt down. */
Ballistics.prototype._swim = function (p, dt) {
  var v = p.vat, q = Math.exp(-2.5 * dt), lim = v.open - p.def.len, dx, dz, d;
  p.vx *= q; p.vz *= q; p.vy += ((v.level - p.y) * 40 - p.vy * 5) * dt;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  dx = p.x - v.x; dz = p.z - v.z; d = Math.sqrt(dx * dx + dz * dz);
  if (d > lim) { p.x = v.x + dx / d * lim; p.z = v.z + dz / d * lim; p.vx *= -0.4; p.vz *= -0.4; p.spin = -p.spin; }
  onSide(p, dt);
  return true;
};

/** Does it meet a body within len? Then it drops to the ground. */
Ballistics.prototype._bump = function (p, ux, uy, uz, len) {
  if (p.roll) return false;
  var A = this.m.actors;
  for (var i = 0; i < A.length; i++) {
    var o = A[i];
    if (!o.alive || o === p.owner || o === p.hit) continue;
    var t = Actor.rayBody(o, p.x, p.y, p.z, ux, uy, uz, len, p.def.len);
    if (t < 0) continue;
    p.x += ux * t; p.y += uy * t; p.z += uz * t; p.s += t;
    p.hit = o;
    p.vx *= -0.15; p.vz *= -0.15; p.vy = Math.min(p.vy, 0) * 0.3; p.spin = -p.spin;
    Audio.play3d('flesh', p.x, p.y, p.z, 0.4);
    return true;
  }
  return false;
};

/* ------------------------------------------------------------------ drawing */

/** Where the eye sees a projectile: it leaves the barrel or the hand and joins its true path within 7 m (fx.js does the same). */
Ballistics.prototype.seen = function (p, out) {
  var k = p.s < 7 ? 1 - p.s / 7 : 0;
  k *= k;
  out[0] = p.x + p.ox * k; out[1] = p.y + p.oy * k; out[2] = p.z + p.oz * k;
  return out;
};

/** Sound and trace of what flies: motion blur of fast darts, smoke of rockets, the burning fuse. */
Ballistics.prototype._trail = function (p, dt) {
  var fx = this.m.fx, a = this.seen(p, this.at);
  if (p.hum && Audio.loop) {
    // when the motor has burnt out only the rush of the air is left
    var rush = p.type === ROCKET ? 1 - 0.65 * M.clamp01((p.t - p.def.burn) / 0.25) : 1;
    Audio.loop(p.loop, p.hum[1], a[0], a[1], a[2], p.hum[2] * rush, p.hum[3]);
  }
  if (fx.drawProjectiles) return;               // the effects draw their trails themselves
  if (p.type === BULLET) {
    if (p.wet) return;
    // one frame long: as far as the dart moves while the shutter is open
    var ball = !p.def.dart, s = ball ? 0.014 : 0.011;
    fx.spawn(a[0], a[1], a[2], p.vx, p.vy, p.vz, dt * 1.4, s, s, ball ? 0.95 : 0.86, ball ? 0.78 : 0.82, ball ? 0.55 : 0.74, 0.5, 0, 0, 2);
  } else if (p.type === ROCKET) {
    var burn = p.t < p.def.burn;
    fx.spawn(a[0], a[1], a[2], M.rand(-0.4, 0.4), M.rand(0, 0.5), M.rand(-0.4, 0.4), burn ? 0.9 : 0.5, 0.07, burn ? 0.42 : 0.2, 0.8, 0.78, 0.76, burn ? 0.5 : 0.25, -0.3, 1.5, 0);
    if (burn) {
      fx.spawn(a[0] - p.vx * 0.008, a[1] - p.vy * 0.008, a[2] - p.vz * 0.008, -p.vx * 0.12 + M.rand(-1, 1), -p.vy * 0.12 + M.rand(-1, 1), -p.vz * 0.12 + M.rand(-1, 1), 0.16, 0.05, 0.02, 1, 0.72, 0.36, 0.9, 6, 1, 3);
      fx.light(a[0], a[1], a[2], 4.5, [1, 0.62, 0.3], 0.7, dt * 1.5);
    }
  } else if (p.def.id === 'frag') {
    fx.spawn(a[0], a[1] + 0.12, a[2], M.rand(-0.8, 0.8), M.rand(0.4, 1.6), M.rand(-0.8, 0.8), 0.22, 0.016, 0.006, 1, 0.8, 0.45, 1, 5, 1, 3);
    if (Math.random() < 0.4) fx.spawn(a[0], a[1] + 0.14, a[2], 0, 0.5, 0, 0.7, 0.03, 0.14, 0.75, 0.75, 0.75, 0.3, -0.2, 1, 0);
  }
};

Ballistics.prototype.draw = function (r) {
  var L = this.live, m = this.mat, cam = this.m.cam.pos, n = 0;
  if (this.m.fx.drawProjectiles) { this.m.fx.drawProjectiles(r, L); return; }
  for (var i = 0; i < L.length; i++) {
    var p = L[i], a = this.seen(p, this.at), dx = a[0] - cam[0], dz = a[2] - cam[2];
    if (p.type === BULLET && (!p.def.dart || dx * dx + dz * dz > 900 || ++n > 14)) continue;      // balls are only seen as a streak
    m4.fromTranslation(m, a[0], a[1], a[2]);
    if (p.type === THROWN) {
      m4.rotateY(m, m, M.yawTo(p.vx, p.vz)); m4.rotateX(m, m, -p.spin);
      if (p.mesh) r.draw(p.mesh, m, 1, null, 0.4); else Greybox.put(r, '', p.def.id, m);
      continue;
    }
    m4.rotateY(m, m, M.yawTo(p.vx, p.vz)); m4.rotateX(m, m, M.pitchTo(p.vx, p.vy, p.vz));
    if (p.type === ROCKET) { m4.rotateZ(m, m, Math.sin(p.wob) * 0.25); Greybox.put(r, 'FirecrowRocket', 'rocket', m); }
    else { m4.rotateZ(m, m, p.t * 40 + p.spin); Greybox.put(r, 'SunDart', 'dart', m); }
  }
};

Ballistics.BULLET = BULLET; Ballistics.ROCKET = ROCKET; Ballistics.THROWN = THROWN;
Ballistics.ZERO = ZERO;
Ballistics.table = table; Ballistics.flight = flight; Ballistics.below = below; Ballistics.aim = aim; Ballistics.lob = lob; Ballistics.step = step;
Ballistics.reset = function () { tables = {}; };
module.exports = Ballistics;
