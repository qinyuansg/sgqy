'use strict';
/**
 * Weather: snow, dust in the sun and drifting petals fill the air around the camera, and grains of sand run over the ground with
 * the wind. A buffer of random numbers is made once; the vertex shader moves the flakes inside a box that travels with the camera,
 * so they cost the game code nothing.
 *
 *   W = new Weather(sprites)
 *   W.share                      0..1, for players who want a calm picture
 *   W.set(scene, world)          choose what scene.emit asks for ({kind:'snow'|'dust'|'petals', rate}, no place) and forget the old roofs;
 *                                {kind:'sand', rate, y} comes on top of these: y = height of the ground it runs over
 *   W.update(dt, wx, wz)         wind in m/s; also looks at a few more places from above until it knows every roof
 *   W.draw(r)                    one draw call for each of the two, inside the particles callback after sprites.begin()
 *
 * Nothing falls under a roof: a small map of the court from above holds the height of the topmost surface. The solids of a court
 * have no roofs, but its baked light knows them: the sky is much darker there. Where the renderer has a shadow map of the court,
 * dust and flakes light up only where the sun really reaches them.
 */
var Sprites = require('./sprites');
var GL = Sprites.glsl;

/** n: how many on tiers 0..2; box in metres; size of half a flake; fall and sway in m/s and metres; wind = share of the wind; glint = how much brighter against the sun; low = stays near the ground, long = drawn out along the wind so many times. */
var KINDS = {
  snow:   { n: [120, 330, 540], box: [12, 7, 12], size: [0.007, 0.019], fall: 1.05, wind: 0.75, sway: 0.16, pic: ['flak0', 'dot', 'flak1', 'dot'], op: 0.9, dim: 1, glint: 1.4, tumble: 0, col: [0.92, 0.95, 1] },
  dust:   { n: [70, 280, 480], box: [8, 4.4, 8], size: [0.0025, 0.007], fall: 0.015, wind: 0.1, sway: 0.3, pic: ['dot', 'dot', 'flak0', 'dot'], op: 0.8, dim: 0.12, glint: 3.2, tumble: 0, col: [1, 0.86, 0.68] },
  petals: { n: [44, 130, 210], box: [12, 6, 12], size: [0.010, 0.018], fall: 0.7, wind: 0.5, sway: 0.42, pic: ['petal0', 'petal1', 'petal2', 'petal3'], op: 1, dim: 1, glint: 0.4, tumble: 1, col: [1, 0.82, 0.86] },
  // saltation: most grains hop within a hand's breadth of the ground and are streaks for the eye
  sand:   { n: [110, 300, 520], box: [13, 1.1, 13], size: [0.0022, 0.0050], fall: 0, wind: 1, sway: 0.05, pic: ['dot', 'dot', 'dot', 'dot'], op: 0.55, dim: 0.42, glint: 0.8, tumble: 0, low: 1, long: 20, col: [1, 0.76, 0.50] }
};
var N = 64, X0 = -16, Z0 = -18, W = 32, D = 36, LOW = -2, RANGE = 16;       // map of the roofs: metres covered, heights a byte can hold

