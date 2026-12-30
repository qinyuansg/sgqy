'use strict';
/**
 * Props: the set pieces of a court. The bell, gongs and lanterns are damped compound pendulums that take the real
 * momentum of whatever touches them, and ring; the waterwheel turns; dye vats leak through the holes shot into them;
 * hanging cloth swings. Matrices are in items[id].mat (world matrix of a mesh stored relative to its pivot);
 * scene.js draws the finished meshes with them. Without a loaded scene, plain shapes are drawn here.
 */
var M = require('./math');
var m4 = M.m4;
var Audio = require('./audio');
var Greybox = require('./greybox');
var World = require('./world').World;

var G = 9.81, RHO = 1.2;
var MAX_JETS = 6, ALL_JETS = 10;
/** dye colours of the vats, in order (vat0 ...) */
var DYE = Greybox.DYE;

function Props(world) {
  var i, d;
  this.w = world;
  this.items = {};                              // by id
  this.list = [];
  this.vats = [];                               // { id, i, x, z, r, open: radius inside the rim, level, col, jets: [{ x, y, z, nx, nz, r, v }] }
  this.cloth = {};                              // by solid id: { s: displacement in m, v: its speed }
  this.panels = [];
  this.hitN = [0, 1, 0]; this.hitItem = null;   // results of sweep()
  this.t = 0; this.scene = null; this.nJets = 0;
  this._o = [0, 0, 0];
  for (i = 0; i < world.dyn.length; i++) {
    d = world.dyn[i];
    if (d.kind === 'wheel') this._add({ id: d.id, kind: 'wheel', def: d, pivot: d.pivot, surf: d.surf, w0: d.rpm * M.TAU / 60, a: 0, mat: m4.create() });
    else this._hang(d);
  }
  for (i = 0; i < world.n; i++) {
    if (world.role[i] === 'vat') this.vats.push({ id: world.id[i], i: i, x: world.cx[i], z: world.cz[i], r: world.r[i], open: world.r[i] - 0.185, level: 0, col: DYE[this.vats.length % DYE.length], jets: [] });
    if (world.flag[i] & World.SOFT) { d = { id: world.id[i], i: i, s: 0, v: 0, by: null, inside: 0 }; this.cloth[d.id] = d; this.panels.push(d); }
  }
  this.reset();
  this._matrices();
}

/** A new round: vats are full again. */
Props.prototype.reset = function () {
  for (var i = 0; i < this.vats.length; i++) { var v = this.vats[i]; v.level = this.w.y1[v.i] - 0.1; v.jets.length = 0; }
  this.nJets = 0;
};

Props.prototype._add = function (it) { this.items[it.id] = it; this.list.push(it); return it; };

/**
 * A hanging body. l = pivot to centre of mass, I = moment of inertia about the pivot (Steiner), damp = 1/s,
 * area = what a blast or the wind can push against.
 */
Props.prototype._hang = function (d) {
  var it = { id: d.id, kind: d.kind, def: d, pivot: d.pivot, surf: d.surf || 'paper', mat: m4.create(), ax: 0, az: 0, wx: 0, wz: 0, quiet: 0, loud: 0, gust: this.list.length * 1.7 };
  if (d.kind === 'bell') {
    // a thin shell: radius of gyration from r^2 / 2 + h^2 / 12; most of the bronze sits in the thick lip
    var h = d.top - d.lip;
    it.l = d.pivot[1] - (d.lip + h * 0.4); it.m = d.mass; it.r = d.r; it.y0 = d.lip - d.pivot[1]; it.y1 = d.top - d.pivot[1];
    it.I = d.mass * (d.r * d.r * 0.81 / 2 + h * h / 12 + it.l * it.l); it.damp = 0.02; it.area = 2 * d.r * h;
    it.clap = { l: 1.5, ax: 0, az: 0, wx: 0, wz: 0, mat: m4.create() };          // the clapper hangs inside and lags behind
  } else if (d.kind === 'gong') {
    it.l = d.pivot[1] - d.cy; it.m = d.mass; it.r = d.r; it.half = d.th / 2; it.I = d.mass * (d.r * d.r / 4 + it.l * it.l); it.damp = 0.09;
    it.area = Math.PI * d.r * d.r; it.lock = true;                                // two ropes: it can only swing face on
  } else {
    it.l = d.l || 0.5; it.m = d.mass || 0.8; it.r = d.r || 0.19; it.I = it.m * (it.l * it.l + 0.4 * it.r * it.r); it.damp = 0.35; it.area = Math.PI * it.r * it.r;
  }
  it.k = it.m * G * it.l / it.I;                                                 // (2 pi / period)^2 for small swings
  it.drag = RHO / 2 * 0.6 * it.area * it.l * it.l * it.l / it.I;                 // air at big swings: times w^2
  it.top = d.kind === 'bell' || d.kind === 'gong' ? -2 : 0.26;                   // cosine of the angle where a lantern meets the branch or beam it hangs from: 75 degrees
  return this._add(it);
};

