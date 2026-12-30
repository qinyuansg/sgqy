'use strict';
/**
 * World: the solid geometry of a court (blueprints in maps.js) and every question asked about it.
 * Solids are boxes and upright cylinders with a surface code and a role. Some only stop people (the edge
 * of the court), some only block sight (hanging cloth). A 2 m grid keeps ray casts and body moves cheap.
 */
var MAPS = require('./maps');
var Greybox = require('./greybox');

/* solid flags; the `ignore` argument of raycast is a mask of the first two */
var PLAYER = 1;     // stops people only
var SOFT = 2;       // blocks sight only
var SLIP = 4;       // nobody can climb or stand on it
var SLIPPERY = { vat: 1, lid: 1, lantern: 1, trunk: 1, pole: 1, column: 1, burner: 1, stele: 1, gate: 1, wall: 1, bell: 1, wheel: 1, frame: 1, bounds: 1 };

var CELL = 2, GX = 18, GZ = 20, X0 = -18, Z0 = -20, X1 = X0 + GX * CELL, Z1 = Z0 + GZ * CELL;
var EPS = 1e-6, NONE = -1000;

function World(name, spec) {
  var list = spec.solids, n = list.length, i, s, c, x, z;
  this.name = name;
  this.spec = spec;
  this.half = spec.half;
  this.n = n;
  this.x0 = new Float64Array(n); this.y0 = new Float64Array(n); this.z0 = new Float64Array(n);
  this.x1 = new Float64Array(n); this.y1 = new Float64Array(n); this.z1 = new Float64Array(n);
  this.r = new Float64Array(n);              // radius of a cylinder, 0 for a box
  this.cx = new Float64Array(n); this.cz = new Float64Array(n);
  this.flag = new Uint8Array(n);
  this.surf = []; this.role = []; this.id = [];
  this.cells = [];
  for (i = 0; i < GX * GZ; i++) this.cells.push([]);
  for (i = 0; i < n; i++) {
    s = list[i];
    if (s.k === 'cyl') {
      this.r[i] = s.r; this.cx[i] = s.x; this.cz[i] = s.z;
      this.x0[i] = s.x - s.r; this.x1[i] = s.x + s.r; this.z0[i] = s.z - s.r; this.z1[i] = s.z + s.r;
      this.y0[i] = s.y0; this.y1[i] = s.y1;
    } else {
      this.x0[i] = s.min[0]; this.y0[i] = s.min[1]; this.z0[i] = s.min[2];
      this.x1[i] = s.max[0]; this.y1[i] = s.max[1]; this.z1[i] = s.max[2];
      this.cx[i] = (s.min[0] + s.max[0]) / 2; this.cz[i] = (s.min[2] + s.max[2]) / 2;
    }
    this.flag[i] = (s.player ? PLAYER : 0) | (s.soft ? SOFT : 0) | (SLIPPERY[s.role] ? SLIP : 0);
    this.surf.push(s.surf); this.role.push(s.role); this.id.push(s.id || '');
    for (z = cellZ(this.z0[i]); z <= cellZ(this.z1[i]); z++) for (x = cellX(this.x0[i]); x <= cellX(this.x1[i]); x++) this.cells[z * GX + x].push(i);
  }
  this.mark = new Int32Array(n); this.stamp = 0;
  this.tmp = new Int32Array(n);
  this.water = spec.water || [];
  this.sounds = spec.sounds || [];
  this.perches = spec.perches || [];
  this.dyn = spec.dyn || [];
  this.spawns = { a: [], b: [] };
  for (var t in this.spawns) {
    c = spec.spawns[t];
    for (i = 0; i < c.length; i++) this.spawns[t].push({ x: c[i][0], y: c[i][1], z: c[i][2], yaw: c[i][3] });
  }
  var look = Greybox.LOOK[name] || Greybox.LOOK.court;
  this.env = look.env();
  this.shots = look.shots;                   // camera moves of the intro
  this.meshes = Greybox.court(this);         // plain shapes for the fallback renderer
  this.center = [0, 1, 0];
  this.radius = spec.radius || 22;
  this.lights = []; this.glowLights = []; this.pads = [];
  /* results of the last query */
  this.hitN = [0, 1, 0]; this.hitI = -1;     // raycast: normal and index of the solid
  this.supI = -1;                            // support: index of the solid underfoot
  this.wall = -1; this.wx = 0; this.wz = 0;  // moveBody: the wall that stopped the body most, and its normal
  this._nx = 0; this._nz = 0;
}

