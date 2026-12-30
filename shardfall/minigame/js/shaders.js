'use strict';
/**
 * All GLSL of the 3D renderer, assembled from chunks. renderer.js compiles what a scene needs.
 *
 *   surface(o, dev)   one program for meshes. o = {
 *       vk   vertex kind: 'R' packed scene mesh, 'N' packed model with node matrices, 'K' skinned, 'O' old vertex-colour mesh, 'C' cloth strip
 *       pass 'M' picture, 'S' simple picture for mirrors and the environment cube, 'D' depth
 *       sh   'std' | 'leaf' | 'cloth' | 'glow' | 'water'
 *       tier 0..2, and the switches lmap, top, macro, planar, paper, wind, still (world space, no matrix),
 *       flow (the picture runs down the mesh), soft (a leaf mask that is blended instead of cut: falling water, stains, fretwork),
 *       many (vk 'N': every slot is a thing of its own and brings its share of the light) }
 *   dev = { highp, lod, turn, few } what the device can do; few = it has only eight texture units, see FEW
 *
 * Light units: the colour a white matte surface shows. Attribute slots, texture units and uniform blocks are the
 * same in every program, so meshes need one vertex array and constants are uploaded as one array per block.
 */

var ATTR = ['aPos', 'aNrm', 'aCol', 'aUV', 'aTan', 'aX', 'aW'];
var UNIT = { tA: 0, tN: 1, tL: 2, tS: 3, tM: 4, tTA: 5, tTN: 6, tShd: 7, tDep: 8, tC: 9, tR: 10, tW: 11 };
/** The same for a device with only eight units: no floor mirror, no bumps in snow, and pictures that no program reads together take turns. */
var FEW = { tA: 0, tN: 1, tL: 2, tS: 3, tM: 4, tTA: 5, tTN: 99, tShd: 7, tDep: 4, tC: 6, tR: 99, tW: 5 };
var MANY = 24;            // things one draw call of the kind `many` can hold, four vectors each
var CUBE_LODS = 5;        // roughness 1 sits this many mip levels down in the environment cube
var ENC = 8;              // mirrors and cubes store sqrt(light * exposure / ENC)

function J(a) { return a.join('\n') + '\n'; }

/* ------------------------------------------------------------------ blocks */

var FRAME = J([
  'uniform vec4 uF[17];',
  '#define EYE uF[0].xyz',
  '#define EXPO uF[0].w',
  '#define SUN uF[1].xyz',
  '#define LMR uF[16].rgb',         // what full white in the light map stands for
  '#define SUNC uF[2].rgb',
  '#define AMBREF uF[2].w',         // brightness of an open spot: reflections fade in darker corners
  '#define FOGC uF[3].rgb',
  '#define FOGD uF[3].w',           // density at the height of the eye
  '#define FOGS uF[4].rgb',
  '#define FOGF uF[4].w',           // height falloff
  '#define TIME uF[5].x',
  '#define OUTA uF[5].y',           // 1 = alpha carries the bloom mask
  '#define FOGM uF[5].w',
  '#define SHP uF[6]',              // moving shadow map: size, 1 / size, strength, bias
  '#define SDP uF[7]',              // still shadow map: the same
  '#define VPI uF[8].xy',           // 1 / viewport
  '#define REFY uF[8].z',           // height of the mirror plane
  '#define REFK uF[8].w',           // mirror strength, 0 = no mirror this frame
  '#define RECT uF[9]',             // macro map: x0, z0, 1 / width, 1 / depth
  '#define GRADE uF[10]',           // saturation, contrast (used here only without post-processing), mirror lod scale
  '#define OMEN uF[10].w',          // sand in the air 0 .. 1, or the ink of an eclipse 0 .. -1
  '#define GTINT uF[11].rgb',
  '#define NOCC uF[11].w',
  '#define BOXA uF[12]',            // room around the cube's capture point, for reflections that stay in place
  '#define BOXB uF[13].xyz',
  '#define CUBEP uF[14].xyz',
  '#define CUBEK uF[14].w',
  '#define SKYC uF[15].rgb'
]);

var MATERIAL = J([
  'uniform vec4 uP[4];',
  '#define TINT uP[0].rgb',
  '#define METAL uP[0].w',
  '#define RSC uP[1].x',
  '#define RBI uP[1].y',
  '#define WET uP[1].z',
  '#define CUT uP[1].w',
  '#define EMIS uP[2].rgb',
  '#define TOPA uP[2].w',
  '#define TOPS uP[3].x',
  '#define TRANS uP[3].y',          // share of the light that passes through
  '#define GEAR uP[3].z',
  '#define TWO uP[3].w'
]);

/** Per object: ambient cube (+X -X +Y -Y +Z -Z) with small values in the spare components, then the draw options. */
var OBJECT = J([
  'uniform vec4 uO[10];',
  '#define SUNV uO[0].w',           // share of the sun this object sees
  '#define GLOSS uO[1].w',
  '#define FLASH uO[2].w',
  '#define FOLD uO[3].w',
  '#define GHOST uO[4].w',
  '#define SEED uO[5].w',
  '#define CTINT uO[6]',            // cosmetic colour, amount
  '#define CMETAL uO[7]',
  '#define CEM uO[8]',              // extra light given off, w = brightness of the material\'s own glow
  '#define RIM uO[9].rgb'           // w = number of lights
]);

var COLOR = J([
  'const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);',
  'vec3 toLin(vec3 c) { return c * (c * (c * 0.305306 + 0.682171) + 0.012523); }',
  // the display curve every part of the game shares (see also untone and the art tools)
  'vec3 tone(vec3 c) {',
  '  vec3 x = min(c * EXPO, vec3(40.0));',
  '  return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(0.454545));',
  '}',
  'vec3 untone(vec3 s) {',
  '  vec3 y = min(pow(s, vec3(2.2)), vec3(0.985));',
  '  vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;',
  '  return (sqrt(b * b + 0.56 * a * y) - b) / (2.0 * a * EXPO);',
  '}',
  // picture out: tone-mapped colour, and in alpha how much the pixel glows (post-processing) or 1
  'vec4 show(vec3 c, float glow) {',
  '  vec3 e = c * EXPO;',
  '  float over = max(max(e.r, e.g), e.b);',
  '  float mask = clamp((over - 1.35) * 0.22 + glow, 0.0, 1.0);',
  '  vec3 s = tone(c);',
  '#ifdef GRADING',
  '  float gl = dot(s, vec3(0.299, 0.587, 0.114));',
  '  s = mix(s, vec3(gl) * vec3(1.05, 1.0, 0.91), clamp((s.b - s.r) * 2.4, 0.0, 0.9));',
  '  s = mix(vec3(gl), s, max(GRADE.x, OMEN < 0.0 ? smoothstep(0.1, 0.3, s.r - max(s.g, s.b)) : 0.0));',
  '  s = ((s - 0.5) * GRADE.y + 0.5) * GTINT;',
  '#endif',
  '  return vec4(s, mix(1.0, mask, OUTA));',
  '}',
  'vec4 store(vec3 c, float a) { return vec4(sqrt(clamp(c * (EXPO / ' + ENC + '.0), 0.0, 1.0)), a); }'
]);

/** Exponential fog that thins out with height, brighter towards the sun. */
var FOG = J([
  'vec4 fogTo(vec3 w) {',
  '  vec3 d = w - EYE;',
  '  float l = length(d), h = d.y * FOGF;',
  '  float k = abs(h) > 0.002 ? (1.0 - exp(-h)) / h : 1.0;',
  '  float s = max(dot(d, SUN) / l, 0.0);',
  '  s *= s; s *= s;',
  '  return vec4(mix(FOGC, FOGS, s * (0.35 + 0.65 * s)), min(1.0 - exp(-FOGD * l * min(k, 24.0)), FOGM));',
  '}'
]);

/* ---------------------------------------------------------------- shadows */

/** taps: 4 = bilinear, 9 / 16 = smooth box two / three texels wide. */
function pcf(fn, tex, par, taps) {
  var c = ['float ' + fn + 'T(vec2 uv, float z) { return step(z, dot(texture2D(' + tex + ', uv), vec4(1.0, 0.00392156863, 1.53787005e-5, 6.03086294e-8))); }',
    'float ' + fn + '(vec3 s, float bias) {',
    '  vec2 e = abs(s.xy - 0.5);',
    '  if (' + par + '.z <= 0.0 || max(e.x, e.y) > 0.495 || s.z > 1.0) return 1.0;',
    '  float z = s.z - bias, t = ' + par + '.y;',
    '  vec2 st = s.xy * ' + par + '.x - 0.5, f = fract(st), b = (floor(st) + 0.5) * t;'];
  var T = fn + 'T';
  if (taps === 4) {
    c.push('  float r = mix(mix(' + T + '(b, z), ' + T + '(b + vec2(t, 0.0), z), f.x), mix(' + T + '(b + vec2(0.0, t), z), ' + T + '(b + vec2(t, t), z), f.x), f.y);');
  } else {
    var n = taps === 9 ? 3 : 4, i, j, row;
    var wx = n === 3 ? 'vec3(1.0 - f.x, 1.0, f.x)' : 'vec4(1.0 - f.x, 1.0, 1.0, f.x)';
    c.push('  vec' + n + ' w = ' + wx + ';', '  float r = 0.0;');
    for (j = 0; j < n; j++) {
      row = [];
      for (i = 0; i < n; i++) row.push(T + '(b + vec2(' + (i - 1) + '.0, ' + (j - 1) + '.0) * t, z)');
      c.push('  r += dot(w, vec' + n + '(' + row.join(', ') + '))' + (j === 0 ? ' * (1.0 - f.y)' : (j === n - 1 ? ' * f.y' : '')) + ';');
    }
    c.push('  r *= ' + (n === 3 ? '0.25' : '0.1111111') + ';');
  }
  // fade towards the border of the map so nothing pops
  c.push('  return mix(1.0, r, ' + par + '.z * clamp((0.495 - max(e.x, e.y)) * 24.0, 0.0, 1.0));', '}');
  return J(c);
}

/* ------------------------------------------------------------------ light */

