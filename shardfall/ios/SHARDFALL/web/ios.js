/**
 * The game speaks to a phone through the interface `wx`; wx-shim.js offers that interface in a browser, and this file replaces the parts
 * for which the iOS app has something of its own (ios/SHARDFALL/GameViewController.swift). Outside the app it does no harm: the messages go nowhere.
 */
(function () {
  'use strict';
  var port = window.webkit && webkit.messageHandlers && webkit.messageHandlers.game, saved = window.__saved || {};
  var inset = [0, 0, 0, 0], heard = {}, sounds = [], away = false, game = null;
  function send(o) { if (port) port.postMessage(o); }
  function call(what, arg) { (heard[what] || []).forEach(function (f) { try { f(arg); } catch (e) { console.error(e); } }); }
  function on(what) { return function (f) { (heard[what] = heard[what] || []).push(f); }; }

  function info() {
    var w = window.innerWidth, h = window.innerHeight;
    return {
      windowWidth: w, windowHeight: h, screenWidth: w, screenHeight: h, pixelRatio: window.devicePixelRatio || 2, language: navigator.language || 'en', platform: 'ios',
      safeArea: { left: inset[0], top: inset[1], right: w - inset[2], bottom: h - inset[3], width: w - inset[0] - inset[2], height: h - inset[1] - inset[3] }
    };
  }
  wx.getSystemInfoSync = wx.getWindowInfo = info;
  wx.onWindowResize = on('resize');
  window.addEventListener('resize', function () { call('resize', info()); });

  wx.getStorageSync = function (k) { return saved[k] || ''; };
  wx.setStorageSync = function (k, v) { saved[k] = String(v); send({ do: 'save', key: k, value: saved[k] }); };
  wx.vibrateShort = function (o) { send({ do: 'tap', kind: o && o.type || 'light' }); };
  wx.setKeepScreenOn = function (o) { send({ do: 'awake', on: !!(o && o.keepScreenOn) }); };
  wx.restartMiniProgram = function () { if (port) send({ do: 'reload' }); else location.reload(); };
  wx.openPolicy = function (lang) { send({ do: 'policy', lang: lang }); };
  wx.onShow = on('show'); wx.onHide = on('hide');
  wx.onMemoryWarning = on('memory');
  wx.onAudioInterruptionBegin = on('soundOff'); wx.onAudioInterruptionEnd = on('soundOn');

  // iOS stops the sound of the page during a call and in the background ("interrupted"): it has to be asked to go on
  var make = wx.createWebAudioContext;
  wx.createWebAudioContext = function () { var c = make(); if (c) sounds.push(c); return c; };
  function wake() {
    if (away) return;
    sounds.forEach(function (c) { if (c.state !== 'running' && c.state !== 'closed') { try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } });
  }
  document.addEventListener('touchend', wake, true);

  /** Called by the app. */
  window.__native = function (what, arg) {
    if (what === 'insets') { if (String(arg) !== String(inset)) { inset = arg; call('resize', info()); } return; }
    if (what === 'show' || what === 'hide') { if (away === (what === 'hide')) return; away = what === 'hide'; }
    call(what, {});
    if (what === 'show' || what === 'soundOn') { wake(); setTimeout(wake, 400); }
  };
  document.addEventListener('visibilitychange', function () { window.__native(document.hidden ? 'hide' : 'show'); });

  wx.__expose = function (g) { game = window.__game = g; send({ do: 'ready' }); };

  /* For the rehearsal of test builds (Rehearsal.swift). */
  var errors = [];
  window.addEventListener('error', function (e) { errors.push(String(e.message)); });
  window.addEventListener('unhandledrejection', function (e) { errors.push(String(e.reason)); });
  window.__state = function () {
    var m = game && game.match, now = performance.now(), n = frames - (window.__f0 || 0), s = (now - (window.__t0 || 0)) / 1000;
    window.__f0 = frames; window.__t0 = now;
    return JSON.stringify({ state: game ? game.state : 'loading', phase: m ? m.phase : '', court: game && game.court ? game.court.id : '', quality: game ? game.quality : -1, fps: Math.round(n / s), size: [innerWidth, innerHeight, devicePixelRatio], inset: inset,
      sound: sounds.map(function (c) { return c.state; }), saved: Object.keys(saved), gl: game && game.r && game.r.gl ? game.r.gl.getParameter(game.r.gl.RENDERER) : '', errors: errors.slice(0, 5) });
  };
  var frames = 0;
  (function count() { frames++; requestAnimationFrame(count); })();
  window.__rehearse = function (court) {
    var wait = setInterval(function () {
      if (!game || game.state !== 'menu' || !game.screens) return;
      clearInterval(wait);
      game.screens.popups.length = 0; game.screens.loginSeen = true;
      if (court === 'menu') { game.screens.go('lobby'); return; }
      var d = window.__req('js/save.js').d;
      d.mode = 'duel'; d.ranked = false; d.tutorial = 2;
      game.startMatch();
      if (game.pending) game.pending.map = court;
    }, 200);
  };
})();
