'use strict';
/**
 * Cloth of one courier: the robe (a cage of hanging points that turns the joints sk*) and free tails of scarf or ribbon.
 *
 *   var c = new Cloth(skel, [{ j: joint, p: [x, y, z] bind space, len, w, su, sv }, ...], back)      tails; joint order as in anim.js
 *        back = [z at the hips, z at the second robe joint, z at the hem, y of the hem, half width]: how far the robe of the model stands out behind,
 *               so far to either side of the middle it is flat (0.06 if left out)
 *   c.update(dt, bones, y, floor, coarse, v)   after Anim.update(): reads its matrices (3 x 4 rows, bind -> world), moves everything and writes
 *                                              the matrices of the robe joints (21..28). y = ground at the feet, floor(x, z, y) = height of the
 *                                              ground at a point or null, coarse = 1: half as many steps (far away), v = { vx, vz } or null: speed
 *                                              of the body, only needed to hang everything up on somebody who is already running
 *   c.tails[i].strip                           {n, pos, nrm, uv, idx} for r.drawCloth()
 *   c.sleep()                                  nobody looks: no simulation, c.fresh is set; the next update() hangs everything up again
 *
 *   Cloth.wind(x, z, t)    steady wind of the court in m/s and the clock of the gusts, once per frame, for all fighters
 *   Cloth.puff(x, y, z, v) a blast: air rushes away from the point with v m/s at 1 m distance
 *
 * All points carry a velocity in the world, so running, stopping and turning swing the cloth without further rules. The air pushes against
 * the difference between its own speed and that of the cloth. Steps are 1/120 s long whatever the frame rate; anchors and body move
 * smoothly from one frame to the next in between, and positions are corrected directly (no stiff springs), so nothing can explode.
 */
var STEP = 1 / 120, G = 9.81, PI = Math.PI;
var HIPS = 0, CHEST = 2, NECK = 3, HEAD = 4, ARML = 6, FOREL = 7, ARMR = 10, FORER = 11, THIGH = [13, 17], SHIN = [14, 18], FOOT = [15, 19], SK = 21;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

/* ------------------------------------------------------------------- air */

var AIR = { x: 1.7, z: 0.85, t: 0 }, W = new Float64Array(3);
var PUFF = [], pn = 0;
for (var i0 = 0; i0 < 4; i0++) PUFF.push({ x: 0, y: 0, z: 0, v: 0, t: -9 });

/** Speed of the air around a point into W. The gusts are those that move trees and banners (WIND in shaders.js), plus the eddies near a body. */
function breeze(x, y, z) {
  var t = AIR.t, g = 0.62 + 0.38 * Math.sin(t * 0.61 + x * 0.13 + z * 0.19) * Math.sin(t * 0.23 + x * 0.07), i, p, k, d, a, b, c;
  var v = Math.sqrt(AIR.x * AIR.x + AIR.z * AIR.z), e = 0.10 + 0.16 * v;
  W[0] = AIR.x * g + e * (Math.sin(t * 2.3 + z * 1.9) + 0.6 * Math.sin(t * 5.1 + x * 2.3));
  W[1] = e * 0.5 * Math.sin(t * 3.4 + x * 1.3 + z);
  W[2] = AIR.z * g + e * (Math.sin(t * 1.9 + x * 1.7 + 1.3) + 0.6 * Math.sin(t * 4.3 + z * 2.1));
  for (i = 0; i < PUFF.length; i++) {
    p = PUFF[i]; k = t - p.t;
    if (k < 0 || k > 0.4) continue;
    a = x - p.x; b = y - p.y; c = z - p.z; d = Math.sqrt(a * a + b * b + c * c) + 0.01;
    k = Math.min(p.v / (d * d), 16) * (1 - k / 0.4) / d;
    W[0] += a * k; W[1] += b * k; W[2] += c * k;
  }
}

/* ------------------------------------------------------------------ body */

/**
 * Shapes the cloth must stay out of: capsules between points fixed to joints, with a radius at either end. 0..5 trunk, back, shoulders, head, arms; 6, 7 the
 * robe seen from behind; 8..11 legs. The back (1) and the robe are flat in the middle: capsules that are drawn apart sideways, so far as half says.
 */
var NC = 12, FLAT = 1, SEAT = 6, LEG = 8, BACK = [0.18, 0.28, 0.28, 0.45], ROUND = [0.24, 0.33];
function Body(skel, back) {
  var B = skel.pos, me = this, k2 = B[SK + 5], z = back || BACK, y = Math.min(z[3] + 0.05, k2[1] + 0.05);
  this.j = new Int32Array(NC * 2); this.p = new Float64Array(NC * 6); this.r = new Float64Array(NC); this.r2 = new Float64Array(NC);
  this.now = new Float64Array(NC * 6 + 6); this.old = new Float64Array(NC * 6 + 6); this.c = new Float64Array(NC * 6 + 6);       // this frame, last frame, now at a step; at the end the sideways direction of the back and of the robe
  this.half = new Float64Array(NC); this.half[FLAT] = 0.08; this.half[SEAT] = this.half[SEAT + 1] = z[4] || 0.06;
  this.ball = new Float64Array(NC * 4);                             // see balls()
  function cap(i, a, pa, b, pb, r, r2) { me.j[i * 2] = a; me.j[i * 2 + 1] = b; me.r[i] = r; me.r2[i] = r2 || r; for (var k = 0; k < 3; k++) { me.p[i * 6 + k] = pa[k]; me.p[i * 6 + 3 + k] = pb[k]; } }
  var h = B[HIPS], c = B[CHEST], n = B[NECK], d = B[HEAD], a = B[ARML], s;
  cap(0, HIPS, [0, h[1] - 0.02, h[2] - 0.005], CHEST, [0, c[1] + 0.02, c[2] - 0.065], 0.15);
  cap(FLAT, CHEST, [0, c[1] + 0.02, c[2] - 0.055], CHEST, [0, a[1] - 0.04, c[2] - 0.055], 0.13);
  cap(2, ARML, a, ARMR, B[ARMR], 0.095);
  cap(3, NECK, [0, n[1] - 0.03, n[2] + 0.005], HEAD, [0, d[1] + 0.10, d[2] + 0.02], 0.105);
  cap(4, ARML, a, FOREL, B[FOREL], 0.06); cap(5, ARMR, B[ARMR], FORER, B[FORER], 0.06);
  cap(SEAT, HIPS, [0, h[1] - 0.03, z[0] - ROUND[0]], SK + 5, [0, k2[1] + 0.05, z[1] - ROUND[1]], ROUND[0], ROUND[1]);
  cap(SEAT + 1, SK + 5, [0, k2[1] + 0.05, z[1] - ROUND[1]], SK + 5, [0, y, z[2] - ROUND[1]], ROUND[1]);
  for (s = 0; s < 2; s++) { cap(LEG + s, THIGH[s], B[THIGH[s]], SHIN[s], B[SHIN[s]], 0.132); cap(LEG + 2 + s, SHIN[s], B[SHIN[s]], FOOT[s], [B[FOOT[s]][0], B[FOOT[s]][1] + 0.06, B[FOOT[s]][2]], 0.10); }
  this.at = new Float64Array(3); this.turn = 0; this.head = 0;
}

