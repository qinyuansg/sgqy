'use strict';
/**
 * What the first-person view knows about every weapon: where it is held, how the hands lie on it, how it is loaded, drawn, swung
 * and thrown. Pure data: view.js plays it, hands.js turns grips into arms.
 *
 * Units: metres, degrees, seconds.
 *   place   [x, y, z, pitch, yaw, roll]  view space (+x right, +y up, -z forwards); pitch + = muzzle up, yaw + = muzzle left, roll + = top to the left
 *   grip    { p: palm centre on the surface, r: [rake, turn, roll] of the canonical hand axes (hands.js), f: finger pose }
 *           relative to the socket (R: GripR = origin of the model, L: GripL); written for the real left hand, finger poses are mirrored
 *           neck: 1 = the neck of a stock instead of a pistol grip: the palm lies at p, the thumb along the wood
 *   st      stations of the hands on the weapon: { on: node or 'body', p, r, at: which point of the hand lies at p ('palm', 'pinch', 'fist'),
 *           f: finger pose that `at` belongs to, alt: where the node would be on a model without it, still: 1 = ignore the clip,
 *           fit: 1 = let view-fit.js close the hand around the node (or around the piece `of` it belongs to), free: how far it may shift the hand (m),
 *           turn: share (0..1) by which the wrist turns along when the node turns; without it the hand is fixed to the node }
 *   w keys  [t, x, y, z, pitch, yaw, roll]  offset of the weapon: moved in view axes, turned about the right grip
 *   l keys  [t, stop, finger pose]          where the left hand is (r keys: the right one). stop = 'grip', a station, a place of PLACES or
 *           [x, y, z, pitch, yaw, roll] in view space; ':name' adds a SHIFT. In between the hand travels in an arc, opens and closes
 *   k keys  [t, x, y, z, pitch, yaw, roll]  shocks (m/s, deg/s): something snaps home, the weapon answers
 *   drop | out: [from, to], bring, seat     times at which the hand has the exchangeable piece (`part`) of the weapon. It is out of the picture at
 *           `bring`: there one piece takes the place of the other. seat: 0 = it stays where it is
 *   prop    { model, n: how many, from, to: seconds between which it is seen, hold: as in BELT, into: [from, place in the model] }   small things between the
 *           fingers; with `into` they glide from the hand to that place, where the weapon hides them
 *   elbow   direction (from the wrist, view axes) in which the left elbow is held meanwhile, elbowR the right one
 *   clip    [[time, time in the model's clip], ...]   keeps the mechanism of the model in step with hands and sounds
 *   fill    { on: node whose height shows the shots that are left, low: height of the empty one, full: time from which it is full }
 *   spin    [[node, axis x, y, z, [[time, degrees], ...]], ...]   turns nodes for which the model has no fitting clip
 * Key times are those of the reload sounds (tools/audio/arms.py); they stretch when the simulation's reload takes longer or shorter.
 */
var H = require('./hands');
var pose = H.pose;

/* ------------------------------------------------------------- fingers */

/** Right hand: index [spread, knuckle, middle, end], middle, ring, little [spread, knuckle, rest], thumb [bone, next bone, pad, end bend]. */
var OPEN = [[-0.45, 0.62, -0.64], [-0.34, 0.5, -0.8], [-0.5, -0.8, -0.1], 6];
var WRAP = [[-0.74, 0.36, -0.57], [-0.42, 0.02, -0.91], [0.86, -0.42, -0.1], 24];
var FINGERS = {
  open: pose([4, 6, 12, 6], [0, 8, 16], [-4, 11, 20], [-10, 13, 22], OPEN),
  relaxed: pose([3, 20, 26, 14], [0, 26, 34], [-3, 30, 38], [-7, 33, 40], [[-0.5, 0.5, -0.7], [-0.4, 0.28, -0.87], [-0.4, -0.85, 0.1], 14]),
  reach: pose([5, 14, 22, 12], [1, 18, 28], [-4, 22, 32], [-10, 24, 34], [[-0.72, 0.42, -0.55], [-0.62, 0.3, -0.72], [0.3, -0.8, -0.2], 10]),
  fist: pose([1, 62, 82, 50], [0, 66, 88], [0, 70, 90], [0, 72, 90], WRAP),
  /* right hand on a stock, index finger straight along the guard / on the trigger / pressing it */
  ready: pose([6, 12, 16, 8], [0, 50, 66], [0, 54, 68], [-2, 57, 68], WRAP),
  hold: pose([3, 32, 46, 26], [0, 50, 66], [0, 54, 68], [-2, 57, 68], WRAP),
  shoot: pose([3, 36, 64, 36], [0, 51, 67], [0, 55, 69], [-2, 58, 69], WRAP),
  /* the same on the neck of a long stock: too thick to reach around, the thumb lies forwards along the wood */
  stock: pose([3, 32, 46, 26], [0, 50, 66], [0, 54, 68], [-2, 57, 68], [[-0.15, 0.68, -0.72], [-0.08, 0.42, -0.9], [-0.97, -0.2, 0.05], 6]),
  /* left hand: under a fore-end, around the other fist, around a bar */
  cradle: pose([5, 44, 38, 20], [1, 48, 44], [-3, 50, 46], [-8, 50, 46], [[-0.62, 0.62, -0.48], [-0.86, 0.3, -0.42], [0.3, -0.85, -0.2], 18]),
  around: pose([2, 44, 50, 30], [0, 48, 58], [-1, 50, 60], [-3, 52, 60], [[-0.5, 0.55, -0.67], [-0.24, 0.16, -0.96], [-0.2, -0.95, 0.1], 10]),
  bar: pose([1, 56, 70, 42], [0, 60, 78], [0, 62, 80], [-1, 64, 80], [[-0.7, 0.42, -0.58], [-0.8, -0.32, -0.5], [0.5, -0.5, 0.7], 34]),
  /* small things between thumb and fingertips, things in the palm */
  pinch: pose([0, 48, 52, 22], [0, 52, 58], [-1, 50, 60], [-4, 48, 58], [[-0.8, 0.28, -0.53], [-0.7, 0.02, -0.71], [0.5, 0.3, -0.8], 12]),
  /* the same, opened a little to take hold again */
  loose: pose([2, 36, 40, 16], [0, 42, 48], [-1, 54, 62], [-4, 54, 60], [[-0.72, 0.46, -0.52], [-0.58, 0.24, -0.78], [0.4, 0.4, -0.82], 8]),
  thumb: pose([0, 30, 34, 12], [-1, 36, 40], [-1, 50, 58], [-4, 52, 58], [[-0.72, 0.3, -0.62], [-0.45, -0.1, -0.89], [0.5, 0.3, -0.8], 4]),
  drum: pose([8, 36, 34, 22], [2, 38, 38], [-4, 40, 40], [-10, 42, 42], [[-0.82, 0.42, -0.39], [-0.9, 0.16, -0.4], [0.2, -0.5, -0.8], 22]),
  tube: pose([2, 50, 56, 34], [0, 54, 64], [-1, 56, 66], [-3, 58, 66], [[-0.76, 0.42, -0.5], [-0.72, -0.12, -0.68], [0.7, -0.62, 0.1], 26]),
  gourd: pose([6, 34, 38, 22], [1, 38, 44], [-3, 42, 48], [-8, 46, 50], [[-0.82, 0.46, -0.35], [-0.88, 0.02, -0.48], [0.6, -0.5, -0.5], 18]),
  /* flat on an edge while climbing */
  edge: pose([5, 40, 26, 14], [1, 42, 30], [-4, 43, 32], [-10, 44, 34], [[-0.4, 0.74, -0.54], [-0.3, 0.66, -0.69], [-0.4, -0.7, -0.4], 8]),
  /* handles of hand weapons */
  knife: pose([2, 46, 62, 34], [0, 58, 78], [0, 62, 80], [-1, 65, 80], [[-0.72, 0.5, -0.48], [-0.6, 0.16, -0.78], [0.62, -0.72, -0.1], 20]),
  fan: pose([2, 44, 56, 32], [0, 54, 74], [0, 58, 76], [-1, 60, 76], [[-0.68, 0.56, -0.47], [-0.52, 0.42, -0.74], [0.6, -0.72, -0.1], 14]),
  shaft: pose([1, 56, 72, 42], [0, 60, 80], [0, 63, 82], [-1, 66, 82], [[-0.72, 0.4, -0.57], [-0.8, -0.3, -0.52], [0.5, -0.52, 0.68], 34])
};

/* ----------------------------------------------------- ways of holding */

/**
 * Offsets that depend only on the kind of weapon (place format): sprint, low = lowered (climbing, drinking), crouch, slide,
 * wall = drawn back in front of a wall, wade = in knee-deep water (closer to the body); `bob` = how much of the body's motion reaches the weapon.
 */
