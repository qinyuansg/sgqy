'use strict';
/**
 * What the folds of the Crossing look like: fire on the ground and on people, sand that holds and hides, the stroke of a bell as
 * a ring that runs over the floor, the lamp of a vigil in its circle of candles, the glint before a blow. Mixed into FX. Every
 * function may be called each frame with the time that has passed; what it leaves behind belongs to the pool.
 */
var M = require('./math');
var S = require('./sprites');
var Stands = require('./stands');

var SAND = [0.50, 0.31, 0.14], PALE = [0.62, 0.45, 0.26], GOLD = [1, 0.72, 0.34], FIRE = [1, 0.46, 0.14], RED = [1, 0.30, 0.16], BONE = [1, 0.9, 0.72];
var TAU = Math.PI * 2, rand = M.rand, m4 = M.m4;

module.exports = function (FX) {
  var update = FX.prototype.update, clear = FX.prototype.clear, solids = FX.prototype.drawSolids;

  /** How many of something that comes `rate` times a second fall into this moment. */
  function often(rate, dt) { var n = rate * dt, k = Math.floor(n); return k + (Math.random() < n - k ? 1 : 0); }

  FX.prototype._sandy = function (x, y, z, vx, vy, vz, life, s0, s1, a, col) {
    var c = col || SAND, i = this.P.add(this.K.haze, x, y, z, vx, vy, vz, life, s0, s1);
    this.P.tint(i, c[0], c[1], c[2], a);
  };

  /** Fire that burns, not powder that goes off: deeper in colour and far less bright than the flash of a gun. */
  FX.prototype._fire = function (x, y, z, vx, vy, vz, life, s0, s1, heat) {
    this.P.tint(this.flame(x, y, z, vx, vy, vz, life, s0, s1, heat), 1, 0.50, 0.20, this.calm ? 0.5 : 0.85);
  };

  /** Rings that are still running. */
  FX.prototype.update = function (dt) {
    var W, i, j, w, k, n, r, a, e;
    update.call(this, dt);
    W = this.pits;
    for (i = W ? W.length - 1 : -1; i >= 0; i--) if (this.time - W[i].seen > 0.25 || W[i].t <= 0) { W[i] = W[W.length - 1]; W.pop(); }
    W = this.waves;
    if (!W || !W.length) return;
    for (i = W.length - 1; i >= 0; i--) {
      w = W[i]; w.t += dt; k = w.t / w.len;
      if (k >= 1) { W[i] = W[W.length - 1]; W.pop(); continue; }
      e = 1 - (1 - k) * (1 - k) * (1 - k); r = w.R * e; n = Math.min(this.tier ? 96 : 44, Math.ceil(r * (this.tier ? 20 : 11)) + 8); a = (1 - k) * (1 - k) * 1.1;
      for (j = 0; j < n; j++) this._now(S.GLOW, w.x + Math.cos(w.a + j / n * TAU) * r, w.y + 0.16, w.z + Math.sin(w.a + j / n * TAU) * r, 0.07 + 4.6 * r / n, w.col, a);
    }
  };

  FX.prototype.clear = function () {
    if (this.waves) this.waves.length = 0;
    this.douse();
    if (this.pits) this.pits.length = 0;
    clear.apply(this, arguments);
  };

  /** The lamp and the hollows of sand, as long as somebody keeps them up. */
  FX.prototype.drawSolids = function (r) {
    var T = this._t || (this._t = m4.create()), s = this.stand, i, q, h, k;
    solids.call(this, r);
    if (s && s.r === r) {
      m4.fromTranslation(T, s.x, s.y, s.z);
      r.draw(s.stand, T, 1, null, 0.1); r.draw(s.bronze, T, 1, null, 0.6); r.draw(s.wax, T, 0, null, 0.2);
    }
    if (!this.pits || !this.pits.length) return;
    h = this.pit; if (!h || h.r !== r) h = this.pit = Stands.hollow(r);
    for (i = 0; i < this.pits.length; i++) {
      q = this.pits[i]; k = Math.min(1, (q.len - q.t) * 3.2 + 0.02) * Math.min(1, q.t * 2.2); k = k * (2 - k);
      m4.fromTranslation(T, q.x, q.y + 0.03 - 0.10 * (1 - k), q.z); m4.rotateX(T, T, q.lie.ax); m4.rotateZ(T, T, q.lie.az);
      m4.rotateY(T, T, q.t * -2.8 + q.x); m4.scale(T, T, q.lie.r * (0.5 + 0.5 * k), q.lie.r * k + 0.02, q.lie.r * (0.5 + 0.5 * k));
      r.draw(h.sand, T, 0, null, 0);
    }
  };

  /** Behind the title of a run: what would cost a moment in the middle of a fight. */
  FX.prototype.ready = function (r) { if (r && r.createMesh && r.material && (!this.pit || this.pit.r !== r)) this.pit = Stands.hollow(r); };

  /** The vigil is over and the court is wanted for something else. */
  FX.prototype.douse = function () { if (this.stand) { Stands.drop(this.r, this.stand); this.stand = null; } };

  FX.prototype.wave = function (x, y, z, R, len, col) {
    var W = this.waves || (this.waves = []);
    if (W.length > 5) W.shift();
    W.push({ x: x, y: y, z: z, R: R, len: len, t: 0, a: Math.random() * TAU, col: col || GOLD });
  };

  /** The stroke of a bell: two rings, dust that jumps from the floor, a warm light. */
  FX.prototype.toll = function (x, y, z, R) {
    var i, n = Math.round((8 + R * 1.6) * this.many), a, v, j;
    this.wave(x, y, z, R, 0.55, GOLD); this.wave(x, y, z, R * 0.72, 0.75, BONE);
    for (i = 0; i < n; i++) {
      a = (i + Math.random()) / n * TAU; v = R * rand(1.6, 2.6);
      j = this.P.add(this.K.dust, x + Math.cos(a) * 0.3, y + 0.06, z + Math.sin(a) * 0.3, Math.cos(a) * v, rand(0.1, 0.7), Math.sin(a) * v, rand(0.5, 0.9), 0.06, 0.3 + R * 0.05);
      this.P.tint(j, PALE[0], PALE[1], PALE[2], 0.3);
      if (i % 3) continue;
      j = this.P.add(this.K.gold, x + Math.cos(a) * R * 0.3, y + rand(0.3, 1.4), z + Math.sin(a) * R * 0.3, Math.cos(a) * v * 0.5, rand(0.4, 1.4), Math.sin(a) * v * 0.5, rand(0.7, 1.3), rand(0.006, 0.012));
      this.P.tint(j, 0.95, 0.66, 0.26);
    }
    this.light(x, y + 0.9, z, 3 + R * 0.6, GOLD, 1.5, 0.4);
  };

  /** Fire bursts from somebody. */
  FX.prototype.flare = function (x, y, z, R) {
    var i, n = Math.round(9 * this.many) + 3, a, e, v, j;
    for (i = 0; i < n; i++) {
      a = Math.random() * TAU; e = rand(-0.3, 1); v = R * rand(1.2, 2.8);
      this._fire(x, y, z, Math.cos(a) * v, e * v, Math.sin(a) * v, rand(0.16, 0.34), 0.14, 0.26 + R * 0.07, rand(0.42, 0.7));
    }
    for (i = 0; i < n * 2; i++) {
      a = Math.random() * TAU; v = rand(1.5, 5);
      this.P.add(this.K.ember, x, y, z, Math.cos(a) * v, rand(0.5, 4.5), Math.sin(a) * v, rand(0.6, 1.5), 0.003, 0.0065);
    }
    for (i = 0; i < 3; i++) { j = this.P.add(this.K.smoke, x, y + 0.2, z, rand(-1, 1), rand(0.6, 1.6), rand(-1, 1), rand(0.8, 1.3), 0.16, 0.55); this.P.tint(j, 0.10, 0.085, 0.07, 0.34); }
    this.wave(x, y - 0.8 > this._foot(x, y, z) ? y : this._foot(x, y, z), z, R, 0.32, FIRE);
    this.light(x, y + 0.3, z, R * 2.4, FIRE, 3.2, 0.32);
  };
  FX.prototype._foot = function (x, y, z) { var g = this.P.ground(x, y, z); return g > y - 3 ? g : y; };

  /** Ground that burns or swallows. */
  FX.prototype.ground = function (q, dt) {
    var n, a, r, x, z, k = Math.min(1, q.t * 2) * Math.min(1, (q.len - q.t) * 5 + 0.25), v;
    if (q.kind === 'fire') {
      for (n = often(20 * q.r * this.many * k, dt); n > 0; n--) {
        a = Math.random() * TAU; r = q.r * Math.sqrt(Math.random()); x = q.x + Math.cos(a) * r; z = q.z + Math.sin(a) * r;
        this._fire(x, q.y + 0.2, z, rand(-0.2, 0.2), rand(0.6, 1.7), rand(-0.2, 0.2), rand(0.26, 0.5), 0.13, rand(0.24, 0.42), rand(0.36, 0.58));
      }
      for (n = often(6 * k, dt); n > 0; n--) this.P.add(this.K.ember, q.x + rand(-1, 1) * q.r, q.y + 0.1, q.z + rand(-1, 1) * q.r, rand(-0.3, 0.3), rand(0.8, 2), rand(-0.3, 0.3), rand(0.6, 1.4), 0.002, 0.0045);
      if (often(3.2, dt)) this.light(q.x, q.y + 0.4, q.z, q.r * 2.8, FIRE, 0.9 * k, 0.5);
      return;
    }
    // sand that turns inwards and is gone in the middle
    q.seen = this.time;
    if (!this.pits) this.pits = [];
    if (this.pits.indexOf(q) < 0) { if (!q.lie) q.lie = Stands.lie(this.P, q.x, q.y, q.z, q.r); this.pits.push(q); }
    for (n = often(20 * this.many * k, dt); n > 0; n--) {
      a = Math.random() * TAU; r = q.r * rand(0.45, 1.05); v = rand(1.6, 2.6);
      this._sandy(q.x + Math.cos(a) * r, q.y + 0.32, q.z + Math.sin(a) * r, -Math.cos(a) * v * 1.3 - Math.sin(a) * v * 1.6, rand(0, 0.25), -Math.sin(a) * v * 1.3 + Math.cos(a) * v * 1.6, rand(0.5, 0.9), 0.18, 0.5, 0.55);
    }
    for (n = often(16 * this.many * k, dt); n > 0; n--) {
      a = Math.random() * TAU; r = q.r * rand(0.5, 1);
      this.P.tint(this.P.add(this.K.crumb, q.x + Math.cos(a) * r, q.y + 0.08, q.z + Math.sin(a) * r, -Math.cos(a) * 2.4 - Math.sin(a) * 2, rand(0.4, 1.3), -Math.sin(a) * 2.4 + Math.cos(a) * 2, rand(0.4, 0.7), 0.008, 0.014), SAND[0], SAND[1], SAND[2], 1);
    }
  };

  /** Sand holds somebody by the feet: the more, the slower. */
  FX.prototype.silt = function (a, dt) {
    for (var n = often((4 + 16 * a.silt) * this.many, dt), t; n > 0; n--) {
      t = Math.random() * TAU;
      this._sandy(a.x + Math.cos(t) * 0.35, a.y + 0.08, a.z + Math.sin(t) * 0.35, -Math.sin(t) * 1.2 + a.vx * 0.4, rand(0.1, 0.6), Math.cos(t) * 1.2 + a.vz * 0.4, rand(0.4, 0.8), 0.10, 0.32, 0.36);
    }
  };

  /** Somebody burns. The player sees his own fire only at the lower edge of the picture. */
  FX.prototype.alight = function (o, dt) {
    var n, a, h, me = o.isPlayer;
    for (n = often((me ? 7 : 24) * this.many, dt); n > 0; n--) {
      a = Math.random() * TAU; h = me ? rand(0.1, 0.7) : rand(0.2, 1.5);
      this._fire(o.x + Math.cos(a) * 0.24, o.y + h, o.z + Math.sin(a) * 0.24, o.vx * 0.7, rand(0.8, 1.9), o.vz * 0.7, rand(0.2, 0.36), 0.07, rand(0.14, 0.24), rand(0.34, 0.52));
    }
    if (often(9, dt)) this.P.add(this.K.ember, o.x + rand(-0.2, 0.2), o.y + rand(0.6, 1.6), o.z + rand(-0.2, 0.2), o.vx * 0.5 + rand(-0.5, 0.5), rand(0.8, 2.2), o.vz * 0.5 + rand(-0.5, 0.5), rand(0.7, 1.5), 0.002, 0.005);
    if (often(4, dt)) this.light(o.x, o.y + 1, o.z, 3.4, FIRE, 0.8, 0.45);
  };

  /** A slide throws up a wall of sand that hangs in the air for t seconds. */
  FX.prototype.veil = function (x, y, z, t) {
    var i, n = Math.round(13 * this.many) + 4, a, r;
    for (i = 0; i < n; i++) { a = Math.random() * TAU; r = rand(0.2, 1.3); this._sandy(x + Math.cos(a) * r, y + rand(0.2, 1.5), z + Math.sin(a) * r, Math.cos(a) * 1.4, rand(0.2, 1), Math.sin(a) * 1.4, t * rand(0.8, 1.25), 0.3, rand(0.8, 1.3), 0.5, i % 3 ? SAND : PALE); }
    for (i = 0; i < n; i++) { a = Math.random() * TAU; this.P.tint(this.P.add(this.K.crumb, x, y + 0.1, z, Math.cos(a) * rand(1, 3), rand(1, 3.4), Math.sin(a) * rand(1, 3), rand(0.6, 1), 0.008, 0.016), SAND[0], SAND[1], SAND[2], 1); }
  };

  /** A layer of sand has closed around somebody. */
  FX.prototype.crust = function (a) {
    var i, n = Math.round(12 * this.many) + 4, t;
    for (i = 0; i < n; i++) { t = i / n * TAU; this._sandy(a.x + Math.cos(t) * 0.9, a.y + rand(0.1, 1.5), a.z + Math.sin(t) * 0.9, -Math.cos(t) * 3 - Math.sin(t) * 1.6, 0.3, -Math.sin(t) * 3 + Math.cos(t) * 1.6, rand(0.35, 0.6), 0.10, 0.24, 0.45, PALE); }
    this.wave(a.x, a.y, a.z, 1.1, 0.3, GOLD);
  };

  /** The storm that goes with a runner; k = how much of it is there. */
  FX.prototype.simoom = function (a, k, dt) {
    if (!(k > 0.05)) return;
    for (var n = often(26 * k * this.many, dt), t, r; n > 0; n--) {
      t = Math.random() * TAU; r = rand(1.2, 3.6);
      this._sandy(a.x + Math.cos(t) * r, a.y + rand(0.1, 1.3), a.z + Math.sin(t) * r, -Math.sin(t) * 5 + a.vx * 0.7, rand(0, 0.5), Math.cos(t) * 5 + a.vz * 0.7, rand(0.4, 0.8), 0.2, 0.6, 0.30 * k);
    }
  };

  /** The lamp of a vigil: candles stand around the place one has to hold, and more of them burn the longer one has held it. */
  FX.prototype.lamp = function (l, dt) {
    var n, i, j, a, k = l.t / l.need, lit, f, on = l.on ? 1 : 0, s = this.stand, x, y, z, self = this;
    if (this.r && this.r.createMesh && (!s || s.l !== l || s.r !== this.r)) {
      if (s) Stands.drop(this.r, s);
      s = this.stand = Stands.lamp(this.r, l, function (gx, gy, gz) { return self._foot(gx, gy + 0.6, gz); }); s.l = l; s.x = l.x; s.y = l.y; s.z = l.z;
    }
    n = s ? s.at.length / 3 : Stands.CANDLES[this.tier ? 1 : 0];
    l.glow = M.damp(l.glow || 0, on, 5, dt);
    for (i = 0; i < n; i++) {
      a = i / n * TAU; lit = i < k * n; f = 0.8 + 0.2 * Math.sin(this.time * 11 + i * 2.4);
      x = l.x + (s ? s.at[i * 3] : Math.cos(a) * l.r); y = l.y + (s ? s.at[i * 3 + 1] : 0.1); z = l.z + (s ? s.at[i * 3 + 2] : Math.sin(a) * l.r);
      if (lit) { this._now(S.GLOW, x, y + 0.012, z, 0.15 * f, GOLD, 1.3 * f); this._now(S.GLOW, x, y, z, 0.032, BONE, 2.4); this._now(S.GLOW, x, y + 0.028, z, 0.02, FIRE, 2); }
      else this._now(S.GLOW, x, y, z, 0.022, RED, 0.8);
    }
    // the lamp itself
    for (i = often(34 * (0.45 + 0.55 * l.glow) * this.many, dt); i > 0; i--) this._fire(l.x + rand(-0.13, 0.13), l.y + 1.06, l.z + rand(-0.13, 0.13), 0, rand(0.6, 1.5), 0, rand(0.28, 0.5), 0.10, 0.20 + 0.12 * l.glow, rand(0.40, 0.56));
    this._now(S.GLOW, l.x, l.y + 1.28, l.z, 1.0 + 0.7 * l.glow, GOLD, 0.22 + 0.3 * l.glow);
    if (often(5, dt)) this.light(l.x, l.y + 1.5, l.z, l.r * 1.9, GOLD, 0.9 + 0.9 * l.glow, 0.42);
    if (l.glow > 0.5 && often(5, dt)) this.P.add(this.K.ember, l.x, l.y + 1.2, l.z, rand(-0.4, 0.4), rand(1, 2.4), rand(-0.4, 0.4), rand(0.9, 1.8), 0.002, 0.0045);
    // the last candle lights: all of them answer
    j = Math.floor(k * n); if (l.lit !== undefined && j > l.lit && s && j <= n) { i = (j - 1) * 3; this.light(l.x + s.at[i], l.y + s.at[i + 1] + 0.1, l.z + s.at[i + 2], 1.6, GOLD, 1, 0.35); } l.lit = j;
  };

  /** Light on a blade or an arrowhead: this one is about to strike. */
  FX.prototype.glint = function (a) {
    var s = -Math.sin(a.yaw), c = -Math.cos(a.yaw), x = a.x + s * 0.35 - c * 0.28, y = a.y + 1.45, z = a.z + c * 0.35 + s * 0.28;
    this.wave(x, y - 0.07, z, 0.28, 0.22, BONE);
    this.spawn(x, y, z, 0, 0, 0, 0.22, 0.34, 0.05, 1, 0.86, 0.62, 0.9, 0, 0);
    this.spawn(x, y, z, 0, 0, 0, 0.3, 0.10, 0.02, 1, 0.97, 0.9, 1, 0, 0);
  };
};