/** Lanterns belong to the scene file: hang them up when it is there. */
Props.prototype._adopt = function (scene) {
  this.scene = scene;
  for (var id in scene.dyn) {
    var d = scene.dyn[id];
    if (!this.items[id] && d.pivot) this._hang({ id: id, kind: 'lantern', pivot: d.pivot, mass: d.mass, l: d.len, r: d.r });
  }
};

/* ---------------------------------------------------------------- motion */

Props.prototype.update = function (dt, game) {
  if (game && game.scene && game.scene !== this.scene) this._adopt(game.scene);
  if (dt <= 0) return;
  this.t += dt;
  var n = Math.ceil(dt / 0.0084), h = dt / n, i, k, it, S = game && game.shots, wx = S && S.windX || 0, wz = S && S.windZ || 0;
  if (game) for (i = 0; i < game.actors.length; i++) if (game.actors[i].alive) this._touch(game.actors[i], dt);
  for (i = 0; i < this.list.length; i++) {
    it = this.list[i];
    if (it.quiet > 0) it.quiet -= dt;
    if (it.kind === 'wheel') { it.a = (it.a + it.w0 * (1 + 0.06 * Math.sin(it.a * 16) + 0.03 * Math.sin(this.t * 0.9)) * dt) % M.TAU; continue; }
    // breeze: 1 to 2 m/s of air, more when the rules bring wind; force = rho / 2 * cd * area * v^2
    var g = 1.4 + Math.sin(this.t * 0.7 + it.gust) + 0.5 * Math.sin(this.t * 1.9 + it.gust * 2), ux = wx * (0.8 + 0.2 * g) + g * 0.8, uz = wz * (0.8 + 0.2 * g) + g * 0.5;
    var f = RHO / 2 * 0.6 * it.area * Math.sqrt(ux * ux + uz * uz) * it.l / it.I;
    for (k = 0; k < n; k++) swing(it, h, ux * f, uz * f);
    if (it.clap) for (k = 0; k < n; k++) this._clapper(it, h);
  }
  this._matrices();
  this._leak(dt, game);
  this._billow(dt, wz);
};

/** One step of the pendulum equation; fx, fz = angular acceleration from outside along x and z. */
function swing(it, h, fx, fz) {
  var damp = it.damp + it.drag * Math.sqrt(it.wx * it.wx + it.wz * it.wz);
  it.bx = -it.k * Math.sin(it.ax) * Math.cos(it.az) - damp * it.wx - fz; it.bz = -it.k * Math.sin(it.az) * Math.cos(it.ax) - damp * it.wz + fx;
  if (it.lock) it.bx = 0;
  it.wx += it.bx * h; it.wz += it.bz * h;
  it.ax += it.wx * h; it.az += it.wz * h;
  var cx = Math.cos(it.ax), cz = Math.cos(it.az);
  if (cx * cz >= it.top) return;
  // no higher: it bumps against the branch and swings back
  var nx = Math.sin(it.ax) * cz, nz = Math.sin(it.az) * cx, l = Math.sqrt(nx * nx + nz * nz) || 1, v = (it.wx * nx + it.wz * nz) / l;
  if (v > 0) { it.wx -= 1.25 * v * nx / l; it.wz -= 1.25 * v * nz / l; }
}

