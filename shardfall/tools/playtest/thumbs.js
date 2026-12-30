'use strict';
/**
 * A stand-in for a person with two thumbs. It plays whole duels through the real touch controls: it only knows what stands in the
 * picture (and what signs the display shows), sees it late, turns the view by dragging, lets go of the glass to drag on, misses the
 * target by a wandering error, and walks about without knowing the court. It is a yardstick for comparing two versions under the same
 * conditions, not a person: it says nothing about fun, and its times are not those of real players.
 *
 *   node tools/playtest/thumbs.js [folder of the game's js] [player novice|practised|remote] [map court] [duels 40] [first 0|1] [auto 0|1] [seed 1] [touch|mouse]
 *        [auto-fire of the mouse 0|1] [as the version before, "classic" 0|1]
 *
 * As a module: run(options) -> { rows, sum }
 */
var path = require('path'), H = require('../tests/harness');

/** see: s until something in the picture is noticed; lag: s between eye and thumb; err: wandering error in degrees; fast: units of the screen a second;
 *  gain: how hard the thumb corrects; heed: chance that a sign of the display is understood when it appears; plan: knows where to go */
var PEOPLE = {
  novice: { see: 0.75, lag: 0.22, err: 3.4, fast: 520, gain: 5, heed: 0.55, plan: 0, strafe: 0.25 },
  practised: { see: 0.32, lag: 0.12, err: 1.2, fast: 1100, gain: 10, heed: 0.9, plan: 1, strafe: 0.8 },
  remote: { see: 0.95, lag: 0.42, err: 3.4, fast: 520, gain: 3.2, heed: 0.55, plan: 0, strafe: 0.15, lump: 0.1 }       // the picture and the finger both travel through a remote window
};

/** The real display and the real texts instead of the stand-ins of the harness; everything that is painted goes nowhere. */
function load(dir) {
  var G = H.load(dir), f = function (n) { return path.join(G.dir, n + '.js'); }, P = require(f('platform'));
  P.storageGet = function () { return ''; }; P.storageSet = function () {};
  ['hud', 'hud2', 'hud_run', 'i18n', 'ui', 'match', 'trek', 'combat', 'events', 'omens', 'feel', 'perks', 'ears', 'coach', 'yard'].forEach(function (k) { delete require.cache[f(k)]; });
  var T = require(f('i18n')); T.lang = 'zh';
  G.HUD = require(f('hud')); G.Match = require(f('match')); G.P = P;
  var ui = { W: 812, H: 375, s: 1, safeL: 44, safeR: 44, safeT: 0, safeB: 21, capsule: null, ptr: { down: false }, letGo: function () {}, measure: function (s, z) { return String(s).length * z; }, wrap: function (s) { return [s]; } };
  G.game.ui = ui;
  return G;
}

