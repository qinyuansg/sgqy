'use strict';
/**
 * World: static arena geometry made of axis-aligned boxes. The same boxes are used for rendering,
 * character collision, bullet ray casts and the AI navigation grid.
 */
var M = require('./math');
var G = require('./geom');

var TILE = G.MAT_TILE, GLOW = G.MAT_GLOW;

function World() {
  this.cols = [];        // flat list while building: minx,miny,minz,maxx,maxy,maxz
  this.c = null;         // Float32Array after finish()
  this.n = 0;
  this.b = new G.MeshBuilder(true);
  this.vis = [];         // visible boxes waiting for the lighting bake: x0,y0,z0,x1,y1,z1,col,top,mat
  this.lights = [];      // static local lights {x,y,z,r,g,b,rad,inner}: baked into the arena, sampled for characters
  this.meshes = [];
  this.pads = [];
  this.spawns = { a: [], b: [] };
  this.half = 22;
  this.env = null;
  this.shots = [];
  this.center = [0, 2, 0];
  this.radius = 36;
  this.tmp = [];
  this.hitN = [0, 1, 0];
  this.name = '';
  this.glowLights = [];  // {x,y,z,col,size} soft halo sprites
}

/* ----------------------------------------------------------- authoring kit */

function hx(c) { return typeof c === 'number' ? M.hex(c) : c; }

World.prototype._col = function (x, y0, z, sx, sy, sz) {
  this.cols.push(x - sx / 2, y0, z - sz / 2, x + sx / 2, y0 + sy, z + sz / 2);
};

World.prototype._vis = function (x, y0, z, sx, sy, sz, col, top, mat) {
  if (mat === GLOW) { this.b.box(x, y0 + sy / 2, z, sx, sy, sz, col, { mat: GLOW }); return; }
  this.vis.push({ mn: [x - sx / 2, y0, z - sz / 2], mx: [x + sx / 2, y0 + sy, z + sz / 2], col: col, top: top || col, mat: mat });
};

/** A static local light. It is baked into the arena surfaces and sampled as ambient light for characters. */
World.prototype.light = function (x, y, z, col, rad, inner, k) {
  var c = hx(col); k = k === undefined ? 1 : k;
  this.lights.push({ x: x, y: y, z: z, r: c[0] * k, g: c[1] * k, b: c[2] * k, rad: rad, inner: inner || 0 });
  return this;
};

/** Visible, solid box standing on y0. */
World.prototype.solid = function (x, y0, z, sx, sy, sz, col, o) {
  o = o || {};
  var mat = o.mat === undefined ? TILE : o.mat;
  this._vis(x, y0, z, sx, sy, sz, hx(col), o.top !== undefined ? hx(o.top) : null, mat);
  this._col(x, y0, z, sx, sy, sz);
  if (o.trim !== undefined) {
    // glowing strip around the top edge
    var t = o.trimH || 0.07, c = hx(o.trim), n, q;
    // the strip lights the surfaces around it
    n = Math.max(1, Math.round(sx / 2.6));
    for (q = 0; q < n; q++) {
      var lx = x - sx / 2 + sx * (q + 0.5) / n;
      this.light(lx, y0 + sy + 0.2, z + sz / 2 + 0.18, c, 2.7, 0, 0.3);
      this.light(lx, y0 + sy + 0.2, z - sz / 2 - 0.18, c, 2.7, 0, 0.3);
    }
    n = Math.max(1, Math.round(sz / 2.6));
    for (q = 0; q < n; q++) {
      var lz = z - sz / 2 + sz * (q + 0.5) / n;
      this.light(x + sx / 2 + 0.18, y0 + sy + 0.2, lz, c, 2.7, 0, 0.3);
      this.light(x - sx / 2 - 0.18, y0 + sy + 0.2, lz, c, 2.7, 0, 0.3);
    }
    this.b.box(x, y0 + sy + t / 2, z + sz / 2 - 0.05, sx, t, 0.1, c, { mat: GLOW });
    this.b.box(x, y0 + sy + t / 2, z - sz / 2 + 0.05, sx, t, 0.1, c, { mat: GLOW });
    this.b.box(x + sx / 2 - 0.05, y0 + sy + t / 2, z, 0.1, t, sz - 0.2, c, { mat: GLOW });
    this.b.box(x - sx / 2 + 0.05, y0 + sy + t / 2, z, 0.1, t, sz - 0.2, c, { mat: GLOW });
  }
  return this;
};

/** Visible only. */
World.prototype.deco = function (x, y0, z, sx, sy, sz, col, o) {
  o = o || {};
  this._vis(x, y0, z, sx, sy, sz, hx(col), o.top !== undefined ? hx(o.top) : null, o.mat === undefined ? 0 : o.mat);
  return this;
};

World.prototype.glow = function (x, y0, z, sx, sy, sz, col) {
  this.b.box(x, y0 + sy / 2, z, sx, sy, sz, hx(col), { mat: GLOW });
  // long strips cast a soft band of their colour
  var len = Math.max(sx, sz), n = Math.max(1, Math.round(len / 2.4));
  if (len > 1.5 && sy < 0.6) {
    for (var q = 0; q < n; q++) {
      var f = (q + 0.5) / n - 0.5;
      this.light(x + (sx >= sz ? sx * f : 0), y0 + sy + 0.35, z + (sx >= sz ? 0 : sz * f), col, 2.6, 0, 0.32);
    }
  }
  return this;
};

/** Invisible collider. */
World.prototype.block = function (x, y0, z, sx, sy, sz) { this._col(x, y0, z, sx, sy, sz); return this; };

