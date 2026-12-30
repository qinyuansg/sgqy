'use strict';
/**
 * Every movement of a fighter in the real simulation with the real bodies, frame by frame at 60 pictures per second: nothing jumps, feet
 * stand still and stay on the ground, wrists, elbows and knees stay within what a human has, a weapon goes round the body and not through it.
 * Movements that begin in the middle of a stride are played from several places in it. Needs harness.js of the simulation tests; the
 * scenes run in a process of their own because the harness replaces modules.
 *
 *   ARMS=<folder with weapon .bin> BODIES=<folder with ibis.bin, hart.bin> node tools/tests/anim_test_moves.js [word]      prints what was measured
 *
 * jump = largest change of the speed of a joint within one frame, in cm per frame. The body of a runner who stops at a wall changes by 9,
 * a foot that hits the ground by 10 to 18; anything above that in the free movement of a limb is seen as a jerk.
 * turn = largest change of the turn of a bone within one frame, in degrees per frame: a head that snaps round or toes that turn over do not
 * move a single joint. Toes that leave the ground in a sprint have 25, everything else in the free movement of a limb stays below 20.
 * splay = how far a foot points away from the pelvis, in degrees.
 */
var fs = require('fs'), path = require('path');
var HARNESS = path.join(__dirname, 'harness.js'), DEG = 57.2958, DT = 1 / 60;
var HEAD = 4, FORE = [7, 11], HAND = [8, 12], ARM = [6, 10], THIGH = [13, 17], SHIN = [14, 18], FOOT = [15, 19], TOE = [16, 20], KEY = [0, 2, HEAD, 7, 11, 8, 12, 14, 18, 15, 19];

function go(a, f, r) { var s = Math.sin(a.yaw), c = Math.cos(a.yaw); a.input.mx = -s * f + c * r; a.input.mz = -c * f - s * r; }
function once(P, t, fn) { if (t > 0.02 && !P.done) { P.done = 1; fn(); } }
function reload(a, m, t, P) { once(P, t, function () { a.slots[a.slot].ammo = 1; a.input.reload = true; }); }
function stage(from) { return function (a, m, t) { a.view.stage = { relax: 1, stow: Math.abs(from - Math.max(0, Math.min(1, (t - 0.05) / 0.95))), look: null }; }; }

/*
 * name: [seconds, limits, run(a, m, t, P), options]. Limits: jump (all joints), turn (all bones), wrist (left, right), elbow, trunk (closest the weapon comes
 * to the spine, m), knees (how far they get below the ground, m), hands (jump of the hands while they lie on an edge). Options: len free lane needed, turn (rad) of the fighter against his lane, from (share of the lane), at [x, y, z, yaw]
 * on the court, wall (height of something to climb, `from` or 3 m in front), water (depth everywhere, m), ways (directions, P.way), wide (half width of the
 * lane), slot, util, arms, phases (places in the stride), pre (seconds before)
 */
