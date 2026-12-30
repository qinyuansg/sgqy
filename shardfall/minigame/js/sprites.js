'use strict';
/**
 * Sprites: pictures in space that are lit like the court around them. fx.js fills a frame, the renderer's particle
 * callbacks draw it.
 *
 *   S.begin(r, cam)                         start a frame
 *   S.put(layer, x, y, z, ax, ay, az, bx, by, bz, f0, fa, fb, pic, r, g, b, a, kind, gain, light, sun)
 *                                           one sprite: centre, half axes a (picture to the right) and b (picture up), fading near a surface
 *                                           (0 = gone, 1 = full at the centre, change along a and b; 9, 0, 0 = no fading), picture, linear colour
 *                                           0..1, opacity, kind, brightness 0..8, ambient slot, share of the sun 0..1
 *   S.add(layer, pic, kind, light)         the same with the other numbers in S.v: x y z  ax ay az  bx by bz  f0 fa fb  r g b a  gain sun
 *                                           and a second fading g0 ga gb (8, 0, 0 = none; whoever sets it puts it back)
 *   S.dim                                   how much weaker fires and flashes are drawn for eyes that are used to the dark (1 by day)
 *   S.light(x, y, z, hint) -> slot          ambient light near a point; hint = the slot this sprite had in the last frame
 *   S.end()                                 sort and pack
 *   S.draw(r), S.drawVm(r)                  inside the callbacks: 1 draw for lit sprites, 1 for glows
 *   S.pics[name]                            number of a picture (fx_atlas.js)
 *   S.fill                                  estimate of the last frame: screens covered by sprites
 *
 * Layers: LIT is sorted back to front and blended with premultiplied colour, so smoke, chips and fire (which has little or no
 * coverage) mix correctly. GLOW adds light in the lens (as a screen, so bright walls do not burn out) and feeds the bloom mask. VM / VMGLOW: the same with the weapon.
 *
 * Light on smoke: fx_a/b.jpg hold every soft body lit from right, left, above, below and behind (rendered offline with real
 * scattering). The vertex shader finds how much sun, ambient light and flash comes from each of these sides, the fragment
 * shader mixes the pictures. Solid bits have a colour and a normal map instead and use the same five sides.
 * Weak phones get two colours, a light and a dark side, computed per corner.
 */
var ATLAS = require('./fx_atlas');
var GROUND = require('./fx_ground');
var Loader = require('./loader');

var CAP = 1024, WORDS = 17, SLOTS = 10, BUCKETS = 256, CHUNK = 32, STEP = WORDS * 4 + 4;
var LIT = 0, GLOW = 1, VM = 2, VMGLOW = 3;
/** Kinds: soft body, solid bit, thin bit that lets light through, fire, ring of waves on water, glow in the lens, clear water, glowing bit (white-hot in the middle), spray and steam (light from behind shines on through them). */
var SOFT = 0, SOLID = 1, THIN = 2, FIRE = 3, RING = 4, LENS = 5, WATER = 6, SPARK = 7, VAPOUR = 8;
var R0 = '0.75';                            // the light a stored 1 stands for (tools/art/fx.py)

function J(a) { return a.join('\n') + '\n'; }

/* ---------------------------------------------------------------- shaders */

/** Frame constants and fog, as in shaders.js. The fragment shader has its own copy of what it needs: precisions may differ. */
var FRAME = J([
  'uniform mat4 uVP;',
  'uniform vec4 uF[6];',
  '#define EYE uF[0].xyz',
  '#define EXPO uF[0].w',
  '#define SUN uF[1].xyz',
  '#define PIX uF[1].w',                     // radius of the smallest sprite per metre of distance
  '#define SUNC uF[2].rgb',
  '#define FOGC uF[3].rgb',
  '#define FOGD uF[3].w',
  '#define FOGS uF[4].rgb',
  '#define FOGF uF[4].w',
  '#define FOGM uF[5].x',
  '#define DIM uF[5].y',
  'vec4 fogTo(vec3 w) {',
  '  vec3 d = w - EYE;',
  '  float l = length(d) + 0.001, h = d.y * FOGF;',
  '  float k = abs(h) > 0.002 ? (1.0 - exp(-h)) / h : 1.0;',
  '  float s = max(dot(d, SUN) / l, 0.0);',
  '  s *= s; s *= s;',
  '  return vec4(mix(FOGC, FOGS, s * (0.35 + 0.65 * s)), min(1.0 - exp(-FOGD * l * min(k, 24.0)), FOGM));',
  '}'
]);
var GRADE = 'uniform vec4 uG[2];\n';         // exposure, saturation, contrast, 1 = grade here; tint
function tone(expo) {
  return J([
    'vec3 tone(vec3 c) {',
    '  vec3 x = min(max(c, 0.0) * ' + expo + ', vec3(40.0));',
    '  vec3 s = pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(0.454545));',
    '  if (uG[0].w > 0.5) { s = mix(vec3(dot(s, vec3(0.299, 0.587, 0.114))), s, uG[0].y); s = ((s - 0.5) * uG[0].z + 0.5) * uG[1].rgb; }',
    '  return s;',
    '}'
  ]);
}
function prec(hp) { return 'precision ' + (hp ? 'highp' : 'mediump') + ' float;\n'; }

