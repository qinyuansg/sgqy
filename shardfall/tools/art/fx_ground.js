'use strict';
/**
 * What lies on the floor of the courts although their solids do not know it: snow, moss, gravel, sand; what the tops of rocks, chests, screens and planters look like,
 * whose solids are flat; how far trunks, posts, lanterns, rocks and boards stand back behind the faces of their solids and what they are made of there; which dye stands in
 * which vat; and where the rays of the sun land.
 *
 *   node tools/art/fx_ground.js            looks down on every court (minigame/sub/<court>) and writes minigame/js/fx_ground.js;
 *                                          reads pictures (macro.jpg, dye_a.jpg) with Python and Pillow: PYTHON=<interpreter>, default python3
 *   require('./fx_ground').check()         { court: share of the modelled cover in that file which is still true }, needs no Python
 *
 * Run it again after a court has been baked with other walls, things, snow, moss, paving, dyes or another sun: chips, dust, smoke, marks, stuck darts, boot prints and splashes follow the table.
 */
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..', '..', 'minigame'), OUT = path.join(ROOT, 'js', 'fx_ground.js');
var SFA = require(path.join(ROOT, 'js', 'sfa.js')), World = require(path.join(ROOT, 'js', 'world.js'));

/** Pictures of ground cover and their letters. Snow has a depth: a = a film, A = one STEP (metres) .. P = sixteen. */
var COVER = { snow: 'a', sand: 's', moss: 'm', gravel: 'g', pebbles: 'g' };
var IDS = ['court', 'foundry', 'hollow', 'sunken'], X0 = -14, Z0 = -16, NX = 112, NZ = 128, D = 0.25, STEP = 0.02, MOST = 16, HIGH = 0.35, TOP = 1.2;
/** Where one looks into a cell, in shares of it from its middle. */
var SPOTS = [[0, 0], [-0.28, -0.2], [0.24, -0.28], [-0.2, 0.28], [0.28, 0.24]], NS = SPOTS.length;
/** Things as high as this at most (a screen) have a grid of their own, with cells of about FINE metres. */
var TALL = 1.46, FINE = 0.125;
/** Rays of the sun: cells of SUN metres, heights in steps of RISE metres; they are known up to SKY metres above the floor. */
var SUN = 0.5, RISE = 0.2, SKY = 7;
/** Not things with a top of their own: a vat has its dye, the wheel turns, nothing lies on a roof or a column. */
var NOT = { vat: 1, wheel: 1 };
/** Upright faces: cells of about SIDE metres, up to UPTO metres above the floor, seen from REACH metres in front of the solid to DEPTH metres behind its face. */
var SIDE = 0.125, UPTO = 4, REACH = 0.3, DEPTH = 1;
/** What the materials of the courts are, by their names, and what one expects on the upright faces of a solid: r = stone, w = wood, b = bronze, l = plaster, p = paper; the others as in COVER. */
var STUFF = {
  ashlar: 'r', slate: 'r', step: 'r', cliff: 'r', rock: 'r', stone: 'r', wetstone: 'r', wall: 'r', floor: 'r', slab: 'r', carve: 'r', tile: 'r', plaster: 'l', lac: 'w', deco: 'w', bark: 'w', timber: 'w', wetwood: 'w',
  craft: 'w', wood: 'w', culm: 'w', met: 'b', gold: 'b', iron: 'b', gilt: 'b', trim: 'b', snow: 'a', sand: 's', earth: 'm', soil: 'm', gravel: 'g', pebbles: 'g', glow: 'p', pane: 'p', paper: 'p'
};
var OWN = { stone: 'r', sandstone: 'r', ceramic: 'r', snow: 'r', wood: 'w', bronze: 'b', plaster: 'l' };

function files(id) {
  var out = [], i, p;
  for (i = 1; i < 9; i++) { p = path.join(ROOT, 'sub', id, 'scene' + (i > 1 ? i : '') + '.bin'); if (fs.existsSync(p)) out.push(p); else break; }
  return out;
}

/** A picture as bytes: { w, h, d: r, g, b, r, g, b ... }. */
function pixels(p) {
  var b = require('child_process').execFileSync(process.env.PYTHON || 'python3', ['-I', '-c', 'import sys\nfrom PIL import Image\ni = Image.open(sys.argv[1]).convert("RGB")\n' +
    'sys.stdout.buffer.write(i.size[0].to_bytes(4, "little") + i.size[1].to_bytes(4, "little") + i.tobytes())', p], { maxBuffer: 1 << 26 });
  return { w: b.readUInt32LE(0), h: b.readUInt32LE(4), d: b.slice(8) };
}

/**
 * Looks down on a court with the rasters L = [{ x, z: corner, nx, nz: cells, dx, dz: their size, top: no solid higher than this, down: how far below the solid to look }].
 * Each gets, for every spot of every cell, floor = height of the topmost solid, high and what = height and letter of the topmost thing one sees, at most HIGH above that ('' = nothing there).
 */
