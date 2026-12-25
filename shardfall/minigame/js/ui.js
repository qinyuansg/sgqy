'use strict';
/**
 * Immediate-mode UI drawn entirely with WebGL (mini games have no DOM).
 *  - shapes are signed-distance rounded rectangles (crisp at any resolution)
 *  - text uses a glyph atlas rasterised on demand with an offscreen 2D canvas
 *  - icons are small vector drawings rasterised into the same atlas
 * All coordinates are "design units": the screen is at least 667 x 375 units.
 */
var M = require('./math');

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

var FS = [
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform sampler2D uTex;',
  'uniform float uAA;',
  'varying vec2 vUV;',
  'varying vec4 vColor;',
  'varying vec4 vShape;',
  'varying vec4 vParams;',
  'void main() {',
  '  float mode = vParams.z;',
  '  vec4 col = vColor;',
  '  if (mode < 0.5) {',
  '    vec2 q = abs(vShape.xy) - vShape.zw + vParams.x;',
  '    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vParams.x;',
  '    float aa = uAA + vParams.w;',
  '    float a = 1.0 - smoothstep(-aa, aa, d);',
  '    if (vParams.y > 0.0) a *= smoothstep(-uAA, uAA, d + vParams.y);',
  '    col.a *= a;',
  '  } else if (mode < 1.5) {',
  '    col.a *= texture2D(uTex, vUV).a;',
  '  } else if (mode < 2.5) {',
  '    vec4 t = texture2D(uTex, vUV);',
  '    col *= vec4(t.rgb / max(t.a, 0.004), t.a);',
  '  } else {',
  '    float r = length(vShape.xy);',
  '    col.a *= smoothstep(vParams.x, vParams.y, r);',
  '  }',
  '  gl_FragColor = col;',
  '}'
].join('\n');

var ATLAS_W = 2048, ATLAS_H = 1024;
var FONT_FAMILY = '"PingFang SC", "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif';
var MAX_BATCH = 2048;

function UI(gl, P, renderer) {
  this.gl = gl;
  this.P = P;
  this.r = renderer;
  this.prog = renderer.program(VS, FS, ['aPos', 'aUV', 'aColor', 'aShape', 'aParams']);
  this.buf = gl.createBuffer();
  this.data = new Float32Array(MAX_BATCH * 4 * 16);
  this.n = 0;                 // quads in the current batch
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

  this.ptr = { id: -1, x: -1, y: -1, sx: 0, sy: 0, down: false, pressed: false, released: false, tap: false, moved: 0, dx: 0, dy: 0 };

  // atlas
  this.atlasTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATLAS_W, ATLAS_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  this.scratch = P.createOffscreenCanvas(256, 256);
  this.ctx = this.scratch.getContext('2d');
  this.glyphs = {};
  this.icons = {};
  this.shelfX = 1; this.shelfY = 1; this.shelfH = 0;
  this.iconEnd = null;
  this.atlasFull = false;
  this._buildIcons();
  this.iconEnd = { x: this.shelfX, y: this.shelfY, h: this.shelfH };
  this.resize();
}

UI.prototype.resize = function () {
  var P = this.P;
  var s = Math.min(P.H / 375, P.W / 667);
  if (!(s > 0)) s = 1;
  var newPpu = s * P.scale;
  if (Math.abs(newPpu - this.ppu) > 0.01 && this.iconEnd) this._resetGlyphs();
  this.s = s;
  this.W = P.W / s;
  this.H = P.H / s;
  this.ppu = newPpu;
  // safe insets in design units
  this.safeL = P.safe.l / s; this.safeR = P.safe.r / s; this.safeT = P.safe.t / s; this.safeB = P.safe.b / s;
  this.capsule = P.capsule ? { l: P.capsule.left / s, t: P.capsule.top / s, r: P.capsule.right / s, b: P.capsule.bottom / s } : null;
};

/* ------------------------------------------------------------------ atlas */

UI.prototype._alloc = function (w, h) {
  if (this.shelfX + w + 1 > ATLAS_W) { this.shelfX = 1; this.shelfY += this.shelfH + 1; this.shelfH = 0; }
  if (this.shelfY + h + 1 > ATLAS_H) return null;
  var r = { x: this.shelfX, y: this.shelfY };
  this.shelfX += w + 1;
  if (h > this.shelfH) this.shelfH = h;
  return r;
};

UI.prototype._resetGlyphs = function () {
  this.glyphs = {};
  var ie = this.iconEnd, gl = this.gl;
  this.shelfX = ie.x; this.shelfY = ie.y; this.shelfH = ie.h;
  // wipe everything after the icons, otherwise old glyph pixels bleed into the new ones
  var rows = 64, zero = this._zero || (this._zero = new Uint8Array(ATLAS_W * rows * 4));
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  var y0 = ie.y, y1 = Math.min(ATLAS_H, ie.y + ie.h + 1);
  if (ie.x < ATLAS_W && y1 > y0) gl.texSubImage2D(gl.TEXTURE_2D, 0, ie.x, y0, ATLAS_W - ie.x, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, zero.subarray(0, (ATLAS_W - ie.x) * (y1 - y0) * 4));
  for (var y = y1; y < ATLAS_H; y += rows) {
    var h = Math.min(rows, ATLAS_H - y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, ATLAS_W, h, gl.RGBA, gl.UNSIGNED_BYTE, zero.subarray(0, ATLAS_W * h * 4));
  }
  if (this.tex && this.tex !== this.atlasTex) gl.bindTexture(gl.TEXTURE_2D, this.tex);
};

