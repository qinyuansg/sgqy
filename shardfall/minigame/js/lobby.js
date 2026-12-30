'use strict';
/**
 * The scene behind the menus: the player's courier on the crest of a dune, the weapon on show, and the camera. Menu code uses only this:
 *
 *   enter()              the menu becomes visible (also after every match)
 *   update(dt, screen)   'lobby', 'style', 'results' have a view of their own, all other screens share the first one
 *   render(o)            o = { screen, avatar: show the courier, won: true | false on the results: proud or downcast,
 *                              preview: { id, finish, x, y, w, h, spin } a weapon at a place in UI units, w = width there for the longest ones, h = height that none exceeds }
 *   refresh()            loadout, finish, dye or courier may have been changed elsewhere
 *   emote(t)             t >= 1.5: greet the player (the greetings take turns), less: show what is new
 *   turn(a)              the player drags the courier round, radians
 *
 * The courier stands at the origin; the scene is lit for a camera that stays within x -0.9..2.2, y 0.6..2.4, z 0.8..5.3.
 */
var M = require('./math');
var P = require('./platform');
var R = require('./renderer');
var S = require('./save');
var WorldMod = require('./world');
var Actor = require('./actor');
var ActorView = require('./actor_view');
var Assets = require('./assets');
var Audio = require('./audio');
var Scene = null;
try { Scene = require('./scene'); } catch (e) { Scene = null; }
var m4 = M.m4;

/** Camera, the point it looks at, and how the courier stands: a little turned away from the low sun, so that weapon, robe and scarf all show.
    He is seen in the middle of what the panels leave free: between them in the lobby, left of the sheet with the robes. */
var VIEW = { lobby: [0.3, 1.0, 4.5, 0.05, 1.12, 0, Math.PI - 0.34], style: [1.65, 1.35, 3.8, 1.45, 1.08, 0, Math.PI + 0.1], results: [0.2, 1.2, 4.4, 0, 1.12, 0, Math.PI - 0.1] };
var FACE = Math.PI + 0.2;                                   // straight towards the camera: for a greeting
var GREET = ['salute', 'wave', 'letter'], IDEAS = ['lobby_glove', 'lobby_look'];
/** Do the eyes stay on the viewer while a gesture is played? */
var EYES = { wave: 1, salute: 0.4, letter: 0.15, lobby_glove: 0, lobby_look: 0 };
/** Weapons whose shape on show is not the resting one: clip and share of it, box of that shape, turned to face the viewer. */
var SHOW = { arcblade: { clip: 'Open', u: 0.9, box: [-0.25, -0.09, -0.02, 0.25, 0.27, 0.02], turn: 0 } };
/** What the figure stands on, and a breeze that keeps the silk in the air. */
var AIR = { env: { wind: [2.5, 2.0] }, support: function () { return 0; } };
var LONG = 1.0;                                             // metres: a weapon of this length fills the width it is given
var SLOTS = ['primary', 'secondary', 'melee'];

var _m = m4.create(), _cw = m4.create(), _eye = [0, 0, 0];

function Lobby(g) {
  var fx = g.fx, w;
  this.g = g; this.r = g.r; this.fx = fx; this.ui = g.ui;
  this.time = this.seen = Math.random() * 20;               // seconds; when the courier was last drawn
  w = this.world = WorldMod.buildMap('lobby');
  if (Scene) this.scene = Scene.create(this.r, 'lobby', w);
  else {
    this.scene = { statics: [], env: w.env, center: w.center, radius: w.radius };
    for (var i = 0; i < w.meshes.length; i++) this.scene.statics.push(this.r.createMesh(w.meshes[i]));
  }
  w.meshes = null;
  if (this.scene.env && this.scene.env.wind) AIR.env = this.scene.env;
  this.cam = new R.Camera();
  this.eye = VIEW.lobby.slice(); this.eyeV = [0, 0, 0, 0, 0, 0];
  this.screen = '';
  this.passes = { particles: function (r) { fx.draw(r); } };
  this.avatar = null; this.worn = []; this.who = ''; this.fresh = this.turned = false;        // a courier not yet greeted; turned round by hand
  this.spin = VIEW.lobby[6];
  /* what the courier is up to */
  this.stage = { relax: 1, stow: 0, look: [0, 0], lookW: 1 };
  this.free = false;                                        // hands wanted free, the weapon goes on the back
  this.next = ''; this.clip = ''; this.busy = 0;            // gesture to come, gesture now, seconds left of it
  this.calm = 9; this.ideas = 0; this.greets = 0;
  this.side = [0, 0]; this.sideT = 4; this.looks = true;    // where the eyes go when they leave the viewer
  this.opt = { emote: 0 };
  this.show = { id: '', t: 0, o: { pose: null, tint: null, metalTint: null, em: null, gloss: 0, rim: [0.05, 0.05, 0.055], shadow: 0 }, poses: {} };
}

