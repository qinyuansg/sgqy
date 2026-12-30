'use strict';
/** What happens to a run when the game is closed at an awkward moment, and small print of the folds: every case here once went wrong. */
var path = require('path'), H = require('./harness');
var JS = path.join(__dirname, '..', '..', 'minigame', 'js');

module.exports = function (T) {
  function mod(n) { return require(path.join(JS, n)); }
  var C = mod('crossing'), F = mod('folds'), D = mod('data'), S = mod('save'), Trek = mod('trek');
  var store = {}, wxWas;
  /** The profile on a disk of its own; fn gets a function that starts the game anew from what is on the disk. */
  function disk(fn) {
    wxWas = global.wx; store = {};
    global.wx = Object.assign({}, wxWas, { getStorageSync: function (k) { return store[k] || ''; }, setStorageSync: function (k, v) { store[k] = v; }, removeStorageSync: function (k) { delete store[k]; } });
    try { S.load(); fn(function () { S.load(); }); } finally { global.wx = wxWas; }
  }
  function stage(o) {
    o = o || {};
    var G = H.load(), run = o.run || C.begin({ seed: o.seed || 11, wind: o.wind || 0, primary: 'pulsar' }), m, i;
    if (!o.run) { C.take(run, 0); run.lv = o.lv || {}; run.stage = o.stage || 2; run.best = run.stage - 1; run.paid = o.paid === undefined ? run.best : o.paid; run.at = Object.assign({ kind: 'duel', reward: 'fold', school: 'sand', omen: '' }, o.at); run.step = 'fight'; run.hp = C.limit(run); }
    m = new G.Match(G.game, { mode: 'crossing', ranked: false, map: o.map || 'court', mut: '', run: run, roster: G.Match.makeRoster(G.profile({}), 'crossing', false, { run: run }), settings: { sens: 0.5, autoFire: false, aimAssist: true, haptics: false }, firstMatch: false });
    m._playerInput = function () {}; m.introT = 99;
    if (o.disk) { m.trek.save = function () { S.keepRun(run); }; S.keepRun(run); }
    for (i = 0; i < 400 && m.phase !== 'live' && m.phase !== 'camp'; i++) m.update(1 / 30);
    return { G: G, m: m, run: run, p: m.player, foe: m.teams.b[0], step: function (n) { while (n-- > 0 && !m.done) m.update(1 / 30); } };
  }
  function still(s) { s.m.actors.forEach(function (a) { if (a.bot) { a.bot.update = function () {}; a.input.mx = a.input.mz = 0; a.input.fire = false; } a.vx = a.vz = 0; }); }
  function hit(s, a, by, n, head) { s.m.damage(a, n, by, { weapon: 'pulsar', x: a.x, y: a.y + (head ? 1.6 : 1.1), z: a.z, dx: 0, dy: 0, dz: 1, head: !!head, dist: 5 }); }

  T.test('whoever closes the game in the middle of the last victory still gets the whole reward, once', function () {
    disk(function (again) {
      var s = stage({ disk: true, stage: 9, paid: 6, at: { kind: 'duel' } }), xp = S.d.xp, lvl = S.d.lvl, out;
      still(s); hit(s, s.foe, s.p, 9999); T.ok(s.m.phase === 'roundEnd', 'won: ' + s.m.phase);
      again();                                                                         // closed in the very moment of the last blow
      T.ok(!S.run(), 'nothing to go on with'); out = S.settleRun();
      T.ok(out && S.d.crossing.wins === 1 && S.d.crossing.wind === 1 && S.d.crossing.best === 9, 'the win counts: ' + JSON.stringify(S.d.crossing).slice(0, 160));
      T.ok(S.d.lvl > lvl || S.d.xp > xp, 'experience'); T.ok(out.xp >= 150 + 3 * 100, 'three stages and the win: ' + out.xp);
      T.ok(!S.settleRun(), 'not twice'); again(); T.ok(!S.settleRun() && S.d.crossing.wins === 1, 'not after another start either');
    });
  });

  T.test('a stage that is won stays won and a defeat stays a defeat, however quickly one leaves', function () {
    disk(function (again) {
      var s = stage({ disk: true, stage: 4 }), r;
      still(s); hit(s, s.foe, s.p, 9999); s.step(3); again(); r = S.run();
      T.ok(r && r.step === 'fold' && r.best === 4, 'closed right after the blow: ' + (r && r.step + ' ' + r.best));
      s = stage({ disk: true, stage: 4 }); still(s); hit(s, s.foe, s.p, 9999); s.m.setPaused(true); s.m.trek.giveUp(); T.ok(s.run.best === 4 && s.run.step === 'end', 'ended from the menu: ' + s.run.best);
      s = stage({ disk: true, stage: 9 }); still(s); hit(s, s.foe, s.p, 9999); s.m.setPaused(true); s.m.trek.giveUp(); T.ok(s.run.won && s.m.result.crossing.won, 'the last stage is not thrown away by the menu');
      s = stage({ disk: true, stage: 4 }); still(s); s.run.refolds = 0; hit(s, s.p, s.foe, 9999); s.step(2); s.m.setPaused(true); s.m.finish(true);
      T.ok(s.m.result.crossing.over && !s.m.result.crossing.saved, 'nobody rests his way out of a defeat'); again(); T.ok(!S.run(), 'nor closes the game');
    });
  });

  T.test('stages are paid when a run is laid down; medals of a stage are paid when it is over', function () {
    disk(function () {
      var r = S.beginRun(false), xp, k = 0, s, res;
      C.take(r, 0); C.clear(r, { hp: 90, time: 20, kills: 1, heads: 0, medals: 0 }); while (r.step === 'fold' && k++ < 9) C.take(r, 0); C.choose(r, 0); C.clear(r, { hp: 90, time: 20, kills: 1, heads: 0, medals: 0 }); S.keepRun(r);
      xp = S.d.xp + S.d.lvl * 1e5; k = S.d.shards; s = S.dropRun(); T.ok(s.xp === 116 && S.d.shards >= k + 25 && S.d.xp + S.d.lvl * 1e5 > xp, 'two stages: ' + s.xp + ' and ' + (S.d.shards - k));
      s = stage({ at: { kind: 'host' }, stage: 2 }); s.m.medal('head'); s.m.medal('double'); s.m.finish(true); res = s.m.result; T.ok(res.medalXp > 0 && res.crossing.medals === 0, 'left in the middle: ' + res.crossing.medals + ' of ' + res.medalXp);
      s = stage({ stage: 2 }); still(s); hit(s, s.foe, s.p, 9999); T.ok(s.m.trek.medals > 0 && s.m.flawless === 1, 'won without a scratch: ' + s.m.trek.medals + ', ' + s.m.flawless);
    });
  });

  T.test('a run with broken numbers is no run', function () {
    var r = C.begin({ seed: 5 }), t = C.pack(r);
    T.ok(C.unpack(t), 'the good one'); T.ok(!C.unpack(t, true), 'it is not over');
    T.ok(!C.unpack(t.replace('"refolds":2', '"refolds":"many"')), 'refolds'); T.ok(!C.unpack(t.replace('"tea":0', '"tea":-1e999')), 'tea'); T.ok(!C.unpack(t.replace(/"maps":\[[^\]]*\]/, '"maps":[]')), 'no court');
    T.ok(C.unpack(t.replace('"paid":0,', '')), 'one from before there was such a number');
  });

  T.test('nothing of a lost stage hangs over the next picture', function () {
    ['sand', 'eclipse'].forEach(function (o) {
      var s = stage({ at: { omen: o } }), r = s.m.r; still(s); s.run.refolds = 0; s.step(60); hit(s, s.p, s.foe, 9999); s.step(200);
      T.ok(s.m.done, 'over'); s.m.dispose(); T.ok(!r.omen.sand && !r.omen.ink, o + ' stays: ' + JSON.stringify(r.omen)); T.ok(!r.screenFx || (!r.screenFx.desat && !r.screenFx.blur && !r.screenFx.chroma), 'grey stays');
    });
  });

  T.test('tea fills a larger cup at once, the Fast deepens gilded cards too', function () {
    var s = stage({ at: { kind: 'duel', reward: 'tea' }, stage: 1 }), t = s.m.trek; still(s); hit(s, s.foe, s.p, 9999); s.step(100);
    T.ok(s.run.step === 'road' && s.run.tea === 12, 'tea: ' + s.run.step); t.choose(0); T.ok(s.p.maxHp === D.MAX_HP + 12 && s.p.hp === s.p.maxHp, 'full health ' + s.p.hp + ' of ' + s.p.maxHp);
    function deep(o) { var n = 0, k = 0, i, d = 1; for (i = 0; i < 60; i++) F.offer({}, '', function () { d = (d * 16807) % 2147483647; return d / 2147483647; }, { deep: o }).forEach(function (c) { if (!F.FOLDS[c.id]) return; n += c.lv; k++; }); return n / k; }
    T.ok(deep(1) > 2 && deep(2) > 2.9 && deep(0) < 1.4, [deep(0), deep(1), deep(2)].join(' '));
  });

  T.test('the Morning Bell also reaches soldiers who rise after it', function () {
    var s = stage({ lv: { dawn: 3 }, at: { kind: 'host' }, stage: 2 }), stun = 0, mark = 0;
    for (var i = 0; i < 130; i++) { s.m.update(1 / 30); s.m.trek.host.forEach(function (a) { if (a.alive && a.stun > 0) stun++; if (a.alive && a.markT > 0) mark++; }); }
    T.ok(stun > 40 && mark > 60, 'staggered ' + stun + ', revealed ' + mark + ' soldier frames');
  });

  T.test('cranes leave as often for a weapon that fires in bursts', function () {
    ['pulsar', 'tricore'].forEach(function (id) {
      var s = stage({ lv: { cranes: 1 } }), n = 0, send = s.m.sendCrane, t = 0; still(s); s.p.arm(0, id, 'stock'); s.p.swapT = 0; s.p.guardT = 1e9; s.foe.hp = s.foe.maxHp = 1e9;
      s.m.sendCrane = function (a, at) { if (a === s.p) n++; send.call(s.m, a, at); };
      s.p.input.fire = true; for (; t < 12; t += 1 / 60) { s.p.input.fire = true; s.p.cur().ammo = 20; s.m.update(1 / 60); }
      T.ok(n >= 11 && n <= 16, id + ': ' + n + ' cranes in 12 s, one every 0.85 s wanted');
    });
  });

  T.test('two fires over one another burn like one', function () {
    var s = stage({}), was, one, two; still(s); s.foe.hp = s.foe.maxHp = 5000;
    function burn(n) { was = s.foe.hp; for (var i = 0; i < n; i++) s.m.zone('fire', s.foe.x + i * 0.2, s.foe.y, s.foe.z, 1, 3, 20, s.p); s.step(60); i = was - s.foe.hp; s.m._quench(); s.step(5); return i; }
    one = burn(1); two = burn(3); T.ok(one > 25 && Math.abs(two - one) <= one * 0.2, one + ' and ' + two);
  });

  T.test('Tinder needs a whole reload', function () {
    var s = stage({ lv: { tinder: 3 } }); still(s); s.p.cur().ammo = 5; s.p.startReload(s.m); s.step(3); s.p.switchTo ? s.p.switchTo(1) : (s.p.input.slot = 1); s.step(30);
    T.ok(!s.p.reloading && !(s.p.perk.tinder > 0), 'broken off: ' + s.p.perk.tinder);
    s = stage({ lv: { tinder: 3 } }); still(s); s.p.cur().ammo = 5; s.p.startReload(s.m); s.step(150); T.ok(s.p.cur().ammo > 5, 'loaded');
    s = stage({ lv: { tinder: 3 } }); still(s); s.p.cur().ammo = 5; s.p.startReload(s.m); for (var i = 0; i < 200 && s.p.reloading; i++) s.step(1); T.ok(s.p.perk.tinder > 3.5, 'finished: ' + s.p.perk.tinder);
  });

  T.test('soldiers rise on every court wherever one stands, in the stream as well', function () {
    D.MAP_IDS.forEach(function (map) {
      var s = stage({ map: map, at: { kind: 'host' }, stage: 2 }), nav = s.m.nav, n, k, bad = 0, seen = {}, i, found; still(s);
      for (i = 0; i < nav.px.length; i++) {
        k = Math.round(nav.px[i] / 2) + ':' + Math.round(nav.py[i] / 0.5) + ':' + Math.round(nav.pz[i] / 2); if (seen[k]) continue; seen[k] = 1;
        s.p.x = nav.px[i]; s.p.y = nav.py[i]; s.p.z = nav.pz[i]; found = false; for (k = 0; k < 4 && !found; k++) { n = s.m.trek._ground(); found = n >= 0; } if (!found) bad++;
      }
      T.ok(!bad, map + ': no soldier would rise for ' + bad + ' places');
    });
  });

  T.test('a hit on the burning mask bursts at full strength for the one who was hit', function () {
    var s = stage({ lv: { flash: 3 } }), a, b; still(s); s.foe.hp = s.foe.maxHp = 5000;
    a = s.foe.hp; hit(s, s.foe, s.p, 10, true); a -= s.foe.hp; s.foe.burnT = 3; s.foe.burnK = 0; s.foe.burnBy = s.p; b = s.foe.hp; hit(s, s.foe, s.p, 10, true); b -= s.foe.hp;
    T.near(b - a, 44, 2, 'the burst');
  });
  void Trek;
};