function look(id, painted, L) {
  var w = World.buildMap(id);
  L.forEach(function (r) {
    var n = r.nx * r.nz * NS, i, j, k, c = 0;
    r.floor = new Float32Array(n); r.high = new Float32Array(n); r.what = new Array(n);
    for (j = 0; j < r.nz; j++) for (i = 0; i < r.nx; i++) for (k = 0; k < NS; k++, c++) {
      r.floor[c] = w.support(r.x + (i + 0.5 + SPOTS[k][0]) * r.dx, r.z + (j + 0.5 + SPOTS[k][1]) * r.dz, 0.01, r.top); r.high[c] = r.floor[c] - r.down; r.what[c] = '';
    }
  });
  files(id).forEach(function (p) {
    var b = fs.readFileSync(p), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), doc, mac = null, R;
    while (!f.step());
    doc = f.doc;
    if (painted && doc.macro) { mac = pixels(path.join(ROOT, doc.macro.img)); R = doc.macro.rect; }
    function letter(tex) { return COVER[/([a-z]+)_?[a-z0-9]*\.jpg$/.exec(doc.tex[tex] || '') ? RegExp.$1 : ''] || '.'; }
    doc.meshes.forEach(function (d) {
      var m = doc.mats[d.mat], g, u, U8, st, q = d.q, t, a, o, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], A = [0, 0, 0], det, own, over, xa, xb, za, zb;
      if (m.sh !== 'std' || m.a === undefined) return;
      own = letter(m.a); over = m.top ? letter(m.top.a) : '.';
      g = SFA.mesh(f, d); u = new Uint16Array(g.vb); U8 = new Uint8Array(g.vb); st = g.layout.stride;
      for (t = 0; t < g.ib.length; t += 3) {
        for (a = 0; a < 3; a++) { o = g.ib[t + a] * st; A[a] = U8[o + g.layout.col + 3] / 255; o >>= 1; X[a] = u[o] * q[3] + q[0]; Y[a] = u[o + 1] * q[3] + q[1]; Z[a] = u[o + 2] * q[3] + q[2]; }
        det = (Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]);
        if (det < 1e-7 || Math.min(Y[0], Y[1], Y[2]) > 1.6) continue;               // only what looks up
        xa = Math.min(X[0], X[1], X[2]); xb = Math.max(X[0], X[1], X[2]); za = Math.min(Z[0], Z[1], Z[2]); zb = Math.max(Z[0], Z[1], Z[2]);
        L.forEach(triangle);
      }
      function triangle(r) {
        var i0 = Math.max(0, Math.floor((xa - r.x) / r.dx - 0.8)), i1 = Math.min(r.nx - 1, Math.ceil((xb - r.x) / r.dx)), j0 = Math.max(0, Math.floor((za - r.z) / r.dz - 0.8)), j1 = Math.min(r.nz - 1, Math.ceil((zb - r.z) / r.dz));
        var i, j, k, v, x, z, y, px, pz, l1, l2, cov;
        for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) for (k = 0; k < NS; k++) {
          px = r.x + (i + 0.5 + SPOTS[k][0]) * r.dx; pz = r.z + (j + 0.5 + SPOTS[k][1]) * r.dz; x = px - X[0]; z = pz - Z[0];
          l1 = (z * (X[2] - X[0]) - x * (Z[2] - Z[0])) / det; l2 = ((Z[1] - Z[0]) * x - (X[1] - X[0]) * z) / det;
          if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
          y = Y[0] + (Y[1] - Y[0]) * l1 + (Y[2] - Y[0]) * l2; v = (j * r.nx + i) * NS + k;
          if (y <= r.high[v] || y >= r.floor[v] + HIGH) continue;
          r.high[v] = y; r.what[v] = own;
          if (over === '.' || !painted) continue;                                    // the shader lays it on where vertices or the map of the floor say so
          cov = A[0] + (A[1] - A[0]) * l1 + (A[2] - A[0]) * l2;
          if (mac && px > R[0] && px < R[2] && pz > R[1] && pz < R[3]) cov = Math.max(cov, mac.d[(Math.floor((pz - R[1]) / (R[3] - R[1]) * mac.h) * mac.w + Math.floor((px - R[0]) / (R[2] - R[0]) * mac.w)) * 3 + 1] / 255);
          if (cov * m.top.amt > 0.5) r.what[v] = over;
        }
      }
    });
  });
  return L;
}

/** The letter that more than half of the spots of cell c show, or '.'. */
function most(r, c) {
  var votes = {}, k, v, best = '.';
  for (k = 0; k < NS; k++) { v = r.what[c * NS + k]; if (v && v !== '.' && r.floor[c * NS + k] > -1) votes[v] = (votes[v] || 0) + 1; }
  for (k in votes) if (votes[k] * 2 > NS) best = k;
  return best;
}

/** One letter for each cell of the floors: what most of it shows. */
function table(id, painted) {
  var r = look(id, painted, [{ x: X0, z: Z0, nx: NX, nz: NZ, dx: D, dz: D, top: TOP, down: 0.12 }])[0], cells = [], c, k, v, h, n, best;
  for (c = 0; c < NX * NZ; c++) {
    best = most(r, c);
    if (best === 'a') {
      for (h = n = k = 0; k < NS; k++) { v = c * NS + k; if (r.what[v] === 'a' && r.floor[v] > -1) { h += Math.max(0, r.high[v] - r.floor[v]); n++; } }
      if ((h = Math.round(h / n / STEP))) best = String.fromCharCode(64 + Math.min(MOST, h));
    }
    cells.push(best);
  }
  return cells.join('');
}

