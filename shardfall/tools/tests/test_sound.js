'use strict';
/** Which sounds the game asks for, where and when. The machine that plays them is tested in test_audio.js. */
module.exports = function (T, H) {
  var COURTS = ['court', 'foundry', 'hollow'];
  if (require('../../minigame/js/maps').sunken) COURTS.push('sunken');

  /** A running match with a record of all placed sounds. */
  function live(map, o) {
    var G = H.load(), k, m;
    G.said = [];
    G.audio.play = function (n, v, r) { G.said.push({ n: n, v: v, r: r }); };
    G.audio.play3d = function (n, x, y, z, v, r) { G.said.push({ n: n, x: x, y: y, z: z, v: v, r: r }); };
    m = G.m = G.match({ mode: 'duel', map: map, skill: 0.5, player: 0.5 });
    for (k in o) m[k] = o[k];
    m.phase = 'live';
    return G;
  }

  /** Places to stand, as the ears of a listener. */
  function stands(w, step) {
    var out = [], x, z, y;
    for (x = -13; x <= 13; x += step) for (z = -15; z <= 15; z += step) {
      y = w.support(x, z, 0.29, 2.5);
      if (y > -1 && y < 1.6 && w.free(x, z, 0.3, y + 0.02, y + 1.7)) out.push([x, y + 1.62, z]);
    }
    return out;
  }

  T.test('no wall muffles the blow that lands on it, but it does for those behind it', function () {
    COURTS.forEach(function (map) {
      var G = live(map), m = G.m, w = m.world, S = stands(w, 1.7), c = m.cam.pos, i, k, n = 0, dull = 0, beyond = 0, clear = 0;
      for (i = 0; i < S.length; i++) for (k = 0; k < 24; k++) {
        var a = k * 2.399 + i, e = (k % 8 - 4) * 0.12, u = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
        var d = w.raycast(S[i][0], S[i][1], S[i][2], u[0], u[1], u[2], 40), id = w.hitI, N = w.hitN.slice();
        if (d < 0.5 || w.role[id] === 'vat' && N[1] > 0.5) continue;
        G.said.length = 0;
        m.shots._hitWall({ type: 0, def: m.player.slots[0].def, vx: 200 * u[0], vy: 200 * u[1], vz: 200 * u[2], x: S[i][0] + u[0] * d, y: S[i][1] + u[1] * d, z: S[i][2] + u[2] * d, glances: 9 },
          w.surf[id], id, N[0], N[1], N[2], u[0], u[1], u[2]);
        var s = G.said.filter(function (q) { return q.n === 'hit_' + w.surf[id]; })[0];
        if (!s) continue;
        c[0] = S[i][0]; c[1] = S[i][1]; c[2] = S[i][2];
        n++; if (m._muffle(s.x, s.y, s.z) > 0) dull++;
        // an ear two metres behind the struck face of something thick and high
        c[0] = s.x - N[0] * 2.1; c[1] = 1.62; c[2] = s.z - N[2] * 2.1;
        if (Math.abs(N[1]) > 0.1 || w.y1[id] < 2.6 || w.y0[id] > 0.5 || (w.r[id] || Math.min(w.x1[id] - w.x0[id], w.z1[id] - w.z0[id])) > 1.8 || s.y > 2) continue;
        beyond++; if (!m._muffle(s.x, s.y, s.z)) clear++;
      }
      T.ok(n > 1000, map + ': only ' + n + ' blows');
      T.less(dull / n, 0.01, map + ': share of blows in sight that are muffled');
      if (beyond > 20) T.less(clear / beyond, 0.1, map + ': share of blows that are clear behind the wall (' + beyond + ')');
      T.info(map + ' ' + n + ' blows, ' + dull + ' muffled; ' + beyond + ' behind a wall, ' + clear + ' clear');
    });
  });

  T.test('wheel, brazier, lanterns and streams are not muffled by themselves', function () {
    COURTS.forEach(function (map) {
      var G = live(map), m = G.m, S = stands(m.world, 0.9), c = m.cam.pos;
      (G.maps[map].sounds || []).forEach(function (q) {
        var n = 0, free = 0;
        S.forEach(function (e) {
          if (Math.sqrt(Math.pow(e[0] - q.p[0], 2) + Math.pow(e[1] - q.p[1], 2) + Math.pow(e[2] - q.p[2], 2)) > q.r) return;
          c[0] = e[0]; c[1] = e[1]; c[2] = e[2]; n++;
          if (!m._muffle(q.p[0], q.p[1], q.p[2])) free++;
        });
        if (/^(brazier|wheel|water|stream)$/.test(q.id)) T.ok(free > 0.6 * n, map + ' ' + q.id + ': free from only ' + free + ' of ' + n + ' places');
      });
    });
  });

  T.test('steps, landings, slides and blows sound of what lies on the floor there', function () {
    var kinds = { court: ['', 'snow'], foundry: ['', 'sand'], hollow: ['', 'moss', 'gravel'], sunken: [''] };
    if (require('../../minigame/js/fx_ground').cells('sunken')) kinds.sunken.push('sand');                // as soon as somebody has looked at what lies there
    COURTS.forEach(function (map) {
      var G = live(map), m = G.m, w = m.world, a = m.actors[1], S = stands(w, 0.31), K = require('../../minigame/js/fx_ground'), n = {}, wrong = {}, said, i, j, x, y, z, c, t;
      /** The same thing all around, deep enough to be more than a film. */
      function lies(x, z, y) {
        var c = K.at(map, x, z, y), i, j;
        for (i = -1; i < 2; i++) for (j = -1; j < 2; j++) if (K.at(map, x + i * 0.3, z + j * 0.3, y) !== c || (c === 'snow' && K.depth(map, x + i * 0.3, z + j * 0.3, y) < 0.05)) return null;
        return c;
      }
      function heard(word, want) {
        if (word !== 'hit_') want = { plaster: 'stone', ceramic: 'stone', bronze: 'stone' }[want] || want;      // see FLOOR in combat.js
        var q = G.said.filter(function (s) { return s.n.indexOf(word) === 0; })[0], k = word + (c || 'bare');
        n[k] = (n[k] || 0) + 1;
        if (!q || q.n !== word + want) wrong[k + ' -> ' + (q && q.n)] = 1;
        G.said.length = 0;
      }
      for (i = 0; i < S.length; i++) {
        x = S[i][0]; y = S[i][1] - 1.62; z = S[i][2];
        w.support(x, z, 0.29, y + 0.01); t = w.supI;
        if (w.waterAt(x, z) || w.role[t] === 'vat' || (c = lies(x, z, y)) === null) continue;
        G.said.length = 0;
        // he drops from a wooden deck
        a.reset(x, y + 0.6, z, 0); a.onGround = false; a.surf = 'wood'; a.input.mx = a.input.mz = 0; a.input.crouch = a.input.jump = false;
        for (j = 0; j < 60 && !a.onGround; j++) a.updateMove(1 / 60, w, m);
        if (!a.onGround || Math.abs(a.y - y) > 0.01) continue;
        heard('land_', c || w.surf[t]);
        m.onActorEvent(a, 'step'); heard('step_', c || w.surf[t]);
        m.onActorEvent(a, 'slide'); heard('slide_', c || w.surf[t]);
        if (w.raycast(x, y + 1, z, 0, -1, 0, 1.2) < 0) continue;
        m.shots._hitWall({ type: 0, def: m.player.slots[0].def, vx: 0, vy: -200, vz: 0, x: x, y: y, z: z, glances: 9 }, w.surf[w.hitI], w.hitI, 0, 1, 0, 0, -1, 0);
        heard('hit_', c || w.surf[w.hitI]);
      }
      kinds[map].forEach(function (k) { T.ok(n['step_' + (k || 'bare')] > 8, map + ': only ' + n['step_' + (k || 'bare')] + ' places with ' + (k || 'nothing on the floor')); });
      T.ok(!Object.keys(wrong).length, map + ': ' + Object.keys(wrong).join(', '));
      T.info(map + ' ' + kinds[map].map(function (k) { return (k || 'bare') + ' ' + n['step_' + (k || 'bare')]; }).join(', '));
    });
  });

  T.test('a slide is heard as long as it lasts, and what a courier was doing ends with him', function () {
    [0, 1].forEach(function (who) {
      var G = live('foundry'), m = G.m, a = m.actors[who], other = m.actors[1 - who], is = who ? a : null, rubs = [], ends = [], t = 0, k, gap = 0, long = 0, n;
      m.actors.forEach(function (q) { q.bot = null; q.input.mx = q.input.mz = 0; q.input.fire = q.input.crouch = q.input.jump = false; });
      function on(who, n, opt) { rubs.push({ who: who, n: n, t: t, end: t + 0.91 - (opt ? opt.skip || 0 : 0), opt: opt }); }
      G.audio.play = function (n, v, r, opt) { on(null, n, opt); };
      G.audio.from = function (who, up, n, v, r, opt) { on(who, n, opt); };
      G.audio.hush = function (who, word) { ends.push({ who: who, word: word, t: t }); };
      function run(sec, f) { for (k = 0; k < sec * 60; k++) { if (f) f(); m.roundTime = 80; m.update(1 / 60, 1 / 60); t += 1 / 60; } }
      other.reset(11, 0, 11, 0);
      a.reset(2.2, 0, 13, 0); a.input.mz = -1;
      run(1.2);
      a.input.crouch = true;
      run(3, function () {
        if (!a.sliding) return;
        long += 1 / 60;
        if (!rubs.some(function (r) { return /^slide_/.test(r.n) && r.who === is && r.t <= t && r.end >= t; })) gap += 1 / 60;
      });
      a.input.crouch = false; a.input.mz = 0;
      n = rubs.filter(function (r) { return /^slide_/.test(r.n); });
      T.ok(long > 0.8 && n.length > 2, 'the slide lasted only ' + long.toFixed(2) + ' s');
      T.ok(gap < 0.02, 'silent for ' + gap.toFixed(2) + ' of ' + long.toFixed(2) + ' s');
      for (k = 1; k < n.length; k++) T.less(n[k].t - n[k - 1].t, 0.34, 's between two pieces: the first sinks by 5 dB before the second comes');
      T.ok(ends.some(function (e) { return e.who === is && e.word === 'slide_' && e.t > n[n.length - 1].t; }), 'the scraping goes on after the slide');
      T.info((who ? 'rival' : 'player') + ' slid for ' + long.toFixed(2) + ' s, ' + n.length + ' pieces');
      // a reload that is broken off by another weapon, then one that ends with a defeat
      a.slots[a.slot].ammo = 0; rubs.length = 0; a.startReload(m); run(0.3);
      T.ok(rubs.some(function (r) { return /^load_/.test(r.n) && r.who === is; }), 'no reload');
      rubs.length = 0; a.input.slot = 1; run(0.1);
      T.ok(rubs.some(function (r) { return r.n === 'robe' && r.who === is; }), 'the change of weapon is silent, or its reload goes on');
      ends.length = 0; m.damage(a, 999, other, { x: a.x, y: a.y + 1, z: a.z, dx: 0, dy: 0, dz: 1, def: other.cur().def });
      T.ok(!a.alive && ends.some(function (e) { return e.who === is && e.word === 'load_'; }), 'a dead courier goes on reloading');
    });
  });

  T.test('a bundle clatters on stone, thuds on moss, and is heard while it rolls', function () {
    var G = live('hollow'), m = G.m, w = m.world, K = require(G.dir + '/fx_ground.js'), S = stands(w, 0.45), at = {}, i, j, c, p, l, D = G.D.WEAPONS;
    function flat(x, z, want) {                            // the same floor for half a metre around, half a metre high at most
      for (var a = 0; a < 6.3; a += 0.5) if (K.at('hollow', x + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5, 0) !== want || w.support(x + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5, 0.1, 0.1) !== 0) return false;
      return true;
    }
    for (i = 0; i < S.length; i++) if (Math.abs(S[i][1] - 1.62) < 0.01 && !w.waterAt(S[i][0], S[i][2])) { c = K.at('hollow', S[i][0], S[i][2], 0); if (!at[c] && flat(S[i][0], S[i][2], c)) at[c] = S[i]; }
    function drop(on, def) {
      p = m.shots._new(2, m.player, def, at[on][0], def.len + 1.2, at[on][2], 0, 0, 0); p.life = 9;
      G.said.length = 0;
      for (j = 0; j < 60 && !G.said.length; j++) m.shots.update(1 / 60);
      var out = {}; G.said.forEach(function (s) { out[s.n] = s.v; }); return out;
    }
    l = drop('', D.frag); T.ok(l.bounce > 0.5 && l.step_stone > 0.1 && l.step_stone < l.bounce, 'on stone: ' + JSON.stringify(l));
    m.shots.clear(); l = drop('moss', D.frag); T.ok(l.step_moss > 0.4 && l.bounce < 0.3, 'on moss: ' + JSON.stringify(l));
    m.shots.clear(); l = drop('', D.stun); T.ok(l.lantern_hit > 0.5, 'the bell on stone: ' + JSON.stringify(l));
    m.shots.clear(); l = drop('gravel', D.stun); T.ok(l.step_gravel > 0.1, 'the bell on gravel: ' + JSON.stringify(l));
    m.shots.clear(); p = m.shots._new(2, m.player, D.frag, at[''][0], D.frag.len, at[''][2], 0.1, 0, 0); p.life = 9; p.roll = true; p.vx = 2.6; p.vz = 0.5;
    G.said.length = 0; for (j = 0; j < 60; j++) m.shots.update(1 / 60);
    l = G.said.filter(function (s) { return s.n === 'bounce'; });
    T.ok(l.length > 1 && l.length < 12 && l.every(function (s) { return s.v > 0.04 && s.v <= 0.3; }), 'rolling: ' + l.length + ' knocks, ' + l.map(function (s) { return s.v.toFixed(2); }).join(' '));
    i = G.said.length; for (j = 0; j < 60; j++) m.shots.update(1 / 60); T.ok(G.said.length === i, 'it lies still and goes on knocking');
  });

  T.test('two couriers in one cloth rustle once each, when they go in', function () {
    var G = live('foundry'), m = G.m, a = m.actors[0], b = m.actors[1], p = m.props.panels[0], w = m.world, x, n, i;
    function go(sec) { for (i = 0; i < sec * 60; i++) { a.x += a.speed / 60; b.x -= b.speed / 60; m.props._touch(a, 1 / 60); m.props._touch(b, 1 / 60); } n = G.said.filter(function (s) { return s.n === 'robe'; }).length; }
    T.ok(p, 'no cloth at Saffron'); x = (w.x0[p.i] + w.x1[p.i]) / 2; G.said.length = 0;
    a.z = b.z = w.cz[p.i]; a.x = x - 0.6; b.x = x + 0.6; a.speed = b.speed = 1.2;
    go(0.5); T.ok(n === 2 && p.by === a, n + ' rustles in half a second');
    a.z += 2; go(0.1); T.ok(n === 2 && p.by === b, 'one has gone, the other still holds the cloth: ' + n);
    a.z -= 2; go(0.1); T.ok(n === 3, 'he comes back: ' + n);
  });

  T.test('a story card opens with its own sound, and the code asks for no sound that does not exist', function () {
    var G = H.load(), fs = require('fs'), path = require('path'), W = require('./audio_kit')({}).boot(), unknown = {}, n = 0;
    function Screens() {}
    require(G.dir + '/screens2.js')(Screens); new Screens().startCards([{ art: 'letter', t: ['', ''] }], 'intro');
    T.ok(G.audio.calls.story === 1, 'the brush of the letter is silent');
    fs.readdirSync(G.dir).concat('../game.js').forEach(function (f) {
      if (!/\.js$/.test(f) || /^(audio|manifest)\.js$/.test(f)) return;
      fs.readFileSync(path.join(G.dir, f), 'utf8').replace(/(?:Audio\.(?:play|play3d|fly)\(|_voice\(\w+, |knock\(|snd: )'([a-z0-9_]+)'[,) ](?! ?\+)/g, function (_, name) { n++; if (!W.A.has(name)) unknown[name + ' in ' + f] = 1; });
    });
    T.ok(n > 60 && !Object.keys(unknown).length, n + ' calls, no such sound: ' + Object.keys(unknown).join(', '));
  });

  T.test('every shot says how long after the last one it comes', function () {
    var G = H.load(), m = G.match({ mode: 'duel', map: 'court', skill: 0.5, loadout: { primary: 'hornet', secondary: 'zip', melee: 'shiv', utility: 'dash' } }), got = [];
    G.audio.play = function (n, v, r, opt) { if (/^shot_/.test(n)) got.push(opt); };
    G.audio.play3d = function (n, x, y, z, v, r, opt) { if (/^shot_/.test(n)) got.push(opt); };
    m.phase = 'live';
    m.shoot(m.player, G.D.WEAPONS.hornet); m.shoot(m.player, G.D.WEAPONS.zip); m.shoot(m.actors[1], G.D.WEAPONS.pulsar);
    T.ok(got.length === 3 && got[0] === got[1] && got[1] !== got[2], 'every courier has a beat of his own');
    T.near(got[1] && got[1].beat, 60 / 1050, 1e-6, 'the last weapon counts'); T.near(got[2] && got[2].beat, 0.1, 1e-6, 'the rival');
  });

  T.test('light kit: the sound of a reload is told how quick the hands are', function () {
    var G = H.load(), m = G.match({ mode: 'duel', map: 'court', skill: 0.5, player: 0.5, mut: 'turbo' }), a = m.actors[1], pace = 0;
    G.audio.from = function (who, up, n, v, r, opt) { if (/^load_/.test(n)) pace = opt && opt.pace; };
    m.phase = 'live'; a.reset(0, 0, 0, 0); a.swapT = 0; a.slots[a.slot].ammo = 0; a.startReload(m);
    T.ok(m.reloadK < 1 && Math.abs(pace * m.reloadK - 1) < 0.01, 'pace ' + pace + ' for a reload of ' + m.reloadK);
  });

  T.test('the sound of a reload rests while the hands do, and goes on where they go on', function () {
    ['', 'turbo'].forEach(function (mut) {
      [0, 1].forEach(function (who) {
        var G = H.load(), m = G.match({ mode: 'duel', map: 'court', skill: 0.5, player: 0.5, mut: mut || undefined }), a = m.actors[who], is = who ? a : null, on = null, off = 0, i;
        function say(w, n, o) { if (w === is && /^load_/.test(n)) on = o || { skip: 0, pace: 1 }; }
        G.audio.play = function (n, v, r, o) { say(null, n, o); };
        G.audio.from = function (w, up, n, v, r, o) { say(w, n, o); };
        G.audio.hush = function (w, word) { if (w === is && word === 'load_') off++; };
        function run(sec) { for (i = 0; i < sec * 60; i++) { m.roundTime = 80; m.update(1 / 60); } }
        function goesOn(what) {
          var at = a.cur().def.reload - a.reloadT / m.reloadK;
          T.ok(a.reloading && on && Math.abs(on.skip - at) < 0.08 && Math.abs(on.pace * m.reloadK - 1) < 0.01, what + ': from ' + (on && on.skip) + ' instead of ' + at.toFixed(2) + ' s');
        }
        m.actors.forEach(function (q) { q.bot = null; q.input.mx = q.input.mz = 0; q.input.fire = q.input.crouch = q.input.jump = false; });
        m.phase = 'live'; a.reset(0, 0, 0, 0); a.swapT = 0; a.slots[a.slot].ammo = 0; a.startReload(m); run(0.3);
        T.ok(on && !off, 'no reload');
        on = null; a.drawT = 0.4; run(0.2);                    // he throws something
        T.ok(off === 1 && !on, 'the magazine clicks while the hand is at the belt');
        run(0.25); goesOn('after the throw');
        on = null; off = 0; m.setPaused(true);
        T.ok(off === 1 && !on, 'the reload is heard in the pause');
        m.setPaused(false); goesOn('after the pause');
      });
    });
  });

  T.test('the music is held down for a pause and the last blow, and never beyond the match', function () {
    function stage(mut) {
      var G = H.load(), said = { duck: 1, rest: false, music: '', occ: 0 }, m;
      G.audio.duck = function (k, rest) { said.duck = k; said.rest = !!rest; };
      G.audio.music = function (n) { said.music = n; };
      G.audio.setOcclusion = function (f) { said.occ = f; };
      m = G.match({ mode: 'duel', map: 'court', skill: 0.5, player: 0.5, mut: mut });
      function go(phase) { for (var i = 0; i < 9000 && m.phase !== phase; i++) m.update(1 / 30); T.ok(m.phase === phase, 'never got to ' + phase); }
      m.introT = 99; go('live');
      m.actors.forEach(function (a) { a.bot = null; });
      return { m: m, said: said, go: go, win: function () {
        m.score.a = m.mode.target - 1;
        m.damage(m.actors[1], 999, m.player, { x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: 1, def: m.player.cur().def }); m.checkRoundEnd();
      } };
    }
    function is(S, duck, rest, what) { T.ok(S.said.duck === duck && S.said.rest === rest, what + ': ' + S.said.duck + (S.said.rest ? ', at rest' : '')); }
    var S = stage();
    T.ok(typeof S.said.occ === 'function', 'no test for obstacles');
    S.m.setPaused(true); is(S, 0.35, true, 'pause');
    S.m.setPaused(false); is(S, 1, false, 'after the pause');
    S.win(); T.ok(S.m.phase === 'roundEnd', 'not won'); is(S, 0.35, false, 'last blow');
    S.m.setPaused(true); is(S, 0.35, true, 'pause after the last blow');
    S.m.setPaused(false); is(S, 0.35, false, 'last blow, after a pause');
    S.go('victory'); is(S, 1, false, 'victory'); T.ok(S.said.music === 'end', 'the closing piece waits for an effect that may be turned off');
    // a frame breaks while the music is held down: the game goes straight to the lobby
    S = stage(); S.win(); S.m.scene.release = function () { throw new Error('no graphics'); };
    try { S.m.dispose(); } catch (e) {}
    is(S, 1, false, 'after a broken frame'); T.ok(!S.said.occ, 'the obstacles of the old court stay');
    S = stage(); S.m.setPaused(true); S.m.dispose(); is(S, 1, false, 'left from the pause');
  });

  T.test('a barrel pushed into a wall is heard on the side of its courier', function () {
    var G = live('hollow'), m = G.m, w = m.world, a = m.actors[1], c = m.cam.pos, walls = 0, i, x, z;
    for (i = 0; i < w.n; i++) {
      if (w.role[i] !== 'wall' || w.z1[i] - w.z0[i] > 1 || w.y1[i] < 3) continue;
      x = w.cx[i]; z = w.z1[i] + 0.32; walls++;
      a.x = x; a.y = 0; a.z = z; a.yaw = 0; a.pitch = 0;
      a.view.socket = function (n, o) { o[0] = x; o[1] = 1.4; o[2] = z - 0.75; return o; };
      G.said.length = 0;
      m.shoot(a, a.slots[0].def);
      var s = G.said.filter(function (q) { return /^shot_/.test(q.n); })[0];
      c[0] = x; c[1] = 1.62; c[2] = w.z0[i] - 1.5;
      T.ok(m._muffle(s.x, s.y, s.z) > 0, 'wall ' + i + ': clear on the other side');
      c[2] = z + 1.5;
      T.ok(m._muffle(s.x, s.y, s.z) === 0, 'wall ' + i + ': muffled on his own side');
    }
    T.ok(walls > 1, 'no wall to stand at');
  });
};
