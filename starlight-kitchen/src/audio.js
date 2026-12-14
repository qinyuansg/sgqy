/* Starlight Kitchen: sound.
   - voices: recorded clips (one sound file per language, cut into lines by an index), never a synthetic browser voice;
   - music: recorded tracks, cross-faded and ducked under speech;
   - effects and the stirring tunes: small toy instruments (marimba, glockenspiel, wood block) built with Web Audio. */
import { rand, irand } from './anim.js';

let ac = null, master = null, sfxBus = null, musicBus = null, voiceBus = null, wet = null, nbuf = null;
let musicOn = true, voiceOn = true, paused = false;
const MUSIC_VOL = .34, DUCK = .3;
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];

function impulse(seconds = 1.5) {
  const n = Math.floor(ac.sampleRate * seconds), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const k = i / n, x = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.6); lp += (x - lp) * (1 - k * .82); d[i] = lp * (i < 400 ? i / 400 : 1); }
  }
  return b;
}

/* must be called from a tap: browsers only start audio on a user gesture */
function unlock() {
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC({ latencyHint: 'interactive' });
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .22;
      master = ac.createGain(); master.gain.value = .95; master.connect(comp); comp.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
      voiceBus = ac.createGain(); voiceBus.gain.value = 1.25; voiceBus.connect(master);
      musicBus = ac.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0; musicBus.connect(master);
      const conv = ac.createConvolver(); conv.buffer = impulse();
      wet = ac.createGain(); wet.gain.value = .2; wet.connect(conv); conv.connect(master);
      sfxBus.connect(wet);
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* optional */ }
    }
    if (ac.state !== 'running' && !paused) ac.resume().catch(() => {});
    if (MUSIC.want) MUSIC.play(MUSIC.want);
    return true;
  } catch (e) { ac = null; return false; }
}

/* ---------- toy instruments ---------- */
function env(g, t0, a, peak, d) { g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + d); }
function osc(type, f, t0, stop, to) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, stop); o.start(t0); o.stop(stop + .05); return o; }
function tone({ f, to = 0, t = 0, d = .2, v = .2, type = 'sine', a = .004, bus = sfxBus }) {
  if (!ac) return; const t0 = ac.currentTime + t, g = ac.createGain(); env(g, t0, a, v, d);
  osc(type, f, t0, t0 + a + d, to).connect(g); g.connect(bus);
}
function noise({ t = 0, d = .1, v = .1, type = 'bandpass', fc = 2000, to = 0, q = 1, a = .003 }) {
  if (!ac) return;
  if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const ch = nbuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  const t0 = ac.currentTime + t, src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = nbuf; src.loop = true; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(fc, t0);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, t0 + d);
  env(g, t0, a, v, d); src.connect(flt); flt.connect(g); g.connect(sfxBus); src.start(t0, Math.random() * .9); src.stop(t0 + d + a + .05);
  return g;
}
/* a wooden bar: the note, plus a quick knock two octaves up */
function marimba(m, t = 0, v = .3) { const f = mf(m); tone({ f, t, d: .42, v }); tone({ f: f * 4, t, d: .07, v: v * .35 }); tone({ f: f * 2, t, d: .16, v: v * .18, type: 'triangle' }); }
/* a little metal bar: bright and long */
function glock(m, t = 0, v = .16, d = 1.1) { const f = mf(m); tone({ f, t, d, v }); tone({ f: f * 2.76, t, d: d * .45, v: v * .35 }); tone({ f: f * 5.4, t, d: d * .18, v: v * .16 }); }
const arp = (notes, step, fn = glock, v = .16, t = 0) => notes.forEach((m, i) => { if (m != null) fn(m, t + i * step, v); });

