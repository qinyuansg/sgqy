'use strict';
/**
 * Reader for the packed asset format written by tools/art/ff/sfa.py (see there for the layout).
 * Pure ES5: inflates, undoes the delta filters and builds interleaved vertex buffers.
 */

var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
var ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Build a full lookup table: entry = symbol << 4 | length, indexed by `bits` reversed input bits. */
function huff(lens, off, n) {
  var count = new Uint16Array(16), next = new Uint16Array(16), i, max = 0;
  for (i = 0; i < n; i++) { count[lens[off + i]]++; if (lens[off + i] > max) max = lens[off + i]; }
  count[0] = 0;
  var code = 0;
  for (i = 1; i < 16; i++) { code = (code + count[i - 1]) << 1; next[i] = code; }
  var size = 1 << max, t = new Uint16Array(size);
  for (i = 0; i < n; i++) {
    var l = lens[off + i];
    if (!l) continue;
    var c = next[l]++, r = 0, k;
    for (k = 0; k < l; k++) { r = (r << 1) | (c & 1); c >>= 1; }
    for (k = r; k < size; k += (1 << l)) t[k] = (i << 4) | l;
  }
  return { t: t, m: size - 1, b: max };
}

var fixedL = null, fixedD = null;

/**
 * Incremental inflater. step(ms) returns true once the whole output has been written, so a big
 * file can be unpacked over several frames without freezing the loading screen.
 */
function Inflater(src, pos, outLen) {
  this.s = src; this.p = pos; this.out = new Uint8Array(outLen); this.o = 0;
  this.bits = 0; this.nb = 0; this.last = false; this.mode = 0; this.lt = null; this.dt = null; this.left = 0;
}

Inflater.prototype.step = function (ms) {
  var t0 = Date.now();
  while (this.mode !== 3) {
    if (this.mode === 0) this._head();
    else if (this.mode === 1) this._copy();
    else this._codes(60000);
    if (ms && Date.now() - t0 >= ms) break;
  }
  return this.mode === 3;
};

Inflater.prototype._get = function (n) {
  while (this.nb < n) { this.bits |= (this.s[this.p++] || 0) << this.nb; this.nb += 8; }
  var v = this.bits & ((1 << n) - 1);
  this.bits >>>= n; this.nb -= n;
  return v;
};

Inflater.prototype._sym = function (h) {
  while (this.nb < h.b) { this.bits |= (this.s[this.p++] || 0) << this.nb; this.nb += 8; }
  var e = h.t[this.bits & h.m], l = e & 15;
  if (!l) throw new Error('sfa: bad code');
  this.bits >>>= l; this.nb -= l;
  return e >> 4;
};

Inflater.prototype._head = function () {
  if (this.last) { this.mode = 3; return; }
  this.last = !!this._get(1);
  var type = this._get(2), i;
  if (type === 0) {
    this.p -= this.nb >> 3; this.bits = 0; this.nb = 0;
    this.left = this.s[this.p] | (this.s[this.p + 1] << 8);
    this.p += 4; this.mode = 1;
    return;
  }
  if (type === 1) {
    if (!fixedL) {
      var fl = new Uint8Array(288), fd = new Uint8Array(30);
      for (i = 0; i < 288; i++) fl[i] = i < 144 ? 8 : (i < 256 ? 9 : (i < 280 ? 7 : 8));
      for (i = 0; i < 30; i++) fd[i] = 5;
      fixedL = huff(fl, 0, 288); fixedD = huff(fd, 0, 30);
    }
    this.lt = fixedL; this.dt = fixedD;
  } else if (type === 2) {
    var nl = this._get(5) + 257, nd = this._get(5) + 1, nc = this._get(4) + 4;
    var cl = new Uint8Array(19);
    for (i = 0; i < nc; i++) cl[ORDER[i]] = this._get(3);
    var ch = huff(cl, 0, 19), lens = new Uint8Array(nl + nd);
    for (i = 0; i < nl + nd;) {
      var s = this._sym(ch), rep, v = 0;
      if (s < 16) { lens[i++] = s; continue; }
      if (s === 16) { v = lens[i - 1]; rep = 3 + this._get(2); }
      else if (s === 17) rep = 3 + this._get(3);
      else rep = 11 + this._get(7);
      while (rep--) lens[i++] = v;
    }
    this.lt = huff(lens, 0, nl); this.dt = huff(lens, nl, nd);
  } else throw new Error('sfa: bad block');
  this.mode = 2;
};

