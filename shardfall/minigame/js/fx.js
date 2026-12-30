'use strict';
/**
 * Visual effects. The simulation reports what happened (fx_events.js: a dart met wood with 60 joules, a gun went off, a boot came
 * down in snow), this module keeps the bodies, marks, darts and lights that follow from it and draws them.
 *
 * In a match:
 *   fx.attach(match)            once, after its world, scene, props and actors exist: real floors and water, wind, breath, slide spray, wakes.
 *                               Without it the world and props of r.scene are used as soon as the first frame is drawn
 *   fx.update(dt)               game time
 *   fx.drawSolids(r)            before r.render: standing darts, debris
 *   fx.drawProjectiles(r, list) before r.render: everything that flies (match.shots.live), with its trail
 *   fx.pushLights(r)            before r.render: flashes
 *   fx.build(cam)               before r.render, after the calls above
 *   fx.draw, fx.drawVm          the callbacks particles / vmParticles of r.render
 *   fx.clear()                  a match ends or begins
 *   fx.setTier(0..2)            follows r.tier by itself; fx.setCalm(true): soft flashes, less weather before the eyes (follows match.settings.motion by itself)
 *
 * fx.dim   = 1 by day, less where the picture is exposed for a night: whoever lets a fire of his own shine multiplies its light by it.
 * fx.stats = { sprites, marks, darts, fill, lost } of the last frame, for tests and the profiler.
 */
var M = require('./math');
var Loader = require('./loader');
var Sprites = require('./sprites');
var GROUND = require('./fx_ground');
var Pool = require('./fx_pool');
var Weather = require('./fx_weather');
var Decals = require('./decals');
var m4 = M.m4, S = Sprites, K;

/** Per tier: bodies in the air, share of the bodies an event asks for, screens that clouds may paint over each other, standing darts, models of flying darts, mist sheets, fireflies. */
var TIERS = [
  { cap: 240, many: 0.45, full: 1, darts: 8, fly: 5, mist: 3, bugs: 9 },
  { cap: 640, many: 1, full: 2.2, darts: 16, fly: 12, mist: 7, bugs: 16 },
  { cap: 880, many: 1.3, full: 4.5, darts: 24, fly: 18, mist: 10, bugs: 20 }
];
/** Models of what flies and stands in walls, made at their real size by the weapon artists: the first one that is loaded is used. */
var DART = {
  pulsar: ['SunDart', 'BoltLong'], hornet: ['BoltShort', 'SunDart'], sidekick: ['BoltShort', 'SunDart'], zip: ['Needle', 'InkDart'], farsight: ['InkDart', 'Needle'],
  breaker: ['BellShot'], tricore: ['BellShot'], verdict: ['BellShot'], comet: ['FirecrowRocket']
};
var LIGHTS = 12;

function FX() {
  var i;
  this.S = new Sprites();
  this.P = new Pool(this.S);
  this.W = new Weather(this.S);
  this.D = new Decals(this.S);
  K = this.K = this.P.K;
  this.halos = [];                         // of the old interface: the scene draws the halos of its lamps itself
  this.lts = [];                           // lights that fade: { x, y, z, rad, r, g, b, t, life }
  this.spareLts = [];
  for (i = 0; i < LIGHTS; i++) this.spareLts.push({ x: 0, y: 0, z: 0, rad: 1, r: 0, g: 0, b: 0, t: 0, life: 1 });
  this.debris = [];                        // tumbling meshes
  this.now = [];                           // glows of this frame only: layer, x, y, z, size, r, g, b, a
  this.nowN = 0;
  this.jets = [];                          // streams of leaking vats
  this.later = [];                         // things that happen a moment later: { t, fn, x, y, z, a, b }
  this.spareLater = [];
  this.time = 0; this.step = 0; this.flown = 0;
  this.tier = 1; this.many = 1; this.calm = false; this.motion = true; this.dim = 1;
  this.match = null; this.world = null; this.props = null; this.scene = null; this.court = '';
  this.fly = []; this.flyN = 0; this.flew = -9;                       // trails of what flies: place, direction, length, look, whose
  this.fires = []; this.fireN = 0;                                    // rockets that burn: tail, direction of the flame, strength, length
  this.last = { surf: 'stone', item: null, solid: -1, side: null, over: false, film: false, gone: false, seen: false, other: false, go: 0 };      // the last impact, see _meet(): stick() follows it
  this.stats = { sprites: 0, marks: 0, darts: 0, fill: 0, lost: 0 };
  this._m = m4.create(); this._v = [0, 0, 0]; this._w = [0, 0, 0];
  this._o = { shadow: 1 }; this._oFar = { shadow: 0 };
  var self = this;
  this._model = function (r, name, mat, len, o) { self._put(r, name, mat, len, o); };
  this.P.onWater = function (x, y, z, s) { self._ring(x, y, z, s * 2.5, s * 9, 0.9, 0.5); };
  this.P.onDrop = function (x, y, z, s, i) { self._wetSpot(x, y, z, s, this.cr[i], this.cg[i], this.cb[i]); };
  this.initEvents();
  this.initAmbient();
  this.setTier(1);
}

