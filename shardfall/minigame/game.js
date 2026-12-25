'use strict';
/**
 * SHARDFALL — entry point for the WeChat Mini Game runtime.
 * Boots the platform layer, owns the main loop and switches between menu and match.
 */
var P = require('./js/platform');
var M = require('./js/math');
var D = require('./js/data');
var S = require('./js/save');
var T = require('./js/i18n');
var R = require('./js/renderer');
var UI = require('./js/ui');
var FX = require('./js/fx');
var Audio = require('./js/audio');
var Assets = require('./js/assets');
var Match = require('./js/match');
var Screens = require('./js/screens');
var Splash = require('./js/splash');
var Loader = require('./js/loader');

var C = UI.COL;
// Low keeps the canvas's own anti-aliasing and skips every extra pass. Medium and High render through the
// post-processing chain (bloom, colour grade, anti-aliasing filter) and add dynamic lights and softer shadows.
var QUALITY = [
  { scale: 1.25, shadow: 0, sky: false, feat: { lights: false, pcf9: false, post: false, fxaa: false, wide: false } },
  { scale: 1.6, shadow: 1024, sky: true, feat: { lights: true, pcf9: false, post: true, fxaa: true, wide: false } },
  { scale: 2, shadow: 2048, sky: true, feat: { lights: true, pcf9: true, post: true, fxaa: true, wide: true } }
];

var G = {
  r: null, ui: null, fx: null,
  state: 'boot',
  match: null, screens: null, pending: null,
  bootT: 0, loadT: 0, fade: 0,
  hidden: false,
  quality: 1, qLock: false, qT: 0, qFrames: 0, qSince: 0,
  lastMap: '',
  errors: 0, fatal: null,
  tipIdx: 0
};

var raf = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame : function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
var last = 0;

/* ---------------------------------------------------------------- quality */

function applyQuality(level) {
  level = M.clamp(level, 0, 2);
  G.quality = level;
  var q = QUALITY[level];
  P.setResolution(q.scale);
  G.r.setShadowQuality(q.shadow);
  G.r.setFeatures(q.feat);
  G.r.hqSky = q.sky;
  G.ui.resize();
}

function settingsQuality() {
  var q = S.d.settings.quality;
  return (q === 0 || q === 1 || q === 2) ? q : -1;
}

/** In Auto mode, step the quality down when the frame rate sags and carefully back up when there is headroom. */
function adaptQuality(dt) {
  if (settingsQuality() !== -1 || G.state !== 'match' || !G.match || G.match.paused) return;
  G.qT += dt; G.qFrames++; G.qSince += dt;
  if (G.qT < 2.5) return;
  var fps = G.qFrames / G.qT;
  G.qT = 0; G.qFrames = 0;
  if (fps < 41 && G.quality > 0) {
    if (G.qSince < 9) G.qLock = true;       // the last upgrade did not hold
    applyQuality(G.quality - 1); G.qSince = 0;
  } else if (fps > 57 && G.quality < 2 && !G.qLock && G.qSince > 8) {
    applyQuality(G.quality + 1); G.qSince = 0;
  }
}

G.saveSettings = function () {
  var s = S.d.settings;
  S.save();
  Audio.setVolumes(s.sfx, s.music);
  var q = settingsQuality();
  if (q !== -1 && q !== G.quality) applyQuality(q);
};

/* ------------------------------------------------------------- match flow */

/**
 * opts: none for the mode picked in the lobby, { arcade: true } for today's Arcade twist,
 * { story: n } for chapter n of the Ascent, { again: true } to replay whatever was played last.
 */
G.startMatch = function (opts) {
  if (G.state !== 'menu') return;
  var d = S.d, map, mode = d.mode, ranked = d.ranked, mut = '', story = null;
  if (opts && opts.again) opts = G.lastOpts;
  G.lastOpts = opts || null;
  do { map = M.pick(D.MAP_IDS); } while (map === G.lastMap && D.MAP_IDS.length > 1);
  if (d.matches === 0) map = 'court';
  if (opts && opts.arcade) { mode = 'arcade'; ranked = false; mut = D.arcadeOf(S.dayNumber()); }
  else if (opts && opts.story >= 0 && D.STORY[opts.story]) {
    story = { index: opts.story, chapter: D.STORY[opts.story] };
    mode = 'story'; ranked = false; mut = story.chapter.mut; map = story.chapter.map;
  }
  G.lastMap = map;
  G.pending = {
    mode: mode, ranked: ranked, map: map, mut: mut, story: story,
    roster: Match.makeRoster(d, mode, ranked, { mut: mut, chapter: story && story.chapter, index: story ? story.index : 0 }),
    settings: d.settings, firstMatch: d.tutorial === 0
  };
  G.state = 'load';
  G.loadT = 0;
  for (var i = 0; i < D.MAP_IDS.length; i++) if (D.MAP_IDS[i] !== map) Loader.free(D.MAP_IDS[i]);   // one court in memory at a time
};

function endMatch() {
  var m = G.match, res = m.result;
  G.match = null;
  m.dispose();
  var out = S.applyMatch(res);
  G.state = 'menu';
  G.fade = 1;
  G.screens.showResults(res, out);
}

/* ---------------------------------------------------------------- screens */

function drawFade() {
  if (G.fade <= 0.001) return;
  G.ui.rect(0, 0, G.ui.W, G.ui.H, 0x04060e, { a: Math.min(1, G.fade) });
}

