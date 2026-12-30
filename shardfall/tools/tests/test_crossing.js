'use strict';
/** The Crossing: the run as plain data, what is stored of it, what every fold does in a fight, and whole runs played by bots. */
var path = require('path'), H = require('./harness');
var JS = path.join(__dirname, '..', '..', 'minigame', 'js');

var kept = {};
global.wx = { getStorageSync: function (k) { return kept[k] || ''; }, setStorageSync: function (k, v) { kept[k] = v; }, removeStorageSync: function (k) { delete kept[k]; } };

module.exports = function (T) {
  function mod(n) { return require(path.join(JS, n)); }
  var C = mod('crossing'), F = mod('folds'), D = mod('data');
  function same(got, want, msg) { got = JSON.stringify(got); want = JSON.stringify(want); T.ok(got === want, msg + ': got ' + got + ', want ' + want); }
  function dice(seed) { var r = seed | 1; return function (n) { r = Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return Math.floor(((r ^ (r >>> 13)) >>> 0) / 4294967296 * n); }; }
  function won(o) { return Object.assign({ hp: 90, time: 24, kills: 3, heads: 1, hurt: 40, clean: false, medals: 100 }, o); }
  /** Walks a run with random choices to its end; each(run) before every decision. */
  function walk(run, d, each) {
    var n = 0;
    while (run.step !== 'end' && n++ < 200) {
      if (each) each(run);
      if (run.step === 'fold') C.take(run, d(run.cards.length)); else if (run.step === 'road') C.choose(run, d(run.roads.length)); else C.clear(run, won());
    }
    return n;
  }

  T.test('a run is nine stages long and ends, whatever one chooses, at every wind', function () {
    for (var s = 1; s <= 390; s++) {
      var run = C.begin({ seed: s * 7919, wind: s % 13, primary: 'pulsar' }), wardens = 0, d = dice(s), n;
      n = walk(run, d, function (r) {
        if (r.step === 'fight') { if (r.at.kind === 'warden') wardens++; T.ok((r.at.kind === 'warden') === (r.stage % 3 === 0), 'seed ' + s + ': a warden at stage ' + r.stage); T.ok(r.hp > 0 && r.hp <= C.limit(r), 'health ' + r.hp + ' of ' + C.limit(r)); }
        if (r.step === 'fold') { T.ok(r.cards.length >= 1 && r.cards.length <= 3, r.cards.length + ' cards'); r.cards.forEach(function (c, i) { if (c.id) { T.ok(F.get(c.id) && c.lv > c.was && c.lv <= 3, 'card ' + JSON.stringify(c)); r.cards.forEach(function (o, k) { T.ok(k === i || o.id !== c.id, 'twice the same card'); }); } }); }
        if (r.step === 'road') T.ok(r.roads.length >= 2, 'a fork has two roads at least');
      });
      T.ok(run.won && run.best === 9 && wardens === 3 && n < 60, 'seed ' + s + ': won ' + run.won + ', best ' + run.best + ', wardens ' + wardens);
    }
  });

  T.test('the same seed brings the same run; storing it after every decision changes nothing', function () {
    for (var s = 1; s <= 60; s++) {
      var a = C.begin({ seed: s, wind: s % 13 }), b = C.begin({ seed: s, wind: s % 13 }), d = dice(s), e = dice(s), guard = 0, foe;
      while (a.step !== 'end' && guard++ < 200) {
        b = C.unpack(C.pack(b)); T.ok(b, 'seed ' + s + ': a stored run is refused at ' + a.step + ' ' + a.stage); if (!b) return;
        same(C.pack(b), C.pack(a), 'seed ' + s + ', stage ' + a.stage);
        if (a.step === 'fight') { foe = JSON.stringify(C.foes(a)); same(JSON.stringify(C.foes(b)), foe, 'other people wait at the stage'); same(JSON.stringify(C.foes(a)), foe, 'asking twice'); }
        [[a, d], [b, e]].forEach(function (p) { var r = p[0], i = p[1]; if (r.step === 'fold') C.take(r, i(r.cards.length)); else if (r.step === 'road') C.choose(r, i(r.roads.length)); else C.clear(r, won()); });
      }
    }
    same(C.begin({ seed: C.daySeed(20817) }), C.begin({ seed: C.daySeed(20817) }), 'the Wind of the Day'); T.ok(C.daySeed(20817) !== C.daySeed(20818), 'another day, another road');
  });

  T.test('a damaged or foreign record is no run', function () {
    var good = C.begin({ seed: 5 }), t = C.pack(good);
    T.ok(C.unpack(t), 'the good one is taken');
    ['', '{', 'null', '[]', '{"v":1}', t.slice(0, 60), t.replace('"v":1', '"v":9'), t.replace(/"maps":\[[^\]]*\]/, '"maps":["moon"]'), t.replace('"lv":{}', '"lv":{"nothing":2}'), t.replace('"lv":{}', '"lv":{"silt":7}'), t.replace(/"cards":\[.*?\]/, '"cards":[]'), t.replace('"arms":{}', '"arms":{"melee":"pulsar"}'), t.replace('"stage":1', '"stage":44')].forEach(function (x) { T.ok(C.unpack(x) === null, 'accepted: ' + x.slice(0, 90)); });
  });

  T.test('every fold, joint fold and pact has words in both languages and turns up', function () {
    var met = {}, s, id;
    for (s = 1; s < 1500; s++) walk(C.begin({ seed: s * 104729, wind: s % 13 }), dice(s), function (r) { if (r.step === 'fold') r.cards.forEach(function (c) { met[c.id || c.arm || 'none'] = 1; }); });
    F.FOLD_IDS.concat(F.DUO_IDS, F.PACT_IDS).forEach(function (f) {
      var x = F.get(f); T.ok(met[f], f + ' is never offered');
      T.ok(x.name.length === 2 && x.text.length === 2 && /[\u4e00-\u9fff]/.test(x.name[0] + x.text[0]) && !/[\u4e00-\u9fff]/.test(x.name[1] + x.text[1]), f + ': words');
      if (x.v) T.ok(x.v.length === 3 && x.text[0].indexOf('{n}') >= 0 && x.text[1].indexOf('{n}') >= 0, f + ': three depths and a place for the number');
    });
    void id;
  });

  T.test('what a run pays: once for every stage, records, the next wind', function () {
    var S = mod('save'), r, a, b, c, x;
    function res(o) { return Object.assign({ mode: 'crossing', kills: 8, paper: 5, headshots: 2, damage: 900, deaths: 0, bySlot: { primary: 3 }, byWeapon: { pulsar: 3 }, utilityUsed: 0, flawless: 0, medals: {}, medalXp: 0, shards: 0 }, { crossing: Object.assign({ run: r, over: false, won: false, paper: 5 }, o) }); }
    try {
      S.load(); c = S.d.crossing; r = S.beginRun(false); x = S.d.xp; T.ok(S.run() && c.runs === 1, 'a new run is stored at once');
      C.take(r, 0); C.clear(r, won()); while (r.step === 'fold') C.take(r, 0); a = S.applyCrossing(res({ saved: true })); b = S.applyCrossing(res({ saved: true }));
      T.ok(a.xp > 0 && b.xp === 0 && b.shards === 0, 'the same stage pays twice: ' + a.xp + ', ' + b.xp); T.ok(S.run() && S.run().stage === r.stage, 'it can be taken up again');
      walk(r, dice(3)); a = S.applyCrossing(res({ over: true, won: true }));
      T.ok(c.wins === 1 && c.wind === 1 && a.wind === 1 && c.best === 9 && c.score === r.score && c.fast > 0 && !c.run, 'after the first whole run: ' + JSON.stringify(c)); T.ok(S.d.kills === 9, 'paper soldiers are not rivals: ' + S.d.kills);
      r = S.beginRun(true); T.ok(r.day === S.dayNumber() && r.wind === S.dayWind(), 'the Wind of the Day'); walk(r, dice(4)); S.applyCrossing(res({ over: true, won: true })); T.ok(c.wind === 1 && S.dayRecord().score === r.score && S.dayRecord().tries === 1, 'it keeps its own record and opens no wind');
      r = S.beginRun(false); C.take(r, 0); C.clear(r, won()); S.keepRun(r); S.dropRun(); T.ok(!S.run(), 'laid down for good');
      S.load(); T.ok(S.d.crossing.wins === 2 && S.d.crossing.wind === 1, 'also after the next start');
    } finally { kept = {}; }
  });

  /** A stage in the middle of the fight: run with these folds, at a duel. */
  function stage(lv, o) {
    var G = H.load(), run = C.begin({ seed: (o && o.seed) || 11, wind: (o && o.wind) || 0 }), m, i;
    C.take(run, 0); run.lv = lv; run.stage = (o && o.stage) || 2; run.at = Object.assign({ kind: 'duel', reward: 'fold', school: 'sand', omen: '' }, o && o.at); run.step = 'fight'; run.hp = C.limit(run);
    m = new G.Match(G.game, { mode: 'crossing', ranked: false, map: 'court', mut: '', run: run, roster: G.Match.makeRoster(G.profile({}), 'crossing', false, { run: run }), settings: { sens: 0.5, autoFire: false, aimAssist: true, haptics: false }, firstMatch: false });
    m._playerInput = function () {}; m.introT = 99;
    for (i = 0; i < 400 && m.phase !== 'live'; i++) m.update(1 / 30);
    return { G: G, m: m, run: run, p: m.player, foe: m.teams.b[0], step: function (n) { while (n-- > 0) m.update(1 / 30); } };
  }
  function still(s) { if (s.foe && s.foe.bot) s.foe.bot.update = function () {}; }

  T.test('no fold breaks a fight: each one alone and all of them together, at every depth', function () {
    var all = {}, list = F.FOLD_IDS.concat(F.DUO_IDS, F.PACT_IDS);
    list.forEach(function (id) { all[id] = F.FOLDS[id] ? 3 : 1; });
    list.map(function (id) { var o = {}; o[id] = F.FOLDS[id] ? 3 : 1; return o; }).concat([all]).forEach(function (lv) {
      var s = stage(lv, { seed: 40 }), name = Object.keys(lv).join('+').slice(0, 30), k, a;
      T.ok(s.m.phase === 'live', name + ': the stage does not begin'); if (s.m.phase !== 'live') return;
      new s.G.Bot(s.p, s.m, 0.7);
      for (k = 0; k < 420 && s.m.phase === 'live'; k++) { s.m.update(1 / 30); for (a = 0; a < s.m.actors.length; a++) if (!(s.m.actors[a].x === s.m.actors[a].x && s.m.actors[a].hp === s.m.actors[a].hp && s.m.actors[a].vx === s.m.actors[a].vx)) { T.ok(false, name + ': a number is lost'); return; } }
      s.m.dispose();
    });
  });

  T.test('folds do what their cards say', function () {
    var s, was, hit = function (s, dmg, info) { was = s.foe.hp; s.m.damage(s.foe, dmg, s.p, Object.assign({ weapon: 'pulsar', x: s.foe.x, y: s.foe.y + 1.2, z: s.foe.z, dx: 0, dy: 0, dz: 1, head: false, dist: 6 }, info)); return Math.round(was - s.foe.hp); };
    function plain(lv, o, info) { var a = stage({}, o), b = stage(lv, o), x, y; still(a); still(b); x = hit(a, 40, info); y = hit(b, 40, info); return y / x; }
    var pact = plain({ thin: 1 }); T.ok(Math.abs(pact - 1.45) < 0.06, 'Thin Robe gives ' + pact.toFixed(2));
    var pitch = plain({ pitch: 3 }, null, { head: true }); T.ok(pitch > 1.3, 'True Pitch on the mask gives ' + pitch.toFixed(2));
    s = stage({ thin: 1 }); T.ok(s.p.maxHp === C.limit(s.run) && s.p.maxHp < 100, 'Thin Robe: full health ' + s.p.maxHp);
    s = stage({ crease: 3 }); T.ok(s.p.maxHp === D.MAX_HP + 50, 'Heavy Paper: full health ' + s.p.maxHp);
    s = stage({ ember: 3 }); still(s); hit(s, 10); was = s.foe.hp; s.step(80); T.ok(was - s.foe.hp >= 25, 'Ember burns away ' + Math.round(was - s.foe.hp));
    s = stage({ layers: 3 }); was = s.p.hp; s.m.damage(s.p, 30, s.foe, { weapon: 'pulsar', x: s.p.x, y: s.p.y + 1, z: s.p.z, dx: 0, dy: 0, dz: 1, head: false, dist: 5 }); T.ok(s.p.hp === was, 'Layers stop the first 30: ' + was + ' -> ' + s.p.hp);
    s = stage({ hearth: 3 }); still(s); s.p.hp = 60; hit(s, 9999); T.ok(s.p.hp >= 80, 'Hearth gives back health: ' + s.p.hp);
  });

  T.test('who falls with a refold left is folded anew, without one the run ends and is over', function () {
    var s = stage({}), r = s.run, n = r.refolds;
    function kill() { s.m.damage(s.p, 9999, s.foe, { weapon: 'pulsar', x: s.p.x, y: s.p.y + 1, z: s.p.z, dx: 0, dy: 0, dz: 1, head: false, dist: 5 }); }
    T.ok(n === 2, 'two refolds without wind');
    kill(); T.ok(s.p.alive && r.refolds === 1 && s.p.hp > 0, 'the first refold'); s.step(150); kill(); T.ok(s.p.alive && r.refolds === 0, 'the second'); s.step(150); kill();
    T.ok(!s.p.alive, 'the third time he is folded'); s.step(200);
    T.ok(s.m.done && r.step === 'end' && !r.won && s.m.result.crossing.over, 'the run is over: ' + r.step);
  });

  T.test('resting in the middle and ending the run from the pause menu', function () {
    var s = stage({ tail: 1 }); s.m.finish(true);
    T.ok(s.m.result.crossing.saved && !s.m.result.crossing.over && C.pack(s.run), 'resting keeps the run');
    s = stage({ tail: 1 }); s.m.trek.giveUp();
    T.ok(s.m.done && s.m.result.crossing.over && !s.m.result.crossing.won && !C.unpack(C.pack(s.run)), 'ending it leaves nothing one could go on with');
  });

  T.test('whole runs with every kind of stage, played by bots', function () {
    var G = H.load(), sim = require('./crossing_sim').sim, kinds = {}, best = 0, i, o;
    for (i = 0; i < 7; i++) {
      o = sim(G, C, { seed: 900 + i * 31, skill: 0.95, wind: i % 2 ? 0 : 3 });
      T.ok(!o.err, 'run ' + i + ': ' + (o.err && (o.err.stack || o.err).toString().slice(0, 400)));
      o.stages.forEach(function (s) { kinds[s.kind.split(' ')[0]] = 1; }); best = Math.max(best, o.stages.length);
    }
    T.info('kinds met: ' + Object.keys(kinds).join(', ') + '; furthest ' + best);
    T.ok(best >= 5, 'no run got further than ' + best);
  });
};