/**
 * Stairs: (x,z) is the centre of the bottom edge, ascending along dir ('x+','x-','z+','z-').
 * Steps rise 0.25 and run 0.5, so a 2.5 m climb is 5 m long.
 */
World.prototype.stairs = function (x, y0, z, dir, width, height, col, o) {
  o = o || {};
  var steps = Math.round(height / 0.25);
  var dx = dir === 'x+' ? 1 : (dir === 'x-' ? -1 : 0), dz = dir === 'z+' ? 1 : (dir === 'z-' ? -1 : 0);
  var c = hx(col), top = o.top !== undefined ? hx(o.top) : M.scaleColor(c, 1.12);
  for (var i = 0; i < steps; i++) {
    var d = (i + 0.5) * 0.5, h = 0.25 * (i + 1);
    var sx = dx ? 0.5 : width, sz = dz ? 0.5 : width;
    this._vis(x + dx * d, y0, z + dz * d, sx, h, sz, c, top, 0);
    this._col(x + dx * d, y0, z + dz * d, sx, h, sz);
  }
  return this;
};

/** Jump pad that launches actors with the given velocity. */
World.prototype.pad = function (x, y, z, vx, vy, vz) {
  this.pads.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: 0 });
  this.light(x, y + 0.7, z, [0.3, 1, 0.75], 3.6, 0, 0.55);
  return this;
};

World.prototype.crystal = function (x, y, z, r, h, col, o) {
  o = o || {};
  this.b.crystal(x, y, z, r, h, hx(col), { seg: o.seg || 6, twist: o.twist || 0, base: o.base || 0, tip: o.tip });
  if (o.solid) this._col(x, y, z, r * 1.5, h * 0.75, r * 1.5);
  if (o.light !== false) {
    this.glowLights.push({ x: x, y: y + h * 0.55, z: z, col: hx(col), size: Math.max(r * 4, h * 0.9) });
    this.light(x, y + Math.min(h * 0.5, 2.6), z, col, Math.max(5.5, h * 1.5 + r * 2), r * 1.5 + 0.8, 0.5 + Math.min(0.5, h * 0.07));
  }
  return this;
};

World.prototype.spawn = function (team, x, z, yaw, y) {
  this.spawns[team].push({ x: x, y: y || 0, z: z, yaw: yaw });
  return this;
};

/** Standard arena shell: floor slab, boundary walls, floating-island underside. */
World.prototype.shell = function (half, floorCol, wallCol, rockCol, o) {
  o = o || {};
  this.half = half;
  var s = half * 2;
  this.solid(0, -1, 0, s, 1, s, floorCol, { mat: TILE });
  var wh = o.wallH || 3.4, wt = 1.2;
  this.solid(0, 0, half + wt / 2, s + wt * 2, wh, wt, wallCol, { trim: o.trim });
  this.solid(0, 0, -half - wt / 2, s + wt * 2, wh, wt, wallCol, { trim: o.trim });
  this.solid(half + wt / 2, 0, 0, wt, wh, s, wallCol, { trim: o.trim });
  this.solid(-half - wt / 2, 0, 0, wt, wh, s, wallCol, { trim: o.trim });
  // invisible ceiling-high barriers so nobody leaves the arena
  this.block(0, wh, half + wt / 2, s + wt * 2, 40, wt);
  this.block(0, wh, -half - wt / 2, s + wt * 2, 40, wt);
  this.block(half + wt / 2, wh, 0, wt, 40, s);
  this.block(-half - wt / 2, wh, 0, wt, 40, s);
  // rim + rocky underside
  var rc = hx(rockCol);
  this.b.box(0, -1.6, 0, s + wt * 2 + 1.2, 1.2, s + wt * 2 + 1.2, M.scaleColor(rc, 1.15), { ao: 0.8 });
  this.b.cyl(0, -10.2, 0, 3, 16, 9, M.scaleColor(rc, 0.75), { r1: half * 1.42, flat: true, ao: 0.55 });
  return this;
};

/** A drifting islet far outside the play area (pure scenery). */
World.prototype.islet = function (x, y, z, r, rockCol, crystalCol) {
  var rc = hx(rockCol);
  this.b.cyl(x, y, z, r, 0.8, 7, M.scaleColor(rc, 1.2), { flat: true });
  this.b.cyl(x, y - r * 0.9, z, r * 0.15, r * 1.6, 7, M.scaleColor(rc, 0.7), { r1: r * 0.95, flat: true, ao: 0.5 });
  if (crystalCol !== undefined) {
    this.b.crystal(x, y + 0.4, z, r * 0.22, r * 1.3, hx(crystalCol), { seg: 5 });
    this.b.crystal(x + r * 0.35, y + 0.4, z + r * 0.2, r * 0.13, r * 0.7, hx(crystalCol), { seg: 5, twist: 0.5 });
    this.glowLights.push({ x: x, y: y + r * 0.8, z: z, col: hx(crystalCol), size: r * 2.4 });
  }
  return this;
};

World.prototype.finish = function () {
  this.c = new Float32Array(this.cols);
  this.n = this.cols.length / 6;
  this.cols = null;
  this._bake();
  if (this.b.n) this.meshes.push(this.b.finish());
  this.b = null;
  this.vis = null;
  return this;
};

/* ---------------------------------------------------------- lighting bake */

