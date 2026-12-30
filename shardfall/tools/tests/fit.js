'use strict';
/**
 * Is what people see also what they bump into? Casts rays from every walkable place of a court and compares its
 * finished art (triangles of sub/<court>/scene*.bin) with its solids (maps.js). Run it after changing either side:
 *
 *   node tools/tests/fit.js [court|foundry|hollow|sunken] [number of rays]
 *
 * Leaves, blossoms and hanging cloth are soft on purpose, so 100 % is not the aim: the two lists tell where to look.
 */
var fs = require('fs'), path = require('path');
var JS = path.join(__dirname, '../../minigame/js/'), SUB = path.join(__dirname, '../../minigame/sub/');
var G = require('./harness').load();
var NEAR = 0.12, FAR = 14, SHOW = 6;

/** Triangles near the playing field: nine coordinates each, and the mesh they belong to. */
function readScene(dir) {
  var SFA = require(JS + 'sfa.js'), out = { p: [], mesh: [], names: [] };
  fs.readdirSync(dir).filter(function (f) { return /^scene\d*\.bin$/.test(f); }).forEach(function (f) {
    var b = fs.readFileSync(dir + f), file = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    while (!file.step(1e9));
    var doc = file.doc;
    function add(m, at, who) {
      if (typeof m === 'number') m = doc.meshes[m];
      var g = SFA.mesh(file, m), u = new Uint16Array(g.vb), st = g.layout.stride, o = g.layout.pos, q = m.q, id = out.names.length, i, k, t;
      function put(v, c) { t.push(q[c] + u[((v * st + o) >> 1) + c] * q[3] + at[c]); }
      out.names.push(who + (m.name || 'mesh') + ' (' + ((doc.mats && doc.mats[m.mat] || {}).name || m.mat) + ')');
      for (i = 0; i + 2 < g.ib.length; i += 3) {
        t = [];
        for (k = 0; k < 9; k++) put(g.ib[i + (k / 3 | 0)], k % 3);
        if (Math.min(t[1], t[4], t[7]) > 8 || Math.min(Math.abs(t[0]), Math.abs(t[2])) > 22) continue;
        Array.prototype.push.apply(out.p, t); out.mesh.push(id);
      }
    }
    (doc.meshes || []).forEach(function (m) { add(m, [0, 0, 0], ''); });
    (doc.dyn || []).forEach(function (d) { (d.meshes || []).forEach(function (m) { add(m, d.pivot, d.id + ': '); }); });
  });
  return out;
}

/** Bounding volume tree over triangles; cast() returns the distance to the first one, or -1, and leaves it in `hit`. */
function Tree(p) {
  this.p = p; this.hit = -1;
  var all = [];
  for (var i = 0; i < p.length / 9; i++) all.push(i);
  this.root = this._split(all);
}
Tree.prototype._split = function (ids) {
  var p = this.p, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], n = { b: b, ids: ids, l: null, r: null }, axis = 0, i, k;
  for (i = 0; i < ids.length; i++) for (k = 0; k < 9; k++) { var v = p[ids[i] * 9 + k], c = k % 3; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; }
  if (ids.length <= 8) return n;
  for (k = 1; k < 3; k++) if (b[k + 3] - b[k] > b[axis + 3] - b[axis]) axis = k;
  ids.sort(function (x, y) { x = x * 9 + axis; y = y * 9 + axis; return p[x] + p[x + 3] + p[x + 6] - p[y] - p[y + 3] - p[y + 6]; });
  n.l = this._split(ids.slice(0, ids.length >> 1)); n.r = this._split(ids.slice(ids.length >> 1)); n.ids = null;
  return n;
};
Tree.prototype.cast = function (o, d, far) {
  var p = this.p, stack = [this.root], best = far, k;
  this.hit = -1;
  while (stack.length) {
    var n = stack.pop(), t0 = 0, t1 = best;
    for (k = 0; k < 3; k++) { var a = (n.b[k] - o[k]) / d[k], b = (n.b[k + 3] - o[k]) / d[k]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 > t1 + 1e-6) continue;
    if (n.l) { stack.push(n.l, n.r); continue; }
    for (k = 0; k < n.ids.length; k++) {
      // Moeller and Trumbore: distance and barycentric coordinates in one go
      var i = n.ids[k] * 9, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      var px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz;
      if (Math.abs(det) < 1e-12) continue;
      var tx = o[0] - p[i], ty = o[1] - p[i + 1], tz = o[2] - p[i + 2], u = (tx * px + ty * py + tz * pz) / det;
      var qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det, t = (bx * qx + by * qy + bz * qz) / det;
      if (u >= 0 && v >= 0 && u + v <= 1 && t > 1e-4 && t < best) { best = t; this.hit = n.ids[k]; }
    }
  }
  return this.hit < 0 ? -1 : best;
};

