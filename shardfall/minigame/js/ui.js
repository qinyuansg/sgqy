'use strict';
/**
 * Immediate-mode UI drawn with WebGL (mini games have no DOM): parchment, ink, cinnabar seals and thin gold.
 *  - shapes are signed-distance rounded rectangles; paper adds a deckled edge and fibre grain
 *  - brush strokes, seals and emblems come from art/icon_ink.png, which is copied into the glyph atlas as soon as it
 *    has been loaded, so a whole screen shares one texture and needs only a few draw calls
 *  - glyphs and icons (ui_icons.js) are rasterised on demand with an offscreen 2D canvas, at the exact pixel size
 * All coordinates are "design units": the screen is at least 667 x 375 units.
 * Everything here also works before the ink sheet and the fonts have arrived; it just looks plainer.
 */
var M = require('./math');
var T = require('./i18n');
var Icons = require('./ui_icons');
var INK = require('./ui_atlas');
var Loader = require('./loader');

var VS = [
  'attribute vec2 aPos;',
  'attribute vec2 aUV;',
  'attribute vec4 aColor;',
  'attribute vec4 aShape;',
  'attribute vec4 aParams;',
  'uniform vec2 uInv;',
  'varying vec2 vUV;',
  'varying vec4 vColor;',
  'varying vec4 vShape;',
  'varying vec4 vParams;',
  'void main() {',
  '  vUV = aUV; vColor = aColor; vShape = aShape; vParams = aParams;',
  '  gl_Position = vec4(aPos.x * uInv.x - 1.0, 1.0 - aPos.y * uInv.y, 0.0, 1.0);',
  '}'
].join('\n');

// vParams.z picks the kind of quad: 0 plain shape, 1 atlas coverage (glyph, icon, brush mark), 2 render target,
// 3 ink creeping in from the screen edge, 4 picture, 5 paper or ink wash with grain, 6 raw copy
var FS = [
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform sampler2D uTex;',
  'uniform float uAA;',
  'uniform vec4 uGrain;',
  'varying vec2 vUV;',
  'varying vec4 vColor;',
  'varying vec4 vShape;',
  'varying vec4 vParams;',
  'void main() {',
  '  float mode = vParams.z;',
  '  vec4 col = vColor;',
  '  if (mode > 0.5 && mode < 1.5) {',
  '    col.a *= texture2D(uTex, vUV).a;',
  '  } else if (mode > 1.5 && mode < 2.5) {',
  '    vec4 t = texture2D(uTex, vUV);',
  '    col *= vec4(t.rgb / max(t.a, 0.004), t.a);',
  '  } else if (mode > 2.5 && mode < 3.5) {',
  // the noise is laid around the centre, so the ink runs inwards in long brush strokes; the middle stays clean
  '    float r = length(vShape.xy), an = atan(vShape.y, vShape.x) * 0.159155;',
  '    float n = texture2D(uTex, uGrain.xy + fract(vec2(an * 2.0 + 0.13, r * 0.12)) * uGrain.zw).g + texture2D(uTex, uGrain.xy + fract(vec2(an * 9.0, r * 0.2)) * uGrain.zw).g * 0.6 - 0.8;',
  '    col.a *= smoothstep(vParams.x, vParams.y, r + n * vParams.w);',
  '  } else if (mode > 5.5) {',
  '    col = texture2D(uTex, vUV);',
  '  } else {',
  '    vec2 q = abs(vShape.xy) - vShape.zw + vParams.x;',
  '    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vParams.x;',
  '    float aa = uAA + vParams.w;',
  '    if (mode > 4.5) {',
  '      vec2 g = texture2D(uTex, uGrain.xy + fract(vUV) * uGrain.zw).rg - 0.5;',
  '      d += g.g * vParams.y;',
  '      float rim = smoothstep(-13.0, 0.0, d);',
  '      col.rgb *= 1.0 + g.r * 0.115 - rim * rim * (0.07 + 0.16 * (g.g + 0.5));',
  '      col.a *= 1.0 - smoothstep(-aa, aa, d);',
  '    } else {',
  '      if (mode > 3.5) col.rgb *= texture2D(uTex, vUV).rgb;',
  '      float a = 1.0 - smoothstep(-aa, aa, d);',
  '      if (vParams.y > 0.0) a *= smoothstep(-uAA, uAA, d + vParams.y);',
  '      col.a *= a;',
  '    }',
  '  }',
  '  gl_FragColor = col;',
  '}'
].join('\n');

var AW = 2048, AH = 1536;          // atlas: ink sheet top left, icons top right, glyphs below
var MAX_BATCH = 2048;
var GRAIN = 190;                   // one tile of paper grain covers this many units
var NONE = {};

// Type faces by style: 0 small text, 1 the same with a little more weight, 2 display serif, 3 brush
var FACES = [
  { file: 'art/fold_sans.ttf', sys: '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif', bold: 'bold ' },
  { file: 'art/fold_serif.ttf', sys: '"Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", "PingFang SC", Georgia, serif', bold: 'bold ' },
  { file: 'art/fold_brush.ttf', sys: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", Georgia, serif', bold: 'bold ' }
];
var FACE_OF = [0, 0, 1, 2];
var ICON_PX = [24, 32, 40, 48, 64, 80, 96, 128, 192];

function Shelf(x0, y0, x1, y1) { this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.reset(); }
Shelf.prototype.reset = function () { this.x = this.x0; this.y = this.y0; this.h = 0; };
/** Finds room for w x h pixels; the corner is returned in this.ox / this.oy. */
Shelf.prototype.alloc = function (w, h) {
  if (this.x + w > this.x1) { this.x = this.x0; this.y += this.h + 1; this.h = 0; }
  if (this.y + h > this.y1) return false;
  this.ox = this.x; this.oy = this.y;
  this.x += w + 1;
  if (h > this.h) this.h = h;
  return true;
};

function UI(gl, P, renderer) {
  this.gl = gl;
  this.P = P;
  this.r = renderer;
  this.prog = renderer.program(VS, FS, ['aPos', 'aUV', 'aColor', 'aShape', 'aParams']);
  this.buf = gl.createBuffer();
  this.data = new Float32Array(MAX_BATCH * 4 * 16);
  this.n = 0;                 // quads in the current batch
  this.draws = 0;             // draw calls of the last frame
  this.tex = null;            // currently bound texture
  this.W = 667; this.H = 375; // design size
  this.s = 1;                 // logical px per design unit
  this.ppu = 2;               // device px per design unit
  this.time = 0;
  this.dt = 0.016;
  this.alpha = 1;             // global alpha multiplier (for fades)
  this.inputOn = true;
  this.onClick = null;        // callback for button sounds
  this.clips = [];

  this.ptr = { id: -1, x: -1, y: -1, sx: 0, sy: 0, down: false, pressed: false, released: false, tap: false, felt: false, moved: 0, dx: 0, dy: 0 };

  this.atlasTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AW, AH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  this.scratch = P.createOffscreenCanvas(256, 256);
  this.ctx = this.scratch.getContext('2d');
  this.shIcon = new Shelf(INK.w + 2, 1, AW - 1, INK.h);
  this.shGlyph = new Shelf(1, INK.h + 2, AW - 1, AH - 1);
  this.icons = {};
  this.faces = {};            // pixel size and style -> { font, g: char code -> glyph }
  this.kern = {};
  this.wraps = {}; this.wrapN = 0;
  this.inkOn = false;
  // a neutral grain keeps paper plain until the real tile arrives
  var gr = INK.r.grain, px = new Uint8Array((gr[2] + 4) * (gr[3] + 4) * 4);
  for (var i = 0; i < px.length; i++) px[i] = i % 4 === 3 ? 255 : 128;
  gl.texSubImage2D(gl.TEXTURE_2D, 0, gr[0] - 2, gr[1] - 2, gr[2] + 4, gr[3] + 4, gl.RGBA, gl.UNSIGNED_BYTE, px);

  this.fam = [null, null, null];
  this.fontsNew = false;
  this._loadFonts();
  this.resize();
}

UI.prototype.resize = function () {
  var P = this.P;
  var s = Math.min(P.H / 375, P.W / 667);
  if (!(s > 0)) s = 1;
  var ppu = s * P.scale;
  if (Math.abs(ppu - this.ppu) > 0.01) this._resetGlyphs();
  this.s = s;
  this.W = P.W / s;
  this.H = P.H / s;
  this.ppu = ppu;
  // safe insets in design units
  this.safeL = P.safe.l / s; this.safeR = P.safe.r / s; this.safeT = P.safe.t / s; this.safeB = P.safe.b / s;
  this.capsule = P.capsule ? { l: P.capsule.left / s, t: P.capsule.top / s, r: P.capsule.right / s, b: P.capsule.bottom / s } : null;
};

/* ------------------------------------------------------------------ atlas */

UI.prototype._loadFonts = function () {
  var self = this;
  if (!this.P.loadFont) return;
  function one(i) { self.P.loadFont(FACES[i].file, function (fam) { if (fam) { self.fam[i] = fam; self.fontsNew = true; } }); }
  for (var i = 0; i < FACES.length; i++) one(i);
};

/** Copies the ink sheet into its corner of the atlas (its pixels are straight alpha, so blending stays off). */
UI.prototype._loadInk = function () {
  var gl = this.gl, tex = Loader.tex(INK.file), fbo;
  if (!tex) return;
  fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.atlasTex, 0);
  this.inkOn = null;          // do not try again if this device cannot do it
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
    gl.viewport(0, 0, AW, AH);
    gl.disable(gl.BLEND);
    gl.uniform2f(this.prog.u.uInv, 2 / AW, 2 / AH);
    this._setTex(tex);
    // row 0 of a texture sits at the bottom of a framebuffer
    this._q(0, AH, INK.w, AH, INK.w, AH - INK.h, 0, AH - INK.h, 0, 0, 1, 1, 0, 0, 6, 0, 0, 1, 0, 1, 0, 0, 1, 1);
    this.flush();
    this.inkOn = true;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  this._setTex(this.atlasTex);
};

