/* Hannah — The Little Wonder · World 6: Hannah's Dream Home (a cosy treehouse that belongs to the child).
   Bed & bedtime, drawing corner, window-box garden, floor piano & music box, bookshelf, reading tent,
   magical wardrobe, a window over the six worlds — and a basket of the child's own creations to decorate with. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var WP = H.World.prototype;

  var OUTFIT = ['#F04BAE', '#A789F5', '#FF9F5A', '#5CC9E8', '#7EDDA0'];
  var KEYS = ['#FF8FC4', '#FF9F5A', '#FFC967', '#7EDDA0', '#6EC8F5', '#A789F5'];
  var LIGHTS = ['#FFD76E', '#FF8FC4', '#9EDFFF', '#A9EACB', '#C9B6FF', '#FFB07A'];
  var LAND = ['kitten', 'bunny', 'bear', 'duckling', 'hedgehog', 'frog', 'turtle', 'bird'];
  var STARTER = [['heart', '#F04BAE'], ['star', '#FFB03A'], ['flower', '#A789F5'], ['spiral', '#5CC9E8'], ['sun', '#FF9F5A']];

  // ---------------------------------------------------------------- small helpers
  function rrect(x, y, w, h, r) { return Art.panel(null, x, y, w, h, r); }
  function cray(c, p, fill, box, o) {
    o = o || {};
    Art.crayon(c, p, {
      fill: fill, box: box, outline: o.outline === undefined ? U.darken(fill, .32) : o.outline, lw: o.lw || 2.2,
      shade: o.shade === undefined ? .7 : o.shade, rnd: o.rnd, n: o.n, ang: o.ang, dark: o.dark, light: o.light, hatch: o.hatch
    });
  }
  // little hand-drawn shapes Hannah can paint herself (and the pictures already hanging on day one)
  function shapePts(kind) {
    var p = [], i, a, r;
    if (kind === 'heart') { for (i = 0; i <= 30; i++) { a = i / 30 * TAU; p.push([16 * Math.pow(sin(a), 3) / 34, -(13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 34 - .06]); } }
    else if (kind === 'star') { for (i = 0; i <= 10; i++) { a = -Math.PI / 2 + i / 10 * TAU; r = i % 2 ? .23 : .5; p.push([cos(a) * r, sin(a) * r + .03]); } }
    else if (kind === 'spiral') { for (i = 0; i <= 44; i++) { a = i / 44 * TAU * 2.6; r = .05 + .44 * i / 44; p.push([cos(a) * r, sin(a) * r]); } }
    else if (kind === 'flower') { for (i = 0; i <= 50; i++) { a = i / 50 * TAU; r = .31 + .18 * cos(a * 5); p.push([cos(a) * r, sin(a) * r]); } }
    else { for (i = 0; i <= 26; i++) { a = i / 26 * TAU + .3; p.push([cos(a) * (.44 + sin(a * 3) * .03), sin(a) * .42]); } }
    return p;
  }
  function starterDoodle(i) { var s = STARTER[i % STARTER.length]; return { pts: shapePts(s[0]), c: s[1], kind: 'art', starter: true }; }
  function itemKey(it) { return it.t + ':' + (it.id || it.kind || '') + ':' + (it.c || '') + ':' + (it.d || ''); }

  function headSprite(kind, color, s) {
    var box = Math.ceil(s * 3.7);
    return Art.get('hm-fh-' + kind + color + Math.round(s * 10), box, box, function (c) { c.translate(box / 2, box / 2); Art.flowerHead(c, kind, s, color, { rnd: U.rng(kind.length * 5 + 2) }); }, 2);
  }
  function vaseSprite() {
    return Art.get('hm-vase', 26, 26, function (c) {
      var p = new Path2D();
      p.moveTo(7, 2); p.lineTo(19, 2); p.quadraticCurveTo(17, 8, 22, 14); p.quadraticCurveTo(24, 24, 13, 24); p.quadraticCurveTo(2, 24, 4, 14); p.quadraticCurveTo(9, 8, 7, 2); p.closePath();
      cray(c, p, '#9EDFFF', [2, 2, 22, 22], { rnd: U.rng(5), n: 8 });
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(9, 14, 2, 4.5, .3, 0, TAU); c.fill();
    }, 2);
  }
  // one of the child's creations, as a sticker (in the basket, on a wall, on the floor…)
  function drawItem(c, it, x, y, k, alive, t) {
    var d, bob = alive ? sin(t * 4) * 2.5 : 0;
    c.save();
    c.translate(x, y + bob);
    switch (it.t) {
      case 'draw':
        d = H.Doodle.byId(it.id);
        if (!d) { Art.star(c, 0, 0, 14 * k, '#FFC967', { outline: '#E6A33A', lw: 1.8 }); break; }
        c.rotate(alive ? sin(t * 3) * .14 : 0);
        H.Doodle.draw(c, d, 0, 0, 42 * k, { fill: U.rgba(U.lighten(d.c, .62), .88), lw: 3.2, face: alive, blink: (t % 3.3) < .12 ? 1 : 0 });
        break;
      case 'flower':
        c.strokeStyle = '#3F8A5A'; c.lineWidth = 3 * k; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 12 * k); c.quadraticCurveTo(2 * k, 2 * k, 0, -8 * k); c.stroke();
        c.fillStyle = '#7FD49C'; c.beginPath(); c.ellipse(5 * k, 4 * k, 5.5 * k, 2.6 * k, -.6, 0, TAU); c.fill();
        var vs = vaseSprite(); c.drawImage(vs.c, -11 * k, 8 * k, 22 * k, 22 * k);
        c.translate(0, -12 * k); c.rotate(sin(t * 1.6 + x) * .06);
        d = it.d ? H.Doodle.byId(it.d) : null;
        if (d) H.Doodle.draw(c, d, 0, 0, 30 * k, { fill: U.rgba(U.lighten(d.c, .55), .92), lw: 3 });
        else { var hs = headSprite(it.kind || 'daisy', it.c || '#FF8FC4', 9); c.drawImage(hs.c, -hs.w * k / 2, -hs.h * k / 2, hs.w * k, hs.h * k); }
        Art.face(c, 0, (it.kind === 'tulip' || it.kind === 'bell') ? 1 : 0, .62 * k, { mood: alive ? 'sleep' : 'smile', blush: false });
        break;
      case 'star':
        c.rotate(sin(t * 1.3 + x) * .1);
        Art.star(c, 0, 0, 16 * k, it.c || '#FFC967', { outline: U.darken(it.c || '#FFC967', .25), lw: 1.8 });
        Art.face(c, 0, 1.5 * k, .6 * k, { mood: alive ? 'sleep' : 'smile', blush: false, ink: '#9A5A1E' });
        break;
      case 'heart':
        c.scale(1 + sin(t * 2.4 + x) * .04, 1 + sin(t * 2.4 + x) * .04);
        Art.heart(c, 0, 0, 14 * k, it.c || '#F04BAE', U.darken(it.c || '#F04BAE', .25));
        break;
      default:
        H.Friend.stamp(c, it.kind, 0, 20 * k, .58 * k, alive ? 'sleep' : 'smile');
    }
    c.restore();
  }

  // ---------------------------------------------------------------- where everything lives
  function layout() {
    var W = G.W, Hh = G.H, st = G.safe.t, sb = G.safe.b;
    var k = U.clamp(Hh / 844, .78, 1.05);
    var beamY = Math.max(Hh * .082, st + 62), off = beamY - Hh * .082;
    var L = {
      W: W, H: Hh, k: k, hk: U.lerp(1, k, .75), kk: Math.round(k * 100) + '-' + Math.round(Hh) + '-' + Math.round(st),
      beamY: beamY, lightY: beamY + 20 * k,
      fl: Hh * .72, floor0: Hh * .75, floor1: Hh * .885,
      loftY: Hh * .455 + off * .35, loftX: 178,
      winX: 92, winY: Hh * .268 + off * .6, winR: 56 * k,
      frames: [[228, Hh * .23 + off * .6], [292, Hh * .212 + off * .6], [353, Hh * .238 + off * .6]], frameS: 54 * k,
      bedX: 300, ladX: 199,
      wardX: 50, mbX: 137, shelfX: 247, tentX: 334,
      matX0: 84, matX1: 312, matY: Hh * .793, matH: 46 * k,
      easelX: 44, easelY: Hh * .905,
      trayY: Hh - sb - 31, slots: [143, 207, 271, 335]
    };
    L.trayTop = L.trayY - 27;
    L.boxY = L.winY + L.winR + 5 * k;
    return L;
  }

  // ---------------------------------------------------------------- the room itself (baked once)
  function paintRoom(c, L) {
    var W = L.W, Hh = L.H, k = L.k, r = U.rng(41), x, y, i;
    // wallpaper with tiny hearts and dots
    Art.wash(c, 0, 0, W, L.fl + 2, [[0, '#FFE1B6'], [.3, '#FFF0DA'], [1, '#FFE8C8']], { rnd: r, blobs: 16, grain: 0 });
    for (y = L.beamY + 30; y < L.fl - 14; y += 38) {
      for (x = (Math.round(y / 38) % 2) * 22 + 12; x < W; x += 44) {
        var t = r();
        c.save(); c.translate(x + (r() - .5) * 8, y + (r() - .5) * 8); c.rotate((r() - .5) * .6); c.globalAlpha = .55;
        if (t < .42) { H.heartPath(c, 4.2); c.fillStyle = '#FFC4DA'; c.fill(); }
        else if (t < .74) { c.fillStyle = '#FFD796'; c.beginPath(); c.arc(0, 0, 2.6, 0, TAU); c.fill(); }
        else { H.shape(c, 'spark', 4.5, '#FFFFFF', 0); }
        c.restore();
      }
    }
    // honey-wood wainscot
    var wy = L.fl - Hh * .165;
    cray(c, rrect(-4, wy, W + 8, L.fl - wy + 4, 0), '#F6D29C', [0, wy, W, L.fl - wy], { rnd: r, n: 80, ang: 0, outline: null, shade: 0 });
    c.strokeStyle = 'rgba(176,122,74,.38)'; c.lineWidth = 1.6;
    for (x = 18; x < W; x += 34) { c.beginPath(); c.moveTo(x + (r() - .5) * 2, wy + 6); c.lineTo(x + (r() - .5) * 2, L.fl); c.stroke(); }
    cray(c, rrect(-4, wy - 5, W + 8, 9, 3), '#E6B477', [0, wy - 5, W, 9], { rnd: r, n: 30, ang: 85, lw: 1.6, shade: .3 });

    // the cosy nook under the loft
    var g = c.createLinearGradient(0, L.loftY, 0, L.fl);
    g.addColorStop(0, 'rgba(150,88,58,.24)'); g.addColorStop(.5, 'rgba(150,88,58,.1)'); g.addColorStop(1, 'rgba(150,88,58,.05)');
    c.fillStyle = g; c.fillRect(L.loftX, L.loftY, W - L.loftX, L.fl - L.loftY);
    // loft floor with a little bracket
    c.strokeStyle = '#B9814C'; c.lineWidth = 5 * k; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W - 4, L.loftY + 46 * k); c.quadraticCurveTo(W - 30 * k, L.loftY + 40 * k, W - 44 * k, L.loftY + 12 * k); c.stroke();
    cray(c, rrect(L.loftX - 6, L.loftY, W - L.loftX + 12, 13 * k, 5), '#DDA76C', [L.loftX - 6, L.loftY, W - L.loftX + 12, 13 * k], { rnd: r, n: 40, ang: 86, shade: .4 });
    c.strokeStyle = 'rgba(140,90,50,.4)'; c.lineWidth = 1.4;
    for (x = L.loftX + 40; x < W; x += 52) { c.beginPath(); c.moveTo(x, L.loftY + 2); c.lineTo(x, L.loftY + 12 * k); c.stroke(); }
    // ladder
    var lx0 = L.ladX - 14, lx1 = L.ladX + 14;
    c.lineCap = 'round';
    for (i = 0; i < 2; i++) {
      c.strokeStyle = i ? '#E2B27A' : '#A97142'; c.lineWidth = i ? 3.4 : 6.4;
      c.beginPath(); c.moveTo(lx0, L.loftY - 14 * k); c.lineTo(lx0 - 2, L.fl + 6); c.moveTo(lx1, L.loftY - 14 * k); c.lineTo(lx1 + 2, L.fl + 6); c.stroke();
      for (y = L.loftY + 20 * k; y < L.fl - 4; y += 25 * k) { c.beginPath(); c.moveTo(lx0, y); c.lineTo(lx1 + 1, y); c.stroke(); }
    }

    // floorboards
    g = c.createLinearGradient(0, L.fl, 0, Hh);
    g.addColorStop(0, '#ECBF8B'); g.addColorStop(1, '#DBA56D');
    c.fillStyle = g; c.fillRect(0, L.fl, W, Hh - L.fl);
    Art.hatch(c, 0, L.fl, W, Hh - L.fl, '#C48A52', { n: 80, ang: 88, jit: 3, a0: .08, a1: .2, len0: .4, len1: .9, rnd: r });
    Art.hatch(c, 0, L.fl, W, Hh - L.fl, '#FFE2B8', { n: 40, ang: 88, jit: 3, a0: .1, a1: .24, len0: .3, len1: .7, rnd: r });
    c.strokeStyle = 'rgba(150,96,52,.34)'; c.lineWidth = 1.6;
    var yy = L.fl + 12, stp = 15, row = 0;
    while (yy < Hh) {
      c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
      for (x = (row % 2) * 70 + 30 + r() * 30; x < W; x += 120 + r() * 40) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + (x - W / 2) * .03, yy + stp * 1.22); c.stroke(); }
      yy += stp; stp *= 1.22; row++;
    }
    Art.putGlow(c, '#FFF6D8', 120, L.fl + (Hh - L.fl) * .5, 170, .55, false);
    cray(c, rrect(-4, L.fl - 7, W + 8, 11, 3), '#D9A066', [0, L.fl - 7, W, 11], { rnd: r, n: 30, ang: 86, lw: 1.6, shade: .3 });

    // roof boards, beam and the tree's leaves peeking in
    c.fillStyle = '#DDAA72'; c.fillRect(0, 0, W, L.beamY);
    Art.hatch(c, 0, 0, W, L.beamY, '#B9814C', { n: 60, ang: 60, jit: 6, a0: .1, a1: .25, len0: .4, len1: .9, rnd: r });
    c.strokeStyle = 'rgba(140,90,50,.35)'; c.lineWidth = 1.6;
    for (x = -40; x < W + 40; x += 46) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + L.beamY * .5, L.beamY); c.stroke(); }
    Art.bush(c, 20, 26 + off0(L), 150, 62, '#7CCB8E', { rnd: r, n: 5 });
    Art.bush(c, W - 26, 22 + off0(L), 140, 56, '#8FD9A0', { rnd: r, n: 5 });
    Art.bush(c, W * .52, 6, 120, 40, '#8FD9A0', { rnd: r, n: 4 });
    for (i = 0; i < 7; i++) Art.leaf(c, 60 + i * 44 + r() * 20, L.beamY - 16 + r() * 8, 20 + r() * 10, 1.1 + r() * .9, i % 2 ? '#7CCB8E' : '#9BDC8E', { rnd: r, fat: .36 });
    cray(c, rrect(-4, L.beamY - 7, W + 8, 14, 4), '#C68A52', [0, L.beamY - 7, W, 14], { rnd: r, n: 40, ang: 86, shade: .4 });
    // soft corner shading keeps it snug
    g = c.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(150,88,58,.16)'); g.addColorStop(1, 'rgba(150,88,58,0)');
    c.fillStyle = g; c.fillRect(0, L.beamY, 60, Hh);
    g = c.createLinearGradient(W, 0, W - 50, 0); g.addColorStop(0, 'rgba(150,88,58,.14)'); g.addColorStop(1, 'rgba(150,88,58,0)');
    c.fillStyle = g; c.fillRect(W - 50, L.beamY, 50, Hh);
    Art.paper(c, W, Hh, .05);
  }
  function off0(L) { return Math.max(0, L.beamY - 70) * .5; }

  // ---------------------------------------------------------------- window over the six worlds
  function islSprite(i) {
    return Art.get('hm-isl-' + i, 34, 38, function (c) {
      var col = ['#A9EACB', '#E3F3FF', '#8FD49A', '#9EDFFF', '#B9A7EE', '#FFD9A0'][i], a;
      c.translate(17, 23); c.lineJoin = 'round'; c.lineCap = 'round';
      c.fillStyle = '#D9A877'; c.strokeStyle = '#B07A4A'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-5, 8, -1, 12); c.quadraticCurveTo(5, 7, 12, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = col; c.strokeStyle = U.darken(col, .3);
      c.beginPath(); c.ellipse(0, 0, 13, 4.4, 0, 0, TAU); c.fill(); c.stroke();
      switch (i) {
        case 0: // the garden
          c.strokeStyle = '#4FA36D'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -8); c.stroke();
          for (a = 0; a < 5; a++) { c.fillStyle = '#FF8FC4'; c.beginPath(); c.arc(cos(a / 5 * TAU) * 3.4, -11 + sin(a / 5 * TAU) * 3.4, 2.7, 0, TAU); c.fill(); }
          c.fillStyle = '#FFD166'; c.beginPath(); c.arc(0, -11, 2.2, 0, TAU); c.fill();
          break;
        case 1: // the rainbow sky
          Art.rainbow(c, 0, -2, 11, 5.5, Math.PI, TAU, 1);
          c.fillStyle = '#fff'; c.beginPath(); c.arc(-6, -1, 3.6, 0, TAU); c.arc(6, -1, 3.6, 0, TAU); c.fill();
          break;
        case 2: // the forest
          c.fillStyle = '#B98556'; c.fillRect(-5.5, -7, 2.4, 7); c.fillRect(4, -6, 2.2, 6);
          c.fillStyle = '#5FBE7E'; c.beginPath(); c.arc(-4.3, -10, 5.2, 0, TAU); c.fill();
          c.fillStyle = '#7FD49C'; c.beginPath(); c.arc(5, -9, 4.4, 0, TAU); c.fill();
          break;
        case 3: // the ocean in its bubble
          c.fillStyle = 'rgba(110,200,245,.75)'; c.strokeStyle = '#4FA8DC'; c.lineWidth = 1.2;
          c.beginPath(); c.arc(0, -1, 9, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
          c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.arc(-2, -3, 4.6, 3.5, 4.5); c.stroke();
          break;
        case 4: // moonlight island
          Art.moon(c, 0, -9, 6.5, { rnd: U.rng(4) });
          c.fillStyle = '#FFF2B0'; c.beginPath(); c.arc(8, -13, 1.2, 0, TAU); c.arc(-8, -6, 1, 0, TAU); c.fill();
          break;
        default: // home
          c.fillStyle = '#FFF4DF'; c.strokeStyle = '#C9A27C'; c.lineWidth = 1.1; c.beginPath(); c.rect(-5, -8, 10, 8); c.fill(); c.stroke();
          c.fillStyle = '#F04BAE'; c.strokeStyle = '#B92E82'; c.beginPath(); c.moveTo(-7, -8); c.lineTo(0, -15); c.lineTo(7, -8); c.closePath(); c.fill(); c.stroke();
      }
    }, 2);
  }
  var ISL_POS = [[-.52, -.34], [.04, -.52], [.56, -.2], [-.6, .22], [-.06, .1], [.46, .36]];
  function makeWindow(w, L) {
    var R = L.winR, k = L.k, S = H.Save.data;
    function sky(night) {
      return Art.get('hm-sky-' + night + L.kk, R * 2, R * 2, function (c) {
        var r = U.rng(night ? 5 : 9), g = c.createLinearGradient(0, 0, 0, R * 2), i;
        if (night) { g.addColorStop(0, '#39437F'); g.addColorStop(.6, '#6A66B0'); g.addColorStop(1, '#B79AD6'); }
        else { g.addColorStop(0, '#8FD6FF'); g.addColorStop(.6, '#D4F0FF'); g.addColorStop(1, '#FFE3EE'); }
        c.beginPath(); c.arc(R, R, R, 0, TAU); c.clip();
        c.fillStyle = g; c.fillRect(0, 0, R * 2, R * 2);
        if (night) {
          for (i = 0; i < 26; i++) { c.fillStyle = 'rgba(255,255,255,' + (.4 + r() * .6) + ')'; c.beginPath(); c.arc(r() * R * 2, r() * R * 1.5, .6 + r() * 1.2, 0, TAU); c.fill(); }
          Art.putGlow(c, '#FFF0B8', R * 1.5, R * .46, R * .7, .7, false);
          Art.moon(c, R * 1.5, R * .46, R * .2, { rnd: r });
        } else {
          Art.putGlow(c, '#FFF3B8', R * 1.52, R * .42, R * .85, .95, false);
          c.fillStyle = '#FFD76E'; c.beginPath(); c.arc(R * 1.52, R * .42, R * .13, 0, TAU); c.fill();
        }
        c.globalAlpha = night ? .5 : .95;
        Art.cloud(c, R * .5, R * 1.84, R * 1.2, R * .5, { rnd: r, outline: false, tint: night ? '#8F8FD0' : '#BFD4F7' });
        Art.cloud(c, R * 1.5, R * 1.9, R * 1.1, R * .46, { rnd: r, outline: false, tint: night ? '#8F8FD0' : '#BFD4F7' });
      });
    }
    var fs = R * 2 + 40;
    var frame = Art.get('hm-winframe-' + L.kk, fs, fs + 10, function (c) {
      var cx = fs / 2, cy = fs / 2;
      c.strokeStyle = '#A97142'; c.lineWidth = 13 * k; c.beginPath(); c.arc(cx, cy, R + 3 * k, 0, TAU); c.stroke();
      c.strokeStyle = '#DDA76C'; c.lineWidth = 9 * k; c.beginPath(); c.arc(cx, cy, R + 3 * k, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,240,210,.7)'; c.lineWidth = 2.2 * k; c.beginPath(); c.arc(cx, cy, R + 4.5 * k, 3.4, 5.2); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3 * k; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, R * .78, 3.5, 4.3); c.stroke();
    });
    var cloud = Art.get('hm-wcloud', 44, 24, function (c) { Art.cloud(c, 22, 12, 38, 18, { rnd: U.rng(7), outline: false }); });
    return {
      x: L.winX, y: L.winY, r: R * .86, z: -300, t: 0, hop: [0, 0, 0, 0, 0, 0], sq: { v: 0, vel: 0 }, wig: 0, whale: S.found.whale ? 1 : 0,
      update: function (dt) {
        this.t += dt; U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
        for (var i = 0; i < 6; i++) if (this.hop[i] > 0) this.hop[i] = Math.max(0, this.hop[i] - dt * 2);
      },
      draw: function (c, w) {
        var x = this.x, y = this.y, i, n = w.night;
        c.save();
        c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip();
        Art.put(c, sky(0), x, y, .5, .5);
        if (n > .01) { c.globalAlpha = n; Art.put(c, sky(1), x, y, .5, .5); c.globalAlpha = 1; }
        var cx = ((this.t * 5) % (R * 2 + 60)) - R - 30;
        c.globalAlpha = .9 - n * .4; Art.put(c, cloud, x + cx, y - R * .56, .5, .5); c.globalAlpha = 1;
        if (this.whale) { // a friendly sky whale drifts by
          var wx = R + 40 - ((this.t * 9) % (R * 2 + 160));
          c.save(); c.globalAlpha = .9; H.Friend.stamp(c, 'whale', x + wx, y + R * .78 + sin(this.t * 1.4) * 3, .3 * k, 'smile'); c.restore();
        }
        for (i = 0; i < 6; i++) {
          var hp = this.hop[i], s = islSprite(i), bob = sin(this.t * 1.3 + i * 1.7) * 2;
          var ix = x + ISL_POS[i][0] * R, iy = y + ISL_POS[i][1] * R + bob - sin(hp * Math.PI) * 9;
          c.drawImage(s.c, ix - 17 * k, iy - 23 * k, 34 * k, 38 * k);
          if (hp > 0) { c.save(); c.translate(ix, iy - 16 * k); H.shape(c, 'spark', 5 * hp + 2, '#FFFFFF', this.t * 3); c.restore(); }
        }
        c.restore();
        Art.putT(c, frame, x, y, this.wig > 0 ? sin(this.t * 22) * .02 : 0, 1 + this.sq.v * .04, 1 - this.sq.v * .04, .5, fs / 2 / (fs + 10));
      },
      drawLate: function (c, w) { if (w.night > .02) Art.putGlow(c, '#DCE4FF', this.x, this.y, R * 1.7, .34 * w.night, true); },
      tap: function (px, py, w) {
        var self = this;
        this.sq.vel += 4; w.tried.win = 1;
        for (var i = 0; i < 6; i++) (function (j) { G.after(j * .11, function () { self.hop[j] = 1; H.A.tone('cel', 5 + j, .4); }); })(i);
        if (w.night > .5) { H.A.sfx('twinkle', { vol: .6 }); P.burst('star', this.x, this.y, 5, { s0: 20, s1: 70, g: -6, colors: ['#FFF2B0', '#fff'], z0: 3, z1: 6, l0: .9, l1: 1.5 }); }
        else {
          var bf = new H.Butterfly(this.x, this.y); bf.area = w.flutter; bf.pickTarget(); bf.trail = 3; w.addButterfly(bf);
          if (S.found.bird) H.A.sfx('tweet', { vol: .5 });
        }
        w.hannah.lookAt(this.x, this.y); if (!w.hannah.busy() && !w.asleep) w.hannah.play('wave');
        G.wonder(.4);
      }
    };
  }

  // ---------------------------------------------------------------- window-box garden
  function boxSprite(L) {
    var k = L.k, w = 124 * k, h = 30 * k;
    return Art.get('hm-box-' + L.kk, w, h, function (c) {
      var r = U.rng(6), i;
      c.scale(k, k);
      cray(c, rrect(4, 4, 116, 22, 7), '#FF9FC8', [4, 4, 116, 22], { rnd: r, n: 16 });
      c.fillStyle = 'rgba(255,255,255,.8)';
      for (i = 0; i < 6; i++) { c.beginPath(); c.arc(16 + i * 18.4, 4.5, 6, 0, Math.PI); c.fill(); }
      for (i = 0; i < 3; i++) { c.save(); c.translate(26 + i * 36, 17); H.heartPath(c, 3.6); c.fillStyle = '#FFF4DF'; c.fill(); c.restore(); }
    }, 2);
  }
  function BoxFlower(w, i, x, y, data) {
    var L = w.L;
    this.w = w; this.i = i; this.x = x; this.y = y; this.k = L.k;
    this.kind = data ? data.k : null; this.color = data ? data.c : null; this.d = data && data.d ? H.Doodle.byId(data.d) : null;
    this.g = { v: data ? 1 : 0, vel: 0 }; this.grown = !!data;
    this.hgt = (25 + (i % 2) * 8) * L.k; this.hs = 10 * L.k;
    this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.laughT = 0; this.wig = 0;
    this.r = 25; this.hy = this.hgt; this.z = -250; this.note = 5 + i * 2;
  }
  BoxFlower.prototype.update = function (dt) {
    this.t += dt; var sdt = Math.min(dt, 1 / 30);
    U.spring(this.g, this.grown ? 1 : 0, 70, 9, sdt); U.spring(this.sq, 0, 150, 7, sdt);
    if (this.laughT > 0) this.laughT -= dt;
    this.hy = this.grown ? this.hgt : 8;
  };
  BoxFlower.prototype.draw = function (c, w) {
    var g = U.clamp(this.g.v, 0, 1.15), hh = this.hgt * g;
    var sway = sin(this.t * 1.5 + this.i) * .06 + this.sq.v * .22 + (this.wig > 0 ? sin(this.t * 22) * .08 : 0);
    var hx = this.x + sin(sway) * hh, hy = this.y - cos(sway) * hh, k = this.k;
    c.save(); c.lineCap = 'round';
    if (g < .08) { // a seed waiting in the soil
      c.translate(this.x + (this.wig > 0 ? sin(this.t * 24) * 2 : 0), this.y - 15 * k + sin(this.t * 3) * 1.2);
      c.fillStyle = '#E9C28E'; c.strokeStyle = '#A8763F'; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(0, 0, 5.5 * k, 7 * k, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = C.leafDark; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -7 * k); c.quadraticCurveTo(3, -12 * k, 6 * k, -12 * k); c.stroke();
      c.translate(7 * k, -11 * k); H.shape(c, 'spark', 2.6 + sin(this.t * 4), '#FFFFFF', this.t);
      c.restore(); return;
    }
    c.strokeStyle = '#3F8A5A'; c.lineWidth = 5 * k; c.beginPath(); c.moveTo(this.x, this.y); c.quadraticCurveTo(this.x, this.y - hh * .5, hx, hy); c.stroke();
    c.strokeStyle = '#6FC487'; c.lineWidth = 3 * k; c.stroke();
    c.fillStyle = '#7FD49C'; c.beginPath(); c.ellipse(this.x + 7 * k, this.y - hh * .32, 7 * k * g, 3 * k * g, -.5, 0, TAU); c.fill();
    c.translate(hx, hy); c.rotate(sway * 1.4); c.scale(g, g);
    if (this.d) H.Doodle.draw(c, this.d, 0, 0, this.hs * 2.9, { fill: U.rgba(U.lighten(this.d.c, .55), .92), lw: 3.4 });
    else { var hs = headSprite(this.kind, this.color, 10); c.drawImage(hs.c, -hs.w * k / 2, -hs.h * k / 2, hs.w * k, hs.h * k); }
    Art.face(c, 0, (this.kind === 'bell' || this.kind === 'tulip') ? 1.2 : 0, this.hs / 14.5, { mood: w.asleep && w.night > .6 ? 'sleep' : this.laughT > 0 ? 'laugh' : 'smile', blink: (this.t % 3.7) < .12 ? 1 : 0 });
    c.restore();
  };
  BoxFlower.prototype.tap = function (px, py, w) {
    var S = H.Save.data;
    this.sq.vel += 5; w.tried.garden = 1;
    if (!this.grown) {
      this.grown = true; this.kind = U.pick(Art.FLOWERS); this.color = U.pick(['#FF8FC4', '#FFC967', '#A789F5', '#FF9F5A', '#6EC8F5']);
      S.flowers.push({ k: this.kind, c: this.color, d: 0 }); if (S.flowers.length > 24) S.flowers.shift(); H.Save.save();
      H.A.sfx('grow', { pitch: this.i * 2 }); H.A.sfx('sparkle', { vol: .5 });
      P.burst(['petal', 'spark'], this.x, this.y - this.hgt, 9, { s0: 30, s1: 90, g: 40, colors: [this.color, '#FFF4C0', '#fff'], z0: 3, z1: 5, delay: .25 });
      if (!w.hannah.busy() && !w.asleep) { w.hannah.lookAt(this.x, this.y - 20); w.hannah.play('amazed'); }
      G.wonder(1.5); w.refill();
      return;
    }
    this.laughT = 1; H.A.tone('mar', this.note, .5); H.A.sfx('giggle', { vol: .45, pitch: this.i });
    P.burst('petal', this.x, this.y - this.hgt, 3, { s0: 20, s1: 60, g: 60, colors: [this.color || '#FF8FC4', '#fff'], z0: 3, z1: 5 });
    G.wonder(.3);
  };
  BoxFlower.prototype.onGlow = function () { this.sq.vel += 5; this.laughT = 1.5; };

  // ---------------------------------------------------------------- star string-lights
  function makeLights(w, L) {
    var S = H.Save.data, n = 5 + Math.min(S.stars || 0, 4), x0 = 64, x1 = 326, sag = 20 * L.k, i;
    var e = {
      x: (x0 + x1) / 2, y: L.lightY + sag, r: 1, z: -400, t: 0, n: n, mode: S.home.lights ? 1 : 0, glow: [], pos: [], wig: 0, sq: { v: 0, vel: 0 }, hy: 0,
      yAt: function (x) { var u = (x - x0) / (x1 - x0); return L.lightY + sag * 4 * u * (1 - u); },
      hit: function (px, py) { if (px < x0 - 20 || px > x1 + 20) return 9; return abs(py - this.yAt(px) - 10) / 28; },
      update: function (dt) {
        this.t += dt; U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
        for (var j = 0; j < n; j++) this.glow[j] = U.approach(this.glow[j], this.mode ? 1 : 0, 5, dt);
      },
      col: function (j) { return this.mode === 2 ? LIGHTS[j % LIGHTS.length] : '#FFD76E'; },
      draw: function (c) {
        var j;
        c.save(); c.strokeStyle = '#A97142'; c.lineWidth = 2.2; c.beginPath();
        for (var x = x0; x <= x1; x += 8) c.lineTo(x, this.yAt(x) + this.sq.v * 3 * sin((x - x0) / 40));
        c.stroke(); c.restore();
        for (j = 0; j < n; j++) {
          var p = this.pos[j], sw = sin(this.t * 1.6 + j) * .12 + this.sq.v * .3 + (this.wig > 0 ? sin(this.t * 20 + j) * .15 : 0);
          c.save(); c.translate(p[0], p[1]); c.rotate(sw);
          c.strokeStyle = '#B9814C'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 5); c.stroke();
          Art.star(c, 0, 15 * L.k, 11 * L.k, U.mix('#FFF4DF', this.col(j), .4 + .6 * this.glow[j]), { outline: '#D99A4E', lw: 1.6, shine: false });
          c.restore();
        }
      },
      drawLate: function (c, w) {
        for (var j = 0; j < n; j++) {
          var gl = this.glow[j]; if (gl < .02) continue;
          var p = this.pos[j], tw = .75 + .25 * sin(this.t * 3 + j * 1.9);
          Art.putGlow(c, this.col(j), p[0], p[1] + 15 * L.k, (26 + 12 * w.night) * L.k, gl * tw * (.45 + .3 * w.night), true);
          if (w.night > .05) { c.save(); c.globalAlpha = gl * w.night; Art.star(c, p[0], p[1] + 15 * L.k, 11 * L.k, U.lighten(this.col(j), .35), { shine: false }); c.restore(); }
        }
      },
      set: function (m, quiet) {
        this.mode = m; S.home.lights = m > 0; H.Save.save();
        if (quiet) return;
        for (var j = 0; j < n; j++) (function (q) { G.after(q * .06, function () { if (m) H.A.tone('cel', 5 + (q % 8), .32); }); })(j);
      },
      tap: function (px, py, w) {
        this.sq.vel += 4; w.tried.lights = 1;
        this.set((this.mode + 1) % 3);
        if (!this.mode) H.A.sfx('pop', { vol: .5 });
        P.burst('spark', px, this.yAt(px) + 12, 6, { s0: 20, s1: 70, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
        G.wonder(.4);
      },
      onGlow: function () { if (this.mode !== 2) this.set(2); this.sq.vel += 5; }
    };
    for (i = 0; i < n; i++) { var lx = x0 + (i + .5) / n * (x1 - x0); e.pos.push([lx, e.yAt(lx)]); e.glow.push(e.mode ? 1 : 0); }
    return e;
  }

  // ---------------------------------------------------------------- framed artwork
  function frameSprite(L, col) {
    var s = L.frameS, b = s + 12;
    return Art.get('hm-frame-' + col + L.kk, b, b, function (c) {
      var r = U.rng(col.length + 9);
      cray(c, rrect(4, 4, s + 4, s + 4, 7), col, [4, 4, s + 4, s + 4], { rnd: r, n: 26 });
      cray(c, rrect(4 + s * .13, 4 + s * .13, s * .74 + 4, s * .74 + 4, 4), '#FFFBF0', [4, 4, s, s], { rnd: r, n: 4, shade: .2, outline: U.darken(col, .25), lw: 1.4 });
    }, 2);
  }
  function Frame(w, i, x, y, col) {
    var L = w.L;
    this.w = w; this.i = i; this.x = x; this.y = y; this.size = L.frameS; this.col = col;
    this.d = null; this.out = false; this.faceT = 0; this.sq = { v: 0, vel: 0 }; this.wig = 0; this.t = U.rand(9);
    this.r = 34; this.z = -280; this.rot0 = (i - 1) * .035;
  }
  Frame.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 120, 6, Math.min(dt, 1 / 30)); if (this.faceT > 0) this.faceT -= dt; };
  Frame.prototype.draw = function (c) {
    var s = this.size, spr = frameSprite(this.w.L, this.col), top = this.y - s * .78;
    var rot = this.rot0 + this.sq.v * .12 + (this.wig > 0 ? sin(this.t * 22) * .06 : 0);
    c.save();
    c.translate(this.x, top); c.rotate(rot);
    c.strokeStyle = '#B9814C'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-s * .3, s * .3); c.lineTo(0, 0); c.lineTo(s * .3, s * .3); c.stroke();
    c.fillStyle = '#A97142'; c.beginPath(); c.arc(0, 0, 2.6, 0, TAU); c.fill();
    c.translate(0, s * .78);
    c.drawImage(spr.c, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
    if (this.d && !this.out) H.Doodle.draw(c, this.d, 0, 0, s * .54, { fill: U.rgba(U.lighten(this.d.c, .6), .7), lw: Math.max(2.4, s * .055), face: this.faceT > 0, mood: 'laugh' });
    else if (this.out) { c.translate(0, 0); H.shape(c, 'spark', 4 + sin(this.t * 4) * 1.5, '#FFE9A8', this.t); }
    c.restore();
  };
  Frame.prototype.setDoodle = function (d) { this.d = d; this.sq.vel += 4; this.faceT = 1.6; };
  Frame.prototype.tap = function (px, py, w) {
    var S = H.Save.data, i, j;
    this.sq.vel += 4; w.tried.frames = 1;
    if (this.out) { if (this.dream) this.dream.tap(px, py, w); return; }
    // show a different one of the child's drawings, if there is one waiting
    var next = null;
    for (i = 0; i < S.drawings.length && !next; i++) {
      var d = S.drawings[(w.frameCur + i) % S.drawings.length], shown = false;
      for (j = 0; j < w.frames.length; j++) if (w.frames[j].d === d) shown = true;
      if (!shown) { next = d; w.frameCur = (w.frameCur + i + 1) % S.drawings.length; }
    }
    if (next) { this.setDoodle(next); H.A.sfx('page'); }
    else { this.faceT = 1.6; H.A.sfx('giggle', { vol: .5, pitch: this.i * 2 }); }
    H.A.tone('cel', 6 + this.i * 2, .4);
    P.burst('spark', this.x, this.y, 6, { s0: 30, s1: 80, colors: [this.d ? this.d.c : '#FFE9A8', '#fff', '#FFE9A8'], z0: 2.5, z1: 5 });
    G.wonder(.4);
  };
  Frame.prototype.onGlow = function () { this.sq.vel += 4; this.faceT = 2; };

  // a drawing that has hopped out of its frame at bedtime
  function Dream(w, fr, i) {
    var L = w.L;
    this.w = w; this.fr = fr; this.d = fr.d; this.x = fr.x; this.y = fr.y; this.t = 0; this.ph = i * 2.1 + 1;
    this.r = 34; this.z = 9600; this.sq = { v: 0, vel: 5 }; this.back = false; this.size = fr.size * .8; this.spin = 0;
    this.cx = 86 + i * 104; this.cy = L.H * (.345 + .07 * ((i * 2) % 3)) + (i === 1 ? L.H * .12 : 0);
  }
  Dream.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 150, 8, Math.min(dt, 1 / 30));
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 1.4);
    var tx, ty;
    if (this.back) {
      tx = this.fr.x; ty = this.fr.y;
      if (U.dist(this.x, this.y, tx, ty) < 5) { this.dead = true; this.fr.out = false; this.fr.dream = null; this.fr.sq.vel += 4; return; }
    } else {
      var u = Math.min(1, this.t / 1.4);
      tx = this.cx + cos(this.t * .55 + this.ph) * 50 * u; ty = this.cy + sin(this.t * .8 + this.ph * 1.7) * 28 * u;
    }
    this.x = U.approach(this.x, tx, this.back ? 4.5 : 1.5, dt); this.y = U.approach(this.y, ty, this.back ? 4.5 : 1.5, dt);
    if (Math.random() < dt * 3) P.spawn({ type: 'spark', x: this.x + U.rand(-14, 14), y: this.y + U.rand(-8, 16), size: U.rand(2, 3.6), color: U.pick(['#FFF2B0', '#fff', this.d.c]), life: .9, g: 14, drag: 2 });
  };
  Dream.prototype.draw = function () { };
  Dream.prototype.drawLate = function (c) {
    var q = this.sq.v, s = this.size * (1 + sin(this.t * 2.2) * .04);
    c.save(); c.translate(this.x, this.y + sin(this.t * 3.1) * 3);
    Art.putGlow(c, '#FFF2C8', 0, 0, s * 1.25, .55, true);
    c.rotate(sin(this.t * 2.4 + this.ph) * .14 + U.ease.io2(this.spin) * TAU); c.scale(1 + q * .18, 1 - q * .18);
    H.Doodle.draw(c, this.d, 0, 0, s, { fill: U.rgba(U.lighten(this.d.c, .6), .92), lw: 3.6, face: true, mood: this.spin > 0 ? 'laugh' : 'smile', blink: (this.t % 3.1) < .12 ? 1 : 0 });
    c.restore();
  };
  Dream.prototype.tap = function () {
    this.sq.vel += 5; this.spin = 1; H.A.sfx('giggle', { vol: .5, pitch: 3 }); H.A.tone('cel', U.randi(7, 12), .4);
    P.burst(['heart', 'spark'], this.x, this.y, 6, { s0: 30, s1: 80, g: -15, colors: [this.d.c, '#FFE9A8', '#fff'], z0: 3, z1: 6 });
    G.wonder(.4);
  };

  // a brand-new picture flying to its frame
  function FlyArt(w, d, x, y, size, fr) {
    var self = this;
    this.d = d; this.fr = fr; this.x = x; this.y = y; this.size = size; this.r = 0; this.z = 9700; this.t = 0;
    G.tween(this, { x: fr.x, y: fr.y, size: fr.size * .54 }, .9, U.ease.io2, function () {
      self.dead = true; fr.setDoodle(d); H.A.sfx('place'); H.A.sfx('sparkle', { vol: .5 });
      P.burst('spark', fr.x, fr.y, 10, { s0: 30, s1: 100, colors: [d.c, '#FFE9A8', '#fff'], z0: 3, z1: 6 });
      if (w.asleep && w.night > .5) w.dreams();
    }, .35);
  }
  FlyArt.prototype.update = function (dt) { this.t += dt; };
  FlyArt.prototype.draw = function () { };
  FlyArt.prototype.drawLate = function (c) {
    c.save(); c.translate(this.x, this.y); c.rotate(sin(this.t * 7) * .08);
    H.Doodle.draw(c, this.d, 0, 0, this.size, { fill: U.rgba(U.lighten(this.d.c, .6), .6), lw: 4 });
    c.restore();
  };

  // ---------------------------------------------------------------- bed (on the loft)
  function bedSprite(L) {
    var k = L.k, w = 172 * k, h = 100 * k;
    return Art.get('hm-bed-' + L.kk, w, h, function (c) {
      var r = U.rng(12);
      c.translate(w / 2, h - 2); c.scale(k, k);
      c.fillStyle = '#C98F58'; c.fillRect(-70, -10, 8, 10); c.fillRect(60, -10, 8, 10);
      cray(c, rrect(56, -90, 24, 84, 11), '#FF9FC8', [56, -90, 24, 84], { rnd: r, n: 14 });
      c.save(); c.translate(68, -70); H.heartPath(c, 5); c.fillStyle = '#FFF4DF'; c.fill(); c.restore();
      cray(c, rrect(-80, -52, 17, 46, 8), '#FF9FC8', [-80, -52, 17, 46], { rnd: r, n: 8 });
      cray(c, rrect(-70, -24, 134, 16, 5), '#F2C08A', [-70, -24, 134, 16], { rnd: r, n: 16, ang: 85, shade: .3 });
      cray(c, rrect(-68, -41, 130, 21, 9), '#FFF8EA', [-68, -41, 130, 21], { rnd: r, n: 12, outline: '#D9B89A', shade: .3 });
      cray(c, U.blob(36, -49, 23, 10.5, 9, .05, r), '#FFFFFF', [12, -60, 48, 22], { rnd: r, n: 8, outline: '#C9B6E8', shade: .5 });
    }, 2);
  }
  function quiltSprite(L) {
    var k = L.k, w = 110 * k, h = 50 * k;
    return Art.get('hm-quilt-' + L.kk, w, h, function (c) {
      var r = U.rng(17), i, j, cols = ['#C9B6FF', '#FFB6D9', '#A9EACB', '#FFE08A', '#9EDFFF'];
      c.scale(k, k);
      var p = new Path2D();
      p.moveTo(6, 12); p.bezierCurveTo(30, 2, 76, 2, 102, 10); p.lineTo(104, 34);
      for (i = 0; i < 6; i++) p.quadraticCurveTo(96 - i * 16.4, 48, 88 - i * 16.4, 36);
      p.lineTo(6, 12); p.closePath();
      c.fillStyle = '#C9B6FF'; c.fill(p);
      c.save(); c.clip(p);
      for (i = 0; i < 6; i++) for (j = 0; j < 3; j++) {
        c.fillStyle = cols[(i * 2 + j * 3) % 5]; c.globalAlpha = .9;
        c.fillRect(4 + i * 17, 2 + j * 16, 17, 16);
        c.globalAlpha = .5; c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.2; c.setLineDash([2.5, 2.5]); c.strokeRect(5.5 + i * 17, 3.5 + j * 16, 14, 13); c.setLineDash([]);
      }
      c.globalAlpha = 1;
      Art.hatch(c, 4, 2, 100, 46, '#8A6FCB', { n: 40, ang: 30, a0: .06, a1: .16, rnd: r });
      c.restore();
      Art.pencil(c, p, '#8A6FCB', 2.2, r);
    }, 2);
  }
  function sleepPose(h) {
    h.T('blink', 1); h.T('smile', .55); h.T('hr', .15 + sin(G.t * 1.1) * .02); h.T('by', 22 + sin(G.t * 1.5) * 1.3);
    h.T('eLA', .22); h.T('eRA', .3); h.T('alS', .42); h.T('arS', .42);
  }

  // ---------------------------------------------------------------- magical wardrobe
  function wardSprites(L) {
    var k = L.k, w = 96 * k, h = 168 * k;
    var body = Art.get('hm-ward-' + L.kk, w, h, function (c) {
      var r = U.rng(21), i;
      c.translate(w / 2, h - 2); c.scale(k, k);
      c.fillStyle = '#D98AB4'; c.fillRect(-36, -8, 9, 8); c.fillRect(27, -8, 9, 8);
      // crown with a star
      var cr = new Path2D(); cr.moveTo(-40, -144); cr.quadraticCurveTo(0, -172, 40, -144); cr.closePath();
      cray(c, cr, '#FF9FC8', [-40, -166, 80, 24], { rnd: r, n: 10 });
      Art.star(c, 0, -151, 7.5, '#FFD76E', { outline: '#E6A33A', lw: 1.3 });
      cray(c, rrect(-42, -146, 84, 140, 9), '#FFB3D5', [-42, -146, 84, 140], { rnd: r, n: 60 });
      // inside: a rail of little outfits
      cray(c, rrect(-34, -138, 68, 104, 5), '#8A5578', [-34, -138, 68, 104], { rnd: r, n: 20, shade: .4, outline: '#6B3F5C' });
      c.strokeStyle = '#E6C28A'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-31, -126); c.lineTo(31, -126); c.stroke();
      for (i = 0; i < 5; i++) {
        var x = -25 + i * 12.5, d = new Path2D();
        d.moveTo(x - 3.5, -120); d.lineTo(x + 3.5, -120); d.lineTo(x + 8, -74 + (i % 2) * 5); d.quadraticCurveTo(x, -70 + (i % 2) * 5, x - 8, -74 + (i % 2) * 5); d.closePath();
        c.strokeStyle = '#E6C28A'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, -126); c.lineTo(x, -120); c.stroke();
        cray(c, d, OUTFIT[i], [x - 8, -120, 16, 52], { rnd: r, n: 8, lw: 1.5 });
      }
      // drawer
      cray(c, rrect(-36, -30, 72, 20, 5), '#FFF4DF', [-36, -30, 72, 20], { rnd: r, n: 8, outline: '#D98AB4', lw: 1.6, shade: .3 });
      c.save(); c.translate(0, -20); H.heartPath(c, 4); c.fillStyle = '#F04BAE'; c.fill(); c.restore();
    }, 2);
    var door = Art.get('hm-wdoor-' + L.kk, 38 * k, 110 * k, function (c) {
      var r = U.rng(23);
      c.scale(k, k);
      cray(c, rrect(2, 2, 33, 105, 5), '#FFF4DF', [2, 2, 33, 105], { rnd: r, n: 26, outline: '#D98AB4', lw: 1.8, shade: .4 });
      cray(c, rrect(7, 9, 23, 40, 9), '#FFD3E6', [7, 9, 23, 40], { rnd: r, n: 8, outline: '#F5A9CC', lw: 1.3, shade: .3 });
      cray(c, rrect(7, 57, 23, 42, 5), '#FFD3E6', [7, 57, 23, 42], { rnd: r, n: 8, outline: '#F5A9CC', lw: 1.3, shade: .3 });
      c.save(); c.translate(18.5, 30); H.heartPath(c, 6); c.fillStyle = '#FF9FC8'; c.fill(); c.restore();
    }, 2);
    return { body: body, door: door };
  }

  // ---------------------------------------------------------------- music box on its little table
  function mbSprites(L) {
    var k = L.k, w = 76 * k, h = 78 * k;
    var base = Art.get('hm-mb-' + L.kk, w, h, function (c) {
      var r = U.rng(27);
      c.translate(w / 2, h - 2); c.scale(k, k);
      c.strokeStyle = '#B9814C'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-20, -40); c.lineTo(-25, 0); c.moveTo(20, -40); c.lineTo(25, 0); c.stroke();
      c.strokeStyle = '#DDA76C'; c.lineWidth = 2.4; c.stroke();
      cray(c, rrect(-33, -47, 66, 10, 5), '#E6B477', [-33, -47, 66, 10], { rnd: r, n: 10, ang: 86, shade: .3 });
      // doily
      c.fillStyle = '#FFFFFF'; for (var i = 0; i < 7; i++) { c.beginPath(); c.arc(-24 + i * 8, -46, 4.4, 0, Math.PI); c.fill(); }
      cray(c, rrect(-22, -70, 44, 23, 5), '#A789F5', [-22, -70, 44, 23], { rnd: r, n: 12 });
      c.strokeStyle = '#FFD76E'; c.lineWidth = 2; c.beginPath(); c.moveTo(-21, -53); c.lineTo(21, -53); c.stroke();
      Art.star(c, 0, -61, 5.5, '#FFD76E', { shine: false });
    }, 2);
    var lid = Art.get('hm-mblid-' + L.kk, 50 * k, 14 * k, function (c) {
      c.scale(k, k);
      cray(c, rrect(2, 2, 46, 10, 5), '#B9A0F8', [2, 2, 46, 10], { rnd: U.rng(29), n: 6 });
    }, 2);
    return { base: base, lid: lid };
  }

  // ---------------------------------------------------------------- bookshelf
  function shelfSprite(L) {
    var k = L.k, w = 76 * k, h = 132 * k;
    return Art.get('hm-shelf-' + L.kk, w, h, function (c) {
      var r = U.rng(33), i, j, cols = ['#FF8FC4', '#6EC8F5', '#FFC967', '#7EDDA0', '#FF9F5A', '#F04BAE', '#9EDFFF'];
      c.translate(w / 2, h - 2); c.scale(k, k);
      cray(c, rrect(-33, -112, 66, 112, 7), '#DDA76C', [-33, -112, 66, 112], { rnd: r, n: 40, ang: 4 });
      for (j = 0; j < 3; j++) {
        var sy = -104 + j * 35;
        cray(c, rrect(-27, sy, 54, 28, 3), '#B07A4A', [-27, sy, 54, 28], { rnd: r, n: 6, outline: null, shade: .3 });
        var x = -25;
        for (i = 0; i < 7 && x < 18; i++) {
          var bw = 5 + r() * 4, bh = 18 + r() * 8;
          if (j === 1 && i === 2) { x += 13; continue; }          // room for the Wonder Book
          c.fillStyle = cols[(i + j * 3) % cols.length]; c.fillRect(x, sy + 28 - bh, bw, bh);
          c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 1, sy + 31 - bh, bw - 2, 2);
          c.strokeStyle = 'rgba(90,58,46,.35)'; c.lineWidth = 1; c.strokeRect(x, sy + 28 - bh, bw, bh);
          x += bw + .8;
        }
      }
      // a little plant on top
      cray(c, rrect(8, -124, 14, 12, 3), '#FF9FC8', [8, -124, 14, 12], { rnd: r, n: 4, lw: 1.4 });
      Art.leaf(c, 15, -124, 13, -1.9, '#7FD49C', { rnd: r }); Art.leaf(c, 15, -124, 13, -1.2, '#5FBE7E', { rnd: r }); Art.leaf(c, 15, -124, 11, -2.6, '#8FDCA8', { rnd: r });
    }, 2);
  }

  // ---------------------------------------------------------------- reading tent
  function tentSprite(L) {
    var k = L.k, w = 124 * k, h = 132 * k;
    return Art.get('hm-tent-' + L.kk, w, h, function (c) {
      var r = U.rng(37), i;
      c.translate(w / 2, h - 2); c.scale(k, k);
      // poles
      c.strokeStyle = '#B9814C'; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6, -122); c.lineTo(5, -104); c.moveTo(6, -122); c.lineTo(-5, -104); c.stroke();
      var body = new Path2D(); body.moveTo(0, -112); body.quadraticCurveTo(-30, -52, -56, 0); body.lineTo(56, 0); body.quadraticCurveTo(30, -52, 0, -112); body.closePath();
      c.fillStyle = '#FFF4DF'; c.fill(body);
      c.save(); c.clip(body);
      for (i = -3; i <= 3; i++) {
        if (i % 2 === 0) continue;
        c.fillStyle = i === -1 || i === 1 ? '#FFC4DA' : '#C9E9FF';
        c.beginPath(); c.moveTo(0, -116); c.lineTo(i * 19 - 9.5, 4); c.lineTo(i * 19 + 9.5, 4); c.closePath(); c.fill();
      }
      Art.hatch(c, -56, -112, 112, 112, '#E8A9C4', { n: 60, ang: 10, a0: .06, a1: .16, rnd: r });
      var g = c.createLinearGradient(0, -112, 0, 0); g.addColorStop(.5, 'rgba(120,70,90,0)'); g.addColorStop(1, 'rgba(120,70,90,.16)');
      c.fillStyle = g; c.fillRect(-60, -116, 120, 120);
      c.restore();
      Art.pencil(c, body, '#D98AB4', 2.4, r);
      // the warm inside
      var op = new Path2D(); op.moveTo(0, -80); op.quadraticCurveTo(-16, -40, -27, 0); op.lineTo(27, 0); op.quadraticCurveTo(16, -40, 0, -80); op.closePath();
      var ig = c.createLinearGradient(0, -80, 0, 0); ig.addColorStop(0, '#7A4A66'); ig.addColorStop(1, '#9C6480');
      c.fillStyle = ig; c.fill(op);
      c.save(); c.clip(op);
      c.fillStyle = '#C9B6FF'; c.beginPath(); c.ellipse(0, 1, 24, 8, 0, 0, TAU); c.fill();
      c.fillStyle = '#FFB6D9'; c.beginPath(); c.ellipse(-10, -4, 9, 5, -.3, 0, TAU); c.fill();
      c.restore();
      // bunting
      var cols = ['#FF8FC4', '#FFD76E', '#9EDFFF', '#A9EACB'];
      for (i = 0; i < 4; i++) { var u = (i + .5) / 4, bx = -34 + u * 68, by = -98 + sin(u * Math.PI) * 7; c.fillStyle = cols[i]; c.beginPath(); c.moveTo(bx - 4.5, by); c.lineTo(bx + 4.5, by); c.lineTo(bx, by + 9); c.closePath(); c.fill(); }
    }, 2);
  }

  // ---------------------------------------------------------------- easel (the drawing corner)
  function easelSprite(L) {
    var k = L.k, w = 72 * k, h = 104 * k;
    return Art.get('hm-easel-' + L.kk, w, h, function (c) {
      var r = U.rng(43), i;
      c.translate(w / 2, h - 2); c.scale(k, k);
      c.lineCap = 'round';
      for (i = 0; i < 2; i++) {
        c.strokeStyle = i ? '#E2B27A' : '#A97142'; c.lineWidth = i ? 2.6 : 5.4;
        c.beginPath(); c.moveTo(-4, -94); c.lineTo(-24, 0); c.moveTo(4, -94); c.lineTo(24, 0); c.moveTo(0, -90); c.lineTo(0, -14); c.stroke();
      }
      cray(c, rrect(-28, -90, 56, 60, 5), '#FFFDF6', [-28, -90, 56, 60], { rnd: r, n: 6, outline: '#C9A27C', shade: .25 });
      cray(c, rrect(-31, -32, 62, 7, 3), '#DDA76C', [-31, -32, 62, 7], { rnd: r, n: 6, ang: 86, lw: 1.6, shade: .3 });
      var cols = ['#F04BAE', '#FFC967', '#6EC8F5'];
      for (i = 0; i < 3; i++) { c.save(); c.translate(-16 + i * 13, -35); c.rotate(-.25 + i * .22); c.fillStyle = cols[i]; c.fillRect(-2.2, -9, 4.4, 10); c.beginPath(); c.moveTo(-2.2, -9); c.lineTo(0, -13); c.lineTo(2.2, -9); c.fill(); c.restore(); }
    }, 2);
  }

  // ---------------------------------------------------------------- the rainbow floor piano
  function matSprite(L) {
    var w = L.matX1 - L.matX0 + 28, h = L.matH + 12;
    return Art.get('hm-mat-' + L.kk, w, h, function (c) {
      var r = U.rng(47), i, n = KEYS.length, kw = (L.matX1 - L.matX0) / n, top = 6, bot = L.matH + 6, ins = 9;
      var out = new Path2D(); out.moveTo(14 + ins - 6, top - 4); out.lineTo(w - 14 - ins + 6, top - 4); out.lineTo(w - 6, bot + 4); out.lineTo(6, bot + 4); out.closePath();
      c.fillStyle = '#FFFDF6'; c.fill(out); c.strokeStyle = '#D9B89A'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(out);
      for (i = 0; i < n; i++) {
        var x0t = 14 + ins + i * (kw - ins * 2 / n), x1t = x0t + (kw - ins * 2 / n), x0b = 14 + i * kw, x1b = x0b + kw;
        var p = new Path2D(); p.moveTo(x0t + 1.5, top); p.lineTo(x1t - 1.5, top); p.lineTo(x1b - 1.5, bot); p.lineTo(x0b + 1.5, bot); p.closePath();
        cray(c, p, KEYS[i], [x0b, top, kw, bot - top], { rnd: r, n: 12, ang: 4, lw: 1.8, shade: .5 });
      }
    });
  }

  // ---------------------------------------------------------------- the basket of creations
  function traySprite(L) {
    var w = 268, h = 50;
    return Art.get('hm-tray', w, h, function (c) {
      var r = U.rng(53);
      cray(c, rrect(3, 8, w - 6, h - 12, 16), '#E6B477', [3, 8, w - 6, h - 12], { rnd: r, n: 50, ang: 80, shade: .4 });
      cray(c, rrect(11, 14, w - 22, h - 24, 11), '#FFF4DF', [11, 14, w - 22, h - 24], { rnd: r, n: 10, outline: '#D9A774', lw: 1.4, shade: .2 });
    });
  }
  function Sticker(w, slot, it) {
    var L = w.L;
    this.w = w; this.slot = slot; this.item = it; this.x = L.slots[slot]; this.y = L.trayY - 2; this.r = 31; this.z = 9800 + slot;
    this.t = U.rand(9); this.sq = { v: 0, vel: 5 }; this.drag = true; this.holdDy = -16; this.wig = 0; this.isStar = it.t === 'star'; this.fly = false;
  }
  Sticker.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); };
  Sticker.prototype.draw = function (c) {
    var q = this.sq.v, s = (this.held ? 1.2 : .92) * Math.min(1, this.t * 4 + .2);
    c.save(); c.translate(this.x, this.y - 4); c.rotate(this.wig > 0 ? sin(this.t * 22) * .12 : 0); c.scale(s * (1 + q * .15), s * (1 - q * .15));
    drawItem(c, this.item, 0, 0, .92, false, this.t);
    c.restore();
  };
  Sticker.prototype.tap = function (px, py, w) { if (!this.fly) w.autoPlace(this); };
  Sticker.prototype.onDrop = function (w) {
    if (this.y < w.L.trayTop - 4) { this.dead = true; w.place(this.item, this.x, this.y - 4, this.slot); return true; }
    return false;
  };
  Sticker.prototype.onBow = function (w) { G.tween(this, { x: w.L.slots[this.slot], y: w.L.trayY - 2 }, .8, U.ease.io2); };

  // something the child has put up in the room
  function Placed(w, it) {
    var L = w.L;
    this.w = w; this.item = it; this.x = it.x * L.W; this.y = it.y * L.H; this.r = 29; this.t = U.rand(9);
    this.sq = { v: 0, vel: 5 }; this.drag = true; this.free = true; this.holdDy = -10; this.wig = 0; this.isStar = it.t === 'star'; this.jy = 0;
    this.setZ();
  }
  Placed.prototype.setZ = function () { var L = this.w.L; this.z = this.y > L.fl ? this.y + 18 : L.fl + .2; };
  Placed.prototype.alive = function () { return this.w.asleep && this.w.night > .6; };
  Placed.prototype.update = function (dt) {
    this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30));
    if (this.jy > 0) this.jy = Math.max(0, this.jy - dt * 2.4);
  };
  Placed.prototype.draw = function (c) {
    var q = this.sq.v, s = this.held ? 1.2 : 1, it = this.item, al = this.alive();
    if (al && (it.t === 'draw' || it.t === 'star')) return;        // drawn after the night veil so it glows
    c.save(); c.translate(this.x, this.y - sin(this.jy * Math.PI) * 14); c.rotate(this.wig > 0 ? sin(this.t * 22) * .12 : 0); c.scale(s * (1 + q * .16), s * (1 - q * .16));
    drawItem(c, it, 0, 0, this.w.L.hk, al, this.t);
    c.restore();
  };
  Placed.prototype.drawLate = function (c, w) {
    var it = this.item, al = this.alive();
    if (it.t === 'star' && (w.night > .05 || w.lights.mode)) Art.putGlow(c, it.c || '#FFD76E', this.x, this.y, 30, .3 + .35 * w.night, true);
    if (!al || (it.t !== 'draw' && it.t !== 'star')) return;
    var q = this.sq.v;
    c.save(); c.translate(this.x, this.y - sin(this.jy * Math.PI) * 14 - abs(sin(this.t * 3)) * 4); c.scale(1 + q * .16, 1 - q * .16);
    if (it.t === 'draw') { Art.putGlow(c, '#FFF2C8', 0, 0, 34, .5, true); drawItem(c, it, 0, 0, w.L.hk, true, this.t); }
    else { c.rotate(sin(this.t * 1.3 + this.x) * .1); Art.star(c, 0, 0, 16 * w.L.hk, U.lighten(it.c || '#FFC967', .25), { shine: false }); Art.face(c, 0, 1.5, .6 * w.L.hk, { mood: 'sleep', blush: false, ink: '#9A5A1E' }); }
    c.restore();
  };
  Placed.prototype.tap = function (px, py, w) {
    var it = this.item;
    this.sq.vel += 5; this.jy = 1;
    switch (it.t) {
      case 'star': H.A.tone('cel', U.randi(8, 13), .45); H.A.sfx('twinkle', { vol: .4 }); P.burst('spark', this.x, this.y, 7, { s0: 30, s1: 90, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 }); break;
      case 'heart': H.A.sfx('hug', { vol: .6 }); P.burst('heart', this.x, this.y, 5, { s0: 30, s1: 80, g: -30, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 7 }); break;
      case 'flower': H.A.tone('mar', U.randi(5, 10), .5); P.burst('petal', this.x, this.y - 12, 4, { s0: 20, s1: 60, g: 60, colors: [it.c || '#FF8FC4', '#fff'], z0: 3, z1: 5 }); break;
      case 'friend': var K = H.Friend.KINDS[it.kind]; if (K && K.sound) H.A.sfx(K.sound, { vol: .7 }); H.A.tone('mar', U.randi(5, 9), .35); break;
      default: H.A.sfx('giggle', { vol: .5, pitch: 2 }); H.A.tone('cel', U.randi(6, 11), .4); P.burst('note', this.x, this.y - 16, 3, { a0: -2.4, a1: -.7, s0: 30, s1: 70, g: -20, colors: ['#FFC967', '#fff'], z0: 5, z1: 8 });
    }
    G.wonder(.3);
  };
  Placed.prototype.onDrop = function (w) {
    var L = w.L;
    if (this.y > L.trayTop + 6) { w.unplace(this); return true; }          // back into the basket
    this.x = U.clamp(this.x, 22, L.W - 22); this.y = U.clamp(this.y, L.beamY + 26, L.trayTop - 8);
    this.item.x = this.x / L.W; this.item.y = this.y / L.H; this.setZ(); H.Save.save();
    P.burst('spark', this.x, this.y, 6, { s0: 30, s1: 80, colors: ['#FFE9A8', '#fff', '#FFB6D9'], z0: 2.5, z1: 5 });
    return true;
  };
  Placed.prototype.onBow = function () { G.tween(this, { x: this.hx0, y: this.hy0 }, .9, U.ease.io2); };
  Placed.prototype.onGlow = function () { this.sq.vel += 5; this.jy = 1; };

  // ================================================================ the home
  H.defineWorld('home', {
    hello: 'home',

    build: function () {
      var W = G.W, Hh = G.H, self = this, S = H.Save.data, L = this.L = layout(), k = L.k, i, e;
      this.floor = [L.floor0, L.floor1];
      this.groundY = function () { return L.fl + 8; };
      this.depth = function (y) {
        var a = y >= L.floor0 ? U.lerp(.5, .58, U.clamp((y - L.floor0) / (L.floor1 - L.floor0), 0, 1)) : U.lerp(.44, .5, U.clamp((y - L.loftY) / (L.floor0 - L.loftY), 0, 1));
        return a * L.hk;
      };
      this.flutter = [30, L.beamY + 40, W - 30, L.fl - 30];
      this.night = 0; this.asleep = false; this.up = false; this.inBed = false; this.moving = false; this.hannaZ = undefined;
      this.tried = {}; this.frameI = 0; this.frameCur = 0; this.zzz = 0; this.poolI = 0; this.placedN = 0;
      this.bg = Art.get('home-bg-' + L.kk, W, Hh, function (c) { paintRoom(c, L); });

      // window, lights, window box
      this.win = this.add(makeWindow(this, L));
      this.lights = this.add(makeLights(this, L));
      var box = boxSprite(L);
      this.add(new H.Prop(box, L.winX, L.boxY + 26 * k, { z: -240 }));
      this.flowers = [];
      for (i = 0; i < 3; i++) {
        var fd = S.flowers.length > i ? S.flowers[S.flowers.length - 1 - i] : null;
        this.flowers.push(this.add(new BoxFlower(this, i, L.winX + (i - 1) * 36 * k, L.boxY + 5 * k, fd)));
      }

      // framed artwork above the bed: the child's newest drawings (or a few to start with)
      this.frames = [];
      var fcol = ['#FF9FC8', '#A9EACB', '#FFD76E'];
      for (i = 0; i < 3; i++) {
        var fr = this.add(new Frame(this, i, L.frames[i][0], L.frames[i][1], fcol[i]));
        fr.d = S.drawings.length > i ? S.drawings[S.drawings.length - 1 - i] : starterDoodle(i);
        this.frames.push(fr);
      }

      // bed + quilt on the loft
      var bedS = bedSprite(L), quiltS = quiltSprite(L);
      var bed = this.bed = this.add(new H.Prop(bedS, L.bedX, L.loftY + 2, { r: 48, hy: 34 * k, z: L.loftY - 70 * k }));
      bed.tap = function (px, py, w) {
        this.sq.vel += 3; w.tried.bed = 1;
        if (w.moving) return;
        if (w.inBed) { if (w.asleep) w.wake(); else w.sleep(); return; }
        w.goBed();
      };
      this.add({ x: L.bedX, y: L.loftY, r: 0, z: L.loftY - 20 * k, draw: function (c) { Art.putT(c, quiltS, L.bedX - 22 * k, L.loftY - 6 * k, 0, 1 + bed.sq.v * .04, 1 - bed.sq.v * .05, .5, 1); } });

      // wardrobe
      var ws = wardSprites(L);
      this.ward = this.add({
        x: L.wardX, y: L.fl, r: 42, hy: 74 * k, z: L.fl, t: 0, open: 0, sq: { v: 0, vel: 0 }, wig: 0, busy: false,
        update: function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); },
        draw: function (c) {
          var q = this.sq.v, o = this.open, rot = this.wig > 0 ? sin(this.t * 22) * .025 : 0;
          c.save(); c.translate(this.x, this.y); c.rotate(rot); c.scale(1 + q * .05, 1 - q * .05);
          c.drawImage(ws.body.c, -ws.body.w / 2, -ws.body.h + 2, ws.body.w, ws.body.h);
          if (o > .05) Art.putGlow(c, '#FFE9A8', 0, -86 * k, 50 * k, o * .7, true);
          var dw = ws.door.w, dh = ws.door.h, sx = 1 - o * .8;
          c.save(); c.translate(-36 * k, -138 * k); c.scale(sx, 1); c.drawImage(ws.door.c, 0, 0, dw, dh); c.restore();
          c.save(); c.translate(36 * k, -138 * k); c.scale(-sx, 1); c.drawImage(ws.door.c, 0, 0, dw, dh); c.restore();
          c.restore();
        },
        tap: function (px, py, w) { this.sq.vel += 3; w.dressUp(); },
        onGlow: function () { this.sq.vel += 4; }
      });

      // music box
      var ms = mbSprites(L);
      this.mb = this.add({
        x: L.mbX, y: L.fl, r: 38, hy: 50 * k, z: L.fl, t: 0, open: 0, playing: 0, sq: { v: 0, vel: 0 }, wig: 0, mi: 0,
        update: function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); if (this.playing > 0) { this.playing -= dt; if (this.playing <= 0) G.tween(this, { open: 0 }, .5); } },
        draw: function (c) {
          var q = this.sq.v, o = this.open;
          c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .04 : 0); c.scale(1 + q * .06, 1 - q * .06);
          if (o > .02) { // a tiny twirling star dancer
            c.save(); c.translate(0, -70 * k - 15 * k * o); c.strokeStyle = '#E6C28A'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 15 * k * o); c.lineTo(0, 4); c.stroke();
            c.scale(cos(this.t * 5) * o, o); Art.star(c, 0, 0, 7.5 * k, '#FFD76E', { outline: '#E6A33A', lw: 1.2 }); c.restore();
          }
          c.drawImage(ms.base.c, -ms.base.w / 2, -ms.base.h + 2, ms.base.w, ms.base.h);
          c.save(); c.translate(-22 * k, -71 * k); c.rotate(-o * .85); c.drawImage(ms.lid.c, -2 * k, -11 * k, ms.lid.w, ms.lid.h); c.restore();
          // crank
          c.save(); c.translate(24 * k, -58 * k); c.rotate(this.playing > 0 ? this.t * 7 : .6);
          c.strokeStyle = '#E6A33A'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(6 * k, 0); c.stroke();
          c.fillStyle = '#FFD76E'; c.beginPath(); c.arc(6 * k, 0, 2.6 * k, 0, TAU); c.fill(); c.restore();
          c.restore();
        },
        tap: function (px, py, w) { this.sq.vel += 4; w.playBox(); },
        onGlow: function () { this.sq.vel += 4; }
      });

      // bookshelf (the Wonder Book lives here)
      var ss = shelfSprite(L);
      this.shelf = this.add({
        x: L.shelfX, y: L.fl, r: 40, hy: 56 * k, z: L.fl, t: 0, pop: { v: 0, vel: 0 }, sq: { v: 0, vel: 0 }, wig: 0,
        update: function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); U.spring(this.pop, 0, 90, 6, Math.min(dt, 1 / 30)); },
        draw: function (c) {
          var q = this.sq.v, p = this.pop.v + (this.wig > 0 ? abs(sin(this.t * 9)) * .5 : 0);
          c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .02 : 0); c.scale(1 + q * .05, 1 - q * .05);
          c.drawImage(ss.c, -ss.w / 2, -ss.h + 2, ss.w, ss.h);
          // the Wonder Book sticks out a little and twinkles
          c.translate(-9.5 * k, -41 * k - p * 9 * k); c.rotate(-.06 - p * .1);
          c.fillStyle = '#A789F5'; c.strokeStyle = '#6E54C4'; c.lineWidth = 1.4;
          Art.panel(c, -6 * k, -29 * k, 12 * k, 29 * k, 2.5, '#A789F5', '#6E54C4', 1.4);
          Art.star(c, 0, -18 * k, 4.2 * k, '#FFD76E', { shine: false });
          c.translate(4 * k, -30 * k); H.shape(c, 'spark', 3 + sin(this.t * 4) * 1.4, '#FFFFFF', this.t);
          c.restore();
        },
        tap: function (px, py, w) {
          this.sq.vel += 3; this.pop.vel += 9; w.tried.shelf = 1;
          H.A.sfx('page'); H.A.tone('cel', 9, .4);
          P.burst('spark', this.x - 9 * k, this.y - 70 * k, 8, { s0: 30, s1: 90, colors: ['#D9CCFF', '#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
          G.after(.45, function () { if (G.scenes.book) G.goto('book', { from: 'home', cx: self.shelf.x, cy: self.shelf.y - 56 * k }); });
        }
      });

      // friends who have come to visit (different ones each time)
      var found = [], vs = [];
      for (i = 0; i < LAND.length; i++) if (S.found[LAND[i]]) found.push(LAND[i]);
      for (i = 0; i < Math.min(3, found.length); i++) vs.push(found[(this.visit + i) % found.length]);
      this.visitors = [];

      // reading tent
      var ts = tentSprite(L);
      this.tent = this.add({
        x: L.tentX, y: L.fl, r: 46, hy: 50 * k, z: L.fl, t: 0, open: 0, inside: false, sq: { v: 0, vel: 0 }, wig: 0, reader: vs.length > 1 ? vs[1] : null, peek: 0,
        update: function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); if (this.peek > 0) this.peek -= dt; },
        draw: function (c, w) {
          var q = this.sq.v, o = this.open, i2;
          c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .025 : 0); c.scale(1 + q * .05, 1 - q * .05);
          c.drawImage(ts.c, -ts.w / 2, -ts.h + 2, ts.w, ts.h);
          c.save(); c.scale(k, k);
          // lantern + whoever is reading inside
          var lit = Math.max(o, w.night * .8);
          c.save(); c.beginPath(); c.moveTo(0, -80); c.quadraticCurveTo(-16, -40, -27, 0); c.lineTo(27, 0); c.quadraticCurveTo(16, -40, 0, -80); c.clip();
          if (lit > .03) Art.putGlow(c, '#FFD98A', 0, -52, 46, lit * .9, true);
          if (this.reader) {
            var m = w.asleep && w.night > .6 ? 'sleep' : this.peek > 0 ? 'laugh' : 'smile';
            H.Friend.stamp(c, this.reader, 3, 2 - (this.peek > 0 ? abs(sin(this.peek * 8)) * 5 : 0), this.reader === 'bear' ? .5 : .62, m);
            c.save(); c.translate(3, -6); c.rotate(-.1); Art.panel(c, -10, -6, 20, 11, 2, '#6EC8F5', '#3F8FC0', 1.2); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 5); c.stroke(); c.restore();
          }
          c.restore();
          c.strokeStyle = '#B9814C'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -80); c.lineTo(0, -64); c.stroke();
          c.fillStyle = U.mix('#F2D9A0', '#FFE08A', lit); c.strokeStyle = '#D9A04A'; c.lineWidth = 1.4;
          c.beginPath(); c.ellipse(0, -58, 5.2, 6.4, 0, 0, TAU); c.fill(); c.stroke();
          // flaps
          for (i2 = -1; i2 <= 1; i2 += 2) {
            var ex = i2 * 22 * o, fp = new Path2D();
            fp.moveTo(0, -80); fp.quadraticCurveTo(i2 * 16, -40, i2 * 27, 0); fp.lineTo(ex + i2 * .5, -6 * o); fp.quadraticCurveTo(ex * .55, -36, 0, -80); fp.closePath();
            c.fillStyle = i2 < 0 ? '#FFB6D9' : '#FFC4DF'; c.fill(fp); c.strokeStyle = '#D98AB4'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(fp);
          }
          c.restore();
          c.restore();
        },
        drawLate: function (c, w) { var lit = Math.max(this.open, w.night * .8); if (lit > .05 && w.night > .05) Art.putGlow(c, '#FFD98A', this.x, this.y - 44 * k, 62 * k, lit * w.night * .6, true); },
        tap: function (px, py, w) { this.sq.vel += 3; w.tentTime(); },
        onGlow: function () { this.sq.vel += 4; this.peek = 1.2; }
      });

      // drawing corner
      var es = easelSprite(L);
      this.easel = this.add({
        x: L.easelX, y: L.easelY, r: 38, hy: 52 * k, t: 0, sq: { v: 0, vel: 0 }, wig: 0, d: null, prog: 0, busy: false,
        update: function (dt) { this.t += dt; U.spring(this.sq, 0, 170, 8, Math.min(dt, 1 / 30)); },
        draw: function (c) {
          var q = this.sq.v;
          c.save(); c.translate(this.x, this.y); c.rotate(this.wig > 0 ? sin(this.t * 22) * .03 : 0); c.scale(1 + q * .05, 1 - q * .05);
          c.drawImage(es.c, -es.w / 2, -es.h + 2, es.w, es.h);
          if (this.d && this.prog > 0) {
            var n = Math.max(2, Math.floor(this.d.pts.length * this.prog)), pts = [];
            for (var j = 0; j < n; j++) pts.push([this.d.pts[j][0] * 40 * k, -60 * k + this.d.pts[j][1] * 40 * k]);
            H.Doodle.line(c, pts, this.d.c, 3.4);
          } else { // a friendly crayon squiggle says "draw with me"
            c.globalAlpha = .5; c.strokeStyle = '#FFB6D9'; c.lineWidth = 2.6; c.lineCap = 'round';
            c.beginPath(); c.moveTo(-16 * k, -52 * k); c.bezierCurveTo(-8 * k, -76 * k, -2 * k, -40 * k, 6 * k, -62 * k); c.bezierCurveTo(10 * k, -72 * k, 16 * k, -66 * k, 17 * k, -56 * k); c.stroke();
          }
          c.restore();
        },
        tap: function (px, py, w) { this.sq.vel += 3; w.paint(); },
        onGlow: function () { this.sq.vel += 4; }
      });

      // floor piano
      var mats = matSprite(L), nk = KEYS.length, kw = (L.matX1 - L.matX0) / nk;
      this.mat = this.add({
        x: (L.matX0 + L.matX1) / 2, y: L.matY + L.matH / 2, r: 1, z: L.fl + 1, t: 0, press: [0, 0, 0, 0, 0, 0], wig: 0, sq: { v: 0, vel: 0 }, hy: 0,
        hit: function (px, py) { return (px > L.matX0 - 4 && px < L.matX1 + 4 && py > L.matY - 3 && py < L.matY + L.matH + 5) ? .45 : 9; },
        update: function (dt) { this.t += dt; for (var j = 0; j < nk; j++) this.press[j] = Math.max(0, this.press[j] - dt * 2.4); },
        draw: function (c) {
          Art.put(c, mats, L.matX0 - 14, L.matY - 6, 0, 0);
          for (var j = 0; j < nk; j++) {
            var p = this.press[j] + (this.wig > 0 ? .35 + .3 * sin(this.t * 8 + j) : 0);
            if (p <= 0.01) continue;
            var x0b = L.matX0 + j * kw, ins = 9, kt = kw - ins * 2 / nk, x0t = L.matX0 + ins + j * kt;
            c.save(); c.globalAlpha = Math.min(.75, p * .75); c.fillStyle = '#FFFFFF';
            c.beginPath(); c.moveTo(x0t + 1.5, L.matY); c.lineTo(x0t + kt - 1.5, L.matY); c.lineTo(x0b + kw - 1.5, L.matY + L.matH); c.lineTo(x0b + 1.5, L.matY + L.matH); c.closePath(); c.fill();
            c.restore();
          }
        },
        key: function (j, w, soft) {
          this.press[j] = 1; H.A.tone('toy', j, soft ? .4 : .62);
          var cx = L.matX0 + (j + .5) * kw;
          P.spawn({ type: 'note', x: cx, y: L.matY, vx: U.rand(-16, 16), vy: -80, g: -10, size: 8.5, color: KEYS[j], life: 1.3, vr: 0, rot: U.rand(-.4, .4) });
          return cx;
        },
        tap: function (px, py, w) {
          var j = U.clamp(Math.floor((px - L.matX0) / kw), 0, nk - 1), cx = this.key(j, w), h = w.hannah;
          w.tried.mat = 1; G.wonder(.3);
          if (w.moving || w.asleep) return;             // fast asleep: the notes become a lullaby
          var ty = L.matY + L.matH * .62;
          if (U.dist(h.x, h.y, cx, ty) < 18) { if (!h.act) h.play('hop'); return; }
          w.walkTo(cx, ty, function () { h.play('hop'); }, 190);
        },
        onGlow: function (w) { var self2 = this; for (var j = 0; j < nk; j++) (function (q) { G.after(q * .1, function () { self2.key(q, w, true); }); })(j); }
      });

      // visitors on the floor
      var spots = [[352, Hh * .802], null, [98, Hh * .772]];
      for (i = 0; i < vs.length; i++) {
        if (!spots[i]) continue;
        e = new H.Friend(vs[i], spots[i][0], spots[i][1], { s: (vs[i] === 'bear' ? .68 : .82) * L.hk, flip: spots[i][0] > W / 2 ? 1 : -1 });
        e.tap = function (px, py, w) {
          if (w.asleep) { this.bounce(); H.A.sfx('yawn', { vol: .4 }); P.burst('z', this.x + 10, this.top(), 2, { a0: -1.9, a1: -1.2, s0: 20, s1: 40, g: -10, colors: ['#C9B6FF'], z0: 5, z1: 7, l0: 1, l1: 1.5 }); return; }
          this.jump(18); this.voice(.8); this.emote('laugh', 1.2); H.A.tone('mar', U.randi(5, 10), .4); G.wonder(.4);
          P.burst('heart', this.x, this.top(), 3, { a0: -2.4, a1: -.7, s0: 20, s1: 60, g: -25, colors: ['#F04BAE', '#FFB6D9'], z0: 4, z1: 6 });
        };
        e.onGlow = function () { this.jump(20); this.emote('laugh', 2); };
        e.hy = e.K.h * e.s * .42; e.r = Math.max(e.r, 34);
        this.visitors.push(this.add(e));
      }

      // basket of creations + the things already put up
      var tray = traySprite(L);
      this.add({ x: 239, y: L.trayY, r: 0, z: 9700, draw: function (c) { Art.put(c, tray, 239, L.trayY + 2, .5, .5); } });
      this.pool = this.makePool();
      this.stickers = [null, null, null, null];
      this.placed = [];
      for (i = 0; i < S.home.items.length; i++) this.placed.push(this.add(new Placed(this, S.home.items[i])));
      for (i = 0; i < 4; i++) this.fillSlot(i, true);

      // a butterfly keeps the room company
      var bf = new H.Butterfly(250, L.winY + 40); bf.area = this.flutter; bf.pickTarget(); this.addButterfly(bf);

      var h = this.hannah;
      h.x = 206; h.y = Hh * .835;
    },

    exit: function () { H.A.quiet(1, .4); WP.exit.call(this); },
    enter: function (opts) {
      WP.enter.call(this, opts);
      if (opts && opts.resume && this.L) this.settle();
    },
    // coming back from the Heart Bloom: anything that was half-way through simply finishes
    settle: function () {
      var h = this.hannah, L = this.L, i, e;
      this.moving = false; this.hannaZ = undefined;
      this.night = this.asleep ? 1 : 0;
      if (this.inBed) { h.x = L.bedX + 6 * L.k; h.y = L.loftY - 38 * L.k; h.setMode('sit'); h.pose = this.asleep ? sleepPose : null; this.up = true; }
      else { h.pose = null; h.fidget = true; this.up = false; this.asleep = false; this.night = 0; if (h.y < L.floor0) { h.x = L.ladX; h.y = L.floor0 + 2; } if (!this.tent.inside) h.setMode('ground'); }
      this.ward.busy = false; this.ward.open = 0; this.easel.busy = false; this.easel.d = null; this.easel.prog = 0;
      this.mb.playing = 0; this.mb.open = 0; this.tent.open = this.tent.open > .5 ? 1 : 0;
      for (i = 0; i < this.ents.length; i++) {
        e = this.ents[i];
        if (e instanceof FlyArt && !e.dead) { e.dead = true; e.fr.d = e.d; }
        if (e instanceof Sticker && e.fly && !e.dead) { e.fly = false; e.drag = true; e.z = 9800 + e.slot; e.x = L.slots[e.slot]; e.y = L.trayY - 2; }
        if (e instanceof Dream && !this.asleep) e.back = true;
      }
      for (i = 0; i < 4; i++) if (!this.stickers[i] || this.stickers[i].dead) this.fillSlot(i, true);
      H.A.quiet(this.asleep ? .5 : 1, .6);
    },

    // ---------- the basket: a rotating choice of the child's own creations
    makePool: function () {
      var S = H.Save.data, pool = [], i, cats = { draw: [], flower: [], star: [], heart: [], friend: [] };
      for (i = S.drawings.length - 1; i >= 0 && cats.draw.length < 6; i--) cats.draw.push({ t: 'draw', id: S.drawings[i].id });
      for (i = S.flowers.length - 1; i >= 0 && cats.flower.length < 4; i--) cats.flower.push({ t: 'flower', kind: S.flowers[i].k, c: S.flowers[i].c, d: S.flowers[i].d || 0 });
      if (!cats.flower.length) cats.flower.push({ t: 'flower', kind: 'daisy', c: '#FF8FC4', d: 0 });
      var sc = ['#FFC967', '#FFB6D9', '#9EDFFF', '#C9B6FF'], hc = ['#F04BAE', '#A789F5', '#FF9F5A'];
      for (i = 0; i < sc.length; i++) cats.star.push({ t: 'star', c: sc[i] });
      for (i = 0; i < hc.length; i++) cats.heart.push({ t: 'heart', c: hc[i] });
      for (var kd in S.found) if (S.found[kd] && H.Friend.KINDS[kd]) cats.friend.push({ t: 'friend', kind: kd });
      var order = ['draw', 'flower', 'star', 'heart', 'friend', 'draw', 'star', 'flower', 'heart', 'friend'], guard = 0, more = true;
      while (more && guard++ < 12) {
        more = false;
        for (i = 0; i < order.length; i++) { var q = cats[order[i]]; if (q.length) { pool.push(q.shift()); more = true; } }
      }
      return pool;
    },
    inUse: function (key) {
      var i;
      for (i = 0; i < this.stickers.length; i++) if (this.stickers[i] && !this.stickers[i].dead && itemKey(this.stickers[i].item) === key) return true;
      for (i = 0; i < this.placed.length; i++) { var it = this.placed[i].item; if (it.t !== 'star' && it.t !== 'heart' && itemKey(it) === key) return true; }
      return false;
    },
    fillSlot: function (slot, quiet) {
      var n = this.pool.length, it = null, i;
      for (i = 0; i < n && !it; i++) { var cand = this.pool[(this.poolI + i) % n]; if (!this.inUse(itemKey(cand))) { it = cand; this.poolI = (this.poolI + i + 1) % n; } }
      if (!it) it = { t: 'star', c: U.pick(['#FFC967', '#FFB6D9', '#9EDFFF']) };
      var copy = {}; for (var kx in it) copy[kx] = it[kx];
      var st = this.stickers[slot] = this.add(new Sticker(this, slot, copy));
      if (quiet) { st.sq.vel = 0; st.t = 5; } else H.A.sfx('pop', { vol: .4, pitch: slot });
      return st;
    },
    refill: function () { this.pool = this.makePool(); },
    place: function (it, x, y, slot) {
      var S = H.Save.data, L = this.L, self = this, i;
      x = U.clamp(x, 22, L.W - 22); y = U.clamp(y, L.beamY + 26, L.trayTop - 8);
      it.x = x / L.W; it.y = y / L.H;
      S.home.items.push(it);
      while (S.home.items.length > 14) { // the oldest decoration quietly makes room
        var old = S.home.items.shift();
        for (i = this.placed.length - 1; i >= 0; i--) if (this.placed[i].item === old) { this.placed[i].dead = true; this.placed.splice(i, 1); }
      }
      H.Save.save();
      var pl = this.add(new Placed(this, it)); this.placed.push(pl);
      H.A.sfx('place'); H.A.sfx('sparkle', { vol: .5 }); H.A.tone('cel', U.randi(6, 11), .4);
      P.burst(['spark', 'heart'], x, y, 9, { s0: 30, s1: 100, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 6 });
      this.tried.deco = 1; this.placedN++;
      G.wonder(1);
      this.discover({ k: 'moment', id: 'myHome', w: 'home', uid: 'm-home' }, true);
      var h = this.hannah;
      if (!h.busy() && !this.asleep && !this.up) { h.lookAt(x, y); h.play(this.placedN === 1 ? 'clap' : U.pick(['amazed', 'hop', 'cheer'])); if (this.placedN === 1) H.Voice.say('idea', h); }
      if (slot !== undefined) G.after(.6, function () { self.fillSlot(slot); });
      if (this.asleep && this.night > .6 && it.t === 'draw') H.Save.secret('bedtimeDrawing');
      return pl;
    },
    unplace: function (pl) {
      var S = H.Save.data, i = S.home.items.indexOf(pl.item);
      if (i >= 0) S.home.items.splice(i, 1);
      i = this.placed.indexOf(pl); if (i >= 0) this.placed.splice(i, 1);
      pl.dead = true; H.Save.save(); H.A.sfx('pop', { vol: .5 });
      P.burst('spark', pl.x, pl.y, 6, { s0: 30, s1: 80, colors: ['#FFE9A8', '#fff'], z0: 2.5, z1: 5 });
    },
    // tap alternative to dragging: the sticker hops to a nice free spot by itself
    autoPlace: function (st) {
      var L = this.L, self = this, spots = [[.13, .46], [.31, .485], [.45, .4], [.64, .535], [.87, .535], [.47, .215], [.92, .86], [.52, .925], [.2, .57], [.4, .56], [.72, .33], [.93, .36]], best = null, i, j;
      for (i = 0; i < spots.length && !best; i++) {
        var sx = spots[i][0] * L.W, sy = spots[i][1] * L.H, free = true;
        for (j = 0; j < this.placed.length; j++) if (U.dist(sx, sy, this.placed[j].x, this.placed[j].y) < 46) free = false;
        if (free) best = [sx, sy];
      }
      if (!best) best = [U.rand(40, L.W - 40), U.rand(L.H * .38, L.H * .6)];
      st.fly = true; st.drag = false; st.z = 9900; H.A.sfx('boing', { vol: .5 });
      G.tween(st, { x: best[0], y: best[1] + 4 }, .6, U.ease.outBack, function () { st.dead = true; self.place(st.item, best[0], best[1], st.slot); });
    },

    // ---------- drawing: every picture becomes framed artwork
    strokeMade: function (info, s) {
      if (info.kind === 'dot') return false;
      var d = H.Doodle.save(info, s.color, 'art', 'home');
      this.hang(d, info.cx, info.cy, Math.max(info.box.w, info.box.h));
      this.tried.draw = 1; this.refill();
      this.discover({ k: 'moment', id: 'myHome', w: 'home', uid: 'm-home' }, true);
      return true;
    },
    hang: function (d, x, y, size) {
      var fr = this.frames[this.frameI++ % this.frames.length];
      if (fr.out && fr.dream) { fr.dream.dead = true; fr.dream = null; fr.out = false; }
      this.add(new FlyArt(this, d, x, y, size, fr));
      H.A.sfx('whoosh', { vol: .35 });
    },
    // tap alternative: Hannah paints a little picture herself
    paint: function () {
      var self = this, h = this.hannah, L = this.L, ez = this.easel;
      this.tried.easel = 1;
      if (ez.busy || this.moving) return;
      ez.busy = true;
      this.walkTo(L.easelX + 56, L.easelY - 8, function () {
        var s = U.pick(STARTER);
        ez.d = { pts: shapePts(s[0]), c: U.pick(U.rainbow), kind: 'art', starter: true }; ez.prog = 0;
        h.lookAt(ez.x, ez.y - 60 * L.k); h.play('point', { x: ez.x + 6, y: ez.y - 60 * L.k, dur: 1.5 });
        G.tween(ez, { prog: 1 }, 1.2, U.ease.lin);
        for (var i = 0; i < 4; i++) G.after(i * .28, function () { H.A.sfx('tap', { vol: .5 }); H.A.tone('mar', U.randi(5, 10), .3); });
        G.after(1.45, function () {
          var d = ez.d; ez.d = null; ez.prog = 0; ez.busy = false;
          self.hang(d, ez.x, ez.y - 60 * L.k, 40 * L.k);
          h.play('clap'); H.Voice.say('together', h);
          G.wonder(1);
        });
      });
      G.after(6, function () { ez.busy = false; });
    },

    // ---------- wardrobe: a new outfit every time
    dressUp: function () {
      var self = this, h = this.hannah, L = this.L, wd = this.ward, S = H.Save.data;
      this.tried.ward = 1;
      if (wd.busy || this.moving) return;
      wd.busy = true;
      this.walkTo(L.wardX + 58, L.floor0 + 14, function () {
        G.tween(wd, { open: 1 }, .4, U.ease.outBack);
        H.A.sfx('knock', { vol: .4 }); H.A.sfx('sparkle');
        P.burst('spark', wd.x, wd.y - 86 * L.k, 14, { s0: 40, s1: 130, colors: U.rainbow, z0: 3, z1: 6 });
        h.lookPlayer(); h.play('spin');
        G.after(.42, function () {
          h.outfit = S.home.outfit = ((S.home.outfit || 0) + 1) % H.Hannah.OUTFITS; H.Save.save();
          H.A.sfx('whoosh', { vol: .4 }); H.A.tone('cel', 7 + h.outfit, .5);
          P.burst(['spark', 'star'], h.x, h.y - 70 * h.s, 12, { s0: 50, s1: 150, colors: [OUTFIT[h.outfit], '#FFE9A8', '#fff'], z0: 3, z1: 6.5 });
        });
        h.then('cheer');
        G.after(1.7, function () { G.tween(wd, { open: 0 }, .45, U.ease.io2); wd.busy = false; if (U.chance(.5)) H.Voice.say('likeme', h); });
        G.wonder(1);
        self.discover({ k: 'moment', id: 'myHome', w: 'home', uid: 'm-home' }, true);
      });
      G.after(6, function () { wd.busy = false; });
    },

    // ---------- music box: plays back the melodies the child has made
    playBox: function () {
      var S = H.Save.data, mb = this.mb, L = this.L, notes = null, i;
      this.tried.mb = 1;
      if (mb.playing > 0) return;
      if (S.melodies && S.melodies.length) {
        var m = S.melodies[(S.melodies.length - 1 - (mb.mi++ % S.melodies.length))];
        if (m && !m.length && m.notes) m = m.notes;
        if (m && m.length) { notes = []; for (i = 0; i < m.length && notes.length < 16; i++) if (typeof m[i] === 'number') notes.push(m[i]); }
      }
      if (!notes || notes.length < 2) notes = [-2, 0, 2, 1, -2, 0, 2, 3];      // Hannah's own little theme
      G.tween(mb, { open: 1 }, .35, U.ease.outBack);
      mb.playing = notes.length * .3 + .7;
      H.A.sfx('twinkle', { vol: .4 });
      for (i = 0; i < notes.length; i++) {
        (function (q) {
          G.after(.3 + q * .3, function () {
            H.A.tone('box', notes[q], .55);
            P.spawn({ type: 'note', x: mb.x + U.rand(-10, 10), y: mb.y - 84 * L.k, vx: U.rand(-24, 24), vy: -70, g: -8, size: 7.5, color: U.pick(['#A789F5', '#FFC967', '#FF8FC4']), life: 1.4, vr: 0, rot: U.rand(-.4, .4) });
          });
        })(i);
      }
      var h = this.hannah;
      if (!this.asleep && !this.up && !this.moving) {
        var dance = function () { h.lookAt(mb.x, mb.y - 60); h.play('sway'); h.then('dance'); };
        if (abs(h.x - mb.x) < 56 && h.y < L.floor0 + 46) this.walkTo(mb.x + 66, L.floor0 + 40, dance, 170); else if (!h.busy()) dance();
      }
      G.wonder(.6);
    },

    // ---------- reading tent
    tentTime: function () {
      var self = this, h = this.hannah, L = this.L, tn = this.tent;
      this.tried.tent = 1;
      if (this.moving) return;
      if (tn.open > .5) {
        G.tween(tn, { open: 0 }, .45, U.ease.io2); H.A.sfx('whoosh', { vol: .3 });
        if (tn.inside) { tn.inside = false; h.setMode('ground'); h.play('hop'); }
        return;
      }
      G.tween(tn, { open: 1 }, .5, U.ease.outBack);
      H.A.sfx('whoosh', { vol: .3 }); H.A.sfx('twinkle', { vol: .5 });
      P.burst('spark', tn.x, tn.y - 50 * L.k, 8, { s0: 30, s1: 90, colors: ['#FFE08A', '#fff', '#FFB6D9'], z0: 2.5, z1: 5 });
      if (tn.reader) { tn.peek = 1.4; G.after(.4, function () { var K = H.Friend.KINDS[tn.reader]; if (K && K.sound) H.A.sfx(K.sound, { vol: .6 }); }); }
      this.walkTo(L.tentX - 46, L.floor0 + 12, function () {
        if (tn.open < .5) return;
        h.setMode('sit'); tn.inside = true; h.lookAt(tn.x + 40, tn.y - 30);
        if (tn.reader && U.chance(.6)) H.Voice.say('hi', h);
      });
      G.wonder(.6);
    },

    // ---------- bedtime
    walkTo: function (x, y, done, speed) {
      var self = this, f = this.floor;
      if (this.moving) return;
      if (this.tent.inside) this.tent.inside = false;
      if (this.up) {
        if (this.asleep) this.wake();
        this.comeDown(function () { self.hannah.walkTo(U.clamp(x, 36, G.W - 36), U.clamp(y, f[0], f[1]), done, speed); });
        return;
      }
      this.hannah.walkTo(U.clamp(x, 36, G.W - 36), U.clamp(y, f[0], f[1]), done, speed);
    },
    climb: function (up, done) {
      var self = this, h = this.hannah, L = this.L;
      this.busy = true; this.hannaZ = 9000; h.stop(); h.x = L.ladX;
      h.pose = function (hh) {
        var ph = G.t * 12;
        hh.T('alS', 2.3 + sin(ph) * .45); hh.T('arS', 2.3 - sin(ph) * .45); hh.T('alE', -.7); hh.T('arE', -.7);
        hh.T('llL', Math.max(0, sin(ph)) * .5); hh.T('lrL', Math.max(0, -sin(ph)) * .5); hh.T('ly', up ? -.6 : .6);
      };
      for (var i = 0; i < 4; i++) G.after(i * .2, function () { H.A.sfx('step', { vol: .5 }); });
      G.tween(h, { y: up ? L.loftY : L.floor0 + 2 }, .8, U.ease.io2, function () {
        h.pose = null; self.busy = false; self.hannaZ = undefined; self.up = up;
        if (done) done();
      });
    },
    goBed: function () {
      var self = this, h = this.hannah, L = this.L;
      if (this.moving || this.inBed) return;
      this.walkTo(L.ladX, L.floor0 + 2, function () {
        self.moving = true;
        self.climb(true, function () {
          h.walkTo(L.bedX - 30 * L.k, L.loftY, function () {
            h.play('hop'); H.A.sfx('boing', { vol: .5 });
            G.tween(h, { x: L.bedX + 6 * L.k, y: L.loftY - 38 * L.k }, .45, U.ease.out2, function () {
              h.setMode('sit'); self.inBed = true; self.moving = false; self.bed.sq.vel += 4;
              self.sleep();
            });
          });
        });
      });
    },
    comeDown: function (done) {
      var self = this, h = this.hannah, L = this.L;
      if (this.moving) return;
      this.moving = true;
      if (this.inBed) { this.inBed = false; h.setMode('ground'); h.pose = null; h.y = L.loftY; h.x = L.bedX - 30 * L.k; h.play('hop'); }
      h.walkTo(L.ladX, L.loftY, function () { self.climb(false, function () { self.moving = false; if (done) done(); }); });
    },
    sleep: function () {
      var self = this, h = this.hannah, i;
      if (this.asleep) return;
      this.asleep = true; h.fidget = false; h.lookPlayer();
      h.play('yawn', { done: function () { if (self.asleep) h.pose = sleepPose; } });
      H.A.sfx('yawn'); H.Voice.say('night', h, { force: true });
      G.tween(this, { night: 1 }, 1.8, U.ease.io2);
      H.A.quiet(.5, 1.5);
      if (!this.lights.mode) this.lights.set(1);
      for (i = 0; i < this.visitors.length; i++) this.visitors[i].setMood('sleep');
      G.after(2.3, function () { if (self.asleep) self.dreams(); });
      G.wonder(1);
    },
    // the drawings on the walls wake up and play while Hannah sleeps
    dreams: function () {
      var mine = false, any = false, i, fr;
      for (i = 0; i < this.frames.length; i++) {
        fr = this.frames[i];
        if (fr.out || !fr.d) continue;
        fr.out = true; fr.sq.vel += 5; fr.dream = this.add(new Dream(this, fr, i)); any = true;
        if (!fr.d.starter) mine = true;
        P.burst('spark', fr.x, fr.y, 8, { s0: 30, s1: 90, colors: [fr.d.c, '#FFF2B0', '#fff'], z0: 3, z1: 6 });
      }
      for (i = 0; i < this.placed.length; i++) if (this.placed[i].item.t === 'draw') { mine = true; this.placed[i].sq.vel += 5; }
      if (any) { H.A.sfx('sparkle', { vol: .6 }); H.A.sfx('giggle', { vol: .4, pitch: 3 }); G.wonder(2); }
      if (mine) H.Save.secret('bedtimeDrawing');
    },
    wake: function () {
      var h = this.hannah, i;
      if (!this.asleep) return;
      this.asleep = false; h.fidget = true; h.pose = null;
      G.tween(this, { night: 0 }, 1.4, U.ease.io2);
      H.A.quiet(1, 1); H.A.sfx('tweet', { vol: .6 });
      h.play('stretch');
      for (i = 0; i < this.visitors.length; i++) { this.visitors[i].setMood('smile'); this.visitors[i].bounce(); }
      for (i = 0; i < this.ents.length; i++) if (this.ents[i] instanceof Dream) this.ents[i].back = true;
    },
    afterHanna: function () { if (this.asleep) this.wake(); },

    // ---------- every frame
    tick: function (dt) {
      var h = this.hannah;
      if (this.asleep && this.inBed) {
        this.zzz -= dt;
        if (this.zzz <= 0) { this.zzz = 1.5; P.spawn({ type: 'z', x: h.pt.head[0] + 22 * h.s, y: h.pt.head[1] - 40 * h.s, vx: 10, vy: -22, g: -6, size: 7, color: '#D9CCFF', life: 1.8, vr: 0, rot: 0, wob: 10 }); }
      }
    },
    drawBg: function (c) { Art.put(c, this.bg, 0, 0, 0, 0); },
    drawFg: function (c) {
      var n = this.night, i, e, h = this.hannah;
      if (n > .01) { c.fillStyle = 'rgba(58,62,132,' + (.4 * n).toFixed(3) + ')'; c.fillRect(-30, -30, G.W + 60, G.H + 60); }
      for (i = 0; i < this.ents.length; i++) { e = this.ents[i]; if (e.drawLate && !e.dead) e.drawLate(c, this); }
      if (n > .01) Art.putGlow(c, '#FFE2B0', h.x, h.y - 60 * h.s, 110, .3 * n, true);
    },

    tapGround: function (x, y) {
      H.A.sfx('tap');
      P.burst('spark', x, y, 4, { a0: -2.6, a1: -.5, s0: 20, s1: 70, g: 60, colors: ['#FFE9A8', '#FFFFFF', '#FFB6D9'], z0: 2.5, z1: 4.5, l0: .4, l1: .8 });
    },
    tapSky: function (x, y) { this.sparkle(x, y, 5); },
    onListen: function () {
      var i;
      this.answer(this.mb, null, 0);
      for (i = 0; i < 3; i++) (function (q) { G.after(.15 + q * .22, function () { H.A.tone('box', [0, 2, 4][q], .45); }); })(i);
      for (i = 0; i < this.visitors.length; i++) this.answer(this.visitors[i], H.Friend.KINDS[this.visitors[i].kind].sound, .7 + i * .4);
      if (this.tent.reader) this.tent.peek = 1.2;
    },
    onGlow: function () {
      var L = this.L, i;
      for (i = 0; i < 10; i++) P.spawn({ type: 'spark', x: U.rand(20, L.W - 20), y: U.rand(L.beamY + 20, L.fl), size: U.rand(3, 6), color: U.pick(['#FFE9A8', '#FFB6D9', '#fff', '#D9CCFF']), life: U.rand(.8, 1.6), g: 10, drag: 2, delay: U.rand(0, .6) });
      for (i = 0; i < 6; i++) this.win.hop[i] = 1;
    },
    hintTarget: function () {
      if (this.asleep || this.moving) return null;
      var t = this.tried, list = [['mat', this.mat], ['ward', this.ward], ['deco', this.stickers[0]], ['mb', this.mb], ['win', this.win], ['tent', this.tent], ['bed', this.bed], ['easel', this.easel], ['garden', this.flowers[0]], ['lights', this.lights], ['frames', this.frames[1]], ['shelf', this.shelf]];
      for (var i = 0; i < list.length; i++) if (!t[list[i][0]] && list[i][1] && !list[i][1].dead) return list[i][1];
      return U.pick([this.mat, this.mb, this.win, this.frames[0]]);
    }
  });
})();
