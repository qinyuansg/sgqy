'use strict';
/**
 * Film strips of ActorView: falls, paper double, weapons of the real files. A case named r17 is the 17th of the random falls of the test.
 *   node tools/tests/anim_fall.js out.png [--skin ibis.bin] [--models a.bin,b.bin] [--arms pulsar,sidekick,shiv] [--n 8] [--view side,q] [--size 200x200] [--h 1.05 half height] [--at 0.92 middle] case case ...
 */
var D = require('./anim_draw'), S = require('./anim_stage');

function stairs() { var b = [], i; for (i = 0; i < 6; i++) b.push([-2, 0, -9, 2, 0.17 * (i + 1), -i * 0.3]); return b; }
/** t = [first, last picture] in seconds after the event; pre = seconds before it; go = velocity; hit = [from where the blow goes (dx, dz), power, height] */
var CASES = {
  front: { t: [0, 1.7], hit: [0, 1, 4.5, 1.3] }, back: { t: [0, 1.7], hit: [0, -1, 4.5, 1.3] }, side: { t: [0, 1.7], hit: [1, 0.2, 4.5, 1.3] }, head: { t: [0, 1.7], hit: [0, 1, 8, 1.66] },
  shotgun: { t: [0, 1.7], hit: [0.3, 1, 8, 1.2] }, blast: { t: [0, 1.7], hit: [-0.4, 1, 9, 0.5] }, run: { t: [0, 1.7], go: [0, -5.2], hit: [0, 1, 4.5, 1.3] }, sprint: { t: [0, 1.7], go: [0, -7.2], sprint: 1, hit: [0.6, 1, 4.5, 1.2] },
  strafe: { t: [0, 1.7], go: [4.7, 0], hit: [0, 1, 4.5, 1.3] }, backward: { t: [0, 1.7], go: [0, 4.1], hit: [0, 1, 4.5, 1.3] }, crouch: { t: [0, 1.5], crouch: 1, hit: [0, 1, 4.5, 0.9] }, jump: { t: [0, 1.7], go: [0, -5.2], air: 0.9, hit: [0, 1, 4.5, 1.9] },
  stairs: { t: [0, 1.7], boxes: stairs(), z: -0.75, y: 0.51, hit: [0, 1, 4.5, 1.8] }, wall: { t: [0, 1.7], boxes: [[-3, 0, 0.55, 3, 2.4, 1]], hit: [0, 1, 8, 1.3] }, ledge: { t: [0, 1.7], boxes: [[-3, 0, -4, 3, 0.9, 0.3]], y: 0.9, hit: [0, 1, 8, 2.2] },
  hold: { t: [0, 1], live: 1 }, reload: { t: [0.05, 0.95], live: 1, reload: 1 }, runlive: { t: [0, 0.7], live: 1, go: [0, -5.2] }, sprintlive: { t: [0, 0.6], live: 1, go: [0, -7.2], sprint: 1 }, stroke: { t: [0, 0.7], live: 1, slot: 2, stroke: 1 }, parry: { t: [0, 0.6], live: 1, slot: 2, stroke: 2 },
  drink: { t: [0, 1.2], live: 1, drink: 1 }, toss: { t: [0, 0.6], live: 1, toss: 1 }, echo: { t: [0, 2.6], live: 1, echo: 1 }, melee: { t: [0, 1], live: 1, slot: 2 }, side2: { t: [0, 1], live: 1, slot: 1 }, meleerun: { t: [0, 0.7], live: 1, slot: 2, go: [0, -5.2] },
  aimed: { t: [0, 1], live: 1, ads: 1 }, up: { t: [0, 1], live: 1, ads: 1, pitch: 0.7 }, down: { t: [0, 1], live: 1, ads: 1, pitch: -0.7 }, ready: { t: [0, 1], live: 1, fire: 1 }
};

/** One picture: a copy of everything that was drawn. */
function film(t, at, log, boxes) {
  return { t: t, at: at, boxes: boxes, log: log.map(function (e) { var q = {}, k; for (k in e) q[k] = e[k]; if (e.bones) q.bones = new Float32Array(e.bones); if (e.pose) q.pose = new Float32Array(e.pose); if (e.strip) q.strip = { pos: new Float32Array(e.strip.pos), nrm: new Float32Array(e.strip.nrm), idx: e.strip.idx }; return q; }) };
}

