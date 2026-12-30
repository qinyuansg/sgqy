'use strict';
/**
 * Scene: a court file (kind 'scene', written by tools/art/ff/bake.py) turned into what the renderer draws, plus the
 * light queries the rest of the game needs. Everything the scene derives from itself (still shadow map, environment cube,
 * water beds, mirror planes) is made here once.
 *
 *   job = Scene.prepare(r, id, world)     build in slices: call job.step(ms) every frame until it returns true (job.prog 0..1),
 *                                         the package of the court must be loaded; then Scene.create returns the finished scene
 *   s = Scene.create(r, id, world)        the prepared scene, or build it now; r.setScene(s) makes it current.
 *                                         Without a file it shows the plain shapes of world.meshes (same mesh format as geom.js)
 *   s.release()                           end of a match: a court stays for a rematch, a plain fallback scene is freed
 *   s.free()                              give everything back (textures of the file belong to the Loader)
 *   Scene.freeAll(keepId)                 free every court but one, also those still being built (the lobby stays)
 *
 *   s.env      { sunDir (towards the sun), sunCol, sky, ground, exposure, fog {col, sunCol, den, h0, hf, max},
 *                grade {sat, con, tint, vig, grain, bloom}, wind [x, z] in m/s: change it any time, leaves and cloth follow,
 *                adapt 0..1 how much the eye gets used to dim and bright corners (default 1) }
 *   s.lights   [{ p, c, r, fl, now }]     lamps (c = light a white wall 1 m away reflects, r = reach, fl = flicker, now = brightness this frame)
 *   s.glows    [{ p, size, c }]           halos;  s.emit = particle sources of the file;  s.water = [{ y, flow, .. }] of the file
 *   s.dyn[id]  { id, pivot, mat, kind, mass, len, r }   moving pieces. Set s.props = Props: a piece uses props.items[id].mat, else its own mat
 *                                         (Float32Array 16, at rest a translation to the pivot). Lamps and halos close to a hanging lantern move with it
 *   s.poke(x, y, z, dx, dy, dz, radius)   something tugs at cloth and leaves: metres of travel at the centre (a dart through a banner: 0.15, radius 0.5);
 *                                         a wave runs out from there and dies within two seconds
 *   s.blast(x, y, z, metres, radius)      the same outwards from a point (an explosion: 0.5, radius 5).
 *                                         Cloth people walk through (props.panels) is followed without a call
 *   s.probe(out, x, y, z)                 ambient light as six colours, +X -X +Y -Y +Z -Z (18 floats): what a white wall facing that way shows
 *   s.sunVis(x, y, z)                     0..1 share of the sun reaching a point
 *
 * FROM FILE TO PICTURE
 *   Meshes that share material and flags become one buffer whose triangles are ordered by squares of 9 m, so a frame draws a few runs per material.
 *   Each square carries three lists: everything; what can show in the floor mirror, with bevels under 7 cm replaced by sharp edges; what sinks into the floor.
 *   Moving pieces keep their own matrices but cast their shadows from one common buffer.
 *   Joints of paving (narrow strips below the edge of a slab, wet materials only) are marked, see joints().
 *   Mirror planes are the largest level surfaces; the mirror is drawn only while a spot that is wet or polished enough to show it is in view.
 *   Fields of a file understood beyond the format of the art tools: eye [x, y, z] (where the environment cube is taken), env.disc and env.discSize or
 *   sky.disc (colour of the sun or moon, its size in degrees), env.wind, env.adapt, env.fog.max, env.grade.grain and .bloom, water[].murk, glows[].r,
 *   mats[].flow (falling water: how many of its pictures, which repeat downwards, run past in a second).
 */
var Loader = require('./loader');
var LOOKS = require('./looks');
var M = require('./math');
var R = require('./renderer');
var SFA = require('./sfa');
var SH = require('./shaders');
var m4 = M.m4;

var made = {};                             // id -> finished scene
var busy = {};                             // id -> job that is not finished yet
var broken = {};                           // id -> true: do not try this file again
var FACES = [                              // forward, up of the six cube faces; right = forward x up
  [1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]
];
var BOUNDS = [-14, -0.6, -16, 14, 6.5, 16];  // where people and things move: receives the still shadow map

function def(v, d) { return v === undefined || v === null ? d : v; }
function apart(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }
function unit(v) { var l = 1 / Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] * l, v[1] * l, v[2] * l]; }

/** Fill in everything a file may leave out. */
function envOf(e) {
  var f = e.fog || {}, g = e.grade || {}, sky = def(e.sky, [0.42, 0.5, 0.62]);
  return {
    sunDir: unit(def(e.sunDir, [0.45, 0.75, 0.35])), sunCol: def(e.sunCol, [1.6, 1.5, 1.3]), sky: sky, ground: def(e.ground, [0.22, 0.21, 0.2]), exposure: def(e.exposure, 1),
    fog: { col: def(f.col, sky), sunCol: def(f.sunCol, def(f.col, sky)), den: def(f.den, 0.004), h0: def(f.h0, 0), hf: def(f.hf, 0.05), max: def(f.max, 1) },
    grade: { sat: def(g.sat, 1), con: def(g.con, 1), tint: def(g.tint, [1, 1, 1]), vig: def(g.vig, 0.18), grain: def(g.grain, 0.008), bloom: def(g.bloom, 0.6), cool: def(g.cool, 0.9), toe: def(g.toe, 0.25) },
    wind: def(e.wind, [2.4, 1.2]).slice(0), adapt: def(e.adapt, 1)
  };
}

/** Lay the look of a place (looks.js) over what its file says about the air: whole fields, and single ones inside fog and grade. */
function dress(e, look) {
  var k, j;
  for (k in look) {
    if (k === 'lm') continue;
    if (k === 'fog' || k === 'grade') for (j in look[k]) e[k][j] = look[k][j]; else e[k] = look[k].slice ? look[k].slice(0) : look[k];
  }
  return e;
}

function Scene(r, id) {
  this.isScene = true;
  this.r = r; this.id = id;
  this.files = false;                     // made from a court file
  this.env = envOf({});
  this.lights = []; this.glows = []; this.emit = []; this.water = []; this.dyn = {}; this.props = null;
  // ---- for the renderer ----
  this.statics = [];                      // mesh records that never move
  this.pools = [];                        // water surfaces, each with .W (uniforms) and .bed
  this.parts = []; this.dynList = [];     // moving pieces
  this.swing = null;                      // all of them once more, in one or two buffers, see _hang()
  this.mirrored = []; this.casters = []; this.casterTop = -1e9; this.planes = [];
  this.lm = this.sun = this.macro = this.cube = this.still = null;
  this.lmRange = 1; this.lmTint = [1, 1, 1]; this.macroRect = [-14, -16, 14, 16];
  this.sky = { tex: null, P: new Float32Array(24) };
  this.basis = new Float32Array(9);
  this.eye = [0, 2.2, 0]; this.room = [-14, 0, -16, 14, 30, 16]; this.roomOn = false;
  this.lampK = 1;
  this.glowBuf = null; this.glowData = null; this.glowCount = 0; this.glowLive = false;
  this._pr = null;                        // probes
  this._bins = {};                        // level surfaces found so far: height -> area and extent
  this._mats = {}; this._piles = []; this._hung = [];       // while loading: materials by content, baked meshes and moving pieces waiting to be merged
  this._amb = null; this._sv = new Float32Array([1e9, 0, 0, 1]);
  this.usual = 0;                         // typical brightness at eye height, 0 = unknown
  this.Pk = new Float32Array(32); this._pw = new Float32Array(4); this._pn = 0; this._now = 0;   // pushes on cloth, see WIND in shaders.js
  this._pokes = []; this._pi = 0;
  for (var i = 0; i < 4; i++) this._pokes.push({ t: -9, a: 0, w: 1, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 });
}

/* ------------------------------------------------------------------ light */

/** Hemisphere light for places without probes. */
Scene.prototype._plainAmbient = function () {
  var a = new Float32Array(18), s = this.env.sky, g = this.env.ground, f, c, k;
  for (f = 0; f < 6; f++) { k = f === 2 ? 1 : (f === 3 ? 0.12 : 0.56); for (c = 0; c < 3; c++) a[f * 3 + c] = g[c] + (s[c] - g[c]) * k; }
  return a;
};

/** Weights of the eight probes around a point go into _wi/_wk. */
var _wi = new Int32Array(8), _wk = new Float32Array(8);
Scene.prototype._around = function (x, y, z) {
  var p = this._pr, n = p.n, i, j, k, q = 0;
  var a = M.clamp((x - p.o[0]) / p.d[0], 0, n[0] - 1.001), b = M.clamp((y - p.o[1]) / p.d[1], 0, n[1] - 1.001), c = M.clamp((z - p.o[2]) / p.d[2], 0, n[2] - 1.001);
  var ia = Math.floor(a), ib = Math.floor(b), ic = Math.floor(c);
  a -= ia; b -= ib; c -= ic;
  for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) for (k = 0; k < 2; k++) {
    _wi[q] = (Math.min(ia + i, n[0] - 1) * n[1] + Math.min(ib + j, n[1] - 1)) * n[2] + Math.min(ic + k, n[2] - 1);
    _wk[q++] = (i ? a : 1 - a) * (j ? b : 1 - b) * (k ? c : 1 - c);
  }
};

Scene.prototype.probe = function (out, x, y, z) {
  var i, q, o, w, L;
  if (!this._pr) {
    if (!this._amb) this._amb = this._plainAmbient();
    for (i = 0; i < 18; i++) out[i] = this._amb[i];
    return out;
  }
  this._around(x, y, z);
  L = this._pr.L;
  for (i = 0; i < 18; i++) out[i] = 0;
  for (q = 0; q < 8; q++) {
    w = _wk[q]; o = _wi[q] * 18;
    if (w > 0.0001) for (i = 0; i < 18; i++) out[i] += L[o + i] * w;
  }
  return out;
};

