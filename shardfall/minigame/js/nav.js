'use strict';
/**
 * Navigation grid for the AI, built from the solids of the court when a match loads.
 * Nodes stand on every floor, stair, dais, bridge and stream bed (about 0.7 m apart). Edges:
 *   0 walk (incl. stairs)   1 drop down   2 climb a ledge or vault over something thin
 * Near obstacles an edge exists only if the real body movement gets through.
 * A survey tells how much of the court looks at each node, and picks posts: good places to wait and watch from.
 */
var World = require('./world').World;

var GRID = 0.7, R = 0.3, STEP = 0.32, STAND = 1.78, CROUCH = 1.2, CLIMB = 1.5;
var DX = [1, 0, 1, 1, -1, 0, -1, -1], DZ = [0, 1, 1, -1, 0, -1, -1, 1];      // d and d + 4 are opposite
/** what a node may stand on; everything else is only climbed over */
var GROUND = { floor: 1, dais: 1, step: 1, bed: 1, bridge: 1 };
var THIN = { screen: 1, basin: 1 };
var _near = [];

function Nav(world) {
  this.w = world;
  var hx = world.half[0], hz = world.half[1];
  this.nx = Math.round(hx * 2 / GRID); this.nz = Math.round(hz * 2 / GRID);
  this.sx = hx * 2 / this.nx; this.sz = hz * 2 / this.nz;
  this.x0 = -hx; this.z0 = -hz;
  this.cell = new Int16Array(this.nx * this.nz);       // node of a cell or -1
  this.px = []; this.py = []; this.pz = [];
  this.open = [];                                      // 1 = level ground and nothing within a body's width of the cell
  this.wet = [];                                       // water depth
  this.edges = [];                                     // [node, cost, type, ...]
  this.count = 0;
  this._b = { x: 0, y: 0, z: 0, h: STAND, vx: 0, vz: 0 };
  this._build();
  var n = this.count;
  this.g = new Float32Array(n); this.f = new Float32Array(n);
  this.came = new Int32Array(n); this.mark = new Int32Array(n); this.closed = new Int32Array(n);
  this.heap = new Int32Array(n * 4 + 16);
  this.queue = new Int32Array(n + 1); this.depth = new Int32Array(n);
  this.searchId = 0;
  this.expo = new Float32Array(n);                     // share of the court from which somebody standing here is seen
  this.low = new Uint8Array(n);                        // 1 = low cover: standing one looks over it, crouching one is hidden
  this.posts = [];                                     // good places to wait and watch from, best first
  this.eyes = []; this.score = new Float32Array(n); this.done = 0; this.ready = false;       // state of the survey
}

Nav.prototype._build = function () {
  var w = this.w, nx = this.nx, nz = this.nz, cx, cz, k, x, z, y, i, n, id, d, j;
  for (cz = 0; cz < nz; cz++) {
    for (cx = 0; cx < nx; cx++) {
      x = this.x0 + (cx + 0.5) * this.sx; z = this.z0 + (cz + 0.5) * this.sz;
      this.cell[cz * nx + cx] = -1;
      y = w.support(x, z, R - 0.01, 2);
      i = w.supI;
      if (i < 0 || !GROUND[w.role[i]] || !w.free(x, z, R + 0.02, y + STEP + 0.01, y + STAND)) continue;
      id = this.count++;
      this.cell[cz * nx + cx] = id;
      this.px.push(x); this.py.push(y); this.pz.push(z); this.edges.push([]);
      this.wet.push(w.depth(x, y, z));
      // open: the whole neighbourhood is one level floor
      var pad = GRID * 0.75 + R, m = w._gather(x - pad, z - pad, x + pad, z + pad), ok = 1;
      for (k = 0; k < m && ok; k++) { j = w.tmp[k]; if (w.y1[j] > y + 0.02 && w.y0[j] < y + STAND) ok = 0; else if (w.y1[j] === y && !(w.x0[j] <= x - pad && w.x1[j] >= x + pad && w.z0[j] <= z - pad && w.z1[j] >= z + pad)) ok = 0; }
      this.open.push(ok);
    }
  }
  for (cz = 0; cz < nz; cz++) {
    for (cx = 0; cx < nx; cx++) {
      id = this.cell[cz * nx + cx];
      for (d = 0; d < 4; d++) {
        n = this._at(cx + DX[d], cz + DZ[d]);
        if (id >= 0 && n >= 0) this._link(id, n, d);
        else if ((d < 2) && id >= 0) {
          // something in between: can it be vaulted?
          for (k = 2; k < 4; k++) { n = this._at(cx + DX[d] * k, cz + DZ[d] * k); if (n >= 0) { this._vault(id, n); break; } }
        }
      }
    }
  }
};