var BRDF = J([
  // GGX with the visibility and Fresnel terms folded together; the 1 / pi is already in the light units
  // (ordered so that half floats neither underflow nor overflow; looking straight into the light has no direction in between)
  'float ggx(vec3 n, vec3 v, vec3 l, float a) {',
  '  vec3 h = v + l; h /= max(length(h), 0.01);',
  '  float nh = max(dot(n, h), 0.0), lh = max(dot(l, h), 0.0);',
  '  float q = a / max(nh * nh * (a * a - 1.0) + 1.0, 0.0001);',
  '  return min(q / (max(0.1, lh * lh) * (a * 4.0 + 2.0)) * q, 40.0);',
  '}',
  // split-sum environment term as a fitted curve
  'vec3 envF(vec3 f0, float rough, float nv) {',
  '  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);',
  '  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;',
  '  return f0 * (-1.04 * a + r.z) + (1.04 * a + r.w);',
  '}'
]);

function cubeRead(dev) {
  return J([
    'uniform samplerCube tC;',
    'vec3 envAt(vec3 r, float rough) {',
    '  float l = rough * ' + CUBE_LODS + '.0;',
    dev.lod ? '  vec3 c = textureCubeLodEXT(tC, r, l).rgb;' : '  vec3 c = textureCube(tC, r, l).rgb;',
    '  return c * c * CUBEK;',
    '}',
    // bend the direction so that the picture in the cube lines up with the walls of the court
    'vec3 roomDir(vec3 r) {',
    '  vec3 s = step(0.0, r), q = (mix(BOXA.xyz, BOXB, s) - vW) / (r + (s - 0.5) * 0.0002);',
    '  float d = min(min(q.x, q.y), q.z);',
    '  return mix(r, (vW + r * d - CUBEP) * 0.05, BOXA.w * step(0.0, d));',
    '}'
  ]);
}

// dry stone keeps to the picture in the cube: a mirror as blurred as that would show nothing more
var SHINY = '(1.0 - smoothstep(0.38, 0.6, rough))', LEVEL = '(1.0 - smoothstep(0.18, 0.32, abs(vW.y - REFY)))';

/**
 * The mirror. tR holds the scene seen from below the floor and in alpha how far behind the surface each thing is,
 * so a rough or uneven floor blurs a reflection more the farther its object stands from the floor, and stretches it
 * towards the viewer as real wet paving does.
 */
function planarRead(taps, dev) {
  // the level of blur is set outright: bumps in the floor would make the one the hardware picks jump from pixel to pixel
  var read = dev.lod ? 'texture2DLodEXT' : 'texture2D', c = [
    'uniform sampler2D tR;',
    'uniform mat4 uRV;',
    'vec2 mirUV(vec3 p) { vec4 q = uRV * vec4(p, 1.0); return q.xy / max(q.w, 0.01) * 0.5 + 0.5; }',
    'vec4 mirror(vec3 v, vec3 n, float dist, float rough) {',
    // first find out roughly how far the mirrored ray travels
    '  vec3 p = vW, r0 = reflect(-v, vec3(0.0, 1.0, 0.0));',
    '  float a0 = ' + read + '(tR, mirUV(p + r0 * 3.0), 2.0).a;',
    '  float t = min(4.0 * a0 / (1.004 - a0), 60.0);',
    '  float al = rough * rough, cone = t / (t + dist);',
    '  float lod = log2(max(al * cone * GRADE.z, 1.0));',
    // spread the samples along the line of sight: at grazing angles the lobe of a rough surface is long and thin
    '  vec3 along = normalize(vec3(v.x, 0.0, v.z) + vec3(0.0001));',
    '  float sp = al * 0.62;'
  ];
  var i, w, sum = 0, half = (taps - 1) / 2;
  c.push('  vec4 s = vec4(0.0);');
  for (i = -half; i <= half; i++) {
    w = half ? Math.exp(-1.4 * (i / half) * (i / half)) : 1; sum += w;
    c.push('  s += ' + read + '(tR, mirUV(p + reflect(-v, normalize(n + along * (sp * ' + (half ? (i / half).toFixed(3) : '0.0') + '))) * t), lod) * ' + w.toFixed(4) + ';');
  }
  c.push('  s *= ' + (1 / sum).toFixed(5) + ';');
  c.push('  return vec4(s.rgb * s.rgb * CUBEK, 1.0);', '}');
  return J(c);
}

var LIGHTS = J([
  'uniform vec4 uL[8];',          // position, 1 / radius^2; colour, 0 = soft effect light, 1 = lamp (inverse square), 2 = lamp whose matte light is baked
  // gl: share of the glints of baked lamps that no mirror shows already
  'void lamps(vec3 n, vec3 v, float a, vec3 f0, float occ, float gl, inout vec3 df, inout vec3 sp) {',
  '  for (int i = 0; i < 4; i++) {',
  '    if (float(i) >= NLIT) break;',
  '    vec4 lp = uL[i * 2], lc = uL[i * 2 + 1];',
  '    vec3 d = lp.xyz - vW;',
  '    float d2 = dot(d, d), w = max(1.0 - d2 * lp.w, 0.0);',
  '    vec3 l = d * inversesqrt(d2 + 0.0001);',
  '    float nl = dot(n, l);',
  '    float k = w * w / mix(1.0, d2 + 0.05, min(lc.w, 1.0));',
  '    if (lc.w < 1.5) df += lc.rgb * (k * (max(nl, 0.0) * 0.9 + 0.1 * occ));',
  '#ifndef LOWT',
  '    sp += f0 * lc.rgb * (k * max(nl, 0.0) * min(ggx(n, v, l, max(a, 0.09)), 12.0) * (lc.w < 1.5 ? 1.0 : gl));',
  '#endif',
  '  }',
  '}'
]);

/* ----------------------------------------------------------------- vertex */

/** Wind: gusts wander through the court; e = 0 fixed .. 1 free tip. */
var WIND = J([
  'uniform vec4 uWind;',           // direction * metres, time
  // up to four pushes: centre, 1 / radius^2 (negative: outwards from the centre, x = metres) | metres, phase of the wave (negative: held)
  'uniform vec4 uPk[8];',
  'vec3 push(vec3 p) {',
  '  vec3 o = vec3(0.0);',
  '  for (int i = 0; i < 4; i++) {',
  '    vec4 a = uPk[i * 2], b = uPk[i * 2 + 1];',
  '    vec3 d = p - a.xyz;',
  '    float l = length(d), out1 = step(a.w, 0.0), w = b.w < 0.0 ? 1.0 : sin(max(b.w - l * mix(4.0, 0.6, out1), 0.0));',
  '    o += mix(b.xyz, d * (b.x / (l + 0.25)), out1) * (exp(-l * l * abs(a.w)) * w);',
  '  }',
  '  return o;',
  '}',
  'vec3 sway(vec3 p, vec3 n, float e) {',
  '  float t = uWind.w, gust = 0.62 + 0.38 * sin(t * 0.61 + dot(p.xz, vec2(0.13, 0.19))) * sin(t * 0.23 + p.x * 0.07);',
  '#ifdef CLOTH',
  // cloth hangs downwind of its rail and ripples across its face
  '  float ph = dot(p, vec3(1.9, 1.35, 1.6));',
  '  float r = sin(ph - t * 2.6) * 0.55 + sin(ph * 2.3 - t * 4.1 + p.y * 3.0) * 0.25 + sin(ph * 0.45 - t * 1.1) * 0.5;',
  '  vec3 o = (uWind.xyz * (0.45 + 0.4 * sin(t * 0.9 + p.x * 0.4 + p.z * 0.3)) + n * (length(uWind.xyz) * 0.42 * r)) * (gust * e);',
  '#else',
  '  float ph = dot(p, vec3(0.45, 0.2, 0.38));',
  '  float a = sin(t * 1.5 + ph) + 0.4 * sin(t * 3.3 + ph * 2.7);',
  '  vec3 f = sin(vec3(t * 7.3, t * 8.9, t * 6.1) + p.zxy * vec3(9.0, 7.0, 11.0));',
  '  vec3 o = (uWind.xyz * (0.35 + 0.5 * a) + f * (length(uWind.xyz) * 0.16)) * (gust * e);',
  '#endif',
  '  return uPk[0].w == 0.0 ? o : o + push(p) * e;',
  '}'
]);