UI.prototype._upload = function (x, y, w, h) {
  var gl = this.gl;
  var img = this.ctx.getImageData(0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(img.data.buffer, img.data.byteOffset, w * h * 4));
  if (this.tex && this.tex !== this.atlasTex) gl.bindTexture(gl.TEXTURE_2D, this.tex);
};

UI.prototype._ensureScratch = function (w, h) {
  var c = this.scratch;
  if (c.width < w || c.height < h) {
    c.width = Math.max(c.width, w);
    c.height = Math.max(c.height, h);
    this.ctx = c.getContext('2d');
  }
};

UI.prototype._glyph = function (ch, px, style) {
  var key = style + px + ch;
  var g = this.glyphs[key];
  if (g) return g;
  var ctx = this.ctx;
  var font = (style === 2 ? 'italic bold ' : (style === 1 ? 'bold ' : '')) + px + 'px ' + FONT_FAMILY;
  ctx.font = font;
  var adv = ctx.measureText(ch).width;
  var pad = 2 + (style === 2 ? Math.ceil(px * 0.16) : 0);
  var cw = Math.ceil(adv) + pad * 2 + 2;
  var chh = Math.ceil(px * 1.46) + 4;
  if (ch === ' ') { g = { adv: adv, w: 0, h: 0, x: 0, y: 0, pad: pad }; this.glyphs[key] = g; return g; }
  if (cw > this.scratch.width || chh > this.scratch.height) { this._ensureScratch(cw, chh); ctx = this.ctx; }
  ctx.clearRect(0, 0, cw, chh);
  ctx.font = font;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(ch, pad, 2 + Math.round(px * 1.08));
  var r = this._alloc(cw, chh);
  if (!r) {
    // atlas is full: start over (rare; only after lots of unique glyph/size combos)
    this.flush();
    this._resetGlyphs();
    r = this._alloc(cw, chh);
    if (!r) return { adv: adv, w: 0, h: 0, x: 0, y: 0, pad: pad };
  }
  this._upload(r.x, r.y, cw, chh);
  g = { adv: adv, w: cw, h: chh, x: r.x, y: r.y, pad: pad };
  this.glyphs[key] = g;
  return g;
};

UI.prototype._px = function (size) {
  var px = Math.round(size * this.ppu / 2) * 2;
  if (px < 10) px = 10;
  if (px > 120) px = 120;
  return px;
};

/** style: 0 regular, 1 bold, 2 bold italic */
UI.prototype.measure = function (str, size, style) {
  str = String(str);
  var px = this._px(size), k = size / px, w = 0;
  if (style === undefined) style = 1;
  for (var i = 0; i < str.length; i++) w += this._glyph(str.charAt(i), px, style).adv;
  return w * k;
};

/* ------------------------------------------------------------------ icons */

UI.prototype._icon = function (name, draw) {
  var S = 64, ctx = this.ctx;
  this._ensureScratch(S, S);
  ctx = this.ctx;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  draw(ctx, S);
  ctx.restore();
  var r = this._alloc(S, S);
  if (!r) return;
  this._upload(r.x, r.y, S, S);
  this.icons[name] = { x: r.x, y: r.y, w: S, h: S };
};

function poly(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (close !== false) ctx.closePath();
}

