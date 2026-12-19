/* Hannah — The Little Wonder · World 4: The Musical Ocean.
   Hannah floats inside a rainbow bubble. Everything she touches sings in one pentatonic scale,
   so any tapping, dragging or swimming sounds lovely — and a giant gentle whale is listening. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var PASTEL = ['#FF9EC9', '#FFC978', '#FFE58A', '#9EE6B4', '#8FD8FF', '#B9A2F7', '#FF9F7A'];
  var THEME = [-2, 0, 2, 1];              // the four-note Hannah theme (G–C–E–D) as pentatonic steps
  var MOTIFS = [[5, 7, 9], [9, 7, 5, 7], [5, 6, 7, 9], [7, 9, 10, 9], [4, 7, 5, 9], [9, 8, 7, 5]];

  // ---------------------------------------------------------------- baked little pieces
  function bubbleSprite() {
    return Art.get('oc-bub', 64, 64, function (c) {
      var R = 28, i, n = 28;
      c.translate(32, 32); c.lineCap = 'round';
      var g = c.createRadialGradient(-6, -8, 3, 0, 0, R);
      g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(.7, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(205,240,255,.5)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      for (i = 0; i < n; i++) {       // a soft rainbow running round the rim
        var f = i / n * 7, a = Math.floor(f), col = U.mix(U.rainbow[a % 7], U.rainbow[(a + 1) % 7], f - a);
        c.strokeStyle = U.rgba(U.lighten(col, .22), .8); c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, R - 1.6, i / n * TAU - .5, (i + 1) / n * TAU - .5 + .03); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R * .66, -2.5, -1.75); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(R * .42, R * .46, 3.2, 2, .75, 0, TAU); c.fill();
    }, 2);
  }
  // Hannah's own big bubble, in two layers so she sits inside it
  function hbBack() {
    return Art.get('oc-hb-back', 220, 220, function (c) {
      var R = 100; c.translate(110, 110);
      var g = c.createRadialGradient(-22, -28, 8, 0, 0, R);
      g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.7, 'rgba(238,251,255,.14)'); g.addColorStop(1, 'rgba(196,238,255,.5)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    });
  }
  function hbFront() {
    return Art.get('oc-hb-front', 220, 220, function (c) {
      var R = 100, i, n = 42;
      c.translate(110, 110); c.lineCap = 'round';
      for (i = 0; i < n; i++) {
        var f = i / n * 7, a = Math.floor(f), col = U.mix(U.rainbow[a % 7], U.rainbow[(a + 1) % 7], f - a);
        c.strokeStyle = U.rgba(U.lighten(col, .2), .72); c.lineWidth = 5.5;
        c.beginPath(); c.arc(0, 0, R - 3.2, i / n * TAU - .5, (i + 1) / n * TAU - .5 + .02); c.stroke();
      }
      for (i = 0; i < 5; i++) {       // a rainbow sheen sliding over the lower right
        c.strokeStyle = U.rgba(U.lighten(U.rainbow[(i + 1) % 7], .35), .3); c.lineWidth = 3.4;
        c.beginPath(); c.arc(0, 0, R - 13 - i * 3.5, .3, 1.2); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, R * .8, -2.6, -2.0); c.stroke();
      c.lineWidth = 6.5; c.beginPath(); c.arc(0, 0, R * .8, -1.82, -1.7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(R * .5, R * .58, 9, 5, .75, 0, TAU); c.fill();
    });
  }
  function giantSprite() {
    return Art.get('oc-giant', 380, 232, function (c) {
      c.translate(190, 226); c.scale(2.45, 2.45);
      H.Friend.KINDS.whale.body(c, U.rng(77), '#8DB9F3');
      // a few friendly freckles of light on its back
      c.fillStyle = 'rgba(255,255,255,.5)';
      var r = U.rng(5);
      for (var i = 0; i < 9; i++) { c.beginPath(); c.arc(-30 + r() * 62, -62 + r() * 12, .8 + r() * 1.2, 0, TAU); c.fill(); }
    }, 1);
  }
  function shellSprites(col) {
    var key = 'oc-shell-' + col;
    var lid = Art.get(key + '-l', 72, 44, function (c) {
      var r = U.rng(7 + col.charCodeAt(2)), p = new Path2D(), n = 6, i, a;
      c.translate(36, 40);
      p.moveTo(-31, 0);
      for (i = 0; i < n; i++) {
        var a1 = Math.PI - (i + 1) / n * Math.PI, am = Math.PI - (i + .5) / n * Math.PI;
        p.quadraticCurveTo(cos(am) * 37, -sin(am) * 39, cos(a1) * 31, -sin(a1) * 32);
      }
      p.closePath();
      Art.crayon(c, p, { fill: col, box: [-33, -38, 66, 38], outline: U.darken(col, .32), lw: 2.2, shade: .9, rnd: r, n: 16, ang: 70 });
      c.strokeStyle = U.rgba(U.darken(col, .3), .5); c.lineWidth = 1.5; c.lineCap = 'round';
      for (i = 1; i < n; i++) { a = Math.PI - i / n * Math.PI; c.beginPath(); c.moveTo(cos(a) * 21, -sin(a) * 23); c.lineTo(cos(a) * 30, -sin(a) * 31); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-15, -24, 6, 2.8, -.75, 0, TAU); c.fill();
    }, 1.6);
    var bowl = Art.get(key + '-b', 76, 28, function (c) {
      var r = U.rng(11 + col.charCodeAt(3)), p = new Path2D(), i;
      c.translate(38, 4);
      p.moveTo(-33, 0); p.bezierCurveTo(-30, 23, 30, 23, 33, 0); p.closePath();
      var bc = U.darken(col, .07);
      Art.crayon(c, p, { fill: bc, box: [-33, 0, 66, 18], outline: U.darken(col, .32), lw: 2.2, shade: 1, rnd: r, n: 12, ang: 70 });
      c.strokeStyle = U.rgba(U.darken(col, .3), .45); c.lineWidth = 1.4; c.lineCap = 'round';
      for (i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 10, 3); c.lineTo(i * 8.4, 13 - abs(i) * 1.6); c.stroke(); }
    }, 1.6);
    return { lid: lid, bowl: bowl };
  }

  // ---------------------------------------------------------------- coral painters (for the baked reef)
  function coralBranch(c, x, y, s, col, rnd) {
    var segs = [], i, g;
    (function grow(x0, y0, ang, len, wd, d) {
      var x1 = x0 + cos(ang) * len, y1 = y0 + sin(ang) * len;
      segs.push([x0, y0, x1, y1, wd]);
      if (d <= 0) return;
      var n = d > 1 ? 2 : (rnd() < .6 ? 2 : 1);
      for (var k = 0; k < n; k++) grow(x1, y1, ang + (n === 1 ? (rnd() - .5) * .6 : (k ? .46 : -.46) + (rnd() - .5) * .3), len * (.64 + rnd() * .2), wd * .78, d - 1);
    })(x, y, -Math.PI / 2 + (rnd() - .5) * .2, 22 * s, 9 * s, 3);
    c.save(); c.lineCap = 'round';
    c.strokeStyle = U.darken(col, .3);
    for (i = 0; i < segs.length; i++) { g = segs[i]; c.lineWidth = g[4] + 3; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(g[2], g[3]); c.stroke(); }
    c.strokeStyle = col;
    for (i = 0; i < segs.length; i++) { g = segs[i]; c.lineWidth = g[4]; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(g[2], g[3]); c.stroke(); }
    c.strokeStyle = U.rgba(U.lighten(col, .55), .7);
    for (i = 0; i < segs.length; i++) { g = segs[i]; c.lineWidth = g[4] * .26; c.beginPath(); c.moveTo(g[0] - g[4] * .2, g[1]); c.lineTo(g[2] - g[4] * .2, g[3]); c.stroke(); }
    c.restore();
  }
  function coralTubes(c, x, y, s, col, rnd) {
    for (var i = 0; i < 4; i++) {
      var tx = x + (i - 1.5) * 13 * s + (rnd() - .5) * 3, th = (24 + rnd() * 28) * s, tw = (7.5 + rnd() * 2.5) * s;
      var p = new Path2D();
      p.moveTo(tx - tw * .8, y); p.quadraticCurveTo(tx - tw, y - th * .5, tx - tw, y - th); p.lineTo(tx + tw, y - th); p.quadraticCurveTo(tx + tw, y - th * .5, tx + tw * .8, y); p.closePath();
      Art.crayon(c, p, { fill: i % 2 ? U.lighten(col, .16) : col, box: [tx - tw, y - th, tw * 2, th], outline: U.darken(col, .3), lw: 2, shade: .9, rnd: rnd, n: 8, ang: 85 });
      c.fillStyle = U.darken(col, .42); c.strokeStyle = U.lighten(col, .3); c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(tx, y - th, tw, tw * .38, 0, 0, TAU); c.fill(); c.stroke();
    }
  }
  function coralFan(c, x, y, s, col, rnd) {
    var R = 36 * s, n = 6, i, a, p = new Path2D(), a0 = Math.PI * 1.1, a1 = Math.PI * 1.9;
    p.moveTo(x, y); p.lineTo(x + cos(a0) * R, y + sin(a0) * R);
    for (i = 0; i < n; i++) {
      var am = a0 + (i + .5) / n * (a1 - a0), ae = a0 + (i + 1) / n * (a1 - a0);
      p.quadraticCurveTo(x + cos(am) * R * 1.2, y + sin(am) * R * 1.2, x + cos(ae) * R, y + sin(ae) * R);
    }
    p.closePath();
    Art.crayon(c, p, { fill: col, box: [x - R * 1.1, y - R * 1.2, R * 2.2, R * 1.2], outline: U.darken(col, .3), lw: 2.1, shade: .8, rnd: rnd, n: 16, ang: 80 });
    c.save(); c.strokeStyle = U.rgba(U.darken(col, .3), .5); c.lineWidth = 1.5; c.lineCap = 'round';
    for (i = 0; i < n; i++) { a = a0 + (i + .5) / n * (a1 - a0); c.beginPath(); c.moveTo(x + cos(a) * R * .12, y + sin(a) * R * .12); c.lineTo(x + cos(a) * R * .98, y + sin(a) * R * .98); c.stroke(); }
    c.restore();
  }
  function coralBrain(c, x, y, s, col, rnd) {
    var p = new Path2D(), i, xx;
    p.moveTo(x - 26 * s, y); p.bezierCurveTo(x - 29 * s, y - 36 * s, x + 29 * s, y - 36 * s, x + 26 * s, y); p.closePath();
    Art.crayon(c, p, { fill: col, box: [x - 27 * s, y - 28 * s, 54 * s, 28 * s], outline: U.darken(col, .3), lw: 2.2, shade: 1, rnd: rnd, n: 16 });
    c.save(); c.clip(p); c.strokeStyle = U.rgba(U.darken(col, .3), .45); c.lineWidth = 1.7; c.lineCap = 'round';
    for (i = 0; i < 5; i++) {
      var yy = y - 5 * s - i * 5.2 * s;
      c.beginPath();
      for (xx = -26; xx <= 26; xx += 4) c.lineTo(x + xx * s, yy + sin(xx * .62 + i * 1.7) * 2.2 * s);
      c.stroke();
    }
    c.restore();
  }
  // one swaying strand of seaweed (drawn live)
  function weed(c, x, y, h, col, t, ph, lw) {
    var s1 = sin(t * 1.05 + ph) * h * .15, s2 = sin(t * 1.05 + ph + 1.2) * h * .3;
    c.beginPath(); c.moveTo(x, y);
    c.bezierCurveTo(x + s1 * .6, y - h * .35, x - s1, y - h * .65, x + s2, y - h);
    c.strokeStyle = col; c.lineWidth = lw; c.stroke();
  }

  // ---------------------------------------------------------------- rising bubbles (pop = a note)
  function Bub(w, x, y, rad) {
    this.w = w; this.x = x; this.y = y; this.rad = rad; this.r = Math.max(38, rad + 16); this.hy = 0;
    this.t = U.rand(9); this.vy = -U.rand(20, 36); this.ph = U.rand(TAU); this.z = 7000; this.k = 0; this.wig = 0;
    this.sq = { v: 0, vel: 0 }; this.isBub = true;
  }
  Bub.prototype.update = function (dt, w) {
    this.t += dt; this.k = Math.min(1, this.k + dt * 3);
    U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
    this.y += this.vy * dt; this.x += sin(this.t * 1.3 + this.ph) * 12 * dt;
    if (this.y < w.top - 70) { this.dead = true; return; }
    // Hannah's own bubble gently bumps them into music as she swims
    if (w.hSpeed > 60 && !w.busy && this.k >= 1 && U.dist(this.x, this.y, w.bx, w.by) < w.bR + this.rad * .4) this.burst(w, true);
  };
  Bub.prototype.draw = function (c) {
    var spr = bubbleSprite(), k = this.rad / 28 * U.ease.outBack(this.k) * (1 + this.sq.v * .2), wob = sin(this.t * 3.1 + this.ph) * .05;
    if (this.wig > 0) k *= 1 + sin(this.t * 14) * .09;
    c.save(); c.translate(this.x, this.y); c.scale(k * (1 + wob), k * (1 - wob));
    c.drawImage(spr.c, -32, -32, 64, 64);
    c.restore();
  };
  Bub.prototype.tap = function (x, y, w) { this.burst(w); };
  Bub.prototype.strum = function (w) { this.burst(w); };
  Bub.prototype.burst = function (w, soft) {
    if (this.dead) return;
    this.dead = true; w.popped++;
    var i = w.pitchAt(this.y);
    w.play('cel', i, soft ? .34 : .5);
    H.A.sfx('pop', { vol: soft ? .22 : .42 });
    P.ring(this.x, this.y, '#FFFFFF', this.rad * 1.9, .5, 2.4);
    P.burst('bubble', this.x, this.y, 5, { s0: 30, s1: 95, g: -50, colors: ['#F2FBFF', '#D5F3FF'], z0: 2, z1: 4.6, l0: .45, l1: .9 });
    P.spawn({ type: 'note', x: this.x, y: this.y - 6, vx: U.rand(-16, 16), vy: -58, g: -8, size: 8, color: U.rainbow[((i % 7) + 7) % 7], life: 1.2, vr: 0, rot: U.rand(-.4, .4) });
    G.wonder(.25);
  };

  // ---------------------------------------------------------------- big musical bubbles that carry a little song
  function NoteBub(w, x, y, color, motif) {
    this.w = w; this.x = x; this.y = y; this.color = color; this.motif = motif;
    this.rad = 27; this.r = 42; this.hy = 0; this.holdDy = 0; this.z = 8600; this.drag = true; this.free = true;
    this.t = U.rand(9); this.ph = U.rand(TAU); this.sq = { v: 0, vel: 4 }; this.k = 0; this.wig = 0; this.go = null; this.isNoteBub = true;
  }
  NoteBub.prototype.update = function (dt, w) {
    this.t += dt; this.k = Math.min(1, this.k + dt * 2.5);
    U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
    if (this.go) {                    // floating over to teach a sea-flower its song
      var hp = this.go.headPos();
      this.x = U.approach(this.x, hp[0], 9, dt); this.y = U.approach(this.y, hp[1], 9, dt);
      if (U.dist(this.x, this.y, hp[0], hp[1]) < 7) {
        this.dead = true;
        P.ring(hp[0], hp[1], this.color, 60, .6, 3);
        P.burst('bubble', hp[0], hp[1], 7, { s0: 30, s1: 100, g: -40, colors: ['#F2FBFF', U.lighten(this.color, .4)], z0: 2, z1: 5, l0: .5, l1: 1 });
        this.go.learn(w, this.motif, this.color);
        w.noteBubT = 3.5;
      }
      return;
    }
    if (this.held) return;
    this.x += sin(this.t * .42 + this.ph) * 9 * dt; this.y += cos(this.t * .6 + this.ph) * 7 * dt;
    this.x = U.clamp(this.x, 40, G.W - 40); this.y = U.clamp(this.y, w.top + 20, w.sandY - 84);
  };
  NoteBub.prototype.draw = function (c, w) {
    var spr = bubbleSprite(), k = this.rad / 28 * U.ease.outBack(this.k) * (this.held ? 1.12 : 1), q = this.sq.v;
    var sel = w.selBub === this && G.t - w.selT < 6;
    if (this.wig > 0) k *= 1 + sin(this.t * 14) * .06;
    c.save(); c.translate(this.x, this.y + sin(this.t * 1.5) * 2);
    Art.putGlow(c, this.color, 0, 0, this.rad * (sel ? 2 + sin(this.t * 6) * .2 : 1.6), sel ? .7 : .45, false);
    c.scale(k * (1 + q * .16), k * (1 - q * .16));
    c.fillStyle = U.rgba(U.lighten(this.color, .55), .5); c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
    c.save(); c.translate(1, 1); c.rotate(sin(this.t * 2) * .12); H.shape(c, 'note', 13, U.darken(this.color, .22), 0); c.restore();
    c.drawImage(spr.c, -32, -32, 64, 64);
    c.restore();
  };
  NoteBub.prototype.tap = function (x, y, w) {
    this.sq.vel += 5;
    w.playMotif(this.motif, 'cel', this.x, this.y - 20, this.color);
    w.selBub = this; w.selT = G.t;      // tap alternative to dragging: touch a sea-flower next
    G.wonder(.3);
  };
  NoteBub.prototype.onDrop = function (w) {
    var f = w.flowerNear(this.x, this.y, 74);
    if (f) this.teach(w, f);
    return true;
  };
  NoteBub.prototype.teach = function (w, f) { this.go = f; this.drag = false; this.sq.vel += 3; };

  // ---------------------------------------------------------------- jellyfish: soft percussion
  function makeJelly(w, x, y, col, idx) {
    var j = new H.Friend('jelly', x, y, { s: 1.18, col: col, bob: 5, shadow: false, r: 31 });
    var up = H.Friend.prototype.update, dr = H.Friend.prototype.draw;
    j.hy = 20; j.z = -200; j.idx = idx; j.glow = 0; j.bx = x; j.by = y; j.ph = U.rand(TAU); j.color = col; j.glowable = true;
    j.update = function (dt) {
      up.call(this, dt);
      this.glow = Math.max(0, this.glow - dt * 1.5);
      this.x = this.bx + sin(this.t * .33 + this.ph) * 24; this.y = this.by + cos(this.t * .5 + this.ph) * 9;
    };
    j.draw = function (c) {
      var s = this.s, by = sin(this.t * 1.6) * this.bob, i, t = this.t, pulse = 1 + this.glow * .25;
      Art.putGlow(c, this.color, this.x, this.y - 22 * s + by, 46 * pulse, .3 + this.glow * .5, false);
      c.save(); c.translate(this.x, this.y + by); c.scale(s, s);
      c.strokeStyle = U.rgba(U.lighten(this.color, .12), .9); c.lineWidth = 2.6; c.lineCap = 'round';
      for (i = 0; i < 4; i++) {
        var tx = -13.5 + i * 9, len = 15 + (i % 2) * 6 + this.glow * 5;
        c.beginPath(); c.moveTo(tx, -9); c.quadraticCurveTo(tx + sin(t * 2.6 + i) * 5, len * .4 - 6, tx + sin(t * 2.6 + i + 1.3) * 4.5, len); c.stroke();
      }
      c.restore();
      dr.call(this, c);
    };
    j.boop = function (w, soft) {
      this.glow = 1; this.bounce(1.5); this.emote('laugh', .9); this.used = true; w.watch(this);
      w.play('mar', this.idx, soft ? .4 : .6);
      H.A.blip({ f0: 200 - this.idx * 9, f1: 92, dur: .14, vol: soft ? .08 : .15 });
      P.ring(this.x, this.y - 22, this.color, 54, .6, 3);
      P.burst('dot', this.x, this.y - 6, 4, { a0: .2, a1: 2.9, s0: 30, s1: 70, g: 30, colors: [U.lighten(this.color, .4), '#fff'], z0: 2, z1: 3.5, l0: .4, l1: .8 });
      w.meet('jelly'); G.wonder(.3);
    };
    j.tap = function (x, y, w) { this.boop(w); };
    j.strum = function (w) { this.boop(w, true); };
    j.onGlow = function () { this.glow = 1.6; this.bounce(1); this.emote('laugh', 2); };
    return j;
  }

  // ---------------------------------------------------------------- the little whale choir
  function makeWhale(w, x, y, s, col, idx, flip) {
    var wh = new H.Friend('whale', x, y, { s: s, col: col, shadow: false, bob: 4, r: 40 / s });
    var up = H.Friend.prototype.update, dr = H.Friend.prototype.draw;
    wh.hy = 37 * s; wh.z = -300; wh.flip = flip; wh.idx = idx; wh.singT = 0; wh.ringT = 0; wh.bx = x; wh.by = y; wh.ph = U.rand(TAU);
    wh.color = col; wh.used = false; wh.glowable = true;
    wh.mouth = function () { return [this.x - this.flip * 56 * this.s, this.y - 19 * this.s + sin(this.t * 1.6) * this.bob]; };
    wh.update = function (dt) {
      up.call(this, dt);
      this.x = this.bx + sin(this.t * .3 + this.ph) * 9; this.y = this.by + cos(this.t * .24 + this.ph) * 6;
      if (this.singT > 0) {
        this.singT -= dt; this.ringT -= dt;
        if (this.ringT <= 0) {
          var m = this.mouth();
          this.ringT = .3;
          P.ring(m[0] - this.flip * 8, m[1], '#FFFFFF', 44, .8, 2.4);
          P.spawn({ type: 'note', x: m[0] - this.flip * 10, y: m[1] - 4, vx: -this.flip * U.rand(30, 60), vy: U.rand(-50, -20), g: -6, size: 8, color: U.lighten(this.color, .5), life: 1.2, vr: 0, rot: U.rand(-.4, .4) });
        }
      }
    };
    wh.draw = function (c) {
      dr.call(this, c);
      if (this.singT > 0) {         // a round singing mouth
        var m = this.mouth(), o = Math.min(1, this.singT * 3, (1.5 - this.singT) * 6 + .3);
        c.save(); c.fillStyle = '#B0456A'; c.strokeStyle = C.ink; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(m[0] + this.flip * 3 * this.s, m[1], 7.5 * this.s, 5.2 * this.s * o, 0, 0, TAU); c.fill(); c.stroke();
        c.restore();
      }
    };
    wh.sing = function (w, i, soft) {
      this.singT = 1.5; this.ringT = 0; this.bounce(1.2); this.used = true; w.watch(this);
      w.play('whale', i === undefined ? this.idx : i, soft ? .32 : .56, 1.6);
      P.burst('bubble', this.x - this.flip * 18 * this.s, this.y - 68 * this.s, 5, { a0: -2.1, a1: -1.05, s0: 50, s1: 120, g: -20, colors: ['#F2FBFF'], z0: 2, z1: 4.5, l0: .6, l1: 1.1 });
      G.wonder(.35);
    };
    wh.tap = function (x, y, w) { this.sing(w); };
    wh.strum = function (w) { this.sing(w); };
    wh.onGlow = function (w) { this.sing(w, this.idx, true); };
    return wh;
  }

  // ---------------------------------------------------------------- colourful fish: drag one and it draws a melody
  function makeFish(w, i, col, inst, f) {
    var fs = new H.Friend('fish', G.W * .5, w.top + w.span * f, { s: 1.25, col: col, shadow: false, r: 30 });
    var up = H.Friend.prototype.update, dr = H.Friend.prototype.draw;
    fs.hy = 18; fs.holdDy = 18; fs.z0 = 1000 + i; fs.z = fs.z0; fs.drag = true; fs.free = true;
    fs.cx = G.W * .5; fs.by = fs.y; fs.amp = U.rand(100, 135); fs.spd = U.rand(.28, .46) * (i % 2 ? 1 : -1); fs.ph = U.rand(TAU);
    fs.inst = inst; fs.color = col; fs.trail = []; fs.lastIdx = null; fs.lastT = 0; fs.lastX = 0; fs.loop = null; fs.glowable = true;
    fs.x = fs.cx + sin(fs.t * fs.spd + fs.ph) * fs.amp;
    fs.update = function (dt, w) {
      up.call(this, dt);
      var px = this.x, tr = this.trail;
      if (this.held) {
        this.z = 8700;
        var cy = this.y - this.hy, idx = w.pitchAt(cy);
        if ((idx !== this.lastIdx && G.t - this.lastT > .09) || abs(this.x - this.lastX) > 58) {
          this.lastIdx = idx; this.lastT = G.t; this.lastX = this.x;
          w.play(this.inst, idx, .44);
          P.spawn({ type: 'note', x: this.x, y: cy - 16, vx: U.rand(-14, 14), vy: -46, g: -6, size: 7.5, color: this.color, life: 1.1, vr: 0, rot: U.rand(-.4, .4) });
        }
        var lp = tr[tr.length - 1];
        if (!lp || U.dist(lp[0], lp[1], this.x, cy) > 5) tr.push([this.x, cy, G.t]);
        if (Math.random() < dt * 9) P.spawn({ type: 'bubble', x: this.x + U.rand(-8, 8), y: cy + U.rand(-6, 6), vy: -26, g: -30, size: U.rand(2, 4), color: '#F2FBFF', life: U.rand(.6, 1.1), vr: 0, rot: 0 });
      } else {
        this.z = this.z0;
        var tx = this.cx + sin(this.t * this.spd + this.ph) * this.amp, ty = this.by + sin(this.t * 1.3 + this.ph) * 7;
        if (this.loop) {            // a happy little loop-the-loop
          this.loop.t += dt;
          var a = this.loop.t / 1.25 * TAU;
          tx += sin(a) * 26 * this.loop.d; ty -= (1 - cos(a)) * 22;
          if (this.loop.t >= 1.25) this.loop = null;
        }
        this.x = U.approach(this.x, tx, 7, dt); this.y = U.approach(this.y, ty, 7, dt);
      }
      var vx = this.x - px;
      if (abs(vx) > .12) this.flip = vx < 0 ? 1 : -1;
      while (tr.length && G.t - tr[0][2] > 1.6) tr.shift();
    };
    fs.draw = function (c) {
      if (this.trail.length > 2) Art.ribbon(c, this.trail, 11, .62);
      dr.call(this, c);
    };
    fs.onPick = function (w) { this.lastIdx = null; this.lastX = this.x; w.meet('fish'); this.used = true; };
    fs.onDrop = function (w) {
      this.cx = U.clamp(this.x - sin(this.t * this.spd + this.ph) * this.amp, G.W * .5 - 50, G.W * .5 + 50);
      this.by = U.clamp(this.y, w.top + 40, w.sandY - 40);
      this.bounce(1);
      return true;
    };
    fs.swirl = function (w, quiet) {
      if (this.loop || this.held) return;
      this.loop = { t: 0, d: this.flip > 0 ? -1 : 1 }; this.bounce(1); this.used = true;
      if (quiet) return;
      var self = this, i0 = w.pitchAt(this.y - this.hy), st = [0, 1, 2, 4];
      for (var k = 0; k < 4; k++) {
        (function (k) {
          G.after(k * .19, function () {
            w.play(self.inst, i0 + st[k], .42);
            P.spawn({ type: 'note', x: self.x, y: self.y - 34, vx: U.rand(-14, 14), vy: -46, g: -6, size: 7.5, color: self.color, life: 1.1, vr: 0, rot: U.rand(-.4, .4) });
          });
        })(k);
      }
      w.meet('fish'); G.wonder(.4);
    };
    fs.tap = function (x, y, w) { this.swirl(w); };
    fs.onGlow = function (w) { this.swirl(w, true); };
    return fs;
  }

  // ---------------------------------------------------------------- musical seashells (and the big bubble clam)
  function Shell(w, x, y, i, col, k) {
    this.w = w; this.x = x; this.y = y; this.i = i; this.col = col; this.color = col; this.k = k || 1;
    this.r = 38 * Math.max(1, this.k * .85); this.hy = 22 * this.k; this.z = y; this.open = { v: 0, vel: 0 }; this.openT = 0; this.ajar = 0;
    this.t = U.rand(9); this.wig = 0; this.sq = { v: 0, vel: 0 }; this.blinkT = U.rand(2, 5); this.blink = 0; this.used = false;
    this.flip = i % 2 ? -1 : 1; this.glowable = true;
  }
  var SP = Shell.prototype;
  SP.update = function (dt) {
    var sdt = Math.min(dt, 1 / 30);
    this.t += dt;
    if (this.openT > 0) this.openT -= dt;
    U.spring(this.open, this.openT > 0 ? 1 : this.ajar, 130, 10, sdt);
    U.spring(this.sq, 0, 170, 8, sdt);
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 5); } if (this.blink > 0) this.blink -= dt;
    if (this.isClam && Math.random() < dt * 2.4) P.spawn({ type: 'bubble', x: this.x + U.rand(-4, 14), y: this.y - 26 * this.k, vx: U.rand(-6, 6), vy: -34, g: -26, size: U.rand(2, 4.2), color: '#F2FBFF', life: U.rand(.9, 1.5), vr: 0, rot: 0 });
  };
  SP.pearl = function () { return [this.x + this.flip * 6 * this.k, this.y - 22 * this.k]; };
  SP.draw = function (c) {
    var sp = shellSprites(this.col), k = this.k, o = U.clamp(this.open.v, -.04, 1.12), q = this.sq.v;
    var wob = this.wig > 0 ? sin(this.t * 24) * .06 * Math.min(1, this.wig) : 0;
    c.save();
    c.fillStyle = 'rgba(120,90,60,.16)'; c.beginPath(); c.ellipse(this.x, this.y - 1, 30 * k, 5 * k, 0, 0, TAU); c.fill();
    c.translate(this.x, this.y); c.rotate(wob); c.scale(k * this.flip * (1 + q * .1), k * (1 - q * .1));
    c.translate(0, -17);
    c.save(); c.translate(-29, 0); c.rotate(-o * .9); c.translate(29, 0);     // the lid, hinged at the back
    c.drawImage(sp.lid.c, -36, -40, 72, 44);
    Art.face(c, 3, -15, .82, { mood: o > .4 ? 'o' : 'smile', blink: this.blink > 0 ? 1 : 0 });
    c.restore();
    if (o > .05) {
      c.globalAlpha = U.clamp(o * 2.4, 0, 1);
      c.fillStyle = '#FFE6F0'; c.strokeStyle = U.darken(this.col, .25); c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(1, 1, 29, 7, 0, 0, TAU); c.fill(); c.stroke();
      Art.putGlow(c, '#FFFFFF', 6, -5, 19, .75, false);
      c.fillStyle = '#FFFFFF'; c.strokeStyle = '#E7C9DA'; c.lineWidth = 1.3; c.beginPath(); c.arc(6, -5, 7.5, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,182,217,.5)'; c.beginPath(); c.arc(8, -3, 4.2, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(3.6, -7.4, 2.2, 0, TAU); c.fill();
      c.globalAlpha = 1;
    }
    c.drawImage(sp.bowl.c, -38, -4, 76, 28);
    c.restore();
  };
  SP.pop = function (sec) { this.openT = sec || .85; this.sq.vel += 3; };
  SP.ring = function (w, soft) {
    var p = this.pearl();
    this.pop(); this.used = true; w.watch(this);
    w.play('box', 5 + this.i, soft ? .42 : .6);
    P.burst('spark', p[0], p[1], 5, { s0: 30, s1: 90, g: -10, colors: ['#FFFFFF', '#FFE9A8', U.lighten(this.col, .4)], z0: 2.5, z1: 5, l0: .4, l1: .9 });
    P.spawn({ type: 'note', x: p[0], y: p[1] - 14, vx: U.rand(-14, 14), vy: -56, g: -6, size: 8.5, color: U.darken(this.col, .1), life: 1.2, vr: 0, rot: U.rand(-.4, .4) });
    G.wonder(.3);
  };
  SP.tap = function (x, y, w) {
    if (this.isClam) { this.pop(.7); this.used = true; w.launch(this.x + 4, this.y - 40 * this.k); return; }
    this.ring(w);
  };
  SP.strum = function (w) { if (this.isClam) this.tap(0, 0, w); else this.ring(w, true); };
  SP.onGlow = function () { this.pop(1.6); };

  // ---------------------------------------------------------------- sea-flowers that can learn a song
  function SeaFlower(w, x, y, i, kind, col) {
    this.w = w; this.x = x; this.y = y; this.i = i; this.kind = kind; this.color = col;
    this.hgt = 50 + (i % 2) * 12; this.hs = 15; this.r = 38; this.hy = this.hgt; this.z = y - 2;
    this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.wig = 0; this.idx = 4 + i * 2; this.song = null; this.songCol = null; this.singT = 0;
    this.blinkT = U.rand(2, 5); this.blink = 0; this.glowable = true; this.used = false;
  }
  var FP = SeaFlower.prototype;
  FP.headPos = function () {
    var sway = sin(this.t * 1.2 + this.i * 2) * .13 + this.sq.v * .25 + (this.wig > 0 ? sin(this.t * 22) * .06 : 0);
    return [this.x + sin(sway) * this.hgt, this.y - cos(sway) * this.hgt, sway];
  };
  FP.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30));
    if (this.singT > 0) this.singT -= dt;
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = .12; this.blinkT = U.rand(2, 5); } if (this.blink > 0) this.blink -= dt;
  };
  FP.draw = function (c) {
    var hp = this.headPos(), self = this, s = this.hs, t = this.t, k;
    c.save(); c.lineCap = 'round';
    c.strokeStyle = '#2F9C8C'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(this.x, this.y); c.quadraticCurveTo(this.x, this.y - this.hgt * .55, hp[0], hp[1]); c.stroke();
    c.strokeStyle = '#6FD9BC'; c.lineWidth = 4.2; c.stroke();
    for (k = -1; k <= 1; k += 2) {      // two little fronds
      c.save(); c.translate(this.x + (hp[0] - this.x) * .2, this.y - this.hgt * .32); c.rotate(k * (.9 + sin(t * 1.6 + k) * .12) - Math.PI / 2);
      c.fillStyle = '#6FD9BC'; c.strokeStyle = '#2F9C8C'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(11, -7, 22, 0); c.quadraticCurveTo(11, 6, 0, 0); c.fill(); c.stroke();
      c.restore();
    }
    var spr = Art.get('oc-fl-' + this.kind + this.color, 64, 64, function (cc) { cc.translate(32, 32); Art.flowerHead(cc, self.kind, 15, self.color, { rnd: U.rng(self.i * 5 + 2), center: '#FFF1B8' }); }, 1.5);
    var pulse = this.singT > 0 ? 1 + sin(t * 15) * .06 : 1;
    c.translate(hp[0], hp[1]); c.rotate(hp[2] * 1.3); c.scale(pulse, pulse);
    c.drawImage(spr.c, -32, -32, 64, 64);
    Art.face(c, 0, 0, s / 14.5, { mood: this.singT > 0 ? 'o' : this.sq.v > .06 ? 'laugh' : 'smile', blink: this.blink > 0 ? 1 : 0 });
    if (this.song) {                 // a tiny badge: this flower knows a song
      c.translate(19, -21 + sin(t * 2.4) * 2);
      c.fillStyle = '#FFFFFF'; c.strokeStyle = this.songCol; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10.5, 0, TAU); c.fill(); c.stroke();
      H.shape(c, 'note', 6.5, U.darken(this.songCol, .2), 0);
    }
    c.restore();
  };
  FP.sing = function (w, soft) {
    var hp = this.headPos();
    this.sq.vel += 4; this.used = true; w.watch(this);
    if (this.song) { this.singT = this.song.length * .24 + .35; w.playMotif(this.song, 'cel', hp[0], hp[1] - 22, this.songCol, soft); }
    else {
      w.play('pizz', this.idx, soft ? .4 : .58);
      P.spawn({ type: 'note', x: hp[0], y: hp[1] - 22, vx: U.rand(-14, 14), vy: -56, g: -6, size: 8, color: this.color, life: 1.2, vr: 0, rot: U.rand(-.4, .4) });
    }
    P.burst('bubble', hp[0], hp[1], 3, { a0: -2.4, a1: -.7, s0: 30, s1: 80, g: -30, colors: ['#F2FBFF'], z0: 2, z1: 4, l0: .5, l1: 1 });
    G.wonder(.3);
  };
  FP.tap = function (x, y, w) {
    var b = w.selBub;
    if (b && !b.dead && !b.go && G.t - w.selT < 6) { w.selBub = null; this.sq.vel += 4; b.teach(w, this); return; }
    this.sing(w);
  };
  FP.strum = function (w) { this.sing(w, true); };
  FP.onGlow = function () { this.sq.vel += 4; };
  FP.learn = function (w, motif, col) {
    var self = this, hp = this.headPos(), h = w.hannah;
    this.song = motif.slice(); this.songCol = col; this.sq.vel += 6;
    H.A.sfx('sparkle', { pitch: 2 });
    P.burst(['spark', 'note'], hp[0], hp[1], 10, { s0: 40, s1: 130, g: -20, colors: [col, '#FFFFFF', '#FFE9A8'], z0: 3, z1: 7, l0: .6, l1: 1.2 });
    H.Save.secret('bubbleSong'); G.wonder(1.5);
    G.after(.45, function () { self.sing(w); });
    h.lookAt(hp[0], hp[1]);
    if (!h.busy()) h.play('clap');
    H.Voice.say(U.pick(['wow', 'idea']), h);
  };

  // ---------------------------------------------------------------- the starfish conductor
  function StarFish(w, x, y) {
    this.w = w; this.x = x; this.y = y; this.r = 42; this.hy = 40; this.z = y; this.t = U.rand(9);
    this.sq = { v: 0, vel: 0 }; this.wig = 0; this.wave = 0; this.used = false; this.color = '#FFA07A'; this.glowable = true;
  }
  StarFish.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 160, 8, Math.min(dt, 1 / 30)); if (this.wave > 0) this.wave -= dt; };
  StarFish.prototype.draw = function (c) {
    var rock = Art.get('oc-star-rock', 84, 44, function (cc) { Art.rock(cc, 42, 42, 74, 36, '#B9AEEA', U.rng(9)); });
    var star = Art.get('oc-star', 64, 64, function (cc) {
      var r = U.rng(3);
      Art.star(cc, 32, 33, 26, '#FFA07A', { outline: '#DC6C48', lw: 2.4, inner: .56 });
      cc.fillStyle = 'rgba(255,255,255,.55)';
      for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + i / 5 * TAU; cc.beginPath(); cc.arc(32 + cos(a) * 17, 33 + sin(a) * 17, 1.7, 0, TAU); cc.fill(); cc.beginPath(); cc.arc(32 + cos(a) * 11 + (r() - .5) * 2, 33 + sin(a) * 11, 1.2, 0, TAU); cc.fill(); }
    }, 1.6);
    var q = this.sq.v, t = this.t, wv = this.wave > 0 ? Math.min(1, this.wave) : 0;
    var wob = this.wig > 0 ? sin(t * 24) * .07 * Math.min(1, this.wig) : 0;
    Art.put(c, rock, this.x, this.y + 4, .5, 1);
    c.save();
    c.translate(this.x, this.y - 44 + sin(t * 1.6) * 1.2); c.rotate(wob + sin(t * 1.1) * .05 + wv * sin(t * 7) * .1); c.scale(1 + q * .14, 1 - q * .14);
    c.drawImage(star.c, -32, -33, 64, 64);
    Art.face(c, 0, 1, .92, { mood: wv > 0 ? 'laugh' : 'smile', blink: (t % 3.7) < .12 ? 1 : 0 });
    // the baton
    c.translate(22, -7); c.rotate(-.5 + wv * sin(t * 7) * .75);
    c.strokeStyle = '#8A5C36'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(15, -16); c.stroke();
    c.translate(15, -16); H.shape(c, 'spark', 4.5 + wv * 1.5, '#FFE58A', t * 2);
    c.restore();
  };
  StarFish.prototype.tap = function (x, y, w) { this.sq.vel += 5; this.used = true; w.choir(this); };
  StarFish.prototype.onGlow = function () { this.sq.vel += 4; };

  // ---------------------------------------------------------------- bubble rockets (underwater fireworks)
  function Rocket(w, x, y, ty, pat) {
    this.x = x; this.y = y; this.x0 = x; this.ty = ty; this.pat = pat; this.t = 0; this.r = 0; this.z = 7500; this.col = U.pick(PASTEL);
  }
  Rocket.prototype.update = function (dt, w) {
    this.t += dt;
    this.y -= (150 + (this.y - this.ty) * 2.4) * dt;
    this.x = this.x0 + sin(this.t * 11) * 6;
    if (Math.random() < dt * 24) P.spawn({ type: 'bubble', x: this.x + U.rand(-5, 5), y: this.y + 12, vy: 30, g: -40, size: U.rand(2, 4), color: '#F2FBFF', life: .7, vr: 0, rot: 0 });
    if (this.y <= this.ty + 5 || this.t > 2.6) { this.dead = true; w.rockets--; w.boom(this.x, this.y, this.pat, this.col); }
  };
  Rocket.prototype.draw = function (c) {
    var spr = bubbleSprite();
    Art.putGlow(c, this.col, this.x, this.y, 24, .7, false);
    c.drawImage(spr.c, this.x - 13, this.y - 13, 26, 26);
  };

  // ================================================================ the world
  H.defineWorld('ocean', {
    flyMode: true, canDraw: false, hannaScale: .46, hello: 'wow', customArrival: true, noStepFlowers: true,
    flyK: 7, flyD: 4.6, flyMax: 430,

    build: function (opts) {
      var W = G.W, Hh = G.H, self = this, rnd = this.rnd, h = this.hannah, i;
      var top = this.top = 104 + G.safe.t, sandY = this.sandY = Hh * .885, span = this.span = sandY - top;
      this.bR = 150 * h.s; this.bx = W / 2; this.by = top + span * .4; this.hSpeed = 0;
      this.flyBounds = [this.bR - 12, G.safe.t + 60 + this.bR * .9 + 10 * h.s, W - this.bR + 12, Hh - this.bR * .7 + 82 * h.s];
      this.notes = 0; this.concertNeed = 14; this.popped = 0; this.bubT = 0; this.bioT = 0; this.giant = null; this.concert = null; this.concertTok = null;
      this.selBub = null; this.selT = -9; this.noteBubT = 0; this.rockets = 0; this.choirT = 0; this.swipe = null; this.met = {}; this.fireN = 0;
      H.A.quiet(1, .3);

      this.bg = Art.get('ocean-bg-' + Math.round(Hh), W, Hh, function (c) {
        var r = U.rng(41), k, x;
        Art.wash(c, 0, 0, W, Hh, [[0, '#D2F9EE'], [.2, '#9AE8EA'], [.5, '#6DCDEE'], [.8, '#63ABEA'], [1, '#7096E3']], { rnd: r, blobs: 26 });
        Art.putGlow(c, '#FFFDE4', W * .5, -40, 300, .85, false);
        for (k = 0; k < 6; k++) {         // sunbeams reaching down through the water
          x = -70 + k * 84 + r() * 30;
          var wd = 24 + r() * 36, lg = c.createLinearGradient(0, 0, 0, Hh * .82);
          lg.addColorStop(0, 'rgba(255,255,255,' + (.15 + r() * .1) + ')'); lg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = lg; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + wd, 0); c.lineTo(x + wd + 150, Hh * .82); c.lineTo(x + 96, Hh * .82); c.closePath(); c.fill();
        }
        // far reef, pale and misty
        var f1 = Art.hillFn(Hh * .755, 56, 23, W), f2 = Art.hillFn(Hh * .82, 34, 31, W);
        c.globalAlpha = .5;
        coralBranch(c, 118, f1(118) + 6, 1.1, '#9CC9F5', r); coralBranch(c, 252, f1(252) + 6, .9, '#A9C0F6', r); coralFan(c, 322, f1(322) + 6, .8, '#9FC4F4', r);
        c.globalAlpha = 1;
        Art.hills(c, W, f1, Hh, '#86C2F0', '#7FB2EC', { rnd: r, hatch: false, line: '#B4E0F9', lineA: .5 });
        c.globalAlpha = .8;
        coralFan(c, 196, f2(196) + 5, .82, '#C3B2FB', r); coralBranch(c, 150, f2(150) + 5, .8, '#8FE0D2', r); coralTubes(c, 242, f2(242) + 6, .7, '#FFB7D5', r);
        c.globalAlpha = 1;
        Art.hills(c, W, f2, Hh, '#8FA9EE', '#8A9DE6', { rnd: r, n: 40, hatchColor: '#7C8AD8', line: '#B3C6F7', lineA: .5 });
        // the colourful reef on both sides
        coralTubes(c, 30, sandY + 2, 1.15, '#FF9EC9', r); coralFan(c, 86, sandY + 2, 1, '#FFB36B', r);
        coralBranch(c, 6, sandY + 4, 1.5, '#B9A2F7', r);
        coralBranch(c, 364, sandY + 2, 1.45, '#FF8FB0', r); coralTubes(c, 310, sandY + 2, .95, '#B9A2F7', r); coralFan(c, 384, sandY + 2, .9, '#8FE0D2', r);
        // soft sand
        var sf = Art.hillFn(sandY, 10, 12, W);
        Art.hills(c, W, sf, Hh, '#FFF1CF', '#F7D8A6', { rnd: r, n: 80, hatchColor: '#E8BA7C', line: '#E6B982', lineA: .7, hatchH: Hh - sandY });
        coralBrain(c, 236, f2(236) + 8, .8, '#9EE6B4', r);
        c.save(); c.strokeStyle = 'rgba(214,160,98,.45)'; c.lineWidth = 1.8; c.lineCap = 'round';
        for (k = 0; k < 9; k++) { x = 20 + r() * (W - 40); var ry = sandY + 20 + r() * (Hh - sandY - 26); c.beginPath(); c.moveTo(x - 14, ry); c.quadraticCurveTo(x, ry - 4, x + 14, ry); c.stroke(); }
        c.restore();
        for (k = 0; k < 12; k++) { c.fillStyle = U.pick(['#FFFFFF', '#FFD2E4', '#E2C79C', '#CFE9F7']); c.globalAlpha = .8; c.beginPath(); c.ellipse(r() * W, sandY + 16 + r() * (Hh - sandY - 20), 2 + r() * 2.4, 1.6 + r() * 1.4, r() * 3, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
        Art.paper(c, W, Hh, .05);
      });
      this.shaft = Art.get('ocean-shaft-' + Math.round(Hh), 230, Hh * .8, function (c) {
        var lg = c.createLinearGradient(0, 0, 0, Hh * .8);
        lg.addColorStop(0, 'rgba(255,255,255,.2)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = lg; c.beginPath(); c.moveTo(0, 0); c.lineTo(46, 0); c.lineTo(230, Hh * .8); c.lineTo(120, Hh * .8); c.closePath(); c.fill();
      }, .5);
      // back seaweed + glow spots on the reef (for the heart-diamond bioluminescence)
      this.weeds = []; this.bioPts = [];
      var wx = [12, 88, 164, 236, 304, 378];
      for (i = 0; i < wx.length; i++) this.weeds.push([wx[i], sandY + 6 + (i % 3) * 3, 40 + rnd() * 44, rnd() * TAU, i % 2 ? '#7FD9BE' : '#8FE0C4']);
      for (i = 0; i < 16; i++) { var side = i % 2 ? rnd() * 110 : W - rnd() * 110; this.bioPts.push([i < 4 ? rnd() * W : side, sandY - 46 + rnd() * 60, rnd() * TAU, U.pick(PASTEL)]); }

      // ----- the whale choir
      var wc = [['#7DB8F0', .77, .62, .62, 0, 1], ['#A0A4F3', .21, .46, .52, 2, -1], ['#7FD3CF', .76, .31, .44, 3, 1]];
      this.whales = [];
      for (i = 0; i < 3; i++) this.whales.push(this.add(makeWhale(this, W * wc[i][1], top + span * wc[i][2], wc[i][3], wc[i][0], wc[i][4], wc[i][5])));
      // ----- jellyfish
      var jc = [['#FFB6D9', .5, .06, 0], ['#C9B6FF', .16, .2, 2], ['#A9EACB', .85, .1, 4]];
      this.jellies = [];
      for (i = 0; i < 3; i++) this.jellies.push(this.add(makeJelly(this, W * jc[i][1], top + span * jc[i][2] + 34, jc[i][0], jc[i][3])));
      // ----- fish
      var fcol = ['#FF9F5A', '#FF8FC4', '#FFD45E', '#B79CF8'], finst = ['cel', 'flute', 'toy', 'pizz'], fdep = [.27, .41, .55, .7], sh = this.visit % 4;
      this.fishes = [];
      for (i = 0; i < 4; i++) this.fishes.push(this.add(makeFish(this, i, fcol[(i + sh) % 4], finst[i], fdep[i])));
      // ----- sea-flowers, the bubble clam, the conductor
      var fk = ['puff', 'daisy', 'rose'], fc = ['#FF8FC4', '#FFC967', '#B79CF8'];
      this.flowers = [];
      for (i = 0; i < 3; i++) this.flowers.push(this.add(new SeaFlower(this, 128 + i * 72, sandY + 9, i, fk[(i + this.visit) % 3], fc[i])));
      var clam = this.clam = new Shell(this, 52, sandY + 14, 0, '#B9A2F7', 1.42);
      clam.isClam = true; clam.ajar = .13; clam.flip = -1; clam.r = 46; clam.hy = 34;
      this.add(clam);
      this.star = this.add(new StarFish(this, 342, sandY + 10));
      // ----- five singing shells along the sand
      var scol = ['#FF9EC9', '#FFC978', '#9EE6B4', '#8FD8FF', '#C5B0FA'];
      this.shells = [];
      for (i = 0; i < 5; i++) this.shells.push(this.add(new Shell(this, 40 + i * 77.5, Hh - 8 - (i % 2) * 4, i, scol[(i + this.visit) % 5], 1.04)));
      // ----- bubbles
      for (i = 0; i < 6; i++) { var b = new Bub(this, 30 + rnd() * (W - 60), top + 30 + rnd() * (span - 80), 15 + rnd() * 10); b.k = 1; this.add(b); }
      this.spawnNoteBub(W * .36, top + span * .34);
      this.spawnNoteBub(W * .62, top + span * .68);

      h.shadow = false; this.hannaZ = 8000;      // she stands happily inside her bubble while it floats
      h.x = W * .5; h.y = top + span * .3 + 82 * h.s;
      if (!opts.re) {
        this.flyTo(W * .5, top + span * .5);
        P.burst('bubble', h.x, h.y - 82 * h.s, 14, { s0: 40, s1: 150, g: -40, colors: ['#F2FBFF', '#D5F3FF'], z0: 2.5, z1: 6, l0: .8, l1: 1.6 });
        G.after(1.25, function () { h.play('wave'); if (self.visit === 1 || U.chance(.35)) H.Voice.say(self.hello, h); });
      }
    },
    exit: function () { H.A.quiet(1, .3); H.World.prototype.exit.call(this); },

    // ---------- music helpers
    pitchAt: function (y) { return Math.round(2 + U.clamp((this.sandY - y) / this.span, 0, 1) * 12); },
    // every sound the child makes goes through here, so the big whale can count (and remember) it
    play: function (inst, i, vel, dur) {
      i = Math.round(i);
      if (dur) {
        H.A.note(inst, H.A.pent(i), 0, dur, vel === undefined ? .5 : vel);
        H.A.played.push(i); if (H.A.played.length > 16) H.A.played.shift();
      } else H.A.tone(inst, i, vel);
      if (this.concert) return;
      this.notes++;
      var h = this.hannah;                // Hannah grooves along now and then
      if (this.notes % 9 === 0 && !h.busy()) h.play(U.pick(['sway', 'nod', 'hop', 'sway']));
    },
    watch: function (e) { if (!this.busy) this.hannah.lookAt(e.x, e.y - (e.hy || 0)); },
    playMotif: function (motif, inst, x, y, color, soft) {
      var self = this;
      for (var k = 0; k < motif.length; k++) {
        (function (k) {
          G.after(k * .24, function () {
            self.play(inst, motif[k], soft ? .36 : .5);
            P.spawn({ type: 'note', x: x + (k - (motif.length - 1) / 2) * 12, y: y, vx: U.rand(-8, 8), vy: -54, g: -6, size: 8, color: color, life: 1.2, vr: 0, rot: U.rand(-.4, .4) });
          });
        })(k);
      }
    },
    meet: function (kind) {
      if (this.met[kind]) return;
      this.met[kind] = 1;
      var S = H.Save.data;
      if (!S.found[kind]) { S.found[kind] = 1; H.Save.save(); }
      this.discover({ k: 'friend', id: kind, uid: 'friend-' + kind }, true);
    },
    flowerNear: function (x, y, d) {
      var best = null, bd = d;
      for (var i = 0; i < this.flowers.length; i++) {
        var f = this.flowers[i], hp = f.headPos(), dd = Math.min(U.dist(x, y, hp[0], hp[1]), U.dist(x, y, f.x, f.y - f.hgt * .5));
        if (dd < bd) { bd = dd; best = f; }
      }
      return best;
    },
    spawnNoteBub: function (x, y) {
      var n = 0, i;
      for (i = 0; i < this.ents.length; i++) if (this.ents[i].isNoteBub && !this.ents[i].dead) n++;
      if (n >= 2) return;
      var fromSand = x === undefined;
      var b = new NoteBub(this, fromSand ? U.rand(70, G.W - 70) : x, fromSand ? this.sandY - 90 : y, PASTEL[(this.visit + n * 3 + Math.floor(this.t)) % PASTEL.length], MOTIFS[(this.visit + n * 2 + Math.floor(this.t * 3)) % MOTIFS.length]);
      if (!fromSand) b.k = 1;
      this.add(b);
    },

    // ---------- underwater fireworks made of bubbles
    launch: function (x, y, ty) {
      if (this.rockets >= 3) return;
      this.rockets++;
      if (ty === undefined) ty = this.top + this.span * U.rand(.1, .42);
      this.add(new Rocket(this, x, y, Math.min(ty, y - 60), this.fireN++ % 3));
      H.A.sfx('whoosh', { vol: .3 });
      P.burst('bubble', x, y, 5, { a0: -2.3, a1: -.8, s0: 40, s1: 110, g: -30, colors: ['#F2FBFF'], z0: 2, z1: 4.5, l0: .5, l1: 1 });
    },
    boom: function (x, y, pat, col) {
      var i, n, a, sp, i0 = this.pitchAt(y), now = H.A.now(), c2 = U.pick(PASTEL), h = this.hannah;
      H.A.sfx('pop', { vol: .55 });
      this.play('cel', i0, .5); H.A.tone('cel', i0 + 2, .4, now + .1); H.A.tone('cel', i0 + 4, .36, now + .2);
      P.ring(x, y, col, 84, .8, 3.5); P.ring(x, y, '#FFFFFF', 128, 1.1, 2);
      if (pat === 1) {               // a heart of bubbles
        n = 16;
        for (i = 0; i < n; i++) {
          a = i / n * TAU;
          var hx = 16 * Math.pow(sin(a), 3), hy = -(13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a));
          P.spawn({ type: 'bubble', x: x, y: y, vx: hx * 6.4, vy: hy * 6.4, g: -6, drag: 1.5, size: U.rand(4, 6.4), color: i % 2 ? '#FFD0E6' : '#FFFFFF', life: 1.5, vr: 0, rot: 0 });
        }
      } else if (pat === 2) {        // a spiral
        n = 18;
        for (i = 0; i < n; i++) { a = i * .72; sp = 46 + i * 7; P.spawn({ type: 'bubble', x: x, y: y, vx: cos(a) * sp, vy: sin(a) * sp, g: -10, drag: 1.4, size: 3 + i * .2, color: i % 2 ? U.lighten(col, .3) : '#FFFFFF', life: 1.5, vr: 0, rot: 0 }); }
      } else {                       // a ring with a sparkle heart
        n = 14;
        for (i = 0; i < n; i++) { a = i / n * TAU; P.spawn({ type: 'bubble', x: x, y: y, vx: cos(a) * 128, vy: sin(a) * 128, g: -10, drag: 1.5, size: U.rand(4, 6.5), color: i % 2 ? U.lighten(c2, .3) : '#FFFFFF', life: 1.5, vr: 0, rot: 0 }); }
      }
      P.burst(['spark', 'dot'], x, y, 8, { s0: 30, s1: 80, g: -6, colors: [col, c2, '#FFFFFF', '#FFE9A8'], z0: 2.5, z1: 5, l0: .6, l1: 1.1 });
      H.Save.secret('bubbleFirework'); G.wonder(.5);
      if (!this.busy && !h.busy()) { h.lookAt(x, y); if (this.fireN % 3 === 1) h.play('amazed'); }
    },

    // ---------- conducting the whale choir (tap the starfish, or sweep a finger across the whales)
    choir: function (starfish) {
      if (this.choirT > 0 || this.busy) { if (starfish) starfish.wave = .6; return; }
      var self = this, wh = this.whales, h = this.hannah, k;
      this.choirT = 3.4;
      if (starfish) starfish.wave = 3.2;
      var seq = [[0, 0, THEME[0]], [.55, 1, THEME[1]], [1.1, 2, THEME[2]], [1.75, 0, THEME[3]], [1.78, 1, THEME[3] + 2], [1.81, 2, THEME[3] + 4]];
      for (k = 0; k < seq.length; k++) {
        (function (q) { G.after(q[0], function () { wh[q[1]].sing(self, q[2], q[0] > 1.7); }); })(seq[k]);
      }
      if (!h.busy()) { h.play('dance'); }
      H.Save.secret('whaleChoir'); this.meet('whale'); G.wonder(1);
    },

    // ---------- signature moment: the giant gentle whale turns the child's notes into a concert
    startConcert: function () {
      var self = this, h = this.hannah, W = G.W, tok = this.concertTok = {}, i;
      var mel = H.A.played.slice(-12);
      while (mel.length < 8) mel.push([5, 7, 9, 7][mel.length % 4]);
      this.busy = true; this.concert = { mel: mel }; this.notes = 0; this.concertNeed = 22;
      this.steer = false; this.flyTarget = null; this.selBub = null;
      H.A.quiet(.22, .9);
      this.giant = { t: 0, ct: 0, lt: 0, x: W * .86, y: this.top + this.span * .14, s: .2, a: 0, x0: W * .86, y0: this.top + this.span * .14, pulse: { v: 0, vel: 0 }, sing: 0, leaving: false };
      H.A.note('whale', H.A.pent(0) - 12, 0, 2.6, .5);
      H.A.note('whale', H.A.pent(2) - 12, H.A.now() + 1.7, 2.2, .45);
      this.flyTo(W * .24, this.top + this.span * .8 - 72 * h.s);
      h.lookAt(W * .6, this.top + this.span * .3);
      G.after(1.0, function () { if (self.concertTok === tok) h.play('amazed'); });
      for (i = 0; i < 3; i++) this.jellies[i].emote('o', 3);
      G.after(4.1, function () { if (self.concertTok === tok) self.perform(tok); });
    },
    perform: function (tok) {
      var self = this, g = this.giant, mel = this.concert.mel, beat = .46, h = this.hannah, k;
      h.lookAt(g.x - 110, g.y); h.play('dance'); h.then('clap');
      for (k = 0; k < mel.length; k++) {
        (function (k) { G.after(k * beat, function () { if (self.concertTok === tok) self.concertBeat(k, mel[k]); }); })(k);
      }
      G.after(mel.length * beat + .45, function () { if (self.concertTok === tok) self.finale(tok); });
    },
    giantPt: function (lx, ly) { var g = this.giant; return [g.x + lx * 2.45 * g.s, g.y + (ly + 36) * 2.45 * g.s]; },
    concertBeat: function (k, n) {
      var g = this.giant, W = G.W, i, now = H.A.now(), m = this.giantPt(-58, -19), bh = this.giantPt(-18, -70);
      H.A.note('cel', H.A.pent(n), 0, .5, .5);
      if (k % 2 === 0) {
        H.A.note('whale', H.A.pent(n) - 12, 0, 1.05, .62); H.A.note('chime', H.A.pent(n + 2), now + .03, .5, .2);
        g.sing = .85; g.pulse.vel += 2.2;
        P.ring(m[0], m[1], '#FFFFFF', 96, 1, 3);
      }
      if (k % 4 === 0) H.A.note('bass', H.A.pent(0) - 12, 0, .6, .5);
      // the whale's spout turns the notes into bubbles
      P.spawn({ type: 'note', x: bh[0], y: bh[1], vx: U.rand(-40, 40), vy: -110, g: 30, drag: .8, size: 10, color: U.rainbow[((n % 7) + 7) % 7], life: 1.6, vr: 0, rot: U.rand(-.4, .4) });
      P.burst('bubble', bh[0], bh[1], 3, { a0: -2.0, a1: -1.15, s0: 70, s1: 150, g: -10, colors: ['#F2FBFF', '#FFE6F2'], z0: 3, z1: 6, l0: .8, l1: 1.4 });
      var j = this.jellies[k % 3]; j.glow = 1; j.bounce(1.3); j.emote('laugh', .7);
      this.shells[((n % 5) + 5) % 5].pop(.5);
      this.whales[k % 3].bounce(1);
      if (k % 4 === 1) this.fishes[(k >> 2) % 4].swirl(this, true);
      if (k % 3 === 2) this.flowers[(k / 3 | 0) % 3].sq.vel += 4;
      for (i = 0; i < 5; i++) P.spawn({ type: 'bubble', x: (k * 61 + i * 83) % W, y: this.sandY + 4, vy: -150 - 40 * sin(k * .9 + i), g: -10, drag: .8, size: U.rand(3, 6), color: '#F2FBFF', life: 1.7, vr: 0, rot: 0 });
    },
    finale: function (tok) {
      var self = this, S = H.Save.data, g = this.giant, h = this.hannah, mel = this.concert.mel.slice(0, 12), W = G.W, i, now = H.A.now();
      H.A.note('whale', H.A.pent(0) - 12, 0, 2.3, .62);
      H.A.note('cel', H.A.pent(5), 0, .5, .5); H.A.note('chime', H.A.pent(7), now + .12, .5, .3); H.A.note('chime', H.A.pent(9), now + .24, .5, .3); H.A.note('cel', H.A.pent(10), now + .36, .5, .4);
      g.sing = 1.7; g.pulse.vel += 4;
      for (i = 0; i < 3; i++) {
        (function (i) { G.after(.15 + i * .3, function () { if (self.concertTok === tok) { self.rockets = Math.min(self.rockets, 2); self.launch(W * (.25 + .25 * i), self.sandY - 30, self.top + self.span * (.16 + .1 * (i % 2))); } }); })(i);
      }
      h.lookPlayer(); h.play('cheer');
      H.Voice.say('together', h, { force: true });
      S.melodies.push(mel); if (S.melodies.length > 8) S.melodies.shift();
      S.found.whale = 1; this.met.whale = 1;
      this.discover({ k: 'melody', notes: mel, uid: 'melody' + H.Save.id() }, true);
      this.discover({ k: 'friend', id: 'whale', uid: 'friend-whale' }, true);
      H.A.sfx('discover', { vol: .6 });
      H.Save.save(); G.wonder(3);
      G.after(2.8, function () {
        if (self.concertTok !== tok) return;
        self.busy = false; self.concert = null; self.notes = 0;
        H.A.quiet(1, 1.4);
        g.leaving = true; g.lt = 0; g.x0 = g.x; g.y0 = g.y;
      });
    },

    // ---------- every frame
    tick: function (dt) {
      var h = this.hannah, W = G.W, i, e, n;
      this.bx = h.x; this.by = h.y - 82 * h.s;
      this.hSpeed = Math.sqrt(h.flyVX * h.flyVX + h.flyVY * h.flyVY);
      // the water never runs out of bubbles
      this.bubT -= dt;
      if (this.bubT <= 0) {
        n = 0;
        for (i = 0; i < this.ents.length; i++) if (this.ents[i].isBub) n++;
        if (n < 7) this.add(new Bub(this, U.rand(26, W - 26), this.sandY + U.rand(0, 16), U.rand(15, 25)));
        this.bubT = U.rand(.5, 1.1);
      }
      if (this.hSpeed > 50 && Math.random() < dt * 9) {
        P.spawn({ type: 'bubble', x: this.bx - h.flyVX / this.hSpeed * this.bR + U.rand(-12, 12), y: this.by - h.flyVY / this.hSpeed * this.bR + U.rand(-12, 12), vy: -28, g: -30, size: U.rand(2, 4.6), color: '#F2FBFF', life: U.rand(.7, 1.3), vr: 0, rot: 0 });
      }
      // a finger sweeping through the water strums whatever it passes: whales, shells, jellyfish, bubbles…
      var st = this.steer && this.flyTarget && !this.busy;
      for (i = 0; i < this.ents.length; i++) {
        e = this.ents[i];
        if (!e.strum) continue;
        var inside = st && U.dist(this.flyTarget[0], this.flyTarget[1], e.x, e.y - (e.hy || 0)) < e.r * .78;
        if (inside && !e._in && G.t - (e.lastStrum || -9) > .4) { e.lastStrum = G.t; e.strum(this); }
        e._in = inside;
      }
      if (this.noteBubT > 0) { this.noteBubT -= dt; if (this.noteBubT <= 0) this.spawnNoteBub(); }
      if (this.choirT > 0) this.choirT -= dt;
      if (this.bioT > 0) {
        this.bioT -= dt;
        if (Math.random() < dt * 12) P.spawn({ type: 'spark', x: U.rand(0, W), y: U.rand(this.top, G.H), vy: -12, g: -6, size: U.rand(2, 4), color: U.pick(['#C8FFF2', '#FFF6C0', '#FFD0EC', '#FFFFFF']), life: U.rand(.8, 1.6), drag: 1 });
      }
      var g = this.giant;
      if (g) {
        g.t += dt; U.spring(g.pulse, 0, 120, 9, Math.min(dt, 1 / 30));
        if (g.sing > 0) g.sing -= dt;
        if (!g.leaving) {            // slowly emerging from the blue distance
          g.ct += dt;
          var u = U.ease.io2(U.clamp(g.ct / 3.9, 0, 1));
          g.x = U.lerp(g.x0, W * .53, u); g.y = U.lerp(g.y0, this.top + this.span * .44, u);
          g.s = U.lerp(.2, 1, u); g.a = U.clamp(u * 1.5 + .08 * Math.min(1, g.ct), 0, 1);
        } else {                     // …and drifting away again, still smiling
          g.lt += dt;
          var v = U.clamp(g.lt / 6.5, 0, 1), ev = v * v;
          g.x = U.lerp(g.x0, -250, ev); g.y = U.lerp(g.y0, this.top + this.span * .2, ev); g.s = U.lerp(1, .62, ev); g.a = 1 - ev;
          if (v >= 1) this.giant = null;
        }
      }
      // the big whale has been listening…
      if (!this.busy && !this.giant && !this.dragE && !this.steer && this.t > 6 && this.notes >= this.concertNeed && (G.idle > .8 || this.notes >= this.concertNeed + 12)) this.startConcert();
    },

    drawBg: function (c) {
      var W = G.W, Hh = G.H, t = this.t, i, sh = this.shaft;
      Art.put(c, this.bg, 0, 0, 0, 0);
      for (i = 0; i < 3; i++) {       // light drifting down from the surface
        c.globalAlpha = .45 + .4 * sin(t * .5 + i * 2.1);
        c.drawImage(sh.c, W * (.02 + .3 * i) + sin(t * .17 + i) * 26 - 50, 0, sh.w, sh.h);
      }
      c.globalAlpha = 1;
      // a far-away school of tiny fish
      c.fillStyle = 'rgba(236,250,255,.5)';
      for (i = 0; i < 9; i++) {
        var fx = ((t * 16 + i * 43) % (W + 90)) - 45, fy = this.top + this.span * .5 + sin(i * 2.1 + t * .6) * 12 + (i % 3) * 10;
        c.beginPath(); c.ellipse(fx, fy, 5, 2.4, 0, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(fx - 4, fy); c.lineTo(fx - 9, fy - 3); c.lineTo(fx - 9, fy + 3); c.fill();
      }
      if (this.giant) this.drawGiant(c);
      c.save(); c.lineCap = 'round';
      for (i = 0; i < this.weeds.length; i++) {
        var w = this.weeds[i];
        weed(c, w[0], w[1], w[2], '#3BA394', t, w[3], 6.4); weed(c, w[0], w[1], w[2], w[4], t, w[3], 3.8);
        weed(c, w[0] + 9, w[1], w[2] * .66, '#3BA394', t, w[3] + 2, 5.6); weed(c, w[0] + 9, w[1], w[2] * .66, '#A2E8CC', t, w[3] + 2, 3.2);
      }
      c.restore();
    },
    drawGiant: function (c) {
      var g = this.giant, spr = giantSprite(), q = g.pulse.v, k = 2.45;
      c.save();
      c.globalAlpha = U.clamp(g.a, 0, 1);
      c.translate(g.x, g.y + sin(g.t * .9) * 6); c.rotate(sin(g.t * .5) * .025);
      c.scale(g.s * (1 + q * .05), g.s * (1 - q * .05));
      Art.putGlow(c, '#DFF6FF', 0, 0, 250, .35, false);
      c.drawImage(spr.c, -190, -226 + 36 * k, 380, 232);
      if (g.sing > 0) {              // a happy singing mouth
        var mo = Math.min(1, g.sing * 3);
        c.fillStyle = '#C8527A'; c.strokeStyle = '#5E4A7A'; c.lineWidth = 2.4;
        c.beginPath(); c.ellipse(-55 * k, 17.5 * k, 8.5 * k, 5.6 * k * mo, -.25, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#FF9DB8'; c.beginPath(); c.ellipse(-54 * k, 19.6 * k, 5 * k, 2.4 * k * mo, -.25, 0, TAU); c.fill();
      }
      c.restore();
    },
    // Hannah inside her transparent rainbow bubble
    drawHanna: function (c) {
      var h = this.hannah, R = this.bR, t = this.t, k = R / 100;
      var cx = h.x, cy = h.y - 82 * h.s, wob = sin(t * 2.3) * .016, st = Math.min(.05, this.hSpeed * .00012);
      var ang = this.hSpeed > 8 ? Math.atan2(h.flyVY, h.flyVX) : 0, tilt = U.clamp(h.flyVX * .0007, -.14, .14);
      c.save(); c.translate(cx, cy); c.rotate(ang); c.scale(k * (1 + wob + st), k * (1 - wob - st)); c.rotate(-ang);
      c.drawImage(hbBack().c, -110, -110, 220, 220);
      c.restore();
      c.save(); c.translate(cx, cy); c.rotate(tilt); c.translate(-cx, -cy);   // she leans a little into the swim
      h.draw(c);
      c.restore();
      c.save(); c.translate(cx, cy); c.rotate(ang); c.scale(k * (1 + wob + st), k * (1 - wob - st)); c.rotate(-ang);
      c.drawImage(hbFront().c, -110, -110, 220, 220);
      c.restore();
    },
    drawFg: function (c) {
      var t = this.t, Hh = G.H, W = G.W, i, e;
      if (this.bioT > 0) {           // the heart diamond wakes the glow in everything
        var a = Math.min(1, this.bioT, (7 - this.bioT) * 2);
        for (i = 0; i < this.ents.length; i++) {
          e = this.ents[i];
          if (e.glowable) Art.putGlow(c, e.color || '#C8FFF2', e.x, e.y - (e.hy || 0), (e.r || 30) * 1.5, a * (.42 + .16 * sin(t * 3 + i)), true);
        }
        for (i = 0; i < this.bioPts.length; i++) {
          var bp = this.bioPts[i], tw = .5 + .5 * sin(t * 3.2 + bp[2]);
          Art.putGlow(c, bp[3], bp[0], bp[1], 16 + tw * 8, a * (.35 + tw * .4), true);
          c.save(); c.globalAlpha = a * tw; c.translate(bp[0], bp[1]); H.shape(c, 'spark', 3.4 + tw * 2, '#FFFFFF', t + bp[2]); c.restore();
        }
      }
      c.save(); c.lineCap = 'round';
      var fw = [[-8, 96, 0], [4, 60, 1.6], [W + 8, 88, .7], [W - 3, 54, 2.4]];
      for (i = 0; i < fw.length; i++) { weed(c, fw[i][0], Hh + 8, fw[i][1], '#2E9488', t, fw[i][2], 9); weed(c, fw[i][0], Hh + 8, fw[i][1], '#5CC4AB', t, fw[i][2], 5.2); }
      c.restore();
    },

    // ---------- touch
    // she is small inside her bubble, so make sure a touch on the diamond is never mistaken for her nose
    tapHanna: function (part, x, y) {
      var p = this.hannah.pt;
      if (part === 'nose' && p.diamond && x !== undefined && U.dist(x, y, p.diamond[0], p.diamond[1]) < U.dist(x, y, p.nose[0], p.nose[1])) part = 'diamond';
      H.World.prototype.tapHanna.call(this, part, x, y);
    },
    tapEmpty: function (x, y) {
      var n = 0, i;
      this.flyTo(x, y);
      H.A.sfx('drop', { vol: .5 });
      P.ring(x, y, '#FFFFFF', 34, .6, 2);
      for (i = 0; i < this.ents.length; i++) if (this.ents[i].isBub) n++;
      // touching the water makes new bubbles wobble up
      for (i = 0; i < (n < 11 ? 2 : 1); i++) this.add(new Bub(this, x + U.rand(-16, 16), y + U.rand(-4, 12), U.rand(12, 19)));
      if (y > this.sandY + 4) P.burst('dot', x, y, 6, { a0: -2.7, a1: -.4, s0: 30, s1: 80, g: 90, colors: ['#FFE9BF', '#F3CE95', '#FFFFFF'], z0: 1.5, z1: 3.4, l0: .4, l1: .8 });
    },
    // a quick swipe upward sends a bubble firework up after the finger
    onDragStart: function (sx, sy) {
      H.World.prototype.onDragStart.call(this, sx, sy);
      this.swipe = this.dragE || this.busy ? null : { x: sx, y: sy, x1: sx, y1: sy, t: G.t };
    },
    onDragMove: function (sx, sy) {
      if (this.swipe) { this.swipe.x1 = sx; this.swipe.y1 = sy; }
      H.World.prototype.onDragMove.call(this, sx, sy);
    },
    onDragEnd: function () {
      var s = this.swipe; this.swipe = null;
      H.World.prototype.onDragEnd.call(this);
      if (s && !this.busy && G.t - s.t < .5 && s.y - s.y1 > 140 && abs(s.x1 - s.x) < 120) { var p = this.toWorld(s.x1, s.y1), p0 = this.toWorld(s.x, s.y); this.launch(p0[0], p0[1], Math.max(this.top + 10, p[1])); }
    },
    onListen: function () {
      var self = this, i;
      for (i = 0; i < 3; i++) (function (wh, k) { G.after(k * .45, function () { wh.sing(self, wh.idx, true); }); })(this.whales[i], i);
      for (i = 0; i < 5; i++) this.shells[i].wig = 1.4;
    },
    onGlow: function () {
      this.bioT = 7;
      H.A.sfx('twinkle');
    },
    hintTarget: function () {
      var i;
      for (i = 0; i < this.shells.length; i++) if (!this.shells[i].used) return this.shells[i];
      if (!this.clam.used) return this.clam;
      for (i = 0; i < this.whales.length; i++) if (!this.whales[i].used) return this.whales[i];
      if (!this.star.used) return this.star;
      for (i = 0; i < this.flowers.length; i++) if (!this.flowers[i].used) return this.flowers[i];
      return U.pick(this.shells.concat(this.whales));
    }
  });
})();
