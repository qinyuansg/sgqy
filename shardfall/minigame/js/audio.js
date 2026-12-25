'use strict';
/**
 * Audio: every sound effect and every music loop is synthesised in code at start-up
 * (original compositions, no audio files). Playback uses WeChat's WebAudio context when it exists
 * and falls back to InnerAudioContext + generated WAV files otherwise.
 *
 * WebAudio extras, each one optional and skipped when the device lacks the node type:
 *   - a master compressor so overlapping sounds never clip,
 *   - a small generated-impulse reverb used lightly for world sounds and stingers,
 *   - stereo panning for positional sounds (pass the camera yaw to setListener),
 *   - an "intensity" layer that plays in sync with the battle / boss loops (see setIntensity).
 */
var P = require('./platform');

var SR = 22050;
var TAU = Math.PI * 2;

/* ------------------------------------------------------------ synth toolkit */

function buf(sec) { return new Float32Array(Math.max(1, Math.floor(sec * SR))); }

/**
 * Add an oscillator sweep. wave: 0 sine, 1 square, 2 saw, 3 triangle.
 * Amplitude: linear attack (atk seconds) then exponential decay (rate per second).
 */
function tone(out, t0, dur, f0, f1, wave, vol, atk, decay, vib, vibHz) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  if (len <= 0) return;
  var ph = 0, f = f0, fk = Math.pow(f1 / f0, 1 / len);
  var atkN = (atk || 0) * SR, env = 1, dk = Math.exp(-decay / SR);
  var tailN = len * 0.92, tailK = 1 / (len * 0.08);
  var vw = vib ? TAU * (vibHz || 6) / SR : 0;
  for (var i = 0; i < len; i++) {
    var k = i0 + i;
    if (k >= n) break;
    ph += (vib ? f * (1 + vib * Math.sin(vw * i)) : f) / SR;
    if (ph > 1) ph -= 1;
    var s;
    if (wave === 0) s = Math.sin(TAU * ph);
    else if (wave === 1) s = ph < 0.5 ? 0.7 : -0.7;
    else if (wave === 2) s = (ph * 2 - 1) * 0.75;
    else s = (ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4);
    var a = vol;
    if (i < atkN) a *= i / atkN; else { a *= env; env *= dk; }
    if (i > tailN) a *= (len - i) * tailK;
    out[k] += s * a;
    f *= fk;
  }
}

/** Add filtered noise. Low-pass cutoff sweeps from lp0 to lp1 (Hz); hp > 0 removes lows. */
function noise(out, t0, dur, vol, atk, decay, lp0, lp1, hp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  if (len <= 0) return;
  var y = 0, h = 0, px = 0, ratio = lp1 / lp0, a = 1;
  var hk = hp ? Math.exp(-TAU * hp / SR) : 0;
  var atkN = (atk || 0) * SR, env = 1, dk = Math.exp(-decay / SR);
  var tailN = len * 0.9, tailK = 1 / (len * 0.1);
  for (var i = 0; i < len; i++) {
    var k = i0 + i;
    if (k >= n) break;
    if ((i & 15) === 0) a = 1 - Math.exp(-TAU * Math.min(lp0 * Math.pow(ratio, i / len), SR * 0.45) / SR);
    var x = Math.random() * 2 - 1;
    y += a * (x - y);
    var s = y;
    if (hp) { h = hk * (h + s - px); px = s; s = h; }
    var g = vol;
    if (i < atkN) g *= i / atkN; else { g *= env; env *= dk; }
    if (i > tailN) g *= (len - i) * tailK;
    out[k] += s * g;
  }
}

/** Glassy, bell-like strike: a sine with inharmonic overtones that die away faster than the fundamental. */
function bell(out, t0, dur, f, vol, decay) {
  tone(out, t0, dur, f, f, 0, vol, 0.002, decay);
  tone(out, t0, dur * 0.8, f * 2.76, f * 2.76, 0, vol * 0.42, 0.002, decay * 1.7);
  if (f * 5.4 < 9600) tone(out, t0, dur * 0.6, f * 5.4, f * 5.4, 0, vol * 0.2, 0.001, decay * 2.8);
  if (f * 8.93 < 9600) tone(out, t0, dur * 0.4, f * 8.93, f * 8.93, 0, vol * 0.09, 0.001, decay * 4.2);
}

/** Horn-like swell: two detuned saws through a low-pass that opens as the note gets louder. */
function brass(out, t0, dur, f, vol, atk, rel, lp0, lp1) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var p1 = Math.random(), p2 = Math.random(), y1 = 0, y2 = 0, a = 0.1, atkN = atk * SR, relN = rel * SR;
  for (var i = 0; i < len; i++) {
    var k = i0 + i;
    if (k >= n) break;
    var e = i < atkN ? i / atkN : 1;
    if (i > len - relN) e *= (len - i) / relN;
    p1 += f * 0.996 / SR; if (p1 > 1) p1 -= 1;
    p2 += f * 1.005 / SR; if (p2 > 1) p2 -= 1;
    if ((i & 31) === 0) a = 1 - Math.exp(-TAU * (lp0 + (lp1 - lp0) * e * e) / SR);
    y1 += a * ((p1 + p2) * 2 - 2 - y1);
    y2 += a * (y1 - y2);
    out[k] += y2 * vol * e * 0.5;
  }
}

/** Bake a small bright room into a sample: three damped feedback delays. */
function space(out, mix, fb) {
  var n = out.length, dry = new Float32Array(out), ds = [0.0437, 0.0611, 0.0893];
  for (var k = 0; k < 3; k++) {
    var dl = Math.floor(ds[k] * SR), line = new Float32Array(n), y = 0;
    for (var i = dl; i < n; i++) {
      y += 0.45 * (dry[i - dl] + line[i - dl] * fb - y);
      line[i] = y;
      out[i] += y * mix;
    }
  }
}

/**
 * Body for a gun shot: a chest thump, a sharp transient and a short room tail under the main recipe.
 * The thump sits in the low mids (not the sub bass) so that phone speakers can reproduce it.
 */
function punch(out, thump, f0, f1, crack, tail, tailDur) {
  if (thump) tone(out, 0, 0.085, f0, f1, 0, thump, 0.0012, 36);   // a sine starts in step with the recipes' own low tone
  if (crack) noise(out, 0, 0.02, crack, 0, 140, 10500, 6500, 3500);
  if (tail) noise(out, 0.025, tailDur, tail, 0.008, 3.2 / tailDur, 1700, 320);
}

function finish(out, gain) {
  var n = out.length, g = gain === undefined ? 1 : gain;
  for (var i = 0; i < n; i++) {
    var v = out[i] * g;
    // cubic soft clip
    if (v > 1) v = 1; else if (v < -1) v = -1;
    out[i] = 1.5 * v - 0.5 * v * v * v;
  }
  var f = Math.min(n, 64);
  for (i = 0; i < f; i++) out[n - 1 - i] *= i / f;
  return out;
}

function hz(note) { return 440 * Math.pow(2, (note - 69) / 12); }

/* --------------------------------------------------------------- SFX recipes */

