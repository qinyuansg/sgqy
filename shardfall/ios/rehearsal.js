/**
 * Test builds of the iOS app only (copied by copy-game.sh, started by Rehearsal.swift): plays without hands and looks at the pictures.
 *
 *   __rehearse('menu' | 'court' | 'foundry' | ...)        the lobby, or a duel in that court
 *   __rehearse('storm' | 'eclipse')                       a duel in Whitebell Pass while that hangs over it
 *   __rehearse('run')                                     a Crossing at its fifth stage, the vigil at the lamp, played by the machine for a while
 *   __rehearse('lost')                                    the graphics memory is taken away in the lobby and given back: everything has to be there again
 *   __rehearse('early')                                   the same, but it happened while the game was setting itself up (Rehearsal.swift)
 *   __rehearse('whole')                                   the machine plays duel after duel, court after court, through results and lobby
 *   __state()                                             JSON for the log. `pictures`: every picture of the loaded packages is read back from the
 *                                                         graphics memory and compared with its file; `wrong` must stay empty. `lost`: how often the system took that memory away; the look is taken again then.
 */
(function () {
  'use strict';
  var app = window.__app, frames = 0, f0 = 0, t0 = 0, pictures = null, played = 0, lost = 0, ear = null;
  (function count() {
    var gl = window.__game && window.__game.r && window.__game.r.gl;
    if (gl && gl !== ear) { ear = gl; gl.canvas.addEventListener('webglcontextlost', function () { lost++; pictures = null; }); }
    frames++; requestAnimationFrame(count);
  })();

  window.__state = function () {
    var game = window.__game, m = game && game.match, now = performance.now(), n = frames - f0, s = (now - t0) / 1000;
    f0 = frames; t0 = now;
    return JSON.stringify({ state: game ? game.state : 'loading', phase: m ? m.phase : '', court: game && game.court ? game.court.id : '', quality: game ? game.quality : -1, fps: Math.round(n / s), size: [innerWidth, innerHeight, devicePixelRatio], inset: app.inset(),
      sound: app.sounds.map(function (c) { return c.state; }), saved: Object.keys(app.saved), gl: game && game.r && game.r.gl ? game.r.gl.getParameter(game.r.gl.RENDERER) : '', errors: app.errors.slice(0, 5), pictures: pictures, lost: lost + (window.__early ? 1 : 0), played: played });
  };

  var plain = WebGLRenderingContext.prototype.texImage2D;

  /* ---- the average colour of a texture, without a trace in the state of the game */

  var tool = null, N = 32;
  function mean(gl, tex) {
    if (gl.isContextLost()) throw new Error('the graphics memory is gone');              // a tool made now would be a broken one, also later on
    if (!tool || tool.lost !== lost) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 u; void main() { u = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }'],
        [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 u; uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, u).rgb, 1.0); }']].forEach(function (d) {
        var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      tool = { lost: lost, p: p, b: gl.createBuffer(), t: gl.createTexture(), f: gl.createFramebuffer(), px: new Uint8Array(N * N * 4), fresh: true };
    }
    var caps = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST], on = caps.map(function (c) { return gl.isEnabled(c); });
    var was = { p: gl.getParameter(gl.CURRENT_PROGRAM), b: gl.getParameter(gl.ARRAY_BUFFER_BINDING), f: gl.getParameter(gl.FRAMEBUFFER_BINDING), v: gl.getParameter(gl.VIEWPORT), a: gl.getParameter(gl.ACTIVE_TEXTURE), m: gl.getParameter(gl.COLOR_WRITEMASK) };
    var at = { on: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_ENABLED), b: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), n: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_SIZE), t: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_TYPE),
      z: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED), s: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_STRIDE), o: gl.getVertexAttribOffset(0, gl.VERTEX_ATTRIB_ARRAY_POINTER) };
    gl.activeTexture(gl.TEXTURE0);
    var t2 = gl.getParameter(gl.TEXTURE_BINDING_2D), i, k, sum = [0, 0, 0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, tool.f); gl.bindBuffer(gl.ARRAY_BUFFER, tool.b);
    if (tool.fresh) {
      tool.fresh = false;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, tool.t);
      plain.call(gl, gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tool.t, 0);
    }
    caps.forEach(function (c) { gl.disable(c); });
    gl.colorMask(true, true, true, true); gl.viewport(0, 0, N, N); gl.useProgram(tool.p); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, tool.px);
    for (i = 0; i < tool.px.length; i += 4) for (k = 0; k < 3; k++) sum[k] += tool.px[i + k];
    if (at.b) { gl.bindBuffer(gl.ARRAY_BUFFER, at.b); gl.vertexAttribPointer(0, at.n, at.t, at.z, at.s, at.o); }
    if (!at.on) gl.disableVertexAttribArray(0);
    gl.bindTexture(gl.TEXTURE_2D, t2); gl.activeTexture(was.a); gl.useProgram(was.p); gl.bindBuffer(gl.ARRAY_BUFFER, was.b); gl.bindFramebuffer(gl.FRAMEBUFFER, was.f);
    gl.viewport(was.v[0], was.v[1], was.v[2], was.v[3]); gl.colorMask(was.m[0], was.m[1], was.m[2], was.m[3]);
    caps.forEach(function (c, j) { if (on[j]) gl.enable(c); });
    return sum.map(function (x) { return Math.round(x / N / N); });
  }

  function load(path) { return new Promise(function (ok, no) { var g = new Image(); g.onload = function () { ok(g); }; g.onerror = function () { no(new Error(path)); }; g.src = path; }); }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  /** What the file shows: small, through the 2D canvas. */
  function truth(img) {
    var c = document.createElement('canvas'), x = c.getContext('2d'), d, s = [0, 0, 0], i, k;
    c.width = c.height = N; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, N, N); d = x.getImageData(0, 0, N, N).data;
    for (i = 0; i < d.length; i += 4) for (k = 0; k < 3; k++) s[k] += d[i + k];
    return s.map(function (v) { return Math.round(v / N / N); });
  }
  function upload(gl, src, fmt) {
    var old, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); old = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, t);
    plain.call(gl, gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, old);
    return t;
  }

  /** For one picture that arrived wrong: uploaded and looked at, looked at only later, and later once more after a first look (Renderer.firstLook). */
  async function ways(gl, path) {
    var o = {}, img = await load(path), t = upload(gl, img, gl.RGB), u = upload(gl, img, gl.RGB);
    o.now = mean(gl, t).join(); img = null; await wait(1500);
    o.later = mean(gl, u).join(); o.again = mean(gl, t).join();
    gl.deleteTexture(t); gl.deleteTexture(u);
    return o;
  }

  async function look(gl) {
    var Loader = window.__req('js/loader.js'), all = window.__req('js/manifest.js'), res = { seen: 0, wrong: [], ways: {} }, g, i, path, tex, a, b;
    [['white', '255,255,255'], ['flat', '128,128,255'], ['black', '0,0,0']].forEach(function (c) { var m = mean(gl, window.__game.r[c[0] + 'Tex']).join(); if (m !== c[1]) res.wrong.push(c[0] + ' ' + m); });
    for (g in all) for (i = 0; i < all[g].files.length; i++) {
      path = all[g].files[i][0];
      if (!/\.jpg$/.test(path) || !(tex = Loader.tex(path))) continue;
      try { b = truth(await load(path)); } catch (e) { res.wrong.push(String(e)); continue; }
      if (Loader.tex(path) !== tex) continue;                                                    // freed meanwhile
      a = mean(gl, tex); res.seen++;
      if (Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) > 20) res.wrong.push(path.replace('sub/', '') + ' ' + a.join() + ' for ' + b.join());
    }
    for (i = 0; i < Math.min(2, res.wrong.length); i++) { path = res.wrong[i].split(' ')[0]; if (!/\.jpg$/.test(path)) continue; if (!/^art/.test(path)) path = 'sub/' + path; res.ways[path] = await ways(gl, path); }
    return res;
  }

  /** The machine takes over for the player: everything that belongs to a fight is drawn and heard. */
  function takeOver(m) {
    var Bot = window.__req('js/bot.js');
    new Bot(m.player, m, 0.8); m._playerInput = function () {}; m.player.guardT = 1e9;
  }
  function crossing(game) {
    var C = window.__req('js/crossing.js'), r = C.begin({ seed: 5, wind: 0, primary: 'pulsar' });
    C.take(r, 0); r.stage = 5; r.at = { kind: 'vigil', gift: 'fire' }; r.lv = { ember: 3, maw: 2, silt: 2, fifth: 2 }; r.step = 'fight';
    game.startMatch({ run: r });
  }

  /** Duel after duel. The clock of the round is shortened a little, everything else is the game as it is. */
  function whole(game) {
    var seen = null, next = 0, courts = ['court', 'foundry', 'hollow', 'sunken'];
    setInterval(function () {
      var m = game.match, d = window.__req('js/save.js').d;
      if (m && m !== seen && m.phase === 'live') { seen = m; var Bot = window.__req('js/bot.js'); new Bot(m.player, m, 0.8); m._playerInput = function () {}; }
      if (m && seen === m && m.phase === 'live') m.roundTime = Math.min(m.roundTime, 45);
      if (game.state === 'menu' && game.screens) {
        if (seen) { seen = null; played++; }
        game.screens.popups.length = 0; game.screens.cards = null; game.screens.loginSeen = true;
        d.mode = 'duel'; d.ranked = false; game.startMatch();
        if (game.pending) game.pending.map = courts[next++ % 4];
      }
    }, 3000);
  }

  window.__rehearse = function (court) {
    var place = court, sky = { storm: 'sand', eclipse: 'eclipse' }[court], was = lost, again = function () { window.__rehearse(court); };
    var timer = setInterval(function () {
      var game = window.__game, d, x;
      if (!game || game.state !== 'menu' || !game.screens || game.r.gl.isContextLost()) return;
      clearInterval(timer);
      was = lost;
      if (court === 'early') court = place = 'menu';
      if (court === 'lost') {
        x = game.r.gl.getExtension('WEBGL_lose_context'); court = place = 'menu';
        setTimeout(function () { x.loseContext(); }, 2000); setTimeout(function () { x.restoreContext(); }, 4000); setTimeout(again, 6000);
        return;
      }
      d = window.__req('js/save.js').d; d.story.seen = 1; d.tutorial = 2;
      game.screens.cards = null; game.screens.popups.length = 0; game.screens.loginSeen = true;
      if (court === 'menu') game.screens.go('lobby');
      else if (place === 'run') crossing(game);
      else if (place === 'whole') { whole(game); return; }
      else { d.mode = 'duel'; d.ranked = false; game.startMatch(); if (game.pending) game.pending.map = sky ? 'court' : court; }
      timer = setInterval(function () {
        if (lost !== was) { clearInterval(timer); again(); return; }                   // the duel is gone with it: from the lobby once more
        if (court !== 'menu' && !(game.match && game.match.phase === 'live')) return;
        clearInterval(timer);
        if (sky) setInterval(function () { var m = game.match; if (m && m.phase === 'live' && m.omen.id !== sky) m.callOmen(sky); if (m) m.actors.forEach(function (x) { x.guardT = 1e9; }); }, 300);        // nobody falls, so that the picture shows it
        if (sky || place === 'run') takeOver(game.match);
        setTimeout(function () {
          function done(r) { if (lost !== was || game.r.gl.isContextLost()) again(); else pictures = r; }
          if (lost !== was) again(); else look(game.r.gl).then(done, function (e) { done({ seen: 0, wrong: [String(e)] }); });
        }, 4000);
      }, 500);
    }, 200);
  };
})();
