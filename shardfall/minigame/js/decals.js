'use strict';
/**
 * Marks that stay: chips, holes, scratches, scorches, splashes and boot prints on surfaces, and darts that stand in them.
 *
 *   D = new Decals(sprites);  D.attach(world, props)
 *   s = D.mark(pic, x, y, z, nx, ny, nz, ux, uy, uz, sx, sy, a, o)    picture of fx_atlas.marks on the surface with normal n; its right side
 *         follows u as well as the surface allows (0, 0, 0 = any way round); sx, sy = half its size in metres; a = strength 0..1
 *         o (optional, read at once): { r, g, b: linear colour of what the mark lays bare, stain: 0..1 that colour covers all of it (dye),
 *         was: linear colour of the untouched surface where that is known and not much darker,
 *         life: s before it fades, fade: s, print: 1, mirror: 1, item: hanging prop it moves with, lift: how far what one sees there stands
 *         above the solid or in front of it (< 0: below its top, behind its face), gx, gy, gz: how much more per metre to the east, up and to the south,
 *         smooth: what one sees there has no bumps }
 *   D.stick(names, len, x, y, z, ux, uy, uz, depth, item)   a dart model stands in the surface, `depth` of its length deep, and quivers
 *   D.update(dt);  D.drawSolids(r) before r.render (darts);  D.draw(r) in the particles callback before the sprites (1 or 2 draw calls)
 *
 * The pictures hold factors 0..2 of the old surface. Where they are below 1 (holes, soot, wetness, prints) a mark darkens what is
 * already there and so keeps its light map and shadows. Where they are above 1 something fresh shows. On stone, plaster, snow or sand,
 * whose old colour is known (o.was), that too is only a factor, at most 2: a chip can never shine in a dark corner. Split wood under
 * black lacquer and bright metal under patina are many times brighter than what they lie in. They have colours of their own, lit once
 * when the mark is made: one for the sun and one for the shade. Which of them shows says the renderer's shadow map of the court, or, on
 * weak phones, the coarse baked sunlight. The normal map bends the light: for every mark the share of the sun is known, the shader
 * compares the bent normal with the flat one.
 * The visible walls differ by a few centimetres from the solids, so marks are pulled towards the eye in depth, not in place.
 */
var ATLAS = require('./fx_atlas');
var M = require('./math');
var Sprites = require('./sprites');
var GL = Sprites.glsl, m4 = M.m4;
var Assets = null;                                         // required late: assets.js does not know this module, but tests may leave it out

var HITS = 96, PRINTS = 64, SLOTS = HITS + PRINTS, VERTS = 12, STRIDE = 28, BYTES = VERTS * STRIDE;
/** Marks are drawn as if they lay this much nearer to the eye, or the bumps of what one sees would cut them; on smooth boards only NEAR, or they would hide the needle of a dart that stands there. */
var DARTS = 24, PULL = '0.055', NEAR = '0.02';
var NONE = {};
/** Solids that move under their marks: the wheel turns. */
var LOOSE = { wheel: 1 };

