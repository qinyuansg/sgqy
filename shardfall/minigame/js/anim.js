'use strict';
/**
 * Run-time animation of one fighter. Knows nothing about the game: feed it a plain input object, read bones, weapon and sockets.
 *
 *   var lib = Anim.library(doc)                       // once: doc = Assets.clips() (streams already decoded)
 *   var a = new Anim(lib, skel)                       // skel = Assets.skin(id).skel: {names, parent, pos}
 *   a.update(dt, inp)                                 // every frame, no allocations
 *   a.bones  Float32Array(12 * 29)  bind pose -> world, three rows of a 3x4 matrix per joint
 *   a.weapon Float32Array(16)       model matrix of the weapon in the right hand (column-major, world)
 *   a.socket(name, out)             muzzle handR handL head eyes chest hips footL footR scarfA scarfB (world)
 *   a.play(clip, {rate, fade, from, to}), a.fire(k), a.hit(dx, dz, k), a.reset(x, y, z, yaw)
 *
 * Input object (metres, seconds, radians; everything has a neutral default, see Anim.input()):
 *   x y z        feet of the body; y already smoothed over steps (actor.y - actor.stepUp)
 *   lag          metres that this y is still behind the ground which the body has reached (actor.stepUp): + up, - down
 *   yaw pitch    where the fighter aims; vx vy vz velocity
 *   ground 0|1, crouch 0|1, sprint 0|1, slide 0|1, wade water depth, phase gait in cycles (integer = left foot lands, +0.5 = right) or -1
 *   mantle       null or {t, dur, y0, y1, x0, z0, dx, dz} (actor.mantle)
 *   cls          'long' | 'pistol' | 'launcher' | 'knife' | 'fan' | 'mallet' | 'none'
 *   grip         {R, L, mag, sight, muzzle: [x, y, z] in weapon space}; mag and L may move while the weapon plays its clips.
 *                seat = share of the reload after which the left hand comes back from mag to L (default 0.8);
 *                belt 1 = mag stays where it is, the hand fetches what is loaded from the belt
 *   ads 0..1, up 0..1 (weapon raised, 0 = low ready), reload -1 or progress 0..1, draw 0..1 how far the weapon is lowered to be changed
 *   item         anything that names the thing in the hand: when it changes, the hands go over from the old grip to the new one
 *   stun 0..1, stow 0..1 (weapon slung on the back), look null or [yaw, pitch] relative to the body, lookW 0..1, relax 0..1 (easy stance)
 *   floor        function (x, z, y) -> height of the ground under a point, not above y + 0.4
 *
 * How it works. The clips give the pose of the body; their feet are stored as paths of the ball of the foot. Every gait clip is
 * turned and stretched so that its standing foot moves exactly as fast as the real ground, then the paths are blended and the legs
 * solved by two-bone IK. A standing foot is locked to its spot in the world. Without locomotion the feet stay where they are and
 * take proper steps when the body turns or drifts too far.
 */
var M = require('./math');

var NAMES = ('hips spine chest neck head clavL armL foreL handL clavR armR foreR handR thighL shinL footL toeL thighR shinR footR toeR ' +
  'skF skB skL skR skF2 skB2 skL2 skR2').split(' ');
var HIPS = 0, SPINE = 1, CHEST = 2, NECK = 3, HEAD = 4, CLAV = [5, 9], ARM = [6, 10], FORE = [7, 11], HAND = [8, 12];
var THIGH = [13, 17], SHIN = [14, 18], FOOT = [15, 19], TOE = [16, 20], NJ = 29, NB = 21;       // NB: joints that clips animate
var PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19, 0, 0, 0, 0, 21, 22, 23, 24];
var DEG = Math.PI / 180, TAU = Math.PI * 2, PI = Math.PI;
/** Joints of the body that wears the clips (metres, bind pose). clips.bin carries the same numbers, but the asset loader may drop them. */
var REF = [[0, 1, 0], [0, 1.105, 0.018], [0, 1.275, 0.03], [0, 1.5, 0.03], [0, 1.6, 0.005], [-0.025, 1.45, -0.01], [-0.185, 1.445, 0.022], [-0.407, 1.259, 0.028], [-0.602, 1.095, 0.014],
  [0.025, 1.45, -0.01], [0.185, 1.445, 0.022], [0.407, 1.259, 0.028], [0.602, 1.095, 0.014], [-0.092, 0.92, 0], [-0.098, 0.495, -0.006], [-0.1, 0.085, 0.022], [-0.108, 0.024, -0.112],
  [0.092, 0.92, 0], [0.098, 0.495, -0.006], [0.1, 0.085, 0.022], [0.108, 0.024, -0.112], [0, 0.98, -0.115], [0, 0.98, 0.12], [-0.15, 0.98, 0], [0.15, 0.98, 0], [0, 0.7, -0.135], [0, 0.7, 0.14], [-0.17, 0.7, 0], [0.17, 0.7, 0]];
var TR = 14;                            // floats per foot and sample: ball x, lift, z | foot rotation 4 | toe rotation 4 | knee direction 3

/* ------------------------------------------------------------ small vector and quaternion kit on flat arrays */

function qmul(o, i, a, j, b, k) {
  var ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** o = conj(a) * b */
function qinv(o, i, a, j, b, k) {
  var ax = -a[j], ay = -a[j + 1], az = -a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
function qnorm(o, i) {
  var l = Math.sqrt(o[i] * o[i] + o[i + 1] * o[i + 1] + o[i + 2] * o[i + 2] + o[i + 3] * o[i + 3]);
  if (l < 1e-9) { o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = 1; return; }
  l = 1 / l; o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l;
}
/** o = a moved towards b by t, shortest way */
function qmix(o, i, a, j, b, k, t) {
  var d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], s = d < 0 ? -t : t, r = 1 - t;
  o[i] = a[j] * r + b[k] * s; o[i + 1] = a[j + 1] * r + b[k + 1] * s; o[i + 2] = a[j + 2] * r + b[k + 2] * s; o[i + 3] = a[j + 3] * r + b[k + 3] * s;
  qnorm(o, i);
}
/**
 * qmix from picture to picture: M remembers a and b from place m on (9 numbers, the last one = picture in which that was). The way between two poses that both move is
 * the short one when it begins and stays the same one afterwards, also when it becomes a little longer than the other: an arm half way there does not flip over.
 */
function qblend(o, i, a, j, b, k, t, M, m, now) {
  var A = 1, B = 1, d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3];
  if (M[m + 8] === now - 1) {
    if (a[j] * M[m] + a[j + 1] * M[m + 1] + a[j + 2] * M[m + 2] + a[j + 3] * M[m + 3] < 0) A = -1;
    if (b[k] * M[m + 4] + b[k + 1] * M[m + 5] + b[k + 2] * M[m + 6] + b[k + 3] * M[m + 7] < 0) B = -1;
    d *= A * B; if (d < 0 && (d < -0.35 || t < 0.05 || t > 0.95)) B = -B;         // (near one of the two poses the change to the short way shows least)
  } else if (d < 0) B = -1;
  for (d = 0; d < 4; d++) { M[m + d] = a[j + d] * A; M[m + 4 + d] = b[k + d] * B; }
  M[m + 8] = now;
  for (d = 0; d < 4; d++) o[i + d] = M[m + d] * (1 - t) + M[m + 4 + d] * t;
  qnorm(o, i);
}
/** o = share t of the turn q, the short way round */
function qpart(o, i, q, j, t) {
  var x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3], s = Math.sqrt(x * x + y * y + z * z), a = Math.atan2(s, Math.abs(w)) * t, k = s > 1e-7 ? (w < 0 ? -1 : 1) * Math.sin(a) / s : 0;
  o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k; o[i + 3] = Math.cos(a);
}
/** o = turn from b to a as a rotation vector, the short way round */
function qdiff(o, i, a, j, b, k) {
  var ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  var x = ax * bw - aw * bx - ay * bz + az * by, y = ay * bw - aw * by + ax * bz - az * bx, z = az * bw - aw * bz - ax * by + ay * bx, w = aw * bw + ax * bx + ay * by + az * bz;
  var s = Math.sqrt(x * x + y * y + z * z), f = s > 1e-9 ? 2 * Math.atan2(s, Math.abs(w)) / s : 2; if (w < 0) f = -f;
  o[i] = x * f; o[i + 1] = y * f; o[i + 2] = z * f;
}
/** o = a turned by the rotation vector v */
function qturn(o, i, v, k, a, j) {
  var x = v[k], y = v[k + 1], z = v[k + 2], l = Math.sqrt(x * x + y * y + z * z), f = l > 1e-9 ? Math.sin(l / 2) / l : 0.5, w = Math.cos(l / 2), ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3];
  x *= f; y *= f; z *= f;
  o[i] = w * ax + x * aw + y * az - z * ay; o[i + 1] = w * ay - x * az + y * aw + z * ax; o[i + 2] = w * az + x * ay - y * ax + z * aw; o[i + 3] = w * aw - x * ax - y * ay - z * az;
}
/** yaw (+ left), pitch (+ up), roll (+ to the right side) in radians */
function qeul(o, i, yaw, pitch, roll) {
  var cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cz = Math.cos(roll / 2), sz = -Math.sin(roll / 2);
  var x = cy * sx, y = sy * cx, z = -sy * sx, w = cy * cx;
  o[i] = x * cz + y * sz; o[i + 1] = y * cz - x * sz; o[i + 2] = z * cz + w * sz; o[i + 3] = w * cz - z * sz;
}
/** o = q * v (rotates a vector) */
function rot(o, i, q, j, x, y, z) {
  var qx = q[j], qy = q[j + 1], qz = q[j + 2], qw = q[j + 3];
  var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[i] = x + qw * tx + qy * tz - qz * ty; o[i + 1] = y + qw * ty + qz * tx - qx * tz; o[i + 2] = z + qw * tz + qx * ty - qy * tx;
}
/** quaternion of the rotation matrix with columns a, b, c */
function qcols(o, i, ax, ay, az, bx, by, bz, cx, cy, cz) {
  var t = ax + by + cz, s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; o[i] = (bz - cy) / s; o[i + 1] = (cx - az) / s; o[i + 2] = (ay - bx) / s; o[i + 3] = s / 4; }
  else if (ax > by && ax > cz) { s = Math.sqrt(1 + ax - by - cz) * 2; o[i] = s / 4; o[i + 1] = (bx + ay) / s; o[i + 2] = (cx + az) / s; o[i + 3] = (bz - cy) / s; }
  else if (by > cz) { s = Math.sqrt(1 + by - ax - cz) * 2; o[i] = (bx + ay) / s; o[i + 1] = s / 4; o[i + 2] = (cy + bz) / s; o[i + 3] = (cx - az) / s; }
  else { s = Math.sqrt(1 + cz - ax - by) * 2; o[i] = (cx + az) / s; o[i + 1] = (cy + bz) / s; o[i + 2] = s / 4; o[i + 3] = (ay - bx) / s; }
}
/** frame whose first axis is a and whose third axis is close to n */
function frame(o, i, ax, ay, az, nx, ny, nz) {
  var l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1); ax *= l; ay *= l; az *= l;
  var d = nx * ax + ny * ay + nz * az; nx -= ax * d; ny -= ay * d; nz -= az * d;
  l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (l < 1e-6) { nx = Math.abs(ax) < 0.9 ? 1 : 0; ny = nx ? 0 : 1; nz = 0; d = nx * ax + ny * ay; nx -= ax * d; ny -= ay * d; nz -= az * d; l = Math.sqrt(nx * nx + ny * ny + nz * nz); }
  nx /= l; ny /= l; nz /= l;
  qcols(o, i, ax, ay, az, ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax, nx, ny, nz);
}
/** smallest rotation from direction a to direction b (unit vectors), by share k */
function qarc(o, i, ax, ay, az, bx, by, bz, k) {
  var cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, s = Math.sqrt(cx * cx + cy * cy + cz * cz), a = Math.atan2(s, ax * bx + ay * by + az * bz) * k / 2;
  s = s > 1e-7 ? Math.sin(a) / s : 0;
  o[i] = cx * s; o[i + 1] = cy * s; o[i + 2] = cz * s; o[i + 3] = Math.cos(a);
}
/** heading of the forward axis of q (+ = left) */
function heading(q, j) {
  var x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3];
  return Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y));
}
/** Yaw of a foot: its turn about the vertical, which it has in every attitude; toes that hang straight down point nowhere. */
function footYaw(q, j) { return wrap(2 * Math.atan2(q[j + 1], q[j + 3])); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function sm(t) { t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); }
function wrap(a) { return M.wrapAngle ? M.wrapAngle(a) : a - TAU * Math.floor((a + PI) / TAU); }
/** exponential approach, exact for any dt */
function ease(a, b, rate, dt) { return b + (a - b) * Math.exp(-rate * dt); }
/** Soft start, soft end: critically damped, exact for any dt. s[k] = value within 0..1, s[k + 1] = its speed; two thirds of the way after 2.2 / w seconds, there after 4.7 / w. */
function glide(s, k, goal, w, dt) {
  var e = Math.exp(-w * dt), d = s[k] - goal, c = (s[k + 1] + w * d) * dt, x = goal + (d + c) * e, v = (s[k + 1] - w * c) * e;
  if (x < 0) { x = 0; v = Math.max(v, 0); } else if (x > 1) { x = 1; v = Math.min(v, 0); }
  s[k + 1] = v; return (s[k] = x);
}

var SX = new Float64Array(64), SQ = new Float64Array(64);              // scratch vectors and quaternions
/** Places of the weights of the states in Anim.G (value, speed) and the ways to go: ahead, back, left, right, each with its speed ladder. */
var LOW = 0, SLIDE = 2, CLIMBS = 4, AIR = 6, WADE = 8, SPRINT = 10, RELAX = 12, GAIT = 14, UP = 16, ADS = 18, STUNS = 20, STOW = 22, LOAD = 24, LEFT = 26, BLADE = 28, LEAN = 30, CHEEK = 32, HOLD = 34, WAY = 36;
var WAYS = [0, PI, PI / 2, -PI / 2], KEYS = ['f', 'b', 'l', 'r'];

/* ------------------------------------------------------------------ clip library */

/** gait clips: nominal direction (radians, + left), how much the pelvis follows when the clip is turned, set */
var GAITS = {
  walk_f: [0, 0.8], trot_f: [0, 0.8], jog_f: [0, 0.8], run_f: [0, 0.8], sprint_f: [0, 0.8], walk_b: [PI, 0.7], trot_b: [PI, 0.7], run_b: [PI, 0.7],
  walk_l: [PI / 2, 0.45], trot_l: [PI / 2, 0.45], run_l: [PI / 2, 0.45], walk_r: [-PI / 2, 0.45], trot_r: [-PI / 2, 0.45], run_r: [-PI / 2, 0.45],
  crouch_f: [0, 0.7], crouch_b: [PI, 0.7], crouch_l: [PI / 2, 0.4], crouch_r: [-PI / 2, 0.4], wade: [0, 0.8]
};
/** speed ladders per direction */
var LADDER = {
  f: ['walk_f', 'trot_f', 'jog_f', 'run_f', 'sprint_f'], b: ['walk_b', 'trot_b', 'run_b'], l: ['walk_l', 'trot_l', 'run_l'], r: ['walk_r', 'trot_r', 'run_r']
};

/** Clips document -> shared, read-only data for all fighters: paths of the feet, resolved ladders. */
function library(doc) {
  if (doc._anim) return doc._anim;
  var L = { clips: {}, ladder: {}, doc: doc }, k, i, c, d;
  var parent = doc.parent || PARENT, pos = doc.pos || REF;
  L.pos = pos;
  L.leg = dist(pos[THIGH[0]], pos[SHIN[0]]) + dist(pos[SHIN[0]], pos[FOOT[0]]) + pos[FOOT[0]][1];
  for (k in doc.clips) {
    c = doc.clips[k];
    d = { name: k, n: c.n, loop: c.loop, dur: c.dur || (c.n - (c.loop ? 0 : 1)) / doc.fps, q: c.q, h: c.h, vel: c.vel || [0, 0], ev: c.ev || null, add: c.add || 0, track: null, gait: null };
    d.speed = Math.sqrt(d.vel[0] * d.vel[0] + d.vel[1] * d.vel[1]);
    if (GAITS[k] && c.con) {
      d.gait = { dir: GAITS[k][0], hip: GAITS[k][1], stride: d.speed * d.dur, on: [c.con.L[0], c.con.R[0]], beta: [c.con.L[1] - c.con.L[0], c.con.R[1] - c.con.R[0]], mid: [0, 0] };
    }
    d.track = tracks(d, parent, pos);
    if (d.gait) for (i = 0; i < 2; i++) d.gait.mid[i] = middle(d, i);
    L.clips[k] = d;
  }
  for (k in LADDER) {
    L.ladder[k] = [];
    for (i = 0; i < LADDER[k].length; i++) if (L.clips[LADDER[k][i]]) L.ladder[k].push(L.clips[LADDER[k][i]]);
  }
  L.low = [L.clips.crouch_f, L.clips.crouch_b, L.clips.crouch_l, L.clips.crouch_r];
  doc._anim = L;
  return L;
}

function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }

/** Path of both feet of a clip in the frame of the body. */
function tracks(c, parent, pos) {
  var out = new Float32Array(c.n * 2 * TR), W = new Float64Array(NB * 4), P = new Float64Array(NB * 3), q = new Float64Array(4), v = new Float64Array(3), f, j, k, s, o, p;
  for (f = 0; f < c.n; f++) {
    for (j = 0; j < NB; j++) {
      if (j > 0 && j < 13) continue;                       // legs only
      for (k = 0; k < 4; k++) q[k] = c.q[(f * NJ + j) * 4 + k];
      qnorm(q, 0);
      p = parent[j];
      if (p < 0) { for (k = 0; k < 4; k++) W[k] = q[k]; for (k = 0; k < 3; k++) P[k] = pos[0][k] + c.h[f * 3 + k]; continue; }
      qmul(W, j * 4, W, p * 4, q, 0);
      rot(v, 0, W, p * 4, pos[j][0] - pos[p][0], pos[j][1] - pos[p][1], pos[j][2] - pos[p][2]);
      for (k = 0; k < 3; k++) P[j * 3 + k] = P[p * 3 + k] + v[k];
    }
    for (s = 0; s < 2; s++) {
      o = (f * 2 + s) * TR; j = TOE[s];
      out[o] = P[j * 3]; out[o + 1] = P[j * 3 + 1] - pos[j][1]; out[o + 2] = P[j * 3 + 2];
      for (k = 0; k < 4; k++) { out[o + 3 + k] = W[FOOT[s] * 4 + k]; out[o + 7 + k] = W[TOE[s] * 4 + k]; }
      // knee direction: away from the line hip - ankle, mixed with the way the foot points while the leg is straight
      var a = THIGH[s] * 3, b = SHIN[s] * 3, d = FOOT[s] * 3, l = 0;
      for (k = 0; k < 3; k++) { v[k] = P[b + k] - (P[a + k] + P[d + k]) / 2; l += v[k] * v[k]; }
      l = Math.sqrt(l);
      rot(q, 0, W, THIGH[s] * 4, 0, 0, -1);
      for (k = 0; k < 3; k++) out[o + 11 + k] = v[k] * 6 + q[k] * Math.max(0, 0.35 - l * 2);
      l = Math.sqrt(out[o + 11] * out[o + 11] + out[o + 12] * out[o + 12] + out[o + 13] * out[o + 13]) || 1;
      for (k = 0; k < 3; k++) out[o + 11 + k] /= l;
    }
  }
  return out;
}

/** Centre of the ground contact along the direction of travel. */
function middle(c, s) {
  var g = c.gait, dx = -Math.sin(g.dir), dz = -Math.cos(g.dir), sum = 0, n = 0, f, p;
  for (f = 0; f < c.n; f++) {
    p = f / c.n - g.on[s]; p -= Math.floor(p);
    if (p <= g.beta[s]) { var o = (f * 2 + s) * TR; sum += c.track[o] * dx + c.track[o + 2] * dz; n++; }
  }
  return n ? sum / n : 0;
}

/* ------------------------------------------------------------ how weapons are carried */

/**
 * Hand frames in weapon space (fingers, palm), where the elbows point (frame of the chest, for a hand in front: see _swivel) and grip positions relative to the middle of the shoulder line, in the frame of the aim:
 * at = [x, y, z, yaw, pitch, roll (degrees)]. two = left hand on the weapon. sprint: carried pose while sprinting, or null = in the swinging hand.
 */
var CARRY = {
  long: { two: 1, R: [-0.15, 0.15, -1, -1, 0.05, 0], L: [0.67, 0.47, -0.75, 0.46, 0.45, 0.12], eR: [0.88, -0.45, 0.25], eL: [-0.46, -1.26, 0.44], blade: -26, lean: -5,
    aim: [0.10, -0.075, -0.205, 0, 0, 0], low: [0.105, -0.185, -0.20, 14, -30, 4], sprint: [0.12, -0.30, -0.215, 56, 21, -12], load: [0.10, -0.115, -0.225, 10, 14, 24], ease: [0.108, -0.202, -0.235, 45, -29, 17], ads: [0.055, 0.22] },
  pistol: { two: 1, R: [-0.15, 0.15, -1, -1, 0.2, 0], L: [0.53, 0.2, -0.93, 0.9, 0.12, 0.28], eR: [0.79, -0.58, 0.60], eL: [-0.81, -0.77, 0.29], blade: -8, lean: -6,
    aim: [0.015, -0.055, -0.45, 0, 0, 0], low: [0.03, -0.27, -0.355, 6, -38, 0], sprint: null, load: [0.05, -0.13, -0.33, 14, 18, 20], ease: [0.225, -0.50, -0.09, 4, -66, 0], free: 1, ads: [0.02, 0.44] },
  launcher: { two: 1, R: [-0.15, 0.15, -1, -1, 0.04, 0], L: [0.67, 0.37, -0.83, 0.43, 0.68, 0.37], eR: [0.90, -0.52, 0.25], eL: [-0.23, -0.87, 0.29], blade: -30, lean: -3,
    aim: [0.16, -0.05, -0.30, 0, 0, 0], low: [0.16, -0.08, -0.28, 6, -12, 0], sprint: [0.15, -0.20, -0.27, 40, 34, -8], load: [0.15, -0.12, -0.31, 6, 22, 14], ease: [0.165, -0.05, -0.27, 4, 22, 0], free: 1, ads: null },
  mallet: { two: 1, R: [-0.32, -0.69, -0.64, -0.91, 0.42, 0], L: [0.46, -0.7, -0.54, 0.84, 0.54, 0], eR: [0.20, -1.26, -0.02], eL: [-0.77, -0.61, 0.45], blade: -20, lean: -6,       // over the right shoulder: the right hand has the front grip
    aim: [0.25, -0.18, -0.34, -118, 52, 83], low: [0.25, -0.23, -0.32, -114, 56, 80], sprint: [0.24, -0.18, -0.30, -120, 50, 83], load: null, ads: null },
  knife: { two: 0, R: [0, -0.35, -0.95, -1, 0, 0], L: [0.4, 0.3, -0.85, 0.8, -0.3, 0.3], eR: [0.79, -0.73, 0.40], eL: [-0.80, -0.84, 0.16], blade: -14, lean: -8,
    aim: [0.20, -0.17, -0.31, 8, 12, 0], low: [0.21, -0.24, -0.28, 14, 4, 0], sprint: null, load: null, ease: [0.155, -0.37, -0.25, 68, -12, 0], ads: null, guard: [-0.17, -0.14, -0.30] },
  fan: { two: 0, R: [0, -0.2, -1, -1, 0, 0], L: [0.4, 0.3, -0.85, 0.8, -0.3, 0.3], eR: [0.79, -0.77, 0.32], eL: [-0.79, -0.86, 0.04], blade: -16, lean: -6,
    aim: [0.21, -0.19, -0.31, 6, 26, 0], low: [0.22, -0.26, -0.27, 12, 10, 0], sprint: null, load: null, ease: [0.17, -0.24, -0.27, 38, 14, 0], ads: null, guard: [-0.19, -0.18, -0.27] },
  none: null
};
var NOGRIP = { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null };
var PALM = 0.082, PALM_N = 0.028;       // middle of the palm: distance from the wrist along the fingers and out of the palm

/**
 * Clips started by play(): which parts of the body they move (weights for trunk, head, left arm, right arm, legs), seconds of fading in and out.
 * ahead: the trunk turns as in the clip, whichever way the hips happen to stand.
 */
var PLAY = {
  throw: { trunk: 0.85, head: 0, armL: 1, armR: 0, legs: 0, fade: 0.09, out: 0.2, ahead: 1 },
  drink: { trunk: 0.7, head: 0.9, armL: 1, armR: 0, legs: 0, fade: 0.1, out: 0.2 },
  swing_knife: { trunk: 1, head: 0.2, armL: 1, armR: 1, legs: 0.8, fade: 0.08, out: 0.16 },
  swing_fan: { trunk: 1, head: 0.2, armL: 1, armR: 1, legs: 1, fade: 0.10, out: 0.2 },
  fan_open: { trunk: 1, head: 0.2, armL: 1, armR: 1, legs: 0.6, fade: 0.08, out: 0.16 },
  swing_mallet: { trunk: 1, head: 0.7, armL: 0, armR: 1, legs: 1, fade: 0.12, out: 0.24 }
};
var WHOLE = { trunk: 1, head: 1, armL: 1, armR: 1, legs: 1, fade: 0.25, out: 0.35 };

/* ---------------------------------------------------------------------- fighter */

function Foot() {
  this.x = 0; this.z = 0; this.g = 0;                      // ball of the foot and ground height under it, world
  this.g0 = 0;                                             // the same where it stood last
  this.at = 0; this.side = 0; this.g1 = 0; this.wait = 0; this.near = 0;       // where a swinging foot is going to land: metres ahead of the body and beside its way, ground height, seconds until then, is that soon (0..1)
  this.yaw = 0;                                            // world heading
  this.lock = 0; this.lx = 0; this.lz = 0; this.lyaw = 0; this.hop = 0;      // hop: it could not stay where it stood and is put down anew
  this.ox = 0; this.oz = 0; this.oyaw = 0;                 // rest of an earlier position, fades out during the swing (settle),
  this.ux = 0; this.uz = 0; this.uyaw = 0; this.loose = 0; // with its own speed
  this.step = -1; this.dur = 0.3; this.sx = 0; this.sz = 0; this.syaw = 0; this.lift = 0; this.over = 0;     // step taken while standing: from here ...; over = there is no ground below
  this.gx = 0; this.gz = 0; this.gyaw = 0; this.fly = 0;   // ... to there; fly: he stopped while it was in the air
  this.tx = 0; this.ty = 0; this.tz = 0; this.tyaw = 0;    // where the clips want it (world; ty = lift)
  this.on = 0;                                             // 1 while it carries weight
  this.sum = 0;                                            // heading, summed up over the clips
  this.fl = -1e9;                                          // floor below it in a jump
  this.vx = 0; this.vz = 0; this.vyaw = 0; this.head = 0; this.hgt = 0;      // speed of that wish
  this.wx = 0; this.wz = 0; this.wyaw = 0; this.qx = 0; this.qz = 0; this.qyaw = 0;      // speed of the foot itself, place in the last picture
  this.ax = 0; this.ay = 0; this.az = 0; this.px = 0; this.py = 0; this.pz = 0;       // ankle and knee direction, frame of the body
}

function Anim(lib, skel) {
  var i, k, p;
  this.lib = lib;
  this.skel = skel;
  this.bones = new Float32Array(NJ * 12);
  this.weapon = new Float32Array(16);
  this.W = new Float64Array(NJ * 4);                       // rotations and positions of the joints in the frame of the body (origin: feet, looking along -z)
  this.P = new Float64Array(NJ * 3);
  this.L = new Float64Array(NB * 4);                       // blended local rotations
  this.hip = new Float64Array(3);
  this.T = new Float64Array(2 * TR);                       // blended foot targets
  this.gq = new Float64Array(4); this.gp = new Float64Array(3);     // weapon in the frame of the body
  this.sling = 0;                                          // m, a slung weapon hangs so much further back than usual (set by the owner)
  this.B = new Float64Array(NJ * 3);                       // bind positions
  this.D = new Float64Array(NJ * 3);                       // offset from the parent
  for (i = 0; i < NJ; i++) {
    p = PARENT[i];
    for (k = 0; k < 3; k++) { this.B[i * 3 + k] = skel.pos[i][k]; this.D[i * 3 + k] = skel.pos[i][k] - (p < 0 ? 0 : skel.pos[p][k]); }
  }
  var B = skel.pos;
  this.leg = [dist(B[THIGH[0]], B[SHIN[0]]), dist(B[SHIN[0]], B[FOOT[0]])];
  this.arm = [dist(B[ARM[0]], B[FORE[0]]), dist(B[FORE[0]], B[HAND[0]])];
  this.legMin = folded(this.leg[0], this.leg[1], 152); this.armMin = folded(this.arm[0], this.arm[1], 150);
  this.scale = (this.leg[0] + this.leg[1] + B[FOOT[0]][1]) / lib.leg;
  this.rest = restFrames(B);
  this.foot = [new Foot(), new Foot()];
  this.act = null; this.actT = 0; this.actW = 0; this.actDef = null; this.actRate = 1; this.actFade = 0.2; this.actOut = 0.2; this.actEnd = 1; this.actName = '';
  this.onto = new Float64Array(2);                                              // how much further on than the edge a hand was put down when climbing
  this.ways = new Float64Array(24 * 9); this.tick = 2;                          // on which way the arms go from one pose to another (qblend)
  this.armQ = new Float64Array(32); this.armK = 0; this.fresh = 0;            // the arms of the clip, how much they count, has it just begun
  this.old = null; this.oldT = 0; this.oldW = 0; this.oldDef = null;        // the clip that is fading out
  this.hits = [{ c: null, t: 9, w: 0 }, { c: null, t: 9, w: 0 }];
  this.list = [];                                          // clips of this frame
  for (i = 0; i < 24; i++) this.list.push({ c: null, u: 0, w: 0, turn: 0 });
  this.beta = new Float64Array(2); this.reach = new Float64Array(2); this.stride = 1;      // share of the cycle and length of the ground contact per foot
  this.mid = new Float64Array(2);                          // and its middle, metres ahead of the body
  this.n = 0;
  this.pal = new Float64Array(6);                          // palms: left, right (frame of the body)
  // both arms from the collar bone to the hand, joint by joint: this picture, the last one, the one before; the pose asked for when it changed; what is left of the earlier pose and its speed (rotation vectors)
  this.now = new Float64Array(32); this.arms = new Float64Array(32); this.arms1 = new Float64Array(32); this.goal = new Float64Array(32); this.gone = new Float64Array(24); this.goneV = new Float64Array(24);
  this.reset(0, 0, 0, 0);
}

/** What is left of an earlier position fades out. The foot goes on with half of the speed it has against the wish: it leaves the ground nearly from rest, but not so late that the leg is torn straight. */
function settle(f, w, dt) {
  var e = Math.exp(-w * dt), c;
  if (!f.loose) { f.loose = 1; f.ux = (f.wx - f.vx) / 2; f.uz = (f.wz - f.vz) / 2; f.uyaw = (f.wyaw - f.vyaw) / 2; }
  c = (f.ux + w * f.ox) * dt; f.ox = (f.ox + c) * e; f.ux = (f.ux - w * c) * e;
  c = (f.uz + w * f.oz) * dt; f.oz = (f.oz + c) * e; f.uz = (f.uz - w * c) * e;
  c = (f.uyaw + w * f.oyaw) * dt; f.oyaw = (f.oyaw + c) * e; f.uyaw = (f.uyaw - w * c) * e;
}

/** distance between the ends of two bones that are bent by an angle in degrees */
function folded(a, b, flex) { return Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(flex * DEG)); }

/** rest orientation of legs, arms and hands: constant bind-space frames for the IK solvers */
function restFrames(B) {
  var o = { leg: [], shin: [], ankle: [], sole: [], arm: [], fore: [], hand: [], foreAxis: [] }, s, h = new Float64Array(4), a, b, c;
  function put(list, a, b, nx, ny, nz) { var q = new Float64Array(4); frame(q, 0, B[b][0] - B[a][0], B[b][1] - B[a][1], B[b][2] - B[a][2], nx, ny, nz); list.push(q); }
  for (s = 0; s < 2; s++) {
    put(o.leg, THIGH[s], SHIN[s], -1, 0, 0); put(o.shin, SHIN[s], FOOT[s], -1, 0, 0);
    a = B[SHIN[s]]; b = B[FOOT[s]]; c = B[TOE[s]]; o.sole.push(1 / (dist(a, b) * dist(b, c)));           // angle between shin and sole
    o.ankle.push(Math.asin(((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]) + (a[2] - b[2]) * (c[2] - b[2])) * o.sole[s]));
    // elbows bend towards +z in the bind pose: hinge = z x (direction of the arm)
    var dx = B[HAND[s]][0] - B[ARM[s]][0], dy = B[HAND[s]][1] - B[ARM[s]][1], dz = B[HAND[s]][2] - B[ARM[s]][2], l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    dx /= l; dy /= l; dz /= l;
    put(o.arm, ARM[s], FORE[s], -dy, dx, 0); put(o.fore, FORE[s], HAND[s], -dy, dx, 0);
    // fingers continue the arm, the palm faces the thigh
    h = new Float64Array(4);
    if (s === 0) frame(h, 0, dx, dy, dz, -dy, dx, 0); else frame(h, 0, dx, dy, dz, dy, -dx, 0);
    o.hand.push(h);
    l = dist(B[HAND[s]], B[FORE[s]]);
    o.foreAxis.push([(B[HAND[s]][0] - B[FORE[s]][0]) / l, (B[HAND[s]][1] - B[FORE[s]][1]) / l, (B[HAND[s]][2] - B[FORE[s]][2]) / l]);
  }
  return o;
}

/** A neutral input object. */
Anim.input = function () {
  return { x: 0, y: 0, z: 0, lag: 0, yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, ground: 1, crouch: 0, sprint: 0, slide: 0, wade: 0, phase: -1, mantle: null, cls: 'none', grip: NOGRIP,
    ads: 0, up: 1, reload: -1, draw: 0, item: '', stun: 0, stow: 0, look: null, lookW: 1, relax: 0, floor: null };
};
Anim.library = library;
Anim.math = { mul: qmul, inv: qinv, mix: qmix, norm: qnorm, eul: qeul, rot: rot, frame: frame, arc: qarc };
Anim.NAMES = NAMES; Anim.PARENT = PARENT; Anim.CARRY = CARRY; Anim.PLAY = PLAY; Anim.PALM = [PALM, PALM_N]; Anim.rot = rot; Anim.defaultL = defaultL;

/** Natural step rate in steps per second for a speed in m/s; dir = cosine of the angle between movement and view, low = crouched. */
Anim.cadence = function (v, dir, low, wade) {
  var f = Math.min(1.35 + 0.42 * v, 2.2 + 0.165 * v);
  if (low) f = 1.3 + 0.75 * v;
  if (wade > 0.1) f = 1.1 + 0.5 * v;
  if (dir < 0) f *= 1 - 0.1 * dir;                          // shorter, quicker steps backwards
  return clamp(f, 1.2, 3.5);
};