var STANCE = {
  /* both hands on a long weapon: carried across the chest when sprinting */
  long: { sprint: [-0.07, -0.035, 0.075, -10, 40, 16], low: [0.02, -0.17, 0.05, -34, 14, 10], crouch: [-0.008, 0.004, 0.012, 0, 0, 3], slide: [-0.02, 0.01, 0.03, 3, 5, 17], wall: [0.02, -0.06, 0.13, -20, 13, 10], wade: [0.008, -0.004, 0.035, 1, -1, 5], bob: 1 },
  /* launcher: stays on the shoulder */
  tube: { sprint: [-0.02, -0.05, 0.06, 10, 12, 10], low: [0.03, -0.17, 0.05, -26, 10, 8], crouch: [-0.006, 0.01, 0.01, 0, 0, 3], slide: [-0.02, 0.01, 0.02, 4, 4, 12], wall: [0.03, -0.07, 0.12, -18, 8, 8], wade: [0.008, -0.004, 0.025, 1, 0, 4], bob: 0.9 },
  /* one hand cannon: drawn to the chest, muzzle up */
  pistol: { sprint: [0.025, -0.075, 0.1, 30, 12, 4], low: [0.03, -0.16, 0.08, -30, 8, 8], crouch: [-0.006, 0.008, 0.012, 0, 0, 2], slide: [-0.02, 0, 0.03, 4, 4, 14], wall: [0.02, -0.055, 0.13, 22, 10, 2], wade: [0.004, 0.006, 0.04, 6, 2, 5], bob: 1.1 },
  knife: { sprint: [0.02, -0.05, 0.1, 14, -10, 10], low: [0.05, -0.16, 0.06, -20, -8, 10], crouch: [-0.01, 0.01, 0, 0, 0, 3], slide: [0, 0, 0.02, 6, 0, 12], wall: [0, -0.02, 0.08, 6, 6, 0], wade: [0.01, 0.006, 0.03, 0, 0, 6], bob: 1.5 },
  fan: { sprint: [0.02, -0.06, 0.06, -10, 0, -20], low: [0.05, -0.2, 0.06, -20, -8, -10], crouch: [-0.01, 0.01, 0, 0, 0, 2], slide: [0, 0, 0.02, 4, 0, 8], wall: [0.02, -0.03, 0.1, 6, 0, 0], wade: [0.012, 0, 0.03, 0, 0, 5], bob: 1.5 },
  mallet: { sprint: [0.02, -0.06, 0.05, -8, -3, 7], low: [0.06, -0.2, 0.06, -10, 0, 8], crouch: [-0.01, 0.02, 0, 0, 0, 3], slide: [0, 0, 0.02, 4, 0, 10], wall: [0.02, 0, 0.1, 12, 0, 0], wade: [0.015, -0.005, 0.03, 0, -2, 4], bob: 1.2 }
};

/* -------------------------------------------------------------- weapons */

/**
 *  model  name in Assets.model             cls    key of STANCE
 *  mass kg, len m, shot = momentum that leaves the muzzle in N s: only used when arms.js has no physical numbers
 *  bore   height of the barrel above the hand (m): how much of the kick turns the muzzle up;  stock = kilograms of body behind it
 *  rim    radius of a mouth so wide that it hides its own fire from the eye behind it (m)
 *  hip    place of the right grip. Nothing may reach into the field from 5 degrees left to 7 degrees right of the crosshair above 6 degrees below
 *         it: a rival has to be seen there (view-test.js measures it)
 *  eye    distance from the eye to the sight when aiming;  sight = where it is without a socket
 *  elbow  direction in which the left elbow is held at rest (else as in view.js), elbowR the right one
 *  toe    degrees the weapon is turned to the side about the sight when aiming, dip = degrees the muzzle hangs lower: keeps a figurehead or
 *         the rim of a wide mouth out of the line of sight
 *  string limbs that vibrate (Hz) instead of jumping;  held = seconds of the shot clip at which an empty weapon stays (string released)
 *  part   node that a hand exchanges;  seat = station at which the hand holds it when it sits in the weapon
 */
