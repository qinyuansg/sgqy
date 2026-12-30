'use strict';
/** What a duel teaches: the strokes for sounds, the advice after a lost round, the ward after two of them, the practice yard and the record of trials. */
var path = require('path');
var JS = path.join(__dirname, '..', '..', 'minigame', 'js');

module.exports = function (T, H) {
  var G = H.load(), D = G.D, M = G.M;
  function mod(n) { return require(path.join(JS, n)); }
  var S = mod('save'), Yard = mod('yard'), Diary = mod('diary'), store = {};
  global.wx = Object.assign({}, global.wx, { getStorageSync: function (k) { return store[k] || ''; }, setStorageSync: function (k, v) { store[k] = v; } });
  mod('platform').storageGet = function (k) { return store[k] || null; }; mod('platform').storageSet = function (k, v) { store[k] = v; };
  mod('platform').now = function () { return 1767225600000; };
  S.load();

  /** o: { yard, settings, ranked, mode, first } A bare floor with whatever solids; the rivals stand still. */
  function court(o) {
    o = o || {};
    var set = { sens: 0.5, autoFire: false, aimAssist: false, haptics: false, motion: true, ears: true, classic: false }, k, m;
    for (k in o.settings) set[k] = o.settings[k];
    m = new G.Match(G.game, { mode: o.mode || 'duel', ranked: !!o.ranked, map: 'court', mut: '', yard: o.yard || '', roster: G.Match.makeRoster(G.profile({}), o.mode || 'duel', !!o.ranked, o.yard ? { run: true } : {}), settings: set, firstMatch: false });
    m.introT = 999; while (m.nav.survey && !m.nav.survey(500));
    if (!o.real) {
      m.world = new G.World.World('court', { half: [30, 30], solids: [{ k: 'box', min: [-31, -1, -31], max: [31, 0, 31], surf: 'stone', role: 'floor' }].concat(o.solids || []), water: [], dyn: [], perches: [[0, 0, 0], [0, 0, 5]],
        spawns: { a: [[0, 0, 10, 0], [2, 0, 10, 0]], b: [[0, 0, -10, Math.PI], [2, 0, -10, Math.PI]] } });
      m.nav = new G.Nav(m.world); m.props = new G.props(m.world);
    }
    m._playerInput = function () {}; m._updateEvents = function () {};
    m.me = m.player; m.foe = m.teams.b[0];
    m.still = function () { m.actors.forEach(function (a) { if (a.bot) a.bot.update = function () {}; a.vx = a.vz = 0; var i = a.input; i.mx = i.mz = 0; i.fire = i.jump = false; }); };
    m.at = function (a, x, z, yaw) { a.x = a.px = x; a.y = a.py = 0; a.z = a.pz = z; a.yaw = yaw || 0; a.vx = a.vy = a.vz = 0; a.onGround = true; };
    m.run = function (t, fn) { for (var i = 0, n = Math.round(t * 60); i < n && !m.done; i++) { if (fn) fn(i / 60); m.update(1 / 60); } };
    m.until = function (ph, t) { for (var i = 0; i < (t || 30) * 60 && m.phase !== ph && !m.done; i++) m.update(1 / 60); return m.phase === ph; };
    m.fold = function (a, by) { m.damage(a, 9999, by, m._hit(by.cur().def, false, a.x, a.y + 1, a.z, 0, 0, 1, false)); };
    m.until('live'); m.still();
    return m;
  }
  var WALL = [{ k: 'box', min: [-6, 0, -0.3], max: [6, 3, 0.3], surf: 'stone' }];

  T.test('a sound gives a direction, roughly, and only what could be heard: not from too far, not from a partner, not of somebody in the picture', function () {
    var m = court({ solids: WALL }), e = m.ears, i, off, worst = 0;
    m.at(m.me, 0, 5, 0); m.at(m.foe, 0, -5, 0); e.list.length = 0;
    T.ok(!e.inPicture(m.foe), 'behind a wall'); e.hear(m.foe, 'step', 20); T.ok(e.list.length === 1 && e.list[0].kind === 'step', 'heard through the wall');
    for (i = 0; i < 60; i++) { e.list.length = 0; e.hear(m.foe, 'shot', 28); off = Math.abs(M.angleDiff(e.list[0].yaw, M.yawTo(0, -10))); worst = Math.max(worst, off); }
    T.less(worst, 0.28, 'never further off than 16 degrees'); T.ok(worst > 0.1, 'but not exact either: ' + worst);
    e.list.length = 0; e.hear(m.foe, 'step', 9); T.ok(!e.list.length, 'ten metres are too far for a sound that carries nine');
    e.hear(m.me, 'step', 20); T.ok(!e.list.length, 'the own steps');
    m.at(m.foe, 9, 5, 0); m.me.yaw = M.yawTo(9, 0); T.ok(e.inPicture(m.foe), 'in the open'); e.hear(m.foe, 'step', 20); T.ok(!e.list.length, 'whoever is in the picture needs no sign');
    m.me.yaw += Math.PI; e.hear(m.foe, 'step', 20); T.ok(e.list.length === 1, 'behind the back');
    Object.keys(e.list[0]).forEach(function (k) { T.ok(['kind', 'yaw', 't', 'len', 'k', 'from', 'asked'].indexOf(k) >= 0, 'nothing but a direction: ' + k); });
  });

  T.test('the strokes: where the others start, a hint when nobody has met for a while, none with the switch off or as the version before', function () {
    var m = court({ solids: WALL }), n = 0, was = 0;
    m.startRound(); m.until('live'); m.still(); T.ok(m.ears.list.some(function (e) { return e.kind === 'start'; }), 'the side of the start');
    m.at(m.me, 0, 5, 0); m.at(m.foe, 0, -5, 0);
    m.run(8.5, function () { if (m.ears.list.some(function (e) { return e.kind === 'lost'; })) n++; }); T.ok(n === 0, 'too early');
    m.run(1.5, function () { if (m.ears.list.some(function (e) { return e.kind === 'lost'; })) n++; }); T.ok(n > 0, 'a hint after nine seconds');
    m.ears.contact(); m.run(3); n = 0; m.run(5, function () { if (m.ears.list.length) n++; }); T.ok(n === 0, 'a meeting starts the clock again');
    [{ ears: false }, { classic: true }].forEach(function (s) {
      var q = court({ solids: WALL, settings: s }); q.startRound(); q.until('live'); q.still(); q.at(q.me, 0, 5, 0); q.at(q.foe, 0, -5, 0); was = 0;
      q.run(14, function () { was += q.ears.list.length; }); q.ears.hear(q.foe, 'shot', 40); T.ok(!was && !q.ears.list.length, JSON.stringify(s) + ': nothing');
    });
  });

  T.test('the advice after a lost round names what happened in it', function () {
    var m = court({ solids: WALL }), c = m.coach, i, tip;
    function round(fn) { m.startRound(); m.until('live'); m.still(); c.told = ''; fn(); if (m.me.alive && m.phase === 'live') m.fold(m.me, m.foe); T.ok(m.phase === 'roundEnd' && c.tip, 'a tip'); tip = c.tip || { id: '', text: ['', ''] }; }
    round(function () { m.at(m.me, 0, 5, 0); m.at(m.foe, 0, -5, 0); m.run(1); }); T.ok(tip.id === 'lost' && tip.drill === 'find', 'never seen: ' + tip.id);
    round(function () { m.at(m.me, 12, 5, 0); m.at(m.foe, 12, -5, 0); m.run(4); }); T.ok(tip.id === 'shy' && /\d/.test(tip.text[0]), 'seen and not shot: ' + tip.id + ' ' + tip.text[0]);
    round(function () { m.at(m.me, 12, 5, 0); m.at(m.foe, 12, -5, 0); m.run(0.5); for (i = 0; i < 20; i++) c.shot(D.WEAPONS.pulsar); m.at(m.me, 0, 5, 0); c.seenAt = m.time; m.at(m.foe, 0, -5, 0);
      for (i = 0; i < 8; i++) { c.seenAt = m.time; m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.6, 4.5, 0, 0, -1, null); m.run(0.2); }
      m.at(m.me, 12, 5, 0); m.at(m.foe, 12, -5, 0); });
    T.ok(tip.id === 'cover' && tip.drill === 'peek', 'into the wall: ' + tip.id + ' ' + JSON.stringify(c.rounds[c.rounds.length - 1].cover)); T.ok(/8/.test(tip.text[0]) && /8/.test(tip.text[1]), 'with the number of shots: ' + tip.text[0]);
    round(function () { m.at(m.me, 12, 5, 0); m.at(m.foe, 12, -5, 0); m.run(0.5); m.me.hp = 10; c.r.shots = 12; c.r.hits = 10; c.r.hit = 0.2; m.me.slots[0].ammo = 1; m.me.input.reload = true; m.run(0.3); m.me.input.reload = false; T.ok(m.me.reloading, 'reloading'); m.fold(m.me, m.foe); });
    T.ok(tip.id === 'reload', 'while reloading: ' + tip.id);
    round(function () { m.at(m.me, 12, 5, 0); m.at(m.foe, 12, -5, 0); m.run(0.5); c.r.shots = 12; c.r.hits = 10; c.r.hit = 0.2; m.foe.hp = 20; }); T.ok(tip.id === 'close' && /20/.test(tip.text[0]), 'close: ' + tip.id + ' ' + tip.text[0]);
    m.startRound(); m.until('live'); m.still(); m.fold(m.foe, m.me); T.ok(c.tip === null, 'none after a round that was won');
    var s = c.sum(); T.ok(s.n === 6 && s.lost === 5 && s.won === 1 && s.tip && s.first, 'the sum of the duel: ' + JSON.stringify([s.n, s.lost, s.won]));
    var k = court({}), full = k.foe.hp; k.fold(k.foe, k.me); T.ok(k.coach.rounds[0].dealt <= full && k.coach.rounds[0].dealt > 0, 'the last blow counts what was left, not more: ' + k.coach.rounds[0].dealt + ' of ' + full);
    var q = court({ settings: { classic: true } }); q.fold(q.me, q.foe); T.ok(!q.coach.tip, 'none as the version before');
    q = court({ settings: { mouseAuto: false } }); q.coach.update = function () {}; var said = [];
    for (i = 0; i < 4; i++) { if (q.phase !== 'live') { q.startRound(); q.until('live'); q.still(); } q.coach.desk = true; q.coach.auto = false; q.coach.r.shots = 12; q.coach.r.hits = 1; q.coach.r.sight = 2; q.fold(q.me, q.foe); said.push(q.coach.tip.id); }
    T.ok(said.filter(function (x) { return x === 'auto'; }).length === 1 && said[1] === 'auto', 'the help for the mouse is named once: ' + said);
  });

  T.test('the sign "behind cover" never gives away somebody who has not just been seen', function () {
    var m = court({ solids: WALL }), c = m.coach, s = { def: D.WEAPONS.pulsar, x: 0, y: 1.2, z: 0.3 };
    m.at(m.me, 0, 5, 0); m.at(m.foe, 0, -5, 0); m.run(1.5);
    T.ok(c.wall(Object.assign({}, s)) === false, 'not seen for more than a second'); c.seenAt = m.time; T.ok(c.wall(Object.assign({}, s)) === true, 'just seen'); T.ok(c.wall(Object.assign({}, s, { x: 3 })) === false, 'nobody there');
  });

  T.test('two lost rounds running bring a ward of paper, one round won ends it; never in ranked duels, in teams or as the version before', function () {
    function lose(m, n) { while (n-- > 0) { if (m.phase !== 'live') m.until('live'); m.still(); m.fold(m.me, m.foe); } m.until('countdown'); m.until('live'); m.still(); return m.me.ward || 0; }
    var m = court(); T.ok(!lose(m, 1), 'not after one'); T.ok(lose(m, 1) > 0, 'after two'); m.fold(m.foe, m.me); m.until('countdown'); m.until('live'); T.ok(!m.me.ward, 'gone after a win: ' + m.me.ward);
    T.ok(!lose(court({ ranked: true }), 2), 'ranked'); T.ok(!lose(court({ settings: { classic: true } }), 2), 'as before');
  });

  T.test('the yard: every exercise starts, counts, ends by the clock and begins again; nobody falls, nothing is lost', function () {
    var was = JSON.stringify([S.d.rating, S.d.matches, S.d.streak, S.d.wins, S.d.losses]);
    Yard.ORDER.forEach(function (id) {
      var m = court({ yard: id, real: true }), y = m.yard, n, sc; m.until('live');
      T.ok(!m.coach && y.foe && y.foe.alive && y.foe.maxHp > 0, id + ': a figure'); T.ok(m.me.slots[0].id === 'pulsar', 'the same weapon for all');
      sc = y.score; m.damage(y.foe, 5, m.me, m._hit(m.me.cur().def, false, y.foe.x, y.foe.y + 1, y.foe.z, 0, 0, 1, false)); T.ok(id === 'peek' ? y.score === sc : y.score === sc + 1, id + ': counts ' + y.score);
      if (id !== 'track') { m.damage(y.foe, 999, m.me, m._hit(m.me.cur().def, false, y.foe.x, y.foe.y + 1, y.foe.z, 0, 0, 1, false)); n = 0; m.run(1.2, function () { n += y.foe.alive ? 1 : 0; }); T.ok(n > 0 && m.phase === 'live', id + ': the next one rises'); }
      m.damage(m.me, 9999, y.foe, m._hit(y.foe.cur().def, false, m.me.x, m.me.y + 1, m.me.z, 0, 0, 1, false)); T.ok(m.me.alive && m.phase === 'live', id + ': the player never falls'); T.ok(y.score >= 0, 'never below zero');
      T.ok(m.until('camp', y.d.time + 6), id + ': ends'); T.ok(y.end && y.end.tries === S.d.yard[id].tries, 'booked'); n = y.end.tries;
      y.next = id; m.run(0.05); T.ok(m.phase === 'countdown' && y.score === 0 && y.clock === y.d.time, id + ': again from the start'); m.until('live'); m.finish(true);
      T.ok(S.d.yard[id].tries === n, 'leaving books nothing');
    });
    T.ok(JSON.stringify([S.d.rating, S.d.matches, S.d.streak, S.d.wins, S.d.losses]) === was, 'the record of duels is untouched');
  });

  T.test('a mark is paid once, a personal best is kept', function () {
    S.reset && S.reset(); var sh = S.d.shards, marks = Yard.DRILLS.find.marks, a, b, c;
    a = S.bookYard('find', marks[1], Yard.count(marks[1], marks)); T.ok(a.marks === 2 && a.fresh === 2 && a.xp === 80 && S.d.shards >= sh + 40, JSON.stringify(a));
    sh = S.d.shards; b = S.bookYard('find', marks[1], 2); T.ok(b.fresh === 0 && b.xp === 0 && S.d.shards === sh, 'not twice');
    c = S.bookYard('find', 1, 0); T.ok(c.best === marks[1] && S.d.yard.find.marks === 2 && c.was === marks[1], 'a bad day takes nothing away'); T.ok(S.yardMarks() === 2, 'two of nine');
    T.ok(Yard.count(0, marks) === 0 && Yard.count(marks[0], marks) === 1 && Yard.count(999, marks) === 3, 'counting');
    S.load(); T.ok(S.d.yard.find.best === marks[1] && S.d.yard.peek.tries === 0, 'kept');
  });

  T.test('the record of trials: stays in its own drawer, keeps the last forty, is a clean table, survives rubbish and can be erased', function () {
    store.shardfall_trials_v1 = '{broken'; Diary.forget(); T.ok(Diary.all().length === 0, 'rubbish');
    function res(i, by) { return { coach: { t: 100, first: { sight: 3, hit: -1, hurt: 2, t: 20 }, sight: 3, hit: 5, shots: 40, hits: 12 + i % 3, acc: 0.3, cover: 2, taken: 80, unseen: 20 }, meter: { n: 600, t: 10, slow: 6, worst: 0.05 }, desk: by, slips: 2, map: 'court', mode: 'duel', ranked: true, won: i % 2 === 0, roundsWon: 5, roundsLost: 2 }; }
    for (var i = 0; i < 45; i++) Diary.add(res(i, i % 2 === 0), S.d.settings, { W: 844, H: 390, s: 3 });
    T.ok(Diary.all().length === 40, 'forty'); Diary.forget(); T.ok(Diary.all().length === 40, 'after a new start');
    var L = Diary.text().split('\n'), e = Diary.all()[0]; T.ok(L.length === 41 && L.every(function (l) { return l.split(',').length === Diary.COLS.length; }), 'a table'); T.ok(L[0].split(',').length === Object.keys(e).length, 'every column is there: ' + Object.keys(e).filter(function (k) { return Diary.COLS.indexOf(k) < 0; }));
    T.ok(e.fps === 60 && e.slow === 1 && e.hit1 === -1 && e.acc === 30 && e.screen === '844x390@3', JSON.stringify(e)); T.ok(Diary.text().indexOf(S.d.name) < 0, 'without the name');
    T.ok(Diary.usual('touch').n === 10 && Diary.usual('mouse').n === 10, 'the usual figures of each input'); T.ok(!Diary.add({ coach: null }, S.d.settings, null), 'runs and exercises are not duels');
    T.ok(JSON.stringify(store.shardfall_save_v1 || '').indexOf('unseen') < 0, 'not in the profile'); Diary.erase(); T.ok(Diary.all().length === 0 && store.shardfall_trials_v1 === '[]' && Diary.usual('touch') === null, 'erased');
  });

  T.test('nothing in the game can send anything anywhere', function () {
    var fs = require('fs'), bad = [];
    fs.readdirSync(JS).concat(['../game.js']).forEach(function (f) { if (/\.js$/.test(f)) { var s = fs.readFileSync(path.join(JS, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); if (/wx\.(request\b|uploadFile|connectSocket|login|getUserProfile|reportEvent|cloud)|XMLHttpRequest|fetch\(|sendBeacon|WebSocket/.test(s)) bad.push(f); } });
    T.ok(!bad.length, bad.join(', '));
  });

  T.test('better than usual brings a little experience, also after a defeat; the old way brings the same as before', function () {
    S.reset && S.reset(); Diary.erase(); S.d.matches = 5;
    function res(acc, hit) { return { mode: 'duel', ranked: false, won: false, roundsWon: 1, roundsLost: 5, kills: 1, deaths: 5, damage: 200, headshots: 0, rows: [], medals: {}, medalXp: 0, map: 'court', slips: 0, desk: false, meter: { n: 60, t: 1, slow: 0, worst: 0.02 }, skillB: 0.5,
      bySlot: {}, utilityUsed: 0, loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' }, coach: { t: 60, first: null, sight: 3, hit: hit, shots: 30, hits: 30 * acc, acc: acc, cover: 0, taken: 0, unseen: 0, tip: null } }; }
    var a = S.applyMatch(res(0.2, 6)), b, i; T.ok(a.skill && a.skill.was === null, 'nothing to compare with yet');
    for (i = 0; i < 4; i++) Diary.add(res(0.2, 6), S.d.settings, null);
    b = S.applyMatch(res(0.35, 4)); T.ok(b.skill.was && b.xpParts.filter(function (p) { return /usual|Quicker/.test(p.label || p[0]); }).length === 2, JSON.stringify(b.xpParts));
    b = S.applyMatch(res(0.2, 6)); T.ok(b.xpParts.filter(function (p) { return /usual|Quicker/.test(p.label || p[0]); }).length === 0, 'the usual: ' + JSON.stringify(b.xpParts));
  });
};
