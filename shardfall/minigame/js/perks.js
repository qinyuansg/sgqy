'use strict';
/**
 * What the folds of the Crossing (folds.js) do in a fight; mixed into Match. Any courier can carry folds: the player learns
 * them on the way, elites and wardens bring one or two of their own. A courier without `perk` never comes near this code, so
 * the ordinary duels are untouched by it.
 *
 *   actor.perk   { lv: { fold: depth }, counters ... }, see endow()
 *   actor.burnT  seconds he still burns       actor.silt   share by which sand slows him (0 .. 0.5)
 *   actor.ward   what a shield still stops    actor.guardT seconds in which nothing hurts him
 *   actor.veilT  seconds nobody sees him      actor.markT  seconds he is seen through walls
 *
 * Secondary damage carries a word in info.soft ('burn', 'toll', 'crane', 'split' ...) so that no effect can feed itself.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var F = require('./folds');
var Assets = require('./assets');
var Audio = require('./audio');

var FLOCK = 16;                                        // paper cranes in the air at most
var CRANE = { id: 'crane', name: 'Paper crane', slot: 'fold', kind: 'fold', dmg: 16, hs: 1, mass: 0.01, v0: 17 };
var FLAME = { id: 'flame', name: 'Fire', slot: 'fold', kind: 'fold', dmg: 0, hs: 1, mass: 0 };
var TOLL = { id: 'bell', name: 'Toll', slot: 'fold', kind: 'fold', dmg: 30, hs: 1, mass: 0 };
var SAND = { id: 'sandstorm', name: 'Sand', slot: 'fold', kind: 'fold', dmg: 0, hs: 1, mass: 0 };
var SPLIT = 0.03;                                      // radians between a shot and the second dart
var _m = m4.create(), _f = [0, 0, 0], _s = [0, 0, 0], _o = { pose: null, shadow: 0 };

function play(name, other, vol, rate) { if (!Audio.has || Audio.has(name)) Audio.play(name, vol, rate || 1); else if (other) Audio.play(other, vol * 0.8, rate || 1); }
function play3d(name, other, x, y, z, vol, rate) { if (!Audio.has || Audio.has(name)) Audio.play3d(name, x, y, z, vol, rate || 1); else if (other) Audio.play3d(other, x, y, z, vol * 0.8, rate || 1); }

/** Is this damage a blow or a shot of his own, or one of the darts that go with it? */
function own(soft) { return !soft || soft === 'split'; }

