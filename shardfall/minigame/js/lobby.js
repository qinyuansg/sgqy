'use strict';
/**
 * The 3D scene behind the menus: the player's fighter, the weapon showcase and the camera.
 * Menu code talks to it only through the methods below.
 */
var M = require('./math');
var m4 = M.m4;
var P = require('./platform');
var R = require('./renderer');
var S = require('./save');
var WorldMod = require('./world');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Assets = require('./assets');
var Audio = require('./audio');

var _m = m4.create(), _cw = m4.create();
var _pvTint = [1.3, 1.3, 1.35];   // showroom lighting: the weapon reads against dark panels

function Lobby(g) {
  this.g = g; this.r = g.r; this.fx = g.fx; this.ui = g.ui;
  this.time = 0;
  this.world = WorldMod.buildMap('lobby');
  this.meshes = [];
  for (var i = 0; i < this.world.meshes.length; i++) this.meshes.push(this.r.createMesh(this.world.meshes[i]));
  this.world.meshes = null;
  this.cam = new R.Camera();
  this.cam.pos = [1.0, 1.6, 4.6];
  this.avatar = null; this.key = '';
  this.spin = Math.PI + 0.3;
  this.emoteT = 0; this.moteT = 0;
  this.lx = 0.3; this.ly = 1.05;
}

/** The menu becomes visible (also after every match). */
Lobby.prototype.enter = function () {
  var w = this.world;
  this.r.setScene({ statics: this.meshes, env: w.env, center: w.center, radius: w.radius });
  this.fx.clear();
  this.fx.halos = w.glowLights;
  this.key = '';
};

/** Rebuild the fighter after a loadout, finish or colour change made elsewhere. */
Lobby.prototype.refresh = function () { this.key = ''; };
Lobby.prototype.emote = function (t) { this.emoteT = t; };
Lobby.prototype.turn = function (a) { this.spin += a; };

Lobby.prototype._avatar = function () {
  var d = S.d, lo = d.loadout, key = d.palette + '|' + lo.primary + '|' + S.finishOf(lo.primary) + '|' + lo.secondary + '|' + lo.melee;
  if (key === this.key && this.avatar) return;
  this.key = key;
  var fin = {};
  fin[lo.primary] = S.finishOf(lo.primary); fin[lo.secondary] = S.finishOf(lo.secondary); fin[lo.melee] = S.finishOf(lo.melee);
  this.avatar = new Actor({ id: 0, name: d.name, team: 'a', friendly: true, palette: d.palette, loadout: lo, finishes: fin });
  this.avatar.reset(0, 0, 0, this.spin);
  this.avatar.spawnT = 0;
  this.avatar.view = new ActorView(this.avatar);
};

Lobby.prototype.update = function (dt, screen) {
  this.time += dt;
  if (this.emoteT > 0) this.emoteT -= dt;
  this._avatar();
  var a = this.avatar;
  a.spawnT += dt;
  a.walkPhase += dt * 2;
  a.yaw = this.spin + Math.sin(this.time * 0.5) * 0.12;
  a.view.update(dt, null);
  // ambient motes around the crystals
  this.moteT -= dt;
  if (this.moteT <= 0) {
    this.moteT = 0.25;
    var gl = this.world.glowLights, h = gl[Math.floor(Math.random() * Math.min(gl.length, 2))];
    if (h) this.fx.motes(h.x, h.y - 2, h.z, h.col, 1, 0.7);
  }
  this.fx.update(dt);
  // camera
  var cam = this.cam, t = this.time;
  var tx = 1.0, ty = 1.6, tz = 4.6, lx = 0.3, ly = 1.05;
  if (screen === 'style') { tx = 1.15; tz = 3.7; lx = 0.95; ly = 1.0; }
  else if (screen === 'results') { tx = 0.2; tz = 4.2; lx = 0; ly = 1.1; }
  cam.pos[0] = M.damp(cam.pos[0], tx + Math.sin(t * 0.3) * 0.18, 4, dt);
  cam.pos[1] = M.damp(cam.pos[1], ty + Math.sin(t * 0.23) * 0.05, 4, dt);
  cam.pos[2] = M.damp(cam.pos[2], tz, 4, dt);
  this.lx = M.damp(this.lx, lx, 4, dt);
  this.ly = M.damp(this.ly, ly, 4, dt);
};

/** o: { screen, avatar: show the fighter, won: victory pose, preview: { id, finish, x, y, w, spin } in UI units } */
Lobby.prototype.render = function (o) {
  var r = this.r, cam = this.cam, a = this.avatar;
  cam.fovY = 44 * M.DEG; cam.roll = 0;
  cam.lookAt(this.lx, this.ly, 0);
  cam.update(P.W / P.H);
  Audio.setListener(cam.pos[0], cam.pos[1], cam.pos[2], cam.yaw);
  r.begin();
  if (o.avatar) a.view.draw(r, this.time, (this.emoteT > 0 || o.won) ? { emote: 1 } : { relax: true });
  var pv = o.preview;
  if (pv) {
    // a weapon model pinned to a screen position, slowly turning
    var mesh = Assets.weapon(pv.id, pv.finish), bd = mesh.bounds, ui = this.ui;
    var d = 2.2, hh = d * Math.tan(cam.fovY / 2), hw = hh * cam.aspect;
    var nx = pv.x / ui.W * 2 - 1, ny = 1 - pv.y / ui.H * 2;
    var len = Math.max(bd[5] - bd[2], (bd[4] - bd[1]) * 2.9, (bd[3] - bd[0]) * 2.9, 0.2);
    var sc = (pv.w / ui.W * 2 * hw) / len;
    var Rr = cam.right, U = cam.up, F = cam.fwd;
    _cw[0] = Rr[0]; _cw[1] = Rr[1]; _cw[2] = Rr[2]; _cw[3] = 0;
    _cw[4] = U[0]; _cw[5] = U[1]; _cw[6] = U[2]; _cw[7] = 0;
    _cw[8] = -F[0]; _cw[9] = -F[1]; _cw[10] = -F[2]; _cw[11] = 0;
    _cw[12] = cam.pos[0]; _cw[13] = cam.pos[1]; _cw[14] = cam.pos[2]; _cw[15] = 1;
    m4.translate(_m, _cw, nx * hw, ny * hh, -d);
    m4.rotateY(_m, _m, Math.PI / 2 + Math.sin(this.time * 0.9) * 0.45 + (pv.spin || 0));
    m4.rotateX(_m, _m, 0.12 + Math.sin(this.time * 1.3) * 0.06);
    m4.scale(_m, _m, sc, sc, sc);
    m4.translate(_m, _m, -(bd[0] + bd[3]) / 2, -(bd[1] + bd[4]) / 2, -(bd[2] + bd[5]) / 2);
    r.draw(mesh, _m, 0, _pvTint, 1.0);
  }
  this.fx.drawSolids(r);
  this.fx.build(cam, this.time);
  var fx = this.fx;
  r.render(cam, { particles: function (rr) { fx.draw(rr); } });
};

module.exports = Lobby;
