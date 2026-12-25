'use strict';
/**
 * Forward WebGL1 renderer: vertex-coloured lit meshes with a soft shadow map, procedural sky,
 * billboard particles and a first-person viewmodel pass. No extensions are required.
 */
var M = require('./math');
var m4 = M.m4;

var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

var LIT_VS = [
  'attribute vec3 aPos;',
  'attribute vec3 aNormal;',
  'attribute vec4 aColor;',
  'uniform mat4 uModel;',
  'uniform mat4 uViewProj;',
  'uniform mat4 uLightVP;',
  'varying vec3 vN;',
  'varying vec3 vW;',
  'varying vec4 vC;',
  'varying vec3 vS;',
  'void main() {',
  '  vec4 w = uModel * vec4(aPos, 1.0);',
  '  vW = w.xyz;',
  '  vN = (uModel * vec4(aNormal, 0.0)).xyz;',
  '  vC = aColor;',
  '  vec4 s = uLightVP * w;',
  '  vS = s.xyz * 0.5 + 0.5;',
  '  gl_Position = uViewProj * w;',
  '}'
].join('\n');

var LIT_FS = PREC + [
  'varying vec3 vN;',
  'varying vec3 vW;',
  'varying vec4 vC;',
  'varying vec3 vS;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunCol;',
  'uniform vec3 uSkyCol;',
  'uniform vec3 uGroundCol;',
  'uniform vec3 uFogCol;',
  'uniform vec3 uFogP;',      // density, unused, max amount
  'uniform vec3 uCamPos;',
  'uniform vec4 uTint;',      // rgb multiply, a = rim/spec amount
  'uniform vec4 uFlash;',     // rgb, amount
  'uniform sampler2D uShadow;',
  'uniform vec3 uShadowP;',   // map size, bias, strength (0 = off)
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
  '  float s00 = sTap(b, z);',
  '  float s10 = sTap(b + vec2(t, 0.0), z);',
  '  float s01 = sTap(b + vec2(0.0, t), z);',
  '  float s11 = sTap(b + vec2(t, t), z);',
  '  float s = mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);',
  '  return mix(1.0, s, uShadowP.z);',
  '}',
  'void main() {',
  '  vec3 n = normalize(vN);',
  '  vec3 base = vC.rgb * uTint.rgb;',
  '  float mat = vC.a;',
  '  vec3 toCam = uCamPos - vW;',
  '  float dist = length(toCam);',
  '  vec3 v = toCam / max(dist, 0.001);',
  '  if (mat > 0.25 && mat < 0.75) {',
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
  '  vec3 hemi = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);',
  '  vec3 lit = base * (hemi + uSunCol * ndl * sh);',
  '  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);',
  '  vec3 hv = normalize(v + uSunDir);',
  '  float spec = pow(max(dot(n, hv), 0.0), 28.0) * sh;',
  '  lit += (uSkyCol * rim * 0.55 + uSunCol * spec * 0.5) * uTint.a;',
  '  vec3 col = mix(lit, base * 1.4 + 0.06, step(0.75, mat));',
  '  col = mix(col, uFlash.rgb, uFlash.a);',
  '  float fog = 1.0 - exp(-dist * dist * uFogP.x);',
  '  col = mix(col, uFogCol, clamp(fog, 0.0, 1.0) * uFogP.z);',
  '  col = 1.0 - exp(-col * 1.55);',
  '  gl_FragColor = vec4(col, 1.0);',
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
  '  col += uSunDisc * (smoothstep(0.9988, 0.9994, sd) * 1.2 + pow(sd, 90.0) * 0.35 + pow(sd, 8.0) * 0.18);',
  '  if (uSkyP.w > 0.5) {',
  '    if (uSkyP.y > 0.0 && h > -0.05) {',
  '      vec2 uv = d.xz / (h + 0.32) * 1.6 + vec2(uSkyP.x * 0.012, uSkyP.x * 0.004);',
  '      float n = noise(uv) * 0.6 + noise(uv * 2.3 + 7.0) * 0.3 + noise(uv * 5.1 + 19.0) * 0.1;',
  '      float c = smoothstep(0.5, 0.78, n) * smoothstep(-0.05, 0.22, h);',
  '      col = mix(col, uCloudCol, c * uSkyP.y);',
  '    }',
  '    if (uSkyP.z > 0.0 && h > 0.0) {',
  '      vec2 sp = d.xz / (h + 0.4) * 42.0;',
  '      vec2 cell = floor(sp);',
  '      float r = hash(cell);',
  '      vec2 o = fract(sp) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 9.7)) - 0.5) * 0.6;',
  '      float star = step(0.93, r) * smoothstep(0.09, 0.0, length(o)) * (0.6 + 0.4 * sin(uSkyP.x * 2.0 + r * 60.0));',
  '      col += vec3(star) * uSkyP.z * smoothstep(0.0, 0.2, h);',
  '    }',
  '  }',
  '  gl_FragColor = vec4(col, 1.0);',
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

function Renderer(gl, P) {
  this.gl = gl;
  this.P = P;
  var hp = gl.getShaderPrecisionFormat ? gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) : null;
  this.highp = !!(hp && hp.precision > 0);

  this.lit = this.program(LIT_VS, LIT_FS, ['aPos', 'aNormal', 'aColor']);
  this.depth = this.program(DEPTH_VS, DEPTH_FS, ['aPos']);
  this.sky = this.program(SKY_VS, SKY_FS, ['aPos']);
  this.part = this.program(PART_VS, PART_FS, ['aPos', 'aUV', 'aColor']);

  // fullscreen triangle for the sky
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

  // shadows
  this.shadowSize = 0;
  this.shadowFbo = null;
  this.shadowTex = null;
  this.shadowStrength = 0.62;
  this.lightVP = m4.create();
  this._lv = m4.create();
  this._lp = m4.create();
  this.whiteTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  this.env = Renderer.defaultEnv();
  this.sceneCenter = [0, 0, 0];
  this.sceneRadius = 40;
  this.statics = [];
  this.time = 0;
  this.hqSky = true;

  this._ident = m4.create();
  this._vmVP = m4.create();
  this._tmp3 = [0, 0, 0];
}

