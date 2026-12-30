'use strict';
/**
 * SHARDFALL — entry point for the WeChat Mini Game runtime.
 * Boots the platform layer, owns the main loop and switches between menu and match.
 *
 * States: boot (title picture while the core package arrives) -> menu <-> load -> match -> menu.
 * Heavy work (unpacking, uploading, building scenes, compiling shaders) always happens a few milliseconds per frame. While the
 * player is in the menu the next court is got ready in the background, so the loading picture is usually short.
 */
var P = require('./js/platform');
var M = require('./js/math');
var D = require('./js/data');
var S = require('./js/save');
var T = require('./js/i18n');
var R = require('./js/renderer');
var Scene = require('./js/scene');
var UI = require('./js/ui');
var FX = require('./js/fx');
var Audio = require('./js/audio');
var Assets = require('./js/assets');
var Match = require('./js/match');
var Screens = require('./js/screens');
var Splash = require('./js/splash');
var pace = new (require('./js/pace'))();
var Loader = require('./js/loader');
var Crossing = require('./js/crossing');
var Diary = require('./js/diary');

var C = UI.COL;
/**
 * Quality steps: renderer tier, canvas pixels per logical pixel (sharpness of the interface), 3D pixels per logical pixel.
 * Tier 0 draws straight into the canvas, so there the last number has no effect.
 */
var STEPS = [
  [0, 1.35, 9],
  [1, 2, 1.2], [1, 2, 1.45], [1, 2, 1.7],
  [2, 2, 1.7], [2, 2, 2]
];
var FIXED = [0, 2, 5];             // steps of the settings Low, Medium, High
var FIRST = 2;                     // where Auto starts on a new device
var AUTO_KEY = 'shardfall_auto_v1';
// notices of the system kind, shown by the phone's own dialog: they must work when nothing of the game is there yet
var NOTES = {
  webgl: ['当前设备不支持 WebGL，无法运行游戏。', 'This device does not support WebGL, which the game needs to run.'],
  files: ['游戏资源没有下载完成，请检查网络。连接恢复后会自动继续。', 'The game files did not arrive. Check your connection; loading goes on as soon as it is back.'],
  lost: ['系统暂时收回了显存。点“确定”重新进入游戏，进度已保存。', 'The phone took the graphics memory away. Confirm to start the game again; your progress is saved.'],
  crash: ['游戏出错了。点“确定”重新进入，进度已保存。', 'The game ran into an error. Confirm to start it again; your progress is saved.']
};

var G = {
  r: null, ui: null, fx: null,
  state: 'boot',
  match: null, screens: null, pending: null,
  bootT: 0, loadT: 0, menuT: 0, fade: 0, lostT: 0, retryAt: 0, tries: 0, asked: false,
  hidden: false,
  step: FIRST, goal: FIRST, quality: 1,                       // quality = tier in use
  made: false, again: 0, badly: 0,                            // the graphics are set up; seconds to the next try; tries that failed
  qLock: false, qT: 0, qFrames: 0, qSince: 0, qWas: 0, frugal: false,
  lobbyJob: null,
  court: { id: '', job: null, prog: 0, ready: false, error: false },
  nextMap: '', lastMap: '', lastOpts: null,
  errors: 0, fatal: null,
  ups: [], upsOf: null                                        // new levels of a run, shown at its end
};

var raf = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame : function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
var last = 0;

function notice(id, cb) { P.message(T('SHARDFALL'), NOTES[id][T.lang === 'zh' ? 0 : 1], cb); }

/* ---------------------------------------------------------------- quality */

function applyQuality(step) {
  step = M.clamp(step, 0, STEPS.length - 1);
  var q = STEPS[step];
  G.step = G.goal = step;
  Loader.half = q[0] === 0;                                    // for pictures loaded from now on
  P.setResolution(q[1]);
  G.r.res = Math.min(1, q[2] / P.scale);
  if (G.quality !== q[0]) {
    G.quality = q[0];
    G.r.setTier(q[0]);
    G.court.ready = false;                                     // its shaders have to be looked at again
  }
  G.ui.resize();
}