function surfaceVS(o) {
  var K = o.vk, M = o.pass === 'M', D = o.pass === 'D';
  var uv = K !== 'O' && (!D || o.sh === 'leaf');
  var c = ['precision highp float;', 'attribute vec4 aPos;'];
  if (!D || o.sh === 'cloth') c.push('attribute vec3 aNrm;');
  if (!D) c.push('attribute vec4 aCol;', 'varying vec3 vW;', 'varying vec3 vN;', 'varying vec4 vC;');
  if (uv) c.push('attribute vec2 aUV;', 'uniform vec4 uUQ;', 'varying vec4 vUV;');
  if (o.flow) c.push('uniform float uFlow;');
  if (o.nmap) c.push('attribute vec4 aTan;', 'varying vec4 vT;');
  if (o.lmap && !D) c.push('attribute vec2 aX;');
  if (K === 'O' && !D) c.push('attribute vec4 aX;', 'varying vec4 vB;');
  if (K === 'N') c.push('attribute vec4 aX;', 'uniform vec4 uB[' + (o.many ? MANY * 4 : 87) + '];');
  if (o.many) c.push('varying vec3 vK;');
  if (K === 'K') c.push('attribute vec4 aX;', 'attribute vec4 aW;', 'uniform vec4 uB[87];');
  c.push('uniform mat4 uVP;');
  if (!o.still) c.push('uniform mat4 uM;');
  if (K === 'R' || K === 'K') c.push('uniform vec4 uQ;');
  if (o.dynShadow) c.push('uniform mat4 uLV;', 'varying vec3 vS;');
  if (o.sdep) c.push('uniform mat4 uSV;', 'varying vec3 vD;');
  if (o.dynShadow || o.sdep) c.push('uniform vec4 uSN;');        // direction to the sun, metres to move along the normal
  if (o.vfog) c.push(FRAMEV);
  if (o.wind) c.push(o.sh === 'cloth' ? '#define CLOTH' : '', WIND);
  c.push('void main() {');
  // position in model space
  if (K === 'R' || K === 'K') c.push('  vec3 p = aPos.xyz * uQ.w + uQ.xyz;'); else c.push('  vec3 p = aPos.xyz;');
  if (!D || o.sh === 'cloth') c.push('  vec3 n = aNrm;');
  if (o.nmap) c.push(K === 'C' ? '  vec3 t = normalize(vec3(n.z, 0.0, -n.x) + vec3(0.0001));' : '  vec3 t = aTan.xyz;');
  if (K === 'N') {
    c.push('  int j = int(aX.x + 0.5) * ' + (o.many ? 4 : 3) + ';', '  vec4 b0 = uB[j], b1 = uB[j + 1], b2 = uB[j + 2];');
    if (o.many) c.push('  vK = uB[j + 3].xyz;');
  } else if (K === 'K') {
    c.push('  ivec4 j = ivec4(aX + 0.5) * 3;',
      '  vec4 b0 = uB[j.x] * aW.x + uB[j.y] * aW.y + uB[j.z] * aW.z + uB[j.w] * aW.w;',
      '  vec4 b1 = uB[j.x + 1] * aW.x + uB[j.y + 1] * aW.y + uB[j.z + 1] * aW.z + uB[j.w + 1] * aW.w;',
      '  vec4 b2 = uB[j.x + 2] * aW.x + uB[j.y + 2] * aW.y + uB[j.z + 2] * aW.z + uB[j.w + 2] * aW.w;');
  }
  if (K === 'N' || K === 'K') {
    c.push('  vec4 p4 = vec4(p, 1.0);', '  p = vec3(dot(b0, p4), dot(b1, p4), dot(b2, p4));');
    if (!D || o.sh === 'cloth') c.push('  n = normalize(vec3(dot(b0.xyz, n), dot(b1.xyz, n), dot(b2.xyz, n)) + vec3(0.0, 0.000001, 0.0));');
    if (o.nmap && K !== 'C') c.push('  t = vec3(dot(b0.xyz, t), dot(b1.xyz, t), dot(b2.xyz, t));');
  }
  c.push(o.still ? '  vec3 w = p;' : '  vec3 w = (uM * vec4(p, 1.0)).xyz;');
  if (!D || o.sh === 'cloth') c.push(o.still ? '  n = normalize(n);' : '  n = normalize((uM * vec4(n, 0.0)).xyz);');
  if (o.nmap) c.push(o.still ? '  t = normalize(t);' : '  t = normalize((uM * vec4(t, 0.0)).xyz);');
  // the baked mask knows only the side the mesh faces: remember where the sun stands on the other one
  if (o.far) c.push('  float fs = step(dot(n, ' + (o.vfog ? 'uFV[3].xyz' : 'uSN.xyz') + '), 0.0)' + (o.sdep ? ';' : ' * uUQ.w;'));
  if (o.wind) {
    c.push(K === 'R' ? '  float e = aPos.w * 1.5259e-5;' : '  float e = 0.0;');
    if (o.sh === 'cloth') {
      c.push('  vec3 o = sway(w, n, e);');
      // the ripples must shade: rebuild the normal from two displaced neighbours
      if (!D) {
        c.push('  vec3 ta = normalize(cross(n, vec3(0.31, 0.93, 0.19)) + vec3(0.0001)), tb = cross(n, ta);',
          '  vec3 da = ta + (sway(w + ta * 0.06, n, e) - o) / 0.06, db = tb + (sway(w + tb * 0.06, n, e) - o) / 0.06;',
          '  n = normalize(cross(da, db));');
      }
      c.push('  w += o;');
    } else c.push('  w += sway(w, vec3(0.0), e);');
  }
  c.push('  gl_Position = uVP * vec4(w, 1.0);');
  // joints of a paved floor (scene.js): dark grooves up close, one with the slab where they are thinner than a pixel
  var joint = o.macro && !D && !o.wind;
  if (joint) c.push('  float jd = aPos.w * 1.5259e-5, jf = smoothstep(4.0, 14.0, gl_Position.w);', '  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), step(1.0, aPos.w) * jf));');
  if (uv) c.push(K === 'C' ? '  vUV = vec4(aUV, 0.0, 0.0);' : '  vUV = vec4(aUV * uUQ.x + uUQ.yz, ' + (o.lmap && !D ? 'aX' : '0.0, 0.0') + ');');
  if (o.flow) c.push('  vUV.y -= uFlow;');
  if (!D) {
    c.push('  vW = w;', '  vN = n;', K === 'C' ? '  vC = vec4(1.0);' : (o.far ? '  vC = vec4(aCol.rgb, fs);' : '  vC = aCol;'));
    if (joint) c.push('  vC.rgb *= 1.0 - jd * (0.45 - 0.35 * jf);');
    if (K === 'O') c.push('  vB = aX;');
    if (o.nmap) c.push(K === 'C' ? '  vT = vec4(t, 1.0);' : '  vT = vec4(t, aTan.w);');
  }
  if (o.dynShadow || o.sdep) c.push('  vec3 ws = w + n * (uSN.w * (1.15 - max(dot(n, uSN.xyz), 0.0)))' + (o.sh === 'leaf' || o.sh === 'cloth' ? ' + uSN.xyz * 0.07' : '') + ';');
  if (o.dynShadow) c.push('  vS = (uLV * vec4(ws, 1.0)).xyz;');
  if (o.sdep) c.push('  vD = (uSV * vec4(ws, 1.0)).xyz;');
  if (o.vfog) c.push('  vF = fogV(w);');
  c.push('}');
  return J(c);
}

/** Tier 0 works out the fog per vertex: weak fragment units have no precision to spare for it. */
var FRAMEV = J([
  'uniform vec4 uFV[5];',          // eye; fog colour, density; sun-side colour, falloff; sun direction, limit
  'varying vec4 vF;',
  'vec4 fogV(vec3 w) {',
  '  vec3 d = w - uFV[0].xyz;',
  '  float l = length(d), h = d.y * uFV[2].w, k = abs(h) > 0.002 ? (1.0 - exp(-h)) / h : 1.0;',
  '  float s = max(dot(d, uFV[3].xyz) / l, 0.0);',
  '  s *= s; s *= s;',
  '  return vec4(mix(uFV[1].rgb, uFV[2].rgb, s * (0.35 + 0.65 * s)), min(1.0 - exp(-uFV[1].w * l * min(k, 24.0)), uFV[3].w));',
  '}'
]);

/* --------------------------------------------------------------- fragment */

function head(o, dev) {
  return (dev.lod && !o.nolod ? '#extension GL_EXT_shader_texture_lod : enable\n' : '') + (o.turn ? '#extension GL_OES_standard_derivatives : enable\n' : '') +
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\nprecision highp sampler2D;\n#else\nprecision mediump float;\n#endif\n';
}

/** Direction to the eye and distance. In half floats the square of a far mountain's distance does not fit: count in units of 8 m. */
function view(dev) {
  return dev.highp ? '  vec3 V = EYE - vW;\n  float dist = length(V);\n  V /= dist;' :
    '  vec3 V = (EYE - vW) * 0.125;\n  float dist = max(length(V), 0.008);\n  V /= dist;\n  dist *= 8.0;';
}

var DEPTH_OUT = J([
  'void depthOut() {',
  '  vec4 e = fract(gl_FragCoord.z * vec4(1.0, 255.0, 65025.0, 16581375.0));',
  '  gl_FragColor = e - e.yzww * vec4(0.00392156863, 0.00392156863, 0.00392156863, 0.0);',
  '}'
]);

function depthFS(o, dev) {
  var c = [head({ nolod: 1 }, dev), DEPTH_OUT];
  if (o.sh === 'leaf') c.push(MATERIAL, 'uniform sampler2D tN;', 'varying vec4 vUV;', 'void main() { if (texture2D(tN, vUV.xy).r < CUT * 0.9) discard; depthOut(); }');
  else c.push('void main() { depthOut(); }');
  return J(c);
}

/** Old vertex-colour meshes: turn their display colours into light and give them a plain material. */
var OLD_SURFACE = J([
  '  float glow = step(0.75, vC.a), tile = step(0.25, vC.a) * (1.0 - glow);',
  '  vec3 base = toLin(vC.rgb);',
  '  if (tile > 0.5) {',
  '    vec3 g = abs(fract(vW * 0.5) - 0.5), w3 = 1.0 - abs(vN);',
  '    float line = max(max(smoothstep(0.47, 0.5, g.x) * w3.x, smoothstep(0.47, 0.5, g.y) * w3.y), smoothstep(0.47, 0.5, g.z) * w3.z);',
  '    base *= 1.0 - 0.35 * line;',
  '  }',
  '  float rough = 0.62 - 0.12 * tile, metal = 0.0, ao = vB.a;',
  '  vec3 em = base * (glow * 2.2);',
  '  vec3 N = normalize(vN), Ng = N;'
]);