FX.prototype.setTier = function (t) {
  var T = TIERS[t = M.clamp(t | 0, 0, 2)];
  this.tier = t; this.many = T.many;
  this.P.cap = T.cap; this.P.full = T.full; this.D.maxDarts = T.darts;
};

/** For players who get dizzy or are sensitive to light. */
FX.prototype.setCalm = function (on) { this.calm = !!on; this.W.share = on ? 0.4 : 1; };

/** What the player chose in the settings; it may change while a match waits. */
FX.prototype._heed = function (s) {
  this.motion = s.motion;
  this.setCalm(s.calm || s.flash === false || s.motion === false || s.motion < 0.5);
};

FX.prototype.attach = function (match) {
  var s = match && match.settings;
  this.match = match || null;
  if (s) this._heed(s);
  this._link(match ? match.world : null, match ? match.scene || null : null, match ? match.props || null : null);
};

FX.prototype._link = function (world, scene, props) {
  this.world = world || null; this.scene = scene || null; this.props = props || null;
  this.court = (world && (world.name || world.id)) || (scene && scene.id) || '';
  GROUND.ready(this.court);
  this.P.world = this.world; this.P.court = this.court; this.P.vats = (this.props && this.props.vats) || null;
  this.D.attach(this.world, this.props);
  this.W.set(this.scene, this.world);
  this.setAmbient();
};

/** Follow the scene the renderer shows when nobody attached a match. */
FX.prototype._see = function (r) {
  var s = r.scene;
  this.dim = Sprites.dim(s && s.env);
  if (r.tier !== undefined && r.tier !== this.tier) this.setTier(r.tier);
  if (s === this.scene && (!s || !s.world || s.world === this.world)) return;
  if (this.match && this.match.scene === undefined) { this.scene = s; this.W.set(s, this.world); this.setAmbient(); return; }
  if (!this.match || this.match.scene === s) this._link(s && s.world, s, s && s.props);
};

FX.prototype.clear = function () {
  this.P.clear(); this.D.clear();
  while (this.lts.length) this.spareLts.push(this.lts.pop());
  while (this.later.length) this.spareLater.push(this.later.pop());
  this.debris.length = 0; this.jets.length = 0; this.nowN = 0; this.flyN = this.fireN = 0; this.flew = -9;
  this.match = null; this.world = null; this.props = null; this.scene = null; this.court = '';
  this.P.world = this.P.vats = null; this.P.court = ''; this.D.attach(null, null); this.W.set(null, null);
  this.last.item = this.last.side = null; this.last.solid = -1;
  this.clearAmbient();
};

/* ------------------------------------------------------------------ frame */

FX.prototype.update = function (dt) {
  var i, e, wx, wz, m = this.match, w;
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.25);
  if (m && m.settings && m.settings.motion !== this.motion) this._heed(m.settings);
  this.time += dt; this.step = Math.min(0.25, this.step + dt); this.flown += dt;
  w = this.scene && this.scene.env ? this.scene.env.wind : null;
  wx = m && m.shots && m.shots.windX !== undefined ? m.shots.windX : (w ? w[0] : 0.8);
  wz = m && m.shots && m.shots.windZ !== undefined ? m.shots.windZ : (w ? w[1] : 0.4);
  this.P.windX = wx * 0.6; this.P.windZ = wz * 0.6;        // between walls and close to the ground the air is slower than over the roofs
  for (i = this.later.length - 1; i >= 0; i--) {
    e = this.later[i];
    if ((e.t -= dt) > 0) continue;
    this.later[i] = this.later[this.later.length - 1]; this.later.pop();
    e.fn.call(this, e.x, e.y, e.z, e.a, e.b);
    this.spareLater.push(e);
  }
  this.ambient(dt);
  this._leaks(dt);
  this.P.update(dt);
  this.D.update(dt);
  this.W.update(dt, wx, wz);
  for (i = this.lts.length - 1; i >= 0; i--) { e = this.lts[i]; e.t += dt; if (e.t >= e.life) { this.lts[i] = this.lts[this.lts.length - 1]; this.lts.pop(); this.spareLts.push(e); } }
  this._tumble(dt);
};