function settingsQuality() {
  var q = S.d.settings.quality;
  return (q === 0 || q === 1 || q === 2) ? q : -1;
}

/**
 * Auto mode: sharpness goes first, then the tier. A lower tier is applied as soon as its shaders are compiled (a few per
 * frame), a higher one waits for the end of the match, because it also needs new pictures of the court.
 */
function adaptQuality(dt) {
  var fps, up;
  if (settingsQuality() !== -1 || G.state !== 'match' || !G.match || G.match.paused) return;
  G.qT += dt; G.qFrames++; G.qSince += dt;
  if (G.goal < G.step) {
    if (STEPS[G.goal][0] === G.quality || G.r.warm(6, STEPS[G.goal][0], null, Assets.records())) { applyQuality(G.goal); G.qT = 0; G.qFrames = 0; G.qSince = 0; }
    return;
  }
  if (G.qT < 2.5) return;
  fps = G.qFrames / G.qT;
  G.qT = 0; G.qFrames = 0;
  if (G.qWas && G.qSince < 6 && fps > 26 && fps < 33 && Math.abs(fps - G.qWas) < 1.5) {
    // the last step down changed nothing: the system holds the frame rate at 30 (battery saver), so keep the better picture
    applyQuality(G.step + 1); G.qLock = true; G.qWas = 0;
    return;
  }
  G.qWas = 0;
  up = G.step < STEPS.length - 1 && STEPS[G.step + 1][0] === G.quality;
  if (fps < 41 && G.step > 0 && !(G.qLock && fps > 26)) {
    if (G.qSince < 9) G.qLock = true;                          // the last upgrade did not hold
    G.goal = G.step - 1; G.qWas = fps; G.qSince = 0;
  } else if (fps > 57 && G.step < STEPS.length - 1 && !G.qLock && G.qSince > 8) {
    G.goal = G.step + 1;
    if (up) { applyQuality(G.goal); G.qSince = 0; }
  }
}

G.saveSettings = function () {
  var s = S.d.settings;
  S.save();
  Audio.setVolumes(s.sfx, s.music);
  var q = settingsQuality();
  if (q !== -1 && FIXED[q] !== G.step) applyQuality(FIXED[q]);
};

/* ---------------------------------------------------------------- courts */

/**
 * Get a court ready, a little more with every call: package, unpacking, scene, shaders. Only one court is in memory at a time.
 * Returns { id, prog 0..1, ready, error }.
 */
function court(id, ms) {
  var c = G.court, i, pack;
  if (c.id !== id) {
    Scene.freeAll(id);
    for (i = 0; i < D.MAP_IDS.length; i++) if (D.MAP_IDS[i] !== id) Loader.free(D.MAP_IDS[i]);
    c.id = id; c.job = null; c.prog = 0; c.ready = c.error = false;
  }
  if (c.gen !== Loader.gen) c.ready = false;                   // weapons that come after the court bring shaders of their own
  if (c.ready) return c;
  pack = Loader.need(id);
  c.error = !!pack.error;
  c.prog = Math.max(c.prog, 0.6 * pack.prog);
  if (!pack.done) return c;
  if (!c.job && Scene.ready(id)) c.job = Scene.prepare(G.r, id, null);
  if (c.job) {
    try {
      if (!c.job.step(ms)) { c.prog = 0.6 + 0.35 * c.job.prog; return c; }
      if (!G.r.warm(ms, G.quality, c.job.scene, Assets.records())) { c.prog = 0.97; return c; }
    } catch (e) {
      // an unusable file must not stop the game: the match shows the plain shapes of the court instead
      if (typeof console !== 'undefined' && console.error) console.error('[shardfall] court ' + id, e && e.stack ? e.stack : e);
      Scene.reject(id);
      c.job = null;
    }
  }
  c.ready = true; c.prog = 1; c.gen = Loader.gen;
  return c;
}

