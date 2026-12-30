'use strict';
/**
 * ActorView: everything visible about a fighter: animated body, robe and scarf, the weapon with its moving parts, the paper double, the fall.
 * Actor holds the simulation state and knows nothing about drawing; this file only reads it and notices by itself what has happened.
 *
 *   var v = new ActorView(actor)
 *   v.update(dt, world)          every frame, for defeated actors too; world may be null (menu)
 *   v.draw(r, time, opts)        queue the fighter. opts: null or { shadowOnly: 1, emote: 1 victory | 2 dejected }
 *   v.socket(name, out)          muzzle handR handL head eyes chest hips footL footR scarfA scarfB in the world. Returns out
 *   v.defeat(fx, dx, dz, power)  the body falls with the last hit and folds into paper; (dx, dz) = direction of that hit
 *   v.play(clip, o), v.stop()    gestures of anim.js;  v.stage = { relax, stow, look: [yaw, pitch], lookW }: how to stand in a scene, null in a duel
 *   v.kit                        null or the body in use: { owner, anim, I, skin }. The hit volumes of actor.js read kit.anim.socket(name, out, kit.I)
 *   v.ghost                      null or the paper double: { kit, ... } in the same way
 *
 * Bodies come from Assets.skin(actor.courier). Until that is loaded the plain figure of Actor.draw() stands in.
 * match.js does not draw defeated actors: whoever is still drawn also draws what is left of the others. If draw() is called for a
 * defeated actor, that call does it.
 * Bodies, cloth and their graphics buffers are kept in a pool and reused by the next match.
 */
var M = require('./math');
var D = require('./data');
var Assets = require('./assets');
var Loader = require('./loader');
var Anim = require('./anim');
var Cloth = require('./cloth');

var PI = Math.PI, Q = Anim.math;
var FAR = 18, OUT = 45, LENS = 1.74;                        // metres: half the update rate, no cloth; 1 / tan(half the angle of view, 60 degrees) without a scope
var UNFOLD = 0.6;                                           // seconds in which a fighter unfolds from paper
var LETGO = 0.17;                                           // the clip of a throw lets go after so many seconds

/** Weapon id: hand pose, the part that the left hand carries while loading, clips of a shot or stroke and of loading. */
var KIND = {
  pulsar: { cls: 'long', part: 'Mag', fire: 'Release' }, hornet: { cls: 'long', part: 'Load', fire: 'Fire' }, breaker: { cls: 'long', part: 'Shell', fire: 'Toll' },
  tricore: { cls: 'long', part: 'Shells', fire: 'Fire' }, farsight: { cls: 'long', part: 'Jar', fire: 'Trace', load: 'Dip' }, comet: { cls: 'launcher', part: 'Rocket', fire: 'Fire' },
  sidekick: { cls: 'pistol', part: 'Slide', fire: 'Fire' }, zip: { cls: 'pistol', part: 'Drum', fire: 'Fire' }, verdict: { cls: 'pistol', part: 'Chamber', fire: 'Fire' },
  shiv: { cls: 'knife', fire: 'Slash' }, arcblade: { cls: 'fan', open: 'Open' }, quake: { cls: 'mallet', fire: 'Slash' }
};
/**
 * Scarf (Ibis) and ribbon (Hart): length and width of a tail, house colour when there is no dye (linear rgb); back = how far the robe stands
 * out behind, for the tails that lie on it (see cloth.js; anim_test_view.js compares it with the models). The entry `scarf` of a skin file
 * { len, w, mat, pair } goes before len, w and back of this list (pair is the back for shapes that are flat in the middle).
 * sling = how much further back a slung weapon hangs than 15 cm behind the chest: it shall lie on the scarf, not float behind it.
 */
var TAILS = {
  ibis: { len: 1.2, w: 0.24, col: [0.42, 0.028, 0.012], back: [0.28, 0.42, 0.395, 0.24, 0.06] },
  hart: { len: 1.15, w: 0.17, col: [0.19, 0.085, 0.27], back: [0.24, 0.36, 0.39, 0.42, 0.06], sling: -0.04 }
};
var SECOND = 0.86;                                          // the other tail is shorter
var SILK = 0.3;                                             // share of light given off that a tail gets: it shines all over, the body only where it is painted to; more washes its colour out
/** Thin light around the outline: enough to tell sides apart at a glance, never a glow. As seen on the screen, see edge(). */
var RIM = { friend: [0.05, 0.13, 0.17], foe: [1.5, 0.5, 0.2], none: [0.05, 0.05, 0.05], paper: [0.5, 0.36, 0.17] };       // foe: every court has its own, see looks.js
var PAPER = [0.80, 0.70, 0.50], ZERO = [0, 0, 0];

/* ----------------------------------------------------- what all fighters share */

var tick = 0, clock = 0;                                    // frames and seconds, counted by the first view of every frame
var ground = null;                                          // world of the fighter that is being updated
var _m = new Float32Array(16), _a = new Float32Array(16), _v = [0, 0, 0], _p = [0, 0, 0];

/** Height of the ground at (x, z) that a foot at height y could stand on; far below when there is none. */
function floor(x, z, y) {
  if (!ground) return 0;
  return ground.support ? ground.support(x, z, 0.04, y + 0.4) : ground.groundY(x, y, z, 0.04, 0.4);
}

/** One more frame has begun: the clock of the gusts runs on. */
function begin(dt, world) {
  tick++; clock += dt;
  var w = world && world.env && world.env.wind;
  if (w) Cloth.wind(w[0], w[1], clock); else if (world) Cloth.wind(2.4, 1.2, clock); else Cloth.wind(0.7, 0.35, clock);
}

/* ------------------------------------------------------------------- weapons */

var gears = {};                                             // weapon id -> what the animation needs to know about its model

/** Everything constant about a weapon. Looked at again when the real model arrives after the match has begun. */
function gear(id) {
  var g = gears[id], md = Assets.model ? Assets.model(Assets.MODEL[id] || id) : null, k;
  if (g && g.model === md) return g;
  k = KIND[id] || { cls: 'long' };
  g = gears[id] = { id: id, model: md, cls: k.cls, R: null, L: null, sight: null, muzzle: null, mag: null, seat: 0.8, path: null, belt: 0, moves: false, fire: null, load: null, idle: null, open: null };
  if (md) study(g, md, k);
  return g;
}

var STEPS = 24;                                             // samples of the way of the magazine
function study(g, md, k) {
  var P = Assets.pose(md, null, 0), R = new Float32Array(16), c, i, n, o, t, far = 0, last = 0, x, y, z;
  function at(name) { return Assets.socket(md, name, P, null, _m) ? [_m[12], _m[13], _m[14]] : null; }
  g.R = at('GripR'); g.L = at('GripL') || at('Support'); if (k.cls === 'mallet') { c = g.R; g.R = g.L; g.L = c; }       // struck over the right shoulder: the right hand is the front one
  g.mag = at('Mag'); g.sight = at('Sight'); g.muzzle = at('Muzzle');
  g.fire = md.clips[k.fire] || null; g.load = md.clips.Reload || md.clips[k.load] || null; g.idle = md.clips.Idle || null; g.open = md.clips[k.open] || null;
  g.grip = md.sock.GripR === undefined ? -1 : md.sock.GripR;
  for (i = 0, n = -1; i < md.nodes.length; i++) if (md.nodes[i].name === k.part) n = i;
  if (g.grip >= 0) for (i = 0; i < 16; i++) R[i] = P[g.grip * 16 + i]; else R[0] = R[5] = R[10] = R[15] = 1;
  g.rest = R;
  /* Does the hand slide along the weapon in its clips? Then the whole weapon is moved back so that the grip stays in the hand. */
  c = [g.fire, g.load];
  for (i = 0; i < 2; i++) for (t = 0; c[i] && t <= 8; t++) {
    Assets.pose(md, c[i], c[i].dur * t / 8, P);
    if (g.grip >= 0) for (o = 0; o < 16; o++) if (Math.abs(P[g.grip * 16 + o] - R[o]) > 0.004) g.moves = true;
  }
  /* the way of the magazine as seen from the grip; where it is hidden the hand waits at the place where it will turn up */
  if (!g.load || n < 0) return;
  g.path = new Float32Array((STEPS + 1) * 3);
  for (i = STEPS; i >= 0; i--) {
    Assets.pose(md, g.load, g.load.dur * i / STEPS, P);
    o = n * 16;
    x = Math.abs(P[o]) + Math.abs(P[o + 1]) + Math.abs(P[o + 2]);
    if (x < 0.4 && i < STEPS && far) { for (t = 0; t < 3; t++) g.path[i * 3 + t] = g.path[i * 3 + 3 + t]; continue; }
    if (x < 0.4) { g.path[i * 3] = g.mag ? g.mag[0] : 0; g.path[i * 3 + 1] = g.mag ? g.mag[1] : 0; g.path[i * 3 + 2] = g.mag ? g.mag[2] : -0.1; continue; }
    if (g.moves) { anchor(g, P, _a); mul(_m, _a, P, o); x = _m[12]; y = _m[13]; z = _m[14]; } else { x = P[o + 12]; y = P[o + 13]; z = P[o + 14]; }
    g.path[i * 3] = x; g.path[i * 3 + 1] = y; g.path[i * 3 + 2] = z;
    if (i < STEPS && !last && dist3(g.path, i * 3, g.path, i * 3 + 3) > 0.012) last = i + 1;
    far = 1;
  }
  if (last) g.seat = Math.max(0.45, Math.min(0.84, last / STEPS + 0.04));
  /* it is a hand: it sets off in time for what turns up somewhere else, and goes round corners */
  for (i = STEPS * 3 - 3; i >= 0; i -= 3) if ((x = dist3(g.path, i, g.path, i + 3)) > 0.1) for (t = i; t < i + 3; t++) g.path[t] = g.path[t + 3] + (g.path[t] - g.path[t + 3]) * 0.1 / x;
  for (n = 0; n < 2; n++) for (t = 0; t < 3; t++) for (i = 3 + t, x = g.path[t]; i < STEPS * 3; i += 3) { y = g.path[i]; g.path[i] = (x + 2 * y + g.path[i + 3]) / 4; x = y; }
  for (i = 0, far = 0; i < STEPS; i++) far = Math.max(far, dist3(g.path, i * 3, g.path, STEPS * 3));
  if (far < 0.03) { g.path = null; g.belt = 1; }             // nothing travels in this model: the hand brings small things from the belt to the Mag socket
}
function dist3(a, i, b, j) { var x = a[i] - b[j], y = a[i + 1] - b[j + 1], z = a[i + 2] - b[j + 2]; return Math.sqrt(x * x + y * y + z * z); }

