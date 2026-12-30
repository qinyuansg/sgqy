'use strict';
/**
 * A small stage for ActorView without the game: assets from files, a world of boxes, an actor that is moved by hand, and a renderer that
 * only writes down what it was asked to draw.
 */
var fs = require('fs'), path = require('path');
var K = require('./anim_kit'), SFA = require('../../minigame/js/sfa'), Assets = require('../../minigame/js/assets');
var CLIPS = path.join(__dirname, '../../minigame/sub/core/clips.bin');

/** Assets from files. o: { clips, skin: file or skeleton object, models: [files] } */
function assets(o) {
  var C = K.loadClips(o.clips || CLIPS), skins = {}, models = {}, f, k;
  function skin(id) {
    if (skins[id]) return skins[id];
    var d = o.skin ? K.open(o.skin).doc : { skel: { names: C.joints, parent: C.parent, pos: C.pos }, sock: {} };
    return (skins[id] = { id: id, skel: d.skel, sock: d.sock || {}, joints: d.skel.names.length, hip: d.skel.pos[0] });
  }
  (o.models || []).forEach(function (p) {
    f = K.open(p);
    for (k in f.doc.models) (function (file, d, name) {
      var clips = {}, c, md;
      for (c in d.clips) clips[c] = { dur: d.clips[c].dur, tr: d.clips[c].tr.map(function (t) { return { n: t.n, k: t.k, t: SFA.stream(file, t.t), v: SFA.stream(file, t.v) }; }) };
      md = models[name] = { name: name, nodes: d.nodes, clips: clips, sock: d.sock, file: p, bounds: [-0.04, -0.12, -0.6, 0.04, 0.15, 0.15] };
      md.bind = pose(md, null, 0);
    })(f, f.doc.models[k], k);
  });
  Assets.skin = skin; Assets.clips = function () { return C; }; Assets.model = function (n) { return models[n] || null; };
  Assets.pose = pose; Assets.socket = socket; Assets.mat = function () { return null; };
  Assets.colours = Assets.colours || function () { return { tint: null, metalTint: null, em: null, gloss: 0 }; };
  Assets.MODEL = Assets.MODEL || { pulsar: 'Sunspindle', hornet: 'Swallowtail', breaker: 'Bellmouth', tricore: 'ThreeEye', farsight: 'Inkneedle', comet: 'Firecrow', sidekick: 'Sparrow', zip: 'Cicada', verdict: 'Gavel',
    shiv: 'Papercut', arcblade: 'GaleFan', quake: 'Toll', frag: 'Firecracker', stun: 'SoulBell', medi: 'TeaGourd', dash: 'PaperEcho' };
  return C;
}

/** Model files of the given kind ('models', 'skin') in a folder: the core package of the game, or a folder of an artist. */
function files(kind, dir) {
  var sub = path.join(__dirname, '../../minigame/sub'), dirs = dir ? [dir] : ['core', 'arms'].map(function (d) { return path.join(sub, d); }), out = [];
  dirs.forEach(function (d) {
    if (fs.existsSync(d)) fs.readdirSync(d).forEach(function (f) {
      if (!/\.bin$/.test(f)) return;
      f = path.join(d, f);
      try { if (K.open(f).doc.kind === kind) out.push(f); } catch (e) { /* no file of ours */ }
    });
  });
  return out;
}