Nav.prototype._at = function (cx, cz) { return cx < 0 || cz < 0 || cx >= this.nx || cz >= this.nz ? -1 : this.cell[cz * this.nx + cx]; };

Nav.prototype._add = function (a, b, cost, type) {
  if (this.wet[b] > 0.1) cost *= 1.7;
  this.edges[a].push(b, cost, type);
};

/** Does a body that walks from node a straight to node b arrive there? */
Nav.prototype._walks = function (a, b) {
  var o = this._b;
  o.x = this.px[a]; o.y = this.py[a]; o.z = this.pz[a]; o.vx = 0; o.vz = 0;
  this.w.moveBody(o, R, this.px[b] - o.x, this.pz[b] - o.z, STEP);
  return Math.abs(o.x - this.px[b]) + Math.abs(o.z - this.pz[b]) < 0.06 && o.y - this.py[b] < STEP * 2.2 && this.py[b] - o.y < 0.02;
};

Nav.prototype._link = function (a, b, d) {
  var dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a], dy = this.py[b] - this.py[a], l = Math.sqrt(dx * dx + dz * dz);
  if (this.open[a] && this.open[b] && dy === 0) { this._add(a, b, l, 0); this._add(b, a, l, 0); return; }
  if (dy < 0) { var s = a; a = b; b = s; dy = -dy; dx = -dx; dz = -dz; }                 // a is now the lower one
  if (this._walks(a, b)) { this._add(a, b, l + dy, 0); this._add(b, a, l + dy * 0.5, 0); return; }
  if (d > 1 || dy < STEP) return;
  // a ledge between them
  var w = this.w, y = this.py[b];
  if (!w.free(this.px[a], this.pz[a], R, this.py[a] + 0.02, y + STAND) || !w.free(this.px[b], this.pz[b], R, y + 0.02, y + STAND)) return;
  if (!w.free((this.px[a] + this.px[b]) / 2, (this.pz[a] + this.pz[b]) / 2, R, y + 0.02, y + STAND)) return;
  this._add(b, a, l + 0.4, 1);
  // a climb ends 16 cm behind the edge (see Actor._ledge): is that spot free?
  var t = w.raycast(this.px[a], y - 0.05, this.pz[a], dx / l, 0, dz / l, l + R, World.SOFT), q = t < 0 ? 1 : (t + 0.16) / l;
  if (dy <= CLIMB && w.free(this.px[a] + dx * q, this.pz[a] + dz * q, R - 0.02, y + 0.02, y + CROUCH)) this._add(a, b, l + 1.2 + dy, 2);
};

/** Over a folding screen or the rim of the basin. */
Nav.prototype._vault = function (a, b) {
  var w = this.w, x = this.px[a], z = this.pz[a], y = this.py[a], dx = this.px[b] - x, dz = this.pz[b] - z, l = Math.sqrt(dx * dx + dz * dz), t, i, c;
  if (Math.abs(this.py[b] - y) > STEP) return;
  t = w.raycast(x, y + 0.42, z, dx / l, 0, dz / l, l, World.SOFT);
  i = w.hitI;
  if (t < 0 || !THIN[w.role[i]] || w.y1[i] - y > CLIMB) return;
  c = Math.abs(dx) > Math.abs(dz);
  if ((c ? w.x1[i] - w.x0[i] : w.z1[i] - w.z0[i]) > 0.75) return;
  for (c = 0; c <= 4; c++) if (!w.free(x + dx * c / 4, z + dz * c / 4, R, w.y1[i] + 0.02, w.y1[i] + CROUCH)) return;
  this._add(a, b, l + 2, 2); this._add(b, a, l + 2, 2);
};

