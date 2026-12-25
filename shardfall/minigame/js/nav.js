'use strict';
/**
 * Navigation grid for the AI, generated automatically from the world's colliders.
 * Nodes sit on every standable surface (1 m grid, multiple levels). Edges:
 *   0 walk (incl. stairs)   1 drop down   2 jump up   3 launch pad
 */
var STEP = 0.55, R = 0.3, H = 1.75, C0 = 0.58;
var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function Nav(world) {
  this.w = world;
  var half = world.half;
  this.x0 = -half; this.z0 = -half;
  this.nx = Math.round(half * 2); this.nz = Math.round(half * 2);
  this.cols = [];
  this.px = []; this.py = []; this.pz = [];
  this.edges = [];
  this.count = 0;
  this._build();
  var n = this.count;
  this.g = new Float32Array(n);
  this.f = new Float32Array(n);
  this.came = new Int32Array(n);
  this.mark = new Int32Array(n);
  this.closed = new Int32Array(n);
  this.heap = new Int32Array(n * 4 + 16);
  this.searchId = 0;
  this.bfsMark = new Int32Array(n);
  this.bfsId = 0;
  this.queue = new Int32Array(n + 1);
  this.depth = new Int32Array(n);
}

Nav.prototype._col = function (cx, cz) {
  if (cx < 0 || cz < 0 || cx >= this.nx || cz >= this.nz) return null;
  return this.cols[cz * this.nx + cx];
};

Nav.prototype._build = function () {
  var w = this.w, c = w.c, e = w.n * 6, nx = this.nx, nz = this.nz;
  var cx, cz, i, j, k, tops = [];
  for (cz = 0; cz < nz; cz++) {
    for (cx = 0; cx < nx; cx++) {
      var x = this.x0 + cx + 0.5, z = this.z0 + cz + 0.5;
      tops.length = 0;
      for (i = 0; i < e; i += 6) {
        if (x > c[i] && x < c[i + 3] && z > c[i + 2] && z < c[i + 5]) {
          var top = c[i + 4];
          if (top > -0.01 && top < 14) tops.push(top);
        }
      }
      tops.sort(function (a, b) { return a - b; });
      var list = [];
      for (j = 0; j < tops.length; j++) {
        var y = tops[j];
        if (j > 0 && Math.abs(y - tops[j - 1]) < 0.01) continue;
        var superseded = false;
        for (k = j + 1; k < tops.length; k++) if (tops[k] > y + 0.01 && tops[k] <= y + STEP) { superseded = true; break; }
        if (superseded) continue;
        if (w.hits(x - R, y + C0, z - R, x + R, y + H, z + R)) continue;
        var id = this.count++;
        this.px.push(x); this.py.push(y); this.pz.push(z);
        this.edges.push([]);
        list.push(id);
      }
      this.cols.push(list);
    }
  }
  // edges
  for (cz = 0; cz < nz; cz++) {
    for (cx = 0; cx < nx; cx++) {
      var la = this.cols[cz * nx + cx];
      for (i = 0; i < la.length; i++) {
        var a = la[i], ax = this.px[a], ay = this.py[a], az = this.pz[a];
        for (var d = 0; d < 8; d++) {
          var lb = this._col(cx + DIRS[d][0], cz + DIRS[d][1]);
          if (!lb) continue;
          var diag = d >= 4;
          for (j = 0; j < lb.length; j++) {
            var b = lb[j], bx = this.px[b], by = this.py[b], bz = this.pz[b];
            var dy = by - ay;
            var minx = Math.min(ax, bx) - R, maxx = Math.max(ax, bx) + R, minz = Math.min(az, bz) - R, maxz = Math.max(az, bz) + R;
            if (Math.abs(dy) <= STEP) {
              var yy = Math.max(ay, by);
              if (!w.hits(minx, yy + C0, minz, maxx, yy + H, maxz)) this.edges[a].push(b, (diag ? 1.414 : 1) + Math.abs(dy), 0);
            } else if (!diag && dy < -STEP && dy > -9) {
              // drop: b must be the first surface under a's level in that column
              var first = true;
              for (k = 0; k < lb.length; k++) if (this.py[lb[k]] > by && this.py[lb[k]] <= ay + STEP) { first = false; break; }
              if (first && !w.hits(minx, ay + C0, minz, maxx, ay + H, maxz) && !w.hits(bx - R, by + C0, bz - R, bx + R, ay + H, bz + R)) {
                this.edges[a].push(b, 1.6 - dy * 0.35, 1);
              }
            } else if (!diag && dy > STEP && dy <= 1.15) {
              if (!w.hits(ax - R, ay + C0, az - R, ax + R, by + H, az + R) && !w.hits(bx - R, by + 0.06, bz - R, bx + R, by + H, bz + R)) {
                this.edges[a].push(b, 2.4 + dy * 1.5, 2);
              }
            }
          }
        }
      }
    }
  }
  // launch pads
  for (i = 0; i < w.pads.length; i++) {
    var p = w.pads[i];
    var from = this.nearest(p.x, p.y, p.z);
    if (from < 0) continue;
    var sx = p.x, sy = p.y + 0.05, sz = p.z, vx = p.vx, vy = p.vy, vz = p.vz, landed = -1;
    for (var t = 0; t < 300; t++) {
      var dt = 1 / 60;
      vy -= 22 * dt;
      sx += vx * dt; sy += vy * dt; sz += vz * dt;
      if (w.hits(sx - R, sy + 0.02, sz - R, sx + R, sy + H, sz + R)) {
        if (vy < 0) {
          var gy = w.groundY(sx, sy + 0.7, sz, R, 0);
          landed = this.nearest(sx, gy > -999 ? gy : sy, sz);
        }
        break;
      }
    }
    p.from = from; p.to = landed;
    if (landed >= 0 && landed !== from) this.edges[from].push(landed, 3, 3);
  }
};