Lobby.prototype.enter = function () {
  this.r.setScene(this.scene);
  if (Audio.setWind) Audio.setWind(3.5);                    // a match in a gale may lie behind us
  this.fx.clear();
  this.fx.halos = [];
  this.worn[0] = ''; this.screen = ''; this.seen = this.time;
  this._rest();
  if (this.avatar) this._appear();
};

Lobby.prototype.refresh = function () { this.worn[0] = ''; };

/** Something to greet with, or a look at the new cloth. */
Lobby.prototype.emote = function (t) {
  var hello = t >= 1.5;
  if ((this.busy > 0.9 && EYES[this.clip]) || EYES[this.next]) return;           // one greeting at a time
  this._dress();
  this.next = hello ? GREET[this.greets++ % GREET.length] : (this.fresh ? GREET[0] : IDEAS[0]);
  this.fresh = false; this.free = true; this.busy = 0;
  this.turned = false; this._stand(FACE);
};

Lobby.prototype.turn = function (a) { this.spin += a; this.turned = true; this.calm = Math.max(this.calm, 5); };

/** Turn to this heading the short way round. */
Lobby.prototype._stand = function (yaw) { this.spin = yaw + Math.round((this.spin - yaw) / M.TAU) * M.TAU; };
Lobby.prototype._view = function () { return VIEW[this.screen] || VIEW.lobby; };

/** Weapon in hand, nothing going on. Whoever was turned round by the player stays that way until the next screen or greeting. */
Lobby.prototype._rest = function () {
  if (!this.turned) this._stand(this._view()[6]);
  this.free = false; this.next = ''; this.busy = 0; this.calm = 8 + Math.random() * 4;
};

/** Unfold out of paper. */
Lobby.prototype._appear = function () {
  var a = this.avatar;
  a.spawnT = 0;
  if (this.fx.unfold) this.fx.unfold(a.x, a.y, a.z, a.courier);
};

/** The figure follows the save file: courier, dye, weapons and their finishes. */
Lobby.prototype._dress = function () {
  var d = S.d, lo = d.loadout, id = d.courier || 'ibis', old = this.avatar, w = this.worn, same = !!old && w[0] === id && w[1] === d.palette, a, fin, s, i;
  for (i = 0; i < 3; i++) { s = lo[SLOTS[i]]; if (w[2 + i] !== s || w[5 + i] !== S.finishOf(s)) same = false; }
  if (same) return;
  fin = {}; w[0] = id; w[1] = d.palette;
  for (i = 0; i < 3; i++) { s = lo[SLOTS[i]]; w[2 + i] = s; w[5 + i] = fin[s] = S.finishOf(s); }
  a = new Actor({ id: 0, name: d.name, team: 'a', friendly: true, courier: id, palette: d.palette, loadout: lo, finishes: fin });
  a.reset(0, 0, 0, old ? old.yaw : this.spin);
  a.courier = id; a.spawnT = old ? old.spawnT : 9; a.swapT = 0;
  a.view = old ? old.view : new ActorView(a);                // body, cloth and pose go on, only the data are new
  a.view.a = a; a.view.stage = this.stage;
  this.avatar = a;
  if (id !== this.who) { this.who = id; this.fresh = !!old; this._appear(); }
  if (!old) this._rest();
  else for (i = 0, a.slot = old.slot; i < 3; i++) if (old.slots[i].id !== a.slots[i].id || old.slots[i].mesh !== a.slots[i].mesh) { a.slot = i; a.swapT = 0.3; this._rest(); }     // takes out what has just been chosen
};

Lobby.prototype.update = function (dt, screen) {
  var a;
  this.time += dt;
  this._dress();
  a = this.avatar;
  if (screen !== this.screen) { this.screen = screen; this.turned = false; this._stand(this._view()[6]); }
  a.spawnT += dt; a.swapT = Math.max(0, a.swapT - dt);       // clocks that a duel would count
  a.yaw += M.clamp((this.spin - a.yaw) * Math.min(1, dt * 7), -5.5 * dt, 5.5 * dt);          // as fast as a person turns; the feet follow in steps
  this._live(dt, a);
  if (this.time - this.seen < 0.5) a.view.update(dt, AIR);   // stands still behind the screens that hide the crest
  this.fx.update(dt);
  this._camera(dt);
};

