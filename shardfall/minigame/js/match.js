'use strict';
/**
 * Match: one full game (several rounds) on one court. The teams change sides after every round.
 * Phases: intro (cinematic fly-by) -> countdown -> live -> roundEnd -> ... -> victory -> done.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var P = require('./platform');
var R = require('./renderer');
var Scene = require('./scene');
var WorldMod = require('./world');
var SOFT = WorldMod.World.SOFT;
var Nav = require('./nav');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Props = require('./props');
var Bot = require('./bot');
var Ballistics = require('./ballistics');
var View = require('./view');
var HUD = require('./hud');
var Assets = require('./assets');
var Audio = require('./audio');

var Trek = require('./trek');
var Ears = require('./ears');
var Coach = require('./coach');
var Yard = require('./yard');
var Looks = require('./looks');

var T = require('./i18n');
var ROUND_TIME = 90;
var _m = m4.create(), _f = [0, 0, 0], _pr = [0, 0, 0], _aim = [0, 0, 0], _s = [0, 0, 0], _show = { emote: 0 };

var OLD_RIM = [0.26, 0.11, 0.05];                       // for the comparison with the version before

function Match(game, cfg) {
  this.g = game;
  this.r = game.r;
  this.ui = game.ui;
  this.fx = game.fx;
  this.cfg = cfg;
  this.modeId = cfg.mode;
  this.mode = D.MODES[cfg.mode];
  this.warmup = !!cfg.roster.warmup;       // the very first duel of a profile, see makeRoster() and _hold()
  this.truce = this.warmup;                // its rivals do not attack yet
  this.ranked = !!cfg.ranked && !this.warmup;
  this.mapId = cfg.map;
  this.settings = cfg.settings;
  this.firstMatch = !!cfg.firstMatch;
  this.learner = !!cfg.learner;            // one of the first matches: signs say what they mean

  this.world = WorldMod.buildMap(cfg.map);
  this.nav = new Nav(this.world);
  this.scene = Scene.create(this.r, cfg.map, this.world);
  ActorView.RIM.foe = cfg.settings.classic ? OLD_RIM : ((Looks[cfg.map] || Looks.court).foe);
  this.world.meshes = null;
  this.r.setScene(this.scene);
  this.fx.clear();
  this.fx.halos = [];                    // the scene draws the halos of its lamps itself

  this.props = new Props(this.world);
  this.scene.props = this.props;

  this.ears = new Ears(this);
  this.yard = cfg.yard ? new Yard(this, cfg.yard) : null;                     // an exercise against figures of paper, see yard.js
  this.coach = cfg.run || cfg.yard ? null : new Coach(this);                              // counts what happens to the player and says what would have helped
  this.trek = cfg.run ? new Trek(this, cfg.run) : null;                       // the Crossing: other people at every stage, see trek.js
  this.actors = [];
  this.teams = { a: [], b: [] };
  this.player = null;
  var id = 0, t, i, list, a;
  for (t = 0; t < 2; t++) {
    var team = t === 0 ? 'a' : 'b';
    list = cfg.roster[team];
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      a = new Actor({ id: id++, name: o.name, team: team, isPlayer: !!o.isPlayer, rating: o.rating, friendly: team === 'a', courier: o.courier, palette: o.palette, loadout: o.loadout, finishes: o.finishes });
      a.view = new ActorView(a);
      a.ai = !o.isPlayer;
      a.title = o.title || '';
      this.actors.push(a);
      this.teams[team].push(a);
      if (o.isPlayer) this.player = a; else new Bot(a, this, o.skill);
    }
  }

  this.shots = new Ballistics(this);
  this.projectiles = this.shots.live;      // everything in the air right now
  if (this.fx.attach) this.fx.attach(this);
  this.aimHelp = false;                    // assistance switched on for the input in use
  this.autoOn = false;                     // and auto-fire
  this.helpK = 0;                          // how much of the help is at work this moment, 0..1: the HUD shows it
  this.autoShot = false;                   // the last shot was one that auto-fire let go
  this.help = { yaw: 0, pitch: 0, on: null, vx: 0, vz: 0 };      // lead and drop correction for the local player's shots
  this.feed = [];
  this.lastKill = null;
  this.cam = new R.Camera();
  this.view = new View(this);
  this.hud = new HUD(this, this.ui); this.hud.ears = this.ears.list;

  this.phase = 'intro';
  this.phaseT = 0;
  this.introT = 0;
  this.time = 0;
  this.timeScale = 1;
  this.slowT = 0;
  this._initFeel();
  this.round = 0;
  this.roundTime = ROUND_TIME;
  this.score = { a: 0, b: 0 };
  this.roundWinner = null;
  this.byTime = null;                      // when time has decided the round, until the next one: { a, b: health left, na, nb: couriers standing }
  this.matchWinner = null;
  this.flawless = 0;
  this.fpView = false;
  this.paused = false;
  this.done = false;
  this.result = null;
  this.specTarget = null; this.specYaw = 0; this.specV = 0; this.specOut = 0;      // who is watched after a defeat, from where, how fast the camera turns, how far away it is
  this.killer = null;
  this.orbit = 0;
  this.autoT = 0;
  this.onTarget = false;
  this.lastBeep = -1;
  this.confettiT = 0;
  this.hold = false;                       // a blast is being dealt with: see explode()
  this.buzzT = -1; this.buzzK = 0;         // time and strength of the last vibration of the phone
  this.camMode = 'intro';
  this.meter = { n: 0, t: 0, slow: 0, worst: 0 };      // frames while it counts, for the record of trials (diary.js)
  var self = this;
  this._drawFx = function (r) { self.fx.draw(r); };
  this._drawVm = function (r) { self.fx.drawVm(r); };

  this._initEvents();
  this._initOmens();
  this._initPerks();
  this._placeAll();
  this.introLen = 0;
  for (i = 0; i < this.world.shots.length; i++) this.introLen += this.world.shots[i].dur;
  if (cfg.quick && !this.story && !this.settings.classic) this.introLen = 0;        // "Play again": he knows the court, straight to who stands against whom
  this.introLen += this.story ? 4.2 : 2.6;
  this.vsLen = this.story ? 4.2 : 2.6;
  if (this.trek) this.trek.begin();
  if (this.yard) this.yard.begin();
  // flight tables now rather than at the first shot
  for (i = 0; i < this.actors.length; i++) for (t = 0; t < 2; t++) Ballistics.table(this.actors[i].slots[t].def);
  Audio.mood(this.mood);
  Audio.music(this.trek ? 'road' : (this.story ? 'boss' : 'battle'));
  if (Audio.space) Audio.space(this.mapId);
  if (Audio.setOcclusion) Audio.setOcclusion(function (x, y, z) { return self._muffle(x, y, z); });
}
require('./combat')(Match);
require('./events')(Match);
require('./omens')(Match);
require('./feel')(Match);
require('./perks')(Match);

/* ------------------------------------------------------------------ setup */

