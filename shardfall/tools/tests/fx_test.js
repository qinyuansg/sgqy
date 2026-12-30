'use strict';
/**
 * The effects in plain Node: no screen, no packages.
 *   node tools/tests/fx_test.js [folder of the game code]
 *
 * A small court of a few boxes, a pool and a hanging bell, and a renderer that only counts and checks what it is given.
 */
var fs = require('fs'), path = require('path'), Module = require('module');
var DIR = path.resolve((require.main === module && process.argv[2]) || path.join(__dirname, '..', '..', 'minigame', 'js'));
var SURF = 'stone sandstone wood bronze ceramic plaster snow cloth water paper leaf sand air'.split(' ');
var GUNS = 'pulsar hornet breaker tricore farsight comet sidekick zip verdict'.split(' ');
var COURTS = ['court', 'foundry', 'hollow', 'sunken'];
var DT = 1 / 60;

/* ------------------------------------------------------------- stand-ins */

var pictures = true, models = {}, drawn = { model: 0, grey: 0, mesh: 0 };
function stub(name, exp) {
  var f = path.join(DIR, name + '.js'), m = new Module(f, null);
  m.filename = f; m.loaded = true; m.exports = exp;
  require.cache[f] = m;
}
stub('loader', { tex: function (p) { return pictures ? { path: p } : null; } });
stub('assets', { MODEL: { frag: 'Firecracker', stun: 'SoulBell' }, model: function (n) { return models[n] || null; } });
stub('greybox', { put: function () { drawn.grey++; } });
/** What lies on the floor of the test court: nothing, or what a test puts there. The real table is tested on its own. */
var TABLE = require(path.join(DIR, 'fx_ground.js')), cover = null, asked = '';
stub('fx_ground', { LOW: -0.6, HIGH: 1.21, at: function (c, x, z, y) { return cover ? cover.at(x, z, y) : ''; }, depth: function (c, x, z, y) { return cover ? cover.depth(x, z, y) : 0; },
  thing: function (c, x, z, y) { return cover && cover.thing ? cover.thing(x, z, y) : null; }, sun: function (c, x, y, z) { return cover && cover.sun ? cover.sun(x, y, z) : -1; }, dye: function (c, x, z) { return cover && cover.dye ? cover.dye(x, z) : null; },
  side: function (c, w, i) { return cover && cover.side ? cover.side(c, w, i) : null; }, face: TABLE.face, stuff: TABLE.stuff, meet: TABLE.meet, ready: function (c) { asked = c; } });
var FX = require(path.join(DIR, 'fx.js')), Pool = require(path.join(DIR, 'fx_pool.js')), Sprites = require(path.join(DIR, 'sprites.js')), Decals = require(path.join(DIR, 'decals.js'));
var ATLAS = require(path.join(DIR, 'fx_atlas.js')), K = new Pool(new Sprites()).K;

/** Boxes: [x0, y0, z0, x1, y1, z1, surface, role]; upright() makes a column out of one. */
function World(name, boxes) {
  var n = boxes.length, self = this;
  this.name = name; this.n = n; this.role = []; this.surf = []; this.r = new Float32Array(n); this.cx = new Float32Array(n); this.cz = new Float32Array(n);
  ['x0', 'y0', 'z0', 'x1', 'y1', 'z1'].forEach(function (k, i) { self[k] = new Float32Array(boxes.map(function (b) { return b[i]; })); });
  boxes.forEach(function (b) { self.surf.push(b[6]); self.role.push(b[7] || 'wall'); });
  this.hitN = [0, 1, 0]; this.hitI = -1; this.supI = -1; this.rays = 0;
  this.o = [0, 0, 0]; this.d = [0, 0, 0]; this.lo = [this.x0, this.y0, this.z0]; this.hi = [this.x1, this.y1, this.z1];    // like the real one it makes no garbage
  this.pool = { x0: 6, z0: -3, x1: 10, z1: 3, y: -0.1, flow: [0.2, 0] };
}
World.prototype.upright = function (i, x, z, r, y0, y1, surf, role) {
  this.x0[i] = x - r; this.x1[i] = x + r; this.z0[i] = z - r; this.z1[i] = z + r; this.y0[i] = y0; this.y1[i] = y1; this.r[i] = r; this.cx[i] = x; this.cz[i] = z; this.surf[i] = surf; this.role[i] = role;
};
World.prototype.raycast = function (ox, oy, oz, dx, dy, dz, max) {
  var o = this.o, d = this.d, best = max, hit = -1, i, a, t0, t1, s, p, q, ax, sg, lo, hi, L = this.lo, H = this.hi;
  this.rays++; o[0] = ox; o[1] = oy; o[2] = oz; d[0] = dx; d[1] = dy; d[2] = dz;
  for (i = 0; i < this.n; i++) {
    t0 = 0; t1 = best; ax = -1; sg = 0;
    for (a = 0; a < 3 && t0 <= t1; a++) {
      lo = L[a][i]; hi = H[a][i];
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) t0 = 1e9; continue; }
      p = (lo - o[a]) / d[a]; q = (hi - o[a]) / d[a]; s = -1; if (p > q) { s = p; p = q; q = s; s = 1; }
      if (p > t0) { t0 = p; ax = a; sg = s; }
      if (q < t1) t1 = q;
    }
    if (this.r[i] > 0 && t0 <= t1) {
      p = ox - this.cx[i]; q = oz - this.cz[i]; a = dx * dx + dz * dz; lo = p * dx + q * dz; hi = lo * lo - a * (p * p + q * q - this.r[i] * this.r[i]); s = hi > 0 && a > 0 ? (-lo - Math.sqrt(hi)) / a : -1;
      if (s < 0 || s < t0 - 1e-6 || s > t1 || s >= best) continue;
      best = s; hit = i; this.hitN[0] = (p + dx * s) / this.r[i]; this.hitN[1] = 0; this.hitN[2] = (q + dz * s) / this.r[i]; continue;
    }
    if (t0 <= t1 && t0 < best && ax >= 0) { best = t0; hit = i; this.hitN[0] = this.hitN[1] = this.hitN[2] = 0; this.hitN[ax] = sg; }
  }
  this.hitI = hit;
  return hit < 0 ? -1 : best;
};
World.prototype.support = function (x, z, r, lim) {
  var i, y = -1000; this.supI = -1;
  for (i = 0; i < this.n; i++) if (x + r > this.x0[i] && x - r < this.x1[i] && z + r > this.z0[i] && z - r < this.z1[i] && this.y1[i] <= lim && this.y1[i] > y) { y = this.y1[i]; this.supI = i; }
  return y;
};
World.prototype.waterAt = function (x, z) { var p = this.pool; return x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 ? p : null; };

/** Floor of two boxes side by side, a wall, a step, a bed of a pool below the floor, a wheel. */
function court(name) {
  return new World(name || 'court', [
    [-16, -1, -18, 0, 0, 18, 'stone', 'floor'], [0, -1, -18, 6, 0, 18, 'wood', 'floor'], [10, -1, -18, 16, 0, 18, 'stone', 'floor'], [6, -1, 3, 10, 0, 18, 'stone', 'floor'], [6, -1, -18, 10, 0, -3, 'stone', 'floor'],
    [6, -1.5, -3, 10, -0.8, 3, 'stone', 'floor'], [-4, 0, -6, 4, 3, -5.7, 'plaster', 'wall'], [2, 0, 2, 3, 0.5, 3, 'sandstone', 'step'], [-3, 0, 4, -2, 2.8, 5, 'snow', 'wall'], [-9, 0, 0, -8, 2, 1, 'bronze', 'wheel']
  ]);
}
function scene(name, world) {
  var emit = { court: [{ kind: 'snow', rate: 1 }, { kind: 'smoke', p: [0, 1.4, 0], rate: 1 }, { kind: 'dust', p: [3, 3, 1], rate: 1 }],
    foundry: [{ kind: 'dust', rate: 1 }, { kind: 'spray', p: [-3, 0.4, 0], r: 0.6, rate: 1 }, { kind: 'steam', p: [2, 1.3, 1], r: 0.8, rate: 1 }, { kind: 'drip', p: [1, 2, 0], r: 0.4, rate: 1 }],
    hollow: [{ kind: 'petals', rate: 1 }, { kind: 'fireflies', rate: 1 }, { kind: 'mist', rate: 1 }, { kind: 'mist', p: [1, 0, 1], r: 1, rate: 1 }] }[name];
  return { id: name, world: world, emit: emit, sunVis: function (x) { return x > 0 ? 1 : 0; },
    probe: function (o) { for (var i = 0; i < 18; i++) o[i] = 0.4; o[7] = 1; return o; },
    env: { sunDir: [0.6, 0.7, 0.387], sunCol: [3, 2.7, 2.2], exposure: 0.6, wind: [2.4, 1.2], fog: { col: [0.5, 0.6, 0.7], sunCol: [0.8, 0.7, 0.6], den: 0.01, h0: 0, hf: 0.05, max: 0.9 }, grade: { sat: 1, con: 1, tint: [1, 1, 1] } } };
}
function man(id, own) {
  return { id: id, team: own ? 'a' : 'b', isPlayer: !!own, courier: own ? 'ibis' : 'hart', x: own ? 0 : 1.5, y: 0, z: own ? 6 : -1, vx: 0, vy: 0, vz: 0, yaw: own ? 0 : Math.PI, eye: 1.62, speed: 0, alive: true, wade: 0, sliding: false, surf: 'stone', healLeft: 0, drinkT: 0, echo: null, view: null };
}
function hung(kind, x, y, z) { var m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; m[12] = x; m[13] = y; m[14] = z; return { kind: kind, mat: m, l: 1.2, r: 0.4, y0: 0.3 }; }
function game(name, tier) {
  var w = court(name), g = { fx: new FX(), r: null, m: null };
  g.m = { world: w, scene: scene(name, w), props: { list: [hung('bell', -6, 3, 0)], vats: [] }, actors: [man(0, true), man(1)], shots: { live: [], windX: 1.5, windZ: 0.7 }, settings: { motion: true } };
  g.m.player = g.m.actors[0];
  g.r = renderer(tier, g.m.scene); g.cam = camera(0, 1.6, 6, 0, 0);
  g.fx.attach(g.m);
  g.list = g.m.shots.live;
  g.frame = function (dt) {
    dt = dt === undefined ? DT : dt;
    g.fx.update(dt); g.fx.drawSolids(g.r); g.fx.drawProjectiles(g.r, g.list); g.fx.pushLights(g.r); g.fx.build(g.cam);
    g.r.lightCount = 0; g.r.info.draws = 0; g.r.info.tris = 0;
    g.r.run(g.fx);
  };
  g.run = function (t, dt) { for (var i = Math.round(t / (dt || DT)); i > 0; i--) g.frame(dt); };
  g.frame(); g.frame(); g.frame();                          // the renderer is known, shaders are made
  return g;
}
function camera(x, y, z, yaw, pitch) {
  var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), p = new Float32Array(16);
  p[0] = 0.9; p[5] = 1.6; p[10] = -1; p[11] = -1; p[14] = -0.1;
  return { pos: [x, y, z], fwd: [-sy * cp, sp, -cy * cp], right: [cy, 0, -sy], up: [sy * sp, cp, cy * sp], proj: p, viewProj: p };
}

/** Counts, and stops the test when a number the graphics card would choke on arrives. */
function renderer(tier, sc) {
  var gl = {}, r, state = { attribs: 0, div: 0, prog: null };
  function noop() {}
  ['createBuffer', 'createTexture'].forEach(function (n) { gl[n] = function () { return { n: n }; }; });
  'bindBuffer bufferData bufferSubData activeTexture bindTexture texImage2D texSubImage2D texParameteri uniform1i uniform4f uniformMatrix4fv vertexAttribPointer blendFuncSeparate blendFunc enable disable'.split(' ').forEach(function (n) { gl[n] = noop; });
  gl.uniform4fv = function (l, v) { for (var i = 0; i < v.length; i++) if (!(v[i] - v[i] === 0)) throw new Error('bad uniform ' + l + '[' + i + '] = ' + v[i]); };
  gl.useProgram = function (p) { state.prog = p; };
  gl.drawElements = noop;
  gl.getExtension = function (n) { return n === 'ANGLE_instanced_arrays' && r.instancing ? { vertexAttribDivisorANGLE: function (i, d) { state.div += d ? 1 : -1; }, drawElementsInstancedANGLE: noop } : null; };
  r = {
    gl: gl, tier: tier, highp: tier > 0, instancing: true, scene: sc, lights: [], lightCount: 0, quadIbo: {}, info: { draws: 0, tris: 0 }, state: state, vm: 0,
    _vp: new Float32Array(16), _vmVP: new Float32Array(16), _pg: null, _attribs: function (n) { state.attribs = n; },
    program: function (v, f, a) { return { p: { v: v, f: f, a: a }, u: new Proxy({}, { get: function (o, k) { return String(k); } }) }; },
    addLight: function (x, y, z, d, cr, cg, cb) { if (!(x + y + z + d + cr + cg + cb - (x + y + z + d + cr + cg + cb) === 0)) throw new Error('bad light'); this.lights[this.lightCount++] = { p: [x, y, z], r: d, c: [cr, cg, cb] }; },
    drawModel: function (m, mat) { drawn.model++; for (var i = 0; i < 16; i++) if (!(mat[i] - mat[i] === 0)) throw new Error('bad matrix'); },
    draw: function () { drawn.mesh++; },
    run: function (fx) {
      var own = r._pg = { p: { own: 1 } }; gl.useProgram(own.p); r._attribs(3);
      fx.draw(r);
      if (state.prog !== own.p || r._pg !== own || state.attribs !== 3 || state.div !== 0) throw new Error('the renderer does not get its state back');
      r.vm = r.info.draws; fx.drawVm(r); r.vm = r.info.draws - r.vm;
      if (state.prog !== own.p || r._pg !== own || state.attribs !== 3 || state.div !== 0) throw new Error('the renderer does not get its state back (weapon layer)');
    }
  };
  return r;
}

