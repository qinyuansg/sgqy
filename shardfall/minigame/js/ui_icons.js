'use strict';
/**
 * The icon set, drawn by one "hand": brush strokes that swell and taper, plus a few flat folds of paper.
 * Every icon is a function (B) that paints into a 64 x 64 field; ui.js rasterises it at the size it is needed.
 * White on transparent; the UI tints it.
 */
var PI = Math.PI;

/** The brush: wraps a 2D canvas context. */
function Brush(c) { this.c = c; }

/** Filled polygon with straight edges (a fold of paper). */
Brush.prototype.f = function (p) {
  var c = this.c;
  c.beginPath(); c.moveTo(p[0], p[1]);
  for (var i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath(); c.fill();
  return this;
};
Brush.prototype.disc = function (x, y, r) { var c = this.c; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); return this; };
/** What follows is scratched out of the drawing instead of added to it (until ink()). */
Brush.prototype.cut = function () { this.c.globalCompositeOperation = 'destination-out'; return this; };
Brush.prototype.ink = function () { this.c.globalCompositeOperation = 'source-over'; return this; };
Brush.prototype.tone = function (a) { this.c.globalAlpha = a; return this; };

/** Points along a smooth curve through p. */
function smooth(p) {
  var n = p.length / 2, out = [], i, k, STEP = 10;
  if (n < 3) return p;
  for (i = 0; i < n - 1; i++) {
    var a = Math.max(0, i - 1) * 2, b = i * 2, d = (i + 1) * 2, e = Math.min(n - 1, i + 2) * 2;
    for (k = 0; k < STEP; k++) {
      var t = k / STEP, t2 = t * t, t3 = t2 * t;
      for (var q = 0; q < 2; q++) {
        out.push(0.5 * (2 * p[b + q] + (p[d + q] - p[a + q]) * t + (2 * p[a + q] - 5 * p[b + q] + 4 * p[d + q] - p[e + q]) * t2 +
          (3 * p[b + q] - p[a + q] - 3 * p[d + q] + p[e + q]) * t3));
      }
    }
  }
  out.push(p[p.length - 2], p[p.length - 1]);
  return out;
}

/** A stroke through the points p whose width runs w0 -> w1 (middle) -> w2. sharp keeps the corners. */
Brush.prototype.s = function (p, w0, w1, w2, sharp) {
  if (w1 === undefined) w1 = w0;
  if (w2 === undefined) w2 = w0;
  var q = sharp ? p : smooth(p), n = q.length / 2, i, len = 0, at = [0], c = this.c;
  for (i = 1; i < n; i++) { len += Math.sqrt(Math.pow(q[i * 2] - q[i * 2 - 2], 2) + Math.pow(q[i * 2 + 1] - q[i * 2 - 1], 2)); at.push(len); }
  function width(i) { var t = at[i] / (len || 1); return (t < 0.5 ? w0 + (w1 - w0) * t * 2 : w1 + (w2 - w1) * (t * 2 - 1)) / 2; }
  // one short piece after the other: robust for tight curves, and the round joins hide the seams
  for (i = 1; i < n; i++) {
    var x0 = q[i * 2 - 2], y0 = q[i * 2 - 1], x1 = q[i * 2], y1 = q[i * 2 + 1], r0 = width(i - 1), r1 = width(i);
    var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
    this.f([x0 + nx * r0, y0 + ny * r0, x1 + nx * r1, y1 + ny * r1, x1 - nx * r1, y1 - ny * r1, x0 - nx * r0, y0 - ny * r0]);
    c.beginPath(); c.arc(x1, y1, r1, 0, PI * 2); c.fill();
  }
  c.beginPath(); c.arc(q[0], q[1], width(0), 0, PI * 2); c.fill();
  return this;
};

/** Brush ring from angle a0 to a1 (radians, 0 = right, clockwise), width w0 -> w1 -> w2. */
Brush.prototype.ring = function (x, y, r, a0, a1, w0, w1, w2) {
  var p = [], n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 0.16));
  for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  return this.s(p, w0, w1, w2, true);
};

var I = {};

