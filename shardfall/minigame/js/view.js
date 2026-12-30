'use strict';
/**
 * What the player sees of himself: camera feel, the weapon in his hands, his forearms, the scope.
 *
 * The simulation owns the eye height, the aim (yaw, pitch + kick), the step phase and every timer; this file only shows them.
 * The camera never turns on its own, so the crosshair is always the line of fire; everything else happens to the weapon.
 *
 * Every frame:  update(dt, p) -> applyCamera(cam, p), cam.update() -> drawViewmodel(r, cam, p, fx) -> r.render(...) -> drawOverlay(r)
 *
 * The weapon hangs at its right grip in VIEW space (camera at the origin, looking along -Z, metres). Its frame W is put together from
 *   place    hip or sights, changed by stance: sprinting, lowered, crouching, sliding, in front of a wall, wading
 *   motion   what inertia does: it comes after the view, stays behind the body, swings with the steps, takes the recoil
 *   action   keyed movement: drawing, loading, blows, throws, fidgets (tracks of viewposes.js)
 * The right palm is fixed to the socket GripR. The left palm follows a track of its own from stop to stop (grip, magazine, belt ...).
 * hands.js turns palms and finger poses into arms. Everything is built ahead of time, one thing per frame (_models); then nothing allocates.
 */
var M = require('./math');
var D = require('./data');
var Assets = require('./assets');
var Models = require('./models');
var H = require('./hands');
var V = require('./viewposes');

var m4 = M.m4, F = H.F, DEG = M.DEG, clamp = M.clamp, clamp01 = M.clamp01;
var BASE_FOV = 60 * DEG, VM_FOV = 56 * DEG, NEAR = 0.02, FAR = 8;
var GAS = 1370;                          // m/s: momentum of the powder gas per kilogram (arms.js)
var LEDGE = 0.46;                        // a lower "mantle" of the simulation is only a high step
var SINK = 2.1;                          // m/s: a paper figure of 2 g with 60 cm2 falls no faster in air
var LOW_PHASE = 0.55 * Math.PI;          // the body is lowest a quarter step after a foot has come down (the simulation plants at 0.3 PI)
var I = F.make();

/* springs: index of the value, its speed comes next */
var LOOKY = 0, LOOKP = 2, BX = 4, BY = 6, BZ = 8, KX = 10, KY = 12, KZ = 14, KP = 16, KW = 18, KR = 20, SPRINGS = 22;
var STANCES = ['sprint', 'low', 'crouch', 'slide', 'wall', 'wade'], SPRINT = 0, LOW = 1, CROUCH = 2, SLIDE = 3, WALL = 4, WADE = 5;

/** Exact step of x'' = -w^2 (x - to) - 2 z w x' for any dt, so frame spikes cannot blow it up. z <= 1. */
function spring(S, i, to, w, z, dt) {
  var x = S[i] - to, v = S[i + 1], a, b, e, c, s;
  if (z > 0.999) {
    e = Math.exp(-w * dt); a = (v + w * x) * dt;
    S[i] = to + (x + a) * e; S[i + 1] = (v - w * a) * e;
    return;
  }
  a = z * w; b = w * Math.sqrt(1 - z * z); e = Math.exp(-a * dt); c = Math.cos(b * dt) * e; s = Math.sin(b * dt) * e / b;
  S[i] = to + x * (c + a * s) + v * s;
  S[i + 1] = v * (c - a * s) - x * w * w * s;
}

/* ----------------------------------------------------- keyed movements */

/** Frame from [x, y, z, pitch, yaw, roll] (metres, degrees) starting at k[i]. */
function place(k, i) { return F.make(k[i], k[i + 1], k[i + 2], k[i + 3] * DEG, k[i + 4] * DEG, k[i + 5] * DEG); }

/** Movement of viewposes.js, compiled on first use: T length, wt/w weapon keys, lt/l stops of the left hand, rt/r of the right one. */
function move(d) { return d ? d.run || compile(d) : null; }
function compile(d) {
  var o = d.run = { T: d.t || 0, hit: d.hit || 0, wt: [], w: [], lt: [], l: [], rt: [], r: [], k: d.k || [], d: d }, i;
  for (i = 0; d.w && i < d.w.length; i++) { o.wt.push(d.w[i][0]); o.w.push(i ? F.near(place(d.w[i], 1), o.w[i - 1]) : place(d.w[i], 1)); }
  stops(d.l, o.lt, o.l, d.hold && held(d.hold)); stops(d.r, o.rt, o.r);
  o.ct = d.clip ? d.clip.map(function (q) { return q[0]; }) : null; o.c = d.clip ? d.clip.map(function (q) { return q[1]; }) : null;
  o.spin = (d.spin || []).map(function (q) {
    var l = Math.sqrt(q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return { n: q[0], ax: [q[1] / l, q[2] / l, q[3] / l], t: q[4].map(function (k) { return k[0]; }), a: q[4].map(function (k) { return k[1] * DEG; }) };
  });
  [o.wt, o.lt, o.rt].forEach(function (t) { if (t.length) o.T = Math.max(o.T, t[t.length - 1]); });
  return o;
}
/** Fingers of a hold: closed around the real model by view-fit.js, else the pose it was written for. */
function held(q) { return q.fit ? H.poseOf(q.fit.g) : fingers(q.f || 'pinch'); }

/** Stop: n station of the weapon, or f place in the view; s shift; g finger pose or name of the station it belongs to (null = that of the stop). */
function stops(L, t, out, own) {
  for (var i = 0; L && i < L.length; i++) {
    var q = L[i], s = typeof q[1] === 'string' ? q[1].split(':') : null, f = s ? V.PLACES[s[0]] : q[1];
    t.push(q[0]);
    out.push({ n: s && !f ? s[0] : '', f: f ? place(f, 0) : null, s: s && s[1] ? place(V.SHIFT[s[1]], 0) : null, g: q[2] === 'held' ? own : (q[2] ? V.FINGERS[q[2]] || q[2] : null) });
  }
}

/** Slope at a key between two neighbouring slopes: 0 where the direction turns, so a curve never swings beyond its keys. */
function slope(d0, d1, h0, h1) { return d0 * d1 > 0 ? 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1) : 0; }

/** Frame at time t between the keys b (time T[i]) and c; a (T[ia]) and d (T[id]) are their neighbours. Passes through keys without stopping. */
function curve(o, a, b, c, d, T, ia, ib, id, t) {
  var h = T[ib + 1] - T[ib], h0 = T[ib] - T[ia], h1 = T[id] - T[ib + 1], u = clamp01((t - T[ib]) / h), v = 1 - u, i, s, p, q;
  for (i = 0; i < 7; i++) {
    s = (c[i] - b[i]) / h;
    p = h0 > 0 ? slope((b[i] - a[i]) / h0, s, h0, h) : 0;
    q = h1 > 0 ? slope(s, (d[i] - c[i]) / h1, h, h1) : 0;
    o[i] = b[i] * v * v * (1 + 2 * u) + c[i] * u * u * (3 - 2 * u) + h * u * v * (p * v - q * u);
  }
  return F.norm(o);
}

/** Time in the model's clip for the time t of a movement: straight lines between the pairs of `clip`. */
function warp(m, t, dur) {
  var T = m.ct, i = 0;
  if (!T) return clamp01(t / m.T) * dur;
  while (i < T.length - 2 && T[i + 1] <= t) i++;
  return clamp(M.lerp(m.c[i], m.c[i + 1], clamp01((t - T[i]) / (T[i + 1] - T[i]))), 0, dur);
}

/** Value at time t of a list of keys, eased in and out between them. */
function key1(T, A, t) {
  var i = 0;
  while (i < T.length - 2 && T[i + 1] <= t) i++;
  return M.lerp(A[i], A[i + 1], M.smooth((t - T[i]) / (T[i + 1] - T[i])));
}

function sample(o, m, t) {
  var T = m.wt, K = m.w, n = T.length, i = 0;
  if (!n) return F.copy(o, I);
  while (i < n - 2 && T[i + 1] <= t) i++;
  var p = Math.max(0, i - 1), q = Math.min(n - 1, i + 2);
  return curve(o, K[p], K[i], K[i + 1], K[q], T, p, i, q, t);
}

/** Dies out what is left between the old and the new place when one movement replaces another. */
function Rest() { this.s = new Float64Array(8); this.q = F.make(); }
Rest.prototype.set = function (from, speed, to) {
  var s = this.s, i;
  F.inv(_x, to); F.mul(this.q, from, _x);
  for (i = 0; i < 3; i++) { s[i * 2] = from[i] - to[i]; s[i * 2 + 1] = speed[i]; this.q[i] = 0; }
  s[6] = 1; s[7] = 0;
};
Rest.prototype.apply = function (o, w, dt) {
  var s = this.s, i;
  if (s[6] === 0) return;
  for (i = 0; i < 8; i += 2) spring(s, i, 0, w, 1, dt);
  if (s[6] < 1e-4) { s[6] = 0; return; }
  o[0] += s[0]; o[1] += s[2]; o[2] += s[4];
  F.add(o, this.q, clamp01(s[6]));
};
Rest.prototype.stop = function () { this.s[6] = 0; };

/* -------------------------------------------- one weapon and its model */

/** Index of a node by socket or node name (upper and lower case alike), -1 when there is none. */
function find(md, names) {
  var i, k, n;
  if (!md || !names) return -1;
  if (typeof names === 'string') names = [names];
  for (k = 0; k < names.length; k++) {
    if (md.sock && md.sock[names[k]] !== undefined) return md.sock[names[k]];
    n = names[k].toLowerCase();
    for (i = 0; i < md.nodes.length; i++) if (md.nodes[i].name.toLowerCase() === n) return i;
  }
  return -1;
}
function clipOf(md, names) {
  if (typeof names === 'string') names = [names];
  for (var i = 0; md && names && i < names.length; i++) if (md.clips && md.clips[names[i]]) return md.clips[names[i]];
  return null;
}
function hasMesh(n) { return n.m && n.m.length > 0; }

function Kit(id) {
  var c = V.ARMS[id], s = V.STANCE[c.cls], d = D.WEAPONS[id] || {}, me = this;
  this.id = id; this.c = c;
  this.mass = d.arm || c.mass;
  var inertia = this.mass * c.len * c.len;
  this.turnW = 11.5 * Math.pow(inertia * 0.11 + 0.02, -0.12);        // how fast it comes after the view (rad/s of the spring)
  this.drag = 0.010 * Math.pow(inertia * 0.11 + 0.02, 0.3);          // seconds it stays behind a steady turn
  this.hip = place(c.hip, 0);
  this.stance = STANCES.map(function (n) { return s[n] ? place(s[n], 0) : null; });
  var fit = V.FIT[id] || c, R = fit.R || c.R, L = c.L && (fit.L || c.L), h;
  this.R = place(R.p.concat(R.r), 0);
  this.L = L ? place(L.p.concat(L.r), 0) : null;
  this.gR = R.g ? H.poseOf(R.g) : fingers(R.f); this.gL = L && L.g ? H.poseOf(L.g) : fingers(L && L.f);
  this.gReady = index(this.gR, R.ready, V.FINGERS.ready); this.gShoot = index(this.gR, R.shoot, V.FINGERS.shoot);
  this.load = move(c.load); this.more = move(c.more); this.next = move(c.next); this.guard = move(c.guard); this.miss = move(c.miss);
  this.cuts = c.cuts ? c.cuts.map(move) : null;
  this.idles = (V.MOVES.idle[c.cls] || []).map(move);
  this.st = {};
  for (var n in c.st) {
    h = fit !== c && fit.st && fit.st[n];
    this.st[n] = { d: c.st[n], i: -1, f: null, pin: null, still: false, fit: h || null, g: h ? H.poseOf(h.g) : fingers(c.st[n].f || 'pinch') };
  }
  this.name = (Assets.MODEL && Assets.MODEL[id]) || c.model;
  this.sight = F.make(); this.aim = F.make(); this.off = F.make(); this.hook = F.make();
  this.bind(null);
  return me;
}
/** Pose g with another index finger: [spread, knuckle, middle, end] in degrees, or that of the pose b. */
function index(g, a, b) {
  var o = g.slice(), i;
  for (i = 0; i < 4; i++) o[i] = a ? a[i] * DEG : b[i];
  return o;
}
function fingers(f) { return typeof f === 'string' ? V.FINGERS[f] : (f || V.FINGERS.relaxed); }

