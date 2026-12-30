'use strict';
/**
 * Assets: models, couriers and clips from asset files, weapon handles with their finish, and the weapon icon atlas.
 * Everything is found by name in whatever files are loaded, so it does not matter which package carries it.
 *
 *   Assets.init(r)                       once per renderer;  Assets.lost() first when the graphics context died
 *   Assets.step(ms) -> true              turn loaded files into GPU meshes, a few milliseconds per frame; true = nothing left.
 *                                        A model asked for earlier is built on the spot
 *   Assets.model(name)                   { name, nodes: [{name, p, t, r, s}], clips: {Clip: {dur, tr}}, sock: {Name: node}, meshes,
 *                                          bounds: [min xyz, max xyz] at rest } or null while no loaded file has it
 *   Assets.pose(model, clip, t, out, keep)  node matrices in model space, Float32Array(16 x nodes). clip = name, clip object or null (rest);
 *                                        t in seconds is clamped to the clip (loops: pass t % dur). keep = true starts from the previous pose
 *                                        of this model instead of the rest pose, so clips that move different nodes can be combined
 *   Assets.socket(model, name, pose, mat, out)  matrix of a socket: mat x node (pose or mat may be null); false when there is none
 *   Assets.skin(id)                      { id, skel: {names, parent, pos}, meshes, sock, joints } or null: ibis, hart, hands_ibis, hands_hart
 *   Assets.clips()                       { fps, joints, clips: {name: {n, loop, vel, q: Int16Array (n x joints x 4, / 32767), h: Float32Array (n x 3)}} } or null
 *                                        Models, skins and clips also carry every further field their document has (grips, scarf anchors, reference pose...)
 *   Assets.mat(name)                     material of that name from any loaded model or skin (for cloth strips)
 *   Assets.colours(d)                    draw options { tint, metalTint, em, gloss } for a finish or dye of data.js. Fields read: tint, metal, em
 *                                        (0xRRGGBB), gloss; older entries use body and accent / trim. null fields = as painted
 *   Assets.weapon(id, finish)            handle for r.draw(handle, mat, flags): { id, model | null, bounds, tint, metalTint, em, gloss }. The same object for the
 *                                        same pair; it switches from the plain stand-in to the real model as soon as that is loaded
 *                                        While the package with the weapons is still on its way (Loader.coming) the handle is empty and draws nothing;
 *                                        the stand-in is only for a weapon that no package brings
 *   Assets.MODEL[id]                     model name of a weapon id
 *   Assets.records()                     mesh records of everything loaded, for r.warm()
 *   Assets.setIconFinish, updateIcons, drawIcon   side-view icon of every weapon, rendered from its model in studio light
 *
 * Models and couriers have two coarser versions and one for shadows. They come with the file (tools/repack.js); files without them get plainer ones
 * when they are built: corners within a small cube move to one place but keep their own normal and texture position. The renderer picks by the size
 * on the screen. skin() looks for hands_<courier> first, then for "hands".
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Loader = require('./loader');
var Models = require('./models');
var SFA = require('./sfa');
var G = require('./geom');

var CELL_W = 256, CELL_H = 128, COLS = 4, ROWS = 4;
var SLOTS = 29;                          // parts one draw call can move (uniform space of weak phones)
var NONE = new Uint16Array(0);

var MODEL = {
  pulsar: 'Sunspindle', hornet: 'Swallowtail', breaker: 'Bellmouth', tricore: 'ThreeEye', farsight: 'Inkneedle', comet: 'Firecrow',
  sidekick: 'Sparrow', zip: 'Cicada', verdict: 'Gavel', shiv: 'Papercut', arcblade: 'GaleFan', quake: 'Toll',
  frag: 'Firecracker', stun: 'SoulBell', medi: 'TeaGourd', dash: 'PaperEcho'
};

var A = {
  MODEL: MODEL,
  r: null,
  weapons: {},                           // 'id:finish' -> handle
  strikers: {}, props: {}, fpArm: null,  // plain stand-ins
  iconTarget: null, iconInfo: {}, iconDirty: [],
  _v: m4.create(), _p: m4.create(), _vp: m4.create(), _m: m4.create()
};

var files = {};                          // path -> { path, doc, file, mats, todo: number of parts still to build }
var defs = {};                           // model name -> { f: file record, d: definition }
var models = {}, skins = {}, skinDefs = {}, clips = null, mats = {};
var queue = [];                          // building work in small steps
var seen = -1;                           // Loader.gen of the last look around

/* ------------------------------------------------------------- finding files */

/** Register the contents of files that arrived since the last call. */
function look() {
  if (seen === Loader.gen) return;
  seen = Loader.gen;
  Loader.each(function (path, file) {
    var doc = file.doc, k, f;
    if (files[path] || !doc || (doc.kind !== 'models' && doc.kind !== 'skin' && doc.kind !== 'skins' && doc.kind !== 'clips')) return;
    f = files[path] = { path: path, file: file, doc: doc, mats: [], todo: 0 };
    for (k = 0; doc.mats && k < doc.mats.length; k++) {
      f.mats.push(A.r.material(doc.mats[k], function (i) { return Loader.tex(doc.tex[i]); }));
      if (!mats[doc.mats[k].name]) mats[doc.mats[k].name] = f.mats[k];
    }
    if (doc.kind === 'models') for (k in doc.models) { if (!defs[k]) { defs[k] = { f: f, d: doc.models[k] }; add(f, model, k); } }
    else if (doc.kind === 'clips') for (k in doc.clips) add(f, clip, k);
    else if (doc.kind === 'skins') for (k in doc.skins) aSkin(f, k, doc.skins[k]);
    else aSkin(f, doc.id || path.slice(path.lastIndexOf('/') + 1).replace(/\.bin$/, ''), doc);
  });
}
function aSkin(f, id, d) { if (!skinDefs[id]) { skinDefs[id] = { f: f, d: d }; add(f, skin, id); } }

