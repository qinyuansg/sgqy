'use strict';
/**
 * Things that stand on the ground for a while: the lamp of a vigil with its circle of candles, and the hollow of turning sand
 * that swallows whoever steps in. Built when they are needed, from nothing but numbers, and taken away afterwards.
 *
 *   Stands.lamp(r, l, foot)       meshes of the lamp l = {x, y, z, r}; foot(x, y, z) = height of the ground there -> {stand, ring}
 *   Stands.hollow(r)              the hollow, one metre in radius, turning about its middle; made once for a renderer
 *   Stands.drop(r, set)           give the meshes of a set back
 */
var M = require('./math');
var MeshBuilder = require('./geom').MeshBuilder;

var TAU = Math.PI * 2, PLAIN = 0;
var STONE = [0.235, 0.205, 0.175], BRONZE = [0.52, 0.34, 0.155], OIL = [0.035, 0.022, 0.012], WAX = [0.80, 0.72, 0.58], CORD = [0.56, 0.075, 0.035];

/** A body of revolution. P = [radius, height] from below, smooth where `soft`, else with hard edges. */
function lathe(b, x, y, z, P, seg, col, soft, turn) {
  var i, j, k = b.n, n = P.length, N = [], a, c, s, dx, dy, l, first;
  for (i = 0; i < n - 1; i++) { dx = P[i + 1][0] - P[i][0]; dy = P[i + 1][1] - P[i][1]; l = Math.sqrt(dx * dx + dy * dy) || 1; N.push([dy / l, -dx / l]); }
  function at(p, nx, ny) { for (j = 0; j <= seg; j++) { a = (j + (turn || 0)) / seg * TAU; c = Math.cos(a); s = Math.sin(a); b._v(x + c * p[0], y + p[1], z + s * p[0], c * nx, ny, s * nx, col, PLAIN, 1); } }
  function join(a0, a1) { for (j = 0; j < seg; j++) b.idx.push(a0 + j, a1 + j, a0 + j + 1, a0 + j + 1, a1 + j, a1 + j + 1); }
  if (soft) {
    for (i = 0; i < n; i++) { a = N[Math.max(0, i - 1)]; c = N[Math.min(n - 2, i)]; dx = a[0] + c[0]; dy = a[1] + c[1]; l = Math.sqrt(dx * dx + dy * dy) || 1; at(P[i], dx / l, dy / l); }
    for (i = 0; i < n - 1; i++) join(k + i * (seg + 1), k + (i + 1) * (seg + 1));
    return;
  }
  for (i = 0; i < n - 1; i++) { first = b.n; at(P[i], N[i][0], N[i][1]); at(P[i + 1], N[i][0], N[i][1]); join(first, first + seg + 1); }
}