var VS = [
  'attribute vec3 aP;', 'attribute vec2 aU;', 'attribute vec4 aV;', 'attribute vec4 aT;', 'attribute vec4 aS;', 'uniform vec4 uM;', GL.FRAME,      // uM.x: 1 = draw the marks that are factors, 0 = the others; yz: see _curve
  'varying vec2 vU;\nvarying vec2 vG;\nvarying vec4 vV;\nvarying vec4 vT;\nvarying vec4 vS;',
  '#ifdef STILL', 'uniform mat4 uSV;', 'varying vec3 vD;', '#endif',
  'void main() {',
  '  gl_Position = uVP * vec4(aP, 1.0);',
  '  vec3 e = EYE - aP;',
  '  float l = length(e), s = aS.a * 255.0, f = step(127.5, s);',              // the topmost bit: smooth
  '  vec4 q = uVP * vec4(aP + e * min(mix(' + PULL + ', ' + NEAR + ', f) / max(l, 0.01), 0.4), 1.0);',
  '  gl_Position.z = q.z / q.w * gl_Position.w;',
  '  vU = aU; vG = uM.yz; vV = vec4(aV.xyz * 3.0, aV.w); vT = vec4(aT.rgb, aT.a * (1.0 - fogTo(aP).a) * clamp(1.6 - l * 0.045, 0.0, 1.0)); vS = vec4(aS.rgb, (s - f * 128.0) / 127.0);',
  '#ifdef STILL', '  vD = (uSV * vec4(aP + SUN * 0.12, 1.0)).xyz;', '#endif',      // a hand's breadth towards the sun: the visible wall may stand a little before the solid
  '  if (abs(step(aV.w, -0.04) - uM.x) > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
  '}'
];
var FS = [
  'uniform sampler2D tA;', 'uniform sampler2D tN;', 'varying vec2 vU;\nvarying vec2 vG;\nvarying vec4 vV;\nvarying vec4 vT;\nvarying vec4 vS;',
  '#ifdef STILL',
  'uniform sampler2D tDep;', 'uniform vec4 uX;', 'varying vec3 vD;',                                                      // size of the shadow map, 1 / size, -, bias
  'float far(vec2 q, float z) { return step(z, dot(texture2D(tDep, q), vec4(1.0, 0.00392156863, 1.53787005e-5, 6.03086294e-8))); }',
  'float sunny() {',
  '  if (max(abs(vD.x - 0.5), abs(vD.y - 0.5)) > 0.495) return vS.a;',
  '  float t = uX.y, z = vD.z - uX.w;', '  vec2 c = vD.xy * uX.x - 0.5, f = fract(c), q = (floor(c) + 0.5) * t;',
  '  return mix(mix(far(q, z), far(q + vec2(t, 0.0), z), f.x), mix(far(q + vec2(0.0, t), z), far(q + vec2(t, t), z), f.x), f.y);',
  '}',
  '#else', '#define sunny() vS.a', '#endif',
  'void main() {',
  '  vec3 b = texture2D(tN, vU, -0.5).rgb, m = texture2D(tA, vU, -0.5).rgb * 2.0;',
  '  float sv = sunny(), st = vV.w < -0.04 ? (-vV.w - 0.1) / 0.9 : vV.w;',
  '  vec3 L = mix(vec3(0.0, 0.0, 0.45), vV.xyz, sv), fresh = mix(vS.rgb, vT.rgb, sv);',
  '  vec2 n = (b.rb * 2.0 - 1.0) * 0.68;',
  '  float q = sqrt(clamp(dot(vec3(n, sqrt(max(1.0 - dot(n, n), 0.0))), L) + 1.0 - L.z, 0.05, 2.6));',      // brighter or darker than the flat surface
  '  float hi = max(m.r, max(m.g, m.b)), al = clamp((b.g - 0.03) * 1.04, 0.0, 1.0) * vT.a;',
  '  float k = max(clamp((hi - 1.06) * 3.5 + max(hi - min(m.r, min(m.g, m.b)) - 0.1, 0.0) * 3.0, 0.0, 1.0), st);',      // how much of the fresh material shows
  '  vec3 own = fresh * pow(mix(m * 0.667, vec3(1.0), st) * q, vec3(mix(vG.y, vG.x, sv)));',
  '  float old = dot(min(m, 1.0), vec3(0.3, 0.6, 0.1)) * min(q, 1.0), up = max(q - 1.0, 0.0);',
  '  if (vV.w < -0.04) {',                                                      // the picture times (rgb + alpha)
  '    vec3 f = mix(vec3(1.0), own * (3.0 * k) + (old + up) * (1.0 - k), al);',
  '    float s = min(min(f.r, min(f.g, f.b)), 1.0);',
  '    gl_FragColor = vec4(f - s, s);',
  '  } else gl_FragColor = vec4((own * k + fresh * (up * (1.0 - k))) * al, 1.0 - al * (1.0 - (1.0 - k) * old));',      // rgb + the picture times alpha
  '}'
];

var ATTRIBS = ['aP', 'aU', 'aV', 'aT', 'aS'];

function Decals(sprites) {
  var i, b;
  this.S = sprites; this.world = null; this.props = null;
  this.buf = new ArrayBuffer(SLOTS * BYTES);
  this.f = new Float32Array(this.buf); this.h = new Uint16Array(this.buf); this.i8 = new Int8Array(this.buf); this.u8 = new Uint8Array(this.buf);
  this.view = [];
  for (i = 0; i < SLOTS; i++) this.view.push(new Uint8Array(this.buf, i * BYTES, BYTES));
  this.t = new Float32Array(SLOTS); this.life = new Float32Array(SLOTS); this.fade = new Float32Array(SLOTS); this.a = new Float32Array(SLOTS);
  this.shown = new Int16Array(SLOTS);                      // opacity that is in the buffer, -1 = slot empty
  this.dirty = new Uint8Array(SLOTS);
  this.mul = new Uint8Array(SLOTS); this.any = [0, 0];     // 1 = a factor of what is there, not a colour of its own; is there one of either sort?
  this.item = []; this.loc = [];                           // marks on swinging things: the thing, corners relative to it
  for (i = 0; i < SLOTS; i++) { this.item.push(null); this.loc.push(null); }
  this.cur = [0, HITS]; this.top = 0; this.look = 0; this.all = true;
  // corners while a mark is cut to its surface: x, y on the plane, u, v
  this.pa = new Float32Array(64); this.pb = new Float32Array(64);
  this.pr = new Float32Array(18); this.c = [0.5, 0.5, 0.5]; this.d = [0.5, 0.5, 0.5, 1]; this.c0 = [0.5, 0.5, 0.5]; this.d0 = [0.5, 0.5, 0.5]; this.n = [0, 1, 0]; this.tx = [1, 0, 0]; this.ty = [0, 0, 1];
  this.g = [0.5, 1]; this.gs = null;                       // see _curve; the scene it belongs to
  this.darts = []; this.spare = []; this.maxDarts = 16;
  this.free = [];
  this.r = null; this.vbo = null; this.progs = [];
  this._m = m4.create(); this._q = m4.create();
  for (i = 0; i < DARTS; i++) this.spare.push({ names: null, loc: null, item: null, t: 0, amp: 0, fall: 0, vy: 0, x: 0, y: 0, z: 0, off: 0, seen: 0 });
  this.o = { shadow: 1 }; this.o2 = { shadow: 0 };
  for (b in ATLAS.marks) if (ATLAS.marks[b][3] > 4) throw new Error('mark too large');
}