/** Look up everything the view needs in the real model; md = null: only the numbers of viewposes.js are known. */
Kit.prototype.bind = function (md) {
  var c = this.c, n = md ? md.nodes.length : 0, i, k, q = F.make(), g = F.make(), s;
  this.model = md; this.rig = null;
  this.pose = md ? new Float32Array(16 * n) : null;
  this.rest = md ? Assets.pose(md, null, 0, new Float32Array(16 * n)) : null;
  // the weapon hangs at its right grip. Without that socket it hangs at its origin, which goes along with the first visible part
  this.iG = find(md, 'GripR'); this.anchor = this.iG;
  for (i = 0; this.anchor < 0 && i < n; i++) if (hasMesh(md.nodes[i])) this.anchor = i;
  if (this.iG >= 0) F.from(g, this.rest, this.iG * 16);
  if (this.anchor >= 0 && this.iG < 0) F.inv(this.off, F.from(q, this.rest, this.anchor * 16)); else F.copy(this.off, I);
  this.iL = find(md, ['GripL', 'Support']); this.iM = find(md, 'Muzzle');
  this.ahead = c.len * 0.8;                                          // how far it reaches in front of the hand
  if (this.iM >= 0) { F.mul(_y, F.inv(q, g), F.from(_y, this.rest, this.iM * 16)); this.ahead = Math.max(0.1, -F.dir(_v, this.hip, _y[0], _y[1], _y[2])[2]); }
  /* the sight line runs through the socket Sight along its -Z axis */
  i = find(md, 'Sight');
  if (i >= 0) F.mul(this.sight, F.inv(q, g), F.from(_y, this.rest, i * 16));
  else if (c.sight) F.set(this.sight, c.sight[0], c.sight[1], c.sight[2], 0, 0, 0);
  F.inv(q, this.sight); q[0] = q[1] = q[2] = 0;
  F.mul(this.aim, q, F.set(_y, -this.sight[0], -this.sight[1], -this.sight[2], 0, 0, 0));
  if (c.toe || c.dip) F.mul(this.aim, F.set(_y, 0, 0, 0, -(c.dip || 0) * DEG, (c.toe || 0) * DEG, 0), this.aim);
  this.aim[2] -= c.eye || 0.3;
  /* stations of the hands, and the piece that a hand takes out and puts in */
  for (k in this.st) {
    s = this.st[k]; s.f = place(s.fit ? s.fit.p.concat(s.fit.r) : s.d.p.concat(s.d.r), 0); s.still = !!s.d.still;
    s.i = s.d.on === 'body' ? -1 : find(md, s.d.on);
    if (s.i < 0 && s.d.alt) { s.f[0] += s.d.alt[0]; s.f[1] += s.d.alt[1]; s.f[2] += s.d.alt[2]; }     // where that part is on a weapon without the node
    // clips may swing the whole weapon about: a place that keeps still is counted from the grip, not from the origin of the model
    if (s.i >= 0) s.at = F.mul(F.make(), F.inv(q, this.anchor >= 0 ? F.mul(q, F.from(q, this.rest, this.anchor * 16), this.off) : I), F.from(_y, this.rest, s.i * 16));
  }
  this.part = [];
  i = this.mount = find(md, c.part);
  for (k = i; i >= 0 && k < n; k++) if (k === i || this.part.indexOf(md.nodes[k].p) >= 0) this.part.push(k);
  s = c.seat && this.st[c.seat];
  if (s) { if (s.i >= 0) F.mul(q, F.from(_y, this.rest, s.i * 16), s.f); else F.mul(q, g, s.f); F.inv(this.hook, q); }
  this.iF = find(md, c.fill && c.fill.on);
  this.clip = {};
  for (k in c.clips) this.clip[k] = clipOf(md, c.clips[k]);
  this.spin = [];
  for (k = 0; this.load && k < this.load.spin.length; k++) this.spin.push(find(md, this.load.spin[k].n));
  this.hang = [];
  for (i = 0; i < n; i++) if ((s = V.HANG[md.nodes[i].name])) this.hang.push(new Loose(md, i, this.rest, c.hang || s[0], s[1] * DEG));
};
/**
 * What hangs on a weapon: its nodes n, the way down at rest d, side of the weapon it hangs on, length l and rate w of the pendulum, far = how far it can turn; s = slope against the plumb line
 * towards +x and +z of the world, each with its speed; p, v = place and speed of the knot.
 */
function Loose(md, i, R, l, far) {
  this.n = [i]; this.d = [-R[i * 16 + 1], -R[i * 16 + 5], -R[i * 16 + 9]]; this.side = R[i * 16 + 12] < -0.02 ? -1 : (R[i * 16 + 12] > 0.02 ? 1 : 0); this.l = l; this.w = Math.sqrt(9.81 / l); this.far = far;
  this.s = new Float64Array(4); this.p = [0, 0]; this.v = [0, 0]; this.age = 0;
  for (var k = i + 1; k < md.nodes.length; k++) if (this.n.indexOf(md.nodes[k].p) >= 0) this.n.push(k);
}

/** The stations are given for the thing that is held: turn them into palm frames of these very hands. */
Kit.prototype.fit = function (rig) {
  if (this.rig === rig) return;
  var fresh = !this.rig, k, s, g;
  this.rig = rig;
  if (!fresh) this.bind(this.model), this.rig = rig;
  for (k in this.st) {
    s = this.st[k]; s.pin = null;
    if (!s.d.at || !rig) continue;
    g = rig.arm[s.d.hand === 'R' ? 1 : 0].hold(s.fit ? s.g : fingers(s.d.f || 'pinch'), s.d.at);
    if (s.d.at === 'pinch') s.pin = g;
    if (!s.fit) F.mul(s.f, s.f, F.inv(F.make(), g));
  }
  if (this.c.seat && rig) {
    s = this.st[this.c.seat]; g = F.make();
    if (s.i >= 0) F.mul(g, F.from(_y, this.rest, s.i * 16), s.f); else F.mul(g, this.iG >= 0 ? F.from(_y, this.rest, this.iG * 16) : I, s.f);
    F.inv(this.hook, g);
  }
};

/* --------------------------------------------------------------- view */

function View(match) {
  this.m = match;
  /* read or set by match.js, combat.js, events.js, hud.js */
  this.shake = 0;                        // 0..1.2 blasts and hits; decays here
  this.hitK = 0; this.hitSide = 0;       // a blow that landed (> 0: the lens closes in) or was taken (< 0: it is thrown back), and the way it tilts
  this.fovKick = 0;                      // degrees, decays here
  this.kick = 0;                         // recoil of the aim (radians), a copy of actor.kick
  this.rec = 0; this.flash = 0; this.flashQ = 1; this.lick = false; this.flashCol = [1, 0.9, 0.6];
  this.swayX = 0; this.swayY = 0; this.lastYaw = 0; this.lastPitch = 0;
  this.sprint = 0; this.roll = 0; this.t = 0; this.swingT = 0; this.swingDur = 1; this.lowT = 0;
  this.fov = BASE_FOV; this.vmFov = VM_FOV; this.vmProj = m4.create();
  this.scope = 0;                        // 0..1 how much of the picture the scope covers: hud.js keeps its crosshair out of it
  this.motion = 1;                       // 0..1 from settings.motion

  this.kits = {}; this.kit = null; this.rig = null;
  this.S = new Float64Array(SPRINGS); this.amt = new Float64Array(STANCES.length);
  this.W = F.make(); this.MF = F.make(); this.GL = F.make();
  this.A = F.make(); this.AV = [0, 0, 0]; this.ra = new Rest();               // offset of the running movement
  this.hand = [new Hand(0), new Hand(1)];                                     // left, right
  this.mm = m4.create(); this.cw = m4.create(); this._m = m4.create(); this._x = m4.create();
  this.muz = [0, -0.1, -0.9]; this.item = [0, 0, 0]; this.inHand = false; this.shown = false; this.optW = opts(); this.optH = opts(); this.optT = opts();
  this.things = {}; this.leaf = F.make(); this.turn = 0; this.dt = 0; this.over = null; this.light = [0, 0, 0]; this.phase = 0;
  this._zero();
}
View.BASE_FOV = BASE_FOV; View.spring = spring;        // spring: for tests

function opts() { return { pose: null, tint: null, metalTint: null, em: null, gloss: 0, vm: 1 }; }

/** Where a hand is (f in the view, w on the weapon), how fast it moves there (v, u) and what its fingers do. */
function Hand(side) {
  this.side = side; this.f = F.make(); this.w = F.make(); this.v = [0, 0, 0]; this.u = [0, 0, 0]; this.rest = new Rest(); this.g = new Float64Array(H.POSE); this.dg = new Float64Array(H.POSE);
  this.cut = false; this.live = false; this.work = 0; this.el = [0, 0, 0];                   // el: where the elbow of a working hand wants to be
}

View.prototype._zero = function () {
  var i;
  for (i = 0; i < SPRINGS; i++) this.S[i] = 0;
  for (i = 0; i < this.amt.length; i++) this.amt[i] = 0;
  this.act = null; this.actT = 0; this.actLen = 0; this.actHit = 0; this.idling = false; this.again = false;
  this.src = null; this.srcT = 0; this.srcK = 0;
  F.copy(this.A, I); this.AV[0] = this.AV[1] = this.AV[2] = 0; this.ra.stop();
  this.outT = 0; this.loading = false; this.loadLen = 1; this.loadT = 0; this.undo = 0; this.thing = null; this.toss = 0; this.gone = false; this.hadT = -9; this.lay = 1; this.far = 9;
  this.shotT = 9; this.shotK = 1; this.trig = 0; this.onTrig = 0; this.vib = 9; this.open = 0; this.wide = false; this.fresh = false; this.odd = false; this.cut = 0; this.cutEnd = -9; this.dropF = this.dropF || F.make(); this.lastM = null;
  this.gait = 0; this.pace = 0; this.rateY = 0; this.rateP = 0; this.lvx = 0; this.lvy = 0; this.lvz = 0; this.lastEye = -1; this.eyeV = 0; this.wallD = 9;
  this.calm = 0; this.fidget = 0; this.reach = 0; this.cd = 0; this.hurtT = 99; this.echoLive = false; this.alive = true; this.ammo = -1;
};

/** Start of a round: nothing is left of the last one, the weapon is brought up. */
View.prototype.reset = function (p) {
  this.shake = 0; this.hitK = 0; this.kick = 0; this.rec = 0; this.flash = 0; this.swayX = 0; this.swayY = 0; this.fovKick = 0; this.swingT = 0; this.sprint = 0; this.roll = 0;
  this.lastYaw = p.yaw; this.lastPitch = p.pitch;
  this._zero();
  this.hand[0].live = this.hand[1].live = false;
  this._take(p);
  this._start(move(V.MOVES.ready)); this.fresh = true;                  // comes from below: there is no older place to blend from
};

/** Take what the simulation holds into the hands. */
View.prototype._take = function (p) {
  var id = p.cur().id;
  this.kit = this.kits[id] || (V.ARMS[id] ? (this.kits[id] = new Kit(id)) : this.kit);
  this.shotT = 9; this.vib = 9; this.trig = 0; this.open = 0; this.loadT = 0;
  // back in the hands before the pause after its last shot is over: they go on with the bolt or the next crow where they would be by now
  var next = this.kit && this.kit.next, rpm = p.cur().def.rpm;
  if (next && p.fireT > 0 && rpm) this.shotT = Math.max(0, 60 / rpm - p.fireT);
  this.gone = !!(this.kit && this.kit.c.spent && (p.cur().ammo <= 0 || (next && this.shotT < next.d.seat)));
  for (var i = 0; this.kit && i < this.kit.hang.length; i++) this.kit.hang[i].age = 0;
  this.hand[0].live = this.hand[1].live = false;                                          // out of sight: nothing is carried over from the old weapon
};