/** Queue one step; when the last one of a file is done its unpacked bytes are given back. */
function add(f, fn, arg) { f.todo++; queue.push({ f: f, fn: fn, a: arg }); }

/** A broken entry is dropped with a note and its stand-in used; it must not hold up everything behind it. */
function attempt(fn, arg, f) {
  try { return fn(arg, f); } catch (e) {
    if (typeof console !== 'undefined') console.warn('[shardfall] asset ' + arg + ' in ' + f.path + ' is broken', e && e.stack || e);
    if (fn === model) { delete models[arg]; delete defs[arg]; } else if (fn === skin) { delete skins[arg]; delete skinDefs[arg]; } else if (clips) delete clips.clips[arg];
    return null;
  }
}

A.step = function (ms) {
  var t0 = A.r.P.now(), q;
  look();
  while (queue.length) {
    q = queue.shift();
    attempt(q.fn, q.a, q.f);
    if (--q.f.todo === 0) { Loader.drop(q.f.path); q.f.file = null; }
    if (ms && A.r.P.now() - t0 >= ms) break;
  }
  if (!queue.length) rebind();
  return !queue.length;
};

/* ------------------------------------------------------------------ models */

/** Parts of one node: descriptors, or numbers into the common list. */
function desc(doc, e) { return typeof e === 'number' ? doc.meshes[e] : e; }
/** Hand on the fields this file knows nothing about. */
function extras(to, from) { for (var k in from) if (to[k] === undefined && k !== 'tex' && k !== 'mats') to[k] = from[k]; return to; }

function model(name) {
  if (models[name]) return models[name];
  var e = defs[name], f = e.f, d = e.d, md, parts = [], i, k, m, q;
  md = models[name] = { name: name, nodes: d.nodes, clips: {}, sock: d.sock || {}, meshes: [], batches: [], parts: 0, off: null, bounds: null, ctr: [0, 0, 0], rad: 0 };
  for (k in d.clips) md.clips[k] = tracks(f.file, d.clips[k]);
  // rest position of every node: translation, rotation, scale
  md._rest = new Float32Array(d.nodes.length * 10);
  for (i = 0; i < d.nodes.length; i++) {
    m = d.nodes[i]; q = md._rest; k = i * 10;
    if (!m.m) m.m = [];
    put(q, k, m.t || [0, 0, 0]); put(q, k + 3, m.r || [0, 0, 0, 1]); put(q, k + 7, m.s || [1, 1, 1]);
  }
  md._loc = new Float32Array(md._rest);
  md.bind = A.pose(md, null, 0, new Float32Array(d.nodes.length * 16));
  for (i = 0; i < d.nodes.length; i++) for (k = 0, m = d.nodes[i].m; k < m.length; k++) {
    q = desc(f.doc, m[k]);
    md.meshes.push(q);
    parts.push({ node: i, d: q });
  }
  pack(md, f, parts);
  size(md);
  for (k in A.weapons) if ((MODEL[A.weapons[k].id] || A.weapons[k].id) === name) connect(A.weapons[k]);          // those that were asked for before the file came
  return extras(md, d);
}
function put(a, o, v) { for (var i = 0; i < v.length; i++) a[o + i] = v[i]; }

function tracks(file, c) {
  var out = { dur: c.dur, tr: [] }, i, t;
  for (i = 0; i < c.tr.length; i++) { t = c.tr[i]; out.tr.push({ n: t.n, k: t.k, t: SFA.stream(file, t.t), v: SFA.stream(file, t.v), at: 0 }); }
  return out;
}

/** Group the parts of a model so that no group has too many nodes or vertices for one draw call, then pack each group. */
function pack(md, f, parts) {
  var i = 0, n, nv, nodes, slots, group, j;
  while (i < parts.length) {
    for (n = i, nv = 0, nodes = {}, slots = []; n < parts.length && nv + parts[n].d.nv < 65536; n++) {
      if (nodes[parts[n].node] === undefined) { if (slots.length === SLOTS) break; nodes[parts[n].node] = slots.length; slots.push({ node: parts[n].node, q: null, bb: null }); }
      nv += parts[n].d.nv;
    }
    group = [];
    for (j = i; j < n; j++) group.push({ m: mesh(f.file, parts[j].d), slot: nodes[parts[j].node], mat: f.mats[parts[j].d.mat] });
    group = join(group, slots, SFA.LAYOUT.rigid, 'N', 0.01, null, md.bind);
    for (j = 0; j < group.length; j++) { group[j].slots = slots; group[j].part = md.parts; md.batches.push(group[j]); }
    md.off = md.off ? [Math.max(md.off[0], group[0].off[0]), Math.max(md.off[1], group[0].off[1])] : group[0].off;
    md.parts++;
    i = n;
  }
}

