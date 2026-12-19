/* Hannah — The Little Wonder · the Wonder Book
   A picture album of everything the child has found, grown, drawn and made.
   It only ever shows what exists: no empty slots, no counters, no percentages. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var CARD = 150, INNER = 126;
  var TAPE = { hannah: '#FFB6D9', friend: '#FFC967', flower: '#A9EACB', draw: '#FF8FC4', wonder: '#B9A2FF', moment: '#FFC967', flight: '#9EDFFF', melody: '#7FDDD6', constellation: '#8FA6F0', bloom: '#F04BAE' };
  var BACK = { hannah: ['#FFF8EA', '#FFEFD2'], friend: ['#FFF3D6', '#FFE2B8'], flower: ['#E9FAEF', '#CDEFD9'], draw: ['#FFF8EA', '#FFEFD8'], wonder: ['#F1EBFF', '#DCD0FF'], moment: ['#EAF6FF', '#FFE9F3'], flight: ['#CFEBFF', '#FFE6F1'], melody: ['#D6F4F4', '#BFE6F5'], constellation: ['#7E86D8', '#B79BEA'], bloom: ['#FFE9F3', '#FFF3CF'] };

  // Hannah's hand-drawn face as a constellation (for the picture of the night she and the child drew it)
  function starFace(c, s, t) {
    var k = s / 100, i;
    var head = [], n = 10;
    for (i = 0; i < n; i++) { var a = i / n * TAU - Math.PI / 2; head.push([cos(a) * 24 * k, sin(a) * 21 * k - 2 * k]); }
    var earL = [[-18 * k, -14 * k], [-34 * k, -12 * k], [-40 * k, 8 * k], [-33 * k, 26 * k], [-24 * k, 12 * k]];
    var earR = [[18 * k, -14 * k], [34 * k, -12 * k], [40 * k, 8 * k], [33 * k, 26 * k], [24 * k, 12 * k]];
    c.save();
    c.strokeStyle = 'rgba(255,246,214,.75)'; c.lineWidth = 1.6 * k + .6; c.lineJoin = 'round'; c.lineCap = 'round';
    var shapes = [head.concat([head[0]]), earL, earR];
    for (i = 0; i < shapes.length; i++) { c.beginPath(); for (var j = 0; j < shapes[i].length; j++) c.lineTo(shapes[i][j][0], shapes[i][j][1]); c.stroke(); }
    c.beginPath(); c.arc(0, 4 * k, 8 * k, .2 * Math.PI, .8 * Math.PI); c.stroke();
    c.beginPath(); c.moveTo(-7 * k, -27 * k); c.lineTo(0, -23 * k); c.lineTo(7 * k, -27 * k); c.lineTo(7 * k, -19 * k); c.lineTo(0, -23 * k); c.lineTo(-7 * k, -19 * k); c.closePath(); c.stroke();
    var pts = head.concat(earL, earR, [[-9 * k, -4 * k], [9 * k, -4 * k], [0, 3 * k]]);
    for (i = 0; i < pts.length; i++) {
      var big = i >= pts.length - 3;
      c.save(); c.translate(pts[i][0], pts[i][1]); c.globalAlpha = .75 + .25 * sin((t || 0) * 3 + i);
      H.shape(c, 'spark', (big ? 4.2 : 2.6) * k + .6, big ? '#FFE08A' : '#FFFBE6', i); c.restore();
    }
    c.restore();
  }

  // paint one album picture centred on 0,0 inside a square of side s
  function paint(c, e, s, t, live) {
    var k = s / 100, i, S = H.Save.data;
    var bk = BACK[e.k] || BACK.draw, r = U.rng((e.t || 7) % 9973 + 3);
    // soft watercolour background
    c.save();
    Art.panel(c, -s / 2, -s / 2, s, s, 10 * k, null);
    var clip = new Path2D(); clip.moveTo(-s / 2 + 8 * k, -s / 2); clip.lineTo(s / 2 - 8 * k, -s / 2); clip.quadraticCurveTo(s / 2, -s / 2, s / 2, -s / 2 + 8 * k); clip.lineTo(s / 2, s / 2 - 8 * k); clip.quadraticCurveTo(s / 2, s / 2, s / 2 - 8 * k, s / 2); clip.lineTo(-s / 2 + 8 * k, s / 2); clip.quadraticCurveTo(-s / 2, s / 2, -s / 2, s / 2 - 8 * k); clip.lineTo(-s / 2, -s / 2 + 8 * k); clip.quadraticCurveTo(-s / 2, -s / 2, -s / 2 + 8 * k, -s / 2); clip.closePath();
    c.clip(clip);
    var g = c.createLinearGradient(0, -s / 2, 0, s / 2);
    g.addColorStop(0, bk[0]); g.addColorStop(1, bk[1]);
    c.fillStyle = g; c.fillRect(-s / 2, -s / 2, s, s);
    for (i = 0; i < 5; i++) { c.fillStyle = U.rgba(i % 2 ? '#FFFFFF' : bk[1], .22); c.beginPath(); c.ellipse((r() - .5) * s, (r() - .5) * s, s * (.2 + r() * .25), s * (.14 + r() * .2), r() * 3, 0, TAU); c.fill(); }
    var bob = live ? sin(t * 5) : 0;

    switch (e.k) {
      case 'hannah': {
        var por = H.Hannah.portrait(200, 0);
        c.drawImage(por.c, -s * .43, -s * .53 + 2 * k, s * .86, s * .86);
        var nm = H.NAME || {}, lab = (nm.en || 'Hannah') + (nm.zh ? ' · ' + nm.zh : '');
        c.font = '700 ' + (s * .085).toFixed(1) + 'px "Chalkboard SE","Marker Felt","Comic Sans MS","Kaiti SC","PingFang SC","Microsoft YaHei",sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(255,253,244,.95)'; c.lineWidth = s * .03; c.strokeText(lab, 0, s * .455);
        c.fillStyle = '#E0409D'; c.fillText(lab, 0, s * .455);
        break;
      }
      case 'friend': {
        var K = H.Friend.KINDS[e.id];
        if (K) {
          var fs = Math.min(s * .62 / K.w, s * .66 / K.h);
          c.fillStyle = 'rgba(120,90,60,.12)'; c.beginPath(); c.ellipse(0, s * .31, s * .26, s * .045, 0, 0, TAU); c.fill();
          H.Friend.stamp(c, e.id, 0, s * .3 - (live ? abs(bob) * 7 * k : 0), fs, live ? 'laugh' : 'smile');
          Art.heart(c, s * .3, -s * .28 + bob * 2, 6 * k, '#F04BAE');
        }
        break;
      }
      case 'flower': {
        var col = e.c || '#FF8FC4', sway = live ? bob * .12 : .04;
        c.save(); c.translate(0, s * .4);
        c.fillStyle = '#B98556'; c.beginPath(); c.ellipse(0, 0, s * .2, s * .05, 0, 0, TAU); c.fill();
        c.rotate(sway);
        c.strokeStyle = '#3F8A5A'; c.lineWidth = 5 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4 * k, -s * .25, 0, -s * .42); c.stroke();
        c.strokeStyle = '#6FC487'; c.lineWidth = 3 * k; c.stroke();
        Art.leaf(c, 1, -s * .14, s * .22, -.5, C.leaf, { rnd: U.rng(3) }); Art.leaf(c, -1, -s * .2, s * .2, Math.PI + .5, C.leaf, { rnd: U.rng(4) });
        c.translate(0, -s * .46);
        var dd = e.d ? H.Doodle.byId(e.d) : null;
        if (dd) H.Doodle.draw(c, dd, 0, 0, s * .5, { fill: U.rgba(U.lighten(dd.c, .55), .92), lw: 3.4 * k });
        else Art.flowerHead(c, e.kind || 'daisy', s * .155, col, { rnd: U.rng(9) });
        Art.face(c, 0, 0, s * .0105 * 1.05, { mood: live ? 'laugh' : 'smile' });
        c.restore();
        break;
      }
      case 'draw': {
        var d = H.Doodle.byId(e.id);
        if (d) {
          c.save(); c.rotate(live ? bob * .08 : 0);
          H.Doodle.draw(c, d, 0, 0, s * .68, { lw: 4.4 * k, face: d.kind === 'scribble' || d.kind === 'circle' || live, mood: live ? 'laugh' : 'smile' });
          c.restore();
        }
        break;
      }
      case 'wonder': {
        c.save(); c.rotate(-.2);
        c.strokeStyle = '#8E6FE0'; c.lineWidth = 7 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * .16, s * .2); c.lineTo(s * .32, s * .38); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-s * .03, 0, s * .27, 0, TAU); c.fill();
        c.strokeStyle = '#FFFFFF'; c.lineWidth = 7 * k; c.stroke(); c.strokeStyle = '#A789F5'; c.lineWidth = 3.6 * k; c.stroke();
        c.restore();
        c.save(); c.translate(-s * .03, 0);
        if (e.id === 'leafButterfly') { c.scale(1.5 * k, 1.5 * k); var bf = new H.Butterfly(0, 0, '#F4CF5E'); bf.t = live ? t : .4; bf.draw(c); }
        else if (e.id === 'puddleWorld') { H.Friend.stamp(c, 'fish', 0, s * .12, s * .0075, 'smile'); c.translate(s * .1, -s * .12); H.shape(c, 'bubble', 4 * k, '#BFE9FF'); }
        else if (e.id === 'fireflies') { for (i = 0; i < 4; i++) Art.putGlow(c, '#FFF0A0', cos(i * 1.7 + (live ? t : 0)) * s * .13, sin(i * 2.3 + (live ? t * 1.3 : 0)) * s * .12, 9 * k, .95, false); }
        else if (e.id === 'moonbow') Art.rainbow(c, 0, s * .1, s * .2, s * .09, Math.PI, TAU, .95, ['#FFD3E8', '#FFE6C7', '#FFF9D2', '#D8F5E0', '#D2EAFF', '#E2D9FF']);
        else if (e.id === 'starFish') { H.Friend.stamp(c, 'fish', -s * .02, s * .13, s * .007, 'smile', '#FFD766'); c.translate(s * .11, -s * .13); Art.star(c, 0, 0, s * .06, '#FFF3B8', { rot: live ? t : .3 }); }
        else if (e.id === 'cloudAnimal') { Art.cloud(c, 0, s * .02 + (live ? bob : 0), s * .36, s * .2, { rnd: r }); Art.face(c, 0, s * .03 + (live ? bob : 0), s * .0085, { mood: live ? 'laugh' : 'smile' }); }
        else if (e.id === 'shyStar') { Art.star(c, 0, 0, s * .16, '#FFE08A', { outline: '#E6A33A', lw: 1.6 * k, rot: live ? sin(t * 2) * .25 : .1 }); Art.face(c, 0, s * .012, s * .0072, { mood: live ? 'laugh' : 'smile', ink: '#B5621F' }); }
        else Art.star(c, 0, 0, s * .15, '#FFC967', { outline: '#E6A33A', lw: 1.6 * k, rot: live ? t : .2 });
        c.restore();
        for (i = 0; i < 4; i++) { c.save(); c.translate(cos(i * 1.6 + 1) * s * .36, sin(i * 1.6 + 1) * s * .36); H.shape(c, 'spark', (3 + (i % 2) * 2) * k, '#FFFFFF', i + (live ? t : 0)); c.restore(); }
        break;
      }
      case 'moment': {
        var ids = { garden: 1, sky: 1, forest: 1, ocean: 1, moon: 1, home: 1 }, wid = ids[e.w] ? e.w : (ids[String(e.id).replace(/[A-Z].*$/, '')] ? String(e.id).replace(/[A-Z].*$/, '') : 'garden');
        var is = H.islandSprite(wid), sc2 = s * .0052;
        c.save(); c.translate(0, s * .1 + (live ? bob * 2 : 0)); c.scale(sc2, sc2); c.drawImage(is.c, -95, -118, 190, 200); c.restore();
        for (i = 0; i < 5; i++) { c.save(); c.translate((i - 2) * s * .19, -s * .36 + abs(i - 2) * s * .06 + (live ? sin(t * 4 + i) * 3 : 0)); if (i % 2) Art.heart(c, 0, 0, 5 * k, '#F04BAE'); else Art.star(c, 0, 0, 7 * k, '#FFC967', { rot: i }); c.restore(); }
        break;
      }
      case 'flight': {
        var pts = [], src = e.pts || [];
        for (i = 0; i < src.length; i++) pts.push([(src[i][0] - .5) * s * .86, (src[i][1] - .5) * s * .86]);
        for (i = 0; i < 3; i++) { c.globalAlpha = .8; Art.cloud(c, (r() - .5) * s * .7, s * (.22 + r() * .2), s * .34, s * .14, { rnd: r, outline: false }); }
        c.globalAlpha = 1;
        if (pts.length > 1) {
          var to = live ? Math.max(2, Math.floor(pts.length * U.sat((t % 3.2) / 2))) : pts.length;
          Art.ribbon(c, pts, 11 * k, .95, null, 0, to);
          var lp = pts[Math.min(pts.length, to) - 1];
          c.save(); c.translate(lp[0], lp[1]); H.shape(c, 'spark', 6 * k, '#FFFFFF', t || 0); c.restore();
        }
        break;
      }
      case 'melody': {
        var notes = e.notes || [];
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6 * k; c.lineCap = 'round';
        for (i = 0; i < 4; i++) { c.beginPath(); for (var x = -s * .42; x <= s * .42; x += 6) c.lineTo(x, (i - 1.5) * s * .13 + sin(x * .05 + i) * 3 * k); c.stroke(); }
        var nn = Math.min(notes.length, 10), play = live ? Math.floor((t * 3.2) % (nn + 2)) : -1;
        for (i = 0; i < nn; i++) {
          var nx = (nn === 1 ? 0 : (i / (nn - 1) - .5)) * s * .78, ny = s * .3 - U.clamp(notes[i], 0, 14) / 14 * s * .6, on = play === i;
          c.save(); c.translate(nx, ny - (on ? 5 * k : 0));
          c.fillStyle = U.rgba(U.rainbow[notes[i] % 7], .9); c.beginPath(); c.arc(0, 0, (on ? 9.5 : 7) * k, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6 * k; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-2.4 * k, -2.6 * k, 2 * k, 0, TAU); c.fill();
          c.restore();
        }
        break;
      }
      case 'constellation': {
        for (i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,255,255,' + (.3 + r() * .5) + ')'; c.beginPath(); c.arc((r() - .5) * s, (r() - .5) * s, .7 + r() * 1.2, 0, TAU); c.fill(); }
        if (e.hannah) starFace(c, s * 1.05, live ? t : 0);
        else {
          var cp = [], sp = e.pts || [], ln = e.links || [];
          for (i = 0; i < sp.length; i++) cp.push([(sp[i][0] - .5) * s * .84, (sp[i][1] - .5) * s * .84]);
          // constellations are drawn across the upper sky: centre them in the picture
          if (cp.length) { var bb = U.bbox(cp), fit = Math.min(1.8, s * .74 / Math.max(bb.w, bb.h, 1)); for (i = 0; i < cp.length; i++) { cp[i][0] = (cp[i][0] - bb.cx) * fit; cp[i][1] = (cp[i][1] - bb.cy) * fit; } }
          c.strokeStyle = 'rgba(255,246,214,.8)'; c.lineWidth = 1.8 * k; c.lineCap = 'round';
          for (i = 0; i < ln.length; i++) { var a0 = cp[ln[i][0]], b0 = cp[ln[i][1]]; if (a0 && b0) { c.beginPath(); c.moveTo(a0[0], a0[1]); c.lineTo(b0[0], b0[1]); c.stroke(); } }
          for (i = 0; i < cp.length; i++) { c.save(); c.translate(cp[i][0], cp[i][1]); c.globalAlpha = .75 + .25 * sin((live ? t * 3 : 0) + i); H.shape(c, 'spark', 4.6 * k, '#FFF3B8', i); c.restore(); }
        }
        break;
      }
      case 'bloom': {
        Art.rainbow(c, 0, s * .3, s * .42, s * .17, Math.PI, TAU, .95);
        Art.putGlow(c, '#FFF3C4', 0, -s * .02, s * .3, .8, false);
        c.save(); c.translate(0, -s * .04 + (live ? bob * 2 : 0)); c.rotate(live ? sin(t * 2) * .1 : 0); Art.diamond(c, 0, 0, s * .15, {}); c.restore();
        var bd = e.d ? H.Doodle.byId(e.d) : null;
        if (bd) H.Doodle.draw(c, bd, s * .28, -s * .3, s * .3, { lw: 2.6 * k });
        for (i = 0; i < 5; i++) { c.save(); c.translate(cos(i * 1.3 + 2.6) * s * .34, -s * .08 + sin(i * 1.3 + 2.6) * s * .3); H.shape(c, i % 2 ? 'heart' : 'spark', (4 + i % 3) * k, i % 2 ? '#F04BAE' : '#FFFFFF', live ? t + i : i); c.restore(); }
        break;
      }
      default:
        Art.star(c, 0, 0, s * .26, '#FFC967', { outline: '#E6A33A', lw: 2 * k, rot: live ? sin(t * 2) * .3 : 0 });
    }
    c.restore();
  }

  var Book = {
    ui: { back: true, mute: true },
    ownParticles: false,

    enter: function (opts) {
      var S = H.Save.data, i, e;
      this.from = opts.from || this.from || 'map';
      this.t = 0; this.zoom = null; this.turn = null; this.swipe = null;
      // everything that still exists, in the order it happened; it always begins with Hannah's own drawing
      this.list = [{ k: 'hannah', t: 1 }];
      for (i = 0; i < S.book.length; i++) {
        e = S.book[i];
        if (e.k === 'draw' && !H.Doodle.byId(e.id)) continue;
        if (e.k === 'friend' && !H.Friend.KINDS[e.id]) continue;
        this.list.push(e);
      }
      this.cards = {};
      this.layout();
      this.page = this.pages - 1;           // open at the newest page
      var h = this.hannah = new H.Hannah();
      h.outfit = S.home.outfit || 0; h.s = .4; h.x = G.W / 2; h.y = G.H - Math.max(14, G.safe.b + 6);
      h.update(.016); h.snap();
      this.focus = [G.W / 2, G.H * .45];
      H.A.music('home');
      var self = this;
      G.after(.9, function () { h.play('wave'); });
      G.after(1.5, function () { if (self.list.length > 1) H.Voice.say('together', h); });
    },
    exit: function () { this.cards = {}; this.bg = null; },
    resize: function () { this.cards = {}; this.layout(); this.page = Math.min(this.page, this.pages - 1); this.hannah.x = G.W / 2; this.hannah.y = G.H - Math.max(14, G.safe.b + 6); },
    back: function () { G.goto(this.from === 'book' ? 'map' : this.from, {}); },

    layout: function () {
      var W = G.W, Hh = G.H;
      this.top = G.safe.t + 76; this.bot = Hh - 152;
      this.rows = (this.bot - this.top) >= 3 * CARD + 30 ? 3 : 2;
      this.per = this.rows * 2;
      this.pages = Math.max(1, Math.ceil(this.list.length / this.per));
      this.gapY = Math.min(26, (this.bot - this.top - this.rows * CARD) / (this.rows + 1));
      this.bg = Art.get('book-bg-' + Math.round(Hh), W, Hh, function (c) {
        var r = U.rng(41);
        Art.wash(c, 0, 0, W, Hh, [[0, '#CDB9F5'], [.5, '#E7C9F0'], [1, '#FFD9E6']], { rnd: r, blobs: 18 });
        // the open page
        c.save();
        c.shadowColor = 'rgba(80,50,110,.25)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
        Art.panel(c, 12, G.safe.t + 62, W - 24, Hh - G.safe.t - 62 - 128, 22, '#FFF8EA');
        c.restore();
        Art.panel(c, 12, G.safe.t + 62, W - 24, Hh - G.safe.t - 62 - 128, 22, null, '#E9D3B0', 2.5);
        c.save(); c.beginPath(); c.rect(12, G.safe.t + 62, W - 24, Hh - G.safe.t - 62 - 128); c.clip();
        Art.hatch(c, 12, G.safe.t + 62, W - 24, Hh - 190, '#E9D3B0', { n: 60, ang: 12, jit: 20, a0: .05, a1: .14, len0: .1, len1: .3, rnd: r });
        c.restore();
        // title picture instead of words: the heart diamond between two stars, on a ribbon
        var ty = G.safe.t + 38;
        c.strokeStyle = '#F04BAE'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(W / 2 - 64, ty + 2); c.quadraticCurveTo(W / 2, ty - 6, W / 2 + 64, ty + 2); c.stroke();
        c.strokeStyle = '#FF8FC4'; c.lineWidth = 9; c.stroke();
        Art.diamond(c, W / 2, ty - 1, 13, {});
        Art.star(c, W / 2 - 40, ty, 7.5, '#FFE08A', { outline: '#E6A33A', lw: 1.4 }); Art.star(c, W / 2 + 40, ty, 7.5, '#FFE08A', { outline: '#E6A33A', lw: 1.4 });
        Art.paper(c, W, Hh, .05);
      });
    },
    slot: function (i) {          // position of the i-th picture on a page
      var col = i % 2, row = Math.floor(i / 2), W = G.W;
      var gx = (W - 2 * CARD) / 3;
      return [gx + CARD / 2 + col * (CARD + gx), this.top + this.gapY + CARD / 2 + row * (CARD + this.gapY), ((i * 37 + this.page * 11) % 7 - 3) * .013];
    },
    card: function (idx) {
      var e = this.list[idx];
      if (!this.cards[idx]) {
        this.cards[idx] = Art.bake(CARD + 16, CARD + 22, function (c) {
          c.translate((CARD + 16) / 2, (CARD + 22) / 2 + 3);
          c.save(); c.shadowColor = 'rgba(90,58,46,.22)'; c.shadowBlur = 7; c.shadowOffsetY = 3;
          Art.panel(c, -CARD / 2, -CARD / 2, CARD, CARD, 12, '#FFFFFF');
          c.restore();
          paint(c, e, INNER, 0, false);
          // a strip of washi tape holds every picture in the book
          c.save(); c.translate(0, -CARD / 2 - 1); c.rotate(-.04);
          c.fillStyle = U.rgba(TAPE[e.k] || '#FFC967', .85); c.fillRect(-24, -7, 48, 14);
          c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.stroke();
          c.restore();
        }, 1.5);
      }
      return this.cards[idx];
    },

    go: function (dir) {
      var np = this.page + dir;
      if (np < 0 || np >= this.pages || this.turn) {
        if (!this.turn) { H.A.sfx('tap'); this.nudge = { t: 0, dir: dir }; }
        return;
      }
      this.zoom = null;
      this.turn = { from: this.page, to: np, dir: dir, t: 0 };
      this.page = np;
      H.A.sfx('page');
      this.hannah.play('tilt');
    },
    arrows: function () {
      var y = G.H - 62 - G.safe.b;
      return { prev: this.page > 0 ? [52, y] : null, next: this.page < this.pages - 1 ? [G.W - 52, y] : null };
    },

    onTap: function (x, y) {
      var h = this.hannah, i, a = this.arrows();
      if (this.zoom) { this.zoom.out = true; H.A.sfx('place', { vol: .5 }); return; }
      if (a.prev && U.dist(x, y, a.prev[0], a.prev[1]) < 44) { this.go(-1); return; }
      if (a.next && U.dist(x, y, a.next[0], a.next[1]) < 44) { this.go(1); return; }
      if (h.hit(x, y)) { h.play(U.pick(['laugh', 'wave', 'clap'])); H.A.sfx('giggle'); return; }
      var first = this.page * this.per;
      for (i = 0; i < this.per && first + i < this.list.length; i++) {
        var s = this.slot(i);
        if (abs(x - s[0]) < CARD / 2 + 4 && abs(y - s[1]) < CARD / 2 + 4) { this.open(first + i, i); return; }
      }
      // page edges turn the page too
      if (y > this.top && y < this.bot) { if (x < 26) { this.go(-1); return; } if (x > G.W - 26) { this.go(1); return; } }
      P.burst('spark', x, y, 5, { s0: 30, s1: 90, colors: ['#FFE9A8', '#FFB6D9', '#FFFFFF'], z0: 2.5, z1: 5 });
      H.A.tone('cel', U.randi(5, 12), .3);
    },
    // a picture comes forward and remembers its moment
    open: function (idx, slotI) {
      var e = this.list[idx], h = this.hannah, i, s = this.slot(slotI);
      this.zoom = { idx: idx, slot: slotI, k: { v: 0, vel: 0 }, t: 0, out: false, x0: s[0], y0: s[1], rot: s[2] };
      H.A.sfx('pick');
      h.lookAt(G.W / 2, G.H * .4);
      h.play(U.pick(['amazed', 'clap', 'hop']));
      switch (e.k) {
        case 'hannah': H.Voice.say('hi', h, { force: true }); break;
        case 'friend': var K = H.Friend.KINDS[e.id]; G.after(.25, function () { if (K && K.sound) H.A.sfx(K.sound); }); break;
        case 'flower': H.A.tone('mar', 7, .5); H.A.tone('mar', 9, .45, H.A.now() + .18); H.A.sfx('giggle', { vol: .5, pitch: 2 }); break;
        case 'draw': H.A.sfx('boing'); H.A.sfx('giggle', { vol: .5 }); break;
        case 'melody':
          var notes = e.notes || [];
          for (i = 0; i < Math.min(notes.length, 12); i++) H.A.tone('cel', notes[i], .5, H.A.now() + .3 + i * .3);
          break;
        case 'flight': H.A.sfx('whoosh', { vol: .5 }); H.A.sfx('sparkle'); break;
        case 'constellation': for (i = 0; i < 5; i++) H.A.tone('cel', 7 + i * 2, .35, H.A.now() + .15 + i * .16); if (e.hannah) H.Voice.say('weDrew', h, { force: true }); break;
        case 'bloom': H.A.sfx('fanfare', { vol: .7 }); break;
        case 'moment': H.A.sfx('discover'); break;
        default: H.A.sfx('sparkle');
      }
      P.burst(['spark', 'heart'], G.W / 2, G.H * .42, 10, { s0: 60, s1: 170, g: 20, colors: ['#FFE9A8', '#FFB6D9', '#FFFFFF', '#D9CCFF'], z0: 3, z1: 6, delay: .25 });
    },
    onDragStart: function (x, y) { this.swipe = { x: x, y: y }; },
    onDragEnd: function (x, y) {
      var sw = this.swipe; this.swipe = null;
      if (!sw) return;
      if (this.zoom) { this.zoom.out = true; return; }
      var dx = x - sw.x;
      if (abs(dx) > 36) this.go(dx < 0 ? 1 : -1);
    },

    update: function (dt) {
      this.t += dt;
      this.hannah.update(dt);
      if (this.turn) { this.turn.t += dt / .42; if (this.turn.t >= 1) this.turn = null; }
      if (this.nudge) { this.nudge.t += dt / .3; if (this.nudge.t >= 1) this.nudge = null; }
      if (this.zoom) {
        var z = this.zoom; z.t += dt;
        U.spring(z.k, z.out ? 0 : 1, 150, z.out ? 22 : 13, Math.min(dt, 1 / 30));
        if (z.out && z.k.v < .03) { this.zoom = null; this.hannah.lookPlayer(); }
      }
      // gentle idle invitation: the newest picture wiggles
      if (G.idle > 7 && !this.zoom && !this.turn && Math.floor(G.idle * 2) % 12 === 0) this.wigT = .8;
      if (this.wigT > 0) this.wigT -= dt;
    },

    drawPage: function (c, page, dx, alpha) {
      var first = page * this.per, i;
      for (i = 0; i < this.per && first + i < this.list.length; i++) {
        if (this.zoom && this.zoom.idx === first + i && page === this.page) continue;
        var s = this.slot(i), spr = this.card(first + i);
        var wig = (this.wigT > 0 && first + i === this.list.length - 1) ? sin(this.t * 22) * .05 : 0;
        Art.putT(c, spr, s[0] + dx, s[1] + sin(this.t * 1.3 + i * 1.7) * 1.5, s[2] + wig + dx * .0006, 1, 1, .5, .5, alpha);
      }
    },
    draw: function (c) {
      var W = G.W, Hh = G.H, i, a;
      Art.put(c, this.bg, 0, 0, 0, 0);
      // the pages
      c.save();
      c.beginPath(); c.rect(12, G.safe.t + 62, W - 24, Hh - G.safe.t - 62 - 128); c.clip();
      if (this.turn) {
        var u = U.ease.io2(this.turn.t), d = this.turn.dir;
        this.drawPage(c, this.turn.from, -d * u * W, 1 - u);
        this.drawPage(c, this.turn.to, d * (1 - u) * W, u);
      } else {
        var nd = this.nudge ? sin(this.nudge.t * Math.PI) * -this.nudge.dir * 10 : 0;
        this.drawPage(c, this.page, nd, 1);
      }
      c.restore();
      // little page beads (one per page that exists)
      if (this.pages > 1) {
        var n = Math.min(this.pages, 12), y = Hh - 138 + 20;
        for (i = 0; i < n; i++) {
          var on = Math.round(this.page / Math.max(1, this.pages - 1) * (n - 1)) === i;
          c.fillStyle = on ? C.pink : 'rgba(255,255,255,.75)';
          c.beginPath(); c.arc(W / 2 + (i - (n - 1) / 2) * 13, y, on ? 4.6 : 3.2, 0, TAU); c.fill();
        }
      }
      // big friendly page arrows
      a = this.arrows();
      var names = ['prev', 'next'];
      for (i = 0; i < 2; i++) {
        var p = a[names[i]];
        if (!p) continue;
        var pul = 1 + sin(this.t * 3 + i) * .04;
        c.save(); c.translate(p[0], p[1]); c.scale(pul, pul);
        c.fillStyle = 'rgba(90,58,46,.14)'; c.beginPath(); c.arc(1, 3, 33, 0, TAU); c.fill();
        c.fillStyle = '#FFFDF6'; c.beginPath(); c.arc(0, 0, 32, 0, TAU); c.fill();
        c.strokeStyle = C.purple; c.lineWidth = 3; c.stroke();
        Art.icon(c, i ? 'next' : 'back', 0, 0, 19, '#7A5FD0');
        c.restore();
      }
      this.hannah.draw(c);
      // the picture that came forward
      if (this.zoom) {
        var z = this.zoom, k = U.clamp(z.k.v, 0, 1.15), e = this.list[z.idx];
        c.fillStyle = 'rgba(70,45,100,' + (.34 * U.sat(k)) + ')'; c.fillRect(0, 0, W, Hh);
        var big = Math.min(2.2, (W - 36) / CARD), sc = U.lerp(1, big, k);
        var cx = U.lerp(z.x0, W / 2, U.sat(k)), cy = U.lerp(z.y0, Math.min(Hh * .42, G.safe.t + 90 + CARD * big / 2), U.sat(k));
        c.save(); c.translate(cx, cy); c.rotate(z.rot * (1 - U.sat(k)) + sin(z.t * 2) * .012 * k); c.scale(sc, sc);
        c.save(); c.shadowColor = 'rgba(60,30,90,.3)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
        Art.panel(c, -CARD / 2, -CARD / 2, CARD, CARD, 12, '#FFFFFF');
        c.restore();
        paint(c, e, INNER, z.t, true);
        c.restore();
      }
    }
  };
  G.scenes.book = Book;
  H.Book = { paint: paint };
})();
