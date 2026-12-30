'use strict';
/** Robe and scarf: calm when the courier is calm, never NaN, never longer than cut, out of body, legs and ground, cheap, no garbage. */
var path = require('path'), K = require('./anim_kit'), V = require('./anim_view'), Anim = require('../../minigame/js/anim'), Cloth = require('../../minigame/js/cloth');

module.exports = function (T) {
  var C = K.loadClips(path.join(__dirname, '../../minigame/sub/core/clips.bin')), lib = Anim.library(C), B = C.pos, skel = { names: C.joints, pos: B };
  var TAILS = [{ j: 2, p: [-0.045, 1.492, 0.112], len: 1.2, w: 0.24 }, { j: 2, p: [0.05, 1.486, 0.11], len: 1.03, w: 0.24 }], NONE = { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null };
  function scene(name, end) { var s = {}, k; for (k in V.SCENES[name]) s[k] = V.SCENES[name][k]; s.t = [0, end]; return s; }
  function at(m, j, p) { var o = j * 12; return [m[o] * p[0] + m[o + 1] * p[1] + m[o + 2] * p[2] + m[o + 3], m[o + 4] * p[0] + m[o + 5] * p[1] + m[o + 6] * p[2] + m[o + 7], m[o + 8] * p[0] + m[o + 9] * p[1] + m[o + 10] * p[2] + m[o + 11]]; }
  function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }
  /** distance of a point to a segment */
  function seg(p, a, b) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); t = Math.max(0, Math.min(1, t)); return [dist(p, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]), t]; }

  /** root mean square of the second difference of all points against the walking body: what the eye sees as trembling (mm per frame squared) */
  function tremble(name, dt, wind) {
    var last = [[], []], sum = [0, 0], n = [0, 0];
    V.play(lib, skel, scene(name, 5), { cls: 'none', grip: NONE, kick: 1, tails: TAILS, wind: [wind, wind / 2], step: dt }, 2, function (A, I, t, c) {
      var now = [Array.prototype.slice.call(c.robe.X), Array.prototype.slice.call(c.tails[0].X).concat(Array.prototype.slice.call(c.tails[1].X))], k, i, d;
      for (k = 0; k < 2; k++) {
        for (i = 0; i < now[k].length; i++) now[k][i] -= [I.x, I.y, I.z][i % 3];
        last[k].push(now[k]); d = last[k].length;
        if (t > 1.5) for (i = 0; i < now[k].length; i++) { var q = (last[k][d - 1][i] - 2 * last[k][d - 2][i] + last[k][d - 3][i]) * 1000; sum[k] += q * q; n[k]++; }
      }
    });
    return [Math.sqrt(sum[0] / n[0] * 3), Math.sqrt(sum[1] / n[1] * 3)];
  }

  T.test('cloth does not tremble at 60 and 30 frames per second', function () {
    ['idle', 'crouched'].forEach(function (s) { [1 / 60, 1 / 30].forEach(function (dt) { [0, 1.7].forEach(function (w) {
      var r = tremble(s, dt, w), nm = s + ' ' + Math.round(1 / dt) + ' fps, wind ' + w;
      T.less(r[0], dt > 0.02 ? 1.2 : 0.6, nm + ' robe'); T.less(r[1], (dt > 0.02 ? 2 : 0.6) + w * (dt > 0.02 ? 2 : 0.7), nm + ' scarf');
      if (w && s === 'idle') T.info(nm + ': robe ' + r[0].toFixed(2) + ', scarf ' + r[1].toFixed(2) + ' mm');
    }); }); });
  });

  T.test('robe stays outside the legs', function () {
    // a skirt like the real one: four panels, blended by the angle around the body and, downwards, from the first to the second joint
    var pts = [], i, k, a, y, lim = [], SK = 21, F = B[SK], K0 = B[SK + 1], L = B[SK + 2], F2 = B[SK + 4], K2 = B[SK + 5], L2 = B[SK + 6];
    for (i = 0; i < 24; i++) for (k = 0; k < 5; k++) {
      a = i / 24 * Math.PI * 2; y = 0.35 + k * 0.28;                                   // share of the way from the waist to the second joints
      var s = -Math.sin(a), c = -Math.cos(a), top = [Math.abs(L[0]) * s, F[1], (F[2] + K0[2]) / 2 + (K0[2] - F[2]) / 2 * c], mid = [Math.abs(L2[0]) * s, F2[1], (F2[2] + K2[2]) / 2 + (K2[2] - F2[2]) / 2 * c];
      var q = a / (Math.PI / 2), p0 = Math.floor(q) % 4, f = q - Math.floor(q), ring = [0, 2, 1, 3], low = Math.max(0, Math.min(1, (y - 0.8) / 0.4));
      pts.push({ p: [0, 1, 2].map(function (n) { return top[n] + (mid[n] - top[n]) * y; }), j: [SK + ring[p0], SK + ring[(p0 + 1) % 4]], f: f * f * (3 - 2 * f), low: low });
    }
    [['idle', 3], ['run', 3], ['sprint', 3], ['back', 3], ['left', 3], ['right', 3], ['crouched', 3], ['crouchwalk', 3], ['slide', 2], ['wade', 3], ['jump', 2]].forEach(function (e) {
      var worst = 0, deep = 0, n = 0, sum = 0;
      V.play(lib, skel, scene(e[0], e[1]), { cls: 'none', grip: NONE, kick: 1, tails: [] }, 2, function (A, I, t) {
        if (t < 0.7 || Math.round(t * 60) % 2) return;
        var m = A.bones, legs = [[13, 14], [17, 18], [14, 15], [18, 19]].map(function (j) { return [at(m, j[0], B[j[0]]), at(m, j[1], B[j[1]])]; });
        pts.forEach(function (v) {
          var p = [0, 0, 0];
          [[0, 0, (1 - v.f) * (1 - v.low)], [1, 0, v.f * (1 - v.low)], [0, 4, (1 - v.f) * v.low], [1, 4, v.f * v.low]].forEach(function (w) { if (w[2] > 0) { var r = at(m, v.j[w[0]] + w[1], v.p); p[0] += r[0] * w[2]; p[1] += r[1] * w[2]; p[2] += r[2] * w[2]; } });
          legs.forEach(function (l, i) {
            var d = seg(p, l[0], l[1]);
            if (i < 2 && d[1] < 0.3 || d[1] <= 0 || d[1] >= 1) return;                 // at the hip the cloth lies in folds between thigh and belly
            var r = i < 2 ? 0.115 - 0.035 * d[1] : 0.07 - 0.02 * d[1], x = r - d[0];
            n++; if (x > 0.02) { deep++; sum += x; } if (x > worst) worst = x;
          });
        });
      });
      lim.push(e[0] + ' ' + (worst * 1000).toFixed(0) + ' mm/' + (deep / n * 100).toFixed(1) + ' %');
      // Four stiff panels cannot wrap a knee that comes out between two of them; what is allowed here was judged on the drawn robe.
      T.less(deep / n, e[0] === 'slide' ? 0.12 : (e[0] === 'crouched' ? 0.06 : 0.025), e[0] + ': share of the robe deeper than 2 cm in a leg'); T.less(worst, 0.1, e[0] + ': deepest point');
    });
    T.info('deepest point / share deeper than 2 cm: ' + lim.join(', '));
  });

  T.test('ten minutes of nonsense: no NaN, scarf keeps its length, stays above the ground and out of the body', function () {
    var A = new Anim(lib, skel), c = new Cloth(skel, TAILS), I = Anim.input(), seed = 11, t = 0, i, k, r, nan = 0, long = 0, low = 0, deep = 0, n = 0, inside = 0, tight = 0, far = 0;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var tx = 0, tz = 0, calm = 9;
    while (t < 600) {
      var dt = rnd() < 0.02 ? 0.1 : (rnd() < 0.3 ? 0.033 : 0.0167);
      if (rnd() < 0.03) { tx = (rnd() - 0.5) * 15; tz = (rnd() - 0.5) * 15; I.crouch = rnd() < 0.3 ? 1 : 0; I.slide = rnd() < 0.1 ? 1 : 0; }
      if (rnd() < 0.002) { I.x = (rnd() - 0.5) * 30; I.z = (rnd() - 0.5) * 30; calm = 0; }
      if (rnd() < 0.004) c.sleep();
      if (rnd() < 0.01 && I.ground) { I.ground = 0; I.vy = 3.6; }
      if (rnd() < 0.01) Cloth.puff(I.x + rnd() - 0.5, I.y + rnd() * 2, I.z + rnd() - 0.5, 14);
      I.vx += (tx - I.vx) * 0.2; I.vz += (tz - I.vz) * 0.2; I.x += I.vx * dt; I.z += I.vz * dt; I.yaw += (rnd() - 0.5) * 0.5; I.pitch = Math.sin(t) * 0.8;
      if (!I.ground) { I.vy -= 9.81 * dt; I.y += I.vy * dt; if (I.y <= 0) { I.y = 0; I.vy = 0; I.ground = 1; } }
      Cloth.wind(Math.sin(t * 0.1) * 6, Math.cos(t * 0.07) * 4, t);
      A.update(dt, I); c.update(dt, A.bones, I.y, function () { return 0; }, rnd() < 0.2);
      t += dt; calm += dt; n++;
      for (i = 0; i < A.bones.length; i++) if (A.bones[i] !== A.bones[i]) nan++;
      for (k = 0; k < 2; k++) {
        var X = c.tails[k].X, len = 0, q = [0, 0, 0], p;
        for (i = 0; i < c.tails[k].strip.pos.length; i++) if (!(Math.abs(c.tails[k].strip.pos[i]) < 1e3) || !(Math.abs(c.tails[k].strip.nrm[i]) <= 1.001)) nan++;
        for (r = 1; r < 12; r++) { p = [X[r * 6], X[r * 6 + 1], X[r * 6 + 2]]; len += dist(p, [X[r * 6 - 6], X[r * 6 - 5], X[r * 6 - 4]]); if (p[1] < low) low = p[1]; }
        long = Math.max(long, len / TAILS[k].len); if (len > TAILS[k].len * 1.12) tight++;
        // trunk and head
        for (r = 3; r < 12; r++) { p = [X[r * 6], X[r * 6 + 1], X[r * 6 + 2]]; far = 0.13 - seg(p, at(A.bones, 0, [0, 0.98, 0]), at(A.bones, 2, [0, 1.3, 0.01]))[0]; if (far > 0.03) inside++; deep = Math.max(deep, far); }
      }
    }
    T.ok(nan === 0, nan + ' values are not numbers'); T.less(long, 1.6, 'length of a tail against its cut'); T.less(tight / n / 2, 0.01, 'share of frames with a tail stretched by more than 12 %'); T.less(-low, 0.001, 'below the ground');
    T.less(inside / (n * 18), 0.004, 'share of the points more than 3 cm inside the trunk');
    T.info(n + ' frames; longest ' + long.toFixed(2) + ' x for an instant, ' + (tight / n * 50).toFixed(1) + ' % of the frames above 1.12 x; deepest in the trunk ' + (deep * 1000).toFixed(0) + ' mm');
  });

  T.test('cloth makes no garbage and is fast enough', function () {
    var A = new Anim(lib, skel), c = new Cloth(skel, TAILS), I = Anim.input(), i, m0, best, fl = function () { return 0; };
    I.vz = -5.2; I.up = 1; I.sprint = 0;
    function run(n) { for (i = 0; i < n; i++) { I.z -= 5.2 / 60; A.update(1 / 60, I); c.update(1 / 60, A.bones, 0, fl); } }
    function only(n) { for (i = 0; i < n; i++) c.update(1 / 60, A.bones, 0, fl); }
    run(600); only(600);
    best = K.cost(only, 400, 5);
    m0 = K.garbage(only, 2000); T.less(m0.bytes, 1500, 'bytes per update'); T.info(m0.bytes.toFixed(0) + ' bytes of boxed numbers per update, no objects');
    T.less(best, 0.35, 'ms per fighter'); T.info(best.toFixed(3) + ' ms per fighter');
  });
};