Scene.prototype.sunVis = function (x, y, z) {
  var s = 0, q, d, w;
  if (this._pr && this._pr.s) {
    this._around(x, y, z);
    for (q = 0; q < 8; q++) s += this._pr.s[_wi[q]] * _wk[q];
    return s;
  }
  // no probes: ask the simulation, once for things close together (the parts of a fighter)
  w = this.world; q = this._sv;
  if (!w || !w.raycast) return 1;
  if (Math.abs(q[0] - x) + Math.abs(q[1] - y) + Math.abs(q[2] - z) > 0.6) {
    d = this.env.sunDir; q[0] = x; q[1] = y; q[2] = z;
    q[3] = w.raycast(x + d[0] * 0.5, y + d[1] * 0.5, z + d[2] * 0.5, d[0], d[1], d[2], 40) >= 0 ? 0 : 1;
  }
  return q[3];
};

/** What the eye sees around a point, roughly: ambient light from all sides and some sun. */
var _br = new Float32Array(18);
Scene.prototype.bright = function (x, y, z) {
  var s = 0, i, c = this.env.sunCol;
  this.probe(_br, x, y, z);
  for (i = 0; i < 18; i += 3) s += _br[i] * 0.2126 + _br[i + 1] * 0.7152 + _br[i + 2] * 0.0722;
  return s / 6 + 0.3 * (c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722) * this.sunVis(x, y, z);
};

/** Median over the court at eye height (probes inside walls are black, so no mean). */
Scene.prototype._typical = function () {
  var L = [], i, j;
  for (i = -3.5; i < 4; i++) for (j = -3.5; j < 4; j++) L.push(this.bright(i * 3.4, 1.6, j * 4));
  return L.sort(function (a, b) { return a - b; })[32];
};

function probesOf(file, d, tint) {
  var c = SFA.stream(file, d.c), n = c.length, L = new Float32Array(n), i, v, s = null;
  for (i = 0; i < n; i++) { v = c[i] / 255; L[i] = v * v * d.range * tint[i % 3]; }
  if (d.s) { var b = SFA.stream(file, d.s); s = new Float32Array(b.length); for (i = 0; i < b.length; i++) s[i] = b[i] / 255; }
  return { o: d.o, d: d.d, n: d.n, L: L, s: s };
}

/* ------------------------------------------------------------- each frame */

/** Flame-like flicker, 0..1 below full brightness. */
function flick(t, k) { return 0.5 + 0.28 * Math.sin(t * 8.7 + k) * Math.sin(t * 5.1 + k * 1.7) + 0.22 * Math.sin(t * 13.9 + k * 2.3); }

Scene.prototype._matOf = function (d) {
  var it = this.props && this.props.items ? this.props.items[d.id] : null;
  return it && it.mat ? it.mat : d.mat;
};

Scene.prototype.poke = function (x, y, z, dx, dy, dz, radius) {
  var p = this._pokes[this._pi];
  this._pi = (this._pi + 1) % 4;
  p.t = this._now; p.x = x; p.y = y; p.z = z; p.dx = dx; p.dy = dy; p.dz = dz; p.w = 1 / (radius * radius);
  p.a = Math.sqrt(dx * dx + dy * dy + dz * dz);
};
Scene.prototype.blast = function (x, y, z, metres, radius) {
  this.poke(x, y, z, metres, 0, 0, radius);
  this._pokes[(this._pi + 3) % 4].w *= -1;
};

/** Keep a push if it is among the four strongest. */
Scene.prototype._push = function (a, x, y, z, w, dx, dy, dz, phase) {
  var P = this.Pk, W = this._pw, i = this._pn, j;
  if (i < 4) this._pn++; else { for (i = 0, j = 1; j < 4; j++) if (W[j] < W[i]) i = j; if (W[i] >= a) return; }
  W[i] = a; i *= 8;
  P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = w; P[i + 4] = dx; P[i + 5] = dy; P[i + 6] = dz; P[i + 7] = phase;
};

Scene.prototype._pushes = function (t) {
  var i, p, a, k, s, w, h, S = this.props, L = S && S.panels, W = S && S.w;
  this._pn = 0; this._now = t;
  for (i = 0; i < 4; i++) {
    p = this._pokes[i]; a = t - p.t;
    if (a < 0 || a > 2 || !p.a) continue;
    k = Math.exp(-a * 2.4) * (1 - a / 2);
    this._push(p.a * k, p.x, p.y, p.z, p.w, p.dx * k, p.dy * k, p.dz * k, a * 9);
  }
  // the simulation swings each panel as one piece, a little of it all the time from the breeze we already draw
  for (i = 0; L && W && W.cx && i < L.length; i++) {
    p = L[i]; s = p.s - M.clamp(p.s, -0.05, 0.05);
    if (!s) continue;
    w = p.i; h = Math.max(W.x1[w] - W.x0[w], W.y1[w] - W.y0[w]) * 0.6; k = p.by;
    this._push(Math.abs(s), k ? k.x : W.cx[w], k ? k.y + 1 : W.y0[w] + (W.y1[w] - W.y0[w]) * 0.4, W.cz[w], 1 / (h * h), 0, 0, s, -1);
  }
  for (i = this._pn; i < 4; i++) for (k = 0; k < 8; k++) this.Pk[i * 8 + k] = 0;
};

