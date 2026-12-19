/* Hannah — The Little Wonder · World 5: Moonlight Island (cozy twilight).
   Light the stars, draw constellations, guide sleepy fireflies home, help a shy star shine,
   light a lantern path with the heart diamond — and draw Hannah's face in the stars, together. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI;

  var MOONBOW = ['#FFD3E8', '#FFE6C7', '#FFF9D2', '#D8F5E0', '#D2EAFF', '#E2D9FF'];
  var STARDUST = ['#FFF3C4', '#FFFFFF', '#FFE08A', '#E6DCFF'];

  function seg(k, a, b) { return U.clamp((k - a) / (b - a), 0, 1); }
  // Catmull-Rom point on a polyline, u in 0..1
  function curve(pts, u) {
    var n = pts.length - 1, f = U.clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    function cr(a, b, c2, d) { return .5 * ((2 * b) + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (-a + 3 * b - 3 * c2 + d) * t * t * t); }
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
  }

  // ---------------------------------------------------------------- baked little things
  function starSpr() {
    return Art.get('mn-star', 44, 44, function (c) { Art.star(c, 22, 23, 17, '#FFF3BF', { outline: '#FFC94F', lw: 2 }); }, 2);
  }
  function lanternSpr(lit) {
    return Art.get('mn-lant-' + (lit ? 1 : 0), 40, 56, function (c) {
      c.strokeStyle = '#8D7AA8'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(20, 54); c.lineTo(20, 42); c.stroke();
      var p = new Path2D();
      p.moveTo(11, 12); p.bezierCurveTo(2, 20, 2, 34, 11, 42); p.lineTo(29, 42); p.bezierCurveTo(38, 34, 38, 20, 29, 12); p.closePath();
      Art.crayon(c, p, { fill: lit ? '#FFDB78' : '#D6CAF0', dark: lit ? '#FFB347' : '#A998D6', box: [4, 12, 32, 30], outline: lit ? '#F0A23C' : '#8E7FC9', lw: 2, shade: .6, rnd: U.rng(5), n: 12, ang: 80 });
      var cap = lit ? '#F58FB5' : '#A192D4';
      Art.panel(c, 12, 8, 16, 5, 2, cap); Art.panel(c, 13, 41, 14, 4, 2, cap);
      c.strokeStyle = lit ? '#F0A23C' : '#8E7FC9'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(20, 8, 5, PI, TAU); c.stroke();
    }, 2);
  }
  function floatSpr() {
    return Art.get('mn-flant', 34, 46, function (c) {
      var p = new Path2D();
      p.moveTo(5, 7); p.quadraticCurveTo(17, 1, 29, 7); p.lineTo(25, 37); p.quadraticCurveTo(17, 41, 9, 37); p.closePath();
      var g = c.createLinearGradient(0, 4, 0, 40);
      g.addColorStop(0, '#FFEAB0'); g.addColorStop(.6, '#FFCB80'); g.addColorStop(1, '#FFA574');
      c.fillStyle = g; c.fill(p);
      c.strokeStyle = '#E8935A'; c.lineWidth = 1.6; c.globalAlpha = .8; c.stroke(p); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(232,147,90,.4)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(12.5, 4.5); c.lineTo(14, 38); c.moveTo(21.5, 4.5); c.lineTo(20, 38); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(17, 31, 6, 4.5, 0, 0, TAU); c.fill();
      Art.heart(c, 17, 16, 3.8, '#FF9FC2');
    }, 2);
  }
  var CRESCENT = null;
  function crescent() {
    if (CRESCENT) return CRESCENT;
    var p = new Path2D(), r = 1;
    p.arc(0, 0, r, .32 * PI, 1.68 * PI, false);
    p.bezierCurveTo(-r * .15, -r * .62, -r * .15, r * .62, cos(.32 * PI) * r, sin(.32 * PI) * r);
    p.closePath();
    return (CRESCENT = p);
  }

  // ---------------------------------------------------------------- Hannah's face, drawn in starlight
  // unit space: head is a circle of radius ~1 around 0,0. The ten guide stars sit on the outline.
  var FACE_PTS = [[-1.72, .93], [-1.33, -.66], [-.6, -.8], [0, -1.02], [.6, -.8], [1.33, -.66], [1.72, .93], [.86, .5], [0, .98], [-.86, .5]];
  var EAR = [[-.58, -.84], [-1.3, -.7], [-1.76, .08], [-1.74, .93], [-1.32, .9], [-1.05, .28], [-.94, -.3]];
  var INNER = [[-1.36, -.3], [-1.57, .28], [-1.5, .72], [-1.3, .6], [-1.2, .02]];
  var FP = null;
  function facePaths() {
    if (FP) return FP;
    function mir(a, s) { var o = []; for (var i = 0; i < a.length; i++) o.push([a[i][0] * s, a[i][1]]); return o; }
    var head = new Path2D(); head.arc(0, 0, .98, 0, TAU);
    var smile = new Path2D(); smile.moveTo(-.3, .45); smile.quadraticCurveTo(0, .78, .3, .45);
    var bow = new Path2D();
    for (var k = -1; k <= 1; k += 2) { bow.moveTo(0, -1.0); bow.bezierCurveTo(k * .12, -1.34, k * .46, -1.32, k * .43, -1.04); bow.bezierCurveTo(k * .44, -.8, k * .12, -.86, 0, -1.0); }
    FP = { earL: U.smooth(EAR, false), earR: U.smooth(mir(EAR, -1), false), inL: U.smooth(INNER, true), inR: U.smooth(mir(INNER, -1), true), head: head, smile: smile, bow: bow };
    return FP;
  }
  function glowStroke(c, path, lw) {
    c.strokeStyle = 'rgba(255,236,170,.3)'; c.lineWidth = lw * 3.6; c.stroke(path);
    c.strokeStyle = '#FFF8DC'; c.lineWidth = lw; c.stroke(path);
  }
  // k: how much of the drawing has appeared (0..1) · t: time for twinkles · a: overall alpha
  function hannaFace(c, x, y, S, k, t, a) {
    var F = facePaths(), i;
    a = a === undefined ? 1 : a;
    var a1 = seg(k, 0, .32), aL = seg(k, .36, .46), aR = seg(k, .5, .6), aN = seg(k, .64, .72), aS = seg(k, .74, .84), aB = seg(k, .88, 1);
    c.save();
    c.translate(x, y); c.scale(S, S);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (a1 > 0) {
      c.globalAlpha = a * a1;
      c.fillStyle = 'rgba(255,244,223,.16)'; c.fill(F.head); c.fill(F.earL); c.fill(F.earR);
      c.fillStyle = 'rgba(255,170,214,.42)'; c.fill(F.inL); c.fill(F.inR);
      glowStroke(c, F.earL, .055); glowStroke(c, F.earR, .055); glowStroke(c, F.head, .06);
    }
    // the big purple eyes with their lashes
    var eyes = [[-.38, -.1, aL, -PI * .74], [.38, -.1, aR, -PI * .26]];
    for (i = 0; i < 2; i++) {
      var e = eyes[i]; if (e[2] <= 0) continue;
      var pk = U.ease.outBack(e[2]), tw = 1 + .05 * sin(t * 2.6 + i);
      c.save(); c.globalAlpha = a * Math.min(1, e[2] * 2); c.translate(e[0], e[1]); c.scale(pk * tw, pk * tw);
      c.fillStyle = 'rgba(255,236,170,.3)'; c.beginPath(); c.arc(0, 0, .3, 0, TAU); c.fill();
      c.fillStyle = '#BDA4FF'; c.beginPath(); c.arc(0, 0, .2, 0, TAU); c.fill();
      c.strokeStyle = '#FFF8DC'; c.lineWidth = .05; c.stroke();
      c.fillStyle = '#7C5FE3'; c.beginPath(); c.arc(.01, .02, .11, 0, TAU); c.fill();
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(-.07, -.07, .06, 0, TAU); c.fill();
      c.strokeStyle = '#FFF8DC'; c.lineWidth = .045;
      for (var j = -1; j <= 1; j++) { var la = e[3] + j * .42; c.beginPath(); c.moveTo(cos(la) * .24, sin(la) * .24); c.lineTo(cos(la) * .37, sin(la) * .37); c.stroke(); }
      c.restore();
    }
    if (aN > 0) {
      c.globalAlpha = a * aN; c.fillStyle = '#FFF8DC';
      c.beginPath(); c.ellipse(0, .27, .1 * U.ease.outBack(aN), .075 * U.ease.outBack(aN), 0, 0, TAU); c.fill();
    }
    if (aS > 0) { c.globalAlpha = a * aS; glowStroke(c, F.smile, .055); }
    if (aB > 0) {
      c.globalAlpha = a * aB;
      c.fillStyle = 'rgba(244,96,184,.85)'; c.fill(F.bow);
      c.strokeStyle = '#FFD0EA'; c.lineWidth = .045; c.stroke(F.bow);
      c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(0, -1.0, .075, 0, TAU); c.fill();
    }
    c.restore();
    if (aB > 0) { // the heart diamond twinkles below, like on her chest
      c.save(); c.globalAlpha = a * aB;
      Art.putGlow(c, '#FFE9A8', x, y + 1.44 * S, S * .5 * (1 + .12 * sin(t * 3)), .6, true);
      Art.diamond(c, x, y + 1.44 * S, S * .2 * U.ease.outBack(aB), { lw: 1.4 });
      c.restore();
    }
  }
  // other scenes (the Wonder Book, the home) can draw the constellation too
  H.MoonArt = { hannaFace: hannaFace, FACE_PTS: FACE_PTS, MOONBOW: MOONBOW };

  // ---------------------------------------------------------------- a star in the sky
  function SkyStar(w, x, y, o) {
    o = o || {};
    this.w = w; this.x = x; this.y = y; this.r = 30; this.z = -500; this.lit = !!o.lit; this.made = !!o.made;
    this.sz = o.sz || U.rand(6.5, 9); this.ph = U.rand(TAU); this.t = U.rand(9); this.sq = { v: 0, vel: o.lit ? 5 : 0 };
    this.fl = o.lit ? 1 : 0; this.wig = 0; this.pop = o.made ? 0 : 1;
    this.note = Math.round(U.map(y, w.gy - 60, w.skyTop, 3, 12));    // higher star, higher note
  }
  SkyStar.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    this.fl = U.approach(this.fl, 0, 2.2, dt);
    if (this.pop < 1) this.pop = Math.min(1, this.pop + dt * 3.5);
  };
  SkyStar.prototype.draw = function (c) {
    var tw = .5 + .5 * sin(this.t * 2.3 + this.ph), wob = this.wig > 0 ? 1 + .35 * abs(sin(this.t * 9)) : 1, pop = U.ease.outBack(this.pop);
    if (!this.lit) {
      c.save(); c.translate(this.x, this.y);
      Art.putGlow(c, '#E9E0FF', 0, 0, 13 * wob, .28 + .14 * tw, false);
      c.globalAlpha = .72 + .25 * tw;
      H.shape(c, 'spark', this.sz * .78 * wob * (1 + this.sq.v * .3) * (1 + .1 * tw), '#F1EAFF', this.ph * .2);
      c.restore();
      return;
    }
    var k = this.sz / 11 * pop * (1 + .07 * tw + this.fl * .35 + this.sq.v * .25) * wob;
    Art.putGlow(c, '#FFE9A8', this.x, this.y, (20 + 5 * tw + this.fl * 16) * pop, .5 + .18 * tw + this.fl * .3, true);
    Art.putT(c, starSpr(), this.x, this.y, sin(this.t * 1.1 + this.ph) * .14, k, k, .5, .5);
  };
  SkyStar.prototype.tap = function (x, y, w) { w.tapStar(this); };
  SkyStar.prototype.onGlow = function () { if (this.lit) this.fl = 1; else this.sq.vel += 3; };

  // ---------------------------------------------------------------- the smiling crescent moon
  function Moon(x, y, r) {
    this.x = x; this.y = y; this.rad = r; this.r = r + 14; this.z = -560; this.t = 0; this.sq = { v: 0, vel: 0 }; this.smileT = 0; this.wig = 0;
    this.spr = Art.get('mn-moon-' + r, r * 2 + 12, r * 2 + 12, function (c) { Art.moon(c, r + 6, r + 6, r, { rnd: U.rng(11) }); }, 2);
  }
  Moon.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 120, 7, Math.min(dt, 1 / 30)); if (this.smileT > 0) this.smileT -= dt; };
  Moon.prototype.draw = function (c) {
    var r = this.rad, q = this.sq.v, big = this.smileT > 0;
    Art.putGlow(c, '#FFF3C9', this.x, this.y, r * (2.5 + (big ? .5 : 0) + .1 * sin(this.t * 1.2)), .55 + (big ? .2 : 0), true);
    c.save(); c.translate(this.x, this.y); c.rotate(sin(this.t * .6) * .04 + (this.wig > 0 ? sin(this.t * 20) * .05 : 0)); c.scale(1 + q * .1, 1 - q * .1);
    c.drawImage(this.spr.c, -this.spr.w / 2, -this.spr.h / 2, this.spr.w, this.spr.h);
    c.rotate(-.35); c.translate(-r * .53, 0); c.rotate(.35);
    Art.face(c, 0, -1, r / 30, { mood: big ? (this.smileT > 2.6 ? 'laugh' : 'smile') : ((this.t % 7) < 2.2 ? 'sleep' : 'smile'), blink: (this.t % 4.6) < .13 ? 1 : 0, ink: '#B5772A', gap: 5.4, blushColor: '#FF9FB0' });
    c.restore();
  };
  Moon.prototype.tap = function (x, y, w) { w.tapMoon(this); };
  Moon.prototype.onGlow = function () { this.sq.vel += 3; this.smileT = Math.max(this.smileT, 2); };

  // ---------------------------------------------------------------- a paper lantern drifting up into the sky
  function FloatLantern(w, x, y, i) {
    this.w = w; this.x = x; this.bx = x; this.y = y; this.i = i; this.r = 30; this.z = -700 + i; this.t = U.rand(9); this.sq = { v: 0, vel: 0 };
    this.vy = U.rand(5, 8.5); this.boost = 0; this.s = U.rand(.72, .92); this.wig = 0;
  }
  FloatLantern.prototype.hit = function (px, py) { return U.dist(px, py, this.x, this.y) / this.r * 1.3; };
  FloatLantern.prototype.update = function (dt, w) {
    this.t += dt; U.spring(this.sq, 0, 120, 6, Math.min(dt, 1 / 30));
    this.boost = U.approach(this.boost, 0, 1.2, dt);
    this.y -= (this.vy + this.boost * 40) * dt;
    this.x = this.bx + sin(this.t * .5 + this.i * 2) * 10;
    if (this.y < w.skyTop - 70) { this.y = w.gy - 6; this.bx = U.clamp(this.bx + U.rand(-30, 30), 20, G.W - 20); }
  };
  FloatLantern.prototype.draw = function (c, w) {
    var a = Math.min(1, (w.gy - 4 - this.y) / 40, (this.y - (w.skyTop - 70)) / 50);
    if (a <= 0) return;
    var fl = .8 + .2 * sin(this.t * 5 + this.i);
    Art.putGlow(c, '#FFD9A0', this.x, this.y, 30 * this.s, .5 * a * fl, true);
    Art.putT(c, floatSpr(), this.x, this.y, sin(this.t * .9 + this.i) * .08 + this.sq.v * .3, this.s, this.s, .5, .5, a);
  };
  FloatLantern.prototype.tap = function (x, y, w) {
    this.sq.vel += 5; this.boost = 1;
    H.A.tone('box', 6 + this.i * 2, .45); H.A.sfx('twinkle', { vol: .4, pitch: this.i });
    P.burst('spark', this.x, this.y, 7, { s0: 30, s1: 90, g: -20, colors: ['#FFE9A8', '#FFCB80', '#fff'], z0: 2.5, z1: 5 });
    w.hannah.lookAt(this.x, this.y);
    G.wonder(.3);
  };

  // ---------------------------------------------------------------- a sleepy lantern beside the path
  function Lantern(w, x, y, i) {
    this.w = w; this.x = x; this.y = y; this.i = i; this.r = 34; this.hy = 28; this.lit = 0; this.on = false; this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.wig = 0;
  }
  Lantern.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 160, 7, Math.min(dt, 1 / 30)); };
  Lantern.prototype.draw = function (c) {
    var q = this.sq.v, rot = sin(this.t * 1.3 + this.i) * .03 + (this.wig > 0 ? sin(this.t * 22) * .08 * Math.min(1, this.wig) : 0) + q * .12;
    c.fillStyle = 'rgba(60,50,120,.16)'; c.beginPath(); c.ellipse(this.x, this.y + 1, 12, 3.4, 0, 0, TAU); c.fill();
    if (this.lit > .01) {
      Art.putGlow(c, '#FFE3A0', this.x, this.y - 2, 46, .34 * this.lit, false);                         // light pooling on the grass
      Art.putGlow(c, '#FFD98A', this.x, this.y - 28, 44 + 4 * sin(this.t * 3 + this.i), .7 * this.lit, true);
    }
    c.save(); c.translate(this.x, this.y); c.rotate(rot); c.scale(1 + q * .1, 1 - q * .1);
    var a = lanternSpr(false), b = lanternSpr(true);
    if (this.lit < .99) c.drawImage(a.c, -20, -56, 40, 56);
    if (this.lit > .01) { c.globalAlpha = this.lit; c.drawImage(b.c, -20, -56, 40, 56); c.globalAlpha = 1; }
    Art.face(c, 0, -30, .72, { mood: this.lit > .5 ? (q > .08 ? 'laugh' : 'smile') : 'sleep', blink: (this.t % 3.7) < .12 ? 1 : 0, ink: this.lit > .5 ? '#A8621F' : '#6C5FA8', gap: 5.2 });
    c.restore();
  };
  Lantern.prototype.tap = function (x, y, w) { w.tapLantern(this); };

  // ---------------------------------------------------------------- sleepy fireflies and their glowing jar
  function Firefly(w, x, y, i) {
    this.w = w; this.x = x; this.y = y; this.ax = x; this.ay = y; this.i = i; this.t = U.rand(9); this.r = 34; this.z = 9100;
    this.drag = true; this.free = true; this.holdDy = 0; this.state = 'sleep'; this.sq = { v: 0, vel: 0 }; this.wig = 0;
    this.mood = 'sleep'; this.moodT = 0; this.zT = U.rand(1, 3); this.slot = 0; this.pri = true;
  }
  Firefly.prototype.update = function (dt, w) {
    this.t += dt; U.spring(this.sq, 0, 160, 7, Math.min(dt, 1 / 30));
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = 'sleep'; }
    if (this.state === 'home') {
      var sl = [[-8, 7], [8, 5], [0, -9]][this.slot % 3];
      this.x = w.jarPos[0] + sl[0] + sin(this.t * 1.3 + this.slot) * 1.5; this.y = w.jarPos[1] + sl[1] + cos(this.t * 1.1 + this.slot) * 1.5;
      return;
    }
    if (this.held) { this.ax = this.x; this.ay = this.y; this.mood = 'o'; this.moodT = .4; return; }
    if (this.state === 'fly') {
      var dx = w.jarPos[0] - this.ax, dy = w.jarPos[1] - this.ay, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 7) { w.fireflyHome(this); return; }
      var sp = Math.min(74, 30 + this.flyT * 40) * dt; this.flyT += dt;
      this.ax += dx / d * sp; this.ay += dy / d * sp;
      this.x = this.ax + sin(this.t * 3.1) * Math.min(10, d * .2); this.y = this.ay + cos(this.t * 4.3) * Math.min(7, d * .15);
      if (Math.random() < dt * 9) P.spawn({ type: 'dot', x: this.x, y: this.y + 6, size: 2.4, color: '#F4FFA8', life: .7, g: 10, drag: 2, add: true });
      return;
    }
    this.x = this.ax + sin(this.t * .7 + this.i) * 9; this.y = this.ay + sin(this.t * 1.1 + this.i * 2) * 5;
    this.zT -= dt;
    if (this.zT < 0) { this.zT = U.rand(2.4, 4); P.spawn({ type: 'z', x: this.x + 10, y: this.y - 12, vx: 8, vy: -16, g: -4, drag: .4, size: 4.5, color: '#FFFBD6', life: 1.5, vr: 0, rot: -.2 }); }
  };
  Firefly.prototype.draw = function (c) {
    var home = this.state === 'home', gl = .6 + .3 * sin(this.t * 2.2 + this.i * 1.7), k = (home ? .66 : 1) * (this.held ? 1.2 : 1), q = this.sq.v;
    var flap = this.state === 'fly' || this.held ? sin(this.t * 34) * .55 : sin(this.t * 2.6 + this.i) * .12;
    Art.putGlow(c, '#F4FFA8', this.x, this.y + 4 * k, (26 + gl * 7) * k, home ? .55 + gl * .3 : this.state === 'sleep' ? .45 + gl * .35 : .95, true);
    c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .2 * Math.min(1, this.wig) : sin(this.t * 1.4 + this.i) * .08);
    c.scale(k * (1 + q * .2), k * (1 - q * .2));
    c.fillStyle = 'rgba(255,255,255,.78)'; c.strokeStyle = 'rgba(190,200,240,.8)'; c.lineWidth = 1;
    c.save(); c.translate(-5, -6); c.rotate(-.7 - flap); c.beginPath(); c.ellipse(-4, 0, 7, 3.6, 0, 0, TAU); c.fill(); c.stroke(); c.restore();
    c.save(); c.translate(5, -6); c.rotate(.7 + flap); c.beginPath(); c.ellipse(4, 0, 7, 3.6, 0, 0, TAU); c.fill(); c.stroke(); c.restore();
    c.fillStyle = '#F0FF9C'; c.strokeStyle = '#C6DA5E'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(0, 8, 6, 5.6, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#FFE7A0'; c.strokeStyle = '#D8A64B'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, 8.6, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#B5843A'; c.lineWidth = 1.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3, -8); c.quadraticCurveTo(-5, -13, -8, -13); c.moveTo(3, -8); c.quadraticCurveTo(5, -13, 8, -13); c.stroke();
    Art.face(c, 0, -.5, .6, { mood: this.mood, gap: 5, ink: '#7A5524' });
    c.restore();
  };
  Firefly.prototype.tap = function (x, y, w) { w.callFirefly(this); };
  Firefly.prototype.onPick = function () { this.mood = 'o'; this.moodT = .6; H.A.sfx('firefly', { pitch: this.i }); };
  Firefly.prototype.onDrop = function (w) {
    this.ax = this.x; this.ay = this.y;
    if (U.dist(this.x, this.y, w.jarPos[0], w.jarPos[1]) < 64) w.fireflyHome(this);
    else if (this.state === 'sleep') { this.mood = 'smile'; this.moodT = 1.2; this.ay = Math.min(this.ay, G.H * .9); }
    return true;
  };
  Firefly.prototype.onGlow = function () { this.sq.vel += 3; if (this.state === 'sleep') { this.mood = 'smile'; this.moodT = 2; } };

  function Jar(w, px, py) {
    this.w = w; this.px = px; this.py = py; this.x = px + 36; this.y = py; this.hy = 52; this.r = 42; this.z = py; this.t = 0; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.hum = 0; this.pri = true;
    this.spr = Art.get('mn-jar', 96, 124, function (c) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      var post = new Path2D(); post.moveTo(20, 120); post.quadraticCurveTo(15, 44, 30, 24); post.quadraticCurveTo(44, 8, 56, 22);
      c.strokeStyle = '#7D5E72'; c.lineWidth = 7.5; c.stroke(post);
      c.strokeStyle = '#B48E86'; c.lineWidth = 5; c.stroke(post);
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(18, 110); c.quadraticCurveTo(14, 50, 28, 28); c.stroke();
      Art.leaf(c, 21, 62, 15, -2.5, '#8CCFBE', { rnd: U.rng(3) }); Art.leaf(c, 30, 22, 14, -2.1, '#9AD8C4', { rnd: U.rng(5) });
      c.strokeStyle = '#A98B78'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(56, 22); c.lineTo(56, 36); c.stroke();
      Art.panel(c, 45, 35, 22, 7, 3, '#D9B36E', '#B98A45', 1.6);
      var jar = new Path2D();
      jar.moveTo(46, 42); jar.bezierCurveTo(34, 48, 34, 60, 35, 76); jar.quadraticCurveTo(36, 90, 48, 90); jar.lineTo(64, 90); jar.quadraticCurveTo(76, 90, 77, 76); jar.bezierCurveTo(78, 60, 78, 48, 66, 42); jar.closePath();
      c.fillStyle = 'rgba(232,242,255,.46)'; c.fill(jar);
      c.strokeStyle = '#E4ECFF'; c.lineWidth = 2.4; c.stroke(jar);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(41, 54); c.quadraticCurveTo(38, 64, 40, 78); c.stroke();
    }, 2);
  }
  Jar.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30)); this.hum = U.approach(this.hum, 0, .5, dt); };
  Jar.prototype.draw = function (c, w) {
    var n = w.homeCount, jx = w.jarPos[0], jy = w.jarPos[1], q = this.sq.v;
    c.fillStyle = 'rgba(60,50,120,.15)'; c.beginPath(); c.ellipse(this.px, this.py + 1, 13, 3.6, 0, 0, TAU); c.fill();
    if (n > 0) {
      Art.putGlow(c, '#FFF3A8', jx, jy + 30, 30 + n * 12, .16 * n, false);
      Art.putGlow(c, '#FFF3A8', jx, jy, 30 + n * 12 + sin(this.t * 2) * 3 + this.hum * 16, .22 + .16 * n + this.hum * .2, true);
    }
    var rot = (this.wig > 0 ? sin(this.t * 20) * .03 * Math.min(1, this.wig) : 0) + q * .04 + sin(this.t * 1.1) * .008;
    Art.putT(c, this.spr, this.px, this.py, rot, 1, 1, 20 / 96, 120 / 124);
  };
  Jar.prototype.tap = function (x, y, w) { w.tapJar(this); };

  // ---------------------------------------------------------------- a shy little star hiding behind a cloud
  function ShyStar(w, x, y, sx, sy) {
    this.w = w; this.x = x; this.y = y; this.bx = x; this.by = y; this.sx = sx; this.sy = sy; this.r = 40; this.z = -90; this.t = 0;
    this.state = 'hide'; this.courage = 0; this.peek = { v: .5, vel: 0 }; this.pk = .5; this.mood = 'shy'; this.moodT = 0; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.fl = 0;
  }
  ShyStar.prototype.top = function () { return this.y - 24; };
  ShyStar.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30)); U.spring(this.peek, this.pk, 60, 9, Math.min(dt, 1 / 30));
    this.fl = U.approach(this.fl, 0, 1.6, dt);
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) { this.mood = this.state === 'hide' ? 'shy' : 'smile'; if (this.state === 'hide') this.pk = .5 + this.courage * .16; } }
    if (this.state === 'hide') this.y = this.by - this.peek.v * 18;
    if (this.state === 'rise' && Math.random() < dt * 26) P.spawn({ type: 'spark', x: this.x + U.rand(-8, 8), y: this.y + 12, size: U.rand(2.5, 5), color: U.pick(STARDUST), life: .9, g: 30, drag: 1 });
  };
  ShyStar.prototype.draw = function (c) {
    var bright = this.state === 'hide' ? this.courage / 2 : 1, tw = .5 + .5 * sin(this.t * 2.4);
    var k = (this.state === 'hide' ? 1.12 : 1.3) * (1 + this.sq.v * .2 + this.fl * .2 + (this.state === 'sky' ? .05 * tw : 0));
    Art.putGlow(c, '#FFE9A8', this.x, this.y, 26 + bright * 20 + this.fl * 14, .16 + bright * .5 + this.fl * .25, true);
    c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .12 * Math.min(1, this.wig) : sin(this.t * 1.2) * .06); c.scale(k, k);
    if (this.state === 'hide') c.globalAlpha = .78 + bright * .22;
    var s = starSpr(); c.drawImage(s.c, -22, -22, 44, 44);
    c.globalAlpha = 1;
    Art.face(c, 0, 2.5, .68, { mood: this.mood, blink: (this.t % 3.9) < .12 ? 1 : 0, ink: '#A8621F', gap: 5.4, blushColor: '#FF8FB0' });
    c.restore();
  };
  ShyStar.prototype.tap = function (x, y, w) { w.tapShy(this); };
  ShyStar.prototype.onGlow = function (w) { if (this.state === 'hide') w.warmShy(this, .4); else this.fl = 1; };

  // ---------------------------------------------------------------- a little star that fell onto the grass
  function FallenStar(w, slot, fall) {
    this.w = w; this.slot = slot; this.x = slot.x; this.y = slot.y; this.r = 36; this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.wig = 0;
    this.isStar = true; this.drag = !fall; this.pri = true; this.holdDy = 0; this.taps = 0; this.jy = 0; this.bowT = 0; this.fall = fall ? 0 : 1; this.fx = slot.x + U.rand(60, 120); this.pond = 0;
    slot.star = this;
  }
  FallenStar.prototype.update = function (dt, w) {
    this.t += dt; U.spring(this.sq, 0, 170, 7, Math.min(dt, 1 / 30));
    this.z = this.held || this.bowT > 0 || this.pond ? 9200 : this.y + 12;
    if (this.fall < 1) {
      this.fall = Math.min(1, this.fall + dt * 1.1);
      if (Math.random() < dt * 40) P.spawn({ type: 'spark', x: this.cx(), y: this.cy(), size: U.rand(2, 4.5), color: U.pick(STARDUST), life: .7, g: 20, drag: 1 });
      if (this.fall >= 1) { this.drag = true; this.sq.vel += 6; H.A.sfx('twinkle', { vol: .5 }); H.A.sfx('boing', { vol: .3 }); P.burst('spark', this.x, this.y, 8, { s0: 30, s1: 90, colors: STARDUST, z0: 2.5, z1: 5 }); }
    }
    if (this.bowT > 0) {
      var b = w.hannah.pt.bow; this.x = b[0]; this.y = b[1] - 9 * w.hannah.s; this.bowT -= dt; this.noTouch = true;
      if (Math.random() < dt * 7) P.spawn({ type: 'spark', x: this.x + U.rand(-12, 12), y: this.y + U.rand(-10, 10), size: U.rand(2, 4), color: U.pick(STARDUST), life: .7, g: -10 });
      if (this.bowT <= 0) { this.noTouch = false; G.tween(this, { x: this.slot.x, y: this.slot.y }, .9, U.ease.io2); }
    }
    if (this.held && Math.random() < dt * 14) P.spawn({ type: 'spark', x: this.x + U.rand(-8, 8), y: this.y + U.rand(-8, 8), size: U.rand(2, 4), color: U.pick(STARDUST), life: .6, g: 30 });
  };
  FallenStar.prototype.cx = function () { return this.fall < 1 ? U.lerp(this.fx, this.x, U.ease.out2(this.fall)) : this.x; };
  FallenStar.prototype.cy = function () { return this.fall < 1 ? U.lerp(-30, this.y, U.ease.in2(this.fall)) : this.y - this.jy; };
  FallenStar.prototype.draw = function (c) {
    var x = this.cx(), y = this.cy(), tw = .5 + .5 * sin(this.t * 2.6), air = this.held || this.bowT > 0 || this.fall < 1 || this.pond;
    var k = (this.bowT > 0 ? .62 : this.held ? 1.08 : .88) * (1 + this.sq.v * .2 + .04 * tw);
    if (!air) { c.fillStyle = 'rgba(60,50,120,.16)'; c.beginPath(); c.ellipse(this.x, this.y + 13, 12, 3.4, 0, 0, TAU); c.fill(); }
    Art.putGlow(c, '#FFE9A8', x, y, 28 + 5 * tw, .6, true);
    c.save(); c.translate(x, y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .2 * Math.min(1, this.wig) : sin(this.t * 1.5) * .1 + (this.fall < 1 ? this.fall * 6 : 0)); c.scale(k, k);
    var s = starSpr(); c.drawImage(s.c, -22, -22, 44, 44);
    Art.face(c, 0, 2.5, .62, { mood: this.held || this.jy > 3 ? 'laugh' : 'smile', blink: (this.t % 3.3) < .12 ? 1 : 0, ink: '#A8621F', gap: 5.4, blushColor: '#FF8FB0' });
    c.restore();
  };
  FallenStar.prototype.tap = function (x, y, w) {
    if (this.fall < 1 || this.pond) return;
    this.taps++; this.sq.vel += 5;
    H.A.tone('cel', 7 + this.taps, .5);
    P.burst('spark', this.x, this.y, 6, { s0: 30, s1: 90, colors: STARDUST, z0: 2.5, z1: 5 });
    if (this.taps >= 2) { w.starToPond(this); return; }
    var self = this; this.jy = 0;
    G.tween(this, { jy: 26 }, .22, U.ease.out2, function () { G.tween(self, { jy: 0 }, .3, U.ease.outBounce); });
    w.hannah.lookAt(this.x, this.y);
  };
  FallenStar.prototype.onDrop = function (w) {
    if (w.pond.inside(this.x, this.y, 12)) { w.splashStar(this); return true; }
    return false;
  };
  FallenStar.prototype.onBow = function () { this.bowT = 6; };

  // ---------------------------------------------------------------- the pond that mirrors the moon
  function Pond(w, x, y, rx, ry) {
    this.w = w; this.x = x; this.y = y; this.rx = rx; this.ry = ry; this.r = rx; this.z = y - 200; this.t = 0; this.rip = []; this.fish = []; this.wig = 0; this.sq = { v: 0, vel: 0 };
    this.spr = Art.get('mn-pond-' + Math.round(rx) + '-' + Math.round(ry), rx * 2 + 16, ry * 2 + 16, function (c) {
      var cx = rx + 8, cy = ry + 8, p = U.blob(cx, cy, rx, ry, 12, .05, U.rng(23));
      c.fillStyle = 'rgba(255,255,255,.35)'; c.save(); c.translate(0, -2); c.fill(U.blob(cx, cy, rx + 4, ry + 3, 12, .05, U.rng(23))); c.restore();
      var g = c.createLinearGradient(0, cy - ry, 0, cy + ry);
      g.addColorStop(0, '#CBD6FB'); g.addColorStop(1, '#8D9DE8');
      c.fillStyle = g; c.fill(p);
      c.save(); c.clip(p);
      c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.ellipse(cx - rx * .3, cy - ry * .5, rx * .5, ry * .28, -.06, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,186,214,.3)'; c.beginPath(); c.ellipse(cx + rx * .4, cy + ry * .55, rx * .6, ry * .42, 0, 0, TAU); c.fill();
      c.restore();
      c.strokeStyle = '#7584D6'; c.lineWidth = 2.2; c.globalAlpha = .7; c.stroke(p); c.globalAlpha = 1;
      var pads = [[cx - rx * .62, cy + ry * .3, 10], [cx + rx * .7, cy - ry * .1, 8]];
      for (var i = 0; i < pads.length; i++) {
        var pd = pads[i];
        c.fillStyle = '#8ED6B8'; c.strokeStyle = '#58A892'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(pd[0], pd[1], pd[2], pd[2] * .46, 0, .35, TAU - .1); c.lineTo(pd[0], pd[1]); c.closePath(); c.fill(); c.stroke();
      }
      c.fillStyle = '#FFFFFF'; for (i = 0; i < 5; i++) { var a = i / 5 * TAU; c.beginPath(); c.ellipse(pads[0][0] - 2 + cos(a) * 3, pads[0][1] - 3 + sin(a) * 1.8, 2.6, 1.6, a, 0, TAU); c.fill(); }
      c.fillStyle = '#FFD166'; c.beginPath(); c.arc(pads[0][0] - 2, pads[0][1] - 3, 1.5, 0, TAU); c.fill();
    }, 2);
  }
  Pond.prototype.inside = function (px, py, pad) { var dx = (px - this.x) / (this.rx + (pad || 0)), dy = (py - this.y) / (this.ry + (pad || 0)); return dx * dx + dy * dy < 1; };
  Pond.prototype.hit = function (px, py) { var dx = (px - this.x) / (this.rx + 6), dy = (py - this.y) / (this.ry + 10); return Math.sqrt(dx * dx + dy * dy); };
  Pond.prototype.update = function (dt) {
    this.t += dt;
    for (var i = this.rip.length - 1; i >= 0; i--) { this.rip[i].t += dt; if (this.rip[i].t > 1.3) this.rip.splice(i, 1); }
    for (i = 0; i < this.fish.length; i++) { var f = this.fish[i]; f.t += dt; f.a += f.sp * dt * (1 + f.dart * 3); f.dart = U.approach(f.dart, 0, 2, dt); }
  };
  Pond.prototype.draw = function (c) {
    var i, rx = this.rx, ry = this.ry;
    Art.put(c, this.spr, this.x, this.y, .5, .5);
    c.save();
    c.beginPath(); c.ellipse(this.x, this.y, rx - 3, ry - 2, 0, 0, TAU); c.clip();
    // the moon, mirrored and shimmering
    c.save(); c.translate(this.x + rx * .2 + sin(this.t * 1.3) * 1.5, this.y + 1); c.scale(13, 5.6 + sin(this.t * 2) * .5); c.rotate(.35);
    c.fillStyle = 'rgba(255,244,196,.85)'; c.fill(crescent()); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.4; c.lineCap = 'round';
    for (i = 0; i < 4; i++) { var lx = this.x - rx * .5 + i * rx * .34 + sin(this.t * .8 + i) * 6, ly = this.y - ry * .3 + (i % 2) * ry * .6; c.globalAlpha = .3 + .3 * sin(this.t * 2 + i * 2); c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + 12, ly); c.stroke(); }
    c.globalAlpha = 1;
    for (i = 0; i < this.fish.length; i++) {
      var f = this.fish[i], k = Math.min(1, f.t * 2), fx = this.x + cos(f.a) * rx * f.rr, fy = this.y + sin(f.a) * ry * f.rr * .8, dir = -sin(f.a) * f.sp > 0 ? 1 : -1;
      Art.putGlow(c, '#FFF0A8', fx, fy, 17 * k, .7, true);
      c.save(); c.translate(fx, fy); c.scale(dir * k, k);
      c.fillStyle = '#FFE48A'; c.strokeStyle = '#F0A93C'; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(-12, -4.4 + sin(f.t * 12) * 1.4); c.lineTo(-12, 4.4 + sin(f.t * 12) * 1.4); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(0, 0, 7.6, 4.4, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#5A3A2E'; c.beginPath(); c.arc(3.6, -1, 1.1, 0, TAU); c.fill();
      c.restore();
    }
    c.restore();
    for (i = 0; i < this.rip.length; i++) {
      var rp = this.rip[i]; if (rp.t < 0) continue;
      var u = rp.t / 1.3;
      c.save(); c.globalAlpha = (1 - u) * .9; c.strokeStyle = rp.c; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(rp.x, rp.y, 6 + u * 40, 2.2 + u * 12, 0, 0, TAU); c.stroke(); c.restore();
    }
  };
  Pond.prototype.ripple = function (px, py, col) {
    px = U.clamp(px, this.x - this.rx * .7, this.x + this.rx * .7); py = U.clamp(py, this.y - this.ry * .5, this.y + this.ry * .5);
    for (var i = 0; i < 3; i++) this.rip.push({ x: px, y: py, t: -i * .16, c: col || U.pick(['#FFFFFF', '#FFF3C4', '#E6DCFF']) });
  };
  Pond.prototype.addFish = function () {
    if (this.fish.length >= 5) this.fish.shift();
    this.fish.push({ t: 0, a: U.rand(TAU), sp: U.pick([-1, 1]) * U.rand(.5, .85), rr: U.rand(.35, .72), dart: 0 });
  };
  Pond.prototype.tap = function (px, py, w) { w.tapPond(this, px, py); };
  Pond.prototype.onGlow = function () { this.ripple(this.x, this.y, '#FFE9A8'); };

  // ---------------------------------------------------------------- a pale rainbow made of moonlight
  function Moonbow(cx, cy, rad) { this.x = cx; this.y = cy; this.rad = rad; this.t = 0; this.z = -650; this.r = 0; this.life = 50; }
  Moonbow.prototype.update = function (dt) {
    this.t += dt; if (this.t > this.life) this.dead = true;
    if (this.t < 1.6) { var a = PI + PI * U.ease.out3(this.t / 1.6); if (Math.random() < dt * 30) P.spawn({ type: 'spark', x: this.x + cos(a) * this.rad * .9, y: this.y + sin(a) * this.rad * .9, size: U.rand(2, 4.5), color: U.pick(MOONBOW), life: .8, g: 10 }); }
  };
  Moonbow.prototype.draw = function (c) {
    var k = U.ease.out3(Math.min(1, this.t / 1.6)), a = Math.min(1, (this.life - this.t) / 4) * (.74 + .08 * sin(this.t * 1.3));
    var band = U.clamp(this.rad * .26, 14, 34);
    c.save(); c.globalAlpha = a * .3; c.strokeStyle = '#FFFFFF'; c.lineWidth = band + 10; c.lineCap = 'round';
    c.beginPath(); c.arc(this.x, this.y, this.rad - band / 2, PI, PI + PI * k); c.stroke(); c.restore();
    Art.rainbow(c, this.x, this.y, this.rad, band, PI, PI + PI * k, a, MOONBOW);
  };

  // ---------------------------------------------------------------- the constellation of Hannah's face
  function Face(w, x, y, S, done) {
    this.w = w; this.x = x; this.y = y; this.S = S; this.z = -540; this.t = 0; this.r = 1; this.wig = 0;
    this.active = false; this.done = !!done; this.n = done ? 10 : 0; this.k = done ? 1 : 0; this.a = done ? 1 : 0;
    this.lk = []; for (var i = 0; i <= 10; i++) this.lk.push(done ? 1 : 0);
    this.fl = []; for (i = 0; i < 10; i++) this.fl.push(0);
    this.shine = 0;
  }
  Face.prototype.pt = function (i) { return [this.x + FACE_PTS[i][0] * this.S, this.y + FACE_PTS[i][1] * this.S]; };
  Face.prototype.hit = function (px, py) {
    var i, best = 9, d;
    if (this.done) { var dx = (px - this.x) / (1.9 * this.S), dy = (py - (this.y + .1 * this.S)) / (1.3 * this.S); return Math.sqrt(dx * dx + dy * dy); }
    if (!this.active) return 9;
    for (i = 0; i < 10; i++) { var p = this.pt(i); d = U.dist(px, py, p[0], p[1]) / 42; if (d < best) best = d; }
    return best * .8;
  };
  Face.prototype.update = function (dt) {
    this.t += dt; this.shine = U.approach(this.shine, 0, 1.2, dt);
    for (var i = 0; i < 10; i++) this.fl[i] = U.approach(this.fl[i], 0, 2.4, dt);
  };
  Face.prototype.draw = function (c) {
    if (this.a <= .01) return;
    var i, p, q, spr = starSpr(), la = (this.k > .3 ? .34 : .9) * this.a;
    c.save(); c.lineCap = 'round';
    for (i = 1; i <= 10; i++) {
      var k = this.lk[i]; if (k <= 0) continue;
      p = this.pt(i - 1); q = this.pt(i % 10);
      var bx = p[0] + (q[0] - p[0]) * k, by = p[1] + (q[1] - p[1]) * k;
      c.globalAlpha = la * .3; c.strokeStyle = '#FFE9A8'; c.lineWidth = 7; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(bx, by); c.stroke();
      c.globalAlpha = la; c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(bx, by); c.stroke();
    }
    if (this.active) {                              // a faint dotted promise of the picture to come
      c.globalAlpha = .34 * this.a; c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.setLineDash([1, 8]);
      c.beginPath();
      for (i = this.n > 0 ? this.n - 1 : 0; i <= 10; i++) { p = this.pt(i % 10); if (i === (this.n > 0 ? this.n - 1 : 0)) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); }
      c.stroke(); c.setLineDash([]);
    }
    c.restore();
    if (this.k > 0) hannaFace(c, this.x, this.y, this.S, this.k, this.t, this.a * (.92 + .08 * sin(this.t * 1.4) + this.shine * .1));
    for (i = 0; i < 10; i++) {
      p = this.pt(i);
      var lit = i < this.n, next = this.active && i === this.n, tw = .5 + .5 * sin(this.t * 2.6 + i * 1.3);
      if (lit) {
        var s = (this.k > 0 ? .44 : .66) * (this.S / 52) * (1 + .08 * tw + this.fl[i] * (this.k > 0 ? .3 : .6) + this.shine * .15);
        Art.putGlow(c, '#FFE9A8', p[0], p[1], (18 + 4 * tw + this.fl[i] * 14) * (this.k > 0 ? .75 : 1), (.55 + this.fl[i] * .3) * this.a, true);
        Art.putT(c, spr, p[0], p[1], sin(this.t + i) * .15, s, s, .5, .5, this.a);
      } else {
        c.save(); c.translate(p[0], p[1]); c.globalAlpha = this.a * (next ? 1 : .75 + .25 * tw);
        if (!next) Art.putGlow(c, '#FFE9A8', 0, 0, 14 + 3 * tw, .5, true);
        if (next) {
          var pu = (this.t * 1.1) % 1;
          Art.putGlow(c, '#FFE9A8', 0, 0, 26 + 6 * tw, .8, true);
          c.strokeStyle = 'rgba(255,243,196,' + (1 - pu) + ')'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 10 + pu * 20, 0, TAU); c.stroke();
        }
        H.shape(c, 'spark', next ? 10 + 2.5 * tw : 7.5 + tw, '#FFE08A', this.t * .4 + i);
        c.restore();
      }
    }
  };
  Face.prototype.tap = function (x, y, w) { if (this.active) w.advanceFace(1); else if (this.done) w.twinkleFace(); };
  Face.prototype.onGlow = function (w) { if (this.done) this.shine = 1; else if (this.active) w.advanceFace(2); };

  // ================================================================ the island
  H.defineWorld('moon', {
    hannaScale: .6, hello: 'wow',

    build: function () {
      var W = G.W, Hh = G.H, self = this, S = H.Save.data, rnd = this.rnd, i;
      var gy = this.gy = Math.round(Hh * .56), top = this.skyTop = G.safe.t + 78;
      this.floor = [Hh * .7, Hh * .9];
      this.groundY = function () { return gy + 18; };
      this.depth = function (y) { return U.lerp(.54, .68, U.clamp((y - self.floor[0]) / (self.floor[1] - self.floor[0]), 0, 1)); };
      this.flutter = [24, Hh * .3, W - 24, Hh * .8];

      this.stars = []; this.cur = null; this.consts = []; this.lastStar = null; this.lastStarT = -9; this.litCount = 0; this.lastLitT = 0; this.savedConst = 0;
      this.pathLit = false; this.waitGlow = false; this.waitT = 0; this.scaredOnce = false; this.braveWalk = false;
      this.homeCount = 0; this.bowT = -99; this.bows = 0; this.shoot = null; this.shootT = U.rand(4, 8); this.faceIdle = 0; this.moonTaps = 0; this.chirpT = U.rand(3, 6);

      var mx = W * .84, my = top + 46, mr = 34;
      var fS = U.clamp((gy - top - 20) / 6.2, 40, 52), fx = W * .45, fy = top + (gy - 46 - top) * .46;
      var PP = this.path = [[.3, .91], [.46, .888], [.6, .842], [.72, .786], [.8, .735]];
      for (i = 0; i < PP.length; i++) PP[i] = [PP[i][0] * W, PP[i][1] * Hh];
      this.pathPts = []; for (i = 0; i <= 24; i++) this.pathPts.push(curve(PP, i / 24));
      var pondX = W * .66, pondY = Hh * .632, pondRX = 74, pondRY = Math.max(17, Math.min(21, Hh * .028));

      // ---------- painted backdrop
      this.bg = Art.get('moon-bg-' + Math.round(Hh) + '-' + Math.round(G.safe.t), W, Hh, function (c) {
        var r = U.rng(77), k;
        Art.wash(c, 0, 0, W, gy + 40, [[0, '#6268BE'], [.36, '#8D7DDA'], [.64, '#C29BDE'], [.84, '#F3B5CD'], [1, '#FFD8B6']], { rnd: r, blobs: 20 });
        for (k = 0; k < 80; k++) { var sx = r() * W, sy = r() * gy * .74; c.globalAlpha = .25 + r() * .5; c.fillStyle = r() < .3 ? '#FFF3C4' : '#FFFFFF'; c.beginPath(); c.arc(sx, sy, .7 + r() * 1.1, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
        Art.putGlow(c, '#FFF3C9', mx, my, 170, .5, false);
        for (k = 0; k < 4; k++) { c.globalAlpha = .55; Art.cloud(c, 30 + r() * (W - 60), gy - 84 + r() * 46, 80 + r() * 70, 22 + r() * 14, { rnd: r, outline: false, fill: '#F7E8F8', tint: '#C9B4EC', warm: '#FFD9C0' }); }
        c.globalAlpha = 1;
        // the calm sea around the island, mirroring the sky
        var sg = c.createLinearGradient(0, gy - 34, 0, gy + 24);
        sg.addColorStop(0, '#E9BFDC'); sg.addColorStop(1, '#A7A2E6');
        c.fillStyle = sg; c.fillRect(0, gy - 34, W, 64);
        c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.4; c.lineCap = 'round';
        for (k = 0; k < 30; k++) { var lx = r() * W, ly = gy - 30 + r() * 40, lw = 6 + r() * 22; c.globalAlpha = .2 + r() * .4; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + lw, ly); c.stroke(); }
        c.strokeStyle = '#FFF3C4';
        for (k = 0; k < 9; k++) { var gw = 8 + k * 3.4; c.globalAlpha = .65 - k * .05; c.beginPath(); c.moveTo(mx - gw + (r() - .5) * 8, gy - 30 + k * 4.2); c.lineTo(mx + gw + (r() - .5) * 8, gy - 30 + k * 4.2); c.stroke(); }
        c.globalAlpha = 1;
        // far little islands with cozy lights
        var far = Art.hillFn(gy + 4, 46, 14, W);
        Art.hills(c, W, far, Hh, '#A99ADF', '#B8AAE8', { rnd: r, hatch: false, line: '#8F7FCF', lineA: .45 });
        for (k = 0; k < 7; k++) {
          var hx = 16 + r() * (W - 32), hy2 = far(hx) + 3;
          if (hy2 > gy + 8) continue;
          c.fillStyle = '#8C7CCB'; c.beginPath(); c.moveTo(hx - 6, hy2); c.lineTo(hx - 6, hy2 - 7); c.lineTo(hx, hy2 - 13); c.lineTo(hx + 6, hy2 - 7); c.lineTo(hx + 6, hy2); c.closePath(); c.fill();
          Art.putGlow(c, '#FFD98A', hx, hy2 - 5, 10, .9, false);
          c.fillStyle = '#FFE9A8'; c.fillRect(hx - 1.8, hy2 - 7, 3.6, 4);
        }
        for (k = 0; k < 5; k++) { var tx = r() * W, ty = far(tx) + 4; c.globalAlpha = .75; Art.tree(c, tx, ty, .2 + r() * .1, { rnd: r, color: '#9B8FD8', trunk: '#8C7CCB' }); }
        c.globalAlpha = 1;
        // the island meadow
        var mfn = Art.hillFn(gy + 22, 12, 21, W);
        Art.hills(c, W, mfn, Hh, '#A9E0CC', '#74BFB2', { rnd: r, n: 120, hatchH: Hh - gy, line: '#62AC9F', lineA: .6 });
        var vg = c.createLinearGradient(0, gy + 30, 0, Hh);
        vg.addColorStop(0, 'rgba(150,130,220,0)'); vg.addColorStop(1, 'rgba(104,92,190,.3)');
        c.fillStyle = vg; c.fillRect(0, gy + 30, W, Hh - gy - 30);
        Art.putGlow(c, '#FFF6D8', W * .64, Hh * .68, 210, .42, false);
        // stepping stones winding to the pond
        for (k = 0; k <= 9; k++) {
          var pt = curve(PP, k / 9), sw = 15 - k * .45;
          c.save(); c.translate(pt[0] + (r() - .5) * 5, pt[1] + (r() - .5) * 3); c.rotate((r() - .5) * .5);
          c.fillStyle = 'rgba(70,60,140,.16)'; c.beginPath(); c.ellipse(1, 2.4, sw, sw * .42, 0, 0, TAU); c.fill();
          c.fillStyle = '#EDE6FA'; c.strokeStyle = '#B5A7E0'; c.lineWidth = 1.5;
          c.beginPath(); c.ellipse(0, 0, sw, sw * .42, 0, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-sw * .25, -sw * .1, sw * .4, sw * .12, 0, 0, TAU); c.fill();
          c.restore();
        }
        Art.grass(c, 0, gy + 32, W, '#5FA89C', 60, 10, r);
        for (k = 0; k < 40; k++) Art.grass(c, r() * W, gy + 44 + r() * (Hh - gy - 54), 22, r() < .5 ? '#5FA89C' : '#86CDBB', 4, 9, r);
        for (k = 0; k < 30; k++) {
          var qx = r() * W, qy = gy + 44 + r() * (Hh - gy - 54), qc = ['#FFFFFF', '#D9CCFF', '#FFE9A8', '#BFF3E0'][Math.floor(r() * 4)];
          Art.putGlow(c, qc, qx, qy, 7, .5, false);
          c.fillStyle = qc; c.globalAlpha = .9; c.beginPath(); c.arc(qx, qy, 1.5 + r() * 1.3, 0, TAU); c.fill(); c.globalAlpha = 1;
        }
        Art.paper(c, W, Hh, .05);
      });
      this.fg = Art.get('moon-fg', W, 100, function (c) {
        var r = U.rng(53);
        for (var k = 0; k < 2; k++) {
          var bx = k ? W - 4 : 4, dir = k ? -1 : 1;
          Art.leaf(c, bx, 98, 76, dir > 0 ? -1.1 : -PI + 1.1, '#5BA89C', { rnd: r, fat: .3 });
          Art.leaf(c, bx, 100, 60, dir > 0 ? -.55 : -PI + .55, '#77C3B3', { rnd: r, fat: .32 });
        }
        Art.grass(c, 0, 100, W, '#4C968C', 46, 14, r);
      });
      this.twinks = [];
      for (i = 0; i < 12; i++) this.twinks.push([rnd() * W, top - 40 + rnd() * (gy - top - 60), rnd() * TAU, 1.2 + rnd() * 1.6]);

      // ---------- sky things
      this.add({ x: 0, y: 0, r: 0, z: -600, draw: function (c) { self.drawLinks(c); } });
      this.moon = this.add(new Moon(mx, my, mr));
      for (i = 0; i < 3; i++) this.add(new FloatLantern(this, [W * .1, W * .93, W * .24][i], gy - 30 - i * (gy - top) * .3 - rnd() * 30, i));
      this.face = this.add(new Face(this, fx, fy, fS, !!S.hannaStars));

      var slotX = W * .87, slotY = Math.min(my + mr + 62, gy - 110);
      var tries = 0, want = Hh > 760 ? 14 : 12;
      while (this.stars.length < want && tries++ < 700) {
        var sx = 26 + rnd() * (W - 52), sy = top + 4 + rnd() * (gy - 66 - top - 4), ok = true;
        if (abs(sx - fx) < 2.3 * fS && sy > fy - 1.55 * fS && sy < fy + 1.9 * fS) ok = false;
        if (U.dist(sx, sy, mx, my) < mr + 34) ok = false;
        if (U.dist(sx, sy, slotX, slotY) < 46) ok = false;
        for (i = 0; ok && i < this.stars.length; i++) if (U.dist(sx, sy, this.stars[i].x, this.stars[i].y) < 54) ok = false;
        if (ok) this.stars.push(this.add(new SkyStar(this, sx, sy)));
      }

      // ---------- the shy star behind its cloud
      var cx = W * .86, cy = gy - 14;
      this.shy = this.add(new ShyStar(this, cx - 4, cy - 30, slotX, slotY));
      var sc = this.shyCloud = this.add(new H.Cloud(cx, cy, 78, { seed: 31, tint: '#C9B4EC', warm: '#FFD9C0', drift: 0, drag: false, noHat: true, face: false, z: -80 }));
      sc.tap = function (x, y, w) { this.sq.vel += 4; if (w.shy.state === 'hide') w.tapShy(w.shy); else { H.A.sfx('cloudGiggle'); P.burst('dot', this.x, this.y, 5, { s0: 20, s1: 70, g: -10, colors: ['#FFFFFF', '#EDE6FA'], z0: 3, z1: 6, alpha: .8 }); } };

      // ---------- the island
      this.pond = this.add(new Pond(this, pondX, pondY, pondRX, pondRY));
      var treeSpr = Art.get('mn-tree', 110, 140, function (c) { Art.tree(c, 55, 136, .86, { rnd: U.rng(41), color: '#8CCFBE', trunk: '#A98C8C' }); });
      this.add(new H.Prop(treeSpr, W * .02, gy + 62, { z: gy + 40 }));
      var px = W * .12, py = Hh * .715;
      this.jar = this.add(new Jar(this, px, py));
      this.jarPos = [px + 36, py - 56];
      this.lanterns = [];
      for (i = 0; i < PP.length; i++) this.lanterns.push(this.add(new Lantern(this, PP[i][0] - 16, PP[i][1] - 24, i)));
      this.flies = [];
      var fp = [[W * .58, gy + 30], [W * .56, Hh * .93], [W * .5, gy - 36]];
      for (i = 0; i < 3; i++) this.flies.push(this.add(new Firefly(this, fp[i][0], fp[i][1], i)));
      this.slots = [{ x: W * .74, y: Hh * .87 }, { x: W * .19, y: Hh * .765 }, { x: W * .9, y: Hh * .79 }];
      this.add(new FallenStar(this, this.slots[0])); this.add(new FallenStar(this, this.slots[1]));
      // two glowing mushrooms to bounce a note on
      var caps = ['#C6B0FF', '#FFB6D9'];
      for (i = 0; i < 2; i++) {
        (function (k) {
          var ms = Art.get('mn-mush-' + k, 50, 54, function (c) { Art.mushroom(c, 25, 52, 1, caps[k], { rnd: U.rng(60 + k) }); });
          var m = self.add(new H.Prop(ms, W * (.06 + k * .075), Hh * (.86 - k * .016), { r: 30, hy: 22, s: k ? .72 : .9 }));
          var base = H.Prop.prototype.draw;
          m.draw = function (c) { Art.putGlow(c, caps[k], this.x, this.y - 26 * this.s, 30 + this.sq.v * 30, .4 + abs(this.sq.v) * .5, true); base.call(this, c); };
          m.tap = function () { this.sq.vel += 6; H.A.tone('mar', 4 + k * 3, .5); P.burst('spark', this.x, this.y - 30, 5, { a0: -2.4, a1: -.7, s0: 30, s1: 80, g: 30, colors: [caps[k], '#fff'], z0: 2.5, z1: 5 }); G.wonder(.2); };
        })(i);
      }

      var h = this.hannah;
      h.x = W * .42; h.y = Hh * .775;
      if (S.hannaStars) G.after(3.4, function () { if (!h.busy() && !self.busy) { h.lookAt(fx, fy); self.face.shine = 1; } });
    },

    // ================================================================ stars & constellations
    lightStar: function (star) {
      if (star.lit) return false;
      var S = H.Save.data;
      star.lit = true; star.fl = 1; star.sq.vel += 5;
      this.litCount++; this.lastLitT = this.t;
      S.stars = Math.min(99, (S.stars || 0) + 1); H.Save.save();
      P.burst('spark', star.x, star.y, 7, { s0: 30, s1: 100, g: 10, colors: STARDUST, z0: 2.5, z1: 5.5, l0: .5, l1: 1 });
      P.ring(star.x, star.y, '#FFF3C4', 34, .6, 2);
      G.wonder(.6);
      return true;
    },
    tapStar: function (star) {
      var h = this.hannah, fresh = this.lightStar(star);
      if (!fresh) { star.fl = 1; star.sq.vel += 4; P.burst('spark', star.x, star.y, 4, { s0: 20, s1: 70, colors: STARDUST, z0: 2, z1: 4.5 }); }
      H.A.tone('cel', star.note, .5);
      if (fresh) H.A.sfx('twinkle', { vol: .45, pitch: star.note % 3 });
      var a = this.lastStar;
      if (a && a !== star && !a.dead && a.lit && G.t - this.lastStarT < 5) this.addLink(a, star);
      this.lastStar = star; this.lastStarT = G.t;
      h.lookAt(star.x, star.y);
      if (fresh && !h.busy()) { if (this.litCount === 1) h.play('amazed'); else if (this.litCount === 4) { h.play('clap'); H.Voice.say('wow', h); } }
    },
    mkLink: function (a, b, k) {
      var f = this.face, x = false, i, px, py;
      for (i = 1; i < 8 && !x; i++) { px = a.x + (b.x - a.x) * i / 8; py = a.y + (b.y - a.y) * i / 8; if (abs(px - f.x) < 1.85 * f.S && py > f.y - 1.3 * f.S && py < f.y + 1.6 * f.S) x = true; }
      return { a: a, b: b, ax: a.x, ay: a.y, bx: b.x, by: b.y, k: k || 0, x: x };
    },
    addLink: function (a, b) {
      var con = this.cur || (this.cur = { links: [], last: this.t, shine: 0 }), i, L;
      for (i = 0; i < con.links.length; i++) { L = con.links[i]; if ((L.a === a && L.b === b) || (L.a === b && L.b === a)) return; }
      con.links.push(this.mkLink(a, b, 0));
      con.last = this.t;
      H.A.sfx('twinkle', { vol: .3, pitch: 2 });
      if (con.links.length >= 9) this.finalize(con);
    },
    // a finished constellation glows softly and is kept in the Wonder Book
    finalize: function (con) {
      var S = H.Save.data, h = this.hannah, i;
      if (this.cur === con) this.cur = null;
      this.consts.push(con); if (this.consts.length > 5) this.consts.shift();
      con.shine = 1;
      if (con.links.length < 3) return;
      var pts = [], idx = {}, links = [];
      function id(x, y) { var key = Math.round(x) + ',' + Math.round(y); if (idx[key] === undefined) { idx[key] = pts.length; pts.push([x, y]); } return idx[key]; }
      for (i = 0; i < con.links.length; i++) links.push([id(con.links[i].ax, con.links[i].ay), id(con.links[i].bx, con.links[i].by)]);
      var b = U.bbox(pts), sc = Math.max(b.w, b.h, 1), norm = [];
      for (i = 0; i < pts.length; i++) {
        norm.push([Math.round((pts[i][0] - b.x) / sc * 1000) / 1000, Math.round((pts[i][1] - b.y) / sc * 1000) / 1000]);
        P.burst('spark', pts[i][0], pts[i][1], 3, { s0: 20, s1: 60, colors: STARDUST, z0: 2.5, z1: 5, delay: .4 });
      }
      S.constellations.push({ pts: norm, links: links });
      while (S.constellations.length > 6) S.constellations.shift();
      if (this.savedConst < 3) { this.savedConst++; this.discover({ k: 'constellation', pts: norm, links: links, uid: 'const' + H.Save.id() }); }
      else { H.A.sfx('sparkle'); H.Save.save(); }
      if (!h.busy() && !this.busy) { h.lookAt(b.cx, b.cy); h.play(this.savedConst === 1 ? 'amazed' : 'clap'); if (this.savedConst === 1) H.Voice.say('yours', h); }
    },
    drawLinks: function (c) {
      var i, j, con, L, n = this.consts.length, fa = this.face.a;
      c.save(); c.lineCap = 'round';
      for (i = 0; i <= n; i++) {
        con = i < n ? this.consts[i] : this.cur;
        if (!con) continue;
        var a = i < n ? Math.max(.3, 1 - (n - 1 - i) * .16) : 1, sh = con.shine > 0 ? con.shine : 0;
        for (j = 0; j < con.links.length; j++) {
          L = con.links[j];
          var k = U.clamp(L.k, 0, 1), bx = L.ax + (L.bx - L.ax) * k, by = L.ay + (L.by - L.ay) * k;
          if (k <= 0) continue;
          var la = a * (L.x ? U.lerp(1, .2, fa) : 1);                 // lines step back so Hannah's picture reads clearly
          c.globalAlpha = la * (.24 + sh * .3); c.strokeStyle = '#FFF2C2'; c.lineWidth = 7 + sh * 4;
          c.beginPath(); c.moveTo(L.ax, L.ay); c.lineTo(bx, by); c.stroke();
          c.globalAlpha = la * .85; c.strokeStyle = '#FFFFFF'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(L.ax, L.ay); c.lineTo(bx, by); c.stroke();
        }
      }
      c.restore();
    },
    newStar: function (x, y) {
      var st = this.add(new SkyStar(this, x, y, { lit: true, made: true, sz: U.rand(6, 8) })), S = H.Save.data, i;
      this.stars.push(st); this.litCount++; this.lastLitT = this.t;
      S.stars = Math.min(99, (S.stars || 0) + 1);
      if (this.stars.length > 30) { for (i = 0; i < this.stars.length; i++) if (this.stars[i].made) { this.stars[i].dead = true; this.stars.splice(i, 1); break; } }
      return st;
    },
    // the child's line becomes a constellation of its very own shape
    strokeConstellation: function (info, s) {
      var n = U.clamp(Math.round(info.len / 58), info.closed ? 4 : 3, 7), pts = U.resample(info.raw, info.closed ? n + 1 : n), i, j, used = [], self = this;
      if (info.closed) pts.pop();
      var con = { links: [], last: this.t, shine: 0 };
      for (i = 0; i < pts.length; i++) {
        var x = U.clamp(pts[i][0], 18, G.W - 18), y = U.clamp(pts[i][1], this.skyTop - 30, this.gy - 26), st = null, bd = 30;
        for (j = 0; j < this.stars.length; j++) { var o = this.stars[j], d = U.dist(x, y, o.x, o.y); if (!o.dead && d < bd && used.indexOf(o) < 0) { bd = d; st = o; } }
        if (st) this.lightStar(st); else st = this.newStar(x, y);
        st.fl = 1;
        used.push(st);
        (function (k, star) { G.after(k * .09, function () { H.A.tone('cel', star.note, .45); P.burst('spark', star.x, star.y, 4, { s0: 20, s1: 70, colors: STARDUST, z0: 2, z1: 4.5 }); }); })(i, st);
      }
      for (i = 1; i < used.length; i++) con.links.push(this.mkLink(used[i - 1], used[i], -(i - 1) * .32));
      if (info.closed && used.length > 2) con.links.push(this.mkLink(used[used.length - 1], used[0], -(used.length - 1) * .32));
      this.add(new H.Creations.Trace(info.pts, s.color, 1.5));
      H.Save.save();
      if (this.cur) this.finalize(this.cur);
      G.after(used.length * .1 + .3, function () { self.finalize(con); });
      this.cur = con; con.last = this.t + 99;      // stays "open" only until the timer above closes it
      this.lastStar = null;
    },

    // ================================================================ Hannah's face in the stars (signature moment)
    startFace: function () {
      var f = this.face, h = this.hannah, self = this, p = f.pt(0);
      if (f.active || f.done) return;
      f.active = true; this.faceIdle = 0;
      G.tween(f, { a: 1 }, 1.4, U.ease.out2);
      H.A.sfx('sparkle', { pitch: 1 }); H.A.sfx('twinkle', { vol: .5 });
      for (var i = 0; i < 10; i++) { var q = f.pt(i); P.burst('spark', q[0], q[1], 2, { s0: 10, s1: 40, colors: STARDUST, z0: 2, z1: 4, delay: .8 }); }
      h.lookAt(f.x, f.y);
      if (!h.busy()) h.play('amazed');
      H.Voice.say('what', h);
      G.after(1.8, function () { if (f.active && f.n === 0) { if (!h.busy()) h.play('point', { x: p[0], y: p[1] }); H.UI.hint(p[0], p[1], 3.2); } });
    },
    advanceFace: function (n) {
      var f = this.face, h = this.hannah, j, did = 0;
      if (!f.active || f.n >= 10) return;
      for (j = 0; j < n && f.n < 10; j++) {
        var i = f.n, p = f.pt(i), to = {};
        f.n++; f.fl[i] = 1; did++;
        if (i > 0) { to[i] = 1; G.tween(f.lk, to, .36, U.ease.out2, null, j * .12); }
        H.A.tone('cel', 4 + i, .5, H.A.now() + j * .12);
        P.burst('spark', p[0], p[1], 7, { s0: 30, s1: 100, colors: STARDUST, z0: 2.5, z1: 5.5, delay: j * .12 });
        P.ring(p[0], p[1], '#FFF3C4', 34, .6, 2);
      }
      this.faceIdle = 0; G.wonder(.5 * did);
      if (f.n >= 10) { this.completeFace(); return; }
      var q = f.pt(f.n);
      h.lookAt(q[0], q[1]);
      if (!h.busy() && (f.n === 3 || f.n === 7)) h.play('hop');
    },
    completeFace: function () {
      var self = this, f = this.face, h = this.hannah, S = H.Save.data, to = {}, th = [3, 5, 7, 6];
      this.busy = true; f.active = false; this.choice = null;
      h.stop(); h.lookAt(f.x, f.y); h.play('amazed');
      H.A.quiet(.45, .5);
      to[10] = 1; G.tween(f.lk, to, .5, U.ease.out2);
      if (!G.reduced()) this.zoom(1.13, f.x, f.y + G.H * .14, 1.9);
      G.tween(f, { k: 1 }, 3.4, U.ease.lin, null, .6);
      function pop(t, i, x, y) { G.after(t, function () { H.A.sfx('pop', { vol: .6, pitch: i }); H.A.tone('cel', 7 + i, .5); P.burst('spark', f.x + x * f.S, f.y + y * f.S, 6, { s0: 20, s1: 80, colors: STARDUST, z0: 2.5, z1: 5 }); }); }
      pop(.6 + 3.4 * .38, 0, -.38, -.1); pop(.6 + 3.4 * .52, 2, .38, -.1); pop(.6 + 3.4 * .66, 3, 0, .27);
      G.after(.6 + 3.4 * .76, function () { H.A.sfx('sparkle'); });
      G.after(.6 + 3.4 * .9, function () { H.A.sfx('twinkle'); P.burst('heart', f.x, f.y - f.S, 5, { s0: 20, s1: 70, g: -20, colors: ['#FFB6D9', '#F04BAE'], z0: 4, z1: 7 }); });
      G.after(4.3, function () {
        f.shine = 1; H.A.sfx('fanfare', { vol: .45 });
        for (var i = 0; i < 4; i++) H.A.tone('box', th[i], .55, H.A.now() + .1 + i * .34);
        for (i = 0; i < 10; i++) { f.fl[i] = 1; var p = f.pt(i); P.burst('spark', p[0], p[1], 4, { s0: 30, s1: 110, g: 20, colors: STARDUST, z0: 2.5, z1: 6, l0: .8, l1: 1.6 }); }
        h.play('cheer');
      });
      G.after(5.6, function () { self.unzoom(1.4); });
      G.after(6.9, function () {
        f.done = true;
        S.hannaStars = true;
        self.discover({ k: 'constellation', hannah: true, uid: 'c-hannah' }, true);
        self.discover({ k: 'moment', id: 'hannaStars', w: 'moon', uid: 'm-hannastars' }, true);
        G.wonder(2); H.Save.save();
        h.lookPlayer(); h.play('tilt'); H.Voice.say('weDrew', h, { force: true });
        H.A.quiet(1, 1.5);
      });
      G.after(9.4, function () { self.busy = false; });
      G.after(14, function () { if (!h.busy() && !self.busy && G.idle > 3) self.rest(); });
    },
    twinkleFace: function () {
      var f = this.face, h = this.hannah, th = [3, 5, 7, 6], i;
      f.shine = 1;
      for (i = 0; i < 4; i++) H.A.tone('box', th[i], .5, H.A.now() + i * .3);
      for (i = 0; i < 10; i++) { (function (k) { G.after(k * .08, function () { f.fl[k] = 1; var p = f.pt(k); P.burst('spark', p[0], p[1], 3, { s0: 20, s1: 70, colors: STARDUST, z0: 2, z1: 4.5 }); }); })(i); }
      h.lookAt(f.x, f.y);
      if (!h.busy()) { h.play('wave'); if (U.chance(.4)) H.Voice.say('weDrew', h); }
      G.wonder(.4);
    },

    // ================================================================ the moon, the pond, the moonbow
    tapMoon: function (m) {
      var h = this.hannah, i;
      m.sq.vel += 4; m.smileT = 4.2; this.moonTaps++;
      H.A.blip({ type: 'sine', f0: 392, f1: 392, dur: 1.2, vol: .06, att: .25, vib: 5, vibD: 4 });
      H.A.tone('cel', 7, .4); H.A.tone('cel', 9, .35, H.A.now() + .3);
      P.burst(['spark', 'star'], m.x - 8, m.y + 6, 12, { a0: .15 * PI, a1: .85 * PI, s0: 20, s1: 90, g: 26, drag: .6, colors: STARDUST, z0: 2.5, z1: 5.5, l0: 1, l1: 2 });
      for (i = 0; i < this.stars.length; i++) if (this.stars[i].lit) this.stars[i].fl = Math.max(this.stars[i].fl, .7);
      H.Save.secret('moonSmile');
      if (this.moonTaps === 1) G.wonder(1);
      h.lookAt(m.x, m.y);
      if (!h.busy()) h.play(this.moonTaps === 1 ? 'amazed' : 'wave');
      if (this.moonTaps % 3 === 0) this.riseBow();
    },
    tapPond: function (pd, px, py) {
      pd.ripple(px, py);
      H.A.sfx('ripple'); H.A.tone('cel', U.randi(6, 11), .35);
      P.burst('drop', px, py - 3, 4, { a0: -2.4, a1: -.7, s0: 50, s1: 110, g: 280, colors: ['#DDE6FF', '#fff'], z0: 2.2, z1: 3.6, l0: .4, l1: .7 });
      for (var i = 0; i < pd.fish.length; i++) pd.fish[i].dart = 1;
      if (this.moon.smileT > 0 || this.pathLit) this.riseBow();
      G.wonder(.3);
    },
    riseBow: function () {
      if (this.t - this.bowT < 14) return;
      var pd = this.pond, h = this.hannah, i;
      this.bowT = this.t; this.bows++;
      this.add(new Moonbow(pd.x, pd.y - 2, U.clamp(G.W * .33, 90, 130)));
      pd.ripple(pd.x, pd.y, '#FFE9A8');
      H.A.sfx('sparkle');
      for (i = 0; i < 6; i++) H.A.tone('cel', [5, 6, 7, 8, 9, 10][i], .32, H.A.now() + i * .1);
      H.Save.secret('moonbow');
      if (this.bows === 1) this.discover({ k: 'wonder', id: 'moonbow', w: 'moon', uid: 'w-moonbow' }, true);
      if (!h.busy() && !this.busy) { h.lookAt(pd.x, pd.y - 100); h.play('amazed'); }
    },
    starToPond: function (st) {
      var pd = this.pond, self = this;
      st.pond = 1; st.noTouch = true; st.drag = false; st.jy = 0;
      H.A.sfx('whoosh', { vol: .35 });
      G.tween(st, { x: pd.x - 8, y: pd.y }, .75, U.ease.io2, function () { self.splashStar(st); });
      G.tween(st, { jy: 70 }, .38, U.ease.out2, function () { G.tween(st, { jy: 0 }, .37, U.ease.in2); });
    },
    // secret: a star dropped in the water becomes a little glowing fish
    splashStar: function (st) {
      var pd = this.pond, h = this.hannah, self = this, x = U.clamp(st.x, pd.x - pd.rx * .6, pd.x + pd.rx * .6);
      st.dead = true; if (st.slot.star === st) st.slot.star = null;
      pd.addFish(); pd.ripple(x, pd.y, '#FFE9A8');
      H.A.sfx('splash', { vol: .6 }); H.A.sfx('sparkle', { pitch: 2 });
      P.burst('drop', x, pd.y - 3, 9, { a0: -2.6, a1: -.5, s0: 70, s1: 160, g: 300, colors: ['#DDE6FF', '#FFF3C4', '#fff'], z0: 2.5, z1: 4.5, l0: .4, l1: .8 });
      P.burst('spark', x, pd.y, 8, { s0: 30, s1: 90, colors: STARDUST, z0: 2.5, z1: 5 });
      H.Save.secret('starFish');
      var fresh = this.discover({ k: 'wonder', id: 'starFish', w: 'moon', uid: 'w-starfish' }, true);
      h.lookAt(pd.x, pd.y);
      if (!h.busy() && !this.busy) { h.play('amazed'); if (fresh) H.Voice.say('wow', h); }
      G.after(7, function () { self.dropStar(); });
    },
    dropStar: function () {
      var n = 0, i, free = null;
      for (i = 0; i < this.slots.length; i++) { if (this.slots[i].star && !this.slots[i].star.dead) n++; else if (!free) free = this.slots[i]; }
      if (n >= 2 || !free) return;
      this.add(new FallenStar(this, free, true));
      H.A.sfx('twinkle', { vol: .4, pitch: 2 });
    },

    // ================================================================ the lantern path (heart diamond + brave little steps)
    nearPath: function (x, y) {
      var best = 1e9;
      for (var i = 0; i < this.pathPts.length; i++) best = Math.min(best, U.dist(x, y, this.pathPts[i][0], this.pathPts[i][1]));
      return best;
    },
    hesitate: function (l) {
      var h = this.hannah, self = this;
      this.scaredOnce = true; this.waitGlow = true; this.waitT = 0;
      h.stop(); h.lookAt(l.x, l.y - 20);
      h.play('unsure'); H.A.sfx('shy');
      H.Voice.say('scared', h, { force: true });
      G.after(2.6, function () { if (self.waitGlow) { var d = h.pt.diamond; h.lookPlayer(); H.UI.hint(d[0], d[1], 3.4); } });
    },
    tapLantern: function (l) {
      var i, all = true;
      l.sq.vel += 4;
      if (l.on) {
        H.A.tone('box', 5 + l.i, .45);
        P.burst('spark', l.x, l.y - 30, 5, { s0: 20, s1: 70, g: -10, colors: ['#FFE9A8', '#FFD98A', '#fff'], z0: 2.5, z1: 5 });
        G.wonder(.2);
        return;
      }
      if (!this.scaredOnce) { this.hesitate(l); return; }
      this.lightLantern(l);                         // one gentle light at a time works too
      for (i = 0; i < this.lanterns.length; i++) if (!this.lanterns[i].on) all = false;
      if (all) this.pathDone();
    },
    lightLantern: function (l) {
      if (l.on) return;
      l.on = true; l.sq.vel += 5;
      G.tween(l, { lit: 1 }, .5, U.ease.out2);
      H.A.tone('box', 5 + l.i, .5); H.A.sfx('twinkle', { vol: .4, pitch: l.i % 3 });
      P.burst('spark', l.x, l.y - 30, 8, { s0: 30, s1: 100, g: -10, colors: ['#FFE9A8', '#FFD98A', '#fff'], z0: 2.5, z1: 5.5 });
      P.ring(l.x, l.y - 28, '#FFE9A8', 40, .7, 2.4);
      G.wonder(.5);
    },
    lightPath: function () {
      var self = this, n = 0;
      this.waitGlow = false;
      for (var i = 0; i < this.lanterns.length; i++) {
        if (this.lanterns[i].on) continue;
        (function (l, k) { G.after(.1 + k * .32, function () { self.lightLantern(l); }); })(this.lanterns[i], n++);
      }
      G.after(.1 + n * .32 + .35, function () { self.pathDone(); });
    },
    pathDone: function () {
      if (this.pathLit) return;
      var h = this.hannah, self = this;
      this.pathLit = true; this.waitGlow = false; this.busy = true; this.braveWalk = true; this.choice = null;
      h.stop(); h.lookPlayer(); h.play('nod');
      H.Voice.say('tryit', h, { force: true });
      G.after(1.7, function () { self.walkPath(); });
    },
    walkPath: function () {
      var h = this.hannah, self = this, PP = this.path, i0 = 0, bd = 1e9, i;
      for (i = 0; i < PP.length; i++) { var d = U.dist(h.x, h.y, PP[i][0], PP[i][1]); if (d < bd) { bd = d; i0 = i; } }
      if (i0 === PP.length - 1 && bd < 30) i0 = PP.length - 2;
      function step(k) {
        if (k >= PP.length) { self.pathEnd(); return; }
        h.walkTo(PP[k][0], U.clamp(PP[k][1], self.floor[0], self.floor[1]), function () { step(k + 1); }, 96);
      }
      step(i0);
    },
    pathEnd: function () {
      var h = this.hannah, self = this;
      this.braveWalk = false;
      h.lookPlayer(); h.play('cheer'); H.A.sfx('fanfare', { vol: .5 });
      G.after(.7, function () { H.Voice.say('ican', h, { force: true }); });
      G.after(1.2, function () { self.riseBow(); });
      this.discover({ k: 'moment', id: 'lanternPath', w: 'moon', uid: 'm-lanternpath' }, true);
      G.wonder(1);
      G.after(2.6, function () { self.busy = false; });
    },
    onStep: function (x, y, left) {
      H.World.prototype.onStep.call(this, x, y, left);
      if (this.braveWalk) {
        P.spawn({ type: 'glow', x: x, y: y, size: 12, color: '#FFD98A', life: 1.2, g: 0, drag: 9, vr: 0, rot: 0, add: true, alpha: .7 });
        P.spawn({ type: 'spark', x: x, y: y - 4, vy: -30, size: 3.5, color: '#FFF3C4', life: .8, g: -10 });
      }
    },

    // ================================================================ fireflies
    callFirefly: function (f) {
      var h = this.hannah;
      f.sq.vel += 4;
      if (f.state !== 'sleep') { H.A.sfx('firefly', { pitch: f.i }); return; }
      f.state = 'fly'; f.flyT = 0; f.mood = 'smile'; f.moodT = 99; f.ax = f.x; f.ay = f.y;
      H.A.sfx('yawn', { vol: .6 }); G.after(.5, function () { H.A.sfx('firefly', { pitch: f.i }); });
      h.lookAt(f.x, f.y);
      if (!h.busy()) h.play('wave');
    },
    fireflyHome: function (f) {
      if (f.state === 'home') return;
      var jar = this.jar, h = this.hannah, j = this.jarPos;
      f.state = 'home'; f.slot = this.homeCount++; f.r = 0; f.drag = false; f.z = jar.z + 1; f.mood = 'sleep'; f.moodT = 0;
      jar.sq.vel += 4; jar.hum = 1;
      H.A.sfx('firefly', { pitch: f.slot * 2 }); H.A.tone('cel', 5 + f.slot * 2, .5);
      P.burst('spark', j[0], j[1], 8, { s0: 30, s1: 90, colors: ['#F4FFA8', '#FFF3C4', '#fff'], z0: 2.5, z1: 5 });
      G.wonder(1.5);
      if (this.homeCount >= 3) {
        var nt = [5, 7, 9, 10];
        for (var i = 0; i < 4; i++) H.A.tone('cel', nt[i], .45, H.A.now() + .25 + i * .18);
        P.burst(['heart', 'spark'], j[0], j[1], 10, { s0: 30, s1: 110, g: -20, colors: ['#FFB6D9', '#F4FFA8', '#fff'], z0: 3, z1: 6, delay: .3 });
        this.discover({ k: 'wonder', id: 'fireflies', w: 'moon', uid: 'w-fireflies' });
        h.lookAt(j[0], j[1]);
        if (!h.busy() && !this.busy) h.play('clap');
        H.Voice.say('thanks', h);
      } else if (!h.busy() && !this.busy) { h.lookAt(j[0], j[1]); h.play('hop'); }
    },
    tapJar: function (jar) {
      var i, f, best = null, bd = 1e9, n = 0;
      jar.sq.vel += 4; jar.hum = 1;
      for (i = 0; i < this.flies.length; i++) {
        f = this.flies[i];
        if (f.state === 'home') { f.mood = 'smile'; f.moodT = 1.6; f.sq.vel += 4; H.A.tone('cel', 5 + f.slot * 2, .4, H.A.now() + n * .14); n++; }
        else if (f.state === 'sleep') { var d = U.dist(f.x, f.y, this.jarPos[0], this.jarPos[1]); if (d < bd) { bd = d; best = f; } }
      }
      if (!n) H.A.sfx('knock', { vol: .5 });
      P.burst('spark', this.jarPos[0], this.jarPos[1], 5, { s0: 20, s1: 70, colors: ['#F4FFA8', '#fff'], z0: 2.5, z1: 5 });
      if (best) this.callFirefly(best);              // the jar calls a sleepy firefly home
      G.wonder(.2);
    },

    // ================================================================ the shy little star (Magic Smile)
    tapShy: function (st) {
      var h = this.hannah;
      st.sq.vel += 3;
      if (st.state === 'sky') {
        st.fl = 1; st.mood = 'laugh'; st.moodT = 1.4; H.A.tone('cel', 11, .5); H.A.sfx('giggle', { vol: .4, pitch: 4 });
        P.burst('spark', st.x, st.y, 7, { s0: 30, s1: 100, colors: STARDUST, z0: 2.5, z1: 5.5 });
        G.wonder(.3);
        return;
      }
      if (st.state !== 'hide') return;
      st.pk = .95; st.moodT = 0; H.A.sfx('shy');
      h.lookAt(st.x, st.y);
      this.offerChoices(st, ['wave', 'sit', 'time', 'flower', 'hug']);
    },
    onChoice: function (st, id) {
      var h = this.hannah, self = this, love = id === 'time' || id === 'wave';
      h.lookAt(st.x, st.y);
      switch (id) {
        case 'wave': h.play('wave'); H.A.sfx('squeak', { vol: .4 }); break;
        case 'sit': h.setMode('sit'); G.after(3, function () { if (!self.resting) self.standUp(); }); break;
        case 'time':
          h.setMode('sit'); h.lookAt(this.moon.x, this.moon.y);
          H.A.tone('box', 5, .35); H.A.tone('box', 7, .3, H.A.now() + .5); H.A.tone('box', 6, .3, H.A.now() + 1);
          G.after(3.2, function () { if (!self.resting) self.standUp(); });
          break;
        case 'flower':
          h.play('point', { x: st.x, y: st.y });
          this.add(new H.Sprig(st.x - 34, this.gy + 34, '#FFE9A8', 'star')); H.A.sfx('grow', { pitch: 3 });
          break;
        default:
          h.play('hug'); H.A.sfx('hug', { vol: .6 });
          P.burst('heart', h.x, h.y - 110 * h.s, 4, { a0: -2.4, a1: -.7, s0: 20, s1: 60, g: -25, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 6 });
      }
      G.after(love ? .9 : .7, function () { self.warmShy(st, love ? 1 : .7, love); });
    },
    // every kind thing helps a little; this star loves a friendly wave and being given time
    warmShy: function (st, amt, love) {
      var h = this.hannah, self = this;
      if (st.state !== 'hide') return;
      st.courage = Math.min(2.2, st.courage + amt); st.fl = .6; st.sq.vel += 3;
      if (love) {
        st.mood = 'smile'; st.moodT = 2.4; st.pk = 1.2;
        H.A.sfx('twinkle', { vol: .5, pitch: 2 }); H.A.tone('cel', 9, .4);
        P.burst(['spark', 'heart'], st.x, st.y - 8, 6, { s0: 20, s1: 70, g: -16, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 2.5, z1: 5 });
      } else {
        st.mood = 'shy'; st.moodT = 1.8; st.pk = .12;                // it ducks down, blushing… and peeks out again
        H.A.sfx('shy'); P.burst('spark', st.x, st.y - 8, 3, { s0: 20, s1: 50, colors: ['#FFE9A8', '#fff'], z0: 2, z1: 4 });
        if (st.courage < 2 && amt > .5) H.Voice.say('slowly', h);
      }
      if (st.courage >= 2) G.after(love ? 1.5 : 2.1, function () { self.shineShy(st); });
    },
    shineShy: function (st) {
      var h = this.hannah, self = this;
      if (st.state !== 'hide') return;
      st.state = 'rise'; st.mood = 'laugh'; st.moodT = 4; st.z = -495; st.noTouch = true; this.choice = null;
      H.A.sfx('sparkle'); H.A.sfx('fanfare', { vol: .5 });
      for (var i = 0; i < 5; i++) H.A.tone('cel', 6 + i, .4, H.A.now() + i * .14);
      G.tween(st, { x: st.sx, y: st.sy }, 1.9, U.ease.io2, function () {
        st.state = 'sky'; st.noTouch = false; st.fl = 1; st.r = 36;
        P.burst(['spark', 'star'], st.x, st.y, 14, { s0: 40, s1: 140, g: 20, colors: STARDUST, z0: 3, z1: 6.5, l0: .8, l1: 1.6 });
        P.ring(st.x, st.y, '#FFF3C4', 60, .9, 3);
        self.litCount++; self.lastLitT = self.t;
        self.discover({ k: 'wonder', id: 'shyStar', w: 'moon', uid: 'w-shystar' });
        if (!self.busy) { h.lookPlayer(); h.play('cheer'); H.Voice.say('likeme', h, { force: true }); }
      });
      h.lookAt(st.sx, st.sy);
      if (!h.busy()) { if (h.mode === 'sit') this.standUp(); h.play('amazed'); }
    },

    // ================================================================ world hooks
    tick: function (dt) {
      var i, j, con, f = this.face, h = this.hannah;
      for (i = 0; i <= this.consts.length; i++) {
        con = i < this.consts.length ? this.consts[i] : this.cur;
        if (!con) continue;
        if (con.shine > 0) con.shine = Math.max(0, con.shine - dt * .6);
        for (j = 0; j < con.links.length; j++) if (con.links[j].k < 1) con.links[j].k += dt * 3.4;
      }
      if (this.cur && this.t - this.cur.last > 4.5) this.finalize(this.cur);
      // six shining stars call the secret picture out of the sky
      if (!f.active && !f.done && this.litCount >= 6 && !this.busy && !this.choice && !this.waitGlow && this.t - this.lastLitT > 1.4) this.startFace();
      if (f.active && f.n < 10 && !this.busy) {
        this.faceIdle += dt;
        if (this.faceIdle > 16) {                    // Hannah helps with the next star when nobody does
          var p = f.pt(f.n);
          if (!h.busy()) h.play('point', { x: p[0], y: p[1] });
          this.advanceFace(1); this.faceIdle = 10;
        }
      }
      if (this.waitGlow) {
        this.waitT += dt;
        if (this.waitT > 17 && !this.busy && !h.busy()) {      // …and shows how the heart diamond lights the way
          if (G.bloomReady) this.lightPath(); else { this.waitT = 9; this.heartDiamond(); }
        }
      }
      // a shooting star now and then
      this.shootT -= dt;
      if (this.shootT < 0 && !this.shoot) { this.shootT = U.rand(9, 16); this.shoot = { x: U.rand(G.W * .3, G.W * .95), y: this.skyTop - 30 + U.rand(0, 40), t: 0 }; }
      if (this.shoot) { this.shoot.t += dt; if (this.shoot.t > .9) this.shoot = null; }
      // crickets
      this.chirpT -= dt;
      if (this.chirpT < 0) { this.chirpT = U.rand(5, 10); this.chirp(.5); }
    },
    chirp: function (vol) {
      for (var k = 0; k < 3; k++) H.A.blip({ type: 'sine', f0: 4100, f1: 4250, dur: .05, vol: .022 * (vol || 1), delay: k * .075 });
    },
    drawBg: function (c) {
      var i, tw;
      Art.put(c, this.bg, 0, 0, 0, 0);
      c.save(); c.fillStyle = '#FFFFFF';
      for (i = 0; i < this.twinks.length; i++) {
        tw = this.twinks[i];
        c.globalAlpha = .35 + .4 * sin(this.t * tw[3] + tw[2]);
        c.beginPath(); c.arc(tw[0], tw[1], 1.3, 0, TAU); c.fill();
      }
      if (this.shoot) {
        var s = this.shoot, u = s.t / .9, x = s.x - u * 150, y = s.y + u * 80, g = c.createLinearGradient(x, y, x + 46, y - 24);
        g.addColorStop(0, 'rgba(255,255,255,' + (1 - u) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = 2.2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 46, y - 24); c.stroke();
      }
      c.restore();
    },
    drawFg: function (c) { Art.put(c, this.fg, 0, G.H - 98, 0, 0); },
    exit: function () { H.A.quiet(1, .4); H.World.prototype.exit.call(this); },
    drawHanna: function (c) {
      var h = this.hannah;
      h.draw(c);
      if (this.waitGlow && h.pt.diamond) {           // her diamond asks to be touched
        var d = h.pt.diamond, pu = .5 + .5 * sin(this.t * 5);
        Art.putGlow(c, '#FFE9A8', d[0], d[1], 24 + pu * 10, .5 + pu * .35, true);
      }
    },

    tapGround: function (x, y) {
      if (!this.pathLit && !this.scaredOnce && this.nearPath(x, y) < 28) { this.hesitate(this.lanterns[0]); return; }
      H.A.sfx('tap');
      P.burst('spark', x, y, 4, { a0: -2.6, a1: -.5, s0: 20, s1: 70, g: -10, colors: ['#FFF3C4', '#D9CCFF', '#BFF3E0'], z0: 2, z1: 4, l0: .5, l1: 1 });
      if (U.chance(.35)) { P.spawn({ type: 'glow', x: x, y: y - 6, vy: -26, vx: U.rand(-10, 10), g: -6, drag: .4, wob: 14, size: 7, color: '#F4FFA8', life: 2.2, vr: 0, add: true }); H.A.tone('cel', U.randi(8, 12), .28); }
    },
    tapSky: function (x, y) {
      this.sparkle(x, y, 5);
      P.spawn({ type: 'star', x: x, y: y, vy: 18, g: 12, size: 4, color: '#FFF3C4', life: 1.2 });
    },
    onListen: function () {
      var i, any = false, self = this;
      this.chirp(1.6); G.after(.5, function () { self.chirp(1.6); });
      for (i = 0; i < this.flies.length; i++) if (this.flies[i].state === 'sleep') { this.answer(this.flies[i], 'firefly', .3 + i * .45); any = true; }
      if (this.shy.state === 'hide') { this.answer(this.shy, 'shy', 1.5); G.after(1.5, function () { if (self.shy.state === 'hide') { self.shy.pk = 1; self.shy.moodT = 1.4; } }); any = true; }
      if (!any) for (i = 0; i < Math.min(5, this.stars.length); i++) { (function (st, k) { G.after(.2 + k * .22, function () { if (st.lit) { st.fl = 1; H.A.tone('cel', st.note, .35); } }); })(this.stars[i], i); }
    },
    onGlow: function () {
      var i;
      if (!this.pathLit) this.lightPath();
      else for (i = 0; i < this.lanterns.length; i++) this.lanterns[i].sq.vel += 4;
    },
    strokeMade: function (info, s) {
      var f = this.face, i, j, near = 0;
      if (info.cy > this.gy + 4) return false;                      // on the grass: flowers, scribble friends…
      if (f.active) {                                              // drawing across the guide stars joins them
        for (i = 0; i < 10; i++) { var p = f.pt(i); for (j = 0; j < info.pts.length; j++) if (U.dist(p[0], p[1], info.pts[j][0], info.pts[j][1]) < 40) { near++; break; } }
        if (near || (abs(info.cx - f.x) < 2 * f.S && abs(info.cy - f.y) < 1.5 * f.S)) {
          this.add(new H.Creations.Trace(info.pts, '#FFF3C4', 1.2));
          this.advanceFace(Math.max(2, near));
          return true;
        }
      }
      if (info.kind === 'heart' || info.kind === 'scribble') return false;
      if (info.kind === 'arc') {                                    // a rainbow made of moonlight
        var b = info.box;
        this.add(new Moonbow(b.cx, b.y + b.h, U.clamp(b.w / 2, 46, 190)));
        this.add(new H.Creations.Trace(info.pts, s.color, 1.2));
        H.A.sfx('sparkle'); for (i = 0; i < 6; i++) H.A.tone('cel', 5 + i, .32, H.A.now() + i * .1);
        H.Save.secret('moonbow'); this.bows++;
        if (this.bows === 1) this.discover({ k: 'wonder', id: 'moonbow', w: 'moon', uid: 'w-moonbow' }, true);
        return true;
      }
      if (info.kind === 'dot') {                                    // a dot is a brand new star
        var st = null, bd = 34;
        for (i = 0; i < this.stars.length; i++) { var d = U.dist(info.cx, info.cy, this.stars[i].x, this.stars[i].y); if (d < bd) { bd = d; st = this.stars[i]; } }
        if (st) this.tapStar(st);
        else { st = this.newStar(info.cx, U.clamp(info.cy, this.skyTop - 30, this.gy - 26)); H.A.tone('cel', st.note, .5); H.A.sfx('twinkle', { vol: .45 }); P.burst('spark', st.x, st.y, 7, { s0: 30, s1: 100, colors: STARDUST, z0: 2.5, z1: 5.5 }); H.Save.save(); }
        return true;
      }
      this.strokeConstellation(info, s);
      return true;
    },
    hintTarget: function () {
      var i, f = this.face, h = this.hannah, p, lit = 0, dark = null;
      if (f.active && f.n < 10) { p = f.pt(f.n); return { x: p[0], y: p[1], r: 26 }; }
      if (this.waitGlow && h.pt.diamond) return { x: h.pt.diamond[0], y: h.pt.diamond[1], r: 20 };
      for (i = 0; i < this.stars.length; i++) { if (this.stars[i].lit) lit++; else if (!dark) dark = this.stars[i]; }
      if (lit < 3 && dark) return dark;
      if (!this.pathLit) { for (i = 0; i < this.lanterns.length; i++) if (!this.lanterns[i].on) return this.lanterns[i]; }
      for (i = 0; i < this.flies.length; i++) if (this.flies[i].state === 'sleep') return this.flies[i];
      if (this.shy.state === 'hide') return this.shy;
      if (!f.done && dark) return dark;
      for (i = 0; i < this.slots.length; i++) if (this.slots[i].star && !this.slots[i].star.dead && !this.slots[i].star.pond) return this.slots[i].star;
      return this.moon;
    }
  });
})();