module.exports = function (Match) {

  Match.PERK_DEFS = { crane: CRANE, flame: FLAME, bell: TOLL, sandstorm: SAND };

  /** Called from the constructor. */
  Match.prototype._initPerks = function () {
    this.flock = []; this.spareCranes = [];
    this.zones = [];                                   // ground that burns or swallows: { kind, x, y, z, r, t, dps, by, tick }
    this.flap = 0;
  };

  /** Nothing of the last round stays in the air or on the ground. */
  Match.prototype._clearPerks = function () {
    while (this.flock.length) this.spareCranes.push(this.flock.pop());
    this._quench();
  };

  /**
   * Give a courier his folds. lv = { id: depth }. What does not change during a fight goes into his numbers at once.
   * Health keeps its share when the limit moves.
   */
  Match.prototype.endow = function (a, lv, base) {
    var p = a.perk || (a.perk = { lv: null, hits: 0, crane: 0, hurtN: 0, sprint: 0, kiteT: 0, aura: 0, jar: false, stand: 0, slideX: 0, slideZ: 0, tinder: 0, skim: 0, gust: 0, crustT: 0, gen: 0 }), was = a.hp / a.maxHp;
    p.lv = lv;
    a.maxHp = Math.round(((base || D.MAX_HP) + F.val('crease', lv.crease)) * (lv.thin ? 0.6 : 1));
    a.hp = Math.min(a.maxHp, Math.max(1, Math.round(was * a.maxHp)));
    a.loadK = (1 + F.val('quick', lv.quick) / 100) * (lv.stake ? 0.6 : 1);
    a.airJumps = lv.wing ? 1 : 0;
    this._pacePerk(a);
  };

  /** At the start of every stage, after the courier was put in his place. */
  Match.prototype._freshPerk = function (a) {
    var p = a.perk, L;
    if (!p) return;
    L = p.lv;
    p.hits = 0; p.crane = 0; p.jar = false; p.stand = F.val('standin', L.standin); p.tinder = p.skim = p.gust = p.kiteT = p.aura = 0; p.crustT = 0;
    a.ward = a.wardMax = F.val('layers', L.layers); a.wardBy = 'paper';
    this._pacePerk(a);
  };

  /** How fast feet and hands are at this moment. */
  Match.prototype._pacePerk = function (a) {
    var p = a.perk, L = p ? p.lv : null, foot = 1, hand = 1, g;
    if (L) {
      g = p.gust > 0 ? F.val('gust', L.gust) / 100 : 0;
      foot = (1 + F.val('tail', L.tail) / 100 + g) * (L.burden ? 0.9 : 1);
      hand = 1 + F.val('quick', L.quick) / 100 + g + (L.stake ? 0.35 : 0);
    }
    a.paceK = foot * (1 - a.silt) * (a.pace0 || 1);
    a.handK = hand;
  };

  /* --------------------------------------------------------------- shooting */

  /** From shoot(), before the shot leaves: how much more it weighs. */
  Match.prototype._perkAim = function (a) {
    var L = a.perk.lv, k = 1;
    if (L.longnote && this.time - a.lastShotT >= 2) {
      k += F.val('longnote', L.longnote) / 100;
      if (a === this.player) play('toll_small', 'gong_hit', 0.5, 1.3); else play3d('toll_small', 'gong_hit', a.x, a.y + 1.3, a.z, 0.6, 1.3);
    }
    return k;
  };

  /** The dart bends towards somebody in front of him. */
  Match.prototype._perkGuide = function (a, shot, fx, fy, fz) {
    var lv = a.perk.lv.curve, best = null, near = 0.42, i, o, d, k;
    if (!lv) return;
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === a.team) continue;
      o.spot(false, _s); _s[0] -= a.x; _s[1] -= a.eyeY(); _s[2] -= a.z; d = M.len(_s[0], _s[1], _s[2]);
      if (d < 0.6 || d > 42) continue;
      k = Math.acos(M.clamp((_s[0] * fx + _s[1] * fy + _s[2] * fz) / d, -1, 1));
      if (k < near) { near = k; best = o; }
    }
    shot.seek = best; shot.bend = 0.004 + 0.006 * lv;                    // radians per metre
  };

  /** From shoot(), after the shot has left the barrel. */
  Match.prototype._perkShot = function (a, def, ex, ey, ez, fx, fy, fz, muz, k) {
    var p = a.perk, L = p.lv, n = this.actors.length, s, c, x, z, gun, q, i;
    if (L.split) {
      gun = def.kind === 'launcher' ? D.WEAPONS.sidekick : def;
      q = F.val('split', L.split) / 100 * (def.kind === 'launcher' ? def.splash / gun.dmg : def.pellets);
      i = (p.side = -(p.side || 1)); s = Math.sin(SPLIT * i); c = Math.cos(SPLIT * i); x = fx * c + fz * s; z = fz * c - fx * s;
      s = this.shots.fire(a, gun, ex, ey, ez, x, fy, z, muz); s.mul = q * k; s.soft = 'split';
      this._perkGuide(a, s, x, fy, z);
    }
    if (L.cranes) {
      p.crane += Math.min(1.2, def.kind === 'burst' ? ((def.burst - 1) * 60 / def.rpm + def.burstGap) / def.burst : 60 / def.rpm);
      q = F.val('cranes', L.cranes) * (a === this.player ? 1 : 2);               // rivals fold more slowly
      for (i = 0; p.crane >= q && i < 3 && n > 1; i++) { p.crane -= q; this.sendCrane(a); }
    }
  };

  /* ----------------------------------------------------------------- cranes */

  /** One paper crane leaves the shoulder of a and looks for somebody. at: where it starts, if not there. */
  Match.prototype.sendCrane = function (a, at) {
    var c, r, u;
    if (this.flock.length >= FLOCK || this.phase !== 'live') return;
    c = this.spareCranes.pop() || { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, by: null, to: null, yaw: 0, roll: 0, hot: false, n: 0 };
    u = a.yaw + M.rand(-0.9, 0.9); r = at ? M.rand(0, M.TAU) : u;
    c.x = at ? at.x : a.x + Math.cos(a.yaw) * 0.2; c.y = at ? at.y + 1.1 : a.eyeY() - 0.05; c.z = at ? at.z : a.z - Math.sin(a.yaw) * 0.2;
    c.vx = -Math.sin(r) * 6; c.vy = M.rand(2.4, 4.2); c.vz = -Math.cos(r) * 6;
    c.t = 0; c.look = 0.12; c.by = a; c.to = null; c.yaw = r; c.roll = 0; c.hot = !!(a.perk && a.perk.lv.phoenix); c.n = Math.random() * 6;
    this.flock.push(c);
    if (a === this.player) play('crane_dart', 'echo_make', 0.45, M.rand(0.95, 1.12)); else play3d('crane_dart', 'echo_make', c.x, c.y, c.z, 0.7, M.rand(0.95, 1.12));
  };

  /** The nearest rival of a around (x, y, z) that is not hidden; far = metres. */
  Match.prototype._prey = function (a, x, y, z, far, not) {
    var best = null, bd = far * far, i, o, dx, dy, dz, d;
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === a.team || o === not || o.veilT > 0) continue;
      dx = o.x - x; dy = o.y + 1 - y; dz = o.z - z; d = dx * dx + dy * dy + dz * dz;
      if (d < bd && this.world.open(x, y, z, o.x, o.y + o.h * 0.7, o.z)) { bd = d; best = o; }
    }
    return best;
  };

  Match.prototype._flyFlock = function (dt) {
    var L = this.flock, i, c, o, dx, dy, dz, d, v, k, w = this.world, t, gone;
    this.flap += dt;
    for (i = L.length - 1; i >= 0; i--) {
      c = L[i]; c.t += dt; gone = c.t > 3 || this.phase !== 'live';
      if (c.to && !c.to.alive) c.to = null;
      if (!c.to && (c.look -= dt) <= 0) { c.look = 0.1; c.to = this._prey(c.by, c.x, c.y, c.z, 26); }        // looking around costs: ten times a second is enough
      o = c.to;
      if (o) {
        dx = o.x - c.x; dy = o.y + o.h * 0.68 - c.y; dz = o.z - c.z; d = M.len(dx, dy, dz) || 1;
        if (d < 0.55) {
          this._paper(c.x, c.y - 0.9, c.z, dx, dz, 5);
          if (c.hot) this.ignite(o, 8, c.by);
          this.damage(o, CRANE.dmg + (c.hot ? 10 : 0), c.by, this._hit(CRANE, false, c.x, c.y, c.z, dx / d, dy / d, dz / d, false, 'crane'));
          gone = true;
        }
        v = 7 + 11 * Math.min(1, c.t * 1.8); k = 1 - Math.exp(-(4 + 9 * c.t) * dt);
        c.vx += (dx / d * v - c.vx) * k; c.vy += (dy / d * v + Math.sin(c.t * 9 + c.n) * 1.2 - c.vy) * k; c.vz += (dz / d * v - c.vz) * k;
      } else { c.vy += Math.sin(c.t * 7 + c.n) * 6 * dt; c.vx *= 1 - 0.4 * dt; c.vz *= 1 - 0.4 * dt; }
      v = M.len(c.vx, c.vy, c.vz) || 1; k = v * dt;
      t = w.raycast(c.x, c.y, c.z, c.vx / v, c.vy / v, c.vz / v, k + 0.12, 1);
      if (t >= 0 && !gone) { if (c.t < 0.35) { c.vy = Math.abs(c.vy) + 2; c.vx *= -0.4; c.vz *= -0.4; } else gone = true; }
      if (gone) { this.fx.surfaceHit('paper', c.x, c.y, c.z, 0, 1, 0, c.vx, 0, c.vz, 3); c.by = c.to = null; L[i] = L[L.length - 1]; L.pop(); this.spareCranes.push(c); continue; }
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      t = M.angleDiff(c.yaw, M.yawTo(c.vx, c.vz)); c.yaw = M.wrapAngle(c.yaw + t * Math.min(1, dt * 10)); c.roll = M.damp(c.roll, M.clamp(t * 1.4, -0.9, 0.9), 8, dt);
      if (c.hot && this.fx.flame && Math.random() < dt * 22) this.fx.flame(c.x, c.y, c.z, 0, 0.5, 0, 0.18, 0.04, 0.09, 1);
    }
  };

  /** Queue the cranes of the folds. Call where the other solids are drawn. */
  Match.prototype._drawPerks = function (r) {
    var L = this.flock, i, c, md, C, cam = this.cam.pos;
    if (!L.length) return;
    md = Assets.model ? Assets.model('PaperCrane') : null;
    if (!md || !r.drawModel) return;
    C = md.clips && md.clips.Flap;
    this._flockPose = this._flockPose || new Float32Array(16 * md.nodes.length);
    _o.pose = Assets.pose(md, C || null, C ? this.flap * 2.4 % 1 * C.dur : 0, this._flockPose);
    for (i = 0; i < L.length; i++) {
      c = L[i];
      if ((c.x - cam[0]) * (c.x - cam[0]) + (c.z - cam[2]) * (c.z - cam[2]) > 1400) continue;
      m4.fromTranslation(_m, c.x, c.y, c.z);
      m4.rotateY(_m, _m, c.yaw); m4.rotateX(_m, _m, M.clamp(Math.atan2(c.vy, M.len(c.vx, 0, c.vz)), -0.8, 0.8)); m4.rotateZ(_m, _m, c.roll);
      m4.scale(_m, _m, 0.42, 0.42, 0.42);
      r.drawModel(md, _m, _o);
      if (c.hot) r.addLight(c.x, c.y, c.z, 2.6, 0.5, 0.2, 0.06);
    }
  };

  /* ----------------------------------------------------------------- damage */

  /** What folds make of a hit before it lands. */
  Match.prototype._perkAmount = function (target, amount, attacker, info) {
    var p = attacker.perk, q = target.perk, L, k = 1, soft = info.soft;
    if (attacker.hitK) k *= attacker.hitK;
    if (this.trek && attacker === this.player && this.trek.boost[info.def.id]) k *= this.trek.boost[info.def.id];       // a borrowed weapon
    if (p && (own(soft) || soft === 'crane')) {
      L = p.lv;
      var b = 0;
      if (L.weight && target.silt > 0) b += F.val('weight', L.weight);
      if (L.stance && !attacker.sliding && attacker.onGround && (attacker.crouching || attacker.speed < 0.7)) b += F.val('stance', L.stance);
      if (L.tinder && p.tinder > 0) b += F.val('tinder', L.tinder);
      if (L.skim && p.skim > 0) b += F.val('skim', L.skim);
      if (L.resonance && target.stun > 0) b += F.val('resonance', L.resonance);
      if (L.thin) b += 45;
      if (info.head) b += F.val('pitch', L.pitch) + (L.dark ? 60 : 0);
      if (L.glass && target.silt > 0 && target.burnT > 0 && (info.head || info.def.kind === 'melee')) b += 120;
      k *= 1 + b / 100;
    }
    if (q) {
      L = q.lv;
      if (L.wing && !target.onGround) k *= 1 - F.val('wing', L.wing) / 100;
      if (L.burden) k *= 0.72;
    }
    return amount * k;
  };

  /** Shields and doubles in the way of a hit. Returns what is left of it. */
  Match.prototype._ward = function (o, amount, attacker, info) {
    var p = o.perk, isP = o === this.player, dot = info.soft === 'burn' || info.soft === 'sand', q;
    if (o.guardT > 0) {
      if (!dot && this.time - (o.rangT || -9) > 0.12) {
        o.rangT = this.time;
        this.fx.surfaceHit('bronze', info.x, info.y, info.z, -info.dx, 0.2, -info.dz, info.dx, info.dy, info.dz, 10);
        if (isP) play('block', 'parry', 0.7, 1.1); else play3d('block', 'parry', info.x, info.y, info.z, 0.8, 1.1);
        if (attacker === this.player && this.hud.blocked) this.hud.blocked();
      }
      return 0;
    }
    if (p && p.stand > 0 && !dot && amount >= 6 && o !== attacker) {
      // one shot is one hit, however many pellets it has
      p.stand--; o.guardT = 0.18;
      this._paper(o.x, o.y, o.z, info.dx, info.dz, 26);
      if (this.fx.echo) this.fx.echo(o.x, o.y, o.z, o.courier, o.palette);
      if (isP) { play('echo_swap', '', 0.7, 1.2); this.hud.flash(0xf6ecd6, 0.25); this.buzz('medium'); } else play3d('echo_swap', '', o.x, o.y + 1, o.z, 0.8, 1.2);
      return 0;
    }
    if (o.ward > 0) {
      q = Math.min(o.ward, amount); o.ward -= q; amount -= q;
      if (o.wardBy === 'sand') this.fx.surfaceHit('sand', info.x, info.y, info.z, -info.dx, 0.4, -info.dz, info.dx, info.dy, info.dz, 14);
      else this.fx.surfaceHit('paper', info.x, info.y, info.z, -info.dx, 0.3, -info.dz, info.dx, info.dy, info.dz, 8);
      if (!dot) { if (isP) play('block', 'hit_paper', 0.6); else play3d('block', 'hit_paper', info.x, info.y, info.z, 0.7); }
      if (o.ward <= 0) {
        o.ward = 0;
        this._paper(o.x, o.y, o.z, info.dx, info.dz, 22);
        if (isP) { play('shield_break', 'echo_swap', 0.8); this.buzz('medium'); } else play3d('shield_break', 'echo_swap', o.x, o.y + 1, o.z, 1);
      }
    }
    return amount;
  };

  /** After a hit has landed. x, y, z = where. */
  Match.prototype._perkHit = function (o, amount, a, def, head, soft, x, y, z) {
    var p = a.perk, L = p.lv, k, fresh;
    if (soft === 'burn' || soft === 'sand' || soft === 'burst') { this._knell(o, a, L, soft); return; }
    if (soft === 'toll') { this._knell(o, a, L, soft); return; }
    fresh = this.time !== p.at || o !== p.on;                                    // nine pellets are one hit
    p.at = this.time; p.on = o;
    if (own(soft)) {
      if (o.alive && L.silt && (fresh || head)) this.sink(o, F.val('silt', L.silt) / 100);
      if (o.alive && L.flash && head && o.burnT > 0) this._burst(x, y, z, 2.4, F.val('flash', L.flash), a, false, o);
      if (o.alive && L.ember) this.ignite(o, F.val('ember', L.ember), a);
    }
    if (L.fifth && fresh && (own(soft) || L.choir)) {
      k = F.val('fifth', L.fifth);
      if (++p.hits >= k) { p.hits = 0; this.toll(o.x, o.y, o.z, a, o); }
    }
    this._knell(o, a, L, own(soft) && L.ember ? 'burn' : '');
  };

  Match.prototype._knell = function (o, a, L, soft) {
    if (!L.knell || !o.alive || (soft !== 'burn' && soft !== 'toll' && soft !== 'burst') || o.hp > o.maxHp * (o.warden ? 0.08 : 0.2)) return;
    play3d('toll_small', 'gong_hit', o.x, o.y + 1, o.z, 1, 0.8);
    this.damage(o, o.hp + 999, a, this._hit(FLAME, false, o.x, o.y + 1, o.z, 0, 0, 0, true, 'knell'));
  };

  /** a has folded o. */
  Match.prototype._perkKill = function (o, a, soft) {
    var p = a.perk, L = p.lv, i, n;
    if (L.hearth) this.mend(a, F.val('hearth', L.hearth));
    if (L.gust) p.gust = 4;
    if (L.thousand) for (i = 0, n = F.val('thousand', L.thousand); i < n; i++) this.sendCrane(a, o);
    if (L.maw) this.zone('maw', o.x, o.y, o.z, 4, 3, F.val('maw', L.maw), a);
    if (L.wildfire && o.burnT > 0) this._burst(o.x, o.y + 0.8, o.z, 4, F.val('wildfire', L.wildfire), a, true);
  };

  /** Give health back, never above the limit. */
  Match.prototype.mend = function (a, n) {
    var was = a.hp;
    a.hp = Math.min(a.maxHp, a.hp + n);
    if (a === this.player && a.hp > was && this.hud.mended) this.hud.mended(Math.round(a.hp - was));
    if (a.hp > was && this.fx.heal) this.fx.heal(a.x, a.y, a.z);
  };

  /* ------------------------------------------------------------- conditions */

  Match.prototype.ignite = function (o, dps, a) {
    var L = a.perk ? a.perk.lv : {};
    if (!o.alive || this.phase !== 'live') return;
    if (o.burnT <= 0) { o.burnC = 0.5; if (this.time - (o.litT || -9) > 0.6) { o.litT = this.time; play3d('ignite', 'cracker_pop', o.x, o.y + 1, o.z, 0.7, M.rand(0.95, 1.1)); } }
    o.burnT = Math.max(o.burnT, 3); o.burnK = Math.max(o.burnT > 0 ? o.burnK : 0, dps * (L.devil ? 1.5 : 1)); o.burnBy = a;
  };

  /** Sand around the feet: k = share of the pace it takes. */
  Match.prototype.sink = function (o, k) {
    var lim = o.warden ? 0.25 : 0.5;
    o.silt = Math.min(lim, o.silt + k); o.siltT = 2;
    this._pacePerk(o);
  };

  /** Staggered for t seconds. Wardens stand it better. */
  Match.prototype.stagger = function (o, t, a) {
    if (a && a.perk && a.perk.lv.resonance) t *= 1.5;
    if (o.warden) t = Math.min(0.5, t * 0.4);
    o.stun = Math.max(o.stun, t);
  };

  /** A stroke of the bell around (x, y, z): 30 damage within 4 m, and a stagger. */
  Match.prototype.toll = function (x, y, z, a, on) {
    var L = a.perk ? a.perk.lv : {}, R = L.sunken ? 6 : 4, i, o, dx, dz, d;
    if (this.fx.toll) this.fx.toll(x, y, z, R); else this.fx.pulse(x, y + 0.4, z, R, [1, 0.8, 0.45], 18);
    play3d('toll_small', 'gong_hit', x, y + 1, z, 1.1, M.rand(0.97, 1.03));
    this.shake(x, y, z, 0.3);
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === a.team) continue;
      dx = x - o.x; dz = z - o.z; d = M.len(dx, o.y - y, dz);
      if (d > R || (o !== on && !this.world.open(x, y + 1, z, o.x, o.y + 1, o.z))) continue;
      this.stagger(o, 0.7, a);
      if (L.sunken) { if (d > 0.7) o.shove(dx / d * 60 * Math.min(6, d), 40, dz / d * 60 * Math.min(6, d)); this.sink(o, 0.3); }
      if (d <= 4) this.damage(o, TOLL.dmg, a, this._hit(TOLL, false, o.x, o.y + 1.1, o.z, 0, 0, 0, true, 'toll'));
    }
    if (L.choir) { this.sendCrane(a, { x: x, y: y, z: z }); this.sendCrane(a, { x: x, y: y, z: z }); }
  };

  /** Fire bursts from somebody. */
  Match.prototype._burst = function (x, y, z, R, dmg, a, spread, mid) {
    var i, o, dx, dy, dz, d, L = a.perk ? a.perk.lv : {};
    if (this.fx.flare) this.fx.flare(x, y, z, R); else this.fx.blast('cracker', x, y, z, R);
    play3d('ignite', 'cracker', x, y, z, 1.2, 0.8);
    this.shake(x, y, z, 0.5);
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === a.team) continue;
      dx = o.x - x; dy = o.y + 1 - y; dz = o.z - z; d = M.len(dx, dy, dz) || 1;
      if (d > R || !this.world.open(x, y + 0.2, z, o.x, o.y + 1, o.z)) continue;
      if (spread && L.ember) this.ignite(o, F.val('ember', L.ember), a);
      o.shove(dx / d * 110, 40, dz / d * 110);
      this.damage(o, dmg * (o === mid ? 1 : 1 - 0.4 * d / R), a, this._hit(FLAME, false, o.x, o.y + 1, o.z, dx / d, 0.2, dz / d, true, 'burst'));
    }
  };

  /** Ground that burns ('fire') or swallows ('maw') for t seconds. */
  Match.prototype.zone = function (kind, x, y, z, r, t, dps, a) {
    var Z = this.zones, w = this.world, g = w.support(x, z, 0.2, y + 0.3);
    if (Z.length > 22) { if (Z[0].roar) Audio.loopStop(Z[0].roar); Z.shift(); }
    Z.push({ kind: kind, x: x, y: g > y - 2 ? g : y, z: z, r: r, t: t, len: t, dps: dps, by: a });
    if (kind === 'maw') play3d('sand_burst', 'land_sand', x, y, z, 1);
  };

  /** All ground is ground again. */
  Match.prototype._quench = function () {
    for (var i = 0; i < this.zones.length; i++) if (this.zones[i].roar) Audio.loopStop(this.zones[i].roar);
    this.zones.length = 0;
  };

  Match.prototype._updateZones = function (dt) {
    var Z = this.zones, i, j, q, o, dx, dz, d, hit, due;
    for (i = Z.length - 1; i >= 0; i--) {
      q = Z[i]; q.t -= dt;
      if (q.t <= 0 || this.phase !== 'live') { if (q.roar) Audio.loopStop(q.roar); Z.splice(i, 1); continue; }
      if (q.kind === 'fire' && Audio.loop) {
        // the three youngest fires are heard
        if (i >= Z.length - 3) Audio.loop(q.roar = q.roar || 'fire' + (this.fires = ((this.fires || 0) + 1) % 1000), 'burn', q.x, q.y + 0.4, q.z, Math.min(1, q.t * 2) * 0.9, 10);
        else if (q.roar) { Audio.loopStop(q.roar); q.roar = ''; }
      }
      if (this.fx.ground) this.fx.ground(q, dt);
      for (j = 0; j < this.actors.length; j++) {
        o = this.actors[j];
        if (!o.alive || o.team === q.by.team || Math.abs(o.y - q.y) > 1.2) continue;
        dx = q.x - o.x; dz = q.z - o.z; d = M.len(dx, 0, dz);
        if (d > q.r) continue;
        // where several fires or hollows lie over one another only one of them bites at a time
        due = q.kind === 'maw' ? 'mawAt' : 'fireAt'; hit = !(this.time < o[due]);
        if (hit) o[due] = Math.max((o[due] || 0) + 0.25, this.time + 0.2);
        if (q.kind === 'maw') { d = d || 1; o.vx += dx / d * 14 * dt; o.vz += dz / d * 14 * dt; if (hit) this.sink(o, 0.12); }
        else if (hit && q.by.perk && q.by.perk.lv.ember) this.ignite(o, F.val('ember', q.by.perk.lv.ember), q.by);
        if (hit) this.damage(o, q.dps * 0.25, q.by, this._hit(q.kind === 'maw' ? SAND : FLAME, false, o.x, o.y + 0.5, o.z, 0, 0, 0, true, q.kind === 'maw' ? 'sand' : 'burn'));
      }
    }
  };

  /* ------------------------------------------------------------ every frame */

  Match.prototype._updatePerks = function (dt) {
    var i, a, live = this.phase === 'live';
    for (i = 0; i < this.actors.length; i++) {
      a = this.actors[i];
      if (a.guardT > 0) a.guardT -= dt;
      if (a.veilT > 0) a.veilT -= dt;
      if (a.markT > 0) a.markT -= dt;
      if (!a.alive || !live) continue;
      if (a.siltT > 0) {
        a.siltT -= dt;
        if (a.siltT <= 0) { a.silt = 0; this._pacePerk(a); }
        else if (this.fx.silt) this.fx.silt(a, dt);
      }
      if (a.burnT > 0) this._burn(a, dt);
      if (a.perk && a.alive) this._perkTick(a, dt);
    }
    if (this.zones.length) this._updateZones(dt);
    if (this.flock.length) this._flyFlock(dt);
  };

  Match.prototype._burn = function (o, dt) {
    var by = o.burnBy, L = by && by.perk ? by.perk.lv : {}, n;
    o.burnT -= dt; o.burnC -= dt;
    if (this.fx.alight) this.fx.alight(o, dt);
    if (o.burnC > 0) return;
    o.burnC += 0.5;
    if (o.wade > 0.3) { o.burnT = 0; return; }                                    // water puts it out
    if (L.devil && (n = this._prey(by, o.x, o.y + 1, o.z, 5.5, o)) && n.burnT <= 0) this.ignite(n, o.burnK / 1.5, by);
    this.damage(o, o.burnK * 0.5, by || o, this._hit(FLAME, false, o.x, o.y + 1.1, o.z, 0, 0, 0, true, 'burn'));
  };

  Match.prototype._perkTick = function (a, dt) {
    var p = a.perk, L = p.lv, was = p.gust > 0, air = !a.onGround && a.airT > 0.12, v, o, i;
    if (p.tinder > 0) p.tinder -= dt;
    if (p.skim > 0) p.skim -= dt;
    if (p.gust > 0) p.gust -= dt;
    if (a.sliding || air) p.skim = 1;
    if (was !== p.gust > 0 || p.gust > 3.9) this._pacePerk(a);
    if (L.crust && a.ward <= 0 && a.lastHurtT > 4 && this.time - (p.crustAt || -9) > 1) {
      p.crustAt = this.time; a.ward = a.wardMax = F.val('crust', L.crust); a.wardBy = 'sand';
      if (this.fx.crust) this.fx.crust(a);
      if (a === this.player) play('step_sand', '', 0.4, 0.8);
    }
    if (a.sliding && !p.slid) {
      if (L.veil) { a.veilT = F.val('veil', L.veil); if (this.fx.veil) this.fx.veil(a.x, a.y, a.z, a.veilT); play3d('sand_burst', 'land_sand', a.x, a.y, a.z, 0.8, 1.2); this._lost(a); }
      p.slideX = a.x + 9;
    }
    p.slid = a.sliding;
    if (L.trail && a.sliding && M.len(a.x - p.slideX, 0, a.z - p.slideZ) > 0.9) { p.slideX = a.x; p.slideZ = a.z; this.zone('fire', a.x, a.y, a.z, 1, 3, F.val('trail', L.trail), a); }
    if (L.kite && (a.sliding || air) && (p.kiteT -= dt) <= 0) { p.kiteT = 0.34; if (this._prey(a, a.x, a.eyeY(), a.z, 24)) this.sendCrane(a); }
    if (L.simoom) {
      v = a.speed > 6 ? 1 : 0; p.sprint = M.damp(p.sprint, v, v ? 3 : 1.4, dt);
      if (p.sprint > 0.4) {
        if (this.fx.simoom) this.fx.simoom(a, p.sprint, dt);
        if ((p.aura -= dt) <= 0) {
          p.aura = 0.5;
          for (i = 0; i < this.actors.length; i++) {
            o = this.actors[i];
            if (o.alive && o.team !== a.team && M.len(o.x - a.x, o.y - a.y, o.z - a.z) < 4) this.damage(o, 8, a, this._hit(SAND, false, o.x, o.y + 1, o.z, 0, 0, 0, true, 'sand'));
          }
        }
      }
    }
    if (L.jar && !p.jar && a.hp < a.maxHp * 0.4) {
      p.jar = true; a.guardT = F.val('jar', L.jar);
      if (this.fx.toll) this.fx.toll(a.x, a.y, a.z, 2.2);
      if (a === this.player) { play('toll_small', 'gong_hit', 0.9, 0.7); this.hud.flash(0xe9d7a8, 0.3); } else play3d('toll_small', 'gong_hit', a.x, a.y + 1, a.z, 1, 0.7);
    }
  };

  /** Whoever watched him has lost him. */
  Match.prototype._lost = function (a) {
    for (var i = 0; i < this.actors.length; i++) {
      var b = this.actors[i].bot;
      if (b && b.target === a && b.visible && M.len(a.x - b.a.x, 0, a.z - b.a.z) > 3) { b.visible = false; b.seeT = 0; b.mx = a.x + M.rand(-3, 3); b.mz = a.z + M.rand(-3, 3); b.memT = 0.5; b.holdT = M.rand(0.3, 0.9); }
    }
  };

  /** Everybody of the other side is seen through walls for t seconds. */
  Match.prototype.reveal = function (team, t) {
    for (var i = 0; i < this.actors.length; i++) {
      var o = this.actors[i];
      if (o.team === team) { if (o.bot) for (var j = 0; j < this.actors.length; j++) if (this.actors[j].team !== team && this.actors[j].alive) { o.bot._remember(this.actors[j], 0.5); break; } } else if (o.alive) o.markT = Math.max(o.markT, t);
    }
  };

  void _f;
};
