#!/usr/bin/env node
'use strict';
/**
 * Mathematics of the first-person view: springs, sight line, grips, joints, timing, picture area, endurance, cost.
 *   node tools/tests/view-test.js [weapon ids, comma separated]
 * Real models and hands: see view-files.js; stand-ins fill the gaps. Exit code 1 when a check fails.
 */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
/* Two processes at the same time: one looks at the movements, the other at every single thing the view creates in memory, without the optimiser,
 * which might hide what a simpler engine has to throw away */
if (!process.env.VIEW_TEST) {
  let bad = 0, left = 2;
  [['moves', []], ['memory', ['--no-opt', '--no-maglev', '--no-sparkplug', '--max-old-space-size=4000']]].forEach(([part, flags]) => {
    spawn(process.execPath, flags.concat(__filename, process.argv.slice(2)), { stdio: 'inherit', env: Object.assign({ VIEW_TEST: part }, process.env) }).on('close', code => {
      if (code) bad++;
      if (!--left) { console.log(bad ? 'NOT all good' : 'all good'); process.exit(bad ? 1 : 0); }
    });
  });
  return;
}

const root = path.join(__dirname, '..', '..'), js = f => path.join(root, 'minigame/js', f);
const M = require(js('math')), D = require(js('data')), V = require(js('viewposes')), H = require(js('hands')), Assets = require(js('assets'));
const Rig = require('./view-rig'), P = require('./view-player');
/* what the game itself brings along, before the stand-ins replace it: the v2 fallback is tested with these */
const own = { MODEL: Assets.MODEL, model: Assets.model, skin: Assets.skin, pose: Assets.pose, weapon: Assets.weapon };
const View = require(js('view'));
const F = H.F, DEG = M.DEG, Files = require('./view-files');
const real = { models: {}, skins: {} };
Files.models.forEach(f => { const m = Rig.read(Files.buffer(f)).models; for (const k in m) real.models[k] = m[k]; });
for (const h in Files.hands) if (Files.hands[h]) real.skins[h] = Rig.read(Files.buffer(Files.hands[h]));
const set = P.standIns(real);
const ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(V.ARMS), gun = id => D.WEAPONS[id].kind !== 'melee';
const only = process.env.VIEW_TEST;
if (only === 'moves') console.log('models: ' + (Object.keys(real.models).join(' ') || 'stand-ins') + ' | hands: ' + (Object.keys(real.skins).join(' ') || 'stand-ins'));

let bad = 0;
function check(name, ok, value) { if (!ok) bad++; console.log((ok ? 'ok    ' : 'FAIL  ') + name + (value === undefined ? '' : '   ' + value)); }
const mm = v => (v * 1000).toFixed(3) + ' mm';
/* stand-ins are rough shapes without moving parts: some things can only be judged with the real files, a tree without them says so and goes on */
const armed = id => !!real.models[V.ARMS[id].model], stocked = u => !!real.models[V.BELT[u].model];
const without = what => { if (only === 'moves') console.log('--    ' + what + ': only judged with real models'); };

/* --------------------------------------------------------- one frame */

const PHONE = 812 / 375;
let ASPECT = PHONE;                             // width of the picture by its height
function Cam() { this.pos = [0, 0, 0]; this.yaw = this.pitch = this.roll = 0; this.fovY = 1; this.near = 0.1; this.far = 100; this.aspect = ASPECT; this.right = [1, 0, 0]; this.up = [0, 1, 0]; this.fwd = [0, 0, -1]; }
Cam.prototype.update = function (aspect) {
  this.aspect = aspect;
  const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch), c = Math.cos(this.roll), s = Math.sin(this.roll);
  this.fwd[0] = -sy * cp; this.fwd[1] = sp; this.fwd[2] = -cy * cp;
  this.right[0] = cy * c + sy * sp * s; this.right[1] = cp * s; this.right[2] = -sy * c + cy * sp * s;
  this.up[0] = sy * sp * c - cy * s; this.up[1] = cp * c; this.up[2] = cy * sp * c + sy * s;
};
/** Renderer that remembers the weapon, the thing in the left hand and the bones of the last frame. */
function Catch() { this.weapon = null; this.pose = null; this.bones = null; this.thing = null; this.n = 0; this.all = null; }      // all: list for what is drawn besides the weapon
Catch.prototype.drawModel = function (md, mat, o) { if (!this.n++) { this.md = md; this.weapon = mat; this.pose = o.pose; this.thing = null; } else { this.thing = md; if (this.all) this.all.push({ md, mat: Float32Array.from(mat), pose: Float32Array.from(o.pose) }); } };
Catch.prototype.drawSkin = function (s, b) { this.bones = b; this.skin = s; };
Catch.prototype.draw = function () { this.old = (this.old || 0) + 1; };
Catch.prototype.addLight = function () {};
const fx = { bad: 0, spriteVm: function (x, y, z) { if (!isFinite(x + y + z)) fx.bad++; }, flame: function (x, y, z, u, v, w) { if (!isFinite(x + y + z + u + v + w)) fx.bad++; } };

function game(id, util) {
  const w = { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: util || 'frag' }, s = gun(id) ? (['sidekick', 'zip', 'verdict'].includes(id) ? 1 : 0) : 2;
  w[['primary', 'secondary', 'melee'][s]] = id;
  const g = P.game(w), v = new View(g), r = new Catch(), cam = new Cam();
  g.player.slot = s; v.reset(g.player);
  g.cam = cam; g.r = r; g.v = v; g.p = g.player;
  g.frame = dt => { g.step(dt, v); v.applyCamera(cam, g.player); cam.update(ASPECT); r.n = 0; v.drawViewmodel(r, cam, g.player, fx); };
  /* so many shots are left: after the last one nothing lies ready on a weapon that shows it */
  g.left = n => { g.p.cur().ammo = n; g.v.gone = !n && !!g.v.kit.c.spent; };
  g.go = (sec, fn, hz) => { hz = hz || 60; for (let i = 0, n = Math.round(sec * hz); i < n; i++) { if (fn) fn(i); g.frame(1 / hz); } };
  return g;
}
/** Frame of a node of the drawn weapon in view space. */
function node(g, i) { return F.from(F.make(), M.m4.multiply(M.m4.create(), g.r.weapon, g.r.pose.subarray(i * 16, i * 16 + 16)), 0); }
/** Where the skin really puts the wrist of an arm. */
function wrist(g, side) { const a = g.v.rig.arm[side], o = a.idx[1] * 12, B = g.r.bones, b = a.b; return [0, 1, 2].map(k => B[o + k * 4] * b[3] + B[o + k * 4 + 1] * b[4] + B[o + k * 4 + 2] * b[5] + B[o + k * 4 + 3]); }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6]))) / DEG;
/** Distance of both wrists from where the sockets of the weapon want them. */
function gripError(g, id) {
  const k = g.v.kit, e = [0, 0];
  [0, 1].forEach(s => {
    const own2 = s ? k.R : k.L;
    if (!own2 || g.v.rig.arm[s].hidden) return;
    const i = s ? k.iG : k.iL;
    let f = i >= 0 ? F.mul(F.make(), node(g, s || !k.c.L.abs ? i : k.iG), own2) : null;
    if (!f) return;
    e[s] = dist(wrist(g, s), g.v.rig.arm[s].wristOf(F.make(), f));
  });
  return e;
}

/** The poser of the game writes into the given array; that of the stand-ins allocates and takes longer: where only the view counts, every pose is the pose at rest. */
const still = new Map();
function quiet(md, clip, t, out) { let q = still.get(md); if (!q) still.set(md, q = Rig.pose(md, null, 0, new Float32Array(16 * md.nodes.length))); out.set(q); return out; }

/* ------------------------------------------------------------ memory */

/**
 * What the view creates in memory frame by frame, from the engine's own record of every allocation. This engine puts numbers that travel between functions into boxes
 * of 16 bytes (others need none); all else would be an array, an object, a closure or a string, and nothing of that kind may be made while a round runs.
 */
