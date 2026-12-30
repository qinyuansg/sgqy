'use strict';
/**
 * Leads a match through the stages of the Crossing. The run itself (crossing.js) knows roads, cards and numbers; this puts
 * people on the court, watches the task of the stage and says when it is done. A match lasts one act, three stages in one
 * court; for the next court the game loads a new one with the same run.
 *
 * Phases of the match: intro (a title) -> camp (cards, roads: hud_run.js) -> countdown -> live -> roundEnd -> camp ...
 */
var M = require('./math');
var D = require('./data');
var C = require('./crossing');
var F = require('./folds');
var T = require('./i18n');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Bot = require('./bot');
var Soldier = require('./soldier');
var Audio = require('./audio');
var S = require('./save');
var P = require('./platform');

var READY = 1.25;                                      // countdown in seconds
var LAMP_R = 4.2;                                      // metres around the lamp of a vigil that count
var _reach = [];

function snd(name, vol, rate, other) { if (!Audio.has || Audio.has(name)) Audio.play(name, vol, rate || 1); else if (other) Audio.play(other, vol, rate || 1); }
function at(name, a, vol, rate, other) { if (Audio.has && !Audio.has(name)) name = other; if (name) Audio.play3d(name, a.x, a.y + 1, a.z, vol, rate || 1); }

function Trek(match, run) {
  this.m = match; this.run = run;
  this.host = []; this.lamp = null; this.boss = null;
  this.turns = 0; this.clock = 0; this.got = 0; this.theirs = 0; this.left = 0; this.fallen = 0;
  this.chapter = 1; this.spec = null; this.camT = Math.random() * 40; this.fresh = '';
  this.mark = null; this.next = false; this.ids = 1;
  this.paper = 0;                                      // soldiers of paper the player has folded in this court
  this.medals = 0;                                     // points for medals in stages that are over
  this.dawnT = 0;                                      // the Morning Bell still rings in the ears of whoever rises
}

/** From the constructor of the match, when everything else exists. */
Trek.prototype.begin = function () {
  if (this.m.fx.ready) this.m.fx.ready(this.m.r);
  var p = this.m.player, run = this.run;
  this._equip();
  this.m.endow(p, run.lv, D.MAX_HP + run.tea);
  p.hp = run.hp > 0 ? Math.min(p.maxHp, run.hp) : p.maxHp;
  this.m.introLen = run.stage === 1 && run.gift ? 3.4 : 2.6;
};

/** Borrowed weapons go into the hands, with the mark of the fold on them. */
Trek.prototype._equip = function () {
  var p = this.m.player, run = this.run, i, slot, id;
  for (i = 0; i < 3; i++) {
    slot = D.SLOTS[i]; id = run.arms[slot];
    if (id && p.slots[i].id !== id) { p.arm(i, id, (S.d && S.d.equipFinish && S.d.finishes[S.d.equipFinish[id]]) ? S.d.equipFinish[id] : 'stock'); this.m.view.reset(p); }
  }
  this.boost = {};
  for (slot in run.arms) this.boost[run.arms[slot]] = 1.18;
};

/* ------------------------------------------------------------------ stages */

/** The title is over: cards, a fork, or straight into the fight. */
Trek.prototype.arrive = function () { if (this.run.step === 'fight') this.fight(); else this.camp(); };

Trek.prototype.save = function () { if (S.keepRun) S.keepRun(this.run); };

/** The quiet between two stages. */
Trek.prototype.camp = function () {
  var m = this.m;
  m.phase = 'camp'; m.phaseT = 0;
  m.timeScale = 1; m.slowT = 0;
  this._sweep();
  m.endOmen(true);
  m.shots.clear(); m._clearPerks();
  m._hush(m.player);
  this.run.begun = 0;
  this.save();
  if (m.settings.motion === false) this.camT = 3;
  Audio.music('road'); Audio.setIntensity(0);
  P.exitPointerLock();
  m.hud.releaseAll();
  if (m.hud.camp) m.hud.camp();
};

/** Everybody of the other side leaves the court. */
Trek.prototype._sweep = function () {
  var m = this.m, i;
  for (i = 1; i < m.actors.length; i++) { m._hush(m.actors[i]); m.actors[i].alive = false; }
  m.actors.length = 1; m.teams.b.length = 0;
  this.host.length = 0; this.boss = null; this.lamp = null; this.turns = 0;
  if (m.fx.douse) m.fx.douse();
};