/** A mesh with the coarse versions its file has for it. Each says which corner stands in for each one; from nv on: corner c in the spot of corner p. */
function mesh(file, d) {
  var m = SFA.mesh(file, d);
  function read(l) { return { e: l.e, m: SFA.stream(file, l.m), c: l.c ? SFA.stream(file, l.c) : NONE, p: l.c ? SFA.stream(file, l.p) : NONE, s: l.s ? SFA.stream(file, l.s) : null }; }
  if (d.lo) m.lo = d.lo.map(read);
  if (d.far) m.far = read(d.far);       // still parts of a court, for the picture; their m.lo is for the mirror
  return m;
}

/**
 * Meshes -> records that share one pair of buffers: one record per material, positions of each slot in one common scale. Every record also gets
 * lists of triangles for the coarse versions, and the first one a list that covers all of them for the shadow pass. cell = size of the details that
 * vanish where the files bring no such versions, 0 = none wanted. The first record tells how far the two versions stray from the full one: off, metres.
 */
function join(parts, slots, layout, vk, cell, r, bind) {
  var st = layout.stride, h = st >> 1, nv = 0, ni = 0, i, k, j, m, p, d, s, e, a, b, c, v = 0, x = 0, mt = [], g, ranges = [], lo = false, off = [cell * 0.4, cell * 0.8];
  // leaves last: their shadows need a picture, all others can share one draw call. Before them what has none (dark)
  function late(p) { return p.mat.sh === 'leaf' ? 2 : (p.dark ? 1 : 0); }
  parts.sort(function (p, q) { return late(p) - late(q) || (p.mat.name < q.mat.name ? -1 : (p.mat.name > q.mat.name ? 1 : 0)); });
  for (i = 0; i < parts.length; i++) {
    m = parts[i].m; s = slots[parts[i].slot]; nv += m.nv; ni += m.ni;
    if (m.lo) { if (!lo) { lo = true; off = [0, 0]; } off[0] = Math.max(off[0], m.lo[0].e); off[1] = Math.max(off[1], m.lo[1].e); }
    if (!s.bb) s.bb = m.bb.slice(0); else for (k = 0; k < 3; k++) { s.bb[k] = Math.min(s.bb[k], m.bb[k]); s.bb[k + 3] = Math.max(s.bb[k + 3], m.bb[k + 3]); }
    if (!i || parts[i].mat !== parts[i - 1].mat || late(parts[i]) !== late(parts[i - 1])) { g = { mat: parts[i].mat, dark: parts[i].dark, lo: [1e9, 1e9], hi: [-1e9, -1e9], from: i }; mt.push(g); }
    g.to = i + 1;
    for (k = 0; k < 2; k++) { g.lo[k] = Math.min(g.lo[k], m.uo[k] - m.us); g.hi[k] = Math.max(g.hi[k], m.uo[k] + m.us); }
  }
  // boxes in the files are rounded, so leave a little room: nothing may fall out of the 16 bit range
  for (i = 0; i < slots.length; i++) { b = slots[i].bb; d = 2e-4; slots[i].q = [b[0] - d, b[1] - d, b[2] - d, (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) + 2 * d) / 65535]; }
  var vb = new ArrayBuffer(nv * st), u8 = new Uint8Array(vb), i16 = new Int16Array(vb), u16 = new Uint16Array(vb), ib = new Uint16Array(ni), tag = new Uint16Array(nv);
  for (j = 0; j < mt.length; j++) {
    g = mt[j];
    g.us = Math.max(g.hi[0] - g.lo[0], g.hi[1] - g.lo[1]) / 2; g.uo = [(g.lo[0] + g.hi[0]) / 2, (g.lo[1] + g.hi[1]) / 2];
    g.at = x;
    for (i = g.from; i < g.to; i++) {
      p = parts[i]; m = p.m; s = slots[p.slot].q;
      u8.set(new Uint8Array(m.vb), v * st);
      a = m.us / g.us; b = (m.uo[0] - g.uo[0]) / g.us * 32767; c = (m.uo[1] - g.uo[1]) / g.us * 32767; e = m.q[3] / s[3];
      for (k = 0; k < m.nv; k++) {
        d = (v + k) * h;
        u16[d] = Math.round(u16[d] * e + (m.q[0] - s[0]) / s[3]); u16[d + 1] = Math.round(u16[d + 1] * e + (m.q[1] - s[1]) / s[3]); u16[d + 2] = Math.round(u16[d + 2] * e + (m.q[2] - s[2]) / s[3]);
        i16[d + 8] = Math.round(i16[d + 8] * a + b); i16[d + 9] = Math.round(i16[d + 9] * a + c);
        if (vk === 'N') u8[(v + k) * st + 20] = p.slot;
        tag[v + k] = j * 32 + p.slot;
      }
      p.at = v;
      for (k = 0; k < m.ni; k++) ib[x + k] = m.ib[k] + v;
      v += m.nv; x += m.ni;
    }
    g.n = x - g.at;
  }
  // coarse triangles behind the full ones: two versions and that for shadows, which is the second one if they are made here
  var last = !lo && !cell ? -1 : (lo ? 2 : 1), low = new Uint16Array(ni * (last + 1)), w = 0, solid = last < 0 ? ni : 0, start = last < 0 ? -ni : 0, two = false, l, copies = [], place = [], to;
  function spot(q) { return (q < nv ? q : place[q - nv]) * h; }
  function same(q, o) { q = spot(q); o = spot(o); return u16[q] === u16[o] && u16[q + 1] === u16[o + 1] && u16[q + 2] === u16[o + 2]; }
  for (j = 0; j < mt.length; j++) two = two || (mt[j].mat.two && mt[j].mat.sh !== 'leaf');
  for (l = 0; l <= last; l++) {
    if (lo) for (i = 0, to = new Uint16Array(nv); i < parts.length; i++) lower(parts[i].m, l, parts[i].at, nv, to, copies, place);
    else to = twins(ib, collapse(u16, new Int8Array(vb), h, nv, tag, slots, l ? cell * 2 : cell), copies, place);
    for (j = 0, start = w; j < mt.length; j++) {
      g = mt[j]; g.lo[l] = w;
      for (i = g.at; i < g.at + g.n; i += 3) {
        a = to[ib[i]]; b = to[ib[i + 1]]; c = to[ib[i + 2]];
        if (same(a, b) || same(b, c) || same(c, a)) continue;
        low[w++] = a; low[w++] = b; low[w++] = c;
      }
      g.hi[l] = w - g.lo[l];
      if (g.mat.sh !== 'leaf' && !g.dark) solid = w - start;
    }
  }
  var all = new Uint16Array(ni + w);
  all.set(ib); all.set(low.subarray(0, w), ni);
  for (j = 0; j < mt.length; j++) {
    g = mt[j]; k = g.mat.sh === 'leaf';
    for (l = 0; l < 3; l++) if (l > last) { g.lo[l] = last < 0 ? g.at - ni : g.lo[last]; g.hi[l] = last < 0 ? g.n : g.hi[last]; }
    ranges.push({ mat: g.mat, q: slots[0].q, us: g.us, uo: g.uo, two: k || two,
      rng: [g.at * 2, g.n, (ni + g.lo[0]) * 2, g.hi[0], (ni + g.lo[1]) * 2, g.hi[1], (ni + (k ? g.lo[2] : start)) * 2, k ? g.hi[2] : (j ? 0 : solid)] });
  }
  vb = moved(vb, st, nv, copies, place);
  var out = (r || A.r).bundle({ layout: layout, vb: vb, ib: all }, vk, ranges);
  out[0].off = off;
  for (j = 0, k = slots.length < 5; j < ranges.length; j++) { g = ranges[j].mat; if (ranges[j].rng[3] > 360 || !g.P[14] || g.wind || (g.sh !== 'std' && g.sh !== 'cloth')) k = false; }
  for (j = 0; bind && k && j < out.length; j++) out[j].geo = [null, small(vb, all, ranges[j], 2, slots, bind), small(vb, all, ranges[j], 4, slots, bind)];
  return out;
}

