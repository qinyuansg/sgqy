'use strict';
/**
 * Renderer: forward, physically based WebGL1 renderer for lightmapped courts and moving things in them.
 * Extensions are optional; every feature has a fallback, and tier 0 runs without any of them.
 *
 * SET-UP
 *   r = new Renderer(gl, P);  r.setTier(0|1|2)            quality tier (see TIERS); r.res = 3D pixels per canvas pixel
 *   r.setScene(scene)                                     a Scene (scene.js)
 *   r.warm(ms, tier, scene, records) -> true when every shader the scene and the given meshes (Assets.records()) need on that
 *                                                         tier is compiled; a few per call, so call it behind a loading screen
 *   r.blank()                                             nothing but black on the canvas
 *
 * EVERY FRAME
 *   r.begin()                                             empty the queue
 *   r.drawModel(model, mat, o)                            model = Assets.model(name), mat = Float32Array(16) model -> world
 *   r.drawSkin(skin, bones, o)                            bones = Float32Array(12 x joints): rows of a 3x4 matrix per joint, bind pose -> world
 *   r.drawCloth(strip, o)                                 strip = {n, pos, nrm, uv, idx, mat: Assets.mat(name)}, points in world space, copied now
 *     o (all optional) = {
 *       pose      Float32Array(16 x nodes) from Assets.pose (default: bind pose)
 *       tint      [r,g,b] linear: replaces the colour where the vertex mask b > 0;  metalTint: the same for metal parts
 *       em        [r,g,b] extra light given off;  glow: factor on the material's own emission (default 1)
 *       gloss     0..1 polish;  flash 0..1 white hit flash;  rim [r,g,b] light around the outline
 *       fold      0..1 falls apart into paper flakes;  ghost 0..1 (default 1): below 1 a translucent sheet of golden paper
 *       vm        1 = first-person pass: matrices, bones and points are then in VIEW space (camera at 0, looking along -Z)
 *       shadow    0 none | 1 cast and draw (default) | 2 cast only }
 *   r.addLight(x, y, z, radius, r, g, b)                  short-lived light: colour at its centre, fading to nothing at the radius
 *   r.addOccluder(x, y, z, radius)                        soft dark spot under a body (drawSkin adds one by itself)
 *   r.render(cam, { vmProj, particles: fn(r), vmParticles: fn(r), noShadow, noPost })
 *   r.drawQuads(data, quads, additive)                    inside the particle callbacks; 9 floats per vertex: pos3 uv2 rgba4 (display colours)
 *   r.screenFx = { chroma, desat, blur, tint: [r,g,b,a] } lens effects of the game
 *
 * OLD INTERFACE (kept for code that still builds vertex-colour meshes with geom.js)
 *   r.createMesh({vertices, indices, bounds, stride}) / r.deleteMesh(mesh)
 *   r.draw(mesh, mat, flags, tint, rim, flash)            flags 1 = cast shadow, 2 = first-person (world space), 4 = shadow only
 *                                                         mesh may also be a handle from Assets.weapon(): the real model is drawn
 *   r.setProbe([r,g,b] | null)                            extra light on what is queued next
 *   r.createTarget(w, h), r.renderToTexture(target, viewProj, camPos, clear)   the queue in neutral studio light (icons)
 *
 * NUMBERS  r.info = { draws, tris, shadow, mirror, programs, units } of the last frame, r.memory() = bytes by kind
 */
var M = require('./math');
var SH = require('./shaders');
var m4 = M.m4;

/** moving/still = shadow map sizes, mir = size of the floor mirror, cube = environment cube. */
var TIERS = [
  { moving: 512, still: 0, mirW: 0, mirH: 0, cube: 0, post: false, fxaa: false, wide: false },
  { moving: 1024, still: 1024, mirW: 512, mirH: 256, cube: 128, post: true, fxaa: true, wide: false },
  { moving: 1536, still: 2048, mirW: 1024, mirH: 512, cube: 256, post: true, fxaa: true, wide: true }
];
var MANY = [150e3, 195e3, 290e3];        // triangles of a picture by tier: after more than that coarse versions begin nearer, see render()
var MAX_L = 4, MAX_OCC = 4, MAX_QUADS = 8192;
var PIC = 0, SIMPLE = 1, DEPTH = 2, PAPER = 3;          // program slots of a mesh record
var PASS = ['M', 'S', 'D', 'M'];
var MASK = { R: 63, N: 63, K: 127, O: 39, C: 11 };     // attribute arrays each vertex kind uses
var NO_OPTS = {}, WHITE = [1, 1, 1], CALM = new Float32Array(32), NONE = new Float32Array(16);
var CLOSE = 9;                           // metres from which on small hanging things share a draw call

function lum(c) { return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; }

/** One queued object. Pooled: a frame allocates nothing once the pool has grown. */
function Obj() {
  this.vk = 'O';
  this.m = new Float32Array(16);
  this.O = new Float32Array(40);       // the uO block
  this.L = new Float32Array(32);       // the uL block
  this.B = [];                         // bone rows per mesh record
  this.list = null;                    // mesh records
  this.one = [null];
  this.x = 0; this.y = 0; this.z = 0; this.rad = 1;
  this.vm = false; this.view = false; this.cast = true; this.draw = true; this.paper = false; this.ghost = 1;
  this.ex = 0; this.ey = 0; this.ez = 0;   // extra light (setProbe)
  this.sv = 1; this.sh = 0; this.bones = false;
  this.piece = null;                   // moving piece of the scene, whose shadow is drawn together with the others
  this.rest = false;                   // a model in its bind pose
  this.off = null;                     // how far the two coarse versions stray from the full one, in metres
  this.far = 0; this.back = 0;         // version to use in the picture and in the mirror: 0 full, 1, 2 coarsest
  this.loose = false;                  // part of the common mesh of small things, see _gather()
}

function Renderer(gl, P) {
  var i;
  this.gl = gl;
  this.P = P;
  var hp = gl.getShaderPrecisionFormat ? gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) : null;
  this.highp = !!(hp && hp.precision > 0);
  this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  this.units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) || 8;
  this.vaoExt = gl.getExtension('OES_vertex_array_object');
  this.dev = { highp: this.highp, lod: !!gl.getExtension('EXT_shader_texture_lod'), turn: !!gl.getExtension('OES_standard_derivatives'), few: this.units < 12 };
  this.U = this.dev.few ? SH.FEW : SH.UNIT;

  this._bt = []; this._pass = 0; this._am = 0;
  this.info = { draws: 0, tris: 0, shadow: 0, mirror: 0, programs: 0, units: 0 };
  this.mem = { rt: 0, buf: 0 };
  this._fresh();

  this.tier = 1;
  this.feat = { post: false };           // read by tools and tests
  this.res = 1;
  this.gen = 1;                          // bumped when mesh records must look up their programs again
  this.progs = {};                       // mesh programs by key
  this.fx1 = {};                         // full-screen programs by name
  this.failed = { planar: this.dev.few };   // feature switches this device cannot compile
  this.scene = null;
  this.time = 0;

  this.tri = this._buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var qi = new Uint16Array(MAX_QUADS * 6);
  for (i = 0; i < MAX_QUADS; i++) {
    var b = i * 4, o = i * 6;
    qi[o] = b; qi[o + 1] = b + 1; qi[o + 2] = b + 2; qi[o + 3] = b; qi[o + 4] = b + 2; qi[o + 5] = b + 3;
  }
  this.maxQuads = MAX_QUADS;
  this.quadIbo = this._buffer(gl.ELEMENT_ARRAY_BUFFER, qi, gl.STATIC_DRAW);
  this.partBuf = gl.createBuffer();

  this.whiteTex = this.pixel([255, 255, 255, 255]);
  this.flatTex = this.pixel([128, 128, 255, 255]);
  this.blackTex = this.pixel([0, 0, 0, 255]);
  this.studio = null;                    // neutral picture studio (scene.js), made on first use
  this.oldMat = this.material({ name: 'old', rough: [0, 0.6] }, null);
  this.clothMat = this.material({ name: 'cloth', sh: 'cloth', rough: [0, 0.8], tint: [0.5, 0.06, 0.03] }, null);
  this.cloth = null;                    // see drawCloth()
  this.many = new Obj();                // stands for everything _lanterns() draws at once
  this.many.O[19] = this.many.O[35] = 1; m4.identity(this.many.m);
  this.loose = null; this.looseN = 0;   // small things lying about, see _gather()

  // queue
  this.objs = []; this.objCount = 0;
  this.lights = []; this.lightCount = 0;
  this.occ = new Float32Array(MAX_OCC * 4); this.occCount = 0;       // what the shader gets, see _ground()
  this.occAll = new Float32Array(16 * 4); this.occN = 0; this._od = new Float32Array(16);
  this.probeOn = false; this.probeCol = [0, 0, 0];

  // uniform blocks and scratch
  this.F = new Float32Array(68); this.FV = new Float32Array(16); this.G = new Float32Array(24);
  this._sand = this._ink = 0;
  this.omen = { sand: 0, ink: 0 };                             // what lies over the court, 0 .. 1; see omens.js
  this.Ls = new Float32Array(MAX_L * 8); this.Ln = 0;
  this._w = new Float32Array(MAX_L);
  this._vp = m4.create(); this._shVP = m4.create(); this._shLV = m4.create(); this._stLV = null;
  this._mirVP = m4.create(); this._t = m4.create(); this._t2 = m4.create();
  this._mirR = new Float32Array(4); this._spot = new Float32Array(4);       // part of the view that shows the mirror; the same while looking for it
  this._vmVP = m4.create(); this._cw = m4.create(); this._ident = m4.create();
  this._planes = new Float32Array(24); this._view = new Float32Array(24);
  this._wind = new Float32Array(4); this._snA = 0; this._snB = 0;
  this._axes = new Float32Array(9);
  this._bias = m4.create();
  var bi = this._bias; bi[0] = bi[5] = bi[10] = 0.5; bi[12] = bi[13] = bi[14] = 0.5;
  this._amb = new Float32Array(18);
  this._shTexel = 0; this._shRange = 1;
  this._eye = [0, 0, 0]; this._pix = this._fine = 0; this.ease = 1;      // coarse versions that stray by 1 m are good enough from _pix metres on
  this.iris = 1; this._irisT = 0; this._irisOf = null;

  // targets, made on demand
  this.shT = null; this.shSize = 0; this.shBox = 0;
  this.mirT = null; this.mirPlane = null; this.mirK = 0; this.mirOn = false; this._mirT0 = 0;
  this.sceneT = null; this.bloom = []; this.postW = 0; this.postH = 0; this.postBroken = false;
  this.iconT = null; this.mipT = null;
  /** Screen effects set by the game each frame: chroma 0..1, desat 0..1, blur 0..1, tint [r,g,b,a]. */
  this.screenFx = { chroma: 0, desat: 0, blur: 0, tint: [0, 0, 0, 0] };
  this.firstLook(this.whiteTex); this.firstLook(this.flatTex); this.firstLook(this.blackTex);
  this._rest();
}

/* --------------------------------------------------------------- small GL */

Renderer.prototype._buffer = function (kind, data, use) {
  var gl = this.gl, b = gl.createBuffer();
  this._vao(null);
  gl.bindBuffer(kind, b);
  gl.bufferData(kind, data, use);
  return b;
};

/** Texture of a single colour. */
Renderer.prototype.pixel = function (c) {
  var gl = this.gl, t = gl.createTexture();
  this._tex(0, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(c));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return t;
};

/** Forget what is bound: the UI, the loader and others talk to GL directly between our calls. */
Renderer.prototype._fresh = function () {
  this._pg = null; this._bt.length = 0; this._va = undefined; this._cull = null; this._pass++;
};

/** Leave GL the way outside code expects it. */
Renderer.prototype._rest = function () {
  var gl = this.gl;
  this._vao(null);
  gl.activeTexture(gl.TEXTURE0);
  this._bt.length = 0; this._pg = null;
};

Renderer.prototype._vao = function (v) {
  if (this.vaoExt && this._va !== v) this.vaoExt.bindVertexArrayOES(v);
  this._va = v;
};

/** Bind a texture to a unit and make that unit the active one if anything had to change. */
Renderer.prototype._tex = function (unit, t, cube) {
  if (this._bt[unit] === t || unit >= this.units) return;
  var gl = this.gl;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(cube ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, t);
  this._bt[unit] = t;
};

/** Enable exactly the first n attribute arrays (UI, particles and full-screen passes). */
Renderer.prototype._attribs = function (n) {
  this._vao(null);
  this._mask((1 << n) - 1);
};

Renderer.prototype._mask = function (m) {
  var gl = this.gl, ch = this._am ^ m, i;
  for (i = 0; ch; i++, ch >>= 1) {
    if (!(ch & 1)) continue;
    if ((m >> i) & 1) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i);
  }
  this._am = m;
};

Renderer.prototype._twoSided = function (two) {
  if (this.both) two = true;                                  // the still shadow map: a wall of which one only made the inner side has to stop the sun as well
  if (this._cull === two) return;
  this._cull = two;
  if (two) this.gl.disable(this.gl.CULL_FACE); else this.gl.enable(this.gl.CULL_FACE);
};

/* --------------------------------------------------------------- programs */

Renderer.prototype.program = function (vsSrc, fsSrc, attribs) {
  var gl = this.gl;
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('shader compile failed: ' + log);
    }
    return s;
  }
  var vs = sh(gl.VERTEX_SHADER, vsSrc), fs, i, p;
  try { fs = sh(gl.FRAGMENT_SHADER, fsSrc); } catch (e) { gl.deleteShader(vs); throw e; }
  p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  for (i = 0; i < attribs.length; i++) gl.bindAttribLocation(p, i, attribs[i]);
  gl.linkProgram(p);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    var why = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error('program link failed: ' + why);
  }
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (i = 0; i < n; i++) {
    var info = gl.getActiveUniform(p, i);
    if (!info) continue;
    var name = info.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p: p, u: u, nAttr: attribs.length, stamp: 0, units: 0, mat: null, own: null, bones: null };
};