/** Put the body somewhere new without any memory of what was before. */
Anim.prototype.reset = function (x, y, z, yaw) {
  var i, f;
  this.x = x; this.y = y; this.z = z; this.yaw = yaw;
  this.svx = 0; this.svz = 0; this.dvx = 0; this.dvz = 0; this.ax = 0; this.az = 0; this.pvx = 0; this.pvz = 0;     // velocity, smoothed a lot and a little, and acceleration (body frame / world)
  this.G = this.G || new Float64Array(WAY + 8); this.turns = this.turns || new Float64Array(4);        // weights of the states; how far the clips of a way are turned
  for (i = 0; i < this.G.length; i++) this.G[i] = 0;
  this.pace = 0; this.gait = 0; this.low = 0; this.air = 0; this.slide = 0; this.climb = 0; this.wade = 0; this.sprint = 0; this.relax = 0;
  this.idleT = 0; this.phase = 0; this.lastPhase = -1; this.rate = 1.4;
  this.hy = 0; this.hyGoal = 0; this.hyWas = 0; this.hold = 0;       // pelvis turned against the aim while standing
  this.drop = 0; this.slope = 0; this.rise = 0; this.riseV = 0; this.vy = 0; this.landY = 0; this.landV = 0; this.hard = 0; this.fallV = 0; this.airU = 0; this.airK = 0;
  this.up = 0; this.ads = 0; this.stun = 0; this.stow = 0; this.loadW = 0; this.lh = 1; this.hd = 0; this.item = null; this.grab = 0; this.can = 1; this.ledge = null; this.loadU = -1; this.off = 0; this.take = 0; this.join = 0; this.pull = 30; this.dt1 = 1 / 60;
  this.S = this.S || new Float64Array(10);                  // springs (value, speed): recoil push, climb, twist; weapon lagging behind a turn, a nod
  for (i = 0; i < 10; i++) this.S[i] = 0;
  this.pitch0 = 0; this.yawV = 0;
  this.lookY = 0; this.lookP = 0; this.lookOn = 0;
  this.landT = 9; this.climbU = 1; this.slideT = 0; this.pelS = 0; this.pel = 0; this.under = 0; this.still = 1; this.actK = 0; this.lastStep = 1; this._pouch = 0;
  this.first = 1; this.time = this.time || 0;
  this.act = null; this.actW = 0; this.old = null; this.oldW = 0;
  this.hits[0].w = this.hits[1].w = 0;
  for (i = 0; i < 2; i++) { f = this.foot[i]; f.lock = f.hop = f.fly = f.loose = f.tip = f.flat = 0; f.step = -1; f.ox = f.oz = f.oyaw = 0; f.g = f.g0 = y; f.on = 0; f.lift = 0; f.vx = f.vz = 0; }
};

/** Start a clip. o: rate, fade (s), from, to (seconds inside the clip). Returns its length in seconds or 0. */
Anim.prototype.play = function (name, o) {
  var c = this.lib.clips[name], d = PLAY[name] || WHOLE;
  if (!c) return 0;
  if (this.act && this.actW > 0.05) { this.old = this.act; this.oldT = this.actT; this.oldW = this.actW; this.oldDef = this.actDef; }
  this.act = c; this.actName = name; this.actDef = d;
  this.actRate = (o && o.rate) || 1;
  this.actFade = o && o.fade !== undefined ? o.fade : d.fade; this.actOut = d.out;
  this.actT = (o && o.from) || 0;
  this.actEnd = c.loop ? 1e9 : ((o && o.to) || c.dur);
  this.actW = 0; this.fresh = d === WHOLE ? 0 : 1;
  return (this.actEnd - this.actT) / this.actRate;
};
Anim.prototype.stop = function (fade) {
  fade = fade || 0.25;
  if (!this.act || this.actEnd <= this.actT + fade * this.actRate) return;
  this.actEnd = this.actT + fade * this.actRate; this.actOut = fade;
};

/** One shot: k = free recoil speed of the weapon in m/s (0.2 a light bow ... 3 a hand cannon). */
Anim.prototype.fire = function (k) {
  this.S[PUSH + 1] += 0.9 * k; this.S[CLIMB + 1] += 3.2 * k; this.S[TWIST + 1] += (((this.time * 977) % 1) - 0.5) * 2.2 * k;
};

/** Blow from a direction: (dx, dz) = where the momentum goes, world; k 0..1. */
Anim.prototype.hit = function (dx, dz, k) {
  var c = Math.cos(this.yaw), s = Math.sin(this.yaw), rx = dx * c - dz * s, rz = dx * s + dz * c, l = Math.sqrt(rx * rx + rz * rz) || 1, L = this.lib.clips;
  rx /= l; rz /= l;
  var a = this.hits[0], b = this.hits[1];
  a.c = rz > 0 ? L.hit_front : L.hit_back; a.w = Math.abs(rz) * k; a.t = 0;                 // pushed backwards = struck from the front
  b.c = rx > 0 ? L.hit_left : L.hit_right; b.w = Math.abs(rx) * k; b.t = 0;
};

/* ---- collecting clips ---- */

Anim.prototype._add = function (c, u, w) {
  if (!c || w < 0.002 || this.n >= this.list.length) return null;
  var e = this.list[this.n++];
  e.c = c; e.u = u; e.w = w; e.turn = e.face = 0; e.back = 0;
  return e;
};

/** Two neighbours of a speed ladder, turned by an angle. */
Anim.prototype._climbLadder = function (list, w, v, turn) {
  var n = list.length, i = 0, t = 0;
  if (w < 0.004 || !n) return;
  while (i < n - 1 && v > list[i + 1].speed) i++;
  if (i < n - 1) t = clamp((v - list[i].speed) / (list[i + 1].speed - list[i].speed), 0, 1);
  this._gaitClip(list[i], w * (1 - t), turn);
  if (t > 0) this._gaitClip(list[i + 1], w * t, turn);
};
Anim.prototype._gaitClip = function (c, w, turn) {
  var e = this._add(c, this.phase, w);
  if (e) e.turn = e.face = turn;
};
/** There is one clip for wading: to the side its path is turned and hips and feet go along in part, backwards it runs backwards. */
Anim.prototype._wading = function (c, w, i) {
  var e = this._add(c, this.phase, w), t = this.turns[i];
  if (e) { e.turn = i === 1 ? t : t + WAYS[i]; e.face = i > 1 ? t + 0.8 * WAYS[i] : t; e.back = i === 1 ? 1 : 0; }
};

/* ---- main ---- */

Anim.prototype.update = function (dt, I) {
  if (!(dt > 0)) dt = 1e-4;
  if (dt > 0.1) dt = 0.1;
  var C = this.lib.clips, i, w, e;
  this.time += dt; this.tick++;
  var dx = I.x - this.x, dy = I.y - this.y, dz = I.z - this.z, dyaw = wrap(I.yaw - this.yaw), sp = Math.sqrt(I.vx * I.vx + I.vz * I.vz);
  if (this.first || Math.abs(dx) + Math.abs(dz) > 1.0 + sp * dt * 2 || Math.abs(dy) > 1.6 + Math.abs(I.vy) * dt * 2) {
    var a0 = this.act, t0 = this.actT, w0 = this.actW, d0 = this.actDef, r0 = this.relax;
    this.reset(I.x, I.y, I.z, I.yaw);
    if (a0) { this.act = a0; this.actT = t0; this.actW = Math.max(w0, 0.01); this.actDef = d0; }
    this.low = this.G[LOW] = I.crouch; this.up = this.G[UP] = I.up; this.stow = this.G[STOW] = I.stow; this.relax = this.G[RELAX] = r0; dyaw = 0;
  }
  this.vy = this.first ? 0 : dy / dt;
  this.x = I.x; this.y = I.y; this.z = I.z; this.yaw = I.yaw;
  var cy = Math.cos(I.yaw), sy = Math.sin(I.yaw);

  /* ---- velocity and acceleration in the frame of the body ---- */
  var lx = I.vx * cy - I.vz * sy, lz = I.vx * sy + I.vz * cy;                  // right, back
  this.svx = ease(this.svx, lx, 16, dt); this.svz = ease(this.svz, lz, 16, dt); this.dvx = ease(this.dvx, lx, 45, dt); this.dvz = ease(this.dvz, lz, 45, dt);
  var ax = clamp((I.vx - this.pvx) / dt, -40, 40), az = clamp((I.vz - this.pvz) / dt, -40, 40);
  if (this.first) ax = az = 0;
  this.pvx = I.vx; this.pvz = I.vz;
  this.ax = ease(this.ax, ax * cy - az * sy, 9, dt); this.az = ease(this.az, ax * sy + az * cy, 9, dt);

  /* ---- states ---- */
  var g = I.ground, mant = I.mantle;
  var Z = this.G;
  this.low = glide(Z, LOW, I.crouch && !I.slide ? 1 : 0, 17, dt);
  this.slide = glide(Z, SLIDE, I.slide ? 1 : 0, I.slide ? 25 : 12, dt);
  this.loadW = glide(Z, LOAD, I.reload >= 0 ? 1 : 0, I.reload >= 0 ? 19 : 14, dt);
  this.climb = glide(Z, CLIMBS, mant ? 1 : 0, mant ? 26 : 18, dt);
  this.air = glide(Z, AIR, g || mant || I.slide ? 0 : 1, g ? 25 : 22, dt);
  this.wade = glide(Z, WADE, clamp((I.wade - 0.12) / 0.2, 0, 1), 9, dt);
  this.sprint = glide(Z, SPRINT, I.sprint, 14, dt);
  this.relax = glide(Z, RELAX, I.relax, 8, dt);
  this.gait = glide(Z, GAIT, sp > 0.45 && g ? 1 : (g ? 0 : this.gait), sp > 0.45 ? 24 : 17, dt);
  this.up = glide(Z, UP, I.up, I.up > this.up ? 22 : 8, dt);
  this.ads = glide(Z, ADS, I.ads, 30, dt);
  this.stun = glide(Z, STUNS, I.stun, 10, dt);
  this.stow = glide(Z, STOW, I.stow, 11, dt);
  if (!g && !mant) {                                                            // the legs follow the flight, also when a blow or a ceiling ends the way up in an instant
    this.fallV = Math.min(this.fallV, I.vy); w = I.vy > 0 ? clamp(1 - I.vy / 3.55, 0, 1) : 1 + clamp(-I.vy / 5.5, 0, 1);
    this.airU = this.air < 0.1 ? w : this.airU + clamp(w - this.airU, -6 * dt, 6 * dt);
  }
  else if (this.fallV < -1.2) {                                                 // touch down: the knees take the speed
    this.landV -= Math.min(7, -this.fallV);
    if (this.fallV < -5.2) this.hard = Math.min(1, (-this.fallV - 4.2) / 3);
    this.landT = 0; this.fallV = 0;
  } else this.fallV = 0;

  /* ---- gait phase: locked to the simulation when it tells us ---- */
  var cad = Anim.cadence(sp, sp > 0.1 ? -lz / sp : 1, this.low > 0.5, I.wade) / 2, dph;
  if (I.phase >= 0) {
    dph = this.lastPhase < 0 ? 0 : I.phase - this.lastPhase;
    if (dph < -0.001 || dph > 0.5) dph = 0;
    if (dph > 1e-6) { w = clamp(dph / dt, 0.4, 2.4); this.rate = ease(this.rate, w, w > this.rate ? 25 : 9, dt); } else if (sp < 0.5) this.rate = ease(this.rate, cad, 9, dt);       // slows down no faster than the pace below
    this.lastPhase = I.phase; this.phase = I.phase - Math.floor(I.phase);
  } else {
    this.rate = this.first ? cad : ease(this.rate, cad, cad > this.rate ? 25 : 9, dt);
    if (g && sp > 0.3 && !I.slide) this.phase += this.rate * dt;
    this.phase -= Math.floor(this.phase);
  }
  this.idleT += dt;

  this._turn(dt, dyaw, sp, g && !mant && !I.slide);

  /* ---- which clips, how much ---- */
  this.n = 0;
  var D = this.actDef, full = this.act ? this._actWeight(dt) : 0, rest = 1, base = this.act && D === WHOLE ? 1 - full : 1;
  if (this.old) {
    this.oldW = Math.max(0, this.oldW - dt / (this.oldDef === WHOLE ? 0.35 : 0.18)); this.oldT += dt;
    if (this.oldW <= 0) this.old = null;
    else if (this.oldDef === WHOLE) { this._add(this.old, this.oldT / this.old.dur, base * sm(this.oldW)); base *= 1 - sm(this.oldW); }
  }
  w = base * this.climb;
  if (w > 0) { e = mant ? mant.t / mant.dur : 1; this.climbU = mant ? e : Math.min(1, this.climbU + dt * 2); this._add(C.mantle, this.climbU, w); rest -= this.climb; }
  w = base * rest * this.slide;
  if (I.slide) this.slideT += dt; else if (this.slide < 0.02) this.slideT = 0;
  if (w > 0) this._add(C.slide, this.slideT / C.slide.dur, w);
  rest *= 1 - this.slide;
  w = base * rest * this.air;
  if (w > 0) {
    e = this.low * 0.85; if (e > 0.01) { this._add(C.crouch_idle, 0, w * e); w *= 1 - e; }            // knees drawn up: as low as the simulation has him
    e = this.airU; if (e < 1) this._add(C.jump_up, e, w); else this._add(C.fall, e - 1, w);
  }
  rest *= 1 - this.air;
  var gait = this.gait * rest * base, idle = (1 - this.gait) * rest * base, stand = 1 - this.low;
  if (idle > 0) {
    this._add(C.idle, this.idleT / C.idle.dur, idle * stand * (1 - this.relax));
    this._add(C.stand, this.idleT / C.stand.dur, idle * stand * this.relax);
    this._add(C.crouch_idle, this.idleT / C.crouch_idle.dur, idle * this.low);
  }
  if (gait > 0) {
    // stride and kind of gait do not shrink to nothing while he turns back on his heel: his speed passes through zero in a moment, his legs keep swinging
    this.pace = this.gait < 0.1 ? sp : ease(this.pace, sp, sp > this.pace ? 25 : 9, dt);
    this.stride = this.pace / Math.max(0.3, this.rate);
    /* the ways he goes: when he turns back on his heel the clips of the old way fade out as they were, nobody's legs are turned round in one picture */
    var cd = -this.dvz, sd = -this.dvx, dir = Math.atan2(sd, cd), nn = Math.abs(cd) + Math.abs(sd), lad = this.lib.ladder, low = this.lib.low;
    for (i = 0; i < 4; i++) {
      w = nn > 0.02 ? Math.max(0, i < 2 ? (i ? -cd : cd) : (i === 2 ? sd : -sd)) / nn : Z[WAY + i * 2];
      if (nn > 0.02) { e = Math.max(Z[WAY + i * 2], 0.02); this.turns[i] = wrap(this.turns[i] + clamp(wrap(dir - WAYS[i] - this.turns[i]) * Math.min(1, w / e), -(this.gait < 0.1 ? 9 : 14 * dt / e), this.gait < 0.1 ? 9 : 14 * dt / e)); }      // a way he leaves keeps its direction; no leg swings round in one picture
      if (this.gait < 0.1) { Z[WAY + i * 2] = w; Z[WAY + i * 2 + 1] = 0; } else w = glide(Z, WAY + i * 2, w, 30, dt);
      w *= gait;
      this._climbLadder(lad[KEYS[i]], w * stand * (1 - this.wade), this.pace, this.turns[i]);
      if (this.low > 0) this._gaitClip(low[i], w * this.low * (1 - this.wade), this.turns[i]);
      if (this.wade > 0) this._wading(C.wade, w * this.wade, i);
    }
  }
  this.still = (1 - this.gait) * rest;                                          // how much the standing foot logic applies
  if (this.act && full > 0) {
    // attacks and gestures: the legs join in only while standing
    this._add(this.act, this._u(this.act, this.actT), D === WHOLE ? full : 0);
    this.actK = full;
  } else this.actK = 0;

  this._blend();
  if (this.act && D !== WHOLE && full > 0) this._overlay(this.act, this._u(this.act, this.actT), full, D, 1);
  if (this.old && this.oldDef !== WHOLE) this._overlay(this.old, this._u(this.old, this.oldT), this.oldW * (1 - full), this.oldDef, 2);
  if (this.stun > 0.01) this._overlay(C.stagger, this.idleT / C.stagger.dur, this.stun, STUN);

  this._trunk(dt, I);
  this._feet(dt, I, cy, sy, sp);
  this._arms(dt, I);
  this._write(cy, sy);
  this.first = 0;
};
var STUN = { trunk: 0.85, head: 1, armL: 0.9, armR: 0, legs: 0 };

Anim.prototype._u = function (c, t) { return t / c.dur; };

/** Fade in, fade out, clock of the running clip. */
Anim.prototype._actWeight = function (dt) {
  var D = this.actDef, out = this.actOut * this.actRate, left;
  this.actT += dt * this.actRate;
  left = this.actEnd - this.actT;
  this.actW = Math.min(1, this.actW + dt / Math.max(0.02, this.actFade));
  this.armK = D === WHOLE ? 0 : sm(left / out);             // the arms are there at once and go over from where they were (_join)
  if (left < out) this.actW = Math.min(this.actW, Math.max(0, left / out));
  if (left <= 0) { this.act = null; this.actW = this.armK = 0; return 0; }
  return sm(this.actW);
};

/* ---- blending ---- */