/** Begin a movement; at = its time to begin with. */
View.prototype._start = function (m, at) {
  this.act = m; this.actT = at || 0; this.actLen = m.T; this.actHit = 0; this.idling = false; this.again = true; this.thing = null; this.wide = false;
};

/* ------------------------------------------- called by the simulation */

/** A shot has left: the momentum of projectile and gas pushes the weapon, the hands bring it back. Visual only. */
View.prototype.fire = function (def) {
  this.rec = Math.min(1.5, this.rec + 0.35 + def.recoil * 0.3);
  var k = this.kit, S = this.S, p = this.m && this.m.player, c, P, m, j, a;
  this.flash = FLASH; j = def.tracer || 0xffe0a0; this.flashCol = def.powder ? POWDER : GLOW[j] || (GLOW[j] = M.hex(j));
  this.lick = true;
  this.flashQ = def.powder ? Math.pow(def.powder / 0.0035, 1 / 3) : (def.v0 ? 0.55 : 0.8);      // the cloud grows with the powder
  if (!k) return;
  if (this.idling) this.act = null;
  c = k.c;
  a = p ? p.ads : 0;
  P = def.v0 ? (def.pellets || 1) * def.mass * def.v0 + (def.powder || 0) * GAS : c.shot || 1;
  // a bow keeps most of the push inside: its limbs are caught by the string. A stock leans on the shoulder
  if (c.string) { P *= 0.4; this.vib = 0; }
  m = k.mass + 1.3 + (c.stock || 0);
  j = P * (c.bore || 0.08) / (k.mass * c.len * c.len * 0.09 + 0.06 + (c.stock ? 0.12 : 0)) * (c.string ? 0.6 : 1) * (1 - 0.65 * a);
  P = P / m * (1 - 0.3 * a);
  // the order is that of the impulses, but light shots are shown larger than they are: two millimetres cannot be seen on a phone
  m = 1.25 * Math.pow(Math.max(P, 0.01), -0.3); P *= m; j *= m;
  S[KZ + 1] += P;
  S[KY + 1] += P * 0.12; S[KX + 1] += P * M.rand(-0.08, 0.08);
  S[KP + 1] += j;
  S[KW + 1] += j * M.rand(-0.34, 0.26); S[KR + 1] += j * M.rand(-0.5, 0.75);
  this.shotT = 0; this.trig = 1; this.calm = 0;
  a = def.rpm ? 60 / def.rpm : 0.5;
  this.shotK = k.clip.fire ? clamp(k.clip.fire.dur / a, 1, 4) : 1;
  if (k.part.length && k.c.spent) this.gone = true;
};

/** A blow begins: the next cut of the row, or only the guard of the fan. */
View.prototype.swing = function (def) {
  var k = this.kit, p = this.m && this.m.player;
  this.swingT = def.rate; this.swingDur = def.rate;
  if (!k || !k.cuts) return;
  this.calm = 0;
  if (k.guard && p && p.meleeHit < 0) { this._start(k.guard); this.actHit = def.parry || 0.18; this.wide = true; return; }
  this.cut = this.t < this.cutEnd + 0.35 ? (this.cut + 1) % k.cuts.length : 0;
  this._start(k.cuts[this.cut]); this.wide = true;
  this.actLen = def.rate; this.actHit = def.windup || this.act.hit; this.cutEnd = this.t + def.rate;
};

/** World position of the muzzle as it is seen on the screen: where trails and flashes begin. Null while no weapon is shown. */
View.prototype.muzzle = function (out) { return this.shown ? this._world(out, this.muz) : null; };

/** The same for the thing in the left hand that is about to be thrown: where its flight begins. Null while there is none. */
View.prototype.held = function (out) { return this.toss > 0 && this.inHand ? this._world(out, this.item) : null; };

/** Where in the world a point v of the arms' own space is seen, for the eyes and the aim that the simulation has at this moment. */
View.prototype._world = function (out, v) {
  var p = this.m && this.m.player;
  if (!p) return null;
  // the arms are drawn with a field of view of their own; at the same depth the same pixel lies elsewhere in the world
  var k = Math.tan(this.fov / 2) / Math.tan(this.vmFov / 2), x = v[0] * k, y = v[1] * k, z = -v[2];
  var pitch = p.pitch + (p.kick || 0), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  out[0] = p.x + cy * x + sy * sp * y - sy * cp * z;
  out[1] = p.y + p.eye - p.stepUp - p.landDip + cp * y + sp * z;
  out[2] = p.z - sy * x + cy * sp * y - cy * cp * z;
  return out;
};

/* ------------------------------------------------------------- update */

/** A blow lands (k > 0) or is taken (k < 0), |k| up to 1; (dx, dz) = the way it goes, or where it comes from. */
View.prototype.strike = function (k, dx, dz) {
  if (Math.abs(k) < Math.abs(this.hitK) * 0.8) return;
  var p = this.m && this.m.player, s = p ? dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw) : 0;
  this.hitK = k;
  this.hitSide = k > 0 ? (this.hitSide > 0 ? -1 : 1) : (s > 0.05 ? 1 : (s < -0.05 ? -1 : this.hitSide || 1));
};

View.prototype.update = function (dt, p) {
  if (!(dt > 0)) return;
  var set = this.m && this.m.settings, mo = set ? set.motion : undefined;
  this.motion = mo === undefined || mo === true ? 1 : clamp01(+mo || 0);
  this.t += dt; this.dt = Math.min(this.dt + dt, 0.25);
  if (!this.kit) this._take(p);
  this._watch(dt, p);
  this._clock(dt, p);
  this._stance(dt, p);
  this._inertia(dt, p);
  this.shake = Math.max(0, this.shake - dt * 2.6);
  this.hitK = M.damp(this.hitK, 0, this.hitK > 0 ? 13 : 9, dt);
  this.fovKick = M.damp(this.fovKick, 0, 5, dt);
  this.kick = p.kick || 0;
  /* fields of the plain stand-in weapon */
  this.rec = M.damp(this.rec, 0, 13, dt);
  if (this.flash > 0) this.flash -= dt;
  if (this.swingT > 0) this.swingT -= dt;
  this.swayX = M.damp(this.swayX, clamp(this.rateY * 0.02, -0.07, 0.07), 10, dt);
  this.swayY = M.damp(this.swayY, clamp(this.rateP * 0.02, -0.06, 0.06), 10, dt);
  this.sprint = this.amt[SPRINT];
};

/** Notice what has changed in the simulation and answer it with a movement. */
View.prototype._watch = function (dt, p) {
  var id = p.cur().id, u = p.util, e = p.echo, b, S = this.S, h, c, s;
  if (this.outT > 0) {
    // the old weapon has left the picture: the new one comes up
    this.outT -= dt;
    if (this.outT <= 0) { this._take(p); this._start(move(V.MOVES.draw[this.kit.c.cls])); this.wide = this.fresh = true; }
  } else if (id !== this.kit.id && V.ARMS[id]) { this.outT = V.MOVES.out.t; this._start(move(V.MOVES.out)); }
  h = this.loading && p.reloading && !(p.tossT > 0 || p.drawT > 0 || p.drinkT > 0);      // the simulation goes on loading: both hands stay at it, the paper double slips off the belt by itself
  if (u && u.cd > this.cd + 0.3 && V.BELT[u.id] && p.alive && !h) {
    b = move(V.BELT[u.id]);
    // `tossT` = seconds until the simulation lets go of a thing that is thrown: the arm keeps its time. Without it the arm starts just before
    this._start(b, u.def.kind === 'throw' ? Math.max(0, b.d.gone - (p.tossT > 0 ? p.tossT : 0.05) - dt) : 0);
    this.thing = b.d; this.toss = p.tossT > 0 ? p.tossT : 0;
  } else if (this.toss > 0 && this.thing) {
    if (p.tossT > 0) { this.toss = p.tossT; this.actT = this.thing.gone - p.tossT - dt; }
    else if (this.toss > 0.03 + 1.5 * dt) { this.act = this.thing = null; this.again = true; this.toss = 0; }                 // broken off: back to the belt with it
    else this.toss = 0;
  }
  if (u) this.cd = u.cd;
  if (this.echoLive && e && !e.live && !h) this._start(move(V.BELT.swap));
  this.echoLive = !!(e && e.live);
  if (p.lastHurtT < this.hurtT && p.alive) {
    // the blow goes through the body into the arms
    h = p.hit; s = Math.sin(p.yaw); c = Math.cos(p.yaw);
    b = h && h.amount ? clamp(h.amount / 45, 0.35, 1.4) : 0.7;
    var hx = h ? h.dx * c - h.dz * s : M.rand(-1, 1), hz = h ? h.dx * s + h.dz * c : 0.5;
    S[BX + 1] += hx * 0.9 * b; S[BZ + 1] += hz * 0.65 * b; S[BY + 1] -= 0.5 * b;
    S[KP + 1] += (h && h.head ? 4.4 : 2.6) * b * (hz < 0 ? -1 : 1); S[KR + 1] -= hx * 5 * b; S[KW + 1] -= hx * 2.6 * b;
    this.calm = 0;
  }
  this.hurtT = p.lastHurtT;
  if (this.alive && !p.alive) this._start(move(V.MOVES.fall));
  this.alive = p.alive;
};

/** Which movement is shown now and how far it is: a fresh action before loading before a fidget. */
View.prototype._clock = function (dt, p) {
  var k = this.kit, m = this.act, src = null, t = 0, L = k.load, A = _a, i, q, S = this.S, climb = p.mantle && p.mantle.y1 - p.mantle.y0 > LEDGE;
  if (m) {
    this.actT += dt;
    // met nothing: the courier has swung himself off balance and is back in his stance just when the simulation lets him strike again
    if (k.miss && m !== k.miss && (m === k.guard || k.cuts.indexOf(m) >= 0) && this.actT > this.actHit && p.fireT > this.actLen - this.actT + 0.1) {
      this._start(k.miss); m = this.act; this.actLen = p.fireT; this.cutEnd = this.t + p.fireT; this.wide = true;
    }
    if (this.actT >= this.actLen || (this.loading && this.actT >= m.d.back)) { m = this.act = this.thing = null; this.idling = false; }
  }
  // loading keeps the time of the simulation, whatever interrupts it: until it goes on, the weapon stays as it was left
  if (this.outT > 0) this.loading = false;
  else if (p.reloading && L) {
    if (!this.loading) this.loadLen = Math.max(p.reloadT, p.cur().def.reload * ((this.m && this.m.reloadK) || 1) / (p.loadK || 1), 0.05);
    this.loading = true;
    this.loadT = clamp01(1 - p.reloadT / this.loadLen) * L.T;
  } else {
    if (this.loading) this.undo = p.reloadT > 0 ? this.loadT / 0.25 : 1e9;                  // broken off by a drink: it is closed again in passing. Done: it is closed
    this.loading = false;
    this.loadT = Math.max(0, this.loadT - this.undo * dt);
  }
  if (this.gone && k.next && this.shotT > k.next.T && p.cur().ammo > 0) this.gone = false;    // the next one went in while the hands did something else
  // after a while of peace the hands begin to play
  this.phase = p.walkPhase - LOW_PHASE;
  this.calm = p.speed > 0.4 || p.ads > 0.05 || p.input.fire || this.loading || (m && !this.idling) || climb || !p.onGround || Math.abs(this.rateY) + Math.abs(this.rateP) > 0.12 ? 0 : this.calm + dt;
  if (this.idling && this.calm === 0) { m = this.act = null; this.idling = false; }
  if (this.calm > 9 && !m && k.idles.length) {
    this._start(k.idles[this.fidget++ % k.idles.length]); m = this.act; this.idling = true; this.calm = -4;
  }
  if (climb) src = null;
  else if (m) {
    src = m;
    // the blow lands when the simulation says so: the time before and after it is stretched
    if (m.hit && this.actHit) t = this.actT < this.actHit ? this.actT / this.actHit * m.hit : m.hit + (this.actT - this.actHit) / Math.max(0.01, this.actLen - this.actHit) * (m.T - m.hit);
    else t = this.actT / this.actLen * m.T;
  } else if (k.next && this.shotT < k.next.T && p.cur().ammo > 0 && (!this.loading || (this.src === k.next && this.gone && this.shotT > k.next.d.bring))) { src = k.next; t = this.shotT; }       // what the hand has fetched is put in first
  else if (this.loading) { src = this.src && (this.src === L || this.src === k.more) ? this.src : this._how(); t = this.loadT; }
  if (src) sample(A, src, t); else F.copy(A, I);
  if (src !== this.src || this.again) {
    if (this.fresh) { this.fresh = false; this.ra.stop(); } else this.ra.set(this.A, this.AV, A);
    this.hand[0].cut = this.hand[1].cut = true;
    this.src = src; this.again = false;
    this.srcK = t < 0.12 ? 0 : t;
  }
  this.ra.apply(A, 21, dt);
  for (i = 0; i < 3; i++) this.AV[i] = clamp((A[i] - this.A[i]) / dt, -3, 3);
  F.copy(this.A, A);
  this.srcT = t;
  // something snaps home: the weapon answers
  if (src) for (i = 0; i < src.k.length; i++) {
    q = src.k[i];
    if (q[0] < this.srcK || q[0] > t) continue;
    S[KX + 1] += q[1]; S[KY + 1] += q[2]; S[KZ + 1] += q[3]; S[KP + 1] += q[4] * DEG; S[KW + 1] += q[5] * DEG; S[KR + 1] += q[6] * DEG;
  }
  this.srcK = t + 1e-9;
  if (src && src.d.seat !== undefined && t >= src.d.seat) this.gone = false;
  this.shotT += dt; this.vib += dt;
};