var LONG = ['pulsar', 'hornet', 'breaker', 'tricore', 'farsight', 'comet'], SMALL = ['sidekick', 'zip', 'verdict'], BLADES = ['shiv', 'arcblade', 'quake'];
var MOVES = {
  'stands at the ready': [1, { jump: 1, turn: 2, wrist: [50, 56] }, null, { arms: LONG.concat(SMALL, BLADES) }],
  'runs': [0.7, { jump: 6, turn: 15, wrist: [52, 66] }, function (a) { go(a, 0.85, 0); }, { len: 9, arms: LONG.concat(SMALL, BLADES) }],
  'sprints': [0.7, { jump: 7.5, turn: 32, wrist: [66, 72] }, function (a) { go(a, 1, 0); }, { len: 11, arms: ['pulsar', 'sidekick', 'quake'] }],
  'aims and fires': [0.8, { jump: 6, turn: 8, wrist: [56, 90] }, function (a, m, t) { a.input.ads = true; a.input.fire = t > 0.3; a.slots[a.slot].ammo = 9; }, { arms: LONG.concat(SMALL), pre: 1.4 }],
  'turns back from a run': [0.7, { jump: 15, turn: 25 }, function (a, m, t) { go(a, t < 0.05 ? 1 : -1, 0); }, { len: 9, phases: 8 }],
  'cuts from left to right': [0.7, { jump: 13, turn: 30 }, function (a, m, t) { go(a, 0, t < 0.05 ? -1 : 1); }, { len: 9, turn: Math.PI / 2, phases: 8 }],
  'turns back on the diagonal': [0.7, { jump: 16, turn: 21 }, function (a, m, t) { var k = t < 0.05 ? 0.7 : -0.7; go(a, k, k); }, { len: 9, turn: Math.PI / 4, phases: 8 }],
  'circles round something': [1.6, { jump: 16, turn: 19 }, function (a, m, t) { var k = Math.max(0, t) * 3.93; go(a, Math.cos(k) * 0.85, Math.sin(k) * 0.85); }, { len: 5, wide: 1.9, phases: 4 }],
  'wades in every direction': [1, { jump: 5.5, turn: 24 }, function (a, m, t, P) { go(a, Math.cos(P.way) * 0.85, Math.sin(P.way) * 0.85); }, { len: 7, water: 0.42, ways: 8, phases: 2 }],
  'stops': [0.7, { jump: 11, turn: 14 }, function (a, m, t) { if (t < 0.05) go(a, 0.85, 0); }, { len: 9, phases: 8 }],
  'turns on the spot': [1.4, { jump: 7.5, turn: 10 }, function (a, m, t, P) { a.yaw = P.yaw + Math.max(0, Math.min(2.4, t * 2.4)); }],
  'crouches and rises': [1.4, { jump: 4.5, turn: 11 }, function (a, m, t) { a.input.crouch = t > 0.02 && t < 0.7; }],
  'slides': [1.4, { jump: 19, turn: 32 }, function (a, m, t) { go(a, 1, 0); a.input.crouch = t > 0.02 && t < 1; }, { len: 13, phases: 8 }],
  'slides until it ends, then runs on': [2.1, { jump: 19, turn: 32, knees: -0.05 }, function (a, m, t, P) { go(a, 1, 0); if (a.sliding) P.slid = 1; a.input.crouch = t > 0.02 && !(P.slid && !a.sliding); }, { len: 13, phases: 8, pre: 0.4 }],
  'gets up in the middle of a slide': [1, { jump: 19, turn: 32, knees: -0.05 }, function (a, m, t) { go(a, 1, 0); a.input.crouch = t > 0.02 && t < 0.6; }, { len: 13, phases: 8 }],
  'jumps': [1.05, { jump: 14, turn: 25 }, function (a, m, t, P) { go(a, 0.85, 0); once(P, t, function () { a.input.jump = true; }); }, { len: 9, phases: 8 }],
  'stairs up': [0.8, { jump: 7, turn: 15 }, function (a) { go(a, 0.85, 0); }, { at: [-10.5, 0, -7.2, 0], pre: 0.25 }],
  'stairs down': [0.8, { jump: 15, turn: 21 }, function (a) { go(a, 0.85, 0); }, { at: [-10.5, 0.96, -11.9, Math.PI], pre: 0.25 }],
  'climbs a wall of 1 m': [1, { jump: 21, turn: 40, hands: 8 }, function (a) { go(a, 0.85, 0); }, { wall: 1, pre: 0.6 }],
  'climbs a wall of 1.5 m': [1.2, { jump: 21, turn: 40, hands: 8 }, function (a) { go(a, 0.85, 0); }, { wall: 1.5, pre: 0.6 }],
  'climbs a wall right in front of him': [1, { jump: 23, turn: 40, hands: 8 }, function (a) { go(a, 1, 0); }, { wall: 1.5, from: 0.9, pre: 0.1, arms: ['pulsar', 'comet'] }],
  'climbs a wall backwards': [1, { jump: 21, turn: 40, wrist: [75, 75] }, function (a) { go(a, -0.85, 0); }, { wall: 1, turn: Math.PI, pre: 0.6, arms: ['pulsar', 'comet', 'quake'] }],
  'climbs a wall sideways': [1, { jump: 21, turn: 40, wrist: [116, 116], hands: 9 }, function (a, m, t, P) { go(a, 0, P.way ? 0.85 : -0.85); }, { wall: 1, turn: -Math.PI / 2, ways: 2, pre: 0.6, arms: ['pulsar', 'verdict'] }],
  'reloads': [2.7, { jump: 7, turn: 14 }, reload, { arms: LONG.concat(SMALL) }],
  'reloads on the run': [1.5, { jump: 7, turn: 18 }, function (a, m, t, P) { go(a, 0.6, 0); reload(a, m, t, P); }, { len: 9, arms: ['pulsar', 'tricore', 'verdict'], pre: 0.4 }],
  'reloads out of the aim': [1.2, { jump: 7, turn: 14 }, function (a, m, t, P) { a.input.ads = true; reload(a, m, t, P); }, { arms: LONG.concat(SMALL), pre: 1.4 }],
  'breaks off loading': [1.1, { jump: 14, turn: 28 }, function (a, m, t, P) { reload(a, m, t, P); if (t > 0.45 && !P.cut) { P.cut = 1; a.input.slot = 1; } }, { arms: ['pulsar', 'tricore', 'comet'], pre: 1 }],
  'changes the weapon': [0.7, { jump: 8, turn: 23, wrist: [56, 80] }, function (a, m, t, P) { once(P, t, function () { a.input.slot = (a.slot + 1) % 3; }); }, { slots: [0, 1, 2], arms: LONG.concat(BLADES), pre: 1.4 }],
  'changes it while aiming': [0.8, { jump: 12, turn: 23, wrist: [58, 96] }, function (a, m, t, P) { a.input.ads = t < 0.1 || a.slot === 1; once(P, t, function () { a.input.slot = (a.slot + 1) % 3; }); }, { slots: [0, 1, 2], arms: LONG.concat(BLADES), pre: 1.4 }],
  'strikes': [1.2, { jump: 24, turn: 29 }, function (a, m, t) { a.input.fire = t > 0.02 && t < 0.1; }, { arms: BLADES, pre: 1.2 }],
  'throws': [1, { jump: 12, turn: 23 }, function (a, m, t, P) { once(P, t, function () { a.util.cd = 0; a.input.util = true; }); }, { pre: 1.2 }],
  'drinks': [1.6, { jump: 5.5, turn: 15 }, function (a, m, t, P) { once(P, t, function () { a.hp = 40; a.util.cd = 0; a.input.util = true; }); }, { util: 'medi', pre: 1.2 }],
  'puts the weapon on the back': [1.4, { jump: 4.5, turn: 10, wrist: [56, 74], trunk: 0.12 }, stage(0), { arms: LONG.concat(BLADES), pre: 1.2 }],
  'takes it from the back': [1.5, { jump: 4.5, turn: 13, wrist: [56, 56], trunk: 0.12 }, stage(1), { arms: LONG.concat(BLADES), pre: 1.5 }],
  'greets as the winner': [3.6, { jump: 5, turn: 10, wrist: [60, 74] }, function (a, m, t) { a.emote = t > 0.02 ? 1 : 0; }, { arms: ['pulsar', 'comet', 'sidekick', 'quake'], pre: 1 }],
  'hangs his head': [2, { jump: 5, turn: 9, wrist: [56, 74] }, function (a, m, t) { a.emote = t > 0.02 ? 2 : 0; }, { pre: 1 }]
};