/** The clapper hangs from the crown: it feels the acceleration of its hook and knocks against the lip on big swings. */
Props.prototype._clapper = function (it, h) {
  var c = it.clap, d = 0.5 / c.l, k = G / c.l;
  c.wx += (-k * Math.sin(c.ax) - 0.15 * c.wx - it.bx * d) * h; c.wz += (-k * Math.sin(c.az) - 0.15 * c.wz - it.bz * d) * h;
  c.ax += c.wx * h; c.az += c.wz * h;
  var rx = c.ax - it.ax, rz = c.az - it.az, a = Math.sqrt(rx * rx + rz * rz), lim = 0.42;
  if (a <= lim) return;
  rx /= a; rz /= a;
  c.ax = it.ax + rx * lim; c.az = it.az + rz * lim;
  var v = (c.wx - it.wx) * rx + (c.wz - it.wz) * rz;
  if (v > 0) { c.wx -= 1.4 * v * rx; c.wz -= 1.4 * v * rz; this._ring(it, v * 40); }
};

Props.prototype._matrices = function () {
  for (var i = 0; i < this.list.length; i++) {
    var it = this.list[i], m = it.mat, p = it.pivot;
    m4.fromTranslation(m, p[0], p[1], p[2]);
    if (it.kind === 'wheel') { m4.rotateZ(m, m, it.a); continue; }
    m4.rotateX(m, m, it.ax); m4.rotateZ(m, m, it.az);
    if (it.clap) { m4.fromTranslation(it.clap.mat, p[0], p[1], p[2]); m4.rotateX(it.clap.mat, it.clap.mat, it.clap.ax); m4.rotateZ(it.clap.mat, it.clap.mat, it.clap.az); }
  }
};

/** World position of the centre of mass. */
Props.prototype.centre = function (it, out) {
  var c = Math.cos(it.az);
  out[0] = it.pivot[0] + it.l * Math.sin(it.az); out[1] = it.pivot[1] - it.l * c * Math.cos(it.ax); out[2] = it.pivot[2] - it.l * c * Math.sin(it.ax);
  return out;
};

/* --------------------------------------------------------------- contact */

/** An impulse J (newton seconds) at a point: angular momentum about the pivot is r x J. */
Props.prototype.strike = function (it, x, y, z, jx, jy, jz) {
  var rx = x - it.pivot[0], ry = y - it.pivot[1], rz = z - it.pivot[2];
  if (!it.lock) it.wx += (ry * jz - rz * jy) / it.I;
  it.wz += (rx * jy - ry * jx) / it.I;
  // a lantern would fly apart in reality; its paper gives way instead
  var lim = it.kind === 'lantern' ? 6 : 3, w = Math.sqrt(it.wx * it.wx + it.wz * it.wz);
  if (w > lim) { it.wx *= lim / w; it.wz *= lim / w; }
  this._ring(it, Math.sqrt(jx * jx + jy * jy + jz * jz));
};

/** Bronze sounds louder the harder it is struck, and not again until the strike has died down a little. */
Props.prototype._ring = function (it, J) {
  var v = Math.min(1.25, 0.3 + 0.32 * Math.log(1 + J) / Math.LN10);
  if (J < 0.05 || (it.quiet > 0 && v < it.loud * 1.25)) return;
  it.quiet = it.kind === 'bell' ? 0.22 : 0.14; it.loud = v;
  this.centre(it, this._o);
  Audio.play3d(it.kind + '_hit', this._o[0], this._o[1], this._o[2], v, M.rand(0.985, 1.015));
};

