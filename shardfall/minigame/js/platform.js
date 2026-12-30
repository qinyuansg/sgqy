'use strict';
/**
 * Platform layer — the only file that talks to the WeChat mini game `wx` API.
 * Everything else in the game goes through this object, so the same code runs in
 * WeChat (phone + PC client) and in the browser preview (which provides a tiny wx shim).
 */

var P = {
  canvas: null,
  gl: null,
  W: 667, H: 375,          // logical window size in px
  dpr: 2,                  // device pixel ratio
  scale: 1,                // backing pixels per logical px (set by setResolution)
  safe: { l: 0, r: 0, t: 0, b: 0 },   // safe-area insets, logical px
  capsule: null,           // WeChat menu capsule rect {left,top,right,bottom}
  events: [],              // queued touch events {t:'s'|'m'|'e'|'c', id, x, y}: start, move, end, cancelled by the system
  keys: {},                // keyboard state by KeyboardEvent.code
  keyPresses: [],          // key codes pressed since last frame
  mouse: { dx: 0, dy: 0, left: false, right: false, locked: false },
  hasKeyboard: false,
  isShim: false,
  language: 'en',
  onResize: null,
  onMemoryWarning: null,
  _showCbs: [], _hideCbs: []
};

function tryCall(fn, fallback) {
  try { return fn(); } catch (e) { return fallback; }
}

function readWindow() {
  var info = null;
  if (wx.getWindowInfo) info = tryCall(function () { return wx.getWindowInfo(); }, null);
  if (!info) info = tryCall(function () { return wx.getSystemInfoSync(); }, null) || {};
  var w = info.windowWidth || info.screenWidth || 667;
  var h = info.windowHeight || info.screenHeight || 375;
  var sa = info.safeArea;
  var landscapeSwap = false;
  // The game is landscape-only. Some Android clients briefly report portrait numbers at boot.
  if (!P.isShim && w < h) { var tmp = w; w = h; h = tmp; landscapeSwap = true; }
  P.W = w; P.H = h;
  P.dpr = info.pixelRatio || 2;
  var s = { l: 0, r: 0, t: 0, b: 0 };
  if (sa && !landscapeSwap && sa.right > sa.left && sa.bottom > sa.top) {
    s.l = Math.max(0, sa.left || 0);
    s.t = Math.max(0, sa.top || 0);
    s.r = Math.max(0, w - sa.right);
    s.b = Math.max(0, h - sa.bottom);
    // sanity: ignore nonsense values
    if (s.l > w * 0.2) s.l = 0;
    if (s.r > w * 0.2) s.r = 0;
    if (s.t > h * 0.2) s.t = 0;
    if (s.b > h * 0.2) s.b = 0;
  }
  // Notches can be on either side in landscape; keep both sides symmetric for comfy thumbs.
  var side = Math.max(s.l, s.r);
  s.l = side; s.r = side;
  P.safe = s;
  P.capsule = null;
  if (wx.getMenuButtonBoundingClientRect) {
    var r = tryCall(function () { return wx.getMenuButtonBoundingClientRect(); }, null);
    if (r && r.width > 0 && r.left > 0 && r.left < w) P.capsule = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }
}

function pushTouches(list, t) {
  if (!list) return;
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    P.events.push({ t: t, id: c.identifier, x: c.clientX, y: c.clientY });
  }
}