function surfaceFS(o, dev) {
  var M = o.pass === 'M', T = o.tier, K = o.vk, dyn = !o.lmap, leaf = o.sh === 'leaf', cloth = o.sh === 'cloth', glow = o.sh === 'glow';
  var c = [head(o, dev)];
  if (T === 0) c.push('#define LOWT');
  if (o.grading) c.push('#define GRADING');
  c.push('varying vec3 vW;', 'varying vec3 vN;', 'varying vec4 vC;');
  if (K !== 'O') c.push('varying vec4 vUV;', 'uniform sampler2D tA;'); else c.push('varying vec4 vB;');
  if (o.nmap) c.push('varying vec4 vT;');
  if (o.many) c.push('varying vec3 vK;');                 // brightness of the light around this thing, of its lamp, share of the sun
  if (o.nmap || leaf) c.push('uniform sampler2D tN;');
  if (o.vfog) c.push('varying vec4 vF;');
  c.push(FRAME, MATERIAL, COLOR);
  if (!o.vfog) c.push(FOG);
  if (o.lmap) c.push('uniform sampler2D tL;', 'uniform sampler2D tS;');
  if (dyn) c.push(OBJECT);
  c.push('#define NLIT ' + (dyn ? 'uO[9].w' : 'uF[5].z'));
  if (o.macro) c.push('uniform sampler2D tM;');
  if (o.top) c.push('uniform sampler2D tTA;');
  if (o.tnmap) c.push('uniform sampler2D tTN;');
  if (o.dynShadow) c.push('varying vec3 vS;', 'uniform sampler2D tShd;', pcf('moving', 'tShd', 'SHP', T === 0 ? 4 : (T === 1 ? 9 : 16)));
  if (o.sdep) c.push('varying vec3 vD;', 'uniform sampler2D tDep;', pcf('still', 'tDep', 'SDP', T === 2 ? 9 : 4));
  if (M && !glow) c.push(BRDF);
  if (o.cube) c.push(cubeRead(dev));
  if (o.planar) c.push(planarRead(T === 2 ? 5 : 3, dev));
  if (o.lights) c.push(LIGHTS);
  if (o.occ) c.push('uniform vec4 uOc[4];');
  c.push('float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }');

  c.push('void main() {', view(dev));

  /* ---- material ---- */
  if (K === 'O') c.push(OLD_SURFACE);
  else {
    if (leaf) {
      // far away the mask averages out below the threshold: widen it with distance so trees do not thin out
      c.push('  vec4 lf = texture2D(tN, vUV.xy);', o.soft ? '  float cv = smoothstep(CUT - 0.3, CUT + 0.3, lf.r);\n  if (cv < 0.01) discard;' :
        '  if (lf.r * (1.0 + min(dist * 0.03, 0.7)) < CUT) discard;');
    }
    c.push('  vec4 ta = texture2D(tA, vUV.xy);', '  vec3 base = toLin(ta.rgb) * TINT;', '  vec3 Ng = normalize(vN);');
    if (cloth || (dyn && !leaf)) c.push('  if (TWO > 0.5 && dot(Ng, V) < 0.0) Ng = -Ng;');
    if (dyn) {
      c.push('  base *= mix(vC.rgb * vC.rgb, vec3(1.0), GEAR);',
        '  float ao = mix(1.0, vC.r, GEAR), metal = METAL * mix(1.0, vC.g, GEAR);',
        '  vec3 em = EMIS * (mix(1.0, vC.a, GEAR)' + (o.many ? ' * vK.y' : '') + ');');
    } else c.push('  base *= vC.rgb * vC.rgb;', '  float ao = 1.0, metal = METAL;', '  vec3 em = EMIS;');
    if (o.nmap) {
      c.push('  vec3 tn = texture2D(tN, vUV.xy).xyz;', '  vec2 nx = tn.xy * 2.0 - 1.0;',
        '  vec3 N = normalize(vT.xyz * nx.x + cross(Ng, vT.xyz) * (nx.y * vT.w) + Ng * sqrt(max(1.0 - dot(nx, nx), 0.06)));',
        '  float rough = tn.z * RSC + RBI;');
    } else if (leaf) c.push('  vec3 N = Ng;', '  float rough = lf.b * RSC + RBI;');
    else c.push('  vec3 N = Ng;', '  float rough = RSC * 0.6 + RBI;');
  }
  if (dyn && K !== 'O') {
    // cosmetics: the chosen colour replaces the hue, the texture keeps its light and dark
    c.push('  float lb = dot(base, LUM), mk = vC.b * GEAR;',
      '  base = mix(base, CTINT.rgb * clamp(lb * 3.5 + 0.45, 0.35, 1.25), mk * CTINT.w * (1.0 - metal));',
      '  base = mix(base, CMETAL.rgb * clamp(lb * 1.1 + 0.45, 0.35, 1.3), mk * CMETAL.w * metal);',
      '  em = em * CEM.w + CEM.rgb * mix(1.0, vC.a, GEAR);',
      '  rough = clamp(rough - GLOSS * 0.35, 0.05, 1.0);');
  } else if (dyn) c.push('  base = mix(base, base * CTINT.rgb, CTINT.w);', '  rough = clamp(rough - GLOSS * 0.35, 0.05, 1.0);');

  /* ---- paper: folding away, or a translucent paper double ---- */
  if (o.paper) {
    c.push(K === 'O' ? '  vec2 pc = vW.xy * 14.0 + vW.z * 5.0;' : '  vec2 pc = vUV.xy * 22.0;',
      '  float ph = hash(floor(pc) + SEED), pk = FOLD * 1.25 - ph;',
      '  if (pk > 0.0 && FOLD > 0.0) discard;',
      '  vec2 pe = abs(fract(pc) - 0.5);',
      '  float edge = smoothstep(-0.3, -0.02, pk) * step(0.001, FOLD);',
      '  float sheet = max(edge, 1.0 - GHOST);',
      '  vec3 paper = vec3(0.86, 0.72, 0.46) * (0.55 + 0.9 * dot(sqrt(base), LUM));',
      '  base = mix(base, paper, sheet);',
      '  metal *= 1.0 - sheet;',
      '  rough = mix(rough, 0.8, sheet);',
      '  em += vec3(0.95, 0.5, 0.13) * (sheet * 0.3 + smoothstep(0.4, 0.5, max(pe.x, pe.y)) * sheet * 0.35);');
  }

  /* ---- court floor: puddles, drifts and dirt from the macro map ---- */
  if (o.macro || o.top) {
    // how high this bit of the stone stands above its surroundings: joints and hollows fill first
    c.push(M ? '  float hb = clamp(0.5 + (ta.g - texture2D(tA, vUV.xy, 4.0).g) * 2.4, 0.0, 1.0);' : '  float hb = 0.5;');
  }
  if (o.macro) {
    c.push('  vec2 mu = (vW.xz - RECT.xy) * RECT.zw, mq = abs(mu - 0.5);',
      '  vec3 mc = texture2D(tM, mu).rgb * step(max(mq.x, mq.y), 0.5);',
      '  base *= mix(vec3(1.0), vec3(0.6, 0.62, 0.45), mc.b * mix(0.62, 0.12, hb));');
  }
  if (o.top) {
    c.push('  float cov = ' + (o.macro ? 'max(vC.a, mc.g)' : 'vC.a') + ' * TOPA * clamp((Ng.y * 0.8 + N.y * 0.2) * 2.2 - 0.9, 0.0, 1.0);');
    // laid out in the world, so a drift runs on across the joints of the paving (s = 1: two metres per tile)
    c.push('  vec2 tu = vW.xz * (TOPS * 0.5);', '  vec3 t2 = toLin(texture2D(tTA, tu).rgb);');
    if (o.tnmap) {
      c.push('  vec3 n2 = texture2D(tTN, tu).xyz;', '  vec2 q2 = n2.xy * 2.0 - 1.0;',
        '  float kt = smoothstep(0.38, 0.62, cov + ((0.5 - hb) * 1.1 + (q2.x + q2.y) * 0.25) * (1.0 - abs(cov * 2.0 - 1.0)));',
        '  vec3 Nt = normalize(vec3(q2.x, 0.0, -q2.y) * 0.9 + Ng);');
      // the rim of a drift is a slope: light it from how the cover changes towards the sun
      if (o.macro) c.push('  float g1 = texture2D(tM, mu + normalize(SUN.xz + vec2(0.0001)) * RECT.zw * 0.07).g;',
        '  Nt = normalize(Nt + vec3(SUN.x, 0.0, SUN.z) * clamp((mc.g - g1) * 2.2, -0.7, 0.7) * (1.0 - cov * 0.5));');
      c.push('  N = normalize(mix(N, Nt, kt));', '  rough = mix(rough, 0.45 + n2.z * 0.5, kt);');
    } else c.push('  float kt = smoothstep(0.38, 0.62, cov + (0.5 - hb) * (1.0 - abs(cov * 2.0 - 1.0)));', '  rough = mix(rough, 0.8, kt);' + (o.nmap ? ' N = normalize(mix(N, Ng, kt));' : ''));
    // melting edge: the stone right beside the snow is wet and shaded. A floor that is never wet has dry sand on it: no such edge
    c.push('  base *= 1.0 - ' + (o.macro ? 'mix(0.08, 0.45, smoothstep(0.05, 0.5, WET))' : '0.45') + ' * smoothstep(0.12, 0.42, cov) * (1.0 - kt);', '  base = mix(base, t2, kt);', '  metal *= 1.0 - kt;');
  }
  if (o.macro) {
    c.push('  float wet = mc.r * WET * smoothstep(0.55, 0.9, Ng.y)' + (o.top ? ' * (1.0 - kt)' : '') + ';',
      '  float damp = smoothstep(0.03, 0.45, wet), pool = smoothstep(0.52, 0.7, wet + (0.5 - hb) * 0.35);',
      '  base *= mix(1.0, 0.55, damp);',
      '  rough = mix(mix(rough, clamp(rough * 0.42, 0.12, 0.34), damp), 0.055, pool);',
      '  N = normalize(mix(N, Ng, max(pool * 0.985, damp * 0.45)));');
  }

  /* ---- light ---- */
  if (glow) {
    c.push('  vec3 col = base * 0.25 + em * (K_GLOW);'.replace('(K_GLOW)', K === 'O' ? '1.0' : 'mix(vec3(1.0), ta.rgb, 0.5)'));
  } else {
    if (o.lmap) {
      c.push('  vec3 lt = texture2D(tL, vUV.zw).rgb;',
        T === 0 ? '  vec3 amb = lt * lt * (0.74 + 0.26 * lt) * LMR;' : '  vec3 amb = pow(lt, vec3(2.2)) * LMR;',
        '  float occ = clamp(dot(amb, LUM) / AMBREF, 0.08, 1.0);',
        // leaf cards were measured lying flat; a hanging leaf sees half the sky, a thin one from both sides
        leaf ? '  amb *= 0.56 + 0.44 * N.y * (1.0 - 2.0 * TRANS);' : '  amb *= clamp((0.5 + 0.5 * N.y) / (0.501 + 0.5 * Ng.y), 0.6, 1.4);',
        '  float sv = texture2D(tS, vUV.zw).r;');
    } else {
      c.push('  vec3 n3 = N * N, s3 = step(0.0, N);',
        '  vec3 amb = n3.x * mix(uO[1].rgb, uO[0].rgb, s3.x) + n3.y * mix(uO[3].rgb, uO[2].rgb, s3.y) + n3.z * mix(uO[5].rgb, uO[4].rgb, s3.z);',
        '  float occ = ao, sv = SUNV' + (o.many ? ' * vK.z' : '') + ';',
        '  amb *= ao' + (o.many ? ' * vK.x' : '') + ';');
      if (K === 'O') c.push('  amb += vB.rgb * vB.rgb * 1.6;');
    }
    if (o.occ) {
      // people darken the ground they stand on, also where the sun does not reach
      c.push('  if (NOCC > 0.5) {', '    float oc = 1.0;', '    for (int i = 0; i < 4; i++) {',
        '      if (float(i) >= NOCC) break;', '      vec3 od = uOc[i].xyz - vW;', '      float o2 = dot(od, od) + 0.02;',
        '      oc *= 1.0 - min(uOc[i].w / o2, 0.8) * max(dot(N, od) * inversesqrt(o2) * 0.85 + 0.15, 0.0);', '    }',
        '    amb *= oc; occ *= oc;', '  }');
    }
    c.push('  float nl = dot(N, SUN);');
    if (o.far) c.push(o.sdep ? '  if (vC.a > 0.004) sv = max(sv, vC.a * still(vD, SDP.w * 2.0));' : '  sv = max(sv, vC.a);');
    if (o.sdep || o.dynShadow) {
      c.push('  if (sv * abs(nl) > 0.003) {');
      if (o.sdep && !o.far) c.push('    sv *= still(vD, SDP.w * (2.0 - clamp(nl, 0.0, 1.0)));');
      if (o.dynShadow) c.push('    sv *= moving(vS, SHP.w * (2.0 - clamp(nl, 0.0, 1.0)));');
      c.push('  }');
    }
    var thin = leaf || cloth;
    c.push('  vec3 sun = SUNC * sv;', '  vec3 df = amb + sun * ' + (thin ? '(max(nl, 0.0) * (1.0 - TRANS))' : 'max(nl, 0.0)') + ';');
    if (leaf) c.push('  df += sun * (max(-nl, 0.0) * TRANS);');
    if (cloth) {
      // brighter when looking through the cloth towards the sun, and richer in colour than the light it reflects
      c.push('  df += sun * (max(-nl, 0.0) * TRANS * (0.85 + 1.1 * pow(max(dot(-V, SUN), 0.0), 4.0))) * mix(vec3(1.0), sqrt(base / (dot(base, LUM) + 0.02)), 0.5);');
    }
    if (M) {
      c.push('  vec3 f0 = mix(vec3(0.04), base, metal);', '  base *= 1.0 - metal;', '  rough = clamp(rough, 0.045, 1.0);');
      // edges thinner than a pixel would sparkle: widen the highlight by how fast the surface turns from pixel to pixel
      if (o.turn) c.push('  vec3 tx = dFdx(N), ty = dFdy(N);', '  rough *= rough;', '  rough = sqrt(sqrt(min(rough * rough + min(0.32 * (dot(tx, tx) + dot(ty, ty)), 0.18), 1.0)));');
      c.push(
        '  float al = max(rough * rough, 0.003), nv = clamp(abs(dot(N, V)), 0.02, 1.0);',
        '  vec3 sp = f0 * sun * (max(nl, 0.0) * ggx(N, V, SUN, max(al, 0.0035)));');
      if (o.planar) c.push('  float mk = REFK * ' + SHINY + ' * ' + LEVEL + ' * smoothstep(0.7, 0.93, Ng.y);');
      if (o.lights) c.push('  if (NLIT > 0.5) lamps(N, V, al, f0, occ, ' + (o.planar ? '1.0 - 0.65 * mk' : '1.0') + ', df, sp);');
      if (o.cube) {
        c.push('  vec3 R = reflect(-V, N);',
          '  vec3 env = envAt(' + (o.lmap ? 'roomDir(R)' : 'R') + ', rough);',
          // the picture was taken in the middle of the court: add what this place has more of (gold beside a lantern)
          dyn ? '  env += max(amb - envAt(R, 1.0), 0.0) * 0.75;' : '',
          '  env *= mix(occ, 1.0, ' + (o.lmap ? '0.12' : '0.25') + ');');
        if (o.planar) {
          c.push('  if (mk > 0.004) env = mix(env, mirror(V, N, dist, rough).rgb, mk);');
        }
        c.push('  sp += env * envF(f0, rough, nv);');
      } else c.push('  sp += (amb * 0.7 + SKYC * 0.3) * occ * envF(f0, rough, nv);');
      if (cloth) c.push('  sp += sqrt(base) * df * (pow(1.0 - nv, 4.0) * 0.22);');
      c.push('  vec3 col = base * df + sp + em;');
      // light around a figure. Far away the outline is thinner than a pixel, so there the light reaches further in and is stronger: who stands
      // before a dark wall, or before cloth of his own colour, stays a figure
      if (dyn) c.push('  float af = clamp((dist - 9.0) * 0.11, 0.0, 1.0);', '  col += RIM * (pow(1.0 - nv, mix(3.0, 1.15, af)) * (1.0 + 0.8 * af));');
    } else {
      // mirrors and cubes: matte light only, and metals as if they reflected the open sky
      c.push('  vec3 col = base * (df * (1.0 - metal) + amb * metal) + em;');
    }
    if (dyn) c.push('  col = mix(col, vec3(1.15, 0.98, 0.8) / EXPO, FLASH * 0.75);');
  }

  /* ---- air ---- */
  c.push(o.vfog ? '  vec4 fg = vF;' : '  vec4 fg = fogTo(vW);', '  col = mix(col, fg.rgb, fg.a);');
  if (M) {
    c.push('  float gl = ' + (glow ? '0.35 * (1.0 - fg.a)' : '0.0') + ';');
    c.push('  gl_FragColor = show(col, gl);');
    if (o.soft) c.push('  gl_FragColor.a = cv;');
    if (o.paper) c.push('  if (GHOST < 1.0) gl_FragColor.a = GHOST * (0.45 + 0.55 * pow(1.0 - nv, 1.5) + 0.3 * edge);');
  } else {
    // alpha: distance from the mirror to what it shows
    c.push('  float up = vW.y - EYE.y, s = clamp((REFY - EYE.y) / max(up, 0.001), 0.0, 1.0), rt = dist * (1.0 - s);',
      '  gl_FragColor = store(col, rt / (rt + 4.0));');
  }
  c.push('}');
  return J(c);
}