var VS = [
  'attribute vec4 aS;', 'attribute vec4 aC;',                // random numbers; corner, picture
  GL.FRAME, GL.GRADE, GL.tone('EXPO'),
  'uniform vec4 uO[4];',                                     // how far each of four groups has drifted
  'uniform vec4 uW[4];',                                     // box, time; middle of the box, tumbling; sizes, sway, opacity; colour, glint
  'uniform vec4 uA[6];', 'uniform vec4 uD[2];', 'uniform vec4 uI[4];',   // uD: the camera's right and up; w = wind times length of a streak, 0 = none
  '#ifdef STILL', 'uniform mat4 uSV;', 'varying vec3 vS;', '#endif',
  'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vM;',
  'void main() {',
  '  int g = int(aS.w * 3.999);',
  '  float t = uW[0].w, ph = aS.w * 311.0 + aS.x * 57.0;',
  '  vec3 b = uW[0].xyz, p = uW[1].xyz + mod(aS.xyz * b + uO[g].xyz - uW[1].xyz, b) - b * 0.5;',
  '  float st = abs(uD[0].w) + abs(uD[1].w), hy = clamp((p.y - uW[1].y) / b.y + 0.5, 0.0, 1.0);',
  '  if (st > 0.0) p.y = uW[1].y + b.y * (hy * hy * hy - 0.5);',     // thickest right over the ground
  '  p += uW[2].z * vec3(sin(t * 1.1 + ph), 0.3 * sin(t * 1.7 + ph * 2.0), cos(t * 0.9 + ph * 1.3));',
  // the size must not hang on the height, or the big ones come down together like a curtain; x43 has nothing to do with place or group
  '  float z = fract(aS.w * 43.0), w = max((uVP * vec4(p, 1.0)).w, 0.05), s = mix(uW[2].x, uW[2].y, z * z), k = max(1.0, PIX * 0.9 * w / s);',
  '  vec3 r, u;',
  '  float a = ph + t * (1.0 + aS.z);',
  '  if (uW[1].w > 0.5) {',                                  // petals turn over while they fall
  '    float c1 = cos(a * 1.3), s1 = sin(a * 1.3), c2 = cos(a * 0.7 + ph), s2 = sin(a * 0.7 + ph);',
  '    r = vec3(c2, s1 * s2, c1 * s2); u = vec3(0.0, c1, -s1);',
  '  } else if (st > 0.0) {',
  '    r = vec3(uD[0].w, 0.09 * st * sin(ph), uD[1].w); u = normalize(cross(r, p - EYE) + vec3(0.0, 0.0001, 0.0));',
  '  } else { float c = cos(a * 0.6), q = sin(a * 0.6); r = uD[0].xyz * c + uD[1].xyz * q; u = uD[1].xyz * c - uD[0].xyz * q; }',
  '  vec3 P = p + (r * aC.x + u * aC.y) * (s * k), d = P - EYE;',
  '  gl_Position = uVP * vec4(P, 1.0);',
  '  vec3 e = abs(p - uW[1].xyz) / b;',
  '  if (st > 0.0) e.y = 0.0;',
  '  float op = uW[2].w * mix(2.6, 1.0, clamp(s * k / (PIX * w * 9.0), 0.0, 1.0)) / k * (1.0 - smoothstep(0.38, 0.5, max(e.x, max(e.y, e.z)))) * clamp((w - 0.25) * 3.0, 0.0, 1.0);',
  '  vec3 am = (uA[0].rgb + uA[1].rgb + uA[2].rgb + uA[3].rgb + uA[4].rgb + uA[5].rgb) * 0.1667;',
  '  float f = max(dot(d, SUN) / (length(d) + 0.001), 0.0);',
  '  vec3 sun = SUNC * (0.38 + uW[3].w * f * f * f * f * f);',
  '  if (uW[1].w > 0.5) sun = SUNC * (0.3 + 0.6 * abs(dot(cross(r, u), SUN)));',
  '  vec4 fog = fogTo(P);',
  '  vA = vec4(tone(mix(am * uW[3].rgb, fog.rgb, fog.a)), op);',
  '  vB.rgb = tone(mix((am + sun) * uW[3].rgb, fog.rgb, fog.a));',
  '  vec4 q = uI[int(aC.z + 0.5)];',
  '  vec2 uv = (q.xy + (aC.xy * vec2(0.5, -0.5) + 0.5) * q.zw) * 0.03125;',
  '  vB.w = uv.x; vM = vec4((P.x - ' + X0.toFixed(1) + ') / ' + W.toFixed(1) + ', (P.z - ' + Z0.toFixed(1) + ') / ' + D.toFixed(1) + ', P.y, uv.y);',
  '#ifdef STILL', '  vS = (uSV * vec4(P, 1.0)).xyz;', '#endif',
  '}'
];
var FS = [
  'uniform sampler2D tA;', 'uniform sampler2D tN;', 'uniform sampler2D tR;', 'uniform vec4 uX;',      // picture in the shade, shadow bias, map strength
  'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vM;',
  '#ifdef STILL', 'uniform sampler2D tDep;', 'varying vec3 vS;', '#endif',
  'void main() {',
  '  vec2 uv = vec2(vB.w, vM.w);',
  '  vec3 a = texture2D(tA, uv, -0.6).rgb;',
  '  float al = min(clamp((texture2D(tN, uv, -0.6).g - 0.02) * 1.025, 0.0, 1.0) * vA.a, 1.0);',      // the finer mipmaps are thin: small flakes would vanish
  '  vec4 m = texture2D(tR, vM.xy);',
  '  vec2 in2 = step(vec2(0.0), vM.xy) * step(vM.xy, vec2(1.0));',
  '  al *= 1.0 - in2.x * in2.y * step(vM.z + 0.06, m.r * ' + RANGE.toFixed(1) + ' - ' + (-LOW).toFixed(1) + ');',
  '  float lit = m.g;',
  '#ifdef STILL',
  '  if (max(abs(vS.x - 0.5), abs(vS.y - 0.5)) < 0.495) lit = step(vS.z - uX.y, dot(texture2D(tDep, vS.xy), vec4(1.0, 0.00392156863, 1.53787005e-5, 6.03086294e-8)));',
  '#endif',
  '  al *= mix(uX.x, 1.0, lit);',
  '  gl_FragColor = vec4(a * mix(vA.rgb, vB.rgb, lit) * al, al);',
  '}'
];