/** The corners of a coarse version of something tiny, in the bind pose: the renderer puts many such things into one mesh (Renderer._gather). */
function small(vb, ib, g, l, slots, bind) {
  var u16 = new Uint16Array(vb), i16 = new Int16Array(vb), i8 = new Int8Array(vb), u8 = new Uint8Array(vb), at = {}, id = [], out = new Uint16Array(g.rng[l + 1]), i, k, v, s, m, n, x, y, z, a, o;
  for (i = 0; i < out.length; i++) { v = ib[g.rng[l] / 2 + i]; if (at[v] === undefined) { at[v] = id.length; id.push(v); } out[i] = at[v]; }
  n = id.length;
  o = { nv: n, ib: out, p: new Float32Array(n * 3), n: new Int8Array(n * 8), uv: new Int16Array(n * 2), c: new Uint8Array(n * 4) };
  for (i = 0; i < n; i++) {
    v = id[i]; s = slots[u8[v * 28 + 20]]; m = s.node * 16; a = v * 14;
    x = u16[a] * s.q[3] + s.q[0]; y = u16[a + 1] * s.q[3] + s.q[1]; z = u16[a + 2] * s.q[3] + s.q[2];
    for (k = 0; k < 3; k++) o.p[i * 3 + k] = bind[m + k] * x + bind[m + 4 + k] * y + bind[m + 8 + k] * z + bind[m + 12 + k];
    for (a = 0; a < 8; a += 4) {
      x = i8[v * 28 + 8 + a]; y = i8[v * 28 + 9 + a]; z = i8[v * 28 + 10 + a];
      for (k = 0; k < 3; k++) o.n[i * 8 + a + k] = Math.max(-127, Math.min(127, bind[m + k] * x + bind[m + 4 + k] * y + bind[m + 8 + k] * z));
      o.n[i * 8 + a + 3] = i8[v * 28 + 11 + a];
    }
    for (k = 0; k < 2; k++) o.uv[i * 2 + k] = Math.round((i16[v * 14 + 8 + k] / 32767 * g.us + g.uo[k]) / 4 * 32767);
    for (k = 0; k < 4; k++) o.c[i * 4 + k] = u8[v * 28 + 24 + k];
  }
  return o;
}

/**
 * The vertex buffer with copies of some corners at its end. Each copy lies in the place of another corner and hangs on the same bones, but keeps its
 * own normal and its place in the pictures: that is how coarse versions keep their colours.
 */
function moved(vb, st, nv, copies, place) {
  var out = new Uint8Array((nv + copies.length) * st), i, d, a, b;
  out.set(new Uint8Array(vb));
  for (i = 0, d = nv * st; i < copies.length; i++, d += st) {
    a = copies[i] * st; b = place[i] * st;
    out.set(out.subarray(a, a + st), d);
    out.set(out.subarray(b, b + 6), d);
    if (st === 32) out.set(out.subarray(b + 24, b + 32), d + 24);
  }
  return out.buffer;
}

