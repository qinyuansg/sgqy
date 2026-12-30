'use strict';
/**
 * The practice yard: three short exercises against figures of paper, each for one thing a duel asks for. They run in a real court with
 * the real controls, sounds and flight of the darts, so what is learnt here counts there. Nobody can lose anything: no renown,
 * no win streak, no defeat; a personal best and three marks each, which are paid once.
 *
 *   find    a figure stands somewhere out of sight and is heard: turn to the sound, find it, hit it
 *   track   a figure paces to and fro in the open: keep the sights on it
 *   peek    a figure with a bow behind cover: shoot, and do not be where the dart arrives
 *
 * It stands to the match as trek.js does; hud_yard.js draws it. Everybody uses the Wayfarer's first crossbow, so that figures can be compared.
 */
var M = require('./math');
var T = require('./i18n');
var S = require('./save');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Soldier = require('./soldier');
var Audio = require('./audio');

var READY = 2, ORDER = ['find', 'track', 'peek'], _reach = [];

/** time: seconds; marks: what the three cranes ask for */
var DRILLS = {
  find: { icon: 'sound', time: 40, marks: [3, 6, 9], name: ['寻声', 'Listen'], unit: ['找到', 'Found'],
    how: ['朝白弧转身，找到纸人，射一箭。', 'Turn to the white strokes, find the paper figure, hit it once.'], what: ['找到对手', 'Finding your rival'] },
  track: { icon: 'eye', time: 30, marks: [30, 60, 100], name: ['随影', 'Follow'], unit: ['命中', 'Hits'],
    how: ['纸人来回走。准星跟住它，一直射。', 'The figure paces to and fro. Keep your sights on it and shoot.'], what: ['跟住移动的人', 'Following a moving rival'] },
  peek: { icon: 'wall', time: 45, marks: [4, 10, 18], name: ['隐射', 'Step and shoot'], unit: ['得分', 'Score'],
    how: ['折一个纸弓手得一分，挨一箭扣一分。弓弦亮起就横移。', 'One point for every archer you fold, one less for every dart you take. Step aside when his bow lights up.'], what: ['打一下就躲', 'Hitting without being hit'] }
};

function Yard(match, id) {
  this.m = match; this.id = DRILLS[id] ? id : 'find'; this.d = DRILLS[this.id];
  this.clock = 0; this.score = 0; this.folds = 0; this.hurts = 0; this.shots = 0; this.hits = 0; this.soundT = 0; this.goneT = 0;
  this.foe = null; this.end = null; this.next = ''; this.spot = null; this.dir = 1; this.turnT = 0;
}