/* -------------------------------------------------------------- main loop */

function step(dt) {
  var ui = G.ui, ev = P.events;
  P.pollPointerLock();
  ui.feed(ev);

  if (G.state === 'boot') {
    G.bootT += dt;
    var core = Loader.need('core');
    Loader.step(10);
    if (core.error && G.bootT > (G.retryAt || 0)) { G.retryAt = G.bootT + 2; Loader.free('core'); }   // try a failed download again
    var prog = Math.min(Audio.genStep(11), core.prog);
    Splash.boot(G.ui, dt, G.bootT, prog);
    if (prog >= 1 && G.bootT > (T.lang === 'zh' ? 2.4 : 0.9)) {
      G.screens = new Screens(G);
      G.screens.enter('lobby');
      G.state = 'menu';
      G.fade = 1;
    }
  } else if (G.state === 'menu' || G.state === 'load') {
    Assets.updateIcons(S.finishOf);
    var scr = G.screens;
    var job = null;
    if (G.state === 'load') {
      G.loadT += dt; G.fade = Math.min(1, G.loadT / 0.3);
      job = Loader.need(G.pending.map);
      Loader.step(8);
      if (job.error && G.loadT > 1) {
        Loader.free(G.pending.map);
        G.pending = null; G.state = 'menu';
        scr.say(T('Could not load the arena. Check your connection and try again.'), C.red);
      }
    }
    else G.fade = Math.max(0, G.fade - dt * 2.5);
    scr.update(dt);
    scr.render();
    ui.begin(dt);
    if (G.state === 'load') ui.inputOn = false;
    scr.draw();
    drawFade();
    if (job && G.state === 'load') Splash.loading(ui, G.loadT, job.prog, G.pending, G.fade);
    ui.end();
    if (job && job.done && G.state === 'load' && G.loadT > 0.45) {
      G.match = new Match(G, G.pending);
      G.pending = null;
      G.state = 'match';
      G.fade = 1;
      G.qT = 0; G.qFrames = 0;
    }
  } else if (G.state === 'match') {
    var m = G.match;
    Assets.updateIcons(S.finishOf);
    m.update(dt);
    m.render();
    ui.begin(dt);
    m.hud.draw();
    G.fade = Math.max(0, G.fade - dt * 2);
    drawFade();
    ui.end();
    adaptQuality(dt);
    if (m.done) endMatch();
  }
  ev.length = 0;
  P.keyPresses.length = 0;
}

function recover(e) {
  G.errors++;
  if (typeof console !== 'undefined' && console.error) console.error('[shardfall] frame error', e && e.stack ? e.stack : e);
  P.events.length = 0; P.keyPresses.length = 0;
  if (G.errors > 6) { G.fatal = e; return; }
  // fall back to the lobby instead of freezing on a broken frame
  try {
    if (G.match) { var m = G.match; G.match = null; m.dispose(); }
    G.pending = null;
    if (G.screens) { G.state = 'menu'; G.screens.result = null; G.screens.popups.length = 0; G.screens.capAnim = null; G.screens.cards = null; G.screens.enter('lobby'); G.screens.say(T('Something went wrong. Back to the lobby.'), C.red); }
  } catch (e2) { G.fatal = e2; }
}

function frame() {
  raf(frame);
  var now = P.now(), dt = (now - last) / 1000;
  last = now;
  if (G.hidden || G.fatal) return;
  if (!(dt > 0)) dt = 0.001;
  if (dt > 0.1) dt = 0.1;
  G.r.time += dt;
  try {
    step(dt);
    if (G.errors > 0 && G.state !== 'boot') G.errors = Math.max(0, G.errors - dt * 0.2);
  } catch (e) { recover(e); }
}

function boot() {
  if (!P.init()) {
    if (typeof wx !== 'undefined' && wx.showModal) wx.showModal({ title: 'SHARDFALL', content: 'This device does not support WebGL, which the game needs to run.', showCancel: false });
    return;
  }
  S.load();
  var s = S.d.settings;
  T.setLang(s.lang || (P.language.indexOf('zh') === 0 ? 'zh' : 'en'));
  P.shareTitle = T('SHARDFALL') + ' · ' + T('Sky arena duels you can play right inside WeChat');
  P.setResolution(QUALITY[1].scale);
  G.r = new R.Renderer(P.gl, P);
  G.ui = new UI(P.gl, P, G.r);
  G.fx = new FX();
  G.ui.onClick = function (snd) { Audio.play(snd || 'tap', 0.6); if (S.d.settings.haptics && snd !== 'back') P.vibrate('light'); };
  var q = settingsQuality();
  applyQuality(q === -1 ? 1 : q);
  Loader.init(P.gl);
  Audio.init(s.sfx, s.music);
  Assets.init(G.r);
  P.onResize = function () { applyQuality(G.quality); };
  // low memory: step the render quality down once and stop Auto from raising it again
  P.onMemoryWarning = function () { G.qLock = true; if (settingsQuality() === -1 && G.quality > 0) applyQuality(G.quality - 1); };
  P.onHide(function () { G.hidden = true; if (G.match) G.match.setPaused(true); S.save(); });
  P.onShow(function () { G.hidden = false; last = P.now(); });
  if (P.isShim && wx.__expose) wx.__expose(G);   // browser preview only: lets automated tests drive the game
  last = P.now();
  raf(frame);
}

boot();
