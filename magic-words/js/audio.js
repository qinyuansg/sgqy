/* Rainbow Rose — music box soundtrack, sound effects and the narrator's voice.
   Everything is synthesised with WebAudio, so there are no audio files to load. */

const Sound = (() => {
  let ac = null, master, musicBus, sfxBus, wet;
  let muted = false, timer = null, nextT = 0, beat = 0, mood = 'map';
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
    master.connect(comp); comp.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    // A soft shimmering hall: decaying noise as the impulse response.
    const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const rev = ac.createConvolver(); rev.buffer = ir;
    wet = ac.createGain(); wet.gain.value = 0.32;
    wet.connect(rev); rev.connect(master);
  }

  /* A music-box / celesta note: sine with a bright partial and a quick bell decay. */
  function bell(freq, t, vol = 0.2, dur = 1.2, bus = sfxBus, bright = 0.3) {
    if (!ac) return;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus); g.connect(wet);
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    if (bright > 0) {
      const g2 = ac.createGain();
      g2.gain.setValueAtTime(bright, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.45);
      const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 3.01;
      o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + dur * 0.5);
    }
  }

  function tone(type, f0, f1, t, dur, vol) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(t, dur, vol, f0, f1) {
    if (!ac) return;
    const len = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = b;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus); g.connect(wet); s.start(t);
  }

  /* ---------- the carousel waltz ---------- */
  const BPM = 104, BEAT = 60 / BPM;
  // 16 bars of 3/4. Each chord: bass note + two colour notes.
  const CH = {
    C: [48, 64, 67], Am: [45, 64, 69], F: [41, 65, 69], G: [43, 62, 67],
    Em: [40, 64, 67], Dm: [38, 65, 69], C2: [52, 67, 72]
  };
  const BARS = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'F', 'C', 'G', 'F', 'C2', 'Dm', 'C'];
  // melody: [beat within the 48-beat loop, midi note, length in beats]
  const MEL = [
    [0, 76, 1], [1, 79, 1], [2, 84, 1], [3, 83, 2], [5, 81, 1], [6, 81, 1], [7, 77, 1], [8, 81, 1], [9, 79, 3],
    [12, 76, 1], [13, 79, 1], [14, 84, 1], [15, 86, 2], [17, 83, 1], [18, 84, 1], [19, 81, 1], [20, 77, 1], [21, 79, 2], [23, 74, 1],
    [24, 84, 1], [25, 83, 1], [26, 81, 1], [27, 81, 2], [29, 84, 1], [30, 79, 1], [31, 76, 1], [32, 79, 1], [33, 74, 3],
    [36, 77, 1], [37, 81, 1], [38, 84, 1], [39, 88, 2], [41, 84, 1], [42, 86, 1], [43, 83, 1], [44, 79, 1], [45, 84, 3]
  ];
  const PENTA = [84, 86, 88, 91, 93, 96];

  function schedule() {
    if (!ac) return;
    while (nextT < ac.currentTime + 0.35) {
      const b = beat % 48, bar = (b / 3) | 0, pos = b % 3, ch = CH[BARS[bar]], t = nextT;
      const game = mood === 'game', party = mood === 'party';
      if (pos === 0) bell(midi(ch[0]), t, 0.22, BEAT * 2.6, musicBus, 0.05);
      else { bell(midi(ch[1]), t, 0.06, BEAT * 1.2, musicBus, 0.1); bell(midi(ch[2]), t, 0.06, BEAT * 1.2, musicBus, 0.1); }
      for (const [mb, n, len] of MEL) if (mb === b) bell(midi(n - (game ? 12 : 0)), t, game ? 0.07 : 0.15, BEAT * len * 1.5 + 0.4, musicBus, 0.35);
      if (party) { bell(midi(ch[1] + 12), t + BEAT / 2, 0.05, 0.5, musicBus, 0.2); }
      if (pos === 2 && Math.random() < 0.4) bell(midi(PENTA[(Math.random() * PENTA.length) | 0]), t + BEAT / 2, 0.035, 1.6, musicBus, 0.5);
      nextT += BEAT; beat++;
    }
  }

  function startMusic() {
    if (!ac || timer) return;
    nextT = ac.currentTime + 0.1; beat = 0;
    timer = setInterval(schedule, 90);
  }
  function stopMusic() { clearInterval(timer); timer = null; }

  const now = () => ac ? ac.currentTime : 0;
  const scale = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91];

  return {
    init, startMusic, stopMusic,
    setMood(m) { mood = m; },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.05); },
    duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.2 : 0.5, now(), 0.12); },
    pause() { if (ac && ac.state === 'running') ac.suspend(); },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); },

    tap() { tone('sine', 620, 320, now(), 0.09, 0.25); },
    pop() { tone('sine', 380, 1100, now(), 0.08, 0.3); noise(now(), 0.06, 0.12, 2500, 5000); },
    boing() { tone('triangle', 180, 520, now(), 0.18, 0.25); },
    flip() { noise(now(), 0.09, 0.14, 1200, 3800); },
    whoosh() { noise(now(), 0.4, 0.2, 400, 3200); },
    bubble() { tone('sine', 500 + Math.random() * 300, 1400, now(), 0.1, 0.22); },
    oops() { const t = now(); bell(midi(64), t, 0.18, 0.3, sfxBus, 0.05); bell(midi(60), t + 0.14, 0.18, 0.45, sfxBus, 0.05); },
    yawn() { tone('sine', 520, 180, now(), 0.7, 0.16); },
    coin() { const t = now(); bell(midi(83), t, 0.2, 0.25); bell(midi(88), t + 0.07, 0.22, 0.6); },
    note(i) { bell(midi(scale[i % scale.length]), now(), 0.3, 1.1, sfxBus, 0.4); },
    sparkle() { const t = now(); for (let i = 0; i < 5; i++) bell(midi(PENTA[i] + 12), t + i * 0.05, 0.09, 0.7, sfxBus, 0.5); },
    star() { const t = now(); [79, 84, 88].forEach((n, i) => bell(midi(n), t + i * 0.09, 0.22, 0.9)); },
    win() {
      const t = now();
      [72, 76, 79, 84, 88, 91].forEach((n, i) => bell(midi(n), t + i * 0.085, 0.24, 1.4));
      for (let i = 0; i < 8; i++) bell(midi(PENTA[i % 6] + 12), t + 0.55 + i * 0.045, 0.07, 0.9, sfxBus, 0.5);
    },
    bigWin() {
      const t = now();
      [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) =>
        c.forEach(n => bell(midi(n + 12), t + i * 0.26, 0.2, i === 3 ? 2.4 : 0.6)));
      for (let i = 0; i < 16; i++) bell(midi(PENTA[i % 6] + (i > 7 ? 12 : 0)), t + 1.0 + i * 0.05, 0.07, 1.2, sfxBus, 0.5);
    },
    gliss(up = true) {
      const t = now();
      for (let i = 0; i < 10; i++) bell(midi(scale[up ? i : 9 - i]), t + i * 0.04, 0.1, 0.6, sfxBus, 0.4);
    }
  };
})();

