/* Starlight Kitchen: sound. Everything is synthesised with Web Audio: effects, two chiptune loops, and spoken hints. */
'use strict';
const SND = (() => {
  const MUSIC_VOL = .5;
  let ac = null, musicBus = null, sfxBus = null, nbuf = null;
  let musicOn = true, song = null, wanted = '', stepI = 0, nextT = 0, timer = 0, beatFn = null;

  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => 12 * (+s[s.length - 1] + 1) + NOTE[s[0]] + (s[1] === '#' ? 1 : 0);

  /* must be called from a tap: browsers only start audio on a user gesture */
  function unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ac = new AC();
        const master = ac.createGain(), soft = ac.createBiquadFilter(), comp = ac.createDynamicsCompressor();
        master.gain.value = .9; soft.type = 'lowpass'; soft.frequency.value = 7500;
        master.connect(soft); soft.connect(comp); comp.connect(ac.destination);
        musicBus = ac.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0; musicBus.connect(master);
        sfxBus = ac.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* optional */ }
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
      if (wanted && !song) startSong(wanted);
      return true;
    } catch (e) { ac = null; return false; }
  }

  function tone(o) {
    if (!ac) return;
    const { f, t = 0, d = .12, type = 'square', v = .1, to = 0, a = .005, r = .08, bus = sfxBus, vib = 0 } = o;
    const t0 = ac.currentTime + t, osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + d);
    if (vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = vib; lg.gain.value = f * .06;
      l.connect(lg); lg.connect(osc.frequency);
      l.start(t0); l.stop(t0 + d + r + .05);
    }
    g.gain.setValueAtTime(.0001, t0);
    g.gain.linearRampToValueAtTime(v, t0 + a);
    g.gain.setValueAtTime(v, t0 + Math.max(a, d));
    g.gain.exponentialRampToValueAtTime(.0001, t0 + d + r);
    osc.connect(g); g.connect(bus);
    osc.start(t0); osc.stop(t0 + d + r + .03);
  }

  function noise(o) {
    if (!ac) return;
    const { t = 0, d = .1, v = .1, type = 'lowpass', fc = 2000, to = 0, q = .8, bus = sfxBus } = o;
    if (!nbuf) {
      nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const ch = nbuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const t0 = ac.currentTime + t, src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = nbuf; src.loop = true;
    flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(fc, t0);
    if (to) flt.frequency.exponentialRampToValueAtTime(to, t0 + d);
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    src.connect(flt); flt.connect(g); g.connect(bus);
    src.start(t0, Math.random() * .9); src.stop(t0 + d + .03);
  }

  const seq = (notes, step, o = {}) => notes.forEach((m, i) => {
    if (m != null) tone({ f: mf(m), t: (o.t || 0) + i * step, d: o.d || step * .9, type: o.type || 'square', v: o.v || .09, r: o.r || .06 });
  });
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

  const fx = {
    tap() { tone({ f: 880, to: 620, d: .05, type: 'triangle', v: .22 }); },
    pop() { tone({ f: 420, to: 1250, d: .07, type: 'sine', v: .3, r: .04 }); },
    plop() { tone({ f: 640, to: 150, d: .16, type: 'sine', v: .32 }); noise({ d: .14, v: .1, fc: 1600 }); },
    boing() {
      tone({ f: 190, to: 430, d: .11, type: 'triangle', v: .28, r: .02 });
      tone({ f: 430, to: 210, t: .11, d: .17, type: 'triangle', v: .24 });
    },
    ding(i = 0) {
      const f = mf(72 + PENTA[i % 8]);
      tone({ f, d: .08, type: 'triangle', v: .26 });
      tone({ f: f * 2, t: .06, d: .1, type: 'sine', v: .2, r: .3 });
    },
    sparkle() {
      for (let i = 0; i < 6; i++) tone({ f: mf(84 + PENTA[(Math.random() * 6) | 0]), t: i * .05, d: .04, type: 'sine', v: .13, r: .15 });
    },
    /* the five steps climb a scale: do re mi fa so */
    step(i) {
      const m = [72, 74, 76, 77, 79][i];
      tone({ f: mf(m), d: .12, type: 'square', v: .09, r: .12 });
      tone({ f: mf(m + 12), t: .09, d: .1, type: 'triangle', v: .18, r: .25 });
    },
    fanfare() {
      seq([72, 76, 79, 84], .085, { v: .1 });
      [72, 76, 79].forEach(m => tone({ f: mf(m + 12), t: .36, d: .3, type: 'triangle', v: .14, r: .4 }));
      tone({ f: mf(48), t: .36, d: .35, type: 'triangle', v: .25, r: .3 });
    },
    big() {
      seq([67, 72, 76, 79, null, 76, 79], .11, { v: .1 });
      [72, 76, 79, 84].forEach(m => tone({ f: mf(m), t: .78, d: .5, type: 'triangle', v: .15, r: .6 }));
      tone({ f: mf(48), t: .78, d: .6, type: 'triangle', v: .28, r: .4 });
      noise({ t: .78, d: .5, v: .07, type: 'highpass', fc: 6000 });
    },
    roll(d = 1) {
      const n = Math.floor(d / .045);
      for (let i = 0; i < n; i++) noise({ t: i * .045, d: .04, v: .04 + .07 * i / n, type: 'bandpass', fc: 1900, q: 1.2 });
      noise({ t: d, d: .45, v: .12, type: 'highpass', fc: 5500 });
    },
    bell() {
      [[76, 0, .5], [72, .42, .8]].forEach(([m, t, r]) => {
        tone({ f: mf(m), t, d: .05, type: 'sine', v: .3, r });
        tone({ f: mf(m) * 2.76, t, d: .03, type: 'sine', v: .07, r: r * .5 });
      });
    },
    rumble() {
      tone({ f: 150, to: 95, d: .32, type: 'sawtooth', v: .1, vib: 13 });
      tone({ f: 120, to: 170, t: .34, d: .28, type: 'sawtooth', v: .09, vib: 15 });
    },
    nom() {
      for (let i = 0; i < 3; i++) {
        tone({ f: 260 - i * 18, to: 150, t: i * .13, d: .07, type: 'square', v: .09, r: .03 });
        noise({ t: i * .13, d: .05, v: .06, fc: 900 });
      }
    },
    slurp() { tone({ f: 320, to: 980, d: .22, type: 'sine', v: .2 }); noise({ d: .22, v: .06, type: 'bandpass', fc: 900, to: 2600, q: 2 }); },
    hmm() { tone({ f: 330, to: 300, d: .16, type: 'triangle', v: .2 }); tone({ f: 300, to: 470, t: .18, d: .24, type: 'triangle', v: .2 }); },
    giggle() { [88, 91, 88, 91, 86].forEach((m, i) => tone({ f: mf(m), t: i * .075, d: .05, type: 'triangle', v: .2, r: .04 })); },
    talk(base = 72, n = 5) {
      for (let i = 0; i < n; i++) tone({ f: mf(base + [0, 3, 5, 7, 2, 4][(Math.random() * 6) | 0]), t: i * .075, d: .05, type: 'square', v: .06, r: .03 });
    },
    robot() { [81, 76, 84].forEach((m, i) => tone({ f: mf(m), t: i * .08, d: .06, type: 'square', v: .07, r: .02 })); },
    whir() { tone({ f: 180, to: 950, d: .4, type: 'sawtooth', v: .07, vib: 28 }); noise({ d: .4, v: .04, type: 'bandpass', fc: 500, to: 3000, q: 3 }); },
    whoosh() { noise({ d: .22, v: .12, type: 'bandpass', fc: 500, to: 3200, q: 1.5 }); },
    quack() {
      tone({ f: 620, to: 400, d: .1, type: 'sawtooth', v: .12, r: .03 });
      tone({ f: 580, to: 360, t: .15, d: .12, type: 'sawtooth', v: .12, r: .04 });
    },
    poof() { noise({ d: .3, v: .16, fc: 2400, to: 500 }); tone({ f: 300, to: 900, d: .18, type: 'sine', v: .18 }); },
    stamp() { tone({ f: 170, to: 70, d: .1, type: 'sine', v: .4 }); noise({ d: .06, v: .14, fc: 3000 }); },
    note(m, type = 'square') {
      tone({ f: mf(m), d: .14, type, v: type === 'square' ? .1 : .22, r: .2 });
      tone({ f: mf(m + 12), d: .08, type: 'sine', v: .08, r: .2 });
    },
    tune(notes, step = .11, type = 'triangle') { seq(notes, step, { type, v: type === 'square' ? .1 : .2, r: .18 }); },
    drum(i) {
      if (i % 2 === 0) tone({ f: 150, to: 50, d: .12, type: 'sine', v: .5 });
      else noise({ d: .12, v: .18, type: 'bandpass', fc: 1800, q: .8 });
    },
    cheer() { noise({ d: .7, v: .07, type: 'bandpass', fc: 1200, to: 2600, q: .6 }); seq([84, 88, 91, 96], .06, { type: 'triangle', v: .12, t: .05 }); },
  };

  /* ---------- music: eight steps to the bar, lead + bass + chords + a little percussion ---------- */
  const SONGS = {
    kitchen: {
      bpm: 104, feel: 'soft', bars: ['C', 'Am', 'F', 'G', 'C', 'Am', ['F', 'G'], 'C'],
      lead: `E5 G5 . E5 G5 . C6 . | A5 - G5 . E5 . . . | C5 D5 . C5 D5 . A5 . | G5 - E5 . D5 . . . |
             E5 G5 . E5 G5 . C6 . | D6 - C6 . A5 . . . | C6 A5 . G5 . E5 D5 . | C5 - . E5 C5 . . .`,
    },
    party: {
      bpm: 132, feel: 'party', bars: ['C', 'F', 'G', 'C', 'C', 'F', 'G', 'C'],
      lead: `C5 E5 G5 C6 . G5 E5 . | A5 . F5 . A5 C6 . . | B5 . G5 . D6 . B5 . | C6 . G5 E5 C5 . . . |
             E5 G5 C6 E6 . C6 G5 . | F5 A5 C6 . A5 F5 . . | G5 B5 D6 . B5 G5 . . | C6 . C6 . C6 - . .`,
    },
  };
  const CHORD = { C: { b: [48, 55], c: [64, 67] }, Am: { b: [45, 52], c: [60, 64] }, F: { b: [41, 48], c: [57, 60] }, G: { b: [43, 50], c: [59, 62] } };

  function startSong(name) {
    const s = SONGS[name], tok = s.lead.split(/[\s|]+/).filter(Boolean), lead = [];
    tok.forEach((t, i) => {
      if (t === '.' || t === '-') { lead.push(null); return; }
      let len = 1;
      while (tok[i + len] === '-') len++;
      lead.push({ m: midi(t), len });
    });
    song = { name, spb: 60 / s.bpm / 2, len: tok.length, lead, bars: s.bars, feel: s.feel };
    stepI = 0; nextT = ac.currentTime + .1;
    if (!timer) timer = setInterval(tick, 40);
  }

  function schedule(i, at) {
    const dt = at - ac.currentTime, s = song, st = i % 8, bus = musicBus;
    const bar = s.bars[(i >> 3) % s.bars.length], ch = CHORD[Array.isArray(bar) ? bar[st < 4 ? 0 : 1] : bar];
    const L = s.lead[i];
    if (L) tone({ f: mf(L.m), t: dt, d: s.spb * L.len * .8, type: 'square', v: .045, r: .08, bus });
    if (s.feel === 'soft') {
      if (st % 2 === 0) tone({ f: mf(ch.b[(st >> 1) % 2]), t: dt, d: s.spb * .9, type: 'triangle', v: .2, r: .1, bus });
      else ch.c.forEach(m => tone({ f: mf(m), t: dt, d: s.spb * .45, type: 'triangle', v: .06, r: .05, bus }));
      if (st === 2 || st === 6) noise({ t: dt, d: .03, v: .03, type: 'highpass', fc: 7000, bus });
    } else {
      tone({ f: mf(ch.b[0] + (st % 2 ? 12 : 0)), t: dt, d: s.spb * .8, type: 'triangle', v: .2, r: .05, bus });
      if (st % 2 === 0) tone({ f: 140, to: 48, t: dt, d: .1, type: 'sine', v: .32, bus });
      if (st === 2 || st === 6) noise({ t: dt, d: .1, v: .09, type: 'bandpass', fc: 1900, q: .7, bus });
      if (st % 2 === 1) {
        noise({ t: dt, d: .03, v: .035, type: 'highpass', fc: 7000, bus });
        ch.c.forEach(m => tone({ f: mf(m + 12), t: dt, d: s.spb * .4, type: 'square', v: .02, r: .04, bus }));
      }
    }
    if (st % 2 === 0 && beatFn) {
      const b = i >> 1;
      setTimeout(() => { if (beatFn) beatFn(b); }, Math.max(0, dt * 1000));
    }
  }

  function tick() {
    if (!ac || !song || ac.state !== 'running') return;
    if (nextT < ac.currentTime - .25) nextT = ac.currentTime + .05;     // tab was asleep: skip ahead, don't catch up
    while (nextT < ac.currentTime + .2) {
      schedule(stepI, nextT);
      nextT += song.spb;
      stepI = (stepI + 1) % song.len;
    }
  }

  function play(name) {
    if (wanted === name && song) return;
    wanted = name;
    if (ac) startSong(name);
  }
  function setMusic(on) {
    musicOn = on;
    if (musicBus) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ac.currentTime, .05);
  }
  function duck(on) {
    if (musicBus && musicOn) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL * .35 : MUSIC_VOL, ac.currentTime, .12);
  }

  /* quiet while the page is in the background; a later tap calls unlock() and wakes it again where a gesture is needed */
  function pause(hidden) {
    if (!ac) return;
    try { (hidden ? ac.suspend() : ac.resume()).catch(() => {}); } catch (e) { /* context is closing */ }
  }

  return { unlock, fx, play, setMusic, duck, pause, onBeat(fn) { beatFn = fn; }, get ready() { return !!ac; } };
})();

