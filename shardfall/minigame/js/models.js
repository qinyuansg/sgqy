'use strict';
/**
 * Procedural low-poly models: weapons (first + third person share one mesh), the Striker robot
 * (built as separate limbs so it can animate and shatter), and small props.
 * Weapon space: -Z is the muzzle direction, +Y up, origin at the grip.
 */
var M = require('./math');
var G = require('./geom');
var D = require('./data');

var MeshBuilder = G.MeshBuilder;
var GLOW = G.MAT_GLOW;

/**
 * Part lists. Each entry: [shape, x, y, z, a, b, c, colourKey, extra]
 *  'b' box:      a,b,c = size x,y,z
 *  'c' cylinder: a = radius, b = length, c = segments, extra = axis ('x'|'y'|'z'), [9] = end radius
 *  's' sphere:   a = radius, b = segments
 *  'k' crystal:  a = radius, b = height (points along -Z when extra === 'z')
 * colour keys: body, accent, glow, metal, dark, grip
 */
var WEAPON_PARTS = {
  pulsar: {
    muzzle: [0, 0.055, -0.64], len: 0.95,
    parts: [
      ['b', 0, 0.045, -0.10, 0.058, 0.085, 0.36, 'body'],
      ['b', 0, 0.05, -0.36, 0.068, 0.072, 0.2, 'accent'],
      ['c', 0, 0.055, -0.52, 0.016, 0.16, 8, 'metal', 'z'],
      ['b', 0, 0.055, -0.61, 0.04, 0.04, 0.05, 'dark'],
      ['b', 0, 0.03, 0.17, 0.05, 0.075, 0.2, 'body'],
      ['b', 0, 0.0, 0.28, 0.054, 0.13, 0.04, 'accent'],
      ['b', 0, -0.075, -0.13, 0.04, 0.14, 0.065, 'accent'],
      ['b', 0, -0.06, 0.035, 0.04, 0.11, 0.05, 'grip'],
      ['b', 0, 0.102, -0.12, 0.022, 0.03, 0.18, 'dark'],
      ['b', 0, 0.128, -0.05, 0.03, 0.03, 0.04, 'dark'],
      ['b', 0, 0.125, -0.2, 0.012, 0.022, 0.012, 'glow'],
      ['b', 0.031, 0.05, -0.2, 0.004, 0.018, 0.3, 'glow'],
      ['b', -0.031, 0.05, -0.2, 0.004, 0.018, 0.3, 'glow']
    ]
  },
  hornet: {
    muzzle: [0, 0.05, -0.42], len: 0.62,
    parts: [
      ['b', 0, 0.045, -0.08, 0.06, 0.09, 0.28, 'body'],
      ['b', 0, 0.05, -0.27, 0.05, 0.06, 0.12, 'accent'],
      ['c', 0, 0.05, -0.37, 0.02, 0.1, 8, 'dark', 'z'],
      ['b', 0, -0.1, -0.07, 0.036, 0.2, 0.05, 'accent'],
      ['b', 0, -0.06, 0.04, 0.04, 0.11, 0.05, 'grip'],
      ['b', 0, 0.045, 0.12, 0.03, 0.03, 0.14, 'metal'],
      ['b', 0, 0.02, 0.2, 0.05, 0.1, 0.025, 'body'],
      ['b', 0, 0.1, -0.08, 0.02, 0.022, 0.12, 'dark'],
      ['b', 0.032, 0.06, -0.08, 0.004, 0.016, 0.2, 'glow'],
      ['b', -0.032, 0.06, -0.08, 0.004, 0.016, 0.2, 'glow']
    ]
  },
  breaker: {
    muzzle: [0, 0.06, -0.62], len: 0.95,
    parts: [
      ['b', 0, 0.045, -0.06, 0.064, 0.09, 0.3, 'body'],
      ['c', 0, 0.065, -0.4, 0.026, 0.42, 8, 'metal', 'z'],
      ['c', 0, 0.02, -0.36, 0.02, 0.32, 8, 'dark', 'z'],
      ['b', 0, 0.02, -0.32, 0.07, 0.055, 0.16, 'accent'],
      ['b', 0, 0.02, 0.18, 0.05, 0.08, 0.2, 'accent'],
      ['b', 0, -0.01, 0.29, 0.054, 0.12, 0.03, 'dark'],
      ['b', 0, -0.055, 0.04, 0.04, 0.1, 0.05, 'grip'],
      ['b', 0, 0.1, -0.56, 0.012, 0.02, 0.012, 'glow'],
      ['b', 0.034, 0.05, -0.06, 0.004, 0.02, 0.2, 'glow'],
      ['b', -0.034, 0.05, -0.06, 0.004, 0.02, 0.2, 'glow']
    ]
  },
  tricore: {
    muzzle: [0, 0.055, -0.66], len: 0.98,
    parts: [
      ['b', 0, 0.045, -0.1, 0.056, 0.09, 0.4, 'body'],
      ['b', 0, 0.055, -0.4, 0.07, 0.06, 0.2, 'accent'],
      ['c', 0.018, 0.045, -0.56, 0.011, 0.2, 6, 'metal', 'z'],
      ['c', -0.018, 0.045, -0.56, 0.011, 0.2, 6, 'metal', 'z'],
      ['c', 0, 0.075, -0.56, 0.011, 0.2, 6, 'metal', 'z'],
      ['b', 0, 0.03, 0.2, 0.046, 0.07, 0.22, 'body'],
      ['b', 0, 0.0, 0.3, 0.05, 0.14, 0.035, 'accent'],
      ['b', 0, -0.07, -0.02, 0.038, 0.13, 0.06, 'accent'],
      ['b', 0, -0.06, 0.1, 0.04, 0.11, 0.05, 'grip'],
      ['b', 0, 0.115, -0.1, 0.03, 0.04, 0.12, 'dark'],
      ['b', 0, 0.118, -0.165, 0.02, 0.026, 0.008, 'glow'],
      ['b', 0.03, 0.05, -0.14, 0.004, 0.03, 0.06, 'glow'],
      ['b', 0.03, 0.05, -0.24, 0.004, 0.03, 0.06, 'glow'],
      ['b', -0.03, 0.05, -0.14, 0.004, 0.03, 0.06, 'glow'],
      ['b', -0.03, 0.05, -0.24, 0.004, 0.03, 0.06, 'glow']
    ]
  },
  farsight: {
    muzzle: [0, 0.05, -0.92], len: 1.3,
    parts: [
      ['b', 0, 0.04, -0.08, 0.056, 0.08, 0.42, 'body'],
      ['c', 0, 0.05, -0.56, 0.016, 0.6, 8, 'metal', 'z'],
      ['b', 0, 0.05, -0.88, 0.036, 0.05, 0.08, 'dark'],
      ['b', 0, 0.05, -0.38, 0.05, 0.05, 0.22, 'accent'],
      ['c', 0, 0.125, -0.1, 0.03, 0.3, 10, 'dark', 'z'],
      ['c', 0, 0.125, -0.27, 0.036, 0.04, 10, 'accent', 'z'],
      ['c', 0, 0.125, -0.292, 0.028, 0.004, 10, 'glow', 'z'],
      ['b', 0, 0.09, -0.1, 0.02, 0.03, 0.06, 'dark'],
      ['b', 0, 0.025, 0.24, 0.046, 0.09, 0.26, 'accent'],
      ['b', 0, 0.07, 0.26, 0.04, 0.03, 0.14, 'body'],
      ['b', 0, -0.065, -0.1, 0.036, 0.1, 0.07, 'body'],
      ['b', 0, -0.06, 0.06, 0.04, 0.11, 0.05, 'grip'],
      ['b', 0.03, 0.04, -0.3, 0.004, 0.014, 0.36, 'glow'],
      ['b', -0.03, 0.04, -0.3, 0.004, 0.014, 0.36, 'glow']
    ]
  },
  comet: {
    muzzle: [0, 0.07, -0.6], len: 1.0,
    parts: [
      ['c', 0, 0.07, -0.16, 0.062, 0.62, 10, 'body', 'z'],
      ['c', 0, 0.07, -0.5, 0.078, 0.14, 10, 'accent', 'z'],
      ['c', 0, 0.07, -0.575, 0.05, 0.012, 10, 'glow', 'z'],
      ['c', 0, 0.07, 0.2, 0.074, 0.1, 10, 'accent', 'z'],
      ['b', 0, -0.03, -0.02, 0.04, 0.12, 0.05, 'grip'],
      ['b', 0, -0.03, -0.26, 0.04, 0.1, 0.05, 'grip'],
      ['b', 0, 0.15, -0.14, 0.024, 0.05, 0.12, 'dark'],
      ['b', 0.064, 0.07, -0.16, 0.006, 0.03, 0.34, 'glow'],
      ['b', -0.064, 0.07, -0.16, 0.006, 0.03, 0.34, 'glow']
    ]
  },
  sidekick: {
    muzzle: [0, 0.05, -0.24], len: 0.36,
    parts: [
      ['b', 0, 0.05, -0.08, 0.042, 0.06, 0.26, 'accent'],
      ['b', 0, 0.015, -0.06, 0.038, 0.03, 0.2, 'body'],
      ['b', 0, -0.05, 0.02, 0.038, 0.12, 0.055, 'grip'],
      ['c', 0, 0.05, -0.215, 0.012, 0.03, 6, 'dark', 'z'],
      ['b', 0, 0.086, 0.03, 0.02, 0.014, 0.02, 'dark'],
      ['b', 0, 0.086, -0.19, 0.008, 0.014, 0.01, 'glow'],
      ['b', 0.022, 0.05, -0.08, 0.003, 0.012, 0.16, 'glow'],
      ['b', -0.022, 0.05, -0.08, 0.003, 0.012, 0.16, 'glow']
    ]
  },
  zip: {
    muzzle: [0, 0.045, -0.26], len: 0.4,
    parts: [
      ['b', 0, 0.04, -0.06, 0.05, 0.08, 0.24, 'body'],
      ['b', 0, 0.045, -0.2, 0.036, 0.04, 0.08, 'accent'],
      ['b', 0, -0.1, -0.02, 0.032, 0.2, 0.045, 'accent'],
      ['b', 0, -0.045, 0.045, 0.038, 0.1, 0.05, 'grip'],
      ['b', 0, 0.09, -0.06, 0.016, 0.018, 0.1, 'dark'],
      ['b', 0.027, 0.045, -0.06, 0.003, 0.03, 0.12, 'glow'],
      ['b', -0.027, 0.045, -0.06, 0.003, 0.03, 0.12, 'glow']
    ]
  },
  verdict: {
    muzzle: [0, 0.06, -0.36], len: 0.5,
    parts: [
      ['b', 0, 0.05, -0.04, 0.05, 0.075, 0.16, 'body'],
      ['c', 0, 0.045, -0.06, 0.042, 0.09, 8, 'accent', 'z'],
      ['b', 0, 0.065, -0.22, 0.04, 0.05, 0.26, 'metal'],
      ['b', 0, 0.03, -0.2, 0.03, 0.025, 0.2, 'body'],
      ['b', 0, -0.055, 0.045, 0.04, 0.13, 0.058, 'grip'],
      ['b', 0, 0.1, 0.03, 0.02, 0.02, 0.03, 'dark'],
      ['b', 0, 0.098, -0.33, 0.01, 0.018, 0.012, 'glow'],
      ['c', 0, 0.045, -0.108, 0.03, 0.004, 8, 'glow', 'z']
    ]
  },
  shiv: {
    muzzle: [0, 0.02, -0.3], len: 0.4, melee: true,
    parts: [
      ['b', 0, 0, 0.03, 0.03, 0.036, 0.12, 'grip'],
      ['b', 0, 0, -0.04, 0.06, 0.02, 0.02, 'accent'],
      ['b', 0, 0.004, -0.16, 0.01, 0.05, 0.22, 'metal'],
      ['b', 0, -0.02, -0.16, 0.014, 0.012, 0.22, 'glow'],
      ['k', 0, 0.004, -0.27, 0.016, 0.06, 'glow', 'z']
    ]
  },
  arcblade: {
    muzzle: [0, 0, -0.8], len: 1.0, melee: true,
    parts: [
      ['c', 0, 0, 0.04, 0.02, 0.2, 8, 'grip', 'z'],
      ['b', 0, 0, -0.07, 0.11, 0.03, 0.03, 'accent'],
      ['c', 0, 0, 0.15, 0.028, 0.03, 8, 'accent', 'z'],
      ['b', 0, 0, -0.44, 0.012, 0.06, 0.7, 'glow'],
      ['b', 0, 0, -0.44, 0.03, 0.02, 0.68, 'glow'],
      ['k', 0, 0, -0.79, 0.032, 0.1, 'glow', 'z']
    ]
  },
  quake: {
    muzzle: [0, 0, -0.9], len: 1.15, melee: true,
    parts: [
      ['c', 0, 0, -0.3, 0.02, 0.95, 8, 'grip', 'z'],
      ['b', 0, 0, -0.84, 0.3, 0.18, 0.18, 'body'],
      ['b', 0.16, 0, -0.84, 0.03, 0.2, 0.2, 'accent'],
      ['b', -0.16, 0, -0.84, 0.03, 0.2, 0.2, 'accent'],
      ['b', 0, 0.094, -0.84, 0.2, 0.008, 0.1, 'glow'],
      ['b', 0, -0.094, -0.84, 0.2, 0.008, 0.1, 'glow'],
      ['c', 0, 0, 0.19, 0.03, 0.04, 8, 'accent', 'z']
    ]
  },
  frag: {
    muzzle: [0, 0, 0], len: 0.26, orb: true,
    parts: [
      ['s', 0, 0, 0, 0.085, 10, 'body'],
      ['c', 0, 0, 0, 0.09, 0.03, 10, 'accent', 'y'],
      ['c', 0, 0.09, 0, 0.03, 0.04, 8, 'dark', 'y'],
      ['c', 0, 0, 0, 0.092, 0.01, 10, 'glow', 'y']
    ]
  },
  stun: {
    muzzle: [0, 0, 0], len: 0.26, orb: true,
    parts: [
      ['s', 0, 0, 0, 0.08, 10, 'accent'],
      ['c', 0, 0, 0, 0.088, 0.02, 10, 'glow', 'y'],
      ['c', 0, 0, 0, 0.088, 0.02, 10, 'glow', 'x'],
      ['c', 0, 0.085, 0, 0.026, 0.04, 8, 'dark', 'y']
    ]
  },
  medi: {
    muzzle: [0, 0, 0], len: 0.3, orb: true,
    parts: [
      ['c', 0, 0, 0, 0.06, 0.2, 10, 'body', 'y'],
      ['c', 0, 0.11, 0, 0.045, 0.03, 10, 'accent', 'y'],
      ['c', 0, -0.11, 0, 0.045, 0.03, 10, 'accent', 'y'],
      ['b', 0, 0, -0.058, 0.07, 0.022, 0.01, 'glow'],
      ['b', 0, 0, -0.058, 0.022, 0.07, 0.01, 'glow'],
      ['c', 0, 0, 0, 0.063, 0.012, 10, 'glow', 'y']
    ]
  },
  dash: {
    muzzle: [0, 0, 0], len: 0.3, orb: true,
    parts: [
      ['k', 0, -0.1, 0, 0.07, 0.2, 'glow', 'y'],
      ['c', 0, 0, 0, 0.085, 0.02, 8, 'accent', 'y'],
      ['c', 0, -0.07, 0, 0.06, 0.02, 8, 'body', 'y']
    ]
  }
};

