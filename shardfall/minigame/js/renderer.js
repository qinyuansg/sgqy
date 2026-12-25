'use strict';
/**
 * Forward WebGL1 renderer: vertex-coloured lit meshes with baked ambient occlusion and baked local light,
 * soft shadow mapping, dynamic point lights, a procedural sky, billboard particles, a first-person
 * viewmodel pass and an optional post-processing chain (bloom, anti-aliasing, colour grade, lens effects).
 * No extensions are required.
 */
var M = require('./math');
var m4 = M.m4;

var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
var MAX_PL = 4;

var LIT_VS = [
  'attribute vec3 aPos;',
  'attribute vec3 aNormal;',
  'attribute vec4 aColor;',
  'attribute vec4 aBake;',    // rgb = baked local light (half range), a = ambient occlusion
  'uniform mat4 uModel;',
  'uniform mat4 uViewProj;',
  'uniform mat4 uLightVP;',
  'varying vec3 vN;',
  'varying vec3 vW;',
  'varying vec4 vC;',
  'varying vec3 vS;',
  'varying vec4 vB;',
  'void main() {',
  '  vec4 w = uModel * vec4(aPos, 1.0);',
  '  vW = w.xyz;',
  '  vN = (uModel * vec4(aNormal, 0.0)).xyz;',
  '  vC = aColor;',
  '  vB = aBake;',
  '  vec4 s = uLightVP * w;',
  '  vS = s.xyz * 0.5 + 0.5;',
  '  gl_Position = uViewProj * w;',
  '}'
].join('\n');

var LIT_FS = [
  'varying vec3 vN;',
  'varying vec3 vW;',
  'varying vec4 vC;',
  'varying vec3 vS;',
  'varying vec4 vB;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunCol;',
  'uniform vec3 uSkyCol;',
  'uniform vec3 uGroundCol;',
  'uniform vec3 uFogCol;',
  'uniform vec3 uFogSun;',    // fog colour when looking towards the sun
  'uniform vec3 uFogP;',      // density, height falloff, max amount
  'uniform vec3 uCamPos;',
  'uniform vec4 uTint;',      // rgb multiply, a = rim/spec amount
  'uniform vec4 uFlash;',     // rgb, amount
  'uniform vec3 uProbe;',     // extra ambient light for this object
  'uniform vec2 uOut;',       // x: 1 = write the bloom mask to alpha, 0 = opaque alpha
  'uniform sampler2D uShadow;',
  'uniform vec3 uShadowP;',   // map size, bias, strength (0 = off)
  '#ifdef PL',
  'uniform vec4 uPLPos[4];',  // xyz, 1 / radius^2
  'uniform vec3 uPLCol[4];',
  '#endif',
  'float unpackD(vec4 c) { return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }',
  'float sTap(vec2 uv, float z) { return step(z, unpackD(texture2D(uShadow, uv))); }',
  'float shadow(float ndl) {',
  '  if (uShadowP.z <= 0.0) return 1.0;',
  '  if (vS.x < 0.0 || vS.x > 1.0 || vS.y < 0.0 || vS.y > 1.0 || vS.z > 1.0) return 1.0;',
  '  float z = vS.z - uShadowP.y * (2.0 - ndl);',
  '  vec2 st = vS.xy * uShadowP.x - 0.5;',
  '  vec2 f = fract(st);',
  '  vec2 b = (floor(st) + 0.5) / uShadowP.x;',
  '  float t = 1.0 / uShadowP.x;',
  '#ifdef PCF9',
  // 3x3 texels with bilinear edge weights: a smooth tent filter two texels wide
  '  vec3 wx = vec3(1.0 - f.x, 1.0, f.x);',
  '  float r0 = dot(wx, vec3(sTap(b + vec2(-t, -t), z), sTap(b + vec2(0.0, -t), z), sTap(b + vec2(t, -t), z)));',
  '  float r1 = dot(wx, vec3(sTap(b + vec2(-t, 0.0), z), sTap(b, z), sTap(b + vec2(t, 0.0), z)));',
  '  float r2 = dot(wx, vec3(sTap(b + vec2(-t, t), z), sTap(b + vec2(0.0, t), z), sTap(b + vec2(t, t), z)));',
  '  float s = (r0 * (1.0 - f.y) + r1 + r2 * f.y) * 0.25;',
  '#else',
  '  float s00 = sTap(b, z);',
  '  float s10 = sTap(b + vec2(t, 0.0), z);',
  '  float s01 = sTap(b + vec2(0.0, t), z);',
  '  float s11 = sTap(b + vec2(t, t), z);',
  '  float s = mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);',
  '#endif',
  '  return mix(1.0, s, uShadowP.z);',
  '}',
  'void main() {',
  '  vec3 n = normalize(vN);',
  '  vec3 base = vC.rgb * uTint.rgb;',
  '  float mat = vC.a;',
  '  vec3 toCam = uCamPos - vW;',
  '  float dist = length(toCam);',
  '  vec3 v = toCam / max(dist, 0.001);',
  '  float tile = step(0.25, mat) * step(mat, 0.75);',
  '  if (tile > 0.5) {',
  '    vec3 p = vW * 0.5;',
  '    vec3 g = abs(fract(p) - 0.5);',
  '    vec3 w = 1.0 - abs(n);',
  '    float line = max(max(smoothstep(0.455, 0.5, g.x) * w.x, smoothstep(0.455, 0.5, g.y) * w.y), smoothstep(0.455, 0.5, g.z) * w.z);',
  '    float fade = clamp(1.0 - dist / 50.0, 0.0, 1.0);',
  '    float chk = mod(dot(floor(p), w), 2.0);',
  '    base *= 1.0 - 0.2 * line * fade;',
  '    base *= 1.0 + (chk - 0.5) * 0.07 * fade;',
  '  }',
  '  float ndl = max(dot(n, uSunDir), 0.0);',
  '  float sh = shadow(ndl);',
  '  float ao = vB.a;',
  '  vec3 hemi = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);',
  '  vec3 light = hemi * (ao * (0.4 + 0.6 * ao)) + uSunCol * (ndl * sh * (0.4 + 0.6 * ao)) + vB.rgb * 2.0 + uProbe;',
  '#ifdef PL',
  '  for (int i = 0; i < 4; i++) {',
  '    vec3 d = uPLPos[i].xyz - vW;',
  '    float d2 = dot(d, d);',
  '    float att = max(1.0 - d2 * uPLPos[i].w, 0.0);',
  '    float nl = max(dot(n, d) * inversesqrt(d2 + 0.0001), 0.0) * 0.8 + 0.2;',
  '    light += uPLCol[i] * (att * att * nl);',
  '  }',
  '#endif',
  '  vec3 lit = base * light;',
  '  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);',
  '  vec3 hv = normalize(v + uSunDir);',
  '  float ndh = max(dot(n, hv), 0.0);',
  '  float spec = pow(ndh, 28.0) * sh;',
  '  lit += (uSkyCol * fres * 0.55 + uSunCol * spec * 0.5) * uTint.a;',
  // polished arena surfaces pick up a sheen from the sky and a sun glint
  '  lit += (uSkyCol * fres * 0.16 * ao + uSunCol * pow(ndh, 70.0) * sh * 0.4) * tile;',
  '  float glow = step(0.75, mat);',
  '  vec3 col = mix(lit, base * 1.4 + 0.06, glow);',
  '  col = mix(col, uFlash.rgb, uFlash.a);',
  '  float fog = 1.0 - exp(-dist * dist * uFogP.x * (1.0 + clamp((1.0 - vW.y) * uFogP.y, 0.0, 3.0)));',
  '  fog = clamp(fog, 0.0, 1.0) * uFogP.z;',
  '  float sunAmt = max(dot(-v, uSunDir), 0.0);',
  '  col = mix(col, mix(uFogCol, uFogSun, sunAmt * sunAmt * sunAmt), fog);',
  '  col = 1.0 - exp(-col * 1.55);',
  '  float mask = (glow * 0.8 + uFlash.a * 0.35 + spec * uTint.a * 0.25) * (1.0 - fog);',
  '  gl_FragColor = vec4(col, mix(1.0, min(mask, 1.0), uOut.x));',
  '}'
].join('\n');