/* The narrator. Uses the device's own voices; every line also shows as a caption,
   so the game still works (with a grown-up reading aloud) when no voice exists. */
const Voice = (() => {
  const synth = window.speechSynthesis || null;
  let voice = null, token = 0;
  const WANT = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Google UK English Female', 'Google US English',
    'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Sonia', 'Microsoft Zira', 'Victoria', 'Fiona'];

  function pick() {
    if (!synth) return;
    const vs = synth.getVoices().filter(v => /^en/i.test(v.lang));
    if (!vs.length) return;
    for (const name of WANT) { const v = vs.find(x => x.name.indexOf(name) >= 0); if (v) { voice = v; return; } }
    voice = vs.find(v => /female/i.test(v.name)) || vs[0];
  }
  if (synth) { pick(); try { synth.addEventListener('voiceschanged', pick); } catch (e) { } }

  function stop() { token++; if (synth) try { synth.cancel(); } catch (e) { } Sound.duck(false); }

  /* Speaks and resolves when the line has finished (or would have). */
  function say(text, { rate = 0.92, pitch = 1.25, hold = true } = {}) {
    const my = ++token, fast = window.FAST === true ? 0.02 : (window.FAST || 1);
    const est = (Math.max(700, text.length * 78) / rate + 250) * fast;
    return new Promise(res => {
      let done = false;
      const finish = () => { if (done) return; done = true; if (my === token) Sound.duck(false); res(); };
      let spoke = false;
      if (synth && !window.FAST) {
        try {
          synth.cancel();
          const u = new SpeechSynthesisUtterance(text);
          if (!voice) pick();
          if (voice) u.voice = voice;
          u.lang = (voice && voice.lang) || 'en-US';
          u.rate = rate; u.pitch = pitch; u.volume = 1;
          u.onend = finish; u.onerror = finish;
          Sound.duck(true);
          synth.speak(u); spoke = true;
        } catch (e) { }
      }
      // Without a voice, wait about as long as reading the caption takes.
      setTimeout(finish, spoke ? est * 2 + 2500 : (hold ? est : 0));
    });
  }

  return { say, stop, unlock() { if (synth) try { synth.resume(); } catch (e) { } } };
})();