// hemisphere sample directions in face space (u, v, normal) with a reach in metres
var AO_S = (function () {
  var out = [], i, a;
  for (i = 0; i < 4; i++) { a = i * Math.PI / 2 + 0.4; out.push(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0.34, 0.24); }
  for (i = 0; i < 6; i++) { a = i * Math.PI / 3; out.push(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.43, 0.56); }
  for (i = 0; i < 4; i++) { a = i * Math.PI / 2 + 0.9; out.push(Math.cos(a) * 0.57, Math.sin(a) * 0.57, 0.82, 0.88); }
  out.push(0, 0, 1, 1.1);
  return out;
})();
var AO_N = AO_S.length / 4;
var CUT_OFF = [-0.62, -0.22, 0, 0, 0.22, 0.62];

function cutList(lo, hi, near, occ, axis, fine) {
  var c = [lo, hi], i, k, v;
  for (i = 0; i < near.length; i++) {
    var o = near[i] * 6;
    for (k = fine ? 0 : 2; k < (fine ? 6 : 4); k++) {
      v = (k < 3 ? occ[o + axis] : occ[o + 3 + axis]) + CUT_OFF[k];
      if (v > lo + 0.06 && v < hi - 0.06) c.push(v);
    }
  }
  c.sort(function (a, b) { return a - b; });
  var out = [c[0]];
  for (i = 1; i < c.length; i++) {
    var prev = out[out.length - 1], gap = c[i] - prev;
    if (gap < 0.07 && i < c.length - 1) continue;
    if (gap < 0.07) { out[out.length - 1] = c[i]; continue; }
    var n = Math.ceil(gap / 2.4);
    for (k = 1; k < n; k++) out.push(prev + gap * k / n);
    out.push(c[i]);
  }
  return out;
}

/**
 * Turn the visible boxes into lit geometry. Every face is cut into a grid whose lines follow the boxes
 * that touch it, and each grid point gets ambient occlusion (how much nearby geometry hides the sky)
 * and the light of nearby crystals and pads, shadowed by the arena. Faces hidden inside other boxes are dropped.
 */
World.prototype._bake = function () {
  var vis = this.vis, nb = vis.length, occ = new Float32Array(nb * 6), i, j, k, f;
  for (i = 0; i < nb; i++) { for (k = 0; k < 3; k++) { occ[i * 6 + k] = vis[i].mn[k]; occ[i * 6 + 3 + k] = vis[i].mx[k]; } }
  var L = this.lights, nl = L.length, lk = (this.env && this.env.bakeK) || 0.6;
  var P3 = [0, 0, 0], N3 = [0, 0, 0], S3 = [0, 0, 0], REACH = 1.15;
  var near = [], b = this.b, self = this;

  function inside(px, py, pz) {
    for (var q = 0; q < near.length; q++) {
      var o = near[q] * 6;
      if (px > occ[o] + 0.004 && px < occ[o + 3] - 0.004 && py > occ[o + 1] + 0.004 && py < occ[o + 4] - 0.004 && pz > occ[o + 2] + 0.004 && pz < occ[o + 5] - 0.004) return true;
    }
    return false;
  }

  for (i = 0; i < nb; i++) {
    var box = vis[i];
    for (f = 0; f < 6; f++) {
      var a = f >> 1, sg = (f & 1) ? -1 : 1, u = (a + 1) % 3, v = (a + 2) % 3;
      var pc = sg > 0 ? box.mx[a] : box.mn[a];
      var u0 = box.mn[u], u1 = box.mx[u], v0 = box.mn[v], v1 = box.mx[v];
      // boxes with volume just in front of this face
      near.length = 0;
      for (j = 0; j < nb; j++) {
        if (j === i) continue;
        var o = j * 6;
        if (sg > 0) { if (!(occ[o + 3 + a] > pc + 0.002 && occ[o + a] < pc + REACH)) continue; }
        else if (!(occ[o + a] < pc - 0.002 && occ[o + 3 + a] > pc - REACH)) continue;
        if (occ[o + 3 + u] < u0 - REACH || occ[o + u] > u1 + REACH || occ[o + 3 + v] < v0 - REACH || occ[o + v] > v1 + REACH) continue;
        near.push(j);
      }
      var fine = (u1 - u0) * (v1 - v0) < 400 || near.length < 24;
      var cu = cutList(u0, u1, near, occ, u, fine), cv = cutList(v0, v1, near, occ, v, fine);
      var nu = cu.length, nv = cv.length;
      var isTop = a === 1 && sg > 0, col = isTop ? box.top : box.col, shade = (a === 1 && sg < 0) ? 0.72 : 1;
      N3[0] = 0; N3[1] = 0; N3[2] = 0; N3[a] = sg;
      var map = new Int32Array(nu * nv), gi, gj;
      for (k = 0; k < map.length; k++) map[k] = -1;
      for (gj = 0; gj < nv - 1; gj++) {
        for (gi = 0; gi < nu - 1; gi++) {
          // skip cells buried inside a neighbour
          P3[a] = pc + sg * 0.012; P3[u] = (cu[gi] + cu[gi + 1]) * 0.5; P3[v] = (cv[gj] + cv[gj + 1]) * 0.5;
          if (near.length && inside(P3[0], P3[1], P3[2])) continue;
          var id = [0, 0, 0, 0];
          for (k = 0; k < 4; k++) {
            var ci = gi + ((k === 1 || k === 2) ? 1 : 0), cj = gj + (k >= 2 ? 1 : 0), key = cj * nu + ci;
            if (map[key] < 0) {
              P3[a] = pc; P3[u] = cu[ci]; P3[v] = cv[cj];
              // ambient occlusion
              var hit = 0, s;
              if (near.length) {
                for (s = 0; s < AO_N; s++) {
                  var so = s * 4, rr = AO_S[so + 3];
                  S3[a] = pc + sg * (0.04 + AO_S[so + 2] * rr); S3[u] = cu[ci] + AO_S[so] * rr; S3[v] = cv[cj] + AO_S[so + 1] * rr;
                  if (inside(S3[0], S3[1], S3[2])) hit++;
                }
              }
              var ao = Math.max(0.36, 1 - 0.95 * Math.pow(hit / AO_N, 0.85));
              // local lights
              var lr = 0, lg = 0, lb = 0, ox = P3[0] + N3[0] * 0.06, oy = P3[1] + N3[1] * 0.06, oz = P3[2] + N3[2] * 0.06;
              for (s = 0; s < nl; s++) {
                var li = L[s], dx = li.x - ox, dy = li.y - oy, dz = li.z - oz, d2 = dx * dx + dy * dy + dz * dz;
                if (d2 >= li.rad * li.rad) continue;
                var d = Math.sqrt(d2) || 0.001, att = 1 - d2 / (li.rad * li.rad);
                var w = (dx * N3[0] + dy * N3[1] + dz * N3[2]) / d * 0.8 + 0.2;
                att = att * att * (w > 1 ? 1 : w);
                if (att < 0.012) continue;
                var reach = d - li.inner;
                if (reach > 0.05 && self.raycast(ox, oy, oz, dx / d, dy / d, dz / d, reach) >= 0) continue;
                lr += li.r * att; lg += li.g * att; lb += li.b * att;
              }
              map[key] = b.vb(P3[0], P3[1], P3[2], N3[0], N3[1], N3[2], col, isTop && box.topMat !== undefined ? box.topMat : box.mat, shade, lr * lk, lg * lk, lb * lk, ao);
            }
            id[k] = map[key];
          }
          if (sg > 0) b.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]);
          else b.idx.push(id[0], id[2], id[1], id[0], id[3], id[2]);
        }
      }
      if (b.n > 52000) { this.meshes.push(b.finish()); b = this.b = new G.MeshBuilder(true); }
    }
  }
};