/** How much of each stance is in force. */
View.prototype._stance = function (dt, p) {
  var A = this.amt, w = this.m && this.m.world, k = this.kit, sp = p.sprinting, d, busy = this.act || this.loading, climb, s, c, cp;
  if (sp === undefined) sp = p.speed > 6.4 && p.onGround && !p.input.fire && p.ads < 0.1 && !p.sliding && p.fireT <= 0;
  climb = p.mantle && p.mantle.y1 - p.mantle.y0 > LEDGE;
  ease(A, SPRINT, sp && !climb ? (busy ? 0.2 : 1) : 0, sp ? 9 : 16, dt);
  ease(A, LOW, climb ? 1 : (p.stun > 0 ? 0.25 : 0), climb ? 17 : 11, dt);
  ease(A, CROUCH, p.crouching && !p.sliding ? 1 : 0, 9, dt);
  ease(A, SLIDE, p.sliding ? 1 : 0, 10, dt);
  ease(A, WADE, clamp01((p.wade || 0) / 0.45), 5, dt);
  // no room for the barrel: look ahead every other frame
  this.odd = !this.odd;
  if (w && w.raycast && this.odd) {
    s = Math.sin(p.yaw); c = Math.cos(p.yaw); cp = Math.cos(p.pitch);
    d = w.raycast(p.x, p.y + p.eye, p.z, -s * cp, Math.sin(p.pitch), -c * cp, 2.2);
    this.wallD = d < 0 ? 9 : d;
  }
  d = k.cuts ? 0.75 : k.ahead - k.hip[2] + 0.06;
  ease(A, WALL, busy && !this.loading ? 0 : clamp01((d - this.wallD) / 0.5), 13, dt);
  /* fingers: off the trigger unless the weapon is ready. The fan rests half open and snaps wide for a stroke */
  this.onTrig = M.damp(this.onTrig, sp || climb || this.loading || (this.act && !k.cuts) || p.stun > 0 ? 0 : 1, 14, dt);
  this.trig = Math.max(p.input.fire && this.shotT < 0.3 ? 0.6 : 0, this.trig * Math.exp(-13 * dt));
  this.open = M.damp(this.open, this.act && this.wide ? 1 : (k.c.rest || 1) * (1 - 0.62 * A[SPRINT]), this.act ? 34 : 10, dt);
};
function ease(A, i, to, rate, dt) { A[i] = M.damp(A[i], to, rate, dt); if (A[i] < 1e-4) A[i] = 0; }

/** Springs and rhythm: what the body does to the weapon. */
View.prototype._inertia = function (dt, p) {
  var S = this.S, k = this.kit, inv = 1 / dt, a = p.ads, free = 1 - 0.75 * a, e, y0 = this.rateY, p0 = this.rateP, w, s, c, dx, dy, dz, ev;
  /* the view turns, the weapon comes after it. Touch input arrives in jerks: smooth it over two frames */
  e = 1 - Math.exp(-dt / 0.03);
  this.rateY += (clamp(M.angleDiff(this.lastYaw, p.yaw) * inv, -14, 14) - y0) * e;
  this.rateP += (clamp((p.pitch - this.lastPitch) * inv, -10, 10) - p0) * e;
  this.lastYaw = p.yaw; this.lastPitch = p.pitch;
  S[LOOKY + 1] -= (this.rateY - y0) * 0.42 * free; S[LOOKP + 1] -= (this.rateP - p0) * 0.36 * free;
  spring(S, LOOKY, -this.rateY * k.drag * free, k.turnW, 0.85, dt);
  spring(S, LOOKP, -this.rateP * k.drag * free, k.turnW, 0.85, dt);
  /* the body is shoved, the weapon stays behind: jumping, landing, stopping, strafing. Falling lifts it off the hands */
  s = Math.sin(p.yaw); c = Math.cos(p.yaw);
  ev = this.lastEye < 0 ? 0 : clamp((p.eye - this.lastEye) * inv, -5, 5);
  ev = this.eyeV + (ev - this.eyeV) * (1 - Math.exp(-25 * dt));
  dx = clamp(p.vx - this.lvx, -8, 8); dz = clamp(p.vz - this.lvz, -8, 8); dy = clamp(p.vy + ev - this.lvy - this.eyeV, -8, 8);
  this.lvx = p.vx; this.lvy = p.vy; this.lvz = p.vz; this.eyeV = ev; this.lastEye = p.eye;
  S[BX + 1] -= (dx * c - dz * s) * 0.15 * free;
  S[BY + 1] -= dy * 0.17 * free;
  S[BZ + 1] -= (dx * s + dz * c) * 0.11 * free;
  w = 17 - 1.1 * k.mass;
  spring(S, BX, 0, w, 1, dt); spring(S, BY, 0, w, 0.9, dt); spring(S, BZ, 0, w, 1, dt);
  /* recoil and shocks */
  w = 25 - 1.6 * k.mass;
  spring(S, KX, 0, w, 0.9, dt); spring(S, KY, 0, w, 0.9, dt); spring(S, KZ, 0, w, 0.85, dt);
  w = 21 - 1.3 * k.mass;
  spring(S, KP, 0, w, 0.78, dt); spring(S, KW, 0, w, 0.8, dt); spring(S, KR, 0, w, 0.8, dt);
  /* steps, and the lean into a strafe */
  this.gait = M.damp(this.gait, p.onGround && !p.sliding && !p.mantle && p.speed > 0.5 ? 1 : 0, 9, dt);
  this.pace = M.damp(this.pace, clamp(p.speed / 5.2, 0, 1.4), 9, dt);
  this.roll = M.damp(this.roll, -(p.vx * c - p.vz * s) * 0.0042 + (p.sliding ? 0.055 : 0), 8, dt);
  /* the left hand goes for the edge of a ledge */
  e = p.mantle && p.mantle.y1 - p.mantle.y0 > LEDGE ? p.mantle.t / p.mantle.dur : -1;
  this.reach = clamp01(this.reach + (e >= 0 && e < 0.74 ? dt / 0.13 : -dt / 0.24));
};

/* ------------------------------------------------------------- camera */

/** Put the camera into the eyes of the courier. Head motion only shifts and rolls the picture, it never turns the line of sight. */
View.prototype.applyCamera = function (cam, p) {
  var def = p.cur().def, a = p.ads, k = this.motion, g = this.gait * this.pace * k * (1 - 0.88 * a), f = p.walkPhase - LOW_PHASE, sp = this.amt[SPRINT], wet = this.amt[WADE], t = this.t;
  var by = -Math.cos(2 * f) * (0.013 + 0.012 * sp + 0.012 * wet) * g, bx = -Math.cos(f) * (0.010 + 0.007 * sp + 0.02 * wet) * g;
  var sh = this.shake * this.shake * k, q, fov;
  bx += (Math.sin(t * 61) + Math.sin(t * 37.7 + 1)) * 0.012 * sh;
  by += (Math.sin(t * 53.3 + 1) + Math.sin(t * 29.1)) * 0.012 * sh;
  cam.pos[0] = p.x + Math.cos(p.yaw) * bx;
  cam.pos[1] = p.y + p.eye - p.stepUp - p.landDip + by;
  cam.pos[2] = p.z - Math.sin(p.yaw) * bx;
  cam.yaw = p.yaw;
  cam.pitch = clamp(p.pitch + (p.kick || 0), -1.5, 1.5);
  cam.roll = k * (this.roll * (1 - 0.7 * a) - Math.cos(f) * (0.0035 + 0.011 * wet) * g / (k || 1)) + (Math.sin(t * 47) + Math.sin(t * 31 + 2)) * 0.014 * sh;
  // aiming magnifies; running widens the view a little
  q = Math.min(6, sp * 3 + this.amt[SLIDE] * 3.5 + clamp(this.fovKick, 0, 10) * 0.5 + sh * 1.5) * DEG * k * (1 - a);
  fov = 2 * Math.atan(Math.tan(BASE_FOV / 2) / M.lerp(1, def.zoom || 1, a)) + q;
  // a blow: closer for a moment and a hair out of plumb
  q = this.hitK * k;
  if (q > 0.002 || q < -0.002) { fov *= 1 - q * (q > 0 ? 0.034 : 0.05) * (1 - 0.5 * a); cam.roll += this.hitSide * Math.abs(q) * (q > 0 ? 0.008 : 0.022); }
  this.fov = cam.fovY = fov;
  cam.near = 0.08; cam.far = 400;
};

/* ------------------------------------------------------- weapon in view */

var _a = F.make(), _b = F.make(), _c = F.make(), _d = F.make(), _n = F.make(), _o = F.make(), _x = F.make(), _y = F.make(), _v = [0, 0, 0], _down = [0, -1, 0];

/** Queue weapon and arms. Call after cam.update(). */
View.prototype.drawViewmodel = function (r, cam, p, fx) {
  var dt = this.dt, k = this.kit, a = p.ads, zoom = p.cur().def.zoom || 1, i, md, o, h, cw = this.cw;
  this.dt = 0;
  // the sights grow with half of the zoom of the world
  this.vmFov = 2 * Math.atan(Math.tan(VM_FOV / 2) / (1 + (Math.min(zoom, 1.5) - 1) * 0.5 * a));
  m4.perspective(this.vmProj, this.vmFov, cam.aspect, NEAR, FAR);
  for (i = 0; i < 3; i++) { cw[i] = cam.right[i]; cw[4 + i] = cam.up[i]; cw[8 + i] = -cam.fwd[i]; cw[12 + i] = cam.pos[i]; }
  cw[3] = cw[7] = cw[11] = 0; cw[15] = 1;
  _down[0] = -cam.right[1]; _down[1] = -cam.up[1]; _down[2] = cam.fwd[1];
  this.shown = false;
  if (!k) return;
  this._models(p);
  if (!r.drawModel || (!k.model && !this.rig)) { this._plain(r, cam, p, fx); return; }

  h = Math.tan(this.vmFov / 2);
  this._weapon(p, cam.aspect);
  if (k.model) this._pose(k, p);
  this._frame(k);
  this._hand(this.hand[1], p, cam, dt, h * cam.aspect, h);
  this._hand(this.hand[0], p, cam, dt, h * cam.aspect, h);
  if (k.model) { this._carry(k); if (k.iF >= 0) this._fill(k, p); if (k.hang.length) this._hang(k, cam, dt); }
  this.scope = p.cur().def.scope ? M.smooth((a - 0.55) / 0.3) : 0;
  this.shown = true;
  F.mat(this.mm, this.MF);
  if (this.scope > 0.97) return;

  md = p.cur().mesh; o = this.optW;
  if (k.model) {
    this._colours(o, p, k.id);
    o.pose = k.pose;
    r.drawModel(k.model, this.mm, o);
  } else if (md) { m4.multiply(this._m, cw, this.mm); r.draw(md, this._m, 2, null, 0.55); }
  this._things(r, p, fx);
  if (this.rig) r.drawSkin(this.rig.skin, this.rig.bones, this.optH);
  this._flash(r, fx);
};

