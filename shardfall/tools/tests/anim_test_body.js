'use strict';
/** Clips and run-time animation: closed loops, no sliding feet, hands on the grips, joint limits, no NaN, no garbage, fast enough. */
var path = require('path'), K = require('./anim_kit'), V = require('./anim_view'), Anim = require('../../minigame/js/anim');
var DEG = Math.PI / 180, N = Anim.NAMES, J = {};
N.forEach(function (n, i) { J[n] = i; });

function v3(m, j, p) { var o = j * 12; return [m[o] * p[0] + m[o + 1] * p[1] + m[o + 2] * p[2] + m[o + 3], m[o + 4] * p[0] + m[o + 5] * p[1] + m[o + 6] * p[2] + m[o + 7], m[o + 8] * p[0] + m[o + 9] * p[1] + m[o + 10] * p[2] + m[o + 11]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function wpn(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
function angle(a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b))))); }

/** what a person with this pose would feel: list of violated limits */
function limits(A, pos) {
  var bad = [], m = A.bones, p = [], j;
  for (j = 0; j < 21; j++) p.push(v3(m, j, pos[j]));
  [['L', 'thighL', 'shinL', 'footL', 'toeL'], ['R', 'thighR', 'shinR', 'footR', 'toeR']].forEach(function (s) {
    var a = p[J[s[1]]], b = p[J[s[2]]], c = p[J[s[3]]], flex = angle(sub(b, a), sub(c, b)) / DEG;
    if (flex > 158) bad.push('knee ' + s[0] + ' bent ' + flex.toFixed(0));
    // the knee must point the way the shin bone is allowed to turn: hinge axis = left of the thigh
    var th = m, o = J[s[1]] * 12, left = [-th[o], -th[o + 4], -th[o + 8]], t = sub(b, a), u = sub(c, b), n = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    if (flex > 6 && dot(n, left) < 0) bad.push('knee ' + s[0] + ' inverted ' + flex.toFixed(0));
    if (b[1] < Math.min(c[1], A.y) - 0.2) bad.push('knee below the foot');
    // foot against shin
    var f = sub(p[J[s[4]]], c), a1 = 90 - angle(sub(b, c), f) / DEG;                 // bind: about 60 down
    if (a1 < -80 || a1 > 24) bad.push('ankle ' + s[0] + ' ' + a1.toFixed(0));
  });
  [['L', 'armL', 'foreL', 'handL'], ['R', 'armR', 'foreR', 'handR']].forEach(function (s) {
    var a = p[J[s[1]]], b = p[J[s[2]]], c = p[J[s[3]]], flex = angle(sub(b, a), sub(c, b)) / DEG;
    if (flex > 158) bad.push('elbow ' + s[0] + ' bent ' + flex.toFixed(0));
  });
  // head against chest
  var h = J.head * 12, c = J.chest * 12, fh = [-m[h + 2], -m[h + 6], -m[h + 10]], fc = [-m[c + 2], -m[c + 6], -m[c + 10]], uc = [m[c + 1], m[c + 5], m[c + 9]], rc = [m[c], m[c + 4], m[c + 8]];
  var yaw = Math.atan2(-dot(fh, rc), dot(fh, fc)) / DEG, pit = Math.asin(Math.max(-1, Math.min(1, dot(fh, uc)))) / DEG;
  if (Math.abs(pit) < 70 && Math.abs(yaw) > 84) bad.push('head turned ' + yaw.toFixed(0));
  if (Math.abs(pit) > 68) bad.push('head nods ' + pit.toFixed(0));
  var q = J.hips * 12, fp = [-m[q + 2], 0, -m[q + 10]], g = [fc[0], 0, fc[2]];
  if (len(g) > 0.35 && len(fp) > 0.35 && angle(fp, g) > 66 * DEG) bad.push('back twisted ' + (angle(fp, g) / DEG).toFixed(0));
  return bad;
}