/**
 * The survey: which places are seen from everywhere, which have cover? It casts some 40 000 rays, so match.js calls it
 * once per frame while the court is shown, for `count` nodes at a time. Returns true when there is nothing left to do.
 */
Nav.prototype.survey = function (count) {
  if (this.ready) return true;
  var w = this.w, n = this.count, px = this.px, py = this.py, pz = this.pz, score = this.score, eyes = this.eyes, i, j, k, e, a, b;
  if (!eyes.length) {
    // well spread watchers: each is the open node farthest from all earlier ones
    var near = [];
    for (i = 0; i < n; i++) near.push(this.open[i] ? 1e9 : -1);
    for (k = 0, e = this.nearest(0, 0, 0); k < 14 && e >= 0; k++) {
      eyes.push(e);
      for (i = 0, j = -1; i < n; i++) {
        a = px[i] - px[e]; b = pz[i] - pz[e];
        if (near[i] > a * a + b * b) near[i] = a * a + b * b;
        if (near[i] > 0 && (j < 0 || near[i] > near[j])) j = i;
      }
      e = j;
    }
    return false;
  }
  for (i = this.done; i < n && count > 0; i++, count--) {
    a = b = 0;
    for (k = 0; k < eyes.length; k++) {
      e = eyes[k];
      if (!w.clear(px[e], py[e] + 1.55, pz[e], px[i], py[i] + 1.55, pz[i])) continue;
      a++;
      if (w.clear(px[e], py[e] + 1.55, pz[e], px[i], py[i] + 0.85, pz[i])) b++;
    }
    this.expo[i] = a / eyes.length;
    this.low[i] = a - b > 1 ? 1 : 0;
    score[i] = (a - b) * 0.09;
  }
  // a post is behind low cover, or a hidden place one or two steps from a wide view
  for (; i >= n && i < n * 2 && count > 0; i++, count--) {
    e = i - n; a = 0;
    this.reach(e, 2, _near);
    for (k = 1; k < _near.length; k++) a = Math.max(a, this.expo[_near[k]]);
    score[e] += (a - this.expo[e]) * 0.8 - Math.max(0, this.expo[e] - this.low[e] * 0.3 - 0.35) - (this.wet[e] > 0.1 ? 1 : 0) - (this.reach(e, 6, _near) < 25 ? 1 : 0);
  }
  this.done = i;
  if (i < n * 2) return false;
  for (k = 0; k < 18; k++) {
    for (i = 0, j = -1; i < n; i++) if (score[i] > 0.05 && (j < 0 || score[i] > score[j])) j = i;
    if (j < 0) break;
    this.posts.push(j);
    for (i = 0; i < n; i++) { a = px[i] - px[j]; b = pz[i] - pz[j]; if (a * a + b * b < 9) score[i] = -1; }
  }
  this.ready = true;
  return true;
};

/** Closest node to a position. -1 if none nearby. */
Nav.prototype.nearest = function (x, y, z) {
  var cx = Math.floor((x - this.x0) / this.sx), cz = Math.floor((z - this.z0) / this.sz), best = -1, bd = 1e9;
  for (var r = 0; r <= 6; r++) {
    for (var dz = -r; dz <= r; dz++) {
      for (var dx = -r; dx <= r; dx += Math.abs(dz) === r || r === 0 ? 1 : 2 * r) {
        var n = this._at(cx + dx, cz + dz);
        if (n < 0) continue;
        var ex = this.px[n] - x, ez = this.pz[n] - z, ey = this.py[n] - y, q = ex * ex + ez * ez + ey * ey * (ey > 0.5 ? 9 : 2.5);
        if (q < bd) { bd = q; best = n; }
      }
    }
    if (best >= 0 && r >= 1) break;
  }
  return best;
};

/** Node of the cell under (x, z), or -1. */
Nav.prototype.nodeAt = function (x, z) { return this._at(Math.floor((x - this.x0) / this.sx), Math.floor((z - this.z0) / this.sz)); };

Nav.prototype.edgeType = function (a, b) {
  var e = this.edges[a];
  for (var i = 0; i < e.length; i += 3) if (e[i] === b) return e[i + 2];
  return -1;
};