UI.prototype._buildIcons = function () {
  var self = this, PI = Math.PI;
  function I(n, f) { self._icon(n, f); }
  // currency: shard (cut gem)
  I('shard', function (c) { poly(c, [32, 4, 54, 24, 32, 60, 10, 24]); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3; poly(c, [10, 24, 54, 24], false); c.stroke(); poly(c, [32, 4, 24, 24, 32, 60, 40, 24], true); c.stroke(); });
  // core: hexagon with inner dot
  I('core', function (c) { c.beginPath(); for (var i = 0; i < 6; i++) { var a = PI / 6 + i * PI / 3; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * 27, 32 + Math.sin(a) * 27); } c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 32, 14, 0, PI * 2); c.fill(); c.globalCompositeOperation = 'source-over'; c.beginPath(); c.arc(32, 32, 7, 0, PI * 2); c.fill(); });
  I('lock', function (c) { c.lineWidth = 7; c.beginPath(); c.arc(32, 24, 12, PI, 0); c.lineTo(44, 30); c.moveTo(20, 24); c.lineTo(20, 30); c.stroke(); c.beginPath(); c.rect(12, 28, 40, 30); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 41, 5, 0, PI * 2); c.fill(); c.fillRect(30, 42, 4, 9); });
  I('check', function (c) { c.lineWidth = 10; poly(c, [10, 34, 25, 49, 54, 16], false); c.stroke(); });
  I('close', function (c) { c.lineWidth = 9; poly(c, [14, 14, 50, 50], false); c.stroke(); poly(c, [50, 14, 14, 50], false); c.stroke(); });
  I('star', function (c) { c.beginPath(); for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, r = i % 2 ? 12 : 28; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 33 + Math.sin(a) * r); } c.closePath(); c.fill(); });
  I('crown', function (c) { poly(c, [8, 48, 6, 18, 21, 32, 32, 10, 43, 32, 58, 18, 56, 48]); c.fill(); c.fillRect(8, 51, 48, 6); });
  // knocked out: a Striker's head with crossed-out eyes (deliberately not a skull)
  I('skull', function (c) {
    c.fillRect(29, 3, 6, 11);
    c.beginPath(); c.moveTo(19, 12); c.lineTo(45, 12); c.quadraticCurveTo(54, 12, 54, 21); c.lineTo(54, 45); c.quadraticCurveTo(54, 54, 45, 54);
    c.lineTo(19, 54); c.quadraticCurveTo(10, 54, 10, 45); c.lineTo(10, 21); c.quadraticCurveTo(10, 12, 19, 12); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.lineWidth = 4.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(18, 23); c.lineTo(28, 33); c.moveTo(28, 23); c.lineTo(18, 33); c.moveTo(36, 23); c.lineTo(46, 33); c.moveTo(46, 23); c.lineTo(36, 33); c.stroke();
    c.fillRect(22, 42, 20, 4);
  });
  I('head', function (c) { c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 22, 0, PI * 2); c.stroke(); c.beginPath(); c.arc(32, 32, 7, 0, PI * 2); c.fill(); poly(c, [32, 2, 32, 14], false); c.stroke(); poly(c, [32, 50, 32, 62], false); c.stroke(); poly(c, [2, 32, 14, 32], false); c.stroke(); poly(c, [50, 32, 62, 32], false); c.stroke(); });
  I('gear', function (c) { c.beginPath(); for (var i = 0; i < 16; i++) { var a = i * PI / 8 + PI / 16, r = (i % 2) ? 27 : 20; var a2 = a + PI / 8; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); c.lineTo(32 + Math.cos(a2) * r, 32 + Math.sin(a2) * r); } c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 32, 9, 0, PI * 2); c.fill(); });
  I('pause', function (c) { c.fillRect(16, 12, 11, 40); c.fillRect(37, 12, 11, 40); });
  I('play', function (c) { poly(c, [18, 10, 54, 32, 18, 54]); c.fill(); });
  I('back', function (c) { c.lineWidth = 9; poly(c, [38, 12, 18, 32, 38, 52], false); c.stroke(); });
  I('next', function (c) { c.lineWidth = 9; poly(c, [26, 12, 46, 32, 26, 52], false); c.stroke(); });
  I('jump', function (c) { c.lineWidth = 8; poly(c, [12, 34, 32, 14, 52, 34], false); c.stroke(); poly(c, [12, 52, 32, 32, 52, 52], false); c.stroke(); });
  I('slide', function (c) { c.lineWidth = 8; poly(c, [12, 14, 32, 34, 52, 14], false); c.stroke(); c.fillRect(8, 46, 48, 8); });
  I('reload', function (c) { c.lineWidth = 7; c.beginPath(); c.arc(32, 32, 20, -PI * 0.35, PI * 1.25); c.stroke(); poly(c, [34, 2, 52, 14, 32, 24]); c.fill(); });
  I('aim', function (c) { c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 24, 0, PI * 2); c.stroke(); poly(c, [32, 8, 32, 24], false); c.stroke(); poly(c, [32, 40, 32, 56], false); c.stroke(); poly(c, [8, 32, 24, 32], false); c.stroke(); poly(c, [40, 32, 56, 32], false); c.stroke(); });
  I('fire', function (c) { // bullet
    c.beginPath(); c.moveTo(24, 58); c.lineTo(24, 26); c.quadraticCurveTo(24, 10, 32, 4); c.quadraticCurveTo(40, 10, 40, 26); c.lineTo(40, 58); c.closePath(); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.fillRect(22, 44, 20, 4);
  });
  I('swap', function (c) { c.lineWidth = 6; poly(c, [10, 22, 50, 22], false); c.stroke(); poly(c, [40, 10, 54, 22, 40, 34]); c.fill(); poly(c, [54, 42, 14, 42], false); c.stroke(); poly(c, [24, 30, 10, 42, 24, 54]); c.fill(); });
  I('plus', function (c) { c.fillRect(25, 8, 14, 48); c.fillRect(8, 25, 48, 14); });
  I('bolt', function (c) { poly(c, [38, 2, 12, 36, 28, 36, 22, 62, 52, 26, 35, 26]); c.fill(); });
  I('orb', function (c) { c.beginPath(); c.arc(32, 36, 22, 0, PI * 2); c.fill(); c.fillRect(27, 4, 10, 12); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(25, 29, 6, 0, PI * 2); c.fill(); });
  I('stun', function (c) { c.beginPath(); for (var i = 0; i < 16; i++) { var a = i * PI / 8, r = i % 2 ? 13 : 29; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.closePath(); c.fill(); });
  I('blade', function (c) { poly(c, [50, 4, 58, 12, 26, 46, 18, 38]); c.fill(); c.lineWidth = 6; poly(c, [12, 34, 30, 52], false); c.stroke(); poly(c, [16, 48, 6, 58], false); c.stroke(); });
  I('gift', function (c) { c.fillRect(8, 22, 48, 10); c.fillRect(12, 35, 40, 23); c.lineWidth = 5; c.beginPath(); c.arc(23, 14, 8, 0, PI * 2); c.stroke(); c.beginPath(); c.arc(41, 14, 8, 0, PI * 2); c.stroke(); c.globalCompositeOperation = 'destination-out'; c.fillRect(29, 22, 6, 36); });
  I('list', function (c) { for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(13, 16 + i * 16, 5, 0, PI * 2); c.fill(); c.fillRect(24, 12 + i * 16, 32, 8); } });
  I('capsule', function (c) { c.beginPath(); c.arc(32, 22, 18, PI, 0); c.lineTo(50, 28); c.lineTo(14, 28); c.closePath(); c.fill(); c.beginPath(); c.arc(32, 42, 18, 0, PI); c.lineTo(14, 34); c.lineTo(50, 34); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 31, 6, 0, PI * 2); c.fill(); });
  I('trophy', function (c) { c.beginPath(); c.moveTo(16, 8); c.lineTo(48, 8); c.lineTo(46, 26); c.quadraticCurveTo(44, 40, 32, 40); c.quadraticCurveTo(20, 40, 18, 26); c.closePath(); c.fill(); c.fillRect(28, 38, 8, 12); c.fillRect(18, 50, 28, 7); c.lineWidth = 5; c.beginPath(); c.arc(14, 18, 8, PI * 0.5, PI * 1.5); c.stroke(); c.beginPath(); c.arc(50, 18, 8, -PI * 0.5, PI * 0.5); c.stroke(); });
  I('sound', function (c) { poly(c, [8, 24, 20, 24, 34, 10, 34, 54, 20, 40, 8, 40]); c.fill(); c.lineWidth = 5; c.beginPath(); c.arc(34, 32, 12, -PI * 0.3, PI * 0.3); c.stroke(); c.beginPath(); c.arc(34, 32, 22, -PI * 0.3, PI * 0.3); c.stroke(); });
  I('music', function (c) { c.fillRect(24, 8, 6, 36); c.fillRect(24, 8, 26, 8); c.fillRect(44, 8, 6, 30); c.beginPath(); c.arc(19, 46, 10, 0, PI * 2); c.fill(); c.beginPath(); c.arc(39, 40, 10, 0, PI * 2); c.fill(); });
  I('flame', function (c) { c.beginPath(); c.moveTo(32, 2); c.quadraticCurveTo(58, 28, 50, 46); c.quadraticCurveTo(44, 62, 32, 62); c.quadraticCurveTo(20, 62, 14, 46); c.quadraticCurveTo(10, 32, 22, 22); c.quadraticCurveTo(24, 34, 30, 32); c.quadraticCurveTo(26, 16, 32, 2); c.fill(); });
  I('clock', function (c) { c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 24, 0, PI * 2); c.stroke(); poly(c, [32, 16, 32, 32, 44, 40], false); c.stroke(); });
  I('user', function (c) { c.beginPath(); c.arc(32, 20, 13, 0, PI * 2); c.fill(); c.beginPath(); c.arc(32, 62, 24, PI, 0); c.fill(); });
  I('info', function (c) { c.beginPath(); c.arc(32, 32, 27, 0, PI * 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillRect(28, 28, 8, 20); c.beginPath(); c.arc(32, 19, 5, 0, PI * 2); c.fill(); });
  I('up', function (c) { poly(c, [32, 8, 56, 40, 40, 40, 40, 58, 24, 58, 24, 40, 8, 40]); c.fill(); });
  I('down', function (c) { poly(c, [32, 56, 56, 24, 40, 24, 40, 6, 24, 6, 24, 24, 8, 24]); c.fill(); });
  I('tri', function (c) { poly(c, [32, 50, 12, 18, 52, 18]); c.fill(); });
  I('gun', function (c) { c.fillRect(6, 18, 50, 13); c.fillRect(48, 14, 8, 6); poly(c, [12, 31, 28, 31, 24, 54, 10, 54]); c.fill(); c.lineWidth = 4; c.beginPath(); c.arc(34, 33, 7, 0, PI); c.stroke(); });
  I('paint', function (c) { c.beginPath(); c.arc(32, 32, 26, 0, PI * 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(21, 24, 5, 0, PI * 2); c.arc(36, 17, 5, 0, PI * 2); c.arc(46, 30, 5, 0, PI * 2); c.fill(); c.beginPath(); c.arc(38, 46, 8, 0, PI * 2); c.fill(); });
  I('exit', function (c) { c.lineWidth = 7; poly(c, [36, 10, 12, 10, 12, 54, 36, 54], false); c.stroke(); poly(c, [28, 32, 56, 32], false); c.stroke(); poly(c, [44, 20, 56, 32, 44, 44], false); c.stroke(); });
  I('dot', function (c) { c.beginPath(); c.arc(32, 32, 30, 0, PI * 2); c.fill(); });
};

/* ------------------------------------------------------------------ frame */

UI.prototype.feed = function (events) {
  var p = this.ptr, s = this.s;
  p.pressed = false; p.released = false; p.tap = false; p.dx = 0; p.dy = 0;
  for (var i = 0; i < events.length; i++) {
    var e = events[i], x = e.x / s, y = e.y / s;
    if (e.t === 's') {
      if (p.id === -1) { p.id = e.id; p.x = p.sx = x; p.y = p.sy = y; p.down = true; p.pressed = true; p.moved = 0; }
    } else if (e.id === p.id) {
      p.dx += x - p.x; p.dy += y - p.y;
      p.x = x; p.y = y;
      var d = Math.abs(x - p.sx) + Math.abs(y - p.sy);
      if (d > p.moved) p.moved = d;
      if (e.t === 'e') { p.down = false; p.released = true; p.tap = p.moved < 14; p.id = -1; }
    }
  }
};

UI.prototype.begin = function (dt) {
  var gl = this.gl;
  this.dt = dt;
  this.time += dt;
  this.n = 0;
  this.tex = this.atlasTex;
  this.alpha = 1;
  this.inputOn = true;
  this.clips.length = 0;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, this.P.canvas.width, this.P.canvas.height);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.SCISSOR_TEST);
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(this.prog.p);
  this.r._attribs(5);
  gl.uniform2f(this.prog.u.uInv, 2 / this.W, 2 / this.H);
  gl.uniform1f(this.prog.u.uAA, 0.7 / this.ppu);
  gl.uniform1i(this.prog.u.uTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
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
  this.n = 0;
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

UI.prototype.pushClip = function (x, y, w, h) {
  this.flush();
  var gl = this.gl, k = this.ppu, ch = this.P.canvas.height;
  if (this.clips.length) {
    var c = this.clips[this.clips.length - 1];
    var x1 = Math.max(x, c[0]), y1 = Math.max(y, c[1]);
    var x2 = Math.min(x + w, c[0] + c[2]), y2 = Math.min(y + h, c[1] + c[3]);
    x = x1; y = y1; w = Math.max(0, x2 - x1); h = Math.max(0, y2 - y1);
  }
  this.clips.push([x, y, w, h]);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(Math.floor(x * k), Math.floor(ch - (y + h) * k), Math.max(0, Math.ceil(w * k)), Math.max(0, Math.ceil(h * k)));
};

UI.prototype.popClip = function () {
  this.flush();
  var gl = this.gl, k = this.ppu, ch = this.P.canvas.height;
  this.clips.pop();
  if (this.clips.length) {
    var c = this.clips[this.clips.length - 1];
    gl.scissor(Math.floor(c[0] * k), Math.floor(ch - (c[1] + c[3]) * k), Math.max(0, Math.ceil(c[2] * k)), Math.max(0, Math.ceil(c[3] * k)));
  } else gl.disable(gl.SCISSOR_TEST);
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

/**
 * Rounded rectangle. o: { r (radius), a (alpha), c2 (bottom colour), a2 (bottom alpha), stroke (px), skew, soft }
 */
UI.prototype.rect = function (x, y, w, h, col, o) {
  o = o || {};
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
  if (Math.abs(span) < 0.001) return;
  var n = Math.max(2, Math.ceil(Math.abs(span) / 0.2));
  var px = cx + Math.sin(a0) * r, py = cy - Math.cos(a0) * r;
  for (var i = 1; i <= n; i++) {
    var t = a0 + span * i / n;
    var x = cx + Math.sin(t) * r, y = cy - Math.cos(t) * r;
    this.line(px, py, x, y, w, col, a);
    px = x; py = y;
  }
};

/** Full-screen vignette: transparent at radius `inner`, full colour at `outer` (1 = screen edge centre). */
UI.prototype.vignette = function (col, a, inner, outer) {
  var W = this.W, H = this.H;
  this._q(0, 0, W, 0, W, H, 0, H, 1, 1, 1, 1, inner, outer, 3, 0, col, a, col, a, 0, 0, 0, 0);
};

/**
 * Text. y is the vertical centre of the capitals.
 * o: { al: 'l'|'c'|'r', st: 0|1|2 (regular / bold / bold italic), a, sh (shadow alpha), maxW, ls (letter spacing), sc (extra scale) }
 */
UI.prototype.text = function (str, x, y, size, col, o) {
  str = String(str);
  o = o || {};
  var st = o.st === undefined ? 1 : o.st;
  var a = o.a === undefined ? 1 : o.a;
  var ls = o.ls || 0;
  var px = this._px(size);
  var k = size / px;
  var i, g, w = 0, n = str.length;
  for (i = 0; i < n; i++) w += this._glyph(str.charAt(i), px, st).adv;
  w = w * k + ls * (n - 1);
  if (o.maxW && w > o.maxW) { var f = o.maxW / w; k *= f; ls *= f; w = o.maxW; size *= f; }
  if (o.sc) { k *= o.sc; ls *= o.sc; w *= o.sc; size *= o.sc; }
  var al = o.al || 'l';
  var penX = al === 'c' ? x - w / 2 : (al === 'r' ? x - w : x);
  var top = y + size * 0.36 - (2 + Math.round(px * 1.08)) * k;
  this._setTex(this.atlasTex);
  var sh = o.sh === undefined ? 0 : o.sh;
  var pass = sh > 0 ? 0 : 1;
  for (; pass < 2; pass++) {
    var pxn = penX, off = pass === 0 ? Math.max(0.6, size * 0.06) : 0;
    var c = pass === 0 ? 0x05070f : col, al2 = pass === 0 ? a * sh : a;
    for (i = 0; i < n; i++) {
      g = this._glyph(str.charAt(i), px, st);
      if (g.w) {
        var gx = pxn - g.pad * k + off, gy = top + off, gw = g.w * k, gh = g.h * k;
        this._q(gx, gy, gx + gw, gy, gx + gw, gy + gh, gx, gy + gh, 0, 0, 1, 1, 0, 0, 1, 0, c, al2, o.c2 === undefined || pass === 0 ? c : o.c2, al2,
          g.x / ATLAS_W, g.y / ATLAS_H, (g.x + g.w) / ATLAS_W, (g.y + g.h) / ATLAS_H);
      }
      pxn += g.adv * k + ls;
    }
  }
  return w;
};

/** Word-wrapped text; returns the number of lines drawn. y = centre of the first line. */
UI.prototype.textWrap = function (str, x, y, size, col, maxW, lineH, o) {
  str = String(str);
  var st = (o && o.st !== undefined) ? o.st : 0;
  var words = [], i, cur = '';
  // split on spaces; CJK characters wrap individually
  for (i = 0; i < str.length; i++) {
    var ch = str.charAt(i), code = str.charCodeAt(i);
    if (ch === ' ') { if (cur) words.push(cur); cur = ''; words.push(' '); }
    else if (code > 0x2E80) { if (cur) words.push(cur); cur = ''; words.push(ch); }
    else cur += ch;
  }
  if (cur) words.push(cur);
  var line = '', lines = [];
  for (i = 0; i < words.length; i++) {
    var test = line + words[i];
    if (line && this.measure(test, size, st) > maxW) { lines.push(line); line = words[i] === ' ' ? '' : words[i]; }
    else line = test;
  }
  if (line) lines.push(line);
  var oo = {}; if (o) for (var k in o) oo[k] = o[k];
  oo.st = st;
  for (i = 0; i < lines.length; i++) this.text(lines[i].replace(/^ +| +$/g, ''), x, y + i * lineH, size, col, oo);
  return lines.length;
};

UI.prototype.icon = function (name, cx, cy, size, col, a, rot) {
  var ic = this.icons[name];
  if (!ic) return;
  this._setTex(this.atlasTex);
  var h = size / 2;
  if (a === undefined) a = 1;
  var u0 = ic.x / ATLAS_W, v0 = ic.y / ATLAS_H, u1 = (ic.x + ic.w) / ATLAS_W, v1 = (ic.y + ic.h) / ATLAS_H;
  if (rot) {
    var c = Math.cos(rot) * h, s = Math.sin(rot) * h;
    this._q(cx - c + s, cy - s - c, cx + c + s, cy + s - c, cx + c - s, cy + s + c, cx - c - s, cy - s + c, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
  } else {
    this._q(cx - h, cy - h, cx + h, cy - h, cx + h, cy + h, cx - h, cy + h, 0, 0, 1, 1, 0, 0, 1, 0, col, a, col, a, u0, v0, u1, v1);
  }
};

/** Arbitrary RGBA texture (render targets): uv origin is bottom-left like GL framebuffers. */
UI.prototype.image = function (tex, x, y, w, h, u0, v0, u1, v1, col, a) {
  this._setTex(tex);
  if (a === undefined) a = 1;
  if (col === undefined) col = 0xffffff;
  this._q(x, y, x + w, y, x + w, y + h, x, y + h, 0, 0, 1, 1, 0, 0, 2, 0, col, a, col, a, u0, v1, u1, v0);
};

/* ---------------------------------------------------------------- input */

UI.prototype.inRect = function (px, py, x, y, w, h) { return px >= x && px <= x + w && py >= y && py <= y + h; };

UI.prototype._visible = function (px, py) {
  if (!this.clips.length) return true;
  var c = this.clips[this.clips.length - 1];
  return px >= c[0] && px <= c[0] + c[2] && py >= c[1] && py <= c[1] + c[3];
};

/** true while the pointer is held on this rect (press started inside) */
UI.prototype.held = function (x, y, w, h) {
  var p = this.ptr;
  return this.inputOn && p.down && this.inRect(p.sx, p.sy, x, y, w, h) && this.inRect(p.x, p.y, x, y, w, h) && this._visible(p.x, p.y) && p.moved < 14;
};

/** true once when the rect is tapped; consumes the tap */
UI.prototype.tapped = function (x, y, w, h) {
  var p = this.ptr;
  if (!this.inputOn || !p.tap) return false;
  if (this.inRect(p.sx, p.sy, x, y, w, h) && this.inRect(p.x, p.y, x, y, w, h) && this._visible(p.x, p.y)) { p.tap = false; return true; }
  return false;
};

/* -------------------------------------------------------------- widgets */

var COL = {
  bg: 0x0a0e1c, panel: 0x121830, panel2: 0x1a2242, line: 0x33407a, text: 0xffffff, dim: 0x9aa9d0, mute: 0x5d6a94,
  cyan: 0x3fe0ff, pink: 0xff4f93, gold: 0xffcb52, green: 0x51f5a1, red: 0xff5263, violet: 0x9b7bff, orange: 0xff9a3d,
  ally: 0x3fc8ff, enemy: 0xff5b4d
};
UI.COL = COL;

/** Glassy panel */
UI.prototype.panel = function (x, y, w, h, o) {
  o = o || {};
  var a = o.a === undefined ? 0.86 : o.a, r = o.r === undefined ? 10 : o.r;
  if (o.shadow !== false) this.rect(x - 4, y - 1, w + 8, h + 10, 0x000000, { r: r + 6, a: 0.28, soft: 6 });
  this.rect(x, y, w, h, o.col === undefined ? COL.panel2 : o.col, { r: r, a: a, c2: o.c2 === undefined ? COL.panel : o.c2, skew: o.skew });
  this.rect(x, y, w, h, o.line === undefined ? COL.line : o.line, { r: r, a: (o.la === undefined ? 0.9 : o.la), stroke: 1.2, skew: o.skew });
};

/**
 * Button. o: { label, icon, col, c2, size, st, skew, dis (disabled), sub (small label), tcol, badge, r, glow }
 * Returns true when tapped.
 */
UI.prototype.button = function (x, y, w, h, o) {
  o = o || {};
  var dis = !!o.dis;
  var held = !dis && this.held(x, y, w, h);
  var col = o.col === undefined ? COL.cyan : o.col;
  var c2 = o.c2 === undefined ? this._shade(col, 0.72) : o.c2;
  if (dis) { col = 0x3a4263; c2 = 0x2b3250; }
  var sk = o.skew === undefined ? 0 : o.skew;
  var r = o.r === undefined ? 8 : o.r;
  var k = held ? 0.96 : 1;
  var bx = x + w * (1 - k) / 2, by = y + h * (1 - k) / 2, bw = w * k, bh = h * k;
  if (o.glow && !dis) this.rect(bx - 3, by - 2, bw + 6, bh + 6, col, { r: r + 5, a: 0.22 + 0.1 * Math.sin(this.time * 4), soft: 7, skew: sk });
  this.rect(bx, by + 2.5, bw, bh, 0x000000, { r: r, a: 0.35, skew: sk });
  this.rect(bx, by, bw, bh, held ? this._shade(col, 1.15) : col, { r: r, c2: c2, skew: sk });
  this.rect(bx + 1, by + 1, bw - 2, bh * 0.45, 0xffffff, { r: r - 1, a: 0.16, a2: 0.02, skew: sk * 0.45 });
  var tcol = o.tcol === undefined ? (dis ? 0x8b93b3 : 0x06101f) : o.tcol;
  var size = o.size || Math.min(18, h * 0.42);
  var cx = bx + bw / 2 + sk / 2, cy = by + bh / 2;
  if (o.icon && o.label) {
    var tw = this.measure(o.label, size, o.st === undefined ? 2 : o.st);
    var isz = size * 1.15, tot = isz + 5 + tw;
    var maxT = bw - 14;
    if (tot > maxT) { var f = maxT / tot; size *= f; isz *= f; tw *= f; tot = maxT; }
    this.icon(o.icon, cx - tot / 2 + isz / 2, cy - (o.sub ? size * 0.3 : 0), isz, tcol);
    this.text(o.label, cx - tot / 2 + isz + 5, cy - (o.sub ? size * 0.3 : 0), size, tcol, { st: o.st === undefined ? 2 : o.st });
  } else if (o.icon) {
    this.icon(o.icon, cx, cy, o.isz || Math.min(bw, bh) * 0.55, tcol);
  } else if (o.label) {
    this.text(o.label, cx, cy - (o.sub ? size * 0.32 : 0), size, tcol, { al: 'c', st: o.st === undefined ? 2 : o.st, maxW: bw - 14 });
  }
  if (o.sub) this.text(o.sub, cx, cy + size * 0.62, size * 0.58, tcol, { al: 'c', st: 1, a: 0.8, maxW: bw - 12 });
  if (o.badge) this.badge(x + w - 4, y + 3, o.badge);
  if (dis) return false;
  if (this.tapped(x, y, w, h)) { if (this.onClick) this.onClick(o.snd || 'tap'); return true; }
  return false;
};

/** Ghost / secondary button drawn as a dark pill */
UI.prototype.ghost = function (x, y, w, h, o) {
  o = o || {};
  var held = this.held(x, y, w, h);
  var col = o.col === undefined ? COL.cyan : o.col;
  var r = o.r === undefined ? 8 : o.r;
  this.rect(x, y, w, h, held ? 0x2a3566 : (o.fill === undefined ? COL.panel2 : o.fill), { r: r, a: o.a === undefined ? 0.88 : o.a, c2: held ? 0x222b55 : (o.fill === undefined ? COL.panel : o.fill), skew: o.skew });
  this.rect(x, y, w, h, o.sel ? col : COL.line, { r: r, stroke: o.sel ? 1.8 : 1.2, a: o.sel ? 1 : 0.9, skew: o.skew });
  var size = o.size || Math.min(16, h * 0.4);
  var tcol = o.tcol === undefined ? (o.sel ? col : COL.text) : o.tcol;
  var cx = x + w / 2 + (o.skew || 0) / 2, cy = y + h / 2;
  if (o.icon && o.label) {
    var tw = this.measure(o.label, size, 1), isz = size * 1.2, tot = isz + 5 + tw, maxT = w - 12;
    if (tot > maxT) { var f = maxT / tot; size *= f; isz *= f; tot = maxT; }
    this.icon(o.icon, cx - tot / 2 + isz / 2, cy, isz, o.icol === undefined ? tcol : o.icol);
    this.text(o.label, cx - tot / 2 + isz + 5, cy, size, tcol, { st: 1 });
  } else if (o.icon) this.icon(o.icon, cx, cy, o.isz || Math.min(w, h) * 0.5, o.icol === undefined ? tcol : o.icol);
  else if (o.label) this.text(o.label, cx, cy, size, tcol, { al: 'c', st: 1, maxW: w - 10 });
  if (o.badge) this.badge(x + w - 3, y + 3, o.badge);
  if (this.tapped(x, y, w, h)) { if (this.onClick) this.onClick(o.snd || 'tap'); return true; }
  return false;
};

/** The age-rating mark (适龄提示) with its top-left corner at x,y. */
UI.prototype.ageBadge = function (x, y, label, a) {
  a = a === undefined ? 1 : a;
  this.rect(x, y, 30, 36, 0x2f7de1, { r: 5, a: a, c2: 0x1f5fc0 });
  this.rect(x, y, 30, 36, 0xffffff, { r: 5, a: 0.9 * a, stroke: 1.2 });
  this.text(label, x + 15, y + 13, 12.5, 0xffffff, { al: 'c', st: 2, a: a });
  this.text('适龄提示', x + 15, y + 28, 6, 0xffffff, { al: 'c', st: 1, a: a });
};

UI.prototype.badge = function (x, y, n) {
  var pulse = 1 + 0.12 * Math.sin(this.time * 6);
  this.circle(x, y, 8 * pulse, COL.red, 1);
  this.circle(x, y, 8 * pulse, 0xffffff, 0.9, 1.2);
  if (n !== true) this.text(n > 9 ? '9+' : String(n), x, y, 10, 0xffffff, { al: 'c' });
};

/** Progress bar */
UI.prototype.bar = function (x, y, w, h, t, col, o) {
  o = o || {};
  t = M.clamp01(t);
  var r = o.r === undefined ? h / 2 : o.r;
  this.rect(x, y, w, h, o.bg === undefined ? 0x060a16 : o.bg, { r: r, a: o.bga === undefined ? 0.75 : o.bga, skew: o.skew });
  if (t > 0.001) {
    var fw = Math.max(h, w * t);
    if (o.r === 0 || o.skew) fw = w * t;
    this.rect(x, y, fw, h, col, { r: r, c2: o.c2 === undefined ? this._shade(col, 0.7) : o.c2, skew: o.skew });
    this.rect(x + 1, y + 0.8, Math.max(0, fw - 2), h * 0.4, 0xffffff, { r: r, a: 0.25, a2: 0, skew: (o.skew || 0) * 0.4 });
  }
  if (o.line !== false) this.rect(x, y, w, h, o.lcol === undefined ? 0xffffff : o.lcol, { r: r, a: 0.18, stroke: 1, skew: o.skew });
};

UI.prototype.toggle = function (x, y, on) {
  var w = 44, h = 22;
  this.rect(x, y, w, h, on ? COL.cyan : 0x2a3358, { r: 11, c2: on ? 0x1b9fd6 : 0x222a4a });
  var kx = on ? x + w - 11 : x + 11;
  this.circle(kx, y + 11, 8.5, 0xffffff, 1);
  if (this.tapped(x - 8, y - 8, w + 16, h + 16)) { if (this.onClick) this.onClick('tap'); return !on; }
  return on;
};

/** Horizontal slider; returns the new value in 0..1 */
UI.prototype.slider = function (id, x, y, w, v) {
  var p = this.ptr, h = 22;
  if (this.inputOn && p.down && this.inRect(p.sx, p.sy, x - 12, y - 10, w + 24, h + 20)) {
    v = M.clamp01((p.x - x) / w);
    p.moved = 99; // not a tap
  }
  this.rect(x, y + 8, w, 6, 0x0a0f20, { r: 3, a: 0.9 });
  this.rect(x, y + 8, Math.max(6, w * v), 6, COL.cyan, { r: 3, c2: 0x1b9fd6 });
  this.circle(x + w * v, y + 11, 9, 0xffffff, 1);
  this.circle(x + w * v, y + 11, 4, COL.cyan, 1);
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