/* ------------------------------------------------------------------ water */

function waterFS(o, dev) {
  var T = o.tier, c = [head(o, dev)];
  if (T === 0) c.push('#define LOWT');
  if (o.grading) c.push('#define GRADING');
  c.push('varying vec3 vW;', 'varying vec3 vN;', 'varying vec4 vC;', 'varying vec4 vUV;');
  if (o.vfog) c.push('varying vec4 vF;');
  c.push(FRAME, MATERIAL, COLOR);
  if (!o.vfog) c.push(FOG);
  if (o.lmap) c.push('uniform sampler2D tL;', 'uniform sampler2D tS;');
  c.push('uniform sampler2D tW;', 'uniform sampler2D tDep;',         // tDep here: seen from above, R depth of the bed, G share of the sun
    'uniform vec4 uW[4];',                                           // flow x, z; bed map rect; colour, absorption; skylight here
    BRDF);
  if (o.dynShadow) c.push('varying vec3 vS;', 'uniform sampler2D tShd;', pcf('moving', 'tShd', 'SHP', 4));
  if (o.cube) c.push(cubeRead(dev));
  if (o.planar) c.push(planarRead(1, dev));
  if (o.lights) c.push('#define NLIT uF[5].z', LIGHTS);
  c.push('void main() {', view(dev),
    // two layers of ripples drift with the current at different speeds and scales
    '  vec2 fl = uW[0].xy * TIME;',
    '  vec4 a = texture2D(tW, (vW.xz - fl) * 0.42), b = texture2D(tW, vec2(vW.z, -vW.x) * 0.17 + vec2(-fl.y, fl.x) * 0.11 + 0.37);',
    '  vec2 w1 = a.xy - 0.5, w2 = b.xy - 0.5;',
    '  float calm = 1.0 / (1.0 + dist * 0.05), rush = 0.1 + min(length(uW[0].xy), 1.5) * 0.16;',
    '  vec3 N = normalize(vec3((w1.x * 0.8 + w2.y * 1.1) * rush * calm, 1.0, (w1.y * 0.8 - w2.x * 1.1) * rush * calm));',
    '  vec2 bu = (vW.xz - uW[1].xy) * uW[1].zw;',
    '  vec2 bd = texture2D(tDep, bu).rg;', '  float deep = bd.r * 1.5;',
    '  float nv = clamp(dot(N, V), 0.02, 1.0), fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0);');
  if (o.lmap) c.push('  vec3 lt = texture2D(tL, vUV.zw).rgb;', '  vec3 amb = pow(lt, vec3(2.2)) * LMR;', '  float sv = texture2D(tS, vUV.zw).r;');
  else c.push('  vec3 amb = uW[3].rgb;', '  float sv = bd.g;');
  if (o.dynShadow) c.push('  sv *= moving(vS, SHP.w);');
  c.push('  vec3 sun = SUNC * sv;', '  vec3 df = amb + sun * max(SUN.y, 0.0), sp = sun * (max(dot(N, SUN), 0.0) * 0.02 * ggx(N, V, SUN, 0.02));');
  if (o.lights) c.push('  if (NLIT > 0.5) lamps(N, V, 0.04, vec3(0.02), 1.0, ' + (o.planar ? '1.0 - REFK' : '1.0') + ', df, sp);');
  if (o.cube) {
    c.push('  vec3 R = reflect(-V, N);', '  R.y = abs(R.y);', '  vec3 env = envAt(roomDir(R), 0.05);');
    if (o.planar) c.push('  float mk = REFK * ' + LEVEL + ';', '  if (mk > 0.004) env = mix(env, mirror(V, N, dist, 0.1).rgb, mk);');
  } else {
    // no picture of the surroundings here: haze low over the water, sky above; lamps close by are no sky
    c.push('  vec3 env = min(uW[3].rgb, SKYC) * mix(FOGC / max(SKYC, vec3(0.002)), vec3(1.0), clamp((2.0 * dot(N, V) * N.y - V.y) * 1.6, 0.0, 1.0));');
  }
  // what the water itself shows: its own colour grows with the length of the path through it
  c.push('  float path = deep / max(V.y, 0.22), T3 = exp(-path * uW[2].w);',
    '  vec3 body = uW[2].rgb * df * (1.0 - T3);',
    // foam gathers where it is shallow and in the lee of ripples
    '  float speed = length(uW[0].xy), fm = (1.0 - smoothstep(0.0, 0.1, deep - (a.w - 0.45) * 0.14)) * smoothstep(0.45, 0.8, a.w * 0.6 + b.w * 0.5) * (0.25 + 0.75 * smoothstep(0.3, 1.2, speed));',
    '  fm = clamp(fm + smoothstep(0.8, 1.02, a.w * 0.6 + b.w * 0.5) * smoothstep(0.5, 1.5, speed) * 0.6, 0.0, 0.85);',
    '  float caus = pow(clamp(1.0 - abs(a.z - b.z) * 2.6, 0.0, 1.0), 6.0) * T3;',
    '  float op = 1.0 - (1.0 - fr) * T3;',
    '  vec3 col = env * fr + sp + body + sun * (caus * 0.10);',
    '  op = max(op, fm);',
    '  col = mix(col / max(op, 0.05), df * 0.82, fm);',
    o.vfog ? '  vec4 fg = vF;' : '  vec4 fg = fogTo(vW);',
    '  col = mix(col, fg.rgb, fg.a);',
    '  vec4 s = show(col, 0.0);',
    '  gl_FragColor = vec4(s.rgb, clamp(op, 0.0, 1.0));',
    '}');
  return J(c);
}

