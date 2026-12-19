/* Hannah — The Little Wonder · sound.
   The music is composed live around the four-note Hannah theme (G–C–E–D), re-voiced for each world.
   Its instruments, the sound effects and Hannah's voice are real recordings shipped in js/snd/*.js
   (sampled instruments, CC0 field recordings, pre-rendered voice lines). They are decoded in the
   background after the first touch; until a clip is ready — or if a pack is missing — the synthesised
   version of the same sound plays instead, so the game is never silent and never waits. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G;
  var AC = window.AudioContext || window.webkitAudioContext;

  var ctx = null, master, comp, musicBus, sfxBus, voiceBus, rev, noiseBuf;

  // ---- recorded sound packs: H.A.pack(name, { clips: { key: base64 mp3 }, info }) -----------------
  var CL = {}, QUEUE = [], busy = 0, dirty = false, SMP = {}, SFXS = {}, PINFO = {}, PSTATE = {};
  var vox = null, vduck = 1, hum = null, humState = 'none', gestures = 0, firstG = 0, lastErr = '';
  var UA = navigator.userAgent || '';
  // iPhone / iPad (an iPad calls itself a Mac, but a Mac has no touch screen); ?hum=1 forces it for testing
  var IOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /[?&]hum=1/.test(location.search);
  // how loud a sampled note is for the same game velocity (keeps the mix of the synthesised version)
  var IGAIN = { box: 1.7, cel: 1.33, toy: .95, mar: 1.36, pizz: .72, uke: .56, flute: 1.3, chime: 1.16, bass: 1.43 };
  // recorded effects: level, semitones per unit of `pitch`, and a little random detune for sounds that repeat
  var SGAIN = { giggle: .55, meow: .42, quack: .4, peep: .34, tweet: .3, ribbit: .36, splash: .5, drop: .4, ripple: .4, rain: .3, pop: .5,
    whoosh: .42, page: .36, knock: .42, clap: .4, munch: .42, yawn: .46, sneeze: .4, heartbeat: .95, step: .2, boing: .46, bear: .5, snuffle: .4 };
  // a little life in the air of each world: [recorded sound, level], heard now and then between the notes
  var AMB = { garden: [['tweet', .32], ['tweet', .22]], forest: [['tweet', .3], ['tweet', .2], ['knock', .1]], ocean: [['ripple', .3], ['drop', .3]], map: [['tweet', .16]] };
  var SPITCH = { pop: 1.5, drop: 1.2, giggle: .5, tweet: 1, peep: 1 };
  var SVAR = { step: 2.4, pop: 2, drop: 2, tweet: 1.6, peep: 1.2, clap: 1.2, knock: 1.5, munch: 1.5, splash: 1.2, giggle: .8, quack: .8 };

  function b64buf(str) {
    var bin = window.atob(str), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  // what to decode first: the greeting, then the instruments of the song that is playing, then the rest
  function prio(e) {
    if (e.pack.indexOf('voice') === 0) return (e.key === 'iam' || e.key === 'hello' || e.key === 'hi' || e.key === 'adventure') ? 0 : 3;
    if (e.pack === 'inst') {
      var i = e.key.split(':')[0], sg = A.song;
      return (i === 'perc' || i === 'chime' || i === 'cel' || (sg && (sg.lead === i || sg.comp === i || sg.bass === i || sg.lead2 === i))) ? 1 : 4;
    }
    return 2;
  }
  function pump() {
    if (!ctx || !QUEUE.length) return;
    if (dirty) { dirty = false; QUEUE.sort(function (a, b) { return prio(b) - prio(a); }); }
    while (busy < 3 && QUEUE.length) decode(QUEUE.pop());
  }
  function decode(e) {
    var fin = false;
    busy++;
    function done(buf) {
      if (fin) return;
      fin = true; busy--;
      e.b64 = null;
      if (buf && buf.length) {
        // mp3 decoders differ in how much padding they leave in front: start at the first real sound
        var d = buf.getChannelData(0), n = d.length, i = 0;
        while (i < n && Math.abs(d[i]) < .006) i++;
        e.off = i >= n ? 0 : Math.max(0, i / buf.sampleRate - .002);
        e.dur = buf.duration - e.off;
        if (e.pack.indexOf('voice') === 0) {           // loudness contour, for lip-sync
          var hop = Math.floor(buf.sampleRate / 50), st = Math.floor(e.off * buf.sampleRate), env = [], mx = .0001, j, k, a;
          for (j = st; j < n; j += hop) { a = 0; for (k = j; k < Math.min(n, j + hop); k++) a += d[k] * d[k]; a = Math.sqrt(a / hop); env.push(a); if (a > mx) mx = a; }
          for (j = 0; j < env.length; j++) env[j] = Math.min(1, env[j] / mx * 1.25);
          e.env = env;
        }
        e.buf = buf;
      } else e.failed = true;
      pump();
    }
    try {
      var pr = ctx.decodeAudioData(b64buf(e.b64), function (b) { done(b); }, function () { done(null); });
      if (pr && pr.then) pr.then(function (b) { done(b); }, function () { done(null); });
    } catch (er) { done(null); }
  }
  // the nearest recorded note of an instrument (repitched by the caller), or null → synthesise
  function sample(inst, midi) {
    var l = SMP[inst], best = null, bd = 99, i, d;
    if (!l) return null;
    for (i = 0; i < l.length; i++) { if (!l[i].buf) continue; d = Math.abs(l[i].m - midi); if (d < bd) { bd = d; best = l[i]; } }
    return bd <= 7 ? best : null;
  }
  function has(inst) { var l = SMP[inst], i; if (l) for (i = 0; i < l.length; i++) if (l[i].buf) return true; return false; }
  // the downbeat: a soft hand drum that small speakers can play, with a low kick underneath
  function beat(t, vol) { var a = A.perc('drum', t, vol), b = A.perc('kick', t, vol * .8); return a || b; }
  function musicGain() { return .5 * A.duck * vduck; }
  function setDuck(k) { vduck = k; if (ctx && musicBus) musicBus.gain.setTargetAtTime(musicGain(), ctx.currentTime, k < 1 ? .07 : .35); }
  // iPhones play Web Audio as "ambient" sound, which the ring/silent switch mutes; a game for a small child
  // should still sing. Two ways out, and we take both: ask for the "playback" audio session (newer iOS, and
  // not always granted inside a frame), and keep one silent <audio> element looping, which moves the whole
  // page onto the media channel that the switch leaves alone.
  function silence(rate) {
    var n = Math.round(rate / 2), b = new Uint8Array(44 + n), dv = new DataView(b.buffer), i, bin = '';
    function str(o, t) { for (var q = 0; q < t.length; q++) b[o + q] = t.charCodeAt(q); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
    for (i = 0; i < n; i++) b[44 + i] = 128;
    for (i = 0; i < b.length; i += 8192) bin += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return 'data:audio/wav;base64,' + window.btoa(bin);
  }
  function session() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* older */ }
    if (!IOS) return;
    try {
      if (!hum) {
        // same sample rate as the game's sound, so the phone does not switch rates under it
        hum = new window.Audio(silence(ctx ? ctx.sampleRate : 44100));
        hum.loop = true; hum.preload = 'auto';
        hum.setAttribute('playsinline', ''); hum.setAttribute('x-webkit-airplay', 'deny');
        try { hum.disableRemotePlayback = true; } catch (e1) { /* fine */ }
      }
      if (hum.paused) {
        var pp = hum.play();
        if (pp && pp.then) pp.then(function () { humState = 'playing'; }, function (er) { humState = 'refused'; lastErr = 'keep-alive: ' + (er && er.name || er); });
        else humState = 'playing';
      }
    } catch (e2) { humState = 'error'; lastErr = 'keep-alive: ' + (e2 && e2.name || e2); }
  }
  // the oldest trick too: one silent sample started inside the gesture
  function kick() {
    try { var k = ctx.createBufferSource(); k.buffer = ctx.createBuffer(1, 1, 22050); k.connect(ctx.destination); k.start(0); } catch (e) { /* fine */ }
  }
  var PENTA = [0, 2, 4, 7, 9];

  var SONGS = {
    title:  { key: 60, bpm: 80,  lead: 'box',   comp: 'cel',  style: 'arp',     pad: 1 },
    map:    { key: 60, bpm: 96,  lead: 'cel',   comp: 'uke',  style: 'strum',   pad: 1, perc: 1, bass: 'mar' },
    garden: { key: 65, bpm: 100, lead: 'flute', comp: 'pizz', style: 'arp',     perc: 1, bass: 'mar' },
    sky:    { key: 62, bpm: 108, lead: 'cel',   comp: 'uke',  style: 'strum',   pad: 1, perc: 1, bass: 'bass' },
    forest: { key: 67, bpm: 92,  lead: 'mar',   comp: 'uke',  style: 'bounce',  perc: 2, bass: 'bass' },
    ocean:  { key: 58, bpm: 72,  lead: 'chime', comp: 'cel',  style: 'wave',    pad: 1, bass: 'bass' },
    moon:   { key: 63, bpm: 62,  lead: 'box',   comp: 'cel',  style: 'lullaby', pad: 1 },
    home:   { key: 60, bpm: 88,  lead: 'toy',   comp: 'uke',  style: 'bounce',  perc: 1, bass: 'mar' },
    bloom:  { key: 60, bpm: 104, lead: 'cel',   comp: 'pizz', style: 'arp',     pad: 1, perc: 1, bass: 'bass', lead2: 'flute' }
  };
  // I – vi – IV – V, as semitone offsets
  var CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
  // the Hannah melody: eight bars of quarter notes (null = let it ring)
  var THEME = [
    [-5, 0, 4, 2], [0, null, 2, null], [-5, 0, 4, 7], [4, null, 2, null],
    [9, 7, 4, 2], [0, null, 4, null], [-5, 0, 4, 2], [0, null, null, null]
  ];

  var A = H.A = {
    ready: false, song: null, songId: '', step: 0, nextT: 0, bar: 0,
    musicVol: 1, duck: 1, played: [],

    unlock: function (gesture) {
      if (gesture) { gestures++; if (!firstG) firstG = Date.now(); }
      if (!AC) return;
      if (!ctx) {
        try { ctx = A.ctx = new AC(); } catch (e) { return; }
        master = ctx.createGain(); master.gain.value = H.Save.data.settings.sound ? .9 : 0.0001;
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .005; comp.release.value = .25;
        master.connect(comp); comp.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = .5; musicBus.connect(master);
        sfxBus = ctx.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
        voiceBus = ctx.createGain(); voiceBus.gain.value = .95; voiceBus.connect(master);
        // small dreamy room
        try {
          rev = ctx.createConvolver();
          var len = Math.floor(ctx.sampleRate * 1.9), ib = ctx.createBuffer(2, len, ctx.sampleRate);
          for (var ch = 0; ch < 2; ch++) {
            var d = ib.getChannelData(ch);
            for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
          }
          rev.buffer = ib;
          var rg = ctx.createGain(); rg.gain.value = .32;
          var ms = ctx.createGain(); ms.gain.value = .55; musicBus.connect(ms); ms.connect(rev);
          var ss = ctx.createGain(); ss.gain.value = .4; sfxBus.connect(ss); ss.connect(rev);
          var vs = ctx.createGain(); vs.gain.value = .1; voiceBus.connect(vs); vs.connect(rev);
          rev.connect(rg); rg.connect(master);
        } catch (e2) { rev = null; }
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var nd = noiseBuf.getChannelData(0);
        for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
        A.ready = true;
        A.apply();
        A.nextT = ctx.currentTime + .15;
        dirty = true; pump();
      }
      if (G.paused) return;
      session();
      // 'suspended' before the first touch, 'interrupted' on an iPhone after a call or a visit to another app
      if (ctx.state !== 'running' && ctx.state !== 'closed') {
        try {
          var rp = ctx.resume();
          if (rp && rp.catch) rp.catch(function (er) { lastErr = 'resume: ' + (er && er.name || er); });
        } catch (e3) { lastErr = 'resume: ' + (e3 && e3.name || e3); }
        kick();
      }
      if (H.Voice) H.Voice.prime();
    },
    // touched a while ago and the browser still has not let the sound start
    blocked: function () { return !!AC && firstG > 0 && Date.now() - firstG > 1500 && (!ctx || ctx.state !== 'running') && !G.paused; },
    // for the grown-ups' sound check
    diag: function () {
      var st = A.stats(), ses = 'n/a';
      try { if (navigator.audioSession) ses = navigator.audioSession.type; } catch (e) { ses = 'err'; }
      return {
        ctx: !AC ? 'unsupported' : ctx ? ctx.state : 'none', rate: ctx ? ctx.sampleRate : 0,
        on: !A.muted(), music: !!H.Save.data.settings.music, voice: H.Save.data.settings.voice,
        session: ses, hum: IOS ? (hum && !hum.paused ? 'playing' : humState) : 'n/a',
        gestures: gestures, clips: st.ready + '/' + st.clips, failed: st.failed, err: lastErr
      };
    },
    // one audible hello on every layer: an effect, a few notes and (if on) her voice
    test: function () {
      A.unlock(true);
      if (!A.ready) return;
      var tries = 0;
      (function go() {                               // the browser needs a moment to start the sound after the tap
        if (ctx.state !== 'running') { if (tries++ < 30) setTimeout(go, 50); return; }
        var t = ctx.currentTime + .06, seq = [0, 4, 7, 12], i;
        for (i = 0; i < seq.length; i++) A.note('cel', 72 + seq[i], t + i * .16, .5, .5, sfxBus);
        A.sfx('sparkle');
        if (H.Voice) setTimeout(function () { H.Voice.last = -10; H.Voice.fails = 0; H.Voice.say('hello', null, { force: true }); }, 750);
      })();
    },

    // ------------------------------------------------------------ recorded packs
    pack: function (name, p) {
      var k, e, parts;
      PSTATE[name] = 'ready';
      if (p.info) { PINFO[name] = PINFO[name] || {}; for (k in p.info) PINFO[name][k] = p.info[k]; }
      for (k in p.clips) {
        e = { pack: name, key: k, b64: p.clips[k], buf: null, off: 0, dur: 0 };
        CL[name + '/' + k] = e;
        if (name === 'inst') { parts = k.split(':'); e.m = +parts[1]; e.n = parts[1]; (SMP[parts[0]] = SMP[parts[0]] || []).push(e); }
        else if (name === 'sfx') { parts = k.split('#'); (SFXS[parts[0]] = SFXS[parts[0]] || []).push(e); }
        QUEUE.push(e);
      }
      dirty = true; pump();
    },
    load: function (name, cb) {
      if (PSTATE[name]) { if (cb) cb(); return; }
      PSTATE[name] = 'loading';
      var el = document.createElement('script');
      el.src = 'js/snd/' + name + '.js'; el.async = true;
      el.onload = function () { if (PSTATE[name] === 'loading') PSTATE[name] = 'ready'; if (cb) cb(); };
      el.onerror = function () { PSTATE[name] = 'failed'; if (cb) cb(); };
      document.head.appendChild(el);
    },
    loadVoice: function (cb) {
      var v = H.Save.data.settings.voice, lang = v === 'en' ? 'en' : 'zh';
      if (v === 'off') { if (cb) cb(); return; }
      A.load('voice-' + lang, function () {
        if (lang === 'zh' && H.NAME && H.NAME.pack) A.load('voice-name', cb); else if (cb) cb();
      });
    },
    loadPacks: function () { A.loadVoice(function () { A.load('sfx', function () { A.load('inst'); }); }); },
    clip: function (pack, key) { return CL[pack + '/' + key] || null; },
    packState: function (name) { return PSTATE[name] || ''; },
    stats: function () {
      var o = { clips: 0, ready: 0, failed: 0, queued: QUEUE.length, packs: PSTATE }, k;
      for (k in CL) { o.clips++; if (CL[k].buf) o.ready++; if (CL[k].failed) o.failed++; }
      return o;
    },
    // one percussion hit from the recorded kit; false when it is not there yet
    perc: function (n, t, vol, bus) {
      var l = SMP.perc, i, e = null;
      if (!l || !A.ready || ctx.state !== 'running') return false;
      for (i = 0; i < l.length; i++) if (l[i].n === n && l[i].buf) e = l[i];
      if (!e) return false;
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = e.buf; g.gain.value = vol; src.connect(g); g.connect(bus || musicBus);
      src.start(Math.max(ctx.currentTime, t || 0) + .002, e.off);
      return true;
    },
    speak: function (e) {
      A.hushVoice();
      var src = ctx.createBufferSource(), t = ctx.currentTime + .03;
      src.buffer = e.buf; src.connect(voiceBus);
      src.start(t, e.off);
      vox = { src: src, e: e, t0: t };
      setDuck(.45);
      src.onended = function () { if (vox && vox.src === src) { vox = null; setDuck(1); } };
    },
    hushVoice: function () {
      if (!vox) return;
      var v = vox; vox = null;
      try { v.src.onended = null; v.src.stop(); } catch (e) { /* ok */ }
      setDuck(1);
    },
    // how wide her mouth should be right now (0..1) while a recorded line plays; −1 otherwise
    voiceLevel: function () {
      if (!vox || !ctx) return -1;
      var i = Math.floor((ctx.currentTime - vox.t0) * 50), en = vox.e.env || [];
      return i < 0 ? 0 : (i < en.length ? en[i] : -1);
    },
    apply: function () {
      if (!A.ready) return;
      var s = H.Save.data.settings;
      var g = s.sound ? .9 : 0.0001;
      // a soft fade while the sound is running; a plain value while it is not (nothing scheduled can then get stuck)
      try {
        master.gain.cancelScheduledValues(0);
        if (ctx.state === 'running') master.gain.setTargetAtTime(g, ctx.currentTime, .05); else master.gain.value = g;
      } catch (e) { master.gain.value = g; }
      A.musicVol = s.music ? 1 : 0;
    },
    muted: function () { return !H.Save.data.settings.sound; },
    toggleMute: function () {
      var s = H.Save.data.settings;
      s.sound = !s.sound; H.Save.save(); A.apply();
      if (!s.sound && H.Voice) H.Voice.hush();
      try { if (hum) { if (s.sound) session(); else hum.pause(); } } catch (e) { /* ok */ }
      return !s.sound;
    },
    suspend: function (p) {
      if (!ctx) return;
      try { if (p) ctx.suspend(); else { ctx.resume(); A.nextT = ctx.currentTime + .15; } } catch (e) { /* ok */ }
      try { if (hum) { if (p) hum.pause(); else if (!A.muted()) session(); } } catch (e2) { /* ok */ }
      if (p && H.Voice) H.Voice.hush();
    },
    now: function () { return ctx ? ctx.currentTime : 0; },

    // ------------------------------------------------------------ music
    music: function (id) {
      if (A.songId === id) return;
      A.songId = id; A.song = SONGS[id] || null;
      A.step = 0; A.bar = 0; A.loop = 0;
      dirty = true;
      if (ctx) A.nextT = ctx.currentTime + .5;
    },
    key: function () { return A.song ? A.song.key : 60; },
    // i-th note of the current world's pentatonic scale (so anything the child plays sounds lovely)
    pent: function (i) {
      i = Math.round(i);
      var o = Math.floor(i / 5), d = ((i % 5) + 5) % 5;
      return A.key() + o * 12 + PENTA[d];
    },
    tone: function (inst, i, vel, when) {
      A.note(inst || 'cel', A.pent(i), when || 0, .5, vel === undefined ? .5 : vel, sfxBus);
      A.played.push(i);
      if (A.played.length > 16) A.played.shift();
    },
    quiet: function (k, sec) { // gently duck the music for a special moment
      A.duck = k;
      if (ctx && musicBus) musicBus.gain.setTargetAtTime(musicGain(), ctx.currentTime, sec || .6);
    },
    update: function () {
      if (!A.ready || !A.song || ctx.state !== 'running') return;
      var now = ctx.currentTime;
      var am = AMB[A.songId];
      if (am && now > (A.ambT || 0)) {
        if (A.ambT && A.ambId === A.songId) { var a = am[(Math.random() * am.length) | 0]; if (SFXS[a[0]] && SFXS[a[0]][0].buf) A.sfx(a[0], { vol: a[1], pitch: Math.random() * 2 - 1 }); }
        A.ambId = A.songId; A.ambT = now + 6 + Math.random() * 9;
      }
      if (A.nextT < now - .5) A.nextT = now + .1;
      var spb = 60 / A.song.bpm / 2;      // one step = an eighth note
      while (A.nextT < now + .22) {
        A.sched(A.step, A.nextT, spb);
        A.nextT += spb;
        A.step++;
      }
    },
    sched: function (step, t, spb) {
      var s = A.song, mv = A.musicVol;
      if (mv <= 0) return;
      var bar = Math.floor(step / 8), st = step % 8, b16 = bar % 16, key = s.key;
      var ch = CHORDS[bar % 8];
      var rnd = U.rng(bar * 131 + st * 17 + (A.loop || 0) * 7 + key);
      // ---- lead: theme for 8 bars, then 8 bars of breathing room with gentle noodling
      if (b16 < 8) {
        if (st % 2 === 0) {
          var n = THEME[b16][st / 2];
          if (n !== null) {
            var hold = 1, q = st / 2 + 1;
            while (q < 4 && THEME[b16][q] === null) { hold++; q++; }
            A.note(s.lead, key + 12 + n, t, spb * 2 * hold * .95, .42 * mv, musicBus);
            if (s.lead2 && b16 >= 4) A.note(s.lead2, key + 12 + n, t, spb * 2 * hold * .9, .2 * mv, musicBus);
          }
        }
      } else if (b16 >= 10 && b16 < 15) {
        if (rnd() < (st % 2 === 0 ? .42 : .14)) {
          var pi = Math.floor(rnd() * 7) + 3;
          A.note(s.lead, key + Math.floor(pi / 5) * 12 + PENTA[pi % 5], t, spb * 2, .26 * mv, musicBus);
        }
      }
      // ---- accompaniment
      var root = key - 12 + ch[0];
      switch (s.style) {
        case 'arp':
          var ap = [0, 2, 1, 2, 0, 2, 1, 2][st];
          A.note(s.comp, key + ch[ap] + (ap === 1 ? 0 : 0), t, spb * 1.6, (st % 4 === 0 ? .2 : .13) * mv, musicBus);
          break;
        case 'strum':
          if (st === 0 || st === 3 || st === 4 || st === 6) {
            for (var i = 0; i < 3; i++) A.note(s.comp, key + ch[i], t + i * .018, spb * 2.2, (st === 0 ? .17 : .11) * mv, musicBus);
          }
          break;
        case 'bounce':
          if (st === 2 || st === 6) for (var j = 0; j < 3; j++) A.note(s.comp, key + ch[j], t + j * .012, spb * 1.4, .12 * mv, musicBus);
          if (st === 5 && rnd() < .5) A.note(s.comp, key + ch[1], t, spb, .08 * mv, musicBus);
          break;
        case 'wave':
          var wp = [0, 1, 2, 3, 4, 3, 2, 1][st];
          A.note(s.comp, key + ch[wp % 3] + (wp >= 3 ? 12 : 0), t, spb * 3, .12 * mv, musicBus);
          break;
        case 'lullaby':
          if (st % 2 === 0) { var lp = [0, 1, 2, 1][st / 2]; A.note(s.comp, key + ch[lp], t, spb * 4, .14 * mv, musicBus); }
          break;
      }
      if (s.bass && (st === 0 || (st === 4 && s.style !== 'lullaby'))) A.note(s.bass, root + (st === 4 ? 7 : 0), t, spb * 3, (st === 0 ? .3 : .18) * mv, musicBus);
      if (s.pad && st === 0) { A.note('pad', key - 12 + ch[0], t, spb * 8.4, .07 * mv, musicBus); A.note('pad', key + ch[1], t, spb * 8.4, .05 * mv, musicBus); A.note('pad', key + ch[2], t, spb * 8.4, .05 * mv, musicBus); }
      if (s.perc === 1) {
        if (st % 2 === 1 && !A.perc('shaker', t, (st === 3 || st === 7 ? .16 : .1) * mv)) A.noise({ when: t, dur: .05, vol: .035 * mv, f0: 6500, f1: 5000, q: 1.2, type: 'bandpass', bus: musicBus });
        if (st === 0 && !beat(t, .26 * mv)) A.blip({ when: t, type: 'sine', f0: 110, f1: 52, dur: .16, vol: .16 * mv, bus: musicBus });
      } else if (s.perc === 2) {
        if ((st === 2 || st === 6) && !A.perc('wood', t, .16 * mv)) A.blip({ when: t, type: 'sine', f0: 920, f1: 880, dur: .05, vol: .06 * mv, bus: musicBus });
        if (st === 0 && !beat(t, .24 * mv)) A.blip({ when: t, type: 'sine', f0: 100, f1: 50, dur: .16, vol: .14 * mv, bus: musicBus });
      }
      if (st === 7 && bar % 16 === 15) A.loop = (A.loop || 0) + 1;
    },

    // ------------------------------------------------------------ instruments
    note: function (inst, midi, when, dur, vel, bus) {
      if (!A.ready || ctx.state !== 'running') return;
      var t = Math.max(ctx.currentTime, when || 0) + .002;
      var f = 440 * Math.pow(2, (midi - 69) / 12);
      var out = bus || sfxBus, stop;
      vel = (vel === undefined ? .5 : vel);
      var sm = sample(inst, midi);
      if (sm) {                               // a real recorded note, repitched to the one we need
        var src = ctx.createBufferSource(), sg = ctx.createGain(), lv = vel * (IGAIN[inst] || 1);
        src.buffer = sm.buf; src.playbackRate.value = Math.pow(2, (midi - sm.m) / 12);
        src.connect(sg); sg.connect(out);
        if (PINFO.inst && PINFO.inst[inst] && PINFO.inst[inst].sustain) {
          dur = Math.max(.12, dur || .4);
          sg.gain.setValueAtTime(0.0001, t); sg.gain.linearRampToValueAtTime(lv, t + .025);
          sg.gain.setValueAtTime(lv, t + dur); sg.gain.linearRampToValueAtTime(0.0001, t + dur + .18);
          src.start(t, sm.off); src.stop(t + dur + .22);
        } else {
          sg.gain.setValueAtTime(lv, t);
          src.start(t, sm.off);
        }
        return;
      }
      var g = ctx.createGain();
      g.connect(out);
      function osc(type, mult, gain, decay, det) {
        var o = ctx.createOscillator(), og = ctx.createGain();
        o.type = type; o.frequency.value = Math.min(f * mult, 18000); if (det) o.detune.value = det;
        og.gain.setValueAtTime(gain, t);
        if (decay) og.gain.exponentialRampToValueAtTime(0.0008, t + decay);
        o.connect(og); og.connect(g);
        o.start(t); return o;
      }
      var os = [];
      switch (inst) {
        case 'box':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .5, t + .004); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.7);
          os.push(osc('sine', 1, 1), osc('sine', 3, .22, .5), osc('sine', 5.02, .07, .18)); stop = t + 1.8;
          break;
        case 'cel':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .46, t + .005); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.15);
          os.push(osc('sine', 1, 1), osc('sine', 2, .3, .5), osc('sine', 4, .12, .2)); stop = t + 1.25;
          break;
        case 'toy':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .4, t + .003); g.gain.exponentialRampToValueAtTime(0.0006, t + .7);
          os.push(osc('triangle', 1, 1), osc('sine', 3.01, .2, .25), osc('sine', 6.3, .06, .08)); stop = t + .8;
          break;
        case 'mar':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .55, t + .003); g.gain.exponentialRampToValueAtTime(0.0006, t + .5);
          os.push(osc('sine', 1, 1), osc('sine', 4, .28, .09)); stop = t + .6;
          break;
        case 'pizz': case 'uke':
          var lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
          var long = inst === 'uke' ? .65 : .3;
          lp.frequency.setValueAtTime(inst === 'uke' ? 2600 : 2200, t); lp.frequency.exponentialRampToValueAtTime(500, t + long * .8);
          g.disconnect(); g.connect(lp); lp.connect(out);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * (inst === 'uke' ? .3 : .42), t + .004); g.gain.exponentialRampToValueAtTime(0.0006, t + long);
          os.push(osc(inst === 'uke' ? 'sawtooth' : 'triangle', 1, 1), osc('triangle', 2, .25, long * .5, 4)); stop = t + long + .1;
          break;
        case 'flute':
          dur = Math.max(.12, dur || .4);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .34, t + .07); g.gain.setValueAtTime(vel * .34, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + .16);
          var o1 = osc('sine', 1, 1), o2 = osc('sine', 2, .13);
          var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * .006;
          lfo.connect(lg); lg.connect(o1.frequency); lfo.start(t); os.push(o1, o2, lfo); stop = t + dur + .2;
          break;
        case 'pad':
          dur = Math.max(.4, dur || 1);
          var pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1100;
          g.disconnect(); g.connect(pf); pf.connect(out);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .5, t + .45); g.gain.setValueAtTime(vel * .5, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + .8);
          os.push(osc('sawtooth', 1, .5, 0, -7), osc('sawtooth', 1, .5, 0, 7), osc('sine', 2, .2)); stop = t + dur + .9;
          break;
        case 'chime':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .4, t + .004); g.gain.exponentialRampToValueAtTime(0.0006, t + 2.3);
          os.push(osc('sine', 1, 1), osc('sine', 2.76, .32, 1.1), osc('sine', 5.4, .14, .4)); stop = t + 2.4;
          break;
        case 'bass':
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .7, t + .012); g.gain.exponentialRampToValueAtTime(0.0006, t + .75);
          os.push(osc('sine', 1, 1), osc('triangle', 1, .3, .3)); stop = t + .85;
          break;
        case 'whale':
          dur = Math.max(.6, dur || 1.4);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .5, t + .3); g.gain.setValueAtTime(vel * .5, t + dur * .6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
          var w1 = osc('sine', 1, 1), w2 = osc('triangle', 1.5, .12);
          w1.frequency.setValueAtTime(f * .86, t); w1.frequency.linearRampToValueAtTime(f, t + .35); w1.frequency.linearRampToValueAtTime(f * .97, t + dur);
          var wl = ctx.createOscillator(), wg = ctx.createGain(); wl.frequency.value = 4.2; wg.gain.value = f * .012;
          wl.connect(wg); wg.connect(w1.frequency); wl.start(t); os.push(w1, w2, wl); stop = t + dur + .1;
          break;
        default:
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * .4, t + .005); g.gain.exponentialRampToValueAtTime(0.0006, t + .6);
          os.push(osc('sine', 1, 1)); stop = t + .7;
      }
      for (var i = 0; i < os.length; i++) os[i].stop(stop);
    },

    // one swept oscillator
    blip: function (o) {
      if (!A.ready || ctx.state !== 'running') return;
      var t = Math.max(ctx.currentTime, o.when || 0) + .002 + (o.delay || 0);
      var os = ctx.createOscillator(), g = ctx.createGain(), dur = o.dur || .1, vol = (o.vol === undefined ? .2 : o.vol);
      os.type = o.type || 'sine';
      os.frequency.setValueAtTime(o.f0, t);
      if (o.fm) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.fm), t + dur * .45);
      if (o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + (o.att || .006));
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      var last = os;
      if (o.vib) { var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibD || 20; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + .05); }
      if (o.bp) { var f = ctx.createBiquadFilter(); f.type = o.bpType || 'bandpass'; f.frequency.value = o.bp; f.Q.value = o.q || 1.5; os.connect(f); last = f; }
      last.connect(g); g.connect(o.bus || sfxBus);
      os.start(t); os.stop(t + dur + .05);
    },
    noise: function (o) {
      if (!A.ready || ctx.state !== 'running') return;
      var t = Math.max(ctx.currentTime, o.when || 0) + .002 + (o.delay || 0);
      var src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), dur = o.dur || .1;
      src.buffer = noiseBuf; src.loop = true;
      f.type = o.type || 'lowpass'; f.Q.value = o.q || .8;
      f.frequency.setValueAtTime(o.f0 || 1000, t);
      if (o.fm) f.frequency.exponentialRampToValueAtTime(o.fm, t + dur * .5);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(o.vol === undefined ? .2 : o.vol, t + (o.att || .005));
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
      src.start(t, Math.random() * .5); src.stop(t + dur + .05);
    },

    // ------------------------------------------------------------ sound effects
    sfx: function (name, o) {
      if (!A.ready || ctx.state !== 'running') return;
      o = o || {};
      var v = o.vol === undefined ? 1 : o.vol, i, k = A.key(), p = o.pitch || 0;
      var sl = SFXS[name];
      if (sl) {                               // a real recording of this sound
        var rdy = [], e;
        for (i = 0; i < sl.length; i++) if (sl[i].buf) rdy.push(sl[i]);
        if (rdy.length) {
          e = rdy[(Math.random() * rdy.length) | 0];
          if (rdy.length > 1 && e === sl.last) e = rdy[(rdy.indexOf(e) + 1) % rdy.length];
          sl.last = e;
          var inf = (PINFO.sfx && PINFO.sfx[name]) || {}, s2 = ctx.createBufferSource(), g2 = ctx.createGain();
          s2.buffer = e.buf;
          s2.playbackRate.value = Math.pow(2, (p * (SPITCH[name] === undefined ? .7 : SPITCH[name]) + (Math.random() - .5) * (SVAR[name] || 0)) / 12);
          g2.gain.value = v * (SGAIN[name] === undefined ? .45 : SGAIN[name]) * (inf.gain === undefined ? 1 : inf.gain);
          s2.connect(g2); g2.connect(sfxBus);
          s2.start(ctx.currentTime + .002, e.off);
          return;
        }
      }
      switch (name) {
        case 'tap':
          if (has('mar')) A.note('mar', A.pent(8 + ((Math.random() * 5) | 0)), 0, .2, .17 * v, sfxBus);      // a soft wooden note in the song's key
          else A.blip({ f0: 900, f1: 640, dur: .06, vol: .1 * v });
          break;
        case 'pop':
          A.blip({ f0: 420 + p * 40, f1: 1250 + p * 60, dur: .07, vol: .26 * v });
          A.noise({ dur: .03, vol: .1 * v, f0: 3000, type: 'highpass' });
          break;
        case 'boing': A.blip({ f0: 170, fm: 430, f1: 250, dur: .34, vol: .26 * v, vib: 24, vibD: 28 }); break;
        case 'sparkle':
          for (i = 0; i < 4; i++) A.note('chime', k + 24 + PENTA[(i * 2 + (p | 0)) % 5] + (i > 2 ? 12 : 0), ctx.currentTime + i * .055, .3, .16 * v, sfxBus);
          break;
        case 'twinkle': A.note('chime', A.pent(10 + (p | 0)), 0, .4, .22 * v, sfxBus); break;
        case 'squeak':
          A.blip({ f0: 700 + p * 60, fm: 1400 + p * 80, f1: 950 + p * 60, dur: .17, vol: .15 * v });
          break;
        case 'cloudGiggle':
          if (SFXS.giggle && has('chime')) { A.sfx('giggle', { vol: .5 * v, pitch: 9 }); break; }           // a tiny, higher giggle
          for (i = 0; i < 3; i++) A.blip({ delay: i * .1, f0: 760 + i * 130, fm: 1300 + i * 150, f1: 900 + i * 130, dur: .1, vol: .12 * v });
          break;
        case 'giggle':
          for (i = 0; i < 5; i++) A.blip({ delay: i * .095, type: 'triangle', f0: 780 - i * 45 + p * 30, f1: 640 - i * 40 + p * 30, dur: .075, vol: .16 * v, bp: 1250, q: 1.2 });
          break;
        case 'step':
          A.blip({ f0: 150, f1: 72, dur: .08, vol: .14 * v });
          A.noise({ dur: .04, vol: .05 * v, f0: 700 });
          break;
        case 'whoosh': A.noise({ dur: .5, vol: .16 * v, f0: 380, fm: 2400, f1: 500, type: 'bandpass', q: .9, att: .12 }); break;
        case 'discover':
          for (i = 0; i < 4; i++) A.note('cel', k + 12 + [0, 4, 7, 12][i], ctx.currentTime + i * .085, .4, .34 * v, sfxBus);
          A.note('chime', k + 24, ctx.currentTime + .36, .8, .22 * v, sfxBus);
          break;
        case 'fanfare':
          var th = [-5, 0, 4, 7];
          for (i = 0; i < 4; i++) { A.note('cel', k + 12 + th[i], ctx.currentTime + i * .15, .5, .36 * v, sfxBus); A.note('flute', k + 12 + th[i], ctx.currentTime + i * .15, .2, .14 * v, sfxBus); }
          A.note('pad', k, ctx.currentTime + .45, 1.2, .14 * v, sfxBus); A.note('pad', k + 7, ctx.currentTime + .45, 1.2, .1 * v, sfxBus);
          A.note('chime', k + 24, ctx.currentTime + .6, 1, .2 * v, sfxBus);
          break;
        case 'bloomReady':
          A.note('chime', k + 19, 0, .6, .2 * v, sfxBus); A.note('chime', k + 24, ctx.currentTime + .16, .8, .22 * v, sfxBus);
          break;
        case 'glow': // the heart diamond's warm resonance
          A.note('pad', k, 0, 1.1, .16 * v, sfxBus); A.note('pad', k + 7, 0, 1.1, .12 * v, sfxBus);
          for (i = 0; i < 4; i++) A.note('chime', k + 12 + [0, 4, 7, 12][i], ctx.currentTime + .05 + i * .09, 1, .17 * v, sfxBus);
          break;
        case 'meow': A.blip({ type: 'sawtooth', f0: 640, fm: 900, f1: 540, dur: .46, vol: .11 * v, bp: 1500, q: 2, att: .04 }); break;
        case 'quack':
          for (i = 0; i < 2; i++) A.blip({ delay: i * .16, type: 'square', f0: 420, f1: 300, dur: .1, vol: .07 * v, bp: 1250, q: 3 });
          break;
        case 'peep':
          for (i = 0; i < 2; i++) A.blip({ delay: i * .13, f0: 2100, fm: 2900, f1: 2300, dur: .08, vol: .09 * v });
          break;
        case 'tweet':
          for (i = 0; i < 3; i++) A.blip({ delay: i * .11, f0: 2300 + i * 200, fm: 3500, f1: 2600, dur: .08, vol: .08 * v });
          break;
        case 'ribbit':
          for (i = 0; i < 9; i++) A.blip({ delay: i * .028 + (i > 3 ? .07 : 0), type: 'sawtooth', f0: i > 3 ? 190 : 150, f1: i > 3 ? 240 : 150, dur: .024, vol: .09 * v, bp: 800, q: 1 });
          break;
        case 'thump':
          if (A.perc('kick', 0, .5 * v, sfxBus)) { A.perc('kick', ctx.currentTime + .13, .38 * v, sfxBus); break; }
          A.blip({ f0: 120, f1: 60, dur: .09, vol: .2 * v }); A.blip({ delay: .13, f0: 130, f1: 64, dur: .09, vol: .16 * v });
          A.blip({ delay: .3, f0: 1500, fm: 1900, f1: 1600, dur: .07, vol: .05 * v });
          break;
        case 'bear': A.blip({ type: 'triangle', f0: 130, fm: 118, f1: 96, dur: .55, vol: .2 * v, att: .06, vib: 6, vibD: 4 }); break;
        case 'snuffle':
          for (i = 0; i < 3; i++) A.noise({ delay: i * .11, dur: .06, vol: .07 * v, f0: 2200, type: 'bandpass', q: 2 });
          A.blip({ delay: .36, f0: 1700, fm: 2100, f1: 1800, dur: .08, vol: .05 * v });
          break;
        case 'munch':
          for (i = 0; i < 3; i++) A.noise({ delay: i * .14, dur: .07, vol: .13 * v, f0: 900, f1: 500 });
          break;
        case 'yawn': A.blip({ type: 'triangle', f0: 360, fm: 640, f1: 290, dur: .95, vol: .12 * v, att: .15, bp: 1000, q: 1 }); break;
        case 'sneeze':
          A.noise({ dur: .26, vol: .05 * v, f0: 800, f1: 2600, type: 'bandpass', q: 2, att: .2 });
          A.noise({ delay: .02, dur: .2, vol: .26 * v, f0: 5200, f1: 2200, type: 'highpass' });
          A.blip({ f0: 980, f1: 330, dur: .16, vol: .16 * v, type: 'triangle' });
          break;
        case 'heartbeat':
          A.blip({ f0: 70, f1: 46, dur: .14, vol: .7 * v }); A.blip({ delay: .2, f0: 64, f1: 42, dur: .16, vol: .55 * v });
          break;
        case 'splash':
          A.noise({ dur: .32, vol: .16 * v, f0: 2200, f1: 400 });
          for (i = 0; i < 4; i++) A.blip({ delay: .04 + i * .05, f0: 500 + Math.random() * 700, f1: 1100 + Math.random() * 800, dur: .05, vol: .07 * v });
          break;
        case 'drop': A.blip({ f0: 1500 + p * 100, f1: 620 + p * 60, dur: .07, vol: .14 * v }); break;
        case 'ripple':
          for (i = 0; i < 3; i++) A.blip({ delay: i * .09, f0: 1100 - i * 170, f1: 760 - i * 120, dur: .09, vol: .1 * v });
          break;
        case 'rain': A.noise({ dur: .9, vol: .07 * v, f0: 5200, f1: 3800, type: 'highpass', att: .2 }); break;
        case 'hug': A.note('pad', k + 4, 0, .6, .15 * v, sfxBus); A.note('pad', k + 12, 0, .6, .12 * v, sfxBus); A.note('cel', k + 16, ctx.currentTime + .1, .5, .2 * v, sfxBus); break;
        case 'clap': A.noise({ dur: .05, vol: .16 * v, f0: 1700, type: 'bandpass', q: 1.2 }); break;
        case 'page': A.noise({ dur: .22, vol: .09 * v, f0: 2600, f1: 5200, type: 'highpass', att: .08 }); break;
        case 'knock': A.blip({ f0: 300, f1: 180, dur: .06, vol: .2 * v, type: 'triangle' }); break;
        case 'grow':
          if (has('mar')) { for (i = 0; i < 3; i++) A.note('mar', A.pent(3 + i + (p | 0)), ctx.currentTime + i * .07, .3, (.2 + i * .05) * v, sfxBus); break; }   // a little run upwards
          A.blip({ f0: 300, f1: 900, dur: .3, vol: .12 * v, type: 'triangle', att: .03 }); A.note('mar', A.pent(5 + (p | 0)), ctx.currentTime + .2, .3, .3 * v, sfxBus); break;
        case 'pick':
          if (has('mar')) { A.note('mar', A.pent(9), 0, .2, .22 * v, sfxBus); break; }
          A.blip({ f0: 520, f1: 780, dur: .08, vol: .13 * v }); break;
        case 'place':
          if (!A.perc('wood', 0, .2 * v, sfxBus)) A.blip({ f0: 640, f1: 420, dur: .1, vol: .15 * v });
          A.note('mar', A.pent(5), ctx.currentTime + .05, .3, .22 * v, sfxBus); break;
        case 'firefly':
          if (has('chime')) { A.note('chime', A.pent(13 + (p | 0)), 0, .3, .09 * v, sfxBus); break; }
          A.blip({ f0: 2400 + p * 150, f1: 2500 + p * 150, dur: .22, vol: .05 * v, att: .03 }); break;
        case 'whale': A.note('whale', k - 12 + PENTA[((p | 0) % 5 + 5) % 5], 0, 1.5, .5 * v, sfxBus); break;
        case 'shy':
          if (has('flute')) { A.note('flute', k + 19, 0, .1, .2 * v, sfxBus); A.note('flute', k + 16, ctx.currentTime + .13, .16, .18 * v, sfxBus); break; }
          A.blip({ f0: 900, fm: 760, f1: 840, dur: .22, vol: .08 * v, att: .04 }); break;
        case 'sad':
          if (has('flute')) { A.note('flute', k + 12, 0, .2, .2 * v, sfxBus); A.note('flute', k + 9, ctx.currentTime + .24, .36, .18 * v, sfxBus); break; }
          A.blip({ type: 'triangle', f0: 520, f1: 380, dur: .4, vol: .1 * v, att: .05, bp: 900, q: 1 }); break;
      }
    }
  };

  // ------------------------------------------------------------ Hannah's voice
  var LINES = {
    iam: ['你好呀，我是 Hannah！', 'Hello, I am Hannah!'],
    hello: ['你好呀！', 'Hello!'],
    adventure: ['我们一起去探险吧！', "Let's go exploring together!"],
    what: ['咦？那是什么？', "Ooh, what's that?"],
    letsSee: ['我们去看看！', "Let's go and see!"],
    tryit: ['我想试试看！', 'I want to try!'],
    wow: ['哇，好漂亮呀！', 'Wow, so pretty!'],
    found: ['你发现了！', 'You found it!'],
    together: ['我们一起吧！', "Let's do it together!"],
    again: ['没关系，再试一次。', "It's okay, let's try again."],
    yours: ['这是你画的吗？', 'Did you draw this?'],
    idea: ['我喜欢你的想法！', 'I love your idea!'],
    thanks: ['谢谢你帮助我。', 'Thank you for helping me.'],
    scared: ['我有一点点害怕。', "I'm a little bit scared."],
    slowly: ['我们慢慢来。', "Let's take our time."],
    ican: ['原来我也可以！', 'I can do it too!'],
    likeme: ['我喜欢现在的我。', 'I like being me.'],
    happy: ['今天真开心！', 'What a happy day!'],
    rest: ['我们休息一下吧。', "Let's have a little rest."],
    weDrew: ['你看，是我们一起画的！', 'Look, we drew it together!'],
    ourWorld: ['这是我们一起创造的世界！', 'This is the world we made together!'],
    listen: ['嘘……你听！', 'Shh… listen!'],
    home: ['欢迎回家！', 'Welcome home!'],
    night: ['晚安。', 'Good night.'],
    fly: ['飞起来啦！', "We're flying!"],
    hehe: ['嘻嘻！', 'Hee hee!'],
    hi: ['嗨！', 'Hi!']
  };
  var V = H.Voice = {
    lines: LINES, last: -10, works: null, fails: 0, primed: false, cur: null, seq: 0,
    synth: function () { try { return window.speechSynthesis || null; } catch (e) { return null; } },
    prime: function () {
      if (V.primed) return;
      V.primed = true;
      var s = V.synth();
      if (!s) return;
      try { s.getVoices(); } catch (e) { /* ok */ }
    },
    pick: function (lang) {
      var s = V.synth(), vs = [];
      if (!s) return null;
      try { vs = s.getVoices() || []; } catch (e) { vs = []; }
      var want = lang === 'zh' ? ['zh-CN', 'zh_CN', 'cmn', 'zh'] : ['en-US', 'en_US', 'en-GB', 'en'];
      var prefer = lang === 'zh' ? /tingting|婷婷|xiaoxiao|晓晓|meijia|sinji|google.*普通话/i : /samantha|zira|jenny|aria|google us|karen/i;
      var best = null, bestScore = -1;
      for (var i = 0; i < vs.length; i++) {
        var l = (vs[i].lang || '').replace('_', '-');
        var sc = -1;
        for (var j = 0; j < want.length; j++) if (l.toLowerCase().indexOf(want[j].toLowerCase().replace('_', '-')) === 0) { sc = 10 - j; break; }
        if (sc < 0) continue;
        if (prefer.test(vs[i].name)) sc += 20;
        if (vs[i].localService) sc += 2;
        if (sc > bestScore) { bestScore = sc; best = vs[i]; }
      }
      return best;
    },
    text: function (key) {
      var l = LINES[key], en = H.Save.data.settings.voice === 'en';
      if (!l) return key;
      if (key === 'iam' && !en && H.NAME && H.NAME.iam) return H.NAME.iam;     // her own name, when the family has set it
      return en ? l[1] : l[0];
    },
    hush: function () { V.seq++; A.hushVoice(); var s = V.synth(); if (s) { try { s.cancel(); } catch (e) { /* ok */ } } },
    // 0..1 while a recorded line is playing (drives her mouth), −1 otherwise
    level: function () { return A.voiceLevel(); },
    // say a line: bubble + talking mouth + speech (or a friendly babble when speech is unavailable)
    say: function (key, hannah, o) {
      o = o || {};
      var set = H.Save.data.settings;
      if (!o.force && G.t - V.last < (o.gap || 2.6)) return false;
      V.last = G.t;
      var lang = set.voice === 'en' ? 'en' : 'zh';
      var text = V.text(key);
      var dur = lang === 'zh' ? .5 + text.replace(/[！？。，…\s]/g, '').length * .25 : .6 + text.length * .065;
      // her recorded voice, when it is there
      var pk = 'voice-' + lang, rec = A.clip(pk, key), live = A.ready && A.ctx.state === 'running';
      if (rec && rec.buf) dur = rec.dur + .1;
      if (hannah) hannah.talk(dur);
      if (set.subtitles && H.UI) H.UI.say(hannah, text, dur + 1.1);
      if (set.voice === 'off' || A.muted()) return true;
      if (live && rec && rec.buf) { V.hush(); A.speak(rec); return true; }
      if (live && ((rec && !rec.failed) || A.packState(pk) === 'loading')) {
        // the recording is still arriving or decoding: give it a moment rather than switch voices
        V.hush();
        var id = V.seq, tries = 0;
        (function wait() {
          if (id !== V.seq) return;
          var r2 = A.clip(pk, key);
          if (r2 && r2.buf) { A.speak(r2); if (hannah) hannah.talk(r2.dur); return; }
          if (++tries > 12 || (r2 && r2.failed) || (!r2 && A.packState(pk) !== 'loading')) { V.device(text, lang); return; }
          setTimeout(wait, 120);
        })();
        return true;
      }
      V.device(text, lang);
      return true;
    },
    // the device's own speech voice, or a friendly babble when there is none
    device: function (text, lang) {
      var s = V.synth(), spoke = false;
      if (s && V.fails < 2 && window.SpeechSynthesisUtterance) {
        try {
          var u = new window.SpeechSynthesisUtterance(text.replace('Hannah', lang === 'zh' ? '汉娜' : 'Hannah'));
          var vc = V.pick(lang);
          if (vc) u.voice = vc;
          u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
          u.pitch = 1.6; u.rate = lang === 'zh' ? .95 : .92; u.volume = .95;
          var started = false;
          u.onstart = function () { started = true; V.works = true; V.fails = 0; };
          u.onerror = function () { if (!started) { V.fails++; V.babble(text, lang); } };
          s.cancel();
          s.speak(u);
          V.cur = u;
          spoke = true;
          if (V.works !== true) {
            // if nothing starts shortly, fall back to babble so she is never silent
            setTimeout(function () { if (!started && V.cur === u) { V.fails++; try { s.cancel(); } catch (e) { /* ok */ } V.babble(text, lang); } }, 900);
          }
        } catch (e) { spoke = false; }
      }
      if (!spoke) V.babble(text, lang);
    },
    // a tiny melodic "puppy talk" made of soft syllables
    babble: function (text, lang) {
      if (!A.ready) return;
      var n = lang === 'zh' ? Math.max(2, text.replace(/[！？。，…\s]/g, '').length) : Math.max(2, Math.round(text.split(/\s+/).length * 1.6));
      n = Math.min(n, 9);
      var q = /[？?]/.test(text), ex = /[！!]/.test(text);
      var seed = 0;
      for (var i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) | 0;
      var rnd = U.rng(seed);
      for (i = 0; i < n; i++) {
        var up = (q && i === n - 1) ? 1.25 : (ex && i === n - 1) ? 1.12 : 1;
        var f = (560 + rnd() * 260) * up;
        A.blip({ delay: i * .15, type: 'triangle', f0: f, fm: f * (1.08 + rnd() * .12), f1: f * (.9 + rnd() * .1), dur: .11, vol: .14, bp: 1150 + rnd() * 500, q: 1.3, att: .015 });
      }
    }
  };
})();