Scene.prototype.tick = function (t) {
  var i, l, m, a, g, D = this.glowData, o, k, j;
  this._pushes(t);
  for (i = 0; i < this.lights.length; i++) {
    l = this.lights[i];
    l.now = 1 - l.fl * 0.6 * flick(t, i * 2.1);
    if (l.on) { m = this._matOf(l.on); a = l.at; for (k = 0; k < 3; k++) l.p[k] = m[k] * a[0] + m[4 + k] * a[1] + m[8 + k] * a[2] + m[12 + k]; }
  }
  if (!this.glowLive) return;
  for (i = 0; i < this.glowCount; i++) {
    g = this.glows[i]; k = g.lamp ? g.lamp.now : 1;
    if (g.on) { m = this._matOf(g.on); a = g.at; for (j = 0; j < 3; j++) g.p[j] = m[j] * a[0] + m[4 + j] * a[1] + m[8 + j] * a[2] + m[12 + j]; }
    for (j = 0; j < 4; j++) {
      o = (i * 4 + j) * 8;
      D[o] = g.p[0]; D[o + 1] = g.p[1]; D[o + 2] = g.p[2];
      D[o + 4] = g.c[0] * k; D[o + 5] = g.c[1] * k; D[o + 6] = g.c[2] * k;
    }
  }
  var gl = this.r.gl;
  this.r._vao(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
};

/** Halos: one buffer of camera-facing squares. */
Scene.prototype._makeGlows = function () {
  var n = this.glowCount = Math.min(this.glows.length, 64), D = this.glowData = new Float32Array(n * 32), i, j, g, o, k, live = false;
  for (i = 0; i < n; i++) {
    g = this.glows[i];
    if (g.on || (g.lamp && g.lamp.fl > 0)) live = true;
    for (j = 0; j < 4; j++) {
      o = (i * 4 + j) * 8; k = j === 2 ? 3 : (j === 3 ? 2 : j);            // corners in the order of the shared quad indices
      D[o] = g.p[0]; D[o + 1] = g.p[1]; D[o + 2] = g.p[2]; D[o + 3] = k + Math.min(g.size / 2, 7.9) / 8;
      D[o + 4] = g.c[0]; D[o + 5] = g.c[1]; D[o + 6] = g.c[2]; D[o + 7] = def(g.r, 0.22);
    }
  }
  if (!n) return;
  this.glowBuf = this.r._buffer(this.r.gl.ARRAY_BUFFER, D, this.r.gl.DYNAMIC_DRAW);
  this.glowLive = live;
};

/* --------------------------------------------------------------- building */

/** Which files hold a scene: scene.bin, scene2.bin, ... */
function paths(id) {
  var base = id === 'lobby' ? 'sub/core/lobby' : 'sub/' + id + '/scene', out = [], i, p;
  for (i = 1; i < 9 && !broken[id]; i++) { p = base + (i > 1 ? i : '') + '.bin'; if (Loader.file(p)) out.push(p); else break; }
  return out;
}

function Job(r, id, world) {
  this.r = r; this.scene = new Scene(r, id);
  this.scene.world = world || null;
  this.todo = []; this.at = 0; this.prog = 0; this.done = false;
  var list = paths(id), i;
  if (list.length) { this.scene.files = true; for (i = 0; i < list.length; i++) this._file(list[i], i === 0); }
  else if (world && world.meshes) this._plain(world.meshes, world.env, world.glowLights);
  this._finish();
}

Job.prototype.add = function (fn) { this.todo.push(fn); };

/** Work for about ms milliseconds (0 = until finished). A task that returns false wants to be called again. */
Job.prototype.step = function (ms) {
  if (this.done) return true;
  var now = this.r.P.now, t0 = now(), r = this.r, keep = r.scene;
  r._fresh();
  r._state();
  while (this.at < this.todo.length) {
    if (this.todo[this.at](ms ? Math.max(1, ms - (now() - t0)) : 1e9) !== false) this.at++;
    if (ms && now() - t0 >= ms) break;
  }
  r.scene = keep;
  r.gl.bindFramebuffer(r.gl.FRAMEBUFFER, null);
  r.gl.disable(r.gl.CULL_FACE);
  r._rest();
  this.prog = this.at / Math.max(1, this.todo.length);
  if (this.at < this.todo.length) return false;
  this.done = true;
  this.todo = null;
  return true;
};

/** Give up half way and free what is there. */
Job.prototype.cancel = function () {
  var s = this.scene;
  if (this.done) return;
  this.done = true; this.todo = null;
  delete busy[s.id];
  if (s._cap) { s.cube = s._cap.end(); s._cap = null; }
  s.free();
};

/** Read one scene file. The first one carries everything but further meshes; those may bring another eye, if they stand where it was. */
Job.prototype._file = function (path, first) {
  var s = this.scene, r = this.r, self = this, file = Loader.file(path), doc = file.doc, mats = [], i;
  function tex(i) { return Loader.tex(doc.tex[i]); }
  // a court cut into several files repeats its materials: use each only once
  function same(d) { return JSON.stringify([d, doc.tex[d.a], doc.tex[d.n], d.top && doc.tex[d.top.a]]); }
  this.add(function () {
    for (i = 0; i < doc.mats.length; i++) mats.push(s._mats[same(doc.mats[i])] || (s._mats[same(doc.mats[i])] = r.material(doc.mats[i], tex)));
    if (doc.eye) s.eye = doc.eye;
    if (!first) return;
    s.env = envOf(doc.env || {});
    if (LOOKS[s.id]) { dress(s.env, LOOKS[s.id]); s.lmTint = LOOKS[s.id].lm || s.lmTint; }
    if (doc.probes) { s._pr = probesOf(file, doc.probes, s.lmTint); s.lampK = 0.5; }       // the probes already hold most of the lamp light
    if (doc.lm) { s.lm = Loader.tex(doc.lm.img); s.lmRange = doc.lm.range; }
    if (doc.sun) s.sun = Loader.tex(doc.sun.img);
    if (doc.macro) { s.macro = Loader.tex(doc.macro.img); s.macroRect = doc.macro.rect; }
    skyOf(s, doc.sky, doc.env || {});
    s.water = doc.water || []; s.emit = doc.emit || []; s.glows = doc.glows || [];
    s.lights = doc.lights || [];
    for (i = 0; i < s.lights.length; i++) { s.lights[i].fl = s.lights[i].fl || 0; s.lights[i].now = 1; }
  });
  function part(d, still, slot) {
    var A = require('./assets'), m = A.mesh(file, d), mat = mats[d.mat], water = mat.sh === 'water', rec;
    if (still && (m.fl & 4 || water)) levels(s._bins, m, water);
    if (still && d.lu && s.lm && !water) { s._gather(m, mat); return null; }
    if (!still) { s._hung.push({ m: m, slot: slot, mat: mat }); if (m.fl & 1) s.dynList[slot].opts.shadow = 1; }
    // moving pieces have coarse versions like models
    if (still) rec = r.packed(m, 'R', mat);
    else { rec = A.join([{ m: m, slot: 0, mat: mat }], [{ node: 0, q: null, bb: null }], m.layout, 'R', 0, r)[0]; rec.bb = rec.bounds = m.bb; rec.fl = m.fl; }
    rec.scene = s; rec.still = still;
    return rec;
  }
  for (i = 0; i < doc.meshes.length; i++) (function (d) { self.add(function () { var rec = part(d, true); if (rec) s._place(rec); }); })(doc.meshes[i]);
  var dyn = doc.dyn || [];
  for (i = 0; i < dyn.length; i++) (function (d) {
    var e = { id: d.id, pivot: d.pivot, parts: [], opts: { shadow: 0 }, mat: m4.fromTranslation(m4.create(), d.pivot[0], d.pivot[1], d.pivot[2]), ctr: [0, 0, 0], rad: 0, off: null, light: null, small: false, on: false, q: null }, k, slot = s.dynList.length;
    for (k in d) if (k !== 'meshes' && e[k] === undefined) e[k] = d[k];
    s.dyn[d.id] = e; s.dynList.push(e);
    for (k = 0; k < d.meshes.length; k++) (function (q) { self.add(function () { var p = part(q, false, slot); e.parts.push(p); s.parts.push(p); sphere(e); e.off = e.off ? [Math.max(e.off[0], p.off[0]), Math.max(e.off[1], p.off[1])] : p.off; }); })(d.meshes[k]);
  })(dyn[i]);
  this.add(function () { Loader.drop(path); });
};

/** Bounding sphere of a moving piece around its pivot. */
function sphere(e) {
  var a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], i, k, b;
  for (i = 0; i < e.parts.length; i++) { b = e.parts[i].bb; for (k = 0; k < 3; k++) { a[k] = Math.min(a[k], b[k]); a[k + 3] = Math.max(a[k + 3], b[k + 3]); } }
  for (k = 0; k < 3; k++) e.ctr[k] = (a[k] + a[k + 3]) / 2;
  e.rad = Math.sqrt((a[3] - a[0]) * (a[3] - a[0]) + (a[4] - a[1]) * (a[4] - a[1]) + (a[5] - a[2]) * (a[5] - a[2])) / 2;
}

/** Collect the heights of level surfaces that can mirror (2 cm steps). */
function levels(bins, m, water) {
  var u = new Uint16Array(m.vb), n = new Int8Array(m.vb), st = m.layout.stride, q = m.q, i, k, e, y, a, b, c, h = st >> 1;
  for (i = 0; i < m.ni; i += 3) {
    a = m.ib[i]; b = m.ib[i + 1]; c = m.ib[i + 2];
    if (n[a * st + 9] < 118) continue;
    y = (u[a * h + 1] + u[b * h + 1] + u[c * h + 1]) / 3 * q[3] + q[1];
    var ax = u[a * h], az = u[a * h + 2], bx = u[b * h] - ax, bz = u[b * h + 2] - az, cx = u[c * h] - ax, cz = u[c * h + 2] - az;
    k = Math.round(y / 0.02);
    e = bins[k] || (bins[k] = { y: y, area: 0, x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 });
    e.area += Math.abs(bx * cz - bz * cx) * 0.5 * q[3] * q[3] * (water ? 1.5 : 1);
    ax = ax * q[3] + q[0]; az = az * q[3] + q[2]; bx = bx * q[3] + ax; bz = bz * q[3] + az; cx = cx * q[3] + ax; cz = cz * q[3] + az;
    e.x0 = Math.min(e.x0, ax, bx, cx); e.x1 = Math.max(e.x1, ax, bx, cx); e.z0 = Math.min(e.z0, az, bz, cz); e.z1 = Math.max(e.z1, az, bz, cz);
  }
}

/** The few heights worth mirroring: the largest surfaces, each swallowing what lies within a hand's breadth. sole = nothing sunk into the main floor shows in it. */
function out0(L) { return L.length ? L[0].y : -1e9; }
function planesOf(bins) {
  var L = [], out = [], i, j, k, a, b;
  for (k in bins) L.push(bins[k]);
  L.sort(function (p, q) { return q.area - p.area; });
  for (i = 0; i < L.length && out.length < 6; i++) {
    a = L[i];
    if (!a.area) continue;
    for (j = i + 1; j < L.length; j++) {
      b = L[j];
      if (!b.area || Math.abs(b.y - a.y) > 0.17) continue;
      a.area += b.area; b.area = 0;
      a.x0 = Math.min(a.x0, b.x0); a.x1 = Math.max(a.x1, b.x1); a.z0 = Math.min(a.z0, b.z0); a.z1 = Math.max(a.z1, b.z1);
    }
    if (a.area > 1.5) out.push({ y: a.y, area: a.area, bb: [a.x0, a.y - 0.05, a.z0, a.x1, a.y + 0.05, a.z1], sole: a.y > out0(out) - 0.06, spots: null });
  }
  return out;
}

/* Baked meshes of one material share a buffer. Its triangles are sorted into squares of CELL metres, so that a view draws little of what it
   cannot see, in one or two calls. More lists are for the mirror: coarse versions, without what no mirrored eye can see: snow on roofs, tops of
   walls, outer sides. The last ones are for squares that are far away: coarse ones for the picture, and for the mirror without small pieces. */
var CELL = 9;
var BEVEL = 0.07;                        // widest bevel that becomes a sharp edge in the mirror, in metres

Scene.prototype._gather = function (m, mat) {
  var L = this._piles, i, p;
  var more = m.nv + (m.lo ? m.lo[0].c.length : 0) + (m.far ? m.far.c.length : 0);
  for (i = 0; i < L.length; i++) { p = L[i]; if (p.mat === mat && p.fl === (m.fl & 7) && p.room >= more) break; }
  if (i === L.length) L.push(p = { mat: mat, fl: m.fl & 7, nv: 0, ni: 0, room: 65536, lo: false, far: 0, list: [], b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], u: [1e9, 1e9, -1e9, -1e9] });
  p.list.push(m); p.nv += m.nv; p.ni += m.ni; p.room -= more; if (m.lo) p.lo = true; if (m.far) p.far = Math.max(p.far, m.far.e);
  for (i = 0; i < 3; i++) { p.b[i] = Math.min(p.b[i], m.bb[i]); p.b[i + 3] = Math.max(p.b[i + 3], m.bb[i + 3]); }
  for (i = 0; i < 2; i++) { p.u[i] = Math.min(p.u[i], m.uo[i] - m.us); p.u[i + 2] = Math.max(p.u[i + 2], m.uo[i] + m.us); }
};

/**
 * Coarse version of a still mesh for the mirror, for files that bring none (tools/repack.js): the narrow strips along bevelled edges vanish and the
 * faces beside them meet. They are most of the triangles of stone work and much of those of timber. step = unit of the packed positions. Returns the
 * triangles (those that vanished have two equal corners); corners that had to move are added to the lists of copies and their places.
 */