Decals.prototype.attach = function (world, props) { this.world = world || null; this.props = props || null; };

Decals.prototype.clear = function () {
  var i;
  for (i = 0; i < SLOTS; i++) { this.shown[i] = -1; this.item[i] = null; this.dirty[i] = 0; }
  for (i = 0; i < this.f.length; i++) this.f[i] = 0;
  while (this.darts.length) this.spare.push(this._bare(this.darts.pop()));
  this.cur[0] = 0; this.cur[1] = HITS; this.top = 0; this.all = true; this.gs = null;
};
Decals.prototype._bare = function (d) { d.item = null; d.loc = null; return d; };

/* ------------------------------------------------------------ making marks */

/** Cut the polygon in pa (n corners: x, y, u, v) at coordinate k (0 = x, 1 = y) = lim; keeps the side below for s = 1, above for s = -1. */
Decals.prototype._cut = function (n, k, lim, s) {
  var A = this.pa, B = this.pb, m = 0, i, j, a, b, t, c;
  for (i = 0; i < n; i++) {
    j = (i + 1) % n;
    a = (lim - A[i * 4 + k]) * s; b = (lim - A[j * 4 + k]) * s;
    if (a >= 0) { for (c = 0; c < 4; c++) B[m * 4 + c] = A[i * 4 + c]; m++; }
    if ((a >= 0) !== (b >= 0)) { t = a / (a - b); for (c = 0; c < 4; c++) B[m * 4 + c] = A[i * 4 + c] + (A[j * 4 + c] - A[i * 4 + c]) * t; m++; }
  }
  this.pa = B; this.pb = A;
  return m;
};

/** Does the surface go on beyond an edge of its solid? (Floors and walls are made of several boxes.) */
Decals.prototype._goesOn = function (x, y, z, n) {
  var t = this.world.raycast(x + n[0] * 0.06, y + n[1] * 0.06, z + n[2] * 0.06, -n[0], -n[1], -n[2], 0.09);
  return t > 0.03;
};