var ATTRIBS = ['aS', 'aC'];

function Weather(sprites) {
  this.S = sprites; this.kind = null; this.sand = null; this.rate = 1; this.share = 1; this.t = 0; this.fade = 0;
  this.off = new Float32Array(16); this.run = new Float32Array(16); this.wx = this.wz = 0; this.w4 = new Float32Array(16); this.amb = new Float32Array(24); this.dir = new Float32Array(8); this.rects = new Float32Array(16);
  this.map = new Uint8Array(N * N * 4); this.cur = N * N; this.map2 = null; this.mapTex = null; this.dirty = false;
  this.pr = new Float32Array(18);
  this.r = null; this.vbo = null; this.progs = [];
  this.scene = null; this.world = null; this.open = 0;     // light from above where nothing covers it, 0 = nobody knows
}

Weather.prototype.set = function (scene, world) {
  var E = scene && scene.emit ? scene.emit : [], i, k = null, q, L;
  if (scene === this.scene && world === this.world) return;
  this.scene = scene; this.world = world; this.rate = 1; this.sand = null;
  for (i = 0; i < E.length; i++) if (E[i].kind === 'sand') this.sand = E[i]; else if (!E[i].p && KINDS[E[i].kind] && !k) { k = E[i].kind; this.rate = E[i].rate || 1; }
  this.use(k);
  for (i = 0; i < N * N; i++) { this.map[i * 4] = 0; this.map[i * 4 + 1] = 255; }
  this.cur = 0; this.dirty = true; this.open = 0;
  if (k === 'snow' && scene.probe) {
    for (i = 0, L = []; i < 72; i++) L.push(this._sky(-12.25 + (i % 8) * 3.5, 1.5, -14 + (i >> 3) * 3.5));
    this.open = L.sort(function (a, b) { return a - b; })[56];
  }
  q = world && world.raycast ? 0 : N * N;
  if (q) this.cur = q;
};

/** Another kind than the scene's own, or null. */
Weather.prototype.use = function (name) { this.kind = name ? KINDS[name] : null; this.fade = 0; };

