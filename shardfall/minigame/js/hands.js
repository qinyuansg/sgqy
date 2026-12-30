'use strict';
/**
 * The player's own arms: finger poses and two-bone arm IK for the skins `hands_ibis` / `hands_hart`
 * (28 joints, order of gear.HAND_JOINTS: fore hand th1 th2 th3 in1 in2 in3 mi1 mi2 ri1 ri2 pi1 pi2, first L, then R).
 *
 * Every hand has a canonical frame that does not depend on the bind pose of the skin: origin = wrist joint, -Z = towards the
 * knuckles, +Y = thumb side, X = through the palm. With an identity rotation both hands are stretched out forwards, thumbs up;
 * the right palm looks to the left (-X), the left palm to the right. Data is written for the RIGHT hand and mirrored for the left.
 *
 *   var rig = Hands.rig(Assets.skin('hands_ibis'));          // null when the skin lacks joints
 *   rig.arm[1].solve(wrist, fingers, pole);                  // 0 = left, 1 = right; wrist = frame in view space
 *   r.drawSkin(skin, rig.bones, { vm: 1 });
 *
 * A frame is [x, y, z, qx, qy, qz, qw]: position and unit quaternion. Nothing here allocates after construction.
 */
var DEG = Math.PI / 180;

/* ------------------------------------------------------------- frames */

function rot(o, q, k, x, y, z) {
  var a = q[k], b = q[k + 1], c = q[k + 2], w = q[k + 3];
  var tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty;
  o[1] = y + w * ty + c * tx - a * tz;
  o[2] = z + w * tz + a * ty - b * tx;
  return o;
}

var _v = [0, 0, 0], _u = [0, 0, 0], _m9 = new Float64Array(9), _l6 = new Float64Array(6);

