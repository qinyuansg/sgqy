'use strict';
/**
 * What goes on by itself (methods of FX, see fx.js): incense and steam, spray under falls, drips, snow blown off roofs, sheets of mist and
 * fireflies, as the scene file asks for in scene.emit; and what couriers do to the air and the water around them: breath in the cold,
 * wakes, spray behind a slide, wet soles, the steam of tea, the paper out of which they unfold.
 *
 * scene.emit entries: { kind, p: [x, y, z], r: radius in metres, rate }. With a place: smoke, steam, spray, drip, dust, mist, ember, drift
 * (sand that smokes off a crest), sandfall (the foot of a thin fall of sand). Without one: mist (sheets over the ground), fireflies, dust
 * (veils of sand); snow, petals, motes of dust and grains that run over the ground belong to fx_weather.js.
 */
var M = require('./math');
var Sprites = require('./sprites');
var rand = M.rand, TAU = M.TAU, S = Sprites;

/** Seconds between two bodies at rate 1. */
var EVERY = { smoke: 0.075, steam: 0.18, spray: 0.055, drip: 0.5, dust: 0.9, mist: 1.6, ember: 0.28, drift: 0.2, sandfall: 0.16 };
var MIST_LIFE = 13;
/** Seconds between two veils of sand that the wind drags across a dusty yard. */
var VEIL = 2.4;
/** Per tier: screens of smoke and mist one picture may paint before steam, spray and mist hold back (standing under a fall costs most). */
var FULL = [0.35, 0.9, 1.8];
/** Courts in which one sees the breath. */
var COLD = { court: 1 };
/** From the eyes to where the breath leaves the mask: metres ahead, metres down. */
var MOUTH = { ibis: [0.12, 0.07], hart: [0.19, 0.055] };
var _eye = [0, 0, 0], _head = [0, 0, 0];