/** Pressure wave: k = impulse per square metre at 1 m distance. */
Props.prototype.blast = function (x, y, z, k) {
  var i, it, o = this._o, dx, dy, dz, d, j;
  for (i = 0; i < this.list.length; i++) {
    it = this.list[i];
    if (it.kind === 'wheel') continue;
    this.centre(it, o);
    dx = o[0] - x; dy = o[1] - y; dz = o[2] - z; d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.1;
    if (d > 14) continue;
    j = k * it.area / Math.max(0.7, d) / d;
    this.strike(it, o[0], o[1], o[2], dx * j, dy * j, dz * j);
  }
  if (this.scene && this.scene.blast) this.scene.blast(x, y, z, Math.min(0.5, 0.02 * k), k > 20 ? 5 : 2.5);
  for (i = 0; i < this.panels.length; i++) {
    it = this.panels[i];
    dx = this.w.cx[it.i] - x; dy = 1.7 - y; dz = this.w.cz[it.i] - z; d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.1;
    if (d < 12) it.v += k * 0.35 * dz / d / Math.max(0.7, d);
  }
};

/** First hanging thing but `past` along a ray within maxT: distance or -1; leaves hitItem and hitN. */
Props.prototype.sweep = function (ox, oy, oz, dx, dy, dz, maxT, past) {
  var best = maxT, hit = null, n = this.hitN, t, i, it, o = this._o;
  for (i = 0; i < this.list.length; i++) {
    it = this.list[i];
    if (it.kind === 'wheel' || it === past) continue;       // the solids of the wheel are part of the court
    // cheap test first: a sphere around it
    this.centre(it, o);
    var lx = o[0] - ox, ly = o[1] - oy, lz = o[2] - oz, b = lx * dx + ly * dy + lz * dz, R = it.kind === 'bell' ? 1.6 : it.r + 0.05;
    if (lx * lx + ly * ly + lz * lz - (b > 0 ? b * b : 0) > R * R || b - R > best) continue;
    if (it.kind === 'lantern') { t = b - Math.sqrt(Math.max(0, it.r * it.r - (lx * lx + ly * ly + lz * lz - b * b))); if (t > 0 && t < best && lx * lx + ly * ly + lz * lz - b * b < it.r * it.r) { best = t; hit = it; n[0] = -dx; n[1] = -dy; n[2] = -dz; } continue; }
    // into the frame of the swinging body (it turns about its pivot by az, and by ax for the bell)
    var px = ox - it.pivot[0], py = oy - it.pivot[1], pz = oz - it.pivot[2], cz = Math.cos(it.az), sz = Math.sin(it.az), cx = Math.cos(it.ax), sx = Math.sin(it.ax), q, u, v, w;
    q = py * cx + pz * sx; pz = pz * cx - py * sx; py = q; u = dx; v = dy * cx + dz * sx; w = dz * cx - dy * sx;
    q = px * cz + py * sz; py = py * cz - px * sz; px = q; q = u * cz + v * sz; v = v * cz - u * sz; u = q;
    var nx = 0, ny = 0, nz = 0, A, B, C, D;
    if (it.kind === 'gong') {
      // a disc across x, centre l below the pivot
      if (Math.abs(u) < 1e-6) continue;
      t = ((u > 0 ? -it.half : it.half) - px) / u;
      if (t < 0 || t >= best) continue;
      A = py + v * t + it.l; B = pz + w * t;
      if (A * A + B * B > it.r * it.r) continue;
      nx = u > 0 ? -1 : 1;
    } else {
      // the bell: an upright cylinder between lip and crown, open below: from underneath the ray meets the inside
      R = it.r * 0.96;
      A = u * u + w * w; B = px * u + pz * w; C = px * px + pz * pz - R * R; D = B * B - A * C;
      if (A < 1e-9 || D < 0) continue;
      D = Math.sqrt(D); t = (-B - D) / A;
      if (t < 0 || py + v * t < it.y0 || py + v * t > it.y1) t = (-B + D) / A;
      if (t < 0 || t >= best || py + v * t < it.y0 || py + v * t > it.y1) continue;
      nx = (px + u * t) / R; nz = (pz + w * t) / R;
      if (nx * u + nz * w > 0) { nx = -nx; nz = -nz; }
    }
    best = t; hit = it;
    // normal back into the world
    q = nx * cz - ny * sz; ny = nx * sz + ny * cz; nx = q; q = ny * cx - nz * sx; nz = ny * sx + nz * cx; ny = q;
    n[0] = nx; n[1] = ny; n[2] = nz;
  }
  this.hitItem = hit;
  return hit ? best : -1;
};