/** Weighted mean of all collected clips: local rotations, hips, feet. */
Anim.prototype._blend = function () {
  var L = this.L, T = this.T, hip = this.hip, q, j, k, i, e, c, a, b, t, x, wa, wb, d, s, o, W = 0, f0 = this.foot[0], f1 = this.foot[1];
  for (i = 0; i < L.length; i++) L[i] = 0;
  for (i = 0; i < T.length; i++) T[i] = 0;
  hip[0] = hip[1] = hip[2] = 0;
  f0.on = f1.on = f0.sum = f1.sum = 0;
  var pel = 0;
  /* All gait clips share one timing of the ground contact: the left foot lands at phase 0, the right one at 0.5, and the contact is as long as
     the blended clips have it, but never longer than a leg can reach. The rest of a very long stride is flight. */
  W = 0; this.beta[0] = this.beta[1] = this.reach[0] = this.reach[1] = this.mid[0] = this.mid[1] = 0;
  for (i = 0; i < this.n; i++) {
    e = this.list[i]; c = e.c;
    if (c.gait) { W += e.w; for (s = 0; s < 2; s++) { this.beta[s] += e.w * c.gait.beta[s]; this.reach[s] += e.w * c.gait.beta[s] * c.gait.stride; this.mid[s] += (e.back ? -e.w : e.w) * c.gait.mid[s]; } }
  }
  this.under = W > 0 && this.slope < 0 ? Math.max(-0.2, this.slope * 0.45) * (this.leg[0] + this.leg[1]) : 0;      // downstairs the feet are put down below the body, not ahead of it
  for (s = 0; s < 2 && W > 0; s++) {
    d = this.beta[s] / W; x = this.reach[s] / W * this.scale * 1.08;
    if (d * this.stride > x) d = x / this.stride; else x = d * this.stride;
    this.beta[s] = d; this.reach[s] = x; this.mid[s] = this.mid[s] * this.scale / W + this.under;
  }
  W = 0;
  for (i = 0; i < this.n; i++) {
    e = this.list[i]; c = e.c;
    if (e.w <= 0) continue;
    W += e.w;
    x = e.back ? c.gait.on[0] + c.gait.beta[0] - e.u : e.u;
    x = c.loop ? (x - Math.floor(x)) * c.n : clamp(x, 0, 1) * (c.n - 1);
    a = Math.floor(x); t = x - a; if (a >= c.n) a = c.loop ? 0 : c.n - 1;
    b = a + 1; if (b >= c.n) b = c.loop ? 0 : c.n - 1;
    q = c.q; wa = e.w * (1 - t) / 32767; wb = e.w * t / 32767;
    for (j = 0; j < 13; j++) {                              // trunk and arms; the legs come from the foot paths
      k = j * 4; s = (a * NJ + j) * 4; o = (b * NJ + j) * 4;
      d = q[s] * q[o] + q[s + 1] * q[o + 1] + q[s + 2] * q[o + 2] + q[s + 3] * q[o + 3] < 0 ? -wb : wb;
      var qx = q[s] * wa + q[o] * d, qy = q[s + 1] * wa + q[o + 1] * d, qz = q[s + 2] * wa + q[o + 2] * d, qw = q[s + 3] * wa + q[o + 3] * d;
      if (L[k] * qx + L[k + 1] * qy + L[k + 2] * qz + L[k + 3] * qw < 0) { L[k] -= qx; L[k + 1] -= qy; L[k + 2] -= qz; L[k + 3] -= qw; } else { L[k] += qx; L[k + 1] += qy; L[k + 2] += qz; L[k + 3] += qw; }
    }
    for (k = 0; k < 3; k++) hip[k] += e.w * (c.h[a * 3 + k] * (1 - t) + c.h[b * 3 + k] * t);
    if (c.gait) pel += e.w * e.face * c.gait.hip;
    this._foot(e, 0, f0); this._foot(e, 1, f1);
  }
  if (W < 1e-6) { for (j = 0; j < 13; j++) L[j * 4 + 3] = 1; W = 1; }
  for (j = 0; j < 13; j++) qnorm(L, j * 4);
  for (k = 0; k < 3; k++) hip[k] *= this.scale / W;
  for (s = 0; s < 2; s++) {
    o = s * TR;
    for (k = 0; k < 3; k++) T[o + k] /= W;
    d = this.foot[s].sum / W / 2; wa = Math.cos(d); wb = Math.sin(d);
    for (k = o + 3; k < o + 11; k += 4) {                   // tilt first, then the heading
      qnorm(T, k); qx = T[k]; qy = T[k + 1]; qz = T[k + 2]; qw = T[k + 3];
      T[k] = wa * qx + wb * qz; T[k + 1] = wa * qy + wb * qw; T[k + 2] = wa * qz - wb * qx; T[k + 3] = wa * qw - wb * qy;
    }
    qx = T[o + 11]; qz = T[o + 13]; d = 1 - 2 * wb * wb; wa *= 2 * wb; T[o + 11] = qx * d + qz * wa; T[o + 13] = qz * d - qx * wa;
  }
  f0.on /= W; f1.on /= W;
  this.pel = clamp(pel / W, -1.05, 1.05);                    // pelvis turned into the direction of travel
};

/** One foot of one clip: for gaits the path is turned by e.turn and stretched to the real length of the ground contact. */
Anim.prototype._foot = function (e, s, foot) {
  var c = e.c, g = c.gait, T = this.T, o = s * TR, u = e.u, w = e.w, x, a, b, t, A, B, k, q = c.track, px, py, pz, K = 1, turn = e.turn;
  if (g) {
    var p = u - s * 0.5, be = g.beta[s], b2 = this.beta[s];
    p -= Math.floor(p);
    if (p < b2) { p = p * be / b2; foot.on += w; } else p = be + (p - b2) * (1 - be) / (1 - b2);
    if (e.back) p = be - p;
    u = p + g.on[s]; K = this.reach[s] / (be * g.stride);
  } else if (c.loop) foot.on += w;
  x = c.loop ? (u - Math.floor(u)) * c.n : clamp(u, 0, 1) * (c.n - 1);
  a = Math.floor(x); t = x - a; if (a >= c.n) a = c.loop ? 0 : c.n - 1;
  b = a + 1; if (b >= c.n) b = c.loop ? 0 : c.n - 1;
  A = (a * 2 + s) * TR; B = (b * 2 + s) * TR;
  px = q[A] + (q[B] - q[A]) * t; py = q[A + 1] + (q[B + 1] - q[A + 1]) * t; pz = q[A + 2] + (q[B + 2] - q[A + 2]) * t;
  if (g) {
    var dx = -Math.sin(g.dir), dz = -Math.cos(g.dir), al = px * dx + pz * dz, la = px * dz - pz * dx, ct, st;         // along and across the direction of travel
    al = g.mid[s] + ((al - g.mid[s]) * K + (e.back ? -this.under : this.under)) / this.scale;
    px = al * dx + la * dz; pz = al * dz - la * dx;
    py *= 0.55 + 0.45 * Math.min(1, K);
    ct = Math.cos(turn); st = Math.sin(turn);
    x = px * ct + pz * st; pz = pz * ct - px * st; px = x;
  }
  T[o] += w * px * this.scale; T[o + 1] += w * py * this.scale; T[o + 2] += w * pz * this.scale;
  // rotations; the foot follows the turn of the path as far as the pelvis does
  qmix(SQ, 4, q, A + 3, q, B + 3, t); qmix(SQ, 8, q, A + 7, q, B + 7, t);
  /* the heading of a foot is an angle, the rest of its attitude (and the direction of the knee) is seen from there: they are averaged apart, and nothing flips when two ways point far away from each other */
  k = 1 / Math.sqrt(SQ[5] * SQ[5] + SQ[7] * SQ[7] + 1e-12); st = SQ[5] * k; ct = SQ[7] * k;
  foot.sum += w * (wrap(2 * Math.atan2(st, ct)) + (g ? e.face * (g.hip * 0.6 + 0.3) : 0));
  px = q[A + 11] + (q[B + 11] - q[A + 11]) * t; pz = q[A + 13] + (q[B + 13] - q[A + 13]) * t; x = 1 - 2 * st * st; al = 2 * st * ct;
  T[o + 11] += w * (px * x - pz * al); T[o + 12] += w * (q[A + 12] + (q[B + 12] - q[A + 12]) * t); T[o + 13] += w * (pz * x + px * al);
  T[o + 3] += w * (ct * SQ[4] - st * SQ[6]); T[o + 5] += w * (ct * SQ[6] + st * SQ[4]); T[o + 6] += w / k;
  k = ct * SQ[11] + st * SQ[9]; if (k < 0) w = -w;
  T[o + 7] += w * (ct * SQ[8] - st * SQ[10]); T[o + 8] += w * (ct * SQ[9] - st * SQ[11]); T[o + 9] += w * (ct * SQ[10] + st * SQ[8]); T[o + 10] += w * k;
};

/** A clip for parts of the body on top of the blend. */
Anim.prototype._overlay = function (c, u, w, D, arms) {
  var x = c.loop ? (u - Math.floor(u)) * c.n : clamp(u, 0, 1) * (c.n - 1), a = Math.floor(x), t = x - a, b, j, k, L = this.L, legs = w * D.legs * this.still, m;
  if (a >= c.n) a = c.loop ? 0 : c.n - 1;
  b = a + 1; if (b >= c.n) b = c.loop ? 0 : c.n - 1;
  for (j = 0; j < 13; j++) {
    m = w * (j === 0 ? D.legs * this.still : (j < 3 ? D.trunk : (j < 5 ? D.head : (j < 9 ? D.armL : D.armR))));
    if (m <= 0 || (arms === 2 && j > 4)) continue;
    for (k = 0; k < 4; k++) { SQ[k] = c.q[(a * NJ + j) * 4 + k] / 32767; SQ[4 + k] = c.q[(b * NJ + j) * 4 + k] / 32767; }
    qmix(SQ, 8, SQ, 0, SQ, 4, t);
    if (arms && j > 4) copy4(this.armQ, (j - 5) * 4, SQ, 8); else qmix(L, j * 4, L, j * 4, SQ, 8, m);
  }
  for (k = 0; k < 3; k++) this.hip[k] += w * (D.legs * this.still + (k === 1 ? D.trunk * 0.35 * (1 - this.still) : 0)) * ((c.h[a * 3 + k] * (1 - t) + c.h[b * 3 + k] * t) * this.scale - this.hip[k]);
  if (legs > 0) for (j = 0; j < 2; j++) {
    var A = (a * 2 + j) * TR, B = (b * 2 + j) * TR, o = j * TR, T = this.T, q = c.track;
    for (k = 0; k < 3; k++) T[o + k] += legs * ((q[A + k] + (q[B + k] - q[A + k]) * t) * this.scale - T[o + k]);
    qmix(SQ, 0, q, A + 3, q, B + 3, t); qmix(T, o + 3, T, o + 3, SQ, 0, legs);
    qmix(SQ, 0, q, A + 7, q, B + 7, t); qmix(T, o + 7, T, o + 7, SQ, 0, legs);
    for (k = 11; k < 14; k++) T[o + k] += legs * (q[A + k] + (q[B + k] - q[A + k]) * t - T[o + k]);
  }
};

/* ---- trunk ---- */

/** While standing the pelvis stays with the feet and the trunk turns; beyond 60 degrees, or after a rest, the feet step round. */
Anim.prototype._turn = function (dt, dyaw, sp, ground) {
  this.yawV = ease(this.yawV, dyaw / dt, 18, dt);
  if (!ground || sp > 0.45) { this.hy = ease(this.hy, 0, 12, dt); this.hyGoal = ease(this.hyGoal, 0, 12, dt); this.hold = 0; return; }
  this.hy = wrap(this.hy - dyaw); this.hyGoal = wrap(this.hyGoal - dyaw);
  var a = Math.abs(this.hyGoal), max = (60 - 34 * this.relax) * DEG;
  this.hold = Math.abs(this.yawV) < 0.4 && a > 0.2 ? this.hold + dt : 0;
  if (a > max || this.hold > 0.7) { this.hyGoal = a > max ? -clamp(this.yawV * 0.12, -0.5, 0.5) : 0; this.hold = 0; }
  // the pelvis follows the feet
  var L = this.foot[0], R = this.foot[1], goal = this.hyGoal, k = (L.step >= 0 || R.step >= 0) ? 9 : 3.5;
  this.hy = ease(this.hy, goal, k, dt);
  this.hy = clamp(this.hy, -75 * DEG, 75 * DEG);
};

Anim.prototype._trunk = function (dt, I) {
  var L = this.L, W = this.W, P = this.P, C = CARRY[I.cls] || null, i, k, j, p, h;
  var up = this.up, armed = C ? 1 - this.stow : 0, pitch = I.pitch;
  /* hits, on local rotations */
  for (i = 0; i < 2; i++) {
    h = this.hits[i];
    if (h.w > 0 && h.c) {
      h.t += dt;
      if (h.t >= h.c.dur) h.w = 0; else this._additive(h.c, h.t / h.c.dur, h.w);
    }
  }
  /* landing: a damped spring for the hips, a deeper crouch after a long fall */
  var lw = 13;
  p = (this.landV + lw * this.landY) * dt; k = Math.exp(-lw * dt);
  this.landY = (this.landY + p) * k; this.landV = (this.landV - lw * p) * k;
  this.landT = Math.min(9, this.landT + dt);
  var sink = this.landY, nod = clamp(-this.landY * 0.7, 0, 0.5);
  if (this.hard > 0) {
    var c = this.lib.clips.land_hard;
    if (this.landT < c.dur) { p = this.landT / c.dur * (c.n - 1); i = Math.min(c.n - 2, Math.floor(p)); sink += (c.h[i * 3 + 1] + (c.h[i * 3 + 4] - c.h[i * 3 + 1]) * (p - i)) * this.hard * 0.75 * (1 - this.low); nod += 0.5 * this.hard * sm(this.landT / 0.16) * (1 - sm((this.landT - 0.3) / 0.5)); } else this.hard = 0;
  }
  sink = Math.max(sink, -0.45 * (1 - 0.6 * this.low));

  /* leaning into the acceleration, as far as a person can */
  var ground = 1 - this.air, lf = clamp(-this.az * 0.0105 + this.slope * 0.2, -0.17, 0.2) * ground, lr = clamp(this.ax * 0.0095, -0.15, 0.15) * ground;       // forward, right
  lr += clamp(this.yawV * Math.sqrt(this.svx * this.svx + this.svz * this.svz) * -0.006, -0.12, 0.12) * ground;                              // into the curve
  var B = this.B, leg = this.leg[0] + this.leg[1];
  P[0] = B[0] + this.hip[0] + lr * leg * 0.55; P[1] = B[1] + this.hip[1] + sink; P[2] = B[2] + this.hip[2] - lf * leg * 0.55;

  /* world rotations of the trunk from the clips */
  for (k = 0; k < 4; k++) W[k] = L[k];
  for (j = 1; j < 5; j++) qmul(W, j * 4, W, (j - 1) * 4, L, j * 4);

  /* pelvis: standing twist, direction of travel */
  var yp = this.hy + this.pel;
  this.pelS = this.first ? yp : ease(this.pelS, yp, 18, dt);
  yp = this.pelS;
  turnY(W, HIPS, yp); turnY(W, SPINE, yp * 0.55); turnY(W, CHEST, yp * 0.12);
  if (this.actK > 0 && this.actDef && this.actDef.ahead) { h = -heading(L, 0) * this.actK * this.actDef.trunk; turnY(W, SPINE, h * 0.5); turnY(W, CHEST, h); }
  if (lf || lr) { tilt(W, HIPS, -lf * 0.55, lr * 0.6); tilt(W, SPINE, -lf * 0.9, lr * 0.8); tilt(W, CHEST, -lf * 1.15, lr * 0.9); }
  if (nod) { tilt(W, HIPS, -nod * 0.4, 0); tilt(W, SPINE, -nod * 0.75, 0); tilt(W, CHEST, -nod, 0); }

  /* aiming: the chest takes the stance of the weapon, the pitch is shared between hips, back, neck and head */
  var aim = armed * (1 - this.climb) * (1 - 0.85 * this.actTrunk(I)), bl, ln, pc = clamp(pitch, -1.05, 1.0), steady, G = this.G;
  if (C && this.first) { G[BLADE] = C.blade / -40; G[LEAN] = C.lean / -10; }
  bl = -40 * DEG * (C ? glide(G, BLADE, C.blade / -40, 17, dt) : G[BLADE]); ln = -10 * DEG * (C ? glide(G, LEAN, C.lean / -10, 17, dt) : G[LEAN]);       // from the stance of one weapon to that of the next
  steady = aim * (0.35 + 0.4 * up * (1 - 0.6 * this.sprint) + 0.2 * this.ads);
  if (steady > 0) {
    // what the clip does with the chest is kept in part: running shoulders still swing, but less
    qeul(SQ, 0, bl * (0.45 + 0.55 * Math.max(up, this.ads)) * (1 - 0.7 * this.sprint), ln * up - 0.13 * this.low - (0.07 + 0.03 * clamp(-this.svz / 4, -1, 1) + 0.14 * this.sprint) * this.gait, 0);
    qmix(W, CHEST * 4, W, CHEST * 4, SQ, 0, clamp(steady, 0, 0.92) * (1 - 0.65 * this.low) * (1 - this.slide));
    qmix(SQ, 4, W, HIPS * 4, W, CHEST * 4, 0.5);
    qmix(W, SPINE * 4, W, SPINE * 4, SQ, 4, 0.7);
  }
  var pw = (armed * 0.75 + 0.25) * (1 - this.climb) * (0.35 + 0.65 * Math.max(up, this.ads));
  tiltA(W, HIPS, pc * 0.06 * pw); tiltA(W, SPINE, pc * 0.26 * pw); tiltA(W, CHEST, pc * (pc > 0 ? 0.42 : 0.55) * pw);
  /* recoil pushes the shoulders back */
  var push = this.S[PUSH];
  if (push > 0.0005) { tilt(W, CHEST, push * 1.6, 0); turnY(W, CHEST, -push * 1.8); tilt(W, SPINE, push * 0.8, 0); }
  limitTwist(W, HIPS, CHEST, 52 * DEG);

  /* head: eyes on the target; relaxed people look where they please */
  var hy = 0, hp = pc * 0.96, on = 1;
  this.lookOn = ease(this.lookOn, I.look ? I.lookW : 0, 4, dt);
  if (I.look) { this.lookY = ease(this.lookY, I.look[0], 6, dt); this.lookP = ease(this.lookP, I.look[1], 6, dt); }
  hy += this.lookY * this.lookOn; hp += this.lookP * this.lookOn;
  on = (0.82 + 0.1 * this.ads) * (1 - this.headClip()) * (1 - 0.75 * this.stun);
  if (this.relax > 0.01 && !I.look) on *= 1 - 0.8 * this.relax;
  if (this.climb > 0) on *= 1 - 0.6 * this.climb;
  hp -= 0.22 * this.loadW;                                  // a look at the magazine
  var cheek = glide(G, CHEEK, C && I.cls === 'long' ? I.ads : 0, 30, dt);
  qeul(SQ, 0, hy, clamp(hp, -1.15, 1.05) - nod * 0.4 + push * 1.2, 0.13 * cheek);
  qmix(W, HEAD * 4, W, HEAD * 4, SQ, 0, on);
  limitHead(W);
  qmix(SQ, 4, W, CHEST * 4, W, HEAD * 4, 0.5); qmix(W, NECK * 4, W, NECK * 4, SQ, 4, 0.8);
  this._place(1, 5);
};

