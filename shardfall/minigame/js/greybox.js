'use strict';
/**
 * Greybox: plain shapes for everything the simulation knows, coloured by surface. They stand in for the
 * finished art of a court while it is not loaded (Scene.create falls back to them) and make tests readable.
 */
var G = require('./geom');
var Assets = require('./assets');

/** linear-ish display colours per surface code */
var COL = {
  stone: [0.42, 0.45, 0.48], sandstone: [0.72, 0.47, 0.32], wood: [0.55, 0.16, 0.11], bronze: [0.33, 0.42, 0.36], ceramic: [0.36, 0.28, 0.25],
  plaster: [0.8, 0.77, 0.7], snow: [0.92, 0.94, 0.97], cloth: [0.86, 0.5, 0.16], paper: [0.93, 0.89, 0.78], leaf: [0.24, 0.32, 0.2], sand: [0.8, 0.6, 0.42]
};
/** pieces whose colour is not that of their surface */
var ROLE = { cloth1: [0.18, 0.22, 0.42], crates: [0.5, 0.36, 0.22], frame: [0.4, 0.3, 0.2], pole: [0.38, 0.12, 0.09], trunk: [0.27, 0.2, 0.17], wheel: [0.42, 0.29, 0.19], bridge: [0.55, 0.54, 0.52] };
var DYE = [[0.16, 0.2, 0.5], [0.86, 0.5, 0.12], [0.62, 0.12, 0.1], [0.2, 0.36, 0.34], [0.83, 0.62, 0.2], [0.42, 0.14, 0.3], [0.16, 0.2, 0.5]];
var WATER = [0.2, 0.32, 0.38];

/** Meshes of a court: one opaque mesh with everything in it. */
function court(w) {
  var b = new G.MeshBuilder(true), i, vat = 0;
  for (i = 0; i < w.n; i++) {
    if (w.surf[i] === 'air') continue;
    if (w.role[i] === 'wheel') continue;                       // the turning wheel is drawn by props.js
    var c = ROLE[w.id[i]] || ROLE[w.role[i]] || COL[w.surf[i]] || COL.stone, h = w.y1[i] - w.y0[i], cy = (w.y0[i] + w.y1[i]) / 2;
    var o = { mat: w.role[i] === 'floor' || w.role[i] === 'dais' ? G.MAT_TILE : G.MAT_PLAIN, ao: 0.7 };
    if (w.role[i] === 'vat') o.top = DYE[vat++ % DYE.length];
    if (w.r[i] > 0) b.cyl(w.cx[i], cy, w.cz[i], w.r[i], h, w.r[i] > 0.6 ? 24 : 12, c, o);
    else b.box(w.cx[i], cy, w.cz[i], w.x1[i] - w.x0[i], h, w.z1[i] - w.z0[i], c, o);
  }
  for (i = 0; i < w.water.length; i++) {
    var v = w.water[i];
    b.box((v.min[0] + v.max[0]) / 2, v.y - 0.01, (v.min[1] + v.max[1]) / 2, v.max[0] - v.min[0], 0.02, v.max[1] - v.min[1], WATER, { ao: 1, skipBottom: true });
  }
  return [b.finish()];
}

/** size of the crane; its keel stands 3 cm below the origin */
var FOLD = [0.45, 0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0.45, 0, 0, 0.042, 0, 1];