var SFX = {
  tap: function () { var o = buf(0.07); tone(o, 0, 0.06, 900, 1250, 0, 0.5, 0.003, 40); return finish(o); },
  back: function () { var o = buf(0.09); tone(o, 0, 0.08, 760, 520, 0, 0.5, 0.003, 30); return finish(o); },
  equip: function () { var o = buf(0.18); noise(o, 0, 0.03, 0.5, 0, 90, 5000, 2000); tone(o, 0.02, 0.14, 520, 820, 3, 0.45, 0.004, 22); return finish(o); },
  error: function () { var o = buf(0.2); tone(o, 0, 0.08, 170, 150, 1, 0.4, 0.003, 10); tone(o, 0.1, 0.09, 150, 130, 1, 0.4, 0.003, 10); return finish(o); },
  unlock: function () {
    var o = buf(0.9), ns = [72, 76, 79, 84];
    for (var i = 0; i < ns.length; i++) { tone(o, i * 0.07, 0.5, hz(ns[i]), hz(ns[i]), 3, 0.32, 0.004, 7); tone(o, i * 0.07, 0.4, hz(ns[i] + 12), hz(ns[i] + 12), 0, 0.14, 0.004, 9); }
    noise(o, 0.2, 0.6, 0.12, 0.05, 6, 9000, 6000, 4000);
    return finish(o);
  },
  claim: function () { var o = buf(0.4); tone(o, 0, 0.3, hz(88), hz(88), 0, 0.4, 0.003, 12); tone(o, 0.07, 0.3, hz(93), hz(93), 0, 0.4, 0.003, 11); tone(o, 0.07, 0.25, hz(100), hz(100), 0, 0.12, 0.003, 14); return finish(o); },
  tick: function () { var o = buf(0.04); tone(o, 0, 0.03, 1500, 1300, 3, 0.35, 0.002, 70); return finish(o); },
  beep: function () { var o = buf(0.16); tone(o, 0, 0.14, 660, 660, 0, 0.5, 0.004, 14); tone(o, 0, 0.14, 1320, 1320, 0, 0.12, 0.004, 18); return finish(o); },
  go: function () { var o = buf(0.5); tone(o, 0, 0.45, 990, 990, 0, 0.45, 0.004, 6); tone(o, 0, 0.45, 1320, 1320, 3, 0.25, 0.004, 7); tone(o, 0, 0.3, 1980, 1980, 0, 0.1, 0.004, 10); return finish(o); },
  roundwin: function () {
    var o = buf(0.8), ns = [72, 76, 79, 84];
    for (var i = 0; i < 4; i++) { tone(o, i * 0.09, 0.4, hz(ns[i]), hz(ns[i]), 2, 0.2, 0.005, 8); tone(o, i * 0.09, 0.4, hz(ns[i]), hz(ns[i]), 3, 0.28, 0.005, 7); }
    return finish(o);
  },
  roundlose: function () {
    var o = buf(0.8), ns = [69, 65, 62];
    for (var i = 0; i < 3; i++) { tone(o, i * 0.14, 0.45, hz(ns[i]), hz(ns[i]) * 0.97, 3, 0.36, 0.006, 6); tone(o, i * 0.14, 0.45, hz(ns[i] - 12), hz(ns[i] - 12), 0, 0.22, 0.006, 6); }
    return finish(o);
  },
  victory: function () {
    var o = buf(2.4);
    var seq = [[0, 60, 64, 67], [0.22, 64, 67, 72], [0.44, 67, 72, 76], [0.78, 65, 69, 72], [1.0, 67, 71, 74], [1.28, 72, 76, 79]];
    for (var i = 0; i < seq.length; i++) {
      var s = seq[i], long = i === seq.length - 1;
      for (var j = 1; j < s.length; j++) {
        tone(o, s[0], long ? 1.1 : 0.3, hz(s[j]), hz(s[j]), 2, 0.13, 0.008, long ? 2.6 : 7);
        tone(o, s[0], long ? 1.1 : 0.3, hz(s[j] + 12), hz(s[j] + 12), 3, 0.13, 0.008, long ? 3 : 8);
      }
      tone(o, s[0], long ? 1.0 : 0.25, hz(s[1] - 24), hz(s[1] - 24), 0, 0.3, 0.006, long ? 3 : 8);
    }
    noise(o, 1.28, 1.0, 0.2, 0.01, 3.5, 10000, 7000, 5000);
    return finish(o, 0.9);
  },
  defeat: function () {
    var o = buf(1.9), ns = [64, 62, 59, 57, 52];
    for (var i = 0; i < ns.length; i++) {
      var long = i === ns.length - 1;
      tone(o, i * 0.2, long ? 1.0 : 0.3, hz(ns[i]), hz(ns[i]) * (long ? 0.94 : 1), 3, 0.3, 0.01, long ? 2.5 : 6);
      tone(o, i * 0.2, long ? 1.0 : 0.3, hz(ns[i] - 12), hz(ns[i] - 12) * (long ? 0.94 : 1), 2, 0.12, 0.01, long ? 2.5 : 6);
    }
    return finish(o);
  },
  levelup: function () {
    var o = buf(1.3), ns = [67, 72, 76, 79, 84, 88];
    for (var i = 0; i < ns.length; i++) { tone(o, i * 0.06, 0.6, hz(ns[i]), hz(ns[i]), 3, 0.24, 0.004, 6); tone(o, i * 0.06, 0.5, hz(ns[i] + 12), hz(ns[i] + 12), 0, 0.1, 0.004, 8); }
    noise(o, 0.3, 0.9, 0.14, 0.08, 4, 9000, 5000, 4000);
    return finish(o);
  },
  capsule: function () {
    var o = buf(1.5);
    noise(o, 0, 0.75, 0.3, 0.7, 30, 300, 6000, 200);
    tone(o, 0, 0.75, 110, 880, 2, 0.16, 0.7, 30);
    noise(o, 0.75, 0.5, 0.5, 0.002, 9, 9000, 1200);
    var ns = [76, 83, 88, 91];
    for (var i = 0; i < 4; i++) tone(o, 0.76 + i * 0.03, 0.7, hz(ns[i]), hz(ns[i]), 0, 0.22, 0.003, 5);
    return finish(o);
  },
  // ---- weapons ----
  rifle: function () { var o = buf(0.26); noise(o, 0, 0.18, 0.9, 0, 26, 6500, 700); tone(o, 0, 0.1, 210, 60, 1, 0.45, 0.001, 30); tone(o, 0, 0.03, 2400, 900, 2, 0.2, 0, 80); punch(o, 0.5, 220, 80, 0.7, 0.16, 0.22); return finish(o, 1.1); },
  smg: function () { var o = buf(0.17); noise(o, 0, 0.12, 0.85, 0, 36, 8000, 1300); tone(o, 0, 0.07, 290, 110, 1, 0.4, 0.001, 40); punch(o, 0.38, 260, 110, 0.6, 0.11, 0.13); return finish(o, 1.1); },
  smg2: function () { var o = buf(0.14); noise(o, 0, 0.1, 0.8, 0, 46, 9000, 1800); tone(o, 0, 0.05, 380, 160, 3, 0.4, 0.001, 50); punch(o, 0.32, 300, 130, 0.6, 0.09, 0.1); return finish(o, 1.1); },
  burst: function () { var o = buf(0.23); noise(o, 0, 0.16, 0.85, 0, 30, 7500, 900); tone(o, 0, 0.09, 250, 80, 1, 0.42, 0.001, 32); tone(o, 0, 0.05, 1800, 700, 3, 0.2, 0, 60); punch(o, 0.46, 240, 90, 0.65, 0.14, 0.19); return finish(o, 1.1); },
  shotgun: function () { var o = buf(0.56); noise(o, 0, 0.45, 1.1, 0, 10, 4200, 260); tone(o, 0, 0.3, 130, 38, 0, 0.8, 0.001, 10); noise(o, 0.0, 0.06, 0.6, 0, 60, 9000, 4000); punch(o, 0.5, 150, 55, 0.8, 0.22, 0.5); return finish(o, 1.15); },
  sniper: function () { var o = buf(0.82); noise(o, 0, 0.7, 1.0, 0, 7, 9000, 300); tone(o, 0, 0.5, 100, 28, 0, 0.8, 0.001, 7); tone(o, 0, 0.16, 2600, 500, 2, 0.3, 0.001, 22); punch(o, 0.55, 180, 50, 0.9, 0.2, 0.75); return finish(o, 1.15); },
  pistol: function () { var o = buf(0.2); noise(o, 0, 0.14, 0.8, 0, 32, 7000, 1000); tone(o, 0, 0.08, 340, 120, 3, 0.5, 0.001, 34); punch(o, 0.42, 270, 100, 0.7, 0.12, 0.16); return finish(o, 1.1); },
  heavy: function () { var o = buf(0.46); noise(o, 0, 0.36, 1.0, 0, 13, 5200, 360); tone(o, 0, 0.26, 150, 42, 0, 0.8, 0.001, 12); tone(o, 0, 0.05, 1500, 500, 1, 0.2, 0, 60); punch(o, 0.5, 170, 60, 0.8, 0.2, 0.4); return finish(o, 1.15); },
  launch: function () { var o = buf(0.5); noise(o, 0, 0.45, 0.6, 0.05, 7, 500, 3200, 150); tone(o, 0, 0.4, 90, 210, 2, 0.4, 0.02, 7); tone(o, 0, 0.1, 160, 60, 0, 0.7, 0.001, 22); punch(o, 0.4, 150, 60, 0.4, 0, 0); return finish(o); },
  explode: function () {
    var o = buf(1.3);
    noise(o, 0, 1.1, 1.3, 0, 4.5, 3500, 110); tone(o, 0, 0.8, 75, 24, 0, 1.0, 0.001, 5); noise(o, 0.02, 0.2, 0.7, 0, 25, 9000, 2000);
    tone(o, 0, 0.5, 48, 22, 0, 0.7, 0.002, 6);                       // deeper floor under the blast
    for (var i = 0; i < 7; i++) noise(o, 0.12 + i * 0.09 + Math.random() * 0.05, 0.05, 0.22 - i * 0.02, 0, 70, 7000, 2500, 1500);   // debris crackle
    return finish(o, 1.2);
  },
  slash: function () { var o = buf(0.2); noise(o, 0, 0.18, 0.6, 0.05, 22, 1400, 7500, 700); return finish(o); },
  slash2: function () { var o = buf(0.32); noise(o, 0, 0.26, 0.45, 0.06, 15, 1000, 6500, 500); tone(o, 0, 0.3, 620, 210, 2, 0.26, 0.03, 9, 0.05, 30); return finish(o); },
  smash: function () { var o = buf(0.5); tone(o, 0, 0.4, 110, 32, 0, 1.0, 0.001, 9); noise(o, 0, 0.35, 0.8, 0, 13, 2600, 200); noise(o, 0, 0.02, 0.6, 0, 150, 9000, 5000, 2500); return finish(o, 1.1); },
  meleehit: function () { var o = buf(0.14); noise(o, 0, 0.1, 0.7, 0, 40, 3600, 600); tone(o, 0, 0.1, 230, 90, 3, 0.5, 0.001, 30); return finish(o); },
  reload: function () {
    var o = buf(0.55);
    noise(o, 0, 0.04, 0.5, 0, 90, 6000, 2500); tone(o, 0, 0.04, 800, 600, 3, 0.3, 0.001, 70);
    noise(o, 0.24, 0.05, 0.6, 0, 80, 5000, 2000); tone(o, 0.24, 0.05, 1100, 800, 3, 0.3, 0.001, 60);
    noise(o, 0.42, 0.06, 0.7, 0, 70, 7000, 2500); tone(o, 0.42, 0.06, 500, 380, 1, 0.3, 0.001, 50);
    return finish(o);
  },
  empty: function () { var o = buf(0.06); noise(o, 0, 0.03, 0.5, 0, 110, 7000, 3000); tone(o, 0, 0.04, 1200, 1000, 3, 0.25, 0.001, 80); return finish(o); },
  swap: function () { var o = buf(0.2); noise(o, 0, 0.12, 0.35, 0.03, 26, 1200, 5000, 500); noise(o, 0.13, 0.04, 0.5, 0, 90, 6000, 2500); return finish(o); },
  hit: function () { var o = buf(0.06); tone(o, 0, 0.05, 1900, 1500, 3, 0.5, 0.001, 55); noise(o, 0, 0.02, 0.2, 0, 120, 9000, 5000); return finish(o); },
  headshot: function () { var o = buf(0.3); tone(o, 0, 0.26, 2300, 2300, 0, 0.42, 0.001, 13); tone(o, 0, 0.26, 3450, 3450, 0, 0.2, 0.001, 16); tone(o, 0, 0.05, 1200, 900, 3, 0.3, 0.001, 50); return finish(o); },
  kill: function () {
    var o = buf(0.7), fs = [2100, 3200, 2700, 4100, 3600, 2400, 4700];
    for (var i = 0; i < fs.length; i++) tone(o, i * 0.035, 0.4, fs[i], fs[i] * 0.98, 0, 0.17, 0.001, 9 + i);
    noise(o, 0, 0.3, 0.4, 0, 14, 9000, 3000, 2500);
    tone(o, 0, 0.2, 330, 110, 3, 0.3, 0.001, 16);
    return finish(o);
  },
  hurt: function () { var o = buf(0.2); tone(o, 0, 0.16, 190, 70, 0, 0.9, 0.001, 18); noise(o, 0, 0.1, 0.5, 0, 36, 1300, 300); return finish(o); },
  death: function () { var o = buf(0.9); tone(o, 0, 0.8, 320, 40, 2, 0.4, 0.004, 4.5, 0.03, 12); noise(o, 0, 0.5, 0.6, 0, 8, 5000, 300); tone(o, 0, 0.5, 90, 30, 0, 0.7, 0.001, 6); return finish(o); },
  step1: function () { var o = buf(0.09); noise(o, 0, 0.08, 0.7, 0, 45, 700, 200); tone(o, 0, 0.05, 110, 70, 0, 0.3, 0.001, 50); return finish(o); },
  step2: function () { var o = buf(0.09); noise(o, 0, 0.08, 0.7, 0, 50, 900, 260); tone(o, 0, 0.05, 95, 60, 0, 0.3, 0.001, 50); return finish(o); },
  jump: function () { var o = buf(0.14); noise(o, 0, 0.12, 0.35, 0.02, 26, 600, 2400, 200); tone(o, 0, 0.1, 150, 260, 0, 0.25, 0.01, 22); return finish(o); },
  land: function () { var o = buf(0.16); noise(o, 0, 0.14, 0.8, 0, 28, 900, 180); tone(o, 0, 0.1, 100, 45, 0, 0.6, 0.001, 26); return finish(o); },
  slide: function () { var o = buf(0.55); noise(o, 0, 0.5, 0.5, 0.03, 5.5, 2600, 600, 300); return finish(o); },
  pad: function () { var o = buf(0.5); tone(o, 0, 0.36, 200, 1000, 0, 0.45, 0.005, 7); tone(o, 0, 0.3, 400, 2000, 3, 0.15, 0.005, 9); noise(o, 0, 0.45, 0.4, 0.08, 7, 800, 5000, 300); return finish(o); },
  throw: function () { var o = buf(0.24); noise(o, 0, 0.22, 0.5, 0.07, 16, 800, 4500, 400); return finish(o); },
  bounce: function () { var o = buf(0.08); tone(o, 0, 0.06, 760, 500, 3, 0.5, 0.001, 45); noise(o, 0, 0.03, 0.3, 0, 90, 4000, 1500); return finish(o); },
  heal: function () {
    var o = buf(0.8), ns = [72, 76, 79, 84];
    for (var i = 0; i < 4; i++) tone(o, i * 0.11, 0.4, hz(ns[i]), hz(ns[i]), 0, 0.3, 0.02, 7);
    noise(o, 0, 0.7, 0.1, 0.2, 4, 7000, 9000, 4000);
    return finish(o);
  },
  dash: function () { var o = buf(0.32); noise(o, 0, 0.3, 0.75, 0.035, 11, 600, 7500, 450); noise(o, 0.04, 0.24, 0.3, 0.05, 12, 6000, 1500, 2500); tone(o, 0, 0.22, 240, 1100, 0, 0.12, 0.015, 11); return finish(o); },
  stun: function () { var o = buf(0.7); tone(o, 0, 0.5, 1500, 180, 1, 0.3, 0.001, 6, 0.2, 40); noise(o, 0, 0.4, 0.6, 0, 9, 8000, 900, 500); tone(o, 0, 0.6, 3100, 3000, 0, 0.2, 0.001, 5); return finish(o); },
  whoosh: function () { var o = buf(0.7); noise(o, 0, 0.65, 0.5, 0.3, 8, 400, 4000, 200); return finish(o); },
  // ---- v2: feats, the shard event, movement, story ---- (all in D minor, the key of the battle loop)
  medal1: function () {
    var o = buf(0.42);
    tone(o, 0, 0.16, hz(81), hz(81), 3, 0.34, 0.003, 14); tone(o, 0, 0.14, hz(93), hz(93), 0, 0.12, 0.003, 18);
    tone(o, 0.075, 0.33, hz(86), hz(86), 3, 0.38, 0.003, 9); tone(o, 0.075, 0.3, hz(98), hz(98), 0, 0.14, 0.003, 12);
    noise(o, 0.075, 0.2, 0.08, 0.005, 16, 9000, 6000, 5000);
    return finish(o);
  },
  medal2: function () {
    var o = buf(0.64), ns = [77, 81, 86];
    for (var i = 0; i < 3; i++) { tone(o, i * 0.065, 0.2, hz(ns[i]), hz(ns[i]), 3, 0.3, 0.003, 13); tone(o, i * 0.065, 0.18, hz(ns[i] + 12), hz(ns[i] + 12), 0, 0.1, 0.003, 16); }
    bell(o, 0.195, 0.42, hz(86), 0.26, 7); bell(o, 0.195, 0.42, hz(81), 0.16, 7);
    tone(o, 0, 0.12, 180, 90, 0, 0.3, 0.002, 26);
    noise(o, 0.195, 0.35, 0.1, 0.01, 9, 9500, 6000, 5000);
    return finish(o);
  },
  medal3: function () {
    var o = buf(0.9), ns = [74, 77, 81, 86], ch = [86, 89, 93], i;
    tone(o, 0, 0.16, 140, 55, 0, 0.55, 0.002, 20);
    for (i = 0; i < 4; i++) { tone(o, i * 0.05, 0.18, hz(ns[i]), hz(ns[i]), 3, 0.28, 0.003, 14); tone(o, i * 0.05, 0.16, hz(ns[i]), hz(ns[i]), 2, 0.09, 0.003, 16); }
    for (i = 0; i < 3; i++) { bell(o, 0.21, 0.66, hz(ch[i]), 0.2, 4.5); tone(o, 0.21, 0.5, hz(ch[i] - 12), hz(ch[i] - 12), 3, 0.14, 0.004, 6); }
    noise(o, 0.21, 0.6, 0.13, 0.01, 6, 10000, 6500, 5500);
    space(o, 0.2, 0.5);
    return finish(o, 0.95);
  },
  shardwarn: function () {
    var o = buf(1.25), seq = [[0, 81, 0.16], [0.17, 86, 0.2], [0.45, 84, 0.16], [0.62, 89, 0.55]];
    for (var i = 0; i < seq.length; i++) {
      var q = seq[i], last = i === 3;
      tone(o, q[0], q[2], hz(q[1]), hz(q[1]) * (last ? 1.012 : 1), 3, 0.34, 0.004, last ? 3.5 : 9, last ? 0.006 : 0, 7);
      tone(o, q[0], q[2], hz(q[1]), hz(q[1]), 1, 0.07, 0.004, last ? 5 : 12);
      tone(o, q[0], q[2] * 0.8, hz(q[1] + 12), hz(q[1] + 12), 0, 0.1, 0.004, 12);
    }
    tone(o, 0.1, 1.05, hz(93), hz(93), 0, 0.07, 0.4, 2.5, 0.012, 11);        // shimmer
    tone(o, 0.1, 1.05, hz(98) * 1.003, hz(98) * 1.003, 0, 0.05, 0.5, 2.5, 0.012, 13);
    noise(o, 0, 1.15, 0.1, 0.9, 12, 2000, 9500, 2500);                    // air rushing in
    space(o, 0.16, 0.5);
    return finish(o);
  },
  shardland: function () {
    var o = buf(1.15), i, r = 7;
    tone(o, 0, 0.7, 112, 30, 0, 1.0, 0.001, 6.5);                         // sub thump
    noise(o, 0, 0.42, 0.9, 0, 11, 5200, 220);
    noise(o, 0, 0.045, 0.7, 0, 70, 10000, 5000, 3000);
    bell(o, 0.012, 1.0, hz(86), 0.3, 3.4); bell(o, 0.02, 0.9, hz(93) * 1.004, 0.18, 4.2); bell(o, 0.03, 0.8, hz(81) * 0.997, 0.14, 4);
    for (i = 0; i < 9; i++) {                                              // splinters skittering away
      r = (r * 16807) % 2147483647;
      var f = 2600 + (r % 4200), t = 0.09 + i * 0.07 + (r % 23) * 0.001;
      tone(o, t, 0.16, f, f * 0.985, 0, 0.1 - i * 0.008, 0.001, 26);
    }
    space(o, 0.22, 0.55);
    return finish(o, 1.1);
  },
  shardget: function () {
    var o = buf(0.82), ns = [74, 77, 81, 86, 89, 93], i;
    tone(o, 0, 0.3, 80, 210, 0, 0.36, 0.01, 9);
    for (i = 0; i < 6; i++) { tone(o, i * 0.045, 0.24, hz(ns[i]), hz(ns[i]), 3, 0.26, 0.003, 12); tone(o, i * 0.045, 0.2, hz(ns[i] + 12), hz(ns[i] + 12), 0, 0.1, 0.003, 15); }
    bell(o, 0.27, 0.5, hz(98), 0.16, 6); bell(o, 0.3, 0.48, hz(93), 0.12, 6);
    noise(o, 0.1, 0.65, 0.13, 0.18, 6, 5000, 10000, 5000);
    space(o, 0.14, 0.45);
    return finish(o);
  },
  overend: function () {
    var o = buf(0.52);
    tone(o, 0, 0.48, 720, 90, 2, 0.3, 0.005, 3.2, 0.03, 18); tone(o, 0, 0.48, 1080, 135, 3, 0.16, 0.005, 4);
    tone(o, 0, 0.3, 180, 50, 0, 0.3, 0.004, 8);
    noise(o, 0, 0.46, 0.32, 0.01, 5, 6000, 280, 150);
    return finish(o);
  },
  djump: function () {
    var o = buf(0.2);
    tone(o, 0, 0.09, 430, 980, 0, 0.42, 0.003, 22); tone(o, 0.065, 0.12, 720, 1320, 3, 0.26, 0.003, 20);
    noise(o, 0, 0.12, 0.2, 0.01, 30, 1500, 6000, 800);
    return finish(o);
  },
  story: function () {
    var o = buf(1.65), ns = [38, 45, 50, 53, 57], i;
    for (i = 0; i < ns.length; i++) brass(o, i * 0.02, 1.5, hz(ns[i]), i < 3 ? 0.34 : 0.2, 0.58, 0.55, 220, 1500 + i * 250);
    noise(o, 0.05, 0.6, 0.22, 0.56, 14, 1500, 9000, 2000);               // reverse cymbal into the hit
    tone(o, 0.6, 0.8, 70, 30, 0, 0.9, 0.002, 5);
    noise(o, 0.6, 0.5, 0.4, 0, 8, 6000, 400);
    bell(o, 0.61, 1.02, hz(74), 0.26, 2.9); bell(o, 0.61, 1.0, hz(81), 0.17, 3.1); bell(o, 0.63, 0.95, hz(86), 0.1, 3.4);
    space(o, 0.2, 0.58);
    return finish(o, 0.95);
  },
  page: function () { var o = buf(0.12); noise(o, 0, 0.11, 0.3, 0.02, 34, 2400, 7000, 1200); tone(o, 0.05, 0.05, 1400, 1750, 0, 0.14, 0.003, 50); return finish(o); }
};

