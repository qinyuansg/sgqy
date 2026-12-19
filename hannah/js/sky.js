/* Hannah — The Little Wonder · World 2: The Rainbow Sky (a golden afternoon above the cotton clouds).
   Fly anywhere with one finger, paint the sky with a rainbow ribbon, bounce on clouds,
   turn clouds into animals, chase bubbles and ride a smiling sky whale. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var BAND = 20;                       // width of the rainbow ribbon
  var ANIMALS = ['bunny', 'whale', 'duck', 'bear', 'kitten'];
  var ASOUND = { bunny: 'squeak', whale: 'whale', duck: 'quack', bear: 'bear', kitten: 'meow' };

  // ---------------------------------------------------------------- the rainbow ribbon
  function mkLayer(w, h) {
    var R = Math.min(1.5, G.px || 1), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * R)); cv.height = Math.max(1, Math.ceil(h * R));
    var x = cv.getContext('2d');
    x.scale(R, R); x.lineCap = 'round'; x.lineJoin = 'round';
    return { c: cv, x: x, w: w, h: h };
  }
  function normal(pts, i) {
    var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
    return [dx / L, dy / L];
  }
  // one piece of ribbon between point i and i+1
  function seg(c, pts, i) {
    if (i < 0 || i + 1 >= pts.length) return;
    var a = normal(pts, i), b = normal(pts, i + 1), cols = U.rainbow, n = cols.length, bw = BAND / n;
    c.lineCap = 'round';
    for (var k = 0; k < n; k++) {
      var off = (k - (n - 1) / 2) * bw;
      c.strokeStyle = cols[k]; c.lineWidth = bw + .9;
      c.beginPath();
      c.moveTo(pts[i][0] - a[1] * off, pts[i][1] + a[0] * off);
      c.lineTo(pts[i + 1][0] - b[1] * off, pts[i + 1][1] + b[0] * off);
      c.stroke();
    }
  }

  // ---------------------------------------------------------------- cloud animals
  function puff(x, y, r) { var p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }
  function ell(x, y, rx, ry, rot) { var p = new Path2D(); p.ellipse(x, y, rx, ry, rot || 0, 0, TAU); return p; }
  function tri(x0, y0, x1, y1, x2, y2) { var p = new Path2D(); p.moveTo(x0, y0); p.lineTo(x1, y1); p.lineTo(x2, y2); p.closePath(); return p; }
  function shapeSprite(kind, w, seed) {
    var h = w * .58, sw = w * 1.8, sh = h * 3.1;
    return Art.get('sky-ca-' + kind + '-' + Math.round(w) + '-' + seed, sw, sh, function (c) {
      var rnd = U.rng(seed), u = w / 100, i, parts = [];
      c.translate(sw / 2, sh * .62);
      parts.push(ell(0, h * .2, w * .46, h * .27));
      var pf = Art.cloudPuffs(w, h, rnd, 5);
      for (i = 0; i < pf.length; i++) parts.push(puff(pf[i][0], pf[i][1], pf[i][2]));
      if (kind === 'bunny') {
        parts.push(ell(-15 * u, -h * .78, 9 * u, 25 * u, -.16), ell(13 * u, -h * .8, 9 * u, 26 * u, .2), puff(w * .5, h * .14, 10 * u));
      } else if (kind === 'bear') {
        parts.push(puff(-28 * u, -h * .58, 13 * u), puff(28 * u, -h * .58, 13 * u), puff(-24 * u, h * .44, 8.5 * u), puff(24 * u, h * .44, 8.5 * u));
      } else if (kind === 'kitten') {
        parts.push(tri(-40 * u, -h * .3, -31 * u, -h * 1.0, -6 * u, -h * .5), tri(40 * u, -h * .3, 31 * u, -h * 1.0, 6 * u, -h * .5));
        parts.push(puff(w * .5, h * .16, 8 * u), puff(w * .57, -h * .06, 7 * u), puff(w * .6, -h * .3, 6.5 * u), puff(w * .55, -h * .5, 6 * u));
      } else if (kind === 'duck') {
        parts.push(puff(-w * .36, -h * .52, 17 * u), ell(w * .46, -h * .16, 15 * u, 8.5 * u, -.75));
      } else if (kind === 'whale') {
        parts.push(puff(w * .45, -h * .04, 12 * u), ell(w * .57, -h * .38, 14 * u, 7.5 * u, -1.0), ell(w * .64, -h * .04, 14 * u, 7.5 * u, -.15));
        parts.push(puff(-10 * u, -h * .96, 6.5 * u), puff(-21 * u, -h * 1.2, 5.5 * u), puff(1 * u, -h * 1.22, 5.5 * u));
      }
      // paint it the way every cloud here is painted: soft outline, white body, blue belly, golden kiss
      c.strokeStyle = '#B7C4EA'; c.lineWidth = 3; c.lineJoin = 'round'; c.globalAlpha = .85;
      for (i = 0; i < parts.length; i++) c.stroke(parts[i]);
      c.globalAlpha = 1; c.fillStyle = '#FFFFFF';
      for (i = 0; i < parts.length; i++) c.fill(parts[i]);
      c.save();
      c.globalCompositeOperation = 'source-atop';
      var g = c.createLinearGradient(0, -h * .5, 0, h * .5);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(191,212,247,.55)');
      c.fillStyle = g; c.fillRect(-sw, -sh, sw * 2, sh * 2);
      var g2 = c.createRadialGradient(w * .2, -h * .5, 2, w * .2, -h * .5, w * .6);
      g2.addColorStop(0, 'rgba(255,224,170,.26)'); g2.addColorStop(1, 'rgba(255,224,170,0)');
      c.fillStyle = g2; c.fillRect(-sw, -sh, sw * 2, sh * 2);
      Art.hatch(c, -w / 2, 0, w, h * .5, '#BFD4F7', { n: Math.round(w / 9), ang: 80, jit: 8, a0: .1, a1: .25, len0: .2, len1: .5, rnd: rnd });
      c.lineCap = 'round'; c.strokeStyle = '#A9BCEA';
      if (kind === 'whale') {
        c.lineWidth = 1.8; c.globalAlpha = .85;
        for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-w * .4 + i * 3 * u, h * .2 + i * 4.5 * u); c.quadraticCurveTo(-w * .24, h * .3 + i * 4.5 * u, -w * .06, h * .25 + i * 4.5 * u); c.stroke(); }
      } else if (kind === 'duck') {
        c.lineWidth = 2.2; c.beginPath(); c.arc(4 * u, h * .08, 17 * u, .25, 2.2); c.stroke();
      }
      c.restore();
      // the little details that make it an animal
      c.lineCap = 'round';
      if (kind === 'bunny') {
        c.fillStyle = 'rgba(255,166,205,.6)';
        c.fill(ell(-15 * u, -h * .8, 4 * u, 17 * u, -.16)); c.fill(ell(13 * u, -h * .82, 4 * u, 18 * u, .2));
      } else if (kind === 'bear') {
        c.fillStyle = 'rgba(255,166,205,.6)';
        c.fill(puff(-28 * u, -h * .58, 6.5 * u)); c.fill(puff(28 * u, -h * .58, 6.5 * u));
      } else if (kind === 'kitten') {
        c.fillStyle = 'rgba(255,166,205,.6)';
        c.fill(tri(-34 * u, -h * .48, -30 * u, -h * .84, -16 * u, -h * .56)); c.fill(tri(34 * u, -h * .48, 30 * u, -h * .84, 16 * u, -h * .56));
        c.strokeStyle = '#9AA9D8'; c.lineWidth = 1.4; c.globalAlpha = .8;
        for (i = -1; i <= 1; i += 2) {
          c.beginPath(); c.moveTo(i * 23 * u, h * .2); c.lineTo(i * 37 * u, h * .14); c.moveTo(i * 23 * u, h * .27); c.lineTo(i * 37 * u, h * .3); c.stroke();
        }
        c.globalAlpha = 1;
      } else if (kind === 'duck') {
        var bx = -w * .36 - 15 * u, by = -h * .46;
        var bk = new Path2D(); bk.moveTo(bx + 2 * u, by - 6 * u); bk.quadraticCurveTo(bx - 15 * u, by - 1 * u, bx + 2 * u, by + 6 * u); bk.closePath();
        c.fillStyle = '#FFC967'; c.fill(bk); c.strokeStyle = '#E6A33A'; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke(bk);
      }
    }, 1.3);
  }
  var FACE = {   // where each cloud animal keeps its face: x, y (in units of w, h), size, eye gap, beak?
    cloud: [0, .1, 1, 7, 0], bunny: [0, .08, 1, 7, 0], bear: [0, .06, 1, 7.6, 0], kitten: [0, .1, 1, 7, 0],
    duck: [-.37, -.56, .74, 5, 1], whale: [-.14, .1, 1, 7.4, 0]
  };

  function CloudAnimal(x, y, w, seed) {
    this.x = x; this.y = y; this.w = w; this.h = w * .58; this.r = Math.max(42, w * .5); this.seed = seed;
    this.kind = 'cloud'; this.ki = -1; this.order = U.shuffle(ANIMALS.slice());
    this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.pop = 1; this.wig = 0; this.drift = U.rand(4, 7);
    this.isCloudAnimal = true; this.drag = true; this.free = true; this.holdDy = 0; this.z = 200;
    this.mood = 'smile'; this.moodT = 0; this.blink = 0; this.blinkT = U.rand(2, 5);
  }
  var CA = CloudAnimal.prototype;
  CA.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 5); } if (this.blink > 0) this.blink -= dt;
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = 'smile'; }
    if (!this.held) this.x += sin(this.t * .33) * this.drift * dt;
  };
  CA.emote = function (m, sec) { this.mood = m; this.moodT = sec || 1.4; };
  CA.draw = function (c) {
    var spr = shapeSprite(this.kind, this.w, this.seed), q = this.sq.v, f = FACE[this.kind];
    var wob = this.wig > 0 ? sin(this.t * 22) * .05 * Math.min(1, this.wig) : 0;
    c.save();
    c.translate(this.x, this.y + sin(this.t * 1.1) * 2.5); c.rotate(wob);
    c.scale(this.pop * (1 + q * .14), this.pop * (1 - q * .14));
    c.drawImage(spr.c, -spr.w / 2, -spr.h * .62, spr.w, spr.h);
    Art.face(c, f[0] * this.w, f[1] * this.h, f[2] * Math.max(.9, this.w / 82), { mood: this.mood, blink: this.blink > 0 ? 1 : 0, ink: '#6C7BB5', blushColor: '#FFB6D9', gap: f[3], noMouth: !!f[4] });
    c.restore();
  };
  // every tap puffs the cloud into a new animal
  CA.tap = function (x, y, w) {
    var self = this;
    this.ki = (this.ki + 1) % this.order.length; this.kind = this.order[this.ki];
    this.pop = .5; G.tween(this, { pop: 1 }, .5, U.ease.outBack);
    this.sq.vel += 4; this.emote('laugh', 1.5);
    H.A.sfx('pop', { pitch: this.ki }); H.A.sfx('cloudGiggle', { vol: .5 });
    G.after(.28, function () { H.A.sfx(ASOUND[self.kind], { vol: .55 }); });
    P.burst('dot', this.x, this.y, 12, { s0: 40, s1: 130, g: -6, colors: ['#FFFFFF', '#EAF1FF', '#FFE9C8'], z0: 4, z1: 9, alpha: .85, l0: .5, l1: 1 });
    P.burst('spark', this.x, this.y - this.h * .3, 5, { s0: 30, s1: 90, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
    w.madeAnimal(this);
  };
  CA.onGlow = function () { this.emote('laugh', 2.2); this.sq.vel += 4; };

  // ---------------------------------------------------------------- friendly bubbles
  function bubbleSprite(hue) {
    return Art.get('sky-bub-' + hue, 60, 60, function (c) {
      c.translate(30, 30);
      var g = c.createRadialGradient(-4, -5, 4, 0, 0, 25);
      g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(.72, U.rgba(hue, .2)); g.addColorStop(1, U.rgba(hue, .55));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill();
      var cols = ['#FF8FC4', '#FFC967', '#A9EACB', '#9EDFFF', '#A789F5'];
      c.lineCap = 'butt';
      for (var i = 0; i < cols.length; i++) { c.strokeStyle = cols[i]; c.globalAlpha = .8; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, 24, i / 5 * TAU, (i + 1) / 5 * TAU + .06); c.stroke(); }
      c.globalAlpha = 1; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3.2;
      c.beginPath(); c.arc(0, 0, 17.5, -2.55, -1.6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(10, 12, 3.2, 2, -.7, 0, TAU); c.fill();
    }, 1.5);
  }
  function Bubble(world, x, y, note) {
    this.x = x; this.y = y; this.note = note;
    this.R = U.rand(19, 25); this.r = Math.max(38, this.R + 14);
    this.t = U.rand(9); this.vx = U.rand(-10, 10); this.vy = -U.rand(16, 24); this.pop = 0; this.z = 6000;
    this.sq = { v: 0, vel: 0 }; this.wig = 0; this.gold = 0; this.flee = 0; this.isBubble = true;
    this.hue = U.pick(['#FFB6D9', '#9EDFFF', '#A9EACB', '#D9CCFF', '#FFE08A']);
  }
  var BP = Bubble.prototype;
  BP.update = function (dt, w) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    this.pop = U.approach(this.pop, 1, 5, dt);
    if (this.gold > 0) this.gold -= dt;
    var b = w.flyBounds, h = w.hannah;
    this.vy = U.approach(this.vy, this.vy < 0 ? -9 : 7, 1.2, dt);
    // a friendly little scoot, so there is something to chase — it tires quickly, so she always catches them
    var dx = this.x - h.x, dy = this.y - (h.y - 62 * h.s), d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 90) this.flee = Math.min(1.2, this.flee + dt); else if (d > 130) this.flee = Math.max(0, this.flee - dt * .5);
    var push = d < 90 ? (1 - d / 90) * 30 * Math.max(0, 1 - this.flee / 1.1) : 0;
    this.x += (this.vx + sin(this.t * 1.3) * 12 + dx / d * push) * dt;
    this.y += (this.vy + cos(this.t * 1.7) * 8 + dy / d * push) * dt;
    if (this.x < b[0]) { this.x = b[0]; this.vx = abs(this.vx); } else if (this.x > b[2]) { this.x = b[2]; this.vx = -abs(this.vx); }
    if (this.y < b[1] + 6) this.vy = abs(this.vy) + 2; else if (this.y > b[3] - 10) this.vy = -abs(this.vy) - 2;
  };
  BP.draw = function (c) {
    var spr = bubbleSprite(this.hue), k = this.R / 24 * U.ease.outBack(U.clamp(this.pop, 0, 1)), q = this.sq.v;
    var wob = this.wig > 0 ? sin(this.t * 22) * .1 * Math.min(1, this.wig) : 0;
    c.save();
    c.translate(this.x, this.y); c.rotate(sin(this.t * .8) * .12 + wob);
    c.scale(k * (1 + q * .16 + sin(this.t * 2.6) * .025), k * (1 - q * .16 - sin(this.t * 2.6) * .025));
    if (this.gold > 0) Art.putGlow(c, '#FFE08A', 0, 0, 40, Math.min(1, this.gold) * .7, true);
    c.drawImage(spr.c, -30, -30, 60, 60);
    Art.face(c, 0, 1, 1.05, { mood: this.sq.v > .06 ? 'laugh' : 'smile', blink: (this.t % 3.7) < .12 ? 1 : 0, ink: '#6C7BB5', gap: 6, blushColor: '#FFB6D9' });
    c.restore();
  };
  BP.tap = function (x, y, w) { w.popBubble(this); };
  BP.onGlow = function () { this.gold = 5; this.sq.vel += 4; H.A.tone('cel', this.note, .3); };

  // ---------------------------------------------------------------- flying flowers (leaf wings)
  function leafSprite() { return Art.get('sky-leaf', 40, 22, function (c) { Art.leaf(c, 2, 11, 36, 0, '#8FDCA8', { rnd: U.rng(3) }); }); }
  function FlyFlower(kind, color, cx, cy, rx, ry, note, seed) {
    this.kind = kind; this.color = color; this.cx = cx; this.cy = cy; this.rx = rx; this.ry = ry; this.note = note; this.seed = seed;
    this.t = U.rand(30); this.fa = U.rand(.15, .22); this.fb = U.rand(.26, .34);
    this.x = cx; this.y = cy; this.r = 38; this.z = 500; this.hs = 13;
    this.spin = 0; this.spinV = 0; this.cd = 0; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.isFlower = true;
  }
  var FF = FlyFlower.prototype;
  FF.update = function (dt) {
    this.t += dt; this.cd -= dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    this.x = this.cx + sin(this.t * this.fa) * this.rx;
    this.y = this.cy + sin(this.t * this.fb + 1.3) * this.ry + sin(this.t * 2.1) * 4;
    this.spin += this.spinV * dt; this.spinV = U.approach(this.spinV, 0, 2, dt);
    if (abs(this.spinV) < .8) this.spin = U.approach(this.spin, Math.round(this.spin / TAU) * TAU, 5, dt);
  };
  FF.draw = function (c) {
    var s = this.hs, self = this, ls = leafSprite(), flap = sin(this.t * 13) * .45, box = s * 3.7, q = this.sq.v;
    var wob = this.wig > 0 ? sin(this.t * 22) * .12 * Math.min(1, this.wig) : 0;
    var spr = Art.get('sky-fl-' + this.kind + this.color, box, box, function (cc) { cc.translate(box / 2, box / 2); Art.flowerHead(cc, self.kind, s, self.color, { rnd: U.rng(self.seed) }); }, 1.3);
    c.save();
    c.translate(this.x, this.y); c.rotate(wob);
    c.strokeStyle = '#5FBE7E'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, s * .6); c.quadraticCurveTo(sin(this.t * 3) * 5, s * 1.5, sin(this.t * 3 + 1) * 3, s * 2.1); c.stroke();
    Art.putT(c, ls, 3, s * 1.0, -.3 - flap, .82, .82, 0, .5);
    Art.putT(c, ls, -3, s * 1.0, Math.PI + .3 + flap, .82, -.82, 0, .5);
    c.rotate(this.spin + sin(this.t * 1.5) * .08); c.scale(1 + q * .16, 1 - q * .16);
    c.drawImage(spr.c, -box / 2, -box / 2, box, box);
    Art.face(c, 0, this.kind === 'tulip' || this.kind === 'bell' ? s * .1 : 0, s / 14.5, { mood: abs(this.spinV) > 2 ? 'laugh' : 'smile', blink: (this.t % 4.1) < .12 ? 1 : 0 });
    c.restore();
  };
  // a twirl, a shower of petals and two flute notes
  FF.react = function () {
    if (this.cd > 0) return;
    this.cd = 1.1; this.spinV = 15; this.sq.vel += 3;
    H.A.tone('flute', this.note, .42); H.A.tone('flute', this.note + 2, .34, H.A.now() + .17);
    P.burst('petal', this.x, this.y, 8, { s0: 40, s1: 120, g: 50, colors: [this.color, U.lighten(this.color, .4), '#fff'], z0: 3, z1: 6, l0: .7, l1: 1.3 });
    P.spawn({ type: 'note', x: this.x, y: this.y - 18, vx: U.rand(-20, 20), vy: -60, g: -10, size: 7.5, color: this.color, life: 1.2, vr: 0, rot: U.rand(-.5, .5) });
    G.wonder(.4);
  };
  FF.tap = function () { this.react(); };
  FF.onGlow = function () { this.cd = 0; this.react(); };

  // ---------------------------------------------------------------- kites tied to the floating islands
  function kiteSprite(c1, c2) {
    return Art.get('sky-kite-' + c1 + c2, 56, 72, function (c) {
      c.translate(28, 35);
      var r = U.rng(9), d = U.darken(c1, .34);
      var p = new Path2D(); p.moveTo(0, -31); p.lineTo(23, -5); p.lineTo(0, 33); p.lineTo(-23, -5); p.closePath();
      c.fillStyle = c1; c.fill(p);
      c.save(); c.clip(p);
      c.fillStyle = c2;
      c.beginPath(); c.moveTo(0, -31); c.lineTo(23, -5); c.lineTo(0, -5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, 33); c.lineTo(-23, -5); c.lineTo(0, -5); c.closePath(); c.fill();
      Art.hatch(c, -23, -31, 46, 64, d, { n: 16, ang: 30, jit: 12, a0: .08, a1: .2, len0: .15, len1: .35, rnd: r });
      Art.hatch(c, -23, -31, 46, 40, '#FFFFFF', { n: 8, ang: 30, jit: 12, a0: .15, a1: .3, len0: .1, len1: .25, rnd: r });
      c.restore();
      c.strokeStyle = d; c.lineWidth = 1.5; c.globalAlpha = .6;
      c.beginPath(); c.moveTo(0, -31); c.lineTo(0, 33); c.moveTo(-23, -5); c.lineTo(23, -5); c.stroke();
      c.globalAlpha = 1;
      Art.pencil(c, p, d, 2.3, r);
    }, 1.5);
  }
  function Kite(anchor, ax, ay, dx, dy, c1, c2, note) {
    this.a = anchor; this.ax = ax; this.ay = ay; this.dx = dx; this.dy = dy; this.c1 = c1; this.c2 = c2; this.note = note;
    this.dir = dx > 0 ? 1 : -1; this.t = U.rand(9); this.x = anchor.x + dx; this.y = anchor.y + dy; this.rot = 0;
    this.r = 40; this.z = 100; this.loop = null; this.cd = 0; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.isKite = true;
  }
  var KP = Kite.prototype;
  KP.update = function (dt) {
    this.t += dt; this.cd -= dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    var bx = this.a.x + this.dx + sin(this.t * .7) * 12, by = this.a.y + this.dy + sin(this.t * 1.1 + 1) * 8;
    var rot = this.dir * .3 + sin(this.t * .9) * .16 + (this.wig > 0 ? sin(this.t * 20) * .12 * Math.min(1, this.wig) : 0);
    if (this.loop) {
      this.loop.t += dt;
      var u = Math.min(1, this.loop.t / 1.0), a = U.ease.io2(u) * TAU;
      bx += sin(a) * 26 * this.dir; by -= (1 - cos(a)) * 25; rot += a * this.dir;
      if (u >= 1) this.loop = null;
    }
    this.x = bx; this.y = by; this.rot = rot;
  };
  KP.draw = function (c) {
    var spr = kiteSprite(this.c1, this.c2), q = this.sq.v, i;
    var tx = this.x - sin(this.rot) * 31, ty = this.y + cos(this.rot) * 31;      // the kite's lower tip
    var sx = this.a.x + this.ax, sy = this.a.y + this.ay;
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(140,110,150,.55)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo((sx + this.x) / 2 + this.dir * 14, (sy + this.y) / 2 + 26, this.x, this.y); c.stroke();
    // ribbon tail with three little bows
    var pts = [];
    for (i = 0; i <= 10; i++) pts.push([tx - this.dir * i * 3.2 + sin(this.t * 4 - i * .8) * 5 * (i / 10), ty + i * 6]);
    c.strokeStyle = U.darken(this.c1, .2); c.lineWidth = 2;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (i = 1; i <= 10; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke();
    for (i = 3; i <= 9; i += 3) {
      c.save(); c.translate(pts[i][0], pts[i][1]); c.rotate(sin(this.t * 4 - i) * .5);
      c.fillStyle = U.rainbow[(i + (this.dir > 0 ? 0 : 3)) % 7];
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -4.5); c.lineTo(-7, 4.5); c.closePath(); c.moveTo(0, 0); c.lineTo(7, -4.5); c.lineTo(7, 4.5); c.closePath(); c.fill();
      c.restore();
    }
    c.translate(this.x, this.y); c.rotate(this.rot); c.scale(1 + q * .14, 1 - q * .14);
    c.drawImage(spr.c, -28, -35, 56, 72);
    Art.face(c, 0, -7, .82, { mood: this.loop ? 'laugh' : 'smile', blink: (this.t % 3.9) < .12 ? 1 : 0, gap: 6 });
    c.restore();
  };
  // loop-the-loop with three rising notes
  KP.react = function () {
    if (this.cd > 0) return;
    this.cd = 1.5; this.loop = { t: 0 }; this.sq.vel += 3;
    var t0 = H.A.now();
    H.A.tone('mar', this.note, .5); H.A.tone('mar', this.note + 2, .45, t0 + .18); H.A.tone('mar', this.note + 4, .45, t0 + .36);
    H.A.sfx('whoosh', { vol: .3 });
    P.burst('star', this.x, this.y, 6, { s0: 40, s1: 120, g: 20, colors: [this.c1, this.c2, '#FFE9A8'], z0: 3.5, z1: 6.5, l0: .7, l1: 1.2 });
    G.wonder(.4);
  };
  KP.tap = function () { this.react(); };
  KP.onGlow = function () { this.cd = 0; this.react(); };

  // ---------------------------------------------------------------- a rainbow swirl where she flew a loop
  function Spiral(x, y, rad) { this.x = x; this.y = y; this.rad = U.clamp(rad * 1.15, 34, 92); this.t = 0; this.r = 0; this.z = 7000; }
  Spiral.prototype.update = function (dt) { this.t += dt; if (this.t > 1.9) this.dead = true; };
  Spiral.prototype.draw = function (c) {
    var u = this.t / 1.9, k = U.ease.out3(Math.min(1, this.t * 1.3)), al = Math.min(1, (1 - u) * 2.2);
    c.save(); c.translate(this.x, this.y); c.rotate(this.t * 2.6); c.lineCap = 'round';
    c.globalAlpha = al * .85; c.lineWidth = 4.5 * (1 - u * .5);
    for (var arm = 0; arm < 7; arm++) {
      c.strokeStyle = U.rainbow[arm]; c.beginPath();
      for (var s = 0; s <= 1.001; s += .07) { var a = arm / 7 * TAU + s * 3.3, r = this.rad * k * (.14 + s); c.lineTo(cos(a) * r, sin(a) * r); }
      c.stroke();
    }
    c.restore();
  };

  // ================================================================ the world
  H.defineWorld('sky', {
    flyMode: true, canDraw: false, hannaScale: .5, hello: 'fly', customArrival: true, noStepFlowers: true,
    flyK: 9, flyD: 5,

    build: function (opts) {
      var W = G.W, Hh = G.H, self = this, i;
      var MX = this.MX = 80, MY = this.MY = Math.ceil(Hh * .2), EW = this.EW = W + MX * 2, EH = Hh + MY * 2;
      var sc = U.clamp(Hh / 844, .8, 1), tall = Hh >= 730;
      var top = 104 + G.safe.t;
      // a resize rebuilds the scene: keep the ribbon she has painted so far
      var keep = (opts.re && this.path && this.path.length > 2 && this.lastH) ? { path: this.path, len: this.pathLen, h: this.lastH, need: this.artNeed, arts: this.arts } : null;
      this.lastH = Hh;
      this.flyBounds = [34, top, W - 34, Hh - 64];
      this.hannaZ = 8000;
      this.path = []; this.pathLen = 0; this.loopFrom = 0; this.loopCd = 0; this.loops = 0;
      this.artNeed = Math.round(4400 * sc); this.arts = 0; this.art = null;
      this.ride = null; this.wantRide = 0; this.rideCd = 0; this.bounceCd = 0; this.bounces = 0; this.hop = null;
      this.popped = 0; this.bubT = 0; this.bubNote = 5; this.animals = 0; this.kinds = {}; this.archT = 0; this.glint = 0;
      this.trail = mkLayer(W, Hh); this.ghost = mkLayer(W, Hh); this.ghostA = 0; this.ghostStars = [];

      var sunX = W * .76, sunY = Math.max(Hh * .17, 128 + G.safe.t);

      // ---- the painted sky (wider and taller than the screen, so the camera can pull back)
      this.bg = Art.get('sky-bg-' + Math.round(Hh), EW, EH, function (c) {
        var r = U.rng(77), k, row;
        Art.wash(c, 0, 0, EW, EH, [[0, '#86A6F0'], [.2, '#8FC6FB'], [.44, '#B5E4FF'], [.64, '#FFF0D6'], [.8, '#FFDDC0'], [1, '#FFF4E6']], { rnd: r, blobs: 36 });
        c.save(); c.translate(MX, MY);
        Art.putGlow(c, '#FFF0B0', sunX, sunY, 270, .95, false);
        c.save(); c.globalAlpha = .1; c.fillStyle = '#FFF6C8';       // golden sunbeams
        for (k = 0; k < 6; k++) { var bx = sunX - 560 + k * 150; c.beginPath(); c.moveTo(sunX, sunY); c.lineTo(bx, Hh + MY); c.lineTo(bx + 74, Hh + MY); c.closePath(); c.fill(); }
        c.restore();
        // giant rainbow arches rising out of the cloud sea
        Art.rainbow(c, W * .24, Hh * 1.0, Hh * .5, 48, Math.PI, TAU, .46);
        Art.rainbow(c, W * 1.04, Hh * .98, Hh * .3, 30, Math.PI, TAU, .32);
        // far-away pastel islands
        var fi = [[W * .5, .31, '#D5F2E0'], [W * .9, .4, '#FFE0EE'], [W * .16, .64, '#E3DAFF']];
        for (k = 0; k < fi.length; k++) {
          var fx = fi[k][0], fy = Hh * fi[k][1], fw = 46 + r() * 14;
          c.globalAlpha = .62;
          c.fillStyle = k === 1 ? '#FFC9E0' : '#BFE9CF';
          c.beginPath(); c.arc(fx - 4, fy - 12, 9, 0, TAU); c.arc(fx + 6, fy - 9, 7, 0, TAU); c.fill();
          Art.island(c, fx, fy, fw, 24, { rnd: r, grass: fi[k][2], earth: '#EBD3C2' });
        }
        c.globalAlpha = 1;
        // the cotton-cloud sea
        for (row = 0; row < 4; row++) {
          for (k = 0; k < 7; k++) {
            c.globalAlpha = .72 + row * .09;
            Art.cloud(c, -MX + (k + r() * .8) / 7 * EW, Hh * (.8 + row * .06) + r() * 20, 130 + r() * 70, 50 + r() * 26, { rnd: r, outline: false, tint: row < 2 ? '#F3C9D8' : '#FFD9C0', tintA: .45, warm: '#FFE9B8' });
          }
        }
        c.globalAlpha = 1;
        var g = c.createLinearGradient(0, Hh * .94, 0, Hh + MY);
        g.addColorStop(0, 'rgba(255,248,240,0)'); g.addColorStop(.3, 'rgba(255,248,240,.96)'); g.addColorStop(1, '#FFF1E4');
        c.fillStyle = g; c.fillRect(-MX, Hh * .94, EW, MY + Hh * .06);
        c.restore();
      }, .75);
      // translucent clouds that drift across, far away (drawn twice, wrapping around)
      var FH = Math.round(Hh * .46);
      this.far = Art.get('sky-far-' + Math.round(Hh), EW, FH, function (c) {
        var r = U.rng(123);
        for (var k = 0; k < 7; k++) {
          var x = r() * EW, y = 26 + r() * (FH - 64), w = 64 + r() * 84, al = .5 + r() * .3;
          for (var d = -1; d <= 1; d++) { c.globalAlpha = al; Art.cloud(c, x + d * EW, y, w, w * .42, { rnd: U.rng(300 + k), outline: false, tint: '#D3E2FB', tintA: .5, warm: '#FFE6B4' }); }
        }
      }, .75);
      // the nearest cloud tops: she can dip her paws into them
      var FW = this.FW = EW + 80;
      this.front = Art.get('sky-front-' + Math.round(Hh), FW, 112 + MY, function (c) {
        var r = U.rng(41), k;
        for (k = 0; k < 9; k++) {
          Art.cloud(c, (k + .5) / 9 * FW + (r() - .5) * 20, 52 + r() * 14, 120 + r() * 50, 56 + r() * 16, { rnd: r, outline: '#EDCBD9', lw: 2.4, tint: '#FFCFC0', tintA: .4, warm: '#FFF0C0' });
        }
        var g = c.createLinearGradient(0, 62, 0, 112);
        g.addColorStop(0, 'rgba(255,250,244,0)'); g.addColorStop(1, '#FFF6EC');
        c.fillStyle = g; c.fillRect(0, 62, FW, 50);
        c.fillStyle = '#FFF6EC'; c.fillRect(0, 111, FW, MY + 2);
        // more cotton below, only ever seen when the camera pulls back
        for (var row = 0; row * 44 < MY + 30; row++) {
          for (k = 0; k < 8; k++) {
            Art.cloud(c, (k + (row % 2 ? .1 : .6)) / 8 * FW + (r() - .5) * 24, 128 + row * 44 + r() * 10, 130 + r() * 50, 58 + r() * 14, { rnd: r, outline: '#EDCBD9', lw: 2.2, tint: '#FFCFC0', tintA: .32, warm: '#FFF0C0' });
          }
        }
      });

      // ---- the sun (tap it: sunglasses!)
      var sunSpr = Art.get('sky-sun', 130, 130, function (c) { Art.sun(c, 65, 65, 36, { rnd: U.rng(2) }); });
      var sun = this.sun = this.add(new H.Prop(sunSpr, sunX, sunY, { ay: .5, r: 50, z: -500 }));
      sun.glasses = false;
      sun.draw = function (c) {
        H.Prop.prototype.draw.call(this, c);
        c.save(); c.translate(this.x, this.y); c.rotate(sin(this.t * .8) * .04);
        Art.face(c, 0, 2, 2.1, { mood: this.sq.v > .08 ? 'laugh' : 'smile', blink: (this.t % 4.2) < .13 ? 1 : 0, ink: '#B5621F' });
        if (this.glasses) H.drawShades(c, 0, 1, 2.1);
        c.restore();
      };
      sun.tap = function () {
        this.sq.vel += 5; this.glasses = !this.glasses;
        H.A.tone('cel', 9, .5); H.A.sfx('squeak', { vol: .5, pitch: 2 });
        if (this.glasses) { H.Save.secret('sunglasses'); G.wonder(1); }
        P.burst('spark', this.x, this.y, 8, { s0: 60, s1: 140, colors: ['#FFE08A', '#fff'], z0: 3, z1: 6 });
      };

      // ---- the ribbon she paints as she flies (lives behind the clouds, in front of the sky)
      this.trailEnt = this.add({ x: 0, y: 0, r: 0, z: -50, draw: function (c, w) { w.drawTrail(c); } });

      // ---- floating pastel islands
      var islA = Art.get('sky-islA', 160, 170, function (c) {
        var r = U.rng(5);
        Art.island(c, 80, 96, 118, 52, { rnd: r, grass: '#C9F0D6', earth: '#E8C4A6' });
        Art.tree(c, 64, 95, .6, { rnd: r, color: '#FFB6D9', trunk: '#C99B7A' });
        Art.bush(c, 110, 96, 34, 20, '#B9ECC9', { rnd: r, n: 4, dots: 4, dotColor: '#FFE08A' });
        Art.grass(c, 30, 96, 100, '#8FD9A8', 12, 7, r);
      }, 1.25);
      var islB = Art.get('sky-islB', 150, 150, function (c) {
        var r = U.rng(15), k;
        Art.island(c, 75, 90, 104, 46, { rnd: r, grass: '#DCD0FF', earth: '#EBC4B2' });
        Art.mushroom(c, 54, 90, .74, '#FF8FB8', { rnd: r });
        Art.mushroom(c, 80, 91, .46, '#FFC967', { rnd: r });
        var fl = [[98, 20, '#FFE08A', 'daisy'], [112, 13, '#FF8FC4', 'star']];
        for (k = 0; k < fl.length; k++) {
          c.strokeStyle = '#5FBE7E'; c.lineWidth = 2.2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(fl[k][0], 90); c.quadraticCurveTo(fl[k][0] + 3, 90 - fl[k][1] * .5, fl[k][0], 90 - fl[k][1]); c.stroke();
          c.save(); c.translate(fl[k][0], 90 - fl[k][1]); Art.flowerHead(c, fl[k][3], 5.2, fl[k][2], { rnd: r }); c.restore();
        }
        Art.grass(c, 30, 90, 90, '#B9A8F0', 10, 6, r);
      }, 1.25);
      function island(spr, x, y, ay, s, cols) {
        var e = self.add(new H.Prop(spr, x, y, { ay: ay, r: 50 * s, hy: 14, z: -30, s: s }));
        e.y0 = y; e.isIsland = true;
        e.update = function (dt) { H.Prop.prototype.update.call(this, dt); this.y = this.y0 + sin(this.t * .8) * 4; };
        e.tap = function () {
          this.sq.vel += 4; H.A.sfx('twinkle'); H.A.tone('mar', U.randi(5, 9), .45);
          P.burst('petal', this.x, this.y - 40 * s, 9, { a0: -2.8, a1: -.3, s0: 30, s1: 110, g: 70, colors: cols, z0: 3, z1: 6, l0: .9, l1: 1.6, wob: 20 });
          G.wonder(.3);
        };
        return e;
      }
      var iA = island(islA, 60, Hh * .41, 96 / 170, sc, ['#FFB6D9', '#FFD6E8', '#fff']);
      var iB = island(islB, W - 56, Hh * .65, 90 / 150, sc, ['#D9CCFF', '#FFE08A', '#fff']);
      this.kites = [
        this.add(new Kite(iA, 34 * sc, -4, 94, -Hh * .1, '#FF8FC4', '#FFC967', 5)),
        this.add(new Kite(iB, -30 * sc, -4, -74, -Hh * .17, '#9EDFFF', '#A9EACB', 7))
      ];

      // ---- clouds: two that turn into animals, and soft ones to bounce on
      this.shapers = [
        this.add(new CloudAnimal(W * .3, Math.max(Hh * .2, top + 44), 104 * sc, 11 + (this.visit % 5))),
        this.add(new CloudAnimal(W * .7, Hh * .355, 94 * sc, 31 + (this.visit % 5)))
      ];
      var bc = this.add(new H.Cloud(W * .3, Hh * .76, 112 * sc, { seed: 61, tint: '#C9D8FA', warm: '#FFE3B0', drift: 5, z: 300 }));
      bc.onTapped = function (w) { w.wantRide = 0; w.hop = { c: bc, t: 4 }; };       // tap alternative: she flies over and bounces on it
      if (tall) {
        var sl = this.add(new H.Cloud(W * .2, Hh * .59, 86, { seed: 64, mood: 'sleep', tint: '#C9D8FA', warm: '#FFE3B0', drift: 3, z: 300 }));
        sl.baseMood = 'sleep';
      }

      // ---- flying flowers
      var kinds = U.shuffle(Art.FLOWERS.slice()), cols = ['#FF8FC4', '#FFC967', '#A789F5', '#FF9F5A'];
      this.flowers = [];
      var nf = tall ? 3 : 2;
      for (i = 0; i < nf; i++) {
        this.flowers.push(this.add(new FlyFlower(kinds[i], cols[(i + this.visit) % cols.length], W * (.3 + i * .22), U.lerp(top + 70, Hh * .7, (i + .5) / nf), W * .2, Hh * .06, 6 + i * 2, 20 + i)));
      }

      // ---- the smiling sky whale
      var wh = this.whale = this.add(new H.Friend('whale', W * .86, Hh * .5, { s: 1.15 * sc, col: '#8FC3F5', bob: 5 }));
      wh.z = 4000; wh.dir = -1; wh.vx = -20; wh.baseY = Hh * .5; wh.lift = 0; wh.riding = false; wh.rideU = 0; wh.away = 0; wh.spout = 0; wh.spoutT = 3; wh.slow = 0; wh.hy = 30 * sc;
      wh.seat = function () { return [this.x - 8 * this.s * this.flip, this.y + sin(this.t * 1.6) * this.bob - 58 * this.s]; };
      wh.blow = function () { return [this.x - 20 * this.s * this.flip, this.y + sin(this.t * 1.6) * this.bob - 68 * this.s]; };
      wh.update = function (dt, w) {
        H.Friend.prototype.update.call(this, dt);
        if (this.away > 0) { this.away -= dt; return; }
        if (this.slow > 0) this.slow -= dt;
        var sp = this.riding ? 80 : this.slow > 0 ? 5 : 22;
        this.vx = U.approach(this.vx, this.dir * sp, 2.2, dt);
        this.x += this.vx * dt;
        if (this.riding) {
          this.rideU = Math.min(1, this.rideU + dt / 6.6);
          this.lift = sin(this.rideU * Math.PI) * Hh * .15;
          if (this.x < 96) this.turn(1); else if (this.x > W - 96) this.turn(-1);
        } else {
          this.lift = U.approach(this.lift, 0, 1.4, dt);
          if ((this.x < -120 && this.dir < 0) || (this.x > W + 120 && this.dir > 0)) {      // out for a little swim, back soon
            this.away = U.rand(2.5, 5); this.dir = -this.dir; this.vx = 0; this.baseY = Hh * U.rand(.46, .62);
          }
        }
        this.y = U.clamp(this.baseY - this.lift, top + 110 * this.s, Hh - 90) + sin(this.t * .7) * 9;
        this.flip = this.dir < 0 ? 1 : -1;
        this.rot = U.approach(this.rot, U.clamp(-this.vx * .0012, -.1, .1) * (this.riding ? 1.6 : 1), 3, dt);
        // a sparkly spout now and then
        this.spoutT -= dt;
        if (this.spoutT < 0) { this.spoutT = this.riding ? 1.3 : U.rand(5, 8); this.spout = .7; }
        if (this.spout > 0) {
          this.spout -= dt;
          if (Math.random() < dt * 26) {
            var b = this.blow();
            P.spawn({ type: U.chance(.4) ? 'spark' : 'drop', x: b[0] + U.rand(-3, 3), y: b[1], vx: U.rand(-36, 36), vy: -U.rand(110, 190), g: 260, drag: .6, size: U.rand(3, 4.6), color: U.pick(['#BFE9FF', '#FFFFFF', '#FFE9A8', '#FFB6D9']), life: .85 });
          }
        }
      };
      wh.turn = function (d) { if (this.dir !== d) { this.dir = d; this.bounce(.7); } };
      wh.tap = function (x, y, w) {
        this.bounce(1); this.spout = .8;
        if (w.ride) { this.voice(.6); P.burst('heart', this.x, this.y - 70 * this.s, 4, { a0: -2.4, a1: -.7, s0: 20, s1: 70, g: -30, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 7 }); return; }
        this.voice(.7); this.slow = 5; w.hop = null; w.wantRide = 5;
      };
      wh.onGlow = function () { this.spout = 1.6; this.bounce(1); };

      // ---- friendly bubbles
      this.bubWant = tall ? 5 : 4;
      for (i = 0; i < this.bubWant; i++) {
        var b = this.spawnBubble();
        b.x = W * (.14 + .72 * ((i * .37 + .2) % 1)); b.y = U.lerp(top + 40, Hh - 150, (i + .5) / this.bubWant); b.pop = 1; b.vy = -9;
      }

      // ---- Hannah arrives, already flying
      var h = this.hannah;
      h.s = U.clamp(.5 * sc + .02, .44, .52);
      h.setMode('fly'); h.x = W * .5; h.y = Hh * .9;
      this.flyTarget = [W * .56, Hh * .66]; this.rideCd = 3;
      if (keep) {
        var ky = Hh / keep.h;
        for (i = 0; i < keep.path.length; i++) this.path.push([keep.path[i][0], keep.path[i][1] * ky]);
        for (i = 0; i < this.path.length - 2; i++) seg(this.trail.x, this.path, i);
        this.pathLen = keep.len; this.artNeed = keep.need; this.arts = keep.arts; this.loopFrom = this.path.length;
        var lp = this.path[this.path.length - 1];
        h.x = lp[0]; h.y = lp[1] + 62 * h.s; this.flyTarget = null;
      } else if (!opts.re) {
        G.after(1.3, function () { h.play('wave'); if (self.visit === 1 || U.chance(.4)) H.Voice.say('fly', h); });
      }
    },

    spawnBubble: function () {
      var b = this.flyBounds;
      var e = new Bubble(this, U.rand(b[0] + 20, b[2] - 20), b[3] + 4, this.bubNote);
      this.bubNote = this.bubNote >= 12 ? 5 : this.bubNote + 1;
      return this.add(e);
    },
    popBubble: function (b) {
      if (b.dead) return;
      var h = this.hannah;
      b.dead = true; this.popped++;
      H.A.sfx('pop', { pitch: b.note - 7, vol: .7 }); H.A.tone('cel', b.note, .5);
      P.burst('bubble', b.x, b.y, 6, { s0: 30, s1: 100, g: -20, colors: ['#FFFFFF', b.hue], z0: 3, z1: 6, l0: .4, l1: .8 });
      P.burst('spark', b.x, b.y, 6, { s0: 40, s1: 130, colors: [b.hue, '#FFFFFF', '#FFE9A8'], z0: 2.5, z1: 5.5, l0: .4, l1: .9 });
      P.ring(b.x, b.y, '#FFFFFF', b.R * 2.3, .45, 2.5);
      G.wonder(.3);
      this.bubT = Math.max(this.bubT, U.rand(1.1, 2));
      if (this.popped % 6 === 0) {       // six pops: a tiny bubble party
        H.Save.secret('bubbleParty'); G.wonder(1);
        if (!h.busy()) h.play('giggle');
        H.A.sfx('giggle', { vol: .7 });
        for (var i = 0; i < 12; i++) P.spawn({ type: 'bubble', x: U.rand(30, G.W - 30), y: G.H - 60, vx: U.rand(-14, 14), vy: -U.rand(110, 220), g: -30, drag: .7, size: U.rand(5, 10), color: U.pick(['#FFFFFF', '#FFD6EA', '#D6F0FF']), life: U.rand(1.6, 2.6), delay: i * .06 });
      }
    },
    madeAnimal: function (ca) {
      var h = this.hannah;
      this.animals++; this.kinds[ca.kind] = 1;
      G.wonder(.6);
      h.lookAt(ca.x, ca.y);
      if (this.animals === 1) {
        this.discover({ k: 'wonder', id: 'cloudAnimal', w: 'sky', uid: 'w-cloudAnimal' }, true);
        if (!this.busy) H.Voice.say('wow', h);
      }
      if (Object.keys(this.kinds).length >= ANIMALS.length) H.Save.secret('cloudZoo');
    },

    // ---------- flying: every new command from the finger wins over everything else
    flyTo: function (x, y) { this.wantRide = 0; this.hop = null; this.flyTarget = [x, y]; },
    onDragStart: function (sx, sy) {
      H.World.prototype.onDragStart.call(this, sx, sy);
      if (this.steer) { this.wantRide = 0; this.hop = null; }
    },

    // ---------- riding the sky whale
    mount: function () {
      var h = this.hannah, w = this.whale, S = H.Save.data;
      this.wantRide = 0; this.hop = null; this.flyTarget = null; this.steer = false;
      this.ride = { t: 0, cheer: false, fx: h.x, fy: h.y };
      h.setMode('sit'); h.shadow = false; h.flyVX = 0; h.flyVY = 0;
      w.riding = true; w.rideU = 0; w.slow = 0; w.spoutT = .2; w.bounce(1.2); w.voice(.8);
      H.A.sfx('fanfare', { vol: .5 });
      H.Voice.say('fly', h, { force: true });
      S.found.whale = 1; H.Save.secret('whaleRide');
      this.discover({ k: 'friend', id: 'whale', uid: 'friend-whale' }, true);
      P.burst(['spark', 'heart'], h.x, h.y - 40, 12, { s0: 50, s1: 150, g: -10, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 7 });
    },
    dismount: function () {
      var h = this.hannah, w = this.whale;
      this.ride = null; w.riding = false; this.rideCd = 4;
      h.setMode('fly'); h.shadow = true; h.flyVY = -230; h.flyVX = w.dir * 30;
      if (!this.flyTarget) this.flyTarget = [h.x, h.y - 72 * h.s - 70];
      H.A.sfx('boing', { vol: .7 }); w.bounce(1); w.voice(.5);
      P.burst('spark', h.x, h.y, 8, { s0: 40, s1: 120, colors: U.rainbow, z0: 3, z1: 6 });
      G.wonder(2);
    },

    // ---------- the ribbon
    record: function (x, y) {
      var p = this.path, n = p.length;
      if (!n) { p.push([x, y]); return; }
      var l = p[n - 1], d = U.dist(l[0], l[1], x, y);
      if (d < 9) return;
      p.push([x, y]); n++; this.pathLen += d;
      if (n >= 3) seg(this.trail.x, p, n - 3);          // that piece will not change any more: paint it for good
      if (U.chance(.3)) P.spawn({ type: 'spark', x: x + U.rand(-10, 10), y: y + U.rand(-10, 10), size: U.rand(2.5, 4.5), color: U.pick(['#FFFFFF', '#FFE9A8', '#FFD6EA']), life: .7, g: 10 });
      // did she just fly a loop?
      if (this.loopCd <= 0 && n - this.loopFrom > 14) {
        var m = n - 1, lim = Math.max(this.loopFrom, m - 110), j, k;
        for (j = m - 12; j >= lim; j--) {
          if (abs(p[j][0] - x) < 16 && abs(p[j][1] - y) < 16) {
            var ar = 0, cx = 0, cy = 0;
            for (k = j; k < m; k++) { ar += p[k][0] * p[k + 1][1] - p[k + 1][0] * p[k][1]; cx += p[k][0]; cy += p[k][1]; }
            ar = abs(ar + p[m][0] * p[j][1] - p[j][0] * p[m][1]) / 2;
            if (ar > 2600) { this.loopFrom = m; this.looped(cx / (m - j), cy / (m - j), Math.sqrt(ar / Math.PI)); }
            break;
          }
        }
      }
    },
    looped: function (cx, cy, rad) {
      var h = this.hannah;
      this.loopCd = 1.8; this.loops++;
      H.Save.secret('loop'); G.wonder(1);
      H.A.sfx('whoosh', { vol: .5 }); H.A.sfx('sparkle', { pitch: this.loops % 5 });
      this.add(new Spiral(cx, cy, rad));
      P.burst(['spark', 'star'], cx, cy, 14, { s0: 60, s1: 190, g: 10, colors: U.rainbow, z0: 3, z1: 6.5, l0: .7, l1: 1.3 });
      if (!h.act && !this.ride) { h.play('spin'); H.A.sfx('giggle', { vol: .5 }); }
    },
    drawTrail: function (c) {
      var W = G.W, Hh = G.H, p = this.path, n = p.length, art = this.art, h = this.hannah, i, s;
      c.save();
      if (this.ghostA > .01) {       // the painting she finished earlier stays in the sky, softly
        c.globalAlpha = this.ghostA; c.drawImage(this.ghost.c, 0, 0, W, Hh);
        for (i = 0; i < this.ghostStars.length; i++) { s = this.ghostStars[i]; Art.star(c, s.x, s.y, s.s * .8, s.c, { shine: false }); }
      }
      if (art) {
        var gl = art.glow;
        if (gl > .01) {                // a gentle halo around the whole painting
          c.globalAlpha = .16 * gl; c.globalCompositeOperation = 'lighter';
          c.drawImage(this.trail.c, -3, -3, W, Hh); c.drawImage(this.trail.c, 3, -3, W, Hh); c.drawImage(this.trail.c, -3, 3, W, Hh); c.drawImage(this.trail.c, 3, 3, W, Hh);
          c.globalCompositeOperation = 'source-over';
        }
        c.globalAlpha = .92 + .08 * gl;
        c.drawImage(this.trail.c, 0, 0, W, Hh);
        c.globalAlpha = 1;
        // a little light travels along the ribbon
        if (n > 4 && gl > .05) {
          for (i = 0; i < 2; i++) {
            var q = p[Math.floor(((art.t * .22 + i * .5) % 1) * (n - 1))];
            Art.putGlow(c, '#FFFFFF', q[0], q[1], 26, .8 * gl, true);
          }
        }
        for (i = 0; i < art.stars.length; i++) {
          s = art.stars[i];
          if (art.t < s.t0) continue;
          var k = U.ease.outBack(Math.min(1, (art.t - s.t0) * 3)) * (1 + sin(G.t * 5 + i) * .1);
          Art.putGlow(c, '#FFF2B0', s.x, s.y, s.s * 2.6, .7, true);
          Art.star(c, s.x, s.y, s.s * k, s.c, { rot: sin(G.t * 2 + i) * .25, outline: '#F2C15A', lw: 1.3 });
        }
      } else {
        c.globalAlpha = .92;
        c.drawImage(this.trail.c, 0, 0, W, Hh);
        if (n >= 2) {                  // the newest piece, still following her
          var tmp = p.slice(Math.max(0, n - 3));
          tmp.push([h.x, h.y - 62 * h.s]);
          seg(c, tmp, tmp.length - 3); seg(c, tmp, tmp.length - 2);
        }
      }
      c.restore();
    },

    // ---------- signature moment: the whole flight is a painting
    reveal: function () {
      var self = this, h = this.hannah, W = G.W, Hh = G.H, p = this.path, S = H.Save.data, i;
      this.busy = true; this.steer = false; this.wantRide = 0; this.hop = null;
      this.arts++;
      seg(this.trail.x, p, p.length - 2);
      var art = this.art = { t: 0, stars: [], glow: 0 };
      this.trailEnt.z = 7500;
      if (this.ghostA > 0) G.tween(this, { ghostA: 0 }, 1.2, U.ease.io2);      // the earlier painting makes room
      var n = U.clamp(Math.floor(p.length / 28), 7, 14);
      for (i = 0; i < n; i++) {
        var q = p[Math.floor((i + .5) / n * p.length)];
        art.stars.push({ x: U.clamp(q[0] + U.rand(-18, 18), 16, W - 16), y: q[1] + (i % 2 ? -1 : 1) * U.rand(17, 26), t0: 1.3 + i * .2, s: U.rand(7, 10.5), c: i % 3 ? '#FFE9A8' : '#FFFFFF', done: false, note: 5 + (i % 8) });
      }
      // she flies down a little to look at what was made
      this.flyTarget = [U.clamp(h.x, 90, W - 90), Hh * .8 - 72 * h.s];
      H.A.quiet(.45, 7.5); H.A.sfx('discover');
      var red = G.reduced();
      this.zoom(red ? .88 : .74, W / 2, Hh / 2, red ? 1.2 : 3, U.ease.io3);
      G.tween(art, { glow: 1 }, 2.2, U.ease.io2, null, .5);
      // keep it: in the save (for the home and the book) and in the Wonder Book
      var rs = U.resample(p, Math.min(60, p.length)), norm = [];
      for (i = 0; i < rs.length; i++) norm.push([Math.round(rs[i][0] / W * 1000) / 1000, Math.round(rs[i][1] / Hh * 1000) / 1000]);
      S.flights.push({ pts: norm }); if (S.flights.length > 6) S.flights.shift();
      this.discover({ k: 'flight', pts: norm, uid: 'flight' + H.Save.id() }, true);
      H.Save.save();
      G.cues([
        [1.6, function () { h.lookAt(W / 2, Hh * .4); }],
        [3.3, function () {
          self.flyTarget = null; h.lookPlayer(); h.play('cheer'); H.A.sfx('fanfare');
          // (the speech bubble is laid out in screen space, so hand it a stand-in that knows about the pulled-back camera)
          var cam = self.cam, stand = {
            x: (h.x - W / 2 - cam.x) * cam.z + W / 2,
            talk: function (sec) { h.talk(sec); },
            topY: function () { this.x = (h.x - W / 2 - cam.x) * cam.z + W / 2; return (h.topY() - Hh / 2 - cam.y) * cam.z + Hh / 2; }
          };
          H.Voice.say('yours', stand, { force: true });
          P.burst(['heart', 'spark'], h.x, h.y - 80 * h.s, 12, { s0: 50, s1: 160, g: -14, colors: ['#FFB6D9', '#FFE9A8', '#fff', '#F04BAE'], z0: 3.5, z1: 7 });
        }],
        [5.2, function () { h.play('clap'); H.A.sfx('clap', { vol: .6 }); }],
        [6.6, function () { self.unzoom(1.8); G.tween(art, { glow: 0 }, 1.6, U.ease.io2); }],
        [8.5, function () { self.finishArt(); }]
      ]);
    },
    finishArt: function () {
      var t = this.trail;
      this.trail = this.ghost; this.ghost = t;                 // the finished painting becomes a soft keepsake…
      this.trail.x.clearRect(0, 0, G.W, G.H);                  // …and a brand new ribbon begins
      this.ghostStars = this.art ? this.art.stars : [];
      this.ghostA = .92; G.tween(this, { ghostA: .3 }, 2.6, U.ease.io2);
      this.art = null; this.path = []; this.pathLen = 0; this.loopFrom = 0;
      this.artNeed = Math.min(7000, this.artNeed + 1200);
      this.trailEnt.z = -50; this.busy = false;
      G.wonder(3);
    },

    tick: function (dt) {
      var h = this.hannah, W = G.W, Hh = G.H, i, e, d;
      this.bounceCd -= dt; this.loopCd -= dt; this.rideCd -= dt;
      if (this.archT > 0) this.archT -= dt;
      var wh = this.whale;

      // ---- whale ride
      if (this.ride) {
        var r = this.ride, st = wh.seat();
        r.t += dt;
        var mk = U.ease.out2(Math.min(1, r.t / .35));
        h.x = U.lerp(r.fx, st[0], mk); h.y = U.lerp(r.fy, st[1] + 13 * h.s, mk); h.flyVX = 0; h.flyVY = 0;
        if (!r.cheer && r.t > 2.3) { r.cheer = true; h.play('cheer'); H.A.sfx('giggle', { vol: .7 }); }
        if (r.t > 6.6 || (this.flyTarget && r.t > .8) || this.busy) this.dismount();
      } else if (this.wantRide > 0) {
        this.wantRide -= dt;
        var s2 = wh.seat();
        this.flyTarget = [s2[0], s2[1] - 72 * h.s];
        if (this.wantRide <= 0 || wh.away > 0) { this.wantRide = 0; this.flyTarget = null; }
      }
      // tapped a cloud: rise above it first if needed, then drop onto it for a bounce
      if (this.hop && !this.ride) {
        var hp = this.hop, hc = hp.c; hp.t -= dt;
        if (hp.t <= 0 || hc.hidden || hc.held || this.busy) this.hop = null;
        else {
          if (!hp.drop && h.y < hc.y - hc.h * .5 - 34 && abs(h.x - hc.x) < hc.w * .4) hp.drop = true;
          this.flyTarget = hp.drop ? [hc.x, hc.y + 22] : [hc.x, hc.y - hc.h * .5 - 70 - 72 * h.s];
        }
      }
      var bx = h.x, by = h.y - 62 * h.s;       // the middle of her pink outfit

      if (!this.art) this.record(bx, by);
      if (this.art) {
        var art = this.art; art.t += dt;
        for (i = 0; i < art.stars.length; i++) {
          var s = art.stars[i];
          if (!s.done && art.t >= s.t0) { s.done = true; H.A.tone('cel', s.note, .32); P.burst('spark', s.x, s.y, 4, { s0: 20, s1: 70, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 }); }
        }
      }

      // ---- everything she can touch simply by flying into it
      if (!this.busy && !this.ride) {
        for (i = 0; i < this.ents.length; i++) {
          e = this.ents[i];
          if (e.dead || e.hidden || e.held) continue;
          if (e.isBubble) { if (e.pop > .7 && U.dist(bx, by, e.x, e.y) < e.R + 34 * h.s + 10) this.popBubble(e); }
          else if (e.isFlower || e.isKite) { if (e.cd <= 0 && U.dist(bx, by, e.x, e.y) < 36) e.react(); }
          else if (e.isCloud || e.isCloudAnimal) {
            // landing on a cloud from above: a soft, springy bounce — but only on the cloud she is heading for,
            // so a cloud is never in the way of where the finger wants to go
            var ft = this.flyTarget;
            if (this.bounceCd <= 0 && h.flyVY > 24 && abs(h.x - e.x) < e.w * .44 && h.y > e.y - e.h * .55 && h.y < e.y + e.h * .12 &&
                (!ft || U.dist(ft[0], ft[1], e.x, e.y) < e.w * .7)) {
              this.bounceCd = .45; this.bounces++; this.hop = null;
              h.flyVY = -U.clamp(abs(h.flyVY) * .8 + 170, 230, 380);
              e.sq.vel += 6; if (e.emote && e.mood !== 'sleep') e.emote('laugh', 1);
              H.A.sfx('boing', { pitch: this.bounces % 4, vol: .8 });
              P.burst('dot', h.x, e.y - e.h * .3, 8, { a0: -2.9, a1: -.25, s0: 40, s1: 120, g: 40, colors: ['#FFFFFF', '#EAF1FF'], z0: 3.5, z1: 7, alpha: .85, l0: .4, l1: .8 });
              if (!this.steer) this.flyTarget = [h.x, e.y - e.h * .5 - 46 - 72 * h.s];
              G.wonder(.2);
              if (this.bounces === 3) { H.Save.secret('cloudBounce'); if (!h.act) h.play('giggle'); H.A.sfx('giggle', { vol: .6 }); }
            }
          }
        }
        // hop onto the whale's back
        if (this.rideCd <= 0 && wh.away <= 0 && wh.x > 40 && wh.x < W - 40) {
          var seat = wh.seat();
          d = U.dist(h.x, h.y, seat[0], seat[1] + 13 * h.s);
          var slow = h.flyVX * h.flyVX + h.flyVY * h.flyVY < 150 * 150;
          if (this.wantRide > 0 ? d < 40 : (!this.steer && slow && d < 28)) this.mount();
        }
      }

      // ---- bubbles come back
      var nb = 0;
      for (i = 0; i < this.ents.length; i++) if (this.ents[i].isBubble && !this.ents[i].dead) nb++;
      if (nb < this.bubWant) { this.bubT -= dt; if (this.bubT <= 0) { this.spawnBubble(); this.bubT = U.rand(.8, 1.6); } }

      // ---- little glints of sunlight
      this.glint -= dt;
      if (this.glint < 0) { this.glint = U.rand(.5, 1.2); P.spawn({ type: 'spark', x: U.rand(10, W - 10), y: U.rand(60, Hh * .8), size: U.rand(2.5, 4.5), color: U.pick(['#FFFFFF', '#FFF2C0']), life: 1.1, g: -6, drag: 2, vr: 1 }); }

      // ---- enough ribbon for a painting?
      if (!this.busy && !this.ride && !this.art && !G.locked && this.pathLen >= this.artNeed) this.reveal();
    },

    drawBg: function (c) {
      var W = G.W, Hh = G.H, MX = this.MX, EW = this.EW;
      Art.put(c, this.bg, -MX, -this.MY, 0, 0);
      var off = (this.t * 5) % EW;
      c.save(); c.globalAlpha = .85;
      Art.put(c, this.far, -MX - off, Hh * .23, 0, 0); Art.put(c, this.far, -MX - off + EW, Hh * .23, 0, 0);
      c.restore();
      if (this.archT > 0) Art.rainbow(c, W * .5, Hh * .68, W * .58, 34, Math.PI, TAU, Math.min(1, this.archT, (7 - this.archT) * 2) * .75);
    },
    drawFg: function (c) {
      Art.put(c, this.front, -this.MX - 40 + sin(this.t * .22) * 30, G.H - 80, 0, 0);
    },

    onListen: function () {
      var wh = this.whale;
      if (wh.away <= 0) this.answer(wh, 'whale', 0);
      this.answer(this.kites[0], null, .3); this.answer(this.kites[1], null, .5);
      this.answer(this.shapers[0], 'cloudGiggle', .8);
    },
    onGlow: function () {
      this.archT = 7;
    },
    hintTarget: function () {
      var i, e, wh = this.whale;
      if (!this.popped) { for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; if (e.isBubble && !e.dead) return e; } }
      if (!H.Save.data.found.whale && wh.away <= 0 && wh.x > 50 && wh.x < G.W - 50) return wh;
      if (!this.animals) return this.shapers[0];
      var pool = this.kites.concat(this.flowers, this.shapers);
      if (wh.away <= 0 && wh.x > 50 && wh.x < G.W - 50) pool.push(wh);
      return U.pick(pool);
    }
  });
})();