/** Joint j in the world: bones B, bind pose P. */
function pt(B, P, j) { var m = j * 12, x = P[j][0], y = P[j][1], z = P[j][2]; return [B[m] * x + B[m + 1] * y + B[m + 2] * z + B[m + 3], B[m + 4] * x + B[m + 5] * y + B[m + 6] * z + B[m + 7], B[m + 8] * x + B[m + 9] * y + B[m + 10] * z + B[m + 11]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function len(a) { return Math.sqrt(dot(a, a)); }
function between(a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) * DEG; }
/** Turn of joint m / 12 from the bones A to the bones B, 3 x 3. */
function turned(B, A, m) { var o = [], r, c; for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) o.push(B[m + r * 4] * A[m + c * 4] + B[m + r * 4 + 1] * A[m + c * 4 + 1] + B[m + r * 4 + 2] * A[m + c * 4 + 2]); return o; }
function angle(a, b) { for (var t = 0, i = 0; i < 9; i++) t += a[i] * b[i]; return Math.acos(Math.max(-1, Math.min(1, (t - 1) / 2))) * DEG; }
/** Angle of the turn of joint b against its parent a (both in the bind pose without a turn). */
function twist(B, a, b) { var s = 0, r, c; for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) s += B[a * 12 + r * 4 + c] * B[b * 12 + r * 4 + c]; return Math.acos(Math.max(-1, Math.min(1, (s - 1) / 2))) * DEG; }
/** Turn of joint j about the vertical, rad. */
function heading(B, j) { var m = j * 12; return Math.atan2(B[m + 2] - B[m + 8], B[m] + B[m + 10]); }
/** Smallest distance of two straight pieces, sampled. */
function apart(a, b, c, d) { var i, k, m = 9, p, q; for (i = 0; i <= 12; i++) for (k = 0; k <= 12; k++) { p = [0, 1, 2].map(function (n) { return a[n] + (b[n] - a[n]) * i / 12; }); q = [0, 1, 2].map(function (n) { return c[n] + (d[n] - c[n]) * k / 12; }); m = Math.min(m, len(sub(p, q))); } return m; }