/** Build both teams. The player's side is always team "a". Every other fighter is an AI. */
Match.makeRoster = function (profile, modeId, ranked, opts) {
  opts = opts || {};
  var rule = opts.mut ? Match.RULES[opts.mut] : null, force = rule && rule.primary;
  var mine = profile.courier === 'hart' ? 'hart' : 'ibis', theirs = mine === 'ibis' ? 'hart' : 'ibis';
  var mode = D.MODES[modeId], names = D.BOT_NAMES.slice(), roster = { a: [], b: [] };
  // the lobby promises that the very first duel is a warm-up: weak rivals with the free weapons, who hurt less (see damage())
  var warm = roster.warmup = profile.matches < 1 && !opts.chapter && !opts.mut;
  // rivals grow with the renown, slowly at first: beginners find their equals among the lower tallies, a good courier under Jade, the best of
  // all beyond the first Crane (strengths below 0: see Bot.setSkill)
  var x = profile.rating / 1000, base = Math.min(0.95, (0.2 * x + 0.23) * x - (ranked ? 0.5 : 0.55));

  var openPalettes = D.PALETTE_IDS.filter(function (id) { return !D.PALETTES[id].excl; });
  function pickName() { return names.splice(Math.floor(Math.random() * names.length), 1)[0]; }
  function pickWeapon(slot, skill) {
    var pool = [];
    for (var i = 0; i < D.WEAPON_IDS.length; i++) {
      var w = D.WEAPONS[D.WEAPON_IDS[i]];
      if (w.slot !== slot || (warm && w.cost)) continue;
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
      name: pickName(), isPlayer: false, skill: warm ? -0.25 : skill + M.rand(-0.05, 0.05),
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
  if (opts.run) { roster.warmup = false; roster.skill = 0; return dress(); }                    // the Crossing brings its own people
  if (opts.chapter) {
    // a story duel: one named Warden with a fixed kit. After every duel lost at the fold that is next he is weaker: hardly after the
    // first, much after the fifth, so that everybody sees the end of the letter; nobody says so
    var ch = opts.chapter, wl = ch.loadout, wf = {}, st = profile.story, lost = st && st.done === opts.index ? st.lost || 0 : 0;
    var sk = Math.max(Math.min(ch.skill, -0.5), ch.skill - 0.04 * lost * (lost + 1));
    wf[wl.primary] = 'warden'; wf[wl.melee] = 'warden';
    roster.b.push({
      name: T(ch.warden), title: ch.title, isPlayer: false, skill: sk, rating: 300 + opts.index * 260, palette: ch.palette,
      loadout: { primary: force || wl.primary, secondary: wl.secondary, melee: wl.melee, utility: wl.utility }, finishes: wf
    });
    roster.skill = sk;
    return dress();
  }
  for (i = 1; i < mode.team; i++) roster.a.push(bot(base - 0.04));
  for (i = 0; i < mode.team; i++) roster.b.push(bot(base));
  roster.skill = base;
  return dress();

  /** One courier per side, so that everybody knows friend from foe at a glance; partners also wear the player's dye. */
  function dress() {
    var k;
    for (k = 0; k < roster.a.length; k++) { roster.a[k].courier = mine; roster.a[k].palette = profile.palette; }
    for (k = 0; k < roster.b.length; k++) roster.b[k].courier = theirs;
    return roster;
  }
};

/** Music and court step back while the match rests, and the music from the last blow until the winners are shown. */
Match.prototype._level = function () {
  Audio.duck(this.paused || (this.matchWinner && this.phase === 'roundEnd') ? 0.35 : 1, this.paused);
};

/** Everybody to the starting places; the sides change after every round. */
Match.prototype._placeAll = function () {
  var w = this.world, flip = this.round > 0 && this.round % 2 === 0;
  for (var t = 0; t < 2; t++) {
    var team = t === 0 ? 'a' : 'b', list = this.teams[team], sp = w.spawns[flip ? (t === 0 ? 'b' : 'a') : team];
    for (var i = 0; i < list.length; i++) {
      var s = sp[i % sp.length];
      list[i].reset(s.x, s.y, s.z, s.yaw);
      this._hush(list[i]);
      if (list[i].bot) list[i].bot.reset();
    }
  }
};

Match.prototype.dispose = function () {
  // sound first: after a broken frame or lost graphics the rest may fail
  Audio.duck(1);
  if (Audio.storm) Audio.storm(0);
  if (this.r.omen) this.r.omen.sand = this.r.omen.ink = 0;                    // the next picture is of another place
  if (this.r.screenFx) { this.r.screenFx.desat = this.r.screenFx.chroma = this.r.screenFx.blur = 0; if (this.r.screenFx.tint) this.r.screenFx.tint[3] = 0; }
  this._clearPerks();
  if (Audio.setOcclusion) Audio.setOcclusion(null);
  for (var i = 0; i < this.actors.length; i++) this._hush(this.actors[i]);
  this.scene.release();
  this.fx.clear();
  this.fx.halos = [];
  P.exitPointerLock();
  this.shots.clear();                                                         // rockets and fuses fall silent
};

/* ------------------------------------------------------------ round logic */

Match.prototype.startRound = function () {
  this.round++;
  this._placeAll();
  this.shots.clear(); this._clearPerks();
  this.props.reset();
  this.phase = 'countdown';
  this.phaseT = this.round === 1 ? 3.6 : 2;                                  // a moment to arrive, later only to breathe in: "two, one"
  this.roundTime = ROUND_TIME;
  this.roundWinner = this.byTime = null;
  this.killer = null;
  this.specTarget = null;
  this.timeScale = 1; this.slowT = 0;
  this.lastBeep = -1;
  this.view.reset(this.player);
  this.hud.onRoundStart();
  this.ears.round(); if (this.coach) this.coach.round();
  this._mercy();
  this._roundEvents();
  this._roundOmen();
  if (Audio.sting && this.round > 1 && this.score.a === this.mode.target - 1 && this.score.b === this.score.a) Audio.sting('last');      // the next round decides
  for (var i = 0; i < this.actors.length; i++) this.actors[i].damagedThisRound = false;
};

/** Time runs k times as fast for t seconds of real time. */
Match.prototype.slow = function (k, t) { if (this.slowT > 0 && this.timeScale < k) return; this.timeScale = k; this.slowT = t; };

/** Warm-up, first round: nobody attacks a player who is still reading the hints, for half a minute at most and only until he attacks himself. */
Match.prototype._hold = function () {
  var p = this.player, tu = this.hud.tut, i, b;
  if (this.round === 1 && this.roundTime > ROUND_TIME - 30 && tu && tu.step < 99 && p.lastShotT < 0 && p.meleeT <= 0 && p.tossT <= 0) return;
  this.truce = false;
  for (i = 0; i < this.actors.length; i++) if ((b = this.actors[i].bot)) { b.seeT = 0; b.utilT = Math.max(b.utilT, 1); }        // they need their time to react to that
};

var WARD = 35;
/** Casual duels: whoever has lost two rounds running enters the next one with a layer of paper armour. Everybody can see it, and it is said aloud; ranked duels have none. */
Match.prototype._mercy = function () {
  var c = this.coach, R = c && c.rounds, n = R ? R.length : 0, p = this.player;
  this.mercy = false;
  if (!n || this.ranked || this.trek || this.yard || this.settings.classic || this.mode.team > 1) return;
  if (n < 2 || R[n - 1].won || R[n - 2].won || !R[n - 1].lost || !R[n - 2].lost) return;
  p.ward = p.wardMax = WARD; this.mercy = true;
};

Match.prototype.aliveCount = function (team) {
  var n = 0, l = this.teams[team];
  for (var i = 0; i < l.length; i++) if (l[i].alive) n++;
  return n;
};

Match.prototype.checkRoundEnd = function () {
  if (this.phase !== 'live' || this.hold) return;
  if (this.trek) { this.trek.check(); return; }
  if (this.yard) return;
  var a = this.aliveCount('a'), b = this.aliveCount('b');
  if (a > 0 && b > 0) return;
  this.endRound(a > 0 ? 'a' : (b > 0 ? 'b' : null));                          // nobody is left after one blast: a draw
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
  if (this.coach) this.coach.end(winner);
  this.phaseT = this.matchWinner ? 3.6 : (this.coach && this.coach.tip ? 4.4 : 3.2);          // a sentence wants to be read; a tap goes on at once
  this.timeScale = 0.25; this.slowT = this.matchWinner ? 1.1 : 0.7;
  this.hud.onRoundEnd(winner);
  if (winner === 'a') Audio.play('round_win', 0.6); else if (winner === 'b') Audio.play('round_lose', 0.6);
  if (winner === 'a' && Audio.sting) Audio.sting('round');
  this._level();
};

/** A tap on the result of a round: the next one begins at once, or the winners are shown. Not in its first second, which belongs to the last blow. True if it did. */
Match.prototype.skipRound = function () {
  if (this.phase !== 'roundEnd' || this.paused || (this.trek && this.phaseT > 1) || this.phaseT > (this.matchWinner ? 2.4 : (this.coach && this.coach.tip ? 3.4 : 2.2))) return false;
  this.phaseT = 0;                                                           // the next update goes on, in its own order
  return true;
};

/** Time ran out: the side with more couriers standing takes the round, among equals the one with more health, counted as everybody reads it. An exact tie is played again. */
Match.prototype._timeout = function () {
  var r = this.byTime = { a: 0, b: 0, na: 0, nb: 0 }, i, o;
  for (i = 0; i < this.actors.length; i++) {
    o = this.actors[i];
    if (o.alive) { r[o.team] += Math.ceil(o.hp); r['n' + o.team]++; }
  }
  i = r.na - r.nb || r.a - r.b;
  this.endRound(i ? (i > 0 ? 'a' : 'b') : null);
};

Match.prototype.onPlayerDeath = function (attacker) {
  this.killer = attacker && attacker !== this.player ? attacker : null;
  this.nemesis = this.killer;
  this.pStreak = 0;
  this.specTarget = null;
  if (Audio.sting) Audio.sting('death');
  this.hud.onDeath(this.killer);
  P.exitPointerLock();
};

/**
 * Where the losers stand behind one, two or three winners: metres back, then metres to the right in the picture for each of
 * them. The next line counts where a wall is in the way. The camera swings to the right, and nobody hides them for long.
 */
var BEHIND = [
  [[2.4, 1.7, -2.8, 3], [1.2, 1.7, -2.4, 2.8]],
  [[2.4, 1.8, -2, 3], [1.2, 1.6, -1.7, 2.8]],
  [[2.4, 0.8, -2.35, 4.1], [1.2, 0.9, -2, 4.3], [0.4, 4.6, -5.6, -4.6]]
];

Match.prototype._startVictory = function () {
  this.phase = 'victory';
  this.phaseT = 6.5;
  this.orbit = 0;
  this.shots.clear();
  this.crane = this.shard = null;
  this.timeScale = 1;
  var win = this.matchWinner, w = this.world, list = this.teams[win], sp = w.spawns[win], i;
  for (i = 0; i < this.actors.length; i++) this.actors[i].alive = false;
  // winners line up in the open, backs to the arena centre, so the whole map is their backdrop
  var dir = sp[0].z >= 0 ? 1 : -1, zs = [10.4, 11.5, 12.2, 13, 9.6], xs = [0, -2.3 * dir, 2.3 * dir], stage = 0, j;
  for (i = 0; i < zs.length && !stage; i++) {
    var ok = true;
    for (j = 0; j < list.length && j < 3; j++) {
      var sx = xs[j], sz = zs[i] * dir;
      if (!w.free(sx, sz, 0.8, 0.02, 2.2) || w.support(sx, sz, 0.4, 0.5) !== 0) { ok = false; break; }
    }
    if (ok) stage = zs[i] * dir;
  }
  for (i = 0; i < list.length; i++) {
    var s = sp[i % sp.length];
    if (stage) list[i].reset(xs[i % 3], 0, stage, s.yaw + Math.PI);
    else list[i].reset(s.x, s.y, s.z, s.yaw);
    list[i].emote = 1;
  }
  // the others stand behind them, heads down
  var out = this.teams[win === 'a' ? 'b' : 'a'], rows = BEHIND[Math.min(3, list.length) - 1];
  for (i = 0; i < out.length && stage; i++) for (j = 0; j < rows.length && !out[i].alive; j++) {
    var side = rows[j][1 + i % 3], gx = side * dir, gz = stage - rows[j][0] * dir;
    if (!w.free(gx, gz, 0.45, 0.02, 2.2) || w.support(gx, gz, 0.3, 0.5) !== 0 || !w.clear(gx, 1.4, gz, gx, 1.4, stage)) continue;
    out[i].reset(gx, 0, gz, sp[0].yaw + Math.PI + (side > 0 ? 0.35 : -0.35));
    out[i].emote = 2;
  }
  this.hud.onVictory(win === 'a');
  Audio.play(win === 'a' ? 'victory' : 'loss', 0.6);
  if (Audio.sting) Audio.sting(win === 'a' ? 'win' : 'lose');
  Audio.music('end');
  this._level();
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
    roundsWon: this.score.a, roundsLost: this.score.b, kills: st.kills, deaths: st.deaths, headshots: st.headshots, damage: Math.round(st.damage),
    bySlot: st.bySlot, byWeapon: st.byWeapon, utilityUsed: st.utility, flawless: this.flawless, board: board,
    medals: this.medals, medalXp: this.medalXp, shards: this.shardsTaken, mut: this.mutId, coach: this.coach ? this.coach.sum() : null,
    story: this.story ? this.story.index : -1, crossing: this.trek ? this.trek.result(quit) : null, yard: this.yard ? this.yard.result() : null, meter: this.meter, desk: this.hud.desk, slips: this.hud.slips, paper: this.trek ? this.trek.paper : 0
  };
};

Match.prototype.finish = function (quit) {
  if (this.done) return;
  this.done = true;
  this.result = this._buildResult(quit);
  this.shots.clear();
  P.exitPointerLock();
};

Match.prototype.setPaused = function (on) {
  if (this.phase === 'victory' || this.phase === 'camp' || this.done) on = false;
  this.paused = on;
  this._level();
  for (var i = 0; i < this.actors.length; i++) if (this.actors[i].alive) this._loading(this.actors[i]);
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
  var dt = rawDt * this.timeScale * this._breath(rawDt);
  this.time += dt;
  var w = this.world, p = this.player, mt = this.meter;
  if (this.phase === 'live') { mt.n++; mt.t += rawDt; if (rawDt > 0.034) mt.slow++; if (rawDt > mt.worst) mt.worst = rawDt; }
  if (!this.nav.ready) this.nav.survey(24);

  if (this.phase === 'intro') {
    this.introT += rawDt;
    if (this.introT > this.introLen || (hud.inp.skip && this.introT > 0.6)) { if (this.trek) this.trek.arrive(); else if (this.yard) this.yard.arrive(); else this.startRound(); }
  } else if (this.phase === 'countdown') {
    this.phaseT -= dt;
    var sec = Math.ceil(this.phaseT);
    if (sec !== this.lastBeep && sec >= 1 && sec <= 3) { this.lastBeep = sec; Audio.play('count', 0.7); }
    if (this.phaseT <= 0) { this.phase = 'live'; this.phaseT = 0; Audio.play('go', 0.8); hud.onGo(); if (this.trek) this.trek.go(); else this.ears.go(); }
  } else if (this.phase === 'camp' || (this.phase === 'live' && (this.trek || this.yard))) {
    (this.trek || this.yard).update(dt, rawDt);
  } else if (this.phase === 'live') {
    this.roundTime -= dt;
    if (this.truce) this._hold();
    if (this.roundTime <= 0) { this.roundTime = 0; this._timeout(); }
    else if (this.roundTime < 10 && Math.ceil(this.roundTime) !== this.lastBeep) { this.lastBeep = Math.ceil(this.roundTime); Audio.play('count', 0.4, 1.12); }
  } else if (this.phase === 'roundEnd') {
    this.phaseT -= rawDt;
    if (this.phaseT <= 0) {
      if (this.trek) this.trek.after(); else if (this.matchWinner) this._startVictory(); else this.startRound();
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
  this._blow(dt);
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
      if (a.sliding && a.slideT > a.scrapeT) this.scrape(a);
      a.updateWeapons(dt, this);
      this._loading(a);
    }
    this._separate();
    this.updateEchoes(dt);
    this.updateProjectiles(dt);
    this._updatePerks(dt);
  } else if (this.phase === 'victory') {
    for (i = 0; i < this.actors.length; i++) { a = this.actors[i]; if (a.alive) { a.spawnT += dt; a.walkPhase += dt; } }
  }

  for (i = this.feed.length - 1; i >= 0; i--) { this.feed[i].t += rawDt; if (this.feed[i].t > 6) this.feed.splice(i, 1); }

  if (this.coach) { this.coach.desk = P.mouse.locked; this.coach.auto = this.autoOn; this.coach.update(dt); }
  this.ears.update(dt);
  this._updateOmens(dt);
  this._updateEvents(dt, rawDt);
  for (i = 0; i < this.actors.length; i++) { a = this.actors[i]; a.view.update(dt, w); if (a.alive) a.readBody(); if (a.echo) a.echo.readBody(); }
  if (!p.alive && sim) this._watch(rawDt);
  this.props.update(dt, this);
  this.fx.update(dt);
  this.view.update(dt, p);
  this.view.kick = p.kick;                 // the camera shows exactly the recoil that the shots feel
  hud.update(rawDt);
};

/**
 * How much a wall muffles a sound for the listener, 0..1: straight line, then a path over the top. The rays run from the
 * sound to the ear, because a ray does not see the solid it starts in: nothing muffles what sounds inside it or on its own skin.
 */
Match.prototype._muffle = function (x, y, z) {
  var c = this.cam.pos, w = this.world;
  if (w.open(x, y + 0.2, z, c[0], c[1], c[2])) return 0;
  return w.open(x, y + 1.6, z, c[0], c[1] + 0.6, c[2]) ? 0.45 : 1;
};

/** The point of a courier, or of the flying crane, that aim assist works with. */
function aimSpot(o, out) {
  if (o.spot) return o.spot(false, out);
  out[0] = o.x; out[1] = o.y; out[2] = o.z;
  return out;
}

/** What looks like an opponent, number i of all couriers and then of their paper doubles: the sights cannot tell them apart. Null if it is none. */
Match.prototype._foe = function (i) {
  var n = this.actors.length, o = this.actors[i < n ? i : i - n];
  if (o.team === this.player.team) return null;
  return i < n ? (o.alive ? o : null) : o.echo;
};

/** Translate HUD input into the player's actor input, including aim assist and auto-fire. */
Match.prototype._playerInput = function (dt, rawDt) {
  var p = this.player, h = this.hud.inp, inp = p.input, s = this.settings, live = this.phase === 'live', i, o;
  if (!p.alive) return;
  var def = p.cur().def, zoom = M.lerp(1, def.zoom || 1, p.ads), touch = !P.mouse.locked, hold = touch ? 1 : 0.55;
  // thumbs and mouse have switches of their own: what the menu shows as on is on
  this.aimHelp = touch ? s.aimAssist : (s.mouseAssist !== false && !s.classic); this.autoOn = touch ? s.autoFire : (!!s.mouseAuto && !s.classic);
  this.helpK = 0;

  // ---- aim assist: find the enemy closest to the crosshair; the flying crane counts when nobody else is near it
  M.forward(_f, p.yaw, p.pitch + p.kick);
  var ex = p.x, ey = p.eyeY(), ez = p.z, best = null, ang = 0.16, n = this.actors.length * 2, d, dx, dy, dz, k;
  for (i = 0; i <= n; i++) {
    o = i < n ? this._foe(i) : this.crane;
    if (!o || (o === this.crane && (best || o.state !== 'glide' || def.kind === 'melee'))) continue;
    aimSpot(o, _s); dx = _s[0] - ex; dy = _s[1] - ey; dz = _s[2] - ez; d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.5 || d > 60) continue;
    k = Math.acos(M.clamp((dx * _f[0] + dy * _f[1] + dz * _f[2]) / d, -1, 1));
    if (k < ang && this.world.clear(ex, ey, ez, ex + dx, ey + dy, ez + dz)) { best = o; ang = k; }
  }
  this._lead(best, def, ex, ey, ez, dt);
  var friction = 1;
  if (best && this.aimHelp && live) {
    friction = M.lerp(1 - 0.5 * hold, 1, ang / 0.16);
    this.helpK = 1 - ang / 0.16;
    var active = h.fire || p.ads > 0.5 || Math.abs(h.mx) + Math.abs(h.my) > 0.2 || Math.abs(h.lookX) + Math.abs(h.lookY) > 0.2;
    if (active && ang > 0.012 && best !== this.crane) {
      aimSpot(best, _s); dx = _s[0] - ex; dy = _s[1] - ey; dz = _s[2] - ez;
      k = (def.kind === 'melee' ? 1.4 : 0.42) * hold * dt * (1 - ang / 0.16);
      p.yaw = M.wrapAngle(p.yaw + M.clamp(M.angleDiff(p.yaw, M.yawTo(dx, dz)), -k, k));
      p.pitch += M.clamp(M.pitchTo(dx, dy, dz) - p.pitch, -k * 0.7, k * 0.7);
    }
  }

  // ---- look
  k = (0.0032 + s.sens * 0.0095) / zoom * friction;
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
  var fire = h.fire, on = false, bd = 0;
  if (live) {
    var max = def.kind === 'melee' ? def.reach + 0.15 : (def.kind === 'shotgun' ? 13 : def.range[1]), tw;
    M.forward(_f, p.yaw, p.pitch + p.kick);
    tw = this.world.raycast(ex, ey, ez, _f[0], _f[1], _f[2], max, 1);
    if (tw < 0) tw = max;
    for (i = 0; i < n && !on; i++) {
      if (!(o = this._foe(i))) continue;
      bd = o.rayHit(ex, ey, ez, _f[0], _f[1], _f[2], tw, def.kind === 'melee' ? 0.4 : 0.1);
      on = bd >= 0 && bd < tw && (def.kind !== 'melee' || this.inReach(p, o, def, _f));
    }
  }
  this.onTarget = on;
  if (on) this.autoT += rawDt; else this.autoT = 0;
  this.autoShot = false;
  if (this.autoOn && on && this.autoT > 0.09 && !(def.scope && p.ads <= 0.85) && !(def.kind === 'launcher' && bd <= 5)) this.autoShot = !fire, fire = true;
  inp.fire = fire;
};

