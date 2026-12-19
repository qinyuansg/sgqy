/* Hannah — The Little Wonder · the shared heart of every world:
   one-finger input (tap / drag / draw), Hannah's superpowers, the magic crayon, gentle idle hints. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  // ------------------------------------------------------------ crayon lines & doodles
  function tracePts(c, pts, closed) {
    c.beginPath();
    if (pts.length < 2) return;
    c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    if (closed) c.closePath();
  }
  function crayonLine(c, pts, color, lw, alpha) {
    if (!pts || pts.length < 2) return;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.globalAlpha *= (alpha === undefined ? 1 : alpha);
    tracePts(c, pts);
    c.strokeStyle = color; c.lineWidth = lw || 5.5; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = (lw || 5.5) * .28;
    c.translate(-.8, -.9); c.stroke();
    c.restore();
  }
  function analyze(raw) {
    if (!raw || raw.length < 2) return null;
    var len = U.pathLen(raw), b = U.bbox(raw), diag = Math.sqrt(b.w * b.w + b.h * b.h);
    if (len < 14) return null;
    var pts = U.resample(raw, 40), n = pts.length;
    var first = raw[0], last = raw[raw.length - 1];
    var gap = U.dist(first[0], first[1], last[0], last[1]);
    var closed = len > 90 && gap < Math.max(34, len * .22);
    var dense = len / Math.max(30, diag);
    var flips = 0, prev = 0, i;
    for (i = 1; i < n; i++) {
      var dy = pts[i][1] - pts[i - 1][1];
      if (abs(dy) > 1.6) { var sg = dy > 0 ? 1 : -1; if (prev && sg !== prev) flips++; prev = sg; }
    }
    var wide = b.w > 88 && b.w > b.h * 1.25;
    var midY = 0, mc = 0;
    for (i = Math.floor(n * .35); i < Math.ceil(n * .65); i++) { midY += pts[i][1]; mc++; }
    midY /= (mc || 1);
    var endY = (first[1] + last[1]) / 2;
    var arc = !closed && wide && flips <= 2 && (endY - midY) > b.w * .1;
    var wave = !closed && wide && flips >= 3 && dense < 2.8;
    var tiny = diag < 32 && len < 80;
    // heart: closed shape whose top dips in the middle
    var heart = false;
    if (closed && b.w > 40 && b.h > 36) {
      var tops = [1e9, 1e9, 1e9, 1e9, 1e9];
      for (i = 0; i < raw.length; i++) { var col = Math.min(4, Math.floor((raw[i][0] - b.x) / (b.w / 5))); if (raw[i][1] < tops[col]) tops[col] = raw[i][1]; }
      var side = Math.min(tops[1], tops[3]);
      heart = tops[2] - Math.max(tops[1], tops[3]) > b.h * .1 && side - b.y < b.h * .22;
    }
    var kind = tiny ? 'dot' : heart ? 'heart' : dense > 3.3 ? 'scribble' : closed ? 'circle' : arc ? 'arc' : wave ? 'wave' : 'marks';
    return { kind: kind, pts: pts, raw: raw, len: len, box: b, closed: closed, dense: dense, cx: b.cx, cy: b.cy, diag: diag };
  }
  // store a doodle normalised to a unit box so it can live on in the book, the home and other worlds
  function normalise(info) {
    var b = info.box, sc = Math.max(b.w, b.h, 1), out = [];
    for (var i = 0; i < info.pts.length; i++) out.push([Math.round((info.pts[i][0] - b.cx) / sc * 100) / 100, Math.round((info.pts[i][1] - b.cy) / sc * 100) / 100]);
    return out;
  }
  var Doodle = H.Doodle = {
    line: crayonLine, trace: tracePts, analyze: analyze,
    save: function (info, color, kind, world) {
      var S = H.Save.data, d = { id: H.Save.id(), pts: normalise(info), c: color, kind: kind, w: world };
      S.drawings.push(d);
      if (S.drawings.length > 36) S.drawings.shift();
      H.Save.book({ k: 'draw', id: d.id, uid: 'draw' + d.id });
      H.Save.save();
      return d;
    },
    byId: function (id) {
      var ds = H.Save.data.drawings;
      for (var i = 0; i < ds.length; i++) if (ds[i].id === id) return ds[i];
      return null;
    },
    // draw a saved doodle centred at x,y fitting `size`
    draw: function (c, d, x, y, size, o) {
      o = o || {};
      var pts = [];
      for (var i = 0; i < d.pts.length; i++) pts.push([x + d.pts[i][0] * size, y + d.pts[i][1] * size]);
      if (o.fill) { c.save(); tracePts(c, pts, true); c.fillStyle = o.fill; c.fill(); c.restore(); }
      crayonLine(c, pts, d.c, o.lw || Math.max(2.5, size * .07), o.alpha);
      if (o.face) {
        var b = U.bbox(pts);
        Art.face(c, b.cx, b.cy - size * .04, Math.max(.7, size / 62), { mood: o.mood || 'smile', blink: o.blink || 0 });
      }
    }
  };

  // ------------------------------------------------------------ creations born from the child's marks
  // a scribble that wakes up, grows legs and dances
  function Scribbly(info, color, world, saved) {
    var b = info.box;
    this.x = b.cx; this.y = b.cy + b.h / 2; this.color = color; this.r = Math.max(34, Math.max(b.w, b.h) * .55); this.hy = b.h / 2;
    this.w = b.w; this.h = b.h;
    this.pts = [];
    for (var i = 0; i < info.pts.length; i++) this.pts.push([info.pts[i][0] - b.cx, info.pts[i][1] - (b.cy + b.h / 2)]);
    this.t = 0; this.sq = { v: 0, vel: 4 }; this.jy = 0; this.world = world; this.walkT = U.rand(2, 4); this.tx = this.x; this.gy = null;
    this.blink = 0; this.blinkT = 2; this.float = world.flyMode; this.drag = true; this.free = true;
  }
  Scribbly.prototype.update = function (dt) {
    this.t += dt;
    U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30));
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 4); } if (this.blink > 0) this.blink -= dt;
    if (this.held) return;
    var w = this.world;
    if (!this.float && w.floor) {
      // settle onto the ground, then potter about
      var gy = U.clamp(this.y, w.floor[0], w.floor[1]);
      if (this.y < w.floor[0] - 2) this.y = U.approach(this.y, w.floor[0] + 10, 5, dt); else this.y = gy;
      this.walkT -= dt;
      if (this.walkT < 0) { this.walkT = U.rand(3, 6); this.tx = U.clamp(this.x + U.rand(-90, 90), 40, G.W - 40); }
      if (abs(this.tx - this.x) > 2) { this.x += U.clamp(this.tx - this.x, -1, 1) * 30 * dt; this.jy = abs(sin(this.t * 9)) * 6; } else this.jy = abs(sin(this.t * 3.4)) * 2.5;
    } else {
      this.y += sin(this.t * 1.7) * 8 * dt; this.x += cos(this.t * .9) * 6 * dt;
    }
  };
  Scribbly.prototype.draw = function (c) {
    var sq = this.sq.v, pop = Math.min(1, this.t * 3);
    c.save();
    c.translate(this.x, this.y - this.jy);
    c.scale((1 + sq * .2) * pop, (1 - sq * .2) * pop);
    c.rotate(sin(this.t * 3.4) * .06);
    if (!this.float) {
      c.strokeStyle = C.ink; c.lineWidth = 2.6; c.lineCap = 'round';
      var lg = sin(this.t * 9) * 4 * (abs(this.tx - this.x) > 2 ? 1 : 0);
      c.beginPath(); c.moveTo(-this.w * .18, -4); c.lineTo(-this.w * .18 - 2 + lg, 6); c.lineTo(-this.w * .18 - 6 + lg, 6);
      c.moveTo(this.w * .18, -4); c.lineTo(this.w * .18 + 2 - lg, 6); c.lineTo(this.w * .18 + 6 - lg, 6); c.stroke();
    }
    crayonLine(c, this.pts, this.color, 5.5);
    var fs = U.clamp(this.w / 60, .9, 1.6);
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(-7 * fs, -this.h * .55, 5.4 * fs, 0, TAU); c.arc(7 * fs, -this.h * .55, 5.4 * fs, 0, TAU); c.fill();
    Art.face(c, 0, -this.h * .55, fs * 1.2, { mood: this.jy > 4 ? 'laugh' : 'smile', blink: this.blink > 0 ? 1 : 0, gap: 5.8 });
    c.restore();
  };
  Scribbly.prototype.tap = function (x, y, w) {
    this.sq.vel += 4; H.A.tone('mar', U.randi(5, 9), .5); H.A.sfx('giggle', { vol: .5, pitch: 2 });
    P.burst('note', this.x, this.y - this.h, 3, { a0: -2.4, a1: -.7, s0: 30, s1: 70, g: -20, colors: [this.color, '#FFC967'], z0: 5, z1: 8 });
    G.wonder(.5);
  };

  // a circle that becomes a smiling sun
  function SunDoodle(info, color) {
    var b = info.box;
    this.x = b.cx; this.y = b.cy; this.r = Math.max(34, Math.max(b.w, b.h) * .6); this.rad = Math.max(b.w, b.h) / 2;
    this.pts = [];
    for (var i = 0; i < info.pts.length; i++) this.pts.push([info.pts[i][0] - b.cx, info.pts[i][1] - b.cy]);
    this.color = color; this.t = 0; this.ty = U.clamp(b.cy - 60, 90 + G.safe.t, 240); this.sq = { v: 0, vel: 3 }; this.z = -50; this.glasses = false;
  }
  SunDoodle.prototype.update = function (dt) { this.t += dt; this.y = U.approach(this.y, this.ty, 1.2, dt); U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30)); };
  SunDoodle.prototype.draw = function (c) {
    var k = Math.min(1, this.t * 1.5), R = this.rad;
    c.save(); c.translate(this.x, this.y); c.scale(1 + this.sq.v * .15, 1 - this.sq.v * .15);
    Art.putGlow(c, '#FFE08A', 0, 0, R * 2.4, .55 * k, false);
    c.strokeStyle = '#FFC967'; c.lineCap = 'round'; c.lineWidth = 4.5; c.globalAlpha = k;
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * TAU + this.t * .25, r0 = R * 1.22, r1 = R * (1.45 + .14 * sin(this.t * 3 + i));
      c.beginPath(); c.moveTo(cos(a) * r0, sin(a) * r0); c.lineTo(cos(a) * r1, sin(a) * r1); c.stroke();
    }
    c.globalAlpha = 1;
    tracePts(c, this.pts, true); c.fillStyle = U.rgba('#FFE38A', .9 * k); c.fill();
    crayonLine(c, this.pts.concat([this.pts[0]]), this.color, 5.5);
    Art.face(c, 0, 0, U.clamp(R / 20, 1, 2.2), { mood: this.sq.v > .1 ? 'laugh' : 'smile', blink: (this.t % 3.4) < .12 ? 1 : 0 });
    if (this.glasses) drawShades(c, 0, -1, U.clamp(R / 20, 1, 2.2));
    c.restore();
  };
  SunDoodle.prototype.tap = function () { this.sq.vel += 4; this.glasses = !this.glasses; H.A.tone('cel', U.randi(7, 11), .5); H.A.sfx('squeak', { vol: .4 }); if (this.glasses) H.Save.secret('sunglasses'); };
  function drawShades(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#3B2B4F'; c.strokeStyle = '#3B2B4F'; c.lineWidth = 1.8 * s; c.lineJoin = 'round';
    for (var k = -1; k <= 1; k += 2) { Art.panel(c, k * 7 * s - 5.2 * s, -3.6 * s, 10.4 * s, 7.4 * s, 3 * s, '#3B2B4F'); }
    c.beginPath(); c.moveTo(-2 * s, -1.4 * s); c.lineTo(2 * s, -1.4 * s); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(-8.6 * s, -1.6 * s, 1.6 * s, .9 * s, -.5, 0, TAU); c.ellipse(5.4 * s, -1.6 * s, 1.6 * s, .9 * s, -.5, 0, TAU); c.fill();
    c.restore();
  }
  H.drawShades = drawShades;

  // an arc that becomes a rainbow bridge; a wavy line that becomes a river
  function RibbonDoodle(info, color, river) {
    this.pts = U.resample(info.raw, 36); this.color = color; this.river = river; this.t = 0; this.life = 40;
    this.x = info.cx; this.y = info.cy; this.z = river ? -20 : -40; this.r = 0;
  }
  RibbonDoodle.prototype.update = function (dt) {
    this.t += dt;
    if (this.t > this.life) this.dead = true;
    if (this.river && Math.random() < dt * 2.5) {
      var p = U.pick(this.pts);
      P.spawn({ type: 'drop', x: p[0] + U.rand(-8, 8), y: p[1], vy: -40, g: 160, size: 3, color: '#BFE9FF', life: .6 });
    }
  };
  RibbonDoodle.prototype.draw = function (c) {
    var n = Math.max(2, Math.floor(this.pts.length * Math.min(1, this.t * 1.6)));
    var al = Math.min(1, (this.life - this.t) / 3);
    if (this.river) {
      Art.ribbon(c, this.pts, 26, .85 * al, ['#8FD8FF', '#6EC8F5', '#9EDFFF', '#B8EBFF', '#7FD0F8'], 0, n);
      c.save(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.2; c.lineCap = 'round'; c.globalAlpha = al;
      c.setLineDash([7, 16]); c.lineDashOffset = -this.t * 34;
      tracePts(c, this.pts.slice(0, n)); c.stroke(); c.restore();
    } else {
      Art.ribbon(c, this.pts, 30, .9 * al, null, 0, n);
    }
    crayonLine(c, this.pts.slice(0, n), this.color, 4, .75 * al);
  };

  // a heart-ish scribble that becomes a floating heart friend
  function HeartFriend(info, color, world) {
    var b = info.box;
    this.x = b.cx; this.y = b.cy; this.r = Math.max(34, Math.max(b.w, b.h) * .55); this.sz = Math.max(b.w, b.h);
    this.pts = [];
    for (var i = 0; i < info.pts.length; i++) this.pts.push([info.pts[i][0] - b.cx, info.pts[i][1] - b.cy]);
    this.color = color; this.t = 0; this.world = world; this.sq = { v: 0, vel: 3 }; this.z = 9500; this.drag = true; this.free = true;
  }
  HeartFriend.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
    if (this.held) return;
    var h = this.world.hannah, tx = h.x + cos(this.t * .7) * 70, ty = h.y - 150 * h.s + sin(this.t * 1.1) * 22;
    this.x = U.approach(this.x, tx, .7, dt); this.y = U.approach(this.y, ty, .7, dt);
  };
  HeartFriend.prototype.draw = function (c) {
    c.save(); c.translate(this.x, this.y + sin(this.t * 2.4) * 4); c.scale((1 + this.sq.v * .2) * Math.min(1, this.t * 3), (1 - this.sq.v * .2) * Math.min(1, this.t * 3));
    Art.putGlow(c, '#FFB6D9', 0, 0, this.sz * .9, .5, false);
    tracePts(c, this.pts, true); c.fillStyle = 'rgba(255,143,196,.85)'; c.fill();
    crayonLine(c, this.pts.concat([this.pts[0]]), this.color, 5);
    Art.face(c, 0, 0, U.clamp(this.sz / 50, .9, 1.8), { mood: 'smile', blink: (this.t % 3.1) < .12 ? 1 : 0 });
    c.restore();
  };
  HeartFriend.prototype.tap = function () { this.sq.vel += 4; H.A.sfx('hug', { vol: .7 }); P.burst('heart', this.x, this.y, 5, { s0: 30, s1: 80, g: -30, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 7 }); };

  // fading trace of a stroke (when the marks turned into butterflies, stars, fish…)
  function Trace(pts, color, life) { this.pts = pts; this.color = color; this.t = 0; this.life = life || 2.2; this.x = 0; this.y = 0; this.r = 0; this.z = -30; }
  Trace.prototype.update = function (dt) { this.t += dt; if (this.t > this.life) this.dead = true; };
  Trace.prototype.draw = function (c) { crayonLine(c, this.pts, this.color, 5.5, 1 - this.t / this.life); };

  // a tiny flower that pops up where the child made a dot (or where Hannah stepped)
  function Sprig(x, y, color, kind) {
    this.x = x; this.y = y; this.color = color || U.pick(U.rainbow); this.t = 0; this.r = 24; this.hy = 16; this.kind = kind || U.pick(['daisy', 'star', 'puff']);
    this.sq = { v: 0, vel: 5 }; this.hgt = U.rand(16, 26); this.note = U.randi(5, 12);
  }
  Sprig.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 160, 7, Math.min(dt, 1 / 30)); };
  Sprig.prototype.draw = function (c) {
    var k = U.ease.outBack(Math.min(1, this.t * 2.2)), sway = sin(this.t * 2 + this.x) * .08 + this.sq.v * .25;
    var spr = Art.get('sprig-' + this.kind + this.color, 30, 30, function (cc) { cc.translate(15, 15); Art.flowerHead(cc, this.kind, 7.2, this.color, { rnd: U.rng(7) }); }.bind(this));
    c.save(); c.translate(this.x, this.y); c.rotate(sway);
    c.strokeStyle = C.leafDark; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(2, -this.hgt * .5 * k, 0, -this.hgt * k); c.stroke();
    c.fillStyle = C.leaf; c.beginPath(); c.ellipse(4.5, -this.hgt * .35 * k, 5 * k, 2.4 * k, -.5, 0, TAU); c.fill();
    c.translate(0, -this.hgt * k); c.scale(k, k);
    c.drawImage(spr.c, -15, -15, 30, 30);
    c.restore();
  };
  Sprig.prototype.tap = function () { this.sq.vel += 6; H.A.tone('mar', this.note, .5); P.burst('petal', this.x, this.y - this.hgt, 4, { s0: 20, s1: 60, colors: [this.color, U.lighten(this.color, .4)], z0: 3, z1: 5 }); };
  H.Sprig = Sprig;

  // ------------------------------------------------------------ the World base
  function World(id) { this.id = id; }
  var WP = World.prototype;
  WP.isWorld = true; WP.ownParticles = true;
  WP.ui = { home: true };
  WP.canDraw = true; WP.flyMode = false; WP.hannaScale = .6;
  WP.hello = 'wow';

  WP.enter = function (opts) {
    opts = opts || {};
    var S = H.Save.data, self = this;
    if (opts.resume && this.built && this.builtH === G.H) {       // coming back from the Heart Bloom: everything is still here
      this.busy = false; this.stroke = null; this.dragE = null; this.choice = null;
      this.hannah.stop(); this.hannah.jy = 0; this.hannah.spin = 0;
      H.A.music(this.musicId || this.id);
      this.focus = [this.hannah.x, this.hannah.y - 70 * this.hannah.s];
      G.after(.8, function () { self.hannah.play('cheer'); });
      return;
    }
    this.t = 0; this.ents = []; this.stroke = null; this.dragE = null; this.steer = false; this.flyTarget = null;
    this.waves = []; this.lens = null; this.choice = null; this.glowWave = null; this.hintGlow = null;
    this.cam = { x: 0, y: 0, z: 1 }; this.hintStage = 0; this.colorI = U.randi(0, 6); this.resting = false; this.busy = false;
    this.earSeq = 0; this.lastEar = null; this.listened = false; this.reacted = 0;
    if (!opts.re) { this.visit = S.visits[this.id] = (S.visits[this.id] || 0) + 1; H.Save.save(); }
    this.rnd = U.rng(this.visit * 97 + this.id.length * 13 + this.id.charCodeAt(0));
    var h = this.hannah = new H.Hannah();
    h.s = this.hannaScale; h.outfit = S.home.outfit || 0;
    h.onStep = function (x, y, left) { self.onStep(x, y, left); };
    this.build(opts);
    this.built = true; this.builtH = G.H;
    H.A.music(this.musicId || this.id);
    this.focus = [h.x, h.y - 70 * h.s];
    if (!opts.re && !this.customArrival) {
      G.after(.7, function () { h.play('hop'); });
      G.after(1.35, function () { h.play('wave'); if (self.visit === 1 || U.chance(.35)) H.Voice.say(self.hello, h); });
    }
  };
  WP.exit = function () { H.Save.flush(); };
  WP.resize = function () { this.enter({ re: true }); };

  WP.add = function (e) { this.ents.push(e); return e; };
  WP.remove = function (e) { e.dead = true; };
  WP.toWorld = function (x, y) {
    var cam = this.cam;
    if (cam.z === 1 && !cam.x && !cam.y) return [x, y];
    return [(x - G.W / 2) / cam.z + G.W / 2 + cam.x, (y - G.H / 2) / cam.z + G.H / 2 + cam.y];
  };
  WP.nextColor = function () { return U.rainbow[this.colorI++ % U.rainbow.length]; };

  WP.update = function (dt) {
    var h = this.hannah, i, e;
    this.t += dt;
    if (this.depth && h.mode !== 'fly') h.s = this.depth(h.y);
    if (this.flyMode) this.fly(dt);
    h.update(dt);
    for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; if (e.update) e.update(dt, this); if (e.wig > 0 && !e.K) e.wig -= dt; }
    for (i = this.ents.length - 1; i >= 0; i--) if (this.ents[i].dead) this.ents.splice(i, 1);
    for (i = this.waves.length - 1; i >= 0; i--) { this.waves[i].t += dt; if (this.waves[i].t > 1.3) this.waves.splice(i, 1); }
    if (this.lens) {
      var L = this.lens; L.t += dt;
      if (L.t > .95 && !L.done) { L.done = true; P.burst('spark', L.x, L.y, 12, { s0: 40, s1: 120, colors: ['#A789F5', '#D9CCFF', '#FFFFFF'], z0: 3, z1: 6 }); H.A.sfx('discover'); if (L.reveal) L.reveal(); }
      if (L.t > 1.7) this.lens = null;
    }
    if (this.glowWave) { this.glowWave.t += dt; if (this.glowWave.t > 1.9) this.glowWave = null; }
    if (this.hintGlow) { this.hintGlow.life -= dt; if (this.hintGlow.life <= 0) this.hintGlow = null; }
    if (this.choice) this.choice.t += dt;
    if (this.stroke && Math.random() < dt * 14) {
      var lp = this.stroke.pts[this.stroke.pts.length - 1];
      P.spawn({ type: 'spark', x: lp[0] + U.rand(-6, 6), y: lp[1] + U.rand(-6, 6), size: U.rand(2, 4), color: U.lighten(this.stroke.color, .4), life: .5, g: 20 });
    }
    if (this.tick) this.tick(dt);
    this.hints();
  };

  // 5s: Hannah looks at something interesting · 8s: it wiggles and glows · 12s: she shows how
  WP.hints = function () {
    var idle = G.idle, h = this.hannah;
    if (idle < 1) { if (this.hintStage) { this.hintStage = 0; } return; }
    if (this.noHints || this.busy || G.locked || this.choice) return;
    if (this.hintStage === 0 && idle > 5) {
      var t0 = this.hintTarget ? this.hintTarget() : null;
      // when the Rainbow Heart Bloom is ready, her softly glowing diamond is the most interesting thing of all
      if (G.bloomReady && this.allowBloom !== false && !this.hideHanna) t0 = { x: h.pt.diamond[0], y: h.pt.diamond[1], r: 24, isDiamond: true };
      this.hintT = t0;
      if (!t0) { this.hintStage = -1; return; }
      this.hintStage = 1;
      if (t0.isDiamond) h.lookPlayer(); else h.lookAt(t0.x, t0.y - (t0.hy || 0));
      if (!h.busy() && h.mode !== 'fly') h.play(t0.isDiamond ? 'breathe' : 'curious');
    }
    var t = this.hintT;
    if (!t || t.dead) return;
    if (this.hintStage === 1 && idle > 8) {
      this.hintStage = 2; t.wig = 2.6; if (t.sq) t.sq.vel += 3;
      this.hintGlow = { t: t, life: 4 };
      H.A.sfx('twinkle', { vol: .5 });
    }
    if (t.isDiamond) { t.x = h.pt.diamond[0]; t.y = h.pt.diamond[1]; }
    if (this.hintStage === 2 && idle > 12) {
      this.hintStage = 3;
      if (!h.walk && h.mode !== 'fly' && !t.isDiamond) h.play('point', { x: t.x, y: t.y - (t.hy || 0) });
      H.UI.hint(t.x, t.y - (t.hy || 0), 3.2);
      t.wig = 3; this.hintGlow = { t: t, life: 4 };
    }
    if (this.hintStage === 3 && idle > 20) { G.idle = 3; this.hintStage = 0; h.lookPlayer(); }
  };

  WP.draw = function (c) {
    var cam = this.cam, h = this.hannah, i, e;
    c.save();
    if (cam.z !== 1 || cam.x || cam.y) { c.translate(G.W / 2, G.H / 2); c.scale(cam.z, cam.z); c.translate(-G.W / 2 - cam.x, -G.H / 2 - cam.y); }
    this.drawBg(c);
    var list = this._list || (this._list = []);
    list.length = 0;
    for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; e._z = e.z !== undefined ? e.z : e.y; list.push(e); }
    if (!this.hideHanna) list.push({ _z: this.hannaZ !== undefined ? this.hannaZ : h.y + .5, isH: 1 });
    list.sort(function (a, b) { return a._z - b._z; });
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e.isH) { if (this.drawHanna) this.drawHanna(c); else h.draw(c); }
      else if (e.draw) e.draw(c, this);
    }
    this.drawFx(c);
    if (this.drawFg) this.drawFg(c);
    P.draw(c);
    if (this.choice) this.drawChoice(c);
    c.restore();
    if (this.drawOverlay) this.drawOverlay(c);
  };

  // sound waves, wonder lens, heart glow, hint glow, the crayon stroke being drawn
  WP.drawFx = function (c) {
    var i, w;
    if (this.hintGlow && !this.hintGlow.t.dead) {
      var hg = this.hintGlow, tt = hg.t, a = Math.min(1, hg.life) * (.45 + .25 * sin(G.t * 6));
      Art.putGlow(c, '#FFF2B0', tt.x, tt.y - (tt.hy || 0), (tt.r || 30) * 1.7, a, true);
    }
    for (i = 0; i < this.waves.length; i++) {
      w = this.waves[i];
      var u = w.t / 1.3, r = 14 + u * 150;
      c.save();
      c.lineCap = 'round'; c.globalAlpha = (1 - u) * .85;
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 4.5;
      c.beginPath(); c.arc(w.x, w.y, r, w.a - .62, w.a + .62); c.stroke();
      c.strokeStyle = C.blush; c.lineWidth = 2;
      c.beginPath(); c.arc(w.x, w.y, r, w.a - .62, w.a + .62); c.stroke();
      c.restore();
    }
    if (this.glowWave) {
      var gw = this.glowWave, gu = gw.t / 1.9, gr = 20 + U.ease.out2(gu) * Math.max(G.W, G.H) * 1.05;
      c.save();
      c.globalCompositeOperation = 'lighter';
      var gg = c.createRadialGradient(gw.x, gw.y, gr * .55, gw.x, gw.y, gr);
      gg.addColorStop(0, 'rgba(255,214,150,0)'); gg.addColorStop(.72, 'rgba(255,190,215,' + (.26 * (1 - gu)) + ')'); gg.addColorStop(.9, 'rgba(255,233,168,' + (.36 * (1 - gu)) + ')'); gg.addColorStop(1, 'rgba(255,233,168,0)');
      c.fillStyle = gg; c.fillRect(gw.x - gr, gw.y - gr, gr * 2, gr * 2);
      c.restore();
    }
    if (this.lens) {
      var L = this.lens, lu = U.ease.outBack(Math.min(1, L.t / .5)), la = Math.min(1, (1.7 - L.t) * 3);
      var hp = this.hannah.pt.head;
      c.save();
      c.globalAlpha = la * .35; c.strokeStyle = '#A789F5'; c.lineWidth = 3; c.setLineDash([3, 9]); c.lineCap = 'round';
      c.beginPath(); c.moveTo(hp[0], hp[1]); c.lineTo(L.x, L.y); c.stroke(); c.setLineDash([]);
      c.globalAlpha = la;
      c.fillStyle = 'rgba(167,137,245,.22)'; c.beginPath(); c.arc(L.x, L.y, L.r * lu, 0, TAU); c.fill();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 6; c.stroke();
      c.strokeStyle = '#A789F5'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.4; c.beginPath(); c.arc(L.x, L.y, L.r * lu * .72, -2.3, -1.5); c.stroke();
      for (i = 0; i < 4; i++) {
        var sa = L.t * 3 + i * TAU / 4;
        c.save(); c.translate(L.x + cos(sa) * (L.r * lu + 9), L.y + sin(sa) * (L.r * lu + 9)); H.shape(c, 'spark', 4.5, '#E6DCFF', sa); c.restore();
      }
      c.restore();
    }
    if (this.stroke) crayonLine(c, this.stroke.pts, this.stroke.color, 6);
  };

  // ------------------------------------------------------------ hit testing
  WP.pick = function (x, y, draggable) {
    var best = null, bs = 1, i, e;
    for (i = 0; i < this.ents.length; i++) {
      e = this.ents[i];
      if (e.dead || e.hidden || !e.r) continue;
      if (draggable ? !e.drag : !e.tap) continue;
      if (e.noTouch) continue;
      var d = e.hit ? e.hit(x, y) : U.dist(x, y, e.x, e.y - (e.hy || 0)) / (e.r * (draggable ? 1.15 : 1));
      if (d < bs || (d < 1 && best && d === bs && (e.z || e.y) > (best.z || best.y))) { bs = d; best = e; }
    }
    return best;
  };

  WP.onTap = function (sx, sy) {
    var p = this.toWorld(sx, sy), x = p[0], y = p[1], h = this.hannah;
    if (this.busy) { this.sparkle(x, y); return; }
    h.lookPlayer();
    if (this.choice) { if (this.tapChoice(x, y)) return; }
    if (this.resting) this.standUp();
    var part = this.hideHanna ? null : h.hit(x, y);
    var e = this.pick(x, y);
    // things marked `pri` win over Hannah; `pri: 'soft'` wins only over her wide ears and paws
    var soft = part === 'earL' || part === 'earR' || part === 'pawL' || part === 'pawR';
    if (part && !(e && (e.pri === true || (e.pri === 'soft' && soft)))) { this.tapHanna(part, x, y); return; }
    if (e) {
      if (G.t - (e.lastTap || -9) < .16) return;     // forgiving with excited double taps
      e.lastTap = G.t;
      e.tap(x, y, this);
      return;
    }
    this.tapEmpty(x, y);
  };
  WP.sparkle = function (x, y, n) {
    P.burst('spark', x, y, n || 6, { s0: 30, s1: 100, colors: ['#FFE9A8', '#FFB6D9', '#FFFFFF', '#D9CCFF'], z0: 2.5, z1: 5.5, l0: .4, l1: .9 });
    H.A.tone('cel', U.randi(5, 12), .35);
  };
  WP.tapEmpty = function (x, y) {
    if (this.flyMode) { this.flyTo(x, y); this.sparkle(x, y, 4); return; }
    var gy = this.groundY ? this.groundY(x) : G.H * .62;
    if (y >= gy - 8) {
      this.walkTo(x, y);
      if (this.tapGround) this.tapGround(x, y); else this.puff(x, y);
    } else if (this.tapSky) this.tapSky(x, y); else this.sparkle(x, y);
  };
  WP.puff = function (x, y) {
    H.A.sfx('tap');
    P.burst('leaf', x, y, 4, { a0: -2.6, a1: -.5, s0: 30, s1: 80, g: 120, colors: ['#8FD49A', '#B5E8B0', '#FFE08A'], z0: 3, z1: 5, l0: .4, l1: .8 });
  };
  WP.walkTo = function (x, y, done) {
    var f = this.floor || [G.H * .7, G.H * .9];
    this.hannah.walkTo(U.clamp(x, 36, G.W - 36), U.clamp(y, f[0], f[1]), done);
  };
  // Brave Little Steps: flowers bloom under every paw
  WP.onStep = function (x, y) {
    H.A.sfx('step', { vol: .55 });
    if (this.noStepFlowers) return;
    P.spawn({ type: 'flower', x: x, y: y + 1, size: 4.6, color: U.pick(['#FFB6D9', '#FFC967', '#A789F5', '#FFFFFF', '#9EDFFF']), life: 2.8, g: 0, drag: 9, vr: 0, rot: U.rand(TAU) });
  };

  // ------------------------------------------------------------ Hannah's own touch reactions
  WP.tapHanna = function (part) {
    var h = this.hannah, self = this;
    G.wonder(.4);
    switch (part) {
      case 'nose': // she sneezes a tiny rainbow
        h.play('sneeze', {
          onSneeze: function (x, y) {
            P.burst('spark', x, y + 4, 12, { a0: .15 * Math.PI, a1: .85 * Math.PI, s0: 60, s1: 180, z0: 2.5, z1: 5.5, colors: U.rainbow, g: 40, l0: .6, l1: 1.2 });
            self.add(new MiniRainbow(x, y + 26 * h.s));
          }
        });
        H.Save.secret('nose');
        break;
      case 'earL': case 'earR':
        var side = part === 'earL' ? 'L' : 'R', other = side === 'L' ? 'R' : 'L';
        this.earSeq = (h.earTap[other] > 0 && this.lastEar === other) ? this.earSeq + 1 : 1;
        this.lastEar = side; h.earTap[side] = 1.5;
        if (this.earSeq >= 3) {
          this.earSeq = 0; h.play('earDance'); H.A.sfx('giggle'); H.Save.secret('earDance');
          P.burst('note', h.x, h.y - 150 * h.s, 6, { a0: -2.6, a1: -.5, s0: 40, s1: 110, g: -10, colors: U.rainbow, z0: 5, z1: 8 });
        } else this.listen();
        break;
      case 'pawL': h.play('waveL'); H.A.sfx('squeak', { vol: .5 }); break;
      case 'pawR': h.play('wave'); H.A.sfx('squeak', { vol: .5, pitch: 1 }); break;
      case 'belly': h.play('laugh'); H.A.sfx('giggle'); break;
      case 'diamond': this.heartDiamond(); break;
      case 'bow':
        h.play('bowBounce'); H.A.sfx('sparkle');
        P.burst('spark', h.pt.bow[0], h.pt.bow[1], 8, { s0: 30, s1: 90, colors: ['#FFB6D9', '#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
        break;
      default: // a gentle pat on the head
        h.play('nod'); h.kick('happy', 20); H.A.sfx('squeak', { vol: .4, pitch: 3 });
        P.burst('heart', h.pt.head[0], h.pt.head[1] - 40 * h.s, 3, { a0: -2.4, a1: -.7, s0: 20, s1: 60, g: -25, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 6 });
    }
    if (this.afterHanna) this.afterHanna(part);
  };

  // Superpower 01 — the Listening Ears
  WP.listen = function () {
    var h = this.hannah, self = this;
    h.play('listen');
    H.A.sfx('twinkle', { vol: .5 });
    for (var i = 0; i < 3; i++) {
      (function (k) {
        G.after(.25 + k * .26, function () {
          self.waves.push({ x: h.pt.earLT[0], y: h.pt.earLT[1], a: Math.PI * 1.15, t: 0 });
          self.waves.push({ x: h.pt.earRT[0], y: h.pt.earRT[1], a: -Math.PI * .15, t: 0 });
        });
      })(i);
    }
    if (!this.listened) { this.listened = true; H.Voice.say('listen', h); }
    G.after(.85, function () { if (self.onListen) self.onListen(); });
  };
  // a hiding place answers the listening ears (sound + a visible clue, so it works muted too)
  WP.answer = function (spot, sound, delay) {
    G.after(delay || 0, function () {
      if (spot.dead) return;
      spot.wig = 1.6; if (spot.sq) spot.sq.vel += 3;
      if (sound) H.A.sfx(sound, { vol: .7 });
      P.burst('note', spot.x, spot.y - (spot.hy || 20) - 10, 3, { a0: -2.3, a1: -.8, s0: 30, s1: 70, g: -15, colors: ['#FFFFFF', '#FFE9A8', '#FFB6D9'], z0: 5, z1: 8, l0: .8, l1: 1.4 });
    });
  };

  // Superpower 02 — Wonder Vision
  WP.vision = function (e, reveal) {
    var h = this.hannah;
    h.lookAt(e.x, e.y - (e.hy || 0));
    if (h.mode !== 'fly') h.play('curious');
    h.kick('wide', 4);
    H.A.sfx('sparkle', { pitch: 2 });
    this.lens = { x: e.x, y: e.y - (e.hy || 10), t: 0, r: (e.r || 30) + 12, reveal: reveal, done: false };
  };

  // Superpower 03 — the Heart Diamond (always available, never runs out)
  WP.heartDiamond = function () {
    var h = this.hannah, self = this;
    if (G.bloomReady && this.allowBloom !== false) { G.goto('bloom', { from: this.id, cx: h.pt.diamond[0], cy: h.pt.diamond[1] }); return; }
    if (h.act && h.act.name === 'heart') return;
    h.play('heart');
    H.A.sfx('glow');
    G.after(.85, function () {
      var d = h.pt.diamond;
      self.glowWave = { x: d[0], y: d[1], t: 0 };
      P.ring(d[0], d[1], '#FFE9A8', 120, 1.1, 4); P.ring(d[0], d[1], '#FFB6D9', 190, 1.4, 3);
      P.burst(['spark', 'heart'], d[0], d[1], 14, { s0: 60, s1: 200, g: -10, colors: ['#FFE9A8', '#FFB6D9', '#FFFFFF', '#F04BAE'], z0: 3, z1: 7, l0: .8, l1: 1.6 });
      for (var i = 0; i < self.ents.length; i++) {
        (function (e) {
          if (!e.onGlow) return;
          G.after(U.dist(d[0], d[1], e.x, e.y) / 420, function () { if (!e.dead) e.onGlow(self); });
        })(self.ents[i]);
      }
      if (self.onGlow) self.onGlow(d[0], d[1]);
      G.wonder(1);
    });
  };

  // ------------------------------------------------------------ dragging & drawing
  WP.onDragStart = function (sx, sy) {
    if (this.busy) { this.busyDrag = true; return; }
    this.busyDrag = false;
    var p = this.toWorld(sx, sy), e = this.pick(p[0], p[1], true);
    if (this.resting) this.standUp();
    if (e) {
      this.dragE = e; e.held = true; e.hx0 = e.x; e.hy0 = e.y;
      if (e.onPick) e.onPick(this);
      if (e.sq) e.sq.vel += 3;
      H.A.sfx('pick');
      return;
    }
    if (this.flyMode) { this.steer = true; this.flyTarget = [p[0], p[1]]; return; }
    if (this.canDraw) { this.stroke = { pts: [[p[0], p[1]]], color: this.nextColor() }; H.A.sfx('tap'); }
  };
  WP.onDragMove = function (sx, sy) {
    var p = this.toWorld(sx, sy);
    if (this.busyDrag) {                      // during a little show, a moving finger still paints sparkles
      if (Math.random() < .6) P.spawn({ type: 'spark', x: p[0] + U.rand(-5, 5), y: p[1] + U.rand(-5, 5), size: U.rand(2.5, 5), color: U.pick(U.rainbow), life: .7, g: 20 });
      return;
    }
    if (this.dragE) {
      var e = this.dragE;
      e.x = p[0]; e.y = p[1] + (e.holdDy === undefined ? (e.hy || 0) : e.holdDy);
      if (e.onDrag) e.onDrag(this);
      return;
    }
    if (this.steer) { this.flyTarget = [p[0], p[1]]; return; }
    if (this.stroke) {
      var pts = this.stroke.pts, l = pts[pts.length - 1];
      if (U.dist(l[0], l[1], p[0], p[1]) > 3.2 && pts.length < 900) { pts.push([p[0], p[1]]); if (this.onStroke) this.onStroke(p[0], p[1], this.stroke); }
    }
  };
  WP.onDragEnd = function () {
    if (this.busyDrag) { this.busyDrag = false; return; }
    if (this.dragE) {
      var e = this.dragE; this.dragE = null; e.held = false;
      var done = this.dropCommon(e);
      if (!done && this.dropEnt) done = this.dropEnt(e, e.x, e.y - (e.hy || 0));
      if (!done && e.onDrop) done = e.onDrop(this);
      if (!done && !e.free) G.tween(e, { x: e.hx0, y: e.hy0 }, .5, U.ease.outBack);
      if (e.sq) e.sq.vel += 2;
      H.A.sfx('place', { vol: .45 });
      return;
    }
    if (this.steer) { this.steer = false; return; }
    if (this.stroke) { var s = this.stroke; this.stroke = null; this.finishStroke(s); }
  };
  // things any world lets you do with Hannah
  WP.dropCommon = function (e) {
    var h = this.hannah, self = this;
    if (e.isButterfly && U.dist(e.x, e.y, h.pt.nose[0], h.pt.nose[1]) < 64 * h.s + 20) {
      e.onNose = h; e.noseT = 2.6; e.rest = 0;
      h.play('giggle'); G.after(.8, function () { H.A.sfx('giggle'); });
      H.Save.secret('butterflyNose'); G.wonder(1);
      return true;
    }
    if (e.isCloud && !e.noHat && h.near(e.x, e.y, 26)) {
      e.hidden = true; H.A.sfx('cloudGiggle'); H.Save.secret('cloudHat'); G.wonder(1);
      var spr = e.spr, cw = 56, chh = cw * spr.h / spr.w;
      h.hat = function (c, x, y) { c.drawImage(spr.c, x - cw / 2, y - chh * .62 + sin(G.t * 3) * 1.2, cw, chh); Art.face(c, x, y - chh * .1, .8, { mood: 'laugh' }); };
      h.play('amazed');
      G.after(5.5, function () { h.hat = null; e.hidden = false; e.x = h.x; e.y = h.pt.top[1]; G.tween(e, { x: e.hx0, y: e.hy0 }, 1.4, U.ease.io2); });
      return true;
    }
    if (e.isStar && U.dist(e.x, e.y, h.pt.bow[0], h.pt.bow[1]) < 60 * h.s + 18) {
      h.bowGlow = 1.6; h.play('bowBounce'); H.A.sfx('sparkle'); H.Save.secret('starBow'); G.wonder(1);
      P.burst('spark', h.pt.bow[0], h.pt.bow[1], 12, { s0: 40, s1: 120, colors: ['#FFE9A8', '#fff', '#FFC967'], z0: 3, z1: 6 });
      if (e.onBow) e.onBow(this); else G.tween(e, { x: e.hx0, y: e.hy0 }, .9, U.ease.io2);
      return true;
    }
    return false;
  };

  // Superpower 06 — Creative Paws: every mark becomes something delightful
  WP.finishStroke = function (s) {
    var info = analyze(s.pts);
    if (!info) { this.onTap.call(this, s.pts[0][0], s.pts[0][1]); return; }
    var h = this.hannah;
    // a loop drawn around Hannah makes her spin
    if (info.closed && info.kind !== 'scribble' && !this.hideHanna) {
      var b = info.box, hc = h.pt.belly;
      if (hc[0] > b.x && hc[0] < b.x + b.w && hc[1] > b.y && hc[1] < b.y + b.h && b.w > 70) {
        h.play('spin'); H.A.sfx('whoosh', { vol: .5 }); H.A.sfx('giggle', { vol: .6 }); H.Save.secret('spin'); G.wonder(1);
        this.add(new Trace(info.pts, s.color, 1.2));
        P.burst('spark', hc[0], hc[1], 14, { s0: 80, s1: 200, colors: U.rainbow, z0: 3, z1: 6 });
        return;
      }
    }
    G.wonder(1.5);
    if (this.strokeMade && this.strokeMade(info, s) === true) { this.react(info); return; }
    this.defaultCreation(info, s);
    this.react(info);
  };
  WP.defaultCreation = function (info, s) {
    var self = this, i, kind = info.kind, col = s.color, b = info.box;
    var gy = this.groundY ? this.groundY(info.cx) : G.H * .62;
    var inSky = this.flyMode || info.cy < gy - 20;
    var saved = Doodle.save(info, col, kind, this.id);
    switch (kind) {
      case 'dot':
        if (inSky) { this.sparkle(info.cx, info.cy, 8); P.burst('star', info.cx, info.cy, 3, { s0: 10, s1: 40, g: -8, colors: ['#FFE9A8', '#fff'], z0: 4, z1: 7, l0: 1, l1: 1.8 }); }
        else { this.add(new Sprig(info.cx, Math.max(info.cy, gy + 4), col)); H.A.sfx('grow', { pitch: U.randi(0, 4) }); }
        break;
      case 'heart':
        this.add(new HeartFriend(info, col, this)); H.A.sfx('hug'); H.Save.secret('heartFriend');
        P.burst('heart', info.cx, info.cy, 8, { s0: 40, s1: 120, g: -20, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 8 });
        break;
      case 'scribble':
        var sc = this.add(new Scribbly(info, col, this, saved));
        H.A.sfx('boing'); H.A.sfx('giggle', { vol: .6, pitch: 2 });
        P.burst('spark', info.cx, info.cy, 10, { s0: 50, s1: 140, colors: [col, '#fff', '#FFE9A8'], z0: 3, z1: 6 });
        if (this.onScribbly) this.onScribbly(sc);
        break;
      case 'circle':
        if (inSky || this.flyMode) { this.add(new SunDoodle(info, col)); H.A.sfx('fanfare', { vol: .6 }); }
        else { this.add(new Scribbly(info, col, this, saved)); H.A.sfx('boing'); }
        break;
      case 'arc':
        this.add(new RibbonDoodle(info, col, false)); H.A.sfx('sparkle'); H.A.sfx('fanfare', { vol: .5 });
        break;
      case 'wave':
        this.add(new RibbonDoodle(info, col, true)); H.A.sfx('splash', { vol: .7 }); H.A.sfx('ripple');
        break;
      default:
        this.add(new Trace(info.pts, col, 2.4));
        for (i = 0; i < 4; i++) {
          var p = info.pts[Math.floor((i + .5) / 4 * info.pts.length)];
          var bf = new H.Butterfly(p[0], p[1], i % 2 ? col : U.pick(U.rainbow));
          bf.area = this.flutter || [24, 90, G.W - 24, G.H * .7]; bf.pickTarget(); bf.life = 30;
          this.addButterfly(bf);
        }
        H.A.sfx('sparkle', { pitch: 1 });
    }
  };
  WP.addButterfly = function (bf) {
    var n = 0, first = null;
    for (var i = 0; i < this.ents.length; i++) if (this.ents[i].isButterfly) { n++; if (!first) first = this.ents[i]; }
    if (n >= 7 && first) first.dead = true;
    bf.tap = function (x, y, w) {
      this.trail = 4; H.A.tone('cel', U.randi(8, 13), .4); H.Save.secret('butterflyTrail');
      this.pickTarget(); this.rest = 0; G.wonder(.4);
    };
    return this.add(bf);
  };
  // Hannah notices what the child made (specific, never constant praise)
  WP.react = function (info) {
    var h = this.hannah;
    this.reacted++;
    if (h.busy() && h.mode !== 'fly') return;
    h.lookAt(info.cx, info.cy);
    if (h.mode === 'fly') return;
    if (this.reacted === 1) { h.play('amazed'); H.Voice.say('yours', h); }
    else if (this.reacted % 3 === 0) { h.play('clap'); H.Voice.say(U.pick(['idea', 'wow']), h); }
    else h.play(U.pick(['amazed', 'hop', 'curious']));
  };

  // ------------------------------------------------------------ Superpower 04 — Rainbow Flight
  WP.flyTo = function (x, y) { this.flyTarget = [x, y]; };
  WP.fly = function (dt) {
    var h = this.hannah, t = this.flyTarget, b = this.flyBounds || [36, 110 + G.safe.t, G.W - 36, G.H - 60];
    var cy = 72 * h.s;                       // steer by her body centre, not her feet
    var tx = t ? U.clamp(t[0], b[0], b[2]) : h.x, ty = t ? U.clamp(t[1] + cy, b[1] + cy, b[3]) : h.y;
    var k = this.flyK || 10, d = this.flyD || 5.2, mx = this.flyMax || 520;
    h.flyVX += ((tx - h.x) * k - h.flyVX * d) * dt;
    h.flyVY += ((ty - h.y) * k - h.flyVY * d) * dt;
    var sp = Math.sqrt(h.flyVX * h.flyVX + h.flyVY * h.flyVY);
    if (sp > mx) { h.flyVX *= mx / sp; h.flyVY *= mx / sp; }
    h.x += h.flyVX * dt; h.y += h.flyVY * dt;
    if (!t) { h.y += sin(this.t * 2) * 6 * dt; }
    else if (!this.steer && U.dist(h.x, h.y, tx, ty) < 6 && sp < 20) this.flyTarget = null;
  };

  // ------------------------------------------------------------ Superpower 05 — the Magic Smile (comfort choices)
  WP.offerChoices = function (friend, ids) {
    this.choice = { f: friend, ids: ids, t: 0 };
    H.A.sfx('twinkle');
  };
  WP.choicePos = function () {
    var ch = this.choice, n = ch.ids.length, sp = 66, out = [];
    var cx = U.clamp(ch.f.x, 20 + n * sp / 2, G.W - 20 - n * sp / 2);
    var top = (ch.f.top ? ch.f.top() : ch.f.y - 60) - 52;
    var cy = Math.max(G.safe.t + 120, top);
    for (var i = 0; i < n; i++) {
      var u = n === 1 ? 0 : i / (n - 1) - .5;
      out.push([cx + u * (n - 1) * sp, cy - (1 - 4 * u * u) * 12]);
    }
    return out;
  };
  WP.drawChoice = function (c) {
    var ch = this.choice, pos = this.choicePos();
    for (var i = 0; i < pos.length; i++) {
      var k = U.ease.outBack(U.clamp((ch.t - i * .09) * 3.5, 0, 1));
      if (k <= 0) continue;
      var bob = sin(G.t * 2.6 + i) * 3;
      c.save(); c.translate(pos[i][0], pos[i][1] + bob); c.scale(k, k);
      c.fillStyle = 'rgba(90,58,46,.14)'; c.beginPath(); c.arc(1, 3, 29, 0, TAU); c.fill();
      c.fillStyle = '#FFFDF6'; c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.fill();
      c.strokeStyle = C.blush; c.lineWidth = 3; c.stroke();
      Art.icon(c, ch.ids[i], 0, 0, 17);
      c.restore();
    }
  };
  WP.tapChoice = function (x, y) {
    var ch = this.choice, pos = this.choicePos();
    for (var i = 0; i < pos.length; i++) {
      if (U.dist(x, y, pos[i][0], pos[i][1]) < 40) {
        this.choice = null; H.A.sfx('pop');
        if (this.onChoice) this.onChoice(ch.f, ch.ids[i]);
        return true;
      }
    }
    this.choice = null;
    return false;
  };

  // ------------------------------------------------------------ small shared moments
  // a friend or creation joins the Wonder Book
  WP.discover = function (entry, quiet) {
    var fresh = H.Save.book(entry);
    if (!quiet) H.A.sfx('discover');
    G.wonder(2);
    return fresh;
  };
  // after a finished adventure: an optional, pressure-free rest
  WP.rest = function () {
    var h = this.hannah, self = this;
    if (h.mode === 'fly') return;
    h.setMode('sit'); this.resting = true;
    H.Voice.say('rest', h, { force: true });
    G.after(9, function () { if (self.resting) self.standUp(); });
  };
  WP.standUp = function () { this.resting = false; if (this.hannah.mode === 'sit') this.hannah.setMode('ground'); };
  WP.zoom = function (z, x, y, dur, ease) {
    var tx = x === undefined ? 0 : x - G.W / 2, ty = y === undefined ? 0 : y - G.H / 2;
    if (z >= 1) {                             // never look past the edge of the painted world
      var mx = G.W / 2 * (1 - 1 / z), my = G.H / 2 * (1 - 1 / z);
      tx = U.clamp(tx, -mx, mx); ty = U.clamp(ty, -my, my);
    }
    return G.tween(this.cam, { z: z, x: tx, y: ty }, dur || 1, ease || U.ease.io2);
  };
  WP.unzoom = function (dur) { return G.tween(this.cam, { z: 1, x: 0, y: 0 }, dur || 1, U.ease.io2); };

  // the tiny rainbow from a sneeze
  function MiniRainbow(x, y) { this.x = x; this.y = y; this.t = 0; this.r = 0; this.z = 9990; }
  MiniRainbow.prototype.update = function (dt) { this.t += dt; if (this.t > 2.4) this.dead = true; };
  MiniRainbow.prototype.draw = function (c) {
    var u = this.t / 2.4, k = U.ease.out3(Math.min(1, this.t * 2.2));
    Art.rainbow(c, this.x, this.y + 18, 26 * k, 12, Math.PI, Math.PI + Math.PI * k, Math.min(1, (1 - u) * 2.4));
  };

  // ------------------------------------------------------------ shared props
  // a baked sprite that can wobble and answer taps
  function Prop(spr, x, y, o) {
    o = o || {};
    this.spr = spr; this.x = x; this.y = y; this.ax = o.ax === undefined ? .5 : o.ax; this.ay = o.ay === undefined ? 1 : o.ay;
    this.r = o.r || 0; this.hy = o.hy || 0; this.z = o.z; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.t = U.rand(9);
    this.sway = o.sway || 0; this.s = o.s || 1; this.alpha = 1;
    if (o.tap) this.tap = o.tap;
  }
  Prop.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); };
  Prop.prototype.draw = function (c) {
    var rot = (this.sway ? sin(this.t * 1.4) * this.sway : 0) + (this.wig > 0 ? sin(this.t * 24) * .07 * Math.min(1, this.wig) : 0);
    var q = this.sq.v;
    if (!rot && abs(q) < .002 && this.s === 1 && this.alpha === 1) { Art.put(c, this.spr, this.x, this.y, this.ax, this.ay); return; }
    Art.putT(c, this.spr, this.x, this.y, rot, this.s * (1 + q * .12), this.s * (1 - q * .12), this.ax, this.ay, this.alpha);
  };
  H.Prop = Prop;

  // a soft cloud with a little face: tap it and it giggles; drag it around
  function Cloud(x, y, w, o) {
    o = o || {};
    this.x = x; this.y = y; this.w = w; this.h = w * .58; this.r = Math.max(40, w * .5); this.hx0 = x; this.hy0 = y;
    this.seed = o.seed || Math.floor(U.rand(1, 999)); this.tint = o.tint; this.warm = o.warm;
    this.mood = o.mood || 'smile'; this.sq = { v: 0, vel: 0 }; this.t = U.rand(9); this.drift = o.drift === undefined ? 5 : o.drift;
    this.isCloud = true; this.drag = o.drag !== false; this.free = true; this.z = o.z === undefined ? -100 : o.z; this.face = o.face !== false;
    this.blink = 0; this.blinkT = U.rand(2, 5); this.moodT = 0; this.noHat = o.noHat; this.rainT = 0; this.wig = 0; this.holdDy = 0;
    var self = this;
    this.spr = Art.get('cloud-' + this.seed + '-' + Math.round(w) + (this.tint || '') + (this.warm || ''), w + 16, this.h + 16, function (c) {
      Art.cloud(c, (w + 16) / 2, (self.h + 16) / 2 + 2, w, self.h, { rnd: U.rng(self.seed), tint: self.tint, warm: self.warm });
    });
  }
  Cloud.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 5); } if (this.blink > 0) this.blink -= dt;
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = this.baseMood || 'smile'; }
    if (!this.held && this.drift) this.x += sin(this.t * .35) * this.drift * dt;
    if (this.rainT > 0) {
      this.rainT -= dt;
      if (Math.random() < dt * 40) P.spawn({ type: 'drop', x: this.x + U.rand(-this.w * .32, this.w * .32), y: this.y + this.h * .3, vy: 150, g: 240, drag: 0, size: 3.2, color: '#9EDFFF', life: .7, vr: 0, rot: 0 });
    }
  };
  Cloud.prototype.draw = function (c) {
    if (this.hidden) return;
    var q = this.sq.v, wob = this.wig > 0 ? sin(this.t * 22) * .05 * Math.min(1, this.wig) : 0;
    c.save(); c.translate(this.x, this.y + sin(this.t * 1.1) * 2.5); c.rotate(wob); c.scale(1 + q * .14, 1 - q * .14);
    c.drawImage(this.spr.c, -this.spr.w / 2, -this.spr.h / 2, this.spr.w, this.spr.h);
    if (this.face) Art.face(c, 0, this.h * .1, Math.max(.9, this.w / 80), { mood: this.mood, blink: this.blink > 0 ? 1 : 0, ink: '#6C7BB5', blushColor: '#FFB6D9' });
    c.restore();
  };
  Cloud.prototype.emote = function (m, sec) { this.baseMood = this.baseMood || this.mood; this.mood = m; this.moodT = sec || 1.5; };
  Cloud.prototype.tap = function (x, y, w) {
    this.sq.vel += 5;
    if (this.mood === 'sleep') { // a sleeping cloud yawns
      this.baseMood = 'sleep'; this.emote('o', 1.4); H.A.sfx('yawn'); H.Save.secret('cloudYawn');
      P.burst('z', this.x + this.w * .3, this.y - this.h * .4, 3, { a0: -1.9, a1: -1.2, s0: 20, s1: 50, g: -10, colors: ['#8FA2DC'], z0: 5, z1: 8, l0: 1, l1: 1.6 });
    } else { this.emote('laugh', 1.2); H.A.sfx('cloudGiggle'); }
    P.burst('dot', this.x, this.y, 5, { s0: 20, s1: 70, g: -10, colors: ['#FFFFFF', '#E8F0FF'], z0: 3, z1: 6, alpha: .8 });
    if (this.onTapped) this.onTapped(w);
    G.wonder(.3);
  };
  H.Cloud = Cloud;

  H.World = World;
  H.Creations = { Scribbly: Scribbly, SunDoodle: SunDoodle, RibbonDoodle: RibbonDoodle, HeartFriend: HeartFriend, Trace: Trace, MiniRainbow: MiniRainbow };

  // helper to declare a world scene with less ceremony
  H.defineWorld = function (id, proto) {
    function W() { World.call(this, id); }
    W.prototype = Object.create(World.prototype);
    for (var k in proto) W.prototype[k] = proto[k];
    G.scenes[id] = W;
    return W;
  };
})();