Decals.prototype.mark = function (pic, x, y, z, nx, ny, nz, ux, uy, uz, sx, sy, a, o) {
  var c = ATLAS.marks[pic], w = this.world, print, slot, n = this.n, X = this.tx, Y = this.ty, i, j, k, q, d, solid = -1, count = 4, P, cyl = 0, item, lift, tilt;
  if (!c || !(a > 0) || !(x - x + y - y + z - z === 0)) return -1;
  o = o || NONE; print = o.print ? 1 : 0; item = o.item || null; lift = o.lift || 0; tilt = lift || o.gx || o.gy || o.gz;
  n[0] = nx; n[1] = ny; n[2] = nz;
  if (w && !item && w.raycast) {                           // which solid is it on, and where exactly is its surface
    d = 0.12 + Math.max(0, -lift); q = w.raycast(x + nx * d, y + ny * d, z + nz * d, -nx, -ny, -nz, 0.3 + Math.abs(lift));
    if (q >= 0) {
      q = d - q; x += nx * q; y += ny * q; z += nz * q;
      solid = w.hitI; if (w.role && LOOSE[w.role[solid]]) return -1;
      n[0] = w.hitN[0]; n[1] = w.hitN[1]; n[2] = w.hitN[2];
      cyl = w.r && w.r[solid] > 0 ? w.r[solid] : 0;
    } else return -1;                                      // it was only air or cloth
  }
  // directions of the picture on the surface
  d = ux * n[0] + uy * n[1] + uz * n[2]; X[0] = ux - n[0] * d; X[1] = uy - n[1] * d; X[2] = uz - n[2] * d;
  d = Math.sqrt(X[0] * X[0] + X[1] * X[1] + X[2] * X[2]);
  if (d < 0.05) {
    q = Math.random() * M.TAU;
    if (Math.abs(n[1]) > 0.7) { X[0] = Math.cos(q); X[1] = 0; X[2] = Math.sin(q); } else { X[0] = -n[2] * Math.cos(q); X[1] = Math.sin(q); X[2] = n[0] * Math.cos(q); }
    d = X[0] * n[0] + X[1] * n[1] + X[2] * n[2]; X[0] -= n[0] * d; X[1] -= n[1] * d; X[2] -= n[2] * d;
    d = Math.sqrt(X[0] * X[0] + X[1] * X[1] + X[2] * X[2]);
  }
  X[0] /= d; X[1] /= d; X[2] /= d;
  Y[0] = n[1] * X[2] - n[2] * X[1]; Y[1] = n[2] * X[0] - n[0] * X[2]; Y[2] = n[0] * X[1] - n[1] * X[0];
  if (cyl && Math.abs(n[1]) > 0.7) {                       // top of a column or vat: stay on it
    d = Math.sqrt((x - w.cx[solid]) * (x - w.cx[solid]) + (z - w.cz[solid]) * (z - w.cz[solid]));
    q = (cyl - d) * 1.1; sx = Math.min(sx, Math.max(q, 0.02)); sy = Math.min(sy, Math.max(q, 0.02));
  }
  // four corners on the plane; u, v in cells (a hair inside, so that neighbours do not show)
  P = this.pa;
  for (i = 0; i < 4; i++) {
    q = i === 1 || i === 2 ? 1 : -1; d = i > 1 ? 1 : -1;
    P[i * 4] = q; P[i * 4 + 1] = d;
    P[i * 4 + 2] = c[0] + 0.03 + (c[2] - 0.06) * ((o.mirror ? -q : q) * 0.5 + 0.5); P[i * 4 + 3] = c[1] + 0.03 + (c[3] - 0.06) * (0.5 - d * 0.5);
  }
  if (solid >= 0 && !(cyl && Math.abs(n[1]) > 0.7)) {      // cut at the edges of a box (or at the ends of a column)
    // work along the box: rotate the corners into its two axes, cut, keep those coordinates
    k = Math.abs(n[1]) > 0.7 ? 1 : (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2);
    for (i = 0; i < 4; i++) {
      q = P[i * 4] * sx; d = P[i * 4 + 1] * sy;
      if (cyl) { P[i * 4] = q * (X[0] * -n[2] + X[2] * n[0]) + d * (Y[0] * -n[2] + Y[2] * n[0]); P[i * 4 + 1] = y + q * X[1] + d * Y[1]; }
      else {
        P[i * 4] = (k === 0 ? z + q * X[2] + d * Y[2] : x + q * X[0] + d * Y[0]);
        P[i * 4 + 1] = (k === 1 ? z + q * X[2] + d * Y[2] : y + q * X[1] + d * Y[1]);
      }
    }
    for (j = 0; j < 4 && count > 2; j++) {
      if (cyl && j < 2) continue;                          // round the column there is no edge
      var axis = j < 2 ? 0 : 1, up = j & 1, lim = axis === 0 ? (k === 0 ? (up ? w.z1 : w.z0) : (up ? w.x1 : w.x0))[solid] : (k === 1 && !cyl ? (up ? w.z1 : w.z0) : (up ? w.y1 : w.y0))[solid], over = 0;
      for (i = 0; i < count; i++) over = Math.max(over, (this.pa[i * 4 + axis] - lim) * (up ? 1 : -1));
      if (over < 0.004) continue;
      q = lim + (up ? 1 : -1) * Math.min(over * 0.5, 0.05);
      if (!cyl) {
        d = k === 0 ? this._goesOn(x, axis ? q : y, axis ? z : q, n) : (k === 1 ? this._goesOn(axis ? x : q, y, axis ? q : z, n) : this._goesOn(axis ? x : q, axis ? q : y, z, n));
        if (d) continue;
      }
      count = this._cut(count, axis, lim, up ? 1 : -1);
    }
    if (count < 3) return -1;
    P = this.pa;
  } else k = -1;

  // ---- store ----
  slot = this._slot(print);
  var F = this.f, H = this.h, U8 = this.u8, I8 = this.i8, o0 = slot * BYTES, v, b, px, py, pz, C = this.c, S = this.d;
  C[0] = o.r === undefined ? 0.5 : o.r; C[1] = o.g === undefined ? 0.5 : o.g; C[2] = o.b === undefined ? 0.5 : o.b;
  var L = this._light(x + n[0] * lift, y + n[1] * lift, z + n[2] * lift, n, X, Y, o.was);
  for (v = 0; v < VERTS; v++) {
    // fan of up to three quads: 0 1 2 3, 0 3 4 5, 0 5 6 7
    j = v >> 2; i = v & 3; q = i === 0 ? 0 : j * 2 + i; if (q >= count) q = count - 1;
    if (j * 2 + 2 >= count) q = 0;
    d = P[q * 4]; b = P[q * 4 + 1];
    if (k < 0) { px = x + X[0] * d * sx + Y[0] * b * sy; py = y + X[1] * d * sx + Y[1] * b * sy; pz = z + X[2] * d * sx + Y[2] * b * sy; }
    else if (cyl) {
      pz = Math.max(0.03, cyl + lift); i = tilt ? d * (n[0] * o.gz - n[2] * o.gx) + (b - y) * o.gy : 0;
      d = M.clamp(d / pz, -1.25, 1.25); pz += i; i = Math.cos(d); d = Math.sin(d); px = w.cx[solid] + (n[0] * i - n[2] * d) * pz; py = b; pz = w.cz[solid] + (n[2] * i + n[0] * d) * pz;
    } else if (k === 0) { px = x; py = b; pz = d; } else if (k === 1) { px = d; py = y; pz = b; } else { px = d; py = b; pz = z; }
    if (tilt && !(cyl && k >= 0)) { d = lift + (px - x) * o.gx + (py - y) * o.gy + (pz - z) * o.gz; if (lift > 0 && n[1] > 0.7) d = Math.max(d, 0); px += n[0] * d; py += n[1] * d; pz += n[2] * d; }
    i = (o0 + v * STRIDE) >> 2;
    F[i] = px + n[0] * 0.003; F[i + 1] = py + n[1] * 0.003; F[i + 2] = pz + n[2] * 0.003;
    H[i * 2 + 6] = P[q * 4 + 2] / 16 * 65535; H[i * 2 + 7] = P[q * 4 + 3] / 8 * 65535;
    i *= 4;
    for (b = 0; b < 3; b++) { I8[i + 16 + b] = M.clamp(L[b] / 3, -1, 1) * 127; U8[i + 20 + b] = C[b] * 255; U8[i + 24 + b] = S[b] * 255; }
    I8[i + 19] = (o.was ? -0.1 - 0.9 * (o.stain || 0) : o.stain || 0) * 127; U8[i + 27] = Math.round(S[3] * 127) + (o.smooth ? 128 : 0);
  }
  this.mul[slot] = o.was ? 1 : 0;
  this.t[slot] = 0; this.life[slot] = o.life || 90; this.fade[slot] = o.fade || 12; this.a[slot] = Math.min(1, a);
  this._opacity(slot, this.a[slot]);
  this.item[slot] = item;
  if (item) this._localise(slot, item);
  return slot;
};

