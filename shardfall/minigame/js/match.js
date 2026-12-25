'use strict';
/**
 * Match: one full game (several rounds) on one arena.
 * Phases: intro (cinematic fly-by) -> countdown -> live -> roundEnd -> ... -> victory -> done.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var P = require('./platform');
var R = require('./renderer');
var WorldMod = require('./world');
var Nav = require('./nav');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Props = require('./props');
var Bot = require('./bot');
var View = require('./view');
var HUD = require('./hud');
var Assets = require('./assets');
var Audio = require('./audio');

var T = require('./i18n');
var ROUND_TIME = 90;
var _m = m4.create(), _f = [0, 0, 0], _pr = [0, 0, 0];

function Match(game, cfg) {
  this.g = game;
  this.r = game.r;
  this.ui = game.ui;
  this.fx = game.fx;
  this.cfg = cfg;
  this.modeId = cfg.mode;
  this.mode = D.MODES[cfg.mode];
  this.ranked = !!cfg.ranked;
  this.mapId = cfg.map;
  this.settings = cfg.settings;
  this.firstMatch = !!cfg.firstMatch;

  this.world = WorldMod.buildMap(cfg.map);
  this.nav = new Nav(this.world);
  this.worldMeshes = [];
  for (var wm = 0; wm < this.world.meshes.length; wm++) this.worldMeshes.push(this.r.createMesh(this.world.meshes[wm]));
  this.world.meshes = null;
  this.r.setScene({ statics: this.worldMeshes, env: this.world.env, center: this.world.center, radius: this.world.radius });
  this.fx.clear();
  this.fx.halos = this.world.glowLights;

  this.props = new Props(this.world);

  this.actors = [];
  this.teams = { a: [], b: [] };
  this.player = null;
  var id = 0, t, i, list, a;
  for (t = 0; t < 2; t++) {
    var team = t === 0 ? 'a' : 'b';
    list = cfg.roster[team];
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      a = new Actor({ id: id++, name: o.name, team: team, isPlayer: !!o.isPlayer, rating: o.rating, friendly: team === 'a', palette: o.palette, loadout: o.loadout, finishes: o.finishes });
      a.view = new ActorView(a);
      a.ai = !o.isPlayer;
      a.title = o.title || '';
      this.actors.push(a);
      this.teams[team].push(a);
      if (o.isPlayer) this.player = a; else new Bot(a, this, o.skill);
    }
  }

  this.projectiles = [];
  this.feed = [];
  this.lastKill = null;
  this.cam = new R.Camera();
  this.view = new View(this);
  this.hud = new HUD(this, this.ui);

  this.phase = 'intro';
  this.phaseT = 0;
  this.introT = 0;
  this.time = 0;
  this.timeScale = 1;
  this.slowT = 0;
  this.round = 0;
  this.roundTime = ROUND_TIME;
  this.score = { a: 0, b: 0 };
  this.roundWinner = null;
  this.matchWinner = null;
  this.flawless = 0;
  this.fpView = false;
  this.paused = false;
  this.done = false;
  this.result = null;
  this.specTarget = null;
  this.killer = null;
  this.orbit = 0;
  this.autoT = 0;
  this.onTarget = false;
  this.lastBeep = -1;
  this.confettiT = 0;
  this.camMode = 'intro';
  var self = this;
  this._drawFx = function (r) { self.fx.draw(r); };
  this._drawVm = function (r) { self.fx.drawVm(r); };

  this._initEvents();
  this._placeAll();
  this.introLen = 0;
  for (i = 0; i < this.world.shots.length; i++) this.introLen += this.world.shots[i].dur;
  this.introLen += this.story ? 4.2 : 2.6;
  this.vsLen = this.story ? 4.2 : 2.6;
  Audio.setIntensity(0);
  Audio.music(this.story ? 'boss' : 'battle');
  if (this.story) Audio.play('story', 0.8);
}
require('./combat')(Match);
require('./events')(Match);

/* ------------------------------------------------------------------ setup */