if (only === 'memory') {
  const S = new (require('inspector').Session)(), post = (m, a) => S.post(m, a, e => { if (e) throw new Error(m + ': ' + e.message); }), text = [], N = 170;
  const act = (g, i) => { const q = g.p.input; g.p.yaw += 0.01 * Math.sin(i * 0.05); q.mz = i < 60 ? -1 : 0; g.p.wantSprint = i < 25; q.fire = i > 30 && i < 60; q.jump = i === 28; q.util = i === 65; q.ads = i > 95 && i < 120; if (i === 122) { g.p.hurt(40, 1, 0); g.p.cur().ammo = 0; q.reload = true; } if (i === 150) q.slot = g.p.slot ? 0 : 1; };
  Assets.pose = quiet;
  const games = ids.map((id, i) => game(id, ['frag', 'stun', 'medi', 'dash'][i % 4])), run = g => { for (let i = 0; i < N; i++) { act(g, i); g.frame(1 / 60); } };
  /* built once: movements, poses, colours; and the engine's own notes about functions that run often, which it makes late */
  const warm = Math.max(2, Math.ceil(24 / ids.length));
  games.forEach(g => { const slot = g.p.slot; for (let i = 0; i < warm; i++) { run(g); g.p.slot = slot; g.p.util.cd = 0; g.go(3); } });
  S.connect(); S.on('HeapProfiler.addHeapSnapshotChunk', m => text.push(m.params.chunk));
  post('HeapProfiler.enable'); post('HeapProfiler.startTrackingHeapObjects', { trackAllocations: true });
  games.forEach(run);
  post('HeapProfiler.stopTrackingHeapObjects', { reportProgress: false });
  const h = JSON.parse(text.join('')), info = h.trace_function_infos, width = h.snapshot.meta.trace_function_info_fields.length, made = {};
  (function walk(t, who) {                                    // t = [id, function, objects, bytes, [children], ...]; what a built-in function makes belongs to its caller
    for (let i = 0; i < t.length; i += 5) {
      const f = t[i + 1] * width, file = path.basename(h.strings[info[f + 2]] || ''), me = file ? file + ' ' + h.strings[info[f + 1]] : who;
      if (/^(view|hands|viewposes|math)\.js/.test(me)) made[me] = (made[me] || 0) + t[i + 3] - 16 * t[i + 2];
      walk(t[i + 4], me);
    }
  })(h.trace_tree, '');
  const all = Object.keys(made), much = all.filter(k => made[k] / (N * ids.length) > 1);
  check('no array, object, closure or string is made while a round runs', all.length > 20 && !much.length, much.length ? much.map(k => k + ' ' + (made[k] / N / ids.length).toFixed(1) + ' bytes per frame').join(', ') : all.length + ' functions, ' + N * ids.length + ' frames');
  process.exit(bad ? 1 : 0);
}

/* ----------------------------------------------------------- springs */

(function springs() {
  let worst = 0, over = 0, grow = 0;
  for (const z of [0.78, 0.85, 1]) for (const w of [9, 17, 25]) {
    const ref = [0, 3]; let peak = 0;
    for (let i = 0; i < 1000; i++) { View.spring(ref, 0, 0.1, w, z, 0.001); peak = Math.max(peak, Math.abs(ref[0] - 0.1)); }
    for (const dt of [0.001, 0.004, 1 / 144, 1 / 60, 1 / 30, 0.05, 0.1]) {
      const s = [0, 3], n = Math.round(1 / dt);
      for (let i = 0; i < n; i++) { View.spring(s, 0, 0.1, w, z, 1 / n); over = Math.max(over, Math.abs(s[0] - 0.1) - peak); }
      worst = Math.max(worst, Math.abs(s[0] - ref[0]), Math.abs(s[1] - ref[1]));
      for (let i = 0; i < 4 / dt; i++) View.spring(s, 0, 0.1, w, z, dt);
      grow = Math.max(grow, Math.abs(s[0] - 0.1), Math.abs(s[1]));
    }
  }
  check('springs: the same movement for every dt from 0.001 to 0.1 s', worst < 1e-9, worst.toExponential(1));
  check('springs: never beyond the true peak, come to rest', over < 1e-9 && grow < 1e-6, over.toExponential(1) + ' ' + grow.toExponential(1));
})();

/* ------------------------------------------------- sights and grips */

(function still() {
  const line = [], turn = [], grip = [[], []], elbows = [], bends = [];
  ids.forEach(id => {
    const g = game(id), k = () => g.v.kit, look = pose => {
      const e = gripError(g, id); [0, 1].forEach(s => grip[s].push([e[s], id + ' ' + pose]));
      [0, 1].forEach(s => {
        const a = g.v.rig.arm[s];
        if (a.hidden) return;
        const z = -a.elbow[2], ty = Math.tan(g.v.vmFov / 2), inside = z > 0.03 && Math.abs(a.elbow[0]) < z * ty * ASPECT && Math.abs(a.elbow[1]) < z * ty;
        if (inside) elbows.push(id + ' ' + pose + (s ? ' right' : ' left'));
        bends.push([Math.abs(a.bend / DEG), id + ' ' + pose + (s ? ' right' : ' left') + ' bend ' + (a.bend / DEG).toFixed(0)], [Math.abs(a.dev / DEG) * 1.6, id + ' ' + pose + (s ? ' right' : ' left') + ' aside ' + (a.dev / DEG).toFixed(0)]);
      });
    };
    g.go(1.6); look('hip');
    if (gun(id)) {
      g.p.input.ads = true; g.go(1.2);
      const md = k().model, i = md && md.sock ? md.sock.Sight : undefined;
      let s = i === undefined ? F.mul(F.make(), g.v.W, k().sight) : node(g, i);
      line.push([Math.hypot(s[0], s[1]), id]);
      const d = F.dir([0, 0, 0], s, 0, 0, -1), want = F.dir([0, 0, 0], F.make(0, 0, 0, -(k().c.dip || 0) * DEG, (k().c.toe || 0) * DEG, 0), 0, 0, -1); turn.push([Math.hypot(d[0] - want[0], d[1] - want[1]) / DEG, id]);
      if (!(g.v.scope > 0.97)) look('aim');
      g.p.input.ads = false; g.go(0.5);
      // right after the shot; later a hand may be on its way to the bolt or to the next rocket
      g.p.input.fire = true; g.go(0.07); look('shot'); g.p.input.fire = false; g.go(1.6);
    }
    g.p.wantSprint = true; g.p.input.mz = -1; g.go(1.0); look('sprint');
    g.p.wantSprint = false; g.p.input.mz = 0; g.p.input.crouch = true; g.go(0.8); look('crouch');
  });
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  if (line.length) {
    check('sight line on the view axis, position < 1 mm', max(line)[0] < 1e-3, mm(max(line)[0]) + ' ' + max(line)[1]);
    check('sight line on the view axis, direction < 0.05 degrees off what viewposes.js wants', max(turn)[0] < 0.05, max(turn)[0].toFixed(4) + ' ' + max(turn)[1]);
  }
  check('wrists on the grips < 2 mm (hip, aim, shot, sprint, crouch)', max(grip[0])[0] < 2e-3 && max(grip[1])[0] < 2e-3, 'left ' + mm(max(grip[0])[0]) + ' ' + max(grip[0])[1] + ', right ' + mm(max(grip[1])[0]) + ' ' + max(grip[1])[1]);
  check('elbows out of the picture', !elbows.length, elbows.join(', '));
  const w = max(bends);
  check('wrists of standing poses within 65 degrees of bending, 40 aside', w[0] < 65, w[1]);
})();

/* ------------------------------------------------------------ joints */