/** Compile a program of ours and tell its samplers which units they read. */
Renderer.prototype._make = function (src, attribs) {
  var gl = this.gl, U = this.U, p = this.program(src.vs, src.fs, attribs || SH.ATTR), k;
  gl.useProgram(p.p);
  this._pg = p;
  for (k in U) if (p.u[k]) { gl.uniform1i(p.u[k], U[k]); p.units++; }
  this.info.programs++;
  if (p.units > this.info.units) this.info.units = p.units;
  return p;
};

/** Post-processing happens on this tier and has not failed on this device. */
Renderer.prototype._postOn = function (tier) { return TIERS[tier].post && !this.postBroken; };

/** Which program draws this mesh record in this slot. */
Renderer.prototype._options = function (rec, slot, tier) {
  var mt = rec.mat, sc = rec.scene, f = this.failed, sh = mt.sh;
  return {
    vk: rec.vk, pass: PASS[slot], sh: sh, tier: slot === DEPTH ? 1 : tier,
    lmap: rec.lmap, still: !!rec.still,
    top: mt.top && !f.top,
    // the floor maps belong to materials that can get wet; roofs and walls keep out of them
    macro: !!(sc && sc.macro && mt.floor && rec.lmap) && !f.macro,
    planar: slot === PIC && !!(rec.fl & 4 || sh === 'water') && !f.planar,
    paper: slot === PAPER,
    wind: rec.vk === 'R' && mt.wind > 0, flow: rec.vk === 'R' && mt.flow > 0, soft: slot === PIC && rec.late === 2,
    many: rec.small && slot !== DEPTH,
    grading: (slot === PIC || slot === PAPER) && !this._postOn(tier)
  };
};

Renderer.prototype._compile = function (o) {
  var q = SH.plan(o, this.dev), k = SH.key(q), p = this.progs[k];
  if (p) return p;
  try { p = this._make(SH.surface(o, this.dev)); } catch (e) {
    if (typeof console !== 'undefined' && console.warn) console.warn('[shardfall] shader ' + k + ': ' + e.message);
    // drop the most demanding feature and try again; a device that manages none of it still gets a picture
    if (o.planar) { this.failed.planar = true; o.planar = false; }
    else if (o.top && o.macro) { this.failed.top = true; o.top = false; }
    else if (o.macro) { this.failed.macro = true; o.macro = false; }
    else if (o.tier > 0) o.tier--;
    else throw e;
    p = this._compile(o);
  }
  p.still = !!(q.lmap || q.still) && !q.sdep;       // reads only the shadows of moving things
  p.sdep = !!q.sdep;
  this.progs[k] = p;
  return p;
};

Renderer.prototype._progOf = function (rec, slot) {
  if (rec.gen !== this.gen) { rec.gen = this.gen; rec.pg[0] = rec.pg[1] = rec.pg[2] = rec.pg[3] = null; }
  return rec.pg[slot] || (rec.pg[slot] = this._compile(this._options(rec, slot, this.tier)));
};

Renderer.prototype._skyProg = function (sky, simple, grading) {
  var soft = !!sky.tex && sky.tex.w < 3000 && !simple && !grading && this.dev.highp, name = 'sky' + (sky.tex ? 'P' : 'C') + (simple ? 'S' : 'M') + (grading ? 'G' : '') + (soft ? 'C' : '');
  return this.fx1[name] || (this.fx1[name] = this._make(SH.sky({ pano: !!sky.tex, simple: simple, grading: grading, soft: soft }, this.dev), ['aPos']));
};
Renderer.prototype._finalProg = function (tier) {
  var a = TIERS[tier].fxaa, name = a ? 'finalA' : 'final';
  return this.fx1[name] || (this.fx1[name] = this._make(SH.final({ fxaa: a, bloom: true }, this.dev), ['aPos']));
};
/** Small fixed programs: 'down', 'blur', 'copy' (full screen), 'halo', 'particle'. */
Renderer.prototype._fixed = function (name) {
  return this.fx1[name] || (this.fx1[name] = this._make(SH[name](this.dev), name === 'halo' ? ['aPos', 'aCol'] : (name === 'particle' ? ['aPos', 'aUV', 'aCol'] : ['aPos'])));
};

/**
 * Compile what the scene and the given extra mesh records need on a tier, a few milliseconds at a time.
 * Returns true when nothing is left to do.
 */
Renderer.prototype.warm = function (ms, tier, scene, recs) {
  var P = this.P, t0 = P.now(), sc = scene || this.scene, self = this, i, s, q, post, list;
  if (tier === undefined) tier = this.tier;
  function late() { return P.now() - t0 >= ms; }
  this._fresh();
  list = (sc ? sc.statics.concat(sc.pools, sc.parts, sc.swing || []) : []).concat(recs || []);
  for (i = 0; i < list.length; i++) {
    for (s = 0; s < 5; s++) {
      if (s === 4 && !list[i].geo) continue;
      if ((s === SIMPLE && tier === 0) || (s && list[i].mat.sh === 'water') || (s === PAPER && (list[i].vk === 'R' || list[i].small))) continue;
      if (list[i].B && !list[i].small && s !== DEPTH) continue;                   // the joined copy of the large hanging pieces is only for shadows
      q = this._options(list[i], s < 4 ? s : PIC, tier);
      if (s === 4) q.vk = 'R';                                                    // the same things lying about, see _gather()
      if (this.progs[SH.key(SH.plan(q, this.dev))]) continue;
      this._compile(q);
      if (late()) { this._rest(); return false; }
    }
  }
  post = this._postOn(tier);
  var rest = [function () { self._compile(self._options(self._loose().all, DEPTH, tier)); }, function () { self._fixed('particle'); }, function () { self._fixed('copy'); }, function () { if (sc && sc.sky) self._skyProg(sc.sky, false, !post); },
    function () { if (sc && sc.sky && tier) self._skyProg(sc.sky, true, false); }, function () { if (sc && sc.glowCount) self._fixed('halo'); }];
  if (post) rest.push(function () { self._fixed('down'); }, function () { self._fixed('blur'); }, function () { self._finalProg(tier); });
  for (i = 0; i < rest.length; i++) {
    q = this.info.programs;
    rest[i]();
    if (this.info.programs > q && late()) { this._rest(); return false; }
  }
  this._rest();
  return true;
};

/* --------------------------------------------------------------- settings */

/**
 * Quality tier: 0 weak phones (no normal maps, mirror or environment cube, at most 8 texture units, no post-processing),
 * 1 normal phones, 2 strong phones and computers.
 */
Renderer.prototype.setTier = function (t) {
  t = M.clamp(t | 0, 0, 2);
  this._fresh();
  this.tier = t;
  this.gen++;
  this._shadowSize(this.highp ? TIERS[t].moving : 0);
  this.feat.post = this._postOn(t);
  if (!this.feat.post) this._freePost();
  if (this.mirT && this.mirT.w !== TIERS[t].mirW) { this._freeTarget(this.mirT); this.mirT = null; }
  this.mirPlane = null; this.mirK = 0;
  if (this.scene) this.scene.fit(this);
  this._rest();
};

Renderer.prototype.setScene = function (sc) {
  if (!sc.isScene) sc = require('./scene').wrap(this, sc);      // old style { statics, env, center, radius }
  this.scene = sc;
  this.mirPlane = null; this.mirK = 0; this.shBox = 0;
  sc.fit(this);
};

Renderer.prototype._shadowSize = function (n) {
  n = Math.min(n, this.maxTex);
  if (n === this.shSize) return;
  this._freeTarget(this.shT); this.shT = null; this.shSize = 0;
  if (!n) return;
  var t = this.target(n, n, { depth: true, nearest: true });
  if (t.ok) { this.shT = t; this.shSize = n; } else this._freeTarget(t);
};

/* ---------------------------------------------------------------- targets */