let sizzleNode = null;
export const SND = {
  unlock, get ready() { return !!ac; }, get time() { return ac ? ac.currentTime : 0; },
  fx: {
    tap() { tone({ f: 1250, to: 820, d: .05, v: .2, type: 'triangle' }); noise({ d: .025, v: .1, fc: 3200, q: 2 }); },
    pop() { tone({ f: 380, to: 1300, d: .09, v: .3 }); },
    plop() { tone({ f: 620, to: 140, d: .2, v: .34 }); noise({ d: .16, v: .12, type: 'lowpass', fc: 1500 }); noise({ t: .05, d: .25, v: .05, fc: 4200, q: .8 }); },
    splash() { noise({ d: .35, v: .14, fc: 2600, to: 900, q: .7 }); tone({ f: 300, to: 110, d: .22, v: .2 }); },
    boing() { tone({ f: 170, to: 460, d: .13, v: .3, type: 'triangle' }); tone({ f: 460, to: 220, t: .12, d: .2, v: .24, type: 'triangle' }); },
    whoosh(v = .14) { noise({ d: .28, v, fc: 500, to: 3600, q: 1.4, a: .04 }); },
    ding(i = 0) { glock(84 + SCALE[i % 8], 0, .2, 1); },
    yes() { marimba(76, 0, .3); marimba(83, .09, .3); glock(88, .18, .14); },
    no() { marimba(64, 0, .26); marimba(60, .13, .26); },
    sparkle() { for (let i = 0; i < 7; i++) glock(91 + SCALE[irand(0, 7)], i * .045, .07, .6); },
    star(i = 0) { glock(79 + SCALE[i % 8], 0, .2); glock(91 + SCALE[i % 8], .07, .12); noise({ d: .3, v: .03, type: 'highpass', fc: 7000 }); },
    step(i) { marimba(72 + SCALE[i], 0, .3); glock(84 + SCALE[i], .08, .14); },
    count(i) { marimba(72 + SCALE[i % 8], 0, .34); glock(84 + SCALE[i % 8], 0, .12); },
    doorbell() { glock(88, 0, .26, 1.4); glock(84, .45, .26, 1.8); },
    fanfare() { arp([72, 76, 79, 84], .09, marimba, .3); arp([84, 88, 91, 96], .09, glock, .12); [72, 76, 79, 84].forEach(m => glock(m, .42, .12, 1.6)); tone({ f: mf(48), t: .42, d: .7, v: .22, type: 'triangle' }); },
    big() { arp([67, 72, 76, 79, null, 76, 79, 84], .1, marimba, .3); arp([79, 84, 88, 91, null, 88, 91, 96], .1, glock, .1); [72, 76, 79, 84, 88].forEach(m => glock(m, .86, .12, 2)); tone({ f: mf(48), t: .86, d: 1, v: .24, type: 'triangle' }); noise({ t: .86, d: .9, v: .05, type: 'highpass', fc: 6500 }); },
    roll(d = 1) { const n = Math.floor(d / .042); for (let i = 0; i < n; i++) noise({ t: i * .042, d: .05, v: .035 + .08 * i / n, fc: 1700 + i * 12, q: 1.3 }); noise({ t: d, d: .6, v: .12, type: 'highpass', fc: 5200 }); tone({ f: 110, to: 60, t: d, d: .3, v: .3 }); },
    lid() { [1180, 1790, 2650, 3310].forEach((f, i) => tone({ f, d: .5 - i * .08, v: .09 - i * .015 })); noise({ d: .04, v: .12, fc: 4000, q: 1 }); },
    rattle() { for (let i = 0; i < 6; i++) { noise({ t: i * .07, d: .05, v: .1, fc: 2400, q: 2 }); tone({ f: 900 + rand(-200, 200), t: i * .07, d: .04, v: .06 }); } },
    nom() { for (let i = 0; i < 3; i++) { tone({ f: 250 - i * 20, to: 140, t: i * .14, d: .08, v: .22, type: 'triangle' }); noise({ t: i * .14, d: .06, v: .08, type: 'lowpass', fc: 900 }); } },
    slurp() { tone({ f: 300, to: 950, d: .26, v: .2 }); noise({ d: .26, v: .07, fc: 900, to: 2800, q: 2 }); },
    hmm() { tone({ f: 330, to: 300, d: .18, v: .2, type: 'triangle' }); tone({ f: 300, to: 470, t: .2, d: .26, v: .2, type: 'triangle' }); },
    robot() { [81, 76, 84].forEach((m, i) => tone({ f: mf(m), t: i * .075, d: .07, v: .1, type: 'triangle' })); },
    whir() { tone({ f: 200, to: 1000, d: .42, v: .08, type: 'triangle' }); noise({ d: .42, v: .05, fc: 500, to: 3200, q: 3 }); },
    poof() { noise({ d: .3, v: .2, type: 'lowpass', fc: 1400, to: 300 }); tone({ f: 200, to: 80, d: .22, v: .2 }); },
    quack() { tone({ f: 520, to: 380, d: .1, v: .2, type: 'sawtooth' }); tone({ f: 500, to: 340, t: .14, d: .12, v: .2, type: 'sawtooth' }); },
    blech() { tone({ f: 220, to: 90, d: .35, v: .26, type: 'sawtooth' }); noise({ d: .3, v: .1, type: 'lowpass', fc: 700 }); },
    bubble() { const f = rand(260, 520); tone({ f, to: f * 1.9, d: .07, v: .1 }); },
    creak() { tone({ f: 90, to: 190, d: .5, v: .14, type: 'sawtooth' }); noise({ d: .5, v: .04, fc: 700, to: 1600, q: 5 }); },
    firework() { noise({ d: .5, v: .08, fc: 900, to: 4500, q: 3, a: .3 }); noise({ t: .55, d: .7, v: .16, type: 'lowpass', fc: 2600, to: 300 }); for (let i = 0; i < 8; i++) glock(88 + SCALE[irand(0, 7)], .6 + i * .05, .05, .5); },
    cheer() { for (let i = 0; i < 14; i++) noise({ t: i * .05, d: .5, v: .035, fc: 1400 + rand(-500, 1500), q: .6, a: .15 }); arp([84, 88, 91, 96, 91, 96], .07, glock, .08); },
    yawn() { tone({ f: 420, to: 210, d: 1, v: .14, type: 'triangle', a: .3 }); },
    lullaby() { arp([79, 76, 72, null, 77, 74, 71, null, 72], .34, glock, .14); },
  },
  /* one note of a nursery tune (a step of the major scale) on the marimba */
  note(step, v = .34) { if (step < 0) return; marimba(72 + SCALE[step], 0, v); glock(84 + SCALE[step], 0, v * .3, .8); },
  sizzle(on) {
    if (!ac) return;
    if (on && !sizzleNode) {
      if (!nbuf) noise({ v: 0, d: .01 });
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = nbuf; src.loop = true; f.type = 'highpass'; f.frequency.value = 4800; g.gain.value = 0; g.gain.linearRampToValueAtTime(.035, ac.currentTime + .5);
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start(); sizzleNode = { src, g };
    } else if (!on && sizzleNode) { const s = sizzleNode; sizzleNode = null; s.g.gain.linearRampToValueAtTime(0, ac.currentTime + .4); s.src.stop(ac.currentTime + .5); }
  },
  setMusic(on) { musicOn = on; if (ac) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL * MUSIC.base : 0, ac.currentTime, .15); if (on && MUSIC.want) MUSIC.play(MUSIC.want); else if (!on) MUSIC.stop(.3); },
  setVoice(on) { voiceOn = on; if (!on) VO.stop(); },
  pause(p) { paused = p; if (!ac) return; if (p) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
};

