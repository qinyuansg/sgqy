'use strict';
/**
 * Film strips of the run-time animation (js/anim.js), driven by small scripted movements without the game.
 *   node tools/tests/anim_view.js out.png [--clips file] [--skin ibis.bin] [--models arms.bin] [--weapon Sunspindle] [--n 8] [--view side,q] [--size 150x230] [--cloth 1] [--wind 1.7,0.8] scene scene ...
 * Scenes: see SCENES. Every scene gives one row per view.
 */
var path = require('path');
var D = require('./anim_draw'), K = require('./anim_kit'), Anim = require('../../minigame/js/anim'), Cloth = require('../../minigame/js/cloth');

var RUN = { f: 5.2, b: 4.1, l: 4.7, r: 4.7 };

/** A floor made of boxes [x0, z0, x1, z1, top]. */
function floorOf(boxes) {
  return function (x, z, y) { var h = 0, i, b; for (i = 0; i < boxes.length; i++) { b = boxes[i]; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && b[4] <= y + 0.4 && b[4] > h) h = b[4]; } return h; };
}
/** six steps as in the courts, 0.18 m high and 0.5 m deep, towards -z from z = 0 */
var STAIRS = []; for (var i = 0; i < 6; i++) STAIRS.push([-2, -9, 2, -i * 0.5, 0.18 * (i + 1)]);

function mover(vx, vz, o) {
  o = o || {};
  return function (I, t, S) {
    var a = o.acc || 30, tx = vx, tz = vz, dx, dz, l;
    if (o.path) { var p = o.path(t); tx = p[0]; tz = p[1]; }
    dx = tx - I.vx; dz = tz - I.vz; l = Math.sqrt(dx * dx + dz * dz);
    if (l > a * S.dt) { dx *= a * S.dt / l; dz *= a * S.dt / l; }
    I.vx += dx; I.vz += dz;
  };
}