/** Next slot of the hits or the prints; the ones after it start to fade, so nothing disappears at once. */
Decals.prototype._slot = function (print) {
  var a = print ? HITS : 0, n = print ? PRINTS : HITS, s = this.cur[print], i, q;
  this.cur[print] = a + (s - a + 1) % n;
  for (i = 1; i < 7; i++) {
    q = a + (s - a + i) % n;
    if (this.shown[q] > 0 && this.t[q] < this.life[q]) { this.life[q] = this.t[q]; this.fade[q] = Math.min(this.fade[q], 1.2); }
  }
  this.top = Math.max(this.top, s + 1);
  return s;
};

Decals.prototype._opacity = function (slot, a) {
  var v = Math.round(a * 255), o = slot * BYTES + 23, i;
  for (i = 0; i < VERTS; i++) this.u8[o + i * STRIDE] = v;
  this.shown[slot] = v; this.dirty[slot] = 1;
};

/** What the renderer makes of the light v on something. */
function shown(v) { return Math.pow(M.clamp01(v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14)), 0.4545); }
/**
 * How many times brighter than C0 looks C (into C, a third of it): as much as the tone curve makes of it. Its hue lies half way between that of the material and what the
 * curve makes of that: with the one alone sunlit sandstone chips yellow like gold, for its red cannot get brighter, with the other the dark parts of the chip look green.
 */
function times(C, C0, was, r, g, b) {
  var x = Math.pow(r / Math.max(was[0], 0.004), 0.4545), y = Math.pow(g / Math.max(was[1], 0.004), 0.4545), z = Math.pow(b / Math.max(was[2], 0.004), 0.4545);
  var u = C[0] / Math.max(C0[0], 0.02), v = C[1] / Math.max(C0[1], 0.02), w = C[2] / Math.max(C0[2], 0.02);
  var q = (C[0] * 0.299 + C[1] * 0.587 + C[2] * 0.114) / Math.max(C0[0] * 0.299 + C0[1] * 0.587 + C0[2] * 0.114, 0.02) / 6;
  var s = q / Math.max(x * 0.299 + y * 0.587 + z * 0.114, 1e-3), t = q / Math.max(u * 0.299 + v * 0.587 + w * 0.114, 1e-3);
  C[0] = Math.min(1, x * s + u * t); C[1] = Math.min(1, y * s + v * t); C[2] = Math.min(1, z * s + w * t);
}
/** How much of a difference between two bright materials the tone curve leaves at the light v: 1 = all, 0.3 = in the full sun nearly everything is equally pale. */
function slope(v) { return M.clamp(2.2 * Math.log(shown(v * 1.2) / Math.max(shown(v / 1.2), 1e-4)) / Math.log(1.44), 0.25, 1.2) || 1; }
/** Weak phones: the shaders grade themselves. */
function grade(C, G) {
  var q = C[0] * 0.299 + C[1] * 0.587 + C[2] * 0.114, k;
  for (k = 0; k < 3; k++) C[k] = M.clamp01(((q + (C[k] - q) * G[1] - 0.5) * G[2] + 0.5) * G[4 + k]);
}