/** Take over the pose. Returns true when the body was moved to a new place instead of walking there. */
Body.prototype.follow = function (m, first) {
  var i, k, o, b, p = this.p, t, x = m[3] + m[0] * p[0] + m[1] * p[1] + m[2] * p[2], y = m[7] + m[4] * p[0] + m[5] * p[1] + m[6] * p[2], z = m[11] + m[8] * p[0] + m[9] * p[1] + m[10] * p[2];
  t = this.old; this.old = this.now; this.now = t;
  for (i = 0; i < NC * 2; i++) {
    b = this.j[i] * 12; o = i * 3;
    for (k = 0; k < 3; k++) t[o + k] = m[b + k * 4] * p[o] + m[b + k * 4 + 1] * p[o + 1] + m[b + k * 4 + 2] * p[o + 2] + m[b + k * 4 + 3];
  }
  for (k = 0; k < 3; k++) { t[NC * 6 + k] = m[CHEST * 12 + k * 4]; t[NC * 6 + 3 + k] = m[HIPS * 12 + k * 4]; }
  var h = Math.atan2(m[2], m[10]), a = this.at, jump = first || Math.abs(x - a[0]) + Math.abs(y - a[1]) + Math.abs(z - a[2]) > 1.3;
  this.turn = h - this.head; this.head = h;
  a[0] = x; a[1] = y; a[2] = z;
  if (jump) this.old.set(this.now);
  return jump;
};

/** Capsules at a moment between the last frame (0) and this one (1). */
Body.prototype.blend = function (f) { for (var i = 0, a = this.old, b = this.now, c = this.c; i < c.length; i++) c[i] = a[i] + (b[i] - a[i]) * f; };
/** A ball around every shape (middle, radius squared), so large that a row of cloth with its middle outside cannot touch the shape: half a row, the layer and what a push may move it. */
Body.prototype.balls = function () {
  for (var k = 0, c = this.c, m = this.ball, o, x, y, z, r; k < NC; k++) {
    o = k * 6; x = (c[o + 3] - c[o]) / 2; y = (c[o + 4] - c[o + 1]) / 2; z = (c[o + 5] - c[o + 2]) / 2;
    r = Math.sqrt(x * x + y * y + z * z) + Math.max(this.r[k], this.r2[k]) + this.half[k] + 0.21;
    m[k * 4] = c[o] + x; m[k * 4 + 1] = c[o + 1] + y; m[k * 4 + 2] = c[o + 2] + z; m[k * 4 + 3] = r * r;
  }
};

/* ------------------------------------------------------------------ robe */

/**
 * Eight strips hang from the waist, 45 degrees apart, each with a point at the height of the second joints and one near the hem. They swing back
 * to the cut of the robe, are blown by the air and pushed by the legs. Two neighbours give one panel its place and its twist, so a rising
 * knee lifts its own half of the front.
 */
var COLS = 8, PANEL = [[7, 0], [3, 4], [1, 2], [5, 6]];             // the two columns of skF, skB, skL, skR (counted from the front over the left side)
var STIFF = 30, SWING = 2.6, KR = 1.0;                             // pull towards the cut (1/s2), friction inside the cloth (1/s), air resistance (1/m)
var DEAD = 0.7, WIDE = 0.05;                                       // how much of a push by a leg is swallowed, half the width of cloth that a column stands for
var ALONG = [0.92, 0.75, 0.45, 0.5];                               // share of a raised thigh in the resting place of a column, front to back

function Robe(skel) {
  var B = skel.pos, b = new Float64Array(COLS * 9), i, k, a, s, c, d, l, dx, dy, dz;
  this.skel = B;
  this.B = b;                                                      // bind pose: waist, middle, hem of every column
  this.T = new Float64Array(COLS * 9); this.T0 = new Float64Array(COLS * 9);                                 // the same carried along by the hips: this frame, last frame
  this.X = new Float64Array(COLS * 6); this.V = new Float64Array(COLS * 6); this.O = new Float64Array(COLS * 6);
  this.lift = new Float64Array(COLS * 3); this.U = new Float64Array(COLS * 3); this.out = new Float64Array(COLS * 3);      // support of the cut against gravity (bind, world); outwards (world)
  this.side = new Float64Array(COLS * 12);                         // outwards as seen from thigh and shin of both legs
  this.len = new Float64Array(COLS * 2); this.gap = new Float64Array(COLS * 2);
  this.F = new Float64Array(8 * 9);                                // frames of the panels in the bind pose
  this.up = new Float64Array(3); this.max = new Float64Array(COLS); this.flex = new Float64Array(4); this.inv = 60;
  var F = B[SK], K = B[SK + 1], L = B[SK + 2], F2 = B[SK + 4], K2 = B[SK + 5], L2 = B[SK + 6];
  for (i = 0; i < COLS; i++) {
    a = (i + 0.5) * PI / 4; s = -Math.sin(a); c = -Math.cos(a); k = i * 9;
    b[k] = Math.abs(L[0]) * s; b[k + 1] = F[1]; b[k + 2] = (F[2] + K[2]) / 2 + (K[2] - F[2]) / 2 * c;
    b[k + 3] = Math.abs(L2[0]) * s; b[k + 4] = F2[1]; b[k + 5] = (F2[2] + K2[2]) / 2 + (K2[2] - F2[2]) / 2 * c;
    for (d = 0; d < 3; d++) b[k + 6 + d] = b[k + 3 + d] + (b[k + 3 + d] - b[k + d]) * 0.55;
    l = dist(b, k, b, k + 3); this.len[i * 2] = l; this.len[i * 2 + 1] = l * 0.55;
    // gravity across the hanging direction: what the cut has to carry at rest
    dx = (b[k + 3] - b[k]) / l; dy = (b[k + 4] - b[k + 1]) / l; dz = (b[k + 5] - b[k + 2]) / l;
    this.lift[i * 3] = -G * dy * dx; this.lift[i * 3 + 1] = G * (1 - dy * dy); this.lift[i * 3 + 2] = -G * dy * dz;
  }
  for (i = 0; i < COLS; i++) for (k = 0; k < 2; k++) this.gap[i * 2 + k] = dist(this.B, i * 9 + 3 + k * 3, this.B, ((i + 1) % COLS) * 9 + 3 + k * 3);
  for (i = 0; i < 4; i++) this._frames(this.B, this.B, i, this.F, i * 18, 3, 9);
}

