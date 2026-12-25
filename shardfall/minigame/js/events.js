'use strict';
/**
 * Match events layered on top of the duel rules:
 *  - the Shardfall: once a round a star shard drops on the centre line; whoever grabs it gets Overdrive
 *  - medals for feats, paid out as bonus XP
 *  - mutators that bend the rules (Arcade and some story chapters)
 *  - the screen effects and music tension that follow the action
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var P = require('./platform');
var Assets = require('./assets');
var Audio = require('./audio');

var _m = m4.create();
var GOLD = [1, 0.84, 0.42], ICE = [0.62, 0.96, 1], WHITE = [1, 1, 1];
var FALL_T = 0.55, FALL_H = 46;

module.exports = function (Match) {

  /** Called once from the constructor, after the world, nav and actors exist. */
  Match.prototype._initEvents = function () {
    var mut = this.cfg.mut ? D.MUTATORS[this.cfg.mut] : null;
    this.mutId = mut ? this.cfg.mut : '';
    this.mut = mut || {};
    this.gravK = this.mut.gravity || 1;
    this.speedK = this.mut.speed || 1;
    this.reloadK = this.mut.reload || 1;
    this.story = this.cfg.story || null;      // { index, chapter } for a story duel
    this.shard = null; this.shardSeq = 0; this.shardT = 1e9; this.shardsTaken = 0;
    this.shardSpots = this._findShardSpots();
    this.medals = {}; this.medalXp = 0; this.medalSnd = 0;
    this.roundKills = 0;        // eliminations by anyone this round
    this.pRoundKills = 0;       // by the player this round
    this.pKills = [];           // times of the player's recent eliminations (multi-kill window)
    this.pStreak = 0;           // player's eliminations since they last went down
    this.nemesis = null;        // who last eliminated the player
    this.maxBehind = 0;
    this.tension = 0;
    this.overFx = 0;
    this.rushFx = 0;
    this._pOver = false;
  };

  /** Open, walkable spots on the centre line: equally far from both spawns. */
  Match.prototype._findShardSpots = function () {
    var w = this.world, nav = this.nav, out = [], xs = [0, 4, -4, 8, -8, 11.5, -11.5, 14, -14];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i], gy = w.groundY(x, 3, 0, 0.6, 0);
      if (gy < -0.5 || gy > 3) continue;
      if (w.hits(x - 0.75, gy + 0.15, -0.75, x + 0.75, gy + 2.6, 0.75)) continue;
      var n = nav.nearest(x, gy, 0);
      if (n < 0 || n === undefined) continue;
      var dx = nav.px[n] - x, dz = nav.pz[n], dy = nav.py[n] - gy;
      if (dx * dx + dz * dz > 1.6 || Math.abs(dy) > 0.6) continue;
      out.push({ x: x, y: gy, z: 0 });
    }
    if (!out.length) out.push({ x: 6, y: 0, z: 0 });
    return out;
  };

  /** From startRound. */
  Match.prototype._roundEvents = function () {
    this.shard = null;
    this.roundKills = 0; this.pRoundKills = 0; this.pKills.length = 0;
    // the very first round of a new player's first match stays simple
    var calm = this.firstMatch && this.round === 1;
    this.shardT = calm ? 1e9 : (this.mut.shardEvery ? 1.5 : M.rand(3.5, 6));
  };

  Match.prototype._spawnShard = function () {
    var spots = this.shardSpots, s = spots[Math.floor(Math.random() * spots.length)];
    this.shard = { id: ++this.shardSeq, state: 'warn', t: 2.2, x: s.x, y: s.y, z: s.z, spin: Math.random() * 6 };
    Audio.play('shardwarn', 0.75);
    this.hud.announce('shard');
  };

  Match.prototype._shardLand = function () {
    var sh = this.shard, fx = this.fx;
    sh.state = 'idle'; sh.t = 0;
    fx.pulse(sh.x, sh.y + 0.25, sh.z, 3.4, ICE, 30);
    fx.light(sh.x, sh.y + 1.4, sh.z, 16, ICE, 2.0, 0.45);
    fx.dust(sh.x, sh.y, sh.z, 10);
    for (var i = 0; i < 16; i++) {
      var a = Math.random() * M.TAU, sp = M.rand(5, 13);
      fx.spawn(sh.x, sh.y + 0.3, sh.z, Math.cos(a) * sp, M.rand(3, 10), Math.sin(a) * sp, M.rand(0.4, 0.9), 0.1, 0.02, 0.8, 1, 1, 1, 18, 0.8, 3);
    }
    Audio.play3d('shardland', sh.x, sh.y + 1, sh.z, 1.6);
    this.shake(sh.x, sh.y, sh.z, 0.9);
  };

  Match.prototype._takeShard = function (a) {
    var sh = this.shard, fx = this.fx, O = D.OVERDRIVE;
    sh.state = 'taken';
    this.shardsTaken++;
    a.overT = O.time;
    a.hp = Math.min(D.MAX_HP, a.hp + O.heal);
    fx.pulse(a.x, a.y + 1, a.z, 2.4, GOLD, 26);
    fx.light(a.x, a.y + 1.2, a.z, 12, GOLD, 2.6, 0.6);
    if (a === this.player) {
      Audio.play('shardget', 0.9);
      this.hud.announce('over');
      this.hud.flash(0xffe9a8, 0.3);
      this.view.fovKick = 8;
      this.rushFx = 1;
      this.medal('shard');
      if (this.settings.haptics) P.vibrate('heavy');
    } else {
      Audio.play3d('shardget', a.x, a.y + 1, a.z, 1.4);
      this.hud.announce(a.team === 'a' ? 'overAlly' : 'overEnemy', a);
    }
    if (this.mut.shardEvery) { this.shard = null; this.shardT = this.mut.shardEvery; }
  };

  /** Per-frame logic. dt is scaled game time, rawDt real time. */
  Match.prototype._updateEvents = function (dt, rawDt) {
    var sh = this.shard, fx = this.fx, i, a, p = this.player;
    if (this.phase === 'live') {
      if (!sh) {
        this.shardT -= dt;
        if (this.shardT <= 0) this._spawnShard();
      } else if (sh.state === 'warn') {
        sh.t -= dt;
        if (Math.random() < dt * 24) fx.spawn(sh.x + M.rand(-0.9, 0.9), sh.y + M.rand(0, 0.3), sh.z + M.rand(-0.9, 0.9), 0, M.rand(3, 8), 0, 0.7, 0.09, 0.01, ICE[0], ICE[1], ICE[2], 0.9, 0, 0, 1);
        if (sh.t <= 0) { sh.state = 'fall'; sh.t = FALL_T; }
      } else if (sh.state === 'fall') {
        sh.t -= dt;
        var hy = sh.y + 1.1 + Math.max(0, sh.t / FALL_T) * FALL_H;
        fx.spawn(sh.x + M.rand(-0.2, 0.2), hy + 1, sh.z + M.rand(-0.2, 0.2), M.rand(-1, 1), M.rand(2, 6), M.rand(-1, 1), 0.45, 0.7, 0.08, 0.85, 1, 1, 0.9, 0, 0, 1);
        if (sh.t <= 0) this._shardLand();
      } else if (sh.state === 'idle') {
        sh.t += dt;
        if (Math.random() < dt * 10) fx.spawn(sh.x + M.rand(-0.7, 0.7), sh.y + M.rand(0.2, 1.8), sh.z + M.rand(-0.7, 0.7), 0, M.rand(0.5, 1.6), 0, 0.8, 0.07, 0.01, ICE[0], ICE[1], ICE[2], 0.85, 0, 0, 1);
        for (i = 0; i < this.actors.length; i++) {
          a = this.actors[i];
          if (!a.alive) continue;
          var dx = a.x - sh.x, dz = a.z - sh.z;
          if (dx * dx + dz * dz < 2.2 && Math.abs(a.y - sh.y) < 2.4) { this._takeShard(a); break; }
        }
      }
    }
    // Overdrive aura
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (a.alive && a.overT > 0 && Math.random() < dt * 28) {
        fx.spawn(a.x + M.rand(-0.35, 0.35), a.y + M.rand(0.1, 1.7), a.z + M.rand(-0.35, 0.35), 0, M.rand(0.8, 2.4), 0, 0.5, 0.07, 0.01, GOLD[0], GOLD[1], GOLD[2], 0.9, 0, 0, 1);
      }
    }
    var on = p.alive && p.overT > 0;
    if (this._pOver && !on && this.phase === 'live') Audio.play('overend', 0.55);
    this._pOver = on;
    this.overFx = M.damp(this.overFx, on ? 1 : 0, 6, rawDt);
    this.rushFx = Math.max(0, this.rushFx - rawDt * 2.4);
    if (this.medalSnd > 0) { Audio.play('medal' + this.medalSnd, 0.7); this.medalSnd = 0; }

    // how tense is the moment? drives the music's second layer
    var tens = 0;
    if (this.phase === 'live') {
      tens = 0.25;
      if (p.alive && p.hp < 60) tens += 0.3;
      if (this.roundTime < 20) tens += 0.2;
      if (this.score.a === this.mode.target - 1 || this.score.b === this.mode.target - 1) tens += 0.25;
      if (sh && sh.state !== 'taken') tens += 0.2;
      if (on) tens += 0.3;
    } else if (this.phase === 'countdown') tens = 0.15;
    this.tension = M.damp(this.tension, Math.min(1, tens), 1.5, rawDt);
    Audio.setIntensity(this.tension);
  };

  /** Queue the shard, its beam and the event lights. Call before fx.build. */
  Match.prototype._drawEvents = function (r) {
    var sh = this.shard, t = this.time, fx = this.fx, i;
    if (sh && sh.state !== 'taken') {
      var warn = sh.state === 'warn';
      // a pillar of light marks the spot from anywhere in the arena
      var pulse = warn ? 0.35 + 0.3 * Math.abs(Math.sin(t * 9)) : 0.5 + 0.1 * Math.sin(t * 3);
      fx.column(sh.x, sh.y, sh.y + 38, sh.z, warn ? 0.45 : 0.6, ICE, pulse * 0.3);
      fx.column(sh.x, sh.y, sh.y + 38, sh.z, 0.12, WHITE, pulse * 0.3);
      fx.sprite(sh.x, sh.y + 0.15, sh.z, warn ? 1.4 : 1.8, ICE, 0.18 * pulse);
      if (!warn) {
        var y = sh.state === 'fall' ? sh.y + 1.1 + Math.max(0, sh.t / FALL_T) * FALL_H : sh.y + 1.15 + Math.sin(t * 2.2) * 0.14;
        m4.fromTranslation(_m, sh.x, y, sh.z);
        m4.rotateY(_m, _m, sh.spin + t * 1.8);
        m4.rotateZ(_m, _m, 0.28);
        r.draw(Assets.props.starShard, _m, 1, null, 0.9);
        fx.sprite(sh.x, y, sh.z, 1.3 + 0.12 * Math.sin(t * 5), ICE, 0.16);
        r.addLight(sh.x, y + 0.2, sh.z, 8, 0.45, 0.8, 0.95);
      } else r.addLight(sh.x, sh.y + 1, sh.z, 7, 0.35 * pulse, 0.6 * pulse, 0.7 * pulse);
    }
    for (i = 0; i < this.actors.length; i++) {
      var a = this.actors[i];
      if (a.alive && a.overT > 0) r.addLight(a.x, a.y + 1.1, a.z, 5.5, 1.2, 0.9, 0.35);
    }
  };

  /* ---------------------------------------------------------------- medals */

  Match.prototype.medal = function (id) {
    var def = D.MEDALS[id];
    if (!def) return;
    this.medals[id] = (this.medals[id] || 0) + 1;
    this.medalXp += def.xp;
    this.hud.medal(def);
    if (def.tier > this.medalSnd) this.medalSnd = def.tier;
  };

  /** The player eliminated `target`. */
  Match.prototype._killMedals = function (target, info) {
    var p = this.player, def = info.def, now = this.time;
    var teams = this.teams.b.length > 1;       // in a duel these two would be handed out every round
    if (teams && this.roundKills === 1) this.medal('first');
    if (info.head) this.medal('head');
    if (info.splash) this.medal('boom');
    else if (def.kind === 'melee') this.medal('blade');
    if (!p.onGround && p.airT > 0.3) this.medal('sky');
    var dx = target.x - p.x, dz = target.z - p.z;
    if (!info.splash && def.kind !== 'melee' && dx * dx + dz * dz > 26 * 26) this.medal('long');
    if (p.alive && p.hp <= 30) this.medal('close');
    if (p.overT > 0) this.medal('surge');
    if (this.nemesis === target) { if (teams) this.medal('payback'); this.nemesis = null; }
    this.pKills.push(now);
    while (this.pKills.length && now - this.pKills[0] > 4.5) this.pKills.shift();
    if (this.pKills.length === 2) this.medal('double');
    else if (this.pKills.length >= 3) { this.medal('triple'); this.pKills.length = 0; }
    this.pStreak++;
    if (this.pStreak === 3) this.medal('fire'); else if (this.pStreak === 5) this.medal('unstop');
    this.pRoundKills++;
  };

  /** From endRound, after the score changed. */
  Match.prototype._roundMedals = function (winner) {
    var p = this.player, team = this.teams.a;
    this.maxBehind = Math.max(this.maxBehind, this.score.b - this.score.a);
    if (winner !== 'a') return;
    if (p.alive && !p.damagedThisRound) this.medal('flawless');
    if (team.length > 1 && p.alive) {
      if (this.aliveCount('a') === 1 && this.pRoundKills > 0) this.medal('clutch');
      if (this.pRoundKills >= this.teams.b.length) this.medal('ace');
    }
    if (this.matchWinner === 'a' && this.maxBehind >= Math.ceil(this.mode.target / 2)) this.medal('comeback');
  };

  /* ---------------------------------------------------------- screen effects */

  Match.prototype._screenFx = function () {
    var fx = this.r.screenFx, p = this.player, h = this.hud, t = fx.tint;
    var play = this.phase === 'live' || this.phase === 'countdown' || this.phase === 'roundEnd';
    var hurt = play ? Math.min(1, h.hurtA * 1.4) : 0;
    var low = (play && p.alive && p.hp < 50) ? 1 - p.hp / 50 : 0;
    fx.chroma = Math.min(1, hurt * 0.9 + this.view.shake * 0.45 + this.overFx * 0.1 + (play && p.alive && p.stun > 0 ? 0.6 : 0));
    fx.desat = (play && !p.alive) ? 0.7 : low * 0.4;
    var fast = (this.fpView && play) ? Math.max(0, (p.speed - 10.5) / 9) : 0;
    fx.blur = Math.min(1, this.rushFx * 0.8 + fast * 0.7);
    if (this.overFx > 0.01 && play) { t[0] = 1; t[1] = 0.76; t[2] = 0.28; t[3] = this.overFx * (0.2 + 0.05 * Math.sin(this.time * 9)); }
    else t[3] = 0;
  };
};