/** o.antialias: let the canvas smooth edges itself. Only worth its price when the 3D picture is drawn straight into it. */
P.init = function (o) {
  P.isShim = !!wx.__isShim;
  // newer base libraries split getSystemInfoSync into smaller calls; fall back for older clients
  var info = (wx.getAppBaseInfo && tryCall(function () { return wx.getAppBaseInfo(); }, null)) || {};
  if (!info.language) info = tryCall(function () { return wx.getSystemInfoSync(); }, null) || {};
  P.language = String(info.language || 'en').toLowerCase();
  var os = (wx.getDeviceInfo && tryCall(function () { return wx.getDeviceInfo().platform; }, '')) || info.platform || tryCall(function () { return wx.getSystemInfoSync().platform; }, '');
  P.hasKeyboard = os === 'windows' || os === 'mac';            // the WeChat PC client: the first hint names keys. Elsewhere the first key pressed tells
  readWindow();

  P.canvas = wx.createCanvas();
  var opts = { antialias: !!(o && o.antialias), alpha: false, depth: true, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false };
  P.gl = P.canvas.getContext('webgl', opts) || P.canvas.getContext('experimental-webgl', opts);
  // where clients report a lost context, saying "handled" is what makes the system give a new one
  if (P.canvas.addEventListener) tryCall(function () { P.canvas.addEventListener('webglcontextlost', function (e) { if (e && e.preventDefault) e.preventDefault(); }); });

  wx.onTouchStart(function (e) { pushTouches(e.changedTouches, 's'); });
  wx.onTouchMove(function (e) { pushTouches(e.changedTouches, 'm'); });
  wx.onTouchEnd(function (e) { pushTouches(e.changedTouches, 'e'); });
  wx.onTouchCancel(function (e) { pushTouches(e.changedTouches, 'c'); });      // taken away by the system (a call, a gesture of the phone): that is no tap

  // Keyboard + mouse exist on the WeChat PC client (and in the browser preview).
  if (wx.onKeyDown) {
    tryCall(function () {
      wx.onKeyDown(function (e) {
        var code = e.code || e.key;
        if (!P.keys[code]) P.keyPresses.push(code);
        P.keys[code] = true;
        P.hasKeyboard = true;
      });
      wx.onKeyUp(function (e) { P.keys[e.code || e.key] = false; });
    });
  }
  if (wx.onMouseMove) {
    tryCall(function () {
      wx.onMouseMove(function (e) {
        if (P.mouse.locked) { P.mouse.dx += e.movementX || 0; P.mouse.dy += e.movementY || 0; }
      });
      if (wx.onMouseDown) wx.onMouseDown(function (e) { if (e.button === 2) P.mouse.right = true; else if (!e.button) P.mouse.left = true; });
      if (wx.onMouseUp) wx.onMouseUp(function (e) { if (e.button === 2) P.mouse.right = false; else if (!e.button) P.mouse.left = false; });
    });
  }
  if (wx.onPointerLockChange) {
    tryCall(function () { wx.onPointerLockChange(function (e) { P.mouse.locked = !!(e && e.locked); if (!P.mouse.locked) { P.mouse.left = false; P.mouse.right = false; } }); });
  }

  if (wx.onShow) wx.onShow(function () { for (var i = 0; i < P._showCbs.length; i++) P._showCbs[i](); });
  if (wx.onHide) wx.onHide(function () { for (var i = 0; i < P._hideCbs.length; i++) P._hideCbs[i](); });
  if (wx.onWindowResize) {
    tryCall(function () {
      wx.onWindowResize(function () { readWindow(); P.setResolution(P._resScale || 1); if (P.onResize) P.onResize(); });
    });
  }
  if (wx.setKeepScreenOn) tryCall(function () { wx.setKeepScreenOn({ keepScreenOn: true }); });
  // game audio should mix with other apps and not depend on the iOS ring/silent switch
  if (wx.setInnerAudioOption) tryCall(function () { wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true }); });
  if (wx.onMemoryWarning) {
    tryCall(function () {
      wx.onMemoryWarning(function () {
        if (wx.triggerGC) tryCall(function () { wx.triggerGC(); });
        if (P.onMemoryWarning) P.onMemoryWarning();
      });
    });
  }
  if (wx.showShareMenu) tryCall(function () { wx.showShareMenu({ withShareTicket: false }); });
  if (wx.onShareAppMessage) {
    tryCall(function () {
      // the card needs a picture of its own: WeChat would photograph the canvas, which may be black. It shows 5:4, cut from the middle
      wx.onShareAppMessage(function () { return { title: P.shareTitle || 'SHARDFALL', imageUrl: 'art/key5_duo.jpg' }; });
    });
  }
  return !!P.gl;
};

/** Set the backing-store resolution: `maxScale` = max backing pixels per logical pixel. */
P.setResolution = function (maxScale) {
  P._resScale = maxScale;
  var s = Math.min(P.dpr, maxScale);
  // never exceed ~1080p-class backing height, keeps fill-rate sane on tablets
  if (P.H * s > 1080) s = 1080 / P.H;
  P.scale = s;
  var w = Math.max(2, Math.round(P.W * s)), h = Math.max(2, Math.round(P.H * s));
  if (P.canvas.width !== w) P.canvas.width = w;
  if (P.canvas.height !== h) P.canvas.height = h;
};

/** The system took the graphics memory back (long stay in the background, driver reset). */
P.contextLost = function () { return !!(P.gl && P.gl.isContextLost && P.gl.isContextLost()); };

/** Message with a single button; cb runs when it is pressed. */
P.message = function (title, content, cb) {
  if (wx.showModal) tryCall(function () { wx.showModal({ title: title, content: content, showCancel: false, success: function () { if (cb) cb(); } }); });
};

/** Start the game over; clients that cannot do that close it. */
P.restart = function () {
  if (wx.restartMiniProgram) tryCall(function () { wx.restartMiniProgram({}); });
  else if (wx.exitMiniProgram) tryCall(function () { wx.exitMiniProgram({}); });
};

P.createOffscreenCanvas = function (w, h) {
  var c = wx.createCanvas();
  c.width = w; c.height = h;
  return c;
};

P.now = function () { return Date.now(); };

P.storageGet = function (key) {
  return tryCall(function () { var v = wx.getStorageSync(key); return (typeof v === 'string' && v.length) ? v : null; }, null);
};
P.storageSet = function (key, str) {
  tryCall(function () { wx.setStorageSync(key, str); });
};

/**
 * Puts a text on the clipboard, in the iOS app and in a browser only: those two offer wx.copyText. In WeChat the clipboard is one of the
 * interfaces that have to be declared, and this game declares none (docs/wechat-publish-sop.md, C-6). then(true) once it is there.
 */
P.canCopy = function () { return !!wx.copyText; };
P.copy = function (text, then) { if (tryCall(function () { wx.copyText(text, then); return true; }, false) !== true) then(false); };

