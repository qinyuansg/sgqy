'use strict';
/** Getting around on the real courts, and what the bots may know. */
module.exports = function (T, H) {
  var G = H.load(), M = G.M, MAPS = ['court', 'foundry', 'hollow', 'sunken'];

  T.test('every place of every court can be reached from both starts', function () {
    MAPS.forEach(function (id) {
      var w = G.World.buildMap(id), n = new G.Nav(w), out = [], bad = 0;
      ['a', 'b'].forEach(function (t) {
        var s = n.nearest(w.spawns[t][0].x, w.spawns[t][0].y, w.spawns[t][0].z);
        for (var i = 0; i < n.count; i += 3) if (i !== s && (!n.path(s, i, out) || out[out.length - 1] !== i)) bad++;
      });
      T.ok(!bad, id + ': ' + bad + ' places out of reach');
      w.perches.forEach(function (p, i) { var k = n.nearest(p[0], p[1], p[2]); T.ok(k >= 0 && M.len(n.px[k] - p[0], n.py[k] - p[1], n.pz[k] - p[2]) < 0.8, id + ' perch ' + i); });
    });
  });

  T.test('minutes of random routes: always arrives, never stuck, never more than 1 cm inside anything', function () {
    MAPS.forEach(function (id) {
      var m = G.match({ mode: 'duel', map: id, skill: 0.5, player: 0.5 }), a = m.player, b = a.bot, w = m.world, goals = 0, late = 0, far = 0, deep = 0, still = 0, worst = 0, q = [0, 0], since = 0, dt = 1 / 60, t = 0, climbs = 0, slides = 0, rnd = M.rng(11);
      m._updateEvents = function () {}; m.teams.b[0].bot.update = function () {};
      m.startRound(); m.phaseT = 0; m.update(dt); m.teams.b[0].x = 99; m.roundTime = 1e9;
      function next() { b._go(Math.floor(rnd() * m.nav.count), rnd() < 0.5); since = 0; }
      b.nerve = 1; b.update = function (d) {
        var i = a.input; i.mx = i.mz = 0; i.fire = false; i.crouch = false; i.ads = false; b.plan = 'hunt'; b.slow = rnd() < 0.002 ? !b.slow : b.slow; b.liveT += d; if (b.noSmoothT > 0) b.noSmoothT -= d;
        b._walk(null, a.cur().def); if (a.speed > 1) a.yaw = M.yawTo(a.vx, a.vz) + (goals % 3 === 2 ? 1.3 : 0);
        if (rnd() < 0.004) i.jump = true; if (a.sprinting && rnd() < 0.01) i.crouch = true;
        b.stuckT += d; if (b.stuckT > 0.8) { if (Math.abs(a.x - b.sx) + Math.abs(a.z - b.sz) < 0.3 && i.mx * i.mx + i.mz * i.mz > 0 && !a.mantle) { i.jump = true; b._go(b.goalN, true); b.noSmoothT = 2; } b.stuckT = 0; b.sx = a.x; b.sz = a.z; }
      };
      next();
      while (t < 240) {
        var g = b.goalN, was = a.mantle, sl = a.sliding; m.update(dt); t += dt; since += dt;
        if (a.mantle && !was) climbs++; if (a.sliding && !sl) slides++;
        if (!(a.x === a.x && a.y === a.y && a.z === a.z && a.vx === a.vx)) { T.ok(false, 'NaN'); break; }
        if (!a.mantle && !w.free(a.x, a.z, 0.29, a.y + 0.33, a.y + a.h - 0.01)) deep++;
        if (Math.abs(a.x) > 14.01 || Math.abs(a.z) > 16.01 || a.y < -0.6) far++;
        if (Math.abs(a.x - q[0]) + Math.abs(a.z - q[1]) > 0.4) { q[0] = a.x; q[1] = a.z; still = 0; } else { still += dt; worst = Math.max(worst, still); }
        if (b.pi >= b.path.length) { goals++; if (M.len(a.x - m.nav.px[g], 0, a.z - m.nav.pz[g]) > 1) late++; next(); } else if (since > 25) { late++; next(); }
      }
      T.ok(!deep, id + ': inside something for ' + deep + ' frames'); T.ok(!far, id + ': outside for ' + far + ' frames'); T.less(worst, 2.5, id + ' longest halt (s)'); T.less(late / goals, 0.03, id + ' routes that failed');
      T.info(id + ' ' + goals + ' routes, ' + climbs + ' climbs, ' + slides + ' slides, longest halt ' + worst.toFixed(1) + ' s');
    });
  });

  T.test('bots see only what is in sight and shoot only after their reaction time', function () {
    var blind = 0, early = 0, shots = 0;
    [0.2, 0.9].forEach(function (skill) { MAPS.forEach(function (id) {
      var m = G.match({ mode: 'duel', map: id, skill: skill, player: skill }), hidden = {}, was = {}, at = [0, 0, 0], then = 0, d;
      G.play(m, { dt: 1 / 60, max: 160, step: function () {
        d = m.time - then; then = m.time;                                  // time of the game: a heavy hit holds it for a moment
        if (m.phase !== 'live') return;
        m.actors.forEach(function (a) {
          var b = a.bot, o = b.body, w = m.world;
          function open(head) { o.spot(head, at); return w.clear(a.x, a.eyeY(), a.z, at[0], at[1], at[2]); }
          if (b.visible && o && a.alive && o.alive !== false && !open(true) && !open(false)) hidden[a.id] = (hidden[a.id] || 0) + d; else hidden[a.id] = 0;
          if (hidden[a.id] > 0.37) blind++;                                // two looks: a sliver may open and close between two pictures
          if (a.lastShotT > (was[a.id] || 0) && a.lastShotT >= m.time - 0.02 && a.slot < 2) { shots++; if (b.visible && b.seeT < b.reaction - 0.04 && !b.craneWant && a.burstLeft <= 0) early++; }
          was[a.id] = a.lastShotT;
        });
      } });
    }); });
    T.ok(!blind, blind + ' frames of seeing through walls'); T.ok(shots > 100 && early / shots < 0.02, early + ' of ' + shots + ' shots too early'); T.info(shots + ' shots watched');
  });

  T.test('nobody is hit before he can move: bots hold their fire for the first moment after Begin, the stronger the shorter', function () {
    var out = [];
    [0, 0.5, 1].forEach(function (s) {
      var first = 99, rounds = 0;
      MAPS.forEach(function (map) {
        for (var i = 0; i < 4; i++) {
          var m = G.match({ mode: 'trios', map: map, skill: s, player: s, mates: s }), t = 0; m.startRound(); m.phaseT = 0.01; m._timeout = function () {}; rounds++;
          while (t < 2.5 && m.phase !== 'roundEnd') {
            m.update(1 / 60); if (m.phase !== 'live') continue; t += 1 / 60;
            m.actors.forEach(function (a) { if (a.lastShotT > m.time - 0.02 || a.meleeT > 0) first = Math.min(first, t); if (t < 0.9) T.ok(!a.damagedThisRound, a.name + ' hit after ' + t.toFixed(2) + ' s on ' + map); });
          }
        }
      });
      T.ok(first > M.lerp(1.5, 0.9, s) - 0.02 && first < 2, 'strength ' + s + ': first shot after ' + first); out.push(s + ': ' + first.toFixed(2) + ' s');
    });
    T.info('first shot by strength ' + out.join(', '));
  });

  T.test('a paper double fools a beginner for longer than a master', function () {
    function fooled(skill) {
      var sum = 0, n = 12;
      for (var i = 0; i < n; i++) {
        var m = G.match({ mode: 'duel', map: 'court', skill: skill, player: 0.5, loadout: { utility: 'dash' }, random: false }), p = m.player, f = m.teams.b[0], t = 0; m._updateEvents = function () {}; p.bot.update = function () {};
        m.world = new G.World.World('court', { half: [30, 30], solids: [{ k: 'box', min: [-31, -1, -31], max: [31, 0, 31], surf: 'stone', role: 'floor' }, { k: 'box', min: [-6, 0, 4], max: [-1, 4, 4.3], surf: 'stone', role: 'wall' }], water: [], dyn: [], perches: [[0, 0, 0]], spawns: { a: [[0, 0, 10, 0]], b: [[0, 0, -10, 3.14]] } }); m.nav = new G.Nav(m.world);
        m.startRound(); m.phaseT = 0; m.update(1 / 60); p.x = -3; p.z = 6; f.x = 0; f.z = -4; f.yaw = Math.PI; f.input.slot = 0;
        p.echo = p.twin; p.echo.x = 2; p.echo.z = 5; p.echo.t = 9; p.echo.live = true; p.echo.id = 1000 + i; m.updateEchoes = function () {}; m.tearEcho = function () {};
        while (t < 5) { m.update(1 / 60); t += 1 / 60; f.x = 0; f.z = -4; if (f.bot.body === p.echo && f.bot.visible) sum += 1 / 60; }
      }
      return sum / n;
    }
    var a = fooled(0.1), b = fooled(0.95); T.ok(a > b * 1.7 && b < 1.4, 'beginner ' + a + ', master ' + b); T.info('beginner ' + a.toFixed(1) + ' s, master ' + b.toFixed(1) + ' s');
  });

  T.test('rivals for beginners: below strength 0 a courier hurts less the lower he is, with every kind of weapon', function () {
    var out = [], W = new G.World.World('court', { half: [30, 30], solids: [{ k: 'box', min: [-31, -1, -31], max: [31, 0, 31], surf: 'stone', role: 'floor' }], water: [], dyn: [], perches: [[0, 0, 0]], spawns: { a: [[0, 0, 10, 0]], b: [[0, 0, -10, 3.14]] } }), N = new G.Nav(W);
    [['pulsar', 10], ['breaker', 6], ['tricore', 12]].forEach(function (c) {
      var m = G.match({ mode: 'duel', map: 'court', skill: 0, player: 0.5, enemy: { primary: c[0] }, random: false }), p = m.player, f = m.teams.b[0], h;
      m._updateEvents = function () {}; p.bot.update = function () {}; m.world = W; m.nav = N; m.props = new G.props(W); m._timeout = function () {};
      /** Damage a second to somebody who stands still d metres away. */
      h = [0, -0.4, -0.8].map(function (s) {
        var sum = 0, t; f.bot.setSkill(s); m.round = 0; m.startRound(); m.phaseT = 0; m.update(1 / 60); f.util.cd = 999;
        for (t = 0; t < 60; t += 1 / 60) { p.x = 0; p.z = c[1] / 2; f.x = 0; f.z = -c[1] / 2; f.vx = f.vz = p.vx = p.vz = 0; p.hp = 1e5; m.roundTime = 80; m.update(1 / 60); sum += 1e5 - p.hp; }
        return sum / 60;
      });
      out.push(c[0] + ' ' + h.map(function (v) { return v.toFixed(1); }).join(' > ')); T.ok(h[1] < h[0] * 0.8 && h[2] < h[0] * 0.55 && h[2] > 0, c[0] + ': ' + h);
    });
    T.info('health a second at 0, -0.4 and -0.8: ' + out.join(', '));
  });

  T.test('skill decides, but nobody is unbeatable', function () {
    function share(me, foe, n) { var w = 0, c = 0; for (var i = 0; i < n; i++) { var s = G.play(G.match({ mode: 'duel', map: MAPS[i % 3], skill: foe, player: me })); w += s.wins.a; c += s.wins.a + s.wins.b; } return w / c; }
    var a = share(0.5, 0.05, 15), b = share(0.5, 0.95, 15); T.ok(a > 0.58, 'average against beginner ' + a); T.ok(b < 0.5 && b > 0.12, 'average against master ' + b); T.info('0.5 against 0.05: ' + (a * 100).toFixed(0) + ' % of rounds, against 0.95: ' + (b * 100).toFixed(0) + ' %');
  });
};
