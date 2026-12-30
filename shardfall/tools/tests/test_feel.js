'use strict';
/** Hits that are felt, and what the music hears of a fight: feel.js. */
var H = require('./harness');

module.exports = function (T) {
  function duel(o) {
    var G = H.load(), m = G.match(Object.assign({ mode: 'duel', map: 'court' }, o)), i, foe;
    for (i = 0; i < 900 && m.phase !== 'live'; i++) m.update(1 / 60);
    foe = m.teams.b[0]; m.actors.forEach(function (a) { if (a.bot) a.bot.update = function () {}; });
    return { G: G, m: m, p: m.player, foe: foe };
  }
  function hit(s, n, id, head) { var d = s.G.D.WEAPONS[id || 'pulsar']; s.m.damage(s.foe, n, s.p, { def: d, head: !!head, x: s.foe.x, y: s.foe.y + 1.2, z: s.foe.z, dx: 0, dy: 0, dz: 1 }); }
  /** Seconds of the wall clock that the game loses from now on. */
  function lost(s, dt) { var t = s.m.time, n = 0; while (n < 0.5) { s.m.update(dt); n += dt; } return n - (s.m.time - t); }

  T.test('time holds its breath with a heavy blow: longer for the mask, longest for the last one, never more than 80 ms, on every phone alike', function () {
    [1 / 120, 1 / 60, 1 / 30, 1 / 20].forEach(function (dt) {
      var s = duel(), light, mask, last;
      s.foe.hp = s.foe.maxHp = 1e4;
      hit(s, 12); light = lost(s, dt); hit(s, 70, 'sidekick', true); mask = lost(s, dt);
      s.foe.hp = 20; s.m.score.a = 0; hit(s, 90, 'sidekick', true); s.m.timeScale = 1; s.m.slowT = 0; last = lost(s, dt);
      T.ok(light < 0.004, 'a single dart stops nothing: ' + light.toFixed(3));
      T.ok(mask > 0.02 && mask < 0.055, Math.round(1 / dt) + ' pictures: the mask ' + mask.toFixed(3) + ' s');
      T.ok(last > mask && last < 0.08, Math.round(1 / dt) + ' pictures: the last one ' + last.toFixed(3) + ' s');
    });
  });

  T.test('a volley does not turn into slow motion, and a pause or an empty picture breaks nothing', function () {
    var s = duel(), t, n = 0, k = 0;
    s.foe.hp = s.foe.maxHp = 1e5; t = s.m.time;
    while (n < 3) { if (k++ % 5 === 0) hit(s, 45, 'pulsar', k % 10 === 1); s.m.update(1 / 60); n += 1 / 60; if (k % 20 === 0) s.m.update(0); }
    T.ok(s.m.time === s.m.time && (n - (s.m.time - t)) / n < 0.27, 'share of the time that is held: ' + ((n - (s.m.time - t)) / n).toFixed(2));
    hit(s, 80, 'sidekick', true); s.m.setPaused(true); s.m.update(1 / 60); s.m.setPaused(false); s.m.update(1 / 60);
    T.ok(s.m.time === s.m.time, 'time is a number');
  });

  T.test('the music hears how it stands: calm at first, hot in a fight, dread with little health, stillness when nothing happens', function () {
    var s = duel(), m = s.m, md = m.mood, k, i;
    function wait(t) { for (i = 0; i < t * 60; i++) m.update(1 / 60); }
    function sane() { for (k in md) T.ok(md[k] >= 0 && md[k] <= 1, k + ' = ' + md[k]); }
    s.foe.hp = s.foe.maxHp = 1e5; s.foe.x = s.p.x + 30; m.roundTime = 500; wait(2); sane();
    var calm = md.heat; T.ok(calm < 0.35 && md.dread < 0.05, 'calm: ' + calm.toFixed(2));
    for (var n = 0; n < 12; n++) { hit(s, 40); s.p.lastShotT = m.time; wait(0.2); }
    T.ok(md.heat > calm + 0.3, 'hot: ' + md.heat.toFixed(2)); sane();
    s.p.hp = 12; wait(1.2); T.ok(md.dread > 0.5, 'dread: ' + md.dread.toFixed(2)); sane();
    s.p.hp = 100; s.p.x = s.foe.x - 30; wait(16); T.ok(md.heat < 0.35 && md.dread < 0.1 && md.hush > 0.3, 'stillness: heat ' + md.heat.toFixed(2) + ', hush ' + md.hush.toFixed(2)); sane();
    m.score.a = m.mode.target - 1; wait(0.1); T.ok(md.edge > 0.4, 'one round from the end'); m.score.b = m.mode.target - 1; wait(0.1); T.ok(md.edge === 1, 'one stroke decides');
  });
};