var F = {
  /** Angles in radians. Order as a head turns: yaw (left +), then pitch (up +), then roll (top to the left +). */
  set: function (o, x, y, z, pitch, yaw, roll) {
    var cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cz = Math.cos(roll / 2), sz = Math.sin(roll / 2);
    var ax = cy * sx, ay = sy * cx, az = -sy * sx, aw = cy * cx;
    o[0] = x; o[1] = y; o[2] = z;
    o[3] = ax * cz + ay * sz; o[4] = ay * cz - ax * sz; o[5] = aw * sz + az * cz; o[6] = aw * cz - az * sz;
    return o;
  },
  make: function (x, y, z, pitch, yaw, roll) { return F.set([0, 0, 0, 0, 0, 0, 1], x || 0, y || 0, z || 0, pitch || 0, yaw || 0, roll || 0); },
  copy: function (o, a) { for (var i = 0; i < 7; i++) o[i] = a[i]; return o; },
  /** o = a then b, both read as "frame b given inside frame a" */
  mul: function (o, a, b) {
    var ax = a[3], ay = a[4], az = a[5], aw = a[6], bx = b[3], by = b[4], bz = b[5], bw = b[6];
    rot(_v, a, 3, b[0], b[1], b[2]);
    o[0] = a[0] + _v[0]; o[1] = a[1] + _v[1]; o[2] = a[2] + _v[2];
    o[3] = aw * bx + ax * bw + ay * bz - az * by;
    o[4] = aw * by - ax * bz + ay * bw + az * bx;
    o[5] = aw * bz + ax * by - ay * bx + az * bw;
    o[6] = aw * bw - ax * bx - ay * by - az * bz;
    return o;
  },
  inv: function (o, a) {
    var x = a[0], y = a[1], z = a[2];
    o[3] = -a[3]; o[4] = -a[4]; o[5] = -a[5]; o[6] = a[6];
    rot(_v, o, 3, x, y, z);
    o[0] = -_v[0]; o[1] = -_v[1]; o[2] = -_v[2];
    return o;
  },
  /** Blend by t, the short way round. */
  mix: function (o, a, b, t) {
    var s = 1 - t, k = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -t : t, i;
    for (i = 0; i < 3; i++) o[i] = a[i] * s + b[i] * t;
    for (i = 3; i < 7; i++) o[i] = a[i] * s + b[i] * k;
    return F.norm(o);
  },
  norm: function (o) {
    var l = 1 / (Math.sqrt(o[3] * o[3] + o[4] * o[4] + o[5] * o[5] + o[6] * o[6]) || 1);
    o[3] *= l; o[4] *= l; o[5] *= l; o[6] *= l;
    return o;
  },
  /** Shift o by the offset a and turn it about its own origin, both in the axes that o itself is given in; t = share of a. */
  add: function (o, a, t) {
    var s = a[6] < 0 ? -t : t, x = a[3] * s, y = a[4] * s, z = a[5] * s, w = 1 - t + a[6] * s, bx = o[3], by = o[4], bz = o[5], bw = o[6];
    o[0] += a[0] * t; o[1] += a[1] * t; o[2] += a[2] * t;
    o[3] = w * bx + x * bw + y * bz - z * by;
    o[4] = w * by - x * bz + y * bw + z * bx;
    o[5] = w * bz + x * by - y * bx + z * bw;
    o[6] = w * bw - x * bx - y * by - z * bz;
    return F.norm(o);
  },
  /** a or its twin quaternion, whichever is closer to b: neighbours of a track have to lie on the same side. */
  near: function (a, b) {
    if (a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0) { a[3] = -a[3]; a[4] = -a[4]; a[5] = -a[5]; a[6] = -a[6]; }
    return a;
  },
  point: function (o, a, x, y, z) { rot(o, a, 3, x, y, z); o[0] += a[0]; o[1] += a[1]; o[2] += a[2]; return o; },
  dir: function (o, a, x, y, z) { return rot(o, a, 3, x, y, z); },
  /** Rotation that looks along d with +Y as close to p as possible. d and p need not be normalised or perpendicular. */
  look: function (o, dx, dy, dz, px, py, pz) {
    _l6[0] = dx; _l6[1] = dy; _l6[2] = dz; _l6[3] = px; _l6[4] = py; _l6[5] = pz;
    return F.along(o, _l6, 0, _l6, 3);
  },
  /** The same with d and p read from arrays at i and j. */
  along: function (o, d, i, p, j) {
    var zx = -d[i], zy = -d[i + 1], zz = -d[i + 2], px = p[j], py = p[j + 1], pz = p[j + 2], l = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1), m = _m9;
    zx *= l; zy *= l; zz *= l;
    var xx = py * zz - pz * zy, xy = pz * zx - px * zz, xz = px * zy - py * zx;
    l = Math.sqrt(xx * xx + xy * xy + xz * xz);
    if (l < 1e-6) { xx = 1 - zx * zx; xy = -zx * zy; xz = -zx * zz; l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1; }
    xx /= l; xy /= l; xz /= l;
    m[0] = xx; m[1] = xy; m[2] = xz; m[3] = zy * xz - zz * xy; m[4] = zz * xx - zx * xz; m[5] = zx * xy - zy * xx; m[6] = zx; m[7] = zy; m[8] = zz;
    return basis(o, m);
  },
  /** Column-major 4x4 matrix of a frame. */
  mat: function (m, a) {
    var x = a[3], y = a[4], z = a[5], w = a[6];
    m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + w * z); m[2] = 2 * (x * z - w * y); m[3] = 0;
    m[4] = 2 * (x * y - w * z); m[5] = 1 - 2 * (x * x + z * z); m[6] = 2 * (y * z + w * x); m[7] = 0;
    m[8] = 2 * (x * z + w * y); m[9] = 2 * (y * z - w * x); m[10] = 1 - 2 * (x * x + y * y); m[11] = 0;
    m[12] = a[0]; m[13] = a[1]; m[14] = a[2]; m[15] = 1;
    return m;
  },
  /** Frame of the matrix at m[k]; scale is dropped. */
  from: function (o, m, k) {
    var a = 1 / (Math.sqrt(m[k] * m[k] + m[k + 1] * m[k + 1] + m[k + 2] * m[k + 2]) || 1);
    var b = 1 / (Math.sqrt(m[k + 4] * m[k + 4] + m[k + 5] * m[k + 5] + m[k + 6] * m[k + 6]) || 1);
    var c = 1 / (Math.sqrt(m[k + 8] * m[k + 8] + m[k + 9] * m[k + 9] + m[k + 10] * m[k + 10]) || 1);
    for (var i = 0; i < 3; i++) { _m9[i] = m[k + i] * a; _m9[3 + i] = m[k + 4 + i] * b; _m9[6 + i] = m[k + 8 + i] * c; }
    basis(o, _m9);
    o[0] = m[k + 12]; o[1] = m[k + 13]; o[2] = m[k + 14];
    return o;
  }
};

