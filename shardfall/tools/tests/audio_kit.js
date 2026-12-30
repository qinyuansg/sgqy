'use strict';
/**
 * A pretend phone for js/audio.js: clock, platform and WebAudio (or InnerAudioContext) made of plain objects that make no
 * sound but keep books. Minutes pass in a moment, the clips are the real ones out of the package.
 *
 *   var W = require('./audio_kit')({ hrtf: false });      // options below
 *   W.boot('court'); W.A.play3d('hit_wood', 1, 1, 1, 1);
 *   W.run(0.5);                                            // seconds, in frames of 1/60 s; run(sec, f) calls f(t) before every frame
 *   W.starts                                               // every source that was started: { name, t, sec, off, src, pan, from, to }
 *
 * opt: hrtf false = the phone has no head model; auto false = its parameters know nothing but `value`; inner = no WebAudio at all;
 *      seed; decode = ms a clip takes, write = ms a file takes; music = the score is loaded (its length is known, its sound is not)
 */
var fs = require('fs'), path = require('path');
var RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];               // kbit/s of an mp3 frame (MPEG 1, layer 3), by the first four bits of its third byte
var ROOT = path.join(__dirname, '..', '..', 'minigame');
var INSIDE = '\n;module.exports.inside = { bus: bus, flat: flat, near: near, wide: wide, lasting: lasting, answers: answers, loops: loops, events: events, mus: mus, dir: dir, inn: inn, STING: STING, SCENE: SCENE, STEM: STEM, wind: wind, RARE: RARE, MIX: MIX, PLACE: PLACE,' +
  ' pack: function () { return pack; }, tails: function () { return tails; }, todo: function () { return todo; }, waits: function () { return waits; } };';

