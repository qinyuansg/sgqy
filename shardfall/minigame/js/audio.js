'use strict';
/**
 * Audio: every sound effect and both music loops are synthesised in code at start-up
 * (original compositions, no audio files). Playback uses WeChat's WebAudio context when it exists
 * and falls back to InnerAudioContext + generated WAV files otherwise.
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
  var ph = 0, ratio = f1 / f0;
  for (var i = 0; i < len; i++) {
    var k = i0 + i;
    if (k >= n) break;
    var t = i / SR, u = i / len;
    var f = f0 * Math.pow(ratio, u);
    if (vib) f *= 1 + vib * Math.sin(TAU * (vibHz || 6) * t);
    ph += f / SR;
    if (ph > 1) ph -= 1;
    var s;
    if (wave === 0) s = Math.sin(TAU * ph);
    else if (wave === 1) s = ph < 0.5 ? 0.7 : -0.7;
    else if (wave === 2) s = (ph * 2 - 1) * 0.75;
    else s = (ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4);
    var env = (atk > 0 && t < atk) ? t / atk : Math.exp(-(t - (atk || 0)) * decay);
    var tail = u > 0.92 ? (1 - u) / 0.08 : 1;
    out[k] += s * vol * env * tail;
  }
}

/** Add filtered noise. Low-pass cutoff sweeps from lp0 to lp1 (Hz); hp > 0 removes lows. */
function noise(out, t0, dur, vol, atk, decay, lp0, lp1, hp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var y = 0, h = 0, px = 0, ratio = lp1 / lp0;
  var hk = hp ? Math.exp(-TAU * hp / SR) : 0;
  for (var i = 0; i < len; i++) {
    var k = i0 + i;
    if (k >= n) break;
    var t = i / SR, u = i / len;
    var fc = lp0 * Math.pow(ratio, u);
    var a = 1 - Math.exp(-TAU * Math.min(fc, SR * 0.45) / SR);
    var x = Math.random() * 2 - 1;
    y += a * (x - y);
    var s = y;
    if (hp) { h = hk * (h + s - px); px = s; s = h; }
    var env = (atk > 0 && t < atk) ? t / atk : Math.exp(-(t - (atk || 0)) * decay);
    var tail = u > 0.9 ? (1 - u) / 0.1 : 1;
    out[k] += s * vol * env * tail;
  }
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
  rifle: function () { var o = buf(0.2); noise(o, 0, 0.18, 0.9, 0, 26, 6500, 700); tone(o, 0, 0.1, 210, 60, 1, 0.45, 0.001, 30); tone(o, 0, 0.03, 2400, 900, 2, 0.2, 0, 80); return finish(o, 1.1); },
  smg: function () { var o = buf(0.14); noise(o, 0, 0.12, 0.85, 0, 36, 8000, 1300); tone(o, 0, 0.07, 290, 110, 1, 0.4, 0.001, 40); return finish(o, 1.1); },
  smg2: function () { var o = buf(0.11); noise(o, 0, 0.1, 0.8, 0, 46, 9000, 1800); tone(o, 0, 0.05, 380, 160, 3, 0.4, 0.001, 50); return finish(o, 1.1); },
  burst: function () { var o = buf(0.18); noise(o, 0, 0.16, 0.85, 0, 30, 7500, 900); tone(o, 0, 0.09, 250, 80, 1, 0.42, 0.001, 32); tone(o, 0, 0.05, 1800, 700, 3, 0.2, 0, 60); return finish(o, 1.1); },
  shotgun: function () { var o = buf(0.5); noise(o, 0, 0.45, 1.1, 0, 10, 4200, 260); tone(o, 0, 0.3, 130, 38, 0, 0.8, 0.001, 10); noise(o, 0.0, 0.06, 0.6, 0, 60, 9000, 4000); return finish(o, 1.15); },
  sniper: function () { var o = buf(0.75); noise(o, 0, 0.7, 1.0, 0, 7, 9000, 300); tone(o, 0, 0.5, 100, 28, 0, 0.8, 0.001, 7); tone(o, 0, 0.16, 2600, 500, 2, 0.3, 0.001, 22); return finish(o, 1.15); },
  pistol: function () { var o = buf(0.16); noise(o, 0, 0.14, 0.8, 0, 32, 7000, 1000); tone(o, 0, 0.08, 340, 120, 3, 0.5, 0.001, 34); return finish(o, 1.1); },
  heavy: function () { var o = buf(0.4); noise(o, 0, 0.36, 1.0, 0, 13, 5200, 360); tone(o, 0, 0.26, 150, 42, 0, 0.8, 0.001, 12); tone(o, 0, 0.05, 1500, 500, 1, 0.2, 0, 60); return finish(o, 1.15); },
  launch: function () { var o = buf(0.5); noise(o, 0, 0.45, 0.6, 0.05, 7, 500, 3200, 150); tone(o, 0, 0.4, 90, 210, 2, 0.4, 0.02, 7); tone(o, 0, 0.1, 160, 60, 0, 0.7, 0.001, 22); return finish(o); },
  explode: function () { var o = buf(1.2); noise(o, 0, 1.1, 1.3, 0, 4.5, 3500, 110); tone(o, 0, 0.8, 75, 24, 0, 1.0, 0.001, 5); noise(o, 0.02, 0.2, 0.7, 0, 25, 9000, 2000); return finish(o, 1.2); },
  slash: function () { var o = buf(0.2); noise(o, 0, 0.18, 0.6, 0.05, 22, 1400, 7500, 700); return finish(o); },
  slash2: function () { var o = buf(0.32); noise(o, 0, 0.26, 0.45, 0.06, 15, 1000, 6500, 500); tone(o, 0, 0.3, 620, 210, 2, 0.26, 0.03, 9, 0.05, 30); return finish(o); },
  smash: function () { var o = buf(0.5); tone(o, 0, 0.4, 110, 32, 0, 1.0, 0.001, 9); noise(o, 0, 0.35, 0.8, 0, 13, 2600, 200); return finish(o, 1.1); },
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
  dash: function () { var o = buf(0.36); noise(o, 0, 0.32, 0.7, 0.03, 10, 700, 6000, 300); tone(o, 0, 0.26, 180, 900, 2, 0.22, 0.01, 10); return finish(o); },
  stun: function () { var o = buf(0.7); tone(o, 0, 0.5, 1500, 180, 1, 0.3, 0.001, 6, 0.2, 40); noise(o, 0, 0.4, 0.6, 0, 9, 8000, 900, 500); tone(o, 0, 0.6, 3100, 3000, 0, 0.2, 0.001, 5); return finish(o); },
  whoosh: function () { var o = buf(0.7); noise(o, 0, 0.65, 0.5, 0.3, 8, 400, 4000, 200); return finish(o); }
};

