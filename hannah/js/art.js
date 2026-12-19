/* Hannah — The Little Wonder · hand-made art kit: crayon fills, watercolour washes, storybook props.
   Everything is drawn procedurally and baked into sprites so it stays crisp on any screen. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, TAU = U.TAU, C = U.C;

  var cache = {}, pats = {}, noiseC = null;

  var Art = H.Art = {
    flush: function () { cache = {}; pats = {}; },

    // bake a drawing into an offscreen sprite (virtual units → device pixels)
    bake: function (w, h, draw, scale) {
      var R = Math.min(4, G.px * (scale || 1));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w * R)); c.height = Math.max(1, Math.ceil(h * R));
      var x = c.getContext('2d');
      x.scale(R, R);
      x.lineCap = 'round'; x.lineJoin = 'round';
      draw(x, w, h);
      return { c: c, w: w, h: h, R: R };
    },
    get: function (key, w, h, draw, scale) {
      var s = cache[key];
      if (!s) s = cache[key] = Art.bake(w, h, draw, scale);
      return s;
    },
    drop: function (key) { delete cache[key]; },
    // draw a sprite with its anchor (ax, ay in 0..1) at x,y
    put: function (c, s, x, y, ax, ay) {
      c.drawImage(s.c, x - s.w * (ax === undefined ? .5 : ax), y - s.h * (ay === undefined ? .5 : ay), s.w, s.h);
    },
    // draw a sprite rotated / scaled around its anchor
    putT: function (c, s, x, y, rot, sx, sy, ax, ay, alpha) {
      c.save();
      c.translate(x, y);
      if (rot) c.rotate(rot);
      if (sx !== undefined && (sx !== 1 || (sy !== undefined && sy !== 1))) c.scale(sx, sy === undefined ? sx : sy);
      if (alpha !== undefined) c.globalAlpha *= alpha;
      c.drawImage(s.c, -s.w * (ax === undefined ? .5 : ax), -s.h * (ay === undefined ? .5 : ay), s.w, s.h);
      c.restore();
    },

    // ---------- paper grain
    noise: function () {
      if (noiseC) return noiseC;
      var n = 128, c = document.createElement('canvas');
      c.width = c.height = n;
      var x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, rnd = U.rng(77);
      for (var i = 0; i < n * n; i++) {
        var v = rnd();
        d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v > .5 ? 255 : 60;
        d[i * 4 + 3] = Math.pow(rnd(), 2.2) * 255;
      }
      x.putImageData(im, 0, 0);
      noiseC = c;
      return c;
    },
    // nibble tiny specks out of a baked sprite so it feels like crayon on paper
    grain: function (c, w, h, amt) {
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = amt === undefined ? .16 : amt;
      c.fillStyle = c.createPattern(Art.noise(), 'repeat');
      c.fillRect(0, 0, w, h);
      c.restore();
    },
    // light speckle laid over washes
    paper: function (c, w, h, amt) {
      c.save();
      c.globalAlpha = amt === undefined ? .07 : amt;
      c.fillStyle = c.createPattern(Art.noise(), 'repeat');
      c.fillRect(0, 0, w, h);
      c.restore();
    },

    // ---------- crayon strokes
    // many short, slightly bent strokes inside a box (caller clips)
    hatch: function (c, x, y, w, h, color, o) {
      o = o || {};
      var rnd = o.rnd || Math.random;
      var n = o.n || Math.round(w * h / 90);
      var ang = (o.ang === undefined ? 12 : o.ang) * U.DEG;   // degrees away from vertical
      var jit = (o.jit === undefined ? 16 : o.jit) * U.DEG;
      c.save();
      c.strokeStyle = color; c.lineCap = 'round';
      for (var i = 0; i < n; i++) {
        var a = ang + (rnd() - .5) * 2 * jit;
        var len = h * U.lerp(o.len0 || .25, o.len1 || .7, rnd());
        var sx = x + rnd() * w, sy = y + rnd() * h;
        var dx = Math.sin(a) * len, dy = Math.cos(a) * len;
        c.globalAlpha = U.lerp(o.a0 === undefined ? .18 : o.a0, o.a1 === undefined ? .4 : o.a1, rnd());
        c.lineWidth = U.lerp(o.lw0 || 1.4, o.lw1 || 3.4, rnd());
        c.beginPath();
        c.moveTo(sx - dx / 2, sy - dy / 2);
        c.quadraticCurveTo(sx + (rnd() - .5) * 4, sy, sx + dx / 2, sy + dy / 2);
        c.stroke();
      }
      c.restore();
    },
    // coloured-pencil outline: one confident line plus a lighter wandering one
    pencil: function (c, path, color, lw, rnd) {
      rnd = rnd || Math.random;
      c.save();
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = color; c.lineWidth = lw || 2.4; c.globalAlpha *= .92;
      c.stroke(path);
      c.translate((rnd() - .5) * 1.4, (rnd() - .5) * 1.4);
      c.rotate((rnd() - .5) * .012);
      c.lineWidth = (lw || 2.4) * .45; c.globalAlpha *= .5;
      c.stroke(path);
      c.restore();
    },
    // full crayon treatment for a closed path
    crayon: function (c, path, o) {
      var b = o.box, rnd = o.rnd || Math.random;
      c.fillStyle = o.fill;
      c.fill(path);
      c.save();
      c.clip(path);
      if (o.hatch !== false) {
        Art.hatch(c, b[0], b[1], b[2], b[3], o.dark || U.darken(o.fill, .22), { n: o.n, ang: o.ang, rnd: rnd, a0: .14, a1: .34, lw0: o.lw0, lw1: o.lw1 });
        Art.hatch(c, b[0], b[1], b[2], b[3], o.light || U.lighten(o.fill, .5), { n: Math.round((o.n || b[2] * b[3] / 90) * .55), ang: o.ang, rnd: rnd, a0: .12, a1: .3, lw0: 1, lw1: 2.4 });
      }
      if (o.shade) {
        var k = o.shade;
        var g1 = c.createRadialGradient(b[0] + b[2] * .32, b[1] + b[3] * .25, 2, b[0] + b[2] * .4, b[1] + b[3] * .35, Math.max(b[2], b[3]) * .75);
        g1.addColorStop(0, 'rgba(255,255,255,' + (.42 * k) + ')'); g1.addColorStop(.6, 'rgba(255,255,255,0)');
        c.fillStyle = g1; c.fillRect(b[0], b[1], b[2], b[3]);
        var g2 = c.createLinearGradient(b[0], b[1], b[0] + b[2] * .25, b[1] + b[3]);
        g2.addColorStop(.45, U.rgba(o.shadeColor || U.darken(o.fill, .5), 0)); g2.addColorStop(1, U.rgba(o.shadeColor || U.darken(o.fill, .5), .3 * k));
        c.fillStyle = g2; c.fillRect(b[0], b[1], b[2], b[3]);
      }
      c.restore();
      if (o.outline) Art.pencil(c, path, o.outline, o.lw || 2.4, rnd);
    },

    // tileable hatch pattern for shapes that are drawn live (limbs, ears…)
    pat: function (key, base, dark, light, o) {
      var k = key + '|' + G.px;
      if (pats[k]) return pats[k];
      o = o || {};
      var T = 64, rnd = U.rng(o.seed || 5);
      var s = Art.bake(T, T, function (c) {
        c.fillStyle = base; c.fillRect(0, 0, T, T);
        var n = o.n || 46;
        for (var i = 0; i < n; i++) {
          var a = ((o.ang === undefined ? 10 : o.ang) + (rnd() - .5) * 30) * U.DEG;
          var len = U.lerp(14, 40, rnd()), x = rnd() * T, y = rnd() * T;
          var dx = Math.sin(a) * len, dy = Math.cos(a) * len;
          c.strokeStyle = rnd() < .62 ? dark : light;
          c.globalAlpha = U.lerp(.16, .4, rnd());
          c.lineWidth = U.lerp(1.4, 3.6, rnd());
          for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
            c.beginPath(); c.moveTo(x - dx / 2 + ox * T, y - dy / 2 + oy * T); c.lineTo(x + dx / 2 + ox * T, y + dy / 2 + oy * T); c.stroke();
          }
        }
        c.globalAlpha = 1;
      });
      var p = G.ctx.createPattern(s.c, 'repeat');
      try { p.setTransform(new DOMMatrix([1 / s.R, 0, 0, 1 / s.R, 0, 0])); } catch (e) { /* older browsers: slightly larger grain */ }
      pats[k] = p;
      return p;
    },

    // ---------- watercolour wash
    wash: function (c, x, y, w, h, stops, o) {
      o = o || {};
      var rnd = o.rnd || U.rng(o.seed || 3);
      var g = c.createLinearGradient(0, y, 0, y + h);
      for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
      c.fillStyle = g; c.fillRect(x, y, w, h);
      var n = o.blobs === undefined ? 26 : o.blobs;
      for (i = 0; i < n; i++) {
        var bx = x + rnd() * w, by = y + rnd() * h, r = U.lerp(40, 150, rnd());
        var st = stops[Math.floor(rnd() * stops.length)][1];
        var col = rnd() < .5 ? U.lighten(st, .35) : U.darken(st, .08);
        var rg = c.createRadialGradient(bx, by, r * .1, bx, by, r);
        rg.addColorStop(0, U.rgba(col, U.lerp(.1, .26, rnd())));
        rg.addColorStop(.7, U.rgba(col, .05));
        rg.addColorStop(1, U.rgba(col, 0));
        c.fillStyle = rg;
        c.beginPath(); c.ellipse(bx, by, r * U.lerp(.8, 1.5, rnd()), r, rnd() * 3, 0, TAU); c.fill();
      }
      Art.paper(c, x + w, y + h, o.grain === undefined ? .06 : o.grain);
    },

    // soft radial glow sprite
    glow: function (color, r) {
      return Art.get('glow|' + color + '|' + r, r * 2, r * 2, function (c) {
        var g = c.createRadialGradient(r, r, 0, r, r, r);
        g.addColorStop(0, U.rgba(color, .85)); g.addColorStop(.35, U.rgba(color, .35)); g.addColorStop(1, U.rgba(color, 0));
        c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
      }, .6);
    },
    putGlow: function (c, color, x, y, r, alpha, add) {
      if (alpha <= 0.003) return;
      var s = Art.glow(color, 48);
      c.save();
      c.globalAlpha *= Math.min(1, alpha);
      if (add) c.globalCompositeOperation = 'lighter';
      c.drawImage(s.c, x - r, y - r, r * 2, r * 2);
      c.restore();
    },

    // ---------- scenery
    cloudPuffs: function (w, h, rnd, n) {
      rnd = rnd || Math.random; n = n || 5;
      var puffs = [];
      for (var i = 0; i < n; i++) {
        var u = n === 1 ? .5 : i / (n - 1);
        var arch = Math.sin(u * Math.PI);
        puffs.push([(-.5 + .16 + .68 * u) * w + (rnd() - .5) * w * .04, h * .08 - arch * h * .26 * (.75 + rnd() * .4), h * (.26 + .2 * arch) * (.88 + rnd() * .24)]);
      }
      return puffs;
    },
    cloud: function (c, cx, cy, w, h, o) {
      o = o || {};
      var puffs = o.puffs || Art.cloudPuffs(w, h, o.rnd, o.n);
      var p = new Path2D(), i;
      p.ellipse(cx, cy + h * .2, w * .46, h * .27, 0, 0, TAU);
      for (i = 0; i < puffs.length; i++) { p.moveTo(cx + puffs[i][0] + puffs[i][2], cy + puffs[i][1]); p.arc(cx + puffs[i][0], cy + puffs[i][1], puffs[i][2], 0, TAU); }
      c.save();
      if (o.outline !== false) {
        c.strokeStyle = o.outline || '#B7C4EA'; c.lineWidth = o.lw || 3; c.globalAlpha *= .85;
        c.stroke(p);
        c.globalAlpha /= .85;
      }
      c.fillStyle = o.fill || '#FFFFFF'; c.fill(p);
      c.clip(p);
      var g = c.createLinearGradient(0, cy - h * .5, 0, cy + h * .5);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); g.addColorStop(1, U.rgba(o.tint || '#BFD4F7', o.tintA === undefined ? .55 : o.tintA));
      c.fillStyle = g; c.fillRect(cx - w, cy - h, w * 2, h * 2);
      if (o.warm) {
        var g2 = c.createRadialGradient(cx - w * .2, cy - h * .3, 2, cx - w * .2, cy - h * .3, w * .5);
        g2.addColorStop(0, U.rgba(o.warm, .35)); g2.addColorStop(1, U.rgba(o.warm, 0));
        c.fillStyle = g2; c.fillRect(cx - w, cy - h, w * 2, h * 2);
      }
      Art.hatch(c, cx - w / 2, cy, w, h * .5, o.tint || '#BFD4F7', { n: Math.round(w / 9), ang: 80, jit: 8, a0: .1, a1: .25, len0: .2, len1: .5, rnd: o.rnd });
      c.restore();
    },

    // rolling hill silhouette; returns function y(x) for placing things on it
    hillFn: function (y0, amp, seed, W) {
      var r = U.rng(seed), a = [], i;
      for (i = 0; i < 3; i++) a.push([U.lerp(.5, 2.2, r()) * TAU / (W || 390), r() * TAU, U.lerp(.3, 1, r())]);
      return function (x) {
        var s = 0;
        for (var j = 0; j < 3; j++) s += Math.sin(x * a[j][0] + a[j][1]) * a[j][2];
        return y0 + s * amp / 2;
      };
    },
    hills: function (c, W, fn, bottom, top, bot, o) {
      o = o || {};
      var p = new Path2D(), x;
      p.moveTo(-4, bottom + 4);
      for (x = -4; x <= W + 4; x += 6) p.lineTo(x, fn(x));
      p.lineTo(W + 4, bottom + 4); p.closePath();
      var minY = 1e9;
      for (x = 0; x <= W; x += 20) minY = Math.min(minY, fn(x));
      var g = c.createLinearGradient(0, minY, 0, bottom);
      g.addColorStop(0, top); g.addColorStop(1, bot);
      c.fillStyle = g; c.fill(p);
      c.save(); c.clip(p);
      if (o.hatch !== false) {
        Art.hatch(c, 0, minY, W, Math.min(bottom - minY, o.hatchH || 90), o.hatchColor || U.darken(top, .18), { n: o.n || 70, ang: 0, jit: 14, a0: .08, a1: .22, len0: .12, len1: .3, rnd: o.rnd });
        Art.hatch(c, 0, minY, W, bottom - minY, U.lighten(top, .5), { n: o.n ? o.n / 2 : 30, ang: 70, jit: 10, a0: .06, a1: .16, len0: .04, len1: .1, rnd: o.rnd });
      }
      c.restore();
      if (o.line) {
        c.save(); c.strokeStyle = o.line; c.lineWidth = o.lw || 2; c.globalAlpha = o.lineA || .5; c.lineCap = 'round';
        c.beginPath();
        for (x = -4; x <= W + 4; x += 6) c.lineTo(x, fn(x));
        c.stroke(); c.restore();
      }
    },
    grass: function (c, x, y, w, color, n, hgt, rnd) {
      rnd = rnd || Math.random;
      c.save(); c.strokeStyle = color; c.lineCap = 'round';
      for (var i = 0; i < n; i++) {
        var gx = x + rnd() * w, gh = (hgt || 12) * (.5 + rnd()), lean = (rnd() - .5) * 8;
        c.lineWidth = 1.4 + rnd() * 1.6; c.globalAlpha = .45 + rnd() * .5;
        c.beginPath(); c.moveTo(gx, y + rnd() * 3); c.quadraticCurveTo(gx + lean * .3, y - gh * .6, gx + lean, y - gh); c.stroke();
      }
      c.restore();
    },
    leaf: function (c, x, y, len, ang, color, o) {
      o = o || {};
      c.save(); c.translate(x, y); c.rotate(ang);
      var p = new Path2D();
      p.moveTo(0, 0); p.quadraticCurveTo(len * .5, -len * (o.fat || .34), len, 0); p.quadraticCurveTo(len * .5, len * (o.fat || .34), 0, 0);
      c.fillStyle = color; c.fill(p);
      c.save(); c.clip(p);
      Art.hatch(c, 0, -len * .4, len, len * .8, U.darken(color, .25), { n: Math.round(len / 3), ang: 70, jit: 12, a0: .15, a1: .32, len0: .3, len1: .6, rnd: o.rnd });
      c.restore();
      c.strokeStyle = o.outline || U.darken(color, .3); c.lineWidth = 1.6; c.globalAlpha = .7;
      c.stroke(p);
      c.beginPath(); c.moveTo(len * .08, 0); c.lineTo(len * .85, 0); c.lineWidth = 1.1; c.stroke();
      c.restore();
    },
    bush: function (c, x, y, w, h, color, o) {
      o = o || {};
      var rnd = o.rnd || Math.random, p = new Path2D(), n = o.n || 5, i;
      p.ellipse(x, y - h * .25, w * .48, h * .3, 0, 0, TAU);
      for (i = 0; i < n; i++) {
        var u = i / (n - 1), r = h * (.3 + .22 * Math.sin(u * Math.PI)) * (.9 + rnd() * .25);
        var bx = x + (-.5 + .15 + .7 * u) * w, by = y - h * .35 - Math.sin(u * Math.PI) * h * .25;
        p.moveTo(bx + r, by); p.arc(bx, by, r, 0, TAU);
      }
      c.save();
      c.strokeStyle = o.outline || U.darken(color, .3); c.lineWidth = 3; c.globalAlpha = .8; c.stroke(p); c.globalAlpha = 1;
      c.fillStyle = color; c.fill(p);
      c.clip(p);
      Art.hatch(c, x - w / 2, y - h, w, h, U.darken(color, .25), { n: Math.round(w * h / 70), ang: 20, jit: 30, a0: .12, a1: .3, len0: .12, len1: .3, rnd: rnd });
      Art.hatch(c, x - w / 2, y - h, w, h * .5, U.lighten(color, .55), { n: Math.round(w * h / 160), ang: 20, jit: 30, a0: .15, a1: .35, len0: .1, len1: .25, rnd: rnd });
      var g = c.createLinearGradient(0, y - h, 0, y);
      g.addColorStop(.4, 'rgba(0,0,0,0)'); g.addColorStop(1, U.rgba(U.darken(color, .55), .32));
      c.fillStyle = g; c.fillRect(x - w, y - h * 1.2, w * 2, h * 1.4);
      c.restore();
      if (o.dots) {
        for (i = 0; i < o.dots; i++) {
          c.fillStyle = o.dotColor || C.blush;
          c.beginPath(); c.arc(x + (rnd() - .5) * w * .7, y - h * (.2 + rnd() * .6), 2.2 + rnd() * 1.6, 0, TAU); c.fill();
        }
      }
    },
    rock: function (c, x, y, w, h, color, rnd) {
      rnd = rnd || Math.random;
      var pts = [[-w * .5, 0], [-w * .42, -h * .55], [-w * .15, -h * .98], [w * .2, -h * .9], [w * .46, -h * .5], [w * .5, 0]];
      for (var i = 1; i < 5; i++) { pts[i][0] += (rnd() - .5) * w * .08; pts[i][1] += (rnd() - .5) * h * .1; }
      c.save(); c.translate(x, y);
      var p = U.smooth(pts, false);
      p.closePath();
      Art.crayon(c, p, { fill: color, box: [-w / 2, -h, w, h], outline: U.darken(color, .35), lw: 2.2, shade: .8, ang: 30, rnd: rnd });
      c.restore();
    },
    trunk: function (c, x, y, w, h, color, rnd) {
      rnd = rnd || Math.random;
      var p = new Path2D();
      p.moveTo(x - w * .7, y);
      p.quadraticCurveTo(x - w * .32, y - h * .4, x - w * .36, y - h);
      p.lineTo(x + w * .36, y - h);
      p.quadraticCurveTo(x + w * .32, y - h * .4, x + w * .7, y);
      p.closePath();
      Art.crayon(c, p, { fill: color, box: [x - w, y - h, w * 2, h], outline: U.darken(color, .35), lw: 2.4, shade: .7, ang: 4, rnd: rnd });
    },
    tree: function (c, x, y, s, o) {
      o = o || {};
      var rnd = o.rnd || Math.random, col = o.color || '#8FD49A';
      Art.trunk(c, x, y, 13 * s, 62 * s, o.trunk || '#B98556', rnd);
      var blobs = o.blobs || [[-26, -78, 30], [24, -80, 32], [0, -106, 36], [-2, -70, 30]];
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i], bc = i % 2 ? U.lighten(col, .12) : col;
        var p = U.blob(x + b[0] * s, y + b[1] * s, b[2] * s, b[2] * s * .92, 9, .08, rnd);
        Art.crayon(c, p, { fill: bc, box: [x + (b[0] - b[2]) * s, y + (b[1] - b[2]) * s, b[2] * 2 * s, b[2] * 2 * s], outline: U.darken(col, .32), lw: 2.4, shade: .9, ang: 25, rnd: rnd });
      }
    },
    mushroom: function (c, x, y, s, cap, o) {
      o = o || {};
      var rnd = o.rnd || Math.random;
      var st = new Path2D();
      st.moveTo(x - 7 * s, y); st.quadraticCurveTo(x - 9 * s, y - 14 * s, x - 5 * s, y - 24 * s);
      st.lineTo(x + 5 * s, y - 24 * s); st.quadraticCurveTo(x + 9 * s, y - 14 * s, x + 7 * s, y); st.closePath();
      Art.crayon(c, st, { fill: '#FFF1DA', box: [x - 10 * s, y - 25 * s, 20 * s, 25 * s], outline: '#D9A774', lw: 2, shade: .7, rnd: rnd, n: 8 });
      var cp = new Path2D();
      cp.moveTo(x - 20 * s, y - 22 * s);
      cp.bezierCurveTo(x - 20 * s, y - 46 * s, x + 20 * s, y - 46 * s, x + 20 * s, y - 22 * s);
      cp.quadraticCurveTo(x, y - 16 * s, x - 20 * s, y - 22 * s);
      Art.crayon(c, cp, { fill: cap, box: [x - 20 * s, y - 46 * s, 40 * s, 30 * s], outline: U.darken(cap, .35), lw: 2.2, shade: 1, rnd: rnd, n: 14 });
      c.fillStyle = 'rgba(255,255,255,.85)';
      var dots = [[-9, -31, 3.6], [4, -36, 4.2], [11, -27, 2.8], [-2, -26, 2.2]];
      for (var i = 0; i < dots.length; i++) { c.beginPath(); c.ellipse(x + dots[i][0] * s, y + dots[i][1] * s, dots[i][2] * s, dots[i][2] * s * .8, 0, 0, TAU); c.fill(); }
    },
    // floating island: grassy cap with a tapering earthy underside
    island: function (c, cx, cy, w, h, o) {
      o = o || {};
      var rnd = o.rnd || Math.random, grass = o.grass || '#A9EACB', earth = o.earth || '#D9A877';
      var under = new Path2D();
      under.moveTo(cx - w * .5, cy);
      under.bezierCurveTo(cx - w * .42, cy + h * .45, cx - w * .2, cy + h * .7, cx - w * .06 + (rnd() - .5) * w * .1, cy + h);
      under.bezierCurveTo(cx + w * .12, cy + h * .7, cx + w * .4, cy + h * .5, cx + w * .5, cy);
      under.closePath();
      Art.crayon(c, under, { fill: earth, box: [cx - w / 2, cy, w, h], outline: U.darken(earth, .3), lw: 2.2, shade: .9, ang: 6, rnd: rnd });
      c.save(); c.clip(under);
      c.fillStyle = U.rgba(U.darken(earth, .5), .22);
      c.beginPath(); c.ellipse(cx, cy + h * .02, w * .5, h * .2, 0, 0, TAU); c.fill();
      c.restore();
      var top = U.blob(cx, cy, w * .52, o.topH || h * .2, 12, .05, rnd);
      Art.crayon(c, top, { fill: grass, box: [cx - w * .55, cy - h * .25, w * 1.1, h * .5], outline: U.darken(grass, .3), lw: 2.2, shade: .7, ang: 60, rnd: rnd, n: Math.round(w / 3) });
    },
    star: function (c, x, y, R, color, o) {
      o = o || {};
      c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot);
      var pts = [], n = 5;
      for (var i = 0; i < n * 2; i++) { var rr = i % 2 ? R * (o.inner || .52) : R, a = -Math.PI / 2 + i / (n * 2) * TAU; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      var p = U.smooth(pts, true, .35);
      c.fillStyle = color; c.fill(p);
      if (o.outline) { c.strokeStyle = o.outline; c.lineWidth = o.lw || 2; c.lineJoin = 'round'; c.stroke(p); }
      if (o.shine !== false) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-R * .2, -R * .22, R * .2, R * .12, -.6, 0, TAU); c.fill(); }
      c.restore();
    },
    heart: function (c, x, y, s, color, outline) {
      c.save(); c.translate(x, y);
      H.heartPath(c, s);
      c.fillStyle = color; c.fill();
      if (outline) { c.strokeStyle = outline; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.beginPath(); c.ellipse(-s * .42, -s * .38, s * .22, s * .13, -.6, 0, TAU); c.fill();
      c.restore();
    },
    // the diamond from Hannah's chest — the symbol of the whole game
    diamond: function (c, x, y, s, o) {
      o = o || {};
      c.save(); c.translate(x, y);
      var p = new Path2D();
      p.moveTo(-s * .62, -s * .78); p.lineTo(s * .62, -s * .78); p.lineTo(s, -s * .22); p.lineTo(0, s); p.lineTo(-s, -s * .22); p.closePath();
      var g = c.createLinearGradient(-s, -s, s, s);
      g.addColorStop(0, o.c0 || '#FFF6D8'); g.addColorStop(.5, o.c1 || '#FFDF9A'); g.addColorStop(1, o.c2 || '#FFB98A');
      c.fillStyle = g; c.fill(p);
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = o.line || C.outline; c.lineWidth = o.lw || Math.max(1.4, s * .13);
      c.stroke(p);
      c.lineWidth = (o.lw || Math.max(1.4, s * .13)) * .7; c.globalAlpha *= .85;
      c.beginPath();
      c.moveTo(-s, -s * .22); c.lineTo(s, -s * .22);
      c.moveTo(-s * .62, -s * .78); c.lineTo(-s * .3, -s * .22); c.lineTo(0, s);
      c.moveTo(s * .62, -s * .78); c.lineTo(s * .3, -s * .22); c.lineTo(0, s);
      c.moveTo(0, -s * .78); c.lineTo(-s * .3, -s * .22); c.moveTo(0, -s * .78); c.lineTo(s * .3, -s * .22);
      c.stroke();
      c.globalAlpha /= .85;
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.beginPath(); c.moveTo(-s * .5, -s * .66); c.lineTo(-s * .1, -s * .66); c.lineTo(-s * .36, -s * .32); c.lineTo(-s * .74, -s * .32); c.closePath(); c.fill();
      c.restore();
    },
    rainbow: function (c, cx, cy, r, band, a0, a1, alpha, colors) {
      colors = colors || U.rainbow;
      c.save();
      c.lineCap = 'round';
      c.globalAlpha *= (alpha === undefined ? 1 : alpha);
      var bw = band / colors.length;
      for (var i = 0; i < colors.length; i++) {
        c.strokeStyle = colors[i]; c.lineWidth = bw + .8;
        if (r - i * bw <= .5) break;
        c.beginPath(); c.arc(cx, cy, r - i * bw, a0, a1); c.stroke();
      }
      c.restore();
    },
    // rainbow ribbon along a list of points (flight trails, bridges, rivers)
    ribbon: function (c, pts, band, alpha, colors, from, to) {
      if (!pts || pts.length < 2) return;
      colors = colors || U.rainbow;
      from = from || 0; to = to === undefined ? pts.length : to;
      if (to - from < 2) return;
      c.save();
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.globalAlpha *= (alpha === undefined ? 1 : alpha);
      var bw = band / colors.length, n = colors.length;
      for (var k = 0; k < n; k++) {
        var off = (k - (n - 1) / 2) * bw;
        c.strokeStyle = colors[k]; c.lineWidth = bw + .9;
        c.beginPath();
        for (var i = from; i < to; i++) {
          var a = pts[Math.max(from, i - 1)], b = pts[Math.min(to - 1, i + 1)];
          var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
          var x = pts[i][0] - dy / L * off, y = pts[i][1] + dx / L * off;
          if (i === from) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
    },

    // ---------- little faces for flowers, clouds, friends
    // o: {blink 0..1, mood: smile|o|sad|sleep|shy|laugh|calm, look:[x,y], ink, gap, blush}
    face: function (c, x, y, s, o) {
      o = o || {};
      var ink = o.ink || C.ink, gap = (o.gap || 7) * s, mood = o.mood || 'smile';
      var lx = (o.look ? o.look[0] : 0) * 1.4 * s, ly = (o.look ? o.look[1] : 0) * 1.2 * s;
      var blink = o.blink || 0;
      c.save(); c.translate(x, y);
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (o.blush !== false) {
        c.fillStyle = U.rgba(o.blushColor || '#FF8FB8', .38);
        c.beginPath(); c.ellipse(-gap * 1.55, 3.4 * s, 3.4 * s, 2.3 * s, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(gap * 1.55, 3.4 * s, 3.4 * s, 2.3 * s, 0, 0, TAU); c.fill();
      }
      c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.7 * s;
      for (var k = -1; k <= 1; k += 2) {
        var ex = k * gap + lx, ey = ly;
        if (mood === 'sleep' || blink > .7) {
          c.beginPath(); c.arc(ex, ey - 1 * s, 2.6 * s, .15 * Math.PI, .85 * Math.PI); c.stroke();
        } else if (mood === 'laugh') {
          c.beginPath(); c.arc(ex, ey + 1.6 * s, 2.8 * s, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke();
        } else {
          var er = 2.5 * s * (mood === 'o' ? 1.15 : 1);
          c.beginPath(); c.ellipse(ex, ey, er, er * (1 - blink * .9), 0, 0, TAU); c.fill();
          c.fillStyle = '#fff';
          c.beginPath(); c.arc(ex - .8 * s, ey - .9 * s, .9 * s, 0, TAU); c.fill();
          c.fillStyle = ink;
          if (mood === 'sad' || mood === 'shy') {
            c.beginPath(); c.moveTo(ex - k * 3.6 * s, ey - 5.6 * s); c.lineTo(ex + k * 1.6 * s, ey - 4.2 * s); c.lineWidth = 1.4 * s; c.stroke(); c.lineWidth = 1.7 * s;
          }
        }
      }
      var my = 4.6 * s + (o.mouthDy || 0) * s;
      c.beginPath();
      if (o.noMouth) { /* beaks and muzzles draw their own */ }
      else if (mood === 'o') { c.ellipse(0, my + 1.2 * s, 1.9 * s, 2.3 * s, 0, 0, TAU); c.fillStyle = '#B0456A'; c.fill(); }
      else if (mood === 'laugh') {
        c.moveTo(-3.6 * s, my - .6 * s); c.quadraticCurveTo(0, my + 6 * s, 3.6 * s, my - .6 * s); c.closePath();
        c.fillStyle = '#B0456A'; c.fill(); c.stroke();
      }
      else if (mood === 'sad') { c.moveTo(-2.8 * s, my + 2 * s); c.quadraticCurveTo(0, my - .6 * s, 2.8 * s, my + 2 * s); c.stroke(); }
      else if (mood === 'shy' || mood === 'calm') { c.moveTo(-2 * s, my + .6 * s); c.quadraticCurveTo(0, my + 1.6 * s, 2 * s, my + .6 * s); c.stroke(); }
      else if (mood === 'sleep') { c.ellipse(0, my + .8 * s, 1.3 * s, 1.1 * s, 0, 0, TAU); c.stroke(); }
      else { c.moveTo(-3.4 * s, my - .4 * s); c.quadraticCurveTo(0, my + 3.6 * s, 3.4 * s, my - .4 * s); c.stroke(); }
      c.restore();
    },

    // ---------- flowers
    FLOWERS: ['daisy', 'tulip', 'puff', 'star', 'bell', 'rose'],
    // blossom centred on 0,0; face area is around (0,0) for most kinds
    flowerHead: function (c, kind, s, color, o) {
      o = o || {};
      var rnd = o.rnd || Math.random, i, a, p;
      var dark = U.darken(color, .3), mid = o.center || '#FFE08A';
      c.save();
      c.lineJoin = 'round'; c.lineCap = 'round';
      if (kind === 'daisy' || kind === 'star') {
        var n = kind === 'daisy' ? 9 : 5;
        for (i = 0; i < n; i++) {
          a = i / n * TAU - Math.PI / 2 + (rnd() - .5) * .08;
          c.save(); c.rotate(a);
          p = new Path2D();
          if (kind === 'daisy') p.ellipse(s * .98, 0, s * .58, s * .3, 0, 0, TAU);
          else { p.moveTo(s * .3, -s * .42); p.quadraticCurveTo(s * 1.2, -s * .42, s * 1.62, 0); p.quadraticCurveTo(s * 1.2, s * .42, s * .3, s * .42); p.closePath(); }
          Art.crayon(c, p, { fill: i % 2 ? U.lighten(color, .14) : color, box: [s * .3, -s * .45, s * 1.4, s * .9], outline: dark, lw: 1.8, shade: .6, ang: 90, rnd: rnd, n: 7 });
          c.restore();
        }
        p = U.blob(0, 0, s * .72, s * .7, 9, .04, rnd);
        Art.crayon(c, p, { fill: mid, box: [-s * .75, -s * .75, s * 1.5, s * 1.5], outline: U.darken(mid, .3), lw: 1.8, shade: .9, rnd: rnd, n: 10 });
      } else if (kind === 'tulip') {
        p = new Path2D();
        p.moveTo(-s * .95, -s * .95);
        p.quadraticCurveTo(-s * .5, -s * .5, -s * .32, -s * 1.02);
        p.quadraticCurveTo(0, -s * .45, s * .32, -s * 1.02);
        p.quadraticCurveTo(s * .5, -s * .5, s * .95, -s * .95);
        p.bezierCurveTo(s * 1.3, s * .5, s * .5, s * 1.05, 0, s * 1.05);
        p.bezierCurveTo(-s * .5, s * 1.05, -s * 1.3, s * .5, -s * .95, -s * .95);
        Art.crayon(c, p, { fill: color, box: [-s * 1.2, -s * 1.1, s * 2.4, s * 2.2], outline: dark, lw: 2, shade: 1, rnd: rnd, n: 22 });
      } else if (kind === 'puff') {
        for (i = 0; i < 9; i++) {
          a = i / 9 * TAU;
          p = new Path2D(); p.arc(Math.cos(a) * s * .78, Math.sin(a) * s * .78, s * .5, 0, TAU);
          Art.crayon(c, p, { fill: i % 2 ? U.lighten(color, .2) : color, box: [Math.cos(a) * s * .78 - s * .5, Math.sin(a) * s * .78 - s * .5, s, s], outline: dark, lw: 1.6, shade: .7, rnd: rnd, n: 5 });
        }
        p = new Path2D(); p.arc(0, 0, s * .86, 0, TAU);
        Art.crayon(c, p, { fill: U.lighten(color, .3), box: [-s, -s, s * 2, s * 2], outline: null, shade: .9, rnd: rnd, n: 12 });
      } else if (kind === 'bell') {
        p = new Path2D();
        p.moveTo(0, -s * 1.1);
        p.bezierCurveTo(s * 1.0, -s * 1.05, s * .8, s * .2, s * 1.2, s * .8);
        p.quadraticCurveTo(s * .8, s * 1.12, s * .45, s * .82);
        p.quadraticCurveTo(0, s * 1.18, -s * .45, s * .82);
        p.quadraticCurveTo(-s * .8, s * 1.12, -s * 1.2, s * .8);
        p.bezierCurveTo(-s * .8, s * .2, -s * 1.0, -s * 1.05, 0, -s * 1.1);
        Art.crayon(c, p, { fill: color, box: [-s * 1.2, -s * 1.1, s * 2.4, s * 2.3], outline: dark, lw: 2, shade: 1, rnd: rnd, n: 22 });
      } else { // rose
        var rr = [1.15, .86, .56];
        for (i = 0; i < rr.length; i++) {
          p = U.blob(0, 0, s * rr[i], s * rr[i] * .96, 7, .1, rnd, i * .7);
          Art.crayon(c, p, { fill: U.lighten(color, i * .14), box: [-s * 1.2, -s * 1.2, s * 2.4, s * 2.4], outline: dark, lw: 1.8, shade: i === 0 ? .9 : .4, rnd: rnd, n: 14 - i * 4 });
        }
      }
      c.restore();
    },

    // ---------- celestial
    sun: function (c, x, y, r, o) {
      o = o || {};
      var rnd = o.rnd || Math.random;
      c.save(); c.translate(x, y);
      c.strokeStyle = '#FFC967'; c.lineCap = 'round';
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * TAU;
        c.lineWidth = i % 2 ? 4 : 5.5; c.globalAlpha = .85;
        c.beginPath(); c.moveTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18); c.lineTo(Math.cos(a) * r * (i % 2 ? 1.42 : 1.6), Math.sin(a) * r * (i % 2 ? 1.42 : 1.6)); c.stroke();
      }
      c.globalAlpha = 1;
      var p = U.blob(0, 0, r, r, 12, .025, rnd);
      Art.crayon(c, p, { fill: '#FFD76E', dark: '#FFB03A', box: [-r, -r, r * 2, r * 2], outline: '#F5A63A', lw: 2.6, shade: 1, rnd: rnd, ang: 40 });
      c.restore();
    },
    moon: function (c, x, y, r, o) {
      o = o || {};
      c.save(); c.translate(x, y); c.rotate(o.rot === undefined ? -.35 : o.rot);
      var p = new Path2D();
      p.arc(0, 0, r, .32 * Math.PI, 1.68 * Math.PI, false);
      p.bezierCurveTo(-r * .15, -r * .62, -r * .15, r * .62, Math.cos(.32 * Math.PI) * r, Math.sin(.32 * Math.PI) * r);
      p.closePath();
      Art.crayon(c, p, { fill: o.fill || '#FFF0B8', dark: '#F3CF7A', box: [-r, -r, r * 2, r * 2], outline: o.outline || '#EDBE5E', lw: 2.4, shade: .8, rnd: o.rnd, ang: 30 });
      c.restore();
    },

    // speech-bubble / panel shape with a wobbly hand-cut edge
    panel: function (c, x, y, w, h, r, fill, stroke, lw) {
      var p = new Path2D();
      p.moveTo(x + r, y);
      p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
      p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
      p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
      p.closePath();
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2.5; c.lineJoin = 'round'; c.stroke(p); }
      return p;
    },

    // ---------- hand-drawn icons (no emoji anywhere)
    icon: function (c, name, x, y, s, col) {
      col = col || C.ink;
      c.save(); c.translate(x, y);
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = Math.max(2, s * .14);
      var i, a;
      switch (name) {
        case 'island': // way back to the floating-island map
          c.fillStyle = '#A9EACB'; c.strokeStyle = '#4FA36D';
          c.beginPath(); c.ellipse(0, s * .1, s * .78, s * .26, 0, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = '#D9A877'; c.strokeStyle = '#B07A4A';
          c.beginPath(); c.moveTo(-s * .7, s * .2); c.quadraticCurveTo(-s * .2, s * .7, 0, s * .95); c.quadraticCurveTo(s * .25, s * .7, s * .7, s * .2); c.quadraticCurveTo(0, s * .44, -s * .7, s * .2); c.fill(); c.stroke();
          c.fillStyle = '#F04BAE'; c.strokeStyle = '#B92E82';
          c.beginPath(); c.moveTo(-s * .34, s * .02); c.lineTo(-s * .34, -s * .42); c.lineTo(0, -s * .78); c.lineTo(s * .34, -s * .42); c.lineTo(s * .34, s * .02); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#FFF4DF'; c.beginPath(); c.arc(0, -s * .26, s * .13, 0, TAU); c.fill();
          break;
        case 'note':
        case 'noteOff':
          c.strokeStyle = col; c.fillStyle = col; c.lineWidth = s * .16;
          c.beginPath(); c.ellipse(-s * .38, s * .46, s * .3, s * .22, -.4, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(s * .42, s * .3, s * .3, s * .22, -.4, 0, TAU); c.fill();
          c.beginPath(); c.moveTo(-s * .12, s * .42); c.lineTo(-s * .12, -s * .55); c.lineTo(s * .68, -s * .72); c.lineTo(s * .68, s * .26); c.stroke();
          if (name === 'noteOff') {
            c.strokeStyle = '#fff'; c.lineWidth = s * .42; c.beginPath(); c.moveTo(-s * .78, -s * .78); c.lineTo(s * .82, s * .82); c.stroke();
            c.strokeStyle = '#F0597A'; c.lineWidth = s * .18; c.beginPath(); c.moveTo(-s * .78, -s * .78); c.lineTo(s * .82, s * .82); c.stroke();
          }
          break;
        case 'book':
          c.fillStyle = '#A789F5'; c.strokeStyle = '#6E54C4';
          c.beginPath(); c.moveTo(0, -s * .55); c.quadraticCurveTo(-s * .45, -s * .82, -s * .92, -s * .6); c.lineTo(-s * .92, s * .58); c.quadraticCurveTo(-s * .45, s * .4, 0, s * .68);
          c.quadraticCurveTo(s * .45, s * .4, s * .92, s * .58); c.lineTo(s * .92, -s * .6); c.quadraticCurveTo(s * .45, -s * .82, 0, -s * .55); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#FFF8EA';
          c.beginPath(); c.moveTo(-s * .04, -s * .4); c.quadraticCurveTo(-s * .42, -s * .62, -s * .76, -s * .46); c.lineTo(-s * .76, s * .38); c.quadraticCurveTo(-s * .42, s * .24, -s * .04, s * .48); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(s * .04, -s * .4); c.quadraticCurveTo(s * .42, -s * .62, s * .76, -s * .46); c.lineTo(s * .76, s * .38); c.quadraticCurveTo(s * .42, s * .24, s * .04, s * .48); c.closePath(); c.fill();
          Art.star(c, s * .4, -s * .06, s * .22, '#FFC967', { shine: false });
          Art.heart(c, -s * .4, -s * .04, s * .17, '#F04BAE');
          break;
        case 'gear':
          c.strokeStyle = col; c.lineWidth = s * .2;
          for (i = 0; i < 8; i++) { a = i / 8 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * s * .55, Math.sin(a) * s * .55); c.lineTo(Math.cos(a) * s * .86, Math.sin(a) * s * .86); c.stroke(); }
          c.beginPath(); c.arc(0, 0, s * .5, 0, TAU); c.stroke();
          break;
        case 'skip':
          c.fillStyle = col;
          for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(-s * .62 + i * s * .6, -s * .5); c.lineTo(-s * .02 + i * s * .6, 0); c.lineTo(-s * .62 + i * s * .6, s * .5); c.closePath(); c.fill(); c.stroke(); }
          break;
        case 'back':
          c.lineWidth = s * .2;
          c.beginPath(); c.moveTo(s * .25, -s * .6); c.lineTo(-s * .4, 0); c.lineTo(s * .25, s * .6); c.stroke();
          break;
        case 'next':
          c.lineWidth = s * .2;
          c.beginPath(); c.moveTo(-s * .25, -s * .6); c.lineTo(s * .4, 0); c.lineTo(-s * .25, s * .6); c.stroke();
          break;
        case 'flower':
          c.rotate(-.2);
          for (i = 0; i < 5; i++) { a = i / 5 * TAU; c.fillStyle = '#FF8FC4'; c.beginPath(); c.arc(Math.cos(a) * s * .48, -s * .2 + Math.sin(a) * s * .48, s * .34, 0, TAU); c.fill(); }
          c.fillStyle = '#FFD166'; c.beginPath(); c.arc(0, -s * .2, s * .28, 0, TAU); c.fill();
          c.strokeStyle = '#4FA36D'; c.lineWidth = s * .14; c.beginPath(); c.moveTo(0, s * .3); c.quadraticCurveTo(s * .1, s * .7, -s * .05, s * 1.0); c.stroke();
          break;
        case 'hug':
          Art.heart(c, 0, 0, s * .62, '#F04BAE');
          c.strokeStyle = C.caramel; c.lineWidth = s * .26;
          c.beginPath(); c.arc(0, s * .05, s * .92, .6 * Math.PI, 1.02 * Math.PI); c.stroke();
          c.beginPath(); c.arc(0, s * .05, s * .92, -.02 * Math.PI, .4 * Math.PI); c.stroke();
          break;
        case 'wave':
          c.rotate(-.25);
          c.fillStyle = C.caramel; c.strokeStyle = '#B5621F'; c.lineWidth = s * .1;
          c.beginPath(); c.ellipse(0, s * .12, s * .5, s * .58, 0, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = '#FFB6D9';
          c.beginPath(); c.ellipse(0, s * .28, s * .22, s * .2, 0, 0, TAU); c.fill();
          for (i = -1; i <= 1; i++) { c.beginPath(); c.arc(i * s * .24, -s * .14 - (i === 0 ? s * .08 : 0), s * .1, 0, TAU); c.fill(); }
          c.strokeStyle = '#FFC967'; c.lineWidth = s * .12;
          c.beginPath(); c.arc(0, 0, s * .98, -.95 * Math.PI, -.7 * Math.PI); c.stroke();
          c.beginPath(); c.arc(0, 0, s * .98, -.3 * Math.PI, -.05 * Math.PI); c.stroke();
          break;
        case 'sit': // a soft cushion: sit beside someone
          c.fillStyle = '#A789F5'; c.strokeStyle = '#6E54C4'; c.lineWidth = s * .1;
          c.beginPath(); c.ellipse(0, s * .38, s * .86, s * .36, 0, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = C.caramel; c.strokeStyle = '#B5621F';
          c.beginPath(); c.arc(-s * .32, -s * .12, s * .32, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = '#FFF4DF'; c.strokeStyle = '#C9A27C';
          c.beginPath(); c.arc(s * .34, -s * .06, s * .28, 0, TAU); c.fill(); c.stroke();
          break;
        case 'time': // give them time: a sleepy little moon with a star
          Art.moon(c, -s * .1, 0, s * .7, { rnd: U.rng(4) });
          Art.star(c, s * .56, -s * .4, s * .26, '#FFC967', { shine: false });
          break;
        case 'check':
          c.strokeStyle = '#4FA36D'; c.lineWidth = s * .24;
          c.beginPath(); c.moveTo(-s * .55, 0); c.lineTo(-s * .12, s * .45); c.lineTo(s * .6, -s * .45); c.stroke();
          break;
        case 'close':
          c.lineWidth = s * .22;
          c.beginPath(); c.moveTo(-s * .5, -s * .5); c.lineTo(s * .5, s * .5); c.moveTo(s * .5, -s * .5); c.lineTo(-s * .5, s * .5); c.stroke();
          break;
        case 'crayon':
          c.rotate(.7);
          c.fillStyle = '#F04BAE'; c.strokeStyle = '#B92E82'; c.lineWidth = s * .1;
          c.beginPath(); c.rect(-s * .22, -s * .5, s * .44, s * 1.1); c.fill(); c.stroke();
          c.fillStyle = '#FFB6D9'; c.beginPath(); c.moveTo(-s * .22, -s * .5); c.lineTo(0, -s * .98); c.lineTo(s * .22, -s * .5); c.closePath(); c.fill(); c.stroke();
          break;
        case 'star':
          Art.star(c, 0, 0, s * .9, '#FFC967', { outline: '#E6A33A', lw: s * .1 });
          break;
        case 'moonlamp':
          Art.moon(c, 0, 0, s * .8, { rnd: U.rng(4) });
          break;
        default:
          c.beginPath(); c.arc(0, 0, s * .6, 0, TAU); c.fill();
      }
      c.restore();
    }
  };
})();
