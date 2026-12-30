#!/usr/bin/env node
'use strict';
/**
 * Last step for the packed asset files (sub/<group>/*.bin) before a release:
 *
 *   node tools/repack.js            all files below minigame/sub
 *   node tools/repack.js a.bin ..   only these
 *
 * It adds the coarse versions of the meshes (see coarse.js) and packs everything tighter, without changing a byte of what the art tools wrote.
 * The numbers of a mesh lie in byte planes (see sfa.js); a new deflate block at the start of every plane gets code tables of its own, which saves up to
 * a tenth. Files that would not get smaller stay as they are, and a second run changes nothing. A file that was moved to another package together with
 * its pictures gets their new paths. Afterwards the sizes in the asset list are out of date:
 *
 *   node tools/build-manifest.js && node tools/build-preview.js
 */
var fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), fork = require('child_process').fork;
var SFA = require('../minigame/js/sfa'), coarse = require('./coarse');

var SIZE = { u8: 1, i8: 1, u16: 2, i16: 2, f32: 4 };

/* ------------------------------------------------------- coarse versions */

/** The numbers of a mesh in plain units. */
function unpack(file, d) {
  var m = SFA.mesh(file, d), n = m.nv, L = m.layout, st = L.stride, h = st >> 1, q = m.q, i, k;
  var u16 = new Uint16Array(m.vb), i16 = new Int16Array(m.vb), i8 = new Int8Array(m.vb), u8 = new Uint8Array(m.vb);
  var o = { nv: n, ib: m.ib, Q: new Uint16Array(n * 3), P: new Float64Array(n * 3), N: new Float32Array(n * 3), T: new Float32Array(n * 2), L: d.lu ? new Float32Array(n * 2) : null,
    C: new Uint8Array(n * 4), E: d.e ? new Float32Array(n) : null, B: m.skin ? [new Uint8Array(n * 4), new Uint8Array(n * 4)] : null };
  for (i = 0; i < n; i++) {
    for (k = 0; k < 3; k++) { o.Q[i * 3 + k] = u16[i * h + k]; o.P[i * 3 + k] = u16[i * h + k] * q[3] + q[k]; o.N[i * 3 + k] = i8[i * st + L.nrm + k] / 127; }
    for (k = 0; k < 2; k++) { o.T[i * 2 + k] = i16[i * h + (L.uv >> 1) + k] / 32767 * m.us; if (o.L) o.L[i * 2 + k] = u16[i * h + (L.luv >> 1) + k] / 65535; }
    for (k = 0; k < 4; k++) { o.C[i * 4 + k] = u8[i * st + L.col + k]; if (o.B) { o.B[0][i * 4 + k] = u8[i * st + L.joints + k]; o.B[1][i * 4 + k] = u8[i * st + L.weights + k]; } }
    if (o.E) o.E[i] = u16[i * h + 3] / 65535;
  }
  return o;
}

/** Limits for a version whose surface may stray e metres, see coarse.js. */
function limits(kind, e) {
  if (kind === 'mirror') return { err: e, rim: 0.01, slide: 0.075, turn: 0.2, nrm: 0.7, tilt: 0.08, uv: 0.12, lm: 0.2, col: 90, bend: 0.4 };
  if (kind === 'leaf') return { err: e, rim: e, slide: 0, turn: 0.2, nrm: 0.4, tilt: 9, uv: 0.3, lm: 5, col: 90, bend: 1 };
  if (kind === 'near') return { err: e, rim: e / 2, slide: e * 3, turn: 0.3, nrm: 0.8, tilt: e * 2, uv: e * 4, lm: 1, col: 48, bend: 0.3 };
  if (kind === 'court') return { err: e, rim: e / 2, slide: e * 2, turn: 0.2, nrm: 0.75, tilt: e * 1.2, uv: e * 1.5, lm: e * 2, col: 48, tint: 6, bend: 1 };
  if (kind === 'far') return { err: e, rim: e / 2, slide: e * 3, turn: 0.2, nrm: 0.6, tilt: e * 1.2, uv: e * 5, lm: 1, col: 90, bend: 0.45 };
  return { err: e, rim: e, slide: 0, turn: 0, plain: true, bend: 0.5 };
}

/** Half the diagonal of the box around some meshes. */
function radius(list) {
  var b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], k;
  list.forEach(function (d) { for (k = 0; k < 3; k++) { b[k] = Math.min(b[k], d.bb[k]); b[k + 3] = Math.max(b[k + 3], d.bb[k + 3]); } });
  return Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2;
}

