'use strict';
/**
 * The bodies of an effect: smoke, dust, chips, splinters, paper, drops, sparks. Each kind has its physics (gravity, air drag,
 * buoyancy, turbulence, bounce) and its look; fx.js decides how many of which fly where.
 *
 *   P = new Pool(sprites)
 *   i = P.add(P.K.chip, x, y, z, vx, vy, vz, life, size0, size1)     size = half the picture in metres. Returns the index, for more settings:
 *   P.tint(i, r, g, b, a)            linear colour 0..1 and opacity
 *   P.plane(i, nx, ny, nz, d)        a wall besides the floor below; d = distance of the centre. Clouds fade where they touch it, solid bodies bounce off or slide down it
 *   P.aim(i, x, y, z, base)          direction the picture's up points to; base = true: it starts at the place instead of being centred there
 *   P.own(i)                         smoke of the player's own weapon
 *   P.update(dt), P.build(own)       own = hide less of the middle of the picture with the player's own smoke
 *   P.world, P.vats, P.windX, P.windZ   world.support / waterAt are used for floors and water when there is a world; vats: props.vats, full of dye
 *
 * Fixed arrays, nothing is allocated while playing. A full pool gives up its most faded bodies first.
 */
var Sprites = require('./sprites');
var GROUND = require('./fx_ground');
var S = Sprites;

var MAX = 900, G = 9.81, TAU = Math.PI * 2;
/** How a picture faces the world: camera, along its flight, tumbling, flat on a plane, standing on a plane, stick of its own direction, pointing along its aim. */
var FACE = 0, FLY = 1, TUMBLE = 2, FLAT = 3, STAND = 4, STICK = 5, POINT = 6;
var REST = 1, FLOAT = 2, OWN = 4, PLANE = 8, BASE = 16, WET = 32, PACKED = 64;

/**
 * Kinds. pic: pictures to choose from; k: sprite kind; face; g: share of gravity (negative rises); d1: linear drag in 1/s (gas, fine dust);
 * d2: quadratic drag in 1/m (solid bodies: rho * cd * area / 2 / mass); late: paper leaves in a bunch and opens at this rate, before that the air hardly
 * holds it (heat[] of such a body scales the rate; flag PACKED = a wad that flies high and opens all at once); wind: share of the wind it follows; turb: m/s of eddies;
 * hop: bounce (-1 passes through, 0 sticks); rub: speed kept along the floor per bounce; ease: growth (1 even, 4 fast at first);
 * inn: seconds to appear; out: share of life after which it fades; thin: how much of its opacity it loses as it grows; gain: brightness;
 * near: depth over which it fades at a surface, in sizes; spin: rad/s; hot: start temperature in K; prio: worth keeping when the pool is full.
 */