/** o = a * (matrix at b[k]) */
function mul(o, a, b, k) {
  for (var c = 0; c < 16; c += 4) {
    var x = b[k + c], y = b[k + c + 1], z = b[k + c + 2], w = b[k + c + 3];
    o[c] = a[0] * x + a[4] * y + a[8] * z + a[12] * w; o[c + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w;
    o[c + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w; o[c + 3] = c === 12 ? 1 : 0;
  }
  return o;
}
/** Movement that brings the grip of pose P back to its resting place: rest * inverse(grip); both are rigid. */
var _i = new Float32Array(16);
function anchor(g, P, out) {
  var k = g.grip * 16, x = P[k + 12], y = P[k + 13], z = P[k + 14];
  _i[0] = P[k]; _i[1] = P[k + 4]; _i[2] = P[k + 8]; _i[4] = P[k + 1]; _i[5] = P[k + 5]; _i[6] = P[k + 9]; _i[8] = P[k + 2]; _i[9] = P[k + 6]; _i[10] = P[k + 10];
  _i[12] = -(P[k] * x + P[k + 1] * y + P[k + 2] * z); _i[13] = -(P[k + 4] * x + P[k + 5] * y + P[k + 6] * z); _i[14] = -(P[k + 8] * x + P[k + 9] * y + P[k + 10] * z); _i[15] = 1;
  return mul(out, g.rest, _i, 0);
}

/* ---------------------------------------------------------------------- bodies */

var pool = [];

/** Body of a courier with everything that is worth keeping between two matches. */
function Kit(id, skin, lib) {
  var T = TAILS[id] || TAILS.ibis, F = skin.scarf || T, S = skin.sock || {}, a = S.scarfA, b = S.scarfB, n = skin.skel.pos[3], l = F.len;
  a = a && a.p ? a : { j: 2, p: [-0.045, n[1] - 0.01, n[2] + 0.075] }; b = b && b.p ? b : { j: 2, p: [0.045, n[1] - 0.015, n[2] + 0.072] };
  this.id = id; this.skin = skin; this.owner = null; this.used = -9; this.r = null; this.paper = false;
  this.anim = new Anim(lib, skin.skel);
  this.anim.scarf = [a.p, b.p]; this.anim.sling = T.sling || 0;
  this.I = Anim.input();
  this.I.floor = floor;
  this.I.grip = { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null, seat: 0.8, belt: 0 };
  this.cloth = new Cloth(skin.skel, [{ j: a.j, p: a.p, len: l, w: F.w, su: 1, sv: 1 / l }, { j: b.j, p: b.p, len: l * SECOND, w: F.w, su: 1, sv: 1 / (l * SECOND) }], F.pair || T.back);     // one picture covers one tail
  this.fall = null;
  this.poses = {};                                         // weapon id -> node matrices
  this.tint = T.col;                                       // for tails without a picture of their own
}

/** Files with bodies are still on their way: showing nothing for a moment beats showing a stand-in. */
function coming() { return !!(Loader.coming && Loader.coming('core')); }

function take(id, owner) {
  var skin = Assets.skin ? Assets.skin(id) || (coming() ? null : Assets.skin(id === 'hart' ? 'ibis' : 'hart')) : null, doc = skin && Assets.clips(), i, k;
  if (!skin || !doc) return null;
  for (i = 0; i < pool.length; i++) {
    k = pool[i];
    if (k.id === id && k.skin === skin && (k.owner === null || k.owner === owner || k.used < tick - 2)) break;
    k = null;
  }
  if (!k) { k = new Kit(id, skin, Anim.library(doc)); pool.push(k); }
  k.owner = owner; k.used = tick;
  if (k.fall) k.fall.on = false;
  k.cloth.sleep();
  k.anim.act = k.anim.old = null;
  return k;
}

/** The cloth of the tails belongs to one renderer, and to a courier or to his paper double. */
function hang(kit, r, paper) {
  var i, c = kit.cloth.tails, s, m = null;
  if (kit.r === r && kit.paper === !!paper) return;
  if (paper) m = r.material ? r.material({ name: 'paper', sh: 'cloth', gear: 1, rough: [0, 0.86], tint: PAPER, trans: 0.5 }, null) : null;
  else {
    m = (Assets.mat && Assets.mat((kit.skin.scarf && kit.skin.scarf.mat) || 'scarf_' + kit.id)) || r._tailMat ||
      (r._tailMat = r.material ? r.material({ name: 'scarf', sh: 'cloth', gear: 1, rough: [0, 0.78], tint: [0.4, 0.05, 0.03], trans: 0.35 }, null) : null);
  }
  for (i = 0; i < c.length; i++) {
    s = c[i].strip;
    if (kit.r === r && r.dropCloth) r.dropCloth(s);
    s._r = null; s.mat = m;                                  // buffers of a lost context need no cleaning up
  }
  kit.r = r; kit.paper = !!paper;
}

/** The same body or weapon folded out of one sheet of paper: shares every buffer and the relief of the pictures, but not their colours. */
function sheet(r, md) {
  var c = md._sheet, L = md.batches, i, k, b;
  if (c && c.r === r) return c.md;
  if (!L || !L.length || !r.material) return md;
  c = md._sheet = { r: r, md: {} };
  for (k in md) c.md[k] = md[k];
  c.md.batches = [];
  for (i = 0; i < L.length; i++) {
    b = {};
    for (k in L[i]) b[k] = L[i][k];
    b.host = L[i].host || L[i]; b.vao = null; b.pg = [null, null, null, null];
    b.mat = blank(r, L[i].mat);
    c.md.batches.push(b);
  }
  return c.md;
}
function blank(r, m) { return r.material({ name: 'paper', sh: 'std', gear: 1, rough: [0, 0.86], tint: PAPER, two: m.two, n: 0 }, function () { return m.n; }); }

/* ------------------------------------------------------------------------ view */

/** The shadow map knows nothing of missing pieces: the shadow goes when half of the paper is gone. */
function shade(fold) { return fold > 0.5 ? 0 : 1; }

/** Light added to things in the scene: a court in moonlight is exposed five times as long as one in the sun, what we add must not grow with it. */
function lift(r) { var e = r.scene && r.scene.env; return 1 / ((e && e.exposure) || 1); }
function edge(o, rim, k) { var c = o.rim; c[0] = rim[0] * k; c[1] = rim[1] * k; c[2] = rim[2] * k; }

function options() { return { pose: null, tint: null, metalTint: null, em: null, glow: 1, gloss: 0, flash: 0, rim: [0, 0, 0], fold: 0, ghost: 1, seed: 3.7, vm: 0, shadow: 1 }; }

function ActorView(actor) {
  var a = this.a = actor;
  this.kit = null; this.stage = null;
  this.tick = -1; this.seen = -9; this.wait = 0;
  this.depth = 0; this.only = false; this.weak = false; this.acc = 0; this.skip = false;       // distance in front of the camera, only a shadow, weak phone, time saved up while skipping frames
  this.emote = 0; this.wasEmote = 0; this.greet = false; this.bow = 0;       // a gesture at the end of a match: still waits for free hands, seconds until the greeting of the winner is over
  this.put = 0; this.born = 9;                               // share of the way of the weapon to the back; seconds since the fighter came on stage
  this.body = options(); this.arm = options(); this.sash = options();
  this.body.seed = this.sash.seed = 1.7 + (((a && a.id) || 0) * 7.31) % 9;
  this.dye = undefined; this.glow = [0, 0, 0]; this.shine = [0, 0, 0];
  this.id = ''; this.gear = null; this.held = null; this.pose = null; this.wide = 0; this.shotT = 9; this.idleT = 0;       // weapon in hand and its slot; how far the fan is open
  this.want = null; this.sink = 0; this.swap = 0.3;          // the slot the fighter has chosen; how far the hands are lowered to change over, seconds a change takes
  this.mag = [0, 0, 0]; this.load0 = 1; this.gourd = 0; this.sip = 1; this.cup = null;       // seconds of drinking left and in all
  this.world = null;
  this.ghost = null;                                         // the paper double: { kit, body, sash, id, t, tear }
  this._forget();
}
/** Marks of what has already been noticed. */
ActorView.prototype._forget = function () {
  var a = this.a;
  this.lx = a.x; this.ly = a.y; this.lz = a.z;
  this.ammo = -1; this.meleeT = 0; this.drawT = 0; this.tossT = 0; this.drinkT = 0; this.hitT = a.hit ? a.hit.t : 0; this.half = 0;
  this.hot = 9; this.loading = false; this.id = this.want = '';
};

/** The body for this fighter, or null while it is not loaded. */
ActorView.prototype._kit = function () {
  var a = this.a, id = a.courier || 'ibis', k = this.kit;
  if (k && k.owner === this && k.id === id) return k;
  if (this.wait > 0) { this.wait--; return null; }
  k = this.kit = take(id, this);
  if (!k) { this.wait = 15; return null; }
  this.dye = undefined;
  this._forget();
  k.anim.reset(a.x, a.y, a.z, a.yaw);
  return k;
};

ActorView.prototype.play = function (name, o) { return this.kit ? this.kit.anim.play(name, o) : 0; };
ActorView.prototype.stop = function (fade) { if (this.kit) this.kit.anim.stop(fade); };

/* ---- one frame ---- */

ActorView.prototype.update = function (dt, world) {
  if (this.tick === tick) begin(dt, world);
  this.tick = tick;
  this.world = world;
  var a = this.a, k = this._kit(), g;
  if (!k || !(dt > 0)) return;
  k.used = tick;
  ground = world;
  if (k.fall && k.fall.on) {
    if (!a.alive) { k.fall.update(dt, k, world, this); return; }
    k.fall.on = false; k.cloth.sleep(); this._forget();                                       // back for the next round
    k.anim.reset(a.x, a.y, a.z, a.yaw);
  }
  if (!a.alive) return;
  this._echo(dt, world);

  /* far away, behind the camera or just a shadow: less often, coarser */
  var far = this.depth > FAR || this.depth < -1.5, none = this.depth > OUT || this.depth < -8;
  this.acc += dt;
  g = this._weapon(dt);
  this._notice(dt, k, g);                                                                    // every frame, nothing may be missed
  if (far && !(this.skip = !this.skip)) return;
  dt = Math.min(0.1, this.acc); this.acc = 0;
  this._feed(k, g, dt);
  k.anim.update(dt, k.I);
  if (none) k.cloth.sleep(); else k.cloth.update(dt, k.anim.bones, k.I.y, floor, far || this.only || this.weak, k.I);
  this._parts(dt, k, g);
  if (k.fall) k.fall.watch(k.anim, dt); else { k.fall = new Fall(k.skin.skel); k.fall.watch(k.anim, dt); }
};

/** Take up the weapon in hand. At a change the old one is lowered first, the new one comes up from below and is there when the simulation lets him shoot. */
ActorView.prototype._weapon = function (dt) {
  var a = this.a, s = a.slots[a.slot], t = a.swapT, g, G = this.kit.I.grip;
  if (s.id !== this.want) { this.want = s.id; this.swap = Math.max(0.05, t); this.shotT = 9; this.ammo = s.ammo; this.loading = false; }
  if (s.id !== this.id && this.id && t > 0 && (this.sink += dt / (0.42 * this.swap)) < 1) s = this.held;
  else { this.held = s; this.sink = Math.min(s.id !== this.id ? 1 : this.sink, Math.max(0, t) / (0.58 * this.swap)); }
  g = gear(s.id);
  if (g === this.gear && s.id === this.id) return g;
  if (s.id !== this.id) this.wide = 0;
  this.id = s.id; this.gear = g; this.kit.I.item = s.id;
  G.R = g.R || ZERO; G.L = g.L; G.sight = g.sight; G.muzzle = g.muzzle; G.seat = g.seat; G.belt = g.belt;
  G.mag = g.mag || g.path ? this.mag : null;
  if (g.mag) { this.mag[0] = g.mag[0]; this.mag[1] = g.mag[1]; this.mag[2] = g.mag[2]; }
  this.kit.I.cls = g.cls;
  this.pose = g.model ? (this.kit.poses[s.id] && this.kit.poses[s.id].length === g.model.nodes.length * 16 ? this.kit.poses[s.id] : (this.kit.poses[s.id] = new Float32Array(g.model.nodes.length * 16))) : null;
  if (this.pose) Assets.pose(g.model, null, 0, this.pose);
  return g;
};

/** Shots, blows, hits, throws: seen in the state of the actor. */
ActorView.prototype._notice = function (dt, k, g) {
  var a = this.a, s = a.slots[a.slot], A = k.anim, d = s.def, h = a.hit, t;
  this.hot += dt; this.shotT += dt;
  if (s.ammo < this.ammo) { A.fire(Math.min(3, (d.recoil || 0.5) * 1.3)); this.hot = 0; this.shotT = 0; }
  this.ammo = s.ammo;
  if (a.meleeT > this.meleeT + 1e-6) {                       // a new stroke
    var rate = 1;
    this.hot = 0; this.shotT = 0;
    if (a.meleeHit < 0 && d.parry) A.play('fan_open');
    else if (g.cls === 'knife') { rate = 0.36 / (d.rate || 0.36); A.play('swing_knife', this.half ? { from: 0.36, to: 0.72, rate: rate } : { from: 0, to: 0.36, rate: rate }); this.half = 1 - this.half; }
    else if (g.cls === 'fan') A.play('swing_fan', { rate: 0.62 / (d.rate || 0.62) });
    else if (g.cls === 'mallet') A.play('swing_mallet', { rate: 1.1 / (d.rate || 1.1) });
  }
  this.meleeT = a.meleeT > 0 ? a.meleeT : 0;
  t = a.tossT > 0 ? a.tossT : 0;                             // seconds until something leaves the hand
  if (t > this.tossT + 1e-6) A.play('throw', { from: Math.max(0, LETGO - t) });
  else if (a.drawT > this.drawT + 1e-6) { if (!this.tossT) A.play('throw', { from: LETGO - 0.06 }); }      // it has already left
  else if (!t && this.tossT > dt * 2) A.stop(0.28);                                                        // called off
  this.tossT = t; this.drawT = a.drawT > 0 ? a.drawT : 0;
  if (a.drinkT > this.drinkT + 1e-6) { A.play('drink', { rate: 1.2 / a.drinkT }); this.gourd = this.sip = a.drinkT; }
  this.drinkT = a.drinkT > 0 ? a.drinkT : 0;
  if (this.gourd > 0) this.gourd -= dt;
  if (this.bow > 0 && (this.bow -= dt) <= 0) A.play('victory', { fade: 0.35 });
  if (h && h.t !== this.hitT) { this.hitT = h.t; if (h.t > -50) A.hit(h.dx, h.dz, M.clamp(h.amount / 45, 0.3, 1)); }
  if (a.reloading && !this.loading) this.load0 = Math.max(0.1, a.reloadT);
  this.loading = !!a.reloading;
};

/** State of the actor -> input of the animation. */
ActorView.prototype._feed = function (k, g, dt) {
  var a = this.a, I = k.I, st = this.stage, go = a.x !== this.lx || a.z !== this.lz || a.y !== this.ly, e = a.emote || this.emote, u, i, p, w;       // the match tells the fighter, the terrace only what is drawn
  this.lx = a.x; this.ly = a.y; this.lz = a.z;
  I.lag = a.stepUp || 0; I.x = a.x; I.y = a.y - I.lag; I.z = a.z; I.yaw = a.yaw; I.pitch = a.pitch;
  I.vx = go ? a.vx : 0; I.vy = go ? a.vy : 0; I.vz = go ? a.vz : 0;                             // after the last blow of a match everybody freezes on the spot
  I.ground = a.onGround || (!go && a.vy === 0) ? 1 : 0;
  I.crouch = a.crouching ? 1 : 0; I.sprint = a.sprinting ? 1 : 0; I.slide = a.sliding ? 1 : 0; I.wade = a.wade || 0;
  I.mantle = a.mantle || null;
  I.phase = go ? Math.max(0, (a.walkPhase / PI - 0.3) / 2) : -1;                              // a step sounds whenever this passes a half
  I.ads = a.ads || 0; I.draw = this.sink; I.stun = M.clamp01((a.stun || 0) * 2);
  I.up = this.hot < 1.4 || I.ads > 0.05 || (a.bot && a.bot.visible) || (a.input && a.input.fire) ? 1 : 0;
  I.reload = a.reloading ? M.clamp01(1 - a.reloadT / this.load0) : -1;
  I.relax = st ? st.relax || 0 : 0; I.stow = st ? st.stow || 0 : 0; I.look = st ? st.look || null : null; I.lookW = st && st.lookW !== undefined ? st.lookW : 1;
  if (I.reload >= 0 && g.path) {                             // the left hand carries what the model is loaded with
    u = I.reload * STEPS; i = Math.min(STEPS - 1, Math.floor(u)); u -= i; p = g.path; i *= 3;
    for (var c = 0; c < 3; c++) this.mag[c] = p[i + c] + (p[i + 3 + c] - p[i + c]) * u;
  }
  /* the end of a match: the weapon goes to the back, then the winner greets and stands proud; who has just come on stage has it there already */
  if (a.spawnT < this.born) k.anim.first = 1;
  this.born = a.spawnT;
  if (e !== this.wasEmote) { this.wasEmote = e; this.greet = !!e; this.bow = 0; if (!e) k.anim.stop(0.3); }
  w = !e ? I.stow : (e === 2 || this.greet || this.bow > 0 || g.cls === 'long' || g.cls === 'launcher' ? 1 : 0); u = dt / (e ? 0.9 : 0.5);
  I.stow = this.put = k.anim.first ? w : this.put + M.clamp(w - this.put, -u, u);
  if (e) I.up = 0;
  if (this.greet && this.put > 0.6) {
    this.greet = false; p = k.anim.play(e === 1 ? 'salute' : 'dejected', { fade: 0.35 });
    if (e === 1) this.bow = p - 0.35;
  }
};

/** Moving parts of the weapon: idle, shot, loading, the ribs of the fan. */
ActorView.prototype._parts = function (dt, k, g) {
  var P = this.pose, md = g.model, a = this.a, t;
  if (!P) return;
  this.idleT += dt;
  if (g.open) {
    // folded while sprinting and in the sash, wide open in a stroke
    t = a.sprinting || k.I.stow > 0.3 ? 0 : (a.meleeT > 0 || a.parryT > 0 ? 1 : 0.8);
    this.wide += (t - this.wide) * (1 - Math.exp(-(t > this.wide ? 26 : 9) * dt));
    Assets.pose(md, g.open, g.open.dur * this.wide, P);
    return;
  }
  if (g.load && a.reloading) Assets.pose(md, g.load, g.load.dur * k.I.reload, P);
  else if (g.fire && this.shotT < g.fire.dur) Assets.pose(md, g.fire, this.shotT, P);
  else if (this.depth < 10 && g.idle) Assets.pose(md, g.idle, this.idleT % g.idle.dur, P);
  else Assets.pose(md, null, 0, P);
};

/* ---- colours ---- */

ActorView.prototype._dye = function (k) {
  var p = this.a.palette, d = D.PALETTES[p], c;
  this.sash.tint = k.tint;                                  // the scarf keeps the colour of the house under every dye, like its part round the neck, which is woven into the body
  if (this.dye === p) return;
  this.dye = p;
  c = d && !d.own && p !== 'glacier' && Assets.colours ? Assets.colours(d) : null;           // the first palette is the cloth of the house itself
  this.body.tint = c ? c.tint : null; this.body.metalTint = null;
};

/* ---- drawing ---- */

ActorView.prototype.draw = function (r, time, opts) {
  var a = this.a, k = this.kit, B = this.body, W = this.arm, s, h, f, e, i;
  this.seen = tick;
  if (!a.alive) { if (k && k.owner === this && k.fall && k.fall.on) k.fall.draw(r, k, this); return; }
  this.only = !!(opts && opts.shadowOnly);
  this.emote = (opts && opts.emote) || 0;
  this.depth = ahead(r, a.x, a.y + 1, a.z); this.weak = r.tier === 0;
  if (!k || k.owner !== this || !k.anim) { if (!coming()) a.draw(r, time, opts); }
  else {
    hang(k, r); this._dye(k);
    f = 1 - (a.spawnT || 0) / UNFOLD;
    B.fold = f > 0 ? f * f * (3 - 2 * f) : 0;
    if (a.folded) B.fold = Math.max(B.fold, 0.035 + 0.02 * Math.sin(time * 9 + B.seed * 5) + 0.012 * Math.sin(time * 21 + B.seed));       // a soldier of paper is never quite still
    if (a.veilT > 0) B.fold = Math.max(B.fold, 0.55 * Math.min(1, a.veilT * 3));
    B.flash = a.hitFlash > 0 ? Math.min(0.1, a.hitFlash) : 0;                              // more would turn a dark robe white
    s = this.stage ? RIM.none : (a.friendly ? RIM.friend : (a.folded ? RIM.paper : RIM.foe)); i = lift(r);
    f = this.stage || a.friendly ? i : i * M.lerp(s[3] || 0.2, 1, M.clamp01((this.depth - 10.5) / 6.5)); edge(B, s, f); edge(W, s, f);       // close by a dark robe is its own outline; a light one half as strong would only bring it nearer to the colour of the walls
    B.shadow = W.shadow = this.sash.shadow = this.only ? 2 : shade(B.fold);
    e = a.overT > 0 ? Math.min(1, a.overT * 2) * (0.7 + 0.3 * Math.sin(time * 9)) * i : 0;         // the crane's gift: warm light in the cloth
    this.glow[0] = 0.16 * e; this.glow[1] = 0.095 * e; this.glow[2] = 0.025 * e; B.em = e > 0 ? this.glow : null;
    if (k.cloth.fresh && this.depth < OUT && this.depth > -8) k.cloth.update(1 / 60, k.anim.bones, k.I.y, floor, true, k.I);      // the picture has just cut to him
    if (a.folded) { B.tint = B.metalTint = null; r.drawSkin(sheet(r, k.skin), k.anim.bones, B); }
    else r.drawSkin(k.skin, k.anim.bones, B);
    this._tails(r, k, B);
    /* what the hands hold */
    W.fold = B.fold;
    this._gun(r, k, (this.held || a.slots[a.slot]).mesh, k.anim.weapon);
    if (this.gourd > 0.12) this._cup(r, k);
    if (this.tossT > 0) this._thing(r, k);
  }
  if (this.ghost) this._drawEcho(r);
  if (gone.length) remains(r, this);
};

ActorView.prototype._tails = function (r, k, o) {
  var S = this.sash, c = k.cloth.tails, i;
  if (this.depth > OUT || this.depth < -8) return;
  S.fold = o.fold; S.flash = o.flash; S.em = o.em && this.shine; S.ghost = o.ghost;
  if (o.em) for (i = 0; i < 3; i++) this.shine[i] = o.em[i] * SILK;
  for (i = 0; i < c.length; i++) if (c[i].strip.mat) r.drawCloth(c[i].strip, S);
};

/** The weapon with its finish; mat = where the right grip is. */
ActorView.prototype._gun = function (r, k, h, mat) {
  var W = this.arm, g = this.gear;
  if (!h || !g) return;
  if (!g.model || !h.model) { r.draw(h, mat, W.shadow === 2 ? 4 : 1, null, 0.3, null); return; }      // not loaded yet: the plain stand-in
  W.tint = h.tint; W.metalTint = h.metalTint; W.em = h.em; W.gloss = h.gloss || 0; W.pose = this.pose;
  if (g.moves) { anchor(g, this.pose, _a); mul(_m, mat, _a, 0); mat = _m; }
  r.drawModel(g.model, mat, W);
};

/** The gourd in the left hand while drinking. */
ActorView.prototype._cup = function (r, k) {
  var md = Assets.model(Assets.MODEL.medi), W = this.arm, c = md && md.clips.Use;
  if (!md) return;
  k.anim.held(0, 0.042, _m);                                // its belly lies in the palm
  W.tint = W.metalTint = W.em = null; W.gloss = 0;
  W.pose = c ? Assets.pose(md, c, c.dur * (1 - this.gourd / this.sip), this.cup || (this.cup = new Float32Array(md.nodes.length * 16))) : null;
  r.drawModel(md, _m, W);
};

/** What is about to be thrown, in the left hand. */
ActorView.prototype._thing = function (r, k) {
  var u = this.a.util, md = u && Assets.model(Assets.MODEL[u.id]), W = this.arm;
  if (!md) return;
  k.anim.held(0, 0.035, _m);
  W.tint = W.metalTint = W.em = W.pose = null; W.gloss = 0;
  r.drawModel(md, _m, W);
};

/** Distance along the view direction of the last picture, as it appears: a scope brings everybody nearer. */
function ahead(r, x, y, z) {
  var m = r._vp || r.viewProj, d, k;
  if (!m) return 0;
  d = m[3] * x + m[7] * y + m[11] * z + m[15]; k = Math.sqrt(m[1] * m[1] + m[5] * m[5] + m[9] * m[9]);
  return d > 0 && k > LENS ? d * LENS / k : d;
}

ActorView.prototype.socket = function (name, out) {
  var a = this.a, k = this.kit, h;
  if (k && k.owner === this && k.used >= tick - 2) return k.anim.socket(name, out, k.I);
  h = name === 'head' || name === 'eyes' ? a.h - 0.16 : (name === 'chest' ? a.h * 0.72 : (name.slice(0, 4) === 'foot' ? 0 : a.h * 0.75));
  out[0] = a.x; out[1] = a.y + h; out[2] = a.z;
  return out;
};

/* ----------------------------------------------------------- the paper double */

/** A second body walks the path that the simulation plays back; when it is gone it goes to pieces. */
ActorView.prototype._echo = function (dt, world) {
  var a = this.a, e = a.echo, g = this.ghost, I;
  if (e && (!g || g.id !== e.id || g.tear > 0)) {
    var kit = g && g.kit.owner === g ? g.kit : null;
    if (!g) {
      g = this.ghost = { kit: null, body: options(), sash: options(), arm: options(), gear: null, id: 0, t: 0, tear: 0 };
      g.body.flash = g.sash.flash = g.arm.flash = 0.1;       // light shines through it
      g.body.seed = g.sash.seed = g.arm.seed = 5.3;
    }
    g.kit = kit || take(a.courier || 'ibis', g);
    if (!g.kit) { this.ghost = null; return; }
    g.id = e.id; g.t = 0; g.tear = 0; g.gear = this.gear;
    g.kit.anim.reset(e.x, e.y, e.z, e.yaw); g.kit.cloth.sleep();
  }
  if (!g) return;
  if (g.kit.owner !== g) { this.ghost = null; return; }
  g.kit.used = tick; g.t += dt;
  if (!e) {                                                  // folded up, torn or left behind
    g.tear += dt / 0.7;
    if (g.tear >= 1) { this.ghost = null; g.kit.owner = null; }
    return;
  }
  I = g.kit.I; var G = I.grip, w = g.gear;
  I.x = e.x; I.y = e.y; I.z = e.z; I.yaw = e.yaw; I.pitch = e.pitch || 0; I.vx = e.vx; I.vy = e.vy || 0; I.vz = e.vz;
  I.ground = e.onGround === false ? 0 : 1; I.crouch = e.crouching ? 1 : 0; I.slide = e.sliding ? 1 : 0; I.sprint = e.sprinting ? 1 : 0; I.wade = 0; I.mantle = null;
  I.phase = e.speed > 0.3 ? Math.max(0, (e.walkPhase / PI - 0.3) / 2) : -1;
  I.up = I.ads = I.draw = I.stun = I.relax = I.stow = 0; I.reload = -1; I.look = null;
  I.cls = w ? w.cls : 'none';
  if (w) { G.R = w.R || ZERO; G.L = w.L; G.sight = w.sight; G.muzzle = w.muzzle; G.mag = null; }
  g.kit.anim.update(dt, I);
  g.kit.cloth.update(dt, g.kit.anim.bones, I.y, floor, true);
};

var NEAR = 0.9;                                              // closer than this one looks at the inside of the sheets
ActorView.prototype._drawEcho = function (r) {
  var a = this.a, g = this.ghost, k = g.kit, B = g.body, S = g.sash, W = g.arm, c = k.cloth.tails, i, f;
  hang(k, r, true);
  // unfolds quickly, flutters a little, always lets go a few scraps
  f = Math.max(0, 1 - g.t / 0.35);
  B.fold = W.fold = g.tear > 0 ? 0.05 + 0.95 * g.tear : Math.max(f * f, 0.045 + 0.02 * Math.sin(g.t * 11) + 0.012 * Math.sin(g.t * 23));
  if (this.only) {
    // whoever folds it stands in it: before his own eyes it takes shape once he has stepped aside
    i = Math.max(0, Math.max(k.I.y - a.eyeY(), a.eyeY() - k.I.y - 1.8)); i = Math.sqrt((k.I.x - a.x) * (k.I.x - a.x) + (k.I.z - a.z) * (k.I.z - a.z) + i * i);
    f = Math.max(f, Math.min(1, (NEAR + 0.6 - i) / 0.6));
    if (f >= 1) return;
    if (f > 0) B.fold = W.fold = Math.max(B.fold, f * f);
  }
  S.fold = g.tear > 0 || f > 0 ? B.fold : 0;                 // a tail is a whole strip
  B.shadow = S.shadow = W.shadow = shade(B.fold);
  edge(B, RIM.paper, lift(r)); edge(W, RIM.paper, lift(r));
  r.drawSkin(sheet(r, k.skin), k.anim.bones, B);
  for (i = 0; i < c.length; i++) if (c[i].strip.mat) r.drawCloth(c[i].strip, S);
  if (g.gear && g.gear.model) r.drawModel(sheet(r, g.gear.model), k.anim.weapon, W);        // its weapon is folded out of the same sheet
};

/* -------------------------------------------------------------------- the fall */

/**
 * A body without strength: points at the joints, held together by distances. Shoulder girdle, trunk and pelvis are boxes that bend a little;
 * knees and elbows fold one way only, ankles and neck have their limits. It starts with the pose and the speed of every limb and the blow
 * that ended the duel, hits the floor and the walls, and comes to rest. Then it folds into paper.
 */
var PT = [0, 3, 4, 6, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 19, 16, 20];       // joints: pelvis, neck, head, arm L (3), arm R (3), leg L (3), leg R (3), balls of the feet
var RAD = [0.11, 0.09, 0.12, 0.075, 0.05, 0.045, 0.075, 0.05, 0.045, 0.10, 0.065, 0.05, 0.10, 0.065, 0.05, 0.024, 0.024];
var MASS = [3.3, 2.2, 1.33, 1.8, 0.9, 0.62, 1.8, 0.9, 0.62, 2.4, 1.33, 0.83, 2.4, 1.33, 0.83, 0.5, 0.5], LIGHT = [];            // relative; and 1 / mass
(function () { for (var i = 0; i < 17; i++) LIGHT.push(1 / MASS[i]); })();
/** a, b, shortest and longest distance as shares of the one in the bind pose */
var LINK = [[0, 9, 1, 1], [0, 12, 1, 1], [9, 12, 1, 1], [1, 3, 1, 1], [1, 6, 1, 1], [3, 6, 1, 1], [0, 1, 0.93, 1], [1, 2, 1, 1],
  [3, 9, 0.84, 1.06], [6, 12, 0.84, 1.06], [3, 12, 0.86, 1.06], [6, 9, 0.86, 1.06], [2, 3, 0.8, 1.22], [2, 6, 0.8, 1.22], [2, 0, 0.84, 1.01],
  [3, 4, 1, 1], [4, 5, 1, 1], [6, 7, 1, 1], [7, 8, 1, 1], [9, 10, 1, 1], [10, 11, 1, 1], [12, 13, 1, 1], [13, 14, 1, 1], [11, 15, 1, 1], [14, 16, 1, 1],
  [3, 5, 0.34, 1], [6, 8, 0.34, 1], [9, 11, 0.36, 1], [12, 14, 0.36, 1], [10, 15, 0.82, 1.14], [13, 16, 0.82, 1.14],
  [10, 1, 0.42, 2], [13, 1, 0.42, 2], [10, 13, 0.6, 5], [11, 14, 0.6, 5], [5, 0, 0.34, 2], [8, 0, 0.34, 2], [5, 1, 0.3, 2], [8, 1, 0.3, 2]];
/** What the muscles still hold for a moment: distances of the pose at the start; [a, b, seconds]. */
var TONE = [[3, 5, 0.28], [6, 8, 0.28], [4, 0, 0.3], [7, 0, 0.3], [9, 11, 0.13], [12, 14, 0.13], [10, 1, 0.22], [13, 1, 0.22], [10, 13, 0.2], [2, 0, 0.3]];
var UPPER = [0, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 11, 14];             // the next point towards the pelvis
var H = 1 / 120, REST = 0.85, FOLD = 0.95;                                       // step; seconds until the paper begins, seconds it takes
var gone = [], host = null;

/** m masses; x place, o place one step ago, s place one frame ago, g height of the floor below, w wall beside it: normal and distance, all 0 = none */
function Points(m) { var n = this.n = m.length; this.m = m; this.x = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.s = new Float64Array(n * 3); this.g = new Float64Array(n); this.w = new Float64Array(n * 4); }
/** All at rest at the places in x. */
Points.prototype.begin = function () { var i; for (i = 0; i < this.x.length; i++) this.s[i] = this.o[i] = this.x[i]; for (i = 0; i < this.w.length; i++) this.w[i] = 0; for (i = 0; i < this.n; i++) this.g[i] = -1000; };
/** Energy of the movement and of the height, per step squared. */
Points.prototype.energy = function (kin) {
  for (var i = 0, e = 0, x = this.x, o = this.o, a, b, c; i < x.length; i += 3) { a = x[i] - o[i]; b = x[i + 1] - o[i + 1]; c = x[i + 2] - o[i + 2]; e += this.m[i / 3] * ((a * a + b * b + c * c) / 2 + (kin ? 0 : 9.81 * H * H * x[i + 1])); }
  return e;
};
/** Limits that push against each other must not keep a body moving: never more energy than e. */
Points.prototype.tire = function (e) {
  var x = this.x, o = this.o, i, k = this.energy(1), d = this.energy(0) - e;
  if (d <= 0 || k < 1e-12) return;
  k = Math.sqrt(Math.max(0, 1 - d / k));
  for (i = 0; i < x.length; i++) o[i] = x[i] - (x[i] - o[i]) * k;
};
/** One step of free movement; keep = share of the speed that is left. */
Points.prototype.move = function (keep) {
  for (var i = 0, x = this.x, o = this.o; i < x.length; i++) { var v = (x[i] - o[i]) * keep; o[i] = x[i]; x[i] += v - (i % 3 === 1 ? 9.81 * H * H : 0); }
};
Points.prototype.link = function (a, b, lo, hi, wa, wb, k) {
  var x = this.x, i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = d < lo ? d - lo : (d > hi ? d - hi : 0);
  if (!e) return;
  e *= k / (d * (wa + wb)); wa *= e; wb *= e;
  x[i] += dx * wa; x[i + 1] += dy * wa; x[i + 2] += dz * wa; x[j] -= dx * wb; x[j + 1] -= dy * wb; x[j + 2] -= dz * wb;
};
/** The floor carries and brakes (Coulomb friction from the depth that had to be made good), walls stop. Neither throws anything back. */
Points.prototype.stand = function (rad, mu) {
  for (var i = 0, x = this.x, o = this.o, w = this.w; i < this.n; i++) {
    var k = i * 3, q = i * 4, r = rad.length ? rad[i] : rad, e = this.g[i] + r - x[k + 1], dx, dz, d;
    if (e > 0) {
      x[k + 1] += e;
      if (o[k + 1] < x[k + 1]) o[k + 1] = x[k + 1];
      dx = x[k] - o[k]; dz = x[k + 2] - o[k + 2]; d = Math.sqrt(dx * dx + dz * dz);
      if (d > 1e-7) { d = Math.min(1, mu * e / d); x[k] -= dx * d; x[k + 2] -= dz * d; }
    }
    if (!w[q] && !w[q + 2]) continue;
    e = r + w[q + 3] - (x[k] * w[q] + x[k + 1] * w[q + 1] + x[k + 2] * w[q + 2]);
    if (e <= 0) continue;
    x[k] += w[q] * e; x[k + 1] += w[q + 1] * e; x[k + 2] += w[q + 2] * e;
    d = (x[k] - o[k]) * w[q] + (x[k + 1] - o[k + 1]) * w[q + 1] + (x[k + 2] - o[k + 2]) * w[q + 2];
    if (d > 0) { o[k] += w[q] * d; o[k + 1] += w[q + 1] * d; o[k + 2] += w[q + 2] * d; }
  }
};
/** Once per frame: look for the floor below every point and for a wall where it is heading. A known wall is felt for again from close by. */
Points.prototype.world = function (W, rad) {
  var i, k, q, x = this.x, s = this.s, w = this.w, dx, dy, dz, d, t, r, g, n;
  for (i = 0; i < this.n; i++) {
    k = i * 3; q = i * 4; r = rad.length ? rad[i] : rad;
    if (W && W.support) {
      dx = x[k] - s[k]; dy = x[k + 1] - s[k + 1]; dz = x[k + 2] - s[k + 2]; d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      t = -1;
      if (w[q] || w[q + 2]) t = W.raycast(x[k] + w[q] * 0.1, x[k + 1] + w[q + 1] * 0.1, x[k + 2] + w[q + 2] * 0.1, -w[q], -w[q + 1], -w[q + 2], r + 0.3), dx = x[k] + w[q] * (0.1 - t), dy = x[k + 1] + w[q + 1] * (0.1 - t), dz = x[k + 2] + w[q + 2] * (0.1 - t);
      if (t < 0 && d > 1e-3) { dx /= d; dy /= d; dz /= d; t = W.raycast(s[k], s[k + 1], s[k + 2], dx, dy, dz, d * 2 + r + 0.02); dx = s[k] + dx * t; dy = s[k + 1] + dy * t; dz = s[k + 2] + dz * t; }
      n = W.hitN;
      if (t >= 0 && n && Math.abs(n[1]) < 0.5) { w[q] = n[0]; w[q + 1] = n[1]; w[q + 2] = n[2]; w[q + 3] = dx * n[0] + dy * n[1] + dz * n[2]; } else w[q] = w[q + 1] = w[q + 2] = 0;
    }
    s[k] = x[k]; s[k + 1] = x[k + 1]; s[k + 2] = x[k + 2];
    /* steps much higher than the point are walls; onto the others it is lifted at walking pace, not in one jerk */
    g = !W ? 0 : (W.support ? W.support(x[k], x[k + 2], 0.02, x[k + 1] + 0.12) : W.groundY(x[k], x[k + 1], x[k + 2], 0.02, 0.12));
    t = Math.max(this.g[i], x[k + 1] - r) + 0.035;
    this.g[i] = this.g[i] > -900 ? Math.min(g, t) : g;
  }
};

function Fall(skel) {
  var i, l;
  this.on = false; this.t = 0; this.fold = 0;
  this.p = new Points(MASS);
  this.w = new Points([1, 1, 1, 1]);                                   // the weapon: both ends, both sides
  this.was = new Float64Array(51); this.now = new Float64Array(51); this.dt = 1 / 60;            // points of the last two frames
  this.B = [];
  for (i = 0; i < 17; i++) { l = skel.pos[PT[i]].slice(); if (i === 2) { l[1] += 0.09; l[2] -= 0.015; } this.B.push(l); }
  this.len = []; for (i = 0; i < LINK.length; i++) this.len.push(this._bind(LINK[i][0], LINK[i][1]));
  this.tone = new Float64Array(TONE.length);
  this.hinge = new Float64Array(12);                        // arms and legs: last known axis of elbow and knee
  this.hand = new Float64Array(8); this.gunL = new Float64Array(6); this.box = new Float64Array(12); this.gun = new Float32Array(16);
  this.armed = false; this.flake = 0; this.fx = null; this.dx = 0; this.dz = 0; this.at = [0, 0, 0];
}
Fall.prototype._bind = function (a, b) { return dist3(this.B[a], 0, this.B[b], 0); };

/** Remember where the joints are, for the speed of every limb in the moment of defeat. */
Fall.prototype.watch = function (A, dt) {
  var t = this.was, i, b;
  this.was = this.now; this.now = t; this.dt = dt;
  for (i = 0; i < 17; i++) { b = this.B[i]; A.point(PT[i], b[0], b[1], b[2], _v); t[i * 3] = _v[0]; t[i * 3 + 1] = _v[1]; t[i * 3 + 2] = _v[2]; }
};

/** Let go. (dx, dz) direction of the last blow, power as given by combat.js, hit = { x, y, z, dy, head } or null. */
Fall.prototype.start = function (view, kit, fx, dx, dz, power) {
  var a = view.a, x = this.p.x, o = this.p.o, i, k, l = Math.sqrt(dx * dx + dz * dz), h = a.hit, vx, vy, vz, w, d, v = Math.min(9, power) * 0.36, A = kit.anim, fresh = h && h.t > -50, blast = power > 8.5;
  if (l > 1e-3) { dx /= l; dz /= l; } else { dx = Math.sin(a.yaw); dz = Math.cos(a.yaw); v = 0; }
  this.on = true; this.t = 0; this.fold = 0; this.flake = 0; this.fx = fx; this.dx = dx; this.dz = dz;
  for (i = 0; i < 51; i++) x[i] = this.now[i];
  this.p.begin();
  for (i = 0; i < 17; i++) {
    k = i * 3;
    vx = (this.now[k] - this.was[k]) / this.dt; vy = (this.now[k + 1] - this.was[k + 1]) / this.dt; vz = (this.now[k + 2] - this.was[k + 2]) / this.dt;
    d = Math.sqrt((vx - a.vx) * (vx - a.vx) + (vy - a.vy) * (vy - a.vy) + (vz - a.vz) * (vz - a.vz));
    d = d > 14 ? 0 : (d > 7 ? 7 / d : 1);                   // more than a limb can do: the fighter was put somewhere else
    vx = a.vx + (vx - a.vx) * d; vy = a.vy + (vy - a.vy) * d; vz = a.vz + (vz - a.vz) * d;
    // the blow: strongest where it struck, some of it goes through the whole trunk; the feet still stand, unless a blast takes them away
    w = blast ? (i > 8 ? 0.55 : 0.85) : (i > 8 ? (i === 9 || i === 12 ? 0.5 : 0.12) : 0.55);
    if (fresh) { d = (x[k] - h.x) * (x[k] - h.x) + (x[k + 1] - h.y) * (x[k + 1] - h.y) + (x[k + 2] - h.z) * (x[k + 2] - h.z); w += 0.9 * Math.exp(-d / 0.09); }
    vx += dx * v * w; vz += dz * v * w; vy += v * w * (blast ? 0.85 : 0.10);
    o[k] = x[k] - vx * H; o[k + 1] = x[k + 1] - vy * H; o[k + 2] = x[k + 2] - vz * H;
  }
  for (i = 0; i < TONE.length; i++) this.tone[i] = dist3(x, TONE[i][0] * 3, x, TONE[i][1] * 3);
  for (i = 0; i < 12; i++) this.hinge[i] = 0;
  Q.inv(this.hand, 0, A.W, 7 * 4, A.W, 8 * 4); Q.inv(this.hand, 4, A.W, 11 * 4, A.W, 12 * 4);
  ground = view.world;
  this._gunStart(view, kit);
  this.p.world(view.world, RAD);
  if (gone.indexOf(view) < 0) gone.push(view);
};

/** The hand opens: the weapon keeps its speed and tumbles. */
Fall.prototype._gunStart = function (view, kit) {
  var g = view.gear, h = (view.held || view.a.slots[view.a.slot]).mesh, b = (g && g.model && g.model.bounds) || (h && h.bounds), m = kit.anim.weapon, q = this.box, x = this.w.x, o = this.w.o, i, k, c;
  this.armed = !!b && !kit.I.stow;
  if (!this.armed) return;
  var ox = Math.cos(view.a.yaw) * 0.7 * H, oz = -Math.sin(view.a.yaw) * 0.7 * H;                 // to the right, clear of the body
  var y = Math.max(b[1], -0.1) * 0.5 + Math.min(b[4], 0.2) * 0.5, z0 = b[2] + 0.02, z1 = Math.max(z0 + 0.12, b[5] - 0.02), zm = (z0 + z1) / 2, sx = Math.max(0.03, Math.min(0.07, (b[3] - b[0]) * 0.3));
  q[0] = 0; q[1] = y; q[2] = z0; q[3] = 0; q[4] = y; q[5] = z1; q[6] = -sx; q[7] = Math.max(b[1], -0.12) * 0.7; q[8] = zm; q[9] = sx; q[10] = Math.max(b[1], -0.12) * 0.7; q[11] = zm;
  for (i = 0; i < 4; i++) {
    k = i * 3;
    for (c = 0; c < 3; c++) x[k + c] = m[c] * q[k] + m[4 + c] * q[k + 1] + m[8 + c] * q[k + 2] + m[12 + c];
  }
  this.w.begin();
  for (i = 0; i < 4; i++) {
    k = i * 3;
    for (c = 0; c < 3; c++) o[k + c] = x[k + c] - (this.p.x[8 * 3 + c] - this.p.o[8 * 3 + c]) * 0.8 - (i === 0 && c === 1 ? 0.9 * H : 0) + (i === 2 && c === 1 ? 0.5 * H : 0) - (c === 0 ? ox : (c === 2 ? oz : 0));
  }
  this.gunL[0] = dist3(q, 0, q, 3); this.gunL[1] = dist3(q, 0, q, 6); this.gunL[2] = dist3(q, 3, q, 6); this.gunL[3] = dist3(q, 0, q, 9); this.gunL[4] = dist3(q, 3, q, 9); this.gunL[5] = dist3(q, 6, q, 9);
  this.w.world(view.world, 0.025);
};

Fall.prototype._step = function () {
  var P = this.p, W = this.w, L = this.gunL, i, n, l, d, k, e;
  this._calm(); this._topple();
  e = P.energy(0);
  P.move(0.9985);
  for (n = 0; n < 7; n++) {
    for (i = 0; i < TONE.length; i++) { l = TONE[i]; k = 1 - this.t / l[2]; if (k > 0) P.link(l[0], l[1], this.tone[i], this.tone[i], LIGHT[l[0]], LIGHT[l[1]], 0.22 * k * k); }
    for (i = 0; i < LINK.length; i++) { l = LINK[i]; d = this.len[i]; P.link(l[0], l[1], d * l[2], d * l[3], LIGHT[l[0]], LIGHT[l[1]], 1); }
    this._joints();
    P.stand(RAD, 0.75);
  }
  P.tire(e);
  if (!this.armed) return;
  W.move(0.999);
  for (n = 0; n < 5; n++) {
    W.link(0, 1, L[0], L[0], 1, 1, 1); W.link(0, 2, L[1], L[1], 1, 1, 1); W.link(1, 2, L[2], L[2], 1, 1, 1); W.link(0, 3, L[3], L[3], 1, 1, 1); W.link(1, 3, L[4], L[4], 1, 1, 1); W.link(2, 3, L[5], L[5], 1, 1, 1);
    W.stand(0.022, 0.5);
  }
};

/** Friction in the joints: a limb is dragged along by the part above it instead of flapping. */
Fall.prototype._calm = function () {
  var x = this.p.x, o = this.p.o, i, k, u, c, f = (4 + 8 * M.clamp01(this.t * 1.6)) * H;
  for (i = 1; i < 17; i++) { u = UPPER[i] * 3; k = i * 3; for (c = 0; c < 3; c++) o[k + c] -= ((x[u + c] - o[u + c]) - (x[k + c] - o[k + c])) * f; }
};

/** Nobody stays sitting or kneeling: whatever is still upright is pushed over gently, the way the blow went. */
Fall.prototype._topple = function () {
  var x = this.p.x, i, k, a = M.clamp01((x[4] - this.p.g[1] - 0.3) * 4) * M.clamp01(this.t * 4) * 3.2 * H * H;
  if (a > 0) for (i = 1; i < 7; i++) { k = i * 3; x[k] += this.dx * a; x[k + 2] += this.dz * a; }
};

var F = new Float64Array(24);
/** Right and back of pelvis (F 0..5) and chest (F 6..11), square to the spine. */
Fall.prototype._frames = function () {
  var x = this.p.x, i, a, b, o, ux, uy, uz, l;
  for (i = 0; i < 2; i++) {
    a = (i ? 3 : 9) * 3; b = (i ? 6 : 12) * 3; o = i * 6;
    F[o] = x[b] - x[a]; F[o + 1] = x[b + 1] - x[a + 1]; F[o + 2] = x[b + 2] - x[a + 2];
    l = 1 / (Math.sqrt(F[o] * F[o] + F[o + 1] * F[o + 1] + F[o + 2] * F[o + 2]) || 1); F[o] *= l; F[o + 1] *= l; F[o + 2] *= l;
    ux = x[3] - x[0]; uy = x[4] - x[1]; uz = x[5] - x[2];
    if (i) { ux = x[3] - (x[27] + x[36]) / 2; uy = x[4] - (x[28] + x[37]) / 2; uz = x[5] - (x[29] + x[38]) / 2; }
    F[o + 3] = F[o + 1] * uz - F[o + 2] * uy; F[o + 4] = F[o + 2] * ux - F[o] * uz; F[o + 5] = F[o] * uy - F[o + 1] * ux;
    l = 1 / (Math.sqrt(F[o + 3] * F[o + 3] + F[o + 4] * F[o + 4] + F[o + 5] * F[o + 5]) || 1); F[o + 3] *= l; F[o + 4] *= l; F[o + 5] *= l;
  }
};
/** Knees bend forwards, elbows backwards (the shoulder turns in all directions, so they get only a hint); thighs go back 25 degrees. */
Fall.prototype._joints = function () {
  this._frames();
  this._bent(9, 10, 11, 0, 1, 0, 0.8); this._bent(12, 13, 14, 0, 1, 0, 0.8);
  this._bent(1, 9, 10, 0, -1, 0.1, 0.5); this._bent(1, 12, 13, 0, -1, 0.1, 0.5);
  this._bent(3, 4, 5, 6, -1, 0, 0.2); this._bent(6, 7, 8, 6, -1, 0, 0.2);
};
/**
 * The joint b must lie on one side of the line between its neighbours a and c, or at most slack metres on the other: the side is
 * sign * (axis F[f] x line). The three pushes add up to nothing, otherwise a lying body would lift itself up.
 */
Fall.prototype._bent = function (a, b, c, f, sign, slack, k) {
  var x = this.p.x, wa = LIGHT[a], wb = LIGHT[b], wc = LIGHT[c], dx, dy, dz, px, py, pz, l, d;
  a *= 3; b *= 3; c *= 3;
  dx = x[c] - x[a]; dy = x[c + 1] - x[a + 1]; dz = x[c + 2] - x[a + 2];
  px = (F[f + 1] * dz - F[f + 2] * dy) * sign; py = (F[f + 2] * dx - F[f] * dz) * sign; pz = (F[f] * dy - F[f + 1] * dx) * sign;
  l = Math.sqrt(px * px + py * py + pz * pz);
  if (l < 0.03) return;
  px /= l; py /= l; pz /= l;
  d = (x[b] - (x[a] + x[c]) / 2) * px + (x[b + 1] - (x[a + 1] + x[c + 1]) / 2) * py + (x[b + 2] - (x[a + 2] + x[c + 2]) / 2) * pz + slack;
  if (d >= 0) return;
  d = Math.min(-d * k, 0.01) / (wb + (wa + wc) / 4); wb *= d; wa *= -d / 2; wc *= -d / 2;                      // a limb that is far off comes back in its own time
  x[a] += px * wa; x[a + 1] += py * wa; x[a + 2] += pz * wa; x[b] += px * wb; x[b + 1] += py * wb; x[b + 2] += pz * wb; x[c] += px * wc; x[c + 1] += py * wc; x[c + 2] += pz * wc;
};

Fall.prototype.update = function (dt, kit, world, view) {
  var n = Math.max(1, Math.min(12, Math.round(dt / H))), i;
  this.t += dt;
  if (this.t < REST + FOLD + 0.2) {
    for (i = 0; i < n; i++) this._step();
    this.p.world(world, RAD);
    if (this.armed) this.w.world(world, 0.025);
  }
  this._write(kit);
  kit.cloth.update(dt, kit.anim.bones, world ? floor(this.p.x[0], this.p.x[2], this.p.x[1]) : 0, floor, false);
  this.fold = M.clamp01((this.t - REST) / FOLD);
  this._flakes(dt);
  if (this.t > REST + FOLD + 0.5) this.end(view);
};
Fall.prototype.end = function (view) { var i = gone.indexOf(view); this.on = false; if (i >= 0) gone.splice(i, 1); };

/** Pieces of paper come off where the body still is. fx.fold(x, y, z, dx, dz, n) when the effects have it, else their ordinary scraps. */
Fall.prototype._flakes = function (dt) {
  var fx = this.fx, x = this.p.x, i, k;
  if (!fx || this.t < REST - 0.05 || this.fold >= 1) return;
  this.flake -= dt;
  while (this.flake <= 0) {
    k = Math.floor(Math.random() * 17) * 3;
    if (fx.fold) { fx.fold(x[k], x[k + 1], x[k + 2], this.dx, this.dz, 3); this.flake += 0.03; }
    else if (fx.surfaceHit) { fx.surfaceHit('paper', x[k], x[k + 1] + 0.05, x[k + 2], 0, 1, 0, this.dx, 0, this.dz, 4); this.flake += 0.11; }
    else return;
  }
  i = this.at; i[0] = x[0]; i[1] = x[1]; i[2] = x[2];
};

/** Points -> rotations and places of all joints. The animation object does the rest, as if it had posed the body itself. */
Fall.prototype._write = function (kit) {
  var A = kit.anim, W = A.W, P = A.P, x = this.p.x, i, j, s, k, u, b;
  A.x = A.y = A.z = 0; A.yaw = 0;
  for (i = 0; i < 17; i++) if (i !== 2) { j = PT[i] * 3; k = i * 3; P[j] = x[k]; P[j + 1] = x[k + 1]; P[j + 2] = x[k + 2]; }
  this._frames();
  Q.frame(W, 0, F[0], F[1], F[2], F[3], F[4], F[5]);
  Q.frame(W, 8, F[6], F[7], F[8], F[9], F[10], F[11]);
  Q.mix(W, 4, W, 0, W, 8, 0.5);
  /* neck and head look along the line from the shoulders to the middle of the head */
  b = this.B;
  Q.rot(F, 12, W, 8, b[2][0] - b[1][0], b[2][1] - b[1][1], b[2][2] - b[1][2]);
  u = 1 / Math.sqrt(F[12] * F[12] + F[13] * F[13] + F[14] * F[14]); F[12] *= u; F[13] *= u; F[14] *= u;
  F[15] = x[6] - x[3]; F[16] = x[7] - x[4]; F[17] = x[8] - x[5]; u = 1 / (Math.sqrt(F[15] * F[15] + F[16] * F[16] + F[17] * F[17]) || 1); F[15] *= u; F[16] *= u; F[17] *= u;
  Q.arc(T, 0, F[12], F[13], F[14], F[15], F[16], F[17], 1); Q.mul(W, 16, T, 0, W, 8); Q.mix(W, 12, W, 8, W, 16, 0.5);
  A._place(1, 3); A._place(4, 5);
  for (s = 0; s < 2; s++) {
    for (i = 0; i < 4; i++) W[(s ? 9 : 5) * 4 + i] = W[8 + i];
    A._place(s ? 9 : 5, s ? 10 : 6);
    this._limb(W, s ? 6 : 3, s ? 10 : 6, A.rest.arm[s], A.rest.fore[s], s, 6, -1);
    this._limb(W, s ? 12 : 9, s ? 17 : 13, A.rest.leg[s], A.rest.shin[s], 2 + s, 0, 1);
    /* hands go limp, feet follow their balls */
    j = (s ? 12 : 8) * 4; k = Math.min(1, this.t * 3);
    T[4] = this.hand[s * 4] * (1 - k); T[5] = this.hand[s * 4 + 1] * (1 - k); T[6] = this.hand[s * 4 + 2] * (1 - k); T[7] = this.hand[s * 4 + 3] * (1 - k) + (this.hand[s * 4 + 3] < 0 ? -k : k); Q.norm(T, 4);
    Q.mul(W, j, W, j - 4, T, 4);
    j = s ? 19 : 15; k = (s ? 14 : 11) * 3; u = (s ? 16 : 15) * 3; i = 15 + s;
    Q.rot(F, 12, W, (j - 1) * 4, b[i][0] - b[s ? 14 : 11][0], b[i][1] - b[s ? 14 : 11][1], b[i][2] - b[s ? 14 : 11][2]);
    F[15] = x[u] - x[k]; F[16] = x[u + 1] - x[k + 1]; F[17] = x[u + 2] - x[k + 2];
    u = 1 / Math.sqrt(F[12] * F[12] + F[13] * F[13] + F[14] * F[14]); F[12] *= u; F[13] *= u; F[14] *= u;
    u = 1 / (Math.sqrt(F[15] * F[15] + F[16] * F[16] + F[17] * F[17]) || 1); F[15] *= u; F[16] *= u; F[17] *= u;
    Q.arc(T, 0, F[12], F[13], F[14], F[15], F[16], F[17], 1); Q.mul(W, j * 4, T, 0, W, (j - 1) * 4);
    for (i = 0; i < 4; i++) W[(j + 1) * 4 + i] = W[j * 4 + i];
  }
  A._write(1, 0);
  if (this.armed) this._gunMat();
};
var T = new Float64Array(12);

/** Two bones: their axes from the points, the turn about them from the plane of the bend. */
Fall.prototype._limb = function (W, p, j, r0, r1, h, f, sign) {
  var x = this.p.x, a = p * 3, b = a + 3, c = a + 6, H3 = this.hinge, o = h * 3, ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], vx = x[c] - x[b], vy = x[c + 1] - x[b + 1], vz = x[c + 2] - x[b + 2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz), s = l / (Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)) || 1), k = M.clamp01((s - 0.05) * 4);
  // a straight limb has no plane: keep the last one, at first the axis of the trunk
  if (!H3[o] && !H3[o + 1] && !H3[o + 2]) { H3[o] = F[f] * -sign; H3[o + 1] = F[f + 1] * -sign; H3[o + 2] = F[f + 2] * -sign; }
  if (l > 1e-9) { nx /= l; ny /= l; nz /= l; if (nx * H3[o] + ny * H3[o + 1] + nz * H3[o + 2] < -0.3 && s < 0.35) k = 0; }
  H3[o] += (nx - H3[o]) * k; H3[o + 1] += (ny - H3[o + 1]) * k; H3[o + 2] += (nz - H3[o + 2]) * k;
  Q.frame(T, 0, ux, uy, uz, H3[o], H3[o + 1], H3[o + 2]); back(W, j * 4, T, 0, r0);
  Q.frame(T, 0, vx, vy, vz, H3[o], H3[o + 1], H3[o + 2]); back(W, (j + 1) * 4, T, 0, r1);
};
/** W[i] = q * conj(rest) */
function back(W, i, q, k, r) { T[8] = -r[0]; T[9] = -r[1]; T[10] = -r[2]; T[11] = r[3]; Q.mul(W, i, q, k, T, 8); }