module.exports = function (opt) {
  opt = opt || {};
  var W = { t: 0, wall: 1000, starts: [], stops: [], writes: [], inner: [], log: [], decodes: 0 }, later = [], files = {}, seed = opt.seed || 7;

  /* ---- parameters: a list of steps; the value is worked out when somebody asks ---- */
  function Param(v) { this.v = v; this.ev = []; }
  Param.prototype = {
    at: function (t) {
      var v = this.v, i, e, end;
      for (i = 0; i < this.ev.length && this.ev[i].t <= t; i++) {
        e = this.ev[i]; end = i + 1 < this.ev.length ? Math.min(t, this.ev[i + 1].t) : t;
        v = e.tau ? e.v + (v - e.v) * Math.exp(-(end - e.t) / e.tau) : e.v;
      }
      return v;
    },
    add: function (v, t, tau) {
      if (!(v === v && t === t)) throw new Error('NaN for a parameter');
      if (this.ev.length > 40) { this.v = this.at(W.t); this.ev = this.ev.filter(function (e) { return e.t > W.t; }); }
      this.ev.push({ v: v, t: Math.max(t, W.t), tau: tau });
      this.ev.sort(function (a, b) { return a.t - b.t; });
    }
  };
  Object.defineProperty(Param.prototype, 'value', {
    get: function () { return this.at(W.t); },
    set: function (x) { if (!(x === x)) throw new Error('NaN for a parameter'); this.v = +x; this.ev = this.ev.filter(function (e) { return e.t > W.t; }); }
  });
  if (opt.auto !== false) {
    Param.prototype.setTargetAtTime = function (v, t, tau) { this.add(v, t, tau); };
    Param.prototype.setValueAtTime = function (v, t) { this.add(v, t, 0); };
    Param.prototype.cancelScheduledValues = function (t) { var v = this.at(Math.min(t, W.t)); this.ev = this.ev.filter(function (e) { return e.t < t; }); if (!this.ev.length) this.v = v; };
  }

  /* ---- nodes ---- */
  function Node(type, params) { this.type = type; this.to = []; for (var k in params) this[k] = new Param(params[k]); }
  Node.prototype.connect = function (d) { if (!d) throw new Error(this.type + ' connected to nothing'); this.to.push(d); return d; };
  Node.prototype.disconnect = function (d) { this.to = d ? this.to.filter(function (x) { return x !== d; }) : []; };

  /** The first panner behind a node. */
  function pannerOf(n, depth) {
    if (n.type === 'panner') return n;
    for (var i = 0, p; i < n.to.length && depth; i++) if ((p = pannerOf(n.to[i], depth - 1))) return p;
    return null;
  }
  function where(p) { return [p.positionX.value, p.positionY.value, p.positionZ.value]; }

  function Panner() {
    var n = new Node('panner', { positionX: 0, positionY: 0, positionZ: 0 }), model = 'equalpower';
    n.memory = null;                                       // the direction a head model glides on from; only another model makes it forget
    n.renewed = 0;
    Object.defineProperty(n, 'panningModel', { get: function () { return model; }, set: function (m) { if (m === model || (m === 'HRTF' && opt.hrtf === false)) return; model = m; n.memory = null; n.renewed++; } });
    return n;
  }

  function Source() {
    var n = new Node('source', { playbackRate: 1 });
    n.start = function (when, off) {
      if (n.rec) throw new Error('started twice');
      var pan = pannerOf(n, 6), t = Math.max(when || 0, W.t);
      n.rec = { name: n.buffer.name, t: t, sec: n.buffer.duration, off: off || 0, src: n, pan: pan, from: pan && pan.memory, to: pan && where(pan), end: 1e12 };
      if (pan) pan.memory = n.rec.to;
      W.starts.push(n.rec);
    };
    n.stop = function (when) { if (!n.rec) throw new Error('stopped before it started'); n.rec.end = Math.max(when || 0, W.t); W.stops.push(n.rec); };
    return n;
  }

  function buffer(channels, length, rate) {
    var d = [];
    while (d.length < channels) d.push(new Float32Array(Math.min(length, 48000)));
    return { numberOfChannels: channels, length: length, sampleRate: rate, duration: length / rate, getChannelData: function (i) { return d[i]; } };
  }

  var ctx = {
    sampleRate: 48000, state: 'running', destination: new Node('out'), listener: {},
    resume: function () { return Promise.resolve(); }, suspend: function () { return Promise.resolve(); }, close: function () { return Promise.resolve(); },
    createGain: function () { return new Node('gain', { gain: 1 }); },
    createBiquadFilter: function () { return new Node('filter', { frequency: 350, Q: 1, gain: 0 }); },
    createDelay: function () { return new Node('delay', { delayTime: 0 }); },
    createDynamicsCompressor: function () { return new Node('limiter', { threshold: 0, knee: 0, ratio: 0, attack: 0, release: 0 }); },
    createChannelSplitter: function () { return new Node('splitter'); }, createChannelMerger: function () { return new Node('merger'); },
    createAnalyser: function () { var n = new Node('analyser'); n.getByteTimeDomainData = function (d) { for (var i = 0; i < d.length; i++) d[i] = i % 2 ? 158 : 98; }; return n; },
    createPanner: Panner, createBufferSource: Source, createBuffer: buffer, decodeAudioData: function () {}
  };
  Object.defineProperty(ctx, 'currentTime', { get: function () { return W.t; } });

  /* ---- platform and loader ---- */
  function Inner() {
    var c = { src: '', loop: false, playing: false, vol: 1, play: function () { c.playing = true; W.log.push({ what: 'play', src: c.src, vol: c.vol, t: W.wall }); }, pause: function () { c.playing = false; }, stop: function () { c.playing = false; }, destroy: function () {} };
    Object.defineProperty(c, 'volume', { get: function () { return c.vol; }, set: function (v) { c.vol = v; } });
    W.inner.push(c);
    return c;
  }
  var P = {
    events: [], now: function () { return W.wall; }, onHide: function () {}, onShow: function () {}, createInnerAudio: Inner,
    createWebAudio: function () { return opt.inner ? null : ctx; },
    writeUserFile: function (name, data) { W.wall += opt.write || 0; W.writes.push({ name: name, bytes: data.byteLength, t: W.wall }); return 'user/' + name; },
    decodeAudio: function (c, data, ok) {
      W.decodes++;
      later.push([W.wall + (opt.decode || 5), function () {
        var d = new Uint8Array(data), clip = W.clips[key(d)], b = buffer(clip || d[3] >> 6 === 3 ? 1 : 2, Math.round((clip ? clip.sec + 0.2 : d.length / 125 / RATES[d[2] >> 4]) * 48000), 48000);
        b.name = clip ? clip.name : tune(data); b.clip = clip;
        ok(b);
      }]);
    }
  };
  function raw(p) { return /^sub\/score/.test(p) && !opt.music ? null : file(p); }
  function file(p) {
    if (files[p] === undefined) { var f = path.join(ROOT, p); files[p] = fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)).buffer : null; }
    return files[p];
  }
  var L = { need: function () { return { done: !!opt.music, prog: 1, error: null }; }, step: function () {}, done: function () { return true; }, has: function (p) { return !!raw(p); }, raw: raw, free: function () {}, drop: function () {} };
  /** Which file of the score is this? */
  function tune(d) {
    var h = key(new Uint8Array(d)), s = ['sand', 'pulse', 'voice', 'war', 'blaze', 'boss', 'road', 'eclipse', 'veil', 'fold'], i, r;
    for (i = 0; i < s.length; i++) if ((r = raw('sub/score/' + s[i] + '.mp3')) && r.byteLength === d.byteLength && key(new Uint8Array(r)) === h) return s[i];
    return 'room';
  }
  function timer(f, ms) { later.push([W.wall + (ms || 0), f]); return 1; }

  /* ---- the module itself, with random numbers of its own ---- */
  var maths = Object.create(Math), mod = { exports: {} };
  maths.random = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  new Function('require', 'module', 'exports', 'setTimeout', 'Math', fs.readFileSync(path.join(ROOT, 'js', 'audio.js'), 'utf8') + INSIDE)(
    function (n) { return n === './platform' ? P : n === './loader' ? L : require(path.join(ROOT, 'js', 'maps.js')); }, mod, mod.exports, timer, maths);
  W.A = mod.exports; W.P = P; W.ctx = ctx; W.random = maths.random;
  W.inside = function () { return W.A.inside; };

  /* which clip is which: the decoder gets nothing but bytes */
  function key(b) { for (var i = 0, h = b.length; i < b.length; i += 7) h = h * 31 + b[i] | 0; return h; }
  W.clips = {};
  [['sub/core/sfx.bin', 'sounds'], ['sub/score/stings.bin', 'sounds']].concat(['court', 'foundry', 'hollow', 'sunken'].map(function (c) { return ['sub/' + c + '/tail.bin', 'tails']; })).forEach(function (f) {
    var b = new Uint8Array(raw(f[0]) || file(f[0])), n = b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24, dir = JSON.parse(Buffer.from(b.subarray(8, 8 + n)).toString('latin1')), k;
    function note(i) { var c = dir.clips[i], at = 8 + n + c[0]; W.clips[key(b.subarray(at, at + c[1]))] = { name: f[1] === 'tails' ? 'tail_' + k : /score/.test(f[0]) ? 'sting ' + k : k, sec: c[2], parts: c[5] || null }; }
    for (k in dir[f[1]]) (f[1] === 'tails' ? [dir.tails[k]] : dir.sounds[k]).forEach(function (l) { l[2].forEach(note); });
  });

  /** One frame of `ms`: the phone's clocks go on, whatever is due happens, the game reports the listener. */
  W.at = [0, 1.62, 0, 0];
  W.frame = function (ms) {
    W.wall += ms;
    if (ctx.state === 'running') W.t += ms / 1000;
    for (var i = 0, k = 0; i < later.length; i++) if (later[i][0] <= W.wall) { var f = later.splice(i--, 1)[0][1]; if (k++ < 400) f(); }
    if (!W.still) W.A.setListener(W.at[0], W.at[1], W.at[2], W.at[3], 0);
  };
  W.run = function (sec, f, ms) {
    ms = ms || 1000 / 60;
    for (var k = 0, n = Math.round(sec * 1000 / ms); k < n; k++) { if (f) f(k * ms / 1000); W.frame(ms); }
  };
  /** Through the loading picture into a court (or the menu), until every clip it wants is there. */
  W.boot = function (place) {
    var n = 0;
    W.A.init(0.8, 0.5);
    while (W.A.genStep(8) < 1 && n++ < 2000) W.frame(16);
    if (place) W.A.space(place);
    W.run(1);
    for (n = 0; n < 4000 && !opt.inner && W.A.stats().waiting; n++) W.frame(16);
    return W;
  };
  /** Sources of the clips of `name` (a word or a regular expression) that were started since the index `from`. */
  W.heard = function (name, from) { return W.starts.slice(from || 0).filter(function (s) { return name.test ? name.test(s.name) : s.name === name; }); };
  return W;
};