/** Moving and small things, relative to their pivot. */
function piece(kind, d) {
  var b = new G.MeshBuilder(), i, a, gold = [0.8, 0.6, 0.24], red = [0.6, 0.12, 0.08], paper = [0.94, 0.9, 0.8], dark = [0.2, 0.17, 0.15];
  if (kind === 'bell') {
    var top = d.top - d.pivot[1], h = d.top - d.lip;
    b.cyl(0, top + 0.18, 0, 0.12, 0.36, 10, COL.bronze);
    b.cyl(0, top - h * 0.45, 0, d.r * 0.9, h * 0.9, 24, COL.bronze, { r1: d.r * 0.72, ao: 0.75 });
    b.cyl(0, top - h * 0.95, 0, d.r, h * 0.1, 24, [0.4, 0.48, 0.38], { r1: d.r * 0.9 });
  } else if (kind === 'gong') {
    b.cyl(0, d.cy - d.pivot[1], 0, d.r, d.th, 24, [0.6, 0.45, 0.2], { axis: d.axis });
    b.cyl(0, d.cy - d.pivot[1], 0, d.r * 0.3, d.th * 1.9, 16, gold, { axis: d.axis });
    for (i = -1; i <= 1; i += 2) b.box(0, (d.cy - d.pivot[1] + d.r * 0.8) / 2, i * d.r * 0.5, 0.03, d.pivot[1] - d.cy - d.r * 0.8, 0.03, dark);
  } else if (kind === 'wheel') {
    b.cyl(0, 0, 0, 0.3, 1.5, 12, dark, { axis: 'z' });
    var m = new Float32Array(16);
    for (i = 0; i < 16; i++) {
      a = i / 16 * Math.PI * 2;
      var c = Math.cos(a), s = Math.sin(a);
      m[0] = c; m[1] = s; m[4] = -s; m[5] = c; m[10] = 1; m[15] = 1;
      b.setTransform(m);
      if (i % 2 === 0) b.box(d.r * 0.5, 0, 0, d.r, 0.13, 0.12, ROLE.wheel);
      b.box(d.r * 0.9, 0, 0, 0.6, 0.05, 1.2, [0.5, 0.36, 0.24]);
      b.box(d.r * 0.97, 0, 0.5, 0.12, d.r * 0.4, 0.1, ROLE.wheel); b.box(d.r * 0.97, 0, -0.5, 0.12, d.r * 0.4, 0.1, ROLE.wheel);
    }
    b.setTransform(null);
  } else if (kind === 'lantern') {
    b.cyl(0, -0.2, 0, 0.008, 0.4, 5, dark); b.sphere(0, -0.58, 0, 0.18, 12, [0.95, 0.72, 0.4], { sy: 1.1, mat: G.MAT_GLOW });
  } else if (kind === 'dart') {                                 // 0.31 m, point towards -Z
    b.cyl(0, 0, 0.02, 0.006, 0.26, 6, [0.45, 0.3, 0.18], { axis: 'z' }); b.cyl(0, 0, -0.14, 0.001, 0.06, 6, gold, { axis: 'z', r1: 0.008 });
    b.box(0, 0, 0.12, 0.09, 0.003, 0.08, red); b.box(0, 0, 0.12, 0.003, 0.09, 0.08, paper);
  } else if (kind === 'ball') b.sphere(0, 0, 0, 0.5, 8, [0.3, 0.3, 0.32]);
  else if (kind === 'rocket') {                                 // the paper crow, nose towards -Z
    b.cyl(0, 0, 0, 0.055, 0.46, 10, red, { axis: 'z' }); b.cyl(0, 0, -0.3, 0.004, 0.14, 10, gold, { axis: 'z', r1: 0.055 });
    b.box(0, 0.02, -0.02, 0.62, 0.012, 0.2, paper); b.box(0, 0.02, 0.24, 0.3, 0.01, 0.12, paper);
  } else if (kind === 'frag') {
    for (i = 0; i < 6; i++) { a = i / 6 * Math.PI * 2; b.cyl(Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045, 0.022, 0.17, 8, red); }
    b.cyl(0, 0, 0, 0.075, 0.03, 12, gold); b.cyl(0, 0.12, 0, 0.004, 0.08, 5, dark);
  } else if (kind === 'stun') {
    b.cyl(0, 0, 0, 0.07, 0.11, 14, gold, { r1: 0.045 }); b.cyl(0, 0.1, 0, 0.012, 0.1, 8, dark);
  } else if (kind === 'crane') {                                // body and tail, 0.55 m across; wings are separate so they can beat
    b.setTransform(FOLD);
    b.crystal(0, -0.04, 0, 0.1, 0.24, gold, { seg: 4, mat: G.MAT_PLAIN, base: 0.12 });
    b.tri([0, 0.02, -0.12], [0.05, 0.12, -0.02], [0, 0.4, -0.42], gold); b.tri([0, 0.02, -0.12], [0, 0.4, -0.42], [-0.05, 0.12, -0.02], gold);
    b.tri([0, 0.4, -0.42], [0.02, 0.36, -0.4], [0, 0.3, -0.6], gold); b.tri([0, 0.4, -0.42], [0, 0.3, -0.6], [-0.02, 0.36, -0.4], gold);
    b.tri([0, 0.02, 0.1], [0, 0.34, 0.56], [0.05, 0.1, 0.02], gold); b.tri([0, 0.02, 0.1], [-0.05, 0.1, 0.02], [0, 0.34, 0.56], gold);
  } else if (kind === 'wing') {                                 // right wing; mirror it for the left one
    b.setTransform(FOLD);
    b.tri([0.03, 0.08, -0.12], [0.03, 0.08, 0.16], [0.62, 0.1, 0.1], gold); b.tri([0.03, 0.08, -0.12], [0.62, 0.1, 0.1], [0.03, 0.08, 0.16], [0.7, 0.52, 0.2]);
  }
  return b.finish();
}

/** GPU mesh of a piece, built once per renderer. */
function mesh(r, kind, d) {
  var c = r.greybox || (r.greybox = {});
  return c[kind] || (c[kind] = r.createMesh(piece(kind, d)));
}

/** Draw a finished model when its file is loaded, else the plain piece. */
function put(r, name, kind, m) {
  var md = Assets.model ? Assets.model(name) : null;
  if (md && r.drawModel) r.drawModel(md, m, SHADOW); else r.draw(mesh(r, kind), m, 1, null, 0.3);
}
var SHADOW = { shadow: 1 };