var DEPTH_VS = [
  'attribute vec3 aPos;',
  'uniform mat4 uModel;',
  'uniform mat4 uLightVP;',
  'void main() { gl_Position = uLightVP * (uModel * vec4(aPos, 1.0)); }'
].join('\n');

var DEPTH_FS = PREC + [
  'void main() {',
  '  float d = gl_FragCoord.z;',
  '  vec4 e = fract(d * vec4(1.0, 255.0, 65025.0, 16581375.0));',
  '  e -= e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);',
  '  gl_FragColor = e;',
  '}'
].join('\n');

var SKY_VS = [
  'attribute vec2 aPos;',
  'varying vec2 vP;',
  'void main() { vP = aPos; gl_Position = vec4(aPos, 1.0, 1.0); }'
].join('\n');

var SKY_FS = PREC + [
  'varying vec2 vP;',
  'uniform vec3 uF;',
  'uniform vec3 uR;',
  'uniform vec3 uU;',
  'uniform vec2 uTan;',
  'uniform vec3 uZenith;',
  'uniform vec3 uHorizon;',
  'uniform vec3 uBelow;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunDisc;',
  'uniform vec3 uCloudCol;',
  'uniform vec4 uSkyP;',   // time, clouds, stars, hq
  'uniform vec2 uOut;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p);',
  '  f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'void main() {',
  '  vec3 d = normalize(uF + uR * (vP.x * uTan.x) + uU * (vP.y * uTan.y));',
  '  float h = d.y;',
  '  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.5));',
  '  col = mix(col, uBelow, smoothstep(0.0, -0.35, h));',
  '  float sd = max(dot(d, uSunDir), 0.0);',
  '  float disc = smoothstep(0.9988, 0.9994, sd);',
  '  float halo = pow(sd, 90.0);',
  '  col += uSunDisc * (disc * 1.2 + halo * 0.35 + pow(sd, 8.0) * 0.18);',
  // warm band where the sky meets the horizon on the sun side
  '  col += uSunDisc * pow(sd, 3.0) * 0.1 * (1.0 - smoothstep(0.0, 0.35, abs(h)));',
  '  float mask = disc * 0.9 + halo * 0.3;',
  '  if (uSkyP.w > 0.5) {',
  '    if (uSkyP.y > 0.0 && h > -0.05) {',
  '      vec2 uv = d.xz / (h + 0.32) * 1.6 + vec2(uSkyP.x * 0.012, uSkyP.x * 0.004);',
  '      float n = noise(uv) * 0.55 + noise(uv * 2.3 + 7.0) * 0.27 + noise(uv * 5.1 + 19.0) * 0.12 + noise(uv * 11.3 + 3.0) * 0.06;',
  '      float c = smoothstep(0.48, 0.78, n) * smoothstep(-0.05, 0.22, h);',
  // thick parts are shaded, the sun side is lit and edges facing the sun get a silver lining
  '      float thick = smoothstep(0.55, 0.9, n);',
  '      vec3 cc = uCloudCol * (1.0 - thick * 0.28) + uSunDisc * (pow(sd, 5.0) * 0.45 * (1.0 - thick));',
  '      col = mix(col, cc, c * uSkyP.y);',
  '      mask *= 1.0 - c * uSkyP.y * 0.8;',
  '    }',
  '    if (uSkyP.z > 0.0 && h > 0.0) {',
  '      vec2 sp = d.xz / (h + 0.4) * 42.0;',
  '      vec2 cell = floor(sp);',
  '      float r = hash(cell);',
  '      vec2 o = fract(sp) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 9.7)) - 0.5) * 0.6;',
  '      float star = step(0.93, r) * smoothstep(0.09, 0.0, length(o)) * (0.6 + 0.4 * sin(uSkyP.x * 2.0 + r * 60.0));',
  '      col += vec3(star) * uSkyP.z * smoothstep(0.0, 0.2, h);',
  // slow ribbons of light high in the night sky
  '      float band = noise(vec2(d.x * 3.0 + uSkyP.x * 0.03, d.z * 1.4)) * noise(vec2(d.z * 5.0 - uSkyP.x * 0.02, d.x * 2.0 + 4.0));',
  '      col += mix(vec3(0.15, 0.9, 0.75), vec3(0.6, 0.35, 1.0), d.x * 0.5 + 0.5) * band * uSkyP.z * 0.3 * smoothstep(0.08, 0.5, h);',
  '      mask += star * 0.5 * uSkyP.z;',
  '    }',
  '  }',
  '  gl_FragColor = vec4(col, mix(1.0, min(mask, 1.0), uOut.x));',
  '}'
].join('\n');

var PART_VS = [
  'attribute vec3 aPos;',
  'attribute vec2 aUV;',
  'attribute vec4 aColor;',
  'uniform mat4 uViewProj;',
  'varying vec2 vUV;',
  'varying vec4 vC;',
  'void main() { vUV = aUV; vC = aColor; gl_Position = uViewProj * vec4(aPos, 1.0); }'
].join('\n');

var PART_FS = PREC + [
  'varying vec2 vUV;',
  'varying vec4 vC;',
  'void main() {',
  '  float r = length(vUV * 2.0 - 1.0);',
  '  float a = clamp(1.0 - r, 0.0, 1.0);',
  '  a = a * a * (3.0 - 2.0 * a);',
  '  gl_FragColor = vec4(vC.rgb, vC.a * a);',
  '}'
].join('\n');

/* ---- post-processing: fullscreen passes ---- */

var POST_VS = [
  'attribute vec2 aPos;',
  'varying vec2 vUV;',
  'void main() { vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'
].join('\n');

/** Bright pass + 4x downsample. The scene's alpha channel is a "how much does this pixel glow" mask. */
var DOWN_FS = PREC + [
  'varying vec2 vUV;',
  'uniform sampler2D uTex;',
  'uniform vec4 uP;',   // source texel x, y, use mask, unused
  'vec3 tap(vec2 o) { vec4 c = texture2D(uTex, vUV + o * uP.xy); return c.rgb * mix(1.0, c.a, uP.z); }',
  'void main() {',
  '  vec3 c = tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0));',
  '  gl_FragColor = vec4(c * 0.25, 1.0);',
  '}'
].join('\n');

/** Separable 9-texel gaussian using 5 bilinear taps. */
var BLUR_FS = PREC + [
  'varying vec2 vUV;',
  'uniform sampler2D uTex;',
  'uniform vec4 uP;',   // direction * texel
  'void main() {',
  '  vec3 c = texture2D(uTex, vUV).rgb * 0.227027;',
  '  c += (texture2D(uTex, vUV + uP.xy * 1.384615).rgb + texture2D(uTex, vUV - uP.xy * 1.384615).rgb) * 0.316216;',
  '  c += (texture2D(uTex, vUV + uP.xy * 3.230769).rgb + texture2D(uTex, vUV - uP.xy * 3.230769).rgb) * 0.070270;',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');

/** Final composite: anti-aliasing, lens effects, bloom, colour grade, vignette and grain. */
var FINAL_FS = [
  'varying vec2 vUV;',
  'uniform sampler2D uTex;',
  'uniform sampler2D uBloomA;',
  'uniform sampler2D uBloomB;',
  'uniform vec4 uP;',       // texel x, texel y, bloom strength, time
  'uniform vec4 uGrade;',   // saturation, contrast, vignette, grain
  'uniform vec3 uTintC;',
  'uniform vec4 uFx;',      // chromatic split, desaturate, radial blur, wide bloom weight
  'uniform vec4 uFxCol;',   // rgb, amount: tint that grows towards the screen edge
  'float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }',
  '#ifdef FXAA',
  'vec3 aa(vec2 uv) {',
  '  vec2 t = uP.xy;',
  '  vec3 cM = texture2D(uTex, uv).rgb;',
  '  float lNW = luma(texture2D(uTex, uv + vec2(-1.0, -1.0) * t).rgb);',
  '  float lNE = luma(texture2D(uTex, uv + vec2(1.0, -1.0) * t).rgb);',
  '  float lSW = luma(texture2D(uTex, uv + vec2(-1.0, 1.0) * t).rgb);',
  '  float lSE = luma(texture2D(uTex, uv + vec2(1.0, 1.0) * t).rgb);',
  '  float lM = luma(cM);',
  '  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));',
  '  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));',
  '  if (lMax - lMin < max(0.035, lMax * 0.1)) return cM;',
  '  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));',
  '  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);',
  '  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -6.0, 6.0) * t;',
  '  vec3 cA = 0.5 * (texture2D(uTex, uv + dir * -0.1666667).rgb + texture2D(uTex, uv + dir * 0.1666667).rgb);',
  '  vec3 cB = cA * 0.5 + 0.25 * (texture2D(uTex, uv + dir * -0.5).rgb + texture2D(uTex, uv + dir * 0.5).rgb);',
  '  float lB = luma(cB);',
  '  return (lB < lMin || lB > lMax) ? cA : cB;',
  '}',
  '#else',
  'vec3 aa(vec2 uv) { return texture2D(uTex, uv).rgb; }',
  '#endif',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
  'void main() {',
  '  vec2 uv = vUV;',
  '  vec2 c = uv - 0.5;',
  '  vec3 col = aa(uv);',
  '  if (uFx.z > 0.002) {',
  '    vec2 d = c * (uFx.z * 0.05);',
  '    col = (col + texture2D(uTex, uv - d).rgb + texture2D(uTex, uv - d * 2.0).rgb + texture2D(uTex, uv - d * 3.0).rgb) * 0.25;',
  '  }',
  '  if (uFx.x > 0.002) {',
  '    vec2 d = c * (uFx.x * 0.02);',
  '    col.r = texture2D(uTex, uv + d).r;',
  '    col.b = texture2D(uTex, uv - d).b;',
  '  }',
  '  vec3 bloom = texture2D(uBloomA, uv).rgb + texture2D(uBloomB, uv).rgb * uFx.w;',
  '  col = 1.0 - (1.0 - col) * (1.0 - min(bloom * uP.z, vec3(1.0)));',
  '  float l = luma(col);',
  '  col = mix(vec3(l), col, uGrade.x * (1.0 - uFx.y));',
  '  col = (col - 0.5) * uGrade.y + 0.5;',
  '  col *= uTintC;',
  '  float edge = length(c * vec2(1.0, 0.82)) * 1.42;',
  '  col = mix(col, uFxCol.rgb, uFxCol.a * smoothstep(0.35, 1.0, edge));',
  '  col *= 1.0 - smoothstep(0.42, 1.08, edge) * uGrade.z;',
  '  col += (hash(uv * 613.0 + uP.w) - 0.5) * uGrade.w;',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

function Renderer(gl, P) {
  this.gl = gl;
  this.P = P;
  var hp = gl.getShaderPrecisionFormat ? gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) : null;
  this.highp = !!(hp && hp.precision > 0);

  // feature levels (see setFeatures)
  this.feat = { lights: false, pcf9: false, post: false, fxaa: false, wide: false };
  this.lit = this._litProgram();
  this.depth = this.program(DEPTH_VS, DEPTH_FS, ['aPos']);
  this.sky = this.program(SKY_VS, SKY_FS, ['aPos']);
  this.part = this.program(PART_VS, PART_FS, ['aPos', 'aUV', 'aColor']);
  this.pDown = null; this.pBlur = null; this.pFinal = null; this.finalFxaa = false;

  // fullscreen triangle for the sky and the post passes
  this.skyBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  // shared index buffer for quad batches (particles + UI)
  var maxQuads = 8192;
  var qi = new Uint16Array(maxQuads * 6);
  for (var i = 0; i < maxQuads; i++) {
    var b = i * 4, o = i * 6;
    qi[o] = b; qi[o + 1] = b + 1; qi[o + 2] = b + 2; qi[o + 3] = b; qi[o + 4] = b + 2; qi[o + 5] = b + 3;
  }
  this.maxQuads = maxQuads;
  this.quadIbo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, qi, gl.STATIC_DRAW);

  this.partBuf = gl.createBuffer();

  // dynamic draw queue
  this.items = [];
  this.itemCount = 0;
  this.probe = null;

  // dynamic point lights (queued per frame, the strongest few are used)
  this.lights = [];
  this.lightCount = 0;
  this._plPos = new Float32Array(MAX_PL * 4);
  this._plCol = new Float32Array(MAX_PL * 3);

  // shadows
  this.shadowSize = 0;
  this.shadowFbo = null;
  this.shadowTex = null;
  this.shadowStrength = 0.66;
  this.lightVP = m4.create();
  this._lv = m4.create();
  this._lp = m4.create();
  this.whiteTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  this.blackTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.blackTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  // post-processing targets (created on demand, sized to the canvas)
  this.postW = 0; this.postH = 0;
  this.sceneT = null; this.bloom = [];
  this.postBroken = false;
  /** Screen effects set by the game each frame: chroma 0..1, desat 0..1, blur 0..1, tint [r,g,b,a]. */
  this.screenFx = { chroma: 0, desat: 0, blur: 0, tint: [0, 0, 0, 0] };

  this.env = Renderer.defaultEnv();
  this.sceneCenter = [0, 0, 0];
  this.sceneRadius = 40;
  this.statics = [];
  this.time = 0;
  this.hqSky = true;

  this._ident = m4.create();
  this._vmVP = m4.create();
  this._tmp3 = [0, 0, 0];
  this._bakeOn = false;
}

Renderer.defaultEnv = function () {
  return {
    sunDir: [0.45, 0.78, 0.43], sunCol: [1.0, 0.93, 0.8], skyCol: [0.5, 0.58, 0.72], groundCol: [0.3, 0.27, 0.3],
    fogCol: [0.74, 0.84, 0.95], fogDensity: 0.00016, fogMax: 0.9,
    zenith: [0.2, 0.42, 0.85], horizon: [0.74, 0.86, 0.97], below: [0.56, 0.66, 0.84],
    sunDisc: [1.0, 0.92, 0.75], cloudCol: [1, 1, 1], clouds: 0.85, stars: 0
  };
};

var DEF_GRADE = { sat: 1.08, contrast: 1.05, tint: [1, 1, 1], vignette: 0.3, grain: 0.02, bloom: 0.9 };

Renderer.prototype.program = function (vsSrc, fsSrc, attribs) {
  var gl = this.gl;
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('shader compile failed: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }
  var p = gl.createProgram();
  var vs = sh(gl.VERTEX_SHADER, vsSrc), fs = sh(gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(p, i, attribs[i]);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program link failed: ' + gl.getProgramInfoLog(p));
  gl.deleteShader(vs); gl.deleteShader(fs);
  var u = {};
  var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (var k = 0; k < n; k++) {
    var info = gl.getActiveUniform(p, k);
    if (!info) continue;
    var name = info.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p: p, u: u, nAttr: attribs.length };
};

Renderer.prototype._litProgram = function () {
  var f = this.feat, def = '';
  if (f.lights) def += '#define PL\n';
  if (f.pcf9) def += '#define PCF9\n';
  return this.program(LIT_VS, def + PREC + LIT_FS, ['aPos', 'aNormal', 'aColor', 'aBake']);
};

/**
 * Choose the optional render features: { lights, pcf9, post, fxaa, wide }.
 * Shaders are rebuilt only when something they depend on changed. A feature that fails to compile on a
 * device is switched off instead of breaking the game.
 */
Renderer.prototype.setFeatures = function (o) {
  var f = this.feat, gl = this.gl;
  var lights = !!o.lights && this.highp, pcf9 = !!o.pcf9;
  if (lights !== f.lights || pcf9 !== f.pcf9) {
    var old = this.lit, pl = f.lights, pc = f.pcf9;
    f.lights = lights; f.pcf9 = pcf9;
    try { this.lit = this._litProgram(); gl.deleteProgram(old.p); }
    catch (e) { f.lights = pl; f.pcf9 = pc; this.lit = old; }
  }
  f.post = !!o.post && !this.postBroken;
  f.fxaa = !!o.fxaa;
  f.wide = !!o.wide;
  if (f.post) {
    try {
      if (!this.pDown) {
        this.pDown = this.program(POST_VS, DOWN_FS, ['aPos']);
        this.pBlur = this.program(POST_VS, BLUR_FS, ['aPos']);
      }
      if (!this.pFinal || this.finalFxaa !== f.fxaa) {
        if (this.pFinal) gl.deleteProgram(this.pFinal.p);
        this.pFinal = this.program(POST_VS, (f.fxaa ? '#define FXAA\n' : '') + PREC + FINAL_FS, ['aPos']);
        this.finalFxaa = f.fxaa;
      }
    } catch (e2) { this.postBroken = true; f.post = false; this.pFinal = null; }
  }
  if (!f.post) this._freePost();
};

Renderer.prototype.createMesh = function (data) {
  var gl = this.gl;
  var vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
  var ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
  return { vbo: vbo, ibo: ibo, count: data.indices.length, bounds: data.bounds, stride: data.stride || 28 };
};

Renderer.prototype.deleteMesh = function (mesh) {
  if (!mesh) return;
  this.gl.deleteBuffer(mesh.vbo);
  this.gl.deleteBuffer(mesh.ibo);
  mesh.vbo = null; mesh.ibo = null; mesh.count = 0;
};

/** Configure shadows: size 0 disables them. */
Renderer.prototype.setShadowQuality = function (size) {
  var gl = this.gl;
  if (!this.highp) size = 0; // packed depth needs highp in the fragment shader
  if (size === this.shadowSize) return;
  if (this.shadowFbo) { gl.deleteFramebuffer(this.shadowFbo); gl.deleteTexture(this.shadowTex); gl.deleteRenderbuffer(this.shadowRb); this.shadowFbo = null; }
  this.shadowSize = size;
  if (!size) return;
  var maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 1024;
  if (size > maxTex) { size = maxTex; this.shadowSize = size; }
  this.shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  this.shadowRb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, this.shadowRb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  this.shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.shadowRb);
  var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    gl.deleteFramebuffer(this.shadowFbo); gl.deleteTexture(this.shadowTex); gl.deleteRenderbuffer(this.shadowRb);
    this.shadowFbo = null; this.shadowSize = 0;
  }
};

/** scene = { statics:[mesh], env, center:[x,y,z], radius } */
Renderer.prototype.setScene = function (scene) {
  this.statics = scene.statics || [];
  this.env = scene.env || Renderer.defaultEnv();
  this.sceneCenter = scene.center || [0, 0, 0];
  this.sceneRadius = scene.radius || 40;
  var e = this.env, c = this.sceneCenter, R = this.sceneRadius;
  var sd = e.sunDir;
  var l = Math.sqrt(sd[0] * sd[0] + sd[1] * sd[1] + sd[2] * sd[2]) || 1;
  sd[0] /= l; sd[1] /= l; sd[2] /= l;
  m4.lookAt(this._lv, c[0] + sd[0] * R * 1.6, c[1] + sd[1] * R * 1.6, c[2] + sd[2] * R * 1.6, c[0], c[1], c[2], 0, 1, 0);
  m4.ortho(this._lp, -R, R, -R, R, 0.1, R * 3.2);
  m4.multiply(this.lightVP, this._lp, this._lv);
};

Renderer.prototype.begin = function () { this.itemCount = 0; this.lightCount = 0; this.probe = null; };

/** Extra ambient light [r,g,b] applied to the meshes queued after this call (null = none). */
Renderer.prototype.setProbe = function (rgb) { this.probe = rgb || null; };

/** Queue a dynamic point light for this frame. */
Renderer.prototype.addLight = function (x, y, z, radius, r, g, b) {
  if (!this.feat.lights || radius <= 0.01) return;
  var l = this.lights[this.lightCount];
  if (!l) { l = { x: 0, y: 0, z: 0, rad: 1, r: 0, g: 0, b: 0, w: 0 }; this.lights[this.lightCount] = l; }
  this.lightCount++;
  l.x = x; l.y = y; l.z = z; l.rad = radius; l.r = r; l.g = g; l.b = b;
};

/**
 * Queue a mesh. flags: 1 = cast shadow, 2 = viewmodel, 4 = shadow only (not drawn in the colour pass).
 * tint = [r,g,b] or null, rim 0..1, flash = [r,g,b,a] or null.
 */
Renderer.prototype.draw = function (mesh, mat, flags, tint, rim, flash) {
  if (!mesh || !mesh.count) return;
  var it = this.items[this.itemCount];
  if (!it) { it = { mesh: null, m: new Float32Array(16), t: [1, 1, 1, 0], f: [0, 0, 0, 0], a: [0, 0, 0], flags: 0 }; this.items[this.itemCount] = it; }
  this.itemCount++;
  it.mesh = mesh;
  for (var i = 0; i < 16; i++) it.m[i] = mat[i];
  it.flags = flags === undefined ? 1 : flags;
  if (tint) { it.t[0] = tint[0]; it.t[1] = tint[1]; it.t[2] = tint[2]; } else { it.t[0] = 1; it.t[1] = 1; it.t[2] = 1; }
  it.t[3] = rim || 0;
  if (flash) { it.f[0] = flash[0]; it.f[1] = flash[1]; it.f[2] = flash[2]; it.f[3] = flash[3]; } else { it.f[3] = 0; }
  var pr = this.probe;
  if (pr) { it.a[0] = pr[0]; it.a[1] = pr[1]; it.a[2] = pr[2]; } else { it.a[0] = 0; it.a[1] = 0; it.a[2] = 0; }
};

Renderer.prototype._bindMesh = function (mesh, withColor) {
  var gl = this.gl, st = mesh.stride || 28;
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, st, 0);
  if (withColor) {
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, st, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, st, 24);
    if (st >= 32) {
      if (!this._bakeOn) { gl.enableVertexAttribArray(3); this._bakeOn = true; }
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, st, 28);
    } else if (this._bakeOn) {
      gl.disableVertexAttribArray(3); this._bakeOn = false;
      gl.vertexAttrib4f(3, 0, 0, 0, 1);
    }
  }
};

