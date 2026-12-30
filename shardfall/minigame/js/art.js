'use strict';
/**
 * The paintings as named crops: title, first page of the story and share picture in the main package (minigame/art), the others in a package of their own (sub/keys), and the weather that drifts over them.
 *   Art.pic(ui, 'bell', x, y, w, h, { a, pan: seconds since it appeared, fx, fy, z, soft, col, c2 })
 * A picture fades in when its file arrives; until then a quiet wash of the right colour stands in for it.
 */
var Loader = require('./loader');

// file, focus (0..1 of the picture), zoom, stand-in colours (top, bottom)
var CROPS = {
  crest: ['keyA_crest', 0.5, 0.47, 1, 0xcfc2ac, 0x7a5f41],
  title: ['key1_title', 0.5, 0.5, 1, 0x7d6a78, 0x2a2028],
  crane: ['key1_title', 0.66, 0.34, 1.8, 0x8c7480, 0x3a2a30],
  court: ['key2_court', 0.5, 0.5, 1, 0x55697c, 0x232a33],
  bell: ['key2_court', 0.8, 0.3, 1.9, 0x4d6075, 0x28262b],
  foundry: ['key3_foundry', 0.5, 0.5, 1, 0x9a6040, 0x3a201a],
  cloth: ['key3_foundry', 0.7, 0.25, 1.7, 0xa86a35, 0x4a2418],
  hollow: ['key4_hollow', 0.5, 0.5, 1, 0x3d3a63, 0x181630],
  gate: ['key4_hollow', 0.74, 0.4, 1.9, 0x3b3a66, 0x1b1a34],
  letter: ['key4_hollow', 0.33, 0.42, 1.8, 0x3f3a62, 0x1a1730],
  sunken: ['key9_sunken', 0.5, 0.5, 1, 0x8c7657, 0x2b241c],
  duo: ['key5_duo', 0.5, 0.42, 1, 0x2d2b2f, 0x1c1a1e],
  ibis: ['key5_duo', 0.325, 0.27, 2.0, 0x2d2b2f, 0x1c1a1e],
  hart: ['key5_duo', 0.655, 0.25, 2.0, 0x2d2b2f, 0x1c1a1e],
  echo: ['key7_echo', 0.5, 0.5, 1, 0x4b3f45, 0x1c1719],
  fan: ['key8_fan', 0.5, 0.5, 1, 0x3a3358, 0x17142a]
};
var WEATHER = { court: 'snow', bell: 'snow', foundry: 'dust', cloth: 'dust', hollow: 'petal', gate: 'petal', letter: 'petal', sunken: 'dust', fan: 'petal', crest: 'dust', title: 'paper', crane: 'paper', echo: 'leaf', duo: 'paper' };

var Art = {};
var seen = {};               // file -> time of its first frame on screen, for the fade-in

var FIRST = { keyA_crest: 1, key1_title: 1, key5_duo: 1 };
function path(name) { var f = CROPS[name][0]; return (FIRST[f] ? 'art/' : 'sub/keys/') + f + '.jpg'; }

/** Ask for the pictures (safe to call every frame) and unpack them for up to ms milliseconds. */
Art.pump = function (ms) {
  Loader.need('art');
  if (!Loader.done('art')) { Loader.step(ms); return; }
  if (Loader.done('core')) { Loader.need('keys'); if (!Loader.done('keys')) Loader.step(ms); }       // the game itself goes first
};

Art.has = function (name) { return Loader.has(path(name)); };

var _o = { fx: 0, fy: 0, z: 1, a: 1, col: 0xffffff, c2: 0xffffff, soft: 0, r: 0, flip: false };

Art.pic = function (ui, name, x, y, w, h, o) {
  var c = CROPS[name] || CROPS.title, p = path(name), a = o && o.a !== undefined ? o.a : 1, k = 0, t = o && o.pan !== undefined ? o.pan : -1;
  var soft = (o && o.soft) || 0;
  if (Loader.has(p)) { if (seen[p] === undefined) seen[p] = ui.time; k = Math.min(1, (ui.time - seen[p]) / 0.5); }
  if (k < 1) ui.rect(x, y, w, h, c[4], { c2: c[5], a: a, soft: soft });
  if (k <= 0) return;
  // a slow push-in with a little sideways drift; it never stops abruptly
  var s = t < 0 ? 0 : 1 - Math.exp(-t / 14);
  _o.fx = (o && o.fx !== undefined ? o.fx : c[1]) + (t < 0 ? 0 : (s - 0.35) * 0.03);
  _o.fy = o && o.fy !== undefined ? o.fy : c[2];
  _o.z = (o && o.z !== undefined ? o.z : c[3]) * (1.0 + (t < 0 ? 0 : 0.045 + 0.075 * s));
  _o.a = a * k;
  _o.col = o && o.col !== undefined ? o.col : 0xffffff;
  _o.c2 = o && o.c2 !== undefined ? o.c2 : _o.col;
  _o.soft = soft;
  _o.r = (o && o.r) || 0;
  _o.flip = !!(o && o.flip);
  ui.pic(p, x, y, w, h, _o);
};

function fract(v) { return v - Math.floor(v); }

/** Weather over a painting. Every flake is a function of time and its number, so there is nothing to keep. */
Art.weather = function (ui, name, t, a) {
  var kind = WEATHER[name], W = ui.W, H = ui.H, i, n = kind === 'snow' ? 64 : (kind === 'dust' ? 40 : 26);
  if (!kind || a <= 0) return;
  for (i = 0; i < n; i++) {
    var r1 = fract(i * 0.7548777 + 0.13), r2 = fract(i * 0.5698403 + 0.31), r3 = fract(i * 0.381966 + 0.77), near = 0.4 + r3 * r3 * 1.5, x, y, an, l;
    if (kind === 'snow') {
      x = fract(r1 + t * 0.012 * near + Math.sin(t * 0.7 + i) * 0.006) * (W + 40) - 20;
      y = fract(r2 + t * 0.055 * near) * (H + 30) - 15;
      ui.circle(x, y, 0.9 * near + 0.5, 0xffffff, a * (0.35 + 0.4 * r3), 0, 0.5 * near);
    } else if (kind === 'dust') {
      x = fract(r1 + t * 0.02 * near) * (W + 40) - 20;
      y = fract(r2 - t * 0.016 * near + Math.sin(t * 0.5 + i * 1.7) * 0.01) * (H + 30) - 15;
      ui.circle(x, y, 0.7 * near + 0.3, i % 3 ? 0xffd68a : 0xffa24d, a * (0.25 + 0.35 * r3) * (0.7 + 0.3 * Math.sin(t * 2 + i)), 0, 0.6);
    } else {
      // petals, maple leaves and paper scraps tumble: their width follows the turn
      x = fract(r1 + t * 0.028 * near) * (W + 60) - 30;
      y = fract(r2 + t * 0.034 * near + Math.sin(t * 0.9 + i) * 0.012) * (H + 40) - 20;
      an = t * (0.5 + r1 * 0.7) + i; l = (kind === 'petal' ? 6.5 : 8) * (0.55 + near * 0.5);
      ui.flake(kind === 'petal' ? 'petal' : (kind === 'leaf' ? 'maple' : 'scrap'), x, y, l, an, Math.sin(t * (1.1 + r2) + i * 2.1),
        kind === 'petal' ? (i % 3 ? 0xf6c6cf : 0xfbe9e6) : (kind === 'leaf' ? (i % 3 ? 0xc0452e : 0xe0923f) : (i % 3 ? 0xf1e2c4 : 0xfaf1dc)), a * (0.6 + 0.4 * r3));
    }
  }
};

module.exports = Art;
