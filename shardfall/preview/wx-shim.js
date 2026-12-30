/**
 * Minimal `wx` shim so the WeChat mini game can run in a normal browser for previewing and testing.
 * It only implements the handful of APIs the game uses. NOT part of the WeChat package.
 */
(function () {
  'use strict';
  var main = document.getElementById('game');
  var firstCanvas = true;
  var cbs = { ts: [], tm: [], te: [], tc: [], kd: [], ku: [], mm: [], md: [], mu: [], show: [], hide: [], resize: [], plc: [] };
  var mem = window.__shardfallMem || {};   // used when localStorage is unavailable (sandboxed frames)
  var audioCtxs = [];
  var qs = location.search || '';

  /** The bytes of an asset file. `node tools/pack-preview.js <folder> --json` puts all files of a folder into one, <folder>.json:
   *  {"name": "<bytes in base64>"}; it is asked for once, and the strings are let go as soon as they are bytes. */
  var packs = {};
  function unpacked(path) {
    var cut = path.lastIndexOf('/'), dir = path.slice(0, cut), name = path.slice(cut + 1);
    packs[dir] = packs[dir] || fetch(dir + '.json').then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (all) {
      Object.keys(all).forEach(function (k) {
        var s = atob(all[k]), a = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
        all[k] = a;
      });
      return all;
    }).catch(function (e) { packs[dir] = null; throw e; });
    return packs[dir].then(function (all) { if (!all[name]) throw new Error('404 ' + path); return all[name]; });
  }
  function bytes(path) {
    if (window.__assetPacks) return unpacked(path).then(function (a) { return a.slice().buffer; });
    return fetch(path).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); });
  }
  /** An image whose file comes out of such a pack. */
  function packedImage() {
    var img = new Image(), src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(img, 'src', {
      get: function () { return src.get.call(img); },
      set: function (v) {
        if (!v || /^(data|blob):/.test(v)) { src.set.call(img, v); return; }
        unpacked(v).then(function (a) {
          var url = URL.createObjectURL(new Blob([a], { type: /png$/.test(v) ? 'image/png' : 'image/jpeg' })), free = function () { URL.revokeObjectURL(url); };
          img.addEventListener('load', free); img.addEventListener('error', free);
          src.set.call(img, url);
        }, function (e) { if (img.onerror) img.onerror(e); });
      }
    });
    return img;
  }
  function fire(list, arg) { for (var i = 0; i < list.length; i++) { try { list[i](arg); } catch (e) { console.error(e); } } }
  // The game is landscape-only. On a phone held (or locked) in portrait the canvas is turned 90 degrees,
  // so the game still fills the screen when the phone is tilted sideways.
  var touchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  function rot() { return touchDevice && window.innerWidth < window.innerHeight && qs.indexOf('norotate=1') < 0; }
  function vw() { return rot() ? window.innerHeight : window.innerWidth; }
  function vh() { return rot() ? window.innerWidth : window.innerHeight; }
  function px(x, y) { return rot() ? y : x; }
  function py(x, y) { return rot() ? window.innerWidth - x : y; }
  function layout() {
    var st = main.style;
    if (rot()) {
      st.width = window.innerHeight + 'px'; st.height = window.innerWidth + 'px';
      st.transformOrigin = '0 0'; st.transform = 'translate(' + window.innerWidth + 'px, 0) rotate(90deg)';
    } else { st.width = '100vw'; st.height = '100vh'; st.transform = 'none'; }
  }
  layout();
  function conv(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) out.push({ identifier: list[i].identifier, clientX: px(list[i].clientX, list[i].clientY), clientY: py(list[i].clientX, list[i].clientY) });
    return out;
  }
  function unlockAudio() {
    for (var i = 0; i < audioCtxs.length; i++) {
      try { if (audioCtxs[i].state === 'suspended') { var p = audioCtxs[i].resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
    }
  }

  main.addEventListener('touchstart', function (e) { e.preventDefault(); unlockAudio(); fire(cbs.ts, { touches: conv(e.touches), changedTouches: conv(e.changedTouches) }); }, { passive: false });
  main.addEventListener('touchmove', function (e) { e.preventDefault(); fire(cbs.tm, { touches: conv(e.touches), changedTouches: conv(e.changedTouches) }); }, { passive: false });
  main.addEventListener('touchend', function (e) { e.preventDefault(); fire(cbs.te, { touches: conv(e.touches), changedTouches: conv(e.changedTouches) }); }, { passive: false });
  main.addEventListener('touchcancel', function (e) { fire(cbs.tc, { touches: conv(e.touches), changedTouches: conv(e.changedTouches) }); }, { passive: false });

  // mouse -> single touch (when the pointer is not locked) + raw mouse callbacks
  var mouseDown = false, lockArmed = false;
  function locked() { return document.pointerLockElement === main; }
  // browsers only grant pointer lock from inside a user gesture, so a pending request is retried on the next click
  function tryLock() { try { var p = main.requestPointerLock && main.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function mt(e) { return [{ identifier: 999, clientX: px(e.clientX, e.clientY), clientY: py(e.clientX, e.clientY) }]; }
  main.addEventListener('mousedown', function (e) {
    unlockAudio();
    if (lockArmed && !locked()) tryLock();
    fire(cbs.md, { button: e.button, x: e.clientX, y: e.clientY });
    if (e.button === 0 && !locked()) { mouseDown = true; var t = mt(e); fire(cbs.ts, { touches: t, changedTouches: t }); }
  });
  window.addEventListener('mousemove', function (e) {
    fire(cbs.mm, { x: e.clientX, y: e.clientY, movementX: e.movementX || 0, movementY: e.movementY || 0 });
    if (mouseDown && !locked()) { var t = mt(e); fire(cbs.tm, { touches: t, changedTouches: t }); }
  });
  window.addEventListener('mouseup', function (e) {
    fire(cbs.mu, { button: e.button, x: e.clientX, y: e.clientY });
    if (e.button === 0 && mouseDown) { mouseDown = false; var t = mt(e); fire(cbs.te, { touches: [], changedTouches: t }); }
  });
  main.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (!e.repeat) fire(cbs.kd, { key: e.key, code: e.code });
  });
  window.addEventListener('keyup', function (e) { fire(cbs.ku, { key: e.key, code: e.code }); });
  document.addEventListener('pointerlockchange', function () { fire(cbs.plc, { locked: locked() }); });
  document.addEventListener('visibilitychange', function () { fire(document.hidden ? cbs.hide : cbs.show, {}); });
  window.addEventListener('resize', function () { layout(); fire(cbs.resize, { windowWidth: vw(), windowHeight: vh() }); });

  function sysInfo() {
    return {
      windowWidth: vw(), windowHeight: vh(), screenWidth: vw(), screenHeight: vh(),
      pixelRatio: window.devicePixelRatio || 1, language: navigator.language || 'en', platform: touchDevice ? 'devtools' : /Mac/.test(navigator.platform) ? 'mac' : 'windows',
      safeArea: { left: 0, top: 0, right: vw(), bottom: vh(), width: vw(), height: vh() }
    };
  }

  window.wx = {
    __isShim: true,
    __expose: function (g) { window.__game = g; },
    env: { USER_DATA_PATH: '' },
    createCanvas: function () {
      if (firstCanvas) { firstCanvas = false; return main; }
      return document.createElement('canvas');
    },
    getSystemInfoSync: sysInfo,
    getWindowInfo: sysInfo,
    getMenuButtonBoundingClientRect: function () {
      if (qs.indexOf('capsule=1') < 0) return { width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 };
      var w = vw();
      return { width: 87, height: 32, left: w - 97, top: 10, right: w - 10, bottom: 42 };
    },
    onTouchStart: function (cb) { cbs.ts.push(cb); },
    onTouchMove: function (cb) { cbs.tm.push(cb); },
    onTouchEnd: function (cb) { cbs.te.push(cb); },
    onTouchCancel: function (cb) { cbs.tc.push(cb); },
    onKeyDown: function (cb) { cbs.kd.push(cb); },
    onKeyUp: function (cb) { cbs.ku.push(cb); },
    onMouseMove: function (cb) { cbs.mm.push(cb); },
    onMouseDown: function (cb) { cbs.md.push(cb); },
    onMouseUp: function (cb) { cbs.mu.push(cb); },
    onPointerLockChange: function (cb) { cbs.plc.push(cb); },
    requestPointerLock: function () { lockArmed = true; tryLock(); },
    exitPointerLock: function () { lockArmed = false; try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {} },
    onShow: function (cb) { cbs.show.push(cb); },
    onHide: function (cb) { cbs.hide.push(cb); },
    onWindowResize: function (cb) { cbs.resize.push(cb); },
    getStorageSync: function (k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return mem[k] || ''; } },
    setStorageSync: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    vibrateShort: function () { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} },
    setKeepScreenOn: function () {},
    showShareMenu: function () {},
    onShareAppMessage: function () {},
    // notices of the game (no WebGL, graphics lost) use the note of the page; a click answers them
    showModal: function (o) {
      var n = document.getElementById('note'), text = document.createElement('div');
      if (!n || !window.__note) { console.warn(o.title + ': ' + o.content); return; }
      text.textContent = o.content;
      window.__note(text.innerHTML + '<br><button>确定 OK</button>');
      n.onclick = function () { n.onclick = null; window.__note(''); if (o.success) o.success({ confirm: true }); };
    },
    restartMiniProgram: function () { location.reload(); },
    createImage: function () { return window.__assetPacks ? packedImage() : new Image(); },
    freeImage: function (img) { img.onload = img.onerror = null; img.src = ''; },
    // WeChat returns the family name at once; browsers load fonts in the background, so the answer comes through a callback
    loadFont: function (path, answer) {
      var name = 'Pkg_' + path.replace(/^.*\//, '').replace(/\W+/g, '_');
      bytes(path).then(function (b) { return new FontFace(name, b).load(); })
        .then(function (f) { document.fonts.add(f); answer(name); }, function () { answer(null); });
      return null;
    },
    getFileSystemManager: function () {
      return {
        readFile: function (o) {
          bytes(o.filePath).then(function (b) { if (o.success) o.success({ data: b }); }, function (e) { if (o.fail) o.fail({ errMsg: String(e) }); });
        }
      };
    },
    // the preview keeps every package beside the page, so "loading" one only takes a moment
    loadSubpackage: function (o) {
      setTimeout(function () { if (qs.indexOf('failpack=' + o.name) >= 0) { if (o.fail) o.fail({}); } else if (o.success) o.success({}); }, 30);
      return { onProgressUpdate: function (cb) { setTimeout(function () { cb({ progress: 100 }); }, 20); } };
    },
    copyText: function (text, then) {
      function old() {                                                      // where the page may not use the clipboard directly
        var a = document.createElement('textarea'), ok = false;
        a.value = text; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(a); a.select();
        try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(a); then(ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { then(true); }, old); else old();
    },
    createWebAudioContext: function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      var c = new AC();
      audioCtxs.push(c);
      // ?noconv=1: only what phones have, no convolution and no stereo panner
      if (qs.indexOf('noconv=1') >= 0) c.createConvolver = c.createStereoPanner = undefined;
      return c;
    }
  };
  // ?inneraudio=1 emulates an old client without WebAudio, to exercise the InnerAudioContext + WAV-file fallback
  if (qs.indexOf('inneraudio=1') >= 0) {
    var files = {};
    window.__innerAudio = { files: files, plays: 0, created: 0 };
    window.wx.createWebAudioContext = undefined;
    window.wx.env.USER_DATA_PATH = 'wxfile://usr';
    var fsm = window.wx.getFileSystemManager();
    window.wx.getFileSystemManager = function () {
      return { readFile: fsm.readFile, writeFileSync: function (path, data) { files[path] = URL.createObjectURL(new Blob([data], { type: /\.mp3$/.test(path) ? 'audio/mpeg' : 'audio/wav' })); } };
    };
    window.wx.createInnerAudioContext = function () {
      var el = new Audio(), o = { loop: false, volume: 1 };
      window.__innerAudio.created++;
      Object.defineProperty(o, 'src', { set: function (v) { el.src = files[v] || v; }, get: function () { return el.src; } });
      o.play = function () { window.__innerAudio.plays++; el.loop = o.loop; el.volume = o.volume; var p = el.play(); if (p && p.catch) p.catch(function () {}); };
      o.stop = function () { try { el.pause(); el.currentTime = 0; } catch (e) {} };
      o.pause = function () { el.pause(); };
      o.destroy = function () { el.src = ''; };
      return o;
    };
  }
})();
