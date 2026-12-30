'use strict';
/** Court geometry: ray casts, sight, supports and sideways movement. */
module.exports = function (T, H) {
  var G = H.load(), W = G.World, M = G.M, MAPS = ['court', 'foundry', 'hollow', 'sunken'];

  /** Slow, independent ray cast used as the reference. */
  function brute(w, o, d, max, ignore) {
    var best = max, hit = -1;
    for (var i = 0; i < w.n; i++) {
      if (w.flag[i] & ignore) continue;
      var t0 = -1e9, t1 = 1e9, k, lo = [w.x0[i], w.y0[i], w.z0[i]], hi = [w.x1[i], w.y1[i], w.z1[i]], ok = true;
      for (k = 0; k < 3 && ok; k++) {
        if (w.r[i] > 0 && k !== 1) continue;
        if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] || o[k] > hi[k]) ok = false; continue; }
        var a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k];
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (ok && w.r[i] > 0) {
        var ex = o[0] - w.cx[i], ez = o[2] - w.cz[i], A = d[0] * d[0] + d[2] * d[2], B = ex * d[0] + ez * d[2], C = ex * ex + ez * ez - w.r[i] * w.r[i], D = B * B - A * C;
        if (D <= 0) ok = false; else { t0 = Math.max(t0, (-B - Math.sqrt(D)) / A); t1 = Math.min(t1, (-B + Math.sqrt(D)) / A); }
      }
      if (ok && t0 <= t1 && t0 > 0 && t0 < best) { best = t0; hit = i; }
    }
    return hit < 0 ? -1 : best;
  }

  T.test('ray casts agree with a brute-force reference (60 000 rays)', function () {
    var bad = 0, worst = 0, rnd = M.rng(7);
    MAPS.forEach(function (id) {
      var w = W.buildMap(id);
      for (var i = 0; i < 20000; i++) {
        var o = [(rnd() - 0.5) * 34, rnd() * 5 - 0.3, (rnd() - 0.5) * 38], y = rnd() * 6.283, p = Math.asin(rnd() * 2 - 1) * (rnd() < 0.7 ? 0.2 : 1);
        var d = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], ig = [1, 2, 3][i % 3], max = 5 + rnd() * 40;
        var a = brute(w, o, d, max, ig), b = w.raycast(o[0], o[1], o[2], d[0], d[1], d[2], max, ig);
        if ((a < 0) !== (b < 0) || Math.abs(a - b) > 1e-6) { bad++; worst = Math.max(worst, Math.abs(a - b)); }
        else if (b >= 0) { var n = w.hitN; if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 1e-9 || Math.abs(M.len(n[0], n[1], n[2]) - 1) > 1e-6) bad++; }
      }
    });
    T.ok(!bad, bad + ' rays differ, worst by ' + worst);
  });

  T.test('ray cast cost', function () {
    var w = W.buildMap('court'), rnd = M.rng(3), n = 200000, i, t = process.hrtime();
    for (i = 0; i < n; i++) { var y = rnd() * 6.283; w.raycast(rnd() * 20 - 10, 1.5, rnd() * 24 - 12, Math.sin(y), 0, Math.cos(y), 30); }
    t = process.hrtime(t);
    var us = (t[0] * 1e9 + t[1]) / n / 1000;
    T.info(us.toFixed(2) + ' us per ray');
    T.less(us, 6, 'microseconds per ray');
  });

  T.test('sight: walls and cloth hide, the edge of the court does not; shots pass cloth', function () {
    var w = W.buildMap('foundry');
    T.ok(!w.clear(-1, 1.5, 3, -1, 1.5, 0.3), 'cloth0 must hide what is behind it');
    T.ok(w.open(-1, 1.5, 3, -1, 1.5, 0.3), 'cloth0 must let a dart through');
    T.ok(w.clear(13, 1.5, 0, 13.9, 1.5, 0) && w.clear(13, 1.5, 0, 20, 1.5, 0), 'the edge of the court is invisible');
    MAPS.forEach(function (id) {
      var m = W.buildMap(id);
      T.ok(!m.clear(0, 1.62, 13, 0, 1.62, -13), id + ': the two starts must not see each other');
    });
  });

  T.test('starts are mirror images: free, level, equal sight distance to the centre', function () {
    MAPS.forEach(function (id) {
      var w = W.buildMap(id);
      for (var i = 0; i < 3; i++) {
        var a = w.spawns.a[i], b = w.spawns.b[i];
        T.near(a.x, -b.x, 1e-9, id + ' x'); T.near(a.z, -b.z, 1e-9, id + ' z');
        T.near(Math.cos(a.yaw - b.yaw), -1, 1e-5, id + ' facing');
        [a, b].forEach(function (s) {
          T.ok(w.free(s.x, s.z, 0.35, s.y + 0.02, s.y + 1.9), id + ' start blocked');
          T.near(w.support(s.x, s.z, 0.3, s.y + 0.1), s.y, 1e-9, id + ' start height');
        });
      }
    });
  });

  T.test('starts: no dart flies from one side to the other before somebody has moved', function () {
    MAPS.forEach(function (id) {
      var w = W.buildMap(id), H5 = [0.3, 0.9, 1.26, 1.62, 1.75];
      function open(a, b) {                                // from the eyes of a to any part of b, both may stand a hand's breadth beside their place
        var dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz), i, s, k;
        for (i = 0; i < 5; i++) for (s = -1; s <= 1; s++) for (k = -1; k <= 1; k++) if (w.open(a.x + 0.1 * k, 1.62, a.z, b.x - dz / d * 0.4 * s, H5[i], b.z + dx / d * 0.4 * s)) return true;
        return false;
      }
      w.spawns.a.forEach(function (a, i) { w.spawns.b.forEach(function (b, j) { T.ok(!open(a, b), id + ': b' + j + ' can be hit from a' + i); T.ok(!open(b, a), id + ': a' + i + ' can be hit from b' + j); }); });
      [w.spawns.a, w.spawns.b].forEach(function (t) { for (var i = 0; i < 3; i++) T.ok(M.len(t[i].x - t[(i + 1) % 3].x, 0, t[i].z - t[(i + 1) % 3].z) > 1.7, id + ': mates stand too close'); });
    });
  });

  T.test('the bales of Saffron stop a shot, nobody gets on top of them and there is room to walk round them', function () {
    var w = W.buildMap('foundry'), i = w.role.indexOf('bales'), cx = (w.x0[i] + w.x1[i]) / 2, cz = (w.z0[i] + w.z1[i]) / 2, k, t, y, b, n = 0, room;
    T.ok(i >= 0 && !(w.flag[i] & W.World.SOFT) && !w.open(0.5, 1.6, 3, 0.5, 1.6, -3), 'nothing solid stands between the drying frames');
    for (k = 0; k < 48; k++) {                             // run at them from all sides and jump sooner or later
      y = k * Math.PI / 24; b = new G.Actor({ id: 0, name: 't', team: 'a', loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'dash' } });
      b.reset(cx + Math.sin(y) * 1.5, 0, cz + Math.cos(y) * 1.5, y);
      if (!w.free(b.x, b.z, 0.31, 0.02, 1.8)) continue;
      for (n++, t = 0; t < 120; t++) { b.input.mx = -Math.sin(y); b.input.mz = -Math.cos(y); b.input.jump = t > k % 4 * 8; b.updateMove(1 / 60, w, null); T.ok(!b.onGround || Math.abs(b.y - w.y1[i]) > 0.01, 'on top of the bales from ' + (k * 7.5) + ' degrees'); }
    }
    T.ok(n > 24, 'only ' + n + ' ways to them');
    [[w.z1[i], 1], [w.z0[i], -1]].forEach(function (e) {   // in front of them and behind them: width of the way for the middle of a body
      for (t = w.x0[i]; t <= w.x1[i]; t += 0.1) { for (room = 0, k = 0; k < 200; k++) if (w.free(t, e[0] + e[1] * k * 0.01, 0.01, 0.35, 1.8)) room += 0.01; else if (room) break; T.ok(room > 0.85, 'only ' + room.toFixed(2) + ' m of room at x ' + t.toFixed(1)); }
    });
  });

  T.test('sideways moves never leave the body inside a solid', function () {
    var worst = 0, rnd = M.rng(11);
    MAPS.forEach(function (id) {
      var w = W.buildMap(id);
      for (var i = 0; i < 6000; i++) {
        var b = { x: rnd() * 27 - 13.5, y: 0, z: rnd() * 31 - 15.5, h: 1.78, vx: 0, vz: 0 };
        b.y = w.support(b.x, b.z, 0.29, 3);
        if (b.y < -1 || !w.free(b.x, b.z, 0.3, b.y + 0.01, b.y + b.h)) continue;
        var y = rnd() * 6.283, d = rnd() * 0.6;
        b.vx = Math.sin(y) * d; b.vz = Math.cos(y) * d;
        w.moveBody(b, 0.3, b.vx, b.vz, 0.32);
        for (var k = 0; k < w.n; k++) {
          if (w.flag[k] & W.World.SOFT || w.y1[k] <= b.y + 0.33 || w.y0[k] >= b.y + b.h) continue;
          var p = w._pen(k, b.x, b.z, 0.3);
          if (p > worst) worst = p;
        }
      }
    });
    T.info('deepest ' + (worst * 1000).toFixed(3) + ' mm');
    T.less(worst, 0.001, 'penetration (m)');
  });
};
