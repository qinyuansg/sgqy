'use strict';
/** ActorView: notices what happens in the simulation, falls and comes to rest, fits in the budget, needs no assets to work. */
var S = require('./anim_stage'), K = require('./anim_draw'), KIT = require('./anim_kit'), Anim = require('../../minigame/js/anim'), Assets = require('../../minigame/js/assets'), Loader = require('../../minigame/js/loader'), D = require('../../minigame/js/data');

module.exports = function (T) {
  var skin0 = Assets.skin, model0 = Assets.model, coming0 = Loader.coming;
  var AV = require('../../minigame/js/actor_view'), DT = 1 / 60, ID = 0;
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function stage(o, boxes) { var a = S.actor(o); a.id = ++ID; return { a: a, v: new AV(a), w: new S.World(boxes), r: S.recorder(), t: 0 }; }
  function run(s, sec, each) { for (var i = 0, n = Math.round(sec / DT); i < n; i++) { if (each) each(i * DT, i); S.walk(s.a, DT); s.v.update(DT, s.w); s.r.log.length = 0; if (s.a.alive) s.v.draw(s.r, s.t, s.o || null); s.t += DT; } }
  function kinds(r) { return r.log.map(function (e) { return e.k; }).join(' '); }

  T.test('without loaded bodies the plain figure stands in, but not while they are still on their way', function () {
    Assets.skin = function () { return null; }; Assets.clips = Assets.clips || function () { return null; };
    var s = stage({ x: 3, y: 1, z: 2 }), o = [0, 0, 0];
    Loader.coming = function () { return true; }; run(s, 0.1);
    T.ok(kinds(s.r) === '', 'still loading, drew ' + kinds(s.r));
    Loader.coming = function () { return false; }; run(s, 0.1);                          // from here on whatever the manifest of this tree says
    T.ok(kinds(s.r) === 'plain', 'drew ' + kinds(s.r));
    T.ok(s.v.socket('muzzle', o) === o && o[0] === 3 && o[1] > 1.8 && o[1] < 2.8, 'muzzle at ' + o);
    s.a.alive = false; s.v.defeat({}, 0, 1, 4.5); s.v.update(DT, s.w);
    T.ok(s.a.shattered === 1, 'old way of breaking up');
    s.v.play('wave'); s.v.stop();
  });

  var C = S.assets({});

  T.test('body, scarf and weapon are drawn; the body arrives later without a jump', function () {
    var s = stage({ courier: 'hart', friendly: true }), k = Assets.skin, n = 0;
    Assets.skin = function (id) { return ++n < 4 ? null : k(id); };
    run(s, 0.1); T.ok(kinds(s.r) === 'plain', 'still waiting');
    run(s, 1.2); T.ok(kinds(s.r) === 'skin cloth cloth mesh' || kinds(s.r) === 'skin mesh', 'drew ' + kinds(s.r));
    Assets.skin = k;
    s.o = { shadowOnly: true }; run(s, 0.1); T.ok(s.r.log[0].shadow === 2, 'shadow only');
    s.o = null; s.a.spawnT = 0.1; run(s, DT); T.ok(s.r.log[0].fold > 0.5 && s.r.log[0].fold < 1, 'unfolds from paper: ' + s.r.log[0].fold);
    s.a.spawnT = 2; s.a.hitFlash = 0.14; run(s, DT); T.ok(s.r.log[0].flash > 0.05, 'flash of a hit');
    var bright = s.r.log[0].rim[2]; s.r.scene = { env: { exposure: 2 } }; run(s, DT); T.near(s.r.log[0].rim[2], bright / 2, 1e-9, 'rim light looks the same in a court that is exposed longer');
  });

  T.test('a dye changes the robe but not the scarf, whose part round the neck keeps the colours of the house; the gift of the crane glows in it gently', function () {
    var s = stage({ courier: 'hart' }), was = Assets.colours, ids = ['glacier', 'citrus', 'jade', 'zenith', 'glacier'], tail = null, i, b, c;
    Assets.colours = function (d) { return { tint: [d.body, 0, 0], metalTint: [d.trim, 0, 0] }; };
    for (i = 0; i < ids.length; i++) {
      s.a.palette = ids[i]; run(s, 0.1); b = s.r.log[0]; c = s.r.log[1];
      T.ok(b.k === 'skin' && c.k === 'cloth' && !b.em && !c.em, 'body and scarf without a glow');
      T.ok(ids[i] === 'glacier' ? !b.tint : b.tint[0] === D.PALETTES[ids[i]].body, 'robe in ' + ids[i]);
      tail = tail || Array.from(c.tint); T.ok(c.tint.join() === tail.join(), 'the scarf changed its colour with ' + ids[i]);
    }
    Assets.colours = was;
    s.a.overT = 5; run(s, 0.1); b = s.r.log[0].em; c = s.r.log[1].em;
    T.ok(b && c && b[0] > 0.02 && c[0] > 0.15 * b[0] && c[0] < 0.5 * b[0], 'light in the cloth ' + b + ', in the scarf ' + c);
    s.a.overT = 0; run(s, 0.1); T.ok(!s.r.log[0].em && !s.r.log[1].em, 'the light is out again');
  });

  T.test('shots, blows, throws, drinks and hits are noticed exactly once, also at half rate', function () {
    [0, 30].forEach(function (far) {
      var s = stage({ arms: ['pulsar', 'sidekick', 'shiv'] }), seen = {}, a = s.a, v = s.v, A;
      s.r._vp = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, far];
      run(s, 0.3); A = v.kit.anim;
      ['play', 'fire', 'hit'].forEach(function (m) { var f = A[m]; A[m] = function (x, o) { var k = m === 'play' ? x + (o && o.from ? '2' : '') : m; seen[k] = (seen[k] || 0) + 1; return f.apply(this, arguments); }; });
      function after(sec, fn) { fn(); run(s, sec); }
      a.meleeHit = 0.08;
      after(0.2, function () { a.slots[0].ammo--; }); after(0.2, function () { a.slots[0].ammo--; });
      after(0.1, function () { a.hit = { x: 0, y: 1, z: 0, dx: 1, dy: 0, dz: 0, amount: 30, t: 9 }; });
      after(0.1, function () { a.drawT = 0.35; }); a.drawT = 0;
      a.tossT = 0.15; run(s, 0.4, function () { if (a.tossT > 0) { a.tossT -= DT; if (a.tossT <= 0) { a.tossT = 0; a.drawT = 0.35; } } }); a.drawT = 0;       // winds up first
      after(0.1, function () { a.drinkT = 1.2; }); a.drinkT = 0;
      a.slot = 2; run(s, 0.2);
      function stroke(rate) { a.meleeT = rate; run(s, rate, function () { a.meleeT = Math.max(0, a.meleeT - DT); }); a.meleeT = 0; run(s, 0.05); }
      stroke(0.36); stroke(0.36);
      a.slots[2] = { id: 'arcblade', def: { rate: 0.62, parry: 0.18 }, ammo: 1, mesh: null }; run(s, 0.1); stroke(0.62); a.meleeHit = -1; stroke(0.62);
      a.slots[2] = { id: 'quake', def: { rate: 1.1 }, ammo: 1, mesh: null }; run(s, 0.1); a.meleeHit = 0.4; stroke(1.1);
      var want = { fire: 2, hit: 1, throw2: 2, drink: 1, swing_knife: 1, swing_knife2: 1, swing_fan: 1, fan_open: 1, swing_mallet: 1 }, k;
      for (k in want) T.ok(seen[k] === want[k], (far ? 'far: ' : '') + k + ' seen ' + (seen[k] || 0) + ' times');
      for (k in seen) T.ok(want[k], 'unexpected ' + k);
      delete A.play; delete A.fire; delete A.hit;
    });
  });

  T.test('a throw lets go when the simulation does, and what is thrown is in the hand until then', function () {
    var s = stage({ arms: ['pulsar', 'sidekick', 'shiv'] }), a = s.a, h = [0, 0, 0], e = [0, 0, 0], p = [0, 0, 0], v, i, names = [];
    var get = Assets.model; Assets.model = function (id) { return id === 'Firecracker' ? { name: id, nodes: [], clips: {}, sock: {} } : get(id); };
    a.util = { id: 'frag', def: { kind: 'throw' }, cd: 0 }; run(s, 0.5); a.tossT = 0.15;
    for (i = 0; i < 9; i++) {
      p = h.slice(); run(s, DT); s.v.socket('handL', h); names = s.r.log.map(function (l) { return l.name; });
      if (a.tossT > 0) { T.ok(names.indexOf('Firecracker') >= 0, 'in the hand, ' + a.tossT.toFixed(3) + ' s before'); }
      a.tossT -= DT; if (a.tossT < 1e-3) a.tossT = 0;
    }
    s.v.socket('eyes', e); v = (h[2] - p[2]) / DT;
    T.less(v, -4, 'speed of the hand forward (-z) at the release'); T.less(h[2] - e[2], -0.3, 'hand in front of the face'); T.near(h[1] - e[1], 0, 0.2, 'height'); T.near(h[0] - e[0], -0.15, 0.15, 'not across the body');
    run(s, DT); T.ok(!s.r.log.some(function (l) { return l.name === 'Firecracker'; }), 'gone');
    T.info('hand ' + h.map(function (x, k) { return (x - e[k]).toFixed(2); }).join(' ') + ' from the eyes, ' + (-v).toFixed(1) + ' m/s forward');
    // called off (stunned): the arm goes back, nothing is thrown
    run(s, 1); a.tossT = 0.15; run(s, 0.05); a.tossT = 0; run(s, 0.4); T.ok(!s.v.kit.anim.act || s.v.kit.anim.actName !== 'throw', 'called off');
    Assets.model = get;
  });

  T.test('far fighters cost half and lose nothing', function () {
    var s = stage(), n = 0, A;
    s.r._vp = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 25]; s.a.vz = -5.2;
    run(s, 0.5); A = s.v.kit.anim; var u = A.update, t = 0; A.update = function (dt, I) { n++; t += dt; u.call(this, dt, I); };
    run(s, 1); delete A.update;
    T.near(n, 30, 1, 'updates in 60 frames'); T.near(t, 1, 0.04, 'seconds played');
    /* the same man at 25 m through a scope that magnifies 3.6 times stands before the eye like one at 7 m */
    s = stage(); s.r._vp = [2, 0, 0, 0, 0, 3.6 * 1.732, 0, 0, 0, 0, 0, 0, 0, 0, 0, 25]; run(s, 0.2); A = s.v.kit.anim; u = A.update; n = 0; A.update = function (dt, I) { n++; u.call(this, dt, I); };
    run(s, 1); delete A.update;
    T.near(n, 60, 1, 'updates in 60 frames through a scope'); T.near(s.v.depth, 25 / 3.6, 0.1, 'distance as it appears');
    s.r._vp[5] = 1.732; run(s, 0.1); T.near(s.v.depth, 25, 1e-6, 'distance without a scope');
  });

  T.test('the picture cuts to a runner: scarf and robe are there at once and already in the wind of the run', function () {
    var s = stage(), a = s.a, i, t, X, seen = [], lo = [9, 9, 9], hi = [-9, -9, -9];
    function end() { X = s.v.kit.cloth.tails[0].X; i = X.length - 6; return [X[i] - a.x, X[i + 1] - a.y, X[i + 2] - a.z]; }
    s.r._vp = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -12]; a.vz = -5.2;
    run(s, 1.5); T.ok(s.v.kit.cloth.fresh, 'asleep behind the camera'); T.ok(!s.r.log.some(function (l) { return l.k === 'cloth'; }), 'no scarf drawn');
    s.r._vp = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6];
    for (t = 0; t < 300; t++) { run(s, DT); T.ok(!s.v.kit.cloth.fresh, 'awake'); seen.push(end()); if (t === 0) T.ok(s.r.log.some(function (l) { return l.k === 'cloth'; }), 'scarf drawn'); }
    for (t = 90; t < 300; t++) for (i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], seen[t][i]); hi[i] = Math.max(hi[i], seen[t][i]); }
    lo[0] = Math.min(lo[0], -hi[0]); hi[0] = Math.max(hi[0], -lo[0]);                         // it flutters to either side
    for (i = 0; i < 3; i++) T.ok(seen[0][i] > lo[i] - 0.15 && seen[0][i] < hi[i] + 0.15, 'end of the scarf in the first picture at ' + seen[0][i].toFixed(2) + ', later between ' + lo[i].toFixed(2) + ' and ' + hi[i].toFixed(2));
    T.info('end of the scarf behind him: ' + seen[0][2].toFixed(2) + ' m in the first picture, ' + lo[2].toFixed(2) + ' to ' + hi[2].toFixed(2) + ' m later');
  });

  T.test('the neck never slips through the scarf that is wound round it, however fast the aim jumps', function () {
    var skin = Assets.skin, at = [[-0.045, 1.492, 0.112, 2], [-0.0148, 1.6315, 0.074, 4]], worst = -9;       // fastened to the back as with Ibis, to the nape as with Hart
    at.forEach(function (p, n) { [0, 2, 4, 6].forEach(function (q) { [-0.55, 0.65].forEach(function (up) {
      Assets.skin = function (id) { var d = skin('ibis'); return { id: id, skel: d.skel, joints: d.joints, hip: d.hip, sock: { scarfA: { j: p[3], p: p.slice(0, 3) }, scarfB: { j: p[3], p: [0.05 - p[3] * 0.0078, p[1] - 0.005, p[2]] } } }; };
      var s = stage({ courier: n ? 'hart' : 'ibis', yaw: q * Math.PI / 4 }), m, X, t, i, g, f;
      s.a.ads = 1; s.a.pitch = -up; run(s, 1); s.a.pitch = up; m = s.v.kit.anim.bones;
      for (t = 0; t < 60; t++) {
        run(s, DT);
        for (g = 0; g < 2; g++) for (i = 1, X = s.v.kit.cloth.tails[g].X; i < 4; i++) {                                     // metres in front of where it is fastened
          f = -((X[i * 6] + X[i * 6 + 3] - X[0] - X[3]) * m[26] + (X[i * 6 + 1] + X[i * 6 + 4] - X[1] - X[4]) * m[30] + (X[i * 6 + 2] + X[i * 6 + 5] - X[2] - X[5]) * m[34]) / 2; worst = Math.max(worst, f);
          T.ok(f < 0.15, (n ? 'hart' : 'ibis') + ', heading ' + q * 45 + ', aim to ' + up + ': row ' + i + ' of end ' + g + ' lies ' + (f * 100).toFixed(0) + ' cm before the neck after ' + (t * DT).toFixed(2) + ' s');
        }
      }
    }); }); });
    Assets.skin = skin; T.info('first rows at most ' + (worst * 100).toFixed(0) + ' cm forward of the knot');
  });

  /* ---- falls ---- */
  var LEN = [[0, 9], [0, 12], [9, 12], [1, 3], [1, 6], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]];
  function bend(p, a, b, c, ax) {                            // how far (degrees) a knee or elbow is bent the wrong way
    var v = [], w = [], i, x, l;
    for (i = 0; i < 3; i++) { v.push(p[b * 3 + i] - p[a * 3 + i]); w.push(p[c * 3 + i] - p[b * 3 + i]); }
    x = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]]; l = Math.sqrt((v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) * (w[0] * w[0] + w[1] * w[1] + w[2] * w[2]));
    return Math.asin(Math.max(-1, Math.min(1, (x[0] * ax[0] + x[1] * ax[1] + x[2] * ax[2]) / l))) * 57.3;
  }
  T.test('200 falls come to rest above the floor, limbs keep their length, knees their direction', function () {
    var worst = { rest: 0, low: 1, len: 0, knee: 0, up: 0, far: 0, flown: 0 }, i, late = 0, n = 0, knees = 0;
    for (i = 0; i < 200; i++) (function () {
      var s = S.tumble(AV, i), F, p, k, j, m, q, l;
      s.go();
      F = s.v.kit.fall; p = F.p.x;
      var before = null, top = 0, x0 = [p[0], p[2]];
      for (k = 0; k < 126 && F.on; k++) {
        s.v.update(DT, s.w);
        if (k > 90 && i % 24 !== 20) { for (j = 0, m = 0; j < 9; j++) m = Math.max(m, Math.abs(p[j] - before[j]) / DT); worst.rest = Math.max(worst.rest, m); n++; if (m > 0.4) late++; }          // without those that a blast has caught in the air
        before = Array.prototype.slice.call(p);
        for (j = 0; j < 51; j++) if (!(Math.abs(p[j]) < 1e3)) { T.ok(false, 'fall ' + i + ' is no number'); return; }
        for (j = 0; j < 348; j++) if (!(Math.abs(s.v.kit.anim.bones[j]) < 1e3)) { T.ok(false, 'bones of fall ' + i); return; }
        if (k > 60 && i % 24 !== 20) top = Math.max(top, p[1] - F.p.g[0]);
        for (j = 0; j < 17; j++) worst.low = Math.min(worst.low, p[j * 3 + 1] - F.p.g[j]);
        if (k % 5 === 0) {
          LEN.forEach(function (e) { q = e[0] * 3; l = e[1] * 3; m = Math.sqrt(Math.pow(p[q] - p[l], 2) + Math.pow(p[q + 1] - p[l + 1], 2) + Math.pow(p[q + 2] - p[l + 2], 2)) / F._bind(e[0], e[1]); worst.len = Math.max(worst.len, Math.abs(m - 1)); });
          m = [p[36] - p[27], p[37] - p[28], p[38] - p[29]]; l = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
          for (j = 0; j < 2; j++) { knees++; if (bend(p, j ? 12 : 9, j ? 13 : 10, j ? 14 : 11, [m[0] / l, m[1] / l, m[2] / l]) > 15) worst.knee++; }
        }
      }
      worst.up = Math.max(worst.up, top); m = i % 24 === 20 ? 'flown' : 'far'; worst[m] = Math.max(worst[m], Math.sqrt(Math.pow(p[0] - x0[0], 2) + Math.pow(p[2] - x0[1], 2)));
      for (k = 0; k < 60; k++) s.v.update(DT, s.w);
      T.ok(!F.on, 'fall ' + i + ' ends');
    })();
    T.less(late / n, 0.06, 'share of frames after 1.5 s in which trunk or head still move faster than 0.4 m/s'); T.less(-worst.low, 0.03, 'depth below the floor'); T.less(worst.len, 0.12, 'stretch of a bone'); T.less(worst.knee / knees, 0.004, 'share of knees bent the wrong way by more than 15 degrees');
    T.less(worst.up, 0.8, 'pelvis after a second'); T.less(worst.far, 9, 'way of the pelvis'); T.less(worst.flown, 14, 'way of the pelvis of a sprinter whom a blast has caught in the middle of a jump');
    T.info('trunk still moving in ' + (late / n * 100).toFixed(1) + ' % of frames after 1.5 s, at most ' + worst.rest.toFixed(1) + ' m/s, lowest ' + (worst.low * 100).toFixed(1) + ' cm, bones +-' + (worst.len * 100).toFixed(0) + ' %, wrong knees ' + (worst.knee / knees * 100).toFixed(2) + ' %, farthest ' + worst.far.toFixed(1) + ' m');
  });

  T.test('a fallen fighter is drawn by the others and gets up again as new', function () {
    var w = new S.World(), a = S.actor({ id: 91 }), b = S.actor({ id: 92, x: 3, friendly: true }), va = new AV(a), vb = new AV(b), r = S.recorder(), i, n = 0, flakes = 0, fx = { surfaceHit: function (k) { if (k === 'paper') flakes++; } };
    w.probe = function (o) { o[0] = o[1] = o[2] = 0.4; return o; };
    function frame(draw) { va.update(DT, w); vb.update(DT, w); r.log.length = 0; if (a.alive) va.draw(r, 0, null); if (b.alive) vb.draw(r, 0, null); if (draw && !a.alive) va.draw(r, 0, null); }
    for (i = 0; i < 40; i++) frame();
    a.alive = false; a.hit = { x: 0, y: 1.3, z: 0, dx: 0, dy: 0, dz: 1, amount: 30, t: 3 }; va.defeat(fx, 0, 1, 4.5);
    for (i = 0; i < 60; i++) { frame(); n += r.log.filter(function (e) { return e.k === 'skin'; }).length; }
    T.ok(n === 120, 'two bodies for 60 frames, got ' + n); T.ok(r.probe === null, 'probe given back');
    for (i = 0, n = 0; i < 10; i++) { frame(true); if (i) n += r.log.filter(function (e) { return e.k === 'skin'; }).length; }
    T.ok(n === 18, 'not drawn twice when match.js draws it too, got ' + n);
    for (i = 0; i < 110; i++) frame();
    T.ok(flakes >= 5, 'paper comes off: ' + flakes); T.ok(kinds(r).split('skin').length === 2, 'the remains are gone');
    a.alive = true; a.spawnT = 0; a.x = -4; for (i = 0; i < 40; i++) { a.spawnT += DT; frame(); }
    var o = va.socket('head', [0, 0, 0]); T.near(o[0], -4, 0.3, 'stands at the new place'); T.near(o[1], 1.6, 0.2, 'upright again');
  });

  T.test('the paper double walks its path, is drawn as paper and goes to pieces', function () {
    var s = stage(), a = s.a, folds = [], o = [0, 0, 0], i, L, k;
    run(s, 0.3);
    k = s.v.kit.skin; k.batches = [{ mat: { name: 'robe', n: 'relief', two: true }, vbo: 1, host: null }];
    a.echo = { id: 1, x: 1, y: 0, z: 0, yaw: 0, eye: 1.62, vx: 0, vz: -5.2, speed: 5.2, walkPhase: 0, t: 2.4, sliding: false };
    run(s, 1, function () { a.echo.z -= 5.2 * DT; a.echo.walkPhase += DT * 8; });
    T.ok(kinds(s.r).split('skin').length === 3, 'two bodies: ' + kinds(s.r));
    L = s.r.log.filter(function (q) { return q.k === 'skin'; }); T.ok(L[0].skin === k && k.batches[0].mat.name === 'robe', 'the courier keeps his robe');
    L = L[1].skin.batches[0]; T.ok(L.mat.name === 'paper' && L.mat.two && L.host === k.batches[0], 'the double is one sheet of paper on the same buffers');
    s.v.ghost.kit.anim.socket('hips', o); T.near(o[0], 1, 0.15, 'x of the double'); T.near(o[2], a.echo.z, 0.35, 'z of the double');
    a.echo = null;
    for (i = 0; i < 48; i++) { run(s, DT); var e = s.r.log.filter(function (q) { return q.k === 'skin'; })[1]; if (e) folds.push(e.fold); }
    T.ok(folds.length > 35 && folds.length < 46 && folds[folds.length - 1] > 0.9, 'tears away: ' + folds.length + ' frames, last fold ' + folds[folds.length - 1]);
    T.ok(!s.v.ghost, 'gone');
    delete k.batches; delete k._sheet;
  });

  T.test('the winner greets, then stands proud; who has lost hangs his head', function () {
    [[1, 'salute victory'], [2, 'dejected']].forEach(function (e) {
      var s = stage(), seen = [], A, play;
      run(s, 0.3); A = s.v.kit.anim; play = A.play; A.play = function (n, o) { seen.push(n); return play.call(this, n, o); };
      s.o = { emote: e[0] }; run(s, 0.4); T.ok(!seen.length && A.stow > 0.05, 'the weapon goes to the back first'); run(s, 0.6); T.ok(s.v.kit.I.stow === 1, 'both hands are free');
      run(s, 5); T.ok(seen.join(' ') === e[1], 'emote ' + e[0] + ' plays ' + seen.join(' '));
      delete A.play; s.o = null; run(s, 0.8); T.less(A.actW, 0.01, 'and it ends');
      /* after the last round everybody is put on the stage anew, and the match tells the fighter himself: the weapon hangs on the back from the first picture on */
      s = stage(); s.a.spawnT = 5; run(s, 0.3); A = s.v.kit.anim; T.less(A.stow, 0.01, 'in the hands');
      s.a.x += e[0] * 2 - 2; s.a.spawnT = 0; s.a.emote = e[0]; run(s, DT); T.near(A.stow, 1, 1e-6, 'on the back at once'); T.ok(A.actName === e[1].split(' ')[0], 'gesture at once: ' + A.actName); s.a.emote = 0;
    });
  });

  T.test('real weapon files: grip stays in the hand while the weapon moves, magazine path is sane', function () {
    var files = S.files('models', process.env.ARMS);
    if (!files.length) { T.info('skipped, no weapons here; ARMS=<folder with weapon .bin files>'); return; }
    S.assets({ models: files }); AV = fresh();
    ['pulsar', 'hornet', 'breaker', 'tricore', 'farsight', 'comet', 'sidekick', 'zip', 'verdict'].forEach(function (id) {
      var s = stage({ arms: [id, 'sidekick', 'shiv'] }), a = s.a, g, d = 0, m = new Float32Array(16), h = [0, 0, 0], w = [0, 0, 0], e, i, far = 0, seat;
      run(s, 0.4); g = s.v.gear;
      if (!g.model) { T.info(id + ': no file'); return; }
      a.reloading = true; a.reloadT = 2;
      run(s, 2, function () {
        a.reloadT -= DT;
        e = s.r.log.filter(function (q) { return q.k === 'model'; })[0]; if (!e) return;
        Assets.socket(e.model, 'GripR', e.pose, e.mat, m); i = s.v.kit.anim.weapon;
        for (var c = 0; c < 3; c++) { w[c] = i[12 + c] + i[c] * g.R[0] + i[4 + c] * g.R[1] + i[8 + c] * g.R[2]; h[c] = m[12 + c]; }
        d = Math.max(d, Math.sqrt(Math.pow(w[0] - h[0], 2) + Math.pow(w[1] - h[1], 2) + Math.pow(w[2] - h[2], 2)));
        for (c = 0; c < 3; c++) far = Math.max(far, Math.abs(s.v.mag[c] - (g.mag || [0, 0, 0])[c]));
      });
      seat = g.seat; T.less(d, 0.002, id + ': grip against hand'); T.less(far, 0.5, id + ': way of the magazine'); T.ok(seat > 0.4 && seat < 0.9, id + ': seated at ' + seat);
      T.info(id + ' ' + (g.moves ? 'moves ' : '') + 'seat ' + seat.toFixed(2) + ' way ' + (far * 100).toFixed(0) + ' cm');
    });
    S.assets({}); AV = fresh();
  });
  function fresh() { delete require.cache[require.resolve('../../minigame/js/actor_view')]; return require('../../minigame/js/actor_view'); }

  T.test('the back that the scarf lies on is that of the models', function () {
    var L = S.files('skin', process.env.BODIES).filter(function (p) { return /[\/\\](ibis|hart)\.bin$/.test(p); });      // not the hands
    if (!L.length) { T.info('skipped, no bodies here; BODIES=<folder with ibis.bin and hart.bin>'); return; }
    L.forEach(function (p) {
      var id = /(ibis|hart)\.bin$/.exec(p)[1], f = KIT.open(p).doc.scarf, b = (f && f.pair) || AV.TAILS[id].back, m = K.back(p, [0.935, 0.58, b[3] + 0.06]), i;
      T.info(id + ' ' + m.map(function (z) { return z.toFixed(3); }).join(' ') + ' for ' + b.slice(0, 3).join(' '));
      for (i = 0; i < 3; i++) { T.less(m[i] - b[i], 0.02, id + ': the robe sticks out of its shape at height ' + i); T.less(b[i] - m[i], 0.05, id + ': the scarf floats behind the robe at height ' + i); }
    });
  });

  T.test('ten minutes of nonsense: no NaN, no growing pool, no garbage', function () {
    var R = rnd(5), list = [], w = new S.World([[-3, 0, -3, -1, 0.8, -1]]), r = S.recorder(), i, k, a, v, dt, n = 0;
    r.drawSkin = r.drawCloth = r.drawModel = r.draw = function () { n++; }; r._vp = new Float32Array(16); r._vp[15] = 5;
    for (i = 0; i < 2; i++) { a = S.actor({ id: 200 + i }); list.push(new AV(a)); }
    function mess(i) {
      dt = R() < 0.02 ? 0.1 : (R() < 0.5 ? DT : 1 / 30);
      for (k = 0; k < 2; k++) {
        v = list[k]; a = v.a;
        if (R() < 0.02) { a.vx = (R() - 0.5) * 14; a.vz = (R() - 0.5) * 14; a.sprinting = R() < 0.3; a.crouching = R() < 0.3; a.sliding = R() < 0.1; }
        if (R() < 0.003) { a.x = (R() - 0.5) * 40; a.z = (R() - 0.5) * 40; }
        if (R() < 0.05) a.slots[a.slot].ammo--; if (R() < 0.01) a.slot = Math.floor(R() * 3); if (R() < 0.01) a.meleeT = 0.4; else a.meleeT = Math.max(0, a.meleeT - dt);
        if (R() < 0.005) a.drinkT = 1; else a.drinkT = Math.max(0, a.drinkT - dt); if (R() < 0.01) { a.reloading = !a.reloading; a.reloadT = 1.5; } if (a.reloading) { a.reloadT -= dt; if (a.reloadT < 0) a.reloading = false; }
        if (R() < 0.01) { a.hit.t = i; a.hit.dx = R() - 0.5; a.hit.dz = R() - 0.5; a.hit.amount = R() * 90; } a.yaw += (R() - 0.5) * 0.4; a.pitch = Math.max(-1.4, Math.min(1.4, a.pitch + (R() - 0.5) * 0.2)); a.ads = R() < 0.5 ? 1 : 0;
        if (a.alive && R() < 0.002) { a.alive = false; v.defeat(null, R() - 0.5, R() - 0.5, 4 + R() * 5); a.wait = 200; }
        if (!a.alive && --a.wait < 0) { a.alive = true; a.spawnT = 0; a.x = (R() - 0.5) * 20; }
        if (a.echo) { a.echo.t -= dt; if (a.echo.t < 0) a.echo = null; } else if (a.alive && R() < 0.003) a.echo = { id: i, x: a.x, y: 0, z: a.z, yaw: a.yaw, eye: 1.62, vx: 0, vz: 0, speed: 0, walkPhase: 0, t: 1.2, sliding: false };
        if (a.alive) S.walk(a, dt); a.spawnT += dt;
        v.update(dt, w);
        if (a.alive) v.draw(r, i * dt, null);
      }
    }
    for (i = 0; i < 24000; i++) { mess(i); if (i % 50 === 0) for (k = 0; k < 2; k++) for (var j = 0; j < 348; j++) if (!isFinite(list[k].kit.anim.bones[j])) { T.ok(false, 'NaN in frame ' + i); return; } }
    T.ok(n > 24000, 'things were drawn');
    /* garbage of the quiet case: running, firing, being hit, falling */
    var s = stage(), used, rec = { _vp: r._vp, drawSkin: function () {}, drawCloth: function () {}, drawModel: function () {}, draw: function () {}, setProbe: function () {}, material: r.material };
    s.r = { log: [] }; s.a.vz = -5.2;
    function go(N) { for (var q = 0; q < N; q++) { S.walk(s.a, DT); if (q % 8 === 0) s.a.slots[0].ammo--; if (q % 50 === 0) s.a.hit.t = q; s.v.update(DT, s.w); s.v.draw(rec, 0, null); } }
    go(3000); used = KIT.garbage(go, 2000);
    T.less(used.bytes, 12000, 'bytes per frame'); T.info(Math.round(used.bytes) + ' bytes of boxed numbers per frame, no objects (' + used.top + ')');
  });

  T.test('time per fighter', function () {
    var s = stage(), rec = { _vp: null, drawSkin: function () {}, drawCloth: function () {}, drawModel: function () {}, draw: function () {}, setProbe: function () {}, material: function (d) { return d; } }, best, f, i;
    s.a.vz = -5.2;
    best = KIT.cost(function (n) { for (i = 0; i < n; i++) { S.walk(s.a, DT); s.v.update(DT, s.w); s.v.draw(rec, 0, null); } }, 1000, 5);
    s.a.alive = false; s.v.defeat(null, 0, 1, 4.5); f = KIT.cost(function (n) { for (i = 0; i < n; i++) s.v.update(DT, s.w); }, 60, 1);
    T.less(best, 0.35, 'ms per frame, body and cloth'); T.less(f, 1.2, 'ms per frame while falling'); T.info(best.toFixed(3) + ' ms alive, ' + f.toFixed(3) + ' ms falling');
  });

  Assets.skin = skin0; Assets.model = model0; Loader.coming = coming0;
};