/** Call fn(x, y, z, a, b) on this object in t seconds. */
FX.prototype.after = function (t, fn, x, y, z, a, b) {
  var e;
  if (this.later.length > 60) return;
  e = this.spareLater.pop() || { t: 0, fn: null, x: 0, y: 0, z: 0, a: 0, b: 0 };
  e.t = t; e.fn = fn; e.x = x; e.y = y; e.z = z; e.a = a; e.b = b;
  this.later.push(e);
};

FX.prototype.build = function (cam) {
  var r = this.r, S0 = this.S, i, N = this.now, s, st = this.stats, R, U;
  if (!r) return;                                          // drawSolids or pushLights bring the renderer; without it there is nothing to light
  S0.begin(r, cam);
  R = S0.right; U = S0.upv;
  this._streams();
  this._trails(S0);
  this._bugsNow(S0, this.step);
  this.P.build(true);
  for (i = 0; i < this.nowN; i += 9) {
    s = N[i + 4];
    S0.put(N[i], N[i + 1], N[i + 2], N[i + 3], R[0] * s, R[1] * s, R[2] * s, U[0] * s, U[1] * s, U[2] * s, 9, 0, 0, S0.pics.glow, N[i + 5], N[i + 6], N[i + 7], N[i + 8], S.LENS, 1.4 * S0.dim, 0, 0.35);
  }
  this.nowN = 0; this.step = 0;
  S0.end();
  st.sprites = S0.n; st.fill = S0.fill; st.lost = this.P.lost + S0.lost; st.darts = this.D.darts.length; st.marks = this.D.top;
};

FX.prototype.draw = function (r) {
  if (this.r !== r) { this.r = r; return; }
  this._warm(r);
  this.D.draw(r);
  this.S.draw(r);
  this.W.draw(r);
};
/** Shaders are made one per picture, in the lobby or at the latest in the first pictures of a court, not when something goes off. */
FX.prototype._warm = function (r) {
  var was = r._pg;
  if (this.S.r === r && !this.S.ready(r)) this.S._program(r);
  else if (!this.D.warm(r) && !this.W.warm(r)) return;
  if (was) r.gl.useProgram(was.p);                         // each leaves its own program behind
};
FX.prototype.drawVm = function (r) { if (this.r === r) this.S.drawVm(r); };

/** Queue meshes: darts that stand in things, chunks that tumble. */
FX.prototype.drawSolids = function (r) {
  var m = this._m, i, d, s;
  this.r = r;
  this._see(r);
  this.D.drawSolids(r, this._model);
  for (i = 0; i < this.debris.length; i++) {
    d = this.debris[i]; s = Math.min(1, d.life / 0.5);
    m4.fromTranslation(m, d.x, d.y, d.z);
    m4.rotateY(m, m, d.ry); m4.rotateX(m, m, d.rx); m4.rotateZ(m, m, d.rz);
    m4.scale(m, m, s, s, s);
    m4.multiply(m, m, d.base);
    r.draw(d.mesh, m, 1, d.tint, 0.3);
  }
};

/** The first loaded model of a list. A plain stand-in only where there are no weapon files at all, never while they are on their way. */
var Assets = null, Greybox = null, noGrey = false;
FX.prototype._put = function (r, names, mat, len, o) {
  var i, mo;
  Assets = Assets || require('./assets');
  for (i = 0; r.drawModel && Assets.model && i < names.length; i++) if ((mo = Assets.model(names[i]))) { r.drawModel(mo, mat, o); return; }
  if (Loader.coming && (Loader.coming('arms') || Loader.coming('core'))) return;
  if (!Greybox && !noGrey) { try { Greybox = require('./greybox'); } catch (e) { noGrey = true; } }
  if (Greybox && Greybox.put) Greybox.put(r, names[0], names === DART.comet ? 'rocket' : 'dart', mat);
};

/* ----------------------------------------------------------------- lights */

