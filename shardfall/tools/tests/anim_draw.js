'use strict';
/**
 * Small software renderer for looking at animation without a browser: skinned meshes, a capsule dummy,
 * boxes, cloth strips, planar shadows, labels, and a PNG writer. Used by the anim_* tools and tests only.
 */
var fs = require('fs');
var zlib = require('zlib');

/* ------------------------------------------------------------------ PNG */

var CRC = (function () {
  var t = new Uint32Array(256);
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

function chunk(type, data) {
  var b = Buffer.alloc(12 + data.length), c = 0xFFFFFFFF, i;
  b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8);
  for (i = 4; i < 8 + data.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  b.writeUInt32BE((c ^ 0xFFFFFFFF) >>> 0, 8 + data.length);
  return b;
}

function writePng(path, w, h, rgb) {
  var raw = Buffer.alloc((w * 3 + 1) * h), y;
  for (y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  var hd = Buffer.alloc(13);
  hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  fs.writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}

/* --------------------------------------------------------------- canvas */

/** Drawing surface; ss = supersampling per axis. */
function Canvas(w, h, bg, ss) {
  this.w = w; this.h = h; this.ss = ss || 2;
  this.W = w * this.ss; this.H = h * this.ss;
  this.c = new Float32Array(this.W * this.H * 3); this.z = new Float32Array(this.W * this.H);
  this.labels = [];
  bg = bg || [0.62, 0.65, 0.68];
  for (var i = 0; i < this.W * this.H; i++) { this.c[i * 3] = bg[0]; this.c[i * 3 + 1] = bg[1]; this.c[i * 3 + 2] = bg[2]; this.z[i] = 1e9; }
  this.port(0, 0, w, h);
}

Canvas.prototype.port = function (x, y, w, h) {
  var s = this.ss;
  this.vx = x * s; this.vy = y * s; this.vw = w * s; this.vh = h * s;
  this.view(this.eye || [0, 1, 4], this.at || [0, 1, 0], this.lens || { ortho: 1.1 });
};

/** eye, at: camera; lens: {ortho: half height in m} or {fov: vertical degrees}. */
Canvas.prototype.view = function (eye, at, lens) {
  this.eye = eye; this.at = at; this.lens = lens;
  var f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]), up = Math.abs(f[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0];
  var r = norm(cross(f, up)), u = cross(r, f);
  this.F = f; this.R = r; this.U = u;
};

function norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

/** World point -> pixel (supersampled) and depth. */
Canvas.prototype.project = function (out, x, y, z) {
  var e = this.eye, F = this.F, R = this.R, U = this.U, l = this.lens;
  x -= e[0]; y -= e[1]; z -= e[2];
  var d = x * F[0] + y * F[1] + z * F[2], a = x * R[0] + y * R[1] + z * R[2], b = x * U[0] + y * U[1] + z * U[2], k;
  if (l.ortho) k = this.vh / 2 / l.ortho; else k = this.vh / 2 / Math.tan(l.fov * Math.PI / 360) / Math.max(d, 0.05);
  out[0] = this.vx + this.vw / 2 + a * k; out[1] = this.vy + this.vh / 2 - b * k; out[2] = d;
  return out;
};

var KEY = norm([-0.45, 0.75, -0.5]), FILL = norm([0.7, 0.25, 0.4]);

function shade(n0, n1, n2, V, col, out) {
  var fl = n0 * V[0] + n1 * V[1] + n2 * V[2];
  if (fl > 0) { n0 = -n0; n1 = -n1; n2 = -n2; fl = -fl; }
  var k = n0 * KEY[0] + n1 * KEY[1] + n2 * KEY[2], f = n0 * FILL[0] + n1 * FILL[1] + n2 * FILL[2];
  var l = 0.3 + 0.12 * n1 + 0.72 * Math.max(k, 0) + 0.18 * Math.max(f, 0), rim = Math.pow(1 + fl, 3) * 0.12;
  out[0] = col[0] * l + rim; out[1] = col[1] * l + rim; out[2] = col[2] * l + rim;
}

var _a = [0, 0, 0], _b = [0, 0, 0], _c = [0, 0, 0], _s = [0, 0, 0];

/**
 * Draw triangles. pos, nrm: flat arrays in world space (nrm may be null: flat shading); idx: index array;
 * col: [r,g,b] or function(vertex) -> [r,g,b]; o: {alpha, flat: unlit colour, bias}.
 */
Canvas.prototype.mesh = function (pos, nrm, idx, col, o) {
  o = o || {};
  var F = this.F, W = this.W, fn = typeof col === 'function', al = o.alpha === undefined ? 1 : o.alpha, n = pos.length / 3, i, P = new Float32Array(n * 3), C = null;
  for (i = 0; i < n; i++) { this.project(_a, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); P[i * 3] = _a[0]; P[i * 3 + 1] = _a[1]; P[i * 3 + 2] = _a[2] - (o.bias || 0); }
  if (nrm && !o.flat) {
    C = new Float32Array(n * 3);
    for (i = 0; i < n; i++) { shade(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], F, fn ? col(i) : col, _s); C[i * 3] = _s[0]; C[i * 3 + 1] = _s[1]; C[i * 3 + 2] = _s[2]; }
  }
  var x0 = Math.max(0, Math.floor(this.vx)), y0 = Math.max(0, Math.floor(this.vy)), x1 = Math.min(W, this.vx + this.vw), y1 = Math.min(this.H, this.vy + this.vh);
  for (i = 0; i < idx.length; i += 3) {
    var a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    if (!this.lens.ortho && (P[a + 2] < 0.06 || P[b + 2] < 0.06 || P[c + 2] < 0.06)) continue;
    var ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1];
    var ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(ar) < 1e-6) continue;
    var mnx = Math.max(x0, Math.floor(Math.min(ax, bx, cx))), mxx = Math.min(x1 - 1, Math.ceil(Math.max(ax, bx, cx)));
    var mny = Math.max(y0, Math.floor(Math.min(ay, by, cy))), mxy = Math.min(y1 - 1, Math.ceil(Math.max(ay, by, cy)));
    if (mxx < mnx || mxy < mny) continue;
    if (!C) {
      if (o.flat) { _s[0] = col[0]; _s[1] = col[1]; _s[2] = col[2]; } else {
        var e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]], fnm = norm(cross(e1, e2));
        shade(fnm[0], fnm[1], fnm[2], F, fn ? col(idx[i]) : col, _s);
      }
    }
    var iv = 1 / ar;
    for (var y = mny; y <= mxy; y++) {
      for (var x = mnx; x <= mxx; x++) {
        var px = x + 0.5, py = y + 0.5;
        var w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * iv, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * iv, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        var z = w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[c + 2], k = y * W + x;
        if (z >= this.z[k]) continue;
        if (al === 1) this.z[k] = z;
        for (var h = 0; h < 3; h++) { var v = C ? w0 * C[a + h] + w1 * C[b + h] + w2 * C[c + h] : _s[h]; this.c[k * 3 + h] += (v - this.c[k * 3 + h]) * al; }
      }
    }
  }
};