function sharpen(vb, st, nv, ib, step, copies, place) {
  var h = st >> 1, u16 = new Uint16Array(vb), n = ib.length, size = 1024, at = new Uint16Array(nv), fat = new Float32Array(nv), rep = new Uint16Array(nv), held = new Uint8Array(nv);
  var out = new Uint16Array(n), own = new Uint16Array(nv), max = BEVEL / step, i, j, k, a, b, c, d, e, x, y, z, l;
  while (size < nv * 2) size *= 2;
  var table = new Int32Array(size);
  // corners in the same place count as one
  for (i = 0; i < nv; i++) {
    d = i * h; x = u16[d]; y = u16[d + 1]; z = u16[d + 2];
    k = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (size - 1);
    while (table[k] && (e = (table[k] - 1) * h, u16[e] !== x || u16[e + 1] !== y || u16[e + 2] !== z)) k = (k + 1) & (size - 1);
    if (!table[k]) table[k] = i + 1;
    at[i] = rep[i] = table[k] - 1;
  }
  function gap(p, q) { p *= h; q *= h; var u = u16[p] - u16[q], v = u16[p + 1] - u16[q + 1], w = u16[p + 2] - u16[q + 2]; return Math.sqrt(u * u + v * v + w * w); }
  // how broad the broadest triangle at every corner is: its smallest height
  for (i = 0; i < n; i += 3) {
    a = at[ib[i]]; b = at[ib[i + 1]]; c = at[ib[i + 2]];
    x = gap(a, b); y = gap(b, c); z = gap(c, a); l = (x + y + z) / 2;
    l = 2 * Math.sqrt(Math.max(l * (l - x) * (l - y) * (l - z), 0)) / Math.max(x, y, z, 1);
    if (l > fat[a]) fat[a] = l; if (l > fat[b]) fat[b] = l; if (l > fat[c]) fat[c] = l;
  }
  // a short edge beside a broad face is the width of a bevel, one between narrow faces only is the thickness of a bar, which must stay.
  // The face moves out to the far side of the bevel, so stones still meet in their joints
  for (i = 0; i < n; i++) {
    a = at[ib[i]]; b = at[ib[i % 3 === 2 ? i - 2 : i + 1]];
    if (rep[a] === rep[b]) continue;
    l = gap(a, b);
    if (l > max || Math.max(fat[a], fat[b]) < 2.5 * l) continue;
    if (fat[a] < fat[b]) { c = a; a = b; b = c; }
    if (rep[a] === a && !held[a] && gap(rep[b], a) < max) { held[rep[b]] = 1; rep[a] = rep[b]; }
    else if (rep[b] === b && !held[b] && gap(rep[a], b) < max) { held[rep[a]] = 1; rep[b] = rep[a]; }
  }
  for (i = 0; i < n; i += 3) {
    a = rep[at[ib[i]]]; b = rep[at[ib[i + 1]]]; c = rep[at[ib[i + 2]]];
    if (a === b || b === c || c === a) continue;
    for (j = 0; j < 3; j++) {
      k = ib[i + j]; e = rep[at[k]];
      if (e !== at[k] && !own[k] && nv + copies.length < 65536) { own[k] = nv + copies.length; copies.push(k); place.push(e); }
      out[i + j] = own[k] || k;
    }
  }
  return out;
}

/**
 * Joints of paved floors. The narrow strips that lead down from the edge of a slab are thinner than a pixel a few steps away and would break up into
 * dark dots. Their lower corners get the light of the slab beside them and a mark in the fourth coordinate, 0..1 by how deep they lie: the shader
 * darkens them up close and lets them blend in far away. They also reach out a little, so that slabs meet in a groove and what lies below does not
 * show through the gaps.
 */
function joints(u16, i8, h, nv, ib, step) {
  var n = ib.length, fat = new Float32Array(nv), slab = new Uint8Array(nv), mate = new Int32Array(nv), gap = new Float32Array(nv), on = new Uint8Array(nv), wide = 0.07 / step, i, j, a, b, c, d, e, l;
  for (i = 0; i < n; i += 3) {
    a = ib[i] * h; b = ib[i + 1] * h; c = ib[i + 2] * h;
    var ux = u16[b] - u16[a], uy = u16[b + 1] - u16[a + 1], uz = u16[b + 2] - u16[a + 2], vx = u16[c] - u16[a], vy = u16[c + 1] - u16[a + 1], vz = u16[c + 2] - u16[a + 2];
    var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, wx = vx - ux, wy = vy - uy, wz = vz - uz;
    l = Math.sqrt(x * x + y * y + z * z);
    e = l / Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz, 1));
    for (j = 0; j < 3; j++) { d = ib[i + j]; if (e > fat[d]) fat[d] = e; if (y > 0.9 * l && e > wide * 1.3) slab[d] = 1; }
  }
  // from the slabs down: two rows of strips at most, a bevel and the side below it
  for (var row = 0; row < 2; row++) {
    for (i = 0; i < n; i++) {
      a = ib[i]; b = ib[i % 3 === 2 ? i - 2 : i + 1];
      for (j = 0; j < 2; j++, d = a, a = b, b = d) {
        if (slab[b] || fat[b] > wide || !(row ? mate[a] : slab[a]) || (mate[b] && row)) continue;
        c = a * h; d = b * h;
        x = u16[c] - u16[d]; y = u16[c + 1] - u16[d + 1]; z = u16[c + 2] - u16[d + 2]; l = Math.sqrt(x * x + y * y + z * z);
        if (l > wide || y < 0 || (mate[b] && gap[b] <= l)) continue;
        gap[b] = l; mate[b] = row ? mate[a] : a + 1; on[a] = 1;
      }
    }
  }
  for (i = 0; i < nv; i++) {
    if (!mate[i]) continue;
    d = i * h; c = (mate[i] - 1) * h;
    u16[d + 10] = u16[c + 10]; u16[d + 11] = u16[c + 11];
    u16[d + 3] = Math.max(1, Math.min((u16[c + 1] - u16[d + 1]) * step / 0.025, 1) * 65535);
    x = i8[d * 2 + 8]; z = i8[d * 2 + 10]; l = Math.sqrt(x * x + z * z);
    if (!on[i] && l > 20) { l = 0.012 / step / l; u16[d] = Math.max(0, Math.min(65535, Math.round(u16[d] + x * l))); u16[d + 2] = Math.max(0, Math.min(65535, Math.round(u16[d + 2] + z * l))); }
  }
}

/**
 * All meshes of a pile in one buffer. Slow phones need a while for that: returns a function that does a small piece of the work and returns the next
 * one, or null when the mesh is in its place.
 */
