'use strict';
/**
 * Omens: what can come over a court. They bend the rules for everybody alike, players and rivals:
 *   sand     a wall of sand: nobody sees further than a dozen metres, it lasts a quarter of a minute
 *   eclipse  the sun goes: the world turns to ink, only cinnabar keeps its colour; hits on the mask count for more
 *   toll     a great bell: with every stroke everybody is seen through the walls for two seconds
 *   gale     gusts across the court push darts and runners sideways
 * Mixed into Match. In duels one of them may come from the second round on; in the Crossing the road says which.
 * match.sight = metres that eyes reach; match.r.omen = { sand, ink } 0..1 for the picture.
 */
var M = require('./math');
var Audio = require('./audio');

var IDS = ['sand', 'eclipse', 'toll', 'gale'];
var STAY = { sand: 15, eclipse: 0, toll: 0, gale: 0 };                        // seconds in a duel; 0 = until the round is over
var CLEAR = 60, NEAR = 11.5;

function snd(name, vol, rate) { if (!Audio.has || Audio.has(name)) Audio.play(name, vol, rate || 1); }

module.exports = function (Match) {
  Match.OMENS = IDS;

  Match.prototype._initOmens = function () {
    this.omen = { id: '', k: 0, t: 0, left: 0, wait: 0, next: '', beat: 0 };
    this.sight = CLEAR;
    this.rules = this.mut; this.mut = {};                                     // the rules of the match; what is in force right now may have an omen on top
    for (var k in this.rules) this.mut[k] = this.rules[k];
    this.r.omen = this.r.omen || { sand: 0, ink: 0 };
    this.r.omen.sand = this.r.omen.ink = 0;
    this.lastOmen = '';
  };

  /** From startRound: clear sky, and in a duel perhaps the promise of something. */
  Match.prototype._roundOmen = function () {
    this.endOmen(true);
    if (this.trek || this.warmup || this.firstMatch || this.round < 2 || this.mut.wind || Math.random() > 0.5) return;
    var l = IDS.filter(function (x) { return x !== this.lastOmen; }, this), id = l[Math.floor(Math.random() * l.length)];
    this.lastOmen = this.omen.next = id;
    this._hark(id);
    this.omen.wait = id === 'eclipse' ? 0.6 : M.rand(3.5, 8);
  };

  /** Omen id comes over the court for `len` seconds, 0 = until endOmen(). */
  Match.prototype.callOmen = function (id, len) {
    var o = this.omen;
    if (o.id && o.id !== id) this._liftOmen();
    o.id = id; o.t = 0; o.left = len > 0 ? len : 1e9; o.beat = 1.6; o.next = ''; o.wait = 0;
    this.sayOmen = id;
    this._hark(id);
    if (this.hud.omen) this.hud.omen(id);
    if (id === 'sand') { snd('storm_come', 1); if (Audio.sting) Audio.sting('storm'); }
    else if (id === 'eclipse') { snd('eclipse_come', 1); if (Audio.sting) Audio.sting('eclipse'); this.mut.hs = (this.rules.hs || 1) * 1.3; }
    else if (id === 'gale') { this.mut.wind = this.rules.wind || 12; snd('storm_come', 0.6, 1.25); }
  };

  /** The sounds of an omen are unpacked while it is still on its way. */
  Match.prototype._hark = function (id) { if (Audio.prepare) Audio.prepare(id === 'sand' || id === 'gale' ? 'storm' : id); };

  /** What the present omen changed in the rules goes back. */
  Match.prototype._liftOmen = function () {
    var o = this.omen, w;
    if (o.id === 'eclipse') { if (this.rules.hs) this.mut.hs = this.rules.hs; else delete this.mut.hs; }
    if (o.id === 'gale') {
      if (this.rules.wind) this.mut.wind = this.rules.wind;
      else {
        delete this.mut.wind; this.shots.calm();
        w = this.scene && this.scene.env;
        if (w && w.breeze) { w.wind[0] = w.breeze[0]; w.wind[1] = w.breeze[1]; }
      }
    }
    o.id = '';
  };

  Match.prototype.endOmen = function (now) {
    var o = this.omen;
    this._liftOmen();
    o.left = 0; o.next = ''; o.wait = 0;
    if (now) { o.k = 0; this.r.omen.sand = this.r.omen.ink = 0; this.sight = CLEAR; }
  };

  Match.prototype._updateOmens = function (dt) {
    var o = this.omen, r = this.r.omen, live = this.phase === 'live', i;
    if (o.next && live && (o.wait -= dt) <= 0) this.callOmen(o.next, STAY[o.next]);
    if (o.id) {
      o.t += dt;
      if (live && (o.left -= dt) <= 0) this.endOmen(false);
    }
    r.sand = M.damp(r.sand, o.id === 'sand' ? 1 : 0, o.id === 'sand' ? 1.1 : 0.8, dt);
    r.ink = M.damp(r.ink, o.id === 'eclipse' ? 1 : 0, 1.3, dt);
    if (r.sand < 0.002) r.sand = 0;
    if (Audio.storm) Audio.storm(this.phase === 'victory' ? 0 : r.sand);
    if (r.ink < 0.002) r.ink = 0;
    this.sight = r.sand ? M.lerp(CLEAR, NEAR, M.smooth(M.clamp01(r.sand * 1.3))) : CLEAR;
    if (o.id === 'toll' && live && (o.beat -= dt) <= 0) {
      o.beat = 8;
      snd('toll_great', 0.85);
      if (Audio.sting) Audio.sting('toll');
      this.shake(this.player.x, this.player.y, this.player.z, 0.35);
      for (i = 0; i < this.actors.length; i++) if (this.actors[i].alive) this.actors[i].markT = Math.max(this.actors[i].markT, 2.2);
      this.reveal('b', 0);
      this.tollT = this.time;
    }
  };
};
