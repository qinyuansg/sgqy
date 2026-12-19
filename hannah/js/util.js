/* Hannah — The Little Wonder · shared helpers */
(function () {
  'use strict';
  var H = window.H = window.H || {};
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  var U = H.U = {
    TAU: TAU,
    DEG: Math.PI / 180,
    clamp: clamp,
    lerp: lerp,
    sat: function (v) { return clamp(v, 0, 1); },
    // progress of v through [a,b] clamped to 0..1
    prog: function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); },
    map: function (v, a, b, c, d) { return c + (d - c) * clamp((v - a) / (b - a), 0, 1); },
    rand: function (a, b) { if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); },
    randi: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    chance: function (p) { return Math.random() < p; },
    dist: function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); },
    shuffle: function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; },

    // deterministic random stream (mulberry32)
    rng: function (seed) {
      var s = (seed | 0) || 1;
      return function () {
        s |= 0; s = s + 0x6D2B79F5 | 0;
        var t = Math.imul(s ^ s >>> 15, 1 | s);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    },

    ease: {
      lin: function (t) { return t; },
      in2: function (t) { return t * t; },
      out2: function (t) { return 1 - (1 - t) * (1 - t); },
      io2: function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
      in3: function (t) { return t * t * t; },
      out3: function (t) { return 1 - Math.pow(1 - t, 3); },
      io3: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
      outBack: function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
      outElastic: function (t) { if (t <= 0) return 0; if (t >= 1) return 1; return Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1; },
      outBounce: function (t) {
        var n = 7.5625, d = 2.75;
        if (t < 1 / d) return n * t * t;
        if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
        if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
        return n * (t -= 2.625 / d) * t + .984375;
      },
      // 0 → 1 → 0 bump
      bump: function (t) { return Math.sin(clamp(t, 0, 1) * Math.PI); }
    },

    // ---------- colour ----------
    rgb: function (hex) {
      if (hex.charAt(0) === '#') hex = hex.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      var n = parseInt(hex, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },
    rgba: function (hex, a) { var c = U.rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; },
    mix: function (h1, h2, t) {
      var a = U.rgb(h1), b = U.rgb(h2);
      var r = Math.round(lerp(a[0], b[0], t)), g = Math.round(lerp(a[1], b[1], t)), bl = Math.round(lerp(a[2], b[2], t));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    },
    lighten: function (hex, t) { return U.mix(hex, '#ffffff', t); },
    darken: function (hex, t) { return U.mix(hex, '#3a2030', t); },
    hsl: function (h, s, l, a) { return 'hsla(' + (((h % 360) + 360) % 360) + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')'; },

    // ---------- springs ----------
    // p = {v, vel}; semi-implicit Euler, stable for the stiffness range used here
    spring: function (p, target, k, d, dt) {
      var a = (target - p.v) * k - p.vel * d;
      p.vel += a * dt;
      p.v += p.vel * dt;
      return p.v;
    },
    // exponential approach, frame-rate independent
    approach: function (v, target, rate, dt) { return target + (v - target) * Math.exp(-rate * dt); },

    // ---------- geometry ----------
    // smooth Path2D through points [[x,y],...] (Catmull-Rom → Bézier)
    smooth: function (pts, closed, tension) {
      var p = new Path2D(), n = pts.length, k = (tension === undefined ? 1 : tension) / 6;
      if (n < 2) return p;
      function g(i) { return closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]; }
      p.moveTo(pts[0][0], pts[0][1]);
      var last = closed ? n : n - 1;
      for (var i = 0; i < last; i++) {
        var p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
        p.bezierCurveTo(
          p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
          p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k,
          p2[0], p2[1]);
      }
      if (closed) p.closePath();
      return p;
    },
    // trace the same smooth curve straight onto a context path
    smoothTo: function (ctx, pts, closed, tension) {
      var n = pts.length, k = (tension === undefined ? 1 : tension) / 6;
      if (n < 2) return;
      function g(i) { return closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]; }
      ctx.moveTo(pts[0][0], pts[0][1]);
      var last = closed ? n : n - 1;
      for (var i = 0; i < last; i++) {
        var p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
        ctx.bezierCurveTo(
          p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
          p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k,
          p2[0], p2[1]);
      }
      if (closed) ctx.closePath();
    },
    // wobbly closed blob as point list
    blobPts: function (cx, cy, rx, ry, n, jitter, rnd, rot) {
      var pts = [];
      rnd = rnd || Math.random; rot = rot || 0;
      for (var i = 0; i < n; i++) {
        var a = rot + i / n * TAU, j = 1 + (rnd() - .5) * 2 * (jitter || 0);
        pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
      }
      return pts;
    },
    blob: function (cx, cy, rx, ry, n, jitter, rnd, rot) {
      return U.smooth(U.blobPts(cx, cy, rx, ry, n || 10, jitter, rnd, rot), true);
    },
    pathLen: function (pts) {
      var L = 0;
      for (var i = 1; i < pts.length; i++) L += U.dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      return L;
    },
    bbox: function (pts) {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
      }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    },
    // resample a polyline to n evenly spaced points
    resample: function (pts, n) {
      var L = U.pathLen(pts);
      if (pts.length < 2 || L < 0.001) return pts.slice();
      var step = L / (n - 1), out = [pts[0].slice()], acc = 0, i = 1, prev = pts[0].slice();
      while (i < pts.length && out.length < n - 1) {
        var cur = pts[i], d = U.dist(prev[0], prev[1], cur[0], cur[1]);
        if (acc + d >= step && d > 0) {
          var t = (step - acc) / d;
          var q = [lerp(prev[0], cur[0], t), lerp(prev[1], cur[1], t)];
          out.push(q); prev = q; acc = 0;
        } else { acc += d; prev = cur.slice(); i++; }
      }
      out.push(pts[pts.length - 1].slice());
      return out;
    },

    rainbow: ['#FF6B8B', '#FF9F5A', '#FFD166', '#7EDDA0', '#6EC8F5', '#A789F5', '#F04BAE'],

    // palette from the creative brief
    C: {
      pink: '#F04BAE', blush: '#FFB6D9', purple: '#A789F5', cream: '#FFF4DF', gold: '#FFC967',
      sky: '#9EDFFF', mint: '#A9EACB', caramel: '#D78138', twilight: '#5469A8',
      outline: '#D2691E', ink: '#5A3A2E', leaf: '#7CCB8E', leafDark: '#4FA36D', paper: '#FBF3E1'
    }
  };
})();