var ARMS = {
  pulsar: {
    model: 'Sunspindle', cls: 'long', mass: 3.4, len: 0.8, shot: 2.4, bore: 0.16, string: 27, held: 0.03,
    hip: [0.27, -0.242, -0.44, 0, 4.5, 8], eye: 0.36, toe: -1.4, sight: [0, 0.198, -0.06],
    R: { p: [0.028, -0.012, 0.015], r: [0, 14, -4], f: 'hold' }, L: { p: [0, -0.005, -0.01], r: [16, -40, 86], f: 'cradle' },
    clips: { fire: 'Release', reload: 'Reload', idle: 'Idle', draw: 'Unfold' }, part: ['Drum', 'Magazine'], seat: 'mag',
    st: {
      mag: { on: 'Mag', of: 'Drum', alt: [0, 0.066, -0.232], still: 1, fit: 1, at: 'palm', f: 'drum', p: [-0.012, -0.036, 0.01], r: [20, -42, 72] },
      wheel: { on: 'WheelL', alt: [0, 0.1, -0.105], still: 1, at: 'pinch', p: [-0.07, 0.04, -0.012], r: [24, -30, -6] }
    },
    load: {
      t: 1.9, elbow: [-0.5, -0.2, 0.8], drop: 0.04, bring: 0.2, seat: 0.47, clip: [[0, 0], [0.05, 0.05], [0.6, 1.3], [0.92, 1.54], [1.04, 1.54], [1.36, 1.78], [1.9, 1.9]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.08, 0.0, -0.03, 0.02, 2, -4, -8], [0.22, -0.03, 0.002, 0.05, 8, -4, -58], [0.55, -0.035, 0.006, 0.05, 8, -4, -57], [0.68, -0.01, -0.034, 0.04, 2, -7, -10], [1.0, -0.035, -0.028, 0.05, 2, -8, -6], [1.36, -0.03, -0.026, 0.045, 1, -7, -4], [1.5, -0.028, -0.031, 0.04, -1, -6, -3], [1.78, -0.003, -0.005, 0, -1.4, 0, 1], [1.9, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.13, 'pouch', 'mag'], [0.17, 'pouch', 'mag'], [0.36, 'mag:below', 'mag'], [0.47, 'mag', 'mag'], [0.52, 'mag', 'mag'], [0.64, 'wheel', 'pinch'], [0.92, 'wheel:wind', 'pinch'], [0.97, 'wheel:wind', 'loose'], [1.05, 'wheel', 'pinch'], [1.35, 'wheel:wind', 'pinch'], [1.4, 'wheel:wind', 'reach'], [1.7, 'grip', 0], [1.9, 'grip', 0]],
      k: [[0.02, 0, 0, 0, 12, 0, 20], [0.47, 0.06, 0.2, 0, 34, -14, 40], [0.94, 0, 0, 0.05, 12, 0, 8], [1.36, 0, -0.1, -0.12, -28, 0, 14]]
    }
  },
  hornet: {
    model: 'Swallowtail', cls: 'long', mass: 2.4, len: 0.62, shot: 0.96, bore: 0.083, string: 33, held: 0.02,
    hip: [0.205, -0.17, -0.46, -1, 6, 8], eye: 0.24, sight: [0, 0.169, -0.036],
    R: { p: [0.024, -0.012, 0.02], r: [0, 14, -4], f: 'hold' }, L: { p: [0, -0.005, 0], r: [12, -40, 86], f: 'cradle' },
    clips: { fire: 'Fire', reload: 'Reload', idle: 'Idle' }, part: 'Load', seat: 'stack',
    /* a paper stack of bolts goes into the box from above, the lid falls shut, one stroke of the lever spans the bow */
    st: {
      stack: { on: 'Load', alt: [0, 0.118, -0.118], still: 1, fit: 1, free: 0.01, at: 'palm', f: 'drum', p: [-0.014, 0.03, -0.02], r: [-24, -58, -76] },
      lid: { on: 'Lid', alt: [0, 0.15, -0.026], at: 'palm', p: [-0.012, 0.024, -0.12], r: [-12, -48, -84], f: 'edge' },
      lever: { on: 'Lever', alt: [0, 0.044, -0.07], fit: 1, at: 'palm', f: 'bar', p: [-0.012, 0.112, 0.078], r: [-6, -40, -84] }
    },
    load: {
      t: 1.7, elbow: [-0.6, -0.3, 0.8], bring: 0.17, seat: 0.43, clip: [[0, 0], [0.06, 0.06], [0.17, 0.26], [0.2, 0.32], [0.5, 0.88], [0.62, 1.04], [0.8, 1.14], [1.1, 1.56], [1.7, 1.7]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.13, 0, -0.062, 0.03, -3, -4, 6], [0.4, -0.025, -0.08, 0.04, -7, -7, 12], [0.5, -0.025, -0.084, 0.04, -9, -7, 11], [0.63, -0.025, -0.086, 0.035, -9, -6, 9], [0.82, -0.015, -0.07, 0.03, -2, -3, 4], [0.95, -0.015, -0.072, 0.01, -3, -3, 3], [1.1, -0.012, -0.064, 0.045, 1, -2, 4], [1.27, -0.012, -0.058, 0.035, -1, -2, 4], [1.57, -0.002, -0.005, 0, -1.4, 0, 0], [1.7, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.14, 'pouch', 'stack'], [0.18, 'pouch', 'stack'], [0.32, 'stack:up', 'stack'], [0.43, 'stack', 'stack'], [0.44, 'stack', 'reach'], [0.525, 'stack:wide', 'reach'], [0.62, 'lid', 'edge'], [0.67, 'lid', 'edge'], [0.8, 'lever', 'lever'], [1.1, 'lever', 'lever'], [1.16, 'lever', 'reach'], [1.45, 'grip', 0], [1.7, 'grip', 0]],
      k: [[0.02, 0, 0, 0, 10, 0, 14], [0.43, 0, -0.1, 0, -14, 0, 0], [0.62, 0, -0.2, 0, -38, 0, -12], [1.12, 0, -0.06, -0.16, -36, 0, 12]]
    }
  },
  breaker: {
    model: 'Bellmouth', cls: 'long', mass: 3, len: 0.62, shot: 10.2, bore: 0.16, rim: 0.133,
    hip: [0.31, -0.29, -0.56, 0.5, 3.5, 9], eye: 0.3, dip: 2.2, sight: [0, 0.284, -0.06],
    R: { p: [0.028, 0.018, -0.005], r: [0, 13, -6], f: 'hold' }, L: { p: [0, -0.006, 0], r: [10, -40, 88], f: 'cradle' },
    clips: { fire: 'Toll', reload: 'Reload', idle: 'Idle' }, part: ['Shell'], seat: 'breech',
    /* the breech plug turns, slides back and drops on its rod; a paper cartridge goes in and the thumb pushes it home; thumb and fingers take the plug at its rim, set it in and turn it shut */
    st: {
      breech: { on: 'Shell', alt: [0, 0.158, 0.07], still: 1, fit: 1, free: 0.004, at: 'pinch', f: 'pinch', p: [0, 0.002, 0.034], r: [6, -50, -16] },
      ring: { on: 'Breech', alt: [0, 0.158, 0.1], fit: 1, of: 'Yoke', free: 0.012, at: 'pinch', f: 'pinch', p: [0, 0.024, 0.058], r: [13, -62, 0], turn: 0.6 }
    },
    load: {
      t: 2.3, elbow: [-0.6, -0.4, 0.7], bring: 0.2, seat: 0.7, clip: [[0, 0], [0.02, 0.22], [0.14, 0.4], [0.24, 0.6], [0.3, 1.155], [0.7, 1.155], [0.76, 1.24], [0.84, 1.25], [0.885, 1.33], [0.92, 1.44], [0.94, 1.46], [1.04, 1.58], [1.4, 1.75], [2.3, 2.3]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.05, -0.006, -0.01, -7, 3, -10], [0.3, -0.09, -0.012, -0.012, -14, 6, -18], [0.74, -0.09, -0.006, -0.012, -14, 6, -17], [1.0, -0.075, -0.004, -0.02, -12, 5, -13], [1.24, -0.062, -0.022, -0.012, -9, 4, -9], [1.62, -0.05, -0.034, 0.0, -8, 2, -7], [2.08, -0.002, -0.008, 0.003, 1.6, 0, 1], [2.3, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.17, 'pouch', 'breech'], [0.22, 'pouch', 'breech'], [0.46, 'breech:aslant', 'breech'], [0.58, 'breech:enter', 'breech'], [0.7, 'breech:partly', 'breech'], [0.755, 'breech:pushed', 'thumb'], [0.845, 'ring', 'ring'], [1.045, 'ring', 'ring'], [1.1, 'ring:off', 'loose'], [1.31, 'ring:round', 'reach'], [1.62, 'grip', 0], [2.3, 'grip', 0]],
      k: [[0.02, 0, 0, 0, 14, 0, 20], [0.76, 0, 0, -0.1, -10, 0, 0], [0.92, 0, 0, -0.14, -20, 0, 26]]
    }
  },
  tricore: {
    model: 'ThreeEye', cls: 'long', mass: 2.6, len: 0.68, shot: 2.1, bore: 0.08, stock: 3,
    hip: [0.195, -0.165, -0.42, 1, 5, 6], eye: 0.3, sight: [0, 0.127, -0.088],
    R: { p: [0.024, -0.012, 0.02], r: [0, 14, -4], f: 'hold' }, L: { p: [0, -0.005, 0], r: [12, -40, 86], f: 'cradle' },
    clips: { fire: 'Fire', reload: 'Reload', idle: 'Idle' }, part: 'Shells', seat: 'shells',
    /* the barrels tip down, three paper cartridges tied into one come from the left into the gap and go in with two pushes, the hand under the barrels swings them shut */
    st: { shells: { on: 'Shells', alt: [0, 0.079, -0.072], fit: 1, at: 'pinch', f: 'pinch', p: [0, 0.004, 0.004], r: [-6, -34, -38] } },
    load: {
      t: 2, elbow: [-0.5, -0.28, 0.6], bring: 0.15, seat: 1.0, clip: [[0, 0], [0.03, 0.12], [0.13, 0.32], [0.17, 0.44], [0.22, 0.54], [0.31, 0.72], [0.4, 1.06], [0.52, 1.06], [0.7, 1.12], [0.82, 1.12], [1, 1.24], [1.1, 1.38], [1.26, 1.52], [1.3, 1.57], [1.42, 1.62], [1.54, 1.9], [2, 2]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.03, -0.03, 0, -4, -5, 10], [0.24, -0.045, -0.034, -0.02, -12, -8, 20], [0.4, -0.045, -0.036, -0.026, -14, -8, 20], [0.55, -0.045, -0.034, -0.02, -12, -8, 20], [0.7, -0.045, -0.036, -0.026, -14, -8, 20], [0.85, -0.045, -0.034, -0.02, -12, -8, 20], [1, -0.045, -0.038, -0.028, -15, -8, 19], [1.12, -0.04, -0.03, 0, -8, -5, 14], [1.27, -0.03, -0.02, 0.01, 4, -2, 7], [1.36, -0.028, -0.026, 0.012, 0, -1, 6], [1.52, -0.026, -0.026, 0.012, 1, -1, 7], [1.63, -0.025, -0.03, 0.014, -1, -1, 5], [1.87, -0.002, -0.005, 0, -1.4, 0, 0], [2, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.12, 'pouch', 'shells'], [0.16, 'pouch', 'shells'], [0.31, 'shells', 'shells'], [1.0, 'shells', 'shells'], [1.04, 'shells', 'reach'], [1.18, 'grip', 0], [2, 'grip', 0]],
      k: [[0.02, 0, 0.06, 0, 22, 0, 24], [0.4, 0, -0.02, -0.08, -14, 0, 0], [0.7, 0, -0.02, -0.08, -14, 0, 0], [1.0, 0, -0.03, -0.1, -18, 0, 0], [1.27, 0, 0.14, 0, 40, 0, -14], [1.52, 0.03, 0, 0, 0, 0, 18]]
    }
  },
  farsight: {
    model: 'Inkneedle', cls: 'long', mass: 3.6, len: 1.33, shot: 13, bore: 0.085, stock: 4, hang: 0.1,
    hip: [0.24, -0.255, -0.43, 0, 3, 7], eye: 0.075, sight: [0, 0.2, 0.03],
    /* the trigger lies 12 cm in front of the socket: the hand holds the neck in front of the paper wrap */
    R: { p: [0.029, 0.046, -0.042], r: [-22, 12, -8], f: 'stock', neck: 1 }, L: { p: [0, -0.004, 0], r: [12, -40, 86], f: 'cradle' },
    clips: { fire: 'Trace', reload: ['Reload', 'Dip'], idle: 'Idle', bolt: 'Bolt' }, part: 'Jar', seat: 'jar', fill: { on: 'Ink', low: 0.25, full: 0.36 },
    /* the nib slides back, the empty ink jar comes off its ring, a full one is hung in and turned home, the nib slides out again */
    st: {
      jar: { on: 'Jar', alt: [-0.076, 0.085, -0.415], still: 1, fit: 1, at: 'palm', f: 'gourd', p: [-0.05, -0.135, 0.034], r: [16, -34, 30] },
      bolt: { on: 'Bolt', alt: [0, 0.1, -0.067], hand: 'R', fit: 1, at: 'pinch', f: 'pinch', turn: 0.2, p: [0.0605, 0.016, 0.037], r: [38, 14, -22] }
    },
    load: {
      t: 2.6, out: [0.12, 0.34], bring: 0.4, seat: 1.72, clip: [[0, 0], [0.08, 0.13], [0.26, 0.25], [1.5, 0.62], [1.68, 0.74], [1.8, 0.82], [2.6, 0.95]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.02, 0.012, 0.02, 3, -3, -8], [0.35, -0.035, 0.026, 0.05, 7, -6, -18], [0.8, -0.04, 0.03, 0.05, 8, -7, -22], [1.4, -0.04, 0.03, 0.05, 8, -7, -21], [1.72, -0.034, 0.024, 0.04, 6, -5, -15], [2.02, -0.026, 0.008, 0.03, 3, -3, -8], [2.44, -0.002, -0.005, 0, -1.4, 0, 0.5], [2.6, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.1, 'jar', 'jar'], [0.14, 'jar', 'jar'], [0.34, 'belt', 'jar'], [0.42, 'belt', 'jar'], [0.78, 'jar:below', 'jar'], [1.02, 'jar:below', 'jar'], [1.3, 'jar:hung', 'jar'], [1.5, 'jar:hung', 'jar'], [1.72, 'jar', 'jar'], [1.8, 'jar', 'reach'], [2.18, 'grip', 0], [2.6, 'grip', 0]],
      k: [[0.02, 0, 0, 0, 10, 0, 16], [0.14, 0, -0.12, 0, -14, 0, -14], [1.3, 0, 0.1, 0, 14, 0, 12], [1.72, 0, 0.16, 0, 28, -10, 24]]
    },
    /* after every shot the right hand works the bolt */
    next: {
      t: 1.033, elbowR: [0.42, -0.72, 0.55], clip: [[0.328, 0], [0.935, 0.74], [1.033, 0.74]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.213, 0, 0, 0, 0, 0, 0], [0.377, -0.01, 0.002, 0.01, 2, -1, 5], [0.558, -0.012, 0.004, 0.025, 4, -2, 8], [0.754, -0.01, 0.002, 0.0, 0, -1, 4], [1.033, 0, 0, 0, 0, 0, 0]],
      r: [[0, 'grip', 0], [0.164, 'grip', 0], [0.344, 'bolt', 'bolt'], [0.574, 'bolt', 'bolt'], [0.853, 'bolt', 'bolt'], [0.886, 'bolt', 'reach'], [1.017, 'grip', 0], [1.033, 'grip', 0]],
      k: [[0.549, 0, 0, 0.08, 20, 0, 0], [0.771, 0, -0.03, -0.1, -20, 0, 0]]
    }
  },
  comet: {
    model: 'Firecrow', cls: 'tube', mass: 4.2, len: 0.9, shot: 5, bore: 0.107, stock: 4,
    hip: [0.225, -0.23, -0.42, 1, 5, 4], eye: 0.3, sight: [-0.056, 0.143, -0.105],
    R: { p: [0.024, -0.012, 0.02], r: [0, 14, -4], f: 'hold' }, L: { p: [-0.02, -0.004, 0], r: [-4, -12, 6], f: 'bar' },
    clips: { fire: 'Fire', reload: 'Reload', idle: 'Idle' }, part: 'Rocket', seat: 'crow', spent: 1,
    /* a paper crow is laid into its forks, then the hand strikes the slow match */
    st: { crow: { on: 'Rocket', alt: [0, 0.107, -0.235], still: 1, fit: 1, at: 'palm', f: 'gourd', p: [-0.036, 0, 0.13], r: [6, -28, 24] }, match: { on: 'Lever', alt: [-0.025, 0.048, -0.025], still: 1, at: 'pinch', p: [-0.016, 0.04, 0.05], r: [-6, -50, -20] } },
    load: {
      t: 2.8, elbow: [-0.4, -0.3, 0.5], bring: 0.18, seat: 0.98, clip: [[0, 0], [0.04, 0.1], [0.2, 0.25], [0.3, 0.4], [0.98, 1.72], [1.3, 1.82], [1.42, 1.96], [1.6, 2.1], [1.78, 2.4], [2.0, 2.5], [2.8, 2.8]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.2, -0.02, -0.035, 0.03, -5, -4, 6], [0.5, -0.035, -0.065, 0.02, -10, -8, 10], [0.98, -0.035, -0.06, 0.02, -9, -7, 9], [1.4, -0.03, -0.03, 0.03, -3, -5, 8], [1.8, -0.03, -0.02, 0.04, 0, -6, 12], [2.2, -0.026, -0.036, 0.03, -3, -4, 8], [2.62, -0.002, -0.006, 0, -1.2, 0, 0.5], [2.8, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.15, 'pouch:bird', 'crow'], [0.2, 'pouch:bird', 'crow'], [0.46, 'crow:above', 'crow'], [0.82, 'crow:laid', 'crow'], [0.98, 'crow', 'crow'], [1.12, 'crow', 'reach'], [1.4, 'match', 'pinch'], [1.6, 'match', 'pinch'], [1.78, 'match:strike', 'pinch'], [1.9, 'match:strike', 'open'], [2.36, 'grip', 0], [2.8, 'grip', 0]],
      k: [[0.98, 0, -0.16, 0, -22, 0, 0], [1.42, 0, -0.1, 0, -20, 0, -14], [1.78, 0.03, 0, 0, 0, 10, 8]]
    },
    /* a crow lies ready: it stays there, the hand fills up those at the belt and strikes the match as above */
    more: {
      t: 2.8, elbow: [-0.4, -0.3, 0.5], seat: 0,
      w: [[0, 0, 0, 0, 0, 0, 0], [0.22, -0.012, -0.022, 0.02, -2, -2, 4], [0.6, -0.016, -0.034, 0.024, -4, -3, 6], [1.0, -0.018, -0.032, 0.024, -4, -3, 6], [1.4, -0.03, -0.03, 0.03, -3, -5, 8], [1.8, -0.03, -0.02, 0.04, 0, -6, 12], [2.2, -0.026, -0.036, 0.03, -3, -4, 8], [2.62, -0.002, -0.006, 0, -1.2, 0, 0.5], [2.8, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.2, 'pouch', 'relaxed'], [0.55, 'pouch:bird', 'crow'], [0.76, 'pouch', 'relaxed'], [0.98, 'pouch:bird', 'crow'], [1.08, 'pouch', 'relaxed'], [1.4, 'match', 'pinch'], [1.6, 'match', 'pinch'], [1.78, 'match:strike', 'pinch'], [1.9, 'match:strike', 'open'], [2.36, 'grip', 0], [2.8, 'grip', 0]],
      k: [[0.55, 0, -0.05, 0, -6, 0, 4], [0.98, 0, -0.07, 0, -9, 0, 4], [1.42, 0, -0.1, 0, -20, 0, -14], [1.78, 0.03, 0, 0, 0, 10, 8]]
    },
    /* the next crow of the three goes in between two shots */
    next: {
      t: 1.06, bring: 0.28, seat: 0.78,
      w: [[0, 0, 0, 0, 0, 0, 0], [0.14, 0, 0, 0, 0, 0, 0], [0.4, -0.025, -0.05, 0.02, -7, -6, 8], [0.78, -0.025, -0.045, 0.02, -6, -5, 8], [1.06, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.1, 'grip', 0], [0.26, 'pouch:bird', 'crow'], [0.29, 'pouch:bird', 'crow'], [0.52, 'crow:above', 'crow'], [0.68, 'crow:laid', 'crow'], [0.78, 'crow', 'crow'], [0.83, 'crow', 'reach'], [1.06, 'grip', 0]],
      k: [[0.78, 0, -0.16, 0, -22, 0, 0]]
    }
  },
  sidekick: {
    model: 'Sparrow', cls: 'pistol', mass: 1.3, len: 0.32, shot: 1.5, bore: 0.058, string: 36, held: 0.03,
    hip: [0.155, -0.168, -0.45, 1, 5, 4], eye: 0.42, sight: [0, 0.1, -0.056],
    R: { p: [0.021, -0.012, 0.018], r: [0, 14, -4], f: 'hold' }, L: { p: [-0.032, -0.036, 0.004], r: [-2, -15, 2], f: 'around', abs: 1 },
    clips: { fire: 'Fire', reload: 'Reload', idle: 'Idle' },
    /* the tail folds and slackens the bow, a pinch of short bolts drops into the box, the tail snaps open again */
    st: { box: { on: 'Mag', alt: [0, 0.09, -0.095], still: 1, at: 'pinch', p: [0, 0.036, 0.004], r: [-20, -56, -64] }, guard: { on: 'body', still: 1, at: 'palm', p: [-0.004, -0.036, -0.066], r: [20, -40, 78], f: 'cradle' } },
    load: {
      t: 1.3, elbow: [-0.55, -0.42, 0.6], clip: [[0, 0], [0.1, 0.1], [0.44, 0.42], [0.48, 0.5], [0.62, 0.78], [0.66, 0.87], [0.8, 1.03], [0.88, 1.12], [1.3, 1.3]], prop: { model: 'BoltShort', n: 3, from: 0.22, to: 0.65, into: [0.55, [0, 0.078, -0.13, 0, 0, 0]], hold: { at: 'pinch', p: [0, 0, 0.02], r: [0, -70, -70], f: 'pinch' } },
      w: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.03, -0.03, 0.03, -5, -2, 8], [0.44, -0.04, -0.056, 0.05, -12, -4, 16], [0.62, -0.04, -0.062, 0.05, -13, -4, 14], [0.78, -0.036, -0.034, 0.05, -4, -2, 8], [0.88, -0.03, -0.028, 0.045, 3, -1, 6], [0.97, -0.028, -0.031, 0.04, 0, -1, 5], [1.19, -0.002, -0.004, 0, -1.4, 0, 0], [1.3, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.2, 'pouch', 'pinch'], [0.24, 'pouch', 'pinch'], [0.5, 'box:over', 'pinch'], [0.62, 'box', 'pinch'], [0.67, 'box', 'reach'], [0.82, 'guard', 'cradle'], [0.88, 'guard', 'cradle'], [1.1, 'grip', 0], [1.3, 'grip', 0]],
      k: [[0.47, 0, 0.03, 0.05, 22, 0, 0], [0.62, 0, -0.05, 0, -10, 0, 0], [0.8, 0, 0.1, 0.04, 34, 0, -10]]
    }
  },
  zip: {
    model: 'Cicada', cls: 'pistol', mass: 0.9, len: 0.28, shot: 0.19, bore: 0.055, string: 24,
    hip: [0.155, -0.168, -0.44, 1, 5, 4], eye: 0.42, sight: [0, 0.097, -0.052],
    R: { p: [0.021, -0.012, 0.018], r: [0, 14, -4], f: 'hold' }, L: { p: [-0.032, -0.036, 0.004], r: [-2, -15, 2], f: 'around', abs: 1 },
    clips: { fire: 'Fire', idle: 'Idle' },
    /* the wing cases lift and the left hand winds the spring with the key on the flank: two strokes, the drum fills as it turns.
     * The ratchet is heard from 0.14 to 0.45 and from 0.56 to 0.92 s */
    st: { key: { on: 'Key', alt: [-0.019, 0.057, 0.052], still: 1, fit: 1, at: 'pinch', f: 'pinch', p: [-0.014, 0.001, 0.0], r: [18, -62, -16] } },
    load: {
      t: 1.35,
      spin: [['WingL', 0.25, 0.35, 1, [[0, 0], [0.05, -62], [0.09, -56], [0.98, -58], [1.04, 3], [1.08, 0], [1.35, 0]]], ['WingR', 0.25, -0.35, -1, [[0, 0], [0.05, -62], [0.09, -56], [0.98, -58], [1.04, 3], [1.08, 0], [1.35, 0]]],
        ['Key', 1, 0, 0, [[0, 0], [0.14, 0], [0.45, 180], [0.56, 180], [0.92, 360], [1.35, 360]]], ['GearA', 1, 0, 0, [[0.14, 0], [0.45, -160], [0.56, -160], [0.92, -320], [1.35, -320]]], ['GearB', 1, 0, 0, [[0.14, 0], [0.45, 222], [0.56, 222], [0.92, 444], [1.35, 444]]],
        ['Drum', 0, 0, 1, [[0.14, 0], [0.45, 180], [0.56, 180], [0.92, 360], [1.35, 360]]]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.045, -0.006, 0.03, 4, -32, 2], [0.3, -0.045, -0.003, 0.03, 5, -34, -2], [0.45, -0.045, -0.002, 0.03, 5, -34, -4], [0.56, -0.045, -0.005, 0.03, 4, -33, 2], [0.75, -0.045, -0.002, 0.03, 5, -34, -2], [0.92, -0.045, -0.002, 0.03, 5, -32, -4], [1.06, -0.03, -0.014, 0.02, 0, -14, 0], [1.2, -0.006, -0.002, 0.004, -1, -2, 0], [1.35, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.13, 'key:start', 'key'], [0.14, 'key:start', 'key'], [0.295, 'key', 'key'], [0.45, 'key:turn', 'key'], [0.465, 'key:turn', 'loose'], [0.55, 'key:start', 'loose'], [0.565, 'key:start', 'key'], [0.745, 'key', 'key'], [0.92, 'key:turn', 'key'], [0.98, 'key:away', 'reach'], [1.22, 'grip', 0], [1.35, 'grip', 0]],
      k: [[0.01, 0, 0.04, 0, 16, 0, 0], [1.05, 0, -0.05, 0, -26, 0, 16]]
    }
  },
  verdict: {
    model: 'Gavel', cls: 'pistol', mass: 1.7, len: 0.36, shot: 5.4, bore: 0.07,
    hip: [0.16, -0.172, -0.445, 1, 5, 4], eye: 0.42, sight: [0, 0.107, -0.064],
    R: { p: [0.022, -0.012, 0.018], r: [0, 14, -4], f: 'hold' }, L: { p: [-0.026, -0.035, 0.004], r: [3, -16, 3], f: 'around', abs: 1 },
    clips: { fire: 'Fire', reload: 'Reload', idle: 'Idle' }, part: 'Chamber', seat: 'mug',
    /* breech-loader of the old kind: wedge out, the empty chamber out, a filled one in and pressed home, wedge back, hammer cocked */
    st: {
      mug: { on: 'Chamber', alt: [0, 0.082, -0.015], still: 1, fit: 1, at: 'pinch', f: 'pinch', p: [0, 0.006, 0.0], r: [-44, -52, -30] },
      wedge: { on: 'Wedge', alt: [0, 0.066, 0.026], at: 'pinch', p: [-0.034, 0, 0], r: [0, -72, -20] },
      heel: { on: 'Wedge', alt: [0, 0.066, 0.026], at: 'palm', p: [-0.036, 0.004, -0.004], r: [34, 6, 6], f: 'open' },
      cock: { on: 'Hammer', alt: [0, 0.046, 0.048], at: 'pinch', p: [-0.008, 0.044, 0.03], r: [-20, -56, -40] }
    },
    load: {
      t: 2.2, elbow: [-0.5, -0.5, 0.5], out: [0.2, 0.36], bring: 0.42, seat: 0.97, clip: [[0, 0], [0.03, 0.14], [0.08, 0.16], [0.16, 0.33], [0.24, 0.42], [1.04, 1.43], [1.1, 1.52], [1.21, 1.64], [1.5, 1.86], [1.59, 2.04], [2.2, 2.2]],
      w: [[0, 0, 0, 0, 0, 0, 0], [0.1, -0.04, -0.032, 0.02, -2, -8, 8], [0.3, -0.055, -0.048, 0.035, -9, -10, 16], [0.62, -0.055, -0.052, 0.04, -10, -10, 16], [0.97, -0.052, -0.056, 0.03, -11, -9, 13], [1.1, -0.045, -0.04, 0.03, -4, -9, 6], [1.21, -0.036, -0.038, 0.03, -3, -7, 5], [1.45, -0.03, -0.038, 0.03, -2, -4, 6], [1.6, -0.028, -0.038, 0.045, 3, -3, 6], [1.74, -0.026, -0.04, 0.04, 0, -2, 5], [2.06, -0.002, -0.005, 0, -1.4, 0, 0], [2.2, 0, 0, 0, 0, 0, 0]],
      l: [[0, 'grip', 0], [0.08, 'wedge', 'pinch'], [0.16, 'wedge', 'pinch'], [0.2, 'mug', 'mug'], [0.24, 'mug', 'mug'], [0.38, 'pouch', 'mug'], [0.46, 'pouch', 'mug'], [0.66, 'mug:lift', 'mug'], [0.8, 'mug:lift', 'mug'], [0.97, 'mug', 'mug'], [1.0, 'mug', 'reach'], [1.1, 'heel', 'open'], [1.21, 'heel', 'open'], [1.28, 'heel', 'reach'], [1.47, 'cock', 'pinch'], [1.6, 'cock', 'pinch'], [1.65, 'cock', 'reach'], [1.95, 'grip', 0], [2.2, 'grip', 0]],
      k: [[0.02, 0, 0, 0, 14, 0, 14], [0.66, 0, -0.04, 0, -10, 0, 0], [0.97, 0, -0.18, 0, -26, 0, 0], [1.21, 0.2, 0, 0, 0, -24, -16], [1.58, 0, 0.02, 0.1, 40, 0, 12]]
    }
  },
  /* ---- hand weapons: `hip` places the handle; cuts follow each other while the player keeps striking; hit = when the blow lands ---- */
  shiv: {
    model: 'Papercut', cls: 'knife', mass: 0.2, len: 0.38,
    hip: [0.2, -0.2, -0.46, 62, 20, 10], R: { p: [0.012, 0.004, 0.014], r: [-58, 4, 0], f: 'knife' },
    clips: { idle: 'Idle', swing: 'Slash' },
    cuts: [                                                              // forehand with the palm up, backhand with the palm down, thrust
      { t: 0.36, hit: 0.12, elbowR: [0.55, -0.7, 0.35], w: [[0, 0, 0, 0, 0, 0, 0], [0.06, 0.07, 0.097, 0.071, 16, -5, -60], [0.12, -0.163, 0.093, -0.059, 2, 43, -70], [0.17, -0.32, 0.072, -0.005, 10, 73, -83], [0.24, -0.286, 0.039, 0.05, 16, 74, -70], [0.36, 0, 0, 0, 0, 0, 0]] },
      { t: 0.36, hit: 0.12, elbowR: [0.2, -0.9, 0.3], w: [[0, 0, 0, 0, 0, 0, 0], [0.06, -0.244, 0.035, 0.028, 38, 23, 61], [0.12, -0.08, 0.054, -0.11, 30, -22, 62], [0.17, 0.129, 0.101, -0.03, 48, -64, 38], [0.24, 0.098, 0.077, 0.004, 41, -48, 16], [0.36, 0, 0, 0, 0, 0, 0]] },
      { t: 0.36, hit: 0.13, elbowR: [0.6, -0.65, 0.3], w: [[0, 0, 0, 0, 0, 0, 0], [0.07, -0.051, 0.055, 0.159, 14, 33, -20], [0.13, -0.2, 0.085, -0.095, -18, 44, -60], [0.18, -0.2, 0.085, -0.084, -18, 44, -60], [0.25, -0.136, 0.06, -0.013, -3, 24, -28], [0.36, 0, 0, 0, 0, 0, 0]] }
    ]
  },
  arcblade: {
    model: 'GaleFan', cls: 'fan', mass: 0.45, len: 0.36, hang: 0.15,
    hip: [0.255, -0.264, -0.54, 6, -26, 44], R: { p: [0.014, -0.044, 0.006], r: [4, 20, -30], f: 'fan' },
    clips: { open: 'Open', guard: 'Deflect', swing: 'Slash', idle: 'Idle' }, rest: 0.8,          // how far it is open at rest
    cuts: [                                                              // the fan rolls in the fist until its leaf lies in line with the forearm: held as at rest it could only slap
      { t: 0.62, hit: 0.15, elbowR: [0.55, -0.7, 0.35], w: [[0, 0, 0, 0, 0, 0, 0], [0.08, 0.009, 0.2, 0.122, -19, -49, -61], [0.15, -0.24, 0.178, -0.011, -44, -3, -56], [0.21, -0.414, 0.158, 0.05, -47, 41, -77], [0.32, -0.383, 0.11, 0.137, -30, 27, -61], [0.62, 0, 0, 0, 0, 0, 0]], r: [[0, ''], [0.08, ':palmup'], [0.34, ':palmup'], [0.55, ''], [0.62, '']] },
      { t: 0.62, hit: 0.15, elbowR: [0.2, -0.9, 0.3], w: [[0, 0, 0, 0, 0, 0, 0], [0.08, -0.321, 0.127, 0.116, -53, 95, -36], [0.15, -0.154, 0.145, -0.044, -55, 59, -48], [0.21, 0.06, 0.186, 0.041, -35, 18, -28], [0.32, 0.048, 0.14, 0.08, -24, 50, -38], [0.62, 0, 0, 0, 0, 0, 0]], r: [[0, ''], [0.08, ':palmdown'], [0.34, ':palmdown'], [0.55, ''], [0.62, '']] }
    ],
    miss: { t: 1, w: [[0, -0.2, 0.0, 0.08, -30, 24, -40], [0.2, -0.15, -0.1, 0.05, -34, 18, -30], [0.45, -0.1, -0.12, 0.05, -28, 12, -20], [0.75, -0.05, -0.08, 0.03, -14, 5, -8], [1, 0, 0, 0, 0, 0, 0]] },
    guard: { t: 0.7, w: [[0, 0, 0, 0, 0, 0, 0], [0.05, -0.04, 0.0, 0.05, -4, 10, 14], [0.11, -0.15, 0.09, -0.07, 4, 6, 12], [0.3, -0.15, 0.085, -0.05, 3, 6, 11], [0.48, -0.06, 0.02, 0, 1, 2, 4], [0.7, 0, 0, 0, 0, 0, 0]] }
  },
  quake: {
    model: 'Toll', cls: 'mallet', mass: 5.5, len: 1.35,
    hip: [0.36, -0.25, -0.36, 12, 6, -16], R: { p: [0.0154, 0.0072, 0], r: [-44, -27, 36], f: 'shaft' }, L: { p: [0.004, -0.0165, 0], r: [23, -90, 90], f: 'shaft' }, elbow: [-0.6, -0.3, 0.4],
    clips: { idle: 'Idle', swing: ['Slash', 'Heavy'] },
    cuts: [
      { t: 1.1, hit: 0.31, elbowR: [0.1, -0.8, 0.6], w: [[0, 0, 0, 0, 0, 0, 0], [0.13, 0.03, 0.05, 0.1, 29, -6, -9], [0.22, 0.02, 0.08, 0.13, 41, -7, -8], [0.275, -0.07, 0.08, -0.03, 11, -3, 6], [0.31, -0.19, -0.03, -0.09, -24, 1, 20], [0.35, -0.195, -0.045, -0.08, -25, 1, 21], [0.42, -0.19, -0.035, -0.08, -22, 1, 19], [0.62, -0.18, -0.04, -0.07, -21, 1, 18], [0.88, -0.04, -0.04, -0.01, -7, 0, 4], [1.1, 0, 0, 0, 0, 0, 0]] }
    ]
  }
};