var _rz = M.m4.create();

function finishColors(finishId) {
  var f = D.FINISHES[finishId] || D.FINISHES.stock;
  return {
    body: M.hex(f.body), accent: M.hex(f.accent), glow: M.hex(f.glow),
    metal: [0.42, 0.45, 0.54], dark: [0.1, 0.11, 0.15], grip: [0.13, 0.14, 0.19]
  };
}

function addParts(b, parts, cols) {
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i], col = cols[p[7]] || cols.body;
    var mat = p[7] === 'glow' ? GLOW : 0;
    if (p[0] === 'b') b.box(p[1], p[2], p[3], p[4], p[5], p[6], col, { mat: mat, ao: 0.86 });
    else if (p[0] === 'c') b.cyl(p[1], p[2], p[3], p[4], p[5], p[6], col, { mat: mat, axis: p[8] || 'y', r1: p[9] });
    else if (p[0] === 's') b.sphere(p[1], p[2], p[3], p[4], p[5], col, { mat: mat });
    else if (p[0] === 'k') {
      if (p[8] === 'z') {
        // crystal builder grows along +Y; rotate so it points down -Z
        M.m4.identity(_rz);
        M.m4.translate(_rz, _rz, p[1], p[2], p[3]);
        M.m4.rotateX(_rz, _rz, -Math.PI / 2);
        b.setTransform(_rz);
        b.crystal(0, 0, 0, p[4], p[5], col, { mat: mat, seg: 4, tip: 0.7 });
        b.setTransform(null);
      } else b.crystal(p[1], p[2], p[3], p[4], p[5], col, { mat: mat, seg: 6 });
    }
  }
}