/* written so that even a coordinate that is not a number ends up in some cell */
function cellX(x) { var c = Math.floor((x - X0) / CELL); return c > 0 ? (c < GX ? c : GX - 1) : 0; }
function cellZ(z) { var c = Math.floor((z - Z0) / CELL); return c > 0 ? (c < GZ ? c : GZ - 1) : 0; }

World.PLAYER = PLAYER; World.SOFT = SOFT; World.SLIP = SLIP; World.NONE = NONE;

/* ---------------------------------------------------------------- rays */

/**
 * First solid along a normalised direction within maxT: returns the distance or -1, leaves the surface normal in
 * hitN and the solid in hitI. Solids that contain the origin are skipped.
 * ignore: flags that do not count. Default PLAYER | SOFT = what stops a projectile; PLAYER = what blocks sight;
 * SOFT = what stops a person or the camera.
 */
World.prototype.raycast = function (ox, oy, oz, dx, dy, dz, maxT, ignore) {
  if (ignore === undefined) ignore = PLAYER | SOFT;
  var best = maxT, hit = -1, nx = 0, ny = 0, nz = 0, t0 = 0, t1 = maxT, a, b, s, i, k;
  var ix = Math.abs(dx) > 1e-9 ? 1 / dx : 0, iy = Math.abs(dy) > 1e-9 ? 1 / dy : 0, iz = Math.abs(dz) > 1e-9 ? 1 / dz : 0;
  // the stretch of the ray that lies over the grid
  if (ix) { a = (X0 - ox) * ix; b = (X1 - ox) * ix; if (a > b) { s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (ox < X0 || ox > X1) return -1;
  if (iz) { a = (Z0 - oz) * iz; b = (Z1 - oz) * iz; if (a > b) { s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (oz < Z0 || oz > Z1) return -1;
  if (t0 > t1) return -1;
  var gx = cellX(ox + dx * t0), gz = cellZ(oz + dz * t0), sx = ix > 0 ? 1 : -1, sz = iz > 0 ? 1 : -1;
  var tx = ix ? (X0 + (gx + (ix > 0 ? 1 : 0)) * CELL - ox) * ix : 1e9, tz = iz ? (Z0 + (gz + (iz > 0 ? 1 : 0)) * CELL - oz) * iz : 1e9;
  var stepX = ix ? CELL * Math.abs(ix) : 1e9, stepZ = iz ? CELL * Math.abs(iz) : 1e9;
  var id = ++this.stamp, mark = this.mark, flag = this.flag, X = this.x0, Y = this.y0, Z = this.z0, XX = this.x1, YY = this.y1, ZZ = this.z1, R = this.r;
  for (;;) {
    var cell = this.cells[gz * GX + gx];
    for (k = 0; k < cell.length; k++) {
      i = cell[k];
      if (mark[i] === id || (flag[i] & ignore)) continue;
      mark[i] = id;
      var tmin = 0, tmax = best, ax = 0, p, q;
      if (iy) {
        p = (Y[i] - oy) * iy; q = (YY[i] - oy) * iy; if (p > q) { s = p; p = q; q = s; }
        if (p > tmin) { tmin = p; ax = 2; } if (q < tmax) tmax = q;
        if (tmin > tmax) continue;
      } else if (oy < Y[i] || oy > YY[i]) continue;
      if (R[i] > 0) {                                      // upright cylinder: a circle seen from above
        var ex = ox - this.cx[i], ez = oz - this.cz[i], A = dx * dx + dz * dz, C = ex * ex + ez * ez - R[i] * R[i];
        if (A > 1e-12) {
          var B = ex * dx + ez * dz, D = B * B - A * C;
          if (D <= 0) continue;
          D = Math.sqrt(D); p = (-B - D) / A; q = (-B + D) / A;
          if (p > tmin) { tmin = p; ax = 4; } if (q < tmax) tmax = q;
          if (tmin > tmax) continue;
        } else if (C > 0) continue;
      } else {
        if (ix) {
          p = (X[i] - ox) * ix; q = (XX[i] - ox) * ix; if (p > q) { s = p; p = q; q = s; }
          if (p > tmin) { tmin = p; ax = 1; } if (q < tmax) tmax = q;
          if (tmin > tmax) continue;
        } else if (ox < X[i] || ox > XX[i]) continue;
        if (iz) {
          p = (Z[i] - oz) * iz; q = (ZZ[i] - oz) * iz; if (p > q) { s = p; p = q; q = s; }
          if (p > tmin) { tmin = p; ax = 3; } if (q < tmax) tmax = q;
          if (tmin > tmax) continue;
        } else if (oz < Z[i] || oz > ZZ[i]) continue;
      }
      if (!ax || tmin >= best) continue;
      best = tmin; hit = i; nx = 0; ny = 0; nz = 0;
      if (ax === 1) nx = -sx; else if (ax === 2) ny = dy > 0 ? -1 : 1; else if (ax === 3) nz = -sz;
      else { nx = (ox + dx * tmin - this.cx[i]) / R[i]; nz = (oz + dz * tmin - this.cz[i]) / R[i]; }
    }
    s = tx < tz ? tx : tz;
    if (s >= best || s > t1) break;
    if (tx < tz) { gx += sx; tx += stepX; if (gx < 0 || gx >= GX) break; } else { gz += sz; tz += stepZ; if (gz < 0 || gz >= GZ) break; }
  }
  this.hitI = hit;
  if (hit < 0) return -1;
  var n = this.hitN; n[0] = nx; n[1] = ny; n[2] = nz;
  return best;
};

/** Can a point be seen from another? Cloth hides, the invisible edge of the court does not. */
World.prototype.clear = function (ax, ay, az, bx, by, bz) { return this._line(ax, ay, az, bx, by, bz, PLAYER); };
/** Can a projectile or a blast get from one point to the other? Cloth does not stop them. */
World.prototype.open = function (ax, ay, az, bx, by, bz) { return this._line(ax, ay, az, bx, by, bz, PLAYER | SOFT); };

World.prototype._line = function (ax, ay, az, bx, by, bz, ignore) {
  var dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return l < 0.001 || this.raycast(ax, ay, az, dx / l, dy / l, dz / l, l, ignore) < 0;
};

/* -------------------------------------------------------------- bodies */

/** Depth of an upright cylinder (x, z, r) inside solid i seen from above, 0 when apart. Normal in _nx, _nz. */
World.prototype._pen = function (i, x, z, r) {
  var dx, dz, d, d2;
  if (this.r[i] > 0) {
    dx = x - this.cx[i]; dz = z - this.cz[i]; d = r + this.r[i]; d2 = dx * dx + dz * dz;
    if (d2 >= d * d) return 0;
    d2 = Math.sqrt(d2);
    if (d2 < EPS) { this._nx = 1; this._nz = 0; } else { this._nx = dx / d2; this._nz = dz / d2; }
    return d - d2;
  }
  var qx = x < this.x0[i] ? this.x0[i] : (x > this.x1[i] ? this.x1[i] : x), qz = z < this.z0[i] ? this.z0[i] : (z > this.z1[i] ? this.z1[i] : z);
  dx = x - qx; dz = z - qz; d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return 0;
  if (d2 > EPS * EPS) { d = Math.sqrt(d2); this._nx = dx / d; this._nz = dz / d; return r - d; }
  // the centre is inside: leave through the nearest side
  var a = x - this.x0[i], b = this.x1[i] - x, c = z - this.z0[i], e = this.z1[i] - z;
  this._nx = 0; this._nz = 0;
  d = Math.min(a, b, c, e);
  if (d === a) this._nx = -1; else if (d === b) this._nx = 1; else if (d === c) this._nz = -1; else this._nz = 1;
  return d + r;
};

/** Collect the solids over a rectangle into tmp (cloth left out); returns how many. */
World.prototype._gather = function (x0, z0, x1, z1) {
  var id = ++this.stamp, n = 0, t = this.tmp, mark = this.mark, gx0 = cellX(x0), gx1 = cellX(x1), gz1 = cellZ(z1);
  for (var gz = cellZ(z0); gz <= gz1; gz++) {
    for (var gx = gx0; gx <= gx1; gx++) {
      var c = this.cells[gz * GX + gx];
      for (var k = 0; k < c.length; k++) {
        var i = c[k];
        if (mark[i] === id) continue;
        mark[i] = id;
        if (!(this.flag[i] & SOFT) && x0 < this.x1[i] && x1 > this.x0[i] && z0 < this.z1[i] && z1 > this.z0[i]) t[n++] = i;
      }
    }
  }
  return n;
};

/** Height of the highest solid under a round footprint that is not above `lim`; NONE if there is nothing. Sets supI. */
World.prototype.support = function (x, z, r, lim) { return this._support(x, z, r, lim, this._gather(x - r, z - r, x + r, z + r)); };

/** slip: slippery solids count only up to this height; nobody steps up onto them. */
World.prototype._support = function (x, z, r, lim, n, slip) {
  var best = NONE, t = this.tmp;
  this.supI = -1;
  for (var k = 0; k < n; k++) {
    var i = t[k], top = this.y1[i];
    if (top <= lim + EPS && top > best && !(top > slip + EPS && (this.flag[i] & SLIP)) && this._pen(i, x, z, r) > 0) { best = top; this.supI = i; }
  }
  return best;
};

/**
 * The way down for a body of radius r on the slippery top of solid i: out[0], out[1] = direction. Neighbours of the same
 * height push as well, so that nobody is handed to and fro between two vats.
 */
World.prototype.off = function (i, x, z, r, out) {
  var n = this._gather(x - r, z - r, x + r, z + r), t = this.tmp, dx = x - this.cx[i], dz = z - this.cz[i], l = Math.sqrt(dx * dx + dz * dz);
  // exactly between two of them, or on the middle of one: go across
  var ax = l > 0.001 ? -dz / l : 1, az = l > 0.001 ? dx / l : 0;
  out[0] = out[1] = 0;
  for (var k = 0; k < n; k++) {
    var s = t[k];
    if (!(this.flag[s] & SLIP) || Math.abs(this.y1[s] - this.y1[i]) > 0.05 || !(this._pen(s, x, z, r) > 0)) continue;
    dx = x - this.cx[s]; dz = z - this.cz[s];
    if (!this.r[s]) { if (this.x1[s] - this.cx[s] - Math.abs(dx) < this.z1[s] - this.cz[s] - Math.abs(dz)) dz = 0; else dx = 0; }       // over the nearest side of a box
    l = Math.sqrt(dx * dx + dz * dz);
    if (l > 0.001) { out[0] += dx / l; out[1] += dz / l; }
  }
  l = Math.sqrt(out[0] * out[0] + out[1] * out[1]);
  if (l > 0.02) { out[0] /= l; out[1] /= l; } else { out[0] = ax; out[1] = az; }
};

/** Is there room for an upright cylinder between the heights y0 and y1? */
World.prototype.free = function (x, z, r, y0, y1) { return this._free(x, z, r, y0, y1, this._gather(x - r, z - r, x + r, z + r)); };

World.prototype._free = function (x, z, r, y0, y1, n) {
  for (var k = 0; k < n; k++) {
    var i = this.tmp[k];
    if (this.y1[i] > y0 + EPS && this.y0[i] < y1 - EPS && this._pen(i, x, z, r) > EPS) return false;
  }
  return true;
};

/** Height of the lowest thing above a body that starts below y + h; big number when the sky is open. */
World.prototype.ceiling = function (x, z, r, y) {
  var n = this._gather(x - r, z - r, x + r, z + r), best = 1e9;
  for (var k = 0; k < n; k++) {
    var i = this.tmp[k];
    if (this.y0[i] >= y - EPS && this.y0[i] < best && this._pen(i, x, z, r) > EPS) best = this.y0[i];
  }
  return best;
};

/**
 * Move a body {x, y, z, h, vx, vz} of radius r sideways. It slides along walls and round columns, loses the speed
 * that went into them, and climbs whatever is not higher than `step`, slippery things excepted. Returns the height climbed.
 */
World.prototype.moveBody = function (b, r, dx, dz, step) {
  var len = Math.sqrt(dx * dx + dz * dz), n = Math.ceil(len / 0.1) || 1, pad = r + 0.02, y = b.y, k, i, it, s, pen;
  var m = this._gather(Math.min(b.x, b.x + dx) - pad, Math.min(b.z, b.z + dz) - pad, Math.max(b.x, b.x + dx) + pad, Math.max(b.z, b.z + dz) + pad);
  var t = this.tmp, worst = -EPS, x, z;
  this.wall = -1;
  dx /= n; dz /= n;
  for (k = 0; k < n; k++) {
    var gx = dx, gz = dz;
    x = b.x; z = b.z;
    b.x += dx; b.z += dz;
    for (it = 0; it < 6; it++) {
      // the deepest wall first: seams between neighbouring boxes can never catch the body
      var deep = EPS, wall = -1, nx = 0, nz = 0;
      for (i = 0; i < m; i++) {
        s = t[i];
        if (this.y1[s] <= b.y + (this.flag[s] & SLIP ? 0 : step) + EPS || this.y0[s] >= b.y + b.h - EPS) continue;
        pen = this._pen(s, b.x, b.z, r);
        if (pen > deep) { deep = pen; wall = s; nx = this._nx; nz = this._nz; }
      }
      if (wall < 0) break;
      b.x += nx * deep; b.z += nz * deep;
      var vn = b.vx * nx + b.vz * nz, dn = dx * nx + dz * nz;
      if (vn < 0) { b.vx -= vn * nx; b.vz -= vn * nz; }
      if (dn < 0) {
        if (dn < worst) { worst = dn; this.wall = wall; this.wx = nx; this.wz = nz; }
        dx -= dn * nx; dz -= dn * nz;
      }
    }
    // wedged between walls: it stays where it is instead of being thrown back
    if (it === 6 || (it > 1 && (b.x - x) * gx + (b.z - z) * gz < 0 && this._free(x, z, r, b.y, b.y + b.h, m))) { b.x = x; b.z = z; b.vx = 0; b.vz = 0; break; }
    if (step > 0) {
      var g = this._support(b.x, b.z, r - 0.01, b.y + step, m, b.y);
      if (g > b.y + EPS) {
        if (this._free(b.x, b.z, r - 0.01, g + 0.01, g + b.h, m)) b.y = g;
        else { b.x = x; b.z = z; b.vx = 0; b.vz = 0; break; }           // no head room up there
      }
    }
  }
  return b.y - y;
};

/** Box overlap test (cylinders included), cloth ignored. */
World.prototype.hits = function (x0, y0, z0, x1, y1, z1) {
  var n = this._gather(x0, z0, x1, z1);
  for (var k = 0; k < n; k++) {
    var i = this.tmp[k];
    if (y0 >= this.y1[i] || y1 <= this.y0[i]) continue;
    if (!this.r[i]) return true;
    var dx = this.cx[i] < x0 ? x0 - this.cx[i] : (this.cx[i] > x1 ? this.cx[i] - x1 : 0), dz = this.cz[i] < z0 ? z0 - this.cz[i] : (this.cz[i] > z1 ? this.cz[i] - z1 : 0);
    if (dx * dx + dz * dz < this.r[i] * this.r[i]) return true;
  }
  return false;
};

/* --------------------------------------------------------------- water */

/** The water volume under (x, z), or null. Bridges do not matter here: compare heights. */
World.prototype.waterAt = function (x, z) {
  for (var i = 0; i < this.water.length; i++) {
    var w = this.water[i];
    if (x > w.min[0] && x < w.max[0] && z > w.min[1] && z < w.max[1]) return w;
  }
  return null;
};

/** How deep a point is under water, in metres (0 = dry). */
World.prototype.depth = function (x, y, z) {
  var w = this.waterAt(x, z);
  return w && y < w.y ? w.y - y : 0;
};

/** Local light for characters in the fallback renderer: none, the environment light is enough. */
World.prototype.probe = function (out) { out[0] = 0; out[1] = 0; out[2] = 0; return out; };

/* -------------------------------------------------------------- lobby */

/** The stage behind the menus: a lacquered floor between two posts and a folding screen. */
var LOBBY = {
  half: [9, 9], radius: 12, spawns: { a: [[0, 0, 0, 0]], b: [] },
  solids: [
    { k: 'box', min: [-9, -0.6, -9], max: [9, 0, 9], surf: 'wood', role: 'floor' },
    { k: 'box', min: [-3.4, 0, -4.3], max: [3.4, 2.3, -4.2], surf: 'paper', role: 'wall' },
    { k: 'box', min: [-3.6, 2.3, -4.36], max: [3.6, 2.46, -4.14], surf: 'wood', role: 'wall' },
    { k: 'cyl', x: -3.5, z: -4.25, r: 0.14, y0: 0, y1: 3.2, surf: 'wood', role: 'column' },
    { k: 'cyl', x: 3.5, z: -4.25, r: 0.14, y0: 0, y1: 3.2, surf: 'wood', role: 'column' },
    { k: 'cyl', x: -5.4, z: -2.6, r: 0.32, y0: 0, y1: 1.9, surf: 'stone', role: 'lantern' },
    { k: 'cyl', x: 5.4, z: -2.6, r: 0.32, y0: 0, y1: 1.9, surf: 'stone', role: 'lantern' }
  ]
};

function buildMap(id) { return new World(id, id === 'lobby' ? LOBBY : (MAPS[id] || MAPS.court)); }

module.exports = { World: World, buildMap: buildMap };
