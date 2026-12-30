'use strict';
/**
 * Page side of view-sheet.js: plays short scenes with the real view.js, hands.js and viewposes.js and draws them with a small
 * renderer of its own (vertex colours, sun, sky, one environment gradient) that has the interface of the game's renderer.
 *
 *   __view.start({ models: [urls], skins: { hands_ibis: url } })   real files if there are any, stand-ins for the rest
 *   __view.sheet({ id, scene, times, cols, w, h, look })            -> data URL of a contact sheet
 */
var M = require('../../minigame/js/math');
var P = require('./view-player');
var Rig = require('./view-rig');
var View = require('../../minigame/js/view');
var V = require('../../minigame/js/viewposes');
var D = require('../../minigame/js/data');
var Hands = require('../../minigame/js/hands');
var m4 = M.m4;

/* --------------------------------------------------------- small renderer */

var COMMON = 'precision highp float;\n' +
  'uniform vec3 uSun, uSunC; uniform float uNight;\n' +
  'vec3 sky(vec3 d, float r) { float h = d.y, k = 0.04 + r * 0.7; vec3 up = mix(vec3(0.42, 0.58, 0.86), vec3(0.72, 0.80, 0.92), exp(-max(h, 0.0) * 3.0));\n' +
  '  vec3 g = mix(vec3(0.50, 0.52, 0.55), vec3(0.20, 0.19, 0.19), clamp(-h * 1.5, 0.0, 1.0)); vec3 c = mix(g, up, smoothstep(-k, k, h)); return mix(c, c * vec3(0.05, 0.07, 0.13), uNight); }\n' +
  'vec3 tone(vec3 x) { x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2)); }\n';
var VS = 'attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; attribute vec2 aMR; uniform mat4 uM, uW, uP; varying vec3 vP, vN, vC; varying vec2 vMR;\n' +
  'void main() { vec4 p = uM * vec4(aPos, 1.0); vP = (uW * p).xyz; vN = mat3(uW) * (mat3(uM) * aNrm); vC = aCol; vMR = aMR; gl_Position = uP * p; }';
var FS = COMMON + 'uniform vec3 uEye, uL, uLC, uTint; uniform float uFlat; varying vec3 vP, vN, vC; varying vec2 vMR;\n' +
  'float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.1416 * d * d); }\n' +
  'void main() {\n  vec3 N = normalize(vN), E = normalize(uEye - vP); if (!gl_FrontFacing) N = -N;\n  float nv = max(dot(N, E), 0.02), r = clamp(vMR.y, 0.08, 1.0), a = r * r;\n' +
  '  vec3 alb = vC * uTint, F0 = mix(vec3(0.04), alb, vMR.x), dif = alb * (1.0 - vMR.x);\n' +
  '  vec3 amb = mix(sky(vec3(0.0, -1.0, 0.0), 1.0), sky(vec3(0.0, 1.0, 0.0), 1.0), 0.5 + 0.5 * N.y);\n' +
  '  vec3 H = normalize(uSun + E); float nl = max(dot(N, uSun), 0.0);\n' +
  '  vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, E), 0.0), 5.0);\n' +
  '  vec3 c = dif * (amb * 0.8 + uSunC * nl) + uSunC * nl * F * ggx(max(dot(N, H), 0.0), a) * 0.25 / max(nv, 0.25);\n' +
  '  c += sky(reflect(-E, N), r) * (F0 + (max(vec3(1.0 - r), F0) - F0) * pow(1.0 - nv, 5.0)) * 0.9;\n' +
  '  vec3 L = uL - vP; float d2 = dot(L, L); c += dif * uLC * max(dot(N, normalize(L)), 0.0) / (1.0 + d2 * 20.0);\n' +
  '  gl_FragColor = vec4(tone(c), 1.0);\n}';