/** Closest node to a position (prefers nodes at or just below the given height). -1 if none nearby. */
Nav.prototype.nearest = function (x, y, z) {
  var cx = Math.floor(x - this.x0), cz = Math.floor(z - this.z0);
  var best = -1, bd = 1e9;
  for (var r = 0; r <= 4; r++) {
    for (var dz = -r; dz <= r; dz++) {
      for (var dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        var l = this._col(cx + dx, cz + dz);
        if (!l) continue;
        for (var i = 0; i < l.length; i++) {
          var n = l[i];
          var ex = this.px[n] - x, ez = this.pz[n] - z, ey = this.py[n] - y;
          var dd = ex * ex + ez * ez + ey * ey * (ey > 0.7 ? 9 : 2.5);
          if (dd < bd) { bd = dd; best = n; }
        }
      }
    }
    if (best >= 0 && r >= 1) break;
  }
  return best;
};

/** Node in the column under (x,z) whose height is within tol of y; -1 if none. */
Nav.prototype.nodeAt = function (x, y, z, tol) {
  var l = this._col(Math.floor(x - this.x0), Math.floor(z - this.z0));
  if (!l) return -1;
  var best = -1, bd = tol;
  for (var i = 0; i < l.length; i++) {
    var d = Math.abs(this.py[l[i]] - y);
    if (d <= bd) { bd = d; best = l[i]; }
  }
  return best;
};

Nav.prototype.edgeType = function (a, b) {
  var e = this.edges[a];
  for (var i = 0; i < e.length; i += 3) if (e[i] === b) return e[i + 2];
  return -1;
};

/**
 * A* search. Fills `out` with node ids from start (exclusive) to goal (inclusive) and returns the count.
 * If the goal is unreachable the path leads to the reachable node closest to it.
 */
