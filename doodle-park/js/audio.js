// All music and effects are synthesised; only the spoken words are files.
import { save, calm } from './save.js';
let C, master, mus, sfx, vox, air, dip, ear, lim, cap, noise, hiss; const buf = {}; const N = 22050;
export const now = () => C ? C.currentTime : performance.now() / 1000;
export function unlock() {
  if (!C) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    // The words are the guide for a child who cannot read: an iPhone plays them even with the switch at its side on silent, like a film. Volume keys and the switches on the page for parents still work.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    C = new A(); setInterval(wake, 2000); lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.knee.value = 8; lim.attack.value = .004; lim.release.value = .16;
    // The last stage rounds off the rare peak that slips past the limiter, so that a small loudspeaker never crackles.
    cap = C.createWaveShaper(); cap.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return a < .75 ? x : Math.sign(x) * (.75 + .22 * Math.tanh((a - .75) / .22)); }); lim.connect(cap); cap.connect(C.destination);
    master = C.createGain(); master.connect(lim); mus = C.createGain(); sfx = C.createGain(); vox = C.createGain(); air = C.createGain(); air.connect(master); dip = C.createBiquadFilter(); dip.type = 'peaking'; dip.frequency.value = 2100; dip.Q.value = .6; mus.connect(dip); dip.connect(master); sfx.connect(master); vox.connect(master); ear = C.createAnalyser(); ear.fftSize = 512; vox.connect(ear); applyVolumes(); bake();
  }
  if (C.state !== 'running' && !held) { if (!shy()) asked = performance.now(); C.resume().catch(() => { }); }        // a break stays silent, whatever is pressed meanwhile
}
// Sound begins a moment after it was asked for. Words wait for that moment; of the effects only the first three do, or they would all go off at once later.
let asked = -1e4, queue = 0; const nearly = () => C && C.state !== 'running' && !held && wanted() && performance.now() - asked < 700, blink = () => new Promise(r => setTimeout(r, 15)), room = () => !!C && (C.state === 'running' ? (queue = 0, true) : queue++ < 3);
// Safari lets sound begin only after a short, quiet tap; a long or a sliding press is none. The app needs no tap.
const shy = () => C.state !== 'running' && !window.phone?.loud && navigator.userActivation?.hasBeenActive === false;
/** True when the press that has just ended began everything but the sound. What counts is whether sound begins: a web view can claim a tap that never was, and wireless headphones may need half a second. */
export async function needsTap() { const t0 = performance.now(), q = () => !!C && C.state !== 'running' && save.sound && !held && !window.phone?.loud; while (q() && performance.now() - t0 < (shy() ? 300 : 900)) await blink(); return q(); }
// Three separate volumes, 0 (off) to 3, plus one switch for everything.
const MUS = [0, .13, .24, .36], SFX = [0, .2, .38, .58], VOX = [0, .55, .85, 1.2]; const mv = () => MUS[save.vol.music] ?? .24, sv = () => SFX[save.vol.sfx] ?? .38, av = () => [0, .6, 1, 1.5][save.vol.sfx] ?? 1;
export function applyVolumes() { if (!C) return; master.gain.value = save.sound ? 1 : 0; back(0); vox.gain.value = VOX[save.vol.voice] ?? .85; }
// While someone speaks the band steps back: softer, and with a gentle dip where words live. Effects step back a little too.
const glide = (p, v, at, d) => p.setTargetAtTime(v, at, d);
function back(d, at = 0) { for (const [p, v] of [[mus.gain, mv()], [sfx.gain, sv()], [air.gain, av()], [dip.gain, 0]]) { p.cancelScheduledValues(0); if (d) glide(p, v, at, d); else p.value = v; } }
function duck(a, b) { for (const [p, lo, hi, up] of [[mus.gain, mv() * .36, mv(), .3], [sfx.gain, sv() * .42, sv(), .14], [air.gain, av() * .4, av(), .6], [dip.gain, -7, 0, .3]]) { p.cancelScheduledValues(0); glide(p, lo, a, .05); glide(p, hi, b, up); } }
export const buses = () => C && { C, music: dip, sfx, voice: vox, air, out: cap }; // for measuring the mix
const wanted = () => save.sound && save.vol.voice > 0;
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
  [noise, hiss] = [1.5, 5].map(l => mk(l, (d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }));
}
function play(b, at, rate = 1, vol = 1, out = sfx, pan = 0) { if (!C || !b || (out !== vox && !room())) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(out); } else g.connect(out); s.out = g; s.start(Math.max(C.currentTime, at || 0)); return s; }
const st = n => 2 ** (n / 12);
function sweep(type, f0, f1, len, vol, at = 0, q) { if (!room()) return; const t = C.currentTime + at, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); let n = o; if (q) { const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = q; f.Q.value = 3; o.connect(f); n = f; } n.connect(g); g.connect(sfx); o.start(t); o.stop(t + len + .02); }
function whoosh(f0, f1, len, vol, pan = 0, at = 0) { if (!room()) return; const t = C.currentTime + at, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + len * .6); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(sfx); } else g.connect(sfx); s.start(t, Math.random()); s.stop(t + len + .05); }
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
// Inside the iPhone app a star, a bump and a right answer can also be felt. It goes with the effects: off when they are off, and with less motion.
if (window.phone) for (const [k, how] of [['star', 'soft'], ['cut', 'bump'], ['right', 'yes'], ['fanfare', 'yes']]) { const f = fx[k]; fx[k] = (...a) => { if (save.sound && save.vol.sfx > 0 && !calm()) phone.buzz(how); return f(...a); }; }
// ---- Being there: a very soft bed of sound for each world. Noise through a filter that drifts like real wind; now and then a bird, a drop or a bubble, never while someone speaks. ----
const BED = { wind: ['bandpass', 430, .6, .042, .5, 800], gust: ['bandpass', 640, 1, .042, .8, 1100], rain: ['bandpass', 2600, .5, .016, .2, 5200], road: ['lowpass', 220, .4, .05, .3, 600], water: ['bandpass', 820, .8, .022, .4, 1300], space: ['lowpass', 150, .7, .085, .4, 400] }; // filter, its middle, how narrow, volume, how much it drifts, nothing above
const LAND = { park: 'wind bird', sun: 'wind bird', zebra: 'road wind', cloud: 'rain drop', dino: 'wind bird', giraffe: 'wind bird', teapot: 'water bubble', snow: 'gust ice', rocket: 'space ping', glove: 'wind road', monkey: 'wind bird' };
const rnd = (a, b) => a + Math.random() * (b - a); let land = null;
const blip = (f0, f1, f2, len, vol, at, pan) => { const t = C.currentTime + at, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * .4); o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(land.g); } else g.connect(land.g); o.start(t); o.stop(t + len + .02); };
const PEEP = { // what is heard now and then, and how many seconds lie between
  bird: [2.5, 7, () => { const f = rnd(2300, 3700), p = rnd(-.7, .7), v = rnd(.008, .018); for (let i = 0, n = rnd(2, 5) | 0; i < n; i++) blip(f * rnd(.88, .94), f * rnd(1.14, 1.26), f, rnd(.07, .1), v, i * rnd(.12, .16), p); }],
  drop: [.06, .3, () => { const f = rnd(1000, 2400); blip(f, f * .9, f * .75, .035, rnd(.004, .012), 0, rnd(-.8, .8)); }], bubble: [.35, 1.5, () => { const f = rnd(230, 430); blip(f, f * 1.5, f * 2.3, rnd(.06, .11), rnd(.012, .028), 0, rnd(-.4, .4)); }],
  ice: [2.5, 6, () => play(buf.bell, 0, st(24 + [0, 2, 4, 7, 9][rnd(0, 5) | 0]), rnd(.015, .035), land.g, rnd(-.7, .7))], ping: [4, 9, () => play(buf.bell, 0, st([-5, 0, 2, 7][rnd(0, 4) | 0]), rnd(.02, .035), land.g, rnd(-.7, .7))] };