/** Soft-edged contact shadow: the mesh flattened onto the plane y = gy along the key light. */
Canvas.prototype.shadow = function (pos, idx, gy) {
  var q = new Float32Array(pos.length), i;
  for (i = 0; i < pos.length; i += 3) { var h = pos[i + 1] - gy; q[i] = pos[i] - KEY[0] / KEY[1] * h; q[i + 1] = gy + 0.004; q[i + 2] = pos[i + 2] - KEY[2] / KEY[1] * h; }
  this.mesh(q, null, idx, [0.2, 0.21, 0.23], { flat: true });
};

Canvas.prototype.line = function (p, q, r, col) { var m = capsule(p, q, r, r, 6); this.mesh(m.pos, m.nrm, m.idx, col, { flat: true }); };

/** Checkerboard on y = gy, squares of `s` metres around (cx, cz); the pattern is shifted back by the travel (tx, tz). */
Canvas.prototype.ground = function (cx, cz, half, s, gy, tx, tz) {
  gy = gy || 0; tx = tx || 0; tz = tz || 0;
  var x, z, i0 = Math.floor((cx + tx - half) / s), i1 = Math.ceil((cx + tx + half) / s), k0 = Math.floor((cz + tz - half) / s), k1 = Math.ceil((cz + tz + half) / s);
  for (x = i0; x < i1; x++) for (z = k0; z < k1; z++) {
    var c = ((x + z) & 1) ? [0.5, 0.52, 0.55] : [0.56, 0.58, 0.61], a = x * s - tx, b = z * s - tz;
    this.mesh([a, gy, b, a + s, gy, b, a + s, gy, b + s, a, gy, b + s], null, [0, 1, 2, 0, 2, 3], c, { flat: true, bias: -0.002 });
  }
};