/**
 * Hands closed around the real models by tools/tests/view-fit.js; replaces R and L above.
 *   p, r  place of the palm;  g  the 23 numbers of a finger pose in degrees;  ready, shoot  the index finger beside and on the pressed trigger
 */
/* fit:begin */
var FIT = {
  pulsar: { R: { p: [0.026, -0.017, 0.0133], r: [8, 2, -1], g: [14, 10, 38, 21, 0, 57, 76, 0, 60, 80, -2, 53, 71, -0.78, 0.61, -0.12, -0.81, 0.42, -0.42, 0.53, -0.41, -0.74, 7], ready: [7, 0, 12, 8], shoot: [16, 4, 56, 31] }, L: { p: [0.006, -0.0042, -0.0099], r: [6, -49, 83], g: [5, 4, 16, 60, 1, 6, 17, -3, 35, 58, -8, 47, 64, 0.2, 0.93, -0.32, -0.22, 0.92, -0.31, -0.55, -0.76, -0.36, 26] }, st: { mag: { p: [-0.0047, -0.0554, 0.0063], r: [4, -58, 70.5], g: [8, 6, 59, 36, 2, 46, 62, -4, 46, 62, -10, 50, 67, -0.2, 0.91, -0.36, -0.5, 0.69, -0.53, -0.22, -0.64, -0.74, 38] } } },
  hornet: { R: { p: [0.0233, -0.0335, 0.0393], r: [13, -2, -4], g: [4, 14, 38, 21, 0, 6, 100, 0, 9, 100, -2, 21, 83, -0.93, 0.23, -0.29, -0.72, 0.01, -0.7, 0.86, -0.21, -0.47, 19], ready: [7, 18, 12, 8], shoot: [6, 8, 56, 31] }, L: { p: [0.0031, -0.0071, 0.0027], r: [4, -38, 89], g: [5, 4, 6, 40, 1, 6, 31, -3, 13, 19, -8, 65, 87, -0.91, 0.24, -0.35, -0.91, -0.2, -0.36, 0.75, -0.58, -0.3, 62] }, st: { stack: { p: [-0.01, 0.0283, -0.0232], r: [-12, -60, -92], g: [8, 52, 66, 40, 2, 41, 92, -4, 6, 95, -10, 15, 22, -0.16, 0.95, -0.27, -0.45, 0.81, -0.37, -0.27, -0.46, -0.84, 62] }, lever: { p: [-0.009, 0.1066, 0.0749], r: [-4, -36, -82.5], g: [1, 71, 100, 60, 0, 26, 100, 0, 90, 100, -1, 25, 35, -0.42, 0.43, -0.8, -0.31, -0.16, -0.94, -0.09, -0.63, 0.77, 62] } } },
  breaker: { R: { p: [0.0285, 0.0155, 0.0008], r: [0, 13, -6], g: [16, 10, 17, 10, 0, 55, 74, 0, 42, 85, -2, 14, 100, -0.78, 0.38, 0.49, -0.93, 0.27, 0.26, 0.03, -0.02, -1, 62], ready: [7, 0, 12, 8], shoot: [16, 8, 28, 16] }, L: { p: [0.0031, -0.0075, 0.0032], r: [2, -54, 85], g: [5, 4, 6, 55, 1, 24, 33, -3, 28, 39, -8, 33, 45, 0.2, 0.93, -0.32, -0.22, 0.92, -0.31, -0.55, -0.76, -0.36, 26] }, st: { breech: { p: [-0.0687, -0.0191, 0.0084], r: [8, -52, -17.5], g: [0, 4, 6, 60, 0, 12, 38, -1, 58, 66, -4, 58, 66, -0.86, 0.25, -0.45, -0.68, 0.03, -0.73, 0.53, 0.29, -0.79, 34] }, ring: { p: [-0.0419, -0.0218, 0.0386], r: [3, -62, 6], g: [0, 4, 6, 4, 0, 6, 10, -1, 6, 10, -4, 58, 66, -0.88, 0.24, -0.42, -0.72, 0.01, -0.69, 0.47, 0.31, -0.82, 31] } } },
  tricore: { R: { p: [0.0224, -0.0379, 0.0402], r: [14, -2, -2.5], g: [3, 10, 43, 24, 0, 6, 100, 0, 15, 100, -2, 37, 70, -0.93, 0.23, -0.29, -0.72, 0.01, -0.7, 0.86, -0.21, -0.47, 19], ready: [7, 10, 12, 8], shoot: [6, 5, 59, 32] }, L: { p: [0.0028, -0.0094, -0.0003], r: [0, -44, 86], g: [5, 18, 39, 34, 1, 18, 100, -3, 52, 70, -8, 51, 68, -0.59, 0.73, -0.35, -0.86, 0.38, -0.36, 0.27, -0.91, -0.3, 29] }, st: { shells: { p: [-0.0684, 0.02, -0.0058], r: [-4, -36, -38], g: [0, 32, 40, 25, 0, 47, 63, -1, 58, 66, -4, 58, 66, -0.92, 0.21, -0.33, -0.84, -0.04, -0.54, 0.28, 0.35, -0.89, 24] } } },
  farsight: { R: { p: [0.0433, 0.0341, -0.0441], r: [-30, 12, -9.5], g: [-3, 12, 44, 25, 0, 46, 62, 0, 54, 72, -2, 48, 65, 0.06, 0.7, -0.71, 0.08, 0.44, -0.89, -0.99, -0.08, -0.07, 26], ready: [7, 8, 12, 8], shoot: [-7, 9, 57, 32] }, L: { p: [0.0015, -0.0068, 0.003], r: [2, -42, 84.5], g: [5, 10, 14, 33, 1, 33, 44, -3, 37, 50, -8, 40, 54, -0.26, 0.89, -0.37, -0.65, 0.65, -0.4, -0.09, -0.96, -0.25, 31] }, st: { jar: { p: [-0.0617, -0.1614, 0.0009], r: [15, -27, 27], g: [6, 17, 22, 32, 1, 6, 46, -3, 6, 56, -8, 10, 15, -0.99, 0.16, 0.02, -0.97, -0.23, -0.04, 0.42, -0.23, -0.88, 14] }, bolt: { p: [0.0964, -0.0447, 0.024], r: [38, 14, -22], g: [0, 38, 49, 30, 0, 39, 53, -1, 26, 36, -4, 58, 66, -0.93, 0.02, -0.36, -0.78, -0.19, -0.59, 0.27, 0.41, -0.87, 26] } } },
  comet: { R: { p: [0.0253, -0.0447, 0.0399], r: [13, 0, -3.3], g: [5, 12, 41, 23, 0, 20, 100, 0, 41, 65, -2, 15, 91, -0.94, 0.23, -0.25, -0.76, 0.02, -0.65, 0.82, -0.21, -0.53, 17], ready: [7, 16, 12, 8], shoot: [7, 6, 58, 32] }, L: { p: [-0.0187, -0.0011, -0.0003], r: [-1, -10, 3], g: [1, 63, 80, 48, 0, 75, 99, 0, 63, 84, -1, 52, 86, -0.7, 0.42, -0.58, -0.8, -0.32, -0.5, 0.5, -0.5, 0.7, 34] }, st: { crow: { p: [-0.029, 0.0023, 0.1302], r: [6, -12, 18], g: [6, 84, 100, 60, 1, 6, 10, -3, 6, 10, -8, 6, 10, -0.95, 0.1, -0.28, -0.75, -0.36, -0.55, 0.86, -0.22, -0.45, 36] } } },
  sidekick: { R: { p: [0.0232, -0.0517, 0.0385], r: [10, -2, -7], g: [13, 21, 29, 16, 0, 39, 93, 0, 31, 95, -2, 10, 97, -0.94, 0.23, -0.25, -0.76, 0.02, -0.65, 0.82, -0.21, -0.53, 17], ready: [7, 26, 12, 8], shoot: [16, 15, 45, 25] }, L: { p: [-0.0288, -0.0373, -0.0001], r: [-2, 1, 2], g: [2, 47, 60, 36, 0, 60, 80, -1, 52, 70, -3, 45, 61, -0.31, 0.86, -0.4, -0.07, 0.59, -0.8, -0.41, -0.85, -0.34, 22] } },
  zip: { R: { p: [0.0231, -0.0527, 0.039], r: [16, -2, -6.3], g: [3, 15, 35, 20, 0, 20, 100, 0, 29, 92, -2, 6, 100, -0.96, 0.03, -0.29, -0.7, -0.14, -0.7, 0.88, -0.03, -0.47, 19], ready: [7, 10, 12, 8], shoot: [5, 13, 46, 25] }, L: { p: [-0.0308, -0.0361, 0.0041], r: [-2, -7, -5.5], g: [2, 27, 73, 44, 0, 24, 100, -1, 45, 61, -3, 40, 54, 0, 0.82, -0.57, 0.06, 0.41, -0.91, -0.74, -0.66, -0.12, 22] }, st: { key: { p: [-0.066, -0.0127, -0.0319], r: [18, -61, -14.5], g: [0, 39, 50, 30, 0, 60, 80, -1, 58, 66, -4, 58, 66, -0.92, 0.04, -0.39, -0.75, -0.16, -0.64, 0.34, 0.41, -0.85, 29] } } },
  verdict: { R: { p: [0.0254, -0.0396, 0.0425], r: [4, -2, -4], g: [16, 21, 26, 15, 0, 40, 95, 0, 39, 82, -2, 6, 100, -0.89, 0.43, -0.15, -0.85, 0.23, -0.48, 0.65, -0.32, -0.69, 10], ready: [7, 20, 12, 8], shoot: [16, 15, 45, 25] }, L: { p: [-0.0254, -0.0349, 0.0001], r: [7, -8, 9], g: [2, 20, 25, 60, 0, 60, 80, -1, 52, 70, -3, 47, 64, -0.17, 0.88, -0.45, -0.04, 0.49, -0.87, -0.49, -0.84, -0.22, 29] }, st: { mug: { p: [-0.054, 0.0318, -0.0351], r: [-42, -54, -31.5], g: [0, 20, 26, 48, 0, 29, 40, -1, 58, 66, -4, 58, 66, -0.95, 0, -0.3, -0.84, -0.24, -0.48, 0.13, 0.4, -0.91, 22] } } },
  shiv: { R: { p: [0.0163, -0.0005, 0.0104], r: [-74, 4, -0.8], g: [2, 69, 87, 53, 0, 87, 100, 0, 74, 99, -1, 65, 87, -0.59, 0.75, -0.3, -0.59, 0.42, -0.68, 0.41, -0.87, -0.26, 62] } },
  arcblade: { R: { p: [0.0228, -0.0456, -0.0007], r: [6, 10, -29.3], g: [2, 53, 67, 41, 0, 68, 90, 0, 15, 100, -1, 17, 100, -0.93, 0.1, -0.35, -0.69, 0.05, -0.72, 0.96, -0.25, -0.14, 31] } },
  quake: { R: { p: [0.0235, 0.0042, -0.0001], r: [-46, -27, 36.8], g: [1, 6, 91, 55, 0, 54, 100, 0, 66, 88, -1, 64, 86, 0.26, 0.62, -0.74, -0.24, 0.38, -0.89, -0.63, -0.26, 0.73, 7] }, L: { p: [0.0098, -0.0223, 0.0007], r: [21, -88, 96], g: [1, 55, 70, 42, 0, 69, 92, 0, 62, 82, -1, 30, 98, 0.14, 0.69, -0.71, -0.45, 0.44, -0.78, -0.44, -0.47, 0.76, 17] } },
  frag: { L: { p: [-0.0368, -0.017, 0.0156], r: [0, -26, 1.5], g: [2, 4, 73, 44, 0, 6, 100, -1, 6, 88, -3, 28, 38, -0.87, 0.42, -0.24, -0.88, -0.03, -0.48, 0.76, -0.61, -0.24, 19] } },
  stun: { L: { p: [-0.0659, 0.0627, -0.0202], r: [-32, -39, -27.8], g: [0, 42, 53, 32, 0, 42, 56, -1, 58, 66, -4, 58, 66, -0.92, 0.21, -0.33, -0.84, -0.04, -0.54, 0.28, 0.35, -0.89, 24] } },
  medi: { L: { p: [-0.054, -0.0074, 0.007], r: [-5, -12, -16], g: [6, 36, 46, 28, 1, 33, 45, -3, 6, 71, -8, 22, 31, -0.54, 0.84, -0.01, -0.83, 0.55, -0.1, 0.15, -0.51, -0.85, 17] } },
  dash: { L: { p: [-0.0383, -0.0858, -0.0228], r: [56, -26, 11], g: [0, 32, 41, 25, 0, 58, 77, -1, 58, 66, -4, 58, 66, -0.9, -0.14, -0.42, -0.67, -0.28, -0.69, 0.31, 0.48, -0.82, 31] } }
};
/* fit:end */