/** Render target. o: depth, nearest, mip (power-of-two sizes only), repeat. */
Renderer.prototype.target = function (w, h, o) {
  var gl = this.gl, tex = gl.createTexture(), f = o.nearest ? gl.NEAREST : gl.LINEAR, wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  this._tex(0, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
  var fbo = gl.createFramebuffer(), rb = null, ok, bytes = w * h * 4 * (o.mip ? 4 / 3 : 1), FB = gl.FRAMEBUFFER, RB = gl.RENDERBUFFER;
  gl.bindFramebuffer(FB, fbo);
  gl.framebufferTexture2D(FB, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (o.depth) {
    // 24 bit depth comes only together with a stencil in WebGL1; 16 bit is the fallback
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(RB, rb);
    gl.renderbufferStorage(RB, gl.DEPTH_STENCIL, w, h);
    gl.framebufferRenderbuffer(FB, gl.DEPTH_STENCIL_ATTACHMENT, RB, rb);
    if (gl.checkFramebufferStatus(FB) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.framebufferRenderbuffer(FB, gl.DEPTH_STENCIL_ATTACHMENT, RB, null);
      gl.renderbufferStorage(RB, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(FB, gl.DEPTH_ATTACHMENT, RB, rb);
    }
    bytes += w * h * 4;
  }
  ok = gl.checkFramebufferStatus(FB) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(FB, null);
  this.mem.rt += bytes;
  return { fbo: fbo, tex: tex, rb: rb, w: w, h: h, ok: ok, bytes: bytes };
};

Renderer.prototype._freeTarget = function (t) {
  if (!t) return;
  var gl = this.gl;
  gl.deleteFramebuffer(t.fbo);
  if (t.rb) gl.deleteRenderbuffer(t.rb);
  gl.deleteTexture(t.tex);
  this.mem.rt -= t.bytes;
};

/** A picture that is finished for good needs no depth buffer any more. */
Renderer.prototype.settle = function (t) {
  if (!t.rb) return;
  var gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, null);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteRenderbuffer(t.rb);
  t.rb = null; t.bytes -= t.w * t.h * 4; this.mem.rt -= t.w * t.h * 4;
};

Renderer.prototype._freePost = function () {
  this._freeTarget(this.sceneT);
  for (var i = 0; i < this.bloom.length; i++) this._freeTarget(this.bloom[i]);
  this.sceneT = null; this.bloom.length = 0; this.postW = 0; this.postH = 0;
};

/** Off-screen targets that match the canvas. Returns false when post-processing cannot be used. */
Renderer.prototype._ensurePost = function (w, h) {
  if (!this.feat.post) return false;
  var levels = TIERS[this.tier].wide ? 2 : 1, i, ok, a, b;
  if (this.postW === w && this.postH === h && this.bloom.length === levels * 2) return true;
  this._freePost();
  this.sceneT = this.target(w, h, { depth: true });
  ok = this.sceneT.ok;
  var bw = Math.max(8, Math.round(w / 4)), bh = Math.max(8, Math.round(h / 4));
  for (i = 0; i < levels && ok; i++) {
    a = this.target(bw, bh, {}); b = this.target(bw, bh, {});
    this.bloom.push(a, b);
    ok = a.ok && b.ok;
    bw = Math.max(4, Math.round(bw / 2)); bh = Math.max(4, Math.round(bh / 2));
  }
  if (ok) {
    try { this._finalProg(this.tier); this._fixed('down'); this._fixed('blur'); } catch (e) { ok = false; }
  }
  if (!ok) { this._freePost(); this.postBroken = true; this.feat.post = false; this.gen++; return false; }
  this.postW = w; this.postH = h;
  return true;
};

/**
 * Rebuild the smaller versions of a colour picture in linear light. The driver averages display values, which makes
 * anything with contrast (gravel, bark, snow on rock) too dark in the distance.
 */
Renderer.prototype.mips = function (tex, w, h) {
  var gl = this.gl, T, p, l, a, b;
  this._fresh();
  T = this.mipT || (this.mipT = this.target(512, 512, {}));
  if (!T.ok || w > 1024 || h > 1024) return;
  p = this._fixed('mip');
  this._state();
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  this._use(p);
  this._tex(0, tex);
  gl.activeTexture(gl.TEXTURE0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  for (l = 1; w >> l || h >> l; l++) {
    a = Math.max(1, w >> l); b = Math.max(1, h >> l);
    gl.viewport(0, 0, a, b);
    gl.uniform4f(p.u.uX, 0.5 / Math.max(1, w >> (l - 1)), 0.5 / Math.max(1, h >> (l - 1)), 0, 0);
    this._full();
    gl.copyTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, 0, 0, a, b);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this._rest();
};

/**
 * Look at a new texture once, one pixel of it. The WebKit of an iPhone simulator (iOS 26) loses the picture of a texture that is uploaded now and
 * drawn with only some time later: it stays black for good. Pictures with smaller versions need no such call, making those is a look already.
 */
Renderer.prototype.firstLook = function (tex) {
  var gl = this.gl, T, p;
  this._fresh();
  T = this.mipT || (this.mipT = this.target(512, 512, {}));
  if (!T.ok) return;
  p = this._fixed('mip');
  this._state();
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  this._use(p);
  this._tex(0, tex);
  gl.viewport(0, 0, 1, 1);
  gl.uniform4f(p.u.uX, 0, 0, 0, 0);
  this._full();
  gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this._rest();
};

/** What the renderer itself holds in graphics memory, in bytes (images of asset files: Loader.bytes()). */
Renderer.prototype.memory = function () { return { targets: Math.round(this.mem.rt), buffers: this.mem.buf }; };

/* ----------------------------------------------------- meshes and materials */

/**
 * Material record from a material of an asset file. tex(i) returns the texture of image i or null.
 */
Renderer.prototype.material = function (d, tex) {
  var P = new Float32Array(16), t = d.top, em = d.em || [0, 0, 0], c = d.tint || WHITE, r = d.rough || [0, 0.6], sh = d.sh || 'std';
  // pictures per second that run down a sheet of falling water; files that do not say it have at least the name
  var flow = d.flow === undefined ? (sh === 'leaf' && /^fall/.test(d.name) ? 1.8 : 0) : d.flow;
  function get(i) { return tex && i >= 0 ? tex(i) : null; }
  P[0] = c[0]; P[1] = c[1]; P[2] = c[2]; P[3] = d.metal || 0;
  P[4] = r[0]; P[5] = r[1]; P[6] = d.wet || 0; P[7] = d.cut || 0.5;
  P[8] = em[0]; P[9] = em[1]; P[10] = em[2];
  var tt = t ? get(t.a) : null;
  P[11] = tt ? (t.amt === undefined ? 1 : t.amt) : 0;
  P[12] = t ? t.s || 1 : 1;
  P[13] = d.trans === undefined ? (sh === 'leaf' || sh === 'cloth' ? 0.4 : 0) : d.trans;
  P[14] = d.gear ? 1 : 0; P[15] = d.two ? 1 : 0;
  return {
    name: d.name || '', sh: sh, P: P, two: !!d.two || sh === 'leaf' || sh === 'cloth', wind: d.wind || 0, floor: (d.wet || 0) > 0,
    flow: flow, soft: sh === 'leaf' && !d.wind && (flow > 0 || !d.two),
    a: get(d.a) || this.whiteTex, n: get(d.n) || (sh === 'leaf' ? this.whiteTex : this.flatTex),
    top: P[11] > 0, ta: tt, tn: t ? get(t.n) || this.flatTex : null
  };
};

/**
 * One draw call. rng = byte offset and number of indices at full detail, of two coarser versions and for shadows, where one record can cover
 * the others of its object, whose count is 0 then. Still meshes have no first coarse version; the second is for the mirror. host = record whose
 * buffers it shares. off = how far the coarse versions stray, in metres; stray = the same for the version of still meshes for squares far away, grain =
 * they have one without small pieces for the mirror.
 */
function record(vk, mat, count) {
  return { vk: vk, mat: mat, vbo: null, ibo: null, count: count, rng: new Int32Array([0, count, 0, count, 0, count, 0, count]), host: null, stride: 28, vao: null, q: null, uq: null,
    bb: null, bounds: null, fl: 0, lmap: false, still: false, late: 0, sv: 1, scene: null, gen: 0, pg: [null, null, null, null], bytes: 0, O: null,
    slots: null, part: 0, two: mat.two, seen: true, cells: null, small: false, geo: null, off: null, stray: 0, grain: 0 };
}

/** Upload a mesh decoded by SFA.mesh(). vk: 'R' scene mesh, 'K' skinned, 'N' model part (node index in the lightmap slot). */
Renderer.prototype.packed = function (m, vk, mat) {
  var gl = this.gl, r = record(vk, mat, m.ni);
  r.stride = m.layout.stride;
  r.vbo = this._buffer(gl.ARRAY_BUFFER, m.vb, gl.STATIC_DRAW);
  r.ibo = this._buffer(gl.ELEMENT_ARRAY_BUFFER, m.ib, gl.STATIC_DRAW);
  r.q = new Float32Array(m.q);
  r.uq = new Float32Array([m.us, m.uo[0], m.uo[1], 0]);
  r.bb = r.bounds = m.bb; r.fl = m.fl;
  r.bytes = m.vb.byteLength + m.ib.byteLength;
  this.mem.buf += r.bytes;
  return r;
};

/** Several records over one vertex and index buffer (assets.js). ranges: [{ mat, q, us, uo, rng, two }], see record(). */
Renderer.prototype.bundle = function (m, vk, ranges) {
  var out = [], i, r, g;
  for (i = 0; i < ranges.length; i++) {
    g = ranges[i];
    if (!i) r = this.packed({ layout: m.layout, vb: m.vb, ib: m.ib, ni: g.rng[1], q: g.q, us: g.us, uo: g.uo, bb: null, fl: 1 }, vk, g.mat);
    else { r = record(vk, g.mat, g.rng[1]); r.host = out[0]; r.q = out[0].q; r.uq = new Float32Array([g.us, g.uo[0], g.uo[1], 0]); r.fl = 1; }
    r.rng.set(g.rng); r.two = g.two;
    out.push(r);
  }
  return out;
};

Renderer.prototype.createMesh = function (data) {
  var gl = this.gl, r = record('O', this.oldMat, data.indices.length);
  r.stride = data.stride || 28;
  r.vbo = this._buffer(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
  r.ibo = this._buffer(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
  r.bounds = r.bb = data.bounds;
  r.bytes = data.vertices.byteLength + data.indices.byteLength;
  this.mem.buf += r.bytes;
  return r;
};

Renderer.prototype.deleteMesh = function (r) {
  if (!r || !r.vbo) return;
  var gl = this.gl;
  gl.deleteBuffer(r.vbo); gl.deleteBuffer(r.ibo);
  if (r.vao) { this._vao(null); this.vaoExt.deleteVertexArrayOES(r.vao); }
  r.vbo = r.ibo = r.vao = null; r.count = 0;
  this.mem.buf -= r.bytes; r.bytes = 0;
};

Renderer.prototype._pointers = function (r) {
  var gl = this.gl, s = r.stride, k = r.vk, F = gl.FLOAT, UB = gl.UNSIGNED_BYTE;
  this._mask(k === 'O' && s < 32 ? 7 : MASK[k]);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.ibo);
  gl.bindBuffer(gl.ARRAY_BUFFER, r.vbo);
  if (k === 'O') {
    gl.vertexAttribPointer(0, 3, F, false, s, 0);
    gl.vertexAttribPointer(1, 3, F, false, s, 12);
    gl.vertexAttribPointer(2, 4, UB, true, s, 24);
    if (s >= 32) gl.vertexAttribPointer(5, 4, UB, true, s, 28);
  } else if (k === 'C') {
    gl.vertexAttribPointer(0, 3, F, false, s, 0);
    gl.vertexAttribPointer(1, 3, F, false, s, 12);
    gl.vertexAttribPointer(3, 2, F, false, s, 24);
  } else {
    gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, s, 0);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, s, 8);
    gl.vertexAttribPointer(4, 4, gl.BYTE, true, s, 12);
    gl.vertexAttribPointer(3, 2, gl.SHORT, true, s, 16);
    if (k === 'K') {
      gl.vertexAttribPointer(2, 4, UB, true, s, 20);
      gl.vertexAttribPointer(5, 4, UB, false, s, 24);
      gl.vertexAttribPointer(6, 4, UB, true, s, 28);
    } else {
      gl.vertexAttribPointer(2, 4, UB, true, s, 24);
      if (k === 'N') gl.vertexAttribPointer(5, 4, UB, false, s, 20);
      else gl.vertexAttribPointer(5, 2, gl.UNSIGNED_SHORT, true, s, 20);
    }
  }
};

Renderer.prototype._bind = function (r) {
  r = r.host || r;
  if (!this.vaoExt) { this._pointers(r); return; }
  if (r.vao) { this._vao(r.vao); return; }
  r.vao = this.vaoExt.createVertexArrayOES();
  this._vao(r.vao);
  var keep = this._am;                 // the remembered mask belongs to the default array object
  this._am = 0;
  this._pointers(r);
  this._am = keep;
};

/* ------------------------------------------------------------------ queue */

Renderer.prototype.begin = function () {
  this.objCount = 0; this.lightCount = 0; this.occN = 0; this.probeOn = false;
  if (this.cloth) this.cloth.nv = this.cloth.ni = 0;
};

/** Extra light [r,g,b] on the meshes queued after this call (null = none). */
Renderer.prototype.setProbe = function (rgb) {
  this.probeOn = !!rgb;
  if (rgb) { this.probeCol[0] = rgb[0]; this.probeCol[1] = rgb[1]; this.probeCol[2] = rgb[2]; }
};

Renderer.prototype.addLight = function (x, y, z, radius, r, g, b) {
  if (radius <= 0.01 || !this.highp) return;
  var l = this.lights[this.lightCount];
  if (!l) { l = { p: [0, 0, 0], c: [0, 0, 0], r: 1 }; this.lights[this.lightCount] = l; }
  this.lightCount++;
  l.p[0] = x; l.p[1] = y; l.p[2] = z; l.r = radius; l.c[0] = r; l.c[1] = g; l.c[2] = b;
};

Renderer.prototype.addOccluder = function (x, y, z, radius) {
  var o = this.occN * 4, a = this.occAll;
  if (o >= a.length) return;
  this.occN++;
  a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = radius * radius;
};

/** People darken the ground they stand on. The shader takes a few of them: those nearest to the eye p. */
Renderer.prototype._ground = function (p) {
  var a = this.occAll, w = this._od, out = this.occ, n = this.occN, c, i, k, b, m, x, y, z;
  for (i = 0; i < n; i++) { k = i * 4; x = a[k] - p[0]; y = a[k + 1] - p[1]; z = a[k + 2] - p[2]; w[i] = x * x + y * y + z * z; }
  for (c = 0; c < MAX_OCC; c++) {
    for (i = 0, b = -1, m = 1e8; i < n; i++) if (w[i] < m) { m = w[i]; b = i; }
    if (b < 0) break;
    w[b] = 1e9;
    for (k = 0; k < 4; k++) out[c * 4 + k] = a[b * 4 + k];
  }
  this.occCount = c;
};

function colour(O, i, c) {
  if (c) { O[i] = c[0]; O[i + 1] = c[1]; O[i + 2] = c[2]; O[i + 3] = 1; } else O[i] = O[i + 1] = O[i + 2] = O[i + 3] = 0;      // zeros: like() compares them
}
function sized(a, n) { return a && a.length === n ? a : new Float32Array(n); }
function scaleOf(m) {
  return Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]));
}

/** Next free object of the pool with its options filled in; (x, y, z, rad) = bounding sphere in the world. */
Renderer.prototype._push = function (vk, list, o, x, y, z, rad) {
  var q = this.objs[this.objCount], e = o.em, r = o.rim, O;
  if (!q) q = this.objs[this.objCount] = new Obj();
  this.objCount++;
  q.vk = vk; q.list = list; q.bones = q.rest = q.loose = false; q.off = null; q.far = q.back = 0; q.piece = null;
  q.x = x; q.y = y; q.z = z; q.rad = rad;
  q.vm = q.view = !!o.vm;
  q.cast = !q.vm && (o.shadow === undefined || o.shadow > 0);
  q.draw = o.shadow !== 2;
  q.ghost = o.ghost === undefined ? 1 : o.ghost;
  q.paper = o.fold > 0 || q.ghost < 1;
  if (this.probeOn) { q.ex = this.probeCol[0]; q.ey = this.probeCol[1]; q.ez = this.probeCol[2]; } else { q.ex = 0; q.ey = 0; q.ez = 0; }
  O = q.O;
  O[7] = o.gloss || 0; O[11] = o.flash || 0; O[15] = o.fold || 0; O[19] = q.ghost; O[23] = o.seed || 3.7;
  colour(O, 24, o.tint); colour(O, 28, o.metalTint);
  O[32] = e ? e[0] : 0; O[33] = e ? e[1] : 0; O[34] = e ? e[2] : 0; O[35] = o.glow === undefined ? 1 : o.glow;
  O[36] = r ? r[0] : 0; O[37] = r ? r[1] : 0; O[38] = r ? r[2] : 0;
  return q;
};

/** Three rows of (matrix at m[a] x dequantisation e) into B[d]. */
function rows(B, d, m, a, e) {
  for (var i = 0, f = e[3]; i < 3; i++, d += 4, a++) {
    B[d] = m[a] * f; B[d + 1] = m[a + 4] * f; B[d + 2] = m[a + 8] * f;
    B[d + 3] = m[a] * e[0] + m[a + 4] * e[1] + m[a + 8] * e[2] + m[a + 12];
  }
}

Renderer.prototype.drawModel = function (model, mat, o) {
  if (!model) return null;
  o = o || NO_OPTS;
  var c = model.ctr, L = model.batches, pose = o.pose || model.bind, i, j, q;
  q = this._push('N', L, o, mat[0] * c[0] + mat[4] * c[1] + mat[8] * c[2] + mat[12], mat[1] * c[0] + mat[5] * c[1] + mat[9] * c[2] + mat[13],
    mat[2] * c[0] + mat[6] * c[1] + mat[10] * c[2] + mat[14], model.rad * scaleOf(mat));
  q.m.set(mat);
  q.off = model.off; q.rest = !o.pose;
  // rows of (node matrix x dequantisation) for every node; records of one part share them
  for (i = 0; i < L.length; i++) {
    if (i && L[i].part === L[i - 1].part) continue;
    var slots = L[i].slots, B = q.B[L[i].part] = sized(q.B[L[i].part], slots.length * 12);
    for (j = 0; j < slots.length; j++) rows(B, j * 12, pose, slots[j].node * 16, slots[j].q);
  }
  q.bones = true;
  return q;
};