/** Card i of the offer. Returns false if there is none. */
Trek.prototype.take = function (i) {
  var run = this.run, p = this.m.player, c = C.take(run, i), was;
  if (!c) return false;
  if (c.arm) this._equip();
  was = p.maxHp;
  this.m.endow(p, run.lv, D.MAX_HP + run.tea);
  p.hp = Math.min(p.maxHp, run.hp);
  void was;
  if (c.id && S.sawFold) S.sawFold(c.id);
  this.save();
  if (run.step === 'fight') this._on();
  return true;
};

/** Road i. */
Trek.prototype.choose = function (i) {
  if (!C.choose(this.run, i)) return false;
  this._on();
  return true;
};

/** On to the next stage; to another court through the loading picture. */
Trek.prototype._on = function () {
  this.save();
  if (C.mapOf(this.run) !== this.m.mapId) { this.next = true; this.m.finish(false); } else this.fight();
};

/** The stage the run stands at begins. */
Trek.prototype.fight = function () {
  var m = this.m, run = this.run, p = m.player, w = m.world, flip = run.stage % 2 === 0, sp = w.spawns[flip ? 'b' : 'a'][0], spec, i, a;
  this._sweep();
  this.spec = spec = C.foes(run);
  this.kind = run.at.kind;
  this.clock = 0; this.got = this.theirs = this.fallen = 0; this.chapter = 1; this.riseT = 0; this.backT = 0; this.held = 0; this.over = 0;
  m.round = run.stage;
  m.shots.clear(); m._clearPerks(); m.props.reset();
  m.endow(p, run.lv, D.MAX_HP + run.tea);              // tea on the road may have raised the limit
  p.reset(sp.x, sp.y, sp.z, sp.yaw); m._hush(p);
  // whoever left in the middle of a stage begins it again, a little worn
  if (run.begun === run.stage) run.hp = Math.max(1, Math.round((run.hp > 0 ? run.hp : p.maxHp) * 0.75));
  run.begun = run.stage;
  this.save();
  p.hp = Math.min(p.maxHp, run.hp > 0 ? run.hp : p.maxHp);
  m._freshPerk(p);
  p.damagedThisRound = false;
  this.mark = { kills: p.stats.kills, heads: p.stats.headshots, hurt: 0, medal: m.medalXp };
  this.wall = flip ? 'a' : 'b';
  for (i = 0; i < spec.list.length; i++) {
    a = this._enlist(spec.list[i]);
    sp = w.spawns[this.wall][i % w.spawns[this.wall].length];
    a.reset(sp.x, sp.y, sp.z, sp.yaw); a.bot.reset(); m._freshPerk(a);
    if (spec.list[i].type === 'warden' || spec.list[i].type === 'elite') this.boss = a;
  }
  this.left = spec.host && this.kind !== 'warden' ? (spec.host.endless ? 1e9 : spec.host.n) : 0;
  this.total = this.left;
  if (this.kind === 'vigil') this._lamp();
  m.mut.crane = this.kind === 'flock' ? 2.2 : 0;
  m.phase = 'countdown'; m.phaseT = READY; m.lastBeep = -1;
  m.roundTime = 999; m.roundWinner = m.byTime = null; m.killer = m.specTarget = null; m.timeScale = 1; m.slowT = 0;
  m.view.reset(p);
  m._roundEvents();
  m.craneT = this.kind === 'flock' ? 1.2 : (this.kind === 'host' || this.kind === 'vigil' || run.stage === 1 ? 1e9 : M.rand(5, 11));
  m.endOmen(true);
  if (run.at.omen) m.callOmen(run.at.omen, 0);
  Audio.music(this.kind === 'warden' ? 'boss' : 'battle');
  if (this.kind === 'warden') { snd('warden_enter', 0.9); if (Audio.sting) Audio.sting('warden'); }
  m.hud.onRoundStart();
  if (m.hud.stage) m.hud.stage();
};