Inflater.prototype._copy = function () {
  var n = Math.min(this.left, this.out.length - this.o);
  this.out.set(this.s.subarray(this.p, this.p + n), this.o);
  this.p += this.left; this.o += n; this.mode = 0;
};

Inflater.prototype._codes = function (budget) {
  var s = this.s, out = this.out, lt = this.lt.t, lm = this.lt.m, lb = this.lt.b, dt = this.dt.t, dm = this.dt.m, db = this.dt.b;
  var p = this.p, o = this.o, bits = this.bits, nb = this.nb, end = o + budget, e, l, sym, len, dist, x;
  while (o < end) {
    while (nb < lb) { bits |= (s[p++] || 0) << nb; nb += 8; }
    e = lt[bits & lm]; l = e & 15;
    if (!l) throw new Error('sfa: bad code');
    bits >>>= l; nb -= l; sym = e >> 4;
    if (sym < 256) { out[o++] = sym; continue; }
    if (sym === 256) { this.mode = 0; break; }
    sym -= 257;
    x = LEXT[sym];
    while (nb < x) { bits |= (s[p++] || 0) << nb; nb += 8; }
    len = LBASE[sym] + (bits & ((1 << x) - 1)); bits >>>= x; nb -= x;
    while (nb < db) { bits |= (s[p++] || 0) << nb; nb += 8; }
    e = dt[bits & dm]; l = e & 15;
    if (!l) throw new Error('sfa: bad distance');
    bits >>>= l; nb -= l; sym = e >> 4;
    x = DEXT[sym];
    while (nb < x) { bits |= (s[p++] || 0) << nb; nb += 8; }
    dist = DBASE[sym] + (bits & ((1 << x) - 1)); bits >>>= x; nb -= x;
    for (l = o - dist, len += o; o < len;) out[o++] = out[l++];
  }
  this.p = p; this.o = o; this.bits = bits; this.nb = nb;
};

/** Start reading a file: call .step(ms) until true, then use .doc and SFA.mesh()/SFA.stream(). */
function File(buffer) {
  var u = new Uint8Array(buffer);
  if (u.length < 8 || u[0] !== 83 || u[1] !== 70 || u[2] !== 65 || u[3] !== 49) throw new Error('sfa: not an asset file');
  this.inf = new Inflater(u, 8, (u[4] | (u[5] << 8) | (u[6] << 16) | (u[7] << 24)) >>> 0);
  this.doc = null; this.raw = null; this.base = 0;
}

File.prototype.step = function (ms) {
  if (this.doc) return true;
  if (!this.inf.step(ms)) return false;
  var raw = this.inf.out, n = (raw[0] | (raw[1] << 8) | (raw[2] << 16) | (raw[3] << 24)) >>> 0, s = [], i;
  for (i = 0; i < n; i += 8192) s.push(String.fromCharCode.apply(null, raw.subarray(4 + i, 4 + Math.min(n, i + 8192))));
  this.doc = JSON.parse(s.join(''));
  this.raw = raw; this.base = 4 + n; this.inf = null;
  return true;
};

var CTOR = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, f32: Float32Array };
var SIZE = { u8: 1, i8: 1, u16: 2, i16: 2, f32: 4 };

/** Decode a stream into a new typed array (interleaved components). */
function stream(file, s) {
  var out = new CTOR[s.t](s.n * s.d);
  into(file, s, out, s.d, 0, s.d);
  return out;
}

