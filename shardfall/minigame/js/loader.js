'use strict';
/**
 * Loader: brings groups of files (sub-packages) into memory without blocking a frame.
 *
 *   Loader.init(gl, r)     r = renderer (optional): averages the small versions of colour pictures in linear light and has a first look at the others
 *   Loader.need('court')   start loading a group (safe to call again); returns its job { prog, done, error }.
 *                          After an error the job stays failed until Loader.free(group) clears it.
 *                          A group the manifest does not know counts as empty and loaded.
 *   Loader.step(4)         once per frame: unpack and upload for up to that many milliseconds, at most one big picture
 *   Loader.file(path)      unpacked SFA file (see sfa.js), Loader.raw(path) ArrayBuffer, Loader.tex(path) GL texture
 *   Loader.free('court')   drop a group's files and textures
 *   Loader.half = true     weak phones: keep pictures loaded from now on at half size
 *   Loader.lost()          the graphics context is gone: forget everything, call init and need again
 *   Loader.each(fn)        fn(path, unpacked file) for every asset file of the finished groups; Loader.gen changes whenever a group finishes
 *   Loader.coming(group)   its files exist but are not here yet (and did not fail)
 *   Loader.bytes()         graphics memory taken by the pictures
 *
 * Which files belong to a group is listed in manifest.js (written by tools/build-manifest.js).
 */
var P = require('./platform');
var SFA = require('./sfa');
var MANIFEST = require('./manifest');

var PARALLEL = 3, RETRIES = 2;

var gl = null, aniso = null, rend = null, shrink = null;
var jobs = {};            // group -> job
var items = {};           // path -> { kind, buf, sfa, img, tex, w, h, ready }

var Loader = { onError: null, half: false, gen: 0 };

Loader.init = function (g, r) {
  gl = g;
  rend = r || null;
  aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
};

function kindOf(path) {
  var e = path.slice(path.lastIndexOf('.') + 1);
  return e === 'jpg' || e === 'png' ? 'img' : (e === 'bin' ? 'bin' : 'raw');
}

/** Screen-space and baked images are sampled once per texel and never tile; everything else repeats and has mipmaps. */
function clamped(path) { return /\/(lm|sun|macro|sky|ui|key|icon)[^\/]*$/.test(path); }

Loader.need = function (group) {
  var j = jobs[group];
  if (j) return j;
  var list = (MANIFEST[group] || { files: [] }).files;
  j = jobs[group] = { group: group, prog: 0, done: false, error: null, queue: list.slice(), all: list, busy: 0, pack: 0, total: 0, got: 0, ready: false };
  for (var i = 0; i < list.length; i++) j.total += list[i][1];
  if (!MANIFEST[group] || MANIFEST[group].main) { j.ready = true; j.pack = 1; }
  else {
    P.loadPackage(group, function (ok) {
      if (jobs[group] !== j) return;
      if (ok) { j.ready = true; j.pack = 1; } else fail(j, 'package ' + group);
    }, function (f) { j.pack = Math.max(j.pack, f); });
  }
  return j;
};

function fail(j, what) {
  if (j.error) return;
  j.error = what;
  if (Loader.onError) Loader.onError(what);
}

function fetchNext(j) {
  var f = j.queue.shift(), path = f[0], size = f[1], it = items[path];
  if (it && it.ready) { j.got += size; return; }
  it = items[path] = { kind: kindOf(path), group: j.group, size: size, tries: 0, buf: null, sfa: null, img: null, tex: null, w: 0, h: 0, bytes: 0, loaded: false, ready: false };
  j.busy++;
  function finish(v) {
    if (jobs[j.group] !== j || items[path] !== it) return;     // freed meanwhile
    if (!v && it.tries++ < RETRIES) { start(); return; }
    j.busy--;
    if (!v) { fail(j, path); return; }
    if (it.kind === 'img') { it.img = v; it.w = v.width; it.h = v.height; } else it.buf = v;
    it.loaded = true;
  }
  function start() { if (it.kind === 'img') P.loadImage(path, finish); else P.readFile(path, finish); }
  start();
}

function isSfa(buf) { var b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)); return b[0] === 83 && b[1] === 70 && b[2] === 65 && b[3] === 49; }

function pot(n) { return (n & (n - 1)) === 0; }