/** Depth of the snow at (x, z) that the cells t tell, metres: what depth() in the written file says. */
function told(t, x, z) {
  var u = (x - X0) / D - 0.5, v = (z - Z0) / D - 0.5, i = Math.floor(u), j = Math.floor(v);
  function at(a, b) { return a < 0 || b < 0 || a >= NX || b >= NZ ? 0 : deep(t[b * NX + a]); }
  u -= i; v -= j;
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

/**
 * Things that stand on the floor and whose tops the cells t do not describe within 3 cm: a grid for each, exactly as large as its solid. How much higher (A, B .. = 2, 4 cm ..)
 * or lower (a, b ..) than the top of the solid lies what one sees in the middle of each cell, ~ = nothing is there; and its letter. [x0, z0, x1, z1, top, columns, rows, heights, letters]
 */
function things(id, painted, t) {
  var w = World.buildMap(id), L = [], s, a, b;
  for (s = 0; s < w.n; s++) {
    a = w.x1[s] - w.x0[s]; b = w.z1[s] - w.z0[s]; if (!(w.y1[s] > 0.25 && w.y1[s] < TALL) || NOT[w.role[s]] || w.r[s] > 0 || a * b > 12) continue;
    a = { x: w.x0[s], z: w.z0[s], x1: w.x1[s], z1: w.z1[s], y: w.y1[s], nx: Math.max(1, Math.round(a / FINE)), nz: Math.max(1, Math.round(b / FINE)), top: w.y1[s] + 0.01, down: 0.34 };
    a.dx = (a.x1 - a.x) / a.nx; a.dz = (a.z1 - a.z) / a.nz; L.push(a);
  }
  return look(id, painted, L).map(function (r) {
    var H = '', W = '', bad = 0, i, j, k, v, c, h;
    for (j = c = 0; j < r.nz; j++) for (i = 0; i < r.nx; i++, c++) {
      for (h = [], k = 0; k < NS; k++) { v = c * NS + k; if (r.what[v]) h.push(r.high[v] - r.y); }
      if (h.length * 2 < NS) { H += '~'; W += '.'; bad++; continue; }
      h.sort(function (p, q) { return p - q; }); h = h[h.length >> 1];
      if (Math.abs(h - told(t, r.x + (i + 0.5) * r.dx, r.z + (j + 0.5) * r.dz)) > 0.03) bad++;
      h = Math.abs(h) < 0.03 ? 0 : Math.round(h / STEP); H += h > 0 ? String.fromCharCode(64 + h) : (h < 0 ? String.fromCharCode(96 - h) : '.'); W += most(r, c);
    }
    return bad > c * 0.1 ? [r.x, r.z, r.x1, r.z1, r.y].map(function (v) { return Math.round(v * 1e4) / 1e4; }).concat([r.nx, r.nz, H, W]) : null;
  }).filter(Boolean);
}

/** Everything a shot can meet: { n, X: nine coordinates of each triangle, box: x0, x1, y0, y1, z0, z1 of each, stuff: its letter }. What moves in the wind, plants, falls and water are left out. */
function triangles(id) {
  var X = [], box = [], stuff = [];
  files(id).forEach(function (p) {
    var b = fs.readFileSync(p), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    while (!f.step());
    f.doc.meshes.forEach(function (d) {
      var m = f.doc.mats[d.mat], g, u, st, q = d.q, t, a, o, x = [0, 0, 0], y = [0, 0, 0], z = [0, 0, 0];
      if (!(m.sh === 'std' || m.sh === 'glow' || m.sh === 'cloth') || m.wind > 0) return;
      g = SFA.mesh(f, d); u = new Uint16Array(g.vb); st = g.layout.stride >> 1;
      for (t = 0; t < g.ib.length; t += 3) {
        for (a = 0; a < 3; a++) { o = g.ib[t + a] * st; x[a] = u[o] * q[3] + q[0]; y[a] = u[o + 1] * q[3] + q[1]; z[a] = u[o + 2] * q[3] + q[2]; }
        o = [Math.min(x[0], x[1], x[2]), Math.max(x[0], x[1], x[2]), Math.min(y[0], y[1], y[2]), Math.max(y[0], y[1], y[2]), Math.min(z[0], z[1], z[2]), Math.max(z[0], z[1], z[2])];
        if (o[0] > 15 || o[1] < -15 || o[4] > 17 || o[5] < -17 || o[2] > UPTO + 0.3 || o[3] < -1) continue;
        for (a = 0; a < 3; a++) X.push(x[a], y[a], z[a]);
        for (a = 0; a < 6; a++) box.push(o[a]);
        stuff.push(STUFF[m.name] || 'r');
      }
    });
  });
  return { n: stuff.length, X: X, box: box, stuff: stuff };
}

/** Letter of a distance d in front of a face (> 0) or behind it, metres: A, B .. = 1, 2 cm .. in front; a .. j = 1 .. 10 cm behind, k .. t = 3 cm more each, u .. z = 10 cm more each. */
function away(d) {
  var v = Math.abs(d) * 100, n;
  if (v < 0.75) return '.';
  if (d > 0) return String.fromCharCode(64 + Math.min(26, Math.round(v)));
  n = v < 11.5 ? Math.max(1, Math.round(v)) : (v < 45 ? 10 + Math.round((v - 10) / 3) : 20 + Math.round((v - 40) / 10));
  return String.fromCharCode(96 + Math.min(26, n));
}

/**
 * The solids whose upright faces are not where one sees them, or are not made of what one sees there: [x0, z0, x1, z1, top, radius or 0, lowest and highest point of the grid, cells along x, along z (or
 * around a column and 0), rows, distances, letters]. Rows from the bottom up, the faces to the west, east, north and south, or once around from the east over the south.
 */
function sides(id) {
  var w = World.buildMap(id), T = triangles(id), out = [], s;
  function inside(x, y, z, me) {
    for (var j = 0; j < w.n; j++) {
      if (j === me || (w.flag[j] & (World.PLAYER | World.SOFT)) || y <= w.y0[j] || y >= w.y1[j]) continue;
      if (w.r[j] > 0 ? (x - w.cx[j]) * (x - w.cx[j]) + (z - w.cz[j]) * (z - w.cz[j]) < w.r[j] * w.r[j] : x > w.x0[j] && x < w.x1[j] && z > w.z0[j] && z < w.z1[j]) return true;
    }
    return false;
  }
  function one(s) {
    var r = w.r[s], lo = Math.max(w.y0[s], -0.5), hi = Math.min(w.y1[s], UPTO), nv = Math.max(1, Math.round((hi - lo) / SIDE)), wx = w.x1[s] - w.x0[s], wz = w.z1[s] - w.z0[s];
    var nx = r > 0 ? Math.max(8, Math.round(2 * Math.PI * r / SIDE)) : Math.max(1, Math.round(wx / SIDE)), nz = r > 0 ? 0 : Math.max(1, Math.round(wz / SIDE)), L = [], H = '', W = '', bad = 0, seen = 0, t;
    for (t = 0; t < T.n; t++) if (T.box[t * 6] < w.x1[s] + REACH && T.box[t * 6 + 1] > w.x0[s] - REACH && T.box[t * 6 + 2] < hi && T.box[t * 6 + 3] > lo && T.box[t * 6 + 4] < w.z1[s] + REACH && T.box[t * 6 + 5] > w.z0[s] - REACH) L.push(t);
    /** What the ray sees that comes from outside towards the face at (x, y, z) with the normal (ax, az): [distance in front of the face, letter] or null. */
    function ray(M, x, y, z, ax, az) {
      var i, k, o, X = T.X, best = REACH + DEPTH, hit = -1, ox = x + ax * REACH, oz = z + az * REACH;
      for (i = 0; i < M.length; i++) {
        k = M[i]; if (T.box[k * 6 + 2] > y || T.box[k * 6 + 3] < y) continue;
        o = k * 9;
        var a1 = X[o + 3] - X[o], b1 = X[o + 4] - X[o + 1], c1 = X[o + 5] - X[o + 2], a2 = X[o + 6] - X[o], b2 = X[o + 7] - X[o + 1], c2 = X[o + 8] - X[o + 2];
        var px = az * b2, py = -az * a2 + ax * c2, pz = -ax * b2, det = a1 * px + b1 * py + c1 * pz;     // (-ax, 0, -az) x e2; back faces are not drawn
        if (det < 1e-12) continue;
        var tx = ox - X[o], ty = y - X[o + 1], tz = oz - X[o + 2], u = (tx * px + ty * py + tz * pz) / det;
        if (u < 0 || u > 1) continue;
        var qx = ty * c1 - tz * b1, qy = tz * a1 - tx * c1, qz = tx * b1 - ty * a1, v = (-ax * qx - az * qz) / det, d;
        if (v < 0 || u + v > 1) continue;
        d = (a2 * qx + b2 * qy + c2 * qz) / det;
        if (d > 0 && d < best) { best = d; hit = k; }
      }
      return hit < 0 ? null : [REACH - best, T.stuff[hit]];
    }
    /** One row of cells; at(share of the way along the face) = [x, z, ax, az]. */
    function row(n, j, M, at) {
      var i, k, p, y, D, V, a, b, h = '', c;
      for (i = 0; i < n; i++) {
        p = at((i + 0.5) / n); y = lo + (j + 0.5) / nv * (hi - lo);
        if (Math.abs(p[0] + p[2] * REACH) > 13.3 || Math.abs(p[1] + p[3] * REACH) > 15.3 || inside(p[0] + p[2] * 0.06, y, p[1] + p[3] * 0.06, s)) { H += '.'; W += '.'; continue; }     // nobody can hit it
        for (D = [], V = {}, k = 0; k < NS; k++) {
          a = at((i + 0.5 + SPOTS[k][0]) / n); b = ray(M, a[0], lo + (j + 0.5 + SPOTS[k][1]) / nv * (hi - lo), a[1], a[2], a[3]);
          if (b) { D.push(b[0]); V[b[1]] = (V[b[1]] || 0) + 1; }
        }
        seen++;
        if (D.length * 2 < NS) { H += '~'; W += '.'; bad++; continue; }
        D.sort(function (p, q) { return q - p; }); c = '.';
        for (k in V) if (V[k] * 2 > NS && k !== OWN[w.surf[s]]) c = k;
        a = D[1];                                                                     // rather a little in front of a groove than behind a ledge
        if (a < -0.025 || a > 0.03 || c !== '.') bad++;
        H += away(a); W += c;
      }
    }
    function face(k, up) {
      var c = k ? (up ? w.z1 : w.z0)[s] : (up ? w.x1 : w.x0)[s], a = up ? 1 : -1, M = L.filter(function (t) { return T.box[t * 6 + k * 4] < c + REACH + DEPTH && T.box[t * 6 + 1 + k * 4] > c - DEPTH - REACH; }), j;
      for (j = 0; j < nv; j++) row(k ? nx : nz, j, M.filter(rows(j)), function (q) { return k ? [w.x0[s] + q * wx, c, 0, a] : [c, w.z0[s] + q * wz, a, 0]; });
    }
    function rows(j) { return function (t) { return T.box[t * 6 + 2] < lo + (j + 1) / nv * (hi - lo) && T.box[t * 6 + 3] > lo + j / nv * (hi - lo); }; }
    if (r > 0) {
      for (t = 0; t < nv; t++) row(nx, t, L.filter(rows(t)), function (q) { var c = Math.cos(q * 2 * Math.PI), a = Math.sin(q * 2 * Math.PI); return [w.cx[s] + c * r, w.cz[s] + a * r, c, a]; });
    } else { face(0, 0); face(0, 1); face(1, 0); face(1, 1); }
    if (bad > seen * 0.05) out.push([w.x0[s], w.z0[s], w.x1[s], w.z1[s], w.y1[s], r, lo, hi].map(function (v) { return Math.round(v * 1e4) / 1e4; }).concat([nx, nz, nv, H, W]));
  }
  for (s = 0; s < w.n; s++) if (!(w.flag[s] & (World.PLAYER | World.SOFT)) && OWN[w.surf[s]] && w.role[s] !== 'wheel' && Math.min(w.y1[s], UPTO) - Math.max(w.y0[s], -0.5) > 0.1) one(s);
  return out;
}

/** aaaa.. = 4a.. */
function short(s) { return s.replace(/(.)\1{2,}/g, function (a, c) { return a.length + c; }); }

function linear(b) { b /= 255; return b <= 0.04045 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4); }
function bright(c) { return c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; }