var BVS = 'attribute vec2 aPos; varying vec2 v; void main() { v = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }';
/** Sky, a paved court and a few walls: enough to judge composition, movement and the zoom. */
var BFS = COMMON + 'varying vec2 v; uniform vec3 uEye, uR, uU, uF; uniform vec2 uK; uniform vec4 uLedge;\n' +
  'float box(vec3 o, vec3 d, vec3 c, vec3 h, out vec3 n) { vec3 m = 1.0 / d, k = abs(m) * h, a = -m * (o - c) - k, b = -m * (o - c) + k; float t = max(max(a.x, a.y), a.z), u = min(min(b.x, b.y), b.z);\n' +
  '  if (t > u || t < 0.0) return 1e5; n = -sign(d) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz); return t; }\n' +
  'void main() {\n  vec3 d = normalize(uF + uR * v.x * uK.x + uU * v.y * uK.y), c = sky(d, 0.0), n, nn, p; float t = 1e5, s;\n' +
  '  vec3 alb = vec3(0.4);\n  if (d.y < 0.0) { t = -uEye.y / d.y; p = uEye + d * t; vec2 q = fract(p.xz / 1.2), g = step(vec2(0.03), q); alb = vec3(0.32, 0.33, 0.36) * (0.75 + 0.25 * g.x * g.y) * (0.9 + 0.1 * fract(sin(dot(floor(p.xz / 1.2), vec2(12.98, 78.2))) * 4375.5)); n = vec3(0.0, 1.0, 0.0); }\n' +
  '  s = box(uEye, d, vec3(-5.0, 1.4, -13.0), vec3(3.0, 1.4, 0.4), nn); if (s < t) { t = s; n = nn; alb = vec3(0.55, 0.53, 0.5); }\n' +
  '  s = box(uEye, d, vec3(4.5, 0.6, -9.0), vec3(0.6, 0.6, 0.6), nn); if (s < t) { t = s; n = nn; alb = vec3(0.30, 0.13, 0.07); }\n' +
  '  s = box(uEye, d, vec3(6.5, 2.2, -16.0), vec3(1.8, 2.2, 1.0), nn); if (s < t) { t = s; n = nn; alb = vec3(0.40, 0.09, 0.06); }\n' +
  '  s = box(uEye, d, vec3(0.6, 0.9, -24.0), vec3(0.25, 0.9, 0.25), nn); if (s < t) { t = s; n = nn; alb = vec3(0.08, 0.08, 0.1); }\n' +
  '  if (uLedge.w > 0.0) { s = box(uEye, d, vec3(uLedge.x, uLedge.w * 0.5, uLedge.z), vec3(1.6, uLedge.w * 0.5, 0.9), nn); if (s < t) { t = s; n = nn; p = uEye + d * t; alb = vec3(0.36, 0.33, 0.29) * (0.85 + 0.15 * step(0.04, fract(p.x / 0.6))); } }\n' +
  '  if (t < 1e4) { vec3 k = alb * (sky(n, 1.0) * 0.8 + uSunC * max(dot(n, uSun), 0.0)); c = mix(k, sky(vec3(d.x, 0.02, d.z), 0.0), 1.0 - exp(-t * 0.012)); }\n' +
  '  gl_FragColor = vec4(tone(c), 1.0);\n}';

