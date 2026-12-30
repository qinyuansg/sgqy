'use strict';
/**
 * Hears js/audio.js without a loudspeaker: a browser runs the module on an OfflineAudioContext, frame by frame, and writes down what
 * would have come out. This is how the director's loudness, his changes and the mix are judged (tools/audio/look.py makes pictures).
 *
 *   node tools/audio/render.js <scene> <out.wav> [--conv] [--rate 48000]
 *
 * <scene> is a name out of SCENES or a JSON file: { place, music, sec, mood: [[t, heat, dread, hush, edge, dark], ...] (straight lines
 * between the points), calls: [[t, 'play3d', 'shot_verdict', 5, 1.5, -4, 1], ...] }. The file has four channels: everything, then the
 * music alone. The way of the phone (no convolver, no head model) is the normal one; --conv lets the browser use all it has.
 * Needs playwright with a Chromium. Prints the states of the director as JSON.
 */
var fs = require('fs'), path = require('path'), http = require('http');
var GAME = path.join(__dirname, '..', '..', 'minigame');

var SCENES = {
  // a duel of two minutes: search, a brush, a hunt, a fight to the knife, both fall silent, the shot, the last point
  duel: {
    place: 'court', music: 'battle', sec: 128,
    mood: [[0, 0, 0, 0, 0], [22, 0, 0, 0, 0], [24, 0, 0.8, 0, 0], [31.9, 0, 0.9, 0, 0], [32, 0.4, 0.9, 0, 0], [40, 0.45, 0.4, 0, 0], [41, 0.9, 0.4, 0, 0], [56, 0.95, 0.4, 0, 0], [57, 0, 0.2, 0, 0],
      [72, 0, 0.3, 0, 0], [73, 0, 0.6, 1, 0], [87.9, 0, 0.6, 1, 0], [88, 0.6, 0.6, 0, 0], [96, 0.5, 0.2, 0, 0], [97, 0, 0, 0, 0], [98, 0, 0, 0, 1], [104, 0.3, 0.5, 0, 1], [108, 1, 0.5, 0, 1], [122, 0.9, 0.5, 0, 1], [128, 0, 0, 0, 1]],
    calls: [[0.6, 'sting', 'round'], [56.4, 'sting', 'kill'], [96.4, 'sting', 'kill', 1], [98, 'sting', 'last'], [122.4, 'sting', 'win']]
  },
  warden: {
    place: 'foundry', music: 'boss', sec: 70, mood: [[0, 0, 0.3, 0, 0], [8, 0, 0.7, 0, 0], [10, 0.4, 0.5, 0, 0], [22, 0.9, 0.5, 0, 0], [45, 0.9, 0.5, 0, 0], [46, 0, 0.3, 0, 0], [70, 0, 0, 0, 0]],
    calls: [[1, 'sting', 'warden'], [45.2, 'sting', 'multi']]
  },
  menu: { place: null, music: 'menu', sec: 40, mood: [], calls: [[30, 'music', 'road']] },
  dark: { place: 'court', music: 'battle', sec: 60, mood: [[0, 0, 0, 0, 0], [9.9, 0, 0, 0, 0, 0], [10, 0, 0.3, 0, 0, 1], [25, 0, 0.6, 0, 0, 1], [26, 0.9, 0.5, 0, 0, 1], [44, 0.9, 0.5, 0, 0, 1], [45, 0, 0, 0, 0, 0], [60, 0, 0, 0, 0, 0]], calls: [[10, 'sting', 'eclipse']] }
};