function dist(a, i, b, j) { var x = a[i] - b[j], y = a[i + 1] - b[j + 1], z = a[i + 2] - b[j + 2]; return Math.sqrt(x * x + y * y + z * z); }

/** Frames of the upper and lower half of panel p: axis down the cloth, axis across, normal. X holds middle and hem of a column from index row on. */
Robe.prototype._frames = function (T, X, p, out, o, row, step) {
  var a = PANEL[p][0], b = PANEL[p][1], ta = a * 9, tb = b * 9, xa = a * step + (step === 9 ? row : 0), xb = b * step + (step === 9 ? row : 0), k;
  for (k = 0; k < 3; k++) {
    FR[k] = X[xa + k] + X[xb + k] - T[ta + k] - T[tb + k];
    FR[3 + k] = (X[xb + k] - X[xa + k]) * 0.75 + (T[tb + k] - T[ta + k]) * 0.35;
    FR[6 + k] = X[xa + 3 + k] + X[xb + 3 + k] - X[xa + k] - X[xb + k];
    FR[9 + k] = (X[xb + 3 + k] - X[xa + 3 + k]) * 0.5 + (X[xb + k] - X[xa + k]) * 0.5;
  }
  basis(out, o, FR, 0); basis(out, o + 9, FR, 6);
};
var FR = new Float64Array(12), NOW = new Float64Array(18), MR = new Float64Array(9);

/** Orthonormal columns from two directions: first = v[i..], second = v[i+3..] made square to it. */
function basis(o, k, v, i) {
  var ax = v[i], ay = v[i + 1], az = v[i + 2], bx = v[i + 3], by = v[i + 4], bz = v[i + 5], l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1);
  ax *= l; ay *= l; az *= l; l = ax * bx + ay * by + az * bz; bx -= ax * l; by -= ay * l; bz -= az * l;
  l = 1 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1); bx *= l; by *= l; bz *= l;
  o[k] = ax; o[k + 1] = ay; o[k + 2] = az; o[k + 3] = bx; o[k + 4] = by; o[k + 5] = bz; o[k + 6] = ay * bz - az * by; o[k + 7] = az * bx - ax * bz; o[k + 8] = ax * by - ay * bx;
}

/** The cut of the robe carried along by the hips, and the outward directions seen from hips, thighs and shins. */
Robe.prototype._carry = function (m, jump) {
  var i, k, j, o, B = this.B, T = this.T0, S = this.side, s, c, e;
  this.T0 = this.T; this.T = T;
  for (j = 0; j < 2; j++) {                                         // angle of the thigh against the hips, forward +
    o = THIGH[j] * 12; s = m[o + 1] * m[2] + m[o + 5] * m[6] + m[o + 9] * m[10]; c = m[o + 1] * m[1] + m[o + 5] * m[5] + m[o + 9] * m[9]; e = Math.atan2(s, c);
    this.flex[j] = smooth(e / 0.7); this.flex[2 + j] = smooth(-e / 0.7);
    k = j ? COLS - 1 : 0; s = j ? -1 : 1;                           // how far a column may swing out: as far as the thigh is raised, else nearly level
    this.max[k] = e + 0.5; this.max[k + s] = e * 0.8 + 0.3; this.max[k + 2 * s] = 1.4; this.max[k + 3 * s] = 0.5 - e;
  }
  for (i = 0; i < COLS * 3; i++) {
    j = i < 12 ? 0 : 1; c = (i / 3) | 0; c = j ? COLS - 1 - c : c;   // leg; column counted from the front
    // cloth lies on a raised thigh and comes along with it: the front fully, the sides less, the back when the leg goes back
    e = i % 3 ? ALONG[c] * this.flex[c < 3 ? j : 2 + j] : 0; s = THIGH[j] * 12;
    for (k = 0, o = i * 3; k < 3; k++) {
      T[o + k] = m[k * 4] * B[o] + m[k * 4 + 1] * B[o + 1] + m[k * 4 + 2] * B[o + 2] + m[k * 4 + 3];
      if (e) T[o + k] += e * (m[s + k * 4] * B[o] + m[s + k * 4 + 1] * B[o + 1] + m[s + k * 4 + 2] * B[o + 2] + m[s + k * 4 + 3] - T[o + k]);
    }
  }
  for (i = 0; i < COLS; i++) {
    s = -Math.sin((i + 0.5) * PI / 4); c = -Math.cos((i + 0.5) * PI / 4);
    this.max[i] = Math.max(this.max[i], Math.min(2.4, Math.atan2(m[5], m[4] * s + m[6] * c) - 0.17));              // level with the ground when the hips lean
    for (k = 0; k < 3; k++) {
      this.U[i * 3 + k] = m[k * 4] * this.lift[i * 3] + m[k * 4 + 1] * this.lift[i * 3 + 1] + m[k * 4 + 2] * this.lift[i * 3 + 2];
      this.out[i * 3 + k] = m[k * 4] * s + m[k * 4 + 2] * c;
      for (j = 0; j < 4; j++) { e = (j < 2 ? THIGH[j] : SHIN[j - 2]) * 12 + k * 4; S[(i * 4 + j) * 3 + k] = m[e] * s + m[e + 2] * c; }
    }
  }
  if (jump) {
    this.T0.set(T);
    for (i = 0; i < COLS; i++) for (k = 0; k < 6; k++) { this.X[i * 6 + k] = T[i * 9 + 3 + k]; this.V[i * 6 + k] = 0; }
  }
};

