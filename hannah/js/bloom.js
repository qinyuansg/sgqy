/* Hannah — The Little Wonder · THE RAINBOW HEART BLOOM
   Hannah's most spectacular superpower: a brief, gentle, skippable celebration of everything
   the child has explored, made and cared for. No intense flashing — only slow, soft light. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var WAVE = ['#FF8FC4', '#FFC967', '#7FDDD6', '#B9A2FF', '#FF9F5A', '#9EDFFF', '#F04BAE'];
  var ISLES = [['sky', .2, .3, .5], ['moon', .82, .27, .46], ['garden', .13, .56, .5], ['ocean', .87, .53, .48], ['forest', .8, .79, .5], ['home', .2, .8, .52]];
  var LAND = ['kitten', 'bunny', 'duckling', 'bear', 'hedgehog', 'frog', 'turtle', 'bird'];
  var T_END = 21.5;

  // butterfly formations: a ring, a heart, a figure of eight
  function formation(k, u, t) {
    var a = u * TAU + t * .35;
    if (k === 0) return [cos(a) * 128, sin(a) * 92];
    if (k === 1) { var s = sin(a), c2 = cos(a); return [16 * s * s * s * 7.4, -(13 * c2 - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) * 7.4 - 10]; }
    return [sin(a) * 150, sin(a * 2) * 62];
  }

  var Bloom = {
    ui: { skip: true, mute: true },
    ownParticles: true,

    enter: function (opts) {
      var S = H.Save.data, W = G.W, Hh = G.H, self = this, i;
      this.from = opts.from && G.scenes[opts.from] ? opts.from : 'map';
      this.t = 0; this.ended = false; this.finalised = false;
      this.cam = { z: 1, x: 0, y: 0 };
      this.rise = 0;            // 0 = down in the world … 1 = high above the islands
      this.tint = 0; this.waveT = -1; this.heartT = -9; this.spark = null; this.settle = 0; this.gem = null;
      this.flowers = []; this.stars = []; this.whales = []; this.bfK = 0; this.bfMix = 0; this.friends = []; this.shine = 0;

      // a picture of the world we came from (without Hannah), so the magic starts right where she stands
      var src = G.scenes[this.from], sh = src && src.hannah;
      this.back = null;
      if (src && src.built && src.draw) {
        var hid = src.hideHanna;
        src.hideHanna = true;
        try { this.back = Art.bake(W, Hh, function (c) { src.draw(c); }, .75); } catch (e) { this.back = null; }
        src.hideHanna = hid;
      }
      var h = this.hannah = new H.Hannah();
      h.outfit = S.home.outfit || 0; h.fidget = false;
      if (sh) { h.x = sh.x; h.y = sh.y; h.s = sh.s; h.mode = sh.mode === 'fly' ? 'fly' : 'ground'; }
      else { h.x = W / 2; h.y = Hh * .78; h.s = .62; }
      this.h0 = { x: h.x, y: h.y, s: h.s };
      this.flying = h.mode === 'fly';
      h.update(.016); h.snap(); h.joints();
      this.focus = [h.x, h.y - 70 * h.s];

      this.isles = [];
      for (i = 0; i < ISLES.length; i++) this.isles.push({ id: ISLES[i][0], fx: ISLES[i][1], fy: ISLES[i][2], s: ISLES[i][3], ph: i * 1.3, pop: { v: 1, vel: 0 } });

      // every friend comes (the ones she has met first)
      var kinds = [], k;
      for (i = 0; i < LAND.length; i++) if (S.found[LAND[i]]) kinds.push(LAND[i]);
      for (i = 0; i < LAND.length && kinds.length < 6; i++) if (kinds.indexOf(LAND[i]) < 0) kinds.push(LAND[i]);
      kinds = kinds.slice(0, 7);
      for (i = 0; i < kinds.length; i++) {
        var u = kinds.length === 1 ? .5 : i / (kinds.length - 1);
        this.friends.push({ kind: kinds[i], u: u, pop: 0, ph: i * .9 });
      }
      // the child's own newest drawing joins the celebration
      this.doodle = S.drawings.length ? S.drawings[S.drawings.length - 1] : null;
      this.petalCols = [];
      for (i = 0; i < S.flowers.length; i++) this.petalCols.push(S.flowers[i].c);
      if (this.petalCols.length < 3) this.petalCols = ['#FF8FC4', '#FFC967', '#A789F5', '#6EC8F5', '#F04BAE', '#7EDDA0'];
      this.layout();

      h.pose = function (hh) { self.pose(hh); };
      H.A.quiet(.12, .5);
      this.cueList();
    },
    exit: function () { this.hannah.pose = null; this.back = null; this.vista = null; H.A.quiet(1, .6); },
    resize: function () {
      var h = this.hannah;
      this.back = null; this.layout();
      if (this.t > 5) { h.x = G.W / 2; h.y = G.H * .5 + 72 * .78; }
    },
    // everything that depends on the screen size (rebuilt if the phone is turned)
    layout: function () {
      var W = G.W, Hh = G.H, self = this, i;
      this.vista = Art.get('bloom-vista-' + Math.round(Hh), W, Hh, function (c) {
        var r = U.rng(77);
        Art.wash(c, 0, 0, W, Hh, [[0, '#8FA6F0'], [.3, '#C6B5FA'], [.62, '#FFC9E3'], [1, '#FFE9BE']], { rnd: r, blobs: 30 });
        Art.putGlow(c, '#FFF3C4', W / 2, Hh * .5, 300, .75, false);
        for (var k = 0; k < 7; k++) { c.globalAlpha = .7; Art.cloud(c, r() * W, Hh * (.12 + r() * .8), 70 + r() * 80, 26 + r() * 22, { rnd: r, outline: false, tint: '#D9C8F5', warm: '#FFE3EE' }); }
        c.globalAlpha = 1;
        Art.paper(c, W, Hh, .05);
      });
      for (i = 0; i < this.isles.length; i++) { var is = this.isles[i]; is.x = is.fx * W; is.y = is.fy * Hh; is.spr = H.islandSprite(is.id); }
      for (i = 0; i < this.friends.length; i++) { var f = this.friends[i]; f.x = 34 + f.u * (W - 130); f.y = Hh * .955 - sin(f.u * Math.PI) * 26; }
      this.flowerSpr = [];
      var kinds2 = ['daisy', 'star', 'puff', 'daisy', 'rose', 'star'];
      for (i = 0; i < 6; i++) {
        (function (n) {
          var col = self.petalCols[n % self.petalCols.length], kd = kinds2[n];
          self.flowerSpr.push(Art.get('bloom-fl-' + kd + col, 26, 26, function (c) { c.translate(13, 13); Art.flowerHead(c, kd, 6.2, col, { rnd: U.rng(n + 2) }); }));
        })(i);
      }
      this.whaleSpr = Art.get('bloom-whale', 150, 96, function (c) {
        // a friendly cloud whale
        var r = U.rng(5), p = new Path2D();
        p.moveTo(18, 52); p.bezierCurveTo(18, 14, 98, 8, 112, 46); p.bezierCurveTo(122, 40, 132, 26, 144, 22); p.bezierCurveTo(140, 38, 142, 54, 146, 62);
        p.bezierCurveTo(132, 58, 122, 60, 112, 64); p.bezierCurveTo(96, 86, 26, 88, 18, 52); p.closePath();
        Art.crayon(c, p, { fill: '#FFFFFF', dark: '#C9D8F8', box: [14, 8, 134, 82], outline: '#A9B9E6', lw: 2.6, shade: 1, rnd: r, n: 30, ang: 20 });
        c.fillStyle = 'rgba(190,210,250,.5)'; c.beginPath(); c.ellipse(62, 70, 38, 9, 0, 0, TAU); c.fill();
        Art.face(c, 46, 50, 1.5, { mood: 'laugh', ink: '#6C7BB5', gap: 9, blushColor: '#FFB6D9' });
      });

    },

    // ------------------------------------------------------------ the timeline
    cueList: function () {
      var self = this, h = this.hannah, W = G.W, Hh = G.H, calm = G.reduced(), i;
      var head = function () { return [h.x, h.y - 128 * h.s]; };
      var hp = head();
      G.tween(this, { tint: 1 }, 1.6, U.ease.io2);
      if (!calm) {
        var zz = 1.9 / Math.max(.6, h.s / .62), mx = W / 2 * (1 - 1 / zz), my = Hh / 2 * (1 - 1 / zz);
        G.tween(this.cam, { z: zz, x: U.clamp(hp[0] - W / 2, -mx, mx), y: U.clamp(hp[1] + 22 - Hh / 2, -my, my) }, 2.4, U.ease.io2);
      }
      var cues = [
        [1.25, function () { self.beat(); }],
        [2.2, function () { self.beat(); }],
        [3.1, function () { self.beat(); }],
        // a tiny golden spark rises from her chest
        [3.2, function () { var d = h.pt.diamond; self.spark = { x: d[0], y: d[1], t: 0 }; H.A.sfx('twinkle'); }],
        [4.3, function () { H.A.sfx('sparkle'); }],
        // the wave of light, and the camera rises into the sky
        [5.0, function () {
          self.waveT = 0; H.A.sfx('glow'); H.A.music('bloom'); H.A.quiet(1, 1.2);
          G.tween(self.cam, { z: 1, x: 0, y: 0 }, 2.4, U.ease.io2);
          G.tween(self, { rise: 1 }, 3.2, U.ease.io3);
          h.setMode('fly');
          G.tween(h, { x: W / 2, y: Hh * .5 + 72 * .78, s: .78 }, 3.2, U.ease.io3);
        }],
        [6.2, function () { H.A.sfx('fanfare'); }],
        [8.4, function () { self.whale(-1); }],
        [9.2, function () { self.bfK = 1; H.A.sfx('sparkle', { pitch: 2 }); }],
        [10.6, function () { self.whale(1); }],
        [12.2, function () { H.Voice.say('ourWorld', h, { force: true }); h.lookPlayer(); }],
        [13.4, function () { self.bfK = 2; }],
        [14.2, function () { self.whale(-1); }],
        [16.6, function () { self.bfK = 0; }],
        // the light settles into a tiny diamond that returns to her chest
        [17.4, function () {
          self.gem = { x: W / 2, y: Hh * .16, s: 30, a: 0 };
          G.tween(self.gem, { a: 1 }, .8, U.ease.out2);
          G.tween(self, { settle: 1 }, 3.2, U.ease.io2);
          H.A.sfx('twinkle'); H.A.quiet(.45, 1.5);
        }],
        [18.6, function () {
          var d = h.pt.diamond;
          G.tween(self.gem, { x: d[0], y: d[1], s: 5 }, 1.7, U.ease.io3, function () {
            self.gem = null; self.shine = 1; H.A.sfx('discover');
            P.burst(['spark', 'heart'], d[0], d[1], 12, { s0: 40, s1: 140, g: -10, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 6 });
          });
        }],
        [T_END, function () { self.finish(); }]
      ];
      // flowers bloom across every island, a few at a time
      for (i = 0; i < 12; i++) (function (k) { cues.push([5.8 + k * .42, function () { self.bloomFlowers(k); }]); })(i);
      // stars come out one by one
      for (i = 0; i < 26; i++) (function (k) { cues.push([7.2 + k * .22, function () { self.stars.push({ x: U.rand(14, W - 14), y: U.rand(G.safe.t + 10, Hh * .42), s: U.rand(2.5, 6), t: 0, ph: U.rand(TAU) }); if (k % 4 === 0) H.A.tone('cel', 8 + (k % 7), .22); }]); })(i);
      // friends hop in
      for (i = 0; i < this.friends.length; i++) (function (f, k) { cues.push([8.8 + k * .45, function () { G.tween(f, { pop: 1 }, .5, U.ease.outBack); H.A.sfx('pop', { pitch: k, vol: .5 }); }]); })(this.friends[i], i);
      // the Hannah theme rings out as bells
      var th = [4, 7, 9, 8, 7, 9, 11, 9];
      for (i = 0; i < 16; i++) (function (k) { cues.push([6.6 + k * .58, function () { H.A.tone('cel', th[k % 8] + (k >= 8 ? 2 : 0), .32); }]); })(i);
      G.cues(cues);
    },
    beat: function () {
      var d = this.hannah.pt.diamond;
      this.heartT = this.t; H.A.sfx('heartbeat');
      P.ring(d[0], d[1], '#FFB6D9', 46, 1, 2.4);
    },
    bloomFlowers: function (k) {
      var n = G.lowFx || G.reduced() ? 7 : 12, W = G.W;
      for (var i = 0; i < n; i++) {
        var isl = this.isles[(k + i) % this.isles.length];
        var onIsle = i % 3 === 0, edge = U.chance(.5) ? -1 : 1;
        this.flowers.push({
          // a few along the rim of each island, most across the meadow below
          x: onIsle ? isl.x + edge * U.rand(40, 76) * isl.s : U.rand(10, W - 10),
          y: onIsle ? isl.y + U.rand(-6, 8) * isl.s : U.rand(G.H * .86, G.H * .995),
          isl: onIsle ? isl : null, dx: 0, s: onIsle ? U.rand(.5, .8) : U.rand(.7, 1.3), t: -U.rand(0, .35), k: U.randi(0, 5), ph: U.rand(TAU)
        });
        if (onIsle) { var f = this.flowers[this.flowers.length - 1]; f.dx = f.x - isl.x; f.dy = f.y - isl.y; }
      }
      if (this.flowers.length > 150) this.flowers.splice(0, this.flowers.length - 150);
      var is2 = this.isles[k % this.isles.length];
      is2.pop.vel += 2.4;
      H.A.sfx('grow', { pitch: k % 6, vol: .5 });
    },
    whale: function (dir) {
      this.whales.push({ t: 0, dir: dir, y: G.H * U.rand(.32, .62), amp: U.rand(70, 110), s: U.rand(.62, .82) });
      H.A.sfx('whale', { vol: .55 });
    },

    // Hannah's own acting through the whole moment
    pose: function (h) {
      var t = this.t;
      if (t < 4.5) {                         // eyes closed, both paws over her diamond
        if (t > .3) { h.reach('L', -8, -86); h.reach('R', 8, -86); h.T('blink', 1); h.T('hy', 2.5); h.T('smile', .55); h.T('eLB', -2.2); h.T('eRB', -2.2); }
        var hb = Math.max(0, 1 - (t - this.heartT) * 3);
        h.T('sq', -.02 - hb * .035); h.T('glow', .35 + hb * .5 + Math.min(1, t / 4) * .4);
      } else if (t < 5.4) {                  // she opens her eyes: a whole rainbow is reflected in them
        h.reach('L', -8, -86); h.reach('R', 8, -86);
        h.T('rain', 1); h.T('wide', .8); h.T('smile', 1); h.T('glow', 1.2); h.T('brow', -.3);
      } else if (t < 17.4) {                 // floating in the middle of the rainbow, arms open wide
        var w = sin(t * 2.2);
        h.T('rain', t < 9 ? 1 : 0); h.T('wide', t < 7 ? .5 : 0); h.T('smile', 1); h.T('happy', t > 9 && sin(t * .9) > .55 ? 1 : 0);
        h.T('alS', 1.75 + w * .12); h.T('arS', 1.75 - w * .12); h.T('alE', -.2); h.T('arE', -.2);
        h.T('glow', .9 + .2 * w); h.T('rot', sin(t * 1.1) * .06); h.T('by', -2 + sin(t * 2.4) * 2);
        h.T('eLA', .5 + w * .12); h.T('eRA', .5 - w * .12);
      } else {                               // welcoming the little diamond home
        h.reach('L', -12, -80); h.reach('R', 12, -80); h.T('smile', .95); h.T('glow', .6 + this.shine * .6);
        if (this.shine > 0) h.T('happy', 1);
      }
    },

    update: function (dt) {
      var h = this.hannah, i;
      this.t += dt;
      if (this.t > 5 && this.t < 17.4) { h.flyVX = 0; h.flyVY = 0; }
      h.update(dt);
      if (this.waveT >= 0) this.waveT += dt;
      if (this.spark) {
        var sp = this.spark; sp.t += dt;
        sp.y -= 26 * dt * (1 + sp.t * .4); sp.x += sin(sp.t * 6) * 10 * dt;
        if (Math.random() < dt * 22) P.spawn({ type: 'spark', x: sp.x + U.rand(-3, 3), y: sp.y + U.rand(-2, 4), size: U.rand(1.6, 3.2), color: U.pick(['#FFE9A8', '#FFF6D8', '#FFC967']), life: .7, g: 30 });
        if (sp.t > 2.4) this.spark = null;
      }
      for (i = 0; i < this.flowers.length; i++) this.flowers[i].t += dt;
      for (i = 0; i < this.stars.length; i++) this.stars[i].t += dt;
      for (i = this.whales.length - 1; i >= 0; i--) { this.whales[i].t += dt; if (this.whales[i].t > 4.6) this.whales.splice(i, 1); }
      for (i = 0; i < this.isles.length; i++) U.spring(this.isles[i].pop, 1, 120, 8, Math.min(dt, 1 / 30));
      this.bfMix = U.approach(this.bfMix, this.bfK, 1.6, dt);
      if (this.shine > 0) this.shine = Math.max(0, this.shine - dt * .5);
      // drifting petals and sparkles during the celebration
      if (this.rise > .6 && this.settle < .5 && Math.random() < dt * (G.lowFx || G.reduced() ? 5 : 11)) {
        P.spawn({ type: U.pick(['petal', 'petal', 'spark', 'heart']), x: U.rand(0, G.W), y: -8, vx: U.rand(-16, 16), vy: U.rand(26, 60), g: 6, drag: .3, wob: 26, size: U.rand(3, 6), color: U.pick(this.petalCols.concat(['#FFE9A8', '#FFFFFF'])), life: U.rand(3, 5), vr: U.rand(-2, 2), rot: U.rand(TAU) });
      }
    },

    draw: function (c) {
      var W = G.W, Hh = G.H, h = this.hannah, cam = this.cam, t = this.t, i, rise = this.rise;
      c.save();
      if (cam.z !== 1 || cam.x || cam.y) { c.translate(W / 2, Hh / 2); c.scale(cam.z, cam.z); c.translate(-W / 2 - cam.x, -Hh / 2 - cam.y); }

      // the world she stands in sinks away below as the view lifts into the sky
      if (rise < 1) {
        c.save(); c.translate(0, rise * Hh * 1.02);
        if (this.back) c.drawImage(this.back.c, 0, 0, W, Hh);
        else { c.fillStyle = '#FFF1D6'; c.fillRect(0, 0, W, Hh); }
        c.fillStyle = U.rgba('#8E7AD8', .3 * this.tint); c.fillRect(-W, -Hh, W * 3, Hh * 3);
        c.restore();
      }
      if (rise > 0) {
        c.save(); c.translate(0, -(1 - rise) * Hh * 1.02);
        this.drawVista(c);
        c.restore();
      }
      // soft light around her while everything is quiet
      var d = h.pt.diamond;
      if (t < 6) {
        var hb = Math.max(0, 1 - (t - this.heartT) * 2.2), ga = Math.min(1, t / 3) * (1 - U.sat((t - 5) / 1));
        Art.putGlow(c, '#FFE9C8', d[0], d[1], (90 + hb * 26) * h.s / .62, (.5 + hb * .3) * ga, true);
      }
      this.drawWave(c, d);
      h.draw(c);
      if (this.spark) {
        var sp = this.spark, sa = Math.min(1, sp.t * 3) * Math.min(1, (2.4 - sp.t) * 2);
        Art.putGlow(c, '#FFE08A', sp.x, sp.y, 16, sa, true);
        c.save(); c.translate(sp.x, sp.y); c.globalAlpha = sa; H.shape(c, 'spark', 5 + sin(sp.t * 9) * 1.2, '#FFFDF0', sp.t * 2); c.restore();
      }
      if (this.gem) {
        var g = this.gem;
        Art.putGlow(c, '#FFE9A8', g.x, g.y, g.s * 3.2, .7 * g.a, true);
        c.save(); c.globalAlpha = g.a; c.translate(g.x, g.y); c.rotate(sin(t * 2) * .12);
        Art.diamond(c, 0, 0, g.s, {});
        c.restore();
      }
      P.draw(c);
      c.restore();
    },

    drawVista: function (c) {
      var W = G.W, Hh = G.H, t = this.t, i, rise = this.rise, k = U.sat((t - 6.2) / 2.2), st = 1 - this.settle * .35;
      Art.put(c, this.vista, 0, 0, 0, 0);
      // stars
      for (i = 0; i < this.stars.length; i++) {
        var s = this.stars[i], sa = Math.min(1, s.t * 2) * (.6 + .4 * sin(t * 2.4 + s.ph));
        c.save(); c.globalAlpha = sa; c.translate(s.x, s.y); H.shape(c, 'spark', s.s, '#FFFBE6', s.ph); c.restore();
      }
      // the great rainbow behind her
      if (k > 0) {
        Art.rainbow(c, W / 2, Hh * .64, W * .56, 46, Math.PI, Math.PI + Math.PI * U.ease.out3(k), .82 * st);
        Art.putGlow(c, '#FFF6D8', W / 2, Hh * .46, 150, .55 * k * st, true);
      }
      // cloud whales leaping in gentle arcs
      for (i = 0; i < this.whales.length; i++) {
        var w = this.whales[i], u = w.t / 4.6;
        var wx = w.dir > 0 ? -90 + u * (W + 180) : W + 90 - u * (W + 180), wy = w.y - sin(u * Math.PI) * w.amp;
        Art.putT(c, this.whaleSpr, wx, wy, -w.dir * cos(u * Math.PI) * .45, w.s * (w.dir > 0 ? -1 : 1), w.s, .5, .5, 1);
        if (u > .3 && u < .7 && Math.random() < .5) P.spawn({ type: 'spark', x: wx, y: wy - 30 * w.s, vx: U.rand(-30, 30), vy: U.rand(-90, -40), g: 120, size: U.rand(2, 4), color: U.pick(['#FFFFFF', '#CDEBFF', '#FFE9A8']), life: .8 });
      }
      // the six islands
      for (i = 0; i < this.isles.length; i++) {
        var is = this.isles[i], bob = sin(t * .9 + is.ph) * 4, q = is.pop.v;
        c.save(); c.translate(is.x, is.y + bob); c.scale(is.s * q, is.s * (2 - q));
        c.drawImage(is.spr.c, -95, -118, 190, 200);
        c.restore();
        is.by = bob;
      }
      // flowers everywhere
      for (i = 0; i < this.flowers.length; i++) {
        var f = this.flowers[i];
        if (f.t <= 0) continue;
        var fk = U.ease.outBack(Math.min(1, f.t * 2.2)) * f.s, fx = f.isl ? f.isl.x + f.dx : f.x, fy = f.isl ? f.isl.y + f.dy + (f.isl.by || 0) : f.y;
        var spr = this.flowerSpr[f.k];
        c.save(); c.translate(fx, fy); c.rotate(sin(t * 2 + f.ph) * .16); c.scale(fk, fk);
        c.drawImage(spr.c, -13, -13, 26, 26);
        c.restore();
      }
      // butterflies drawing patterns in the air
      var n = G.lowFx || G.reduced() ? 12 : 22, ka = Math.floor(this.bfMix), kb = Math.min(2, ka + 1), km = this.bfMix - ka, ba = U.sat((t - 7.2) / 1.5) * (1 - this.settle);
      if (ba > 0.01) {
        for (i = 0; i < n; i++) {
          var pa = formation(ka, i / n, t), pb = formation(kb, i / n, t);
          var bx = W / 2 + U.lerp(pa[0], pb[0], U.ease.io2(km)), by2 = Hh * .43 + U.lerp(pa[1], pb[1], U.ease.io2(km));
          var flap = abs(sin(t * 13 + i)), col = U.rainbow[i % 7];
          c.save(); c.globalAlpha = ba; c.translate(bx, by2); c.scale(.8, .8);
          for (var sd = -1; sd <= 1; sd += 2) {
            c.save(); c.scale(sd * (.25 + .75 * flap), 1);
            c.fillStyle = col; c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(4, -14, 17, -15, 15, -4); c.bezierCurveTo(14, 1, 5, 2, 0, 0); c.fill();
            c.fillStyle = U.lighten(col, .35); c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(5, 2, 13, 5, 10, 11); c.bezierCurveTo(6, 14, 2, 8, 0, 3); c.fill();
            c.restore();
          }
          c.fillStyle = C.ink; c.beginPath(); c.ellipse(0, 1, 1.7, 6, 0, 0, TAU); c.fill();
          c.restore();
        }
      }
      // her own newest drawing floats up to join in
      if (this.doodle && t > 9.5) {
        var da = U.sat((t - 9.5) / 1.2) * (1 - this.settle);
        c.save(); c.globalAlpha = da; c.translate(W * .76 + sin(t * .8) * 10, Hh * .36 + cos(t * 1.1) * 8); c.rotate(sin(t * 1.3) * .12);
        Art.putGlow(c, '#FFF6D8', 0, 0, 52, .6, false);
        H.Doodle.draw(c, this.doodle, 0, 0, 58, { lw: 4.5, face: this.doodle.kind === 'scribble' || this.doodle.kind === 'circle' });
        c.restore();
      }
      // all her friends
      for (i = 0; i < this.friends.length; i++) {
        var fr = this.friends[i];
        if (fr.pop <= .01) continue;
        var hop = abs(sin(t * 3.2 + fr.ph)) * 12;
        H.Friend.stamp(c, fr.kind, fr.x, fr.y - hop, .86 * fr.pop, hop > 6 ? 'laugh' : 'smile');
      }
    },

    // the wave of pink, gold, turquoise, lavender and rainbow light — wide, soft and slow
    drawWave: function (c, d) {
      if (this.waveT < 0 || this.waveT > 6.5) return;
      var maxR = Math.sqrt(G.W * G.W + G.H * G.H) * 1.1;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (var i = 0; i < WAVE.length; i++) {
        var u = (this.waveT - i * .36) / 3.6;
        if (u <= 0 || u >= 1) continue;
        var r = U.ease.out2(u) * maxR, a = sin(u * Math.PI) * .2;
        c.strokeStyle = U.rgba(WAVE[i], a); c.lineWidth = 34 + u * 60;
        c.beginPath(); c.arc(d[0], d[1], r, 0, TAU); c.stroke();
      }
      c.restore();
    },

    // touching anything during the bloom simply adds more sparkle
    onTap: function (x, y) {
      P.burst(['spark', 'heart'], x, y, 7, { s0: 30, s1: 110, g: -10, colors: ['#FFE9A8', '#FFB6D9', '#FFFFFF', '#D9CCFF'], z0: 3, z1: 6 });
      H.A.tone('cel', U.randi(6, 13), .35);
    },
    onDragMove: function (x, y) {
      if (Math.random() < .5) P.spawn({ type: 'spark', x: x, y: y, size: U.rand(2.5, 5), color: U.pick(U.rainbow), life: .7, g: 20 });
    },

    skip: function () { this.finish(); },
    finish: function () {
      if (this.ended) return;
      this.ended = true;
      var S = H.Save.data;
      if (!this.finalised) {
        this.finalised = true;
        S.blooms = (S.blooms || 0) + 1;
        // the child's newest creation is kept in the Wonder Book alongside the bloom itself
        H.Save.book({ k: 'bloom', n: S.blooms, d: this.doodle ? this.doodle.id : 0, uid: 'bloom' + S.blooms });
        H.Save.flush();
        G.bloomDone();
      }
      var h = this.hannah, src = G.scenes[this.from];
      if (src && src.built && typeof src !== 'function') G.goto(this.from, { resume: true, cx: h.pt.diamond[0], cy: h.pt.diamond[1] });
      else G.goto('map', {});
    }
  };
  G.scenes.bloom = Bloom;
})();