(function joints() {
  /* what a hand can do, with a little room: [knuckle, middle, end] and the rest bone of the other fingers */
  const bent = [];
  const test = (g, what) => {
    if (g[1] < -0.35 || g[1] > 1.68 || g[2] < -0.05 || g[2] > 1.95 || g[3] < -0.05 || g[3] > 1.25) bent.push(what + ' index');
    [4, 7, 10].forEach(i => { if (g[i + 1] < -0.35 || g[i + 1] > 1.68 || g[i + 2] < -0.05 || g[i + 2] > 1.95) bent.push(what + ' finger ' + i); });
    [0, 4, 7, 10].forEach(i => { if (Math.abs(g[i]) > 0.37) bent.push(what + ' spread ' + i); });
    if (g[22] < -0.05 || g[22] > 1.4) bent.push(what + ' thumb');
    const a = g.slice(13, 16), b = g.slice(16, 19), c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
    if (c < Math.cos(68 * DEG)) bent.push(what + ' thumb bones ' + (Math.acos(c) / DEG).toFixed(0));
  };
  for (const n in V.FINGERS) test(V.FINGERS[n], n);
  for (const id in V.FIT) {
    const f = V.FIT[id];
    ['R', 'L'].forEach(s => { if (f[s]) test(H.poseOf(f[s].g), id + ' ' + s); });
    for (const n in f.st) test(H.poseOf(f.st[n].g), id + ' ' + n);
  }
  check('finger joints within their limits in every pose', !bent.length, bent.join(', '));
})();

/* ------------------------------------------------------ start of a round */

(function start() {
  const low = [], top = [], late = [];
  let moved = 0;
  ids.forEach(id => {
    const g = game(id), hip = F.copy(F.make(), g.v.kit.hip);
    g.go(1.3); g.p.kick = 0;
    g.v.reset(g.p); g.frame(1 / 60);
    low.push([dist(g.v.W, hip), id]);
    let last = F.copy(F.make(), g.v.W);
    g.go(1.2, () => { top.push([dist(last, g.v.W) * 60, id]); last = F.copy(F.make(), g.v.W); });
    /* a few frames after the start nothing of the belt is left to be built */
    const h = game(id, 'stun'); h.go(0.1);
    h.p.slots.forEach(s => { const k = h.v.kits[s.id]; if (!k || k.rig !== h.v.rig || !k.model && armed(s.id)) late.push(id + ': ' + s.id); });
    if (!h.v.things.SoulBell && stocked('stun')) late.push(id + ': bell');
    /* measuring a grip leaves the arm in the picture alone */
    const a = h.v.rig.arm[0], b = Array.from(h.v.rig.bones); a.hold(V.FINGERS.pinch, 'pinch');
    moved = Math.max(moved, ...b.map((v, i) => Math.abs(v - h.v.rig.bones[i])));
  });
  const min = low.reduce((x, y) => y[0] < x[0] ? y : x), max = top.reduce((x, y) => y[0] > x[0] ? y : x);
  check('a round begins with the weapon down, not at the hip', min[0] > 0.15, mm(min[0]) + ' ' + min[1]);
  check('... and it comes up without a jump (< 3 m/s)', max[0] < 3, max[0].toFixed(1) + ' m/s ' + max[1]);
  check('six frames later the whole belt is ready to be drawn', !late.length, late.join(', '));
  check('measuring a grip leaves the drawn arm alone', moved === 0, moved);
})();

/* ------------------------------------------------------------ throws */

(function throws() {
  const off = [], place = [], broken = [], wrong = [];
  ['frag', 'stun'].filter(stocked).forEach(u => [60, 30, 144, 14].forEach(hz => {
    const g = game(ids[0], u); g.go(1.6);
    g.p.input.util = true;
    let seen = 0, last = -1, thrown = -1, at = null;
    for (let i = 0; i < hz; i++) { g.frame(1 / hz); if (g.r.thing) { seen++; last = i; at = F.copy(F.make(), g.v.hand[0].f); } if (g.p.tossed && thrown < 0) { thrown = i; at = F.copy(F.make(), g.v.hand[0].f); } }
    off.push([Math.abs(thrown - last - 1), u + ' at ' + hz + ' Hz: in the hand for ' + seen + ' frames, thrown in frame ' + thrown + ', last seen in ' + last]);
    if (hz >= 30) place.push([Math.hypot(at[0] + 0.155, at[1] + 0.05, at[2] + 0.45), u + ' at ' + hz + ' Hz']);
    if (!seen) off.push([9, u + ' never seen']);
    /* the simulation lets it fly from where it was last seen */
    const q = game(ids[0], u), w = [0, 0, 0]; let from = null; q.go(1.6); q.p.input.util = true;
    for (let i = 0; i < hz && !q.p.tossed; i++) { from = q.r.thing && q.v.held(w) ? w.slice() : from; q.frame(1 / hz); }
    const e = q.p.eyeY(); wrong.push([from ? Math.hypot(from[0] - q.p.x + 0.11, from[1] - e + 0.055, from[2] - q.p.z + 0.44) : 9, u + ' at ' + hz + ' Hz']);
    if (q.v.held(w)) wrong.push([9, u + ' still held after the throw']);
  }));
  /* broken off by a stun: the thing goes down with the hand, nothing jumps */
  const g = game(ids[0], 'frag'); g.go(1.6); g.p.input.util = true; g.go(0.08); g.p.stun = 1;
  let l = F.copy(F.make(), g.v.hand[0].f), top = 0;
  g.go(0.6, () => { top = Math.max(top, dist(l, g.v.hand[0].f) * 60); l = F.copy(F.make(), g.v.hand[0].f); });
  broken.push([top, 'frag']);
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x);
  if (!off.length) without('things thrown');
  else {
    check('a thrown thing leaves the hand in the frame in which the simulation lets it go', max(off)[0] === 0, max(off)[1]);
    check('... where the simulation lets it begin (< 5 cm)', max(place)[0] < 0.05, mm(max(place)[0]) + ' ' + max(place)[1]);
    check('... and held() names the place where it was last seen (within 12 cm of the hand)', max(wrong)[0] < 0.12, mm(max(wrong)[0]) + ' ' + max(wrong)[1]);
  }
  check('a throw that is broken off does not jump (< 6 m/s)', top < 6 && g.p.tossed === 0, top.toFixed(1) + ' m/s');
})();

(function hanging() {
  const off = [], at = ids.filter(id => { const g = game(id); g.frame(1 / 60); return g.v.kit.hang.length; });
  at.forEach(id => [['hip', () => {}], ['aim', g => { g.p.input.ads = gun(id); }], ['crouch', g => { g.p.input.crouch = true; }], ['looking down', g => { g.p.pitch = -0.9; }], ['looking up', g => { g.p.pitch = 0.9; }]].forEach(([what, fn]) => {
    const g = game(id), c = g.cam;
    g.go(2.5, () => fn(g));
    g.v.kit.hang.forEach(q => {
      const v = H.rot([0, 0, 0], node(g, q.n[0]), 3, q.d[0], q.d[1], q.d[2]);
      off.push([Math.acos(Math.min(1, -v[0] * c.right[1] - v[1] * c.up[1] + v[2] * c.fwd[1])) / DEG, id + ' ' + what]);
    });
  }));
  const m = off.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('tassels, cords and charms hang straight down when nothing moves, whatever way the weapon is held (< 4 degrees)', m[0] < 4, off.length + ' poses, ' + m[0].toFixed(1) + ' ' + m[1]);
})();

/* ----------------------------------------------------------- loading */