/** Where the corners of a mesh go in version l (-1 = far), as numbers of a common list of nv corners in which the mesh begins at v; copies follow behind them. */
function lower(m, l, v, nv, to, copies, place) {
  var o = l < 0 ? m.far : m.lo && m.lo[Math.min(l, m.lo.length - 1)], n = m.nv, at = nv + copies.length, room = o && at + o.c.length < 65536, i, k;
  if (room) for (i = 0; i < o.c.length; i++) { copies.push(v + o.c[i]); place.push(v + o.p[i]); }
  for (i = 0; i < n; i++) { k = o ? o.m[i] : i; to[v + i] = k < n ? v + k : (room ? at + k - n : v + o.p[k - n]); }
}

/** The same for twins (see collapse): every corner that is still in use gets a copy in the place of its twin. */
function twins(ib, twin, copies, place) {
  var nv = twin.length, to = new Uint16Array(twin), i, k, a, b, c, d;
  for (i = 0; i < ib.length; i += 3) {
    a = twin[ib[i]]; b = twin[ib[i + 1]]; c = twin[ib[i + 2]];
    if (a !== b && b !== c && c !== a) for (k = 0; k < 3; k++) {
      d = ib[i + k];
      if (twin[d] !== d && to[d] < nv && nv + copies.length < 65536) { to[d] = nv + copies.length; copies.push(d); place.push(twin[d]); }
    }
  }
  return to;
}

A.join = join; A.moved = moved; A.mesh = mesh; A.lower = lower; A.SLOTS = SLOTS;           // also used by scene.js

/**
 * For every vertex the first one of the same slot, material and side (front and back of cloth) within the same cell of a grid: triangles
 * between those are the coarse version of a mesh. cell = size of the grid in metres.
 */
function collapse(u16, i8, h, nv, tag, slots, cell) {
  var size = 1024, twin = new Uint16Array(nv), i, k, d, x, y, z, t, o, X = new Uint16Array(nv), Y = new Uint16Array(nv), Z = new Uint16Array(nv), T = new Uint32Array(nv), f = [];
  while (size < nv * 2) size *= 2;
  var table = new Int32Array(size);
  for (i = 0; i < slots.length; i++) f.push(slots[i].q[3] / cell);
  for (i = 0; i < nv; i++) {
    d = i * h; k = f[tag[i] & 31]; o = d * 2 + 8;
    X[i] = x = Math.floor(u16[d] * k); Y[i] = y = Math.floor(u16[d + 1] * k); Z[i] = z = Math.floor(u16[d + 2] * k);
    T[i] = t = tag[i] * 2 + (i8[o] * 5 + i8[o + 1] * 3 + i8[o + 2] * 8 > 0 ? 1 : 0);
    k = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791) ^ (t * 39916801)) & (size - 1);
    while (table[k] && (d = table[k] - 1, X[d] !== x || Y[d] !== y || Z[d] !== z || T[d] !== t)) k = (k + 1) & (size - 1);
    if (table[k]) twin[i] = table[k] - 1; else { table[k] = i + 1; twin[i] = i; }
  }
  return twin;
}

/** Call fn(x, y, z) for the box corners of every part in a pose. */
function corners(md, pose, fn) {
  var i, j, c, s, m, x, y, z;
  for (i = 0; i < md.batches.length; i++) for (j = 0; j < md.batches[i].slots.length && !(i && md.batches[i].part === md.batches[i - 1].part); j++) {
    s = md.batches[i].slots[j]; m = s.node * 16;
    for (c = 0; c < 8; c++) {
      x = s.bb[c & 1 ? 3 : 0]; y = s.bb[c & 2 ? 4 : 1]; z = s.bb[c & 4 ? 5 : 2];
      fn(pose[m] * x + pose[m + 4] * y + pose[m + 8] * z + pose[m + 12], pose[m + 1] * x + pose[m + 5] * y + pose[m + 9] * z + pose[m + 13], pose[m + 2] * x + pose[m + 6] * y + pose[m + 10] * z + pose[m + 14]);
    }
  }
}

/** Box at rest (icons, showroom) and a sphere that also holds every pose of every clip (culling). */
function size(md) {
  var rest = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], all = rest.slice(0), P = new Float32Array(md.bind.length), k, i, b;
  function grow(pose, into) { b = into; corners(md, pose, add); }
  function add(x, y, z) {
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z;
    if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z;
  }
  if (!md.batches.length) { md.bounds = [0, 0, 0, 0, 0, 0]; return; }
  grow(md.bind, rest);
  grow(md.bind, all);
  for (k in md.clips) for (i = 0; i <= 4; i++) grow(A.pose(md, k, md.clips[k].dur * i / 4, P), all);
  md._loc.set(md._rest);
  md.bounds = rest;
  for (i = 0; i < 3; i++) { md.ctr[i] = (all[i] + all[i + 3]) / 2; md.rad += (all[i + 3] - all[i]) * (all[i + 3] - all[i]); }
  md.rad = Math.sqrt(md.rad) / 2;
}

A.model = function (name) {
  if (models[name]) return models[name];
  look();
  return defs[name] ? attempt(model, name, defs[name].f) : null;
};