/** Axis-aligned box [x0, y0, z0, x1, y1, z1]. */
Canvas.prototype.box = function (b, col) {
  var p = [], i, f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (i = 0; i < 8; i++) p.push(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]);
  for (i = 0; i < 6; i++) this.mesh(p, null, [f[i][0], f[i][1], f[i][2], f[i][0], f[i][2], f[i][3]], col || [0.5, 0.47, 0.43]);
};

Canvas.prototype.text = function (s, x, y, col, k) { this.labels.push([String(s), x, y, col || [0.08, 0.08, 0.1], k || 1]); };

/* 5 x 7 pixel font: rows as bits */
var FONT = {};
(function () {
  var src = 'A0E1111F11111 B1E111E11111E C0E11100010110E D1E11111111111E E1F10101E10101F F1F10101E101010 G0F10101711110F H1111111F111111 I0E04040404040E J0702020202120C K11121418141211 L1010101010101F M111B1515111111 N11191513111111 O0E11111111110E P1E11111E101010 Q0E11111115120D R1E11111E141211 S0F10100E01011E T1F040404040404 U1111111111110E V11111111110A04 W1111111515150A X11110A040A1111 Y11110A04040404 Z1F01020408101F ' +
    '00E11131519110E 1040C040404040E 20E11010204081F 31F02040201110E 402060A121F0202 51F101E0101110E 60608101E11110E 71F010204080808 80E11110E11110E 90E11110F01020C .00000000000C0C -0000001F000000 _0000000000001F :000C0C000C0C00 /00010204081000 (02040808080402 )08040202020408 =00001F001F0000 +0004041F040400 %18190204081303 ,0000000C040800';
  src.split(' ').forEach(function (t) { var r = []; for (var i = 0; i < 7; i++) r.push(parseInt(t.substr(1 + i * 2, 2), 16)); FONT[t[0]] = r; });
})();

/** Average the samples and write the picture. */
Canvas.prototype.save = function (path) {
  var w = this.w, h = this.h, s = this.ss, out = new Uint8Array(w * h * 3), x, y, i, j, c;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (c = 0; c < 3; c++) {
    var v = 0;
    for (j = 0; j < s; j++) for (i = 0; i < s; i++) v += this.c[((y * s + j) * this.W + x * s + i) * 3 + c];
    out[(y * w + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(v / s / s * 255)));
  }
  this.labels.forEach(function (l) {
    var t = l[0].toUpperCase(), k = l[4];
    for (var n = 0; n < t.length; n++) {
      var g = FONT[t[n]];
      if (!g) continue;
      for (var r = 0; r < 7 * k; r++) for (var b = 0; b < 5 * k; b++) if (g[Math.floor(r / k)] & (16 >> Math.floor(b / k))) {
        var px = Math.round(l[1]) + n * 6 * k + b, py = Math.round(l[2]) + r;
        if (px >= 0 && py >= 0 && px < w && py < h) for (var q = 0; q < 3; q++) out[(py * w + px) * 3 + q] = l[3][q] * 255;
      }
    }
  });
  writePng(path, w, h, out);
  return path;
};