/* --------------------------------------------------------------------- music */

/** Wrap-around add so tails loop seamlessly. */
function mTone(out, t0, dur, f, wave, vol, atk, decay, lp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var ph = Math.random(), y = 0;
  var a = lp ? 1 - Math.exp(-TAU * lp / SR) : 1;
  for (var i = 0; i < len; i++) {
    var t = i / SR, u = i / len;
    ph += f / SR;
    if (ph > 1) ph -= 1;
    var s;
    if (wave === 0) s = Math.sin(TAU * ph);
    else if (wave === 1) s = ph < 0.5 ? 0.7 : -0.7;
    else if (wave === 2) s = (ph * 2 - 1) * 0.75;
    else s = (ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4);
    if (lp) { y += a * (s - y); s = y; }
    var env = (atk > 0 && t < atk) ? t / atk : Math.exp(-(t - atk) * decay);
    var tail = u > 0.9 ? (1 - u) / 0.1 : 1;
    out[(i0 + i) % n] += s * vol * env * tail;
  }
}

function mNoise(out, t0, dur, vol, decay, lp, hp) {
  var n = out.length, i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  var y = 0, h = 0, px = 0;
  var a = 1 - Math.exp(-TAU * lp / SR), hk = hp ? Math.exp(-TAU * hp / SR) : 0;
  for (var i = 0; i < len; i++) {
    var x = Math.random() * 2 - 1;
    y += a * (x - y);
    var s = y;
    if (hp) { h = hk * (h + s - px); px = s; s = h; }
    out[(i0 + i) % n] += s * vol * Math.exp(-(i / SR) * decay);
  }
}

