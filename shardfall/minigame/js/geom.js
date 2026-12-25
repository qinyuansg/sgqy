'use strict';
/**
 * MeshBuilder — builds flat-shaded, vertex-coloured low-poly geometry on the CPU.
 * Vertex layout (28 bytes): position f32 x3, normal f32 x3, colour u8 x4.
 * The colour alpha channel carries a material code: 0 = plain, 128 = tiled surface, 255 = emissive.
 * A "baked" builder adds 4 more bytes per vertex (32 in total): rgb = baked local light at half range,
 * a = ambient occlusion. The arenas use it; characters and weapons do not.
 */

var MAT_PLAIN = 0, MAT_TILE = 128, MAT_GLOW = 255;

function MeshBuilder(baked) {
  this.pos = [];
  this.nor = [];
  this.col = [];
  this.bk = baked ? [] : null;
  this.idx = [];
  this.n = 0;
  this.m = null; // optional 4x4 transform applied to everything that is added
}

MeshBuilder.prototype.setTransform = function (m) { this.m = m; return this; };

MeshBuilder.prototype._v = function (x, y, z, nx, ny, nz, c, a, shade) {
  var m = this.m;
  if (m) {
    var tx = m[0] * x + m[4] * y + m[8] * z + m[12];
    var ty = m[1] * x + m[5] * y + m[9] * z + m[13];
    var tz = m[2] * x + m[6] * y + m[10] * z + m[14];
    var tnx = m[0] * nx + m[4] * ny + m[8] * nz;
    var tny = m[1] * nx + m[5] * ny + m[9] * nz;
    var tnz = m[2] * nx + m[6] * ny + m[10] * nz;
    var l = Math.sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1;
    x = tx; y = ty; z = tz; nx = tnx / l; ny = tny / l; nz = tnz / l;
  }
  this.pos.push(x, y, z);
  this.nor.push(nx, ny, nz);
  var s = shade === undefined ? 1 : shade;
  this.col.push(
    Math.max(0, Math.min(255, Math.round(c[0] * s * 255))),
    Math.max(0, Math.min(255, Math.round(c[1] * s * 255))),
    Math.max(0, Math.min(255, Math.round(c[2] * s * 255))), a);
  if (this.bk) this.bk.push(0, 0, 0, 255);
  return this.n++;
};

/** Vertex with baked lighting (only on a baked builder): light rgb in 0..2, ambient occlusion 0..1. */
MeshBuilder.prototype.vb = function (x, y, z, nx, ny, nz, c, a, shade, lr, lg, lb, ao) {
  var i = this._v(x, y, z, nx, ny, nz, c, a, shade), o = i * 4, b = this.bk;
  b[o] = Math.max(0, Math.min(255, Math.round(lr * 127.5)));
  b[o + 1] = Math.max(0, Math.min(255, Math.round(lg * 127.5)));
  b[o + 2] = Math.max(0, Math.min(255, Math.round(lb * 127.5)));
  b[o + 3] = Math.max(0, Math.min(255, Math.round(ao * 255)));
  return i;
};

/** quad with corners a,b,c,d (counter-clockwise seen from the front) */
MeshBuilder.prototype.quad = function (a, b, c, d, n, col, mat, sa, sb, sc, sd) {
  var i0 = this._v(a[0], a[1], a[2], n[0], n[1], n[2], col, mat, sa);
  var i1 = this._v(b[0], b[1], b[2], n[0], n[1], n[2], col, mat, sb);
  var i2 = this._v(c[0], c[1], c[2], n[0], n[1], n[2], col, mat, sc);
  var i3 = this._v(d[0], d[1], d[2], n[0], n[1], n[2], col, mat, sd);
  this.idx.push(i0, i1, i2, i0, i2, i3);
};

MeshBuilder.prototype.tri = function (a, b, c, col, mat) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= l; ny /= l; nz /= l;
  var i0 = this._v(a[0], a[1], a[2], nx, ny, nz, col, mat);
  var i1 = this._v(b[0], b[1], b[2], nx, ny, nz, col, mat);
  var i2 = this._v(c[0], c[1], c[2], nx, ny, nz, col, mat);
  this.idx.push(i0, i1, i2);
};

/**
 * Axis-aligned box centred at (cx,cy,cz).
 * opt: { mat, top (colour for the top face), ao (darkening at the bottom of side faces, default .82),
 *        skipBottom, skipTop }
 */
MeshBuilder.prototype.box = function (cx, cy, cz, sx, sy, sz, col, opt) {
  opt = opt || {};
  var mat = opt.mat === undefined ? MAT_PLAIN : opt.mat;
  var ao = opt.ao === undefined ? 0.8 : opt.ao;
  if (mat === MAT_GLOW) ao = 1;
  var hx = sx / 2, hy = sy / 2, hz = sz / 2;
  var x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
  var top = opt.top || col;
  // +X
  this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, mat, ao, ao, 1, 1);
  // -X
  this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, mat, ao, ao, 1, 1);
  // +Z
  this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, mat, ao, ao, 1, 1);
  // -Z
  this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, mat, ao, ao, 1, 1);
  if (!opt.skipTop) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top, opt.topMat === undefined ? mat : opt.topMat, 1, 1, 1, 1);
  if (!opt.skipBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, mat, ao * 0.9, ao * 0.9, ao * 0.9, ao * 0.9);
  return this;
};