Renderer.prototype.drawSkin = function (skin, bones, o) {
  if (!skin) return null;
  o = o || NO_OPTS;
  // the hips carry the body: joint 0 applied to its own bind position
  var h = skin.hip, x = bones[0] * h[0] + bones[1] * h[1] + bones[2] * h[2] + bones[3], y = bones[4] * h[0] + bones[5] * h[1] + bones[6] * h[2] + bones[7],
    z = bones[8] * h[0] + bones[9] * h[1] + bones[10] * h[2] + bones[11], n = skin.joints * 12, i, B;
  var q = this._push('K', skin.batches, o, x, y, z, skin.rad);
  q.off = skin.off;
  m4.identity(q.m);
  B = q.B[0] = sized(q.B[0], n);
  if (bones.length === n) B.set(bones); else for (i = 0; i < n; i++) B[i] = bones[i];
  q.bones = true;
  if (q.draw && !q.vm && !(o.fold > 0.6)) this.addOccluder(x, y - h[1] * 0.62, z, 0.36);
  return q;
};

var CLOTH_V = 2400, CLOTH_I = 9000;     // room for the cloth strips of a frame: corners and indices

function like(a, b) {
  for (var i = 23; i < 39; i++) if (a.O[i] !== b.O[i]) return false;
  return a.O[7] === b.O[7] && a.O[11] === b.O[11] && a.O[15] === b.O[15] && a.O[19] === b.O[19] && a.cast === b.cast && a.draw === b.draw && a.vm === b.vm && a.ex === b.ex && a.ey === b.ey && a.ez === b.ez;
}

/** All strips of a frame lie in one buffer, which is sent once. Strips that follow each other and look alike, as the two ends of a scarf do, are one draw call. */
Renderer.prototype.drawCloth = function (strip, o) {
  var C = this.cloth, gl = this.gl, r = strip._r, n = strip.n, m = strip.idx.length, i, j, k, l, q, s, x, y, z;
  if (!C) {
    C = this.cloth = { nv: 0, ni: 0, data: new Float32Array(CLOTH_V * 8), idx: new Uint16Array(CLOTH_I), v: null, i: null, host: record('C', this.clothMat, 0) };
    C.host.stride = 32; C.host.vbo = gl.createBuffer(); C.host.ibo = gl.createBuffer();
  }
  if (C.nv + n > CLOTH_V || C.ni + m > CLOTH_I) return null;
  if (!r || r.host !== C.host) {
    r = strip._r = record('C', strip.mat || this.clothMat, m);
    r.host = C.host; r.list = [r];
  }
  var d = C.data, p = strip.pos, e = strip.nrm, t = strip.uv, a = 1e9, b = 1e9, c = 1e9, A = -1e9, B = -1e9, D = -1e9;
  for (i = 0, k = C.nv * 8, j = 0; i < n; i++, k += 8, j += 3) {
    x = p[j]; y = p[j + 1]; z = p[j + 2];
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = e[j]; d[k + 4] = e[j + 1]; d[k + 5] = e[j + 2]; d[k + 6] = t[i * 2]; d[k + 7] = t[i * 2 + 1];
    if (x < a) a = x; if (y < b) b = y; if (z < c) c = z; if (x > A) A = x; if (y > B) B = y; if (z > D) D = z;
  }
  for (i = 0, k = C.ni; i < m; i++) C.idx[k + i] = strip.idx[i] + C.nv;
  q = this._push('C', r.list, o || NO_OPTS, (a + A) / 2, (b + B) / 2, (c + D) / 2, Math.max(A - a, B - b, D - c) * 0.87);
  m4.identity(q.m);
  C.nv += n; C.ni += m;
  l = this.objCount > 1 ? this.objs[this.objCount - 2] : null;
  if (l && l.vk === 'C' && l.list[0].mat === r.mat && like(l, q)) {
    x = q.x - l.x; y = q.y - l.y; z = q.z - l.z; s = Math.sqrt(x * x + y * y + z * z);
    if (s < 2) {
      this.objCount--;
      l.x += x / 2; l.y += y / 2; l.z += z / 2; l.rad = Math.max(l.rad, q.rad) + s / 2;
      r = l.list[0]; r.rng[1] += m; r.rng[3] = r.rng[5] = r.rng[7] = r.rng[1];
      return l;
    }
  }
  r.rng[0] = r.rng[2] = r.rng[4] = r.rng[6] = k * 2; r.rng[1] = r.rng[3] = r.rng[5] = r.rng[7] = m;
  return q;
};

Renderer.prototype._sendCloth = function () {
  var C = this.cloth, gl = this.gl;
  if (!C || !C.nv) return;
  if (!C.v || C.v.length !== C.nv * 8) C.v = C.data.subarray(0, C.nv * 8);
  if (!C.i || C.i.length !== C.ni) C.i = C.idx.subarray(0, C.ni);
  this._vao(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, C.host.vbo); gl.bufferData(gl.ARRAY_BUFFER, C.v, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, C.host.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, C.i, gl.DYNAMIC_DRAW);
};

/** Forget a cloth strip: its material may change. */
Renderer.prototype.dropCloth = function (strip) { if (strip) strip._r = null; };

var _old = { shadow: 1, tint: null, gloss: 0, flash: 0, em: null, metalTint: null };
Renderer.prototype.draw = function (mesh, mat, flags, tint, rim, flash) {
  if (!mesh) return;
  if (flags === undefined) flags = 1;
  var o = _old, q;
  o.shadow = flags & 4 ? 2 : (flags & 1);
  o.flash = flash ? flash[3] * 0.7 : 0;
  if (mesh.old) mesh = mesh.old;                          // handle of Assets.weapon() without its real model yet
  if (mesh.model) {
    o.tint = mesh.tint; o.metalTint = mesh.metalTint; o.em = mesh.em; o.gloss = mesh.gloss || 0;
    q = this.drawModel(mesh.model, mat, o);
  } else {
    if (!mesh.count) return;
    o.tint = tint || null; o.metalTint = null; o.em = null; o.gloss = (rim || 0) * 0.5;
    var b = mesh.bounds, x = (b[0] + b[3]) / 2, y = (b[1] + b[4]) / 2, z = (b[2] + b[5]) / 2, dx = b[3] - x, dy = b[4] - y, dz = b[5] - z;
    q = this._push('O', null, o, mat[0] * x + mat[4] * y + mat[8] * z + mat[12], mat[1] * x + mat[5] * y + mat[9] * z + mat[13],
      mat[2] * x + mat[6] * y + mat[10] * z + mat[14], Math.sqrt(dx * dx + dy * dy + dz * dz) * scaleOf(mat));
    q.one[0] = mesh; q.list = q.one;
    q.m.set(mat);
  }
  if (flags & 2) { q.vm = true; q.cast = false; }        // first-person pass, but with a world-space matrix
};

/* -------------------------------------------------------- per-frame set-up */

/** Six planes, inside is positive: rows of the matrix combined. R = part of the picture that matters, x0 y0 x1 y1 in -1..1. */
function frustum(out, m, R) {
  for (var i = 0; i < 6; i++) {
    var a = i >> 1, s = i & 1 ? -1 : 1, e = R && i < 4 ? R[a + (i & 1 ? 2 : 0)] * -s : 1, o = i * 4, x = e * m[3] + s * m[a], y = e * m[7] + s * m[4 + a], z = e * m[11] + s * m[8 + a], w = e * m[15] + s * m[12 + a];
    var l = 1 / Math.sqrt(x * x + y * y + z * z);
    out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = w * l;
  }
}
function boxIn(p, b) {
  for (var o = 0; o < 24; o += 4) {
    if (p[o] * (p[o] > 0 ? b[3] : b[0]) + p[o + 1] * (p[o + 1] > 0 ? b[4] : b[1]) + p[o + 2] * (p[o + 2] > 0 ? b[5] : b[2]) + p[o + 3] < 0) return false;
  }
  return true;
}
/** Can the shadow of a ball, swept away from the sun s down to the ground, reach the view? */
function shadeIn(p, q, s) {
  var t = Math.max(q.y + q.rad + 1, 0) / Math.max(s[1], 0.12), o, d;
  for (o = 0; o < 24; o += 4) {
    d = p[o] * q.x + p[o + 1] * q.y + p[o + 2] * q.z + p[o + 3] + q.rad;
    if (d < 0 && d < t * (p[o] * s[0] + p[o + 1] * s[1] + p[o + 2] * s[2])) return false;
  }
  return true;
}
function ballIn(p, q) {
  for (var o = 0; o < 24; o += 4) if (p[o] * q.x + p[o + 1] * q.y + p[o + 2] * q.z + p[o + 3] < -q.rad) return false;
  return true;
}

/**
 * The brightest lights at a point go into L (8 floats each); returns how many. kind: 1 = lamps give all their light, 2 = only their glints.
 * The weakest ones fade as the first one that found no room catches up, so nothing pops while walking.
 */
Renderer.prototype._pick = function (L, x, y, z, lamps, reach, kind) {
  var w = this._w, n = 0, out = 0, k0 = kind === 2 ? 1 : this.scene.lampK, i, j, k, l, s, src, len, dx, dy, dz, d2, a, f;
  for (s = 0; s < 2; s++) {
    src = s ? this.lights : lamps; len = s ? this.lightCount : (lamps ? lamps.length : 0);
    for (i = 0; i < len; i++) {
      l = src[i];
      dx = l.p[0] - x; dy = l.p[1] - y; dz = l.p[2] - z;
      d2 = Math.max(dx * dx + dy * dy + dz * dz - reach * reach, 0);
      a = 1 - d2 / (l.r * l.r);
      if (a <= 0) continue;
      a = (l.c[0] + l.c[1] + l.c[2]) * a * a / (s ? 1 : d2 + 0.3);
      if (a < 0.004) continue;
      if (n === MAX_L) out = Math.max(out, Math.min(a, w[n - 1]));
      for (j = n; j > 0 && w[j - 1] < a; j--) {
        if (j < MAX_L) { w[j] = w[j - 1]; for (k = 0; k < 8; k++) L[j * 8 + k] = L[(j - 1) * 8 + k]; }
      }
      if (j >= MAX_L) continue;
      w[j] = a;
      if (n < MAX_L) n++;
      k = j * 8; f = s ? 1 : l.now * k0;
      L[k] = l.p[0]; L[k + 1] = l.p[1]; L[k + 2] = l.p[2]; L[k + 3] = 1 / (l.r * l.r);
      L[k + 4] = l.c[0] * f; L[k + 5] = l.c[1] * f; L[k + 6] = l.c[2] * f; L[k + 7] = s ? 0 : kind;
    }
  }
  for (j = 0; out > 0 && j < n; j++) {
    f = Math.min(1, (w[j] - out) / (w[j] * 0.35));
    for (k = 4; k < 7; k++) L[j * 8 + k] *= f;
  }
  return n;
};

/** Light for one object: ambient cube, sun visibility and nearest lamps at a point. */
Renderer.prototype._lightObj = function (q, x, y, z) {
  var sc = this.scene, a = this._amb, O = q.O, i;
  sc.probe(a, x, y, z);
  for (i = 0; i < 6; i++) { O[i * 4] = a[i * 3] + q.ex; O[i * 4 + 1] = a[i * 3 + 1] + q.ey; O[i * 4 + 2] = a[i * 3 + 2] + q.ez; }
  q.sv = sc.sunVis(x, y, z);
  O[39] = this._pick(q.L, x, y, z, sc.lights, Math.min(q.rad, 1.2), 1);
};

/** World matrices and light of everything queued. */
Renderer.prototype._resolve = function (cam) {
  var cw = this._cw, R = cam.right, T = cam.up, F = cam.fwd, p = cam.pos, i, q;
  cw[0] = R[0]; cw[1] = R[1]; cw[2] = R[2]; cw[3] = 0; cw[4] = T[0]; cw[5] = T[1]; cw[6] = T[2]; cw[7] = 0;
  cw[8] = -F[0]; cw[9] = -F[1]; cw[10] = -F[2]; cw[11] = 0; cw[12] = p[0]; cw[13] = p[1]; cw[14] = p[2]; cw[15] = 1;
  this._addDyn();
  for (i = 0; i < this.objCount; i++) {
    q = this.objs[i];
    if (q.view) { m4.multiply(q.m, cw, q.m); q.view = false; }
    if (q.vm) this._lightObj(q, p[0] + F[0] * 0.4, p[1] + F[1] * 0.4 - 0.1, p[2] + F[2] * 0.4);
    else if (q.draw) this._lightObj(q, q.x, q.y, q.z);
  }
};

/** Hanging bells, wheels and lanterns of the scene take their matrices from props.js. */
Renderer.prototype._addDyn = function () {
  var sc = this.scene, L = sc.dynList, i, d, q, c, m;
  for (i = 0; i < L.length; i++) {
    d = L[i]; m = sc._matOf(d); c = d.ctr;
    q = this._push('R', d.parts, d.opts, m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13],
      m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14], d.rad);
    q.m.set(m); q.off = d.off;
    if (sc.swing) q.piece = d;
    d.q = q;
    if (d.light) q.O[35] = d.light.now;
  }
};