var VS = [
  'attribute vec2 aC;', 'attribute vec4 aP;', 'attribute vec4 aX;', 'attribute vec4 aY;', 'attribute vec4 aR;', 'attribute vec4 aT;', 'attribute vec4 aK;', 'attribute vec4 aW;',
  FRAME,
  'uniform vec4 uL[' + SLOTS * 6 + '];',     // ambient cubes: +X -X +Y -Y +Z -Z
  'uniform vec4 uQ[4];',                     // two flashes: place, 1 / reach^2; colour
  '#ifdef LITE', GRADE + tone('EXPO') + 'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec3 vD;',
  '#else', 'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec4 vD;\nvarying vec4 vE;\nvarying vec4 vF;\nvarying float vG;', '#endif',
  'vec3 amb(vec3 d) {',
  '  vec3 q = d * d;',
  '  float s = floor(aK.y + 0.5) * 6.0;',
  '  return uL[int(s + step(d.x, 0.0))].rgb * q.x + uL[int(s + 2.0 + step(d.y, 0.0))].rgb * q.y + uL[int(s + 4.0 + step(d.z, 0.0))].rgb * q.z;',
  '}',
  'vec3 gR, gL, gT, gB, gF, gK;',            // light arriving from the right, left, above, below, the front and the back of the picture
  'void add(vec3 s, vec3 c, float soft) {',
  '  vec3 a = max(s, 0.0), b = max(-s, 0.0);',
  '  a = mix(a, a * a, soft); b = mix(b, b * b, soft);',
  '  gR += c * a.x; gL += c * b.x; gT += c * a.y; gB += c * b.y; gF += c * a.z; gK += c * b.z;',
  '}',
  'void main() {',
  '  float kind = aK.x, lr = max(length(aX.xyz), 0.00001), lu = max(length(aY.xyz), 0.00001);',
  '  float soft = kind < 0.5 || (kind > 5.5 && kind < 6.5) || kind > 7.5 ? 1.0 : 0.0, veil = kind > 7.5 ? 0.25 : 0.0;',
  '  float w0 = max((uVP * vec4(aP.xyz, 1.0)).w, 0.05);',
  // never thinner than a pixel: tiny things become fainter instead of flickering
  '  float gx = max(1.0, PIX * w0 / lr), gy = max(1.0, PIX * w0 / lu);',
  '  vec3 P = aP.xyz + aX.xyz * (aC.x * gx) + aY.xyz * (aC.y * gy);',
  '  gl_Position = uVP * vec4(P, 1.0);',
  '  float op = aT.w / (gx * gy) * clamp((gl_Position.w - mix(0.05, 0.16, soft)) * mix(8.0, 1.7, soft), 0.0, 1.0);',
  '  vec2 uv = (aR.xy + 0.05 + (aC * vec2(0.5, -0.5) + 0.5) * (aR.zw - 0.1)) * 0.03125;',      // a pixel and a half away from the neighbours
  '  vec3 r = aX.xyz / lr, u = aY.xyz / lu, e = EYE - aP.xyz, f = cross(r, u);',
  '  f *= dot(f, e) < 0.0 ? -1.0 : 1.0;',
  '  vec3 tint = aT.rgb * aT.rgb * (aK.w * 0.03125);',
  '  vec4 fog = fogTo(P);',
  '  float fade = aP.w + aC.x * aX.w + aC.y * aY.w, fade2 = (aW.x + aC.x * aW.y + aC.y * aW.z) * 8.0;',      // what is left close to a wall, close to the floor
  '  gR = amb(r); gL = amb(-r); gT = amb(u); gB = amb(-u); gF = amb(f); gK = amb(-f);',
  '  float share = mix(0.85, 0.667, soft), dye = 1.0 - min(min(aT.r, aT.g), aT.b) / max(max(aT.r, aT.g), max(aT.b, 0.01));',
  '  gR *= share; gL *= share; gT *= share; gB *= share; gF *= share; gK *= share;',
  '  add(vec3(dot(SUN, r), dot(SUN, u), dot(SUN, f)), SUNC * (aK.z / 255.0), soft);',
  '  for (int i = 0; i < 2; i++) {',
  '    vec3 d = uQ[i * 2].xyz - aP.xyz;',
  '    float d2 = dot(d, d), q = max(1.0 - d2 * uQ[i * 2].w, 0.0);',
  '    d *= inversesqrt(d2 + 0.0004);',
  '    add(vec3(dot(d, r), dot(d, u), dot(d, f)), uQ[i * 2 + 1].rgb * (q * q), soft);',
  '  }',
  '  if ((kind > 1.5 && kind < 2.5) || kind > 7.5) {',       // paper, petals, steam: some of the light comes through
  '    vec3 t = gR; gR = mix(gR, gL, 0.45); gL = mix(gL, t, 0.45);',
  '    t = gT; gT = mix(gT, gB, 0.45); gB = mix(gB, t, 0.45);',
  '    gF = mix(gF, gK, 0.4);',
  '  }',
  '#ifdef LITE',
  '  vec3 hi, lo, dir = vec3(dot(SUN, r), dot(SUN, u), 0.0);',
  '  float k = soft > 0.5 ? veil : 1.0;',
  '  if (kind > 2.5 && soft < 0.5) {',
  '    hi = lo = kind < 3.5 ? tint * (2.5 * DIM) : tint;',
  '    k = kind < 3.5 ? 2.0 : 3.0; dir = vec3(kind < 3.5 ? aK.z / 255.0 : 1.0);',
  '    if (kind > 3.5 && kind < 4.5) {',      // ring of waves
  '      vec3 v = normalize(e);',
  '      k = 5.0; dir = vec3(0.0, dot(v, r), dot(v, u)); op *= 0.35 + 0.5 * (1.0 - v.y); hi = gT * 1.2; lo = gT * 0.06;',
  '    }',
  '  }',
  '  else {',
  '    vec3 mid = (gR + gL + gT + gB + gF + gK) / 6.0, top = max(max(max(gR, gL), max(gT, gF)), gK);',
  '    hi = mix(mid, top, 0.75) * tint * (soft > 0.5 ? 1.35 : 1.0); lo = mid * tint * 0.62;',
  '    if (soft > 0.5) { vec3 g = vec3(dot(gR, vec3(1.0)), dot(gL, vec3(1.0)), dot(gT, vec3(1.0))); dir = g / (g.x + g.y + g.z + 0.001) * 1.25; }',
  '    if (kind > 5.5 && kind < 6.5) { k = 4.0; dir.x = dye; hi = top * mix(tint * 1.8, vec3(0.9), dye); lo *= 1.5; op *= 1.0 + 8.0 * dye; }',      // water: see below
  '  }',
  '  bool haze = k < 1.5 || k > 3.5;',
  '  vA = vec4(tone(haze ? mix(hi, fog.rgb, fog.a) : hi * (1.0 - fog.a)), uv.x);',
  '  if (k > 1.5 && k < 2.5) vA.rgb = 0.35 / max(tint * (2.5 * DIM * EXPO * (1.0 - fog.a)), 0.002);',      // fire: where the curve has half its height
  '  vB = vec4(tone(haze ? mix(lo, fog.rgb, fog.a) : lo), uv.y);',
  '  vC = vec4(dir, op); vD = vec3(fade, k, fade2);',
  '#else',
  '  if (soft > 0.5) {',
  '    vec3 front = gF * 0.28;',
  '    bool wet = kind > 5.5 && kind < 6.5;',                                  // water: the colour travels apart from the light, see below
  '    vec3 c = wet ? vec3(' + R0 + ' * 2.4 * 0.03125 * aK.w) : tint * ' + R0 + ';',
  '    vA.rgb = (gR + front) * c; vB.rgb = (gL + front) * c; vC.rgb = (gT + front) * c; vD.rgb = (gB + front) * c; vE = vec4(gK * c, veil);',
  '    if (wet) { vE = vec4(dot(vD.rgb, vec3(0.333)), dot(vE.rgb, vec3(0.333)), dye, 5.0); vD.rgb = aT.rgb * aT.rgb; }',
  '  } else if (kind < 2.5) {',
  '    vA.rgb = gR * tint; vB.rgb = gL * tint; vC.rgb = gT * tint; vD.rgb = gB * tint; vE = vec4(gF * tint, 1.0);',
  '  } else if (kind < 3.5 || kind > 6.5) {',   // fire has its shape in the colour, a spark only in the opacity
  '    vA.rgb = tint * ((1.0 - fog.a) * (kind < 3.5 ? 2.5 * DIM : 1.0)); vB.rgb = vC.rgb = vD.rgb = vec3(0.0); vE = vec4(aK.z / 255.0, step(6.5, kind), 0.0, 2.0);',
  '  } else if (kind < 4.5) {',
  // ring of waves: light of the sky, slope that mirrors the sun into the eye, direction towards the viewer
  '    vec3 v = normalize(e), h = normalize(v + SUN);',
  '    vA.rgb = gT * tint; vB.rgb = vec3(dot(v, r), dot(v, u), v.y); vC.rgb = SUNC * (aK.z / 255.0); vD.rgb = vec3(dot(h, r), dot(h, u), h.y); vE = vec4(0.0, 0.0, 0.0, 3.0);',
  '  } else {',
  '    vA.rgb = tint * (1.0 - fog.a); vB.rgb = vC.rgb = vD.rgb = vec3(0.0); vE = vec4(aK.z / 255.0, 0.0, 0.0, 4.0);',
  '  }',
  '  vA.w = uv.x; vB.w = uv.y; vC.w = op; vD.w = fade; vF = fog; vG = fade2;',
  '#endif',
  '}'
];

