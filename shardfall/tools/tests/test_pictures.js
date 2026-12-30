'use strict';
/** What the painted pictures show: nothing that reads as a sun with rays or as a chrysanthemum crest, and writing only in standard characters. */
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..', '..'), SUB = path.join(ROOT, 'minigame', 'sub'), ART = path.join(ROOT, 'tools', 'art');

/** Baseline JPEG, as the painting scripts save it -> {w, h, at(x, y) -> [r, g, b]}. */
function jpeg(file) {
  var d = fs.readFileSync(file), Q = [], H = {}, C = [], cos = [], Z = [], p = 2, w = 0, h = 0, hm = 1, vm = 1, bits = 0, n = 0, i, j, k, m, x, y, s, t, len;
  for (s = 0; s < 15; s++) for (i = 0; i <= s; i++) { j = s & 1 ? i : s - i; if (j < 8 && s - j < 8) Z.push(j * 8 + s - j); }       // zigzag
  for (i = 0; i < 64; i++) cos.push(Math.cos((2 * (i >> 3) + 1) * (i & 7) * Math.PI / 16) * (i & 7 ? 0.5 : Math.SQRT1_2 / 2));
  function bit() {
    if (!n) { bits = d[p++]; n = 8; if (bits === 255) p++; }
    return bits >> --n & 1;
  }
  function code(T) { var c = 0, l = 0; do { c = c * 2 + bit(); l++; } while (T[l * 65536 + c] === undefined && l < 16); return T[l * 65536 + c]; }
  function value(s) { var v = 0, i; for (i = 0; i < s; i++) v = v * 2 + bit(); return s && v < 1 << s - 1 ? v - (1 << s) + 1 : v; }
  for (; d[p + 1] !== 0xda; p += 2 + len) {
    m = d[p + 1]; len = d.readUInt16BE(p + 2); k = p + 4;
    if (m === 0xdb) while (k < p + 2 + len) { t = Q[d[k++]] = []; for (i = 0; i < 64; i++) t[Z[i]] = d[k++]; }
    if (m === 0xc4) while (k < p + 2 + len) {
      t = H[d[k]] = {}; s = 0; x = k + 17;
      for (i = 1; i <= 16; i++, s *= 2) for (j = 0; j < d[k + i]; j++) t[i * 65536 + s++] = d[x++];
      k = x;
    }
    if (m === 0xc0) {
      h = d.readUInt16BE(k + 1); w = d.readUInt16BE(k + 3);
      for (i = 0; i < d[k + 5]; i++) { t = d[k + 7 + i * 3]; C.push({ h: t >> 4, v: t & 15, q: Q[d[k + 8 + i * 3]], dc: 0 }); hm = Math.max(hm, t >> 4); vm = Math.max(vm, t & 15); }
      C.forEach(function (c) { c.w = Math.ceil(w / 8 / hm) * 8 * c.h; c.d = new Float32Array(c.w * Math.ceil(h / 8 / vm) * 8 * c.v); });
    }
    if (m > 0xc0 && m < 0xc4 || m === 0xdd) throw new Error(path.basename(file) + ' is not a plain baseline picture');
  }
  C.forEach(function (c, i) { t = d[p + 6 + i * 2]; c.T = [H[t >> 4], H[16 + (t & 15)]]; });
  p += 2 + d.readUInt16BE(p + 2);
  var b = new Float32Array(64), r = new Float32Array(64);
  function block(c, X, Y) {
    var i, j, k, s, a;
    b.fill(0); b[0] = (c.dc += value(code(c.T[0]))) * c.q[0];
    for (k = 1; k < 64; k++) { s = code(c.T[1]); if (!s) break; k += s >> 4; if (s & 15) b[Z[k]] = value(s & 15) * c.q[Z[k]]; }
    for (i = 0; i < 64; i++) { for (a = 0, j = 0; j < 8; j++) a += b[(i & 56) + j] * cos[(i & 7) * 8 + j]; r[i] = a; }                    // rows, then columns
    for (i = 0; i < 64; i++) { for (a = 0, j = 0; j < 8; j++) a += r[j * 8 + (i & 7)] * cos[(i >> 3) * 8 + j]; c.d[(Y + (i >> 3)) * c.w + X + (i & 7)] = a + 128; }
  }
  for (y = 0; y < Math.ceil(h / 8 / vm); y++) for (x = 0; x < Math.ceil(w / 8 / hm); x++) C.forEach(function (c) {
    for (j = 0; j < c.v; j++) for (i = 0; i < c.h; i++) block(c, (x * c.h + i) * 8, (y * c.v + j) * 8);
  });
  function get(c, x, y) { return c.d[(y * c.v / vm | 0) * c.w + (x * c.h / hm | 0)]; }
  return { w: w, h: h, at: function (x, y) {
    var Y = get(C[0], x, y), U = get(C[1], x, y) - 128, V = get(C[2], x, y) - 128;
    return [Y + 1.402 * V, Y - 0.344136 * U - 0.714136 * V, Y + 1.772 * U];
  } };
}