/** Small life: holds the weapon, looks at the viewer and elsewhere, now and then slings the weapon and has the hands free. */
Lobby.prototype._live = function (dt, a) {
  var st = this.stage, c = this.cam.pos, dx, dy, dz, turn, w;
  st.stow = M.clamp01(st.stow + (this.free ? dt : -dt) / (this.next && EYES[this.next] ? 0.55 : 0.95));
  if (this.busy > 0) this.busy -= dt;
  else if (this.next) {
    if (st.stow > 0.6) { this.clip = this.next; this.next = ''; this.busy = a.view.play(this.clip, { fade: 0.4 }); this.calm = 2.5; }
  } else if ((this.calm -= dt) <= 0) {
    if (this.free) this._rest(); else { this.free = true; this.next = IDEAS[this.ideas++ % IDEAS.length]; }
  }
  /* the eyes */
  a.view.socket('eyes', _eye);
  dx = c[0] - _eye[0]; dy = c[1] - _eye[1]; dz = c[2] - _eye[2];
  turn = M.angleDiff(a.yaw, M.yawTo(dx, dz));
  if ((this.sideT -= dt) <= 0) {
    this.looks = !this.looks;
    this.sideT = this.looks ? 5 + Math.random() * 5 : 1.4 + Math.random() * 1.2;
    this.side[0] = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.35); this.side[1] = -0.05 + Math.random() * 0.2;
  }
  w = M.clamp01((1.75 - Math.abs(turn)) * 2.5);              // nobody looks over the shoulder for long
  if (this.busy > 0.3) w *= this.clip === 'letter' && this.busy < 2.1 ? 1 : EYES[this.clip];           // the letter is handed over after 2.9 of 5 seconds
  st.lookW = w;
  st.look[0] = turn + (this.looks ? 0 : this.side[0]);
  st.look[1] = M.pitchTo(dx, dy, dz) + (this.looks ? 0 : this.side[1]);
};

/** Someone holds the camera: it drifts, breathes a little, and walks over when another screen wants another view. */
Lobby.prototype._camera = function (dt) {
  var V = this._view(), e = this.eye, v = this.eyeV, w = 2.9, x = Math.exp(-w * dt), c = this.cam, t = this.time, i, d, k;
  for (i = 0; i < 6; i++) {                                  // critically damped: sets off and arrives gently
    d = e[i] - V[i]; k = (v[i] + w * d) * dt;
    v[i] = (v[i] - w * k) * x; e[i] = V[i] + (d + k) * x;
  }
  c.pos[0] = e[0] + 0.11 * Math.sin(t * 0.23) + 0.012 * Math.sin(t * 0.9 + 1);
  c.pos[1] = e[1] + 0.03 * Math.sin(t * 0.31 + 2) + 0.007 * Math.sin(t * 1.55);
  c.pos[2] = e[2] + 0.04 * Math.sin(t * 0.19 + 4);
  c.fovY = 44 * M.DEG;
  c.lookAt(e[3] + 0.012 * Math.sin(t * 0.7 + 3) + 0.004 * Math.sin(t * 2.1), e[4] + 0.010 * Math.sin(t * 0.83) + 0.003 * Math.sin(t * 2.6 + 1), e[5]);
  c.roll = 0.0035 * Math.sin(t * 0.41);
};

Lobby.prototype.render = function (o) {
  var r = this.r, cam = this.cam, fx = this.fx, end = o.screen === 'results';
  cam.update(P.W / P.H);
  Audio.setListener(cam.pos[0], cam.pos[1], cam.pos[2], cam.yaw, cam.pitch);
  r.begin();
  this.opt.emote = o.won ? 1 : (end && o.won === false ? 2 : 0);
  if (o.avatar || end) {                                     // (results: a painting covers the scene as soon as it is loaded)
    // the sun stands behind him: light thrown back by the sand lets mask and robe be read from the front, a second one draws the edge that the sun sees
    r.addLight(-0.85, 1.75, 1.75, 2.5, 1.5, 1.14, 0.76);
    r.addLight(0.95, 2.1, -1.15, 2.3, 2.6, 1.95, 1.2);
    this.avatar.view.draw(r, this.time, this.opt);
    this.seen = this.time;
    if (this.clip === 'letter' && this.busy > 0) this._letter(r, 5 - this.busy);
  }
  if (o.preview) this._weapon(o.preview); else this.show.id = '';
  fx.drawSolids(r);
  fx.build(cam, this.time);
  r.render(cam, this.passes);
};