function mat(t, r, s) {
  var x = r[0], y = r[1], z = r[2], w = r[3];
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
}
function mul(a, b) { var o = [], c, r, k; for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) { o[c * 4 + r] = 0; for (k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; } return o; }
/** Same meaning as Assets.pose(). */
function pose(md, clip, t, out) {
  var now = {}, W = [], c = typeof clip === 'string' ? md.clips[clip] : clip;
  if (c) c.tr.forEach(function (e) {
    var T = e.t, V = e.v, k = e.k === 'r' ? 4 : 3, i = 0, u, v = [], q, l = 0, j;
    while (i < T.length - 2 && T[i + 1] <= t) i++;
    j = Math.min(i + 1, T.length - 1); u = Math.max(0, Math.min(1, (t - T[i]) / Math.max(1e-6, T[j] - T[i])));
    for (q = 0; q < k; q++) { v.push(V[i * k + q] * (1 - u) + V[j * k + q] * u); l += v[q] * v[q]; }
    if (k === 4) for (q = 0; q < 4; q++) v[q] /= Math.sqrt(l);
    (now[e.n] = now[e.n] || {})[e.k] = v;
  });
  out = out || new Float32Array(md.nodes.length * 16);
  md.nodes.forEach(function (n, i) {
    var e = now[i] || {}, L = mat(e.t || n.t || [0, 0, 0], e.r || n.r || [0, 0, 0, 1], e.s || n.s || [1, 1, 1]);
    W[i] = n.p >= 0 ? mul(W[n.p], L) : L;
    out.set(W[i], i * 16);
  });
  return out;
}
function socket(md, name, P, M, out) {
  var n = md.sock[name], a;
  if (n === undefined) return false;
  a = Array.prototype.slice.call(P || md.bind, n * 16, n * 16 + 16);
  out.set(M ? mul(M, a) : a);
  return true;
}

/** World of boxes [x0, y0, z0, x1, y1, z1] on a floor at height 0: the queries that ActorView uses. */
function World(boxes) { this.b = boxes || []; this.hitN = [0, 0, 0]; this.env = { wind: [1.7, 0.85] }; }
World.prototype.support = function (x, z, r, lim) {
  var h = lim >= 0 ? 0 : -1000, i, b;
  for (i = 0; i < this.b.length; i++) { b = this.b[i]; if (x > b[0] - r && x < b[3] + r && z > b[2] - r && z < b[5] + r && b[4] <= lim && b[4] > h) h = b[4]; }
  return h;
};
World.prototype.raycast = function (ox, oy, oz, dx, dy, dz, max) {
  var best = -1, i, k, b, o = [ox, oy, oz], d = [dx, dy, dz], n = this.hitN, a, c, t0, t1, ax, s;
  if (dy < 0 && oy >= 0 && oy / -dy < max) { best = oy / -dy; n[0] = 0; n[1] = 1; n[2] = 0; }
  for (i = 0; i < this.b.length; i++) {
    b = this.b[i]; t0 = 0; t1 = best < 0 ? max : best; ax = -1;
    for (k = 0; k < 3 && t0 <= t1; k++) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < b[k] || o[k] > b[k + 3]) t1 = -1; continue; }
      a = (b[k] - o[k]) / d[k]; c = (b[k + 3] - o[k]) / d[k]; if (a > c) { s = a; a = c; c = s; }
      if (a > t0) { t0 = a; ax = k; } if (c < t1) t1 = c;
    }
    if (ax >= 0 && t0 <= t1) { best = t0; n[0] = n[1] = n[2] = 0; n[ax] = d[ax] > 0 ? -1 : 1; }
  }
  return best;
};

/** An actor with the fields of the simulation that the view reads. */
function actor(o) {
  var a = { id: 1, courier: 'ibis', palette: 'glacier', friendly: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, h: 1.78, eye: 1.62, onGround: true, crouching: false, sliding: false, sprinting: false, mantle: null,
    wade: 0, stepUp: 0, walkPhase: 0, alive: true, slot: 0, slots: [], util: { id: 'frag' }, input: { fire: false }, ads: 0, swapT: 0, reloading: false, reloadT: 0, meleeT: 0, meleeHit: -1, parryT: 0, drawT: 0, drinkT: 0, stun: 0,
    hitFlash: 0, overT: 0, spawnT: 5, echo: null, finishes: {}, hit: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, head: false, amount: 0, t: -99 }, shattered: 0 }, k;
  ['pulsar', 'sidekick', 'shiv'].forEach(function (id, i) { id = (o && o.arms && o.arms[i]) || id; a.slots.push({ id: id, def: { id: id, recoil: 1, rate: { shiv: 0.36, arcblade: 0.62, quake: 1.1 }[id] || 0, parry: id === 'arcblade' ? 0.18 : 0 }, ammo: 20, mesh: { model: true, bounds: [-0.04, -0.12, -0.6, 0.04, 0.15, 0.15] } }); });
  for (k in o) if (k !== 'arms') a[k] = o[k];
  a.shatter = function () { a.shattered++; };
  a.draw = function (r) { r.log.push({ k: 'plain' }); };
  return a;
}
/** Steady running at (vx, vz) for one frame, steps included. */
function walk(a, dt) { a.x += a.vx * dt; a.z += a.vz * dt; var v = Math.sqrt(a.vx * a.vx + a.vz * a.vz); if (v > 0.5 && a.onGround && !a.sliding) a.walkPhase += dt * Math.PI * (1.9 + Math.max(0, Math.min(1, (v - 1.2) / 6))); }