/* ------------------------------------------------------------- navigation */
I.back = function (B) { B.s([41, 10, 21, 32, 42, 55], 5, 8, 3, true); };
I.next = function (B) { B.s([23, 10, 43, 32, 22, 55], 5, 8, 3, true); };
I.close = function (B) { B.s([14, 15, 50, 50], 7, 6, 3); B.s([50, 13, 14, 51], 5, 7, 3); };
I.check = function (B) { B.s([9, 33, 24, 50, 56, 11], 5, 9, 3, true); };
I.play = function (B) { B.f([18, 9, 54, 32, 18, 55, 25, 32]); };
I.pause = function (B) { B.s([22, 11, 22, 53], 7, 8, 7); B.s([42, 11, 42, 53], 7, 8, 7); };
I.exit = function (B) { B.s([34, 9, 13, 9, 13, 55, 34, 55], 4, 7, 4, true); B.s([26, 32, 54, 32], 3, 6, 6); B.s([42, 19, 56, 32, 42, 45], 3, 7, 3, true); };
I.up = function (B) { B.s([32, 56, 32, 14], 3, 7, 8); B.s([14, 30, 32, 9, 50, 30], 3, 9, 3, true); };
I.down = function (B) { B.s([32, 8, 32, 50], 3, 7, 8); B.s([14, 34, 32, 55, 50, 34], 3, 9, 3, true); };
I.tri = function (B) { B.f([32, 52, 11, 17, 32, 25, 53, 17]); };
I.dot = function (B) { B.disc(32, 32, 30); };
I.plus = function (B) { B.s([32, 9, 32, 55], 7, 9, 7); B.s([9, 32, 55, 32], 7, 9, 7); };
I.info = function (B) { B.ring(32, 32, 25, -PI * 0.42, PI * 1.5, 3, 6, 3); B.s([32, 29, 32, 46], 7, 7, 5); B.disc(32, 19, 4.4); };
I.swap = function (B) {
  B.s([10, 25, 30, 13, 52, 21], 3, 6, 6); B.f([42, 25, 57, 24, 49, 9]);
  B.s([54, 39, 34, 51, 12, 43], 3, 6, 6); B.f([22, 39, 7, 40, 15, 55]);
};
I.lock = function (B) { B.ring(32, 26, 13, -PI, 0, 5, 7, 5); B.s([19, 26, 19, 34], 5); B.s([45, 26, 45, 34], 5); B.f([11, 32, 53, 30, 54, 57, 12, 58]); B.cut().disc(32, 42, 4.5); B.s([32, 42, 32, 51], 4, 4, 3); };
I.clock = function (B) { B.ring(32, 32, 25, -PI * 0.35, PI * 1.55, 3, 7, 4); B.s([32, 15, 32, 33, 45, 40], 4, 6, 3, true); };
I.gear = function (B) { // a waterwheel, not a cog: rim, hub, paddles
  B.ring(32, 32, 19, 0, PI * 2, 5, 5, 5); B.ring(32, 32, 6, 0, PI * 2, 4, 4, 4);
  for (var i = 0; i < 8; i++) { var a = i * PI / 4 + 0.2, c = Math.cos(a), s = Math.sin(a); B.s([32 + c * 20, 32 + s * 20, 32 + c * 29, 32 + s * 29], 8, 7, 5); if (i % 2) B.s([32 + c * 8, 32 + s * 8, 32 + c * 18, 32 + s * 18], 3); }
};