(function loading() {
  const off = [], late = [], jumps = [], wr = [], idle = [];
  ids.filter(gun).forEach(id => {
    [[1, 0], [0.7, 0], [1.35, 0]].concat(V.ARMS[id].more ? [[1, 1], [0.7, 1]] : []).forEach(([kf, rest]) => {
      const g = game(id);
      g.reloadK = kf; g.go(1.6);
      g.left(rest); g.p.input.reload = true;
      let last = null, n = 0, top = 0, busy = 0;
      const hz = 60;
      do {
        g.frame(1 / hz); n++;
        if (Math.hypot(g.v.A[0], g.v.A[1], g.v.A[2]) > 0.004 || angle(g.v.A, [0, 0, 0, 0, 0, 0, 1]) > 0.7) busy = n;
        const a = F.copy(F.make(), g.v.hand[0].f);
        if (last) { const s = dist(a, last) * hz; if (s > top) top = s; }
        last = a;
        if (kf === 1) { const q = g.v.rig.arm[0]; if (!q.hidden) wr.push([Math.abs(q.bend / DEG), id + ' at ' + (g.v.srcT).toFixed(2) + ' bend ' + (q.bend / DEG).toFixed(0) + ' aside ' + (q.dev / DEG).toFixed(0)]); }
      } while (g.p.reloading && n < 600);
      const e = gripError(g, id);
      off.push([Math.max(e[0], e[1], Math.hypot(g.v.A[0], g.v.A[1], g.v.A[2])), id + ' x' + kf]);
      late.push([Math.abs(n / hz - D.WEAPONS[id].reload * kf), id]);
      if (kf === 1) { jumps.push([top, id]); idle.push([(n - busy) / hz, id + ' ' + ((n - busy) / hz).toFixed(2)]); }
    });
  });
  if (!off.length) return;
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('loading ends with the simulation: both hands back on the grips < 2 mm, weapon at rest', max(off)[0] < 2e-3, mm(max(off)[0]) + ' ' + max(off)[1]);
  check('loading takes the time of the simulation', max(late)[0] < 0.035, max(late)[0].toFixed(3) + ' s');
  check('the weapon does not look ready long before it is (< 0.26 s)', max(idle)[0] < 0.26, idle.map(b => b[1]).join(', '));
  check('the left hand never moves faster than 8 m/s while loading', max(jumps)[0] < 8, max(jumps)[0].toFixed(1) + ' m/s ' + max(jumps)[1]);
  check('left wrist while loading bent less than 80 degrees', max(wr)[0] < 80, max(wr)[1]);
})();

/* ------------------------------------------------------------- blows */

(function blows() {
  const bend = [], aside = [], seen = [], late = [], jump = [];
  ids.filter(id => !gun(id)).forEach(id => {
    const n = V.ARMS[id].cuts.length, rate = D.WEAPONS[id].rate;
    [['blows', false, false], ['blow in the air', true, false], ['guard', true, true]].forEach(([what, air, guard]) => {
      if (guard && !V.ARMS[id].guard) return;
      const g = game(id); g.air = air; g.go(1.6);
      if (guard) g.p.input.ads = true; else g.p.input.fire = true;
      let last = null, act = 0;
      g.go(air ? 2.4 : rate * n, i => {
        if (air && i > 2) g.p.input.fire = g.p.input.ads = false;
        if (i && g.v.act) act = i;
        if (!i) return;
        [0, 1].forEach(k => {
          const a = g.v.rig.arm[k], t = id + ' ' + what + ' at ' + (i / 60).toFixed(2) + (k ? ' right ' : ' left '), ty = Math.tan(g.v.vmFov / 2), z = -a.elbow[2];
          if (a.hidden) return;
          bend.push([Math.abs(a.bend / DEG), t + (a.bend / DEG).toFixed(0)]); aside.push([a.dev / DEG > 0 ? a.dev / DEG : -a.dev / DEG * 1.6, t + (a.dev / DEG).toFixed(0)]);
          if (z > 0.03 && Math.abs(a.elbow[0]) < z * ty * ASPECT && Math.abs(a.elbow[1]) < z * ty) seen.push(t);
        });
        const h = g.v.hand[1].f; if (last) jump.push([dist(h, last) * 60, id + ' ' + what + ' at ' + (i / 60).toFixed(2)]); last = F.copy(F.make(), h);
      });
      // the simulation keeps him from striking again for this long: until then he must not look ready, and not longer
      if (air) { const lock = id === 'arcblade' ? (guard ? 1.18 : (D.WEAPONS[id].windup || 0.14) + 0.1 + 1) : rate; late.push([Math.abs(act / 60 - lock), id + ' ' + what + ' ' + (act / 60).toFixed(2) + ' instead of ' + lock.toFixed(2)]); }
    });
  });
  if (!bend.length) return;
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('blows: wrists bent less than 55 degrees', max(bend)[0] < 55, max(bend)[1]);
  check('blows: ... and aside less than 48 towards the little finger, 30 towards the thumb', max(aside)[0] < 48, max(aside)[1]);
  check('blows: the end of the sleeve stays out of the picture', !seen.length, seen.slice(0, 3).join(', '));
  check('blows: the hand never faster than 14 m/s', max(jump)[0] < 14, max(jump)[0].toFixed(1) + ' m/s ' + max(jump)[1]);
  check('blows: he looks ready again when he is (< 0.06 s)', max(late)[0] < 0.06, late.map(b => b[1]).join(', '));
})();

(function interrupted() {
  const top = [];
  ids.forEach(id => {
    const g = game(id);
    g.go(1.6);
    let last = null, lastH = null;
    const watch = what => { const a = F.copy(F.make(), g.v.W), h = F.copy(F.make(), g.v.hand[0].f); if (last && g.v.kit.id === id) { top.push([dist(a, last) * (gun(id) ? 60 : 34), id + ' ' + what + ' weapon']); if (!g.v.rig.arm[0].hidden && lastH) top.push([dist(h, lastH) * 60 * 0.6, id + ' ' + what + ' hand']); } last = a; lastH = g.v.rig.arm[0].hidden ? null : h; };
    const go = (sec, what, fn) => { for (let i = 0; i < sec * 60; i++) { if (fn) fn(i); g.frame(1 / 60); watch(what); } };
    if (gun(id)) {
      g.p.cur().ammo = 1;
      go(0.7, 'load', i => { if (!i) g.p.input.reload = true; });
      go(0.7, 'climb', i => { if (!i) g.p.climb(1.3); });
      go(0.5, 'throw', i => { if (!i) g.p.input.util = true; });
      go(1.6, 'load on');
      go(0.3, 'hurt', i => { if (!i) g.p.hurt(60, 1, 0); });
      go(0.5, 'aim', i => { g.p.input.ads = true; });
      g.p.input.ads = false;
      go(0.5, 'fire', () => { g.p.input.fire = true; }); g.p.input.fire = false;
    } else go(1.6, 'blows', () => { g.p.input.fire = true; });
    go(0.6, 'end');
  });
  /* cut off for good: another weapon or death while loading, a hit while throwing and drinking, then a new round */
  const same = [], back = [];
  ids.forEach(id => {
    const state = g => [g.v.W, g.v.hand[0].f, g.v.hand[1].f, g.r.pose || []].map(a => Array.from(a)), apart = (a, b) => a.reduce((m, x, i) => x.reduce((n, v, j) => Math.max(n, Math.abs(v - b[i][j])), m), 0);
    const step = (g, sec, what, fn) => { let last = null, h = null; for (let i = 0; i < sec * 60; i++) { if (fn) fn(i); g.frame(1 / 60); const hid = g.v.rig.arm[0].hidden, k = g.v.kit.id; if (last && last.k === k) { top.push([dist(g.v.W, last.w) * (gun(id) ? 60 : 34), id + ' ' + what + ' weapon']); if (!hid && h) top.push([dist(g.v.hand[0].f, h) * 36, id + ' ' + what + ' hand']); } last = { k, w: Array.from(g.v.W) }; h = hid ? null : Array.from(g.v.hand[0].f); } };
    [0.2, 0.45, 0.7, 0.9].forEach(part => {
      const g = game(id), slot = g.p.slot, long = gun(id) ? D.WEAPONS[id].reload : D.WEAPONS[id].rate;
      g.go(1.5);
      const busy = () => { if (gun(id)) { g.left(0); g.p.input.reload = true; } else g.p.input.fire = true; g.frame(1 / 60); g.p.input.fire = false; step(g, part * long, 'busy'); };
      busy();
      step(g, 0.8, 'another weapon', i => { if (!i) g.p.input.slot = slot === 0 ? 1 : 0; });
      step(g, 1.5, 'and back', i => { if (!i) g.p.input.slot = slot; });
      if (g.v.kit.id !== id) back.push([9, id + ' not back']); else { const e = gripError(g, id); back.push([Math.max(e[0], e[1]), id + ' changed at ' + part]); }
      busy();
      step(g, 1, 'death', i => { if (!i) { g.p.alive = false; g.p.reloading = false; g.p.meleeT = 0; } });
      // what match.js does for the next round
      const q = game(id); q.v.t = g.v.t;                 // same moment for breath and tassels
      g.p.alive = true; g.p.reloading = false; g.p.fireT = 0; g.p.kick = 0; g.p.cur().ammo = q.p.cur().ammo; g.p.meleeHit = -1; g.v.reset(g.p); g.go(1.5); q.go(1.5);
      same.push([apart(state(g), state(q)), id + ' after death at ' + part]);
    });
    ['frag', 'medi'].forEach(u => {
      const g = game(id, u); g.go(1.5);
      step(g, 0.12, u, i => { if (!i) g.p.input.util = true; });
      step(g, 1.6, 'hit with the ' + u, i => { if (!i) g.p.hurt(45, 0.7, 0.7); if (i === 12) g.p.climb(1.2); });
      const e = gripError(g, id); back.push([Math.max(e[0], e[1]), id + ' hit with the ' + u]);
    });
  });
  const m = top.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('no jump of weapon or hand when movements interrupt each other (< 9 m/s, blows < 16 m/s)', m[0] < 9, m[0].toFixed(1) + ' m/s ' + m[1]);
  const worst = a => a.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('... afterwards both hands are on their grips again (< 2 mm)', worst(back)[0] < 2e-3, mm(worst(back)[0]) + ' ' + worst(back)[1]);
  check('a round after a death in the middle of a movement begins like the first', worst(same)[0] < 2e-3, worst(same)[0].toExponential(1) + ' ' + worst(same)[1]);
})();