/** Build both teams. The player's side is always team "a". Every other fighter is an AI. */
Match.makeRoster = function (profile, modeId, ranked, opts) {
  opts = opts || {};
  var mutDef = opts.mut ? D.MUTATORS[opts.mut] : null, force = mutDef && mutDef.primary;
  var mode = D.MODES[modeId], names = D.BOT_NAMES.slice(), roster = { a: [], b: [] };
  var base;
  if (profile.matches < 1) base = 0.05;
  else if (profile.matches < 3) base = 0.15;
  else base = 0.2 + Math.min(1, profile.rating / 1800) * 0.6;
  base += Math.min(0.12, profile.streak * 0.03);
  if (!ranked) base -= 0.05;
  base = M.clamp(base, 0.04, 0.95);

  var openPalettes = D.PALETTE_IDS.filter(function (id) { return !D.PALETTES[id].excl; });
  function pickName() { return names.splice(Math.floor(Math.random() * names.length), 1)[0]; }
  function pickWeapon(slot, skill) {
    var pool = [];
    for (var i = 0; i < D.WEAPON_IDS.length; i++) {
      var w = D.WEAPONS[D.WEAPON_IDS[i]];
      if (w.slot !== slot) continue;
      if (skill < 0.22 && (w.kind === 'sniper' || w.kind === 'launcher')) continue;
      pool.push(w.id);
    }
    return M.pick(pool);
  }
  function bot(skill) {
    var lo = { primary: force || pickWeapon('primary', skill), secondary: pickWeapon('secondary', skill), melee: pickWeapon('melee', skill), utility: pickWeapon('utility', skill) };
    var fin = {};
    if (Math.random() < 0.25 + skill * 0.6) {
      var f = M.pick(D.FINISH_IDS);
      if (!D.FINISHES[f].excl && D.FINISHES[f].rarity <= 1 + Math.round(skill * 2)) { fin[lo.primary] = f; fin[lo.melee] = f; }
    }
    return {
      name: pickName(), isPlayer: false, skill: M.clamp(skill + M.rand(-0.05, 0.05), 0.03, 0.97),
      rating: Math.max(0, Math.round(profile.rating + M.rand(-70, 70))),
      palette: M.pick(openPalettes), loadout: lo, finishes: fin
    };
  }
  var fin = {};
  for (var s = 0; s < D.SLOTS.length; s++) {
    var wid = profile.loadout[D.SLOTS[s]], f = profile.equipFinish[wid];
    fin[wid] = (f && profile.finishes[f] && D.FINISHES[f]) ? f : 'stock';
  }
  roster.a.push({
    name: profile.name, isPlayer: true, rating: profile.rating, palette: profile.palette,
    loadout: { primary: force || profile.loadout.primary, secondary: profile.loadout.secondary, melee: profile.loadout.melee, utility: profile.loadout.utility }, finishes: fin
  });
  var i;
  if (opts.chapter) {
    // a story duel: one named Warden with a fixed kit
    var ch = opts.chapter, wl = ch.loadout, wf = {};
    wf[wl.primary] = 'warden'; wf[wl.melee] = 'warden';
    roster.b.push({
      name: T(ch.warden), title: ch.title, isPlayer: false, skill: ch.skill, rating: 300 + opts.index * 260, palette: ch.palette,
      loadout: { primary: force || wl.primary, secondary: wl.secondary, melee: wl.melee, utility: wl.utility }, finishes: wf
    });
    roster.skill = ch.skill;
    return roster;
  }
  for (i = 1; i < mode.team; i++) roster.a.push(bot(base - 0.04));
  for (i = 0; i < mode.team; i++) roster.b.push(bot(base));
  roster.skill = base;
  return roster;
};

Match.prototype._placeAll = function () {
  var w = this.world;
  for (var t = 0; t < 2; t++) {
    var team = t === 0 ? 'a' : 'b', list = this.teams[team], sp = w.spawns[team];
    for (var i = 0; i < list.length; i++) {
      var s = sp[i % sp.length];
      list[i].reset(s.x, s.y, s.z, s.yaw);
      if (list[i].bot) list[i].bot.reset();
    }
  }
};

Match.prototype.dispose = function () {
  for (var i = 0; i < this.worldMeshes.length; i++) this.r.deleteMesh(this.worldMeshes[i]);
  this.fx.clear();
  this.fx.halos = [];
  P.exitPointerLock();
};

/* ------------------------------------------------------------ round logic */

