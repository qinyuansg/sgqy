'use strict';
/**
 * Stand-ins for the first-person tests: anatomically sized arms and simple arsenal models with the nodes, sockets and clips
 * of the real files, a reader that turns the real files (kind 'models' / 'skin') into the same form, and the poser of the
 * contract. Works in Node and, bundled, in the browser. The real files always win over the stand-ins.
 */
var SFA = require('../../minigame/js/sfa');
var m4 = require('../../minigame/js/math').m4;

/* ---------------------------------------------------------------- shapes */

function Shape() { this.p = []; this.n = []; this.c = []; this.g = []; this.i = []; this.j = []; this.w = []; }

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b, k) { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function unit(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

/** Colours: [r, g, b, metal, roughness] linear. */
var C = {
  red: [0.32, 0.03, 0.018, 0, 0.32], black: [0.016, 0.014, 0.014, 0, 0.28], gold: [0.85, 0.55, 0.22, 1, 0.32], brass: [0.62, 0.42, 0.17, 1, 0.36],
  bronze: [0.34, 0.21, 0.1, 1, 0.45], patina: [0.09, 0.2, 0.17, 0, 0.7], wood: [0.12, 0.055, 0.026, 0, 0.5], bamboo: [0.36, 0.23, 0.09, 0, 0.5], paper: [0.62, 0.55, 0.42, 0, 0.85],
  steel: [0.5, 0.5, 0.5, 1, 0.3], ink: [0.02, 0.03, 0.09, 0, 0.3], glove: [0.018, 0.017, 0.019, 0, 0.78], palm: [0.035, 0.026, 0.02, 0, 0.7], cord: [0.4, 0.03, 0.02, 0, 0.8], violet: [0.09, 0.03, 0.16, 0, 0.75],
  cloth: [0.03, 0.028, 0.034, 0, 0.9], ivory: [0.6, 0.52, 0.4, 0, 0.8]
};

Shape.prototype.vert = function (p, n, c, bw) {
  this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.g.push(c[3], c[4]);
  bw = bw || [0, 1, 0, 0];
  this.j.push(bw[0], bw[2], 0, 0); this.w.push(bw[1], bw[3], 0, 0);
  return this.p.length / 3 - 1;
};

/** Smooth tube through rings {p, rx, ry, c, bw}; ex = direction of rx (kept square to the path). sq > 0 makes the section boxy. */
Shape.prototype.tube = function (rings, ex, seg, sq) {
  seg = seg || 10;
  var base = [], i, k, me = this;
  rings.forEach(function (r, ri) {
    var a = rings[Math.max(0, ri - 1)].p, b = rings[Math.min(rings.length - 1, ri + 1)].p, d = unit(sub(b, a));
    var x = unit(sub(ex, [d[0] * (ex[0] * d[0] + ex[1] * d[1] + ex[2] * d[2]), d[1] * (ex[0] * d[0] + ex[1] * d[1] + ex[2] * d[2]), d[2] * (ex[0] * d[0] + ex[1] * d[1] + ex[2] * d[2])])), y = cross(d, x);
    base.push(me.p.length / 3);
    for (k = 0; k <= seg; k++) {
      var t = k / seg * 2 * Math.PI, cs = Math.cos(t), sn = Math.sin(t), q = 1;
      if (sq) q = Math.pow(Math.pow(Math.abs(cs), 2 + sq) + Math.pow(Math.abs(sn), 2 + sq), -1 / (2 + sq));
      var p = add(add(r.p, x, cs * q * r.rx), y, sn * q * r.ry), n = unit(add([x[0] * cs / r.rx, x[1] * cs / r.rx, x[2] * cs / r.rx], y, sn / r.ry));
      me.vert(p, n, r.c, r.bw);
    }
  });
  for (i = 0; i + 1 < rings.length; i++) for (k = 0; k < seg; k++) {
    var u = base[i] + k, v = base[i + 1] + k;
    this.i.push(u, u + 1, v, u + 1, v + 1, v);
  }
  return this;
};

/** Tube along a straight line with a profile of [t, rx, ry?] and one colour, rounded ends. */
Shape.prototype.rod = function (a, b, prof, c, ex, seg, sq, bw) {
  var d = sub(b, a), rings = [], e = 1e-4;
  function ring(t, x, y, cc) { rings.push({ p: add(a, d, t), rx: Math.max(x, e), ry: Math.max(y, e), c: cc || c, bw: bw }); }
  if (typeof prof === 'number') prof = [[0, prof], [1, prof]];
  prof.forEach(function (q, i) {
    var x = q[1], y = q[2] || q[1], l = len(d), k = Math.min(x, y) * 0.45 / l, cc = q[3];
    if (i === 0) { ring(q[0], e, e, cc); ring(q[0], x * 0.8, y * 0.8, cc); ring(q[0] + k * 0.5, x, y, cc); }
    else if (i === prof.length - 1) { ring(q[0] - k * 0.5, x, y, cc); ring(q[0], x * 0.8, y * 0.8, cc); ring(q[0], e, e, cc); }
    else ring(q[0], x, y, cc);
  });
  if (!ex) ex = Math.abs(unit(d)[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0];
  return this.tube(rings, ex, seg || 12, sq);
};

Shape.prototype.box = function (c, s, col, sq) {
  return this.rod([c[0], c[1], c[2] - s[2] / 2], [c[0], c[1], c[2] + s[2] / 2], [[0, s[0] / 2, s[1] / 2], [1, s[0] / 2, s[1] / 2]], col, [1, 0, 0], 16, sq === undefined ? 8 : sq);
};

/** Thin plate from a 2D outline (x, y) in the plane z = z0, thickness h; f(p) bends it. Convex or star-shaped around its centre. */
Shape.prototype.plate = function (o, h, col, f) {
  var me = this, cx = 0, cy = 0, n = o.length, s, k;
  o.forEach(function (q) { cx += q[0] / n; cy += q[1] / n; });
  f = f || function (p) { return p; };
  for (s = -1; s <= 1; s += 2) {
    var a = f([cx, cy, s * h / 2]), first = null, prev = null;
    var e1 = sub(f([cx + 1e-3, cy, s * h / 2]), a), e2 = sub(f([cx, cy + 1e-3, s * h / 2]), a), nn = unit(cross(e1, e2));
    if (s < 0) nn = [-nn[0], -nn[1], -nn[2]];
    var c0 = me.vert(a, nn, col);
    for (k = 0; k <= n; k++) {
      var v = me.vert(f([o[k % n][0], o[k % n][1], s * h / 2]), nn, col);
      if (prev !== null) { if (s > 0) me.i.push(c0, prev, v); else me.i.push(c0, v, prev); }
      prev = v; first = first || v;
    }
  }
  for (k = 0; k < n; k++) {
    var p = o[k], q = o[(k + 1) % n], A = f([p[0], p[1], -h / 2]), B = f([q[0], q[1], -h / 2]), D = f([p[0], p[1], h / 2]), E = f([q[0], q[1], h / 2]), m = unit(cross(sub(B, A), sub(D, A)));
    var i0 = me.vert(A, m, col), i1 = me.vert(B, m, col), i2 = me.vert(E, m, col), i3 = me.vert(D, m, col);
    me.i.push(i0, i1, i2, i0, i2, i3);
  }
  return this;
};

Shape.prototype.done = function () {
  return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), col: new Float32Array(this.c), mr: new Float32Array(this.g), idx: new Uint16Array(this.i),
    joints: new Float32Array(this.j), weights: new Float32Array(this.w), uv: null };
};

/* ----------------------------------------------------------------- arms */

var NAMES = 'fore hand th1 th2 th3 in1 in2 in3 mi1 mi2 ri1 ri2 pi1 pi2'.split(' ');

/** A man's hand of 19 cm (glove included) and his forearm, in the bind pose the courier artist was given. */
function arms(robe) {
  var names = [], parent = [], pos = [], s = new Shape();
  var P = [-1, 0, 1, 2, 3, 1, 5, 6, 1, 8, 1, 10, 1, 12], D = Math.PI / 180;
  [-1, 1].forEach(function (side) {
    var o = names.length, W = [0.12 * side, -0.18, -0.35];
    function at(x, y, z) { return [W[0] + x * side, W[1] + y, W[2] + z]; }
    // chains: root (back of the hand +x, thumb side +y, forwards -z), lengths, bends towards the palm
    function chain(root, l, spread, bend) {
      var r = [at(root[0], root[1], root[2])], a = 0, p = root;
      l.forEach(function (k, i) {
        a += bend[i] * D;
        p = [p[0] - Math.sin(a) * k, p[1] + Math.sin(spread * D) * k * Math.cos(a), p[2] - Math.cos(a) * Math.cos(spread * D) * k];
        r.push(at(p[0], p[1], p[2]));
      });
      return r;
    }
    var f = [chain([0.002, 0.025, -0.091], [0.044, 0.026, 0.024], 3, [10, 16, 10]), chain([0, 0.004, -0.095], [0.048, 0.03, 0.025], 0, [12, 20, 12]),
      chain([0.002, -0.016, -0.089], [0.044, 0.028, 0.024], -3, [14, 22, 13]), chain([0.005, -0.033, -0.08], [0.034, 0.021, 0.021], -8, [16, 24, 14])];
    var th = [at(-0.012, 0.02, -0.02)];
    [[-0.38, 0.62, -0.68, 0.045], [-0.3, 0.38, -0.87, 0.034], [-0.34, 0.22, -0.91, 0.029]].forEach(function (d) { th.push(add(th[th.length - 1], unit([d[0] * side, d[1], d[2]]), d[3])); });
    var el = [W[0], W[1], W[2] + 0.265];
    var J = [el, W, th[0], th[1], th[2], f[0][0], f[0][1], f[0][2], f[1][0], f[1][1], f[2][0], f[2][1], f[3][0], f[3][1]];
    NAMES.forEach(function (n, i) { names.push(n + (side < 0 ? 'L' : 'R')); parent.push(P[i] < 0 ? -1 : P[i] + o); pos.push(J[i]); });

    /* forearm: sleeve, black lacquer bracer with gold bands, red cord */
    var rings = [], k;
    [[0, 0.056, robe.sleeve], [0.05, 0.057, robe.sleeve], [0.3, 0.054, robe.sleeve], [0.34, 0.058, robe.trim], [0.37, 0.056, robe.trim], [0.372, 0.043, C.gold], [0.4, 0.043, C.gold], [0.41, 0.04, C.black], [0.55, 0.038, C.black], [0.555, 0.04, C.cord], [0.6, 0.0385, C.cord],
      [0.605, 0.037, C.black], [0.72, 0.035, C.black], [0.725, 0.037, C.gold], [0.755, 0.036, C.gold], [0.76, 0.034, C.black], [0.88, 0.0325, C.black], [0.885, 0.034, C.gold], [0.91, 0.033, C.gold], [0.915, 0.03, C.glove], [0.98, 0.029, C.glove]].forEach(function (q) {
      rings.push({ p: add(el, sub(W, el), q[0]), rx: q[1] * 0.92, ry: q[1], c: q[2], bw: [o, q[0] > 0.9 ? 0.75 : 1, o + 1, q[0] > 0.9 ? 0.25 : 0] });
    });
    s.tube(rings, [1, 0, 0], 18);
    /* palm */
    rings = [];
    [[0.0, 0.019, 0.028, 0, 0.5], [-0.012, 0.0185, 0.03, 0.001, 0.8], [-0.03, 0.018, 0.0365, 0.002, 1], [-0.055, 0.0165, 0.041, 0.001, 1], [-0.078, 0.0145, 0.042, -0.002, 1], [-0.094, 0.012, 0.039, -0.002, 1], [-0.1, 0.007, 0.034, -0.001, 1]].forEach(function (q) {
      rings.push({ p: at(0.001, q[3] - 0.002, q[0]), rx: q[1], ry: q[2], c: C.glove, bw: [o + 1, q[4], o, 1 - q[4]] });
    });
    s.tube(rings, [1, 0, 0], 18, 1.2);
    /* fingers: rings along the bones, weights change over 7 mm at every joint */
    function finger(pts, js, r, tint) {
      var L = [0], i, t, R = [];
      for (i = 1; i < pts.length; i++) L.push(L[i - 1] + len(sub(pts[i], pts[i - 1])));
      var tot = L[L.length - 1], n = 17;
      for (k = 0; k <= n; k++) {
        t = tot * k / n - (k ? 0 : 0.012);
        for (i = 1; i < L.length - 1 && t > L[i]; i++) {}
        var u = (t - L[i - 1]) / (L[i] - L[i - 1]), p = add(pts[i - 1], sub(pts[i], pts[i - 1]), u), e = tot - t, rr = r * (1 - 0.2 * k / n) * (e < r * 0.8 ? Math.sqrt(Math.max(0.02, 1 - Math.pow(1 - e / (r * 0.8), 2))) : 1);
        // knuckles a little thicker
        for (var q = 1; q < L.length - 1; q++) rr *= 1 + 0.07 * Math.exp(-Math.pow((t - L[q]) / 0.006, 2));
        var a = Math.min(i - 1, js.length - 1), b = a, w = 1;
        for (q = 0; q < js.length; q++) { var x = (t - L[q]) / 0.007; if (Math.abs(x) < 1) { a = q; b = q - 1; w = 0.5 + 0.5 * x; } }
        R.push({ p: p, rx: rr, ry: rr, c: tint || C.glove, bw: [js[a], w, b < 0 ? o + 1 : js[b], 1 - w] });
      }
      s.tube(R, [0, 1, 0], 10);
    }
    finger(f[0], [o + 5, o + 6, o + 7], 0.0098);
    finger(f[1], [o + 8, o + 9], 0.0101);
    finger(f[2], [o + 10, o + 11], 0.0096);
    finger(f[3], [o + 12, o + 13], 0.0086);
    finger(th, [o + 2, o + 3, o + 4], 0.0118);
    // ball of the thumb
    s.rod(at(-0.006, 0.008, -0.006), add(th[1], [0, 0, 0]), [[0, 0.014], [0.5, 0.0175], [1, 0.012]], C.glove, null, 12, 0, [o + 1, 0.45, o + 2, 0.55]);
  });
  return { skel: { names: names, parent: parent, pos: pos }, meshes: [s.done()], sock: {}, dummy: true };
}

/* --------------------------------------------------------------- arsenal */

function N(name, parent, t, shape) { return { name: name, p: parent, t: t || [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1], shape: shape || null }; }

function model(name, nodes, clips) {
  var meshes = [], sock = {}, idx = {};
  nodes.forEach(function (n, i) {
    idx[n.name] = i;
    if (typeof n.p === 'string') n.p = idx[n.p];
    n.m = n.shape ? [meshes.push(n.shape.done()) - 1] : [];
    delete n.shape;
    if (/^(Grip|Support|Mag$|Sight|Muzzle|Front)/.test(n.name)) sock[n.name] = i;
  });
  var c = {}, k;
  for (k in clips) c[k] = { dur: clips[k][0], tr: clips[k].slice(1).map(function (q) {
    var n = idx[q[0]], v = q[3].slice(), rest = nodes[n].t;
    if (q[1] === 't') for (var i = 0; i < v.length; i++) v[i] += rest[i % 3];
    return { n: n, k: q[1], t: new Float32Array(q[2]), v: new Float32Array(v) };
  }) };
  return { name: name, nodes: nodes, clips: c, sock: sock, meshes: meshes, dummy: true };
}

function q(ax, deg) { var s = Math.sin(deg * Math.PI / 360); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(deg * Math.PI / 360)]; }

