'use strict';
/**
 * What happens when: the events of the simulation turned into bodies, marks and lights (methods of FX, see fx.js).
 *
 *   surfaceHit(surf, x, y, z, nx, ny, nz, ux, uy, uz, e)   something hit a surface: normal n, direction of flight u, e joules went in
 *   stick(id, x, y, z, ux, uy, uz)                         and its dart stays there (right after surfaceHit)
 *   bodyHit(x, y, z, dx, dy, dz, col, isHead)              paper and thread come off a courier's robe
 *   muzzle(id, x, y, z, dx, dy, dz, isPlayer)              a weapon goes off; for the player: the point where the muzzle is seen
 *   blast(kind, x, y, z, radius)                           'cracker' | 'rocket' | 'slam' | 'bell' (the Soul Bell rings: only what lies on the floor jumps)
 *   footstep(surf, x, y, z, yaw, side, speed)              side 0 = left, 1 = right foot
 *   splash(x, y, z, size)                                  something enters water at height y; size 0.05 (needle) .. 0.9 (a person)
 *   jet(x, y, z, vx, vy, vz, col)                          a stream leaves a hole; call it every frame while it runs
 *   flame(x, y, z, vx, vy, vz, life, s0, s1, heat)         a lick of fire that grows from s0 to s1 metres; heat 1 = orange, 1.5 = nearly white
 *   fold(x, y, z, dx, dz, n), heal(x, y, z), gold(x, y, z, n), celebrate(x, y, z, n)
 *   unfold(x, y, z, courier, dye), echo(x, y, z, courier, dye)       dye = id of data.js PALETTES; without it the dye of whoever stands there
 *
 * Sizes follow the energy: the volume of what breaks out grows with e, its width with the cube root of e.
 */
var M = require('./math');
var ARMS = require('./arms');
var DATA = require('./data');
var GROUND = require('./fx_ground');
var Pool = require('./fx_pool');
var LOOSE = require('./decals').LOOSE;

var rand = M.rand, TAU = M.TAU;

/** Fresh dust of a surface: linear colour. Some courts are built of other stone. */
var TONE = {
  stone: [0.52, 0.53, 0.55], sandstone: [0.72, 0.45, 0.27], wood: [0.44, 0.31, 0.19], bronze: [0.27, 0.31, 0.26], ceramic: [0.60, 0.61, 0.59], plaster: [0.86, 0.83, 0.77],
  moss: [0.11, 0.09, 0.055], gravel: [0.32, 0.32, 0.31], snow: [0.90, 0.94, 1], cloth: [0.56, 0.50, 0.43], paper: [0.84, 0.77, 0.63], leaf: [0.20, 0.23, 0.12], sand: [0.80, 0.60, 0.40], water: [0.8, 0.86, 0.9], air: [0.6, 0.6, 0.6]
};
var LOCAL = {
  foundry: { stone: [0.58, 0.36, 0.22], sandstone: [0.68, 0.39, 0.20], sand: [0.72, 0.48, 0.28], plaster: [0.80, 0.52, 0.26], cloth: [0.70, 0.36, 0.12], ceramic: [0.62, 0.45, 0.33] },
  hollow: { stone: [0.42, 0.45, 0.46], wood: [0.36, 0.27, 0.20] },
  sunken: { stone: [0.60, 0.47, 0.33], sandstone: [0.64, 0.48, 0.32], sand: [0.70, 0.54, 0.37], bronze: [0.30, 0.27, 0.19] },
  lobby: { sandstone: [0.66, 0.50, 0.33], sand: [0.72, 0.55, 0.36] }
};
/** Freshly broken surfaces: wood and bronze have a stronger colour than their dust, sandstone is paler than its weathered skin, or a chip in the shade looks like an ember. */
var BARE = { stone: [0.58, 0.59, 0.61], sandstone: [0.65, 0.45, 0.335], wood: [0.62, 0.46, 0.29], bronze: [0.80, 0.50, 0.23] };
/**
 * What the surfaces look like before anything hits them: mean linear colour of the court's pictures. A mark is as much brighter than its surroundings as the
 * fresh material is. Lacquered wood, bark, bronze and paper are missing on purpose: see decals.js.
 */
var OLD = {
  court: { stone: [0.092, 0.095, 0.10], rock: [0.157, 0.157, 0.14] },
  foundry: { stone: [0.32, 0.19, 0.135], sandstone: [0.32, 0.19, 0.135] },
  hollow: { stone: [0.13, 0.13, 0.135], plaster: [0.26, 0.245, 0.235] },
  sunken: { stone: [0.38, 0.31, 0.24], sandstone: [0.38, 0.31, 0.24], bronze: [0.19, 0.145, 0.095], sand: [0.47, 0.385, 0.285] },
  any: { stone: [0.15, 0.15, 0.15], sandstone: [0.35, 0.22, 0.14], ceramic: [0.25, 0.25, 0.24], plaster: [0.45, 0.42, 0.37], snow: [0.80, 0.84, 0.89], sand: [0.51, 0.32, 0.19], moss: [0.06, 0.08, 0.018], gravel: [0.20, 0.20, 0.20], leaf: [0.06, 0.08, 0.02] }
};
/** Ground whose visible surface goes up and down around the flat top of its solid, and by how much, metres. */
var ROUGH = { snow: 1, moss: 1, gravel: 1, sand: 1, stone: 1, sandstone: 1 }, BUMP = 0.012;
/** What a court is built of although its solids say something else: only the lining of the dye vats is glazed, their walls are stone. */
var LOOKS = { foundry: { ceramic: 'sandstone' } };
/** Paper, thread and lacquer of the two couriers. */
var ROBE = {
  ibis: { robe: [[0.055, 0.055, 0.062], [0.10, 0.095, 0.10], [0.50, 0.055, 0.03]], mask: [0.80, 0.73, 0.60], plume: [0.52, 0.05, 0.025] },
  hart: { robe: [[0.035, 0.05, 0.15], [0.06, 0.08, 0.23], [0.22, 0.09, 0.30]], mask: [0.06, 0.08, 0.26], plume: [0.72, 0.47, 0.15] }
};
/** The same for a courier who wears a dye of data.js: a darker weave, the dye itself, its trim. Made once per dye. */
function clothes(courier, dye) {
  var H = ROBE[courier] || ROBE.ibis, p = DATA.PALETTES && DATA.PALETTES[dye], b, t, i;
  if (!p || p.own || dye === 'glacier' || p.body === undefined) return H;
  H.dyed = H.dyed || {};
  if (H.dyed[dye]) return H.dyed[dye];
  b = M.hex(p.body); t = M.hex(p.trim);
  for (i = 0; i < 3; i++) { b[i] = Math.pow(b[i], 2.2); t[i] = Math.pow(t[i], 2.2); }
  return (H.dyed[dye] = { robe: [[b[0] * 0.55, b[1] * 0.55, b[2] * 0.55], b, t], mask: H.mask, plume: H.plume });
}
var IVORY = [0.80, 0.73, 0.58], VERMILION = [0.56, 0.05, 0.028], INDIGO = [0.05, 0.075, 0.24], GOLD = [0.95, 0.62, 0.20], SMOKE = [0.80, 0.80, 0.79], SOOT = [0.30, 0.29, 0.28], WHITE = [1, 1, 1];
var FLASH = [1, 0.66, 0.34], _c = [0, 0, 0];
var SPLIT = [0.62, 0.46, 0.29], THREAD = [0.66, 0.5, 0.32], PATINA = [0.20, 0.36, 0.29], GLAZE = [0.62, 0.68, 0.66], BLOSSOM = [1, 0.84, 0.88], LEAF = [0.26, 0.32, 0.13], GREEN = [0.10, 0.14, 0.035], TEA = [0.32, 0.42, 0.16], CHAR = [0.12, 0.10, 0.09], KNOCK = [0.62, 0.58, 0.52];
/** What a blow throws up from the floor, and how deep a dart goes into it (share of its length). */
var SPOIL = { snow: 'clump', wood: 'splinter', moss: 'crumb', sand: 'crumb' }, DEEP = { snow: 0.42, sand: 0.42, leaf: 0.35, moss: 0.3, cloth: 0.42 };
var LACQUER = [0.42, 0.035, 0.02], CHIPS = ['stone0', 'stone1', 'stone2'], _down = [0, -1, 0];

/** Scratch of the impact that is being painted: normal, direction in which spoil leaves, direction of flight; the wall before a muzzle. */
var _n = [0, 1, 0], _d = [0, 1, 0], _u = [0, -1, 0], _w = [0, 0, 1], _o = { r: 1, g: 1, b: 1, stain: 0, life: 90, fade: 12, print: 0, mirror: 0, item: null, lift: 0, gx: 0, gy: 0, gz: 0, smooth: false, was: null };
/** The point of the impact that is being painted, while it is looked for; what breaks a dart. */
var _p = [0, 0, 0], HARD = { stone: 1, sandstone: 1, bronze: 1, ceramic: 1 };

var PIECE = 0.055;                                                                  // seconds of flow in one piece of a stream
var WAYS = 16;                                                                      // directions in which a blast looks for walls

/** Slope at a place of the height h; 12 cm to one side it is a, to the other b; -1 = nothing is there: snow gets thin towards an edge. */
function lean(a, h, b) { h = Math.min(h, 0); return M.clamp(((a < -0.5 ? h : a) - (b < -0.5 ? h : b)) / 0.24, -0.6, 0.6); }

/** How far in front of its solid what one sees stands at a place next to one where that is h; NaN beyond an edge. t = entry of fx_ground.js */
function beside(t, x, y, z, h) { var d = GROUND.face(t, x, y, z, _n[0], _n[2]); return Math.abs(d - h) > 0.08 ? NaN : d; }

/** Three real numbers? */
function place(x, y, z) { return x - x + y - y + z - z === 0; }

function unit(v, x, y, z, fx, fy, fz) {
  var l = Math.sqrt(x * x + y * y + z * z);
  if (l > 1e-5 && l < 1e9) { v[0] = x / l; v[1] = y / l; v[2] = z / l; } else { v[0] = fx; v[1] = fy; v[2] = fz; }
  return v;
}