/**
 * Shots need time and fall on the way. With aim assist a player who holds the crosshair on somebody gets the lead and
 * the drop that are missing added to the shot, never a correction of the aim itself: whoever aims past the target
 * still misses, whoever already leads gets nothing extra. The result is used by shoot().
 */
Match.prototype._lead = function (o, def, ex, ey, ez, dt) {
  var c = this.help, p = this.player;
  if (!o || !this.aimHelp || !def.v0 || def.kind === 'throw') { c.yaw = c.pitch = 0; c.on = null; return; }
  if (c.on !== o) { c.on = o; c.vx = o.vx * 0.5; c.vz = o.vz * 0.5; }
  c.vx = M.damp(c.vx, o.vx, 9, dt); c.vz = M.damp(c.vz, o.vz, 9, dt);
  aimSpot(o, _s);
  var bird = o === this.crane, x = _s[0], y = _s[1], z = _s[2], d = M.len(x - ex, y - ey, z - ez);
  var vy = bird ? o.vy : (o.onGround ? 0 : o.vy - 4.9 * Ballistics.flight(def, d));
  Ballistics.aim(def, ex, ey, ez, x, y, z, c.vx, vy, c.vz, _aim);
  var yaw = M.yawTo(x - ex, z - ez), pitch = M.pitchTo(x - ex, y - ey, z - ez);
  var ly = M.angleDiff(yaw, _aim[0]), lp = _aim[1] - pitch, uy = M.angleDiff(yaw, p.yaw), up = p.pitch + p.kick - pitch, l2 = ly * ly + lp * lp;
  // s = the part of the lead the player already has; far = how far the aim is from the line between target and lead point
  var s = l2 > 1e-8 ? M.clamp01((uy * ly + up * lp) / l2) : 0, fy = uy - ly * s, fp = up - lp * s, far = Math.sqrt(fy * fy + fp * fp);
  var k = (1 - s) * (1 - M.smooth(far / 0.16)), l = Math.sqrt(l2) * k;
  if (l > 0.14) k *= 0.14 / l;
  c.yaw = ly * k; c.pitch = lp * k;
};