var KINDS = {
  smoke:    { pic: ['pow0', 'pow1', 'pow2'], k: S.SOFT, g: -0.05, d1: 5.5, wind: 1, turb: 0.4, ease: 3.2, inn: 0.03, out: 0.2, thin: 0.42, near: 0.7, spin: 0.35, prio: 3 },
  dust:     { pic: ['dust0', 'dust1', 'dust2', 'dust3'], k: S.SOFT, g: 0.012, d1: 5, wind: 0.8, turb: 0.3, ease: 3.4, inn: 0.02, out: 0.15, thin: 0.62, gain: 1.5, near: 0.7, spin: 0.4, prio: 2 },
  haze:     { pic: ['dust1', 'dust3', 'pow1'], k: S.SOFT, g: 0.004, d1: 2.5, wind: 0.7, turb: 0.22, ease: 1.6, inn: 0.25, out: 0.3, gain: 1.35, near: 1, spin: 0.15, prio: 1 },
  jet:      { pic: ['plume'], k: S.SOFT, face: POINT, g: 0, d1: 9, wind: 0.2, ease: 3.6, inn: 0, out: 0.25, thin: 0.55, gain: 1.35, near: 0.25, prio: 3 },
  powder:   { pic: ['snow0', 'snow1'], k: S.SOFT, g: 0.05, d1: 4, wind: 0.9, turb: 0.35, ease: 3, inn: 0.01, out: 0.12, thin: 0.55, gain: 1.85, near: 0.6, spin: 0.5, prio: 2 },
  steam:    { pic: ['steam0', 'steam1', 'steam0'], k: S.VAPOUR, g: -0.1, d1: 1.6, wind: 0.8, turb: 0.3, ease: 1.3, inn: 0.25, out: 0.45, gain: 1.25, near: 0.5, spin: 0.3, prio: 1 },
  wisp:     { pic: ['steam0', 'pow2'], k: S.VAPOUR, g: -0.03, d1: 0.9, wind: 0.7, turb: 0.26, ease: 0.8, inn: 0.06, out: 0.4, thin: 0.2, gain: 1.25, spin: 0.5, prio: 1 },
  breath:   { pic: ['steam1', 'steam0', 'mist0'], k: S.VAPOUR, g: -0.04, d1: 3.2, wind: 0.8, turb: 0.25, ease: 2, inn: 0.1, out: 0.3, thin: 0.3, gain: 1.25, spin: 0.6, prio: 1 },
  mist:     { pic: ['mist0', 'mist0', 'pow1'], k: S.SOFT, g: 0, d1: 1, wind: 0.35, turb: 0.06, ease: 1, inn: 3, out: 0.55, near: 0.55, spin: 0.02, prio: 0, hop: -1 },
  chip:     { pic: ['chip0', 'chip1', 'chip2', 'chip3', 'chip4', 'chip5'], k: S.SOLID, g: 1, d2: 0.09, hop: 0.3, rub: 0.6, out: 0.8, spin: 22, prio: 2 },
  crumb:    { pic: ['crumb0', 'crumb1', 'crumb2', 'crumb3'], k: S.SOLID, g: 1, d2: 0.2, hop: 0.12, rub: 0.4, out: 0.75, spin: 9, prio: 2 },
  clump:    { pic: ['crumb0', 'crumb1', 'crumb2', 'crumb3', 'snow1'], k: S.SOLID, g: 1, d2: 0.35, hop: 0, out: 0.7, spin: 5, prio: 2 },
  shard:    { pic: ['shard0', 'shard1', 'shard2', 'shard3'], k: S.SOLID, face: TUMBLE, g: 1, d2: 0.15, hop: 0.34, rub: 0.62, out: 0.85, spin: 17, prio: 2 },
  flake:    { pic: ['flake0', 'flake1'], k: S.SOLID, face: TUMBLE, g: 1, d2: 0.9, wind: 0.6, turb: 0.2, hop: 0.15, rub: 0.5, out: 0.8, spin: 12, prio: 1 },
  splinter: { pic: ['splin0', 'splin1', 'splin2', 'splin3', 'splin4', 'splin5', 'splin6', 'splin7'], k: S.SOLID, face: STICK, g: 1, d2: 0.45, hop: 0.22, rub: 0.5, out: 0.85, spin: 16, prio: 2 },
  fibre:    { pic: ['fibre0', 'fibre1', 'fibre2', 'fibre3'], k: S.THIN, g: 1, d2: 7, wind: 1, turb: 0.35, hop: 0, out: 0.75, spin: 3, prio: 1 },
  scrap:    { pic: ['scrap0', 'scrap1', 'scrap2', 'scrap3', 'scrap4', 'scrap5', 'curl0', 'curl1'], k: S.THIN, face: TUMBLE, g: 1, d2: 7, late: 1, wind: 1, turb: 0.4, flutter: 1, hop: 0, out: 0.85, spin: 9, prio: 2 },
  whirl:    { pic: ['scrap0', 'scrap1', 'scrap2', 'scrap3', 'scrap4', 'scrap5', 'curl0', 'gold0'], k: S.THIN, face: TUMBLE, g: 0, hop: -1, inn: 0.12, out: 0.85, spin: 14, orbit: 1, prio: 3 },
  petal:    { pic: ['petal0', 'petal1', 'petal2', 'petal3'], k: S.THIN, face: TUMBLE, g: 1, d2: 14, wind: 1, turb: 0.45, flutter: 1, hop: 0, out: 0.85, spin: 6, prio: 1 },
  leaf:     { pic: ['leaf0', 'leaf1', 'leaf2'], k: S.THIN, face: TUMBLE, g: 1, d2: 6, wind: 1, turb: 0.35, flutter: 1, hop: 0, out: 0.85, spin: 7, prio: 1 },
  gold:     { pic: ['gold0', 'gold1', 'gold2'], k: S.SOLID, face: TUMBLE, g: 1, d2: 14, late: 1.2, wind: 1, turb: 0.4, flutter: 0.6, hop: 0, out: 0.8, spin: 8, metal: 1, prio: 2 },
  feather:  { pic: ['feather0', 'feather1'], k: S.THIN, face: TUMBLE, g: 1, d2: 16, wind: 1, turb: 0.35, flutter: 1, hop: 0, out: 0.85, spin: 3, prio: 2 },
  ash:      { pic: ['flake0', 'flake1', 'gold1'], k: S.SOLID, face: TUMBLE, g: 1, d2: 30, wind: 1, turb: 0.5, hop: 0, out: 0.6, spin: 5, prio: 0 },
  crane:    { pic: ['crane0', 'crane1', 'crane2', 'crane3', 'crane4', 'crane5'], k: S.THIN, face: FACE, g: 0, d1: 1.2, wind: 0.5, turb: 0.3, hop: -1, out: 0.7, flap: 9, prio: 3 },
  drop:     { pic: ['drop0', 'drop1', 'drop2'], k: S.WATER, face: FLY, g: 1, d2: 0.35, hop: 0, out: 0.9, wet: 1, stretch: 0.018, prio: 1 },
  spray:    { pic: ['snow0', 'steam0', 'snow1'], k: S.VAPOUR, g: 0.35, d1: 3.5, wind: 0.8, turb: 0.3, ease: 2.2, inn: 0.02, out: 0.35, thin: 0.15, gain: 1.25, near: 0.4, spin: 0.6, prio: 1 },
  stream:   { pic: ['stream0', 'stream1'], k: S.WATER, face: POINT, g: 0, hop: -1, out: 1, prio: 3 },
  crown:    { pic: ['crown0', 'crown1', 'crown2', 'crown3', 'crown4', 'crown5', 'crown6', 'crown7', 'crown8', 'crown9', 'crown10', 'crown11'], k: S.WATER, face: STAND, g: 0, hop: -1, out: 1, near: 0.16, film: 1, prio: 3 },
  ring:     { pic: ['ring'], k: S.RING, face: FLAT, g: 0, hop: -1, inn: 0.05, out: 0.1, ease: 1.25, prio: 2 },
  foam:     { pic: ['foam'], k: S.SOLID, face: FLAT, g: 0, hop: -1, inn: 0.08, out: 0.25, ease: 2, spin: 0.2, prio: 1 },
  tongue:   { pic: ['fire0'], k: S.FIRE, face: POINT, g: 0, d1: 14, hop: -1, ease: 2, out: 0.45, hide: 0.75, near: 0.35, prio: 4 },
  flame:    { pic: ['fire1', 'fire2'], k: S.FIRE, g: -0.5, d1: 7, hop: -1, ease: 3, out: 0.35, hide: 0.75, near: 0.45, spin: 1.5, prio: 4 },
  spark:    { pic: ['streak'], k: S.SPARK, face: FLY, g: 1, d2: 0.55, hop: 0.45, rub: 0.7, out: 0.55, stretch: 0.02, hot: 1950, hide: 0, prio: 2 },
  ember:    { pic: ['dot'], k: S.SPARK, g: -0.08, d2: 9, wind: 1, turb: 0.8, hop: 0, out: 0.3, hot: 1500, wink: 1, hide: 0.2, prio: 1 },
  glow:     { pic: ['glow'], k: S.LENS, g: 0, hop: -1, out: 0, glow: 1, prio: 2 },
  spot:     { pic: ['dot'], k: S.LENS, g: 0, hop: -1, out: 0, glow: 1, prio: 1 },
  trail:    { pic: ['trail'], k: S.SOFT, face: POINT, g: 0, d1: 2, wind: 0.6, hop: -1, out: 0, ease: 1, prio: 1 },
  crystal:  { pic: ['flak0', 'flak1'], k: S.SOLID, g: 1, d2: 8, wind: 1, turb: 0.4, hop: 0, out: 0.6, spin: 3, prio: 1 }
};