/** Local light arriving at a point (no shadowing): used as ambient light for characters and props. */
World.prototype.probe = function (out, x, y, z) {
  var L = this.lights, r = 0, g = 0, b = 0, k = (this.env && this.env.bakeK) || 0.6;
  for (var i = 0; i < L.length; i++) {
    var l = L[i], dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, rr = l.rad * l.rad;
    if (d2 >= rr) continue;
    var a = 1 - d2 / rr; a = a * a * 0.6 * k;
    r += l.r * a; g += l.g * a; b += l.b * a;
  }
  out[0] = r; out[1] = g; out[2] = b;
  return out;
};

/* ------------------------------------------------------------- collisions */

World.prototype.hits = function (x0, y0, z0, x1, y1, z1) {
  var c = this.c, e = this.n * 6;
  for (var i = 0; i < e; i += 6) {
    if (x0 < c[i + 3] && x1 > c[i] && y0 < c[i + 4] && y1 > c[i + 1] && z0 < c[i + 5] && z1 > c[i + 2]) return true;
  }
  return false;
};

/** Fills this.tmp with collider offsets overlapping the box; returns how many. */
World.prototype.overlaps = function (x0, y0, z0, x1, y1, z1) {
  var c = this.c, e = this.n * 6, k = 0, t = this.tmp;
  for (var i = 0; i < e; i += 6) {
    if (x0 < c[i + 3] && x1 > c[i] && y0 < c[i + 4] && y1 > c[i + 1] && z0 < c[i + 5] && z1 > c[i + 2]) t[k++] = i;
  }
  return k;
};

/**
 * Ray cast against all colliders. Direction must be normalised.
 * Returns the hit distance, or -1 when nothing is hit within maxT. The surface normal is left in hitN.
 */
World.prototype.raycast = function (ox, oy, oz, dx, dy, dz, maxT) {
  var c = this.c, e = this.n * 6, best = maxT, bestAxis = -1;
  var ix = Math.abs(dx) > 1e-9 ? 1 / dx : 0, iy = Math.abs(dy) > 1e-9 ? 1 / dy : 0, iz = Math.abs(dz) > 1e-9 ? 1 / dz : 0;
  for (var i = 0; i < e; i += 6) {
    var tmin = 0, tmax = best, axis = -1, t1, t2, tt;
    if (ix) {
      t1 = (c[i] - ox) * ix; t2 = (c[i + 3] - ox) * ix;
      if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) { tmin = t1; axis = 0; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    } else if (ox < c[i] || ox > c[i + 3]) continue;
    if (iy) {
      t1 = (c[i + 1] - oy) * iy; t2 = (c[i + 4] - oy) * iy;
      if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) { tmin = t1; axis = 1; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    } else if (oy < c[i + 1] || oy > c[i + 4]) continue;
    if (iz) {
      t1 = (c[i + 2] - oz) * iz; t2 = (c[i + 5] - oz) * iz;
      if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) { tmin = t1; axis = 2; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    } else if (oz < c[i + 2] || oz > c[i + 5]) continue;
    if (axis >= 0 && tmin < best) { best = tmin; bestAxis = axis; }
  }
  if (bestAxis < 0) return -1;
  var n = this.hitN;
  n[0] = 0; n[1] = 0; n[2] = 0;
  if (bestAxis === 0) n[0] = dx > 0 ? -1 : 1; else if (bestAxis === 1) n[1] = dy > 0 ? -1 : 1; else n[2] = dz > 0 ? -1 : 1;
  return best;
};