/** A light that fades out over `life` seconds. col = [r, g, b]; k scales its brightness. */
FX.prototype.light = function (x, y, z, radius, col, k, life) {
  var l;
  l = x + y + z + radius + col[0] + col[1] + col[2] + (k || 0);
  if (!(l - l === 0)) return;
  l = this.spareLts.pop() || this.lts.shift();
  k = (k === undefined ? 1 : k) * (this.calm ? 0.45 : 1);
  l.x = x; l.y = y; l.z = z; l.rad = radius; l.r = col[0] * k; l.g = col[1] * k; l.b = col[2] * k; l.t = 0; l.life = life || 0.12;
  this.lts.push(l);
};

FX.prototype.pushLights = function (r) {
  var i, l, k, d = this.dim = Sprites.dim(r.scene && r.scene.env);
  this.r = r;
  for (i = 0; i < this.lts.length; i++) {
    l = this.lts[i]; k = 1 - l.t / l.life;
    k = k > 0 ? k * k * d : 0;                              // fire cools: its light is gone before the last of its red
    if (k > 0) r.addLight(l.x, l.y, l.z, l.rad, l.r * k, l.g * k, l.b * k);
  }
};

/* ------------------------------------------------------- things that fly */

function seen(p, out) {
  var k = p.s < 7 ? 1 - p.s / 7 : 0;                       // leaves the barrel, joins the true path within 7 m (ballistics.js)
  k *= k;
  out[0] = p.x + (p.ox || 0) * k; out[1] = p.y + (p.oy || 0) * k; out[2] = p.z + (p.oz || 0) * k;
  return out;
}

/**
 * Draw everything in flight. list = match.shots.live: { type 0 dart or ball, 1 rocket, 2 thrown; def, owner {team, isPlayer}, x..z, vx..vz,
 * s = metres flown, t = age, ox, oy, oz, spin, wob, wet }. Trails and smoke are remembered for build().
 */
FX.prototype.drawProjectiles = function (r, list) {
  var i, p, a = this._v, m = this._m, E = this.S.eye, dx, dy, dz, d2, n = 0, T = TIERS[this.tier], D, mo, dt = this.flown, L = this.fly, v, q, o;
  this.r = r; this.flown = 0; this.flyN = 0; this.fireN = 0; this.flew = this.time;
  Assets = Assets || require('./assets');
  for (i = 0; i < list.length; i++) {
    p = list[i]; seen(p, a);
    dx = a[0] - E[0]; dy = a[1] - E[1]; dz = a[2] - E[2]; d2 = dx * dx + dy * dy + dz * dz;
    v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
    if (p.type === 2) {
      m4.fromTranslation(m, a[0], a[1], a[2]);
      m4.rotateY(m, m, M.yawTo(p.vx, p.vz)); m4.rotateX(m, m, -(p.spin || 0));
      mo = Assets.model && Assets.MODEL ? Assets.model(Assets.MODEL[p.def.id]) : null;
      if (mo && r.drawModel) r.drawModel(mo, m, this._o);
      else if (p.mesh) r.draw(p.mesh, m, 1, null, 0.4);
      if (p.def.id === 'frag' && dt > 0) this._fuse(a[0] + m[4] * 0.09, a[1] + m[5] * 0.09, a[2] + m[6] * 0.09, dt, p);
      continue;
    }
    D = DART[p.def.id] || DART.pulsar;
    if (p.type === 1 || (d2 < 900 && n < T.fly && (p.def.dart || d2 < 100))) {
      n++;
      m4.fromTranslation(m, a[0], a[1], a[2]);
      m4.rotateY(m, m, M.yawTo(p.vx, p.vz)); m4.rotateX(m, m, M.pitchTo(p.vx, p.vy, p.vz));
      m4.rotateZ(m, m, p.type === 1 ? Math.sin(p.wob || 0) * 0.25 : p.t * 40 + (p.spin || 0));
      this._put(r, D, m, p.def.len, d2 < 64 || p.type === 1 ? this._o : this._oFar);
      if (p.type === 1) { this._rocket(p, a, v, dt); continue; }
    }
    if (p.wet || v < 3) continue;
    // remembered for the trail: place, direction, length, colour
    o = this.flyN * 9; this.flyN++;
    q = Math.min(p.s * 0.92, v * (p.def.dart ? 0.034 : 0.022) + 0.3);
    L[o] = a[0]; L[o + 1] = a[1]; L[o + 2] = a[2]; L[o + 3] = p.vx / v; L[o + 4] = p.vy / v; L[o + 5] = p.vz / v; L[o + 6] = q;
    L[o + 7] = p.def.id === 'farsight' ? 2 : (p.def.dart ? 1 : 0); L[o + 8] = this._mine(p.owner) ? 1 : 0;
    if (p.def.id === 'farsight' && dt > 0) this._ink(p, a, v, dt);
  }
};