var LIST = [], K = {};
(function () {
  for (var n in KINDS) {
    var k = KINDS[n], q = { name: n };
    q.pic = k.pic; q.k = k.k; q.face = k.face || FACE; q.g = k.g; q.d1 = k.d1 || 0; q.d2 = k.d2 || 0; q.wind = k.wind || 0; q.turb = k.turb || 0;
    q.soft = k.k === S.SOFT || k.k === S.VAPOUR; q.flutter = k.flutter || 0; q.hop = k.hop === undefined ? (q.soft ? -1 : 0) : k.hop; q.rub = k.rub || 0; q.ease = k.ease || 1;
    q.inn = k.inn || 0; q.out = k.out === undefined ? 0.5 : k.out; q.thin = k.thin || 0; q.gain = k.gain || 1; q.near = k.near || 0; q.spin = k.spin || 0;
    q.hot = k.hot || 0; q.prio = k.prio || 0; q.metal = k.metal || 0; q.wet = k.wet || 0; q.stretch = k.stretch || 0; q.film = k.film || 0; q.flap = k.flap || 0;
    q.hide = k.hide || 0; q.wink = k.wink || 0; q.late = k.late || 0; q.glow = k.glow || 0; q.orbit = k.orbit || 0; q.lit = q.k !== S.FIRE && q.k !== S.SPARK && q.k !== S.LENS;
    q.bit = (q.k === S.SOLID || q.k === S.THIN) && q.face !== FLAT;                                 // a scrap, a chip: solid, but not a part of the place
    q.pics = null;
    K[n] = LIST.length;
    LIST.push(q);
  }
})();

function Pool(sprites) {
  var f = 'px py pz vx vy vz t life s0 s1 rot spin cr cg cb ca seed yaw sun nx ny nz pd floor ax ay az heat seen'.split(' '), i, k, p;
  // one more than used: index MAX takes the settings of bodies that found no place
  for (i = 0; i < f.length; i++) this[f[i]] = new Float32Array(MAX + 1);
  this.kind = new Uint8Array(MAX + 1); this.pic = new Uint8Array(MAX + 1); this.slot = new Uint8Array(MAX + 1); this.flag = new Uint8Array(MAX + 1);
  this.live = new Uint16Array(MAX); this.n = 0;            // indices in use, and the free ones behind them
  for (i = 0; i < MAX; i++) this.live[i] = i;
  this.cap = 700; this.max = MAX;
  this.full = 3; this.keep = 1; this.wanted = 0;           // screens that soft bodies may cover, share of them that is drawn, screens they asked for in the last picture
  this.K = K; this.LIST = LIST; this.S = sprites;
  for (i = 0; i < LIST.length; i++) {
    k = LIST[i]; k.pics = [];
    for (p = 0; p < k.pic.length; p++) k.pics.push(sprites.pics[k.pic[p]] || 0);
  }
  this.world = null; this.court = ''; this.windX = 0; this.windZ = 0; this.time = 0; this.frame = 0;
  this.gx = 0; this.gz = 0;                                // wind of this moment
  this.over = null; this.vats = null; this.pot = { y: 0, flow: null };      // water found by the last call of ground(); vats, and the one it found
  this.onWater = this.onDrop = null;                       // fn(x, y, z, size, body): something solid fell into water; a big drop hit the floor
  this.lost = 0;                                           // seen[i] = opacity x share of the view of a body in the last picture
  this.lazy = 7;                                           // a cloud looks for walls every (lazy + 1)th step
}

Pool.prototype.clear = function () {
  for (var i = 0; i < MAX; i++) this.live[i] = i;
  this.n = 0; this.keep = 1; this.wanted = 0;
};

/** The vat over whose opening a point lies. Its solid is closed, but there is dye. */
Pool.prototype.vat = function (x, z) {
  var L = this.vats, i, v, r;
  for (i = 0; L && i < L.length; i++) { v = L[i]; r = v.open || v.r; if ((x - v.x) * (x - v.x) + (z - v.z) * (z - v.z) < r * r) return v; }
  return null;
};

/** Height of the dye in vat v, as one sees it: its picture stays where it is although a leaking vat runs dry. */
Pool.prototype.brim = function (v) { var d = GROUND.dye(this.court, v.x, v.z); return d ? Math.max(d[2], v.level) : v.level; };