var SCENES = {
  idle: { t: [0, 4], up: 0 }, ease: { t: [1, 4], up: 0, set: function (I) { I.relax = 1; } }, aim: { t: [0, 1], up: 1 }, ads: { t: [0.4, 1.2], up: 1, ads: 1 },
  aim_up: { t: [0.5, 1], up: 1, pitch: 0.9 }, aim_down: { t: [0.5, 1], up: 1, pitch: -0.8 },
  walk: { t: [1, 2.05], run: mover(0, -1.4) }, jog: { t: [1, 1.75], run: mover(0, -3.2), up: 1, ads: 1 }, run: { t: [1, 1.67], run: mover(0, -5.2) }, sprint: { t: [1, 1.6], run: mover(0, -7.2), sprint: 1 },
  back: { t: [1, 1.7], run: mover(0, 4.1), up: 1 }, left: { t: [1, 1.7], run: mover(-4.7, 0), up: 1 }, right: { t: [1, 1.7], run: mover(4.7, 0), up: 1 },
  diag: { t: [1, 1.7], run: mover(3.5, -3.5), up: 1 }, diagb: { t: [1, 1.7], run: mover(-3, 3), up: 1 },
  start: { t: [0.45, 1.0], run: mover(0, 0, { path: function (t) { return t < 0.5 ? [0, 0] : [0, -5.2]; } }), up: 1 },
  dash: { t: [0.5, 0.95], run: mover(0, 0, { path: function (t) { return t < 0.5 ? [0, 0] : [0, -7.2]; } }), set: function (I) { I.sprint = I.vz < -5.5 ? 1 : 0; } },
  stop: { t: [0.95, 1.6], run: mover(0, 0, { path: function (t) { return t < 1 ? [0, -5.2] : [0, 0]; }, acc: 36 }), up: 1 },
  cut: { t: [0.95, 1.5], run: mover(0, 0, { path: function (t) { return t < 1 ? [-4.7, 0] : [4.7, 0]; } }), up: 1 },
  turn: { t: [0.2, 1.6], up: 1, yaw: function (t) { return t < 0.3 ? 0 : Math.min(1.7, (t - 0.3) * 2.6); } },
  crouch: { t: [0, 0.6], up: 1, set: function (I, t) { I.crouch = t > 0.05 ? 1 : 0; } }, crouched: { t: [1, 4], up: 1, crouch: 1 }, crouchwalk: { t: [1, 1.8], up: 1, crouch: 1, run: mover(0, -2.1) },
  wade: { t: [1, 1.9], run: mover(0, -2.8), wade: 0.35, up: 1 },
  slide: { t: [0.95, 1.8], sprint: 1, run: function (I, t, S) { if (t < 1) I.vz = -7.2; else { I.slide = 1; I.crouch = 1; I.sprint = 0; I.vz = Math.min(-2.6, -7.6 + 3.1 * (t - 1)); } }, up: 1 },
  jump: { t: [0.95, 1.95], run: function (I, t, S) { I.vz = -5.2; if (t > 1 && !S.j) { S.j = 1; I.vy = 3.55; I.ground = 0; } }, up: 1 },
  tuck: { t: [0.95, 1.95], run: function (I, t, S) { I.vz = -5.2; I.crouch = t > 1.05 && t < 1.7 ? 1 : 0; if (t > 1 && !S.j) { S.j = 1; I.vy = 3.55; I.ground = 0; } }, up: 1 },
  drop: { t: [0.05, 1.1], y: 2.2, run: function (I, t, S) { I.ground = I.y > 0.001 ? 0 : 1; }, up: 1 },
  stairs: { t: [0.6, 1.4], floor: STAIRS, z: 1.6, run: mover(0, -3.5), up: 1 }, stairs_down: { t: [0.5, 1.3], floor: STAIRS, z: -4.4, yaw: function () { return Math.PI; }, run: mover(0, 3.5), up: 1 },
  stairs_run: { t: [0.5, 1.1], floor: STAIRS, z: 2.6, run: mover(0, -5.2), up: 1 }, stairs_run_down: { t: [0.5, 1.1], floor: STAIRS, z: -5.2, yaw: function () { return Math.PI; }, run: mover(0, 5.2), up: 1 },
  stairs_stand: { t: [0, 1], floor: STAIRS, z: -0.72, up: 1 }, stairs_side: { t: [0.4, 1.2], floor: STAIRS, z: -1.2, x: -1.8, yaw: function () { return -Math.PI / 2; }, run: mover(3, -0.3), up: 1 },
  edge: { t: [0.7, 1.5], floor: [[-9, -9, 9, 0, 0.96]], y: 0.96, z: -3.5, yaw: function () { return Math.PI; }, run: mover(0, 0, { path: function (t) { return t < 0.7 ? [0, 5.2] : [0, 0]; }, acc: 36 }), up: 1 },
  mantle: { t: [0.35, 1.05], floor: [[-3, -9, 3, -2.3, 1.1]], run: function (I, t, S) {
    if (t < 0.4) { I.vz = -5.2; return; }
    if (!S.m && t < 0.95) { S.m = 1; I.mantle = { t: 0, dur: 0.45, y0: 0, y1: 1.1, x0: I.x, z0: I.z, dx: 0, dz: -1, d: 0.46, rise: 0.64 }; }
    var m = I.mantle; if (!m) { I.vz = 0; return; }
    m.t += S.dt; var u = Math.min(1, m.t / m.dur), z = I.z, k = Math.min(1, u / 0.64); I.y = 1.1 * k * k * (3 - 2 * k);
    k = Math.max(0, (u - 0.36) / 0.64); I.z = m.z0 - m.d * k * (0.45 + 0.55 * k); I.vz = 0; I.vy = 0; if (u >= 1) { I.mantle = null; S.y = 1.1; } S.fixed = 1;
  } },
  reload: { t: [0.1, 1.95], up: 1, set: function (I, t) { I.reload = t < 0.1 ? -1 : Math.min(1, (t - 0.1) / 1.9); if (I.reload >= 1) I.reload = -1; } },
  fire: { t: [0.45, 0.75], up: 1, set: function (I, t, S, A) { if (t > 0.5 && !S.f) { S.f = 1; A.fire(S.kick || 1.2); } } },
  hit: { t: [0.48, 0.9], up: 1, set: function (I, t, S, A) { if (t > 0.5 && !S.f) { S.f = 1; A.hit(0.3, 1, 1); } } },
  stun: { t: [0.5, 2.5], set: function (I) { I.stun = 1; } }, draw: { t: [0, 0.4], up: 1, set: function (I, t) { I.draw = Math.max(0, 1 - t / 0.3); } },
  stow: { t: [0.2, 1.1], up: 0, set: function (I, t) { I.stow = t > 0.3 ? 1 : 0; I.relax = 1; } },
  act: { t: [0.0, 1.2], up: 1, set: function (I, t, S, A) { if (!S.f) { S.f = 1; A.play(S.clip); } } }
};