/**
 * Cylinder / cone / frustum along an axis ('y' default, 'x' or 'z').
 * r0 = radius at the low end, r1 = radius at the high end (defaults to r0).
 */
MeshBuilder.prototype.cyl = function (cx, cy, cz, r0, len, seg, col, opt) {
  opt = opt || {};
  var mat = opt.mat === undefined ? MAT_PLAIN : opt.mat;
  var r1 = opt.r1 === undefined ? r0 : opt.r1;
  var axis = opt.axis || 'y';
  var h = len / 2, i, self = this;
  var flat = !!opt.flat;
  function P(u, v, w) { // u,v = circle plane, w = along axis
    if (axis === 'y') return [cx + u, cy + w, cz + v];
    if (axis === 'x') return [cx + w, cy + u, cz + v];
    return [cx + v, cy + u, cz + w];
  }
  function N(u, v, w) {
    if (axis === 'y') return [u, w, v];
    if (axis === 'x') return [w, u, v];
    return [v, u, w];
  }
  // 'y' and 'z' layouts share one handedness, 'x' has the other; walk the ring accordingly
  // so that side faces always wind counter-clockwise seen from outside.
  var dirSign = (axis === 'x') ? -1 : 1;
  var slope = (r0 - r1) / len;
  for (i = 0; i < seg; i++) {
    var a0 = dirSign * (i / seg) * Math.PI * 2, a1 = dirSign * ((i + 1) / seg) * Math.PI * 2;
    var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    var pa = P(c0 * r0, s0 * r0, -h), pb = P(c1 * r0, s1 * r0, -h), pc = P(c1 * r1, s1 * r1, h), pd = P(c0 * r1, s0 * r1, h);
    var n0, n1;
    if (flat) {
      var am = (a0 + a1) / 2;
      n0 = n1 = N(Math.cos(am), Math.sin(am), slope);
    } else {
      n0 = N(c0, s0, slope); n1 = N(c1, s1, slope);
    }
    var ln0 = Math.sqrt(n0[0] * n0[0] + n0[1] * n0[1] + n0[2] * n0[2]) || 1, ln1 = Math.sqrt(n1[0] * n1[0] + n1[1] * n1[1] + n1[2] * n1[2]) || 1;
    var lo = opt.ao === undefined ? 0.85 : opt.ao;
    if (mat === MAT_GLOW) lo = 1;
    var i0 = self._v(pa[0], pa[1], pa[2], n0[0] / ln0, n0[1] / ln0, n0[2] / ln0, col, mat, lo);
    var i1 = self._v(pb[0], pb[1], pb[2], n1[0] / ln1, n1[1] / ln1, n1[2] / ln1, col, mat, lo);
    var i2 = self._v(pc[0], pc[1], pc[2], n1[0] / ln1, n1[1] / ln1, n1[2] / ln1, col, mat, 1);
    var i3 = self._v(pd[0], pd[1], pd[2], n0[0] / ln0, n0[1] / ln0, n0[2] / ln0, col, mat, 1);
    self.idx.push(i0, i2, i1, i0, i3, i2);
    // caps
    if (r1 > 0.0001 && !opt.noCaps) {
      var nt = N(0, 0, 1), ct = P(0, 0, h);
      var t0 = self._v(ct[0], ct[1], ct[2], nt[0], nt[1], nt[2], opt.top || col, mat, 1);
      var t1 = self._v(pd[0], pd[1], pd[2], nt[0], nt[1], nt[2], opt.top || col, mat, 1);
      var t2 = self._v(pc[0], pc[1], pc[2], nt[0], nt[1], nt[2], opt.top || col, mat, 1);
      self.idx.push(t0, t2, t1);
    }
    if (r0 > 0.0001 && !opt.noCaps) {
      var nb = N(0, 0, -1), cb = P(0, 0, -h);
      var b0 = self._v(cb[0], cb[1], cb[2], nb[0], nb[1], nb[2], col, mat, lo);
      var b1 = self._v(pa[0], pa[1], pa[2], nb[0], nb[1], nb[2], col, mat, lo);
      var b2 = self._v(pb[0], pb[1], pb[2], nb[0], nb[1], nb[2], col, mat, lo);
      self.idx.push(b0, b1, b2);
    }
  }
  return this;
};