/** Height of the floor, of the snow that lies on it or of the water under a point, -1000 where there is none. */
Pool.prototype.ground = function (x, y, z) {
  var w = this.world, g, q, v, t, i;
  this.over = null;
  if (!w) return -1000;
  g = w.support ? w.support(x, z, 0.01, y + 0.06) : (w.groundY ? w.groundY(x, z, y + 0.06) : -1000);
  if (!(g > -1000)) g = -1000;
  if (this.vats && (v = this.vat(x, z)) && ((q = this.brim(v)) > g || w.supI === v.i) && q < y + 0.12) { this.over = this.pot; return (this.pot.y = q); }
  t = GROUND.thing(this.court, x, z, y);
  for (i = 0; i < 4 && g > -900; i++) {                                               // snow on the floor, a planter that is not filled to the brim
    if ((q = GROUND.depth(this.court, x, z, g)) > -0.5) { g += q; break; }
    g = w.support ? w.support(x, z, 0.01, g - 0.05) : -1000;                          // a rock that is narrower than its solid: on to what is below
  }
  if (t && t[4] > y + 0.06 && (q = GROUND.depth(this.court, x, z, t[4])) > -0.5 && t[4] + q < y + 0.06) g = t[4] + q;       // already below the top of its solid
  q = w.waterAt ? w.waterAt(x, z) : null;
  if (q && q.y > g && q.y < y + 0.12) { this.over = q; return q.y; }
  return g;
};

/** The body that matters least: nearly over, of an unimportant kind, and never one whose sudden end the eye would notice. */
Pool.prototype._least = function (prio) {
  var j, i, v, best = -1, bv = 1e9;
  for (j = this.frame % 3; j < this.n; j += 3) {
    i = this.live[j];
    v = LIST[this.kind[i]].prio + 1.6 * (1 - this.t[i] / this.life[i]) + Math.min(9, this.seen[i] * 2000);
    if (v < bv) { bv = v; best = j; }
  }
  return bv < prio + 1.2 ? best : -1;
};

Pool.prototype._drop = function (j) {
  var L = this.live, i = L[j];
  this.n--;
  L[j] = L[this.n]; L[this.n] = i;
};

Pool.prototype.add = function (kind, x, y, z, vx, vy, vz, life, s0, s1) {
  var k = LIST[kind], i, j;
  if (!(life > 0) || !(x - x + y - y + z - z + vx - vx + vy - vy + vz - vz === 0)) return MAX;        // not a number, or endless
  if (this.n >= this.cap) {
    j = this._least(k.prio);
    if (j < 0) { this.lost++; return MAX; }
    this._drop(j);
  }
  i = this.live[this.n++];
  this.kind[i] = kind; this.flag[i] = 0;
  this.pic[i] = k.film || k.flap ? k.pics[0] : k.pics[(Math.random() * k.pics.length) | 0];
  this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
  this.t[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1 === undefined ? s0 : s1;
  this.seed[i] = Math.random();
  this.rot[i] = k.flap || k.face === FLY || k.face === STAND || k.face === POINT ? 0 : Math.random() * TAU;
  this.yaw[i] = Math.random() * TAU;
  this.spin[i] = (Math.random() - 0.5) * 2 * k.spin * (k.soft ? 1 : 0.5 + Math.random());
  this.cr[i] = this.cg[i] = this.cb[i] = this.ca[i] = 1;
  this.sun[i] = -1; this.slot[i] = 0; this.heat[i] = 1; this.seen[i] = 0;
  this.nx[i] = 0; this.ny[i] = 1; this.nz[i] = 0; this.pd[i] = 1e4;
  this.ax[i] = 0; this.ay[i] = 1; this.az[i] = 0;
  this.floor[i] = -1000;
  if (k.hop >= 0 || k.near) {
    this.floor[i] = this.ground(x, y, z);
    if (this.over) this.flag[i] = WET;
    if (k.near) this.pd[i] = y - this.floor[i];
  }
  return i;
};

Pool.prototype.tint = function (i, r, g, b, a) { this.cr[i] = r; this.cg[i] = g; this.cb[i] = b; if (a !== undefined) this.ca[i] = a; };
Pool.prototype.plane = function (i, nx, ny, nz, d) { this.nx[i] = nx; this.ny[i] = ny; this.nz[i] = nz; this.pd[i] = d; this.flag[i] |= PLANE; };
Pool.prototype.aim = function (i, x, y, z, base) { this.ax[i] = x; this.ay[i] = y; this.az[i] = z; if (base) this.flag[i] |= BASE; };
Pool.prototype.own = function (i) { this.flag[i] |= OWN; };

/* ----------------------------------------------------------------- motion */

Pool.prototype.update = function (dt) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.12);
  var steps = Math.ceil(dt / 0.035), h = dt / steps, s;
  for (s = 0; s < steps; s++) this._step(h);
};