/* ---------------------------------------------------------------- objects */
// a fleck of the fallen star: four folded facets
I.shard = function (B) {
  B.f([32, 3, 40, 26, 32, 32]).tone(0.62).f([32, 3, 24, 26, 32, 32]).tone(1);
  B.f([32, 61, 24, 38, 32, 32]).tone(0.62).f([32, 61, 40, 38, 32, 32]).tone(1);
  B.f([5, 32, 26, 24, 32, 32]).tone(0.62).f([5, 32, 26, 40, 32, 32]).tone(1);
  B.f([59, 32, 38, 40, 32, 32]).tone(0.62).f([59, 32, 38, 24, 32, 32]).tone(1);
};
// a maker's seal: stamp stone with a knob
I.core = function (B) { // turned handle, waist, foot, and the print it leaves
  B.f([25, 5, 39, 5, 43, 11, 40, 19, 36, 24, 38, 33, 26, 33, 28, 24, 24, 19, 21, 11]); B.f([12, 34, 52, 34, 52, 47, 12, 47]); B.s([9, 56, 55, 56], 5, 6, 4);
  B.cut(); B.s([25, 14, 39, 14], 2.2); B.s([15, 40.5, 49, 40.5], 2.2);
};
I.seal = function (B) { B.ring(32, 32, 0.1, 0, 1, 1, 1, 1); B.f([8, 9, 55, 8, 56, 55, 9, 56]); B.cut(); B.s([18, 20, 46, 20, 46, 33, 19, 33, 19, 46, 47, 46], 4.4, 4.4, 4.4, true); };
I.letter = function (B) { // folded letter with its wax
  B.f([6, 18, 58, 14, 60, 48, 8, 52]); B.cut(); B.s([8, 19, 33, 37, 58, 16], 2.6, 3, 2.6, true); B.disc(33, 37, 9.5); B.ink(); B.disc(33, 37, 7);
};
I.scroll = function (B) {
  B.f([16, 12, 48, 12, 48, 52, 16, 52]); B.s([10, 12, 54, 12], 8, 9, 8); B.s([10, 53, 54, 53], 8, 9, 8);
  B.cut(); B.s([23, 24, 41, 24], 2.8); B.s([23, 32, 41, 32], 2.8); B.s([23, 40, 34, 40], 2.8);
};
I.list = I.scroll;
I.capsule = function (B) { // lacquer case: lid, body, cord
  B.f([9, 23, 32, 11, 55, 23, 55, 30, 9, 30]); B.f([11, 33, 53, 33, 51, 56, 13, 56]);
  B.cut(); B.s([32, 12, 32, 56], 3); B.disc(32, 33, 7); B.ink(); B.ring(32, 33, 4.6, 0, PI * 2, 3, 3, 3);
};
I.gift = function (B) { B.f([10, 28, 54, 28, 52, 57, 12, 57]); B.f([7, 19, 57, 19, 57, 26, 7, 26]); B.cut(); B.s([32, 19, 32, 57], 4); B.ink(); B.s([32, 19, 18, 6, 12, 14, 32, 19], 3, 5, 3); B.s([32, 19, 46, 6, 52, 14, 32, 19], 3, 5, 3); };
I.trophy = function (B) { // pass token on a cord
  B.s([32, 3, 32, 13], 4); B.ring(32, 17, 5, 0, PI * 2, 3, 3, 3); B.f([19, 22, 45, 22, 51, 30, 45, 58, 19, 58, 13, 30]);
  B.cut(); B.s([32, 30, 32, 50], 3.4); B.s([24, 36, 40, 36], 3.4); B.s([25, 45, 39, 45], 3.4);
};
I.crown = function (B) { // swallow-tailed pennant: the round went to this side
  B.s([15, 4, 15, 61], 5, 5, 6); B.f([18, 8, 58, 11, 47, 23, 58, 36, 18, 39]); B.cut(); B.s([24, 14, 44, 16], 2, 2, 1); B.s([24, 32, 44, 31], 2, 2, 1);
};
I.star = function (B) { // the season: a fold of paper on fire
  B.f([12, 58, 32, 40, 54, 56, 33, 62]); B.s([33, 46, 20, 36, 27, 22, 25, 8], 9, 11, 2); B.s([34, 46, 47, 34, 40, 20, 44, 13], 8, 10, 2); B.s([32, 46, 33, 34, 32, 24], 10, 8, 2);
};
I.flame = function (B) { B.s([31, 58, 17, 46, 24, 28, 28, 6], 12, 20, 2); B.s([33, 58, 47, 47, 42, 32, 46, 20], 12, 16, 2); B.cut(); B.s([32, 58, 30, 48, 34, 38], 9, 7, 2); };
I.bell = function (B) { B.ring(32, 10, 5, 0, PI * 2, 3.4, 3.4, 3.4); B.f([25, 15, 39, 15, 46, 26, 48, 44, 54, 52, 10, 52, 16, 44, 18, 26]); B.cut(); B.s([17, 41, 47, 41], 2.6); B.s([24, 24, 40, 24], 2.4); B.ink(); B.s([32, 52, 32, 60], 6, 7, 8); };
I.stun = I.bell;
I.fan = function (B) {
  var c = B.c; c.beginPath(); c.moveTo(32, 54); c.arc(32, 54, 46, -PI * 0.86, -PI * 0.14); c.closePath(); c.fill();
  B.cut(); B.ring(32, 54, 21, -PI, 0, 2.6, 2.6, 2.6);
  for (var i = 1; i < 6; i++) { var a = -PI * 0.86 + i * PI * 0.12; B.s([32 + Math.cos(a) * 8, 54 + Math.sin(a) * 8, 32 + Math.cos(a) * 48, 54 + Math.sin(a) * 48], 1.8); }
  B.ink(); B.disc(32, 54, 4.4);
};
I.blade = function (B) { B.f([57, 5, 60, 15, 27, 45, 18, 37]); B.s([14, 33, 31, 50], 5, 6, 5); B.s([19, 45, 7, 58], 8, 7, 7); B.cut(); B.s([54, 12, 26, 38], 1.6, 2, 2); };
I.gun = function (B) { // crossbow from above: limbs, string, stock, dart
  B.s([8, 34, 18, 20, 32, 16, 46, 20, 56, 34], 3, 8, 3); B.s([9, 34, 32, 46, 55, 34], 1.8, 1.8, 1.8, true); B.s([32, 12, 32, 60], 5, 7, 8); B.f([32, 0, 38, 13, 26, 13]);
};
I.fire = function (B) { // folded dart
  B.f([56, 8, 30, 34, 26, 28]); B.tone(0.72).f([56, 8, 30, 34, 38, 38]).tone(1); B.s([30, 34, 8, 56], 5, 4, 2); B.f([20, 36, 8, 42, 6, 58, 22, 56, 28, 44]); B.cut(); B.s([24, 40, 7, 57], 2);
};
I.dart = I.fire;
I.orb = function (B) { // bundled firecracker with a lit fuse
  B.f([14, 26, 26, 23, 28, 57, 16, 59]); B.f([28, 23, 39, 23, 39, 57, 30, 57]); B.f([41, 23, 52, 27, 50, 59, 41, 57]);
  B.cut(); B.s([12, 41, 53, 41], 3.4); B.ink(); B.s([32, 23, 30, 13, 40, 8], 4, 4, 3); B.s([44, 2, 40, 8, 50, 9], 2, 4, 2, true); B.s([40, 8, 48, 15], 3, 3, 1);
};
I.gourd = function (B) { B.disc(32, 43, 17); B.disc(32, 21, 10.5); B.s([32, 12, 32, 6, 38, 3], 6, 6, 4); B.cut(); B.s([22, 31, 42, 31], 2.6); B.s([24, 41, 26, 51, 33, 54], 2, 3, 1.6); B.ink(); B.s([42, 31, 52, 35, 54, 45], 3, 3, 2); };
I.echo = function (B) { // a figure of paper and the one it was folded from
  B.disc(24, 13, 7); B.f([24, 21, 38, 52, 25, 45, 11, 54]); B.tone(0.5).disc(43, 13, 7).f([43, 21, 57, 54, 44, 45, 40, 52, 34, 34]).tone(1); B.cut(); B.s([24, 24, 25, 46], 1.8);
};
I.bolt = function (B) { // feather: speed
  B.s([10, 58, 26, 38, 44, 18, 55, 6], 3, 4, 2); B.f([55, 5, 28, 14, 17, 34, 20, 46, 40, 42, 52, 26]); B.cut(); B.s([12, 56, 30, 34, 50, 10], 3, 3, 2); B.s([24, 28, 30, 34], 2); B.s([30, 21, 37, 26], 2);
};
I.wind = function (B) { B.s([6, 24, 28, 24, 44, 22, 46, 12, 37, 10], 3, 7, 3); B.s([4, 36, 34, 37, 56, 34, 58, 46, 48, 50], 3, 7, 3); B.s([14, 49, 26, 49, 34, 52, 32, 59], 3, 5, 2); };
I.water = function (B) { var i; for (i = 0; i < 3; i++) B.s([6, 18 + i * 14, 18, 12 + i * 14, 32, 19 + i * 14, 46, 24 + i * 14, 58, 17 + i * 14], 3, 6, 3); };
I.climb = function (B) { B.f([8, 58, 8, 48, 26, 48, 26, 34, 44, 34, 44, 20, 58, 20, 58, 58]); B.s([10, 32, 26, 13], 3, 6, 6); B.s([13, 12, 28, 11, 29, 26], 3, 7, 3, true); };
I.eye = function (B) { B.s([5, 34, 20, 18, 42, 18, 59, 31], 3, 8, 3); B.s([8, 36, 24, 46, 42, 45, 57, 34], 2, 5, 2); B.disc(32, 32, 8.5); B.cut(); B.disc(29, 29, 2.8); };
I.road = function (B) { // three mountains and the path between them
  B.f([2, 40, 18, 12, 30, 34, 24, 40]); B.tone(0.62).f([18, 12, 34, 40, 26, 40]).tone(1); B.f([28, 40, 44, 5, 62, 40]); B.cut(); B.s([44, 8, 40, 20, 47, 28], 2, 3, 2); B.ink();
  B.s([8, 60, 30, 57, 46, 52, 30, 47, 22, 44], 7, 5, 2);
};