/* --------------------------------------------------------------- shapes */

/** Tapered capsule from p (radius r0) to q (radius r1). sx, sz flatten the cross-section: optional [side, scaleSide, scaleOther]. */
function capsule(p, q, r0, r1, seg, flat) {
  seg = seg || 14;
  var d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
  var a = L > 1e-6 ? norm(d) : [0, 1, 0], s = flat ? norm(cross(cross(a, flat[0]), a)) : norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t = cross(a, s);
  var ks = flat ? flat[1] : 1, kt = flat ? flat[2] : 1, pos = [], nrm = [], idx = [], rings = [], i, j, m = 5;
  for (i = 0; i <= m; i++) { var e = -Math.PI / 2 + i / m * Math.PI / 2; rings.push([0, Math.sin(e) * r0, Math.cos(e) * r0, Math.sin(e), Math.cos(e)]); }
  for (i = 0; i <= m; i++) { e = i / m * Math.PI / 2; rings.push([L, Math.sin(e) * r1, Math.cos(e) * r1, Math.sin(e), Math.cos(e)]); }
  for (i = 0; i < rings.length; i++) for (j = 0; j < seg; j++) {
    var g = rings[i], w = j / seg * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w), h = g[0] + g[1];
    for (var c = 0; c < 3; c++) { pos.push(p[c] + a[c] * h + (s[c] * cs * ks + t[c] * sn * kt) * g[2]); nrm.push(a[c] * g[3] + (s[c] * cs / ks + t[c] * sn / kt) * g[4]); }
  }
  for (i = 0; i < rings.length - 1; i++) for (j = 0; j < seg; j++) { var A = i * seg + j, B = i * seg + (j + 1) % seg; idx.push(A, B, A + seg, B, B + seg, A + seg); }
  for (i = 0; i < nrm.length; i += 3) { var u = norm([nrm[i], nrm[i + 1], nrm[i + 2]]); nrm[i] = u[0]; nrm[i + 1] = u[1]; nrm[i + 2] = u[2]; }
  return { pos: pos, nrm: nrm, idx: idx };
}