Pool.prototype._step = function (dt) {
  var L = this.live, j, i, k, f, t, u, v, wx, wy, wz, rx, ry, rz, X, Y, Z, y0, w, T = this.time += dt, q, g, m = 0;
  this.frame++;
  // gusts wander over the court
  g = 0.75 + 0.35 * Math.sin(T * 0.61) * Math.sin(T * 0.23 + 1.3);
  this.gx = this.windX * g; this.gz = this.windZ * g;
  for (j = this.n - 1; j >= 0; j--) {
    i = L[j];
    t = this.t[i] += dt;
    if (t >= this.life[i]) { this._drop(j); continue; }
    k = LIST[this.kind[i]]; f = this.flag[i];
    if (f & REST) continue;
    if (f & FLOAT) {                                       // petals and paper ride on the stream
      this.px[i] += this.vx[i] * dt; this.pz[i] += this.vz[i] * dt;
      if (((i + this.frame) & 15) === 0) { this.ground(this.px[i], this.py[i], this.pz[i]); if (!this.over) this.flag[i] = f | REST; }
      continue;
    }
    X = this.px[i]; Y = this.py[i]; Z = this.pz[i];
    if (k.orbit) {                                         // paper that spirals in on the axis aim() gave it
      u = t / this.life[i]; q = (4 + 9 * u) * dt; v = Math.max(0, 1 - 2.2 * u * u * dt / (this.life[i] * Math.max(0.05, 1 - u * u * 0.95)));
      rx = (X - this.ax[i]) * v; rz = (Z - this.az[i]) * v; w = Math.sin(q); q = Math.cos(q);
      this.px[i] = this.ax[i] + rx * q - rz * w; this.pz[i] = this.az[i] + rx * w + rz * q;
      this.py[i] = Y + (this.ay[i] - Y) * Math.min(1, 3 * dt);
      this.rot[i] += this.spin[i] * dt;
      continue;
    }
    q = k.wind * Math.min(1, 0.25 + t * 0.8);               // behind a corner, close to a wall: it takes a while until the wind has it
    wx = this.gx * q; wy = 0; wz = this.gz * q;
    if (k.turb) {
      // divergence-free eddies about a metre wide: the curl of a few sines
      q = this.seed[i] * 0.7; rx = X * 2.1 + T * 0.5; ry = Y * 2.3 - T * 0.8 + q; rz = Z * 1.9 + T * 0.3;
      u = Math.cos(ry); v = Math.sin(rz); w = Math.sin(rx); q = Math.cos(rz);
      wx += k.turb * (u * v * 1.2 - w * 0.5 * q);
      wy += k.turb * (w * q * 0.9 + Math.sin(ry * 1.7) * 0.25);
      wz += k.turb * (Math.cos(rx) * u * 1.1 - v * 0.5 * w);
    }
    if (f & PLANE && k.near && this.pd[i] < this.s1[i] * 0.55) {      // a cloud at a wall flows along it
      u = this.nx[i]; v = this.ny[i]; w = this.nz[i]; q = wx * u + wy * v + wz * w;
      if (q < 0) { wx -= q * u; wy -= q * v; wz -= q * w; }
      q = this.vx[i] * u + this.vy[i] * v + this.vz[i] * w;
      if (q < 0) { this.vx[i] -= q * u; this.vy[i] -= q * v; this.vz[i] -= q * w; }
    }
    rx = this.vx[i] - wx; ry = this.vy[i] - wy; rz = this.vz[i] - wz;
    if (k.flutter) {                                       // thin sheets glide from side to side
      u = T * (3.1 + this.seed[i] * 2.2) + this.yaw[i]; v = k.flutter * 2.6 * dt;
      rx += Math.cos(u) * v * Math.cos(this.yaw[i]); rz += Math.cos(u) * v * Math.sin(this.yaw[i]); ry += Math.abs(Math.cos(u)) * v * 0.6;
    }
    ry -= G * (k.g < 0 ? k.g * (1 - 0.6 * t / this.life[i]) : k.g) * dt;
    u = 1;
    if (k.late) { u = t * k.late * this.heat[i]; u = Math.min(1, f & PACKED ? 0.01 + u * u * u : 0.04 + u); }
    u = k.d1 + (k.d2 ? k.d2 * Math.sqrt(rx * rx + ry * ry + rz * rz) * u : 0);
    u = 1 / (1 + u * dt);
    this.vx[i] = wx + rx * u; this.vy[i] = wy + ry * u; this.vz[i] = wz + rz * u;
    this.px[i] = X += this.vx[i] * dt; this.py[i] = Y += this.vy[i] * dt; this.pz[i] = Z += this.vz[i] * dt;
    this.rot[i] += this.spin[i] * dt;
    if (!(f & PLANE)) this.pd[i] += this.vy[i] * dt;
    else {
      this.pd[i] += (this.vx[i] * this.nx[i] + this.vy[i] * this.ny[i] + this.vz[i] * this.nz[i]) * dt;
      if (this.pd[i] < 0 && k.hop >= 0) { this._wall(i, k); X = this.px[i]; Y = this.py[i]; Z = this.pz[i]; }
    }
    if (k.near && !k.film) { m++; if (((i + this.frame) & this.lazy) === 0) this._feel(i, k); }
    else if ((k.wind || k.hop >= 0) && (((i + this.frame) & 7) === 0 || t <= dt * 1.01)) this._ahead(i, 10 * dt);
    if (k.hop < 0) continue;
    y0 = k.face === FACE ? this.s0[i] * 0.55 : 0.004;       // round bodies stand on their rim
    // it may have left the step it started on; seen from where it was before this step, or fast ones would slip through
    if (((i + this.frame) & 7) === 0 || Y <= this.floor[i] + y0) this._under(i, X, Y - this.vy[i] * dt + 0.02, Z);
    if (Y <= this.floor[i] + y0) this._land(i, k, this.floor[i] + y0);
  }
  this.lazy = m > 150 ? 31 : (m > 60 ? 15 : 7);
};

/**
 * A cloud feels for walls every few steps (never more than about ten clouds in one step): one that is in its way becomes its plane, which it cannot pass and
 * where it thins out; a plane whose wall has come to an end draws back. The floor below may have a step.
 */
Pool.prototype._feel = function (i, k) {
  var w = this.world, u = Math.max(0, this.t[i]) / this.life[i], s = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - Math.pow(1 - u, k.ease)), x = this.px[i], y = this.py[i], z = this.pz[i], f = this.flag[i], vx, vz, v, d, c;
  if (!w || !w.raycast || s < 0.06) return;
  if (y - this.floor[i] < s * 1.4) {
    d = this.ground(x, y, z);
    if (d > -900) { d = this.floor[i] < -900 ? d : Math.max(-0.06, Math.min(0.06, d - this.floor[i])) + this.floor[i]; if (!(f & PLANE)) this.pd[i] = y - d; this.floor[i] = d; }
  }
  y = Math.max(y, this.floor[i] + 0.05);                    // the middle of a cloud may have sunk into the floor, walls end there
  if (f & PLANE && this.ny[i] < 0.7 && this.pd[i] < s * 1.5) {
    vx = this.nx[i]; v = this.ny[i]; vz = this.nz[i]; d = Math.max(0, 0.04 - this.pd[i]);
    if (w.raycast(x + vx * d, y + v * d, z + vz * d, -vx, -v, -vz, Math.max(this.pd[i], 0) + d + 0.1) < 0) {
      this.pd[i] += 0.12;
      if (this.pd[i] > s * 1.4) { this.flag[i] &= ~PLANE; this.nx[i] = this.nz[i] = 0; this.ny[i] = 1; this.pd[i] = this.py[i] - this.floor[i]; }
    }
  }
  vx = this.vx[i]; vz = this.vz[i]; v = Math.sqrt(vx * vx + vz * vz);
  if (v < 0.03) return;
  vx /= v; vz /= v;
  d = w.raycast(x, y, z, vx, 0, vz, s + v * 0.25);
  if (d < 0) return;
  c = -(vx * w.hitN[0] + vz * w.hitN[2]) * d;
  if (!(this.flag[i] & PLANE) || c < this.pd[i] - 0.02) this.plane(i, w.hitN[0], w.hitN[1], w.hitN[2], c);
};

