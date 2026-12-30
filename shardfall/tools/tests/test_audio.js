'use strict';
/** js/audio.js on a pretend phone (audio_kit.js): who gets a voice, where a sound begins, what lasts and what ends. */
var kit = require('./audio_kit');

module.exports = function (T) {
  function angle(a, b) { return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI; }
  /** Stopped although more than `rest` seconds were still to come. */
  function cut(list, rest) { return list.filter(function (s) { return s.end < s.t + s.sec - s.off - 0.1 - (rest || 0); }); }

  T.test('a near sound begins where it comes from, not where the last one of its voice was', function () {
    var W = kit({}).boot('court'), A = W.A, from = W.starts.length, k, wrong = 0, worst = 0, n = 0, list, had;
    for (k = 0; k < 400; k++) {
      var a = W.random() * 6.283, d = 2 + 12 * W.random();
      A.play3d(['hit_wood', 'step_stone', 'shot_sidekick', 'flesh'][k % 4], d * Math.sin(a), 1.5, d * Math.cos(a), 1);
      W.run(k % 5 ? 0.02 + 0.3 * W.random() : 0.02);
    }
    list = W.starts.slice(from).filter(function (s) { return s.pan && s.pan.panningModel === 'HRTF'; });
    list.forEach(function (s) { var e = s.from ? angle(s.from, s.to) : 0; n++; worst = Math.max(worst, e); if (e > 20) wrong++; });
    T.ok(n > 300, 'only ' + n + ' sounds with the head model');
    T.ok(!wrong, wrong + ' of ' + n + ' begin more than 20 degrees off, the worst ' + worst.toFixed(0));
    // resting voices are renewed one per frame, so that hardly any has to be when a shot is fired
    W.run(1);
    had = W.inside().near.map(function (v) { return v.pan.renewed; });
    A.play3d('hit_wood', 3, 1.5, 0, 1); A.play3d('hit_stone', -3, 1.5, 0, 1); A.play3d('flesh', 0, 1.5, 3, 1);
    T.ok(W.inside().near.every(function (v, i) { return v.pan.renewed === had[i]; }), 'a rested voice was renewed only when it was needed');
    T.info(n + ' sounds, worst ' + worst.toFixed(0) + ' degrees off');
  });

  T.test('nobody loses his voice while others rest', function () {
    [true, false].forEach(function (hrtf) {
      var W = kit({ hrtf: hrtf }).boot('court'), A = W.A, from = W.starts.length, names = ['shot_verdict', 'shot_comet', 'load_comet', 'shot_farsight', 'bell_hit', 'gong_hit', 'cracker', 'rocket_blast'], k;
      W.inside().events.length = 0;
      for (k = 0; k < 20; k++) { A.play3d(names[k % 8], 9 * Math.cos(k), 1.5, 9 * Math.sin(k), 1); if (k === 7) W.frame(16); }
      var mine = W.starts.slice(from).filter(function (s) { return !/^tail/.test(s.name); });
      T.ok(mine.length === 20, (hrtf ? '' : 'without a head model: ') + mine.length + ' of 20 placed sounds started');
      T.ok(!cut(mine).length, (hrtf ? '' : 'without a head model: ') + cut(mine).length + ' of 20 cut off');
      // one more that matters: now the least important one goes, and only that one
      A.play3d('crane_call', 0, 5, -6, 1.5); W.frame(16);
      T.ok(W.heard('crane_call', from).length === 1 && cut(mine).length === 1, 'the twenty-first: ' + cut(mine).map(function (s) { return s.name; }));
    });
  });

  T.test('with every voice busy the least important sound of all goes, not the least of those close by', function () {
    var W = kit({}).boot('court'), A = W.A, from = W.starts.length, k, far, close;
    W.inside().events.length = 0;
    for (k = 0; k < 14; k++) A.play3d(['step_stone', 'step_wood', 'step_snow'][k % 3], 25 * Math.cos(k), 0, 25 * Math.sin(k), 1);
    for (k = 0; k < 6; k++) A.play3d(['shot_sidekick', 'shot_pulsar', 'shot_zip', 'shot_hornet', 'shot_tricore', 'flesh'][k], 6 * Math.cos(k), 1.5, 6 * Math.sin(k), 1);
    far = W.heard(/^step/, from); close = W.starts.slice(from).filter(function (s) { return !/^(step|tail)/.test(s.name); });
    T.ok(far.length === 14 && close.length === 6 && !cut(far.concat(close)).length, far.length + ' far and ' + close.length + ' close by have started');
    A.play3d('shot_breaker', 3, 1.5, -4, 1);
    T.ok(W.heard('shot_breaker', from).length === 1 && cut(far).length === 1 && !cut(close).length, 'gone: ' + cut(far.concat(close)).map(function (s) { return s.name; }));
  });

  T.test('equal sounds of one instant: one from the same place, but both couriers are heard', function () {
    var W = kit({}).boot('court'), A = W.A, from = W.starts.length, k, hits;
    A.play('step_stone', 0.3); A.play3d('step_stone', 5, 0, 0, 1); A.play3d('step_stone', -4, 0, 3, 1);
    T.ok(W.heard('step_stone', from).length === 3, 'own step and two others: ' + W.heard('step_stone', from).length + ' heard');
    W.run(0.2); from = W.starts.length;
    A.play3d('step_stone', 5, 0, 0, 1); A.play3d('step_stone', 5.3, 0, 0.2, 1); A.play('tick', 0.5); A.play('tick', 0.5);
    T.ok(W.heard('step_stone', from).length === 1 && W.heard('tick', from).length === 1, 'the same thing twice');
    W.run(0.2); from = W.starts.length;
    for (k = 0; k < 9; k++) A.play3d('hit_wood', 6 + 0.1 * k, 1.4, 0.05 * k, 1);
    hits = W.heard('hit_wood', from).map(function (s) { return s.t; });
    T.ok(hits.length === 3 && hits[1] - hits[0] > 0.005 && hits[2] - hits[0] > 0.01, 'nine pellets: ' + hits.length + ' hits');
    W.run(0.2); from = W.starts.length;
    for (k = 0; k < 6; k++) A.play3d('hit_wood', 4 * k - 10, 1.4, 3, 1);
    T.ok(W.heard('hit_wood', from).length === 3, 'six places at once: ' + W.heard('hit_wood', from).length + ' heard');
    W.run(0.2); from = W.starts.length;
    for (k = 0; k < 5; k++) A.play3d('step_stone', 4 * k - 8, 0, 4, 1);
    T.ok(W.heard('step_stone', from).length === 5, 'five couriers in step: ' + W.heard('step_stone', from).length + ' heard');
  });

  T.test('every floor has its sounds, and a court has unpacked those of its own', function () {
    var W = kit({}).boot('hollow'), from = W.starts.length, un = W.decodes;
    ['stone', 'sandstone', 'wood', 'snow', 'sand', 'moss', 'gravel'].forEach(function (s) { ['step_', 'land_', 'slide_', 'hit_'].forEach(function (k) { T.ok(W.A.has(k + s), 'no sound ' + k + s); }); });
    ['moss', 'gravel'].forEach(function (s, i) { ['step_', 'land_', 'slide_', 'hit_'].forEach(function (k, j) { W.A.play3d(k + s, 2 + i, 0, j, 1); W.run(0.3); }); });
    T.ok(W.starts.length === from + 8, W.starts.length - from + ' of 8 heard at once');
    T.ok(W.decodes === un, W.decodes - un + ' clips had to be unpacked first');
    T.ok(W.heard('step_moss', from).length === 2 && W.heard('step_moss', from)[1].src.playbackRate.value < 0.95, 'a landing on moss is a heavier step');
  });

  T.test('what a courier does goes along with him and ends with him', function () {
    [true, false].forEach(function (auto) {
      var W = kit({ auto: auto }).boot('court'), A = W.A, who = { x: 6, y: 0, z: 0 }, other = { x: -6, y: 0, z: 0 }, from = W.starts.length, r, o, own, p, t;
      A.from(who, 1.3, 'load_comet', 0.8); A.from(other, 1.3, 'load_comet', 0.8); A.play('load_comet', 0.7);
      r = W.starts[from]; o = W.starts[from + 1]; own = W.starts[from + 2];
      W.run(1, function () { who.z += 0.1; });               // six metres to the side
      p = r.pan.positionX.value; t = W.t;
      T.ok(p < 0.75 && p > 0.6, 'the voice stands at ' + p.toFixed(2) + ' instead of 0.7');
      A.from(who, 1.3, 'gourd', 0.4);                        // he drinks
      T.ok(r.end < t + 0.2 && o.end > t + 1 && own.end > t + 1, 'only his own reload ends when he lets go');
      A.play('gourd', 0.4);
      T.ok(own.end < t + 0.2 && o.end > t + 1, 'only mine ends when I let go');
      A.hush(other, 'load_');
      T.ok(o.end < t + 0.2, 'hushed');
      W.run(0.5); from = W.starts.length;
      A.from(who, 0.3, 'slide_stone', 0.6, 1, { skip: 0.17 });
      r = W.starts[from];
      T.ok(Math.abs(r.off - 0.17 - W.A.stats().delay[44100]) < 0.05, 'a slide goes on from its middle, not from ' + r.off);
    });
  });

  T.test('quicker hands: every noise of a reload in its place, at its own pitch', function () {
    ['load_comet', 'load_hornet', 'load_pulsar', 'load_farsight', 'load_breaker'].forEach(function (name) {
      var K = 0.6, W = kit({}).boot('court'), from = W.starts.length, r, c, P, was = 0, at = 0, i, j, e, off = 0, dull = 0, k;
      W.A.play(name, 0.7, 1, { pace: 1 / K });
      r = W.starts[from]; c = r.src.buffer.clip; P = r.src.playbackRate.ev;
      // walk through the rates: when does each part begin, and at which pitch?
      for (i = 0; i < P.length; i++) {
        e = P[i]; j = i + 1 < P.length ? P[i + 1].t : r.t + 9;
        while (was < c.parts.length && at + (j - e.t) * e.v >= c.parts[was] - 1e-6) {
          k = e.t + (c.parts[was] - at) / e.v - r.t;
          off = Math.max(off, Math.abs(k - K * c.parts[was]));
          // the pitch of the noise itself: from its onset on
          k = P.filter(function (q) { return q.t <= r.t + k + 0.004; }).pop().v;
          if (k > 1.15) dull++;
          was++;
        }
        at += (j - e.t) * e.v;
      }
      T.ok(was === c.parts.length, name + ': only ' + was + ' of ' + c.parts.length + ' noises');
      T.less(off, 0.09, name + ': a noise out of place, s');
      T.ok(!dull, name + ': ' + dull + ' of ' + was + ' noises squeak');
    });
  });

  T.test('a burst keeps time at any frame rate, and its first shot does not wait', function () {
    [[30, 1050], [40, 1050], [60, 1050], [40, 900], [30, 330]].forEach(function (c) {
      var W = kit({}).boot('court'), A = W.A, o = { beat: 60 / c[1], at: 0 }, from = W.starts.length, next = 0, n = 0, dev = 0, i, S, g, want = 60000 / c[1];
      W.run(3, function (t) { if (t < next - 1e-9) return; next += o.beat; n++; A.play('shot_zip', 0.8, 1, o); A.play3d('shot_zip', 5, 1.5, 0, 0.9); }, 1000 / c[0]);
      S = W.starts.slice(from).filter(function (s) { return s.name === 'shot_zip' && !s.pan; });
      T.ok(S.length === n, S.length + ' of ' + n + ' shots');
      for (i = 5; i < n; i++) { g = (S[i].t - S[i - 1].t) * 1000; dev += (g - want) * (g - want); }
      T.less(Math.sqrt(dev / (n - 5)), want * 0.045, c[1] + ' shots a minute at ' + c[0] + ' pictures: spread in ms');
      W.run(0.5); from = W.starts.length; g = W.t; A.play('shot_zip', 0.8, 1, o);
      T.ok(W.starts[from].t === g, 'the first shot of the next burst waits');
      A.play3d('shot_zip', 4, 1.5, 0, 0.9, 1, { beat: 0.057, at: 0 }); T.ok(W.starts[from + 1].t < g + 0.02, 'so does the first shot of somebody else');
    });
  });

  T.test('LastFold is heard to its last chord, then the lobby begins; a new duel does not wait for it', function () {
    [6.5, 2].forEach(function (scene) {                    // seconds from the victory stroke to the results: watched, or tapped away
      var W = kit({ music: true }).boot('court'), A = W.A, t, f, v;
      A.music('battle'); W.run(4.3); t = W.t; v = W.heard('veil')[0];
      A.play('victory', 0.9); A.music('end');
      W.run(scene); A.music('menu'); W.run(14);
      f = W.heard('fold')[0];
      T.ok(f && f.t > t + 1.6 && f.t < t + 3, 'LastFold begins ' + (f && (f.t - t).toFixed(2)) + ' s after the stroke');
      T.ok(f.end > f.t + 5.5, 'broken off after ' + (f.end - f.t).toFixed(2) + ' s');
      T.ok(v.end < f.t + 0.5, 'the battle goes on under LastFold');
      v = W.heard('veil')[1];
      T.ok(v && v.t > f.t + 5.8 && v.t < f.t + 6.6, 'the lobby begins ' + (v && (v.t - f.t).toFixed(2)) + ' s after LastFold');
      T.ok(A.musicName === 'menu', 'plays ' + A.musicName);
      A.music('battle'); A.music('end'); W.run(4); A.music('menu'); W.run(0.5); t = W.t; f = W.heard('fold')[1];
      A.music('boss'); W.run(3);
      v = W.heard('veil')[2];
      T.ok(f.end < t + 1.6 && v && v.t < t + 0.4, 'the next duel waits for LastFold');
    });
    // the same without WebAudio
    var W = kit({ music: true, inner: true }).boot('court'), A = W.A, from;
    A.music('battle'); W.run(4); A.music('end'); from = W.wall; W.run(3); A.music('menu'); W.run(10);
    var l = W.log.filter(function (e) { return /score/.test(e.src); }).map(function (e) { return e.src.replace(/.*\/|\.mp3/g, '') + (e.t > from ? ((e.t - from) / 1000).toFixed(1) : ''); });
    T.ok(/^thread fold0?.* veil6\.\d$/.test(l.join(' ')), 'InnerAudio plays ' + l.join(' '));
  });

  T.test('the music leaves room for the court in calm moments and comes forward with the fight', function () {
    var LUFS = { veil: -14.3, foot: -18.5, boss: -17.7 };     // of the files; the stems play side by side, so their powers add up
    ['battle', 'boss'].forEach(function (name) {
      var W = kit({ music: true }).boot('court'), A = W.A, got = [];
      A.music(name); W.run(4);
      [0, 1, 0].forEach(function (k) {
        W.run(5, function () { A.setIntensity(k); });
        var stems = W.inside().mus.tracks;
        got.push(10 * Math.log(Object.keys(stems).reduce(function (s, q) { return s + Math.pow(10, LUFS[q] / 10) * Math.pow(stems[q].g.gain.value, 2); }, 0)) / Math.LN10);
      });
      T.ok(got[0] < -25 && got[2] < -25, name + ' in calm moments: ' + got[0].toFixed(1) + ' LUFS, the court lies at -32');
      T.ok(got[1] > -21.6 && got[1] - got[0] > 5, name + ' in the heat: ' + got[1].toFixed(1) + ' LUFS');
      T.info(name + ' ' + got.map(function (g) { return g.toFixed(1); }).join(' '));
    });
    var W = kit({ music: true, inner: true }).boot('court'), A = W.A, v = [];
    A.music('battle'); W.run(1); [0, 1, 0].forEach(function (k) { W.run(2, function () { A.setIntensity(k); }); v.push(W.inside().inn.music.ctx.volume); });
    T.ok(v[1] / v[0] > 1.7 && Math.abs(v[2] / v[0] - 1) < 0.06, 'InnerAudio: ' + v.map(function (x) { return x.toFixed(2); }).join(' '));
  });

  T.test('a pause: music and court step back, and nothing new begins in the court', function () {
    var W = kit({ music: true }).boot('foundry'), A = W.A, I = W.inside(), from, wheel;
    function g() { return I.near.concat(I.wide, I.lasting).filter(function (v) { return v.live && v.loop && v.name === 'loop_wheel'; })[0]; }
    W.at = [-10, 1.6, -3, 0]; A.music('battle'); W.run(6);
    wheel = g(); T.ok(!!wheel, 'the wheel is silent');
    var was = wheel && wheel.gain.gain.value;
    A.duck(0.35, true); W.run(2); from = W.starts.length; W.run(120);
    T.less(W.starts.length - from, 0, 'sounds that began while the game stood still');
    T.near(I.bus.duckHand.gain.value, 0.35, 0.01, 'music'); T.near(I.bus.amb.gain.value, 0.35, 0.01, 'ambience');
    wheel = g(); T.near(wheel ? wheel.gain.gain.value / was : 0, 0.35, 0.03, 'lasting sounds');
    A.duck(1); W.run(60);
    T.ok(W.starts.length > from, 'no ambience after the pause');
    T.near(I.bus.duckHand.gain.value, 1, 0.01, 'music after the pause'); T.near(I.bus.amb.gain.value, 1, 0.01, 'ambience after the pause');
  });

  T.test('short of memory: the sounds nobody has heard lately go, and come back when they are asked for', function () {
    var W = kit({ decode: 30 }).boot('foundry'), A = W.A, was, is, from, i;
    W.at = [-10, 1.6, -3, 0];
    W.run(30, function (t) { if (t > 25) A.play('shot_pulsar', 0.8); });
    was = A.stats(); i = W.inside().lasting.filter(function (v) { return v.live; }).length;
    A.trim(); is = A.stats(); W.run(0.1);
    T.less(is.seconds, was.seconds * 0.35, 'seconds of sound still unpacked (of ' + was.seconds.toFixed(0) + ')');
    from = W.starts.length; A.play('shot_pulsar', 0.8);
    T.ok(W.heard('shot_pulsar', from).length === 1, 'what was heard a moment ago is gone');
    A.play3d('shot_comet', 0, 1.5, 0, 1); W.run(0.12);
    T.ok(W.heard('shot_comet', from).length === 1, 'a sound that was given back does not come again');
    W.run(3);
    T.ok(W.inside().lasting.filter(function (v) { return v.live; }).length === i, 'a lasting sound broke off');
    // and in a new place only what is asked for
    A.space('court'); W.run(5);
    T.less(A.stats().seconds, was.seconds * 0.45, 'seconds unpacked in the next court');
    T.info(was.clips + ' clips, ' + was.seconds.toFixed(0) + ' s -> ' + is.clips + ' clips, ' + is.seconds.toFixed(0) + ' s');
    W = kit({}); A = W.A; A.init(0.8, 0.5); A.genStep(8); A.trim();       // a warning during the start does not hold it up
    for (i = 0; i < 100 && A.genStep(8) < 1; i++) W.frame(16);
    T.ok(A.ready && W.wall < 3000, 'the start waits for sounds that were given back');
  });

  T.test('without WebAudio: the clips are written before the fight, a few at a time', function () {
    var W = kit({ inner: true, write: 3 }).boot(), A = W.A, n, k, m = 0, names, I = W.inside(), was;
    W.run(6); n = W.writes.length;
    T.ok(n > 40 && A.stats().waiting === 0, 'only ' + n + ' files after six seconds in the menu, ' + A.stats().waiting + ' wait');
    A.space('foundry'); W.still = true; W.run(3); W.still = false;                      // the loading picture
    was = W.writes.length;
    W.run(4, function () { if (W.writes.length > was + 1) m++; was = W.writes.length; });                // the countdown
    T.ok(!m && A.stats().waiting === 0, A.stats().waiting + ' files still to be written when the fight begins; ' + m + ' pictures with more than one');
    names = Object.keys(I.MIX).filter(function (k) { return A.has(k) && !/^(amb_|buy|unlock|claim|capsule|reveal|levelup|story|loop_)/.test(k) && !/_(snow|leaf|moss|gravel|plaster|bronze)$|^(gong|bell)_hit/.test(k); });
    k = W.writes.length;
    W.run(40, function () { if (W.random() < 0.3) A.play3d(names[W.random() * names.length | 0], 3, 1, 2, 1); });
    T.ok(W.writes.length === k, (W.writes.length - k) + ' files written in the middle of the fight');
    T.ok(W.log.length > 200, 'only ' + W.log.length + ' sounds');
    T.info(n + ' files in the menu, ' + (k - n) + ' before the first shot');
    // a slide goes on from its middle and ends with the slide; the next sound of the same player starts at its beginning again
    var who = { x: 2, y: 0, z: 1 }, p;
    W.run(3); A.from(who, 0.3, 'slide_sandstone', 1, 1, { skip: 0.17 });
    p = I.inn.pool.filter(function (c) { return c.name === 'slide_sandstone' && c.ctx.playing; })[0];
    T.ok(p && p.ctx.startTime === 0.17, 'a slide does not go on from its middle');
    A.hush(who, 'slide_'); T.ok(p && !p.ctx.playing, 'its sound goes on after the slide');
    for (k = 0; k < 40; k++) { A.play3d('hit_wood', 2, 1, 1, 1); W.run(0.05); }
    T.ok(I.inn.pool.every(function (c) { return !c.ctx.startTime; }), 'a knock starts in its middle');
  });

  T.test('a fight of six: hardly a step is swallowed or cut', function () {
    var H = require('./harness'), rnd = Math.random, shares = [], sum = 0;
    [99, 8018, 15937, 23856].forEach(function (seed) {                       // four different fights: one alone says little
      Math.random = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      try {
        var W = kit({}).boot('foundry'), G = H.load(), m, asked = 0, got = 0, short = 0, k = 0, was;
        Object.keys(W.A).forEach(function (f) { if (typeof W.A[f] === 'function') G.audio[f] = W.A[f]; });
        was = G.audio.play3d;
        G.audio.play3d = function (n, x, y, z, v, r) {
          var from = W.starts.length, d = Math.sqrt(Math.pow(x - W.at[0], 2) + Math.pow(z - W.at[2], 2));
          was(n, x, y, z, v, r);
          if (/^step_/.test(n) && d < 25 && v > 0.5) { asked++; if (W.starts.length > from) got++; }
        };
        m = G.match({ mode: 'trios', map: 'foundry', skill: 0.7, player: 0.7 });
        while (!m.done && k++ < 60 * 60) {
          m.update(1 / 60, 1 / 60);
          W.at = [m.cam.pos[0], m.cam.pos[1], m.cam.pos[2], m.cam.yaw];
          W.frame(1000 / 60);
        }
      } finally { Math.random = rnd; }
      short = cut(W.heard(/^step_/).filter(function (s) { return s.pan; })).filter(function (s) { return s.end - s.t < 0.15; }).length;
      T.ok(asked > 100, 'only ' + asked + ' steps');
      shares.push((asked - got + short) / asked); sum += shares[shares.length - 1];
      T.info(asked + ' steps, ' + (asked - got) + ' refused, ' + short + ' cut');
    });
    T.less(sum / shares.length, 0.03, 'share of steps that are lost');
  });
};