/** Work that goes on behind the menu: the weapons first, then the court of the next duel. */
function background(ms, dt) {
  var arms = Loader.need('arms'), c = G.court;
  G.menuT += dt;
  if ((arms.error || c.error) && G.menuT > G.retryAt) {        // try a failed download again now and then
    G.retryAt = G.menuT + 8;
    if (arms.error) Loader.free('arms');
    if (c.error) { Loader.free(c.id); c.error = false; }
    return;
  }
  if (Assets.step(ms) && (arms.done || arms.error) && !G.frugal && !c.error && G.menuT > 0.8) court(G.nextMap, ms);
}

/** The court the player will most likely need next: after a story duel the same chapter again or the one that just opened. */
function guessNext(won) {
  var d = S.d, o = G.lastOpts, ch = o && o.story >= 0 ? D.STORY[won ? d.story.done : o.story] : null, id;
  if (ch) return ch.map;
  if (d.matches === 0) return 'court';
  if (d.way === 'crossing') { o = S.run(); if (o) return Crossing.mapOf(o); }
  do { id = M.pick(D.MAP_IDS); } while (id === G.lastMap && D.MAP_IDS.length > 1);
  return id;
}

/* ------------------------------------------------------------- match flow */

/**
 * opts: none for the mode picked in the lobby, { arcade: true } for today's Arcade twist,
 * { story: n } for chapter n of the Ascent, { again: true } to replay whatever was played last, { run: run } for the next court of
 * the Crossing.
 */
G.startMatch = function (opts) {
  if (G.state !== 'menu') return;
  if (opts && opts.run) { G.lastOpts = null; travel(opts.run); return; }
  var d = S.d, map, mode = d.mode, ranked = d.ranked, mut = '', story = null, quick = !!(opts && opts.again);
  if (opts && opts.again) opts = G.lastOpts;
  if (opts && opts.yard) { practise(opts.yard); return; }
  G.lastOpts = opts || null;
  map = d.matches === 0 ? 'court' : G.nextMap;
  if (opts && opts.arcade) { mode = 'arcade'; ranked = false; mut = D.arcadeOf(S.dayNumber()); }
  else if (opts && opts.story >= 0 && D.STORY[opts.story]) {
    story = { index: opts.story, chapter: D.STORY[opts.story] };
    mode = 'story'; ranked = false; mut = story.chapter.mut; map = story.chapter.map;
  }
  G.lastMap = map;
  G.pending = {
    mode: mode, ranked: ranked, map: map, mut: mut, story: story,
    roster: Match.makeRoster(d, mode, ranked, { mut: mut, chapter: story && story.chapter, index: story ? story.index : 0 }),
    settings: d.settings, firstMatch: d.tutorial === 0, learner: d.matches < 3, quick: quick
  };
  G.state = 'load';
  G.loadT = 0;
  if (Audio.space) Audio.space(map);                      // the sounds of the court unpack behind the loading screen
};

/** An exercise in the practice yard: always the same court, nobody else there. */
function practise(id) {
  G.lastMap = 'court';
  G.pending = {
    mode: 'duel', ranked: false, map: 'court', mut: '', story: null, yard: id,
    roster: Match.makeRoster(S.d, 'duel', false, { run: true }), settings: S.d.settings, firstMatch: false, learner: true
  };
  G.state = 'load'; G.loadT = 0;
  if (Audio.space) Audio.space('court');
}

/** Out of the yard: nothing to book any more. Into a duel at once, in the court that is loaded, if that was the wish. */
function leaveYard(y) {
  G.nextMap = y.to === 'duel' ? 'court' : guessNext(false);
  G.menuT = 0; G.retryAt = 0; G.state = 'menu'; G.fade = 1;
  G.screens.enter('lobby'); G.screens.pushLevelUps(y.ups);
  if (y.to === 'duel') G.startMatch({ again: true });
}

/** On to the court in which the run goes on. */
function travel(run) {
  var map = Crossing.mapOf(run);
  G.lastMap = map;
  G.pending = {
    mode: 'crossing', ranked: false, map: map, mut: '', story: null, run: run,
    roster: Match.makeRoster(S.d, 'crossing', false, { run: run }), settings: S.d.settings, firstMatch: false
  };
  G.state = 'load'; G.loadT = 0;
  if (Audio.space) Audio.space(map);
}