/** A head in the way of a lantern: the light thing gives way and swings off. */
Props.prototype._bump = function (a, it) {
  var o = this._o, head = a.y + a.h - 0.12, dx, dz, d, v;
  if (head < it.pivot[1] - it.l - it.r - 0.12) return;                            // most of them hang higher
  this.centre(it, o);
  dx = o[0] - a.x; dz = o[2] - a.z; d = Math.sqrt(dx * dx + dz * dz) || 1e-3; v = Math.max(0, o[1] - head);
  v = (it.r + 0.12) * (it.r + 0.12) - v * v;
  if (v < d * d) return;
  dx /= d; dz /= d;
  v = Math.min(2.5, (Math.sqrt(v) - d) * 10) + Math.max(0, a.vx * dx + a.vz * dz) - it.l * (it.wz * dx - it.wx * dz);
  if (v <= 0) return;                                                             // already on its way
  v *= it.I / (it.l * it.l);
  this.strike(it, o[0], o[1], o[2], dx * v, 0, dz * v);
};

/** The bell is hollow, but its rim is not: a head that comes up under the bronze stops there, and from the side it is a wall. */
Props.prototype._rim = function (a, it) {
  var lip = it.def.lip, up = a.y + a.h - lip, dx = a.x - it.pivot[0], dz = a.z - it.pivot[2], d, k;
  if (up <= 0) return;
  d = Math.sqrt(dx * dx + dz * dz);
  if (d > it.r + 0.11 || d < it.r - 0.21) return;                                 // a head is 22 cm wide, the bronze 10 cm thick
  if (a.py + a.h <= lip + 1e-6) {
    if (a.vy > 0) { this.strike(it, a.x, lip, a.z, 0, 6 * a.vy, 0); a.vy = 0; }   // head and neck weigh about 6 kg
    a.y -= up;
    return;
  }
  k = (d > it.r - 0.05 ? it.r + 0.11 : it.r - 0.21) - d; dx /= d; dz /= d;
  d = a.vx * dx + a.vz * dz;
  if (d * k < 0) { a.vx -= d * dx; a.vz -= d * dz; }
  a.nudge(this.w, dx * k, dz * k);
};

/** A courier walks into whatever hangs in the way, or through cloth. */
Props.prototype._touch = function (a, dt) {
  var i, it, d, s;
  for (i = 0; i < this.list.length; i++) {
    it = this.list[i];
    if (it.kind === 'lantern') this._bump(a, it); else if (it.kind === 'bell') this._rim(a, it);
    if (it.kind !== 'gong') continue;
    d = a.z - it.pivot[2];
    if (d > it.r + 0.25 || d < -it.r - 0.25 || a.y + a.h < it.def.cy - it.r) continue;
    s = a.x - (it.pivot[0] + Math.tan(it.az) * it.l);
    if (s > 0.36 || s < -0.36) continue;
    // the body pushes the disc away until they no longer overlap
    var want = (s > 0 ? -1 : 1) * Math.min(2.2, (0.36 - Math.abs(s)) / it.l / 0.07), rel = want - it.wz;
    if (rel * want <= 0) continue;
    if (Math.abs(rel) > 0.7) this._ring(it, it.I / it.l * Math.abs(rel) * 0.12);
    it.wz = want;
  }
  for (i = 0; i < this.panels.length; i++) {
    it = this.panels[i];
    var w = this.w, k = it.i;
    d = a.z - w.cz[k];
    if (d > 0.45 || d < -0.45 || a.x < w.x0[k] - 0.2 || a.x > w.x1[k] + 0.2) { if (it.by === a) it.by = null; it.inside &= ~(1 << a.id); continue; }
    it.v = M.damp(it.v, a.vz * 0.8, 9, dt);
    if (a.speed <= 0.8) continue;
    if (!it.by || !it.by.alive) it.by = a;                                       // the wave runs out from him, see scene.js
    if (!(it.inside & 1 << a.id)) { it.inside |= 1 << a.id; Audio.play3d('robe', a.x, a.y + 1.2, a.z, 0.6); }       // everybody rustles once
  }
};