/** Would a push of v metres a second in this direction lead o over an edge? */
Match.prototype._edge = function (o, nx, nz, v) {
  for (var w = this.world, y = o.onGround ? o.y : o.baseY, i = 1; i < 4; i++) {
    var far = (0.3 + 0.25 * v) * i / 3;
    if (w.support(o.x + nx * far, o.z + nz * far, 0.1, y + 0.45) < y - 0.5) return true;
  }
  return false;
};

/**
 * a has run into b, or b into a; (nx, nz) points from a to b. Neither goes on through the other: a hard knock moves both with
 * their common speed, as two bodies of the same weight, while somebody who is only leant on stands fast. Rivals are thrown off their
 * stride by it, friends are not.
 */
Match.prototype._bump = function (a, b, nx, nz) {
  var va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz, v = va - vb, stand = M.clamp(0, vb, va), u;
  if (v <= 0 || a.y > b.y + b.h || b.y > a.y + a.h) return;
  u = a.mantle ? va : (b.mantle ? vb : stand + ((va + vb) / 2 - stand) * M.clamp01((v - 1) / 2));
  if (u > stand ? this._edge(b, nx, nz, u) : u < stand && this._edge(a, -nx, -nz, -u)) u = stand;
  a.vx += (u - va) * nx; a.vz += (u - va) * nz;
  b.vx += (u - vb) * nx; b.vz += (u - vb) * nz;
  if (v < 3) return;
  if (a.team !== b.team) { a.reelT = Math.max(a.reelT, v * 0.035); b.reelT = Math.max(b.reelT, v * 0.035); }
  if (this.time < a.knockT || this.time < b.knockT) return;
  a.knockT = b.knockT = this.time + 0.5;
  Audio.play3d('hit_cloth', a.x + nx * 0.3, (a.y + b.y) / 2 + 1.1, a.z + nz * 0.3, Math.min(1.3, 0.35 + v * 0.13), 0.8);
};