/**
 * Real models and hands may arrive while the game is running (sub-packages) or after a lost graphics context. Besides the weapon in the hands one
 * more piece of the belt is looked after in every frame, so neither a change of weapons nor the first throw has to build anything.
 */
View.prototype._models = function (p) {
  var skin = Assets.skin ? Assets.skin(p.courier === 'hart' ? 'hands_hart' : 'hands_ibis') : null, d, n = p.slots ? p.slots.length : 0, i;
  if ((this.rig && this.rig.skin) !== skin) {
    this.rig = skin ? H.rig(skin) : null;
    d = D.PALETTES && D.PALETTES[p.palette];
    d = Assets.colours && d && p.palette !== 'glacier' ? Assets.colours(d) : null;
    this.optH.tint = d ? d.tint : null; this.optH.metalTint = d ? d.metalTint : null;
  }
  this._ready(this.kit);
  i = this.turn = (this.turn + 1) % (n + 1);
  if (i < n) { d = p.slots[i].id; if (V.ARMS[d]) this._ready(this.kits[d] || (this.kits[d] = new Kit(d))); }
  else { d = p.util && V.BELT[p.util.id]; if (d) { move(d); this._make(d); } }
};

/** Model, grips and movements of a weapon. */
View.prototype._ready = function (k) {
  var md = Assets.model ? Assets.model(k.name) : null;
  if (md !== k.model) k.bind(md);
  if (this.rig !== k.rig) k.fit(this.rig);
  move(V.MOVES.draw[k.c.cls]);
  if (k.load && k.load.d.prop) this._make(k.load.d.prop);
};

/** Finish of the equipped weapon as draw options. */
View.prototype._colours = function (o, p, id) {
  var f = (p.finishes && p.finishes[id]) || 'stock', h;
  if (o.id === id && o.fin === f) return;
  o.id = id; o.fin = f;
  h = Assets.colours && D.FINISHES[f] ? Assets.colours(D.FINISHES[f]) : null;
  o.tint = h ? h.tint : null; o.metalTint = h ? h.metalTint : null; o.em = h ? h.em : null; o.gloss = h ? h.gloss || 0 : 0;
};

/** Frame of the right grip in view space. */
View.prototype._weapon = function (p, aspect) {
  var W = this.W, k = this.kit, S = this.S, A = this.amt, a = k.cuts ? 0 : p.ads, h = 1 - a, i, x, y, z, g, f, c1, c2, sp = A[SPRINT], wet = A[WADE], bob = V.STANCE[k.c.cls].bob, t = this.t, v;
  F.copy(W, k.hip);
  W[0] *= Math.min(1.05, Math.max(1.015, 0.62 + 0.176 * aspect));         // never closer to the middle on narrower screens: a rival near the crosshair is seen on all of them
  for (i = 0; i < A.length; i++) if (A[i] > 0 && k.stance[i]) F.add(W, k.stance[i], A[i] * h);
  if (a > 0) {
    F.mix(W, W, k.aim, a);
    W[1] -= Math.sin(Math.PI * a) * 0.008;
  }
  /* steps: the arms carry the weapon a little behind the body */
  g = this.gait * this.pace * bob * (1 - 0.93 * a) * (this.act && !this.idling ? 0.5 : 1) * (0.35 + 0.65 * this.motion);
  f = p.walkPhase - LOW_PHASE - 0.5;
  c1 = Math.cos(f); c2 = Math.cos(2 * f);
  // legs that push through water: slow steps that throw the body from side to side
  x = -c1 * (0.007 + 0.017 * sp + 0.012 * wet) * g; y = -c2 * (0.006 + 0.011 * sp + 0.004 * wet) * g - Math.abs(c1) * 0.003 * g; z = Math.sin(2 * f) * (0.003 + 0.006 * sp + 0.01 * wet) * g;
  _o[0] = (c2 * 0.7 + 0.2) * (1 + 1.6 * sp + wet) * g; _o[1] = c1 * (1 + 2.6 * sp + 0.8 * wet) * g; _o[2] = c1 * (1.3 + 2.4 * sp + 3.4 * wet) * g;          // degrees
  /* breath; never while aiming, a slow drift there makes people sick */
  v = h * (1 - Math.min(1, g));
  y += Math.sin(t * 1.6) * 0.0014 * v; x += Math.sin(t * 0.8 + 1) * 0.0008 * v; _o[0] += Math.sin(t * 1.6 - 0.6) * 0.14 * v;
  /* inertia and recoil */
  x += S[BX] + S[KX] - S[LOOKY] * 0.11; y += S[BY] + S[KY] + S[LOOKP] * 0.09; z += S[BZ] + S[KZ];
  _o[0] += (soft(S[LOOKP], 0.11) + S[BY] * 1.0 + S[KP]) / DEG;
  _o[1] += (soft(S[LOOKY], 0.13) + S[KW]) / DEG;
  _o[2] += (S[LOOKY] * 0.5 - S[BX] * 1.3 + S[KR] - this.roll * 0.5 * h) / DEG;
  if (this.vib < 0.2 && k.c.string) {
    v = Math.exp(-this.vib / 0.03) * Math.sin(this.vib * k.c.string * M.TAU) * (1 - 0.5 * a);
    y += v * 0.0012; _o[0] += v * 0.25; _o[2] += v * 0.2;
  }
  if (this.shake > 0) {
    v = this.shake * this.shake * this.motion;
    _o[0] += (Math.sin(t * 53) + Math.sin(t * 34 + 1)) * 0.9 * v; _o[2] += (Math.sin(t * 44 + 2) + Math.sin(t * 29)) * 1.2 * v; y += Math.sin(t * 61) * 0.004 * v;
  }
  F.set(_n, x, y, z, _o[0] * DEG, _o[1] * DEG, _o[2] * DEG);
  F.add(W, _n, 1);
  F.add(W, this.A, 1);
};
/** Limit without a corner. */
function soft(x, m) { return m * Math.tanh(x / m); }

/** The way of loading: with the piece still in its place only the others are filled up. */
View.prototype._how = function () { var k = this.kit; return k.more && !this.gone ? k.more : k.load; };

/** Node matrices of the moment: idle movement below, the running action on top (clips that move different nodes add up). */
View.prototype._pose = function (k, p) {
  var md = k.model, c = k.clip, P = k.pose, m = this.act, q = null, t = 0, open = k.load && (this.loading || this.loadT > 0);
  if (c.open) Assets.pose(md, c.open, c.open.dur * clamp01(this.open), P);
  else if (c.idle) Assets.pose(md, c.idle, this.t % c.idle.dur, P);
  else Assets.pose(md, null, 0, P);
  if (open && c.reload && !(c.draw && m && m.d === V.MOVES.draw[k.c.cls])) { q = c.reload; t = warp(k.load, this.loadT, q.dur); }
  else if (m && m === k.guard && c.guard) { q = c.guard; t = this.actT; }
  else if (m && k.cuts && k.cuts.indexOf(m) >= 0 && c.swing) { q = c.swing; t = this.actT / this.actLen * q.dur; }
  else if (m && m.d === V.MOVES.draw[k.c.cls] && c.draw) { q = c.draw; t = clamp01((this.actT - 0.03) / 0.24) * q.dur; }
  else if (c.fire && this.shotT * this.shotK < c.fire.dur || (c.fire && k.c.held && p.cur().ammo <= 0 && !k.cuts)) {
    q = c.fire; t = this.shotT * this.shotK;
    if (k.c.held && p.cur().ammo <= 0) t = Math.min(t, k.c.held);            // no bolt left: the string stays where the shot left it
  } else if (c.bolt && this.src === k.next && k.next) { q = c.bolt; t = warp(k.next, this.srcT, q.dur); }
  if (q) Assets.pose(md, q, t, P, true);
  if (open) for (t = 0; t < k.spin.length; t++) if (k.spin[t] >= 0) { m = k.load.spin[t]; turnNode(P, k.spin[t] * 16, m.ax, key1(m.t, m.a, this.loadT)); }
};

/** Model, muzzle and left grip in view space. */
View.prototype._frame = function (k) {
  var MF = this.MF, v = this.muz;
  if (k.anchor >= 0) { F.mul(_n, F.from(_n, k.pose, k.anchor * 16), k.off); F.mul(MF, this.W, F.inv(_n, _n)); }
  else F.copy(MF, this.W);
  if (k.iM >= 0) { F.mul(_n, MF, F.from(_n, k.pose, k.iM * 16)); v[0] = _n[0]; v[1] = _n[1]; v[2] = _n[2]; }
  else F.point(v, this.W, 0, k.c.bore || 0.08, -k.c.len * 0.8);
  if (!k.L) return;
  if (k.c.L.abs) F.mul(this.GL, this.W, k.L);
  else if (k.iL >= 0) F.mul(this.GL, F.mul(_n, MF, F.from(_n, k.pose, k.iL * 16)), k.L);
  else { F.set(_n, 0, (k.c.bore || 0.08) - 0.06, -k.c.len * 0.38, 0, 0, 0); F.mul(this.GL, F.mul(_n, this.W, _n), k.L); }        // no socket: below the barrel
};

/** Palm frame of a hand at one stop of its track. */
View.prototype._stop = function (o, key, side) {
  var k = this.kit, s = key.n && k.st[key.n], i;
  if (key.f) F.copy(o, key.f);
  else if (s) {
    if (s.i < 0 || !k.model) F.mul(o, this.W, s.f);
    else if (s.still) F.mul(o, F.mul(_n, this.W, s.at), s.f);
    else {
      F.mul(o, F.mul(_n, this.MF, F.from(_n, k.pose, s.i * 16)), s.f);
      if (s.d.turn !== undefined && s.pin) {
        // the knob rolls between the fingers: they stay on it, the wrist turns along only by this share
        F.point(_v, o, s.pin[0], s.pin[1], s.pin[2]); _z[0] = _v[0]; _z[1] = _v[1]; _z[2] = _v[2];
        F.mul(o, F.mix(_v7, F.mul(_v7, this.W, s.at), _n, s.d.turn), s.f);
        H.rot(_v, o, 3, s.pin[0], s.pin[1], s.pin[2]);
        for (i = 0; i < 3; i++) o[i] = _z[i] - _v[i];
      }
    }
  } else if (side) F.mul(o, this.W, k.R);
  else F.copy(o, k.L ? this.GL : REST);
  if (key.s) {
    H.rot(_v, this.W, 3, key.s[0], key.s[1], key.s[2]);                   // shifts go along the axes of the weapon, turns about those of the hand
    o[0] += _v[0]; o[1] += _v[1]; o[2] += _v[2];
    F.set(_v7, 0, 0, 0, 0, 0, 0); _v7[3] = key.s[3]; _v7[4] = key.s[4]; _v7[5] = key.s[5]; _v7[6] = key.s[6];
    if (s && s.pin) { H.rot(_v, _v7, 3, s.pin[0], s.pin[1], s.pin[2]); for (i = 0; i < 3; i++) _v7[i] = s.pin[i] - _v[i]; }                // a hand turns a key about its fingertips
    F.mul(o, o, _v7);
  }
  return o;
};
var _v7 = F.make(), _z = [0, 0, 0], REST = place(V.PLACES.rest, 0), HOME = { n: '', f: null, s: null, g: null };

