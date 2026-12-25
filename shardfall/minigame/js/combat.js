'use strict';
/**
 * Combat resolution mixed into Match: hitscan shots, projectiles, melee, utilities, damage and kills.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Actor = require('./actor');
var Assets = require('./assets');
var Audio = require('./audio');
var P = require('./platform');

var _f = [0, 0, 0], _m = m4.create();

function falloff(def, dist) {
  var r = def.range;
  if (!r || dist <= r[0]) return 1;
  if (dist >= r[1]) return def.minMul;
  return 1 - (1 - def.minMul) * (dist - r[0]) / (r[1] - r[0]);
}

module.exports = function (Match) {

  /** World-space muzzle position used for tracers and flashes. */
  Match.prototype.muzzlePos = function (a, out) {
    var sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), cp = Math.cos(a.pitch), sp = Math.sin(a.pitch);
    var fx = -sy * cp, fy = sp, fz = -cy * cp, rx = cy, rz = -sy;
    if (a === this.player && this.fpView) {
      var k = 1 - a.ads;
      out[0] = a.x + fx * 0.75 + rx * 0.17 * k;
      out[1] = a.eyeY() + fy * 0.75 - 0.11 * k - 0.03;
      out[2] = a.z + fz * 0.75 + rz * 0.17 * k;
    } else {
      out[0] = a.x + fx * 0.85 + rx * 0.3;
      out[1] = a.y + (a.crouching ? 0.85 : 1.3) + fy * 0.85;
      out[2] = a.z + fz * 0.85 + rz * 0.3;
    }
    return out;
  };

  Match.prototype.shoot = function (a, def) {
    var w = this.world, fx = this.fx, isP = a === this.player;
    var ox = a.x, oy = a.eyeY(), oz = a.z;
    var sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), cp = Math.cos(a.pitch), sp = Math.sin(a.pitch);
    var fwx = -sy * cp, fwy = sp, fwz = -cy * cp;
    var rx = cy, rz = -sy;
    var ux = sy * sp, uy = cp, uz = cy * sp;
    var spread = a.spread() * M.DEG;
    var botMul = a.bot ? a.bot.spreadMul : 1;
    var muz = this.muzzlePos(a, [0, 0, 0]);
    var tr = M.hex(def.tracer || 0xffffff);
    var pellets = def.pellets || 1;
    var hitAny = false;

    for (var p = 0; p < pellets; p++) {
      var ang = Math.tan(spread * botMul) * Math.sqrt(Math.random()), phi = Math.random() * M.TAU;
      var ax = Math.cos(phi) * ang, ay = Math.sin(phi) * ang;
      var dx = fwx + rx * ax + ux * ay, dy = fwy + uy * ay, dz = fwz + rz * ax + uz * ay;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dx /= dl; dy /= dl; dz /= dl;

      if (def.kind === 'launcher') {
        this.projectiles.push({
          type: 'rocket', x: ox + dx * 0.6 + rx * 0.12, y: oy + dy * 0.6 - 0.1, z: oz + dz * 0.6 + rz * 0.12,
          vx: dx * def.projSpeed, vy: dy * def.projSpeed, vz: dz * def.projSpeed, owner: a, def: def, life: 5, spin: 0
        });
        continue;
      }

      var maxT = 220;
      var tw = w.raycast(ox, oy, oz, dx, dy, dz, maxT);
      var nx = w.hitN[0], ny = w.hitN[1], nz = w.hitN[2];
      if (tw < 0) tw = maxT;
      var best = tw, target = null, head = false;
      var fat = (isP && this.settings.aimAssist) ? 0.07 : 0;
      for (var i = 0; i < this.actors.length; i++) {
        var o = this.actors[i];
        if (!o.alive || o.team === a.team) continue;
        var t = o.rayHit(ox, oy, oz, dx, dy, dz, best, fat);
        if (t >= 0 && t < best) { best = t; target = o; head = Actor.hitHead; }
      }
      var ex = ox + dx * best, ey = oy + dy * best, ez = oz + dz * best;
      if (target) {
        hitAny = true;
        this.damage(target, def.dmg * falloff(def, best) * (head ? def.hs : 1), a, { head: head, def: def, x: ex, y: ey, z: ez, dx: dx, dz: dz });
      } else if (tw < maxT) {
        if (p < 4) fx.impact(ex, ey, ez, nx, ny, nz, null);
        if (p === 0) Audio.play3d('tick', ex, ey, ez, 0.5);
      }
      // tracers: every pellet for shotguns would be noisy, draw a few
      if (p < 5) {
        if (def.kind === 'sniper') fx.beam(muz[0], muz[1], muz[2], ex, ey, ez, tr, 0.07, 0, 0.45);
        else fx.beam(muz[0], muz[1], muz[2], ex, ey, ez, tr, pellets > 1 ? 0.025 : 0.035, 260, 0);
      }
    }

    // muzzle flash + sound
    fx.light(muz[0], muz[1], muz[2], def.kind === 'sniper' || def.kind === 'shotgun' ? 7.5 : 5.5, tr, 1.5, 0.09);
    if (isP) {
      this.view.fire(def);
      Audio.play(def.snd, 0.85, 0.96 + Math.random() * 0.08);
      if (this.settings.haptics && (def.rpm < 400 || Math.random() < 0.34)) P.vibrate('light');
    } else {
      fx.spawn(muz[0], muz[1], muz[2], 0, 0, 0, 0.06, 0.35, 0.12, tr[0], tr[1], tr[2], 0.95, 0, 0, 1);
      Audio.play3d(def.snd, a.x, a.y + 1.4, a.z, 0.9, 0.94 + Math.random() * 0.1);
    }
    a.lastShotT = this.time;
    void hitAny;
  };

  Match.prototype.melee = function (a, def) {
    var w = this.world, hit = false;
    var ox = a.x, oy = a.eyeY(), oz = a.z;
    M.forward(_f, a.yaw, a.pitch);
    for (var i = 0; i < this.actors.length; i++) {
      var o = this.actors[i];
      if (!o.alive || o.team === a.team) continue;
      var dx = o.x - ox, dy = (o.y + o.h * 0.6) - oy, dz = o.z - oz;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      var reach = def.aoe ? def.aoe + 0.6 : def.reach + 0.5;
      if (d > reach) continue;
      var dot = d > 0.01 ? (dx * _f[0] + dy * _f[1] + dz * _f[2]) / d : 1;
      if (dot < (def.aoe ? 0.15 : 0.55)) continue;
      if (!w.clear(ox, oy, oz, o.x, o.y + o.h * 0.6, o.z)) continue;
      hit = true;
      this.damage(o, def.dmg, a, { head: false, def: def, x: o.x, y: o.y + o.h * 0.65, z: o.z, dx: dx / (d || 1), dz: dz / (d || 1) });
      if (def.aoe && o.alive) { var k = 7 / (d || 1); o.vx += dx * k; o.vz += dz * k; o.vy = Math.max(o.vy, 5); o.onGround = false; }
    }
    if (def.aoe) {
      var px = ox + _f[0] * 1.8, pz = oz + _f[2] * 1.8;
      this.fx.pulse(px, a.y + 0.15, pz, 2.2, [1, 0.8, 0.45], 18);
      this.fx.dust(px, a.y, pz, 8);
      this.shake(a.x, a.y, a.z, 0.5);
      Audio.play3d('smash', a.x, a.y, a.z, 1);
    }
    if (hit) {
      Audio.play3d('meleehit', a.x, a.y + 1, a.z, 1);
      if (a === this.player && this.settings.haptics) P.vibrate('medium');
    }
  };

  Match.prototype.useUtility = function (a, def) {
    var fx = this.fx, isP = a === this.player;
    if (def.kind === 'throw') {
      M.forward(_f, a.yaw, Math.min(1.3, a.pitch + 0.14));
      var sp = 17;
      this.projectiles.push({
        type: def.id, x: a.x + _f[0] * 0.5, y: a.eyeY() - 0.1 + _f[1] * 0.5, z: a.z + _f[2] * 0.5,
        vx: _f[0] * sp + a.vx * 0.4, vy: _f[1] * sp + 1, vz: _f[2] * sp + a.vz * 0.4, owner: a, def: def, life: def.fuse, spin: 0,
        mesh: Assets.weapon(def.id, a.finishes[def.id] || 'stock')
      });
      if (isP) Audio.play('throw', 0.8); else Audio.play3d('throw', a.x, a.y + 1.4, a.z, 0.9);
    } else if (def.kind === 'heal') {
      a.healLeft = def.heal; a.healRate = def.heal / def.healTime;
      fx.motes(a.x, a.y, a.z, [0.3, 1, 0.6], 16, 0.5);
      if (isP) { Audio.play('heal', 0.8); this.hud.flash(0x51f5a1, 0.25); } else Audio.play3d('heal', a.x, a.y + 1, a.z, 0.9);
    } else if (def.kind === 'dash') {
      var mx = a.input.mx, mz = a.input.mz, ml = Math.sqrt(mx * mx + mz * mz);
      if (ml < 0.2) { mx = -Math.sin(a.yaw); mz = -Math.cos(a.yaw); ml = 1; }
      a.dashX = mx / ml; a.dashZ = mz / ml; a.dashT = 0.2;
      a.sliding = false;
      fx.pulse(a.x, a.y + 0.9, a.z, 1.2, a.glowRGB, 10);
      if (isP) { Audio.play('dash', 0.8); this.view.fovKick = 9; } else Audio.play3d('dash', a.x, a.y + 1, a.z, 0.9);
    }
    if (isP && this.settings.haptics) P.vibrate('light');
  };

  Match.prototype.updateProjectiles = function (dt) {
    var w = this.world, fx = this.fx;
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      p.life -= dt;
      p.spin += dt * 9;
      var rocket = p.type === 'rocket';
      p.vy -= (rocket ? p.def.projGravity : 16) * dt;
      var sx = p.vx * dt, sy = p.vy * dt, sz = p.vz * dt;
      var len = Math.sqrt(sx * sx + sy * sy + sz * sz);
      var dx = sx / (len || 1), dy = sy / (len || 1), dz = sz / (len || 1);
      var done = false;
      if (len > 0.0001) {
        var t = w.raycast(p.x, p.y, p.z, dx, dy, dz, len + 0.12);
        var best = t >= 0 ? t : len + 1, target = null;
        if (rocket) {
          for (var k = 0; k < this.actors.length; k++) {
            var o = this.actors[k];
            if (!o.alive || o.team === p.owner.team) continue;
            var th = o.rayHit(p.x, p.y, p.z, dx, dy, dz, Math.min(best, len + 0.2), 0.12);
            if (th >= 0 && th < best) { best = th; target = o; }
          }
        }
        if (best <= len + 0.12) {
          var hx = p.x + dx * Math.max(0, best - 0.06), hy = p.y + dy * Math.max(0, best - 0.06), hz = p.z + dz * Math.max(0, best - 0.06);
          if (rocket) {
            if (target) this.damage(target, p.def.dmg, p.owner, { head: false, def: p.def, x: hx, y: hy, z: hz, dx: dx, dz: dz });
            this.explode(hx, hy, hz, p.def, p.owner);
            done = true;
          } else {
            // bounce
            var n = w.hitN, vn = p.vx * n[0] + p.vy * n[1] + p.vz * n[2];
            p.vx = (p.vx - 2 * vn * n[0]) * 0.55; p.vy = (p.vy - 2 * vn * n[1]) * 0.55; p.vz = (p.vz - 2 * vn * n[2]) * 0.55;
            if (n[1] > 0.5) { p.vx *= 0.8; p.vz *= 0.8; if (Math.abs(p.vy) < 1.2) p.vy = 0; }
            p.x = hx + n[0] * 0.03; p.y = hy + n[1] * 0.03; p.z = hz + n[2] * 0.03;
            if (Math.abs(vn) > 2) Audio.play3d('bounce', p.x, p.y, p.z, 0.8);
          }
        } else { p.x += sx; p.y += sy; p.z += sz; }
      }
      if (!done) {
        if (rocket) {
          fx.spawn(p.x, p.y, p.z, M.rand(-0.5, 0.5), M.rand(-0.5, 0.5), M.rand(-0.5, 0.5), 0.35, 0.16, 0.4, 1, 0.6, 0.25, 0.8, 0, 1, 1);
          fx.sprite(p.x, p.y, p.z, 0.7, [1, 0.6, 0.25], 0.8);
        } else {
          var gc = p.type === 'stun' ? [0.6, 0.8, 1] : [1, 0.45, 0.3];
          var blink = p.life < 0.6 ? (Math.sin(p.life * 40) > 0 ? 1 : 0.3) : 0.6;
          fx.sprite(p.x, p.y, p.z, 0.32, gc, blink);
        }
        if (p.life <= 0) { this.explode(p.x, p.y + 0.1, p.z, p.def, p.owner); done = true; }
      }
      if (done) this.projectiles.splice(i, 1);
    }
  };

  Match.prototype.drawProjectiles = function (r) {
    for (var i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      m4.fromTranslation(_m, p.x, p.y, p.z);
      if (p.type === 'rocket') {
        m4.rotateY(_m, _m, M.yawTo(p.vx, p.vz));
        m4.rotateX(_m, _m, M.pitchTo(p.vx, p.vy, p.vz) - Math.PI / 2);
        r.draw(Assets.props.rocket, _m, 1);
      } else {
        m4.rotateY(_m, _m, p.spin); m4.rotateX(_m, _m, p.spin * 0.7);
        m4.scale(_m, _m, 1.5, 1.5, 1.5);
        r.draw(p.mesh, _m, 1, null, 0.4);
      }
    }
  };

  Match.prototype.explode = function (x, y, z, def, owner) {
    var w = this.world, fx = this.fx, stun = def.id === 'stun';
    var radius = def.radius, base = def.kind === 'launcher' ? def.splash : def.dmg;
    if (stun) { fx.pulse(x, y, z, radius * 0.8, [0.55, 0.8, 1], 26); fx.explosion(x, y, z, 1.1, [0.5, 0.75, 1]); Audio.play3d('stun', x, y, z, 1.2); }
    else { fx.explosion(x, y, z, Math.max(1.4, radius * 0.36), null); fx.dust(x, y - 0.3, z, 8); Audio.play3d('explode', x, y, z, 1.4); }
    this.shake(x, y, z, stun ? 0.35 : 1);
    for (var i = 0; i < this.actors.length; i++) {
      var o = this.actors[i];
      if (!o.alive) continue;
      var self = o === owner;
      if (o.team === owner.team && !self) continue;
      var cx = o.x, cy = o.y + o.h * 0.55, cz = o.z;
      var dx = cx - x, dy = cy - y, dz = cz - z;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > radius) continue;
      if (!w.clear(x, y + 0.15, z, cx, cy, cz) && !w.clear(x, y + 0.15, z, o.x, o.y + o.h - 0.15, o.z)) continue;
      var k = 1 - Math.pow(d / radius, 1.3);
      if (stun) {
        o.stun = Math.max(o.stun, def.stunTime * (0.45 + 0.55 * k));
        if (o === this.player) this.hud.flash(0xdff3ff, 0.95);
      }
      var push = (stun ? 3 : 9) * k / (d || 1);
      o.vx += dx * push; o.vz += dz * push; o.vy = Math.max(o.vy, 4.5 * k);
      if (k > 0.2 && !stun) o.onGround = false;
      var dmg = Math.max(stun ? def.dmg : 8, base * k) * (self ? 0.4 : 1);
      this.damage(o, dmg, owner, { head: false, def: def, x: cx, y: cy, z: cz, dx: dx / (d || 1), dz: dz / (d || 1), splash: true });
    }
  };

  /** Camera shake that falls off with distance from the local player. */
  Match.prototype.shake = function (x, y, z, power) {
    var p = this.player;
    var dx = x - p.x, dy = y - p.y, dz = z - p.z;
    var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var k = power / (1 + d * d / 60);
    if (k > this.view.shake) this.view.shake = Math.min(1.2, k);
    if (k > 0.3 && this.settings.haptics) P.vibrate('medium');
  };

  Match.prototype.damage = function (target, amount, attacker, info) {
    if (!target.alive || this.phase !== 'live') return;
    var self = target === attacker;
    if (target.team === attacker.team && !self) return;
    // rule mutators and the Overdrive buff
    if (!self) {
      if (this.mut.dmg) amount *= this.mut.dmg;
      if (info.head && this.mut.hs) amount *= this.mut.hs;
      if (attacker.overT > 0) amount *= D.OVERDRIVE.dmg;
    }
    amount = Math.max(1, Math.round(amount));
    if (this.mut.leech && !self && attacker.alive) attacker.hp = Math.min(D.MAX_HP, attacker.hp + Math.min(amount, Math.max(0, target.hp)) * this.mut.leech);
    target.hp -= amount;
    target.hitFlash = 0.14;
    target.lastHurtBy = attacker; target.lastHurtT = 0;
    target.damagedThisRound = true;
    target.healLeft = 0;
    if (!self) attacker.stats.damage += Math.min(amount, amount + Math.min(0, target.hp));
    var fx = this.fx, isHead = !!info.head;
    fx.hitSparks(info.x, info.y, info.z, info.dx || 0, 0, info.dz || 0, target.glowRGB, isHead);
    if (target.bot) target.bot.onHurt(attacker);

    if (attacker === this.player && !self) {
      this.hud.hitMarker(isHead, target.hp <= 0);
      this.hud.damageNumber(target, amount, isHead);
      Audio.play(isHead ? 'headshot' : 'hit', isHead ? 0.7 : 0.55, 0.95 + Math.random() * 0.1);
    }
    if (target === this.player) {
      this.hud.hurt(attacker, amount);
      this.view.shake = Math.max(this.view.shake, Math.min(0.6, amount / 60));
      Audio.play('hurt', Math.min(1, 0.5 + amount / 80));
      if (this.settings.haptics) P.vibrate(amount > 40 ? 'heavy' : 'medium');
    }
    if (target.hp <= 0) this.kill(target, attacker, info);
  };

  Match.prototype.kill = function (target, attacker, info) {
    target.hp = 0;
    target.alive = false;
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
    var dx = info.dx || 0, dz = info.dz || 0;
    target.view.defeat(this.fx, dx, dz, info.splash ? 9 : (def.kind === 'shotgun' || def.kind === 'sniper' || def.kind === 'melee' ? 8 : 4.5));
    this.fx.pulse(target.x, target.y + 1, target.z, 1.4, target.glowRGB, 14);
    Audio.play3d('kill', target.x, target.y + 1, target.z, 1.3);
    if (target === this.player) {
      Audio.play('death', 0.9);
      this.onPlayerDeath(attacker);
    } else if (attacker === this.player && !self) {
      Audio.play('kill', 0.7);
      this.hud.killBanner(target, !!info.head);
      this._killMedals(target, info);
      if (this.settings.haptics) P.vibrate('heavy');
    }
    this.lastKill = { victim: target, killer: attacker, t: this.time };
    this.checkRoundEnd();
  };

  Match.prototype.onActorEvent = function (a, ev, arg) {
    var isP = a === this.player;
    switch (ev) {
      case 'jump': if (isP) Audio.play('jump', 0.5); else Audio.play3d('jump', a.x, a.y, a.z, 0.6); break;
      case 'djump':
        if (isP) { Audio.play('djump', 0.55); this.view.fovKick = Math.max(this.view.fovKick || 0, 3); } else Audio.play3d('djump', a.x, a.y, a.z, 0.7);
        this.fx.pulse(a.x, a.y + 0.1, a.z, 0.7, a.glowRGB, 8);
        break;
      case 'land':
        if (isP) { Audio.play('land', Math.min(1, arg / 12)); } else Audio.play3d('land', a.x, a.y, a.z, 0.8);
        this.fx.dust(a.x, a.y, a.z, arg > 9 ? 6 : 3);
        break;
      case 'step':
        if (isP) Audio.play(Math.random() < 0.5 ? 'step1' : 'step2', 0.22, 0.9 + Math.random() * 0.2);
        else Audio.play3d(Math.random() < 0.5 ? 'step1' : 'step2', a.x, a.y, a.z, 1.1, 0.9 + Math.random() * 0.2);
        break;
      case 'slide': if (isP) Audio.play('slide', 0.6); else Audio.play3d('slide', a.x, a.y, a.z, 0.8); this.fx.dust(a.x, a.y, a.z, 4); break;
      case 'pad':
        if (isP) { Audio.play('pad', 0.8); this.view.fovKick = 10; if (this.settings.haptics) P.vibrate('medium'); } else Audio.play3d('pad', a.x, a.y, a.z, 1);
        this.fx.pulse(a.x, a.y + 0.2, a.z, 1.3, [0.3, 1, 0.75], 14);
        break;
      case 'reload': if (isP) Audio.play('reload', 0.7); else Audio.play3d('reload', a.x, a.y + 1, a.z, 0.7); break;
      case 'swap': if (isP) Audio.play('swap', 0.5); break;
      case 'empty': if (isP) Audio.play('empty', 0.7); break;
      case 'swing':
        var def = a.cur().def;
        if (isP) { Audio.play(def.snd, 0.8); this.view.swing(def); } else Audio.play3d(def.snd, a.x, a.y + 1.2, a.z, 1);
        if (def.lunge) {
          // lunge toward the closest enemy in front
          M.forward(_f, a.yaw, 0);
          var best = null, bd = def.lunge;
          for (var i = 0; i < this.actors.length; i++) {
            var o = this.actors[i];
            if (!o.alive || o.team === a.team) continue;
            var dx = o.x - a.x, dz = o.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
            if (d < bd && d > 1.6 && (dx * _f[0] + dz * _f[2]) / d > 0.8) { bd = d; best = o; }
          }
          if (best) { a.dashX = (best.x - a.x) / bd; a.dashZ = (best.z - a.z) / bd; a.dashT = Math.min(0.16, (bd - 1.4) / 22); }
        }
        break;
    }
  };
};