UI.prototype._wipe = function (x0, y0, x1, y1) {
  // old pixels would bleed into the new neighbours
  var gl = this.gl, rows = 64, w = x1 - x0, zero = this._zero || (this._zero = new Uint8Array(AW * rows * 4));
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  for (var y = y0; y < y1; y += rows) {
    var h = Math.min(rows, y1 - y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, zero.subarray(0, w * h * 4));
  }
  if (this.tex && this.tex !== this.atlasTex) gl.bindTexture(gl.TEXTURE_2D, this.tex);
};

UI.prototype._resetGlyphs = function () {
  this.faces = {};
  this.wraps = {}; this.wrapN = 0;
  this.shGlyph.reset();
  this._wipe(0, INK.h + 1, AW, AH);
};

UI.prototype._upload = function (x, y, w, h) {
  var gl = this.gl;
  var img = this.ctx.getImageData(0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(img.data.buffer, img.data.byteOffset, w * h * 4));
  if (this.tex && this.tex !== this.atlasTex) gl.bindTexture(gl.TEXTURE_2D, this.tex);
};

/** Whole device pixels for a text size in units, so that glyphs are drawn 1:1. */
UI.prototype._px = function (size) {
  var px = Math.round(size * this.ppu);
  if (px > 36) px = Math.round(px / 2) * 2;
  if (px > 80) px = Math.round(px / 4) * 4;
  return px < 9 ? 9 : (px > 160 ? 160 : px);
};

UI.prototype._face = function (px, st) {
  var key = px * 4 + st, f = this.faces[key];
  if (f) return f;
  var i = FACE_OF[st], F = FACES[i], fam = this.fam[i];
  // the embedded faces come in one weight each; style 1 gets a thin outline of its own colour instead of a second file
  f = { px: px, st: st, font: (fam || st === 0 ? '' : F.bold) + px + 'px ' + (fam ? '"' + fam + '", ' : '') + F.sys, fat: fam && st === 1 ? px * 0.030 : 0, g: {} };
  this.faces[key] = f;
  return f;
};

/** Glyph number i of str. The character itself is only cut out of the string when it has to be drawn for the first time. */
UI.prototype._glyph = function (f, code, str, i) {
  var g = f.g[code];
  if (g) return g;
  var ch = str.charAt(i), ctx = this.ctx, px = f.px, pad = 2 + Math.ceil(px * 0.06);
  ctx.font = f.font;
  var adv = ctx.measureText(ch).width;
  g = f.g[code] = { adv: adv, w: 0, h: 0, x: 0, y: 0, pad: pad };
  if (ch === ' ' || ch === '\u3000') return g;
  var w = Math.min(256, Math.ceil(adv) + pad * 2 + 2), h = Math.min(256, Math.ceil(px * 1.30) + 4);
  if (!this.shGlyph.alloc(w, h)) {
    // the atlas is full: start over (rare, only after very many different sizes)
    this.flush();
    this._resetGlyphs();
    if (!this.shGlyph.alloc(w, h)) return g;
    f.g = {}; f.g[code] = g;
    this.faces[px * 4 + f.st] = f;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(ch, pad, 2 + Math.round(px * 0.97));
  if (f.fat) { ctx.lineWidth = f.fat; ctx.lineJoin = 'round'; ctx.strokeText(ch, pad, 2 + Math.round(px * 0.97)); }
  g.x = this.shGlyph.ox; g.y = this.shGlyph.oy; g.w = w; g.h = h;
  this._upload(g.x, g.y, w, h);
  return g;
};

/** Pair kerning in em between Latin letters a and b, which are number i - 1 and i of str. */
UI.prototype._kern = function (st, a, b, str, i) {
  if (a < 65 || b < 65 || a > 122 || b > 122) return 0;
  var key = (st * 256 + a) * 256 + b, k = this.kern[key];
  if (k === undefined) {
    var f = this._face(100, st), ctx = this.ctx, s = str.substr(i - 1, 2);
    ctx.font = f.font;
    k = (ctx.measureText(s).width - ctx.measureText(s.charAt(0)).width - ctx.measureText(s.charAt(1)).width) / 100;
    this.kern[key] = k = k === k ? k : 0;
  }
  return k;
};

/** Width in device pixels. */
UI.prototype._width = function (str, f) {
  var w = 0, prev = 0;
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (prev) w += this._kern(f.st, prev, c, str, i) * f.px;
    w += this._glyph(f, c, str, i).adv;
    prev = c;
  }
  return w;
};

/** Units per raster pixel of a face: one whole screen pixel when that is close enough, so that small letters stay sharp. */
UI.prototype._k = function (size, f) {
  var k = size / f.px;
  return Math.abs(k * this.ppu - 1) < 0.05 ? 1 / this.ppu : k;
};

/** Width of a line in units. style as in text(). */
UI.prototype.measure = function (str, size, style) {
  var f = this._face(this._px(size), style === undefined ? 1 : style);
  return this._width(String(str), f) * this._k(size, f);
};

/* ------------------------------------------------------------------ frame */

UI.prototype.feed = function (events) {
  var p = this.ptr, s = this.s;
  p.pressed = false; p.released = false; p.tap = false; p.dx = 0; p.dy = 0;
  for (var i = 0; i < events.length; i++) {
    var e = events[i], x = e.x / s, y = e.y / s;
    if (e.t === 's') {
      // the newest finger counts: a thumb that still rests on the stick must not block the buttons of the pause menu
      p.id = e.id; p.x = p.sx = x; p.y = p.sy = y; p.down = true; p.pressed = true; p.moved = 0;
    } else if (e.id === p.id) {
      p.dx += x - p.x; p.dy += y - p.y;
      p.x = x; p.y = y;
      var d = Math.abs(x - p.sx) + Math.abs(y - p.sy);
      if (d > p.moved) p.moved = d;
      if (e.t === 'e') { p.down = false; p.released = true; p.tap = p.moved < 14; p.id = -1; }
      else if (e.t === 'c') this.letGo();                  // taken away by the system: no tap
    }
  }
};

/** A new screen: a finger that was put down on the last one must not press anything here when it is lifted. */
UI.prototype.letGo = function () { var p = this.ptr; p.id = -1; p.down = p.pressed = p.released = p.tap = false; };

UI.prototype.begin = function (dt) {
  var gl = this.gl, gr = INK.r.grain;
  this.dt = dt;
  this.time += dt;
  this.n = 0; this.draws = 0;
  this.tex = this.atlasTex;
  this.alpha = 1;
  this.inputOn = true;
  this.ptr.felt = false;
  this.clips.length = 0;
  if (this.fontsNew) { this.fontsNew = false; this.kern = {}; this._resetGlyphs(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.SCISSOR_TEST);
  gl.depthMask(false);
  gl.useProgram(this.prog.p);
  this.r._attribs(5);
  gl.uniform1f(this.prog.u.uAA, 0.7 / this.ppu);
  gl.uniform1i(this.prog.u.uTex, 0);
  gl.uniform4f(this.prog.u.uGrain, gr[0] / AW, gr[1] / AH, gr[2] / AW, gr[3] / AH);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  if (this.inkOn === false && Loader.has(INK.file)) this._loadInk();
  gl.viewport(0, 0, this.P.canvas.width, this.P.canvas.height);
  gl.uniform2f(this.prog.u.uInv, 2 / this.W, 2 / this.H);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
};

UI.prototype.flush = function () {
  if (!this.n) return;
  var gl = this.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
  gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * 64), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.r.quadIbo);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 64, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 64, 8);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 64, 16);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 64, 32);
  gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 64, 48);
  gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0);
  this.n = 0; this.draws++;
};

UI.prototype.end = function () {
  this.flush();
  var gl = this.gl;
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
};

UI.prototype._setTex = function (tex) {
  if (this.tex !== tex) {
    this.flush();
    this.tex = tex;
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
  }
};

UI.prototype._scissor = function (c) {
  var k = this.ppu, ch = this.P.canvas.height;
  this.gl.scissor(Math.floor(c[0] * k), Math.floor(ch - (c[1] + c[3]) * k), Math.max(0, Math.ceil(c[2] * k)), Math.max(0, Math.ceil(c[3] * k)));
};