module.exports = function (T) {
  var C = K.loadClips(path.join(__dirname, '../../minigame/sub/core/clips.bin')), lib = Anim.library(C), skel = { names: C.joints, pos: C.pos };
  var GRIP = { R: [0, 0, 0], L: [0, 0.066, -0.335], mag: [0, 0.066, -0.232], sight: [0, 0.198, -0.06], muzzle: [0, 0.08, -0.64] };
  var PAL = [0, 1].map(function (s) { var a = new Anim(lib, skel), q = new Float64Array(3), h = a.rest.hand[s]; Anim.rot(q, 0, h, 0, Anim.PALM[0], 0, Anim.PALM[1]); return [C.pos[J[s ? 'handR' : 'handL']][0] + q[0], C.pos[J[s ? 'handR' : 'handL']][1] + q[1], C.pos[J[s ? 'handR' : 'handL']][2] + q[2]]; });
  function palm(A, s) { return v3(A.bones, J[s ? 'handR' : 'handL'], PAL[s]); }

  T.test('clips: joints in contract order, quaternions normalised, loops close', function () {
    T.ok(C.joints.join(' ') === N.join(' '), 'joint names');
    var worst = 0, worstName = '', wh = 0, whName = '', qn = 0, most = 0, step = 0, hips = 0, k, f, j, i;
    function bump(c, nj, j, f) {
      var q = [-2, -1, 0, 1, 2].map(function (d) { var o = (((f + d + c.n) % c.n) * nj + j) * 4; return [c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]]; }), e = 0, d = 0, m = 0, i;
      q.forEach(function (x) { var s = x[0] * q[2][0] + x[1] * q[2][1] + x[2] * q[2][2] + x[3] * q[2][3] < 0 ? -1 : 1; for (i = 0; i < 4; i++) x[i] *= s; });
      for (i = 0; i < 4; i++) { e = (4 * (q[1][i] + q[3][i]) - q[0][i] - q[4][i]) / 6; m += e * e; d += e * q[2][i]; }
      return 2 * Math.acos(Math.min(1, d / Math.sqrt(m) / 32767)) / DEG;
    }
    for (k in C.clips) {
      var c = C.clips[k], nj = C.joints.length;
      T.ok(c.q.length === c.n * nj * 4 && c.h.length === c.n * 3, k + ' stream length');
      for (i = 0; i < c.q.length; i += 4) { var l = Math.sqrt(c.q[i] * c.q[i] + c.q[i + 1] * c.q[i + 1] + c.q[i + 2] * c.q[i + 2] + c.q[i + 3] * c.q[i + 3]) / 32767; qn = Math.max(qn, Math.abs(l - 1)); }
      if (!c.loop) continue;
      // The seam (between the last sample and the first) must be as smooth as the rest: a sample is compared with a cubic through its four
      // neighbours. Trunk, head and arms: 1 degree. Legs: every gait loop starts at the landing of a foot, there knees, feet and toes change
      // speed at once, so up to 4 degrees or as much as at the sharpest place inside, on either leg.
      for (j = 0; j < nj; j++) {
        var leg = j >= J.thighL && j <= J.toeR, twin = leg ? (j < J.thighR ? j + 4 : j - 4) : j, seam = Math.max(bump(c, nj, j, 0), bump(c, nj, j, c.n - 1)), inner = leg ? 4 : 1;
        if (leg) for (f = 1; f < c.n - 1; f++) inner = Math.max(inner, bump(c, nj, j, f), bump(c, nj, twin, f));
        if (seam > inner && seam > worst) { worst = seam; worstName = k + ' ' + N[j]; }
        if (leg) step = Math.max(step, seam); else most = Math.max(most, seam);
      }
      for (i = 0; i < 3; i++) for (f = 0, seam = 0, inner = 0; f < c.n; f++) {
        var h = function (d) { return c.h[((f + d + c.n) % c.n) * 3 + i]; }, d = Math.abs((4 * (h(-1) + h(1)) - h(-2) - h(2)) / 6 - h(0)) * 1000;
        if (f < 1 || f > c.n - 2) seam = Math.max(seam, d); else inner = Math.max(inner, d);
        if (f === c.n - 1) hips = Math.max(hips, seam);
        if (f === c.n - 1 && seam > Math.max(2, inner) && seam > wh) { wh = seam; whName = k; }
      }
    }
    T.less(qn, 1e-3, 'length of the quaternions'); T.less(worst, 0, 'seam of ' + worstName + ' (degrees)'); T.less(wh, 2, 'seam of the hips of ' + whName + ' (mm)');
    T.info('largest seam: trunk, head, arms ' + most.toFixed(2) + ' deg, legs ' + step.toFixed(2) + ' deg, hips ' + hips.toFixed(1) + ' mm');
  });

  /** runs at a constant velocity; returns slip per contact, landing phases and the worst reach error */
  function gait(vx, vz, o) {
    var A = new Anim(lib, skel), I = Anim.input(), dt = 1 / 60, t = 0, cad = o.cad || 0, ph = 0, st = [null, null], slip = 0, n = 0, land = [], up = [0, 0], h = 0, sum = 0, m2 = 0;
    I.cls = 'long'; I.grip = GRIP; I.up = 1; I.crouch = o.crouch || 0; I.sprint = o.sprint || 0; I.wade = o.wade || 0;
    for (; t < 5; t += dt) {
      I.vx = vx; I.vz = vz; I.x += vx * dt; I.z += vz * dt;
      if (cad) { ph += cad / 2 * dt; I.phase = ph; }
      A.update(dt, I);
      if (t < 1) continue;
      for (var s = 0; s < 2; s++) {
        var ft = J[s ? 'footR' : 'footL'], p = v3(A.bones, J[s ? 'toeR' : 'toeL'], C.pos[J[s ? 'toeR' : 'toeL']]), low = p[1] - C.pos[J.toeL][1] < 0.004;
        var heel = v3(A.bones, ft, [C.pos[ft][0], 0.004, C.pos[ft][2] + 0.05])[1], touch = Math.min(p[1] - C.pos[J.toeL][1], heel) < 0.012;
        h = Math.max(h, C.pos[J.toeL][1] - p[1]);
        if (touch && up[s] > 3) land.push([s, cad ? ph - Math.floor(ph) : A.phase]);
        up[s] = touch ? 0 : up[s] + 1;
        if (low) {
          if (!st[s]) st[s] = { a: p, max: 0, f: 0 };
          st[s].max = Math.max(st[s].max, Math.sqrt((p[0] - st[s].a[0]) * (p[0] - st[s].a[0]) + (p[2] - st[s].a[2]) * (p[2] - st[s].a[2]))); st[s].f++;
        } else if (st[s]) { if (st[s].f > 2) { slip = Math.max(slip, st[s].max); sum += st[s].max; m2 += st[s].max * st[s].max; n++; } st[s] = null; }
      }
    }
    return { slip: slip, mean: sum / Math.max(1, n), n: n, sink: h, land: land };
  }
  // step rate of the simulation (actor.js): slower and longer steps than a person would take
  function sim(v) { return 1.9 + (2.9 - 1.9) * Math.max(0, Math.min(1, (v - 1.2) / 6)); }

  T.test('feet do not slide: own cadence, all speeds and directions', function () {
    var worst = 0, name = '';
    [[0, -1.2, {}], [0, -2, {}], [0, -3.5, {}], [0, -5.2, {}], [0, -7.2, { sprint: 1 }], [0, 2, {}], [0, 4.1, {}], [-2.4, 0, {}], [-4.7, 0, {}], [4.7, 0, {}], [3.4, -3.4, {}], [-2.9, 2.9, {}], [0, -2.1, { crouch: 1 }], [2.1, 0, { crouch: 1 }], [0, 2.1, { crouch: 1 }], [0, -2.8, { wade: 0.4 }]].forEach(function (g) {
      var r = gait(g[0], g[1], g[2]), nm = 'v ' + g[0] + ' ' + g[1] + (g[2].crouch ? ' crouched' : '');
      T.less(r.slip, 0.02, nm + ' slip'); T.ok(r.n > 4, nm + ' has contacts: ' + r.n); T.less(r.sink, 0.012, nm + ' foot under the floor');
      if (r.slip > worst) { worst = r.slip; name = nm; }
    });
    T.info('worst ' + (worst * 1000).toFixed(1) + ' mm at ' + name);
  });

  T.test('feet do not slide and land on the step sound: step phase of the simulation', function () {
    var worst = 0, late = 0;
    [[0, -2, {}], [0, -3.5, {}], [0, -5.2, {}], [0, -7.2, { sprint: 1 }], [0, 4.1, {}], [-4.7, 0, {}], [4.7, 0, {}], [0, -2.1, { crouch: 1 }]].forEach(function (g) {
      var v = Math.sqrt(g[0] * g[0] + g[1] * g[1]); g[2].cad = sim(v);
      var r = gait(g[0], g[1], g[2]), nm = 'v ' + g[0] + ' ' + g[1];
      T.less(r.slip, 0.02, nm + ' slip'); worst = Math.max(worst, r.slip);
      r.land.forEach(function (l) { var d = l[1] - l[0] * 0.5; d -= Math.round(d); if (Math.abs(d) > Math.abs(late)) late = d; T.less(Math.abs(d), 0.11, nm + ' foot ' + l[0] + ' lands at phase ' + l[1].toFixed(2)); });
    });
    T.info('worst slip ' + (worst * 1000).toFixed(1) + ' mm; contact at most ' + (late * 100).toFixed(0) + ' % of a cycle off the sound');
  });

  /**
   * A body on uneven ground, moved as the simulation does it: it rests on the highest point within 0.33 m, takes steps of up to 0.32 m and
   * smooths them with a spring. high(x, z) = height of the ground; each(A, I, i) after every frame.
   */
  function under(high, x, z, r, lim) {                     // highest point under a round footprint, not above lim
    var a, h, best = -1e9; for (a = 0; a < 17; a++) { h = high(x + (a ? Math.sin(a * Math.PI / 8) * r : 0), z + (a ? Math.cos(a * Math.PI / 8) * r : 0)); if (h <= lim && h > best) best = h; } return best;
  }
  function hike(high, x, z, path, n, o, each) {
    var A = new Anim(lib, skel), I = Anim.input(), dt = 1 / 60, y, lag = 0, lagV = 0, ph = 0, i, k, e, v, g;
    y = under(high, x, z, 0.33, 99); I.cls = 'long'; I.grip = GRIP; I.up = 1; I.crouch = o.crouch || 0; I.yaw = o.yaw || 0; I.floor = function (x, z, y) { return under(high, x, z, 0.04, y + 0.4); };
    for (i = 0; i < n; i++) {
      v = path(i / 60); x += v[0] * dt; z += v[1] * dt; g = under(high, x, z, 0.33, y + 0.32); if (Math.abs(g - y) <= 0.34) { lag += g - y; y = g; }
      k = (lagV + 17 * lag) * dt; e = Math.exp(-17 * dt); lag = (lag + k) * e; lagV = (lagV - 17 * k) * e;
      I.vx = v[0]; I.vz = v[1]; v = Math.sqrt(v[0] * v[0] + v[1] * v[1]); I.sprint = v > 6 ? 1 : 0; if (v > 0.5) ph += sim(v) / 2 * dt;
      I.x = x; I.y = y - lag; I.lag = lag; I.z = z; I.phase = ph; A.update(dt, I); each(A, I, i);
    }
  }
  function sole(A, s) { var j = J[s ? 'toeR' : 'toeL']; return v3(A.bones, j, [C.pos[j][0], 0, C.pos[j][2]]); }

  T.test('stairs: every step lands on a tread, the hips do not jerk', function () {
    var sunk = 0, air = 0, fast = 0, low = 9;
    [[0.5, 0.16], [0.5, 0.19], [0.34, 0.16]].forEach(function (step) {               // the first two are the stairs of the courts, the third is steep
      var tread = step[0]; function high(x, z) { return Math.max(0, Math.min(9, Math.floor(-z / tread) + 1)) * step[1]; }
      [[2.1, 1], [3.5, 0], [5.2, 0], [7.2, 0]].forEach(function (g) {
        if (tread < 0.4 && g[0] > 4) return;
        [1, -1].forEach(function (dir) {                                          // up towards -z, down again
          var name = (dir > 0 ? 'up ' : 'down ') + g[0] + ' m/s, tread ' + step, hip = null, off = [0, 0], n = 0, late = 0;
          hike(high, 0, dir > 0 ? 2.5 : -9 * tread - 2.5, function () { return [0, -dir * g[0]]; }, Math.round((5 + 9 * tread) / g[0] * 60), { crouch: g[1], yaw: dir > 0 ? 0 : Math.PI }, function (A, I, i) {
            var s, p, d, h = v3(A.bones, 0, C.pos[0]);
            if (I.z > 0.3 || I.z < -9 * tread - 0.3) { hip = h; return; }
            if (hip) fast = Math.max(fast, Math.abs(h[1] - hip[1]) * 60); hip = h;
            low = Math.min(low, h[1] - Math.max(sole(A, 0)[1], sole(A, 1)[1]));
            for (s = 0; s < 2; s++) {
              p = sole(A, s); d = high(p[0], p[2]) - p[1]; sunk = Math.max(sunk, d); T.less(d, 0.02, name + ' foot in the step');
              off[s] = A.foot[s].lock ? off[s] + 1 : 0;
              // the first frame on the ground may still be on its way down, the last one already lifts off
              if (off[s] > 2) { n++; d = p[1] - under(high, p[0], p[2], 0.05, p[1] + 0.05); if (d > 0.03) late++; air = Math.max(air, d); }
            }
          });
          T.less(late / Math.max(1, n), g[0] > 6 && dir > 0 ? 0.45 : 0.25, name + ' share of the contact in which the foot hovers');       // up at full speed the rear foot leaves early
        });
      });
    });
    T.less(air, 0.13, 'standing foot above the step (m)'); T.less(fast, 5.5, 'vertical speed of the hips (m/s)'); T.ok(low > 0, 'hips stay above both feet: ' + low.toFixed(2));
    T.info('foot in the step at most ' + (sunk * 1000).toFixed(0) + ' mm, above it ' + (air * 1000).toFixed(0) + ' mm, hips up to ' + fast.toFixed(1) + ' m/s');
  });

  T.test('stopping on stairs and at an edge: both feet find ground', function () {
    var seed = 5, i, worst = 0, lo = 9, hi = 0; function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function stairs(x, z) { return Math.max(0, Math.min(12, Math.floor(-z / 0.4) + 1)) * 0.16; }
    function stage(x, z) { return z < 0 ? 2 : -5; }
    for (i = 0; i < 80; i++) {
      var edge = i % 2, v = [2, 3.5, 5.2, 7.2][i % 4], a = i % 6 < 2 ? 0 : R() * 6.28, end = edge ? R() * 0.31 : -2 - R() * 0.8, name = (edge ? 'edge ' : 'stairs ') + i;       // the body may lean out as far as its radius carries it
      if (edge) a = Math.PI + (R() - 0.5) * 2;
      hike(edge ? stage : stairs, -Math.sin(a) * v, end + Math.cos(a) * v, function (t) { return t < 1 ? [Math.sin(a) * v, -Math.cos(a) * v] : [0, 0]; }, 150, { yaw: R() * 6.28 }, function (A, I, n) {
        if (n < 149) return;
        var h = v3(A.bones, 0, C.pos[0])[1], g = [0, 1].map(function (s) { var p = sole(A, s), y = under(edge ? stage : stairs, p[0], p[2], 0.05, p[1] + 0.05); worst = Math.max(worst, Math.abs(p[1] - y)); T.less(Math.abs(p[1] - y), 0.015, name + ' foot ' + s + ' off the ground'); return y; });
        h -= (g[0] + g[1]) / 2; lo = Math.min(lo, h); hi = Math.max(hi, h);
      });
    }
    T.ok(lo > 0.72 && hi < 1.05, 'hips ' + lo.toFixed(2) + '..' + hi.toFixed(2) + ' m above the feet');
    T.info('soles ' + (worst * 1000).toFixed(1) + ' mm off at most, hips ' + lo.toFixed(2) + '..' + hi.toFixed(2) + ' m above the feet');
  });

  T.test('hands hold the weapon', function () {
    var worst = 0, name = '', cls = { long: GRIP, launcher: { R: [0, 0, 0], L: [0, 0.02, -0.26], mag: null, sight: null, muzzle: [0, 0.09, -0.4] }, pistol: { R: [0, 0, 0], L: null, mag: [0, -0.05, 0], sight: [0, 0.07, 0.02], muzzle: [0, 0.05, -0.2] },
      mallet: { R: [0, 0, 0], L: [0, 0, 0.36], mag: null, sight: null, muzzle: null }, knife: { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null }, fan: { R: [0, 0, 0], L: null, mag: null, sight: null, muzzle: null } };
    Object.keys(cls).forEach(function (c) {
      [['low ready', {}], ['aim', { up: 1 }], ['ads', { up: 1, ads: 1 }], ['up', { up: 1, pitch: 0.8 }], ['down', { up: 1, pitch: -0.8 }], ['run', { up: 1, vz: -5.2 }], ['sprint', { vz: -7.2, sprint: 1 }], ['back', { up: 1, vz: 4.1 }], ['left', { up: 1, vx: -4.7 }], ['crouch', { up: 1, crouch: 1 }], ['ads crouch', { up: 1, ads: 1, crouch: 1, vz: -2.1 }]].forEach(function (g) {
        var A = new Anim(lib, skel), I = Anim.input(), i, k, e = 0, G = cls[c];
        I.cls = c; I.grip = G; I.up = 0; for (k in g[1]) I[k] = g[1][k];
        for (i = 0; i < 90; i++) {
          I.x += I.vx / 60; I.z += I.vz / 60; A.update(1 / 60, I);
          if (i < 40) continue;
          e = Math.max(e, len(sub(palm(A, 1), wpn(A.weapon, G.R))));
          if (Anim.CARRY[c].two && A.lh > 0.999) e = Math.max(e, len(sub(palm(A, 0), wpn(A.weapon, G.L || Anim.defaultL(c)))));
        }
        T.less(e, 0.01, c + ' ' + g[0]);
        if (e > worst) { worst = e; name = c + ' ' + g[0]; }
      });
    });
    T.info('worst ' + (worst * 1000).toFixed(1) + ' mm (' + name + ')');
  });

  T.test('ten minutes of nonsense: no NaN, no broken joints', function () {
    var A = new Anim(lib, skel), I = Anim.input(), seed = 7, t = 0, i, k, bad = {}, bone = 0, nan = 0, frames = 0, CL = ['long', 'pistol', 'launcher', 'mallet', 'knife', 'fan', 'none'], ACT = ['throw', 'drink', 'swing_knife', 'swing_fan', 'fan_open', 'swing_mallet', 'wave', 'salute', 'victory'];
    function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var dx = 0, dz = 0, yawT = 0, next = 0, phase = 0, floor = V.floorOf(V.STAIRS.concat([[-9, 3, 9, 6, 1.1]]));
    I.floor = floor; I.grip = GRIP;
    while (t < 600) {
      var dt = R() < 0.01 ? 0.1 + R() * 0.3 : 1 / 60 * (0.7 + R());
      t += dt; frames++;
      if (t > next) {
        next = t + 0.1 + R() * 1.2;
        var a = R() * 6.28, v = [0, 0, 2.1, 5.2, 7.2][Math.floor(R() * 5)];
        dx = Math.cos(a) * v; dz = Math.sin(a) * v; yawT = I.yaw + (R() - 0.5) * 5; I.pitch = (R() - 0.5) * 2.6; I.crouch = R() < 0.3 ? 1 : 0; I.slide = R() < 0.1 ? 1 : 0; I.sprint = v > 6 ? 1 : 0; I.wade = R() < 0.1 ? 0.4 : 0;
        I.up = R() < 0.6 ? 1 : 0; I.ads = R() < 0.3 ? 1 : 0; I.stun = R() < 0.1 ? 1 : 0; I.stow = R() < 0.05 ? 1 : 0; I.relax = R() < 0.1 ? 1 : 0; I.reload = R() < 0.2 ? 0 : -1; if (R() < 0.3) I.cls = CL[Math.floor(R() * CL.length)];
        I.look = R() < 0.2 ? [(R() - 0.5) * 4, (R() - 0.5) * 2] : null;
        if (R() < 0.3) A.play(ACT[Math.floor(R() * ACT.length)]);
        if (R() < 0.3) A.fire(R() * 3);
        if (R() < 0.3) A.hit(R() - 0.5, R() - 0.5, 1);
        if (R() < 0.3 && I.ground && !I.mantle) { I.vy = 3.55; I.ground = 0; }
        if (R() < 0.1 && !I.mantle) I.mantle = { t: 0, dur: 0.45, y0: I.y, y1: I.y + 1.1, x0: I.x, z0: I.z, dx: Math.cos(a), dz: Math.sin(a), d: 0.46 };
        if (R() < 0.05) { I.x = (R() - 0.5) * 30; I.z = (R() - 0.5) * 30; I.y = R() * 3; I.ground = 0; }                    // teleport
      }
      var s = Math.min(dt, 0.1); I.yaw += Math.max(-9 * s, Math.min(9 * s, yawT - I.yaw)); if (I.reload >= 0) { I.reload += s / 1.9; if (I.reload > 1) I.reload = -1; }
      if (I.mantle) { I.mantle.t += s; I.y = I.mantle.y0 + (I.mantle.y1 - I.mantle.y0) * Math.min(1, I.mantle.t / I.mantle.dur); I.vy = 0; if (I.mantle.t >= I.mantle.dur) I.mantle = null; }
      else { I.vx += (dx - I.vx) * 0.2; I.vz += (dz - I.vz) * 0.2; }
      I.x += I.vx * s; I.z += I.vz * s;
      if (!I.ground) { I.vy -= 9.81 * s; I.y += I.vy * s; k = floor(I.x, I.z, I.y); if (I.y <= k) { I.y = k; I.ground = 1; I.vy = 0; } } else if (!I.mantle) { k = floor(I.x, I.z, I.y); if (k < I.y - 0.4) I.ground = 0; else I.y += (k - I.y) * 0.3; I.lag = k - I.y; }
      if (!I.ground || I.mantle) I.lag = 0;
      phase += 1.3 * s; I.phase = R() < 0.0 ? -1 : phase;
      A.update(dt, I);
      for (i = 0; i < A.bones.length; i++) if (!(Math.abs(A.bones[i]) < 1e4)) { nan++; break; }
      for (i = 0; i < 16; i++) if (!(Math.abs(A.weapon[i]) < 1e4)) { nan++; break; }
      if (frames % 3 === 0) {
        limits(A, C.pos).forEach(function (b) { var key = b.replace(/-?[0-9]+$/, ''); bad[key] = bad[key] || { n: 0, w: b }; bad[key].n++; });
        for (i = 1; i < 21; i++) { var p = Anim.PARENT[i], d = len(sub(v3(A.bones, i, C.pos[i]), v3(A.bones, p, C.pos[i]))); bone = Math.max(bone, d); }
      }
    }
    T.less(nan, 0, 'frames with NaN'); T.less(bone, 0.002, 'joint pulled out of its socket (m)');
    // blends from one pose to another may pass a limit for an instant
    for (k in bad) { T.less(bad[k].n, frames / 3 * 0.001, bad[k].w + ' and similar, frames'); T.info(bad[k].n + ' x ' + bad[k].w); }
    T.info(frames + ' frames, socket error ' + (bone * 1000).toFixed(2) + ' mm');
  });

  T.test('no garbage, fast enough', function () {
    var file = require.resolve('../../minigame/js/anim'), i, best; delete require.cache[file];       // a module of its own: what the other tests have taught the compiler does not count
    var Own = require(file), A = new Own(lib, skel), I = Own.input();
    I.cls = 'long'; I.grip = GRIP; I.up = 1; I.floor = function (x, z) { return 0; };
    function run(n) { for (i = 0; i < n; i++) { I.vx = 3 * Math.sin(i / 90); I.vz = -4 * Math.cos(i / 200); I.x += I.vx / 60; I.z += I.vz / 60; I.yaw = Math.sin(i / 100); I.phase = i / 47; if (i % 100 === 0) A.fire(1); A.update(1 / 60, I); } }
    run(6000);
    best = K.cost(run, 1000, 8);
    var g = K.garbage(run, 3000); T.less(g.bytes, 6500, 'bytes per update'); T.info(g.bytes.toFixed(0) + ' bytes of boxed numbers per update, no objects (' + g.top + ')');
    T.less(best, 0.35, 'milliseconds per update'); T.info(best.toFixed(3) + ' ms per fighter');
  });
};
if (require.main === module) { process.argv[2] = 'body'; require('./anim_run'); }