/**
 * What stands in the vats: [x, z, height, r, g, b], linear, seen from above: the hue of the liquid without its foam, as bright as both together.
 * painted = false: only the places, needs no Python.
 */
function dyes(id, painted) {
  var w = World.buildMap(id), V = [];
  w.role.forEach(function (role, i) { if (role === 'vat') V.push({ x: w.cx[i], y: w.y1[i], z: w.cz[i], r: w.r[i], top: 0, S: [[], [], []] }); });
  if (V.length) files(id).forEach(function (p) {
    var b = fs.readFileSync(p), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), doc, im = null;
    while (!f.step());
    doc = f.doc;
    doc.meshes.forEach(function (d) {
      var tex = doc.tex[doc.mats[d.mat].a] || '', g, u, uv, st, q = d.q, t, a, o, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], A = [0, 0, 0], B = [0, 0, 0], v, k, m, x, y;
      if (!/(^|\/)dye_a\.jpg$/.test(tex)) return;
      im = im || (painted ? pixels(path.join(ROOT, tex)) : { w: 1, h: 1, d: [0, 0, 0] });
      g = SFA.mesh(f, d); u = new Uint16Array(g.vb); uv = new Int16Array(g.vb); st = g.layout.stride >> 1;
      for (t = 0; t < g.ib.length; t += 3) {
        for (a = 0; a < 3; a++) {
          o = g.ib[t + a] * st; X[a] = u[o] * q[3] + q[0]; Y[a] = u[o + 1] * q[3] + q[1]; Z[a] = u[o + 2] * q[3] + q[2];
          o += g.layout.uv >> 1; A[a] = uv[o] / 32767 * g.us + g.uo[0]; B[a] = uv[o + 1] / 32767 * g.us + g.uo[1];
        }
        if ((Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]) < 1e-7) continue;                            // only what looks up
        x = (X[0] + X[1] + X[2]) / 3; y = (Z[0] + Z[1] + Z[2]) / 3;
        v = V.filter(function (e) { return Math.abs(e.x - x) < e.r && Math.abs(e.z - y) < e.r && Math.abs(e.y - Y[0]) < 0.4; })[0];
        if (!v) continue;
        v.top = Math.max(v.top, Y[0], Y[1], Y[2]);
        for (k = 0; k < 20; k++) for (m = 0; m < 20 - k; m++) {                      // a fan of triangles: each gets as many samples
          x = (k + 0.33) / 20; y = (m + 0.33) / 20; o = 1 - x - y;
          a = A[0] * o + A[1] * x + A[2] * y; o = B[0] * o + B[1] * x + B[2] * y;
          o = (Math.floor((o - Math.floor(o)) * im.h) * im.w + Math.floor((a - Math.floor(a)) * im.w)) * 3;
          for (a = 0; a < 3; a++) v.S[a].push(linear(im.d[o + a]));
        }
      }
    });
  });
  return V.filter(function (v) { return v.S[0].length; }).map(function (v) {
    var n = v.S[0].length, all = v.S.map(function (L) { return L.reduce(function (a, b) { return a + b; }, 0) / n; }), hue = v.S.map(function (L) { return L.sort(function (a, b) { return a - b; })[n >> 1]; });
    var k = bright(all) / Math.max(bright(hue), 1e-4);
    return [v.x, v.z, v.top].map(function (c) { return Math.round(c * 100) / 100; }).concat(hue.map(function (c) { return Math.round(Math.min(1, c * k) * 1000) / 1000; }));
  });
}