Renderer.prototype._attribs = function (n) {
  var gl = this.gl;
  for (var i = 0; i < 5; i++) {
    if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i);
  }
  this._bakeOn = n > 3;
  if (n <= 3) gl.vertexAttrib4f(3, 0, 0, 0, 1);
};

/* ------------------------------------------------------- post-processing */

Renderer.prototype._makeTarget = function (w, h, depth) {
  var gl = this.gl;
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var fbo = gl.createFramebuffer(), rb = null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (depth) {
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  }
  var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo: fbo, tex: tex, rb: rb, w: w, h: h, ok: ok };
};

Renderer.prototype._freeTarget = function (t) {
  if (!t) return;
  var gl = this.gl;
  gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex);
  if (t.rb) gl.deleteRenderbuffer(t.rb);
};

Renderer.prototype._freePost = function () {
  this._freeTarget(this.sceneT);
  for (var i = 0; i < this.bloom.length; i++) this._freeTarget(this.bloom[i]);
  this.sceneT = null; this.bloom = []; this.postW = 0; this.postH = 0;
};

/** Make sure the off-screen targets match the canvas. Returns false when post-processing cannot be used. */
Renderer.prototype._ensurePost = function (w, h) {
  var f = this.feat;
  if (!f.post || this.postBroken || !this.pFinal) return false;
  var levels = f.wide ? 2 : 1;
  if (this.postW === w && this.postH === h && this.bloom.length === levels * 2) return true;
  this._freePost();
  var ok = true, i;
  this.sceneT = this._makeTarget(w, h, true);
  ok = this.sceneT.ok;
  var bw = Math.max(8, Math.round(w / 4)), bh = Math.max(8, Math.round(h / 4));
  for (i = 0; i < levels && ok; i++) {
    var a = this._makeTarget(bw, bh, false), b = this._makeTarget(bw, bh, false);
    this.bloom.push(a, b);
    ok = a.ok && b.ok;
    bw = Math.max(4, Math.round(bw / 2)); bh = Math.max(4, Math.round(bh / 2));
  }
  if (!ok) { this._freePost(); this.postBroken = true; f.post = false; return false; }
  this.postW = w; this.postH = h;
  return true;
};