/** Bring one hand to its place, close its fingers, solve the arm. */
View.prototype._hand = function (h, p, cam, dt, tx, ty) {
  var side = h.side, k = this.kit, m = this.src, T = m ? (side ? m.rt : m.lt) : null, K = m ? (side ? m.r : m.l) : null, own = side ? this._grip() : k.gL, G = _g, n, i = 0, t = this.srcT, b, c, u, w, d, arm = this.rig && this.rig.arm[side], P = _p7;
  if (!K || !K.length) {
    this._stop(P, HOME, side);
    for (i = 0; i < H.POSE; i++) G[i] = own[i];
  } else {
    n = K.length;
    while (i < n - 2 && T[i + 1] <= t) i++;
    b = K[i]; c = K[i + 1];
    this._stop(_b, b, side); this._stop(_c, c, side);
    F.near(_c, _b);
    F.near(this._stop(_a, K[Math.max(0, i - 1)], side), _b); F.near(this._stop(_d, K[Math.min(n - 1, i + 2)], side), _c);
    curve(P, _a, _b, _c, _d, T, Math.max(0, i - 1), i, Math.min(n - 1, i + 2), t);
    u = clamp01((t - T[i]) / (T[i + 1] - T[i]));
    var gb = this._pose1(b, own), gc = this._pose1(c, own);
    H.mixPose(G, gb, gc, M.smooth(u));
    if (b.n !== c.n || b.f !== c.f) {
      // from one thing to another: in an arc clear of the weapon; the fingers open on the way unless they keep something
      _v[0] = _c[0] - _b[0]; _v[1] = _c[1] - _b[1]; _v[2] = _c[2] - _b[2];
      d = Math.sqrt(_v[0] * _v[0] + _v[1] * _v[1] + _v[2] * _v[2]);
      w = 16 * u * u * (1 - u) * (1 - u) * Math.min(0.05, d * 0.16);
      P[0] += (side ? 0.7 : -0.7) * w; P[1] -= 0.3 * w; P[2] += 0.5 * w;
      if (gb !== gc) H.mixPose(G, G, V.FINGERS.reach, 0.9 * M.smooth(u / 0.3) * (1 - M.smooth((u - 0.66) / 0.34)));
    }
  }
  if (!side && this.reach > 0) this._edge(P, G, p, cam);
  if (!h.live) { h.live = true; h.cut = false; h.rest.stop(); for (i = 0; i < H.POSE; i++) h.dg[i] = 0; F.copy(h.f, P); }
  if (h.cut) {
    // what is left of the old movement is counted on the weapon: a hand that keeps its grip is not left behind by a kick
    h.cut = false;
    F.mul(_a, this.W, h.w); H.rot(_v, this.W, 3, h.u[0], h.u[1], h.u[2]);
    h.rest.set(_a, _v, P);
    for (i = 0; i < H.POSE; i++) h.dg[i] = h.g[i] - G[i];
  }
  u = m && m.d.quick || 19;
  h.rest.apply(P, u, dt);
  u = Math.exp(-0.9 * u * dt);
  for (i = 0; i < H.POSE; i++) { h.dg[i] *= u; h.g[i] = G[i] + h.dg[i]; }
  F.mul(_b, F.inv(_b, this.W), P);
  if (dt > 0) for (i = 0; i < 3; i++) { h.v[i] = clamp((P[i] - h.f[i]) / dt, -2.5, 2.5); h.u[i] = clamp((_b[i] - h.w[i]) / dt, -2.5, 2.5); }
  F.copy(h.f, P); F.copy(h.w, _b);
  if (!arm) return;
  if (!side && !k.L && !this.reach && P[1] < REST[1] + 0.02) { arm.hide(); return; }       // nothing to do for the left hand
  arm.wristOf(_o, P);
  // a hand that works away from its grip has its elbow out to the side and the shoulder turned in; a movement may say where it wants the elbow
  n = m && (side ? m.d.elbowR : m.d.elbow); b = WORK[side]; c = AIMING[side]; w = (side ? k.c.elbowR : k.c.elbow) || POLE[side];
  d = 1 - Math.exp(-(k.cuts ? 26 : 9) * dt);
  h.work += ((n || (K && K.length && !(side && k.L)) ? 1 : 0) - h.work) * d;
  d = h.work < 0.02 ? 1 : d;
  for (i = 0; i < 3; i++) h.el[i] += ((n || b)[i] - h.el[i]) * d;
  d = h.work; u = p.ads * (1 - d);
  for (i = 0; i < 3; i++) { _pole[i] = w[i] + (h.el[i] - w[i]) * d + (c[i] - w[i]) * u; arm.shoulder[i] = arm.home[i] + b[3 + i] * d; }
  arm.lead = 0.85 * u;
  if (!side && this.reach > 0) {                                                          // pressing on an edge: the forearm rises from below
    u = M.smooth(this.reach); arm.lead += (1 - arm.lead) * u;
    for (i = 0; i < 3; i++) _pole[i] += (CLIMB[i] - _pole[i]) * u;
  }
  arm.solve(_o, h.g, _pole, tx, ty);
};
var _p7 = F.make(), _g = new Float64Array(H.POSE), _pole = [0, 0, 0];
/** Directions in which the elbows like to be, left and right: at the hip, aiming, working (with the way the shoulder goes along, m), climbing. */
var POLE = [[-0.5, -0.72, 0.5], [0.42, -0.74, 0.52]], AIMING = [[-0.26, -0.5, 0.83], [0.3, -0.52, 0.8]], WORK = [[-0.8, -0.56, 0.5, 0.02, 0.02, -0.08], [0.6, -0.68, 0.5, 0, 0, -0.04]], CLIMB = [-0.44, -0.66, 0.6];

/** Finger pose of a stop. */
View.prototype._pose1 = function (key, own) {
  var g = key.g, st = this.kit.st;
  if (!g) return key.n && st[key.n] ? st[key.n].g : own;
  return typeof g === 'string' ? (st[g] ? st[g].g : own) : g;
};

/** Fingers of the right hand: beside the trigger, on it, pressing it. */
View.prototype._grip = function () {
  var k = this.kit;
  if (k.cuts) return k.gR;
  H.mixPose(_gr, k.gReady, k.gR, this.onTrig);
  if (this.trig > 0.01) H.mixPose(_gr, _gr, k.gShoot, Math.min(1, this.trig * 1.3) * this.onTrig);
  return _gr;
};
var _gr = new Float64Array(H.POSE);

/** Climbing: the left hand lies on the edge, which stays where it is while the body rises. */
View.prototype._edge = function (P, G, p, cam) {
  var m = p.mantle || this.lastM, k, x, y, z, R = cam.right, U = cam.up, N = cam.fwd;
  if (!m) return;
  this.lastM = m;
  x = m.x0 + m.dx * 0.37 + m.dz * 0.17 - cam.pos[0]; y = m.y1 + 0.012 - cam.pos[1]; z = m.z0 + m.dz * 0.37 - m.dx * 0.17 - cam.pos[2];
  k = Math.tan(this.vmFov / 2) / Math.tan(cam.fovY / 2);
  // fingers over the edge, thumb to the right, so the palm looks down
  F.look(_d, m.dx * R[0] + m.dz * R[2], m.dx * U[0] + m.dz * U[2] - 0.12, -(m.dx * N[0] + m.dz * N[2]), m.dx * R[2] - m.dz * R[0], m.dx * U[2] - m.dz * U[0], m.dz * N[0] - m.dx * N[2]);
  _d[0] = (x * R[0] + y * R[1] + z * R[2]) * k; _d[1] = (x * U[0] + y * U[1] + z * U[2]) * k; _d[2] = -(x * N[0] + y * N[1] + z * N[2]);
  // a real edge is far below the picture for eyes that look ahead: the hand is shown at the lower rim first and sinks as the body rises
  _d[2] = Math.min(_d[2], -0.34);
  k = p.mantle ? clamp01(m.t / m.dur) : 1;
  _d[1] = Math.max(_d[1], _d[2] * Math.tan(this.vmFov / 2) * (0.72 + 0.8 * M.smooth(clamp01((k - 0.35) / 0.6))));
  k = M.smooth(this.reach);
  F.mix(P, P, _d, k);
  H.mixPose(G, G, V.FINGERS.edge, k);
};

/** The piece that a hand takes out and puts in: not there at all (0), in its place (1), in the hand (2) or falling (3). */
View.prototype._carry = function (k) {
  var L = k.part, m = this.src, d = m && m.d.seat !== undefined ? m.d : null, t = this.srcT, s = 0, i, j, q, X, R = k.rest, P = k.pose, where = this.gone ? 0 : 1, other = false;
  if (!L.length) return;
  if (!d && k.load && k.load.d.seat !== undefined && (this.loading || this.loadT > 0)) { d = this._how().d; t = this.loadT; other = true; }          // loading is interrupted
  F.mul(_c, this.hand[0].f, k.hook);                                                         // where the model would have to be for the piece to be in the hand
  q = Math.abs(_c[0] - this.MF[0]) + Math.abs(_c[1] - this.MF[1]) + Math.abs(_c[2] - this.MF[2]);
  if (other) {
    // the hands are called away: they let go of the piece. Only when the weapons are changed they take it along
    where = this.lay;
    if (where === 3 || (where === 2 && !(this.outT > 0))) { s = this.t - this.hadT; where = s < 0.45 ? 3 : 0; }
  } else if (d) {
    if (t >= d.seat) where = this.lay === 2 && q > 0.03 && q < this.far ? 2 : 1;             // a hand that comes late still brings it to its place
    else if (t >= d.bring) where = 2;
    else if (d.out) where = this.gone || t >= d.out[1] ? 0 : (t >= d.out[0] ? 2 : 1);
    else if (d.drop !== undefined) { s = t - d.drop; where = this.gone || s > 0.45 ? 0 : (s >= 0 ? 3 : 1); }
  }
  this.lay = where; this.far = q;
  if (where === 2) { F.copy(this.dropF, _c); this.hadT = this.t; }
  else if (where === 3) { if (!other) this.hadT = this.t - s; }
  else F.copy(this.dropF, this.MF);
  if (where === 1 && !d) return;
  X = this._x;
  if (where === 0) { for (i = 0; i < L.length; i++) { j = L[i] * 16; for (q = 0; q < 12; q++) P[j + q] = 0; } return; }
  F.inv(_a, this.MF);
  i = k.model.nodes[k.mount].p;
  if (where === 1) { if (i < 0) F.copy(_a, I); else F.mul(_a, F.from(_a, P, i * 16), F.inv(_b, F.from(_b, R, i * 16))); }       // whatever the clip does with it
  else {
    F.copy(_b, this.dropF);
    if (where === 3) {                                                                       // away from the weapon, then gravity
      j = 4.905 * s * s + s;
      _b[0] += _down[0] * j - 0.15 * s; _b[1] += _down[1] * j; _b[2] += _down[2] * j + 0.1 * s;
    }
    F.mul(_a, _a, _b);
  }
  F.mat(X, _a);
  for (i = 0; i < L.length; i++) mulAt(P, L[i] * 16, X, R);
};
/** Tassels, cords and charms are pendulums: gravity, the jerks of their knot and the air move them, whatever way the weapon is turned. The swing belongs to the world, not to the view. */
View.prototype._hang = function (k, cam, dt) {
  var A = cam.right, B = cam.up, C = cam.fwd, P = k.pose, i, j, c, o, q, s, v, w, x, z;
  F.inv(_a, this.MF);
  for (i = 0; i < k.hang.length; i++) {
    q = k.hang[i]; s = q.s; o = q.n[0] * 16;
    if (dt > 0) {
      F.point(_v, this.MF, P[o + 12], P[o + 13], P[o + 14]);
      for (c = 0; c < 2; c++) {
        j = c * 2;
        w = cam.pos[j] * 0.3 + A[j] * _v[0] + B[j] * _v[1] - C[j] * _v[2];                 // legs in a game start and stop much harder than real ones: only a share of that
        v = q.age > 0 ? clamp((w - q.p[c]) / dt, -9, 9) : 0;
        if (q.age > 1) s[j + 1] -= clamp(v - q.v[c], -5, 5) / q.l; else s[j] = s[j + 1] = 0;
        spring(s, j, 0.03 * Math.sin(this.t * (1.7 + c * 0.6) + i * 2) - 0.12 * v, q.w, 0.36, dt);            // a breath of air, and the wind of his own speed
        s[j] = clamp(s[j], -1.3, 1.3);
        q.p[c] = w; q.v[c] = v;
      }
      if (q.age < 2) q.age++;
    }
    /* the plumb line in the view: what hangs beside the weapon lies against it, not in it. Then in the axes of the model */
    x = s[0]; z = s[2]; c = 1 / Math.sqrt(1 + x * x + z * z);
    _v[0] = (A[0] * x - A[1] + A[2] * z) * c; _v[1] = (B[0] * x - B[1] + B[2] * z) * c; _v[2] = -(C[0] * x - C[1] + C[2] * z) * c;
    if (q.side) {
      H.rot(_z, this.W, 3, q.side, 0, 0);
      w = Math.min(0, _v[0] * _z[0] + _v[1] * _z[1] + _v[2] * _z[2] + 0.08);
      for (c = 0; c < 3; c++) _v[c] -= _z[c] * w;
    }
    H.rot(_v, _a, 3, _v[0], _v[1], _v[2]);
    /* turn it about its knot from where the clip has it to there */
    for (c = 0; c < 3; c++) _z[c] = P[o + c] * q.d[0] + P[o + 4 + c] * q.d[1] + P[o + 8 + c] * q.d[2];
    w = _z[0] * _v[0] + _z[1] * _v[1] + _z[2] * _v[2];
    for (c = 0; c < 3; c++) _v[c] -= _z[c] * w;
    v = Math.sqrt(_v[0] * _v[0] + _v[1] * _v[1] + _v[2] * _v[2]);
    if (v < 1e-6) continue;
    w = Math.min(Math.atan2(v, w), q.far) / 2; v = Math.sin(w) / v;
    _b[3] = (_z[1] * _v[2] - _z[2] * _v[1]) * v; _b[4] = (_z[2] * _v[0] - _z[0] * _v[2]) * v; _b[5] = (_z[0] * _v[1] - _z[1] * _v[0]) * v; _b[6] = Math.cos(w);
    H.rot(_v, _b, 3, P[o + 12], P[o + 13], P[o + 14]);
    for (c = 0; c < 3; c++) _b[c] = P[o + 12 + c] - _v[c];
    F.mat(this._x, _b);
    for (c = 0; c < q.n.length; c++) mulAt(P, q.n[c] * 16, this._x, P);
  }
};
/** The ink in its jar stands as high as there are shots left; the hand brings a full one. */
View.prototype._fill = function (k, p) {
  var d = k.c.fill, s = p.cur(), l = s.def.mag ? s.ammo / s.def.mag : 1, i = k.iF * 16 + 4, P = k.pose, R = k.rest, a, j;
  if (this.loading && this.loadT > d.full) l = 1;
  a = P[i] * P[i] + P[i + 1] * P[i + 1] + P[i + 2] * P[i + 2];
  if (a < 1e-9) return;
  l = (d.low + (1 - d.low) * l) * Math.sqrt((R[i] * R[i] + R[i + 1] * R[i + 1] + R[i + 2] * R[i + 2]) / a);
  for (j = 0; j < 3; j++) P[i + j] *= l;
};
/** P[o..] = X * R[o..] */
function mulAt(P, o, X, R) {
  for (var c = 0; c < 16; c += 4) {
    var x = R[o + c], y = R[o + c + 1], z = R[o + c + 2], w = R[o + c + 3];
    P[o + c] = X[0] * x + X[4] * y + X[8] * z + X[12] * w; P[o + c + 1] = X[1] * x + X[5] * y + X[9] * z + X[13] * w; P[o + c + 2] = X[2] * x + X[6] * y + X[10] * z + X[14] * w; P[o + c + 3] = w;
  }
}