/**
 * Where the rays of the sun land. A ray is known by the point where it would cross the plane y = 0; what is higher than the topmost thing on it is in the sun, what is lower in the shade.
 * [metres a ray moves to the east and to the south for each metre it rises, corner x, z, cells nx, nz, height for every cell of SUN metres as a letter]
 */
function rays(id) {
  var F = files(id).map(function (p) { var b = fs.readFileSync(p), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); while (!f.step()); return f; });
  var sun = F[0].doc.env.sunDir, kx = Math.round(sun[0] / sun[1] * 1000) / 1000, kz = Math.round(sun[2] / sun[1] * 1000) / 1000, n = 5, d = SUN / n;
  var x0 = Math.floor(-17 - Math.max(0, kx) * SKY), z0 = Math.floor(-17 - Math.max(0, kz) * SKY), nx = Math.ceil((17 - Math.min(0, kx) * SKY - x0) / SUN), nz = Math.ceil((17 - Math.min(0, kz) * SKY - z0) / SUN), H = new Float32Array(nx * nz * n * n), s = '', i, j;
  F.forEach(function (f) { f.doc.meshes.forEach(function (m) {
    var a = f.doc.mats[m.mat], leaf = a.sh === 'leaf', g, u, st, q = m.q, t, k, o, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], det, i, j, i0, i1, j0, j1, x, y, z, l1, l2;
    if (/^(far|shaft)$/.test(a.name)) return;                                                                                // a painted distance and lit dust are not things
    if (!(a.sh === 'std' || a.sh === 'cloth' || (leaf && !/fall|decal/.test(f.doc.tex[a.a])))) return;                       // light goes through water, paper and falls
    g = SFA.mesh(f, m); u = new Uint16Array(g.vb); st = g.layout.stride >> 1;
    for (t = 0; t < g.ib.length; t += 3) {
      for (k = 0; k < 3; k++) { o = g.ib[t + k] * st; y = Y[k] = u[o + 1] * q[3] + q[1]; X[k] = (u[o] * q[3] + q[0] - y * kx - x0) / d; Z[k] = (u[o + 2] * q[3] + q[2] - y * kz - z0) / d; }
      det = (Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]); if (Math.abs(det) < 1e-7) continue;
      i0 = Math.max(0, Math.ceil(Math.min(X[0], X[1], X[2]) - 0.5)); i1 = Math.min(nx * n - 1, Math.floor(Math.max(X[0], X[1], X[2]) - 0.5));
      j0 = Math.max(0, Math.ceil(Math.min(Z[0], Z[1], Z[2]) - 0.5)); j1 = Math.min(nz * n - 1, Math.floor(Math.max(Z[0], Z[1], Z[2]) - 0.5));
      for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
        x = i + 0.5 - X[0]; z = j + 0.5 - Z[0]; l1 = (z * (X[2] - X[0]) - x * (Z[2] - Z[0])) / det; l2 = ((Z[1] - Z[0]) * x - (X[1] - X[0]) * z) / det;
        if (l1 < 0 || l2 < 0 || l1 + l2 > 1 || (leaf && (i * 7 + j * 5 + t) % 13 > 2)) continue;                              // leaves cover 19 to 27 % of their cards
        y = Y[0] + (Y[1] - Y[0]) * l1 + (Y[2] - Y[0]) * l2; k = j * nx * n + i; if (y > H[k]) H[k] = y;
      }
    }
  }); });
  for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) s += half(i, j);
  function half(i, j) {                                                              // the height above which half of the cell is in the sun
    var L = [], a, b; for (b = 0; b < n; b++) for (a = 0; a < n; a++) L.push(H[(j * n + b) * nx * n + i * n + a]);
    a = Math.min(51, Math.round(L.sort(function (a, b) { return a - b; })[L.length >> 1] / RISE)); return String.fromCharCode(a < 26 ? 65 + a : 71 + a);
  }
  return [kx, kz, x0, z0, nx, nz, s];
}

function deep(c) { return c >= 'A' && c <= 'P' ? (c.charCodeAt(0) - 64) * STEP : 0; }

/** What a letter among the distances of the upright faces says, metres. */
function dist(c) { var n = c.charCodeAt(0) - 96; return c === '~' ? -9 : (c === '.' ? 0 : (c < 'a' ? (n + 32) * 0.01 : -(n < 11 ? n : (n < 21 ? 3 * n - 20 : 10 * n - 160)) * 0.01)); }

/** What a letter among the heights of a thing says, metres. */
function high(c) { return c === '~' ? -1 : c > 'Z' ? (96 - c.charCodeAt(0)) * STEP : c > '@' ? (c.charCodeAt(0) - 64) * STEP : 0; }

/**
 * 0 where a vat is missing in the written table or the sun stands elsewhere, else the share of the cells with snow of 4 cm and more, in the written table or in the scene files, that agree to 4.5 cm; the same
 * for the tops of things and for moss, sand and gravel that have a mesh, for the upright faces of the solids, or the share of the rays of the sun that land where they did, whichever is less.
 */