/** A run that was decided when the game broke off, but not yet rewarded: now it is. */
function settle() {
  var out = S.settleRun();
  if (!out) return;
  G.screens.kept = null; G.screens.pushLevelUps(out.ups);
  G.screens.say(T('The reward of your last run has been booked.'));
}

/** A court of the Crossing is left behind: on to the next one, back to the lobby with the run in the bag, or the end of the road. */
function endStage(res) {
  var k = res.crossing, out = S.applyCrossing(res);
  if (settingsQuality() === -1 && G.goal !== G.step) { applyQuality(G.goal); G.qSince = 0; }
  G.ups = (k.run === G.upsOf ? G.ups : []).concat(out.ups); G.upsOf = k.run;
  G.menuT = 0; G.retryAt = 0;
  if (k.next) { travel(k.run); G.loadT = 0.3; return; }        // no menu in between: the loading picture stands at once
  G.nextMap = guessNext(k.won);
  G.state = 'menu'; G.fade = 1;
  if (k.over) G.screens.showRun(res, out, G.ups); else { G.screens.enter('lobby'); G.screens.pushLevelUps(G.ups); }
  G.ups = []; G.upsOf = null;
}

function endMatch() {
  var m = G.match, res = m.result;
  G.match = null;
  m.dispose();
  if (res.crossing) { endStage(res); return; }
  if (res.yard) { leaveYard(res.yard); return; }
  var out = S.applyMatch(res);
  Diary.add(res, S.d.settings, G.ui);                          // stays on this device
  if (settingsQuality() === -1) {
    if (G.goal !== G.step) { applyQuality(G.goal); G.qSince = 0; }
    P.storageSet(AUTO_KEY, String(G.step));
  }
  G.nextMap = guessNext(res.won);
  G.state = 'menu';
  G.menuT = 0; G.retryAt = 0;
  G.fade = 1;
  G.screens.showResults(res, out);
}

/* ---------------------------------------------------------------- screens */

function drawFade() {
  if (G.fade <= 0.001) return;
  G.ui.rect(0, 0, G.ui.W, G.ui.H, 0x04060e, { a: Math.min(1, G.fade) });
}

function bootStep(dt) {
  var core = Loader.need('core'), sound = Audio.genStep(11), p = 0.6 * core.prog, ready = false, j;
  G.bootT += dt;
  if (core.error && G.bootT > G.retryAt) {                     // try a failed download again
    G.retryAt = G.bootT + 2; G.tries++;
    if (G.tries === 3) notice('files');
    Loader.free('core');
  }
  if (core.done && Assets.step(8)) {
    j = G.lobbyJob || (Scene.ready('lobby') ? (G.lobbyJob = Scene.prepare(G.r, 'lobby', null)) : null);
    ready = !j || (j.step(8) && G.r.warm(8, G.quality, j.scene, Assets.records()));
    p = 0.65 + 0.35 * (j ? j.prog : 1);
  }
  Splash.boot(G.ui, dt, G.bootT, Math.min(ready ? 1 : 0.99, 0.75 * p + 0.25 * sound));
  if (ready && sound >= 1 && G.bootT > 2.6) {                  // name, age mark and advice stand 2.4 s at least: up to 0.1 s is over before they are first drawn, and frames come a little early or late
    G.lobbyJob = null;
    G.nextMap = guessNext(false);
    G.screens = new Screens(G);
    G.screens.enter('lobby');
    settle();
    G.state = 'menu';
    G.menuT = 0; G.retryAt = 0;
    G.fade = 1;
  }
}

function menuStep(dt) {
  var ui = G.ui, scr = G.screens;
  Assets.updateIcons(S.finishOf);
  background(4, dt);
  G.fade = Math.max(0, G.fade - dt * 2.5);
  scr.update(dt);
  scr.render();
  ui.begin(dt);
  scr.draw();
  drawFade();
  ui.end();
}