/** Pistol handle: top at the origin's height, raked, 34 mm wide. */
function handle(s, col, w, d, h) {
  w = w || 0.017; d = d || 0.023; h = h || 0.105;
  return s.rod([0, 0.035, -0.006], [0, 0.035 - h, 0.026], [[0, w, d], [0.3, w * 0.97, d * 0.94], [0.7, w, d], [0.93, w * 1.08, d * 1.1], [1, w * 1.05, d * 1.08]], col, [1, 0, 0], 16, 0.6);
}
function guard(s, z, col) {
  var r = [], i;
  for (i = 0; i <= 10; i++) { var a = Math.PI * (1.02 + 0.96 * i / 10); r.push({ p: [0, 0.034 + Math.sin(a) * 0.034, z + Math.cos(a) * 0.033], rx: 0.005, ry: 0.0022, c: col }); }
  s.tube(r, [1, 0, 0], 8);
  return s.rod([0, 0.032, z + 0.004], [0, 0.004, z - 0.002], [[0, 0.0035, 0.004], [1, 0.0035, 0.003]], col);
}

function arsenal() {
  var out = {}, s, b, w, h, k, i;
  /* ---- Swallowtail: repeating crossbow with a top magazine and a lever, 0.62 m ---- */
  s = new Shape();
  s.box([0, 0.055, -0.13], [0.036, 0.042, 0.42], C.wood, 3); handle(s, C.black); guard(s, -0.045, C.brass);
  s.rod([0, 0.05, 0.08], [0, 0.03, 0.17], [[0, 0.014, 0.018], [1, 0.013, 0.026]], C.wood, [1, 0, 0]);
  s.box([0, 0.062, -0.34], [0.05, 0.03, 0.03], C.bronze);
  b = new Shape(); b.box([0, 0.052, 0], [0.03, 0.104, 0.15], C.red, 5); b.box([0, 0.106, 0], [0.034, 0.008, 0.156], C.gold, 5); b.box([0, 0.0, 0], [0.033, 0.008, 0.155], C.gold, 5);
  w = new Shape(); w.rod([0, 0, 0], [0, 0.13, 0.03], [[0, 0.006], [1, 0.007]], C.bronze); w.rod([-0.045, 0.13, 0.03], [0.045, 0.13, 0.03], [[0, 0.009], [1, 0.009]], C.wood);
  h = [new Shape(), new Shape()];
  h.forEach(function (x, n) { var e = n ? 1 : -1, r = []; for (k = 0; k <= 8; k++) { var t = k / 8; r.push({ p: [e * 0.24 * t, 0.01 * Math.sin(t * 3), 0.02 * t + 0.055 * t * t], rx: 0.012 - 0.006 * t, ry: 0.006 - 0.002 * t, c: k > 6 ? C.gold : C.red }); } x.tube(r, [0, 1, 0], 10); });
  var str = new Shape(); str.rod([-0.24, 0, 0], [0.24, 0, 0], 0.0016, C.paper, null, 6);
  out.Swallowtail = model('Swallowtail', [N('Body', -1, 0, s), N('LimbL', 'Body', [-0.02, 0.066, -0.34], h[0]), N('LimbR', 'Body', [0.02, 0.066, -0.34], h[1]), N('String', 'Body', [0, 0.078, -0.265], str),
    N('Box', 'Body', [0, 0.084, -0.12], b), N('Lever', 'Body', [0, 0.06, 0.02], w), N('Muzzle', 'Body', [0, 0.084, -0.36]), N('Sight', 'Body', [0, 0.215, -0.06]), N('GripR', 'Body'), N('GripL', 'Body', [0, 0.034, -0.235]), N('Mag', 'Box', [0, 0.05, 0])],
  { Fire: [0.12, ['String', 't', [0, 0.02, 0.09, 0.12], [0, 0, 0.1, 0, 0, 0, 0, 0, 0.1, 0, 0, 0.1]], ['Lever', 'r', [0, 0.03, 0.09, 0.12], [].concat(q([1, 0, 0], 0), q([1, 0, 0], -16), q([1, 0, 0], 8), q([1, 0, 0], 0))]],
    Reload: [1.7, ['Lever', 'r', [0, 0.78, 1.0, 1.12, 1.3], [].concat(q([1, 0, 0], 0), q([1, 0, 0], 0), q([1, 0, 0], -34), q([1, 0, 0], 6), q([1, 0, 0], 0))]] });
  /* ---- Three-Eye: three short barrels, stock with a shoulder plate, 0.68 m ---- */
  s = new Shape();
  s.box([0, 0.052, -0.1], [0.04, 0.044, 0.26], C.black, 3); handle(s, C.black); guard(s, -0.045, C.brass);
  s.rod([0, 0.05, 0.03], [0, 0.0, 0.27], [[0, 0.018, 0.022], [0.7, 0.017, 0.034], [1, 0.018, 0.048]], C.black, [1, 0, 0]); s.box([0, 0.0, 0.275], [0.034, 0.11, 0.012], C.bronze);
  [[0, 0.112], [-0.017, 0.083], [0.017, 0.083]].forEach(function (a) { s.rod([a[0], a[1], 0.02], [a[0], a[1], -0.4], [[0, 0.0155], [0.9, 0.0145], [0.92, 0.017], [1, 0.017]], C.bronze); });
  [-0.05, -0.2, -0.35].forEach(function (z) { s.box([0, 0.092, z], [0.076, 0.076, 0.014], C.steel, 1); });
  s.box([0, 0.133, -0.375], [0.004, 0.012, 0.012], C.gold); s.box([0, 0.133, 0.0], [0.022, 0.01, 0.012], C.brass);
  b = new Shape(); b.rod([0, 0, -0.018], [0, 0, 0.018], [[0, 0.02], [1, 0.024]], C.brass); b.rod([0.02, 0, 0], [0.04, 0.012, 0.01], 0.005, C.steel);
  out.ThreeEye = model('ThreeEye', [N('Stock', -1, 0, s), N('Pan', 'Stock', [0.0, 0.096, 0.05], b), N('Muzzle', 'Stock', [0, 0.092, -0.41]), N('Sight', 'Stock', [0, 0.143, 0.0]), N('GripR', 'Stock'), N('GripL', 'Stock', [0, 0.03, -0.215]), N('Mag', 'Stock', [0, 0.096, 0.05])],
    { Fire: [0.16, ['Pan', 'r', [0, 0.04, 0.16], [].concat(q([0, 0, 1], 0), q([0, 0, 1], 60), q([0, 0, 1], 120))]], Reload: [2, ['Pan', 't', [0, 0.1, 1.2, 1.28], [0, 0, 0, 0.0, 0.035, 0.03, 0, 0.035, 0.03, 0, 0, 0]]] });
  /* ---- Firecrow: bamboo launcher with a winged rocket, 0.9 m ---- */
  s = new Shape();
  s.rod([-0.028, 0.075, 0.3], [-0.028, 0.075, -0.55], [[0, 0.012], [1, 0.011]], C.bamboo); s.rod([0.028, 0.075, 0.3], [0.028, 0.075, -0.55], [[0, 0.012], [1, 0.011]], C.bamboo); s.rod([0, 0.05, 0.3], [0, 0.05, -0.5], [[0, 0.013], [1, 0.012]], C.bamboo);
  handle(s, C.wood); guard(s, -0.045, C.brass); [-0.45, -0.2, 0.05, 0.27].forEach(function (z) { s.box([0, 0.066, z], [0.09, 0.05, 0.02], C.red, 2); });
  s.rod([0, 0.045, -0.24], [0, -0.055, -0.225], [[0, 0.015], [1, 0.017]], C.wood); s.box([0.0, 0.045, 0.24], [0.08, 0.05, 0.1], C.cloth, 1.5);
  s.box([-0.055, 0.15, -0.02], [0.006, 0.05, 0.03], C.brass, 3);
  b = new Shape(); b.rod([0, 0, 0.2], [0, 0, -0.27], [[0, 0.018], [0.15, 0.03], [0.7, 0.032], [0.9, 0.018], [1, 0.004]], C.ink);
  b.plate([[-0.03, 0.12], [-0.16, 0.0], [-0.17, -0.12], [-0.03, -0.06]], 0.003, C.ink, function (p) { return [p[0], 0.03 + Math.abs(p[0]) * 0.35 + p[2], -p[1]]; });
  b.plate([[0.03, -0.06], [0.17, -0.12], [0.16, 0.0], [0.03, 0.12]], 0.003, C.ink, function (p) { return [p[0], 0.03 + Math.abs(p[0]) * 0.35 + p[2], -p[1]]; });
  out.Firecrow = model('Firecrow', [N('Cradle', -1, 0, s), N('Rocket', 'Cradle', [0, 0.115, -0.3], b), N('Muzzle', 'Cradle', [0, 0.115, -0.57]), N('Sight', 'Cradle', [-0.055, 0.175, -0.02]), N('GripR', 'Cradle'), N('GripL', 'Cradle', [0, 0.0, -0.232]), N('Mag', 'Rocket', [0, -0.03, 0.05])],
    { Fire: [0.4], Reload: [2.8] });
  b = new Shape(); b.rod([0, 0, 0.2], [0, 0, -0.27], [[0, 0.018], [0.15, 0.03], [0.7, 0.032], [0.9, 0.018], [1, 0.004]], C.ink); out.FirecrowRocket = model('FirecrowRocket', [N('Body', -1, 0, b)], {});
  /* ---- Sparrow: hand crossbow, 0.32 m ---- */
  s = new Shape(); handle(s, C.wood, 0.0155, 0.021, 0.1); guard(s, -0.04, C.brass); s.box([0, 0.052, -0.075], [0.03, 0.032, 0.27], C.black, 3); s.box([0, 0.071, -0.075], [0.012, 0.008, 0.25], C.brass);
  s.box([0, 0.082, 0.05], [0.018, 0.016, 0.008], C.gold); s.box([0, 0.083, -0.2], [0.004, 0.016, 0.006], C.gold);
  h = [new Shape(), new Shape()]; h.forEach(function (x, n) { var e = n ? 1 : -1, r = []; for (k = 0; k <= 6; k++) { var t = k / 6; r.push({ p: [e * 0.13 * t, 0, 0.045 * t * t], rx: 0.009 - 0.005 * t, ry: 0.004, c: k > 4 ? C.gold : C.red }); } x.tube(r, [0, 1, 0], 8); });
  b = new Shape(); b.box([0, 0.016, 0], [0.016, 0.03, 0.07], C.red, 4);
  out.Sparrow = model('Sparrow', [N('Body', -1, 0, s), N('LimbL', 'Body', [-0.012, 0.066, -0.19], h[0]), N('LimbR', 'Body', [0.012, 0.066, -0.19], h[1]), N('Clip', 'Body', [0, 0.074, -0.03], b), N('Muzzle', 'Body', [0, 0.076, -0.215]), N('Sight', 'Body', [0, 0.112, 0.05]), N('GripR', 'Body'), N('GripL', 'Body', [0, -0.02, 0.0]), N('Mag', 'Clip', [0, 0.02, 0])],
    { Fire: [0.16, ['LimbL', 'r', [0, 0.02, 0.16], [].concat(q([0, 1, 0], -14), q([0, 1, 0], 4), q([0, 1, 0], -14))], ['LimbR', 'r', [0, 0.02, 0.16], [].concat(q([0, 1, 0], 14), q([0, 1, 0], -4), q([0, 1, 0], 14))]], Reload: [1.3] });
  /* ---- Cicada: clockwork needle pistol, 0.28 m ---- */
  s = new Shape(); handle(s, C.wood, 0.0155, 0.021, 0.1); guard(s, -0.04, C.brass); s.rod([0, 0.062, 0.07], [0, 0.062, -0.12], [[0, 0.014], [0.3, 0.03], [0.65, 0.032], [1, 0.014]], C.brass); s.rod([0, 0.066, -0.1], [0, 0.066, -0.21], [[0, 0.0085], [1, 0.0075]], C.bronze);
  s.box([0, 0.096, 0.02], [0.012, 0.01, 0.006], C.gold); s.box([0, 0.08, -0.2], [0.0035, 0.02, 0.005], C.gold);
  b = new Shape(); b.rod([0, 0, 0], [-0.022, 0, 0], 0.004, C.steel); b.box([-0.026, 0, 0], [0.005, 0.034, 0.014], C.brass, 1);
  out.Cicada = model('Cicada', [N('Body', -1, 0, s), N('Key', 'Body', [-0.031, 0.062, -0.01], b), N('Muzzle', 'Body', [0, 0.066, -0.212]), N('Sight', 'Body', [0, 0.103, 0.02]), N('GripR', 'Body'), N('GripL', 'Body', [0, -0.02, 0.0]), N('Mag', 'Body', [-0.056, 0.062, -0.01])],
    { Fire: [0.057], Reload: [1.35, ['Key', 'r', [0, 0.14, 0.32, 0.54, 0.64, 0.82, 1.02], [].concat(q([1, 0, 0], 0), q([1, 0, 0], 0), q([1, 0, 0], 100), q([1, 0, 0], 180), q([1, 0, 0], 180), q([1, 0, 0], 280), q([1, 0, 0], 360))]] });
  /* ---- Gavel: heavy bronze hand cannon, 0.36 m ---- */
  s = new Shape(); s.rod([0, 0.04, -0.002], [0, -0.075, 0.03], [[0, 0.018, 0.024], [0.5, 0.0175, 0.022], [1, 0.02, 0.026]], C.wood, [1, 0, 0], 16, 3); guard(s, -0.045, C.bronze); s.box([0, 0.055, -0.02], [0.038, 0.036, 0.14], C.wood, 3);
  s.rod([0, 0.082, 0.06], [0, 0.082, -0.27], [[0, 0.026], [0.25, 0.026], [0.3, 0.023], [0.86, 0.02], [0.9, 0.026], [1, 0.026]], C.bronze); s.box([0, 0.113, 0.035], [0.02, 0.012, 0.01], C.brass); s.box([0, 0.113, -0.25], [0.005, 0.014, 0.008], C.gold);
  b = new Shape(); b.rod([0, 0, 0], [0, 0.035, 0.018], [[0, 0.007], [1, 0.005]], C.steel);
  out.Gavel = model('Gavel', [N('Body', -1, 0, s), N('Cock', 'Body', [0, 0.1, 0.06], b), N('Muzzle', 'Body', [0, 0.082, -0.275]), N('Sight', 'Body', [0, 0.12, 0.035]), N('GripR', 'Body'), N('GripL', 'Body', [0, -0.02, 0.0]), N('Mag', 'Body', [0, 0.082, -0.275])],
    { Fire: [0.4, ['Cock', 'r', [0, 0.03, 0.4], [].concat(q([1, 0, 0], 40), q([1, 0, 0], -30), q([1, 0, 0], 40))]], Reload: [2.2] });
  /* ---- hand weapons ---- */
  s = new Shape(); s.rod([0, 0, 0.055], [0, 0, -0.06], [[0, 0.0105, 0.014], [0.5, 0.0115, 0.015], [1, 0.01, 0.014]], C.cord, [1, 0, 0]); s.box([0, 0, -0.066], [0.016, 0.036, 0.012], C.bronze, 2);
  s.plate([[-0.012, 0.07], [0.014, 0.07], [0.013, 0.24], [-0.002, 0.31], [-0.012, 0.25]], 0.004, C.steel, function (p) { return [p[2], p[0], -p[1]]; });
  out.Papercut = model('Papercut', [N('Blade', -1, 0, s), N('GripR', 'Blade'), N('Muzzle', 'Blade', [0, 0, -0.31])], { Slash: [0.3], Idle: [2] });
  s = new Shape(); s.rod([0, 0, 0.62], [0, 0, -0.62], [[0, 0.018], [0.5, 0.0165], [1, 0.018]], C.wood); s.rod([0, 0, 0.1], [0, 0, -0.08], 0.0185, C.cord); s.rod([0, 0, 0.5], [0, 0, 0.32], 0.0185, C.cord);
  s.rod([0, 0.13, -0.66], [0, -0.13, -0.66], [[0, 0.06], [0.12, 0.062], [0.14, 0.055], [0.86, 0.055], [0.88, 0.062], [1, 0.06]], C.bronze);
  out.Toll = model('Toll', [N('Shaft', -1, 0, s), N('GripR', 'Shaft'), N('GripL', 'Shaft', [0, 0, 0.41]), N('Muzzle', 'Shaft', [0, -0.14, -0.66])], { Slash: [0.8], Heavy: [1.1] });
  /* ---- things from the belt ---- */
  s = new Shape(); for (i = 0; i < 7; i++) { var a = i * Math.PI / 3, r = i < 6 ? 0.0165 : 0; s.rod([Math.cos(a) * r, -0.05, Math.sin(a) * r], [Math.cos(a) * r, 0.05, Math.sin(a) * r], 0.0082, C.red); }
  s.rod([0, -0.012, 0], [0, 0.012, 0], 0.0262, C.gold); b = new Shape(); b.rod([0, 0, 0], [0.012, 0.034, 0.004], 0.0016, C.paper);
  out.Firecracker = model('Firecracker', [N('Bundle', -1, 0, s), N('Fuse', 'Bundle', [0, 0.05, 0], b), N('GripR', 'Bundle')], {});
  s = new Shape(); s.rod([0, 0.0, 0], [0, -0.075, 0], [[0, 0.014], [0.15, 0.026], [0.75, 0.034], [1, 0.043]], C.bronze); s.rod([0, 0, 0], [0, 0.05, 0], [[0, 0.007], [0.5, 0.01], [1, 0.008]], C.violet); b = new Shape(); b.rod([0, 0, 0], [0, -0.06, 0], [[0, 0.002], [0.8, 0.003], [1, 0.008]], C.steel);
  out.SoulBell = model('SoulBell', [N('Bell', -1, 0, s), N('Clapper', 'Bell', [0, -0.01, 0], b), N('GripR', 'Bell', [0, 0.02, 0])], {});
  s = new Shape(); s.rod([0, -0.1, 0], [0, 0.085, 0], [[0, 0.03], [0.12, 0.05], [0.35, 0.056], [0.55, 0.026], [0.68, 0.034], [0.82, 0.03], [0.93, 0.011], [1, 0.011]], C.bamboo); s.rod([0, 0.0, 0], [0, 0.012, 0], 0.028, C.cord); b = new Shape(); b.rod([0, -0.005, 0], [0, 0.02, 0], [[0, 0.008], [1, 0.012]], C.wood);
  out.TeaGourd = model('TeaGourd', [N('Gourd', -1, 0, s), N('Stopper', 'Gourd', [0, 0.085, 0], b), N('GripR', 'Gourd', [0, -0.03, 0])], {});
  s = new Shape(); s.plate([[-0.012, 0.03], [-0.04, 0.012], [-0.036, 0.0], [-0.014, 0.006], [-0.018, -0.055], [0, -0.035], [0.018, -0.055], [0.014, 0.006], [0.036, 0], [0.04, 0.012], [0.012, 0.03], [0.012, 0.055], [-0.012, 0.055]], 0.0012, C.paper);
  out.PaperEcho = model('PaperEcho', [N('Doll', -1, 0, s), N('GripR', 'Doll', [0, -0.03, 0])], {});
  return out;
}