/** Quaternion of a rotation given by its three columns in m; the position stays. Numbers travel in arrays: as arguments they would be boxed. */
function basis(o, m) {
  var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], t = a + e + i, s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; o[6] = s / 4; o[3] = (f - h) / s; o[4] = (g - c) / s; o[5] = (b - d) / s; }
  else if (a > e && a > i) { s = Math.sqrt(1 + a - e - i) * 2; o[6] = (f - h) / s; o[3] = s / 4; o[4] = (d + b) / s; o[5] = (g + c) / s; }
  else if (e > i) { s = Math.sqrt(1 + e - a - i) * 2; o[6] = (g - c) / s; o[3] = (d + b) / s; o[4] = s / 4; o[5] = (h + f) / s; }
  else { s = Math.sqrt(1 + i - a - e) * 2; o[6] = (b - d) / s; o[3] = (g + c) / s; o[4] = (h + f) / s; o[5] = s / 4; }
  return F.norm(o);
}

/** o = a turned about its own axis n by the angle g[i] - z[k]; positions are ignored. */
function turn(o, a, n, g, i, z, k) {
  var t = g[i] - z[k], s = Math.sin(t / 2), bx = n[0] * s, by = n[1] * s, bz = n[2] * s, bw = Math.cos(t / 2), ax = a[3], ay = a[4], az = a[5], aw = a[6];
  o[3] = aw * bx + ax * bw + ay * bz - az * by;
  o[4] = aw * by - ax * bz + ay * bw + az * bx;
  o[5] = aw * bz + ax * by - ay * bx + az * bw;
  o[6] = aw * bw - ax * bx - ay * by - az * bz;
  return o;
}

/* --------------------------------------------------------- finger poses */

/**
 * A pose is 23 numbers, angles in radians, for the right hand:
 *   0 index  spread, knuckle, middle joint, end joint
 *   4 middle spread, knuckle, rest        7 ring    10 little finger    (their two end bones are one joint: `rest` bends the middle joint)
 *  13 thumb  direction of the hand bone, direction of the next bone, direction the pad faces (canonical axes), bend of the end joint
 * Angles are absolute (0 = straight), so a pose looks the same on any skin whatever its bind pose is. Spread + = towards the thumb.
 */
var POSE = 23;

/** Pose from degrees: index [s, k, m, e], middle, ring, little [s, k, m], thumb [bone, bone, pad, end]. */
function pose(a, b, c, d, t) {
  var o = [], i;
  a.concat(b, c, d).forEach(function (v) { o.push(v * DEG); });
  for (i = 0; i < 3; i++) o.push(t[i][0], t[i][1], t[i][2]);
  o.push(t[3] * DEG);
  return o;
}

/** Pose from 23 numbers in the order above, angles in degrees (output of view-fit.js). */
function poseOf(a) { return a.map(function (v, i) { return i > 12 && i < 22 ? v : v * DEG; }); }