UI.prototype.pushClip = function (x, y, w, h) {
  this.flush();
  if (this.clips.length) {
    var c = this.clips[this.clips.length - 1];
    var x1 = Math.max(x, c[0]), y1 = Math.max(y, c[1]);
    var x2 = Math.min(x + w, c[0] + c[2]), y2 = Math.min(y + h, c[1] + c[3]);
    x = x1; y = y1; w = Math.max(0, x2 - x1); h = Math.max(0, y2 - y1);
  }
  this.clips.push([x, y, w, h]);
  this.gl.enable(this.gl.SCISSOR_TEST);
  this._scissor(this.clips[this.clips.length - 1]);
};

UI.prototype.popClip = function () {
  this.flush();
  this.clips.pop();
  if (this.clips.length) this._scissor(this.clips[this.clips.length - 1]);
  else this.gl.disable(this.gl.SCISSOR_TEST);
};

/* ------------------------------------------------------------- primitives */

/**
 * Low-level quad. Corners: 0 = top-left, 1 = top-right, 2 = bottom-right, 3 = bottom-left.
 * lx,ly = local half extents at the corners; hx,hy = shape half size.
 */
UI.prototype._q = function (x0, y0, x1, y1, x2, y2, x3, y3, lx, ly, hx, hy, rad, stroke, mode, soft, c0, a0, c1, a1, u0, v0, u1, v1) {
  if (this.n >= MAX_BATCH) this.flush();
  var d = this.data, o = this.n * 64;
  var r0 = ((c0 >> 16) & 255) / 255, g0 = ((c0 >> 8) & 255) / 255, b0 = (c0 & 255) / 255;
  var r1 = ((c1 >> 16) & 255) / 255, g1 = ((c1 >> 8) & 255) / 255, b1 = (c1 & 255) / 255;
  a0 *= this.alpha; a1 *= this.alpha;
  // v0
  d[o] = x0; d[o + 1] = y0; d[o + 2] = u0; d[o + 3] = v0; d[o + 4] = r0; d[o + 5] = g0; d[o + 6] = b0; d[o + 7] = a0;
  d[o + 8] = -lx; d[o + 9] = -ly; d[o + 10] = hx; d[o + 11] = hy; d[o + 12] = rad; d[o + 13] = stroke; d[o + 14] = mode; d[o + 15] = soft;
  o += 16;
  d[o] = x1; d[o + 1] = y1; d[o + 2] = u1; d[o + 3] = v0; d[o + 4] = r0; d[o + 5] = g0; d[o + 6] = b0; d[o + 7] = a0;
  d[o + 8] = lx; d[o + 9] = -ly; d[o + 10] = hx; d[o + 11] = hy; d[o + 12] = rad; d[o + 13] = stroke; d[o + 14] = mode; d[o + 15] = soft;
  o += 16;
  d[o] = x2; d[o + 1] = y2; d[o + 2] = u1; d[o + 3] = v1; d[o + 4] = r1; d[o + 5] = g1; d[o + 6] = b1; d[o + 7] = a1;
  d[o + 8] = lx; d[o + 9] = ly; d[o + 10] = hx; d[o + 11] = hy; d[o + 12] = rad; d[o + 13] = stroke; d[o + 14] = mode; d[o + 15] = soft;
  o += 16;
  d[o] = x3; d[o + 1] = y3; d[o + 2] = u0; d[o + 3] = v1; d[o + 4] = r1; d[o + 5] = g1; d[o + 6] = b1; d[o + 7] = a1;
  d[o + 8] = -lx; d[o + 9] = ly; d[o + 10] = hx; d[o + 11] = hy; d[o + 12] = rad; d[o + 13] = stroke; d[o + 14] = mode; d[o + 15] = soft;
  this.n++;
};

/** Rounded rectangle. o: { r (radius), a (alpha), c2 (bottom colour), a2 (bottom alpha), stroke, skew, soft } */
UI.prototype.rect = function (x, y, w, h, col, o) {
  o = o || NONE;
  var a = o.a === undefined ? 1 : o.a;
  var c2 = o.c2 === undefined ? col : o.c2;
  var a2 = o.a2 === undefined ? a : o.a2;
  var soft = o.soft || 0;
  var pad = 1.5 / this.ppu + soft;
  var hx = w / 2, hy = h / 2;
  var rad = Math.min(o.r || 0, hx, hy);
  var sk = o.skew || 0;
  var lx = hx + pad, ly = hy + pad;
  var skp = sk * (ly / (hy || 1)) / 2; // skew offset at padded corners
  var cx = x + hx + sk / 2, cy = y + hy;
  this._q(cx - lx + skp, cy - ly, cx + lx + skp, cy - ly, cx + lx - skp, cy + ly, cx - lx - skp, cy + ly,
    lx, ly, hx, hy, rad, o.stroke || 0, 0, soft, col, a, c2, a2, 0, 0, 0, 0);
};

/** Rectangle whose alpha runs from a0 (left) to a1 (right). */
UI.prototype.fade = function (x, y, w, h, col, a0, a1) {
  this._q(x, y + h, x, y, x + w, y, x + w, y + h, h / 2, w / 2, h, w, 0, 0, 0, 0, col, a0, col, a1, 0, 0, 0, 0);
};

UI.prototype.circle = function (cx, cy, r, col, a, stroke, soft) {
  var pad = 1.5 / this.ppu + (soft || 0), l = r + pad;
  this._q(cx - l, cy - l, cx + l, cy - l, cx + l, cy + l, cx - l, cy + l, l, l, r, r, r, stroke || 0, 0, soft || 0, col, a === undefined ? 1 : a, col, a === undefined ? 1 : a, 0, 0, 0, 0);
};

UI.prototype.line = function (x1, y1, x2, y2, w, col, a) {
  var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.0001) return;
  dx /= len; dy /= len;
  var hw = w / 2, hl = len / 2 + hw, pad = 1.5 / this.ppu;
  var lx = hl + pad, ly = hw + pad;
  var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  var ax = dx * lx, ay = dy * lx, bx = -dy * ly, by = dx * ly;
  if (a === undefined) a = 1;
  this._q(cx - ax - bx, cy - ay - by, cx + ax - bx, cy + ay - by, cx + ax + bx, cy + ay + by, cx - ax + bx, cy - ay + by,
    lx, ly, hl, hw, hw, 0, 0, 0, col, a, col, a, 0, 0, 0, 0);
};

/** Arc from angle a0 to a1 (radians, 0 = up, clockwise). */
UI.prototype.arc = function (cx, cy, r, w, a0, a1, col, a) {
  var span = a1 - a0;
  if (Math.abs(span) < 0.001 || !(a > 0)) return;
  // slices of a ring that share their edges, so a translucent arc shows no seams
  var n = Math.ceil(Math.abs(span) / 0.5), step = span / n, R = r + w / 2, pad = 1.5 / this.ppu, ro = (R + pad) / Math.cos(step / 2), ri = Math.max(0, r - w / 2 - pad);
  var cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255, s0 = Math.sin(a0), c0 = Math.cos(a0);
  a *= this.alpha;
  for (var i = 1; i <= n; i++) {
    var t = a0 + step * i, s1 = Math.sin(t), c1 = Math.cos(t);
    if (this.n >= MAX_BATCH) this.flush();
    this._ring(0, cx, cy, s0 * ro, -c0 * ro, R, w, cr, cg, cb, a); this._ring(16, cx, cy, s1 * ro, -c1 * ro, R, w, cr, cg, cb, a);
    this._ring(32, cx, cy, s1 * ri, -c1 * ri, R, w, cr, cg, cb, a); this._ring(48, cx, cy, s0 * ri, -c0 * ri, R, w, cr, cg, cb, a);
    this.n++;
    s0 = s1; c0 = c1;
  }
};

/** One corner of a slice for arc(): the plain shape is a circle of radius R of which only the outer w units are filled. */
UI.prototype._ring = function (k, cx, cy, x, y, R, w, r, g, b, a) {
  var d = this.data, o = this.n * 64 + k;
  d[o] = cx + x; d[o + 1] = cy + y; d[o + 2] = 0; d[o + 3] = 0; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a;
  d[o + 8] = x; d[o + 9] = y; d[o + 10] = R; d[o + 11] = R; d[o + 12] = R; d[o + 13] = w; d[o + 14] = 0; d[o + 15] = 0;
};

/** Ink that creeps in from the screen edge: clear at radius `inner`, full at `outer` (1 = middle of an edge). */
UI.prototype.vignette = function (col, a, inner, outer, rough) {
  var W = this.W, H = this.H;
  this._setTex(this.atlasTex);
  this._q(0, 0, W, 0, W, H, 0, H, 1, 1, 1, 1, inner, outer, 3, rough === undefined ? 0.5 : rough, col, a, col, a, 0, 0, W / 1500, H / 1500);
};

/**
 * Paper, or any other colour with paper grain. o: { r, a, c2, deckle: roughness of the edge in units, soft: feathering }
 * The grain is pinned to the sheet, so a moving panel takes its fibres along.
 */
