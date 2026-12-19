/* Hannah — The Little Wonder · the floating-island map. Six worlds, all open, no locks. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos;

  // miniature worlds painted on top of each island; sprite box 190×200, island top at (95,118)
  var PAINT = {
    garden: function (c, rnd) {
      Art.island(c, 95, 120, 146, 62, { rnd: rnd, grass: '#B5EDC6', earth: '#DDB083' });
      var fl = [[-40, 44, 'daisy', '#FF8FC4', 13], [4, 62, 'tulip', '#FFC967', 12.5], [42, 40, 'puff', '#A789F5', 11], [-12, 26, 'star', '#FF9F5A', 7], [24, 22, 'daisy', '#9EDFFF', 6.5]];
      for (var i = 0; i < fl.length; i++) {
        var f = fl[i], x = 95 + f[0], y = 116;
        c.strokeStyle = C.leafDark; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4, y - f[1] * .5, x, y - f[1]); c.stroke();
        Art.leaf(c, x, y - f[1] * .3, f[4] * 1.1, -.5, C.leaf, { rnd: rnd }); Art.leaf(c, x, y - f[1] * .45, f[4] * 1.1, Math.PI + .5, C.leaf, { rnd: rnd });
        c.save(); c.translate(x, y - f[1]); Art.flowerHead(c, f[2], f[4], f[3], { rnd: rnd }); c.restore();
        if (f[4] > 10) Art.face(c, x, y - f[1], f[4] / 15, {});
      }
      Art.grass(c, 40, 120, 110, C.leafDark, 16, 9, rnd);
    },
    sky: function (c, rnd) {
      Art.rainbow(c, 95, 124, 58, 26, Math.PI, TAU, .95);
      Art.cloud(c, 95, 134, 158, 58, { rnd: rnd, tint: '#C9D8FA' });
      Art.cloud(c, 44, 118, 60, 30, { rnd: rnd, tint: '#C9D8FA', n: 3 });
      Art.cloud(c, 148, 120, 56, 28, { rnd: rnd, tint: '#C9D8FA', n: 3 });
      Art.star(c, 95, 44, 11, '#FFC967', { outline: '#EDA83A' });
      Art.face(c, 95, 140, 1.3, { ink: '#6C7BB5' });
    },
    forest: function (c, rnd) {
      Art.island(c, 95, 120, 150, 64, { rnd: rnd, grass: '#9ADDA6', earth: '#C99B6C' });
      Art.tree(c, 62, 118, .68, { rnd: rnd, color: '#7CCB8E' });
      Art.tree(c, 112, 120, .86, { rnd: rnd, color: '#8FD49A' });
      // a little round door in the big tree
      c.fillStyle = '#8A5C36'; c.beginPath(); c.ellipse(112, 108, 6.5, 9, 0, 0, TAU); c.fill();
      c.fillStyle = '#FFC967'; c.beginPath(); c.arc(114.5, 108, 1.3, 0, TAU); c.fill();
      Art.mushroom(c, 150, 120, .62, '#FF7D8E', { rnd: rnd });
      Art.mushroom(c, 34, 121, .44, '#FFB05A', { rnd: rnd });
    },
    ocean: function (c, rnd) {
      Art.island(c, 95, 126, 120, 54, { rnd: rnd, grass: '#F5DFAE', earth: '#D9B285' });
      // a dome of sea held like a giant bubble
      var p = new Path2D(); p.arc(95, 84, 52, Math.PI * .92, Math.PI * 2.08); p.quadraticCurveTo(95, 138, 45, 97);
      var g = c.createLinearGradient(0, 30, 0, 135);
      g.addColorStop(0, 'rgba(190,236,255,.92)'); g.addColorStop(.5, 'rgba(120,200,244,.94)'); g.addColorStop(1, 'rgba(84,150,220,.96)');
      c.fillStyle = g; c.fill(p);
      c.save(); c.clip(p);
      Art.hatch(c, 43, 32, 104, 100, '#FFFFFF', { n: 26, ang: 80, jit: 8, a0: .08, a1: .2, len0: .1, len1: .3, rnd: rnd });
      c.strokeStyle = '#FF8FB8'; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(66, 126); c.quadraticCurveTo(60, 110, 67, 100); c.moveTo(68, 122); c.quadraticCurveTo(76, 112, 72, 104); c.stroke();
      c.strokeStyle = '#7EDDA0'; c.beginPath(); c.moveTo(126, 126); c.quadraticCurveTo(132, 110, 124, 98); c.stroke();
      c.restore();
      H.Friend.stamp(c, 'whale', 99, 98, .44);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.arc(95, 84, 43, -2.5, -1.75); c.stroke();
      c.strokeStyle = '#5A9FDB'; c.lineWidth = 2.4; c.globalAlpha = .8; c.stroke(p); c.globalAlpha = 1;
      for (var i = 0; i < 4; i++) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(70 + i * 16, 58 - (i % 2) * 9, 2.6 + (i % 2), 0, TAU); c.stroke(); }
    },
    moon: function (c, rnd) {
      Art.putGlow(c, '#FFF0B8', 104, 58, 60, .55, false);
      Art.island(c, 95, 120, 130, 58, { rnd: rnd, grass: '#B9B4F0', earth: '#7C78C4' });
      Art.moon(c, 104, 60, 30, { rnd: rnd });
      Art.star(c, 52, 62, 7.5, '#FFE9A8'); Art.star(c, 146, 86, 5.5, '#FFE9A8'); Art.star(c, 70, 30, 4.5, '#FFFFFF');
      // a sleepy lantern
      c.strokeStyle = '#6C68B8'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(56, 118); c.lineTo(56, 96); c.stroke();
      Art.putGlow(c, '#FFD98A', 56, 92, 16, .9, false);
      c.fillStyle = '#FFD98A'; c.strokeStyle = '#E6A33A'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(56, 92, 6, 7.5, 0, 0, TAU); c.fill(); c.stroke();
      Art.bush(c, 124, 120, 36, 20, '#9E98E6', { rnd: rnd, n: 4 });
    },
    home: function (c, rnd) {
      Art.island(c, 95, 124, 164, 62, { rnd: rnd, grass: '#B5EDC6', earth: '#DDB083' });
      Art.trunk(c, 95, 122, 17, 76, '#B98556', rnd);
      var bl = [[-34, -66, 30, '#FFB6D9'], [32, -68, 30, '#A9EACB'], [0, -94, 36, '#FFC9E3'], [-4, -60, 24, '#C9F0D6']];
      for (var i = 0; i < bl.length; i++) {
        var b = bl[i], p = U.blob(95 + b[0], 122 + b[1], b[2], b[2] * .92, 9, .07, rnd);
        Art.crayon(c, p, { fill: b[3], box: [95 + b[0] - b[2], 122 + b[1] - b[2], b[2] * 2, b[2] * 2], outline: U.darken(b[3], .3), lw: 2.3, shade: .9, ang: 25, rnd: rnd });
      }
      // the treehouse
      var hp = new Path2D(); hp.rect(70, 50, 50, 40);
      Art.crayon(c, hp, { fill: '#FFF1DA', box: [70, 50, 50, 40], outline: '#D9A774', lw: 2.2, shade: .6, rnd: rnd, n: 14 });
      var rp = new Path2D(); rp.moveTo(62, 53); rp.quadraticCurveTo(95, 16, 128, 53); rp.closePath();
      Art.crayon(c, rp, { fill: C.pink, dark: '#C92F8E', box: [62, 20, 66, 34], outline: C.outline, lw: 2.3, shade: .9, rnd: rnd, n: 18 });
      c.fillStyle = '#FFE08A'; c.strokeStyle = '#D9A774'; c.lineWidth = 2; c.beginPath(); c.arc(106, 66, 7.5, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(106, 58.5); c.lineTo(106, 73.5); c.moveTo(98.5, 66); c.lineTo(113.5, 66); c.lineWidth = 1.3; c.stroke();
      c.fillStyle = '#C98A52'; c.strokeStyle = '#8A5C36'; c.lineWidth = 1.8; Art.panel(c, 76, 68, 13, 22, 6, '#C98A52', '#8A5C36', 1.8);
      Art.diamond(c, 95, 40, 5.5, { lw: 1.4 });
      c.strokeStyle = '#B98556'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(78, 90); c.lineTo(72, 122); c.moveTo(88, 90); c.lineTo(84, 122);
      for (var k = 0; k < 4; k++) { c.moveTo(77 - k * 1.4, 96 + k * 7); c.lineTo(87.4 - k * 1, 96 + k * 7); }
      c.stroke();
      Art.heart(c, 60, 60, 5, '#F04BAE'); Art.heart(c, 134, 52, 4.5, '#F04BAE'); Art.heart(c, 96, 12, 4, '#FF8FB8');
    }
  };
  var ORDER = ['home', 'forest', 'garden', 'ocean', 'sky', 'moon'];
  var POS = { sky: [112, .235], moon: [290, .185], ocean: [288, .43], garden: [100, .505], forest: [284, .69], home: [118, .80] };

  function Island(id, x, y, sc) {
    this.id = id; this.x = x; this.y = y; this.sc = sc; this.r = 74 * sc; this.hy = 22 * sc;
    this.t = U.rand(9); this.sq = { v: 0, vel: 0 }; this.wig = 0; this.z = y;
    this.pri = 'soft';            // an island under her wide flying ears is still chosen by a tap
    this.spr = islandSprite(id);
  }
  // the six island paintings are reused by the Wonder Book and the Rainbow Heart Bloom
  function islandSprite(id) {
    return Art.get('isl-' + id, 190, 200, function (c) { PAINT[id](c, U.rng(id.length * 7 + id.charCodeAt(1))); }, 1.25);
  }
  H.islandSprite = islandSprite;
  Island.prototype.update = function (dt) { this.t += dt; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30)); };
  Island.prototype.bobY = function () { return sin(this.t * .9) * 4; };
  Island.prototype.draw = function (c) {
    var q = this.sq.v, wob = this.wig > 0 ? sin(this.t * 20) * .04 * Math.min(1, this.wig) : 0, sc = this.sc;
    c.save();
    c.translate(this.x, this.y + this.bobY()); c.rotate(wob); c.scale(sc * (1 + q * .1), sc * (1 - q * .1));
    c.drawImage(this.spr.c, -95, -118, 190, 200);
    // small living touches
    var t = this.t;
    if (this.id === 'moon') { c.save(); c.translate(-43, -56); H.shape(c, 'spark', 4 + sin(t * 3) * 1.5, '#FFFFFF', t); c.restore(); c.save(); c.translate(52, -34); H.shape(c, 'spark', 3 + sin(t * 2.2 + 1) * 1.2, '#FFF0B8', -t); c.restore(); }
    if (this.id === 'ocean') { for (var i = 0; i < 3; i++) { var u = ((t * .35 + i / 3) % 1); c.save(); c.globalAlpha = (1 - u) * .9; c.translate(-18 + i * 18 + sin(t * 2 + i) * 3, -40 - u * 44); H.shape(c, 'bubble', 3 + i, '#E8F8FF'); c.restore(); } }
    if (this.id === 'home') { var hu = (t * .3) % 1; c.save(); c.globalAlpha = 1 - hu; c.translate(22 + sin(t * 2) * 4, -96 - hu * 34); H.shape(c, 'heart', 4 + hu * 3, '#FF8FB8', 0); c.restore(); }
    c.restore();
  };
  Island.prototype.tap = function (x, y, w) { w.choose(this); };

  H.defineWorld('map', {
    ui: { gear: true, book: true },
    flyMode: true, canDraw: false, hannaScale: .44, musicId: 'map', customArrival: true, hello: 'adventure',
    flyK: 9, flyD: 5,

    build: function (opts) {
      var W = G.W, Hh = G.H, self = this, S = H.Save.data, i;
      var sc = U.clamp(Hh / 844, .76, 1);
      this.going = null; this.trail = [];
      this.flyBounds = [30, 96 + G.safe.t, W - 30, Hh - 30];
      this.bg = Art.get('map-bg-' + Math.round(Hh), W, Hh, function (c) {
        var rnd = U.rng(21);
        Art.wash(c, 0, 0, W, Hh, [[0, '#8F8FE0'], [.2, '#9CC8F7'], [.5, '#B9E6FF'], [.8, '#DDF3FF'], [1, '#FFE9D6']], { rnd: rnd, blobs: 30 });
        // twilight corner where the moon island floats
        var tg = c.createRadialGradient(W * .8, Hh * .12, 10, W * .8, Hh * .12, 230);
        tg.addColorStop(0, 'rgba(84,105,168,.62)'); tg.addColorStop(1, 'rgba(84,105,168,0)');
        c.fillStyle = tg; c.fillRect(0, 0, W, Hh * .5);
        for (i = 0; i < 26; i++) { var sx = W * .45 + rnd() * W * .55, sy = rnd() * Hh * .3; c.globalAlpha = .4 + rnd() * .5; Art.star(c, sx, sy, 1.4 + rnd() * 2.4, rnd() < .3 ? '#FFE9A8' : '#FFFFFF', { shine: false }); }
        c.globalAlpha = 1;
        // sunshine in the lower left, where home is
        Art.putGlow(c, '#FFE9A8', W * .1, Hh * .62, 240, .55, false);
        // far-away cloud banks
        for (i = 0; i < 9; i++) {
          c.globalAlpha = .5 + rnd() * .35;
          Art.cloud(c, rnd() * W, Hh * (.3 + rnd() * .68), 90 + rnd() * 120, 34 + rnd() * 30, { rnd: rnd, outline: false, tint: '#CFE0FB', tintA: .5 });
        }
        c.globalAlpha = 1;
        // tiny distant islands
        for (i = 0; i < 4; i++) { c.globalAlpha = .45; Art.island(c, 30 + rnd() * (W - 60), Hh * (.3 + rnd() * .5), 26 + rnd() * 18, 14 + rnd() * 8, { rnd: rnd, grass: '#C9EED8', earth: '#D9C3B0' }); }
        c.globalAlpha = 1;
        // the dotted rainbow path that links every island
        var pts = [];
        for (i = 0; i < ORDER.length; i++) pts.push([POS[ORDER[i]][0], POS[ORDER[i]][1] * Hh + 10]);
        var dense = U.resample(pts, 60), sm = [];
        for (i = 0; i < dense.length; i++) sm.push([dense[i][0] + sin(i * .5) * 10, dense[i][1]]);
        for (i = 0; i < sm.length; i++) {
          c.fillStyle = U.rainbow[i % 7]; c.globalAlpha = .7;
          c.beginPath(); c.arc(sm[i][0], sm[i][1], 3.3, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
        Art.paper(c, W, Hh, .05);
      });
      this.islands = {};
      for (i = 0; i < ORDER.length; i++) {
        var id = ORDER[i];
        this.islands[id] = this.add(new Island(id, POS[id][0], POS[id][1] * Hh, sc));
      }
      // drifting clouds that giggle
      var cl = [[60, .34, 74], [330, .57, 66], [200, .9, 84]];
      for (i = 0; i < cl.length; i++) {
        var cd = new H.Cloud(cl[i][0], cl[i][1] * Hh, cl[i][2] * sc + 10, { seed: 40 + i + this.visit, drift: 7, z: 5000, noHat: false });
        cd.mood = i === 1 ? 'sleep' : 'smile';
        this.add(cd);
      }
      // a friend she has met waits on one of the islands
      var found = Object.keys(S.found), spots = { kitten: 'garden', bird: 'garden', frog: 'garden', turtle: 'garden', bunny: 'forest', duckling: 'forest', duck: 'forest', bear: 'forest', hedgehog: 'forest', fish: 'ocean', jelly: 'ocean', whale: 'ocean' };
      if (found.length) {
        var fk = found[(this.visit * 3) % found.length], isl = this.islands[spots[fk] || 'home'];
        if (H.Friend.KINDS[fk] && isl) {
          var fr = new H.Friend(fk, isl.x + 40 * sc, isl.y + 6, { s: .52 * sc });
          fr.z = isl.y + 1; fr.shadow = false; fr.isl = isl;
          fr.update = function (dt) { H.Friend.prototype.update.call(this, dt); this.y = this.isl.y + 4 * sc + this.isl.bobY(); };
          fr.tap = function () { this.jump(16); this.voice(.8); this.emote('laugh', 1.2); G.wonder(.3); };
          this.add(fr);
        }
      }
      // one of the child's own doodles drifts by like a little balloon friend
      if (S.drawings.length) {
        var dd = S.drawings[(this.visit * 5) % S.drawings.length];
        this.add({
          x: W * .5, y: Hh * .3, r: 34, t: U.rand(9), d: dd, z: 6000, sq: { v: 0, vel: 0 },
          update: function (dt) { this.t += dt; this.x = W * .5 + sin(this.t * .23) * W * .34; this.y = Hh * .33 + cos(this.t * .31) * Hh * .08; U.spring(this.sq, 0, 150, 7, Math.min(dt, 1 / 30)); },
          draw: function (c) { c.save(); c.translate(this.x, this.y); c.rotate(sin(this.t) * .12); c.scale(1 + this.sq.v * .2, 1 - this.sq.v * .2); H.Doodle.draw(c, this.d, 0, 0, 44, { face: true, fill: 'rgba(255,255,255,.55)' }); c.restore(); },
          tap: function () { this.sq.vel += 5; H.A.sfx('giggle', { pitch: 2, vol: .6 }); H.A.tone('cel', U.randi(6, 12), .4); P.burst('spark', this.x, this.y, 6, { colors: [this.d.c, '#fff'] }); }
        });
      }
      var h = this.hannah;
      h.setMode('fly');
      var from = opts.from && this.islands[opts.from];
      if (from) { h.x = from.x + (from.x < W / 2 ? 64 : -64); h.y = from.y + 30; }
      else { h.x = W * .5; h.y = Hh * .62; }
      this.hannaZ = 8000;
      if (opts.intro && !G.reduced()) {
        // the camera pulls back to reveal the floating islands
        this.cam.z = 1.9; this.cam.x = h.x - W / 2; this.cam.y = h.y - 60 - Hh / 2;
        G.tween(this.cam, { z: 1, x: 0, y: 0 }, 2.6, U.ease.io3, null, .5);
      }
      G.after(opts.intro ? 2.2 : 1.1, function () { h.play('wave'); });
    },

    choose: function (isl) {
      if (this.going) return;
      var self = this, h = this.hannah;
      this.going = isl;
      isl.sq.vel += 5;
      H.A.sfx('discover');
      this.flyTo(isl.x, isl.y - 78 * isl.sc);
      P.burst('spark', isl.x, isl.y - 40, 12, { s0: 40, s1: 130, colors: U.rainbow, z0: 3, z1: 6 });
      var go = function () {
        if (self.gone) return;
        self.gone = true;
        G.goto(isl.id, { cx: isl.x, cy: isl.y - 40 });
      };
      this.gone = false;
      this.goCheck = go;
      G.after(1.9, go);
    },

    tick: function (dt) {
      var h = this.hannah, i;
      // rainbow trail behind her pink outfit
      var sp = Math.sqrt(h.flyVX * h.flyVX + h.flyVY * h.flyVY);
      if (sp > 30) this.trail.push([h.x, h.y - 60 * h.s, this.t]);
      while (this.trail.length && this.t - this.trail[0][2] > 1.1) this.trail.shift();
      if (this.going && !this.gone) {
        var isl = this.going;
        if (U.dist(h.x, h.y, isl.x, isl.y - 78 * isl.sc + 72 * h.s) < 26) this.goCheck();
      }
    },
    drawBg: function (c) {
      Art.put(c, this.bg, 0, 0, 0, 0);
    },
    drawHanna: function (c) {
      if (this.trail.length > 2) Art.ribbon(c, this.trail, 16, .7);
      this.hannah.draw(c);
    },
    hintTarget: function () {
      var S = H.Save.data, best = null;
      for (var i = 0; i < ORDER.length; i++) { var id = ['garden', 'sky', 'forest', 'ocean', 'moon', 'home'][i]; if (!S.visits[id]) { best = this.islands[id]; break; } }
      if (!best) best = this.islands[ORDER[Math.floor(this.t / 20) % ORDER.length]];
      return best;
    },
    onGlow: function (x, y) {
      for (var id in this.islands) { this.islands[id].sq.vel += 3; P.burst('heart', this.islands[id].x, this.islands[id].y - 50, 3, { s0: 20, s1: 60, g: -30, colors: ['#FFB6D9', '#F04BAE'], z0: 4, z1: 6 }); }
    }
  });
})();