/** Decode a stream into `out` with the given element stride and offset. */
function into(file, s, out, stride, off, comps) {
  var raw = file.raw, b = file.base + s.o, n = s.n, d = s.d, c, i, k, z, acc, size = SIZE[s.t];
  if (!s.f) {
    var src = new CTOR[s.t](raw.buffer.slice(raw.byteOffset + b, raw.byteOffset + b + n * d * size));
    for (i = 0; i < n; i++) for (c = 0; c < d; c++) out[i * stride + off + c] = src[i * d + c];
    return;
  }
  for (c = 0; c < comps; c++) {
    acc = 0; k = off + c;
    if (size === 2) {
      var lo = b + c * 2 * n, hi = lo + n;
      for (i = 0; i < n; i++, k += stride) {
        z = raw[lo + i] | (raw[hi + i] << 8);
        acc = (acc + ((z >>> 1) ^ -(z & 1))) & 65535;
        out[k] = acc;
      }
    } else {
      var p = b + c * n;
      for (i = 0; i < n; i++, k += stride) {
        z = raw[p + i];
        acc = (acc + ((z >>> 1) ^ -(z & 1))) & 255;
        out[k] = acc;
      }
    }
  }
}

/** Octahedral pairs in out[k], out[k+1] -> unit vector bytes in out[k..k+2]. */
function unoct(out, stride, off, n) {
  for (var i = 0, k = off; i < n; i++, k += stride) {
    var x = out[k] / 127, y = out[k + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      var t = x;
      x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
      y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1);
    }
    var s = 127 / Math.sqrt(x * x + y * y + z * z);
    out[k] = Math.round(x * s); out[k + 1] = Math.round(y * s); out[k + 2] = Math.round(z * s);
  }
}

/** Byte offsets of the two vertex layouts. */
var LAYOUT = {
  rigid: { stride: 28, pos: 0, nrm: 8, tan: 12, uv: 16, luv: 20, col: 24 },
  skin: { stride: 32, pos: 0, nrm: 8, tan: 12, uv: 16, col: 20, joints: 24, weights: 28 }
};

/**
 * Build the interleaved vertex buffer for a mesh descriptor.
 *   pos u16x4 (xyz * q[3] + q[0..2] = metres, w = extra 0..65535), nrm i8x4n, tan i8x4n (w = +-1),
 *   uv i16x2n (* us + uo), luv u16x2n | joints u8x4 + weights u8x4n, col u8x4n.
 */
function mesh(file, d) {
  var skin = !!d.j, L = skin ? LAYOUT.skin : LAYOUT.rigid, st = L.stride, n = d.nv, i, k;
  var buf = new ArrayBuffer(n * st), u16 = new Uint16Array(buf), i16 = new Int16Array(buf), u8 = new Uint8Array(buf), i8 = new Int8Array(buf);
  into(file, d.p, u16, st >> 1, L.pos >> 1, 3);
  if (d.e) into(file, d.e, u16, st >> 1, (L.pos >> 1) + 3, 1);
  into(file, d.nr, i8, st, L.nrm, 2); unoct(i8, st, L.nrm, n);
  into(file, d.tn, i8, st, L.tan, 2);
  var sg = stream(file, d.tn);
  unoct(i8, st, L.tan, n);
  for (i = 0, k = L.tan + 3; i < n; i++, k += st) i8[k] = sg[i * 3 + 2] ? -127 : 127;
  into(file, d.uv, i16, st >> 1, L.uv >> 1, 2);
  into(file, d.c, u8, st, L.col, 4);
  if (skin) { into(file, d.j, u8, st, L.joints, 4); into(file, d.w, u8, st, L.weights, 4); }
  else if (d.lu) into(file, d.lu, u16, st >> 1, L.luv >> 1, 2);
  return { vb: buf, ib: stream(file, d.i), nv: n, ni: d.ni, skin: skin, layout: L, q: d.q, us: d.us, uo: d.uo, bb: d.bb, mat: d.mat, fl: d.fl || 0, name: d.name || '' };
}

module.exports = { File: File, stream: stream, mesh: mesh, LAYOUT: LAYOUT, Inflater: Inflater };