/** The i-th of many defeats: standing, running or crouched fighters on flat ground (i % 4 = 0, 3), before a wall (1), on stairs (2). Returns { a, v, w } after go(). */
function tumble(AV, i) {
  var q = 77 + i * 7919, R = function () { q = (q * 16807) % 2147483647; return q / 2147483647; }, k, DT = 1 / 60;
  R(); R();
  var boxes = i % 4 === 1 ? [[-3, 0, 0.7, 3, 2.5, 1.2]] : (i % 4 === 2 ? [0, 1, 2, 3, 4].map(function (k) { return [-3, 0, -9, 3, 0.17 * (k + 1), 0.6 - k * 0.3]; }) : []);
  var a = actor({ id: 1000 + i, y: i % 4 === 2 ? 0.34 : 0, yaw: i % 4 === 2 ? 0 : R() * 6.28 }), v = new AV(a), w = new World(boxes), dir = R() * 6.28, sp = i % 4 === 0 ? R() * 7 : 0;
  a.vx = Math.sin(dir) * sp; a.vz = Math.cos(dir) * sp; a.crouching = R() < 0.2; a.eye = a.crouching ? 1.05 : 1.62; a.sprinting = sp > 6;
  for (k = 0; k < 24; k++) { walk(a, DT); v.update(DT, w); }
  if (i % 8 === 4) for (k = 0; k < 14; k++) { a.onGround = false; a.vy = 3.55 - 9.81 * k * DT; a.y += a.vy * DT; walk(a, DT); v.update(DT, w); }            // in the middle of a jump
  dir = R() * 6.28;
  a.hit = { x: a.x - Math.sin(dir) * 0.15, y: a.y + 0.5 + R() * 1.2, z: a.z - Math.cos(dir) * 0.15, dx: Math.sin(dir), dy: 0, dz: Math.cos(dir), amount: 40, t: 50 + i };
  return { a: a, v: v, w: w, go: function (fx) { a.alive = false; v.defeat(fx || null, a.hit.dx, a.hit.dz, [4.5, 8, 9][i % 3]); return v.kit.fall; } };
}

function recorder() {
  return { log: [], probe: null, material: function (d) { return d; }, setProbe: function (p) { this.probe = p; },
    drawSkin: function (s, bones, o) { this.log.push({ k: 'skin', id: s.id, skin: s, bones: bones, fold: o.fold, flash: o.flash, shadow: o.shadow, tint: o.tint, em: o.em && Array.from(o.em), rim: Array.from(o.rim) }); },
    drawCloth: function (s, o) { this.log.push({ k: 'cloth', strip: s, fold: o.fold, tint: o.tint, em: o.em && Array.from(o.em) }); },
    drawModel: function (m, M, o) { this.log.push({ k: 'model', name: m.name, mat: new Float32Array(M), pose: o.pose, fold: o.fold, model: m }); }, draw: function (m, M) { this.log.push({ k: 'mesh', mat: new Float32Array(M) }); }, dropCloth: function () {} };
}

module.exports = { files: files, assets: assets, World: World, actor: actor, walk: walk, tumble: tumble, recorder: recorder, pose: pose, exists: fs.existsSync };