/* ------------------------------------------------------------ real files */

/** Models or skin of an SFA file in the form used here: Float32 attributes per mesh. */
function read(buffer) {
  var f = new SFA.File(buffer), out;
  while (!f.step(0)) {}
  // a node names its meshes by their number in the common list or carries their descriptions itself
  function mesh(e) { if (typeof e === 'number') e = d.meshes[e]; return floats(SFA.mesh(f, e), d.mats[e.mat]); }
  var d = f.doc, meshes = d.kind === 'skin' ? d.meshes.map(mesh) : null;
  if (d.kind === 'skin') return { kind: 'skin', skel: d.skel, meshes: meshes, sock: d.sock || {}, tex: d.tex, mats: d.mats };
  out = { kind: 'models', models: {}, tex: d.tex, mats: d.mats };
  for (var k in d.models) {
    var m = d.models[k], used = [], clips = {}, c;
    var nodes = m.nodes.map(function (n) { return { name: n.name, p: n.p, t: n.t || [0, 0, 0], r: n.r || [0, 0, 0, 1], s: n.s || [1, 1, 1], m: (n.m || []).map(function (e) { return used.push(mesh(e)) - 1; }) }; });
    for (c in m.clips) clips[c] = { dur: m.clips[c].dur, tr: m.clips[c].tr.map(function (t) { return { n: t.n, k: t.k, t: SFA.stream(f, t.t), v: SFA.stream(f, t.v) }; }) };
    out.models[k] = { name: k, nodes: nodes, clips: clips, sock: m.sock || {}, meshes: used };
  }
  return out;
}