/** What to make for the meshes of a document: [descriptor, [[kind, error], ..], the one for far parts of a court or null] */
function wishes(doc) {
  var out = [], seen = new Set();
  function solid(d) { var s = doc.mats[d.mat].sh; return s !== 'leaf' && s !== 'water'; }
  function three(list, e) {
    list = list.map(function (d) { return typeof d === 'number' ? doc.meshes[d] : d; });
    list.forEach(function (d) { if (seen.has(d) || !solid(d)) return; seen.add(d); out.push([d, [['near', e(list)[0]], ['far', e(list)[1]], ['shadow', e(list)[2]]]]); });
  }
  if (doc.kind === 'scene') {
    var moving = new Set();
    (doc.dyn || []).forEach(function (e) { e.meshes.forEach(function (d) { moving.add(typeof d === 'number' ? doc.meshes[d] : d); }); });
    doc.meshes.forEach(function (d) {
      if (!d.lu || d.ni <= 60 || doc.mats[d.mat].sh === 'water' || doc.mats[d.mat].sh === 'glow') return;
      var mirror = d.fl & 2 ? [solid(d) ? ['mirror', 0.05] : ['leaf', 0.1]] : [], far = solid(d) && !moving.has(d) && doc.id !== 'lobby' && d.ni >= 600 ? ['court', 0.03] : null;      // a room has no far end
      if (mirror.length || far) out.push([d, mirror, far]);
    });
    (doc.dyn || []).forEach(function (e) { three(e.meshes, function () { return [0.015, 0.035, 0.03]; }); });
  } else if (doc.kind === 'models') {
    Object.keys(doc.models).forEach(function (k) {
      // the larger the thing, the farther away one stands from it: 7 and 20 mm for a crossbow
      three(doc.models[k].nodes.reduce(function (a, n) { return a.concat(n.m || []); }, []), function (list) { var e = 0.01 * Math.sqrt(radius(list)); return [e, e * 3, e * 1.5]; });
    });
  } else if (doc.kind === 'skin') {
    if (doc.skel && doc.skel.names.indexOf('thighL') >= 0) three(doc.meshes, function () { return [0.006, 0.025, 0.02]; });        // hands are only seen close up
  }
  return out;
}

/** A packed file names its pictures with their full paths: correct them if they were moved to another package with it. Returns how many. */
function follow(doc, dir) {
  var game = path.join(dir, '..', '..'), n = 0;
  (doc.tex || []).forEach(function (t, i) {
    var here = 'sub/' + path.basename(dir) + '/' + path.basename(t);
    if (!fs.existsSync(path.join(game, t)) && fs.existsSync(path.join(game, here))) { doc.tex[i] = here; n++; }
  });
  return n;
}

/** Add the coarse versions to a file, or those an older version of this tool did not make. Returns the new content, or null if there is nothing to do. */
function addCoarse(file, moved) {
  var doc = file.doc, list = doc.lo === coarse.VERSION ? [] : wishes(doc), data = [Buffer.from(file.raw.subarray(file.base))], at = data[0].length, before = 0, after = 0, head, n, streams = [];
  if (!moved && (doc.lo === coarse.VERSION || (!list.length && doc.lo === undefined))) return null;
  if (doc.lo > coarse.VERSION) throw new Error('has coarse versions of a newer tool');
  function stream(a) {
    var b = Buffer.alloc(a.length * 2), was = 0, i, z;
    for (i = 0; i < a.length; i++) { z = ((a[i] - was + 32768) & 65535) - 32768; was = a[i]; z = z < 0 ? -z * 2 - 1 : z * 2; b[i] = z & 255; b[i + a.length] = z >> 8; }
    data.push(b); at += b.length;
    streams.push([{ o: at - b.length, n: a.length, t: 'u16', d: 1, f: 1 }, a]);
    return streams[streams.length - 1][0];
  }
  function version(m, l, worth) {
    var r = coarse.coarsen(m, limits(l[0], l[1])), o;
    if (l[0] === 'leaf') r = coarse.thin(m, r);
    if (r.tris > m.ib.length / 3 * worth) return null;
    o = { e: +l[1].toPrecision(3), m: stream(r.to) };
    if (r.c.length) { o.c = stream(r.c); o.p = stream(r.p); }
    before += m.ib.length / 3; after += r.tris;
    return o;
  }
  list.forEach(function (w) {
    var d = w[0], lo = !d.lo && w[1].length, far = !d.far && w[2], bits = w[1].length && w[1][0][0] === 'mirror' && !(d.lo && d.lo[0].s), m = lo || far || bits ? unpack(file, d) : null, o;
    if (lo) d.lo = w[1].map(function (l) { return version(m, l, 1); });
    if (bits && (o = coarse.small(m, 0.6)).n > 100) d.lo[0].s = stream(o.bits);
    if (far && (o = version(m, w[2], 0.85))) d.far = o;                          // not worth the bytes otherwise
  });
  if (list.length || doc.lo !== undefined) doc.lo = coarse.VERSION;
  head = Buffer.from(JSON.stringify(doc), 'latin1');
  if (/[^\x00-\x7f]/.test(JSON.stringify(doc))) head = Buffer.from(JSON.stringify(doc).replace(/[^\x00-\x7f]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }), 'latin1');
  n = Buffer.alloc(4); n.writeUInt32LE(head.length);
  return { raw: Buffer.concat([n, head].concat(data)), before: before, after: after, streams: streams };
}

/* --------------------------------------------------------------- packing */