/* spoken hints through the device's own voices; the captions carry the same words when no voice exists */
const VOICE = (() => {
  const ok = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  let on = true, voices = [], pending = 0;
  const load = () => { try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; } };
  if (ok) {
    load();
    try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { /* older engines */ }
  }
  const PREF = {
    en: [/samantha/i, /google us english/i, /aria|jenny|zira/i, /karen|moira|tessa/i],
    zh: [/ting-?ting|婷婷/i, /普通话|mandarin/i, /xiaoxiao|晓晓|huihui/i, /mei-?jia|美佳/i],
  };
  function choose(lang) {
    const pool = voices.filter(v => (lang === 'zh' ? /^zh/i : /^en/i).test(v.lang) && !/HK|yue|cantonese/i.test(v.lang + ' ' + v.name));
    for (const re of PREF[lang]) { const v = pool.find(x => re.test(x.name)); if (v) return v; }
    return pool.find(v => (lang === 'zh' ? /CN|Hans/i : /US/i).test(v.lang)) || pool[0] || null;
  }
  function say(text, lang, queue) {
    if (!ok || !on || !text) return;
    try {
      const synth = window.speechSynthesis;
      if (!queue) { synth.cancel(); clearTimeout(pending); }
      const u = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
      u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
      u.rate = .92; u.pitch = 1.25; u.volume = 1;
      const v = choose(lang);
      if (v) u.voice = v;
      u.onstart = () => SND.duck(true);
      u.onend = u.onerror = () => SND.duck(false);
      const go = () => { try { synth.speak(u); } catch (e) { /* refused */ } };
      if (queue) go(); else pending = setTimeout(go, 60);       // some engines drop a speak() that follows cancel() at once
    } catch (e) { /* speech is optional */ }
  }
  return {
    ok, say,
    set(v) { on = !!v; if (!on && ok) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } SND.duck(false); } },
    get on() { return on; },
  };
})();