/* --------------------------------------------------------------- helpers */

var FLOATS = 'px py pz vx vy vz t life s0 s1 rot spin cr cg cb ca seed yaw sun nx ny nz pd ax ay az heat'.split(' ');
/** The first bad number anywhere, or ''. */
function bad(fx) {
  var P = fx.P, i, j, n, v, D = fx.D, S = fx.S;
  for (n = 0; n < P.n; n++) for (i = P.live[n], j = 0; j < FLOATS.length; j++) { v = P[FLOATS[j]][i]; if (!(v - v === 0)) return P.LIST[P.kind[i]].name + '.' + FLOATS[j] + ' = ' + v; }
  for (i = 0, n = S.constructor.WORDS; i < S.n; i++) for (j = 0; j < 12; j++) { v = S.F[i * n + j]; if (!(v - v === 0) || Math.abs(v) > 1e5) return 'sprite ' + i + ' word ' + j + ' = ' + v; }
  for (i = 0; i < D.top; i++) if (D.shown[i] > 0) for (n = 0; n < 12; n++) for (j = 0; j < 3; j++) { v = D.f[(i * Decals.BYTES + n * Decals.STRIDE) / 4 + j]; if (!(v - v === 0)) return 'mark ' + i; }
  for (i = 0; i < D.darts.length; i++) if (!(D.darts[i].x + D.darts[i].y + D.darts[i].z - (D.darts[i].x + D.darts[i].y + D.darts[i].z) === 0)) return 'dart ' + i;
  return '';
}
function count(fx, name) { var P = fx.P, n = 0, i; for (i = 0; i < P.n; i++) if (P.LIST[P.kind[P.live[i]]].name === name) n++; return n; }
function bodies(fx) { var o = {}, P = fx.P, i, n; for (i = 0; i < P.n; i++) { n = P.LIST[P.kind[P.live[i]]].name; o[n] = (o[n] || 0) + 1; } return o; }
function marks(fx) { var n = 0, i; for (i = 0; i < fx.D.top; i++) if (fx.D.shown[i] > 0) n++; return n; }
function r(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[(Math.random() * a.length) | 0]; }

/** One random event of the game somewhere in the court. */
function anything(g) {
  var f = g.fx, x = r(-14, 14), z = r(-14, 14), y = r(0, 3), a = r(-1, 1), b = r(-1, 1), c = r(-1, 1), q = (Math.random() * 20) | 0;
  if (q < 6) { f.surfaceHit(pick(SURF), x, q < 3 ? 0 : y, z, q < 3 ? 0 : 1, q < 3 ? 1 : 0, 0, a, -Math.abs(b), c, Math.pow(10, r(-1, 3.3))); if (q & 1) f.stick(pick(GUNS), x, y, z, a, b, c); }
  else if (q < 8) f.bodyHit(x, y, z, a, b, c, [0.3, 0.7, 1], q === 7);
  else if (q < 11) f.muzzle(pick(GUNS), x, y, z, a, b, c, q === 10);
  else if (q === 11) f.blast(pick(['cracker', 'rocket', 'slam']), x, y, z, r(1, 5));
  else if (q === 12) f.footstep(pick(SURF), x, 0, z, a * 3, Math.random() < 0.5 ? 0 : 1, r(0, 11));
  else if (q === 13) f.splash(r(6.5, 9.5), -0.1, r(-2, 2), r(0.03, 1));
  else if (q === 14) f.jet(-3, 1, -5.6, 0.4 * a, 0.1, 2, [0.8, 0.2, 0.1]);
  else if (q === 15) f.fold(x, y, z, a, c, 8);
  else if (q === 16) (Math.random() < 0.5 ? f.unfold : f.echo).call(f, x, 0, z, pick(['ibis', 'hart']));
  else if (q === 17) f.heal(x, 0, z);
  else if (q === 18) f.gold(x, y, z, 3);
  else f.celebrate(x, y, z, 26);
}

/* ----------------------------------------------------------------- tests */

