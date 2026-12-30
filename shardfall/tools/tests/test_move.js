'use strict';
/** Walking, jumping, stairs, ledges and slides against the numbers of a real body. */
var fs = require('fs'), path = require('path');
module.exports = function (T, H) {
  var G = H.load(), World = G.World.World, Actor = G.Actor;
  var RATES = [1 / 60, 1 / 30, 1 / 120];

  function box(x0, y0, z0, x1, y1, z1, role, surf) { return { k: 'box', min: [x0, y0, z0], max: [x1, y1, z1], surf: surf || 'stone', role: role || 'floor' }; }
  function world(solids, water) {
    return new World('test', { half: [14, 16], solids: [box(-15, -1, -17, 15, 0, 17)].concat(solids || []), water: water || [], spawns: { a: [[0, 0, 0, 0]], b: [[0, 0, 0, 0]] } });
  }
  function man(x, y, z) {
    var a = new Actor({ id: 0, name: 't', team: 'a', loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'dash' } });
    a.reset(x || 0, y || 0, z || 0, 0); a.slot = 0; a.slots[0].def = Object.assign({}, a.slots[0].def, { mob: 1 });
    return a;
  }
  function run(a, w, t, dt, fn) { var n = Math.round(t / dt); for (var i = 0; i < n; i++) { if (fn) fn(i * dt); a.updateMove(dt, w, null); } }

  T.test('jump: 0.64 m high, 0.72 s long, at 30, 60 and 120 fps', function () {
    RATES.forEach(function (dt) {
      var w = world(), a = man(), top = 0, t = 0;
      a.input.jump = true; a.updateMove(dt, w, null); t += dt;
      while (!a.onGround && t < 3) { a.updateMove(dt, w, null); t += dt; if (a.y > top) top = a.y; }
      T.near(top, 3.55 * 3.55 / 2 / 9.81, 0.02, 'height at ' + Math.round(1 / dt) + ' fps');
      T.near(t, 2 * 3.55 / 9.81, dt + 0.001, 'air time at ' + Math.round(1 / dt) + ' fps');
    });
  });

  T.test('fall from 3 m takes sqrt(2h/g) = 0.782 s and lands at 7.67 m/s', function () {
    RATES.forEach(function (dt) {
      var w = world([box(-2, 0, -2, 0, 3, 2, 'dais')]), a = man(-0.4, 3, 0), t = 0, v = 0;
      a.input.mx = 1;
      while (a.onGround && t < 2) { a.updateMove(dt, w, null); t += dt; }
      T.near(a.y, 3, 0.02, 'edge height');
      t = 0; a.input.mx = 0;
      while (!a.onGround && t < 3) { a.updateMove(dt, w, { onActorEvent: function (x, ev, s) { if (ev === 'land') v = s; } }); t += dt; }
      T.near(t, Math.sqrt(6 / 9.81), dt + 0.002, 'fall time'); T.near(v, Math.sqrt(6 * 9.81), 0.02, 'landing speed at ' + Math.round(1 / dt) + ' fps');
    });
  });

  T.test('speeds: run 5.2, strafe 4.7, back 4.1, sprint 7.2, crouch 2.1, wading x0.55', function () {
    var dt = 1 / 60, w = world(), wet = world([], [{ id: 'w', min: [-14, -16], max: [14, 16], y: 0.4, bed: 0, flow: [0, 0] }]);
    function speed(mx, mz, o, ww) { var a = man(); for (var k in o) a.input[k] = o[k]; a.input.mx = mx; a.input.mz = mz; run(a, ww || w, 1.2, dt); return a.speed; }
    T.near(speed(0, -0.8), 5.2 * 0.8, 0.02, 'jog'); T.near(speed(0, -1), 7.2, 0.01, 'sprint'); T.near(speed(0, -1, { fire: true }), 5.2, 0.01, 'run while shooting');
    T.near(speed(1, 0), 4.7, 0.01, 'strafe'); T.near(speed(0, 1), 4.1, 0.01, 'backwards'); T.near(speed(0, -1, { crouch: true }), 2.1, 0.01, 'crouch');
    T.near(speed(1, 0, {}, wet), 4.7 * 0.55, 0.01, 'wading');
  });

  T.test('touch response: motion in the same frame, 1.5 m/s after 50 ms, 95 % of running speed after 170 ms, stop within 150 ms', function () {
    var dt = 1 / 60, w = world(), a = man(), t = 0;
    a.input.mx = 0; a.input.mz = -0.8; a.updateMove(dt, w, null);
    T.ok(a.z < 0, 'no motion in the first frame'); T.near(a.speed, 0.5, 0.01, 'speed after one frame');
    run(a, w, 0.05 - dt, dt); T.near(a.speed, 1.5, 0.01, 'speed after 50 ms');
    run(a, w, 0.12, dt); T.ok(a.speed > 0.95 * 4.16, 'slow start: ' + a.speed);
    a.input.mz = 0; while (a.speed > 0.01 && t < 1) { a.updateMove(dt, w, null); t += dt; }
    T.less(t, 0.15, 'stopping time');
  });

  T.test('air control is 4 m/s2 and cannot gain speed', function () {
    var dt = 1 / 60, w = world(), a = man(), top = 0;
    a.input.mz = -1; run(a, w, 1, dt); a.input.jump = true;
    run(a, w, 0.6, dt, function (t) { var y = Math.sin(t * 9); a.input.mx = y; a.input.mz = -Math.sqrt(1 - y * y); a.yaw = -Math.asin(y); if (!a.onGround) top = Math.max(top, a.speed); });
    T.less(top, 7.21, 'speed in the air');
    var b = man(); b.input.jump = true; b.updateMove(dt, w, null); b.input.mx = 1; run(b, w, 0.3, dt); T.near(b.vx, 1.2, 0.05, 'sideways speed after 0.3 s in the air');
  });

  T.test('gait: 2 steps a second walking, 3 running, 3.4 sprinting, step length = speed / cadence, feet alternate', function () {
    var dt = 1 / 120, w = world([]);
    [0.35, 0.8, 1].forEach(function (push) {
      var a = man(0, 0, 14), steps = [], i, g = { onActorEvent: function (x, ev) { if (ev === 'step') steps.push([i * dt, a.z, a.side]); } };
      a.input.mz = -push;
      for (i = 0; i < 4 * 120; i++) { if (a.z < -10) { a.z += 20; steps = []; } a.updateMove(dt, w, g); if (i === 60) steps = []; }
      var n = steps.length - 1, t = steps[n][0] - steps[0][0], cad = n / t, len = (steps[0][1] - steps[n][1]) / n;
      for (i = 1; i <= n; i++) T.ok(steps[i][2] !== steps[i - 1][2], 'the same foot twice');
      T.near(cad, Math.min(1.35 + 0.42 * a.speed, 2.2 + 0.165 * a.speed), 0.05, 'cadence'); T.near(len * cad, a.speed, 0.05, 'step length x cadence'); T.ok(len > 0.8 && len < 2.2, 'step of ' + len + ' m');
      T.info(a.speed.toFixed(1) + ' m/s: ' + cad.toFixed(1) + ' steps/s of ' + len.toFixed(2) + ' m');
    });
    // the animation counts with the same formula
    var f = path.join(__dirname, '..', '..', 'minigame', 'js', 'anim.js'), Anim = fs.existsSync(f) ? require(f) : null, v, k;
    if (!Anim || !Anim.cadence) { T.info('no anim.js here to compare with'); return; }
    for (v = 0; v < 8; v += 0.3) for (k = -1; k <= 1; k += 0.5) [[false, 0], [true, 0], [false, 0.4]].forEach(function (c) { T.near(Actor.cadence(v, k, c[0], c[1]), Anim.cadence(v, k, c[0], c[1]), 1e-9, 'cadence of the animation'); });
  });

  T.test('stairs are taken with shorter steps than level ground', function () {
    var st = [], i, w, a, n = 0, dt = 1 / 60, g = { onActorEvent: function (x, ev) { if (ev === 'step') n++; } };
    for (i = 0; i < 20; i++) st.push(box(-3, 0, -2.5 - i * 0.5, 3, 0.16 * (i + 1), -2 - i * 0.5 + 0.003, 'step'));
    w = world(st); a = man(0, 0, 0); a.input.mz = -1; a.input.fire = true; run(a, w, 0.6, dt);
    var z = a.z; for (i = 0; i < 90; i++) a.updateMove(dt, w, g);
    var len = (z - a.z) / n; T.ok(a.y > 1.5, 'not on the stairs'); T.ok(len > 1.2 && len < 1.55, 'step of ' + len + ' m at ' + a.speed + ' m/s'); T.info(len.toFixed(2) + ' m at ' + a.speed.toFixed(1) + ' m/s');
  });

  T.test('stairs: climbed at full pace, the eye rises smoothly', function () {
    var st = [], i, dt = 1 / 60;
    for (i = 0; i < 6; i++) st.push(box(-3, 0, -2.5 - i * 0.5, 3, 0.18 * (i + 1), -2 - i * 0.5 + 0.003, 'step'));
    st.push(box(-3, 0, -9, 3, 1.08, -5, 'dais'));
    var w = world(st), a = man(0, 0, 0), eye = a.eyeY(), jerk = 0, v0 = 0, maxV = 0;
    a.input.mz = -1; a.input.fire = true;
    run(a, w, 1.5, dt, function () { var e = a.eyeY(), v = (e - eye) / dt; if (Math.abs(v - v0) > jerk) jerk = Math.abs(v - v0); if (v > maxV) maxV = v; v0 = v; eye = e; });
    T.near(a.y, 1.08, 1e-6, 'on top'); T.near(a.speed, 5.2, 0.05, 'pace');
    T.less(maxV, 3.2, 'rise of the eye (m/s)'); T.less(jerk, 1.2, 'change of eye speed per frame (m/s)');
    T.info('eye rises at most ' + maxV.toFixed(2) + ' m/s');
  });

  T.test('ledges: 0.42 m high step, 1.08 m mantle, 1.44 m screen vaulted; 1.7 m refused', function () {
    var dt = 1 / 60;
    function climb(h, depth, jump) {
      var w = world([box(-3, 0, -3 - depth, 3, h, -3, 'screen')]), a = man(0, 0, -1), log = [], best = 0;
      var g = { onActorEvent: function (x, ev, v) { if (ev === 'mantle') log.push(a.mantle.dur, a.mantle.vault); } };
      a.input.mz = -1; for (var i = 0; i < 150; i++) { if (jump && i === 10) a.input.jump = true; a.updateMove(dt, w, g); if (a.y > best) best = a.y; if (a.z < -3 - depth - 1.2) break; }
      return { log: log, top: best, z: a.z, t: i * dt };
    }
    var s = climb(0.42, 4), m = climb(1.08, 4), v = climb(1.44, 0.67), no = climb(1.7, 0.67), j = climb(1.2, 1.1, true);
    T.near(s.log[0], 0.28, 1e-9, 'high step time'); T.near(s.top, 0.42, 0.001, 'high step');
    T.ok(m.log[0] >= 0.35 && m.log[0] <= 0.55 && m.top > 1.07 && !m.log[1], 'mantle onto 1.08 m ' + JSON.stringify(m));
    T.ok(v.log[0] >= 0.35 && v.log[0] <= 0.56 && v.log[1] && v.z < -3.7, 'vault over a screen ' + JSON.stringify(v));
    T.ok(!no.log.length && no.z > -3, 'nobody climbs 1.7 m'); T.ok(j.log.length && j.top >= 1.2, 'jumping at a chest ' + JSON.stringify(j));
    T.info('vault ' + v.log[0].toFixed(2) + ' s, mantle ' + m.log[0].toFixed(2) + ' s');
  });

  T.test('climbing beside a post: the body shifts along the edge and never touches the post', function () {
    [-0.55, -0.4, 0.4, 0.55].forEach(function (off) {
      var w = world([box(-3, 0, -8, 3, 1.08, -3, 'dais'), { k: 'cyl', x: off, z: -3.4, r: 0.2, y0: 1.08, y1: 4, surf: 'wood', role: 'column' }]), a = man(0, 0, -2.6), i, bad = 0;
      a.input.mz = -1;
      for (i = 0; i < 70; i++) { a.updateMove(1 / 60, w, null); if (!a.mantle && !w.free(a.x, a.z, 0.29, a.y + 0.33, a.y + a.h)) bad++; }
      T.ok(a.y === 1.08 && !bad, 'post at ' + off + ': y ' + a.y + ', ' + bad + ' frames inside'); T.less(Math.abs(a.x), 0.36, 'sideways');
    });
  });

  T.test('no accidental climbing while shooting, aiming or crouching behind cover', function () {
    [['fire'], ['ads'], ['crouch']].forEach(function (k) {
      var w = world([box(-3, 0, -4, 3, 1.2, -3, 'chests')]), a = man(0, 0, -2); a.input[k[0]] = true; a.input.mz = -1; a.ads = k[0] === 'ads' ? 1 : 0;
      run(a, w, 1.5, 1 / 60); T.near(a.y, 0, 1e-9, k[0]);
    });
  });

  T.test('slide: starts at 7.6 m/s and stops by friction, distance (v0^2 - v1^2) / 2 mu g', function () {
    [['stone', 0.32], ['wood', 0.35], ['sandstone', 0.55], ['snow', 0.18]].forEach(function (c) {
      var w = world([box(-3, 0, -17, 3, 0.001, 17, 'floor', c[0])]), a = man(0, 0.001, 15), z0, t = 0;
      a.input.mz = -1; run(a, w, 0.6, 1 / 60); a.input.crouch = true; a.input.mz = -0.31; a.updateMove(1 / 60, w, null);
      T.ok(a.sliding, 'no slide on ' + c[0]); T.near(a.speed, 7.6, 0.15, 'start'); a.input.mz = 0; z0 = a.z; var v0 = a.speed;
      while (a.sliding && t < 4) { a.updateMove(1 / 60, w, null); t += 1 / 60; }
      T.near(z0 - a.z, (v0 * v0 - 2.6 * 2.6) / (2 * c[1] * 9.81), 0.2, 'distance on ' + c[0]);
    });
  });

  T.test('slide: the snow, sand, moss and gravel one sees on the courts brake as such, snow least and sand most', function () {
    var GR = require(path.join(G.dir, 'fx_ground')), MU = { snow: 0.18, stone: 0.32, moss: 0.4, gravel: 0.5, sandstone: 0.55, sand: 0.6 }, out = [];
    [['court', 'snow', 'stone'], ['foundry', 'sand', 'sandstone'], ['hollow', 'moss', 'stone'], ['hollow', 'gravel', 'stone']].forEach(function (c) {
      var m = G.match({ map: c[0], random: false }), w = m.world, a = m.player, x, z, i, n, best = 0, at, v, lost = 0, sum = 0, felt, film = 0;
      function on(x, z) { return GR.at(c[0], x, z, 0) === c[1] && (c[1] !== 'snow' || GR.depth(c[0], x, z, 0) > 0.025) && w.support(x, z, 0.29, 0.3) === 0 && w.free(x, z, 0.4, 0.02, 1.8) && !w.waterAt(x, z); }
      for (x = -13; x <= 13; x += 0.25) for (z = 15; z >= -15; z -= 0.25) { for (n = 0; on(x, z - n * 0.25); n++); if (n > best) { best = n; at = [x, z]; } }
      // slides along the longest strip of it
      a.reset(at[0], 0, at[1], 0); a.vz = -7.2; a.input.mz = -1; a.input.crouch = true; a.updateMove(1 / 60, w, m); T.ok(a.sliding, 'no slide');
      for (i = 0; a.sliding && a.z > at[1] - (best - 2) * 0.25; i++) { v = a.speed; a.updateMove(1 / 60, w, m); if (a.sliding) { sum += v - a.speed; lost++; } T.ok(a.surf === c[1], a.surf + ' instead of ' + c[1]); }
      felt = sum / lost * 60 / 9.81; T.near(felt, MU[c[1]], 0.01, 'friction on ' + c[1]); out.push(c[1] + ' ' + felt.toFixed(2) + ' over ' + (at[1] - a.z).toFixed(1) + ' m');
      for (x = -13; x <= 13 && !film; x += 0.5) for (z = -15; z <= 15 && !film; z += 0.5) if ((GR.at(c[0], x, z, 0) === '' || (GR.at(c[0], x, z, 0) === 'snow' && GR.depth(c[0], x, z, 0) < 0.02)) && w.support(x, z, 0.29, 0.3) === 0 && w.free(x, z, 0.4, 0.02, 1.8) && !w.waterAt(x, z) && w.surf[w.supI] === c[2]) { film = 1; a.reset(x, 0, z, 0); a.updateMove(1 / 60, w, m); T.ok(a.surf === c[2], a.surf + ' on bare ' + c[2]); }
      T.ok(film && best > 12, 'nothing to try it on');
    });
    // the same way everywhere: how far a slide goes
    var far = Object.keys(MU).map(function (s) { var w = world([box(-3, 0, -17, 3, 0.001, 17, 'floor', s)]), a = man(0, 0.001, 15); a.input.mz = -1; run(a, w, 0.6, 1 / 60); a.input.crouch = true; a.updateMove(1 / 60, w, null); var z = a.z; while (a.sliding) a.updateMove(1 / 60, w, null); return z - a.z; });
    for (var i = 1; i < far.length; i++) T.ok(far[i] < far[i - 1] - 0.3, Object.keys(MU)[i] + ' ' + far[i] + ' m');
    T.info(out.join(', ') + '; ' + Object.keys(MU).map(function (s, i) { return s + ' ' + far[i].toFixed(1) + ' m'; }).join(', '));
  });

  T.test('slide: a thumb that stays forward does not carry it on, to the side it steers, backwards it brakes', function () {
    function slide(surf, mx, mz, dt) {                     // [metres, seconds, highest speed, turn of the way in degrees]
      var w = new World('test', { half: [60, 60], solids: [box(-60, -1, -60, 60, 0, 60, 'floor', surf)], water: [], spawns: { a: [[0, 0, 0, 0]], b: [[0, 0, 0, 0]] } }), a = man(0, 0, 40), t = 0, l = 0, v = 0, x, z, at;
      a.input.mz = -1; run(a, w, 0.6, 1 / 60); a.input.crouch = true; a.updateMove(1 / 60, w, null); T.ok(a.sliding, 'no slide on ' + surf);
      a.input.mx = mx; a.input.mz = mz;
      while (a.sliding && t < 8) { x = a.x; z = a.z; a.updateMove(dt, w, null); t += dt; v = Math.max(v, a.speed); l += Math.sqrt((a.x - x) * (a.x - x) + (a.z - z) * (a.z - z)); at = Math.atan2(a.x - x, z - a.z) * 57.3; }
      return [l, t, v, at];
    }
    ['stone', 'wood', 'sandstone', 'snow'].forEach(function (s) {
      RATES.forEach(function (dt) {
        var c = slide(s, 0, 0, dt), f = slide(s, 0, -1, dt), d = slide(s, 0.7, -0.7, dt);
        T.near(f[0], c[0], 0.05, 'metres on ' + s + ' with the stick forward'); T.less(f[2], 7.61, 'speed on ' + s); T.near(d[0], c[0], 0.15, 'metres on ' + s + ' with the stick to the front and side');
      });
    });
    var side = slide('stone', 1, 0, 1 / 60), back = slide('stone', 0, 1, 1 / 60), c = slide('stone', 0, 0, 1 / 60);
    T.ok(side[3] > 40 && side[3] < 75, 'turned by ' + side[3]); T.less(back[0], 0.6 * c[0], 'metres with the stick back');
    T.info(c[0].toFixed(1) + ' m on stone, turned by ' + side[3].toFixed(0) + ' degrees with the stick to the side, ' + back[0].toFixed(1) + ' m braking');
  });

  T.test('getting up: the eye rises softly after a slide and from a crouch, and the foot in front comes down first', function () {
    RATES.forEach(function (dt) {
      [true, false].forEach(function (slid) {
        for (var k = 0; k < 8; k++) {
          var w = world(), a = man(0, 0, 14), steps = [], g = { onActorEvent: function (x, ev) { if (ev === 'step') steps.push(a.side); } }, t = 0, v = 0, was, u, dv = 0, top = 0, done = 0;
          a.walkPhase = k * Math.PI / 4; if (slid) { a.input.mz = -1; run(a, w, 0.5, 1 / 60); }
          a.input.crouch = true; run(a, w, 0.4, dt); T.ok(a.sliding === slid, 'slides'); a.input.crouch = false;
          while (t < 0.6) { was = a.eye; a.updateMove(dt, w, g); t += dt; u = (a.eye - was) / dt; dv = Math.max(dv, Math.abs(u - v) / dt); v = u; top = Math.max(top, u); if (!done && a.eye > 1.59) done = t; }
          T.less(dv, 170, 'change of the speed of the eye, m/s2'); T.less(top, 4.2, 'speed of the eye'); T.ok(done > 0.15 && done < 0.45, 'up after ' + done + ' s'); T.near(a.eye, 1.62, 0.005, 'height');
          if (slid) T.ok(steps[0] === 1, 'first step with foot ' + steps[0]);
        }
      });
    });
  });

  T.test('landing: knees bend with the fall, only hard landings slow down', function () {
    function drop(h) {                                     // [knee bend, slowest running speed in the 0.4 s after touching down]
      var w = world(), a = man(-8, h, 0), dip = 0, v = 9, t = 0; a.onGround = false; a.vx = 4.7; a.input.mx = 1;
      for (var i = 0; i < 150 && t < 0.4; i++) { a.updateMove(1 / 60, w, null); if (a.landDip > dip) dip = a.landDip; if (a.onGround) { t += 1 / 60; if (a.speed < v) v = a.speed; } }
      return [dip, v];
    }
    var a = drop(0.64), b = drop(2.2);
    T.info('after a jump: dip ' + (a[0] * 100).toFixed(0) + ' cm, ' + a[1].toFixed(1) + ' m/s; after 2.2 m: ' + (b[0] * 100).toFixed(0) + ' cm, ' + b[1].toFixed(1) + ' m/s');
    T.ok(a[0] > 0.05 && a[0] < 0.12 && b[0] > a[0] && b[0] < 0.3, 'knee bend'); T.ok(a[1] > 4.6 && b[1] < 3.8 && b[1] > 2, 'speeds after landing ' + a[1] + ' ' + b[1]);
  });

  T.test('a push takes a climber off the edge only while he hangs in front of it; nobody is thrown out of a wall', function () {
    var fell = 0, over = 0;
    [[1.2, 4], [1.44, 0.67], [0.58, 0.34]].forEach(function (c) {
      for (var k = 0; k < 24; k++) {
        var w = world([box(-3, 0, -3 - c[1], 3, c[0], -3, 'screen')]), a = man(0, 0, -2.4), i, x, y, z, worst = 0, deep = 0, was = false; a.input.mz = -1;
        for (i = 0; i < 90 && !a.mantle; i++) a.updateMove(1 / 60, w, null);
        for (i = 0; i < k; i++) a.updateMove(1 / 60, w, null);
        if (!a.mantle) continue;
        was = true; a.shove(0, 90, 180); if (a.mantle) over++; else { fell++; T.ok(a.z > -2.75, 'let go on the way over'); }
        for (i = 0; i < 60; i++) { x = a.x; y = a.y; z = a.z; a.updateMove(1 / 60, w, null); worst = Math.max(worst, Math.abs(a.z - z), Math.abs(a.x - x)); if (!a.mantle && !w.free(a.x, a.z, 0.29, a.y + 0.33, a.y + 1.1)) deep++; }
        T.less(worst, 0.14, 'jump in one frame, ledge ' + c[0] + ', after ' + k); T.ok(!deep, 'inside the ledge');
      }
    });
    T.ok(fell > 8 && over > 8, fell + ' fell, ' + over + ' went over');
  });

  T.test('slippery things: nobody steps up on them or shakes beside them, whoever lands on one slides off at once', function () {
    var lip = [box(-3.7, 0, -4, -1.5, 0.3, -3, 'gate'), box(-3.7, 0.3, -4, -1.85, 0.7, -3, 'gate')], w = world(lip), a, k, i, flips, d, last;
    for (k = 0; k < 16; k++) {
      a = man(-2.4 + k * 0.1, 0, -2.2); a.input.mz = -1; a.input.mx = -0.4 + k * 0.05; flips = 0; last = 0;
      for (i = 0; i < 120; i++) { var x = a.x; a.updateMove(1 / 60, w, null); d = a.x - x; if (d * last < -1e-8) flips++; if (d) last = d; T.ok(a.y === 0, 'stepped up to ' + a.y); }
      T.less(flips, 1, 'changes of direction beside the lip');
    }
    [{ k: 'cyl', x: 0, z: 0, r: 1.12, y0: 0, y1: 1.3, surf: 'ceramic', role: 'vat' }, box(-2.2, 0, -0.45, 0, 0.3, 0.45, 'gate'), { k: 'cyl', x: 0, z: 0, r: 0.36, y0: 0, y1: 1.9, surf: 'stone', role: 'lantern' }].forEach(function (s, n) {
      [0, 0.3, -0.2].forEach(function (off) {
        var ww = world([s]), b = man(n === 1 ? -1.1 + off : off, 3, 0), t = 0; b.onGround = false; b.vy = 0;
        while (t < 3 && !(b.onGround && b.y === 0)) { b.updateMove(1 / 60, ww, null); t += 1 / 60; }
        T.less(t, 1.8, 'seconds until the floor from number ' + n);        // 1.65 s = fall, way to the rim, fall again
      });
    });
    // two vats that almost touch: down beside them instead of to and fro between them
    var two = world([{ k: 'cyl', x: -1.22, z: 0, r: 1.12, y0: 0, y1: 1.3, surf: 'ceramic', role: 'vat' }, { k: 'cyl', x: 1.22, z: 0.4, r: 1.12, y0: 0, y1: 1.3, surf: 'ceramic', role: 'vat' }]);
    for (k = 0; k < 25; k++) {
      var c = man(-1 + k / 12, 1.3, 0.2 + (k % 5 - 2) * 0.1), t = 0; flips = last = 0;
      while (t < 3 && !(c.onGround && c.y === 0)) { var was = c.x; c.updateMove(1 / 60, two, null); t += 1 / 60; d = c.x - was; if (d * last < 0 && Math.abs(d) > 0.004) flips++; if (d) last = d; }
      T.less(t, 1.8, 'seconds on two vats'); T.less(flips, 3, 'to and fro between two vats');
    }
  });

  T.test('nobody shakes in a narrow corner: between post and wall in the Works, beside the moon gate in the Orchard', function () {
    var n = 0;
    [['foundry', -13.7, 10.35], ['foundry', -13.7, 9.65], ['hollow', 3.93, -8.72], ['hollow', 3.93, -10], ['hollow', -3.93, -8.72], ['hollow', -3.93, -10]].forEach(function (c) {
      var w = G.World.buildMap(c[0]);
      [1 / 60, 1 / 30, 0.1].forEach(function (dt) { for (var k = 0; k < 120; k++) {
        var h = k * 0.05236, r = 1 + (k % 4) * 0.5, x = c[1] + Math.sin(h) * r, z = c[2] + Math.cos(h) * r, a, i, d, was, flips = 0, lx = 0, lz = 0;
        if (Math.abs(x) > 13.7 || !w.free(x, z, 0.3, 0.02, 1.8) || !w.clear(x, 1.5, z, c[1] + Math.sin(h) * 0.1, 1.5, c[2] + Math.cos(h) * 0.1)) continue;
        a = man(x, 0, z); a.input.mx = -Math.sin(h); a.input.mz = -Math.cos(h); a.input.fire = true; run(a, w, 1, dt); n++;
        for (i = 0; i < 40; i++) {
          x = a.x; z = a.z; a.updateMove(dt, w, null);
          d = a.x - x; if (d * lx < 0 && Math.abs(d) > 0.0005) flips++; if (d) lx = d;
          d = a.z - z; if (d * lz < 0 && Math.abs(d) > 0.0005) flips++; if (d) lz = d;
        }
        T.less(flips, 3, 'changes of direction at ' + c + ', way ' + k + ', ' + Math.round(1 / dt) + ' fps');
      } });
    });
    T.info(n + ' ways');
  });

  T.test('a lunge that is broken off by a jump does not wait for the landing', function () {
    var w = world(), a = man(), top = 0; a.lungeT = 0.24; a.lungeX = 0; a.lungeZ = -1; a.input.jump = true;
    run(a, w, 1.2, 1 / 60, function () { if (a.airT > 0.1 || a.y > 0) top = -1; else if (top < 0) top = Math.min(top, -1 - a.speed); });
    T.ok(top <= -1 && top > -1.6, 'dashes after landing with ' + (-1 - top) + ' m/s');           // half a metre a second was left of the start
  });

  T.test('the paper double walks as evenly as its owner did, whatever the frame rate', function () {
    [1 / 60, 1 / 30, 1 / 20, 0.1, 1 / 144].forEach(function (dt) {
      var w = world(), a = man(0, 0, 15), v = [], p = [], e, i; a.trailN = 0; a.input.mz = -1; run(a, w, 1.2, dt); run(a, w, 1.7, dt);
      T.ok(a.foldEcho(), 'no path'); e = a.echo;
      for (i = 0; i < 90; i++) { a.updateEcho(1 / 60); if (i > 45 && e.clock < 2.2) { v.push(e.speed); p.push(e.walkPhase); } }
      T.near(Math.min.apply(null, v), 7.2, 0.05, 'slowest at ' + Math.round(1 / dt) + ' fps'); T.near(Math.max.apply(null, v), 7.2, 0.05, 'fastest at ' + Math.round(1 / dt) + ' fps');
      for (i = 1; i < p.length; i++) T.near((p[i] - p[i - 1]) * 60, Math.PI * Actor.cadence(7.2, 1, false, 0), 0.15, 'steps of the double');
    });
  });

  T.test('the current carries a walker along a little, but nobody who stands still', function () {
    var w = world([], [{ id: 'stream', min: [-14, -2], max: [14, 2], y: 0.35, bed: 0, flow: [0.55, 0] }]), a = man(0, 0, 0), x; run(a, w, 3, 1 / 60); T.ok(a.x === 0 && a.z === 0, 'drifts to ' + a.x);
    a.input.mz = -1; run(a, w, 0.4, 1 / 60); x = a.vx; T.near(x, 0.33, 0.03, 'carried sideways while walking'); a.input.mz = 0; run(a, w, 0.4, 1 / 60); T.near(a.vx, 0, 1e-6, 'stops');
  });

  T.test('a gale leans on runners by its drag, more on whoever is in the air, and nobody who stands is moved', function () {
    var w = world(), dt = 1 / 60, wind = 13, out = [];
    /** Speed along the wind and across it after 1.2 s; the wind blows towards +x. */
    function go(mx, mz, fps, jump) {
      var a = man(mx > 0 ? -12 : (mx < 0 ? 12 : 0), 0, 12), g = { shots: { windX: wind, windZ: 0 }, onActorEvent: function () {} }, i, n = Math.round(1.2 * fps); a.yaw = Math.atan2(-mx, -mz); a.input.mx = mx; a.input.mz = mz;
      for (i = 0; i < n; i++) a.updateMove(1 / fps, w, g);
      if (jump) { i = a.vx; a.input.jump = true; do { a.updateMove(1 / fps, w, g); a.input.jump = false; } while (a.airT > 0 || a.vy > 0); return a.vx - i; }
      return [a.vx, a.vz];
    }
    [60, 30].forEach(function (fps) {
      var up = 7.2 + go(-1, 0, fps)[0], down = go(1, 0, fps)[0] - 7.2, side = go(0, -1, fps)[0]; out.push('against it ' + (-up).toFixed(2) + ', with it +' + down.toFixed(2) + ', across ' + side.toFixed(2) + ' m/s');
      T.ok(up > 0.6 && up < 1.2, 'sprint against it loses ' + up); T.ok(down > 0.1 && down < 0.5, 'with it wins ' + down); T.ok(side > 0.3 && side < 0.8, 'across: carried sideways by ' + side);
      T.ok(go(0, 0, fps)[0] === 0, 'who stands is moved'); T.near(go(0, 0, fps, true), 0.62, 0.06, 'a jump on the spot, m/s at the end');
    });
    wind = 2.7; T.ok(Math.abs(go(-1, 0, 60)[0] + 7.2) < 0.15, 'a breeze of that kind would hardly be felt'); T.info(out[0]);
  });

  T.test('wading: the stream bank is climbed without a jump, in both directions', function () {
    var w = G.World.buildMap('hollow'), a = man(-3, 0, 4), low = 9;
    a.input.mz = -1; run(a, w, 2.6, 1 / 60, function () { low = Math.min(low, a.y); });
    T.near(low, -0.42, 0.001, 'bed of the stream'); T.near(a.y, 0, 0.001, 'other bank'); T.ok(a.z < -2.4, 'stuck at ' + a.z);
  });
};