/** The paper crow: while the grain burns a tongue of fire stands behind it; the smoke it leaves shows where it came from. */
FX.prototype._rocket = function (p, a, v, dt) {
  var P = this.P, L = this.fires, u, i, n, j, q, d, h, w, own, bx = p.vx / (v || 1), by = p.vy / (v || 1), bz = p.vz / (v || 1), burn = p.def.burn || 0.6, x = a[0] - bx * 0.11, y = a[1] - by * 0.11, z = a[2] - bz * 0.11;
  u = 1 - M.clamp01((p.t - burn) / 0.12);                                        // 1 while it burns, 0 a moment later
  if (u > 0) {
    q = 0.85 + 0.15 * Math.sin(this.time * 91 + p.t * 40);
    i = this.fireN * 8; this.fireN++;
    L[i] = x; L[i + 1] = y; L[i + 2] = z; L[i + 3] = -bx; L[i + 4] = -by; L[i + 5] = -bz; L[i + 6] = u * q; L[i + 7] = Math.min(1, p.t / 0.05);
    q *= u * (this.calm ? 0.45 : 1) * this.dim;
    this.r.addLight(x - bx * 0.15, y - by * 0.15, z - bz * 0.15, 4.5, 1.5 * q, 0.92 * q, 0.46 * q);
  }
  if (!(dt > 0)) return;
  d = v * Math.min(dt, 0.1);                                                      // the way since the last picture
  if (u > 0) for (i = 0, n = dt * 70 * this.many + Math.random(); i < (n | 0); i++) {
    q = M.rand(2, 9);
    j = P.add(K.spark, x, y, z, p.vx * 0.3 - bx * q + M.rand(-1.5, 1.5), p.vy * 0.3 - by * q + M.rand(-1.2, 1.6), p.vz * 0.3 - bz * q + M.rand(-1.5, 1.5), M.rand(0.1, 0.4), M.rand(0.0018, 0.0034));
  }
  if (p.t > burn + 0.5) return;
  own = p.owner && p.owner.isPlayer;                                              // looks right down the rope: less of it
  // four small rockets under the wings: a rope as thick as an arm, of puffs that overlap; it swells, wavers and tears in the wind
  h = u > 0 ? 0.13 + 0.07 / this.many : 0.6; w = Math.sqrt(h / 0.2);
  for (n = Math.floor(p.s / h); n > 0 && n * h > p.s - d; n--) {
    q = p.s - n * h; q = M.clamp(q + M.rand(-0.3, 0.3) * h, 0, d);
    j = P.add(K.smoke, x - bx * q + M.rand(-0.03, 0.03), y - by * q + M.rand(-0.03, 0.03), z - bz * q + M.rand(-0.03, 0.03), -bx * M.rand(0.6, 1.8) + M.rand(-0.6, 0.6), -by * M.rand(0.6, 1.8) + M.rand(-0.5, 0.7), -bz * M.rand(0.6, 1.8) + M.rand(-0.6, 0.6),
      u > 0 ? M.rand(1.1, 2.8) : 0.8, u > 0 ? M.rand(0.15, 0.21) * w : 0.04, u > 0 ? M.rand(0.26, 0.6) * w : 0.12);
    q = M.rand(0.7, 0.8); P.tint(j, q, q * 0.985, q * 0.965, u > 0 ? (own ? 0.4 : M.rand(0.42, 0.62)) : 0.26); if (own) P.own(j);
  }
};

/** The match of a thrown cracker: spits a few sparks and draws a thread of smoke, so that everybody sees it coming. */
FX.prototype._fuse = function (x, y, z, dt, p) {
  var P = this.P, i, n = dt * 55 * (0.5 + 0.5 * this.many) + Math.random(), j;
  for (i = 0; i < (n | 0); i++) P.add(K.spark, x, y, z, p.vx * 0.5 + M.rand(-1.6, 1.6), p.vy * 0.5 + M.rand(-0.6, 2.2), p.vz * 0.5 + M.rand(-1.6, 1.6), M.rand(0.05, 0.2), M.rand(0.0012, 0.0022));
  if (Math.random() < dt * 26) { j = P.add(K.smoke, x, y, z, M.rand(-0.1, 0.1), 0.3, M.rand(-0.1, 0.1), M.rand(0.7, 1.1), 0.014, M.rand(0.06, 0.1)); P.tint(j, 0.82, 0.82, 0.8, 0.34); }
  FUSE[2] = 0.45 + 0.3 * Math.random();
  this._now(S.GLOW, x, y, z, 0.035 + 0.02 * Math.random(), FUSE, 1.1);
};
var FUSE = [1, 0.84, 0.6];

