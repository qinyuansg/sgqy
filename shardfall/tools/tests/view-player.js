'use strict';
/**
 * A courier reduced to what the first-person view reads, with the timers of actor.js, plus a stand-in match. Tests and pictures drive it:
 *   var g = P.game({ primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' }), p = g.player, view = new View(g);
 *   view.reset(p);  p.input.fire = true;  g.step(1 / 60, view);
 * Runs in Node and in the browser.
 */
var D = require('../../minigame/js/data');
var Assets = require('../../minigame/js/assets');
var Rig = require('./view-rig');

var RUN = 5.2, SPRINT = 7.2, CRAWL = 2.1, TOSS = 0.15, PARRY = 0.18, LOST = 1;      // the last two belong to the fan: time it stays open as a guard, time lost by a stroke in the air

/** Put stand-in models and arms behind Assets. real = { models: {name: model}, skins: {id: skin} } from view-rig.read() wins. */
function standIns(real) {
  var ars = Rig.arsenal(), skins = {}, k;
  skins.hands_ibis = Rig.arms(Rig.ROBES.ibis); skins.hands_hart = Rig.arms(Rig.ROBES.hart);
  if (real) { for (k in real.models) ars[k] = real.models[k]; for (k in real.skins) skins[k] = real.skins[k]; }
  Assets.MODEL = null;
  Assets.model = function (n) { return ars[n] || null; };
  Assets.skin = function (id) { return skins[id] || null; };
  Assets.pose = Rig.pose;
  Assets.weapon = function () { return null; };
  if (!Assets.colours) Assets.colours = function () { return { tint: null, metalTint: null, em: null, gloss: 0 }; };
  return { models: ars, skins: skins };
}

function Player(ids) {
  this.courier = 'ibis'; this.palette = 'glacier'; this.finishes = {};
  this.slots = [ids.primary, ids.secondary, ids.melee].map(function (id) { var d = D.WEAPONS[id]; return { id: id, def: d, ammo: d.mag || 0, mesh: null }; });
  this.util = { id: ids.utility, def: D.WEAPONS[ids.utility], cd: 0 };
  this.input = { mx: 0, mz: 0, jump: false, crouch: false, fire: false, ads: false, reload: false, slot: -1, util: false };
  this.hit = { dx: 0, dz: 0, amount: 0, head: false };
  this.reset();
}
Player.prototype.reset = function () {
  this.x = this.y = this.z = this.vx = this.vy = this.vz = this.yaw = this.pitch = this.kick = 0;
  this.eye = 1.62; this.stepUp = 0; this.landDip = 0; this.dipV = 0; this.walkPhase = 0; this.speed = 0; this.side = 0;
  this.onGround = true; this.crouching = this.sliding = this.sprinting = false; this.wade = 0; this.mantle = null; this.alive = true;
  this.slot = 0; this.swapT = 0; this.reloadT = 0; this.reloading = false; this.ads = 0; this.fireT = 0; this.stun = 0; this.drinkT = 0; this.drawT = 0; this.tossT = 0; this.tossed = 0;
  this.meleeT = 0; this.meleeHit = -1; this.meleeOn = 0; this.lastHurtT = 99; this.echo = null; this.wantSprint = false; this.util.cd = 0;
};
Player.prototype.cur = function () { return this.slots[this.slot]; };
Player.prototype.eyeY = function () { return this.y + this.eye - this.stepUp - this.landDip; };

/** A stand-in match: world without walls (set world.wall to a distance), settings, the player. */
function game(ids) {
  var g = { player: new Player(ids), settings: {}, reloadK: 1, onTarget: false, time: 0,
    world: { wall: -1, hitI: 0, raycast: function () { return this.wall; } }, shots: 0, view: null };
  g.step = function (dt, view) { step(g, g.player, dt, view); view.update(dt, g.player); g.time += dt; };
  /** n frames of 1/hz seconds; fn(frame) before each */
  g.run = function (sec, view, hz, fn) { var n = Math.round(sec * (hz || 60)); for (var i = 0; i < n; i++) { if (fn) fn(i); g.step(1 / (hz || 60), view); } };
  return g;
}

function damp(a, b, r, dt) { return a + (b - a) * (1 - Math.exp(-r * dt)); }

