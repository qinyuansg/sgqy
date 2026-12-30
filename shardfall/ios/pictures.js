/**
 * Test builds of the iOS app only (copied by copy-game.sh, started by Rehearsal.swift with -picture <name>): sets the scenes of the pictures
 * for the App Store in the running app. Everything in the picture is drawn by the game: court, fighters, controls, texts. Only where the two
 * stand and when the shot is loosed is arranged, and the duel stands still while the picture is taken.
 *
 *   sunken foundry hollow   a shot in that court          fold      the choice between three folds in the Crossing
 *   eclipse                 Whitebell Pass, sun covered   sand      Sunken Bell in a sandstorm
 *   lobby loadout           those pages
 * window.__shown is the name of the picture as soon as it stands.
 */
(function () {
  'use strict';
  var STAGE = {
    sunken: { court: 'sunken', d: 5, side: -1.6, p: [-4, 8, -0.35, 0.03] },
    foundry: { court: 'foundry', d: 4.6, side: -0.9 },
    hollow: { court: 'hollow', d: 4.6, side: -0.9, p: [-2.6, -2.3, -0.22, 0.04] },
    fold: { court: 'court', d: 4.4, side: -0.8, p: [0.4, 11, 0.02] },
    eclipse: { court: 'court', d: 4.4, side: -0.8, p: [0.4, 11, 0.02] },
    sand: { court: 'sunken', d: 5, side: -1.6, p: [-4, 8, -0.35, 0.03] }
  };
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  async function until(f) { while (!f()) await wait(80); }
  function frames(n) { return new Promise(function (ok) { (function f() { if (n-- <= 0) ok(); else requestAnimationFrame(f); })(); }); }
  function clear(s) { s.popups.length = 0; s.cards = null; s.loginSeen = true; }

  async function page(game, name) {
    clear(game.screens); await wait(1500); clear(game.screens);
    await until(function () { return !window.__req('js/loader.js').coming('arms'); });
    if (name === 'loadout') game.screens.go('loadout');
    clear(game.screens);
    await until(function () { return game.screens.fade >= 1; });
    await frames(20); clear(game.screens);
  }

  async function duel(game, name) {
    var o = STAGE[name], C = window.__req('js/crossing.js'), run = C.begin({ seed: 77, wind: 2, primary: 'pulsar' }), m, p, foe, step, i;
    run.maps[0] = o.court; C.take(run, 0); run.at.kind = 'duel'; run.stage = 2; run.lv = { ember: 2, silt: 1, crane: 1 }; run.step = 'fight';
    clear(game.screens); game.startMatch({ run: run });
    await until(function () { return game.match; });
    m = game.match; step = m.update.bind(m);
    function go(s) { for (var n = Math.max(1, Math.round(s * 60)); n > 0 && game.match === m; n--) step(1 / 60); }
    m.update = function () { m.hud.readInput(0.001); };           // the duel moves only when told to
    game.fade = 0;
    go(1); for (i = 0; m.phase !== 'live' && i < 400; i++) go(0.05);
    p = m.player; foe = m.teams.b[0]; foe.bot.update = function () {}; p.guardT = 1e9;
    if (o.p) { p.x = o.p[0]; p.z = o.p[1]; p.y = m.world.support ? Math.max(-9, m.world.support(p.x, p.z, 0.3, 3) || 0) : 0; p.yaw = o.p[2]; p.pitch = o.p[3] || 0; }
    function place(side) {
      foe.x = p.x - Math.sin(p.yaw) * o.d + Math.cos(p.yaw) * side; foe.z = p.z - Math.cos(p.yaw) * o.d - Math.sin(p.yaw) * side;
      foe.y = m.world.support ? Math.max(p.y - 0.6, m.world.support(foe.x, foe.z, 0.3, p.y + 0.7) || 0) : p.y;
      foe.vx = foe.vy = foe.vz = 0; foe.hp = foe.maxHp = 400; foe.yaw = Math.atan2(-(p.x - foe.x), -(p.z - foe.z)); if (!o.p) p.pitch = -0.03;
    }
    function shoot(s) { p.input.fire = true; go(s); p.input.fire = false; }
    function hit(n, head) { m.damage(foe, n, p, { def: p.cur().def, head: head, x: foe.x, y: foe.y + (head ? 1.62 : 1.2), z: foe.z + 0.2, dx: -Math.sin(p.yaw), dy: 0, dz: -Math.cos(p.yaw) }); }
    place(0); go(0.3); place(o.side); go(0.05);
    if (name === 'fold') { m.trek.win(); go(4); await frames(2); go(1.4); }
    else if (name === 'sand' || name === 'eclipse') {
      m.hud.title = null; m.callOmen(name, 30); go(4); place(o.side); go(0.05); shoot(0.05);
      if (name === 'eclipse') { hit(20, false); go(0.22); }
    } else { m.ignite(foe, 20, p); go(0.5); place(o.side); go(0.03); shoot(0.07); hit(62, true); go(0.2); }
    await frames(6);
  }

  window.__picture = function (name) {
    (async function () {
      var game;
      await until(function () { game = window.__game; return game && game.state === 'menu' && game.screens; });
      if (STAGE[name]) await duel(game, name); else await page(game, name);
      window.__shown = name;
    })().catch(function (e) { window.__shown = 'FAILED ' + (e && e.stack || e); });
  };
})();