/* ------------------------------------------------------------------- poses */

function sample(tr, t, L) {
  var T = tr.t, V = tr.v, n = T.length, i = tr.at, d = tr.k === 'r' ? 4 : 3, o = tr.n * 10 + (tr.k === 't' ? 0 : (tr.k === 'r' ? 3 : 7)), a, b, f, k, s, l;
  if (i >= n - 1 || T[i] > t) i = 0;
  while (i < n - 2 && T[i + 1] <= t) i++;
  tr.at = i;
  a = i * d; b = Math.min(i + 1, n - 1) * d;
  f = b > a ? M.clamp01((t - T[i]) / Math.max(T[i + 1] - T[i], 1e-6)) : 0;
  if (d === 3) { for (k = 0; k < 3; k++) L[o + k] = V[a + k] + (V[b + k] - V[a + k]) * f; return; }
  s = V[a] * V[b] + V[a + 1] * V[b + 1] + V[a + 2] * V[b + 2] + V[a + 3] * V[b + 3] < 0 ? -f : f;
  for (k = 0, l = 0; k < 4; k++) { L[o + k] = V[a + k] * (1 - f) + V[b + k] * s; l += L[o + k] * L[o + k]; }
  l = 1 / Math.sqrt(l || 1);
  for (k = 0; k < 4; k++) L[o + k] *= l;
}

A.pose = function (md, clip, t, out, keep) {
  var N = md.nodes, n = N.length, L = md._loc, c = typeof clip === 'string' ? md.clips[clip] : clip, i, k, o, m, p, x, y, z, w, sx, sy, sz, a, b, d;
  if (!out) out = new Float32Array(n * 16);
  if (!keep) L.set(md._rest);
  if (c) for (i = 0; i < c.tr.length; i++) sample(c.tr[i], t, L);
  for (i = 0, k = 0, m = 0; i < n; i++, k += 10, m += 16) {
    x = L[k + 3]; y = L[k + 4]; z = L[k + 5]; w = L[k + 6]; sx = L[k + 7]; sy = L[k + 8]; sz = L[k + 9];
    var r0 = (1 - 2 * (y * y + z * z)) * sx, r1 = 2 * (x * y + z * w) * sx, r2 = 2 * (x * z - y * w) * sx;
    var r4 = 2 * (x * y - z * w) * sy, r5 = (1 - 2 * (x * x + z * z)) * sy, r6 = 2 * (y * z + x * w) * sy;
    var r8 = 2 * (x * z + y * w) * sz, r9 = 2 * (y * z - x * w) * sz, rA = (1 - 2 * (x * x + y * y)) * sz;
    x = L[k]; y = L[k + 1]; z = L[k + 2];
    p = N[i].p;
    if (p === undefined || p < 0) {
      out[m] = r0; out[m + 1] = r1; out[m + 2] = r2; out[m + 4] = r4; out[m + 5] = r5; out[m + 6] = r6; out[m + 8] = r8; out[m + 9] = r9; out[m + 10] = rA;
      out[m + 12] = x; out[m + 13] = y; out[m + 14] = z;
    } else {
      p *= 16;
      for (o = 0; o < 3; o++) {
        a = out[p + o]; b = out[p + 4 + o]; d = out[p + 8 + o];
        out[m + o] = a * r0 + b * r1 + d * r2; out[m + 4 + o] = a * r4 + b * r5 + d * r6; out[m + 8 + o] = a * r8 + b * r9 + d * rA;
        out[m + 12 + o] = a * x + b * y + d * z + out[p + 12 + o];
      }
    }
    out[m + 3] = out[m + 7] = out[m + 11] = 0; out[m + 15] = 1;
  }
  return out;
};

A.socket = function (md, name, pose, mat, out) {
  var n = md.sock[name], P = pose || md.bind, i, o;
  if (n === undefined) return false;
  o = n * 16;
  if (mat) for (i = 0; i < 4; i++) {
    var x = P[o + i * 4], y = P[o + i * 4 + 1], z = P[o + i * 4 + 2], w = P[o + i * 4 + 3];
    for (var j = 0; j < 4; j++) A._m[i * 4 + j] = mat[j] * x + mat[4 + j] * y + mat[8 + j] * z + mat[12 + j] * w;
  } else for (i = 0; i < 16; i++) A._m[i] = P[o + i];
  out.set(A._m);
  return true;
};

/* ------------------------------------------------------- couriers and clips */

function skin(id) {
  if (skins[id]) return skins[id];
  var e = skinDefs[id], d = e.d, f = e.f, L = d.meshes, parts = [], s, i;
  s = skins[id] = { id: id, skel: d.skel, meshes: L, sock: d.sock || {}, joints: d.skel.names.length, hip: d.skel.pos[0], rad: 1.3, off: null, batches: null };
  for (i = 0; i < L.length; i++) parts.push({ m: mesh(f.file, desc(f.doc, L[i])), slot: 0, mat: f.mats[desc(f.doc, L[i]).mat] });
  // hands are only seen close up
  s.batches = join(parts, [{ node: 0, q: null, bb: null }], SFA.LAYOUT.skin, 'K', /^hands/.test(id) ? 0 : 0.04);
  s.off = s.batches[0].off;
  return extras(s, d);
}