/* --------------------------------------------------------------------- music */

/** Wrap-around add so tails loop seamlessly. */
function mTone(out, t0, dur, f, wave, vol, atk, decay, lp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var ph = Math.random(), y = 0, df = f / SR;
  var a = lp ? 1 - Math.exp(-TAU * lp / SR) : 1;
  var atkN = atk * SR, env = 1, dk = Math.exp(-decay / SR), tailN = len * 0.9, tailK = 1 / (len * 0.1);
  for (var i = 0; i < len; i++) {
    ph += df;
    if (ph > 1) ph -= 1;
    var s;
    if (wave === 0) s = Math.sin(TAU * ph);
    else if (wave === 1) s = ph < 0.5 ? 0.7 : -0.7;
    else if (wave === 2) s = (ph * 2 - 1) * 0.75;
    else s = (ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4);
    if (lp) { y += a * (s - y); s = y; }
    var g = vol;
    if (i < atkN) g *= i / atkN; else { g *= env; env *= dk; }
    if (i > tailN) g *= (len - i) * tailK;
    out[(i0 + i) % n] += s * g;
  }
}

function mNoise(out, t0, dur, vol, decay, lp, hp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var y = 0, h = 0, px = 0, g = vol, dk = Math.exp(-decay / SR);
  var a = 1 - Math.exp(-TAU * lp / SR), hk = hp ? Math.exp(-TAU * hp / SR) : 0;
  for (var i = 0; i < len; i++) {
    var x = Math.random() * 2 - 1;
    y += a * (x - y);
    var s = y;
    if (hp) { h = hk * (h + s - px); px = s; s = h; }
    out[(i0 + i) % n] += s * g;
    g *= dk;
  }
}