function check() {
  var G = require(OUT), out = {};
  IDS.forEach(function (id) {
    var a, b, i, k, o, p, q, n = 0, ok = 0, was = G.things(id);
    if (!files(id).length) return;
    a = table(id, false); b = G.cells(id);
    for (i = 0; i < a.length; i++) {
      if (deep(a[i]) >= 0.04 || deep(b[i]) >= 0.04) { n++; if (Math.abs(deep(a[i]) - deep(b[i])) < 0.045) ok++; } else if (a[i] === 's' || a[i] === 'm' || a[i] === 'g') { n++; if (b[i] === a[i]) ok++; }
    }
    things(id, false, b).forEach(function (e) {
      var o = was.filter(function (o) { return Math.abs(o[0] - e[0]) + Math.abs(o[1] - e[1]) + Math.abs(o[4] - e[4]) < 0.05 && o[7].length === e[7].length; })[0], k, p, q;
      for (k = 0; k < e[7].length; k++) { p = high(e[7][k]); q = o ? high(o[7][k]) : 0; if (Math.abs(p) >= 0.04 || Math.abs(q) >= 0.04) { n++; if (Math.abs(p - q) < 0.045) ok++; } }
    });
    out[id] = n ? ok / n : 1;
    if (dyes(id, false).some(function (v) { return !G.dye(id, v[0], v[1]); })) out[id] = 0;
    a = sides(id); b = G.sides(id);
    for (ok = n = i = 0; i < a.length; i++) {
      p = b.filter(function (o) { return Math.abs(o[0] - a[i][0]) + Math.abs(o[1] - a[i][1]) + Math.abs(o[4] - a[i][4]) < 0.05 && o[11].length === a[i][11].length; })[0];
      for (k = 0; k < a[i][11].length; k++) { q = dist(a[i][11][k]); o = p ? dist(p[11][k]) : 9; if (Math.abs(q) >= 0.03 || Math.abs(o) >= 0.03) { n++; if (Math.abs(q - o) < 0.045) ok++; } }
    }
    if (n) out[id] = Math.min(out[id], b.length === a.length ? ok / n : 0);
    a = rays(id); b = G.rays(id);
    for (n = i = 0; i < a[6].length; i++) if (Math.abs(b[6].charCodeAt(i) - a[6].charCodeAt(i)) < 3) n++;
    out[id] = b.slice(0, 6).join() === a.slice(0, 6).join() ? Math.min(out[id], n / a[6].length) : 0;
  });
  return out;
}
module.exports = { check: check };