/* ------------------------------------------------- things from the belt */

/**
 * The left hand serves them. The hand dips below the picture first, as if to the belt, and comes back with the thing.
 *   hold = place of the hand on the thing, as in `st`; view-fit.js closes the fingers around the real model ('held' in the track means these)
 *   play = clip of the model, clip = its times as for loading;  w lowers the weapon meanwhile;  hang 1 = hangs down from the fingers;  spark 1 = burning fuse
 *   quick = how fast the hand gets there from wherever it was (1/s, else 19)
 *   from = seconds from which the thing is seen: the hand is below the picture then
 *   gone = seconds after which it has left the hand;  thrown 1 = the simulation says when it flies (actor.tossT)
 *   sail = something light flies on when the fingers let go: speed m/s, turning rad/s, for how many seconds
 *   back = seconds from which the hand is on its way back to the grip: loading goes on from there
 */
var BELT = {
  frag: {
    model: 'Firecracker', thrown: 1, hold: { at: 'palm', p: [-0.034, -0.02, 0.014], r: [0, -24, 0], f: 'tube' }, t: 0.6, gone: 0.17, back: 0.36, play: 'Fire', clip: [[0, 0], [0.6, 0.6]], spark: 1, quick: 42, from: 0.055, elbow: [-0.62, -0.5, 0.6],
    l: [[0, [-0.04, -0.45, -0.36, 34, -8, -18], 'held'], [0.058, [-0.06, -0.43, -0.36, 40, -8, -18], 'held'], [0.092, [-0.15, -0.215, -0.34, 52, -4, -12], 'held'], [0.122, [-0.185, -0.087, -0.365, 36, -8, -8], 'held'], [0.17, [-0.155, -0.05, -0.45, 4, -14, -6], 'held'], [0.24, [-0.12, -0.13, -0.48, -30, -18, 4], 'open'], [0.36, [-0.1, -0.36, -0.39, -26, -14, 8], 'relaxed'], [0.6, 'grip', 0]],
    w: [[0, 0, 0, 0, 0, 0, 0], [0.12, 0.02, -0.025, 0.02, -6, -4, -8], [0.3, 0.012, -0.02, 0.012, -4, -2, -5], [0.6, 0, 0, 0, 0, 0, 0]]
  },
  /** one stroke of the clapper on the backswing, then it flies */
  stun: {
    model: 'SoulBell', thrown: 1, hold: { at: 'pinch', p: [0, 0.048, 0], r: [-34, -40, -30], f: 'pinch' }, t: 0.62, gone: 0.17, back: 0.38, play: 'Fire', clip: [[0, 0], [0.17, 0.34], [0.62, 1.2]], hang: 1, quick: 42, from: 0.055, elbow: [-0.62, -0.5, 0.6],
    l: [[0, [-0.04, -0.43, -0.36, 24, -10, -10], 'held'], [0.058, [-0.06, -0.41, -0.36, 24, -10, -4], 'held'], [0.092, [-0.15, -0.195, -0.35, 26, -10, 10], 'held'], [0.122, [-0.19, -0.078, -0.375, 24, -10, 2], 'held'], [0.17, [-0.155, -0.05, -0.45, 6, -14, -4], 'held'], [0.25, [-0.12, -0.13, -0.48, -26, -18, 4], 'open'], [0.38, [-0.1, -0.36, -0.39, -26, -14, 8], 'relaxed'], [0.62, 'grip', 0]],
    w: [[0, 0, 0, 0, 0, 0, 0], [0.12, 0.02, -0.022, 0.02, -5, -3, -7], [0.3, 0.012, -0.02, 0.012, -4, -2, -5], [0.62, 0, 0, 0, 0, 0, 0]]
  },
  /** the stopper pops at 0.05 s, three swallows at 0.22, 0.50 and 0.80 s: the gourd tips up a little more with each */
  medi: {
    model: 'TeaGourd', hold: { at: 'palm', p: [-0.044, -0.016, 0.016], r: [0, -24, 0], f: 'gourd' }, t: 1.26, gone: 1.08, play: ['Use', 'Fire'], clip: [[0, 0.16], [0.05, 0.28], [0.13, 0.46], [0.9, 1.7], [1.04, 2.02], [1.26, 2.2]], quick: 42, from: 0.06, elbow: [-0.62, -0.5, 0.6],
    l: [[0, [-0.03, -0.42, -0.36, 6, -18, 0], 'held'], [0.07, [-0.05, -0.4, -0.34, 10, -18, 2], 'held'], [0.15, [-0.09, -0.21, -0.28, 34, -4, 5], 'held'], [0.22, [-0.05, -0.128, -0.215, 62, 13, 6], 'held'], [0.34, [-0.047, -0.13, -0.21, 66, 15, 6], 'held'], [0.5, [-0.045, -0.115, -0.205, 80, 16, 6], 'held'], [0.64, [-0.045, -0.119, -0.203, 80, 17, 6], 'held'], [0.8, [-0.042, -0.104, -0.198, 95, 17, 6], 'held'], [0.88, [-0.044, -0.11, -0.2, 90, 17, 6], 'held'], [1.0, [-0.1, -0.21, -0.27, 24, -10, 4], 'held'], [1.08, [-0.15, -0.34, -0.27, 6, -14, 0], 'relaxed'], [1.24, 'grip', 0], [1.26, 'grip', 0]],
    w: [[0, 0, 0, 0, 0, 0, 0], [0.18, 0.03, -0.09, 0.05, -20, -6, -8], [0.86, 0.03, -0.1, 0.05, -22, -6, -9], [1.08, 0.012, -0.03, 0.015, -8, -2, -3], [1.26, 0, 0, 0, 0, 0, 0]]
  },
  dash: {
    model: 'PaperEcho', hold: { at: 'pinch', p: [0, -0.04, 0], r: [58, -24, 8], f: 'pinch' }, t: 0.7, gone: 0.3, sail: [0.2, 0.3, -1.6, -5, 1.5, 2, 0.4], back: 0.5, play: 'Fire', clip: [[0, 0], [0.3, 0.45], [0.7, 0.6]], quick: 42, from: 0.06, elbow: [-0.62, -0.5, 0.6],
    l: [[0, [-0.03, -0.44, -0.37, 20, -20, -20], 'held'], [0.065, [-0.06, -0.42, -0.37, 22, -24, -14], 'held'], [0.13, [-0.16, -0.14, -0.38, 26, -34, 0], 'held'], [0.19, [-0.165, -0.105, -0.39, 26, -36, 4], 'held'], [0.29, [-0.15, -0.075, -0.44, 10, -26, 0], 'held'], [0.36, [-0.145, -0.085, -0.46, 0, -24, -4], 'open'], [0.5, [-0.13, -0.24, -0.4, -10, -16, 4], 'relaxed'], [0.7, 'grip', 0]],
    w: [[0, 0, 0, 0, 0, 0, 0], [0.12, 0.02, -0.02, 0.02, -5, -3, -7], [0.34, 0.014, -0.02, 0.012, -4, -2, -6], [0.7, 0, 0, 0, 0, 0, 0]]
  },
  /** trading places with the paper double: the hand closes, a sharp pull towards the body */
  swap: {
    t: 0.5, back: 0.24,
    l: [[0, [-0.12, -0.2, -0.34, 20, -20, 0], 'open'], [0.05, [-0.09, -0.06, -0.46, 14, -26, 0], 'open'], [0.13, [-0.1, -0.08, -0.36, 30, -26, -10], 'fist'], [0.24, [-0.12, -0.24, -0.32, 24, -20, -10], 'fist'], [0.5, 'grip', 0]],
    w: [[0, 0, 0, 0, 0, 0, 0], [0.08, 0.015, -0.03, 0.03, -8, -4, -8], [0.24, 0.01, -0.015, 0.01, -3, -2, -4], [0.5, 0, 0, 0, 0, 0, 0]]
  }
};

