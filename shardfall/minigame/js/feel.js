'use strict';
/**
 * How a hit feels, and how a fight stands. Mixed into Match.
 *
 * A blow that lands is answered in the same moment by everything the phone has: time holds its breath for two or three pictures
 * (freeze), the lens closes in and tilts a hair (view.strike), the marker snaps shut, a dry sound in the ear, a tap in the hand,
 * and a second, lighter tap when somebody is folded. How strong each of them is depends on one number, the weight of the blow,
 * so that a mask, a hammer and the tenth dart of a volley never feel alike.
 *
 * The other half listens: heat (how much is going on), dread (how badly it stands), hush (nothing has happened for long, or
 * something is about to), edge (one stroke decides), dark (the sun is gone). The director of the music makes a score of it.
 */
var M = require('./math');
var Audio = require('./audio');
var P = require('./platform');

var HOLD = 0.05;                                                // how fast time runs while it holds its breath
var REST = 0.14;                                                // s between two holds that no folding asked for
var c01 = M.clamp01;

module.exports = function (Match) {

  Match.prototype._initFeel = function () {
    this.holdT = 0; this.holdRest = 0; this.tapT = 0;
    this.heat = 0; this.lullT = 0;                               // what has happened lately; seconds without a shot
    this.pulseT = 0;                                             // s until the next beat of the heart
    this.mood = { heat: 0, dread: 0, hush: 0, edge: 0, dark: 0 };
  };

  /** Time holds its breath for t seconds of the clock on the wall. */
  Match.prototype.freeze = function (t, sure) {
    if (!sure && this.holdRest > 0) return;
    this.holdT = Math.max(this.holdT, t); this.holdRest = REST;
  };

  /** Real time that has passed -> how fast the game may run now. */
  Match.prototype._breath = function (rawDt) {
    if (this.holdRest > 0) this.holdRest -= rawDt;
    if (this.tapT > 0 && (this.tapT -= rawDt) <= 0 && this.settings.haptics) P.vibrate('light');
    if (this.holdT <= 0 || !(rawDt > 0)) return 1;
    var held = Math.min(this.holdT, rawDt);
    this.holdT -= rawDt;
    return 1 - (1 - HOLD) * held / rawDt;                        // a long picture is held only in part, so that a slow phone does not stand longer
  };

  /** What a hit sounds and feels like for whoever dealt it. */
  Match.prototype._landed = function (target, attacker, amount, head, info) {
    if (!info.splash && attacker !== this.player) Audio.play3d('flesh', info.x, info.y, info.z, 0.8, M.rand(0.93, 1.07));
    this.heat += amount / 220;
    if (attacker !== this.player || target === attacker) return;
    var over = target.hp <= 0, kind = info.def ? info.def.kind : '', w;
    // the weight of the blow, 0..1
    w = c01(amount / 95) * 0.7 + (head ? 0.3 : 0) + (kind === 'melee' ? 0.25 : 0);
    if (info.soft) w *= 0.35;
    this.hud.hitMarker(head, over, amount);
    Audio.play(head ? 'hit_mask' : 'hit_body', head ? 0.75 + 0.35 * w : M.clamp(amount / 50, 0.3, 1.2) * (info.soft ? 0.5 : 1), M.rand(0.96, 1.05) - 0.06 * w);
    this.view.strike(over ? 1 : 0.16 + 0.6 * w, info.dx || 0, info.dz || 0);
    if (over) return;                                            // kill() has more to say
    if (w > 0.32) this.freeze(0.018 + 0.034 * c01(w));
    if (w > 0.32) this.buzz(w > 0.6 ? 'medium' : 'light');
  };

  /** Somebody was folded by the player's hand. big: a warden, the last one of a round. */
  Match.prototype._foldedOne = function (target, head, soft) {
    var paper = !!target.folded, b = this.hud.banner, n = b && b.combo ? b.combo : 1;
    this.heat += paper ? 0.16 : 0.45;
    this.freeze(soft ? 0.02 : (paper ? 0.036 : 0.075), !paper);
    if (!soft || !paper) { this.buzz('heavy'); this.tapT = 0.085; }
    Audio.play(n > 1 && !paper ? 'kill_multi' : 'kill_confirm', paper ? 0.5 : 0.95, Math.min(1.3, 1 + 0.06 * (n - 1)) * (head ? 1.04 : 1));
    if (Audio.sting && !paper) Audio.sting(n > 1 ? 'multi' : 'kill', n - 1);
  };

  /** Called every frame: how things stand, for the music. */
  Match.prototype._listen = function (rawDt) {
    var m = this.mood, p = this.player, live = this.phase === 'live', i, a, d, near = 0, shot = false, tr = this.trek, o = this.r.omen, full = p.maxHp || 100, tgt = this.mode.target;
    this.heat = Math.min(1.25, this.heat) * Math.exp(-0.42 * rawDt);
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (this.time - a.lastShotT < 1.2) shot = true;
      if (!a.alive || a.team === p.team) continue;
      d = M.len(a.x - p.x, a.y - p.y, a.z - p.z);
      if (d < 13) near = Math.max(near, 1 - d / 13);
    }
    this.lullT = shot || !live ? 0 : this.lullT + rawDt;
    var heat = 0, dread = 0, hush = 0, edge = 0;
    if (live) {
      heat = 0.10 + this.heat * 0.75 + (shot ? 0.22 : 0) + near * 0.24;
      if (tr) {
        if (tr.kind === 'warden') heat += 0.14 + 0.08 * (tr.chapter - 1);
        if (tr.kind === 'vigil' && tr.lamp) { heat += 0.12 * tr.lamp.t / tr.lamp.need; edge = tr.lamp.t / tr.lamp.need > 0.75 ? 0.7 : 0; }
        if (tr.kind === 'warden' && tr.boss && tr.boss.hp < tr.boss.maxHp * 0.25) edge = 0.8;
        if (tr.run.refolds === 0) dread += 0.12;
      } else {
        if (this.score.a === tgt - 1) edge += 0.55;
        if (this.score.b === tgt - 1) edge += 0.55;
        if (this.roundTime < 15) heat += 0.18;
      }
      if (p.alive) {
        dread += 0.85 * c01(1 - p.hp / (full * 0.45));
        if (p.overT > 0) heat += 0.2;
      }
      hush = c01((this.lullT - 7) / 9) * 0.7 * (1 - dread) * (1 - near);
    } else if (this.phase === 'countdown') { hush = 0.8; edge = !tr && (this.score.a === tgt - 1 || this.score.b === tgt - 1) ? 0.6 : 0; }
    // hardly anything left: he hears his own heart, faster the worse it stands
    if (live && p.alive && p.hp < full * 0.3 && !this.paused) {
      if (this.pulseT <= 0) { this.pulseT = 0.62 + 0.4 * p.hp / (full * 0.3); Audio.play('heartbeat', 0.65 + 0.35 * (1 - p.hp / (full * 0.3)), 1); }
      this.pulseT -= rawDt;
    } else this.pulseT = 0;
    m.heat = M.damp(m.heat, c01(heat), heat > m.heat ? 3.2 : 0.7, rawDt);              // it flares up at once and cools slowly
    m.dread = M.damp(m.dread, c01(dread), dread > m.dread ? 4 : 0.9, rawDt);
    m.hush = M.damp(m.hush, hush, 1.4, rawDt);
    m.edge = c01(edge);
    m.dark = o ? o.ink : 0;
    if (p.alive && p.hp < full * 0.5 && Audio.prepare && !this.harked) { this.harked = true; Audio.prepare('eclipse'); }       // the heart is packed with it
    this.tension = c01(m.heat * 0.8 + m.dread * 0.35);
    Audio.mood(m);
  };
};
