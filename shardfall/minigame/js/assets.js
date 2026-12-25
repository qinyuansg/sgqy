'use strict';
/**
 * GPU asset cache: weapon meshes per finish, Striker limb sets per colour scheme, props,
 * and a render-to-texture atlas with a side-view icon for every weapon.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var Models = require('./models');
var G = require('./geom');

var CELL_W = 256, CELL_H = 128, COLS = 4, ROWS = 4;

var A = {
  r: null,
  weapons: {},
  strikers: {},
  props: {},
  fpArm: null,
  iconTarget: null,
  iconInfo: {},     // weapon id -> { finish, cell }
  iconDirty: [],
  _v: m4.create(), _p: m4.create(), _vp: m4.create(), _m: m4.create()
};

A.init = function (renderer) {
  A.r = renderer;
  var p = Models.buildProps();
  for (var k in p) A.props[k] = renderer.createMesh(p[k]);
  // first-person forearm + glove
  var b = new G.MeshBuilder();
  b.box(0, 0, 0.17, 0.085, 0.085, 0.34, [0.86, 0.89, 0.95], { ao: 0.85 });
  b.box(0, 0, -0.03, 0.1, 0.1, 0.1, [0.13, 0.14, 0.19]);
  b.box(0, 0.045, 0.12, 0.05, 0.012, 0.12, [0.25, 0.85, 1], { mat: G.MAT_GLOW });
  A.fpArm = renderer.createMesh(b.finish());
  A.iconTarget = renderer.createTarget(CELL_W * COLS, CELL_H * ROWS);
  for (var i = 0; i < D.WEAPON_IDS.length; i++) {
    A.iconInfo[D.WEAPON_IDS[i]] = { finish: null, cell: i };
    A.iconDirty.push(D.WEAPON_IDS[i]);
  }
};

A.weapon = function (id, finish) {
  finish = finish || 'stock';
  var key = id + ':' + finish;
  var m = A.weapons[key];
  if (!m) { m = A.r.createMesh(Models.buildWeapon(id, finish)); A.weapons[key] = m; }
  return m;
};

A.striker = function (body, trim, glow) {
  var key = body + ':' + trim + ':' + glow;
  var s = A.strikers[key];
  if (!s) {
    var raw = Models.buildStriker({ body: body, trim: trim, glow: glow });
    s = {};
    for (var k in raw) s[k] = A.r.createMesh(raw[k]);
    A.strikers[key] = s;
  }
  return s;
};

/** Mark a weapon icon for re-rendering with the given finish. */
A.setIconFinish = function (id, finish) {
  var info = A.iconInfo[id];
  if (!info || info.finish === finish) return;
  info.want = finish;
  if (A.iconDirty.indexOf(id) < 0) A.iconDirty.push(id);
};

/** Call once per frame before the scene is queued. Renders at most a few icons per call. */
A.updateIcons = function (finishOf) {
  var r = A.r, n = 0;
  if (!A.iconTarget || !A.iconTarget.ok) { A.iconDirty.length = 0; return; }
  while (A.iconDirty.length && n < 4) {
    var id = A.iconDirty.shift(), info = A.iconInfo[id];
    var finish = info.want || (finishOf ? finishOf(id) : 'stock');
    info.finish = finish; info.want = null;
    var mesh = A.weapon(id, finish), def = Models.WEAPON_PARTS[id];
    var bd = mesh.bounds;
    var cy = (bd[1] + bd[4]) / 2, cz = (bd[2] + bd[5]) / 2;
    var halfW = Math.max((bd[5] - bd[2]) * 0.56, (bd[4] - bd[1]) * 1.12, 0.12) * (def.orb ? 1.15 : 1);
    var halfH = halfW * CELL_H / CELL_W;
    m4.lookAt(A._v, 4, cy + 0.9, cz - 0.9, 0, cy, cz, 0, 1, 0);
    m4.ortho(A._p, -halfW, halfW, -halfH, halfH, 0.1, 12);
    m4.multiply(A._vp, A._p, A._v);
    r.begin();
    m4.identity(A._m);
    r.draw(mesh, A._m, 0, null, 0.5);
    var cx = info.cell % COLS, cyy = Math.floor(info.cell / COLS);
    r.renderToTexture({ fbo: A.iconTarget.fbo, x: cx * CELL_W, y: cyy * CELL_H, w: CELL_W, h: CELL_H }, A._vp, [4, cy + 0.9, cz - 0.9]);
    n++;
  }
  if (n) r.begin();
};

/** Draw a weapon icon with the UI (2:1 aspect). */
A.drawIcon = function (ui, id, x, y, w, col, a) {
  var info = A.iconInfo[id];
  if (!info || !A.iconTarget || !A.iconTarget.ok) return;
  var cx = info.cell % COLS, cy = Math.floor(info.cell / COLS);
  var u0 = cx / COLS, u1 = (cx + 1) / COLS, v0 = cy / ROWS, v1 = (cy + 1) / ROWS;
  ui.image(A.iconTarget.tex, x, y, w, w / 2, u0, v0, u1, v1, col, a);
};

module.exports = A;