function rng(seed) { var r = seed | 1; return function () { r = Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; }

function Thumbs(G, m, who, rnd) {
  this.G = G; this.m = m; this.k = PEOPLE[who]; this.rnd = rnd; this.M = G.M;
  this.past = []; this.t = 0; this.fresh();
}
Thumbs.prototype.fresh = function () {
  this.noticed = 0; this.on = false; this.lostT = 99; this.last = null; this.ex = this.ey = 0; this.errT = 0; this.goal = null; this.goalT = 0; this.turn = null; this.stick = null; this.look = null; this.lift = 0; this.side = 1; this.sideT = 0;
  this.heard = 0; this.past.length = 0; this.cueId = null; this.stuck = 0; this.px = this.pz = 0;
};

/** What of a rival stands in the picture right now? null, or his place, how large he looks and how far from the middle. */
Thumbs.prototype.view = function (o) {
  var p = this.m.player, M = this.M, dx = o.x - p.x, dz = o.z - p.z, d = Math.sqrt(dx * dx + dz * dz), off = Math.abs(M.angleDiff(p.yaw, M.yawTo(dx, dz))), half = Math.atan(Math.tan(30 * M.DEG) * 812 / 375), ey = p.eyeY(), w = this.m.world, h = o.h || 1.75;
  if (!o.alive || d > this.m.sight || (d > 1 && off > half * 0.96)) return null;
  var head = w.clear(p.x, ey, p.z, o.x, o.y + h * 0.92, o.z), chest = w.clear(p.x, ey, p.z, o.x, o.y + h * 0.62, o.z);
  if (!head && !chest) return null;
  return { x: o.x, y: o.y + h * (chest ? 0.64 : 0.9), z: o.z, d: d, off: off / half, size: (chest ? h : h * 0.3) / d, part: !chest };
};

/** One picture later: the touches that the thumbs make. */
Thumbs.prototype.step = function (dt) {
  var G = this.G, m = this.m, k = this.k, M = this.M, p = m.player, P = G.P, hud = m.hud, rnd = this.rnd, s = hud.ui.s, now, i, o, v = null, see, dx, dy, dz, yaw, pitch, go = null, rad = 0.0032 + m.settings.sens * 0.0095;
  P.events.length = 0;
  if (m.phase !== 'live' || !p.alive) { this.stick = this.look = null; if (m.phase === 'countdown') this.fresh(); return; }
  this.t += dt;
  for (i = 0; i < m.teams.b.length; i++) if ((o = this.view(m.teams.b[i])) && (!v || o.d < v.d)) v = o;
  // what is in the picture has to be noticed first: small and far from the middle takes longer
  if (v) this.noticed += dt * M.clamp(v.size / 0.09, 0.35, 1.3) * (1 - 0.5 * v.off); else this.noticed = Math.max(0, this.noticed - dt * 0.5);
  this.past.push(v && this.noticed > k.see ? v : null);
  see = this.past.length > k.lag / dt ? this.past.shift() : null;
  if (see) { this.on = true; this.last = see; this.lostT = 0; } else { this.lostT += dt; if (this.lostT > 0.4) this.on = false; }
  this.errT -= dt;
  if (this.errT <= 0) { this.errT = 0.25 + rnd() * 0.35; this.ex = (rnd() + rnd() - 1) * k.err * M.DEG; this.ey = (rnd() + rnd() - 1) * k.err * 0.7 * M.DEG; }

  // ---- where to look
  yaw = p.yaw; pitch = 0;
  if (see) {
    dx = see.x - p.x; dy = see.y - p.eyeY(); dz = see.z - p.z;
    yaw = M.yawTo(dx, dz) + this.ex; pitch = M.pitchTo(dx, dy, dz) + this.ey; this.turn = null;
  } else if (this.on || (this.last && this.lostT < 2.2)) {
    dx = this.last.x - p.x; dz = this.last.z - p.z; yaw = M.yawTo(dx, dz);
  } else {
    var cue = this.cue();
    if (cue !== null) { this.turn = cue; this.goal = null; this.goalT = 0; this.sure = 2.5; }
    if (this.turn !== null) { yaw = this.turn; if (Math.abs(M.angleDiff(p.yaw, yaw)) < 0.15) this.turn = null; }
  }

  // ---- where to walk: to a place it can see; it does not know the court
  this.sure = Math.max(0, (this.sure || 0) - dt);
  this.goalT -= dt;
  this.stuck = Math.abs(p.x - this.px) + Math.abs(p.z - this.pz) < 0.4 * dt ? this.stuck + dt : 0; this.px = p.x; this.pz = p.z;
  if (!see) {
    if (!this.goal || this.goalT <= 0 || this.stuck > 0.5) { this.goal = this.place(); this.goalT = 3 + rnd() * 3; this.stuck = 0; }
    if (this.goal) {
      dx = this.goal[0] - p.x; dz = this.goal[1] - p.z;
      if (dx * dx + dz * dz < 1.2) this.goalT = 0; else {
        var g = this.way(this.goal);
        go = M.yawTo(g[0] - p.x, g[1] - p.z);
        if (this.turn === null && !(this.last && this.lostT < 2.2)) yaw = go + Math.sin(this.t * 0.8) * 0.5;
      }
    }
  } else {
    this.sideT -= dt;
    if (this.sideT <= 0) { this.sideT = 0.5 + rnd() * 1.2; this.side = rnd() < k.strafe ? (rnd() < 0.5 ? -1 : 1) : 0; }
    if (see.d > 16) go = p.yaw; else if (this.side) go = p.yaw - this.side * Math.PI / 2;
  }

  if (this.mouse) { this.desk(dt, go, yaw, pitch, see, rad); return; }

  // ---- thumbs on the glass
  var id = 1, jx = hud.homeX, jy = hud.homeY, r = G.HUD.STICK_R;
  if (go !== null) {
    var a = M.angleDiff(p.yaw, go), tx = jx - Math.sin(a) * r, ty = jy - Math.cos(a) * r;
    if (!this.stick) { P.events.push({ t: 's', id: id, x: jx * s, y: jy * s }); this.stick = [jx, jy]; }
    P.events.push({ t: 'm', id: id, x: tx * s, y: ty * s }); this.stick = [tx, ty];
  } else if (this.stick) { P.events.push({ t: 'e', id: id, x: this.stick[0] * s, y: this.stick[1] * s }); this.stick = null; }
  this.lift -= dt;
  var ax = M.angleDiff(p.yaw, yaw), ay = pitch - p.pitch, lim = k.fast * dt, mx = M.clamp(-ax * k.gain * dt / rad, -lim, lim), my = M.clamp(-ay * k.gain * dt / rad / 0.85, -lim, lim);
  if (this.look && (Math.abs(this.look[0] + mx - this.look[2]) > 150 || Math.abs(this.look[1] + my - this.look[3]) > 110)) { P.events.push({ t: 'e', id: 2, x: this.look[0] * s, y: this.look[1] * s }); this.look = null; this.lift = 0.1; }
  if (!this.look && this.lift <= 0) { this.look = [560, 190, 560, 190]; P.events.push({ t: 's', id: 2, x: 560 * s, y: 190 * s }); }
  if (this.look && (Math.abs(mx) > 0.2 || Math.abs(my) > 0.2)) { this.look[0] += mx; this.look[1] += my; P.events.push({ t: 'm', id: 2, x: this.look[0] * s, y: this.look[1] * s }); }
  // the red seal, for whoever has switched auto-fire off: pressed while the rival seems to be in the sights
  if (!m.settings.autoFire) {
    var near = see && Math.abs(ax) + Math.abs(ay) < Math.max(0.05, 0.5 / see.d), f = hud.btn.fire;
    if (near && !this.fire) { P.events.push({ t: 's', id: 3, x: f.x * s, y: f.y * s }); this.fire = true; } else if (!near && this.fire) { P.events.push({ t: 'e', id: 3, x: f.x * s, y: f.y * s }); this.fire = false; }
  }
};

/** The same person at a desk: W A S D, and a mouse that the game has caught (a remote window hands its movements on late and in lumps). */
Thumbs.prototype.desk = function (dt, go, yaw, pitch, see, rad) {
  var P = this.G.P, M = this.M, p = this.m.player, k = this.k, K = P.keys, ax = M.angleDiff(p.yaw, yaw), ay = pitch - p.pitch, lim = k.fast * dt, a;
  P.hasKeyboard = P.mouse.locked = true;
  K.KeyW = K.KeyA = K.KeyS = K.KeyD = false;
  if (go !== null) { a = M.angleDiff(p.yaw, go); K.KeyW = Math.cos(a) > 0.38; K.KeyS = Math.cos(a) < -0.38; K.KeyA = Math.sin(a) > 0.38; K.KeyD = Math.sin(a) < -0.38; }
  this.mx = (this.mx || 0) + M.clamp(-ax * k.gain * dt / rad, -lim, lim); this.my = (this.my || 0) + M.clamp(-ay * k.gain * dt / rad / 0.85, -lim, lim);
  this.lump = (this.lump || 0) - dt;
  if (this.lump <= 0) { P.mouse.dx += this.mx * 2; P.mouse.dy += this.my * 2; this.mx = this.my = 0; this.lump = k.lump || 0; }
  a = see && Math.abs(ax) + Math.abs(ay) < Math.max(0.05, 0.5 / see.d);
  P.mouse.left = !!a;
};

/** A sign on the display that says where somebody is: the strokes on the side a hit came from; in newer versions what the ears hear and where the rivals start. */
Thumbs.prototype.cue = function () {
  var hud = this.m.hud, p = this.m.player, M = this.M, h = hud.hurts.length ? hud.hurts[hud.hurts.length - 1] : null, e, i;
  if (h && h !== this.cueId) { this.cueId = h; if (this.rnd() < Math.max(this.k.heed, 0.7)) return M.yawTo(h.x - p.x, h.z - p.z); }
  if (hud.ears) for (i = 0; i < hud.ears.length; i++) {
    e = hud.ears[i];
    if (e.t > 0 && !e.asked) { e.asked = true; if (this.rnd() < this.k.heed) return e.yaw; }
  }
  return null;
};

/** Somewhere to go: whoever does not know the court walks on roughly ahead, whoever does goes where rivals tend to come from. */
Thumbs.prototype.place = function () {
  var nav = this.m.nav, p = this.m.player, M = this.M, best = null, bs = 1e9, i, n, d, s, front = this.m.round % 2 ? -1 : 1;
  for (i = 0; i < 24; i++) {
    n = Math.floor(this.rnd() * nav.px.length); d = M.len(nav.px[n] - p.x, 0, nav.pz[n] - p.z);
    if (d < 4 || d > 16) continue;
    s = Math.abs(M.angleDiff(p.yaw, M.yawTo(nav.px[n] - p.x, nav.pz[n] - p.z))) * (this.sure > 0 ? 8 : 2.5) + this.rnd() * 4 + (this.k.plan ? -nav.pz[n] * front * 0.25 : 0);
    if (s < bs) { bs = s; best = [nav.px[n], nav.pz[n], n]; }
  }
  return best;
};
Thumbs.prototype.way = function (g) {
  var nav = this.m.nav, p = this.m.player, out = this.route || (this.route = []);
  nav.path(nav.nearest(p.x, p.y, p.z), g[2], out, null);
  var j = Math.min(out.length - 1, 2);
  return j >= 0 ? [nav.px[out[j]], nav.pz[out[j]]] : g;
};

/** One duel. Returns what happened, round by round. */
function duel(G, o, seed) {
  var rnd = rng(seed * 7919 + 13), was = Math.random, S = 1 / 60, prof, m, th, r = null, rounds = [], i, last = '', t = 0, e;
  Math.random = rng(seed * 104729 + 7);
  try {
    prof = G.profile({ matches: o.first ? 0 : 6, rating: o.rating === undefined ? 0 : o.rating });
    m = new G.Match(G.game, { mode: 'duel', ranked: false, map: o.map || 'court', mut: '', roster: G.Match.makeRoster(prof, 'duel', false, {}),
      settings: { sens: o.sens === undefined ? 0.5 : o.sens, autoFire: o.auto !== false, aimAssist: o.assist !== false, haptics: false, motion: true, mirror: false, btnScale: 1, sfx: 0.8, music: 0.5,
        mouseAuto: !!o.mauto, mouseAssist: true, ears: o.classic !== true, classic: !!o.classic }, firstMatch: !!o.first, learner: !!o.first });
    G.P.keys = {}; G.P.hasKeyboard = G.P.mouse.locked = G.P.mouse.left = false;
    m.hud.saveSettings = null; m.introT = 999;
    while (m.nav.survey && !m.nav.survey(500));
    th = new Thumbs(G, m, o.who || 'novice', rnd); th.mouse = !!o.mouse;
    var foe = m.teams.b[0], hurt = m._hurtMe, fire = m.shoot, wall = m.shots._hitWall, dmg = m.damage;
    m.shoot = function (a, def) { if (r) { if (a === m.player) { r.shots++; if (r.fire < 0) r.fire = r.t; } else r.foeShots++; } return fire.apply(m, arguments); };
    // a dart that ends on something well before the rival it was meant for, while he was in the picture
    m.shots._hitWall = function (p) { if (p.t < 0.02) p.counted = false; if (r && p.owner === m.player && !p.counted) { p.counted = true; e = th.view(foe); if (e || th.on) { var d = m.player, a = Math.hypot(p.x - d.x, p.z - d.z), b = Math.hypot(foe.x - d.x, foe.z - d.z); if (a < b - 1.2) r.cover++; else r.wide++; } else r.blind++; } return wall.apply(this, arguments); };
    m.damage = function (x, n, by) { var h = x.hp, z = dmg.apply(m, arguments); if (r && by === m.player && x !== by && h > x.hp) { r.hits++; if (r.hit < 0) r.hit = r.t; } return z; };
    m._hurtMe = function (by) { if (r && r.hurt < 0 && by !== m.player) { r.hurt = r.t; r.blindside = !th.view(by); } return hurt.apply(m, arguments); };
    while (!m.done && t < 1500) {
      if (m.phase === 'live' && last !== 'live') r = { t: 0, sight: -1, notice: -1, fire: -1, hit: -1, hurt: -1, blindside: false, shots: 0, foeShots: 0, hits: 0, cover: 0, wide: 0, blind: 0, seen: 0 };
      last = m.phase;
      if (r && m.phase === 'live') {
        r.t += S;
        if (m.player.alive && th.view(foe)) { r.seen += S; if (r.sight < 0) r.sight = r.t; }
        if (th.on && r.notice < 0) r.notice = r.t;
      }
      th.step(S); m.update(S); t += S;
      if (r && m.phase !== 'live') { r.won = m.roundWinner === 'a'; r.foeHp = Math.round(foe.hp); rounds.push(r); r = null; }
      if (m.phase === 'roundEnd') m.phaseT = Math.min(m.phaseT, 0.1);
      if (m.phase === 'victory') m.phaseT = 0;
    }
    return { rounds: rounds, a: m.score.a, b: m.score.b, time: t, live: rounds.reduce(function (s, x) { return s + x.t; }, 0), review: m.coach ? m.coach.rounds : null };
  } finally { Math.random = was; G.P.events.length = 0; }
}

function mid(l, q) { l = l.slice().sort(function (a, b) { return a - b; }); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * (q === undefined ? 0.5 : q)))] : NaN; }