/** The needle of the long gun leaves a hair of ink in the air for half a second: one sees where the shot came from. */
FX.prototype._ink = function (p, a, v, dt) {
  var l = Math.min(v * Math.min(dt, 0.1), Math.max(0, p.s - 0.6)) / 2, ux = p.vx / v, uy = p.vy / v, uz = p.vz / v, i;
  if (l < 0.05) return;
  i = this.P.add(K.trail, a[0] - ux * l, a[1] - uy * l, a[2] - uz * l, 0, 0, 0, 0.5, 0.012, 0.045);
  this.P.aim(i, ux, uy, uz); this.P.rot[i] = l * 1.04; this.P.tint(i, 0.09, 0.085, 0.13, 0.42);
};

FX.prototype._mine = function (o) {
  var me = this.match && this.match.player;
  return !!o && (o.isPlayer || (me ? o.team === me.team : o.team === 'a'));
};

/** The air a dart has pushed aside: a thin veil behind it, warm for the own side, cool for the other. */
FX.prototype._trails = function (S0) {
  var L = this.fly, i, o, E = S0.eye, x, y, z, ux, uy, uz, l, w, bx, by, bz, q, own, dark, d;
  if (this.time - this.flew > 0.1) return;
  for (i = 0; i < this.fireN; i++) this._tongue(S0, this.fires, i * 8);
  for (i = 0; i < this.flyN; i++) {
    o = i * 9; l = L[o + 6] / 2; ux = L[o + 3]; uy = L[o + 4]; uz = L[o + 5];
    x = L[o] - ux * l; y = L[o + 1] - uy * l; z = L[o + 2] - uz * l; own = L[o + 8]; dark = L[o + 7] === 2;
    bx = uy * (z - E[2]) - uz * (y - E[1]); by = uz * (x - E[0]) - ux * (z - E[2]); bz = ux * (y - E[1]) - uy * (x - E[0]);
    q = Math.sqrt(bx * bx + by * by + bz * bz);
    if (q < 1e-4) continue;
    d = Math.sqrt((x - E[0]) * (x - E[0]) + (y - E[1]) * (y - E[1]) + (z - E[2]) * (z - E[2]));
    w = (L[o + 7] === 0 ? 0.016 : 0.022) + d * 0.0011; w /= -q;
    S0.put(S.LIT, x, y, z, ux * l, uy * l, uz * l, bx * w, by * w, bz * w, 9, 0, 0, S0.pics.trail,
      dark ? 0.05 : (own ? 1 : 0.72), dark ? 0.045 : (own ? 0.9 : 0.86), dark ? 0.09 : (own ? 0.74 : 1), dark ? 0.6 : 0.46, S.THIN, dark ? 1 : 1.3, S0.light(x, y, z, 0), 1);
  }
};

/** Flame behind a rocket: a long tongue in the picture of the muzzle fire, and the glare of its root in the lens. */
FX.prototype._tongue = function (S0, L, o) {
  var E = S0.eye, x = L[o], y = L[o + 1], z = L[o + 2], ux = L[o + 3], uy = L[o + 4], uz = L[o + 5], k = L[o + 6], l = (0.10 + 0.13 * k) * L[o + 7], w = 0.05 + 0.03 * k, bx, by, bz, q, R = S0.right, U = S0.upv;
  bx = uy * (z - E[2]) - uz * (y - E[1]); by = uz * (x - E[0]) - ux * (z - E[2]); bz = ux * (y - E[1]) - uy * (x - E[0]);
  q = Math.sqrt(bx * bx + by * by + bz * bz);
  if (q > 1e-4) { q = w / q; S0.put(S.LIT, x + ux * l * 0.9, y + uy * l * 0.9, z + uz * l * 0.9, bx * q, by * q, bz * q, ux * l, uy * l, uz * l, 9, 0, 0, S0.pics.fire0, 1, 0.8, 0.56, k, S.FIRE, this.calm ? 1.2 : 2.6, 0, 0.2); }
  q = 0.075 * (0.8 + 0.2 * k);
  S0.put(S.LIT, x, y, z, R[0] * q, R[1] * q, R[2] * q, U[0] * q, U[1] * q, U[2] * q, 9, 0, 0, S0.pics.fire2, 1, 0.82, 0.6, k, S.FIRE, this.calm ? 1 : 2.2, 0, 0.2);
  q = 0.32;
  S0.put(S.GLOW, x, y, z, R[0] * q, R[1] * q, R[2] * q, U[0] * q, U[1] * q, U[2] * q, 9, 0, 0, S0.pics.glow, 1, 0.62, 0.3, 0.32 * k * (this.calm ? 0.4 : 1), S.LENS, S0.dim, 0, 0);
};