/**
 * A* search. Fills `out` with node ids from start (exclusive) to goal (inclusive) and returns the count.
 * If the goal is unreachable the path leads to the reachable node closest to it.
 * bias (optional): function(node) → extra cost, lets a bot prefer a side of the court or avoid a dangerous place.
 */
Nav.prototype.path = function (from, to, out, bias) {
  out.length = 0;
  if (from < 0 || to < 0 || from === to) return 0;
  var px = this.px, py = this.py, pz = this.pz, g = this.g, f = this.f, came = this.came, mark = this.mark, closed = this.closed, heap = this.heap;
  var id = ++this.searchId, hn = 0, tx = px[to], ty = py[to], tz = pz[to], best = from, bestH, found = false, i, k;
  function h(n) { var dx = px[n] - tx, dy = py[n] - ty, dz = pz[n] - tz; return Math.sqrt(dx * dx + dz * dz) + Math.abs(dy) * 0.5; }
  g[from] = 0; f[from] = bestH = h(from); came[from] = -1; mark[from] = id;
  heap[hn++] = from;
  while (hn > 0) {
    var cur = heap[0];
    hn--;
    if (hn > 0) {                                                // pop the smallest
      var last = heap[hn];
      i = 0;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, m = i, mv = f[last];
        if (l < hn && f[heap[l]] < mv) { m = l; mv = f[heap[l]]; }
        if (r < hn && f[heap[r]] < mv) m = r;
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
    for (k = 0; k < e.length; k += 3) {
      var nb = e[k];
      if (closed[nb] === id) continue;
      var ng = g[cur] + e[k + 1] + (bias ? bias(nb) : 0);
      if (mark[nb] === id && ng >= g[nb]) continue;
      mark[nb] = id; g[nb] = ng; f[nb] = ng + h(nb); came[nb] = cur;
      if (hn >= heap.length) continue;
      var j = hn++;
      while (j > 0) {
        var p = (j - 1) >> 1;
        if (f[heap[p]] <= f[nb]) break;
        heap[j] = heap[p]; j = p;
      }
      heap[j] = nb;
    }
  }
  var c = found ? to : best, n = 0;
  if (c === from) return 0;
  while (c !== -1 && c !== from && n < 400) { out[n++] = c; c = came[c]; }
  out.length = n;
  out.reverse();
  return n;
};

/** Collects nodes that can be walked to within `steps` cells (no drops or climbs), nearest first. */
Nav.prototype.reach = function (from, steps, out) {
  out.length = 0;
  if (from < 0) return 0;
  var id = ++this.searchId, q = this.queue, qh = 0, qt = 0, mark = this.mark, depth = this.depth;
  q[qt++] = from; mark[from] = id; depth[from] = 0;
  while (qh < qt) {
    var cur = q[qh++];
    out.push(cur);
    if (depth[cur] >= steps) continue;
    var e = this.edges[cur];
    for (var k = 0; k < e.length; k += 3) {
      var nb = e[k];
      if (e[k + 2] !== 0 || mark[nb] === id) continue;
      mark[nb] = id; depth[nb] = depth[cur] + 1;
      q[qt++] = nb;
    }
  }
  return out.length;
};

/** Can a body walk in a straight line from (x, y, z) to node b? Used to cut corners off paths. */
Nav.prototype.lineWalk = function (x, y, z, b) {
  var dx = this.px[b] - x, dz = this.pz[b] - z, l = Math.sqrt(dx * dx + dz * dz), n = Math.ceil(l / (GRID * 0.5)), i, a, ok = true;
  if (l < 0.01) return true;
  if (Math.abs(this.py[b] - y) < 0.03) {
    // over open floor the grid knows the answer
    for (i = 0; i < n && ok; i++) { a = this.nodeAt(x + dx * i / n, z + dz * i / n); ok = a >= 0 && this.open[a] === 1 && Math.abs(this.py[a] - y) < 0.03; }
    if (ok) return true;
  }
  if (l > 4) return false;
  var o = this._b;
  o.x = x; o.y = y; o.z = z; o.vx = 0; o.vz = 0;
  this.w.moveBody(o, R + 0.02, dx, dz, STEP);
  return Math.abs(o.x - this.px[b]) + Math.abs(o.z - this.pz[b]) < 0.08 && Math.abs(o.y - this.py[b]) < 0.35;
};

module.exports = Nav;