/** Red paint in a part of a picture: share of its area, and share of the largest patch that hangs together. */
function red(p, x0, y0, x1, y1) {
  var w = x1 - x0, h = y1 - y0, m = new Uint8Array(w * h), n = 0, big = 0, i, j, c, q, a;
  for (i = 0; i < w * h; i++) { c = p.at(x0 + i % w, y0 + (i / w | 0)); if (c[0] > 90 && c[0] > 1.9 * c[1] && c[0] > 1.9 * c[2]) { m[i] = 1; n++; } }
  for (i = 0; i < w * h; i++) if (m[i]) {
    for (q = [i], m[i] = 0, a = 0; q.length; a++) {
      j = q.pop();
      [j % w ? j - 1 : -1, (j + 1) % w ? j + 1 : -1, j - w, j + w].forEach(function (k) { if (m[k]) { m[k] = 0; q.push(k); } });
    }
    big = Math.max(big, a);
  }
  return [100 * n / w / h, 100 * big / w / h];
}

/** Share of the picture in percent that is blue: more light in blue than in red, seen as a colour and not as a shade of grey. */
function blue(p) {
  var x, y, c, n = 0, all = 0;
  for (y = 1; y < p.h; y += 3) for (x = 1; x < p.w; x += 3) { c = p.at(x, y); all++; if (c[2] > c[0] + 5 && c[2] > 1.05 * c[0]) n++; }
  return 100 * n / all;
}

module.exports = function (T) {
  T.test('fans and scraps of paper: red only in blossoms and brush strokes, no disc and no rays', function () {
    var fan = jpeg(path.join(SUB, 'arms', 'arm_fan_a.jpg'));
    // picture, its place, most red in all, most red in one piece (percent)
    [['Gale Fan, side towards the holder', fan, 0, 512, 1024, 1024, 13, 4], ['Gale Fan, side towards the opponent', fan, 0, 0, 1024, 512, 13, 6],
      ['paper scrap', jpeg(path.join(SUB, 'core', 'prop_set_a.jpg')), 0, 330, 160, 512, 6, 2]].forEach(function (c) {
      var r = red(c[1], c[2], c[3], c[4], c[5]);
      T.less(r[0], c[6], c[0] + ', red area in percent'); T.less(r[1], c[7], c[0] + ', largest red patch in percent'); T.info(r[0].toFixed(1) + ' / ' + r[1].toFixed(1));
    });
  });

  T.test('the skies are bone, brass and silver, nowhere blue', function () {
    ['core/sky_lobby.jpg', 'core/lobby_far_a.jpg', 'core/lm_lobby.jpg', 'court/sky.jpg', 'foundry/sky.jpg', 'hollow/sky.jpg'].forEach(function (f) { var v = blue(jpeg(path.join(SUB, f))); T.less(v, 0.5, f + ', blue in percent'); });
  });

  T.test('Chinese painted into pictures is written in standard characters, the gate bears the name of its court', function () {
    var d = new TextDecoder('gb2312'), set = {}, a, b, seen = 0, src = {};
    for (a = 0xb0; a < 0xf8; a++) for (b = 0xa1; b < 0xff; b++) set[d.decode(new Uint8Array([a, b]))] = 1;                          // GB 2312 holds no traditional forms
    fs.readdirSync(ART).filter(function (f) { return /\.py$/.test(f); }).forEach(function (f) {
      src[f] = fs.readFileSync(path.join(ART, f), 'utf8');
      (src[f].match(/[\u3400-\u9fff]/g) || []).forEach(function (c) { seen++; T.ok(set[c], f + ': ' + c + ' is not a standard character'); });
    });
    T.ok(seen > 2, 'the painting scripts were not read'); T.info(seen + ' characters');
    a = /text_mask\('([^']+)'/.exec(src['ff_whitebell_tex.py'])[1]; b = require(path.join(ROOT, 'minigame', 'js', 'i18n')).ZH['Whitebell Pass'];
    T.ok(a === b, 'the plaque reads ' + a + ', the court is called ' + b);
  });
};