/* --------------------------------------------------------------- in match */
I.jump = function (B) { B.s([20, 58, 26, 40, 32, 12], 3, 7, 7); B.s([14, 27, 33, 7, 50, 28], 3, 8, 3, true); B.s([38, 58, 56, 58], 3, 5, 3); };
I.slide = function (B) { // low, one leg ahead, snow flying behind
  B.disc(21, 17, 7.5); B.s([20, 26, 27, 42, 38, 45], 9, 11, 8); B.s([34, 45, 46, 46, 59, 49], 8, 7, 5); B.s([24, 31, 37, 33], 5, 4, 3); B.s([31, 46, 24, 55, 34, 56], 6, 6, 4, true);
  B.s([3, 58, 18, 59], 2, 4, 2); B.s([4, 42, 13, 44], 1.6, 3.4, 1.6); B.s([2, 50, 15, 52], 1.6, 3.4, 1.6);
};
I.reload = function (B) { B.ring(32, 32, 21, -PI * 0.30, PI * 1.28, 4, 8, 4); B.f([52, 3, 55, 24, 35, 20]); };
I.aim = function (B) { B.ring(32, 32, 19, 0.1, PI * 2 + 0.06, 3, 6, 3); B.s([32, 3, 32, 17], 3, 5, 4); B.s([32, 47, 32, 61], 4, 5, 3); B.s([3, 32, 17, 32], 3, 5, 4); B.s([47, 32, 61, 32], 4, 5, 3); B.disc(32, 32, 3.4); };
// a mask struck between the eyes
I.head = function (B) { B.f([10, 14, 32, 7, 54, 14, 50, 38, 32, 60, 14, 38]); B.cut(); B.f([17, 26, 28, 31, 24, 36, 18, 33]); B.f([47, 26, 36, 31, 40, 36, 46, 33]); B.f([32, 11, 35, 20, 32, 27, 29, 20]); };
I.user = function (B) { B.f([10, 14, 32, 7, 54, 14, 50, 38, 32, 60, 14, 38]); B.cut(); B.f([17, 26, 28, 31, 24, 36, 18, 33]); B.f([47, 26, 36, 31, 40, 36, 46, 33]); B.s([32, 34, 32, 52], 1.6, 2, 1.6); };
// a courier folded away: the square of paper that is left
I.skull = function (B) { B.f([32, 6, 58, 32, 32, 32]); B.tone(0.66).f([32, 6, 6, 32, 32, 32]).tone(0.86).f([32, 58, 58, 32, 32, 32]).tone(0.5).f([32, 58, 6, 32, 32, 32]).tone(1); B.cut(); B.s([32, 7, 32, 57], 1.8); B.s([7, 32, 57, 32], 1.8); };
I.fold = I.skull;