function run(name, o, n, each) {
  var AV = require('../../minigame/js/actor_view'), c = CASES[name], dt = 1 / 60, w = new S.World(c && c.boxes), a = S.actor({ arms: o.arms }), v = new AV(a), r = S.recorder(), t = 0, i, out = [], pre = 1.05, next = 0, ev = false, f;
  if (!c) {
    var q = S.tumble(AV, +name.slice(1)); q.go();
    for (i = 0; next < n; i++) {
      if (i * dt >= 2 * next / (n - 1) - 1e-6) { r.log = []; q.v.draw(r, 0, null); out.push(film(i * dt, [q.v.kit.fall.p.x[0], Math.max(0, q.v.kit.fall.p.x[1] - 0.92), q.v.kit.fall.p.x[2]], r.log, q.w.b)); next++; }
      q.v.update(dt, q.w);
    }
    return out;
  }
  a.z = c.z || 0; a.y = c.y || 0; a.slot = c.slot || 0; a.crouching = !!c.crouch; a.eye = c.crouch ? 1.05 : 1.62; a.sprinting = !!c.sprint; a.ads = c.ads || 0; a.pitch = c.pitch || 0; a.input.fire = !!c.fire;
  if (c.go) { a.vx = c.go[0]; a.vz = c.go[1]; }
  for (t = 0; next < n && t < 12; t += dt) {
    if (a.alive) {
      if (t > (c.go ? 0 : 1e9) || c.go) S.walk(a, dt);
      if (c.air && t > pre - 0.3) { a.onGround = false; a.vy = 3.55 - 9.81 * (t - pre + 0.3); a.y = 3.55 * (t - pre + 0.3) - 4.905 * (t - pre + 0.3) * (t - pre + 0.3); }
      if (a.reloading) { a.reloadT -= dt; if (a.reloadT <= 0) a.reloading = false; }
      if (a.meleeT > 0) a.meleeT -= dt; if (a.drinkT > 0) a.drinkT -= dt; if (a.drawT > 0) a.drawT -= dt;
      if (a.echo) { a.echo.t -= dt; a.echo.x = -1.1; if (a.echo.t > 1.2) { a.echo.vz = -5.2; a.echo.speed = 5.2; a.echo.z += a.echo.vz * dt; a.echo.walkPhase += dt * Math.PI * 2.5; } else { a.echo.vz = 0; a.echo.speed = 0; } if (a.echo.t <= 0) a.echo = null; }
    }
    if (!ev && t >= pre) {
      ev = true;
      if (c.live) {
        if (c.reload) { a.reloading = true; a.reloadT = 1.9; }
        if (c.stroke) { a.meleeT = c.stroke === 1 ? a.slots[2].def.rate : 0.6; a.meleeHit = c.stroke === 1 ? 0.1 : -1; }
        if (c.drink) a.drinkT = 1.2; if (c.toss) a.drawT = 0.35;
        if (c.echo) a.echo = { id: 1, x: -1.1, y: 0, z: 1.5, yaw: 0, eye: 1.62, vx: 0, vz: -5.2, speed: 5.2, walkPhase: 0, t: 2, sliding: false };
      } else {
        f = c.hit; a.alive = false; a.hit = { x: a.x - f[0] * 0.12, y: f[3], z: a.z - f[1] * 0.12, dx: f[0], dy: 0, dz: f[1], head: false, amount: 40, t: 5 };
        v.defeat(null, f[0], f[1], f[2]);
      }
    }
    v.update(dt, w);
    if (each) each(v, a, t - pre);
    if (ev && t - pre >= c.t[0] + (c.t[1] - c.t[0]) * (n > 1 ? next / (n - 1) : 0) - 1e-6) {
      r.log = []; v.draw(r, t, null);
      var b = a.alive ? [a.x, a.y, a.z] : [v.kit.fall.p.x[0], c.y || 0, v.kit.fall.p.x[2]];
      if (c.go) b[1] = c.y || 0; else if (!a.alive) b[1] = Math.max(0, v.kit.fall.p.x[1] - 0.92);
      out.push(film(t - pre, b, r.log, c.boxes));
      next++;
    }
  }
  return out;
}