/** A weapon in front of the camera: small ones look smaller, it turns slowly to and fro, a lamp at its upper left lets metal and lacquer shine. */
Lobby.prototype._weapon = function (pv) {
  var h = Assets.weapon(pv.id, pv.finish), md = h.model, k = SHOW[pv.id], s = this.show, o = s.o, r = this.r, cam = this.cam, ui = this.ui, X = cam.right, Y = cam.up, Z = cam.fwd;
  var b = md && k ? k.box : (md && md.bounds) || h.bounds, d = 2.2, hh = d * Math.tan(cam.fovY / 2), hw = hh * cam.aspect, nx = (pv.x / ui.W * 2 - 1) * hw, ny = (1 - pv.y / ui.H * 2) * hh, len, size, p, c, t;
  if (s.id !== pv.id) { s.id = pv.id; s.t = this.time; }
  t = Math.exp(-(this.time - s.t) * 4.5);                                  // comes round into view
  len = Math.max(b[5] - b[2], (b[4] - b[1]) * 2.2, (b[3] - b[0]) * 1.9, 0.12);
  size = 0.93 * pv.w / ui.W * 2 * hw / len * Math.pow(Math.min(1, len / LONG), 0.38);
  if (pv.h) size = Math.min(size, 0.88 * pv.h / ui.H * 2 * hh / ((b[4] - b[1]) * 0.985 + (b[5] - b[2]) * 0.18));       // it nods by up to 0.18
  size *= 1 - 0.12 * t;
  for (c = 0; c < 3; c++) { _cw[c] = X[c]; _cw[4 + c] = Y[c]; _cw[8 + c] = -Z[c]; _cw[12 + c] = cam.pos[c] + X[c] * nx + Y[c] * ny + Z[c] * d; }
  _cw[3] = _cw[7] = _cw[11] = 0; _cw[15] = 1;
  m4.rotateY(_m, _cw, (k ? k.turn : Math.PI / 2) + Math.sin(this.time * 0.55) * 0.5 + (pv.spin || 0) + t * 1.1);
  m4.rotateX(_m, _m, 0.13 + Math.sin(this.time * 0.8) * 0.05);
  m4.scale(_m, _m, size, size, size);
  m4.translate(_m, _m, -(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -(b[2] + b[5]) / 2);
  if (!md || !r.drawModel) { r.draw(h, _m, 0, null, 0.6, null); return; }
  p = s.poses[pv.id];
  if (!p || p.length !== md.nodes.length * 16) p = s.poses[pv.id] = new Float32Array(md.nodes.length * 16);
  c = md.clips[k ? k.clip : 'Idle'];
  Assets.pose(md, c || null, c ? (k ? c.dur * k.u : this.time % c.dur) : 0, p);
  o.pose = p; o.tint = h.tint; o.metalTint = h.metalTint; o.em = h.em; o.gloss = h.gloss || 0;
  r.addLight(_cw[12] - X[0] * 0.75 + Y[0] * 0.8 - Z[0] * 0.7, _cw[13] - X[1] * 0.75 + Y[1] * 0.8 - Z[1] * 0.7, _cw[14] - X[2] * 0.75 + Y[2] * 0.8 - Z[2] * 0.7, 2.4, 3.4, 2.9, 2.3);
  r.addLight(_cw[12] + X[0] * 0.9 - Y[0] * 0.2 + Z[0] * 0.35, _cw[13] + X[1] * 0.9 - Y[1] * 0.2 + Z[1] * 0.35, _cw[14] + X[2] * 0.9 - Y[2] * 0.2 + Z[2] * 0.35, 1.8, 0.95, 0.9, 0.82);
  r.drawModel(md, _m, o);
};

/* ------------------------------------------------------------ the letter of the third greeting */

var PANEL = 0.06, HALF = 0.08, CREASE = 3.05;               // metres: four panels side by side, half the height; radians of a finished fold
var _l = m4.create(), _q = m4.create();

/** Flat pieces for r.drawCloth, four corners each. */
function sheet(r, n, tint) {
  var i, k, idx = new Uint16Array(n * 6);
  for (i = 0; i < n; i++) for (k = 0; k < 6; k++) idx[i * 6 + k] = i * 4 + [0, 1, 2, 2, 1, 3][k];
  return { n: n * 4, pos: new Float32Array(n * 12), nrm: new Float32Array(n * 12), uv: new Float32Array(n * 8), idx: idx, mat: r.material({ name: 'letter', sh: 'cloth', gear: 1, rough: [0, 0.85], tint: tint, trans: 0.3 }, null) };
}
/** One piece from (x, h) in the direction w (radians, across the page), as part of a page with the axes X, V, N around the point C. */
function piece(s, i, x, h, len, w, half, P) {
  var c = Math.cos(w), n = Math.sin(w), k, j, o, u;
  for (k = 0; k < 4; k++) for (j = 0; j < 3; j++) {
    o = (i * 4 + k) * 3 + j; u = k & 1 ? len : 0;
    s.pos[o] = P.C[j] + (P.X[j] * (x + c * u) + P.N[j] * (h + n * u) + P.V[j] * (k & 2 ? half : -half)) * P.size;
    s.nrm[o] = P.N[j] * c - P.X[j] * n;
  }
}

/** Drawn out of the sleeve, folded twice, laid across both hands and given away: it leaves as scraps of paper. t = seconds of the clip. */
Lobby.prototype._letter = function (r, t) {
  var A = this.avatar.view.kit && this.avatar.view.kit.anim, G = this.paper, y = this.avatar.yaw, sy = Math.sin(y), cy = Math.cos(y), a, b, k, gone, i, l, d, x, h, w;
  if (!A || !r.drawCloth || t < 0.42 || t > 4.1) return;
  if (!G || G.r !== r) G = this.paper = { r: r, page: sheet(r, 4, [0.86, 0.79, 0.62]), seal: sheet(r, 1, [0.55, 0.03, 0.015]), C: [0, 0, 0], X: [0, 0, 0], V: [0, 0, 0], N: [0, 0, 0], size: 1, o: { fold: 0, seed: 2.3, rim: [0.03, 0.03, 0.03], shadow: 1 } };
  a = CREASE * M.smooth((t - 0.95) / 0.42); b = CREASE * M.smooth((t - 1.58) / 0.42); k = M.smooth((t - 2.05) / 0.5); gone = M.clamp01((t - 3.45) / 0.6);
  G.size = M.smooth((t - 0.42) / 0.25);
  A.held(0, 0.015, _l); A.held(1, 0.015, _q);
  /* reading: the page leans towards the face, held at its left edge. Giving: its long side lies across both palms, tilted to the receiver */
  G.X[0] = cy * (1 - k) + 0.92 * sy * k; G.X[1] = 0.38 * k; G.X[2] = -sy * (1 - k) + 0.92 * cy * k;
  G.V[0] = -0.75 * sy * (1 - k) + cy * k; G.V[1] = 0.66 * (1 - k); G.V[2] = -0.75 * cy * (1 - k) - sy * k;
  l = 1 / Math.sqrt(G.V[0] * G.V[0] + G.V[1] * G.V[1] + G.V[2] * G.V[2]);
  for (i = 0; i < 3; i++) G.V[i] *= l;
  d = G.X[0] * G.V[0] + G.X[1] * G.V[1] + G.X[2] * G.V[2];
  for (i = 0; i < 3; i++) G.X[i] -= G.V[i] * d;
  l = 1 / Math.sqrt(G.X[0] * G.X[0] + G.X[1] * G.X[1] + G.X[2] * G.X[2]);
  for (i = 0; i < 3; i++) G.X[i] *= l;
  for (i = 0; i < 3; i++) G.N[i] = G.X[(i + 1) % 3] * G.V[(i + 2) % 3] - G.X[(i + 2) % 3] * G.V[(i + 1) % 3];
  for (i = 0; i < 3; i++) G.C[i] = _l[12 + i] + (_q[12 + i] - _l[12 + i]) * 0.5 * k + G.N[i] * 0.027 * k + (i === 1 ? 0.22 * gone * gone : (i ? -cy : -sy) * 0.3 * gone * gone);
  x = 0.105 * (1 - k) + 0.09 * k - 2 * PANEL; h = 0;
  for (i = 0; i < 4; i++) {
    w = (i === 1 || i === 2 ? b : 0) + (i > 1 ? a : 0);
    piece(G.page, i, x, h, PANEL, w, HALF, G);
    x += PANEL * Math.cos(w); h += PANEL * Math.sin(w);
  }
  G.o.fold = gone;
  r.drawCloth(G.page, G.o);
  if (k > 0.3) { piece(G.seal, 0, -0.014, 0.011, 0.028, 0, 0.014, G); r.drawCloth(G.seal, G.o); }
};

module.exports = Lobby;