/** True when nothing blocks the segment between the two points. */
World.prototype.clear = function (ax, ay, az, bx, by, bz) {
  var dx = bx - ax, dy = by - ay, dz = bz - az;
  var l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (l < 0.001) return true;
  return this.raycast(ax, ay, az, dx / l, dy / l, dz / l, l) < 0;
};

/** Height of the highest surface under a footprint that is not above `y + tol`; -1000 if none. */
World.prototype.groundY = function (x, y, z, r, tol) {
  var c = this.c, e = this.n * 6, best = -1000;
  var x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r, lim = y + (tol === undefined ? 0.05 : tol);
  for (var i = 0; i < e; i += 6) {
    if (x0 < c[i + 3] && x1 > c[i] && z0 < c[i + 5] && z1 > c[i + 2]) {
      var top = c[i + 4];
      if (top <= lim && top > best) best = top;
    }
  }
  return best;
};

/* ------------------------------------------------------------------- maps */

function envDay() {
  return {
    sunDir: [0.42, 0.8, 0.36], sunCol: [1.0, 0.92, 0.78], skyCol: [0.52, 0.6, 0.76], groundCol: [0.34, 0.32, 0.36],
    fogCol: [0.74, 0.85, 0.97], fogSun: [1.0, 0.95, 0.84], fogDensity: 0.00005, fogHeight: 0.12, fogMax: 0.9,
    zenith: [0.17, 0.4, 0.86], horizon: [0.76, 0.88, 0.98], below: [0.6, 0.72, 0.9],
    sunDisc: [1.0, 0.93, 0.76], cloudCol: [1, 1, 1], clouds: 0.9, stars: 0,
    bakeK: 0.5, grade: { sat: 1.12, contrast: 1.08, tint: [1.0, 0.995, 0.985], vignette: 0.26, grain: 0.018, bloom: 0.55 }
  };
}

function envSunset() {
  return {
    sunDir: [-0.62, 0.34, 0.5], sunCol: [1.15, 0.62, 0.34], skyCol: [0.5, 0.44, 0.62], groundCol: [0.36, 0.26, 0.26],
    fogCol: [0.98, 0.66, 0.5], fogSun: [1.0, 0.78, 0.46], fogDensity: 0.00009, fogHeight: 0.16, fogMax: 0.9,
    zenith: [0.2, 0.2, 0.52], horizon: [1.0, 0.62, 0.42], below: [0.72, 0.44, 0.46],
    sunDisc: [1.0, 0.72, 0.4], cloudCol: [1.0, 0.72, 0.62], clouds: 0.8, stars: 0.25,
    bakeK: 0.9, grade: { sat: 1.12, contrast: 1.08, tint: [1.03, 0.985, 0.95], vignette: 0.34, grain: 0.022, bloom: 1.0 }
  };
}

function envNight() {
  return {
    sunDir: [0.3, 0.74, -0.52], sunCol: [0.42, 0.5, 0.82], skyCol: [0.4, 0.42, 0.66], groundCol: [0.3, 0.24, 0.42],
    fogCol: [0.09, 0.08, 0.2], fogSun: [0.2, 0.2, 0.42], fogDensity: 0.00012, fogHeight: 0.2, fogMax: 0.88,
    zenith: [0.02, 0.02, 0.07], horizon: [0.16, 0.1, 0.32], below: [0.06, 0.05, 0.16],
    sunDisc: [0.75, 0.82, 1.0], cloudCol: [0.24, 0.2, 0.42], clouds: 0.5, stars: 1,
    bakeK: 2.2, grade: { sat: 1.16, contrast: 1.1, tint: [0.97, 0.99, 1.05], vignette: 0.4, grain: 0.026, bloom: 1.25 }
  };
}

var PI = Math.PI;