Match.prototype.startRound = function () {
  this.round++;
  this._placeAll();
  this.projectiles.length = 0;
  this.phase = 'countdown';
  this.phaseT = this.round === 1 ? 3.6 : 3.0;
  this.roundTime = ROUND_TIME;
  this.roundWinner = null;
  this.killer = null;
  this.specTarget = null;
  this.timeScale = 1; this.slowT = 0;
  this.lastBeep = -1;
  this.view.reset(this.player);
  this.hud.onRoundStart();
  this._roundEvents();
  for (var i = 0; i < this.actors.length; i++) this.actors[i].damagedThisRound = false;
};

Match.prototype.aliveCount = function (team) {
  var n = 0, l = this.teams[team];
  for (var i = 0; i < l.length; i++) if (l[i].alive) n++;
  return n;
};

Match.prototype.checkRoundEnd = function () {
  if (this.phase !== 'live') return;
  var a = this.aliveCount('a'), b = this.aliveCount('b');
  if (a > 0 && b > 0) return;
  this.endRound(a > 0 ? 'a' : 'b');
};

Match.prototype.endRound = function (winner) {
  if (this.phase !== 'live') return;
  this.phase = 'roundEnd';
  this.roundWinner = winner;
  if (winner) {
    this.score[winner]++;
    if (winner === 'a' && this.player.alive && !this.player.damagedThisRound) this.flawless++;
    if (this.score[winner] >= this.mode.target) this.matchWinner = winner;
  }
  this._roundMedals(winner);
  this.phaseT = this.matchWinner ? 3.6 : 3.2;
  this.timeScale = 0.25; this.slowT = this.matchWinner ? 1.1 : 0.7;
  this.hud.onRoundEnd(winner);
  if (winner === 'a') Audio.play('roundwin', 0.8); else if (winner === 'b') Audio.play('roundlose', 0.8);
  if (this.matchWinner) Audio.duck(0.35);
};

Match.prototype._timeout = function () {
  // time ran out: the side with more total health takes the round
  var ha = 0, hb = 0, i;
  for (i = 0; i < this.teams.a.length; i++) if (this.teams.a[i].alive) ha += this.teams.a[i].hp;
  for (i = 0; i < this.teams.b.length; i++) if (this.teams.b[i].alive) hb += this.teams.b[i].hp;
  this.endRound(ha === hb ? null : (ha > hb ? 'a' : 'b'));
};

Match.prototype.onPlayerDeath = function (attacker) {
  this.killer = attacker && attacker !== this.player ? attacker : null;
  this.nemesis = this.killer;
  this.pStreak = 0;
  this.specTarget = null;
  this.hud.onDeath(this.killer);
  P.exitPointerLock();
};

Match.prototype._startVictory = function () {
  this.phase = 'victory';
  this.phaseT = 6.5;
  this.orbit = 0;
  this.projectiles.length = 0;
  this.timeScale = 1;
  var win = this.matchWinner, w = this.world, list = this.teams[win], sp = w.spawns[win], i;
  for (i = 0; i < this.actors.length; i++) this.actors[i].alive = false;
  // winners line up in the open, backs to the arena centre, so the whole map is their backdrop
  var dir = sp[0].z >= 0 ? 1 : -1, zs = [11.5, 12.2, 10.8, 13, 10], xs = [0, -2.3, 2.3], stage = 0, j;
  for (i = 0; i < zs.length && !stage; i++) {
    var ok = true;
    for (j = 0; j < list.length && j < 3; j++) {
      var sx = xs[j], sz = zs[i] * dir;
      if (w.hits(sx - 0.7, 0.06, sz - 0.7, sx + 0.7, 2.2, sz + 0.7) || Math.abs(w.groundY(sx, 0.3, sz, 0.4)) > 0.02) { ok = false; break; }
    }
    if (ok) stage = zs[i] * dir;
  }
  for (i = 0; i < list.length; i++) {
    var s = sp[i % sp.length];
    if (stage) list[i].reset(xs[i % 3], 0, stage, s.yaw + Math.PI);
    else list[i].reset(s.x, s.y, s.z, s.yaw);
    list[i].emote = 1;
  }
  this.hud.onVictory(win === 'a');
  Audio.play(win === 'a' ? 'victory' : 'defeat', 0.9);
  P.exitPointerLock();
};