/** Simple stand-ins for weapons without a model: rods [from, to, radius, radius] and the grips. */
var STANDIN = {
  mallet: { rods: [[[0, 0, 0.44], [0, 0, -0.52], 0.017, 0.019], [[0, -0.10, -0.60], [0, 0.10, -0.60], 0.075, 0.075]], sock: { GripR: [0, 0, 0], GripL: [0, 0, 0.32] } },
  knife: { rods: [[[0, 0, 0.05], [0, 0, -0.06], 0.013, 0.015], [[0, 0.005, -0.06], [0, 0.01, -0.27], 0.014, 0.004]], sock: { GripR: [0, 0, 0] } },
  fan: { rods: [[[0, 0, 0.05], [0, 0, -0.08], 0.014, 0.016], [[0, 0, -0.08], [0, 0.0, -0.36], 0.018, 0.03]], sock: { GripR: [0, 0, 0] } },
  pistol: { rods: [[[0, -0.05, 0.02], [0, 0.05, 0], 0.016, 0.018], [[0, 0.06, 0.05], [0, 0.06, -0.24], 0.02, 0.016]], sock: { GripR: [0, 0, 0], Sight: [0, 0.09, 0.03], Muzzle: [0, 0.06, -0.24], Mag: [0, -0.05, 0.01] } },
  launcher: { rods: [[[0, 0.095, 0.38], [0, 0.095, -0.46], 0.06, 0.055], [[0, -0.05, 0.03], [0, 0.05, 0], 0.016, 0.018]], sock: { GripR: [0, 0, 0], GripL: [0, 0.02, -0.26], Muzzle: [0, 0.095, -0.46], Mag: [0, 0.095, -0.40] } }
};
function standin(id) {
  var o = { pos: [], nrm: [], idx: [], col: [], sock: STANDIN[id].sock };
  STANDIN[id].rods.forEach(function (r) {
    var c = D.capsule(r[0], r[1], r[2], r[3], 10), b = o.pos.length / 3, i;
    for (i = 0; i < c.pos.length; i++) { o.pos.push(c.pos[i]); o.nrm.push(c.nrm[i]); }
    for (i = 0; i < c.pos.length / 3; i++) o.col.push([0.72, 0.52, 0.24]);
    for (i = 0; i < c.idx.length; i++) o.idx.push(c.idx[i] + b);
  });
  return o;
}

if (require.main === module) {
  var a = process.argv.slice(2), out = null, o = { clips: path.join(__dirname, '../../minigame/sub/core/clips.bin'), skin: '', models: '', weapon: '', n: 8, view: 'side,q', size: '150x230', cls: '', h: 1.05, kick: 1.2, cloth: '', wind: '1.7,0.85' }, names = [];
  for (i = 0; i < a.length; i++) { if (a[i].slice(0, 2) === '--') o[a[i].slice(2)] = a[++i]; else if (!out) out = a[i]; else names.push(a[i]); }
  var C = K.loadClips(o.clips), lib = Anim.library(C), skin = o.skin ? D.loadSkin(o.skin) : D.dummy(C.joints, C.pos), skel = o.skin ? skin.doc.skel : { names: C.joints, pos: C.pos };
  var gun = o.weapon ? (STANDIN[o.weapon] ? standin(o.weapon) : D.loadModel(o.models, o.weapon)) : null, views = o.view.split(','), n = +o.n, w = +o.size.split('x')[0], h = +o.size.split('x')[1];
  var cv = new D.Canvas(w * n, h * names.length * views.length, null, 2), row = 0;
  var EYE = { side: [-4, 0.25, 0], right: [4, 0.25, 0], front: [0, 0.25, -4], back: [0, 0.25, 4], q: [-2.6, 1.2, -3], q2: [2.6, 1.2, -3], bq: [2.2, 1.3, 3], top: [0, 5, 0.01] };
  var grip = { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null };
  if (gun) { var sk = gun.sock; grip.R = sk.GripR || [0, 0, 0]; grip.L = sk.GripL || sk.Support || null; grip.mag = sk.Mag || null; grip.sight = sk.Sight || null; grip.muzzle = sk.Muzzle || null; }
  var tails = null, wind = o.wind.split(',');
  if (o.cloth) { var ks = o.skin && skin.doc.sock.scarfA ? skin.doc.sock : { scarfA: { j: 2, p: [-0.045, 1.492, 0.112] }, scarfB: { j: 2, p: [0.05, 1.486, 0.11] } }, sf = (o.skin && skin.doc.scarf) || { len: 1.2, w: 0.24 }; tails = [{ j: ks.scarfA.j, p: ks.scarfA.p, len: sf.len, w: sf.w }, { j: ks.scarfB.j, p: ks.scarfB.p, len: sf.len * 0.86, w: sf.w }]; tails.back = sf.back; }
  names.forEach(function (full) {
    var part = full.split(':'), sc = SCENES[part[0]];
    if (part[2]) { sc = Object.create(sc); sc.t = [0, +part[2]]; }                    // act:<clip>:<seconds to show>
    var T = play(lib, skel, sc, { clip: part[1], cls: o.cls || (gun ? 'long' : 'none'), grip: grip, kick: +o.kick, tails: tails, wind: [+wind[0], +wind[1]] }, n);
    views.forEach(function (v) {
      T.forEach(function (f, i) {
        var e = EYE[v], c = f.at, box = sc.floor || [];
        cv.port(i * w, row * h, w - 1, h - 1);
        cv.view([c[0] + e[0], c[1] + 0.92 + e[1], c[2] + e[2]], [c[0], c[1] + 0.92, c[2]], { ortho: +o.h });
        cv.ground(Math.round(c[0] * 2) / 2, Math.round(c[2] * 2) / 2, 2, 0.25, 0, 0, 0);
        box.forEach(function (b) { cv.box([Math.max(b[0], c[0] - 0.7), 0, Math.max(b[1], c[2] - 1.6), Math.min(b[2], c[0] + 0.7), b[4], Math.min(b[3], c[2] + 1.6)], [0.55, 0.53, 0.5]); });
        var m = D.pose(skin, f.bones);
        cv.shadow(m.pos, skin.idx, 0);
        cv.mesh(m.pos, m.nrm, skin.idx, function (q) { return skin.col[q]; });
        f.cloth.forEach(function (c) { cv.shadow(c.pos, c.idx, 0); cv.mesh(c.pos, c.nrm, c.idx, [0.78, 0.16, 0.12]); });
        if (gun) { var g = D.place(gun, f.weapon); cv.mesh(g.pos, g.nrm, gun.idx, function (q) { return gun.col[q]; }); }
        cv.text(i ? f.t.toFixed(2) : full + ' ' + v, i * w + 4, row * h + 4);
      });
      row++;
    });
  });
  cv.save(out); console.log(out + ' ' + cv.w + 'x' + cv.h);
}