/** A block with four or eight straight sides: rings of [half width, height], hard edges, sides that face out squarely. */
function block(b, x, y, z, P, seg, col, turn) {
  var i, j, a0, a1, am, n, r0, r1, y0, y1, dx, dy, l, k, f = 1 / Math.cos(Math.PI / seg);
  for (i = 0; i < P.length - 1; i++) for (j = 0; j < seg; j++) {
    a0 = (j + turn) / seg * TAU; a1 = (j + 1 + turn) / seg * TAU; am = (a0 + a1) / 2; r0 = P[i][0] * f; r1 = P[i + 1][0] * f; y0 = P[i][1]; y1 = P[i + 1][1];
    dx = P[i + 1][0] - P[i][0]; dy = y1 - y0; l = Math.sqrt(dx * dx + dy * dy) || 1; n = [Math.cos(am) * dy / l, -dx / l, Math.sin(am) * dy / l]; k = b.n;
    b._v(x + Math.cos(a0) * r0, y + y0, z + Math.sin(a0) * r0, n[0], n[1], n[2], col, PLAIN, 1); b._v(x + Math.cos(a1) * r0, y + y0, z + Math.sin(a1) * r0, n[0], n[1], n[2], col, PLAIN, 1);
    b._v(x + Math.cos(a1) * r1, y + y1, z + Math.sin(a1) * r1, n[0], n[1], n[2], col, PLAIN, 1); b._v(x + Math.cos(a0) * r1, y + y1, z + Math.sin(a0) * r1, n[0], n[1], n[2], col, PLAIN, 1);
    b.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
}

exports.CANDLES = [20, 28];

exports.lamp = function (r, l, foot) {
  var b = new MeshBuilder(), c = new MeshBuilder(), set = { r: r }, n = exports.CANDLES[r.tier ? 1 : 0], i, a, x, z, y, h, k, q = 96, rnd = 11, P;
  function some() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
  // the stand: a heavy foot in steps, a shaft that narrows downwards from its head, a wide bowl
  block(b, 0, 0, 0, [[0.36, -0.10], [0.36, 0.10], [0.27, 0.10], [0.27, 0.20], [0.19, 0.20], [0.19, 0.27], [0.10, 0.27], [0.155, 0.80], [0.19, 0.80], [0.19, 0.86], [0, 0.86]], 4, STONE, 0.5);
  set.stand = r.createMesh(b.finish()); set.stand.mat = r.material({ name: 'old', rough: [0, 0.86] }, null);
  b = new MeshBuilder();
  lathe(b, 0, 0, 0, [[0.07, 0.85], [0.085, 0.885], [0.20, 0.915], [0.33, 0.985], [0.405, 1.085], [0.415, 1.10], [0.405, 1.108], [0.39, 1.10], [0.31, 1.02], [0.29, 1.012]], 28, BRONZE, true);
  lathe(b, 0, 0, 0, [[0.291, 1.018], [0, 1.02]], 28, OIL, false);
  // the candles, each on what lies under it
  set.at = [];
  for (i = 0; i < n; i++) {
    a = i / n * TAU; x = Math.cos(a) * l.r; z = Math.sin(a) * l.r; y = foot(l.x + x, l.y, l.z + z) - l.y; if (Math.abs(y) > 0.7) y = 0; h = 0.07 + 0.13 * some();
    lathe(b, x, y, z, [[0.045, 0], [0.085, 0.022], [0.075, 0.022], [0.03, 0.008]], 8, BRONZE, false);
    lathe(c, x, y, z, [[0.031, 0.008], [0.029, h], [0.018, h + 0.008], [0, h + 0.003]], 7, WAX, true, some());
    set.at.push(x, y + h + 0.03, z);
  }
  set.bronze = r.createMesh(b.finish()); set.bronze.mat = r.material({ name: 'old', rough: [0, 0.34], metal: 1 }, null);
  // a cord on the floor from one to the next: who stands inside, holds
  for (i = 0; i <= q; i++) {
    a = i / q * TAU; y = foot(l.x + Math.cos(a) * l.r, l.y, l.z + Math.sin(a) * l.r) - l.y; if (Math.abs(y) > 0.7) y = 0;
    for (k = -1; k <= 1; k++) c._v(Math.cos(a) * (l.r + k * 0.035), y + (k ? 0.012 : 0.034), Math.sin(a) * (l.r + k * 0.035), Math.cos(a) * k * 0.7071, k ? 0.7071 : 1, Math.sin(a) * k * 0.7071, CORD, PLAIN, 1);
    if (i) { P = c.n - 6; c.idx.push(P, P + 3, P + 1, P + 1, P + 3, P + 4, P + 1, P + 4, P + 2, P + 2, P + 4, P + 5); }
  }
  set.wax = r.createMesh(c.finish()); set.wax.mat = r.material({ name: 'old', rough: [0, 0.62] }, null);
  return set;
};

/** How the arms wind: 1 on a crest, -1 between two. They lean, one side steep, as wind-blown sand does. */
function arms(d, a) { var p = a * 7 + Math.log(d + 0.10) * 9; return Math.sin(p + 0.55 * Math.sin(p)); }
/** Height of the hollow at a place, in parts of its radius: a low wall of sand around a throat, with arms that wind inwards. */
function sand(x, z) {
  var d = Math.sqrt(x * x + z * z), a = Math.atan2(z, x), e = Math.sin(a * 3 + 1.3) * 0.06 + Math.sin(a * 8 + 4) * 0.035 + Math.sin(a * 17) * 0.012, out = M.clamp((0.99 + e - d) / 0.34, 0, 1);
  return out * (2 - out) * (0.006 + Math.exp(-(d - 0.56) * (d - 0.56) / 0.05) * 0.046 + 0.0085 * arms(d, a) * Math.min(1, d * 2.4)) - (d > 0.985 + e ? 0.02 : 0);
}

exports.hollow = function (r) {
  var b = new MeshBuilder(), R = [0, 0.05, 0.1, 0.15, 0.2, 0.26, 0.32, 0.39, 0.46, 0.53, 0.6, 0.67, 0.74, 0.81, 0.88, 0.94, 1, 1.07, 1.14], S = 84, i, j, a, x, z, e = 0.012, dx, dz, l, k, d, w, c, set = { r: r };
  for (i = 0; i < R.length; i++) for (j = 0; j <= S; j++) {
    a = j / S * TAU; d = R[i]; x = Math.cos(a) * d; z = Math.sin(a) * d;
    dx = (sand(x + e, z) - sand(x - e, z)) / (2 * e); dz = (sand(x, z + e) - sand(x, z - e)) / (2 * e); l = 1 / Math.sqrt(dx * dx * 4 + dz * dz * 4 + 1);
    w = 0.5 + 0.5 * arms(d, a); k = M.clamp((d - 0.03) / 0.36, 0, 1); k = 0.05 + 0.95 * k * k * (3 - 2 * k);
    c = [0.56 * k * (0.76 + 0.24 * w), 0.43 * k * (0.74 + 0.26 * w), 0.30 * k * (0.72 + 0.28 * w)];
    b._v(x, sand(x, z), z, -dx * 2 * l, l, -dz * 2 * l, c, PLAIN, 1);
    if (i && j) { l = b.n - 1; b.idx.push(l - S - 2, l - S - 1, l - 1, l - 1, l - S - 1, l); }
  }
  set.sand = r.createMesh(b.finish()); set.sand.mat = r.material({ name: 'old', rough: [0, 0.97] }, null);
  return set;
};

/**
 * How something flat and round lies at x y z: as large as the floor around it allows, up to R, and leaning with a slope.
 * pool.ground(x, y, z) = height of what lies under a point. Turn about X by ax, then about Z by az.
 */
exports.lie = function (pool, x, y, z, R) {
  var h = [], i, a, r, k, gx, gz, off, N = 10;
  for (k = 1; ; k *= 0.8) {
    r = R * k; gx = gz = off = 0;
    for (i = 0; i < N; i++) { a = i / N * TAU; h[i] = pool.ground(x + Math.cos(a) * r, y + 0.1 + r * 0.45, z + Math.sin(a) * r) - y; gx += h[i] * Math.cos(a); gz += h[i] * Math.sin(a); }
    gx *= 2 / (N * r); gz *= 2 / (N * r);                                              // the slope that fits the ring best
    if (!(Math.abs(gx) < 0.5 && Math.abs(gz) < 0.5)) gx = gz = 0;
    for (i = 0; i < N; i++) { a = i / N * TAU; off = Math.max(off, Math.abs(h[i] - (gx * Math.cos(a) + gz * Math.sin(a)) * r)); }
    if (off < 0.14) return { r: r, ax: -Math.atan(gz), az: Math.atan(gx) };
    if (k < 0.4) return { r: r, ax: 0, az: 0 };
  }
};

exports.drop = function (r, set) { for (var k in set) if (set[k] && set[k].vbo && set.r === r) { r.deleteMesh(set[k]); set[k] = null; } };