/** Skin made of simple solids around the given bind joints (names, pos): {pos, nrm, idx, joint, col}. */
function dummy(names, jp) {
  var o = { pos: [], nrm: [], idx: [], joint: [], col: [] }, ix = {};
  names.forEach(function (n, i) { ix[n] = i; });
  function add(j, m, col) {
    var b = o.pos.length / 3;
    o.pos = o.pos.concat(m.pos); o.nrm = o.nrm.concat(m.nrm);
    m.idx.forEach(function (i) { o.idx.push(i + b); });
    for (var i = 0; i < m.pos.length / 3; i++) { o.joint.push(ix[j]); o.col.push(col); }
  }
  function P(n) { return jp[ix[n]]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function plus(a, x, y, z) { return [a[0] + x, a[1] + y, a[2] + z]; }
  var X = [1, 0, 0], skin = [0.74, 0.62, 0.52], cloth = [0.36, 0.38, 0.46], L = [0.62, 0.3, 0.24], R = [0.24, 0.42, 0.62], boot = [0.2, 0.2, 0.23];
  var h = P('hips'), s = P('spine'), c = P('chest'), n = P('neck'), hd = P('head');
  add('hips', capsule(plus(h, -0.07, -0.03, 0.01), plus(h, 0.07, -0.03, 0.01), 0.105, 0.105, 16, [[0, 0, 1], 1.0, 1.05]), cloth);
  add('spine', capsule(s, mix(s, c, 0.75), 0.118, 0.125, 16, [X, 1.12, 0.82]), cloth);
  add('chest', capsule(plus(c, 0, 0.03, 0.005), plus(mix(c, n, 0.72), 0, 0, 0.005), 0.142, 0.125, 18, [X, 1.18, 0.8]), cloth);
  add('neck', capsule(n, hd, 0.055, 0.052), skin);
  add('head', capsule(plus(hd, 0, 0.055, -0.03), plus(hd, 0, 0.12, -0.012), 0.078, 0.092, 16, [X, 0.92, 1.12]), skin);
  add('head', capsule(plus(hd, 0, 0.05, -0.1), plus(hd, 0, 0.075, -0.135), 0.02, 0.012), [0.85, 0.72, 0.6]);
  [['L', L], ['R', R]].forEach(function (e) {
    var k = e[0], col = e[1], ha = P('hand' + k), fo = P('fore' + k), d = norm([ha[0] - fo[0], ha[1] - fo[1], ha[2] - fo[2]]), g = plus(ha, d[0] * 0.035, d[1] * 0.035, d[2] * 0.035);
    add('clav' + k, capsule(P('clav' + k), P('arm' + k), 0.045, 0.06), cloth);
    add('arm' + k, capsule(P('arm' + k), fo, 0.056, 0.042), col);
    add('fore' + k, capsule(fo, ha, 0.043, 0.03), col);
    // flat palm (thin across x), fingers, thumb towards -z
    add('hand' + k, capsule(g, plus(g, d[0] * 0.05, d[1] * 0.05, d[2] * 0.05), 0.04, 0.036, 12, [[0, 0, 1], 1.05, 0.5]), skin);
    add('hand' + k, capsule(plus(g, d[0] * 0.07, d[1] * 0.07, d[2] * 0.07), plus(g, d[0] * 0.135, d[1] * 0.135, d[2] * 0.135), 0.032, 0.022, 12, [[0, 0, 1], 1.05, 0.4]), skin);
    add('hand' + k, capsule(plus(g, 0, 0, -0.03), plus(g, d[0] * 0.05, d[1] * 0.05, d[2] * 0.05 - 0.055), 0.014, 0.011, 8), skin);
    var a = P('foot' + k), t = P('toe' + k);
    add('thigh' + k, capsule(P('thigh' + k), P('shin' + k), 0.085, 0.056), col);
    add('shin' + k, capsule(plus(P('shin' + k), 0, 0, 0), a, 0.055, 0.04), col);
    add('foot' + k, capsule([a[0], 0.043, a[2] + 0.035], [t[0], 0.034, t[2] + 0.005], 0.042, 0.034, 12, [X, 1.05, 1]), boot);
    add('toe' + k, capsule([t[0], 0.032, t[2]], [t[0], 0.028, t[2] - 0.055], 0.034, 0.028, 12, [X, 1.25, 1]), boot);
  });
  return o;
}

/** Skin vertices with bones (12 floats per joint, bind -> world). skin: {pos, nrm, joint} rigid or {pos, nrm, joints, weights} (4 per vertex, weights 0..1). */
function pose(skin, bones) {
  var n = skin.pos.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), i, k, r;
  for (i = 0; i < n; i++) {
    var x = skin.pos[i * 3], y = skin.pos[i * 3 + 1], z = skin.pos[i * 3 + 2], a = skin.nrm[i * 3], b = skin.nrm[i * 3 + 1], c = skin.nrm[i * 3 + 2];
    for (k = 0; k < (skin.weights ? 4 : 1); k++) {
      var w = skin.weights ? skin.weights[i * 4 + k] : 1, m = (skin.weights ? skin.joints[i * 4 + k] : skin.joint[i]) * 12;
      if (!w) continue;
      for (r = 0; r < 3; r++) {
        var q = m + r * 4;
        P[i * 3 + r] += w * (bones[q] * x + bones[q + 1] * y + bones[q + 2] * z + bones[q + 3]);
        N[i * 3 + r] += w * (bones[q] * a + bones[q + 1] * b + bones[q + 2] * c);
      }
    }
  }
  return { pos: P, nrm: N };
}