var FS = [
  'uniform sampler2D tA;', 'uniform sampler2D tN;', GRADE,
  'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec4 vD;\nvarying vec4 vE;\nvarying vec4 vF;\nvarying float vG;',
  tone('uG[0].x'),
  'void main() {',
  '  vec3 a = texture2D(tA, vec2(vA.w, vB.w), -0.6).rgb, b = texture2D(tN, vec2(vA.w, vB.w), -0.6).rgb;',
  '  float al = clamp((b.g - 0.02) * 1.025, 0.0, 1.0), op = vC.w * clamp(vD.w, 0.0, 1.0) * clamp(vG, 0.0, 1.0);',
  '  vec3 c;',
  '  float hide = 1.0;',                       // share of what is behind the picture that its opacity takes away
  '  a *= a;',
  '  if (vE.w < 0.5) {',                     // light that went through the body from five sides
  '    vec2 t = b.rb * b.rb;',
  '    c = (vA.rgb * a.r + vB.rgb * a.g + vC.rgb * a.b + vD.rgb * t.x + vE.rgb * t.y) / (al + 0.012);',
  '    hide = 1.0 - 2.0 * vE.w * (1.0 - al);',
  '  } else if (vE.w < 1.5) {',              // solid: colour and normal
  '    vec2 n = b.rb * 2.0 - 1.0, q = n * n;',
  '    c = a * ((n.x > 0.0 ? vA.rgb : vB.rgb) * q.x + (n.y > 0.0 ? vC.rgb : vD.rgb) * q.y + vE.rgb * max(1.0 - q.x - q.y, 0.0));',
  '  } else if (vE.w < 2.5) {',              // fire gives light and hides little
  '    gl_FragColor = vec4(tone(a * vA.rgb * mix(1.0, al, vE.y)) * op, al * op * vE.r);',
  '    return;',
  '  } else if (vE.w < 3.5) {',              // waves: brighter where they mirror the low sky, darker where one looks into the water
  '    vec2 n = (b.rb * 2.0 - 1.0) * 0.8;',
  '    float s = length(n), g = max(1.0 - length(n - vD.xy / max(vD.z, 0.2)) * 5.0, 0.0);',
  '    c = vA.rgb * clamp(0.42 - 1.5 * dot(n, vB.xy), 0.06, 1.3) + vC.rgb * (g * g * 6.0);',
  '    al *= clamp(s * 2.6, 0.0, 1.0) * (0.35 + 0.5 * (1.0 - vB.z));',
  '  } else if (vE.w > 4.5) {',              // water. A dye colours what is inside it and makes it opaque; what mirrors the light stays white
  '    vec2 t = b.rb * b.rb;',
  '    vec3 l = vA.rgb * a.r + vB.rgb * a.g + vC.rgb * a.b + vE.x * t.x + vE.y * t.y;',
  '    c = l / (al + 0.012);',
  '    c = mix(c * vD.rgb, vD.rgb * ((vA.rgb + vB.rgb + vC.rgb) * 0.08 + c * 0.3) + l * (0.8 * smoothstep(0.1, 0.55, max(a.r, max(a.g, a.b)))), vE.z);',
  '    hide = mix(0.12 + 0.6 * al, 1.0, vE.z);',      // clear water shows what is behind it: only its edges and folds bend the light away
  '    al += (1.0 - al) * min(al * 12.0, 1.0) * vE.z;',
  '  } else {',                              // glow in the lens
  '    gl_FragColor = vec4(tone(vA.rgb * (al * op)), al * op * vE.r);',
  '    return;',
  '  }',
  '  al *= op;',
  '  gl_FragColor = vec4(tone(mix(c, vF.rgb, vF.a)) * al, al * hide);',
  '}'
];