/* ---------------------------------------------------------- tumbling meshes */

/** A solid mesh that flies off and comes to rest. */
FX.prototype.addDebris = function (mesh, mat, vx, vy, vz, life, tint, floorY) {
  var i, d;
  if (this.debris.length >= 60) this.debris.shift();
  d = { mesh: mesh, x: mat[12], y: mat[13], z: mat[14], vx: vx, vy: vy, vz: vz, ax: M.rand(-7, 7), ay: M.rand(-7, 7), az: M.rand(-7, 7), rx: 0, ry: 0, rz: 0,
    life: life, tint: tint || null, floor: floorY === undefined ? 0 : floorY, base: new Float32Array(16), rest: false };
  for (i = 0; i < 12; i++) d.base[i] = mat[i];
  d.base[15] = 1;
  this.debris.push(d);
};

FX.prototype._tumble = function (dt) {
  var i, d, y;
  for (i = this.debris.length - 1; i >= 0; i--) {
    d = this.debris[i];
    d.life -= dt;
    if (d.life <= 0) { this.debris.splice(i, 1); continue; }
    if (d.rest) continue;
    d.vy -= 9.81 * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    d.rx += d.ax * dt; d.ry += d.ay * dt; d.rz += d.az * dt;
    y = this.world ? this.P.ground(d.x, d.y - d.vy * dt + 0.1, d.z) : d.floor;
    if (y < -900) y = d.floor - 6;
    if (d.y < y + 0.06 && d.vy < 0) {
      d.y = y + 0.06;
      if (d.vy > -0.9) d.rest = true;
      d.vy *= -0.32; d.vx *= 0.6; d.vz *= 0.6; d.ax *= 0.5; d.ay *= 0.5; d.az *= 0.5;
    }
  }
};

/* --------------------------------------------- the interface of version 2 */