Renderer.defaultEnv = function () {
  return {
    sunDir: [0.45, 0.78, 0.43], sunCol: [1.0, 0.93, 0.8], skyCol: [0.5, 0.58, 0.72], groundCol: [0.3, 0.27, 0.3],
    fogCol: [0.74, 0.84, 0.95], fogDensity: 0.00016, fogMax: 0.9,
    zenith: [0.2, 0.42, 0.85], horizon: [0.74, 0.86, 0.97], below: [0.56, 0.66, 0.84],
    sunDisc: [1.0, 0.92, 0.75], cloudCol: [1, 1, 1], clouds: 0.85, stars: 0
  };
};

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
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
  for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(p, i, attribs[i]);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program link failed: ' + gl.getProgramInfoLog(p));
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

Renderer.prototype.createMesh = function (data) {
  var gl = this.gl;
  var vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
  var ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
  return { vbo: vbo, ibo: ibo, count: data.indices.length, bounds: data.bounds };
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

Renderer.prototype.begin = function () { this.itemCount = 0; };

/**
 * Queue a mesh. flags: 1 = cast shadow, 2 = viewmodel, 4 = shadow only (not drawn in the colour pass).
 * tint = [r,g,b] or null, rim 0..1, flash = [r,g,b,a] or null.
 */
Renderer.prototype.draw = function (mesh, mat, flags, tint, rim, flash) {
  if (!mesh || !mesh.count) return;
  var it = this.items[this.itemCount];
  if (!it) { it = { mesh: null, m: new Float32Array(16), t: [1, 1, 1, 0], f: [0, 0, 0, 0], flags: 0 }; this.items[this.itemCount] = it; }
  this.itemCount++;
  it.mesh = mesh;
  for (var i = 0; i < 16; i++) it.m[i] = mat[i];
  it.flags = flags === undefined ? 1 : flags;
  if (tint) { it.t[0] = tint[0]; it.t[1] = tint[1]; it.t[2] = tint[2]; } else { it.t[0] = 1; it.t[1] = 1; it.t[2] = 1; }
  it.t[3] = rim || 0;
  if (flash) { it.f[0] = flash[0]; it.f[1] = flash[1]; it.f[2] = flash[2]; it.f[3] = flash[3]; } else { it.f[3] = 0; }
};

Renderer.prototype._bindMesh = function (mesh, withColor) {
  var gl = this.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
  if (withColor) {
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 24);
  }
};