UI.prototype.fibre = function (x, y, w, h, col, o) {
  o = o || NONE;
  var a = o.a === undefined ? 1 : o.a, dk = o.deckle === undefined ? 1.6 : o.deckle, soft = o.soft || 0;
  var pad = 1.5 / this.ppu + soft + dk * 0.5, hx = w / 2, hy = h / 2, lx = hx + pad, ly = hy + pad, cx = x + hx, cy = y + hy;
  var su = (w * 0.013) % 1, sv = (h * 0.017) % 1;   // sheets of different size show different fibres
  this._setTex(this.atlasTex);
  this._q(cx - lx, cy - ly, cx + lx, cy - ly, cx + lx, cy + ly, cx - lx, cy + ly, lx, ly, hx, hy, Math.min(o.r || 0, hx, hy), dk, 5, soft,
    col, a, o.c2 === undefined ? col : o.c2, a, su, sv, su + lx * 2 / GRAIN, sv + ly * 2 / GRAIN);
};

/**
 * One leaf of an accordion-folded sheet: the left and right edges sit dl and dr units lower, and the colour runs from
 * the left edge (col) to the right one (c2). o: { a, c2, deckle }
 */
UI.prototype.leaf = function (x, y, w, h, dl, dr, col, o) {
  o = o || NONE;
  var a = o.a === undefined ? 1 : o.a, dk = o.deckle === undefined ? 1.2 : o.deckle, pad = 1.5 / this.ppu + dk * 0.5;
  var hx = h / 2, hy = w / 2, su = (x * 0.013) % 1, sv = (w * 0.017) % 1;
  this._setTex(this.atlasTex);
  this._q(x - pad, y + h + dl + pad, x - pad, y + dl - pad, x + w + pad, y + dr - pad, x + w + pad, y + h + dr + pad,
    hx + pad, hy + pad, hx, hy, 0, dk, 5, 0, col, a, o.c2 === undefined ? col : o.c2, a, su, sv, su + h / GRAIN, sv + w / GRAIN);
};

/** One region of the ink sheet, stretched into a rectangle. o: { flipX, flipY, c2 } */
UI.prototype.mark = function (name, x, y, w, h, col, a, o) {
  var r = INK.r[name];
  if (!this.inkOn || !r) return false;
  this._setTex(this.atlasTex);
  var u0 = r[0] / AW, v0 = r[1] / AH, u1 = (r[0] + r[2]) / AW, v1 = (r[1] + r[3]) / AH, t;
  if (o && o.flipX) { t = u0; u0 = u1; u1 = t; }
  if (o && o.flipY) { t = v0; v0 = v1; v1 = t; }
  if (a === undefined) a = 1;
  this._q(x, y, x + w, y, x + w, y + h, x, y + h, 0, 0, 1, 1, 0, 0, 1, 0, col, a, o && o.c2 !== undefined ? o.c2 : col, a, u0, v0, u1, v1);
  return true;
};

// atlas pixels that may not be stretched at either end of a brush mark, and how much of its width is used: the last wisps
// of the dry tails are left out, so that a mark really ends where its value ends
var CAPS = { stroke: [60, 120, 500], line: [34, 110, 372], block: [40, 64, 400], plate: [36, 52, 356] };

/** A brush stroke of any length: the ragged ends keep their proportions, the middle is stretched. */
UI.prototype.brush = function (name, x, y, w, h, col, a, c2) {
  // the long dry tail of the thin line needs room; a short dash is cut from the broad stroke instead
  if (name === 'line' && w < h * 13) name = 'stroke';
  var r = INK.r[name], cap = CAPS[name];
  if (a === undefined) a = 1;
  if (c2 === undefined) c2 = col;
  if (w <= 0) return;
  if (!this.inkOn) { this.rect(x + 1, y + h * 0.14, Math.max(0, w - 2), h * 0.72, col, { r: h * 0.2, a: a, c2: c2 }); return; }
  this._setTex(this.atlasTex);
  var k = h / r[3], l = cap[0] * k, t = cap[1] * k, f = Math.min(1, w / (l + t));
  l *= f; t *= f;
  var v0 = r[1] / AH, v1 = (r[1] + r[3]) / AH, u0 = r[0] / AW, u1 = (r[0] + cap[0]) / AW, u2 = (r[0] + cap[2] - cap[1]) / AW, u3 = (r[0] + cap[2]) / AW;
  var x1 = x + l, x2 = x + w - t, x3 = x + w, y1 = y + h;
  this._q(x, y, x1, y, x1, y1, x, y1, 0, 0, 1, 1, 0, 0, 1, 0, col, a, c2, a, u0, v0, u1, v1);
  if (x2 > x1 + 0.01) this._q(x1, y, x2, y, x2, y1, x1, y1, 0, 0, 1, 1, 0, 0, 1, 0, col, a, c2, a, u1, v0, u2, v1);
  this._q(x2, y, x3, y, x3, y1, x2, y1, 0, 0, 1, 1, 0, 0, 1, 0, col, a, c2, a, u2, v0, u3, v1);
};