for (var u in BELT) if (FIT[u]) BELT[u].hold.fit = FIT[u].L;

/* ------------------------------------------------------ shared movements */

var MOVES = {
  /** the old weapon drops out of the picture, the new one comes up from the same side; seconds before / after the change */
  out: { t: 0.09, w: [[0, 0, 0, 0, 0, 0, 0], [0.05, 0.018, -0.09, 0.02, -20, -5, -7], [0.09, 0.045, -0.28, 0.05, -50, -11, -14]] },
  draw: {
    long: { t: 0.42, w: [[0, 0.04, -0.44, 0.08, 4, -12, -34], [0.1, 0.014, -0.13, 0.05, 18, -4, -16], [0.2, -0.004, 0.006, -0.008, -3, 2, 3], [0.29, 0, -0.004, 0.002, 1, 0, -1], [0.42, 0, 0, 0, 0, 0, 0]], l: [[0, 'belt', 'reach'], [0.05, 'belt', 'reach'], [0.22, 'grip', 0], [0.42, 'grip', 0]] },
    tube: { t: 0.46, w: [[0, 0.04, -0.46, 0.1, 4, -10, -24], [0.12, 0.014, -0.12, 0.06, 17, -4, -12], [0.24, -0.002, -0.012, -0.004, -3, 1, 2], [0.33, 0, -0.004, 0.002, 1, 0, -0.5], [0.46, 0, 0, 0, 0, 0, 0]], l: [[0, 'belt', 'reach'], [0.05, 'belt', 'reach'], [0.24, 'grip', 0], [0.46, 'grip', 0]] },
    pistol: { t: 0.36, w: [[0, 0.03, -0.19, 0.1, -30, -7, -10], [0.08, 0.016, -0.07, 0.05, -11, -3, -7], [0.18, -0.004, 0.006, -0.01, 4, 1, 2], [0.26, 0, -0.003, 0.002, -1, 0, -0.5], [0.36, 0, 0, 0, 0, 0, 0]], l: [[0, 'belt', 'reach'], [0.07, 'belt', 'reach'], [0.22, 'grip', 0], [0.36, 'grip', 0]] },
    knife: { t: 0.34, w: [[0, 0.07, -0.2, 0.07, -36, -26, 54], [0.08, 0.034, -0.06, 0.02, -8, -17, 34], [0.17, -0.015, 0.012, -0.012, 8, 8, -8], [0.25, 0.002, -0.003, 0.002, -2, -1, 2], [0.34, 0, 0, 0, 0, 0, 0]] },
    fan: { t: 0.42, w: [[0, 0.06, -0.32, 0.1, -26, -10, -50], [0.09, 0.03, -0.1, 0.04, 2, -6, -34], [0.2, -0.012, 0.014, -0.016, -6, 4, 10], [0.3, 0.002, -0.004, 0.003, 1, 0, -2], [0.42, 0, 0, 0, 0, 0, 0]] },
    mallet: { t: 0.5, w: [[0, 0.1, -0.52, 0.1, -14, -10, -30], [0.12, 0.05, -0.17, 0.06, 4, -4, -16], [0.24, -0.008, 0.01, 0, -4, 2, 3], [0.36, 0.002, -0.006, 0.002, 1, 0, -1], [0.5, 0, 0, 0, 0, 0, 0]] }
  },
  /** start of a round: the weapon is brought up with care while the count runs */
  ready: { t: 1.0, w: [[0, 0.04, -0.3, 0.09, -30, 6, 14], [0.3, 0.03, -0.14, 0.05, -20, 2, 10], [0.62, -0.006, 0.004, -0.006, 2, 1, -2], [0.8, 0.001, -0.003, 0.001, -0.6, 0, 0.5], [1.0, 0, 0, 0, 0, 0, 0]] },
  /** struck down: grip lost */
  fall: { t: 0.7, w: [[0, 0, 0, 0, 0, 0, 0], [0.12, 0.02, -0.03, 0.02, 14, -10, -20], [0.4, 0.08, -0.34, 0.05, -40, -30, -60], [0.7, 0.12, -0.9, 0.1, -70, -40, -80]] },
  /** after a while without anything to do: he looks at his weapon from the side, below the field in which a rival may appear */
  idle: {
    long: [
      { t: 2.6, w: [[0, 0, 0, 0, 0, 0, 0], [0.22, 0.014, -0.034, 0.02, -2, -7, -10], [0.5, 0.006, -0.062, 0.035, -1, -19, -28], [1, -0.004, -0.058, 0.035, 1, -24, -34], [1.45, 0.006, -0.062, 0.035, -1, -18, -26], [1.8, 0.014, -0.034, 0.02, -2, -5, -8], [2.15, 0.004, -0.008, 0, -1, 0, 2], [2.6, 0, 0, 0, 0, 0, 0]] },
      { t: 2.0, w: [[0, 0, 0, 0, 0, 0, 0], [0.4, 0.01, -0.02, 0.02, -6, 2, 6], [0.9, 0.012, -0.022, 0.02, -7, 2, 7], [1.5, 0.002, 0, 0, 0, 0, 1], [2.0, 0, 0, 0, 0, 0, 0]], l: [[0, 'grip', 0], [0.25, 'grip:off', 'open'], [0.5, 'grip:off', 'fist'], [0.8, 'grip:off', 'open'], [1.2, 'grip', 0], [2.0, 'grip', 0]] }
    ],
    pistol: [
      { t: 2.2, w: [[0, 0, 0, 0, 0, 0, 0], [0.2, 0.004, -0.014, 0.02, 0, -10, -8], [0.45, -0.012, -0.012, 0.05, 7, -28, -24], [0.9, -0.014, -0.008, 0.05, 9, -34, -28], [1.35, -0.002, -0.008, 0.03, 2, -13, 8], [1.8, 0.002, -0.004, 0, -1, 1, 1], [2.2, 0, 0, 0, 0, 0, 0]] }
    ],
    knife: [
      { t: 1.8, w: [[0, 0, 0, 0, 0, 0, 0], [0.4, 0.004, -0.012, 0.02, -10, -6, -26], [0.75, 0.002, -0.016, 0.022, -13, -8, -34], [1.15, 0.004, -0.018, 0.02, -12, 4, 18], [1.4, 0.003, -0.012, 0.01, -6, 3, 12], [1.8, 0, 0, 0, 0, 0, 0]] }
    ],
    fan: [
      { t: 1.8, w: [[0, 0, 0, 0, 0, 0, 0], [0.4, -0.01, -0.03, 0.03, -2, 6, 8], [0.9, -0.005, -0.025, 0.03, -2, -8, -6], [1.4, 0, -0.012, 0.01, 0, 4, 5], [1.8, 0, 0, 0, 0, 0, 0]] }
    ],
    mallet: [
      { t: 2.4, w: [[0, 0, 0, 0, 0, 0, 0], [0.5, 0.01, -0.01, 0.02, -4, -4, -6], [1, 0.004, -0.03, 0, -7, -2, 4], [1.7, 0, -0.008, 0, -1, 0, 1], [2.4, 0, 0, 0, 0, 0, 0]] }
    ]
  }
};
MOVES.idle.tube = MOVES.idle.long;