Renderer.prototype._attribs = function (n) {
  var gl = this.gl;
  for (var i = 0; i < 5; i++) {
    if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i);
  }
};

/**
 * cam: { pos, view, proj, viewProj, fwd, right, up, fovY, aspect }
 * opts: { vmProj (mat4 for viewmodel), particles: fn(renderer) }
 */
Renderer.prototype.render = function (cam, opts) {
  var gl = this.gl, i, it, e = this.env;
  opts = opts || {};
  var cw = this.P.canvas.width, ch = this.P.canvas.height;
  var shadowOn = !!this.shadowFbo && !opts.noShadow;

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
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---- colour pass ----
  gl.viewport(0, 0, cw, ch);
  gl.cullFace(gl.BACK);
  gl.clearColor(e.fogCol[0], e.fogCol[1], e.fogCol[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  var L = this.lit;
  gl.useProgram(L.p);
  this._attribs(3);
  gl.uniformMatrix4fv(L.u.uViewProj, false, cam.viewProj);
  gl.uniformMatrix4fv(L.u.uLightVP, false, this.lightVP);
  gl.uniform3f(L.u.uSunDir, e.sunDir[0], e.sunDir[1], e.sunDir[2]);
  gl.uniform3f(L.u.uSunCol, e.sunCol[0], e.sunCol[1], e.sunCol[2]);
  gl.uniform3f(L.u.uSkyCol, e.skyCol[0], e.skyCol[1], e.skyCol[2]);
  gl.uniform3f(L.u.uGroundCol, e.groundCol[0], e.groundCol[1], e.groundCol[2]);
  gl.uniform3f(L.u.uFogCol, e.fogCol[0], e.fogCol[1], e.fogCol[2]);
  gl.uniform3f(L.u.uFogP, e.fogDensity, 0, e.fogMax);
  gl.uniform3f(L.u.uCamPos, cam.pos[0], cam.pos[1], cam.pos[2]);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, shadowOn ? this.shadowTex : this.whiteTex);
  gl.uniform1i(L.u.uShadow, 0);
  var texel = shadowOn ? (2 * this.sceneRadius / this.shadowSize) : 0;
  gl.uniform3f(L.u.uShadowP, this.shadowSize || 1, shadowOn ? Math.max(0.0012, texel * 0.9 / (this.sceneRadius * 3.2)) : 0, shadowOn ? this.shadowStrength : 0);

  gl.uniformMatrix4fv(L.u.uModel, false, this._ident);
  gl.uniform4f(L.u.uTint, 1, 1, 1, 0);
  gl.uniform4f(L.u.uFlash, 0, 0, 0, 0);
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
};

/** Draw a batch of particle quads. data: Float32Array with 9 floats per vertex (pos3, uv2, rgba4). */
Renderer.prototype.drawQuads = function (data, quadCount, additive) {
  if (quadCount <= 0) return;
  var gl = this.gl;
  if (quadCount > this.maxQuads) quadCount = this.maxQuads;
  gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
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
  var gl = this.gl, i, it, e = this.env, L = this.lit;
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
  gl.uniform3f(L.u.uFogP, 0, 0, 0);
  gl.uniform3f(L.u.uCamPos, camPos[0], camPos[1], camPos[2]);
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
  void e;
};

/** Create an RGBA render target with depth. */
Renderer.prototype.createTarget = function (w, h) {
  var gl = this.gl;
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
  var fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo: fbo, tex: tex, w: w, h: h, ok: ok };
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