Scene.prototype._merge = function (p) {
  var s = this, L = p.list, b = p.b, st = L[0].layout.stride, h = st >> 1, vb = new ArrayBuffer(p.nv * st), u8 = new Uint8Array(vb), u16 = new Uint16Array(vb), i16 = new Int16Array(vb);
  var ib = new Uint16Array(p.ni), nt = p.ni / 3, i, j = 0, k, m, d, e, v = 0, x = 0, t = 0, o = [0, 0, 0], g = [0, 0, 0], sun = 0;
  // positions on a grid with a power of two for a step, like those of the art tools: shared edges stay shared
  var step = Math.pow(2, Math.ceil(Math.log((Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) + 0.01) / 65000) / Math.LN2));
  for (k = 0; k < 3; k++) o[k] = Math.floor((b[k] - 0.001) / step) * step;
  var us = Math.max(p.u[2] - p.u[0], p.u[3] - p.u[1], 1e-6) / 2, uo = [(p.u[0] + p.u[2]) / 2, (p.u[1] + p.u[3]) / 2];
  var mir = (p.fl & 2) && s.planes.length, As = require('./assets'), to = null, im = ib, ih = null, copies = [], place = [], tiny = null, few = 0;
  // which square each triangle lies in, with its corners as they are (id) and moved for the mirror (at), whether it can show in a mirror (ok) and is there from afar (is)
  var nx = Math.floor((b[3] - b[0]) / CELL) + 1, nz = Math.floor((b[5] - b[2]) / CELL) + 1, id = new Uint16Array(nt), at = new Uint16Array(nt), ok = new Uint8Array(nt), is = new Uint8Array(nt), hi = new Uint8Array(nt), cells = [], c, A, B, C;
  var top = s.planes.length ? s.planes[0].y : 0, sole = Math.round((top + 0.04 - o[1]) / step), E = [BOUNDS[0] - 3, -14, BOUNDS[2] - 3, BOUNDS[3] + 3, 0, BOUNDS[5] + 3], nm = [p.ni, 0, 0, 0, 0], all, go = [];

  function fill() {                     // corners and triangles of one mesh
    m = L[j++];
    u8.set(new Uint8Array(m.vb), v * st);
    e = m.q[3] / step; for (k = 0; k < 3; k++) g[k] = (m.q[k] - o[k]) / step;
    var su = m.us / us, u0 = (m.uo[0] - uo[0]) / us * 32767, v0 = (m.uo[1] - uo[1]) / us * 32767;
    for (i = 0, d = v * h; i < m.nv; i++, d += h) {
      u16[d] = Math.round(u16[d] * e + g[0]); u16[d + 1] = Math.round(u16[d + 1] * e + g[1]); u16[d + 2] = Math.round(u16[d + 2] * e + g[2]);
      i16[d + 8] = Math.round(i16[d + 8] * su + u0); i16[d + 9] = Math.round(i16[d + 9] * su + v0);
    }
    for (i = 0; i < m.ni; i++) ib[x + i] = m.ib[i] + v;
    if (mir && m.lo && m.lo[0].s) {
      if (!tiny) tiny = new Uint8Array(nt);
      for (i = 0; i * 3 < m.ni; i++) if (m.lo[0].s[i >> 4] >> (i & 15) & 1) { tiny[x / 3 + i] = 1; few++; }
    }
    v += m.nv; x += m.ni;
    // share of the sun on the far side of cloth, for phones without the still shadow map
    if (p.mat.sh === 'cloth') sun += s.sunVis((m.bb[0] + m.bb[3]) / 2, (m.bb[1] + m.bb[4]) / 2, (m.bb[2] + m.bb[5]) / 2) / L.length;
    if (j < L.length) return fill;
    j = v = 0;
    return groove;
  }
  function groove() {
    if (p.mat.floor && p.mat.sh === 'std' && !p.mat.wind) joints(u16, new Int8Array(vb), h, p.nv, ib, step);
    if (mir && p.lo) { to = new Uint16Array(p.nv); return coarse; }
    if (mir && p.mat.sh !== 'leaf') im = sharpen(vb, st, p.nv, ib, step, copies, place);
    return p.far ? farther : grid;
  }
  function coarse() {                   // triangles for the mirror, one mesh at a time
    As.lower(L[j], 0, v, p.nv, to, copies, place);
    v += L[j++].nv;
    if (j < L.length) return coarse;
    for (i = 0, im = new Uint16Array(p.ni); i < p.ni; i++) im[i] = to[ib[i]];
    j = v = 0;
    return p.far ? farther : grid;
  }
  function farther() {                  // the same for squares far away
    if (!j) to = new Uint16Array(p.nv);
    As.lower(L[j], -1, v, p.nv, to, copies, place);
    v += L[j++].nv;
    if (j < L.length) return farther;
    for (i = 0, ih = new Uint16Array(p.ni); i < p.ni; i++) ih[i] = to[ib[i]];
    return grid;
  }
  function grid() {
    if (copies.length) { vb = As.moved(vb, st, p.nv, copies, place); u16 = new Uint16Array(vb); }
    for (i = 0; i < s.planes.length; i++) top = Math.max(top, s.planes[i].y);
    E[4] = top - 0.1;
    if (few < 600) tiny = null;         // not worth a list
    for (i = 0; i < nx * nz; i++) cells.push({ bb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], mb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], at: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], on: 0 });
    return sort;
  }
  /** Rows run to and fro, so neighbours in the list are neighbours on the ground. */
  function square() {
    i = Math.min(Math.floor(((u16[A] + u16[B] + u16[C]) / 3 * step + o[0] - b[0]) / CELL), nx - 1); j = Math.min(Math.floor(((u16[A + 2] + u16[B + 2] + u16[C + 2]) / 3 * step + o[2] - b[2]) / CELL), nz - 1);
    i = Math.max(i, 0); j = Math.max(j, 0);
    return i * nz + (i & 1 ? nz - 1 - j : j);
  }
  function grow(q) { for (k = 0; k < 3; k++) { d = Math.min(u16[A + k], u16[B + k], u16[C + k]) * step + o[k]; e = Math.max(u16[A + k], u16[B + k], u16[C + k]) * step + o[k]; if (d < q[k]) q[k] = d; if (e > q[k + 3]) q[k + 3] = e; } }
  function same(q, w) { return u16[q] === u16[w] && u16[q + 1] === u16[w + 1] && u16[q + 2] === u16[w + 2]; }
  function sort() {
    for (var end = Math.min(nt, t + 4000); t < end; t++) {
      A = ib[t * 3] * h; B = ib[t * 3 + 1] * h; C = ib[t * 3 + 2] * h;
      c = cells[id[t] = square()]; c.n[0] += 3; grow(c.bb);
      if (ih) { A = ih[t * 3] * h; B = ih[t * 3 + 1] * h; C = ih[t * 3 + 2] * h; if (!same(A, B) && !same(B, C) && !same(C, A)) { is[t] = 1; c.n[3] += 3; nm[3] += 3; } }
      if (!mir) continue;
      A = im[t * 3] * h; B = im[t * 3 + 1] * h; C = im[t * 3 + 2] * h;
      if (im !== ib && (same(A, B) || same(B, C) || same(C, A))) continue;
      if (!p.mat.two) {
        var ux = u16[B] - u16[A], uy = u16[B + 1] - u16[A + 1], uz = u16[B + 2] - u16[A + 2], vx = u16[C] - u16[A], vy = u16[C + 1] - u16[A + 1], vz = u16[C + 2] - u16[A + 2];
        g[0] = uy * vz - uz * vy; g[1] = uz * vx - ux * vz; g[2] = ux * vy - uy * vx;
        for (k = 0, d = 0; k < 3; k++) d += g[k] * (E[g[k] > 0 ? k + 3 : k] - u16[A + k] * step - o[k]);
        if (d <= 0) continue;
      }
      ok[t] = Math.max(u16[A + 1], u16[B + 1], u16[C + 1]) < sole ? 2 : 1;
      c = cells[at[t] = square()]; c.n[ok[t]] += 3; nm[ok[t]] += 3; grow(c.mb);
      if (tiny && ok[t] === 1 && !tiny[t]) { hi[t] = 1; c.n[4] += 3; nm[4] += 3; }
    }
    if (t < nt) return sort;
    // index buffer: everything, then what a mirror shows, then the part of it that lies in the floor and matters only to lower waters, then the lists for afar
    all = new Uint16Array(nm[0] + nm[1] + nm[2] + nm[3] + nm[4]);
    for (j = 0, x = 0; j < 5; j++) for (go.push(new Uint32Array(cells.length)), i = 0; i < cells.length; i++) { go[j][i] = cells[i].at[j] = x; x += cells[i].n[j]; }
    t = 0;
    return write;
  }
  function put(j, i, e) { d = go[j][i]; all[d] = e[t * 3]; all[d + 1] = e[t * 3 + 1]; all[d + 2] = e[t * 3 + 2]; go[j][i] = d + 3; }
  function write() {
    for (var end = Math.min(nt, t + 12000); t < end; t++) { put(0, id[t], ib); if (ok[t]) put(ok[t], at[t], im); if (is[t]) put(3, id[t], ih); if (hi[t]) put(4, at[t], im); }
    if (t < nt) return write;
    var rec = s.r.packed({ layout: L[0].layout, vb: vb, ib: all, ni: p.ni, q: [o[0], o[1], o[2], step], us: us, uo: uo, bb: b, fl: p.fl }, 'R', p.mat);
    rec.scene = s; rec.lmap = rec.still = true; rec.uq[3] = sun; rec.stray = p.far; rec.grain = tiny ? 1 : 0;
    rec.cells = cells.filter(function (c) { return c.n[0] + c.n[1] + c.n[2] > 0; });
    s._place(rec);
    return null;
  }
  return fill;
};

/**
 * A second copy of the moving pieces, as the parts of one model: all their shadows in one draw call. Lanterns get a buffer of their own, which also
 * draws them in the mirror and far away: every one of them must be in it, whether it casts a shadow or not.
 */
Scene.prototype._hang = function () {
  var A = require('./assets'), H = this._hung, D = this.dynList, r = this.r, out = [], slots = [], parts = [], nv = 0, i, h, small = true;
  function flush() {
    if (!parts.length) return;
    var L = A.join(parts, slots, SFA.LAYOUT.rigid, 'N', 0.02, r), B = new Float32Array(slots.length * 12), C = small ? new Float32Array(slots.length * 16) : null, k, id = out.length;
    for (k = 0; k < L.length; k++) { L[k].slots = slots; L[k].B = B; L[k].C = C; L[k].small = small; L[k].part = id; out.push(L[k]); }
    slots = []; parts = []; nv = 0;
  }
  for (i = 0; i < H.length; i++) D[H[i].slot].small = D[H[i].slot].kind === 'lantern' && D[H[i].slot].rad < 1.2;
  for (i = 0; i < H.length; i++) if (H[i].mat.top || H[i].mat.wind || H[i].mat.sh === 'leaf' || H[i].mat.sh === 'cloth') D[H[i].slot].small = false;
  H = H.filter(function (h) { return D[h.slot].small || (h.m.fl & 1); });
  H.sort(function (a, b) { return (D[b.slot].small - D[a.slot].small) || (a.slot - b.slot); });
  for (i = 0; i < H.length; i++) {
    h = H[i];
    if (!i || h.slot !== H[i - 1].slot) { if (slots.length === (small ? SH.MANY : A.SLOTS) || nv > 40000 || D[h.slot].small !== small) { flush(); small = D[h.slot].small; } slots.push({ node: h.slot, q: null, bb: null }); }
    parts.push({ m: h.m, slot: slots.length - 1, mat: h.mat, dark: !(h.m.fl & 1) && D[h.slot].opts.shadow > 0 }); nv += h.m.nv;
  }
  flush();
  this._hung = null;
  if (out.length) this.swing = out;
};

/** Sort a still mesh into the lists the renderer walks through. */
Scene.prototype._place = function (rec) {
  var sh = rec.mat.sh, b = rec.bb;
  if (sh === 'water') { this.pools.push(rec); return; }
  rec.late = sh === 'leaf' ? (rec.mat.soft ? 2 : 1) : 0;       // 2 = blended after the water
  this.statics.push(rec);
  if (rec.lmap) return;
  // nothing baked: light it like a moving thing, once
  var O = rec.O = new Float32Array(40), a = new Float32Array(18), x = (b[0] + b[3]) / 2, y = Math.max((b[1] + b[4]) / 2, 0.4), z = (b[2] + b[5]) / 2, i;
  this.probe(a, x, y, z);
  for (i = 0; i < 6; i++) { O[i * 4] = a[i * 3]; O[i * 4 + 1] = a[i * 3 + 1]; O[i * 4 + 2] = a[i * 3 + 2]; }
  O[19] = 1; O[35] = 1;
  rec.sv = this.sunVis(x, y, z);
};

function skyOf(s, k, env) {
  var P = s.sky.P, d = env.disc || (k && k.disc), sun = s.env.sunCol, day = Math.max(sun[0], sun[1], sun[2]) > 0.8;
  if (!k || !k.img || !Loader.tex(k.img)) { plainSky(s, null); return; }
  s.sky.tex = Loader.tex(k.img);
  P[0] = def(k.yaw, 0) / 360; P[1] = k.el1 * M.DEG; P[2] = 1 / ((k.el1 - k.el0) * M.DEG);
  // the sun itself is not in the picture; it may only show where the picture is bright, not in front of a mountain
  P[3] = day ? 0.45 : -1;
  if (d || day) for (var i = 0; i < 3; i++) P[4 + i] = d ? d[i] : sun[i] * 14;
  P[7] = def(env.discSize, 0.55) * M.DEG * 0.75;
  P[8] = s.sky.tex.w; P[9] = s.sky.tex.h; P[10] = 1 / P[8]; P[11] = 1 / P[9];
}