Renderer.prototype._pass = function (prog, target, tex, px, py, pz, pw) {
  var gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
  gl.viewport(0, 0, target ? target.w : this.P.canvas.width, target ? target.h : this.P.canvas.height);
  gl.useProgram(prog.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(prog.u.uTex, 0);
  gl.uniform4f(prog.u.uP, px, py, pz, pw);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/** Bloom chain + final composite onto the canvas. */
Renderer.prototype._postChain = function (cw, ch) {
  var gl = this.gl, B = this.bloom, S = this.sceneT, e = this.env, g = e.grade || DEF_GRADE, fx = this.screenFx;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.depthMask(false);
  this._attribs(1);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // level 0: masked bright pass at quarter size, then blur
  this._pass(this.pDown, B[0], S.tex, 1 / S.w, 1 / S.h, 1, 0);
  this._pass(this.pBlur, B[1], B[0].tex, 1 / B[0].w, 0, 0, 0);
  this._pass(this.pBlur, B[0], B[1].tex, 0, 1 / B[1].h, 0, 0);
  var wide = B.length > 2;
  if (wide) {
    // level 1: half of that again for a wide, soft halo
    this._pass(this.pDown, B[2], B[0].tex, 0.5 / B[0].w, 0.5 / B[0].h, 0, 0);
    this._pass(this.pBlur, B[3], B[2].tex, 1 / B[2].w, 0, 0, 0);
    this._pass(this.pBlur, B[2], B[3].tex, 0, 1 / B[3].h, 0, 0);
  }

  var F = this.pFinal;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, cw, ch);
  gl.useProgram(F.p);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, wide ? B[2].tex : this.blackTex);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, B[0].tex);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  gl.uniform1i(F.u.uTex, 0);
  gl.uniform1i(F.u.uBloomA, 1);
  gl.uniform1i(F.u.uBloomB, 2);
  gl.uniform4f(F.u.uP, 1 / S.w, 1 / S.h, g.bloom === undefined ? 0.9 : g.bloom, (this.time * 7.3) % 10);
  gl.uniform4f(F.u.uGrade, g.sat === undefined ? 1 : g.sat, g.contrast === undefined ? 1 : g.contrast, g.vignette || 0, g.grain || 0);
  var tc = g.tint || DEF_GRADE.tint;
  gl.uniform3f(F.u.uTintC, tc[0], tc[1], tc[2]);
  gl.uniform4f(F.u.uFx, fx.chroma, fx.desat, fx.blur, wide ? 0.85 : 0);
  gl.uniform4f(F.u.uFxCol, fx.tint[0], fx.tint[1], fx.tint[2], fx.tint[3]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthMask(true);
};