function loadStep(dt) {
  var ui = G.ui, scr = G.screens, c, arms = Loader.need('arms'), hidden, whole;
  G.loadT += dt;
  G.fade = Math.min(1, G.loadT / 0.3);
  hidden = G.fade >= 1;                                        // the loading picture covers everything: all time goes into the work
  Loader.step(hidden ? 20 : 4);
  Assets.updateIcons(S.finishOf);
  whole = Assets.step(hidden ? 12 : 4);                        // everything that arrived is unpacked
  c = whole ? court(G.pending.map, hidden ? 20 : 4) : G.court;
  if (c.error && G.loadT > 1) {
    Loader.free(c.id); c.error = false; c.id = '';
    G.pending = null; G.state = 'menu';
    scr.say(T('Could not load the arena. Check your connection and try again.'), C.red);
    if (Audio.space) Audio.space(null);
  }
  if (hidden) G.r.blank(); else { scr.update(dt); scr.render(); }
  ui.begin(dt);
  if (G.state === 'load') ui.inputOn = false;
  if (!hidden) scr.draw();
  drawFade();
  if (G.state === 'load') Splash.loading(ui, G.loadT, c.id === G.pending.map ? c.prog : 0, G.pending, G.fade);
  ui.end();
  if (G.state === 'load' && whole && !Assets.iconDirty.length && c.ready && c.id === G.pending.map && (arms.done || arms.error) && G.loadT > 0.9) {
    G.match = new Match(G, G.pending);
    G.pending = null;
    G.state = 'match';
    G.fade = 1;
    G.qT = 0; G.qFrames = 0; G.qWas = 0;
  }
}