function slotOf(id) { return SMALL.indexOf(id) >= 0 ? 1 : (BLADES.indexOf(id) >= 0 ? 2 : 0); }

/** Play all movements whose name contains the word; returns {name: worst figures and where}. */
function run(word) {
  var q = 777; Math.random = function () { q = (q * 16807) % 2147483647; return q / 2147483647; };
  var G = require(HARNESS).load(), js = function (n) { return require.resolve(path.join(G.dir, n + '.js')); };
  var S = require('./anim_stage'), K = require('./anim_kit'), A = require(js('assets')), bodies = {}, made = {};
  S.assets({ models: S.files('models', process.env.ARMS) });
  S.files('skin', process.env.BODIES).forEach(function (f) { var id = (/[\/\\](ibis|hart)\.bin$/.exec(f) || [])[1]; if (id) bodies[id] = K.open(f).doc; });
  if (!bodies.hart) return { skipped: 'no skin files here' };
  A.skin = function (id) { var d = bodies[id] || bodies.hart; return made[id] || (made[id] = { id: id, skel: d.skel, sock: d.sock || {}, scarf: d.scarf, joints: d.skel.names.length, hip: d.skel.pos[0] }); };
  A.weapon = function (id) { var md = A.model(A.MODEL[id]); return { count: 0, bounds: md ? md.bounds : [-0.05, -0.1, -0.6, 0.05, 0.1, 0.2], model: md, tint: null, metalTint: null, em: null, gloss: 0 }; };
  ['actor_view', 'actor', 'ballistics', 'bot', 'match'].forEach(function (n) { delete require.cache[js(n)]; });
  require(js('actor_view')); G.Actor = require(js('actor')); G.Bot = require(js('bot')); G.Match = require(js('match'));
  var D = require(js('data')), m = G.match({ mode: 'duel', map: 'court', skill: 0.5, player: 0.5, random: false }), w = m.world, lanes = {}, all = {};
  m.introT = 999; for (var i = 0; i < 2000 && m.phase !== 'live'; i++) m.update(DT);
  m.actors.forEach(function (x) { x.bot.update = function () {}; });

  /** A straight free lane of length l on flat ground, as near to the middle as there is one. */
  function lane(l, h) {
    var best = null, bs = 1e9, x, z, k, i, ok, dx, dz;
    for (x = -18; x <= 18; x += 0.5) for (z = -18; z <= 18; z += 0.5) for (k = 0; k < 4; k++) {
      dx = -Math.sin(k * Math.PI / 2); dz = -Math.cos(k * Math.PI / 2);
      for (i = 0, ok = true; ok && i <= l; i += 0.4) ok = w.free(x + dx * i, z + dz * i, h, 0.03, 2.4) && Math.abs(w.support(x + dx * i, z + dz * i, 0.3, 0.3)) < 0.001 && !w.waterAt(x + dx * i, z + dz * i);
      if (ok && Math.abs(x) + Math.abs(z) < bs) { bs = Math.abs(x) + Math.abs(z); best = [x, 0, z, k * Math.PI / 2]; }
    }
    return best || (h > 0.4 ? lane(l, h - 0.3) : null);
  }
  /** d m (3) in front of a wall about h high which somebody can climb. */
  function wall(h, d) {
    var W = require(js('world')).World, best = null, bd = 0.36, i, k, j, x, z, dx, dz, top, ok;
    for (i = 0; i < w.n; i++) for (k = 0; k < 4; k++) {
      top = w.y1[i]; if (w.r[i] > 0 || w.flag[i] & (W.SLIP | W.PLAYER) || Math.abs(top - h) >= bd) continue;
      dx = [1, -1, 0, 0][k]; dz = [0, 0, 1, -1][k];
      x = dx ? (dx > 0 ? w.x0[i] : w.x1[i]) : (w.x0[i] + w.x1[i]) / 2; z = dz ? (dz > 0 ? w.z0[i] : w.z1[i]) : (w.z0[i] + w.z1[i]) / 2;
      for (j = 0.4, ok = true; ok && j < 3.2; j += 0.4) ok = w.free(x - dx * j, z - dz * j, 0.36, 0.03, 2.2) && Math.abs(w.support(x - dx * j, z - dz * j, 0.3, 0.3)) < 0.001;
      if (ok && w.free(x + dx * 0.5, z + dz * 0.5, 0.3, top + 0.03, top + 1.8) && Math.abs(w.support(x + dx * 0.5, z + dz * 0.5, 0.3, top + 0.2) - top) < 0.05) { bd = Math.abs(top - h); best = [x - dx * (d || 3), 0, z - dz * (d || 3), Math.atan2(-dx, -dz)]; }
    }
    return best;
  }
  function play(M, arm, slot, phase, out, tag, way) {
    var o = M[3] || {}, a = m.actors[0], b = m.actors[1], key = (o.len || 3) + ' ' + (o.wide || 0.7), s = o.at || (o.wall && wall(o.wall, o.from)) || lanes[key] || (lanes[key] = lane(o.len || 3, o.wide || 0.7)), P = { way: way || 0 }, dry = w.waterAt, r = S.recorder(), F = [], pre = o.pre || 0.8, n = Math.round((pre + M[0]) / DT), i, j, k, t, f, c, d, v, u, kit, x;
    if (!s) throw new Error('no lane');
    if (o.water) w.waterAt = function () { return { y: s[1] + o.water, flow: [0, 0] }; };
    a.slots.forEach(function (x, i) { x.id = (arm && arm.length ? [].concat(arm) : []).filter(function (n) { return slotOf(n) === i; })[0] || ['pulsar', 'sidekick', 'shiv'][i]; x.def = D.WEAPONS[x.id]; x.ammo = x.def.mag || 1; });
    a.util.id = o.util || 'frag'; a.util.def = D.WEAPONS[a.util.id];
    b.reset(s[0] > 0 ? -9 : 9, 0, 13, 0); b.alive = true; a.alive = true; a.courier = 'hart';
    a.reset(s[0], s[1], s[2], s[3] + (o.turn || 0) + P.way); a.slot = slot; a.swapT = 0; a.spawnT = 9; P.yaw = a.yaw;
    a.view.stage = null; a.view._forget(); if (a.view.kit) { a.view.kit.anim.reset(a.x, a.y, a.z, a.yaw); a.view.kit.anim.act = a.view.kit.anim.old = null; }
    r._vp = new Float32Array(16); r._vp[15] = 3;
    for (i = 0; i <= n; i++) {
      t = i * DT - pre; a.input.mx = a.input.mz = 0; a.input.crouch = a.input.fire = a.input.ads = false; a.hp = 100; m.phase = 'live'; m.matchWinner = null; m.timeScale = 1; m.slowT = 0; m.roundTime = 1e6;
      if (i === 1) a.walkPhase += phase * 2 * Math.PI;
      if (M[2]) M[2](a, m, t, P);
      m.update(DT); r.log.length = 0; a.view.draw(r, m.time, null); kit = a.view.kit;
      if (t < 0) continue;
      f = { t: t, j: [], ground: a.onGround && !a.mantle && !a.sliding, B: new Float32Array(kit.anim.bones), D: [] };
      for (j = 0; j < 21; j++) f.j.push(pt(f.B, kit.skin.skel.pos, j));
      F.push(f); k = F.length - 1; c = M[1];
      if (k) for (j = 0; j < 21; j++) {                      // how far each bone turned in this frame, and by how much that differs from the frame before
        f.D.push(turned(f.B, F[k - 1].B, j * 12));
        if (k > 1) note('turn', angle(f.D[j], F[k - 1].D[j]), ' joint ' + j);
      }
      for (j = 0; j < 2; j++) {
        x = f.j; d = twist(f.B, FORE[j], HAND[j]); note(j ? 'wristR' : 'wristL', d);
        note('elbow', between(sub(x[FORE[j]], x[ARM[j]]), sub(x[HAND[j]], x[FORE[j]])));
        // the hinge of the knee: about x of the thigh, the shin goes back (positive: the wrong way)
        for (d = 0, i2 = 0; i2 < 3; i2++) d += f.B[THIGH[j] * 12 + i2 * 4 + 2] * f.B[SHIN[j] * 12 + i2 * 4 + 1];
        note('knee', d);
        if (c.knees && a.onGround) note('knees', -(x[SHIN[j]][1] - w.support(x[SHIN[j]][0], x[SHIN[j]][2], 0.02, a.y + 0.3)));
        note('splay', Math.abs(Math.atan2(Math.sin(d = heading(f.B, FOOT[j]) - heading(f.B, 0)), Math.cos(d))) * DEG);
        u = w.support(x[TOE[j]][0], x[TOE[j]][2], 0.02, x[TOE[j]][1] + 0.3); if (a.onGround) note('sunk', u + 0.018 - x[TOE[j]][1]);
        if (k && f.ground && F[k - 1].ground && x[TOE[j]][1] - u < 0.03 && F[k - 1].j[TOE[j]][1] - u < 0.03) { v = sub(x[TOE[j]], F[k - 1].j[TOE[j]]); note('slip', Math.sqrt(v[0] * v[0] + v[2] * v[2]) / DT); }
      }
      if (k > 1) for (j = 0; j < KEY.length; j++) { u = F[k].j[KEY[j]]; v = F[k - 1].j[KEY[j]]; x = F[k - 2].j[KEY[j]]; d = len([u[0] - 2 * v[0] + x[0], u[1] - 2 * v[1] + x[1], u[2] - 2 * v[2] + x[2]]) * 100; note('jump', d, ' joint ' + KEY[j]); if (a.mantle && a.mantle.t > 0.15 * a.mantle.dur && a.mantle.t < 0.5 * a.mantle.dur && (KEY[j] === 8 || KEY[j] === 12)) note('hands', d); }
      if (c.trunk && kit.I.grip && kit.I.grip.R) { x = kit.anim.weapon; u = kit.I.grip.R; v = [0, 0.3, 0.6].map(function (l) { return [x[0] * u[0] + x[4] * u[1] + x[8] * (u[2] - l) + x[12], x[1] * u[0] + x[5] * u[1] + x[9] * (u[2] - l) + x[13], x[2] * u[0] + x[6] * u[1] + x[10] * (u[2] - l) + x[14]]; }); note('trunk', -apart(v[0], v[2], f.j[0], f.j[HEAD])); }
    }
    w.waterAt = dry;
    function note(key, val, more) { if (!(out[key] && out[key][0] >= val)) out[key] = [val, tag + ' ' + t.toFixed(2) + ' s' + (more || '')]; }
    var i2;
  }
  Object.keys(MOVES).forEach(function (name) {
    if (word && name.indexOf(word) < 0) return;
    var M = MOVES[name], o = M[3] || {}, out = all[name] = {}, arms = o.arms || [null], slots = o.slots || [0], n = o.phases || 1, ways = o.ways || 1;
    arms.forEach(function (arm) { slots.forEach(function (s) { for (var p = 0; p < n * ways; p++) play(M, arm, arm && !o.slots ? slotOf(arm) : s, p % n / n, out, (arm || '') + (o.slots ? ' from slot ' + s : '') + (n > 1 ? ' stride ' + p % n + '/' + n : '') + (o.ways ? ' way ' + Math.floor(p / n) + '/' + ways : ''), Math.floor(p / n) / ways * 2 * Math.PI); }); });
  });
  return all;
}