/** Small displacements of a station: name after the colon in l keys (weapon axes). */
var SHIFT = {
  hung: [0, -0.012, 0, 0, 0, 0], above: [-0.02, 0.13, 0.1, 10, 0, 0], laid: [0, 0.04, 0.016, 2, 0, 0], lift: [-0.004, 0.05, 0.02, 12, 0, 0], start: [0, 0, 0, 0, 0, -55],
  wind: [0, -0.022, 0.062, 14, 0, 0], aslant: [-0.05, 0.045, 0.075, -10, 0, 0], enter: [-0.004, 0.02, 0.062, -5, 0, 0], partly: [0, 0, 0.0365, 0, 0, 0], pushed: [0, 0.004, 0.026, 0, 0, 0], round: [-0.11, -0.05, -0.13, 0, 0, 6],
  palmup: [0.0004, -0.0019, -0.0298, -1.7, 85.2, -10.1], palmdown: [-0.0268, -0.0019, -0.0016, 57.3, -88.5, 1.7],            // the fan rolled in the fist, see its cuts
  up: [0, 0.05, 0.012, 0, 0, 0], over: [-0.006, 0.026, 0.008, 0, 0, 0], below: [-0.012, -0.075, 0.03, 8, 0, 6], turn: [0, 0, 0, 0, 0, 55],
  bird: [-0.1, -0.12, 0.02, 0, 0, 0], wide: [-0.1, 0.1, 0.01, 0, 35, 0], away: [-0.04, 0.01, 0.03, 0, -10, 0], strike: [-0.012, 0.02, 0.05, 14, 0, 8], off: [-0.03, -0.045, 0.03, -14, 8, -12]
};

/** Where the left hand fetches things and where it rests when a weapon needs only one: out of the picture, lower left. */
var PLACES = { belt: [-0.17, -0.36, -0.27, 24, -14, 20], pouch: [-0.03, -0.36, -0.44, 34, -30, 40], rest: [-0.24, -0.46, -0.3, 10, -10, 10] };

/** Nodes that hang from the weapon: length of the pendulum in metres (an entry `hang` of the weapon counts more), how far it can turn before the weapon is in the way (degrees). */
var HANG = { Tassel: [0.055, 80], Knot: [0.06, 80], CordL: [0.1, 80], CordR: [0.1, 80], Charm: [0.06, 170] };

module.exports = { FINGERS: FINGERS, STANCE: STANCE, ARMS: ARMS, FIT: FIT, BELT: BELT, MOVES: MOVES, SHIFT: SHIFT, PLACES: PLACES, HANG: HANG };