/** Paper, chips, embers: is there a wall where they will be t seconds from now? Asked at the start and every eighth step. */
Pool.prototype._ahead = function (i, t) {
  var w = this.world, x = this.vx[i], y = this.vy[i], z = this.vz[i], v = Math.sqrt(x * x + y * y + z * z), d;
  if (!w || !w.raycast || v < 0.05) return;
  x /= v; y /= v; z /= v;
  d = w.raycast(this.px[i], this.py[i], this.pz[i], x, y, z, v * t + 0.03);
  if (d < 0 || w.hitN[1] > 0.7) return;
  d *= -(x * w.hitN[0] + y * w.hitN[1] + z * w.hitN[2]);
  if (!(this.flag[i] & PLANE) || d < this.pd[i]) this.plane(i, w.hitN[0], w.hitN[1], w.hitN[2], d);
};

/** Body i is behind the plane it was told about: it bounces off the wall there or slides down it. Where the wall has an end it flies on. */
Pool.prototype._wall = function (i, k) {
  var w = this.world, nx = this.nx[i], ny = this.ny[i], nz = this.nz[i], q = 0.05 - this.pd[i], v;
  if (!w || !w.raycast || ny > 0.7 || w.raycast(this.px[i] + nx * q, Math.max(this.py[i], this.floor[i] + 0.03) + ny * q, this.pz[i] + nz * q, -nx, -ny, -nz, q + 0.03) < 0) { this.flag[i] &= ~PLANE; return; }
  if (k.wet) { this.t[i] = this.life[i]; return; }
  q -= 0.046; this.px[i] += nx * q; this.py[i] += ny * q; this.pz[i] += nz * q; this.pd[i] = 0.004;
  v = (this.vx[i] * nx + this.vy[i] * ny + this.vz[i] * nz) * (1 + k.hop * (0.6 + 0.6 * Math.random()));
  this.vx[i] = (this.vx[i] - v * nx) * 0.75; this.vy[i] = (this.vy[i] - v * ny) * 0.75; this.vz[i] = (this.vz[i] - v * nz) * 0.75;
  this.spin[i] *= -0.6;
};

Pool.prototype._under = function (i, x, y, z) {
  this.floor[i] = this.ground(x, y, z);
  if (this.over) this.flag[i] |= WET; else this.flag[i] &= ~WET;
};

/** Body i of kind k reached the floor or the water at height y. */
Pool.prototype._land = function (i, k, y) {
  var v = -this.vy[i], w = this.over, x = this.px[i], z = this.pz[i], s = this.s0[i];
  if (w && (k.k === S.THIN || k.metal)) {                   // petals and paper ride on the stream
    this.py[i] = w.y + 0.006;
    this.vx[i] = w.flow ? w.flow[0] || 0 : 0; this.vz[i] = w.flow ? w.flow[1] || 0 : 0; this.vy[i] = 0;
    this.flag[i] |= FLOAT;
    return;
  }
  if (w || k.wet) {
    if (w) { if (this.onWater && s > 0.006) this.onWater(x, w.y, z, s); }
    else if (this.onDrop && s > 0.008 && v > 1.5) this.onDrop(x, this.floor[i], z, s, i);
    this.t[i] = this.life[i];                               // gone
    return;
  }
  this.py[i] = y;
  if (k.hop > 0 && v > 0.9) {
    this.vy[i] = v * k.hop * (0.7 + 0.6 * Math.random());
    // an uneven chip kicks off sideways
    this.vx[i] = this.vx[i] * k.rub + (Math.random() - 0.5) * v * 0.35;
    this.vz[i] = this.vz[i] * k.rub + (Math.random() - 0.5) * v * 0.35;
    this.spin[i] *= -0.6;
    return;
  }
  this.vx[i] = this.vy[i] = this.vz[i] = 0;
  this.flag[i] |= REST;
  if (k.face === TUMBLE) this.rot[i] = Math.PI / 2 + (Math.random() - 0.5) * 0.35;      // lies flat
};

/* ---------------------------------------------------------------- picture */

/** Colour of a glowing body at T kelvin (strongest channel 1) and, as fourth value, its brightness relative to 1900 K. */
var _hot = [1, 0, 0, 1];
function glowing(T) {
  var x = T / 1000;
  _hot[1] = Math.max(0.02, Math.min(1, 0.32 * x - 0.14)); _hot[2] = Math.max(0, Math.min(1, 0.19 * x - 0.25));
  _hot[3] = Math.pow(Math.max(T, 700) / 1900, 6);
  return _hot;
}