/** share of the running clip on trunk and head */
Anim.prototype.actTrunk = function () { return Math.max(this.actK * (this.actDef ? this.actDef.trunk : 0), this.oldW * (this.oldDef ? this.oldDef.trunk : 0), this.stun * 0.5); };
Anim.prototype.headClip = function () { return this.actK * (this.actDef ? this.actDef.head : 0); };

/** Positions of joints a..b-1 from their parents. */
Anim.prototype._place = function (a, b) {
  var W = this.W, P = this.P, D = this.D, j, p;
  for (j = a; j < b; j++) {
    p = PARENT[j];
    rot(SX, 0, W, p * 4, D[j * 3], D[j * 3 + 1], D[j * 3 + 2]);
    P[j * 3] = P[p * 3] + SX[0]; P[j * 3 + 1] = P[p * 3 + 1] + SX[1]; P[j * 3 + 2] = P[p * 3 + 2] + SX[2];
  }
};

Anim.prototype._additive = function (c, u, w) {
  var x = clamp(u, 0, 1) * (c.n - 1), a = Math.floor(x), t = x - a, b = Math.min(c.n - 1, a + 1), j, k, L = this.L;
  for (j = 0; j < 5; j++) {
    for (k = 0; k < 4; k++) { SQ[k] = c.q[(a * NJ + j) * 4 + k] / 32767; SQ[4 + k] = c.q[(b * NJ + j) * 4 + k] / 32767; SQ[12 + k] = k === 3 ? 1 : 0; }
    qmix(SQ, 8, SQ, 0, SQ, 4, t); qmix(SQ, 4, SQ, 12, SQ, 8, w);
    qmul(SQ, 0, SQ, 4, L, j * 4);
    for (k = 0; k < 4; k++) L[j * 4 + k] = SQ[k];
  }
  for (k = 0; k < 3; k++) this.hip[k] += w * (c.h[a * 3 + k] * (1 - t) + c.h[b * 3 + k] * t);
};

function turnY(W, j, a) { if (!a) return; qeul(SQ, 60, a, 0, 0); qmul(SQ, 56, SQ, 60, W, j * 4); copy4(W, j * 4, SQ, 56); }
/** pitch (+ back) and roll (+ right) about the axes of the body */
function tilt(W, j, pitch, roll) { qeul(SQ, 60, 0, pitch, roll); qmul(SQ, 56, SQ, 60, W, j * 4); copy4(W, j * 4, SQ, 56); }
function tiltA(W, j, pitch) { if (pitch) tilt(W, j, pitch, 0); }
function copy4(o, i, a, j) { o[i] = a[j]; o[i + 1] = a[j + 1]; o[i + 2] = a[j + 2]; o[i + 3] = a[j + 3]; }

/** The back can only twist so far between pelvis and chest. */
function limitTwist(W, a, b, max) {
  var d = wrap(heading(W, b * 4) - heading(W, a * 4));
  if (Math.abs(d) > max) { d -= d > 0 ? max : -max; turnY(W, a, d * 0.7); turnY(W, b, -d * 0.3); turnY(W, SPINE, d * 0.2); }
}
/** Neck and head: at most 78 degrees to the side, 55 down and 60 up against the chest. */
function limitHead(W) {
  qinv(SQ, 20, W, CHEST * 4, W, HEAD * 4);
  var x = SQ[20], y = SQ[21], z = SQ[22], w = SQ[23], yaw = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y)), pitch = Math.asin(clamp(2 * (x * w - y * z), -1, 1)), roll = -Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z));
  var a = clamp(yaw, -78 * DEG, 78 * DEG), b = clamp(pitch, -55 * DEG, 60 * DEG), c = clamp(roll, -35 * DEG, 35 * DEG);
  if (a === yaw && b === pitch && c === roll) return;
  qeul(SQ, 20, a, b, c); qmul(W, HEAD * 4, W, CHEST * 4, SQ, 20);
}

/* ---- feet and legs ---- */

Anim.prototype._feet = function (dt, I, cy, sy, sp) {
  var T = this.T, W = this.W, P = this.P, s, f, o, x, z, d, u, i, moving = this.gait > 0.5 && this.air < 0.5 ? 1 : 0;
  var free = Math.max(this.air, this.climb, this.slide), flies = !I.ground && !I.mantle && !I.slide, stand = !moving && free < 0.5 && !flies, hy = this.hyGoal, c, k, yaw;
  var own = this.act && this.actDef !== WHOLE ? this.actK * this.actDef.legs : 0, near = 0.13 - 0.06 * this.relax;       // own: the clip steps by itself (lunges)
  var base = I.y + (I.lag || 0), h, v = Math.sqrt(this.svx * this.svx + this.svz * this.svz) || 1, vx = (this.svx * cy + this.svz * sy) / v, vz = (this.svz * cy - this.svx * sy) / v;
  /* targets in the world */
  for (s = 0; s < 2; s++) {
    f = this.foot[s]; o = s * TR; x = T[o]; z = T[o + 2];
    yaw = footYaw(T, o + 3); f.head = yaw;
    if (this.still > 0.001 && hy) { k = hy * this.still; c = Math.cos(k); u = Math.sin(k); d = x * c + z * u; z = z * c - x * u; x = d; yaw += k; }
    var wx = I.x + x * cy + z * sy, wz = I.z - x * sy + z * cy;
    yaw = wrap(yaw + I.yaw);
    if (this.first) f.vx = f.vz = f.vyaw = f.wx = f.wz = f.wyaw = 0; else { f.vx = (wx - f.tx) / dt; f.vz = (wz - f.tz) / dt; f.vyaw = wrap(yaw - f.tyaw) / dt; }
    f.tx = wx; f.tz = wz; f.ty = T[o + 1]; f.tyaw = yaw;
    f.over = 0;
    if (stand && I.floor) {
      if (I.floor(wx, wz, base) < base - 0.45) this._foothold(I, base, f, this.foot[1 - s]);
      if (I.floor(f.x, f.z, base) < base - 0.45 && Math.abs(f.tx - f.x) + Math.abs(f.tz - f.z) > 0.01) f.over = 1;
    }
    if (this.first) { f.x = wx; f.z = wz; f.yaw = f.tyaw; f.lx = wx; f.lz = wz; f.lyaw = f.tyaw; f.lock = stand || f.on > 0.5 ? 1 : 0; f.g = f.g0 = this._ground(I, wx, wz, base); }
  }
  var other, turned = !this.first && Math.abs(hy * this.still - this.hyWas) > 0.05;
  this.hyWas = hy * this.still;
  for (s = 0; s < 2; s++) {
    f = this.foot[s]; other = this.foot[1 - s];
    if (turned && !f.lock && f.step < 0) { f.ox = f.qx - f.tx; f.oz = f.qz - f.tz; f.oyaw = wrap(f.qyaw - f.tyaw); f.loose = f.vx = f.vz = f.vyaw = 0; }        // he wants to stand another way: a foot in the air goes there from where it is
    if (stand && own > 0.4) {
      f.step = -1; f.lock = 0; settle(f, 28, dt); f.lift = ease(f.lift, 0, 18, dt);
      f.x = f.tx + f.ox; f.z = f.tz + f.oz; f.yaw = f.tyaw + f.oyaw;
    } else if (stand) {
      f.hop = 0;
      if (f.fly) {                                                              // still in the air from running: it comes down where it is wanted
        settle(f, 18, dt); f.lift = ease(f.lift, 0, 14, dt);
        f.x = f.tx + f.ox; f.z = f.tz + f.oz; f.yaw = f.tyaw + f.oyaw;
        if (f.ty + f.lift < 0.012) f.fly = f.loose = 0;
      } else if (f.step >= 0) {                                                 // on the way to a new place; when the stance turns meanwhile it is only led there in part
        f.step += dt / f.dur; u = sm(f.step); k = 1 - Math.exp(-14 * (1 - u) * dt);
        f.gx += (f.tx - f.gx) * k; f.gz += (f.tz - f.gz) * k; f.gyaw += wrap(f.tyaw - f.gyaw) * k;
        f.x = f.sx + (f.gx - f.sx) * u; f.z = f.sz + (f.gz - f.sz) * u; f.yaw = f.syaw + wrap(f.gyaw - f.syaw) * sm(f.step * 1.1);
        f.lift = Math.sin(PI * clamp(f.step, 0, 1)) * f.hgt;
        if (f.step >= 1) { f.step = -1; f.lock = 1; f.lx = f.x; f.lz = f.z; f.lyaw = f.yaw; f.lift = 0; this.lastStep = s; }
      } else {
        if (!f.lock) { f.lock = 1; f.lx = f.x; f.lz = f.z; f.lyaw = f.yaw; }
        f.x = f.lx; f.z = f.lz; f.yaw = f.lyaw; f.lift = ease(f.lift, 0, 18, dt);
        d = f.over + Math.sqrt((f.tx - f.lx) * (f.tx - f.lx) + (f.tz - f.lz) * (f.tz - f.lz)) + Math.abs(wrap(f.tyaw - f.lyaw)) * 0.28;
        var od = other.over + Math.sqrt((other.tx - other.x) * (other.tx - other.x) + (other.tz - other.z) * (other.tz - other.z)) + Math.abs(wrap(other.tyaw - other.yaw)) * 0.28;
        // one foot at a time, the worse one first, and one that has no ground at once
        if (d > near && !other.fly && (other.step < 0 ? d >= od - 1e-6 || od < near : other.step > 0.6 || d > 0.5)) {
          f.step = 0; f.sx = f.x; f.sz = f.z; f.syaw = f.yaw; f.g0 = f.g; f.lock = 0; f.gx = f.tx; f.gz = f.tz; f.gyaw = f.tyaw;
          f.dur = clamp(0.40 - 0.25 * d, 0.2, 0.36) / (1 + clamp(Math.abs(this.yawV) * 0.08, 0, 0.5)); f.hgt = clamp(0.035 + 0.09 * d, 0.04, 0.10);
        }
      }
      f.ox = f.x - f.tx; f.oz = f.z - f.tz; f.oyaw = wrap(f.yaw - f.tyaw); if (!f.fly) f.loose = 0;
      if (this.act) f.ty *= 0.3;
    } else {
      f.step = -1; u = (f.on > 0.5 || (f.lock && sp < 0.6)) && free < 0.5 && !I.slide ? 1 : 0; if (!u) f.hop = 0;        // the foot on which he stops stays down
      c = f.hop;
      if (u && !c) {
        if (!f.lock) { f.lock = 1; f.lx = f.tx + f.ox; f.lz = f.tz + f.oz; f.lyaw = f.tyaw + f.oyaw; this.lastStep = s; }
        f.loose = 0;
        // the ground moves a little differently while the body speeds up or turns: a foot that is left too far behind, or out of reach (below), leaves the ground early
        f.ox = f.lx - f.tx; f.oz = f.lz - f.tz; f.oyaw = wrap(f.lyaw - f.tyaw);
        if (sp > 0.6 && (f.ox * f.ox + f.oz * f.oz > 0.2 || Math.abs(f.oyaw) > 0.8)) f.hop = 1;
      } else {
        f.lock = 0; settle(f, I.slide ? 28 : free > 0.5 ? 18 : 10 + sp * 2, dt);
        d = Math.sqrt(f.ox * f.ox + f.oz * f.oz); if (d > 0.6) { f.ox *= 0.6 / d; f.oz *= 0.6 / d; }
      }
      f.lift = ease(f.lift, c ? Math.min(0.05, 0.3 * d) : 0, 14, dt);
      f.x = f.tx + f.ox; f.z = f.tz + f.oz; f.yaw = f.tyaw + f.oyaw; f.fly = moving && !f.lock ? 1 : 0;
    }
    if (!this.first) { f.wx = (f.x - f.qx) / dt; f.wz = (f.z - f.qz) / dt; f.wyaw = wrap(f.yaw - f.qyaw) / dt; }
    f.qx = f.x; f.qz = f.z; f.qyaw = f.yaw;
    /* height of the ground: a foot in the air is carried to the place where it is going to land, early on the way up; on the way down it goes as low as it has gone far */
    if (f.lock || free > 0.5) {
      u = I.floor ? I.floor(f.x, f.z, f.lock ? Math.max(base, f.g) : base) : I.y;
      if (u < Math.min(base, f.g) - 0.45) u = Math.min(base, f.g);
      f.g = f.g0 = Math.abs(u - f.g) < 0.02 ? u : ease(f.g, u, 26, dt); f.near = 0;
      if (free > 0.5) f.g1 = f.g;                          // where it was going to land before he left the ground counts no more
    } else {
      if (moving) {
        k = this.phase - s * 0.5; k -= Math.floor(k); u = clamp((k - this.beta[s]) / (1.001 - this.beta[s]), 0, 1);          // share of the swing
        d = sp * (1 - k) / Math.max(0.4, this.rate) + this.mid[s] + this.reach[s] / 2;                                      // what the body still travels, and half a contact ahead of it
        x = (f.tx - I.x) * vz - (f.tz - I.z) * vx;
        h = this._way(I, base, I.x + vx * d + vz * x, I.z + vz * d - vx * x);
        f.g1 = h; f.at = d; f.side = x; f.near = sm((u - 0.2) / 0.6); f.wait = (1 - k) / Math.max(0.4, this.rate);
        if (h < f.g0) { k = (f.lx - I.x) * vx + (f.lz - I.z) * vz; u = Math.max(u, ((f.x - I.x) * vx + (f.z - I.z) * vz - k) / Math.max(0.3, d - k)); }
        f.ty *= 1 - Math.min(0.65, Math.abs(this.slope) * 1.6);                                                             // nobody kicks his heels up on stairs
      } else if (f.step >= 0) { u = f.step; h = this._ground(I, f.tx, f.tz, base); } else { u = 1; h = this._ground(I, f.x, f.z, base); }
      h = f.g0 + (h - f.g0) * (h > f.g0 ? sm(u * 1.4) : clamp(u, 0, 1));
      if (I.floor) {                                                                        // over the edges on its way, seen a little ahead
        k = Math.max(h, f.g); u = I.floor(f.x, f.z, k); if (u > h) h = u;
        u = I.floor(f.x + f.vx * 0.035, f.z + f.vz * 0.035, k); if (u > h) h = u;
      }
      f.g += clamp(ease(f.g, h, 40, dt) - f.g, -4.5 * dt, 7 * dt);                           // no faster than a leg can do it
    }
    f.g = clamp(f.g, base - 0.75, base + 0.6);
  }
  /* the hips ride on the line from contact to contact: up to the latest one, then on to the next landing */
  f = this.foot[this.lastStep]; other = this.foot[1 - this.lastStep]; k = 0; u = (f.g + other.g) / 2;
  if (moving) {
    d = (f.lx - I.x) * vx + (f.lz - I.z) * vz; x = other.at; h = other.g1;
    if (d > 0 || other.lock) { x = (other.lx - I.x) * vx + (other.lz - I.z) * vz; h = other.g0; }
    if (Math.abs(x - d) > 0.2) { k = clamp((h - f.g0) / (x - d), -0.8, 0.8); u = clamp(f.g0 - k * d, Math.min(f.g0, h) - 0.12, Math.max(f.g0, h) + 0.12); }
  }
  this.slope = ease(this.slope, k, 9, dt);
  k = this.rise; h = Math.max(this.climb, this.slide);
  if (this.first || h > 0.5) this.rise = u;
  else if (flies) {                                         // a jump begins with a stretch of the legs: the hips have the speed of the body a moment later, not at once
    d = k - I.y + this.vy * dt; x = (this.riseV - this.vy + 20 * d) * dt; u = Math.exp(-20 * dt);
    this.rise = I.y + (d + x) * u; this.riseV = (this.riseV - this.vy - 20 * x) * u + this.vy;
  } else { this.rise = ease(k + this.slope * sp * moving * dt, u, 9, dt); this.riseV = (this.rise - k) / dt; }
  P[1] += clamp(this.rise - I.y, -0.45, 0.65) * (1 - h);

  /* back into the frame of the body; ankles from the balls of the feet */
  var hipDrop = 0, soon = 0, room = 0, r2 = this.legMin * this.legMin * 1.1, need, B = this.B, len = (this.leg[0] + this.leg[1]), hip, dx, dz, r;
  for (s = 0; s < 2; s++) {
    f = this.foot[s]; o = s * TR; dx = f.x - I.x; dz = f.z - I.z;
    var bx = dx * cy - dz * sy, bz = dx * sy + dz * cy, by = B[TOE[s] * 3 + 1] + f.ty + f.lift + (f.g - I.y) * (1 - this.air) * (1 - this.climb);
    k = wrap(f.yaw - I.yaw - f.head);
    qeul(SQ, 0, k, 0, 0); qmul(W, FOOT[s] * 4, SQ, 0, T, o + 3); qmul(W, TOE[s] * 4, SQ, 0, T, o + 7);
    if (f.step >= 0) { f.tip = f.lift * 3.2 * (1 - 0.8 * sm((f.step - 0.25) / 0.5)); f.flat = sm(Math.min(f.step, 1 - f.step) * 4); }        // a step on the spot: heel first off the ground, toes last; in the air they are straight
    else { f.tip = ease(f.tip, 0, 16, dt); f.flat = ease(f.flat, 0, 16, dt); }                                                              // he walks on in the middle of it
    if (f.tip > 0.004) tiltL(W, FOOT[s], -f.tip);
    if (f.flat > 0.01) qmix(W, TOE[s] * 4, W, TOE[s] * 4, W, FOOT[s] * 4, f.flat);
    if (this.air > 0.3 && I.floor) {                        // never through the floor; over an edge it is lifted, not put on top of it in one picture
      d = I.y - B[TOE[s] * 3 + 1]; f.fl = Math.min(I.floor(f.x, f.z, I.y), Math.max(f.fl, by + d) + 5 * dt);
      if (by < f.fl - d) by = f.fl - d;
    } else f.fl = -1e9;
    rot(SX, 0, W, FOOT[s] * 4, B[TOE[s] * 3] - B[FOOT[s] * 3], B[TOE[s] * 3 + 1] - B[FOOT[s] * 3 + 1], B[TOE[s] * 3 + 2] - B[FOOT[s] * 3 + 2]);
    f.ax = bx - SX[0]; f.ay = by - SX[1]; f.az = bz - SX[2];
    // the knee points where the clip has it, turned with foot and pelvis
    qeul(SQ, 0, clamp(k * 0.75, -0.9, 0.9), 0, 0); rot(SX, 0, SQ, 0, T[o + 11], T[o + 12], T[o + 13]);
    f.px = SX[0]; f.py = SX[1]; f.pz = SX[2];
    /* how far must the hips come down so that the leg can reach */
    rot(SX, 0, W, 0, this.D[THIGH[s] * 3], this.D[THIGH[s] * 3 + 1], this.D[THIGH[s] * 3 + 2]);
    if (moving && !f.lock) {                                // a leg can only be folded so far: a foot that is lifted for the next step stays below the hip, never beside or above it
      dx = f.ax - P[0] - SX[0]; dz = f.az - P[2] - SX[2]; u = P[1] - this.drop + SX[1] - 0.31 * len * Math.exp(-(dx * dx + dz * dz) * 8);
      if (f.ay > u - 0.04) f.ay += (u - 0.04 * Math.exp((u - 0.04 - f.ay) / 0.04) - f.ay) * (1 - this.slide);           // (who slides sits on the ground with one leg under him)
    }
    if (I.slide) {                                          // down into a slide: the hips wait while the foot passes below them
      dx = f.ax - P[0] - SX[0]; dz = f.az - P[2] - SX[2]; u = r2 - dx * dx - dz * dz;
      if (u > 0) {
        need = f.ay + Math.sqrt(u) - P[1] - SX[1] + this.drop;
        if (need > -0.05) room = Math.max(room, (need < 0.05 ? (need + 0.05) * (need + 0.05) * 5 : need) * Math.min(1, u / r2 * 3));
      }
    }
    if (free > 0.5 || flies) continue;                      // in a jump the legs stretch and leave the ground, they do not hold him back
    if (moving && !f.lock) {                                // they begin to come down while the foot is still on its way
      r = len * 0.988; d = this.mid[s] + this.reach[s] / 2;
      dx = (this.svx * d + this.svz * f.side) / v - P[0] - SX[0]; dz = (this.svz * d - this.svx * f.side) / v + B[FOOT[s] * 3 + 2] - B[TOE[s] * 3 + 2] - P[2] - SX[2];
      need = P[1] + SX[1] + this.slope * sp * f.wait - (f.g1 - I.y) - B[FOOT[s] * 3 + 1] - Math.sqrt(Math.max(0.04, r * r - dx * dx - dz * dz));
      soon = Math.max(soon, need * f.near);
    } else {
      dx = f.ax - P[0] - SX[0]; dz = f.az - P[2] - SX[2]; r = len * (f.lock ? 0.988 : 0.996);
      need = P[1] + SX[1] - f.ay - Math.sqrt(Math.max(0.04, r * r - dx * dx - dz * dz));
      if (moving && this.slope > 0) { k = this.phase - s * 0.5; k -= Math.floor(k); need *= 1 - 0.6 * sm((k / Math.max(0.1, this.beta[s]) - 0.65) * 3) * Math.min(1, this.slope * 4); }       // going up, the rear foot rather leaves a little early
      if (moving && f.lock && need > this.drop + 0.03 && (f.x - I.x) * vx + (f.z - I.z) * vz < 0) { f.hop = 1; need = this.drop + 0.03; }       // pushed off: the leg is stretched, the foot goes, the hips are not dragged down
      hipDrop = Math.max(hipDrop, need);
    }
  }
  hipDrop = Math.min(hipDrop, 0.42); soon = Math.min(soon, 0.42);
  this.drop = hipDrop > this.drop ? ease(this.drop, hipDrop, 45, dt) : ease(this.drop, Math.max(hipDrop, soon), soon > this.drop ? 16 : 9, dt);
  if (this.first) this.drop = hipDrop;
  P[1] += room * Math.min(1, this.slide * 4) - this.drop; this._place(1, 5);
  for (s = 0; s < 2; s++) { f = this.foot[s]; this._leg(s, f.ax, f.ay, f.az, f.px, f.py, f.pz); }
};