Match.prototype._buildResult = function (quit) {
  var p = this.player, st = p.stats, won = !quit && this.matchWinner === 'a', board = [];
  for (var i = 0; i < this.actors.length; i++) {
    var a = this.actors[i];
    board.push({ name: a.name, team: a.team, isPlayer: a.isPlayer, kills: a.stats.kills, deaths: a.stats.deaths, damage: Math.round(a.stats.damage) });
  }
  return {
    mode: this.modeId, ranked: this.ranked, map: this.mapId, won: won, quit: !!quit,
    roundsWon: this.score.a, roundsLost: this.score.b, kills: st.kills, deaths: st.deaths, headshots: st.headshots, damage: st.damage,
    bySlot: st.bySlot, byWeapon: st.byWeapon, utilityUsed: st.utility, flawless: this.flawless, board: board,
    medals: this.medals, medalXp: this.medalXp, shards: this.shardsTaken, mut: this.mutId,
    story: this.story ? this.story.index : -1
  };
};

Match.prototype.finish = function (quit) {
  if (this.done) return;
  this.done = true;
  this.result = this._buildResult(quit);
  Audio.duck(1);
  P.exitPointerLock();
};

Match.prototype.setPaused = function (on) {
  if (this.phase === 'victory' || this.done) on = false;
  this.paused = on;
  if (on) P.exitPointerLock();
  this.hud.releaseAll();
};

/* ----------------------------------------------------------------- update */

Match.prototype.update = function (rawDt) {
  var hud = this.hud, i, a;
  hud.readInput(rawDt);
  if (hud.inp.pause) this.setPaused(!this.paused);
  if (this.paused) { hud.update(rawDt); return; }

  if (this.slowT > 0) { this.slowT -= rawDt; if (this.slowT <= 0) this.timeScale = 1; }
  var dt = rawDt * this.timeScale;
  this.time += dt;
  var w = this.world, p = this.player;

  if (this.phase === 'intro') {
    this.introT += rawDt;
    if (this.introT > this.introLen || (hud.inp.skip && this.introT > 0.6)) this.startRound();
  } else if (this.phase === 'countdown') {
    this.phaseT -= dt;
    var sec = Math.ceil(this.phaseT);
    if (sec !== this.lastBeep && sec >= 1 && sec <= 3) { this.lastBeep = sec; Audio.play('beep', 0.7); }
    if (this.phaseT <= 0) { this.phase = 'live'; this.phaseT = 0; Audio.play('go', 0.8); hud.onGo(); }
  } else if (this.phase === 'live') {
    this.roundTime -= dt;
    if (this.roundTime <= 0) { this.roundTime = 0; this._timeout(); }
    else if (this.roundTime < 10 && Math.ceil(this.roundTime) !== this.lastBeep) { this.lastBeep = Math.ceil(this.roundTime); Audio.play('tick', 0.6); }
  } else if (this.phase === 'roundEnd') {
    this.phaseT -= rawDt;
    if (this.phaseT <= 0) {
      if (this.matchWinner) this._startVictory(); else this.startRound();
    }
  } else if (this.phase === 'victory') {
    this.phaseT -= rawDt;
    this.orbit += rawDt;
    this.confettiT -= rawDt;
    if (this.confettiT <= 0) {
      this.confettiT = 0.55;
      var wl = this.teams[this.matchWinner][0];
      this.fx.confetti(wl.x + M.rand(-3, 3), wl.y + 0.2, wl.z + M.rand(-1, 1), 26);
    }
    if (this.phaseT <= 0 || (hud.inp.skip && this.phaseT < 4.6)) this.finish(false);
  }

  var sim = this.phase === 'countdown' || this.phase === 'live' || this.phase === 'roundEnd';
  if (sim) {
    this._playerInput(dt, rawDt);
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (a.bot) a.bot.update(dt);
      if (!a.alive) continue;
      if (this.phase === 'countdown') {
        var inp = a.input;
        inp.mx = 0; inp.mz = 0; inp.jump = false; inp.fire = false; inp.util = false; inp.crouch = false;
      }
      a.updateMove(dt, w, this);
      a.updateWeapons(dt, this);
    }
    this._separate();
    this.updateProjectiles(dt);
  } else if (this.phase === 'victory') {
    for (i = 0; i < this.actors.length; i++) { a = this.actors[i]; if (a.alive) { a.spawnT += dt; a.walkPhase += dt; } }
  }

  // launch pads: idle shimmer + pulse decay
  for (i = 0; i < w.pads.length; i++) {
    var pd = w.pads[i];
    if (pd.t > 0) pd.t = Math.max(0, pd.t - dt * 2.5);
    if (Math.random() < dt * 3) this.fx.spawn(pd.x + M.rand(-0.5, 0.5), pd.y + 0.1, pd.z + M.rand(-0.5, 0.5), 0, M.rand(1.5, 3.5), 0, 0.6, 0.07, 0.01, 0.3, 1, 0.75, 0.8, 0, 0, 1);
  }
  for (i = this.feed.length - 1; i >= 0; i--) { this.feed[i].t += rawDt; if (this.feed[i].t > 6) this.feed.splice(i, 1); }

  this._updateEvents(dt, rawDt);
  for (i = 0; i < this.actors.length; i++) this.actors[i].view.update(dt, w);
  this.props.update(dt, this);
  this.fx.update(dt);
  this.view.update(dt, p);
  hud.update(rawDt);
};

