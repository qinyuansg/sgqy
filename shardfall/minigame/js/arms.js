'use strict';
/**
 * Gameplay and physical numbers of every weapon and utility.
 * Names, texts and prices live in data.js, which merges both tables into D.WEAPONS.
 *  kind: auto | semi | burst | shotgun | sniper | launcher | melee | throw | heal | dash
 *  spread values are half-angles in degrees; range = [comfortable distance, longest sensible distance] in metres (bots, auto-fire)
 *  Physics (SI units): v0 = muzzle speed, k = drag per metre (a = -k v^2), mass and len of one projectile, dart = it stands in soft
 *  surfaces, arm = mass of the weapon, powder = propellant mass (0 for spring and string weapons).
 *  dmg is the damage at the muzzle; it falls with the energy that is left, (v / v0)^2.
 *  Derived below: recoil (from momentum), mob (from the mass that has to be carried).
 */
var ARMS = {
  // ---------------- primaries ----------------
  pulsar: {       // Sunspindle: repeating crossbow, 25 g darts
    kind: 'auto', dmg: 18.8, hs: 1.5, rpm: 600, mag: 30, reload: 1.9, pellets: 1, spread: 0.3, moveSpread: 0.65, bloom: 0.12,
    bloomMax: 1.2, adsMul: 0.4, range: [20, 40], zoom: 1.3, v0: 95, k: 0.004, mass: 0.025, len: 0.31, dart: 1, arm: 3.4, powder: 0
  },
  hornet: {       // Swallowtail: light repeating crossbow, short light bolts that slow down quickly
    kind: 'auto', dmg: 15.8, hs: 1.4, rpm: 900, mag: 34, reload: 1.7, pellets: 1, spread: 0.6, moveSpread: 0.48, bloom: 0.1,
    bloomMax: 1.6, adsMul: 0.55, range: [10, 24], zoom: 1.2, v0: 80, k: 0.014, mass: 0.012, len: 0.24, dart: 1, arm: 2.4, powder: 0
  },
  breaker: {      // Bellmouth: nine round shot of 5 g; the bell throws a wall of air with them
    kind: 'shotgun', dmg: 11, hs: 1.25, rpm: 78, mag: 6, reload: 2.3, pellets: 9, spread: 2.5, moveSpread: 0.25, bloom: 0,
    bloomMax: 0, adsMul: 0.8, range: [7, 16], zoom: 1.15, v0: 120, k: 0.012, mass: 0.005, len: 0.009, arm: 3, powder: 0.0035, push: 20
  },
  tricore: {      // Three-Eye: three barrels, one 10 g ball each
    kind: 'burst', dmg: 22, hs: 1.5, rpm: 900, burst: 3, burstGap: 0.36, mag: 27, reload: 2, pellets: 1, spread: 0.21,
    moveSpread: 0.95, bloom: 0.08, bloomMax: 0.7, adsMul: 0.35, range: [24, 45], zoom: 1.45, v0: 150, k: 0.0032, mass: 0.01, len: 0.012, arm: 2.6, powder: 0.0004
  },
  farsight: {     // Inkneedle: long gun, 12 g needle
    kind: 'sniper', dmg: 100, hs: 2, rpm: 56, mag: 5, reload: 2.6, pellets: 1, spread: 2, moveSpread: 1.4, bloom: 0,
    bloomMax: 0, adsMul: 0, range: [40, 60], zoom: 3.6, scope: true, v0: 420, k: 0.0005, mass: 0.012, len: 0.05, arm: 3.6, powder: 0.006
  },
  comet: {        // Firecrow: 0.35 kg paper rocket, leaves the tube at 14 m/s, 52 m/s2 of thrust for 0.6 s; two at the feet decide a duel
    kind: 'launcher', dmg: 68, splash: 120, radius: 4.2, hs: 1, rpm: 66, mag: 3, reload: 2.8, pellets: 1, spread: 0.3,
    moveSpread: 0.3, bloom: 0, bloomMax: 0, adsMul: 0.6, range: [14, 30], zoom: 1.2, v0: 14, k: 0.003, mass: 0.35, len: 0.55, thrust: 52, burn: 0.6, arm: 4.2, powder: 0
  },
  // ---------------- secondaries ----------------
  sidekick: {     // Sparrow: hand crossbow
    kind: 'semi', dmg: 28.8, hs: 1.6, rpm: 330, mag: 12, reload: 1.3, pellets: 1, spread: 0.42, moveSpread: 0.42, bloom: 0.3,
    bloomMax: 1.4, adsMul: 0.5, range: [14, 32], zoom: 1.2, v0: 85, k: 0.0065, mass: 0.018, len: 0.2, dart: 1, arm: 1.3, powder: 0
  },
  zip: {          // Cicada: spring-wound needle pistol, 2.5 g needles
    kind: 'auto', dmg: 13.8, hs: 1.35, rpm: 1050, mag: 22, reload: 1.35, pellets: 1, spread: 0.95, moveSpread: 0.42, bloom: 0.12,
    bloomMax: 1.8, adsMul: 0.6, range: [7, 18], zoom: 1.15, v0: 75, k: 0.02, mass: 0.0025, len: 0.09, dart: 1, arm: 0.9, powder: 0
  },
  verdict: {      // Gavel: heavy bronze hand cannon, 20 g ball
    kind: 'semi', dmg: 56, hs: 1.75, rpm: 115, mag: 6, reload: 2.2, pellets: 1, spread: 0.3, moveSpread: 0.6, bloom: 0.95,
    bloomMax: 1.9, adsMul: 0.4, range: [22, 40], zoom: 1.3, v0: 180, k: 0.0024, mass: 0.02, len: 0.015, arm: 1.7, powder: 0.0013
  },
  // ---------------- melee: reach is measured from the eyes to the body, windup = time until the blow lands ----------------
  shiv: { kind: 'melee', dmg: 50, rate: 0.36, reach: 1.75, windup: 0.08, arm: 0.2 },
  // opening the fan turns projectiles back for `parry` seconds; a stroke that meets nothing leaves the guard open for `miss` seconds
  arcblade: { kind: 'melee', dmg: 75, rate: 0.62, reach: 1.95, windup: 0.14, lunge: 1.3, parry: 0.18, miss: 1, arm: 0.45 },
  // the head hits for dmg, the shock runs `aoe` metres through the ground; whoever is left standing reels for up to `reel` seconds
  quake: { kind: 'melee', dmg: 110, slam: 85, rate: 1.1, reach: 2.1, windup: 0.42, aoe: 2.2, reel: 0.6, arm: 5.5 },
  // ---------------- utility: thrown at v0, bounces, then goes off ----------------
  frag: { kind: 'throw', dmg: 120, radius: 4.2, fuse: 1.7, cd: 14, v0: 13, k: 0.006, mass: 0.28, len: 0.055 },
  stun: { kind: 'throw', dmg: 12, radius: 5.2, fuse: 1.2, stunTime: 2.4, cd: 16, v0: 13, k: 0.006, mass: 0.25, len: 0.055 },
  medi: { kind: 'heal', heal: 60, healTime: 2, drink: 1.2, cd: 20 },
  dash: { kind: 'dash', cd: 7 }
};

var GAS = 1370;     // m/s: powder gas carries this much momentum per kilogram out of the barrel

for (var id in ARMS) {
  var a = ARMS[id];
  if (a.arm) a.mob = 1.04 - 0.012 * a.arm;
  // free recoil speed of the weapon in m/s; the shoulder or the wrists take a quarter of it
  if (a.arm && a.v0) a.recoil = 0.75 * (a.pellets * a.mass * a.v0 + a.powder * GAS) / a.arm;
}

module.exports = ARMS;