/** Things between the fingers: bolts and cartridges while loading, what comes from the belt. */
View.prototype._things = function (r, p, fx) {
  var d = this.src && this.src.d, q = d && d.prop, t = this.srcT, i;
  this.inHand = false;
  if (q && t >= q.from && t < q.to) for (i = 0; i < (q.n || 1); i++) this._thing(r, q, i);
  q = this.thing;
  if (q && d === q && t >= (q.from || 0) && (q.thrown ? this.toss > 0 : t < q.gone + (q.sail ? q.sail[6] : 0))) this._belt(r, q, t, fx);
};

/** What is needed to show the thing d in the left hand: null while there is no model or no hand. d.hold = place of the hand on it, as for the stations of a weapon. */
View.prototype._make = function (d) {
  var T = this.things[d.model], md = d.model && Assets.model ? Assets.model(d.model) : null, g, s, a, q;
  if (!md || !this.rig) return null;
  if (T && T.md === md && T.rig === this.rig) return T;
  s = 16 * md.nodes.length; g = find(md, 'GripR');
  T = this.things[d.model] = { md: md, rig: this.rig, pose: new Float32Array(s), rest: Assets.pose(md, null, 0, new Float32Array(s)), f: F.make(), w: F.make(), mm: [], clip: clipOf(md, d.play), tip: find(md, ['Flame', 'Fuse']) };
  q = d.hold; a = q.fit || q; a = place(a.p.concat(a.r), 0);
  T.c = this.rig.arm[0].hold(held(q), q.at || 'pinch');                                         // the point of the hand ...
  if (q.fit) F.inv(T.f, a); else F.mul(T.f, T.c, F.inv(F.make(), a));
  if (g >= 0) F.mul(T.f, T.f, F.inv(F.make(), F.from(F.make(), T.rest, g * 16)));
  F.point(_v, F.inv(F.make(), T.f), T.c[0], T.c[1], T.c[2]); T.o = [_v[0], _v[1], _v[2]];       // ... and where it holds the thing
  T.into = d.into ? place(d.into[1], 0) : null;
  T.pose.set(T.rest);
  for (s = 0; s < (d.n || 1); s++) T.mm.push(m4.create());
  return T;
};

/** Draw the thing d in the left hand; n = 2nd, 3rd ... of the same kind. */
View.prototype._thing = function (r, d, n) {
  var T = this._make(d), h = this.hand[0].f, m, s, o = this.optT, a, u = 0;
  if (!T) return null;
  if (d.sail && this.srcT >= d.gone) this._sail(T.w, d.sail, this.srcT - d.gone);
  else { F.mul(T.w, h, T.f); if (d.sail) F.copy(this.leaf, T.w); }
  if (d.hang) {
    // hangs from the fingers: upright, whatever the hand does, and swings behind its movement
    a = this.hand[0].v;
    F.look(T.w, 0, -_down[2], _down[1], -_down[0] - a[0] * 0.35, -_down[1], -_down[2] - a[2] * 0.35);
    F.point(_v, h, T.c[0], T.c[1], T.c[2]); T.w[0] = T.w[1] = T.w[2] = 0; F.point(_c, T.w, T.o[0], T.o[1], T.o[2]);
    for (s = 0; s < 3; s++) T.w[s] = _v[s] - _c[s];
  }
  if (T.into && this.srcT > d.into[0]) {                                                           // let go of, it glides to its place in the weapon
    u = M.smooth(clamp01((this.srcT - d.into[0]) / (d.to - d.into[0])));
    F.mix(T.w, T.w, F.mul(_c, this.MF, T.into), u);
  }
  if (n) { s = n * 0.0085 * (n & 1 ? 1 : -1) * (1 - u); F.point(_v, T.w, s * 0.7, s * 0.5, n * 0.004); T.w[0] = _v[0]; T.w[1] = _v[1]; T.w[2] = _v[2]; }
  m = T.mm[n];
  F.mat(m, T.w);
  o.pose = T.pose;
  r.drawModel(T.md, m, o);
  return T;
};

/** Something as light as paper, t seconds after the fingers let go of it: it sails on until the air holds it, sinks and tumbles. v = speed m/s, turning rad/s. */
View.prototype._sail = function (o, v, t) {
  var k = 9.81 / SINK, e = (1 - Math.exp(-k * t)) / k, i;
  F.mul(o, this.leaf, F.set(_b, 0, 0, 0, v[3] * t, v[4] * t, v[5] * t));
  for (i = 0; i < 3; i++) o[i] = this.leaf[i] + v[i] * e + _down[i] * SINK * (t - e);
};
/** What the left hand has taken from the belt moves by its own clip (the clapper beats, the stopper comes off); a fuse hisses. */
View.prototype._belt = function (r, d, t, fx) {
  var T = this.things[d.model], i, m, x, y, z, c = this.cw;
  if (T && T.clip) Assets.pose(T.md, T.clip, warp(this.src, t, T.clip.dur), T.pose);
  T = this._thing(r, d, 0);
  if (T) { this.inHand = true; for (i = 0; i < 3; i++) this.item[i] = T.w[i]; }
  if (!T || !d.spark || !fx || !fx.spriteVm) return;
  m = Math.max(0, T.tip) * 16;
  F.point(_v, T.w, T.pose[m + 12], T.pose[m + 13], T.pose[m + 14]);
  x = c[0] * _v[0] + c[4] * _v[1] + c[8] * _v[2] + c[12]; y = c[1] * _v[0] + c[5] * _v[1] + c[9] * _v[2] + c[13]; z = c[2] * _v[0] + c[6] * _v[1] + c[10] * _v[2] + c[14];
  i = 0.7 + 0.3 * Math.sin(this.t * 90) * Math.sin(this.t * 57);
  fx.spriteVm(x, y, z, 0.03 * i, SPARK, i); fx.spriteVm(x, y, z, 0.09 * i, SPARK, 0.35 * i);
  r.addLight(x, y, z, 0.7, 1.6 * i, 0.9 * i, 0.4 * i);
};
/** Turn the node whose matrix begins at P[i] about its own axis x by the angle a. */
function turnNode(P, i, x, a) {
  var c = Math.cos(a), s = Math.sin(a), d = 1 - c, u = x[0], v = x[1], w = x[2], k, A, B, C;
  for (k = i; k < i + 3; k++) {
    A = P[k]; B = P[k + 4]; C = P[k + 8];
    P[k] = A * (c + u * u * d) + B * (u * v * d + w * s) + C * (u * w * d - v * s);
    P[k + 4] = A * (u * v * d - w * s) + B * (c + v * v * d) + C * (v * w * d + u * s);
    P[k + 8] = A * (u * w * d + v * s) + B * (v * w * d - u * s) + C * (c + w * w * d);
  }
}
var SPARK = [1, 0.72, 0.34];

/**
 * Light of the own shot. fx.muzzle paints fire and smoke out there, hidden behind the weapon for the most part: its glare spills over the rim
 * of the muzzle and, thrown back by the smoke, falls on the weapon and the hands. Without fx.muzzle the glare is all there is.
 */
View.prototype._flash = function (r, fx) {
  var f = this.flash / FLASH, q = this.flashQ, c = this.cw, m = this.muz, k = this.kit.c, l, x, y, z, i, a;
  if (!(f > 0) || this.kit.cuts || !fx || !fx.spriteVm || (fx.muzzle && k.string)) return;
  if (fx.calm) f *= 0.45;
  if (k.rim && this.lick && fx.flame) {
    // a wide mouth hides its fire from the eye behind it: what shows are the tongues that lick around the rim. They burn in the world, behind
    // the weapon, which is drawn with a field of view of its own: at the same depth the same pixel lies elsewhere out there
    l = Math.tan(this.fov / 2) / Math.tan(this.vmFov / 2);
    F.dir(_ahead, this.W, 0, 0, -1);
    for (i = 0; i < LICKS; i++) {
      a = (i + 0.7 * Math.random()) / LICKS * 2 * Math.PI; q = 0.7 + 0.6 * Math.random();
      F.dir(_v, this.W, Math.cos(a), Math.sin(a), 0);
      x = (m[0] + _v[0] * k.rim) * l; y = (m[1] + _v[1] * k.rim) * l; z = m[2] + _v[2] * k.rim;
      _there[0] = c[0] * x + c[4] * y + c[8] * z + c[12]; _there[1] = c[1] * x + c[5] * y + c[9] * z + c[13]; _there[2] = c[2] * x + c[6] * y + c[10] * z + c[14];
      x = _v[0] * 0.9 * q + _ahead[0] * 1.5; y = _v[1] * 0.9 * q + _ahead[1] * 1.5; z = _v[2] * 0.9 * q + _ahead[2] * 1.5;
      fx.flame(_there[0], _there[1], _there[2], c[0] * x + c[4] * y + c[8] * z, c[1] * x + c[5] * y + c[9] * z, c[2] * x + c[6] * y + c[10] * z, 0.03 + 0.02 * q, 0.042 * l, 0.066 * q * l, 0.9);
    }
    q = this.flashQ;
  }
  this.lick = false;
  l = 1 - 0.08 / Math.max(0.3, -m[2]);                                                    // a little nearer than the rim
  x = m[0] * l; y = m[1] * l; z = m[2] * l;
  fx.spriteVm(c[0] * x + c[4] * y + c[8] * z + c[12], c[1] * x + c[5] * y + c[9] * z + c[13], c[2] * x + c[6] * y + c[10] * z + c[14], 0.07 + 0.13 * q, this.flashCol, 0.6 * f);
  y += 0.13; z += 0.16;
  r.addLight(c[0] * x + c[4] * y + c[8] * z + c[12], c[1] * x + c[5] * y + c[9] * z + c[13], c[2] * x + c[6] * y + c[10] * z + c[14], 1.5, 2.8 * f * q, 1.55 * f * q, 0.62 * f * q);
};
var FLASH = 0.055, POWDER = [1, 0.8, 0.5], GLOW = {}, LICKS = 10;                         // seconds; colours of burning powder and of the bolts; tongues around a wide mouth
var _ahead = [0, 0, 0], _there = [0, 0, 0];