/** One step of h seconds; f = where between the frames; body.c holds the capsules of that moment. ground = lowest height for the hem. */
Robe.prototype._step = function (h, f, body, ground) {
  var X = this.X, V = this.V, O = this.O, T = this.T, T0 = this.T0, out = this.out, U = this.up, i, k, r, o, q, ax, ay, az, l, nx, ny, nz, ux, uy, uz, un, d, a, b, c, e, g, L;
  /* forces: the cut, the air, gravity */
  for (i = 0; i < COLS; i++) {
    q = i * 9; for (k = 0; k < 3; k++) TOP[i * 3 + k] = T0[q + k] + (T[q + k] - T0[q + k]) * f;
    o = i * 6; q = i * 3; ax = X[o] - TOP[q]; ay = X[o + 1] - TOP[q + 1]; az = X[o + 2] - TOP[q + 2]; l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1); ax *= l; ay *= l; az *= l;
    nx = out[q]; ny = out[q + 1]; nz = out[q + 2]; d = nx * ax + ny * ay + nz * az; nx -= ax * d; ny -= ay * d; nz -= az * d;
    l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
    l = Math.exp(-SWING * h);
    for (r = 0; r < 2; r++, o += 3) {
      q = i * 9 + 3 + r * 3;
      ux = W[0] - V[o]; uy = W[1] - V[o + 1]; uz = W[2] - V[o + 2]; un = ux * nx + uy * ny + uz * nz;
      // the wind presses fully on the side it meets; on the lee side the body keeps most of it away
      e = Math.abs(un) * KR * (un < 0 ? 1 : 0.55) * h; un *= e / (1 + e);
      for (k = 0; k < 3; k++) {
        a = T0[q + k] + (T[q + k] - T0[q + k]) * f; b = (T[q + k] - T0[q + k]) * this.inv;                // where the cut wants the point, and its speed
        V[o + k] = b + (V[o + k] - b) * l + (STIFF * (a - X[o + k]) + this.U[i * 3 + k]) * h + (k === 0 ? nx : (k === 1 ? ny : nz)) * un;
        if (k === 1) V[o + 1] -= G * h;
        O[o + k] = X[o + k]; X[o + k] += V[o + k] * h;
      }
    }
  }
  /* neighbours: the two columns of a panel stay about a panel apart, the slits between the panels may open wide; folds let both close up */
  for (i = 0; i < COLS; i++) for (r = 0; r < 2; r++) {
    o = i * 6 + r * 3; a = ((i + 1) % COLS) * 6 + r * 3; d = dist(X, o, X, a); e = this.gap[i * 2 + r]; l = e * (i & 1 ? 1.2 : 1.5);
    k = d > l ? 1 : 0; if (!k && d >= e * 0.45) continue;
    d = d || 1e-6; d = k ? (l / d - 1) * 0.06 : (e * 0.45 / d - 1) * 0.12;
    for (k = 0; k < 3; k++) { l = (X[o + k] - X[a + k]) * d; X[o + k] += l; X[a + k] -= l; }
  }
  /* Each half has a fixed length and turns outwards (angle a from straight down, seen from the hips) and sideways (share b). The legs only ever
     raise a. One number per half and one limit: nothing to fight about, so the cloth lies still when the legs do. */
  for (i = 0; i < COLS; i++) {
    q = i * 3; nx = out[q]; ny = out[q + 1]; nz = out[q + 2]; ax = U[1] * nz - U[2] * ny; ay = U[2] * nx - U[0] * nz; az = U[0] * ny - U[1] * nx;     // outwards, sideways
    for (r = 0, o = i * 6; r < 2; r++, o += 3) {
      L = this.len[i * 2 + r]; e = r ? X : TOP; k = r ? o - 3 : q;
      ux = X[o] - e[k]; uy = X[o + 1] - e[k + 1]; uz = X[o + 2] - e[k + 2]; l = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      b = (ux * ax + uy * ay + uz * az) * l; c = -(ux * U[0] + uy * U[1] + uz * U[2]); a = Math.atan2(ux * nx + uy * ny + uz * nz, c);
      k = i * 9 + 3 + r * 3; c = T[k - 3] - T[k]; d = T[k - 2] - T[k + 1]; g = T[k - 1] - T[k + 2];                           // sideways it stays close to the cut
      c = -(c * ax + d * ay + g * az) / Math.sqrt(c * c + d * d + g * g); b = clamp(b, c - 0.16, c + 0.16); k = r ? o - 3 : q;
      d = this.max[i]; if (a < -2) a = d;
      a = r ? clamp(a, Math.max(-0.4, ANG - 1.9), Math.min(d + 0.4, ANG + 1.6)) : clamp(a, -0.04, d);
      Q[0] = a; Q[1] = b; Q[2] = e[k]; Q[3] = e[k + 1]; Q[4] = e[k + 2]; Q[5] = L; Q[6] = ax; Q[7] = ay; Q[8] = az; Q[9] = ground; this._clear(body, i, r); c = Q[0]; if (c > a) { a = Math.min(c, a + (r ? 14 : 20) * h); HIT[i * 2 + r] = 1; }
      ANG = a; d = Math.sqrt(1 - b * b) * L; c = Math.cos(a) * d; d *= Math.sin(a); b *= L;
      X[o] = e[k] + nx * d - U[0] * c + ax * b; X[o + 1] = e[k + 1] + ny * d - U[1] * c + ay * b; X[o + 2] = e[k + 2] + nz * d - U[2] * c + az * b;
    }
  }
  d = 1 / h;
  for (i = 0; i < COLS * 2; i++) {
    a = HIT[i] ? DEAD : 0; HIT[i] = 0; q = (i >> 1) * 9 + 3 + (i & 1) * 3;             // what a leg moves is moved, not thrown
    for (k = 0, o = i * 3; k < 3; k++) { b = (T[q + k] - T0[q + k]) * this.inv; e = clamp((X[o + k] - O[o + k]) * d, -16, 16); V[o + k] = e + (b - e) * a; }
  }
};
var TOP = new Float64Array(COLS * 3), HIT = new Uint8Array(COLS * 2), Q = new Float64Array(10), ANG = 0;

/**
 * Smallest angle not below a at which half r of column i lies outside both legs. The cloth stays on the outer side of thigh and shin, and
 * "outer" turns with the leg, so a fast knee cannot get past it. Numbers travel in Q (arguments would be boxed on the heap at every call):
 * a, sideways share b, upper end (3), length, sideways direction (3), ground; the answer comes back as Q[0].
 */