/** Runs a scene at 60 Hz and returns n snapshots between sc.t[0] and sc.t[1]. */
function play(lib, skel, sc, S, n, each) {
  var A = new Anim(lib, skel), I = Anim.input(), t = 0, dt = S.step || 1 / 60, out = [], next = 0, i, lag = 0, lagV = 0, C = S.tails ? new Cloth(skel, S.tails, S.tails.back) : null, floor = sc.floor ? floorOf(sc.floor) : function () { return 0; };
  S.dt = dt; S.y = undefined;
  I.x = sc.x || 0; I.z = sc.z || 0; I.y = sc.y || 0; I.cls = S.cls; I.grip = S.grip; I.up = sc.up === undefined ? 0 : sc.up; I.ads = sc.ads || 0; I.pitch = sc.pitch || 0; I.crouch = sc.crouch || 0; I.wade = sc.wade || 0; I.sprint = sc.sprint || 0;
  I.floor = floor;
  while (next < n && t < 20) {
    if (sc.yaw) I.yaw = sc.yaw(t);
    S.fixed = 0;
    if (sc.run) sc.run(I, t, S, A);
    if (sc.set) sc.set(I, t, S, A);
    if (!S.fixed) {
      I.x += I.vx * dt; I.z += I.vz * dt;
      if (!I.ground) { I.vy -= 9.81 * dt; I.y += I.vy * dt; if (I.y <= 0) { I.y = 0; I.ground = 1; I.vy = 0; } }
      else if (sc.floor) {                                                       // steps are taken and smoothed as in the simulation
        var g = -9, top = S.y === undefined ? I.y : S.y; for (i = -2; i <= 2; i++) g = Math.max(g, floor(I.x, I.z + i * 0.165, top));
        if (S.y !== undefined) lag += g - S.y; S.y = g;
        var k = (lagV + 17 * lag) * dt, e = Math.exp(-17 * dt); lag = (lag + k) * e; lagV = (lagV - 17 * k) * e;
        I.y = g - lag; I.lag = lag;
      }
    }
    A.update(dt, I);
    if (C) { Cloth.wind(S.wind ? S.wind[0] : 1.7, S.wind ? S.wind[1] : 0.85, t); C.update(dt, A.bones, I.y, floor); }
    if (each) each(A, I, t, C);
    if (t >= sc.t[0] + (sc.t[1] - sc.t[0]) * (n > 1 ? next / (n - 1) : 0) - 1e-6) {
      out.push({ t: t, bones: new Float32Array(A.bones), weapon: new Float32Array(A.weapon), at: [I.x, I.y, I.z],
        cloth: C ? C.tails.map(function (c) { return { pos: new Float32Array(c.strip.pos), nrm: new Float32Array(c.strip.nrm), idx: c.strip.idx }; }) : [] });
      next++;
    }
    t += dt;
  }
  return out;
}

module.exports = { SCENES: SCENES, play: play, mover: mover, floorOf: floorOf, STAIRS: STAIRS };