/* ---------- music: recorded tracks ---------- */
export const MUSIC = {
  files: {}, buffers: {}, loading: {}, cur: null, want: '', dir: '',
  /* files: { name: { file, start, len, beat } }: the loop runs from start for len seconds; beat is the length of a beat */
  setFiles(dir, files) { MUSIC.dir = dir; MUSIC.files = files; },
  async load(name) {
    if (MUSIC.buffers[name] || !ac || !MUSIC.files[name]) return MUSIC.buffers[name];
    if (!MUSIC.loading[name]) MUSIC.loading[name] = fetch(MUSIC.dir + MUSIC.files[name].file).then(r => { if (!r.ok) throw new Error('music ' + r.status); return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => (MUSIC.buffers[name] = buf)).catch(() => { MUSIC.loading[name] = null; return null; });
    return MUSIC.loading[name];
  },
  async play(name, fade = .8) {
    MUSIC.want = name;
    if (!ac || !musicOn) return;
    if (MUSIC.cur && MUSIC.cur.name === name) return;
    const buf = await MUSIC.load(name);
    if (!buf || MUSIC.want !== name || (MUSIC.cur && MUSIC.cur.name === name)) return;
    MUSIC.stop(fade);
    const f = MUSIC.files[name], src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .02;
    const start = Math.min(f.start || 0, buf.duration * .25), len = Math.min(f.len || buf.duration, buf.duration - start);
    src.buffer = buf; src.loop = true; src.loopStart = start; src.loopEnd = start + len;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1, t + fade);
    src.connect(g); g.connect(musicBus); src.start(t, start);
    MUSIC.cur = { name, src, g, t0: t, len, beat: f.beat || 0 };
  },
  /* seconds until the next beat of the music that is playing (null when there is none to follow) */
  toBeat() {
    const c = MUSIC.cur; if (!c || !ac || !c.beat || !musicOn) return null;
    const pos = (ac.currentTime - c.t0) % c.len; if (pos < 0) return null;
    return c.beat - (pos % c.beat);
  },
  stop(fade = .6) {
    const c = MUSIC.cur; MUSIC.cur = null;
    if (!c || !ac) return;
    const t = ac.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(.0001, t + fade);
    try { c.src.stop(t + fade + .05); } catch (e) { /* already stopped */ }
  },
  silence(fade = .6) { MUSIC.want = ''; MUSIC.stop(fade); },
  /* music steps back while somebody is talking (duck) or while the player is making the tune (base) */
  base: 1, ducked: false,
  apply(time = .12) { if (ac && musicOn) musicBus.gain.setTargetAtTime(MUSIC_VOL * MUSIC.base * (MUSIC.ducked ? DUCK : 1), ac.currentTime, time); },
  duck(on) { MUSIC.ducked = on; MUSIC.apply(on ? .1 : .35); },
  setBase(v) { MUSIC.base = v; MUSIC.apply(.3); },
};