/** Translate HUD input into the player's actor input, including aim assist and auto-fire. */
Match.prototype._playerInput = function (dt, rawDt) {
  var p = this.player, h = this.hud.inp, inp = p.input, s = this.settings;
  if (!p.alive) return;
  var def = p.cur().def;
  var zoom = M.lerp(1, def.zoom || 1, p.ads);

  // ---- aim assist: find the enemy closest to the crosshair
  M.forward(_f, p.yaw, p.pitch);
  var ex = p.x, ey = p.eyeY(), ez = p.z, best = null, bestAng = 0.16, bdx = 0, bdy = 0, bdz = 0, bd = 0;
  for (var i = 0; i < this.actors.length; i++) {
    var o = this.actors[i];
    if (!o.alive || o.team === p.team) continue;
    var dx = o.x - ex, dy = o.y + o.h * 0.62 - ey, dz = o.z - ez, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.5 || d > 60) continue;
    var ang = Math.acos(M.clamp((dx * _f[0] + dy * _f[1] + dz * _f[2]) / d, -1, 1));
    if (ang < bestAng && this.world.clear(ex, ey, ez, o.x, o.y + o.h * 0.62, o.z)) { best = o; bestAng = ang; bdx = dx; bdy = dy; bdz = dz; bd = d; }
  }
  var touchAim = !P.mouse.locked;
  var friction = 1;
  if (best && s.aimAssist && touchAim && this.phase === 'live') {
    friction = M.lerp(0.5, 1, bestAng / 0.16);
    var active = h.fire || p.ads > 0.5 || Math.abs(h.mx) + Math.abs(h.my) > 0.2 || Math.abs(h.lookX) + Math.abs(h.lookY) > 0.2;
    if (active && bestAng > 0.012) {
      var pull = (def.kind === 'melee' ? 1.4 : 0.42) * dt * (1 - bestAng / 0.16);
      var wy = M.yawTo(bdx, bdz), wp = M.pitchTo(bdx, bdy, bdz);
      p.yaw = M.wrapAngle(p.yaw + M.clamp(M.angleDiff(p.yaw, wy), -pull, pull));
      p.pitch += M.clamp(wp - p.pitch, -pull * 0.7, pull * 0.7);
    }
  }

  // ---- look
  var k = (0.0032 + s.sens * 0.0095) / zoom * friction;
  if (p.stun > 0) k *= 0.6;
  p.yaw = M.wrapAngle(p.yaw - h.lookX * k);
  p.pitch = M.clamp(p.pitch - h.lookY * k * 0.85, -1.45, 1.45);

  // ---- move (stick is screen-space: x right, y down)
  var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), fw = -h.my;
  inp.mx = cy * h.mx - sy * fw;
  inp.mz = -sy * h.mx - cy * fw;
  if (h.jump) inp.jump = true;
  inp.crouch = h.crouch;
  inp.ads = h.ads;
  if (h.reload) inp.reload = true;
  if (h.slot >= 0) inp.slot = h.slot;
  if (h.util) inp.util = true;

  // ---- fire: manual button, plus optional auto-fire when the crosshair rests on a target
  var fire = h.fire, on = false;
  if (this.phase === 'live') {
    var maxT = def.kind === 'melee' ? def.reach + 0.3 : (def.range ? def.range[1] * 0.95 : 40);
    if (def.kind === 'shotgun') maxT = 15;
    var tw = this.world.raycast(ex, ey, ez, _f[0], _f[1], _f[2], maxT);
    if (tw < 0) tw = maxT;
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === p.team) continue;
      var th = o.rayHit(ex, ey, ez, _f[0], _f[1], _f[2], tw, def.kind === 'melee' ? 0.5 : 0.1);
      if (th >= 0 && th < tw) { on = true; bd = th; break; }
    }
  }
  this.onTarget = on;
  if (on) this.autoT += rawDt; else this.autoT = 0;
  if (s.autoFire && touchAim && on && this.autoT > 0.09) {
    if (def.scope) { if (p.ads > 0.85) fire = true; }
    else if (def.kind === 'launcher') { if (bd > 5.5) fire = true; }
    else fire = true;
  }
  inp.fire = fire;
  void best;
};