function place(id) {
  if (land) { land.g.gain.setTargetAtTime(0, C.currentTime, .3); land.S.forEach(s => s.stop(C.currentTime + 2)); clearTimeout(land.t); land = null; } if (!LAND[id]) return;
  const t = C.currentTime, g = C.createGain(), S = [], me = land = { g, S }; g.gain.value = 0; g.gain.setTargetAtTime(1, t + .2, .8); g.connect(air);
  for (const k of LAND[id].split(' ')) if (BED[k]) {
    const [type, hz, q, vol, drift, top] = BED[k], s = C.createBufferSource(), f = C.createBiquadFilter(), w = C.createBiquadFilter(), v = C.createGain(); w.frequency.value = top; w.Q.value = .5; s.buffer = hiss; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; v.gain.value = vol; s.connect(f); f.connect(w); w.connect(v); v.connect(g); s.start(t, rnd(0, 4)); S.push(s);
    for (const [r, d] of [[.07, .6], [.19, .4]]) { const o = C.createOscillator(), a = C.createGain(), h = C.createGain(); o.frequency.value = r * rnd(.8, 1.2); a.gain.value = vol * drift * d; h.gain.value = hz * drift * d * .4; o.connect(a); a.connect(v.gain); o.connect(h); h.connect(f.frequency); o.start(t); S.push(o); }
  } else { const [lo, hi, make] = PEEP[k], next = () => { me.t = setTimeout(() => { if (land !== me) return; if (save.sound && C.state === 'running' && !speaking()) make(); next(); }, rnd(lo, hi) * 1000); }; next(); }
}
// ---- Voice clips ----
const raw = new Map(), vb = new Map(), vq = {}, len = {}, line = []; let secs = 0, pulls = 0; let live = [], until = 0, part = []; // clips ready to play, clips on their way, clips still to fetch
// Lines a child hears again and again have a second take, used in turn, so that they never sound like a machine.
const TWO = new Set('right1 right2 right3 found1 good1 good2 good3 near1r near1q near2r near2q ouch1r ouch1q ouch3r ouch3q try1 try2 swap1 ready hug fixed dashr dashq brave1'.split(' ')), odd = {};
const take = k => TWO.has(k) && (odd[k] = !odd[k]) ? k + '_2' : k, clip = async k => { const f = take(k); return await loadV(f) || (f !== k ? loadV(k) : null); };
// Whose words are these? That face moves its mouth with them. The storyteller has no face. `rider` is the friend in the car.
let rider = ''; export const setRider = id => { rider = id || ''; };
const whose = k => { const m = /^(?:[wbe]|s[13]?)_([a-z]+)$/.exec(k); return m ? m[1] : k === 'y_monkey' || k === 'm_friend' ? 'all' : /^([ym]_|s[23]m)/.test(k) ? 'monkey' : /^(near|ouch[13]|dash)/.test(k) ? rider : /^(star1|guess|help|mood|md_)/.test(k) ? 'star' : ''; };
export const talker = () => { if (!part.length) return ''; const t = now(); return part.find(p => t >= p[0] && t < p[1])?.[2] || ''; };
/** How wide a mouth is open right now, 0 to 1, read from the sound itself. */
const wave = new Float32Array(512); export function level() { if (!ear || !speaking()) return 0; ear.getFloatTimeDomainData(wave); let q = 0; for (const v of wave) q += v * v; return Math.min(1, Math.sqrt(q / 512) * 4.2 / (VOX[save.vol.voice] || .85)); }
// A number comes a moment after the chime of its star, clear of it.
function cue(k, b, at, vol = 1) { if (/^[cpe]\d+$/.test(k)) at = Math.max(at, C.currentTime + .09); const s = play(b, at, 1, vol, vox), t = C.currentTime; until = at + b.duration; live = live.filter(q => q.end > t); s.end = until; live.push(s); part = part.filter(p => p[1] > t); part.push([at, until, whose(k)]); duck(at, until); }
// A voice that has to make room fades in a blink instead of being chopped off.
function quiet() { const t = C ? C.currentTime : 0; for (const s of live) try { const g = s.out.gain; g.cancelScheduledValues(0); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .035); s.stop(t + .04); } catch { } live = []; part = []; until = 0; }
// Two shelves. The small MP3 files stay for good (a whole ride is about 3 MB); only the last minute of speech is kept unpacked, because that is fifty times bigger.
const get = k => fetch(`assets/voice/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }), both = ks => ks.flat().filter(Boolean).flatMap(k => TWO.has(k) ? [k, k + '_2'] : [k]);
function bytes(k) { let p = raw.get(k); if (!p) raw.set(k, p = get(k).catch(() => { raw.delete(k); return null; })); return p; }
/** Fetch sentences before they are needed, four at a time and in this order, so that a slow network never makes a sentence late. A new list goes first. Works before the first touch, too. */
export function prime(...ks) { if (!wanted()) return; const add = [...new Set(both(ks))].filter(k => !raw.has(k)); for (let i = line.length - 1; i >= 0; i--) if (add.includes(line[i])) line.splice(i, 1); line.unshift(...add); pull(); }
function pull() { while (pulls < 4 && line.length) { pulls++; bytes(line.shift()).then(() => { pulls--; pull(); }); } }
/** Sentences the road has to wait for: unpack them once, so that length() knows how long they take. */
export const study = (...ks) => { if (C && wanted()) both(ks).forEach(k => { if (!len[k]) loadV(k); }); };
function loadV(k) { const had = vb.get(k); if (had) { vb.delete(k); vb.set(k, had); } if (!C || had) return Promise.resolve(had); return vq[k] ||= bytes(k).then(a => a && new Promise((y, n) => C.decodeAudioData(a.slice(0), y, n))).then(b => { if (!b) return null; vb.set(k, b); len[k] = b.duration; secs += b.duration; for (const [o, c] of vb) { if (secs < 60 || o === k) break; vb.delete(o); secs -= c.duration; } return b; }).catch(() => null).then(b => { delete vq[k]; return b; }); }
export const speaking = () => now() < until;
/** Seconds these sentences take (the longer take, where there are two), 0 when nobody can hear them. The road uses it to give every instruction its time. */
export const length = (...ks) => audible() ? ks.reduce((s, k) => s + .1 + Math.max(len[k] || 0, len[k + '_2'] || 0), 0) : 0;
export function hushVoice() { token++; quiet(); if (C) back(.2, C.currentTime); }
// pri 2 interrupts, 1 waits politely, 0 is skipped when someone is talking. Resolves to the seconds until the words end.
export async function say(k, pri = 1, vol = 1) { if (Array.isArray(k)) k = k[Math.random() * k.length | 0]; while (nearly()) await blink(); if (!audible()) return 0; if (pri === 0 && speaking()) return 0; if (pri === 2) token++; const my = token, b = await clip(k); if (!b || my !== token) return 0; if (pri === 0 && speaking()) return 0; let at = C.currentTime; if (pri === 1 && until > at) at = Math.min(until + .08, at + 2.5); if (pri === 2) quiet(); cue(k, b, at, vol); return b.duration + at - C.currentTime; }
let token = 0; const naps = [], nap = s => new Promise(r => naps.push({ t: s, r }));
/** The game's own clock drives every wait between words, so a pause holds the story too. Call once per frame. */
export function advance(dt) { for (let i = naps.length - 1; i >= 0; i--) if ((naps[i].t -= dt) <= 0) naps.splice(i, 1)[0].r(); }
/** Several clips one after another. A newer talk() or say(…, 2) replaces it. Without sound it still takes `still` seconds per clip, so pictures keep their pace. */
export async function talk(keys, still = 1.1) { const my = ++token; quiet(); while (nearly()) await blink(); for (const k of keys) { if (my !== token) return false; if (typeof k === 'number') { await nap(k); continue; } let d = 0; if (audible()) { const b = await clip(k); if (my !== token) return false; if (b) { cue(k, b, C.currentTime); d = b.duration; } } if (d) { while (my === token && C.currentTime < until + .1) await nap(.01); } else await nap(still); } return my === token; }
// ---- Music: a tiny toy band. Notes are scale degrees; layers join as the run heats up. ----
const MAJ = [0, 2, 4, 5, 7, 9, 11], deg = (d, k) => k + MAJ[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const SONG = {
  park: { bpm: 104, lead: 'whistle', prog: [0, 5, 3, 4], mel: '4.2.0.2.4.4.4...3.1.-.1.3.3.3...|2.4.5.4.2.0.1.2.4...2...-.......', swing: .1 },
  a: { bpm: 122, lead: 'marimba', prog: [0, 4, 5, 3], mel: '0.2.4.7.6.4.2.4.5.4.2.1.2...-...|0.2.4.7.8.7.6.4.5.6.7.4.7...-...' },
  b: { bpm: 126, lead: 'kazoo', prog: [0, 3, 0, 4], mel: '4.4.5.4.2...0...3.3.4.3.1...-...|4.4.5.4.7...4...6.5.4.1.0...-...' },
  c: { bpm: 118, lead: 'bell', prog: [5, 3, 0, 4], mel: '2...4...7...6.5.4...2...4.......|5...7...9...8.7.6...4...7.......' },
  d: { bpm: 130, lead: 'marimba', prog: [0, 5, 1, 4], mel: '7.4.2.4.7.4.2.4.8.5.3.5.8.5.3.5.|9.7.4.7.9.7.4.7.8.6.4.6.7...-...' },
};
export const shelf = () => ({ files: raw.size, unpacked: Math.round(secs), waiting: line.length + pulls }); // for the tests
let song = null, step = 0, nextT = 0, key = 0, heat = 0, timer = 0, spb = .125;
export function music(name, k = 0, where = name) { if (!C) return; place(where); song = name ? SONG[name] : null; key = k; step = 0; if (song) { spb = 60 / song.bpm / 4; song.m ||= song.mel.replace('|', ''); } nextT = C.currentTime + .08; clearInterval(timer); if (song) timer = setInterval(tick, 40); }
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
let held = false, clock = -1;
export function suspend(on) { held = on; if (!C) return; if (on) C.suspend().catch(() => { }); else { asked = performance.now(); C.resume().catch(() => { }); } }
/** A call or an alarm stops the sound, and phones do not always start it again; some say that it runs while its clock stands still. Looked at every two seconds. */
function wake() { if (held || document.hidden) { clock = -1; return; } const t = C.currentTime; if (C.state !== 'running') { clock = -1; C.resume().catch(() => { }); } else if (t !== clock) clock = t; else { clock = -1; C.suspend().then(() => held || C.resume()).catch(() => { }); } }