Robe.prototype._clear = function (body, i, r) {
  var a = Q[0], b = Q[1], ex = Q[2], ey = Q[3], ez = Q[4], L = Q[5], tx = Q[6], ty = Q[7], tz = Q[8], C = body.c, S = this.side, U = this.up, q = i * 3, nx = this.out[q], ny = this.out[q + 1], nz = this.out[q + 2];
  var cb = Math.sqrt(1 - b * b), top = this.max[i], j, n, c, s, t, it, sa, ca, R, x, y, z, w, u, d, g, l, sx, sy, sz, ax, ay, az, dx, dy, dz, dd;
  for (j = 0; j < 4; j++) {
    if (j & 1 ? (i === 1 || i === 2) : (i === 5 || i === 6)) continue;                // the sides only meet their own leg
    c = (LEG + j) * 6; s = (i * 4 + j) * 3;
    ax = C[c]; ay = C[c + 1]; az = C[c + 2]; dx = C[c + 3] - ax; dy = C[c + 4] - ay; dz = C[c + 5] - az; dd = 1 / (dx * dx + dy * dy + dz * dz);
    for (n = 0; n < 3; n++) {
      // the waist may lie inside a raised thigh, there the cloth folds: near it only a part of the thickness counts
      t = r ? 0.34 + n * 0.33 : 0.6 + n * 0.2; R = body.r[LEG + j] * (r ? 1 : 0.7 + n * 0.15);
      for (it = 0; it < 2; it++) {
        sa = Math.sin(a) * cb * L * t; ca = Math.cos(a) * cb * L * t; w = b * L * t;
        x = ex + nx * sa - U[0] * ca + tx * w - ax; y = ey + ny * sa - U[1] * ca + ty * w - ay; z = ez + nz * sa - U[2] * ca + tz * w - az;
        u = (x * dx + y * dy + z * dz) * dd;
        if (j > 1 && (u < 0 || u > 1)) break;                       // above the knee the thigh decides
        d = u < 0 ? 0 : (u > 1 ? 1 : u); x -= dx * d; y -= dy * d; z -= dz * d;
        sx = S[s]; sy = S[s + 1]; sz = S[s + 2]; d = x * sx + y * sy + z * sz;                                        // height over the axis of the leg
        if (d < -0.5) break;
        g = (nx * ca + U[0] * sa) * sx + (ny * ca + U[1] * sa) * sy + (nz * ca + U[2] * sa) * sz;                    // ... gained per angle
        w = Math.max(0, Math.sqrt(Math.max(0, x * x + y * y + z * z - d * d)) - WIDE) / R; w *= w;                    // square of the way to the side
        w = R * (1 - 0.5 * w - 0.25 * w * w) - d;                   // round top, then the slope of a cloth that is held up in the middle
        if (w <= 0) break;
        w /= Math.max(g, 0.3 * L * t);
        if (u > 1) {                                                // in front of the knee: over it or around it, whichever is shorter
          l = Math.sqrt(dd); x = (u - 1) / l; y = R * R - d * d - WIDE * WIDE; y = (y > 0 ? Math.sqrt(y) : 0) - x;
          if (y <= 0) break;
          g = ((nx * ca + U[0] * sa) * dx + (ny * ca + U[1] * sa) * dy + (nz * ca + U[2] * sa) * dz) * l;
          w = Math.min(w, y / Math.max(g, 0.3 * L * t));
        }
        a += Math.min(0.6, w);
        if (a > top) { Q[0] = top; return; }
      }
    }
  }
  for (it = 0; it < 2; it++) {                                      // the ground does the same as a leg
    sa = Math.sin(a) * cb * L; ca = Math.cos(a) * cb * L; w = Q[9] - (ey + ny * sa - U[1] * ca + ty * b * L);
    if (w <= 0) break;
    a = Math.min(a + Math.min(0.5, w / Math.max(ny * ca + U[1] * sa, 0.3 * L)), top);
  }
  Q[0] = a;
};

/** Matrices of the eight robe joints from the simulated points. */
Robe.prototype._write = function (m) {
  var B = this.skel, F = this.F, p, h, j, k, l, o, b, f, x, y, z;
  for (p = 0; p < 4; p++) {
    this._frames(this.T, this.X, p, NOW, 0, 0, 6);
    for (h = 0; h < 2; h++) {
      j = SK + p + h * 4; o = j * 12; f = p * 18 + h * 9;
      for (k = 0; k < 3; k++) for (l = 0; l < 3; l++) MR[k * 3 + l] = NOW[h * 9 + k] * F[f + l] + NOW[h * 9 + 3 + k] * F[f + 3 + l] + NOW[h * 9 + 6 + k] * F[f + 6 + l];
      b = B[j]; l = (h ? SK + p : HIPS) * 12;                       // the joint sits on its parent
      x = m[l] * b[0] + m[l + 1] * b[1] + m[l + 2] * b[2] + m[l + 3]; y = m[l + 4] * b[0] + m[l + 5] * b[1] + m[l + 6] * b[2] + m[l + 7]; z = m[l + 8] * b[0] + m[l + 9] * b[1] + m[l + 10] * b[2] + m[l + 11];
      for (k = 0; k < 3; k++) { for (l = 0; l < 3; l++) m[o + k * 4 + l] = MR[k * 3 + l]; m[o + k * 4 + 3] = (k === 0 ? x : (k === 1 ? y : z)) - MR[k * 3] * b[0] - MR[k * 3 + 1] * b[1] - MR[k * 3 + 2] * b[2]; }
    }
  }
};

/* ----------------------------------------------------------------- tails */

var SEG = 11, ROWS = SEG + 1, DRAWN = SEG * 2 + 1;                 // simulated rows of two points; twice as many are drawn, three points wide
var NEAR = new Int32Array(NC), MID = new Float64Array(6);
var FORE = [0, 0.02, 0.05, 0.09];                                   // metres that the first rows may come forward of where the tail leaves the neck
var SLANT = 2.2, CUT = 5;                                          // the free end is cut at an angle: one edge is shorter by so many drawn rows, over the last CUT rows
var KP = 2.3, KF = 0.11, FLUTTER = 0.4, WAVE = 0.72;               // air resistance across and along the cloth (1/m), strength and length of the ripples that run down it

function Tail(o, seed, body) {
  var i, s, su = o.su || 0.25, sv = o.sv || 0.25 / 0.11, uv = new Float32Array(DRAWN * 6), idx = new Uint16Array((DRAWN - 1) * 12), k = 0, r;
  this.j = o.j; this.p = o.p; this.seed = seed; this.side = seed & 1;
  this.l = (o.len || 1.1) / SEG;
  this.far = new Float64Array(ROWS); this.far[0] = this.l * 1.15;  // longest distance from the neck; [0] = from one row to the next
  for (i = 1; i < ROWS; i++) this.far[i] = i * this.l * 1.01;
  this.rad = new Float64Array(NC); this.rad2 = new Float64Array(NC);
  for (i = 0; i < NC; i++) { s = 0.008 + (seed - 1) * 0.012; this.rad[i] = body.r[i] + s; this.rad2[i] = body.r2[i] + s; }      // the second tail lies on top of the first
  this.w = new Float64Array(ROWS);
  for (i = 0; i < ROWS; i++) { s = i / SEG; this.w[i] = (o.w || 0.11) * (0.5 + 0.5 * Math.min(1, s * 3.5) + 0.1 * s); }                     // gathered at the neck
  this._links();
  this.X = new Float64Array(ROWS * 6); this.V = new Float64Array(ROWS * 6); this.O = new Float64Array(ROWS * 6); this.hit = new Uint8Array(ROWS * 2);
  this.A = new Float64Array(12); this.A0 = new Float64Array(12);   // pinned points, the direction in which the cloth leaves the scarf, and straight back: this frame, last frame
  this.low = new Float64Array(ROWS); this.ph = seed * 2.1;
  for (i = 0; i < DRAWN; i++) for (r = 0; r < 3; r++) { uv[(i * 3 + r) * 2] = r * 0.5 * su; uv[(i * 3 + r) * 2 + 1] = i * this.l * 0.5 * sv; }
  for (i = 0; i < DRAWN - 1; i++) for (r = 0; r < 2; r++) { s = i * 3 + r; idx[k++] = s; idx[k++] = s + 1; idx[k++] = s + 3; idx[k++] = s + 1; idx[k++] = s + 4; idx[k++] = s + 3; }
  this.strip = { n: DRAWN * 3, pos: new Float32Array(DRAWN * 9), nrm: new Float32Array(DRAWN * 9), uv: uv, idx: idx, mat: null };
}