/** Pitched drum: a sine that drops from f0+f1 to f0. The kick and the toms are the same recipe. */
function drum(out, t, vol, f0, f1, pDecay, aDecay, dur) {
  var n = out.length, i0 = Math.floor(t * SR), len = Math.floor(dur * SR), ph = 0;
  var pe = 1, pk = Math.exp(-pDecay / SR), g = vol, ak = Math.exp(-aDecay / SR);
  for (var i = 0; i < len; i++) {
    ph += (f0 + f1 * pe) / SR;
    out[(i0 + i) % n] += Math.sin(TAU * ph) * g;
    pe *= pk; g *= ak;
  }
}

function kick(out, t, vol) { drum(out, t, vol, 46, 110, 34, 13, 0.22); }

/**
 * Generic 8-bar loop. opts: bpm, chords (4 chords, 2 bars each, as arrays of midi notes),
 * bassPat / arpPat (16 steps per bar; -1 = rest, else index into chord tones), drums intensity.
 */
function makeLoop(opts) {
  var beat = 60 / opts.bpm, bar = beat * 4, bars = 8, sec = bar * bars;
  var out = buf(sec);
  var step = beat / 4;
  var rng = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0x10000; }; })(opts.seed || 7);
  for (var b = 0; b < bars; b++) {
    var ch = opts.chords[Math.floor(b / 2) % opts.chords.length];
    var t0 = b * bar;
    // pad: detuned saws, one chord per bar
    for (var c = 0; c < ch.length; c++) {
      mTone(out, t0, bar * 1.04, hz(ch[c]) * 0.997, 2, opts.pad * 0.5, bar * 0.2, 0.25, 900);
      mTone(out, t0, bar * 1.04, hz(ch[c]) * 1.004, 2, opts.pad * 0.5, bar * 0.2, 0.25, 900);
      if (opts.padHi) mTone(out, t0, bar * 1.04, hz(ch[c] + 12), 3, opts.pad * 0.3, bar * 0.3, 0.3, 1800);
    }
    for (var s = 0; s < 16; s++) {
      var t = t0 + s * step;
      // drums
      var k = opts.kick[s], sn = opts.snare[s], hh = opts.hat[s];
      if (k) kick(out, t, opts.drum * k);
      if (sn) { mNoise(out, t, 0.16, opts.drum * 0.55 * sn, 22, 6500, 900); mTone(out, t, 0.08, 190, 3, opts.drum * 0.2 * sn, 0.001, 30); }
      if (hh) mNoise(out, t, hh > 1 ? 0.12 : 0.04, opts.drum * 0.16 * (hh > 1 ? 1.2 : 1), hh > 1 ? 22 : 70, 10000, 6000);
      // bass
      var bp = opts.bassPat[s];
      if (bp >= 0) mTone(out, t, step * 1.7, hz(ch[0] - 24 + (bp === 1 ? 12 : (bp === 2 ? 7 : 0))), 2, opts.bass, 0.004, 5, 420);
      // arp
      var ap = opts.arpPat[(s + (b % 2) * 16) % opts.arpPat.length];
      if (ap >= 0) {
        var note = ch[ap % ch.length] + 12 + (ap >= ch.length ? 12 : 0);
        if ((b % 4) === 3 && s > 11 && rng() > 0.4) note += 12;
        mTone(out, t, step * 2.6, hz(note), opts.arpWave, opts.arp, 0.004, 7, 3200);
        mTone(out, t + step * 1.5, step * 2, hz(note), opts.arpWave, opts.arp * 0.28, 0.004, 9, 2000); // echo
      }
    }
    // crash on the first bar and the turn-around
    if (b === 0 || b === 4) mNoise(out, t0, 1.2, opts.drum * 0.2, 3.2, 11000, 5000);
    if (opts.dark) {
      // boss colour: a low fifth that swells under every bar, floor toms into each chord change
      // and a flat-second / fifth stab (a tritone apart) on the last beat before it
      mTone(out, t0, bar * 1.02, hz(ch[0] - 12), 2, opts.dark * 0.5, bar * 0.45, 0.6, 300);
      mTone(out, t0, bar * 1.02, hz(ch[0] - 5), 2, opts.dark * 0.32, bar * 0.6, 0.6, 380);
      if (b % 2 === 1) {
        for (s = 10; s < 16; s += (s < 12 ? 2 : 1)) drum(out, t0 + s * step, opts.drum * (0.3 + (s - 10) * 0.045), 62 + (15 - s) * 9, 70, 26, 11, 0.26);
        mTone(out, t0 + 12 * step, step * 3.4, hz(ch[0] + 13), 1, opts.dark * 0.55, 0.004, 5, 1500);
        mTone(out, t0 + 12 * step, step * 3.4, hz(ch[0] + 19), 1, opts.dark * 0.4, 0.004, 5, 1500);
      }
    }
  }
  // gentle master: soft clip
  for (var i = 0; i < out.length; i++) { var v = out[i] * opts.gain; out[i] = v / (1 + Math.abs(v) * 0.6); }
  return out;
}