/**
 * Light of the sun on the surface as a function of the bent normal, 1 for the flat one: n.x * L0 + n.y * L1 + n.z * L2 + 1 - L2. Turns the colour in
 * this.c into what one sees of it there in the sun, this.d into the same for the shade; d[3] = how likely the sun gets there, 0..1. Where the colour
 * of the untouched surface is known: into a third of how many times brighter it looks than that.
 */
var _L = [0, 0, 1];
Decals.prototype._light = function (x, y, z, n, X, Y, was) {
  var S = this.S, sc = S.scene, e = sc && sc.env, P = this.pr, C = this.c, D = this.d, C0 = this.c0, D0 = this.d0, amb = 0, sun = 0, see = 0, i, k, s, c, lz, f, q, G = S.uG, w = this.world, r = C[0], g = C[1], b = C[2];
  _L[0] = _L[1] = 0; _L[2] = 0.45;
  D[0] = C[0]; D[1] = C[1]; D[2] = C[2]; D[3] = 0;
  if (!e || !e.sunDir || !sc.probe) {
    if (was) for (k = 0; k < 3; k++) C[k] = D[k] = Math.min(1, Math.sqrt(C[k] / Math.max(was[k], 0.004)) / 3);
    return _L;
  }
  sc.probe(P, x + n[0] * 0.15, y + n[1] * 0.15, z + n[2] * 0.15);
  s = e.sunDir; c = e.sunCol; lz = s[0] * n[0] + s[1] * n[1] + s[2] * n[2];
  if (lz <= 0.02) lz = 0;
  // the table of the rays is coarse: next to a screen or a column a ray through the solids decides, for a dull mark in the sun is better than one that shines in the shade
  else if (!(w && w.raycast && w.raycast(x + n[0] * 0.04, y + n[1] * 0.04, z + n[2] * 0.04, s[0], s[1], s[2], 30) >= 0)) see = S.sun(x + n[0] * 0.08, y + n[1] * 0.08, z + n[2] * 0.08);
  for (k = 0; k < 3; k++) {
    q = 0;
    for (i = 0; i < 3; i++) { f = i * 6 + (n[i] > 0 ? 0 : 3); q += n[i] * n[i] * P[f + k]; }
    f = k === 0 ? 0.21 : (k === 1 ? 0.72 : 0.07);
    amb += q * f; sun += lz * c[k] * f;
    if (was) { f = was[k] * (e.exposure || 1); D0[k] = shown(q * f); C0[k] = shown((q + lz * c[k]) * f); }
    f = C[k] * (e.exposure || 1);
    D[k] = shown(q * f); C[k] = shown((q + lz * c[k]) * f);
  }
  if (G[3] > 0.5) { grade(C, G); grade(D, G); if (was) { grade(C0, G); grade(D0, G); } }
  if (was) { times(C, C0, was, r, g, b); times(D, D0, was, r, g, b); }
  D[3] = see;
  if (lz > 0) {
    k = sun / (sun + amb + 0.001);
    _L[0] = M.clamp(k * (s[0] * X[0] + s[1] * X[1] + s[2] * X[2]) / lz, -2.5, 2.5); _L[1] = M.clamp(k * (s[0] * Y[0] + s[1] * Y[1] + s[2] * Y[2]) / lz, -2.5, 2.5);
    _L[2] = (1 - k) * 0.45 + k;
  }
  return _L;
};

/** The slope of the tone curve for freshly broken material in the sun and in the shade of this court. */
Decals.prototype._curve = function (sc) {
  var e = sc && sc.env, P = this.pr, G = this.g, amb = 0, i, k, v;
  this.gs = sc; G[0] = 0.5; G[1] = 1;
  if (!e || !e.sunCol || !sc.probe) return;
  for (i = 0; i < 5; i++) { sc.probe(P, i ? (i & 1 ? 6 : -6) : 0, 1.5, i ? (i & 2 ? 7 : -7) : 0); for (k = 0; k < 18; k++) amb += P[k] / 90 * (k % 3 === 0 ? 0.63 : (k % 3 === 1 ? 2.16 : 0.21)); }
  v = 0.5 * (e.exposure || 1);
  G[0] = slope(v * (amb + 0.55 * (e.sunCol[0] * 0.21 + e.sunCol[1] * 0.72 + e.sunCol[2] * 0.07))); G[1] = slope(v * amb);
};

/* ------------------------------------------------------ things that move */

