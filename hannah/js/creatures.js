/* Hannah — The Little Wonder · little friends. Soft crayon bodies baked once, living faces drawn every frame. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, TAU = U.TAU, C = U.C;
  var sin = Math.sin, abs = Math.abs;

  function blobC(c, cx, cy, rx, ry, fill, rnd, o) {
    o = o || {};
    var p = U.blob(cx, cy, rx, ry, o.n || 10, o.j === undefined ? .035 : o.j, rnd);
    Art.crayon(c, p, { fill: fill, dark: o.dark, box: [cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2], outline: o.outline === undefined ? U.darken(fill, .32) : o.outline, lw: o.lw || 2.1, shade: o.shade === undefined ? .9 : o.shade, rnd: rnd, n: o.hn });
    return p;
  }
  function tri(c, x1, y1, x2, y2, x3, y3, fill, outline, rnd) {
    var p = new Path2D();
    p.moveTo(x1, y1); p.quadraticCurveTo((x1 + x2) / 2 + (y2 - y1) * .08, (y1 + y2) / 2 - (x2 - x1) * .08, x2, y2); p.lineTo(x3, y3); p.closePath();
    c.fillStyle = fill; c.fill(p);
    if (outline) { c.strokeStyle = outline; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(p); }
  }

  // kind → { w, h (sprite box, origin bottom-centre), face:{x,y,s,gap,...}, body(c, rnd, col), r, sound }
  var KINDS = {
    kitten: {
      w: 64, h: 62, r: 30, sound: 'meow', face: { x: 0, y: -33, s: 1.05, gap: 6.5 },
      body: function (c, rnd) {
        var f = '#F6B26B', d = '#D98A3D';
        c.strokeStyle = d; c.lineWidth = 9; c.beginPath(); c.moveTo(12, -8); c.quadraticCurveTo(28, -10, 24, -30); c.stroke();
        c.strokeStyle = f; c.lineWidth = 5.5; c.stroke();
        blobC(c, 0, -13, 15, 13, f, rnd);
        tri(c, -15, -40, -11, -54, -3, -45, f, d, rnd); tri(c, 15, -40, 11, -54, 3, -45, f, d, rnd);
        tri(c, -12.5, -42, -10.5, -49.5, -6, -44.5, '#FFB6D9'); tri(c, 12.5, -42, 10.5, -49.5, 6, -44.5, '#FFB6D9');
        blobC(c, 0, -33, 17.5, 15, f, rnd);
        c.fillStyle = '#FFF1DC'; c.beginPath(); c.ellipse(0, -28, 9, 6.5, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(0, -9, 8, 8, 0, 0, TAU); c.fill();
        c.strokeStyle = d; c.lineWidth = 1.6; c.globalAlpha = .7;
        for (var i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 4, -46.5); c.lineTo(i * 3.4, -42); c.stroke(); }
        c.globalAlpha = .55; c.lineWidth = 1.1; c.strokeStyle = '#8A5A3A';
        for (var k = -1; k <= 1; k += 2) { c.beginPath(); c.moveTo(k * 11, -29); c.lineTo(k * 21, -31); c.moveTo(k * 11, -27); c.lineTo(k * 21, -25.5); c.stroke(); }
        c.globalAlpha = 1;
        c.fillStyle = '#F78FB3'; c.beginPath(); c.ellipse(0, -30.6, 1.9, 1.4, 0, 0, TAU); c.fill();
      }
    },
    bird: {
      w: 44, h: 44, r: 26, sound: 'tweet', face: { x: 0, y: -20, s: .95, gap: 5.4, noMouth: true },
      body: function (c, rnd, col) {
        var f = col || '#7EC8F2', d = U.darken(f, .35);
        c.strokeStyle = '#F2A03D'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(-5, -3); c.lineTo(-6, 0); c.moveTo(5, -3); c.lineTo(6, 0); c.stroke();
        c.strokeStyle = d; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-1, -29); c.quadraticCurveTo(-5, -36, -2, -38); c.moveTo(1, -29); c.quadraticCurveTo(3, -36, 6, -36); c.stroke();
        blobC(c, 0, -16, 15, 14.5, f, rnd);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(0, -10, 9, 7.5, 0, 0, TAU); c.fill();
        c.fillStyle = U.darken(f, .16); c.strokeStyle = d; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(8, -19); c.quadraticCurveTo(19, -15, 12, -7); c.quadraticCurveTo(8, -11, 8, -19); c.fill(); c.stroke();
        c.fillStyle = '#FFB13D'; c.strokeStyle = '#D9822A'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(-3.6, -16.5); c.lineTo(3.6, -16.5); c.lineTo(0, -11.6); c.closePath(); c.fill(); c.stroke();
      }
    },
    frog: {
      w: 56, h: 42, r: 28, sound: 'ribbit', face: { x: 0, y: -26, s: 1.05, gap: 11.2, noMouth: true, blush: false },
      body: function (c, rnd) {
        var f = '#8FD97E', d = '#4FA356';
        blobC(c, -16, -4, 8, 5, f, rnd, { hn: 3 }); blobC(c, 16, -4, 8, 5, f, rnd, { hn: 3 });
        blobC(c, -11, -25, 8.8, 8.6, f, rnd, { hn: 4 }); blobC(c, 11, -25, 8.8, 8.6, f, rnd, { hn: 4 });
        blobC(c, 0, -13, 22, 13.5, f, rnd);
        c.fillStyle = '#E6F9C8'; c.beginPath(); c.ellipse(0, -8, 13, 6.5, 0, 0, TAU); c.fill();
        c.fillStyle = '#fff';
        c.beginPath(); c.arc(-11, -26, 6, 0, TAU); c.arc(11, -26, 6, 0, TAU); c.fill();
        c.strokeStyle = '#3F7D45'; c.lineWidth = 1.9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-9.5, -13.5); c.quadraticCurveTo(0, -7.5, 9.5, -13.5); c.stroke();
        c.fillStyle = 'rgba(255,143,184,.45)'; c.beginPath(); c.ellipse(-15, -14, 3.4, 2.2, 0, 0, TAU); c.ellipse(15, -14, 3.4, 2.2, 0, 0, TAU); c.fill();
      }
    },
    duckling: {
      w: 46, h: 50, r: 26, sound: 'peep', face: { x: 0, y: -33, s: .95, gap: 5.6, noMouth: true },
      body: function (c, rnd, col) {
        var f = col || '#FFE07A', d = U.darken(f, .3);
        c.fillStyle = '#FFA63D'; c.beginPath(); c.ellipse(-6, -1, 5, 2.6, 0, 0, TAU); c.ellipse(6, -1, 5, 2.6, 0, 0, TAU); c.fill();
        blobC(c, 0, -13, 15.5, 12.5, f, rnd);
        c.fillStyle = U.darken(f, .1); c.strokeStyle = d; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(7, -17); c.quadraticCurveTo(18, -13, 11, -6); c.quadraticCurveTo(7, -10, 7, -17); c.fill(); c.stroke();
        c.strokeStyle = d; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -43); c.quadraticCurveTo(-3, -48, 1, -49); c.stroke();
        blobC(c, 0, -31, 12.8, 12, f, rnd);
        c.fillStyle = '#FFA63D'; c.strokeStyle = '#DB7F26'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(0, -27.5, 6.4, 3.3, 0, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(-4.6, -27.6); c.quadraticCurveTo(0, -26.4, 4.6, -27.6); c.stroke();
      }
    },
    bunny: {
      w: 50, h: 86, r: 30, sound: 'thump', face: { x: 0, y: -35, s: 1, gap: 6.4 },
      body: function (c, rnd) {
        var f = '#FFF9F0', d = '#D7B49B';
        for (var k = -1; k <= 1; k += 2) {
          c.save(); c.translate(k * 8, -47); c.rotate(k * .16);
          var p = new Path2D(); p.ellipse(0, -17, 6.6, 19, 0, 0, TAU);
          Art.crayon(c, p, { fill: f, dark: '#EBD8C6', box: [-7, -36, 14, 38], outline: d, lw: 2, shade: .6, rnd: rnd, n: 6 });
          c.fillStyle = '#FFB6D9'; c.beginPath(); c.ellipse(0, -16, 3.1, 13, 0, 0, TAU); c.fill();
          c.restore();
        }
        blobC(c, 14, -9, 6, 6, f, rnd, { outline: d, dark: '#EBD8C6', hn: 3 });
        blobC(c, 0, -14, 15, 14, f, rnd, { outline: d, dark: '#EBD8C6' });
        blobC(c, 0, -36, 16.5, 14.5, f, rnd, { outline: d, dark: '#EBD8C6' });
        c.fillStyle = '#F78FB3'; c.beginPath(); c.ellipse(0, -32.7, 2, 1.5, 0, 0, TAU); c.fill();
        blobC(c, -7, -3, 5.4, 3.6, f, rnd, { outline: d, hn: 2, shade: .3 }); blobC(c, 7, -3, 5.4, 3.6, f, rnd, { outline: d, hn: 2, shade: .3 });
      }
    },
    bear: {
      w: 76, h: 78, r: 40, sound: 'bear', face: { x: 0, y: -51, s: 1.15, gap: 8.6, mouthDy: 6.8 },
      body: function (c, rnd) {
        var f = '#B98556', d = '#8A5C36';
        blobC(c, -18, -62, 8.5, 8.5, f, rnd, { hn: 4 }); blobC(c, 18, -62, 8.5, 8.5, f, rnd, { hn: 4 });
        c.fillStyle = '#E6BE94'; c.beginPath(); c.arc(-18, -62, 4.4, 0, TAU); c.arc(18, -62, 4.4, 0, TAU); c.fill();
        blobC(c, -25, -22, 8.5, 13, f, rnd, { hn: 5 }); blobC(c, 25, -22, 8.5, 13, f, rnd, { hn: 5 });
        blobC(c, 0, -22, 26, 21.5, f, rnd);
        c.fillStyle = '#E6BE94'; c.beginPath(); c.ellipse(0, -18, 14.5, 12.5, 0, 0, TAU); c.fill();
        blobC(c, -13, -4, 9, 5.4, f, rnd, { hn: 3 }); blobC(c, 13, -4, 9, 5.4, f, rnd, { hn: 3 });
        blobC(c, 0, -48, 24, 20.5, f, rnd);
        c.fillStyle = '#F2D4B0'; c.beginPath(); c.ellipse(0, -41.5, 10.8, 8.4, 0, 0, TAU); c.fill();
        c.fillStyle = '#4A2F22'; c.beginPath(); c.ellipse(0, -45.6, 3.7, 2.7, 0, 0, TAU); c.fill();
      }
    },
    hedgehog: {
      w: 60, h: 46, r: 28, sound: 'snuffle', face: { x: 0, y: -15, s: .95, gap: 5.6 },
      body: function (c, rnd, col, curl) {
        var sp = '#9A6B4A', d = '#6B452C', i, a, pts = [], n = 17;
        for (i = 0; i <= n * 2; i++) {
          a = Math.PI + (i / (n * 2)) * Math.PI;
          var rr = (i % 2 ? 27 : 21) * (curl ? .92 : 1);
          pts.push([Math.cos(a) * rr * 1.02, -6 + Math.sin(a) * rr * (curl ? 1.02 : 1.12)]);
        }
        var p = new Path2D();
        p.moveTo(pts[0][0], pts[0][1]);
        for (i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
        p.quadraticCurveTo(0, curl ? 8 : 2, pts[0][0], pts[0][1]);
        p.closePath();
        Art.crayon(c, p, { fill: sp, dark: d, box: [-30, -40, 60, 42], outline: d, lw: 2, shade: .8, rnd: rnd, ang: 0, n: 30 });
        if (curl) {
          c.strokeStyle = '#4A2F22'; c.lineWidth = 1.7; c.lineCap = 'round';
          blobC(c, 0, -9, 9.5, 7, '#F5DCC0', rnd, { outline: '#C9A27C', hn: 3, shade: .4 });
          c.beginPath(); c.arc(-3.6, -10, 2.2, .15 * Math.PI, .85 * Math.PI); c.stroke();
          c.beginPath(); c.arc(3.6, -10, 2.2, .15 * Math.PI, .85 * Math.PI); c.stroke();
          return;
        }
        blobC(c, -11, -22, 4, 4, '#F5DCC0', rnd, { outline: '#C9A27C', hn: 2 }); blobC(c, 11, -22, 4, 4, '#F5DCC0', rnd, { outline: '#C9A27C', hn: 2 });
        blobC(c, 0, -12.5, 15, 12.5, '#F5DCC0', rnd, { outline: '#C9A27C', dark: '#E5C4A0' });
        c.fillStyle = '#4A2F22'; c.beginPath(); c.ellipse(0, -12.4, 2.2, 1.7, 0, 0, TAU); c.fill();
        blobC(c, -8, -2, 4.6, 3, '#F5DCC0', rnd, { outline: '#C9A27C', hn: 2, shade: .3 }); blobC(c, 8, -2, 4.6, 3, '#F5DCC0', rnd, { outline: '#C9A27C', hn: 2, shade: .3 });
      }
    },
    turtle: {
      w: 70, h: 44, r: 32, sound: 'shy', face: { x: -24, y: -15, s: .8, gap: 4.4 },
      body: function (c, rnd) {
        var f = '#9BDC8E', sh = '#6FB98A', d = '#3F8A5A';
        blobC(c, -14, -3, 6, 4.4, f, rnd, { hn: 2 }); blobC(c, 14, -3, 6, 4.4, f, rnd, { hn: 2 });
        c.fillStyle = f; c.beginPath(); c.moveTo(22, -8); c.lineTo(31, -5); c.lineTo(22, -3); c.fill();
        blobC(c, -24, -14, 10, 9.4, f, rnd);
        var p = new Path2D();
        p.moveTo(-21, -5); p.bezierCurveTo(-20, -38, 22, -38, 23, -5); p.quadraticCurveTo(0, -1, -21, -5);
        Art.crayon(c, p, { fill: sh, dark: d, box: [-22, -34, 46, 32], outline: d, lw: 2.2, shade: 1, rnd: rnd, n: 16 });
        c.strokeStyle = U.rgba(d, .65); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(-8, -28); c.lineTo(-11, -6); c.moveTo(9, -28); c.lineTo(12, -6); c.moveTo(-16, -17); c.lineTo(18, -17); c.stroke();
      }
    },
    fish: {
      w: 54, h: 34, r: 26, sound: 'drop', face: null,
      body: function (c, rnd, col) {
        var f = col || '#FF9F5A', d = U.darken(f, .32);
        tri(c, 12, -15, 26, -25, 25, -5, U.lighten(f, .15), d, rnd);
        tri(c, -4, -24, 4, -31, 8, -23, U.lighten(f, .15), d, rnd);
        blobC(c, -2, -15, 17, 11, f, rnd, { j: .02 });
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(1, -22); c.quadraticCurveTo(4, -15, 1, -8); c.moveTo(7, -20); c.quadraticCurveTo(9.5, -15, 7, -10); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-10, -17, 4, 0, TAU); c.fill();
        c.fillStyle = C.ink; c.beginPath(); c.arc(-10.6, -17, 2.2, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-11.3, -17.8, .8, 0, TAU); c.fill();
        c.strokeStyle = C.ink; c.lineWidth = 1.4; c.beginPath(); c.arc(-13, -12.5, 3, .1 * Math.PI, .6 * Math.PI); c.stroke();
        c.fillStyle = 'rgba(255,143,184,.5)'; c.beginPath(); c.ellipse(-7, -11.6, 2.6, 1.7, 0, 0, TAU); c.fill();
      }
    },
    whale: {
      w: 150, h: 92, r: 62, sound: 'whale', face: null,
      body: function (c, rnd, col) {
        var f = col || '#7DB8F0', d = U.darken(f, .38);
        // tail
        var tp = new Path2D();
        tp.moveTo(40, -36); tp.quadraticCurveTo(58, -44, 60, -64); tp.quadraticCurveTo(52, -80, 44, -66); tp.quadraticCurveTo(62, -62, 72, -78);
        tp.quadraticCurveTo(76, -58, 62, -50); tp.quadraticCurveTo(56, -34, 46, -24); tp.closePath();
        Art.crayon(c, tp, { fill: f, box: [38, -82, 40, 60], outline: d, lw: 2.3, shade: .7, rnd: rnd, n: 12 });
        var p = new Path2D();
        p.moveTo(-66, -30); p.bezierCurveTo(-66, -66, -10, -72, 24, -58); p.bezierCurveTo(44, -50, 52, -40, 54, -30);
        p.bezierCurveTo(40, -8, -8, -2, -40, -6); p.bezierCurveTo(-58, -8, -66, -18, -66, -30);
        Art.crayon(c, p, { fill: f, box: [-68, -72, 124, 72], outline: d, lw: 2.5, shade: 1, rnd: rnd, ang: 70, n: 60 });
        c.save(); c.clip(p);
        c.fillStyle = U.lighten(f, .72); c.beginPath(); c.ellipse(-14, 2, 60, 22, -.06, 0, TAU); c.fill();
        c.strokeStyle = U.rgba(f, .55); c.lineWidth = 1.5;
        for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-52 + i * 5, -16 + i * 1.5); c.quadraticCurveTo(-20, -6 + i * 2.4, 14 - i * 4, -12 + i * 2.2); c.stroke(); }
        c.restore();
        Art.pencil(c, p, d, 2.5, rnd);
        var fin = new Path2D(); fin.moveTo(-14, -14); fin.quadraticCurveTo(-4, 4, 12, 4); fin.quadraticCurveTo(6, -8, -2, -16); fin.closePath();
        Art.crayon(c, fin, { fill: U.darken(f, .08), box: [-16, -18, 30, 24], outline: d, lw: 2, shade: .5, rnd: rnd, n: 6 });
        c.fillStyle = C.ink; c.beginPath(); c.arc(-44, -34, 3.6, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-45.2, -35.3, 1.3, 0, TAU); c.fill();
        c.strokeStyle = C.ink; c.lineWidth = 1.9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-63, -24); c.quadraticCurveTo(-54, -15, -42, -20); c.stroke();
        c.fillStyle = 'rgba(255,143,184,.5)'; c.beginPath(); c.ellipse(-38, -25, 5.5, 3.4, 0, 0, TAU); c.fill();
      }
    },
    jelly: {
      w: 52, h: 44, r: 30, sound: 'pop', face: { x: 0, y: -18, s: 1, gap: 6.2 },
      body: function (c, rnd, col) {
        var f = col || '#FFB6D9', d = U.darken(f, .3);
        var p = new Path2D();
        p.moveTo(-21, -8); p.bezierCurveTo(-23, -44, 23, -44, 21, -8);
        p.quadraticCurveTo(15.5, -3, 10.5, -8); p.quadraticCurveTo(5.3, -3, 0, -8); p.quadraticCurveTo(-5.3, -3, -10.5, -8); p.quadraticCurveTo(-15.5, -3, -21, -8);
        c.globalAlpha = .88;
        Art.crayon(c, p, { fill: f, box: [-23, -42, 46, 40], outline: d, lw: 2, shade: 1, rnd: rnd, n: 14 });
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-9, -30, 5.5, 3, -.5, 0, TAU); c.fill();
      }
    }
  };
  KINDS.duck = { w: 70, h: 76, r: 36, sound: 'quack', scale: 1.5, base: 'duckling', color: '#FFFDF2', face: { x: 0, y: -49.5, s: 1.42, gap: 5.6, noMouth: true } };
  KINDS.hedgehogCurl = { w: 60, h: 46, r: 28, base: 'hedgehog', curl: true, face: null };

  function sprite(kind, col) {
    var K = KINDS[kind], base = K.base ? KINDS[K.base] : K;
    var sc = K.scale || 1;
    return Art.get('fr-' + kind + '-' + (col || ''), K.w, K.h, function (c) {
      c.translate(K.w / 2, K.h - 3);
      c.scale(sc, sc);
      base.body(c, U.rng(kind.length * 13 + 5), col || K.color, K.curl);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }, 1.5);
  }

  function Friend(kind, x, y, o) {
    o = o || {};
    this.kind = kind; this.x = x; this.y = y;
    this.s = o.s || 1; this.col = o.col;
    this.K = KINDS[kind];
    this.r = (o.r || this.K.r) * this.s;
    this.hy = o.hy !== undefined ? o.hy : this.K.h * this.s * .45;   // touch circle sits on the body, not the feet
    this.mood = o.mood || 'smile'; this.moodT = 0; this.baseMood = this.mood;
    this.sq = { v: 0, vel: 0 }; this.jy = 0; this.flip = o.flip || 1;
    this.blinkT = U.rand(1, 4); this.blink = 0;
    this.t = U.rand(10); this.rot = 0;
    this.pop = o.hidden ? 0 : 1; this.hidden = !!o.hidden;
    this.move = null; this.follow = null;
    this.look = [0, 0]; this.curl = 0;
    this.id = o.id || kind;
    this.wig = 0; this.alpha = 1; this.held = false;
    this.bob = o.bob || 0;          // floating creatures bob gently
    this.shadow = o.shadow !== false;
  }
  var FP = Friend.prototype;
  FP.voice = function (vol) { if (this.K.sound) H.A.sfx(this.K.sound, { vol: vol === undefined ? 1 : vol }); };
  FP.bounce = function (k) { this.sq.vel += (k || 1) * 3.2; };
  FP.emote = function (mood, sec) { this.mood = mood; this.moodT = sec || 1.6; };
  FP.setMood = function (mood) { this.baseMood = mood; if (this.moodT <= 0) this.mood = mood; };
  FP.appear = function () { this.hidden = false; G.tween(this, { pop: 1 }, .5, U.ease.outBack); };
  FP.hopTo = function (x, y, done, speed) { this.move = { x: x, y: y, done: done, speed: speed || 90, ph: 0 }; if (abs(x - this.x) > 2) this.flip = x < this.x ? 1 : -1; };
  FP.jump = function (h) {
    var self = this; this._j = { t: 0, h: h || 22 };
    this.bounce(.6);
    return self;
  };
  FP.update = function (dt) {
    this.t += dt;
    U.spring(this.sq, 0, 190, 9, Math.min(dt, 1 / 30));
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .12; this.blinkT = U.rand(2, 5); }
    if (this.blink > 0) this.blink -= dt;
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = this.baseMood; }
    if (this.wig > 0) this.wig -= dt;
    if (this._j) {
      this._j.t += dt * 2.4;
      this.jy = this._j.h * 4 * this._j.t * (1 - this._j.t);
      if (this._j.t >= 1) { this.jy = 0; this._j = null; this.bounce(.8); }
    }
    if (this.follow && !this.move && !this.held) {
      var f = this.follow, tx = f.t.x + (f.dx || 0), ty = f.t.y + (f.dy || 0);
      var d0 = U.dist(this.x, this.y, tx, ty);
      if (d0 > (f.slack || 14)) {
        var sp = Math.min(d0 * 3, f.speed || 110) * dt;
        this.x += (tx - this.x) / d0 * sp; this.y += (ty - this.y) / d0 * sp;
        if (abs(tx - this.x) > 3) this.flip = tx < this.x ? 1 : -1;
        if (!this.bob) this.jy = abs(sin(this.t * 9)) * 6;
      } else if (!this.bob && !this._j) this.jy = 0;
    }
    if (this.move) {
      var m = this.move, dx = m.x - this.x, dy = m.y - this.y, d = Math.sqrt(dx * dx + dy * dy), st = m.speed * dt;
      if (d <= st) {
        this.x = m.x; this.y = m.y; this.move = null; if (!this._j) this.jy = 0; this.bounce(.6);
        if (m.done) m.done();
      } else {
        this.x += dx / d * st; this.y += dy / d * st;
        m.ph += dt * 9;
        if (!this.bob) this.jy = abs(sin(m.ph)) * 9;
      }
    }
  };
  FP.draw = function (c) {
    if (this.pop <= 0.01) return;
    var K = this.K, s = this.s * this.pop, sq = this.sq.v;
    var by = this.bob ? sin(this.t * 1.6) * this.bob : 0;
    var wig = this.wig > 0 ? sin(this.t * 22) * .09 * Math.min(1, this.wig) : 0;
    c.save();
    c.globalAlpha *= this.alpha;
    if (this.shadow && !this.bob) {
      c.fillStyle = 'rgba(70,40,90,.14)';
      c.beginPath(); c.ellipse(this.x, this.y + 1, K.w * .34 * s, 4.2 * s, 0, 0, TAU); c.fill();
    }
    c.translate(this.x, this.y - this.jy + by);
    c.rotate(this.rot + wig);
    c.scale(s * this.flip * (1 + sq * .22), s * (1 - sq * .22 + sin(this.t * 2.3) * .012));
    var spr = sprite(this.curl > .5 ? 'hedgehogCurl' : this.kind, this.col);
    c.drawImage(spr.c, -K.w / 2, -K.h + 3, K.w, K.h);
    var f = this.curl > .5 ? null : K.face;
    if (f) {
      Art.face(c, f.x, f.y, f.s, { mood: this.mood, blink: this.blink > 0 ? 1 : 0, gap: f.gap, noMouth: f.noMouth, mouthDy: f.mouthDy, blush: f.blush, look: this.look });
    }
    c.restore();
  };
  FP.top = function () { return this.y - this.K.h * this.s * .9; };

  Friend.sprite = sprite;
  Friend.KINDS = KINDS;
  // draw a friend portrait anywhere (Wonder Book, map, home visitors)
  Friend.stamp = function (c, kind, x, y, s, mood, col) {
    var K = KINDS[kind];
    if (!K) return;
    var spr = sprite(kind, col);
    c.save(); c.translate(x, y); c.scale(s, s);
    c.drawImage(spr.c, -K.w / 2, -K.h + 3, K.w, K.h);
    if (K.face) Art.face(c, K.face.x, K.face.y, K.face.s, { mood: mood || 'smile', gap: K.face.gap, noMouth: K.face.noMouth, mouthDy: K.face.mouthDy, blush: K.face.blush });
    c.restore();
  };
  H.Friend = Friend;

  // ------------------------------------------------------------ butterfly
  function Butterfly(x, y, col) {
    this.x = x; this.y = y; this.col = col || U.pick(['#FF8FC4', '#FFC967', '#A789F5', '#7EDDA0', '#6EC8F5', '#FF9F5A']);
    this.t = U.rand(10); this.tx = x; this.ty = y; this.vx = 0; this.vy = 0;
    this.r = 26; this.s = 1; this.trail = 0; this.held = false; this.rest = 0; this.home = null;
    this.area = [20, 80, 370, 500]; this.dead = false; this.onNose = null;
    this.drag = true; this.isButterfly = true; this.z = 9000;
  }
  Butterfly.prototype.update = function (dt) {
    this.t += dt;
    if (this.trail > 0) {
      this.trail -= dt;
      if (Math.random() < dt * 30) H.P.spawn({ type: 'dot', x: this.x, y: this.y, size: 3.2, color: U.rainbow[Math.floor(this.t * 9) % 7], life: .9, drag: 0, g: 6 });
    }
    if (this.held) return;
    if (this.onNose) {
      var n = this.onNose.pt.nose;
      this.x = n[0]; this.y = n[1] - 5 * this.onNose.s;
      this.noseT -= dt;
      if (this.noseT <= 0) { this.onNose = null; this.pickTarget(); }
      return;
    }
    if (this.rest > 0) { this.rest -= dt; return; }
    var dx = this.tx - this.x, dy = this.ty - this.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 12) { this.pickTarget(); if (U.chance(.3)) this.rest = U.rand(.6, 1.6); }
    this.vx = U.approach(this.vx, dx / (d || 1) * 58, 2.2, dt);
    this.vy = U.approach(this.vy, dy / (d || 1) * 58, 2.2, dt);
    this.x += this.vx * dt + sin(this.t * 5.3) * 14 * dt;
    this.y += this.vy * dt + Math.cos(this.t * 7.1) * 18 * dt;
  };
  Butterfly.prototype.pickTarget = function () {
    var a = this.area;
    this.tx = U.rand(a[0], a[2]); this.ty = U.rand(a[1], a[3]);
  };
  Butterfly.prototype.draw = function (c) {
    var flap = this.rest > 0 ? .55 + sin(this.t * 3) * .3 : abs(sin(this.t * 15));
    var s = this.s * (this.held ? 1.25 : 1);
    c.save();
    c.translate(this.x, this.y);
    c.rotate(this.onNose ? 0 : U.clamp(this.vx * .006, -.5, .5));
    c.scale(s, s);
    var col = this.col, d = U.darken(col, .3);
    for (var k = -1; k <= 1; k += 2) {
      c.save(); c.scale(k * (.25 + .75 * flap), 1);
      c.fillStyle = col; c.strokeStyle = d; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(4, -14, 17, -15, 15, -4); c.bezierCurveTo(14, 1, 5, 2, 0, 0); c.fill(); c.stroke();
      c.fillStyle = U.lighten(col, .3);
      c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(5, 2, 13, 5, 10, 11); c.bezierCurveTo(6, 14, 2, 8, 0, 3); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(10, -7, 2.4, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = C.ink; c.beginPath(); c.ellipse(0, 1, 1.9, 7, 0, 0, TAU); c.fill();
    c.strokeStyle = C.ink; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(-3, -10, -4.5, -11); c.moveTo(0, -5); c.quadraticCurveTo(3, -10, 4.5, -11); c.stroke();
    c.restore();
  };
  H.Butterfly = Butterfly;
})();