A.skin = function (id) {
  if (skins[id]) return skins[id];
  look();
  if (!skinDefs[id] && /^hands_/.test(id) && skinDefs.hands) id = 'hands';            // one pair of hands for both couriers
  return skinDefs[id] ? attempt(skin, id, skinDefs[id].f) : null;
};

function clip(name, f) {
  var doc = f.doc, c = doc.clips[name], o = {}, k;
  if (!clips) clips = extras({ clips: {} }, doc);
  for (k in c) o[k] = c[k];
  o.q = SFA.stream(f.file, c.q);
  if (c.h) o.h = SFA.stream(f.file, c.h);
  clips.clips[name] = o;
}
/** All clips at once: finishes what step() has not got to yet. */
A.clips = function () {
  look();
  for (var i = 0; i < queue.length; i++) if (queue[i].fn === clip) { var q = queue.splice(i--, 1)[0]; attempt(q.fn, q.a, q.f); if (--q.f.todo === 0) { Loader.drop(q.f.path); q.f.file = null; } }
  return clips;
};

A.mat = function (name) { look(); return mats[name] || null; };

/* ----------------------------------------------------------------- weapons */

function lin(h) {
  if (h === undefined || h === null) return null;
  var c = typeof h === 'number' ? M.hex(h) : h;
  return typeof h === 'number' ? [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)] : c;
}

/** Draw options of a finish or dye. 'stock' and entries marked plain keep the painted look. */
A.colours = function (d) {
  var o = { tint: null, metalTint: null, em: null, gloss: 0 };
  if (!d || d.id === 'stock' || d.plain) return o;
  var v3 = d.tint !== undefined || d.metal !== undefined;
  o.tint = lin(v3 ? d.tint : d.body);
  o.metalTint = lin(v3 ? d.metal : (d.accent !== undefined ? d.accent : d.trim));
  o.em = lin(d.em);
  o.gloss = d.gloss || 0;
  return o;
};

A.weapon = function (id, finish) {
  finish = finish || 'stock';
  var key = id + ':' + finish, h = A.weapons[key], c;
  if (h) return h;
  c = A.colours(D.FINISHES[finish]);
  h = A.weapons[key] = { id: id, finish: finish, model: null, old: null, bounds: null, tint: c.tint, metalTint: c.metalTint, em: c.em, gloss: c.gloss };
  connect(h);
  return h;
};

/** Files that may bring models are still on their way: showing nothing for a moment beats showing a stand-in. */
function waiting() { return Loader.coming('core') || Loader.coming('arms'); }

var SMALL = [-0.05, -0.05, -0.3, 0.05, 0.05, 0.3];
/** Give a handle its real model if there is one, else the plain stand-in. */
function connect(h) {
  if (h.model) return;
  h.model = A.model(MODEL[h.id] || h.id);
  if (h.model) {
    if (h.old) A.r.deleteMesh(h.old);
    h.old = null; h.bounds = h.model.bounds;
  } else if (waiting()) h.bounds = SMALL;
  else if (!h.old && Models.WEAPON_PARTS[h.id]) { h.old = A.r.createMesh(Models.buildWeapon(h.id, h.finish)); h.bounds = h.old.bounds; }
}

/** Every kind of mesh that can turn up in a match, for compiling shaders ahead of time. */
A.records = function () {
  var out = [], k;
  for (k in models) out = out.concat(models[k].batches);
  for (k in skins) out = out.concat(skins[k].batches);
  for (k in mats) if (mats[k].sh === 'cloth') out.push({ vk: 'C', mat: mats[k], scene: null, fl: 0, lmap: false, still: false });
  if (A.props.shard) out.push(A.props.shard);
  return out;
};

/** New models arrived: switch handles over and take new pictures of those weapons. */
function rebind() {
  var busy = waiting();
  if (A._gen === seen && A._busy === busy) return;
  A._gen = seen; A._busy = busy;
  var k, h;
  for (k in A.weapons) connect(A.weapons[k]);
  for (k in A.iconInfo) { h = A.iconInfo[k]; if (h.plain && A.model(MODEL[k] || k) && A.iconDirty.indexOf(k) < 0) A.iconDirty.push(k); }
}

/* --------------------------------------------------------- set-up, stand-ins */

A.init = function (renderer) {
  var p = Models.buildProps(), k, i, b, gl = renderer.gl;
  A.r = renderer;
  A._gen = -1; seen = -1;
  for (k in p) A.props[k] = renderer.createMesh(p[k]);
  // first-person forearm + glove
  b = new G.MeshBuilder();
  b.box(0, 0, 0.17, 0.085, 0.085, 0.34, [0.86, 0.89, 0.95], { ao: 0.85 });
  b.box(0, 0, -0.03, 0.1, 0.1, 0.1, [0.13, 0.14, 0.19]);
  b.box(0, 0.045, 0.12, 0.05, 0.012, 0.12, [0.25, 0.85, 1], { mat: G.MAT_GLOW });
  A.fpArm = renderer.createMesh(b.finish());
  A.iconTarget = renderer.target(CELL_W * COLS, CELL_H * ROWS, { mip: true });
  gl.bindFramebuffer(gl.FRAMEBUFFER, A.iconTarget.fbo);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  A.iconDirty.length = 0;
  for (i = 0; i < D.WEAPON_IDS.length; i++) {
    A.iconInfo[D.WEAPON_IDS[i]] = { finish: null, cell: i, plain: true };
    A.iconDirty.push(D.WEAPON_IDS[i]);
  }
};