/** Read a skin asset (SFA file) into the plain form used by pose(). */
function loadSkin(path) {
  var SFA = require('../../minigame/js/sfa'), b = fs.readFileSync(path), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  f.step(0);
  var o = { pos: [], nrm: [], idx: [], joints: [], weights: [], col: [], doc: f.doc }, mats = f.doc.mats;
  f.doc.meshes.forEach(function (d) {
    var m = SFA.mesh(f, d), L = m.layout, u8 = new Uint8Array(m.vb), i8 = new Int8Array(m.vb), u16 = new Uint16Array(m.vb), base = o.pos.length / 3, i, k, t = (mats[d.mat] && mats[d.mat].tint) || [1, 1, 1];
    for (i = 0; i < m.nv; i++) {
      var s = i * L.stride;
      for (k = 0; k < 3; k++) { o.pos.push(u16[(s + L.pos) / 2 + k] * m.q[3] + m.q[k]); o.nrm.push(i8[s + L.nrm + k] / 127); }
      for (k = 0; k < 4; k++) { o.joints.push(u8[s + L.joints + k]); o.weights.push(u8[s + L.weights + k] / 255); }
      var ao = u8[s + L.col] / 255;
      o.col.push([Math.sqrt(t[0]) * ao, Math.sqrt(t[1]) * ao, Math.sqrt(t[2]) * ao]);
    }
    for (i = 0; i < m.ib.length; i++) o.idx.push(m.ib[i] + base);
  });
  return o;
}

/** How far a body stands out behind (largest z of the middle 20 cm, bind pose) around some heights. */
function back(path, ys) {
  var o = loadSkin(path), P = o.pos, I = o.idx, out = ys.map(function () { return -9; }), i, j, k, n, a, b, c, u, v, x, y, z;
  for (i = 0; i < I.length; i += 3) {
    a = I[i] * 3; b = I[i + 1] * 3; c = I[i + 2] * 3; n = 12;                    // points all over the triangle: robes have few corners
    for (j = 0; j <= n; j++) for (k = 0; k <= n - j; k++) {
      u = j / n; v = k / n; x = P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * v; y = P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * v; z = P[a + 2] + (P[b + 2] - P[a + 2]) * u + (P[c + 2] - P[a + 2]) * v;
      if (Math.abs(x) < 0.1) for (var q = 0; q < ys.length; q++) if (Math.abs(y - ys[q]) < 0.04 && z > out[q]) out[q] = z;
    }
  }
  return out;
}