/** Starts of all byte planes, by looking through the document for descriptions of streams. */
function planes(doc, base) {
  var out = {};
  (function walk(x) {
    var k, i, n;
    if (!x || typeof x !== 'object') return;
    if (typeof x.o === 'number' && typeof x.n === 'number' && typeof x.d === 'number' && SIZE[x.t]) {
      n = x.d * SIZE[x.t];
      if (x.f) for (i = 0; i <= n; i++) out[base + x.o + i * x.n] = 1; else out[base + x.o] = out[base + x.o + n * x.n] = 1;
      return;
    }
    for (k in x) walk(x[k]);
  })(doc);
  return Object.keys(out).map(Number).sort(function (a, b) { return a - b; });
}

/** Deflate in one stream, with a new block at every cut that is at least `least` bytes after the last one. */
function squeeze(raw, cuts, strategy, least) {
  return new Promise(function (done, fail) {
    var z = zlib.createDeflateRaw({ level: 9, memLevel: 9, strategy: strategy }), out = [], at = 0, i = 0;
    z.on('data', function (c) { out.push(c); });
    z.on('error', fail);
    z.on('end', function () { done(Buffer.concat(out)); });
    (function next() {
      while (i < cuts.length && cuts[i] - at < least) i++;
      if (i >= cuts.length || cuts[i] >= raw.length) { z.end(raw.subarray(at)); return; }
      z.write(raw.subarray(at, cuts[i]));
      at = cuts[i++];
      z.flush(zlib.constants.Z_BLOCK, next);
    })();
  });
}

function open(buffer) {
  var f = new SFA.File(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length));
  while (!f.step(1000));
  return f;
}

async function repack(name) {
  var was = fs.readFileSync(name), f = open(was), best = null, moved = follow(f.doc, path.dirname(path.resolve(name))), more = addCoarse(f, moved), raw = more ? more.raw : Buffer.from(f.raw), i, z, cuts, back, n = Buffer.alloc(8), note = '';
  if (more) {
    cuts = planes(JSON.parse(raw.toString('latin1', 4, 4 + raw.readUInt32LE(0))), 4 + raw.readUInt32LE(0));
    if (moved) note = '  new paths for ' + moved + ' pictures';
    if (more.before) note += '  coarse versions: ' + Math.round(more.after / more.before * 100) + ' % of the triangles';
  } else cuts = planes(f.doc, f.base);
  for (i = 0; i < 6; i++) {
    z = await squeeze(raw, cuts, i < 3 ? zlib.constants.Z_DEFAULT_STRATEGY : zlib.constants.Z_FILTERED, [500, 1000, 2000][i % 3]);
    if (!best || z.length < best.length) best = z;
  }
  was.copy(n, 0, 0, 4); n.writeUInt32LE(raw.length, 4);
  best = Buffer.concat([n, best]);
  if (!more && best.length >= was.length) return [was.length, was.length, note];
  // the game's own reader must see the same bytes
  back = open(best);
  if (!Buffer.from(back.raw).equals(raw)) throw new Error(name + ': does not unpack to the same bytes');
  if (more) more.streams.forEach(function (s) { if (!Buffer.from(SFA.stream(back, s[0]).buffer).equals(Buffer.from(s[1].buffer, s[1].byteOffset, s[1].byteLength))) throw new Error(name + ': a coarse version does not read back'); });
  // never leave half a file behind
  fs.writeFileSync(name + '.new', best);
  fs.renameSync(name + '.new', name);
  return [was.length, best.length, note];
}

/* one process per file, as many at a time as there are cores */
if (process.argv[2] === '--one') {
  process.on('message', function (name) { repack(name).then(function (r) { process.send(r); }, function (e) { process.send({ error: e.message }); }); });
} else {
  var list = process.argv.slice(2), sub = path.join(__dirname, '..', 'minigame', 'sub'), a = 0, b = 0, wait = 0, bad = 0;
  if (!list.length) fs.readdirSync(sub).forEach(function (g) { fs.readdirSync(path.join(sub, g)).forEach(function (n) { if (/\.bin$/.test(n)) list.push(path.join(sub, g, n)); }); });
  list = list.filter(function (n) { return fs.readFileSync(n).toString('latin1', 0, 4) === 'SFA1'; }).sort(function (p, q) { return fs.statSync(q).size - fs.statSync(p).size; });      // not sound and other packs
  for (var w = 0; w < Math.min(os.cpus().length, list.length); w++) (function () {
    var p = fork(__filename, ['--one']), name = null;
    function next() { name = list.shift(); if (name) p.send(name); else p.disconnect(); }
    wait++;
    p.on('message', function (r) {
      if (r.error) { bad++; console.error(path.basename(name) + ': ' + r.error); } else { a += r[0]; b += r[1]; console.log(name.split(path.sep).slice(-2).join('/') + '  ' + (r[0] / 1024).toFixed(0) + ' -> ' + (r[1] / 1024).toFixed(0) + ' KB' + r[2]); }
      next();
    });
    p.on('exit', function (code) {
      if (code) { bad++; console.error((name || 'a worker') + ': stopped with code ' + code); }
      if (--wait) return;
      console.log('all: ' + (a / 1024).toFixed(0) + ' -> ' + (b / 1024).toFixed(0) + ' KB');
      process.exitCode = bad ? 1 : 0;
    });
    next();
  })();
}