/** Frame constants for one point of view (see FRAME in shaders.js). */
Renderer.prototype._block = function (ex, ey, ez, w, h, post) {
  var F = this.F, V = this.FV, sc = this.scene, e = sc.env, f = e.fog, s = e.sunDir, g = e.grade, r = sc.macroRect, i;
  var den = f.den * Math.exp(-(ey - f.h0) * f.hf);
  F[0] = ex; F[1] = ey; F[2] = ez; F[3] = e.exposure;
  F[4] = s[0]; F[5] = s[1]; F[6] = s[2]; F[7] = sc.lmRange;
  F[8] = e.sunCol[0]; F[9] = e.sunCol[1]; F[10] = e.sunCol[2]; F[11] = Math.max(lum(e.sky) * 0.55, 0.001);
  F[12] = f.col[0]; F[13] = f.col[1]; F[14] = f.col[2]; F[15] = den;
  F[16] = f.sunCol[0]; F[17] = f.sunCol[1]; F[18] = f.sunCol[2]; F[19] = f.hf;
  F[20] = this.time % 1000; F[21] = post ? 1 : 0; F[22] = this.Ln; F[23] = f.max;
  F[32] = 1 / w; F[33] = 1 / h; F[34] = 0; F[35] = 0;
  F[36] = r[0]; F[37] = r[1]; F[38] = 1 / (r[2] - r[0]); F[39] = 1 / (r[3] - r[1]);
  F[40] = g.sat * (sc.calm ? 1 - this._ink * 0.96 : 1); F[41] = g.con; F[42] = 0; F[43] = sc.calm ? this._sand - this._ink : 0;
  F[47] = this.occCount;
  for (i = 0; i < 3; i++) {
    F[44 + i] = g.tint[i]; F[48 + i] = sc.room[i]; F[52 + i] = sc.room[3 + i]; F[56 + i] = sc.eye[i]; F[60 + i] = e.sky[i]; F[64 + i] = sc.lmRange * sc.lmTint[i];
  }
  F[51] = sc.roomOn ? 1 : 0; F[59] = SH.ENC / e.exposure;
  V[0] = ex; V[1] = ey; V[2] = ez;
  V[4] = F[12]; V[5] = F[13]; V[6] = F[14]; V[7] = den;
  V[8] = F[16]; V[9] = F[17]; V[10] = F[18]; V[11] = f.hf;
  V[12] = s[0]; V[13] = s[1]; V[14] = s[2]; V[15] = f.max;
  this._breeze();
  this._pass++;
};

/**
 * An omen changes the air and the light of the court; everything else reads them from the scene as always. The still air is kept
 * beside it and comes back with the last grain. A court without an omen costs one comparison.
 */
Renderer.prototype._omens = function (sc) {
  var e = sc.env, f = e.fog, k = this._sand = sc.files || sc.world ? this.omen.sand : 0, i, c, d = this._ink = sc.files || sc.world ? this.omen.ink : 0, m = Math.max(k, d), b = sc.calm, s, l;
  if (!m && !b) return;
  if (!b) b = sc.calm = { col: f.col.slice(0), sunCol: f.sunCol.slice(0), den: f.den, hf: f.hf, max: f.max, sun: e.sunCol.slice(0), own: [f.col, f.sunCol, e.sunCol] };
  if (!m) { f.col = b.own[0]; f.sunCol = b.own[1]; e.sunCol = b.own[2]; f.den = b.den; f.hf = b.hf; f.max = b.max; sc.calm = null; return; }
  if (!this._air) this._air = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  c = this._air; s = 0.42 / e.exposure; l = 1 - 0.72 * k - 0.45 * d;
  for (i = 0; i < 3; i++) {
    c[0][i] = b.col[i] + (SANDY[i] * s - b.col[i]) * k; c[1][i] = b.sunCol[i] + (SANDY[i] * s * 1.7 - b.sunCol[i]) * k;
    c[2][i] = b.sun[i] * l;
  }
  f.col = c[0]; f.sunCol = c[1]; e.sunCol = c[2];
  // eleven metres: a figure is a shadow; six: one sees whom one faces
  f.den = b.den + (0.15 - b.den) * k * k + 0.006 * d; f.hf = b.hf * (1 - k) + 0.012 * k; f.max = b.max + (1 - b.max) * k;
};
var SANDY = [0.72, 0.39, 0.17];

/** A material's sway is given in metres for a breeze of 3 m/s. */
Renderer.prototype._breeze = function () {
  var w = this.scene.env.wind;
  this._wind[0] = w[0] / 3; this._wind[2] = w[1] / 3; this._wind[3] = this.time % 3600;
};

/** Shadow parameters of the frame block; false switches a map off. Biases are lengths turned into map depth. */
Renderer.prototype._shadowBlock = function (moving, still) {
  var F = this.F, st = this.scene.still, n = this.shSize || 1;
  F[24] = n; F[25] = 1 / n; F[26] = moving ? 1 : 0; F[27] = moving ? (0.014 + this._shTexel * 1.3) / this._shRange : 0;
  this._stLV = st ? st.lv : this._ident;
  F[28] = st ? st.t.w : 1; F[29] = 1 / F[28]; F[30] = still && st ? 1 : 0; F[31] = st ? (0.03 + st.texel * 1.4) / st.range : 0;
  this._snA = this._shTexel * 0.8; this._snB = Math.max(st ? st.texel * 1.1 : 0, this._shTexel * 1.2);
  this._pass++;
};

/** Make a program current and give it the constants of this pass once. */
Renderer.prototype._use = function (p) {
  var gl = this.gl, u = p.u;
  if (this._pg !== p) { gl.useProgram(p.p); this._pg = p; }
  if (p.stamp === this._pass) return;
  p.stamp = this._pass;
  p.mat = null; p.own = null;
  if (u.uF) gl.uniform4fv(u.uF, this.F);
  if (u.uFV) gl.uniform4fv(u.uFV, this.FV);
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, this._vp);
  if (u.uLV) gl.uniformMatrix4fv(u.uLV, false, this._shLV);
  if (u.uSV) gl.uniformMatrix4fv(u.uSV, false, this._stLV);
  if (u.uSN) { var s = this.scene.env.sunDir; gl.uniform4f(u.uSN, s[0], s[1], s[2], p.still ? this._snA : this._snB); }
  if (u.uRV) gl.uniformMatrix4fv(u.uRV, false, this._mirVP);
  if (u.uL) gl.uniform4fv(u.uL, this.Ls);
  if (u.uOc) gl.uniform4fv(u.uOc, this.occ);
  if (u.uPk) gl.uniform4fv(u.uPk, this.scene ? this.scene.Pk : CALM);
};

/** Draw one mesh record. q = queued object, or null for the still parts of the scene. */
Renderer.prototype._one = function (rec, slot, q, bones) {
  var lod = slot === DEPTH ? 6 : (slot === SIMPLE ? (q ? q.back * 2 : 4) : (q ? q.far * 2 : 0)), count = rec.rng[lod + 1];
  if (!count) return;
  var gl = this.gl, p = this._progOf(rec, slot), u = p.u, mt = rec.mat, U = this.U;
  this._use(p);
  if (p.mat !== mt) {
    p.mat = mt;
    if (u.uP) gl.uniform4fv(u.uP, mt.P);
    if (u.uWind) gl.uniform4f(u.uWind, this._wind[0] * mt.wind, 0, this._wind[2] * mt.wind, this._wind[3]);
    if (u.uFlow) gl.uniform1f(u.uFlow, this.time * mt.flow % 1);
  }
  if (u.tA) this._tex(U.tA, mt.a);
  if (u.tN) this._tex(U.tN, mt.n);
  if (u.tTA) this._tex(U.tTA, mt.ta);
  if (u.tTN) this._tex(U.tTN, mt.tn);
  if (u.uQ) gl.uniform4fv(u.uQ, rec.q);
  if (u.uUQ) gl.uniform4fv(u.uUQ, rec.uq);
  if (this.dev.few && mt.sh !== 'water') {          // these two share a unit there
    if (u.tM) this._tex(U.tM, this.scene.macro || this.blackTex);
    if (u.tDep) this._tex(U.tDep, this.scene.still ? this.scene.still.t.tex : this.whiteTex);
  }
  // matrices and light are the same for all records of an object
  if (!q || p.own !== q || p.bones !== bones) {
    p.own = q; p.bones = bones;
    if (u.uM) gl.uniformMatrix4fv(u.uM, false, q ? q.m : this._ident);
    if (u.uB) gl.uniform4fv(u.uB, bones);
    if (u.uO) {
      var O = q ? q.O : rec.O;
      // where the still shadow map is read per pixel, the object's own visibility must not count twice
      O[3] = p.sdep ? 1 : (q ? q.sv : rec.sv);
      if (!q) O[39] = this.Ln;
      gl.uniform4fv(u.uO, O);
      if (u.uL && q) gl.uniform4fv(u.uL, q.L);
    }
  }
  this._twoSided(slot === DEPTH ? rec.two : mt.two);
  this._bind(rec);
  gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, rec.rng[lod]);
  this.info.draws++; this.info.tris += count / 3;
};

/**
 * Draw a still mesh. Merged ones know which triangles lie in which part of the court: draw the squares inside the view, skipping gaps that are
 * worth a call of their own. which: 0 = all triangles, 1, 2 = those that can show in a mirror; low = nothing below this height matters.
 * Another list stands in for squares that are far enough away, if that saves more than a call is worth: a coarse one, in the mirror one without small pieces.
 */
var GAP = 1800, WORTH = 6600;            // corners of triangles
Renderer.prototype._still = function (rec, slot, which, low) {
  var c = rec.cells, i, n = 0, q, b, l = which ? 4 : 3, far = slot === PIC ? rec.stray * this._pix : (which === 1 ? rec.grain * this._fine : 0);
  if (!c) { this._one(rec, slot, null, null); return; }
  for (i = 0; i < c.length; i++) {
    q = c[i]; b = which ? q.mb : q.bb; q.on = 0;
    if (!q.n[which] || b[4] < low || !boxIn(this._planes, b)) continue;
    q.on = 1;
    if (far && beyond(b, this._eye, far)) { q.on = 2; n += q.n[which] - q.n[l]; }
  }
  n = n > WORTH ? 1 : 2;
  this._squares(rec, slot, which, 1, n);
  if (n === 1) this._squares(rec, slot, l, 2, 2);
};
/** Draw list l of the squares marked a to z. */
Renderer.prototype._squares = function (rec, slot, l, a, z) {
  var c = rec.cells, k = slot === DEPTH ? 6 : (slot === SIMPLE ? 4 : 0), g = rec.rng, at = -1, end = 0, i, q;
  for (i = 0; i < c.length; i++) {
    q = c[i];
    if (q.on < a || q.on > z || !q.n[l]) continue;
    if (at >= 0 && q.at[l] - end > GAP) { g[k] = at * 2; g[k + 1] = end - at; this._one(rec, slot, null, null); at = -1; }
    if (at < 0) at = q.at[l];
    end = q.at[l] + q.n[l];
  }
  if (at >= 0) { g[k] = at * 2; g[k + 1] = end - at; this._one(rec, slot, null, null); }
};
/** Is a box farther from a point than d? */
function beyond(b, p, d) {
  var x = Math.max(b[0] - p[0], p[0] - b[3], 0), y = Math.max(b[1] - p[1], p[1] - b[4], 0), z = Math.max(b[2] - p[2], p[2] - b[5], 0);
  return x * x + y * y + z * z > d * d;
}

/**
 * Version of an object for an eye at p: a coarse one will do where it is not off by more than about a line of the picture; k = distance at which 1 m
 * is as much, see _pix. The version for shadows has the best outline for its size but smears the picture along the seams of the clothes: good enough
 * for a figure in the floor that is some thirty lines tall.
 */
function detail(q, p, k, floor) {
  var x = q.x - p[0], y = q.y - p[1], z = q.z - p[2], d = Math.sqrt(x * x + y * y + z * z) - q.rad * 0.5;
  return q.off && q.off[0] ? (q.off[1] * k < d ? (floor && q.list.length === 1 && q.rad * k < d * 10 ? 3 : 2) : (q.off[0] * k < d ? 1 : 0)) : 0;
}

Renderer.prototype._obj = function (q, slot) {
  var L = q.list, i;
  if (q.paper && slot === PIC) slot = PAPER;
  for (i = 0; i < L.length; i++) this._one(L[i], slot, q, q.bones ? q.B[L[i].part] : null);
};

/** Textures that stay bound for a whole pass. */
Renderer.prototype._sceneTex = function () {
  var sc = this.scene, U = this.U;
  this._tex(U.tL, sc.lm || this.whiteTex);
  this._tex(U.tS, sc.sun || this.whiteTex);
  this._tex(U.tM, sc.macro || this.blackTex);
  this._tex(U.tShd, this.shT ? this.shT.tex : this.whiteTex);
  if (this.tier > 0) {
    this._tex(U.tDep, sc.still ? sc.still.t.tex : this.whiteTex);
    this._tex(U.tC, sc.cube, true);                       // null only while the cube itself is being made
    this._tex(U.tR, this.mirT ? this.mirT.tex : this.blackTex);
  }
};

/** Tiling ripple pattern for water: slope, height, foam cells. */
Renderer.prototype.rippleTex = function () { return this._ripples || (this._ripples = require('./scene').ripples(this)); };

/* ----------------------------------------------------------------- passes */

/**
 * Shadows of everything that moves. The box follows the casters near the camera and snaps to whole texels,
 * so edges stand still while the camera moves.
 */