/** The countdown is over. The Morning Bell rings for whoever has learnt it. */
Trek.prototype.go = function () {
  var m = this.m, p = m.player, lv = this.run.lv.dawn, i;
  this.dawnT = lv ? 5 : 0;
  if (!lv) return;
  m.reveal('a', 5);
  for (i = 1; i < m.actors.length; i++) if (m.actors[i].alive) m.stagger(m.actors[i], F.val('dawn', lv), p);
  if (m.fx.toll) m.fx.toll(p.x, p.y, p.z, 14);
  snd('toll_small', 0.9, 0.9, 'soul_bell');
};

/** A new rival of the kind spec; his place is given to him later. */
Trek.prototype._enlist = function (spec) {
  var m = this.m, them = m.player.courier === 'hart' ? 'ibis' : 'hart', fin = {}, a;
  if (spec.warden) { fin[spec.loadout.primary] = 'warden'; fin[spec.loadout.melee] = 'warden'; }
  a = new Actor({ id: this.ids++, name: T(spec.name), team: 'b', rating: 0, courier: them, palette: spec.palette, loadout: spec.loadout, finishes: fin, maxHp: spec.maxHp, hitK: spec.hitK, pace: spec.pace, warden: spec.warden });
  a.view = new ActorView(a); a.ai = true; a.title = spec.title;
  new Bot(a, m, spec.skill);
  if (spec.lv) m.endow(a, spec.lv, spec.maxHp);
  m.actors.push(a); m.teams.b.push(a);
  return a;
};

/* ------------------------------------------------------------- paper host */