/* ---------- voices: one file of clips per language ---------- */
/* do this index and this sound file come from the same build? */
function packFits(idx, buf) {
  const clips = idx && idx.clips; if (!clips) return false;
  let end = 0; for (const id in clips) end = Math.max(end, clips[id].o + clips[id].n);
  if (end !== buf.byteLength || (idx.bytes && idx.bytes !== buf.byteLength)) return false;
  if (idx.adler == null) return true;
  const u = new Uint8Array(buf); let a = 1, b = 0;       // Adler-32, as zlib computes it
  for (let i = 0; i < u.length;) { const stop = Math.min(i + 3800, u.length); for (; i < stop; i++) { a += u[i]; b += a; } a %= 65521; b %= 65521; }
  return (b * 65536 + a) === idx.adler;
}
export const VO = {
  lang: '', index: null, bytes: null, cache: new Map(), cur: null, ducks: 0,
  /* fetch the pack for a language; resolves false if it is not there (the game then shows words only).
     The index and the sound file are two downloads, so after an update a browser may pair an old copy of one with
     a new copy of the other, and every line would then be spoken with the wrong words. So check that the two belong
     together; if they do not, fetch both again past the browser's cache, and if that does not help show words only. */
  async load(lang, base = 'assets/voice/', onProgress) {
    if (VO.lang === lang && VO.index) return true;
    VO.stop(); VO.index = null; VO.bytes = null; VO.cache.clear(); VO.lang = lang;
    for (const fresh of [false, true]) {
      try {
        const opt = fresh ? { cache: 'reload' } : undefined;
        const idx = await fetch(`${base}${lang}.json`, opt).then(r => { if (!r.ok) throw new Error('voice index ' + r.status); return r.json(); });
        const res = await fetch(`${base}${lang}.mp3`, opt); if (!res.ok) throw new Error('voice pack ' + res.status);
        let buf;
        const total = +res.headers.get('content-length') || 0;
        if (res.body && onProgress) {                     // read in pieces, to show how far along the download is
          const reader = res.body.getReader(), parts = []; let got = 0;
          for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (total) onProgress(Math.min(1, got / total)); }
          const out = new Uint8Array(got); let at = 0;
          for (const part of parts) { out.set(part, at); at += part.length; }
          buf = out.buffer;
        } else buf = await res.arrayBuffer();
        if (VO.lang !== lang) return false;
        if (!packFits(idx, buf)) continue;
        VO.index = idx.clips; VO.bytes = buf;
        return true;
      } catch (e) { break; }
    }
    VO.index = null; VO.bytes = null; return false;
  },
  has(id) { return !!(VO.index && VO.index[id]); },
  info(id) { return VO.index ? VO.index[id] : null; },
  decode(id) {
    if (VO.cache.has(id)) return VO.cache.get(id);
    const c = VO.index && VO.index[id];
    if (!c || !ac || !VO.bytes) return Promise.resolve(null);
    const p = new Promise(ok => { try { ac.decodeAudioData(VO.bytes.slice(c.o, c.o + c.n), ok, () => ok(null)); } catch (e) { ok(null); } });
    VO.cache.set(id, p);
    if (VO.cache.size > 60) VO.cache.delete(VO.cache.keys().next().value);
    return p;
  },
  /* get the next few lines ready so that they start on the beat */
  warm(list) { for (const id of list) if (id && VO.has(id)) VO.decode(id); },
  /* start a line. Resolves as it begins with { dur, env, silent }; env is loudness over time (0-9, 20 per second) for mouths */
  async say(id, { interrupt = true, gain = 1 } = {}) {
    const c = VO.index && VO.index[id];
    if (!c || !voiceOn || !ac) return { dur: c ? c.d : 0, env: c ? c.e || '' : '', silent: true, missing: !c };
    const buf = await VO.decode(id);
    if (!buf || !voiceOn) return { dur: c.d, env: c.e || '', silent: true };
    if (interrupt) VO.stop(.06);
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = gain; src.connect(g); g.connect(voiceBus);
    const me = { src, g, id }; VO.cur = me;
    if (VO.ducks++ === 0) MUSIC.duck(true);
    src.onended = () => { if (VO.cur === me) VO.cur = null; if (--VO.ducks <= 0) { VO.ducks = 0; MUSIC.duck(false); } };
    src.start();
    return { dur: buf.duration, env: c.e || '', silent: false };
  },
  stop(fade = .05) {
    const c = VO.cur; VO.cur = null;
    if (!c || !ac) return;
    const t = ac.currentTime; c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(.0001, t + fade);
    try { c.src.stop(t + fade + .02); } catch (e) { /* already stopped */ }
  },
};