/** What holds the cloth together, in the order in which it is put right: pairs of points in link; length (negative: at least that far apart) and how much of the way either point goes in rule. */
Tail.prototype._links = function () {
  var I = [], R = [], L = this.l, w = this.w, i, o, k, e, r;
  function add(a, b, l, wa, wb) { I.push(a, b); R.push(l, wa, wb); }
  for (i = 1; i < ROWS; i++) {
    o = i * 6; k = i > 1 ? 0.35 : 0; e = (w[i] + w[i - 1]) / 2; e = Math.sqrt(L * L + e * e);
    add(o, o - 6, L, 1 - k, k); add(o + 3, o - 3, L, 1 - k, k); add(o, o + 3, w[i], 0.5, 0.5);
    add(o, o - 3, e, 0.2, k * 0.5); add(o + 3, o - 6, e, 0.2, k * 0.5);
    if (i > 1) for (r = 0; r < 6; r += 3) add(o + r, o - 12 + r, -L * 1.8, 0.12, i > 2 ? 0.08 : 0);                  // no sharp creases
  }
  this.link = new Int32Array(I); this.rule = new Float64Array(R);
};

/** Anchor from the joint matrix: left and right pin, then the direction the cloth starts in (down the back). */
Tail.prototype._anchor = function (m, swap) {
  var t = this.A0, a, k, o = this.j * 12, p = this.p, w = this.w[0] / 2;
  if (swap) { this.A0 = this.A; this.A = t; }
  a = this.A;
  for (k = 0; k < 3; k++) {
    var r0 = m[o + k * 4], r1 = m[o + k * 4 + 1], r2 = m[o + k * 4 + 2], c = r0 * p[0] + r1 * p[1] + r2 * p[2] + m[o + k * 4 + 3];
    a[k] = c - r0 * w; a[3 + k] = c + r0 * w; a[6 + k] = -0.62 * r1 + 0.78 * r2; a[9 + k] = r2;
  }
};

/** Hang the tail up at its anchor: no swing yet. */
Tail.prototype._hang = function () {
  var X = this.X, A = this.A, i, k, s, dx, dy, dz, l;
  for (i = 0; i < ROWS; i++) {
    s = Math.min(1, i / 3); dx = A[6] * (1 - s * 0.85); dy = A[7] * (1 - s) - s; dz = A[8] * (1 - s * 0.85); l = this.l / Math.sqrt(dx * dx + dy * dy + dz * dz);
    for (k = 0; k < 6; k++) X[i * 6 + k] = i ? X[i * 6 - 6 + k] + (k % 3 === 0 ? dx : (k % 3 === 1 ? dy : dz)) * l : A[k];
    if (i) for (k = 0; k < 3; k++) { s = (X[i * 6 + 3 + k] + X[i * 6 + k]) / 2; dx = (A[3 + k] - A[k]) / this.w[0] * this.w[i] / 2; X[i * 6 + k] = s - dx; X[i * 6 + 3 + k] = s + dx; }
  }
  this.A0.set(A);
  for (i = 0; i < this.V.length; i++) this.V[i] = 0;
};

/** The body was put somewhere else: the tail comes along as it is, turned with the body. */
Tail.prototype._jump = function (turn) {
  var X = this.X, V = this.V, A = this.A, B = this.A0, c = Math.cos(turn), s = Math.sin(turn), i, x, z;
  for (i = 0; i < X.length; i += 3) {
    x = X[i] - (B[0] + B[3]) / 2; z = X[i + 2] - (B[2] + B[5]) / 2;
    X[i] = (A[0] + A[3]) / 2 + x * c + z * s; X[i + 1] += (A[1] + A[4] - B[1] - B[4]) / 2; X[i + 2] = (A[2] + A[5]) / 2 + z * c - x * s;
    x = V[i]; V[i] = x * c + V[i + 2] * s; V[i + 2] = V[i + 2] * c - x * s;
  }
  this.A0.set(A);
};