/** Returns raw mesh data for a weapon with a finish applied. */
function buildWeapon(id, finishId) {
  var def = WEAPON_PARTS[id];
  var b = new MeshBuilder();
  addParts(b, def.parts, finishColors(finishId));
  return b.finish();
}

/**
 * Striker robot limbs. colours: { body, trim, glow } as 0xRRGGBB.
 * Returns raw mesh data per limb; pivots are at the joints.
 */
function buildStriker(c) {
  var body = M.hex(c.body), trim = M.hex(c.trim), glow = M.hex(c.glow);
  var dark = [0.12, 0.13, 0.18], out = {}, b;

  // torso — origin at the hips
  b = new MeshBuilder();
  b.box(0, 0.05, 0, 0.44, 0.18, 0.27, trim, { ao: 0.85 });
  b.box(0, 0.36, 0, 0.6, 0.44, 0.34, body, { ao: 0.85 });
  b.box(0, 0.4, -0.172, 0.4, 0.26, 0.03, trim, { ao: 0.9 });
  b.box(0, 0.41, -0.19, 0.12, 0.12, 0.02, glow, { mat: GLOW });
  b.box(0, 0.36, 0.2, 0.36, 0.34, 0.1, trim, { ao: 0.85 });
  b.box(0.11, 0.36, 0.255, 0.07, 0.2, 0.02, glow, { mat: GLOW });
  b.box(-0.11, 0.36, 0.255, 0.07, 0.2, 0.02, glow, { mat: GLOW });
  b.box(0, 0.6, 0, 0.16, 0.06, 0.16, dark);
  out.torso = b.finish();

  // head — origin at the neck
  b = new MeshBuilder();
  b.box(0, 0.2, 0, 0.4, 0.36, 0.4, body, { ao: 0.88 });
  b.box(0, 0.215, -0.205, 0.34, 0.11, 0.025, glow, { mat: GLOW });
  b.box(0, 0.215, -0.2, 0.38, 0.15, 0.02, dark);
  b.box(0, 0.42, 0.02, 0.05, 0.1, 0.26, trim);
  b.box(0.21, 0.2, 0.02, 0.03, 0.14, 0.14, trim);
  b.box(-0.21, 0.2, 0.02, 0.03, 0.14, 0.14, trim);
  b.box(0, 0.05, -0.16, 0.2, 0.06, 0.1, trim);
  out.head = b.finish();

  // arms — origin at the shoulder, hanging down -Y
  for (var s = -1; s <= 1; s += 2) {
    b = new MeshBuilder();
    b.box(s * 0.02, 0.02, 0, 0.2, 0.16, 0.26, trim, { ao: 0.9 });
    b.box(0, -0.2, 0, 0.14, 0.3, 0.16, body, { ao: 0.86 });
    b.box(0, -0.42, 0, 0.16, 0.16, 0.18, trim, { ao: 0.9 });
    b.box(0, -0.56, 0, 0.13, 0.12, 0.15, dark);
    b.box(s * 0.073, -0.42, 0, 0.012, 0.08, 0.1, glow, { mat: GLOW });
    if (s < 0) out.armL = b.finish(); else out.armR = b.finish();
  }

  // legs — origin at the hip joint
  for (s = -1; s <= 1; s += 2) {
    b = new MeshBuilder();
    b.box(0, -0.2, 0, 0.2, 0.36, 0.23, body, { ao: 0.86 });
    b.box(0, -0.4, -0.02, 0.21, 0.1, 0.25, trim, { ao: 0.9 });
    b.box(0, -0.6, 0, 0.18, 0.34, 0.2, trim, { ao: 0.84 });
    b.box(0, -0.81, -0.04, 0.22, 0.1, 0.32, dark);
    b.box(s * 0.103, -0.6, 0, 0.01, 0.2, 0.06, glow, { mat: GLOW });
    if (s < 0) out.legL = b.finish(); else out.legR = b.finish();
  }
  return out;
}