Renderer.prototype._uploadLights = function (L, cam) {
  var gl = this.gl, n = this.lightCount, i, j, l, pp = this._plPos, pc = this._plCol;
  if (!L.u.uPLPos) return;
  // rank by brightness and closeness to the camera, keep the best few
  for (i = 0; i < n; i++) {
    l = this.lights[i];
    var dx = l.x - cam.pos[0], dy = l.y - cam.pos[1], dz = l.z - cam.pos[2];
    l.w = (l.r + l.g + l.b) * l.rad / (4 + Math.sqrt(dx * dx + dy * dy + dz * dz));
  }
  for (j = 0; j < MAX_PL; j++) {
    var best = -1, bw = 0;
    for (i = 0; i < n; i++) { if (this.lights[i].w > bw) { bw = this.lights[i].w; best = i; } }
    if (best >= 0) {
      l = this.lights[best]; l.w = -1;
      pp[j * 4] = l.x; pp[j * 4 + 1] = l.y; pp[j * 4 + 2] = l.z; pp[j * 4 + 3] = 1 / (l.rad * l.rad);
      pc[j * 3] = l.r; pc[j * 3 + 1] = l.g; pc[j * 3 + 2] = l.b;
    } else {
      pp[j * 4] = 0; pp[j * 4 + 1] = -9999; pp[j * 4 + 2] = 0; pp[j * 4 + 3] = 1;
      pc[j * 3] = 0; pc[j * 3 + 1] = 0; pc[j * 3 + 2] = 0;
    }
  }
  gl.uniform4fv(L.u.uPLPos, pp);
  gl.uniform3fv(L.u.uPLCol, pc);
};