function tiltL(W, j, pitch) { qeul(SQ, 60, 0, pitch, 0); qmul(SQ, 56, W, j * 4, SQ, 60); copy4(W, j * 4, SQ, 56); }

/** Ground at (x, z) for somebody who comes from height h: up to 0.4 m higher. Where it drops by more than a step there is an edge, and the foot stays level. */
Anim.prototype._ground = function (I, x, z, h) { if (!I.floor) return I.y; var g = I.floor(x, z, h); return g > h - 0.45 ? g : h; };
/** Ground at the end of a way that begins under the body: climbs from one step to the next. */
Anim.prototype._way = function (I, h, x, z) {
  var dx = x - I.x, dz = z - I.z, n = clamp(Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.4), 1, 8), i;
  for (i = 1; i <= n; i++) h = this._ground(I, I.x + dx * i / n, I.z + dz * i / n, h);
  return h;
};
/** Nobody stands on air: the nearest place around the body that has ground, not on top of the other foot. The body itself may rest up to 0.33 m beyond an edge. */
Anim.prototype._foothold = function (I, base, f, other) {
  var i, a, r, x, z, d, best = 9, tx = f.tx, tz = f.tz;
  for (i = 0; i < 48; i++) {
    a = i * PI / 12; r = i < 24 ? 0.18 : 0.36; x = I.x + Math.sin(a) * r; z = I.z + Math.cos(a) * r;
    if (I.floor(x, z, base) < base - 0.45) continue;
    d = Math.sqrt((x - tx) * (x - tx) + (z - tz) * (z - tz)) + (Math.abs(x - other.x) + Math.abs(z - other.z) < 0.18 ? 0.5 : 0);
    if (d < best) { best = d; f.tx = x; f.tz = z; }
  }
};

/** Leg s with the ankle at (x, y, z). The ankle bends at most 38 degrees up and 50 down against the shin: then the heel lifts off, the ball stays. */
Anim.prototype._leg = function (s, x, y, z, px, py, pz) {
  var W = this.W, P = this.P, a = THIGH[s], b = SHIN[s], c = FOOT[s], D = this.D, t = TOE[s] * 3, i, up, e;
  this._place(a, a + 1);
  // toes and pole may line up when a leg is stretched: lean on the direction of the foot
  rot(SX, 3, W, c * 4, 0, 0, -1);
  px += SX[3] * 0.18; pz += SX[5] * 0.18;
  rot(SX, 0, W, c * 4, D[t], D[t + 1], D[t + 2]);
  var bx = x + SX[0], by = y + SX[1], bz = z + SX[2];                            // ball of the foot
  for (i = 0; i < 4; i++) {
    bend(W, P, a, b, c, this.leg[0], this.leg[1], x, y, z, px, py, pz, this.legMin);
    qmulRest(W, a, this.rest.leg[s]); qmulRest(W, b, this.rest.shin[s]);
    rot(SX, 0, W, c * 4, D[t], D[t + 1], D[t + 2]);
    up = Math.asin(clamp((SX[0] * (P[b * 3] - P[c * 3]) + SX[1] * (P[b * 3 + 1] - P[c * 3 + 1]) + SX[2] * (P[b * 3 + 2] - P[c * 3 + 2])) * this.rest.sole[s], -1, 1)) - this.rest.ankle[s]; e = clamp(up, -50 * DEG, 37.5 * DEG) - up;
    if (Math.abs(e) < 0.01) break;
    tiltL(W, c, e);
    rot(SX, 0, W, c * 4, D[t], D[t + 1], D[t + 2]);
    x = bx - SX[0]; y = by - SX[1]; z = bz - SX[2];
  }
  rot(SX, 0, W, c * 4, D[TOE[s] * 3], D[TOE[s] * 3 + 1], D[TOE[s] * 3 + 2]);
  P[TOE[s] * 3] = P[c * 3] + SX[0]; P[TOE[s] * 3 + 1] = P[c * 3 + 1] + SX[1]; P[TOE[s] * 3 + 2] = P[c * 3 + 2] + SX[2];
};

/** W[j] = W[j] * conj(rest) : from the solved bone frame to the rotation against the bind pose */
function qmulRest(W, j, r) {
  SQ[60] = -r[0]; SQ[61] = -r[1]; SQ[62] = -r[2]; SQ[63] = r[3];
  qmul(SQ, 56, W, j * 4, SQ, 60); copy4(W, j * 4, SQ, 56);
}

/**
 * Two-bone solver: joint a at P[a] is fixed, joint c is brought to (x, y, z), the middle joint b points towards the pole.
 * Writes bone frames (axis along the bone, hinge) into W[a], W[b] and positions into P[b], P[c]. The middle joint can only bend one way.
 */
var SOFT = 0.965;
function bend(W, P, a, b, c, la, lb, x, y, z, px, py, pz, min) {
  var ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], dx = x - ax, dy = y - ay, dz = z - az, L = Math.sqrt(dx * dx + dy * dy + dz * dz), l, k, h;
  if (L < 1e-6) { dx = 0; dy = -1; dz = 0; L = 1e-6; } else { dx /= L; dy /= L; dz /= L; }
  l = (la + lb) * SOFT; if (L > l) L = l + (la + lb - l) * (1 - Math.exp((l - L) / (la + lb - l)));       // nobody's knee or elbow snaps straight: the last bit is only reached slowly
  L = clamp(L, min, (la + lb) * 0.9985);
  k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k;
  l = Math.sqrt(px * px + py * py + pz * pz);
  if (l < 1e-5) { px = dy; py = -dx; pz = 0; l = Math.sqrt(px * px + py * py) || 1; }
  px /= l; py /= l; pz /= l;
  k = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1); h = la * Math.sqrt(1 - k * k); k *= la;
  var bx = ax + dx * k + px * h, by = ay + dy * k + py * h, bz = az + dz * k + pz * h;
  var ex = ax + dx * L, ey = ay + dy * L, ez = az + dz * L;
  var nx = py * dz - pz * dy, ny = pz * dx - px * dz, nz = px * dy - py * dx;      // hinge = pole x direction
  frame(W, a * 4, bx - ax, by - ay, bz - az, nx, ny, nz);
  frame(W, b * 4, ex - bx, ey - by, ez - bz, nx, ny, nz);
  P[b * 3] = bx; P[b * 3 + 1] = by; P[b * 3 + 2] = bz; P[c * 3] = ex; P[c * 3 + 1] = ey; P[c * 3 + 2] = ez;
}

/* ---- arms and weapon ---- */

var PUSH = 0, CLIMB = 2, TWIST = 4, LAGY = 6, LAGP = 8;
/** spring: value s[k], speed s[k + 1], frequency w (rad/s), damping ratio z; exact enough through small substeps */
function spring(s, k, w, z, dt, lo, hi) {
  var n = Math.ceil(dt * w / 0.5), h = dt / n, i;
  for (i = 0; i < n; i++) { s[k + 1] += (-w * w * s[k] - 2 * z * w * s[k + 1]) * h; s[k] += s[k + 1] * h; }
  if (s[k] < lo) { s[k] = lo; if (s[k + 1] < 0) s[k + 1] = 0; } else if (s[k] > hi) { s[k] = hi; if (s[k + 1] > 0) s[k + 1] = 0; }
}