/** Computed sky. e = environment of the old kind, or null to derive everything from env. */
function plainSky(s, e) {
  var P = s.sky.P, v = s.env, i, c = e ? 1 / v.exposure : 1;
  function put(o, col, k, w) { for (i = 0; i < 3; i++) P[o + i] = col[i] * k; P[o + 3] = w; }
  if (e) {
    put(0, light(e.zenith), c, def(e.clouds, 0)); put(4, light(e.horizon), c, def(e.stars, 0)); put(8, light(e.below), c, 1);
    put(12, lin(e.sunDisc), c * 1.5, 0); put(16, light(e.cloudCol || e.horizon), c, 0);
  } else {
    put(0, v.sky, 0.75, 0.35); put(4, v.fog.col, 1, 0); put(8, v.fog.col, 0.8, 1); put(12, v.sunCol, 0.5, 0); put(16, v.sky, 1.4, 0);
  }
}

/* ---------------------------------------------------- scenes without a file */

function lin(c) { return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)]; }
/** Light that the display curve turns into the colour an old-style sky or fog value showed. */
function light(c) {
  var o = [], i, y, a, b;
  for (i = 0; i < 3; i++) {
    y = Math.min(Math.pow(1 - Math.exp(-1.55 * c[i]), 2.2), 0.985); a = 2.51 - 2.43 * y; b = 0.03 - 0.59 * y;
    o.push((Math.sqrt(b * b + 0.56 * a * y) - b) / (2 * a));
  }
  return o;
}

/** Old-style environment -> the fields of a court file. */
function oldEnv(e) {
  var g = e.grade || {}, s = lin(e.sunCol), a = lin(e.skyCol), b = lin(e.groundCol), k;
  for (k = 0; k < 3; k++) { s[k] *= 1.7; a[k] *= 1.25; b[k] *= 1.1; }
  return { sunDir: e.sunDir, sunCol: s, sky: a, ground: b, exposure: 1,
    fog: { col: light(e.fogCol), sunCol: light(e.fogSun || e.fogCol), den: def(e.fogDensity, 0.008), h0: 0, hf: def(e.fogHeight, 0.03), max: def(e.fogMax, 0.9) },
    grade: { sat: g.sat, con: g.contrast, tint: g.tint, vig: g.vignette, grain: g.grain, bloom: g.bloom } };
}

/** meshes: arrays from geom.js (uploaded here) or meshes made by r.createMesh. */
Job.prototype._plain = function (meshes, env, lamps) {
  var s = this.scene, r = this.r, self = this, i;
  if (env) { s.env = envOf(oldEnv(env)); plainSky(s, env); } else plainSky(s, null);
  for (i = 0; i < meshes.length; i++) (function (d) {
    self.add(function () {
      var rec = d.vbo ? d : r.createMesh(d);
      rec.own = !d.vbo; rec.scene = s; rec.still = true; rec.fl = 2; rec.O = null;
      s._place(rec);
    });
  })(meshes[i]);
  for (i = 0; lamps && i < lamps.length; i++) {
    var l = lamps[i], c = lin(l.col);
    s.lights.push({ p: [l.x, l.y, l.z], c: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5], r: 5, fl: 0, now: 1 });
    s.glows.push({ p: [l.x, l.y, l.z], size: (l.size || 0.5) * 2, c: l.col });
  }
};

/** Old-style scene description { statics, env } for r.setScene. */
function wrap(r, old) {
  var j = new Job(r, '', null);
  j.todo.length = 0;
  j._plain(old.statics || [], old.env, null);
  j._finish();
  j.step(0);
  return j.scene;
}

/* ------------------------------------------------- what the scene derives from itself */

Job.prototype._finish = function () {
  var s = this.scene, r = this.r, self = this, go = null;
  this.add(function () { if (!r.failed.planar) s.planes = planesOf(s._bins); s._bins = null; });
  this.add(function () {
    if (!go && !s._piles.length) { s._mats = null; return true; }
    go = go ? go() : s._merge(s._piles.shift());
    return false;
  });
  this.add(function () { s._hang(); });
  this.add(function () {
    var L = s.statics, i, b, k, d = s.env.sunDir, B = s.basis, any = false, rec;
    // light space: across, up, towards the sun
    var rt = Math.abs(d[1]) > 0.999 ? [1, 0, 0] : unit([d[2], 0, -d[0]]);
    B[0] = rt[0]; B[1] = rt[1]; B[2] = rt[2];
    B[3] = d[1] * rt[2] - d[2] * rt[1]; B[4] = d[2] * rt[0] - d[0] * rt[2]; B[5] = d[0] * rt[1] - d[1] * rt[0];
    B[6] = d[0]; B[7] = d[1]; B[8] = d[2];
    for (i = 0; i < L.length; i++) any = any || (L[i].fl & 2) !== 0;
    for (i = 0; i < L.length; i++) {
      rec = L[i]; b = rec.bb;
      if (any ? rec.fl & 2 : !(rec.fl & 4)) s.mirrored.push(rec);
      // the light map holds the shadow of everything at rest; only what sways needs to cast again
      if (rec.fl & 1 && rec.mat.wind > 0) {
        s.casters.push(rec);
        for (k = 0; k < 8; k++) s.casterTop = Math.max(s.casterTop, B[6] * b[k & 1 ? 3 : 0] + B[7] * b[k & 2 ? 4 : 1] + B[8] * b[k & 4 ? 5 : 2]);
      }
    }
    // few changes of program and pictures: neighbours in the list share them; leaves come last
    L.sort(function (p, q) { return (p.late - q.late) || (p.mat.sh < q.mat.sh ? -1 : (p.mat.sh > q.mat.sh ? 1 : 0)) || (p.lmap - q.lmap) || (p.mat.name < q.mat.name ? -1 : (p.mat.name > q.mat.name ? 1 : 0)); });
    s._link();
    s._makeGlows();
    s.roomOn = s.files && s.id !== 'lobby';
    if (s.roomOn && s._pr) s.usual = s._typical();
  });
  this.add(function (ms) { return r.warm(ms, r.tier, s); });
  this.add(function () { r._fresh(); r._state(); if (r.tier > 0) s._shadowMap(); });
  this.add(function () { if (r.tier > 0) s._shine(); });
  this.add(function () { for (var i = 0; i < s.pools.length; i++) s._pool(s.pools[i]); if (i) r.rippleTex(); });
  this.add(function () { if (!r.studio) r.studio = studio(r); });                     // for the icons of the weapons
  if (r.tier > 0) {
    this.add(function () { s._cap = capture(s); });
    for (var f = 0; f < 6; f++) (function (f) { self.add(function () { s._cap.face(f); }); })(f);
    for (var l = 1; l < 9; l++) (function (l) { self.add(function () { s._cap.blur(l); }); })(l);
    this.add(function () { s.cube = s._cap.end(); s._cap = null; });
  }
};

/** Lamps and halos that hang in a lantern swing with it; halos flicker with their lamp. */
Scene.prototype._link = function () {
  var self = this, i, j, g;
  function near(p) {
    for (var k = 0; k < self.dynList.length; k++) {
      var d = self.dynList[k], v = d.pivot, y = v[1] - (d.len || 0);
      if (d.kind === 'lantern' && Math.abs(p[0] - v[0]) < 0.4 && Math.abs(p[2] - v[2]) < 0.4 && Math.abs(p[1] - y) < 0.6) return d;
    }
    return null;
  }
  function hang(e) {
    e.on = near(e.p);
    if (e.on) e.at = [e.p[0] - e.on.pivot[0], e.p[1] - e.on.pivot[1], e.p[2] - e.on.pivot[2]];
  }
  for (i = 0; i < this.lights.length; i++) { hang(this.lights[i]); if (this.lights[i].on) this.lights[i].on.light = this.lights[i]; }
  for (i = 0; i < this.glows.length; i++) {
    g = this.glows[i]; hang(g); g.lamp = null;
    for (j = 0; j < this.lights.length; j++) if (apart(g.p, this.lights[j].p) < 0.5) g.lamp = this.lights[j];
  }
};

/**
 * Find the places where a mirror shows at all: a picture of the floors from above, read back once and cut into rectangles of about a metre.
 * A dry court then pays for its mirror only while one of its wet corners is in view.
 */