/* -------------------------------------------------------------- composing */

/** Fill in what a combination implies; returns the full option set (also used for the cache key). */
function plan(o, dev) {
  var M = o.pass === 'M', T = o.tier, q = {}, k;
  for (k in o) q[k] = o[k];
  q.lmap = !!o.lmap && o.vk === 'R';
  if (o.pass === 'D') { q.lmap = false; q.top = q.macro = q.planar = q.paper = q.flow = q.soft = false; return q; }
  var plain = o.sh === 'glow', water = o.sh === 'water';
  q.nmap = M && T > 0 && !plain && !water && o.sh !== 'leaf' && o.vk !== 'O';
  q.vfog = T === 0 || !dev.highp;
  q.dynShadow = M && !plain && dev.highp;
  q.far = q.lmap && o.sh === 'cloth';
  q.sdep = (M || !!o.still) && !plain && !water && (!q.lmap || q.far) && T > 0 && dev.highp;
  q.cube = M && T > 0 && !plain;
  q.planar = q.cube && !!o.planar && !dev.few;
  q.lights = M && !plain && (T > 0 || !q.lmap) && dev.highp;
  q.occ = M && q.lmap && T > 0 && !leafy(o.sh) && !water;
  q.turn = q.nmap && !!dev.turn;
  q.macro = !!o.macro && !water && !plain && !(dev.few && q.sdep);
  q.top = !!o.top && !water && !plain;
  q.tnmap = q.top && q.nmap && !dev.few;
  q.paper = M && !plain && !!o.paper;
  q.soft = M && !!o.soft;
  return q;
}
function leafy(sh) { return sh === 'leaf' || sh === 'cloth'; }

function key(q) {
  return [q.vk, q.pass, q.sh, q.tier, q.lmap ? 'l' : '', q.top ? 't' : '', q.macro ? 'm' : '', q.planar ? 'p' : '', q.paper ? 'f' : '', q.wind ? 'w' : '', q.flow ? 'r' : '', q.soft ? 'b' : '', q.still ? 's' : '', q.grading ? 'g' : '', q.many ? 'n' : ''].join('');
}

function surface(o, dev) {
  var q = plan(o, dev);
  return { key: key(q), opts: q, vs: surfaceVS(q), fs: q.pass === 'D' ? depthFS(q, dev) : (q.sh === 'water' ? waterFS(q, dev) : surfaceFS(q, dev)) };
}

/* -------------------------------------------------------------------- sky */

var SKY_VS = J(['attribute vec2 aPos;', 'varying vec2 vP;', 'void main() { vP = aPos; gl_Position = vec4(aPos, 1.0, 1.0); }']);

/** simple: linear light for mirrors and cubes instead of the finished picture. pano: painted panorama or computed sky. soft: small panorama, seen enlarged. */
function sky(o, dev) {
  var c = [head({ nolod: 1 }, dev)];
  if (o.grading) c.push('#define GRADING');
  c.push('varying vec2 vP;', 'uniform vec3 uD[3];', FRAME, COLOR, 'uniform vec4 uS[6];');
  if (o.pano) c.push('uniform sampler2D tA;');
  else c.push(
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p) {', '  vec2 i = floor(p), f = fract(p);', '  f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);', '}');
  c.push('void main() {', '  vec3 d = normalize(uD[0] + uD[1] * vP.x + uD[2] * vP.y);', '  float sd = max(dot(d, SUN), 0.0), mask = 0.0;');
  if (o.pano) {
    // uS[0]: yaw / 360, top elevation, 1 / span (radians), least brightness of the picture where the disc shows; uS[1]: disc colour, its radius (the
    // cosine of so small an angle is 1 in half floats)
    c.push('  float el = asin(clamp(d.y, -1.0, 1.0)), v = (uS[0].y - el) * uS[0].z;',
      '  vec2 uv = vec2(fract(atan(d.x, -d.z) * 0.15915494 - uS[0].x), clamp(v, 0.002, 0.998));',
      o.soft ? J([
        // cubic filter from four taps: the grid of a small picture does not show. uS[2]: its size and one texel of it
        '  vec2 st = uv * uS[2].xy - 0.5, f = fract(st), g = 1.0 - f, w1 = 4.0 - 3.0 * f * f * (2.0 - f), w3 = f * f * f, g0 = g * g * g + w1;', '  st -= f;',
        '  vec2 a = (st - 0.5 + w1 / g0) * uS[2].zw, b = (st + 1.5 + w3 / (6.0 - g0)) * uS[2].zw;', '  a.x = fract(a.x); b.x = fract(b.x); g0 /= 6.0;',
        '  vec3 s = mix(mix(texture2D(tA, b).rgb, texture2D(tA, vec2(a.x, b.y)).rgb, g0.x), mix(texture2D(tA, vec2(b.x, a.y)).rgb, texture2D(tA, a).rgb, g0.x), g0.y);'
      ]) : '  vec3 s = texture2D(tA, uv).rgb;',
      // the picture closes the circle, but such sizes cannot repeat: blend the last columns
      '  float sm = (uv.x - step(0.5, uv.x)) * uS[2].x;',
      '  if (abs(sm) < 1.5) s = mix(texture2D(tA, vec2(1.0 - 0.5 * uS[2].z, uv.y)).rgb, texture2D(tA, vec2(0.5 * uS[2].z, uv.y)).rgb, smoothstep(-1.5, 1.5, sm));',
      '  float disc = (1.0 - smoothstep(uS[1].w * 0.8, uS[1].w, length(d - SUN))) * smoothstep(uS[0].w, uS[0].w + 0.08, dot(s, LUM));',
      o.simple ? '  vec3 col = untone(s);' : '  mask = disc + smoothstep(0.93, 1.0, dot(s, LUM)) * 0.12;');
    c.push('  if (v < 0.0) s = mix(s, (texture2D(tA, vec2(0.12, 0.01)) + texture2D(tA, vec2(0.37, 0.01)) + texture2D(tA, vec2(0.62, 0.01)) + texture2D(tA, vec2(0.87, 0.01))).rgb * 0.25, smoothstep(0.0, 0.22, -v));');
    // below the panorama the air closes in
    c.push(o.simple ? '  col = mix(col, FOGC, smoothstep(1.0, 1.35, v));' : '  s = mix(s, tone(FOGC), smoothstep(1.0, 1.35, v));');
    if (!o.simple) c.push('  s = mix(s, tone(uS[1].rgb), disc * step(0.001, uS[1].r + uS[1].g + uS[1].b));',
      '  if (OMEN > 0.0) { s = mix(s, tone(mix(FOGC, FOGS, pow(sd, 12.0))), smoothstep(0.0, 0.6, OMEN)); mask *= 1.0 - OMEN; }',
      // the eclipse: a black sun, larger than any sun, in a ring of white fire
      '  else if (OMEN < 0.0) { float q = length(d - SUN), e = -OMEN; s = mix(s, vec3(0.86) + s * 0.1, e * 0.75 * smoothstep(-0.05, 0.25, d.y)); s += e * 0.55 * exp(-max(q - 0.085, 0.0) * 16.0); s *= 1.0 - e * (1.0 - smoothstep(0.082, 0.0855, q)); mask = e * exp(-abs(q - 0.088) * 90.0); }',
      '#ifdef GRADING', '  float gl = dot(s, vec3(0.299, 0.587, 0.114));', '  s = mix(s, vec3(gl) * vec3(1.05, 1.0, 0.91), clamp((s.b - s.r) * 2.4, 0.0, 0.9));', '  s = mix(vec3(gl), s, GRADE.x);', '  s = ((s - 0.5) * GRADE.y + 0.5) * GTINT;', '#endif',
      '  gl_FragColor = vec4(s, mix(1.0, clamp(mask, 0.0, 1.0), OUTA));');
  } else {
    // uS: zenith, clouds | horizon, stars | below, detail | disc | cloud colour, time
    c.push('  float h = d.y;',
      '  vec3 col = mix(uS[1].rgb, uS[0].rgb, pow(clamp(h, 0.0, 1.0), 0.5));',
      '  col = mix(col, uS[2].rgb, smoothstep(0.0, 0.3, -h));',
      '  float disc = smoothstep(0.9988, 0.9994, sd), halo = pow(sd, 90.0);',
      '  col += uS[3].rgb * (' + (o.simple ? '' : 'disc * 6.0 + ') + 'halo * 0.6 + pow(sd, 8.0) * 0.2);',
      '  mask = disc + halo * 0.2;');
    if (!o.simple) c.push('  if (OMEN > 0.0) col = mix(col, mix(FOGC, FOGS, pow(sd, 12.0)), smoothstep(0.0, 0.6, OMEN));', '  if (uS[2].w > 0.5) {',
      '    if (uS[0].w > 0.0 && h > -0.02) {',
      '      vec2 uv = d.xz / (h + 0.32) * 1.6 + vec2(TIME * 0.012, TIME * 0.004);',
      '      float n = noise(uv) * 0.55 + noise(uv * 2.3 + 7.0) * 0.27 + noise(uv * 5.1 + 19.0) * 0.12 + noise(uv * 11.3 + 3.0) * 0.06;',
      '      float c = smoothstep(0.46, 0.8, n) * smoothstep(-0.02, 0.24, h) * uS[0].w;',
      '      vec3 cc = uS[4].rgb * (1.0 - smoothstep(0.55, 0.9, n) * 0.35) + uS[3].rgb * pow(sd, 6.0) * 0.6;',
      '      col = mix(col, cc, c); mask *= 1.0 - c;',
      '    }',
      '    if (uS[1].w > 0.0 && h > 0.0) {',
      '      vec2 sp = d.xz / (h + 0.4) * 42.0, ce = floor(sp);',
      '      float r = hash(ce);',
      '      vec2 o = fract(sp) - 0.5 - (vec2(hash(ce + 3.1), hash(ce + 9.7)) - 0.5) * 0.6;',
      '      col += vec3(step(0.93, r) * (1.0 - smoothstep(0.0, 0.08, length(o))) * uS[1].w * smoothstep(0.0, 0.2, h));',
      '    }', '  }', '  gl_FragColor = show(col, mask * 0.8);');
  }
  if (o.simple) c.push('  gl_FragColor = store(col, 0.985);');
  c.push('}');
  return { vs: SKY_VS, fs: J(c) };
}