/* ------------------------------------------------- light and intro cameras per court */

function env(o) {
  return {
    sunDir: o.sun, sunCol: o.sunCol, skyCol: o.sky, groundCol: o.ground, fogCol: o.fog, fogSun: o.fogSun, fogDensity: o.den, fogHeight: 0.12, fogMax: 0.9,
    zenith: o.zenith, horizon: o.fog, below: o.ground, sunDisc: o.sunCol, cloudCol: o.cloud, clouds: o.clouds, stars: o.stars || 0, bakeK: 0.5,
    grade: { sat: 1.02, contrast: 1.06, tint: o.tint || [1, 1, 1], vignette: 0.28, grain: 0.015, bloom: o.bloom || 0.4 }
  };
}

var LOOK = {
  court: {
    env: function () {
      return env({ sun: [0.5, 0.55, 0.42], sunCol: [1.0, 0.9, 0.76], sky: [0.55, 0.62, 0.74], ground: [0.38, 0.38, 0.41], fog: [0.78, 0.84, 0.91], fogSun: [1.0, 0.93, 0.82],
        den: 0.00018, zenith: [0.36, 0.52, 0.74], cloud: [0.98, 0.98, 1], clouds: 0.5 });
    },
    shots: [{ p0: [2.6, 2.2, 15.2], p1: [0.41, 1.87, 12.3], t0: [3, 3.2, -4], t1: [1, 2.8, -4], dur: 2.6 }, { p0: [3.6, 2.4, -1.2], p1: [5, 2.0, -1.8], t0: [8.96, 4.4, -6.4], t1: [8.96, 4.2, -6.4], dur: 2.2 }]
  },
  foundry: {
    env: function () {
      return env({ sun: [-0.62, 0.36, 0.42], sunCol: [1.15, 0.72, 0.42], sky: [0.52, 0.46, 0.52], ground: [0.4, 0.28, 0.22], fog: [0.93, 0.7, 0.52], fogSun: [1.0, 0.8, 0.52],
        den: 0.00022, zenith: [0.4, 0.48, 0.66], cloud: [1, 0.82, 0.68], clouds: 0.4, tint: [1.02, 0.99, 0.95], bloom: 0.6 });
    },
    shots: [{ p0: [-2.4, 2.6, 15], p1: [0.25, 1.9, 11.8], t0: [-3, 2.6, -4], t1: [-2, 2.33, -5], dur: 2.6 }, { p0: [-3.4, 1.7, -0.6], p1: [-4.6, 2, -1.2], t0: [-9.6, 3.6, -4.6], t1: [-9.6, 3.2, -4.6], dur: 2.2 }]
  },
  hollow: {
    env: function () {
      return env({ sun: [0.34, 0.7, -0.5], sunCol: [0.46, 0.55, 0.84], sky: [0.34, 0.38, 0.6], ground: [0.22, 0.2, 0.3], fog: [0.13, 0.16, 0.3], fogSun: [0.3, 0.34, 0.52],
        den: 0.0004, zenith: [0.04, 0.05, 0.13], cloud: [0.24, 0.26, 0.4], clouds: 0.4, stars: 1, tint: [0.97, 0.99, 1.05], bloom: 1.0 });
    },
    shots: [{ p0: [2.8, 2.4, 13.4], p1: [0.8, 1.74, 9.2], t0: [0, 2.6, -6], t1: [0, 2.73, -6], dur: 2.6 }, { p0: [-4.4, 1.4, 1.6], p1: [-2.6, 1.7, 0.4], t0: [3, 0.6, -2], t1: [2, 1.4, -8], dur: 2.2 }]
  },
  sunken: {
    env: function () {
      return env({ sun: [-0.72, 0.342, -0.604], sunCol: [1.1, 0.88, 0.62], sky: [0.6, 0.53, 0.42], ground: [0.42, 0.34, 0.25], fog: [0.82, 0.72, 0.55], fogSun: [1.0, 0.86, 0.62],
        den: 0.0006, zenith: [0.66, 0.6, 0.48], cloud: [0.9, 0.82, 0.68], clouds: 0.2, tint: [1.01, 1, 0.98], bloom: 0.5 });
    },
    shots: [{ p0: [3.4, 1.0, 15.2], p1: [1.4, 1.5, 12.8], t0: [-1.5, 6.5, -10], t1: [-0.6, 3.0, -8], dur: 2.6 }, { p0: [-6.8, 0.7, 5.4], p1: [-5.6, 1.3, 4.6], t0: [0.4, 4.2, -1], t1: [0.4, 2.4, -1], dur: 2.2 }]
  }
};
LOOK.lobby = { env: LOOK.court.env, shots: [] };

module.exports = { court: court, piece: piece, mesh: mesh, put: put, LOOK: LOOK, COL: COL, DYE: DYE };
