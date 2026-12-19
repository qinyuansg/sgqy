/* Hannah — The Little Wonder · the heroine herself.
   A fully articulated, spring-driven rig rebuilt from the original hand drawing:
   oversized floppy ears, pink bow band, purple eyes with lashes, eye-patch rings,
   magenta outfit with the diamond, caramel limbs, turquoise anklet, little tail. */
(function () {
  'use strict';
  var H = window.H, U = H.U, G = H.G, Art = H.Art, TAU = U.TAU, C = U.C;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs;

  var PINK = '#F04BAE', PINK_D = '#C92F8E', PINK_L = '#FF8ED0';
  var CARA = '#D78A42', CARA_D = '#B86A26', CARA_L = '#F0B070';
  var LINE = '#D2691E', CREAM = '#FFF4DF', INK = '#33222A', TEAL = '#1F7F7A';

  // spring table: name → [neutral, stiffness, damping]
  var SPR = {
    rot: [0, 90, 14], sq: [0, 230, 15], by: [0, 130, 16],
    hr: [0, 110, 13], hx: [0, 140, 16], hy: [0, 140, 16], fx: [0, 70, 13], fy: [0, 70, 13],
    alS: [.2, 110, 13], alE: [-.22, 110, 12], arS: [.2, 110, 13], arE: [-.22, 110, 12],
    llA: [0, 170, 16], llL: [0, 210, 18], lrA: [0, 170, 16], lrL: [0, 210, 18],
    tail: [0, 80, 7], lx: [0, 90, 14], ly: [0, 90, 14], cross: [0, 120, 14],
    blink: [0, 700, 44], happy: [0, 240, 24], wide: [0, 170, 14],
    brow: [0, 140, 14], browT: [0, 140, 14],
    smile: [.75, 120, 14], open: [0, 300, 22], mw: [1, 170, 16],
    nose: [0, 320, 9], bow: [0, 75, 5.5], glow: [0, 26, 8], rain: [0, 20, 8],
    eLA: [.4, 82, 8.5], eLB: [-2.05, 44, 5.2], eRA: [.46, 82, 8.5], eRB: [-2.05, 44, 5.2]
  };
  var L1 = 25, L2 = 24;                 // arm bones
  var SHX = 33, SHY = -92;              // shoulders
  var HIPX = 16, HIPY = -34, FOOTX = 19;
  var HEADY = -146;

  function Hannah() {
    this.x = 195; this.y = 600; this.s = .7;
    this.dim = 1;                 // 0 = flat crayon drawing … 1 = soft and dimensional
    this.alpha = 1;
    this.mode = 'ground';         // ground | sit | fly
    this.frozen = false;          // paper mode: no idle life at all
    this.fidget = true;
    this.sp = {};
    for (var k in SPR) this.sp[k] = { v: SPR[k][0], vel: 0, t: SPR[k][0], k: SPR[k][1], d: SPR[k][2] };
    this.act = null; this.queue = [];
    this.walk = null; this.walkPh = 0;
    this.jy = 0; this.spin = 0;
    this.flyVX = 0; this.flyVY = 0;
    this.look = null;             // world point to look at, or null = at the child
    this.blinkT = U.rand(1.5, 3); this.blinkHold = 0;
    this.fidT = U.rand(5, 8);
    this.talkT = 0;
    this.t = U.rand(10);
    this.px = null; this.py = null; this.vX = 0; this.vY = 0; this.aX = 0; this.aY = 0;
    this.pt = {};                 // world-space touch points, refreshed every frame
    this.hat = null;              // optional hat drawer (cloud hat, crowns…)
    this.bowGlow = 0;
    this.outfit = 0;
    this.onStep = null;
    this.earTap = { L: 0, R: 0 };
    this.shadow = true;
  }
  var HP = Hannah.prototype;

  HP.T = function (name, v) { this.sp[name].t = v; };
  HP.V = function (name) { return this.sp[name].v; };
  HP.snap = function () { for (var k in this.sp) { this.sp[k].v = this.sp[k].t; this.sp[k].vel = 0; } };
  HP.kick = function (name, vel) { this.sp[name].vel += vel; };

  // inverse kinematics: place a paw at a point given in body space
  HP.reach = function (side, tx, ty) {
    var sgn = side === 'L' ? -1 : 1;
    var sx = sgn * SHX, sy = SHY + this.sp.by.v;
    var dx = tx - sx, dy = ty - sy, d = Math.sqrt(dx * dx + dy * dy);
    d = U.clamp(d, abs(L1 - L2) + 1, L1 + L2 - .5);
    var th = Math.atan2(sgn * dx, dy);
    var al = Math.acos(U.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    var be = Math.acos(U.clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1));
    var S = th + al, E = -(al + be);
    // keep the angle continuous with the current one
    var cur = this.sp[side === 'L' ? 'alS' : 'arS'].v;
    while (S - cur > Math.PI) S -= TAU;
    while (S - cur < -Math.PI) S += TAU;
    this.T(side === 'L' ? 'alS' : 'arS', S);
    this.T(side === 'L' ? 'alE' : 'arE', E);
  };

  // ------------------------------------------------------------ behaviours
  HP.play = function (name, o) {
    var def = ACT[name];
    if (!def) return;
    o = o || {};
    if (this.act && this.act.done) { var d0 = this.act.done; this.act.done = null; d0(); }
    this.act = { name: name, t: 0, dur: o.dur || def.dur, fn: def.fn, done: o.done, o: o, f: {} };
    if (def.start) def.start(this, this.act);
  };
  HP.then = function (name, o) { if (!this.act) this.play(name, o); else this.queue.push([name, o]); };
  HP.busy = function () { return !!this.act || !!this.walk; };
  HP.stop = function () { this.act = null; this.queue.length = 0; this.walk = null; };
  HP.lookAt = function (x, y) { this.look = [x, y]; };
  HP.lookPlayer = function () { this.look = null; };
  HP.talk = function (sec) { this.talkT = Math.max(this.talkT, sec); };
  HP.setMode = function (m) { this.mode = m; if (m !== 'ground') this.walk = null; };

  HP.walkTo = function (x, y, done, speed) {
    if (this.mode === 'sit') this.mode = 'ground';
    this.walk = { x: x, y: y === undefined ? this.y : y, done: done, speed: speed || 118 };
    if (this.act && !this.act.o.keep) this.act = null;
  };

  HP.update = function (dt) {
    var sp = this.sp, k, self = this;
    this.t += dt;
    var t = this.t;
    // ---- base pose
    for (k in SPR) sp[k].t = SPR[k][0];
    if (this.frozen) {
      // the original drawing: long arm hanging on our left, the other paw resting on her hip
      sp.alS.t = .42; sp.alE.t = -.06; sp.arS.t = .62; sp.arE.t = -1.5;
      sp.smile.t = .8; sp.eLA.t = .42; sp.eRA.t = .5;
    } else {
      var br = sin(t * 2.1);
      sp.sq.t = br * .012;
      sp.hy.t = br * .7;
      sp.alS.t += br * .025; sp.arS.t += br * .025;
      sp.tail.t = sin(t * 3.2) * .35;
      sp.eLB.t += sin(t * 1.3) * .03; sp.eRB.t += sin(t * 1.5 + 1) * .03;
      if (this.mode === 'sit') {
        sp.by.t = 22;
        sp.alS.t = .5; sp.alE.t = -.5; sp.arS.t = .5; sp.arE.t = -.5;
        sp.hr.t = sin(t * .9) * .04;
      } else if (this.mode === 'fly') {
        var sp2 = Math.sqrt(this.flyVX * this.flyVX + this.flyVY * this.flyVY);
        var fl = sin(t * (7 + Math.min(5, sp2 * .02)));
        sp.eLA.t = .12 + fl * .3; sp.eRA.t = .12 + fl * .3;
        sp.eLB.t = -.35 - fl * .32; sp.eRB.t = -.35 - fl * .32;
        sp.rot.t = U.clamp(this.flyVX * .0022, -.42, .42);
        sp.alS.t = 1.25 + U.clamp(-this.flyVY * .004, -.5, 1.2) + sin(t * 3) * .06;
        sp.arS.t = 1.25 + U.clamp(-this.flyVY * .004, -.5, 1.2) - sin(t * 3) * .06;
        sp.alE.t = -.25; sp.arE.t = -.25;
        sp.llA.t = -.12 + U.clamp(this.flyVX * .002, -.4, .4); sp.lrA.t = -.12 - U.clamp(this.flyVX * .002, -.4, .4);
        sp.llL.t = .12 + abs(sin(t * 2.6)) * .1; sp.lrL.t = .12 + abs(cos(t * 2.6)) * .1;
        sp.by.t = -2 + sin(t * 2.4) * 1.5;
        sp.smile.t = 1; sp.fx.t = U.clamp(this.flyVX * .006, -.8, .8); sp.fy.t = U.clamp(this.flyVY * .004, -.6, .6);
        sp.tail.t = sin(t * 9) * .5;
      }
    }

    // ---- walking (front-facing waddle, flowers bloom under every step)
    if (this.walk && !this.frozen) {
      var w = this.walk, dx = w.x - this.x, dy = w.y - this.y, d = Math.sqrt(dx * dx + dy * dy);
      var stepLen = w.speed * this.s * 1.25 * dt;
      if (d <= stepLen || d < 1.5) {
        this.x = w.x; this.y = w.y; this.walk = null;
        if (w.done) w.done();
      } else {
        this.x += dx / d * stepLen; this.y += dy / d * stepLen;
        var ph0 = this.walkPh;
        this.walkPh += dt * 10.5;
        var ph = this.walkPh, dir = U.clamp(dx / 30, -1, 1);
        sp.llL.t = Math.max(0, sin(ph)) * .62; sp.lrL.t = Math.max(0, -sin(ph)) * .62;
        sp.llA.t = Math.max(0, sin(ph)) * .16; sp.lrA.t = Math.max(0, -sin(ph)) * .16;
        sp.rot.t = sin(ph) * .075 + dir * .05;
        sp.by.t = -abs(cos(ph)) * 2.6;
        sp.alS.t = .34 + sin(ph) * .3; sp.arS.t = .34 - sin(ph) * .3;
        sp.alE.t = -.35; sp.arE.t = -.35;
        sp.hr.t = -sin(ph) * .05;
        sp.fx.t = dir * .75; sp.lx.t = dir * .7;
        sp.smile.t = .9;
        if (Math.floor(ph / Math.PI) !== Math.floor(ph0 / Math.PI)) {
          var left = Math.floor(ph / Math.PI) % 2 === 0;
          if (this.onStep) this.onStep(this.x + (left ? -1 : 1) * FOOTX * this.s, this.y, left);
        }
      }
    }

    // ---- eyes follow whatever is interesting
    if (!this.frozen && !this.walk) {
      if (this.look) {
        var hx0 = this.x, hy0 = this.y + (HEADY + sp.by.v) * this.s - this.jy;
        var lxv = (this.look[0] - hx0) / 90, lyv = (this.look[1] - hy0) / 90;
        var ll = Math.sqrt(lxv * lxv + lyv * lyv);
        if (ll > 1) { lxv /= ll; lyv /= ll; }
        sp.lx.t = lxv; sp.ly.t = lyv;
        sp.fx.t += lxv * .45; sp.fy.t += lyv * .35;
        sp.hr.t += lxv * .05;
      }
    }

    // ---- blinking
    if (!this.frozen) {
      this.blinkT -= dt;
      if (this.blinkT <= 0) { this.blinkHold = .11; this.blinkT = U.chance(.2) ? .28 : U.rand(2.2, 5); }
      if (this.blinkHold > 0) { this.blinkHold -= dt; sp.blink.t = 1; }
    }

    // ---- idle fidgets keep her alive when nothing is happening
    if (!this.frozen && this.fidget && !this.act && !this.walk && this.mode !== 'fly') {
      this.fidT -= dt;
      if (this.fidT <= 0) {
        this.fidT = U.rand(5, 9);
        this.play(U.pick(this.mode === 'sit' ? ['earTwitch', 'tilt', 'noseTwitch'] : ['earTwitch', 'tilt', 'noseTwitch', 'tilt', 'earTwitch', 'hop', 'stretch', 'sway']));
      }
    }

    // ---- current action overrides the base pose
    if (this.act) {
      var a = this.act;
      a.t += dt;
      var u = Math.min(1, a.t / a.dur);
      a.fn(this, u, a.t, a);
      if (a.t >= a.dur && this.act === a) {
        this.act = null;
        if (a.done) a.done();
        if (!this.act && this.queue.length) { var q = this.queue.shift(); this.play(q[0], q[1]); }
      }
    }

    // ---- a scene may direct her pose itself (cinematic moments)
    if (this.pose) this.pose(this, dt);

    // ---- talking mouth
    if (this.talkT > 0) {
      this.talkT -= dt;
      var lv = H.Voice ? H.Voice.level() : -1;
      if (lv >= 0) sp.open.t = Math.max(sp.open.t, .06 + .62 * lv);          // recorded line: follow its loudness
      else sp.open.t = Math.max(sp.open.t, .18 + .42 * abs(sin(t * 13.5)) * (0.6 + .4 * sin(t * 5.1)));
      sp.mw.t = Math.min(sp.mw.t, .8);
    }

    // ---- integrate
    var sdt = Math.min(dt, 1 / 30);
    for (k in sp) U.spring(sp[k], sp[k].t, sp[k].k, sp[k].d, sdt);
    sp.blink.v = U.clamp(sp.blink.v, 0, 1); sp.open.v = U.clamp(sp.open.v, 0, 1.1); sp.happy.v = U.clamp(sp.happy.v, 0, 1);

    // ---- ears lag behind head motion (follow-through)
    var hwx = this.x + sp.hx.v * this.s, hwy = this.y - this.jy + (sp.by.v + sp.hy.v) * this.s;
    if (this.px !== null && !this.frozen) {
      var nvx = (hwx - this.px) / dt / this.s, nvy = (hwy - this.py) / dt / this.s;
      var ax = (nvx - this.vX) / dt, ay = (nvy - this.vY) / dt;
      this.aX = U.approach(this.aX, U.clamp(ax, -6000, 6000), 30, dt);
      this.aY = U.approach(this.aY, U.clamp(ay, -6000, 6000), 30, dt);
      this.vX = nvx; this.vY = nvy;
      sp.eLB.vel += (this.aX * .0105 + this.aY * .009) * dt * 60 * .016;
      sp.eRB.vel += (-this.aX * .0105 + this.aY * .009) * dt * 60 * .016;
      sp.eLA.vel += this.aY * .0045 * dt * 60 * .016;
      sp.eRA.vel += this.aY * .0045 * dt * 60 * .016;
      sp.eLB.v += U.clamp(this.vX * .0011, -.5, .5) * dt * 6; sp.eRB.v -= U.clamp(this.vX * .0011, -.5, .5) * dt * 6;
      sp.bow.vel += this.aX * .0009 * dt * 60 * .016;
    }
    this.px = hwx; this.py = hwy;
    sp.eLA.v = U.clamp(sp.eLA.v, -.6, 1.9); sp.eRA.v = U.clamp(sp.eRA.v, -.6, 1.9);
    sp.eLB.v = U.clamp(sp.eLB.v, -2.9, .5); sp.eRB.v = U.clamp(sp.eRB.v, -2.9, .5);

    if (this.earTap.L > 0) this.earTap.L -= dt;
    if (this.earTap.R > 0) this.earTap.R -= dt;
    this.bowGlow = U.approach(this.bowGlow, 0, .25, dt);
    this.joints();
  };

  // world-space positions of the touchable parts
  HP.joints = function () {
    var sp = this.sp, s = this.s, self = this;
    var by = sp.by.v, rot = sp.rot.v, sq = sp.sq.v;
    var sx = (1 + sq * .6) * cos(this.spin), sy = 1 - sq;
    var cr = cos(rot), sr = sin(rot);
    var pivY = this.mode === 'fly' ? -70 : 0;
    function W(lx, ly) {
      var x = lx * sx, y = (ly - pivY) * sy;
      return [self.x + (x * cr - y * sr) * s, self.y - self.jy + (pivY * sy + x * sr + y * cr) * s];
    }
    this._W = W;
    var hcx = sp.hx.v, hcy = HEADY + by + sp.hy.v, hr = sp.hr.v;
    function HW(lx, ly) { // head-local → world
      var c2 = cos(hr), s2 = sin(hr);
      var py = 46;       // rotate about the neck
      var x = lx * c2 - (ly - py) * s2, y = lx * s2 + (ly - py) * c2 + py;
      return W(hcx + x, hcy + y);
    }
    this._HW = HW;
    var fx = sp.fx.v, fy = sp.fy.v;
    var P = this.pt;
    P.head = HW(0, 0);
    P.nose = HW(fx * 7, 13 + fy * 5);
    P.bow = HW(0, -50);
    P.diamond = W(0, -88 + by);
    P.belly = W(0, -60 + by);
    var eL = earGeom(-1, sp.eLA.v, sp.eLB.v), eR = earGeom(1, sp.eRA.v, sp.eRB.v);
    P.earL = HW(eL.mx, eL.my); P.earR = HW(eR.mx, eR.my);
    P.earLT = HW(eL.tx, eL.ty); P.earRT = HW(eR.tx, eR.ty);
    var aL = armGeom(-1, sp.alS.v, sp.alE.v, by), aR = armGeom(1, sp.arS.v, sp.arE.v, by);
    P.pawL = W(aL.hx, aL.hy); P.pawR = W(aR.hx, aR.hy);
    P.footL = W(-FOOTX, -4); P.footR = W(FOOTX, -4);
    P.top = HW(0, -62);
  };

  // which part of Hannah is under a finger? generous, forgiving zones
  HP.hit = function (x, y) {
    var P = this.pt, s = this.s, d = U.dist;
    if (!P.head) return null;
    var m = Math.max;
    // nose and diamond sit close together when she is small: whichever the finger is nearer to wins,
    // and the diamond is extra generous while it glows for the Heart Bloom
    var dn = d(x, y, P.nose[0], P.nose[1]) / m(17, 15 * s), dd = d(x, y, P.diamond[0], P.diamond[1]) / (G.bloomReady ? m(26, 24 * s) : m(20, 19 * s));
    if (dn < 1 || dd < 1) return dn <= dd ? 'nose' : 'diamond';
    if (d(x, y, P.bow[0], P.bow[1]) < m(18, 19 * s)) return 'bow';
    if (d(x, y, P.pawL[0], P.pawL[1]) < m(17, 15 * s)) return 'pawL';
    if (d(x, y, P.pawR[0], P.pawR[1]) < m(17, 15 * s)) return 'pawR';
    if (d(x, y, P.head[0], P.head[1]) < 46 * s) return 'head';
    if (d(x, y, P.earL[0], P.earL[1]) < m(24, 30 * s) || d(x, y, P.earLT[0], P.earLT[1]) < m(20, 24 * s)) return 'earL';
    if (d(x, y, P.earR[0], P.earR[1]) < m(24, 30 * s) || d(x, y, P.earRT[0], P.earRT[1]) < m(20, 24 * s)) return 'earR';
    if (d(x, y, P.head[0], P.head[1]) < 58 * s) return 'head';
    if (d(x, y, P.belly[0], P.belly[1]) < 42 * s) return 'belly';
    if (d(x, y, P.footL[0], P.footL[1]) < m(18, 18 * s)) return 'pawL';
    if (d(x, y, P.footR[0], P.footR[1]) < m(18, 18 * s)) return 'pawR';
    return null;
  };
  // loose "is the finger on her at all" test (for dropping things onto her)
  HP.near = function (x, y, pad) {
    var P = this.pt;
    if (!P.head) return false;
    return U.dist(x, y, P.head[0], P.head[1]) < (62 + (pad || 0)) * this.s || U.dist(x, y, P.belly[0], P.belly[1]) < (48 + (pad || 0)) * this.s;
  };

  // ------------------------------------------------------------ geometry helpers
  function earGeom(sgn, A, B) {
    var k = sgn > 0 ? .9 : 1;          // the right ear is a touch smaller, as in the drawing
    var ax = sgn * 30, ay = -39;
    var l1 = 68 * k, l2 = 96 * k;
    var cx = ax + sgn * cos(A) * l1, cy = ay - sin(A) * l1;
    var a2 = A + B;
    var tx = cx + sgn * cos(a2) * l2, ty = cy - sin(a2) * l2;
    return { ax: ax, ay: ay, cx: cx, cy: cy, tx: tx, ty: ty, k: k, mx: .25 * ax + .5 * cx + .25 * tx, my: .25 * ay + .5 * cy + .25 * ty };
  }
  function armGeom(sgn, S, E, by) {
    var sx = sgn * SHX, sy = SHY + by;
    var ex = sx + sgn * sin(S) * L1, ey = sy + cos(S) * L1;
    var hx = ex + sgn * sin(S + E) * L2, hy = ey + cos(S + E) * L2;
    return { sx: sx, sy: sy, ex: ex, ey: ey, hx: hx, hy: hy };
  }
  function earOutline(g, sgn, widthK, t0, t1, shift) {
    var n = 9, outer = [], inner = [], i;
    for (i = 0; i <= n; i++) {
      var t = t0 + (t1 - t0) * i / n, mt = 1 - t;
      var x = mt * mt * g.ax + 2 * mt * t * g.cx + t * t * g.tx;
      var y = mt * mt * g.ay + 2 * mt * t * g.cy + t * t * g.ty;
      var dx = 2 * mt * (g.cx - g.ax) + 2 * t * (g.tx - g.cx), dy = 2 * mt * (g.cy - g.ay) + 2 * t * (g.ty - g.cy);
      var L = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / L, ny = dx / L;
      var ss = U.clamp(t / .72, 0, 1); ss = ss * ss * (3 - 2 * ss);
      var w = (9 + 14.5 * ss - 3 * U.clamp((t - .86) / .14, 0, 1)) * g.k * widthK;
      // nudge toward the face for the pink inner-ear accent
      x += nx * sgn * shift * w; y += ny * sgn * shift * w;
      outer.push([x + nx * w, y + ny * w]); inner.push([x - nx * w, y - ny * w]);
      if (i === n) {
        var cap = w * .82;
        outer.push([x + nx * w * .72 + dx / L * cap * .7, y + ny * w * .72 + dy / L * cap * .7]);
        outer.push([x + dx / L * cap, y + dy / L * cap]);
        outer.push([x - nx * w * .72 + dx / L * cap * .7, y - ny * w * .72 + dy / L * cap * .7]);
      }
    }
    inner.reverse();
    return outer.concat(inner);
  }

  // ------------------------------------------------------------ baked pieces
  function headSprite(dimmed) {
    return Art.get('hn-head-' + (dimmed ? 1 : 0), 132, 124, function (c) {
      var rnd = U.rng(11);
      c.translate(66, 62);
      var pts = U.blobPts(0, 0, 55, 50, 14, .016, rnd, .3);
      var p = U.smooth(pts, true);
      Art.crayon(c, p, { fill: CREAM, dark: '#F6DDBA', light: '#FFFFFF', box: [-57, -52, 114, 104], n: 26, outline: LINE, lw: 2.9, shade: dimmed ? 1 : 0, shadeColor: '#E9A56C', rnd: rnd });
      c.translate(-66, -62);
      Art.grain(c, 132, 124, .12);
    }, 2);
  }
  function torsoSprite(dimmed, outfit) {
    var cols = OUTFITS[outfit || 0];
    return Art.get('hn-torso-' + (dimmed ? 1 : 0) + '-' + (outfit || 0), 96, 92, function (c) {
      var rnd = U.rng(23);
      c.translate(48, 112);
      var pts = [[0, -107], [-21, -104.5], [-35, -93], [-43.5, -62], [-35, -37], [0, -26], [35, -37], [43.5, -62], [35, -93], [21, -104.5]];
      var p = U.smooth(pts, true);
      Art.crayon(c, p, { fill: cols[0], dark: cols[1], light: cols[2], box: [-45, -108, 90, 83], n: 135, ang: 5, lw0: 1.6, lw1: 4, outline: LINE, lw: 2.8, shade: dimmed ? 1 : 0, shadeColor: '#7A1E5C', rnd: rnd });
      // the seam running down from the diamond, just like the drawing
      c.strokeStyle = LINE; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(.5, -76); c.quadraticCurveTo(-1.2, -52, .8, -29); c.stroke();
      c.translate(-48, -112);
      Art.grain(c, 96, 92, .14);
    }, 2);
  }
  var OUTFITS = [
    [PINK, PINK_D, PINK_L],
    ['#A789F5', '#7A5AD6', '#CDBBFF'],
    ['#FF9F5A', '#E0762A', '#FFC79A'],
    ['#5CC9E8', '#2F9CC2', '#A6E6F8'],
    ['#7EDDA0', '#4BB877', '#B8F0CB']
  ];
  Hannah.OUTFITS = OUTFITS.length;
  function bowSprite() {
    return Art.get('hn-bow', 76, 34, function (c) {
      var rnd = U.rng(31);
      c.translate(38, 17);
      for (var k = -1; k <= 1; k += 2) {
        var p = new Path2D();
        p.moveTo(k * 5, -3);
        p.bezierCurveTo(k * 14, -12, k * 30, -13, k * 33, -6);
        p.bezierCurveTo(k * 36, 1, k * 32, 9, k * 24, 8);
        p.bezierCurveTo(k * 15, 7, k * 10, 5, k * 5, 4);
        p.closePath();
        Art.crayon(c, p, { fill: PINK, dark: PINK_D, light: PINK_L, box: [k > 0 ? 4 : -36, -14, 32, 24], n: 16, ang: 82, outline: LINE, lw: 2.2, shade: .7, rnd: rnd });
      }
      var kn = U.blob(0, 0, 7.6, 7.4, 8, .04, rnd);
      Art.crayon(c, kn, { fill: '#FFE3B0', dark: '#F2B36B', box: [-8, -8, 16, 16], n: 5, outline: LINE, lw: 2.2, shade: .8, rnd: rnd });
      c.translate(-38, -17);
      Art.grain(c, 76, 34, .1);
    }, 2);
  }
  function patchSprite() {
    return Art.get('hn-patch', 104, 52, function (c) {
      var rnd = U.rng(41);
      c.translate(52, 26);
      var pl = U.smooth(U.blobPts(-23, 1, 22.5, 19, 10, .035, rnd, .2), true);
      var pr = U.smooth(U.blobPts(22.5, -1, 21.5, 18, 10, .035, rnd, 1.1), true);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fill(pl); c.fill(pr);
      Art.pencil(c, pl, LINE, 2.5, rnd); Art.pencil(c, pr, LINE, 2.5, rnd);
    }, 2);
  }

  // ------------------------------------------------------------ drawing
  HP.draw = function (c) {
    var sp = this.sp, s = this.s, dim = this.dim;
    var by = sp.by.v, sq = sp.sq.v;
    var cara = Art.pat('cara', CARA, CARA_D, CARA_L, { seed: 9, ang: 8 });
    var earPat = Art.pat('ear', '#FFF0DA', '#F3D2A8', '#FFFFFF', { seed: 14, n: 26, ang: 14 });

    c.save();
    c.globalAlpha *= this.alpha;
    // ground shadow
    if (this.shadow && dim > .02 && this.mode !== 'fly') {
      var sh = U.clamp(1 - this.jy / 140, .35, 1);
      c.fillStyle = 'rgba(70,40,90,' + (.17 * dim * sh) + ')';
      c.beginPath(); c.ellipse(this.x, this.y + 2 * s, 40 * s * sh, 8.5 * s * sh, 0, 0, TAU); c.fill();
    }
    c.translate(this.x, this.y - this.jy);
    c.scale(s, s);
    var pivY = this.mode === 'fly' ? -70 : 0;
    c.translate(0, pivY * (1 - sq));
    c.rotate(sp.rot.v);
    c.scale((1 + sq * .6) * cos(this.spin), 1 - sq);
    c.translate(0, -pivY);
    c.lineCap = 'round'; c.lineJoin = 'round';

    var sit = this.mode === 'sit' ? U.clamp(by / 22, 0, 1) : 0;

    // ---- tail (peeks out between the legs like in the drawing)
    c.save();
    c.translate(5, -30 + by);
    c.rotate(sp.tail.v * .6 + .1);
    c.fillStyle = cara; c.strokeStyle = LINE; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(1, 12, 6.5, 12, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();

    // ---- legs
    var legs = [[-1, sp.llA.v, sp.llL.v], [1, sp.lrA.v, sp.lrL.v]];
    var i, k, L;
    for (var pass = 0; pass < 2; pass++) {
      for (i = 0; i < 2; i++) {
        L = legs[i]; k = L[0];
        var hx = k * HIPX, hy = HIPY + by;
        var fx = k * FOOTX + k * L[1] * 26 + k * sit * 20, fy = -5 - L[2] * 15 + sit * 3;
        if (hy > fy - 4) hy = fy - 4;
        if (pass === 0) {
          c.strokeStyle = LINE; c.lineWidth = 20.5;
          c.beginPath(); c.moveTo(hx, hy); c.lineTo(fx, fy - 3); c.stroke();
          c.fillStyle = LINE;
          c.beginPath(); c.ellipse(fx + k * 1.5, fy, 13.4 + sit * 1.5, 9.4 + sit * 4, 0, 0, TAU); c.fill();
        } else {
          c.strokeStyle = cara; c.lineWidth = 16;
          c.beginPath(); c.moveTo(hx, hy); c.lineTo(fx, fy - 3); c.stroke();
          c.fillStyle = cara;
          c.beginPath(); c.ellipse(fx + k * 1.5, fy, 11.2 + sit * 1.5, 7.2 + sit * 4, 0, 0, TAU); c.fill();
          if (dim > .05) {
            c.strokeStyle = 'rgba(255,225,180,' + (.3 * dim) + ')'; c.lineWidth = 4;
            c.beginPath(); c.moveTo(hx - 3, hy + 4); c.lineTo(fx - 3, fy - 8); c.stroke();
          }
          if (sit > .4) {  // soft pink paw pads show when she sits
            c.globalAlpha *= (sit - .4) / .6;
            c.fillStyle = '#FFB6D9';
            c.beginPath(); c.ellipse(fx + k * 1.5, fy + 2.5, 5, 4.2, 0, 0, TAU); c.fill();
            for (var q = -1; q <= 1; q++) { c.beginPath(); c.arc(fx + k * 1.5 + q * 5.2, fy - 4 + abs(q) * 1.4, 2.1, 0, TAU); c.fill(); }
            c.globalAlpha = this.alpha;
          } else {
            c.strokeStyle = U.rgba(CARA_D, .7); c.lineWidth = 1.4;
            c.beginPath(); c.moveTo(fx + k * 1.5 - 3.5, fy + 3); c.lineTo(fx + k * 1.5 - 3.5, fy + 6.6);
            c.moveTo(fx + k * 1.5 + 3.5, fy + 3); c.lineTo(fx + k * 1.5 + 3.5, fy + 6.6); c.stroke();
          }
          if (k < 0) {
            // her dark turquoise anklet (the source of Brave Little Steps)
            var dxl = fx - hx, dyl = fy - 3 - hy, Ll = Math.sqrt(dxl * dxl + dyl * dyl) || 1;
            var bx = fx - dxl / Ll * 10, byy = fy - 3 - dyl / Ll * 10;
            c.save();
            c.translate(bx, byy); c.rotate(Math.atan2(dyl, dxl) + Math.PI / 2);
            c.fillStyle = TEAL; c.strokeStyle = '#124F4C'; c.lineWidth = 1.6;
            Art.panel(c, -10.2, -3.6, 20.4, 7.2, 3.2, TEAL, '#124F4C', 1.6);
            c.strokeStyle = 'rgba(160,240,230,.7)'; c.lineWidth = 1.3;
            c.beginPath(); c.moveTo(-6, -1); c.lineTo(-1, -1); c.stroke();
            c.restore();
          }
        }
      }
    }

    // ---- torso
    var ts = torsoSprite(false, this.outfit);
    c.drawImage(ts.c, -48, -112 + by, 96, 92);
    if (dim > .02) { c.globalAlpha = this.alpha * dim; var ts2 = torsoSprite(true, this.outfit); c.drawImage(ts2.c, -48, -112 + by, 96, 92); c.globalAlpha = this.alpha; }

    // ---- the heart diamond
    var glow = sp.glow.v + (G.bloomReady ? .35 + .2 * sin(this.t * 3.2) : 0);
    var dpulse = 1 + sin(this.t * 3) * .03 * (1 + glow * 2);
    if (glow > .02) {
      Art.putGlow(c, '#FFD0E8', 0, -88 + by, 22 + glow * 34, U.clamp(glow * .9, 0, 1), false);
      Art.putGlow(c, '#FFE9A8', 0, -88 + by, 12 + glow * 20, U.clamp(glow, 0, 1), true);
    }
    Art.diamond(c, 0, -88 + by, 11.2 * dpulse, { line: LINE, lw: 2 });
    if (glow > .25) {
      c.save(); c.translate(7, -96 + by); c.globalAlpha = this.alpha * U.clamp(glow, 0, 1);
      H.shape(c, 'spark', 4 + glow * 3 + sin(this.t * 6) * 1.2, '#FFFFFF', this.t * 1.3);
      c.restore();
    }

    // ---- head group
    c.save();
    c.translate(sp.hx.v, HEADY + by + sp.hy.v);
    c.translate(0, 46); c.rotate(sp.hr.v); c.translate(0, -46);
    var fxv = sp.fx.v, fyv = sp.fy.v;

    // ears (behind the head)
    var ears = [[-1, sp.eLA.v, sp.eLB.v], [1, sp.eRA.v, sp.eRB.v]];
    for (i = 0; i < 2; i++) {
      var g = earGeom(ears[i][0], ears[i][1], ears[i][2]);
      g.ax -= fxv * 2.5; g.cx -= fxv * 2; g.tx -= fxv * 1.5;
      var op = earOutline(g, ears[i][0], 1, 0, 1, 0);
      c.beginPath(); U.smoothTo(c, op, true, .9);
      c.fillStyle = earPat; c.fill();
      // pink inner-ear accent on the side nearest her face
      var ip = earOutline(g, ears[i][0], .3, .14, .66, -1.2);
      c.save(); c.clip();
      c.beginPath(); U.smoothTo(c, ip, true, .9);
      c.fillStyle = U.rgba(PINK, .78); c.fill();
      c.strokeStyle = U.rgba(PINK_L, .55); c.lineWidth = 2;
      c.beginPath(); c.moveTo(ip[2][0], ip[2][1]); c.lineTo(ip[6][0], ip[6][1]); c.stroke();
      if (dim > .05) {
        var eg = c.createLinearGradient(g.ax, g.ay, g.tx, g.ty);
        eg.addColorStop(.3, 'rgba(233,165,108,0)'); eg.addColorStop(1, 'rgba(233,165,108,' + (.34 * dim) + ')');
        c.fillStyle = eg; c.fillRect(-170, -140, 340, 300);
      }
      c.restore();
      c.beginPath(); U.smoothTo(c, op, true, .9);
      c.strokeStyle = LINE; c.lineWidth = 2.9; c.stroke();
      c.globalAlpha = this.alpha * .45; c.lineWidth = 1.2; c.translate(.8, .7); c.stroke(); c.translate(-.8, -.7);
      c.globalAlpha = this.alpha;
    }

    // head
    var hs = headSprite(false);
    c.drawImage(hs.c, -66, -62, 132, 124);
    if (dim > .02) { c.globalAlpha = this.alpha * dim; var hs2 = headSprite(true); c.drawImage(hs2.c, -66, -62, 132, 124); c.globalAlpha = this.alpha; }

    // ---- face
    var px = fxv * 5, py = fyv * 4;
    // blush
    var bl = (.3 + .4 * dim) * (.6 + .4 * U.clamp(sp.smile.v, 0, 1));
    Art.putGlow(c, '#FF8FB8', -35 + px * .8, 17 + py, 13, bl, false);
    Art.putGlow(c, '#FF8FB8', 35 + px * .8, 15 + py, 13, bl, false);
    // eye-patch rings (the "glasses" shapes around her eyes)
    var ps = patchSprite();
    c.drawImage(ps.c, -52 + px, -33 + py, 104, 52);
    this.drawEye(c, -22 + px + sp.lx.v * 1.2, -6 + py, -1);
    this.drawEye(c, 22 + px + sp.lx.v * 1.2, -8 + py, 1);
    // nose
    var nx = fxv * 7.5 + sin(this.t * 34) * sp.nose.v * 1.6, ny = 13.5 + fyv * 5 - abs(sp.nose.v) * .8;
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(nx - 5, ny - 2.2); c.quadraticCurveTo(nx, ny - 5, nx + 5, ny - 2.2);
    c.quadraticCurveTo(nx + 5.4, ny + 2.4, nx, ny + 4.4); c.quadraticCurveTo(nx - 5.4, ny + 2.4, nx - 5, ny - 2.2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,' + (.35 + .4 * dim) + ')';
    c.beginPath(); c.ellipse(nx - 1.6, ny - 1.6, 1.8, 1.1, -.4, 0, TAU); c.fill();
    // mouth
    this.drawMouth(c, fxv * 7 + 1, 27 + fyv * 5);
    c.restore(); // head group (bow & hat drawn in the same space below)

    c.save();
    c.translate(sp.hx.v, HEADY + by + sp.hy.v);
    c.translate(0, 46); c.rotate(sp.hr.v); c.translate(0, -46);
    // bow band on top of her head
    var bs = bowSprite();
    if (this.bowGlow > .02) Art.putGlow(c, '#FFE9A8', -fxv * 2, -50, 30 + this.bowGlow * 14, this.bowGlow, true);
    c.save(); c.translate(-fxv * 2, -50); c.rotate(sp.bow.v * .5); c.scale(1 + abs(sp.bow.v) * .12, 1 - abs(sp.bow.v) * .1);
    c.drawImage(bs.c, -38, -17, 76, 34);
    c.restore();
    if (this.hat) this.hat(c, -fxv * 2, -52, this);
    c.restore();

    // ---- arms (in front)
    var arms = [armGeom(-1, sp.alS.v, sp.alE.v, by), armGeom(1, sp.arS.v, sp.arE.v, by)];
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < 2; i++) {
        var a = arms[i];
        if (pass === 0) {
          c.strokeStyle = LINE; c.lineWidth = 19.2;
          c.beginPath(); c.moveTo(a.sx, a.sy); c.lineTo(a.ex, a.ey); c.lineTo(a.hx, a.hy); c.stroke();
          c.fillStyle = LINE; c.beginPath(); c.arc(a.hx, a.hy, 11.6, 0, TAU); c.fill();
        } else {
          c.strokeStyle = cara; c.lineWidth = 14.6;
          c.beginPath(); c.moveTo(a.sx, a.sy); c.lineTo(a.ex, a.ey); c.lineTo(a.hx, a.hy); c.stroke();
          c.fillStyle = cara; c.beginPath(); c.arc(a.hx, a.hy, 9.4, 0, TAU); c.fill();
          if (dim > .05) {
            c.strokeStyle = 'rgba(255,225,180,' + (.32 * dim) + ')'; c.lineWidth = 3.6;
            c.beginPath(); c.moveTo(a.sx - 2.5, a.sy + 2); c.lineTo(a.ex - 2.5, a.ey); c.lineTo(a.hx - 2.5, a.hy - 2); c.stroke();
          }
        }
      }
    }
    c.restore();
  };

  HP.drawEye = function (c, ex, ey, side) {
    var sp = this.sp, R = 11.6 * (1 + sp.wide.v), dim = this.dim;
    var blink = sp.blink.v, happy = sp.happy.v;
    var lx = (sp.lx.v - side * sp.cross.v) * 2.6, ly = sp.ly.v * 2.4 + sp.cross.v * 1.4;
    var browY = ey - R - 8.5 - sp.brow.v * 4.5, tilt = sp.browT.v;
    c.save();
    c.lineCap = 'round';
    if (happy > .5) {
      // happy closed eyes
      c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(ex, ey + 4, 9.5, 1.14 * Math.PI, 1.86 * Math.PI); c.stroke();
      this.lashes(c, ex + side * 9, ey - .5, side, .9);
    } else if (blink > .82) {
      c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(ex, ey - 3, 9.5, .14 * Math.PI, .86 * Math.PI); c.stroke();
      this.lashes(c, ex + side * 9.2, ey + 1.5, side, .9);
    } else {
      var lid = ey - R + 2 * R * blink * .95;
      c.save();
      c.beginPath(); c.rect(ex - R - 3, lid, R * 2 + 6, R * 2 + 6); c.clip();
      var g = c.createRadialGradient(ex - 2, ey - 3, 1, ex, ey, R);
      g.addColorStop(0, '#9B6CF0'); g.addColorStop(.62, '#7B4BDC'); g.addColorStop(1, '#5630B0');
      c.fillStyle = g;
      c.beginPath(); c.arc(ex, ey, R, 0, TAU); c.fill();
      c.strokeStyle = '#3F2291'; c.lineWidth = 1.7; c.stroke();
      // pupil
      c.fillStyle = '#17101F';
      c.beginPath(); c.arc(ex + lx, ey + ly, R * .5, 0, TAU); c.fill();
      // a rainbow reflected in her eyes during the Heart Bloom
      if (sp.rain.v > .03) {
        c.save(); c.beginPath(); c.arc(ex, ey, R - 1, 0, TAU); c.clip();
        Art.rainbow(c, ex, ey + R * 1.5, R * 1.5, R * .9, Math.PI * 1.1, Math.PI * 1.9, U.clamp(sp.rain.v, 0, 1) * .95);
        c.restore();
      }
      // sparkle highlights
      c.fillStyle = 'rgba(255,255,255,' + (.75 + .25 * dim) + ')';
      c.beginPath(); c.arc(ex - R * .34 + lx * .3, ey - R * .38 + ly * .3, R * .27, 0, TAU); c.fill();
      c.beginPath(); c.arc(ex + R * .34 + lx * .3, ey + R * .36 + ly * .3, R * .13, 0, TAU); c.fill();
      c.restore();
      if (blink > .08) {
        c.strokeStyle = INK; c.lineWidth = 2.6;
        var hw = Math.sqrt(Math.max(0, R * R - (lid - ey) * (lid - ey)));
        c.beginPath(); c.moveTo(ex - hw, lid); c.lineTo(ex + hw, lid); c.stroke();
      }
      this.lashes(c, ex + side * R * .78, ey - R * .62 + blink * R, side, 1);
    }
    // eyebrow
    c.strokeStyle = INK; c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(ex - side * 9, browY + 2.6 - tilt * 3.4);
    c.quadraticCurveTo(ex, browY - 4.4, ex + side * 10, browY + 1.6 + tilt * 2.4);
    c.stroke();
    c.restore();
  };
  HP.lashes = function (c, x, y, side, k) {
    c.strokeStyle = INK; c.lineWidth = 1.9; c.lineCap = 'round';
    var angs = [-.1, -.55, -1.0];
    for (var i = 0; i < 3; i++) {
      var a = angs[i], len = (5.4 - i * .5) * k;
      c.beginPath();
      c.moveTo(x, y - i * 1.2);
      c.quadraticCurveTo(x + side * cos(a) * len * .6, y - i * 1.2 + sin(a) * len * .4, x + side * cos(a) * len, y - i * 1.2 + sin(a) * len);
      c.stroke();
    }
  };
  HP.drawMouth = function (c, mx, my) {
    var sp = this.sp, sm = sp.smile.v, op = Math.max(0, sp.open.v), mw = sp.mw.v;
    var wL = 17.5 * mw, wR = 18.5 * mw;
    var yL = my - 2.5 * sm + 1.5, yR = my - 4.5 * sm + 1.5;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (op > .06) {
      var depth = 9 * sm + 17 * op;
      c.beginPath();
      c.moveTo(mx - wL, yL);
      c.quadraticCurveTo(mx, my + 2.5 * sm + 1, mx + wR, yR);
      c.quadraticCurveTo(mx + wR * .5, my + depth * 1.25, mx, my + depth);
      c.quadraticCurveTo(mx - wL * .5, my + depth * 1.25, mx - wL, yL);
      c.closePath();
      c.fillStyle = '#A8324F'; c.fill();
      c.save(); c.clip();
      c.fillStyle = '#FF8DA8';
      c.beginPath(); c.ellipse(mx + 1, my + depth + 1, wL * .62, depth * .5, 0, 0, TAU); c.fill();
      c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2.6; c.stroke();
    } else {
      c.strokeStyle = LINE; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(mx - wL, yL);
      c.quadraticCurveTo(mx + 1, my + 13 * sm, mx + wR, yR);
      c.stroke();
      c.globalAlpha *= .45; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(mx - wL + 1, yL + 1.4); c.quadraticCurveTo(mx + 1, my + 13 * sm + 1.6, mx + wR - 1, yR + 1.2); c.stroke();
    }
    c.restore();
  };

  // speech bubble anchor (above her head)
  HP.topY = function () { return (this.pt.top ? this.pt.top[1] : this.y - 200 * this.s) - 14 * this.s; };

  // ------------------------------------------------------------ action library
  function seg(u, a, b) { return U.clamp((u - a) / (b - a), 0, 1); }
  function once(a, key, cond) { if (cond && !a.f[key]) { a.f[key] = 1; return true; } return false; }
  var E = U.ease;

  var ACT = {
    wave: {
      dur: 1.7, fn: function (h, u, t) {
        var k = E.bump(seg(u, 0, 1)) > .15 ? 1 : 0, w = sin(t * 13);
        h.T('arS', 2.45 * Math.min(1, seg(u, 0, .16) * 1) * (u > .85 ? 1 - seg(u, .85, 1) : 1) + .2);
        h.T('arE', -.35 + w * .5 * k);
        h.T('hr', .09 * k); h.T('smile', 1); h.T('brow', .4);
        h.T('rot', -.03 * k);
        if (u > .3 && u < .7) h.T('happy', 1);
      }
    },
    waveL: {
      dur: 1.7, fn: function (h, u, t) {
        var k = u > .08 && u < .88 ? 1 : 0, w = sin(t * 13);
        h.T('alS', k ? 2.45 : .2); h.T('alE', -.35 + w * .5 * k);
        h.T('hr', -.09 * k); h.T('smile', 1); h.T('brow', .4);
      }
    },
    hop: {
      dur: .55, fn: function (h, u) {
        if (u < .22) { h.T('sq', .16); h.T('by', 4); h.jy = 0; }
        else if (u < .8) { var v = seg(u, .22, .8); h.jy = 26 * 4 * v * (1 - v); h.T('sq', -.1); h.T('alS', 1.1); h.T('arS', 1.1); h.T('llL', .3); h.T('lrL', .3); }
        else { h.jy = 0; h.T('sq', .15 * (1 - seg(u, .8, 1))); }
        h.T('smile', 1);
      }
    },
    jump: {
      dur: .95, fn: function (h, u, t, a) {
        var hgt = a.o.h || 70;
        if (u < .2) { h.T('sq', .24); h.T('by', 6); h.T('alS', -.2); h.T('arS', -.2); h.jy = 0; }
        else if (u < .8) {
          var v = seg(u, .2, .8); h.jy = hgt * 4 * v * (1 - v);
          h.T('sq', -.14); h.T('alS', 2.5); h.T('arS', 2.5); h.T('alE', -.1); h.T('arE', -.1); h.T('llL', .45); h.T('lrL', .45);
          h.T('open', .5); h.T('happy', v > .3 && v < .8 ? 1 : 0);
        } else {
          h.jy = 0; h.T('sq', .22 * (1 - seg(u, .8, 1)));
          if (once(a, 'land', true) && H.A) H.A.sfx('step', { vol: .5 });
        }
        h.T('smile', 1);
      }
    },
    cheer: {
      dur: 1.5, fn: function (h, u, t, a) {
        var v = (u * 2) % 1;
        h.jy = u < .96 ? 30 * 4 * v * (1 - v) : 0;
        h.T('sq', v < .15 || v > .85 ? .12 : -.08);
        h.T('alS', 2.6 + sin(t * 16) * .18); h.T('arS', 2.6 - sin(t * 16) * .18); h.T('alE', -.2); h.T('arE', -.2);
        h.T('happy', 1); h.T('open', .65); h.T('smile', 1);
      }
    },
    clap: {
      dur: 1.3, fn: function (h, u, t, a) {
        var ph = sin(u * Math.PI * 6), gap = 3 + 11 * Math.max(0, ph);
        if (u < .92) { h.reach('L', -gap, -86); h.reach('R', gap, -86); }
        h.T('happy', 1); h.T('smile', 1); h.T('open', .3); h.T('by', -abs(ph) * 1.5);
        var n = Math.floor(u * 3 + .25);
        if (once(a, 'c' + n, ph < -.2 && u < .92)) {
          if (H.A) H.A.sfx('clap');
          H.P.burst('spark', h.pt.diamond[0], h.pt.diamond[1] + 2 * h.s, 4, { s0: 30, s1: 80, z0: 2, z1: 4, l0: .3, l1: .6, colors: ['#FFE9A8', '#FFB6D9'] });
        }
      }
    },
    spin: {
      dur: .95, fn: function (h, u) {
        var e = E.io2(u);
        h.spin = e * TAU * 2;
        if (u >= 1) h.spin = 0;
        h.jy = 14 * E.bump(u);
        h.T('alS', 1.45); h.T('arS', 1.45); h.T('alE', 0); h.T('arE', 0);
        h.T('eLA', .5); h.T('eRA', .5); h.T('eLB', -.5); h.T('eRB', -.5);
        h.T('happy', u > .2 && u < .9 ? 1 : 0); h.T('open', .5); h.T('smile', 1);
      }
    },
    dance: {
      dur: 3.4, fn: function (h, u, t, a) {
        var k = u < .94 ? 1 : 0, b = t * 6.2;
        h.T('rot', sin(b) * .15 * k); h.T('by', -abs(sin(b)) * 5 * k); h.T('hx', sin(b) * 3 * k);
        h.T('alS', .2 + (1.3 + sin(b) * 1.0) * k); h.T('arS', .2 + (1.3 - sin(b) * 1.0) * k);
        h.T('alE', -.5 * k); h.T('arE', -.5 * k);
        h.T('llL', Math.max(0, sin(b)) * .5 * k); h.T('lrL', Math.max(0, -sin(b)) * .5 * k);
        h.T('hr', -sin(b) * .12 * k); h.T('smile', 1); h.T('happy', sin(b * .5) > .3 ? 1 : 0);
        h.T('open', .2 * k); h.T('tail', sin(b * 2) * .8);
      }
    },
    earDance: { // the silly dance when both ears are tapped in turn
      dur: 2.4, fn: function (h, u, t) {
        var k = u < .93 ? 1 : 0, b = t * 9;
        h.T('eLA', .4 + Math.max(0, sin(b)) * 1.0 * k); h.T('eLB', -2.05 + Math.max(0, sin(b)) * 1.3 * k);
        h.T('eRA', .46 + Math.max(0, -sin(b)) * 1.0 * k); h.T('eRB', -2.05 + Math.max(0, -sin(b)) * 1.3 * k);
        h.T('rot', sin(b) * .1 * k); h.T('by', -abs(sin(b)) * 4 * k);
        h.reach('L', -34 - 6 * k, -70 - 8 * k); h.reach('R', 34 + 6 * k, -70 - 8 * k);
        h.T('hr', sin(b) * .16 * k); h.T('happy', 1); h.T('smile', 1); h.T('open', .35 * k);
        h.T('llL', Math.max(0, sin(b)) * .4 * k); h.T('lrL', Math.max(0, -sin(b)) * .4 * k);
      }
    },
    laugh: {
      dur: 1.4, fn: function (h, u, t) {
        var k = u < .9 ? 1 : 0;
        h.T('happy', 1); h.T('smile', 1); h.T('open', (.45 + .3 * abs(sin(t * 15))) * k);
        h.T('by', sin(t * 28) * 2 * k); h.T('hr', sin(t * 7) * .06 * k - .04 * k); h.T('hy', -2 * k);
        if (k) { h.reach('L', -15, -62); h.reach('R', 15, -62); }
        h.T('tail', sin(t * 20) * .9);
      }
    },
    giggle: { // a butterfly on her nose
      dur: 1.8, fn: function (h, u, t) {
        var k = u < .9 ? 1 : 0;
        h.T('cross', (u < .45 ? 1 : 0)); h.T('wide', u < .45 ? .15 : 0);
        h.T('happy', u > .45 ? 1 : 0); h.T('open', u > .45 ? (.4 + .3 * abs(sin(t * 15))) * k : .12);
        h.T('by', u > .45 ? sin(t * 28) * 1.8 * k : 0); h.T('smile', 1); h.T('nose', u < .45 ? .6 : 0);
      }
    },
    sneeze: {
      dur: 1.45, fn: function (h, u, t, a) {
        if (u < .5) {
          var v = seg(u, 0, .5);
          h.T('hy', -6 * v); h.T('hr', -.1 * v); h.T('blink', v > .5 ? .7 : .2); h.T('brow', 1); h.T('browT', .6);
          h.T('open', .25 + .2 * v); h.T('mw', .55); h.T('smile', .1); h.T('nose', sin(t * 40) * 1.2);
          h.T('alS', .5 + v * .5); h.T('arS', .5 + v * .5); h.T('sq', -.05 * v);
        } else if (u < .68) {
          h.T('hy', 9); h.T('hr', .06); h.T('sq', .16); h.T('blink', 1); h.T('open', .1); h.T('mw', .6); h.T('by', 4);
          if (once(a, 'achoo', true)) {
            if (H.A) H.A.sfx('sneeze');
            var n = h.pt.nose;
            if (a.o.onSneeze) a.o.onSneeze(n[0], n[1]);
            else H.P.burst('spark', n[0], n[1] + 4, 16, { a0: .15 * Math.PI, a1: .85 * Math.PI, s0: 60, s1: 190, z0: 2.5, z1: 6, colors: U.rainbow, g: 40, l0: .6, l1: 1.3 });
          }
        } else {
          h.T('wide', .2 * (1 - seg(u, .68, 1))); h.T('smile', 1); h.T('brow', .6);
        }
      }
    },
    stretch: {
      dur: 2.1, fn: function (h, u, t) {
        var k = E.bump(seg(u, 0, 1)) > .3 ? 1 : 0;
        h.T('alS', .2 + 2.75 * k); h.T('arS', .2 + 2.6 * k); h.T('alE', -.15); h.T('arE', -.15);
        h.T('sq', -.09 * k); h.T('by', -3 * k); h.T('blink', k); h.T('open', .4 * k); h.T('mw', .55 + .45 * (1 - k));
        h.T('hr', .06 * k); h.T('eLB', -2.05 - .2 * k); h.T('eRB', -2.05 - .2 * k);
      }
    },
    amazed: {
      dur: 1.7, fn: function (h, u, t) {
        var k = u < .88 ? 1 : 0;
        h.T('wide', .3 * k); h.T('brow', 1.3 * k); h.T('open', .55 * k); h.T('mw', k ? .45 : 1); h.T('smile', k ? .5 : .8);
        if (k) { h.reach('L', -37, -122); h.reach('R', 37, -122); }
        h.T('eLA', .4 + .6 * k); h.T('eRA', .46 + .6 * k); h.T('eLB', -2.05 + .6 * k); h.T('eRB', -2.05 + .6 * k);
        h.jy = u < .25 ? 10 * E.bump(u / .25) : 0;
        h.T('sq', u < .08 ? .1 : 0);
      }
    },
    think: {
      dur: 1.9, fn: function (h, u, t) {
        var k = u < .88 ? 1 : 0;
        if (k) h.reach('R', 17, -112);
        h.T('hr', .14 * k); h.T('lx', -.6 * k); h.T('ly', -.7 * k); h.T('brow', .7 * k); h.T('browT', -.3 * k);
        h.T('smile', k ? .25 : .8); h.T('mw', k ? .6 : 1); h.T('eLA', .4 + .5 * k); h.T('eLB', -2.05 + .5 * k);
        h.T('fx', -.3 * k); h.T('fy', -.3 * k);
      }
    },
    breathe: { // "take a breath" before being brave
      dur: 1.6, fn: function (h, u, t) {
        if (u < .5) { var v = E.out2(seg(u, 0, .5)); h.T('sq', -.08 * v); h.T('by', -3.5 * v); h.T('blink', 1); h.T('alS', .2 + .25 * v); h.T('arS', .2 + .25 * v); h.T('smile', .3); h.T('mw', .6); h.T('brow', .5); }
        else { var w = seg(u, .5, 1); h.T('sq', .05 * (1 - w)); h.T('by', 2 * (1 - w)); h.T('smile', .9); h.T('brow', -.2); h.T('open', w < .4 ? .25 : 0); h.T('mw', w < .4 ? .5 : 1); }
      }
    },
    heart: { // paws over the heart diamond
      dur: 2.4, fn: function (h, u, t) {
        var k = u < .9 ? 1 : 0;
        if (k) { h.reach('L', -8, -86); h.reach('R', 8, -86); }
        h.T('blink', u < .72 ? 1 : 0); h.T('hy', 2.5 * k); h.T('smile', .9); h.T('glow', u < .95 ? .5 + u : 0);
        h.T('sq', -.03 * sin(u * Math.PI));
        h.T('eLB', -2.2); h.T('eRB', -2.2);
      }
    },
    point: {
      dur: 1.6, fn: function (h, u, t, a) {
        var k = u > .06 && u < .88 ? 1 : 0, o = a.o;
        if (k && o.x !== undefined) {
          var side = o.x < h.x ? 'L' : 'R', sg = side === 'L' ? -1 : 1;
          var sx = h.x + sg * SHX * h.s, sy = h.y + SHY * h.s;
          var dx = o.x - sx, dy = o.y - sy, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var bob = sin(t * 9) * 2.5;
          h.reach(side, sg * SHX + dx / d * (44 + bob), SHY + dy / d * (44 + bob));
          h.lookAt(o.x, o.y);
        }
        h.T('brow', .6 * k); h.T('smile', 1); h.T('open', k ? .2 : 0);
      }
    },
    listen: { // the Listening Ears lift like antennas
      dur: 2.4, fn: function (h, u, t) {
        var k = u < .9 ? 1 : 0;
        h.T('eLA', .4 + 1.0 * k + sin(t * 7) * .06 * k); h.T('eLB', -2.05 + 1.85 * k);
        h.T('eRA', .46 + 1.0 * k - sin(t * 7) * .06 * k); h.T('eRB', -2.05 + 1.85 * k);
        h.T('lx', sin(t * 2.6) * .8 * k); h.T('brow', .9 * k); h.T('wide', .12 * k); h.T('smile', .5); h.T('mw', k ? .7 : 1);
        h.T('hr', sin(t * 2.6) * .06 * k);
      }
    },
    curious: {
      dur: 1.3, fn: function (h, u, t) {
        var k = u < .85 ? 1 : 0;
        h.T('hr', .2 * k); h.T('eLA', .4 + .7 * k); h.T('eLB', -2.05 + 1 * k); h.T('wide', .16 * k); h.T('brow', .8 * k);
        h.T('open', .22 * k); h.T('mw', k ? .45 : 1);
      }
    },
    unsure: { // "I'm a little bit scared"
      dur: 1.8, fn: function (h, u, t) {
        var k = u < .9 ? 1 : 0;
        h.T('eLA', .4 - .35 * k); h.T('eRA', .46 - .35 * k); h.T('eLB', -2.05 - .25 * k); h.T('eRB', -2.05 - .25 * k);
        h.T('browT', 1 * k); h.T('brow', .5 * k); h.T('smile', k ? -.25 : .8); h.T('mw', k ? .6 : 1);
        if (k) { h.reach('L', -7, -72); h.reach('R', 7, -72); }
        h.T('sq', .05 * k); h.T('by', 2 * k); h.T('ly', .4 * k); h.T('hy', 2 * k);
      }
    },
    nod: { dur: .9, fn: function (h, u, t) { h.T('hy', sin(u * Math.PI * 4) * 4 * (1 - u)); h.T('smile', 1); h.T('fy', sin(u * Math.PI * 4) * .4); } },
    hug: {
      dur: 2, fn: function (h, u, t, a) {
        var k = u < .9 ? 1 : 0, sq = seg(u, .2, .45);
        if (k) { h.reach('L', -20 + 14 * sq, -80); h.reach('R', 20 - 14 * sq, -80); }
        h.T('happy', k); h.T('smile', 1); h.T('hr', .1 * k); h.T('by', 2 * k); h.T('sq', .03 * sq * k);
        if (once(a, 'hearts', u > .4)) {
          if (H.A) H.A.sfx('hug');
          H.P.burst('heart', h.pt.diamond[0], h.pt.diamond[1] - 10 * h.s, 6, { a0: -Math.PI, a1: 0, s0: 20, s1: 70, g: -30, z0: 4, z1: 7, colors: ['#F04BAE', '#FFB6D9', '#FF8FB8'], l0: .9, l1: 1.5 });
        }
      }
    },
    yawn: {
      dur: 2.2, fn: function (h, u, t) {
        var k = E.bump(u) > .35 ? 1 : 0;
        h.T('open', .9 * k); h.T('mw', k ? .5 : 1); h.T('blink', k); h.T('brow', .8 * k); h.T('hy', -3 * k);
        h.reach('R', 14 + 0 * k, k ? -116 : -60); h.T('sq', -.05 * k);
      }
    },
    // tiny idle fidgets
    earTwitch: { dur: .5, start: function (h) { var s = U.chance(.5) ? 'eLA' : 'eRA'; h.kick(s, 7); h.kick(s === 'eLA' ? 'eLB' : 'eRB', 9); }, fn: function () { } },
    noseTwitch: { dur: .6, fn: function (h, u, t) { h.T('nose', u < .7 ? 1 : 0); } },
    tilt: { dur: 1.6, start: function (h, a) { a.dir = U.chance(.5) ? 1 : -1; a.lx = U.rand(-1, 1); a.ly = U.rand(-.6, .3); }, fn: function (h, u, t, a) { var k = u < .8 ? 1 : 0; h.T('hr', .12 * a.dir * k); h.T('lx', a.lx * k); h.T('ly', a.ly * k); h.T('fx', a.lx * .4 * k); } },
    sway: { dur: 2, fn: function (h, u, t) { var k = E.bump(u); h.T('rot', sin(t * 4) * .05 * k); h.T('alS', .2 + sin(t * 4) * .2 * k); h.T('arS', .2 - sin(t * 4) * .2 * k); h.T('tail', sin(t * 8) * .8); } },
    wiggleEarL: { dur: .7, start: function (h) { h.kick('eLA', 9); h.kick('eLB', 14); }, fn: function (h, u, t) { h.T('eLA', .4 + sin(t * 26) * .22 * (1 - u)); h.T('hr', -.07 * (1 - u)); h.T('smile', 1); } },
    wiggleEarR: { dur: .7, start: function (h) { h.kick('eRA', 9); h.kick('eRB', 14); }, fn: function (h, u, t) { h.T('eRA', .46 + sin(t * 26) * .22 * (1 - u)); h.T('hr', .07 * (1 - u)); h.T('smile', 1); } },
    bowBounce: { dur: .6, start: function (h) { h.kick('bow', 9); h.bowGlow = Math.max(h.bowGlow, .6); }, fn: function (h, u) { h.T('ly', -.8 * (1 - u)); h.T('brow', .6 * (1 - u)); } },
    // waking up for the very first time (opening)
    wake: {
      dur: 3.4, fn: function (h, u, t, a) {
        // blink … nose wiggle … one ear lifts … looks around … notices the child
        var b = (u > .05 && u < .1) || (u > .16 && u < .2);
        h.T('blink', b ? 1 : 0);
        h.T('nose', u > .24 && u < .42 ? 1 : 0);
        var ear = seg(u, .4, .5) * (1 - seg(u, .72, .82));
        h.T('eLA', .4 + ear * .9); h.T('eLB', -2.05 + ear * 1.3);
        var look = u > .5 && u < .8 ? sin((u - .5) / .3 * TAU) : 0;
        h.T('lx', look); h.T('fx', look * .6); h.T('hr', look * .08);
        h.T('wide', u > .5 && u < .86 ? .18 : 0); h.T('brow', u > .5 ? .8 : 0);
        h.T('smile', u > .84 ? 1 : .5); h.T('mw', u > .5 && u < .84 ? .5 : 1); h.T('open', u > .5 && u < .8 ? .2 : 0);
        h.T('alS', .42 - seg(u, .3, .6) * .2); h.T('arS', .62 - seg(u, .3, .6) * .4); h.T('arE', -1.5 + seg(u, .3, .6) * 1.25);
      }
    }
  };
  Hannah.ACT = ACT;

  // a still portrait for icons, the map marker and the Wonder Book
  Hannah.portrait = function (size, dim) {
    return Art.get('hn-portrait-' + size + '-' + (dim === undefined ? 1 : dim), size, size, function (c) {
      var h = new Hannah();
      h.frozen = true; h.dim = dim === undefined ? 1 : dim; h.shadow = false;
      h.update(.016); h.snap(); h.frozen = true;
      h.s = size / 236; h.x = size / 2 + 2 * h.s; h.y = size * .97;
      h.joints();
      h.draw(c);
    });
  };

  H.Hannah = Hannah;
})();