var FS_LITE = [
  'uniform sampler2D tA;', 'uniform sampler2D tN;',
  'varying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec3 vD;',
  'void main() {',
  '  vec3 a = texture2D(tA, vec2(vA.w, vB.w), -0.6).rgb, b = texture2D(tN, vec2(vA.w, vB.w), -0.6).rgb;',
  '  float al = clamp((b.g - 0.02) * 1.025, 0.0, 1.0), op = vC.w * clamp(vD.x, 0.0, 1.0) * clamp(vD.z, 0.0, 1.0);',
  '  if (vD.y < 0.5) gl_FragColor = vec4(mix(vB.rgb, vA.rgb, clamp(dot(a, vC.xyz) / (sqrt(al) + 0.15), 0.0, 1.0)), 1.0 - 2.0 * vD.y * (1.0 - al)) * (al * op);',
  '  else if (vD.y < 1.5) gl_FragColor = vec4(a * mix(vB.rgb, vA.rgb, clamp(0.6 + dot(b.rb * 2.0 - 1.0, vC.xy), 0.0, 1.0)), 1.0) * (al * op);',
  '  else if (vD.y < 2.5) gl_FragColor = vec4(a * inversesqrt(a * a + vA.rgb), al * vC.x) * (op * 1.04);',      // the tone curve once more, without its pow
  '  else if (vD.y < 3.5) gl_FragColor = vec4(vA.rgb, 1.0 - vC.x) * (al * op);',
  '  else if (vD.y < 4.5) { float g = max(a.r, max(a.g, a.b)); gl_FragColor = vec4(mix(vB.rgb, vA.rgb, mix(min(g * 1.7, 1.0), g * g * g, vC.x)), mix(0.12 + 0.6 * al, 1.0, vC.x)) * min(al * op, 1.0); }',
  '  else { vec2 n = b.rb * 2.0 - 1.0; gl_FragColor = vec4(mix(vB.rgb, vA.rgb, clamp(0.35 - dot(n, vC.yz), 0.0, 1.0)), 1.0) * (al * op * min(length(n) * 2.1, 1.0)); }',
  '}'
];

/* ------------------------------------------------------------------ class */