if (require.main === module) {
  var T = {}, s;
  IDS.forEach(function (id) { if (!files(id).length) throw new Error('no scene file of ' + id); T[id] = table(id, true); });
  s = "'use strict';\n" + `/**
 * Written by tools/art/fx_ground.js: what lies on the floor of the courts and on the things that stand there although their solids do not know it, how far upright faces stand back behind those of their
 * solids, what stands in the vats and where the rays of the sun land. y = height of the top of the solid, or of what lies on it.
 *
 *   G.at(court, x, z, y)     what one sees there: '' (the solid itself) | 'snow' | 'sand' | 'moss' | 'gravel'
 *   G.depth(court, x, z, y)  how far that stands above the top of the solid, or below it: < 0, metres; -1 = nothing is there
 *   G.thing(court, x, z, y)  the rock, chest, screen or planter there whose top is not as flat as its solid, or null: [x0, z0, x1, z1, top, ..]
 *   G.LOW, G.HIGH            the floors, steps and daises it tells about lie between these heights
 *   G.cells(court), G.things(court)     the whole tables
 *   G.side(court, w, i)      the upright faces of the solid i of the world w if they are not where one sees them or not made of what one sees, or null; t in what follows, (nx, nz) = normal of the face
 *   G.face(t, x, y, z, nx, nz)              how far in front of the solid the visible face stands there, metres, < 0: behind; -9 = nothing is there
 *   G.stuff(t, x, y, z, nx, nz)             what it is made of there: '' (what the solid is) | 'stone' | 'wood' | 'bronze' | 'plaster' | 'paper' | 'snow' ..
 *   G.meet(t, x, y, z, nx, nz, ux, uy, uz)  how far along the flight (ux, uy, uz) from the point (x, y, z) on the solid that is, < 0: before it; NaN = the flight passes by
 *   G.sides(court)           all of them
 *   G.ready(court)           unpacks what is known about a court, a few milliseconds: while it is loaded, not at the first shot
 *   G.dye(court, x, z)       [x, z, height, r, g, b] of the vat at (x, z) or next to it: the dye as one sees it from above, linear colour; or null
 *   G.sun(court, x, y, z)    share of the sun that reaches a point up to about ${SKY} m above the floor, 0..1, or -1: not in the table
 */
var X0 = ${X0}, Z0 = ${Z0}, NX = ${NX}, NZ = ${NZ}, PER = ${1 / D}, STEP = ${STEP}, NAMES = { s: 'sand', m: 'moss', g: 'gravel', a: 'snow', r: 'stone', w: 'wood', b: 'bronze', l: 'plaster', p: 'paper' };
/** Cells of a thing next to each other whose heights differ by more are an edge, not a slope; the same for upright faces. */
var EDGE = 0.16, LIP = 0.08;
/** Cells of ${D} m, row by row; a number says how often the letter behind it is repeated. a = a film of snow, A to P = snow, ${STEP * 100} cm deeper with each letter. */
var MAP = {
` + IDS.map(function (id) { return '  ' + id + ": '" + short(T[id]).replace(/(.{1,150})/g, "$1' +\n    '").replace(/' \+\n    '$/, '') + "'"; }).join(',\n') + `
};
/**
 * [x0, z0, x1, z1, top of the solid, columns, rows, heights, what one sees]: cells of about ${FINE} m.
 * Heights: A, B .. = ${STEP * 100}, ${STEP * 200} cm .. above the top of the solid, a, b .. = below it, ~ = nothing is there. What: as above, snow is always a.
 */
var THINGS = {
` + IDS.map(function (id) { return '  ' + id + ': [' + things(id, true, T[id]).map(function (e) { return '\n    [' + e.slice(0, 7).join(', ') + ",\n      '" + short(e[7]) + "',\n      '" + short(e[8]) + "']"; }).join(',') + ']'; }).join(',\n') + `
};
/**
 * [x0, z0, x1, z1, top of the solid, radius (0: a box), lowest and highest point of the grid, cells along x, along z (a column: all around it, and 0), rows, distances, what one sees]: cells of about ${SIDE} m,
 * rows from the bottom up; the faces to the west, east, north and south, a column once around from the east over the south.
 * Distances: A, B .. = 1, 2 cm .. in front of the solid; a .. j = 1 .. 10 cm behind its face, k .. t = 3 cm more each, u .. z = 10 cm more each; ~ = nothing is there.
 */
var SIDES = {
` + IDS.map(function (id) { return '  ' + id + ': [' + sides(id).map(function (e) { return '\n    [' + e.slice(0, 11).join(', ') + ",\n      '" + short(e[11]).replace(/(.{1,190})/g, "$1' +\n      '").replace(/' \+\n      '$/, '') + "', '" + short(e[12]) + "']"; }).join(',') + ']'; }).join(',\n') + `
};
var DYES = {
` + IDS.map(function (id) { return '  ' + id + ': [' + dyes(id, true).map(function (v) { return '[' + v.join(', ') + ']'; }).join(', ') + ']'; }).join(',\n') + `
};
/**
 * Where the rays of the sun land: [metres a ray moves to the east and to the south for each metre it rises, corner x, z, cells nx, nz, heights]: a ray is known by the point where it would
 * cross the plane y = 0, cells of ${SUN} m; A, B .. Z, a .. z = the topmost thing on it is 0, ${RISE} .. m high.
 */
var RAYS = {
` + IDS.map(function (id) { var t = rays(id); return '  ' + id + ': [' + t.slice(0, 6).join(', ') + ",\n    '" + short(t[6]).replace(/(.{1,150})/g, "$1' +\n    '").replace(/' \+\n    '$/, '') + "']"; }).join(',\n') + `
};
var made = {}, NONE = [];
function full(s) { return s.replace(/(\\d+)(.)/g, function (a, n, c) { return new Array(+n + 1).join(c); }); }
function cells(id) { return made[id] || (made[id] = MAP[id] ? full(MAP[id]) : ''); }
function things(id) {
  var L = THINGS[id] || NONE, i;
  if (L.length && !L.full) for (L.full = true, i = 0; i < L.length; i++) { L[i][7] = full(L[i][7]); L[i][8] = full(L[i][8]); }
  return L;
}
function sides(id) {
  var L = SIDES[id] || NONE, i, k, t, c;
  if (L.length && !L.full) for (L.full = true, i = 0; i < L.length; i++) {
    t = L[i]; t[11] = full(t[11]); t[12] = full(t[12]); t[13] = 0;                   // the last one: as far as anything stands in front of the solid
    for (k = 0; k < t[11].length; k++) { c = t[11].charCodeAt(k); if (c > 64 && c < 91) t[13] = Math.max(t[13], dist(c)); }
  }
  return L;
}
function dist(c) { var n = c - 96; return c === 126 ? -9 : (c === 46 ? 0 : (c < 91 ? (c - 64) * 0.01 : -(n < 11 ? n : (n < 21 ? 3 * n - 20 : 10 * n - 160)) * 0.01)); }
/** Where (x, y, z) lies on the face of the entry t with the normal (nx, nz): _i = first cell of the row below, of the row above, left and right cell; _f = shares of the right and the upper ones. */
var _i = [0, 0, 0, 0], _f = [0, 0];
function find(t, x, y, z, nx, nz) {
  var round = t[5] > 0, n = round || Math.abs(nx) <= Math.abs(nz) ? t[8] : t[9], at = 0, u, v = Math.max(0, Math.min(t[10] - 1, (y - t[6]) / (t[7] - t[6]) * t[10] - 0.5)), i;
  if (round) { u = Math.atan2(z - (t[1] + t[3]) / 2, x - (t[0] + t[2]) / 2) / 6.283185307; u = (u - Math.floor(u)) * n - 0.5; if (u < 0) u += n; }
  else {
    if (n === t[9] && Math.abs(nx) > Math.abs(nz)) { u = (z - t[1]) / (t[3] - t[1]); at = nx > 0 ? n * t[10] : 0; } else { u = (x - t[0]) / (t[2] - t[0]); at = (2 * t[9] + (nz > 0 ? n : 0)) * t[10]; }
    u = Math.max(0, Math.min(n - 1, u * n - 0.5));
  }
  i = Math.floor(v); _i[0] = at + i * n; _i[1] = at + Math.min(i + 1, t[10] - 1) * n; _f[1] = v - i;
  i = Math.floor(u); _i[2] = i; _i[3] = i + 1 < n ? i + 1 : (round ? 0 : i); _f[0] = u - i;
}
/** Distance in one cell next to one of the distance h: beyond an edge it goes on as here. */
function next(t, c, h) { var d = dist(t[11].charCodeAt(c)); return Math.abs(d - h) > LIP ? h : d; }
function face(t, x, y, z, nx, nz) {
  var h;
  find(t, x, y, z, nx, nz);
  h = dist(t[11].charCodeAt(_i[_f[1] < 0.5 ? 0 : 1] + _i[_f[0] < 0.5 ? 2 : 3]));
  if (h < -5) return h;
  return (next(t, _i[0] + _i[2], h) * (1 - _f[0]) + next(t, _i[0] + _i[3], h) * _f[0]) * (1 - _f[1]) + (next(t, _i[1] + _i[2], h) * (1 - _f[0]) + next(t, _i[1] + _i[3], h) * _f[0]) * _f[1];
}

/** Depth of the snow in cell (i, j), metres. */
function snow(s, i, j) { var c = i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : s.charCodeAt(j * NX + i) - 64; return c > 0 && c < 27 ? c * STEP : 0; }

function thing(id, x, z, y) {
  var L, i, t, e, d = 0.4, best = null;
  if (!(y > 0)) return null;
  for (L = things(id), i = 0; i < L.length; i++) { t = L[i]; if (x >= t[0] && x <= t[2] && z >= t[1] && z <= t[3] && (e = Math.abs(y - t[4])) < d) { d = e; best = t; } }
  return best;
}
/** Where v lies along the columns (k = 0) or rows (1) of the thing t, in cells from the middle of the first. */
function along(t, v, k) { return Math.max(0, Math.min(t[5 + k] - 1, (v - t[k]) / (t[2 + k] - t[k]) * t[5 + k] - 0.5)); }
/** Height in cell (i, j) of the thing t, seen from a cell of the height h: beyond an edge it goes on as here. */
function high(t, i, j, h) {
  var c = t[7].charCodeAt(Math.min(j, t[6] - 1) * t[5] + Math.min(i, t[5] - 1)), y = c === 126 ? -1 : (c > 96 ? 96 - c : (c > 64 ? c - 64 : 0)) * STEP;
  return h !== undefined && (y > h + EDGE || y < h - EDGE) ? h : y;
}
function rise(t, x, z) {
  var u = along(t, x, 0), v = along(t, z, 1), i = Math.floor(u), j = Math.floor(v), h = high(t, Math.round(u), Math.round(v));
  if (h === -1) return h;
  u -= i; v -= j;
  return (high(t, i, j, h) * (1 - u) + high(t, i + 1, j, h) * u) * (1 - v) + (high(t, i, j + 1, h) * (1 - u) + high(t, i + 1, j + 1, h) * u) * v;
}

function rays(id) { var t = RAYS[id]; if (t && !t.full) { t.full = true; t[6] = full(t[6]); } return t; }
/** Share of the sun in cell (i, j) of the rays at the height y: all of it where they land and higher, none 0.3 m below, for the cells are coarse. */
function lit(t, i, j, y) { var c = t[6].charCodeAt(j * t[4] + i) - 65; return Math.max(0, Math.min(1, (y - (c > 25 ? c - 6 : c) * ${RISE}) / 0.3 + 1)); }

var G = module.exports = {
  LOW: -0.6, HIGH: ${TOP + 0.01}, cells: cells, things: things, thing: thing, rays: rays, sides: sides, face: face,
  ready: function (id) { cells(id); things(id); rays(id); sides(id); },
  side: function (id, w, i) {
    for (var L = sides(id), k = 0, t; k < L.length; k++) { t = L[k]; if (Math.abs(t[0] - w.x0[i]) + Math.abs(t[1] - w.z0[i]) + Math.abs(t[4] - w.y1[i]) < 0.003) return t; }
    return null;
  },
  stuff: function (t, x, y, z, nx, nz) { find(t, x, y, z, nx, nz); return NAMES[t[12].charAt(_i[_f[1] < 0.5 ? 0 : 1] + _i[_f[0] < 0.5 ? 2 : 3])] || ''; },
  meet: function (t, x, y, z, nx, nz, ux, uy, uz) {
    var into = -(ux * nx + uz * nz), cx = (t[0] + t[2]) / 2, cz = (t[1] + t[3]) / 2, ax = nx, az = nz, was = 9, last = 0, step, q, d, o, px, py, pz;
    if (into < 0.05) return NaN;
    step = Math.min(0.02 / into, 0.06);
    for (q = -Math.min((t[13] + 0.02) / into, 0.5); ; q += step) {
      px = x + ux * q; py = y + uy * q; pz = z + uz * q; d = -into * q;               // d: how far in front of the face of the solid
      if (t[5] > 0) { ax = px - cx; az = pz - cz; d = Math.sqrt(ax * ax + az * az) - t[5]; }
      if (q > 0.001 && (py > t[4] || py < t[6] || (t[5] > 0 ? d > 0 : px < t[0] || px > t[2] || pz < t[1] || pz > t[3]))) return NaN;
      o = face(t, px, py, pz, ax, az);
      if (d <= o) return was < 5 && Math.abs(o - last) < LIP ? q - step * (o - d) / (o - d + was) : q;
      was = o < -5 ? 9 : d - o; last = o;
    }
  },
  sun: function (id, x, y, z) {
    var t = rays(id), u, v, i, j;
    if (!t) return -1;
    u = (x - y * t[0] - t[2]) * ${1 / SUN} - 0.5; v = (z - y * t[1] - t[3]) * ${1 / SUN} - 0.5;
    if (!(u >= 0 && v >= 0 && u < t[4] - 1 && v < t[5] - 1)) return -1;
    i = Math.floor(u); j = Math.floor(v); u -= i; v -= j;
    return (lit(t, i, j, y) * (1 - u) + lit(t, i + 1, j, y) * u) * (1 - v) + (lit(t, i, j + 1, y) * (1 - u) + lit(t, i + 1, j + 1, y) * u) * v;
  },
  at: function (id, x, z, y) {
    var s = cells(id), u = (x - X0) * PER, v = (z - Z0) * PER, c, t = thing(id, x, z, y);
    if (t) return NAMES[t[8].charAt(Math.round(along(t, z, 1)) * t[5] + Math.round(along(t, x, 0)))] || '';
    if (!s || y <= G.LOW || y >= G.HIGH || !(u >= 0 && v >= 0 && u < NX && v < NZ)) return '';
    c = NAMES[s.charAt(Math.floor(v) * NX + Math.floor(u))];
    return c || (G.depth(id, x, z) > 0.008 ? 'snow' : '');
  },
  dye: function (id, x, z) {
    var L = DYES[id], i, d, near = 1.7, v = null;
    for (i = 0; L && i < L.length; i++) if ((d = (L[i][0] - x) * (L[i][0] - x) + (L[i][1] - z) * (L[i][1] - z)) < near) { near = d; v = L[i]; }
    return v;
  },
  depth: function (id, x, z, y) {
    var s = cells(id), u = (x - X0) * PER - 0.5, v = (z - Z0) * PER - 0.5, i = Math.floor(u), j = Math.floor(v), t = thing(id, x, z, y);
    if (t) return rise(t, x, z);
    if (!s || y <= G.LOW || y >= G.HIGH + 0.33 || !(u > -1 && v > -1 && u < NX && v < NZ)) return 0;
    u -= i; v -= j;
    return (snow(s, i, j) * (1 - u) + snow(s, i + 1, j) * u) * (1 - v) + (snow(s, i, j + 1) * (1 - u) + snow(s, i + 1, j + 1) * u) * v;
  }
};
`;
  fs.writeFileSync(OUT, s);
  IDS.forEach(function (id) { var n = {}, i, c; for (i = 0; i < T[id].length; i++) { c = T[id][i]; n[c] = (n[c] || 0) + 1; } console.log(id, JSON.stringify(n)); });
  console.log(OUT, s.length + ' bytes');
}