/* ----------------------------------------------------------------- system */
I.wall = function (B) { // a screen, and the dart that stands in it
  B.f([34, 8, 58, 8, 58, 56, 34, 56]); B.cut(); B.s([35, 24, 57, 24], 2.6); B.s([35, 40, 57, 40], 2.6); B.s([46, 9, 46, 23], 2.6); B.s([46, 41, 46, 55], 2.6);
  B.ink(); B.s([4, 32, 32, 32], 4.6); B.f([20, 22, 33, 32, 20, 42]);
};
I.sound = function (B) { B.f([7, 25, 19, 24, 34, 11, 34, 54, 19, 41, 7, 40]); B.ring(34, 32, 11, -PI * 0.32, PI * 0.32, 3, 6, 3); B.ring(34, 32, 21, -PI * 0.32, PI * 0.32, 3, 6, 3); };
I.music = function (B) { // bamboo flute and a note of breath
  B.s([6, 50, 46, 20], 8, 8, 8); B.cut(); B.disc(18, 41, 2.2); B.disc(26, 35, 2.2); B.disc(34, 29, 2.2); B.ink(); B.s([46, 38, 54, 34, 58, 42, 52, 52], 3, 5, 2); B.s([40, 52, 46, 50, 48, 57], 2, 4, 2);
};
I.paint = function (B) { // writing brush with a wet tip
  B.s([58, 5, 34, 32], 5, 7, 8); B.f([39, 36, 30, 27, 17, 38, 9, 57, 28, 50]); B.cut(); B.s([40, 35, 31, 26], 2.4);
};