/** Matrix of the weapon from its four points. */
Fall.prototype._gunMat = function () {
  var x = this.w.x, q = this.box, m = this.gun, zx = x[3] - x[0], zy = x[4] - x[1], zz = x[5] - x[2], ax = x[9] - x[6], ay = x[10] - x[7], az = x[11] - x[8], l, c, d, i;
  l = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1); zx *= l; zy *= l; zz *= l;
  d = ax * zx + ay * zy + az * zz; ax -= zx * d; ay -= zy * d; az -= zz * d;
  l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1); ax *= l; ay *= l; az *= l;
  m[0] = ax; m[1] = ay; m[2] = az; m[4] = zy * az - zz * ay; m[5] = zz * ax - zx * az; m[6] = zx * ay - zy * ax; m[8] = zx; m[9] = zy; m[10] = zz; m[3] = m[7] = m[11] = 0; m[15] = 1;
  for (c = 0; c < 3; c++) { d = 0; for (i = 0; i < 4; i++) d += (x[i * 3 + c] - m[c] * q[i * 3] - m[4 + c] * q[i * 3 + 1] - m[8 + c] * q[i * 3 + 2]) * 0.25; m[12 + c] = d; }
};

Fall.prototype.draw = function (r, kit, view) {
  var B = view.body, h = (view.held || view.a.slots[view.a.slot]).mesh, f = this.fold;
  hang(kit, r); view._dye(kit);
  B.fold = f * f * (3 - 2 * f); B.flash = Math.max(0, 0.12 - this.t); B.em = null; B.shadow = view.sash.shadow = shade(B.fold); edge(B, RIM.none, 1);
  view.depth = 0;
  if (f < 1) { r.drawSkin(kit.skin, kit.anim.bones, B); view._tails(r, kit, B); }
  if (this.armed) { f = M.clamp01((this.t - REST - 0.4) / FOLD); view.arm.fold = f; view.arm.shadow = shade(f); edge(view.arm, RIM.none, 1); view._gun(r, kit, h, this.gun); }
};