/** From the constructor of the match, when everything else exists. */
Yard.prototype.begin = function () {
  var m = this.m, p = m.player, a;
  p.arm(0, 'pulsar', p.finishes.pulsar || 'stock'); m.view.reset(p);
  a = this.foe = new Actor({ id: 1, name: T('Paper soldier'), team: 'b', rating: 0, courier: p.courier === 'hart' ? 'ibis' : 'hart', palette: 'glacier',
    loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' }, finishes: {}, maxHp: 100 });
  a.view = new ActorView(a); a.ai = true; a.title = ''; a.folded = true;
  new Soldier(a, m);
  a.bot.archer = this.id === 'peek';
  if (this.id !== 'peek') a.bot.update = function () {};               // it goes where the exercise wants it
  m.actors.push(a); m.teams.b.push(a);
  m.introLen = 0.05; m.vsLen = 0;
  m.craneT = 1e9;
};

/** (Again) to the start: a countdown, then the clock runs. */
Yard.prototype.arrive = function (id) {
  var m = this.m, p = m.player, sp = m.world.spawns.a[0], n;
  if (id) { this.id = id; this.d = DRILLS[id]; this.foe.bot.archer = id === 'peek'; this.foe.bot.update = id === 'peek' ? Soldier.prototype.update : function () {}; }
  this.clock = this.d.time; this.score = this.folds = this.hurts = this.shots = this.hits = 0; this.end = null; this.goneT = 0; this.soundT = 0.6; this.spot = null;
  m.shots.clear(); m._clearPerks(); m.props.reset(); m.feed.length = 0;
  p.reset(sp.x, sp.y, sp.z, sp.yaw); m._hush(p);
  if (this.id === 'track' && (n = this._stage())) p.reset(n.px, n.py, n.pz, n.yaw);
  m.phase = 'countdown'; m.phaseT = READY; m.lastBeep = -1; m.round = 1;
  m.roundTime = 999; m.roundWinner = m.byTime = m.matchWinner = null; m.killer = m.specTarget = null; m.timeScale = 1; m.slowT = 0;
  m.view.reset(p);
  m.crane = m.shard = null; m.craneT = 1e9; m.endOmen(true);
  m.hud.onRoundStart(); m.ears.round();
  this.foe.alive = false; this.foe.goneT = -9;
  this._place();
  m._level();
};

Yard.prototype.go = function () {};

/* ------------------------------------------------------------------ places */

/** An open stretch: somewhere to stand, and a line across the view, ten metres off, all of which can be seen from there. */
Yard.prototype._stage = function () {
  var nav = this.m.nav, w = this.m.world, i, j, a, b, dx, dz, d, ok, x, z, best = null;
  for (i = 0; i < 900 && !best; i++) {
    a = Math.floor(Math.random() * nav.px.length); b = Math.floor(Math.random() * nav.px.length);
    dx = nav.px[b] - nav.px[a]; dz = nav.pz[b] - nav.pz[a]; d = Math.sqrt(dx * dx + dz * dz);
    if (d < 9 || d > 12 || !nav.open[a] || !nav.open[b] || nav.wet[a] > 0.15 || nav.wet[b] > 0.15 || Math.abs(nav.py[a] - nav.py[b]) > 0.4) continue;
    dx /= d; dz /= d;
    for (ok = true, j = -3; j <= 3 && ok; j++) {
      x = nav.px[b] - dz * j * 1.1; z = nav.pz[b] + dx * j * 1.1;
      ok = w.free(x, z, 0.45, nav.py[b] + 0.3, nav.py[b] + 1.8) && Math.abs(w.support(x, z, 0.3, nav.py[b] + 0.4) - nav.py[b]) < 0.12 &&
        w.clear(nav.px[a], nav.py[a] + 1.6, nav.pz[a], x, nav.py[b] + 0.5, z) && w.clear(nav.px[a], nav.py[a] + 1.6, nav.pz[a], x, nav.py[b] + 1.5, z);
    }
    if (ok) best = { px: nav.px[a], py: nav.py[a], pz: nav.pz[a], yaw: M.yawTo(dx, dz), x: nav.px[b], y: nav.py[b], z: nav.pz[b], ax: -dz, az: dx };
  }
  return (this.spot = best);
};

/** Where the next figure rises: out of sight for the first exercise, some way off for the third. */
Yard.prototype._place = function () {
  var m = this.m, nav = m.nav, p = m.player, a = this.foe, w = m.world, s = this.spot, best = -1, bs = -1e9, i, n, d, k, seen;
  if (this.id === 'track' && s) { a.maxHp = 1e6; a.reset(s.x, s.y, s.z, s.yaw + Math.PI); }
  else {
    nav.reach(nav.nearest(p.x, p.y, p.z), 24, _reach);
    for (i = 0; i < 60 && _reach.length; i++) {
      n = _reach[Math.floor(Math.random() * _reach.length)]; d = M.len(nav.px[n] - p.x, 0, nav.pz[n] - p.z);
      if (d < 7 || d > 17 || nav.wet[n] > 0.15 || !nav.open[n]) continue;
      seen = w.clear(p.x, p.eyeY(), p.z, nav.px[n], nav.py[n] + 1.4, nav.pz[n]) && Math.abs(M.angleDiff(p.yaw, M.yawTo(nav.px[n] - p.x, nav.pz[n] - p.z))) < 0.8;
      k = -Math.abs(d - 11) * 0.3 + Math.random() * 3 + (this.id === 'find' ? (seen ? -12 : 0) : (seen ? 5 : 0));
      if (k > bs) { bs = k; best = n; }
    }
    if (best < 0) best = nav.nearest(w.spawns.b[0].x, w.spawns.b[0].y, w.spawns.b[0].z);
    a.maxHp = this.id === 'find' ? 1 : 40;
    a.reset(nav.px[best], nav.py[best], nav.pz[best], M.yawTo(p.x - nav.px[best], p.z - nav.pz[best]));
  }
  a.hp = a.maxHp; a.slot = 1; a.bot.reset(); m._hush(a);
  this.turnT = 0.8; this.soundT = Math.min(this.soundT, 0.7);
  Audio.play3d(Audio.has && Audio.has('paper_soldier_rise') ? 'paper_soldier_rise' : 'echo_make', a.x, a.y + 1, a.z, 1, 1);
};

/* ------------------------------------------------------------- every frame */

Yard.prototype.update = function (dt, rawDt) {
  var m = this.m, p = m.player, a = this.foe, s = this.spot, t;
  if (m.phase === 'camp') { m.phaseT += rawDt; if (this.next) { t = this.next; this.next = ''; this.arrive(t); } return; }
  if (m.phase !== 'live') return;
  t = Math.ceil(this.clock); this.clock -= dt;
  if (this.clock < 5 && Math.ceil(this.clock) !== t && this.clock > 0) Audio.play('count', 0.4, 1.12);
  if (this.clock <= 0) { this.finish(); return; }
  if (p.hp < p.maxHp && p.lastHurtT > 1) p.hp = Math.min(p.maxHp, p.hp + 60 * dt);
  if (!a.alive) { if ((this.goneT += dt) > 0.45) { this.goneT = 0; this._place(); } return; }
  if (this.id === 'find') {
    this.soundT -= dt;
    a.yaw = M.yawTo(p.x - a.x, p.z - a.z);
    if (this.soundT <= 0) {                                                       // it treads on the spot
      this.soundT = 1.5;
      Audio.play3d(Audio.has && Audio.has('paper_soldier_step') ? 'paper_soldier_step' : 'robe', a.x, a.y, a.z, 1.4, M.rand(0.93, 1.07));
      m.ears.hear(a, 'step', 40);
    }
  } else if (this.id === 'track' && s) {
    this.turnT -= dt;
    t = (a.x - s.x) * s.ax + (a.z - s.z) * s.az;
    if (this.turnT <= 0 || t * this.dir > 2.7) { this.dir = t > 1.8 ? -1 : (t < -1.8 ? 1 : -this.dir); this.turnT = M.rand(0.8, 1.9); }
    a.input.mx = s.ax * this.dir * 0.62 + (s.x - a.x + s.ax * t) * 0.6; a.input.mz = s.az * this.dir * 0.62 + (s.z - a.z + s.az * t) * 0.6;
    a.yaw = M.yawTo(p.x - a.x, p.z - a.z); a.hp = a.maxHp;
  }
};

/** Everything the player hits here is a figure of paper; what it did before it fell counts, not its defeat. */
Yard.prototype.hit = function () { this.hits++; if (this.id === 'track') this.score++; };
Yard.prototype.shot = function () { this.shots++; };
Yard.prototype.hurt = function () { this.hurts++; if (this.id === 'peek') this.score = Math.max(0, this.score - 1); };
/** The player himself never falls in the yard. */
Yard.prototype.spare = function (o) { if (o !== this.m.player) return false; o.hp = 1; return true; };
Yard.prototype.folded = function (o) { if (o === this.foe) { this.folds++; this.goneT = 0; if (this.id !== 'track') this.score++; } };

/** The time is up: the board with what it was worth. A new exercise begins from there at once, without loading anything. */
Yard.prototype.finish = function () {
  var m = this.m;
  this.clock = 0;
  this.end = S.bookYard(this.id, this.score, Yard.count(this.score, this.d.marks));
  this.ups = (this.ups || []).concat(this.end.ups);
  m.phase = 'camp'; m.phaseT = 0; m.shots.clear();
  m.hud.releaseAll(); if (m.hud.yardDone) m.hud.yardDone();
  Audio.play(this.end.fresh || this.end.score > this.end.was ? 'round_win' : 'round_lose', 0.5);
  require('./platform').exitPointerLock();
};

Yard.prototype.result = function () { return { id: this.id, ups: this.ups || [], to: this.to || '' }; };

/** How many of the three marks a score is worth. */
Yard.count = function (score, marks) { var n = 0; while (n < 3 && score >= marks[n]) n++; return n; };
/** Which exercise comes after this one. */
Yard.after = function (id) { return ORDER[(ORDER.indexOf(id) + 1) % ORDER.length]; };
Yard.DRILLS = DRILLS; Yard.ORDER = ORDER;

module.exports = Yard;