Pool.prototype.build = function (clear) {
  var Q = this.S, L = this.live, j, i, k, t, u, s, a, q, c, d, e, sun, layer, gain, r, g, b, pic, f0, fa, fb, g0, ga, gb, asp;
  var E = Q.eye, R = Q.right, U = Q.upv, D = Q.fwd, V = Q.v, x, y, z, ax, ay, az, bx, by, bz, wx, wy, wz, dist, n, fr = this.frame, keep, area = 0;
  // Clouds cost what they cover, one over the other. When they ask for more than the phone can paint, some of them stand back, always the same ones and gently.
  q = this.wanted > this.full ? this.full / this.wanted : 1;
  keep = this.keep += q < this.keep ? Math.max(q - this.keep, -0.12) : Math.min(q - this.keep, 0.015);
  for (j = 0; j < this.n; j++) {
    i = L[j]; k = LIST[this.kind[i]]; this.seen[i] = 0;
    x = this.px[i]; y = this.py[i]; z = this.pz[i];
    wx = x - E[0]; wy = y - E[1]; wz = z - E[2];
    t = this.t[i]; u = t / this.life[i];
    s = this.s0[i];
    if (this.s1[i] !== s) { q = k.ease === 1 ? u : 1 - Math.pow(1 - u, k.ease); s += (this.s1[i] - s) * q; }
    if (wx * D[0] + wy * D[1] + wz * D[2] < -s * 3 - 0.1) continue;
    // ---- opacity over the life ----
    a = this.ca[i];
    if (k.inn && t < k.inn) a *= t / k.inn;
    if (u > k.out) { q = 1 - (u - k.out) / (1 - k.out); a *= k.soft ? q * Math.sqrt(q) : q; }
    if (k.thin) { q = this.s0[i] / s; a *= 1 - k.thin * (1 - q); }
    if (k.soft) {
      dist = Math.sqrt(wx * wx + wy * wy + wz * wz) + 1e-4;
      q = s / dist;                                          // a cloud that would fill the picture gives way: one has to see the rival, and the phone has to draw it
      if (q > 0.5) a *= q < 1.1 ? (1.1 - q) / 0.6 : 0;
      if (a >= 0.004) {
        q = wx * D[0] + wy * D[1] + wz * D[2];
        if (q > 0.1 && Math.abs(wx * R[0] + wy * R[1] + wz * R[2]) - s < q * Q.tx && Math.abs(wx * U[0] + wy * U[1] + wz * U[2]) - s < q * Q.ty) area += Math.min(1, s * s / (q * q * Q.tx * Q.ty));
        q = (keep * 1.143 - this.seed[i]) * 7;
        if (q < 1) a *= q > 0 ? q : 0;
      }
      if (clear && this.flag[i] & OWN) {                    // the player's own smoke stays out of the line of sight
        q = 1 - (wx * D[0] + wy * D[1] + wz * D[2]) / dist; // 1 - cos of the angle to the crosshair
        a *= q > 0.04 ? 1 : 0.25 + 0.75 * q / 0.04;
      }
    } else if (k.bit) {                                      // two eyes see past a scrap that flies close before them, one camera does not
      q = s / Math.sqrt(wx * wx + wy * wy + wz * wz + 1e-6);
      if (q > 0.05) a *= q < 0.12 ? (0.12 - q) / 0.07 : 0;
    }
    if (a < 0.004) continue;
    if (s > 0.08) this.seen[i] = a * s * s / (wx * wx + wy * wy + wz * wz + 0.1);
    // ---- light ----
    gain = k.gain; r = this.cr[i]; g = this.cg[i]; b = this.cb[i]; layer = k.glow ? S.GLOW : S.LIT; sun = 1;
    if (!k.lit) {
      sun = k.hide;
      gain = this.heat[i];
      if (k.k === S.FIRE) { g *= 1 - 0.34 * u; b *= 1 - 0.62 * u; gain *= 1 - 0.45 * u; }                     // it cools: yellow, orange, red
      if (k.hot) { c = glowing(k.hot * (1 - 0.42 * u)); r *= c[0]; g *= c[1]; b *= c[2]; gain *= 2.4 * c[3]; }
      if (k.wink) gain *= 0.65 + 0.35 * Math.sin(t * (17 + 9 * this.seed[i]) + this.yaw[i]);
      if (k.k === S.LENS) { sun = 0.6; gain *= Q.dim; }
    } else {
      sun = this.sun[i];
      if (sun < 0) sun = this.sun[i] = Q.sun(x, y, z);
      else if (((i + fr) & 7) === 0 && t > 0.4 && !(this.flag[i] & REST)) sun = this.sun[i] = sun + (Q.sun(x, y, z) - sun) * 0.35;
    }
    // ---- attitude ----
    pic = this.pic[i]; f0 = 9; fa = fb = 0;
    if (k.film) pic = k.pics[Math.min(k.pics.length - 1, (u * k.pics.length) | 0)];
    if (k.flap) { q = (t * k.flap * (0.8 + 0.4 * this.seed[i]) + this.seed[i] * 6) % 10; pic = k.pics[(q < 5 ? q : 10 - q) | 0]; }
    asp = Q.aspect[pic];
    switch (k.face) {
      case FLY: case POINT: case STICK:
        if (k.face === FLY) { ax = this.vx[i]; ay = this.vy[i]; az = this.vz[i]; }
        else if (k.face === POINT) { ax = this.ax[i]; ay = this.ay[i]; az = this.az[i]; }
        else if (this.flag[i] & REST) { ax = Math.cos(this.yaw[i]); ay = 0.06; az = Math.sin(this.yaw[i]); }
        else { q = Math.sin(this.rot[i]); ax = Math.cos(this.rot[i]) * Math.cos(this.yaw[i]); ay = q; az = Math.cos(this.rot[i]) * Math.sin(this.yaw[i]); }
        d = Math.sqrt(ax * ax + ay * ay + az * az);
        if (d < 1e-4) { ax = 0; ay = 1; az = 0; e = 0; } else { ax /= d; ay /= d; az /= d; e = d; }
        // across the direction, square to the line of sight
        bx = ay * wz - az * wy; by = az * wx - ax * wz; bz = ax * wy - ay * wx;
        q = Math.sqrt(bx * bx + by * by + bz * bz);
        if (q < 1e-5) { bx = R[0]; by = R[1]; bz = R[2]; } else { bx /= q; by /= q; bz /= q; }
        if (k.face === STICK) { bx = -bx * s / asp; by = -by * s / asp; bz = -bz * s / asp; ax *= s; ay *= s; az *= s; }
        else if (k.face === FLY) {
          q = s + (k.lit ? Math.min(e * k.stretch, s * 1.6) : e * k.stretch);
          if (!k.lit) { ax *= q; ay *= q; az *= q; bx *= -s; by *= -s; bz *= -s; x -= ax * 0.8; y -= ay * 0.8; z -= az * 0.8; }
          else { wx = ax; wy = ay; wz = az; ax = bx * s; ay = by * s; az = bz * s; bx = wx * q; by = wy * q; bz = wz * q; }
        } else if (this.pic[i] === Q.pics.trail) {           // drawn with its length along the picture's width
          e = this.rot[i]; ax *= e; ay *= e; az *= e; bx *= -s; by *= -s; bz *= -s;
        } else {                                             // picture up = direction, centre half a length ahead
          wx = ax; wy = ay; wz = az; q = s / asp;
          ax = bx * s; ay = by * s; az = bz * s; bx = wx * q; by = wy * q; bz = wz * q;
          if (this.flag[i] & BASE) { x += bx * 0.92; y += by * 0.92; z += bz * 0.92; }
        }
        break;
      case TUMBLE:
        if (this.flag[i] & (REST | FLOAT)) q = this.flag[i] & FLOAT ? Math.PI / 2 + 0.08 * Math.sin(t * 2 + this.yaw[i]) : this.rot[i]; else q = this.rot[i];
        c = Math.cos(q); d = Math.sin(q); q = this.yaw[i]; wx = Math.cos(q); wz = Math.sin(q);
        q = this.seed[i] * TAU + (this.flag[i] & REST ? 0 : t * this.spin[i] * 0.35); e = Math.cos(q); q = Math.sin(q);
        ax = (e * wx + q * d * wz) * s; ay = q * c * s; az = (-e * wz + q * d * wx) * s;
        bx = (-q * wx + e * d * wz) * s; by = e * c * s; bz = (q * wz + e * d * wx) * s;
        if (k.metal) {                                       // beaten gold: dull at most angles, a mirror at some
          q = (ay * bz - az * by) * (D[0] - 0.3) + (az * bx - ax * bz) * (D[1] - 0.7) + (ax * by - ay * bx) * (D[2] - 0.2);
          q = Math.abs(q) / (s * s * 1.6); q *= q; gain = 1.5 + 6 * q * q * q;
        }
        break;
      case FLAT:
        // two directions across the normal
        wx = this.ax[i]; wy = this.ay[i]; wz = this.az[i]; c = Math.cos(this.rot[i]); d = Math.sin(this.rot[i]);
        if (Math.abs(wy) > 0.9) { ax = c; ay = 0; az = d; } else { q = 1 / Math.sqrt(wx * wx + wz * wz); ax = wz * q * c; ay = d; az = -wx * q * c; }
        bx = wy * az - wz * ay; by = wz * ax - wx * az; bz = wx * ay - wy * ax;
        ax *= s; ay *= s; az *= s; bx *= -s; by *= -s; bz *= -s;
        break;
      case STAND:
        q = Math.sqrt(wx * wx + wz * wz) || 1;
        ax = -wz / q * s; ay = 0; az = wx / q * s; bx = 0; by = s; bz = 0;
        y += s * 0.93;
        break;
      default:
        c = Math.cos(this.rot[i]) * s; d = Math.sin(this.rot[i]) * s;
        if (k.flap && this.vx[i] * R[0] + this.vz[i] * R[2] > 0) { ax = -R[0] * s; ay = -R[1] * s; az = -R[2] * s; bx = U[0] * s; by = U[1] * s; bz = U[2] * s; }     // beak ahead
        else { ax = R[0] * c + U[0] * d; ay = R[1] * c + U[1] * d; az = R[2] * c + U[2] * d; bx = U[0] * c - R[0] * d; by = U[1] * c - R[1] * d; bz = U[2] * c - R[2] * d; }
    }
    g0 = 8; ga = gb = 0;
    if (k.near) {                                            // it thins out towards the wall or floor it touches, instead of being cut by it
      q = 1 / (k.near * s); c = this.nx[i]; d = this.ny[i]; e = this.nz[i];
      f0 = (this.pd[i] + (x - this.px[i]) * c + (y - this.py[i]) * d + (z - this.pz[i]) * e) * q + 0.08;
      if (f0 < 6) { fa = (c * ax + d * ay + e * az) * q; fb = (c * bx + d * by + e * bz) * q; } else f0 = 9;
      if (this.flag[i] & PLANE && d < 0.7) {                 // in front of a wall there is still the floor
        g0 = (y - this.floor[i]) * q + 0.08;
        if (g0 < 6) { ga = ay * q; gb = by * q; } else g0 = 8;
      }
    }
    V[18] = g0; V[19] = ga; V[20] = gb;
    V[0] = x; V[1] = y; V[2] = z;
    n = k.lit ? (this.slot[i] = Q.slot(this.slot[i])) : 0;
    V[3] = ax; V[4] = ay; V[5] = az; V[6] = bx; V[7] = by; V[8] = bz; V[9] = f0; V[10] = fa; V[11] = fb;
    V[12] = r; V[13] = g; V[14] = b; V[15] = a; V[16] = gain; V[17] = sun;
    Q.add(layer, pic, k.k, n);
  }
  V[18] = 8; V[19] = V[20] = 0;
  this.wanted = area;
};

Pool.REST = REST; Pool.FLOAT = FLOAT; Pool.OWN = OWN; Pool.PLANE = PLANE; Pool.BASE = BASE; Pool.PACKED = PACKED;
Pool.glowing = glowing;
module.exports = Pool;