/** All nodes of a rigid model in bind pose, in model space, plus its socket positions. */
/** A weapon model at rest, at Name@Clip:seconds, or with the node matrices P of Assets.pose(). */
function loadModel(path, name, P) {
  var SFA = require('../../minigame/js/sfa'), b = fs.readFileSync(path), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  f.step(0);
  var at = name.split('@'), clip = (at[1] || '').split(':'), now = {};
  name = at[0];
  var doc = f.doc, m = doc.models[name], o = { pos: [], nrm: [], idx: [], col: [], sock: {}, clips: m.clips }, W = [];
  if (clip[0]) m.clips[clip[0]].tr.forEach(function (c) {                // Name@Clip:seconds
    var T = SFA.stream(f, c.t), V = SFA.stream(f, c.v), k = c.k === 'r' ? 4 : 3, i = 0, t = +clip[1] || 0, u, v = [], q, l = 0;
    while (i < T.length - 2 && T[i + 1] <= t) i++;
    var j = Math.min(i + 1, T.length - 1);
    u = Math.max(0, Math.min(1, (t - T[i]) / Math.max(1e-6, T[j] - T[i])));
    for (q = 0; q < k; q++) { v.push(V[i * k + q] * (1 - u) + V[j * k + q] * u); l += v[q] * v[q]; }
    if (k === 4) for (q = 0; q < 4; q++) v[q] /= Math.sqrt(l);
    (now[c.n] = now[c.n] || {})[c.k] = v;
  });
  m.nodes.forEach(function (n, i) {
    var e = now[i] || {}, t = e.t || n.t || [0, 0, 0], r = e.r || n.r || [0, 0, 0, 1], s = e.s || n.s || [1, 1, 1], x = r[0], y = r[1], z = r[2], w = r[3];
    var k, c, L = [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y - z * w) * s[1], 2 * (x * z + y * w) * s[2], t[0], 2 * (x * y + z * w) * s[0], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z - x * w) * s[2], t[1],
      2 * (x * z - y * w) * s[0], 2 * (y * z + x * w) * s[1], (1 - 2 * (x * x + y * y)) * s[2], t[2]], U = n.p >= 0 ? W[n.p] : null, M = L;
    if (U) { M = []; for (k = 0; k < 3; k++) for (c = 0; c < 4; c++) M.push(U[k * 4] * L[c] + U[k * 4 + 1] * L[4 + c] + U[k * 4 + 2] * L[8 + c] + (c === 3 ? U[k * 4 + 3] : 0)); }
    if (P) { M = []; for (k = 0; k < 3; k++) for (c = 0; c < 4; c++) M.push(P[i * 16 + c * 4 + k]); }
    W[i] = M;
    (n.m || []).forEach(function (id) {
      var d = typeof id === 'number' ? doc.meshes[id] : id, g = SFA.mesh(f, d), y0 = g.layout, u16 = new Uint16Array(g.vb), i8 = new Int8Array(g.vb), u8 = new Uint8Array(g.vb), base = o.pos.length / 3, q, a, tint = (doc.mats[d.mat] && doc.mats[d.mat].tint) || [1, 1, 1];
      for (q = 0; q < g.nv; q++) {
        var v = [], e = [], so = q * y0.stride;
        for (a = 0; a < 3; a++) { v.push(u16[(so + y0.pos) / 2 + a] * g.q[3] + g.q[a]); e.push(i8[so + y0.nrm + a] / 127); }
        for (a = 0; a < 3; a++) { o.pos.push(M[a * 4] * v[0] + M[a * 4 + 1] * v[1] + M[a * 4 + 2] * v[2] + M[a * 4 + 3]); o.nrm.push(M[a * 4] * e[0] + M[a * 4 + 1] * e[1] + M[a * 4 + 2] * e[2]); }
        var ao = 0.4 + 0.6 * u8[so + y0.col] / 255;
        o.col.push([Math.sqrt(tint[0]) * ao, Math.sqrt(tint[1]) * ao, Math.sqrt(tint[2]) * ao]);
      }
      for (q = 0; q < g.ib.length; q++) o.idx.push(g.ib[q] + base);
    });
  });
  for (var k in m.sock) o.sock[k] = [W[m.sock[k]][3], W[m.sock[k]][7], W[m.sock[k]][11]];
  return o;
}

/** Transform a loaded model by a column-major 4x4 matrix. */
function place(m, M) {
  var n = m.pos.length, o = { pos: new Float32Array(n), nrm: new Float32Array(n) }, i;
  for (i = 0; i < n; i += 3) {
    var x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], a = m.nrm[i], b = m.nrm[i + 1], c = m.nrm[i + 2];
    o.pos[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; o.pos[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o.pos[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
    o.nrm[i] = M[0] * a + M[4] * b + M[8] * c; o.nrm[i + 1] = M[1] * a + M[5] * b + M[9] * c; o.nrm[i + 2] = M[2] * a + M[6] * b + M[10] * c;
  }
  return o;
}

module.exports = { back: back, loadModel: loadModel, place: place, Canvas: Canvas, capsule: capsule, dummy: dummy, pose: pose, loadSkin: loadSkin, norm: norm, cross: cross, writePng: writePng };
