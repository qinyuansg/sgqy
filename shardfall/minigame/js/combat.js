'use strict';
/**
 * Combat resolution mixed into Match: aiming a shot, blows, blasts, utilities, damage and defeats, and what each
 * action of a courier sounds and looks like. Projectiles in flight live in ballistics.js.
 */
var M = require('./math');
var D = require('./data');
var Assets = require('./assets');
var Audio = require('./audio');
var P = require('./platform');
var GROUND = require('./fx_ground');

var _f = [0, 0, 0], _muz = [0, 0, 0], _s = [0, 0, 0];
var LIMB = 0.8;                                 // arms and legs take less than the torso
var TOSS = 0.15;                                // s from the button until a thrown thing leaves the hand; the arms in view.js and anim.js are timed by it
var HAND = [-0.125, -0.045, 0.46];              // and where the first-person view (BELT in viewposes.js) shows it at that moment: right of the eye, above, ahead
/** surfaces that have their own footstep, landing and slide sounds; the rest borrows one */
var FLOOR = { stone: 'stone', sandstone: 'sandstone', wood: 'wood', snow: 'snow', sand: 'sand', moss: 'moss', gravel: 'gravel', ceramic: 'stone', bronze: 'stone', plaster: 'stone', leaf: 'snow', cloth: 'wood', paper: 'wood' };

/** World position of a point given in metres to the right of a courier's eye, above it and ahead of it. */
function inView(a, x, y, z, out) {
  var p = a.pitch + a.kick, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), sp = Math.sin(p), cp = Math.cos(p);
  out[0] = a.x + cy * x + sy * (sp * y - cp * z);
  out[1] = a.eyeY() + cp * y + sp * z;
  out[2] = a.z - sy * x + cy * (sp * y - cp * z);
  return out;
}