Match.prototype._separate = function () {
  var acts = this.actors, w = this.world;
  for (var i = 0; i < acts.length; i++) {
    var a = acts[i];
    if (!a.alive) continue;
    for (var j = i + 1; j < acts.length; j++) {
      var b = acts[j];
      if (!b.alive) continue;
      var dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 > 0.6 || Math.abs(a.y - b.y) > 1.6) continue;
      var d = Math.sqrt(d2);
      if (d < 0.001) { dx = 1; dz = 0; d = 1; }
      var push = (0.78 - d) * 0.5;
      if (push <= 0) continue;
      a.nudge(w, -dx / d * push, -dz / d * push);
      b.nudge(w, dx / d * push, dz / d * push);
    }
  }
};

/* ----------------------------------------------------------------- camera */

/** Orbit camera around a focus point with a wall check so it never clips into geometry. */
Match.prototype._orbitCam = function (fx, fy, fz, yaw, pitch, dist, fov) {
  var cam = this.cam;
  var dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
  var t = this.world.raycast(fx, fy, fz, dx, dy, dz, dist + 0.4);
  if (t >= 0) dist = Math.max(0.8, t - 0.4);
  cam.pos[0] = fx + dx * dist; cam.pos[1] = fy + dy * dist; cam.pos[2] = fz + dz * dist;
  cam.roll = 0;
  cam.fovY = (fov || 55) * M.DEG;
  cam.lookAt(fx, fy, fz);
};