/** Small shared props: shard debris, projectiles, pads, markers. */
function buildProps() {
  var out = {}, b;
  b = new MeshBuilder();
  b.crystal(0, -0.12, 0, 0.09, 0.3, [1, 1, 1], { seg: 4, base: 0.08, tip: 0.5 });
  out.shard = b.finish();

  b = new MeshBuilder();
  b.sphere(0, 0, 0, 0.14, 8, [1, 0.62, 0.25], { mat: GLOW });
  b.crystal(0, 0, 0, 0.1, 0.4, [1, 0.85, 0.5], { seg: 5 });
  out.rocket = b.finish();

  b = new MeshBuilder();
  b.cyl(0, 0.04, 0, 1.05, 0.08, 16, [0.16, 0.18, 0.26]);
  b.cyl(0, 0.09, 0, 0.82, 0.03, 16, [0.3, 1, 0.75], { mat: GLOW });
  b.cyl(0, 0.11, 0, 0.5, 0.02, 16, [0.12, 0.14, 0.2]);
  b.crystal(0, 0.1, 0, 0.16, 0.34, [0.5, 1, 0.85], { seg: 4 });
  out.pad = b.finish();

  b = new MeshBuilder();
  b.cyl(0, 0.1, 0, 1.7, 0.2, 20, [0.2, 0.23, 0.34]);
  b.cyl(0, 0.21, 0, 1.5, 0.03, 20, [0.25, 0.85, 1], { mat: GLOW });
  b.cyl(0, 0.23, 0, 1.36, 0.02, 20, [0.14, 0.16, 0.24]);
  out.podium = b.finish();

  // the star shard that falls mid-round: a large double-pointed crystal with two splinters
  b = new MeshBuilder();
  b.crystal(0, -0.28, 0, 0.3, 1.0, [0.72, 0.97, 1], { seg: 6, base: 0.42, tip: 0.46 });
  b.crystal(0.3, -0.05, 0.1, 0.1, 0.42, [1, 1, 1], { seg: 4, base: 0.14, tip: 0.5, twist: 0.6 });
  b.crystal(-0.26, 0.12, -0.16, 0.08, 0.34, [0.86, 0.8, 1], { seg: 4, base: 0.12, tip: 0.5, twist: 1.7 });
  out.starShard = b.finish();
  return out;
}

module.exports = {
  WEAPON_PARTS: WEAPON_PARTS,
  buildWeapon: buildWeapon,
  buildStriker: buildStriker,
  buildProps: buildProps,
  finishColors: finishColors
};
