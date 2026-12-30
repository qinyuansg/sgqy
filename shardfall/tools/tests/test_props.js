'use strict';
/** Pendulums, vats, wheel and cloth. */
module.exports = function (T, H) {
  var G = H.load(), W = G.World, Props = G.props, D = G.D, g = 9.81, dt = 1 / 60;

  function props(map) { var w = W.buildMap(map), p = new Props(w), jets = []; var game = { actors: [], shots: null, scene: null, fx: { jet: function (x, y, z, vx, vy, vz) { jets.push([x, y, z, vx, vy, vz]); } } }; p.jets = jets; p.game = game; return p; }

  /** Period of a small free swing, from zero crossings. */
  function period(it, p, key) {
    var t = 0, last = it[key], first = 0, n = 0, end = 0;
    it.gust = 0; it.area = 0;
    while (t < 40 && n < 11) { p.update(dt, p.game); t += dt; if (last < 0 && it[key] >= 0) { var c = t - dt * it[key] / (it[key] - last); if (!n) first = c; end = c; n++; } last = it[key]; }
    return (end - first) / (n - 1);
  }

  T.test('pendulum periods match 2 pi sqrt(I / m g l)', function () {
    var out = ['bell', 'gongA'].map(function (id) {
      var p = props('court'), it = p.items[id], want = 2 * Math.PI * Math.sqrt(it.I / (it.m * g * it.l)), got;
      it.az = 0.05; p.list = [it]; got = period(it, p, 'az');
      T.near(got, want, 0.01 * want, id);
      return id + ' ' + got.toFixed(3) + ' s (theory ' + want.toFixed(3) + ')';
    });
    T.info(out.join(', '));
  });

  T.test('an impulse turns into angular speed r x J / I; a 25 g dart cannot move a 3.2 t bell', function () {
    var p = props('court'), b = p.items.bell, q = p.items.gongA, J = 0.025 * 95;
    p.strike(b, b.pivot[0], b.pivot[1] - 1.6, b.pivot[2], J, 0, 0); T.near(b.wz, 1.6 * J / b.I, 1e-9, 'bell');
    p.strike(q, q.pivot[0], q.pivot[1] - 0.95, q.pivot[2], J, 0, 0); T.near(q.wz, 0.95 * J / q.I, 1e-9, 'gong');
    T.info('dart: bell lip moves ' + (b.wz * 2.6 / Math.sqrt(b.k) * 1000).toFixed(2) + ' mm, gong ' + (q.wz * 0.95 / Math.sqrt(q.k) * 100).toFixed(1) + ' cm');
    T.ok(q.az === 0 && b.az === 0, 'moves before time passes');
  });

  T.test('swings die down and never blow up, even after ten minutes and a hundred blasts', function () {
    var p = props('court'), i, m = 0;
    for (i = 0; i < 100; i++) { p.blast(-9, 2, 5, 28); p.blast(8, 2, -6, 28); p.update(dt, p.game); }
    for (i = 0; i < 36000; i++) { p.update(1 / 60, p.game); if (i % 600 === 0) p.list.forEach(function (it) { m = Math.max(m, Math.abs(it.az), Math.abs(it.ax)); if (!(it.az === it.az)) T.ok(false, 'NaN'); }); }
    T.less(m, 1.6, 'largest angle'); T.less(Math.abs(p.items.gongA.az), 0.02, 'gong after ten minutes');
  });

  T.test('sweep finds the bell, the swung gong and their normals', function () {
    var p = props('court'), t = p.sweep(0, 4.4, -6.4, 1, 0, 0, 30);
    T.near(t, 8.96 - 0.96, 0.005, 'bell distance'); T.ok(p.hitItem.id === 'bell' && p.hitN[0] < -0.99, 'bell normal');
    t = p.sweep(0, 2.4, 5.5, -1, 0, 0, 30); T.near(t, 10.36 - 0.04, 0.01, 'gong distance'); T.ok(p.hitItem.id === 'gongA' && p.hitN[0] > 0.99, 'gong normal');
    p.items.gongA.az = 0.3; t = p.sweep(0, 2.4, 5.5, -1, 0, 0, 30); T.near(t, 10.36 - 0.95 * Math.tan(0.3) - 0.04 / Math.cos(0.3), 0.02, 'swung gong');
    T.ok(p.sweep(0, 1.2, 5.5, -1, 0, 0, 30) < 0, 'below the gong');
  });

  T.test('ring: louder with the blow, silent during the refractory time', function () {
    var p = props('court'), b = p.items.bell, c = G.audio.calls, n0;
    p.strike(b, 8.96, 4, -6.4, 2.4, 0, 0); var v1 = G.audio.last.bell_hit; n0 = c.bell_hit; p.strike(b, 8.96, 4, -6.4, 2.4, 0, 0); T.ok(c.bell_hit === n0, 'rang twice at once');
    p.strike(b, 8.96, 4, -6.4, 45, 0, 0); T.ok(c.bell_hit === n0 + 1 && G.audio.last.bell_hit > v1 + 0.2, 'a mallet drowns a dart');
    for (var i = 0; i < 30; i++) p.update(dt, p.game); p.strike(b, 8.96, 4, -6.4, 2.4, 0, 0); T.ok(c.bell_hit === n0 + 2, 'silent for good');
  });

  T.test('the clapper lags behind the bell', function () {
    var p = props('court'), b = p.items.bell, c = b.clap, lag = 0; b.area = 0; b.wz = 0.25;
    for (var i = 0; i < 24; i++) { p.update(dt, p.game); lag = Math.max(lag, b.az - c.az); }
    T.ok(lag > 0.02, 'moves with the bell: ' + lag); T.near(c.mat[12], b.pivot[0], 1e-5, 'clapper matrix'); T.near(c.mat[13], b.pivot[1], 1e-5, 'clapper matrix');
  });

  T.test('waterwheel: 5.5 turns a minute with a slight ripple', function () {
    var p = props('foundry'), w = p.items.wheel, lo = 9, hi = 0, a = w.a, sum = 0;
    for (var i = 0; i < 60 * 60; i++) { p.update(dt, p.game); var d = (w.a - a + Math.PI * 2) % (Math.PI * 2); a = w.a; sum += d; lo = Math.min(lo, d / dt); hi = Math.max(hi, d / dt); }
    T.near(sum / (Math.PI * 2), 5.5, 0.12, 'turns in a minute'); T.ok(hi / lo > 1.05 && hi / lo < 1.25, 'ripple ' + hi / lo);
  });

  T.test('Torricelli: a jet from height y with h of dye above it lands 2 sqrt(h y) away', function () {
    var p = props('foundry'), v = p.vats[2], y = 0.4;
    p.puncture(v.i, v.x + v.r, y, v.z, 1, 0, 0, 113, D.WEAPONS.pulsar); T.ok(v.jets.length === 1, 'no hole');
    p.update(1 / 600, p.game); var j = p.jets[0], h = v.level - y, reach = j[3] * Math.sqrt(2 * y / g);
    T.near(j[3], Math.sqrt(2 * g * h) * 0.97, 0.02, 'jet speed'); T.near(reach, 2 * Math.sqrt(h * y) * 0.97, 0.02, 'range');
    T.info('h ' + h.toFixed(2) + ' m: ' + j[3].toFixed(2) + ' m/s, lands ' + reach.toFixed(2) + ' m away');
  });

  T.test('the level sinks by what runs out, the jet dies at the hole, six holes at most', function () {
    var p = props('foundry'), v = p.vats[0], L = v.level, i, n = 0;
    for (i = 0; i < 9; i++) p.puncture(v.i, v.x + v.r * Math.cos(i), 0.2 + i * 0.1, v.z + v.r * Math.sin(i), Math.cos(i), 0, Math.sin(i), 400, D.WEAPONS.pulsar);
    T.ok(v.jets.length === 6, v.jets.length + ' holes'); p.puncture(v.i, v.x + v.r, 0.5, v.z, 1, 0, 0, 10, D.WEAPONS.zip); T.ok(v.jets.length === 6, 'a needle breaks no glaze');
    while (v.jets.length && n++ < 60 * 3600) p.update(dt, p.game);
    T.ok(!v.jets.length, 'still running'); T.near(v.level, 0.2, 0.006, 'level at the lowest hole'); T.ok(L > v.level, '');
    p.reset(); T.near(v.level, L, 1e-9, 'full again next round');
  });

  T.test('a courier pushes a gong aside and it swings back', function () {
    var p = props('court'), q = p.items.gongA, a = { alive: true, x: -9.2, y: 0.96, z: 5.5, h: 1.78, vx: -4, vz: 0, speed: 4 }, m = 0; p.game.actors = [a];
    for (var i = 0; i < 60; i++) { a.x -= 4 * dt; p.update(dt, p.game); m = Math.min(m, q.az); }
    T.ok(m < -0.2, 'did not move: ' + m); T.ok(G.audio.calls.gong_hit > 0, 'silent');
  });

  /** A duel on a real court in which only the player moves; jump(x, z, mx, mz) starts a jump there and returns how high the head comes. */
  function jumper(map) {
    var m = G.match({ mode: 'duel', map: map, skill: 0.5 }), a = m.player;
    m._playerInput = function () {}; m._updateEvents = function () {}; m.teams.b[0].bot.update = function () {};
    m.startRound(); m.phaseT = 0; m.update(dt); a.swapT = 0;
    m.jump = function (x, z, mx, mz, step) {
      var top = 0, i; a.x = a.px = x; a.z = a.pz = z; a.y = a.py = a.baseY = m.world.support(x, z, 0.29, 2); a.vx = 5 * mx; a.vz = 5 * mz; a.vy = 0; a.onGround = true; a.mantle = null; a.input.crouch = false;
      a.input.jump = true;
      for (i = 0; i < 60; i++) { a.input.mx = mx; a.input.mz = mz; m.update(dt); top = Math.max(top, a.y + a.h); if (step) step(a); if (i > 10 && a.onGround) break; }
      a.input.mx = a.input.mz = 0;
      return top;
    };
    return m;
  }

  T.test('no head goes through the bronze of the bell: from below it stops at the rim, inside it finds a wall', function () {
    var m = jumper('court'), b = m.props.items.bell, x = b.pivot[0], z = b.pivot[2], n0 = G.audio.calls.bell_hit || 0, ring = 0, far = 0, a, t;
    for (a = 0; a < 6.2; a += 0.7) { t = m.jump(x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, 0, 0); T.less(t, 3.301, 'under the rim'); T.ok(t > 3.29, 'stopped too early ' + t); }
    T.ok(G.audio.calls.bell_hit > n0, 'silent');
    t = m.jump(x, z, 0, 0); T.near(t, 1.08 + 1.78 + 0.64, 0.03, 'in the middle there is room');
    // running jumps right through under the bell in all directions
    for (a = 0; a < 6.2; a += 0.35) m.jump(x - Math.cos(a) * 1.6, z - Math.sin(a) * 1.6, Math.cos(a), Math.sin(a), function (p) {
      var d = Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)); far = Math.max(far, Math.sqrt((p.x - p.px) * (p.x - p.px) + (p.z - p.pz) * (p.z - p.pz)));
      if (p.y + p.h > 3.301 && d > 0.8 && d < 1.1) ring++;
    });
    T.ok(!ring, ring + ' frames with the head in the bronze'); T.less(far, 0.3, 'longest way in a frame');
  });

  T.test('a lantern swings off when somebody jumps into it, and hangs still over those who walk', function () {
    var m = jumper('hollow'), p = m.props, q, i, w = 0, n0 = G.audio.calls.lantern_hit || 0, a = m.player;
    m.scene = { dyn: { lamp: { id: 'lamp', pivot: [-2.75, 3.34, 7.93], mass: 0.8, len: 0.916, r: 0.238 } } };
    m.update(dt); q = p.items.lamp; q.area = 0;
    a.x = a.px = -4.5; a.z = a.pz = 7.9; a.y = a.py = 0; a.vx = a.vz = 0;
    for (i = 0; i < 50; i++) { a.input.mx = 1; m.update(dt); w = Math.max(w, Math.abs(q.az)); } a.input.mx = 0;
    T.less(w, 0.03, 'somebody walked below'); T.ok(a.x > -2, 'came as far as ' + a.x);
    m.jump(-4.2, 7.9, 1, 0, function () { w = Math.max(w, q.az); });
    T.ok(w > 0.4, 'did not move: ' + w); T.ok((G.audio.calls.lantern_hit || 0) > n0, 'silent');
    for (i = 0; i < 1200; i++) m.props.update(dt, m);
    T.less(Math.abs(q.az) + Math.abs(q.ax), 0.05, 'comes to rest');
  });

  T.test('no lantern swings above the branch it hangs from, whatever hits it, and it does not stay up there', function () {
    var p = new Props(new G.World.World('test', { half: [14, 16], solids: [], water: [], dyn: [], spawns: { a: [[0, 0, 9, 0]], b: [[0, 0, -9, 3]] } })), top = 0, late = 0, k, i, h, q, c = [0, 0, 0]; p._adopt({ dyn: { lamp: { id: 'lamp', pivot: [0, 3.4, 0], mass: 0.8, len: 0.916, r: 0.238 } } }); q = p.items.lamp;
    for (k = 0; k < 24; k++) {
      q.ax = q.az = q.wx = q.wz = 0; h = k * 0.7; p.centre(q, c);
      if (k & 1) p.blast(c[0] + Math.cos(h) * 0.5, c[1] - 0.2 * (k % 5), c[2] + Math.sin(h) * 0.5, 28); else p.strike(q, c[0], c[1], c[2], Math.cos(h) * 9, 0, Math.sin(h) * 9);
      for (i = 0; i < 600; i++) { p.update(1 / 60, null); h = Math.acos(Math.cos(q.ax) * Math.cos(q.az)); top = Math.max(top, h); if (i > 480) late = Math.max(late, h); }
    }
    T.ok(top > 1.2 && top < 1.45, 'highest swing ' + (top * 57.3).toFixed(0) + ' degrees'); T.less(late, 0.4, 'angle after eight seconds');
  });
};