/**
 * Intensity layer for a loop made with makeLoop: same tempo, same length, same chords, so the two stay
 * locked when started together. It carries the extra energy (racing hats, pumping octave bass, a fast
 * arpeggio, fills into every fourth bar) and is faded in and out by setIntensity().
 */
function makeLayer(opts) {
  var beat = 60 / opts.bpm, bar = beat * 4, bars = 8, out = buf(bar * bars), step = beat / 4, s;
  for (var b = 0; b < bars; b++) {
    var ch = opts.chords[Math.floor(b / 2) % opts.chords.length], t0 = b * bar;
    for (s = 0; s < 16; s++) {
      var t = t0 + s * step;
      // sixteenth hats, accented on the beat, with an open hat on every off-beat
      mNoise(out, t, 0.03, 0.12 * (s % 4 === 0 ? 1.3 : (s % 2 ? 0.6 : 0.9)), 90, 10500, 7000);
      if (s % 4 === 2) mNoise(out, t, 0.14, 0.14, 18, 10000, 6000);
      if (opts.kick2[s]) kick(out, t, 0.55 * opts.kick2[s]);
      // octave-pumping bass on the eighths
      if (s % 2 === 0) mTone(out, t, step * 1.6, hz(ch[0] - (s % 4 === 0 ? 24 : 12)), 2, 0.26, 0.004, 9, 640);
      // racing arpeggio two octaves above the chord
      mTone(out, t, step * 1.4, hz(ch[(s * 3 + b) % ch.length] + 24), opts.arpWave, 0.055, 0.003, 14, 4200);
    }
    if (b % 4 === 3) {
      // snare roll, falling toms and a riser into the next phrase
      for (s = 8; s < 16; s++) {
        mNoise(out, t0 + s * step, 0.09, 0.05 + 0.26 * (s - 7) / 8, 30, 6500, 900);
        if (s >= 12) drum(out, t0 + s * step, 0.42, 150 - (s - 12) * 22, 90, 24, 12, 0.2);
      }
      noise(out, t0 + bar * 0.5, bar * 0.5, 0.2, bar * 0.47, 40, 1500, 9500, 2500);
    }
  }
  for (var i = 0; i < out.length; i++) { var v = out[i] * opts.gain; out[i] = v / (1 + Math.abs(v) * 0.6); }
  return out;
}

