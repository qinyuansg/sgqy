'use strict';
/**
 * Full-screen title and loading pictures, drawn while assets are being fetched and unpacked.
 */
var P = require('./platform');
var D = require('./data');
var UI = require('./ui');
var T = require('./i18n');

var C = UI.COL;

var Splash = {};

/** Title screen during boot. Clears the canvas itself; prog 0..1. */
Splash.boot = function (ui, dt, t, prog) {
  var gl = P.gl, W, H;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, P.canvas.width, P.canvas.height);
  gl.clearColor(0.03, 0.04, 0.09, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  ui.begin(dt);
  W = ui.W; H = ui.H;
  ui.rect(0, 0, W, H, 0x0b1230, { c2: 0x05070f });
  ui.circle(W / 2, H * 0.4, 150, 0x3fe0ff, 0.06, 0, 70);
  for (var i = 0; i < 7; i++) {
    var a = i * 0.9 + t * 0.25, rr = 120 + i * 14;
    ui.icon('shard', W / 2 + Math.cos(a) * rr * 1.7, H * 0.42 + Math.sin(a * 1.3) * 60, 10 + (i % 3) * 5, i % 2 ? 0x9b7bff : 0x3fe0ff, 0.25, a);
  }
  var zh = T.lang === 'zh';
  ui.icon('shard', W / 2, H * 0.25, 40, C.cyan, 1, Math.sin(t * 1.5) * 0.1);
  ui.text(T('SHARDFALL'), W / 2, H * 0.45, 44, 0xffffff, { al: 'c', st: 2, ls: zh ? 12 : 6, c2: 0x3fe0ff, sh: 0.5 });
  ui.text(T('SKY ARENA DUELS'), W / 2, H * 0.45 + 32, 11, C.cyan, { al: 'c', st: 1, ls: 6 });
  var bw = Math.min(280, W * 0.5);
  ui.bar(W / 2 - bw / 2, H * 0.68, bw, 6, prog, C.cyan);
  ui.text(prog < 1 ? T('Tuning the arena...') : T('Ready'), W / 2, H * 0.68 + 18, 9, C.dim, { al: 'c', st: 1 });
  if (zh) {
    // title-screen notices for players in mainland China: age rating and the healthy-gaming advice
    ui.ageBadge(ui.safeL + 16, 14, D.AGE_RATING);
    ui.text(T.ADVICE[0], W / 2, H - 32, 9, 0xffffff, { al: 'c', st: 0, a: 0.8, ls: 1 });
    ui.text(T.ADVICE[1], W / 2, H - 17, 9, 0xffffff, { al: 'c', st: 0, a: 0.8, ls: 1 });
  }
  ui.end();
};

/**
 * Drawn over the menu while a match is prepared (inside ui.begin/end).
 * t = seconds since the start, prog 0..1, cfg = { map, mode, story } and a = fade 0..1.
 */
Splash.loading = function (ui, t, prog, cfg, a) {
  void t; void prog;
  ui.alpha = a;
  ui.text(T(D.MAPS[cfg.map].name).toUpperCase(), ui.W / 2, ui.H / 2 - 6, 24, 0xffffff, { al: 'c', st: 2, ls: 4 });
  ui.text(cfg.story ? T('The Warden is waiting...') : T('Matching you with AI rivals...'), ui.W / 2, ui.H / 2 + 18, 10, C.cyan, { al: 'c', st: 1, ls: 1 });
  ui.alpha = 1;
};

module.exports = Splash;