/** Everything on the GPU is gone: forget it. The Loader reads the files again. */
A.lost = function () {
  files = {}; defs = {}; models = {}; skins = {}; skinDefs = {}; clips = null; mats = {}; queue = [];
  A.weapons = {}; A.strikers = {}; A.props = {}; A.iconInfo = {}; A.iconTarget = null; A.fpArm = null;
};

/** Plain figure for a courier whose real model has not arrived: { torso, head, armL, armR, legL, legR }. Its meshes are made when one of them is first asked for. */
A.striker = function (body, trim, glow) {
  var key = body + ':' + trim + ':' + glow, s = A.strikers[key], raw = null;
  function part(name) {
    Object.defineProperty(s, name, { enumerable: true, get: function () {
      if (!raw) { raw = Models.buildStriker({ body: body, trim: trim, glow: glow }); for (var k in raw) raw[k] = A.r.createMesh(raw[k]); }
      return raw[name];
    } });
  }
  if (!s) { s = A.strikers[key] = {}; ['torso', 'head', 'armL', 'armR', 'legL', 'legR'].forEach(part); }
  return s;
};

/* ------------------------------------------------------------------- icons */

/** Mark a weapon icon for re-rendering with the given finish. */
A.setIconFinish = function (id, finish) {
  var info = A.iconInfo[id];
  if (!info || info.finish === finish) return;
  info.want = finish;
  if (A.iconDirty.indexOf(id) < 0) A.iconDirty.push(id);
};

/** View direction that shows the most of a thing: from its right, from above for wide flat ones, from the front for round ones. */
function viewOf(b, out) {
  var x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2], side = y * z, top = x * z, front = x * y;
  var long = z > 1.6 * y, lift = M.clamp(top / (side + 1e-6) * 0.3, 0.16, long ? 0.62 : 0.75), turn = M.clamp(front / (side + 1e-6) * 0.7, 0.2, long ? 0.3 : 1.6);
  var l = 1 / Math.sqrt(1 + lift * lift + turn * turn);
  out[0] = l; out[1] = lift * l; out[2] = -turn * l;
  return out;
}

var _dir = [0, 0, 0], _eye = [0, 0, 0];
/** Call once per frame before the scene is queued. Renders a few icons per call. */
A.updateIcons = function (finishOf) {
  var r = A.r, n = 0, T = A.iconTarget, i, id, info, finish, h, b, c, k, x, y, x0, x1, y0, y1, half, gl = r.gl, v = A._v;
  function fit(p, q, s) {
    x = v[0] * p + v[4] * q + v[8] * s + v[12]; y = v[1] * p + v[5] * q + v[9] * s + v[13];
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (!T || !T.ok) { A.iconDirty.length = 0; return; }
  if (waiting()) return;
  look();
  while (A.iconDirty.length && n < 2) {
    if (queue.length && !models[MODEL[A.iconDirty[0]] || A.iconDirty[0]]) break;     // step() is about to build it: one thing after the other
    id = A.iconDirty.shift(); info = A.iconInfo[id];
    finish = info.want || info.finish || (finishOf ? finishOf(id) : 'stock');
    info.finish = finish; info.want = null;
    h = A.weapon(id, finish); b = h.bounds;
    if (!b) continue;
    info.plain = !h.model;
    viewOf(b, _dir);
    c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    for (k = 0; k < 3; k++) _eye[k] = c[k] + _dir[k] * 4;
    m4.lookAt(A._v, _eye[0], _eye[1], _eye[2], c[0], c[1], c[2], 0, 1, 0);
    // fit the box as seen from there
    x0 = y0 = 1e9; x1 = y1 = -1e9;
    if (h.model) corners(h.model, h.model.bind, fit); else for (i = 0; i < 8; i++) fit(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]);
    half = Math.max((x1 - x0) / 2, (y1 - y0) / 2 * CELL_W / CELL_H) * 1.04 + 0.004;
    x = (x0 + x1) / 2; y = (y0 + y1) / 2;
    m4.ortho(A._p, x - half, x + half, y - half * CELL_H / CELL_W, y + half * CELL_H / CELL_W, 0.1, 12);
    m4.multiply(A._vp, A._p, A._v);
    r.begin();
    m4.identity(A._m);
    r.draw(h, A._m, 0, null, 0.5);
    r.renderToTexture({ fbo: T.fbo, x: info.cell % COLS * CELL_W, y: Math.floor(info.cell / COLS) * CELL_H, w: CELL_W, h: CELL_H }, A._vp, _eye);
    n++;
  }
  if (!n) return;
  r.begin();
  r._fresh();
  r._tex(0, T.tex);
  gl.activeTexture(gl.TEXTURE0);
  gl.generateMipmap(gl.TEXTURE_2D);
  r._rest();
};

/** Draw a weapon icon with the UI (2:1 aspect). */
A.drawIcon = function (ui, id, x, y, w, col, a) {
  var info = A.iconInfo[id];
  if (!info || !A.iconTarget || !A.iconTarget.ok) return;
  var cx = info.cell % COLS, cy = Math.floor(info.cell / COLS);
  var u0 = cx / COLS, u1 = (cx + 1) / COLS, v0 = cy / ROWS, v1 = (cy + 1) / ROWS;
  ui.image(A.iconTarget.tex, x, y, w, w / 2, u0, v0, u1, v1, col, a);
};

module.exports = A;