if (require.main === module) {
  var res = run(process.argv[2] || '');
  if (process.env.JSON_OUT) console.log(JSON.stringify(res)); else Object.keys(res).forEach(function (n) { console.log((n + ':                              ').slice(0, 30) + Object.keys(res[n]).map(function (k) { return k + ' ' + (res[n][k][0] || 0).toFixed(/jump|turn|wrist|elbow/.test(k) ? 1 : 3) + ' (' + res[n][k][1] + ')'; }).join('  ')); });
} else module.exports = function (T) {
  if (!fs.existsSync(HARNESS)) { T.test('movements of the real simulation', function () { T.info('skipped, no harness.js here'); }); return; }
  var names = Object.keys(MOVES), all = null;
  names.forEach(function (n) {
    T.test(n, function () {
      if (!all) {
        var o = require('child_process').spawnSync(process.execPath, [__filename], { encoding: 'utf8', maxBuffer: 1 << 24, env: Object.assign({}, process.env, { JSON_OUT: '1' }) });
        if (o.status) { all = {}; T.ok(false, (o.stderr || '').slice(0, 1500)); return; }
        all = JSON.parse(o.stdout.trim().split('\n').pop());
      }
      if (all.skipped) { T.info('skipped, ' + all.skipped); return; }
      var r = all[n], L = MOVES[n][1];
      if (!r) { T.ok(false, 'not played'); return; }
      function lim(key, max) { T.less(r[key] ? r[key][0] : 0, max, key + ' (' + (r[key] ? r[key][1] : '') + ')'); }
      lim('jump', L.jump); lim('turn', L.turn); lim('sunk', 0.012); lim('slip', 0.25); lim('knee', 0.02); lim('elbow', 152); lim('splay', 70);
      if (L.wrist) { lim('wristL', L.wrist[0]); lim('wristR', L.wrist[1]); }
      if (L.trunk) lim('trunk', -L.trunk);
      if (L.knees) lim('knees', L.knees);
      if (L.hands) lim('hands', L.hands);                     // on the edge they lie still
      T.info('jump ' + r.jump[0].toFixed(1) + ', turn ' + r.turn[0].toFixed(1) + (L.wrist ? ', wrists ' + r.wristL[0].toFixed(0) + ' ' + r.wristR[0].toFixed(0) : '') + (L.trunk ? ', from the spine ' + (-r.trunk[0]).toFixed(2) + ' m' : ''));
    });
  });
};