/* ----------------------------------------------------- sprites and passes */

var PART_VS = J(['attribute vec3 aPos;', 'attribute vec2 aUV;', 'attribute vec4 aCol;', 'uniform mat4 uVP;', 'varying vec2 vUV;', 'varying vec4 vC;',
  'void main() { vUV = aUV; vC = aCol; gl_Position = uVP * vec4(aPos, 1.0); }']);
function particle(dev) {
  return { vs: PART_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'varying vec4 vC;', 'void main() {',
    '  float a = clamp(1.0 - length(vUV * 2.0 - 1.0), 0.0, 1.0);', '  gl_FragColor = vec4(vC.rgb, vC.a * a * a * (3.0 - 2.0 * a));', '}']) };
}

/** Halo of a lamp: a camera-facing square with a soft core, faded where the lamp is hidden or very close. */
function halo(dev) {
  return { vs: J(['attribute vec4 aPos;', 'attribute vec4 aCol;', 'uniform mat4 uVP;', 'uniform vec3 uD[3];', 'varying vec3 vP;', 'varying vec3 vC;',
    // aPos: centre, size packed with the corner: corner index in the integer part of w; aCol.a: how far the lamp's own body reaches
    'void main() {', '  float k = floor(aPos.w), s = fract(aPos.w) * 8.0;', '  vP = vec3(mod(k, 2.0) * 2.0 - 1.0, floor(k * 0.5) * 2.0 - 1.0, aCol.a / s);',
    '  vC = aCol.rgb;', '  gl_Position = uVP * vec4(aPos.xyz + (uD[0] * vP.x + uD[1] * vP.y) * s - uD[2] * aCol.a, 1.0);', '}']),
  fs: J([head({ nolod: 1 }, dev), 'varying vec3 vP;', 'varying vec3 vC;', 'void main() {', '  float r = length(vP.xy);',
    // weaker in front of the lamp itself, which would bleach to white
    '  float g = max(1.0 - r, 0.0);', '  float a = (g * g * 0.35 + g * g * g * g * g * g * 0.65) * (0.25 + 0.75 * smoothstep(0.0, vP.z + 0.01, r));', '  gl_FragColor = vec4(vC * a, a * 0.12);', '}']) };
}

var POST_VS = J(['attribute vec2 aPos;', 'varying vec2 vUV;', 'void main() { vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }']);

/** Bright pass and 4x reduction: the picture's alpha says how much a pixel glows. */
function down(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform sampler2D tA;', 'uniform vec4 uX;',
    'vec3 tap(vec2 o) { vec4 c = texture2D(tA, vUV + o * uX.xy); return c.rgb * mix(1.0, c.a, uX.z); }',
    'void main() { gl_FragColor = vec4((tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.25, 1.0); }']) };
}
/** Nine-texel gaussian in five bilinear reads. */
function blur(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform sampler2D tA;', 'uniform vec4 uX;', 'void main() {',
    '  vec3 c = texture2D(tA, vUV).rgb * 0.227027;',
    '  c += (texture2D(tA, vUV + uX.xy * 1.384615).rgb + texture2D(tA, vUV - uX.xy * 1.384615).rgb) * 0.316216;',
    '  c += (texture2D(tA, vUV + uX.xy * 3.230769).rgb + texture2D(tA, vUV - uX.xy * 3.230769).rgb) * 0.070270;',
    '  gl_FragColor = vec4(c, 1.0);', '}']) };
}
function copy(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform sampler2D tA;', 'void main() { gl_FragColor = texture2D(tA, vUV); }']) };
}

/** One mip level from the one above it, averaged in linear light (uX: half a texel of the finer level). */
function mip(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform sampler2D tA;', 'uniform vec4 uX;',
    'vec3 tap(vec2 o) { return pow(texture2D(tA, vUV + o * uX.xy, -1.0).rgb, vec3(2.2)); }',
    'void main() { gl_FragColor = vec4(pow((tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.25, vec3(0.454545)), 1.0); }']) };
}

/** Last step: anti-aliasing, lens effects of the game, bloom, grade, vignette, film grain. */
function final(o, dev) {
  var c = [head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform sampler2D tA;'];
  if (o.bloom) c.push('uniform sampler2D tN;', 'uniform sampler2D tL;');
  c.push('uniform vec4 uX;',       // texel, bloom strength, time
    'uniform vec4 uG[6];',         // sat, contrast, vignette, grain | tint, wide bloom | chroma, desaturate, blur, iris | colour towards the edge | cool, ink, sand, time | colour of sand, toe
    'float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4372.17); }',
    'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }');
  if (o.fxaa) c.push('vec3 aa(vec2 uv) {', '  vec2 t = uX.xy;', '  vec3 cM = texture2D(tA, uv).rgb;',
    '  float nw = luma(texture2D(tA, uv + vec2(-1.0, -1.0) * t).rgb), ne = luma(texture2D(tA, uv + vec2(1.0, -1.0) * t).rgb);',
    '  float sw = luma(texture2D(tA, uv + vec2(-1.0, 1.0) * t).rgb), se = luma(texture2D(tA, uv + vec2(1.0, 1.0) * t).rgb), m = luma(cM);',
    '  float lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));',
    '  if (hi - lo < max(0.03, hi * 0.09)) return cM;',
    '  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));',
    '  d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078125)), -7.0, 7.0) * t;',
    '  vec3 a = 0.5 * (texture2D(tA, uv - d * 0.1666667).rgb + texture2D(tA, uv + d * 0.1666667).rgb);',
    '  vec3 b = a * 0.5 + 0.25 * (texture2D(tA, uv - d * 0.5).rgb + texture2D(tA, uv + d * 0.5).rgb);',
    '  float l = luma(b);', '  return (l < lo || l > hi) ? a : b;', '}');
  else c.push('vec3 aa(vec2 uv) { return texture2D(tA, uv).rgb; }');
  c.push('float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main() {', '  vec2 uv = vUV, c = uv - 0.5;', '  vec3 col = aa(uv);',
    '  if (uG[2].z > 0.002) {', '    vec2 d = c * (uG[2].z * 0.05);',
    '    col = (col + texture2D(tA, uv - d).rgb + texture2D(tA, uv - d * 2.0).rgb + texture2D(tA, uv - d * 3.0).rgb) * 0.25;', '  }',
    // colour fringes appear only while the game asks for them (a stun, a hard hit), never as a lens fault
    '  if (uG[2].x > 0.002) {', '    vec2 d = c * (uG[2].x * 0.02);', '    col.r = texture2D(tA, uv + d).r;', '    col.b = texture2D(tA, uv - d).b;', '  }');
  if (o.bloom) c.push('  vec3 bl = texture2D(tN, uv).rgb + texture2D(tL, uv).rgb * uG[1].w;',
    '  col = 1.0 - (1.0 - col) * (1.0 - min(bl * uX.z, vec3(1.0)));');
  // the iris lifts or lowers the midtones; black and white stay where they are
  c.push('  col = clamp(col, 0.0, 1.0); col = col * uG[2].w / (1.0 + (uG[2].w - 1.0) * col);',
    // no blue in this world: skies turn to milk and brass, cold shade to ash. Warm colours are left alone
    '  col = mix(col, vec3(luma(col)) * vec3(1.05, 1.0, 0.91), clamp((col.b - col.r) * 2.4 + max(col.b - col.g, 0.0) * 1.7, 0.0, 1.0) * uG[4].x);',
    // a little more depth in the shade, highlights roll off
    '  col = mix(col, col * col * (3.0 - 2.0 * col), uG[5].w);',
    // sand in the air drives across the picture in long streaks, denser away from the middle, so that the sights stay usable
    '  if (uG[4].z > 0.003) {', '    float t = uG[4].w, n = vn(vec2(uv.x * 2.2 - t * 1.3, uv.y * 5.0 + t * 0.12)) * 0.55 + vn(vec2(uv.x * 7.0 - t * 3.6, uv.y * 21.0)) * 0.45;',
    '    col = mix(col, uG[5].rgb * (0.38 + 0.85 * n), uG[4].z * clamp(0.12 + 0.75 * n * smoothstep(0.02, 0.5, length(c)), 0.0, 0.8));', '    col *= 1.0 - uG[4].z * 0.35 * smoothstep(0.25, 0.8, length(c));', '  }',
    // the eclipse: brush and ink on paper; cinnabar is the only colour that stays
    '  if (uG[4].y > 0.003) {', '    float y = luma(col), rd = smoothstep(0.56, 0.72, 1.0 - max(col.g, col.b) / max(col.r, 0.01)) * smoothstep(0.10, 0.24, col.r);',
    '    vec2 t = uX.xy * 1.2;', '    float ex = luma(texture2D(tA, uv + vec2(t.x, 0.0)).rgb) - luma(texture2D(tA, uv - vec2(t.x, 0.0)).rgb), ey = luma(texture2D(tA, uv + vec2(0.0, t.y)).rgb) - luma(texture2D(tA, uv - vec2(0.0, t.y)).rgb);',
    '    float ln = clamp((abs(ex) + abs(ey)) * 2.6 - 0.10, 0.0, 0.8), w = smoothstep(0.02, 0.62, y);', '    w = mix(w, floor(w * 5.0 + 0.5) * 0.2, 0.35) * (0.93 + 0.14 * vn(uv * vec2(260.0, 150.0)));',
    '    vec3 k = mix(vec3(0.055, 0.052, 0.055), vec3(0.905, 0.885, 0.84), clamp(w * (1.0 - ln), 0.0, 1.0));',
    '    k = mix(k, vec3(0.80, 0.20, 0.11) * (0.35 + 1.05 * y / max(0.30, 0.0)), rd * 0.95);', '    col = mix(col, k, uG[4].y);', '  }',
    '  col = mix(vec3(luma(col)), col, uG[0].x * (1.0 - uG[2].y));',
    '  col = ((col - 0.5) * uG[0].y + 0.5) * uG[1].rgb;',
    '  float edge = length(c * vec2(1.0, 0.82)) * 1.42;',
    '  col = mix(col, uG[3].rgb, uG[3].a * smoothstep(0.35, 1.0, edge));',
    '  col *= 1.0 - smoothstep(0.42, 1.08, edge) * uG[0].z;',
    // grain sits in the midtones, like film
    '  float g = hash(floor(uv / uX.xy) * 0.37 + uX.w) - 0.5, y = clamp(luma(col), 0.0, 1.0);',
    '  col += g * uG[0].w * (0.35 + 2.6 * y * (1.0 - y));',
    '  gl_FragColor = vec4(col, 1.0);', '}');
  return { vs: POST_VS, fs: J(c) };
}

/* ------------------------------------------------- made once while loading */

/** Blur the captured cube for one roughness: uH = sample directions around the axis with their mip level. */
function prefilter(dev, n) {
  return { vs: POST_VS, fs: J([head({}, dev), 'varying vec2 vUV;', 'uniform samplerCube tC;', 'uniform vec3 uD[3];', 'uniform vec4 uX;', 'uniform vec4 uH[' + n + '];',
    'void main() {',
    // stretch each face so its border texels look the same way as those of its neighbour: no seams in small mips
    '  vec2 p = (vUV * uX.x - 0.5) / max(uX.x - 1.0, 1.0) * 2.0 - 1.0;',
    '  vec3 N = normalize(uD[0] + uD[1] * p.x + uD[2] * p.y);',
    '  vec3 T = normalize(cross(abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N)), B = cross(N, T);',
    '  vec3 s = vec3(0.0);', '  float w = 0.0;',
    '  for (int i = 0; i < ' + n + '; i++) {', '    vec4 h = uH[i];',
    '    vec3 c = ' + (dev.lod ? 'textureCubeLodEXT(tC, T * h.x + B * h.y + N * h.z, h.w)' : 'textureCube(tC, T * h.x + B * h.y + N * h.z, h.w - uX.y)') + '.rgb;',
    '    s += c * c * h.z; w += h.z;', '  }',
    '  gl_FragColor = vec4(sqrt(s / w), 1.0);', '}']) };
}

/** Neutral photo studio for icons and showcases: big soft boxes in a warm grey room. */
function studio(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', 'uniform vec3 uD[3];',
    'float box(vec3 d, vec3 c, vec3 r, vec2 s) {', '  float k = dot(d, c);', '  if (k < 0.02) return 0.0;',
    '  vec3 q = d / k, u = cross(c, r);', '  vec2 p = abs(vec2(dot(q, r), dot(q, u))) - s;', '  return 1.0 - smoothstep(-0.05, 0.12, max(p.x, p.y));', '}',
    'void main() {', '  vec2 p = vUV * 2.0 - 1.0;', '  vec3 d = normalize(uD[0] + uD[1] * p.x + uD[2] * p.y);',
    '  vec3 c = mix(vec3(0.20, 0.185, 0.17), vec3(0.42, 0.41, 0.40), smoothstep(-0.4, 0.9, d.y));',
    '  c = mix(c, vec3(0.11, 0.095, 0.085), smoothstep(0.0, 0.8, -d.y));',
    '  c += vec3(5.2, 4.9, 4.5) * box(d, normalize(vec3(0.55, 0.75, 0.38)), normalize(vec3(0.0, 0.45, -0.89)), vec2(0.75, 0.3));',
    '  c += vec3(1.5, 1.7, 2.0) * box(d, normalize(vec3(0.6, 0.12, -0.8)), vec3(0.0, 1.0, 0.0), vec2(0.8, 0.2));',
    '  c += vec3(2.2, 1.7, 1.2) * box(d, normalize(vec3(-0.75, 0.35, 0.55)), vec3(0.0, 1.0, 0.0), vec2(0.7, 0.22));',
    '  gl_FragColor = vec4(sqrt(min(c / ' + ENC + '.0, vec3(1.0))), 1.0);', '}']) };
}