/** The privacy policy as a page of the app around the game (iOS); WeChat shows the one of its console by itself. */
P.hasPolicy = function () { return !!wx.openPolicy; };
/** China's age mark. In the iOS app the App Store shows an age rating of its own, with other steps. */
P.ageMark = function () { return !P.hasPolicy(); };
P.openPolicy = function (lang) { tryCall(function () { wx.openPolicy(lang); }); };

P.vibrate = function (kind) {
  if (!wx.vibrateShort) return;
  tryCall(function () { wx.vibrateShort({ type: kind || 'light', fail: function () {} }); });
};

P.onShow = function (cb) { P._showCbs.push(cb); };
P.onHide = function (cb) { P._hideCbs.push(cb); };
/** A phone call or an alarm takes the sound away: fn(true) when it starts, fn(false) when it is over. */
P.onInterrupt = function (fn) {
  if (wx.onAudioInterruptionBegin) tryCall(function () { wx.onAudioInterruptionBegin(function () { fn(true); }); });
  if (wx.onAudioInterruptionEnd) tryCall(function () { wx.onAudioInterruptionEnd(function () { fn(false); }); });
};

P.requestPointerLock = function () {
  if (wx.requestPointerLock) tryCall(function () { wx.requestPointerLock(); });
};
P.exitPointerLock = function () {
  if (wx.exitPointerLock) tryCall(function () { wx.exitPointerLock(); });
};

/** Some clients expose pointer lock state only as a getter. */
P.pollPointerLock = function () {
  if (wx.isPointerLocked) {
    var v = tryCall(function () { return wx.isPointerLocked(); }, null);
    if (v !== null && v !== undefined) {
      P.mouse.locked = !!v;
      if (!P.mouse.locked) { P.mouse.left = false; P.mouse.right = false; }
    }
  }
};

/** Audio back-ends (see audio.js). Both may be missing; the game stays silent then. */
P.createWebAudio = function () {
  if (!wx.createWebAudioContext) return null;
  return tryCall(function () { return wx.createWebAudioContext(); }, null);
};
P.createInnerAudio = function () {
  if (!wx.createInnerAudioContext) return null;
  return tryCall(function () { return wx.createInnerAudioContext(); }, null);
};
P.writeUserFile = function (name, arrayBuffer) {
  return tryCall(function () {
    var fs = wx.getFileSystemManager();
    var path = wx.env.USER_DATA_PATH + '/' + name;
    fs.writeFileSync(path, arrayBuffer);
    return path;
  }, null);
};

/* ------------------------------------------------------------ package files */

/**
 * Make a sub-package available. cb(ok), onProgress(0..1). Clients without sub-package support ship
 * everything in one package, so a missing API counts as success.
 */
P.loadPackage = function (name, cb, onProgress) {
  if (!wx.loadSubpackage) { cb(true); return; }
  var task = tryCall(function () {
    return wx.loadSubpackage({ name: name, success: function () { cb(true); }, fail: function () { cb(false); } });
  }, null);
  if (task && task.onProgressUpdate && onProgress) task.onProgressUpdate(function (e) { onProgress(Math.min(1, (e.progress || 0) / 100)); });
};

/** Read a file of the package as an ArrayBuffer. path is relative to the package root ("sub/core/x.bin"). cb(buffer | null) */
P.readFile = function (path, cb) {
  var ok = tryCall(function () {
    wx.getFileSystemManager().readFile({
      filePath: path,
      success: function (res) { cb(res.data); },
      fail: function () { cb(null); }
    });
    return true;
  }, false);
  if (!ok) cb(null);
};

/** Decode an image of the package. cb(image | null); the image can go straight to texImage2D. */
P.loadImage = function (path, cb) {
  var img = tryCall(function () { return wx.createImage(); }, null);
  if (!img) { cb(null); return; }
  img.onload = function () { cb(img); };
  img.onerror = function () { cb(null); };
  img.src = path;
};

/** A picture that is in the graphics memory now: browsers keep the unpacked one for a long time unless they are told. WeChat needs no telling. */
P.freeImage = function (img) { if (img && wx.freeImage) tryCall(function () { wx.freeImage(img); }); };

/**
 * Register a font file of the package. cb(family name | null). WeChat answers at once with the family name stored
 * in the file; the preview needs a moment and answers through the second argument.
 */
P.loadFont = function (path, cb) {
  var done = false;
  function answer(fam) { if (!done) { done = true; cb(typeof fam === 'string' && fam ? fam : null); } }
  var fam = wx.loadFont ? tryCall(function () { return wx.loadFont(path, answer); }, null) : null;
  if (fam || !P.isShim) answer(fam);
};

/** Decode compressed audio. ok(audioBuffer), fail(). */
P.decodeAudio = function (ctx, buf, ok, fail) {
  var done = false;
  function yes(b) { if (!done) { done = true; if (b) ok(b); else fail(); } }
  function no() { if (!done) { done = true; fail(); } }
  try {
    var p = ctx.decodeAudioData(buf, yes, no);
    if (p && p.then) p.then(yes, no);
  } catch (e) { no(); }
};

module.exports = P;
