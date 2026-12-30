'use strict';
/**
 * Full-screen title and loading pictures, drawn while assets are being fetched and unpacked.
 */
var P = require('./platform');
var M = require('./math');
var D = require('./data');
var UI = require('./ui');
var T = require('./i18n');
var Art = require('./art');
var Loader = require('./loader');
var F = require('./folds');

var C = UI.COL;
var INK = 0x120c10, EARTH = 0x1c130c;
var WEATHER_T = 0;

var Splash = {};

/** Progress as a gold thread; a paper crane carries the end of it. */
function thread(ui, x, y, w, p, t, a) {
  p = M.clamp01(p);
  ui.rect(x, y - 0.4, w, 0.8, C.leaf, { a: 0.4 * a });
  ui.brush('line', x - 2, y - 3.2, Math.max(10, w * p + 4), 6.4, C.leaf, 0.95 * a);
  ui.icon('crane', x + w * p + 5, y - 9 + Math.sin(t * 2.6) * 1.6, 24, 0xfbe7bd, a, Math.sin(t * 2.6 + 0.6) * 0.08);
}

/**
 * The name of the game. y = centre of the letters. The registered name stands there in every language: the platform compares
 * the title screen with it letter by letter. In English the international name follows in small letters, 46 k below.
 * day: dark letters on a bright sky. The seal beside it shows a picture and no characters, and no other line stands near it.
 */
Splash.logo = function (ui, cx, y, k, a, day) {
  var w = ui.text(T.ZH.SHARDFALL, cx - 10 * k, y, 66 * k, day ? 0x33241a : 0xfff3dc, { al: 'c', st: 3, a: a, sh: day ? 0 : 0.6, c2: day ? 0x4a3322 : 0xf3d9a8 }), sx = cx + w / 2 + 11 * k, sy = y + 13 * k;
  ui.seal(sx, sy, 29 * k, '', { a: a });
  ui.icon('crane', sx, sy, 23 * k, 0xf9ead0, a);
  if (T.lang !== 'zh') ui.text(T('SHARDFALL'), cx, y + 46 * k, 17 * k, day ? 0x4a3322 : 0xf6dfb4, { al: 'c', st: 2, ls: 8 * k, a: a, sh: day ? 0 : 0.6 });
  return w;
};

/** Title screen during boot. Clears the canvas itself; prog 0..1. */
Splash.boot = function (ui, dt, t, prog) {
  var gl = P.gl, W, H, a = M.clamp01(t / 0.5), bw, by;
  Art.pump(6);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, P.canvas.width, P.canvas.height);
  gl.clearColor(0.07, 0.05, 0.065, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  ui.begin(dt);
  W = ui.W; H = ui.H;
  WEATHER_T += dt;
  // one figure on a ridge under a pale sun; the name stands in the empty sky
  Art.pic(ui, 'crest', 0, 0, W, H, { pan: t });
  Art.weather(ui, 'crest', WEATHER_T, 0.5 * a);
  ui.rect(0, H * 0.6, W, H * 0.4 + 1, EARTH, { a: 0, a2: 0.92 });
  by = H - 62;
  Splash.logo(ui, W / 2, H * 0.25, 1, a, true);
  bw = Math.min(300, W * 0.44);
  thread(ui, W / 2 - bw / 2, by, bw, prog, t, a);
  ui.text(prog < 1 ? T('Folding the paper...') : T('Ready'), W / 2, by + 13, 10, C.dim, { al: 'c', st: 0, a: a });
  // the healthy-gaming advice stands on the title screen of every mini game, in its official Chinese wording and in every language
  // of ours; the age mark only if one is set
  if (D.AGE_RATING && P.ageMark()) ui.ageBadge(ui.safeL + 16, 14, D.AGE_RATING);
  ui.text(T.ADVICE[0], W / 2, H - 27, 9.5, 0xffffff, { al: 'c', st: 0, a: 0.85, ls: 0.6 });
  ui.text(T.ADVICE[1], W / 2, H - 12.5, 9.5, 0xffffff, { al: 'c', st: 0, a: 0.85, ls: 0.6 });
  ui.end();
};

/**
 * Drawn over the menu while a match is prepared (inside ui.begin/end).
 * t = seconds since the start, prog 0..1, cfg = { map, mode, story, mut } and a = fade 0..1.
 */
Splash.loading = function (ui, t, prog, cfg, a) {
  var W = ui.W, H = ui.H, zh = T.lang === 'zh', map = D.MAPS[cfg.map], ch = cfg.story && cfg.story.chapter, tip, x, y, w, bw, id, f, k;
  WEATHER_T += ui.dt;
  // the weapons travel in a package of their own: the thread shows the slower of the two
  if (Loader.coming && Loader.coming('arms')) prog = Math.min(prog, Loader.need('arms').prog);
  if (Splash._last !== cfg) { Splash._last = cfg; Splash._tip = Math.random() < 0.4 ? map.tip : M.pick(D.TIPS); }
  tip = T.of(Splash._tip);
  ui.alpha = a;
  Art.pic(ui, cfg.map, 0, 0, W, H, { pan: t });
  Art.weather(ui, cfg.map, WEATHER_T, 0.9);
  ui.rect(0, H * 0.42, W, H * 0.58 + 1, INK, { a: 0, a2: 0.95 });
  ui.fade(0, 0, W * 0.5, H, INK, 0.55, 0);
  x = ui.safeL + 34; w = W - ui.safeR - 34 - x; k = x;

  var kicker = cfg.run ? T('The Crossing') + '  ·  ' + T.of(['第 ' + T.num(cfg.run.stage) + ' 程', 'Stage ' + cfg.run.stage]) : ch ? T('Fold {n}', T.num(cfg.story.index + 1)) + '  ·  ' + T(ch.name) : (cfg.mut && D.MUTATORS[cfg.mut] ? T("Today's Twist") + '  ·  ' + T(D.MUTATORS[cfg.mut].name) : T(D.MODES[cfg.mode].name) + '  ' + D.MODES[cfg.mode].tag);
  // the court's name, wide and quiet
  ui.text(kicker, x, H * 0.36 - 40, 12.5, C.leaf, { st: 1, sh: 0.6, ls: zh ? 3 : 0.6 });
  ui.text(T(map.name), x, H * 0.36, zh ? 52 : 40, 0xfff3dc, { st: 2, sh: 0.7, ls: zh ? 22 : 4 });
  ui.rect(x + 2, H * 0.36 + 42, 26, 2, C.redHi);

  y = H - 78;
  // what a runner carries with him
  if (cfg.run) for (id in cfg.run.lv) if ((f = F.get(id)) && k < x + w - 70) { ui.text(T.of(f.name), k, y - 32, 12.5, F.SCHOOLS[f.school] ? F.SCHOOLS[f.school].col : C.leaf, { st: 2, sh: 0.6 }); k += ui.measure(T.of(f.name), 12.5, 2) + 16; }
  ui.text(T.of(map.desc), x, y - 6, 15, 0xfaf0dd, { st: 2, sh: 0.5, maxW: w });          // one line: a second one would run into the tip
  ui.text(T('Tip'), x, y + 23, 11, C.leaf, { st: 2 });
  ui.text(tip, x + ui.measure(T('Tip'), 11, 2) + 10, y + 23, 11, C.dim, { st: 0, maxW: w - 40 });
  bw = w;
  thread(ui, x, H - 26, bw, prog, t, 1);
  ui.alpha = 1;
};

module.exports = Splash;