function step(g, p, dt, view) {
  var inp = p.input, s = p.cur(), def = s.def, m = p.mantle, top, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), wx, wz, k, busy;
  /* body */
  if (m) {
    m.t += dt; k = Math.min(1, m.t / m.dur);
    p.y = m.y0 + (m.y1 - m.y0) * Math.min(1, k / 0.64);
    k = Math.max(0, (k - 0.4) / 0.6); p.x = m.x0 + m.dx * m.d * k; p.z = m.z0 + m.dz * m.d * k; p.vx = m.dx * 1.5; p.vz = m.dz * 1.5; p.vy = 0; p.onGround = false;
    if (m.t >= m.dur) { p.mantle = null; p.onGround = true; p.baseY = p.y; }
  } else {
    k = Math.sqrt(inp.mx * inp.mx + inp.mz * inp.mz);
    p.sprinting = p.wantSprint && k > 0.5 && inp.mz < -0.5 && !inp.fire && p.ads < 0.3 && p.onGround;
    p.sliding = !!p.wantSlide && p.onGround; p.crouching = inp.crouch || p.sliding;
    top = p.sliding ? 6 : (inp.crouch ? CRAWL : (p.sprinting ? SPRINT : RUN)) * Math.min(1, k) * (p.ads > 0.3 ? 0.62 : 1) * (1 - 0.45 * Math.min(1, (p.wade || 0) / 0.3));
    wx = k ? (inp.mx * cy + inp.mz * sy) / k * top : 0; wz = k ? (-inp.mx * sy + inp.mz * cy) / k * top : 0;
    if (p.onGround) { k = 32 * dt; top = Math.sqrt((wx - p.vx) * (wx - p.vx) + (wz - p.vz) * (wz - p.vz)); k = top > k ? k / top : 1; p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (inp.jump && p.onGround) { p.vy = 3.55; p.onGround = false; }
    inp.jump = false;
    if (!p.onGround) {
      p.y += p.vy * dt; p.vy -= 9.81 * dt;
      if (p.y <= (p.baseY || 0)) { p.y = p.baseY || 0; p.dipV = Math.min(9, p.dipV - p.vy * 0.8); p.vy = 0; p.onGround = true; }
    }
  }
  p.speed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  p.eye = damp(p.eye, p.sliding ? 0.8 : (p.crouching ? 1.05 : 1.62), 15, dt);
  k = (p.dipV + 12 * p.landDip) * dt; top = Math.exp(-12 * dt); p.landDip = (p.landDip + k) * top; p.dipV = (p.dipV - 12 * k) * top;
  if (p.onGround && !p.sliding && p.speed > 0.5) { p.walkPhase += Math.PI * (1.9 + Math.max(0, Math.min(1, (p.speed - 1.2) / 6))) * dt; p.side = Math.floor(p.walkPhase / Math.PI - 0.3) & 1; }
  /* hands */
  if (p.fireT > 0) p.fireT -= dt;
  if (p.swapT > 0) p.swapT -= dt;
  if (p.util.cd > 0) p.util.cd -= dt;
  if (p.drinkT > 0) p.drinkT -= dt;
  if (p.drawT > 0) p.drawT -= dt;
  if (p.meleeT > 0) {
    p.meleeT -= dt; if (p.meleeHit >= 0) p.meleeHit -= dt;
    if (p.meleeHit < 0 && p.meleeOn > 0) { p.meleeOn = g.air ? p.meleeOn - dt : 0; if (g.air && p.meleeOn <= 0 && def.id === 'arcblade') p.fireT = LOST; }       // `air`: the blows meet nothing
  }
  if (p.stun > 0) p.stun -= dt;
  if (p.tossT > 0) {
    p.tossT -= dt;
    if (p.stun > 0 || !p.alive) { p.tossT = p.drawT = 0; p.util.cd = 1; } else if (p.tossT <= 1e-6) { p.tossT = 0; p.tossed++; }
  }
  p.lastHurtT += dt; p.kick = damp(p.kick, 0, 9, dt);
  busy = p.drinkT > 0 || p.drawT > 0 || !!m;
  if (inp.slot >= 0 && inp.slot !== p.slot) { p.slot = inp.slot; s = p.cur(); def = s.def; p.swapT = def.kind === 'melee' ? 0.22 : 0.3; p.reloading = false; }
  inp.slot = -1;
  if (p.reloading && !busy) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloading = false; s.ammo = def.mag; } }
  if (inp.reload) { if (!p.reloading && def.mag && p.swapT <= 0) { p.reloading = true; p.reloadT = def.reload * g.reloadK; } inp.reload = false; }
  k = inp.ads && def.kind !== 'melee' && !p.reloading && p.swapT <= 0 && !busy ? 1 : 0;
  p.ads = damp(p.ads, k, def.scope ? 11 : 16, dt); if (Math.abs(p.ads - k) < 0.01) p.ads = k;
  if (inp.util) {
    inp.util = false;
    if (p.util.cd <= 0 && !busy) { p.util.cd = p.util.def.cd; k = p.util.def.kind; if (k === 'throw') { p.tossT = TOSS; p.drawT = TOSS + 0.3; } if (k === 'dash' && p.reloading) p.drawT = 0.55; if (k === 'heal') { p.drinkT = p.util.def.drink || 1.2; p.reloading = false; } }
  }
  if (p.swapT > 0 || busy) return;
  if (def.kind === 'melee') {
    k = def.id === 'arcblade' && inp.ads && !inp.fire;
    if (p.fireT <= 0 && (inp.fire || k)) { p.meleeT = def.rate; p.fireT = k ? PARRY + LOST : def.rate; p.meleeHit = k ? -1 : (def.windup || 0.14); p.meleeOn = k ? 0 : 0.1; view.swing(def); }
  } else if (inp.fire && p.fireT <= 0 && !p.reloading) {
    if (s.ammo > 0) { s.ammo--; g.shots++; view.fire(def); p.kick = Math.min(0.09, p.kick + (def.recoil || 0.4) * 0.011); p.fireT += 60 / def.rpm; } else { p.reloading = true; p.reloadT = def.reload * g.reloadK; }
  }
}

/** Climb a ledge of height h straight ahead. */
Player.prototype.climb = function (h) {
  var dx = -Math.sin(this.yaw), dz = -Math.cos(this.yaw);
  this.mantle = { t: 0, dur: 0.35 + 0.2 * Math.max(0, Math.min(1, (h - 0.45) / 1.1)), y0: this.y, y1: this.y + h, x0: this.x, z0: this.z, dx: dx, dz: dz, d: 0.46, rise: 0.64, over: 0.3, vault: false };
};
Player.prototype.hurt = function (amount, dx, dz, head) { this.hit.dx = dx; this.hit.dz = dz; this.hit.amount = amount; this.hit.head = !!head; this.lastHurtT = 0; };

module.exports = { game: game, standIns: standIns, Player: Player };