var BATTLE_CHORDS = [[50, 53, 57, 60], [46, 50, 53, 57], [53, 57, 60, 64], [48, 52, 55, 58]];   // Dm7  Bbmaj7  Fmaj7  C7
var BOSS_CHORDS = [[47, 50, 54, 57], [48, 52, 55, 60], [52, 55, 59, 62], [54, 58, 61, 64]];     // Bm7  C (flat two)  Em7  F#7

/** music name -> name of its intensity layer (only generated for the WebAudio back-end) */
var LAYERS = { battle: 'battle_hi', boss: 'boss_hi' };

var MUSIC = {
  menu: function () {
    return makeLoop({
      bpm: 92, seed: 11, gain: 1.0, pad: 0.085, padHi: true, bass: 0.3, arp: 0.13, arpWave: 3, drum: 0.5,
      chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66]],
      kick: [1, 0, 0, 0, 0, 0, 0, 0.6, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
      bassPat: [0, -1, -1, 0, -1, -1, 0, -1, -1, -1, 0, -1, 1, -1, -1, -1],
      arpPat: [0, -1, 2, -1, 1, -1, 3, -1, 2, -1, 4, -1, 1, -1, 2, -1, 0, -1, 2, -1, 3, -1, 5, -1, 4, -1, 2, -1, 1, 2, -1, -1]
    });
  },
  battle: function () {
    return makeLoop({
      bpm: 128, seed: 23, gain: 1.05, pad: 0.06, padHi: false, bass: 0.36, arp: 0.12, arpWave: 1, drum: 0.62,
      chords: BATTLE_CHORDS,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0.7, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.5],
      hat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
      bassPat: [0, -1, 0, 0, -1, 0, -1, 0, 0, -1, 0, 0, -1, 1, 2, -1],
      arpPat: [0, 2, 1, 2, 3, 2, 1, 2, 4, 2, 3, 2, 1, 2, 0, 2, 0, 2, 1, 3, 4, 3, 1, 3, 5, 3, 4, 3, 2, 1, 0, -1]
    });
  },
  battle_hi: function () {
    return makeLayer({ bpm: 128, gain: 1.2, arpWave: 1, chords: BATTLE_CHORDS, kick2: [0, 0, 0.7, 0, 0, 0, 0, 0.6, 0, 0, 0.7, 0, 0, 0, 0, 0.8] });
  },
  // boss duels: B minor with a flat-two chord, half-time drums, an insistent bass ostinato and a sparse, uneasy lead
  boss: function () {
    return makeLoop({
      bpm: 116, seed: 41, gain: 1.05, pad: 0.075, padHi: false, bass: 0.4, arp: 0.1, arpWave: 2, drum: 0.66, dark: 0.11,
      chords: BOSS_CHORDS,
      kick: [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.5, 0, 0, 0, 0.7, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0.4],
      hat: [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 1, 1, 0, 2, 0],
      bassPat: [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 1, 0, 2],
      arpPat: [0, -1, -1, 3, -1, -1, 2, -1, -1, 1, -1, -1, 3, -1, -1, -1, 0, -1, -1, 4, -1, -1, 2, -1, -1, 5, -1, -1, 3, -1, 2, -1]
    });
  },
  boss_hi: function () {
    return makeLayer({ bpm: 116, gain: 1.2, arpWave: 2, chords: BOSS_CHORDS, kick2: [0, 0, 0, 0.7, 0, 0, 0, 0, 0.8, 0, 0, 0, 0, 0.6, 0, 0] });
  }
};

/* ------------------------------------------------------------------ playback */

// How much of the shared reverb a one-shot gets when played with A.play: 1 = a little, 2 = more.
// Interface sounds stay dry. Anything played with A.play3d gets at least level 1.
var WET = {
  medal1: 1, medal2: 1, medal3: 2, shardwarn: 2, shardland: 2, shardget: 1, overend: 1, story: 2,
  roundwin: 1, roundlose: 1, victory: 2, defeat: 2, levelup: 1, unlock: 1, capsule: 1,
  shotgun: 1, sniper: 2, heavy: 1, launch: 1, explode: 2, smash: 1, kill: 1, death: 1, stun: 1, pad: 1, heal: 1
};

var A = {
  ready: false,
  ctx: null,          // WebAudio context
  mode: 'none',       // 'web' | 'inner' | 'none'
  buffers: {},        // name -> AudioBuffer (web)
  inner: {},          // name -> { path } (WAV fallback)
  sfxVol: 0.8, musicVol: 0.5,
  sfxGain: null, musicGain: null, layerGain: null,
  revLo: null, revHi: null, comp: null, panKind: 0,
  musicSrc: null, layerSrc: null, musicName: null, musicWanted: null,
  intensity: 0, _sentK: -1, _wantK: 0, _curK: 0, _timer: 0, _noWhen: false,
  lastPlay: {},
  queue: [], total: 0,
  listener: [0, 0, 0], listenerYaw: null,
  muted: false
};

function setParam(p, v) { if (p && typeof p === 'object' && 'value' in p) p.value = v; }

/** Master limiter: everything goes through it so a burst of overlapping sounds cannot clip. Returns the node to feed. */
function setupMaster(ctx) {
  var out = ctx.destination;
  try {
    if (ctx.createDynamicsCompressor) {
      var comp = ctx.createDynamicsCompressor();
      // set up as a limiter: single sounds pass almost untouched, only pile-ups are pulled down
      setParam(comp.threshold, -4); setParam(comp.knee, 4); setParam(comp.ratio, 20);
      setParam(comp.attack, 0.001); setParam(comp.release, 0.12);
      var post = ctx.createGain();
      post.gain.value = 0.84;      // browsers add make-up gain to a compressor; this keeps quiet sounds at the level they had
      comp.connect(post); post.connect(ctx.destination);
      A.comp = comp;
      out = comp;
    }
  } catch (e) { A.comp = null; out = ctx.destination; }
  return out;
}

/**
 * Shared reverb: a convolver with a generated impulse (decaying noise that darkens over 0.8 s), or a few
 * feedback delays where convolution is missing. Sounds reach it through two send levels (revLo / revHi).
 */