/** Dividing rule with a folded lozenge in the middle, centred on cx. */
UI.prototype.rule = function (cx, y, w, col, a) {
  if (a === undefined) a = 1;
  if (!this.inkOn) { this.fade(cx - w / 2, y - 0.4, w / 2, 0.8, col, 0, a); this.fade(cx, y - 0.4, w / 2, 0.8, col, a, 0); return; }
  var r = INK.r.hair, m = 34, k = 0.5, hw = m * k / 2, hh = r[3] * k / 2, side = (r[2] - m) / 2;
  var v0 = r[1] / AH, v1 = (r[1] + r[3]) / AH, u0 = r[0] / AW, u1 = (r[0] + side) / AW, u2 = (r[0] + side + m) / AW, u3 = (r[0] + r[2]) / AW;
  this._setTex(this.atlasTex);
  this._q(cx - w / 2, y - hh, cx - hw, y - hh, cx - hw, y + hh, cx - w / 2, y + hh, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
  this._q(cx - hw, y - hh, cx + hw, y - hh, cx + hw, y + hh, cx - hw, y + hh, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u1, v0, u2, v1);
  this._q(cx + hw, y - hh, cx + w / 2, y - hh, cx + w / 2, y + hh, cx + hw, y + hh, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u2, v0, u3, v1);
};

/** Thin gilt frame just inside a rectangle, with folded corners. */
UI.prototype.frame = function (x, y, w, h, col, a, inset, corner) {
  var i = inset === undefined ? 5 : inset, c = corner === undefined ? 22 : corner;
  x += i; y += i; w -= i * 2; h -= i * 2;
  if (!this.inkOn || !c || w < c * 2.4 || h < c * 2.2) { this.rect(x, y, w, h, col, { a: a, stroke: 0.8 }); return; }
  this.mark('corner', x, y, c, c, col, a, NONE);
  this.mark('corner', x + w - c, y, c, c, col, a, FX);
  this.mark('corner', x, y + h - c, c, c, col, a, FY);
  this.mark('corner', x + w - c, y + h - c, c, c, col, a, FXY);
  // the drawn corners fade out where the plain rules take over
  var e = c * 0.72, g = c * 0.05;
  this.rect(x + e, y + g - 0.4, w - e * 2, 0.8, col, { a: a }); this.rect(x + e, y + h - g - 0.4, w - e * 2, 0.8, col, { a: a });
  this.rect(x + g - 0.4, y + e, 0.8, h - e * 2, col, { a: a }); this.rect(x + w - g - 0.4, y + e, 0.8, h - e * 2, col, { a: a });
};
var FX = { flipX: 1 }, FY = { flipY: 1 }, FXY = { flipX: 1, flipY: 1 };

/** The shadow of large letters is laid down in several thin passes, so that it has no hard edge: offsets in parts of the size. */
var SOFT = [0, 0.02, -0.03, 0.035, 0.03, 0.035, 0, 0.06, 0, 0.09];

/**
 * One line of text. y is the vertical centre of the capitals. Returns the width.
 * o: { al: 'l'|'c'|'r', st: 0 small | 1 strong | 2 serif | 3 brush, a, maxW: shrink to this width, ls: letter spacing,
 *      sc: extra scale for animations, c2: bottom colour, sh: soft shadow alpha, ol: outline alpha (for text over the 3D view), olc }
 */
UI.prototype.text = function (str, x, y, size, col, o) {
  if (str === undefined || str === null) return 0;
  str = String(str);
  o = o || NONE;
  var st = o.st === undefined ? 1 : o.st, a = o.a === undefined ? 1 : o.a, ls = o.ls || 0, n = str.length;
  if (!n || a <= 0.003) return 0;
  var f = this._face(this._px(size), st), k = this._k(size, f), w = this._width(str, f) * k + ls * (n - 1), ppu = this.ppu, snap;
  if (o.maxW && w > o.maxW) {
    size *= o.maxW / w; ls *= o.maxW / w;
    f = this._face(this._px(size), st);
    k = this._k(size, f);
    w = this._width(str, f) * k + ls * (n - 1);
    if (w > o.maxW) { k *= o.maxW / w; ls *= o.maxW / w; w = o.maxW; }
  }
  if (o.sc) { k *= o.sc; ls *= o.sc; w *= o.sc; size *= o.sc; }
  snap = !o.sc && Math.abs(k * ppu - 1) < 1e-6;
  var penX = o.al === 'c' ? x - w / 2 : (o.al === 'r' ? x - w : x);
  var top = y + size * 0.36 - (2 + Math.round(f.px * 0.97)) * k;
  if (snap) top = Math.round(top * ppu) / ppu;
  this._setTex(this.atlasTex);
  if (o.sh) {
    var shc = o.shc === undefined ? 0x0d0907 : o.shc;
    if (size < 26) this._run(str, f, penX, top + Math.max(0.7, size * 0.07), k, ls, shc, a * o.sh, undefined, snap);
    else for (var q = 0; q < SOFT.length; q += 2) this._run(str, f, penX + SOFT[q] * size, top + SOFT[q + 1] * size, k, ls, shc, a * o.sh * 0.34, undefined, false);
  }
  if (o.ol) {
    var e = Math.max(0.55, Math.min(1.1, size * 0.055)), oc = o.olc === undefined ? 0x0d0907 : o.olc, oa = a * o.ol;
    this._run(str, f, penX - e, top - e * 0.6, k, ls, oc, oa, undefined, false); this._run(str, f, penX + e, top - e * 0.6, k, ls, oc, oa, undefined, false);
    this._run(str, f, penX - e, top + e, k, ls, oc, oa, undefined, false); this._run(str, f, penX + e, top + e, k, ls, oc, oa, undefined, false);
  }
  this._run(str, f, penX, top, k, ls, col, a, o.c2, snap);
  return w;
};

UI.prototype._run = function (str, f, x, top, k, ls, col, a, c2, snap) {
  var prev = 0, ppu = this.ppu, n = str.length;
  if (c2 === undefined) c2 = col;
  for (var i = 0; i < n; i++) {
    var c = str.charCodeAt(i), g;
    if (prev) x += this._kern(f.st, prev, c, str, i) * f.px * k;
    g = this._glyph(f, c, str, i);
    prev = c;
    if (g.w) {
      var gx = x - g.pad * k, gw = g.w * k, gh = g.h * k;
      if (snap) gx = Math.round(gx * ppu) / ppu;
      this._q(gx, top, gx + gw, top, gx + gw, top + gh, gx, top + gh, 0, 0, 1, 1, 0, 0, 1, 0, col, a, c2, a, g.x / AW, g.y / AH, (g.x + g.w) / AW, (g.y + g.h) / AH);
    }
    x += g.adv * k + ls;
  }
};

/** Characters below each other, as on a hanging scroll. y = top of the first one. Returns the height. */
UI.prototype.textV = function (str, cx, y, size, col, o) {
  var gap = size * (1 + ((o && o.gap) || 0.06)), oo = {}, k;
  if (o) for (k in o) oo[k] = o[k];
  oo.al = 'c'; oo.maxW = 0;
  for (var i = 0, cy = y + size * 0.52; i < str.length; i++) {
    var ch = str.charAt(i), stop = '，。、'.indexOf(ch) >= 0;
    // in vertical lines commas and full stops hang in the upper right corner of their square
    if (stop) this.text(ch, cx + size * 0.52, cy - size * 0.42, size, col, oo);
    else this.text(ch, '：；'.indexOf(ch) >= 0 ? cx + size * 0.3 : cx, cy, size, col, oo);
    cy += stop ? gap * 0.62 : gap;
  }
  return cy - y - size * 0.52;
};

/** Cuts a Chinese sentence into vertical columns of at most per characters, at its punctuation where possible. */
UI.prototype.columns = function (str, per) {
  var key = str + '|v' + per, out = this.wraps[key], part = str.match(/[^，。：；？！]+[，。：；？！]*/g) || [str], cur = '', i;
  if (out) return out;
  out = this.wraps[key] = [];
  for (i = 0; i < part.length; i++) {
    if (cur && cur.length + part[i].length > per) { out.push(cur); cur = ''; }
    cur += part[i];
    while (cur.length > per + 1) { out.push(cur.substr(0, per)); cur = cur.substr(per); }
  }
  if (cur) out.push(cur);
  return out;
};

var NO_START = '，。、；：！？）》」』”’…—·,.;:!?)%', NO_END = '（《「『“‘(';

var PAUSE = '，。；：！？、」…,.;:!?';

/** Sets tokens in `rows` lines of similar length; a break after a comma or full stop is worth some unevenness. */
function even(tok, wid, rows, maxW) {
  var n = tok.length, sum = [0], cost = [0], from = [], i, j, r, out = [];
  for (i = 0; i < n; i++) sum.push(sum[i] + wid[i]);
  var avg = sum[n] / rows;
  for (i = 1; i <= n; i++) cost.push(1e9);
  for (r = 1; r <= rows; r++) {
    var next = [], back = [];
    for (i = 0; i <= n; i++) {
      next.push(1e9); back.push(0);
      if (i < n && r === rows) continue;
      var last = i && tok[i - 1] === ' ' ? i - 1 : i, w0 = last ? tok[last - 1] : '', end = w0.charAt(w0.length - 1);
      var p = i === n || PAUSE.indexOf(end) >= 0 ? 0 : (end.charCodeAt(0) > 0x2E80 ? 0.45 : 0.06);
      if (p === 0.06 && last > 2 && '.!?'.indexOf(tok[last - 3].charAt(tok[last - 3].length - 1)) >= 0) p = 0.2;      // one word of the next sentence
      for (j = 0; j < last; j++) {
        if (cost[j] >= 1e9) continue;
        var w = sum[last] - sum[tok[j] === ' ' ? j + 1 : j], d = (w - avg) / avg, c = cost[j] + d * d + p;
        if (w <= maxW && c < next[i]) { next[i] = c; back[i] = j; }
      }
    }
    cost = next; from.push(back);
  }
  if (cost[n] >= 1e9) return null;
  for (i = n, r = rows - 1; r >= 0; r--) { j = from[r][i]; out.unshift(tok.slice(j, i).join('').replace(/^ +| +$/g, '')); i = j; }
  return out;
}

/** Breaks a text into lines no wider than maxW (balance: of similar length). The result is cached; do not change it. */
UI.prototype.wrap = function (str, size, st, maxW, balance) {
  str = String(str);
  var key = str + '|' + size + '|' + st + '|' + Math.round(maxW) + (balance ? 'b' : ''), hit = this.wraps[key];
  if (hit) return hit;
  if (++this.wrapN > 240) { this.wraps = {}; this.wrapN = 1; }
  var self = this, f = this._face(this._px(size), st), k = this._k(size, f), tok = [], cur = '', wid = [], i;
  function push() { if (cur) { tok.push(cur); cur = ''; } }
  // a hyphen is a place to break only in a word that does not fit on one line
  function wide(at) { var a = str.lastIndexOf(' ', at) + 1, b = str.indexOf(' ', at); return self._width(str.slice(a, b < 0 ? str.length : b), f) * k > maxW; }
  for (i = 0; i < str.length; i++) {
    var ch = str.charAt(i), cjk = str.charCodeAt(i) > 0x2E80;
    if (ch === '\n' || ch === ' ') { push(); tok.push(ch); }
    // punctuation never starts a line, opening brackets never end one
    else if (NO_START.indexOf(ch) >= 0) { if (!cur && tok.length && tok[tok.length - 1] !== ' ' && tok[tok.length - 1] !== '\n') cur = tok.pop(); cur += ch; if (cjk) push(); }
    else if (NO_END.indexOf(ch) >= 0) { if (cjk) push(); cur += ch; }
    else if (cjk) { if (cur && NO_END.indexOf(cur.charAt(cur.length - 1)) < 0) push(); cur += ch; push(); }
    else { cur += ch; if (ch === '-' && cur.length > 3 && wide(i)) push(); }
  }
  push();
  for (i = 0; i < tok.length; i++) wid.push(tok[i] === '\n' ? 0 : self._width(tok[i], f) * k);
  function fill(max) {
    var lines = [], line = '', w = 0;
    for (var j = 0; j < tok.length; j++) {
      if (tok[j] === '\n') { lines.push(line); line = ''; w = 0; continue; }
      if (line && tok[j] !== ' ' && w + wid[j] > max) { lines.push(line); line = ''; w = 0; }
      if (!line && tok[j] === ' ') continue;
      line += tok[j]; w += wid[j];
    }
    if (line) lines.push(line);
    for (j = 0; j < lines.length; j++) lines[j] = lines[j].replace(/ +$/, '');
    return lines;
  }
  var out = fill(maxW);
  if (balance && out.length > 1 && str.indexOf('\n') < 0) out = even(tok, wid, out.length, maxW) || out;
  this.wraps[key] = out;
  return out;
};

/**
 * Wrapped text; y = centre of the first line. o as for text() plus { bal: even line lengths }; o.maxW = how wide a single long
 * word may get (default: the column) before it is set smaller. Returns the number of lines.
 */
UI.prototype.textWrap = function (str, x, y, size, col, maxW, lineH, o) {
  var st = (o && o.st !== undefined) ? o.st : 0, lines = this.wrap(str, size, st, maxW, o && o.bal), oo = {}, k;
  if (o) for (k in o) oo[k] = o[k];
  oo.st = st;
  for (var i = 0; i < lines.length; i++) {
    if (!o || !o.maxW) oo.maxW = lines[i].indexOf(' ') < 0 && this.measure(lines[i], size, st) > maxW ? maxW : 0;
    this.text(lines[i], x, y + i * lineH, size, col, oo);
  }
  return lines.length;
};

/** Wrapped text that gets smaller (down to 9 units) until it fits into w x h; y = top edge. Returns the height used. */
UI.prototype.textBox = function (str, x, y, size, col, w, h, o) {
  var st = (o && o.st !== undefined) ? o.st : 0, lh = (o && o.lh) || 1.5, lines;
  for (;; size -= 0.5) {
    lines = this.wrap(str, size, st, w, o && o.bal);
    if (lines.length * size * lh <= h || size <= 9) break;
  }
  this.textWrap(str, x, y + size * lh * 0.5, size, col, w, size * lh, o);
  return lines.length * size * lh;
};

/** A short name centred on cx, cy: on one line, or on two when it does not fit well. */
UI.prototype.caption = function (str, cx, cy, size, col, maxW, st, a) {
  var o = { al: 'c', st: st, maxW: maxW, a: a }, l = this.measure(str, size, st) > maxW * 1.06 ? this.wrap(str, size, st, maxW, true) : null;
  if (!l || l.length < 2) { this.text(str, cx, cy, size, col, o); return 1; }
  var rest = l.length > 2 ? l.slice(1).join(' ').replace(/- /g, '-') : l[1];
  size *= Math.min(1, maxW / Math.max(this.measure(l[0], size, st), this.measure(rest, size, st)));      // both lines in one size
  this.text(l[0], cx, cy - size * 0.55, size, col, o); this.text(rest, cx, cy + size * 0.55, size, col, o);
  return 2;
};

UI.prototype._iconAt = function (name, px) {
  var i = 0;
  while (i < ICON_PX.length - 1 && ICON_PX[i] < px * 0.92) i++;
  var S = ICON_PX[i], set = this.icons[name] || (this.icons[name] = {}), ic = set[S];
  if (ic) return ic;
  if (!Icons.draw[name]) return null;
  if (!this.shIcon.alloc(S, S)) {
    this.flush();
    this.icons = {}; set = this.icons[name] = {};
    this.shIcon.reset();
    this._wipe(INK.w + 1, 0, AW, INK.h + 1);
    this.shIcon.alloc(S, S);
  }
  var ctx = this.ctx;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.scale(S / 64, S / 64);
  Icons.paint(name, ctx);
  ctx.restore();
  ic = set[S] = { x: this.shIcon.ox, y: this.shIcon.oy, w: S, h: S };
  this._upload(ic.x, ic.y, S, S);
  return ic;
};

/** Icon from ui_icons.js. o: { ol: outline alpha, for icons over the 3D view } */
UI.prototype.icon = function (name, cx, cy, size, col, a, rot, o) {
  var h = size / 2, r = INK.r[name], ic;
  if (a === undefined) a = 1;
  if (r && this.inkOn && size * this.ppu > 44 && r[2] === r[3]) ic = _ic(r); else ic = this._iconAt(name, size * this.ppu);
  if (!ic) return;
  this._setTex(this.atlasTex);
  var u0 = ic.x / AW, v0 = ic.y / AH, u1 = (ic.x + ic.w) / AW, v1 = (ic.y + ic.h) / AH;
  if (o && o.ol) { var e = Math.max(0.6, size * 0.045), oc = 0x0d0907, oa = a * o.ol, j; for (j = 0; j < 4; j++) { var ex = j % 2 ? e : -e, ey = j < 2 ? e : -e; this._q(cx - h + ex, cy - h + ey, cx + h + ex, cy - h + ey, cx + h + ex, cy + h + ey, cx - h + ex, cy + h + ey, 0, 0, 1, 1, 0, 0, 1, 0, oc, oa, oc, oa, u0, v0, u1, v1); } }
  if (rot) {
    var c = Math.cos(rot) * h, s = Math.sin(rot) * h;
    this._q(cx - c + s, cy - s - c, cx + c + s, cy + s - c, cx + c - s, cy + s + c, cx - c - s, cy - s + c, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
  } else {
    this._q(cx - h, cy - h, cx + h, cy - h, cx + h, cy + h, cx - h, cy + h, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
  }
};

/** Something light tumbling in the wind: an icon whose width follows the turn (-1..1). All sizes share one drawing. */
UI.prototype.flake = function (name, cx, cy, size, rot, turn, col, a) {
  var ic = this._iconAt(name, 30);
  if (!ic) return;
  this._setTex(this.atlasTex);
  var h = size / 2, c = Math.cos(rot) * h, s = Math.sin(rot) * h, px = c * turn, py = s * turn;
  var u0 = ic.x / AW, v0 = ic.y / AH, u1 = (ic.x + ic.w) / AW, v1 = (ic.y + ic.h) / AH;
  this._q(cx - px + s, cy - py - c, cx + px + s, cy + py - c, cx + px - s, cy + py + c, cx - px - s, cy - py + c, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
};
var _icTmp = { x: 0, y: 0, w: 0, h: 0 };
function _ic(r) { _icTmp.x = r[0]; _icTmp.y = r[1]; _icTmp.w = r[2]; _icTmp.h = r[3]; return _icTmp; }

/** Render target texture: uv origin is bottom-left like GL framebuffers. */
UI.prototype.image = function (tex, x, y, w, h, u0, v0, u1, v1, col, a) {
  this._setTex(tex);
  if (a === undefined) a = 1;
  if (col === undefined) col = 0xffffff;
  this._q(x, y, x + w, y, x + w, y + h, x, y + h, 0, 0, 1, 1, 0, 0, 2, 0, col, a, col, a, u0, v1, u1, v0);
};

/**
 * A painting that fills the rectangle without distortion.
 * o: { fx, fy: the point of the picture that should be in the middle, z: zoom >= 1, a, col, c2: tints, r, soft, flip }
 * Returns false (and draws nothing) while the file has not been loaded.
 */
UI.prototype.pic = function (path, x, y, w, h, o) {
  var tex = Loader.tex(path), sz = Loader.size(path);
  if (!tex || !sz || !sz[0]) return false;
  o = o || NONE;
  var ia = sz[0] / sz[1], ra = w / h, z = o.z || 1, uw = ra > ia ? 1 : ra / ia, vh = ra > ia ? ia / ra : 1;
  uw /= z; vh /= z;
  var u0 = M.clamp((o.fx === undefined ? 0.5 : o.fx) - uw / 2, 0, 1 - uw), v0 = M.clamp((o.fy === undefined ? 0.5 : o.fy) - vh / 2, 0, 1 - vh);
  var u1 = u0 + uw, a = o.a === undefined ? 1 : o.a, c = o.col === undefined ? 0xffffff : o.col, soft = o.soft || 0;
  if (o.flip) { var t = u0; u0 = u1; u1 = t; }
  this._setTex(tex);
  this._q(x, y, x + w, y, x + w, y + h, x, y + h, w / 2, h / 2, soft ? w / 2 - soft : w / 2 + 1, soft ? h / 2 - soft : h / 2 + 1, o.r || 0, 0, 4, soft, c, a, o.c2 === undefined ? c : o.c2, a, u0, v0, u1, v0 + vh);
  return true;
};

/* ----------------------------------------------------------------- input */

UI.prototype.inRect = function (px, py, x, y, w, h) { return px >= x && px <= x + w && py >= y && py <= y + h; };

UI.prototype._visible = function (px, py) {
  if (!this.clips.length) return true;
  var c = this.clips[this.clips.length - 1];
  return px >= c[0] && px <= c[0] + c[2] && py >= c[1] && py <= c[1] + c[3];
};

/** true while the pointer is held on this rect (press started inside). The first area that asks feels the finger, as it will get the tap. */
UI.prototype.held = function (x, y, w, h) {
  var p = this.ptr;
  if (p.felt || !this.inputOn || !p.down || p.moved >= 14 || !this.inRect(p.sx, p.sy, x, y, w, h) || !this.inRect(p.x, p.y, x, y, w, h) || !this._visible(p.x, p.y)) return false;
  return (p.felt = true);
};

/**
 * true once when the rect is tapped; consumes the tap. Call it after the entry has been drawn: the area takes a shade while the
 * finger rests on it, unless the caller has shown that in its own way (see held). bare: no shade, for taps on the whole screen.
 */
UI.prototype.tapped = function (x, y, w, h, bare) {
  var p = this.ptr;
  if (!bare && this.held(x, y, w, h)) this.rect(x, y, w, h, 0x8a6a45, FELT);
  if (!this.inputOn || !p.tap) return false;
  if (this.inRect(p.sx, p.sy, x, y, w, h) && this.inRect(p.x, p.y, x, y, w, h) && this._visible(p.x, p.y)) { p.tap = false; return true; }
  return false;
};
var FELT = { a: 0.3, r: 2 };

/** Small widgets get a touch area of at least 44 units unless tight is set: what a side of length l lacks at either end. */
function lacks(l, tight) { return tight ? 0 : Math.max(0, (44 - l) / 2); }

/** held() for the touch area of a widget. */
UI.prototype._down = function (x, y, w, h, tight) {
  var ex = lacks(w, tight), ey = lacks(h, tight);
  return this.held(x - ex, y - ey, w + ex * 2, h + ey * 2);
};

/** Tap test for the touch area of a widget. */
UI.prototype._press = function (x, y, w, h, tight, snd) {
  var ex = lacks(w, tight), ey = lacks(h, tight);
  if (!this.tapped(x - ex, y - ey, w + ex * 2, h + ey * 2)) return false;
  if (this.onClick) this.onClick(snd || 'tap');
  return true;
};

/* --------------------------------------------------------------- widgets */

var COL = {
  // on paper
  paper: 0xf0dfc2, paper2: 0xe2cba6, ink: 0x241a13, soft: 0x5d4836, faint: 0x8d745a, line: 0x8a6a45,
  red: 0xa92b1d, redHi: 0xc64330, redLo: 0x7d1d14, gold: 0xa87b2e, green: 0x4a6b4c, blue: 0x35507c,
  // on dark ground
  night: 0x15172a, dusk: 0x262238, text: 0xf8eedb, dim: 0xcdbd9f, mute: 0x9b8b72, leaf: 0xe3bf72, leaf2: 0xb98a3a, jade: 0x9fcfb4, rose: 0xf08a72,
  // sides: celadon with you, vermilion against you
  ally: 0x9ad8c6, enemy: 0xff7a5c
};
UI.COL = COL;
var SHADOW = { r: 5, a: 0.34, soft: 7 };

/** A sheet of paper. o: { a, col, c2, frame: false for none, gold: frame colour, corner, shadow: false, deckle } */
UI.prototype.sheet = function (x, y, w, h, o) {
  o = o || NONE;
  if (o.shadow !== false) this.rect(x - 2, y + 3, w + 4, h + 3, 0x0b0705, SHADOW);
  this.fibre(x, y, w, h, o.col === undefined ? COL.paper : o.col, { a: o.a, c2: o.c2 === undefined ? COL.paper2 : o.c2, deckle: o.deckle === undefined ? 2.4 : o.deckle, r: 1.5 });
  if (o.frame !== false) this.frame(x, y, w, h, o.gold === undefined ? COL.leaf2 : o.gold, 0.8, 5, o.corner);
};

/** A small slip of paper for list rows and cards. o: { sel, dim, a, col, held: a finger rests on it } */
UI.prototype.slip = function (x, y, w, h, o) {
  o = o || NONE;
  var sel = !!o.sel;
  this.rect(x + 0.5, y + 1.6, w, h, 0x1a0f08, { r: 2, a: o.dim ? 0.12 : 0.26, soft: 2.2 });
  this.fibre(x, y, w, h, o.col !== undefined ? o.col : (sel ? 0xfbefd8 : (o.dim ? 0xd6c19c : 0xf0dfc1)), { a: o.a === undefined ? (o.dim ? 0.72 : 1) : o.a, c2: o.c2, deckle: 1.1, r: 1.5 });
  if (o.held) this.rect(x, y, w, h, 0x8a6a45, FELT);
  if (sel) this.rect(x + 1, y + 1, w - 2, h - 2, COL.red, { stroke: 1.3, a: 0.95, r: 1.5 });
};

/** Dark translucent wash for text over the 3D view. */
UI.prototype.ink = function (x, y, w, h, a, o) {
  this.fibre(x, y, w, h, o && o.col !== undefined ? o.col : 0x17110e, { a: a === undefined ? 0.5 : a, soft: o && o.soft !== undefined ? o.soft : 3, deckle: 4, r: o && o.r !== undefined ? o.r : 4 });
};

/** General panel: dark lacquer with a gold hairline. */
UI.prototype.panel = function (x, y, w, h, o) {
  o = o || NONE;
  if (o.shadow !== false) this.rect(x - 2, y + 2, w + 4, h + 3, 0x050305, SHADOW);
  this.fibre(x, y, w, h, o.col === undefined ? 0x2a2027 : o.col, { a: o.a === undefined ? 0.9 : o.a, c2: o.c2 === undefined ? 0x1b151c : o.c2, deckle: 0.8, r: o.r === undefined ? 3 : o.r });
  this.rect(x + 3, y + 3, w - 6, h - 6, o.line === undefined ? COL.leaf2 : o.line, { stroke: 0.7, a: o.la === undefined ? 0.55 : o.la, r: 2 });
};

/** In English the stamps that say something carry a picture: received, new, a fold, mine. */
var STAMP = { '\u6536': 'check', '\u65b0': 'crane', '\u6298': 'crane', '\u6211': 'check' };

/** Cinnabar stamp with one, two or four characters (read from the right, top to bottom). o: { col, tcol, frame: outline only, round, a, st } */
UI.prototype.seal = function (cx, cy, size, str, o) {
  o = o || NONE;
  var a = o.a === undefined ? 1 : o.a, col = o.col === undefined ? COL.red : o.col, h = size / 2, n = str.length, i;
  var tc = o.tcol !== undefined ? o.tcol : (o.frame ? col : 0xf9ead0), t = { al: 'c', st: o.st === undefined ? 2 : o.st, a: a };
  if (!this.mark(o.frame ? 'sealf' : (o.round ? 'sealr' : 'seal'), cx - h, cy - h, size, size, col, a)) {
    this.rect(cx - h * 0.9, cy - h * 0.9, size * 0.9, size * 0.9, col, { r: o.round ? h : size * 0.1, a: a, stroke: o.frame ? size * 0.05 : 0 });
  }
  if (STAMP[str] && T.lang !== 'zh') this.icon(STAMP[str], cx, cy, size * 0.6, tc, a);
  else if (n === 1) this.text(str, cx, cy, size * 0.58, tc, t);
  else if (n === 2) { this.text(str.charAt(0), cx, cy - size * 0.195, size * 0.37, tc, t); this.text(str.charAt(1), cx, cy + size * 0.195, size * 0.37, tc, t); }
  else for (i = 0; i < Math.min(4, n); i++) this.text(str.charAt(i), cx + (i < 2 ? 1 : -1) * size * 0.195, cy + (i % 2 ? 1 : -1) * size * 0.195, size * 0.36, tc, t);
};

/** Label with an optional icon in front, centred on cx and never wider than maxW. */
UI.prototype.label = function (str, icon, cx, cy, size, col, st, maxW, a, icol, ls) {
  if (!icon) return this.text(str, cx, cy, size, col, { al: 'c', st: st, maxW: maxW, a: a, ls: ls });
  var tw = this.measure(str, size, st) + (ls || 0) * Math.max(0, str.length - 1), isz = size * 1.3, gap = size * 0.42, tot = isz + gap + tw;
  if (tot > maxW) { var f = maxW / tot; size *= f; isz *= f; gap *= f; tw *= f; tot = maxW; ls = (ls || 0) * f; }
  this.icon(icon, cx - tot / 2 + isz / 2, cy, isz, icol === undefined ? col : icol, a);
  this.text(str, cx - tot / 2 + isz + gap, cy, size, col, { st: st, a: a, ls: ls, maxW: tw + 1 });
  return tot;
};

/**
 * Main button: a block of lacquer brushed onto the ground.
 * o: { label, icon, sub: small second line, kind: 'red' (default) | 'ink' | 'gold', size, st, dis: disabled, badge, snd, tight, a }
 * Returns true when tapped.
 */
UI.prototype.button = function (x, y, w, h, o) {
  o = o || NONE;
  var dis = !!o.dis, held = !dis && this._down(x, y, w, h, o.tight), kind = o.kind || 'red';
  var col = kind === 'gold' ? 0xd2a24a : (kind === 'ink' ? 0x3a2c25 : COL.red), c2 = kind === 'gold' ? 0xb07f30 : (kind === 'ink' ? 0x241a16 : 0x8d2217);
  var tcol = kind === 'gold' ? 0x2a1a0c : 0xfcefd9;
  if (o.col !== undefined) { col = o.col; c2 = this._shade(col, 0.78); }
  if (o.tcol !== undefined) tcol = o.tcol;
  if (dis) { col = 0x9c8b74; c2 = 0x8b7a64; tcol = 0xe9dcc4; }
  if (held) { col = this._shade(col, 0.82); c2 = this._shade(c2, 0.82); }
  var a = o.a === undefined ? 1 : o.a, d = held ? 1 : 0, ox = Math.min(7, h * 0.13), oy = h * 0.13;
  var cx = x + w / 2, cy = y + h / 2 + d;
  // the stroke overshoots the touch area a little, as a real one would
  if (!dis) this.brush(w > h * 5 ? 'plate' : 'block', x - ox + 1, y - oy + 2.2 + d, w + ox * 2, h + oy * 2, 0x1c0b06, 0.30 * a);
  this.brush(w > h * 5 ? 'plate' : 'block', x - ox, y - oy + d, w + ox * 2, h + oy * 2, col, (dis ? 0.75 : 1) * a, c2);
  var size = o.size || Math.min(19, h * 0.42), st = o.st === undefined ? 2 : o.st;
  if (o.label) this.label(o.label, o.icon, cx, cy - (o.sub ? size * 0.42 : 0), size, tcol, st, w - 18, a, undefined, o.ls);
  else if (o.icon) this.icon(o.icon, cx, cy, o.isz || Math.min(w, h) * 0.5, tcol, a);
  if (o.sub) this.text(o.sub, cx, cy + size * 0.68, Math.max(9, size * 0.54), tcol, { al: 'c', st: 1, a: 0.86 * a, maxW: w - 18 });
  if (o.badge) this.badge(x + w - 3, y + 3, o.badge);
  return !dis && this._press(x, y, w, h, o.tight, o.snd);
};

/**
 * Secondary button: a hairline frame. o: { label, icon, sel, dk: on dark ground, size, st, tcol, icol, dis, badge, snd, tight, isz, a }
 */
UI.prototype.ghost = function (x, y, w, h, o) {
  o = o || NONE;
  var held = !o.dis && this._down(x, y, w, h, o.tight), dk = !!o.dk, sel = !!o.sel, a = (o.a === undefined ? 1 : o.a) * (o.dis ? 0.45 : 1);
  var tcol = o.tcol !== undefined ? o.tcol : (sel ? 0xfcefd9 : (dk ? COL.text : COL.ink)), size = o.size || Math.min(14, h * 0.38), st = o.st === undefined ? 1 : o.st;
  if (sel) this.brush(w > h * 5 ? 'plate' : 'block', x - 3, y - h * 0.09, w + 6, h * 1.18, dk ? (held ? COL.redLo : COL.red) : (held ? 0x5a4434 : 0x3a2a20), 0.96 * a);
  else {
    if (dk) this.fibre(x, y, w, h, held ? 0x4a3a3a : 0x1d161b, { a: 0.62 * a, deckle: 0.8, r: 2 });
    else if (held) this.fibre(x, y, w, h, 0xcfb58b, { a: 0.8 * a, deckle: 0.8, r: 2 });
    this.rect(x + 0.5, y + 0.5, w - 1, h - 1, dk ? COL.leaf2 : COL.line, { stroke: 0.9, a: (dk ? 0.75 : 0.8) * a, r: 2 });
  }
  var cx = x + w / 2, cy = y + h / 2 + (held ? 0.7 : 0);
  if (o.label) this.label(o.label, o.icon, cx, cy, size, tcol, st, w - 12, a, o.icol, o.ls);
  else if (o.icon) this.icon(o.icon, cx, cy, o.isz || Math.min(w, h) * 0.5, o.icol === undefined ? tcol : o.icol, a);
  if (o.badge) this.badge(x + w - 2, y + 2, o.badge);
  return !o.dis && this._press(x, y, w, h, o.tight, o.snd);
};

/** Bare icon with a touch area. o: { dk, snd, a, sel } */
UI.prototype.iconBtn = function (name, cx, cy, size, col, o) {
  o = o || NONE;
  var t = Math.max(44, size + 12), held = this.held(cx - t / 2, cy - t / 2, t, t);
  this.icon(name, cx, cy + (held ? 0.7 : 0), size * (held ? 0.92 : 1), col, o.a, 0, o);
  if (!this.tapped(cx - t / 2, cy - t / 2, t, t)) return false;
  if (this.onClick) this.onClick(o.snd || 'tap');
  return true;
};

/** Text tab; the chosen one is underlined with a stroke of cinnabar. o: { dk, size, badge, icon, st } */
UI.prototype.tab = function (x, y, w, h, label, sel, o) {
  o = o || NONE;
  var held = this.held(x, y, w, h), size = o.size || 14, dk = !!o.dk, cx = x + w / 2, cy = y + h / 2 - 1;
  var col = sel ? (dk ? COL.text : COL.ink) : (dk ? COL.dim : COL.soft);
  var tw = Math.min(w - 8, this.measure(label, size, o.st === undefined ? 2 : o.st) + (o.icon ? size * 1.72 : 0));
  if (sel) this.brush('line', cx - tw / 2 - 5, cy + size * 0.62, tw + 14, 6.5, dk ? COL.redHi : COL.red, 0.95);
  this.label(label, o.icon, cx, cy, size, held ? COL.redHi : col, o.st === undefined ? 2 : o.st, w - 8, sel ? 1 : 0.92);
  if (o.badge) this.badge(cx + tw / 2 + 7, cy - size * 0.55, o.badge);
  return this._press(x, y, w, h, true, o.snd);
};

/** The age-rating mark (适龄提示) with its top-left corner at x,y. Its look follows the published template, not our style. */
UI.prototype.ageBadge = function (x, y, label, a) {
  a = a === undefined ? 1 : a;
  this.rect(x, y, 41, 42, 0x2f7de1, { r: 5, a: a, c2: 0x1f5fc0 });
  this.rect(x, y, 41, 42, 0xffffff, { r: 5, a: 0.9 * a, stroke: 1.2 });
  this.text(label, x + 20.5, y + 15.5, 16, 0xffffff, { al: 'c', st: 1, a: a });
  this.text('适龄提示', x + 20.5, y + 32.5, 9, 0xffffff, { al: 'c', st: 1, a: a });
};

/** Wax drop with a count (or true for a plain dot). */
UI.prototype.badge = function (x, y, n) {
  this.circle(x, y + 0.7, 7.6, 0x1c0b06, 0.4, 0, 1.4);
  this.circle(x, y, 7.4, COL.redHi, 1);
  this.circle(x, y, 7.4, 0xf9e3bb, 0.85, 0.9);
  if (n !== true) this.text(n > 9 ? '9+' : String(n), x, y, 9.5, 0xfff4e0, { al: 'c' });
};

/** Progress: a hairline track that is gone over with the brush. o: { dk, bga, lag: second value drawn paler behind } */
UI.prototype.bar = function (x, y, w, h, t, col, o) {
  o = o || NONE;
  t = M.clamp01(t);
  var dk = !!o.dk, over = h * 0.42;
  this.rect(x, y, w, h, dk ? 0xe6d3b0 : 0x9c7d57, { r: h * 0.3, a: o.bga === undefined ? (dk ? 0.24 : 0.32) : o.bga });
  if (o.lag > t) this.brush('plate', x - over, y - over, w * M.clamp01(o.lag) + over * 2, h + over * 2, o.lagc === undefined ? col : o.lagc, 0.4);
  if (t > 0.004) this.brush(w * t > h * 7 ? 'stroke' : 'plate', x - over, y - over, Math.max(h * 0.9, w * t) + over * 2, h + over * 2, col, o.a === undefined ? 1 : o.a, o.c2);
};

/** On/off slot, 44 x 22. Returns the new value. Under the finger the knob gives way a little. */
UI.prototype.toggle = function (x, y, on, dk) {
  var w = 44, h = 22, held = this.held(x - 10, y - 11, w + 20, h + 22), kx = on ? x + w - (held ? 15 : 11) : x + (held ? 15 : 11);
  this.rect(x, y, w, h, on ? 0x7a2a1c : (dk ? 0x0f0b0d : 0xb79b74), { r: 11, a: on ? 0.95 : 0.6 });
  this.rect(x, y, w, h, dk ? COL.leaf2 : COL.line, { r: 11, a: 0.85, stroke: 0.9 });
  this.circle(kx, y + 11.8, 8.4, 0x1c0b06, 0.35, 0, 1.4);
  this.circle(kx, y + 11, 8.2, on ? 0xf6e2bc : 0xf2e3c8, 1);
  if (on) this.icon('check', kx, y + 11, 9, COL.red);
  if (this.tapped(x - 10, y - 11, w + 20, h + 22)) { if (this.onClick) this.onClick('tap'); return !on; }
  return on;
};

/** Horizontal slider (22 high); returns the new value in 0..1 */
UI.prototype.slider = function (id, x, y, w, v, dk) {
  var p = this.ptr, h = 22, r = 8.6;
  if (this.inputOn && p.down && this.inRect(p.sx, p.sy, x - 14, y - 11, w + 28, h + 22)) {
    v = M.clamp01((p.x - x) / w); r = 10;
    p.moved = 99; // not a tap
  }
  this.rect(x, y + 10, w, 2, dk ? COL.leaf2 : COL.line, { r: 1, a: 0.75 });
  this.brush('plate', x - 3, y + 6.5, Math.max(8, w * v) + 6, 9, COL.red, 1);
  this.circle(x + w * v, y + 12, r + 0.6, 0x1c0b06, 0.4, 0, 2);
  this.circle(x + w * v, y + 11, r, COL.red, 1);
  this.circle(x + w * v, y + 11, r, 0xf2d08a, 0.9, 1);
  this.circle(x + w * v - 2, y + 9, 2.4, 0xffd9c2, 0.5);
  return v;
};

UI.prototype._shade = function (c, k) {
  var r = Math.min(255, Math.round(((c >> 16) & 255) * k)), g = Math.min(255, Math.round(((c >> 8) & 255) * k)), b = Math.min(255, Math.round((c & 255) * k));
  return (r << 16) | (g << 8) | b;
};

UI.prototype.mix = function (c1, c2, t) {
  var r = Math.round(((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t), g = Math.round(((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t), b = Math.round((c1 & 255) * (1 - t) + (c2 & 255) * t);
  return (r << 16) | (g << 8) | b;
};

UI.fmt = function (n) {
  n = Math.round(n);
  var s = String(Math.abs(n)), out = '';
  for (var i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) out += ','; out += s.charAt(i); }
  return (n < 0 ? '-' : '') + out;
};

module.exports = UI;