Tail.prototype._step = function (h, f, body) {
  var X = this.X, V = this.V, O = this.O, A = this.A, A0 = this.A0, H = this.hit, L = this.l, I = this.link, R = this.rule, BB = body.ball, i, k, o, a, b, s, r, n, it, d, e, ux, uy, uz, U, un, q, nx, ny, nz, dx, dy, dz, sum = 0;
  var bx = (body.c[0] + body.c[3]) / 2, bz = (body.c[2] + body.c[5]) / 2;         // axis of the trunk
  for (k = 0; k < 6; k++) X[k] = A0[k] + (A[k] - A0[k]) * f;
  dx = A0[6] + (A[6] - A0[6]) * f; dy = A0[7] + (A[7] - A0[7]) * f; dz = A0[8] + (A[8] - A0[8]) * f;
  var bkx = A0[9] + (A[9] - A0[9]) * f, bky = A0[10] + (A[10] - A0[10]) * f, bkz = A0[11] + (A[11] - A0[11]) * f;
  /* air and weight */
  for (i = 1; i < ROWS; i++) {
    o = i * 6; a = o - 6; b = i < SEG ? o + 6 : o;
    var ax = X[b] + X[b + 3] - X[a] - X[a + 3], ay = X[b + 1] + X[b + 4] - X[a + 1] - X[a + 4], az = X[b + 2] + X[b + 5] - X[a + 2] - X[a + 5], cx = X[o + 3] - X[o], cy = X[o + 4] - X[o + 1], cz = X[o + 5] - X[o + 2];
    nx = ay * cz - az * cy; ny = az * cx - ax * cz; nz = ax * cy - ay * cx; d = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= d; ny *= d; nz *= d;
    s = i / SEG;
    // in the lee of the body the air stands almost still
    ux = X[o] - bx; uz = X[o + 2] - bz; d = Math.sqrt(ux * ux + uz * uz); q = 1;
    if (d < 0.6) { e = (ux * (W[0] - V[o]) + uz * (W[2] - V[o + 2])); if (e > 0) q = 0.5 + 0.5 * Math.max(0, d - 0.15) / 0.45; }
    for (r = 0; r < 2; r++, o += 3) {
      ux = W[0] * q - V[o]; uy = W[1] - V[o + 1]; uz = W[2] * q - V[o + 2]; U = Math.sqrt(ux * ux + uy * uy + uz * uz); un = ux * nx + uy * ny + uz * nz; sum += U;
      e = KP * Math.abs(un) * h; e = un * e / (1 + e) + FLUTTER * Math.min(U * U, 90) * h * s * Math.sin(this.ph - s * SEG * L * 2 * PI / WAVE + r * 0.9);
      d = KF * U * h; d = d / (1 + d);
      V[o] += nx * e + (ux - nx * un) * d; V[o + 1] += ny * e + (uy - ny * un) * d - G * h; V[o + 2] += nz * e + (uz - nz * un) * d;
      O[o] = X[o]; O[o + 1] = X[o + 1]; O[o + 2] = X[o + 2];
      X[o] += V[o] * h; X[o + 1] += V[o + 1] * h; X[o + 2] += V[o + 2] * h;
      H[i * 2 + r] = 0;
    }
  }
  this.ph += sum / (SEG * 2) * h * 0.7 * 2 * PI / WAVE;
  if (this.ph > 1e4) this.ph -= Math.floor(this.ph / (2 * PI)) * 2 * PI;
  /* the first span follows the folds it comes out of */
  for (r = 0; r < 6; r += 3) { X[6 + r] += (X[r] + dx * L - X[6 + r]) * 0.12; X[7 + r] += (X[r + 1] + dy * L - X[7 + r]) * 0.12; X[8 + r] += (X[r + 2] + dz * L - X[8 + r]) * 0.12; }
  /* length, width, shape */
  for (it = 0; it < 3; it++) for (i = 0, k = 0, n = I.length; i < n; i += 2, k += 3) {
    a = I[i]; b = I[i + 1]; e = R[k]; ux = X[a] - X[b]; uy = X[a + 1] - X[b + 1]; uz = X[a + 2] - X[b + 2]; d = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-6;
    if (e < 0) { if (d >= -e) continue; e = -e; }
    d = (e - d) / d; e = d * R[k + 1]; d *= R[k + 2];
    X[a] += ux * e; X[a + 1] += uy * e; X[a + 2] += uz * e; X[b] -= ux * d; X[b + 1] -= uy * d; X[b + 2] -= uz * d;
  }
  /* body and ground */
  body.balls();
  for (i = 1; i < ROWS; i++) {
    for (r = 0; r < 2; r++) { o = i * 6 + r * 3; short(X, o, r * 3, this.far, i); short(X, o, o - 6, this.far, 0); }          // the cloth cannot be longer than it is: distance from the neck and from the row above
    ux = (X[o - 3] + X[o]) / 2; uy = (X[o - 2] + X[o + 1]) / 2; uz = (X[o - 1] + X[o + 2]) / 2;
    if (i < FORE.length) {                                         // wound round the neck, it leaves it at the back: a neck that moves fast must take the first rows along and not slip through them
      d = FORE[i] + (ux - (X[0] + X[3]) / 2) * bkx + (uy - (X[1] + X[4]) / 2) * bky + (uz - (X[2] + X[5]) / 2) * bkz;
      if (d < 0) { dx = bkx * d; dy = bky * d; dz = bkz * d; ux -= dx; uy -= dy; uz -= dz; X[o - 3] -= dx; X[o - 2] -= dy; X[o - 1] -= dz; X[o] -= dx; X[o + 1] -= dy; X[o + 2] -= dz; }
    }
    for (k = 0, n = 0, b = 0; k < NC; k++, b += 4) { dx = ux - BB[b]; dy = uy - BB[b + 1]; dz = uz - BB[b + 2]; if (dx * dx + dy * dy + dz * dz < BB[b + 3]) NEAR[n++] = k; }
    for (r = 0; r < 2; r++) for (k = 0, o = i * 6 + r * 3; k < n; k++) if (out(X, o, body, this, NEAR[k])) H[i * 2 + r] = 1;
    this._middle(o - 3, body, n);                                  // a broad tail would let the back through between its edges
    for (r = 0; r < 2; r++) if (X[o - 2 + r * 3] < this.low[i]) { X[o - 2 + r * 3] = this.low[i]; H[i * 2 + r] = 2; }
  }
  d = 1 / h;
  for (i = 1; i < ROWS; i++) for (r = 0; r < 2; r++) {
    o = i * 6 + r * 3; q = H[i * 2 + r]; q = q === 0 ? d : (q === 1 ? d * 0.96 : d * 0.75);                     // rubbing on the body, dragging over the ground
    for (k = 0; k < 3; k++) V[o + k] = clamp((X[o + k] - O[o + k]) * q, -18, 18);
  }
};

/* Lengths and radii are handed over as places in a list: a number with a fraction as an argument would be garbage on slow engines. */

/** Point p at most F[i] away from point q. */
function short(X, p, q, F, i) {
  var l = F[i], x = X[p] - X[q], y = X[p + 1] - X[q + 1], z = X[p + 2] - X[q + 2], d = x * x + y * y + z * z;
  if (d > l * l) { d = l / Math.sqrt(d); X[p] = X[q] + x * d; X[p + 1] = X[q + 1] + y * d; X[p + 2] = X[q + 2] + z * d; }
}

/** The middle of a row stays out of the body as well (n shapes that are near): both edges move with it. */
Tail.prototype._middle = function (o, body, n) {
  var X = this.X, k, j, hit = false;
  for (j = 0; j < 3; j++) MID[j] = MID[3 + j] = (X[o + j] + X[o + 3 + j]) / 2;
  for (k = 0; k < n; k++) if (out(MID, 0, body, this, NEAR[k])) hit = true;
  if (hit) for (j = 0; j < 3; j++) { X[o + j] += MID[j] - MID[3 + j]; X[o + 3 + j] += MID[j] - MID[3 + j]; }
};

/** Push point p of tail T out of shape k of the body. */
function out(X, p, body, T, k) {
  var C = body.c, r = T.rad[k], c = k * 6, x = X[p] - C[c], y = X[p + 1] - C[c + 1], z = X[p + 2] - C[c + 2], dx = C[c + 3] - C[c], dy = C[c + 4] - C[c + 1], dz = C[c + 5] - C[c + 2], w = body.half[k], t, d;
  if (w > 0) { c = NC * 6 + (k === FLAT ? 0 : 3); d = clamp(x * C[c] + y * C[c + 1] + z * C[c + 2], -w, w); x -= C[c] * d; y -= C[c + 1] * d; z -= C[c + 2] * d; }
  t = clamp((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz + 1e-9), 0, 1);
  r += (T.rad2[k] - r) * t; x -= dx * t; y -= dy * t; z -= dz * t; d = x * x + y * y + z * z;
  if (d >= r * r || d < 1e-10) return false;
  d = r / Math.sqrt(d) - 1; X[p] += x * d; X[p + 1] += y * d; X[p + 2] += z * d;
  return true;
}