var BUILDERS = {
  /* -------- Crystal Court: bright plaza, side terraces, a singing shard in the middle -------- */
  court: function (w) {
    var FLOOR = 0xcfd5e1, WALL = 0xaab6cf, STONE = 0x9fadc8, DARK = 0x566791, ROCK = 0x7b849f;
    var CY = 0x6ff2ff, VI = 0xb69cff, A = 0x58a6ff, B = 0xff8163;
    w.env = envDay();
    w.shell(22, FLOOR, WALL, ROCK, { trim: 0x8fdcff });

    // centre: pedestal + shard monolith
    w.solid(0, 0, 0, 5.4, 0.5, 5.4, STONE, { top: 0xd8deea });
    w.block(0, 0.5, 0, 2.2, 7.5, 2.2);
    w.crystal(0, 0.5, 0, 1.25, 8.2, CY, { seg: 6 });
    w.crystal(0.95, 0.5, 0.75, 0.5, 3.4, VI, { seg: 5, twist: 0.4, light: false });
    w.crystal(-0.85, 0.5, -0.8, 0.55, 4.2, CY, { seg: 5, twist: 1.1, light: false });
    w.crystal(-0.9, 0.5, 0.9, 0.4, 2.4, VI, { seg: 5, twist: 2, light: false });
    w.crystal(0.9, 0.5, -0.9, 0.36, 2.0, CY, { seg: 5, twist: 2.6, light: false });

    for (var s = -1; s <= 1; s += 2) {
      // low cover around the centre
      w.solid(7.5 * s, 0, 0, 1, 1.2, 5, DARK, { top: 0x93a3c7 });
      w.solid(0, 0, 8.5 * s, 6, 1.2, 1, DARK, { top: 0x93a3c7 });
      // side terrace with stairs at both ends
      w.solid(15.5 * s, 0, 0, 7, 2.5, 13, STONE, { top: 0xdfe5f0, trim: s > 0 ? A : B });
      w.stairs(15.5 * s, 0, 11.5, 'z-', 4, 2.5, STONE);
      w.stairs(15.5 * s, 0, -11.5, 'z+', 4, 2.5, STONE);
      w.solid(12.6 * s, 2.5, 0, 0.6, 1.1, 5, DARK, { top: 0x93a3c7 });
      w.solid(18.4 * s, 2.5, 3.5 * s, 1.2, 1.3, 1.2, 0x8fa0c4);
      // jump pad up to the terrace
      w.pad(9.4 * s, 0, 5 * s, 5.6 * s, 12.2, 0);
      // lane pillars
      w.solid(7 * s, 0, -13 * s, 2, 4, 2, STONE, { trim: CY });
      w.solid(-7.5 * s, 0, -16 * s, 1.6, 1.4, 1.6, 0x9aa9c9);
      w.solid(-5.9 * s, 0, -16 * s, 1.4, 0.9, 1.4, 0xa9b6d2);
      // spawn cover wall
      w.solid(0, 0, 14.5 * s, 7, 1.3, 1, s > 0 ? 0x6f96d6 : 0xd98b78, { trim: s > 0 ? A : B });
      // corner crystal gardens
      w.solid(19.5 * s, 0, 19.5 * s, 3, 0.6, 3, STONE);
      w.crystal(19.5 * s, 0.6, 19.5 * s, 0.55, 3.6, s > 0 ? CY : VI, { solid: true });
      w.solid(-19.5 * s, 0, 19.5 * s, 3, 0.6, 3, STONE);
      w.crystal(-19.5 * s, 0.6, 19.5 * s, 0.5, 3.0, s > 0 ? VI : CY, { solid: true });
      // team floor stripes
      w.glow(0, 0.001, 21 * s, 14, 0.03, 0.25, s > 0 ? A : B);
    }
    w.spawn('a', 0, 19, 0).spawn('a', -3.2, 19.4, 0).spawn('a', 3.2, 19.4, 0);
    w.spawn('b', 0, -19, PI).spawn('b', 3.2, -19.4, PI).spawn('b', -3.2, -19.4, PI);

    // scenery outside the walls
    w.islet(-46, 6, -30, 6, ROCK, CY);
    w.islet(50, -4, 14, 8, ROCK, VI);
    w.islet(18, 12, -58, 7, ROCK, CY);
    w.islet(-38, -2, 44, 5, ROCK, VI);
    w.islet(60, 9, -44, 5, ROCK);
    for (var i = 0; i < 10; i++) {
      var a = i / 10 * PI * 2 + 0.3;
      w.crystal(Math.cos(a) * 31, -1.2, Math.sin(a) * 31, 0.7 + (i % 3) * 0.25, 3.5 + (i % 4), i % 2 ? CY : VI, { twist: i, light: i % 2 === 0 });
    }
    w.shots = [
      { p0: [30, 19, 30], p1: [16, 11, 34], t0: [0, 3, 0], t1: [0, 3, 0], dur: 2.6 },
      { p0: [-9, 1.6, 6], p1: [-5, 2.6, 13], t0: [0, 4.5, 0], t1: [0, 3.2, 0], dur: 2.2 }
    ];
  },

  /* -------- Sunset Foundry: cargo yard with a catwalk across the middle -------- */
  foundry: function (w) {
    var FLOOR = 0x7b7f8e, WALL = 0x5d6274, STEEL = 0x8e94a6, ROCK = 0x6b5f6c;
    var OR = 0xe2733c, TE = 0x2fa39b, YE = 0xe8b83f, NA = 0x3b5b8f, A = 0x58a6ff, B = 0xff8163, HAZ = 0xffc93f;
    w.env = envSunset();
    w.shell(22, FLOOR, WALL, ROCK, { trim: 0xffb066 });

    // central catwalk along X, reached by stairs at each end or the two launch pads
    w.solid(0, 2.7, 0, 22, 0.3, 3.4, STEEL, { top: 0xa9aebf });
    w.glow(0, 2.68, 1.72, 22, 0.06, 0.06, HAZ);
    w.glow(0, 2.68, -1.72, 22, 0.06, 0.06, HAZ);
    for (var s = -1; s <= 1; s += 2) {
      w.solid(6 * s, 0, 1.4, 0.45, 2.7, 0.45, 0x4c5163);
      w.solid(6 * s, 0, -1.4, 0.45, 2.7, 0.45, 0x4c5163);
      w.solid(12.5 * s, 0, 0, 3, 3, 3.4, STEEL, { top: 0xa9aebf });
      w.stairs(12.5 * s, 0, 7.7 * s, s > 0 ? 'z-' : 'z+', 3, 3, STEEL);
      // rails with a landing gap in the middle
      w.solid(7.2 * s, 3, 1.64, 7.6, 0.9, 0.12, 0x4c5163);
      w.solid(7.2 * s, 3, -1.64, 7.6, 0.9, 0.12, 0x4c5163);
      w.pad(0, 0, 7.2 * s, 0, 13.2, -7 * s);

      // containers
      w.solid(6 * s, 0, 12.4 * s, 6, 2.6, 2.6, OR, { top: 0xf08a55 });
      w.solid(-8 * s, 0, 9.5 * s, 2.6, 2.6, 6, TE, { top: 0x47bdb4 });
      w.solid(17.2 * s, 0, 11 * s, 2.6, 2.6, 6, YE, { top: 0xf5cc62 });
      w.solid(17.2 * s, 2.6, 12 * s, 2.6, 2.6, 4, NA, { top: 0x4d71ab });
      w.solid(-17.3 * s, 0, 3.6 * s, 6, 2.6, 2.6, NA, { top: 0x4d71ab });
      // crate steps up to the teal container
      w.solid(-8 * s, 0, 14.8 * s, 1.5, 1, 1.5, 0xb88a52, { top: 0xd3a468 });
      w.solid(-8 * s, 0, 13.3 * s, 1.5, 2, 1.5, 0xa97c47, { top: 0xc6975c });
      // loose crates and barrels for cover
      w.solid(3.2 * s, 0, 4.6 * s, 1.5, 1.2, 1.5, 0xb88a52, { top: 0xd3a468 });
      w.solid(-3.4 * s, 0, 5.2 * s, 1.2, 1.2, 1.2, 0xa97c47, { top: 0xc6975c });
      w.solid(-13 * s, 0, 16.5 * s, 1.5, 1.4, 1.5, 0xb88a52, { top: 0xd3a468 });
      w.block(11.5 * s, 0, 17 * s, 0.9, 1.3, 0.9);
      w.b.cyl(11.5 * s, 0.65, 17 * s, 0.45, 1.3, 10, M.hex(OR), { top: M.hex(0xf08a55) });
      w.block(12.5 * s, 0, 16.2 * s, 0.9, 1.3, 0.9);
      w.b.cyl(12.5 * s, 0.65, 16.2 * s, 0.45, 1.3, 10, M.hex(TE), { top: M.hex(0x47bdb4) });
      // spawn cover
      w.solid(0, 0, 15.6 * s, 3.4, 1.3, 0.8, s > 0 ? 0x6e8fc4 : 0xc48a7c, { trim: s > 0 ? A : B });
      // hazard floor markings + team stripe
      w.glow(0, 0.001, 21 * s, 14, 0.03, 0.25, s > 0 ? A : B);
      w.glow(0, 0.001, 9.2 * s, 2.6, 0.02, 0.12, HAZ);
      // light masts
      w.solid(20.6 * s, 0, -20.6 * s, 0.5, 6.5, 0.5, 0x4c5163);
      w.glow(20.6 * s, 6.5, -20.6 * s, 0.9, 0.3, 0.9, 0xffd9a0);
      w.glowLights.push({ x: 20.6 * s, y: 6.6, z: -20.6 * s, col: [1, 0.8, 0.5], size: 5 });
    }
    w.spawn('a', 0, 19.2, 0).spawn('a', -3.4, 19.4, 0).spawn('a', 3.4, 19.4, 0);
    w.spawn('b', 0, -19.2, PI).spawn('b', 3.4, -19.4, PI).spawn('b', -3.4, -19.4, PI);

    w.islet(-52, 2, -20, 7, ROCK, 0xffb066);
    w.islet(44, -5, 40, 9, ROCK, 0xff8fb5);
    w.islet(30, 10, -56, 6, ROCK);
    w.islet(-40, 8, 50, 6, ROCK, 0xffb066);
    // distant crane silhouettes
    w.deco(-34, -2, -34, 1.2, 22, 1.2, 0x3d3550);
    w.deco(-28, 18.5, -34, 14, 1, 1.2, 0x3d3550);
    w.deco(36, -2, -30, 1.2, 18, 1.2, 0x3d3550);
    w.deco(31, 14.5, -30, 12, 1, 1.2, 0x3d3550);
    w.shots = [
      { p0: [-32, 14, 26], p1: [-22, 9, 34], t0: [0, 2.5, 0], t1: [2, 2.5, 0], dur: 2.6 },
      { p0: [9, 4.6, 2.5], p1: [2, 4.2, 4.5], t0: [-6, 2.2, -4], t1: [-10, 2, -8], dur: 2.2 }
    ];
  },

  /* -------- Neon Hollow: midnight arena around a tower you can only reach by launch pad -------- */
  hollow: function (w) {
    var FLOOR = 0x2a2f4d, WALL = 0x343a60, SLAB = 0x3d446e, ROCK = 0x2a2540;
    var CY = 0x35f0ff, MG = 0xff3fa4, LI = 0xb6ff3f, A = 0x58a6ff, B = 0xff8163;
    w.env = envNight();
    w.shell(22, FLOOR, WALL, ROCK, { trim: CY });

    // central tower
    w.solid(0, 0, 0, 7, 3.2, 7, SLAB, { top: 0x4c5488, trim: MG });
    w.crystal(0, 3.2, 0, 0.5, 3.0, MG, { seg: 6, solid: true });
    for (var q = 0; q < 4; q++) {
      var qx = q < 2 ? 1 : -1, qz = q % 2 ? 1 : -1;
      w.solid(2.95 * qx, 3.2, 2.95 * qz, 1.1, 1.0, 1.1, 0x4c5488, { trim: CY });
    }
    w.pad(6.3, 0, 0, -4.7, 13.4, 0).pad(-6.3, 0, 0, 4.7, 13.4, 0).pad(0, 0, 6.3, 0, 13.4, -4.7).pad(0, 0, -6.3, 0, 13.4, 4.7);

    for (var s = -1; s <= 1; s += 2) {
      // L-shaped walls in each quadrant
      w.solid(11 * s, 0, 10.5 * s, 6, 3, 1, SLAB, { trim: CY });
      w.solid(13.5 * s, 0, 12.5 * s, 1, 3, 3, SLAB, { trim: CY });
      w.solid(-11 * s, 0, 10.5 * s, 6, 3, 1, SLAB, { trim: MG });
      w.solid(-13.5 * s, 0, 8.5 * s, 1, 3, 3, SLAB, { trim: MG });
      // lane cover
      w.solid(13.5 * s, 0, 0, 1, 1.2, 6, 0x4c5488, { trim: LI, trimH: 0.05 });
      w.solid(0, 0, 14 * s, 6, 1.2, 1, 0x4c5488, { trim: LI, trimH: 0.05 });
      w.solid(5.5 * s, 0, -17.5 * s, 1.6, 1.6, 1.6, 0x444b7a, { trim: s > 0 ? B : A, trimH: 0.05 });
      w.solid(-18 * s, 0, 4 * s, 1.6, 2.4, 1.6, 0x444b7a, { trim: CY, trimH: 0.05 });
      // glow pylons in the corners
      w.solid(18.5 * s, 0, 18.5 * s, 1.1, 5, 1.1, 0x23284a);
      w.glow(18.5 * s, 5, 18.5 * s, 1.3, 0.5, 1.3, CY);
      w.solid(-18.5 * s, 0, 18.5 * s, 1.1, 5, 1.1, 0x23284a);
      w.glow(-18.5 * s, 5, 18.5 * s, 1.3, 0.5, 1.3, MG);
      w.glowLights.push({ x: 18.5 * s, y: 5.3, z: 18.5 * s, col: M.hex(CY), size: 6 });
      w.glowLights.push({ x: -18.5 * s, y: 5.3, z: 18.5 * s, col: M.hex(MG), size: 6 });
      // floor light rails
      w.glow(0, 0.001, 21 * s, 14, 0.03, 0.25, s > 0 ? A : B);
      w.glow(9.5 * s, 0.001, 0, 0.14, 0.02, 12, CY);
      w.glow(0, 0.001, 9.8 * s, 12, 0.02, 0.14, MG);
    }
    w.spawn('a', 0, 19.2, 0).spawn('a', -3.4, 19.4, 0).spawn('a', 3.4, 19.4, 0);
    w.spawn('b', 0, -19.2, PI).spawn('b', 3.4, -19.4, PI).spawn('b', -3.4, -19.4, PI);

    w.islet(-48, 4, -26, 7, ROCK, CY);
    w.islet(46, -6, 30, 9, ROCK, MG);
    w.islet(10, 14, -60, 7, ROCK, LI);
    w.islet(-36, 10, 48, 6, ROCK, MG);
    w.islet(62, 12, -30, 5, ROCK, CY);
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * PI * 2;
      w.crystal(Math.cos(a) * 31, -1.2, Math.sin(a) * 31, 0.6 + (i % 3) * 0.2, 3 + (i % 4), [CY, MG, LI][i % 3], { twist: i, light: i % 3 === 0 });
    }
    w.shots = [
      { p0: [28, 16, -28], p1: [32, 10, -12], t0: [0, 3, 0], t1: [0, 3, 0], dur: 2.6 },
      { p0: [-4, 5.4, 12], p1: [4, 4.6, 10], t0: [0, 3.6, 0], t1: [0, 3.6, 0], dur: 2.2 }
    ];
  },

  /* -------- Lobby: a small floating stage for the menu scene -------- */
  lobby: function (w) {
    var ROCK = 0x7f88a6, CY = 0x6ff2ff, VI = 0xb69cff;
    w.env = envDay();
    w.env.fogDensity = 0.00028;
    w.half = 9;
    w.solid(0, -1, 0, 18, 1, 18, 0xd9dfea, { mat: TILE });
    w.b.cyl(0, -8, 0, 1.5, 13, 9, M.scaleColor(M.hex(ROCK), 0.72), { r1: 12.4, flat: true, ao: 0.55 });
    w.b.box(0, -1.5, 0, 19.4, 1, 19.4, M.scaleColor(M.hex(ROCK), 1.15));
    w.crystal(-5.2, 0, -4.6, 0.7, 4.6, CY, { seg: 6 });
    w.crystal(-6.2, 0, -3.2, 0.4, 2.4, VI, { seg: 5, twist: 1, light: false });
    w.crystal(5.6, 0, -5.2, 0.55, 3.6, VI, { seg: 6, twist: 0.6 });
    w.crystal(6.5, 0, -3.9, 0.34, 1.9, CY, { seg: 5, twist: 2, light: false });
    w.crystal(-3.6, 0, -6.6, 0.4, 2.8, CY, { seg: 5, twist: 2.4, light: false });
    w.solid(-6, 0, 3, 1.4, 1.1, 1.4, 0xb4bfd4);
    w.solid(6.4, 0, 2, 1.8, 0.7, 1.8, 0xb4bfd4);
    w.islet(-30, 3, -34, 6, ROCK, CY);
    w.islet(28, -3, -40, 8, ROCK, VI);
    w.islet(44, 8, -12, 5, ROCK, CY);
    w.islet(-46, -4, -8, 6, ROCK);
    w.spawn('a', 0, 0, 0);
    w.center = [0, 1, 0];
    w.radius = 15;
  }
};

function buildMap(id) {
  var w = new World();
  w.name = id;
  (BUILDERS[id] || BUILDERS.court)(w);
  return w.finish();
}

module.exports = { World: World, buildMap: buildMap };