/** Bodies do not overlap. */
Match.prototype._separate = function () {
  var acts = this.actors, w = this.world;
  for (var i = 0; i < acts.length; i++) {
    var a = acts[i];
    if (!a.alive) continue;
    for (var j = i + 1; j < acts.length; j++) {
      var b = acts[j];
      if (!b.alive) continue;
      var dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 > 0.384 || Math.abs(a.y - b.y) > 1.5) continue;
      var d = Math.sqrt(d2);
      if (d < 0.001) { dx = 1; dz = 0; d = 1; }
      var push = (0.62 - d) * 0.5;
      if (push <= 0) continue;
      dx /= d; dz /= d;
      if (!a.mantle && !this._edge(a, -dx, -dz, 0)) a.nudge(w, -dx * push, -dz * push);
      if (!b.mantle && !this._edge(b, dx, dz, 0)) b.nudge(w, dx * push, dz * push);
      this._bump(a, b, dx, dz);
    }
  }
};

/* ----------------------------------------------------------------- camera */

var SPEC_PITCH = 0.22;                     // the camera looks down on whom it watches
/** Defeated: a teammate is watched from behind, or else the opponent who won from the front. However quickly he turns, the camera follows calmly. */
Match.prototype._watch = function (dt) {
  var tgt = this.specTarget, cut = !tgt || !tgt.alive, i, want;
  if (cut) {
    tgt = null;
    for (i = 0; i < this.teams.a.length; i++) if (this.teams.a[i].alive) { tgt = this.teams.a[i]; break; }
    if (!tgt && this.killer && this.killer.alive) tgt = this.killer;
    if (!tgt) for (i = 0; i < this.teams.b.length; i++) if (this.teams.b[i].alive) { tgt = this.teams.b[i]; break; }
    this.specTarget = tgt; this.orbit = 0;
    if (!tgt) return;
  }
  this.orbit += dt;
  want = tgt.yaw + (tgt.team === 'a' ? 0.35 : Math.PI + this.orbit * 0.25);
  if (cut) { this.specYaw = want; this.specV = 0; }
  this.specV = M.damp(this.specV, M.clamp(M.wrapAngle(want - this.specYaw) * 3, -1.8, 1.8), 6, dt);
  this.specYaw = M.wrapAngle(this.specYaw + this.specV * dt);
  // it draws in before the corner of a wall beside the way covers him, and moves out again slowly
  var room = tgt.team === 'a' ? 3.4 : 4.2, s = Math.sin(this.specYaw), c = Math.cos(this.specYaw), out = Math.cos(SPEC_PITCH) * room, up = Math.sin(SPEC_PITCH) * room, l = Math.sqrt(room * room + 0.2), t;
  for (i = -1; i < 2; i += 2) {
    t = this.world.raycast(tgt.x, tgt.y - tgt.stepUp + 1.45, tgt.z, (s * out + i * 0.45 * c) / l, up / l, (c * out - i * 0.45 * s) / l, l + 0.4, SOFT);
    if (t >= 0) room = Math.min(room, Math.max(0.8, t - 0.4));
  }
  this.specOut = cut ? room : this.specOut + M.clamp(room - this.specOut, -9 * dt, 3 * dt);
};