/** Corners relative to a swinging thing (its matrix is a rotation and a translation). */
Decals.prototype._localise = function (slot, item) {
  var m = item.mat, F = this.f, l = this.loc[slot] || (this.loc[slot] = new Float32Array(VERTS * 3 + 4)), i, o, x, y, z;
  for (i = 0; i < VERTS; i++) {
    o = (slot * BYTES + i * STRIDE) >> 2;
    x = F[o] - m[12]; y = F[o + 1] - m[13]; z = F[o + 2] - m[14];
    l[i * 3] = m[0] * x + m[1] * y + m[2] * z; l[i * 3 + 1] = m[4] * x + m[5] * y + m[6] * z; l[i * 3 + 2] = m[8] * x + m[9] * y + m[10] * z;
  }
  l[36] = m[0]; l[37] = m[5]; l[38] = m[12]; l[39] = m[1] + m[6];
};
Decals.prototype._follow = function (slot) {
  var m = this.item[slot].mat, l = this.loc[slot], F = this.f, i, o, x, y, z;
  if (Math.abs(l[36] - m[0]) + Math.abs(l[37] - m[5]) + Math.abs(l[38] - m[12]) + Math.abs(l[39] - m[1] - m[6]) < 1e-5) return;
  l[36] = m[0]; l[37] = m[5]; l[38] = m[12]; l[39] = m[1] + m[6];
  for (i = 0; i < VERTS; i++) {
    o = (slot * BYTES + i * STRIDE) >> 2; x = l[i * 3]; y = l[i * 3 + 1]; z = l[i * 3 + 2];
    F[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; F[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; F[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  this.dirty[slot] = 1;
};

Decals.prototype.update = function (dt) {
  var i, a, d, n = this.top, k;
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.2);
  for (i = 0; i < n; i++) {
    if (this.shown[i] < 0) continue;
    this.t[i] += dt;
    if (this.item[i]) this._follow(i);
    a = this.t[i] <= this.life[i] ? this.a[i] : this.a[i] * (1 - (this.t[i] - this.life[i]) / this.fade[i]);
    if (a <= 0) { this._opacity(i, 0); this.shown[i] = -1; this.item[i] = null; }
    else if (Math.abs(a * 255 - this.shown[i]) > 5) this._opacity(i, a);
  }
  for (i = this.darts.length - 1; i >= 0; i--) {
    d = this.darts[i]; d.t += dt;
    if (d.fall) {                                          // broken off: drops, turning over
      d.vy -= 9.81 * dt; d.y += d.vy * dt; d.fall += dt;
      if (d.fall > 0.9) { this.darts.splice(i, 1); this.spare.push(this._bare(d)); }
    }
  }
  for (i = 0, k = -this.maxDarts; i < this.darts.length; i++) if (!this.darts[i].fall) k++;                                  // so many too many stand
  for (i = 0; k > 0; i++) if (!this.darts[i].fall) { this.darts[i].fall = 0.001; this.darts[i].vy = 0; k--; }
};

/* ----------------------------------------------------------------- darts */

/** names: models to choose from (the first that is loaded); len = its length in metres if none is; depth = share of the dart that has gone in. */
Decals.prototype.stick = function (names, len, x, y, z, ux, uy, uz, depth, item) {
  var d, A = Assets || (Assets = require('./assets')), mo = null, m, tip, l, i;
  if (this.darts.length > Math.min(DARTS - 1, this.maxDarts + 4)) this.spare.push(this._bare(this.darts.shift()));     // more than can fall down in time
  d = this.spare.pop();
  for (i = 0; !mo && A.model && i < names.length; i++) mo = A.model(names[i]);
  tip = mo && mo.bounds ? -mo.bounds[2] : (len || 0.3) * 0.5;                    // models lie along z with the point at -z
  l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l;
  d.names = names; d.t = 0; d.fall = 0; d.vy = 0; d.amp = 0.07; d.off = tip * (1 - 2 * depth); d.roll = Math.random() * M.TAU;
  d.x = x; d.y = y; d.z = z; d.ux = ux; d.uy = uy; d.uz = uz; d.item = item || null; d.len = len || 0.3;
  if (item) {
    m = item.mat; d.loc = d.loc || new Float32Array(6);
    x -= m[12]; y -= m[13]; z -= m[14];
    d.loc[0] = m[0] * x + m[1] * y + m[2] * z; d.loc[1] = m[4] * x + m[5] * y + m[6] * z; d.loc[2] = m[8] * x + m[9] * y + m[10] * z;
    d.loc[3] = m[0] * ux + m[1] * uy + m[2] * uz; d.loc[4] = m[4] * ux + m[5] * uy + m[6] * uz; d.loc[5] = m[8] * ux + m[9] * uy + m[10] * uz;
  }
  this.darts.push(d);
  return d;
};

/** Hand the darts near the camera to the renderer. */
Decals.prototype.drawSolids = function (r, draw) {
  var L = this.darts, i, d, m = this._m, it, l, x, y, z, ux, uy, uz, E = this.S.eye, F = this.S.fwd, dx, dy, dz, q, yaw, pitch;
  for (i = 0; i < L.length; i++) {
    d = L[i]; x = d.x; y = d.y; z = d.z; ux = d.ux; uy = d.uy; uz = d.uz;
    if (d.item && !d.fall) {
      it = d.item.mat; l = d.loc;
      x = d.x = it[0] * l[0] + it[4] * l[1] + it[8] * l[2] + it[12]; y = d.y = it[1] * l[0] + it[5] * l[1] + it[9] * l[2] + it[13]; z = d.z = it[2] * l[0] + it[6] * l[1] + it[10] * l[2] + it[14];
      ux = d.ux = it[0] * l[3] + it[4] * l[4] + it[8] * l[5]; uy = d.uy = it[1] * l[3] + it[5] * l[4] + it[9] * l[5]; uz = d.uz = it[2] * l[3] + it[6] * l[4] + it[10] * l[5];
    }
    dx = x - E[0]; dy = y - E[1]; dz = z - E[2]; q = dx * dx + dy * dy + dz * dz;
    if (q > 400 || dx * F[0] + dy * F[1] + dz * F[2] < -0.5) continue;
    yaw = M.yawTo(ux, uz); pitch = M.pitchTo(ux, uy, uz);
    // the shaft quivers like a struck reed: about 18 Hz, gone after a third of a second
    if (d.t < 0.5 && !d.fall) { q = d.amp * Math.exp(-d.t * 9) * Math.sin(d.t * 113); yaw += q * 0.4; pitch += q; }
    if (d.fall) pitch -= d.fall * 5;
    m4.fromTranslation(m, x, y, z);
    m4.rotateY(m, m, yaw); m4.rotateX(m, m, pitch);
    m4.translate(m, m, 0, 0, d.off);
    m4.rotateZ(m, m, d.roll);
    q = d.fall > 0.6 ? 1 - (d.fall - 0.6) / 0.3 : 1;
    if (q < 1) m4.scale(m, m, q, q, q);
    draw(r, d.names, m, d.len, q > 0 && dx * dx + dz * dz < 49 ? this.o : this.o2);
  }
};

/* --------------------------------------------------------------- picture */

/** Make what the marks of a court need, long before the first shot; false when it was all there. */
Decals.prototype.warm = function (r) {
  var still = this.S.sharp(r);
  if (this.r === r && this.progs[(still ? 2 : 0) + (r.highp ? 1 : 0)]) return false;
  this._program(r, still);
  return true;
};

/** still = with the shadow map of what never moves */
Decals.prototype._program = function (r, still) {
  if (this.r !== r) { this.r = r; this.all = true; this.progs = []; this.vbo = r.gl.createBuffer(); }
  return this.S.pair(r, this.progs, still, VS, FS, ATTRIBS);
};

Decals.prototype.draw = function (r, vp) {
  var gl = r.gl, S = this.S, p, was = r._pg, i, n = this.top, F = r.F, still, any = this.any;
  if (!n || !S.bind(r, 'fx_c.jpg', 'fx_d.jpg')) return;     // not there yet: nothing has been touched
  if (this.gs !== S.scene) this._curve(S.scene);
  still = S.still(r);
  p = this._program(r, still);
  S.use(r, p, 5);
  gl.uniformMatrix4fv(p.u.uVP, false, vp || r._vp);
  gl.uniform4fv(p.u.uF, S.uF);
  if (still) { gl.uniformMatrix4fv(p.u.uSV, false, r._stLV); gl.uniform4f(p.u.uX, F[28], F[29], 0, F[31]); }
  gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
  if (this.all) { gl.bufferData(gl.ARRAY_BUFFER, this.buf, gl.DYNAMIC_DRAW); this.all = false; for (i = 0; i < SLOTS; i++) this.dirty[i] = 0; }
  else for (i = 0; i < n; i++) if (this.dirty[i]) { gl.bufferSubData(gl.ARRAY_BUFFER, i * BYTES, this.view[i]); this.dirty[i] = 0; }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.quadIbo);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
  gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, STRIDE, 12);
  gl.vertexAttribPointer(2, 4, gl.BYTE, true, STRIDE, 16);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 20);
  gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, STRIDE, 24);
  any[0] = any[1] = 0;
  for (i = 0; i < n; i++) if (this.shown[i] > 0) any[this.mul[i]] = 1;
  for (i = 0; i < 2; i++) if (any[i]) {
    gl.uniform4f(p.u.uM, i, this.g[0], this.g[1], 0);
    gl.blendFuncSeparate(i ? gl.DST_COLOR : gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawElements(gl.TRIANGLES, n * 18, gl.UNSIGNED_SHORT, 0);
    if (r.info) { r.info.draws++; r.info.tris += n * 6; }
  }
  S.done(r, was);
};

Decals.SLOTS = SLOTS; Decals.HITS = HITS; Decals.LOOSE = LOOSE;
Decals.BYTES = BYTES; Decals.STRIDE = STRIDE;
module.exports = Decals;