Match.prototype._setupCamera = function () {
  var cam = this.cam, p = this.player, w = this.world, i;
  this.fpView = false;
  if (this.phase === 'intro') {
    this.camMode = 'intro';
    var t = this.introT, shot = null, k = 0, vs = t - (this.introLen - this.vsLen);
    if (vs >= 0) {
      // versus card: slow low-angle orbit around the player's Striker
      this._orbitCam(p.x, p.y + 1.25, p.z, p.yaw + Math.PI - 0.75 + vs * 0.22, 0.06, 3.3 - vs * 0.15, 50);
      return;
    }
    for (i = 0; i < w.shots.length; i++) {
      if (t < w.shots[i].dur) { shot = w.shots[i]; k = t / w.shots[i].dur; break; }
      t -= w.shots[i].dur;
    }
    if (shot) {
      var e = M.lerp(k, M.smooth(k), 0.5);
      cam.pos[0] = M.lerp(shot.p0[0], shot.p1[0], e); cam.pos[1] = M.lerp(shot.p0[1], shot.p1[1], e); cam.pos[2] = M.lerp(shot.p0[2], shot.p1[2], e);
      cam.roll = 0; cam.fovY = 52 * M.DEG;
      cam.lookAt(M.lerp(shot.t0[0], shot.t1[0], e), M.lerp(shot.t0[1], shot.t1[1], e), M.lerp(shot.t0[2], shot.t1[2], e));
    }
    return;
  }
  if (this.phase === 'victory') {
    this.camMode = 'victory';
    var l = this.teams[this.matchWinner], cx = 0, cz = 0;
    for (i = 0; i < l.length; i++) { cx += l[i].x; cz += l[i].z; }
    cx /= l.length; cz /= l.length;
    var face = l[0].yaw + Math.PI + Math.sin(this.orbit * 0.5) * 0.55;
    this._orbitCam(cx, 1.05, cz, face, 0.3, M.lerp(6.6, 4.6, M.easeOut(this.orbit / 5)) + (l.length - 1) * 0.7, 50);
    return;
  }
  if (p.alive) {
    this.camMode = 'fp';
    this.fpView = true;
    this.view.applyCamera(cam, p);
    return;
  }
  // dead: watch a teammate, otherwise the opponent who won the duel
  var tgt = this.specTarget;
  if (!tgt || !tgt.alive) {
    tgt = null;
    for (i = 0; i < this.teams.a.length; i++) if (this.teams.a[i].alive) { tgt = this.teams.a[i]; break; }
    if (!tgt && this.killer && this.killer.alive) tgt = this.killer;
    if (!tgt) for (i = 0; i < this.teams.b.length; i++) if (this.teams.b[i].alive) { tgt = this.teams.b[i]; break; }
    this.specTarget = tgt;
  }
  this.camMode = 'spec';
  if (tgt) {
    this.orbit += 0.016 * 0.25;
    var yaw = tgt.team === 'a' ? tgt.yaw + 0.35 : tgt.yaw + Math.PI + this.orbit;
    this._orbitCam(tgt.x, tgt.y + 1.45, tgt.z, yaw, 0.22, tgt.team === 'a' ? 3.4 : 4.2, 58);
  } else {
    this._orbitCam(p.x, p.y + 1.2, p.z, p.yaw + Math.PI * 0.2, 0.5, 6, 58);
  }
};

/* ----------------------------------------------------------------- render */

Match.prototype.render = function () {
  var r = this.r, cam = this.cam, p = this.player, w = this.world, i;
  this._setupCamera();
  cam.update(P.W / P.H);
  Audio.setListener(cam.pos[0], cam.pos[1], cam.pos[2], cam.yaw);

  r.begin();
  var emote = this.phase === 'victory';
  for (i = 0; i < this.actors.length; i++) {
    var a = this.actors[i];
    if (!a.alive) continue;
    // nearby crystals, strips and pads tint whoever stands in their glow
    r.setProbe(w.probe(a.probe || (a.probe = [0, 0, 0]), a.x, a.y + 1, a.z));
    if (a === p && this.fpView) { a.view.draw(r, this.time, { shadowOnly: true }); continue; }
    // a teammate brushing past the lens would fill the whole screen: keep only their shadow
    var cdx = a.x - cam.pos[0], cdz = a.z - cam.pos[2];
    if (this.fpView && a.team === p.team && cdx * cdx + cdz * cdz < 1.1 && Math.abs(a.y - p.y) < 2) a.view.draw(r, this.time, { shadowOnly: true });
    else a.view.draw(r, this.time, emote ? { emote: 1 } : null);
  }
  r.setProbe(null);
  for (i = 0; i < w.pads.length; i++) {
    var pd = w.pads[i];
    m4.fromTranslation(_m, pd.x, pd.y, pd.z);
    r.draw(Assets.props.pad, _m, 0, null, 0.3, pd.t > 0 ? [0.4, 1, 0.8, pd.t * 0.8] : null);
    if (pd.t > 0.05) r.addLight(pd.x, pd.y + 0.8, pd.z, 6, 0.4 * pd.t, 1.4 * pd.t, 1.1 * pd.t);
  }
  this.fx.drawSolids(r);
  this.props.draw(r, this.time);
  this.drawProjectiles(r);
  this._drawEvents(r);
  if (this.fpView) { r.setProbe(w.probe(_pr, cam.pos[0], cam.pos[1], cam.pos[2])); this.view.drawViewmodel(r, cam, p, this.fx); r.setProbe(null); }
  this.fx.pushLights(r);
  this._screenFx();
  this.fx.build(cam, this.time);
  r.render(cam, { vmProj: this.view.vmProj, particles: this._drawFx, vmParticles: this._drawVm });
};

module.exports = Match;