/** Orbit camera around a focus point with a wall check so it never clips into geometry. It stays in the court unless it may go out. Returns its distance. */
Match.prototype._orbitCam = function (fx, fy, fz, yaw, pitch, dist, fov, out) {
  var cam = this.cam;
  var dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
  var t = this.world.raycast(fx, fy, fz, dx, dy, dz, dist + 0.4, out ? SOFT | WorldMod.World.PLAYER : SOFT);
  if (t >= 0) dist = Math.max(0.8, t - 0.4);
  cam.pos[0] = fx + dx * dist; cam.pos[1] = fy + dy * dist; cam.pos[2] = fz + dz * dist;
  cam.roll = 0;
  cam.fovY = (fov || 55) * M.DEG;
  cam.lookAt(fx, fy, fz);
  return dist;
};

Match.prototype._setupCamera = function () {
  var cam = this.cam, p = this.player, w = this.world, i;
  this.fpView = false;
  if (this.trek && (this.phase === 'camp' || this.phase === 'intro')) { this.camMode = 'intro'; this.trek.camera(cam); return; }
  if (this.phase === 'intro') {
    this.camMode = 'intro';
    var t = this.introT, shot = null, k = 0, vs = t - (this.introLen - this.vsLen);
    if (vs >= 0) {
      // versus card: slow low-angle orbit around the player's courier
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
    this._orbitCam(cx, 1.05, cz, face, 0.3, M.lerp(6.6, 4.6, M.easeOut(this.orbit / 5)) + (l.length - 1) * 0.7, 50, true);
    return;
  }
  if (p.alive) {
    this.camMode = 'fp';
    this.fpView = true;
    this.view.applyCamera(cam, p);
    return;
  }
  // defeated: see _watch(); nobody left to watch: the place where he fell
  this.camMode = 'spec';
  var tgt = this.specTarget;
  if (tgt) {
    this.specOut = this._orbitCam(tgt.x, tgt.y - tgt.stepUp + 1.45, tgt.z, this.specYaw, SPEC_PITCH, this.specOut, 58);
  } else {
    this._orbitCam(p.x, p.y + 1.2, p.z, p.yaw + Math.PI * 0.2, 0.5, 6, 58);
  }
};

/* ----------------------------------------------------------------- render */

Match.prototype.render = function () {
  var r = this.r, cam = this.cam, p = this.player, w = this.world, i;
  this._setupCamera();
  cam.update(P.W / P.H);
  Audio.setListener(cam.pos[0], cam.pos[1], cam.pos[2], cam.yaw, cam.pitch);

  r.begin();
  for (i = 0; i < this.actors.length; i++) {
    var a = this.actors[i];
    if (!a.alive) { a.view.draw(r, this.time, null); continue; }             // the body on the ground, also when nobody is left standing
    // nearby crystals, strips and pads tint whoever stands in their glow
    r.setProbe(w.probe(a.probe || (a.probe = [0, 0, 0]), a.x, a.y + 1, a.z));
    if (a === p && this.fpView) { a.view.draw(r, this.time, { shadowOnly: true }); continue; }
    // a teammate brushing past the lens would fill the whole screen: keep only their shadow
    var cdx = a.x - cam.pos[0], cdz = a.z - cam.pos[2];
    if (this.fpView && a.team === p.team && cdx * cdx + cdz * cdz < 1.1 && Math.abs(a.y - p.y) < 2) a.view.draw(r, this.time, { shadowOnly: true });
    else { _show.emote = a.emote; a.view.draw(r, this.time, a.emote ? _show : null); }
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
  this._drawPerks(r);
  this._drawEvents(r);
  if (this.fpView) { r.setProbe(w.probe(_pr, cam.pos[0], cam.pos[1], cam.pos[2])); this.view.drawViewmodel(r, cam, p, this.fx); r.setProbe(null); }
  this.fx.pushLights(r);
  this._screenFx();
  this.fx.build(cam, this.time);
  r.render(cam, { vmProj: this.view.vmProj, particles: this._drawFx, vmParticles: this._drawVm });
  if (this.fpView && this.view.drawOverlay) this.view.drawOverlay(r);        // the brass scope of the Inkneedle
};

module.exports = Match;
