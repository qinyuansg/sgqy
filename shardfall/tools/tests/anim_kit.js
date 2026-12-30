'use strict';
/** Shared helpers of the animation tests and picture tools: load clips.bin, sample a clip, plain forward kinematics. */
var fs = require('fs');
var SFA = require('../../minigame/js/sfa');

function open(path) {
  var b = fs.readFileSync(path), f = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  while (!f.step(0)) { /* all at once */ }
  return f;
}

/** clips.bin -> {joints, parent, pos, clips: {name: {n, loop, vel, dur, q: Int16Array, h: Float32Array}}} */
function loadClips(path) {
  var f = open(path), d = f.doc, k;
  for (k in d.clips) { var c = d.clips[k]; c.q = SFA.stream(f, c.q); c.h = SFA.stream(f, c.h); if (!c.dur) c.dur = (c.n - (c.loop ? 0 : 1)) / d.fps; }
  return d;
}

/** Pose at u = 0..1: {q: Float64Array(4 * joints) local rotations, h: hip offset}. */
function sample(C, name, u) {
  var c = C.clips[name], nj = C.joints.length, x = c.loop ? (u - Math.floor(u)) * c.n : Math.max(0, Math.min(1, u)) * (c.n - 1), i = Math.floor(x), t = x - i, j, k;
  var a = i % c.n, b = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1), q = new Float64Array(nj * 4), h = [0, 0, 0];
  for (j = 0; j < nj; j++) {
    var d = 0, l = 0, A = (a * nj + j) * 4, B = (b * nj + j) * 4;
    for (k = 0; k < 4; k++) d += c.q[A + k] * c.q[B + k];
    d = d < 0 ? -1 : 1;
    for (k = 0; k < 4; k++) { q[j * 4 + k] = c.q[A + k] * (1 - t) + c.q[B + k] * t * d; l += q[j * 4 + k] * q[j * 4 + k]; }
    l = 1 / Math.sqrt(l);
    for (k = 0; k < 4; k++) q[j * 4 + k] *= l;
  }
  for (k = 0; k < 3; k++) h[k] = c.h[a * 3 + k] * (1 - t) + c.h[b * 3 + k] * t;
  return { q: q, h: h };
}

function qmul(o, a, b) {
  var x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0];
  var z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
  o[0] = x; o[1] = y; o[2] = z; o[3] = w;
  return o;
}

/** Bone matrices (12 per joint, bind -> model space) and joint positions of a pose. */
function bones(C, p, outPos) {
  var nj = C.joints.length, W = [], P = [], m = new Float32Array(nj * 12), j;
  for (j = 0; j < nj; j++) {
    var q = [p.q[j * 4], p.q[j * 4 + 1], p.q[j * 4 + 2], p.q[j * 4 + 3]], a = C.parent[j], b = C.pos[j];
    if (a < 0) { W[j] = q; P[j] = [b[0] + p.h[0], b[1] + p.h[1], b[2] + p.h[2]]; } else {
      W[j] = qmul([0, 0, 0, 0], W[a], q);
      var r = mat(W[a]), d = [b[0] - C.pos[a][0], b[1] - C.pos[a][1], b[2] - C.pos[a][2]];
      P[j] = [P[a][0] + r[0] * d[0] + r[1] * d[1] + r[2] * d[2], P[a][1] + r[3] * d[0] + r[4] * d[1] + r[5] * d[2], P[a][2] + r[6] * d[0] + r[7] * d[1] + r[8] * d[2]];
    }
    var R = mat(W[j]);
    for (var i = 0; i < 3; i++) {
      m[j * 12 + i * 4] = R[i * 3]; m[j * 12 + i * 4 + 1] = R[i * 3 + 1]; m[j * 12 + i * 4 + 2] = R[i * 3 + 2];
      m[j * 12 + i * 4 + 3] = P[j][i] - (R[i * 3] * b[0] + R[i * 3 + 1] * b[1] + R[i * 3 + 2] * b[2]);
    }
  }
  if (outPos) for (j = 0; j < nj; j++) outPos[j] = P[j];
  return m;
}

function mat(q) {
  var x = q[0], y = q[1], z = q[2], w = q[3];
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}

/**
 * Bytes that n frames allocate, per frame: also what is thrown away at once, and numbers with a fraction that the engine keeps on its heap
 * while they are arguments or fields (other engines do not). The difference of heapUsed would miss all that a small collection takes away in between.
 */
function garbage(run, n) {
  var ins = require('inspector'), s = new ins.Session(), sum = 0, who = {};
  s.connect(); s.post('HeapProfiler.enable');
  s.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
  run(n);
  s.post('HeapProfiler.stopSampling', function (e, o) {
    (function add(c) { var k = c.callFrame.functionName + ' ' + c.callFrame.url.split('/').pop(); if (/minigame/.test(c.callFrame.url)) { who[k] = (who[k] || 0) + c.selfSize; sum += c.selfSize; } c.children.forEach(add); })(o.profile.head);
  });
  s.disconnect();
  who = Object.keys(who).sort(function (a, b) { return who[b] - who[a]; }).slice(0, 3).map(function (k) { return k + ' ' + Math.round(who[k] / n); });
  return { bytes: sum / n, top: who.join(', ') };
}

/** Milliseconds of processor time per frame, the best of several batches: a busy machine must not make a test fail. */
function cost(run, n, batches) {
  var best = 1e9, k, t;
  for (k = 0; k < batches; k++) { t = process.cpuUsage(); run(n); t = process.cpuUsage(t); best = Math.min(best, (t.user + t.system) / 1000 / n); }
  return best;
}

module.exports = { garbage: garbage, cost: cost, open: open, loadClips: loadClips, sample: sample, bones: bones, qmul: qmul, mat: mat };