Renderer.prototype._movingPass = function (cam) {
  var gl = this.gl, sc = this.scene, i, q, n = 0, reach, x, y, d, x0 = 0, y0 = 0, x1 = 0, y1 = 0, d1 = 0, b = sc.basis, size = 0, px = cam.pos[0], py = cam.pos[1], pz = cam.pos[2];
  this._shTexel = 0; this._shRange = 1;
  if (!this.shT) return false;
  for (reach = 34; reach > 8; reach *= 0.62) {
    x0 = y0 = 1e9; x1 = y1 = d1 = -1e9; n = 0;
    for (i = 0; i < this.objCount; i++) {
      q = this.objs[i];
      if (!q.cast || q.ghost < 1) continue;
      x = q.x - px; y = q.y - py; d = q.z - pz; d = x * x + y * y + d * d;
      if (d > reach * reach) continue;
      if (q.rad < 0.25 && d > 49) { q.cast = false; continue; }                  // a dart on the ground seven metres away
      n++;
      x = b[0] * q.x + b[1] * q.y + b[2] * q.z; y = b[3] * q.x + b[4] * q.y + b[5] * q.z; d = b[6] * q.x + b[7] * q.y + b[8] * q.z;
      x0 = Math.min(x0, x - q.rad); x1 = Math.max(x1, x + q.rad); y0 = Math.min(y0, y - q.rad); y1 = Math.max(y1, y + q.rad);
      d1 = Math.max(d1, d + q.rad);
    }
    if (!n) break;
    size = Math.max(x1 - x0, y1 - y0) * 1.03 + 0.2;
    if (size < 24) break;
  }
  if (!n && !sc.casters.length) return false;
  if (sc.casters.length) {       // moving parts of the court itself (cloth in the wind)
    if (!n) { x0 = x1 = b[0] * px + b[1] * py + b[2] * pz; y0 = y1 = b[3] * px + b[4] * py + b[5] * pz; d1 = -1e9; }
    size = Math.max(size, 22);
    d1 = Math.max(d1, sc.casterTop);
  }
  // sizes in fixed steps, with some slack before shrinking again
  var step = 3.2;
  while (step < size) step *= 1.3;
  if (this.shBox > step && this.shBox < step * 1.75) step = this.shBox;
  this.shBox = step;
  var tx = step / this.shSize, cx = Math.floor((x0 + x1) / 2 / tx) * tx, cy = Math.floor((y0 + y1) / 2 / tx) * tx;
  this._shTexel = tx; this._shRange = 48;
  // light space: x, y across the map, depth grows away from the sun
  var v = this._shVP, k = 2 / step, z = 2 / this._shRange;
  v[0] = b[0] * k; v[4] = b[1] * k; v[8] = b[2] * k; v[12] = -cx * k;
  v[1] = b[3] * k; v[5] = b[4] * k; v[9] = b[5] * k; v[13] = -cy * k;
  v[2] = -b[6] * z; v[6] = -b[7] * z; v[10] = -b[8] * z; v[14] = (d1 + 0.5) * z - 1;
  v[3] = v[7] = v[11] = 0; v[15] = 1;
  m4.multiply(this._shLV, this._bias, v);

  gl.bindFramebuffer(gl.FRAMEBUFFER, this.shT.fbo);
  gl.viewport(0, 0, this.shSize, this.shSize);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  this._vp.set(v);
  this._pass++;
  frustum(this._planes, v);
  var before = this.info.draws, small = false, C = this.cloth, r = null;
  for (i = 0; i < this.objCount; i++) {
    q = this.objs[i];
    d = q.cast && q.ghost === 1 && ballIn(this._planes, q) && shadeIn(this._view, q, sc.env.sunDir);
    if (q.piece) q.piece.on = d;
    else if (!d) continue;
    else if (q.loose) small = true;
    else if (q.vk === 'C') {            // strips of cloth lie one behind the other in one buffer: one call for as many as follow each other
      n = q.list[0].rng;
      if (r && r[6] + r[7] * 2 === n[6]) r[7] += n[7]; else { if (r) this._one(C.host, DEPTH, null, null); r = C.host.rng; r[6] = n[6]; r[7] = n[7]; }
    } else this._obj(q, DEPTH);
  }
  if (r) this._one(C.host, DEPTH, null, null);
  if (small) this._one(this.loose.all, DEPTH, null, null);
  if (sc.swing) this._swing(sc);
  for (i = 0; i < sc.casters.length; i++) if (boxIn(this._planes, sc.casters[i].bb)) this._still(sc.casters[i], DEPTH, 0, -1e9);
  this.info.shadow = this.info.draws - before;
  return true;
};

/** The shadows of everything that hangs or turns in a court, in one call. Pieces whose shadow cannot be seen shrink to a point. */
Renderer.prototype._swing = function (sc) {
  var L = sc.swing, i, j, d, S, B, any;
  for (i = 0; i < L.length; i++) {
    if (!i || L[i].part !== L[i - 1].part) {
      S = L[i].slots; B = L[i].B; any = false;
      for (j = 0; j < S.length; j++) {
        d = sc.dynList[S[j].node];
        if (d.on) { any = true; rows(B, j * 12, sc._matOf(d), 0, S[j].q); } else rows(B, j * 12, NONE, 0, S[j].q);
      }
    }
    if (any) this._one(L[i], DEPTH, null, B);
  }
};

function within(q, p, r) { var x = q.x - p[0], y = q.y - p[1], z = q.z - p[2]; return x * x + y * y + z * z < r * r; }

/** Adds the light around a small thing to the six colours of O, that of lamps close to it included. Returns how bright it is. */
var _e = new Float32Array(3);
function gather(q, O) {
  var L = q.L, i, j, k, x, y, z, w, s = 0;
  _e[0] = _e[1] = _e[2] = 0;
  for (j = 0; j < q.O[39] * 8; j += 8) {
    x = L[j] - q.x; y = L[j + 1] - q.y; z = L[j + 2] - q.z;
    x = Math.max(x * x + y * y + z * z, 0.12); w = Math.max(1 - x * L[j + 3], 0);
    w = L[j + 7] > 1.5 ? 0 : w * w * 0.3 / (L[j + 7] > 0 ? x + 0.05 : 1);        // a thing turned any way, see lamps() in shaders.js
    for (k = 0; k < 3; k++) _e[k] += L[j + 4 + k] * w;
  }
  for (i = 0; i < 24; i += 4) {
    x = q.O[i] + _e[0]; y = q.O[i + 1] + _e[1]; z = q.O[i + 2] + _e[2];
    O[i] += x; O[i + 1] += y; O[i + 2] += z; s += x * 0.2126 + y * 0.7152 + z * 0.0722;
  }
  return Math.max(s / 6, 1e-5);
}
function dark(O) { for (var i = 0; i < 24; i += 4) O[i] = O[i + 1] = O[i + 2] = 0; }
function dim(O, k) { for (var i = 0; i < 24; i += 4) { O[i] *= k; O[i + 1] *= k; O[i + 2] *= k; } }

/**
 * Small hanging things (lanterns) marked .on, in one call per material: all of them in the mirror, the distant ones in the picture. They share a mean
 * light; each one brings how bright its own place is, how bright its lamp burns and how much of the sun it gets.
 */
Renderer.prototype._lanterns = function (slot) {
  var sc = this.scene, L = sc.swing, W = this.many, sun = slot === PIC && this.tier > 0 && this.highp, i, j, d, o, S, B, n = 0, s;
  for (i = 0; L && i < L.length; i++) {
    if (!L[i].small) continue;
    if (!i || L[i].part !== L[i - 1].part) {
      S = L[i].slots; B = L[i].C; n = s = 0;
      dark(W.O);
      for (j = 0; j < S.length; j++) {
        d = sc.dynList[S[j].node]; o = j * 16;
        rows(B, o, d.on ? d.q.m : NONE, 0, S[j].q);
        if (!d.on) continue;
        n++; s += B[o + 12] = gather(d.q, W.O); B[o + 13] = d.q.O[35]; B[o + 14] = sun ? 1 : d.q.sv;
      }
      if (!n) continue;
      dim(W.O, 1 / n);
      for (j = 0; j < S.length; j++) B[j * 16 + 12] *= n / s;
      W.far = 1; W.back = 2;
    }
    if (n) this._one(L[i], slot, W, B);
  }
};

/* Darts, splinters and shards that lie about: a few metres away each of them would cost a call or two for a dozen triangles, and one more for its shadow.
   Their corners are worked out here and sent as one mesh per material; all their shadows are one call. */
var LOOSE_V = 3000, LOOSE_I = 9000;

Renderer.prototype._loose = function () {
  var C = this.loose, i;
  if (C) return C;
  C = this.loose = { q: [], mats: [], recs: [], nv: 0, ni: 0, buf: new ArrayBuffer(LOOSE_V * 28), idx: new Uint16Array(LOOSE_I), host: record('R', this.oldMat, 0), all: record('R', this.oldMat, 0), lit: [new Obj(), new Obj()] };
  C.u16 = new Uint16Array(C.buf); C.i16 = new Int16Array(C.buf); C.i8 = new Int8Array(C.buf); C.u8 = new Uint8Array(C.buf);
  C.host.vbo = this.gl.createBuffer(); C.host.ibo = this.gl.createBuffer(); C.host.q = new Float32Array(4); C.host.uq = new Float32Array([4, 0, 0, 0]);
  C.all.host = C.host; C.all.q = C.host.q; C.all.uq = C.host.uq; C.all.two = true;
  for (i = 0; i < 2; i++) { m4.identity(C.lit[i].m); C.lit[i].O[19] = C.lit[i].O[35] = 1; C.lit[i].sv = i; }
  return C;
};

/** Make the common mesh of a frame from the small things in view. */
Renderer.prototype._gather = function (p) {
  var i, q;
  this.looseN = 0;
  for (i = 0; i < this.objCount; i++) {
    q = this.objs[i];
    if (!q.draw || q.vm || q.vk !== 'N' || !q.list[0].geo || !ballIn(this._view, q)) continue;
    q.far = detail(q, p, this._pix, false);
    q.loose = this._collect(q);
  }
  if (this.looseN) this._bundle();
};

/** Take a small thing into the common mesh if nothing about it is special. */
Renderer.prototype._collect = function (q) {
  var L = q.list, O = q.O, C = this._loose(), i, g;
  if (!q.far || !q.rest || q.paper || O[7] || O[11] || O[27] || O[31] || O[32] || O[33] || O[34] || O[36] || O[37] || O[38]) return false;
  if (!this.looseN) C.nv = C.ni = 0;
  for (i = 0; i < L.length; i++) { g = L[i].geo[q.far]; C.nv += g.nv; C.ni += g.ib.length; }
  if (C.nv > LOOSE_V || C.ni > LOOSE_I) { for (i = 0; i < L.length; i++) { g = L[i].geo[q.far]; C.nv -= g.nv; C.ni -= g.ib.length; } return false; }
  C.q[this.looseN++] = q;
  return true;
};

Renderer.prototype._bundle = function () {
  var C = this.loose, n = this.looseN, gl = this.gl, Q = C.q, i, j, k, l, q, r, g, m, s, a, b, c, v = 0, x = 0, top = 0, count = 0, O, box, step, X, Y, Z, o, exact = this.tier > 0 && this.highp;
  // one light for all, each thing darkens it to its own; where the sun is not looked up per pixel, those in the sun and those in the shade part
  O = C.lit[1].O; dark(O); a = b = c = 1e9; X = Y = Z = -1e9;
  for (i = 0; i < n; i++) {
    q = Q[i]; q.sh = gather(q, O); top = Math.max(top, q.sh); count += q.sh;
    a = Math.min(a, q.x - q.rad); b = Math.min(b, q.y - q.rad); c = Math.min(c, q.z - q.rad); X = Math.max(X, q.x + q.rad); Y = Math.max(Y, q.y + q.rad); Z = Math.max(Z, q.z + q.rad);
  }
  dim(O, top / count);
  for (i = 0; i < 24; i++) if (i % 4 < 3) C.lit[0].O[i] = O[i];
  box = C.host.q; step = Math.max(X - a, Y - b, Z - c) / 65000; box[0] = a; box[1] = b; box[2] = c; box[3] = step;
  C.mats.length = 0;
  for (i = 0; i < n; i++) for (j = 0; j < Q[i].list.length; j++) {
    m = Q[i].list[j].mat; l = exact || Q[i].sv > 0.5 ? 1 : 0;
    for (k = 0; k < C.mats.length && (C.mats[k] !== m || C.recs[k].lit !== l); k++);
    if (k < C.mats.length) continue;
    C.mats.push(m);
    r = C.recs[k];
    if (!r) { r = C.recs[k] = record('R', m, 0); r.host = C.host; r.q = C.host.q; r.uq = C.host.uq; }
    if (r.mat !== m) { r.mat = m; r.gen = 0; }
    r.lit = l;
  }
  for (k = 0; k < C.mats.length; k++) {
    r = C.recs[k]; r.rng[0] = x * 2;
    for (i = 0; i < n; i++) {
      q = Q[i];
      if (!exact && (q.sv > 0.5 ? 1 : 0) !== r.lit) continue;
      for (j = 0; j < q.list.length; j++) {
        if (q.list[j].mat !== r.mat) continue;
        g = q.list[j].geo[q.far]; m = q.m; s = 1 / scaleOf(m);
        for (l = 0; l < g.ib.length; l++) C.idx[x++] = g.ib[l] + v;
        for (l = 0; l < g.nv; l++, v++) {
          o = v * 14; a = g.p[l * 3]; b = g.p[l * 3 + 1]; c = g.p[l * 3 + 2];
          C.u16[o] = (m[0] * a + m[4] * b + m[8] * c + m[12] - box[0]) / step; C.u16[o + 1] = (m[1] * a + m[5] * b + m[9] * c + m[13] - box[1]) / step; C.u16[o + 2] = (m[2] * a + m[6] * b + m[10] * c + m[14] - box[2]) / step;
          C.i16[o + 8] = g.uv[l * 2]; C.i16[o + 9] = g.uv[l * 2 + 1];
          o *= 2;
          for (a = 0; a < 8; a += 4) {
            X = g.n[l * 8 + a] * s; Y = g.n[l * 8 + a + 1] * s; Z = g.n[l * 8 + a + 2] * s;
            C.i8[o + 8 + a] = m[0] * X + m[4] * Y + m[8] * Z; C.i8[o + 9 + a] = m[1] * X + m[5] * Y + m[9] * Z; C.i8[o + 10 + a] = m[2] * X + m[6] * Y + m[10] * Z; C.i8[o + 11 + a] = g.n[l * 8 + a + 3];
          }
          C.u8[o + 24] = g.c[l * 4] * q.sh / top; C.u8[o + 25] = g.c[l * 4 + 1]; C.u8[o + 26] = g.c[l * 4 + 2]; C.u8[o + 27] = g.c[l * 4 + 3];
        }
      }
    }
    r.rng[1] = x - r.rng[0] / 2;
  }
  this._vao(null);
  if (!C.v || C.v.byteLength !== v * 28) C.v = new Uint8Array(C.buf, 0, v * 28);
  if (!C.i || C.i.length !== x) C.i = C.idx.subarray(0, x);
  gl.bindBuffer(gl.ARRAY_BUFFER, C.host.vbo); gl.bufferData(gl.ARRAY_BUFFER, C.v, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, C.host.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, C.i, gl.DYNAMIC_DRAW);
  C.all.rng[6] = 0; C.all.rng[7] = x;
};