function setupReverb(ctx) {
  try {
    var input = ctx.createGain(), wet = ctx.createGain(), ok = false, i, c;
    input.gain.value = 1; wet.gain.value = 1;
    if (ctx.createConvolver) {
      try {
        var rate = ctx.sampleRate || 44100, len = Math.floor(rate * 0.8), pre = Math.floor(rate * 0.012), ir;
        try { ir = ctx.createBuffer(2, len, rate); } catch (e0) { ir = ctx.createBuffer(1, len, rate); }
        for (c = 0; c < ir.numberOfChannels; c++) {
          var d = new Float32Array(len), y = 0, sum = 0, dk = Math.exp(-6.2 / rate), env = 1;
          for (i = pre; i < len; i++) {
            var lp = 0.75 - 0.6 * (i / len);                 // the tail loses its highs as it fades
            y += lp * (Math.random() * 2 - 1 - y);
            d[i] = y * env;
            env *= dk;
          }
          // a few early reflections give the room a size
          d[pre + Math.floor(rate * (0.011 + c * 0.004))] += 0.5;
          d[pre + Math.floor(rate * (0.023 - c * 0.003))] -= 0.38;
          d[pre + Math.floor(rate * 0.041)] += 0.26;
          for (i = 0; i < len; i++) sum += d[i] * d[i];
          sum = 1 / Math.sqrt(sum || 1);                     // unit energy: wet level = send level
          for (i = 0; i < len; i++) d[i] *= sum;
          if (ir.copyToChannel) ir.copyToChannel(d, c); else ir.getChannelData(c).set(d);
        }
        var conv = ctx.createConvolver();
        try { conv.normalize = false; } catch (e1) {}
        conv.buffer = ir;
        input.connect(conv); conv.connect(wet);
        ok = true;
      } catch (e2) { ok = false; }
    }
    if (!ok && ctx.createDelay) {
      var times = [0.061, 0.089, 0.127];
      for (i = 0; i < times.length; i++) {
        var dl = ctx.createDelay(0.5), fb = ctx.createGain();
        dl.delayTime.value = times[i]; fb.gain.value = 0.4;
        input.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet);
      }
      wet.gain.value = 0.5;
      ok = true;
    }
    if (!ok) return;
    wet.connect(A.sfxGain);
    A.revLo = ctx.createGain(); A.revLo.gain.value = 0.17; A.revLo.connect(input);
    A.revHi = ctx.createGain(); A.revHi.gain.value = 0.34; A.revHi.connect(input);
  } catch (e) { A.revLo = null; A.revHi = null; }
}

/**
 * opts (optional): { fx: false } turns the WebAudio extras off (master compressor, reverb, panning)
 * and leaves the plain signal path of the first release.
 */
A.init = function (sfxVol, musicVol, opts) {
  A.sfxVol = sfxVol; A.musicVol = musicVol;
  var fx = !(opts && opts.fx === false);
  var ctx = P.createWebAudio();
  if (ctx && ctx.createBuffer && ctx.createBufferSource && ctx.createGain) {
    try {
      A.ctx = ctx;
      var out = fx ? setupMaster(ctx) : ctx.destination;
      A.sfxGain = ctx.createGain(); A.sfxGain.gain.value = sfxVol; A.sfxGain.connect(out);
      A.musicGain = ctx.createGain(); A.musicGain.gain.value = musicVol * 0.5; A.musicGain.connect(out);
      A.layerGain = ctx.createGain(); A.layerGain.gain.value = 0; A.layerGain.connect(A.musicGain);
      A.mode = 'web';
      if (fx) {
        setupReverb(ctx);
        A.panKind = ctx.createStereoPanner ? 1 : (ctx.createPanner ? 2 : 0);
      }
    } catch (e) { A.ctx = null; A.mode = 'none'; }
  }
  if (A.mode === 'none') {
    // older clients: synthesize WAV files into the user-data folder and play them with InnerAudioContext
    var probe = P.createInnerAudio();
    if (probe) { A.mode = 'inner'; try { if (probe.destroy) probe.destroy(); } catch (e2) {} }
  }
  var k, layer = {};
  for (k in LAYERS) layer[LAYERS[k]] = 1;
  if (A.mode !== 'none') {                 // with no audio back-end at all there is nothing worth generating
    for (k in SFX) A.queue.push(['s', k]);
    for (k in MUSIC) { if (A.mode === 'web' || !layer[k]) A.queue.push(['m', k]); }   // intensity layers need WebAudio
  }
  A.total = A.queue.length;
  P.onHide(function () { A.suspend(); });
  P.onShow(function () { A.resume(); });
  if (typeof wx !== 'undefined' && wx.onAudioInterruptionEnd) { try { wx.onAudioInterruptionEnd(function () { A.resume(); }); } catch (e) {} }
};

function toAudioBuffer(pcm) {
  var ctx = A.ctx, b;
  try {
    b = ctx.createBuffer(1, pcm.length, SR);
    if (b.sampleRate !== SR) throw new Error('rate');
  } catch (e) {
    // resample to the context rate
    var rate = ctx.sampleRate || 44100, n = Math.floor(pcm.length * rate / SR);
    var up = new Float32Array(n), k = SR / rate;
    for (var i = 0; i < n; i++) { var x = i * k, i0 = Math.floor(x), f = x - i0; up[i] = pcm[i0] * (1 - f) + (pcm[Math.min(pcm.length - 1, i0 + 1)] || 0) * f; }
    b = ctx.createBuffer(1, n, rate);
    pcm = up;
  }
  if (b.copyToChannel) b.copyToChannel(pcm, 0); else b.getChannelData(0).set(pcm);
  return b;
}

function wavFile(pcm) {
  var n = pcm.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
  function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (var i = 0; i < n; i++) { var s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return ab;
}

/** Generate pending sounds for up to `ms` milliseconds. Returns progress 0..1. */
A.genStep = function (ms) {
  var t0 = P.now();
  while (A.queue.length && P.now() - t0 < ms) {
    var q = A.queue.shift(), name = q[1];
    try {
      var pcm = q[0] === 's' ? SFX[name]() : MUSIC[name]();
      var key = (q[0] === 'm' ? 'm_' : '') + name;
      if (A.mode === 'web') A.buffers[key] = toAudioBuffer(pcm);
      else if (A.mode === 'inner') {
        var path = P.writeUserFile('sf_' + key + '.wav', wavFile(pcm));
        if (path) A.inner[key] = { path: path };
      }
    } catch (e) { /* a failed sound simply stays silent */ }
  }
  if (!A.queue.length && !A.ready) {
    A.ready = true;
    if (A.musicWanted) { var w = A.musicWanted; A.musicName = null; A.music(w); }
  }
  return A.total ? 1 - A.queue.length / A.total : 1;
};

/**
 * Where the player's ears are. yaw (optional, radians, the camera's own yaw: 0 looks down -Z, positive turns
 * left) lets positional sounds pan left and right; a call without it means "no direction", and positional
 * sounds then only get quieter with distance.
 */
A.setListener = function (x, y, z, yaw) {
  A.listener[0] = x; A.listener[1] = y; A.listener[2] = z;
  A.listenerYaw = (typeof yaw === 'number' && yaw === yaw) ? yaw : null;
};

/** Stereo placement node for one sound, or null when the device has none. pan: -1 left .. 1 right. */
function makePan(ctx, pan) {
  try {
    if (A.panKind === 1) {
      var sp = ctx.createStereoPanner();
      sp.pan.value = pan;
      return sp;
    }
    if (A.panKind === 2) {
      // older devices: a 3D panner placed on a circle around the head gives the same left / right balance
      var pn = ctx.createPanner(), px = Math.sin(pan * Math.PI / 2), pz = -Math.cos(pan * Math.PI / 2);
      pn.panningModel = 'equalpower';
      pn.rolloffFactor = 0;                       // distance is already handled by the volume
      if (pn.positionX && 'value' in pn.positionX) { pn.positionX.value = px; pn.positionY.value = 0; pn.positionZ.value = pz; }
      else pn.setPosition(px, 0, pz);
      return pn;
    }
  } catch (e) { A.panKind = 0; }
  return null;
}

function playOne(name, vol, rate, pan, wet) {
  if (A.muted || A.sfxVol <= 0.001) return;
  vol = vol === undefined ? 1 : vol;
  if (vol <= 0.01) return;
  var now = P.now();
  if (A.lastPlay[name] && now - A.lastPlay[name] < 28) return;
  A.lastPlay[name] = now;
  if (A.mode === 'web') {
    var b = A.buffers[name];
    if (!b) return;
    try {
      var ctx = A.ctx;
      var src = ctx.createBufferSource();
      src.buffer = b;
      if (rate && src.playbackRate) src.playbackRate.value = rate;
      var g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g);
      var pn = (pan && A.panKind) ? makePan(ctx, pan) : null;
      if (pn) {
        // a panner lowers both sides towards the middle; undo that so the near ear always hears the full
        // volume and only the far ear gets quieter
        var pa = (pan + 1) * Math.PI / 4;
        g.gain.value = vol / Math.max(Math.cos(pa), Math.sin(pa));
        g.connect(pn); pn.connect(A.sfxGain);
      } else g.connect(A.sfxGain);
      if (wet && A.revLo) g.connect(wet > 1 ? A.revHi : A.revLo);
      src.start(0);
    } catch (e) {}
  } else if (A.mode === 'inner') {
    var s = A.inner[name];
    if (!s) return;
    try {
      var pool = A.pool || (A.pool = []), c = null, pi;
      for (pi = 0; pi < pool.length; pi++) if (pool[pi].name === name && now - pool[pi].t > 120) { c = pool[pi]; break; }
      if (!c && pool.length < 8) { var ic = P.createInnerAudio(); if (!ic) return; c = { ctx: ic, name: '', t: 0 }; pool.push(c); }
      if (!c) { c = pool[0]; for (pi = 1; pi < pool.length; pi++) if (pool[pi].t < c.t) c = pool[pi]; }   // reuse the least recently used
      c.t = now;
      try { c.ctx.stop(); } catch (e5) {}
      if (c.name !== name) { c.ctx.src = s.path; c.name = name; }
      c.ctx.volume = Math.max(0, Math.min(1, vol * A.sfxVol));
      c.ctx.play();
    } catch (e2) {}
  }
}