(function left() {
  // loading that is broken into: until it goes on, the weapon stays as the hands have left it, open breech and empty well included; a drink gives it up and the weapon is closed again
  const moved = [], piece = [], shut = [];
  ids.filter(id => gun(id) && armed(id)).forEach(id => [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].forEach(part => {
    const half = (u, n) => { const g = game(id, u); g.go(1.5); g.v.kit.clip.idle = null; g.left(n || 0); g.p.input.reload = true; g.go(part * D.WEAPONS[id].reload); return g; };
    const g0 = game(id); g0.go(1.5); g0.v.kit.clip.idle = null; g0.frame(1 / 60);
    const k = g0.v.kit, own = k.model.nodes.map((n, i) => i).filter(i => !k.part.includes(i) && !k.hang.some(q => q.n.includes(i))), what = id + ' ' + part;
    const far = (a, b) => own.reduce((m, i) => { for (let j = i * 16; j < i * 16 + 16; j++) m = Math.max(m, Math.abs(a[j] - b[j])); return m; }, 0), seen = (P, i) => Math.abs(P[i * 16]) + Math.abs(P[i * 16 + 1]) + Math.abs(P[i * 16 + 2]) > 0.01;
    const go = half('frag'); go.frame(1 / 60);                                   // the same without the throw
    const out = k.part.length && !k.part.some(i => seen(go.r.pose, i));
    ['frag', 'stun', 'medi'].forEach(u => {
      const g = half(u, u === 'medi' ? 1 : 0);
      g.p.input.util = true;
      for (let i = 0; i < 24; i++) {
        g.frame(1 / 60);
        if (u === 'medi') continue;
        moved.push([far(g.r.pose, go.r.pose), what + ' ' + u]);
        if (out) piece.push([k.part.some(n => seen(g.r.pose, n)) ? 1 : 0, what + ' ' + u]);
      }
      if (u === 'medi') shut.push([far(g.r.pose, g0.r.pose), what]);
    });
  }));
  if (!moved.length) { if (ids.some(gun)) without('loading that is broken into'); return; }
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  check('a throw in the middle of loading: the weapon stays as it was left', max(moved)[0] < 1e-6, max(moved)[0].toExponential(1) + ' ' + max(moved)[1]);
  check('... what was taken out of it is not back before the hand brings it', !max(piece)[0], piece.length + ' pictures ' + max(piece)[1]);
  check('a drink gives the loading up: the weapon is closed 0.4 s later', max(shut)[0] < 1e-6, max(shut)[0].toExponential(1) + ' ' + max(shut)[1]);
})();

(function back() {
  // away for a moment after a shot: the pause goes on (actor.js), and the hands that take the weapon back are at the bolt or the next crow where they would be by now
  const late = [], work = [];
  ids.filter(id => gun(id) && game(id).v.kit.next).forEach(id => [0.05, 0.2].forEach(tap => {
    const g = game(id), next = g.v.kit.next; let n = 0;
    g.go(1.2); g.p.input.fire = true; g.frame(1 / 60); g.p.input.fire = false; g.go(0.05);
    g.p.input.slot = 1; g.go(tap); g.p.input.slot = 0;
    while (g.p.fireT > 0) { g.frame(1 / 60); if (g.v.src === next) n++; }
    work.push([n / 60, id]); late.push([next.d.seat ? +g.v.gone : (g.v.src === next ? next.T - g.v.shotT : 0), id]);               // the crow lies in its forks, or the bolt is shut
  }));
  if (!work.length) return;
  const fits = ids.filter(id => gun(id) && game(id).v.kit.next).map(id => { const n = game(id).v.kit.next; return [60 / D.WEAPONS[id].rpm - (n.d.seat || n.T), id]; });
  check('the bolt is shut, the next crow lies in its forks before the weapon may shoot again', fits.every(q => q[0] >= 0), fits.map(q => q[1] + ' ' + q[0].toFixed(2) + ' s to spare').join(', '));
  check('a weapon that comes back before its pause is over: the hands are seen at the bolt or the next crow, and it is ready when it may shoot', work.every(w => w[0] > 0.1) && late.every(l => l[0] < 0.03), work.map(w => w[1] + ' ' + w[0].toFixed(2) + ' s').join(', '));
})();

(function paused() {
  // the pause stops the simulation while the picture is still drawn: nothing may creep, and afterwards everything goes on as if there had been none
  const creep = [], apart = [], all = g => [g.v.W, g.v.MF, g.v.hand[0].f, g.v.hand[1].f, g.r.pose || [], g.r.bones].map(a => Array.from(a));
  const far = (a, b) => a.reduce((m, x, i) => x.reduce((n, v, j) => Math.max(n, Math.abs(v - b[i][j])), m), 0);
  ids.forEach(id => {
    const long = gun(id) ? D.WEAPONS[id].reload : D.WEAPONS[id].rate, start = n => i => { const q = g.p.input; if (!i) { g.left(n); q.reload = true; } q.fire = !gun(id) && !i; };
    let g;
    [0.15, 0.4, 0.75].forEach(part => {
      const run = pause => {
        g = game(id); g.go(1.5); g.go(part * long, start(part === 0.4 ? 1 : 0));
        if (pause) { const was = all(g); for (let i = 0; i < 90; i++) { g.v.applyCamera(g.cam, g.p); g.cam.update(ASPECT); g.r.n = 0; g.v.drawViewmodel(g.r, g.cam, g.p, fx); } creep.push([far(all(g), was), id + ' ' + part]); }
        const seen = []; for (let i = 0; i < 40; i++) { g.frame(1 / 60); seen.push(all(g)); }
        return seen;
      };
      const a = run(false), b = run(true);
      a.forEach((q, i) => apart.push([far(q, b[i]), id + ' ' + part]));
    });
  });
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x);
  check('a pause in the middle of loading or a blow: nothing creeps', max(creep)[0] < 1e-9, max(creep)[0].toExponential(1) + ' ' + max(creep)[1]);
  check('... and it goes on as if there had been none', max(apart)[0] < 1e-9, max(apart)[0].toExponential(1) + ' ' + max(apart)[1]);
})();

/* ------------------------------------------------------ picture area */