function Mini(canvas) {
  var gl = this.gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
  this.P = { canvas: canvas }; this.q = []; this.lights = []; this.night = 0;
  this.scene = { env: { sky: [0.7, 0.8, 0.95], sunCol: [1.2, 1.1, 0.95], exposure: 1 } };
  this.prog = this.program(VS, FS, ['aPos', 'aNrm', 'aCol', 'aMR']);
  this.back = this.program(BVS, BFS, ['aPos']);
  this.tri = this.buf(new Float32Array([-1, -1, 3, -1, -1, 3]), gl.ARRAY_BUFFER);
  this.sun = [0.45, 0.72, 0.5]; var l = Math.sqrt(this.sun[0] * this.sun[0] + this.sun[1] * this.sun[1] + this.sun[2] * this.sun[2]); for (var i = 0; i < 3; i++) this.sun[i] /= l;
}
Mini.prototype.buf = function (d, k) { var gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); return b; };
Mini.prototype.program = function (vs, fs, at) {
  var gl = this.gl, p = gl.createProgram(), u = {};
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
  at.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
  return { p: p, u: u };
};
Mini.prototype.mesh = function (m) {
  if (m._b) return m._b;
  var A = this.gl.ARRAY_BUFFER;
  return (m._b = { p: this.buf(m.pos, A), n: this.buf(m.nrm, A), c: this.buf(m.col, A), g: this.buf(m.mr, A), i: this.buf(m.idx, this.gl.ELEMENT_ARRAY_BUFFER), k: m.idx.length });
};
Mini.prototype.begin = function () { this.q.length = 0; this.lights.length = 0; };
Mini.prototype.setProbe = function () {};
Mini.prototype.addLight = function (x, y, z, rad, r, g, b) { this.lights.push([x, y, z, r, g, b]); };
Mini.prototype.draw = function () {};
Mini.prototype.drawModel = function (md, mat, o) {
  for (var i = 0; i < md.nodes.length; i++) for (var k = 0; k < md.nodes[i].m.length; k++) this.q.push({ b: this.mesh(md.meshes[md.nodes[i].m[k]]), m: m4.multiply(new Float32Array(16), mat, o.pose.subarray(i * 16, i * 16 + 16)), tint: o.tint });
};
Mini.prototype.drawSkin = function (sk, B, o) {
  var me = this;
  sk.meshes.forEach(function (m) {
    var n = m.pos.length / 3, P2 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), i, k, c, w, j, gl = me.gl, b = me.mesh(m);
    for (i = 0; i < n; i++) for (k = 0; k < 4; k++) {
      w = m.weights[i * 4 + k]; if (!w) continue; j = m.joints[i * 4 + k] * 12;
      for (c = 0; c < 3; c++, j += 4) {
        P2[i * 3 + c] += w * (B[j] * m.pos[i * 3] + B[j + 1] * m.pos[i * 3 + 1] + B[j + 2] * m.pos[i * 3 + 2] + B[j + 3]);
        N2[i * 3 + c] += w * (B[j] * m.nrm[i * 3] + B[j + 1] * m.nrm[i * 3 + 1] + B[j + 2] * m.nrm[i * 3 + 2]);
      }
    }
    var p = me.buf(P2, gl.ARRAY_BUFFER), q = me.buf(N2, gl.ARRAY_BUFFER);
    me.q.push({ b: { p: p, n: q, c: b.c, g: b.g, i: b.i, k: b.k }, m: m4.create(), tint: null, once: [p, q] });
  });
};
Mini.prototype.render = function (cam, vmProj, cw) {
  var gl = this.gl, u, k, i, me = this, L = this.lights[0];
  function common(q) { gl.uniform3fv(q.u.uSun, me.sun); gl.uniform3f(q.u.uSunC, 1.25 * (1 - me.night * 0.93), 1.12 * (1 - me.night * 0.92), 0.95 * (1 - me.night * 0.86)); gl.uniform1f(q.u.uNight, me.night); gl.uniform3fv(q.u.uEye, cam.pos); }
  gl.viewport(0, 0, this.P.canvas.width, this.P.canvas.height);
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
  gl.useProgram(this.back.p); common(this.back); u = this.back.u;
  gl.uniform3fv(u.uR, cam.right); gl.uniform3fv(u.uU, cam.up); gl.uniform3fv(u.uF, cam.fwd);
  k = Math.tan(cam.fovY / 2); gl.uniform2f(u.uK, k * cam.aspect, k); gl.uniform4fv(u.uLedge, this.ledge || [0, 0, 0, 0]);
  for (i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  gl.enableVertexAttribArray(0); gl.bindBuffer(gl.ARRAY_BUFFER, this.tri); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(this.prog.p); common(this.prog); u = this.prog.u;
  gl.uniformMatrix4fv(u.uP, false, vmProj); gl.uniformMatrix4fv(u.uW, false, cw);
  if (L) { gl.uniform3f(u.uL, L[0], L[1], L[2]); gl.uniform3f(u.uLC, L[3] * 3, L[4] * 3, L[5] * 3); } else { gl.uniform3f(u.uL, 0, 0, 0); gl.uniform3f(u.uLC, 0, 0, 0); }
  for (i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  this.q.forEach(function (q) {
    gl.uniformMatrix4fv(u.uM, false, q.m); gl.uniform3fv(u.uTint, q.tint || [1, 1, 1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.b.p); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.b.n); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.b.c); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.b.g); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.b.i); gl.drawElements(gl.TRIANGLES, q.b.k, gl.UNSIGNED_SHORT, 0);
    if (q.once) q.once.forEach(function (b) { gl.deleteBuffer(b); });
  });
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
};

/* ----------------------------------------------------------------- scenes */