Nav.prototype.path = function (from, to, out) {
  out.length = 0;
  if (from < 0 || to < 0 || from === to) return 0;
  var px = this.px, py = this.py, pz = this.pz, g = this.g, f = this.f, came = this.came, mark = this.mark, closed = this.closed, heap = this.heap;
  var id = ++this.searchId, hn = 0;
  var tx = px[to], ty = py[to], tz = pz[to];
  function h(n) { var dx = px[n] - tx, dy = py[n] - ty, dz = pz[n] - tz; return Math.sqrt(dx * dx + dz * dz) + Math.abs(dy); }
  g[from] = 0; f[from] = h(from); came[from] = -1; mark[from] = id;
  heap[hn++] = from;
  var best = from, bestH = f[from], found = false, guard = 0;
  while (hn > 0 && guard++ < 6000) {
    // pop min
    var cur = heap[0];
    hn--;
    if (hn > 0) {
      var last = heap[hn], i = 0;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, m = i, mv = f[last];
        if (l < hn && f[heap[l]] < mv) { m = l; mv = f[heap[l]]; }
        if (r < hn && f[heap[r]] < mv) { m = r; }
        if (m === i) break;
        heap[i] = heap[m]; i = m;
      }
      heap[i] = last;
    }
    if (closed[cur] === id) continue;
    closed[cur] = id;
    if (cur === to) { found = true; break; }
    var hc = f[cur] - g[cur];
    if (hc < bestH) { bestH = hc; best = cur; }
    var e = this.edges[cur];
    for (var k = 0; k < e.length; k += 3) {
      var nb = e[k];
      if (closed[nb] === id) continue;
      var ng = g[cur] + e[k + 1];
      if (mark[nb] !== id || ng < g[nb]) {
        mark[nb] = id; g[nb] = ng; f[nb] = ng + h(nb); came[nb] = cur;
        if (hn < heap.length) {
          var j = hn++;
          while (j > 0) {
            var p = (j - 1) >> 1;
            if (f[heap[p]] <= f[nb]) break;
            heap[j] = heap[p]; j = p;
          }
          heap[j] = nb;
        }
      }
    }
  }
  var end = found ? to : best;
  if (end === from) return 0;
  var n = 0, c = end;
  while (c !== -1 && c !== from && n < 400) { out[n++] = c; c = came[c]; }
  out.length = n;
  out.reverse();
  return n;
};

/** Collects nodes reachable from `from` by walking at most `steps` cells (no drops or jumps). */
Nav.prototype.reach = function (from, steps, out) {
  out.length = 0;
  if (from < 0) return 0;
  var id = ++this.bfsId, q = this.queue, qh = 0, qt = 0, mark = this.bfsMark, depth = this.depth;
  q[qt++] = from; mark[from] = id; depth[from] = 0;
  while (qh < qt) {
    var cur = q[qh++];
    out.push(cur);
    if (depth[cur] >= steps) continue;
    var e = this.edges[cur];
    for (var k = 0; k < e.length; k += 3) {
      if (e[k + 2] !== 0) continue;
      var nb = e[k];
      if (mark[nb] === id) continue;
      mark[nb] = id; depth[nb] = depth[cur] + 1;
      q[qt++] = nb;
    }
  }
  return out.length;
};

/** Can an actor walk in a straight line from (x,y,z) to node b? Used to smooth paths. */
Nav.prototype.lineWalk = function (x, y, z, b) {
  var bx = this.px[b], bz = this.pz[b];
  var dx = bx - x, dz = bz - z, len = Math.sqrt(dx * dx + dz * dz);
  if (len < 0.01) return true;
  var steps = Math.ceil(len / 0.4), ox = -dz / len * 0.32, oz = dx / len * 0.32;
  for (var side = -1; side <= 1; side++) {
    var cy = y;
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      var n = this.nodeAt(x + dx * t + ox * side, cy, z + dz * t + oz * side, 0.6);
      if (n < 0) return false;
      cy = this.py[n];
    }
  }
  return Math.abs(this.py[b] - y) < 3;
};

module.exports = Nav;
