'use strict';
/** Weapons in the hand, utilities, the Golden Crane, rules and the flow of a match. */
module.exports = function (T, H) {
  var G = H.load(), D = G.D, B = G.ballistics, M = G.M, Match = G.Match;

  /** Two couriers on a bare floor, live, bots switched off. */
  function pair(o) {
    o = o || {};
    var m = G.match({ mode: o.mode || 'duel', map: 'court', mut: o.mut || '', random: false, loadout: o.loadout, enemy: o.enemy, skill: 0.5 });
    if (!o.court) {
      m.world = new G.World.World('court', { half: [30, 30], solids: [{ k: 'box', min: [-31, -1, -31], max: [31, 0, 31], surf: 'stone', role: 'floor' }].concat(o.solids || []), water: [], dyn: [], perches: [[0, 0, 0], [0, 0, 5]], spawns: { a: [[0, 0, 10, 0], [2, 0, 10, 0]], b: [[0, 0, -10, 3.14], [2, 0, -10, 3.14]] } });
      m.nav = new G.Nav(m.world); m.props = new G.props(m.world);
    }
    m._playerInput = function () {};
    if (!o.events) m._updateEvents = function () {};
    m.actors.forEach(function (a) { if (a.bot) { a.bot.update = function () {}; } });
    m.fresh = function () { m.startRound(); m.phaseT = 0; m.update(1 / 60); m.actors.forEach(function (a) { a.swapT = 0; a.hp = 150; }); };
    m.fresh();
    m.me = m.player; m.foe = m.teams.b[0];
    m.at = function (a, x, z, yaw) { a.x = a.px = x; a.y = a.py = 0; a.z = a.pz = z; a.yaw = yaw || 0; a.vx = a.vy = a.vz = 0; a.onGround = true; };
    m.run = function (t, fn) { for (var i = 0, n = Math.round(t * 60); i < n; i++) { if (fn) fn(i / 60); m.update(1 / 60); } };
    m.at(m.me, 0, 5, 0); m.at(m.foe, 0, -5, Math.PI);
    return m;
  }

  T.test('time to defeat with body shots is within 15 % of the plan at typical ranges', function () {
    // seconds from the first shot to the last, with hits on the body only; those of the two dearest were shortened on purpose (they were 1.3 and 1.35)
    var OLD = { pulsar: [14, 0.9], hornet: [8, 0.867], breaker: [5, 0.783], tricore: [16, 1.067], farsight: [20, 1.071], comet: [12, 0.47], sidekick: [10, 1.091], zip: [6, 0.8], verdict: [12, 1.043], shiv: [1.5, 0.8], arcblade: [1.8, 0.74], quake: [1.8, 1.38] };
    var out = [];
    Object.keys(OLD).forEach(function (id) {
      var slot = D.WEAPONS[id].slot, load = {}, runs = [], n = 15, a = [0, 0, 0], mid; load[slot] = id;
      var m = pair({ loadout: load });
      for (var k = 0; k < n; k++) {
        if (k) m.fresh();
        var p = m.me, d = m.foe, def = D.WEAPONS[id], si = D.SLOTS.indexOf(slot), t0 = -1, t = 0;
        m.at(p, 0, OLD[id][0] / 2, 0); m.at(d, 0, -OLD[id][0] / 2, Math.PI); p.slot = si; p.ads = def.scope ? 1 : 0;
        while (m.phase === 'live' && t < 9) {
          d.vx = d.vz = 0; d.x = 0; d.z = -OLD[id][0] / 2;
          if (def.v0) { B.aim(def, p.x, p.eyeY(), p.z, d.x, def.kind === 'launcher' ? 1.1 : 1.17, d.z, 0, 0, 0, a); p.yaw = a[0]; p.pitch = a[1] - p.kick; } else p.pitch = -0.25;
          p.input.fire = true; p.input.ads = !!def.scope;
          var am = p.slots[si].ammo, was = m.time; m.update(1 / 120);                  // time of the game: a hit holds the clock for a moment, for both
          if (t0 < 0 && (def.kind === 'melee' || p.slots[si].ammo < am)) t0 = t;
          t += m.time - was;
        }
        runs.push(t - t0);
      }
      mid = runs.sort(function (x, y) { return x - y; })[n >> 1];                        // the median: now and then a rocket flutters past
      T.near(mid / OLD[id][1], 1, 0.15, id + ' against the plan');
      out.push(id + ' ' + mid.toFixed(2) + '/' + OLD[id][1].toFixed(2));
    });
    T.info(out.join(', '));
  });

  T.test('the dearest weapons are worth their price: a rocket that meets a courier folds him, beside him it takes two; the long gun needs the mask or two hits', function () {
    var m = pair({ loadout: { primary: 'comet' } }), f = m.foe, c = D.WEAPONS.comet, n = D.WEAPONS.farsight, left = [], i;
    for (i = 0; i < 48; i++) {
      m.fresh(); m.at(m.me, 0, 6, 0); m.at(f, 0, -6, i * 0.5); m.shots.fire(m.me, c, 0, 1.2, 5, 0, 0, -1, null); for (var t = 0; t < 1.5 && m.shots.live.length; t += 1 / 60) { f.x = 0; f.z = -6; m.update(1 / 60); }
      left.push(f.hp);                                                            // now and then one flutters past
    }
    T.ok(left.filter(function (h) { return h <= 0; }).length >= 34, 'health left after a rocket: ' + left);
    [0.8, 1.2, 1.6].forEach(function (d) { m.fresh(); m.at(m.me, 0, 9, 0); m.at(f, 0, -6, 0); m.explode(d, 0.05, -6, c, m.me); T.ok(f.hp > 25 && f.hp < 75, d + ' m beside him: ' + f.hp); m.explode(d, 0.05, -6, c, m.me); T.ok(!f.alive, 'the second at ' + d + ' m'); });
    m.fresh(); m.at(f, 0, -5, 0); m.explode(4, 0.05, -5, c, m.me); T.ok(f.hp > 135, '4 m beside him: ' + f.hp);
    m.fresh(); m.hitBody(f, m.me, n, 1, 0, 0, 1.2, 0, 0, 0, -1); T.ok(f.alive, 'needle in the body: ' + f.hp); m.hitBody(f, m.me, n, 1, 2, 0, 0.5, 0, 0, 0, -1); T.ok(!f.alive, 'and one in the leg');
    m.fresh(); m.hitBody(f, m.me, n, 0.8, 1, 0, 1.65, 0, 0, 0, -1); T.ok(!f.alive, 'needle in the mask');
    T.ok(n.stats[0] > D.WEAPONS.breaker.stats[0] && c.stats[0] >= n.stats[0] && n.stats[1] < c.stats[1] && c.stats[1] < D.WEAPONS.breaker.stats[1], 'bars of the armoury');
  });

  T.test('zones: head counts by the weapon, arms and legs count 0.8', function () {
    var m = pair(), f = m.foe, d = D.WEAPONS.verdict;
    m.hitBody(f, m.me, d, 1, 0, 0, 1.2, 0, 0, 0, -1); T.ok(f.hp === 94, 'body ' + f.hp); f.hp = 150;
    m.hitBody(f, m.me, d, 1, 2, 0, 0.5, 0, 0, 0, -1); T.ok(f.hp === 105, 'leg ' + f.hp); f.hp = 150;
    m.hitBody(f, m.me, d, 1, 1, 0, 1.65, 0, 0, 0, -1); T.ok(f.hp === 52, 'head ' + f.hp);
  });

  T.test('recoil comes from momentum: the shot leaves before the kick, the view settles again', function () {
    var m = pair({ loadout: { primary: 'farsight' } }), p = m.me; p.ads = 1; p.input.ads = true; p.input.fire = true; m.foe.x = 9;
    m.run(1 / 60); p.input.fire = false; var k = p.kick; T.ok(k > 0.02 && k < 0.12, 'kick ' + k); m.run(0.8); T.less(p.kick, 0.002, 'kick after 0.8 s');
    ['pulsar', 'verdict', 'breaker'].forEach(function (id) { var a = D.WEAPONS[id]; T.near(a.recoil, 0.75 * (a.pellets * a.mass * a.v0 + a.powder * 1370) / a.arm, 1e-9, id); });
    T.ok(D.WEAPONS.zip.recoil < D.WEAPONS.sidekick.recoil && D.WEAPONS.verdict.recoil > 3 * D.WEAPONS.pulsar.recoil, 'order');
  });

  T.test('Bellmouth pushes a courier back, the less the farther the pellets have flown; a dart does not', function () {
    var was = 9, out = [];
    [1.5, 4, 8, 14].forEach(function (d) {
      var all = 0, k;
      for (k = 0; k < 8; k++) {                                                    // eight shots each, for the pellets spread at random
        var m = pair({ loadout: { primary: 'breaker' } }), f = m.foe, v = 0; f.hp = 1e4; m.at(f, 0, 5 - d, 0); m.at(m.me, 0, 5, 0); m.me.pitch = M.pitchTo(0, 1.2 - m.me.eyeY(), d); m.me.input.fire = true; m.run(1 / 60);
        m.me.input.fire = false; m.run(0.2, function () { v = Math.min(v, f.vz); }); all -= v / 8;
      }
      T.less(all, was, 'speed at ' + d + ' m'); was = all; out.push(all.toFixed(1) + ' m/s at ' + d + ' m'); T.ok(all < 2.7 && all > (d < 5 ? 0.8 : 0.1), 'speed ' + all);
    });
    T.info(out.join(', '));
    var m = pair(), f = m.foe; f.hp = 1e4; m.at(m.me, 0, 0, 0); m.me.input.fire = true; m.run(0.5); T.near(f.vz, 0, 0.01, 'darts push');
  });

  T.test('every gun keeps its rate of fire, whatever the frame rate', function () {
    ['zip', 'pulsar', 'tricore', 'hornet', 'breaker', 'verdict'].forEach(function (id) {
      var slot = D.WEAPONS[id].slot, L = {}, base = 0; L[slot] = id;
      [1 / 120, 1 / 60, 1 / 30, 1 / 15, 0.1].forEach(function (dt) {
        var m = pair({ loadout: L }), p = m.me, t = 0, n = 0, si = D.SLOTS.indexOf(slot), was, first = -1, last = 0; m.at(m.foe, 9, 20, 0); p.slot = si; p.input.fire = true;
        while (t < 6 && p.slots[si].ammo > 0) {
          was = p.slots[si].ammo; if (D.WEAPONS[id].auto === false || id === 'verdict') p.input.fire = !p.input.fire || p.fireT > 0;
          m.update(dt); t += dt;
          if (p.slots[si].ammo < was) { n += was - p.slots[si].ammo; if (first < 0) first = t; last = t; }
        }
        var rate = (n - 1) / (last - first); if (!base) base = rate;
        if (D.WEAPONS[id].auto !== false && id !== 'verdict') T.near(rate / base, 1, 0.08, id + ' at ' + Math.round(1 / dt) + ' fps');
      });
    });
  });

  T.test('the fan opens for 0.18 s against darts, costs a second when used only to guard, and its stroke steps forward', function () {
    var L = { loadout: { melee: 'arcblade' } }, m = pair(L), p = m.me, open = 0; p.slot = 2; p.input.ads = true;
    m.run(1 / 60, function () {}); p.input.ads = false; open = p.parryT; T.near(open, 0.18, 0.02, 'parry window'); T.ok(p.fireT > 1 && p.fireT < 1.25, 'recovery ' + p.fireT);
    m = pair(L); p = m.me; p.slot = 2; m.at(p, 0, 5, 0); m.at(m.foe, 0, 2.2, Math.PI); p.input.fire = true; m.run(0.05); p.input.fire = false; var y = 0; m.run(0.5, function () { y = Math.max(y, p.y); });
    T.ok(p.z < 4.6 && p.z > 3.2 && y === 0, 'lunge ends at ' + p.z + ', height ' + y); T.ok(m.foe.hp === 75, 'hit ' + m.foe.hp);
    // a dart comes back and hurts the shooter
    m = pair({ enemy: { melee: 'arcblade' } }); m.foe.slot = 2; m.foe.parryT = 0.18; m.foe.pitch = -0.04; m.me.input.fire = true; m.run(1 / 60); m.me.input.fire = false; m.run(0.4);
    T.ok(m.foe.hp === 150 && m.me.hp < 150, 'foe ' + m.foe.hp + ', shooter ' + m.me.hp);
  });

  T.test('the Toll: wind-up, blow, and a shock through the ground within 2.2 m that a jump avoids; survivors reel', function () {
    var reel = 0;
    function slam(d, air, side) {
      var m = pair({ loadout: { melee: 'quake' } }), p = m.me, f = m.foe; p.slot = 2; m.at(p, 0, 5, 0); m.at(f, side || 0, 5 - d, Math.PI);
      p.input.fire = true; m.run(1 / 60); p.input.fire = false; T.ok(f.hp === 150, 'no wind-up');
      reel = 0;
      m.run(0.7, function (t) { reel = Math.max(reel, f.stun); if (air && t > 0.36) { f.y = 0.5; f.onGround = false; f.vy = 0; } }); return f.hp;
    }
    T.ok(slam(1.7) <= 40, 'blow ' + slam(1.7)); var s = slam(2.6, false, 1.5); T.ok(s < 150 && s >= 65, 'shock ' + s); T.ok(reel > 0.3 && reel <= 0.6, 'reels for ' + reel); T.ok(slam(5) === 150 && !reel, 'too far'); T.ok(slam(2.6, true, 1.5) === 150 && !reel, 'in the air');
    s = slam(0, false, 1.4); T.ok(s < 150 && reel > 0.3, 'beside him ' + s); T.ok(slam(-0.8) === 150 && !reel && slam(-0.6, false, 0.8) === 150 && !reel, 'behind him');
  });

  T.test('a throw leaves the hand 0.15 s after the button in the direction of that moment; stagger, another weapon or defeat stop it', function () {
    var m = pair({ loadout: { utility: 'frag' } }), p = m.me, L = m.shots.live, t = 1 / 60, q;
    p.input.util = true; m.run(t);
    T.ok(p.tossT > 0.1 && p.util.cd > 13 && !L.length && !p.input.util, 'arm swings: ' + p.tossT); p.yaw = 0.5; p.pitch = 0.3;
    while (!L.length && t < 1) { m.run(1 / 60); t += 1 / 60; }
    q = L[0]; T.ok(t > 0.14 && t < 0.185, 'released after ' + t); T.near(M.yawTo(q.vx, q.vz), 0.5, 0.01, 'direction'); T.ok(p.tossT === 0 && p.stats.utility === 1, 'done');
    // it is seen to start in the hand: ahead of the eye, whichever way the courier looks
    m.fpView = true; p.yaw = Math.PI / 2; p.pitch = p.kick = 0; q = m.handPos(p, [0, 0, 0]);
    T.near(q[0], p.x - 0.46, 0.03, 'ahead'); T.near(q[2], p.z + 0.125, 0.03, 'a little to the left'); T.near(q[1], p.eyeY() - 0.045, 0.03, 'just below the eye');
    [function () { p.stun = 0.4; }, function () { p.input.slot = 1; }, function () { m.damage(p, 999, m.foe, m._hit(D.WEAPONS.zip, false, 0, 1, 0, 0, 0, 1, false)); }].forEach(function (stop, i) {
      m.fresh(); m.at(p, 0, 5, 0); p.util.cd = 0; var n = p.stats.utility;
      p.input.util = true; m.run(3 / 60); stop(); m.run(0.3);
      T.ok(!L.length && p.tossT === 0 && p.stats.utility === n && p.util.cd <= 1, 'case ' + i + ' was thrown');
    });
  });

  T.test('lasting sounds: a fuse hisses and a rocket roars until it goes off, the round ends or the match is left', function () {
    var L = G.audio.loops, m = pair({ loadout: { utility: 'frag', primary: 'comet' } }), p = m.me;
    function names() { return Object.keys(L).map(function (k) { return L[k].name; }).sort().join(' '); }
    function both() { p.util.cd = 0; p.swapT = 0; p.input.util = true; m.run(0.55); p.pitch = 1.2; p.input.fire = true; m.run(1 / 60); p.input.fire = false; }
    both(); T.ok(names() === 'fuse_loop rocket_loop', 'heard: ' + names());
    m.run(0.5); var k = Object.keys(L).filter(function (i) { return /^rocket/.test(i); })[0], v = L[k].vol; m.run(0.5); T.ok(L[k].vol < v * 0.5, 'still roars without its motor');
    m.run(2.2); T.ok(names() === '', 'after the bang: ' + names());
    both(); m.fresh(); T.ok(names() === '', 'next round: ' + names());
    both(); T.ok(names() !== '', 'silent'); m.r = { deleteMesh: function () {} }; m.dispose(); T.ok(names() === '', 'left the match: ' + names());
  });

  T.test('one blast that takes everybody is a draw, whoever threw it and in whatever order; blow and blast of a rocket are one event', function () {
    ['a', 'b'].forEach(function (side) {
      var m = pair(), me = side === 'a' ? m.me : m.foe, he = side === 'a' ? m.foe : m.me, s;
      m.at(me, 0, 0, 0); m.at(he, 0, -0.8, 0); me.hp = he.hp = 20; m.explode(0, 0.5, -0.4, D.WEAPONS.frag, me);
      T.ok(!me.alive && !he.alive && m.phase === 'roundEnd' && m.roundWinner === null && m.score.a === 0 && m.score.b === 0, side + ': ' + me.alive + he.alive + ' ' + m.roundWinner + ' ' + m.score.a + ':' + m.score.b);
      T.ok(me.stats.kills === 1 && he.stats.kills === 0 && me.stats.deaths === 1 && he.stats.deaths === 1, 'scores'); T.ok(m.hold === false, 'still held');
      m.run(5); T.ok(m.phase !== 'roundEnd' && me.alive && he.alive, 'goes on with ' + m.phase);
      // the blow of the rocket alone would do; its own blast still takes the shooter with it
      m = pair({ loadout: { primary: 'comet' }, enemy: { primary: 'comet' } }); me = side === 'a' ? m.me : m.foe; he = side === 'a' ? m.foe : m.me; m.at(me, 0, 0, 0); m.at(he, 0, -1.1, 0); me.hp = he.hp = 5; s = D.WEAPONS.comet;
      m.shots.fire(me, s, 0, 1.2, -0.3, 0, 0, -1, null); m.run(0.1); T.ok(!me.alive && !he.alive && m.roundWinner === null, side + ': rocket at arm\'s length');
      m = pair({ mode: 'doubles' }); he = m.teams.b; m.at(m.me, 0, 9, 0); m.at(he[0], 0, 0, 0); m.at(he[1], 0.8, 0, 0); m.at(m.teams.a[1], 9, 20, 0); he[0].hp = he[1].hp = 9; m.explode(0.4, 0.5, 0, D.WEAPONS.frag, m.me); T.ok(m.roundWinner === 'a' && m.me.stats.kills === 2, 'both at once');
    });
  });

  T.test('damage without a direction, a place, a weapon or an attacker breaks nothing', function () {
    [undefined, {}, { x: 1, y: 1, z: 1 }, { def: D.WEAPONS.zip }, { head: true, splash: true }, { dx: 0, dy: 0, dz: 0 }].forEach(function (info, i) {
      [true, false].forEach(function (by) {
        var m = pair(), f = m.foe, h; m.damage(f, 40, by ? m.me : undefined, info); h = f.hit; T.ok(f.hp === 110 && f.alive, i + ': ' + f.hp);
        ['x', 'y', 'z', 'dx', 'dy', 'dz', 't', 'amount'].forEach(function (k) { T.ok(typeof h[k] === 'number' && h[k] === h[k], i + ': ' + k + ' = ' + h[k]); });
        T.ok(by ? m.me.stats.damage === 40 : f.stats.damage === 0, 'counted'); m.damage(f, 400, by ? m.me : null, info);
        T.ok(!f.alive && m.phase === 'roundEnd' && m.roundWinner === 'a' && m.me.stats.kills === (by ? 1 : 0) && f.stats.deaths === 1, i + ': end'); T.ok(m.feed.length === 1 && D.WEAPONS[m.feed[0].weapon], 'news'); m.run(4);
      });
    });
    var m = pair(); m.damage(m.me, 30, m.me); T.ok(m.me.hp === 120 && m.me.stats.damage === 0, 'own fault');
  });

  T.test('blows: not through a wall, over a low one, through hanging cloth; the button of touch players knows the same', function () {
    function blow(solids, id, dbl, auto) {
      var m = pair({ loadout: { melee: id }, enemy: { utility: 'dash' }, solids: solids }), p = m.me, f = m.foe; p.slot = 2; m.at(p, 0, 0.6, 0); m.at(f, 0, -0.6, Math.PI);
      if (dbl) { f.echo = f.twin; f.twin.x = f.twin.px = 0; f.twin.y = f.twin.py = 0; f.twin.z = f.twin.pz = -0.6; f.twin.h = 1.78; f.updateEcho = function () {}; m.at(f, 9, 20, 0); f.twin.readBody(); }
      if (auto) { m.hud.inp.fire = false; m._playerInput = G.Match.prototype._playerInput; } else p.input.fire = true;
      m.run(0.8, function () { if (dbl) f.updateEcho = function () {}; }); return dbl ? !f.echo : f.hp < 150;
    }
    var thin = [{ k: 'box', min: [-2, 0, -0.05], max: [2, 3, 0.05], surf: 'wood', role: 'wall' }], low = [{ k: 'box', min: [-2, 0, -0.05], max: [2, 1.15, 0.05], surf: 'wood', role: 'wall' }];
    var veil = [{ k: 'box', min: [-2, 0.5, -0.02], max: [2, 3, 0.02], surf: 'cloth', role: 'cloth', soft: 1, id: 'veil' }];
    ['shiv', 'arcblade', 'quake'].forEach(function (id) { [false, true].forEach(function (dbl) {
      T.ok(blow([], id, dbl), id + ' misses in the open, double ' + dbl); T.ok(!blow(thin, id, dbl), id + ' through the wall, double ' + dbl);
      T.ok(blow(low, id, dbl), id + ' not over the low wall, double ' + dbl); T.ok(blow(veil, id, dbl), id + ' not through the cloth, double ' + dbl);
    }); });
    T.ok(blow([], 'shiv', false, true), 'strikes by itself'); T.ok(!blow(thin, 'shiv', false, true), 'strikes at the wall by itself'); T.ok(blow(veil, 'shiv', false, true), 'cloth stops it');
  });

  T.test('Firecracker: hurts by distance, not through walls; Soul Bell staggers for up to 2.4 s', function () {
    var m = pair(), f = m.foe, d = D.WEAPONS.frag;
    m.at(f, 0, -5, 0); m.explode(0, 0.1, -4, d, m.me); var a = 150 - f.hp; f.hp = 150; m.explode(0, 0.1, -1.6, d, m.me); var b = 150 - f.hp; f.hp = 150; m.explode(0, 0.1, 0, d, m.me);
    T.ok(a > 80 && b > 5 && b < 50 && f.hp === 150, a + ', ' + b + ', ' + (150 - f.hp));
    m = pair({ solids: [{ k: 'box', min: [-3, 0, -4.4], max: [3, 3, -4], surf: 'stone', role: 'wall' }] }); m.at(m.foe, 0, -5, 0); m.explode(0, 0.1, -3.4, d, m.me); T.ok(m.foe.hp === 150, 'through the wall');
    m.at(m.foe, 0, -2, 0); m.explode(0, 0.1, -1.2, D.WEAPONS.stun, m.me); T.ok(m.foe.stun > 1.6 && m.foe.stun <= 2.4 && m.foe.hp === 138, 'stagger ' + m.foe.stun);
    m.foe.input.mz = -1; var v = 0; m.run(0.5, function () { v = Math.max(v, m.foe.speed); }); T.less(v, 3.2, 'staggering speed'); m.run(2.4); T.ok(m.foe.stun <= 0, 'never ends');
  });

  T.test('Tea Gourd: 1.2 s to drink, slow steps, +60 in two seconds, spilled by a hit', function () {
    var m = pair({ loadout: { utility: 'medi' } }), p = m.me; p.hp = 40; p.input.util = true; p.input.mz = -1; var v = 0, t = 0;
    m.run(1.1, function (s) { if (s > 0.3) v = Math.max(v, p.speed); }); T.near(v, 5.2 * 0.55, 0.15, 'speed while drinking'); T.ok(p.drinkT > 0, 'done too early'); p.input.fire = true; m.run(2 / 60); T.ok(p.slots[0].ammo === 30, 'shoots while drinking'); p.input.fire = false;
    m.run(1.8); T.near(p.hp, 100, 1, 'hp'); T.near(p.util.cd, 20 - 2.93, 0.2, 'cooldown');
    m = pair({ loadout: { utility: 'medi' } }); p = m.me; p.hp = 40; p.input.util = true; m.run(1); m.damage(p, 1, m.foe, m._hit(D.WEAPONS.zip, false, 0, 1, 0, 0, 0, 1, false)); t = p.hp; m.run(1.5); T.near(p.hp, t, 0.01, 'spilled');
  });

  T.test('Paper Echo: walks the last 2.4 s again, tears when hit, the second tap trades places', function () {
    var L = { loadout: { utility: 'dash' } }, m = pair(L), p = m.me, path = []; m.at(p, -8, 8, 0); m.at(m.foe, 0, -25, 0);
    p.input.mx = 1; m.run(3, function () { path.push([p.x, p.z]); }); p.input.mx = 0;
    var i0 = path.length - Math.round(2.4 * 60); p.input.util = true; m.run(1 / 60); var e = p.echo; T.ok(e && e.live, 'no echo'); T.near(e.x, path[i0][0], 0.25, 'starts where the owner was');
    m.run(1.2); T.near(p.echo.x, path[i0 + 72][0], 0.35, 'half way'); T.ok(Math.abs(p.echo.vx) > 2, 'stands');
    m.at(p, 5, 20, 1); var ex = p.echo.x, ez = p.echo.z; p.input.util = true; m.run(1 / 60); T.near(p.x, ex, 0.15, 'swapped x'); T.near(p.z, ez, 0.05, 'swapped z'); T.ok(p.echo && !p.echo.live, 'swaps twice');
    T.ok(p.util.cd > 3 && p.util.cd <= 7, 'cooldown ' + p.util.cd);
    m = pair(L); p = m.me; m.run(2.6); p.input.util = true; m.run(1 / 60); m.at(p, 9, 25, 0); m.shots.fire(m.foe, D.WEAPONS.pulsar, 0, 1.2, -4, 0, 0, 1, null); m.run(0.3); T.ok(!p.echo, 'does not tear'); T.ok(p.hp === 150, 'hurts the owner');
  });

  T.test('Golden Crane: call, glide, perch, taken by touch: Overdrive for its finder', function () {
    var m = pair({ court: true, events: true }), p = m.me, seen = [], last = '', v = 0, px, py, pz, low = 9; m.craneT = 0.01; m.at(p, 13, 15, 0); m.at(m.foe, -13, -15, 0);
    m.run(24, function () { var c = m.crane; if (!c) return; if (c.state !== last) { seen.push(c.state); last = c.state; } else if (c.state === 'glide') { v = Math.max(v, M.len(c.x - px, c.y - py, c.z - pz) * 60); low = Math.min(low, c.y); } px = c.x; py = c.y; pz = c.z; m.craneT = 1e9; });
    T.ok(seen.join() === 'call,glide,perch', seen.join()); T.less(v, 12, 'fastest flight'); var c = m.crane; T.ok(c && c.state === 'perch', 'gone');
    m.at(p, c.x, c.z + 0.2, 0); p.hp = 90; m.run(2 / 60); T.ok(c.state === 'taken' && p.overT > 7 && p.hp === 90 + D.OVERDRIVE.heal, 'overdrive ' + p.overT + ' hp ' + p.hp); m.run(1); T.ok(!m.crane, 'still there');
    m.run(8); T.ok(p.overT <= 0, 'endless');
  });

  T.test('Golden Crane: can be shot down in flight', function () {
    var m = pair({ court: true, events: true }), p = m.me, a = [0, 0, 0], shot = 0; m.craneT = 0.01; m.at(p, 0, 10, 0); m.at(m.foe, -13, -15, 0);
    m.run(16, function () { var c = m.crane; if (c) m.craneT = 1e9; if (!c || c.state !== 'glide' || shot > 40 || !m.world.clear(p.x, p.eyeY(), p.z, c.x, c.y, c.z)) return; B.aim(D.WEAPONS.pulsar, p.x, p.eyeY(), p.z, c.x, c.y, c.z, c.vx, c.vy, c.vz, a); m.shots.fire(p, D.WEAPONS.pulsar, p.x, p.eyeY(), p.z, -Math.sin(a[0]) * Math.cos(a[1]), Math.sin(a[1]), -Math.cos(a[0]) * Math.cos(a[1]), null); shot++; });
    T.ok(m.shardsTaken === 1, 'missed ' + shot + ' times'); T.info(shot + ' shots');
  });

  T.test('Golden Crane: counts for the player only when he took it, and only bursts once the round is over', function () {
    var m = pair({ court: true }), p = m.me, f = m.foe; m._callCrane(); m.takeCrane(f, true); T.ok(f.overT > 0 && m.shardsTaken === 0 && !m.medals.shard, 'taken by the other one: ' + m.shardsTaken);
    m.crane = null; m._callCrane(); m.takeCrane(p, false); T.ok(p.overT > 0 && m.shardsTaken === 1, 'taken: ' + m.shardsTaken); var xp = m.medalXp;
    m.crane = null; p.overT = 0; p.hp = 50; m._callCrane(); m.damage(f, 999, p); T.ok(m.phase === 'roundEnd', m.phase); xp = m.medalXp; m.takeCrane(p, true);
    T.ok(m.crane.state === 'taken' && p.overT === 0 && p.hp === 50 && m.shardsTaken === 1 && m.medalXp === xp, 'after the end: ' + [p.overT, p.hp, m.shardsTaken, m.medalXp - xp]);
  });

  T.test('the teams change sides every round, everybody starts facing the court', function () {
    var m = G.match({ mode: 'trios', map: 'hollow' }), z = []; m.startRound();
    for (var i = 0; i < 4; i++) {
      z.push(m.player.z); m.actors.forEach(function (a) { T.ok(M.angleDiff(a.yaw, M.yawTo(-a.x * 0.2, -a.z)) < 0.6 && m.world.free(a.x, a.z, 0.29, a.y + 0.02, a.y + 1.78), a.name); T.ok((a.team === 'a') === (a.z * z[i] > 0), 'mixed'); });
      m.startRound();
    }
    T.ok(z[0] === -z[1] && z[0] === z[2] && z[1] === z[3], z.join());
  });

  T.test('couriers: team a wears the chosen one, team b the other', function () {
    ['ibis', 'hart', undefined].forEach(function (c) {
      var r = Match.makeRoster(G.profile({ courier: c }), 'trios', true, {}), me = c || 'ibis', other = me === 'ibis' ? 'hart' : 'ibis';
      T.ok(r.a.length === 3 && r.b.length === 3 && r.a.every(function (o) { return o.courier === me; }) && r.b.every(function (o) { return o.courier === other; }), String(c));
    });
    var m = G.match({ mode: 'duel', profile: { courier: 'hart' } }); T.ok(m.player.courier === 'hart' && m.teams.b[0].courier === 'ibis', 'actor');
  });

  T.test('partners wear the dye of the player, as the page Attire promises', function () {
    ['doubles', 'trios', 'arcade'].forEach(function (mode) {
      D.PALETTE_IDS.forEach(function (dye) {
        for (var i = 0; i < 20; i++) Match.makeRoster(G.profile({ palette: dye, courier: i % 2 ? 'hart' : 'ibis' }), mode, true, {}).a.forEach(function (q) { T.ok(q.palette === dye, mode + ': ' + q.name + ' wears ' + q.palette + ' beside ' + dye); });
      });
    });
  });

  T.test('rule variants do what they say', function () {
    pair().run(0.1); T.near(G.audio.wind, 2.7, 0.05, 'breeze of a normal day');
    var m = pair({ mut: 'lowgrav' }), x = 0, d = D.WEAPONS.hornet; m.at(m.foe, 9, 9, 0); m.run(0.1);
    var p = m.shots.fire(m.me, d, 0, 1.6, 5, 0, 0, -1, null); m.run(0.2, function () { x = p.x; }); T.ok(Math.abs(x) > 0.15 && Math.abs(x) < 1.2 && x * m.shots.windX > 0, 'wind pushes a bolt ' + x + ' m in 0.2 s');
    m = pair({ mut: 'glass' }); m.hitBody(m.foe, m.me, D.WEAPONS.pulsar, 1, 0, 0, 1, 0, 0, 0, -1); T.ok(m.foe.hp === 112, 'glass ' + m.foe.hp);
    m = pair({ mut: 'hunter' }); m.hitBody(m.foe, m.me, D.WEAPONS.pulsar, 1, 1, 0, 1.6, 0, 0, 0, -1); T.ok(m.foe.hp === 99, 'hunter ' + m.foe.hp);
    m = pair({ mut: 'leech' }); m.me.hp = 50; m.hitBody(m.foe, m.me, D.WEAPONS.verdict, 1, 0, 0, 1, 0, 0, 0, -1); T.near(m.me.hp, 50 + 56 * 0.35, 0.01, 'leech');
    m = pair({ mut: 'turbo' }); m.me.input.mz = -1; m.me.input.fire = false; m.run(0.8); T.near(m.me.speed, 7.2 * 1.1 * D.WEAPONS.pulsar.mob, 0.25, 'turbo');
    m = pair({ mut: 'rockets' }); T.ok(m.me.slots[0].id === 'comet' && m.foe.slots[0].id === 'comet', 'rockets');
    Object.keys(D.MUTATORS).forEach(function (id) { T.ok(Match.RULES[id], 'no rule for ' + id); });
  });

  T.test('Golden Crane: a flight that a bird can fly, from beyond the court down to the perch', function () {
    var free = 0, n = 0, dur = 0;
    ['court', 'foundry', 'hollow', 'sunken'].forEach(function (map) {
      var m = G.match({ mode: 'duel', map: map }), air = m._airspace(), k, i, P, b;
      for (k = 0; k < 60; k++) {
        m._callCrane(); b = m.crane; P = b.path; b.state = 'glide'; n++;
        var per = m.world.perches[b.perch], N = P.length / 3, e = N * 3 - 3, hard = 0, up = 0, t = 0, fast = 0;
        T.ok(M.len(P[e] - per[0], P[e + 1] - per[1] - 0.03, P[e + 2] - per[2]) < 1e-3, 'ends on the perch');
        T.ok(M.len(P[0], 0, P[2]) > 26 && P[1] > 9, 'appears far away: ' + P[0] + ' ' + P[1] + ' ' + P[2]);
        for (i = 3; i < e; i += 3) {
          var ax = P[i] - P[i - 3], ay = P[i + 1] - P[i - 2], az = P[i + 2] - P[i - 1], bx = P[i + 3] - P[i], by = P[i + 4] - P[i + 1], bz = P[i + 5] - P[i + 2], la = M.len(ax, ay, az), lb = M.len(bx, by, bz);
          hard = Math.max(hard, 8.6 * 8.6 * Math.acos(Math.min(1, (ax * bx + ay * by + az * bz) / la / lb)) * 2 / (la + lb)); if (by > 1e-4) up++;
        }
        T.less(hard, 21, map + ': turn in m/s2'); T.ok(!up, 'always downwards');
        while (!m._moveCrane(b, 1 / 60) && t < 20) { t += 1 / 60; fast = Math.max(fast, M.len(b.vx, b.vy, b.vz)); }
        dur += t; T.ok(t < 12 && fast < 10, 'lands in time: ' + t + ' s, ' + fast + ' m/s'); T.ok(b.roll === b.roll && Math.abs(b.roll) <= 0.8, 'bank ' + b.roll);
        if (!m._planFlight({ path: P.slice(0), len: 0 }, per, air)) free++;
      }
    });
    T.info('one random plan in ' + (n / free).toFixed(0) + ' is free, ' + (dur / n).toFixed(1) + ' s in the air');
  });

  T.test('Golden Crane: beats its wings in flight, settles, rests, jolts when it is caught', function () {
    var m = G.match({ mode: 'duel', map: 'court' }), seen = '', time = 0, drawn = 0, D0 = { Flap: 0.96, Idle: 3.2, Land: 1.3, Score: 0.58 }, C = {}, k;
    for (k in D0) C[k] = { dur: D0[k], name: k };
    G.assets.model = function (n) { return n === 'PaperCrane' ? { clips: C, nodes: [{}, {}] } : null; };
    G.assets.pose = function (md, clip, t, out) { seen = clip.name; time = t; T.ok(t >= 0 && t <= clip.dur, seen + ' at ' + t); return out; };
    var r = { addLight: function () {}, draw: function () {}, drawModel: function () { drawn++; } };
    m._callCrane(); var b = m.crane; m._drawEvents(r); T.ok(!drawn, 'still out of sight');
    b.state = 'glide'; b.flap = 3.4; m._drawEvents(r); T.ok(seen === 'Flap' && Math.abs(time - 0.384) < 1e-6, seen + ' ' + time);
    b.state = 'perch'; b.t = 0; m._drawEvents(r); T.ok(seen === 'Land', 'touches down'); b.t = 0.9; m._drawEvents(r); T.ok(seen === 'Idle', 'rests'); b.t = 33; m._drawEvents(r); T.ok(seen === 'Idle', 'still rests');
    b.state = 'taken'; b.t = 0.7; m._drawEvents(r); T.ok(seen === 'Score', 'caught'); T.ok(drawn === 5, 'drawn ' + drawn);
    G.assets.model = function () { return null; };
  });

  T.test('the picture hears of it: cloth is tugged where a dart passes, blasts reach it, the crosswind is shared and forgotten', function () {
    var m = pair({ mut: 'lowgrav', solids: [{ k: 'box', min: [-1, 0.5, -0.02], max: [1, 2.5, 0.02], surf: 'cloth', role: 'cloth', soft: 1, id: 'veil' }] }), tug = null, bang = null;
    m.scene = { env: { wind: [2.4, 1.2] }, dyn: {}, poke: function (x, y, z, dx, dy, dz) { tug = [x, y, z, dx, dy, dz]; }, blast: function (x, y, z, k) { bang = k; } };
    m._initEvents(); m.at(m.foe, 9, 9, 0); m.run(0.1);
    var w = m.scene.env.wind; T.ok(Math.abs(w[0]) > 8 && w[0] === m.shots.windX && w === m.world.env.wind, 'wind ' + w);
    m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.6, 3, 0, 0, -1, null); m.run(0.1);
    T.ok(tug && Math.abs(tug[2]) < 0.05 && tug[5] < -0.05 && tug[5] > -0.41, 'tug ' + tug);
    m.explode(0, 0.4, 2, D.WEAPONS.frag, m.me); T.ok(bang > 0.3 && bang <= 0.5, 'blast ' + bang);
    m.mut = {}; m._initEvents(); T.ok(w[0] === 2.4 && w[1] === 1.2, 'breeze of the court is back: ' + w);
  });

  T.test('touch aim help adds lead and drop, only near the target, never more than what is missing', function () {
    function off(aimYaw) {
      var m = pair(), p = m.me, f = m.foe, a = [0, 0, 0]; m.aimHelp = true; m.at(p, 0, 7, 0); m.at(f, 0, -7, 0); f.vx = 4.7;
      p.yaw = aimYaw; p.pitch = M.pitchTo(0, 1.1 - p.eyeY(), 14); for (var i = 0; i < 60; i++) m._lead(f, D.WEAPONS.pulsar, p.x, p.eyeY(), p.z, 1 / 60);
      B.aim(D.WEAPONS.pulsar, p.x, p.eyeY(), p.z, 0, 1.1, -7, 4.7, 0, 0, a); return [m.help.yaw, a[0]];
    }
    var on = off(0), led = off(on[1]), wide = off(0.3), behind = off(0.08); T.near(on[0], on[1], 0.003, 'full lead on the target'); T.near(led[0], 0, 0.004, 'nothing for somebody who already leads'); T.ok(wide[0] === 0, 'nothing far off'); T.ok(Math.abs(behind[0]) < Math.abs(on[0]), 'fades');
  });

  T.test('Paper Echo: the sights take the double for the courier it looks like, they do not betray it', function () {
    // turns past somebody who stands 14 m away: how far one swipe turns, whether the cross is red, whether the gun fires by itself
    function look(what) {
      var m = pair({ loadout: { utility: 'dash' }, enemy: { utility: 'dash' } }), p = m.me, f = m.foe, h = m.hud.inp, r = {}; m.at(p, 0, 7, 0); m.at(f, 0, -7, Math.PI); if (what === 'mate') f.team = 'a';
      m.run(1); if (what !== 'body') { T.ok(f.foldEcho(), 'no double'); m.at(f, 9, 20, 0); m.run(1 / 60); T.ok(!!f.echo && Math.abs(f.echo.z + 7) < 0.1, 'not in its place'); }
      if (what === 'torn') m.tearEcho(f, 0, -1);
      m._playerInput = G.Match.prototype._playerInput; h.fire = false; h.lookX = 0; h.lookY = 0; p.yaw = 0; p.pitch = M.pitchTo(0, 1.1 - p.eyeY(), 14); m._playerInput(1 / 60, 1 / 60); r.red = m.onTarget;
      h.lookX = 10; p.yaw = 0.02; m._playerInput(1e-9, 1e-9); r.turn = 0.02 - p.yaw; h.lookX = 0; p.yaw = 0; m._playerInput(0.2, 0.2); r.fire = p.input.fire;
      return r;
    }
    var body = look('body'), dbl = look('double'), torn = look('torn'), mate = look('mate');
    T.ok(body.red && body.fire && body.turn > 0, 'the courier: ' + JSON.stringify(body)); T.ok(dbl.red && dbl.fire, 'the double: ' + JSON.stringify(dbl)); T.near(dbl.turn, body.turn, body.turn * 0.02, 'turning past the double');
    T.ok(!torn.red && !torn.fire && torn.turn > body.turn * 1.5, 'torn: ' + JSON.stringify(torn)); T.ok(!mate.red && !mate.fire && mate.turn === torn.turn, 'of a teammate: ' + JSON.stringify(mate));
  });

  T.test('Paper Echo: trading places never ends inside a wall or in the air, and a double does not outlive its owner', function () {
    var n = 0, bad = 0, L = { loadout: { utility: 'dash' } };
    ['court', 'foundry', 'hollow', 'sunken'].forEach(function (map) {
      var m = G.match({ mode: 'duel', map: map, random: false, loadout: L.loadout }), p = m.player, w = m.world, k, i, a, e, x, y; m._playerInput = function () {}; m._updateEvents = function () {}; m.actors[1].bot.update = function () {};
      for (k = 0; k < 40; k++) {
        m.startRound(); m.phaseT = 0; m.update(1 / 60); p.util.cd = 0; p.swapT = 0; p.x = p.px = M.rand(-13, 13); p.z = p.pz = M.rand(-15, 15); if (!w.free(p.x, p.z, 0.3, 0.02, 1.8)) continue;
        a = Math.random() * 6.28;
        for (i = 0; i < 200; i++) { if (i % 25 === 0) a += M.rand(-1.2, 1.2); if (i % 40 === 9) p.input.jump = true; p.input.mx = Math.sin(a); p.input.mz = Math.cos(a); p.input.crouch = i % 90 > 70; m.update(1 / 60); }
        p.input.crouch = false; p.input.mx = p.input.mz = 0; p.input.util = true; m.update(1 / 60); if (!p.echo) continue;
        for (i = Math.floor(Math.random() * 130); i > 0; i--) { if (i % 30 === 9) p.input.jump = true; p.input.mx = Math.cos(a); p.input.mz = Math.sin(a); m.update(1 / 60); }
        e = p.echo; if (!e || !e.live) continue; x = p.x; p.input.util = true; p.input.mx = p.input.mz = 0; m.update(1 / 60); n++;
        for (i = 0; i < 45; i++) { m.update(1 / 60); if (!w.free(p.x, p.z, 0.28, p.y + 0.34, p.y + p.h - 0.02) && !p.mantle) bad++; }
        if (p.echo && !p.echo.live) { y = w.support(p.echo.x, p.echo.z, 0.28, p.echo.y + 0.02); T.less(p.echo.y - y, 0.02, map + ': the double hangs in the air at ' + p.echo.y); }
      }
    });
    T.ok(n > 40 && !bad, bad + ' frames inside something in ' + n + ' trades');
    var m = pair(L), p = m.me, torn = G.audio.calls.hit_paper || 0; m.at(p, 0, 5, 0); m.run(2.6); p.input.util = true; m.run(0.3); T.ok(p.echo, 'no double'); m.damage(p, 999, m.foe); T.ok(!p.echo && G.audio.calls.hit_paper > torn, 'vanishes without a sound');
  });

  T.test('defeat in the middle of anything: climbing, sliding, drinking, throwing, reloading, striking; the next round starts clean', function () {
    var wall = [{ k: 'box', min: [-3, 0, 3], max: [3, 1.2, 4], surf: 'wood', role: 'crate' }];
    var how = {
      climb: function (p) { p.input.mz = -1; return function () { return p.mantle && p.mantle.t > p.mantle.dur * 0.4; }; },
      slide: function (p) { p.z = p.pz = 20; p.input.mz = -1; return function (t) { if (t > 0.6) p.input.crouch = true; return p.sliding && p.slideT > 0.1; }; },
      drink: function (p) { p.hp = 60; p.input.util = true; return function () { return p.drinkT > 0 && p.drinkT < 0.6; }; },
      toss: function (p) { p.input.util = true; return function () { return p.tossT > 0; }; },
      reload: function (p) { p.slots[0].ammo = p.slots[0].def.mag - 1; p.input.reload = true; return function () { return p.reloading; }; },
      swing: function (p) { p.input.slot = 2; return function (t) { if (t > 0.6) p.input.fire = true; return p.meleeT > 0; }; },
      jump: function (p) { p.z = p.pz = 20; p.input.jump = true; return function () { return p.y > 0.4; }; },
      stagger: function (p) { p.stun = 1.5; return function () { return true; }; },
      guard: function (p) { p.input.slot = 2; return function (t) { if (t > 0.6) p.input.ads = true; return p.parryT > 0; }; }
    };
    Object.keys(how).forEach(function (k) { ['me', 'foe'].forEach(function (who) {
      var util = k === 'drink' ? 'medi' : 'frag', L = { loadout: { utility: util, melee: 'arcblade' }, enemy: { utility: util, melee: 'arcblade' }, solids: wall }, m = pair(L), a = m[who], o = who === 'me' ? m.foe : m.me, t = 0, ready;
      m.at(a, 0, 4.6, 0); m.at(o, 12, 20, 0); ready = how[k](a);
      while (!ready(t) && t < 3) { m.update(1 / 60); t += 1 / 60; }
      T.ok(t < 3, k + ' never happened'); m.damage(a, 999, o, m._hit(D.WEAPONS.zip, false, a.x, a.y + 1, a.z, 0, 0, 1, false)); T.ok(!a.alive && m.phase === 'roundEnd', k + ': alive');
      m.run(2.9); T.ok(!a.alive && a.hp === 0 && !m.shots.live.length, k + ': goes on after the end'); m.run(a === m.me ? 2.2 : 1); T.ok(m.phase === 'countdown' && a.alive, k + ': no next round');
      T.ok(a.hp === D.MAX_HP && !a.mantle && !a.sliding && !a.crouching && a.drinkT <= 0 && a.healLeft === 0 && a.tossT === 0 && a.drawT <= 0 && !a.reloading && a.slot === 0 && a.meleeT <= 0 && a.parryT <= 0 && a.stun <= 0 && a.h === 1.78 && Math.abs(a.eye - 1.62) < 0.01 && a.y === 0, k + ': something is left over');
    }); });
  });

  T.test('what still flies when a round ends hurts nobody and is gone at the next one', function () {
    var m = pair({ mode: 'doubles', loadout: { primary: 'comet', utility: 'frag' } }), p = m.me, b = m.teams.b, mate = m.teams.a[1], L = m.shots.live, n = 0;
    m.at(p, 0, 9, 0); m.at(mate, 6, 9, 0); m.at(b[0], 0, -9, 0); m.at(b[1], 5, -9, 0);
    m.shots.fire(b[0], D.WEAPONS.comet, 0, 1.4, 2, 0, 0, 1, null); m.shots.toss(b[0], D.WEAPONS.frag, 0.5, null, null); L[1].x = 0; L[1].y = 0.3; L[1].z = 8; L[1].life = 0.5;
    m.damage(b[0], 999, p); m.damage(b[1], 999, p); T.ok(m.phase === 'roundEnd' && m.score.a === 1 && L.length === 2, 'end');
    m.run(3, function () { n = Math.max(n, L.length); }); T.ok(p.hp === 150 && p.alive && m.score.a === 1 && m.score.b === 0 && p.stats.deaths === 0, 'hurt after the end: ' + p.hp);
    m.shots.toss(p, D.WEAPONS.frag, 0.5, null, null); m.run(1); T.ok(m.phase === 'countdown' && !L.length && !Object.keys(G.audio.loops).length, 'still in the air');
  });

  T.test('frames of 0 and 0.1 seconds, mixed: matches run to their end with the same pace', function () {
    var sum = 0, n = 0;
    ['court', 'foundry', 'hollow', 'sunken'].forEach(function (map, i) {
      var m = G.match({ mode: ['duel', 'doubles', 'trios'][i], map: map, skill: 0.6, player: 0.6, mates: 0.6 }), k = 0, up = m.update, deep = 0; m.update = function () { k++; up.call(m, 0); up.call(m, 0.1); m.actors.forEach(function (a) { if (a.alive && !a.mantle && !m.world.free(a.x, a.z, 0.28, a.y + 0.33, a.y + a.h - 0.02)) deep++; }); };
      var s = G.play(m, { dt: 0.1 }); T.ok(!s.err && !s.nan && !deep && s.minY > -0.6, map + ': ' + s.err + ', not a number ' + s.nan + ', inside something ' + deep + ', lowest ' + s.minY); s.rounds.forEach(function (r) { sum += r; n++; });
    });
    T.info('average round ' + (sum / n).toFixed(1) + ' s at 10 fps'); T.ok(sum / n > 9 && sum / n < 32, 'pace ' + sum / n);
  });

  T.test('victory: the winners stand in the open, the others behind them, heads down, everybody on free ground and in the picture', function () {
    // points of a body: metres to the side, height
    var BODY = [[0, 1.68], [0, 1.5], [-0.2, 1.4], [0.2, 1.4], [-0.28, 1.1], [0.28, 1.1], [0, 0.95], [0, 0.6], [-0.12, 0.35], [0.12, 0.35]];
    /** Share of the body of `a` that the camera sees; others are 12 cm wider than their limbs (mask, feathers, robe). The picture is 812 x 375 with black bars. */
    function shown(m, a) {
      var c = m.cam, p = c.pos, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), cp = Math.cos(c.pitch), k = 1 / Math.tan(c.fovY / 2);
      return BODY.filter(function (q) {
        var x = a.x + cy * q[0] - p[0], y = a.y + q[1] - p[1], z = a.z - sy * q[0] - p[2], d = M.len(x, y, z), far = -x * sy * cp + y * sp - z * cy * cp;
        if (far <= 0 || Math.abs(x * cy - z * sy) / far * k > 812 / 375 || Math.abs(x * sy * sp + y * cp + z * cy * sp) / far * k > 0.83) return false;
        x /= d; y /= d; z /= d;
        return m.world.raycast(p[0], p[1], p[2], x, y, z, d - 0.3, 1) < 0 && m.props.sweep(p[0], p[1], p[2], x, y, z, d - 0.3) < 0 &&
          !m.actors.some(function (o) { return o !== a && o.alive && G.Actor.rayBody(o, p[0], p[1], p[2], x, y, z, d - 0.35, 0.12) >= 0; });
      }).length / BODY.length;
    }
    var worst = 1;
    ['court', 'foundry', 'hollow', 'sunken'].forEach(function (map) { ['duel', 'doubles', 'trios'].forEach(function (mode) { ['a', 'b'].forEach(function (win) {
      var m = G.match({ mode: mode, map: map }), w = m.world, L = m.teams[win], O = m.teams[win === 'a' ? 'b' : 'a'], seen = 0, name = map + ' ' + mode + ' ' + win; m.matchWinner = win; m._startVictory();
      L.forEach(function (a) { T.ok(a.alive && a.emote === 1 && w.free(a.x, a.z, 0.3, a.y + 0.02, a.y + 1.8), name + ': winner'); });
      O.forEach(function (a) {
        if (!a.alive) return; seen++;
        T.ok(a.emote === 2 && w.free(a.x, a.z, 0.3, a.y + 0.02, a.y + 1.8) && a.y === 0, name + ': place'); T.ok(Math.abs(a.z) < Math.abs(L[0].z) - 0.3, name + ': in front of the winners');
        L.concat(O).forEach(function (b) { T.ok(a === b || !b.alive || M.len(a.x - b.x, 0, a.z - b.z) > 1, name + ': too close'); });
      });
      T.ok(seen === O.length, name + ': ' + seen + ' of ' + O.length + ' have a place');
      m.actors.forEach(function (a) {
        var sum = 0, low = 1, n = 0; a.readBody();
        for (var t = 0; t < 6.5; t += 0.4) { m.orbit = t; m._setupCamera(); var v = shown(m, a); sum += v; low = Math.min(low, v); n++; }
        T.ok(sum / n > 0.88 && low > 0.6, name + ': ' + (a.team === win ? 'a winner' : 'a loser') + ' is seen ' + (100 * sum / n).toFixed(0) + ' %, at least ' + (100 * low).toFixed(0) + ' %'); worst = Math.min(worst, sum / n);
      });
    }); }); });
    T.info('the one who is seen least: ' + (100 * worst).toFixed(0) + ' % on average');
  });

  T.test('the result has everything save.js reads', function () {
    var m = G.match({ mode: 'duel', map: 'foundry', skill: 0.3, player: 0.8 }), s = G.play(m), r = m.result; T.ok(!s.err, s.err);
    ['mode', 'ranked', 'map', 'won', 'quit', 'roundsWon', 'roundsLost', 'kills', 'deaths', 'headshots', 'damage', 'bySlot', 'byWeapon', 'utilityUsed', 'flawless', 'board', 'medals', 'medalXp', 'shards', 'mut', 'story'].forEach(function (k) { T.ok(r[k] !== undefined, 'missing ' + k); });
    T.ok(r.roundsWon + r.roundsLost === s.rounds.length - s.draws && Math.max(r.roundsWon, r.roundsLost) === 5, 'score'); T.ok(r.board.length === 2, 'board');
    ['damage', 'kills', 'deaths', 'headshots', 'shards', 'medalXp', 'utilityUsed'].forEach(function (k) { T.ok(r[k] >= 0 && r[k] === Math.floor(r[k]), k + ' is not a whole number: ' + r[k]); });
  });

  T.test('after a defeat the camera follows a teammate calmly and circles the winner, in real time and not while the game is paused', function () {
    var ends = [], M = G.M;
    [60, 30].forEach(function (fps) {
      var m = pair({ mode: 'doubles' }), mate = m.teams.a[1], last, top = 0, i;
      m.at(m.me, 0, 20, 0); m.at(mate, 4, 12, 0.5); m.damage(m.me, 999, m.foe); m.update(1 / fps); m._setupCamera(); last = m.cam.yaw;
      T.ok(m.specTarget === mate, 'watches somebody else'); T.near(M.wrapAngle(last - mate.yaw - 0.35), 0, 0.02, 'behind him');
      mate.yaw += 2.9;
      for (i = 0; i < 4 * fps; i++) { m.update(1 / fps); m._setupCamera(); top = Math.max(top, Math.abs(M.wrapAngle(m.cam.yaw - last)) * fps); last = m.cam.yaw; }
      T.less(top, 1.85, 'fastest turn in rad/s'); T.near(M.wrapAngle(last - mate.yaw - 0.35), 0, 0.03, 'behind him again');
      m = pair(); m.damage(m.me, 999, m.foe); m.update(1 / fps); m._setupCamera(); T.near(Math.abs(M.wrapAngle(m.cam.yaw - m.foe.yaw)), Math.PI, 0.03, 'not in front of the winner');
      for (i = 0; i < 2 * fps; i++) m.update(1 / fps); m._setupCamera(); ends.push(m.cam.yaw); last = m.cam.yaw;
      m.setPaused(true); for (i = 0; i < fps; i++) { m.update(1 / fps); m._setupCamera(); } T.ok(m.cam.yaw === last, 'moves during the pause');
    });
    T.near(ends[0], ends[1], 0.02, 'angle after two seconds at 60 and at 30 frames a second');
    // a post beside the line of sight would fill half of the picture: the camera glides in front of it and out again
    var post = { k: 'cyl', x: 3.6, z: 14.1, r: 0.25, y0: 0, y1: 3, surf: 'wood', role: 'pole' }, m = pair({ mode: 'doubles', solids: [post] }), mate = m.teams.a[1], d = 0, was = 0, jump = 0, least = 9, i;
    m.at(m.me, 0, 20, 0); m.at(mate, 2.2, 12, 0); m.damage(m.me, 999, m.foe);
    for (i = 0; i < 300; i++) { mate.x = mate.px = 2.2 + Math.max(0, i - 60) * 0.01; m.update(1 / 60); m._setupCamera(); d = M.len(m.cam.pos[0] - mate.x, m.cam.pos[1] - mate.y - 1.45, m.cam.pos[2] - mate.z); if (i) jump = Math.max(jump, Math.abs(d - was)); was = d; least = Math.min(least, d); }
    // at the edge of the court it stays inside: banners hang right behind the bounds
    ['court', 'foundry', 'hollow', 'sunken'].forEach(function (map) {
      var e = G.match({ mode: 'doubles', map: map }), a = e.teams.a[1], half = e.world.half, n = -99; e.startRound(); e.phaseT = 0; e._playerInput = function () {}; e.actors.forEach(function (x) { if (x.bot) x.bot.update = function () {}; }); e.update(1 / 60); e.damage(e.player, 999, e.teams.b[0]);
      for (i = 0; i < 90; i++) { e.update(1 / 60); e._setupCamera(); n = Math.max(n, Math.abs(e.cam.pos[0]) - half[0], Math.abs(e.cam.pos[2]) - half[1]); }
      T.ok(e.specTarget === a && n < 0, map + ': the camera is ' + n.toFixed(2) + ' m outside the court');
    });
    T.less(jump, 0.16, 'jump of the camera in metres'); T.ok(least > 1.2 && least < 2.1, 'nearest: ' + least); T.near(d, 3.4, 0.05, 'out again');
  });

  T.test('the phone shakes once for all pellets of a shot, again for a harder blow, never when that is switched off', function () {
    var m = G.match({ mode: 'duel', map: 'court' }), p = m.player, foe = m.teams.b[0], P = require(require('path').join(G.dir, 'platform.js')), old = P.vibrate, n = [], i;
    m.startRound(); m.phaseT = 0; m.update(1 / 60); m.settings.haptics = true; P.vibrate = function (k) { n.push(k); };
    for (i = 0; i < 9; i++) m.damage(p, 5, foe); T.ok(n.join() === 'medium', 'nine pellets: ' + n);
    m.damage(p, 50, foe); T.ok(n.join() === 'medium,heavy', 'a heavy blow: ' + n);
    m.time += 0.1; m.damage(p, 5, foe); T.ok(n.length === 3, 'the next shot: ' + n);
    m.settings.haptics = false; m.time += 0.1; m.damage(p, 5, foe); T.ok(n.length === 3, 'switched off');
    P.vibrate = old;
  });

  T.test('every mode, court and rule plays to the end', function () {
    var modes = Object.keys(D.MODES), maps = ['court', 'foundry', 'hollow', 'sunken'], muts = [''].concat(Object.keys(D.MUTATORS)), n = 0, sum = 0, c = 0;
    muts.forEach(function (mut, i) { modes.forEach(function (mode, j) {
      var s = G.play(G.match({ mode: mode, map: maps[(i + j) % 3], mut: mut, skill: 0.4, player: 0.5, mates: 0.5 })); n++;
      T.ok(!s.err, mode + ' ' + mut + ': ' + s.err); T.ok(!s.nan, 'NaN'); T.less(s.still, 14, 'seconds on one spot'); s.rounds.forEach(function (x) { sum += x; c++; });
    }); });
    T.info(n + ' matches, average round ' + (sum / c).toFixed(1) + ' s'); T.ok(sum / c > 11 && sum / c < 30, 'pace ' + sum / c);
  });
};