Scene.prototype._shine = function () {
  var r = this.r, gl = r.gl, P = this.planes, N = 256, G = 32, S = N / G, L = this.statics.concat(this.pools), b = [1e9, 1e9, -1e9, -1e9], i, j, k, x, z, c, p, rec, T, q, run, m = this.macroRect;
  if (!P.length || P[0].spots) return;
  for (i = 0; i < P.length; i++) {
    p = P[i].bb; P[i].spots = [{ bb: p, k: 1 }];                    // until the picture says otherwise
    b = [Math.max(Math.min(b[0], p[0]), -48), Math.max(Math.min(b[1], p[2]), -48), Math.min(Math.max(b[2], p[3]), 48), Math.min(Math.max(b[3], p[5]), 48)];
  }
  T = r.target(N, N, { depth: true });
  if (!T.ok) { r._freeTarget(T); return; }
  var DX = b[2] - b[0], DZ = b[3] - b[1], cam = r._vp, px = new Uint8Array(N * N * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  gl.viewport(0, 0, N, N);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  m4.identity(cam);
  cam[5] = cam[10] = 0; cam[0] = 2 / DX; cam[12] = -1 - b[0] * 2 / DX; cam[9] = 2 / DZ; cam[13] = -1 - b[1] * 2 / DZ; cam[6] = -1 / 8;
  gl.disable(gl.CULL_FACE);
  q = r.fx1.shine || (r.fx1.shine = r._make(SH.shine(r.dev)));
  r._pass++;
  r._use(q);
  gl.uniform4f(q.u.uX, m[0], m[1], 1 / (m[2] - m[0]), 1 / (m[3] - m[1]));
  r._tex(r.U.tM, this.macro || r.blackTex);
  for (i = 0; i < L.length; i++) {
    rec = L[i];
    if (rec.vk !== 'R' || !(rec.fl & 4 || rec.mat.sh === 'water')) continue;
    gl.uniform4fv(q.u.uP, rec.mat.P); gl.uniform4fv(q.u.uQ, rec.q); gl.uniform4fv(q.u.uUQ, rec.uq);
    r._tex(r.U.tN, rec.mat.n);
    r._bind(rec);
    gl.drawElements(gl.TRIANGLES, rec.count, gl.UNSIGNED_SHORT, 0);
  }
  gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  r._freeTarget(T); r._state();
  var sums = P.map(function () { return new Float32Array(G * G); });
  for (z = 0, k = 0; z < N; z++) for (x = 0; x < N; x++, k += 4) {
    if (px[k] <= 60) continue;
    c = (px[k + 1] + px[k + 2] / 255) / 255 * 16 - 8;
    for (i = 0; i < P.length; i++) if (Math.abs(c - P[i].y) < 0.3) sums[i][(z / S | 0) * G + (x / S | 0)] += px[k] / (255 * S * S);
  }
  for (i = 0; i < P.length; i++) {
    p = P[i]; p.spots = [];
    var was = [], sum = sums[i];
    for (z = 0; z < G; z++) {
      var now = [];
      for (x = 0; x < G; x = j + 1) {
        for (j = x, c = 0; j < G && sum[z * G + j] > 0.015; j++) c += sum[z * G + j];
        if (j === x) continue;
        for (k = 0; k < was.length && (was[k].x !== x || was[k].j !== j); k++);
        if (k < was.length) { run = was[k]; run.c += c; run.n += j - x; } else { run = { x: x, j: j, z: z, c: c, n: j - x }; p.spots.push(run); }
        run.e = z + 1; now.push(run);
      }
      was = now;
    }
    // a hand's breadth wider on all sides
    for (k = 0; k < p.spots.length; k++) {
      run = p.spots[k];
      p.spots[k] = { bb: [b[0] + run.x * DX / G - 0.15, p.y - 0.05, b[1] + run.z * DZ / G - 0.15, b[0] + run.j * DX / G + 0.15, p.y + 0.05, b[1] + run.e * DZ / G + 0.15], k: run.c / run.n };
    }
  }
  this.planes = P.filter(function (p) { return p.spots.length > 0; });
};

/** Shadow of everything that stands still, seen from the sun, for fighters and other moving things. */
Scene.prototype._shadowMap = function () {
  var r = this.r, gl = r.gl, n = Math.min(R.TIERS[r.tier].still, r.maxTex), B = this.basis, i, k, x, y, d, list = [], T;
  if (this.still || !n || !r.highp || !this.statics.length) return;
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, d0 = 1e9, d1 = -1e9, b = BOUNDS, L = this.statics, m;
  function corner(b, k) {
    var p = b[k & 1 ? 3 : 0], q = b[k & 2 ? 4 : 1], s = b[k & 4 ? 5 : 2];
    x = B[0] * p + B[1] * q + B[2] * s; y = B[3] * p + B[4] * q + B[5] * s; d = B[6] * p + B[7] * q + B[8] * s;
  }
  for (k = 0; k < 8; k++) { corner(b, k); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  for (i = 0; i < L.length; i++) {
    if (L[i].mat.sh === 'glow') continue;
    var a = 1e9, e = -1e9, f = 1e9, g = -1e9, h = -1e9;
    for (k = 0; k < 8; k++) { corner(L[i].bb, k); a = Math.min(a, x); e = Math.max(e, x); f = Math.min(f, y); g = Math.max(g, y); h = Math.max(h, d); }
    if (e < x0 || a > x1 || g < y0 || f > y1 || h < d0) continue;
    list.push(L[i]);
    d1 = Math.max(d1, Math.min(h, d0 + 120));
  }
  T = r.target(n, n, { depth: true, nearest: true });
  if (!T.ok) { r._freeTarget(T); return; }
  d1 += 0.5; d0 -= 0.5;
  m = m4.create();
  var kx = 2 / (x1 - x0), ky = 2 / (y1 - y0), kz = 2 / (d1 - d0);
  m[0] = B[0] * kx; m[4] = B[1] * kx; m[8] = B[2] * kx; m[12] = -(x0 + x1) / 2 * kx;
  m[1] = B[3] * ky; m[5] = B[4] * ky; m[9] = B[5] * ky; m[13] = -(y0 + y1) / 2 * ky;
  m[2] = -B[6] * kz; m[6] = -B[7] * kz; m[10] = -B[8] * kz; m[14] = d1 * kz - 1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  gl.viewport(0, 0, n, n);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  r.both = true; r._cull = null;
  r.depthPass(list, m);
  r.both = false; r._cull = null;
  r.settle(T);
  this.still = { t: T, lv: m4.multiply(m4.create(), r._bias, m), texel: Math.max(x1 - x0, y1 - y0) / n, range: d1 - d0 };
};

/** Water surface: uniforms, and a picture of its bed from above (depth, and where the sun reaches the surface). */
Scene.prototype._pool = function (rec) {
  var r = this.r, gl = r.gl, b = rec.bb, y = b[4], W = rec.W = new Float32Array(16), info = null, i, w, x, z, a = new Float32Array(18), P = rec.mat.P;
  for (i = 0; i < this.water.length; i++) {
    w = this.water[i];
    if (Math.abs(w.y - y) < 0.12 && (!w.min || (w.min[0] < b[3] && w.max[0] > b[0] && w.min[1] < b[5] && w.max[1] > b[2]))) info = w;
  }
  W[0] = info && info.flow ? info.flow[0] : 0; W[1] = info && info.flow ? info.flow[1] : 0;
  var X0 = b[0] - 0.05, Z0 = b[2] - 0.05, DX = b[3] - b[0] + 0.1, DZ = b[5] - b[2] + 0.1;
  W[4] = X0; W[5] = Z0; W[6] = 1 / DX; W[7] = 1 / DZ;
  W[8] = P[0]; W[9] = P[1]; W[10] = P[2]; W[11] = info && info.murk ? info.murk : 1.5;
  this.probe(a, (b[0] + b[3]) / 2, y + 0.6, (b[2] + b[5]) / 2);
  W[12] = a[6]; W[13] = a[7]; W[14] = a[8];
  rec.scene = this;
  var n = DX > DZ ? [256, M.clamp(1 << Math.ceil(Math.log(256 * DZ / DX) / Math.LN2), 32, 256)] : [M.clamp(1 << Math.ceil(Math.log(256 * DX / DZ) / Math.LN2), 32, 256), 256];
  var T = r.target(n[0], n[1], { depth: true }), cam = m4.create(), p, k;
  rec.bed = T;
  if (!T.ok) { rec.bed = null; r._freeTarget(T); return; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  gl.viewport(0, 0, T.w, T.h);
  gl.clearColor(1, 1, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // straight down, 2 cm above the surface to 1.6 m below it; picture rows run along +z
  cam[5] = cam[10] = 0;
  cam[0] = 2 / DX; cam[12] = -1 - X0 * 2 / DX; cam[9] = 2 / DZ; cam[13] = -1 - Z0 * 2 / DZ; cam[6] = -2 / 1.62; cam[14] = (y + 0.02) * 2 / 1.62 - 1;
  gl.disable(gl.CULL_FACE);
  for (i = 0; i < this.statics.length; i++) {
    rec = this.statics[i]; k = rec.vk; w = rec.bb;
    if (rec.late || w[3] < X0 || w[0] > X0 + DX || w[5] < Z0 || w[2] > Z0 + DZ || w[1] > y || w[4] < y - 1.6) continue;
    p = r.fx1['bed' + k] || (r.fx1['bed' + k] = r._make(SH.bed(r.dev, k)));
    r._pass++;
    r._vp.set(cam);
    r._use(p);
    if (p.u.uQ) gl.uniform4fv(p.u.uQ, rec.q);
    if (p.u.uM) gl.uniformMatrix4fv(p.u.uM, false, r._ident);
    gl.uniform4f(p.u.uX, 0.02 / 1.62, 1.62 / 1.5, 0, 0);
    r._bind(rec);
    gl.drawElements(gl.TRIANGLES, rec.count, gl.UNSIGNED_SHORT, 0);
  }
  if (this.still) {
    p = r.fx1.bedSun || (r.fx1.bedSun = r._make(SH.bedSun(r.dev), ['aPos']));
    r.scene = this;
    r._block(0, y, 0, T.w, T.h, false);
    r._shadowBlock(false, true);
    r._use(p);
    r._tex(r.U.tDep, this.still.t.tex);
    gl.uniform4f(p.u.uX, y, 0, 0, 0);
    x = X0; z = Z0;
    gl.uniform4f(p.u.uD, x, z, DX, DZ);
  } else {
    // a weak phone has no such map: its light probes know roughly where the sun comes down
    var nx = M.clamp(Math.round(DX * 2), 2, 64), nz = M.clamp(Math.round(DZ * 2), 2, 64), px = new Uint8Array(nx * nz * 4), t = r.pixel([0, 0, 0, 0]);
    for (k = 1, z = 0; z < nz; z++) for (x = 0; x < nx; x++, k += 4) px[k] = Math.round(255 * M.clamp(this.sunVis(X0 + (x + 0.5) * DX / nx, y + 0.1, Z0 + (z + 0.5) * DZ / nz), 0, 1));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, nx, nz, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    r._use(r._fixed('copy'));
  }
  gl.colorMask(false, true, false, false);
  gl.disable(gl.DEPTH_TEST);
  r._full();
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.colorMask(true, true, true, true);
  if (t) { gl.deleteTexture(t); r._bt[0] = null; }
  r.settle(T);
};

/* -------------------------------------------------------- environment cube */

/** GGX sample directions for a roughness, with the mip level each one should read. */
function samples(rough, n, size) {
  var o = new Float32Array(n * 4), a2 = Math.pow(rough, 4), i, u, v, c, s, d, b, k, z;
  for (i = 0; i < n; i++) {
    u = (i + 0.5) / n; v = 0; b = 0.5;
    for (k = i; k; k >>= 1) { if (k & 1) v += b; b /= 2; }
    c = Math.sqrt((1 - u) / (1 + (a2 - 1) * u)); s = Math.sqrt(1 - c * c);
    z = 2 * c * c - 1;
    d = c * c * (a2 - 1) + 1;
    o[i * 4] = 2 * c * s * Math.cos(v * 6.28318); o[i * 4 + 1] = 2 * c * s * Math.sin(v * 6.28318); o[i * 4 + 2] = Math.max(z, 0);
    // solid angle of the sample against that of a texel
    o[i * 4 + 3] = Math.max(0, 0.5 * Math.log(4 * Math.PI * d * d / (n * a2) / (4 * Math.PI / (6 * size * size))) / Math.LN2 + 0.7);
  }
  return o;
}

/**
 * Photograph the court from s.eye into a cube, then blur a copy for every roughness. face(0..5) and blur(level) are slices of
 * the work; draw(cam, size) paints one face when it is not the court itself.
 */
function capture(s, draw, size) {
  var r = s.r, gl = r.gl, U = r.U, n = size || R.TIERS[r.tier].cube, N = 24, T = r.target(n, n, { depth: true }), cam = new R.Camera(), src = blank(), out = blank();
  cam.fovY = Math.PI / 2; cam.near = 0.1; cam.far = 600; cam.aspect = 1; cam.pos = s.eye.slice(0);
  function blank() {
    var t = gl.createTexture(), i, l;
    grab(t);
    for (l = 0; n >> l; l++) for (i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, l, gl.RGBA, n >> l, n >> l, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  /** Bind to the cube unit and make that unit active. */
  function grab(t) { r._bt[U.tC] = null; r._tex(U.tC, t, true); }
  function copyTo(t, f, l) { grab(t); gl.copyTexImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, l, gl.RGBA, 0, 0, n >> l, n >> l, 0); }
  function turn(f) { var a = FACES[f]; cam.axes(a[0], a[1], a[2], a[1] * a[5] - a[2] * a[4], a[2] * a[3] - a[0] * a[5], a[0] * a[4] - a[1] * a[3], a[3], a[4], a[5]); }
  return {
    face: function (f) {
      turn(f);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
      gl.viewport(0, 0, n, n);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (draw) draw(cam, n);
      else { r.scene = s; r.simplePass(cam, n, n); }
      copyTo(src, f, 0); copyTo(out, f, 0);
      if (f === 5) { grab(src); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }
    },
    blur: function (l) {
      var m = n >> l, f, H, p, i, D = new Float32Array(9);
      if (!m) return;
      p = r.fx1.blurC || (r.fx1.blurC = r._make(SH.prefilter(r.dev, N), ['aPos']));
      H = samples(Math.min(l / SH.CUBE_LODS, 1), N, n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
      gl.viewport(0, 0, m, m);
      gl.disable(gl.DEPTH_TEST);
      for (f = 0; f < 6; f++) {
        turn(f);
        for (i = 0; i < 3; i++) { D[i] = cam.fwd[i]; D[3 + i] = cam.right[i]; D[6 + i] = cam.up[i]; }
        r._use(p);
        grab(src);
        gl.uniform3fv(p.u.uD, D);
        gl.uniform4f(p.u.uX, m, l, 0, 0);
        gl.uniform4fv(p.u.uH, H);
        r._full();
        copyTo(out, f, l);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    },
    end: function () {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteTexture(src);
      r._freeTarget(T);
      r._bt[U.tC] = null;
      s.cubeBytes = Math.round(n * n * 4 * 6 * 4 / 3);
      r.mem.rt += s.cubeBytes;
      return out;
    }
  };
}

/** Called when the quality tier or the current scene changes: make what this tier needs and is still missing. */
Scene.prototype.fit = function (r) {
  if (!r.tier || !this.basis[7] || !this.statics.length) return;
  var keep = r.scene, c, i;
  if (this.still && this.cube) return;
  r._fresh(); r._state();
  this._shadowMap();
  this._shine();
  if (!this.cube) {
    c = capture(this);
    for (i = 0; i < 6; i++) c.face(i);
    for (i = 1; i < 9; i++) c.blur(i);
    this.cube = c.end();
  }
  r.scene = keep;
  r.gl.bindFramebuffer(r.gl.FRAMEBUFFER, null);
  r._rest();
};

/* ----------------------------------------------------------------- ending */

Scene.prototype.free = function () {
  var r = this.r, i, L = this.statics;
  if (!this.isScene) return;
  for (i = 0; i < L.length; i++) if (L[i].own !== false) r.deleteMesh(L[i]);
  for (i = 0; i < this.parts.length; i++) r.deleteMesh(this.parts[i]);
  for (i = 0; this.swing && i < this.swing.length; i++) r.deleteMesh(this.swing[i]);
  for (i = 0; i < this.pools.length; i++) { r._freeTarget(this.pools[i].bed); r.deleteMesh(this.pools[i]); }
  if (this.still) r._freeTarget(this.still.t);
  if (this.cube) { r.gl.deleteTexture(this.cube); r.mem.rt -= this.cubeBytes; }
  if (this.glowBuf) r.gl.deleteBuffer(this.glowBuf);
  this.statics = []; this.parts = []; this.pools = []; this.dynList = []; this.mirrored = []; this.casters = []; this.planes = [];
  this.still = this.cube = this.glowBuf = this._pr = this.swing = null; this.glowCount = 0;
  if (made[this.id] === this) delete made[this.id];
  if (r.scene === this) r.scene = null;
};

Scene.prototype.release = function () { this.props = null; if (!this.files) this.free(); };

/* ---------------------------------------------------- helpers of the renderer */

/** Neutral picture studio: soft boxes in a warm grey room, for icons. */
function studio(r) {
  var s = new Scene(r, 'studio'), a = s._amb = new Float32Array(18), c, i, p, D = new Float32Array(9), keep = r.scene;
  s.env = envOf({ sunDir: [0.55, 0.75, 0.38], sunCol: [1.15, 1.1, 1.0], sky: [0.62, 0.61, 0.6], ground: [0.22, 0.2, 0.18], exposure: 1, fog: { den: 0 }, grade: { vig: 0 } });
  var six = [0.75, 0.72, 0.68, 0.55, 0.47, 0.4, 1.05, 1.01, 0.96, 0.2, 0.18, 0.16, 0.62, 0.58, 0.54, 0.5, 0.52, 0.55];
  for (i = 0; i < 18; i++) a[i] = six[i];
  if (r.dev.highp || r.tier > 0) {
    p = r._make(SH.studio(r.dev), ['aPos']);
    c = capture(s, function (cam) {
      for (var k = 0; k < 3; k++) { D[k] = cam.fwd[k]; D[3 + k] = cam.right[k]; D[6 + k] = cam.up[k]; }
      r.gl.disable(r.gl.DEPTH_TEST);
      r._use(p);
      r.gl.uniform3fv(p.u.uD, D);
      r._full();
      r.gl.enable(r.gl.DEPTH_TEST);
      r.gl.depthMask(true);
    }, 128);
    for (i = 0; i < 6; i++) c.face(i);
    for (i = 1; i < 8; i++) c.blur(i);
    s.cube = c.end();
  }
  r.scene = keep;
  return s;
}

/** Tiling ripple picture for water, made once, while a scene with water is prepared. */
function ripples(r) {
  var gl = r.gl, T = r.target(256, 256, { mip: true, repeat: true }), p = r._make(SH.ripples(r.dev), ['aPos']);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  gl.viewport(0, 0, 256, 256);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  r._use(p);
  r._full();
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  r._bt[0] = null;
  r._tex(0, T.tex);
  gl.generateMipmap(gl.TEXTURE_2D);
  return T.tex;
}

/* -------------------------------------------------------------- interface */

module.exports = {
  prepare: function (r, id, world) {
    if (made[id]) return { step: function () { return true; }, prog: 1, done: true, scene: made[id] };
    if (busy[id]) return busy[id];
    var j = busy[id] = new Job(r, id, world), go = j.step;
    j.step = function (ms) {
      if (j.done || !go.call(j, ms)) return j.done;
      delete busy[id];
      if (j.scene.files) made[id] = j.scene;
      return true;
    };
    return j;
  },
  create: function (r, id, world) {
    var s = made[id];
    if (s) { s.world = world || s.world; return s; }
    var j = module.exports.prepare(r, id, world);
    j.step(0);
    return j.scene;
  },
  /** The finished scene of a court, or null. */
  get: function (id) { return made[id] || null; },
  freeAll: function (keep) {
    var id;
    for (id in made) if (id !== keep && id !== 'lobby') made[id].free();
    for (id in busy) if (id !== keep && id !== 'lobby') busy[id].cancel();
  },
  /** The file of a court turned out to be unusable: show the plain shapes of the world instead. */
  reject: function (id) { broken[id] = true; if (busy[id]) busy[id].cancel(); if (made[id]) made[id].free(); },
  /** The graphics context is gone, and everything in it: just forget. */
  forget: function () { made = {}; busy = {}; },
  /** True when the files of a scene are in memory or the scene is already built. */
  ready: function (id) { return !!made[id] || paths(id).length > 0; },
  wrap: wrap, studio: studio, ripples: ripples
};