module.exports = function (T) {
  T.test('pictures: every one a body or a mark asks for exists, none overlap, both pairs have the same size, 420 KB at most', function () {
    var f = path.join(DIR, '..', Sprites.DIR), all = 0, dim = {}, S = new Sprites();
    if (!fs.existsSync(f + 'fx_a.jpg')) { f = path.join(DIR, '..', 'sub', 'arms') + path.sep; }
    ['fx_a.jpg', 'fx_b.jpg', 'fx_c.jpg', 'fx_d.jpg'].forEach(function (n) {
      var b = fs.readFileSync(f + n), i = 2; all += b.length;
      while (b[i] === 0xff && !(b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
      dim[n] = b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5);
    });
    T.ok(dim['fx_a.jpg'] === dim['fx_b.jpg'] && dim['fx_c.jpg'] === dim['fx_d.jpg'], JSON.stringify(dim));
    T.less(all / 1024, 420, 'KB'); T.info(Math.round(all / 1024) + ' KB, ' + dim['fx_a.jpg'] + ' and ' + dim['fx_c.jpg']);
    new Pool(S).LIST.forEach(function (k) { k.pic.forEach(function (p) { T.ok(S.pics[p] !== undefined, k.name + ' wants ' + p); }); });
    [[ATLAS.sprites, 16, 16], [ATLAS.marks, 16, 8]].forEach(function (s) {
      var used = {}, n, c, x, y;
      for (n in s[0]) for (c = s[0][n], y = c[1]; y < c[1] + c[3]; y += 0.5) for (x = c[0]; x < c[0] + c[2]; x += 0.5) {
        T.ok(x + 0.5 <= s[1] && y + 0.5 <= s[2], n + ' leaves the sheet'); T.ok(!used[x + ',' + y], n + ' overlaps ' + used[x + ',' + y]); used[x + ',' + y] = n;
      }
    });
  });

  T.test('every surface answers every energy in every court; the answer grows with the energy', function () {
    var body = {}, few = [];
    COURTS.forEach(function (c) {
      var g = game(c, 1), f = g.fx;
      SURF.forEach(function (s) {
        var n = [0, 0], last;
        [0.05, 5, 45, 120, 5000].forEach(function (e, i) {
          for (var k = 0; k < 8; k++) {
            f.update(DT); f.P.clear(); f.D.clear();
            f.surfaceHit(s, -5, 0, 7, 0, 1, 0, 0.6, -0.8, 0, e); if (i === 1) n[0] += f.P.n; if (i === 3) n[1] += f.P.n;
          }
          last = bad(f); T.ok(!last, c + ' ' + s + ' ' + e + ' J: ' + last);
        });
        if (s === 'air') { T.ok(n[1] === 0, 'air answered'); return; }
        T.ok(n[1] > n[0] || s === 'air', c + ' ' + s + ': ' + n[0] / 8 + ' bodies at 5 J, ' + n[1] / 8 + ' at 120 J');
        if (n[1] / 8 < 5) few.push(c + ' ' + s + ' ' + n[1] / 8);
        if (c === 'court') body[s] = Math.round(n[1] / 8);
        f.P.clear(); f.D.clear(); f.surfaceHit(s, -5, 0, 7, 0, 1, 0, 0.6, -0.8, 0, 60);
        if (['stone', 'sandstone', 'wood', 'bronze', 'ceramic', 'plaster', 'snow', 'paper', 'sand'].indexOf(s) >= 0) T.ok(marks(f) === 1, c + ' ' + s + ' leaves ' + marks(f) + ' marks');
      });
    });
    T.ok(!few.length, 'hardly anything flies: ' + few.join(', ')); T.info(JSON.stringify(body));
  });

  T.test('the right things fly: sparks from metal, splinters from wood, no sparks from wood, snow, cloth or paper', function () {
    var g = game('court', 1), f = g.fx, i;
    function many(s, e, u) { var o = {}, k, b; for (i = 0; i < 20; i++) { f.update(DT); f.P.clear(); f.surfaceHit(s, -5, 0, 7, 0, 1, 0, u || 0.6, -0.8, 0, e); b = bodies(f); for (k in b) o[k] = (o[k] || 0) + b[k]; } return o; }
    T.ok(many('bronze', 60).spark > 60, 'bronze throws sparks'); T.ok(many('stone', 60).spark > 5 && many('stone', 60).chip > 60, 'stone: chips and a few sparks'); T.ok(many('wood', 60).splinter > 60, 'splinters');
    ['wood', 'snow', 'cloth', 'paper', 'leaf', 'sand', 'plaster', 'water'].forEach(function (s) { T.ok(!many(s, 60).spark, s + ' throws sparks'); });
    T.ok(many('snow', 60).clump > 60 && many('paper', 60).scrap > 60 && many('cloth', 60).fibre > 60 && many('water', 60).drop > 40 && many('ceramic', 120).shard > 60, 'typical bodies');
    f.P.clear(); for (i = 0; i < 40; i++) f.footstep('stone', -5, 0, 7, 0, i & 1, 7.2); T.ok(!count(f, 'spark'), 'boots strike no sparks');
  });

  T.test('flood of events: bodies, sprites, marks, darts and lights stay inside their limits on every tier', function () {
    [0, 1, 2].forEach(function (tier) {
      var g = game(COURTS[tier], tier), f = g.fx, top = FX.TIERS[tier], i, k, most = { n: 0, s: 0, m: 0, d: 0, l: 0, dr: 0, w: 0, fill: 0 }, e;
      for (i = 0; i < 360; i++) {
        for (k = 0; k < 12; k++) anything(g);
        g.frame();
        most.n = Math.max(most.n, f.P.n); most.s = Math.max(most.s, f.S.n); most.m = Math.max(most.m, marks(f)); most.d = Math.max(most.d, f.D.darts.length); most.l = Math.max(most.l, f.lts.length); most.dr = Math.max(most.dr, g.r.info.draws - g.r.vm); most.w = Math.max(most.w, f.later.length); most.fill = Math.max(most.fill, f.stats.fill);
        if (i % 40 === 0) { e = bad(f); T.ok(!e, 'tier ' + tier + ' frame ' + i + ': ' + e); }
      }
      T.less(most.n, top.cap, 'bodies, tier ' + tier); T.less(most.s, 1024, 'sprites'); T.less(most.m, 160, 'marks'); T.less(most.d, top.darts + 5, 'darts and those that are breaking off'); T.less(most.l, 12, 'lights'); T.less(most.dr, 5, 'draw calls'); T.less(most.w, 61, 'waiting');
      T.ok(f.P.live.length === f.P.max && unique(f.P.live), 'the list of free places is damaged');
      T.info('tier ' + tier + ': ' + most.n + ' bodies, ' + most.s + ' sprites, ' + most.m + ' marks, ' + most.dr + ' draws, ' + most.fill.toFixed(1) + ' screens');
      g.run(14); T.ok(f.P.n < 90 && f.D.darts.length <= top.darts, 'after 14 quiet seconds ' + f.P.n + ' bodies, ' + f.D.darts.length + ' darts');
    });
    function unique(L) { var s = {}, i; for (i = 0; i < L.length; i++) { if (s[L[i]]) return false; s[L[i]] = 1; } return true; }
  });

  T.test('nonsense is ignored: missing and infinite numbers, directions of length 0, unknown names', function () {
    var g = game('court', 1), f = g.fx, N = NaN, I = Infinity, e;
    [[N, 1, 1], [1, N, 1], [1, 1, N], [I, 1, 1], [1, -I, 1], [undefined, 0, 0]].forEach(function (p) {
      var x = p[0], y = p[1], z = p[2];
      SURF.forEach(function (s) { f.surfaceHit(s, x, y, z, 0, 1, 0, 0, -1, 0, 60); f.footstep(s, x, y, z, 0, 0, 5); });
      f.bodyHit(x, y, z, 0, 0, -1, [1, 0, 0], true); f.muzzle('verdict', x, y, z, 0, 0, -1, false); f.stick('pulsar', x, y, z, 0, 0, -1); f.light(x, y, z, 4, [1, 1, 1], 1, 0.3);
      ['cracker', 'rocket', 'slam'].forEach(function (k) { f.blast(k, x, y, z, 3); }); f.splash(x, y, z, 0.5); f.jet(x, y, z, 1, 0, 0, null); f.fold(x, y, z, 0, 0, 9); f.unfold(x, y, z, 'ibis'); f.echo(x, y, z, 'hart'); f.heal(x, y, z); f.gold(x, y, z, 4); f.celebrate(x, y, z, 20);
      f.sprite(x, y, z, 0.1, [1, 1, 1], 1); f.dust(x, y, z, 4); f.pulse(x, y, z, 1, [1, 1, 1], 8); f.motes(x, y, z, [1, 1, 1], 4, 1); f.beam(x, y, z, 1, 1, 1, [1, 1, 1], 0.1, 20, 0.2); f.spawn(x, y, z, 0, 0, 0, 1, 0.1, 0.1, 1, 1, 1, 1, 0, 0, 0);
      g.frame(); e = bad(f); T.ok(!e, 'place ' + p.join(',') + ': ' + e);
    });
    f.surfaceHit('stone', 0, 0, 7, 0, 0, 0, 0, 0, 0, 60); f.surfaceHit('stone', 0, 0, 7, N, 0, 0, N, 0, 0, 60); f.surfaceHit('stone', 0, 0, 7, 0, 1, 0, 0, -1, 0, -5); f.surfaceHit('stone', 0, 0, 7, 0, 1, 0, 0, -1, 0, N); f.surfaceHit('grass', 0, 0, 7, 0, 1, 0, 0, -1, 0, 9); f.surfaceHit(undefined, 0, 0, 7, 0, 1, 0, 0, -1, 0, 9);
    f.bodyHit(0, 1, 0, 0, 0, 0, null, true); f.bodyHit(0, 1, 0, N, 0, 0, undefined, false); f.muzzle('nothing', 0, 1, 0, 0, 0, 0, true); f.muzzle('comet', 0, 1, 0, N, 0, 0, true); f.stick('nothing', 0, 0, 7, 0, 0, 0); f.stick('pulsar', 0, 0, 7, N, 0, 0);
    f.blast('nothing', 0, 0, 7); f.blast('rocket', 0, 0, 7, N); f.footstep('stone', 0, 0, 7, N, 0, N); f.footstep('nothing', 0, 0, 7, 0, 0, 5); f.splash(8, -0.1, 0, N); f.fold(0, 1, 0); f.fold(0, 1, 0, N, N, N); f.gold(0, 1, 0); f.celebrate(0, 1, 0); f.unfold(0, 0, 0, 'nobody'); f.light(0, 0, 0, 3, [N, 1, 1], 1, 0.2); f.jet(0, 1, 0, 0, 0, 0, undefined);
    g.run(0.5); e = bad(f); T.ok(!e, 'directions and names: ' + e);
  });

  T.test('time: 0, backwards, not a number, a hanging frame of 5 s; nothing jumps, everything ends', function () {
    var g = game('foundry', 2), f = g.fx, i, e, far = 0, P = f.P;
    [0, -1, NaN, undefined, 1e-7, 5, 0.25, 1000, DT].forEach(function (dt) {
      for (i = 0; i < 30; i++) anything(g);
      f.update(dt); f.drawSolids(g.r); f.drawProjectiles(g.r, g.list); f.pushLights(g.r); f.build(g.cam); g.r.lightCount = 0; g.r.run(f);
      e = bad(f); T.ok(!e, 'dt ' + dt + ': ' + e); T.less(P.n, P.cap, 'bodies');
      for (i = 0; i < P.n; i++) far = Math.max(far, Math.abs(P.px[P.live[i]]), Math.abs(P.py[P.live[i]]));
    });
    T.less(far, 40, 'metres from the middle');
  });

  T.test('a cleared stage is empty, holds nothing of the old match and works in the next one', function () {
    var g = game('foundry', 1), f = g.fx, i, h;
    for (i = 0; i < 200; i++) anything(g);
    f.jet(-3, 1, -5.6, 0, 0, 2, [1, 0, 0]); f.surfaceHit('bronze', -6, 2.2, 0.4, 0, 0, 1, 0, 0, -1, 50); f.stick('pulsar', -6, 2.2, 0.4, 0, 0, -1); f.addDebris({}, new Float32Array(16), 0, 1, 0, 5);
    g.run(0.3); T.ok(f.P.n > 50 && marks(f) > 5 && f.D.darts.length > 0, 'something was there');
    f.clear();
    T.ok(f.P.n === 0 && marks(f) === 0 && f.D.top === 0 && !f.D.darts.length && !f.lts.length && !f.later.length && !f.jets.length && !f.debris.length && !f.places.length && !f.men.length && !f.bugs.length && !f.nowN && !f.flyN && !f.fireN && !f.mist && !f.veil, 'left over: ' + JSON.stringify(bodies(f)));
    h = holds(f, [g.m, g.m.world, g.m.scene, g.m.props, g.m.actors[1], g.m.props.list[0]]); T.ok(!h, 'still held: ' + h);
    f.update(DT); T.ok(f.P.n === 0, 'bodies out of nothing');
    var g2 = game('hollow', 1); g2.m.scene.world = g2.m.world; f.attach(g2.m); g2.fx = f; f.r = null; g2.run(1);
    T.ok(f.bugs.length > 5 && f.mist > 0 && f.court === 'hollow' && f.W.kind === f.W.constructor.KINDS.petals, 'the night court lives'); T.ok(!bad(f), bad(f));
    function holds(o, L) {
      var seen = [], found = '';
      (function walk(v, name, d) {
        var k; if (found || !v || typeof v !== 'object' || ArrayBuffer.isView(v) || seen.indexOf(v) >= 0 || d > 5) return;
        seen.push(v); if (L.indexOf(v) >= 0) { found = name; return; }
        for (k in v) if (k !== 'r' && k !== 'S') walk(v[k], name + '.' + k, d + 1);
      })(o, 'fx', 0);
      return found;
    }
  });

  T.test('emitters of a scene file: each kind gives off its own bodies, unknown kinds are ignored', function () {
    var WANT = { smoke: 'wisp', steam: 'steam', spray: 'spray', drip: 'drop', dust: 'powder', mist: 'mist', ember: 'ember' };
    Object.keys(WANT).forEach(function (kind) {
      var g = game('court', 1), f = g.fx, seen = 0, up = 0, i, k, n, t;
      g.m.actors.length = 0; g.m.scene.emit = [{ kind: kind, p: [0, 2, 0], r: 0.3 }, { kind: 'nonsense', p: [0, 2, 0] }, { kind: 'nonsense' }];
      f.attach(g.m);
      for (t = 0; t < 240; t++) { g.frame(); for (i = 0, n = f.P.n; i < n; i++) { k = f.P.live[i]; if (f.P.kind[k] === K[WANT[kind]]) { seen++; up = Math.max(up, f.P.py[k] - 2); } } }
      T.ok(seen > 60, kind + ': ' + seen); T.ok(f.places.length === 1, kind + ' places ' + f.places.length);
      if (kind === 'smoke' || kind === 'ember') T.ok(up > 0.4, kind + ' rises, ' + up.toFixed(2) + ' m');
      T.ok(!bad(f), bad(f));
    });
  });

  T.test('snow, sand and moss that the solids know nothing of: hits, blasts and boots find what one sees, marks and crumbs lie on top', function () {
    var g = game('court', 1), f = g.fx, D = f.D, o, i, j, lo, hi, b, s, v;
    function mark() { for (s = -1, i = 0; i < D.top; i++) if (D.shown[i] > 0) s = i; T.ok(s >= 0, 'no mark'); lo = [99, 99, 99]; hi = [-99, -99, -99]; for (i = 0; i < 12; i++) for (j = 0; j < 3; j++) { v = D.f[(s * Decals.BYTES + i * Decals.STRIDE) / 4 + j]; lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v); } D.clear(); }
    function hit(x, z, ux, uy) { f.P.clear(); D.clear(); f.hitT = -1; f.surfaceHit('stone', x, 0, z, 0, 1, 0, ux, uy, 0, 60); return bodies(f); }
    try {
      cover = { at: function (x) { return x < -8 ? 'snow' : (x < -6 ? 'moss' : (x < -4 ? 'sand' : (x < -3 ? 'gravel' : ''))); }, depth: function (x) { return x < -10 ? 0.12 : (x < -8 ? (-8 - x) * 0.06 : 0); } };
      o = hit(-12, 9, 0, -1); T.ok(o.clump > 2 && o.powder > 1 && !o.chip && !o.spark, 'deep snow: ' + JSON.stringify(o)); mark(); T.near(lo[1], 0.135, 0.004, 'height of the hole'); T.near((lo[0] + hi[0]) / 2, -12, 0.03, 'place of the hole');
      o = hit(-12, 9, 0.97, -0.243); mark(); T.near((lo[0] + hi[0]) / 2, -12.48, 0.1, 'a flat shot goes in earlier');
      o = hit(-8.2, 9, 0, -1); T.ok(o.chip > 2 && o.powder > 0, 'a film of snow on stone: ' + JSON.stringify(o));
      hit(-9, 9, 0, -1); mark(); T.ok(hi[1] - lo[1] > 0.004 && lo[1] > 0.03, 'a mark leans with the drift: ' + lo[1] + ' .. ' + hi[1]);
      o = hit(-7, 9, 0, -1); T.ok(o.crumb > 4 && !o.chip && !o.powder, 'moss: ' + JSON.stringify(o)); o = hit(-5, 9, 0, -1); T.ok(o.crumb > 5 && !o.chip, 'sand: ' + JSON.stringify(o)); o = hit(-3.5, 9, 0, -1); T.ok(o.chip > 2, 'gravel: ' + JSON.stringify(o));
      o = hit(-2, 9, 0, -1); T.ok(o.chip > 2 && !o.powder, 'bare stone: ' + JSON.stringify(o)); mark(); T.near(lo[1], 0.015, 0.001, 'bare stone, rough');
      D.clear(); f.hitT = -1; f.surfaceHit('wood', 4, 0, 9, 0, 1, 0, 0, -1, 0, 60); mark(); T.near(lo[1], 0.003, 0.001, 'smooth boards');
      f.P.clear(); D.clear(); f.footstep('stone', -12, 0, 9, 0, 0, 5); mark(); T.near(lo[1], 0.135, 0.004, 'boot print in the snow'); T.near(hi[2] - lo[2], 0.316, 0.02, 'length of a sole');
      f.P.clear(); f.footstep('stone', -2, 0, 9, 0, 0, 5); T.ok(!marks(f), 'no print on stone');
      f.P.clear(); f.blast('slam', -12, 0, 9, 3); o = bodies(f); T.ok(o.powder > 5 && !o.chip, 'slam: ' + JSON.stringify(o)); mark(); T.near(lo[1], 0.135, 0.01, 'slam');
      f.P.clear(); b = f.P.add(K.chip, -12, 1, 9, 0, 0, 0, 5, 0.01, 0.01); for (i = 0; i < 90; i++) g.frame(); T.near(f.P.py[b], 0.12, 0.02, 'a chip lies on the snow');
      f.stick('pulsar', -12, 0, 9, 0, -1, 0); T.ok(D.darts.length === 1, 'dart');
    } finally { cover = null; }
  });
  T.test('the rays of the sun: whoever moves towards the sun does not get into the shade, in every court there are both, and the table has an end', function () {
    ['court', 'foundry', 'hollow'].forEach(function (id) {
      var t = TABLE.rays(id), i, x, y, z, a, b, k, sun = 0, shade = 0;
      T.ok(t[6].length === t[4] * t[5], id + ': ' + t[6].length + ' cells instead of ' + t[4] + ' x ' + t[5]);
      for (i = 0; i < 3000; i++) {
        x = (i * 0.618034 % 1 - 0.5) * 26; z = (i * 0.754878 % 1 - 0.5) * 30; y = i * 0.56984 % 1 * 3; k = i * 0.3819 % 1 * 3.9; a = TABLE.sun(id, x, y, z); b = TABLE.sun(id, x + t[0] * k, y + k, z + t[1] * k);
        if (!(a >= 0 && a <= 1 && b >= a - 1e-6)) T.ok(false, id + ' ' + [x, y, z] + ': ' + a + ', nearer to the sun ' + b);
        if (a > 0.9) sun++; else if (a < 0.1) shade++;
      }
      T.ok(sun > 300 && shade > 300, id + ': ' + sun + ' of 3000 in the sun, ' + shade + ' in the shade'); T.ok(TABLE.sun(id, 90, 1, 0) === -1 && TABLE.sun(id, 0, 1, -90) === -1 && TABLE.sun('nowhere', 0, 1, 0) === -1, 'the end of the table');
    });
  });
  T.test('clouds are lit as the table of the rays says, not as the next light probe; a trickle makes less mist than a fall', function () {
    var g = game('foundry', 1), f = g.fx, P = f.P, i, k, b, n, seen = 0, sum, was = cover;
    function mist(r) { P.clear(); sum = 0; for (n = 0; n < 60; n++) f._sprayAt({ x: -3, y: 0.4, z: 0, r: r }); for (k = 0; k < P.n; k++) { b = P.live[k]; if (P.kind[b] === K.spray) sum += P.ca[b] * P.s1[b] * P.s1[b]; } return sum; }
    T.near(f.S.sun(-3, 1, 0) + f.S.sun(3, 1, 0), 1, 0.001, 'without a table the court is asked'); cover = { at: function () { return ''; }, depth: function () { return 0; }, sun: function (x) { return x < 0 ? 0.77 : -1; } };
    g.run(4); for (i = 0; i < P.n; i++) { b = P.live[i]; if (P.kind[b] === K.spray && P.sun[b] >= 0) { seen++; T.near(P.sun[b], 0.77, 0.01, 'share of the sun'); } } T.ok(seen > 2, 'spray under the fall: ' + seen);
    T.near(f.S.sun(3, 1, 0), 1, 0.001, 'where the table ends the court is asked'); cover = was; T.less(mist(0.3) / mist(1), 0.3, 'mist of a trickle');
  });
  T.test('a thing whose top is lower than its solid, or snowed in, or narrower: marks, crumbs and darts lie on what one sees', function () {
    var g = game('court', 1), f = g.fx, D = f.D, box = [2, 2, 3, 3, 0.5], deep = -0.1, what = '', o, b, i, d;
    function mark() { var s = -1, i, j, v, r = { lo: [99, 99, 99], hi: [-99, -99, -99] }; for (i = 0; i < D.top; i++) if (D.shown[i] > 0) s = i; if (s < 0) return null; for (i = 0; i < 12; i++) for (j = 0; j < 3; j++) { v = D.f[(s * Decals.BYTES + i * Decals.STRIDE) / 4 + j]; r.lo[j] = Math.min(r.lo[j], v); r.hi[j] = Math.max(r.hi[j], v); } return r; }
    function hit(x, ux, uy, surf) { f.P.clear(); D.clear(); f.hitT = -1; f.surfaceHit(surf || 'sandstone', x, 0.5, 2.5, 0, 1, 0, ux, uy, 0, 60); f.stick('pulsar', x, 0.5, 2.5, ux, uy, 0); return mark(); }
    function middle(m, k) { return (m.lo[k] + m.hi[k]) / 2; }
    try {
      cover = { thing: function (x, z, y) { return y > 0.1 && y < 0.9 && x >= 2 && x <= 3 && z >= 2 && z <= 3 ? box : null; }, at: function (x, z, y) { return cover.thing(x, z, y) ? what : ''; },
        depth: function (x, z, y) { return !cover.thing(x, z, y) ? 0 : (x > 2.8 ? -1 : deep); } };
      o = hit(2.3, 0, -1); T.near(middle(o, 1), 0.415, 0.003, 'a mark a hand below the top'); T.near(D.darts[0].y, 0.4, 0.05, 'the dart below it');
      f.P.clear(); b = f.P.add(K.chip, 2.3, 1, 2.5, 0, 0, 0, 5, 0.01, 0.01); for (i = 0; i < 90; i++) g.frame(); T.near(f.P.py[b], 0.4, 0.02, 'a chip comes to rest');
      f.P.clear(); b = f.P.add(K.chip, 2.9, 1, 2.5, 0, 0, 0, 5, 0.01, 0.01); for (i = 0; i < 120; i++) g.frame(); T.near(f.P.py[b], 0, 0.02, 'one where nothing is falls on to the floor');
      o = hit(2.3, 0.894, -0.447); T.near(middle(o, 0), 2.5, 0.04, 'a flat shot goes on to where it meets it'); d = D.darts[0]; T.near(d.x, 2.5, 0.12, 'and so does its dart');
      o = hit(2.9, 0, -1); T.ok(o && o.hi[1] < 0.02 && D.darts.length === 1 && D.darts[0].y < 0.1 && bodies(f).splinter > 1, 'nothing there: it flies past, on to the boards of the floor'); T.ok(!f.last.gone && f.last.other, 'and last says so');
      o = hit(2.7, 0.894, -0.447); T.ok(o && o.lo[0] > 3 && o.hi[1] < 0.02 && D.darts.length === 1 && D.darts[0].y < 0.1, 'over the edge: on the floor behind it, and so is the dart');
      hit(2.3, 1, -0.02); T.ok(!D.darts.length, 'it only brushed it');
      deep = 0.08; what = 'snow'; o = hit(2.1, 0.97, -0.243); T.ok(o && o.lo[0] > 1.99 && bodies(f).powder > 1 && !bodies(f).chip, 'a cap of snow: the hole stays on it'); T.near(middle(o, 1), 0.595, 0.03, 'and on top of it');
      deep = 0; what = ''; o = hit(2.3, 0, -1, 'snow'); T.ok(o && bodies(f).chip > 2 && !bodies(f).powder, 'a bare place of a snowed-in rock: ' + JSON.stringify(bodies(f)));
    } finally { cover = null; }
  });
  T.test('what stands back behind the face of its solid: marks, darts and chips lie on the post, board or basket one sees, a shot past it flies on, and rings of bronze are bronze', function () {
    var g = game('court', 1), f = g.fx, D = f.D, w = g.m.world, i = w.role.indexOf('step'), n, o, t, a, h, p;
    /** All corners of the newest mark: least and largest value of what(x, y, z). */
    function corners(what) { var s = -1, i, j, v, r = [99, -99]; for (i = 0; i < D.top; i++) if (D.shown[i] > 0) s = i; if (s < 0) return null; for (i = 0; i < 12; i++) { j = (s * Decals.BYTES + i * Decals.STRIDE) / 4; v = what(D.f[j], D.f[j + 1], D.f[j + 2]); r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); } return r; }
    function hit(x, y, z, nx, nz, ux, uy, uz) { f.P.clear(); D.clear(); f.hitT = -1; f.surfaceHit('wood', x, y, z, nx, 0, nz, ux, uy, uz, 60); f.stick('pulsar', x, y, z, ux, uy, uz); }
    T.ok(asked === 'court', 'the table is unpacked while the court is loaded, not at the first shot');
    try {
      cover = { at: function () { return ''; }, depth: function () { return 0; }, side: TABLE.side };
      // a post of Whitebell Pass: 16 cm thick for the simulation, 11 cm for the eye
      w.upright(i, -12.55, 0, 0.16, 0, 7.2, 'wood', 'pole'); t = TABLE.side('court', w, i); T.ok(t && t[5] > 0.15, 'the post is not in the table');
      function axis(x, y, z) { x += 12.55; return Math.sqrt(x * x + z * z); }
      for (n = 0; n < 24; n++) {
        a = n / 24 * 6.283; h = 1 + 0.05 * n; hit(-12.55 + 0.16 * Math.cos(a), h, 0.16 * Math.sin(a), Math.cos(a), Math.sin(a), -Math.cos(a), 0, -Math.sin(a)); o = corners(axis);
        T.ok(o && o[0] > 0.095 && o[1] < 0.13, 'mark at ' + (o && o.join(' .. ')) + ' m from the middle of the post'); p = D.darts[0]; T.near(axis(p.x, 0, p.z), 0.111, 0.012, 'the dart stands in it');
      }
      a = 0.13; hit(-12.55 + Math.sqrt(0.0256 - a * a), 1.5, a, Math.sqrt(0.0256 - a * a) / 0.16, a / 0.16, -0.985, -0.17, 0); o = corners(axis);          // 2 cm beside it
      T.ok(!o || o[0] > 0.2, 'a shot past the post: mark at ' + (o && o[0])); T.ok(!D.darts.length || axis(D.darts[0].x, 0, D.darts[0].z) > 0.2, 'a dart in the air beside it');
      // the crates of the Saffron Works: boards 3 cm, baskets up to 20 cm behind the face
      f.court = 'foundry'; w.r[i] = 0; w.x0[i] = -12; w.x1[i] = -9.8; w.z0[i] = 2.95; w.z1[i] = 4.25; w.y1[i] = 1.1; w.role[i] = 'crates'; T.ok(TABLE.side('foundry', w, i), 'the crates are not in the table');
      function out(x, y, z) { return z; }
      hit(-11.5, 0.5, 4.25, 0, 1, 0, 0, -1); o = corners(out); T.ok(o && o[0] > 4.19 && o[1] < 4.235, 'mark on the boards at ' + (o && o.join(' .. '))); T.near(D.darts[0].z, 4.22, 0.012, 'dart in the boards');
      hit(-9.88, 0.5, 4.25, 0, 1, 0, 0, -1); o = corners(out); T.ok(!o || (o[0] + o[1]) / 2 < 4.2, 'mark on the round of the basket at ' + (o && o.join(' .. '))); T.ok(!D.darts.length || D.darts[0].z < 4.2, 'dart in the basket');
      hit(-10.6, 0.5, 4.25, 0, 1, -0.6, 0, -0.8); T.near(D.darts[0].z, 4.2, 0.03, 'along the flight, not straight in'); T.near(D.darts[0].x, -10.6 - (4.25 - D.darts[0].z) * 0.75, 0.002, 'the dart stays on its course');
      // an arched bridge is made of low steps: the mark lies on the slope, not on the front of a step; a real step keeps it
      w.x0[i] = 2; w.x1[i] = 3; w.z0[i] = 2; w.z1[i] = 3; w.surf[i] = 'stone'; w.role[i] = 'bridge';
      function step(y1) { w.y1[i] = y1; f.P.clear(); D.clear(); f.hitT = -1; f.surfaceHit('stone', 2, y1 - 0.02, 2.5, -1, 0, 0, 0.97, -0.24, 0, 60); return [corners(function (x, y) { return y; }), corners(function (x) { return x; })]; }
      o = step(0.05); T.ok(o[0] && o[0][1] - o[0][0] < 0.01 && Math.abs(o[0][0] - 0.05) < 0.02, 'on the slope: ' + JSON.stringify(o)); o = step(0.16); T.ok(o[1] && o[1][1] - o[1][0] < 0.01 && Math.abs(o[1][0] - 2) < 0.01, 'on the front of a step: ' + JSON.stringify(o));
      // the foot of the incense burner is stone, its bowl bronze
      f.court = 'court'; w.upright(i, 0, 0.85, 0.78, 0, 2.35, 'bronze', 'burner');
      f.P.clear(); f.hitT = -1; f.surfaceHit('bronze', 0, 0.15, 1.63, 0, 0, 1, 0, 0, -1, 60); T.ok(f.last.surf === 'stone' && bodies(f).chip > 2 && !bodies(f).flake, 'its foot: ' + f.last.surf);
      f.P.clear(); f.hitT = -1; f.surfaceHit('bronze', 0, 1, 1.63, 0, 0, 1, 0, 0, -1, 60); T.ok(f.last.surf === 'bronze' && bodies(f).flake > 2 && !bodies(f).chip, 'its bowl: ' + f.last.surf);
    } finally { cover = null; }
  });
  T.test('the table of what lies on the floors and on things is still true for the courts in this folder', function () {
    var tool = path.join(__dirname, '..', 'art', 'fx_ground.js'), o, k, n = { court: ['snow', 'a'], foundry: ['sand', 's'], hollow: ['moss', 'm'] };
    for (k in n) { T.ok(TABLE.cells(k).length === 112 * 128, k + ' has ' + TABLE.cells(k).length + ' cells'); T.ok(TABLE.cells(k).indexOf(n[k][1]) >= 0, 'no ' + n[k][0] + ' in ' + k); }
    for (k in n) TABLE.things(k).forEach(function (t) {
      var x = (t[0] + t[2]) / 2, z = (t[1] + t[3]) / 2, h = TABLE.depth(k, x, z, t[4]);
      T.ok(t[7].length === t[5] * t[6] && t[8].length === t[7].length && /^[A-Qa-q.~]*$/.test(t[7]) && /^[asmg.]*$/.test(t[8]), k + ': a grid that is not whole'); T.ok(h === -1 || Math.abs(h) < 0.4, k + ': height ' + h);
      T.ok(TABLE.thing(k, x, z, t[4]) && !TABLE.thing(k, x, z, 0) && TABLE.thing(k, t[0] - 0.02, z, t[4]) !== t, k + ': who is there');
    });
    T.ok(TABLE.things('court').length > 3 && TABLE.things('hollow').length > 5 && !TABLE.things('lobby').length, 'things');
    for (k in n) TABLE.sides(k).forEach(function (t) {
      T.ok(t[11].length === (t[5] > 0 ? t[8] : 2 * (t[8] + t[9])) * t[10] && t[12].length === t[11].length && /^[A-Za-z.~]*$/.test(t[11]) && /^[rwblpasmg.]*$/.test(t[12]) && t[13] <= 0.3, k + ': a face that is not whole');
      var x = (t[0] + t[2]) / 2, z = (t[1] + t[3]) / 2, y, a, d; for (y = t[6]; y < t[7]; y += 0.11) for (a = 0; a < 6.3; a += 0.7) { d = TABLE.face(t, x + Math.cos(a), y, z + Math.sin(a), Math.cos(a), Math.sin(a)); T.ok(d === -9 || (d >= -1 && d <= 0.3), k + ': distance ' + d); }
    });
    T.ok(TABLE.sides('court').length > 20 && TABLE.sides('foundry').length > 10 && TABLE.sides('hollow').length > 40 && !TABLE.sides('lobby').length, 'upright faces');
    T.ok(TABLE.at('court', 99, 0) === '' && TABLE.at('', 0, 0) === '' && TABLE.depth('lobby', 0, 0) === 0 && TABLE.depth('court', NaN, 0) === 0, 'outside');
    T.ok(TABLE.dye('foundry', -3.44, 6.44)[3] > 0.15 && Math.abs(TABLE.dye('foundry', -3.44, 6.44)[2] - 1.2) < 0.1 && TABLE.dye('foundry', 0, 0) === null && TABLE.dye('hollow', -3.44, 6.44) === null && TABLE.dye('', 0, 0) === null, 'the dyes');
    for (o = 0; o < 360; o += 5) T.ok(TABLE.dye('foundry', -3.44 + 1.14 * Math.cos(o / 57.3), 6.44 + 1.14 * Math.sin(o / 57.3)) === TABLE.dye('foundry', -3.44, 6.44), 'a leak with the dye of the next vat, at ' + o);
    if (!fs.existsSync(tool)) return;
    // in a process of its own: the stand-ins of this one would be given to the real world.js, too
    o = JSON.parse(require('child_process').execFileSync(process.execPath, ['-e', 'console.log(JSON.stringify(require(process.argv[1]).check()))', tool], { encoding: 'utf8' }));
    for (k in o) T.ok(o[k] > 0.93, k + ': only ' + Math.round(o[k] * 100) + ' % of what is modelled there; run node tools/art/fx_ground.js');
  });
  T.test('spray of a fall beyond the edge of the court thins out where it dips into the water, although nothing is simulated there', function () {
    var g = game('foundry', 1), f = g.fx, P = f.P, i, k, t, n = 0;
    g.m.actors.length = 0; g.m.scene.emit = [{ kind: 'spray', p: [-18, 0.1, 0], r: 0.6 }, { kind: 'steam', p: [-18, 0.1, 0], r: 0.6 }]; f.attach(g.m);
    for (t = 0; t < 120; t++) {
      f.S.eye[0] = -10; g.frame();
      for (i = 0; i < P.n; i++) { k = P.live[i]; if (P.px[k] > -16.5 || P.kind[k] !== K.spray && P.kind[k] !== K.steam) continue; n++; T.near(P.pd[k], P.py[k] - 0.1, 0.02, 'distance from the water'); }
    }
    T.ok(n > 300, 'only ' + n);
  });

  T.test('paper that leaves a courier has the colours of the robe: the house, or the dye the courier wears', function () {
    var g = game('court', 1), f = g.fx, a = g.m.actors[1], P = f.P, D = require(path.join(DIR, 'data.js')).PALETTES, was = D.jade;
    D.jade = { name: 'Test', body: 0x20c020, trim: 0x2020c0 };
    function colours(dye) {
      var i, k, n = { red: 0, green: 0, blue: 0 }, t;
      a.palette = dye; P.clear(); a.x = 0; a.y = 0; a.z = 0; a.alive = true;
      for (t = 0; t < 20; t++) f.bodyHit(0, 1.2, 0.2, 0, 0, -1, [1, 1, 1], false);
      for (i = 0; i < P.n; i++) {
        k = P.live[i];
        if (P.kind[k] !== K.scrap) continue;
        if (P.cg[k] > P.cr[k] * 3 && P.cg[k] > P.cb[k] * 3) n.green++; else if (P.cb[k] > P.cg[k] * 3) n.blue++; else if (P.cr[k] > P.cg[k] * 3) n.red++;
      }
      return n;
    }
    try {
      var own = colours('glacier'), dyed = colours('jade'), none = colours('nothing'), again = colours('jade');
      T.ok(own.green === 0 && dyed.green > 10 && dyed.blue > 3 && again.green > 10, 'house ' + JSON.stringify(own) + ', dyed ' + JSON.stringify(dyed)); T.near(none.green, 0, 0, 'an unknown dye');
      P.clear(); f.unfold(0, 0, 0, 'ibis', 'jade'); T.ok(some(), 'unfold in a dye'); P.clear(); f.unfold(0, 0, 0, 'ibis'); T.ok(some(), 'unfold finds the dye of who stands there'); P.clear(); f.unfold(0, 0, 0, 'ibis', 'glacier'); T.ok(!some(), 'unfold in the house colours');
    } finally { D.jade = was; }
    function some() { for (var i = 0; i < P.n; i++) if (P.cg[P.live[i]] > P.cr[P.live[i]] * 3) return true; return false; }
  });

  T.test('the interface of version 2 is complete', function () {
    var g = game('court', 1), f = g.fx, n = f.P.n;
    f.spawn(0, 1, 0, 0, 1, 0, 1, 0.05, 0.1, 1, 0.8, 0.4, 1, 0, 1, 1); f.spawn(0, 1, 0, 0, 1, 0, 1, 0.05, 0.3, 0.6, 0.6, 0.6, 0.5, -1, 1, 0); f.spawn(0, 1, 0, 3, 1, 0, 0.2, 0.01, 0.01, 1, 0.8, 0.4, 1, 9, 0, 2); f.spawn(0, 1, 0, 3, 1, 0, 1, 0.03, 0.03, 1, 0.8, 0.3, 1, 9, 0, 4);
    T.near(f.P.n - n, 4, 0, 'bodies of spawn'); n = f.P.n;
    f.impact(0, 0, 7, 0, 1, 0, [1, 1, 1], 1); f.hitSparks(0, 1, 0, 0, 0, -1, [1, 0, 0], true); f.explosion(0, 0.2, 0, 4.2); f.dust(0, 0, 0, 8); f.pulse(0, 0, 0, 2, [0.5, 0.8, 1], 14); f.motes(0, 0, 0, [1, 0.8, 0.4], 6, 0.4); f.confetti(0, 1, 0, 40); f.beam(0, 1, 0, 0, 1, -9, [1, 1, 1], 0.05, 90, 0.2); f.light(0, 1, 0, 5, [1, 0.8, 0.6], 2, 0.2);
    T.ok(f.P.n > n + 60, 'bodies ' + f.P.n); T.ok(Array.isArray(f.halos), 'halos');
    f.update(DT); f.sprite(0, 1, 0, 0.2, [1, 0.8, 0.5], 1); f.spriteVm(0, 1, 5.5, 0.1, [1, 0.8, 0.5], 1); f.column(0, 0, 3, 0, 0.3, [1, 0.8, 0.5], 1);
    f.drawSolids(g.r); f.pushLights(g.r); T.ok(g.r.lightCount > 0, 'lights'); f.build(g.cam); g.r.info.draws = 0; g.r.run(f); T.near(g.r.vm, 1, 0, 'draws of the weapon layer');
  });

  T.test('bodies obey the court: chips rest on the floor or the step they hit, drops end there, paper floats on water', function () {
    var g = game('court', 1), f = g.fx, P = f.P, i, j, k, y = 0, low = 0, rest = 0;
    f.match = null; f.places.length = 0;
    for (i = 0; i < 60; i++) P.add(K.chip, r(-10, -4), 1, r(6, 12), r(-1, 1), r(0, 3), r(-1, 1), 6, 0.01);
    for (i = 0; i < 20; i++) P.add(K.shard, r(2.2, 2.8), 1.5, r(2.2, 2.8), 0, 0, 0, 6, 0.01);
    for (i = 0; i < 20; i++) P.add(K.drop, -5, 1, 7, r(-1, 1), 2, r(-1, 1), 6, 0.005);
    for (i = 0; i < 20; i++) P.add(K.scrap, r(7, 9), 0.6, r(-1, 1), 0, 0, 0, 9, 0.02);
    P.windX = P.windZ = 0; for (i = 0; i < 180; i++) P.update(DT);
    T.near(count(f, 'drop'), 0, 0, 'drops left');
    for (j = 0; j < P.n; j++) {
      i = P.live[j]; k = P.LIST[P.kind[i]].name;
      if (k === 'chip') { low = Math.max(low, Math.abs(P.py[i] - P.s0[i] * 0.55)); rest += P.flag[i] & 1; }
      if (k === 'shard' && P.px[i] > 2 && P.px[i] < 3 && P.pz[i] > 2 && P.pz[i] < 3) y = Math.max(y, Math.abs(P.py[i] - 0.504));
      if (k === 'scrap') T.ok(P.flag[i] & 2 && Math.abs(P.py[i] + 0.094) < 0.01, 'paper at ' + P.py[i]);
    }
    T.near(low, 0, 0.004, 'chips above or below the floor'); T.near(rest, 60, 0, 'chips at rest'); T.near(y, 0, 0.004, 'shards on the step');
  });

  T.test('air: paper sinks at 0.8 to 1.4 m/s, petals at 0.5 to 1; the same path at 30 and 120 frames a second', function () {
    var g = game('court', 1), f = g.fx, P = f.P;
    function fall(kind) { var i, j, v = 0; P.clear(); P.windX = P.windZ = 0; for (i = 0; i < 200; i++) P.add(kind, r(-10, 10), 60, r(-10, 10), 0, 0, 0, 20, 0.01); for (i = 0; i < 180; i++) P.update(DT); for (j = 0; j < P.n; j++) v -= P.vy[P.live[j]]; return v / P.n; }
    var a = fall(K.scrap), b = fall(K.petal); T.near(a, 1.1, 0.3, 'paper'); T.near(b, 0.75, 0.25, 'petals'); T.info('paper ' + a.toFixed(2) + ', petals ' + b.toFixed(2) + ' m/s');
    function path1(fps) { var i, n; P.clear(); P.time = 0; P.frame = 0; P.windX = 1; P.windZ = 0; i = P.add(K.chip, 0, 50, 0, 8, 6, 0, 9, 0.01); n = fps * 1.5; while (n-- > 0) P.update(1 / fps); return [P.px[i], P.py[i] - 50]; }
    var p = path1(30), q = path1(120); T.near(p[0], q[0], 0.15, 'metres forward'); T.near(p[1], q[1], 0.25, 'metres down');
  });

  T.test('marks end at the edge of their wall, run on over floors made of two boxes, and none hangs in the air', function () {
    var g = game('court', 1), f = g.fx, D = f.D, o = { r: 1, g: 1, b: 1 }, i, s, b;
    function box(s) { var n, j, v, q = [9, 9, 9, -9, -9, -9]; for (n = 0; n < 12; n++) for (j = 0; j < 3; j++) { v = D.f[(s * Decals.BYTES + n * Decals.STRIDE) / 4 + j]; q[j] = Math.min(q[j], v); q[j + 3] = Math.max(q[j + 3], v); } return q; }
    for (i = 0; i < 40; i++) {
      s = D.mark('stone0', 4 - r(0, 0.05), 3 - r(0, 0.05), -5.7, 0, 0, 1, r(-1, 1), r(-1, 1), 0, 0.2, 0.2, 1, o); T.ok(s >= 0, 'no mark at the edge'); if (s < 0) continue;
      b = box(s); T.less(b[3], 4.004, 'right edge'); T.less(b[4], 3.004, 'upper edge'); T.near(b[2], -5.697, 0.001, 'on the wall'); T.near(b[5], -5.697, 0.001, 'on the wall');
    }
    s = D.mark('stone0', -0.02, 0, 8, 0, 1, 0, 1, 0, 0, 0.1, 0.1, 1, o); b = box(s); T.ok(b[0] < -0.1 && b[3] > 0.05, 'cut at the joint of two floors: ' + b[0] + ' .. ' + b[3]);
    T.ok(D.mark('stone0', -5, 2, 7, 0, 1, 0, 1, 0, 0, 0.1, 0.1, 1, o) === -1, 'mark in the air');
    T.ok(D.mark('stone0', -8.5, 2, 0.5, 0, 1, 0, 1, 0, 0, 0.1, 0.1, 1, o) === -1, 'mark on the box around the wheel');
    T.ok(D.mark('nothing', -5, 0, 7, 0, 1, 0, 1, 0, 0, 0.1, 0.1, 1, o) === -1, 'unknown picture');
  });

  T.test('a dart that falls into a vat throws up dye and chips nothing; the wall of the vat is stone, its rim too', function () {
    var g = game('foundry', 1), f = g.fx, w = f.world, P = f.P, K = P.K, i = w.role.indexOf('step'), b, n, j, a, far = 0, dull = 0;
    w.role[i] = 'vat'; w.surf[i] = 'ceramic'; g.m.props.vats = [{ i: i, x: 2.5, z: 2.5, r: 0.5, open: 0.4, level: 0.4, col: [0.9, 0.3, 0.05] }]; f.attach(g.m);
    f.surfaceHit('ceramic', 2.5, 0.5, 2.5, 0, 1, 0, 0, -1, 0, 80); b = bodies(f); T.ok(b.drop > 4 && !b.chip && !b.shard && !marks(f), 'into the dye: ' + JSON.stringify(b) + ', marks ' + marks(f));
    f.P.clear(); f.surfaceHit('ceramic', 2.96, 0.5, 2.5, 0, 1, 0, 0, -1, 0, 80); b = bodies(f); T.ok(!b.drop && b.crumb > 4 && marks(f) === 1, 'on the rim: ' + JSON.stringify(b) + ', marks ' + marks(f));
    f.P.clear(); f.surfaceHit('ceramic', 3, 0.3, 2.5, 1, 0, 0, -1, 0, 0, 80); b = bodies(f); T.ok(b.crumb > 4 && !b.shard && marks(f) === 2, 'at the wall: ' + JSON.stringify(b) + ', marks ' + marks(f));
    // ---- the colour one sees counts, not the one the vat is called by; a leak has it too ----
    cover = { at: function () { return ''; }, depth: function () { return 0; }, dye: function (x, z) { return Math.abs(x - 2.5) + Math.abs(z - 2.5) < 0.8 ? [2.5, 2.5, 0.42, 0.03, 0.04, 0.4] : null; } };
    P.clear(); f.surfaceHit('ceramic', 2.5, 0.5, 2.5, 0, 1, 0, 0, -1, 0, 80); j = -1; for (n = 0; n < P.n; n++) if (P.kind[P.live[n]] === K.drop) j = P.live[n]; T.ok(j >= 0 && P.cb[j] > P.cr[j] * 4, 'a drop of another colour than the dye');
    f.P.vats[0].level = 0.2; P.clear(); f.splash(2.5, 0.2, 2.5, 0.3); f.blast('cracker', 2.5, 0.2, 2.5, 4.2); for (n = 0; n < P.n; n++) if (P.kind[P.live[n]] === K.ring || P.kind[P.live[n]] === K.foam) T.ok(P.py[P.live[n]] > 0.42, 'a wave below the dye one sees: ' + P.py[P.live[n]]);
    T.near(P.ground(2.5, 0.6, 2.5), 0.42, 1e-6, 'the dye one sees'); f.P.vats[0].level = 0.4;
    f.jet(3, 0.3, 2.5, 1.5, 0, 0, [0.9, 0.3, 0.05]); f.jet(6, 0.3, 9, 1.5, 0, 0, [0.9, 0.3, 0.05]); T.ok(f.jets[0].lb > f.jets[0].lr * 4 && f.jets[1].lr > f.jets[1].lb * 4, 'streams: ' + f.jets.map(function (q) { return [q.lr, q.lg, q.lb].map(function (c) { return c.toFixed(2); }); }).join(' | '));
    cover = null; f.jets.length = 0;
    // ---- a cracker goes off in the dye, and what falls into it ----
    P.clear(); f.D.clear(); g.m.actors.length = 0; f.splash(2.4, 0.4, 2.6, 0.3); f.blast('cracker', 2.4, 0.4, 2.6, 4.2); b = bodies(f); T.ok(b.crown === 2 && b.foam === 2 && b.drop > 15 && !b.dust && !marks(f), 'cracker in the dye: ' + JSON.stringify(b) + ', marks ' + marks(f));
    for (n = 0; n < P.n; n++) {
      j = P.live[n]; a = P.LIST[P.kind[j]].name;
      if (/crown|foam|drop|spray|jet/.test(a) && !(P.cr[j] > P.cb[j] * 1.25)) dull++;
      if (/ring|foam/.test(a) && Math.sqrt(Math.pow(P.px[j] - 2.5, 2) + Math.pow(P.pz[j] - 2.5, 2)) + P.s1[j] > 0.5) far++;
    }
    T.ok(!dull, dull + ' bodies of clear water'); T.ok(!far, far + ' waves run through the wall of the vat');
    P.clear(); n = P.add(K.chip, 2.5, 1, 2.5, 0, 0, 0, 5, 0.01); j = P.add(K.scrap, 2.5, 0.8, 2.5, 0, 0, 0, 9, 0.02); a = P.add(K.clump, 2.95, 1, 2.5, 0, 0, 0, 5, 0.01);
    for (i = 0; i < 90; i++) P.update(DT); T.ok(P.t[n] >= P.life[n] || P.kind[n] !== K.chip || count(f, 'chip') === 1, 'a chip sinks'); T.near(P.py[j], 0.406, 0.004, 'paper swims on the dye'); T.near(P.py[a], 0.5, 0.02, 'snow on the rim');
    f.D.clear(); for (i = 0; i < 60; i++) f._wetSpot(12, 0, 10, 0.01, 0.8, 0.09, 0.02); T.ok(marks(f) > 4, 'dye leaves no spots'); for (i = 0; !(f.D.shown[i] > 0); i++); i *= Decals.BYTES; T.ok(f.D.u8[i + 24] > f.D.u8[i + 26] * 1.5 && f.D.i8[i + 19] < -90, 'the spots have the colour of the dye: ' + [f.D.u8[i + 24], f.D.u8[i + 25], f.D.u8[i + 26], f.D.i8[i + 19]]);
  });

  T.test('fresh stone and wood in a mark: one colour for the sun, a darker one for the shade, and no sun behind a wall', function () {
    var g = game('court', 1), D = g.fx.D, o = { r: 0.5, g: 0.45, b: 0.4 }, was = [o.r, o.g, o.b].join();
    function look(x, z) { var s = D.mark('stone0', x, 0, z, 0, 1, 0, 1, 0, 0, 0.1, 0.1, 1, o) * Decals.BYTES, u = D.u8; T.ok(s >= 0, 'no mark'); return { sun: u[s + 20], shade: u[s + 24], see: (u[s + 27] & 127) / 127, blue: u[s + 22] / u[s + 20] }; }
    var a = look(5, 9), b = look(-5, 9), c = look(-0.5, -7);                       // the scene of this test has sun where x > 0; the wall at z = -6 keeps it off the last one
    T.ok(a.sun > a.shade * 1.25 && a.shade > 40, 'sun ' + a.sun + ', shade ' + a.shade); T.ok(a.see === 1 && b.see === 0 && c.see === 0, 'sun seen ' + [a.see, b.see, c.see]);
    T.near(b.shade, a.shade, 2, 'the shade is the same everywhere here'); T.ok(a.blue < b.blue + 0.01, 'the sun is warm'); T.ok([o.r, o.g, o.b].join() === was, 'the settings of the caller were changed');
  });

  T.test('hit on the mask oneself: nothing solid stands large before the eye, and the way to the rival stays open', function () {
    var g = game('court', 1), f = g.fx, Q = f.S, E = Q.eye, D = Q.fwd, P = f.P, V = Q.v, add = Q.add, big = 0, mid = 0, own = 0, far = 0, t, k, i, d;
    Q.add = function (layer, pic, kind, n) {
      if (kind === Sprites.SOLID || kind === Sprites.THIN) {
        t = [V[0] - E[0], V[1] - E[1], V[2] - E[2]]; d = Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]); i = Math.sqrt(V[3] * V[3] + V[4] * V[4] + V[5] * V[5]) / d;
        big = Math.max(big, i * Math.min(1, V[15] * 3)); if ((t[0] * D[0] + t[1] * D[1] + t[2] * D[2]) / d > 0.99) mid += V[15] * i * i;
      }
      return add.apply(Q, arguments);
    };
    for (k = 0; k < 12; k++) {
      P.clear(); f.bodyHit(E[0] + D[0] * 0.13, E[1] + 0.02, E[2] + D[2] * 0.13, -D[0], 0, -D[2], null, true); own += P.n; g.run(0.7);
      P.clear(); f.bodyHit(E[0] + D[0] * 5, E[1] + 0.02, E[2] + D[2] * 5, -D[0], 0, -D[2], null, true); far += P.n;
    }
    Q.add = add; T.less(big, 0.13, 'half the apparent size of the largest scrap one can see'); T.less(mid / 12, 0.12, 'what covers the middle, added up over all frames'); T.less(own, far * 0.7, 'pieces of one\'s own robe'); T.ok(own > 12, 'nothing at all comes off');
  });
  T.test('marks on boards lie closer than those on stone, or they would hide the needle of the dart that stands in them', function () {
    var g = game('court', 1), f = g.fx, D = f.D;
    function smooth(k, wall) { var i, s = -1; D.clear(); f.hitT = -1; if (wall) f.surfaceHit(k, 0, 1.5, -5.7, 0, 0, 1, 0, 0, -1, 60); else f.surfaceHit(k, 5, 0, 9, 0, 1, 0, 0, -1, 0, 60); for (i = 0; i < D.top; i++) if (D.shown[i] > 0) s = i; T.ok(s >= 0, k + ' leaves no mark'); return D.u8[s * Decals.BYTES + 27] >> 7; }
    T.ok(smooth('wood', true) === 1 && smooth('stone', true) === 0 && smooth('plaster', true) === 0 && smooth('wood', false) === 0, 'who is smooth: ' + [smooth('wood', true), smooth('stone', true), smooth('plaster', true), smooth('wood', false)]);
  });
  T.test('a chip in stone is so many times brighter than the stone around it, in the sun as in the darkest corner; wood under lacquer has a light of its own', function () {
    var g = game('court', 1), D = g.fx.D, i, s, u = D.u8, i8 = D.i8, n = { stone: 1, sandstone: 1, plaster: 1, ceramic: 1, snow: 1, sand: 1, wood: 0, bronze: 0, paper: 0 }, k;
    function look(k, x) { D.clear(); g.fx.hitT = -1; g.fx.surfaceHit(k, x, 0, 9, 0, 1, 0, 0, -1, 0, 60); for (s = -1, i = 0; i < D.top; i++) if (D.shown[i] > 0) s = i; T.ok(s >= 0, k + ' leaves no mark'); s *= Decals.BYTES; return { mul: D.mul[s / Decals.BYTES], w: i8[s + 19], sun: u[s + 20] / 85, shade: u[s + 24] / 85 }; }
    for (k in n) { var a = look(k, 5); T.ok(a.mul === n[k] && (a.w < -8) === !!n[k], k + ': ' + JSON.stringify(a)); if (n[k]) T.ok(a.sun > 0.8 && a.sun < 3 && a.shade >= a.sun - 0.02, k + ' in the sun ' + a.sun + ', in the shade ' + a.shade); }
    look('sandstone', 5); for (i = 0; i < D.top && !(D.shown[i] > 0); i++); i *= Decals.BYTES; s = [0, 1, 2].map(function (q) { return D.c0[q] * u[i + 20 + q] / 85; });
    T.ok(s[0] > s[1] && s[1] > s[2] && s[2] / s[0] > D.c0[2] / D.c0[0] && s[1] / s[0] < D.c0[1] / D.c0[0] * 1.15, 'a chip in red stone is paler than it, but neither gold nor green: ' + s.map(function (q) { return q.toFixed(2); }) + ' in ' + D.c0.map(function (q) { return q.toFixed(2); }));
    T.ok(D.g[0] < D.g[1] && D.g[0] >= 0.25 && D.g[1] <= 1.2, 'slopes of the tone curve: ' + D.g);
    k = look('stone', 5); T.ok(k.sun > 1.4 && k.shade > 1.6, 'stone: ' + JSON.stringify(k)); k = look('snow', 5); T.near(k.sun, 1, 0.1, 'fresh snow in snow');
    var modes = [], bl = g.r.gl.blendFuncSeparate; g.r.gl.DST_COLOR = 'dst'; g.r.gl.ONE = 'one'; g.r.gl.blendFuncSeparate = function (a) { modes.push(a); };
    D.clear(); D.draw(g.r); T.ok(!modes.length, 'draws nothing'); g.fx.surfaceHit('stone', 5, 0, 9, 0, 1, 0, 0, -1, 0, 60); D.draw(g.r); T.ok(modes.join() === 'dst', 'stone alone: ' + modes); modes.length = 0; g.fx.surfaceHit('wood', 4, 0, 9, 0, 1, 0, 0, -1, 0, 60); D.draw(g.r); T.ok(modes.join() === 'one,dst', 'both: ' + modes);
    g.r.gl.blendFuncSeparate = bl;
  });
  T.test('all shaders are there before the first shot, and the shadow map of the court is read from the unit the renderer keeps it on', function () {
    [[0, 0], [1, 8], [2, 4]].forEach(function (c) {
      var g, n = 0, was, dep = {}, bound = [], sets = {}, i1;
      g = game('court', c[0]);
      if (c[1]) { g.r.scene.still = { t: { tex: dep, w: 1024 } }; g.r._stLV = new Float32Array(16); g.r.F = new Float32Array(64); if (c[1] !== 8) g.r.U = { tDep: c[1] }; }
      g.r._tex = function (u, t) { bound[u] = t; };
      g.fx = new FX(); g.fx.attach(g.m); i1 = g.r.gl.uniform1i; g.r.gl.uniform1i = function (u, v) { sets[u] = v; };
      g.run(0.3); was = g.r.program; g.r.program = function () { n++; return was.apply(this, arguments); };
      for (var i = 0; i < 20; i++) { g.fx.surfaceHit(FX.SURFACES ? Object.keys(FX.SURFACES)[i % 10] : 'stone', i * 0.3 - 3, 0, 1, 0, 1, 0, 0, -1, 0, 60); g.fx.muzzle('verdict', 0, 1.5, 0, 0, 0, -1, true); g.frame(); }
      T.ok(n === 0, n + ' made at tier ' + c[0]); T.ok(g.fx.D.top > 0, 'no mark');
      if (c[1]) T.ok(sets.tDep === c[1] && bound[c[1]] === dep, 'unit ' + sets.tDep); else T.ok(sets.tDep === undefined, 'reads a map that is not there');
      g.r.gl.uniform1i = i1;
    });
  });
  T.test('marks: 160 at most, the oldest go first and softly, all are gone in the end', function () {
    var g = game('court', 1), D = g.fx.D, o = { r: 1, g: 1, b: 1, life: 3, fade: 1 }, i, jump = 0, was, n;
    for (i = 0; i < 700; i++) { was = D.shown[D.cur[0]]; if (was > 60) jump++; D.mark('stone0', r(-14, -1), 0, r(6, 14), 0, 1, 0, 1, 0, 0, 0.05, 0.05, 1, o); if (i % 3 === 0) { o.print = 1; D.mark('psnow', r(-14, -1), 0, r(6, 14), 0, 1, 0, 1, 0, 0, 0.07, 0.15, 1, o); o.print = 0; } D.update(0.2); }
    n = marks(g.fx); T.less(n, 160, 'marks'); T.near(jump, 0, 0, 'marks that vanished at once'); T.less(D.top, 160, 'slots');
    for (i = 0; i < 60; i++) D.update(0.2); T.near(marks(g.fx), 0, 0, 'marks after their time');
  });

  T.test('what hangs takes its marks and darts along', function () {
    var g = game('court', 1), f = g.fx, it = g.m.props.list[0], m = it.mat, a = 0.35, s, D = f.D, p, q, d;
    f.surfaceHit('bronze', -6, 2.2, 0.4, 0, 0, 1, 0, 0, -1, 60); T.ok(f.last.item === it, 'the bell was not found'); s = D.cur[0] - 1; T.ok(s >= 0 && D.item[s] === it, 'its mark does not hang on it');
    f.stick('pulsar', -6, 2.2, 0.4, 0, 0, -1); d = D.darts[0];
    p = [D.f[s * 72], D.f[s * 72 + 1], D.f[s * 72 + 2]];
    m[5] = Math.cos(a); m[6] = Math.sin(a); m[9] = -Math.sin(a); m[10] = Math.cos(a);                       // it swings about the x axis through its hook (0, 3, 0)
    g.frame(); q = [D.f[s * 72], D.f[s * 72 + 1], D.f[s * 72 + 2]];
    function turn(v) { var y = v[1] - 3, z = v[2]; return [v[0], 3 + Math.cos(a) * y - Math.sin(a) * z, Math.sin(a) * y + Math.cos(a) * z]; }
    p = turn(p); T.near(Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]), 0, 1e-4, 'mark'); p = turn([-6, 2.2, 0.4]); T.near(Math.abs(p[0] - d.x) + Math.abs(p[1] - d.y) + Math.abs(p[2] - d.z), 0, 1e-4, 'dart');
  });

  T.test('darts stand, quiver for a third of a second and break off oldest first', function () {
    var g = game('court', 0), f = g.fx, i, D = f.D, top = FX.TIERS[0].darts; models.SunDart = { bounds: [-0.01, -0.01, -0.155, 0.01, 0.01, 0.155] }; drawn.model = 0;
    for (i = 0; i < 30; i++) { f.surfaceHit('wood', 1 + i * 0.1, 1, 0, 0, 0, 1, 0, 0, -1, 50); f.stick('pulsar', 1 + i * 0.1, 1, 0, 0, 0, -1); g.frame(); }
    T.less(D.darts.length, 24, 'darts at once'); g.run(1.2); T.near(D.darts.length, top, 0, 'darts that stay'); T.near(D.darts[0].x, 1 + (30 - top) * 0.1, 1e-3, 'the oldest one left');
    T.ok(drawn.model > 0, 'the real model is drawn'); f.surfaceHit('bronze', -8.5, 2, 0.5, 0, 1, 0, 0, -1, 0, 50); i = D.darts.length; f.stick('pulsar', -8.5, 2, 0.5, 0, -1, 0); T.near(D.darts.length, i, 0, 'darts on the wheel'); models = {};
  });

  T.test('a blast on water throws up water: no dust, no chips, no scorch; rings run, a slam and a drop do the same', function () {
    ['cracker', 'rocket', 'slam'].forEach(function (kind) {
      var g = game('foundry', 1), f = g.fx, b; g.m.actors[1].x = -10;
      f.P.clear(); f.D.clear(); f.blast(kind, 8, -0.05, 0, 4); b = bodies(f);
      T.ok(!b.dust && !b.powder && !b.chip && !b.crumb && !b.clump && !marks(f), kind + ' on water: ' + JSON.stringify(b) + ', ' + marks(f) + ' marks');
      T.ok(b.ring && b.crown === 1 && b.foam && b.spray > 5 && b.drop > 8 && b.jet > 1, kind + ' lacks water: ' + JSON.stringify(b)); T.ok(kind === 'slam' ? !b.smoke && !b.flame : b.smoke > 5 && b.flame > 3, kind + ': fire and smoke');
      T.ok(count(f, 'ring') === 1, 'one ring now'); g.run(0.5); T.ok(count(f, 'ring') >= 3, 'and two that follow: ' + count(f, 'ring'));
      f.P.clear(); f.D.clear(); f.blast(kind, -5, 0, 7, 4); b = bodies(f); T.ok(!b.ring && !b.crown && b.dust > 3 && marks(f) > 0, kind + ' on stone: ' + JSON.stringify(b));
      f.P.clear(); f.D.clear(); f.blast(kind, 8, 2.5, 0, 4); b = bodies(f); T.ok(kind === 'slam' || !b.ring && !b.dust && !marks(f), kind + ' high above the water: ' + JSON.stringify(b));
    });
  });

  T.test('nothing passes a wall: smoke, fire, dust, chips and paper of a blast stay on their side, also with the wind against it', function () {
    [['thick', -6], ['thin', -5.74]].forEach(function (q) {
      var g = game('court', 2), f = g.fx, P = f.P, w = g.m.world, i, j, k, n, all = 0, out = {}, t;
      w.z0[6] = q[1]; w.x0[6] = -16; w.x1[6] = 16; w.y1[6] = 60; g.m.shots.windX = 0.4; g.m.shots.windZ = -2.4; g.m.actors.length = 1; f.places.length = 0;
      for (n = 0; n < 6; n++) {
        P.clear();
        if (n < 4) f.blast(n & 1 ? 'rocket' : 'cracker', -4 + n, 0.2 + 0.5 * n, -5.7 + 0.12 + 0.25 * n, 4); else f.muzzle('breaker', 0, 1.4, -5.2, 0, 0, -1, false);
        for (t = 0; t < 90; t++) {
          g.frame();
          for (j = 0; j < P.n; j++) {
            i = P.live[j]; k = P.LIST[P.kind[i]]; if (Math.abs(P.px[i]) > 15 || k.name === 'glow') continue;
            all++; if (P.pz[i] < -5.72) out[k.name] = (out[k.name] || 0) + 1;
          }
        }
      }
      k = 0; for (n in out) k += out[n];
      T.ok(all > 20000, 'bodies looked at: ' + all); T.less(k / all, 0.004, q[0] + ' wall, share behind it ' + JSON.stringify(out)); T.info(q[0] + ' ' + (k / all * 100).toFixed(2) + ' %');
    });
  });

  T.test('a cloud in the corner of a wall and the floor thins out towards both; where the wall ends it is whole again', function () {
    var g = game('court', 1), f = g.fx, P = f.P, S = f.S, i, W = Sprites.WORDS, H, o, n;
    g.m.actors.length = 1; f.places.length = 0; P.clear(); P.windX = P.windZ = 0; g.m.shots.windX = g.m.shots.windZ = 0;
    i = P.add(K.smoke, 0, 0.3, -5.4, 0, 0, -1.5, 5, 0.3, 0.6); P.seed[i] = 0; for (n = 0; n < 12; n++) P.update(DT);
    T.ok(P.flag[i] & Pool.PLANE && P.nz[i] > 0.9 && P.pd[i] < 0.6, 'it has felt the wall: ' + P.pd[i]); g.cam = camera(6, 1, -5.2, Math.PI / 2, 0); f.S.begin(g.r, g.cam); P.build(false); f.S.end();
    o = 0; H = new Int16Array(S.F.buffer); T.ok(S.n === 1 && S.F[3] < 3 && Math.abs(S.F[7]) + Math.abs(S.F[11]) > 0.01, 'thinner towards the wall ' + S.F[3]); T.ok(H[30] < 32000 && Math.abs(H[31]) + Math.abs(H[32]) > 4000, 'thinner towards the floor ' + H[30] + ' ' + H[31] + ' ' + H[32]);
    P.px[i] = 5.2; P.vx[i] = 0; for (n = 0; n < 200; n++) P.update(DT); T.ok(!(P.flag[i] & Pool.PLANE), 'the wall has ended'); T.near(P.pd[i], P.py[i] - P.floor[i], 0.02, 'above the floor again');
    f.S.begin(g.r, g.cam); P.build(false); f.S.end(); T.ok(S.n === 0 || H[W * 2 - 4] === 32767, 'no second fading left ' + H[W * 2 - 4]);
  });

  T.test('a stream from a hole ends at the wall it meets, runs down there and wets no floor behind it', function () {
    var g = game('foundry', 1), f = g.fx, i, j, D = f.D, back = 0, on = 0, o, z;
    g.m.actors.length = 1;
    for (i = 0; i < 90; i++) { f.jet(0, 1.6, -4.4, 0, 0.1, -3.2, [0.8, 0.1, 0.1]); g.frame(); }
    j = f.jets[0]; T.ok(j && j.stop > 0, 'the arc does not know the wall'); T.near(j.pz, -5.7, 0.12, 'where it ends');
    for (i = 0; i < D.top; i++) if (D.shown[i] > 0) { o = i * 72; z = D.f[o + 2]; if (z < -5.72 && D.f[o + 1] < 0.1) back++; if (Math.abs(z + 5.697) < 0.01) on++; }
    T.near(back, 0, 0, 'wet floor behind the wall'); T.ok(on > 0, 'no run on the wall');
  });

  T.test('the call of the Soul Bell shakes dust and water, it strikes no sparks and leaves no mark', function () {
    var g = game('court', 1), f = g.fx, b; g.m.actors.length = 1; f.P.clear(); f.D.clear();
    f.surfaceHit('bronze', -5, 0.1, 7, 0, 1, 0, 0, 1, 0, 60); b = bodies(f); T.ok(!b.spark && b.dust > 2 && !marks(f), JSON.stringify(b)); f.P.clear();
    f.surfaceHit('bronze', 8, 0.1, 0, 0, 1, 0, 0, 1, 0, 60); b = bodies(f); T.ok(!b.spark && !b.dust && b.ring === 1, 'over water ' + JSON.stringify(b)); f.P.clear();
    f.surfaceHit('bronze', -5, 0.1, 7, 0, 1, 0, 0.1, -1, 0, 60); T.ok(bodies(f).spark > 2, 'a dart on bronze does');
  });

  T.test('flash light: gone with its flame, soft at night and in the calm setting', function () {
    var g = game('court', 1), f = g.fx, day, night, calm, half, e = g.m.scene.env;
    function sum() { var i, c, v = 0; g.r.lightCount = 0; f.pushLights(g.r); for (i = 0; i < g.r.lightCount; i++) { c = g.r.lights[i].c; v += c[0] + c[1] + c[2]; } return v; }
    g.m.actors.length = 1; f.light(0, 1, 0, 8, [1, 0.8, 0.6], 4, 0.2); day = sum(); T.near(day, 9.6, 0.3, 'full light'); f.lts[0].t = 0.1; half = sum(); T.near(half / day, 0.25, 0.02, 'half way through');
    f.lts[0].t = 0; e.exposure = 2.9; night = sum(); T.near(night / day, 0.34, 0.03, 'an eye used to moonlight'); g.frame(); T.near(f.S.uF[21], 0.34, 0.03, 'flames too'); e.exposure = 0.6;
    function rocket() { f.lts.length = 0; g.list.length = 0; g.list.push({ type: 1, def: { id: 'comet', burn: 0.6 }, owner: g.m.actors[0], x: 0, y: 1.5, z: 0, vx: 0, vy: 0, vz: -20, s: 3, t: 0.2, ox: 0, oy: 0, oz: 0, spin: 0, wob: 0 }); g.r.lightCount = 0; f.update(DT); f.drawSolids(g.r); f.drawProjectiles(g.r, g.list); var c = g.r.lights[0].c; return g.r.lightCount ? c[0] : 0; }
    day = rocket(); f.setCalm(true); g.m.settings.motion = false; calm = rocket(); T.ok(day > 0.5 && calm < day * 0.7, 'rocket ' + day + ', calm ' + calm);
  });

  T.test('things that fly: every weapon, a wall of pellets, a dart that stands still, no model yet', function () {
    [0, 1, 2].forEach(function (tier) {
      var g = game('court', tier), f = g.fx, T0 = FX.TIERS[tier], i, k, ARMS = require(path.join(DIR, 'arms.js')), e;
      drawn.grey = drawn.model = 0; pictures = tier !== 1;
      GUNS.forEach(function (id) { for (k = 0; k < 6; k++) g.list.push({ type: id === 'comet' ? 1 : 0, def: { id: id, dart: !!(ARMS[id] && ARMS[id].dart), len: 0.3, burn: 0.6 }, owner: g.m.actors[k & 1], x: r(-1, 1), y: 1.5, z: 3, vx: 0, vy: k ? 0 : 0, vz: k === 5 ? 0 : -60, s: k, t: 0.05 * k, ox: 0.1, oy: -0.1, oz: 0, spin: 1, wob: 1, wet: k === 4 }); });
      g.list.push({ type: 2, def: { id: 'frag' }, owner: g.m.actors[1], x: 0, y: 1, z: 2, vx: 0, vy: 0, vz: 0, s: 3, t: 0.4, spin: 2, mesh: {} }, { type: 2, def: { id: 'stun' }, owner: null, x: 0, y: 1, z: 2, vx: 0, vy: 0, vz: 0, s: 3, t: 0.4 });
      for (i = 0; i < 40; i++) { g.list.forEach(function (p) { p.t += DT; p.z += p.vz * DT * 0.2; p.s += Math.abs(p.vz) * DT * 0.2; }); g.frame(); }
      e = bad(f); T.ok(!e, 'tier ' + tier + ': ' + e); T.less(drawn.grey / 40, T0.fly + 6, 'plain stand-ins per frame'); T.ok(count(f, 'smoke') > 3, 'rockets smoke'); T.less(f.P.n, T0.cap, 'bodies'); pictures = true;
    });
  });

  T.test('without instancing, without a match, without a world, without pictures', function () {
    var f = new FX(), r1 = renderer(0, null), c = camera(0, 1.6, 6, 0, 0), i, g; r1.instancing = false;
    for (i = 0; i < 40; i++) { f.surfaceHit('stone', 0, 0, 0, 0, 1, 0, 0, -1, 0, 50); f.celebrate(0, 1, 0, 3); f.blast('cracker', 0, 0, 0, 3); f.update(DT); f.drawSolids(r1); f.pushLights(r1); r1.lightCount = 0; f.build(c); r1.run(f); }
    T.ok(f.P.n > 100 && f.S.n > 50 && !bad(f), 'bodies ' + f.P.n + ', sprites ' + f.S.n + ' ' + bad(f));
    pictures = false; g = game('hollow', 1); for (i = 0; i < 60; i++) { anything(g); g.frame(); } T.ok(!bad(g.fx), bad(g.fx)); T.near(g.r.info.draws, 0, 0, 'draws without pictures'); pictures = true;
  });

  T.test('people: breath in the cold court only, wakes in water, spray behind a slide, tea steams, a new courier unfolds', function () {
    var g = game('court', 1), f = g.fx, a = g.m.actors[1], n;
    g.run(5); T.ok(count(f, 'breath') > 0 || (g.run(1.5), count(f, 'breath') > 0) || (g.run(1.5), count(f, 'breath') > 0), 'no breath');
    a.x = 8; a.z = 0; a.y = -0.5; a.wade = 0.4; a.speed = 3; a.vx = 3; g.run(0.6); T.ok(count(f, 'ring') > 0 && count(f, 'foam') > 0, 'no wake'); a.wade = 0; a.x = 1.5; a.y = 0; a.z = -1;
    a.sliding = true; a.speed = 6.5; a.vx = -6.5; a.surf = 'snow'; f.P.clear(); g.run(0.3); T.ok(count(f, 'clump') > 3 && count(f, 'powder') > 2, 'no snow behind the slide'); T.ok(!count(f, 'spark'), 'sparks behind a slide'); a.sliding = false; a.speed = 0; a.vx = 0;
    a.healLeft = 40; f.P.clear(); g.run(0.5); T.ok(count(f, 'steam') > 3, 'no steam of tea'); a.healLeft = 0;
    a.alive = false; g.run(0.2); f.P.clear(); a.alive = true; g.frame(); n = count(f, 'whirl'); T.ok(n > 20, 'paper that swirls in: ' + n); a.echo = { x: 1, y: 0, z: 1 }; f.P.clear(); g.frame(); T.ok(count(f, 'whirl') > 20, 'the paper double');
    g = game('foundry', 1); g.run(6); T.near(count(g.fx, 'breath'), 0, 0, 'breath in the canyon');
  });

  T.test('calm: flashes at less than half their strength', function () {
    var g = game('court', 1), f = g.fx, a, b; f.light(0, 1, 0, 5, [1, 1, 1], 2, 1); a = f.lts[0].r; f.setCalm(true); f.light(0, 1, 0, 5, [1, 1, 1], 2, 1); b = f.lts[1].r; T.less(b / a, 0.5, 'share');
    f.attach({ world: g.m.world, scene: g.m.scene, settings: { flash: false } }); T.ok(f.calm, 'settings.flash'); f.attach({ world: g.m.world, scene: g.m.scene, settings: { motion: 0.2 } }); T.ok(f.calm, 'settings.motion'); f.attach({ world: g.m.world, scene: g.m.scene, settings: {} }); T.ok(!f.calm, 'nothing asked');
    f.attach(g.m); g.run(0.1); T.ok(!f.calm, 'moving picture'); g.m.settings.motion = false; g.run(0.1); T.ok(f.calm && f.W.share < 1, 'changed in the middle of a match'); g.m.settings.motion = true; g.run(0.1); T.ok(!f.calm && f.W.share === 1, 'and back');
  });

  T.test('garbage and time per frame', function () {
    var gc = null, g, f, i, a, b, t, ms = [], quiet, busy;
    try { require('v8').setFlagsFromString('--expose-gc'); gc = require('vm').runInNewContext('gc'); } catch (e) { gc = null; }
    if (!gc) { T.info('no access to the collector'); return; }
    g = game('hollow', 1); f = g.fx; g.run(12);
    function use(n, fn) { gc(); a = process.memoryUsage().heapUsed; for (i = 0; i < n; i++) { if (fn) fn(i); g.frame(); } b = process.memoryUsage().heapUsed; return (b - a) / n; }
    // the long start and the smaller of two: until code is compiled (or compiled again, because something new happened) every number is a new object
    use(1500); for (quiet = 1e9, t = 0; t < 2 || t < 8 && quiet > 2500; t++) quiet = Math.min(quiet, use(400)); use(200, shoot);
    for (busy = 1e9, t = 0; t < 2 || t < 8 && busy > 12000; t++) busy = Math.min(busy, use(300, shoot));       // on a busy machine the compiler comes later
    function shoot(i) { if (i % 6 === 0) { f.surfaceHit('stone', -5, 0, 7, 0, 1, 0, 0.6, -0.8, 0, 60); f.muzzle('verdict', 0, 1.5, 4, 0, 0, -1, false); } }
    T.less(quiet, 2500, 'bytes per quiet frame'); T.less(busy, 12000, 'bytes per frame of a fight');
    g = game('court', 1); f = g.fx; for (i = 0; i < 160; i++) { anything(g); anything(g); anything(g); t = process.hrtime(); g.frame(); t = process.hrtime(t); if (i > 60) ms.push(t[0] * 1e3 + t[1] / 1e6); }
    ms.sort(function (p, q) { return p - q; });
    T.info(Math.round(quiet) + ' / ' + Math.round(busy) + ' bytes per frame; ' + f.P.n + ' bodies: ' + ms[ms.length >> 1].toFixed(2) + ' ms median');
    T.less(ms[ms.length >> 1], 12, 'ms per frame with a full pool');
  });

  T.test('a minute of flood leaves no more memory in use than the first seconds', function () {
    var gc = null, g = game('foundry', 2), i, k, a, b, q, n;
    try { gc = require('vm').runInNewContext('gc'); } catch (e) { return; }
    function flood(n) { for (i = 0; i < n; i++) { for (k = 0; k < 3; k++) anything(g); g.frame(1 / 30); } g.run(3, 1 / 30); gc(); return process.memoryUsage().heapUsed; }
    flood(150); a = flood(150);
    // the engine itself keeps notes about the code for a while; something that is really left behind grows in every round
    for (q = 1e9, n = 0; n < 12 && (n < 2 || q > 30); n++) { b = flood(450); q = (b - a) / 1024; a = b; }
    T.less(q, 30, 'KB more in 15 s'); T.info(q.toFixed(0) + ' KB more in round ' + n);
  });
};

/* ------------------------------------------------------- run by itself */

if (require.main === module) {
  var failed = 0, bads, infos;
  module.exports({
    test: function (name, fn) {
      var t = Date.now(); bads = []; infos = [];
      try { fn(); } catch (e) { bads.push(e.stack || String(e)); }
      if (bads.length) failed++;
      console.log((bads.length ? '  FAIL ' : '  ok   ') + name + (infos.length ? '  [' + infos.join('; ') + ']' : '') + (Date.now() - t > 400 ? '  ' + (Date.now() - t) + ' ms' : ''));
      bads.slice(0, 6).forEach(function (b) { console.log('       ' + b); });
    },
    ok: function (v, m) { if (!v) bads.push(m || 'expected a true value'); },
    near: function (g, w, t, m) { if (!(Math.abs(g - w) <= t)) bads.push((m || 'value') + ': got ' + g + ', want ' + w + ' +- ' + t); },
    less: function (g, l, m) { if (!(g <= l)) bads.push((m || 'value') + ': got ' + g + ', limit ' + l); },
    info: function (s) { infos.push(s); }
  });
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
}