/** Crystal: a faceted column with a pointed tip and a shorter pointed base. */
MeshBuilder.prototype.crystal = function (cx, cy, cz, r, h, col, opt) {
  opt = opt || {};
  var seg = opt.seg || 6;
  var mat = opt.mat === undefined ? MAT_GLOW : opt.mat;
  var tip = h * (opt.tip === undefined ? 0.32 : opt.tip);
  var body = h - tip;
  var base = opt.base === undefined ? 0 : opt.base; // extra point below
  var dark = [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55];
  var i, ring0 = [], ring1 = [];
  for (i = 0; i < seg; i++) {
    var a = (i / seg) * Math.PI * 2 + (opt.twist || 0);
    ring0.push([cx + Math.cos(a) * r * 0.8, cy, cz + Math.sin(a) * r * 0.8]);
    ring1.push([cx + Math.cos(a) * r, cy + body, cz + Math.sin(a) * r]);
  }
  var apex = [cx, cy + h, cz], nadir = [cx, cy - base, cz];
  for (i = 0; i < seg; i++) {
    var j = (i + 1) % seg;
    var c = (i % 2 === 0) ? col : [col[0] * 0.82, col[1] * 0.82, col[2] * 0.82];
    // side
    this.tri(ring0[i], ring1[j], ring0[j], dark, mat);
    this.tri(ring0[i], ring1[i], ring1[j], c, mat);
    // tip
    this.tri(ring1[i], apex, ring1[j], [Math.min(1, c[0] * 1.15), Math.min(1, c[1] * 1.15), Math.min(1, c[2] * 1.15)], mat);
    if (base > 0) this.tri(ring0[j], nadir, ring0[i], dark, mat);
  }
  return this;
};

/** Low-poly sphere (lat/long). */
MeshBuilder.prototype.sphere = function (cx, cy, cz, r, seg, col, opt) {
  opt = opt || {};
  var mat = opt.mat === undefined ? MAT_PLAIN : opt.mat;
  var rings = Math.max(3, Math.floor(seg * 0.6));
  var sy = opt.sy === undefined ? 1 : opt.sy;
  var grid = [], i, j;
  for (j = 0; j <= rings; j++) {
    var v = j / rings, ph = v * Math.PI;
    var row = [];
    for (i = 0; i <= seg; i++) {
      var th = (i / seg) * Math.PI * 2;
      var nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
      row.push(this._v(cx + nx * r, cy + ny * r * sy, cz + nz * r, nx, ny, nz, col, mat, 0.85 + 0.15 * (ny * 0.5 + 0.5)));
    }
    grid.push(row);
  }
  for (j = 0; j < rings; j++) {
    for (i = 0; i < seg; i++) {
      var a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (j !== 0) this.idx.push(a, b, d);
      if (j !== rings - 1) this.idx.push(b, c, d);
    }
  }
  return this;
};

/** Wedge (ramp) — rises along +Z from y0 to y0+h. Rotate with a transform for other directions. */
MeshBuilder.prototype.wedge = function (cx, y0, cz, sx, h, sz, col, opt) {
  opt = opt || {};
  var mat = opt.mat === undefined ? MAT_PLAIN : opt.mat;
  var x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + h;
  var l = Math.sqrt(h * h + sz * sz) || 1;
  this.quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [0, sz / l, -h / l], opt.top || col, mat, 1, 1, 1, 1);
  this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, mat, 0.8, 0.8, 1, 1);
  this.tri([x1, y0, z1], [x1, y0, z0], [x1, y1, z1], col, mat);
  this.tri([x0, y0, z1], [x0, y0, z0], [x0, y1, z1], col, mat);
  this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, mat, 0.7, 0.7, 0.7, 0.7);
  return this;
};

/** Returns raw buffers; the renderer uploads them. */
MeshBuilder.prototype.finish = function () {
  var n = this.n, bk = this.bk, stride = bk ? 32 : 28, fs = stride / 4;
  var buf = new ArrayBuffer(n * stride);
  var f = new Float32Array(buf), u = new Uint8Array(buf);
  var minx = 1e9, miny = 1e9, minz = 1e9, maxx = -1e9, maxy = -1e9, maxz = -1e9;
  for (var i = 0; i < n; i++) {
    var o = i * fs;
    var x = this.pos[i * 3], y = this.pos[i * 3 + 1], z = this.pos[i * 3 + 2];
    f[o] = x; f[o + 1] = y; f[o + 2] = z;
    f[o + 3] = this.nor[i * 3]; f[o + 4] = this.nor[i * 3 + 1]; f[o + 5] = this.nor[i * 3 + 2];
    var b = i * stride + 24;
    u[b] = this.col[i * 4]; u[b + 1] = this.col[i * 4 + 1]; u[b + 2] = this.col[i * 4 + 2]; u[b + 3] = this.col[i * 4 + 3];
    if (bk) { u[b + 4] = bk[i * 4]; u[b + 5] = bk[i * 4 + 1]; u[b + 6] = bk[i * 4 + 2]; u[b + 7] = bk[i * 4 + 3]; }
    if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z;
    if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z;
  }
  if (n > 65535) throw new Error('mesh too large: ' + n + ' vertices');
  return {
    vertices: buf, indices: new Uint16Array(this.idx), vcount: n, stride: stride,
    bounds: n ? [minx, miny, minz, maxx, maxy, maxz] : [0, 0, 0, 0, 0, 0]
  };
};

module.exports = { MeshBuilder: MeshBuilder, MAT_PLAIN: MAT_PLAIN, MAT_TILE: MAT_TILE, MAT_GLOW: MAT_GLOW };