function floats(m, mat) {
  var L = m.layout, n = m.nv, st = L.stride, u16 = new Uint16Array(m.vb), i16 = new Int16Array(m.vb), u8 = new Uint8Array(m.vb), i8 = new Int8Array(m.vb), i, c;
  var o = { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), tan: new Float32Array(n * 4), uv: new Float32Array(n * 2), col: new Float32Array(n * 3), mr: new Float32Array(n * 2), gear: new Float32Array(n * 4), idx: m.ib, mat: mat, joints: new Float32Array(n * 4), weights: new Float32Array(n * 4) };
  for (i = 0; i < n; i++) {
    for (c = 0; c < 3; c++) { o.pos[i * 3 + c] = u16[(i * st + L.pos) / 2 + c] * m.q[3] + m.q[c]; o.nrm[i * 3 + c] = i8[i * st + L.nrm + c] / 127; o.tan[i * 4 + c] = i8[i * st + L.tan + c] / 127; }
    o.tan[i * 4 + 3] = i8[i * st + L.tan + 3] / 127;
    for (c = 0; c < 2; c++) o.uv[i * 2 + c] = i16[(i * st + L.uv) / 2 + c] * m.us + m.uo[c];
    var g = [0, 1, 2, 3].map(function (k) { return u8[i * st + L.col + k] / 255; });
    for (c = 0; c < 4; c++) o.gear[i * 4 + c] = g[c];
    if (mat.gear) { o.col[i * 3] = o.col[i * 3 + 1] = o.col[i * 3 + 2] = g[0]; o.mr[i * 2] = mat.metal * g[1]; }
    else { for (c = 0; c < 3; c++) o.col[i * 3 + c] = g[c] * g[c]; o.mr[i * 2] = mat.metal; }
    o.mr[i * 2 + 1] = 0.5;
    if (m.skin) for (c = 0; c < 4; c++) { o.joints[i * 4 + c] = u8[i * st + L.joints + c]; o.weights[i * 4 + c] = u8[i * st + L.weights + c] / 255; }
  }
  return o;
}