module.exports = function (Match) {

  /* ------------------------------------------------------------- shooting */

  /** Where the barrel of a courier is seen to end. */
  Match.prototype.muzzlePos = function (a, out) {
    if (a === this.player && this.fpView) {
      if (this.view.muzzle && this.view.muzzle(out)) return out;
      return inView(a, 0.17 * (1 - a.ads), -0.11 * (1 - a.ads) - 0.03, 0.75, out);
    }
    a.view.socket('muzzle', out);
    var dx = out[0] - a.x, dz = out[2] - a.z;
    return dx * dx + dz * dz < 0.02 ? inView(a, 0.15, -0.2, 0.7, out) : out;              // no skeleton yet: roughly at the shoulder
  };

  /** Where the left hand of a courier is seen when it lets go of something. */
  Match.prototype.handPos = function (a, out) {
    if (a !== this.player || !this.fpView) return a.view.socket('handL', out);
    if (this.view.held && this.view.held(out)) return out;                                 // exactly where it was last seen
    // the arms are drawn with a field of view of their own; at the same depth the same pixel lies elsewhere in the world
    var v = this.view, k = v.vmFov ? Math.tan(v.fov / 2) / Math.tan(v.vmFov / 2) : 1;
    return inView(a, HAND[0] * k, HAND[1] * k, HAND[2], out);
  };

  /** Loose one shot (or a load of pellets) from the eye along the line of sight, recoil and spread included. */
  Match.prototype.shoot = function (a, def) {
    var isP = a === this.player, help = isP && this.aimHelp, ex = a.x, ey = a.eyeY(), ez = a.z;
    var yaw = a.yaw + (help ? this.help.yaw : 0), pitch = a.pitch + a.kick + (help ? this.help.pitch : 0);
    var sy = Math.sin(yaw), cy = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), fx = -sy * cp, fy = sp, fz = -cy * cp;
    var cone = Math.tan(a.spread() * M.DEG * (a.bot ? a.bot.spreadMul : 1)), muz = this.muzzlePos(a, _muz), k = a.perk ? this._perkAim(a) : 1, shot;
    for (var i = 0; i < def.pellets; i++) {
      var r = cone * Math.sqrt(Math.random()), phi = Math.random() * M.TAU, h = Math.cos(phi) * r, v = Math.sin(phi) * r;
      var dx = fx + cy * h + sy * sp * v, dy = fy + cp * v, dz = fz - sy * h + cy * sp * v, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      shot = this.shots.fire(a, def, ex, ey, ez, dx / l, dy / l, dz / l, muz);
      if (a.perk) { shot.mul = k; this._perkGuide(a, shot, dx / l, dy / l, dz / l); }
    }
    if (a.perk) this._perkShot(a, def, ex, ey, ez, fx, fy, fz, muz, k);
    this.fx.muzzle(def.id, muz[0], muz[1], muz[2], fx, fy, fz, isP);
    a.beat = a.beat || { beat: 0, at: 0 };                                                // his bursts keep time, see audio.js
    a.beat.beat = 60 / def.rpm;
    if (isP) {
      this.view.fire(def);
      Audio.play('shot_' + def.id, 0.85, M.rand(0.97, 1.03), a.beat);
      if (def.rpm < 400 || Math.random() < 0.34) this.buzz('light');
    } else {
      if (!this.world.open(ex, ey, ez, muz[0], muz[1], muz[2])) { muz[0] = ex; muz[1] = ey; muz[2] = ez; }      // a barrel pushed into a wall is not heard through it
      Audio.play3d('shot_' + def.id, muz[0], muz[1], muz[2], 0.95, M.rand(0.96, 1.04), a.beat);
    }
    a.lastShotT = this.time;
    a.noise = def.powder || def.kind === 'launcher' ? 45 : 28;
    if (!isP) this.ears.hear(a, 'shot', a.noise); else if (this.coach) this.coach.shot(def); else if (this.yard) this.yard.shot();
  };

  /** A projectile reached a body. q = share of its muzzle energy that is left; zone 0 torso, 1 head, 2 arms and legs. mul, soft: see perks.js. */
  Match.prototype.hitBody = function (o, owner, def, q, zone, x, y, z, dx, dy, dz, mul, soft) {
    var head = zone === 1;
    if (def.push) { var J = def.push * Math.sqrt(q); o.shove(dx * J, Math.max(0, dy) * J, dz * J); }          // momentum goes with the root of the energy
    this.damage(o, def.dmg * q * (head ? def.hs : (zone === 2 ? LIMB : 1)) * (mul || 1), owner, this._hit(def, head, x, y, z, dx, dy, dz, false, soft));
  };

  /** One reused record that travels with a hit: see damage(). */
  Match.prototype._hit = function (def, head, x, y, z, dx, dy, dz, splash, soft) {
    var h = this._info || (this._info = {});
    h.def = def; h.head = head; h.x = x; h.y = y; h.z = z; h.dx = dx; h.dy = dy; h.dz = dz; h.splash = splash; h.soft = soft || '';
    return h;
  };

  /** The fan caught a projectile. */
  Match.prototype.onParry = function (a, p) {
    a.parried = true; a.parryT = Math.max(a.parryT, 0.1);
    this.fx.surfaceHit('bronze', p.x, p.y, p.z, -Math.sin(a.yaw), 0, -Math.cos(a.yaw), p.vx, p.vy, p.vz, 20);
    if (a === this.player) { Audio.play('parry', 0.9, M.rand(0.96, 1.05)); this.buzz('light'); } else Audio.play3d('parry', p.x, p.y, p.z, 1);
  };

  /* ---------------------------------------------------------------- blows */

  /**
   * The blow of a melee weapon is on its way: called every frame of its short active window.
   * True when it met a body or a prop, which ends the stroke.
   */
  Match.prototype.melee = function (a, def) {
    var w = this.world, ox = a.x, oy = a.eyeY(), oz = a.z, hit = false, i, o, d, dx, dy, dz, first = a.meleeNew;
    a.meleeNew = false;
    M.forward(_f, a.yaw, a.pitch);
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (o.team === a.team) continue;
      if (o.echo && this.inReach(a, o.echo, def, _f)) { this.tearEcho(o, _f[0], _f[2]); hit = true; }
      if (!o.alive || !this.inReach(a, o, def, _f)) continue;
      hit = true;
      dx = o.x - ox; dz = o.z - oz; d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (def.aoe) { o.shove(dx / d * 170, 0, dz / d * 170); o.slammed = this.time; o.stun = Math.max(o.stun, def.reel); }
      this.damage(o, def.dmg, a, this._hit(def, false, o.x - dx / d * 0.2, M.clamp(oy - 0.25, o.y + 0.3, o.y + o.h - 0.2), o.z - dz / d * 0.2, dx / d, 0, dz / d, false));
    }
    // bronze within reach rings; a mallet is made for that
    if (first && this.props) {
      d = this.props.sweep(ox, oy, oz, _f[0], _f[1], _f[2], def.reach + 0.3);
      if (d >= 0) {
        var it = this.props.hitItem, J = def.arm * (def.aoe ? 9 : 7);
        this.props.strike(it, ox + _f[0] * d, oy + _f[1] * d, oz + _f[2] * d, _f[0] * J, _f[1] * J, _f[2] * J);
        this.fx.surfaceHit(it.surf, ox + _f[0] * d, oy + _f[1] * d, oz + _f[2] * d, this.props.hitN[0], this.props.hitN[1], this.props.hitN[2], _f[0], _f[1], _f[2], J * 4);
        hit = true;
      }
    }
    if (def.aoe) { if (first) this._slam(a, def); return true; }
    if (hit) {
      if (a === this.player) this.buzz('medium');
      return true;
    }
    if (first) {
      d = w.raycast(ox, oy, oz, _f[0], _f[1], _f[2], def.reach * 0.8);
      if (d >= 0) {
        var s = w.surf[w.hitI];
        this.fx.surfaceHit(s, ox + _f[0] * d, oy + _f[1] * d, oz + _f[2] * d, w.hitN[0], w.hitN[1], w.hitN[2], _f[0], _f[1], _f[2], 12);
        if (w.hitN[1] > 0.7) s = this.lying(s, ox + _f[0] * d, oy + _f[1] * d, oz + _f[2] * d);
        Audio.play3d('hit_' + s, ox + _f[0] * d + w.hitN[0] * 0.1, oy + _f[1] * d + w.hitN[1] * 0.1, oz + _f[2] * d + w.hitN[2] * 0.1, 0.55);      // see knock() in ballistics.js
      }
    }
    return false;
  };

  /** Would a blow of a in the direction f reach the body (or paper double) o? Cloth does not stop it, a wall does unless it can be struck over. */
  Match.prototype.inReach = function (a, o, def, f) {
    var w = this.world, oy = a.eyeY(), dx = o.x - a.x, dy = M.clamp(oy, o.y + 0.2, o.y + o.h - 0.1) - oy, dz = o.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > def.reach + 0.2 || (d > 0.35 && (dx * f[0] + dy * f[1] + dz * f[2]) / d < (def.lunge ? 0.35 : 0.5))) return false;
    return w.open(a.x, oy, a.z, o.x, o.y + o.h * 0.6, o.z) || w.open(a.x, oy, a.z, o.x, o.y + o.h - 0.12, o.z);
  };

  /** The mallet meets the ground: the shock runs through the floor and hits whoever stands on it. Walls and low cover shield as against a blast, and nobody behind the striker feels it. */
  Match.prototype._slam = function (a, def) {
    var w = this.world, x = a.x - Math.sin(a.yaw) * 1.1, z = a.z - Math.cos(a.yaw) * 1.1, y = w.support(x, z, 0.15, a.y + 0.6), i, o, s;
    if (!w.open(a.x, a.y + 0.7, a.z, x, a.y + 0.7, z)) { x = a.x; z = a.z; y = a.y; }
    if (y < a.y - 1.2) y = a.y;
    s = w.supI >= 0 ? w.surf[w.supI] : 'stone';
    this.fx.blast('slam', x, y + 0.03, z, def.aoe);
    this.fx.surfaceHit(s, x, y, z, 0, 1, 0, 0, -1, 0, 220);
    Audio.play3d('slam', x, y, z, 1);
    this.shake(x, y, z, 0.55);
    if (this.props) this.props.blast(x, y + 0.3, z, 4);
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (!o.alive || o.team === a.team || !o.onGround || o.slammed === this.time) continue;
      var dx = o.x - a.x, dz = o.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
      if (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw) > 0.17 * d) continue;                  // more than 100 degrees away from where he looks
      dx = o.x - x; dz = o.z - z; d = Math.sqrt(dx * dx + dz * dz);
      if (d > def.aoe + 0.3 || Math.abs(o.y - y) > 0.5 || !w.open(x, y + 0.4, z, o.x, o.y + 0.6, o.z)) continue;
      d = d || 1;
      var k = 1 - 0.4 * Math.min(1, d / def.aoe);
      o.shove(dx / d * 90, 60, dz / d * 90);
      o.stun = Math.max(o.stun, def.reel * k);
      this.damage(o, def.slam * k, a, this._hit(def, false, o.x, o.y + 0.3, o.z, dx / d, 0.4, dz / d, false));
    }
  };

  /* ------------------------------------------------------------ utilities */

  /** Use the utility. False when it cannot be used now (nothing is spent then). */
  Match.prototype.useUtility = function (a, def) {
    var isP = a === this.player;
    if (def.kind === 'throw') {
      a.tossT = TOSS; a.drawT = TOSS + 0.3;                                  // see letGo
    } else if (def.kind === 'heal') {
      if (a.hp >= a.maxHp) return false;
      a.drinkT = def.drink; a.healLeft = def.heal; a.healRate = def.heal / def.healTime;
      a.reloading = false; a.burstLeft = 0;
      this._voice(a, 'gourd', 0.8);
      if (isP) this.hud.flash(0xe8c070, 0.16);
    } else if (def.kind === 'dash') {
      if (!a.foldEcho()) return false;
      if (a.reloading) a.drawT = 0.55;                                       // the left hand leaves the magazine for that long
      this._paper(a.echo.x, a.echo.y, a.echo.z, 0, 0, 14);
      this._voice(a, 'echo_make', 0.8);
    }
    if (isP) this.buzz('light');
    return true;
  };

  /** The arm has swung: the thing leaves the hand, in the direction of this moment. */
  Match.prototype.letGo = function (a, def) {
    this.shots.toss(a, def, Math.min(1.3, a.throwPitch !== undefined && a.bot ? a.throwPitch : a.pitch + 0.12), Assets.weapon(def.id, a.finishes[def.id] || 'stock'), this.handPos(a, _muz));
    this._voice(a, 'throw', 0.8);
  };

  /** Second tap: trade places with the paper double. */
  Match.prototype.swapEcho = function (a) {
    var e = a.echo, w = this.world, x = a.x, y = a.y, z = a.z;
    // no room there (it is just climbing over something): the paper only rustles
    if (!w.free(e.x, e.z, 0.27, e.y + 0.33, e.y + 1.1)) { this._voice(a, 'robe', 0.6); return; }
    if (!a.swapEcho(Math.max(w.support(x, z, 0.28, y + 0.01), y - 3))) return;
    if (!w.free(a.x, a.z, 0.29, a.y + 0.33, a.y + 1.78)) a.crouching = true;
    this._paper(x, y, z, 0, 0, 24); this._paper(a.x, a.y, a.z, 0, 0, 24);
    if (a === this.player) { Audio.play('echo_swap', 0.9); this.buzz('medium'); } else Audio.play3d('echo_swap', a.x, a.y + 1, a.z, 1);
  };

  /** Any hit tears the double. */
  Match.prototype.tearEcho = function (o, dx, dz) {
    var e = o.echo;
    if (!e) return;
    this._paper(e.x, e.y, e.z, dx, dz, 30);
    Audio.play3d('hit_paper', e.x, e.y + 1, e.z, 1);
    o.echo = null;
  };

  /** A burst of torn paper at body height. */
  Match.prototype._paper = function (x, y, z, dx, dz, e) {
    this.fx.surfaceHit('paper', x, y + 0.6, z, 0, 1, 0, dx, 0, dz, e);
    this.fx.surfaceHit('paper', x, y + 1.2, z, 0, 1, 0, dx, 0, dz, e);
  };

  /** What a does at breast height (or up metres above his feet) goes along with him; opt: see audio.js. */
  Match.prototype._voice = function (a, name, vol, opt, up) {
    if (up === undefined) up = 1.3;
    if (a === this.player) Audio.play(name, vol, 1, opt);
    else if (Audio.from) Audio.from(a, up, name, vol + 0.1, 1, opt);
    else Audio.play3d(name, a.x, a.y + up, a.z, vol + 0.1);
  };

  /** The sound of what a was doing ends with it: a slide, or everything his hands and feet were at. */
  Match.prototype._hush = function (a, word) {
    var who = a === this.player ? null : a;
    if (!Audio.hush) return;
    if (word) Audio.hush(who, word); else { Audio.hush(who, 'slide_'); Audio.hush(who, 'load_'); Audio.hush(who, 'gourd'); }
  };

  /** Advance the paper doubles; their steps rustle, which is what gives them away or lures people. */
  Match.prototype.updateEchoes = function (dt) {
    for (var i = 0; i < this.actors.length; i++) {
      var a = this.actors[i], e = a.echo;
      if (!e) continue;
      var n = Math.floor(e.walkPhase / Math.PI);
      a.updateEcho(dt);
      if (!a.echo) { this._paper(e.x, e.y, e.z, 0, 0, 10); continue; }
      if (Math.floor(e.walkPhase / Math.PI) !== n && e.speed > 1) Audio.play3d('robe', e.x, e.y + 0.3, e.z, 0.55, M.rand(0.95, 1.1));
    }
  };

  /* ---------------------------------------------------------------- blasts */

  Match.prototype.updateProjectiles = function (dt) { this.shots.update(dt); };
  Match.prototype.drawProjectiles = function (r) { this.shots.draw(r); };

  /** Rocket, firecracker or soul bell goes off. Walls and floors shield, cloth does not. */
  Match.prototype.explode = function (x, y, z, def, owner, mul) {
    var w = this.world, bell = def.id === 'stun', rocket = def.kind === 'launcher', R = def.radius, base = (rocket ? def.splash : def.dmg) * (mul || 1), i, o;
    if (bell) {
      this.fx.surfaceHit('bronze', x, y, z, 0, 1, 0, 0, 1, 0, 60);
      Audio.play3d('soul_bell', x, y, z, 1.2);
    } else {
      this.fx.blast(rocket ? 'rocket' : 'cracker', x, y, z, R);
      Audio.play3d(rocket ? 'rocket_blast' : 'cracker', x, y, z, 1.4);
    }
    this.shake(x, y, z, bell ? 0.2 : 1);
    if (this.props) this.props.blast(x, y, z, bell ? 2 : 28);
    this.hold = true;                                                          // nobody has won before everybody has felt it
    for (i = 0; i < this.actors.length; i++) {
      o = this.actors[i];
      if (o.echo && o.team !== owner.team) {
        var ex = o.echo.x - x, ey = o.echo.y + 0.9 - y, ez = o.echo.z - z;
        if (ex * ex + ey * ey + ez * ez < R * R * 0.6 && w.open(x, y + 0.1, z, o.echo.x, o.echo.y + 0.9, o.echo.z)) this.tearEcho(o, ex, ez);
      }
      if (!o.alive) continue;
      var self = o === owner;
      if (o.team === owner.team && !self) continue;
      var cy = o.y + o.h * 0.55, dx = o.x - x, dy = cy - y, dz = o.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R || (!w.open(x, y + 0.12, z, o.x, cy, o.z) && !w.open(x, y + 0.12, z, o.x, o.y + o.h - 0.15, o.z))) continue;
      var k = 1 - Math.pow(d / R, 1.3);
      d = d || 1;
      if (bell) {
        o.stun = Math.max(o.stun, def.stunTime * (0.45 + 0.55 * k));
        if (o === this.player) { Audio.play('stunned', 0.9); this.hud.flash(0xe9d7a8, 0.35); }
      } else o.shove(dx / d * 170 * k, 60 * k, dz / d * 170 * k);              // a push of up to 2.4 m/s, nobody flies
      this.damage(o, Math.max(bell ? def.dmg : 8, base * k) * (self ? 0.4 : 1), owner, this._hit(def, false, o.x - dx / d * 0.2, cy, o.z - dz / d * 0.2, dx / d, dy / d, dz / d, true));
    }
    this.hold = false;
    this.checkRoundEnd();
  };

  /** Camera shake that falls off with distance from the local player. */
  Match.prototype.shake = function (x, y, z, power) {
    var p = this.player, dx = x - p.x, dy = y - p.y, dz = z - p.z, k = power / (1 + (dx * dx + dy * dy + dz * dz) / 60);
    if (k > this.view.shake) this.view.shake = Math.min(1.2, k);
    if (k > 0.3) this.buzz('medium');
  };

  /** The phone answers once to all that happens in the same moment (nine pellets, blow and blast); only a stronger blow adds to it. */
  Match.prototype.buzz = function (kind) {
    var k = kind === 'heavy' ? 3 : (kind === 'medium' ? 2 : 1);
    if (!this.settings.haptics || (this.time - this.buzzT < 0.05 && k <= this.buzzK)) return;
    this.buzzT = this.time; this.buzzK = k;
    P.vibrate(kind);
  };

  /* ---------------------------------------------------------------- damage */

  /**
   * Take health from somebody. info = { def, head, x, y, z, dx, dy, dz, splash }: weapon, place and direction of the hit.
   * Without a place it is a hit on the chest, without a direction the body falls where it stands; no attacker = his own fault.
   */
  Match.prototype.damage = function (target, amount, attacker, info) {
    if (!target.alive || this.phase !== 'live') return;
    attacker = attacker || target; info = info || {};
    var self = target === attacker, isHead = !!info.head, at = info.x === undefined;
    if (target.team === attacker.team && !self) return;
    info = this._hit(info.def || attacker.cur().def, isHead, at ? target.x : info.x, at ? target.y + target.h * 0.7 : info.y, at ? target.z : info.z, info.dx || 0, info.dy || 0, info.dz || 0, !!info.splash, info.soft);
    var soft = info.soft, isP = attacker === this.player && !self, quiet = soft === 'burn' || soft === 'sand', def = info.def, x = info.x, y = info.y, z = info.z;
    // rule variants and the Overdrive buff
    if (!self) {
      if (this.mut.dmg) amount *= this.mut.dmg;
      if (isHead && this.mut.hs) amount *= this.mut.hs;
      if (attacker.overT > 0) amount *= D.OVERDRIVE.dmg;
      if (this.warmup && attacker.team === 'b') amount *= 0.6;
      if (attacker.perk || target.perk || attacker.hitK) amount = this._perkAmount(target, amount, attacker, info);
    }
    amount = Math.max(1, Math.round(amount));
    if (target.ward > 0 || target.guardT > 0 || (target.perk && target.perk.stand > 0)) {
      amount = Math.ceil(this._ward(target, amount, attacker, info));
      if (amount <= 0) { if (target.bot) target.bot.onHurt(attacker); return; }
    }
    if (this.mut.leech && !self && attacker.alive) attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.min(amount, Math.max(0, target.hp)) * this.mut.leech);
    if (!self) attacker.stats.damage += Math.min(amount, target.hp);
    target.hp -= amount;
    if (!quiet) target.hitFlash = 0.14;
    target.lastHurtBy = attacker; if (soft !== 'sand') target.lastHurtT = 0;
    target.damagedThisRound = true;
    if (!quiet) {
      target.healLeft = 0;                                                   // the tea spills
      var h = target.hit;                                                    // for flinching and for the way the body falls
      h.x = x; h.y = y; h.z = z; h.dx = info.dx; h.dy = info.dy; h.dz = info.dz; h.head = isHead; h.amount = amount; h.t = this.time;
      this.fx.bodyHit(x, y, z, info.dx, info.dy, info.dz, target.glowRGB, isHead);
      this._landed(target, attacker, amount, isHead, info);
    }
    if (target.bot) target.bot.onHurt(attacker);
    if (isP) this.hud.damageNumber(target, amount, isHead, soft);
    if (this.coach) { if (isP) this.coach.hit(target, amount + Math.min(0, target.hp), isHead, def.pellets);   // only what was really taken
      else if (target === this.player && !self) this.coach.hurt(attacker, amount + Math.min(0, target.hp)); }
    if (this.yard && !self) { if (isP) this.yard.hit(); else this.yard.hurt(); }
    if (target === this.player) this._hurtMe(attacker, amount, quiet);
    if (target.hp <= 0) this.kill(target, attacker, info);
    if (attacker.perk && !self) this._perkHit(target, amount, attacker, def, isHead, soft, x, y, z);
  };

  /** And for the player when he is the one who takes it. */
  Match.prototype._hurtMe = function (attacker, amount, quiet) {
    this.hud.hurt(attacker, amount);
    if (quiet) return;
    this.view.shake = Math.max(this.view.shake, Math.min(0.6, amount / 60));
    this.view.strike(-Math.min(1, 0.25 + amount / 60), attacker.x - this.player.x, attacker.z - this.player.z);
    this.heat += amount / 160;
    Audio.play('hurt', Math.min(1, 0.5 + amount / 80));
    this.buzz(amount > 40 ? 'heavy' : 'medium');
  };

  Match.prototype.kill = function (target, attacker, info) {
    if (this.trek && this.trek.spare(target, attacker, info)) return;        // refolded, or the end of a warden's chapter
    if (this.yard && this.yard.spare(target)) return;
    target.hp = 0;
    target.alive = false;
    this.tearEcho(target, 0, 0); target.mantle = null; target.keepToss();
    this._hush(target);
    target.stats.deaths++;
    var self = target === attacker, def = info.def;
    if (!self) {
      attacker.stats.kills++;
      if (info.head) attacker.stats.headshots++;
      attacker.stats.bySlot[def.slot] = (attacker.stats.bySlot[def.slot] || 0) + 1;
      attacker.stats.byWeapon[def.id] = (attacker.stats.byWeapon[def.id] || 0) + 1;
    }
    this.roundKills++;
    this.feed.unshift({ killer: self ? null : attacker, victim: target, weapon: def.id, head: !!info.head, t: 0 });
    if (this.feed.length > 5) this.feed.pop();
    target.view.defeat(this.fx, info.dx, info.dz, info.splash ? 9 : (def.kind === 'shotgun' || def.kind === 'sniper' || def.kind === 'melee' ? 8 : 4.5));
    if (target === this.player) {
      Audio.play('defeat', 0.9);
      this.onPlayerDeath(attacker);
    } else {
      Audio.play3d('defeat', target.x, target.y + 1, target.z, 1.2);
      if (attacker === this.player && !self) {
        if (!this.yard) { this.hud.killBanner(target, !!info.head); this._killMedals(target, info); }
        this._foldedOne(target, !!info.head, info.soft);
      }
    }
    this.lastKill = { victim: target, killer: attacker, t: this.time };
    if (attacker.perk && !self) this._perkKill(target, attacker, info.soft);
    if (this.trek) this.trek.folded(target, attacker, info);
    if (this.yard) this.yard.folded(target);
    this.checkRoundEnd();
  };

  /* ------------------------------------------- sounds and marks of movement */

  /** What a foot or a dart meets at (x, y, z) on top of a solid made of surf: surf, or the snow, sand, moss or gravel that lies on it. A film of snow hides stone from the eye, not from the ear. */
  Match.prototype.lying = function (surf, x, y, z) {
    var id = this.mapId, c = surf === 'water' ? '' : GROUND.at(id, x, z, y);
    if (c === 'snow' && GROUND.depth(id, x, z, y) < 0.025) c = '';
    return c || (surf === 'snow' && GROUND.thing(id, x, z, y) ? 'stone' : surf);
  };

  /** The same as part of the name of a sound of feet: step_..., land_..., slide_... */
  Match.prototype.tread = function (surf, x, y, z) { return FLOOR[this.lying(surf, x, y, z)] || 'stone'; };

  /** The scraping of a slide, on what lies there and as loud as it is fast. The recording dies away within a second: its middle follows as long as the slide goes on, piece over piece, or the level would sink in between. */
  Match.prototype.scrape = function (a) {
    var s = this.tread(a.surf, a.x, a.y, a.z), v = Math.sqrt(a.vx * a.vx + a.vz * a.vz);
    this._voice(a, 'slide_' + s, 0.6 * M.clamp(v / 7, 0.35, 1.1), a.slideT > 0 ? { skip: 0.17 } : null, 0.3);
    a.scrapeT = a.slideT + 0.3;
  };

  /** A reload rests while its owner climbs or throws, see busy in actor.js, or the game is paused. So does its sound, and it goes on where the hands go on. */
  Match.prototype._loading = function (a) {
    var rest = a.reloading && (this.paused || a.busy()), k = a.loadK / this.reloadK;
    if (rest && !a.loadRest) this._hush(a, 'load_');
    else if (a.loadRest && !rest && a.reloading) this._voice(a, 'load_' + a.cur().id, 0.7, { skip: a.cur().def.reload - a.reloadT * k, pace: k });
    a.loadRest = rest;
  };

  /** noise = distance in metres at which bots can hear it. */
  Match.prototype.onActorEvent = function (a, ev, arg) {
    var isP = a === this.player, def, s = this.tread(a.surf, a.x, a.y, a.z), k, w;
    switch (ev) {
      case 'step':
        if (a.wade > 0.05) {
          k = M.clamp(a.speed / 5, 0.2, 1);
          this._voice(a, 'wade', isP ? 0.35 * k : 0.8 * k);
          w = this.world.waterAt(a.x, a.z);
          if (w) this.fx.splash(a.x, w.y, a.z, 0.12 + 0.1 * k);
          a.noise = Math.max(a.noise, 6 + a.speed * 2);
          break;
        }
        k = a.crouching ? 0.25 : M.clamp(a.speed / 6, 0.35, 1.1);
        if (a.folded) Audio.play3d('paper_soldier_step', a.x, a.y, a.z, 1.1 * k, M.rand(0.93, 1.07));
        else if (isP) Audio.play('step_' + s, 0.3 * k, M.rand(0.93, 1.07)); else Audio.play3d('step_' + s, a.x, a.y, a.z, 1.1 * k, M.rand(0.93, 1.07));
        // the foot comes down a quarter step ahead of the hips, 10 cm beside the middle
        w = a.side ? 0.1 : -0.1;
        this.fx.footstep(a.surf, a.x + Math.cos(a.yaw) * w + a.vx * 0.05, a.y, a.z - Math.sin(a.yaw) * w + a.vz * 0.05, a.speed > 1 ? M.yawTo(a.vx, a.vz) : a.yaw, a.side, a.speed);
        a.noise = Math.max(a.noise, a.crouching ? 2.5 : 4 + a.speed * 1.5);
        break;
      case 'jump': this._voice(a, 'jump', 0.5); a.noise = Math.max(a.noise, 9); break;
      case 'airjump': this._voice(a, 'robe', 0.7); this._paper(a.x, a.y - 0.6, a.z, 0, 0, 8); break;
      case 'land':
        k = M.clamp(arg / 8, 0.25, 1.1);
        this._voice(a, 'land_' + s, isP ? 0.75 * k : k);
        this.fx.footstep(a.surf, a.x, a.y, a.z, a.yaw, 0, 3 + arg); this.fx.footstep(a.surf, a.x, a.y, a.z, a.yaw, 1, 3 + arg);
        a.noise = Math.max(a.noise, 5 + arg * 1.6);
        break;
      case 'splash':
        w = this.world.waterAt(a.x, a.z);
        this._voice(a, 'splash', Math.min(1, 0.3 + arg * 0.1));
        if (w) this.fx.splash(a.x, w.y, a.z, Math.min(0.9, 0.25 + arg * 0.08));
        a.noise = Math.max(a.noise, 14);
        break;
      case 'slide': this.scrape(a); a.noise = Math.max(a.noise, 14); break;
      case 'slideEnd': this._hush(a, 'slide_'); break;
      case 'mantle': this._voice(a, 'mantle', arg > 0.5 ? 0.6 : 0.3); a.noise = Math.max(a.noise, 9); break;
      case 'mantled': this._voice(a, 'land_' + s, 0.25); break;
      case 'reload': this._voice(a, 'load_' + a.cur().id, 0.7, this.reloadK !== 1 || a.loadK !== 1 ? { pace: a.loadK / this.reloadK } : null); a.noise = Math.max(a.noise, 10); break;
      case 'swap': this._hush(a, 'load_'); this._voice(a, 'robe', isP ? 0.35 : 0.3); break;
      case 'empty': this._voice(a, 'dry', 0.7); break;
      case 'swing':
        def = a.cur().def;
        this._voice(a, 'swing_' + def.id, 0.85);
        if (isP) this.view.swing(def);
        a.meleeNew = true; a.noise = Math.max(a.noise, 8);
        if (def.lunge && a.input.fire) this._lunge(a, def);
        break;
    }
    if (!isP && a.noise > 3 && ev !== 'swap' && ev !== 'empty') this.ears.hear(a, 'step', a.noise);
  };

  /** The fan strikes with a step: only from the ground, only towards somebody who is a step too far away. */
  Match.prototype._lunge = function (a, def) {
    if (!a.onGround) return;
    M.forward(_s, a.yaw, 0);
    var best = def.reach + def.lunge + 0.2;
    for (var i = 0; i < this.actors.length; i++) {
      var o = this.actors[i];
      if (!o.alive || o.team === a.team || Math.abs(o.y - a.y) > 1) continue;
      var dx = o.x - a.x, dz = o.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < best && d > 0.9 && (dx * _s[0] + dz * _s[2]) / d > 0.75) { best = d; a.lungeX = dx / d; a.lungeZ = dz / d; a.lungeT = Math.min(0.24, (d - 0.8) / 5); }
    }
  };
};
