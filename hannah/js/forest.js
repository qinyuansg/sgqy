/* Hannah — The Little Wonder · World 3: The Little Friends Forest (golden afternoon).
   Find the bunny with listening ears, bring the duckling home, share fruit with the bear,
   comfort a nervous hedgehog, build a tiny home, then picnic under the heart-leaf tree. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var HEARTS = ['#FF8FC4', '#FFB6D9', '#FFC967', '#F04BAE', '#FFD9A0', '#FF9F8A'];
  var LEAVES = ['#8FD49A', '#B5E8B0', '#FFD27A', '#F6B26B'];
  var FRUITS = ['apple', 'pear', 'berry'];
  var FDRAW = H.Friend.prototype.draw;

  function rr(x, y, w, h, r) {
    var p = new Path2D();
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
    return p;
  }
  // a friend whose touch area sits on its body, not its feet
  function mk(kind, x, y, o) {
    var f = new H.Friend(kind, x, y, o);
    f.hy = f.K.h * f.s * .45; f.holdDy = f.hy;
    f.onGlow = function () { if (this.curl > .5) return; this.jump(16); this.emote('laugh', 2); };
    return f;
  }
  // curious eyes in a dark gap
  function drawPeek(c, x, y, t, a, s, gap) {
    s = s || 1;
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(s, s);
    c.fillStyle = gap || 'rgba(60,40,50,.6)'; c.beginPath(); c.ellipse(0, 0, 13, 7.5, 0, 0, TAU); c.fill();
    var bl = (t % 2.6) < .12 ? .15 : 1, lk = sin(t * 2) * 1.3;
    c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(-5, 0, 3.5, 3.5 * bl, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(5, 0, 3.5, 3.5 * bl, 0, 0, TAU); c.fill();
    c.fillStyle = C.ink;
    c.beginPath(); c.ellipse(-5 + lk, 0, 1.8, 1.8 * bl, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(5 + lk, 0, 1.8, 1.8 * bl, 0, 0, TAU); c.fill();
    c.restore();
  }

  // ---------------------------------------------------------------- baked art
  function fruitSprite(kind) {
    return Art.get('f-fruit-' + kind, 34, 38, function (c) {
      var r = U.rng(kind.length * 7 + 1), p, i;
      c.translate(17, 21);
      c.strokeStyle = '#8A5C36'; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(1, -15, 4, -17); c.stroke();
      Art.leaf(c, 2, -14, 11, -.35, '#7FD49C', { rnd: r, fat: .42 });
      if (kind === 'apple') {
        p = new Path2D(); p.moveTo(0, -9); p.bezierCurveTo(8, -15, 15, -6, 12, 4); p.bezierCurveTo(10, 12, 3, 14, 0, 11); p.bezierCurveTo(-3, 14, -10, 12, -12, 4); p.bezierCurveTo(-15, -6, -8, -15, 0, -9);
        Art.crayon(c, p, { fill: '#F2545B', box: [-14, -14, 28, 28], outline: '#B92E3E', lw: 2, shade: .9, rnd: r, n: 12 });
      } else if (kind === 'pear') {
        p = new Path2D(); p.moveTo(0, -12); p.bezierCurveTo(6, -12, 5, -3, 9, 2); p.bezierCurveTo(14, 9, 8, 15, 0, 15); p.bezierCurveTo(-8, 15, -14, 9, -9, 2); p.bezierCurveTo(-5, -3, -6, -12, 0, -12);
        Art.crayon(c, p, { fill: '#F4D35E', box: [-14, -13, 28, 29], outline: '#C29A22', lw: 2, shade: .9, rnd: r, n: 12 });
      } else {
        var bs = [[-6, -2, 7], [6, -1, 7], [0, 8, 7.5], [0, -8, 6]];
        for (i = 0; i < bs.length; i++) {
          p = new Path2D(); p.arc(bs[i][0], bs[i][1], bs[i][2], 0, TAU);
          Art.crayon(c, p, { fill: i % 2 ? '#9A6BE0' : '#8457D6', box: [bs[i][0] - 8, bs[i][1] - 8, 16, 16], outline: '#5C3BA8', lw: 1.8, shade: .9, rnd: r, n: 5 });
        }
      }
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-5, -2, 2.2, 3.8, .5, 0, TAU); c.fill();
    }, 2);
  }

  var TREES = {
    A: { w: 214, h: 300, tw: 16, th: 150, col: '#7FCF8E', seed: 11, eyes: [[-48, -166], [-4, -156]], blobs: [[-46, -172, 44], [42, -178, 46], [-2, -216, 52], [-2, -162, 42], [-74, -204, 28], [74, -208, 28]] },
    C: { w: 190, h: 290, tw: 20, th: 140, col: '#8AD69A', seed: 23, hollow: 9, eyes: [[44, -184], [6, -228]], blobs: [[-40, -180, 42], [40, -176, 44], [0, -218, 50], [0, -168, 38]] },
    B: { w: 252, h: 340, tw: 27, th: 176, col: '#9CD88F', trunk: '#C28F5E', seed: 37, heart: true, blobs: [[-58, -200, 50], [58, -204, 52], [0, -250, 62], [0, -192, 54], [-88, -238, 30], [88, -242, 30]] }
  };
  function paintTree(c, cx, base, o) {
    var r = U.rng(o.seed), i, b, tr = o.trunk || '#B98556';
    c.fillStyle = U.rgba(U.darken(tr, .3), .35);
    c.beginPath(); c.ellipse(cx, base - 1, o.tw * 1.5, 5, 0, 0, TAU); c.fill();
    Art.trunk(c, cx, base, o.tw, o.th, tr, r);
    c.save(); c.strokeStyle = U.rgba(U.darken(tr, .4), .35); c.lineWidth = 1.5; c.lineCap = 'round';
    for (i = 0; i < 5; i++) { var by = base - o.th * (.2 + i * .13), bx = cx + (r() - .5) * o.tw * .5; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 2, by - 8, bx - 1, by - 15); c.stroke(); }
    c.restore();
    if (o.hollow) {
      var hw = o.hollow, hp = new Path2D();
      hp.moveTo(cx - hw, base - 3); hp.bezierCurveTo(cx - hw, base - hw * 3.4, cx + hw, base - hw * 3.4, cx + hw, base - 3); hp.closePath();
      c.fillStyle = '#5B3A29'; c.fill(hp); c.strokeStyle = '#8A5C36'; c.lineWidth = 2; c.stroke(hp);
    }
    for (i = 0; i < o.blobs.length; i++) {
      b = o.blobs[i];
      var col = i % 2 ? U.lighten(o.col, .12) : o.col;
      var p = U.blob(cx + b[0], base + b[1], b[2], b[2] * .9, 10, .07, r);
      Art.crayon(c, p, { fill: col, box: [cx + b[0] - b[2], base + b[1] - b[2], b[2] * 2, b[2] * 2], outline: U.darken(o.col, .34), lw: 2.4, shade: .9, ang: 25, rnd: r });
    }
    c.save(); c.strokeStyle = U.rgba(U.darken(o.col, .42), .32); c.lineWidth = 1.6; c.lineCap = 'round';
    for (i = 0; i < o.blobs.length * 5; i++) {
      b = o.blobs[i % o.blobs.length];
      var a = r() * TAU, d = r() * b[2] * .7, lx = cx + b[0] + cos(a) * d, ly = base + b[1] + sin(a) * d * .9;
      c.beginPath(); c.arc(lx, ly, 5 + r() * 4, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    }
    c.restore();
    if (o.heart) {      // a tree filled with heart-shaped leaves
      for (i = 0; i < 64; i++) {
        b = o.blobs[i % o.blobs.length];
        var ha = r() * TAU, hd = Math.sqrt(r()) * b[2] * .86, hc = HEARTS[Math.floor(r() * HEARTS.length)];
        c.save(); c.translate(cx + b[0] + cos(ha) * hd, base + b[1] + sin(ha) * hd * .9); c.rotate((r() - .5) * .9);
        Art.heart(c, 0, 0, 4.6 + r() * 3.6, hc, U.darken(hc, .22));
        c.restore();
      }
    }
  }
  function treeSprite(id) {
    var T = TREES[id];
    return Art.get('f-tree-' + id, T.w, T.h, function (c) { paintTree(c, T.w / 2, T.h - 6, T); }, 1.5);
  }
  function houseSprite(key, roof, ladder) {
    return Art.get('f-th-' + key, 84, 140, function (c) {
      var r = U.rng(key.charCodeAt(0) + 2), p, i;
      c.translate(42, 72);
      c.lineCap = 'round';
      if (ladder) {
        c.strokeStyle = '#A87648'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(-19, 5); c.lineTo(-20, 64); c.moveTo(-7, 5); c.lineTo(-6, 64); c.stroke();
        c.lineWidth = 2.2;
        for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-19.5, 13 + i * 9.5); c.lineTo(-6.5, 13 + i * 9.5); c.stroke(); }
      }
      c.strokeStyle = '#9A6B43'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-27, 5); c.lineTo(-9, 20); c.moveTo(27, 5); c.lineTo(9, 20); c.stroke();
      p = rr(-35, -2, 70, 8, 3);
      Art.crayon(c, p, { fill: '#C9935E', box: [-35, -2, 70, 8], outline: '#8A5C36', lw: 2, shade: .5, rnd: r, n: 8 });
      p = rr(-23, -37, 46, 36, 4);
      Art.crayon(c, p, { fill: '#F6D3A2', box: [-23, -37, 46, 36], outline: '#B07A4A', lw: 2.2, shade: .8, rnd: r, n: 14, ang: 88 });
      c.strokeStyle = 'rgba(160,110,60,.3)'; c.lineWidth = 1.2;
      for (i = -11; i <= 11; i += 11) { c.beginPath(); c.moveTo(i, -35); c.lineTo(i, -3); c.stroke(); }
      p = new Path2D(); p.moveTo(-32, -33); p.quadraticCurveTo(-14, -58, 0, -65); p.quadraticCurveTo(14, -58, 32, -33); p.quadraticCurveTo(0, -39, -32, -33); p.closePath();
      Art.crayon(c, p, { fill: roof, box: [-32, -65, 64, 32], outline: U.darken(roof, .35), lw: 2.2, shade: .9, rnd: r, n: 16 });
      c.strokeStyle = '#B07A4A'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -65); c.lineTo(0, -76); c.stroke();
      c.fillStyle = '#FFC967'; c.beginPath(); c.moveTo(0, -77); c.lineTo(11, -73); c.lineTo(0, -69); c.closePath(); c.fill();
    }, 2);
  }
  function logSprite() {
    return Art.get('f-log', 104, 56, function (c) {
      var r = U.rng(27), p, i;
      c.translate(52, 53);
      p = rr(-34, -34, 82, 32, 15);
      Art.crayon(c, p, { fill: '#B98556', box: [-34, -34, 82, 32], outline: '#8A5C36', lw: 2.4, shade: .9, rnd: r, n: 22, ang: 4 });
      c.strokeStyle = 'rgba(110,70,40,.4)'; c.lineWidth = 1.5; c.lineCap = 'round';
      for (i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-14 + i * 13, -28 + (i % 2) * 5); c.lineTo(-6 + i * 13, -27 + (i % 2) * 5); c.stroke(); }
      p = new Path2D(); p.ellipse(-33, -18, 13, 16.5, 0, 0, TAU);
      Art.crayon(c, p, { fill: '#EBC898', box: [-46, -35, 26, 34], outline: '#8A5C36', lw: 2.2, shade: .5, rnd: r, n: 8 });
      c.fillStyle = '#5B3A29'; c.beginPath(); c.ellipse(-33, -17, 8.5, 11.5, 0, 0, TAU); c.fill();
      p = U.blob(14, -34, 22, 6, 9, .12, r);
      Art.crayon(c, p, { fill: '#8FD49A', box: [-8, -41, 44, 13], outline: '#5FAE78', lw: 1.6, shade: .5, rnd: r, n: 8 });
      Art.mushroom(c, 34, -33, .42, '#FF8FA8', { rnd: r });
    }, 2);
  }
  function pondSprite() {
    return Art.get('f-pond', 140, 62, function (c) {
      var r = U.rng(19), i;
      var p = U.blob(70, 31, 64, 25, 12, .05, r);
      var g = c.createLinearGradient(0, 6, 0, 56);
      g.addColorStop(0, '#D2F2FF'); g.addColorStop(1, '#86CFEF');
      c.fillStyle = g; c.fill(p);
      c.save(); c.clip(p);
      c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(52, 19, 34, 6, -.08, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,240,190,.35)'; c.beginPath(); c.ellipse(92, 42, 30, 6, 0, 0, TAU); c.fill();
      c.restore();
      c.strokeStyle = '#6FB5D9'; c.lineWidth = 2.4; c.globalAlpha = .8; c.stroke(p); c.globalAlpha = 1;
      var pads = [[24, 43, 9], [118, 21, 8], [104, 48, 7]];
      for (i = 0; i < pads.length; i++) {
        c.fillStyle = '#7FD49C'; c.strokeStyle = '#4FA36D'; c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(pads[i][0], pads[i][1], pads[i][2], pads[i][2] * .5, 0, .5, TAU - .2); c.lineTo(pads[i][0], pads[i][1]); c.closePath(); c.fill(); c.stroke();
      }
      c.save(); c.translate(24, 40); Art.flowerHead(c, 'star', 3.4, '#FFB6D9', { rnd: r }); c.restore();
      c.strokeStyle = '#5FAE78'; c.lineWidth = 2.2; c.lineCap = 'round';
      for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(128 + i * 3, 36); c.quadraticCurveTo(130 + i * 4, 18, 127 + i * 5, 6 + i * 3); c.stroke(); }
      c.fillStyle = '#9A6B43'; c.beginPath(); c.ellipse(128, 9, 2.6, 6, .1, 0, TAU); c.fill();
    }, 1.5);
  }
  function mushSprite(cap, seed) {
    return Art.get('f-mush-' + cap + seed, 52, 58, function (c) { Art.mushroom(c, 26, 56, 1.1, cap, { rnd: U.rng(seed) }); }, 2);
  }
  function blanketSprite() {
    return Art.get('f-blanket', 204, 70, function (c) {
      var r = U.rng(61), i;
      c.translate(102, 35);
      var p = U.blob(0, 0, 98, 31, 14, .03, r);
      c.fillStyle = '#FFF6E4'; c.fill(p);
      c.save(); c.clip(p);
      c.fillStyle = 'rgba(242,84,91,.42)';
      for (i = -100; i < 100; i += 22) c.fillRect(i, -34, 11, 68);
      for (i = -33; i < 34; i += 13) c.fillRect(-100, i, 200, 6.5);
      Art.hatch(c, -100, -32, 200, 64, '#E8D9BD', { n: 40, ang: 10, jit: 14, a0: .1, a1: .25, len0: .1, len1: .3, rnd: r });
      c.restore();
      Art.pencil(c, p, '#D9697A', 2.4, r);
    }, 1.5);
  }
  function basketSprite() {
    return Art.get('f-basket', 52, 52, function (c) {
      var r = U.rng(71), p, i;
      c.translate(26, 48);
      c.strokeStyle = '#A8763F'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-15, -20); c.bezierCurveTo(-15, -46, 15, -46, 15, -20); c.stroke();
      c.strokeStyle = '#D9A774'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#FFF6E4'; c.strokeStyle = '#D9697A'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-18, -20); c.quadraticCurveTo(-8, -30, 0, -22); c.quadraticCurveTo(9, -31, 18, -20); c.closePath(); c.fill(); c.stroke();
      c.save(); c.translate(-6, -22); c.scale(.62, .62); c.drawImage(fruitSprite('apple').c, -17, -21, 34, 38); c.restore();
      c.save(); c.translate(7, -23); c.scale(.6, .6); c.drawImage(fruitSprite('pear').c, -17, -21, 34, 38); c.restore();
      p = new Path2D(); p.moveTo(-21, -21); p.lineTo(21, -21); p.quadraticCurveTo(19, -3, 14, 0); p.lineTo(-14, 0); p.quadraticCurveTo(-19, -3, -21, -21); p.closePath();
      Art.crayon(c, p, { fill: '#E3B273', box: [-21, -21, 42, 21], outline: '#A8763F', lw: 2.2, shade: .8, rnd: r, n: 12, ang: 45 });
      c.save(); c.clip(p); c.strokeStyle = 'rgba(150,100,50,.45)'; c.lineWidth = 1.4;
      for (i = -24; i < 26; i += 7) { c.beginPath(); c.moveTo(i, -22); c.lineTo(i + 8, 1); c.moveTo(i + 8, -22); c.lineTo(i, 1); c.stroke(); }
      c.restore();
    }, 2);
  }

  // the tiny home: five big pieces (centre-origin paths, offsets from the bottom-centre of the house)
  var PIECES = [
    { id: 'walls', w: 76, h: 46, dx: 0, dy: -23, col: '#FF9CC8', zo: 0, ang: 2,
      path: function () { return rr(-38, -23, 76, 46, 6); },
      deco: function (c) { c.strokeStyle = 'rgba(190,70,130,.3)'; c.lineWidth = 1.6; c.lineCap = 'round'; for (var i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-33, i * 11.5); c.lineTo(33, i * 11.5); c.stroke(); } } },
    { id: 'chimney', w: 18, h: 30, dx: 27, dy: -79, col: '#7EDDC0', zo: 1,
      path: function () { return rr(-9, -15, 18, 30, 3); },
      deco: function (c) { c.fillStyle = '#5CC4A4'; c.fill(rr(-10.5, -16, 21, 7, 3)); } },
    { id: 'roof', w: 104, h: 46, dx: 0, dy: -66, col: '#A789F5', zo: 2, ang: 60,
      path: function () { var p = new Path2D(); p.moveTo(-52, 22); p.quadraticCurveTo(-28, -4, 0, -23); p.quadraticCurveTo(28, -4, 52, 22); p.quadraticCurveTo(0, 15, -52, 22); p.closePath(); return p; },
      deco: function (c) { c.strokeStyle = 'rgba(90,60,180,.35)'; c.lineWidth = 1.8; c.lineCap = 'round'; var i, k; for (k = 0; k < 3; k++) for (i = -(k + 1); i <= k + 1; i++) { c.beginPath(); c.arc(i * 12, -10 + k * 11, 6, .15 * Math.PI, .85 * Math.PI); c.stroke(); } } },
    { id: 'door', w: 22, h: 32, dx: -16, dy: -16, col: '#FFC967', zo: 3,
      path: function () { var p = new Path2D(); p.moveTo(-11, 16); p.lineTo(-11, -5); p.bezierCurveTo(-11, -20, 11, -20, 11, -5); p.lineTo(11, 16); p.closePath(); return p; },
      deco: function (c) { c.fillStyle = '#C98A1E'; c.beginPath(); c.arc(6, 3, 2, 0, TAU); c.fill(); Art.heart(c, 0, -6, 3.4, '#FF8FC4'); } },
    { id: 'window', w: 26, h: 26, dx: 18, dy: -27, col: '#FFF4DF', zo: 3,
      path: function () { var p = new Path2D(); p.arc(0, 0, 13, 0, TAU); return p; },
      deco: function (c) { c.fillStyle = '#8FD8FF'; c.beginPath(); c.arc(0, 0, 8.6, 0, TAU); c.fill(); c.strokeStyle = '#D9B48A'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8.6, 0); c.lineTo(8.6, 0); c.moveTo(0, -8.6); c.lineTo(0, 8.6); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-3.6, -3.8, 2.4, 1.5, -.6, 0, TAU); c.fill(); } }
  ];
  function pieceSprite(d) {
    return Art.get('f-piece-' + d.id, d.w + 14, d.h + 14, function (c) {
      var r = U.rng(d.id.length * 5 + 3), p = d.path();
      c.translate((d.w + 14) / 2, (d.h + 14) / 2);
      Art.crayon(c, p, { fill: d.col, box: [-d.w / 2, -d.h / 2, d.w, d.h], outline: U.darken(d.col, d.id === 'window' ? .28 : .35), lw: 2.6, shade: .9, rnd: r, ang: d.ang || 70 });
      if (d.deco) d.deco(c, r);
    }, 2);
  }

  // ---------------------------------------------------------------- scenery
  function paintBg(c, W, Hh, gy) {
    var r = U.rng(41), k, x, p;
    Art.wash(c, 0, 0, W, gy + 60, [[0, '#FFDFA0'], [.3, '#FFEFC2'], [.68, '#E9F4C8'], [1, '#CBEAB2']], { rnd: r, blobs: 20 });
    Art.putGlow(c, '#FFF6C8', W * .74, Hh * .05, 320, .95, false);
    function row(y0, col, n, a, seed, big) {
      var q = U.rng(seed), fn = Art.hillFn(y0, 26, seed, W), tx;
      c.save(); c.globalAlpha = a;
      c.strokeStyle = U.darken(col, .2); c.lineCap = 'round';
      for (x = 14; x < W; x += W / n) { tx = x + (q() - .5) * 16; c.lineWidth = 3 + q() * 3 + big; c.beginPath(); c.moveTo(tx, fn(tx) + 4); c.lineTo(tx + (q() - .5) * 6, gy + 34); c.stroke(); }
      c.fillStyle = col;
      for (x = -10; x < W + 24; x += 19 + q() * 9) { c.beginPath(); c.arc(x, fn(x) + (q() - .5) * 14, 20 + q() * 15 + big * 2, 0, TAU); c.fill(); }
      c.restore();
    }
    row(gy - 128, '#DCEFC6', 10, .85, 3, 0);
    row(gy - 88, '#C4E5B6', 8, .92, 7, 1);
    row(gy - 44, '#A9D9A6', 6, 1, 9, 2);
    // leafy canopy peeking in from above (a gap is left for the low sun)
    for (k = 0; k < 10; k++) {
      var lx = k / 9 * W + (r() - .5) * 18, lr = 32 + r() * 20;
      if (lx > W * .56 && lx < W * .9) continue;
      p = U.blob(lx, -10 + r() * 8, lr, lr * .8, 9, .08, r);
      Art.crayon(c, p, { fill: k % 2 ? '#9BD79A' : '#8ACB8E', box: [lx - lr, -lr, lr * 2, lr * 2], outline: '#6FB57C', lw: 2, shade: .6, rnd: r, ang: 30 });
    }
    var gfn = Art.hillFn(gy + 18, 12, 14, W);
    Art.hills(c, W, gfn, Hh, '#C2E9A6', '#8FD39B', { rnd: r, n: 120, hatchH: Hh - gy, line: '#7CC68A', lineA: .6 });
    // dappled afternoon light
    for (k = 0; k < 10; k++) {
      c.save(); c.translate(r() * W, gy + 44 + r() * (Hh - gy - 60)); c.scale(1, .4);
      Art.putGlow(c, '#FFF7C4', 0, 0, 46 + r() * 60, .4, false); c.restore();
    }
    c.save();
    c.globalAlpha = .5; c.strokeStyle = '#FBEBC8'; c.lineWidth = 30; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W * .46, Hh + 10); c.bezierCurveTo(W * .16, Hh * .92, W * .78, Hh * .8, W * .5, gy + 62); c.stroke();
    c.restore();
    Art.grass(c, 0, gy + 28, W, '#6FC487', 56, 10, r);
    for (k = 0; k < 36; k++) Art.grass(c, r() * W, gy + 40 + r() * (Hh - gy - 50), 22, r() < .5 ? '#6FC487' : '#8FDCA8', 4, 9, r);
    for (k = 0; k < 16; k++) Art.leaf(c, r() * W, gy + 44 + r() * (Hh - gy - 56), 9 + r() * 5, r() * TAU, LEAVES[2 + Math.floor(r() * 2)], { rnd: r, fat: .4 });
    for (k = 0; k < 22; k++) { c.fillStyle = U.pick(['#FFFFFF', '#FFE08A', '#FFB6D9']); c.globalAlpha = .8; c.beginPath(); c.arc(r() * W, gy + 40 + r() * (Hh - gy - 50), 1.6 + r() * 1.4, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // tiny glowing mushrooms tucked in the grass
    var tiny = [[18, .665, '#FFB36B'], [372, .7, '#C9A5FF'], [300, .975, '#FF8FA8'], [92, .99, '#C9A5FF'], [190, .705, '#FF8FA8']];
    for (k = 0; k < tiny.length; k++) {
      Art.putGlow(c, U.lighten(tiny[k][2], .4), tiny[k][0], Hh * tiny[k][1] - 8, 20, .7, false);
      Art.mushroom(c, tiny[k][0], Hh * tiny[k][1], .36, tiny[k][2], { rnd: r });
    }
    Art.paper(c, W, Hh, .05);
  }
  function paintFg(c) {
    var r = U.rng(51), W = G.W;
    Art.leaf(c, 2, 62, 46, -1.25, '#5FBE7E', { rnd: r, fat: .3 });
    Art.leaf(c, 4, 62, 34, -.75, '#7FD49C', { rnd: r, fat: .32 });
    Art.leaf(c, W - 2, 62, 46, -Math.PI + 1.25, '#5FBE7E', { rnd: r, fat: .3 });
    Art.leaf(c, W - 4, 62, 34, -Math.PI + .75, '#7FD49C', { rnd: r, fat: .32 });
    Art.grass(c, 0, 62, W, '#4FA36D', 44, 13, r);
  }
  function paintRays(c, W, h) {
    for (var i = 0; i < 5; i++) {
      var x0 = W * (.44 + i * .17), wT = 14 + i * 5, wB = 64 + i * 12, dx = -180 - i * 14;
      c.beginPath(); c.moveTo(x0, -10); c.lineTo(x0 + wT, -10); c.lineTo(x0 + dx + wB, h); c.lineTo(x0 + dx, h); c.closePath();
      c.fillStyle = 'rgba(255,247,205,' + (.24 - i * .025) + ')'; c.fill();
    }
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.55, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(0, 0, W, h);
    c.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- trees (tap one: curious eyes peek out)
  function TreeEnt(world, id, x, base) {
    var T = TREES[id], i, cy = 0;
    this.w = world; this.id = id; this.T = T; this.x = x; this.y = base; this.z = base; this.spr = treeSprite(id);
    for (i = 0; i < T.blobs.length; i++) cy += T.blobs[i][1];
    this.hy = -cy / T.blobs.length;
    this.r = id === 'B' ? 80 : 56; this.sq = { v: 0, vel: 0 }; this.t = U.rand(9); this.eyes = null; this.wig = 0;
  }
  TreeEnt.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 120, 7, Math.min(dt, 1 / 30));
    if (this.eyes) { this.eyes.t += dt; if (this.eyes.t > 2.8) this.eyes = null; }
  };
  TreeEnt.prototype.draw = function (c) {
    var T = this.T, w = this.w, q = this.sq.v, i;
    var rot = sin(this.t * .9) * .008 + q * .02 + (this.wig > 0 ? sin(this.t * 20) * .012 * Math.min(1, this.wig) : 0);
    c.save(); c.translate(this.x, this.y); c.rotate(rot); c.scale(1 + q * .02, 1 - q * .025);
    c.drawImage(this.spr.c, -T.w / 2, -T.h + 6, T.w, T.h);
    if (T.heart) {
      var gl = w.heartGlow, hy = -this.hy;
      Art.putGlow(c, '#FFD3E6', 0, hy - 10, 150, .07 + gl * .3 + sin(this.t * 1.6) * .03, true);
      for (i = 0; i < 9; i++) {      // a few leaves twinkle
        var b = T.blobs[i % T.blobs.length], ph = this.t * (1.3 + i * .17) + i * 2.1, tw = .5 + .5 * sin(ph);
        c.save(); c.translate(b[0] + cos(i * 2.4) * b[2] * .55, b[1] + sin(i * 1.7) * b[2] * .5); c.rotate(sin(ph * .5) * .3);
        c.globalAlpha = .35 + (.25 + gl * .4) * tw;
        H.shape(c, 'heart', 6.5 + tw * (2 + gl * 3), HEARTS[i % HEARTS.length], 0);
        c.restore();
      }
    }
    if (this.eyes) {
      var e = this.eyes, a = Math.min(1, e.t * 6, (2.8 - e.t) * 4);
      drawPeek(c, e.dx, e.dy, e.t + 1, a, 1.15, 'rgba(46,96,70,.72)');
      if (e.two) drawPeek(c, e.dx2, e.dy2, e.t + 2.2, a * U.clamp((e.t - .5) * 4, 0, 1), .9, 'rgba(46,96,70,.72)');
    }
    c.restore();
  };
  TreeEnt.prototype.tap = function (x, y, w) {
    this.sq.vel += 3;
    P.burst('leaf', x, y, 6, { a0: .2, a1: 2.9, s0: 20, s1: 70, g: 40, drag: .8, colors: LEAVES, z0: 4, z1: 6, l0: 1.2, l1: 2.2, wob: 24 });
    G.wonder(.4);
    if (this.T.heart) { w.heartShake(); return; }
    var k = U.randi(0, 1), b = this.T.eyes[k], b2 = this.T.eyes[1 - k];      // places no other tree is hiding
    this.eyes = { t: 0, dx: b[0] + U.rand(-5, 5), dy: b[1] + U.rand(-4, 4), two: U.chance(.5), dx2: b2[0], dy2: b2[1] };
    H.A.blip({ f0: 392, f1: 360, dur: .2, vol: .13, type: 'sine' });
    H.A.blip({ f0: 330, f1: 300, dur: .42, vol: .13, type: 'sine', delay: .26 });
    H.Save.secret('treeEyes');
    var h = w.hannah; h.lookAt(this.x + b[0], this.y + b[1]); if (!h.busy() && h.mode === 'ground') h.play('curious');
  };

  // miniature treehouse: tap → the window lights up and somebody opens the door
  function TreeHouse(x, y, key, roof, ladder, z) {
    this.x = x; this.y = y; this.z = z; this.r = 36; this.hy = 24; this.spr = houseSprite(key, roof, ladder);
    this.on = false; this.lit = 0; this.open = { v: 0, vel: 0 }; this.openT = 0; this.sq = { v: 0, vel: 0 }; this.t = U.rand(9); this.wig = 0;
    this.isTH = true; this.fur = key === 'a' ? '#7EC8F2' : '#E0935A';
  }
  TreeHouse.prototype.update = function (dt) {
    var sdt = Math.min(dt, 1 / 30);
    this.t += dt; U.spring(this.sq, 0, 170, 8, sdt);
    if (this.openT > 0) this.openT -= dt;
    U.spring(this.open, this.openT > 0 ? 1 : 0, 90, 12, sdt);
    this.lit = U.approach(this.lit, this.on ? 1 : 0, 5, dt);
  };
  TreeHouse.prototype.draw = function (c) {
    var q = this.sq.v, op = U.clamp(this.open.v, 0, 1), lit = this.lit, p;
    c.save(); c.translate(this.x, this.y);
    c.rotate(this.wig > 0 ? sin(this.t * 22) * .06 * Math.min(1, this.wig) : 0); c.scale(1 + q * .1, 1 - q * .1);
    c.drawImage(this.spr.c, -42, -72, 84, 140);
    c.fillStyle = U.mix('#8FBFE0', '#FFE38A', lit); c.beginPath(); c.arc(11, -20, 6.8, 0, TAU); c.fill();
    c.strokeStyle = '#B07A4A'; c.lineWidth = 2; c.stroke();
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(4.5, -20); c.lineTo(17.5, -20); c.moveTo(11, -26.5); c.lineTo(11, -13.5); c.stroke();
    if (lit > .04) Art.putGlow(c, '#FFE9A8', 11, -20, 17, lit * .6, true);
    p = new Path2D(); p.moveTo(-17, -1); p.lineTo(-17, -13); p.bezierCurveTo(-17, -23, -3, -23, -3, -13); p.lineTo(-3, -1); p.closePath();
    c.fillStyle = '#6B4530'; c.fill(p);
    if (op > .05) {      // the little resident says hello
      c.save(); c.clip(p); c.translate(-10, -9 + (1 - op) * 15);
      c.fillStyle = this.fur; c.beginPath(); c.arc(0, 0, 6.2, 0, TAU); c.arc(-4.4, -5, 2.4, 0, TAU); c.arc(4.4, -5, 2.4, 0, TAU); c.fill();
      Art.face(c, 0, -.5, .52, { mood: 'smile', blink: (this.t % 2.2) < .12 ? 1 : 0 });
      c.restore();
    }
    c.save(); c.translate(-17, 0); c.scale(1 - op * .82, 1);
    p = new Path2D(); p.moveTo(0, -1); p.lineTo(0, -13); p.bezierCurveTo(0, -23, 14, -23, 14, -13); p.lineTo(14, -1); p.closePath();
    c.fillStyle = '#E58A4E'; c.fill(p); c.strokeStyle = '#A8582A'; c.lineWidth = 1.6; c.stroke(p);
    c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(10.5, -9, 1.5, 0, TAU); c.fill();
    c.restore();
    c.restore();
  };
  TreeHouse.prototype.light = function (on) { this.on = on; };
  TreeHouse.prototype.tap = function () {
    this.sq.vel += 4; this.on = !this.on; this.openT = 2.6;
    H.A.sfx('knock', { vol: .6 }); H.A.tone('cel', U.randi(8, 12), .45, H.A.now() + .3);
    P.burst('spark', this.x + 11, this.y - 20, 6, { s0: 30, s1: 90, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
    H.Save.secret('treehouse'); G.wonder(.5);
  };

  // ---------------------------------------------------------------- hiding places
  function Spot(world, spr, x, y, o) {
    this.w = world; this.spr = spr; this.x = x; this.y = y; this.r = o.r; this.hy = o.hy; this.z = o.z;
    this.ex = o.ex || 0; this.ey = o.ey; this.ears = o.ears; this.has = false; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.t = U.rand(9);
    this.peekT = 0;
  }
  Spot.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30));
    if (this.peekT > 0) this.peekT -= dt;
    if (this.wig > 0 && this.has) this.peekT = Math.max(this.peekT, .5);
  };
  Spot.prototype.peek = function () {
    if (!this.has) return 0;
    var ph = (this.t * .2) % 1, a = ph < .3 ? Math.min(1, ph * 12, (.3 - ph) * 12) : 0;
    return Math.max(a, U.clamp(this.peekT * 3, 0, 1));
  };
  Spot.prototype.draw = function (c) {
    var a = this.peek(), q = this.sq.v, k;
    var rot = this.wig > 0 ? sin(this.t * 24) * .07 * Math.min(1, this.wig) : 0;
    c.save(); c.translate(this.x, this.y);
    if (a > 0 && this.ears) {      // two soft ear tips give the bunny away
      for (k = -1; k <= 1; k += 2) {
        c.save(); c.translate(this.ears[0] + k * 6.5, this.ears[1] + (1 - a) * 22); c.rotate(k * .16 + sin(this.t * 7 + k) * .07 * a);
        c.fillStyle = '#FFF6EA'; c.strokeStyle = '#C9A27C'; c.lineWidth = 1.8;
        c.beginPath(); c.ellipse(0, -9, 5, 13, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#FFB6D9'; c.beginPath(); c.ellipse(0, -9, 2.2, 8.5, 0, 0, TAU); c.fill();
        c.restore();
      }
    }
    if (this.spr) { c.rotate(rot); c.scale(1 + q * .12, 1 - q * .12); c.drawImage(this.spr.c, -this.spr.w / 2, -this.spr.h, this.spr.w, this.spr.h); }
    if (a > 0) drawPeek(c, this.ex, this.ey, this.t, a, 1);
    c.restore();
  };
  Spot.prototype.tap = function (x, y, w) {
    this.sq.vel += 4; this.wig = .8;
    P.burst('leaf', this.x, this.y - this.hy, 5, { a0: -2.6, a1: -.5, s0: 40, s1: 100, g: 160, colors: LEAVES, z0: 3, z1: 5 });
    if (this.has) { w.revealBunny(this); return; }
    H.A.sfx('tap'); H.A.tone('mar', U.randi(4, 9), .4);
    if (U.chance(.45)) { var bf = new H.Butterfly(this.x, this.y - this.hy - 8); bf.area = w.flutter; bf.pickTarget(); w.addButterfly(bf); }
    G.wonder(.2);
  };

  // ---------------------------------------------------------------- pond
  function Pond(world, x, y) { this.w = world; this.x = x; this.y = y; this.r = 60; this.hy = 0; this.z = y - 40; this.rip = []; this.t = 0; this.wig = 0; this.spr = pondSprite(); }
  Pond.prototype.hit = function (px, py) { var dx = (px - this.x) / 68, dy = (py - this.y) / 28; return Math.sqrt(dx * dx + dy * dy); };
  Pond.prototype.update = function (dt) {
    this.t += dt;
    for (var i = this.rip.length - 1; i >= 0; i--) { this.rip[i].t += dt; if (this.rip[i].t > 1.2) this.rip.splice(i, 1); }
  };
  Pond.prototype.ripple = function (x, y, n) {
    for (var i = 0; i < (n || 2); i++) this.rip.push({ x: x, y: y, t: -i * .18, c: U.rainbow[(Math.floor(this.t * 3) + i * 2) % 7] });
  };
  Pond.prototype.draw = function (c) {
    Art.put(c, this.spr, this.x, this.y, .5, .5);
    for (var i = 0; i < this.rip.length; i++) {
      var rp = this.rip[i], u = rp.t / 1.2;
      if (u < 0) continue;
      c.save(); c.globalAlpha = (1 - u) * .85; c.strokeStyle = rp.c; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(rp.x, rp.y, 6 + u * 36, 2.4 + u * 12, 0, 0, TAU); c.stroke(); c.restore();
    }
  };
  Pond.prototype.tap = function (px, py, w) {
    this.ripple(U.clamp(px, this.x - 40, this.x + 40), U.clamp(py, this.y - 10, this.y + 12), 3);
    H.A.sfx('ripple'); H.A.tone('cel', U.randi(6, 11), .35);
    P.burst('drop', px, py - 4, 5, { a0: -2.4, a1: -.7, s0: 60, s1: 130, g: 300, colors: ['#BFE9FF', '#fff'], z0: 2.5, z1: 4, l0: .4, l1: .7 });
    w.pondTapped(); G.wonder(.3);
  };
  // ducks float: a little water line hides their feet
  function floatDraw(c) {
    FDRAW.call(this, c);
    if (!this.onWater || this.pop < .5) return;
    var s = this.s, K = this.K, wy = this.y + 1 + sin(this.t * 1.6) * .8;
    c.save();
    c.fillStyle = '#B4E3F7'; c.beginPath(); c.ellipse(this.x, wy, K.w * .36 * s, 4.6 * s, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(this.x, wy, K.w * (.42 + .04 * sin(this.t * 2)) * s, 5.6 * s, 0, .15 * Math.PI, .85 * Math.PI); c.stroke();
    c.restore();
  }

  // ---------------------------------------------------------------- fruit
  function Fruit(world, kind, x, y, z) {
    this.w = world; this.kind = kind; this.x = x; this.y = y; this.bx = x; this.by = y; this.r = 34; this.hy = 0; this.holdDy = 0;
    this.drag = true; this.k = { v: 1, vel: 0 }; this.kT = 1; this.t = U.rand(9); this.z0 = z; this.z = z; this.away = false; this.arc = 0;
    this.wig = 0; this.sq = { v: 0, vel: 0 }; this.n = 0;
  }
  Fruit.prototype.update = function (dt) {
    var sdt = Math.min(dt, 1 / 30);
    this.t += dt; U.spring(this.k, this.kT, 120, 11, sdt); U.spring(this.sq, 0, 170, 8, sdt);
    this.z = (this.held || this.away) ? 9200 : this.z0;
    this.noTouch = this.away; this.drag = !this.away;
  };
  Fruit.prototype.draw = function (c) {
    var k = Math.max(0, this.k.v); if (k < .03) return;
    var spr = fruitSprite(this.kind), hang = !this.held && !this.away;
    var rot = hang ? sin(this.t * 1.6) * .1 + (this.wig > 0 ? sin(this.t * 22) * .22 * Math.min(1, this.wig) : 0) : sin(this.t * 9) * .1;
    c.save(); c.translate(this.x, this.y - 16 - sin(this.arc * Math.PI) * 64);
    c.rotate(rot); c.scale(k * (1 + this.sq.v * .15), k * (1 - this.sq.v * .15));
    c.drawImage(spr.c, -17, -5, 34, 38);
    c.restore();
  };
  Fruit.prototype.tap = function (x, y, w) { if (!this.away) w.eat(this, w.bear, true); };
  Fruit.prototype.onDrop = function (w) {
    var t = w.fruitTarget(this.x, this.y);
    if (t) { w.eat(this, t, false); return true; }
    return false;                       // the branch gently takes it back
  };

  function FlyFruit(kind, x0, y0, tgt, done) { this.kind = kind; this.x0 = x0; this.y0 = y0; this.tgt = tgt; this.done = done; this.t = 0; this.x = x0; this.y = y0; this.z = 9300; this.r = 0; }
  FlyFruit.prototype.update = function (dt) {
    this.t += dt / .65;
    var u = Math.min(1, this.t), p = this.tgt();
    this.x = U.lerp(this.x0, p[0], u); this.y = U.lerp(this.y0, p[1], u) - sin(u * Math.PI) * 54;
    if (u >= 1) { this.dead = true; if (this.done) this.done(); }
  };
  FlyFruit.prototype.draw = function (c) {
    var s = fruitSprite(this.kind);
    c.save(); c.translate(this.x, this.y); c.rotate(this.t * 5); c.drawImage(s.c, -13, -15, 26, 29); c.restore();
  };

  // ---------------------------------------------------------------- glowing mushrooms (tiny trampolines)
  function Mush(world, x, y, s, cap, seed) {
    this.w = world; this.x = x; this.y = y; this.s = s; this.cap = cap; this.spr = mushSprite(cap, seed);
    this.r = 34; this.hy = 20 * s; this.sq = { v: 0, vel: 0 }; this.glow = 0; this.t = U.rand(9); this.wig = 0; this.isMush = true;
  }
  Mush.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 130, 5.5, Math.min(dt, 1 / 30)); if (this.glow > 0) this.glow -= dt * .5; };
  Mush.prototype.draw = function (c) {
    var q = this.sq.v, s = this.s, a = .34 + .12 * sin(this.t * 2.2) + Math.max(0, this.glow) * .4;
    Art.putGlow(c, U.lighten(this.cap, .3), this.x, this.y - 30 * s, 50 * s, a, false);
    c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 24) * .07 * Math.min(1, this.wig) : 0);
    c.scale(s * (1 + q * .2), s * (1 - q * .26));
    c.drawImage(this.spr.c, -26, -56, 52, 58);
    c.restore();
    Art.putGlow(c, '#FFFFFF', this.x - 4 * s, this.y - 36 * s, 16 * s, (.2 + .15 * sin(this.t * 3.1)) + Math.max(0, this.glow) * .3, true);
  };
  Mush.prototype.boing = function (k) {
    this.sq.vel += 7 * (k || 1); this.glow = 1.6;
    H.A.sfx('boing', { pitch: U.randi(0, 4) });
    P.burst('dot', this.x, this.y - 40 * this.s, 6, { a0: -2.7, a1: -.45, s0: 40, s1: 120, g: 30, colors: [U.lighten(this.cap, .4), '#FFF6C8', '#fff'], z0: 2, z1: 4, l0: .6, l1: 1.2 });
  };
  Mush.prototype.tap = function (x, y, w) { this.boing(); G.wonder(.4); w.trampoline(this); };
  Mush.prototype.onGlow = function () { this.glow = 2.4; this.sq.vel += 3; };

  // ---------------------------------------------------------------- the tiny home
  function Piece(world, def, x, y) {
    this.w = world; this.def = def; this.x = x; this.y = y; this.r = 38; this.hy = 0; this.holdDy = 0;
    this.placed = false; this.moving = false; this.drag = true; this.free = true; this.sq = { v: 0, vel: 0 }; this.t = U.rand(9);
    this.hopK = 0; this.wig = 0; this.rot = U.rand(-.3, .3); this.spr = pieceSprite(def); this.z = y;
  }
  Piece.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30));
    if (this.held) this.rot = U.approach(this.rot, 0, 8, dt);
    this.z = this.placed ? this.w.site.y - 2 + this.def.zo * .1 : (this.held || this.moving) ? 9100 : this.y + this.def.h / 2;
  };
  Piece.prototype.draw = function (c) {
    var d = this.def, q = this.sq.v, w = this.w, lift = sin(this.hopK * Math.PI) * 70 + (this.held ? 6 : 0);
    if (!this.placed) { c.fillStyle = 'rgba(70,40,90,.13)'; c.beginPath(); c.ellipse(this.x, this.y + d.h / 2 + 2, d.w * .42, 4.5, 0, 0, TAU); c.fill(); }
    c.save(); c.translate(this.x, this.y - lift);
    c.rotate(this.rot + (this.wig > 0 ? sin(this.t * 24) * .09 * Math.min(1, this.wig) : 0));
    c.scale((1 + q * .12) * (this.held ? 1.08 : 1), (1 - q * .12) * (this.held ? 1.08 : 1));
    c.drawImage(this.spr.c, -this.spr.w / 2, -this.spr.h / 2, this.spr.w, this.spr.h);
    if (w.houseDone && d.id === 'window') {      // somebody is home
      c.fillStyle = 'rgba(255,224,130,' + (.75 + .15 * sin(this.t * 2.4)) + ')'; c.beginPath(); c.arc(0, 0, 8.4, 0, TAU); c.fill();
      c.strokeStyle = '#D9B48A'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8.6, 0); c.lineTo(8.6, 0); c.moveTo(0, -8.6); c.lineTo(0, 8.6); c.stroke();
      Art.putGlow(c, '#FFE9A8', 0, 0, 34, .6, true);
    }
    c.restore();
  };
  Piece.prototype.snap = function (dur, hop) {
    var self = this, s = this.w.site, d = this.def;
    if (this.placed || this.moving) return;
    this.moving = true; this.drag = false; this.noTouch = true;
    if (hop) { this.hopK = 0; G.tween(this, { hopK: 1 }, dur, U.ease.lin); H.A.sfx('whoosh', { vol: .35 }); }
    G.tween(this, { x: s.x + d.dx, y: s.y + d.dy, rot: 0 }, dur, hop ? U.ease.io2 : U.ease.outBack, function () {
      self.moving = false; self.placed = true; self.noTouch = false; self.hopK = 0; self.rot = 0; self.sq.vel += 5;
      H.A.sfx('place'); self.w.piecePlaced(self);
    });
  };
  Piece.prototype.tap = function (x, y, w) {
    if (this.placed) { w.houseTap(this); return; }
    this.sq.vel += 4; this.snap(.75, true);
  };
  Piece.prototype.onDrop = function (w) {
    var s = w.site, d = this.def;
    if (U.dist(this.x, this.y, s.x + d.dx, s.y + d.dy) < 90) { this.snap(.22, false); return true; }
    this.x = U.clamp(this.x, 28, G.W - 28); this.y = U.clamp(this.y, w.gy + 46, G.H - 24);
    return true;
  };
  // the faint outline that shows where the home will stand
  function Site(world, x, y) { this.w = world; this.x = x; this.y = y; this.r = 48; this.hy = 44; this.z = y - 3; this.t = 0; this.wig = 0; this.paths = []; for (var i = 0; i < PIECES.length; i++) this.paths.push(PIECES[i].path()); }
  Site.prototype.update = function (dt) { this.t += dt; };
  Site.prototype.draw = function (c) {
    var w = this.w, i, pc, d, near;
    if (w.houseDone) return;
    c.save(); c.translate(this.x, this.y);
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(0, 1, 60, 9, 0, 0, TAU); c.fill();
    c.setLineDash([5, 6]); c.lineCap = 'round'; c.lineWidth = 2.4; c.lineDashOffset = -this.t * 8;
    for (i = 0; i < w.pieces.length; i++) {
      pc = w.pieces[i]; if (pc.placed) continue;
      d = pc.def; near = pc.held && U.dist(pc.x, pc.y, this.x + d.dx, this.y + d.dy) < 90;
      c.save(); c.translate(d.dx, d.dy);
      c.fillStyle = U.rgba(d.col, near ? .5 : .16 + .06 * sin(this.t * 3 + i)); c.fill(this.paths[i]);
      c.strokeStyle = near ? '#FFFFFF' : U.rgba(U.darken(d.col, .1), .85); c.stroke(this.paths[i]);
      c.restore();
    }
    c.restore();
  };
  Site.prototype.tap = function (x, y, w) {      // tap the outline: the nearest piece hops home
    var best = null, bd = 1e9, i, pc;
    for (i = 0; i < w.pieces.length; i++) { pc = w.pieces[i]; if (pc.placed || pc.moving) continue; var dd = U.dist(pc.x, pc.y, this.x, this.y - 40); if (dd < bd) { bd = dd; best = pc; } }
    if (best) best.snap(.75, true);
  };

  // ---------------------------------------------------------------- picnic things
  function Basket(world, x, y) { this.w = world; this.x = x; this.y = y; this.r = 36; this.hy = 18; this.hidden = true; this.pop = 0; this.sq = { v: 0, vel: 0 }; this.t = 0; this.wig = 0; this.pri = true; this.spr = basketSprite(); }
  Basket.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); };
  Basket.prototype.draw = function (c) {
    if (this.pop < .02) return;
    var q = this.sq.v, k = this.pop, nudge = this.w.picnicDone ? 0 : Math.max(0, sin(this.t * 2.2)) * .04;
    c.save(); c.translate(this.x, this.y);
    c.fillStyle = 'rgba(70,40,90,.14)'; c.beginPath(); c.ellipse(0, 1, 20 * k, 4.5, 0, 0, TAU); c.fill();
    c.rotate(this.wig > 0 ? sin(this.t * 24) * .09 * Math.min(1, this.wig) : sin(this.t * 2.2) * .03);
    c.scale(k * (1 + q * .14 + nudge), k * (1 - q * .14 + nudge));
    c.drawImage(this.spr.c, -26, -48, 52, 52);
    c.restore();
  };
  Basket.prototype.tap = function (x, y, w) { this.sq.vel += 5; H.A.sfx('pick'); w.picnic(); };
  function Blanket(x, y, z) { this.x = x; this.y = y; this.z = z; this.r = 0; this.k = 0; this.fruit = 0; this.spr = blanketSprite(); }
  Blanket.prototype.draw = function (c) {
    if (this.k < .02) return;
    c.save(); c.translate(this.x, this.y); c.scale(this.k, this.k);
    c.drawImage(this.spr.c, -102, -35, 204, 70);
    if (this.fruit > .02) {
      var f = this.fruit, i, ps = [[-34, 12, 'apple'], [26, 16, 'pear'], [-4, 22, 'berry']];
      for (i = 0; i < ps.length; i++) { c.save(); c.translate(ps[i][0], ps[i][1]); c.scale(f * .7, f * .7); c.drawImage(fruitSprite(ps[i][2]).c, -17, -30, 34, 38); c.restore(); }
    }
    c.restore();
  };

  // ---------------------------------------------------------------- the forest itself
  H.defineWorld('forest', {
    hannaScale: .56, hello: 'wow',

    build: function () {
      var W = G.W, Hh = G.H, self = this, i, h = this.hannah;
      var gy = this.gy = Math.round(Hh * .5), ks = U.clamp(Hh / 800, .86, 1);
      this.floor = [Hh * .69, Hh * .95];
      this.groundY = function () { return gy + 16; };
      this.depth = function (y) { return U.lerp(.5, .62, U.clamp((y - self.floor[0]) / (self.floor[1] - self.floor[0]), 0, 1)) * ks; };
      this.flutter = [24, Hh * .32, W - 24, Hh * .86];
      this.helped = {}; this.nHelped = 0; this.picnicDone = false; this.picnicOn = false;
      this.heartGlow = .25; this.glowTarget = .25; this.glowHold = 0; this.leafFall = 0;
      this.peepT = 3; this.peepN = 0; this.hogT = 2; this.placed = 0; this.houseDone = false; this.bounceUntil = 0;
      this.bunny = null; this.bunnyFound = false; this.bird = null; this.extraMush = 0;
      this.pc = [212, Hh * .775];

      this.bg = Art.get('forest-bg-' + Math.round(Hh), W, Hh, function (c) { paintBg(c, W, Hh, gy); });
      this.fg = Art.get('forest-fg', W, 64, paintFg);
      var rh = Math.round(Hh * .82);
      this.rays = Art.get('forest-rays-' + rh, W, rh, function (c) { paintRays(c, W, rh); }, .5);

      // trees and their miniature treehouses
      var baseA = gy + 34, baseC = gy + 30, baseB = gy + 52;
      this.treeA = this.add(new TreeEnt(this, 'A', 62, baseA));
      this.treeC = this.add(new TreeEnt(this, 'C', 338, baseC));
      this.treeB = this.add(new TreeEnt(this, 'B', 200, baseB));
      this.add(new TreeHouse(46, baseA - 224, 'a', '#F0597A', false, baseA + .2));
      this.add(new TreeHouse(352, baseC - 128, 'c', '#A789F5', true, baseC + .2));

      // fruit on the low branches
      this.fruits = [];
      var fp = [[26, -94], [68, -80], [104, -96]];
      for (i = 0; i < 3; i++) this.fruits.push(this.add(new Fruit(this, FRUITS[(i + this.visit) % 3], fp[i][0], gy + fp[i][1], baseA + 1 + i * .01)));

      // the hungry bear
      var bear = this.bear = this.add(mk('bear', 72, Hh * .605, { mood: 'calm' }));
      bear.fed = 0;
      bear.draw = function (c) {
        FDRAW.call(this, c);
        if (this.fed) return;
        var k = .92 + .06 * sin(this.t * 3) + (this.wig > 0 ? .12 : 0);
        c.save(); c.translate(this.x + 36, this.y - 88 + sin(this.t * 2) * 2); c.scale(k, k);
        c.fillStyle = 'rgba(255,255,255,.96)'; c.strokeStyle = '#E3C9A8'; c.lineWidth = 2;
        c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.arc(-15, 17, 4.4, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.arc(-21, 25, 2.4, 0, TAU); c.fill(); c.stroke();
        c.drawImage(fruitSprite(FRUITS[Math.floor(this.t / 2.5) % 3]).c, -13, -15, 26, 29);
        c.restore();
      };
      bear.tap = function (x, y, w) {
        this.bounce(); this.voice(.7); G.wonder(.3);
        if (!this.fed) {
          this.emote('o', 1.4); this.wig = .8;
          for (var k = 0; k < w.fruits.length; k++) { w.fruits[k].wig = 1.8; w.fruits[k].sq.vel += 3; }
          w.hannah.lookAt(w.fruits[1].x, w.fruits[1].y);
        } else {
          this.emote('laugh', 1.6);
          P.burst('heart', this.x, this.y - 70, 3, { a0: -2.4, a1: -.7, s0: 20, s1: 60, g: -25, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 6 });
        }
      };

      // pond, mother duck and two little siblings
      var pond = this.pond = this.add(new Pond(this, 318, Hh * .635));
      function duckTap(x, y, w) { this.bounce(); this.voice(.7); pond.ripple(this.x, this.y + 3, 2); w.pondTapped(); G.wonder(.3); }
      var m = this.mother = this.add(mk('duck', pond.x - 4, pond.y - 4, { s: .8, mood: 'sad', shadow: false }));
      m.K = Object.create(m.K); m.K.face = { x: 0, y: -49.5, s: 1.42, gap: 5.6, noMouth: true };      // the grown-up head sits higher than a duckling's
      m.onWater = true; m.draw = floatDraw; m.tap = duckTap;
      this.sib = [];
      var sp = [[30, 9], [47, -7]];
      for (i = 0; i < 2; i++) {
        var sb = this.add(mk('duckling', pond.x + sp[i][0], pond.y + sp[i][1], { s: .72, mood: 'calm', shadow: false, r: 30 }));
        sb.onWater = true; sb.draw = floatDraw; sb.tap = duckTap; sb.flip = i ? 1 : -1;
        this.sib.push(sb);
      }
      // the lost duckling
      var d = this.duckling = this.add(mk('duckling', 34, Hh * .745, { mood: 'sad', r: 36 }));
      d.draw = floatDraw; d.drag = true; d.free = true; d.flip = -1;
      d.tap = function (x, y, w) {
        this.bounce(); this.voice(.8);
        if (w.helped.duckling) { this.jump(14); this.emote('laugh', 1.4); G.wonder(.3); return; }
        if (!this.follow) {
          this.follow = { t: w.hannah, dx: 46, dy: 6, slack: 12, speed: 150 };
          this.setMood('calm'); this.emote('smile', 2.5);
          P.burst('heart', this.x, this.y - 30, 4, { a0: -2.4, a1: -.7, s0: 20, s1: 60, g: -25, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 6 });
          var hh = w.hannah; hh.lookAt(this.x, this.y - 20); if (!hh.busy() && hh.mode === 'ground') hh.play('wave');
          H.Voice.say('together', hh);
          w.answer(w.mother, 'quack', 1.1);
          G.wonder(1);
        } else this.jump(12);
      };
      d.onDrop = function (w) {
        this.x = U.clamp(this.x, 24, W - 24); this.y = U.clamp(this.y, gy + 40, w.floor[1]);
        return true;
      };

      // three hiding places — the bunny picks a different one each visit
      var bushSpr = Art.get('f-bush', 110, 72, function (c) { Art.bush(c, 55, 68, 96, 58, '#6FBF7F', { rnd: U.rng(4), dots: 7, dotColor: '#F2545B' }); });
      this.spots = [
        this.add(new Spot(this, bushSpr, 136, Hh * .655, { r: 42, hy: 28, ey: -30, ears: [2, -50] })),
        this.add(new Spot(this, logSprite(), 96, Hh * .785, { r: 42, hy: 20, ex: -33, ey: -20, ears: [12, -34] })),
        this.add(new Spot(this, null, 338, baseC, { r: 32, hy: 14, ey: -15, z: baseC + .5 }))
      ];
      this.bunnySpot = this.spots[this.visit % 3];
      this.bunnySpot.has = true;

      // the nervous hedgehog
      var hog = this.hog = this.add(mk('hedgehog', 346, Hh * .735, { mood: 'shy', r: 36 }));
      hog.curl = 1; hog.trust = 0;
      hog.tap = function (x, y, w) {
        var hh = w.hannah;
        hh.lookAt(this.x, this.y - 20);
        if (this.trust < 2) {
          this.wig = .8; H.A.sfx('shy', { vol: .5 });
          if (!hh.busy() && hh.mode === 'ground') hh.play('curious');
          w.offerChoices(this, ['flower', 'sit', 'wave', 'hug', 'time']);
        } else {
          this.bounce(); this.voice(.7); this.emote('laugh', 1.4); G.wonder(.3);
          w.offerChoices(this, ['hug', 'flower', 'wave']);
        }
      };

      // glowing mushrooms
      this.add(new Mush(this, 266, Hh * .715, 1, '#FF8FA8', 5));
      this.add(new Mush(this, 180, Hh * .95, 1.08, '#C9A5FF', 9));

      // a tiny home to build
      var site = this.site = this.add(new Site(this, 322, Hh * .935));
      var pp = { walls: [52, .875], roof: [114, .94], door: [34, .955], window: [246, .955], chimney: [146, .868] };
      this.pieces = [];
      for (i = 0; i < PIECES.length; i++) this.pieces.push(this.add(new Piece(this, PIECES[i], pp[PIECES[i].id][0], Hh * pp[PIECES[i].id][1])));

      // picnic blanket and basket (they wait until a friend has been helped)
      this.blanket = this.add(new Blanket(this.pc[0], this.pc[1] + 6, gy + 2));
      this.basket = this.add(new Basket(this, 226, Hh * .668));

      for (i = 0; i < 2; i++) { var bf = new H.Butterfly(U.rand(40, W - 40), U.rand(Hh * .4, Hh * .7)); bf.area = this.flutter; bf.pickTarget(); this.addButterfly(bf); }

      h.x = 206; h.y = Hh * .84;
    },

    // ---------- small helpers
    go: function (x, y, sp) {
      var h = this.hannah, d;
      sp = sp || 190; this.standUp();
      x = U.clamp(x, 36, G.W - 36);
      d = U.dist(h.x, h.y, x, y);
      h.walkTo(x, y, null, sp);
      return d / (sp * h.s * 1.25) + .12;       // her stride scales with her size
    },
    joy: function (f, n) {
      f.emote('laugh', 2); f.jump(12); f.voice(.6);
      P.burst('heart', f.x, f.y - f.K.h * f.s * .7, n || 4, { a0: -2.5, a1: -.6, s0: 20, s1: 70, g: -25, colors: ['#F04BAE', '#FFB6D9', '#FFC967'], z0: 4, z1: 7 });
    },
    help: function (kind, f) {
      if (this.helped[kind]) return;
      this.helped[kind] = f; this.nHelped++;
      H.Save.data.found[kind] = 1; H.Save.save();
      var fresh = this.discover({ k: 'friend', id: kind, uid: 'friend-' + kind }), h = this.hannah;
      if (!h.busy() && h.mode === 'ground') h.play(fresh ? 'cheer' : 'clap');
      if (this.nHelped === 1) this.showBasket();
    },
    showBasket: function () {
      var b = this.basket, h = this.hannah;
      if (!b.hidden) return;
      b.hidden = false; G.tween(b, { pop: 1 }, .5, U.ease.outBack, null, .9);
      G.after(.9, function () {
        H.A.sfx('sparkle', { pitch: 3 });
        P.burst('spark', b.x, b.y - 20, 10, { s0: 40, s1: 110, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 6 });
        // Hannah never stands in front of it
        if (abs(h.x - b.x) < 66 && h.y > b.y && h.y - 196 * h.s < b.y && h.mode === 'ground' && !h.walk) h.walkTo(h.x < b.x ? b.x - 96 : b.x + 96, h.y);
      });
    },

    // ---------- the bunny
    revealBunny: function (spot) {
      var self = this, h = this.hannah, W = G.W;
      spot.has = false; this.bunnyFound = true;
      var bx = U.clamp(spot.x + (spot.x < W / 2 ? 54 : -58), 40, W - 40), by = U.clamp(spot.y + 30, this.floor[0], this.floor[1]);
      var b = this.bunny = mk('bunny', spot.x, spot.y - 2, { hidden: true });
      b.tap = function (x, y, w) { this.jump(24); this.voice(); this.emote('laugh', 1.2); G.wonder(.4); H.A.tone('mar', U.randi(5, 10), .4); };
      this.add(b); b.appear(); b.jump(34);
      H.A.sfx('pop'); G.after(.25, function () { b.voice(); });
      G.after(.55, function () {
        b.hopTo(bx, by, function () { b.jump(22); b.emote('laugh', 2.2); b.follow = { t: h, dx: -60, dy: 8, slack: 26, speed: 150 }; }, 120);
      });
      P.burst(['spark', 'heart'], spot.x, spot.y - 40, 10, { s0: 40, s1: 120, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 6 });
      h.lookAt(spot.x, spot.y - 40);
      this.help('bunny', b);
      H.Voice.say('found', h);
    },

    // ---------- the duck family
    pondTapped: function () {
      var d = this.duckling, m = this.mother;
      if (this.helped.duckling) { m.jump(10); return; }
      m.wig = .8;
      if (d.follow) this.walkTo(this.pond.x - 52, this.floor[0]);       // come along, little one
      else this.answer(d, 'peep', .45);                                   // someone is calling from far away
    },
    reunite: function () {
      var self = this, d = this.duckling, m = this.mother, p = this.pond, h = this.hannah, i;
      d.follow = null; d.drag = false; d.setMood('smile'); d.emote('laugh', 3.5);
      this.help('duckling', d);
      H.Save.data.found.duck = 1;
      d.hopTo(p.x - 44, p.y + 12, function () { d.onWater = true; d.flip = -1; d.jump(14); d.voice(); p.ripple(d.x, d.y + 2, 3); H.A.sfx('splash', { vol: .4 }); }, 140);
      m.setMood('smile'); m.emote('laugh', 3.5); m.jump(16); m.voice();
      G.after(.5, function () { m.voice(.8); m.jump(10); });
      for (i = 0; i < 2; i++) (function (s, k) { s.setMood('smile'); G.after(.3 + k * .25, function () { s.jump(14); s.voice(.6); s.emote('laugh', 2.5); }); })(this.sib[i], i);
      P.burst('heart', p.x - 20, p.y - 40, 10, { a0: -2.7, a1: -.45, s0: 30, s1: 110, g: -25, colors: ['#F04BAE', '#FFB6D9', '#FFC967'], z0: 4, z1: 8, l0: 1, l1: 1.8 });
      h.lookAt(p.x, p.y - 20);
      G.after(1.2, function () { H.Voice.say('happy', h); });
    },

    // ---------- sharing fruit
    fruitTarget: function (x, y) {
      var b = this.bear, h = this.hannah, list = [this.bunny, this.duckling, this.hog, this.bird, this.mother], i, f;
      if (U.dist(x, y, b.x, b.y - 38) < 82) return b;
      for (i = 0; i < list.length; i++) {
        f = list[i];
        if (!f || f.hidden || f.curl > .5) continue;
        if (U.dist(x, y, f.x, f.y - f.hy) < 54) return f;
      }
      if (h.near(x, y, 16)) return 'hannah';
      return null;
    },
    eat: function (fr, who, fly) {
      var self = this, h = this.hannah, tx, ty;
      if (fr.away) return;
      fr.away = true; fr.held = false;
      if (who === 'hannah') { tx = h.pt.nose[0]; ty = h.pt.nose[1] + 24 * h.s; }
      else { tx = who.x; ty = who.y - who.K.h * who.s * .42 + 16; }
      if (fly) { fr.arc = 0; G.tween(fr, { arc: 1 }, .7, U.ease.lin); H.A.sfx('pick'); fr.sq.vel += 4; }
      G.tween(fr, { x: tx, y: ty }, fly ? .7 : .2, fly ? U.ease.io2 : U.ease.out2, function () {
        fr.arc = 0; fr.kT = 0; fr.k.v = 0;
        H.A.sfx('munch');
        P.burst('dot', tx, ty - 16, 6, { s0: 30, s1: 90, g: 200, colors: ['#FFE08A', '#F2545B', '#fff'], z0: 2, z1: 3.5, l0: .4, l1: .7 });
        if (who === 'hannah') { if (!h.walk) h.play('laugh'); H.A.sfx('giggle', { vol: .6 }); G.wonder(.5); }
        else { who.emote('laugh', 2); who.bounce(); if (who === self.bear) self.bearAte(); else { who.jump(10); G.wonder(.6); } }
        G.after(3, function () {
          fr.x = fr.bx; fr.y = fr.by; fr.kind = FRUITS[(FRUITS.indexOf(fr.kind) + 1) % 3]; fr.away = false; fr.kT = 1; fr.k.v = 0;
          H.A.sfx('pop', { vol: .3, pitch: 4 });
        });
      });
    },
    toss: function (kind, x0, y0, who, delay) {
      var self = this, h = this.hannah;
      G.after(delay || 0, function () {
        self.add(new FlyFruit(kind, x0, y0, function () {
          return who === 'hannah' ? [h.pt.nose[0], h.pt.nose[1] + 10 * h.s] : [who.x, who.y - who.K.h * who.s * .45];
        }, function () {
          H.A.sfx('munch', { vol: .5 });
          if (who === 'hannah') { if (!h.act && !h.walk) h.play('laugh'); }
          else { who.bounce(); who.emote('laugh', 2); }
        }));
      });
    },
    bearAte: function () {
      var self = this, b = this.bear, h = this.hannah, i, n = 0;
      b.fed++; G.wonder(1);
      b.setMood('smile'); b.voice(.6);
      if (b.fed === 1) { this.help('bear', b); return; }
      // a full bear loves to share
      G.after(.7, function () {
        if (self.busy) return;
        b.jump(8);
        if (b.fed % 2 === 0) { self.toss(U.pick(FRUITS), b.x + 16, b.y - 50, 'hannah', 0); h.lookAt(b.x, b.y - 40); return; }
        var list = [self.helped.bunny && self.bunny, self.helped.duckling && self.duckling, self.helped.hedgehog && self.hog, self.bird];
        for (i = 0; i < list.length; i++) if (list[i]) self.toss(FRUITS[i % 3], b.x + 16, b.y - 50, list[i], .25 * n++);
        if (!n) self.toss(U.pick(FRUITS), b.x + 16, b.y - 50, 'hannah', 0);
      });
    },

    // ---------- Magic Smile: comforting the hedgehog. Every choice is kind; some simply take a little longer.
    hogWarm: function (f, n) {
      var self = this, was = f.trust;
      f.trust = Math.min(2, f.trust + n);
      f.curl = 0; f.bounce(.6);
      f.setMood('shy'); f.mood = 'shy'; f.moodT = 0;
      if (f.trust < 2) {      // a careful peek — the feeling does not have to vanish at once
        H.A.sfx('shy', { vol: .5 });
        P.burst('note', f.x, f.y - 40, 2, { a0: -2.2, a1: -.9, s0: 20, s1: 50, g: -12, colors: ['#FFFFFF', '#FFB6D9'], z0: 5, z1: 7 });
        G.wonder(.6);
        return;
      }
      if (was >= 2) return;
      H.A.sfx('snuffle', { vol: .7 });
      G.after(1.3, function () {
        f.setMood('smile'); self.joy(f, 6);
        self.help('hedgehog', f);
      });
    },
    onChoice: function (f, id) {
      var self = this, h = this.hannah, fl = this.floor, side = f.x > G.W * .5 ? -1 : 1;
      var bx = f.x + side * 70, by = U.clamp(f.y + 6, fl[0], fl[1]), trusted = f.trust >= 2, T;
      this.busy = true;
      function free(t, rest) { G.after(t, function () { self.busy = false; if (rest) self.resting = true; }); }
      h.lookAt(f.x, f.y - 20);
      switch (id) {
        case 'sit':       // sit quietly beside
          T = this.go(bx, by);
          G.after(T, function () { h.setMode('sit'); h.lookAt(f.x, f.y - 20); H.A.sfx('place', { vol: .3 }); });
          G.after(T + 1.5, function () { if (trusted) self.joy(f); else self.hogWarm(f, 2); });
          free(T + 2.3, true);
          break;
        case 'time':      // give them time
          T = this.go(bx + side * 34, by);
          H.Voice.say('slowly', h, { force: true });
          G.after(T, function () { h.setMode('sit'); h.lookPlayer(); h.play('breathe'); });
          G.after(T + .7, function () { P.burst('spark', f.x, f.y - 50, 5, { s0: 8, s1: 30, g: -8, colors: ['#FFF6C8', '#fff', '#D9CCFF'], z0: 2.5, z1: 4.5, l0: 1.4, l1: 2.2, spread: 26 }); H.A.sfx('twinkle', { vol: .35 }); });
          G.after(T + 2.5, function () { if (trusted) self.joy(f); else self.hogWarm(f, 2); });
          free(T + 3.3, true);
          break;
        case 'flower':
          T = this.go(bx, by);
          G.after(T, function () {
            h.lookAt(f.x, f.y - 20); h.play('point', { x: f.x + side * 30, y: f.y - 8 });
            self.add(new H.Sprig(f.x + side * 34, f.y + 5, U.pick(['#FF8FC4', '#FFC967', '#A789F5']))); H.A.sfx('grow', { pitch: 2 });
          });
          G.after(T + .9, function () { if (trusted) self.joy(f); else self.hogWarm(f, 1); });
          free(T + 1.5);
          break;
        case 'wave':
          this.standUp(); h.play('wave'); H.Voice.say('hi', h);
          G.after(.9, function () { if (trusted) self.joy(f); else self.hogWarm(f, 1); });
          free(1.5);
          break;
        default:          // a hug
          if (!trusted) {   // a little too soon: Hannah notices and gives some space, and that is comforting too
            T = this.go(bx, by);
            G.after(T, function () { h.lookAt(f.x, f.y - 20); h.play('unsure'); f.curl = 1; f.wig = 1.2; f.bounce(.4); H.A.sfx('shy', { vol: .6 }); });
            G.after(T + .9, function () { H.Voice.say('slowly', h, { force: true }); h.walkTo(U.clamp(bx + side * 36, 36, G.W - 36), by, null, 80); });
            G.after(T + 2.3, function () { h.lookAt(f.x, f.y - 20); if (!h.walk) h.play('nod'); self.hogWarm(f, 1); });
            free(T + 2.9);
          } else {
            T = this.go(f.x + side * 46, U.clamp(f.y + 3, fl[0], fl[1]));
            G.after(T, function () {
              h.lookAt(f.x, f.y - 20); h.play('hug'); H.A.sfx('hug');
              f.emote('laugh', 2.6); f.jump(8); G.wonder(1.5);
              P.burst('heart', (f.x + h.x) / 2, f.y - 46, 8, { a0: -2.7, a1: -.45, s0: 30, s1: 100, g: -25, colors: ['#F04BAE', '#FFB6D9', '#FFC967'], z0: 4, z1: 8, l0: 1, l1: 1.8 });
            });
            free(T + 1.3);
          }
      }
    },

    // ---------- mushrooms are tiny trampolines
    trampoline: function (m) {
      var self = this, h = this.hannah, b = this.bunny, n = 0;
      if (this.t < this.bounceUntil) return;
      if (h.mode === 'ground' && !this.resting) {
        var my = Math.max(m.y - 5, this.floor[0] - 30), T = this.go(m.x, my, 210);
        this.bounceUntil = this.t + T + 2.6;
        var hop = function () {
          if (n >= 3 || h.walk || h.mode !== 'ground' || U.dist(h.x, h.y, m.x, my) > 14) return;
          n++; m.boing(1);
          if (n === 1) { H.Save.secret('trampoline'); G.wonder(1); }
          h.play('jump', { h: 64 + n * 20, done: hop });
        };
        G.after(T, hop);
      } else if (b && this.bunnyFound && !b.move) {
        this.bounceUntil = this.t + 2.4;
        b.hopTo(m.x, m.y - 4, function () { H.Save.secret('trampoline'); m.boing(1); b.jump(54); b.emote('laugh', 1.6); G.after(.55, function () { m.boing(.8); b.jump(40); }); }, 170);
      }
    },

    // ---------- the tiny home
    piecePlaced: function (pc) {
      var h = this.hannah, self = this;
      this.placed++;
      H.A.tone('mar', 3 + this.placed * 2, .6); H.A.tone('cel', 8 + this.placed, .4);
      P.burst(['spark', 'star'], pc.x, pc.y, 8, { s0: 40, s1: 120, colors: [pc.def.col, '#fff', '#FFE9A8'], z0: 3, z1: 6 });
      G.wonder(1);
      if (!h.busy() && h.mode === 'ground') { h.lookAt(pc.x, pc.y); h.play(U.pick(['hop', 'clap', 'amazed'])); }
      if (this.placed >= this.pieces.length && !this.houseDone) G.after(.5, function () { self.houseComplete(); });
    },
    houseComplete: function () {
      var h = this.hannah, s = this.site, i;
      this.houseDone = true; s.noTouch = true;
      H.A.sfx('fanfare');
      P.burst(['spark', 'heart', 'star'], s.x, s.y - 50, 18, { s0: 60, s1: 180, g: 20, colors: ['#FFE9A8', '#FFB6D9', '#A789F5', '#fff'], z0: 3, z1: 7, l0: .8, l1: 1.6 });
      P.ring(s.x, s.y - 46, '#FFE9A8', 90, 1, 4);
      for (i = 0; i < this.pieces.length; i++) this.pieces[i].sq.vel += 5;
      // a little bird moves in
      var b = this.bird = this.add(mk('bird', s.x - 62, Math.min(s.y + 6, G.H - 8), { hidden: true, col: '#FFB36B', r: 32 }));
      b.tap = function () { this.jump(16); this.voice(); this.emote('laugh', 1.2); G.wonder(.3); H.A.tone('cel', U.randi(8, 12), .4); };
      G.after(.8, function () { b.appear(); b.jump(18); b.voice(); });
      this.discover({ k: 'moment', id: 'tinyHome', w: 'forest', uid: 'm-tinyhome' });
      if (h.mode === 'ground' && !h.walk) { h.lookAt(s.x, s.y - 50); h.play('cheer'); }
      H.Voice.say('wow', h);
    },
    houseTap: function (pc) {
      var i, b = this.bird;
      for (i = 0; i < this.pieces.length; i++) if (this.pieces[i].placed) this.pieces[i].sq.vel += 3;
      H.A.tone('mar', 4 + pc.def.zo * 2, .5);
      if (!this.houseDone) this.site.tap(0, 0, this);       // tapping the half-built home calls the next piece over
      else {
        if (b && !b.move) { b.jump(14); b.voice(.6); }
        P.burst('heart', this.site.x + 27, this.site.y - 96, 3, { a0: -2.2, a1: -.9, s0: 20, s1: 50, g: -20, colors: ['#FFB6D9', '#fff'], z0: 4, z1: 6 });
      }
      G.wonder(.3);
    },

    // ---------- the heart-leaf tree
    heartShake: function () {
      this.glowTarget = 1; this.glowHold = 2.5; this.leafFall = Math.max(this.leafFall, 1.6);
      H.A.tone('cel', U.randi(7, 12), .45); H.A.sfx('twinkle', { vol: .4 });
    },

    // ---------- signature moment: everyone gathers for a picnic beneath the glowing heart leaves
    picnic: function () {
      if (this.busy || this.picnicOn) return;
      var self = this, h = this.hannah, W = G.W, Hh = G.H, i, list = [], cx = this.pc[0], cy = this.pc[1], bl = this.blanket, bk = this.basket;
      this.busy = true; this.picnicOn = true; this.choice = null;
      if (bk.hidden) { bk.hidden = false; G.tween(bk, { pop: 1 }, .4, U.ease.outBack); }
      G.tween(bl, { k: 1 }, .7, U.ease.outBack);
      H.A.sfx('fanfare', { vol: .7 });
      var T = this.go(cx, cy, 210);
      G.after(T, function () { h.setMode('sit'); h.lookPlayer(); });
      function seat(f, dx, dy, late) { if (f) list.push([f, dx, dy, late || 0]); }
      seat(this.helped.bear && this.bear, -118, -32);
      seat(this.helped.bunny && this.bunny, -70, 16);
      if (this.helped.duckling) { seat(this.mother, 84, -10); seat(this.duckling, 58, 22); seat(this.sib[0], 118, 14); seat(this.sib[1], 88, 36); }
      seat(this.helped.hedgehog && this.hog, 36, 40, 1);       // still a little shy: comes last
      seat(this.houseDone && this.bird, -30, 40);
      for (i = 0; i < list.length; i++) (function (s, k) {
        var f = s[0]; f.follow = null;
        G.after(.3 + k * .22 + s[3] * 1.3, function () {
          f.onWater = false;
          f.hopTo(U.clamp(cx + s[1], 24, W - 24), cy + s[2], function () { f.flip = f.x < cx ? -1 : 1; f.emote('laugh', 2.5); f.jump(12); f.voice(.5); }, 170);
        });
      })(list[i], i);
      G.after(1.5, function () {
        self.glowTarget = 1; self.glowHold = 8; self.leafFall = 6.5;
        if (!G.reduced()) self.zoom(1.08, cx, cy - Hh * .13, 2.2);
        H.A.sfx('sparkle');
        G.tween(bl, { fruit: 1 }, .6, U.ease.outBack, null, .4);
      });
      // a little song passed around the circle
      var th = [0, 2, 4, 3, 2, 4, 5, 7];
      for (i = 0; i < 8; i++) (function (k) {
        G.after(2.4 + k * .42, function () {
          H.A.tone('cel', 5 + th[k], .5); H.A.tone('mar', th[k], .3);
          var f = list.length ? list[k % list.length][0] : null;
          if (f && !f.move) { f.jump(10); P.spawn({ type: 'note', x: f.x, y: f.y - f.K.h * f.s - 6, vx: U.rand(-16, 16), vy: -60, g: -10, size: 7, color: U.pick(HEARTS), life: 1.2, vr: 0, rot: U.rand(-.4, .4) }); }
        });
      })(i);
      // everyone shares the fruit
      G.after(3.6, function () {
        for (var k = 0; k < list.length; k++) self.toss(FRUITS[k % 3], cx + U.rand(-20, 20), cy + 18, list[k][0], k * .22);
        self.toss('apple', cx - 30, cy + 18, 'hannah', list.length * .22);
      });
      G.after(5.9, function () {
        h.play('clap'); H.Voice.say('together', h, { force: true });
        for (var k = 0; k < list.length; k++) { list[k][0].emote('laugh', 3); list[k][0].jump(10); }
        P.burst('heart', cx, cy - 90, 12, { a0: -2.8, a1: -.35, s0: 40, s1: 140, g: -20, colors: HEARTS, z0: 4, z1: 8, l0: 1.2, l1: 2.2 });
      });
      G.after(8.4, function () {
        self.unzoom(1.4); self.busy = false; self.picnicOn = false; self.resting = true;
        if (self.bunny && self.helped.bunny) self.bunny.follow = { t: h, dx: -64, dy: 12, slack: 70, speed: 150 };
        if (!self.picnicDone) {
          self.picnicDone = true;
          self.discover({ k: 'moment', id: 'picnic', w: 'forest', uid: 'm-picnic' + self.visit });
          G.wonder(3);
        }
      });
    },

    // ---------- every frame
    tick: function (dt) {
      var h = this.hannah, d = this.duckling, hog = this.hog, W = G.W, Hh = G.H, tb = this.treeB;
      if (this.glowHold > 0) this.glowHold -= dt; else this.glowTarget = this.picnicDone ? .5 : .25;
      this.heartGlow = U.approach(this.heartGlow, this.glowTarget, 1.5, dt);
      if (this.leafFall > 0) {
        this.leafFall -= dt;
        if (Math.random() < dt * 7) P.spawn({ type: 'heart', x: tb.x + U.rand(-112, 112), y: tb.y - tb.hy + U.rand(-50, 40), vx: U.rand(-12, 12), vy: U.rand(18, 40), g: 8, drag: .6, size: U.rand(5, 8.5), color: U.pick(HEARTS), life: U.rand(3, 4.6), wob: 30 });
      }
      // golden dust drifting through the sunbeams, a leaf now and then
      if (Math.random() < dt * 2.2) P.spawn({ type: 'dot', x: U.rand(0, W), y: U.rand(Hh * .14, Hh * .8), vx: U.rand(-6, 6), vy: U.rand(-10, -2), g: 0, drag: 0, size: U.rand(1.6, 3), color: '#FFF3B8', life: U.rand(2.5, 4.5), alpha: .75, vr: 0 });
      if (Math.random() < dt * .3) P.spawn({ type: 'leaf', x: U.rand(20, W - 20), y: U.rand(Hh * .1, Hh * .3), vx: U.rand(-14, 14), vy: 26, g: 10, drag: .5, size: U.rand(4, 6), color: U.pick(LEAVES), life: 4.5, wob: 26 });
      // the lost duckling
      if (!this.helped.duckling) {
        if (!d.follow && !d.held) {
          this.peepT -= dt;
          if (this.peepT < 0) {
            this.peepT = U.rand(2.2, 3.4);
            P.spawn({ type: 'drop', x: d.x - d.flip * 9, y: d.y - 30, vx: 0, vy: 8, g: 130, drag: 0, size: 3, color: '#9EDFFF', life: .6, vr: 0, rot: 0 });
            if (++this.peepN % 3 === 0 && G.idle > 2.5 && !this.busy) { d.voice(.28); d.bounce(.5); }
          }
        }
        if (!d.held && !d.move && U.dist(d.x, d.y, this.pond.x, this.pond.y) < 106) this.reunite();
      }
      // the nervous hedgehog trembles a little
      if (hog.trust < 2 && hog.curl > .5) {
        this.hogT -= dt;
        if (this.hogT < 0) { this.hogT = U.rand(2.4, 4.2); hog.wig = .7; P.burst('drop', hog.x, hog.y - 40, 2, { a0: -2.4, a1: -.7, s0: 20, s1: 50, g: 160, colors: ['#BFE9FF'], z0: 2.2, z1: 3, l0: .4, l1: .6 }); }
      }
      // the new home is cosy: little hearts from the chimney
      if (this.houseDone && Math.random() < dt * .9) P.spawn({ type: 'heart', x: this.site.x + 27, y: this.site.y - 97, vx: U.rand(-6, 6), vy: -26, g: -6, size: U.rand(4, 6), color: U.pick(['#FFB6D9', '#FFFFFF', '#FFD9A0']), life: 1.8, alpha: .85, vr: 0, rot: 0 });
      // enough friends for a picnic? it begins when the child pauses for a moment
      if (!this.picnicDone && !this.busy && this.nHelped >= 3 && G.idle > 2.4 && !h.walk && !this.dragE && !this.stroke && !this.choice && this.t > this.bounceUntil) this.picnic();
    },
    drawBg: function (c) { Art.put(c, this.bg, 0, 0, 0, 0); },
    drawFg: function (c) {
      c.save(); c.globalAlpha = .72 + .28 * sin(this.t * .5);
      c.drawImage(this.rays.c, 0, 0, this.rays.w, this.rays.h);
      c.restore();
      Art.put(c, this.fg, 0, G.H - 62, 0, 0);
    },

    tapGround: function (x, y) {
      this.puff(x, y);
      if (U.chance(.25)) { var bf = new H.Butterfly(x, y - 8); bf.area = this.flutter; bf.pickTarget(); this.addButterfly(bf); H.A.tone('cel', U.randi(8, 12), .3); }
    },
    tapSky: function (x, y) {
      this.sparkle(x, y, 4);
      P.burst('leaf', x, y, 3, { a0: .3, a1: 2.8, s0: 10, s1: 40, g: 30, drag: .6, colors: LEAVES, z0: 4, z1: 6, l0: 1.6, l1: 2.6, wob: 24 });
    },
    onListen: function () {
      var k = 0;
      if (!this.bunnyFound) { this.bunnySpot.peekT = 2.4; this.answer(this.bunnySpot, 'thump', 0); k++; }
      if (!this.helped.duckling) this.answer(this.duckling, 'peep', .5 * k++);
      if (this.hog.trust < 2) this.answer(this.hog, 'snuffle', .5 * k++);
      if (!this.bear.fed) this.answer(this.bear, 'bear', .5 * k++);
      if (!k) { this.answer(this.treeA, 'tweet', 0); this.answer(this.treeC, 'tweet', .45); }
    },
    onGlow: function () {
      var i, e;
      this.glowTarget = 1; this.glowHold = 4.5; this.leafFall = Math.max(this.leafFall, 3);
      for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; if (e.isTH) e.light(true); }
    },
    // a circle drawn on the forest floor grows into a new bouncy mushroom
    strokeMade: function (info, s) {
      if (info.kind !== 'circle' || info.cy < this.gy + 30 || this.extraMush >= 3) return false;
      H.Doodle.save(info, s.color, 'mushroom', 'forest');
      var m = this.add(new Mush(this, U.clamp(info.cx, 30, G.W - 30), U.clamp(info.cy + info.box.h * .4, this.gy + 50, this.floor[1]), U.clamp(info.diag / 80, .8, 1.4), s.color, 77 + this.extraMush));
      m.sq.vel = 7; m.glow = 2; this.extraMush++;
      this.add(new H.Creations.Trace(info.pts, s.color, 1.4));
      H.A.sfx('grow'); H.A.sfx('boing', { vol: .5 });
      return true;
    },
    hintTarget: function () {
      var i;
      if (!this.bunnyFound) return this.bunnySpot;
      if (!this.helped.duckling) return this.duckling.follow ? this.pond : this.duckling;
      if (!this.bear.fed) return this.fruits[1];
      if (this.hog.trust < 2) return this.hog;
      if (!this.picnicDone && !this.basket.hidden) return this.basket;
      for (i = 0; i < this.pieces.length; i++) if (!this.pieces[i].placed && !this.pieces[i].moving) return this.pieces[i];
      return U.pick([this.treeA, this.treeC, this.treeB, this.basket]);
    }
  });
})();