/** Surface to draw: rows in between on smooth curves, a groove down the middle where the cloth is gathered, normals from the finished surface. */
Tail.prototype._mesh = function () {
  var X = this.X, P = this.strip.pos, N = this.strip.nrm, i, k, r, o, a, b, c, d, s, g, ax, ay, az, bx, by, bz, cx, cy, cz, l;
  for (i = 0; i < DRAWN; i++) {
    r = i >> 1; o = i * 9; b = r * 6;
    if (i & 1) {
      a = r > 0 ? b - 6 : b; c = b + 6; d = r < SEG - 1 ? b + 12 : c;
      for (k = 0; k < 3; k++) { P[o + k] = (9 * (X[b + k] + X[c + k]) - X[a + k] - X[d + k]) / 16; P[o + 6 + k] = (9 * (X[b + 3 + k] + X[c + 3 + k]) - X[a + 3 + k] - X[d + 3 + k]) / 16; }
    } else for (k = 0; k < 3; k++) { P[o + k] = X[b + k]; P[o + 6 + k] = X[b + 3 + k]; }
  }
  for (i = DRAWN - 1; i >= DRAWN - CUT; i--) {
    s = i - SLANT * (i - DRAWN + CUT + 1) / CUT; r = Math.floor(s); s -= r; o = i * 9 + this.side * 6; a = r * 9 + this.side * 6;
    for (k = 0; k < 3; k++) P[o + k] = P[a + k] * (1 - s) + P[a + 9 + k] * s;
  }
  for (i = 0; i < DRAWN; i++) {
    r = i >> 1; o = i * 9; s = i / (DRAWN - 1);
    a = Math.max(0, r - 1) * 6; c = Math.min(SEG, r + 1 + (i & 1)) * 6;
    ax = X[c] + X[c + 3] - X[a] - X[a + 3]; ay = X[c + 1] + X[c + 4] - X[a + 1] - X[a + 4]; az = X[c + 2] + X[c + 5] - X[a + 2] - X[a + 5];
    bx = P[o + 6] - P[o]; by = P[o + 7] - P[o + 1]; bz = P[o + 8] - P[o + 2];
    g = (0.30 * (1 - s) * (1 - s) + 0.05 * Math.sin(s * 11 + this.seed)) * this.w[r];
    cx = ay * bz - az * by; cy = az * bx - ax * bz; cz = ax * by - ay * bx; l = g / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1);
    P[o + 3] = (P[o] + P[o + 6]) / 2 + cx * l; P[o + 4] = (P[o + 1] + P[o + 7]) / 2 + cy * l; P[o + 5] = (P[o + 2] + P[o + 8]) / 2 + cz * l;
  }
  for (i = 0; i < DRAWN; i++) for (r = 0; r < 3; r++) {
    o = (i * 3 + r) * 3; a = i > 0 ? o - 9 : o; c = i < DRAWN - 1 ? o + 9 : o; b = r > 0 ? o - 3 : o; d = r < 2 ? o + 3 : o;
    ax = P[c] - P[a]; ay = P[c + 1] - P[a + 1]; az = P[c + 2] - P[a + 2]; bx = P[d] - P[b]; by = P[d + 1] - P[b + 1]; bz = P[d + 2] - P[b + 2];
    cx = ay * bz - az * by; cy = az * bx - ax * bz; cz = ax * by - ay * bx; l = 1 / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1);
    N[o] = cx * l; N[o + 1] = cy * l; N[o + 2] = cz * l;
  }
};

/* ------------------------------------------------------------- one courier */

function Cloth(skel, tails, back) {
  this.body = new Body(skel, back); this.robe = new Robe(skel);
  this.tails = [];
  for (var i = 0; tails && i < tails.length; i++) this.tails.push(new Tail(tails[i], i + 1, this.body));
  this.fresh = true;                                               // nothing hangs yet
}

Cloth.prototype.sleep = function () { this.fresh = true; };

Cloth.prototype.update = function (dt, m, y, floor, coarse, v) {
  if (!(dt > 0)) dt = 1e-3;
  if (dt > 0.1) dt = 0.1;
  var n = clamp(Math.ceil(dt / STEP * (coarse ? 0.5 : 1) - 0.25), 1, coarse ? 4 : 8), h = dt / n, b = this.body, R = this.robe, i, k, t, first = this.fresh, jump = b.follow(m, first), go = first && v && (v.vx || v.vz), old, g;
  breeze(b.at[0], b.at[1] + 0.2, b.at[2]);
  R._carry(m, jump); R.inv = 1 / dt; R.up[0] = m[1]; R.up[1] = m[5]; R.up[2] = m[9];
  for (i = 0; i < this.tails.length; i++) {
    t = this.tails[i]; t._anchor(m, true);
    if (first) t._hang(); else if (jump) t._jump(b.turn);
  }
  if (first) { n = go ? 40 : 24; h = go ? STEP * 2 : STEP; }       // let it settle before anybody sees it,
  if (go) { W[0] -= v.vx; W[2] -= v.vz; }                          // on a runner in the air that flows past him
  for (k = 1; k <= n; k++) { b.blend(first ? 1 : k / n); R._step(h, first ? 1 : k / n, b, y + 0.02); }
  R._write(m);
  // the tails lie on the robe: its back is where the simulation has just put it
  old = b.now; g = (SK + 5) * 12;
  for (i = SEAT * 6 + 3; i < SEAT * 6 + 12; i += 3) for (k = 0; k < 3; k++) old[i + k] = m[g + k * 4] * b.p[i] + m[g + k * 4 + 1] * b.p[i + 1] + m[g + k * 4 + 2] * b.p[i + 2] + m[g + k * 4 + 3];
  if (jump) b.old.set(b.now);
  for (i = 0; i < this.tails.length; i++) {
    t = this.tails[i];
    // height of the ground under the cloth, only where it hangs low
    for (k = 0, g = y; k < ROWS; k++) {
      if (floor && k % 4 === 3) { g = y; if (t.X[k * 6 + 1] < y + 0.7) { g = floor(t.X[k * 6], t.X[k * 6 + 2], y); if (!(g > y - 3)) g = y - 3; } }
      t.low[k] = g + 0.012;
    }
    for (k = 1; k <= n; k++) { b.blend(first ? 1 : k / n); t._step(h, first ? 1 : k / n, b); }
    if (go) gain(t.V, v);
    t._mesh();
  }
  if (go) gain(R.V, v);
  this.fresh = false;
};
function gain(V, v) { for (var i = 0; i < V.length; i += 3) { V[i] += v.vx; V[i + 2] += v.vz; } }

Cloth.wind = function (x, z, t) { AIR.x = x; AIR.z = z; AIR.t = t; };
Cloth.puff = function (x, y, z, v) { var p = PUFF[pn++ % PUFF.length]; p.x = x; p.y = y; p.z = z; p.v = v; p.t = AIR.t; };
Cloth.air = AIR; Cloth.breeze = function (x, y, z, o) { breeze(x, y, z); o[0] = W[0]; o[1] = W[1]; o[2] = W[2]; return o; };
module.exports = Cloth;