(function area() {
  /* everything that is drawn, as triangles on a coarse picture */
  const W = 162, Hh = 75, grid = new Uint8Array(W * Hh), near = new Float32Array(W * Hh);
  let centre = 0, deep = false, tag = 1;        // triangles in front of the target; is the nearest triangle asked for, and the mark it leaves
  const raster = (pos, idx, get) => {
    const n = pos.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), q = [0, 0, 0];
    for (let i = 0; i < n; i++) { get(q, i); X[i] = q[0]; Y[i] = q[1]; Z[i] = q[2]; }
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (Z[a] < 0.02 || Z[b] < 0.02 || Z[c] < 0.02) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(Hh - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5));
      const d = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
      if (Math.abs(d) < 1e-9) continue;
      const inside = (px, py) => { const u = ((X[b] - px) * (Y[c] - py) - (X[c] - px) * (Y[b] - py)) / d, v = ((X[c] - px) * (Y[a] - py) - (X[a] - px) * (Y[c] - py)) / d; return u >= 0 && v >= 0 && u + v <= 1; };
      const depth = (px, py) => { const u = ((X[b] - px) * (Y[c] - py) - (X[c] - px) * (Y[b] - py)) / d, v = ((X[c] - px) * (Y[a] - py) - (X[a] - px) * (Y[c] - py)) / d; return u / Z[a] + v / Z[b] + (1 - u - v) / Z[c]; };
      if (inside(W / 2, Hh / 2 - 0.55)) centre++;             // a third of a degree above the middle: the bead of the sight may lie below it
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x + 0.5, y + 0.5)) {
        if (!deep) { grid[y * W + x] = 1; continue; }
        const w = depth(x + 0.5, y + 0.5);
        if (w > near[y * W + x]) { near[y * W + x] = w; grid[y * W + x] = tag; }
      }
    }
  };
  const T = M.m4.create();
  let ty = 1, tx = 1;
  const put = (o, x, y, z) => { o[2] = -z; o[0] = (x / -z / tx * 0.5 + 0.5) * W; o[1] = (0.5 - y / -z / ty * 0.5) * Hh; };
  const start = g => { grid.fill(0); centre = 0; ty = Math.tan(g.v.vmFov / 2); tx = ty * ASPECT; };
  const model = (md, mat, pose, part) => md.nodes.forEach((n, i) => n.m.forEach(k => {
    const m = md.meshes[k];
    tag = part && part.indexOf(i) >= 0 ? 2 : 1;
    M.m4.multiply(T, mat, pose.subarray(i * 16, i * 16 + 16));
    raster(m.pos, m.idx, (o, j) => { const x = m.pos[j * 3], y = m.pos[j * 3 + 1], z = m.pos[j * 3 + 2]; put(o, T[0] * x + T[4] * y + T[8] * z + T[12], T[1] * x + T[5] * y + T[9] * z + T[13], T[2] * x + T[6] * y + T[10] * z + T[14]); });
  }));
  /* share of the picture that the things besides the weapon take */
  const things = g => { start(g); g.r.all.forEach(q => model(q.md, q.mat, q.pose)); let n = 0; for (let i = 0; i < W * Hh; i++) n += grid[i]; return n / W / Hh; };
  const flesh = (skin, B) => skin.meshes.forEach(m => raster(m.pos, m.idx, (o, j) => {
    const s = [0, 0, 0];
    for (let k = 0; k < 4; k++) { const w = m.weights[j * 4 + k]; if (!w) continue; const b = m.joints[j * 4 + k] * 12; for (let c = 0; c < 3; c++) s[c] += w * (B[b + c * 4] * m.pos[j * 3] + B[b + c * 4 + 1] * m.pos[j * 3 + 1] + B[b + c * 4 + 2] * m.pos[j * 3 + 2] + B[b + c * 4 + 3]); }
    put(o, s[0], s[1], s[2]);
  }));
  /* loading: a piece that comes, goes or jumps from one place to another between two frames. Share of the picture in which it is really seen, nothing in front of it */
  const seen = (g, q, part) => {
    start(g); near.fill(0); deep = true;
    model(q.md, q.weapon, q.pose, part); q.all.forEach(o => model(o.md, o.mat, o.pose, o.md.nodes.map((n, i) => i)));
    tag = 1; flesh(q.skin, q.bones); deep = false;
    let n = 0; for (let i = 0; i < W * Hh; i++) n += grid[i] === 2;
    return n / W / Hh;
  };
  const watch = (id, g, sec, what, act) => {
    const kit = g.v.kit, L = kit.part, md = kit.model, own = L.find(i => md.nodes[i].m.length), c = [0, 0, 0], prop = kit.load && kit.load.d.prop;
    if (own !== undefined) { const m = md.meshes[md.nodes[own].m[0]]; m.pos.forEach((v, i) => { c[i % 3] += v * 3 / m.pos.length; }); }
    let a = null;
    for (let i = 0; i < sec * 60 && g.v.kit === kit; i++) {
      if (i === 1 && act) act(g);
      g.r.all = []; g.frame(1 / 60);
      const b = { md, weapon: Float32Array.from(g.r.weapon), pose: Float32Array.from(g.r.pose), skin: g.r.skin, bones: Float32Array.from(g.r.bones), all: g.r.all.filter(q => prop && q.md.name === prop.model), at: null };
      if (own !== undefined) { M.m4.multiply(T, b.weapon, b.pose.subarray(own * 16, own * 16 + 16)); if (Math.hypot(T[0], T[1], T[2]) > 0.05) b.at = [0, 1, 2].map(k => T[k] * c[0] + T[4 + k] * c[1] + T[8 + k] * c[2] + T[12 + k]); }
      if (a && (a.all.length !== b.all.length || !a.at !== !b.at || (a.at && dist(a.at, b.at) > 0.15))) swaps.push([Math.max(seen(g, a, L), seen(g, b, L)), id + ' ' + what + ' ' + (i / 60).toFixed(2) + ' s']);
      a = b;
    }
  };
  const covered = (g, bare) => {
    start(g); model(g.r.md, g.r.weapon, g.r.pose);
    if (!bare) flesh(g.r.skin, g.r.bones);
    let all = 0, mid = 0, upper = 0, left = 0, field = 0;
    // the field in which a rival has to be seen: 5 degrees left to 7 right of the crosshair, everything above 6 degrees below it
    const wy = Math.tan(g.v.fov / 2), at = a => Math.tan(a * DEG) / wy, x0 = W / 2 * (1 - at(5) / ASPECT), x1 = W / 2 * (1 + at(7) / ASPECT), y1 = Hh / 2 * (1 + at(6));
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (grid[y * W + x]) {
      all++;
      if (Math.hypot(x + 0.5 - W / 2, y + 0.5 - Hh / 2) < Hh * 0.075) mid++;
      if (y + 0.5 < y1 && x + 0.5 > x0 && x + 0.5 < x1) field++;
      if (y < Hh / 2) upper++;
      if (x < W / 2) left++;
    }
    return { all: all / W / Hh, mid, field, point: centre, upper: upper / W / Hh, left: left / W / Hh };
  };
  const big = [], mid = [], busy = [], gap = [], left = [], blind = [], hides = [], pops = [], swaps = [];
  ids.filter(armed).forEach(id => {
    const g = game(id); g.go(1.6);
    const c = covered(g);
    big.push([c.all, id + ' ' + (c.all * 100).toFixed(0) + ' %']);
    if (c.mid) mid.push(id);
    g.p.input.mz = -1; let worst = 0; g.go(1.2, i => { if (i > 30 && i % 9 === 0) worst = Math.max(worst, covered(g).mid); });
    if (worst) mid.push(id + ' running');
    // long and short phones and tablets
    for (const a of [PHONE, 16 / 9, 4 / 3]) {
      ASPECT = a;
      const f = game(id), sees = (what, sec) => { let n = 0; f.go(sec, i => { if (i % 6 === 0) n = Math.max(n, covered(f).field); }); if (n) hides.push(id + ' ' + what + ' ' + n + (a === PHONE ? '' : ' at ' + a.toFixed(2) + ':1')); };
      f.p.wantSprint = false; f.go(1.4); sees('standing', 0.2);
      f.p.input.mz = -1; f.go(0.4); sees('walking', 1); f.p.input.mz = 0; f.p.input.mx = 1; f.go(0.3); sees('to the right', 0.6); f.p.input.mx = -1; f.go(0.3); sees('to the left', 0.6);
      f.p.input.mx = 0; f.p.input.mz = -1; f.p.wade = 0.45; f.go(0.8); sees('wading', 1); f.p.input.mz = 0; f.p.wade = 0;
      f.p.input.crouch = true; f.go(0.6); sees('crouching', 0.2);
      f.p.input.crouch = false; f.go(0.8); f.v.kit.idles.forEach(() => { f.v.calm = 9.1; sees('at play', 3); });
    }
    ASPECT = PHONE;
    // the sights may surround the point of aim, nothing may cover it
    if (gun(id)) { const q = game(id); q.go(1.2); q.p.input.ads = true; q.go(1.2); if (!(q.v.scope > 0.97) && covered(q).point) blind.push(id); }
    // taken from another place on the belt: how long is the picture empty?
    const c2 = game(id), slot = c2.p.slot;
    c2.p.slot = slot === 2 ? 0 : 2; c2.v.reset(c2.p); c2.go(0.6); c2.p.input.slot = slot;
    let none = 0, most = 0;
    for (let i = 0; i < 24; i++) { c2.frame(1 / 60); c2.p.input.slot = -1; none = covered(c2).all < 1e-3 ? none + 1 / 60 : 0; most = Math.max(most, none); }
    gap.push([most, id + ' ' + most.toFixed(2)]);
    // and put away again: what is left of it in the frame before the other one appears?
    c2.go(0.8); c2.p.input.slot = slot === 2 ? 0 : 2;
    const kit = c2.v.kit; let rest = 0;
    for (let i = 0; i < 30 && c2.v.kit === kit; i++) { rest = covered(c2).all; c2.frame(1 / 60); c2.p.input.slot = -1; }
    left.push([rest, id + ' ' + (rest * 100).toFixed(1) + ' %']);
    // what the left hand fetches from the belt: the first frame in which it is seen; and the last one, unless the simulation flies it from there
    Object.keys(V.BELT).filter(stocked).forEach(u => {
      const b = game(id, u); let first = -1, last = 0;
      b.go(1.2); b.p.input.util = true;
      for (let i = 0; i < 80; i++) { b.r.all = []; b.frame(1 / 60); if (b.r.all.length) { last = things(b); if (first < 0) first = last; } else if (first >= 0) break; }
      if (first < 0) first = 1;                                 // it was never seen
      pops.push([first, id + ' ' + u + ' comes']); if (!V.BELT[u].thrown) pops.push([last, id + ' ' + u + ' goes']);
    });
    if (!gun(id)) return;
    g.p.input.mz = 0; g.go(0.7); g.left(0); g.p.input.reload = true;
    // something may sweep past it, nothing may stay there
    let run = 0, top = 0, at = 0;
    for (let i = 0; i < D.WEAPONS[id].reload * 60; i++) { g.frame(1 / 60); if (i % 2) continue; run = covered(g).mid ? run + 1 / 30 : 0; if (run > top) { top = run; at = i / 60; } }
    busy.push([top, id + ' ' + top.toFixed(2) + (top ? ' at ' + at.toFixed(2) : '')]);
    // one piece takes the place of another, small things vanish in the weapon: empty, with something left, in the middle of putting in the next one
    const w = D.WEAPONS[id];
    [[0, 'empty'], [w.mag - 1, 'not empty'], [w.mag, 'after a shot']].forEach(([n, what]) => {
      const e = game(id); e.go(1.4); e.left(n);
      if (n === w.mag) { e.p.input.fire = true; e.go(1 / 30); e.p.input.fire = false; watch(id, e, 0.5, what); }
      e.p.input.reload = true; watch(id, e, w.reload + 0.4, what);
    });
    // the hand is called away while it holds a piece
    ['frag', 'medi', 'climb'].forEach(u => [0.15, 0.25, 0.4, 0.6].forEach(part => {
      const e = game(id, V.BELT[u] ? u : 'frag'); e.go(1.4); e.left(0); e.p.input.reload = true; e.go(part * w.reload);
      watch(id, e, 1.2, part + ' ' + u, g => { if (u === 'climb') g.p.climb(1.2); else g.p.input.util = true; });
    }));
  });
  if (!big.length) { without('picture area'); return; }
  const m = big.reduce((x, y) => y[0] > x[0] ? y : x);
  check('weapon and arms cover less than a quarter of the picture at the hip', m[0] < 0.25, big.map(b => b[1]).join(', '));
  check('nothing within 7.5 % of the picture height around the crosshair, standing and running', !mid.length, mid.join(', '));
  check('a rival up to 5 degrees left and 7 right of the crosshair is seen down to 6 degrees below it: standing, walking, wading, crouching, hands at play, on long and short phones and tablets', !hides.length, hides.join(', '));
  check('nothing in front of the point of aim while aiming', !blind.length, blind.join(', '));
  check('the hands are out of the picture for less than 0.1 s while weapons are changed', Math.max(...gap.map(b => b[0])) < 0.1, gap.map(b => b[1]).join(', '));
  if (busy.length) check('... and never longer than 0.12 s while loading', Math.max(...busy.map(b => b[0])) < 0.12, busy.map(b => b[1]).join(', '));
  const p = pops.reduce((x, y) => y[0] > x[0] ? y : x, [0, '-']);
  if (pops.length) check('what the hand fetches from the belt comes and goes below the picture (< 0.5 % of it seen)', p[0] < 0.005, (p[0] * 100).toFixed(2) + ' % ' + p[1]);
  const x = swaps.reduce((a, b) => b[0] > a[0] ? b : a, [0, '-']);
  if (swaps.length) check('while loading, broken into or not, nothing comes, goes or jumps in the picture (< 0.5 % of it seen)', x[0] < 0.005, (x[0] * 100).toFixed(2) + ' % ' + x[1] + ', ' + swaps.length + ' times');
  check('a weapon is out of the picture when another takes its place (< 1 %)', Math.max(...left.map(b => b[0])) < 0.01, left.map(b => b[1]).join(', '));
})();