Weather.prototype.update = function (dt, wx, wz) {
  var k = this.kind || (this.sand && KINDS.sand);
  if (!k) return;
  this.t = (this.t + dt) % 6283.18530718;
  if (this.cur < N * N) this._look(this.open > 0 ? 48 : 96);
  else if (this.fade < 1) this.fade = Math.min(1, this.fade + dt * 1.5);
  this.wx = wx; this.wz = wz;
  if (this.kind) this._blow(this.kind, this.off, dt, wx, wz);
  if (this.sand) this._blow(KINDS.sand, this.run, dt, wx, wz);
};

/** Four groups with their own speed: near flakes and far ones slide past each other. */
Weather.prototype._blow = function (k, O, dt, wx, wz) {
  var i, o, f, b = k.box;
  for (i = 0; i < 4; i++) {
    o = i * 4; f = 0.72 + i * 0.19;
    O[o] = (O[o] + wx * k.wind * f * dt) % b[0];
    O[o + 1] = (O[o + 1] - k.fall * f * dt) % b[1];
    O[o + 2] = (O[o + 2] + wz * k.wind * f * dt) % b[2];
  }
};

/** Baked light on something that looks up. */
Weather.prototype._sky = function (x, y, z) { var P = this.pr; this.scene.probe(P, x, y, z); return P[6] + P[7] + P[8]; };

/** Find the topmost surface of a few more cells of the map. */
Weather.prototype._look = function (n) {
  var w = this.world, M = this.map, sc = this.scene, i, x, z, t, y, q, h, s;
  for (; n > 0 && this.cur < N * N; n--, this.cur++) {
    i = this.cur;
    x = X0 + (i % N + 0.5) * W / N; z = Z0 + ((i / N | 0) + 0.5) * D / N;
    t = w.raycast(x, 24, z, 0, -1, 0, 30, 1);
    y = t > 0 ? 24 - t : LOW;
    // darkest right below a roof, which is at most one step of the probes higher
    if (this.open > 0) { for (h = 1.5, q = this.open * 0.6; h < 7; h += 1.3) { s = this._sky(x, h, z); if (s < q) { q = s; y = Math.max(y, h + 1.3); } } }
    M[i * 4] = Math.max(0, Math.min(255, (y - LOW) / RANGE * 255));
    M[i * 4 + 1] = 255 * Math.max(0, Math.min(1, Sprites.sun(sc, x, 1.5, z)));
  }
  this.dirty = true;
};

Weather.prototype._init = function (r) {
  var gl = r.gl, n = KINDS.snow.n[2], buf = new ArrayBuffer(n * 48), U = new Uint16Array(buf), B = new Int8Array(buf), i, j, k, s = [0, 0, 0, 0], q;
  this.r = r; this.progs = []; this.mapTex = gl.createTexture(); this.dirty = true;
  this.S.tex(r, 5, this.mapTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.map);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  for (i = 0; i < n; i++) {
    // evenly spread (additive recurrence) instead of random: no clumps, no holes
    for (k = 0, q = 0.8566748838545; k < 4; k++, q *= 0.8566748838545) s[k] = (0.5 + (i + 1) * q) % 1;
    for (j = 0; j < 4; j++) {
      q = (i * 4 + j) * 6;
      for (k = 0; k < 4; k++) U[q + k] = s[k] * 65535;
      q = (i * 4 + j) * 12 + 8;
      B[q] = j === 1 || j === 2 ? 1 : -1; B[q + 1] = j > 1 ? 1 : -1; B[q + 2] = i & 3;
    }
  }
  this.vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
};

/** Make what the weather of a court needs, in the lobby already; false when it was all there. */
Weather.prototype.warm = function (r) {
  var still = this.S.sharp(r);
  if (this.r === r && this.progs[(still ? 2 : 0) + (r.highp ? 1 : 0)]) return false;
  this._program(r, still);
  return true;
};

/** still = with the shadow map of what never moves */
Weather.prototype._program = function (r, still) {
  var p;
  if (this.r !== r) this._init(r);
  p = this.S.pair(r, this.progs, still, VS, FS, ATTRIBS);
  if (!p.map) { p.map = true; r.gl.uniform1i(p.u.tR, 5); }
  return p;
};