/* --------------------------------------------------------------- posing */

var _l = m4.create();

/** Contract: model-space node matrices of a clip at time t (rest pose without a clip). keep = on top of the pose computed last. */
function pose(model, clip, t, out, keep) {
  var N = model.nodes, c = clip ? (typeof clip === 'string' ? model.clips[clip] : clip) : null, i, k;
  if (!model._trs) model._trs = N.map(function () { return new Float32Array(10); });
  for (i = keep ? N.length : 0; i < N.length; i++) { var q = model._trs[i], n = N[i]; for (k = 0; k < 3; k++) { q[k] = n.t[k]; q[7 + k] = n.s[k]; } for (k = 0; k < 4; k++) q[3 + k] = n.r[k]; }
  if (c) for (i = 0; i < c.tr.length; i++) key(c.tr[i], t, model._trs[c.tr[i].n]);
  for (i = 0; i < N.length; i++) {
    var a = model._trs[i], x = a[3], y = a[4], z = a[5], w = a[6], m = _l;
    m[0] = (1 - 2 * (y * y + z * z)) * a[7]; m[1] = 2 * (x * y + w * z) * a[7]; m[2] = 2 * (x * z - w * y) * a[7]; m[3] = 0;
    m[4] = 2 * (x * y - w * z) * a[8]; m[5] = (1 - 2 * (x * x + z * z)) * a[8]; m[6] = 2 * (y * z + w * x) * a[8]; m[7] = 0;
    m[8] = 2 * (x * z + w * y) * a[9]; m[9] = 2 * (y * z - w * x) * a[9]; m[10] = (1 - 2 * (x * x + y * y)) * a[9]; m[11] = 0;
    m[12] = a[0]; m[13] = a[1]; m[14] = a[2]; m[15] = 1;
    var o = model._out || (model._out = []), v = o[i] && o[i].buffer === out.buffer ? o[i] : (o[i] = out.subarray(i * 16, i * 16 + 16));
    if (N[i].p < 0) v.set(m); else m4.multiply(v, o[N[i].p], m);
  }
  return out;
}

function key(tr, t, o) {
  var T = tr.t, V = tr.v, d = tr.k === 'r' ? 4 : 3, off = tr.k === 't' ? 0 : (tr.k === 'r' ? 3 : 7), n = T.length, i = 0, k;
  while (i < n - 1 && T[i + 1] < t) i++;
  var j = Math.min(n - 1, i + 1), u = j > i ? Math.max(0, Math.min(1, (t - T[i]) / (T[j] - T[i]))) : 0, s = 1, l = 0;
  if (d === 4) { for (k = 0; k < 4; k++) l += V[i * 4 + k] * V[j * 4 + k]; if (l < 0) s = -1; l = 0; }
  for (k = 0; k < d; k++) { o[off + k] = V[i * d + k] * (1 - u) + V[j * d + k] * u * s; l += o[off + k] * o[off + k]; }
  if (d === 4) { l = 1 / Math.sqrt(l); for (k = 0; k < 4; k++) o[off + k] *= l; }
}

module.exports = { arms: arms, arsenal: arsenal, read: read, pose: pose, Shape: Shape, C: C, NAMES: NAMES,
  ROBES: { ibis: { sleeve: C.cloth, trim: C.ivory }, hart: { sleeve: C.ink, trim: C.violet } } };