function mixPose(o, a, b, t) { for (var i = 0; i < POSE; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; }

/* ---------------------------------------------------------------- arms */

var NAMES = 'fore hand th1 th2 th3 in1 in2 in3 mi1 mi2 ri1 ri2 pi1 pi2'.split(' ');
var FORE = 0, HAND = 1, TH = 2;
/** first joint, joints, first value of the pose, how far the flexion axis is turned so that curled fingertips meet at the thumb's root */
var FING = [[5, 3, 0, -3], [8, 2, 4, 2], [10, 2, 7, 8], [12, 2, 10, 15]];
var ON = [-1, 0, 1, 2, 3, 1, 5, 6, 1, 8, 1, 10, 1, 12];      // joint that each joint hangs on
var UPPER = 0.29;             // upper arm of a 1.78 m person

function sub(a, i, j) { return [a[i * 3] - a[j * 3], a[i * 3 + 1] - a[j * 3 + 1], a[i * 3 + 2] - a[j * 3 + 2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function unit(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function mad(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function flat(a, n) { return unit(mad(a, n, -dot(a, n))); }

function Arm(skel, suffix, side, bones) {
  var i, k, p;
  this.side = side;                                // -1 left, 1 right
  this.bones = bones;
  this.idx = []; this.b = [];
  for (i = 0; i < NAMES.length; i++) {
    k = skel.names.indexOf(NAMES[i] + suffix);
    if (k < 0) k = skel.names.indexOf(suffix + '_' + NAMES[i]);
    if (k < 0) { this.bad = true; return; }
    p = skel.pos[k];
    this.idx.push(k); this.b.push(p[0], p[1], p[2]);
  }
  var b = this.b, f = unit(sub(b, 8, HAND)), s = flat(sub(b, 5, 12), f), n = side > 0 ? cross(s, f) : cross(f, s), a = unit(sub(b, HAND, FORE));
  this.len = Math.sqrt(dot(sub(b, HAND, FORE), sub(b, HAND, FORE)));
  this.palm = Math.sqrt(dot(sub(b, 8, HAND), sub(b, 8, HAND)));       // wrist to the middle knuckle
  this.link = new Float64Array(b.length);                             // way from the joint before to each joint
  for (i = 3; i < b.length; i++) this.link[i] = b[i] - b[ON[Math.floor(i / 3)] * 3 + i % 3];
  this.hq = F.look(F.make(), f[0], f[1], f[2], s[0], s[1], s[2]);     // canonical axes in the bind pose ...
  this.fq = F.look(F.make(), a[0], a[1], a[2], s[0], s[1], s[2]);
  this.hi = F.inv(F.make(), this.hq); this.fi = F.inv(F.make(), this.fq);
  /* fingers: flexion axis, spread axis and what the bind pose already has: sideways, knuckle, middle and end joint */
  this.fing = [];
  for (i = 0; i < 4; i++) {
    var g = FING[i], j = g[0], d1 = unit(sub(b, j + 1, j)), r = flat(d1, n), kx = g[3] * DEG, axis = unit(mad(cross(r, n), r, side * Math.tan(kx)));
    var m0 = Math.asin(Math.max(-1, Math.min(1, dot(d1, n)))), p0 = 0.3;
    if (g[1] > 2) { var d2 = unit(sub(b, j + 2, j + 1)); p0 = Math.atan2(dot(cross(d1, d2), axis), dot(d1, d2)); }
    var s0 = Math.atan2(dot(r, s), dot(r, f));      // sideways direction in the bind pose
    if (i) p0 = this.fing[0].z[2] * 1.35;           // the two-joint fingers rest about as much bent as the index finger next to them
    this.fing.push({ j: j, n: g[1], v: g[2], ax: axis, sp: mad([0, 0, 0], n, side > 0 ? -1 : 1), z: new Float64Array([s0, m0, p0, p0 * 0.6]) });
  }
  /* thumb: where its pad looks */
  var t1 = unit(sub(b, TH + 1, TH)), t2 = unit(sub(b, TH + 2, TH + 1)), bend = mad(t2, t1, -dot(t1, t2)), pad = mad(mad([0, 0, 0], s, -0.85), n, 0.55);
  if (dot(bend, bend) > 0.02) pad = mad(unit(bend), unit(pad), 0.8);
  this.t1 = F.inv(F.make(), F.look(F.make(), t1[0], t1[1], t1[2], pad[0], pad[1], pad[2]));
  this.t2 = F.inv(F.make(), F.look(F.make(), t2[0], t2[1], t2[2], pad[0], pad[1], pad[2]));
  this.tx = unit(cross(t2, pad));
  this.ip0 = new Float64Array([12 * DEG]);
  /* results of the last solve, for tests and for things attached to the arm */
  this.home = [side * 0.19, -0.23, 0.08];          // shoulder joint; `shoulder` may move away from it
  this.shoulder = this.home.slice();
  this.lead = 0;                                   // 0..1 the elbow goes where `pole` says, whatever the upper arm allows (it is never seen)
  this.elbow = [0, 0, 0]; this.wrist = F.make();
  this.pos = new Float64Array(NAMES.length * 3); this.rot = [];
  for (i = 0; i < NAMES.length; i++) this.rot.push(F.make());
  this.bend = 0; this.dev = 0; this.stretch = 1;
}

/** Write joint j: rotation q (frame), position v; `st` stretches along the bind direction of the forearm. */
Arm.prototype._put = function (j, q, v, st) {
  var x = v[0], y = v[1], z = v[2], B = this.bones, o = this.idx[j] * 12, b = this.b, bx = b[j * 3], by = b[j * 3 + 1], bz = b[j * 3 + 2], p = this.pos, a = q[3], c = q[4], d = q[5], w = q[6];
  var r0 = 1 - 2 * (c * c + d * d), r1 = 2 * (a * c - w * d), r2 = 2 * (a * d + w * c);
  var r3 = 2 * (a * c + w * d), r4 = 1 - 2 * (a * a + d * d), r5 = 2 * (c * d - w * a);
  var r6 = 2 * (a * d - w * c), r7 = 2 * (c * d + w * a), r8 = 1 - 2 * (a * a + c * c);
  p[j * 3] = x; p[j * 3 + 1] = y; p[j * 3 + 2] = z;
  if (q !== this.rot[j]) F.copy(this.rot[j], q);
  if (st > 1.0001) {                               // R * (1 + (st - 1) * d dT)
    var k = st - 1, ux = b[3] - b[0], uy = b[4] - b[1], uz = b[5] - b[2], l = 1 / this.len, e;
    ux *= l; uy *= l; uz *= l;
    e = (r0 * ux + r1 * uy + r2 * uz) * k; r0 += e * ux; r1 += e * uy; r2 += e * uz;
    e = (r3 * ux + r4 * uy + r5 * uz) * k; r3 += e * ux; r4 += e * uy; r5 += e * uz;
    e = (r6 * ux + r7 * uy + r8 * uz) * k; r6 += e * ux; r7 += e * uy; r8 += e * uz;
  }
  B[o] = r0; B[o + 1] = r1; B[o + 2] = r2; B[o + 3] = x - (r0 * bx + r1 * by + r2 * bz);
  B[o + 4] = r3; B[o + 5] = r4; B[o + 6] = r5; B[o + 7] = y - (r3 * bx + r4 * by + r5 * bz);
  B[o + 8] = r6; B[o + 9] = r7; B[o + 10] = r8; B[o + 11] = z - (r6 * bx + r7 * by + r8 * bz);
};

/** Fold the whole arm into one point far below the camera: it draws nothing. */
Arm.prototype.hide = function () {
  for (var j = 0; j < NAMES.length; j++) {
    var o = this.idx[j] * 12;
    for (var i = 0; i < 12; i++) this.bones[o + i] = 0;
    this.bones[o + 7] = -9; this.bones[o + 11] = 9;
  }
  this.hidden = true;
};

var _d = [0, 0, 0], _th = new Float64Array(9), _q = F.make(), _r = F.make(), _h = F.make();

/**
 * Place the arm. w = wrist frame (canonical hand axes) in view space, g = finger pose, pole = direction from the wrist
 * in which the elbow would like to be, tx / ty = tangents of the half view angles: the elbow, where the sleeve is cut off, is
 * kept outside of the picture.
 */
Arm.prototype.solve = function (w, g, pole, tx, ty) {
  var L = this.len, E = this.elbow, st = 1, i;
  this.hidden = false;
  F.copy(this.wrist, w);
  this._elbow(w, pole, tx, ty);
  this._joint(w, tx, ty);
  while (st < 1.45 && !clear(w, _d, L * st, tx, ty)) st += 0.05;                      // better a forearm that is a little too long
  this.stretch = st;
  for (i = 0; i < 3; i++) { E[i] = w[i] + _d[i] * L * st; _u[i] = -_d[i]; }
  /* ---- forearm: follows the turn of the hand, so nothing is wrung at the wrist ---- */
  rot(_v, w, 3, 0, 1, 0);
  F.along(_q, _u, 0, _v, 0);
  F.mul(_r, _q, this.fi);
  this._put(FORE, _r, E, st);
  // how far the wrist is bent: towards the palm or the back of the hand / towards the little finger (> 0) or the thumb
  F.inv(_r, w); rot(_v, _r, 3, _d[0], _d[1], _d[2]);
  this.bend = Math.atan2(_v[0] * this.side, _v[2]); this.dev = -Math.asin(Math.max(-1, Math.min(1, _v[1])));
  F.mul(_h, w, this.hi);
  this._put(HAND, _h, w, 1);
  this._fingers(w, g);
};

/** _d = direction from the wrist to the elbow: on the circle the two bones allow, near a straight wrist and the wanted side, out of sight. */
Arm.prototype._elbow = function (w, pole, tx, ty) {
  var L = this.len, sh = this.shoulder, i, k, l, out;
  rot(_d, w, 3, 0, 0, 1);
  for (i = 0; i < 3; i++) _d[i] = _d[i] * 0.62 + pole[i] * 0.38;
  l = 1 / (Math.sqrt(dot(_d, _d)) || 1);
  var dx = _d[0] * l * L, dy = _d[1] * l * L, dz = _d[2] * l * L;
  var ux = w[0] - sh[0], uy = w[1] - sh[1], uz = w[2] - sh[2], d = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-6;
  ux /= d; uy /= d; uz /= d;
  d = Math.max(0.12, Math.min(d, (UPPER + L) * 0.985));       // too far or too near: the shoulder gives way, the hand never leaves its grip
  var a = (UPPER * UPPER - L * L + d * d) / (2 * d) - d, h = Math.sqrt(Math.max(0.0004, UPPER * UPPER - (a + d) * (a + d)));
  dx -= ux * a; dy -= uy * a; dz -= uz * a;
  k = dx * ux + dy * uy + dz * uz; dx -= ux * k; dy -= uy * k; dz -= uz * k;
  l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (l < 1e-5) { dx = uy * ux; dy = uy * uy - 1; dz = uy * uz; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; }
  var ex = ux * a + dx / l * h, ey = uy * a + dy / l * h, ez = uz * a + dz / l * h, fx = pole[0] * 0.85, fy = pole[1] * 1.17, fz = pole[2] * 0.58;
  l = Math.sqrt(ex * ex + ey * ey + ez * ez); k = this.lead;
  ex = ex / l * (1 - k) + pole[0] * k; ey = ey / l * (1 - k) + pole[1] * k; ez = ez / l * (1 - k) + pole[2] * k;
  /* the cut end of the sleeve must not be seen: lower the elbow on the wanted side */
  for (i = 0; i <= 8; i++) {
    out = i / 8;
    _d[0] = ex + (fx - ex) * out; _d[1] = ey + (fy - ey) * out; _d[2] = ez + (fz - ez) * out;
    l = Math.sqrt(dot(_d, _d)) || 1; _d[0] /= l; _d[1] /= l; _d[2] /= l;
    if (clear(w, _d, L, tx, ty)) break;
  }
};

/**
 * A wrist gives way only so far (FLEX towards palm and back of the hand, ULNAR towards the little finger, RADIAL towards the thumb): where a
 * quick blow asks for more, the elbow goes along. Changes _d; never so far that the end of the sleeve would come into the picture.
 */
Arm.prototype._joint = function (w, tx, ty) {
  var x, y, z, a, m, l, i, k;
  F.inv(_r, w); rot(_v, _r, 3, _d[0], _d[1], _d[2]);
  x = _v[0]; y = _v[1]; z = _v[2];
  a = Math.acos(z > 1 ? 1 : (z < -1 ? -1 : z)); l = Math.sqrt(x * x + y * y);
  if (a < 0.4 || l < 1e-4) return;
  x /= l; y /= l;
  m = 1 / Math.sqrt(x * x / (FLEX * FLEX) + y * y / (y < 0 ? ULNAR * ULNAR : RADIAL * RADIAL));
  if (a <= m * KNEE) return;
  a = m * (1 - (1 - KNEE) * Math.exp((KNEE - a / m) / (1 - KNEE)));                    // comes to the limit without a corner
  rot(_t, w, 3, x * Math.sin(a), y * Math.sin(a), Math.cos(a));
  _e[0] = _d[0]; _e[1] = _d[1]; _e[2] = _d[2];
  for (i = 0; i <= 6; i++) {
    k = i / 6;
    _d[0] = _t[0] + (_e[0] - _t[0]) * k; _d[1] = _t[1] + (_e[1] - _t[1]) * k; _d[2] = _t[2] + (_e[2] - _t[2]) * k;
    l = 1 / (Math.sqrt(dot(_d, _d)) || 1); _d[0] *= l; _d[1] *= l; _d[2] *= l;
    if (clear(w, _d, this.len * 1.3, tx, ty)) return;
  }
};
var FLEX = 68 * DEG, ULNAR = 42 * DEG, RADIAL = 28 * DEG, KNEE = 0.86, _t = [0, 0, 0], _e = [0, 0, 0];

/** Is the elbow at distance l from the wrist outside of the picture? 10 cm allow for the sleeve. */
function clear(w, d, l, tx, ty) {
  var z = Math.max(0, -(w[2] + d[2] * l)), x = Math.abs(w[0] + d[0] * l), y = Math.abs(w[1] + d[1] * l);
  return x > z * tx + 0.1 || y > z * ty + 0.1;
}

/** Fingers of pose g on the hand _h. */
Arm.prototype._fingers = function (w, g) {
  var i, k = this.side;
  for (i = 0; i < 4; i++) {
    var f = this.fing[i], j = f.j, v = f.v, R = this.rot[j];
    turn(R, _h, f.sp, g, v, f.z, 0);
    turn(R, R, f.ax, g, v + 1, f.z, 1);
    this._chain(j);
    turn(this.rot[j + 1], R, f.ax, g, v + 2, f.z, 2);
    this._chain(j + 1);
    if (f.n > 2) { turn(this.rot[j + 2], this.rot[j + 1], f.ax, g, v + 3, f.z, 3); this._chain(j + 2); }
  }
  for (i = 0; i < 9; i++) _th[i] = g[13 + i] * (i % 3 ? 1 : k);
  F.along(_q, _th, 0, _th, 6); F.mul(_r, w, _q); F.mul(this.rot[TH], _r, this.t1);
  this._chain(TH);
  F.along(_q, _th, 3, _th, 6); F.mul(_r, w, _q); F.mul(this.rot[TH + 1], _r, this.t2);
  this._chain(TH + 1);
  turn(this.rot[TH + 2], this.rot[TH + 1], this.tx, g, 22, this.ip0, 0);
  this._chain(TH + 2);
};

/** Put joint j, turned as rot[j] says, to the end of the bone before it. No numbers as arguments: they would be boxed, forty of them per arm and frame. */
Arm.prototype._chain = function (j) {
  var L = this.link, P = this.pos, p = ON[j] * 3, q = this.rot[ON[j]], a = q[3], b = q[4], c = q[5], w = q[6], x = L[j * 3], y = L[j * 3 + 1], z = L[j * 3 + 2];
  var tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  _u[0] = P[p] + x + w * tx + b * tz - c * ty;
  _u[1] = P[p + 1] + y + w * ty + c * tx - a * tz;
  _u[2] = P[p + 2] + z + w * tz + a * ty - b * tx;
  this._put(j, this.rot[j], _u, 1);
};

/**
 * Wrist frame of a hand whose palm touches the point c.p with the orientation c.q (canonical axes): a palm is about 1.6 cm thick
 * from the hand bones to the skin, its centre lies at 0.74 of the way to the knuckles.
 */
Arm.prototype.wristOf = function (o, c) {
  rot(_u, c, 3, this.side * 0.016, 0, this.palm * 0.74);
  o[3] = c[3]; o[4] = c[4]; o[5] = c[5]; o[6] = c[6];
  o[0] = c[0] + _u[0]; o[1] = c[1] + _u[1]; o[2] = c[2] + _u[2];
  return o;
};

/**
 * Where things are held, as a frame inside a palm frame: 'palm' = on the skin in the middle, 'pinch' = between the tips of thumb
 * and index finger of pose g, 'fist' = axis of the tunnel that the bent fingers form.
 */
Arm.prototype.hold = function (g, what) {
  var o = F.make(), p = this.pos, w = F.make(), c = [this.side * 0.016, 0, this.palm * 0.74], live = this.bones, i, a, b;
  if (what === 'palm') return o;
  this.bones = new Float32Array(live.length);      // only measured: the arm in the picture stays as it is
  this.solve(w, g, [0, 0, 1], 0.1, 0.1);
  this.bones = live;
  if (what === 'pinch') { a = this.tip(TH + 2, 0.02, g[22], this.tx); b = this.tip(7, 0.016, g[3], this.fing[0].ax); }
  else { a = [p[24], p[25], p[26]]; b = this.tip(9, 0.036, g[6], this.fing[1].ax); }          // middle knuckle and middle fingertip
  for (i = 0; i < 3; i++) o[i] = (a[i] + b[i]) / 2 - (w[i] - c[i]);
  return o;
};

/** Fingertip of the last solve: l metres beyond joint j, whose bone is bent by `bend` about its axis against the bone before it. */
Arm.prototype.tip = function (j, l, bend, axis) {
  var p = this.pos, k = j * 3, d = unit([p[k] - p[k - 3], p[k + 1] - p[k - 2], p[k + 2] - p[k - 1]]), n = rot([0, 0, 0], this.rot[j], 3, axis[0], axis[1], axis[2]);
  d = mad(mad([0, 0, 0], d, Math.cos(bend)), cross(n, d), Math.sin(bend));
  return mad([p[k], p[k + 1], p[k + 2]], d, l);
};

function rig(skin) {
  if (!skin || !skin.skel || !skin.skel.names) return null;
  var n = skin.skel.names.length, bones = new Float32Array(12 * n), i;
  for (i = 0; i < n; i++) bones[i * 12] = bones[i * 12 + 5] = bones[i * 12 + 10] = 1;
  var arm = [new Arm(skin.skel, 'L', -1, bones), new Arm(skin.skel, 'R', 1, bones)];
  return arm[0].bad || arm[1].bad ? null : { skin: skin, bones: bones, arm: arm };
}

module.exports = { F: F, rig: rig, pose: pose, poseOf: poseOf, mixPose: mixPose, POSE: POSE, NAMES: NAMES, rot: rot };