/**
 * cam: { pos, view, proj, viewProj, fwd, right, up, fovY, aspect }
 * opts: { vmProj (mat4 for viewmodel), particles: fn(renderer), vmParticles, noShadow, noPost }
 */
Renderer.prototype.render = function (cam, opts) {
  var gl = this.gl, i, it, e = this.env;
  opts = opts || {};
  var cw = this.P.canvas.width, ch = this.P.canvas.height;
  var shadowOn = !!this.shadowFbo && !opts.noShadow;
  var post = !opts.noPost && this._ensurePost(cw, ch);
  var outA = post ? 1 : 0;

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.enable(gl.CULL_FACE);
  gl.disable(gl.SCISSOR_TEST);

  // ---- shadow pass ----
  if (shadowOn) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.depth.p);
    this._attribs(1);
    gl.uniformMatrix4fv(this.depth.u.uLightVP, false, this.lightVP);
    gl.uniformMatrix4fv(this.depth.u.uModel, false, this._ident);
    for (i = 0; i < this.statics.length; i++) {
      var sm = this.statics[i];
      if (!sm.count || sm.noShadow) continue;
      this._bindMesh(sm, false);
      gl.drawElements(gl.TRIANGLES, sm.count, gl.UNSIGNED_SHORT, 0);
    }
    for (i = 0; i < this.itemCount; i++) {
      it = this.items[i];
      if (!(it.flags & 1) && !(it.flags & 4)) continue;
      if (it.flags & 2) continue;
      gl.uniformMatrix4fv(this.depth.u.uModel, false, it.m);
      this._bindMesh(it.mesh, false);
      gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  // ---- colour pass ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, post ? this.sceneT.fbo : null);
  gl.viewport(0, 0, cw, ch);
  gl.cullFace(gl.BACK);
  gl.clearColor(e.fogCol[0], e.fogCol[1], e.fogCol[2], post ? 0 : 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  var L = this.lit;
  gl.useProgram(L.p);
  this._attribs(3);
  var fs = e.fogSun || e.fogCol;
  gl.uniformMatrix4fv(L.u.uViewProj, false, cam.viewProj);
  gl.uniformMatrix4fv(L.u.uLightVP, false, this.lightVP);
  gl.uniform3f(L.u.uSunDir, e.sunDir[0], e.sunDir[1], e.sunDir[2]);
  gl.uniform3f(L.u.uSunCol, e.sunCol[0], e.sunCol[1], e.sunCol[2]);
  gl.uniform3f(L.u.uSkyCol, e.skyCol[0], e.skyCol[1], e.skyCol[2]);
  gl.uniform3f(L.u.uGroundCol, e.groundCol[0], e.groundCol[1], e.groundCol[2]);
  gl.uniform3f(L.u.uFogCol, e.fogCol[0], e.fogCol[1], e.fogCol[2]);
  gl.uniform3f(L.u.uFogSun, fs[0], fs[1], fs[2]);
  gl.uniform3f(L.u.uFogP, e.fogDensity, e.fogHeight || 0, e.fogMax);
  gl.uniform3f(L.u.uCamPos, cam.pos[0], cam.pos[1], cam.pos[2]);
  gl.uniform2f(L.u.uOut, outA, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, shadowOn ? this.shadowTex : this.whiteTex);
  gl.uniform1i(L.u.uShadow, 0);
  var texel = shadowOn ? (2 * this.sceneRadius / this.shadowSize) : 0;
  gl.uniform3f(L.u.uShadowP, this.shadowSize || 1, shadowOn ? Math.max(0.0012, texel * (this.feat.pcf9 ? 1.5 : 0.9) / (this.sceneRadius * 3.2)) : 0, shadowOn ? this.shadowStrength : 0);
  if (this.feat.lights) this._uploadLights(L, cam);

  gl.uniformMatrix4fv(L.u.uModel, false, this._ident);
  gl.uniform4f(L.u.uTint, 1, 1, 1, 0);
  gl.uniform4f(L.u.uFlash, 0, 0, 0, 0);
  gl.uniform3f(L.u.uProbe, 0, 0, 0);
  for (i = 0; i < this.statics.length; i++) {
    var st = this.statics[i];
    if (!st.count) continue;
    this._bindMesh(st, true);
    gl.drawElements(gl.TRIANGLES, st.count, gl.UNSIGNED_SHORT, 0);
  }
  var hasVm = false;
  for (i = 0; i < this.itemCount; i++) {
    it = this.items[i];
    if (it.flags & 2) { hasVm = true; continue; }
    if (it.flags & 4) continue;
    gl.uniformMatrix4fv(L.u.uModel, false, it.m);
    gl.uniform4f(L.u.uTint, it.t[0], it.t[1], it.t[2], it.t[3]);
    gl.uniform4f(L.u.uFlash, it.f[0], it.f[1], it.f[2], it.f[3]);
    gl.uniform3f(L.u.uProbe, it.a[0], it.a[1], it.a[2]);
    this._bindMesh(it.mesh, true);
    gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  // ---- sky ----
  var S = this.sky;
  gl.useProgram(S.p);
  this._attribs(1);
  gl.depthMask(false);
  gl.disable(gl.CULL_FACE);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var th = Math.tan(cam.fovY / 2);
  gl.uniform3f(S.u.uF, cam.fwd[0], cam.fwd[1], cam.fwd[2]);
  gl.uniform3f(S.u.uR, cam.right[0], cam.right[1], cam.right[2]);
  gl.uniform3f(S.u.uU, cam.up[0], cam.up[1], cam.up[2]);
  gl.uniform2f(S.u.uTan, th * cam.aspect, th);
  gl.uniform3f(S.u.uZenith, e.zenith[0], e.zenith[1], e.zenith[2]);
  gl.uniform3f(S.u.uHorizon, e.horizon[0], e.horizon[1], e.horizon[2]);
  gl.uniform3f(S.u.uBelow, e.below[0], e.below[1], e.below[2]);
  gl.uniform3f(S.u.uSunDir, e.sunDir[0], e.sunDir[1], e.sunDir[2]);
  gl.uniform3f(S.u.uSunDisc, e.sunDisc[0], e.sunDisc[1], e.sunDisc[2]);
  gl.uniform3f(S.u.uCloudCol, e.cloudCol[0], e.cloudCol[1], e.cloudCol[2]);
  gl.uniform4f(S.u.uSkyP, this.time % 4000, e.clouds, e.stars, (this.highp && this.hqSky) ? 1 : 0);
  gl.uniform2f(S.u.uOut, outA, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // ---- particles ----
  if (opts.particles) {
    gl.useProgram(this.part.p);
    this._attribs(3);
    gl.enable(gl.BLEND);
    gl.uniformMatrix4fv(this.part.u.uViewProj, false, cam.viewProj);
    opts.particles(this);
    gl.disable(gl.BLEND);
  }
  gl.depthMask(true);
  gl.enable(gl.CULL_FACE);

  // ---- first-person viewmodel ----
  if (hasVm && opts.vmProj) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(L.p);
    this._attribs(3);
    m4.multiply(this._vmVP, opts.vmProj, cam.view);
    gl.uniformMatrix4fv(L.u.uViewProj, false, this._vmVP);
    gl.bindTexture(gl.TEXTURE_2D, shadowOn ? this.shadowTex : this.whiteTex);
    for (i = 0; i < this.itemCount; i++) {
      it = this.items[i];
      if (!(it.flags & 2)) continue;
      gl.uniformMatrix4fv(L.u.uModel, false, it.m);
      gl.uniform4f(L.u.uTint, it.t[0], it.t[1], it.t[2], it.t[3]);
      gl.uniform4f(L.u.uFlash, it.f[0], it.f[1], it.f[2], it.f[3]);
      gl.uniform3f(L.u.uProbe, it.a[0], it.a[1], it.a[2]);
      this._bindMesh(it.mesh, true);
      gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_SHORT, 0);
    }
    if (opts.vmParticles) {
      gl.useProgram(this.part.p);
      this._attribs(3);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(this.part.u.uViewProj, false, this._vmVP);
      opts.vmParticles(this);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
    }
  }

  if (post) this._postChain(cw, ch);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
};

/** Draw a batch of particle quads. data: Float32Array with 9 floats per vertex (pos3, uv2, rgba4). */
Renderer.prototype.drawQuads = function (data, quadCount, additive) {
  if (quadCount <= 0) return;
  var gl = this.gl;
  if (quadCount > this.maxQuads) quadCount = this.maxQuads;
  // colour blends as usual; the alpha channel carries the bloom mask: lights add to it, smoke hides it
  if (additive) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
  else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, quadCount * 36), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIbo);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
  gl.drawElements(gl.TRIANGLES, quadCount * 6, gl.UNSIGNED_SHORT, 0);
};