A.play = function (name, vol, rate) { playOne(name, vol, rate, 0, WET[name] || 0); };

/** Positional one-shot: quieter with distance, panned to its side of the listener, with a touch of room. */
A.play3d = function (name, x, y, z, vol, rate) {
  var dx = x - A.listener[0], dy = y - A.listener[1], dz = z - A.listener[2];
  var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  var k = 1 / (1 + d * d / 220);
  if (d > 70) return;
  var pan = 0, yaw = A.listenerYaw;
  if (yaw !== null && A.panKind) {
    var hd = Math.sqrt(dx * dx + dz * dz);
    if (hd > 0.3) pan = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / hd * Math.min(1, hd / 1.5) * 0.8;
    if (pan > -0.06 && pan < 0.06) pan = 0;
  }
  var wet = WET[name] || 1;
  playOne(name, (vol === undefined ? 1 : vol) * k, rate, pan, d > 14 ? 2 : wet);
};

/* --- music --- */

function stopSrc(src) { if (src) { try { src.stop(0); } catch (e) {} try { src.disconnect(); } catch (e2) {} } }

function startLoop(buffer, dest, when) {
  var src = A.ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  src.connect(dest);
  if (A._noWhen) src.start(0);
  else { try { src.start(when); } catch (e) { A._noWhen = true; src.start(0); } }
  return src;
}

/** Devices without parameter automation: walk the layer volume to its target on a timer (about 0.6 s). */
function stepLayer() {
  A._timer = 0;
  if (!A.layerGain) return;
  var d = A._wantK - A._curK;
  if (d > -0.01 && d < 0.01) A._curK = A._wantK; else A._curK += d * 0.22;
  try { A.layerGain.gain.value = A._curK; } catch (e) {}
  if (A._curK !== A._wantK) A._timer = setTimeout(stepLayer, 50);
}

/**
 * Move the layer's volume towards the wanted intensity. Cheap to call every frame: it only talks to the
 * audio engine when the target really changed. `snap` sets the level at once (a loop just started or stopped).
 */
function applyIntensity(snap) {
  if (A.mode !== 'web' || !A.layerGain) return;
  var target = A.layerSrc ? Math.pow(A.intensity, 1.3) * 1.2 : 0;
  var diff = target - A._sentK;
  if (!snap && diff > -0.012 && diff < 0.012 && !(target === 0 && A._sentK !== 0)) return;
  var g = A.layerGain.gain, ctx = A.ctx;
  A._sentK = target; A._wantK = target;
  try {
    var auto = g.setTargetAtTime && typeof ctx.currentTime === 'number';
    if (auto && g.cancelScheduledValues) g.cancelScheduledValues(ctx.currentTime);
    if (snap) { A._curK = target; g.value = target; }
    else if (auto) g.setTargetAtTime(target, ctx.currentTime, 0.2);       // 0.2 s time constant: about 0.6 s to settle
    else if (typeof setTimeout === 'function') { if (!A._timer) A._timer = setTimeout(stepLayer, 50); }
    else { A._curK = target; g.value = target; }
  } catch (e) {}
}

/**
 * How heated the fight is, 0..1. With WebAudio the battle and boss loops have a second, busier layer
 * playing in step with them; this sets how loud that layer is, smoothed over roughly 0.6 s.
 * The WAV fallback plays the base loop only, so there this just remembers the value.
 */
A.setIntensity = function (k) {
  if (!(k > 0)) k = 0; else if (k > 1) k = 1;
  A.intensity = k;
  applyIntensity(false);
};

/** Switch the looping music: 'menu', 'battle', 'boss', or null / an unknown name for silence. */
A.music = function (name) {
  A.musicWanted = name;
  if (!A.ready || A.musicName === name) return;
  A.musicName = name;
  if (A.mode === 'web') {
    try {
      stopSrc(A.musicSrc); stopSrc(A.layerSrc);
      A.musicSrc = null; A.layerSrc = null;
      var b = name ? A.buffers['m_' + name] : null;
      if (b) {
        var ctx = A.ctx, when = (typeof ctx.currentTime === 'number' ? ctx.currentTime : 0) + 0.03;
        A.musicSrc = startLoop(b, A.musicGain, when);
        // the layer starts on the very same sample, so the two loops never drift apart
        var lb = LAYERS[name] ? A.buffers['m_' + LAYERS[name]] : null;
        if (lb) A.layerSrc = startLoop(lb, A.layerGain, when);
      }
    } catch (e3) {}
    applyIntensity(true);
  } else if (A.mode === 'inner') {
    try {
      // one shared player for all music keeps the number of InnerAudioContexts at 9 (8 effects + 1 music)
      var c = A.musicCtx;
      if (c) { try { c.stop(); } catch (e5) {} }
      A.musicSrc = null;
      var s = name ? A.inner['m_' + name] : null;
      if (!s) return;
      if (!c) { c = P.createInnerAudio(); if (!c) return; A.musicCtx = c; }
      c.src = s.path; c.loop = true;
      c.volume = Math.max(0, Math.min(1, A.musicVol * 0.5));
      if (A.musicVol > 0.001) c.play();
      A.musicSrc = c;
    } catch (e4) {}
  }
};

A.setVolumes = function (sfx, music) {
  A.sfxVol = sfx; A.musicVol = music;
  try {
    if (A.mode === 'web') { A.sfxGain.gain.value = sfx; A.musicGain.gain.value = music * 0.5; }
    else if (A.mode === 'inner' && A.musicSrc) {
      A.musicSrc.volume = Math.max(0, Math.min(1, music * 0.5));
      if (music <= 0.001) A.musicSrc.pause(); else A.musicSrc.play();
    }
  } catch (e) {}
};

/** Duck the music briefly (victory stingers etc.). k = 0..1 multiplier. */
A.duck = function (k) {
  try { if (A.mode === 'web') A.musicGain.gain.value = A.musicVol * 0.5 * k; } catch (e) {}
};

A.suspend = function () {
  A.muted = true;
  try {
    if (A.mode === 'web' && A.ctx.suspend) A.ctx.suspend();
    else if (A.mode === 'inner' && A.musicSrc) A.musicSrc.pause();
  } catch (e) {}
};

A.resume = function () {
  A.muted = false;
  try {
    if (A.mode === 'web' && A.ctx.resume) A.ctx.resume();
    else if (A.mode === 'inner' && A.musicSrc && A.musicVol > 0.001) A.musicSrc.play();
  } catch (e) {}
};

module.exports = A;
