'use strict';
/**
 * Gameplay numbers of every weapon and utility: damage, handling and ballistics.
 * Names, texts and prices live in data.js, which merges both tables into D.WEAPONS.
 *  kind: auto | semi | burst | shotgun | sniper | launcher | melee | throw | heal | dash
 *  spread values are half-angles in degrees, range = [falloff start, falloff end] in metres.
 */
module.exports = {
  // ---------------- primaries ----------------
  pulsar: {
    kind: 'auto', dmg: 16, hs: 1.5, rpm: 600, mag: 30, reload: 1.9, pellets: 1, spread: 0.5, moveSpread: 1.1, bloom: 0.2,
    bloomMax: 2, adsMul: 0.4, recoil: 0.5, range: [20, 48], minMul: 0.6, zoom: 1.3, mob: 1, snd: 'rifle', tracer: 0x66e6ff
  },
  hornet: {
    kind: 'auto', dmg: 11.5, hs: 1.4, rpm: 900, mag: 34, reload: 1.7, pellets: 1, spread: 1, moveSpread: 0.8, bloom: 0.17,
    bloomMax: 2.6, adsMul: 0.55, recoil: 0.35, range: [10, 26], minMul: 0.45, zoom: 1.2, mob: 1.06, snd: 'smg',
    tracer: 0xffe066
  },
  breaker: {
    kind: 'shotgun', dmg: 9.5, hs: 1.25, rpm: 78, mag: 6, reload: 2.3, pellets: 9, spread: 4, moveSpread: 0.4, bloom: 0,
    bloomMax: 0, adsMul: 0.8, recoil: 2.6, range: [7, 18], minMul: 0.25, zoom: 1.15, mob: 0.98, snd: 'shotgun',
    tracer: 0xffb066
  },
  tricore: {
    kind: 'burst', dmg: 19, hs: 1.5, rpm: 900, burst: 3, burstGap: 0.34, mag: 27, reload: 2, pellets: 1, spread: 0.35,
    moveSpread: 1.2, bloom: 0.14, bloomMax: 1.2, adsMul: 0.35, recoil: 0.55, range: [24, 55], minMul: 0.65, zoom: 1.45, mob: 1,
    snd: 'burst', tracer: 0x8cff9a
  },
  farsight: {
    kind: 'sniper', dmg: 90, hs: 2, rpm: 46, mag: 5, reload: 2.6, pellets: 1, spread: 3.4, moveSpread: 2.4, bloom: 0,
    bloomMax: 0, adsMul: 0, recoil: 3.2, range: [60, 120], minMul: 0.85, zoom: 3.6, scope: true, mob: 0.94, snd: 'sniper',
    tracer: 0xff7de6
  },
  comet: {
    kind: 'launcher', dmg: 70, splash: 80, radius: 4.5, hs: 1, rpm: 55, mag: 3, reload: 2.8, pellets: 1, spread: 0.4,
    moveSpread: 0.5, bloom: 0, bloomMax: 0, adsMul: 0.6, recoil: 2.8, range: [100, 200], minMul: 1, zoom: 1.2, mob: 0.93,
    snd: 'launch', tracer: 0xff9a3d, projSpeed: 42, projGravity: 4
  },
  // ---------------- secondaries ----------------
  sidekick: {
    kind: 'semi', dmg: 24, hs: 1.6, rpm: 330, mag: 12, reload: 1.3, pellets: 1, spread: 0.7, moveSpread: 0.7, bloom: 0.5,
    bloomMax: 2.4, adsMul: 0.5, recoil: 0.9, range: [14, 34], minMul: 0.55, zoom: 1.2, mob: 1.08, snd: 'pistol',
    tracer: 0x9fe8ff
  },
  zip: {
    kind: 'auto', dmg: 10, hs: 1.35, rpm: 1050, mag: 22, reload: 1.35, pellets: 1, spread: 1.6, moveSpread: 0.7, bloom: 0.2,
    bloomMax: 3, adsMul: 0.6, recoil: 0.4, range: [7, 20], minMul: 0.4, zoom: 1.15, mob: 1.1, snd: 'smg2', tracer: 0xfff09a
  },
  verdict: {
    kind: 'semi', dmg: 56, hs: 1.75, rpm: 115, mag: 6, reload: 2.2, pellets: 1, spread: 0.5, moveSpread: 1, bloom: 1.6,
    bloomMax: 3.2, adsMul: 0.4, recoil: 2.4, range: [22, 50], minMul: 0.6, zoom: 1.3, mob: 1.04, snd: 'heavy',
    tracer: 0xffc266
  },
  // ---------------- melee ----------------
  shiv: {
    kind: 'melee', dmg: 50, rate: 0.36, reach: 2.6, windup: 0.08, mob: 1.16, snd: 'slash'
  },
  arcblade: {
    kind: 'melee', dmg: 75, rate: 0.62, reach: 3, windup: 0.12, lunge: 6, mob: 1.1, snd: 'slash2'
  },
  quake: {
    kind: 'melee', dmg: 110, rate: 1.1, reach: 3.2, windup: 0.28, aoe: 3.2, mob: 1.02, snd: 'smash'
  },
  // ---------------- utility ----------------
  frag: {
    kind: 'throw', dmg: 120, radius: 5.5, fuse: 1.7, cd: 14, snd: 'throw'
  },
  stun: {
    kind: 'throw', dmg: 12, radius: 6.5, fuse: 1.2, stunTime: 2.4, cd: 16, snd: 'throw'
  },
  medi: {
    kind: 'heal', heal: 60, healTime: 2.2, cd: 20, snd: 'heal'
  },
  dash: {
    kind: 'dash', cd: 7, snd: 'dash'
  }
};