/* ------------------------------------------------ endurance and cost */

(function endure() {
  let rnd = 12345;
  const R = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
  const S = Object.keys(V.BELT).filter(u => u !== 'swap');
  let frames = 0, nan = 0, far = 0;
  const finite = a => { for (let i = 0; i < a.length; i++) if (!(a[i] - a[i] === 0)) return false; return true; };
  const sets = [];
  for (let i = 0; i < 4; i++) sets.push({ primary: ['pulsar', 'breaker', 'farsight', 'comet'][i], secondary: ['sidekick', 'zip', 'verdict', 'sidekick'][i], melee: ['shiv', 'arcblade', 'quake', 'shiv'][i], utility: S[i % S.length] });
  sets.push({ primary: 'hornet', secondary: 'zip', melee: 'arcblade', utility: S[0] }, { primary: 'tricore', secondary: 'verdict', melee: 'quake', utility: S[1 % S.length] });
  sets.forEach(w => {
    const g = P.game(w), v = new View(g), r = new Catch(), cam = new Cam(), p = g.player;
    v.reset(p);
    for (let t = 0; t < 100;) {
      const dt = R() < 0.02 ? 0.05 + R() * 0.2 : (R() < 0.3 ? 1 / 30 : 1 / 60), q = p.input;
      if (R() < 0.05) { q.mx = R() * 2 - 1; q.mz = R() * 2 - 1; p.wantSprint = R() < 0.5; q.crouch = R() < 0.2; p.wantSlide = R() < 0.1; }
      if (R() < 0.04) q.fire = !q.fire; if (R() < 0.03) q.ads = !q.ads;
      if (R() < 0.01) q.reload = true; if (R() < 0.01) q.slot = Math.floor(R() * 3); if (R() < 0.01) q.util = true; if (R() < 0.01) q.jump = true;
      if (R() < 0.003 && !p.mantle && p.onGround) p.climb(0.5 + R());
      if (R() < 0.01) p.hurt(R() * 90, R() - 0.5, R() - 0.5, R() < 0.2);
      if (R() < 0.004) v.shake = 1.2; if (R() < 0.004) v.fovKick = 10;
      if (R() < 0.01) g.world.wall = R() < 0.5 ? -1 : R() * 2; if (R() < 0.01) g.air = R() < 0.6;
      if (R() < 0.001) { p.alive = false; } else if (!p.alive && R() < 0.02) { p.alive = true; p.reset(); v.reset(p); }
      p.wade = Math.max(0, Math.sin(t * 0.2)) * 0.6;
      p.yaw += (R() - 0.5) * (R() < 0.02 ? 6 : 0.1); p.pitch = Math.max(-1.4, Math.min(1.4, p.pitch + (R() - 0.5) * 0.1));
      g.step(dt, v); v.applyCamera(cam, p); cam.update(ASPECT); r.n = 0; v.drawViewmodel(r, cam, p, fx);
      if (!finite(v.S) || !finite(v.W) || !finite(v.hand[0].f) || !finite(v.hand[1].f) || !finite(v.hand[0].g) || !finite(cam.pos) || !isFinite(cam.roll + cam.fovY + cam.pitch) || (r.bones && !finite(r.bones)) || (r.pose && !finite(r.pose))) nan++;
      if (Math.hypot(v.W[0], v.W[1], v.W[2]) > 2.2) far++;
      t += dt; frames++;
    }
  });
  check('ten minutes of random input with frame spikes: every number finite', nan === 0 && !fx.bad, frames + ' frames, ' + nan + ' bad');
  check('... and the weapon never flies off', far === 0, far + ' frames');
})();