function Sprites() {
  this.pics = {};
  var k, i = 0, c, P = [];
  for (k in ATLAS.sprites) { c = ATLAS.sprites[k]; this.pics[k] = i++; P.push(c[0] * 2, c[1] * 2, c[2] * 2, c[3] * 2); }
  this.rect = new Uint8Array(P);
  this.aspect = new Float32Array(i);                       // width / height of each picture
  for (k = 0; k < i; k++) this.aspect[k] = P[k * 4 + 2] / P[k * 4 + 3];

  this.cap = CAP; this.n = 0; this.lost = 0; this.fill = 0;
  var stage = new ArrayBuffer(CAP * WORDS * 4);
  this.F = new Float32Array(stage); this.I = new Int32Array(stage); this.B = new Uint8Array(stage); this.H = new Int16Array(stage);
  this.bucket = new Uint16Array(CAP);
  this.count = new Int32Array(BUCKETS * 2 + 4);
  this.order = new Uint16Array(CAP);
  this.first = [0, 0, 0, 0, 0];                            // where each layer starts in the packed buffer
  this.out = null; this.views = null; this.up = false;

  this.uF = new Float32Array(24); this.uG = new Float32Array(8); this.uL = new Float32Array(SLOTS * 24); this.uQ = new Float32Array(16);
  this.sp = new Float32Array(SLOTS * 3); this.st = new Float64Array(SLOTS); this.frame = 1;
  this._pr = new Float32Array(18);
  this.v = new Float64Array(21);                           // numbers of the next sprite, see add()
  this.v[18] = 8;
  this.dim = 1;                                           // fire and flashes are this much weaker for an eye that is used to the dark: see frameOf()
  this.scene = null; this.r = null; this.tier = 1;
  this.right = new Float32Array(3); this.upv = new Float32Array(3); this.fwd = new Float32Array(3); this.eye = new Float32Array(3);
  this.tx = 1; this.ty = 1;
  this.prog = null;
}

/** Graphics resources belong to one renderer; a new one (after the phone took the context away) gets new ones. */
Sprites.prototype._init = function (r) {
  var gl = r.gl, i;
  this.r = r; this.prog = null; this.lite = false;
  this.ext = gl.getExtension('ANGLE_instanced_arrays');
  this.vbo = gl.createBuffer();
  this.corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
  this.words = this.ext ? WORDS : WORDS * 4 + 4;           // per sprite: one record, or four with a corner each
  if (!this.out || this.out.length !== CAP * this.words) {
    this.out = new Int32Array(CAP * this.words);
    this.views = [];
    for (i = 0; i <= CAP / CHUNK; i++) this.views.push(this.out.subarray(0, i * CHUNK * this.words));     // made once: no garbage while playing
    if (!this.ext) {
      var b = new Int8Array(this.out.buffer);
      for (i = 0; i < CAP * 4; i++) { b[i * STEP + WORDS * 4] = (i & 3) === 1 || (i & 3) === 2 ? 1 : -1; b[i * STEP + WORDS * 4 + 1] = i & 2 ? 1 : -1; }
    }
  }
};

/** Is the shader for this renderer and tier there already? */
Sprites.prototype.ready = function (r) { return this.r === r && !!this.prog && this.lite === (r.tier === 0 || !r.highp); };

Sprites.prototype._program = function (r) {
  var lite = r.tier === 0 || !r.highp, d = lite ? '#define LITE\n' : '', p;
  if (this.ready(r)) return this.prog;
  p = r.program(d + J(VS), prec(r.highp) + J(lite ? FS_LITE : FS), ['aC', 'aP', 'aX', 'aY', 'aR', 'aT', 'aK', 'aW']);
  r.gl.useProgram(p.p);
  r.gl.uniform1i(p.u.tA, 0); r.gl.uniform1i(p.u.tN, 1);
  this.prog = p; this.lite = lite;
  return p;
};

/** Folder of the effect pictures. */
Sprites.DIR = 'sub/core/';

var _paths = {};
/** Bind two pictures of ours to the units 0 and 1; false while they are not loaded. */
Sprites.prototype.bind = function (r, a, b) {
  var ta = Loader.tex(_paths[a] || (_paths[a] = Sprites.DIR + a)), tb = Loader.tex(_paths[b] || (_paths[b] = Sprites.DIR + b));
  if (!ta || !tb) return false;
  this.tex(r, 0, ta); this.tex(r, 1, tb);
  return true;
};

/** Units 0, 1 and 5 are set again for every material the renderer draws, so they are free to use here. */
Sprites.prototype.tex = function (r, unit, t) {
  if (r._tex) { r._tex(unit, t); return; }
  r.gl.activeTexture(r.gl.TEXTURE0 + unit);
  r.gl.bindTexture(r.gl.TEXTURE_2D, t);
};

/** Unit of the renderer's shadow map of what never moves; phones with few units have another. */
function depUnit(r) { return r.U ? r.U.tDep : 8; }
/** Can this phone and tier read that map? */
Sprites.prototype.sharp = function (r) { return r.tier > 0 && !!r.highp; };
/** ... and does this court have one? Then it is bound now. Programs with STILL read it as tDep. */
Sprites.prototype.still = function (r) {
  var s = r.scene && r.scene.still;
  if (!s || !r._stLV || !this.sharp(r)) return false;
  this.tex(r, depUnit(r), s.t.tex);
  return true;
};
/** The two programs of a module, with and without that map, in its list `progs`. */
Sprites.prototype.pair = function (r, progs, still, vs, fs, attribs) {
  var k = (still ? 2 : 0) + (r.highp ? 1 : 0), p = progs[k], c = still ? '#define STILL\n' : '', gl = r.gl;
  if (p) return p;
  p = progs[k] = r.program(c + J(vs), c + prec(r.highp) + J(fs), attribs);
  gl.useProgram(p.p);
  gl.uniform1i(p.u.tA, 0); gl.uniform1i(p.u.tN, 1);
  if (still) gl.uniform1i(p.u.tDep, depUnit(r));
  return p;
};

