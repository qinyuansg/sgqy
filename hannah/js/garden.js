/* Hannah — The Little Wonder · World 1: The Whispering Garden (sunrise).
   Grow enormous flowers, water them with a cloud, find hidden baby animals, draw new flowers. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var COLORS = ['#FF8FC4', '#FFC967', '#A789F5', '#FF9F5A', '#6EC8F5', '#F04BAE', '#7EDDA0'];
  var PERSON = ['giggle', 'sneeze', 'dance', 'sing', 'hide'];

  function leafSprite() {
    return Art.get('g-leaf', 40, 22, function (c) { Art.leaf(c, 2, 11, 36, 0, C.leaf, { rnd: U.rng(3) }); });
  }
  function moundSprite() {
    return Art.get('g-mound', 52, 20, function (c) {
      var p = new Path2D(); p.moveTo(2, 18); p.bezierCurveTo(8, 2, 44, 2, 50, 18); p.closePath();
      Art.crayon(c, p, { fill: '#B98556', box: [2, 2, 48, 16], outline: '#8A5C36', lw: 2, shade: .7, rnd: U.rng(8), n: 12, ang: 60 });
    });
  }

  // ---------------------------------------------------------------- a big flower with a personality
  function GFlower(world, x, y, slot, kind, color, o) {
    o = o || {};
    this.w = world; this.x = x; this.y = y; this.slot = slot; this.kind = kind; this.color = color;
    this.person = o.person || PERSON[slot % PERSON.length];
    this.stage = o.stage || 0;                 // 0 seed · 1 sprout · 2 bloom
    this.grow = { v: this.stage === 2 ? 1 : this.stage === 1 ? .34 : 0, vel: 0 };
    this.bloom = { v: this.stage === 2 ? 1 : 0, vel: 0 };
    this.hgt = o.hgt || U.rand(112, 158); this.hs = o.hs || U.rand(21, 25.5);
    this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.anim = null; this.wig = 0;
    this.doodle = o.doodle || null;            // a flower the child drew herself
    this.note = 5 + slot * 2 + (o.noteShift || 0);
    this.r = 36; this.blink = 0; this.blinkT = U.rand(1, 4);
    this.head = null;                          // dragged-away blossom position
    this.melody = o.melody || [0, 2, 4];
    this.thirst = 0;
  }
  var FP = GFlower.prototype;
  FP.H = function () { return this.hgt * U.clamp(this.grow.v, 0, 1.2); };
  FP.headPos = function () {
    var a = this.anim, hh = this.H(), sway = sin(this.t * 1.5 + this.slot) * .05 + this.sq.v * .2;
    if (a) {
      var u = a.t / a.d;
      if (a.n === 'dance' || a.n === 'party') sway += sin(a.t * 7.4) * .3 * Math.min(1, (1 - u) * 4);
      if (a.n === 'giggle') sway += sin(a.t * 30) * .08 * (1 - u);
      if (a.n === 'sneeze') sway += u < .5 ? -.28 * (u / .5) : u < .68 ? .34 : .34 * (1 - (u - .68) / .32);
    }
    return [this.x + Math.sin(sway) * hh, this.y - Math.cos(sway) * hh, sway];
  };
  FP.update = function (dt) {
    this.t += dt;
    var sdt = Math.min(dt, 1 / 30);
    U.spring(this.grow, this.stage === 2 ? 1 : this.stage === 1 ? .34 : 0, 60, 9, sdt);
    U.spring(this.bloom, this.stage === 2 ? 1 : 0, 90, 8, sdt);
    U.spring(this.sq, 0, 150, 7, sdt);
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 5); } if (this.blink > 0) this.blink -= dt;
    if (this.wig > 0) this.wig -= dt;
    if (this.anim) {
      var a = this.anim; a.t += dt;
      if (a.n === 'sneeze' && !a.f && a.t / a.d > .5) {
        a.f = 1; var hp = this.headPos();
        H.A.sfx('sneeze', { vol: .4 });
        P.burst('dot', hp[0], hp[1], 12, { a0: -.4, a1: .9, s0: 60, s1: 170, g: 60, colors: ['#FFE08A', '#FFF4C0', this.color], z0: 2, z1: 4, l0: .5, l1: 1 });
      }
      if ((a.n === 'sing' || a.n === 'duet') && a.k < this.melody.length && a.t > a.k * .3) {
        var hp2 = this.headPos();
        H.A.tone(a.n === 'duet' ? 'cel' : 'flute', this.note + this.melody[a.k] + (a.n === 'duet' ? a.h : 0), .5);
        P.spawn({ type: 'note', x: hp2[0] + U.rand(-10, 10), y: hp2[1] - this.hs, vx: U.rand(-20, 20), vy: -60, g: -10, size: 7, color: this.color, life: 1.2, vr: 0, rot: U.rand(-.5, .5) });
        a.k++;
      }
      if (a.t >= a.d) this.anim = null;
    }
    this.hy = this.stage === 2 ? this.H() : 12;
    this.drag = this.stage === 2 && !this.anim;
    if (this.stage === 1) this.thirst += dt;
  };
  FP.play = function (n, d, extra) { this.anim = { n: n, t: 0, d: d, k: 0, h: extra || 0 }; };
  FP.mood = function () {
    var a = this.anim;
    if (!a) return this.w.partyT > 0 ? 'laugh' : 'smile';
    if (a.n === 'giggle' || a.n === 'dance' || a.n === 'party') return 'laugh';
    if (a.n === 'sing' || a.n === 'duet') return 'o';
    if (a.n === 'sneeze') return a.t / a.d < .5 ? 'o' : 'laugh';
    if (a.n === 'hide') return a.t / a.d < .62 ? 'shy' : 'smile';
    return 'smile';
  };
  FP.draw = function (c) {
    var ms = moundSprite(), hp = this.headPos(), hh = this.H(), a = this.anim, g = this.grow.v, bl = U.clamp(this.bloom.v, 0, 1.25);
    c.save();
    Art.put(c, ms, this.x, this.y + 6, .5, 1);
    if (this.stage === 0) {
      // a seed peeking out, asking to be touched
      var bob = sin(this.t * 3) * 1.5, wg = this.wig > 0 ? sin(this.t * 24) * 3 : 0;
      c.translate(this.x + wg, this.y - 9 + bob);
      c.fillStyle = '#E9C28E'; c.strokeStyle = '#A8763F'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, -9); c.bezierCurveTo(9, -4, 8, 8, 0, 8); c.bezierCurveTo(-8, 8, -9, -4, 0, -9); c.fill(); c.stroke();
      c.strokeStyle = C.leafDark; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(3, -15, 7, -15); c.stroke();
      c.translate(8, -13); H.shape(c, 'spark', 3 + sin(this.t * 4) * 1.2, '#FFFFFF', this.t);
      c.restore();
      return;
    }
    // stem
    c.lineCap = 'round';
    c.strokeStyle = '#3F8A5A'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(this.x, this.y); c.quadraticCurveTo(this.x, this.y - hh * .55, hp[0], hp[1]); c.stroke();
    c.strokeStyle = '#6FC487'; c.lineWidth = 4.4; c.stroke();
    // leaves (they can lift to hide a shy face)
    var ls = leafSprite(), lk = U.clamp(g * 1.6, 0, 1) * (.8 + this.hs / 60);
    var up = a && a.n === 'hide' ? U.clamp(a.t / a.d < .62 ? a.t * 4 : (1 - a.t / a.d) * 5, 0, 1) : 0;
    var flap = a && (a.n === 'dance' || a.n === 'party') ? sin(a.t * 7.4) * .35 : sin(this.t * 1.7) * .06;
    var lx = this.x + (hp[0] - this.x) * .25, ly = this.y - hh * .42;
    if (up > 0) { lx = U.lerp(lx, hp[0], up * .9); ly = U.lerp(ly, hp[1] + this.hs * .7, up * .9); }
    if (!up) {
      Art.putT(c, ls, lx, ly, -.45 - flap, lk, lk, 0, .5);
      Art.putT(c, ls, lx, ly - 6, Math.PI + .45 + flap, lk, -lk, 0, .5);
    }
    if (this.stage === 1) {
      // sprout with a small bud, plus a little "I'm thirsty" droplet
      c.fillStyle = '#8FD9A8'; c.strokeStyle = '#3F8A5A'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(hp[0], hp[1] - 4, 6, 8.5, hp[2], 0, TAU); c.fill(); c.stroke();
      var da = .8 + .2 * sin(this.t * 3.4);
      c.globalAlpha = da;
      c.translate(hp[0] + 17, hp[1] - 24 + sin(this.t * 2.4) * 2);
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill();
      c.strokeStyle = '#6EC8F5'; c.lineWidth = 2.4; c.stroke();
      H.shape(c, 'drop', 6.5, '#4FB4EE', 0);
      c.restore();
      return;
    }
    if (!this.head) this.drawHead(c, hp[0], hp[1], hp[2], bl);
    else {
      c.fillStyle = '#8FD9A8'; c.beginPath(); c.arc(hp[0], hp[1], 4.5, 0, TAU); c.fill();
      this.drawHead(c, this.head[0], this.head[1], sin(this.t * 9) * .12, 1.12);
    }
    if (up > 0) {
      Art.putT(c, ls, hp[0] - this.hs * 1.5, hp[1] + this.hs * 1.1, -1.1 * up - .1, lk * 1.25, lk * 1.25, 0, .5);
      Art.putT(c, ls, hp[0] + this.hs * 1.5, hp[1] + this.hs * 1.1, Math.PI + 1.1 * up + .1, lk * 1.25, -lk * 1.25, 0, .5);
    }
    c.restore();
  };
  FP.drawHead = function (c, x, y, rot, k) {
    var s = this.hs, a = this.anim, self = this;
    var pulse = a && (a.n === 'sing' || a.n === 'duet') ? 1 + sin(a.t * 14) * .05 : 1;
    c.save();
    c.translate(x, y); c.rotate(rot * 1.4); c.scale(k * pulse, k * pulse);
    if (this.doodle) {
      H.Doodle.draw(c, this.doodle, 0, 0, s * 3, { fill: U.rgba(U.lighten(this.doodle.c, .55), .92), lw: 4.6 });
    } else {
      var box = s * 3.7;
      var spr = Art.get('g-head-' + this.kind + this.color + Math.round(s), box, box, function (cc) { cc.translate(box / 2, box / 2); Art.flowerHead(cc, self.kind, s, self.color, { rnd: U.rng(self.slot * 7 + 3) }); }, 1.3);
      c.drawImage(spr.c, -box / 2, -box / 2, box, box);
    }
    var fy = this.kind === 'bell' ? s * .1 : this.kind === 'tulip' ? s * .1 : 0;
    Art.face(c, 0, fy, s / 14.5, { mood: this.mood(), blink: this.blink > 0 ? 1 : 0 });
    c.restore();
  };
  FP.tap = function (x, y, w) {
    var hp = this.headPos();
    this.sq.vel += 4;
    if (this.stage === 0) { this.sprout(); return; }
    if (this.stage === 1) { this.open(); return; }
    // a second flower touched right after another: they sing together
    var last = w.lastFlower;
    if (last && last !== this && G.t - w.lastFlowerT < 1.3 && last.stage === 2) {
      this.play('duet', 1.3, 2); last.play('duet', 1.3, 0);
      H.Save.secret('duet'); G.wonder(1);
      P.burst('note', (hp[0] + last.headPos()[0]) / 2, Math.min(hp[1], last.headPos()[1]) - 20, 6, { a0: -2.5, a1: -.6, s0: 40, s1: 100, g: -12, colors: [this.color, last.color, '#fff'], z0: 5, z1: 9 });
      w.lastFlower = null;
      return;
    }
    w.lastFlower = this; w.lastFlowerT = G.t;
    switch (this.person) {
      case 'giggle': this.play('giggle', 1); H.A.tone('mar', this.note, .5); H.A.sfx('giggle', { vol: .6, pitch: this.slot }); break;
      case 'sneeze': this.play('sneeze', 1.2); H.A.tone('mar', this.note, .5); break;
      case 'dance': this.play('dance', 2); H.A.tone('pizz', this.note, .6); H.A.tone('pizz', this.note + 2, .5, H.A.now() + .22); H.A.tone('pizz', this.note + 4, .5, H.A.now() + .44); break;
      case 'sing': this.play('sing', 1.3); break;
      default: this.play('hide', 2); H.A.tone('cel', this.note, .45); H.A.sfx('shy');
    }
    P.burst('petal', hp[0], hp[1], 4, { s0: 30, s1: 80, g: 60, colors: [this.color, U.lighten(this.color, .4)], z0: 3, z1: 5 });
    G.wonder(.5);
  };
  FP.sprout = function () {
    if (this.stage !== 0) return;
    this.stage = 1; this.thirst = 0;
    H.A.sfx('grow', { pitch: this.slot });
    P.burst('leaf', this.x, this.y - 10, 6, { a0: -2.6, a1: -.5, s0: 40, s1: 100, g: 140, colors: ['#8FD9A8', '#B5E8B0'], z0: 3, z1: 5 });
    G.wonder(1);
  };
  FP.open = function (quiet) {
    if (this.stage === 2) return;
    this.stage = 2; this.bloom.vel = 3;
    var w = this.w, hp = [this.x, this.y - this.hgt];
    if (!quiet) { H.A.sfx('grow', { pitch: this.slot + 2 }); H.A.sfx('sparkle', { pitch: this.slot }); }
    P.burst(['petal', 'spark'], hp[0], hp[1], 14, { s0: 40, s1: 140, g: 40, colors: [this.color, U.lighten(this.color, .4), '#FFF4C0'], z0: 3, z1: 6, delay: .3 });
    // the garden remembers this flower
    var S = H.Save.data;
    S.flowers.push({ k: this.kind, c: this.color, d: this.doodle ? this.doodle.id : 0 });
    if (S.flowers.length > 24) S.flowers.shift();
    H.Save.book({ k: 'flower', kind: this.kind, c: this.color, d: this.doodle ? this.doodle.id : 0, uid: 'fl' + S.flowers.length + '-' + S.nextId++ });
    H.Save.save();
    G.wonder(2);
    w.flowerOpened(this);
  };
  // dragging a blossom up into the sky turns it into a petal firework (it grows right back)
  FP.onPick = function () { this.head = this.headPos().slice(0, 2); };
  FP.onDrag = function () { this.head = [this.x, this.y]; this.x = this.hx0; this.y = this.hy0; };
  FP.onDrop = function (w) {
    var hd = this.head, self = this;
    this.x = this.hx0; this.y = this.hy0;
    if (hd && hd[1] < w.gy - 50) {
      this.head = null;
      H.A.sfx('whoosh', { vol: .5 }); H.A.sfx('fanfare', { vol: .6 }); H.Save.secret('petalFirework'); G.wonder(1.5);
      for (var i = 0; i < 3; i++) {
        (function (k) {
          G.after(k * .22, function () {
            P.burst('petal', hd[0] + U.rand(-30, 30), hd[1] - k * 26 - 20, 16, { s0: 70, s1: 220, g: 70, colors: [self.color, U.lighten(self.color, .4), '#FFE08A', '#fff'], z0: 3.5, z1: 7, l0: .9, l1: 1.7 });
            H.A.sfx('pop', { pitch: k * 3 });
          });
        })(i);
      }
      this.stage = 1; this.bloom.v = 0; this.grow.v = .34;
      G.after(1.6, function () { self.stage = 2; self.bloom.vel = 3; H.A.sfx('grow', { pitch: 3 }); });
      w.hannah.lookAt(hd[0], hd[1] - 40); if (!w.hannah.busy()) w.hannah.play('amazed');
      return true;
    }
    if (hd) { var self2 = this, hp = this.headPos(); G.tween(hd, { 0: hp[0], 1: hp[1] }, .35, U.ease.outBack, function () { self2.head = null; }); }
    return true;
  };
  FP.onGlow = function () { if (this.stage < 2) { if (this.stage === 0) this.stage = 1; this.open(true); } else this.play('dance', 1.6); };

  // ---------------------------------------------------------------- the garden itself
  H.defineWorld('garden', {
    hannaScale: .6, hello: 'wow',

    build: function () {
      var W = G.W, Hh = G.H, self = this, S = H.Save.data, rnd = this.rnd, i;
      var gy = this.gy = Hh * .56;
      this.floor = [Hh * .685, Hh * .9];
      this.groundY = function () { return gy + 20; };
      this.depth = function (y) { return U.lerp(.54, .68, U.clamp((y - self.floor[0]) / (self.floor[1] - self.floor[0]), 0, 1)); };
      this.flutter = [24, Hh * .2, W - 24, Hh * .8];
      this.danced = false; this.partyT = 0; this.lastFlower = null; this.lastFlowerT = 0; this.rainbowT = 0;

      this.bg = Art.get('garden-bg-' + Math.round(Hh), W, Hh, function (c) {
        var r = U.rng(31);
        Art.wash(c, 0, 0, W, gy + 40, [[0, '#8FD6FF'], [.45, '#C9ECFF'], [.8, '#FFE3EE'], [1, '#FFF1D6']], { rnd: r, blobs: 22 });
        Art.putGlow(c, '#FFE9A8', W * .8, Hh * .2, 190, .8, false);
        // sunbeams
        c.save(); c.globalAlpha = .13; c.fillStyle = '#FFF6C8';
        for (var k = 0; k < 5; k++) { c.beginPath(); c.moveTo(W * .8, Hh * .2); c.lineTo(W * .8 - 420 + k * 120, Hh); c.lineTo(W * .8 - 360 + k * 120, Hh); c.closePath(); c.fill(); }
        c.restore();
        for (k = 0; k < 4; k++) { c.globalAlpha = .75; Art.cloud(c, 30 + r() * (W - 60), Hh * (.08 + r() * .26), 70 + r() * 70, 28 + r() * 20, { rnd: r, outline: false, tint: '#D6E4FB', warm: '#FFE3EE' }); }
        c.globalAlpha = 1;
        Art.hills(c, W, Art.hillFn(gy - 46, 50, 5, W), Hh, '#C8D9F5', '#D5E9F2', { rnd: r, hatch: false, line: '#A9BFE6', lineA: .5 });
        Art.hills(c, W, Art.hillFn(gy - 14, 36, 8, W), Hh, '#BFE6D3', '#B4E7C8', { rnd: r, n: 40, line: '#8CCFAE', lineA: .5 });
        // tiny far-away trees
        for (k = 0; k < 6; k++) { var tx = r() * W, ty = gy + 4 + r() * 10; c.globalAlpha = .7; Art.tree(c, tx, ty, .24 + r() * .12, { rnd: r, color: '#A6DDB8', trunk: '#C9A482' }); }
        c.globalAlpha = 1;
        var mfn = Art.hillFn(gy + 22, 14, 12, W);
        Art.hills(c, W, mfn, Hh, '#A9EACB', '#7FD49C', { rnd: r, n: 120, hatchH: Hh - gy, line: '#6FC487', lineA: .6 });
        // winding path and soft light on the meadow
        c.save();
        c.globalAlpha = .5; c.strokeStyle = '#FFF1D6'; c.lineWidth = 26; c.lineCap = 'round';
        c.beginPath(); c.moveTo(W * .5, Hh + 10); c.bezierCurveTo(W * .2, Hh * .9, W * .8, Hh * .76, W * .56, gy + 30); c.stroke();
        c.restore();
        Art.putGlow(c, '#FFF6C8', W * .5, Hh * .8, 220, .35, false);
        Art.grass(c, 0, gy + 30, W, '#6FC487', 60, 10, r);
        for (k = 0; k < 40; k++) Art.grass(c, r() * W, gy + 40 + r() * (Hh - gy - 50), 22, r() < .5 ? '#6FC487' : '#8FDCA8', 4, 9, r);
        for (k = 0; k < 26; k++) { c.fillStyle = U.pick(['#FFFFFF', '#FFE08A', '#FFB6D9']); c.globalAlpha = .8; c.beginPath(); c.arc(r() * W, gy + 40 + r() * (Hh - gy - 50), 1.6 + r() * 1.4, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
        Art.paper(c, W, Hh, .05);
      });
      this.fg = Art.get('garden-fg-' + Math.round(Hh), W, 120, function (c) {
        var r = U.rng(51);
        for (var k = 0; k < 2; k++) {
          var bx = k ? W - 6 : 6, dir = k ? -1 : 1;
          Art.leaf(c, bx, 118, 92, dir > 0 ? -1.15 : -Math.PI + 1.15, '#5FBE7E', { rnd: r, fat: .3 });
          Art.leaf(c, bx, 120, 74, dir > 0 ? -.6 : -Math.PI + .6, '#7FD49C', { rnd: r, fat: .32 });
          Art.leaf(c, bx + dir * 20, 122, 58, dir > 0 ? -1.5 : -Math.PI + 1.5, '#8FDCA8', { rnd: r, fat: .3 });
        }
        Art.grass(c, 0, 120, W, '#4FA36D', 50, 16, r);
      });

      // the sun (tap it: sunglasses!)
      var sunSpr = Art.get('g-sun', 130, 130, function (c) { Art.sun(c, 65, 65, 36, { rnd: U.rng(2) }); });
      var sun = this.sun = this.add(new H.Prop(sunSpr, W * .8, Hh * .2, { ay: .5, r: 52, z: -500 }));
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

      // two clouds: one for watering, one fast asleep
      var rc = this.rainCloud = this.add(new H.Cloud(W * .24, Hh * .2, 104, { seed: 7, tint: '#BFD4F7', drift: 4 }));
      rc.onTapped = function (w) { w.cloudHelp(rc); };
      rc.onDrag = function (w) { w.waterUnder(rc); };
      rc.onDrop = function (w) { w.waterUnder(rc); return true; };
      var sc = this.add(new H.Cloud(W * .56, Hh * .105, 78, { seed: 12, mood: 'sleep', drift: 3 }));
      sc.baseMood = 'sleep';

      // five seed beds; the garden remembers a couple of flowers from last time
      var xs = [48, 120, 195, 270, 342], kinds = U.shuffle(Art.FLOWERS.slice()), cols = COLORS.slice(), keep = Math.min(2, S.flowers.length);
      for (i = cols.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = cols[i]; cols[i] = cols[j]; cols[j] = tmp; }
      this.flowers = [];
      var mel = [[0, 2, 4], [4, 2, 0], [0, 4, 2], [2, 4, 5], [0, 1, 2], [4, 5, 7]];
      for (i = 0; i < 5; i++) {
        var remembered = i < keep ? S.flowers[S.flowers.length - 1 - i] : null;
        var slotX = xs[(i * 2 + this.visit) % 5];
        var f = new GFlower(this, slotX, gy + 44 + ((i * 7 + this.visit) % 3) * 9, i,
          remembered ? remembered.k : kinds[i % kinds.length], remembered ? remembered.c : cols[i],
          { stage: remembered ? 2 : 0, melody: mel[(i + this.visit) % mel.length], person: PERSON[(i + this.visit) % 5], doodle: remembered && remembered.d ? H.Doodle.byId(remembered.d) : null });
        this.flowers.push(this.add(f));
      }

      // hiding places for baby animals
      var bushSpr = Art.get('g-bush', 110, 70, function (c) { Art.bush(c, 55, 66, 96, 58, '#7CCB8E', { rnd: U.rng(4), dots: 7, dotColor: '#FFB6D9' }); });
      var bush2Spr = Art.get('g-bush2', 96, 62, function (c) { Art.bush(c, 48, 58, 84, 50, '#8FD9A0', { rnd: U.rng(9), dots: 6, dotColor: '#FFE08A', n: 4 }); });
      var rockSpr = Art.get('g-rock', 70, 46, function (c) { Art.rock(c, 35, 44, 60, 38, '#C9C3D9', U.rng(6)); });
      this.spots = [
        this.makeSpot(bushSpr, 62, Hh * .705, 'kitten', 48, 30),
        this.makeSpot(bush2Spr, 330, Hh * .69, 'bird', 44, 26),
        this.makeSpot(rockSpr, 286, Hh * .9, 'frog', 38, 18)
      ];

      // things worth a closer look (Wonder Vision)
      var bigLeaf = Art.get('g-bigleaf', 70, 36, function (c) { Art.leaf(c, 4, 18, 62, 0, '#F4CF5E', { rnd: U.rng(14), fat: .42 }); });
      var lf = this.add(new H.Prop(bigLeaf, 150, Hh * .93, { ay: .5, r: 36, sway: .03 }));
      lf.mystery = true;
      lf.tap = function (x, y, w) {
        if (this.used) return; this.used = true;
        w.vision(this, function () {
          lf.dead = true;
          var bf = new H.Butterfly(lf.x, lf.y - 10, '#F4CF5E'); bf.s = 1.6; bf.area = w.flutter; bf.pickTarget(); bf.trail = 5;
          w.addButterfly(bf); H.A.sfx('fanfare', { vol: .5 });
          w.discover({ k: 'wonder', id: 'leafButterfly', uid: 'w-leaf' }, true);
          w.hannah.play('amazed'); H.Voice.say('found', w.hannah);
        });
      };
      var mossSpr = Art.get('g-moss', 76, 46, function (c) { Art.rock(c, 38, 44, 64, 36, '#9FD3A0', U.rng(16)); c.strokeStyle = 'rgba(63,138,90,.5)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(24, 20); c.lineTo(22, 40); c.moveTo(42, 14); c.lineTo(44, 40); c.moveTo(14, 30); c.lineTo(60, 30); c.stroke(); });
      var moss = this.add(new H.Prop(mossSpr, 92, Hh * .82, { r: 38, hy: 16 }));
      moss.mystery = true;
      moss.tap = function (x, y, w) {
        if (this.used) return; this.used = true;
        w.vision(this, function () {
          moss.dead = true;
          var tu = new H.Friend('turtle', moss.x, moss.y, { mood: 'sleep', s: 1 });
          tu.baseMood = 'sleep';
          tu.tap = function () { this.bounce(); this.setMood('smile'); this.emote('laugh', 1.2); this.voice(); G.wonder(.4); };
          w.add(tu);
          G.after(1.2, function () { tu.setMood('smile'); tu.bounce(); });
          S.found.turtle = 1;
          w.discover({ k: 'friend', id: 'turtle', uid: 'friend-turtle' }, true);
          H.Voice.say('found', w.hannah);
        });
      };

      // a puddle with a tiny secret world inside
      this.puddle = this.add(this.makePuddle(W * .6, Hh * .8));

      // butterflies
      for (i = 0; i < 3; i++) { var bf = new H.Butterfly(U.rand(40, W - 40), U.rand(Hh * .3, Hh * .6)); bf.area = this.flutter; bf.pickTarget(); this.addButterfly(bf); }

      var h = this.hannah;
      h.x = W * .42; h.y = Hh * (Hh < 740 ? .885 : .8);     // on short screens she starts lower, clear of the seed beds
    },

    makeSpot: function (spr, x, y, kind, r, hy) {
      var self = this, S = H.Save.data;
      var sp = new H.Prop(spr, x, y, { r: r, hy: hy });
      sp.kind = kind; sp.found = false; sp.pri = false;
      var base = H.Prop.prototype.draw;
      sp.draw = function (c) {
        base.call(this, c);
        if (this.found) return;
        // curious eyes peek out now and then: a clue you can see even with the sound off
        var ph = (this.t * .22 + x * .01) % 1;
        if (ph < .3) {
          var a = Math.min(1, ph * 12, (.3 - ph) * 12);
          c.save(); c.globalAlpha = a; c.translate(this.x, this.y - hy - 2);
          c.fillStyle = 'rgba(60,40,50,.55)'; c.beginPath(); c.ellipse(0, 0, 13, 7, 0, 0, TAU); c.fill();
          c.fillStyle = '#fff'; c.beginPath(); c.arc(-5, 0, 3.4, 0, TAU); c.arc(5, 0, 3.4, 0, TAU); c.fill();
          c.fillStyle = C.ink; c.beginPath(); c.arc(-5 + sin(this.t * 2) * 1.2, 0, 1.7, 0, TAU); c.arc(5 + sin(this.t * 2) * 1.2, 0, 1.7, 0, TAU); c.fill();
          c.restore();
        }
      };
      sp.tap = function (tx, ty, w) {
        this.sq.vel += 4; this.wig = .8;
        P.burst('leaf', this.x, this.y - hy, 5, { a0: -2.6, a1: -.5, s0: 40, s1: 100, g: 160, colors: ['#8FD49A', '#B5E8B0'], z0: 3, z1: 5 });
        if (this.found) { H.A.sfx('tap'); return; }
        this.found = true;
        var fr = new H.Friend(kind, this.x + (this.x < G.W / 2 ? 46 : -46), this.y + 8, { hidden: true, s: kind === 'frog' ? .95 : 1 });
        fr.tap = function () { this.jump(18); this.voice(); this.emote('laugh', 1.2); G.wonder(.4); H.A.tone('mar', U.randi(5, 10), .4); };
        fr.onGlow = function () { this.jump(22); this.emote('laugh', 2); };
        w.add(fr); fr.appear(); fr.jump(20);
        G.after(.25, function () { fr.voice(); });
        S.found[kind] = 1;
        var fresh = w.discover({ k: 'friend', id: kind, uid: 'friend-' + kind });
        w.hannah.lookAt(fr.x, fr.y - 20);
        if (!w.hannah.busy()) w.hannah.play(fresh ? 'amazed' : 'wave');
        H.Voice.say('found', w.hannah);
        P.burst(['spark', 'heart'], fr.x, fr.y - 24, 10, { s0: 40, s1: 120, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 6 });
      };
      return this.add(sp);
    },

    makePuddle: function (x, y) {
      var world = this;
      var spr = Art.get('g-puddle', 120, 50, function (c) {
        var p = U.blob(60, 25, 56, 21, 12, .06, U.rng(19));
        var g = c.createLinearGradient(0, 4, 0, 46);
        g.addColorStop(0, '#CDEEFF'); g.addColorStop(1, '#8CCBF2');
        c.fillStyle = g; c.fill(p);
        c.save(); c.clip(p);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(44, 16, 30, 6, -.1, 0, TAU); c.fill();
        c.restore();
        c.strokeStyle = '#6FAEDD'; c.lineWidth = 2.2; c.globalAlpha = .8; c.stroke(p);
      });
      return {
        x: x, y: y, r: 50, hy: 0, z: y - 40, t: 0, rip: [], inside: 0, mystery: true, used: false, wave: 0, wig: 0,
        hit: function (px, py) { var dx = (px - this.x) / 58, dy = (py - this.y) / 24; return Math.sqrt(dx * dx + dy * dy); },
        update: function (dt) {
          this.t += dt;
          for (var i = this.rip.length - 1; i >= 0; i--) { this.rip[i].t += dt; if (this.rip[i].t > 1.2) this.rip.splice(i, 1); }
          if (this.inside > 0) this.inside -= dt;
          if (this.wave > 0) this.wave -= dt;
        },
        draw: function (c) {
          var i, h = world.hannah;
          Art.put(c, spr, this.x, this.y, .5, .5);
          c.save();
          c.beginPath(); c.ellipse(this.x, this.y, 53, 19, 0, 0, TAU); c.clip();
          // Hannah's reflection shimmers when she stands near
          var near = U.dist(h.x, h.y, this.x, this.y) < 120;
          this.near = near;
          if (near && this.inside <= 0) {
            var por = H.Hannah.portrait(96, 1);
            c.save(); c.globalAlpha = .62;
            c.translate(this.x + sin(this.t * 3) * 1.5, this.y - 15); c.scale(.62, -.4);
            c.drawImage(por.c, -48, -96, 96, 96);
            c.restore();
            if (this.wave > 0) { // …and it waves all by itself
              c.save(); c.translate(this.x + 22, this.y - 2); c.rotate(sin(this.t * 14) * .5);
              c.strokeStyle = '#D78A42'; c.lineWidth = 6; c.lineCap = 'round'; c.globalAlpha = .75;
              c.beginPath(); c.moveTo(0, 6); c.lineTo(4, -7); c.stroke();
              c.restore();
            }
          }
          if (this.inside > 0) {
            // the miniature underwater world
            var a = Math.min(1, this.inside, (6 - this.inside) * 2 + .2);
            c.globalAlpha = a;
            c.fillStyle = 'rgba(64,120,200,.6)'; c.fillRect(this.x - 60, this.y - 24, 120, 48);
            c.strokeStyle = '#7EDDA0'; c.lineWidth = 3; c.lineCap = 'round';
            for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(this.x - 36 + i * 24, this.y + 18); c.quadraticCurveTo(this.x - 32 + i * 24 + sin(this.t * 3 + i) * 4, this.y + 6, this.x - 36 + i * 24, this.y - 2); c.stroke(); }
            c.fillStyle = '#FFE08A'; c.beginPath(); c.moveTo(this.x + 4, this.y + 16); c.lineTo(this.x + 4, this.y + 2); c.lineTo(this.x + 9, this.y - 5); c.lineTo(this.x + 14, this.y + 2); c.lineTo(this.x + 14, this.y + 16); c.fill();
            for (i = 0; i < 4; i++) {
              var fx = this.x + sin(this.t * (1 + i * .3) + i * 2) * 38, fy = this.y - 6 + i * 5 + cos(this.t * 2 + i) * 2, dir = cos(this.t * (1 + i * .3) + i * 2) > 0 ? 1 : -1;
              c.fillStyle = U.rainbow[(i * 2) % 7];
              c.beginPath(); c.ellipse(fx, fy, 6, 3.4, 0, 0, TAU); c.fill();
              c.beginPath(); c.moveTo(fx - dir * 5, fy); c.lineTo(fx - dir * 10, fy - 3.5); c.lineTo(fx - dir * 10, fy + 3.5); c.fill();
              c.fillStyle = '#fff'; c.beginPath(); c.arc(fx + dir * 3, fy - .8, 1.2, 0, TAU); c.fill();
            }
            c.globalAlpha = 1;
          }
          c.restore();
          for (i = 0; i < this.rip.length; i++) {
            var rp = this.rip[i], u = rp.t / 1.2;
            c.save(); c.globalAlpha = (1 - u) * .9; c.strokeStyle = rp.c; c.lineWidth = 2.6;
            c.beginPath(); c.ellipse(rp.x, rp.y, 6 + u * 44, 2.4 + u * 15, 0, 0, TAU); c.stroke(); c.restore();
          }
        },
        tap: function (px, py, w) {
          for (var i = 0; i < 3; i++) this.rip.push({ x: px, y: U.clamp(py, this.y - 12, this.y + 12), t: -i * .16, c: U.rainbow[(Math.floor(this.t * 3) + i * 2) % 7] });
          H.A.sfx('ripple'); H.A.tone('cel', U.randi(6, 12), .35);
          P.burst('drop', px, py - 4, 5, { a0: -2.4, a1: -.7, s0: 60, s1: 130, g: 300, colors: ['#BFE9FF', '#fff'], z0: 2.5, z1: 4, l0: .4, l1: .7 });
          if (this.near && this.inside <= 0 && U.dist(px, py, this.x, this.y) < 34) { this.wave = 1.6; H.Save.secret('reflection'); H.A.sfx('squeak', { vol: .4 }); }
          if (!this.used) {
            this.used = true; var self = this;
            w.vision(this, function () { self.inside = 6; H.A.sfx('splash', { vol: .6 }); w.discover({ k: 'wonder', id: 'puddleWorld', uid: 'w-puddle' }, true); H.Voice.say('wow', w.hannah); });
          }
          G.wonder(.3);
        }
      };
    },

    // ---------- watering
    waterUnder: function (cloud) {
      var hit = false;
      for (var i = 0; i < this.flowers.length; i++) {
        var f = this.flowers[i];
        if (f.stage === 1 && abs(f.x - cloud.x) < 58 && cloud.y < f.y - 30) {
          if (cloud.rainT <= 0) H.A.sfx('rain');
          cloud.rainT = 1.1; cloud.emote('laugh', 1.2);
          hit = true;
          (function (fl) { G.after(.7, function () { fl.open(); }); fl.stage = 1.5; fl.stage = 1; fl.thirst = -99; })(f);
        } else if (f.stage === 0 && abs(f.x - cloud.x) < 50 && cloud.y < f.y - 30 && cloud.rainT <= 0) {
          cloud.rainT = .9; H.A.sfx('rain'); f.sprout(); hit = true;
        }
      }
      return hit;
    },
    // tap alternative: the cloud floats over to whoever is thirsty and rains
    cloudHelp: function (cloud) {
      var self = this, best = null, bd = 1e9;
      for (var i = 0; i < this.flowers.length; i++) { var f = this.flowers[i]; if (f.stage === 1 && f.thirst >= 0) { var d = abs(f.x - cloud.x); if (d < bd) { bd = d; best = f; } } }
      if (!best) { cloud.rainT = .6; return; }
      G.tween(cloud, { x: best.x, y: Math.min(cloud.y, best.y - best.hgt - 70) }, .9, U.ease.io2, function () { self.waterUnder(cloud); });
    },
    dropEnt: function (e) { if (e.isCloud) { this.waterUnder(e); return true; } return false; },

    flowerOpened: function (f) {
      var self = this, n = 0, h = this.hannah;
      for (var i = 0; i < this.flowers.length; i++) if (this.flowers[i].stage === 2) n++;
      if (!h.busy()) { h.lookAt(f.x, f.y - f.hgt); h.play('amazed'); }
      if (n === 1 || n === 3) H.Voice.say('wow', h);
      if (n >= 4 && !this.danced) { this.danced = true; G.after(1.6, function () { self.gardenDance(); }); }
    },

    // ---------- signature moment: the whole garden dances with Hannah
    gardenDance: function () {
      var self = this, h = this.hannah, W = G.W, Hh = G.H, i;
      this.busy = true; this.partyT = 9;
      h.walkTo(W * .5, Hh * .8, function () { h.play('dance'); h.then('dance'); h.then('cheer'); });
      H.A.sfx('fanfare');
      if (!G.reduced()) this.zoom(1.09, W / 2, Hh * .6, 1.6);
      for (i = 0; i < this.flowers.length; i++) if (this.flowers[i].stage === 2) this.flowers[i].play('party', 8.4);
      for (i = 0; i < 5; i++) { var bf = new H.Butterfly(U.rand(40, W - 40), Hh * .5); bf.area = [W * .2, Hh * .25, W * .8, Hh * .6]; bf.pickTarget(); bf.trail = 8; this.addButterfly(bf); }
      // the flowers sing the Hannah theme together
      var th = [0, 2, 4, 3, 2, 4, 5, 4];
      for (i = 0; i < 16; i++) {
        (function (k) {
          G.after(.5 + k * .5, function () {
            var fl = self.flowers[k % self.flowers.length];
            if (fl.stage === 2) { var hp = fl.headPos(); H.A.tone('cel', 5 + th[k % 8], .45); P.spawn({ type: 'note', x: hp[0], y: hp[1] - 20, vy: -70, vx: U.rand(-20, 20), g: -10, size: 8, color: fl.color, life: 1.3, vr: 0, rot: U.rand(-.4, .4) }); }
            P.burst('petal', U.rand(20, W - 20), -10, 3, { a0: 1.2, a1: 1.9, s0: 40, s1: 110, g: 30, colors: COLORS, z0: 3.5, z1: 6, l0: 2, l1: 3.4, wob: 30 });
          });
        })(i);
      }
      G.after(8.8, function () {
        self.busy = false; self.partyT = 0; self.unzoom(1.4);
        H.Voice.say('happy', h, { force: true });
        self.discover({ k: 'moment', id: 'gardenDance', uid: 'm-garden' + self.visit });
        G.wonder(3);
      });
      G.after(12.5, function () { if (!h.busy() && G.idle > 2.5) self.rest(); });
    },

    tick: function (dt) {
      var i, e;
      if (this.partyT > 0) this.partyT -= dt;
      if (this.rainbowT > 0) this.rainbowT -= dt;
      // mysterious things shimmer softly in purple
      if (Math.random() < dt * 1.6) {
        var ms = [];
        for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; if (e.mystery && !e.used) ms.push(e); }
        if (ms.length) { e = U.pick(ms); P.spawn({ type: 'spark', x: e.x + U.rand(-24, 24), y: e.y - (e.hy || 0) + U.rand(-12, 8), size: U.rand(2.5, 4.5), color: U.pick(['#C9B6FF', '#A789F5', '#fff']), life: .9, g: -14, drag: 2 }); }
      }
    },
    drawBg: function (c) {
      Art.put(c, this.bg, 0, 0, 0, 0);
      if (this.rainbowT > 0) Art.rainbow(c, G.W * .42, this.gy + 34, 150, 34, Math.PI, TAU, Math.min(1, this.rainbowT, (7 - this.rainbowT) * 2) * .7);
    },
    drawFg: function (c) { Art.put(c, this.fg, 0, G.H - 118, 0, 0); },

    tapGround: function (x, y) {
      this.puff(x, y);
      // butterflies hide in the grass
      if (U.chance(.4)) { var bf = new H.Butterfly(x, y - 8); bf.area = this.flutter; bf.pickTarget(); this.addButterfly(bf); H.A.tone('cel', U.randi(8, 12), .3); }
    },
    tapSky: function (x, y) {
      this.sparkle(x, y, 5);
    },
    onListen: function () {
      var any = false;
      for (var i = 0; i < this.spots.length; i++) {
        var s = this.spots[i];
        if (!s.found) { this.answer(s, H.Friend.KINDS[s.kind].sound, i * .5); any = true; }
      }
      if (!any) for (i = 0; i < this.flowers.length; i++) if (this.flowers[i].stage === 2) { (function (f, k) { G.after(k * .2, function () { f.play('sing', 1.2); }); })(this.flowers[i], i); }
    },
    onGlow: function () {
      this.rainbowT = 7;
      this.rainCloud.warm = '#FFD0E8'; this.rainCloud.emote('laugh', 2);
    },
    // drawings here grow into flowers; drawings by the puddle swim away
    strokeMade: function (info, s) {
      var self = this, pd = this.puddle, k = info.kind;
      if (abs(info.cx - pd.x) < 80 && abs(info.cy - pd.y) < 46) {
        var d = H.Doodle.save(info, s.color, 'swim', 'garden');
        var sw = { x: info.cx, y: info.cy, t: 0, r: 0, z: 9000, d: d };
        sw.update = function (dt) { this.t += dt; this.x = U.approach(this.x, pd.x + sin(this.t * 4) * 26, 3, dt); this.y = U.approach(this.y, pd.y, 3, dt); if (this.t > 2.6) { this.dead = true; H.A.sfx('splash', { vol: .6 }); pd.rip.push({ x: pd.x, y: pd.y, t: 0, c: s.color }); P.burst('drop', pd.x, pd.y, 8, { a0: -2.6, a1: -.5, s0: 70, s1: 150, g: 300, colors: ['#BFE9FF', '#fff'], z0: 3, z1: 5 }); } };
        sw.draw = function (c) { var k2 = U.clamp(1 - this.t / 2.8, .25, 1); c.save(); c.translate(this.x, this.y); c.rotate(sin(this.t * 9) * .3); H.Doodle.draw(c, this.d, 0, 0, 46 * k2, { face: this.t > .4 }); c.restore(); };
        this.add(sw);
        H.A.sfx('ripple'); H.Save.secret('puddleSwim'); G.wonder(1);
        return true;
      }
      if (k === 'dot' || k === 'heart' || k === 'arc' || k === 'wave') return false;
      if (k === 'circle' && info.cy < this.gy - 30) return false;
      // a brand new flower, with the child's own marks as its blossom
      var d2 = H.Doodle.save(info, s.color, 'flower', 'garden');
      var fx = U.clamp(info.cx, 30, G.W - 30), fy = U.clamp(Math.max(info.cy + info.box.h / 2 + 20, this.gy + 44), this.gy + 44, G.H * .93);
      var f = new GFlower(this, fx, fy, this.flowers.length, 'daisy', s.color, { stage: 1, doodle: d2, hgt: U.clamp(fy - info.cy, 60, 150), hs: U.clamp(Math.max(info.box.w, info.box.h) / 3, 16, 26), person: U.pick(PERSON), noteShift: U.randi(-3, 3) });
      f.grow.v = .05;
      this.flowers.push(this.add(f));
      H.A.sfx('grow', { pitch: 2 });
      G.after(.5, function () { f.open(); });
      return true;
    },
    hintTarget: function () {
      var i, f;
      for (i = 0; i < this.flowers.length; i++) { f = this.flowers[i]; if (f.stage === 0) return f; }
      for (i = 0; i < this.flowers.length; i++) { f = this.flowers[i]; if (f.stage === 1) return f; }
      for (i = 0; i < this.spots.length; i++) if (!this.spots[i].found) return this.spots[i];
      for (i = 0; i < this.ents.length; i++) if (this.ents[i].mystery && !this.ents[i].used) return this.ents[i];
      return U.pick(this.flowers);
    }
  });
})();
