'use strict';
/** The rules around the fighting: the first duel, time-out, pauses, and how the rivals grow with the player. */
module.exports = function (T, H) {
  var G = H.load(), D = G.D, M = G.M, Match = G.Match;

  /** Runs a live round until fn returns true or t seconds are over; returns the seconds. */
  function until(m, t, fn) { for (var s = 0; s < t; s += 1 / 60) { m.update(1 / 60); if (fn(s)) return s; } return t; }
  function live(m) { m.startRound(); m.phaseT = 0.001; m.update(1 / 60); return m; }

  T.test('the very first duel is a warm-up: weak rivals with the free weapons, who hurt less; renown stays as it is', function () {
    var i, r, free = { pulsar: 1, sidekick: 1, shiv: 1, frag: 1 };
    ['duel', 'trios'].forEach(function (mode) {
      for (i = 0; i < 30; i++) {
        r = Match.makeRoster(G.profile({ matches: 0, rating: 0 }), mode, true, { mut: '' }); T.ok(r.warmup === true, 'warmup ' + r.warmup);
        r.b.forEach(function (o) { T.ok(o.skill < -0.2, 'strength ' + o.skill); for (var s in o.loadout) T.ok(free[o.loadout[s]], o.loadout[s]); });
      }
    });
    T.ok(!Match.makeRoster(G.profile({ matches: 1, rating: 0 }), 'duel', true, {}).warmup, 'second match');
    T.ok(!Match.makeRoster(G.profile({ matches: 0 }), 'story', false, { chapter: D.STORY[0], index: 0 }).warmup, 'story');
    T.ok(!Match.makeRoster(G.profile({ matches: 0 }), 'arcade', false, { mut: 'lowgrav' }).warmup, 'twist');
    var m = live(G.match({ profile: { matches: 0, rating: 0 }, random: false })), p = m.player, f = m.teams.b[0];
    T.ok(m.warmup === true && m.ranked === false, 'match'); m.damage(p, 50, f); m.damage(f, 50, p); T.ok(p.hp === 120 && f.hp === 100, 'player ' + p.hp + ', rival ' + f.hp); m.finish(false); T.ok(m.result.ranked === false, 'result');
    m = live(G.match({ random: false })); p = m.player; T.ok(m.warmup === false && m.truce === false && m.ranked === true, 'any other match'); m.damage(p, 50, m.teams.b[0]); T.ok(p.hp === 100, 'hurts as always');
  });

  T.test('warm-up: nobody attacks while the hints of the first round run, for half a minute at most and only until the player attacks', function () {
    function start(step) {
      var m = G.match({ mode: 'duel', profile: { matches: 0, rating: 0 }, random: false }); m.hud.tut = { step: step }; m.settings.autoFire = false; live(m);
      var f = m.teams.b[0], p = m.player; f.x = 2; f.z = 4; f.yaw = 0; p.x = 2; p.z = 12; p.hp = f.hp = 1e5; f.bot.reset(); return m;             // eye to eye from the first moment
    }
    function shot(m, t) { var f = m.teams.b[0]; return until(m, t, function () { return f.lastShotT > 0 || f.meleeT > 0 || f.tossT > 0; }); }
    var a = [], b = [], c = [], i, m;
    for (i = 0; i < 4; i++) {
      a.push(shot(start(0), 60));                                                                  // reads and reads
      m = start(0); until(m, 5, function () { return false; }); T.ok(m.truce, 'still quiet'); m.player.lastShotT = m.time; b.push(shot(m, 30));       // shoots after five seconds
      m = start(0); until(m, 5, function () { return false; }); m.hud.tut.step = 99; c.push(shot(m, 30));                                        // is done with the hints
    }
    T.ok(Math.min.apply(0, a) > 30.5 && Math.max.apply(0, a) < 50, 'who only reads: first shot after ' + a.map(function (v) { return v.toFixed(1); }));
    T.ok(Math.min.apply(0, b) > 0.9 && Math.min.apply(0, b) < 12, 'answer to the first shot after ' + b); T.ok(Math.min.apply(0, c) > 0.9 && Math.min.apply(0, c) < 12, 'after the hints ' + c);
    T.info('a reader is left in peace for ' + Math.min.apply(0, a).toFixed(1) + ' s, an attack is answered after ' + Math.min.apply(0, b).toFixed(1) + ' s');
    m = start(0); m.startRound(); m.phaseT = 0.001; m.update(1 / 60); m.update(1 / 60); T.ok(!m.truce, 'second round');
  });

  T.test('changing the weapon back and forth, or using a tool, wins no time between two shots or two blows', function () {
    var out = [];
    /** Seconds from the first to the second shot of slot k; now(t) = slot asked for, or 'util', t seconds after the first. */
    function pause(arm, util, now, guard) {
      var def = D.WEAPONS[arm], k = D.SLOTS.indexOf(def.slot), L = { utility: util || 'frag' }, m, p, t = 0, n = 0, first = -1, last = 0, w, did = {}, am; L[def.slot] = arm;
      m = live(G.match({ loadout: L, random: false })); m._playerInput = m._updateEvents = function () {}; m.actors.forEach(function (a) { a.bot = null; }); p = m.player; p.pitch = 0.6;
      p.input.slot = k; until(m, 0.6, function () { return false; }); if (def.scope) { p.input.ads = true; until(m, 0.6, function () { return false; }); } p.ads = def.scope ? 1 : 0;
      for (; t < 6 && n < (def.kind === 'burst' ? 4 : 2); t += 1 / 60) {
        am = def.mag ? p.slots[k].ammo : p.meleeT; p.hp = 100; w = first < 0 ? null : now(t - first); if (w !== null && did[w[0]] === undefined) { did[w[0]] = 1; if (w[1] === 'util') p.input.util = true; else p.input.slot = w[1]; }
        if (p.slot === k) { if (guard) p.input.ads = p.fireT <= 0; else p.input.fire = def.auto !== false; }
        m.roundTime = 80; m.update(1 / 60); p.input.ads = !!def.scope; if (guard) p.input.ads = false; p.input.fire = false;
        if (def.mag ? p.slots[k].ammo < am : p.meleeT > am) { n++; if (first < 0) first = t; last = t; }
      }
      T.ok(n > 1, arm + ' did not shoot twice'); return last - first;
    }
    function quiet() { return null; }
    D.WEAPON_IDS.forEach(function (arm) {
      var def = D.WEAPONS[arm], k = D.SLOTS.indexOf(def.slot), was, i; if (k > 2) return;
      [false, true].forEach(function (guard) {
        if (guard && !def.parry) return;
        was = pause(arm, 'frag', quiet, guard);
        [0, 1, 2].forEach(function (o) {
          if (o === k) return;
          [0.02, 0.12, 0.3].forEach(function (tap) {
            i = pause(arm, 'frag', function (t) { if (k === 2) t -= def.rate; return t > 2 * tap ? ['back', k] : (t > tap ? ['away', o] : null); }, guard);       // nobody changes in the middle of a blow
            T.ok(i > was - 0.034, arm + (guard ? ' (guard)' : '') + ' by way of slot ' + (o + 1) + ' in taps of ' + tap + ' s: ' + i.toFixed(2) + ' s instead of ' + was.toFixed(2));
          });
        });
        if (!guard) ['frag', 'stun', 'medi', 'dash'].forEach(function (u) { i = pause(arm, u, function (t) { return t > 0.05 ? ['tool', 'util'] : null; }); T.ok(i > was - 0.034, arm + ' with ' + u + ': ' + i.toFixed(2) + ' s instead of ' + was.toFixed(2)); });
        if (was > 0.7) out.push(def.name + (guard ? ' (guard)' : '') + ' ' + was.toFixed(2) + ' s');
      });
    });
    T.info(out.join(', '));
    // a new round begins without what was left
    var m = live(G.match({ loadout: { primary: 'farsight' }, random: false })), p = m.player; m._playerInput = function () {}; p.fireT = 1.2; p.input.slot = 1; m.update(1 / 60); T.ok(p.slots[0].rest > 1, 'rest ' + p.slots[0].rest); m.startRound(); T.ok(p.slots[0].rest === 0 && p.fireT === 0, 'carried into the next round');
  });

  T.test('the shock of the Toll stays on its side of a wall', function () {
    var out = [];
    ['court', 'hollow'].forEach(function (id) {
      var m = live(G.match({ map: id, random: false, loadout: { melee: 'quake' } })), p = m.player, b = m.teams.b[0], w = m.world, def = D.WEAPONS.quake, hidden = 0, hurt = 0, plain = 0, felt = 0, i, x, z, a, d, y, bx, by, bz, open;
      for (i = 0; i < 60000 && (hidden < 40 || plain < 200); i++) {
        x = M.rand(-13, 13); z = M.rand(-15, 15); a = M.rand(0, 6.283); d = M.rand(1.2, 3.3); bx = x + Math.cos(a) * d; bz = z + Math.sin(a) * d; y = w.support(x, z, 0.28, 0.6); by = w.support(bx, bz, 0.28, y + 0.45);
        if (y > 0.5 || Math.abs(by - y) > 0.45 || !w.free(x, z, 0.3, y + 0.33, y + 1.78) || !w.free(bx, bz, 0.3, by + 0.33, by + 1.78)) continue;
        // covered: nothing of the body can be seen from the eyes, neither side nor feet nor head
        open = [0.15, 0.5, 0.9, 1.26, 1.62].filter(function (h) { return [-0.25, 0, 0.25].some(function (k) { return w.open(x, y + 1.5, z, bx - Math.sin(a) * k, by + h, bz + Math.cos(a) * k); }); }).length;
        if (open && open < 5) continue;
        p.reset(x, y, z, M.yawTo(bx - x, bz - z)); b.reset(bx, by, bz, 0); b.slammed = undefined; m.phase = 'live'; m._slam(p, def);
        if (open) { plain++; if (d < 2.8 && b.hp < 150) felt++; else if (d >= 2.8) plain--; } else { hidden++; if (b.hp < 150 || b.stun > 0) hurt++; }
      }
      T.ok(hidden > 10 && !hurt, id + ': ' + hurt + ' of ' + hidden + ' hurt behind cover'); T.ok(felt > 0.95 * plain, id + ': only ' + felt + ' of ' + plain + ' in the open'); out.push(id + ' ' + hurt + ' of ' + hidden + ' behind cover, ' + felt + ' of ' + plain + ' in the open');
    });
    T.info(out.join('; '));
  });

  T.test('time runs out: more couriers standing, then more health as it is shown; a tie is played again; the interface can tell why', function () {
    function out(mode, hp) {                               // hp: of everybody, 0 = folded before
      var m = live(G.match({ mode: mode, random: false })), i; m._playerInput = m._updateEvents = function () {}; m.actors.forEach(function (a) { a.bot = null; });
      T.ok(m.byTime === null, 'set before time is up');
      for (i = 0; i < hp.length; i++) { m.actors[i].hp = hp[i]; m.actors[i].alive = hp[i] > 0; }
      m.roundTime = 0.02; m.update(1 / 60); m.update(1 / 60); T.ok(m.phase === 'roundEnd', 'phase ' + m.phase); return m;
    }
    function told(m, win, a, b, na, nb) {
      var r = m.byTime; T.ok(m.roundWinner === win, 'winner ' + m.roundWinner + ' instead of ' + win); T.ok(r && r.a === a && r.b === b && r.na === na && r.nb === nb, JSON.stringify(r));
      T.ok(m.score.a === (win === 'a' ? 1 : 0) && m.score.b === (win === 'b' ? 1 : 0), 'score'); T.ok(until(m, 9, function () { return m.phase === 'countdown'; }) < 5 && m.round === 2 && m.byTime === null, 'next round');
    }
    told(out('duel', [149, 150]), 'b', 149, 150, 1, 1); told(out('duel', [100.4, 90]), 'a', 101, 90, 1, 1);
    told(out('duel', [150, 150]), null, 150, 150, 1, 1); told(out('duel', [149.6, 149.2]), null, 150, 150, 1, 1);          // both read 150
    told(out('doubles', [60, 60, 0, 150]), 'a', 120, 150, 2, 1); told(out('trios', [0, 0, 150, 1, 1, 0]), 'b', 150, 2, 1, 2); told(out('doubles', [80, 0, 0, 90]), 'b', 80, 90, 1, 1);
    var m = live(G.match({ random: false })); m.damage(m.teams.b[0], 999, m.player); T.ok(m.phase === 'roundEnd' && m.roundWinner === 'a' && m.byTime === null, 'a round that ends before its time');
  });

  T.test('between two rounds: a countdown of 2 s after the first, no beat without its number, and the result can be tapped away after a second', function () {
    var heard = G.audio.calls, m = G.match({ random: false }), b = m.teams.b[0], n, t, beats;
    m._playerInput = m._updateEvents = function () {}; b.bot = null;
    /** Runs the countdown; returns its length and the numbers that were on the screen when a beat was heard. */
    function count() {
      var was = heard.count || 0, go = heard.go || 0, a = []; t = 0;
      while (m.phase === 'countdown' && t < 9) { m.update(1 / 60); t += 1 / 60; if ((heard.count || 0) > was) { was = heard.count; a.push(Math.ceil(m.phaseT)); } }
      T.ok(heard.go === go + 1, 'no go'); return a.join('');
    }
    m.startRound(); beats = count(); T.ok(beats === '321' && Math.abs(t - 3.6) < 0.05, 'first round ' + beats + ' in ' + t.toFixed(2) + ' s');
    for (n = 2; n < 5; n++) {
      T.ok(m.skipRound() === false && m.phase === 'live', 'skips a round that is played'); m.damage(b, 999, m.player); T.ok(m.phase === 'roundEnd', m.phase);
      if (n === 2) { t = until(m, 9, function () { return m.phase !== 'roundEnd'; }); T.ok(t > 3.1 && t < 3.3, 'goes on by itself after ' + t); }
      else { t = until(m, 9, function () { return m.skipRound(); }); T.ok(t > 0.95 && t < 1.05, 'tapped away after ' + t); m.update(1 / 60); }
      T.ok(m.phase === 'countdown' && m.round === n && m.phaseT > 1.9, 'round ' + m.round + ' ' + m.phase); T.ok(m.skipRound() === false, 'skips the countdown'); T.ok(b.alive && b.hp === 150 && m.timeScale === 1, 'not a fresh start');
      beats = count(); T.ok(beats === '21' && Math.abs(t - 2) < 0.05, 'round ' + n + ': ' + beats + ' in ' + t.toFixed(2) + ' s');
    }
    m.score.a = m.mode.target - 1; m.damage(b, 999, m.player); T.ok(m.matchWinner === 'a', 'last round'); m.paused = true; m.phaseT = 1; T.ok(m.skipRound() === false, 'while the game rests'); m.paused = false; m.phaseT = 3.6;
    t = until(m, 9, function () { return m.skipRound(); }); T.ok(t > 1.1 && t < 1.25 && m.slowT <= 0, 'after ' + t); m.update(1 / 60); T.ok(m.phase === 'victory' && m.skipRound() === false, m.phase);
  });

  T.test('running into somebody: both go on with their common speed, he is no trolley; one dull knock; nobody trembles, is pushed over an edge or into a wall', function () {
    var heard = G.audio.calls, out = [];
    function box(x0, y0, z0, x1, y1, z1) { return { k: 'box', min: [x0, y0, z0], max: [x1, y1, z1], surf: 'stone', role: 'floor' }; }
    /** Bare floor, everybody out of the way except the two: he stands at z = 0, the player comes from z = 3. */
    function meet(foe, solids, y) {
      var m = live(G.match({ mode: 'doubles', random: false })), p = m.player, o = foe ? m.teams.b[0] : m.teams.a[1];
      m.world = new G.World.World('court', { half: [30, 30], solids: [box(-31, -1, -31, 31, 0, 31)].concat(solids || []), water: [], dyn: [], perches: [[0, 0, 0]], spawns: { a: [[0, 0, 0, 0]], b: [[0, 0, 0, 0]] } });
      m.nav = new G.Nav(m.world); m.props = new G.props(m.world); m._playerInput = m._updateEvents = function () {};
      m.actors.forEach(function (a, i) { a.bot = null; a.reset(-20 + 2 * i, 0, -20, 0); }); p.reset(0, y || 0, 3, 0); o.reset(0, y || 0, 0, Math.PI); m.me = p; m.him = o; p.input.mz = -1; return m;
    }
    [60, 30].forEach(function (fps) { [true, false].forEach(function (foe) {
      var m = meet(foe), p = m.me, o = m.him, n = 0, was = heard.hit_cloth || 0, t, who = (foe ? 'rival' : 'friend') + ' at ' + fps + ' fps: ';
      while (o.vz === 0 && n++ < 100) m.update(1 / fps);
      T.near(p.vz, o.vz, 0.01, who + 'speeds after the knock'); T.near(o.vz, -3.6, 0.35, who + 'common speed'); T.ok(foe ? o.reelT > 0.2 && p.reelT > 0.2 : o.reelT <= 0 && p.reelT <= 0, who + 'stagger ' + o.reelT);
      for (t = 0; t < 1; t += 1 / fps) m.update(1 / fps);
      T.ok(-o.z > 0.25 && -o.z < 1.3, who + 'pushed ' + -o.z + ' m in a second'); T.ok(p.speed < 1.1, who + 'he goes on at ' + p.speed); T.ok(heard.hit_cloth === was + 1, who + (heard.hit_cloth - was) + ' knocks'); out.push(who + (-o.z).toFixed(2) + ' m');
      // half a step back and at him again and again
      was = heard.hit_cloth; for (t = 0; t < 10; t += 1 / fps) { p.input.mz = t % 0.4 < 0.12 ? 1 : -1; p.vz = p.input.mz < 0 ? Math.min(p.vz, -5) : p.vz; m.update(1 / fps); }
      n = heard.hit_cloth - was; T.ok(n > 5 && n <= 21, who + n + ' knocks in ten seconds');
      // both against each other, then the shoulder of one who passes
      m = meet(foe); p = m.me; o = m.him; o.input.mz = 1; o.yaw = Math.PI; for (t = 0; t < 1; t += 1 / fps) m.update(1 / fps);
      var lo = p.z, hi = p.z; for (t = 0; t < 1.5; t += 1 / fps) { m.update(1 / fps); lo = Math.min(lo, p.z); hi = Math.max(hi, p.z); } T.ok(hi - lo < 0.02, who + 'pressed together he moves by ' + (hi - lo)); T.ok(p.z - o.z > 0.55, who + 'inside each other');
      m = meet(foe); p = m.me; o = m.him; p.x = 0.55; for (t = 0; t < 0.8; t += 1 / fps) m.update(1 / fps); T.ok(p.z < -1 && o.z > -0.6, who + 'a brush of the shoulder stops him at ' + p.z);
      // on a dais 1 m high, 0.8 m before its edge; in front of a wall
      m = meet(foe, [box(-3, 0, -0.8, 3, 1, 6)], 1); p = m.me; o = m.him; for (t = 0; t < 2; t += 1 / fps) m.update(1 / fps); T.ok(o.y === 1 && o.z > -0.8, who + 'over the edge, z ' + o.z);
      m = meet(foe, [box(-3, 0, -2, 3, 3, -0.4)]); p = m.me; o = m.him; for (t = 0; t < 1; t += 1 / fps) { m.update(1 / fps); T.ok(o.z > -0.101, who + 'in the wall'); } T.ok(p.z - o.z > 0.5, who + 'he is squeezed, ' + (p.z - o.z));
    }); });
    // three in a corner
    var c = meet(true, [box(-3, 0, -2, 3, 3, -0.4), box(-3, 0, -2, -0.4, 3, 6)]), q = c.teams.b[1], k, j = 0; q.reset(1.2, 0, 1.2, 0); q.input.mx = -1; q.input.mz = -0.6; q.yaw = 1;
    for (k = 0; k < 150; k++) { c.update(1 / 60); if (k > 60) c.actors.forEach(function (a) { j = Math.max(j, Math.abs(a.x - a.px) + Math.abs(a.z - a.pz)); }); }
    T.ok(j < 0.03, 'three in a corner move by ' + j + ' m a frame'); T.info(out.join(', ') + ' in the second after it; three in a corner ' + (j * 1000).toFixed(0) + ' mm a frame');
  });

  /* ---- how the rivals grow with the player ---- */
  var P = require(G.dir + '/platform'), S = require(G.dir + '/save'), store = {};
  P.storageGet = function (k) { return store[k]; }; P.storageSet = function (k, v) { store[k] = v; };
  function fresh() { store = {}; S.load(); return S.d; }
  /** What a match returns, as far as the profile looks at it. */
  function result(won, lost, o) {
    var r = { mode: 'duel', ranked: true, map: 'court', won: won > lost, quit: false, roundsWon: won, roundsLost: lost, kills: won, deaths: lost, headshots: 0, damage: 0, bySlot: { primary: 0, secondary: 0, melee: 0, utility: 0 }, byWeapon: {}, utilityUsed: 0, flawless: 0, medals: {}, medalXp: 0, shards: 0, mut: '', story: -1 };
    for (var k in o) r[k] = o[k]; return r;
  }

  T.test('renown: the ladder comes to rest where the player wins about every other duel, and people of all kinds find their place on it', function () {
    var rnd = 7, out = [], strengths = [0.1, 0.3, 0.5, 0.7];
    function random() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
    /** Share of rounds that a courier of strength s wins against one of strength r, fitted to matches between couriers. */
    function share(s, r) { var h = Math.max(0, r); return 1 / (1 + Math.exp(-3.75 * (s - h) + 0.64 * (s * s - h * h) + 2 * Math.min(0, r))); }
    strengths.forEach(function (s) {
      var won = 0, n = 0, at = [], k, i, a, b, q, d;
      for (k = 0; k < 40; k++) {
        d = fresh(); d.matches = 1;
        for (i = 0; i < 160; i++) {
          q = share(s, Match.makeRoster(d, 'duel', true, {}).b[0].skill); a = b = 0;
          while (a < 5 && b < 5) if (random() < q) a++; else b++;
          S.applyMatch(result(a, b)); if (i === 59) at.push(d.rating); if (i >= 100) { n++; if (a > b) won++; }
        }
      }
      at.sort(function (x, y) { return x - y; }); won /= n; T.near(won, 0.5, 0.07, 'duels won by somebody of strength ' + s + ' once the ladder rests');
      out.push(s + ': ' + D.tierOf(at[20]).name + ' ' + at[20] + ', then ' + (won * 100).toFixed(0) + ' %');
      if (s === 0.1) T.ok(D.tierOf(at[20]).index === 3 || D.tierOf(at[20]).index === 4, 'middling after 60 duels: ' + at[20]);
      if (s >= 0.5) T.ok(D.tierOf(at[20]).index >= 5, 'good after 60 duels: ' + at[20]);
    });
    T.info('after 60 duels ' + out.join('; '));
    // narrow duels weigh about the same won or lost, clear ones more; the first tally forgives; a streak of wins makes nobody stronger
    function step(rating, a, b, streak) { var d = fresh(); d.rating = rating; d.streak = streak || 0; S.applyMatch(result(a, b)); return d.rating - rating; }
    [400, 1000, 1700].forEach(function (r) {
      T.near(step(r, 5, 4), -step(r, 4, 5), 6, 'narrow duels at ' + r); T.ok(step(r, 5, 0) > 2 * step(r, 5, 4), 'a clear win at ' + r + ' gives ' + step(r, 5, 0)); T.ok(step(r, 0, 5) > -28 && step(r, 0, 5) < step(r, 4, 5), 'a clear defeat at ' + r + ' costs ' + step(r, 0, 5));
    });
    T.ok(step(200, 0, 5) >= -6 && step(200, 4, 5) >= -2 && step(200, 4, 5) < 0 && step(0, 0, 5) === 0, 'first tally');
    function mean(o) { var v = 0; for (var i = 0; i < 200; i++) v += Match.makeRoster(G.profile(o), 'duel', true, {}).b[0].skill / 200; return v; }
    T.near(mean({ rating: 900, streak: 9 }), mean({ rating: 900 }), 0.02, 'after a streak'); T.ok(mean({ rating: 0 }) < -0.4 && mean({ rating: 9000 }) > 0.9, 'weakest ' + mean({ rating: 0 }) + ', strongest ' + mean({ rating: 9000 }));
  });

  T.test('story: a rival grows weaker with every duel lost against him, hardly at first; after a win the next one waits in full strength', function () {
    var d = fresh(), last = 9, n, sk;
    function meet(i) { return Match.makeRoster(d, 'story', false, { chapter: D.STORY[i], index: i, mut: '' }).b[0].skill; }
    function play(i, a, b, quit) { S.applyMatch(result(a, b, { mode: 'story', ranked: false, story: i, quit: !!quit, won: !quit && a > b })); }
    d.story.done = 7;
    T.ok(meet(7) === D.STORY[7].skill, 'first attempt ' + meet(7));
    for (n = 0; n < 8; n++) { sk = meet(7); T.ok(sk < last || sk === -0.5, 'attempt ' + n + ': ' + sk + ' after ' + last); if (n === 1) T.near(sk, last - 0.08, 0.001, 'after the first defeat'); last = sk; play(7, 1, 3); }
    T.ok(last === -0.5 && d.story.lost === 8, 'floor ' + last + ' after ' + d.story.lost); T.ok(meet(3) === D.STORY[3].skill, 'a fold that is open already: ' + meet(3)); play(3, 0, 3); T.ok(d.story.lost === 8, 'lost at an open fold');
    play(7, 2, 1, true); T.ok(d.story.lost === 8, 'left while in front'); play(7, 0, 2, true); T.ok(d.story.lost === 9, 'left while behind'); S.save(); S.load(); d = S.d; T.ok(d.story.lost === 9, 'saved');
    play(7, 3, 2); T.ok(d.story.done === 8 && d.story.lost === 0, 'won'); T.ok(meet(7) === D.STORY[7].skill, 'again after the win ' + meet(7));
    d.story.done = 2; d.story.lost = 3; play(2, 3, 0); T.ok(meet(3) === D.STORY[3].skill, 'the next rival ' + meet(3));
    store.shardfall_save_v1 = JSON.stringify({ story: { done: 1, seen: 1, lost: 'x' } }); S.load(); T.ok(S.d.story.lost === 0, 'text in the save'); store.shardfall_save_v1 = JSON.stringify({ story: { done: 1, seen: 1, lost: -4.5 } }); S.load(); T.ok(S.d.story.lost === 0, 'a negative number');
    for (n = 1; n < 8; n++) T.ok(D.STORY[n].skill > D.STORY[n - 1].skill, 'fold ' + (n + 1) + ' is not harder than the one before');
  });
};