function Cam() { this.pos = [0, 1.62, 0]; this.yaw = this.pitch = this.roll = 0; this.fovY = 1; this.aspect = 2; this.right = [1, 0, 0]; this.up = [0, 1, 0]; this.fwd = [0, 0, -1]; }
Cam.prototype.update = function (aspect) {
  this.aspect = aspect;
  var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch), c = Math.cos(this.roll), s = Math.sin(this.roll), R = [cy, 0, -sy], U = [sy * sp, cp, cy * sp], i;
  this.fwd = [-sy * cp, sp, -cy * cp];
  for (i = 0; i < 3; i++) { this.right[i] = R[i] * c + U[i] * s; this.up[i] = U[i] * c - R[i] * s; }
};

/** scene name -> fn(player, game, frame): called before every frame; time 0 = after a second of standing still. */
var SCENES = {
  hip: function () {},
  aim: function (p, g, f) { if (f === 0) p.input.ads = true; },
  sprint: function (p, g, f) { p.wantSprint = true; p.input.mz = -1; },
  run: function (p, g, f) { p.input.mz = -1; },
  strafe: function (p, g, f) { p.input.mx = 1; },
  crouch: function (p, g, f) { p.input.crouch = true; },
  slide: function (p, g, f) { p.input.mz = -1; p.wantSlide = true; },
  reload: function (p, g, f) { if (f === 0) { p.cur().ammo = 0; g.view.gone = !!g.view.kit.c.spent; p.input.reload = true; } },
  refill: function (p, g, f) { if (f === 0) { p.cur().ammo--; p.input.reload = true; } },
  shot: function (p, g, f) { p.input.fire = f < 2; },
  burst: function (p, g, f) { p.input.fire = true; },
  aimshot: function (p, g, f) { p.input.ads = true; p.input.fire = f > 30 && f < 32; },
  draw: function (p, g, f) { if (f === 0) { g.home = p.slot; p.slot = (p.slot + 1) % 3; } if (f === 60) p.input.slot = g.home; },
  melee: function (p, g, f) { p.input.fire = true; },
  guard: function (p, g, f) { p.input.ads = f < 2; },
  util: function (p, g, f) { if (f === 0) p.input.util = true; },
  jump: function (p, g, f) { if (f === 0) p.input.jump = true; },
  climb: function (p, g, f) { if (f === 0) { p.climb(g.ledge); mini.ledge = [p.x, 0, p.z - 1.2, g.ledge]; } },
  wall: function (p, g, f) { g.world.wall = 0.45; },
  turn: function (p, g, f) { if (f < 24) p.yaw += 0.07; },
  hurt: function (p, g, f) { if (f === 0) p.hurt(40, 0.7, 0.7); },
  wade: function (p, g, f) { p.wade = 0.5; p.input.mz = -0.5; },
  idle: function (p, g, f) {},
  ready: function (p, g, f) { if (f === 0) g.view.reset(p); }
};

var mini = null, HZ = 60;

function slotOf(id) { var k = D.WEAPONS[id].kind; return k === 'melee' ? 2 : (['sidekick', 'zip', 'verdict'].indexOf(id) >= 0 ? 1 : 0); }

/** Run a scene and hand every wanted moment to fn(view, game, time). */
function play(o, fn) {
  var ids = { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: o.util || 'frag' }, s = slotOf(o.id), g, p, v, f, n = 0, t = (o.times || [0]).slice().sort(function (a, b) { return a - b; }), sc = SCENES[o.scene || 'hip'];
  ids[['primary', 'secondary', 'melee'][s]] = o.id;
  g = P.game(ids); p = g.player; p.slot = s; p.courier = o.courier || 'ibis';
  v = g.view = new View(g); v.reset(p);
  if (o.hip) v.kit.hip = Hands.F.make(o.hip[0], o.hip[1], o.hip[2], o.hip[3] * M.DEG, o.hip[4] * M.DEG, o.hip[5] * M.DEG);
  if (o.pitch) p.pitch = o.pitch;
  g.ledge = o.ledge || 1.1; mini.ledge = null;
  g.run(1.6, v, HZ, function () { if (n++ % 6 === 0) draw(v, g, null); });
  for (f = 0, n = 0; n < t.length; f++) {
    while (n < t.length && f / HZ >= t[n] - 1e-6) { draw(v, g, o); fn(v, g, t[n]); n++; }
    sc(p, g, f);
    g.step(1 / HZ, v);
    if (f % 2) draw(v, g, null);
  }
}