/** Which level surface gets the mirror this frame: the most visible one, with some loyalty to the current one. */
Renderer.prototype._choosePlane = function (cam) {
  var L = this.scene.planes, R = this._mirR, best = null, bs = 0.02, i, p, s;             // below half a percent of the view the cube will do
  for (i = 0; i < L.length; i++) {
    p = L[i];
    if (cam.pos[1] < p.y + 0.06) continue;
    s = this._shows(cam.viewProj, p) * (p === this.mirPlane ? 1.4 : 1);
    if (s > bs) { bs = s; best = p; R.set(this._spot); }
  }
  if (best !== this.mirPlane) { this.mirPlane = best; this._mirT0 = this.time; }
  this.mirK = best ? M.clamp01((this.time - this._mirT0) / 0.35 + 0.05) : 0;
  return best;
};

/** How much of the view the shiny places of a plane fill (the whole view = 4), weighted by how clear their mirror is. Their bounds go to _spot. */
Renderer.prototype._shows = function (V, p) {
  var S = p.spots, B = this._spot, sum = 0, i, j, b, w0, w1, x0, y0, x1, y1, t, X, Y, fx, fy, px, py, n, a;
  B[0] = B[1] = 1; B[2] = B[3] = -1;
  if (!S) { B[0] = B[1] = -1; B[2] = B[3] = 1; return boxIn(this._planes, p.bb) ? 1 : 0; }
  for (i = 0; i < S.length; i++) {
    b = S[i].bb;
    if (!boxIn(this._planes, b)) continue;
    // outline of the rectangle on screen, cut at arm's length in front of the eye
    n = 0; a = 0; fx = fy = px = py = 0;
    X = b[0]; Y = b[2];
    x1 = V[0] * X + V[4] * p.y + V[8] * Y + V[12]; y1 = V[1] * X + V[5] * p.y + V[9] * Y + V[13]; w1 = V[3] * X + V[7] * p.y + V[11] * Y + V[15];
    for (j = 1; j < 5; j++) {
      x0 = x1; y0 = y1; w0 = w1;
      X = b[j === 1 || j === 2 ? 3 : 0]; Y = b[j === 2 || j === 3 ? 5 : 2];
      x1 = V[0] * X + V[4] * p.y + V[8] * Y + V[12]; y1 = V[1] * X + V[5] * p.y + V[9] * Y + V[13]; w1 = V[3] * X + V[7] * p.y + V[11] * Y + V[15];
      for (var k = 0; k < 2; k++) {
        if (k === 0) { if (w0 < 0.3) continue; X = x0 / w0; Y = y0 / w0; }
        else { if ((w0 < 0.3) === (w1 < 0.3)) continue; t = (0.3 - w0) / (w1 - w0); X = (x0 + (x1 - x0) * t) / 0.3; Y = (y0 + (y1 - y0) * t) / 0.3; }
        X = M.clamp(X, -1, 1); Y = M.clamp(Y, -1, 1);
        if (X < B[0]) B[0] = X; if (X > B[2]) B[2] = X; if (Y < B[1]) B[1] = Y; if (Y > B[3]) B[3] = Y;
        if (n++) a += px * Y - X * py; else { fx = X; fy = Y; }
        px = X; py = Y;
      }
    }
    sum += Math.abs(a + px * fy - fx * py) * 0.5 * S[i].k;
  }
  return sum;
};

/** The court mirrored at the chosen plane, in simple shading, with mip levels for rough surfaces. */
Renderer.prototype._mirrorPass = function (cam) {
  var T = TIERS[this.tier], gl = this.gl, sc = this.scene, U = this.U, pl, i, q, r;
  this.mirOn = false;
  if (!T.mirW || !sc.planes.length || this.failed.planar) return;
  frustum(this._planes, cam.viewProj);
  pl = this._choosePlane(cam);
  if (!pl) return;
  if (!this.mirT) {
    this.mirT = this.target(T.mirW, T.mirH, { depth: true, mip: true });
    if (!this.mirT.ok) { this._freeTarget(this.mirT); this.mirT = null; this.failed.planar = true; this.gen++; return; }
  }
  // view x reflection at y = h; a slightly wider picture leaves room for ripples at the border
  var h = pl.y, v = this._t, pr = this._t2, V = cam.view;
  v.set(V);
  v[4] = -V[4]; v[5] = -V[5]; v[6] = -V[6];
  for (i = 0; i < 3; i++) v[12 + i] = V[12 + i] + V[4 + i] * 2 * h;
  pr.set(cam.proj);
  pr[0] *= 0.94; pr[5] *= 0.94;
  m4.multiply(this._mirVP, pr, v);
  // only what the shiny places can show, with room for ripples (sideways) and the long streaks of rough stone (upwards)
  var R = this._mirR;
  R[0] = Math.max(R[0] * 0.94 - 0.16, -1); R[2] = Math.min(R[2] * 0.94 + 0.16, 1); R[1] = Math.max(R[1] * 0.94 - 0.3, -1); R[3] = Math.min(R[3] * 0.94 + 0.3, 1);
  frustum(this._planes, this._mirVP, R);
  // oblique near plane: cut away everything below the surface exactly at the surface
  var nx = v[4], ny = v[5], nz = v[6], c = h - 0.015;
  var d = -(nx * (v[4] * c + v[12]) + ny * (v[5] * c + v[13]) + nz * (v[6] * c + v[14]));
  var qx = (sign(nx) + pr[8]) / pr[0], qy = (sign(ny) + pr[9]) / pr[5], qw = (1 + pr[10]) / pr[14];
  var k = 2 / (nx * qx + ny * qy - nz + d * qw);
  pr[2] = nx * k; pr[6] = ny * k; pr[10] = nz * k + 1; pr[14] = d * k;
  m4.multiply(this._vp, pr, v);

  gl.bindFramebuffer(gl.FRAMEBUFFER, this.mirT.fbo);
  gl.viewport(0, 0, this.mirT.w, this.mirT.h);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.frontFace(gl.CW);                  // mirroring turns every triangle round
  this._block(cam.pos[0], 2 * h - cam.pos[1], cam.pos[2], this.mirT.w, this.mirT.h, false);
  this.F[15] = this.FV[7] = sc.env.fog.den * Math.exp(-(cam.pos[1] - sc.env.fog.h0) * sc.env.fog.hf);
  this.F[34] = h;
  this._shadowBlock(false, true);
  this._tex(U.tR, this.blackTex);
  var before = this.info.draws;
  k = pr[5] * this.mirT.h * 0.22 * this.ease;                  // as _pix, for a picture that rough stone blurs
  this._fine = k * 0.13;                                       // from here on without small pieces
  for (i = 0; i < sc.mirrored.length; i++) { r = sc.mirrored[i]; if (r.bb[4] > h + 0.03 && boxIn(this._planes, r.bb)) { this._still(r, SIMPLE, 1, h + 0.03); if (!pl.sole && r.cells) this._still(r, SIMPLE, 2, h + 0.03); } }
  for (i = 0; i < this.objCount; i++) {
    q = this.objs[i];
    r = q.draw && !q.vm && q.rad > 0.12 && q.ghost === 1 && q.y + q.rad > h && ballIn(this._planes, q);
    if (r && (q.vk === 'C' || q.vk === 'N')) r = within(q, cam.pos, q.vk === 'C' ? 12 : 4 + q.rad * 14);         // scarves and weapons are thinner than a line there
    if (q.piece) { q.piece.on = r; if (q.piece.small) continue; }
    if (!r) continue;
    q.back = q.off ? Math.max(1, detail(q, cam.pos, k, true)) : 0;
    this._obj(q, SIMPLE);
  }
  this._lanterns(SIMPLE);
  this._sky(cam, true, -1, pr[0], pr[5]);
  this.info.mirror = this.info.draws - before;
  gl.frontFace(gl.CCW);
  this._tex(U.tR, this.mirT.tex);       // just bound, so its unit is the active one
  gl.generateMipmap(gl.TEXTURE_2D);
  this.mirOn = true;
};
function sign(x) { return x > 0 ? 1 : (x < 0 ? -1 : 0); }

/** Sky behind everything. simple = linear light for mirror and cube; up = -1 when seen in the floor; sx, sy = scale of the projection. */
Renderer.prototype._sky = function (cam, simple, up, sx, sy) {
  var gl = this.gl, s = this.scene.sky, d = this._axes, f = cam.fwd, r = cam.right, u = cam.up, i, k, p;
  p = this._skyProg(s, simple, !simple && !this.feat.post);
  for (i = 0; i < 3; i++) {
    k = i === 1 ? up : 1;
    d[i] = f[i] * k; d[3 + i] = r[i] * k / sx; d[6 + i] = u[i] * k / sy;
  }
  this._use(p);
  gl.uniform3fv(p.u.uD, d);
  if (s.tex) this._tex(this.U.tA, s.tex);
  gl.uniform4fv(p.u.uS, s.P);
  this._full();
  gl.depthMask(true);
};

/** The full-screen triangle, at the far plane when the depth test is on. */
Renderer.prototype._full = function () {
  var gl = this.gl;
  this._attribs(1);
  this._twoSided(true);
  gl.depthMask(false);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  this.info.draws++;
};

/** Still parts and sky of this.scene in simple shading into whatever is bound (environment cube, scene.js). */
Renderer.prototype.simplePass = function (cam, w, h) {
  var sc = this.scene, i;
  this._vp.set(cam.viewProj);
  frustum(this._planes, this._vp);
  this._shTexel = 0; this._shRange = 1;
  this._block(cam.pos[0], cam.pos[1], cam.pos[2], w, h, false);
  this._shadowBlock(false, true);
  this._sceneTex();
  for (i = 0; i < sc.statics.length; i++) if (boxIn(this._planes, sc.statics[i].bb)) this._still(sc.statics[i], SIMPLE, 0, -1e9);
  this._sky(cam, true, 1, cam.proj[0], cam.proj[5]);
};

/** Draw records into a depth picture seen through vp (scene.js: still shadow map). */
Renderer.prototype.depthPass = function (list, vp) {
  this._vp.set(vp);
  this._pass++;
  for (var i = 0; i < list.length; i++) this._one(list[i], DEPTH, null, null);
};

Renderer.prototype.blank = function () {
  var gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
};

Renderer.prototype._state = function () {
  var gl = this.gl;
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
  this._cull = false;
  gl.vertexAttrib4f(2, 1, 1, 1, 1); gl.vertexAttrib4f(5, 0, 0, 0, 1);   // for meshes without colour or baked light
};