Anim.prototype._arms = function (dt, I) {
  var W = this.W, P = this.P, L = this.L, C = CARRY[I.cls] || null, G = I.grip || NOGRIP, gp = this.gp, gq = this.gq, s, j, k, i, w;
  /* free arms: from the clips */
  for (s = 0; s < 2; s++) for (i = 0; i < 4; i++) { j = CLAV[s] + i; qmul(W, j * 4, W, PARENT[j] * 4, L, j * 4); }
  this._place(5, 13);

  var V = this.S;
  spring(V, PUSH, 26, 0.62, dt, -0.03, 0.14); spring(V, CLIMB, 21, 0.5, dt, -0.12, 0.6); spring(V, TWIST, 19, 0.5, dt, -0.3, 0.3);
  // the weapon has mass: it trails behind quick turns
  var pv = (I.pitch - this.pitch0) / dt; this.pitch0 = I.pitch; if (this.first) pv = 0;
  V[LAGY + 1] += clamp(-this.yawV * 1.1, -14, 14) * dt * 3; V[LAGP + 1] += clamp(-pv, -14, 14) * dt * 3;
  spring(V, LAGY, 16, 0.8, dt, -0.22, 0.22); spring(V, LAGP, 16, 0.8, dt, -0.16, 0.16);
  var D = this.act && this.actDef !== WHOLE ? this.actDef : null, kL = D ? this.armK * D.armL : 0, kR = D ? this.armK * D.armR : 0;      // a stroke, a throw, a gulp: over whatever the arms do
  if (!C) {
    this._holster(I); this.hd = 1; if (kL > 0) this._actArm(0, kL); if (kR > 0) this._actArm(1, kR);
    this._join(dt, !this.first && (this.item !== I.item || this.fresh), C, G, 0); this.item = I.item; this.ledge = I.mantle; this.loadU = I.reload; this.fresh = 0; this._palms(); return;
  }

  if (I.mantle) {                                           // backwards over an edge the arms are no help: the weapon stays in front and up he hops with tucked legs, for this climb once and for all
    k = -I.mantle.dx * Math.sin(I.yaw) - I.mantle.dz * Math.cos(I.yaw) < -0.12;                      // cosine between the climb and the look
    if (this.ledge !== I.mantle) { this.G[HOLD] = this.can = k ? 0 : 1; this.G[HOLD + 1] = 0; } else if (k) this.can = 0;
    glide(this.G, HOLD, this.can, 24, dt);
  }
  this.grab = (I.mantle ? 1 : this.climb) * this.G[HOLD];   // both hands go straight for the ledge (_join) and come back with the body
  var cut = !this.first && (this.item !== I.item || this.ledge !== I.mantle || this.fresh || (I.reload < 0 && this.loadU > 0 && this.loadU < 0.97));       // loading may be broken off: the hand comes back from the magazine
  // slung: the hand lets go of the weapon on its way (a long one beside the body, a small one at the hip) and takes it there again; it has time for that
  k = SLING[I.cls] || SLING.long;
  if (this.first) this.off = this.stow > k[0] ? 1 : 0;
  else if (this.off ? I.stow < this.stow - 1e-3 && this.stow < k[1] : I.stow > this.stow + 1e-3 && this.stow > k[0]) { this.off = 1 - this.off; this.take = 1 - this.off; cut = true; this.pull = 16; }
  else if (cut) { this.take = 0; this.pull = 30; }
  /* ---- where the weapon wants to be: carried in the frame of the aim ---- */
  var up = this.up, sp = this.sprint * (1 - this.ads), act = this.actDef === WHOLE ? this.actK : 0, old = this.oldDef === WHOLE ? this.oldW : 0;
  var ld = this.loadW * (C.load ? 1 : 0), A = C.aim, B = C.low, S = C.sprint, R = C.load, u, a0, a1, a2, yaw, pit, rol;
  u = Math.max(up, this.ads); a0 = B[0] + (A[0] - B[0]) * u; a1 = B[1] + (A[1] - B[1]) * u; a2 = B[2] + (A[2] - B[2]) * u;
  yaw = (B[3] + (A[3] - B[3]) * u); pit = (B[4] + (A[4] - B[4]) * u); rol = (B[5] + (A[5] - B[5]) * u);
  var E = C.ease, es = E ? this.relax * (1 - u) * (1 - sp) : 0;                             // nobody around: across the body, muzzle down
  if (es > 0) { a0 += (E[0] - a0) * es; a1 += (E[1] - a1) * es; a2 += (E[2] - a2) * es; yaw += (E[3] - yaw) * es; pit += (E[4] - pit) * es; rol += (E[5] - rol) * es; }
  if (I.cls === 'launcher' && G.muzzle) a1 += (0.105 - G.muzzle[1]) * 1;                    // the tube lies on the shoulder
  if (S && sp > 0) { a0 += (S[0] - a0) * sp; a1 += (S[1] - a1) * sp; a2 += (S[2] - a2) * sp; yaw += (S[3] - yaw) * sp; pit += (S[4] - pit) * sp; rol += (S[5] - rol) * sp; }
  if (R && ld > 0) { a0 += (R[0] - a0) * ld; a1 += (R[1] - a1) * ld; a2 += (R[2] - a2) * ld; yaw += (R[3] - yaw) * ld; pit += (R[4] - pit) * ld; rol += (R[5] - rol) * ld; }
  var pw = clamp(I.pitch, -1.2, 1.2) * (1 - 0.7 * sp) * (1 - 0.55 * ld) * (0.45 + 0.55 * u), dr = sm(I.draw);
  // middle of the shoulder line
  rot(SX, 0, W, CHEST * 4, 0, this.B[ARM[0] * 3 + 1] - this.B[CHEST * 3 + 1], 0);
  var ox = P[CHEST * 3] + SX[0], oy = P[CHEST * 3 + 1] + SX[1], oz = P[CHEST * 3 + 2] + SX[2];
  // while running the weapon keeps a part of the swing of the shoulders
  k = heading(W, CHEST * 4) - C.blade * DEG * (0.45 + 0.55 * u) * (1 - 0.7 * this.sprint);
  var sway = clamp(k, -0.5, 0.5) * (0.35 + 0.5 * sp) * (1 - 0.7 * this.ads) * this.gait;
  qeul(SQ, 0, V[LAGY] * 0.55 + sway * 0.6 + V[TWIST] * 0.25, pw + V[LAGP] * 0.4, 0);
  rot(SX, 0, SQ, 0, a0, a1 - 0.24 * dr, a2 + V[PUSH] + 0.05 * dr);
  gp[0] = ox + SX[0]; gp[1] = oy + SX[1]; gp[2] = oz + SX[2];
  qeul(SQ, 4, yaw * DEG, (pit - 38 * dr) * DEG, rol * DEG); qmul(gq, 0, SQ, 0, SQ, 4);
  /* aiming down the sights: the sight comes to the right eye */
  if (this.ads > 0.01 && C.ads && ld < 1) {
    w = this.ads * (1 - ld);
    rot(SX, 0, W, HEAD * 4, C.ads[0], 0.062, -0.088);
    var ex = P[HEAD * 3] + SX[0], ey = P[HEAD * 3 + 1] + SX[1], ez = P[HEAD * 3 + 2] + SX[2], sg = G.sight || DEFSIGHT;
    qeul(SQ, 0, V[LAGY] * 0.3, clamp(I.pitch, -1.2, 1.2) + V[LAGP] * 0.2, 0);
    rot(SX, 0, SQ, 0, -sg[0], -sg[1], -sg[2] - C.ads[1] + V[PUSH]);
    gp[0] += (ex + SX[0] - gp[0]) * w; gp[1] += (ey + SX[1] - gp[1]) * w; gp[2] += (ez + SX[2] - gp[2]) * w;
    qmix(gq, 0, gq, 0, SQ, 0, w);
  }
  qeul(SQ, 4, V[TWIST] * 0.5, V[CLIMB] * (0.45 + 0.4 * (1 - this.ads)), 0); qmul(SQ, 8, gq, 0, SQ, 4); copy4(gq, 0, SQ, 8);

  /* ---- hand-driven: melee swings, sprinting with a small weapon, climbing ---- */
  var hd = Math.max(act, old, this.grab, S ? 0 : sp * 0.999, (!C.two ? this.gait * 0.75 * (1 - u * 0.6) : 0));
  hd = clamp(hd, 0, 1);
  if (hd > 0) {
    this._gripOfHand(1, C, G, SX, 6, SQ, 12);
    gp[0] += (SX[6] - gp[0]) * hd; gp[1] += (SX[7] - gp[1]) * hd; gp[2] += (SX[8] - gp[2]) * hd;
    qmix(gq, 0, gq, 0, SQ, 12, hd);
  }
  var eR = C.eR;
  if (kR > 0) {                                             // a stroke: the hand leads the weapon, the elbow is where the clip has it
    this._actArm(1, 1); this._gripOfHand(1, C, G, SX, 6, SQ, 12);
    for (k = 0; k < 3; k++) gp[k] += (SX[6 + k] - gp[k]) * kR;
    qmix(gq, 0, gq, 0, SQ, 12, kR);
    eR = this._elbow(1, C.eR, kR); hd = Math.max(hd, kR);
  }
  if (C.two && this.grab < 1) this._pullIn(G.L || defaultL(I.cls), C.L, this.lh * (C.ads ? 1 - 0.45 * this.ads : 1) * (1 - ld) * (1 - this.grab));
  /* slung: long ones round the right side of the body on to the back, the mallet over the shoulder, small ones straight down to the hip */
  var st = sm(this.stow);
  if (st > 0) {
    var arc = Math.sin(PI * st), hip = this._slung(I);
    if (!hip && I.cls !== 'mallet') this._round(st);
    else {
      gp[0] += (SX[6] - gp[0]) * st + (hip ? 0.1 : 0.16) * arc; gp[1] += (SX[7] - gp[1]) * st + (hip ? 0 : 0.16) * arc; gp[2] += (SX[8] - gp[2]) * st;
      qmix(gq, 0, gq, 0, SQ, 12, st);
    }
  }

  /* ---- hands to the grips ---- */
  this.hd = hd;
  w = 1 - this.off;
  if (I.mantle) {                                           // both hands on the edge; the weapon goes where the right hand goes
    this._edge(0, I); this._edge(1, I);
    if (this.stow < 0.5) { this._gripOfHand(1, C, G, SX, 6, SQ, 12); for (k = 0; k < 3; k++) gp[k] += (SX[6 + k] - gp[k]) * hd; qmix(gq, 0, gq, 0, SQ, 12, hd); }
  }
  if (w > 0) this._hand(1, G.R || NOGRIP.R, C.R, eR, w, 0);
  // the left hand leaves for the magazine and comes back in time with the reload
  var actL = Math.max(this.actDef === WHOLE ? this.actK : 0, this.stun * 0.9, this.grab), lw = C.two ? (1 - actL) * (1 - sm(this.stow * 2.5)) * (S ? 1 : 1 - sp) * (C.free ? 1 - es : 1) : 0;
  if (this.oldW > 0 && this.oldDef === WHOLE) lw *= 1 - this.oldW;
  lw *= 1 - sm((I.draw - 0.2) / 0.6);                      // a change of weapons is made by the right hand, the left one meets the new weapon on its way up
  if (this.first || cut) { this.G[LEFT] = lw; this.G[LEFT + 1] = 0; }
  this.lh = glide(this.G, LEFT, lw, 34, dt);
  var gl = G.L || defaultL(I.cls);
  if (this.lh > 0.005) {
    u = I.reload;
    if (u >= 0 && C.load) {
      var m = G.mag || gl, seat = G.seat || 0.8, r = u < 0.14 ? sm(u / 0.14) : (u > seat ? 1 - sm((u - seat) / 0.16) : 1), pouch = Math.sin(PI * clamp((u - 0.22) / 0.3, 0, 1));
      SX[30] = gl[0] + (m[0] - gl[0]) * r; SX[31] = gl[1] + (m[1] - 0.035 - gl[1]) * r - 0.05 * Math.sin(PI * clamp(u / 0.14, 0, 1)); SX[32] = gl[2] + (m[2] - gl[2]) * r;
      this._pouch = G.mag && !G.belt ? 0 : pouch;
      TMPV[0] = SX[30]; TMPV[1] = SX[31]; TMPV[2] = SX[32];
      this._hand(0, TMPV, C.L, C.eL, this.lh, this._pouch);
    } else this._hand(0, gl, C.L, C.eL, this.lh, 0);
  }
  if (C.guard) this._guard(C, (1 - this.gait * 0.7) * (1 - actL) * (1 - this.relax) * (1 - this.stow));
  if (kL > 0) this._actArm(0, kL);
  this._join(dt, cut, C, G, this.take ? 0 : w); this.item = I.item; this.ledge = I.mantle; this.loadU = I.reload; this.fresh = 0;
  this._palms();
};
/** Arm s as the running clip has it, with share k over what it does now, joint by joint. */
Anim.prototype._actArm = function (s, k) {
  var W = this.W, Q = this.armQ, S = this.save, c = CLAV[s], i, j, p;
  if (k < 0.999) for (i = 0; i < 4; i++) { j = c + i; qinv(S, i * 4, W, PARENT[j] * 4, W, j * 4); }
  for (i = 0; i < 4; i++) {
    j = c + i; p = (j - 5) * 4;
    if (k < 0.999) { if (i) qblend(SQ, 0, S, i * 4, Q, p, k, this.ways, (18 + s * 3 + i - 1) * 9, this.tick); else qmix(SQ, 0, S, 0, Q, p, k); qmul(W, j * 4, W, PARENT[j] * 4, SQ, 0); } else qmul(W, j * 4, W, PARENT[j] * 4, Q, p);
  }
  this._place(c, c + 4);
};
/**
 * Where an elbow points is given for a hand in front of the chest and turns with the direction of the arm: a hand that goes down to the hip takes the elbow back, one that goes up takes it forward,
 * and there is no direction (but behind the back) in which it turns over. SQ[48..51] = this turn in the frame of the chest, for a hand at (x, y, z) from the shoulder (frame of the body).
 */
Anim.prototype._swivel = function (x, y, z) {
  var W = this.W, l;
  SQ[48] = -W[CHEST * 4]; SQ[49] = -W[CHEST * 4 + 1]; SQ[50] = -W[CHEST * 4 + 2]; SQ[51] = W[CHEST * 4 + 3];
  rot(SX, 23, SQ, 48, x, y, z); x = SX[23]; y = SX[24] - 0.052; z = SX[25] - 0.141;           // close to the shoulder directions change quickly, they count less there
  l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-6);
  qarc(SQ, 48, 0, -0.346, -0.938, x * l, y * l, z * l, 1);
};
/** Direction of the elbow as _reach wants it: share k as arm s has it now, the rest as given. */
Anim.prototype._elbow = function (s, e, k) {
  var P = this.P, a = ARM[s] * 3, b = FORE[s] * 3, h = HAND[s] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], dx = P[h] - P[a], dy = P[h + 1] - P[a + 1], dz = P[h + 2] - P[a + 2], l, o = this.pole;
  l = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz + 1e-9); x -= dx * l; y -= dy * l; z -= dz * l;
  l = k / (Math.sqrt(x * x + y * y + z * z) + 1e-6);
  SQ[0] = -this.W[CHEST * 4]; SQ[1] = -this.W[CHEST * 4 + 1]; SQ[2] = -this.W[CHEST * 4 + 2]; SQ[3] = this.W[CHEST * 4 + 3];
  rot(SX, 26, SQ, 0, x * l, y * l, z * l);
  this._swivel(dx, dy, dz); SQ[48] = -SQ[48]; SQ[49] = -SQ[49]; SQ[50] = -SQ[50]; rot(o, 0, SQ, 48, SX[26], SX[27], SX[28]);
  l = (1 - k) / Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
  o[0] += e[0] * l; o[1] += e[1] * l; o[2] += e[2] * l;
  return o;
};
/**
 * Another thing in the hand, a ledge to grab, a stroke asks for another pose at once. The arms go on from where they were and as fast as they were:
 * the difference is kept joint by joint with its speed and dies away (critically damped), the weapon goes along with the right hand (held = how much it is in that hand).
 */
Anim.prototype._join = function (dt, cut, C, G, held) {
  var W = this.W, A = this.arms, B = this.arms1, Q = this.now, T = this.goal, X = this.gone, U = this.goneV, i, k, j, c, e, w;
  for (i = 0; i < 8; i++) { j = 5 + i; qinv(Q, i * 4, W, PARENT[j] * 4, W, j * 4); }
  if (cut) {
    for (i = 0; i < 8; i++) {
      j = i * 3; qdiff(X, j, A, i * 4, Q, i * 4); qdiff(U, j, A, i * 4, B, i * 4);
      for (k = 0; k < 3; k++) U[j + k] = clamp(U[j + k] / this.dt1, -30, 30);
    }
    this.join = 1e-6;
  }
  if (this.join > 0) {
    var p = this.pull;
    e = Math.exp(-p * dt);
    for (i = 0; i < 8; i++) {
      j = 5 + i; k = i * 3;
      if (this.join < 2e-6 && !cut) { qdiff(SX, 0, Q, i * 4, T, i * 4); for (c = 0; c < 3; c++) U[k + c] -= clamp(SX[c] / dt, -30, 30); }      // second picture: now it shows how fast the new pose moves itself
      for (c = 0; c < 3; c++) { w = (U[k + c] + p * X[k + c]) * dt; X[k + c] = (X[k + c] + w) * e; U[k + c] = (U[k + c] - p * w) * e; }
      if (cut) copy4(T, i * 4, Q, i * 4);
      qturn(SQ, 4, X, k, Q, i * 4); copy4(Q, i * 4, SQ, 4); qmul(W, j * 4, W, PARENT[j] * 4, Q, i * 4);
    }
    if (!cut) this.join += dt;
    if (this.join * p > 12) this.join = 0;
    this._place(5, 13);
    if (C && held > 0) {
      this._gripOfHand(1, C, G, SX, 6, SQ, 12);
      for (k = 0; k < 3; k++) this.gp[k] += (SX[6 + k] - this.gp[k]) * held;
      qmix(this.gq, 0, this.gq, 0, SQ, 12, held);
    }
  }
  for (i = 0; i < 32; i++) { B[i] = A[i]; A[i] = Q[i]; }
  this.dt1 = dt;
};
var DEFSIGHT = [0, 0.16, -0.05], TMPV = [0, 0, 0], DEFL = { long: [0, 0.05, -0.28], launcher: [0, 0.02, -0.26], pistol: [-0.012, -0.02, 0.0], mallet: [0, 0, 0.36] };
function defaultL(cls) { return DEFL[cls] || DEFL.long; }

/** Weapon frame that belongs to the present right hand: position SX[i..], rotation q[j..]. */
Anim.prototype._gripOfHand = function (s, C, G, v, i, q, j) {
  var W = this.W, P = this.P, h = HAND[s], g = G.R || NOGRIP.R;
  handFrame(SQ, 40, s === 1 ? C.R : C.L, this.rest.hand[s]);                    // hand rotation in weapon space
  SQ[44] = -SQ[40]; SQ[45] = -SQ[41]; SQ[46] = -SQ[42]; SQ[47] = SQ[43];
  qmul(q, j, W, h * 4, SQ, 44);
  this._palm(s, 48);
  rot(SX, 51, q, j, g[0], g[1], g[2]);
  v[i] = SX[48] - SX[51]; v[i + 1] = SX[49] - SX[52]; v[i + 2] = SX[50] - SX[53];
};

/** Middle of the palm of hand s from its present pose. */
Anim.prototype._palm = function (s, i) {
  var h = this.rest.hand[s], j = HAND[s];
  rot(SX, i, h, 0, PALM, 0, PALM_N);                       // bind space: along the fingers, out of the palm
  rot(SX, i, this.W, j * 4, SX[i], SX[i + 1], SX[i + 2]);
  SX[i] += this.P[j * 3]; SX[i + 1] += this.P[j * 3 + 1]; SX[i + 2] += this.P[j * 3 + 2];
};
Anim.prototype._palms = function () { this._palm(0, 48); this._palm(1, 51); for (var i = 0; i < 6; i++) this.pal[i] = SX[48 + i]; };

/** rotation of a hand whose fingers and palm point along v[0..2] and v[3..5] */
function handFrame(o, i, v, rest) {
  frame(o, i, v[0], v[1], v[2], v[3], v[4], v[5]);
  SQ[60] = -rest[0]; SQ[61] = -rest[1]; SQ[62] = -rest[2]; SQ[63] = rest[3];
  qmul(SQ, 56, o, i, SQ, 60); copy4(o, i, SQ, 56);
}

/** Where the wrist of hand s has to be to hold point g of the weapon: position SX[40..42], rotation SQ[44..47]. */
Anim.prototype._wrist = function (s, g, dir) {
  var gq = this.gq, gp = this.gp;
  handFrame(SQ, 40, dir, this.rest.hand[s]); qmul(SQ, 44, gq, 0, SQ, 40);
  rot(SX, 40, gq, 0, g[0], g[1], g[2]);
  rot(SX, 43, this.rest.hand[s], 0, PALM, 0, PALM_N); rot(SX, 43, SQ, 44, SX[43], SX[44], SX[45]);
  SX[40] += gp[0] - SX[43]; SX[41] += gp[1] - SX[44]; SX[42] += gp[2] - SX[45];
};

/** Bring hand s to a point g of the weapon (weapon space) with share w. */
Anim.prototype._hand = function (s, g, dir, pole, w, pouch) {
  var P = this.P, x, y, z;
  this._wrist(s, g, dir);
  x = SX[40]; y = SX[41]; z = SX[42];
  if (pouch) { x += (P[0] - 0.15 - x) * pouch; y += (P[1] - 0.02 - y) * pouch; z += (P[2] - 0.12 - z) * pouch; }
  this._reach(s, x, y, z, pole, w, 44, 0);
};

/** A weapon with a far front grip is pulled in until the left arm can hold it. */
Anim.prototype._pullIn = function (g, dir, w) {
  var P = this.P, a = ARM[0] * 3, x, y, z, l, e;
  this._wrist(0, g, dir);
  x = SX[40] - P[a]; y = SX[41] - P[a + 1]; z = SX[42] - P[a + 2]; l = Math.sqrt(x * x + y * y + z * z);
  e = l - (this.arm[0] + this.arm[1]) * 0.985;
  if (e <= 0) return;
  e = Math.min(e, 0.16) * w / l;
  this.gp[0] -= x * e; this.gp[1] -= y * e; this.gp[2] -= z * e;
};

