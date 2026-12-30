'use strict';
/**
 * Match events layered on top of the duel rules:
 *  - the Golden Crane: once a round a paper crane sails in and settles on a perch; whoever touches it, or shoots it
 *    down on its way, gets Overdrive
 *  - rule variants (Arcade and some story chapters), all of them physically possible
 *  - medals for feats, paid out as bonus XP
 *  - the screen effects and music tension that follow the action
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Assets = require('./assets');
var Audio = require('./audio');
var Greybox = require('./greybox');

var _m = m4.create();
var CALL_T = 2.2, TAKEN_T = 0.8, FLY = 8.6, SETTLE = 2.4;     // seconds of warning, of the catch; cruising and landing speed in m/s
var CRANE_R = 0.5, CRANE_H = 0.03;                          // hit sphere; height of the body above its keel
var PATH = 72, ENTRY = 27;                                  // samples of the flight path; distance from the middle at which it appears
var TOUCH = 0.56, REST = 2.62;                              // moment of the clip Land in which the feet are down; moment of Idle whose wings match its end

/**
 * What each rule variant changes. The ids are old (saves and story use them), the rules are new:
 *  lowgrav  crosswind: gusts across the court push darts, bolts and thrown things sideways and lean on whoever runs or jumps
 *  glass    bare robes: every hit counts double          storm    a flock: a new crane every few seconds
 *  turbo    light kit: a little faster, quick reloads     leech    second wind: hitting restores breath
 *  rockets  everybody carries a Firecrow                  hunter   hits on the mask count far more
 */
var RULES = {
  lowgrav: { wind: 13 },
  glass: { dmg: 2 },
  storm: { crane: 6 },
  turbo: { speed: 1.1, reload: 0.6 },
  leech: { leech: 0.35 },
  rockets: { primary: 'comet' },
  hunter: { hs: 1.8 }
};

/** Gold leaf in the air: n flakes, v = how fast they leave. */
function flakes(fx, x, y, z, n, v) {
  if (fx.gold) { fx.gold(x, y, z, n, v); return; }
  for (var i = 0; i < n; i++) {
    var r = Math.random() * M.TAU, h = Math.random() * v;
    fx.spawn(x, y, z, Math.cos(r) * h, Math.random() * v, Math.sin(r) * h, M.rand(0.9, 1.9), 0.024, 0.018, 1, M.rand(0.74, 0.86), 0.4, 0.95, 1.6, 2, 0);
  }
}

