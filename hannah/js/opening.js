/* Hannah — The Little Wonder · the opening: a drawing comes alive.
   The original crayon drawing rests on cream paper; touch the diamond and Hannah wakes up,
   gains dimension, and the paper folds into her world. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, P = H.P, TAU = U.TAU, C = U.C;
  var sin = Math.sin;

  var Opening = {
    ui: { skip: false, mute: true },
    ownParticles: false,

    enter: function (opts) {
      var S = H.Save.data;
      this.full = !!opts.full || !S.opened;
      this.state = 'paper'; this.t = 0; this.st = 0; this.miss = 0;
      this.morph = 0; this.sky = 0; this.riv = 0; this.cam = { z: 1, x: 0, y: 0 };
      this.ui = { skip: false, mute: true };
      var h = this.hannah = new H.Hannah();
      h.frozen = true; h.dim = 0; h.fidget = false; h.shadow = false;
      h.outfit = 0;
      this.layout();
      h.update(.016); h.snap(); h.joints();
      this.flowers = [];
      this.focus = [h.x, h.y - 90 * h.s];
      H.A.music('title');
    },
    layout: function () {
      var h = this.hannah, W = G.W, Hh = G.H;
      this.s0 = Math.min(1.5, (Hh - 150) / 420);
      h.s = this.s0; h.x = W / 2 + 6; h.y = Hh * .5 + 150 * h.s;
      this.y0 = h.y;
      this.groundY = Hh * .8;
    },
    resize: function () { var st = this.state; this.layout(); if (st !== 'paper') { this.hannah.s = 1; this.hannah.y = this.groundY; } },
    exit: function () { },
    skip: function () { H.Save.data.opened = true; H.Save.save(); G.goto('map', { intro: true }); },

    onTap: function (x, y) {
      var h = this.hannah;
      if (this.state === 'paper') {
        var d = h.pt.diamond;
        if (U.dist(x, y, d[0], d[1]) < 78 || this.miss >= 2) { this.wake(); return; }
        this.miss++;
        // any touch is answered: a little sparkle, and the diamond twinkles a bit brighter
        P.burst('spark', x, y, 5, { s0: 20, s1: 70, colors: ['#FFE9A8', '#FFB6D9'], z0: 2, z1: 4.5, l0: .4, l1: .8 });
        H.A.sfx('twinkle', { vol: .5 });
        this.pulse = 1;
        return;
      }
      // while the story plays, touches still make sparkles
      P.burst('spark', x, y, 5, { s0: 20, s1: 80, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 2, z1: 5 });
      H.A.tone('box', U.randi(5, 11), .3);
    },

    wake: function () {
      var self = this, h = this.hannah, W = G.W, Hh = G.H;
      this.state = 'wake'; this.st = 0;
      this.ui = { skip: true, mute: true };
      var d = h.pt.diamond;
      H.A.sfx('glow');
      P.ring(d[0], d[1], '#FFE9A8', 90, 1, 4); P.ring(d[0], d[1], '#FFB6D9', 150, 1.3, 3);
      P.burst('spark', d[0], d[1], 16, { s0: 50, s1: 170, colors: ['#FFE9A8', '#FFB6D9', '#fff'], z0: 3, z1: 7, l0: .7, l1: 1.4 });
      this.glow = 1;
      if (!this.full) {
        // returning friends get a short hello
        G.cues([
          [.5, function () { h.frozen = false; h.kick('blink', 30); }],
          [1.0, function () { G.tween(h, { dim: 1 }, 1.1); h.play('wave'); H.Voice.say('hello', h, { force: true }); }],
          [2.9, function () { h.play('jump'); }],
          [3.3, function () { G.goto('map', { intro: true, cx: h.x, cy: h.y - 80 * h.s }); }]
        ]);
        return;
      }
      G.cues([
        [.7, function () { h.frozen = false; h.play('wake'); }],
        [1.0, function () { H.A.sfx('twinkle'); }],
        [1.9, function () { H.A.sfx('squeak', { vol: .4 }); }],
        [4.2, function () { h.play('wave'); H.Voice.say('iam', h, { force: true }); }],
        // her crayon lines gain dimension
        [4.6, function () {
          G.tween(h, { dim: 1 }, 2.2, U.ease.io2);
          h.shadow = true;
          P.burst('spark', h.x, h.y - 110 * h.s, 22, { spread: 70, s0: 10, s1: 60, g: -20, colors: ['#FFE9A8', '#FFB6D9', '#D9CCFF', '#fff'], z0: 2.5, z1: 6, l0: .9, l1: 1.8, delay: 1.4 });
          H.A.sfx('sparkle');
        }],
        // the paper folds up into mountains, lines become rivers, dots become flowers
        [6.4, function () {
          self.state = 'world';
          G.tween(self, { morph: 1 }, 2.6, U.ease.out3);
          G.tween(self, { sky: 1 }, 2.4, U.ease.io2);
          G.tween(h, { s: 1, y: self.groundY }, 2.0, U.ease.io3);
          h.play('amazed');
          H.A.sfx('whoosh', { vol: .5 }); H.A.sfx('fanfare', { vol: .7 });
        }],
        [7.2, function () { G.tween(self, { riv: 1 }, 1.8, U.ease.io2); H.A.sfx('ripple'); }],
        [7.4, function () { self.bloomFlowers(); }],
        [9.3, function () { h.play('cheer'); H.Voice.say('adventure', h, { force: true }); }],
        // the camera pushes through the drawing and she leaps into her world
        [11.2, function () {
          h.play('jump', { h: 90 });
          if (!G.reduced()) G.tween(self.cam, { z: 1.9, y: -70 }, 1.2, U.ease.in2);
        }],
        [11.8, function () {
          H.Save.data.opened = true; H.Save.save();
          G.goto('map', { intro: true, cx: h.x, cy: h.y - 110 });
        }]
      ]);
    },
    bloomFlowers: function () {
      var self = this, W = G.W, n = 15;
      for (var i = 0; i < n; i++) {
        (function (k) {
          G.after(k * .13, function () {
            var x = 18 + ((k * 7) % n) / (n - 1) * (W - 36) + U.rand(-8, 8);
            if (Math.abs(x - W / 2) < 50) x += x < W / 2 ? -46 : 46;
            var f = new H.Sprig(x, self.groundY + 10 + ((k * 5) % 7) / 6 * (G.H - self.groundY - 40), U.rainbow[k % 7]);
            f.hgt = U.rand(22, 40);
            self.flowers.push(f);
            H.A.tone('mar', 5 + k, .35);
          });
        })(i);
      }
    },

    update: function (dt) {
      var h = this.hannah;
      this.t += dt; this.st += dt;
      if (this.pulse > 0) this.pulse -= dt * 1.5;
      if (this.state === 'paper') {
        // the diamond's sparkle invites a touch; after a moment a soft hint appears
        h.T('glow', .35 + .25 * sin(this.t * 3) + Math.max(0, this.pulse || 0) * .6);
        U.spring(h.sp.glow, h.sp.glow.t, 26, 8, dt);
        if (this.t > 3.5 && Math.floor(this.t / 4.5) !== this._hintN) { this._hintN = Math.floor(this.t / 4.5); H.UI.hint(h.pt.diamond[0], h.pt.diamond[1], 3); }
        if (Math.random() < dt * 2.2) {
          var d = h.pt.diamond;
          P.spawn({ type: 'spark', x: d[0] + U.rand(-16, 16), y: d[1] + U.rand(-16, 16), size: U.rand(2, 4.5), color: U.pick(['#FFE9A8', '#fff', '#FFB6D9']), life: .8, g: -12, drag: 2 });
        }
      } else {
        h.update(dt);
        if (h.act === null && this.glow) h.T('glow', .5);
      }
      for (var i = 0; i < this.flowers.length; i++) this.flowers[i].update(dt);
    },

    paper: function () {
      var W = G.W, Hh = G.H;
      return Art.get('op-paper-' + Math.round(Hh), W, Hh, function (c) {
        var rnd = U.rng(5);
        c.fillStyle = C.paper; c.fillRect(0, 0, W, Hh);
        // soft warmth and the faint pencil ghosts every well-loved sketchbook page has
        var g = c.createRadialGradient(W * .5, Hh * .42, 40, W * .5, Hh * .5, Hh * .75);
        g.addColorStop(0, 'rgba(255,252,240,.9)'); g.addColorStop(1, 'rgba(232,212,176,.55)');
        c.fillStyle = g; c.fillRect(0, 0, W, Hh);
        c.strokeStyle = 'rgba(120,130,160,.10)'; c.lineWidth = 1.2; c.lineCap = 'round';
        for (var i = 0; i < 9; i++) {
          var pts = [], x = rnd() * W, y = rnd() * Hh;
          for (var j = 0; j < 5; j++) { pts.push([x, y]); x += (rnd() - .5) * 120; y += (rnd() - .5) * 120; }
          c.stroke(U.smooth(pts, false));
        }
        Art.paper(c, W, Hh, .09);
      });
    },
    hill: function (i) {
      var W = G.W, Hh = G.H, self = this;
      var defs = [
        { y: -150, amp: 60, seed: 4, top: '#C9E6F7', bot: '#DDF0E8' },
        { y: -74, amp: 46, seed: 9, top: '#BDEBD0', bot: '#A9EACB' },
        { y: -6, amp: 22, seed: 13, top: '#A9EACB', bot: '#8FD9A8' }
      ][i];
      var hh = Hh - self.groundY + 220;
      return Art.get('op-hill-' + i + '-' + Math.round(Hh), W, hh, function (c) {
        var fn = Art.hillFn(170 + defs.y, defs.amp, defs.seed, W);
        Art.hills(c, W, fn, hh, defs.top, defs.bot, { rnd: U.rng(defs.seed), line: U.darken(defs.top, .25), lineA: .45 });
      });
    },

    nameTag: function () {
      var N = H.NAME || { en: 'Hannah', zh: '' }, en = N.en || 'Hannah', zh = N.zh || '';
      return Art.get('op-name-' + en + '-' + zh, 190, zh ? 84 : 58, function (c) {
        var rnd = U.rng(11), i, w;
        c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
        // crayon: a few slightly shifted, slightly transparent passes
        c.font = '700 30px "Chalkboard SE","Marker Felt","Comic Sans MS","Segoe Print","Bradley Hand",cursive';
        for (i = 0; i < 3; i++) { c.fillStyle = U.rgba(i ? '#E0569F' : '#F04BAE', i ? .3 : .85); c.fillText(en, 182 + (rnd() - .5) * 1.6, 32 + (rnd() - .5) * 1.6); }
        w = c.measureText(en).width;
        if (zh) {
          c.font = '600 22px "Kaiti SC","STKaiti","KaiTi","BiauKai","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
          for (i = 0; i < 3; i++) { c.fillStyle = U.rgba(i ? '#B5621F' : '#D78138', i ? .3 : .85); c.fillText(zh, 180 + (rnd() - .5) * 1.4, 64 + (rnd() - .5) * 1.4); }
        }
        // a wobbly crayon underline and a little heart
        var y0 = zh ? 74 : 42, pts = [];
        for (i = 0; i <= 8; i++) pts.push([182 - w * (1 - i / 8) - 2, y0 + Math.sin(i * 1.3) * 1.6 + (rnd() - .5)]);
        c.strokeStyle = U.rgba('#FFC967', .9); c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke(U.smooth(pts, false));
        Art.heart(c, 182 - w - 14, zh ? 26 : 24, 5, '#F04BAE');
      });
    },
    // a smiling sun and soft clouds drift into the brand-new sky
    drawSky: function (c) {
      var W = G.W, Hh = G.H, k = this.sky, t = this.t, i;
      var sun = Art.get('op-sun', 130, 130, function (cc) { Art.sun(cc, 65, 65, 34, { rnd: U.rng(2) }); Art.face(cc, 65, 67, 2, { mood: 'smile', ink: '#B5621F' }); });
      var sk = U.ease.outBack(U.clamp(k * 1.3 - .2, 0, 1));
      Art.putT(c, sun, W * .78, Hh * .16, sin(t * .7) * .05, sk, sk, .5, .5, 1);
      var defs = [[.2, .12, 96, 3], [.6, .24, 74, 8], [.9, .36, 64, 15]];
      for (i = 0; i < defs.length; i++) {
        var d = defs[i];
        var cl = Art.get('op-cloud-' + i, d[2] + 16, d[2] * .6 + 16, function (cc) { Art.cloud(cc, (d[2] + 16) / 2, (d[2] * .6 + 16) / 2 + 2, d[2], d[2] * .58, { rnd: U.rng(d[3]), tint: '#C9DAFA', warm: '#FFE3EE' }); Art.face(cc, (d[2] + 16) / 2, (d[2] * .6 + 16) / 2 + 6, d[2] / 84, { mood: i === 1 ? 'laugh' : 'smile', ink: '#6C7BB5', blushColor: '#FFB6D9' }); });
        var cx = d[0] * W + sin(t * .3 + i * 2) * 14 + (1 - k) * (i % 2 ? 90 : -90);
        Art.putT(c, cl, cx, Hh * d[1] + sin(t * .9 + i) * 3, 0, 1, 1, .5, .5, k);
      }
    },
    // the paper itself folds up into mountains, then takes on colour
    drawMountains: function (c) {
      var W = G.W, baseY = this.groundY - 118, m = this.morph, hs = G.H / 844, i;
      var M = [[.5, 150, 150, '#FFE7B8', '#F5CD88', 0], [.08, 170, 185, '#C9B8F2', '#A996E0', -8], [.34, 210, 250, '#BFD9F7', '#9CBDEB', 12], [.68, 190, 215, '#FFCFE3', '#F2A9CB', -8], [.94, 170, 170, '#C5EBDD', '#9FD9C2', 8]];
      for (i = 0; i < M.length; i++) {
        var d = M[i], k = U.ease.outBack(U.clamp(m * 1.7 - i * .14, 0, 1));
        if (k <= 0) continue;
        var x = d[0] * W, w = d[1], hgt = d[2] * k * hs, col = U.sat(m * 1.5 - .25 - i * .06);
        var tx = x + d[5], ty = baseY - hgt, fold = x + w * .1;
        c.fillStyle = U.mix('#FFF8EA', d[3], col);
        c.beginPath(); c.moveTo(x - w / 2, baseY + 70); c.lineTo(tx, ty); c.lineTo(fold, baseY + 70); c.closePath(); c.fill();
        c.fillStyle = U.mix('#EADBC0', d[4], col);
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(x + w / 2, baseY + 70); c.lineTo(fold, baseY + 70); c.closePath(); c.fill();
        // the crease, and a little paper-white peak
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(fold, baseY + 70); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx - w * .1, ty + hgt * .2); c.lineTo(tx - w * .03, ty + hgt * .15); c.lineTo(tx + w * .02, ty + hgt * .22); c.lineTo(tx + w * .08, ty + hgt * .14); c.lineTo(tx + w * .11, ty + hgt * .2); c.closePath(); c.fill();
        c.strokeStyle = U.rgba('#B9A27A', .35 * (1 - col) + .12); c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x - w / 2, baseY + 70); c.lineTo(tx, ty); c.lineTo(x + w / 2, baseY + 70); c.stroke();
      }
    },

    draw: function (c) {
      var W = G.W, Hh = G.H, h = this.hannah, cam = this.cam, i;
      c.save();
      if (cam.z !== 1) { c.translate(W / 2, Hh / 2); c.scale(cam.z, cam.z); c.translate(-W / 2 - cam.x, -Hh / 2 - cam.y); }
      Art.put(c, this.paper(), 0, 0, 0, 0);
      // sunlight wandering across the page
      if (this.sky < 1) {
        var lx = ((this.t * 26) % (W * 2.4)) - W * .7;
        c.save(); c.globalAlpha = (1 - this.sky);
        var lg = c.createLinearGradient(lx, 0, lx + 190, 120);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,250,225,.5)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = lg; c.fillRect(0, 0, W, Hh);
        c.restore();
      }
      // the name on the drawing, the way a child's picture is signed
      if (this.sky < 1) { var tag = this.nameTag(); Art.putT(c, tag, W - 78 - tag.w / 2, Hh - G.safe.b - 50, -.06, 1, 1, .5, .5, 1); }
      if (this.sky > 0) {
        c.save(); c.globalAlpha = this.sky;
        var sg = c.createLinearGradient(0, 0, 0, Hh);
        sg.addColorStop(0, '#9EDFFF'); sg.addColorStop(.55, '#FFE3EE'); sg.addColorStop(1, '#FFF4DF');
        c.fillStyle = sg; c.fillRect(0, 0, W, Hh);
        Art.putGlow(c, '#FFE08A', W * .78, Hh * .16, 120, .8, false);
        c.restore();
      }
      if (this.sky > 0.02) this.drawSky(c);
      if (this.morph > 0) {
        this.drawMountains(c);
        for (i = 0; i < 3; i++) {
          var k = U.ease.outBack(U.clamp(this.morph * 1.5 - i * .22, 0, 1));
          var spr = this.hill(i);
          c.drawImage(spr.c, 0, this.groundY - 170 + (1 - k) * (Hh - this.groundY + 240), spr.w, spr.h);
        }
      }
      if (this.riv > 0) {
        // crayon lines that turn into rainbow rivers
        var r1 = [], r2 = [], gy = this.groundY;
        for (i = 0; i <= 20; i++) {
          var u = i / 20;
          r1.push([W * .02 + u * W * .34, gy - 96 + u * 110 + sin(u * 5) * 16]);
          r2.push([W * .98 - u * W * .3, gy - 120 + u * 150 + sin(u * 6 + 1) * 14]);
        }
        var n = Math.max(2, Math.floor(21 * this.riv));
        Art.ribbon(c, r1, 15, .85, null, 0, n); Art.ribbon(c, r2, 13, .85, null, 0, n);
      }
      for (i = 0; i < this.flowers.length; i++) this.flowers[i].draw(c);
      h.draw(c);
      c.restore();
    }
  };
  G.scenes.opening = Opening;
})();