/** One body from numbers: flag 1 = glows, 2 = drawn out along its flight, 4 = bounces. Size and colour decide what it is made of. */
FX.prototype.spawn = function (x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, flag) {
  var P = this.P, i, s = Math.max(s0, s1), gold = r > 0.8 && g < r * 0.95 && b < g * 0.75, k = 1;
  if (flag & 2) {
    if (life < 0.06 && this.time - this.flew < 0.3) return P.max;      // drawProjectiles shows darts itself
    i = P.add(K.spark, x, y, z, vx, vy, vz, Math.max(life, 0.03), Math.min(0.012, s * 0.5));
  } else if (s <= 0.045 && !(flag & 1)) {
    // leaf gold and scraps are drawn larger than life or nobody would see them
    i = P.add(gold ? K.gold : K.flake, x, y, z, vx, vy, vz, life * (gold ? 1.6 : 1), Math.max(0.011, s * 0.6));
    if (gold) { r = 0.95; g = 0.62; b = 0.2; k = 1; } else { r *= r; g *= g; b *= b; }
    P.tint(i, r, g, b, 1);
    return i;
  } else if (flag & 1) {
    i = P.add(s > 0.12 ? K.glow : K.spot, x, y, z, vx, vy, vz, life, Math.max(s0, 0.01) * 0.8, Math.max(s1, 0.01) * 0.8);
    a *= 0.35;
  } else {
    i = P.add(grav < 0 ? K.steam : K.dust, x, y, z, vx, vy, vz, life * 1.3, Math.max(0.02, s0), s1 * 1.2);
    a *= 0.7;
  }
  P.tint(i, r * r, g * g, b * b, Math.min(1, a));
  return i;
};
FX.prototype.impact = function (x, y, z, nx, ny, nz) { this.surfaceHit('stone', x, y, z, nx, ny, nz, -nx, -ny, -nz, 45); };
FX.prototype.hitSparks = function (x, y, z, dx, dy, dz, col, big) { this.bodyHit(x, y, z, dx, dy, dz, col, big); };
FX.prototype.explosion = function (x, y, z, radius) { this.blast(radius > 2.6 ? 'rocket' : 'cracker', x, y, z, radius); };
FX.prototype.dust = function (x, y, z, n, col) {
  var i, a, v, j, c = col || this.tone('stone');
  for (i = 0; i < n * this.many; i++) {
    a = Math.random() * M.TAU; v = M.rand(0.6, 2);
    j = this.P.add(K.dust, x, y + 0.05, z, Math.cos(a) * v, M.rand(0.2, 0.8), Math.sin(a) * v, M.rand(0.5, 1), 0.06, 0.26);
    this.P.tint(j, c[0], c[1], c[2], 0.4);
  }
};
/** A ring of paper and dust that runs outwards. */
FX.prototype.pulse = function (x, y, z, radius, col, n) {
  var i, a, v, j, c = this.dull(col);
  n = Math.round((n || 14) * 0.6 * this.many);
  for (i = 0; i < n; i++) {
    a = (i + Math.random() * 0.6) / n * M.TAU; v = radius * M.rand(2.2, 3.4);
    j = this.P.add(K.dust, x, y, z, Math.cos(a) * v, M.rand(0, 0.5), Math.sin(a) * v, M.rand(0.5, 0.8), 0.06, radius * 0.14);
    this.P.tint(j, 0.7, 0.68, 0.64, 0.25);
    if (i & 1) continue;
    j = this.P.add(K.scrap, x, y, z, Math.cos(a) * v, M.rand(0.8, 2.2), Math.sin(a) * v, M.rand(1.2, 2), M.rand(0.012, 0.022));
    this.P.tint(j, c[0], c[1], c[2]);
  }
};
/** Something rises: the steam of tea, or specks of gold for warm colours. */
FX.prototype.motes = function (x, y, z, col, n, spread) {
  var i, j, warm = col && col[0] > col[1] && col[1] > col[2];
  for (i = 0; i < n * this.many; i++) {
    j = this.P.add(warm ? K.gold : K.steam, x + M.rand(-spread, spread), y + M.rand(0, 1.2), z + M.rand(-spread, spread), 0, M.rand(0.2, 0.6), 0, M.rand(1, 1.7), warm ? 0.01 : 0.05, warm ? 0.01 : 0.2);
    if (warm) this.P.tint(j, 0.95, 0.62, 0.2); else this.P.tint(j, 1, 1, 1, 0.22);
  }
};
FX.prototype.confetti = function (x, y, z, n) { this.celebrate(x, y, z, n); };
/** A path through the air: only the disturbed air is seen, for a moment. */
FX.prototype.beam = function (x0, y0, z0, x1, y1, z1, col, width, speed, life) {
  var dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.sqrt(dx * dx + dy * dy + dz * dz), i;
  void col;
  if (!(l > 0.3)) return;
  i = this.P.add(K.trail, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, speed ? Math.min(0.12, l / speed + 0.03) : (life || 0.3), Math.max(0.012, width * 0.7), Math.max(0.02, width));
  this.P.aim(i, dx / l, dy / l, dz / l); this.P.rot[i] = l / 2;
  this.P.tint(i, 1, 0.96, 0.9, 0.3);
};
/** Soft light for this frame only. */
FX.prototype._now = function (layer, x, y, z, size, col, a) {
  var N = this.now, n = this.nowN;
  if (n > 900 || !(x - x + y - y + z - z === 0)) return;
  N[n] = layer; N[n + 1] = x; N[n + 2] = y; N[n + 3] = z; N[n + 4] = size; N[n + 5] = col[0] * col[0]; N[n + 6] = col[1] * col[1]; N[n + 7] = col[2] * col[2]; N[n + 8] = a * 0.4 * (this.calm ? 0.5 : 1);
  this.nowN = n + 9;
};
FX.prototype.sprite = function (x, y, z, size, col, a) { this._now(S.GLOW, x, y, z, size, col, a); };
FX.prototype.spriteVm = function (x, y, z, size, col, a) { this._now(S.VMGLOW, x, y, z, size, col, a); };
FX.prototype.column = function (x, y0, y1, z, width, col, a) { for (var i = 0; i < 5; i++) this._now(S.GLOW, x, y0 + (y1 - y0) * 0.03 * i, z, width * 2, col, a * 0.3); };

FX.TIERS = TIERS; FX.DART = DART;
require('./fx_events')(FX);
require('./fx_ambient')(FX);
require('./fx_run')(FX);
module.exports = FX;