var cam = new Cam();
/** One frame; without o only the state advances (nothing is drawn). */
function draw(v, g, o) {
  var c = mini.P.canvas, p = g.player;
  mini.begin();
  v.applyCamera(cam, p); cam.update(c.width / c.height);
  v.drawViewmodel(mini, cam, p, { spriteVm: function () {} });
  if (!o) { mini.q.forEach(function (q) { if (q.once) q.once.forEach(function (b) { mini.gl.deleteBuffer(b); }); }); return; }
  mini.night = o.night ? 1 : 0;
  if (o.orbit) { mini.render(cam, orbit(o.orbit, v, c.width / c.height), v.cw); return; }
  mini.render(cam, v.vmProj, v.cw);
  v.drawOverlay(mini);
}

/** Look at a hand from outside: q = { at: 0 left | 1 right, yaw (0 = from behind, 90 = from the left), pitch, d, fov, ahead: metres in front of the hand }. */
function orbit(q, v, aspect) {
  var P = m4.create(), E = m4.create(), h = v.hand[q.at === undefined ? 1 : q.at].f, a = (q.yaw || 0) * M.DEG, b = (q.pitch || 0) * M.DEG, d = q.d || 0.45, at = [h[0], h[1], h[2] - (q.ahead || 0)];
  m4.perspective(P, (q.fov || 40) * M.DEG, aspect, 0.01, 10);
  m4.lookAt(E, at[0] - Math.sin(a) * Math.cos(b) * d, at[1] + Math.sin(b) * d, at[2] + Math.cos(a) * Math.cos(b) * d, at[0], at[1], at[2], 0, 1, 0);
  return m4.multiply(m4.create(), P, E);
}

function load(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }); }

window.__view = {
  V: V, D: D, M: M,
  start: function (files) {
    var c = document.createElement('canvas'), real = { models: {}, skins: {} }, jobs = [];
    document.body.appendChild(c);
    mini = new Mini(c);
    (files.models || []).forEach(function (u) { jobs.push(load(u).then(function (b) { var d = Rig.read(b), k; for (k in d.models) if (!files.only || files.only.indexOf(k) >= 0) real.models[k] = d.models[k]; })); });
    Object.keys(files.skins || {}).forEach(function (id) { jobs.push(load(files.skins[id]).then(function (b) { real.skins[id] = Rig.read(b); })); });
    return Promise.all(jobs).then(function () { P.standIns(real); return Object.keys(real.models).concat(Object.keys(real.skins)); });
  },
  /** o = list of { id, scene, times, util, label } or one of them; opt = { cols, w, h, scale } */
  sheet: function (list, opt) {
    var cells = [], c = mini.P.canvas, w = opt.w || 812, h = opt.h || 375, k = opt.scale || 1, cols = opt.cols || 4, W = Math.round(w * k), H = Math.round(h * k), s = document.createElement('canvas'), x = s.getContext('2d'), n = 0;
    c.width = w; c.height = h;
    list = [].concat(list);
    list.forEach(function (o) { n += (o.times || [0]).length; });
    s.width = W * Math.min(cols, n); s.height = H * Math.ceil(n / cols);
    n = 0;
    list.forEach(function (o) {
      play(o, function (v, g, t) {
        var X = (n % cols) * W, Y = Math.floor(n / cols) * H;
        x.drawImage(c, X, Y, W, H);
        if (v.scope < 0.5) { x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(X + W / 2 - 5, Y + H / 2 - 0.5, 10, 1); x.fillRect(X + W / 2 - 0.5, Y + H / 2 - 5, 1, 10); }
        x.font = '12px sans-serif'; x.fillStyle = '#000'; x.fillText((o.label || o.id + ' ' + (o.scene || 'hip')) + ' ' + t.toFixed(2), X + 7, Y + 15); x.fillStyle = '#fff'; x.fillText((o.label || o.id + ' ' + (o.scene || 'hip')) + ' ' + t.toFixed(2), X + 6, Y + 14);
        x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
        n++;
      });
    });
    return s.toDataURL('image/jpeg', 0.9);
  }
};