/** Bind a program of ours; n = attribute arrays it reads. */
Sprites.prototype.use = function (r, p, n) {
  r.gl.useProgram(p.p);
  r._pg = p;
  r._attribs(n);
};

/* ------------------------------------------------------------------ light */

/** The court changed: every ambient slot is stale. */
Sprites.prototype.setScene = function (sc) {
  this.scene = sc;
  for (var i = 0; i < SLOTS; i++) { this.st[i] = 0; this.sp[i * 3] = 1e6 + i * 100; }
};

Sprites.prototype._fillSlot = function (i, x, y, z) {
  var sc = this.scene, P = this._pr, L = this.uL, o = i * 24, k, c, e, f;
  if (sc && sc.probe) sc.probe(P, x, y, z);
  else {
    e = sc && sc.env;
    for (f = 0; f < 6; f++) for (c = 0; c < 3; c++) {
      k = f === 2 ? 1 : (f === 3 ? 0.1 : 0.55);
      P[f * 3 + c] = e && e.sky && e.ground ? e.ground[c] + (e.sky[c] - e.ground[c]) * k : 0.25 + 0.25 * k;
    }
  }
  for (f = 0; f < 6; f++) { L[o + f * 4] = P[f * 3]; L[o + f * 4 + 1] = P[f * 3 + 1]; L[o + f * 4 + 2] = P[f * 3 + 2]; }
};

Sprites.prototype.light = function (x, y, z, hint) { var v = this.v; v[0] = x; v[1] = y; v[2] = z; return this.slot(hint); };
/** light() for the place that stands in this.v. */
Sprites.prototype.slot = function (hint) {
  var v = this.v, x = v[0], y = v[1], z = v[2], P = this.sp, T = this.st, now = this.frame, i = hint, dx, dy, dz, d, near = -1, nd = 1e9, old = -1, ot = now;
  dx = P[i * 3] - x; dy = P[i * 3 + 1] - y; dz = P[i * 3 + 2] - z;
  if (dx * dx + dy * dy + dz * dz < 1.8) { T[i] = now; return i; }
  for (i = 0; i < SLOTS; i++) {
    dx = P[i * 3] - x; dy = P[i * 3 + 1] - y; dz = P[i * 3 + 2] - z;
    d = dx * dx + dy * dy + dz * dz;
    if (d < nd) { nd = d; near = i; }
    if (T[i] < ot) { ot = T[i]; old = i; }
  }
  if (nd > 1.2 && old >= 0) {                              // a slot nobody uses in this frame
    near = old;
    P[near * 3] = x; P[near * 3 + 1] = y; P[near * 3 + 2] = z;
    this._fillSlot(near, x, y, z);
  }
  T[near] = now;
  return near;
};

/** Share of the sun that reaches a point of a court. Its light probes are two metres apart, end at its edge and some stand inside walls: they are only asked where the table of the rays ends. */
Sprites.sun = function (sc, x, y, z) {
  var s = sc ? GROUND.sun(sc.id, x, y, z) : 1;
  return s >= 0 ? s : (sc.sunVis ? sc.sunVis(x, y, z) : 1);
};
Sprites.prototype.sun = function (x, y, z) { return Sprites.sun(this.scene, x, y, z); };

/* ------------------------------------------------------------------ frame */

Sprites.prototype.begin = function (r, cam) {
  var i, P = cam.proj, e;
  if (this.r !== r) this._init(r);
  if (this.scene !== r.scene) this.setScene(r.scene);
  this.frame++; this.n = 0; this.lost = 0; this.fill = 0; this.up = false;
  for (i = 0; i < 3; i++) { this.right[i] = cam.right[i]; this.upv[i] = cam.up[i]; this.fwd[i] = cam.fwd[i]; this.eye[i] = cam.pos[i]; }
  this.tx = 1 / P[0]; this.ty = 1 / P[5];
  e = r.scene ? r.scene.env : null;
  frameOf(this.uF, this.uG, r, cam, e);
  this.dim = this.uF[21];
};

/**
 * The picture of a night is exposed for moonlight. Real eyes would be blinded by a rocket now; here fire and flashes are taken back so far that
 * flames keep their colour and nobody's eyes hurt. 1 by day.
 */
function dimOf(e) { return Math.min(1, Math.pow(0.7 / ((e && e.exposure) || 0.7), 0.75)); }

/** Constants of the frame for our shaders (also used by decals.js and fx_weather.js). */
function frameOf(F, G, r, cam, e) {
  var f = (e && e.fog) || {}, g = (e && e.grade) || {}, p = cam.pos, i, h = r.P && r.P.canvas ? r.P.canvas.height * (r.res || 1) : 720;
  var post = r._postOn ? r._postOn(r.tier) : !!(r.feat && r.feat.post), hf = f.hf || 0, s = (e && e.sunDir) || UP, c = (e && e.sunCol) || SUNNY, t = g.tint || WHITE;
  var fc = f.col || (e && e.sky) || GREY, fs = f.sunCol || fc;
  for (i = 0; i < 3; i++) { F[i] = p[i]; F[4 + i] = s[i]; F[8 + i] = c[i]; F[12 + i] = fc[i]; F[16 + i] = fs[i]; G[4 + i] = t[i]; }
  F[3] = G[0] = (e && e.exposure) || 1;
  F[7] = 1.4 / (cam.proj[5] * h);
  F[15] = (f.den || 0) * Math.exp(-(p[1] - (f.h0 || 0)) * hf);
  F[19] = hf; F[20] = f.max === undefined ? 1 : f.max;
  F[21] = dimOf(e);
  G[1] = g.sat === undefined ? 1 : g.sat; G[2] = g.con === undefined ? 1 : g.con; G[3] = post ? 0 : 1;
}
var UP = [0.4, 0.8, 0.4], SUNNY = [1.2, 1.1, 1], WHITE = [1, 1, 1], GREY = [0.5, 0.55, 0.6];