/** cam: Camera; opts: see the head of this file. */
Renderer.prototype.render = function (cam, opts) {
  var gl = this.gl, sc = this.scene, i, q, r, info = this.info, L;
  opts = opts || NO_OPTS;
  if (!sc) return;
  var cw = this.P.canvas.width, ch = this.P.canvas.height, w = cw, h = ch, p = cam.pos, f = cam.fwd;
  // after more triangles than such a phone should draw coarse versions begin nearer, until it fits; back again is slower, so that nothing flickers
  i = info.tris / MANY[this.tier];
  this.ease = Math.max(0.55, Math.min(1, this.ease + (i > 1 ? -0.03 : (i < 0.85 ? 0.004 : 0))));
  info.draws = info.tris = info.shadow = info.mirror = 0;
  this._fresh();
  this._state();
  var post = !opts.noPost && this._ensurePost(Math.max(2, Math.round(cw * this.res)), Math.max(2, Math.round(ch * this.res)));
  if (post) { w = this.postW; h = this.postH; }
  sc.tick(this.time);
  this._omens(sc);
  this._breeze();                       // before the shadows: they sway with their cloth
  this._adapt(p);
  frustum(this._view, cam.viewProj);
  this.Ln = this._pick(this.Ls, p[0] + f[0] * 4, p[1] + f[1] * 4, p[2] + f[2] * 4, this.tier ? this.scene.lights : null, 6, 2);
  this._resolve(cam);
  this._ground(p);
  this._sendCloth();
  this._eye = p; this._pix = cam.proj[5] * h * (this.tier > 1 ? 0.5 : 0.35) * this.ease;
  this._gather(p);

  var moving = !opts.noShadow && this._movingPass(cam);
  this._sceneTex();
  this._mirrorPass(cam);

  // ---- picture ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, post ? this.sceneT.fbo : null);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, post ? 0 : 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  this._vp.set(cam.viewProj);
  frustum(this._planes, this._vp);
  this._block(p[0], p[1], p[2], w, h, post);
  if (this.mirOn) {
    this.F[34] = this.mirPlane.y; this.F[35] = this.mirK;
    // tangent of a lobe's half angle -> radius in mirror texels
    this.F[42] = cam.proj[5] * 0.5 * this.mirT.h * 1.5;
  }
  this._shadowBlock(moving, this.tier > 0);
  L = sc.statics;
  for (i = 0; i < L.length; i++) { r = L[i]; r.seen = boxIn(this._planes, r.bb); if (r.seen && !r.late) this._still(r, PIC, 0, -1e9); }
  var vm = false, ghosts = false;
  for (i = 0; i < this.objCount; i++) {
    q = this.objs[i];
    if (q.vm) { vm = true; continue; }
    r = q.draw && ballIn(this._planes, q);
    if (q.piece) { q.piece.on = r && q.piece.small && !within(q, p, CLOSE); if (q.piece.on) continue; }
    if (!r) continue;
    if (q.loose) continue;
    q.far = detail(q, p, this._pix, false);
    if (!q.far && q.O[15] > 0 && q.off && q.off[0]) q.far = 1;                  // it folds up into scraps of paper
    if (q.ghost < 1) { ghosts = true; continue; }
    this._obj(q, PIC);
  }
  this._lanterns(PIC);
  if (this.looseN) for (i = 0, q = this.loose; i < q.mats.length; i++) this._one(q.recs[i], PIC, q.lit[q.recs[i].lit], null);
  for (i = 0; i < L.length; i++) { r = L[i]; if (r.late === 1 && r.seen) this._still(r, PIC, 0, -1e9); }   // alpha-tested leaves last
  this._sky(cam, false, 1, cam.proj[0], cam.proj[5]);

  // ---- water, then everything that only adds light or veils ----
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  if (sc.pools.length) this._waterPass();
  gl.depthMask(false);                  // falling water, and stains and fretwork that lie on what is already there
  for (i = 0; i < L.length; i++) { r = L[i]; if (r.late === 2 && r.seen) this._still(r, PIC, 0, -1e9); }
  gl.depthMask(true);
  if (ghosts) {
    for (i = 0; i < this.objCount; i++) { q = this.objs[i]; if (q.draw && !q.vm && q.ghost < 1 && ballIn(this._planes, q)) this._obj(q, PIC); }
  }
  gl.depthMask(false);
  if (sc.glowCount) this._halos(cam);
  if (opts.particles) this._particles(opts.particles, cam.viewProj);
  gl.disable(gl.BLEND);
  gl.depthMask(true);

  // ---- what the player holds ----
  if (vm && opts.vmProj) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    m4.multiply(this._vmVP, opts.vmProj, cam.view);
    this._vp.set(this._vmVP);
    this._shadowBlock(false, this.tier > 0);
    for (i = 0; i < this.objCount; i++) { q = this.objs[i]; if (q.vm && q.draw) this._obj(q, PIC); }
    if (opts.vmParticles) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this._particles(opts.vmParticles, this._vmVP);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
  }
  if (post) this._postChain(cw, ch);
  this._rest();
  this._twoSided(false);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
};

/** Eyes get used to a dim gallery or a bright court: up to a fifth, quicker into the light than into the dark. */
Renderer.prototype._adapt = function (p) {
  var sc = this.scene, k = sc.env.adapt, dt = M.clamp(this.time - this._irisT, 0, 0.1), want;
  this._irisT = this.time;
  want = sc.usual && k ? M.clamp(Math.pow(sc.usual / Math.max(sc.bright(p[0], p[1], p[2]), 1e-4), 0.3), 0.8, 1.25) : 1;
  want = 1 + (want - 1) * k;
  this.iris = this._irisOf === sc ? this.iris + (want - this.iris) * (1 - Math.exp(-dt * (want < this.iris ? 2 : 1))) : want;
  this._irisOf = sc;
};

Renderer.prototype._waterPass = function () {
  var gl = this.gl, L = this.scene.pools, U = this.U, wave = this._ripples || this.blackTex, i, r, p;
  for (i = 0; i < L.length; i++) {
    r = L[i];
    if (!boxIn(this._planes, r.bb)) continue;
    p = this._progOf(r, PIC);
    this._use(p);
    this._tex(p.u.tDep ? U.tDep : 99, r.bed ? r.bed.tex : this.whiteTex);
    this._tex(p.u.tW ? U.tW : 99, wave);
    gl.uniform4fv(p.u.uW, r.W);
    this._one(r, PIC, null, null);
  }
  if (this.tier > 0) this._tex(U.tDep, this.scene.still ? this.scene.still.t.tex : this.whiteTex);
};

/** Soft halos around the lamps of the scene. */
Renderer.prototype._halos = function (cam) {
  var gl = this.gl, sc = this.scene, d = this._axes, p = this._fixed('halo'), i;
  this._use(p);
  for (i = 0; i < 3; i++) { d[i] = cam.right[i]; d[3 + i] = cam.up[i]; d[6 + i] = cam.fwd[i]; }
  gl.uniform3fv(p.u.uD, d);
  this._attribs(2);
  this._twoSided(true);
  gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
  gl.bindBuffer(gl.ARRAY_BUFFER, sc.glowBuf);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIbo);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  gl.drawElements(gl.TRIANGLES, sc.glowCount * 6, gl.UNSIGNED_SHORT, 0);
  this.info.draws++;
};

Renderer.prototype._particles = function (fn, vp) {
  var gl = this.gl, p = this._fixed('particle');
  if (this.tier > 0) this._tex(this.U.tDep, this.scene.still ? this.scene.still.t.tex : this.whiteTex);       // petals and snow read it
  gl.useProgram(p.p);
  this._pg = p;
  this._attribs(3);
  this._twoSided(true);
  gl.uniformMatrix4fv(p.u.uVP, false, vp);
  fn(this);
};

/** The first n numbers of an array, as a view; the last few views are kept. */
var _views = [], _vi = 0;
function part(a, n) {
  if (a.length === n) return a;
  for (var i = 0; i < _views.length; i++) if (_views[i].length === n && _views[i].buffer === a.buffer && _views[i].byteOffset === a.byteOffset) return _views[i];
  _vi = (_vi + 1) % 16;
  return (_views[_vi] = a.subarray(0, n));
}

/** Draw a batch of particle quads. data: Float32Array with 9 floats per vertex (pos3, uv2, rgba4). */
Renderer.prototype.drawQuads = function (data, quadCount, additive) {
  if (quadCount <= 0) return;
  var gl = this.gl;
  if (quadCount > this.maxQuads) quadCount = this.maxQuads;
  // colour blends as usual; the alpha channel carries the bloom mask: lights add to it, smoke hides it
  if (additive) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
  else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
  gl.bufferData(gl.ARRAY_BUFFER, part(data, quadCount * 36), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIbo);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
  gl.drawElements(gl.TRIANGLES, quadCount * 6, gl.UNSIGNED_SHORT, 0);
  this.info.draws++; this.info.tris += quadCount * 2;
};

/* ------------------------------------------------------- post-processing */

Renderer.prototype._step = function (prog, target, tex, x, y, z) {
  var gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, target.w, target.h);
  this._use(prog);
  this._tex(0, tex);
  gl.uniform4f(prog.u.uX, x, y, z, 0);
  this._full();
};

/** Bloom chain and final composite onto the canvas. */
Renderer.prototype._postChain = function (cw, ch) {
  var gl = this.gl, B = this.bloom, S = this.sceneT, g = this.scene.env.grade, fx = this.screenFx, G = this.G, U = this.U;
  var dn = this._fixed('down'), bl = this._fixed('blur'), F = this._finalProg(this.tier), wide = B.length > 2;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  this._step(dn, B[0], S.tex, 1 / S.w, 1 / S.h, 1);
  this._step(bl, B[1], B[0].tex, 1 / B[0].w, 0, 0);
  this._step(bl, B[0], B[1].tex, 0, 1 / B[1].h, 0);
  if (wide) {
    this._step(dn, B[2], B[0].tex, 0.5 / B[0].w, 0.5 / B[0].h, 0);
    this._step(bl, B[3], B[2].tex, 1 / B[2].w, 0, 0);
    this._step(bl, B[2], B[3].tex, 0, 1 / B[3].h, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, cw, ch);
  this._use(F);
  this._tex(0, S.tex);
  this._tex(U.tN, B[0].tex);
  this._tex(U.tL, wide ? B[2].tex : this.blackTex);
  gl.uniform4f(F.u.uX, 1 / S.w, 1 / S.h, g.bloom, (this.time * 7.3) % 10);
  G[0] = g.sat; G[1] = g.con; G[2] = g.vig; G[3] = Math.min(g.grain, 0.015) * 2;
  G[4] = g.tint[0]; G[5] = g.tint[1]; G[6] = g.tint[2]; G[7] = wide ? 0.85 : 0;
  G[8] = fx.chroma; G[9] = fx.desat; G[10] = fx.blur; G[11] = this.iris;
  G[12] = fx.tint[0]; G[13] = fx.tint[1]; G[14] = fx.tint[2]; G[15] = fx.tint[3];
  G[16] = g.cool; G[17] = this._ink; G[18] = this._sand; G[19] = this.time % 600;
  G[20] = 0.86; G[21] = 0.58; G[22] = 0.33; G[23] = g.toe;
  gl.uniform4fv(F.u.uG, G);
  this._full();
  gl.depthMask(true);
};

/* ---------------------------------------------------------- picture studio */

/** Create an RGBA render target with depth. */
Renderer.prototype.createTarget = function (w, h) {
  var gl = this.gl;
  this._fresh();
  var t = this.target(w, h, { depth: true });
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this._rest();
  return t;
};

/**
 * Draw the queue in neutral studio light into (part of) a target, four samples per pixel.
 * target = { fbo, x, y, w, h }. The result has premultiplied alpha.
 */
Renderer.prototype.renderToTexture = function (target, viewProj, camPos, clear) {
  var gl = this.gl, i, keep = this.scene, w = target.w * 2, h = target.h * 2, T;
  this._fresh();
  this.scene = this.studio || (this.studio = require('./scene').studio(this));
  if (!this.iconT || this.iconT.w !== w || this.iconT.h !== h) { this._freeTarget(this.iconT); this.iconT = this.target(w, h, { depth: true }); }
  T = this.iconT;
  this._state();
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  this._vp.set(viewProj);
  this.Ln = 0; this._shTexel = 0; this._shRange = 1;
  this._block(camPos[0], camPos[1], camPos[2], w, h, false);
  this._shadowBlock(false, false);
  this._sceneTex();
  this._sendCloth();
  for (i = 0; i < this.objCount; i++) { this._lightObj(this.objs[i], 0, 0, 0); this._obj(this.objs[i], PIC); }
  this.scene = keep;
  // shrink into place
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(target.x || 0, target.y || 0, target.w, target.h);
  this._use(this._fixed('copy'));
  this._tex(0, T.tex);
  if (clear === false) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  this._full();
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this._rest();
};

/* ----------------------------------------------------------------- camera */

/** Camera helper shared by gameplay and cinematics. */
function Camera() {
  this.pos = [0, 2, 6];
  this.yaw = 0; this.pitch = 0; this.roll = 0;
  this.fovY = 62 * M.DEG;
  this.near = 0.08; this.far = 400;
  this.aspect = 16 / 9;
  this.view = m4.create();
  this.proj = m4.create();
  this.viewProj = m4.create();
  this.fwd = [0, 0, -1];
  this.right = [1, 0, 0];
  this.up = [0, 1, 0];
}

Camera.prototype.lookAt = function (tx, ty, tz) {
  var dx = tx - this.pos[0], dy = ty - this.pos[1], dz = tz - this.pos[2];
  this.yaw = M.yawTo(dx, dz);
  this.pitch = M.pitchTo(dx, dy, dz);
};

Camera.prototype.update = function (aspect) {
  if (aspect) this.aspect = aspect;
  var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
  var rx = cy, ry = 0, rz = -sy, ux = sy * sp, uy = cp, uz = cy * sp;
  if (this.roll) {
    var cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    var nx = rx * cr + ux * sr, ny = ry * cr + uy * sr, nz = rz * cr + uz * sr;
    ux = -rx * sr + ux * cr; uy = -ry * sr + uy * cr; uz = -rz * sr + uz * cr;
    rx = nx; ry = ny; rz = nz;
  }
  this.axes(-sy * cp, sp, -cy * cp, rx, ry, rz, ux, uy, uz);
};

/** Set the view from its three axes (forward, right, up) at the current position. */
Camera.prototype.axes = function (fx, fy, fz, rx, ry, rz, ux, uy, uz) {
  var p = this.pos, v = this.view, a;
  a = this.fwd; a[0] = fx; a[1] = fy; a[2] = fz;
  a = this.right; a[0] = rx; a[1] = ry; a[2] = rz;
  a = this.up; a[0] = ux; a[1] = uy; a[2] = uz;
  v[0] = rx; v[1] = ux; v[2] = -fx; v[3] = 0;
  v[4] = ry; v[5] = uy; v[6] = -fy; v[7] = 0;
  v[8] = rz; v[9] = uz; v[10] = -fz; v[11] = 0;
  v[12] = -(rx * p[0] + ry * p[1] + rz * p[2]);
  v[13] = -(ux * p[0] + uy * p[1] + uz * p[2]);
  v[14] = (fx * p[0] + fy * p[1] + fz * p[2]);
  v[15] = 1;
  m4.perspective(this.proj, this.fovY, this.aspect, this.near, this.far);
  m4.multiply(this.viewProj, this.proj, v);
};

/** Project a world point to normalised screen coords; returns false when behind the camera. */
Camera.prototype.project = function (out, x, y, z) {
  var m = this.viewProj;
  var w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (w <= 0.01) return false;
  out[0] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5;
  out[1] = 1 - (((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 + 0.5);
  out[2] = w;
  return true;
};

module.exports = { Renderer: Renderer, Camera: Camera, TIERS: TIERS };