module.exports = function (Match) {

  Match.RULES = RULES;

  /** Called once from the constructor, after the world, nav and actors exist. */
  Match.prototype._initEvents = function () {
    this.mutId = this.cfg.mut && RULES[this.cfg.mut] ? this.cfg.mut : '';
    this.mut = RULES[this.mutId] || {};
    this.speedK = this.mut.speed || 1;
    this.reloadK = this.mut.reload || 1;
    this.windA = 0; this.windT = 0;           // direction and clock of the wind
    // the crosswind also blows through the picture; a scene outlives its match, so every match starts from the scene's own breeze
    var env = this.scene && this.scene.env;
    if (env && env.wind) { env.breeze = env.breeze || env.wind.slice(0); env.wind[0] = env.breeze[0]; env.wind[1] = env.breeze[1]; this.world.env.wind = env.wind; }
    this.story = this.cfg.story || null;      // { index, chapter } for a story duel
    this.crane = null;                        // { id, x, y, z, yaw, pitch, roll, state, t, flap }
    this.shard = null;                        // the same object under its old name
    this._bird = { id: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, state: '', t: 0, flap: 0, s: 0, len: 0, beat: 0, perch: 0, by: null, path: new Float32Array(PATH * 3) };
    this._plan = { path: new Float32Array(PATH * 3), len: 0 };
    this.craneT = 1e9; this.shardsTaken = 0;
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

  /** From startRound. */
  Match.prototype._roundEvents = function () {
    this.crane = this.shard = null;
    this.roundKills = 0; this.pRoundKills = 0; this.pKills.length = 0;
    // the very first round of a new player's first match stays simple
    var calm = this.firstMatch && this.round === 1;
    this.craneT = calm ? 1e9 : (this.mut.crane ? 1.5 : M.rand(2, 4.5));
    this.windA = (Math.random() < 0.5 ? 0 : Math.PI) + M.rand(-0.3, 0.3);      // along x: across the line between the starts
  };

  /** The breeze of the court, or in the crosswind variant a gale with gusts, which also carries off everything in flight. */
  Match.prototype._blow = function (dt) {
    var w = this.world.env.wind, v = w ? M.len(w[0], 0, w[1]) : 2.7, t;
    if (this.mut.wind) {
      t = this.windT += dt;
      v = this.mut.wind * (0.85 + 0.22 * Math.sin(t * 0.9) + 0.13 * Math.sin(t * 2.3 + 1));
      this.shots.windX = Math.cos(this.windA) * v; this.shots.windZ = Math.sin(this.windA) * v;
      if (w) { w[0] = this.shots.windX; w[1] = this.shots.windZ; }           // leaves, cloth and scarves lean with it
    }
    if (Audio.setWind) Audio.setWind(v);
  };

  /* ---------------------------------------------------------------- crane */

  /** What a crane must fly around although it has no collider: the roofs over bell and gongs, the wheel, tree tops, lanterns. Five numbers each: x, z, radius squared, from, to. */
  Match.prototype._airspace = function () {
    var w = this.world, A = [], i, it, L = this.props.list;
    for (i = 0; i < w.dyn.length; i++) { it = w.dyn[i]; A.push(it.pivot[0], it.pivot[2], it.kind === 'gong' ? 14 : 20, 0, 10); }
    for (i = 0; i < w.n; i++) if (w.role[i] === 'trunk') A.push(w.cx[i], w.cz[i], 6, 2.7, 5.7);
    for (i = 0; i < L.length; i++) { it = L[i]; if (it.kind === 'lantern') A.push(it.pivot[0], it.pivot[2], 0.6, it.pivot[1] - 1.4, it.pivot[1] + 0.4); }
    return A;
  };

  /**
   * One random flight to a perch: straight in from beyond the court, a turn wide enough for a bird at that speed, a long glide
   * down. The samples in plan.path are evenly spaced over the ground. Returns how many of them are blocked by something; it
   * gives up at `least`, when an earlier plan was no worse.
   */
  Match.prototype._planFlight = function (plan, perch, air, least) {
    var w = this.world, P = plan.path, u = Math.random() * M.TAU, hand = Math.random() < 0.5 ? 1 : -1, turn = M.rand(0.3, 2.6), R = M.rand(6.5, 8.5), run = M.rand(5, 8);
    var ux = Math.cos(u), uz = Math.sin(u), ax = perch[0] - ux * run, az = perch[2] - uz * run;       // the last straight line begins at a
    var cx = ax - hand * uz * R, cz = az + hand * ux * R, c = Math.cos(turn), s = -hand * Math.sin(turn);        // centre of the turn
    var hx = ux * c - uz * s, hz = ux * s + uz * c, ex = cx + (ax - cx) * c - (az - cz) * s, ez = cz + (ax - cx) * s + (az - cz) * c;      // it begins at e, heading h
    var q = ex * hx + ez * hz, arc = R * turn, L = run + arc + q + Math.sqrt(Math.max(0, q * q - ex * ex - ez * ez + ENTRY * ENTRY));
    var i, k, r, t, x, y, z, bad = 0, px = 0, py = 0, pz = 0;
    plan.len = L;
    for (i = PATH - 1; i >= 0; i--) {
      r = L * (1 - i / (PATH - 1));                                            // way that is left
      if (r <= run) { x = perch[0] - ux * r; z = perch[2] - uz * r; }
      else if (r <= run + arc) {
        t = (r - run) / R; c = Math.cos(t); s = -hand * Math.sin(t);
        x = cx + (ax - cx) * c - (az - cz) * s; z = cz + (ax - cx) * s + (az - cz) * c;
      } else { t = r - run - arc; x = ex - hx * t; z = ez - hz * t; }
      t = r - 22;                                                              // flat at the end, a slope of 0.42, flatter again far out
      y = perch[1] + CRANE_H + 0.42 * (Math.sqrt(r * r + 4) - 2) - 0.085 * (t + Math.sqrt(t * t + 40) - 0.891);
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      if (r > 0.8 && y < 9) {
        t = M.len(px - x, py - y, pz - z);
        if (y < 7 && (Math.abs(x) > w.half[0] || Math.abs(z) > w.half[1])) bad++;                                                  // over the outer walls and gates
        else if (w.raycast(x, y, z, (px - x) / t, (py - y) / t, (pz - z) / t, t, w.constructor.PLAYER) >= 0 || (r > 2 && !w.free(x, z, 0.4, y - 0.25, y + 0.25))) bad++;
        else for (k = 0; k < air.length; k += 5) {
          c = x - air[k]; s = z - air[k + 1];
          if (y > air[k + 3] && y < air[k + 4] && c * c + s * s < air[k + 2]) { bad++; break; }
        }
        if (bad >= least) return bad;
      }
      px = x; py = y; pz = z;
    }
    return bad;
  };

  Match.prototype._callCrane = function () {
    var b = this._bird, perches = this.world.perches, k = Math.floor(Math.random() * perches.length), plan = this._plan, air = this._airspace(), least = 1e9, i, n;
    if (k === b.perch) k = (k + 1) % perches.length;
    b.perch = k;
    for (i = 0; i < 40 && least > 0; i++) {                                     // the first free way, or the least bad one
      n = this._planFlight(plan, perches[k], air, least);
      if (n < least) { least = n; b.path.set(plan.path); b.len = plan.len; }
    }
    b.id++; b.state = 'call'; b.t = 0; b.s = 0; b.flap = 0; b.beat = 0; b.by = null; b.roll = 0; b.pitch = 0;
    b.x = b.path[0]; b.y = b.path[1]; b.z = b.path[2];
    b.yaw = M.yawTo(b.path[3] - b.x, b.path[5] - b.z);
    this.crane = this.shard = b;
    // the call comes from where it will appear
    Audio.play3d('crane_call', b.x * 0.6, b.y, b.z * 0.6, 1.5);
    this.hud.announce('shard');
  };

  Match.prototype._moveCrane = function (b, dt) {
    var L = b.len, v = M.lerp(SETTLE, FLY, M.smooth((L - b.s) / 7)), p = b.path, i, k, x = b.x, y = b.y, z = b.z;
    b.s = Math.min(L, b.s + v * dt);
    k = b.s / L * (PATH - 1); i = Math.min(PATH - 2, Math.floor(k)); k -= i; i *= 3;
    b.x = M.lerp(p[i], p[i + 3], k); b.y = M.lerp(p[i + 1], p[i + 4], k); b.z = M.lerp(p[i + 2], p[i + 5], k);
    var dx = b.x - x, dy = b.y - y, dz = b.z - z, h = Math.sqrt(dx * dx + dz * dz);
    if (dt > 0) { b.vx = dx / dt; b.vy = dy / dt; b.vz = dz / dt; }
    if (h > 1e-4) {
      var want = M.yawTo(dx, dz), turn = M.angleDiff(b.yaw, want);
      b.yaw = M.wrapAngle(b.yaw + turn * Math.min(1, dt * 9));
      // a coordinated turn: tan(bank) = v * turn rate / g
      b.roll = M.damp(b.roll, M.clamp(Math.atan(v * turn * 9 / 9.81), -0.8, 0.8), 5, dt);
      b.pitch = M.damp(b.pitch, b.s > L - 2.5 ? 0.5 : M.clamp(Math.atan2(dy, h), -0.5, 0.4), 6, dt);      // it flares before touching down
    }
    // beats when it has to work: on entering and when braking; sails in between
    var work = b.s < 14 || b.s > L - 6;
    b.flap += dt / 0.96 * (work ? 1.35 : 0.55);
    if (Math.floor(b.flap) !== b.beat) { b.beat = Math.floor(b.flap); Audio.play3d('crane_wing', b.x, b.y, b.z, 1); }
    if (Math.random() < dt * 10) flakes(this.fx, b.x, b.y, b.z, 1, 0.4);
    return b.s >= L;
  };

  /** Distance along a ray to the flying crane, or -1. Once it sits, only a hand can take it. */
  Match.prototype.sweepCrane = function (ox, oy, oz, dx, dy, dz, maxT) {
    var b = this.crane;
    if (!b || b.state !== 'glide') return -1;
    var lx = b.x - ox, ly = b.y - oy, lz = b.z - oz, t = lx * dx + ly * dy + lz * dz, q = CRANE_R * CRANE_R - (lx * lx + ly * ly + lz * lz - t * t);
    if (q < 0) return -1;
    t -= Math.sqrt(q);
    return t >= 0 && t < maxT ? t : -1;
  };

  /** a caught it, or shot it down. Once the round is over it only bursts. */
  Match.prototype.takeCrane = function (a, shot) {
    var b = this.crane, fx = this.fx, O = D.OVERDRIVE;
    if (!b || b.state === 'taken' || !a.alive) return;
    b.state = 'taken'; b.t = 0; b.by = a;
    flakes(fx, b.x, b.y, b.z, 26, 2.6);                                         // it bursts into gold leaf that flutters down
    fx.light(b.x, b.y, b.z, 6, [1, 0.8, 0.45], 1.1, 0.4);
    if (shot) Audio.play3d('hit_paper', b.x, b.y, b.z, 1.2);
    if (this.phase !== 'live') return;
    if (this.trek) this.trek.crane(a);
    a.overT = Math.max(a.overT, O.time);
    a.hp = Math.min(a.maxHp, a.hp + O.heal);
    if (a === this.player) {
      this.shardsTaken++;
      Audio.play('crane_get', 0.9);
      this.hud.announce('over');
      this.hud.flash(0xffe9a8, 0.3);
      this.view.fovKick = 5;
      this.rushFx = 1;
      this.medal('shard');
      this.buzz('heavy');
    } else {
      Audio.play3d('crane_get', b.x, b.y, b.z, 1.4);
      this.hud.announce(a.team === 'a' ? 'overAlly' : 'overEnemy', a);
    }
  };

  Match.prototype._updateCrane = function (dt) {
    var b = this.crane, i, a;
    if (!b) {
      if (this.phase !== 'live') return;
      this.craneT -= dt;
      if (this.craneT <= 0) { this.craneT = 1e9; this._callCrane(); }
      return;
    }
    b.t += dt;
    if (b.state === 'call') {
      if (b.t >= CALL_T) { b.state = 'glide'; b.t = 0; }
      return;
    }
    if (b.state === 'taken') {
      if (b.t >= TAKEN_T) { this.crane = this.shard = null; if (this.mut.crane) this.craneT = this.mut.crane; }
      return;
    }
    if (b.state === 'glide' && this._moveCrane(b, dt)) {
      b.state = 'perch'; b.t = 0; b.roll = 0;
      Audio.play3d('crane_land', b.x, b.y, b.z, 1.2);
    } else if (b.state === 'perch') {
      b.pitch = M.damp(b.pitch, 0, 5, dt); b.roll = 0;
      if (Math.random() < dt * 5) flakes(this.fx, b.x + M.rand(-0.3, 0.3), b.y + M.rand(0, 0.4), b.z + M.rand(-0.3, 0.3), 1, 0.3);
    }
    if (this.phase !== 'live') return;
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (!a.alive) continue;
      var dx = a.x - b.x, dz = a.z - b.z, dy = M.clamp(b.y, a.y + 0.2, a.y + a.h) - b.y;
      if (dx * dx + dz * dz + dy * dy < 0.95) { this.takeCrane(a, false); break; }
    }
  };

  /* ------------------------------------------------------------- every frame */

  /** Per-frame logic. dt is scaled game time, rawDt real time. */
  Match.prototype._updateEvents = function (dt, rawDt) {
    var fx = this.fx, i, a, p = this.player;
    this._updateCrane(dt);
    // flakes of gold leaf come off whoever carries Overdrive
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (a.alive && a.overT > 0 && Math.random() < dt * 14) flakes(fx, a.x + M.rand(-0.3, 0.3), a.y + M.rand(0.5, 1.6), a.z + M.rand(-0.3, 0.3), 1, 0.5);
    }
    var on = p.alive && p.overT > 0;
    if (this._pOver && !on && this.phase === 'live') Audio.play('over_end', 0.55);
    this._pOver = on;
    this.overFx = M.damp(this.overFx, on ? 1 : 0, 6, rawDt);
    this.rushFx = Math.max(0, this.rushFx - rawDt * 2.4);
    if (this.medalSnd > 0) { Audio.play('medal' + this.medalSnd, 0.7); this.medalSnd = 0; }

    // how tense is the moment? drives the music's second layer
    var tens = 0;
    if (this.phase === 'live') {
      tens = 0.2;
      for (i = 0; i < this.actors.length; i++) if (this.time - this.actors[i].lastShotT < 1.5) { tens += 0.2; break; }
      if (p.alive && p.lastHurtT < 3) tens += 0.15;
      if (p.alive && p.hp < 60) tens += 0.25;
      if (this.roundTime < 20) tens += 0.2;
      if (this.score.a === this.mode.target - 1 || this.score.b === this.mode.target - 1) tens += 0.2;
      if (this.crane && this.crane.state !== 'taken') tens += 0.1;
      if (on) tens += 0.25;
    } else if (this.phase === 'countdown') tens = 0.15;
    this.tension = M.damp(this.tension, Math.min(1, tens), 1.5, rawDt);
    Audio.setIntensity(this.tension);
  };

  /** Queue the crane and its glint. Call before fx.build. */
  Match.prototype._drawEvents = function (r) {
    // the view of a courier draws his paper double as well (view.ghost); without his model the plain figure stands in
    for (var i = 0; i < this.actors.length; i++) {
      var a = this.actors[i];
      if (a.echo && !a.view.ghost) a.echo.draw(r, this.time, null);
    }
    var b = this.crane;
    if (!b || b.state === 'call') return;
    var got = b.state === 'taken', k = got ? Math.min(1, (TAKEN_T - b.t) / 0.35) : 1, y = b.y + (got ? b.t * 0.6 : 0);          // jolts, rises, is gone
    m4.fromTranslation(_m, b.x, y, b.z);
    m4.rotateY(_m, _m, b.yaw + (got ? b.t * 2.5 : 0)); m4.rotateX(_m, _m, b.pitch); m4.rotateZ(_m, _m, b.roll);
    if (k < 1) m4.scale(_m, _m, k, k, k);
    r.addLight(b.x, y + 0.2, b.z, 4.5, 0.5 * k, 0.38 * k, 0.17 * k);
    var md = Assets.model ? Assets.model('PaperCrane') : null;
    if (md && r.drawModel) {
      var C = md.clips, c = C.Flap, t = c ? b.flap % 1 * c.dur : 0;
      if (got && C.Score) { c = C.Score; t = b.t; }
      else if (b.state === 'perch' && C.Land) {
        c = C.Land; t = b.t + TOUCH;
        if (t > c.dur && C.Idle) { t = (t - c.dur + REST) % C.Idle.dur; c = C.Idle; }
      }
      this._pose = this._pose || new Float32Array(16 * md.nodes.length);
      _o.pose = Assets.pose(md, c || null, c ? Math.min(t, c.dur) : 0, this._pose);
      r.drawModel(md, _m, _o);
      return;
    }
    r.draw(Greybox.mesh(r, 'crane'), _m, 1, null, 0.4);
    var beat = b.state === 'perch' ? 0.35 : Math.sin(b.flap * M.TAU) * 0.7 + 0.15;
    m4.rotateZ(_w, _m, beat); r.draw(Greybox.mesh(r, 'wing'), _w, 1, null, 0.4);
    m4.rotateY(_w, _m, Math.PI); m4.rotateZ(_w, _w, beat); r.draw(Greybox.mesh(r, 'wing'), _w, 1, null, 0.4);
  };
  var _o = { pose: null, shadow: 1 }, _w = m4.create();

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
    if (!p.onGround && p.airT > 0.15) this.medal('sky');
    var dx = target.x - p.x, dz = target.z - p.z;
    if (!info.splash && def.kind !== 'melee' && dx * dx + dz * dz > 20 * 20) this.medal('long');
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
    var low = (play && p.alive && p.hp < p.maxHp / 3) ? 1 - p.hp / (p.maxHp / 3) : 0;
    fx.chroma = Math.min(1, hurt * 0.5 + this.view.shake * 0.3);
    fx.desat = (play && !p.alive) ? 0.7 : low * 0.4;
    // staggered by a Soul Bell: the edges of the view swim
    fx.blur = Math.min(1, this.rushFx * 0.5 + (play && p.alive ? p.swayA * 0.55 : 0));
    if (this.overFx > 0.01 && play) { t[0] = 1; t[1] = 0.8; t[2] = 0.42; t[3] = this.overFx * 0.14; }
    else t[3] = 0;
  };
};