module.exports = function (FX) {
  var K = null, X = FX.prototype;

  X.initAmbient = function () { K = this.K; this.places = []; this.men = []; this.bugs = []; this.mist = 0; this.mistT = 0; this.veil = 0; this.veilT = 0; };

  X.clearAmbient = function () { this.places.length = 0; this.men.length = 0; this.bugs.length = 0; this.mist = 0; this.veil = 0; };

  X.setAmbient = function () {
    var L = (this.scene && this.scene.emit) || [], i, e;
    this.clearAmbient();
    for (i = 0; i < L.length; i++) {
      e = L[i];
      if (e.p && EVERY[e.kind]) this.places.push({ kind: e.kind, x: e.p[0], y: e.p[1], z: e.p[2], r: e.r || 0, rate: e.rate || 1, t: Math.random() });
      else if (e.kind === 'mist') { this.mist = e.rate || 1; this.mistT = -MIST_LIFE; }
      else if (e.kind === 'fireflies') this._hatch(e.rate || 1);
      else if (e.kind === 'dust') this.veil = e.rate || 1;
    }
  };

  X.ambient = function (dt) {
    var i, L = this.places, e, E = this.S.eye, F = this.S.fwd, dx, dz, n, w, less = Math.min(1, FULL[this.tier] / (this.stats.fill + 0.01));
    less *= less;
    for (i = 0; i < L.length; i++) {
      e = L[i]; dx = e.x - E[0]; dz = e.z - E[2];
      if (dx * dx + dz * dz > 700 || dx * F[0] + dz * F[2] < -4) continue;                       // nobody sees it
      e.t -= dt * e.rate * (0.4 + 0.6 * this.many) * (e.kind === 'drip' ? 1 : less);
      for (n = 0; e.t < 0 && n < 4; n++) { e.t += EVERY[e.kind] * rand(0.6, 1.4); this['_' + e.kind + 'At'](e); }
      if (e.t < 0) e.t = 0.05;
    }
    if (this.mist) {                                                                              // sheets come and go all around the camera
      w = MIST_LIFE / (FX.TIERS[this.tier].mist * this.mist * Math.max(0.2, less));
      for (n = 0; this.mistT < 0 && n < 14; n++) { this._sheet(this.mistT); this.mistT += w; }
      this.mistT -= dt;
    }
    if (this.veil && (this.veilT -= dt * this.veil * (0.4 + 0.6 * this.many)) < 0) { this.veilT = VEIL * rand(0.6, 1.4); this._veil(); }
    if (this.match && this.match.actors) this._people(dt, this.match.actors);
  };

  /* ---------------------------------------------------------------- places */

  /** Falls and pools beyond the edge of the court lie outside the simulation, which knows no floor there: the place itself is one, or a cloud would end in a line where it dips into the water. */
  X._over = function (i, e) { var P = this.P; if (P.floor[i] < -900) { P.floor[i] = e.y; P.pd[i] = P.py[i] - e.y; } };

  X._smokeAt = function (e) {                                                                     // incense: a thread that begins to waver higher up
    var i = this.P.add(K.wisp, e.x + rand(-0.012, 0.012), e.y, e.z + rand(-0.012, 0.012), 0, rand(0.34, 0.46), 0, rand(2.6, 3.8), 0.022, rand(0.14, 0.22));
    this.P.tint(i, 0.84, 0.88, 0.94, 1);
  };
  X._steamAt = function (e) {
    var a = Math.random() * TAU, r = e.r * Math.sqrt(Math.random()), i = this.P.add(K.steam, e.x + Math.cos(a) * r, e.y + 0.04, e.z + Math.sin(a) * r, 0, rand(0.15, 0.4), 0, rand(2, 3.6), rand(0.12, 0.2), rand(0.34, 0.6));
    this.P.tint(i, 1, 0.98, 0.95, 0.72); this._over(i, e);
  };
  X._sprayAt = function (e) {                                                                     // a trickle throws drops and a haze, a fall as wide as a man a mist
    var a = Math.random() * TAU, r = (e.r || 0.6) * Math.sqrt(Math.random()), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r, i, q = Math.random(), k = M.clamp((e.r || 0.6) / 0.9, 0.3, 1), v = Math.sqrt(k);
    if (q < 0.55) { i = this.P.add(K.spray, x, e.y + 0.04, z, Math.cos(a) * 0.6 * k, rand(0.6, 1.9) * v, Math.sin(a) * 0.6 * k, rand(0.7, 1.4), rand(0.2, 0.3) * v, rand(0.45, 0.8) * v); this.P.tint(i, 0.96, 0.98, 1, 0.46 * k); this._over(i, e); }
    else if (q < 0.9) { i = this.P.add(K.drop, x, e.y + 0.02, z, rand(-0.9, 0.9), rand(1.2, 3), rand(-0.9, 0.9), 1.2, rand(0.004, 0.011)); this.P.tint(i, 1, 1, 1, 0.9); }
    else { i = this.P.add(K.steam, x, e.y + 0.1, z, Math.cos(a) * 0.3 * k, rand(0.2, 0.5) * v, Math.sin(a) * 0.3 * k, rand(2, 3.4), 0.24 * v, rand(0.7, 1.1) * v); this.P.tint(i, 0.96, 0.98, 1, 0.3 * k); this._over(i, e); }
  };
  X._dripAt = function (e) {                                                                      // r = half the width of what it falls from: the rim of the wheel, an eave
    var i = this.P.add(K.drop, e.x + rand(-e.r, e.r), e.y + (e.r ? rand(-0.2, 0.9) : 0), e.z + (e.r ? rand(-0.25, 0.25) : 0), 0, 0, 0, 2.4, rand(0.0032, 0.0055));
    this.P.tint(i, 1, 1, 1, 0.95);
    if (!e.r) e.t += 1.1;
  };
  X._dustAt = function (e) {                                                                      // the wind lifts loose snow (or dust) off an edge
    var cold = COLD[this.court], c = this.tone(cold ? 'snow' : 'sandstone'), i, n, w = Math.sqrt(this.P.gx * this.P.gx + this.P.gz * this.P.gz);
    for (n = 0; n < 2; n++) {
      i = this.P.add(cold ? K.powder : K.dust, e.x + rand(-1.2, 1.2), e.y + 0.05, e.z + rand(-1.2, 1.2), this.P.gx * 0.8, rand(0.1, 0.5), this.P.gz * 0.8, rand(1.6, 3), rand(0.1, 0.18), rand(0.5, 0.9));
      this.P.tint(i, c[0], c[1], c[2], Math.min(0.9, 0.3 + w * 0.24));
    }
  };
  X._driftAt = function (e) {                                                                     // sand smokes off a crest: long thin puffs along the edge, low and fast
    var P = this.P, w = Math.sqrt(P.gx * P.gx + P.gz * P.gz) + 0.01, x = P.gx / w, z = P.gz / w, c = this.tone('sand'), u = rand(-1, 1) * (e.r || 1), i, v = w * rand(1.3, 2);
    i = P.add(K.haze, e.x - z * u, e.y + rand(0, 0.12), e.z + x * u, x * v, rand(0.05, 0.3), z * v, rand(1.4, 2.6), rand(0.16, 0.28), rand(0.6, 1.1));
    P.tint(i, Math.min(1, c[0] * 1.3), Math.min(1, c[1] * 1.35), Math.min(1, c[2] * 1.4), rand(0.10, 0.24) * Math.min(1.4, 0.4 + w * 0.4)); this._over(i, e);
  };
  X._sandfallAt = function (e) {                                                                  // the fall itself is a picture of the scene; here is what it stirs up
    var a = Math.random() * TAU, c = this.tone('sand'), x = Math.cos(a), z = Math.sin(a), r = e.r || 0.3, i, n;
    i = this.P.add(K.haze, e.x + x * r * 0.6, e.y + 0.1, e.z + z * r * 0.6, x * 0.5, rand(0.1, 0.4), z * 0.5, rand(1.8, 3), r * 0.7, r * rand(1.6, 2.6));
    this.P.tint(i, Math.min(1, c[0] * 1.3), Math.min(1, c[1] * 1.35), Math.min(1, c[2] * 1.4), 0.2);
    for (n = 0; n < 3 * this.many; n++) { i = this.P.add(K.crumb, e.x + rand(-r, r) * 0.6, e.y + 0.05, e.z + rand(-r, r) * 0.6, rand(-0.9, 0.9), rand(0.4, 1.5), rand(-0.9, 0.9), rand(0.4, 0.8), rand(0.002, 0.005)); this.P.tint(i, c[0], c[1], c[2], 1); }
  };
  X._emberAt = function (e) {                                                                     // a fire pan breathes out a glowing speck now and then
    this.P.add(K.ember, e.x + rand(-1, 1) * (e.r || 0.1), e.y, e.z + rand(-1, 1) * (e.r || 0.1), rand(-0.2, 0.2), rand(0.7, 1.9), rand(-0.2, 0.2), rand(1, 2.6), rand(0.0022, 0.0045));
  };
  X._mistAt = function (e) {
    var i = this.P.add(K.mist, e.x + rand(-1, 1) * (e.r || 1), e.y + 0.3, e.z + rand(-1, 1) * (e.r || 1), 0, 0, 0, rand(8, 12), rand(1.1, 1.6), rand(1.5, 2.1));
    this.P.tint(i, 0.94, 0.97, 1, 0.42); this._over(i, e);
  };

  /** One sheet of mist, near the ground in front of the camera; age < 0: it has been there for a while. */
  X._sheet = function (age) {
    var E = this.S.eye, F = this.S.fwd, a = Math.atan2(F[0], F[2]) + rand(-1.25, 1.25), d = rand(5, 19), x = E[0] + Math.sin(a) * d, z = E[2] + Math.cos(a) * d, w = this.world, y = 0, i, wet;
    if (w && w.support) { y = w.support(x, z, 0.01, 1.6); if (y < -900) y = -0.3; }
    if (y > 0.7) return;                                                                          // mist lies low
    wet = w && w.waterAt && w.waterAt(x, z);
    i = this.P.add(K.mist, x, y + 0.34, z, 0, 0, 0, MIST_LIFE * rand(0.8, 1.2), rand(1.7, 2.3), rand(2.4, 3.2));
    this.P.tint(i, 0.94, 0.97, 1, (wet ? 0.62 : 0.4) * Math.min(1.4, this.mist));
    if (age < 0) this.P.t[i] = Math.min(-age, this.P.life[i] * 0.9);
  };

  /** The wind drags a veil of sand over the floor, somewhere in front of the camera. */
  X._veil = function () {
    var E = this.S.eye, F = this.S.fwd, a = Math.atan2(F[0], F[2]) + rand(-1, 1), d = rand(7, 17), P = this.P, x = E[0] + Math.sin(a) * d - P.gx * 1.5, z = E[2] + Math.cos(a) * d - P.gz * 1.5, w = this.world, c = this.tone('sand'), y = 0, i, n;
    if (w && w.support) { y = w.support(x, z, 0.3, 1.2); if (!(y > -1) || (w.waterAt && w.waterAt(x, z))) return; }
    for (n = 0; n < 3; n++) {
      i = P.add(K.haze, x + rand(-0.7, 0.7), y + rand(0.2, 0.5), z + rand(-0.7, 0.7), P.gx * 1.2, rand(0.1, 0.3), P.gz * 1.2, rand(2.8, 4.6), rand(0.4, 0.6), rand(1.1, 1.7));
      P.tint(i, Math.min(1, c[0] * 1.35), Math.min(1, c[1] * 1.5), Math.min(1, c[2] * 1.6), rand(0.32, 0.5));
    }
  };

  /* ------------------------------------------------------------- fireflies */

  X._hatch = function (rate) {
    var n = Math.min(26, Math.round(FX.TIERS[this.tier].bugs * rate)), i;
    for (i = 0; i < n; i++) this.bugs.push({ x: rand(-13, 13), z: rand(-15, 15), y: rand(0.5, 2.3), a: Math.random() * TAU, t: rand(0, 5), T: rand(2.6, 5.5), v: rand(0.7, 1.3) });
  };

  /** A flash rises in a tenth of a second and dies within one and a half; in between the insect is a faint point. */
  X._bugsNow = function (S0, dt) {
    var L = this.bugs, i, b, x, y, z, k, u, E = S0.eye, R = S0.right, U = S0.upv, V = S0.v, d, s, p = S0.pics;
    for (i = 0; i < L.length; i++) {
      b = L[i]; b.t += dt; b.a += dt * 0.31 * b.v;
      x = b.x + 1.5 * Math.sin(b.a) + 0.5 * Math.sin(b.a * 3.1); y = b.y + 0.35 * Math.sin(b.a * 1.7 + 1) + 0.1 * Math.sin(b.a * 7); z = b.z + 1.4 * Math.cos(b.a * 0.83) + 0.45 * Math.cos(b.a * 2.7);
      if (b.t > b.T) { b.t = 0; b.T = rand(2.6, 5.5); }
      u = b.t; k = 0.10 + 0.9 * (u < 0.12 ? u / 0.12 : Math.exp(-(u - 0.12) * 1.9));
      d = Math.sqrt((x - E[0]) * (x - E[0]) + (y - E[1]) * (y - E[1]) + (z - E[2]) * (z - E[2]));
      if (d < 0.6 || d > 24) continue;
      V[0] = x; V[1] = y; V[2] = z; V[9] = 9; V[10] = V[11] = 0; V[12] = 1;
      s = 0.012 + d * 0.0017;
      for (u = 0; u < 3; u++) { V[3 + u] = R[u] * s; V[6 + u] = U[u] * s; }
      V[13] = 0.74; V[14] = 0.22; V[15] = k; V[16] = 2.6; V[17] = 0.9;
      S0.add(S.GLOW, p.dot, S.LENS, 0);
      s = 0.10 + d * 0.010;
      for (u = 0; u < 3; u++) { V[3 + u] = R[u] * s; V[6 + u] = U[u] * s; }
      V[13] = 0.66; V[14] = 0.2; V[15] = k * 0.42; V[16] = 0.55; V[17] = 0;
      S0.add(S.GLOW, p.glow, S.LENS, 0);
    }
  };

  /* ---------------------------------------------------------------- people */

  X._man = function (i) {
    var L = this.men;
    while (L.length <= i) L.push({ wet: 0, air: Math.random() * 3, puff: 0, tired: 0, wake: 0, slide: 0, leg: false, echo: false, alive: true, tea: 0 });
    return L[i];
  };

  X._people = function (dt, A) {
    var i, a, m, own = this.match.player, E = this.S.eye, d;
    for (i = 0; i < A.length; i++) {
      a = A[i]; m = this._man(i);
      if (a.alive && !m.alive && a !== own) this.unfold(a.x, a.y, a.z, a.courier, a.palette);
      m.alive = a.alive;
      if (a.echo && !m.echo) this.echo(a.echo.x, a.echo.y, a.echo.z, a.courier, a.palette);
      m.echo = !!a.echo;
      if (!a.alive) continue;
      m.wet = a.wade > 0.04 ? 1 : Math.max(0, m.wet - dt * 0.05);
      d = Math.abs(a.x - E[0]) + Math.abs(a.z - E[2]);
      if (a.healLeft > 0 && a.drinkT < 0.8) { m.tea -= dt; if (m.tea <= 0) { m.tea = 0.8; this.heal(a.x, a.y, a.z); } } else m.tea = 0;
      if (d > 26) continue;
      if (a.wade > 0.05 && a.speed > 0.6) this._wake(a, m, dt);
      if (a.sliding) this._skid(a, m, dt);
      if (COLD[this.court]) this._breath(a, m, dt, a === own);
    }
  };

  /** Someone wades: rings ahead of the shins, foam behind. */
  X._wake = function (a, m, dt) {
    var w = this.world && this.world.waterAt ? this.world.waterAt(a.x, a.z) : null, k = Math.min(1.4, a.speed / 3), i, y;
    if (!w || (m.wake -= dt * (0.6 + k)) > 0) return;
    m.wake = 0.4; y = w.y; m.leg = !m.leg; i = (m.leg ? 0.13 : -0.13) / Math.max(a.speed, 0.5);      // one ring for each leg that comes forward
    this._ring(a.x + a.vx * 0.06 - a.vz * i, y, a.z + a.vz * 0.06 + a.vx * i, 0.16, 0.55 + 0.4 * k, 1.1, 0.45 + 0.25 * k);
    i = this.P.add(K.foam, a.x - a.vx * 0.05 + rand(-0.1, 0.1), y + 0.008, a.z - a.vz * 0.05 + rand(-0.1, 0.1), (w.flow ? w.flow[0] : 0) * 0.6, 0, (w.flow ? w.flow[1] : 0) * 0.6, 1.1, 0.09, 0.26);
    this.P.tint(i, 0.92, 0.95, 0.97, 0.3 * k);
    for (i = 0; i < 6 * k * this.many; i++) this.P.tint(this.P.add(K.drop, a.x, y + 0.03, a.z, a.vx * 0.5 + rand(-0.8, 0.8), rand(0.6, 1.8) * k, a.vz * 0.5 + rand(-0.8, 0.8), 1, rand(0.003, 0.006)), 1, 1, 1, 0.9);
  };

  /** Feet first over the ground: snow ploughs up, dust stays behind, wet slate throws a little water; never sparks. */
  X._skid = function (a, m, dt) {
    var s = this.cover(a.surf, a.x, a.y, a.z), y = a.y + this.deep, c = this.tone(s), k = Math.min(1.5, a.speed / 6), i, j, x, z, wet = m.wet > 0 || (s === 'stone' && COLD[this.court]), fx = a.vx, fz = a.vz, l = Math.max(a.speed, 0.1);
    m.slide -= dt * this.many;
    for (i = 0; m.slide < 0 && i < 4; i++) {
      m.slide += 0.032;
      x = a.x + fx / l * 0.55 + rand(-0.16, 0.16); z = a.z + fz / l * 0.55 + rand(-0.16, 0.16);
      if (s === 'snow') {
        j = this.P.add(K.clump, x, y + 0.03, z, fx * 0.7 + rand(-1.2, 1.2), rand(0.6, 2) * k, fz * 0.7 + rand(-1.2, 1.2), rand(0.5, 1), rand(0.004, 0.015)); this.P.tint(j, c[0], c[1], c[2], 1);
        if (i & 1) continue;
        j = this.P.add(K.powder, x, y + 0.06, z, fx * 0.45 + rand(-0.8, 0.8), rand(0.4, 1.4) * k, fz * 0.45 + rand(-0.8, 0.8), rand(0.7, 1.3), 0.08, rand(0.26, 0.42)); this.P.tint(j, c[0], c[1], c[2], Math.min(1, 0.75 * k));
      } else if (s === 'moss') {
        j = this.P.add(K.crumb, x, y + 0.02, z, fx * 0.6 + rand(-1, 1), rand(0.5, 1.7) * k, fz * 0.6 + rand(-1, 1), rand(0.5, 1), rand(0.002, 0.008)); this.P.tint(j, c[0], c[1], c[2], 1);
      } else if (wet) {
        j = this.P.add(K.drop, x, a.y + 0.02, z, fx * 0.7 + rand(-1.3, 1.3), rand(0.5, 1.9) * k, fz * 0.7 + rand(-1.3, 1.3), 0.8, rand(0.003, 0.007)); this.P.tint(j, 1, 1, 1, 0.9);
        if (i & 1) { j = this.P.add(K.spray, x, a.y + 0.05, z, fx * 0.45 + rand(-0.7, 0.7), rand(0.3, 0.9), fz * 0.45 + rand(-0.7, 0.7), rand(0.45, 0.8), 0.07, rand(0.26, 0.42)); this.P.tint(j, 0.92, 0.95, 0.98, 0.62 * k); }
      } else if (Math.random() < (s === 'wood' || s === 'stone' ? 0.35 : 0.8)) {
        j = this.P.add(K.dust, x, a.y + 0.05, z, fx * 0.35 + rand(-0.5, 0.5), rand(0.1, 0.7), fz * 0.35 + rand(-0.5, 0.5), rand(0.8, 1.6), 0.08, rand(0.24, 0.42)); this.P.tint(j, c[0], c[1], c[2], s === 'wood' || s === 'stone' ? 0.34 : 0.7);
      }
    }
  };

  /** Mouth and direction of the breath: _eye, _head. The body knows how it holds its head; the player's own mouth is below the camera. */
  X._mouth = function (a, own) {
    var v = own ? null : a.view, o = MOUTH[a.courier] || MOUTH.ibis, x = -Math.sin(a.yaw), y = 0, z = -Math.cos(a.yaw), l;
    _eye[0] = a.x; _eye[1] = a.y + (a.eye || 1.62); _eye[2] = a.z;
    if (own) { _eye[0] += x * 0.3; _eye[1] -= 0.19; _eye[2] += z * 0.3; }
    else {
      if (v && v.socket) {
        v.socket('eyes', _eye); v.socket('head', _head);
        l = Math.sqrt((_eye[0] - _head[0]) * (_eye[0] - _head[0]) + (_eye[1] - _head[1]) * (_eye[1] - _head[1]) + (_eye[2] - _head[2]) * (_eye[2] - _head[2]));
        if (l > 0.03 && l < 0.3) { x = (_eye[0] - _head[0]) / l; y = (_eye[1] - _head[1]) / l; z = (_eye[2] - _head[2]) / l; }
        else { _eye[0] += x * 0.08; _eye[2] += z * 0.08; }
      } else { _eye[0] += x * 0.1; _eye[2] += z * 0.1; }
      _eye[0] += x * o[0]; _eye[1] += y * o[0] - o[1]; _eye[2] += z * o[0];
    }
    _head[0] = x; _head[1] = y; _head[2] = z;
  };

  /** Breath: 16 times a minute at rest, 40 after a run; it leaves the mask forwards and a little down and is gone after a second. */
  X._breath = function (a, m, dt, own) {
    var run = a.speed > 5.6 ? 1 : 0, T, v, j, k;
    m.tired += ((run || a.sliding ? 1 : 0) - m.tired) * dt * (run ? 0.35 : 0.12);
    T = 3.7 - 2.3 * m.tired;
    m.air += dt;
    if (m.air > T) m.air = 0;
    if (m.air > 0.32 * T || (m.puff -= dt) > 0) return;                                          // breathing in, or resting
    m.puff = own ? 0.42 : 0.07 / this.many;                                                      // right before the lens every puff costs a fifth of the screen
    k = 0.8 + 0.5 * m.tired; v = rand(0.9, 1.4) * k;
    this._mouth(a, own);
    j = this.P.add(K.breath, _eye[0], _eye[1], _eye[2], a.vx * 0.8 + _head[0] * v, _head[1] * v * 0.5 - rand(0.02, 0.16), a.vz * 0.8 + _head[2] * v, rand(0.9, 1.6), 0.022, rand(0.15, 0.24) * k);
    this.P.tint(j, 0.97, 0.99, 1, own ? 0.26 : 0.42);
    if (own) this.P.own(j);
  };
};