/* ----------------------------------------------------- what the wind carries */
I.petal = function (B) { var c = B.c; c.beginPath(); c.moveTo(32, 62); c.bezierCurveTo(4, 46, 2, 10, 25, 5); c.lineTo(32, 14); c.lineTo(39, 5); c.bezierCurveTo(62, 10, 60, 46, 32, 62); c.fill(); B.cut().tone(0.35); B.s([32, 60, 32, 28], 2, 3, 1); B.tone(1); };
I.maple = function (B) { B.f([32, 1, 37, 17, 47, 9, 45, 23, 61, 19, 52, 31, 63, 37, 48, 40, 51, 51, 36, 46, 33, 63, 31, 63, 28, 46, 13, 51, 16, 40, 1, 37, 12, 31, 3, 19, 19, 23, 17, 9, 27, 17]); };
I.scrap = function (B) { B.tone(0.7).f([6, 18, 40, 6, 58, 40, 24, 58]).tone(1).f([6, 18, 40, 6, 24, 58]); };

/* Simple stand-ins for the emblems in the ornament atlas, used until that file has been loaded. */
I.ibis = function (B) { B.f([32, 2, 36, 22, 50, 6, 45, 28, 58, 18, 46, 36, 32, 62, 18, 36, 6, 18, 19, 28, 14, 6, 28, 22]); B.cut(); B.f([22, 33, 30, 36, 25, 39]); B.f([42, 33, 34, 36, 39, 39]); };
I.hart = function (B) { B.s([28, 26, 18, 16, 8, 4], 4, 4, 2); B.s([18, 16, 20, 5], 3, 3, 1); B.s([36, 26, 46, 16, 56, 4], 4, 4, 2); B.s([46, 16, 44, 5], 3, 3, 1); B.f([22, 28, 32, 24, 42, 28, 40, 42, 35, 60, 29, 60, 24, 42]); B.cut(); B.f([24, 34, 30, 37, 26, 39]); B.f([40, 34, 34, 37, 38, 39]); };
I.crane = function (B) { B.f([19, 32, 40, 32, 32, 45]); B.f([28, 37, 23, 3, 40, 33]); B.tone(0.7).f([30, 36, 48, 4, 38, 37]).f([31, 38, 57, 20, 36, 43]).tone(1); B.f([22, 34, 8, 24, 1, 30, 10, 28, 27, 41]); };
I.plum = function (B) { for (var i = 0; i < 5; i++) { var a = -PI / 2 + i * PI * 0.4; B.disc(32 + Math.cos(a) * 16, 33 + Math.sin(a) * 16, 12.5); } B.cut(); for (i = 0; i < 5; i++) { a = -PI / 2 + i * PI * 0.4; B.s([32, 33, 32 + Math.cos(a) * 14, 33 + Math.sin(a) * 14], 2); B.disc(32 + Math.cos(a) * 15, 33 + Math.sin(a) * 15, 2.6); } };

module.exports = {
  draw: I,
  /** Paint icon `name` into ctx, which must already be scaled to a 64 x 64 field. */
  paint: function (name, ctx) { var f = I[name]; if (!f) return false; ctx.fillStyle = '#ffffff'; f(new Brush(ctx)); return true; }
};