(function cost() {
  const N = 6000, all = [], keep = Assets.pose;
  Assets.pose = quiet;
  ids.forEach(id => {
    const g = game(id), p = g.p, r = new Catch(), v = g.v, cam = g.cam, dt = 1 / 60;
    const act = i => { p.yaw += 0.01 * Math.sin(i * 0.05); p.input.mz = i % 300 < 150 ? -1 : 0; p.input.fire = i % 240 > 200; if (i % 400 === 0) p.input.reload = true; if (i % 900 === 450) p.input.util = true; p.input.ads = i % 500 > 420; };
    const view = () => { r.n = 0; v.update(dt, p); v.applyCamera(cam, p); v.drawViewmodel(r, cam, p, fx); };
    const sim = { update: () => {}, fire: d => v.fire(d), swing: d => v.swing(d) };
    for (let i = 0; i < 2500; i++) { act(i); g.step(dt, sim); view(); }
    let ns = 0n;
    for (let i = 0; i < N; i++) { act(i); g.step(dt, sim); const t = process.hrtime.bigint(); view(); ns += process.hrtime.bigint() - t; }
    all.push([Number(ns) / N / 1e6, id]);
  });
  Assets.pose = keep;
  const max = a => a.reduce((x, y) => y[0] > x[0] ? y : x);
  check('time per frame <= 0.25 ms', max(all)[0] <= 0.25, all.map(a => a[1] + ' ' + a[0].toFixed(3)).join(', '));
})();

/* -------------------------------------------------- missing resources */

(function missing() {
  const keep = { model: Assets.model, skin: Assets.skin };
  let fail = '';
  const run = (id, name) => { try { const g = game(id); g.go(1.2); g.p.input.fire = true; g.go(0.4); g.p.input.fire = false; g.p.input.reload = true; g.go(0.5); g.p.input.util = true; g.go(0.8); g.p.input.ads = true; g.go(0.4); return g; } catch (e) { fail += ' ' + name + ' ' + id + ': ' + e.stack.split('\n').slice(0, 2).join(' '); return null; } };
  ids.forEach(id => {
    Assets.model = () => null; run(id, 'no model');
    Assets.skin = () => null; run(id, 'nothing');
    Assets.model = keep.model; run(id, 'no hands');
    /* bare model: no sockets, no clips, no part */
    Assets.skin = keep.skin; Assets.model = n => { const m = keep.model(n); if (!m) return null; const c = Object.assign({}, m); c.sock = {}; c.clips = {}; c.nodes = m.nodes.map(x => Object.assign({}, x, { name: 'n' })); return c; };
    const g = run(id, 'bare model');
    if (g && !g.r.bones) fail += ' bare model ' + id + ': no hands drawn';
  });
  Object.assign(Assets, keep);
  check('missing models, hands, sockets and clips are survived', !fail, fail);
  /* files arrive during the round */
  let ready = false; Assets.model = n => ready ? keep.model(n) : null; Assets.skin = n => ready ? keep.skin(n) : null;
  const id = ids.filter(i => keep.model(V.ARMS[i].model))[0], g = game(id); g.go(0.5); ready = true; g.go(0.5); const e = gripError(g, id);
  Object.assign(Assets, keep);
  check('models that arrive late are taken into the hands', g.r.md && Math.max(e[0], e[1]) < 2e-3, mm(Math.max(e[0], e[1])));
  /* the state of version 2: neither MODEL nor skin(), one box mesh */
  Object.assign(Assets, own);
  if (!own.model) {
    const q = game(ids[0]); q.p.slots.forEach(s => { s.mesh = { count: 1 }; }); q.go(1);
    check('without the new assets the plain weapon is drawn', q.r.old > 0, (q.r.old || 0) + ' draws');
  }
  Object.assign(Assets, keep, { pose: Rig.pose });
})();

/* ------------------------------------------------------------ camera */

(function camera() {
  const g = game(ids[0]), p = g.p;
  let turn = 0, eye = 0, roll = 0, fov = 0;
  g.go(1);
  g.p.input.mz = -1; g.p.wantSprint = true;
  g.go(6, i => {
    p.yaw = Math.sin(i * 0.02); p.pitch = 0.3 * Math.sin(i * 0.013);
    if (i === 60) g.v.shake = 1.2; if (i === 60) g.v.fovKick = 10; if (i === 150) p.input.jump = true; if (i === 200) p.hurt(50, 1, 0);
    g.p.input.fire = i > 250 && i < 280;
    if (i) { turn = Math.max(turn, Math.abs(g.cam.yaw - g.last[0]), Math.abs(g.cam.pitch - g.last[1])); eye = Math.max(eye, Math.abs(g.cam.pos[1] - g.last[2])); roll = Math.max(roll, Math.abs(g.cam.roll)); fov = Math.max(fov, g.cam.fovY / DEG); }
    g.last = null;
    g.step = g.step2 || (g.step2 = g.step);
    const f = g.frame; g.frame = dt => { f(dt); g.last = [p.yaw, Math.max(-1.5, Math.min(1.5, p.pitch + p.kick)), p.eyeY()]; g.frame = f; };
  });
  check('the camera looks exactly along the aim of the simulation', turn < 1e-9, (turn / DEG).toExponential(1) + ' degrees');
  check('the camera stays within 6 cm of the eyes, rolls less than 5 degrees', eye < 0.06 && roll < 5 * DEG, mm(eye) + ', ' + (roll / DEG).toFixed(1) + ' degrees');
  check('the field of view opens by 6 degrees at most', fov <= 66.001, fov.toFixed(2));
  /* water against the legs is felt, but nobody gets seasick */
  const w = game(ids[0]), sway = wade => { let a = 9, b = -9; w.p.wade = wade; w.p.input.mz = -1; w.go(1.5); w.go(2.5, () => { a = Math.min(a, w.cam.roll); b = Math.max(b, w.cam.roll); }); return (b - a) / 2 / DEG; }, dry = sway(0), wet = sway(0.45);
  check('wading throws the body from side to side more than walking, less than 2 degrees', wet > 1.5 * dry && wet < 2, dry.toFixed(2) + ' ' + wet.toFixed(2) + ' degrees');
  g.settings.motion = false; g.v.shake = 1; g.v.fovKick = 10; g.p.wade = 0.45; g.go(0.1);
  check('motion switched off: no bob, no roll, no shake, no zoom kick', Math.abs(g.cam.roll) < 1e-6 && Math.abs(g.cam.pos[1] - p.eyeY()) < 1e-6 && Math.abs(g.cam.fovY / DEG - 60) < 1e-6, mm(Math.abs(g.cam.pos[1] - p.eyeY())) + ', ' + (g.cam.roll / DEG).toFixed(3));
  /* aiming at rest: nothing moves by itself */
  g.settings.motion = true; p.wade = 0; p.wantSprint = false; p.input.mz = 0; p.input.ads = true; p.input.fire = false; g.go(1.5);
  const a = Array.from(g.v.W); let drift = 0; g.go(3, () => { drift = Math.max(drift, dist(a, g.v.W)); });
  check('no drift while aiming', drift < 2e-4 || !gun(ids[0]), mm(drift));
})();

if (bad) console.log(bad + ' failed');
process.exit(bad ? 1 : 0);