/** Runs in the page. */
function run(S, src, maps, files, conv, rate) {
  var P = { onHide: function () {}, onShow: function () {}, createInnerAudio: function () { return null; }, writeUserFile: function () { return ''; } }, wall = 1000, pend = 0, tap = {};
  var C = new OfflineAudioContext(4, Math.ceil(S.sec * rate), rate), step = 128 * Math.round(rate / 62.5 / 128), dt = step / rate, k = 0;
  var hold = C.suspend.bind(C), go = C.resume.bind(C), dec = C.decodeAudioData.bind(C), state = 'running', trace = [], late = 0;
  C.suspend = C.resume = C.close = function () { return Promise.resolve(); };
  Object.defineProperty(C, 'state', { get: function () { return state; } });
  if (!conv) { C.createConvolver = undefined; C.createStereoPanner = undefined; }
  P.now = function () { return wall; };
  P.createWebAudio = function () { return C; };
  P.decodeAudio = function (c, buf, ok, no) { pend++; dec(buf.slice(0)).then(function (b) { pend--; ok(b); }, function () { pend--; no(); }); };
  var L = { need: function () { return { done: true, prog: 1, error: null }; }, step: function () {}, done: function () { return true; }, free: function () {}, drop: function () {}, raw: function (p) { return files[p] || null; }, has: function (p) { return !!files[p]; } };
  var M = { exports: {} }, mp = { exports: {} }, q = [], real = window.setTimeout.bind(window);
  new Function('module', 'exports', 'require', maps)(mp, mp.exports, function () { return {}; });
  new Function('require', 'module', 'exports', 'setTimeout', src + '\n;module.exports.inside = { bus: bus, mus: mus, dir: dir };')(function (n) { return n === './platform' ? P : n === './loader' ? L : mp.exports; }, M, M.exports, function (f, ms) { q.push([wall + (ms || 0), f]); });
  var A = M.exports, merge, D = 0, calls = (S.calls || []).slice();
  function wait() { return new Promise(function (r) { (function look() { if (pend) real(look, 1); else real(r, 0); })(); }); }
  function due() { for (var i = 0, l = q; i < l.length; i++) if (l[i][0] <= wall) { l.splice(i--, 1)[0][1](); } }
  function split(node, ch) { var g = C.createGain(), s = C.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; node.connect(g); g.connect(s); s.connect(merge, 0, ch); s.connect(merge, 1, ch + 1); }
  function mood(t) {
    var m = S.mood, i, a, b, u, o = [0, 0, 0, 0, 0];
    if (!m.length) return null;
    for (i = 0; i < m.length - 1 && m[i + 1][0] <= t; i++);
    a = m[i]; b = m[i + 1] || a; u = b === a ? 0 : (t - a[0]) / (b[0] - a[0]);
    return o.map(function (z, j) { return (a[j + 1] || 0) + ((b[j + 1] || 0) - (a[j + 1] || 0)) * u; });
  }
  function frame() {
    var t = C.currentTime, m, c;
    wall += dt * 1000; due();
    if (!D) D = t;
    m = mood(t);
    if (m) A.mood({ heat: m[0], dread: m[1], hush: m[2], edge: m[3], dark: m[4] });
    while (calls.length && calls[0][0] <= t) { c = calls.shift(); A[c[1]].apply(A, c.slice(2)); }
    A.setListener(0, 1.62, 0, 0, 0);
    c = A.inside.dir.state + ' ' + Object.keys(A.inside.mus.tracks).sort().join('+');
    if (!trace.length || trace[trace.length - 1][1] !== c) trace.push([+t.toFixed(2), c]);
    return wait();
  }
  // the graph hangs on `destination`: put a channel merger in between
  var out = C.createGain();
  merge = C.createChannelMerger(4); merge.connect(C.destination);
  Object.defineProperty(C, 'destination', { value: out, configurable: true });
  C.destination.channelCount = 2;
  split(out, 0);
  A.init(0.8, 0.5);
  split(A.inside.bus.duckHand, 2); if (A.inside.bus.sting) A.inside.bus.sting.connect(A.inside.bus.duckHand);
  return (async function () {
    for (var i = 0; i < 4000 && A.genStep(8) < 1; i++) { wall += 16; due(); await wait(); }
    if (S.place) A.space(S.place);
    A.music(S.music);
    for (i = 0; i < 400; i++) { wall += 16; due(); if (i % 40 === 0) { A.setListener(0, 1.62, 0, 0, 0); } await wait(); }
    for (k = 1; k * step < S.sec * rate; k++) hold(k * dt).then(function () { return frame().then(go); });
    var t0 = performance.now(), b = await C.startRendering(), n = b.length, all = new Int16Array(n * 4), peak = 0, ch, d, bytes, s = '';
    for (ch = 0; ch < 4; ch++) { d = b.getChannelData(ch); for (i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(d[i])); all[i * 4 + ch] = Math.max(-32767, Math.min(32767, Math.round(d[i] * 32767))); } }
    bytes = new Uint8Array(all.buffer);
    for (i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return { trace: trace, peak: peak, ms: performance.now() - t0, pcm: btoa(s), stats: A.stats() };
  })();
}

async function main() {
  var a = process.argv.slice(2), name = a[0], S = SCENES[name] || JSON.parse(fs.readFileSync(name, 'utf8')), rate = a.indexOf('--rate') > 0 ? +a[a.indexOf('--rate') + 1] : 48000, files = {}, list = ['core/sfx.bin', 'core/amb.mp3'], b, r, h;
  fs.readdirSync(path.join(GAME, 'sub/score')).forEach(function (f) { if (/mp3|bin$/.test(f)) list.push('score/' + f); });
  [S.place].forEach(function (p) { if (p) ['amb.mp3', 'ir.mp3', 'tail.bin'].forEach(function (f) { list.push(p + '/' + f); }); });
  list = list.filter(function (f) { return fs.existsSync(path.join(GAME, 'sub', f)); });
  var web = http.createServer(function (q, z) { var f = path.join(GAME, q.url.replace(/\.\./g, '')); z.setHeader('Access-Control-Allow-Origin', '*'); if (q.url === '/') { z.setHeader('Content-Type', 'text/html'); z.end('<title>render</title>'); } else z.end(fs.readFileSync(f)); }).listen(0);
  var browser = await require('playwright').chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage();
  page.on('pageerror', function (e) { console.error('[page]', e.message); }); page.on('console', function (m) { if (m.type() === 'error') console.error('[page]', m.text()); });
  await page.goto('http://127.0.0.1:' + web.address().port + '/');
  r = await page.evaluate('(async function () { var files = {}, l = ' + JSON.stringify(list) + '; for (var i = 0; i < l.length; i++) files["sub/" + l[i]] = await (await fetch("/sub/" + l[i])).arrayBuffer(); var s = await (await fetch("/js/audio.js")).text(), m = await (await fetch("/js/maps.js")).text(); return (' +
    run.toString() + ')(' + JSON.stringify(S) + ', s, m, files, ' + (a.indexOf('--conv') > 0) + ', ' + rate + '); })()');
  b = Buffer.from(r.pcm, 'base64'); h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(4, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40);
  fs.writeFileSync(a[1], Buffer.concat([h, b]));
  delete r.pcm;
  console.log(JSON.stringify(r));
  await browser.close(); web.close();
}

main().catch(function (e) { console.error(e); process.exit(1); });