function kick(out, t, vol) {
  var n = out.length, i0 = Math.floor(t * SR), len = Math.floor(0.22 * SR), ph = 0;
  for (var i = 0; i < len; i++) {
    var tt = i / SR;
    var f = 46 + 110 * Math.exp(-tt * 34);
    ph += f / SR;
    out[(i0 + i) % n] += Math.sin(TAU * ph) * vol * Math.exp(-tt * 13);
  }
}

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
  }
  // gentle master: soft clip
  for (var i = 0; i < out.length; i++) { var v = out[i] * opts.gain; out[i] = v / (1 + Math.abs(v) * 0.6); }
  return out;
}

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
      chords: [[50, 53, 57, 60], [46, 50, 53, 57], [53, 57, 60, 64], [48, 52, 55, 58]],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0.7, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.5],
      hat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
      bassPat: [0, -1, 0, 0, -1, 0, -1, 0, 0, -1, 0, 0, -1, 1, 2, -1],
      arpPat: [0, 2, 1, 2, 3, 2, 1, 2, 4, 2, 3, 2, 1, 2, 0, 2, 0, 2, 1, 3, 4, 3, 1, 3, 5, 3, 4, 3, 2, 1, 0, -1]
    });
  }
};

/* ------------------------------------------------------------------ playback */

var A = {
  ready: false,
  ctx: null,          // WebAudio context
  mode: 'none',       // 'web' | 'inner' | 'none'
  buffers: {},        // name -> AudioBuffer (web) or Float32Array pending (inner)
  inner: {},          // name -> { ctxs: [], i: 0 }
  sfxVol: 0.8, musicVol: 0.5,
  sfxGain: null, musicGain: null,
  musicSrc: null, musicName: null, musicWanted: null,
  lastPlay: {},
  queue: [], total: 0,
  listener: [0, 0, 0],
  muted: false
};

A.init = function (sfxVol, musicVol) {
  A.sfxVol = sfxVol; A.musicVol = musicVol;
  var ctx = P.createWebAudio();
  if (ctx && ctx.createBuffer && ctx.createBufferSource && ctx.createGain) {
    try {
      A.ctx = ctx;
      A.sfxGain = ctx.createGain(); A.sfxGain.gain.value = sfxVol; A.sfxGain.connect(ctx.destination);
      A.musicGain = ctx.createGain(); A.musicGain.gain.value = musicVol * 0.5; A.musicGain.connect(ctx.destination);
      A.mode = 'web';
    } catch (e) { A.ctx = null; A.mode = 'none'; }
  }
  if (A.mode === 'none') {
    // older clients: synthesize WAV files into the user-data folder and play them with InnerAudioContext
    var probe = P.createInnerAudio();
    if (probe) { A.mode = 'inner'; try { if (probe.destroy) probe.destroy(); } catch (e2) {} }
  }
  var k;
  for (k in SFX) A.queue.push(['s', k]);
  for (k in MUSIC) A.queue.push(['m', k]);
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
        if (path) A.inner[key] = { path: path, ctxs: [], i: 0 };
      }
    } catch (e) { /* a failed sound simply stays silent */ }
  }
  if (!A.queue.length && !A.ready) {
    A.ready = true;
    if (A.musicWanted) { var w = A.musicWanted; A.musicName = null; A.music(w); }
  }
  return A.total ? 1 - A.queue.length / A.total : 1;
};

A.setListener = function (x, y, z) { A.listener[0] = x; A.listener[1] = y; A.listener[2] = z; };

A.play = function (name, vol, rate) {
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
      src.connect(g); g.connect(A.sfxGain);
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
};

/** Positional one-shot: volume falls off with distance from the listener. */
A.play3d = function (name, x, y, z, vol, rate) {
  var dx = x - A.listener[0], dy = y - A.listener[1], dz = z - A.listener[2];
  var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  var k = 1 / (1 + d * d / 220);
  if (d > 70) return;
  A.play(name, (vol === undefined ? 1 : vol) * k, rate);
};

A.music = function (name) {
  A.musicWanted = name;
  if (!A.ready || A.musicName === name) return;
  A.musicName = name;
  if (A.mode === 'web') {
    try {
      if (A.musicSrc) { try { A.musicSrc.stop(0); } catch (e) {} A.musicSrc = null; }
      if (!name) return;
      var b = A.buffers['m_' + name];
      if (!b) return;
      var src = A.ctx.createBufferSource();
      src.buffer = b; src.loop = true;
      src.connect(A.musicGain);
      src.start(0);
      A.musicSrc = src;
    } catch (e3) {}
  } else if (A.mode === 'inner') {
    try {
      if (A.musicSrc) { A.musicSrc.stop(); A.musicSrc = null; }
      if (!name) return;
      var s = A.inner['m_' + name];
      if (!s) return;
      var c = s.ctxs[0];
      if (!c) { c = P.createInnerAudio(); if (!c) return; c.src = s.path; c.loop = true; s.ctxs[0] = c; }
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