/* -------------------------------------------------------------- scope */

/**
 * The Inkneedle's scope as the eye sees it: v in half picture heights from the centre. Works outwards from the lens: reticle etched
 * into the glass, exit pupil (its shadow comes in from the side to which the eye has slipped), lens edge, blackened tube with
 * baffles, brass eyepiece, then the dark housing. Colours are premultiplied; what is not covered stays the picture of the world.
 */
var SCOPE_VS = 'attribute vec2 aPos; uniform float uK; varying vec2 v; void main() { v = vec2(aPos.x * uK, aPos.y); gl_Position = vec4(aPos, 0.0, 1.0); }';
var SCOPE_FS = [
  '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
  'varying vec2 v;',
  'uniform vec4 uA;',                    // size of a pixel, opacity, radius of the lens, turn of the picture
  'uniform vec4 uP;',                    // slip of the eye x, y; 1 = aiming at somebody
  'uniform vec3 uL;',                    // light that falls on the brass
  'vec4 o;',
  'void put(vec3 c, float a) { o = vec4(c * a, a) + o * (1.0 - a); }',
  'float band(float x, float w) { return clamp((w - abs(x)) / uA.x + 0.5, 0.0, 1.0); }',
  'void main() {',
  '  float px = uA.x, R = uA.z, d = length(v), c = cos(uA.w), s = sin(uA.w);',
  '  vec2 q = mat2(c, s, -s, c) * v, a = abs(q);',
  '  o = vec4(0.0);',
  '  if (d < R + px) {',
  // hairlines that swell to posts at the rim, the lower one drawn like a needle; marks for lead and drop
  '    float hx = smoothstep(0.30, 0.62, a.x), hy = smoothstep(0.26, 0.60, a.y) * step(q.y, 0.0), thin = 0.62 * px;',
  '    float l = band(q.y, thin + 0.0075 * hx) * step(0.022, a.x);',
  '    l = max(l, band(q.x, thin + 0.0105 * hy) * step(0.022, a.y) * step(q.y, 0.30));',
  '    float m = max(band(a.x - 0.10, thin), max(band(a.x - 0.20, thin), band(a.x - 0.05, thin) * step(a.y, 0.007))) * step(a.y, 0.014);',
  '    float n = max(band(q.y + 0.06, thin) * step(a.x, 0.020), max(band(q.y + 0.12, thin) * step(a.x, 0.014), band(q.y + 0.18, thin) * step(a.x, 0.009)));',
  '    l = max(l, max(m, n));',
  // the etched groove catches light on its lower edge: keeps the lines readable at night
  '    float g = band(q.y + 1.5 * px, thin) * step(0.022, a.x) * (1.0 - hx) + band(q.x - 1.5 * px, thin) * step(0.022, a.y) * step(q.y, 0.30) * (1.0 - hy);',
  '    put(vec3(0.80, 0.78, 0.70), 0.20 * clamp(g, 0.0, 1.0));',
  '    put(vec3(0.030, 0.022, 0.020), 0.93 * l);',
  '    float e = length(q);',
  '    put(vec3(0.90, 0.20, 0.10) * (0.85 + 0.5 * uP.z), (0.30 + 0.25 * uP.z) * (1.0 - smoothstep(0.0, 0.020 + 0.01 * uP.z, e)));',
  '    put(vec3(0.93, 0.25, 0.13) + 0.25 * uP.z, 1.0 - smoothstep(1.4 * px, 2.4 * px, e));',
  // glass: darker towards the edge, then the shadow of the exit pupil
  '    put(vec3(0.0), 0.34 * smoothstep(0.70 * R, R, d));',
  '    float u = length(v + uP.xy), k = length(uP.xy);',
  '    put(vec3(0.004, 0.003, 0.003), smoothstep(R * 1.03 - 0.10 - 0.7 * k, R * 1.03 + 0.06, u) * smoothstep(0.0, 0.03, k + max(0.0, u - R * 0.96)));',
  '  }',
  // rim of the lens: a thin line of broken light
  '  vec2 n2 = v / max(d, 0.001);',
  '  float up = 0.5 + 0.5 * n2.y, side = 0.5 + 0.5 * dot(n2, vec2(-0.6, 0.8));',
  '  float rim = smoothstep(R - 1.6 * px, R, d);',
  '  float x = (d - R) / 0.11, tube = clamp(x, 0.0, 1.0);',
  // blackened wall of the tube with its baffles, lit from the far end
  '  float ring = 0.5 + 0.5 * cos(x * 31.0);',
  '  vec3 wall = vec3(0.010, 0.008, 0.007) + uL * (0.030 * (1.0 - tube) * (1.0 - up) + 0.012 * pow(ring, 6.0) * (0.3 + 0.7 * (1.0 - up)));',
  '  put(wall, rim);',
  '  put(vec3(0.75, 0.84, 1.0) * (0.25 + 0.75 * uL), 0.42 * band(d - R - 0.4 * px, 0.7 * px) * (0.25 + 0.75 * pow(1.0 - up, 2.0)));',
  // brass eyepiece: a turned ring, brightest where it faces the sky, with two engraved lines
  '  float y = (d - R - 0.11) / 0.17, in1 = smoothstep(-px / 0.17, px / 0.17, y) * (1.0 - smoothstep(1.0 - px / 0.17, 1.0 + px / 0.17, y));',
  '  float round1 = sin(clamp(y, 0.0, 1.0) * 3.1416), sh = pow(side, 3.0) * round1 + 0.30 * pow(1.0 - side, 6.0) * round1;',
  '  vec3 brass = vec3(0.50, 0.32, 0.12) * uL * (0.09 + 0.75 * sh) + vec3(1.0, 0.80, 0.48) * uL * 0.55 * pow(side, 24.0) * pow(round1, 5.0);',
  '  brass *= 1.0 - 0.6 * (band(y - 0.30, px / 0.17) + band(y - 0.74, px / 0.17));',
  '  brass *= 0.93 + 0.07 * sin(atan(v.y, v.x) * 260.0);',
  '  put(vec3(0.010, 0.008, 0.008) + uL * 0.010 * (1.0 - smoothstep(1.0, 2.0, y)), step(1.0, y));',
  '  put(brass, in1);',
  '  gl_FragColor = o * uA.y;',
  '}'
].join('\n');

/** Draw the scope over the finished picture. Call after r.render() while the first-person view is on; costs nothing when nobody aims through it. */
View.prototype.drawOverlay = function (r) {
  var a = this.scope, S = this.S, gl = r.gl, o = this.over, u, w = r.P.canvas.width, h = r.P.canvas.height, e = r.scene && r.scene.env, L = this.light, i, g = this.gait * this.pace;
  if (a <= 0.004 || !r.program) return;
  if (!o || o.r !== r) {
    o = this.over = { r: r, p: r.program(SCOPE_VS, SCOPE_FS, ['aPos']), b: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }
  for (i = 0; i < 3; i++) L[i] = e && e.sky ? clamp((e.sky[i] * 0.8 + e.sunCol[i] * 0.35) * (e.exposure || 1), 0.10, 1.1) : 0.7;
  if (r._fresh) r._fresh();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  gl.useProgram(o.p.p);
  u = o.p.u;
  if (r._attribs) r._attribs(1); else gl.enableVertexAttribArray(0);
  gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(u.uK, w / h);
  gl.uniform4f(u.uA, 2 / h, a, 0.70 + 0.18 * a - S[KZ] * 1.2, S[KR] * 0.5);
  // the eye slips: towards the side the scope lags behind, up under recoil, a little with the steps
  gl.uniform4f(u.uP, clamp(S[LOOKY] * 5 + S[KW] * 3 - S[BX] * 5 + Math.cos(this.phase) * 0.030 * g, -0.6, 0.6),
    clamp(-S[LOOKP] * 5 - S[KP] * 4 - S[BY] * 5 + Math.cos(2 * this.phase) * 0.022 * g, -0.6, 0.6) + (1 - a) * 0.5, this.m && this.m.onTarget ? 1 : 0, 0);
  gl.uniform3f(u.uL, L[0], L[1], L[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // leave the state as r.render() does
  gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  if (r._rest) r._rest();
};

/* -------------------------------------------------- plain stand-in */

/** hip place, height of the sight line above the grip */
var PLAIN = {
  pulsar: [0.17, -0.185, -0.34, 0.160], hornet: [0.17, -0.18, -0.36, 0.139], breaker: [0.17, -0.185, -0.33, 0.139], tricore: [0.17, -0.185, -0.33, 0.161], farsight: [0.17, -0.19, -0.3, 0.146], comet: [0.2, -0.22, -0.3, 0.206],
  sidekick: [0.16, -0.16, -0.42, 0.119], zip: [0.16, -0.16, -0.42, 0.125], verdict: [0.16, -0.165, -0.42, 0.133], shiv: [0.2, -0.2, -0.42], arcblade: [0.24, -0.26, -0.44], quake: [0.26, -0.3, -0.42]
};

/** Neither model nor hands are loaded: the weapon built from boxes, with one arm. */
View.prototype._plain = function (r, cam, p, fx) {
  var s = p.cur(), def = s.def, h = PLAIN[s.id], m = this._m, a = this._x, e = def.kind === 'melee' ? 0 : p.ads, A = this.A, cut = def.kind === 'melee', i, g = this.gait * this.pace;
  if (!h) return;
  this.scope = def.scope ? M.smooth((p.ads - 0.55) / 0.3) : 0;
  if (this.scope > 0.97) return;
  F.set(_n, M.lerp(h[0], 0, e) - Math.cos(p.walkPhase) * 0.01 * g * (1 - e) - this.swayX * 0.25, M.lerp(h[1], -(h[3] || 0.12), e) + this.swayY * 0.2 - Math.cos(2 * p.walkPhase) * 0.007 * g * (1 - e), h[2] + 0.06 * e + this.rec * 0.05,
    this.rec * 0.07 + this.swayY * 0.5 + (cut ? 0.95 : 0) - this.sprint * 0.12, this.swayX * 0.6 + (cut ? -0.25 : this.sprint * 0.42), this.swayX * 0.5 + (cut ? 1 : 0));
  F.add(_n, A, 1);
  F.mat(a, _n);
  m4.multiply(m, this.cw, a);
  if (!s.mesh || !(s.mesh.model || s.mesh.old || s.mesh.count)) return;         // its files are still on their way: no arm without a weapon either
  r.draw(s.mesh, m, 2, null, 0.55);
  this.shown = !cut;
  i = Models.WEAPON_PARTS && Models.WEAPON_PARTS[s.id];
  if (i && i.muzzle) F.point(this.muz, _n, i.muzzle[0], i.muzzle[1], i.muzzle[2] - 0.04);
  if (Assets.fpArm) {
    if (cut) { F.point(_v, _n, 0, 0, 0.05); F.set(_n, _v[0], _v[1], _v[2], -0.75, 0.42, 0); } else { F.set(_b, 0.012, -0.075, 0.03, -0.42, 0.22, 0); F.mul(_n, _n, _b); }
    F.mat(a, _n); m4.multiply(m, this.cw, a);
    r.draw(Assets.fpArm, m, 2, null, 0.4);
  }
  this._flash(r, fx);
};

module.exports = View;