/** Render a set of queued items into a texture (used for weapon icons). Returns nothing. */
Renderer.prototype.renderToTexture = function (target, viewProj, camPos, clear) {
  var gl = this.gl, i, it, L = this.lit;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(target.x || 0, target.y || 0, target.w, target.h);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(target.x || 0, target.y || 0, target.w, target.h);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  if (clear !== false) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  gl.useProgram(L.p);
  this._attribs(3);
  gl.uniformMatrix4fv(L.u.uViewProj, false, viewProj);
  gl.uniformMatrix4fv(L.u.uLightVP, false, this.lightVP);
  gl.uniform3f(L.u.uSunDir, 0.35, 0.8, 0.48);
  gl.uniform3f(L.u.uSunCol, 0.85, 0.82, 0.78);
  gl.uniform3f(L.u.uSkyCol, 0.62, 0.66, 0.74);
  gl.uniform3f(L.u.uGroundCol, 0.38, 0.36, 0.4);
  gl.uniform3f(L.u.uFogCol, 0, 0, 0);
  gl.uniform3f(L.u.uFogSun, 0, 0, 0);
  gl.uniform3f(L.u.uFogP, 0, 0, 0);
  gl.uniform3f(L.u.uCamPos, camPos[0], camPos[1], camPos[2]);
  gl.uniform3f(L.u.uProbe, 0, 0, 0);
  gl.uniform2f(L.u.uOut, 0, 0);
  if (L.u.uPLPos) {
    for (i = 0; i < MAX_PL; i++) { this._plPos[i * 4 + 1] = -9999; this._plPos[i * 4 + 3] = 1; this._plCol[i * 3] = 0; this._plCol[i * 3 + 1] = 0; this._plCol[i * 3 + 2] = 0; }
    gl.uniform4fv(L.u.uPLPos, this._plPos);
    gl.uniform3fv(L.u.uPLCol, this._plCol);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
  gl.uniform1i(L.u.uShadow, 0);
  gl.uniform3f(L.u.uShadowP, 1, 0, 0);
  for (i = 0; i < this.itemCount; i++) {
    it = this.items[i];
    gl.uniformMatrix4fv(L.u.uModel, false, it.m);
    gl.uniform4f(L.u.uTint, it.t[0], it.t[1], it.t[2], it.t[3]);
    gl.uniform4f(L.u.uFlash, 0, 0, 0, 0);
    this._bindMesh(it.mesh, true);
    gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};

/** Create an RGBA render target with depth. */
Renderer.prototype.createTarget = function (w, h) {
  var t = this._makeTarget(w, h, true), gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return t;
};

/** Camera helper shared by gameplay and cinematics. */
function Camera() {
  this.pos = [0, 2, 6];
  this.yaw = 0; this.pitch = 0; this.roll = 0;
  this.fovY = 62 * M.DEG;
  this.near = 0.08; this.far = 400;
  this.aspect = 16 / 9;
  this.view = m4.create();
  this.proj = m4.create();
  this.viewProj = m4.create();
  this.fwd = [0, 0, -1];
  this.right = [1, 0, 0];
  this.up = [0, 1, 0];
}

Camera.prototype.lookAt = function (tx, ty, tz) {
  var dx = tx - this.pos[0], dy = ty - this.pos[1], dz = tz - this.pos[2];
  this.yaw = M.yawTo(dx, dz);
  this.pitch = M.pitchTo(dx, dy, dz);
};

Camera.prototype.update = function (aspect) {
  if (aspect) this.aspect = aspect;
  var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
  var fx = -sy * cp, fy = sp, fz = -cy * cp;
  var rx = cy, ry = 0, rz = -sy;
  var ux = sy * sp, uy = cp, uz = cy * sp;
  if (this.roll) {
    var cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    var nrx = rx * cr + ux * sr, nry = ry * cr + uy * sr, nrz = rz * cr + uz * sr;
    ux = -rx * sr + ux * cr; uy = -ry * sr + uy * cr; uz = -rz * sr + uz * cr;
    rx = nrx; ry = nry; rz = nrz;
  }
  this.fwd[0] = fx; this.fwd[1] = fy; this.fwd[2] = fz;
  this.right[0] = rx; this.right[1] = ry; this.right[2] = rz;
  this.up[0] = ux; this.up[1] = uy; this.up[2] = uz;
  var p = this.pos, v = this.view;
  v[0] = rx; v[1] = ux; v[2] = -fx; v[3] = 0;
  v[4] = ry; v[5] = uy; v[6] = -fy; v[7] = 0;
  v[8] = rz; v[9] = uz; v[10] = -fz; v[11] = 0;
  v[12] = -(rx * p[0] + ry * p[1] + rz * p[2]);
  v[13] = -(ux * p[0] + uy * p[1] + uz * p[2]);
  v[14] = (fx * p[0] + fy * p[1] + fz * p[2]);
  v[15] = 1;
  m4.perspective(this.proj, this.fovY, this.aspect, this.near, this.far);
  m4.multiply(this.viewProj, this.proj, v);
};

/** Project a world point to normalised screen coords; returns false when behind the camera. */
Camera.prototype.project = function (out, x, y, z) {
  var m = this.viewProj;
  var w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (w <= 0.01) return false;
  out[0] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5;
  out[1] = 1 - (((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 + 0.5);
  out[2] = w;
  return true;
};

module.exports = { Renderer: Renderer, Camera: Camera };