function matchStep(dt) {
  var m = G.match, ui = G.ui;
  Assets.step(3);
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

/* -------------------------------------------------------------- main loop */

function step(dt) {
  P.pollPointerLock();
  G.ui.feed(P.events);
  if (G.state !== 'load') Loader.step(G.state === 'boot' ? 10 : (G.state === 'match' ? 2 : 4));
  if (G.state === 'boot') bootStep(dt);
  else if (G.state === 'menu') menuStep(dt);
  else if (G.state === 'load') loadStep(dt);
  else matchStep(dt);
  P.events.length = 0;
  P.keyPresses.length = 0;
}

function recover(e) {
  if (P.contextLost()) { P.events.length = 0; P.keyPresses.length = 0; return; }      // no wonder: waitForGraphics sees to it
  G.errors++;
  if (typeof console !== 'undefined' && console.error) console.error('[shardfall] frame error', e && e.stack ? e.stack : e);
  P.events.length = 0; P.keyPresses.length = 0;
  if (G.errors > 6) { giveUp(e); return; }
  // fall back to the lobby instead of freezing on a broken frame
  try {
    if (G.match) { var m = G.match; G.match = null; m.dispose(); }
    G.pending = null;
    if (G.screens) { G.state = 'menu'; G.screens.result = null; G.screens.popups.length = 0; G.screens.capAnim = null; G.screens.cards = null; G.screens.enter('lobby'); settle(); G.screens.say(T('Something went wrong. Back to the lobby.'), C.red); }
  } catch (e2) { giveUp(e2); }
}

/** One broken frame after the other: a dialog that starts the game again is better than a picture that stands still. */
function giveUp(e) { G.fatal = e; notice('crash', P.restart); }

/** Everything that lives in graphics memory. Called at the start and again after the system took that memory away. */
function makeGraphics() {
  G.r = new R.Renderer(P.gl, P);
  G.ui = new UI(P.gl, P, G.r);
  G.ui.onClick = function (snd) { Audio.play(snd || 'tap', 0.6); if (S.d.settings.haptics && snd !== 'back') P.vibrate('light'); };
  G.quality = -1;                                              // a new renderer has not been told its tier yet
  applyQuality(G.step);
  Loader.init(P.gl, G.r);
  Assets.init(G.r);
}

/** The system can take the graphics memory away in the middle of that, too, at the very first start as well: then once more when it is back. */
function tryGraphics() {
  G.made = false; G.again = 0.5;
  try { makeGraphics(); G.made = !P.contextLost(); } catch (e) {
    if (!P.contextLost()) {
      if (typeof console !== 'undefined' && console.error) console.error('[shardfall] graphics', e && e.stack ? e.stack : e);
      if (++G.badly > 4) giveUp(e);
    }
  }
  if (!G.made) return false;
  G.badly = 0;
  if (settingsQuality() === -1 && !G.r.highp) { applyQuality(0); G.qLock = true; }       // a graphics unit without full precision: Auto stays with the simple pictures
  return true;
}

/** The graphics memory is gone for the moment. Returns true while there is nothing to draw with. */
function waitForGraphics(dt) {
  if (P.contextLost()) {
    G.lostT += dt;
    if (G.lostT > 6 && !G.asked) { G.asked = true; notice('lost', P.restart); }
    return true;
  }
  if (!G.made && G.lostT <= 0 && (G.again -= dt) > 0) return true;
  if (G.lostT > 0 || !G.made) {
    // it came back empty: start over from the title picture; progress is saved and the sounds are still there
    var m = G.match;
    G.lostT = 0; G.asked = false; G.match = null; G.pending = null; G.screens = null; G.lobbyJob = null;
    G.court = { id: '', job: null, prog: 0, ready: false, error: false, gen: 0 };
    try { if (m) m.dispose(); } catch (e) { /* its buffers are gone anyway */ }
    Scene.forget(); Loader.lost(); Assets.lost();
    if (!tryGraphics()) return true;
    G.fx.clear();
    G.state = 'boot'; G.bootT = 0; G.retryAt = 0;
  }
  return false;
}

function frame() {
  raf(frame);
  var now = P.now(), dt = (now - last) / 1000;
  last = now;
  if (G.hidden || G.fatal) return;
  if (!(dt > 0)) dt = 0.001;
  dt = dt > 0.1 ? 0.1 : pace.step(dt);
  try {
    if (waitForGraphics(dt)) return;
    G.r.time += dt;
    step(dt);
    if (G.errors > 0 && G.state !== 'boot') G.errors = Math.max(0, G.errors - dt * 0.2);
  } catch (e) { recover(e); }
}

function boot() {
  var s, q, auto, ok;
  S.load();
  s = S.d.settings;
  q = settingsQuality();
  auto = parseInt(P.storageGet(AUTO_KEY), 10);                 // where Auto ended up the last time
  G.step = q !== -1 ? FIXED[q] : (auto >= 0 && auto < STEPS.length ? auto : FIRST);
  ok = P.init({ antialias: STEPS[G.step][0] === 0 });
  T.setLang(s.lang || (P.language.indexOf('zh') === 0 ? 'zh' : 'en'));
  if (!ok) { notice('webgl'); return; }
  P.shareTitle = T('SHARDFALL') + ' · ' + T('Duels of paper and fire, right inside WeChat');
  G.fx = new FX();
  tryGraphics();
  Audio.init(s.sfx, s.music);
  P.onResize = function () { if (G.made) applyQuality(G.step); };
  // low memory: step the quality down once, stop Auto from raising it again and load courts only when they are needed
  P.onMemoryWarning = function () {
    G.qLock = true; G.frugal = true;
    if (Audio.trim) Audio.trim();                              // some 45 MB of decoded sounds
    if (G.state === 'menu' && G.court.id) { Scene.freeAll(''); Loader.free(G.court.id); G.court.id = ''; }
    if (G.made && settingsQuality() === -1 && G.step > 0) applyQuality(G.quality === 2 ? 2 : (G.quality === 1 ? 1 : 0));
  };
  P.onHide(function () { G.hidden = true; if (G.match) G.match.setPaused(true); S.save(); });
  P.onShow(function () { G.hidden = false; last = P.now(); });
  if (P.isShim && wx.__expose) wx.__expose(G);   // browser preview only: lets automated tests drive the game
  last = P.now();
  raf(frame);
}

boot();