Sprites.prototype.put = function (layer, x, y, z, ax, ay, az, bx, by, bz, f0, fa, fb, pic, r, g, b, a, kind, gain, light, sun) {
  var v = this.v;
  v[0] = x; v[1] = y; v[2] = z; v[3] = ax; v[4] = ay; v[5] = az; v[6] = bx; v[7] = by; v[8] = bz; v[9] = f0; v[10] = fa; v[11] = fb;
  v[12] = r; v[13] = g; v[14] = b; v[15] = a; v[16] = gain; v[17] = sun;
  this.add(layer, pic, kind, light);
};

/** put() with its other numbers in this.v: a function call would pack every fraction into an object of its own, hundreds of sprites times. */
Sprites.prototype.add = function (layer, pic, kind, light) {
  var v = this.v, n = this.n, D = this.fwd, E = this.eye, R = this.right, U = this.upv, F, B, o, q, d, rad, a = v[15], dx = v[0] - E[0], dy = v[1] - E[1], dz = v[2] - E[2];
  if (a <= 0.004) return;
  if (n >= this.cap) { this.lost++; return; }
  d = dx * D[0] + dy * D[1] + dz * D[2];
  rad = Math.abs(v[3]) + Math.abs(v[4]) + Math.abs(v[5]) + Math.abs(v[6]) + Math.abs(v[7]) + Math.abs(v[8]);
  if (d < 0.03 - rad) return;
  if (layer < VM) {
    q = Math.abs(dx * R[0] + dy * R[1] + dz * R[2]) - rad;
    if (q > (d + rad) * this.tx) return;
    q = Math.abs(dx * U[0] + dy * U[1] + dz * U[2]) - rad;
    if (q > (d + rad) * this.ty) return;
  }
  F = this.F; B = this.B; o = n * WORDS;
  F[o] = v[0]; F[o + 1] = v[1]; F[o + 2] = v[2]; F[o + 3] = v[9];
  F[o + 4] = v[3]; F[o + 5] = v[4]; F[o + 6] = v[5]; F[o + 7] = v[10];
  F[o + 8] = v[6]; F[o + 9] = v[7]; F[o + 10] = v[8]; F[o + 11] = v[11];
  o = (o + 12) * 4; q = pic * 4;
  B[o] = this.rect[q]; B[o + 1] = this.rect[q + 1]; B[o + 2] = this.rect[q + 2]; B[o + 3] = this.rect[q + 3];
  B[o + 4] = v[12] < 1 ? Math.sqrt(v[12]) * 255 : 255; B[o + 5] = v[13] < 1 ? Math.sqrt(v[13]) * 255 : 255; B[o + 6] = v[14] < 1 ? Math.sqrt(v[14]) * 255 : 255; B[o + 7] = a < 1 ? a * 255 : 255;
  B[o + 8] = kind; B[o + 9] = light; B[o + 10] = v[17] < 1 ? v[17] * 255 : 255; B[o + 11] = v[16] < 7.96 ? v[16] * 32 : 255;
  o >>= 1; F = this.H;
  F[o + 6] = v[18] < 8 ? (v[18] > -8 ? v[18] * 4095 : -32760) : 32767; F[o + 7] = v[19] * 4095; F[o + 8] = v[20] * 4095; F[o + 9] = 0;
  // far to near in steps of a few centimetres close by and decimetres far away
  if (layer === LIT || layer === VM) { q = d > 0 ? Math.sqrt(d) * 32 : 0; this.bucket[n] = (q < BUCKETS ? BUCKETS - 1 - (q | 0) : 0) + (layer === VM ? BUCKETS + 1 : 0); }
  else this.bucket[n] = layer === GLOW ? BUCKETS : BUCKETS * 2 + 1;
  if (d > 0.1 && layer < VM) {                             // area of the picture (a and b are square to each other) over the area one sees at this distance
    q = Math.sqrt((v[3] * v[3] + v[4] * v[4] + v[5] * v[5]) * (v[6] * v[6] + v[7] * v[7] + v[8] * v[8])) / (d * d * this.tx * this.ty);
    this.fill += q < 1 ? q : 1;
  }
  this.n = n + 1;
};