function sum(all) {
  var R = [].concat.apply([], all.map(function (x) { return x.rounds; })), first = all.map(function (x) { return x.rounds[0]; });
  function of(l, k) { return l.map(function (x) { return x[k] < 0 ? 999 : x[k]; }); }
  function tot(k) { return R.reduce(function (s, x) { return s + x[k]; }, 0); }
  function n2(v) { return v >= 900 ? 'never' : +v.toFixed(1); }
  return {
    duels: all.length, won: all.filter(function (x) { return x.a > x.b; }).length, rounds: R.length, roundsWon: R.filter(function (x) { return x.won; }).length,
    shutout: all.filter(function (x) { return x.a === 0; }).length, duelMinutes: +(mid(all.map(function (x) { return x.live; })) / 60).toFixed(1),
    firstSight: n2(mid(of(first, 'notice'))), firstHit: n2(mid(of(first, 'hit'))),
    sight: n2(mid(of(R, 'notice'))), sight90: n2(mid(of(R, 'notice'), 0.9)), hit: n2(mid(of(R, 'hit'))), noHit: R.filter(function (x) { return x.hit < 0; }).length,
    blindside: R.filter(function (x) { return x.blindside; }).length, hurtFirst: R.filter(function (x) { return x.hurt >= 0 && (x.hit < 0 || x.hurt < x.hit); }).length,
    shots: tot('shots'), hits: tot('hits'), cover: tot('cover'), wide: tot('wide')
  };
}

function run(o) { var G = load(o.dir), all = [], i; for (i = 0; i < (o.n || 40); i++) all.push(duel(G, o, (o.seed || 1) + i)); return { rows: all, sum: sum(all) }; }
module.exports = { run: run, load: load, duel: duel, Thumbs: Thumbs, PEOPLE: PEOPLE, sum: sum };

if (require.main === module) {
  var A = process.argv, dir = A[2] && A[2] !== '-' ? path.resolve(A[2]) : path.join(__dirname, '..', '..', 'minigame', 'js');
  var o = { dir: dir, who: A[3] || 'novice', map: A[4] || 'court', n: +A[5] || 40, first: A[6] === '1', auto: A[7] !== '0', seed: +A[8] || 1, mouse: A[9] === 'mouse', mauto: A[10] === '1', classic: A[11] === '1' };
  console.log(JSON.stringify({ who: o.who, map: o.map, first: o.first, auto: o.auto, mouse: o.mouse, sum: run(o).sum }));
}