Weather.prototype.draw = function (r, vp) {
  if (this.fade <= 0) return;
  if (this.kind) this._paint(r, vp, this.kind, this.off, this.rate, 0);
  if (this.sand) this._paint(r, vp, KINDS.sand, this.run, this.sand.rate || 1, this.sand.y || 0);
};

/** One draw call: flakes of kind k that have drifted by off; y = ground that those of a low kind run over. */
Weather.prototype._paint = function (r, vp, k, off, rate, y) {
  var S = this.S, gl = r.gl, sc = r.scene, n, p, still, was, i, c, W4 = this.w4, b, A = this.amb, P = this.pr, l = 0;
  if (k.long) {
    l = Math.sqrt(this.wx * this.wx + this.wz * this.wz);
    if (l < 0.3) return;                                      // no wind, no sand
    l = k.long * Math.min(1, l / 4) / l;
  }
  n = Math.min(KINDS.snow.n[2], Math.round(k.n[r.tier === undefined ? 1 : r.tier] * rate * this.share));
  if (n <= 0 || !S.bind(r, 'fx_a.jpg', 'fx_b.jpg')) return;
  still = S.still(r);
  was = r._pg;
  p = this._program(r, still);
  S.use(r, p, 2);
  b = k.box;
  W4[0] = b[0]; W4[1] = b[1]; W4[2] = b[2]; W4[3] = this.t;
  for (i = 0; i < 3; i++) { W4[4 + i] = S.eye[i] + S.fwd[i] * b[i] * 0.3; W4[12 + i] = k.col[i]; this.dir[i] = S.right[i]; this.dir[4 + i] = S.upv[i]; }
  if (k.low) W4[5] = y + b[1] * 0.5;
  this.dir[3] = this.wx * l; this.dir[7] = this.wz * l;
  W4[7] = k.tumble; W4[8] = k.size[0]; W4[9] = k.size[1]; W4[10] = k.sway; W4[11] = k.op * this.fade; W4[15] = k.glint;
  if (sc && sc.probe) {
    sc.probe(P, W4[4], Math.max(S.eye[1], 1), W4[6]);
    for (i = 0; i < 6; i++) { A[i * 4] = P[i * 3]; A[i * 4 + 1] = P[i * 3 + 1]; A[i * 4 + 2] = P[i * 3 + 2]; }
  } else for (i = 0; i < 24; i++) A[i] = 0.5;
  for (i = 0; i < 4; i++) { c = (S.pics[k.pic[i]] || 0) * 4; for (b = 0; b < 4; b++) this.rects[i * 4 + b] = S.rect[c + b]; }
  gl.uniformMatrix4fv(p.u.uVP, false, vp || r._vp);
  gl.uniform4fv(p.u.uF, S.uF); gl.uniform4fv(p.u.uG, S.uG); gl.uniform4fv(p.u.uO, off); gl.uniform4fv(p.u.uW, W4);
  gl.uniform4fv(p.u.uA, A); gl.uniform4fv(p.u.uD, this.dir); gl.uniform4fv(p.u.uI, this.rects);
  if (still) gl.uniformMatrix4fv(p.u.uSV, false, r._stLV);
  gl.uniform4f(p.u.uX, k.dim, r.F ? r.F[31] : 0.001, 0, 0);
  S.tex(r, 5, this.mapTex);
  if (this.dirty && this.cur >= N * N) {
    gl.activeTexture(gl.TEXTURE5);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, this.map);
    this.dirty = false;
  }
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.quadIbo);
  gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 12, 0);
  gl.vertexAttribPointer(1, 4, gl.BYTE, false, 12, 8);
  gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
  if (r.info) { r.info.draws++; r.info.tris += n * 2; }
  S.done(r, was);
};

Weather.KINDS = KINDS;
module.exports = Weather;