/** Draw the fallen. One living fighter (the host) does it for all of them, once per picture. */
function remains(r, me) {
  var i, v, w, k;
  if (host !== me && host && host.a.alive && host.seen >= tick - 2 && host.tick >= tick - 2) return;
  host = me;
  for (i = gone.length - 1; i >= 0; i--) {
    v = gone[i]; k = v.kit;
    if (v.tick < tick - 3 || v.a.alive || !k || k.owner !== v || !k.fall.on) { gone.splice(i, 1); continue; }           // that match is over
    if (v.seen >= tick - 2) continue;                       // is drawn by itself
    w = v.world;
    if (w && w.probe) r.setProbe(w.probe(_p, k.fall.p.x[0], k.fall.p.x[1] + 0.4, k.fall.p.x[2]));
    k.fall.draw(r, k, v);
  }
  if (r.setProbe) r.setProbe(null);
}

/** The fighter was defeated. (dx, dz) = direction of the final hit, power 4..9. */
ActorView.prototype.defeat = function (fx, dx, dz, power) {
  if (this.a.folded) {                                       // nothing falls: the sheet is simply gone, and scraps are left of it
    if (fx.scatter) fx.scatter(this.a.x, this.a.y, this.a.z, dx * power, dz * power); else fx.fold(this.a.x, this.a.y + 1, this.a.z, dx, dz, 26);
    if (this.kit && this.kit.owner === this) this.kit.cloth.sleep();
    return;
  }
  var k = this.kit;
  this.ghost = null;
  if (!k || k.owner !== this || !k.fall || k.used < tick - 3) { this.a.shatter(fx, dx, dz, power); return; }
  k.fall.start(this, k, fx, dx, dz, power);
  this.seen = -9;                                          // from now on the others draw it, starting with this picture
};

ActorView.Fall = Fall; ActorView.gear = gear; ActorView.TAILS = TAILS; ActorView.RIM = RIM;

module.exports = ActorView;