module.exports = function (FX) {
  var K = null, X = FX.prototype;

  X.initEvents = function () { K = this.K; this.hits = 0; this.hitT = -1; this.mag = 1; this.loft = 1; this.packed = false; this.skin = false; this.partyT = -9; this.floorSurf = 'stone'; this.room = new Float32Array(WAYS * 4); this.roomX = this.roomZ = 0; this.wall = -1; this.tight = false; this.deep = 0.1; this.on = ''; this.wetT = -1; };

  /** Dust colour of a surface in this court. */
  X.tone = function (surf) { var l = LOCAL[this.court]; return (l && l[surf]) || TONE[surf] || TONE.stone; };

  /**
   * What one sees on the floor or on the thing at (x, y, z), whose solid is made of surf: 'snow', 'sand', 'moss', 'gravel' or surf itself; a snowed-in rock can be bare there.
   * this.deep = how far it stands above the top of the solid (0 for a film) or below it (< 0).
   */
  X.cover = function (surf, x, y, z) {
    var t = GROUND.thing(this.court, x, z, y), c = surf !== 'water' ? GROUND.at(this.court, x, z, y) : '';
    this.deep = t || c === 'snow' ? GROUND.depth(this.court, x, z, y) : 0;
    if (this.deep < -0.5) this.deep = 0;
    return c || (t && surf === 'snow' ? 'stone' : surf);
  };
  /**
   * Marks lie on what one sees, not under the snow, above a planter that is not full or in the air beside a trunk, and lean with it; on rough ground a finger's breadth higher, or its bumps would
   * cut them. this.on = what they are made on. False where the solid is wider than the thing, or on the edge of a post: there is nothing to lie on.
   */
  X._lie = function (x, y, z) {
    var c = this.court, up = _n[1] > 0.7, flat = Math.abs(_n[1]) > 0.7, t = flat ? null : this.last.side, h, a, b, d, e, n;
    _o.smooth = this.on === 'wood' && !flat;                                         // boards, posts, lacquer
    _o.gx = _o.gy = _o.gz = _o.lift = 0; _o.was = (OLD[c] && OLD[c][this.on]) || OLD.any[this.on] || null;
    if (t) {
      if ((h = GROUND.face(t, x, y, z, _n[0], _n[2])) < -5) return false;
      // a shot between posts, or past the corner of a board, meets the next one from the side: that face is not in the table
      if (t[5] > 0) { a = x - (t[0] + t[2]) / 2; b = z - (t[1] + t[3]) / 2; d = Math.sqrt(a * a + b * b) - t[5]; } else d = Math.abs(_n[0]) > Math.abs(_n[2]) ? (_n[0] > 0 ? x - t[2] : t[0] - x) : (_n[2] > 0 ? z - t[3] : t[1] - z);
      if (d < h - 0.08) return false;
      a = beside(t, x - _n[2] * 0.06, y, z + _n[0] * 0.06, h); b = beside(t, x + _n[2] * 0.06, y, z - _n[0] * 0.06, h); d = beside(t, x, y + 0.06, z, h); e = beside(t, x, y - 0.06, z, h);
      n = (a !== a) + (b !== b) + (d !== d) + (e !== e);
      if (n > 1) return false;
      a = M.clamp(((a !== a ? h : a) - (b !== b ? h : b)) / 0.12, -0.6, 0.6); _o.gx = -_n[2] * a; _o.gz = _n[0] * a; _o.gy = M.clamp(((d !== d ? h : d) - (e !== e ? h : e)) / 0.12, -0.6, 0.6);
      _o.lift = h;
      return true;
    }
    if (!up) return true;
    if ((h = GROUND.depth(c, x, z, y)) < -0.5) return false;
    _o.lift = ROUGH[this.on] ? h + BUMP : h;
    if (h) { t = GROUND.thing(c, x, z, y); _o.gx = lean(this._on(t, x + 0.12, y, z), h, this._on(t, x - 0.12, y, z)); _o.gz = lean(this._on(t, x, y, z + 0.12), h, this._on(t, x, y, z - 0.12)); }
    return true;
  };
  /** How far what one sees at (x, z) stands above the top of the solid there, which is near y; -1 beyond the edge of the thing t. */
  X._on = function (t, x, y, z) { return t && GROUND.thing(this.court, x, z, y) !== t ? -1 : GROUND.depth(this.court, x, z, y); };

  /** Interface colours are bright; cloth and paper of that hue are not. */
  X.dull = function (c) {
    if (!c) return IVORY;
    var y = (c[0] + c[1] + c[2]) / 3, i;
    for (i = 0; i < 3; i++) _c[i] = Math.pow(M.clamp01(y + (c[i] - y) * 0.75), 2.2) * 0.7 + 0.02;
    return _c;
  };

  /**
   * Fewer bodies far away: 1 close by, 0.35 beyond 30 m. What is thrown is drawn a little larger than life the farther
   * away it is (mag), or nobody would see a chip of a centimetre across the court.
   */
  X.near = function (x, y, z) {
    var E = this.S.eye, d = Math.sqrt((x - E[0]) * (x - E[0]) + (y - E[1]) * (y - E[1]) + (z - E[2]) * (z - E[2]));
    this.mag = 1 + M.clamp((d - 2) * 0.075, 0, 1);
    return d < 11 ? 1 : Math.max(0.35, 1 - (d - 11) * 0.045);
  };

  /**
   * n bodies of one kind (a fraction = a chance) from a point: direction d, open 0 = all the same way .. 1 = half the sky; speed, life, size; grow = size at the end /
   * size at the start; colour c, opacity a. loft < 1: paper stays in a bunch longer and gets farther. When wall is set (or an impact is being painted: skin) they leave the plane
   * through the point with the normal _n: soft ones fade towards it, solid ones cannot get through.
   */
  X.burst = function (kind, n, x, y, z, d, open, v0, v1, l0, l1, s0, s1, grow, c, a, wall) {
    var i, q, v, s, k, ex, ey, ez, p = this.P, big = p.LIST[kind].k ? this.mag : 1 + (this.mag - 1) * 0.3;
    n = Math.floor(n + Math.random());
    for (i = 0; i < n; i++) {
      // a random direction, pushed towards d
      v = Math.random() * TAU; ey = rand(-1, 1); q = Math.sqrt(1 - ey * ey); ex = Math.cos(v) * q; ez = Math.sin(v) * q;
      ex = d[0] * (1.05 - open) + ex * open; ey = d[1] * (1.05 - open) + ey * open; ez = d[2] * (1.05 - open) + ez * open;
      if (wall || this.skin) { q = ex * _n[0] + ey * _n[1] + ez * _n[2]; if (q < 0.05) { ex += _n[0] * (0.1 - q * 1.6); ey += _n[1] * (0.1 - q * 1.6); ez += _n[2] * (0.1 - q * 1.6); } }
      q = Math.random(); v = v0 + (v1 - v0) * q;                                    // slow ones are as common as fast ones
      s = (s0 + (s1 - s0) * Math.random() * Math.random()) * big;                  // small ones are more common
      k = p.add(kind, x + ex * s, y + ey * s, z + ez * s, ex * v, ey * v, ez * v, rand(l0, l1), s, s * grow);
      q = rand(0.86, 1.12);
      p.tint(k, Math.min(1, c[0] * q), Math.min(1, c[1] * q), Math.min(1, c[2] * q), a);
      if (p.LIST[kind].late) { p.heat[k] = this.loft; if (this.packed) p.flag[k] |= Pool.PACKED; }
      if (wall || this.skin) p.plane(k, _n[0], _n[1], _n[2], (ex * _n[0] + ey * _n[1] + ez * _n[2]) * s);
      else if (this.tight) this._keep(k);
    }
    return k;
  };

  /** A mark on the surface with the normal _n; c = linear colour of the fresh material that shows in it, stain = how much this colour covers the rest too. */
  X.mark = function (pic, x, y, z, ux, uy, uz, sx, sy, a, c, life, stain) {
    _o.r = c[0]; _o.g = c[1]; _o.b = c[2]; _o.stain = stain || 0; _o.life = life || 90; _o.fade = 12; _o.print = 0; _o.mirror = 0; _o.item = this.last.item;
    if (!this._lie(x, y, z)) return -1;
    return this.D.mark(pic, x, y, z, _n[0], _n[1], _n[2], ux, uy, uz, sx, sy, a, _o);
  };

  /** The bell, gong or lantern this point lies on, if any. */
  X._hanging = function (x, y, z) {
    var L = this.props && this.props.list, i, it, m, dx, dy, dz, ly, r;
    if (!L) return null;
    for (i = 0; i < L.length; i++) {
      it = L[i]; m = it.mat;
      if (it.kind === 'wheel' || !m || !it.r) continue;
      dx = x - m[12]; dy = y - m[13]; dz = z - m[14]; ly = m[4] * dx + m[5] * dy + m[6] * dz;
      r = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - ly * ly));
      if (r < it.r + 0.1 && ly < 0.1 && ly > -(it.l || 1) - (it.y0 === undefined ? it.r + 0.1 : 1)) return it;
    }
    return null;
  };

  /* --------------------------------------------------------------- impacts */

  /** What each surface does. k = size, m = how many, g = 0 straight on .. 1 grazing, e = joules. Uses _n, _d, _u. */
  var HIT = {
    stone: function (x, y, z, k, m, g, e) {
      var c = this.tone('stone');
      this.spurt(x, y, z, k, m, c, 0.95);
      this.burst(K.dust, 4 * m, x, y, z, _d, 0.5, 0.8, 3.2, 0.6, 1.4, 0.04 * k, 0.065 * k, 3.6, c, 0.62, 1);
      this.burst(K.chip, 9 * m, x, y, z, _d, 0.6, 1.4, 6.5, 0.9, 2.2, 0.004, 0.016 * k, 1, c, 1);
      this.burst(K.crumb, 6 * m, x, y, z, _d, 0.7, 0.8, 4, 0.6, 1.4, 0.002, 0.005, 1, c, 1);
      if (e > 25) this.sparks(x, y, z, (1 + 4 * g) * m * 0.7, 3, 11, 2050);
      this.mark(M.pick(CHIPS), x, y, z, g > 0.7 ? _u[0] : 0, g > 0.7 ? _u[1] : 0, g > 0.7 ? _u[2] : 0, 0.062 * k * (1 + g * 0.7), 0.062 * k, 1, BARE[this.court === 'foundry' ? 'sandstone' : 'stone']);
    },
    sandstone: function (x, y, z, k, m) {
      var c = this.tone('sandstone');
      this.spurt(x, y, z, k * 1.15, m, c, 0.95);
      this.burst(K.dust, 5 * m, x, y, z, _d, 0.5, 0.7, 2.8, 1, 2.2, 0.05 * k, 0.075 * k, 4.2, c, 0.6, 1);
      this.burst(K.haze, 2 * m, x, y, z, _d, 0.6, 0.3, 0.9, 2.4, 3.8, 0.11 * k, 0.15 * k, 3, c, 0.2, 1);
      this.burst(K.crumb, 12 * m, x, y, z, _d, 0.65, 1, 4.6, 0.8, 1.8, 0.0025, 0.009 * k, 1, c, 1);
      this.burst(K.chip, 3 * m, x, y, z, _d, 0.6, 1, 4, 0.8, 1.8, 0.005, 0.015 * k, 1, c, 1);
      this.mark(M.pick(CHIPS), x, y, z, 0, 0, 0, 0.075 * k, 0.075 * k, 1, BARE.sandstone);
    },
    wood: function (x, y, z, k, m, g) {
      var c = this.tone('wood'), w = this.world, i = this.last.solid, ax = 0, ay = 0, az = 0;
      this.burst(K.splinter, 8 * m, x, y, z, _d, 0.55, 1.4, 6, 0.9, 2.2, 0.012, 0.045 * k, 1, SPLIT, 1);
      this.burst(K.fibre, 5 * m, x, y, z, _d, 0.65, 0.8, 3.4, 0.8, 1.6, 0.008, 0.02, 1, THREAD, 0.95);
      this.burst(K.dust, 3 * m, x, y, z, _d, 0.5, 0.5, 2.2, 0.4, 0.9, 0.032 * k, 0.05 * k, 3.2, c, 0.46, 1);
      this.burst(K.flake, 2.5 * m, x, y, z, _d, 0.6, 1, 3.4, 0.7, 1.4, 0.005, 0.012, 1, this.court === 'hollow' ? c : LACQUER, 1);
      // the hole is long along the grain, and the grain runs along the timber
      if (i >= 0) { ax = w.x1[i] - w.x0[i]; ay = w.y1[i] - w.y0[i]; az = w.z1[i] - w.z0[i]; }
      if (ay * 1.2 >= ax && ay * 1.2 >= az) { ax = 0; ay = 1; az = 0; } else if (ax > az) { ax = 1; ay = 0; az = 0; } else { ax = 0; ay = 0; az = 1; }
      this.mark(Math.random() < 0.5 ? 'wood0' : 'wood1', x, y, z, ay * _n[2] - az * _n[1], az * _n[0] - ax * _n[2], ax * _n[1] - ay * _n[0], 0.05 * k, 0.085 * k * (1 + g * 0.3), 1, BARE.wood);
    },
    bronze: function (x, y, z, k, m, g, e) {
      this.sparks(x, y, z, (e < 5 ? 1 : 8 + 7 * g) * m, 2.5, 11, 1800);
      this.burst(K.flake, 5 * m, x, y, z, _d, 0.7, 0.8, 3, 0.6, 1.2, 0.003, 0.008, 1, PATINA, 1);
      this.burst(K.dust, 2, x, y, z, _d, 0.6, 0.3, 1.2, 0.3, 0.7, 0.03 * k, 0.045 * k, 3, this.tone('bronze'), 0.42, 1);
      if (e > 4) this.mark(g > 0.45 ? 'scratch' : 'dent', x, y, z, _u[0], _u[1], _u[2], (g > 0.45 ? 0.085 : 0.05) * k, (g > 0.45 ? 0.04 : 0.05) * k, 1, BARE.bronze);
    },
    ceramic: function (x, y, z, k, m, g, e) {
      var c = this.tone('ceramic');
      this.spurt(x, y, z, k * 0.8, m, c, 0.7);
      this.burst(K.shard, 7 * m, x, y, z, _d, 0.6, 1.2, 5, 1.2, 3, 0.007, 0.024 * k, 1, WHITE, 1);
      this.burst(K.flake, 8 * m, x, y, z, _d, 0.65, 1, 4.8, 0.8, 1.6, 0.003, 0.009, 1, GLAZE, 1);
      this.burst(K.dust, 3 * m, x, y, z, _d, 0.5, 0.5, 2.4, 0.5, 1, 0.034 * k, 0.05 * k, 3.4, c, 0.5, 1);
      if (e > 60) this.sparks(x, y, z, 1.5 * g * m, 3, 9, 1900);
      this.mark(Math.random() < 0.5 ? 'glaze0' : 'glaze1', x, y, z, 0, 0, 0, 0.085 * k, 0.085 * k, 1, c);
    },
    plaster: function (x, y, z, k, m) {
      var c = this.tone('plaster');
      this.spurt(x, y, z, k * 1.2, m, c, 1);
      this.burst(K.dust, 5 * m, x, y, z, _d, 0.55, 0.7, 2.8, 0.8, 1.7, 0.045 * k, 0.075 * k, 3.8, c, 0.72, 1);
      this.burst(K.crumb, 13 * m, x, y, z, _d, 0.7, 0.5, 3.4, 0.9, 2.4, 0.003, 0.014 * k, 1, c, 1);
      this.burst(K.dust, 2 * m, x, y - 0.05, z, _down, 0.3, 0.2, 0.7, 0.9, 1.7, 0.03 * k, 0.045 * k, 3, c, 0.34, 1);      // trickles down the wall
      this.mark(Math.random() < 0.5 ? 'plaster0' : 'plaster1', x, y, z, 0, 0, 0, 0.09 * k, 0.09 * k, 1, c);
    },
    snow: function (x, y, z, k, m, g, e) {
      var c = this.tone('snow');
      if ((_n[1] < 0.35 && !this.last.seen) || this.last.film) {                    // the flank of a snowed-in rock is bare, and a film of snow hides no stone
        if (!this.last.film) this.on = 'rock';
        HIT.stone.call(this, x, y, z, k, m * 0.8, g, e);
        this.burst(K.powder, 2 * m, x, y, z, _d, 0.5, 0.4, 1.6, 0.6, 1.2, 0.035 * k, 0.05 * k, 3.4, c, 0.6, 1);
        this.burst(K.clump, 3 * m, x, y, z, _d, 0.6, 0.5, 2, 0.7, 1.3, 0.004, 0.012 * k, 1, c, 1);
        return;
      }
      this.spurt(x, y, z, k * 1.1, m, c, 0.9);
      this.burst(K.powder, 5 * m, x, y, z, _d, 0.45, 0.8, 3.6, 0.6, 1.4, 0.045 * k, 0.08 * k, 3.8, c, 0.85, 1);
      this.burst(K.clump, 9 * m, x, y, z, _d, 0.55, 1, 4.4, 0.7, 1.5, 0.005, 0.022 * k, 1, c, 1);
      this.burst(K.crystal, 8 * m, x, y, z, _d, 0.6, 0.8, 2.6, 0.7, 1.6, 0.0025, 0.0045, 1, c, 0.9);
      this.mark('snow0', x, y, z, 0, 0, 0, 0.085 * k, 0.085 * k, 1, c, 45);
      if (y > 2.4 && e > 45 && _n[1] > 0.4 && Math.random() < 0.5) this.after(0.12, this._slab, x, y, z, k, 0);
    },
    moss: function (x, y, z, k, m) {                                                // damp earth under a felt of green: hardly any dust
      var c = this.tone('moss');
      this.spurt(x, y, z, k, m, c, 0.75);
      this.burst(K.crumb, 16 * m, x, y, z, _d, 0.45, 1.2, 4.6, 0.6, 1.3, 0.002, 0.011 * k, 1, c, 1);
      this.burst(K.fibre, 7 * m, x, y, z, _d, 0.6, 0.8, 3.2, 0.7, 1.4, 0.005, 0.013, 1, GREEN, 1);
      this.burst(K.dust, 1.5 * m, x, y, z, _d, 0.4, 0.6, 2, 0.4, 0.9, 0.035 * k, 0.05 * k, 3, c, 0.4, 1);
      this.mark('sand0', x, y, z, 0, 0, 0, 0.075 * k, 0.075 * k, 1, c, 60);
    },
    gravel: function (x, y, z, k, m, g, e) {                                         // pebbles jump, with the sand that lay between them
      var c = this.tone('gravel');
      this.spurt(x, y, z, k, m, c, 0.8);
      this.burst(K.chip, 8 * m, x, y, z, _d, 0.65, 1, 4.8, 0.7, 1.5, 0.005, 0.017 * k, 1, c, 1);
      this.burst(K.crumb, 12 * m, x, y, z, _d, 0.5, 1.2, 4.6, 0.6, 1.3, 0.002, 0.006, 1, c, 1);
      this.burst(K.dust, 3 * m, x, y, z, _d, 0.45, 0.8, 2.8, 0.6, 1.3, 0.04 * k, 0.06 * k, 3.6, c, 0.5, 1);
      if (e > 25) this.sparks(x, y, z, m * 0.6, 3, 8, 1950);
      this.mark('sand0', x, y, z, 0, 0, 0, 0.09 * k, 0.09 * k, 1, c, 60);
    },
    water: function (x, y, z, k, m) {
      var c = this._dyeAt(x, z);
      this.burst(K.drop, (c ? 11 : 9) * m, x, y + 0.02, z, _d, 0.4, 1.5, 4.8, 0.6, 1.2, 0.003, (c ? 0.011 : 0.010) * k, 1, c || WHITE, 0.95);
      this.burst(K.spray, (c ? 2.5 : 1.5) * m, x, y + 0.02, z, _d, 0.4, 0.8, 2.4, 0.25, 0.5, 0.03 * k, 0.05 * k, 2.6, c || this.tone('water'), c ? 0.45 : 0.3);
      if (this.wetT !== this.time) this._ring(x, y, z, 0.05, 0.34 * k, 0.9, 0.8);   // as a rule splash() came first
    },
    leaf: function (x, y, z, k, m) {
      var night = this.court === 'hollow';
      this.burst(night ? K.petal : K.leaf, 7 * m, x, y, z, _d, 0.85, 0.3, 1.8, 3, 6, night ? 0.011 : 0.02, night ? 0.016 : 0.034, 1, night ? BLOSSOM : LEAF, 1);
      this.burst(K.leaf, 3 * m, x, y, z, _d, 0.8, 0.4, 2.2, 2, 4, 0.016, 0.032, 1, LEAF, 1);
      this.burst(K.dust, 1.5, x, y, z, _d, 0.6, 0.2, 0.8, 0.4, 0.8, 0.035 * k, 0.05 * k, 2.6, this.tone('leaf'), 0.28);
    },
    paper: function (x, y, z, k, m, g, e) {
      this.burst(K.scrap, 6 * m, x, y, z, _d, 0.7, 0.8, 3.4, 1.8, 3.6, 0.01, 0.028, 1, IVORY, 1);
      this.burst(K.fibre, 3 * m, x, y, z, _d, 0.7, 0.4, 1.8, 0.8, 1.6, 0.006, 0.012, 1, IVORY, 0.9);
      this.burst(K.dust, 1.5, x, y, z, _d, 0.6, 0.2, 0.9, 0.4, 0.7, 0.025 * k, 0.035 * k, 3, this.tone('paper'), 0.3);
      if (e > 4) this.mark('paper', x, y, z, 0, 0, 0, 0.045 * k, 0.045 * k, 1, IVORY);
    },
    cloth: function (x, y, z, k, m) {
      var c = this.tone('cloth');
      this.burst(K.fibre, 9 * m, x, y, z, _d, 0.8, 0.3, 2, 0.9, 1.8, 0.010, 0.022, 1, c, 1);
      this.burst(K.scrap, 3 * m, x, y, z, _d, 0.8, 0.4, 1.8, 1.2, 2.2, 0.009, 0.018, 1, c, 1);
      this.burst(K.dust, 3, x, y, z, _d, 0.8, 0.2, 1.2, 0.5, 1, 0.04 * k, 0.06 * k, 3.4, KNOCK, 0.6);              // years of dust are beaten out of it
    },
    sand: function (x, y, z, k, m) {
      var c = this.tone('sand');
      this.spurt(x, y, z, k * 1.25, m, c, 1);
      this.burst(K.crumb, 20 * m, x, y, z, _d, 0.35, 1.6, 5.2, 0.6, 1.3, 0.002, 0.0055, 1, c, 1);
      this.burst(K.dust, 4 * m, x, y, z, _d, 0.4, 1, 3.4, 0.8, 1.7, 0.045 * k, 0.07 * k, 4, c, 0.65, 1);
      this.mark('sand0', x, y, z, 0, 0, 0, 0.09 * k, 0.09 * k, 1, c, 60);
    },
    air: function () { }
  };

  /** The first thing one sees: a cone of dust that shoots out of the hole and stands still a moment later. */
  X.spurt = function (x, y, z, k, m, c, a) {
    var i, q;
    if (m < 0.35) return;
    for (i = 0; i < 2; i++) {
      q = (0.055 + 0.02 * i) * k;
      q = this.P.add(K.jet, x, y, z, _d[0] * 0.5, _d[1] * 0.5, _d[2] * 0.5, rand(0.22, 0.34), q, q * rand(2.6, 3.4));
      this.P.aim(q, _d[0] + rand(-0.25, 0.25), _d[1] + rand(-0.25, 0.25), _d[2] + rand(-0.25, 0.25), true);
      this.P.tint(q, c[0], c[1], c[2], a);
      this.P.plane(q, _n[0], _n[1], _n[2], 0.03);
      if (this.many < 1) return;
    }
  };

  X.surfaceHit = function (surf, x, y, z, nx, ny, nz, ux, uy, uz, e) {
    var k, m, into, L = this.last, w = this.world, i, q, v;
    if (!(e > 0) || !place(x, y, z) || !HIT[surf]) return;
    unit(_n, nx, ny, nz, 0, 1, 0); unit(_u, ux, uy, uz, -_n[0], -_n[1], -_n[2]);
    if (this.hitT !== this.time) { this.hitT = this.time; this.hits = 0; }
    if (surf === 'bronze' && _u[0] * _n[0] + _u[1] * _n[1] + _u[2] * _n[2] > 0.9) { this.blast('bell', x, y, z, 5); return; }       // nothing met it: it rings in the air
    _p[0] = x; _p[1] = y; _p[2] = z; L.go = 0; L.item = surf === 'bronze' || surf === 'paper' ? this._hanging(x, y, z) : null; q = surf;
    for (i = 0; !(surf = this._meet(surf)); i++) {
      // the solid is wider than what one sees of it: one sees the shot fly past, on to whatever is behind
      if (i > 2 || (q = w.raycast(_p[0] + _u[0] * 0.004, _p[1] + _u[1] * 0.004, _p[2] + _u[2] * 0.004, _u[0], _u[1], _u[2], 40)) < 0) { L.gone = true; return; }
      surf = w.surf[w.hitI]; q += 0.004; unit(_n, w.hitN[0], w.hitN[1], w.hitN[2], 0, 1, 0);
      if ((v = w.waterAt && w.waterAt(_p[0] + _u[0] * q, _p[2] + _u[2] * q)) && _p[1] > v.y && _p[1] + _u[1] * q < v.y) { q = (v.y - _p[1]) / _u[1]; surf = 'water'; unit(_n, 0, 1, 0, 0, 1, 0); }
      for (k = 0; k < 3; k++) _p[k] += _u[k] * q;
      L.go += q; L.item = null; q = '';
    }
    L.surf = surf; L.other = q !== surf; if (!HIT[surf]) return;
    x = _p[0]; y = _p[1]; z = _p[2];
    k = M.clamp(Math.pow(e / 50, 1 / 3), 0.45, 2.2);
    // nine pellets land in the same frame: they share the bodies one bullet would make
    m = this.many * this.near(x, y, z) * M.clamp(Math.sqrt(e / 60), 0.4, 1.6) * (++this.hits < 3 ? 1 : (this.hits < 7 ? 0.55 : 0.3));
    into = M.clamp01(-(_u[0] * _n[0] + _u[1] * _n[1] + _u[2] * _n[2]));
    // spoil leaves along the normal and leans the way the dart was going
    unit(_d, _n[0] + (_u[0] + 2 * into * _n[0]) * (1.1 - into), _n[1] + (_u[1] + 2 * into * _n[1]) * (1.1 - into), _n[2] + (_u[2] + 2 * into * _n[2]) * (1.1 - into), _n[0], _n[1], _n[2]);
    this.skin = true;
    HIT[surf].call(this, x + _n[0] * 0.006, y + _n[1] * 0.006, z + _n[2] * 0.006, k, m, 1 - into, e);
    this.skin = false;
  };

  /** Which solid has a face with the normal _n at this point: last.solid, -1 = none; last.side = what its upright faces really look like, see fx_ground.js, or null. */
  X._whose = function (x, y, z) {
    var w = this.world, L = this.last, d = w && w.x0 ? w.raycast(x + _n[0] * 0.1, y + _n[1] * 0.1, z + _n[2] * 0.1, -_n[0], -_n[1], -_n[2], 0.3) : -1;
    L.solid = d >= 0 ? w.hitI : -1;
    L.side = d >= 0 && d < 0.14 && Math.abs(_n[1]) < 0.7 ? GROUND.side(this.court, w, L.solid) : null;
  };

  /**
   * From the point _p on a solid that is made of surf to what one sees of it, along the flight _u: moves _p, adds to last.go, sets this.on and the rest of last.
   * Returns the surface one sees there, or '' when the flight passes by.
   */
  X._meet = function (surf) {
    var L = this.last, w = this.world, x = _p[0], y = _p[1], z = _p[2], top, bare = false, q, h, s, t, i, j;
    L.over = L.film = L.gone = L.seen = false; L.side = null; L.solid = -1; this.deep = 0;
    if (!L.item) this._whose(x, y, z);
    if (L.side && w.surf[L.solid] !== surf) L.side = null;                           // a cloth that hangs in front of it
    if ((i = L.solid) >= 0 && Math.abs(_n[1]) < 0.7 && w.support && w.y1[i] - y < 0.08 && w.support(x + _n[0] * 0.1, z + _n[2] * 0.1, 0.01, w.y1[i]) > w.y1[i] - 0.09) {
      unit(_n, 0, 1, 0, 0, 1, 0); y = w.y1[i]; L.side = null;                         // arches are made of steps a few centimetres high: one sees a slope
    }
    if (L.solid >= 0 && _n[1] > 0.7) {                                               // what lies on the floor there
      t = GROUND.thing(this.court, x, z, y); top = y;
      s = this.cover(surf, x, y, z); L.over = s !== surf; L.film = L.over && s === 'snow' && !t && this.deep < 0.025;
      L.gone = GROUND.depth(this.court, x, z, y) < -0.5 || (this.deep < -0.03 && _u[1] > -0.1);
      if (_u[1] > -0.1) y += this.deep;
      else {
        // back along the flight to where it went into the snow, or on to what one sees below the top of the solid; not beyond its edge
        for (q = 0, i = this.deep > 0 ? 1 : -1; (h = (this.deep + _u[1] * q) * i) > 0.004 && q * i < 0.8; ) {
          j = q + i * Math.max(0.02, h / Math.max(-_u[1], 0.2) * 0.6); h = this._seen(t, x - _u[0] * j, top, z - _u[2] * j);
          if (h < -0.5) { L.gone = i < 0; break; }
          q = j; this.deep = h;
        }
        if (L.gone) return '';
        x -= _u[0] * q; y -= _u[1] * q; z -= _u[2] * q;
        h = this.deep; s = this.cover(surf, x, top, z); this.deep = h;
        if (q < 0) { L.go -= q; L.over = s !== surf; }
      }
      bare = surf === 'snow' && s === 'stone'; surf = s;
    } else if ((t = L.side)) {                                                       // how far back trunk, post or board really is
      q = GROUND.meet(t, x, y, z, _n[0], _n[2], _u[0], _u[1], _u[2]);
      if (q === q) {
        x += _u[0] * q; y += _u[1] * q; z += _u[2] * q; L.go += q;
        if (t[5] > 0) unit(_n, x - (t[0] + t[2]) / 2, 0, z - (t[1] + t[3]) / 2, _n[0], 0, _n[2]);
      } else if (_u[0] * _n[0] + _u[1] * _n[1] + _u[2] * _n[2] < -0.05) return '';
      else if ((h = GROUND.face(t, x, y, z, _n[0], _n[2])) > -5) { x += _n[0] * h; z += _n[2] * h; } else L.gone = true;          // along the wall, or out of it
      if (!L.gone && (s = GROUND.stuff(t, x, y, z, _n[0], _n[2]))) { surf = s; L.seen = true; }
    }
    s = LOOKS[this.court]; surf = (s && s[surf]) || surf;
    if (L.solid >= 0 && _n[1] > 0.7 && w.role && w.role[L.solid] === 'vat' && this.P.vat(x, z)) surf = 'water';                         // the solid is closed, the vat is not
    if (surf === 'water' && (q = this.P.vat(x, z))) y = this.P.brim(q);
    this.on = bare ? 'rock' : surf; _p[0] = x; _p[1] = y; _p[2] = z;
    return surf;
  };

  /** The same for a floor or a thing whose top is at y exactly; -1 beyond the edge of the floor, too. */
  X._seen = function (t, x, y, z) {
    var w = this.world;
    return !t && w.support && w.support(x, z, 0.01, y + 0.02) < y - 0.02 ? -1 : this._on(t, x, y, z);
  };

  /** Colour of the dye in the vat at (x, z), or null. */
  X._dyeAt = function (x, z) { var v = this.P.vat(x, z); return v && this._dye(v.x, v.z, v.col); };
  /** Linear colour of the dye that one sees in the vat at (x, z) or next to it; col = what it is called, for a court that is not in the table. */
  X._dye = function (x, z, col) {
    var d = GROUND.dye(this.court, x, z), i;
    if (!d && !col) return null;
    for (i = 0; i < 3; i++) _c[i] = d ? d[i + 3] : 0.012 + Math.pow(col[i], 2.1);
    return _c;
  };
  /** Body j is water with air in it, the more the whiter (k): clear, or dye of the colour c. */
  X._froth = function (j, c, k, a) {
    if (c) this.P.tint(j, c[0] + (0.9 - c[0]) * k, c[1] + (0.9 - c[1]) * k, c[2] + (0.9 - c[2]) * k, a);
    else this.P.tint(j, 0.93, 0.96, 0.98, a);
  };
  /** What spreads on the water ends at the wall of a vat. */
  X._wide = function (x, z, s) {
    var v = this.P.vat(x, z);
    return v ? Math.min(s, Math.max(0.12, (v.open || v.r) + 0.04 - Math.sqrt((x - v.x) * (x - v.x) + (z - v.z) * (z - v.z)))) : s;
  };

  /** Metal that burns off: short bright streaks, cooling as they fly. */
  X.sparks = function (x, y, z, n, v0, v1, T) {
    var p = this.P, i, j, v, q = T / 1900;
    n = Math.floor(n + Math.random());
    for (i = 0; i < n; i++) {
      v = rand(v0, v1);
      j = p.add(K.spark, x, y, z, _d[0] * v + rand(-0.5, 0.5) * v, _d[1] * v + rand(-0.4, 0.6) * v, _d[2] * v + rand(-0.5, 0.5) * v, rand(0.07, 0.24), rand(0.0016, 0.003));
      p.heat[j] = q * q * q * q * 1.3;
      if (this.tight) this._keep(j);
      else if (this.skin && (v = p.vx[j] * _n[0] + p.vy[j] * _n[1] + p.vz[j] * _n[2]) < 0) { p.vx[j] -= 2 * v * _n[0]; p.vy[j] -= 2 * v * _n[1]; p.vz[j] -= 2 * v * _n[2]; }
    }
  };

  /** A slab of snow lets go of the roof and slides over its edge. */
  X._slab = function (x, y, z, k) {
    var w = this.world, i, j, c = this.tone('snow'), dx, dz, a, h;
    // downhill: the side on which the roof ends first
    for (a = 0, dx = 0, dz = 1, h = 9; a < 4 && w && w.support; a++) {
      j = a * Math.PI / 2;
      for (i = 0.4; i < 3; i += 0.4) if (w.support(x + Math.sin(j) * i, z + Math.cos(j) * i, 0.01, y + 0.3) < y - 1) { if (i < h) { h = i; dx = Math.sin(j); dz = Math.cos(j); } break; }
    }
    if (h > 3) return;
    for (i = 0; i < 9 * this.many; i++) {
      j = this.P.add(K.clump, x + dx * h * Math.random() + dz * rand(-0.4, 0.4) * k, y + 0.03, z + dz * h * Math.random() - dx * rand(-0.4, 0.4) * k, dx * rand(0.8, 1.8), 0.2, dz * rand(0.8, 1.8), rand(1.2, 2), rand(0.012, 0.045));
      this.P.tint(j, c[0], c[1], c[2], 1);
    }
    for (i = 0; i < 5 * this.many; i++) {
      j = this.P.add(K.powder, x + dx * (h + 0.1) + dz * rand(-0.4, 0.4), y - rand(0, 0.5), z + dz * (h + 0.1) - dx * rand(-0.4, 0.4), dx * 0.8, -rand(0.6, 2), dz * 0.8, rand(0.9, 1.6), 0.09, 0.4);
      this.P.tint(j, c[0], c[1], c[2], 0.5);
    }
  };

  X.stick = function (id, x, y, z, ux, uy, uz) {
    var A = ARMS[id], names = FX.DART[id] || FX.DART.pulsar, len = (A && A.len) || 0.3, L = this.last, i = L.solid;
    if (!place(x, y, z) || (i >= 0 && this.world && this.world.role && LOOSE[this.world.role[i]])) return;
    if (L.gone || (L.other && HARD[L.surf])) return;                                 // stone that looks like wood to the simulation: it breaks
    unit(_u, ux, uy, uz, 0, 0, -1); x += _u[0] * L.go; y += _u[1] * L.go; z += _u[2] * L.go;           // on to what one sees
    // how deep it goes: snow, leaves and bales of cloth hold it by half, wood by the head, and so does the stone under snow or sand
    this.D.stick(names, len, x, y, z, _u[0], _u[1], _u[2], (!L.over || L.surf === 'moss') && DEEP[L.surf] || 0.15, L.item);
  };

  /** Which courier is at this point: number in match.actors or -1. */
  X._who = function (x, y, z) {
    var A = this.match && this.match.actors, i, a, d, best = 1.7, who = -1;
    for (i = 0; A && i < A.length; i++) { a = A[i]; d = Math.abs(a.x - x) + Math.abs(a.z - z) + Math.max(0, a.y - y) + Math.max(0, y - a.y - 2); if (d < best) { best = d; who = i; } }
    return who;
  };
  X._robe = function (x, y, z) { var i = this._who(x, y, z), a; if (i < 0) return null; a = this.match.actors[i]; return clothes(a.courier, a.palette); };

  X.bodyHit = function (x, y, z, dx, dy, dz, col, head) {
    var W = this._robe(x, y, z), c, m = this.many * this.near(x, y, z), i, E = this.S.eye, mine, o;
    if (!place(x, y, z)) return;
    mine = (x - E[0]) * (x - E[0]) + (y - E[1]) * (y - E[1]) + (z - E[2]) * (z - E[2]) < 0.9;      // one's own robe: little of it, and it drops away below the view, or it would hide who shot
    o = mine ? 0.4 : 0.75; if (mine) m *= 0.45;
    unit(_u, dx, dy, dz, 0, 0, -1);
    unit(_d, -_u[0] * 0.6, mine ? (head ? -0.6 : 0.05) : 0.35 - _u[1] * 0.3, -_u[2] * 0.6, 0, 1, 0);
    x -= _u[0] * 0.07; y -= _u[1] * 0.07; z -= _u[2] * 0.07;                        // in front of the cloth, or half of it would be inside the body
    if (this.hitT !== this.time) { this.hitT = this.time; this.hits = 0; }
    if (++this.hits > 3) m *= 0.4;
    // a knock of dust out of the cloth: seen first, gone in a third of a second
    this.burst(K.dust, (head ? 3 : 2.4) * (0.5 + 0.5 * this.many), x, y, z, _d, 0.7, 0.4, 1.8, 0.28, 0.55, 0.05, 0.075, head ? 3.2 : 2.7, KNOCK, head ? 0.8 : 0.62);
    // paper of the robe and its pale lining
    for (i = 0; i < 3; i++) {
      c = W ? W.robe[i] : this.dull(col);
      this.burst(K.scrap, (i ? 2 : 3) * m, x, y, z, i === 1 ? _u : _d, o, 1, 4.6, 1.4, 2.8, 0.018, 0.052, 1, c, 1);
      this.burst(K.fibre, 1.4 * m, x, y, z, _d, o, 0.5, 2.2, 0.7, 1.5, 0.014, 0.03, 1, c, 1);
    }
    this.burst(K.scrap, (head ? 4 : 5) * m, x, y, z, _d, o, 1.2, 4.6, 1.4, 2.6, 0.018, 0.046, 1, IVORY, 1);
    if (!head) return;
    c = W ? W.mask : IVORY;
    this.burst(K.flake, 9 * m, x, y, z, _d, o, 1.4, 5.4, 0.9, 1.8, 0.012, 0.032, 1, c, 1);
    this.burst(K.feather, 2.2 * m, x, y + 0.06, z, _d, o, 0.8, 2.6, 2.4, 4, 0.05, 0.085, 1, W ? W.plume : VERMILION, 1);
  };

  /* ------------------------------------------------------------ gunpowder */

  /** Flame at a place: gives light, hides little, over in a few hundredths of a second. */
  X.flame = function (x, y, z, vx, vy, vz, life, s0, s1, heat) {
    var i = this.P.add(K.flame, x, y, z, vx, vy, vz, life, s0, s1);
    this.P.heat[i] = heat * (this.calm ? 0.4 : 1);
    this.P.tint(i, 1, 0.80, 0.58, this.calm ? 0.6 : 1);
    return i;
  };

  X.muzzle = function (id, x, y, z, dx, dy, dz, own) {
    var A = ARMS[id] || ARMS.pulsar, pw = A.powder || 0, p = this.P, q, i, j, a, m = this.many, v, near = this.near(x, y, z), c = SMOKE, wall, n, f;
    if (!place(x, y, z)) return;
    unit(_u, dx, dy, dz, 0, 0, -1);
    wall = (pw || id === 'comet') && this.world && this.world.raycast ? this.world.raycast(x, y, z, _u[0], _u[1], _u[2], 3) : -1;       // fire and smoke meet it
    if (wall >= 0) { a = this.world.hitN; _w[0] = a[0]; _w[1] = a[1]; _w[2] = a[2]; wall *= -(_u[0] * a[0] + _u[1] * a[1] + _u[2] * a[2]); }
    if (id === 'comet') {                                                            // the first grains of the rocket burn in the tube
      for (i = 0; i < 4 * m; i++) {
        j = p.add(K.smoke, x, y, z, _u[0] * rand(0.5, 3.5) + rand(-0.6, 0.6), _u[1] * rand(0.5, 3.5) + rand(-0.4, 0.8), _u[2] * rand(0.5, 3.5) + rand(-0.6, 0.6), rand(1, 1.8), 0.13, rand(0.26, 0.4));
        p.tint(j, c[0], c[1], c[2], 0.5); if (own) p.own(j);
        if (wall >= 0) this._stop(j, _w[0], _w[1], _w[2], wall);
      }
      this.flame(x, y, z, _u[0], _u[1], _u[2], 0.07, 0.04, 0.12, 0.9);
      this.light(x, y, z, 4, FLASH, 1.6, 0.12);
      return;
    }
    if (!pw) {                                                                       // a string: it jumps across the stock and shakes off a little dust
      v = Math.sqrt(_u[0] * _u[0] + _u[2] * _u[2]) || 1;
      if (own || near > 0.7) {
        j = p.add(K.trail, x - _u[0] * 0.04, y - _u[1] * 0.04, z - _u[2] * 0.04, _u[0] * 2, _u[1] * 2, _u[2] * 2, 0.045, 0.004, 0.012);
        p.aim(j, -_u[2] / v, 0, _u[0] / v); p.rot[j] = id === 'zip' ? 0.02 : (id === 'sidekick' ? 0.07 : 0.11);
        p.tint(j, 0.9, 0.85, 0.75, 0.3);
      }
      if (Math.random() < (id === 'zip' ? 0.25 : 0.7) * m) {
        j = p.add(K.dust, x, y, z, _u[0] * rand(0.3, 1.4) + rand(-0.2, 0.2), rand(-0.1, 0.3), _u[2] * rand(0.3, 1.4) + rand(-0.2, 0.2), rand(0.25, 0.45), 0.012, rand(0.05, 0.085));
        p.tint(j, 0.72, 0.67, 0.58, 0.2); if (own) p.own(j);
      }
      return;
    }
    q = Math.pow(pw / 0.0035, 1 / 3);                                                 // size of the cloud: its volume follows the powder
    // ---- fire: a tongue out of the barrel, a ball around it ----
    v = id === 'breaker' ? 1.6 : 1;                                                   // a mouth as wide as a bowl
    j = p.add(K.tongue, x, y, z, _u[0] * 3, _u[1] * 3, _u[2] * 3, rand(0.05, 0.062), (0.07 + 0.05 * q) * v, (0.13 + 0.11 * q) * v);
    p.aim(j, _u[0], _u[1], _u[2], true); p.heat[j] = this.calm ? 0.5 : 1.1; p.tint(j, 1, 0.82, 0.60, 1);
    if (wall >= 0) p.plane(j, _w[0], _w[1], _w[2], wall);
    for (i = 0, a = Math.random() * TAU, n = id === 'breaker' ? 5 : 1; i < n; i++) {      // out of the wide mouth comes a sheaf of flames that opens towards the front
      a += TAU / n; v = n > 1 ? rand(1.6, 3.4) : 0; f = n > 1 ? 5.5 + 2.6 * i : 4;
      j = this.flame(x + _u[0] * 0.08, y + _u[1] * 0.08, z + _u[2] * 0.08, _u[0] * f - _u[2] * Math.cos(a) * v, _u[1] * f + Math.sin(a) * v, _u[2] * f + _u[0] * Math.cos(a) * v,
        n > 1 ? rand(0.05, 0.075) : 0.05, n > 1 ? 0.07 : 0.03 + 0.03 * q, n > 1 ? rand(0.17, 0.25) : 0.08 + 0.08 * q, 1.05);
      if (wall >= 0) this._stop(j, _w[0], _w[1], _w[2], wall);
    }
    this.light(x + _u[0] * 0.3, y + _u[1] * 0.3, z + _u[2] * 0.3, 3 + 3 * q, FLASH, 1.2 + 1.8 * q, 0.075);
    // ---- grains that burn on outside ----
    for (i = 0; i < (own ? 4 : 7) * q * m * near; i++) {
      v = rand(4, 15);
      j = p.add(K.spark, x + _u[0] * 0.12, y + _u[1] * 0.12, z + _u[2] * 0.12, _u[0] * v + rand(-0.16, 0.16) * v, _u[1] * v + rand(-0.13, 0.17) * v, _u[2] * v + rand(-0.16, 0.16) * v, rand(0.06, 0.24), rand(0.0015, 0.0028));
    }
    // ---- smoke: shot out fast, stopped by the air within a metre or two, then it belongs to the wind ----
    for (i = 0; i < (2 + 5 * q) * (0.6 + 0.4 * m) * (0.5 + 0.5 * near); i++) {
      v = rand(0.8, 7.5) * q; f = rand(0.2, 0.38) * (0.35 + 0.65 * q);                // the gas has done most of its swelling when the flame is out
      j = p.add(K.smoke, x + _u[0] * 0.05, y + _u[1] * 0.05, z + _u[2] * 0.05, _u[0] * v + rand(-0.5, 0.5), _u[1] * v + rand(-0.3, 0.6), _u[2] * v + rand(-0.5, 0.5), rand(1.3, 2.7) * (0.6 + 0.4 * q), f * rand(0.38, 0.5), f);
      v = rand(0.92, 1.05);
      p.tint(j, c[0] * v, c[1] * v, c[2] * v, own ? 0.62 : 0.74); if (own) p.own(j);
      p.t[j] = -rand(0.02, 0.05);                                                   // for a moment there is only the flash
      if (wall >= 0) this._stop(j, _w[0], _w[1], _w[2], wall);
    }
  };

  /* --------------------------------------------------------------- blasts */

  /** One cracker of the bundle. */
  X._pop = function (x, y, z, s) {
    var j;
    this._walls(x, y + 0.15, z, 3);
    this.flame(x, y, z, 0, 0.5, 0, 0.06, 0.06 * s, 0.24 * s, 1.3);
    this.light(x, y + 0.1, z, 4.5 * s, FLASH, 2 * s, 0.07);
    j = this.P.add(K.smoke, x, y, z, rand(-1, 1), rand(0.4, 1.4), rand(-1, 1), rand(1.2, 2.2), 0.16 * s, 0.42 * s);
    this.P.tint(j, 0.74, 0.74, 0.73, 0.5); this._keep(j);
    unit(_d, rand(-1, 1), rand(0.4, 1.4), rand(-1, 1), 0, 1, 0);
    this.sparks(x, y, z, 3 * this.many, 3, 9, 1900);
    this.burst(K.scrap, 5 * this.many, x, y, z, _d, 0.8, 3, 11, 5, 9, 0.009, 0.022, 1, VERMILION, 1);
    this.tight = false;
  };

  /** Height of what a blast at this place shakes: the floor (floorSurf = what it is made of) or the water above it. */
  X._floorOf = function (x, y, z) {
    var w = this.world, h = w && w.support ? w.support(x, z, 0.01, y + 0.4) : (w && w.groundY ? w.groundY(x, z, y + 0.4) : -1000), q = w && w.waterAt ? w.waterAt(x, z) : null, v = this.P.vat(x, z), b = v ? this.P.brim(v) : 0;
    if (v && w && (w.supI === v.i || h < b) && b < y + 0.9) { this.floorSurf = 'water'; return b; }
    this.floorSurf = w && w.surf && w.supI >= 0 && h > -900 ? w.surf[w.supI] : 'stone';
    if (h > -900) { this.floorSurf = this.cover(this.floorSurf, x, h, z); h += this.deep; }
    if (q && q.y > h && q.y < y + 0.9) { this.floorSurf = 'water'; return q.y; }
    return h > -900 ? h : (w ? -1000 : 0);
  };

  /**
   * Look for walls around a blast: in WAYS directions how far the plane of the wall is from here, square to it (-1: no wall), and its normal. While this.tight is
   * set everything that burst() and sparks() make, and what is handed to _keep(), minds them.
   */
  X._walls = function (x, y, z, far) {
    var w = this.world, R = this.room, i, a, c, s, best = 1e9;
    this.roomX = x; this.roomZ = z; this.tight = false; this.wall = -1;
    if (!w || !w.raycast) return;
    for (i = 0; i < WAYS * 4; i += 4) {
      a = i / 4 / WAYS * TAU; c = Math.cos(a); s = Math.sin(a);
      R[i] = w.raycast(x, y, z, c, 0, s, far);
      if (R[i] < 0) continue;
      R[i + 1] = w.hitN[0]; R[i + 2] = w.hitN[1]; R[i + 3] = w.hitN[2]; this.tight = true;
      R[i] *= Math.max(0, -c * R[i + 1] - s * R[i + 3]);
      if (R[i] < best) { best = R[i]; this.wall = i; }
    }
  };

  /** How far something can go from the blast in the direction a, at most v. */
  X._free = function (a, v) {
    var i = (Math.round(a / TAU * WAYS + WAYS) % WAYS) * 4, R = this.room;
    if (this.tight && R[i] >= 0) v = Math.min(v, R[i] / Math.max(0.2, -Math.cos(a) * R[i + 1] - Math.sin(a) * R[i + 3]) - 0.12);
    return Math.max(0, v);
  };

  /** Body j flies out of a blast: the wall in its way is its plane, or the nearest one if it touches that. What started behind the wall is put in front of it. */
  X._keep = function (j) {
    var p = this.P, vx = p.vx[j], vz = p.vz[j], R = this.room, i = this.wall, k, d;
    if (!this.tight) return;
    d = this._off(j, i);
    if (d > Math.max(0.02, p.LIST[p.kind[j]].near ? Math.max(p.s0[j], p.s1[j]) : (vx * R[i + 1] + vz * R[i + 3]) * -0.3) && vx * vx + vz * vz > 1e-3) {
      k = (Math.round(Math.atan2(vz, vx) / TAU * WAYS + WAYS) % WAYS) * 4;
      if (R[k] < 0) return;
      i = k; d = this._off(j, i);
    }
    if (d < 0.02) { k = 0.04 - d; p.px[j] += R[i + 1] * k; p.pz[j] += R[i + 3] * k; d = 0.04; }
    this._stop(j, R[i + 1], R[i + 2], R[i + 3], d);
  };
  X._off = function (j, i) { var p = this.P, R = this.room; return R[i] + (p.px[j] - this.roomX) * R[i + 1] + (p.pz[j] - this.roomZ) * R[i + 3]; };

  /** A wall with the normal n stands d metres away from body j. A cloud comes to rest in front of it, or is pushed back, and wells up; a chip will bounce off. */
  X._stop = function (j, nx, ny, nz, d) {
    var p = this.P, k = p.LIST[p.kind[j]], v;
    if (k.hop >= 0) { p.plane(j, nx, ny, nz, d); return; }
    v = -(p.vx[j] * nx + p.vy[j] * ny + p.vz[j] * nz) - (d - 0.62 * Math.max(p.s0[j], p.s1[j])) * k.d1;                // so much too fast
    if (v > 0) { p.vx[j] += nx * v; p.vy[j] += ny * v + (ny > 0.7 ? 0 : Math.min(1.6, v * 0.18)); p.vz[j] += nz * v; }
    p.plane(j, nx, ny, nz, d);
  };

  /** Dust, sand or snow driven outwards along the floor; it comes to rest in a ring of radius r metres. */
  X._ringOfDust = function (x, y, z, r, n, surf) {
    var i, a, v, j, c = this.tone(surf), snow = surf === 'snow', soft = snow || surf === 'sand' || surf === 'sandstone', moss = surf === 'moss';
    if (surf === 'water') return;                                                    // _plume() and splash() move water
    n = Math.round(n * (0.4 + 0.6 * this.many) * (moss ? 0.6 : 1));
    for (i = 0; i < n; i++) {
      a = (i + Math.random()) / n * TAU; v = r * rand(3.8, 5.6);                     // drag 5/s: it stops after v / 5 metres
      j = this.P.add(snow ? K.powder : K.dust, x + Math.cos(a) * 0.12, y + 0.06, z + Math.sin(a) * 0.12, Math.cos(a) * v, rand(0.2, 1.1), Math.sin(a) * v, rand(0.8, 1.8), rand(0.09, 0.13), rand(0.17, 0.26) * r);
      this.P.tint(j, c[0], c[1], c[2], snow ? 0.95 : (soft ? 0.8 : (moss ? 0.4 : 0.66))); this._keep(j);
    }
  };

  /** Water that a blast throws up: a white column, a low skirt around it, heavy drops that rain back, foam and rings that stay a while. s = 1: a rocket. */
  X._plume = function (x, y, z, s) {
    var p = this.P, m = this.many * this.near(x, y, z), tall = s > 0.55, i, j, a, v, n, q, c = this._dyeAt(x, z);
    if (c) s = Math.min(s, 0.8);                                                       // as much as a vat holds
    this._ring(x, y, z, 0.4 * s, 3.4 * s, 2.2, 0.9);
    this.after(0.16, this._lateRing, x, y, z, 1.2 * s, 0); this.after(0.42, this._lateRing, x, y, z, s, 0);
    j = p.add(K.crown, x, y - 0.02, z, 0, 0, 0, 0.5 + 0.25 * s, 0.7 * s, 1.1 * s); if (c) p.tint(j, c[0], c[1], c[2], 0.92); else p.tint(j, 1, 1, 1, 0.92);
    v = this._wide(x, z, 1.5 * s); j = p.add(K.foam, x, y + 0.008, z, 0, 0, 0, 2.6, v / 3, v); this._froth(j, c, 0.35, 0.6);
    for (i = 0; i < (tall ? 3 : 2); i++) {                                            // the column stands on the water, ...
      a = Math.random() * TAU; v = (tall ? rand(0.4, 0.62) : rand(0.3, 0.4)) * s;
      j = p.add(K.jet, x + Math.cos(a) * 0.1 * s, y - 0.02, z + Math.sin(a) * 0.1 * s, 0, 0, 0, rand(0.55, 0.85) + 0.25 * s, v * 0.4, v);
      p.aim(j, rand(-0.16, 0.16), 1, rand(-0.16, 0.16), true); this._froth(j, c, 0.22, 0.8);
    }
    for (i = 0, n = (7 + 6 * m) * (tall ? 0.4 + 0.6 * s : 0.5); i < n; i++) {         // ... torn into spray, the finer the higher
      a = Math.random() * TAU; v = rand(0.2, 1.4) * s; q = (i + Math.random()) / n;
      j = p.add(K.spray, x + Math.cos(a) * 0.16 * s, y + 0.05, z + Math.sin(a) * 0.16 * s, Math.cos(a) * v, (1.2 + (tall ? 7 : 4.2) * q) * Math.sqrt(s), Math.sin(a) * v, rand(0.7, 1.4), 0.16 * s, rand(0.5, 0.8) * (1.15 - 0.45 * q) * s);
      this._froth(j, c, 0.22, 0.7 - 0.34 * q);
    }
    for (i = 0, n = (6 + 6 * m) * (0.4 + 0.6 * s); i < n; i++) {
      a = (i + Math.random()) / n * TAU; v = rand(2.5, 5.5) * s;
      j = p.add(K.spray, x, y + 0.05, z, Math.cos(a) * v, rand(0.4, 2), Math.sin(a) * v, rand(0.45, 0.9), 0.1, rand(0.3, 0.5) * s);
      this._froth(j, c, 0.22, 0.5); this._keep(j);
    }
    for (i = 0, n = 48 * s * m; i < n; i++) {
      a = Math.random() * TAU; v = rand(0.4, 4) * Math.sqrt(s);
      j = p.add(K.drop, x + Math.cos(a) * 0.2 * s, y + 0.02, z + Math.sin(a) * 0.2 * s, Math.cos(a) * v, rand(1.8, 7.5) * Math.sqrt(s), Math.sin(a) * v, 2.2, rand(0.004, 0.016) * this.mag);
      if (c) p.tint(j, c[0], c[1], c[2], 0.95); else p.tint(j, 1, 1, 1, 0.95);
      this._keep(j);
    }
  };

  X.blast = function (kind, x, y, z, R) { this._blast(kind, x, y, z, R); this.tight = false; };

  X._blast = function (kind, x, y, z, R) {
    var i, j, a, v, p = this.P, m = this.many * this.near(x, y, z), f, surf, near, wet, rocket = kind === 'rocket', c, h;
    if (!place(x, y, z)) return;
    f = this._floorOf(x, y, z); surf = this.floorSurf; near = y - f < 1.1; h = near || kind === 'slam' && f > -900 ? f : y; wet = near && surf === 'water';
    unit(_n, 0, 1, 0, 0, 1, 0); this.last.item = null;
    if (kind === 'bell') {                                                            // a sound that shakes the floor: dust dances on stone, water shivers
      if (wet) { this._ring(x, h, z, 0.2, 1.6, 1.3, 0.6); this.after(0.12, this._lateRing, x, h, z, 0.6, 0); } else if (near) this._ringOfDust(x, h, z, 0.75, 7, surf);
      return;
    }
    this._walls(x, (near ? h : y) + 0.35, z, 4);
    this.on = surf;
    if (wet) this._plume(x, h, z, kind === 'slam' ? 0.55 : (rocket ? 1 : 0.62));
    if (kind === 'slam') {
      if (wet) return;
      this._ringOfDust(x, h, z, R * 0.85, 20, surf);
      c = this.tone(surf);
      _d[0] = 0; _d[1] = 1; _d[2] = 0;
      for (i = 0; i < 5; i++) {                                                     // the floor spits it up around the hammer
        a = (i + Math.random() * 0.6) / 5 * TAU; v = rand(0.16, 0.24);
        j = p.add(K.jet, x + Math.cos(a) * 0.16, h, z + Math.sin(a) * 0.16, 0, 0, 0, rand(0.26, 0.4), v, v * rand(2, 2.6));
        p.aim(j, Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9, true); p.tint(j, c[0], c[1], c[2], 0.85); p.plane(j, 0, 1, 0, 0.05);
      }
      this.burst(K[SPOIL[surf]] || K.chip, 12 * m, x, y + 0.03, z, _d, 0.62, 1.4, 4.6, 0.8, 1.8, 0.005, 0.02, 1, c, 1);
      this.burst(K.crumb, 14 * m, x, y + 0.03, z, _d, 0.75, 0.8, 3.4, 0.6, 1.4, 0.0025, 0.007, 1, c, 1);
      if (surf === 'snow' || surf === 'sand' || surf === 'moss' || surf === 'gravel') this.mark(surf === 'snow' ? 'snow0' : 'sand0', x, h, z, 0, 0, 0, 0.5, 0.5, 1, c, 40);
      else this.mark('quake', x, h, z, 0, 0, 0, 0.62, 0.62, surf === 'wood' ? 0.6 : 1, c);
      return;
    }
    // ---- light and fire: white-hot for one picture, orange for two or three ----
    this.light(x, y + 0.25, z, rocket ? 11 : 8.5, FLASH, rocket ? 5 : 3.6, rocket ? 0.3 : 0.19);
    for (i = 0; i < (rocket ? 8 : 5); i++) {
      a = Math.random() * TAU; v = rand(0.6, rocket ? 6.5 : 5);
      this._keep(this.flame(x, y + 0.1, z, Math.cos(a) * v, rand(0.3, 4), Math.sin(a) * v, rand(0.07, rocket ? 0.3 : 0.13), rocket ? 0.16 : 0.12, rocket ? rand(0.5, 0.95) : rand(0.34, 0.6), i < 2 ? 1.45 : rand(0.75, 1.15)));
    }
    // ---- smoke: a ring that the pressure wave throws out, and a cloud that rises from the middle ----
    for (i = 0, v = (rocket ? 14 : 12) * (0.55 + 0.45 * m) * (wet ? 0.6 : 1); i < v; i++) {
      a = (i + Math.random() * 0.7) / v * TAU; j = rand(rocket ? 8 : 6, rocket ? 14 : 11.5);
      j = p.add(K.smoke, x, y + 0.08, z, Math.cos(a) * j, rand(-0.3, 2.6), Math.sin(a) * j, rand(1.3, rocket ? 3 : 2.4), rocket ? 0.28 : 0.22, rand(0.5, 0.78) * (rocket ? 1.25 : 1));
      a = rocket ? rand(0.40, 0.60) : rand(0.70, 0.86); p.tint(j, a, a * 0.985, a * 0.96, rocket ? 0.72 : 0.62);
      p.t[j] = -rand(0.015, 0.05); this._keep(j);                                   // the flash comes first, or it would have dark holes
    }
    for (i = 0; i < (rocket ? 7 : 4) * (0.55 + 0.45 * m); i++) {
      j = p.add(K.smoke, x + rand(-0.2, 0.2), y + 0.2, z + rand(-0.2, 0.2), rand(-1.4, 1.4), rand(2.2, 7), rand(-1.4, 1.4), rand(1.8, rocket ? 3.6 : 2.7), rocket ? 0.36 : 0.28, rand(0.6, 0.95) * (rocket ? 1.3 : 1));
      a = rocket ? rand(0.32, 0.46) : 0.76; p.tint(j, a, a * 0.98, a * 0.96, rocket ? 0.72 : 0.55); p.t[j] = -rand(0.03, 0.08); this._keep(j);
    }
    unit(_d, 0, 1, 0, 0, 1, 0);
    this.sparks(x, y + 0.05, z, (rocket ? 16 : 8) * m, 4, rocket ? 15 : 11, 2000);
    this.burst(K.ember, (rocket ? 16 : 5) * m, x, y + 0.1, z, _d, 0.7, 1.5, rocket ? 7 : 4.5, 0.7, rocket ? 2.4 : 1.3, 0.003, 0.007, 0.6, WHITE, 1);
    // ---- what the floor gives ----
    if (near && !wet) {
      this._ringOfDust(x, h, z, R * (rocket ? 0.5 : 0.36), rocket ? 10 : 7, surf);
      this.burst(surf === 'wood' ? K.chip : K[SPOIL[surf]] || K.chip, (rocket ? 14 : 5) * m, x, h + 0.04, z, _d, 0.65, 2, rocket ? 8.5 : 5, 1, 2.2, 0.005, rocket ? 0.024 : 0.012, 1, this.tone(surf), 1);
      if (surf !== 'leaf') this.mark('scorch', x, h, z, 0, 0, 0, rocket ? 0.85 : 0.5, rocket ? 0.85 : 0.5, surf === 'snow' ? 0.75 : 1, this.tone(surf), 60);
    }
    // ---- paper: red wrappers of the crackers, wings of the crow ----
    this.burst(K.scrap, (rocket ? 14 : 34) * m, x, y + 0.1, z, _d, 0.76, 3, 18, rocket ? 4 : 6, rocket ? 7 : 11, 0.012, rocket ? 0.036 : 0.034, 1, VERMILION, 1);
    this.burst(K.scrap, (rocket ? 7 : 8) * m, x, y + 0.1, z, _d, 0.76, 3, 16, 4, 8, 0.009, 0.026, 1, rocket ? CHAR : IVORY, 1);
    this.burst(K.ash, (rocket ? 14 : 5) * m, x, y + 0.2, z, _d, 0.8, 1, 5, 1.8, 4, 0.004, 0.009, 1, SOOT, 0.9);
    if (rocket) return;
    for (i = 0; i < 5; i++) { a = Math.random() * TAU; v = this._free(a, rand(0.15, 0.7)); this.after(0.05 + i * 0.055 + rand(0, 0.03), this._pop, x + Math.cos(a) * v, y + rand(0.02, 0.5), z + Math.sin(a) * v, rand(0.65, 1), 0); }
  };

  /* ------------------------------------------------------------- movement */

  X.footstep = function (surf, x, y, z, yaw, side, speed) {
    var p = this.P, m = this.many * this.near(x, y, z), c, bx = Math.sin(yaw), bz = Math.cos(yaw), land = speed > 7.6, k = M.clamp(speed / 5, 0.3, 1.8), i, j, who, a;
    if (!place(x, y, z)) return;
    surf = this.cover(surf, x, y, z); y += this.deep; c = this.tone(surf);
    _n[0] = 0; _n[1] = 1; _n[2] = 0;
    who = this._who(x, y + 0.5, z);
    // ---- the print ----
    who = who < 0 ? null : this._man(who); a = who ? Math.min(1, who.wet) : 0;
    if (surf === 'snow' || surf === 'sand') this._print(surf === 'snow' ? 'psnow' : 'psand', surf, x, y, z, yaw, side, land ? 1 : 0.9, surf === 'snow' ? 38 : 50, 26, c);
    else if (a > 0.1 && surf !== 'water') { this._print('pwet', surf, x, y, z, yaw, side, a, 5, 10, c); who.wet -= 0.11; }
    if (surf === 'water') return;                                                    // splash() does that
    // ---- what it throws up; b = backwards, away from the sole ----
    if (surf === 'snow') {
      _d[0] = bx; _d[1] = 0.8; _d[2] = bz;
      this.burst(K.clump, (land ? 6 : 2.2) * k * m, x, y + 0.02, z, unit(_d, _d[0], _d[1], _d[2], 0, 1, 0), 0.5, 0.5, 1.8 * k, 0.4, 0.9, 0.004, 0.012, 1, c, 1);
      this.burst(K.powder, (land ? 5 : 1.1) * k * m, x, y + 0.03, z, _d, land ? 0.8 : 0.5, 0.3, land ? 2 : 1, 0.4, 0.9, 0.04, 0.06, land ? 4 : 2.8, c, land ? 0.6 : 0.36);
    } else if (surf === 'sand' || surf === 'sandstone') {
      _d[0] = bx * 0.6; _d[1] = 0.7; _d[2] = bz * 0.6;
      if (speed > 2.5) this.burst(K.dust, (land ? 5 : (surf === 'sand' ? 1.2 : 0.7)) * k * m, x, y + 0.03, z, _d, land ? 0.85 : 0.5, 0.2, land ? 1.8 : 0.8, 0.7, 1.7, 0.04, 0.06, land ? 4.4 : 3.6, c, land ? 0.75 : 0.45);
      if (surf === 'sand') this.burst(K.crumb, 3 * k * m, x, y + 0.02, z, _d, 0.5, 0.5, 1.8, 0.4, 0.8, 0.0018, 0.004, 1, c, 1);
    } else if (surf === 'leaf') {
      _d[0] = bx * 0.4; _d[1] = 0.8; _d[2] = bz * 0.4;
      this.burst(this.court === 'hollow' ? K.petal : K.leaf, (land ? 5 : 1.4) * k * m, x, y + 0.02, z, _d, 0.7, 0.4, 1.3 * k, 1.2, 2.4, 0.008, 0.013, 1, this.court === 'hollow' ? BLOSSOM : LEAF, 1);
    } else if (land && surf !== 'moss') {
      for (i = 0; i < 3 * m; i++) {
        j = p.add(K.dust, x, y + 0.03, z, rand(-1.6, 1.6), rand(0.1, 0.4), rand(-1.6, 1.6), rand(0.5, 1), 0.05, rand(0.16, 0.24));
        p.tint(j, c[0], c[1], c[2], 0.4);
      }
    }
  };

  /** A sole is 11 cm wide and 29 cm long. */
  X._print = function (pic, surf, x, y, z, yaw, side, a, life, fade, c) {
    _o.r = c[0]; _o.g = c[1]; _o.b = c[2]; _o.stain = 0; _o.life = life; _o.fade = fade; _o.print = 1; _o.mirror = side ? 0 : 1; _o.item = null;
    this.on = surf;
    if (this._lie(x, y, z)) this.D.mark(pic, x, y, z, 0, 1, 0, Math.cos(yaw), 0, -Math.sin(yaw), 0.066, 0.158, a, _o);
  };

  /** Ring of waves on the water at height y. */
  X._ring = function (x, y, z, s0, s1, life, a) {
    var i;
    s1 = this._wide(x, z, s1);
    i = this.P.add(K.ring, x, y + 0.012, z, 0, 0, 0, life, Math.min(s0, s1 * 0.6), s1);
    this.P.tint(i, 1, 1, 1, a);
  };

  X.splash = function (x, y, z, size) {
    var p = this.P, m = this.many * this.near(x, y, z), i, j, a, v, big = size > 0.17, s = M.clamp(size, 0.04, 1), c = this._dyeAt(x, z);
    if (!place(x, y, z)) return;
    if ((v = p.vat(x, z))) y = p.brim(v);
    this.wetT = this.time;
    this._ring(x, y, z, s * 0.35, s * 2.2 + 0.25, 0.9 + s, 0.8);
    if (big) { this.after(0.16, this._lateRing, x, y, z, s, 0); this.after(0.36, this._lateRing, x, y, z, s * 0.8, 0); }
    if (size > 0.09) {                                                               // even a dart throws up a crown as wide as a hand
      i = p.add(K.crown, x, y - 0.01, z, 0, 0, 0, 0.34 + 0.32 * s, 0.05 + s * 0.52, 0.07 + s * 0.65);
      if (c) p.tint(i, c[0], c[1], c[2], 0.92); else p.tint(i, 1, 1, 1, 0.92);
    }
    if (big) { v = this._wide(x, z, s * 0.95); j = p.add(K.foam, x, y + 0.008, z, 0, 0, 0, 1.1 + s, v * 0.42, v); this._froth(j, c, 0.35, 0.5); }
    for (i = 0; i < (4 + 26 * s) * m; i++) {
      a = Math.random() * TAU; v = Math.sqrt(s) * rand(0.5, 2.4);
      j = p.add(K.drop, x + Math.cos(a) * s * 0.18, y + 0.02, z + Math.sin(a) * s * 0.18, Math.cos(a) * v, Math.sqrt(s) * rand(1.6, 5.2), Math.sin(a) * v, 1.4, rand(0.003, 0.006 + 0.01 * s));
      if (c) p.tint(j, c[0], c[1], c[2], 0.95); else p.tint(j, 1, 1, 1, 0.95);
    }
    for (i = 0; i < (big ? 5 * s + 1 : 0.6) * m; i++) {
      j = p.add(K.spray, x, y + 0.05, z, rand(-1, 1) * s * 2, rand(0.8, 3) * Math.sqrt(s), rand(-1, 1) * s * 2, rand(0.35, 0.8), 0.05 + 0.08 * s, 0.14 + 0.4 * s);
      this._froth(j, c, 0.22, 0.3);
    }
  };
  X._lateRing = function (x, y, z, s) { this._ring(x, y, z, s * 0.35, s * 1.9 + 0.2, 0.8 + s, 0.55); };

  /** Where a drop of the colour r, g, b fell on a dry floor. */
  X._wetSpot = function (x, y, z, s, r, g, b) {
    var dye = Math.min(r, g, b) < 0.6 * Math.max(r, g, b);
    if (Math.random() > 0.22 || this.cover('', x, y, z)) return;                      // snow, sand and moss drink it up
    _n[0] = 0; _n[1] = 1; _n[2] = 0; this.last.item = null;
    this._floorOf(x, y + 0.1, z); this.on = this.floorSurf; if (this.on === 'water') return;
    if (dye) { _o.r = 0.01 + r * 0.45; _o.g = 0.01 + g * 0.45; _o.b = 0.01 + b * 0.45; } else _o.r = _o.g = _o.b = 0.4;
    _o.stain = dye ? 0.85 : 0; _o.life = dye ? 40 : 5; _o.fade = 9; _o.print = 1; _o.mirror = 0; _o.item = null;
    if (this._lie(x, y, z)) this.D.mark(Math.random() < 0.5 ? 'wet0' : 'wet1', x, y + 0.02, z, 0, 1, 0, 0, 0, 0, s * 5, s * 5, 0.7, _o);
  };

  /* ------------------------------------------------------- leaking vats */

  X.jet = function (x, y, z, vx, vy, vz, col) {
    var L = this.jets, i, j = null;
    if (!place(x, y, z) || !place(vx, vy, vz)) return;
    for (i = 0; i < L.length; i++) if (Math.abs(L[i].x - x) + Math.abs(L[i].y - y) + Math.abs(L[i].z - z) < 0.03) { j = L[i]; break; }
    if (!j) {
      if (L.length >= 12) return;
      i = col ? 0.85 : 0; col = col ? this._dye(x, z, col) : WHITE;                  // clear water only darkens the stone
      j = { stain: i, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, lr: col[0], lg: col[1], lb: col[2],
        ttl: 0, t: 0, drop: 0, wet: 0, next: 0.12, ask: 0, top: -1000, T: 0, stop: 0, nx: 0, nz: 0, px: x, py: y, pz: z, mx: 1e6, mz: 0, onWater: false };
      L.push(j);
      // it also runs down the wall below the hole
      unit(_n, vx, 0, vz, 0, 0, 1); this.last.item = null; this._whose(x, y, z);
      this.on = this.court === 'foundry' ? 'sandstone' : 'stone';
      this.mark('run', x - _n[0] * 0.02, y - 0.17, z - _n[2] * 0.02, _n[2], 0, -_n[0], 0.105, 0.21, 0.9, this._dyed(j), 60, j.stain);
    }
    j.vx = vx; j.vy = vy; j.vz = vz; j.ttl = 0.12;
  };

  /** Colour of stone soaked with the dye of this stream. */
  X._dyed = function (j) { _c[0] = 0.01 + j.lr * 0.5; _c[1] = 0.01 + j.lg * 0.5; _c[2] = 0.01 + j.lb * 0.5; return _c; };

  /** Does the stream meet something before it comes down? stop = when, in seconds of flow. */
  X._across = function (j) {
    var w = this.world, T = (j.vy + Math.sqrt(Math.max(0, j.vy * j.vy + 19.62 * (j.y - j.top)))) / 9.81, n, t0 = 0.01, t1, d, l, dx, dy, dz;
    j.stop = j.nx = j.nz = 0;
    for (n = 1; w && w.raycast && n < 5; n++, t0 = t1) {
      t1 = T * n * 0.24;
      dx = j.vx * (t1 - t0); dy = j.vy * (t1 - t0) - 4.905 * (t1 * t1 - t0 * t0); dz = j.vz * (t1 - t0); l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (!(l > 1e-4)) continue;
      d = w.raycast(j.x + j.vx * t0, j.y + j.vy * t0 - 4.905 * t0 * t0, j.z + j.vz * t0, dx / l, dy / l, dz / l, l);
      if (d < 0) continue;
      if (w.hitN[1] < 0.7) { j.stop = t0 + (t1 - t0) * d / l; j.nx = w.hitN[0]; j.nz = w.hitN[2]; }
      return;
    }
  };

  /** Where the streams land: drops leap up, the floor gets wet, water shows rings. */
  X._leaks = function (dt) {
    var L = this.jets, i, j, f, n;
    for (i = L.length - 1; i >= 0; i--) {
      j = L[i]; j.t += dt;
      if ((j.ttl -= dt) <= 0) { L.splice(i, 1); continue; }
      if ((j.ask -= dt) <= 0) {                                                      // which floor is under the end of the arc
        j.ask = 0.3; f = j.top > -900 ? j.T : 0.45;
        f = this.P.ground(j.x + j.vx * f, j.y, j.z + j.vz * f); j.onWater = !!this.P.over; j.top = f > -900 ? f : j.y - 1.2;
        this._across(j);
      }
      j.T = j.stop || (j.vy + Math.sqrt(Math.max(0, j.vy * j.vy + 19.62 * (j.y - j.top)))) / 9.81;
      j.px = j.x + j.vx * j.T; j.py = j.stop ? j.y + j.vy * j.T - 4.905 * j.T * j.T : j.top; j.pz = j.z + j.vz * j.T;
      if (j.t < j.T) continue;
      for (j.drop += dt * 30 * this.many * this.near(j.px, j.py, j.pz); j.drop > 1; j.drop--) {
        f = j.stop ? rand(0.2, 1.3) : 0;                                             // off a wall they spring back and down
        n = this.P.add(K.drop, j.px + rand(-0.03, 0.03) + j.nx * 0.02, j.py + 0.01, j.pz + rand(-0.03, 0.03) + j.nz * 0.02, j.vx * 0.12 * (f ? 0 : 1) + j.nx * f + rand(-0.8, 0.8), f ? rand(-0.8, 1) : rand(0.6, 2), j.vz * 0.12 * (f ? 0 : 1) + j.nz * f + rand(-0.8, 0.8), 0.7, rand(0.003, 0.0075));
        this.P.tint(n, j.lr * 1.4, j.lg * 1.4, j.lb * 1.4, 0.95);
      }
      if (j.t < j.next) continue;
      if (j.stop) {                                                                  // it runs down the wall it meets
        unit(_n, j.nx, 0, j.nz, 0, 0, 1); this.last.item = null; this._whose(j.px, j.py, j.pz); j.next = j.t + 6;
        this.on = this.court === 'foundry' ? 'sandstone' : 'stone';
        this.mark('run', j.px, j.py - 0.15, j.pz, _n[2], 0, -_n[0], 0.12, 0.22, 0.9, this._dyed(j), 60, j.stain);
        continue;
      }
      if (j.onWater) { this._ring(j.px, j.py, j.pz, 0.05, 0.4, 0.9, 0.7); j.next = j.t + 0.22; continue; }
      if (Math.abs(j.px - j.mx) + Math.abs(j.pz - j.mz) > 0.22) { j.mx = j.px; j.mz = j.pz; j.wet = 0; }           // the vat runs dry, its stream falls shorter
      if (j.wet < 5) {
        this._floorOf(j.px, j.py + 0.1, j.pz); this.on = this.floorSurf;
        this.last.item = null; _n[0] = 0; _n[1] = 1; _n[2] = 0; n = 0.10 + 0.10 * j.wet;
        this.mark(j.wet & 1 ? 'wet1' : 'wet0', j.px + rand(-0.03, 0.03) * j.wet, j.py + 0.02, j.pz + rand(-0.03, 0.03) * j.wet, 0, 0, 0, n, n, 0.72, this._dyed(j), 40, j.stain);
        j.wet++; j.next = j.t + 0.4 * j.wet;
      } else j.next = j.t + 1;
    }
  };

  /** Draw the streams. Their pieces travel with the water: smooth as glass behind the hole, thinner as they fall faster, then twisted strands and loose drops. */
  X._streams = function () {
    var L = this.jets, i, j, w, t, t0, t1, T, f, e, h, ph, px, py, pz, x, y, z, vx, vy, vz, bx, by, bz, lx, lz, wide, lit, sun, S0 = this.S, E = S0.eye, Sp = S0.constructor;
    for (i = 0; i < L.length; i++) {
      j = L[i]; T = Math.min(j.T, j.t, 1);                                                                             // the first moment it is still on its way
      f = Math.sqrt(j.vx * j.vx + j.vz * j.vz) || 0.01; wide = 0.024 + 0.012 * Math.min(1, f / 2.5); lx = -j.vz / f; lz = j.vx / f;
      x = j.x + j.vx * T * 0.4; y = j.y - 0.8 * T * T; z = j.z + j.vz * T * 0.4;
      lit = S0.light(x, y, z, 0); sun = S0.sun(x, y, z);                                                                  // one for all pieces, or one would see where they meet
      ph = j.t / PIECE; e = Math.floor(ph);                                                                              // e: number of the piece that is coming out
      for (w = 0; (t0 = (w + ph - e - 1) * PIECE) < T; w++) {
        t1 = Math.min(T, t0 + PIECE);                                                                                  // the first one begins behind the hole, where the wall hides it
        if (t1 - t0 < 0.004) continue;
        // drops of the same moment keep their course: what leaves the hole a little to the left lands a little to the left
        f = 0.022 * Math.sin((j.t - t0) * 21 + i) * t0; px = j.x + j.vx * t0 + lx * f; py = j.y + j.vy * t0 - 4.905 * t0 * t0; pz = j.z + j.vz * t0 + lz * f;
        f = 0.022 * Math.sin((j.t - t1) * 21 + i) * t1; x = j.x + j.vx * t1 + lx * f; y = j.y + j.vy * t1 - 4.905 * t1 * t1; z = j.z + j.vz * t1 + lz * f;
        vx = (x - px) * 0.515; vy = (y - py) * 0.515; vz = (z - pz) * 0.515;                                           // half the piece and a little overlap
        bx = vy * (pz - E[2]) - vz * (py - E[1]); by = vz * (px - E[0]) - vx * (pz - E[2]); bz = vx * (py - E[1]) - vy * (px - E[0]);
        t = (t0 + t1) / 2; h = (e - w) * 7919 % 97 / 97;                                                                // a fixed number for every piece
        f = wide * Math.pow(1 + Math.abs(j.vy - 9.81 * t) * 0.25, -0.35) * (1 + 0.9 * t) / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
        x = (px + x) / 2; y = (py + y) / 2; z = (pz + z) / 2;
        S0.put(Sp.LIT, x, y, z, bx * f, by * f, bz * f, -vx, -vy, -vz, 9, 0, 0, S0.pics[t > 0.14 + 0.3 * h ? 'stream1' : 'stream0'], j.lr, j.lg, j.lb, 1, Sp.WATER, 1.4, lit, sun);
      }
    }
  };

  /* -------------------------------------------------------- folded people */

  /** Paper that flies around an upright axis: inwards while a courier folds out of it. */
  X._whirl = function (kind, n, x, y, z, r, up, life, c, s0, s1) {
    var i, j, a, q;
    n = Math.round(n * this.many * this.near(x, y, z));
    for (i = 0; i < n; i++) {
      a = Math.random() * TAU; q = r * rand(0.6, 1.15);
      j = this.P.add(kind, x + Math.cos(a) * q, y + rand(0, up), z + Math.sin(a) * q, 0, 0, 0, life * rand(0.75, 1), rand(s0, s1) * this.mag);
      this.P.aim(j, x, y + rand(0.15, up * 0.85), z);
      this.P.tint(j, c[0], c[1], c[2], 1);
    }
  };

  /** A courier folds together, called again and again while it lasts: n pieces of paper leave (x, y, z); (dx, dz) = direction of the last hit. */
  X.fold = function (x, y, z, dx, dz, n) {
    var W = this._robe(x, y, z) || ROBE.ibis, m = this.many * this.near(x, y, z), j;
    n = n >= 0 ? n : 3;
    unit(_d, (dx || 0) * 0.4, 1, (dz || 0) * 0.4, 0, 1, 0);
    this.burst(K.scrap, n * 0.6 * m, x, y, z, _d, 0.75, 0.4, 2.8, 1.8, 3.6, 0.014, 0.042, 1, W.robe[(Math.random() * 3) | 0], 1);
    this.burst(K.scrap, n * 0.5 * m, x, y, z, _d, 0.75, 0.5, 3, 1.8, 3.6, 0.012, 0.036, 1, IVORY, 1);
    if (Math.random() < n * 0.06) this.burst(K.feather, 1, x, y, z, _d, 0.6, 0.4, 1.6, 3, 5, 0.028, 0.05, 1, W.plume, 1);
    // now and then a scrap has become a small crane; it flies up and is gone
    if (Math.random() < n * 0.045) {
      j = this.P.add(K.crane, x, y + 0.1, z, rand(-1, 1), rand(1, 2), rand(-1, 1), rand(1.7, 2.7), rand(0.055, 0.085) * this.mag);
      this.P.tint(j, IVORY[0], IVORY[1], IVORY[2], 1);
    }
  };

  /** A courier appears at (x, y, z), its feet: paper swirls in for about half a second. */
  X.unfold = function (x, y, z, courier, dye) {
    var W = (dye === undefined && this._robe(x, y, z)) || clothes(courier, dye), i;
    for (i = 0; i < 3; i++) this._whirl(K.whirl, 12, x, y, z, 0.85, 1.75, 0.62, W.robe[i], 0.026, 0.068);
    this._whirl(K.whirl, 26, x, y, z, 1, 1.8, 0.7, IVORY, 0.022, 0.062);
    this.after(0.5, this._settle, x, y, z, 0, 0);
  };
  /** Paper that comes to stand on the floor moves the air and whatever lies there. */
  X._settle = function (x, y, z) {
    var h = this._floorOf(x, y + 0.2, z), s = this.floorSurf, snow = s === 'snow';
    if (Math.abs(h - y) > 0.4) return;
    if (s === 'water') { this._ring(x, h, z, 0.2, 0.9, 1.1, 0.5); return; }
    if (s === 'moss') return;
    _n[0] = _d[0] = 0; _n[1] = _d[1] = 1; _n[2] = _d[2] = 0;
    this.burst(snow ? K.powder : K.dust, 6 * this.many, x, h + 0.04, z, _d, 1, 0.6, 1.9, 0.6, 1.4, 0.09, 0.15, 2.2, this.tone(s), snow || s === 'sandstone' || s === 'sand' ? 0.42 : 0.24, 1);
  };

  /** The paper double folds out of the courier's own shape, or falls apart again. */
  X.echo = function (x, y, z, courier, dye) {
    var W = clothes(courier, dye);
    this._whirl(K.whirl, 34, x, y, z, 0.6, 1.75, 0.5, IVORY, 0.026, 0.066);
    this._whirl(K.whirl, 12, x, y, z, 0.65, 1.75, 0.5, W.robe[1], 0.022, 0.055);
  };

  /** The tea works: steam rises from the courier, a leaf or two. (x, y, z) = feet. */
  X.heal = function (x, y, z) {
    var i, j, n = 3 + 4 * this.many;
    this.near(x, y, z);
    for (i = 0; i < n; i++) {
      j = this.P.add(K.steam, x + rand(-0.24, 0.24), y + rand(0.8, 1.5), z + rand(-0.24, 0.24), rand(-0.1, 0.1), rand(0.25, 0.7), rand(-0.1, 0.1), rand(1.2, 2.2), 0.08, rand(0.22, 0.38));
      this.P.tint(j, 1, 1, 0.97, 0.5);
    }
    unit(_d, 0, 1, 0, 0, 1, 0);
    this.burst(K.leaf, 3 * this.many, x, y + 1.1, z, _d, 0.8, 0.4, 1.2, 1.6, 2.6, 0.009, 0.017, 1, TEA, 1);
  };

  /** Leaf gold in the air: comes off the golden crane and off whoever carries Overdrive. */
  X.gold = function (x, y, z, n, v) {
    this.near(x, y, z); v = v || 0.6;
    unit(_d, 0, 1, 0, 0, 1, 0);
    this.burst(K.gold, (n || 1) * (0.5 + 0.5 * this.many), x, y, z, _d, 0.9, 0, v, 1.8, 3.6, 0.015, 0.034, 1, GOLD, 1);
  };

  /** Capsules, medals, victory: paper in the colours of the house and leaf gold instead of coloured confetti. */
  X.celebrate = function (x, y, z, n) {
    var m = (0.6 + 0.4 * this.many) * (this.time - this.partyT > 3 ? 2.2 : 1);               // the first volley is the biggest
    this.partyT = this.time;
    this.near(x, y, z);
    unit(_d, 0, 1, 0, 0, 1, 0);
    this.packed = true; this.loft = 1.1;
    this.burst(K.scrap, n * 0.62 * m, x, y, z, _d, 0.36, 9, 18, 3.6, 5.6, 0.024, 0.066, 1, VERMILION, 1);
    this.burst(K.scrap, n * 0.54 * m, x, y, z, _d, 0.36, 9, 18, 3.6, 5.6, 0.024, 0.066, 1, IVORY, 1);
    this.burst(K.scrap, n * 0.2 * m, x, y, z, _d, 0.36, 9, 17, 3.6, 5.6, 0.024, 0.056, 1, INDIGO, 1);
    this.loft = 0.8;
    this.burst(K.gold, n * 0.9 * m, x, y, z, _d, 0.4, 11, 22, 3.6, 6, 0.016, 0.04, 1, GOLD, 1);
    this.packed = false; this.loft = 1;
  };

  FX.TONE = TONE; FX.ROBE = ROBE; FX.SURFACES = HIT;
};