function list(title, table, n) {
  var keys = Object.keys(table).sort(function (a, b) { return table[b].n - table[a].n; }).slice(0, SHOW);
  if (keys.length) console.log('  ' + title);
  keys.forEach(function (k) {
    var at = table[k].at, spot = Object.keys(at).sort(function (a, b) { return at[b] - at[a]; })[0];
    console.log('    ' + (table[k].n / n * 100).toFixed(1) + ' %  ' + k + ', most often near x, y, z = ' + spot);
  });
}

function check(id, rays) {
  if (!fs.existsSync(JS + 'sfa.js') || !fs.existsSync(SUB + id + '/scene.bin')) { console.log(id + ': no finished scene in this checkout'); return; }
  var art = readScene(SUB + id + '/'), tree = new Tree(art.p), w = G.World.buildMap(id), nav = new G.Nav(w), n = 0, same = 0, open = {}, ghost = {}, seed = 7;
  function rnd() { seed = seed * 48271 % 2147483647; return seed / 2147483647; }
  while (n < rays) {
    var c = Math.floor(rnd() * nav.count), a = rnd() * Math.PI * 2, e = (rnd() - 0.5) * 0.7, x = nav.px[c] + (rnd() - 0.5) * 0.5, z = nav.pz[c] + (rnd() - 0.5) * 0.5, y = nav.py[c] + [0.25, 0.6, 1.1, 1.6][n & 3];
    if (!w.free(x, z, 0.1, y - 0.15, y + 0.15)) continue;
    n++;
    var d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], seen = tree.cast([x, y, z], d, FAR), solid = w.raycast(x, y, z, d[0], d[1], d[2], FAR), wi = w.hitI;
    if (seen < 0) seen = FAR;
    if (solid < 0) solid = FAR;
    var t = Math.min(seen, solid), hx = x + d[0] * t, hz = z + d[2] * t;
    if (Math.abs(seen - solid) < NEAR || Math.abs(hx) > w.half[0] || Math.abs(hz) > w.half[1]) { same++; continue; }         // out there nobody goes
    var table = seen < solid ? open : ghost, key = seen < solid ? art.names[art.mesh[tree.hit]] : w.role[wi] + ' ' + (w.id[wi] || '#' + wi) + ' (' + w.surf[wi] + ')';
    var row = table[key] || (table[key] = { n: 0, at: {} }), spot = [Math.round(hx), (y + d[1] * t).toFixed(1), Math.round(hz)].join(', ');
    row.n++; row.at[spot] = (row.at[spot] || 0) + 1;
  }
  console.log(id + ': ' + (same / n * 100).toFixed(1) + ' % of ' + n + ' rays end at the same place (within ' + NEAR * 100 + ' cm)');
  list('visible, but one walks and shoots through it', open, n);
  list('solid, but nothing is to be seen there', ghost, n);
}

(process.argv[2] ? [process.argv[2]] : ['court', 'foundry', 'hollow', 'sunken']).forEach(function (id) { check(id, +process.argv[3] || 8000); });