/** One more soldier rises, if there is room. Returns true if one did. */
Trek.prototype._rise = function (h) {
  var m = this.m, i, a = null, n, nav = m.nav, bow;
  for (i = 0; i < this.host.length; i++) if (!this.host[i].alive && m.time - this.host[i].goneT > 0.5) { a = this.host[i]; break; }
  if (!a) {
    if (this.host.length >= h.atOnce) return false;
    a = new Actor({ id: this.ids++, name: T('Paper soldier'), team: 'b', rating: 0, courier: this.host.length % 2 ? 'ibis' : 'hart', palette: 'glacier', loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' }, finishes: {}, maxHp: h.hp, hitK: h.hitK, pace: h.pace });
    a.view = new ActorView(a); a.ai = true; a.title = ''; a.folded = true;
    new Soldier(a, m);
    m.actors.push(a); m.teams.b.push(a); this.host.push(a);
  }
  n = this._ground();
  if (n < 0) { a.alive = false; a.goneT = m.time; return false; }
  bow = Math.random() < h.bows && this.fallen > 1;
  if (bow) for (i = 0; i < this.host.length; i++) if (this.host[i] !== a && this.host[i].alive && this.host[i].bot.archer) bow = false;
  a.pace0 = h.pace * (bow ? 0.85 : 1) * M.rand(0.94, 1.05); a.hitK = h.hitK * (bow ? 1.25 : 1);
  a.reset(nav.px[n], nav.py[n], nav.pz[n], M.yawTo(m.player.x - nav.px[n], m.player.z - nav.pz[n]));
  a.slot = bow ? 1 : 2;
  a.bot.reset(); a.bot.archer = bow;
  m._hush(a);
  if (this.dawnT > this.clock) { a.markT = Math.max(a.markT, this.dawnT - this.clock); m.stagger(a, F.val('dawn', this.run.lv.dawn), m.player); }
  at('paper_soldier_rise', a, 1, M.rand(0.94, 1.08), 'echo_make');
  return true;
};

/** A place on the floor for a soldier: some way off, better out of sight, never behind one's back at arm's length. */
Trek.prototype._ground = function () {
  var m = this.m, nav = m.nav, p = m.player, best = -1, bs = -1e9, i, n, d, s, o, sp = m.world.spawns[this.wall || 'b'][0];
  nav.reach(nav.nearest(p.x, p.y, p.z), 26, _reach);
  for (i = 0; i < 28; i++) {
    if (i === 14) { if (best >= 0) break; nav.reach(nav.nearest(sp.x, sp.y, sp.z), 40, _reach); }        // he stands in the stream or on a ledge: then from the far side
    if (!_reach.length) continue;
    n = _reach[Math.floor(Math.random() * _reach.length)];
    d = M.len(nav.px[n] - p.x, 0, nav.pz[n] - p.z);
    if (d < 7 || nav.wet[n] > 0.15 || !nav.open[n]) continue;
    s = -Math.abs(d - 11) * 0.5 + Math.random() * 3;
    if (Math.abs(M.angleDiff(p.yaw, M.yawTo(nav.px[n] - p.x, nav.pz[n] - p.z))) > 1.7 && d < 10) s -= 4;
    for (o = 0; o < this.host.length; o++) if (this.host[o].alive && M.len(this.host[o].x - nav.px[n], 0, this.host[o].z - nav.pz[n]) < 2.5) s -= 5;
    if (s > bs) { bs = s; best = n; }
  }
  return best;
};

/** The lamp of a vigil stands near one of the places where cranes settle, on level ground. */
Trek.prototype._lamp = function () {
  var m = this.m, w = m.world, l = w.perches[this.run.stage % w.perches.length], n = m.nav.nearest(l[0], l[1], l[2]);
  this.lamp = { x: m.nav.px[n], y: m.nav.py[n], z: m.nav.pz[n], r: LAMP_R, t: 0, need: this.spec.need, on: false };
};

/* ------------------------------------------------------------- every frame */

/** Real time in the camp, game time in a fight. */
Trek.prototype.update = function (dt, rawDt) {
  var m = this.m, p = m.player, h = this.spec && this.spec.host, up, l, b, i;
  if (m.phase === 'camp') { this.camT += rawDt; m.phaseT += rawDt; return; }
  if (m.phase !== 'live') return;
  this.clock += dt;
  if (this.kind === 'warden') this._warden(dt);
  else if (h) {
    for (up = i = 0; i < this.host.length; i++) if (this.host[i].alive) up++;
    this.riseT -= dt;
    if (this.riseT <= 0 && up < h.atOnce && (this.left > 0)) {
      this.riseT = up < 2 ? 0.5 : 1.15;
      if (this._rise(h)) this.left--;
    }
  }
  if ((l = this.lamp)) {
    l.on = p.alive && M.len(p.x - l.x, 0, p.z - l.z) < l.r && Math.abs(p.y - l.y) < 1.6;
    l.t = M.clamp(l.t + (l.on ? dt : -dt * 0.35), 0, l.need);
    for (i = 0; i < m.actors.length; i++) this._round(m.actors[i], l);
    if (m.fx.lamp) m.fx.lamp(l, dt);
    if (l.t >= l.need) this.win();
  }
  if (this.backT > 0 && (this.backT -= dt) <= 0) {
    // the rival of a crane chase comes back from the far side
    b = m.teams.b[0]; l = m.world.spawns[this.wall];
    i = M.len(l[0].x - p.x, 0, l[0].z - p.z) > 9 ? l[0] : m.world.spawns[this.wall === 'a' ? 'b' : 'a'][0];
    b.reset(i.x, i.y, i.z, i.yaw); b.bot.reset(); m._freshPerk(b);
  }
};

/** Nobody walks through the stand of the lamp. */
Trek.prototype._round = function (a, l) {
  var x = a.x - l.x, z = a.z - l.z, d = Math.sqrt(x * x + z * z), r = 0.66;
  if (!a.alive || d >= r || d < 0.001 || a.y > l.y + 1.05 || a.y < l.y - 1.5) return;
  a.x = l.x + x / d * r; a.z = l.z + z / d * r;
};

/** A warden fights in chapters: at each he takes a breath nobody can disturb, throws one back and calls for something. */
Trek.prototype._warden = function (dt) {
  var b = this.boss, spec = this.spec, n = spec.chapters, m = this.m, h = spec.host;
  if (!b || !b.alive) return;
  if (this.chapter < n && b.hp <= b.maxHp * (n - this.chapter) / n) this._turnPage(b, m, spec, n, h);
  if (h && this.left > 0 && (this.riseT -= dt) <= 0) { this.riseT = 0.9; if (this._rise(h)) this.left--; }
};

Trek.prototype._turnPage = function (b, m, spec, n, h) {
  var p = m.player, dx, dz, d;
  this.chapter++;
  b.hp = Math.max(b.hp, Math.round(b.maxHp * (n - this.chapter + 1) / n) - 1);
  b.guardT = 1.5; b.stun = 0; b.burnT = 0; b.silt = 0; b.siltT = 0;
  b.bot.setSkill(Math.min(0.95, b.bot.skill + 0.07));
  m._pacePerk(b);
  if (m.fx.toll) m.fx.toll(b.x, b.y, b.z, 7);
  m.shake(b.x, b.y, b.z, 0.8);
  snd('warden_enter', 0.8, 1.05, 'soul_bell');
  if (Audio.sting) Audio.sting('warden');
  dx = p.x - b.x; dz = p.z - b.z; d = M.len(dx, 0, dz) || 1;
  if (d < 6) p.shove(dx / d * 330, 120, dz / d * 330);
  m.slow(0.35, 0.45);
  if (h) { this.left += h.n; this.riseT = 0.6; }
  if (spec.sky && !m.omen.id) m.callOmen(spec.sky, 0);
  if (m.hud.chapter) m.hud.chapter(this.chapter, n);
};

/* --------------------------------------------------------------- outcomes */

/** Somebody would be folded now. Returns true if that does not happen: the player refolds, a warden turns the page. */
Trek.prototype.spare = function (o, attacker, info) {
  var m = this.m, run = this.run, i, e, dx, dz, d;
  if (o === this.boss && this.kind === 'warden' && this.chapter < this.spec.chapters) { this._turnPage(o, m, this.spec, this.spec.chapters, this.spec.host); return true; }
  if (o !== m.player || run.refolds < 1) return false;
  run.refolds--; run.spent++;
  o.hp = Math.round(o.maxHp * 0.6); o.guardT = 1.8; o.burnT = 0; o.silt = 0; o.siltT = 0; o.stun = 0;
  o.healLeft = 0;
  m._pacePerk(o);
  m._paper(o.x, o.y, o.z, 0, 0, 40);
  if (m.fx.toll) m.fx.toll(o.x, o.y, o.z, 6);
  for (i = 1; i < m.actors.length; i++) {
    e = m.actors[i];
    if (!e.alive) continue;
    dx = e.x - o.x; dz = e.z - o.z; d = M.len(dx, 0, dz) || 1;
    if (d < 6) { e.shove(dx / d * 260, 90, dz / d * 260); m.stagger(e, 1.2, null); }
  }
  snd('refold', 0.95, 1, 'echo_swap');
  m.buzz('heavy');
  m.slow(0.3, 0.6);
  m.hud.flash(0xf6ecd6, 0.45);
  if (m.hud.refolded) m.hud.refolded(run.refolds);
  this.save();
  return true;
};

/** Somebody has been folded. */
Trek.prototype.folded = function (o, by) {
  var m = this.m;
  if (o.folded) { this.fallen++; if (by === m.player) this.paper++; o.goneT = m.time; o.bot.drop(); }
  else if (this.kind === 'flock' && o !== m.player && this.theirs < 3) this.backT = 3.5;
};

/** A golden crane was caught. */
Trek.prototype.crane = function (a) {
  var m = this.m;
  if (this.kind !== 'flock') return;
  if (a === m.player) { this.got++; if (this.got >= this.spec.need) this.win(); }
  else if (++this.theirs >= 3) { m.mut.crane = 0; m.craneT = 1e9; a.overT = 999; if (m.hud.lostCranes) m.hud.lostCranes(); }
};

/** After every defeat: is the stage over? */
Trek.prototype.check = function () {
  var m = this.m, i, up = 0;
  if (m.phase !== 'live' || m.hold) return;
  if (!m.player.alive) { this.lose(); return; }
  if (this.kind === 'warden' || this.kind === 'elite') { if (!this.boss.alive) this.win(); return; }
  if (this.kind === 'vigil') return;
  if (this.kind === 'flock') { if (this.theirs >= 3 && !m.teams.b[0].alive) this.win(); return; }
  if (this.kind === 'host') { if (this.fallen >= this.total) this.win(); return; }
  for (i = 0; i < m.teams.b.length; i++) if (m.teams.b[i].alive) up++;
  if (!up) this.win();
};

Trek.prototype._sum = function () {
  var m = this.m, p = m.player, k = this.mark;
  this.medals += Math.max(0, m.medalXp - k.medal);
  return { hp: p.hp, time: this.clock, kills: p.stats.kills - k.kills, heads: p.stats.headshots - k.heads, clean: !p.damagedThisRound, hurt: 0, medals: Math.min(400, m.medalXp - k.medal) };
};

Trek.prototype.win = function () {
  var m = this.m, i, a;
  if (m.phase !== 'live') return;
  // what is left of the host falls apart with its master
  for (i = 0; i < this.host.length; i++) {
    a = this.host[i];
    if (a.alive) { a.alive = false; a.goneT = m.time; a.bot.drop(); m._paper(a.x, a.y, a.z, 0, 0, 14); m.fx.fold(a.x, a.y + 0.9, a.z, 0, 0, 10); }
  }
  for (i = 1; i < m.actors.length; i++) if (m.actors[i].alive) { m.actors[i].alive = false; m._paper(m.actors[i].x, m.actors[i].y, m.actors[i].z, 0, 0, 20); }
  if (!m.player.damagedThisRound) { m.medal('flawless'); m.flawless++; }
  m.phase = 'roundEnd'; m.phaseT = this.kind === 'warden' ? 2.4 : 1.5; m.roundWinner = 'a';
  m.slow(this.kind === 'warden' ? 0.18 : 0.25, this.kind === 'warden' ? 1.1 : 0.65);
  m.endOmen(false);
  this.won = true;
  snd(this.kind === 'warden' ? 'victory' : 'round_win', 0.8);
  if (Audio.sting) Audio.sting(this.kind === 'warden' ? 'win' : 'round');
  this.sum = this._sum();
  C.clear(this.run, this.sum); this.save();            // at once: from here on nothing can take the stage away again
  if (m.hud.cleared) m.hud.cleared(this.sum);
};

Trek.prototype.lose = function () {
  var m = this.m;
  m.phase = 'roundEnd'; m.phaseT = 3; m.roundWinner = 'b'; m.matchWinner = 'b';
  m.slow(0.25, 1);
  this.won = false; this.sum = this._sum();
  C.fall(this.run, this.sum); this.save();
  if (Audio.sting) Audio.sting('lose');
  if (m.hud.fallenHere) m.hud.fallenHere();
};

/** The player ends the run from the pause menu. What has been won stays won. */
Trek.prototype.giveUp = function () {
  var fighting = this.run.step === 'fight';
  if (this.run.step === 'end') { this.m.matchWinner = this.run.won ? 'a' : 'b'; this.m.finish(false); return; }        // decided already
  this.won = false; this.m.matchWinner = 'b';
  C.fall(this.run, fighting ? this._sum() : { kills: 0, heads: 0, time: 0, medals: 0 });
  this.save();
  this.m.finish(false);
};

/** The moment after a stage is over. */
Trek.prototype.after = function () {
  var m = this.m, run = this.run;
  if (!this.won) { m.finish(false); return; }
  if (run.step === 'end') { m.matchWinner = 'a'; m._startVictory(); return; }
  this.camp();
};

/** Camera of the camp: one of the flights over the court, very slowly, there and back. */
Trek.prototype.camera = function (cam) {
  var w = this.m.world, n = w.shots.length, s, k, e;
  if (!n) return;
  s = w.shots[(this.run.stage + (this.run.step === 'road' ? 1 : 0)) % n]; k = 0.5 - 0.5 * Math.cos(this.camT * 0.06); e = M.lerp(0.12, 0.88, k);
  cam.pos[0] = M.lerp(s.p0[0], s.p1[0], e); cam.pos[1] = M.lerp(s.p0[1], s.p1[1], e); cam.pos[2] = M.lerp(s.p0[2], s.p1[2], e);
  cam.roll = 0; cam.fovY = 50 * M.DEG;
  cam.lookAt(M.lerp(s.t0[0], s.t1[0], e), M.lerp(s.t0[1], s.t1[1], e), M.lerp(s.t0[2], s.t1[2], e));
};

/** What the game needs to go on: the result of this match. */
Trek.prototype.result = function (quit) {
  var run = this.run;
  return { run: run, next: this.next, saved: !!quit && run.step !== 'end', over: run.step === 'end', won: run.won, paper: this.paper, medals: this.medals };
};

/** How much is left of the task of this stage: { n, of } or null, for the line at the top of the screen. */
Trek.prototype.task = function () {
  if (this.kind === 'host') return { n: this.fallen, of: this.total };
  if (this.kind === 'flock') return { n: this.got, of: 3, them: this.theirs };
  if (this.kind === 'vigil' && this.lamp) return { n: Math.floor(this.lamp.t), of: this.lamp.need, on: this.lamp.on };
  return null;
};

Trek.F = F;
module.exports = Trek;