/** The picture at half size, or as it is when that does not work. Light maps keep their size: their charts sit too close together. */
function halved(it, path) {
  if (!Loader.half || it.w < 256 || it.h < 64 || /\/(lm|ui|key|icon)[^\/]*$/.test(path)) return it.img;
  var w = it.w >> 1, h = it.h >> 1;
  try {
    if (!shrink) shrink = P.createOffscreenCanvas(w, h);
    shrink.width = w; shrink.height = h;                    // also clears it
    shrink.getContext('2d').drawImage(it.img, 0, 0, w, h);
  } catch (e) { return it.img; }
  it.w = w; it.h = h;
  return shrink;
}

function upload(it, path) {
  var src = halved(it, path), t = gl.createTexture(), rep = !clamped(path) && pot(it.w) && pot(it.h);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  // the mask of the sun is a big grey picture: one channel is enough
  var fmt = /\.png$/.test(path) ? gl.RGBA : (/\/sun[^\/]*$/.test(path) ? gl.LUMINANCE : gl.RGB);
  gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
  it.bytes = it.w * it.h * (fmt === gl.LUMINANCE ? 1 : 4) * (rep ? 4 / 3 : 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (rep) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    if (rend && /_a\.\w+$/.test(path)) rend.mips(t, it.w, it.h);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (rend) rend.firstLook(t);
  }
  it.tex = t;
  it.img = null;                                  // let the decoded picture go
}

/** Advance all jobs. Returns true while something is still pending. */
Loader.step = function (ms) {
  var t0 = P.now(), pending = false, big = false, g, j, i, it, path;
  for (g in jobs) {
    j = jobs[g];
    if (!j || j.done || j.error) continue;
    pending = true;
    while (j.ready && j.busy < PARALLEL && j.queue.length) fetchNext(j);
    var left = 0, got = 0;
    for (i = 0; i < j.all.length; i++) {
      path = j.all[i][0]; it = items[path];
      if (it && it.loaded && !it.ready && P.now() - t0 < ms) {
        if (it.kind === 'img') {
          if (big) { left++; continue; }
          big = it.w * it.h > 300000;
          upload(it, path); it.ready = true;
        }
        else if (it.kind === 'bin') {
          if (!it.sfa && isSfa(it.buf)) it.sfa = new SFA.File(it.buf);
          if (!it.sfa) it.ready = true;                              // other containers (sound packs) stay as raw bytes
          else if (it.sfa.step(Math.max(1, ms - (P.now() - t0)))) { it.ready = true; it.buf = null; }
        } else it.ready = true;
      }
      if (it && it.ready) got += j.all[i][1]; else left++;
    }
    j.got = got;
    j.prog = Math.min(1, 0.55 * j.pack + 0.45 * (j.total ? got / j.total : 1));
    if (j.ready && !left) { j.done = true; j.prog = 1; Loader.gen++; }
  }
  return pending;
};

Loader.coming = function (group) { var m = MANIFEST[group], j = jobs[group]; return !!(m && m.files.length && !(j && (j.done || j.error))); };
Loader.done = function (group) { return !!(jobs[group] && jobs[group].done); };
Loader.has = function (path) { return !!(items[path] && items[path].ready); };
Loader.file = function (path) { return items[path] && items[path].ready ? items[path].sfa : null; };
Loader.raw = function (path) { return items[path] && items[path].ready ? items[path].buf : null; };
Loader.tex = function (path) { return items[path] ? items[path].tex : null; };
Loader.size = function (path) { return items[path] ? [items[path].w, items[path].h] : null; };
Loader.each = function (fn) { for (var p in items) if (items[p].sfa && items[p].ready && Loader.done(items[p].group)) fn(p, items[p].sfa); };
Loader.bytes = function () { var n = 0, p; for (p in items) if (items[p].tex) n += items[p].bytes || 0; return Math.round(n); };
/** Audio and geometry are copied elsewhere after use; this gives the memory back. */
Loader.drop = function (path) { var it = items[path]; if (it) { it.buf = null; it.sfa = null; } };

Loader.free = function (group) {
  if (!jobs[group]) return;
  delete jobs[group];
  for (var p in items) {
    var it = items[p];
    if (it.group !== group) continue;
    if (it.tex) gl.deleteTexture(it.tex);
    it.img = it.buf = it.sfa = it.tex = null;
    delete items[p];
  }
};

/** Textures died with the graphics context; the files are read again. */
Loader.lost = function () { jobs = {}; items = {}; };

module.exports = Loader;