/** Counting sort (stable, so equal depths never swap places from frame to frame), then pack the records in that order. */
Sprites.prototype.end = function () {
  var n = this.n, C = this.count, K = this.bucket, O = this.order, I = this.I, Q = this.out, W = WORDS, i, k, s = 0, t, o, q, c;
  for (i = 0; i < C.length; i++) C[i] = 0;
  for (i = 0; i < n; i++) C[K[i]]++;
  for (i = 0; i < C.length; i++) {
    if (i === 0) this.first[0] = s; else if (i === BUCKETS) this.first[1] = s; else if (i === BUCKETS + 1) this.first[2] = s; else if (i === BUCKETS * 2 + 1) this.first[3] = s;
    t = C[i]; C[i] = s; s += t;
  }
  this.first[4] = n;
  for (i = 0; i < n; i++) O[C[K[i]]++] = i;
  if (!Q) return;
  if (this.ext) for (i = 0, q = 0; i < n; i++) { o = O[i] * W; for (k = 0; k < W; k++) Q[q++] = I[o + k]; }
  else for (i = 0, q = 0; i < n; i++) { o = O[i] * W; for (c = 0; c < 4; c++) { for (k = 0; k < W; k++) Q[q++] = I[o + k]; q++; } }
};

/** The two strongest flashes light the smoke around them. */
Sprites.prototype._flashes = function (r) {
  var Q = this.uQ, L = r.lights || [], n = r.lightCount || 0, i, k, l, v, a = -1, b = -1, va = 0.02, vb = 0.02;
  for (i = 0; i < n; i++) {
    l = L[i]; v = (l.c[0] + l.c[1] + l.c[2]) * l.r;
    if (v > va) { b = a; vb = va; a = i; va = v; } else if (v > vb) { b = i; vb = v; }
  }
  for (k = 0; k < 2; k++) {
    i = k ? b : a;
    if (i < 0) { Q[k * 8 + 3] = 1; Q[k * 8] = Q[k * 8 + 1] = Q[k * 8 + 2] = 1e5; Q[k * 8 + 4] = Q[k * 8 + 5] = Q[k * 8 + 6] = 0; continue; }
    l = L[i];
    for (v = 0; v < 3; v++) { Q[k * 8 + v] = l.p[v]; Q[k * 8 + 4 + v] = l.c[v]; }
    Q[k * 8 + 3] = 1 / (l.r * l.r);
  }
};

Sprites.prototype._layers = function (r, from, vp) {
  var a = this.first[from], b = this.first[from + 1], c = this.first[from + 2], gl = r.gl, p, i, was;
  if (c <= a) return;
  if (vp === undefined) vp = from ? r._vmVP : r._vp;
  if (!vp || !this.bind(r, 'fx_a.jpg', 'fx_b.jpg')) return;
  was = r._pg;
  p = this._program(r);
  this.use(r, p, 8);
  gl.uniformMatrix4fv(p.u.uVP, false, vp);
  gl.uniform4fv(p.u.uF, this.uF);
  gl.uniform4fv(p.u.uG, this.uG);
  gl.uniform4fv(p.u.uL, this.uL);
  gl.uniform4fv(p.u.uQ, this.uQ);
  if (this.ext) {
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    for (i = 1; i < 8; i++) this.ext.vertexAttribDivisorANGLE(i, 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
  if (!this.up) { gl.bufferData(gl.ARRAY_BUFFER, this.views[Math.ceil(this.n / CHUNK)], gl.DYNAMIC_DRAW); this.up = true; }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.quadIbo);
  if (b > a) {
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);      // alpha of the picture is the bloom mask: smoke hides it
    this._run(r, a, b - a);
  }
  if (c > b) {
    gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ONE, gl.ONE);                       // light added before the tone curve would hardly show on a bright wall: screen it
    this._run(r, b, c - b);
  }
  if (this.ext) for (i = 1; i < 8; i++) this.ext.vertexAttribDivisorANGLE(i, 0);
  this.done(r, was);
};

Sprites.prototype._run = function (r, first, n) {
  var gl = r.gl, s = this.words * (this.ext ? 4 : 1), o = first * this.words * 4;
  if (!this.ext) { s = STEP; gl.vertexAttribPointer(0, 2, gl.BYTE, false, s, o + WORDS * 4); }
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, s, o);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, s, o + 16);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, s, o + 32);
  gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, s, o + 48);
  gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, s, o + 52);
  gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, false, s, o + 56);
  gl.vertexAttribPointer(7, 4, gl.SHORT, true, s, o + 60);
  if (this.ext) this.ext.drawElementsInstancedANGLE(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, n);
  else gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
  if (r.info) { r.info.draws++; r.info.tris += n * 2; }
};

/** Give the callback back the program and state r.drawQuads expects. */
Sprites.prototype.done = function (r, was) {
  if (was && was !== r._pg) { r.gl.useProgram(was.p); r._pg = was; }
  r._attribs(3);
};

Sprites.prototype.draw = function (r) { this._flashes(r); this._layers(r, 0); };
Sprites.prototype.drawVm = function (r) { this._layers(r, 2); };

Sprites.LIT = LIT; Sprites.GLOW = GLOW; Sprites.VM = VM; Sprites.VMGLOW = VMGLOW;
Sprites.SOFT = SOFT; Sprites.SOLID = SOLID; Sprites.THIN = THIN; Sprites.FIRE = FIRE; Sprites.RING = RING; Sprites.LENS = LENS; Sprites.WATER = WATER; Sprites.SPARK = SPARK; Sprites.VAPOUR = VAPOUR;
Sprites.glsl = { FRAME: FRAME, GRADE: GRADE, tone: tone, prec: prec, join: J };
Sprites.frameOf = frameOf;
Sprites.dim = dimOf;
Sprites.WORDS = WORDS;                                     // 32-bit words per sprite in S.F: 12 numbers, then bytes and shorts
module.exports = Sprites;