if (require.main === module) {
  var A = process.argv.slice(2), out = null, o = { skin: '', models: '', arms: '', n: 8, view: 'side,q', size: '200x200', h: 1.05, at: 0.92 }, names = [], i;
  for (i = 0; i < A.length; i++) { if (A[i].slice(0, 2) === '--') o[A[i].slice(2)] = A[++i]; else if (!out) out = A[i]; else names.push(A[i]); }
  var C = S.assets({ skin: o.skin, models: o.models ? o.models.split(',') : [] }), skin = o.skin ? D.loadSkin(o.skin) : D.dummy(C.joints, C.pos), views = o.view.split(','), n = +o.n, w = +o.size.split('x')[0], h = +o.size.split('x')[1], row = 0;
  var cv = new D.Canvas(w * n, h * names.length * views.length, null, 2), meshes = {};
  var EYE = { side: [-4, 0.25, 0], right: [4, 0.25, 0], front: [0, 0.25, -4], back: [0, 0.25, 4], q: [-2.6, 1.2, -3], q2: [2.6, 1.2, -3], bq: [2.2, 1.3, 3], top: [0, 5, 0.01] };
  names.forEach(function (name) {
    var T = run(name, { arms: o.arms ? o.arms.split(',') : null }, n);
    views.forEach(function (vw) {
      T.forEach(function (f, i) {
        var e = EYE[vw], c = f.at;
        cv.port(i * w, row * h, w - 1, h - 1);
        cv.view([c[0] + e[0], c[1] + +o.at + e[1], c[2] + e[2]], [c[0], c[1] + +o.at, c[2]], { ortho: +o.h });
        cv.ground(Math.round(c[0] * 2) / 2, Math.round(c[2] * 2) / 2, 2, 0.25, 0, 0, 0);
        (f.boxes || []).forEach(function (b) { cv.box([Math.max(b[0], c[0] - 0.8), b[1], Math.max(b[2], c[2] - 1.6), Math.min(b[3], c[0] + 0.8), b[4], Math.min(b[5], c[2] + 1.6)], [0.55, 0.53, 0.5]); });
        f.log.forEach(function (q) {
          var k = 1 - (q.fold || 0), m, id;
          if (k <= 0.02) return;
          if (q.k === 'skin') { m = D.pose(skin, q.bones); cv.shadow(m.pos, skin.idx, 0); cv.mesh(m.pos, m.nrm, skin.idx, function (i) { var z = skin.col[i]; return [z[0] * k + 0.8 * (1 - k), z[1] * k + 0.6 * (1 - k), z[2] * k + 0.3 * (1 - k)]; }); }
          else if (q.k === 'cloth') cv.mesh(q.strip.pos, q.strip.nrm, q.strip.idx, [0.78, 0.16 + 0.4 * (1 - k), 0.12]);
          else if (q.k === 'model') { id = D.loadModel(q.model.file, q.name, q.pose); m = D.place(id, q.mat); cv.shadow(m.pos, id.idx, 0); cv.mesh(m.pos, m.nrm, id.idx, function (i) { return id.col[i]; }); }
          else if (q.k === 'mesh') { m = D.capsule([0, 0.05, 0.1], [0, 0.05, -0.55], 0.03, 0.02, 8); m = D.place(m, q.mat); cv.mesh(m.pos, m.nrm, D.capsule([0, 0.05, 0.1], [0, 0.05, -0.55], 0.03, 0.02, 8).idx, [0.7, 0.5, 0.25]); }
        });
        cv.text(i ? f.t.toFixed(2) : name + ' ' + vw, i * w + 4, row * h + 4);
      });
      row++;
    });
  });
  cv.save(out); console.log(out + ' ' + cv.w + 'x' + cv.h);
}
module.exports = { run: run, CASES: CASES };
