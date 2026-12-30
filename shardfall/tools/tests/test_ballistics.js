'use strict';
/** Darts, rockets, thrown things and what they hit, against textbook physics. */
module.exports = function (T, H) {
  var G = H.load(), B = G.ballistics, D = G.D, World = G.World.World, Actor = G.Actor, Props = G.props, g = 9.81;
  var GUNS = ['pulsar', 'hornet', 'breaker', 'tricore', 'farsight', 'comet', 'sidekick', 'zip', 'verdict'];

  function box(x0, y0, z0, x1, y1, z1, role, surf) { return { k: 'box', min: [x0, y0, z0], max: [x1, y1, z1], surf: surf || 'stone', role: role || 'floor' }; }
  /** A bare court with the given solids and just enough of a match around it. */
  function range(solids, o) {
    o = o || {};
    var w = new World('test', { half: [14, 16], solids: [box(-15, -1, -17, 15, 0, 17, 'floor', o.floor)].concat(solids || []), water: o.water || [], dyn: o.dyn || [], spawns: { a: [[0, 0, 0, 0]], b: [[0, 0, 0, 0]] } });
    var me = man('a', 0, 0, 13), log = { hits: [], parry: 0, boom: [], surf: [], stick: 0 };
    var m = { world: w, actors: [me].concat(o.actors || []), player: me, props: new Props(w), crane: null, sweepCrane: function () { return -1; }, takeCrane: function () {},
      hitBody: function (t, by, def, q, zone, x, y, z) { log.hits.push({ t: t, by: by, q: q, zone: zone, x: x, y: y, z: z }); }, onParry: function () { log.parry++; }, tearEcho: function (a) { a.echo = null; log.torn = 1; },
      explode: function (x, y, z) { log.boom.push([x, y, z]); },
      fx: { surfaceHit: function (s, x, y, z) { log.surf.push([s, x, y, z]); }, stick: function () { log.stick++; }, splash: function () { log.splash = (log.splash || 0) + 1; }, spawn: function () {}, light: function () {}, jet: function () {} } };
    m.log = log; m.shots = new B(m); m.me = me;
    m.run = function (t, dt, fn) { for (var i = 0; i < Math.round(t / dt); i++) { if (fn) fn(i * dt); m.shots.update(dt); m.props.update(dt, m); } };
    return m;
  }
  function man(team, x, y, z) {
    var a = new Actor({ id: 0, name: team, team: team, loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'arcblade', utility: 'dash' } });
    a.reset(x, y, z, 0); return a;
  }
  function wall(z, thick, surf, role) { return box(-14, 0, z - thick, 14, 6, z, role || 'wall', surf); }

  T.test('sights are zeroed at 15 m: every gun hits within 3 mm of the point of aim', function () {
    GUNS.forEach(function (id) {
      if (id === 'comet') return;
      var m = range([wall(-2, 0.3)]), d = D.WEAPONS[id];
      m.shots.fire(m.me, d, 0, 1.6, 13, 0, 0, -1, null); m.run(1, 1 / 60);
      T.near(m.log.surf[0][2], 1.6, 0.003, id + ' height at 15 m'); T.near(m.log.surf[0][3], -2, 1e-6, id);
    });
  });

  T.test('drop of a 95 m/s dart at 25 m: 10 cm below the line of sight, as the drag equation says', function () {
    // reference: fine Euler integration written independently of the game code
    function ref(d, dist, zero) {
      var up = 0.127 / 15, lo = 0, hi = 0.05, i;
      function fly(a, X) { var x = 0, y = -0.07, vx = d.v0 * Math.cos(a), vy = d.v0 * Math.sin(a), dt = 1e-5; while (x < X) { var v = Math.sqrt(vx * vx + vy * vy); vx -= d.k * v * vx * dt; vy -= (g + d.k * v * vy) * dt; x += vx * dt; y += vy * dt; } return y; }
      for (i = 0; i < 40; i++) { up = (lo + hi) / 2; if (fly(up, zero) > 0) hi = up; else lo = up; }
      return fly(up, dist);
    }
    var d = D.WEAPONS.pulsar, m = range([wall(-15, 0.5)]);
    m.shots.fire(m.me, d, 0, 1.6, 10, 0, 0, -1, null); m.run(1, 1 / 60);
    var drop = 1.6 - m.log.surf[0][2];
    T.near(-drop, ref(d, 25, 15), 0.004, 'height at 25 m'); T.near(drop, 0.105, 0.01, 'drop'); T.near(B.below(d, 25, 0), drop, 0.004, 'flight table');
    T.info('drop ' + (drop * 100).toFixed(1) + ' cm, reference ' + (-ref(d, 25, 15) * 100).toFixed(1) + ' cm');
  });

  T.test('the same shot lands in the same place at 30, 60 and 144 fps', function () {
    GUNS.forEach(function (id) {
      if (id === 'comet') return;
      var h = [1 / 30, 1 / 60, 1 / 144].map(function (dt) { var m = range([wall(-9, 0.5)]); m.shots.fire(m.me, D.WEAPONS[id], 0, 1.6, 13, 0, 0, -1, null); m.run(1.2, dt); return m.log.surf.length ? m.log.surf[0][2] : NaN; });
      T.near(h[0], h[1], 0.004, id + ' 30 / 60 fps'); T.near(h[2], h[1], 0.004, id + ' 144 / 60 fps');
    });
  });

  T.test('speed falls exponentially with distance (v = v0 e^-ks), energy with its square', function () {
    var d = D.WEAPONS.hornet, m = range([], { actors: [man('b', 0, 0, 1)] });
    m.shots.fire(m.me, d, 0, 1.2, 13, 0, 0, -1, null); m.run(0.5, 1 / 60);
    T.ok(m.log.hits.length === 1, 'no hit'); T.near(m.log.hits[0].q, Math.exp(-2 * d.k * 11.8), 0.01, 'energy left after 11.8 m');
  });

  T.test('no tunnelling: 420 m/s through 6 cm boards, thousands of shots at all angles and frame rates', function () {
    var through = 0, n = 0, rnd = G.M.rng(5);
    for (var k = 0; k < 60; k++) {
      var z = -3 + rnd() * 4, m = range([wall(z, 0.06, 'wood')]);
      for (var i = 0; i < 50; i++) {
        var a = (rnd() - 0.5) * 1.6, dt = [1 / 30, 1 / 60, 1 / 144][i % 3];
        var x = (rnd() - 0.5) * 8, z0 = 6 + rnd() * 6;
        if (Math.abs(x + Math.tan(a) * (z0 - z)) > 13.9) continue;                          // would pass beside the boards
        m.shots.fire(m.me, D.WEAPONS.farsight, x, 1 + rnd() * 2, z0, Math.sin(a), 0, -Math.cos(a), null); n++;
        m.log.surf.length = 0; m.run(0.2, dt);
        if (!m.log.surf.length || Math.abs(m.log.surf[0][3] - z) > 1e-6 && m.log.surf[0][0] === 'wood') through++;
      }
    }
    T.ok(!through && n > 2000, through + ' of ' + n + ' went through'); T.info(n + ' shots');
  });

  T.test('moving targets are swept, not sampled: a runner crossing the line of fire is hit in the right place, behind a cloth as well', function () {
    var hit = 0, n = 0;
    for (var k = 0; k < 80; k++) {
      var c = box(-4, 0.5, 3.3, 0, 2.8, 3.34, 'cloth', 'cloth'); c.soft = 1; c.id = 'cloth0';
      var o = man('b', -3, 0, 3), m = range(k < 40 ? [] : [c], { actors: [o] }), d = D.WEAPONS.zip, dt = 1 / 30, out = [0, 0, 0], s = (k % 40) / 40 * dt;
      B.aim(d, 0, 1.62, 13, -3 + 7.2 * s, 1.2, 3, 7.2, 0, 0, out);
      m.shots.fire(m.me, d, 0, 1.62, 13, -Math.sin(out[0]) * Math.cos(out[1]), Math.sin(out[1]), -Math.cos(out[0]) * Math.cos(out[1]), null);
      o.x = -3 + 7.2 * s;
      for (var i = 0; i < 12; i++) { o.px = o.x; o.pz = o.z; o.py = 0; o.x += 7.2 * dt; m.shots.update(dt); }
      n++; if (m.log.hits.length && m.log.hits[0].zone === 0 && Math.abs(m.log.hits[0].y - 1.2) < 0.06) hit++;
    }
    T.ok(hit === n, hit + ' of ' + n + ' led shots hit the chest');
  });

  T.test('a body that moves over a dart between two pictures is hit, not skipped', function () {
    var R = Actor.rayCapsule;
    T.ok(R(0.1, 1, 0, -1, 0, 0, 0, 0.9, 0, 0, 1.3, 0, 0.2) === 0 && R(0, 1.45, 0, 0, -1, 0, 0, 0.9, 0, 0, 1.3, 0, 0.2) === 0 && R(0.1, 1, 0, -1, 0, 0, 0, 1, 0, 0, 1, 0, 0.2) === 0, 'inside and going deeper');
    T.ok(R(0.1, 1, 0, 1, 0, 0, 0, 0.9, 0, 0, 1.3, 0, 0.2) === -1 && R(0.1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0.2) === -1, 'on its way out'); T.near(R(1, 1, 0, -1, 0, 0, 0, 0.9, 0, 0, 1.3, 0, 0.2), 0.8, 1e-12, 'from outside');
    for (var k = 0, hit = 0; k < 60; k++) {                                   // he leans forward by 12 cm while the dart is under way
      var o = man('b', 0, 0, 3), m = range([], { actors: [o] }), i, j; m.shots.fire(m.me, D.WEAPONS.hornet, 0, 1.2, 13 + k * 0.02, 0, 0, -1, null);
      for (i = 0; i < 30; i++) { m.shots.update(1 / 60); if (m.shots.live.length && m.shots.live[0].z < 3.32) for (j = 2; j < 9; j += 3) if (o.bones[j] < 0.05) o.bones[j] += 0.12; }
      if (m.log.hits.length) hit++;
    }
    T.ok(hit === 60, hit + ' of 60 hit');
  });

  T.test('hit zones of a 1.78 m person', function () {
    function zone(y, x, crouch) { var o = man('b', 0, 0, 3), m = range([], { actors: [o] }); if (crouch) { o.eye = 1.05; o.h = 1.2; } o.readBody(); m.shots.fire(m.me, D.WEAPONS.farsight, x || 0, y, 13, 0, 0, -1, null); m.run(0.2, 1 / 60); return m.log.hits.length ? m.log.hits[0].zone : -1; }
    T.ok(zone(1.66) === 1, 'head'); T.ok(zone(1.25) === 0, 'chest'); T.ok(zone(0.72) === 2 && zone(0.5, 0.1) === 2 && zone(0.4, -0.12) === 2, 'legs'); T.ok(zone(0.35, 0.3) === -1, 'beside the legs'); T.ok(zone(1.4, 0.24) === 2, 'shoulder'); T.ok(zone(1.95) === -1, 'above the head'); T.ok(zone(1.2, 0.4) === -1, 'beside the body');
    T.ok(zone(1.25, 0, true) === -1, 'over somebody who crouches'); T.ok(zone(1.12, 0, true) === 1 && zone(0.7, 0, true) === 0, 'crouched');
  });

  T.test('surfaces: darts stand in wood, glance off stone below 22 degrees, shatter above', function () {
    function shot(surf, deg) {
      var m = range([wall(0, 1, surf)]), a = deg * Math.PI / 180;
      m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.6, 0.15 + 6 * Math.sin(a), Math.cos(a), 0, -Math.sin(a), null); m.run(0.085, 1 / 60);
      return { n: m.log.surf.length, stick: m.log.stick, live: m.shots.live.length, p: m.shots.live[0] };
    }
    T.ok(shot('wood', 60).stick === 1 && shot('plaster', 40).stick === 1 && shot('snow', 15).stick === 1, 'stands in soft surfaces');
    var a = shot('stone', 15), b = shot('stone', 30);
    T.ok(a.live === 1 && a.p.vz > 0 && !a.stick, 'glances at 15 degrees'); T.ok(!b.live && !b.stick, 'breaks at 30 degrees');
    T.near(Math.sqrt(a.p.vx * a.p.vx + a.p.vz * a.p.vz) / 95, 0.72, 0.05, 'speed kept by a glance');
  });

  T.test('cloth is no cover: the dart goes on with 97 % of its energy and the cloth moves', function () {
    var o = man('b', 0, 0, 0), c = box(-2, 0.5, 4.97, 2, 2.8, 5.03, 'cloth', 'cloth'); c.soft = 1; c.id = 'cloth0';
    var m = range([c], { actors: [o] }), free = range([], { actors: [man('b', 0, 0, 0)] });
    [m, free].forEach(function (q) { q.shots.fire(q.me, D.WEAPONS.pulsar, 0, 1.2, 13, 0, 0, -1, null); q.run(0.25, 1 / 60); });
    T.near(m.log.hits[0].q / free.log.hits[0].q, 0.97, 0.005, 'energy behind the cloth'); T.ok(Math.abs(m.props.cloth.cloth0.v) + Math.abs(m.props.cloth.cloth0.s) > 0.001, 'cloth stands still');
  });

  T.test('water stops a dart within two metres, a flat ball skips', function () {
    var pool = [{ id: 'w', min: [-14, -16], max: [14, 16], y: 1, bed: -5, flow: [0, 0] }];
    var m = range([], { water: pool }), a = -0.5, p = m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.6, 10, 0, Math.sin(a), -Math.cos(a), null), len = 0;
    m.run(0.4, 1 / 60, function () { if (p.wet) len = Math.max(len, (1 - p.y) / Math.sin(0.5)); });
    T.ok(m.log.splash === 1 && len > 0.4 && len < 2.2, 'depth along the path ' + len);
    var n = range([], { water: pool }), q = n.shots.fire(n.me, D.WEAPONS.verdict, 0, 1.3, 14, 0, -0.06, -0.998, null); n.run(0.03, 1 / 240);
    T.ok(n.shots.live.length === 1 && q.glances === 1 && q.vy > 0 && !q.wet, 'skips at 3.5 degrees');
  });

  T.test('rocket: 14 m/s at the tube, 45 m/s after 0.6 s, then it falls like everything else', function () {
    var m = range(), p = m.shots.fire(m.me, D.WEAPONS.comet, 0, 1.6, 13, 0, 0.5, -0.866, null), v0 = G.M.len(p.vx, p.vy, p.vz), top = 0, vy = 0;
    m.run(0.6, 1 / 60); top = G.M.len(p.vx, p.vy, p.vz); vy = p.vy; m.run(0.2, 1 / 60);
    T.near(v0, 14, 0.01, 'launch'); T.near(top, 43, 3, 'burn-out'); T.near(p.vy - vy, -g * 0.2 - 0.003 * 43 * 43 * 0.42 * 0.2, 0.35, 'ballistic afterwards');
    var h = range([wall(-2, 0.3)]), n = 40, s = 0, w = 0; for (var i = 0; i < n; i++) { h.log.boom.length = 0; h.shots.fire(h.me, D.WEAPONS.comet, 0, 1.6, 13, 0, 0, -1, null); h.run(1, 1 / 60); s += h.log.boom[0][1] - 1.6; w = Math.max(w, Math.abs(h.log.boom[0][1] - 1.6) + Math.abs(h.log.boom[0][0])); }
    T.near(s / n, 0, 0.08, 'mean height at 15 m'); T.less(w, 0.5, 'flutter at 15 m'); T.info('flutter at 15 m up to ' + (w * 100).toFixed(0) + ' cm');
  });

  T.test('throws: the arc solver lands on the spot, 8 to 14 m, both arcs, level and downhill', function () {
    var worst = 0, d = D.WEAPONS.frag;
    [[8, 0], [11, 0], [14, 0], [10, 0.9], [12, -0.4]].forEach(function (c) {
      [false, true].forEach(function (high) {
        var up = c[1] > 0 ? [box(-3, 0, 13 - c[0] - 2, 3, c[1], 13 - c[0] + 1.2, 'dais')] : [], m = range(up), a = m.me;
        a.y = c[1] < 0 ? 0.4 : 0; var pitch = B.lob(d, c[0], (c[1] > 0 ? c[1] : 0) - a.eyeY() + 0.08 + 0.055, high);
        T.ok(pitch !== false, 'reach ' + c[0]); var p = m.shots.toss(a, d, pitch, null), z = null, n = 0; p.life = 9;
        while (z === null && n++ < 600) { var vy = p.vy, vz = p.vz, z1 = p.z; m.shots.update(1 / 120); if (vy < -1 && p.vy > vy + 1) z = z1 + vz / 120 * 0.5; }
        worst = Math.max(worst, Math.abs((13 - z) - c[0] - 0.25));
      });
    });
    T.less(worst, 0.2, 'miss distance (m)'); T.info('worst miss ' + (worst * 100).toFixed(0) + ' cm');
  });

  T.test('a thrown thing loses energy at every bounce, rolls out and stays on the floor; it floats in water', function () {
    var m = range(), a = m.me, p = m.shots.toss(a, D.WEAPONS.frag, 0.3, null), z0 = p.z, low = 9, e0 = 1e9, e; p.life = 20; T.ok(p.spin === 0, 'leaves the hand upright');
    m.run(8, 1 / 60, function () { low = Math.min(low, p.y); e = g * p.y + 0.5 * (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz); T.ok(e < e0 + 0.02, 'gains energy: ' + e + ' after ' + e0); e0 = e; });
    T.ok(low > 0.05, 'sinks into the floor: ' + low); T.near(G.M.len(p.vx, p.vy, p.vz), 0, 0.01, 'still rolling'); T.near(p.y, 0.055, 0.003, 'rest height'); T.near(Math.cos(p.spin), 0, 0.02, 'lies on its side'); T.info('thrown at 17 degrees it comes to rest after ' + (z0 - p.z).toFixed(1) + ' m');
    var n = range([], { water: [{ id: 'w', min: [-14, -16], max: [14, 16], y: 1, bed: 0, flow: [0.5, 0] }] }), q = n.shots.toss(n.me, D.WEAPONS.frag, 0.2, null); q.life = 20; n.me.y = 1;
    n.run(6, 1 / 60); T.near(q.y, 1, 0.05, 'floats at the surface'); T.near(q.vx, 0.5, 0.05, 'drifts with the current'); T.near(Math.cos(q.spin), 0, 0.02, 'floats on its side');
  });

  T.test('a thrown thing hardly bounces on the snow, sand, moss and gravel one sees on the courts, and soon lies still', function () {
    var GR = require(require('path').join(G.dir, 'fx_ground')), out = [];
    function drop(id, want) {                              // [height of the first bounce, metres it goes on], mean over many places
      var m = G.match({ map: id, random: false }), w = m.world, up = 0, far = 0, n = 0, x, z, p, t, top, hit, c;
      for (x = -13; x <= 13; x += 0.7) for (z = -15; z <= 15; z += 0.7) {
        c = GR.at(id, x, z, 0); if (c !== want || (c === 'snow' && GR.depth(id, x, z, 0) < 0.03) || w.support(x, z, 0.3, 0.4) !== 0 || !w.free(x, z, 1, 0.05, 2.5) || w.waterAt(x, z)) continue;
        p = m.shots.toss(m.player, D.WEAPONS.frag, 0, null); p.life = 20; p.x = x - 0.434; p.y = 1.5; p.z = z; p.vx = 0.8; p.vy = p.vz = 0; top = 0; hit = 0;       // comes down at x
        for (t = 0; t < 4; t += 1 / 120) { if (!m.shots._tumble(p, 1 / 120)) break; if (p.vy > 0) hit = 1; if (hit) top = Math.max(top, p.y); }
        n++; up += Math.max(0, top - D.WEAPONS.frag.len); far += p.x - x; m.shots.clear();
      }
      T.ok(n > 5, 'only ' + n + ' places with ' + want + ' on ' + id); out.push((want || 'bare stone') + ' ' + (up / n * 100).toFixed(0) + ' cm, ' + (far / n).toFixed(1) + ' m'); return [up / n, far / n];
    }
    var stone = drop('court', ''), snow = drop('court', 'snow'), sand = drop('foundry', 'sand'), moss = drop('hollow', 'moss'), gravel = drop('hollow', 'gravel');
    T.ok(stone[0] > 0.1, 'on stone it bounces ' + stone[0]); [snow, sand, moss, gravel].forEach(function (d) { T.less(d[0], 0.05, 'bounce'); T.less(d[1], 0.75 * stone[1], 'way it goes on'); });
    T.info(out.join('; '));
  });

  T.test('an opening fan sends the dart back to its owner', function () {
    var o = man('b', 0, 0, 5), m = range([], { actors: [o] }); o.yaw = Math.PI; o.pitch = -0.05; o.parryT = 0.18;          // looks at the chest of the shooter
    m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.3, 13, 0, 0, -1, null); m.run(0.3, 1 / 60);
    T.ok(m.log.parry === 1, 'not parried'); T.ok(m.log.hits.length === 1 && m.log.hits[0].t === m.me && m.log.hits[0].by === o, 'did not come back');
    var p = man('b', 0, 0, 5); p.yaw = 0; p.parryT = 0.18; m = range([], { actors: [p] }); m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.3, 13, 0, 0, -1, null); m.run(0.3, 1 / 60);
    T.ok(m.log.parry === 0 && m.log.hits[0].t === p, 'a fan does not cover the back');
  });

  T.test('aim(): a led shot meets a target strafing at 4.7 m/s at every range', function () {
    var miss = 0, n = 0;
    GUNS.forEach(function (id) {
      if (id === 'comet') return;
      var d = D.WEAPONS[id];
      [6, 12, 20].forEach(function (r) {
        if (r > d.range[1]) return;
        var o = man('b', -2, 0, 13 - r), m = range([], { actors: [o] }), out = [0, 0, 0], dt = 1 / 60; n++;
        B.aim(d, 0, 1.62, 13, -2, 1.2, 13 - r, 4.7, 0, 0, out);
        m.shots.fire(m.me, d, 0, 1.62, 13, -Math.sin(out[0]) * Math.cos(out[1]), Math.sin(out[1]), -Math.cos(out[0]) * Math.cos(out[1]), null);
        for (var i = 0; i < 40 && !m.log.hits.length; i++) { o.px = o.x; o.pz = o.z; o.py = 0; o.x += 4.7 * dt; m.shots.update(dt); }
        if (!m.log.hits.length || m.log.hits[0].zone !== 0) miss++;
      });
    });
    T.ok(!miss, miss + ' of ' + n + ' missed');
  });

  T.test('a thrown thing is seen where it is: the way from the hand is gone before it comes down', function () {
    var m = range(), p = m.shots.toss(m.me, D.WEAPONS.frag, 0.2, null, [-0.4, 1.7, 12.3]), a = [0, 0, 0]; p.life = 9;
    m.shots.seen(p, a); T.near(a[0], -0.4, 1e-9, 'starts in the hand'); T.near(a[1], 1.7, 1e-9, 'starts in the hand');
    m.run(0.6, 1 / 60); m.shots.seen(p, a); T.less(G.M.len(a[0] - p.x, a[1] - p.y, a[2] - p.z), 0.003, 'metres off after 0.6 s');
    m.run(5, 1 / 60); m.shots.seen(p, a); T.near(a[1], 0.055, 0.003, 'lies on the floor');
  });

  T.test('a throw at arm\'s length stops at the body and drops before its feet', function () {
    [0.62, 0.8, 1.3, 2.5].forEach(function (d) {
      var o = man('b', 0, 0, 13 - d), m = range([], { actors: [o] }), p = m.shots.toss(m.me, D.WEAPONS.frag, 0, null), far = 13; p.life = 9;
      m.run(1.5, 1 / 60, function () { far = Math.min(far, p.z); });
      T.ok(p.hit === o && far > 13 - d && p.y < 0.1, 'at ' + d + ' m it came to ' + (13 - far) + ' m, height ' + p.y);
    });
  });

  T.test('vats: a steep dart splashes into the dye, a flat one breaks on the wall behind it, one on the rim breaks there; a cover keeps everything out', function () {
    var tub = { k: 'cyl', x: 0, z: 5, r: 1.12, y0: 0, y1: 1.3, surf: 'ceramic', role: 'vat', id: 'vat0' }, lid = { k: 'cyl', x: 0, z: 5, r: 1.1, y0: 1.3, y1: 1.33, surf: 'wood', role: 'lid' }, d = D.WEAPONS.pulsar;
    function shot(z, y, a, more) { var m = range([tub].concat(more || [])); m.shots.fire(m.me, d, 0, y, z, 0, -Math.sin(a), -Math.cos(a), null); m.run(0.4, 1 / 60); m.s = m.log.surf[m.log.surf.length - 1]; return m; }
    var a = shot(6.5, 3.5, 0.98), b = shot(8, 1.477, 0.05), c = shot(6.47, 2.3, 1.1), e = shot(6.5, 3.5, 0.98, [lid]);
    T.ok(a.s[0] === 'water' && a.log.splash === 1, 'steep: ' + a.s); T.near(a.s[2], 1.2, 1e-6, 'splash at the level of the dye');
    T.ok(b.s[0] === 'ceramic' && !b.log.splash && !b.log.stick, 'flat: ' + b.s); T.near(b.s[3], 5 - 0.935, 0.01, 'the wall behind'); T.ok(b.s[2] > 1.2 && b.s[2] < 1.3, 'above the dye ' + b.s[2]);
    T.ok(c.s[0] === 'ceramic' && !c.log.splash, 'rim: ' + c.s); T.near(c.s[2], 1.3, 1e-6, 'top of the rim'); T.ok(e.s[0] === 'wood' && e.log.stick === 1 && !e.log.splash, 'cover: ' + e.s);
    [[], [lid]].forEach(function (more, i) {
      var m = range([tub].concat(more)), p = m.shots.toss(m.me, D.WEAPONS.frag, B.lob(D.WEAPONS.frag, 7.8, 0, true), null), low = 9; p.life = 5;
      m.run(4.9, 1 / 60, function (t) { if (t > 1.5) low = Math.min(low, p.y); });
      if (i) { T.ok(!p.vat && !m.log.splash && (p.y > 1.38 || p.y < 0.1), 'bounces on the cover: ' + p.y); return; }
      T.ok(p.vat && m.log.splash === 1 && low < 1.18, 'goes under: ' + low); T.near(p.y, 1.2, 0.01, 'floats'); T.near(Math.cos(p.spin), 0, 0.02, 'on its side');
      m.run(0.2, 1 / 60); T.near(m.log.boom[0][1], 1.3, 1e-6, 'the blast comes out at the top');
    });
  });

  T.test('bell and gong stop a throw and take the momentum it loses', function () {
    [{ id: 'bell', kind: 'bell', pivot: [0, 5.9, 5], r: 1, top: 5.55, lip: 3.3, mass: 3200, surf: 'bronze' }, { id: 'gong', kind: 'gong', pivot: [0, 3.35, 5], r: 0.75, cy: 2.4, th: 0.08, axis: 'x', mass: 60, surf: 'bronze' }].forEach(function (dyn) {
      var m = range([], { dyn: [dyn] }), bell = dyn.kind === 'bell', it = m.props.items[dyn.id], a = m.me, far = 99, d = D.WEAPONS.frag, u = null, v = null, w = 0, want = 0, p; it.area = 0;
      if (!bell) { a.x = 6; a.z = 5; a.yaw = Math.PI / 2; }                       // the disc hangs across x
      p = m.shots.toss(a, d, bell ? 0.68 : B.lob(d, 5.7, 0.9, false), null); p.life = 9;
      m.run(1.2, 1 / 60, function () {
        far = Math.min(far, bell ? p.z - 5 : p.x);
        if (v || !(p.s > 3)) { u = [p.vx, p.vy, p.vz]; return; }
        if ((bell ? p.vz : p.vx) > 0) {                                        // it has just bounced: the swing must be r x m dv / I
          v = [p.vx, p.vy, p.vz]; w = bell ? it.wx : it.wz;
          var J = [0, 1, 2].map(function (k) { return d.mass * (u[k] - v[k]); }), ry = p.y - 5.9 + (bell ? 0 : 2.55);
          want = (bell ? ry * J[2] - (p.z - 5) * J[1] : p.x * J[1] - ry * J[0]) / it.I;
        } else u = [p.vx, p.vy, p.vz];
      });
      T.ok(v && far > (bell ? 0.96 : 0.04), dyn.id + ': came to ' + far); T.ok(w !== 0 && Math.abs(w / want - 1) < 0.15, dyn.id + ' turns with ' + w + ' instead of ' + want + ' rad/s'); T.ok(v && G.M.len(v[0], v[1], v[2]) < 7, 'bounces off too fast');
    });
  });

  T.test('what a dart tears hides nothing: the wall right behind a double or a paper lantern stops it', function () {
    var through = 0, torn = 0, n = 0;
    for (var k = 0; k < 240; k++) {
      var gap = 0.1 + (k % 60) * 0.015, o = man('b', 9, 0, -9), lamp = k >= 120, m = range([wall(0, 0.1, 'plaster')], { actors: [o], dyn: lamp ? [{ id: 'l', kind: 'lantern', pivot: [0, 1.7, gap + 0.1] }] : [] });
      if (!lamp) { o.echo = o.twin; o.twin.x = o.twin.px = 0; o.twin.z = o.twin.pz = gap; o.twin.readBody(); }
      m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.2, 9 + k * 0.013, 0, 0, -1, null); m.run(0.4, k % 2 ? 1 / 60 : 1 / 30); n++;
      if (lamp ? m.log.surf.length > 1 : m.log.torn) torn++;
      if (!m.log.surf.length || Math.abs(m.log.surf[m.log.surf.length - 1][3]) > 1e-6) through++;
    }
    T.ok(!through && torn === n, through + ' of ' + n + ' went through the wall, ' + torn + ' tore the paper');
  });

  T.test('a thrown thing keeps its attitude when it comes to rest and when it springs back from a wall', function () {
    var M = G.M, m = range(), p, a, b, i, z, worst = 0, back = 0;
    function axis() { var y = M.yawTo(p.vx, p.vz), q = Math.sin(p.spin); return [-Math.sin(y) * q, Math.cos(p.spin), -Math.cos(y) * q]; }        // of the bundle, as it is drawn
    function turn(u, v) { return Math.acos(M.clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1)); }
    [0.4, 2, 3.7, 5.2].forEach(function (dir) {
      m.me.x = 0; m.me.z = 0; m.me.yaw = dir; m.shots.toss(m.me, D.WEAPONS.frag, -1.1, null, null); p = m.shots.live[0]; p.life = 9; a = null;
      for (i = 0; i < 420; i++) { m.shots.update(1 / 60); if (p.roll && M.len(p.vx, 0, p.vz) < 1) { b = axis(); if (a) worst = Math.max(worst, turn(a, b)); a = b; } }
      T.ok(a, 'never came to rest'); T.near(M.wrapAngle(M.yawTo(p.vx, p.vz) - dir), 0, 0.02, 'heading at rest'); a = [p.x, p.z]; m.run(0.5, 1 / 60); T.ok(p.x === a[0] && p.z === a[1], 'creeps on'); T.near(Math.abs(Math.sin(p.spin)), 1, 0.01, 'not on its side');
      m.shots.clear();
    });
    T.less(worst, (1 / D.WEAPONS.frag.len + 9 * Math.PI / 2) / 60, 'largest turn in a frame while it comes to rest: more than rolling and tipping over');
    m = range([wall(9, 0.3)]);
    for (z = 11; z < 13; z += 0.17) {
      m.me.z = z; m.shots.toss(m.me, D.WEAPONS.frag, 0.1, null, null); p = m.shots.live[0]; a = axis();
      for (i = 0; i < 60 && p.vz < 0; i++) { a = axis(); m.shots.update(1 / 60); } T.ok(p.vz > 0, 'no wall'); back = Math.max(back, turn(a, axis())); m.shots.clear();
    }
    T.less(back, 0.25, 'turn in the frame of the rebound');
  });

  T.test('two fuses never share a sound, not even when the objects are used again', function () {
    var m = range(), k, L = {}, all = 0;
    for (k = 0; k < 4; k++) {
      m.shots.clear(); m.shots.toss(m.me, D.WEAPONS.frag, 0.2, null); m.shots.toss(m.me, D.WEAPONS.frag, 0.5, null); m.shots.fire(m.me, D.WEAPONS.comet, 0, 1.6, 13, 0, 0, -1, null);
      L = {}; m.shots.live.forEach(function (p) { L[p.loop] = 1; }); all = Math.max(all, Object.keys(L).length); T.ok(Object.keys(L).length === 3, 'round ' + k + ': ' + Object.keys(L));
    }
  });

  T.test('a fan close to a wall does not throw the dart through it', function () {
    var o = man('b', 0, 0, 5), m = range([box(-0.5, 0, 5.31, 3, 3, 5.4, 'wall', 'wood')], { actors: [o] }), l = Math.sqrt(45); o.yaw = Math.PI; o.parryT = 0.18;
    m.shots.fire(m.me, D.WEAPONS.pulsar, -6, 1.3, 8, 6 / l, 0, -3 / l, null); m.run(0.2, 1 / 60);
    T.ok(m.log.parry === 1 && m.log.surf.length === 1 && Math.abs(m.log.surf[0][3] - 5.31) < 1e-6, 'parry ' + m.log.parry + ', hit ' + m.log.surf);
  });

  T.test('nothing is allocated while shooting: the pool is reused', function () {
    var m = range([wall(-9, 0.5)]), n = 0;
    for (var i = 0; i < 600; i++) { m.shots.fire(m.me, D.WEAPONS.pulsar, 0, 1.6, 13, 0, 0, -1, null); m.shots.update(1 / 60); n = Math.max(n, m.shots.live.length + m.shots.pool.length); }
    T.less(n, 32, 'projectile objects after 600 shots'); T.info(n + ' objects for 600 shots');
  });
};
