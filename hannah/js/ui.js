/* Hannah — The Little Wonder · tiny picture-only interface: map/mute/book buttons, speech bubble,
   the gentle "try here" hint, and the grown-ups panel (opened by holding the gear). */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, TAU = U.TAU, C = U.C;

  var UI = H.UI = {
    btns: {}, pressed: null, holdT: 0,
    bubble: null, hintP: null, panelOpen: false,

    reset: function () { UI.bubble = null; UI.hintP = null; UI.pressed = null; },

    layout: function () {
      var sc = G.scene, top = G.safe.t + 36, W = G.W, Hh = G.H, b = {};
      if (!sc) return b;
      var ui = sc.ui || {};
      if (ui.home) b.home = { x: 36, y: top, r: 25, icon: 'island' };
      if (ui.gear) b.gear = { x: 30, y: top - 4, r: 17, icon: 'gear', hold: 1.3, quiet: true };
      if (ui.mute !== false) b.mute = { x: W - 36, y: top, r: 23, icon: (H.A.muted() || H.A.blocked()) ? 'noteOff' : 'note' };
      if (ui.book) b.book = { x: W - 44, y: Hh - G.safe.b - 46, r: 31, icon: 'book', pulse: true };
      if (ui.skip) b.skip = { x: W - 40, y: Hh - G.safe.b - 42, r: 24, icon: 'skip', quiet: true };
      if (ui.back) b.back = { x: 36, y: top, r: 25, icon: 'back' };
      return b;
    },
    hitBtn: function (x, y) {
      var b = UI.layout();
      for (var k in b) if (U.dist(x, y, b[k].x, b[k].y) < b[k].r + 13) return k;
      return null;
    },
    down: function (x, y) {
      if (UI.panelOpen) return true;
      var k = UI.hitBtn(x, y);
      if (!k) return false;
      UI.pressed = k; UI.holdT = 0;
      return true;
    },
    move: function () { },
    up: function (x, y) {
      if (UI.panelOpen) UI.panelT = Date.now();          // the finger that opened the panel has just lifted
      var k = UI.pressed;
      UI.pressed = null;
      if (!k || G.locked) return;
      if (UI.hitBtn(x, y) !== k) return;
      var b = UI.layout()[k];
      if (!b) return;
      if (b.hold) return;                  // hold-buttons fire from update()
      UI.fire(k);
    },
    fire: function (k) {
      var sc = G.scene;
      switch (k) {
        case 'home': H.A.sfx('pick'); G.goto('map', { from: G.sceneName }); break;
        case 'back': H.A.sfx('page'); if (sc && sc.back) sc.back(); else G.goto('map'); break;
        case 'mute':
          if (H.A.blocked()) { H.A.unlock(true); break; }     // not muted, just not started yet: try again, keep the setting
          var m = H.A.toggleMute();
          if (!m) H.A.sfx('sparkle');
          break;
        case 'book': H.A.sfx('page'); G.goto('book', { from: G.sceneName }); break;
        case 'skip': if (sc && sc.skip) sc.skip(); break;
        case 'gear': UI.openPanel(); break;
      }
    },
    update: function (dt) {
      if (UI.pressed) {
        var b = UI.layout()[UI.pressed];
        if (b && b.hold) {
          UI.holdT += dt;
          if (UI.holdT >= b.hold) { var k = UI.pressed; UI.pressed = null; UI.holdT = 0; UI.fire(k); }
        }
      }
      if (UI.bubble) { UI.bubble.t += dt; if (UI.bubble.t > UI.bubble.d) UI.bubble = null; }
      if (UI.hintP) { UI.hintP.t += dt; if (UI.hintP.t > UI.hintP.d) UI.hintP = null; }
    },

    // ---------- speech bubble
    say: function (hannah, text, dur) { UI.bubble = { h: hannah, text: text, t: 0, d: dur || 2.5 }; },
    // ---------- soft "tap here" hint
    hint: function (x, y, dur) { UI.hintP = { x: x, y: y, t: 0, d: dur || 2.4 }; },

    draw: function (c) {
      var k, b, btns = UI.layout();
      // hint ring + little finger-paw
      if (UI.hintP) {
        var hp = UI.hintP, u = hp.t / hp.d, cyc = (hp.t * 1.1) % 1;
        var al = Math.min(1, hp.t * 3) * Math.min(1, (hp.d - hp.t) * 3);
        c.save();
        c.globalAlpha = al * (1 - cyc) * .9;
        c.strokeStyle = '#FFFFFF'; c.lineWidth = 4;
        c.beginPath(); c.arc(hp.x, hp.y, 12 + cyc * 28, 0, TAU); c.stroke();
        c.strokeStyle = C.pink; c.lineWidth = 1.6;
        c.beginPath(); c.arc(hp.x, hp.y, 12 + cyc * 28, 0, TAU); c.stroke();
        c.globalAlpha = al;
        var press = cyc < .25 ? U.ease.out2(cyc / .25) : 1 - U.ease.out2(Math.min(1, (cyc - .25) / .4));
        c.translate(hp.x + 14 - press * 4, hp.y + 22 - press * 6); c.rotate(-.5);
        // a small caramel paw as the pointing hand
        c.fillStyle = '#D78A42'; c.strokeStyle = '#B5621F'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(0, 0, 11, 13, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#FFB6D9';
        c.beginPath(); c.ellipse(0, 3, 5, 4.4, 0, 0, TAU); c.fill();
        for (var q = -1; q <= 1; q++) { c.beginPath(); c.arc(q * 5.4, -6 + Math.abs(q) * 1.6, 2.2, 0, TAU); c.fill(); }
        c.restore();
      }
      // speech bubble
      if (UI.bubble) UI.drawBubble(c);
      // buttons
      for (k in btns) {
        b = btns[k];
        var pr = UI.pressed === k ? .9 : 1;
        var bob = b.pulse ? 1 + Math.sin(G.t * 2.4) * .03 : 1;
        c.save();
        c.translate(b.x, b.y); c.scale(pr * bob, pr * bob);
        c.globalAlpha = b.quiet ? .72 : 1;
        c.fillStyle = 'rgba(90,58,46,.14)';
        c.beginPath(); c.arc(1, 3, b.r + 1, 0, TAU); c.fill();
        c.fillStyle = b.quiet ? 'rgba(255,248,234,.8)' : '#FFF8EA';
        c.beginPath(); c.arc(0, 0, b.r, 0, TAU); c.fill();
        c.strokeStyle = k === 'book' ? C.purple : k === 'mute' ? C.blush : '#F3CFA0'; c.lineWidth = 2.6;
        c.stroke();
        Art.icon(c, b.icon, 0, 0, b.r * (k === 'gear' ? .62 : k === 'book' ? .64 : .62), k === 'gear' ? '#B89A78' : C.ink);
        if (b.hold && UI.pressed === k) {
          c.strokeStyle = C.pink; c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath(); c.arc(0, 0, b.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, UI.holdT / b.hold)); c.stroke();
        }
        c.restore();
      }
    },
    drawBubble: function (c) {
      var bb = UI.bubble, h = bb.h;
      var al = Math.min(1, bb.t * 5) * Math.min(1, (bb.d - bb.t) * 3);
      if (al <= 0) return;
      var ax = h ? h.x : G.W / 2, ay = h ? h.topY() : G.H * .3;
      // the bubble lives on the screen, Hannah in the scene: follow the scene's camera when it zooms
      var cam = h && G.scene && G.scene.cam;
      if (cam && (cam.z !== 1 || cam.x || cam.y)) { ax = (ax - G.W / 2 - (cam.x || 0)) * cam.z + G.W / 2; ay = (ay - G.H / 2 - (cam.y || 0)) * cam.z + G.H / 2; }
      ax = U.clamp(ax, 30, G.W - 30); ay = Math.min(ay, G.H - 80);
      c.save();
      c.font = '600 15.5px ui-rounded, "SF Pro Rounded", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "WenQuanYi Zen Hei", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      // wrap to two lines when needed
      var maxW = 216, lines = [bb.text];
      if (c.measureText(bb.text).width > maxW) {
        var t = bb.text, cut = Math.ceil(t.length / 2), sp = t.lastIndexOf(' ', cut + 6);
        if (sp > 4) cut = sp;
        lines = [t.slice(0, cut).trim(), t.slice(cut).trim()];
      }
      var w = 0;
      for (var i = 0; i < lines.length; i++) w = Math.max(w, c.measureText(lines[i]).width);
      w += 30;
      var hh = 20 + lines.length * 20;
      var x = U.clamp(ax - w / 2, 8, G.W - w - 8), y = Math.max(G.safe.t + 66, ay - hh - 12);
      var pop = U.ease.outBack(Math.min(1, bb.t * 4.5));
      c.globalAlpha = al;
      c.translate(ax, y + hh); c.scale(pop, pop); c.translate(-ax, -(y + hh));
      c.fillStyle = 'rgba(90,58,46,.13)';
      Art.panel(c, x + 1.5, y + 3.5, w, hh, 15, 'rgba(90,58,46,.13)');
      var tx = U.clamp(ax, x + 22, x + w - 22);
      c.fillStyle = '#FFFDF6';
      c.beginPath(); c.moveTo(tx - 8, y + hh - 2); c.lineTo(tx + 1, y + hh + 11); c.lineTo(tx + 9, y + hh - 2); c.closePath(); c.fill();
      c.strokeStyle = C.blush; c.lineWidth = 2.4; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(tx - 8, y + hh); c.lineTo(tx + 1, y + hh + 11); c.lineTo(tx + 9, y + hh); c.stroke();
      Art.panel(c, x, y, w, hh, 15, '#FFFDF6', C.blush, 2.4);
      c.fillStyle = '#FFFDF6'; c.fillRect(tx - 6.5, y + hh - 3, 14, 4.5);
      c.fillStyle = '#6B3F52';
      for (i = 0; i < lines.length; i++) c.fillText(lines[i], x + w / 2, y + 10 + 10 + i * 20);
      c.restore();
    },

    // ------------------------------------------------------------ grown-ups panel (DOM)
    openPanel: function () {
      var el = document.getElementById('parent');
      if (!el) return;
      UI.panelOpen = true;
      UI.panelT = Date.now();
      UI.renderPanel();
      el.hidden = false;
    },
    closePanel: function () {
      var el = document.getElementById('parent');
      if (el) el.hidden = true;
      UI.panelOpen = false;
      H.Save.flush();
    },
    renderPanel: function () {
      var el = document.getElementById('parent'), s = H.Save.data.settings;
      function seg(id, opts, cur) {
        var h = '<div class="pp-seg" data-k="' + id + '">';
        for (var i = 0; i < opts.length; i++) h += '<button type="button" data-v="' + opts[i][0] + '"' + (String(cur) === String(opts[i][0]) ? ' class="on"' : '') + '>' + opts[i][1] + '</button>';
        return h + '</div>';
      }
      var onoff = [[1, '开 On'], [0, '关 Off']];
      el.innerHTML =
        '<div class="pp-card" role="dialog" aria-label="Grown-ups">' +
        '<h2>给爸爸妈妈 · For grown-ups</h2>' +
        '<p class="pp-sub">Hannah — The Little Wonder</p>' +
        '<div class="pp-row"><div>Hannah 的声音<small>Hannah\'s voice</small></div>' + seg('voice', [['zh', '中文'], ['en', 'English'], ['off', '关 Off']], s.voice) + '</div>' +
        '<div class="pp-row"><div>对话气泡<small>Speech bubbles</small></div>' + seg('subtitles', onoff, s.subtitles ? 1 : 0) + '</div>' +
        '<div class="pp-row"><div>音乐<small>Music</small></div>' + seg('music', onoff, s.music ? 1 : 0) + '</div>' +
        '<div class="pp-row"><div>全部声音<small>All sound</small></div>' + seg('sound', onoff, s.sound ? 1 : 0) + '</div>' +
        '<div class="pp-row"><div>试听声音<small>Sound check</small></div><button type="button" class="pp-btn" data-a="test">试听 Test</button></div>' +
        '<p class="pp-note pp-snd" id="pp-snd">' + UI.soundNote() + '</p>' +
        '<div class="pp-row"><div>减少动态效果<small>Reduced motion</small></div>' + seg('reduced', onoff, s.reduced ? 1 : 0) + '</div>' +
        '<div class="pp-row"><div>重看开场故事<small>Replay the opening story</small></div><button type="button" class="pp-btn" data-a="replay">播放 Play</button></div>' +
        '<div class="pp-row"><div>清除这台设备上的存档<small>Erase creations saved on this device</small></div><button type="button" class="pp-btn pp-warn" data-a="reset">清除 Erase</button></div>' +
        '<p class="pp-note">没有广告、没有内购、不收集任何信息；作品只保存在这台设备上。<br>No ads, no purchases, no tracking. Creations are stored only on this device.' + (H.Save.ok ? '' : '<br><b>此浏览器未允许保存进度 · Saving is unavailable in this browser view.</b>') + '</p>' +
        '<div class="pp-foot"><button type="button" class="pp-btn pp-main" data-a="done">好了 Done</button></div>' +
        '</div>';
    },
    // what the sound is doing right now, in words for a parent and (small) in detail for whoever helps them
    soundNote: function () {
      var d = H.A.diag(), msg;
      if (d.ctx === 'unsupported') msg = '这个浏览器不支持游戏的声音。<br>This browser cannot play the game\'s sound.';
      else if (!d.on) msg = '声音现在是关着的：把上面的「全部声音」打开，或点右上角的音符。<br>Sound is switched off: turn “All sound” on above, or tap the note at the top right.';
      else if (d.ctx !== 'running') msg = '浏览器还没有放行声音：请点一下「试听」。<br>The browser has not let the sound start yet: tap Test.';
      else msg = '声音正在播放。如果听不到：请调大媒体音量；iPhone 请把侧边的静音键拨到响铃，并确认没有连着蓝牙耳机。<br>Sound is playing. If you hear nothing: turn the media volume up; on an iPhone flip the side switch to ring, and check that no Bluetooth headphones are connected.';
      return msg + '<br><span class="pp-tech">audio ' + d.ctx + (d.rate ? ' ' + d.rate + ' Hz' : '') + ' · session ' + d.session + ' · keep-alive ' + d.hum +
        ' · taps ' + d.gestures + ' · clips ' + d.clips + (d.failed ? ' (' + d.failed + ' failed)' : '') + (d.err ? ' · ' + d.err : '') + '</span>';
    },
    bindPanel: function () {
      var el = document.getElementById('parent');
      if (!el) return;
      var armed = false;
      el.addEventListener('click', function (e) {
        var t = e.target;
        if (Date.now() - (UI.panelT || 0) < 500) return;      // the click that belongs to the finger that opened the panel
        if (t === el) { UI.closePanel(); return; }
        if (!t.closest) return;
        var btn = t.closest('button');
        if (!btn) return;
        var s = H.Save.data.settings, segEl = btn.closest('.pp-seg');
        if (segEl) {
          var k = segEl.getAttribute('data-k'), v = btn.getAttribute('data-v');
          if (k === 'voice') s.voice = v; else s[k] = v === '1';
          H.Save.save(); H.A.apply();
          if (k === 'voice' && v !== 'off') { H.Voice.last = -10; H.Voice.fails = 0; H.A.loadVoice(function () { H.Voice.say('hello', null, { force: true }); }); }
          UI.renderPanel();
          return;
        }
        var a = btn.getAttribute('data-a');
        if (a === 'test') {
          if (!s.sound) { s.sound = true; H.Save.save(); H.A.apply(); UI.renderPanel(); }
          H.A.test();
          var shown = function () { var n = document.getElementById('pp-snd'); if (n) n.innerHTML = UI.soundNote(); };
          setTimeout(shown, 400); setTimeout(shown, 2000);
          return;
        }
        if (a === 'done') UI.closePanel();
        else if (a === 'replay') { UI.closePanel(); G.goto('opening', { full: true }); }
        else if (a === 'reset') {
          if (!armed) { armed = true; btn.textContent = '确定？ Sure?'; setTimeout(function () { armed = false; }, 4000); }
          else { armed = false; H.Save.reset(); UI.closePanel(); G.goto('opening', { full: true }); }
        }
      });
    }
  };
})();