/** Tiling ripples: xy slope, z height, w cell noise for foam. Uses only waves that fit the tile. */
function ripples(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;',
    'float h2(vec2 p) { p = mod(p, 64.0); return fract(sin(dot(p, vec2(41.3, 289.1))) * 4372.17); }',
    'float vn(vec2 p, float per) {', '  vec2 i = floor(p), f = fract(p);', '  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
    '  vec2 a = mod(i, per), b = mod(i + 1.0, per);', '  return mix(mix(h2(a), h2(vec2(b.x, a.y)), f.x), mix(h2(vec2(a.x, b.y)), h2(b), f.x), f.y);', '}',
    'float ht(vec2 u) {',
    '  float a = vn(u * 6.0 + vec2(vn(u * 4.0, 4.0), vn(u * 4.0 + 9.0, 4.0)) * 0.9, 6.0);',
    '  float b = vn(u * 13.0 + 3.0, 13.0), c = vn(u * 29.0 + 7.0, 29.0);',
    '  return (1.0 - abs(a * 2.0 - 1.0)) * 0.62 + b * 0.26 + c * 0.12;', '}',
    'float cell(vec2 u, float n) {', '  vec2 p = u * n, i = floor(p), f = fract(p);', '  float m = 1.0;',
    '  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {', '    vec2 g = vec2(float(x), float(y)), c = mod(i + g, n);',
    '    vec2 o = g + vec2(h2(c), h2(c + 17.0)) - f;', '    m = min(m, dot(o, o));', '  }', '  return sqrt(m);', '}',
    'void main() {', '  vec2 u = vUV;', '  float e = 1.0 / 256.0, h = ht(u);',
    '  vec2 s = vec2(ht(u + vec2(e, 0.0)) - h, ht(u + vec2(0.0, e)) - h) * 14.0;',
    '  gl_FragColor = vec4(clamp(0.5 - s * 0.5, 0.0, 1.0), h, clamp(1.0 - cell(u, 9.0) * 0.75 - cell(u, 23.0) * 0.4 + 0.18, 0.0, 1.0));', '}']) };
}

/** Bed of a pool seen from above: red = metres of water / 1.5. */
function bed(dev, vk) {
  var q = plan({ vk: vk, pass: 'D', sh: 'std', tier: 1, still: vk === 'R' }, dev);
  return { vs: surfaceVS(q), fs: J([head({ nolod: 1 }, dev), 'uniform vec4 uX;', 'void main() { gl_FragColor = vec4(clamp((gl_FragCoord.z - uX.x) * uX.y, 0.0, 1.0), 1.0, 0.0, 1.0); }']) };
}

/** Second step for the same map: green = share of the sun at the surface, read from the still shadow map. */
function bedSun(dev) {
  return { vs: POST_VS, fs: J([head({ nolod: 1 }, dev), 'varying vec2 vUV;', FRAME, 'uniform mat4 uSV;', 'uniform vec4 uX;', 'uniform vec4 uD[1];', 'uniform sampler2D tDep;', pcf('still', 'tDep', 'SDP', 16),
    'void main() { gl_FragColor = vec4(1.0, still((uSV * vec4(uD[0].x + vUV.x * uD[0].z, uX.x, uD[0].y + vUV.y * uD[0].w, 1.0)).xyz, SDP.w), 1.0, 1.0); }']) };
}

/** Where a floor can show a mirror, seen from above: red = how clearly (polished or wet, not under snow), green and blue = height, -8 to 8 m. */
function shine(dev) {
  var q = plan({ vk: 'R', pass: 'S', sh: 'std', tier: 1, still: true, lmap: true }, dev);
  return { vs: surfaceVS(q), fs: J([head({ nolod: 1 }, dev), 'varying vec3 vW;', 'varying vec3 vN;', 'varying vec4 vC;', 'varying vec4 vUV;', 'uniform sampler2D tN;', 'uniform sampler2D tM;', 'uniform vec4 uX;', MATERIAL,
    'void main() {', '  vec2 mu = (vW.xz - uX.xy) * uX.zw, mq = abs(mu - 0.5);',
    '  vec3 mc = texture2D(tM, mu).rgb * (step(max(mq.x, mq.y), 0.5) * step(0.001, WET));',
    '  float up = normalize(vN).y, kt = smoothstep(0.38, 0.62, max(vC.a, mc.g) * TOPA * clamp(up * 2.2 - 0.9, 0.0, 1.0));',
    '  float rough = mix(texture2D(tN, vUV.xy).z * RSC + RBI, 0.9, kt);',
    '  rough = mix(rough, clamp(rough * 0.42, 0.12, 0.34), smoothstep(0.03, 0.45, mc.r * WET * (1.0 - kt)));',
    '  float h = (vW.y + 8.0) / 16.0 * 255.0;',
    '  gl_FragColor = vec4(' + SHINY + ' * smoothstep(0.7, 0.93, up), floor(h) / 255.0, fract(h), 1.0);', '}']) };
}

module.exports = {
  ATTR: ATTR, UNIT: UNIT, FEW: FEW, MANY: MANY, CUBE_LODS: CUBE_LODS, ENC: ENC, plan: plan, key: key, surface: surface, sky: sky, particle: particle, halo: halo,
  down: down, blur: blur, copy: copy, mip: mip, final: final, prefilter: prefilter, studio: studio, ripples: ripples, bed: bed, bedSun: bedSun, shine: shine
};
