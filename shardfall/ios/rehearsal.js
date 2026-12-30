/**
 * Test builds of the iOS app only (copied by copy-game.sh, started by Rehearsal.swift): plays without hands and looks at the pictures.
 *
 *   __rehearse('menu' | 'court' | 'foundry' | 'hollow')   the lobby, or a duel in that court. 'court+canvas' also changes the way pictures reach
 *                                                         the graphics memory, to compare: see WAYS.
 *   __state()                                             JSON for the log. `pictures`: every picture of the loaded packages is read back from the
 *                                                         graphics memory and compared with its file; `wrong` must stay empty.
 */
(function () {
  'use strict';
  var app = window.__app, frames = 0, f0 = 0, t0 = 0, pictures = null;
  (function count() { frames++; requestAnimationFrame(count); })();

  window.__state = function () {
    var game = window.__game, m = game && game.match, now = performance.now(), n = frames - f0, s = (now - t0) / 1000;
    f0 = frames; t0 = now;
    return JSON.stringify({ state: game ? game.state : 'loading', phase: m ? m.phase : '', court: game && game.court ? game.court.id : '', quality: game ? game.quality : -1, fps: Math.round(n / s), size: [innerWidth, innerHeight, devicePixelRatio], inset: app.inset(),
      sound: app.sounds.map(function (c) { return c.state; }), saved: Object.keys(app.saved), gl: game && game.r && game.r.gl ? game.r.gl.getParameter(game.r.gl.RENDERER) : '', errors: app.errors.slice(0, 5), pictures: pictures });
  };

  /* ---- ways for a picture into the graphics memory */

  var sheet = document.createElement('canvas'), proto = WebGLRenderingContext.prototype, plain = proto.texImage2D, kept = [];
  function drawn(img) {
    sheet.width = img.naturalWidth; sheet.height = img.naturalHeight;
    sheet.getContext('2d').drawImage(img, 0, 0);
    return sheet;
  }
  var WAYS = {
    canvas: function (img) { return drawn(img); },
    keep: function (img) { kept.push(img); return img; }
  };
  function useWay(way) {
    proto.texImage2D = function () {
      var a = Array.prototype.slice.call(arguments);
      if (a.length === 6 && a[5] instanceof HTMLImageElement) a[5] = way(a[5]);
      return plain.apply(this, a);
    };
  }

  /* ---- the average colour of a texture, without a trace in the state of the game */

  var tool = null, N = 32;
  function mean(gl, tex) {
    if (!tool || tool.gl !== gl) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 u; void main() { u = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }'],
        [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 u; uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, u).rgb, 1.0); }']].forEach(function (d) {
        var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      tool = { gl: gl, p: p, b: gl.createBuffer(), t: gl.createTexture(), f: gl.createFramebuffer(), px: new Uint8Array(N * N * 4), fresh: true };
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
  function upload(gl, src, fmt, mips) {
    var old, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); old = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, t);
    plain.call(gl, gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, old);
    return t;
  }

  /** Every way for one picture that arrived wrong, to see which of them works on this machine. */
  async function ways(gl, path) {
    var o = {}, img = await load(path), t, bmp;
    function note(name, tex) { o[name] = mean(gl, tex).join() + (gl.getError() ? '!' : ''); gl.deleteTexture(tex); }
    note('direct', upload(gl, img, gl.RGB)); note('again', upload(gl, img, gl.RGB)); note('rgba', upload(gl, img, gl.RGBA));
    if (img.width === img.height) note('mips', upload(gl, img, gl.RGB, true));
    note('canvas', upload(gl, drawn(img), gl.RGB));
    try { await img.decode(); note('decoded', upload(gl, img, gl.RGB)); } catch (e) { o.decoded = String(e); }
    try { bmp = await createImageBitmap(img); note('bitmap', upload(gl, bmp, gl.RGB)); } catch (e) { o.bitmap = String(e); }
    img = await load(path); t = upload(gl, img, gl.RGB); img = null; await wait(1500); note('later', t);
    return o;
  }

  async function look(gl) {
    var Loader = window.__req('js/loader.js'), all = window.__req('js/manifest.js'), res = { seen: 0, wrong: [], ways: {} }, g, i, path, tex, a, b;
    for (g in all) for (i = 0; i < all[g].files.length; i++) {
      path = all[g].files[i][0];
      if (!/\.jpg$/.test(path) || !(tex = Loader.tex(path))) continue;
      try { b = truth(await load(path)); } catch (e) { res.wrong.push(String(e)); continue; }
      if (Loader.tex(path) !== tex) continue;                                                    // freed meanwhile
      a = mean(gl, tex); res.seen++;
      if (Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) > 20) res.wrong.push(path.replace('sub/', '') + ' ' + a.join() + ' for ' + b.join());
    }
    for (i = 0; i < Math.min(2, res.wrong.length); i++) { path = res.wrong[i].split(' ')[0]; if (!/^art/.test(path)) path = 'sub/' + path; res.ways[path] = await ways(gl, path); }
    return res;
  }

  window.__rehearse = function (what) {
    var court = what.split('+')[0], way = WAYS[what.split('+')[1]], timer = setInterval(function () {
      var game = window.__game, d;
      if (!game || game.state !== 'menu' || !game.screens) return;
      clearInterval(timer);
      if (way) useWay(way);
      d = window.__req('js/save.js').d; d.story.seen = 1; d.tutorial = 2;
      game.screens.cards = null; game.screens.popups.length = 0; game.screens.loginSeen = true;
      if (court === 'menu') game.screens.go('lobby');
      else { d.mode = 'duel'; d.ranked = false; game.startMatch(); if (game.pending) game.pending.map = court; }
      timer = setInterval(function () {
        if (court !== 'menu' && !(game.match && game.match.phase === 'live')) return;
        clearInterval(timer);
        setTimeout(function () { look(game.r.gl).then(function (r) { pictures = r; }, function (e) { pictures = { seen: 0, wrong: [String(e)] }; }); }, 4000);
      }, 500);
    }, 200);
  };
})();