/** Arm s to a wrist position with the hand rotation SQ[qi..], site = who asks (0 the weapon, 1 a ledge, 2 the guard); the shoulder girdle helps with far and high reaches. */
Anim.prototype._reach = function (s, x, y, z, pole, w, qi, site) {
  var W = this.W, P = this.P, a = ARM[s], b = FORE[s], h = HAND[s], c = CLAV[s], i, la = this.arm[0], lb = this.arm[1], S = this.save, j;
  if (w < 0.999) for (i = 0; i < 16; i++) S[i] = W[c * 4 + i];                  // clavicle, arm, forearm, hand
  var hx = SQ[qi], hy = SQ[qi + 1], hz = SQ[qi + 2], hw = SQ[qi + 3];
  // shoulder girdle: from its rest on the chest towards the target
  for (i = 0; i < 4; i++) W[c * 4 + i] = W[CHEST * 4 + i];
  this._place(a, a + 1);
  var dx = x - P[a * 3], dy = y - P[a * 3 + 1], dz = z - P[a * 3 + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, far = clamp((l / (la + lb) - 0.72) / 0.28, 0, 1) * 0.34;
  rot(SX, 20, W, CHEST * 4, 0, 1, 0);
  far = Math.max(far, clamp((dx * SX[20] + dy * SX[21] + dz * SX[22]) / l, 0, 1) * 0.36);
  if (far > 0) {
    rot(SX, 20, W, c * 4, this.D[a * 3], this.D[a * 3 + 1], this.D[a * 3 + 2]);
    i = Math.sqrt(SX[20] * SX[20] + SX[21] * SX[21] + SX[22] * SX[22]) || 1;
    qarc(SQ, 48, SX[20] / i, SX[21] / i, SX[22] / i, dx / l, dy / l, dz / l, far * 0.5);
    qmul(SQ, 52, SQ, 48, W, c * 4); copy4(W, c * 4, SQ, 52);
    this._place(a, a + 1);
  }
  this._swivel(dx, dy, dz); rot(SX, 23, SQ, 48, pole[0], pole[1], pole[2]); rot(SX, 20, W, CHEST * 4, SX[23], SX[24], SX[25]);
  bend(W, P, a, b, h, la, lb, x, y, z, SX[20], SX[21], SX[22], this.armMin);
  qmulRest(W, a, this.rest.arm[s]); qmulRest(W, b, this.rest.fore[s]);
  // the forearm takes most of the turn of the hand (radius over ulna)
  var ax = this.rest.foreAxis[s], fj = b * 4;
  SQ[48] = hx; SQ[49] = hy; SQ[50] = hz; SQ[51] = hw;
  qinv(SQ, 52, W, fj, SQ, 48);
  var tw = 2 * Math.atan2(SQ[52] * ax[0] + SQ[53] * ax[1] + SQ[54] * ax[2], SQ[55]);
  tw = clamp(wrap(tw) * 0.6, -1.5, 1.5) / 2; l = Math.sin(tw);
  SQ[52] = ax[0] * l; SQ[53] = ax[1] * l; SQ[54] = ax[2] * l; SQ[55] = Math.cos(tw);
  qmul(SQ, 56, W, fj, SQ, 52); copy4(W, fj, SQ, 56);
  copy4(W, h * 4, SQ, 48);
  if (w < 0.999) {                                          // half way there every joint is half way there: no wrist passes through an angle nobody has
    for (i = 3; i > 0; i--) { j = (c + i) * 4; qinv(SQ, 48, S, i * 4 - 4, S, i * 4); copy4(S, i * 4, SQ, 48); qinv(SQ, 48, W, j - 4, W, j); copy4(W, j, SQ, 48); }
    qmix(W, c * 4, S, 0, W, c * 4, w);                      // the collar bone hangs on the same chest in both
    for (i = 1; i < 4; i++) { j = (c + i) * 4; qblend(SQ, 48, S, i * 4, W, j, w, this.ways, (site * 6 + s * 3 + i - 1) * 9, this.tick); qmul(W, j, W, j - 4, SQ, 48); }
    this._place(a, h + 1);
  }
};

/** Climbing: a hand lies on the edge until the hips have passed it. */
Anim.prototype._edge = function (s, I) {
  var m = I.mantle, u = m.t / m.dur, cy = Math.cos(I.yaw), sy = Math.sin(I.yaw), side = s ? 0.2 : -0.2, f = 0.36, w = (1 - sm((u - 0.5) / 0.3)) * this.G[HOLD];
  if (w <= 0.01 || m.x0 === undefined) return;
  var x = m.x0 + m.dx * f - m.dz * side - I.x, y = m.y1 + 0.035 - I.y, z = m.z0 + m.dz * f + m.dx * side - I.z;
  var dx = m.dx * cy - m.dz * sy, dz = m.dx * sy + m.dz * cy;                    // direction of the climb in the frame of the body
  EDGE[0] = dx; EDGE[1] = 0.12; EDGE[2] = dz;
  handFrame(SQ, 44, EDGE, this.rest.hand[s]);
  var X = x * cy - z * sy - dx * 0.06, Y = y + 0.03, Z = x * sy + z * cy - dz * 0.06, a = ARM[s] * 3, P = this.P, ex = X - P[a], ey = Y - P[a + 1], ez = Z - P[a + 2];
  if (this.ledge !== m) this.onto[s] = 0;
  u = ex * dx + ez * dz; f = u * u + 0.09 - ex * ex - ey * ey - ez * ez;         // when the shoulder comes past the edge the hand is put down further on: an arm needs room to turn
  if (f > 0) { u = Math.sqrt(f) - u; if (u > this.onto[s]) this.onto[s] = u; }
  X += dx * this.onto[s]; Z += dz * this.onto[s];                                // and there it stays until the body has passed it
  this._reach(s, X, Y, Z, EDGE_E[s], w, 44, 1);
};
var EDGE = [0, 0, -1, 0, -1, 0], EDGE_E = [[-0.85, -0.6, 0.1], [0.85, -0.6, 0.1]];

/** Free left hand held ready in front of the chest (knife and fan). */
Anim.prototype._guard = function (C, w) {
  if (w <= 0.01) return;
  rot(SX, 0, this.W, CHEST * 4, C.guard[0], C.guard[1] + 0.17, C.guard[2]);
  handFrame(SQ, 44, C.L, this.rest.hand[0]); qmul(SQ, 48, this.W, CHEST * 4, SQ, 44); copy4(SQ, 44, SQ, 48);
  this._reach(0, this.P[CHEST * 3] + SX[0], this.P[CHEST * 3 + 1] + SX[1], this.P[CHEST * 3 + 2] + SX[2], C.eL, w * 0.85, 44, 2);
};

/** Weapon on the back or, if it is small, at the hip (returns true): SX[6..8], SQ[12..15] in the frame of the body. */
Anim.prototype._slung = function (I) {
  var W = this.W, P = this.P, fan = I.cls === 'fan', small = fan || I.cls === 'pistol' || I.cls === 'knife';
  if (small) {                                             // at the right hip, muzzle down; the folded fan upright in the sash
    rot(SX, 6, W, 0, fan ? 0.18 : 0.205, 0.03, fan ? 0.10 : 0.03); SX[6] += P[0]; SX[7] += P[1]; SX[8] += P[2];
    if (fan) qeul(SQ, 8, -PI / 2, 0, 24 * DEG); else qeul(SQ, 8, 0, -78 * DEG, 0);
    qmul(SQ, 12, W, 0, SQ, 8);
  } else {
    if (I.cls === 'mallet') rot(SX, 6, W, CHEST * 4, -0.13, -0.47, 0.265); else rot(SX, 6, W, CHEST * 4, 0.06, 0.12, 0.15 + this.sling);
    SX[6] += P[CHEST * 3]; SX[7] += P[CHEST * 3 + 1]; SX[8] += P[CHEST * 3 + 2];
    qmul(SQ, 12, W, CHEST * 4, I.cls === 'mallet' ? HEADUP : ONBACK, 0);
  }
  return small;
};
/**
 * A long weapon hangs from a strap: the hand pushes it round the right side of the body, muzzle down and top outwards, and there it swings on to the back.
 * Curve from where it is held (gp, gq) by way of ROUND and ROUNDQ (frame of the chest) to where _slung wants it (SX 6, SQ 12); t 0..1. Nothing of it goes through the body.
 */
Anim.prototype._round = function (t) {
  var W = this.W, P = this.P, gp = this.gp, gq = this.gq, i, j, k, n;
  for (k = 0; k < 3; k++) { SX[33 + k] = gp[k]; SX[42 + k] = SX[6 + k]; }
  copy4(SQ, 16, gq, 0); copy4(SQ, 28, SQ, 12);
  for (i = 1; i < 3; i++) {
    j = i * 3 - 3; rot(SX, 33 + i * 3, W, CHEST * 4, ROUND[j], ROUND[j + 1], ROUND[j + 2]); for (k = 0; k < 3; k++) SX[33 + i * 3 + k] += P[CHEST * 3 + k];
    qmul(SQ, 16 + i * 4, W, CHEST * 4, ROUNDQ, i * 4 - 4);
  }
  for (n = 3; n > 0; n--) for (i = 0; i < n; i++) {
    j = 33 + i * 3; for (k = 0; k < 3; k++) SX[j + k] += (SX[j + 3 + k] - SX[j + k]) * t;
    j = 16 + i * 4; qmix(SQ, j, SQ, j, SQ, j + 4, t);
  }
  for (k = 0; k < 3; k++) gp[k] = SX[33 + k];
  copy4(gq, 0, SQ, 16);
};
/** Share of the way at which the hand lets go, and at which it takes the weapon again. */
var SLING = { long: [0.55, 0.62], launcher: [0.55, 0.62], mallet: [0.42, 0.5], pistol: [0.85, 0.97], knife: [0.85, 0.97], fan: [0.5, 0.65] };
var ROUND = [0.50, -0.20, -0.30, 0.51, -0.09, 0.32], ROUNDQ = new Float64Array(8);
/** o = weapon frame with the muzzle along m and the top close to t (frame of the chest) */
function aimed(o, i, mx, my, mz, tx, ty, tz) {
  var l = Math.sqrt(mx * mx + my * my + mz * mz), ax, ay, az, k;
  mx /= -l; my /= -l; mz /= -l;                            // third axis: towards the rear end
  ax = ty * mz - tz * my; ay = tz * mx - tx * mz; az = tx * my - ty * mx; l = Math.sqrt(ax * ax + ay * ay + az * az); ax /= l; ay /= l; az /= l;
  qcols(o, i, ax, ay, az, my * az - mz * ay, mz * ax - mx * az, mx * ay - my * ax, mx, my, mz);
}
aimed(ROUNDQ, 0, -0.1, -0.8, -0.6, 0.8, 0.2, -0.6); aimed(ROUNDQ, 4, 0.05, -1, 0.1, 1, 0, 0.3);
/** Muzzle down to the left hip, top of the weapon away from the back, along the slope of the robe (16 degrees). The mallet: head up behind the right shoulder, its drum across. */
var ONBACK = new Float64Array(4), HEADUP = new Float64Array(4);
qcols(ONBACK, 0, -0.906, 0.4066, -0.1166, 0, 0.2756, 0.9613, 0.423, 0.8709, -0.2497);
qcols(HEADUP, 0, 0, 0, -1, 0.906, -0.423, 0, -0.423, -0.906, 0);

/** No weapon in hand: it only hangs on the back. */
Anim.prototype._holster = function (I) { this._slung(I); this.gp[0] = SX[6]; this.gp[1] = SX[7]; this.gp[2] = SX[8]; copy4(this.gq, 0, SQ, 12); };

/* ---- output ---- */

Anim.prototype._write = function (cy, sy) {
  var W = this.W, P = this.P, B = this.B, m = this.bones, j, o, k, X = this.x, Y = this.y, Z = this.z;
  for (j = 21; j < NJ; j++) { copy4(W, j * 4, W, PARENT[j] * 4); }
  this._place(21, NJ);
  for (j = 0; j < NJ; j++) {
    k = j * 4; o = j * 12;
    var x = W[k], y = W[k + 1], z = W[k + 2], w = W[k + 3], bx = B[j * 3], by = B[j * 3 + 1], bz = B[j * 3 + 2];
    var r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - z * w), r2 = 2 * (x * z + y * w), r3 = 2 * (x * y + z * w), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z - x * w), r6 = 2 * (x * z - y * w), r7 = 2 * (y * z + x * w), r8 = 1 - 2 * (x * x + y * y);
    var a0 = r0 * cy + r6 * sy, a1 = r1 * cy + r7 * sy, a2 = r2 * cy + r8 * sy, c0 = r6 * cy - r0 * sy, c1 = r7 * cy - r1 * sy, c2 = r8 * cy - r2 * sy;
    var px = P[j * 3], py = P[j * 3 + 1], pz = P[j * 3 + 2];
    m[o] = a0; m[o + 1] = a1; m[o + 2] = a2; m[o + 3] = X + px * cy + pz * sy - (a0 * bx + a1 * by + a2 * bz);
    m[o + 4] = r3; m[o + 5] = r4; m[o + 6] = r5; m[o + 7] = Y + py - (r3 * bx + r4 * by + r5 * bz);
    m[o + 8] = c0; m[o + 9] = c1; m[o + 10] = c2; m[o + 11] = Z + pz * cy - px * sy - (c0 * bx + c1 * by + c2 * bz);
  }
  matrix(this.weapon, this.gq, this.gp, cy, sy, X, Y, Z);
};

/** Column-major model matrix of a rotation and position given in the frame of the body. */
function matrix(m, q, p, cy, sy, X, Y, Z) {
  var x = q[0], y = q[1], z = q[2], w = q[3];
  var r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - z * w), r2 = 2 * (x * z + y * w), r6 = 2 * (x * z - y * w), r7 = 2 * (y * z + x * w), r8 = 1 - 2 * (x * x + y * y);
  m[0] = r0 * cy + r6 * sy; m[4] = r1 * cy + r7 * sy; m[8] = r2 * cy + r8 * sy;
  m[1] = 2 * (x * y + z * w); m[5] = 1 - 2 * (x * x + z * z); m[9] = 2 * (y * z - x * w);
  m[2] = r6 * cy - r0 * sy; m[6] = r7 * cy - r1 * sy; m[10] = r8 * cy - r2 * sy;
  m[3] = m[7] = m[11] = 0; m[15] = 1;
  m[12] = X + p[0] * cy + p[2] * sy; m[13] = Y + p[1]; m[14] = Z + p[2] * cy - p[0] * sy;
}

/** A point fixed to joint j, given in bind space, in the world. */
Anim.prototype.point = function (j, x, y, z, out) {
  var m = this.bones, o = j * 12;
  out[0] = m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3];
  out[1] = m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7];
  out[2] = m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11];
  return out;
};

/** Model matrix (column-major, world) of a thing in hand s (0 left, 1 right): origin off the palm by d metres, -z along the fingers, +y at the thumb. */
Anim.prototype.held = function (s, d, out) {
  var h = this.rest.hand[s], j = HAND[s], B = this.B, i, k = s ? -1 : 1;
  for (i = 0; i < 3; i++) {                                // the hand in the bind pose: palm (x), thumb (y), away from the fingers (z)
    rot(SX, 0, h, 0, i === 2 ? -1 : 0, i === 1 ? k : 0, i === 0 ? k : 0);
    this._turned(j, SX[0], SX[1], SX[2], out, i * 4);
  }
  rot(SX, 0, h, 0, PALM, 0, PALM_N + d);
  this.point(j, B[j * 3] + SX[0], B[j * 3 + 1] + SX[1], B[j * 3 + 2] + SX[2], SX);
  out[12] = SX[0]; out[13] = SX[1]; out[14] = SX[2]; out[3] = out[7] = out[11] = 0; out[15] = 1;
  return out;
};
Anim.prototype._turned = function (j, x, y, z, out, i) {
  var m = this.bones, o = j * 12;
  out[i] = m[o] * x + m[o + 1] * y + m[o + 2] * z; out[i + 1] = m[o + 4] * x + m[o + 5] * y + m[o + 6] * z; out[i + 2] = m[o + 8] * x + m[o + 9] * y + m[o + 10] * z;
};

/** muzzle handR handL head eyes chest hips footL footR scarfA scarfB, in the world. */
Anim.prototype.socket = function (name, out, I) {
  var B = this.B, m = this.weapon, g, f, c, s;
  switch (name) {
    case 'muzzle': g = (I && I.grip && I.grip.muzzle) || DEFMUZZLE; out[0] = m[0] * g[0] + m[4] * g[1] + m[8] * g[2] + m[12]; out[1] = m[1] * g[0] + m[5] * g[1] + m[9] * g[2] + m[13]; out[2] = m[2] * g[0] + m[6] * g[1] + m[10] * g[2] + m[14]; return out;
    case 'handR': case 'handL':
      f = name === 'handL' ? 0 : 3; c = Math.cos(this.yaw); s = Math.sin(this.yaw);
      out[0] = this.x + this.pal[f] * c + this.pal[f + 2] * s; out[1] = this.y + this.pal[f + 1]; out[2] = this.z + this.pal[f + 2] * c - this.pal[f] * s; return out;
    case 'head': return this.point(HEAD, B[12], B[13] + 0.08, B[14] - 0.02, out);
    case 'eyes': return this.point(HEAD, B[12], B[13] + 0.062, B[14] - 0.09, out);
    case 'chest': return this.point(CHEST, B[6], B[7] + 0.08, B[8] - 0.02, out);
    case 'hips': return this.point(HIPS, B[0], B[1], B[2], out);
    case 'footL': case 'footR': f = this.foot[name === 'footL' ? 0 : 1]; out[0] = f.x; out[1] = f.g + f.ty + f.lift; out[2] = f.z; return out;
    case 'scarfA': case 'scarfB': c = this.scarf ? this.scarf[name === 'scarfA' ? 0 : 1] : null; f = name === 'scarfA' ? -1 : 1;
      return c ? this.point(CHEST, c[0], c[1], c[2], out) : this.point(CHEST, f * 0.05, B[NECK * 3 + 1] - 0.01, B[NECK * 3 + 2] + 0.075, out);
  }
  out[0] = this.x; out[1] = this.y + 1.2; out[2] = this.z;
  return out;
};
var DEFMUZZLE = [0, 0.1, -0.55];
Anim.prototype.save = new Float64Array(16);
Anim.prototype.pole = [0, 0, 0];

module.exports = Anim;
