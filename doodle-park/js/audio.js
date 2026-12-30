// All music and effects are synthesised; only the spoken words are files.
import { save } from './save.js';
let C, master, mus, sfx, vox, comp, noise; const buf = {}; const N = 22050;
export const now = () => C ? C.currentTime : performance.now() / 1000;
export function unlock() {
  if (!C) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A(); comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(C.destination);
    master = C.createGain(); master.connect(comp); mus = C.createGain(); sfx = C.createGain(); vox = C.createGain(); mus.connect(master); sfx.connect(master); vox.connect(master); applyVolumes(); bake();
  }
  if (C.state !== 'running') C.resume().catch(() => { });
}
// Three separate volumes, 0 (off) to 3, plus one switch for everything.
const MUS = [0, .13, .24, .36], SFX = [0, .2, .38, .58], VOX = [0, .55, .85, 1.2]; const mv = () => MUS[save.vol.music] ?? .24;
export function applyVolumes() { if (!C) return; master.gain.value = save.sound ? 1 : 0; mus.gain.cancelScheduledValues(0); mus.gain.value = mv(); sfx.gain.value = SFX[save.vol.sfx] ?? .38; vox.gain.value = VOX[save.vol.voice] ?? .85; }
export const audible = () => !!C && C.state === 'running' && save.sound && save.vol.voice > 0;
function mk(len, f) { const n = N * len | 0, b = C.createBuffer(1, n, N), d = b.getChannelData(0); f(d, n); return b; }
function bake() {
  const s = Math.sin, e = Math.exp, P = 6.28318;
  const tone = (len, f) => mk(len, (d, n) => { for (let i = 0; i < n; i++) { const t = i / N; d[i] = f(t) * Math.min(1, t * 400) * Math.min(1, (len - t) * 60); } });
  const F = 261.63;
  buf.marimba = tone(.9, t => .8 * s(P * F * t) * e(-t * 6) + .35 * s(P * F * 4 * t) * e(-t * 16) + .12 * s(P * F * 9.2 * t) * e(-t * 34));
  buf.bell = tone(1.6, t => .5 * s(P * F * 2 * t) * e(-t * 3) + .3 * s(P * F * 5.4 * t) * e(-t * 5) + .16 * s(P * F * 8.9 * t) * e(-t * 9));
  buf.whistle = tone(1.0, t => .5 * s(P * F * 2 * t + 1.4 * s(P * 5.5 * t) * Math.min(1, t * 3)) * e(-t * 1.6) + .03 * (Math.random() - .5));
  buf.kazoo = tone(.8, t => { const v = P * F * t + .5 * s(P * 6 * t); return .28 * (s(v) + .6 * s(2 * v) + .5 * s(3 * v) + .4 * s(4 * v) + .25 * s(5 * v)) * e(-t * 2.4); });
  buf.bass = tone(.7, t => (.8 * s(P * F / 4 * t) + .35 * s(P * F / 2 * t) * e(-t * 8)) * e(-t * 4.5));
  buf.uke = mk(1.2, (d, n) => { const L = N / F | 0, k = new Float32Array(L).map(() => Math.random() * 2 - 1); let p = 0; for (let i = 0; i < n; i++) { const a = k[p], b = k[(p + 1) % L]; k[p] = (a + b) * .4975; d[i] = a * .55 * e(-i / N * 2.2); p = (p + 1) % L; } });
  buf.kick = tone(.32, t => s(P * (46 * t + 26 * (1 - e(-t * 24)) / 5)) * e(-t * 11));
  buf.tom = tone(.5, t => s(P * (88 * t + 9 * (1 - e(-t * 18)))) * e(-t * 8) + .1 * (Math.random() - .5) * e(-t * 40));
  buf.clap = tone(.2, t => (Math.random() * 2 - 1) * (e(-t * 26) * .6 + (t < .03 ? .4 * Math.abs(s(P * 90 * t)) : 0)));
  buf.shake = tone(.09, t => (Math.random() * 2 - 1) * e(-Math.abs(t - .03) * 70) * .35);
  noise = mk(1.5, (d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
}
function play(b, at, rate = 1, vol = 1, out = sfx, pan = 0) { if (!C || !b) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(out); } else g.connect(out); s.start(Math.max(C.currentTime, at || 0)); return s; }
const st = n => 2 ** (n / 12);
function sweep(type, f0, f1, len, vol, at = 0, q) { if (!C) return; const t = C.currentTime + at, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); let n = o; if (q) { const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = q; f.Q.value = 3; o.connect(f); n = f; } n.connect(g); g.connect(sfx); o.start(t); o.stop(t + len + .02); }
function whoosh(f0, f1, len, vol, pan = 0, at = 0) { if (!C) return; const t = C.currentTime + at, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + len * .6); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(sfx); } else g.connect(sfx); s.start(t, Math.random()); s.stop(t + len + .05); }
const T = () => C ? C.currentTime : 0;
export const fx = {
  tap: () => play(buf.marimba, 0, st(12), .5), pop: () => { sweep('sine', 300, 900, .09, .5); }, big: () => { play(buf.kick, 0, 1.2, .9); sweep('sine', 200, 700, .16, .4); },
  swing: (pan) => whoosh(500, 1800, .28, .5, pan), slash: pan => { whoosh(900, 4200, .2, .85, pan); play(buf.bell, 0, st(19), .12); }, drop: pan => { play(buf.kick, 0, .8, 1, sfx, pan); whoosh(400, 160, .25, .8, pan); },
  cut: () => { sweep('square', 520, 130, .16, .18); whoosh(1800, 700, .12, .7); play(buf.tom, 0, 1.3, .8); sweep('sine', 260, 760, .12, .5, .09); },
  star: n => { play(buf.bell, 0, st([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)] - 5), .4); play(buf.marimba, 0, st([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)] + 7), .35); },
  near: () => { whoosh(700, 2600, .2, .5); sweep('triangle', 700, 1500, .12, .18); },
  right: () => [0, 4, 7, 12].forEach((n, i) => { play(buf.marimba, T() + i * .07, st(n + 5), .7); play(buf.bell, T() + i * .07, st(n + 5), .25); }), wrong: () => { sweep('triangle', 330, 240, .22, .3); sweep('triangle', 250, 190, .3, .3, .16); },
  glue: () => { for (let i = 0; i < 7; i++) sweep('sine', 300 + i * 130, 420 + i * 150, .07, .3, i * .045); },
  fanfare: () => [[0, 0], [4, .13], [7, .26], [12, .42], [7, .6], [12, .74], [16, .74]].forEach(([n, d]) => { play(buf.kazoo, T() + d, st(n), .5); play(buf.bell, T() + d, st(n), .4); play(buf.marimba, T() + d, st(n + 12), .5); }),
  count: n => { play(buf.marimba, 0, st(n ? 5 : 12), .9); play(buf.bell, 0, st(n ? 5 : 17), .3); }, charge: k => { play(buf.marimba, 0, st(Math.round(k * 19)), .8); sweep('triangle', 240 + k * 500, 480 + k * 900, .1, .22); play(buf.kick, 0, 1.1, .5); },
  boom: () => { play(buf.kick, 0, .6, 1.2); whoosh(2400, 200, .9, 1); for (let i = 0; i < 12; i++) play(buf.bell, T() + .1 + i * .06, st([0, 4, 7, 12, 16, 19][i % 6] + Math.floor(i / 6) * 12 - 2), .22); },
  ooh: (k = 1) => { for (let i = 0; i < 3; i++) { sweep('sawtooth', 280 * k, 520 * k, .11, .34, i * .17, 700 * k); sweep('sawtooth', 520 * k, 300 * k, .07, .24, i * .17 + .09, 1000 * k); } },
  roll: () => { for (let i = 0; i < 14; i++) play(buf.tom, T() + i * .075, 1 + i * .012, .18 + i * .035); }, dun: i => { play(buf.tom, 0, 1 - i * .06, 1); play(buf.bass, 0, st(-i), 1); },
  siren: () => { for (let i = 0; i < 4; i++) { sweep('square', 660, 662, .16, .07, i * .34); sweep('square', 880, 882, .16, .07, i * .34 + .17); } }, choo: () => { for (let i = 0; i < 4; i++) whoosh(900, 700, .09, .6, 0, i * .13); sweep('sawtooth', 415, 410, .5, .1, .55, 800); sweep('sawtooth', 520, 515, .5, .1, .55, 1000); }, splat: () => { sweep('sine', 240, 60, .16, .6); whoosh(1400, 300, .14, .7); },
  hush: () => { play(buf.marimba, 0, st(3), .3); play(buf.marimba, T() + .12, st(0), .28); }, chime: n => play(buf.bell, 0, st([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][n % 12]), .34), key: n => { play(buf.marimba, 0, st([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][n % 12] + 5), .8); play(buf.bell, 0, st([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][n % 12] + 5), .16); }, brake: () => whoosh(700, 260, .3, .3), breeze: up => whoosh(up ? 260 : 620, up ? 620 : 220, 3.2, .16),
  slide: () => sweep('sine', 1200, 240, .7, .25), up: () => sweep('sine', 260, 1200, .4, .25), boing: () => { sweep('sine', 180, 480, .1, .5); sweep('sine', 480, 220, .18, .4, .1); }, twinkle: () => { for (let i = 0; i < 6; i++) play(buf.bell, T() + i * .05, st([12, 16, 19, 24, 28, 31][i] - 7), .16); }, wood: () => play(buf.marimba, 0, st(-7), .7),
};
// ---- Voice clips ----
const vb = {}, vq = {}; let cur = null, until = 0;
export function prime(...ks) { ks.flat().forEach(loadV); }
function loadV(k) { if (!C || vb[k]) return Promise.resolve(vb[k]); return vq[k] ||= fetch(`assets/voice/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((y, n) => C.decodeAudioData(a, y, n))).then(b => vb[k] = b).catch(() => { delete vq[k]; return null; }); }
export const speaking = () => now() < until;
export function hushVoice() { token++; if (cur) { try { cur.stop(); } catch { } cur = null; } until = 0; if (C) { mus.gain.cancelScheduledValues(0); mus.gain.setTargetAtTime(mv(), C.currentTime, .2); } }
// pri 2 interrupts, 1 waits politely, 0 is skipped when someone is talking. Resolves to the seconds until the words end.
export async function say(k, pri = 1, vol = 1) { if (Array.isArray(k)) k = k[Math.random() * k.length | 0]; if (!audible()) return 0; if (pri === 0 && speaking()) return 0; if (pri === 2) token++; const my = token, b = await loadV(k); if (!b || my !== token) return 0; if (pri === 0 && speaking()) return 0; let at = C.currentTime; if (pri === 1 && until > at) at = Math.min(until + .08, at + 2.5); if (pri === 2 && cur) { try { cur.stop(); } catch { } } cur = play(b, at, 1, vol, vox); until = at + b.duration; if (save.vol.music) { mus.gain.cancelScheduledValues(0); mus.gain.setTargetAtTime(mv() * .4, at, .06); mus.gain.setTargetAtTime(mv(), until, .25); } return b.duration + at - C.currentTime; }
let token = 0; const naps = [], nap = s => new Promise(r => naps.push({ t: s, r }));
/** The game's own clock drives every wait between words, so a pause holds the story too. Call once per frame. */
export function advance(dt) { for (let i = naps.length - 1; i >= 0; i--) if ((naps[i].t -= dt) <= 0) naps.splice(i, 1)[0].r(); }
/** Several clips one after another. A newer talk() or say(…, 2) replaces it. Without sound it still takes `still` seconds per clip, so pictures keep their pace. */
export async function talk(keys, still = 1.1) { const my = ++token; if (cur) { try { cur.stop(); } catch { } } until = 0; for (const k of keys) { if (my !== token) return false; if (typeof k === 'number') { await nap(k); continue; } let d = 0; if (audible()) { const b = await loadV(k); if (my !== token) return false; if (b) { cur = play(b, C.currentTime, 1, 1, vox); d = b.duration; until = C.currentTime + d; if (save.vol.music) { mus.gain.cancelScheduledValues(0); mus.gain.setTargetAtTime(mv() * .4, C.currentTime, .06); mus.gain.setTargetAtTime(mv(), until, .25); } } } if (d) { while (my === token && C.currentTime < until + .1) await nap(.01); } else await nap(still); } return my === token; }
// ---- Music: a tiny toy band. Notes are scale degrees; layers join as the run heats up. ----
const MAJ = [0, 2, 4, 5, 7, 9, 11], deg = (d, k) => k + MAJ[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const SONG = {
  park: { bpm: 104, lead: 'whistle', prog: [0, 5, 3, 4], mel: '4.2.0.2.4.4.4...3.1.-.1.3.3.3...|2.4.5.4.2.0.1.2.4...2...-.......', swing: .1 },
  a: { bpm: 122, lead: 'marimba', prog: [0, 4, 5, 3], mel: '0.2.4.7.6.4.2.4.5.4.2.1.2...-...|0.2.4.7.8.7.6.4.5.6.7.4.7...-...' },
  b: { bpm: 126, lead: 'kazoo', prog: [0, 3, 0, 4], mel: '4.4.5.4.2...0...3.3.4.3.1...-...|4.4.5.4.7...4...6.5.4.1.0...-...' },
  c: { bpm: 118, lead: 'bell', prog: [5, 3, 0, 4], mel: '2...4...7...6.5.4...2...4.......|5...7...9...8.7.6...4...7.......' },
  d: { bpm: 130, lead: 'marimba', prog: [0, 5, 1, 4], mel: '7.4.2.4.7.4.2.4.8.5.3.5.8.5.3.5.|9.7.4.7.9.7.4.7.8.6.4.6.7...-...' },
};
export const have = k => !!vb[k];
let song = null, step = 0, nextT = 0, key = 0, heat = 0, timer = 0, spb = .125;
export function music(name, k = 0) { if (!C) return; song = name ? SONG[name] : null; key = k; step = 0; if (song) { spb = 60 / song.bpm / 4; song.m ||= song.mel.replace('|', ''); } nextT = C.currentTime + .08; clearInterval(timer); if (song) timer = setInterval(tick, 40); }
export const setHeat = h => { heat = h; };
export const beatLen = () => spb * 4;
// Seconds from now until the first beat that is at least `min` away: hazards land on the drum.
export function toBeat(min) { if (!song || !C || C.state !== 'running') return min; const b = spb * 4, into = step * spb - (nextT - C.currentTime), target = Math.ceil((into + min) / b) * b; return target - into; }
function tick() {
  if (!C || !song || C.state !== 'running') return; if (nextT < C.currentTime - .3) nextT = C.currentTime + .05;
  while (nextT < C.currentTime + .16) {
    const s = step % 64, bar = Math.floor(s / 16) % 4, q = s % 16, root = song.prog[bar], t = nextT + (song.swing && q % 2 ? spb * song.swing : 0), H = heat;
    const ch = song.m[(s) % song.m.length]; if (ch !== '.' && ch !== '-') { const d = +ch; play(buf[song.lead], t, st(deg(d, key) + (song.lead === 'bell' || song.lead === 'whistle' ? 0 : 12)), song.lead === 'kazoo' ? .34 : .5, mus); if (H > 1) play(buf.bell, t, st(deg(d, key) + 12), .14, mus); }
    if (q % 4 === 0) play(buf.bass, t, st(deg(root + (q === 8 ? 4 : 0), key)), .85, mus); else if (H > 1 && q % 2 === 0) play(buf.bass, t, st(deg(root, key)), .5, mus);
    if (q % 8 === 4 || q % 8 === 6 || q === 0) for (const n of [0, 2, 4]) play(buf.uke, t + n * .008, st(deg(root + n, key)), .24, mus);
    if (H > 0 || song === SONG.park) { if (q % 8 === 0) play(buf.kick, t, 1, H ? .8 : .4, mus); if (q % 8 === 4 && H) play(buf.clap, t, 1, .4, mus); if (q % 2 === 0) play(buf.shake, t, 1, .5, mus); }
    if (H > 1) { if (q % 4 === 0) play(buf.kick, t, 1.05, .8, mus); if (q % 4 === 2) play(buf.tom, t, 1.4, .35, mus); if (q === 14 || q === 15 || q === 11) play(buf.tom, t, 1.1, .5, mus); play(buf.shake, t, 1.2, .5, mus); }
    step++; nextT += spb;
  }
}
export function suspend(on) { if (!C) return; if (on) C.suspend().catch(() => { }); else C.resume().catch(() => { }); }