/** Something passes through cloth i and leaves a little momentum in the 0.15 kg of fabric around the hole; a wave runs out from there. */
Props.prototype.brush = function (i, x, y, z, jx, jz) {
  var c = this.cloth[this.w.id[i]], s = this.scene, J = Math.sqrt(jx * jx + jz * jz), k = Math.min(0.4, 0.1 * Math.sqrt(J)) / (J || 1);
  if (c) c.v = M.clamp(c.v + jz * 0.015 / 0.15, -4, 4);
  if (s && s.poke) s.poke(x, y, z, jx * k, 0, jz * k, 0.5);
};

/** Hanging cloth is a damped spring; all of it hangs across z. */
Props.prototype._billow = function (dt, wz) {
  for (var i = 0; i < this.panels.length; i++) {
    var c = this.panels[i], f = (1.2 + Math.sin(this.t * 0.8 + i * 2)) * 0.25 + wz * Math.abs(wz) * 0.02;
    c.v += (-14 * c.s - 1.6 * c.v + f) * dt;
    c.s = M.clamp(c.s + c.v * dt, -0.9, 0.9);
  }
};

/* ------------------------------------------------------------------ vats */

/** A hole in the wall of a vat: e = energy into the surface in joules. Below 25 J the glaze only chips. */
Props.prototype.puncture = function (i, x, y, z, nx, ny, nz, e, def) {
  var v = null, k, j;
  for (k = 0; k < this.vats.length; k++) if (this.vats[k].i === i) v = this.vats[k];
  if (!v || e < 25 || ny > 0.5 || y < 0.04 || y > v.level - 0.02) return;
  var r = def.dart ? 0.012 : (def.kind === 'sniper' ? 0.022 : 0.015);
  if (v.jets.length >= MAX_JETS || this.nJets >= ALL_JETS) return;
  for (k = 0; k < v.jets.length; k++) {
    j = v.jets[k];
    if (Math.abs(j.x - x) + Math.abs(j.y - y) + Math.abs(j.z - z) < 0.06) { j.r = Math.min(0.03, j.r + 0.006); return; }        // the same hole again
  }
  var l = Math.sqrt(nx * nx + nz * nz) || 1;
  v.jets.push({ x: x, y: y, z: z, nx: nx / l, nz: nz / l, r: r, v: 0 });
  this.nJets++;
  Audio.play3d('splash', x + nx * 0.1, y, z + nz * 0.1, 0.35, 1.3);
};

/** Torricelli: the jet leaves at sqrt(2 g h), the level sinks by what has run out, the jet dies with the level. */
Props.prototype._leak = function (dt, game) {
  for (var i = 0; i < this.vats.length; i++) {
    var v = this.vats[i], out = 0, area = Math.PI * (v.r - 0.08) * (v.r - 0.08);
    for (var k = v.jets.length - 1; k >= 0; k--) {
      var j = v.jets[k], h = v.level - j.y;
      if (h < 0.004) { v.jets.splice(k, 1); this.nJets--; continue; }
      j.v = Math.sqrt(2 * G * h);
      out += 0.62 * Math.PI * j.r * j.r * j.v;                                   // the jet is narrower than its hole
      if (game) game.fx.jet(j.x + j.nx * 0.02, j.y, j.z + j.nz * 0.02, j.nx * j.v * 0.97, 0, j.nz * j.v * 0.97, v.col);
    }
    v.level -= out / area * dt;
  }
};

/* --------------------------------------------------------------- drawing */

/** Only for pieces the loaded scene does not bring itself. */
Props.prototype.draw = function (r) {
  var dyn = this.scene ? this.scene.dyn : null;
  for (var i = 0; i < this.list.length; i++) {
    var it = this.list[i];
    if (dyn && dyn[it.id]) continue;
    r.draw(Greybox.mesh(r, it.kind, it.def), it.mat, 1, null, 0.3);
  }
};

module.exports = Props;
