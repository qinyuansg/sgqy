#!/usr/bin/env node
'use strict';
/**
 * Closes the real hands around the real weapons and writes the result into viewposes.js (block FIT).
 *   node tools/tests/view-fit.js [ids of weapons and throwables, comma separated] [--write]
 * One hand or station alone: hornet:R, hornet:L, hornet:stack; the others of that weapon stay as they are.
 * Run it again whenever a weapon or a hand model changes and look at the result: the smallest gaps are not always the best hold. Files: see view-files.js.
 *
 * Every weapon becomes a distance field around its grip. The hand starts from the pose of viewposes.js, moves a little so that the palm
 * lies on the handle and the index finger reaches the trigger, and every finger bends joint by joint until its skin touches something.
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..'), js = f => path.join(root, 'minigame/js', f);
const H = require(js('hands')), V = require(js('viewposes')), Rig = require('./view-rig');
const F = H.F, DEG = Math.PI / 180;
const args = process.argv.slice(2), write = args.includes('--write'), only = args.filter(a => a[0] !== '-')[0];
const parts = {}, things = Object.keys(V.BELT).filter(u => V.BELT[u].model);
if (only) only.split(',').forEach(s => { const [id, part] = s.split(':'); parts[id] = part ? (parts[id] || []).concat(part) : null; });
const ids = only ? Object.keys(parts) : Object.keys(V.ARMS).concat(things), wants = (id, part) => !parts[id] || parts[id].includes(part);

/* ------------------------------------------------------------ files */

const Files = require('./view-files');
const models = Rig.arsenal();
const real = {};
Files.models.forEach(f => { const m = Rig.read(Files.buffer(f)).models; for (const k in m) { models[k] = m[k]; real[k] = 1; } });
const handFile = Files.hands.hands_ibis || Files.hands.hands_hart;
const skin = handFile ? Rig.read(Files.buffer(handFile)) : Rig.arms(Rig.ROBES.ibis);
const rig = H.rig(skin);
console.log('hands: ' + (handFile || 'stand-in') + ', models: ' + (Object.keys(real).join(' ') || 'stand-ins'));

/* ---------------------------------------------------- hand as points */

/** Skin points of one arm in the bind pose with their joints (0..13); seg = joint with the largest weight. */
function points(side) {
  const o = [], idx = rig.arm[side].idx;
  skin.meshes.forEach(m => {
    for (let i = 0; i < m.pos.length / 3; i++) {
      const w = [], j = [];
      let best = 0, seg = -1;
      for (let k = 0; k < 4; k++) if (m.weights[i * 4 + k] > 0.01) { const q = idx.indexOf(m.joints[i * 4 + k]); if (q < 0) { w.length = 0; break; } w.push(m.weights[i * 4 + k]); j.push(m.joints[i * 4 + k]); if (m.weights[i * 4 + k] > best) { best = m.weights[i * 4 + k]; seg = q; } }
      if (w.length) o.push({ p: [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], w, j, seg });
    }
  });
  return o;
}
const PTS = [points(0), points(1)];
const HAND = 1, TH = 2, FIRST = [5, 8, 10, 12], COUNT = [3, 2, 2, 2];
/** Points on the palm side of the hand bone, and the web between thumb and index finger, found with the hand flat. */
[0, 1].forEach(s => {
  const A = rig.arm[s];
  A.solve(F.make(), V.FINGERS.open, [0, 0, 1], 0.1, 0.1);
  PTS[s].forEach(q => {
    const p = skinned(q);
    const inwards = -p[0] * (s ? 1 : -1);
    q.palm = q.seg === HAND && inwards > 0.006 && p[2] < -0.012;
    q.web = (q.seg === HAND || q.seg === TH) && p[1] > 0.022 && p[2] < -0.045 && inwards > -0.012;
  });
});

function skinned(q) {
  const B = rig.bones, p = q.p, o = [0, 0, 0];
  for (let k = 0; k < q.w.length; k++) { const b = q.j[k] * 12, w = q.w[k]; for (let c = 0; c < 3; c++) o[c] += w * (B[b + c * 4] * p[0] + B[b + c * 4 + 1] * p[1] + B[b + c * 4 + 2] * p[2] + B[b + c * 4 + 3]); }
  return o;
}

/* --------------------------------------------------- distance field */

/** Signed distance to triangles (list of 9 numbers) in a box: exact within `band`, `band` beyond it, negative inside. */
function field(tris, lo, hi, h, band) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), d = new Float32Array(n[0] * n[1] * n[2]).fill(band), a2 = new Float32Array(d.length).fill(9);
  const q = [0, 0, 0];
  for (const t of tris) {
    const mn = [0, 1, 2].map(c => Math.min(t[c], t[3 + c], t[6 + c]) - band), mx = [0, 1, 2].map(c => Math.max(t[c], t[3 + c], t[6 + c]) + band);
    if (mx[0] < lo[0] || mn[0] > hi[0] || mx[1] < lo[1] || mn[1] > hi[1] || mx[2] < lo[2] || mn[2] > hi[2]) continue;
    const i0 = mn.map((v, c) => Math.max(0, Math.ceil((v - lo[c]) / h))), i1 = mx.map((v, c) => Math.min(n[c] - 1, Math.floor((v - lo[c]) / h)));
    const e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(nx, ny, nz); if (l < 1e-12) continue; nx /= l; ny /= l; nz /= l;
    for (let z = i0[2]; z <= i1[2]; z++) for (let y = i0[1]; y <= i1[1]; y++) for (let x = i0[0]; x <= i1[0]; x++) {
      const px = lo[0] + x * h, py = lo[1] + y * h, pz = lo[2] + z * h, side = (px - t[0]) * nx + (py - t[1]) * ny + (pz - t[2]) * nz, k = x + n[0] * (y + n[1] * z);
      if (Math.abs(side) >= band) continue;
      closest(t, e1, e2, px, py, pz, q);
      const D = Math.hypot(px - q[0], py - q[1], pz - q[2]), was = Math.abs(d[k]), al = D > 1e-9 ? Math.abs(side) / D : 1;
      // on a shared edge both triangles are equally near: the one that faces the point decides the sign
      if (D < was - 1e-7 || (D < was + 1e-7 && al > a2[k])) { d[k] = side < 0 ? -D : D; a2[k] = al; }
    }
  }
  return function (p) {
    const x = (p[0] - lo[0]) / h, y = (p[1] - lo[1]) / h, z = (p[2] - lo[2]) / h;
    if (x < 0 || y < 0 || z < 0 || x >= n[0] - 1 || y >= n[1] - 1 || z >= n[2] - 1) return band;
    const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, a = i + n[0] * (j + n[1] * k), b = a + n[0], c = a + n[0] * n[1], e = c + n[0];
    return ((d[a] * (1 - u) + d[a + 1] * u) * (1 - v) + (d[b] * (1 - u) + d[b + 1] * u) * v) * (1 - w) + ((d[c] * (1 - u) + d[c + 1] * u) * (1 - v) + (d[e] * (1 - u) + d[e + 1] * u) * v) * w;
  };
}
function closest(t, ab, ac, px, py, pz, o) {
  const ax = px - t[0], ay = py - t[1], az = pz - t[2], d1 = ab[0] * ax + ab[1] * ay + ab[2] * az, d2 = ac[0] * ax + ac[1] * ay + ac[2] * az;
  const put = (u, v) => { o[0] = t[0] + ab[0] * u + ac[0] * v; o[1] = t[1] + ab[1] * u + ac[1] * v; o[2] = t[2] + ab[2] * u + ac[2] * v; };
  if (d1 <= 0 && d2 <= 0) return put(0, 0);
  const bx = px - t[3], by = py - t[4], bz = pz - t[5], d3 = ab[0] * bx + ab[1] * by + ab[2] * bz, d4 = ac[0] * bx + ac[1] * by + ac[2] * bz;
  if (d3 >= 0 && d4 <= d3) return put(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return put(d1 / (d1 - d3), 0);
  const cx = px - t[6], cy = py - t[7], cz = pz - t[8], d5 = ab[0] * cx + ab[1] * cy + ab[2] * cz, d6 = ac[0] * cx + ac[1] * cy + ac[2] * cz;
  if (d6 >= 0 && d5 <= d6) return put(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return put(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return put(1 - w, w); }
  const s = 1 / (va + vb + vc); put(vb * s, vc * s);
}

/** Triangles of a model at rest in the frame `inv` (inverse frame), without loose parts; the trigger apart. */
function shape(md, inv) {
  const P = Rig.pose(md, md.clips.Idle ? 'Idle' : null, 0, new Float32Array(md.nodes.length * 16)), body = [], trig = [], M = F.mat(new Float32Array(16), inv);
  md.nodes.forEach((n, i) => {
    if (/string|tassel|knot|cord|charm/i.test(n.name)) return;
    const m = P.subarray(i * 16, i * 16 + 16);
    if (Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]) < 0.1) return;
    n.m.forEach(k => {
      const e = md.meshes[k];
      for (let t = 0; t < e.idx.length; t += 3) {
        const o = [];
        for (let c = 0; c < 3; c++) {
          const v = e.idx[t + c] * 3, x = e.pos[v], y = e.pos[v + 1], z = e.pos[v + 2], X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
          o.push(M[0] * X + M[4] * Y + M[8] * Z + M[12], M[1] * X + M[5] * Y + M[9] * Z + M[13], M[2] * X + M[6] * Y + M[10] * Z + M[14]);
        }
        (/trigger/i.test(n.name) ? trig : body).push(o);
      }
    });
  });
  return { body, trig, P };
}

/* ------------------------------------------------------------- grasp */

const SOFT = 0.0012, PALM_SOFT = 0.0028;
/** Largest bend per joint: knuckle, middle, end (index); the two-joint fingers bend their second joint only. */
const MAX = [[84, 100, 60], [88, 100], [90, 100], [92, 100]], RATE = [[1, 1.25, 0.75], [1, 1.3], [1, 1.3], [1, 1.3]], START = [[4, 6, 4], [6, 10], [6, 10], [6, 10]];

function Grasp(side, sd) {
  this.side = side; this.arm = rig.arm[side]; this.sd = sd; this.w = F.make(); this.pts = PTS[side]; this.by = [];
  for (let j = 0; j < 14; j++) this.by.push(this.pts.filter(q => q.seg === j));
  this.palm = this.pts.filter(q => q.palm); this.web = this.pts.filter(q => q.web); this.back = this.pts.filter(q => q.seg === HAND);
}
Grasp.prototype.set = function (palm, g) { this.arm.wristOf(this.w, palm); this.arm.solve(this.w, g, [0, 0, 1], 0.05, 0.05); };
/** Deepest point of a joint's skin. */
Grasp.prototype.low = function (j) { let m = 9; for (const q of this.by[j]) m = Math.min(m, this.sd(skinned(q))); return m; };

/** Bend finger i until every bone lies on something. */
Grasp.prototype.close = function (palm, g, i, max) {
  const j0 = FIRST[i], n = COUNT[i], v = [0, 4, 7, 10][i] + 1, a = START[i].slice(), top = max || MAX[i];
  let from = 0;
  const put = () => { for (let k = 0; k < n; k++) g[v + k] = a[k] * DEG; };
  for (let step = 0; step < 90 && from < n; step++) {
    const was = a.slice();
    for (let k = from; k < n; k++) a[k] = Math.min(top[k], a[k] + 2 * RATE[i][k]);
    put(); this.set(palm, g);
    // a bone that lies on something stays there, the ones after it go on: only those count
    let hit = -1;
    for (let k = n - 1; k >= from && hit < 0; k--) if (this.low(j0 + k) < -SOFT) hit = k;
    if (hit >= 0) {
      // half steps back to the first touch
      let lo = 0, hi = 1;
      for (let b = 0; b < 4; b++) { const m = (lo + hi) / 2; for (let k = from; k < n; k++) a[k] = was[k] + (Math.min(top[k], was[k] + 2 * RATE[i][k]) - was[k]) * m; put(); this.set(palm, g); let bad = false; for (let k = from; k < n; k++) if (this.low(j0 + k) < -SOFT) bad = true; if (bad) hi = m; else lo = m; }
      for (let k = from; k < n; k++) a[k] = was[k] + (Math.min(top[k], was[k] + 2 * RATE[i][k]) - was[k]) * lo;
      from = hit + 1;
      put();
    }
    let done = true; for (let k = from; k < n; k++) if (a[k] < top[k] - 1e-6) done = false;
    if (done) break;
  }
  put(); this.set(palm, g);
};

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function spin(v, a, t) { const c = Math.cos(t), s = Math.sin(t), d = (v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) * (1 - c), k = cross(a, v); return [v[0] * c + k[0] * s + a[0] * d, v[1] * c + k[1] * s + a[1] * d, v[2] * c + k[2] * s + a[2] * d]; }

/** How deep the thumb is in the wood even when it is wide open: such a hand sits in the wrong place. */
Grasp.prototype.blocked = function (palm, g, base) {
  const b1 = unit(base.slice(13, 16)), b2 = unit(base.slice(16, 19)), pad = unit(base.slice(19, 22)), ax = unit(cross(b1, pad)), keep = g.slice(13, 23);
  let least = 1;
  for (const t of [-24, 0, 24]) {
    this.lay(g, b1, b2, pad, ax, t * DEG, -66 * DEG, -20 * DEG, 0); this.set(palm, g);
    least = Math.min(least, Math.max(0, -this.low(TH) - PALM_SOFT * 1.6, -this.low(TH + 1) - SOFT, -this.low(TH + 2) - SOFT));
  }
  for (let i = 0; i < 10; i++) g[13 + i] = keep[i];
  this.set(palm, g);
  return least;
};
/** Directions of the thumb's bones: opened by a1, bent by a2, turned around the hand by t, end joint bent by e. */
Grasp.prototype.lay = function (g, b1, b2, pad, ax, t, a1, a2, e) {
  const A = spin(ax, [0, 0, -1], t), B1 = spin(spin(b1, [0, 0, -1], t), A, a1), B2 = spin(spin(b2, [0, 0, -1], t), A, a1 + a2), P = spin(spin(pad, [0, 0, -1], t), A, a1 + a2);
  for (let c = 0; c < 3; c++) { g[13 + c] = B1[c]; g[16 + c] = B2[c]; g[19 + c] = P[c]; }
  g[22] = e;
};

/** Thumb: bend it towards its pad, bone by bone, from an open position (wider when the handle is too thick for that); the best of a few directions around the hand wins.
 *  free = it need not reach around the handle. */
Grasp.prototype.thumb = function (palm, g, base, free) {
  const b1 = unit(base.slice(13, 16)), b2 = unit(base.slice(16, 19)), pad = unit(base.slice(19, 22)), ax = unit(cross(b1, pad)), end0 = base[22];
  let best = null;
  for (const wide of [-34, -50, -66]) if (!best) for (const t of [-36, -24, -12, 0, 12, 24, 36, 50]) {
    let a1 = wide * DEG, a2 = -20 * DEG, e = 0;
    const bad = () => { this.lay(g, b1, b2, pad, ax, t * DEG, a1, a2, e); this.set(palm, g); return [this.low(TH) < -PALM_SOFT * 1.6 || this.low(TH + 1) < -SOFT, this.low(TH + 1) < -SOFT, this.low(TH + 2) < -SOFT]; };
    if (bad().some(Boolean)) continue;
    let from = 0;
    for (let s = 0; s < 60 && from < 3; s++) {
      const w = [a1, a2, e];
      if (from < 1) a1 = Math.min(26 * DEG, a1 + 2 * DEG);
      if (from < 2) a2 = Math.min(34 * DEG, a2 + 2 * DEG);
      e = Math.min(62 * DEG, e + 2.4 * DEG);
      const q = bad(), hit = q[2] ? 2 : (q[1] ? 1 : (q[0] ? 0 : -1));
      if (hit >= 0) { a1 = w[0]; a2 = w[1]; e = w[2]; from = hit + 1; }
      else if (a1 === w[0] && a2 === w[1] && e === w[2]) break;
    }
    bad();
    // a thumb that reaches around to the other side holds, one that lies along the back does not
    const gap = Math.max(0, this.low(TH + 2)) + 0.5 * Math.max(0, this.low(TH + 1)), tip = this.arm.tip(TH + 2, 0.02, e, this.arm.tx), over = -tip[0] * (this.side ? 1 : -1);
    const cost = gap * 1000 + Math.abs(t) * 0.06 + Math.abs(e - end0) * 3 + (free ? 0 : 260 * Math.max(0, 0.052 - over) + 60 * Math.max(0, tip[2] + 0.075));
    if (!best || cost < best.cost) best = { cost, g: g.slice(13, 23), gap };
  }
  if (best) for (let i = 0; i < 10; i++) g[13 + i] = best.g[i]; else for (let i = 13; i < 23; i++) g[i] = base[i];
  this.set(palm, g);
};

/** Pad of the index finger (middle of the end bone's skin on the palm side). */
Grasp.prototype.pad = function () { const A = this.arm, i = A.fing[0], c = A.tip(7, 0.013, 0, i.ax); return c; };

/** Turn the index finger so that its pad comes to `to`, bent naturally, without going through anything. */
Grasp.prototype.reach = function (palm, g, to, start) {
  const a = start.slice(), lim = [[-8, 16], [0, 80], [4, 100], [2, 66]];
  const cost = x => {
    for (let k = 0; k < 4; k++) g[k] = x[k] * DEG;
    this.set(palm, g);
    const p = this.pad(), n = this.arm.tip(7, 0.013, 0, this.arm.fing[0].ax);
    let c = 1000 * Math.hypot(p[0] - to[0], p[1] - to[1], p[2] - to[2]);
    for (let k = 5; k < 8; k++) c += 900 * Math.max(0, -this.low(k) - SOFT);
    c += 0.012 * Math.abs(x[3] - 0.55 * x[2]) + 0.02 * Math.abs(x[0] - 3);
    return n ? c : c;
  };
  return descend(a, lim, [6, 12, 12, 8], cost, 5);
};

/** Coordinate search with shrinking steps. */
function descend(x, lim, step, cost, rounds) {
  let c = cost(x);
  for (let r = 0; r < rounds; r++) {
    for (let again = 0; again < 6; again++) {
      let better = false;
      for (let k = 0; k < x.length; k++) for (const s of [-1, 1]) {
        const y = x.slice(); y[k] = Math.max(lim[k][0], Math.min(lim[k][1], y[k] + s * step[k]));
        if (y[k] === x[k]) continue;
        const d = cost(y); if (d < c - 1e-6) { c = d; x = y; better = true; break; }
      }
      if (!better) break;
    }
    step = step.map(s => s / 2);
  }
  cost(x);
  return { x, c };
}

/** Whole hand on a handle. o = { p, r, f (starting pose), was: the place found last time, searched as well, trig: point | null, tips: p lies between thumb and index finger, the palm stays free, along: the thumb lies along the wood } -> { p, r, g, touch } */
Grasp.prototype.fit = function (o) {
  const base = V.FINGERS[o.f].slice(), g = base.slice(), me = this;
  const frame = x => F.set(F.make(), x[0], x[1], x[2], x[3] * DEG, x[4] * DEG, x[5] * DEG);
  const x0 = [o.p[0], o.p[1], o.p[2], o.r[0], o.r[1], o.r[2]], pinch = o.tips ? F.inv(F.make(), this.arm.hold(base, 'pinch')) : null;
  let touch = {};
  /* bring the palm onto the surface along its normal */
  const settle = x => {
    if (pinch) return F.mul(F.make(), frame(x), pinch);
    const f = frame(x), n = F.dir([0, 0, 0], f, me.side ? -1 : 1, 0, 0);
    let lo = -0.05, hi = 0.05;
    for (let i = 0; i < 9; i++) {
      const m = (lo + hi) / 2, q = f.slice(); for (let c = 0; c < 3; c++) q[c] += n[c] * m;
      me.set(q, base);
      let d = 9; for (const p of me.palm) d = Math.min(d, me.sd(skinned(p)));
      if (d < -PALM_SOFT) hi = m; else lo = m;
    }
    for (let c = 0; c < 3; c++) f[c] += n[c] * lo;
    return f;
  };
  const score = (x, full) => {
    const f = settle(x);
    let c = 0, near = 0, deep = 0, web = 9;
    for (let i = 0; i < 6; i++) c += (i < 3 ? 260 * Math.max(0, Math.abs(x[i] - x0[i]) - 0.004) : 0.05 * Math.max(0, Math.abs(x[i] - x0[i]) - 2));
    for (let i = (o.trig ? 1 : 0); i < 4; i++) me.close(f, g, i, pinch && i > 1 ? [58, 66] : null);
    for (const p of me.palm) { const d = me.sd(skinned(p)); near += Math.min(0.012, Math.max(0, d)); }
    for (const p of me.back) deep += Math.max(0, -me.sd(skinned(p)) - PALM_SOFT * 1.4);
    for (const p of me.web) web = Math.min(web, me.sd(skinned(p)));
    c += (pinch ? 0 : near / me.palm.length * 700) + deep * 900;
    // the web of the thumb belongs against the back of a pistol grip
    if (o.trig && !o.along) c += 240 * Math.max(0, web - 0.001);
    if (!pinch) c += 700 * Math.max(0, -web - 0.004);
    // a bone that already lies in the wood when the finger begins to bend stays there: that hand sits in the wrong place
    for (let i = (o.trig ? 1 : 0); i < 4; i++) for (let k = 0; k < COUNT[i]; k++) c += 700 * Math.min(0.01, Math.max(0, -me.low(FIRST[i] + k) - 0.002));
    touch = { palm: near / me.palm.length, web, fingers: [] };
    for (let i = (o.trig ? 1 : 0); i < 4; i++) { const e = Math.max(0, me.low(FIRST[i] + COUNT[i] - 1)); touch.fingers.push(e); c += (pinch ? [700, 500, 60, 20][i] : 160) * Math.min(0.02, e); }
    // a finger that only rests on the trigger guard does not hold: below the trigger they have to go around the handle
    if (o.trig) for (const v of [5, 8, 11]) c += 0.14 * Math.max(0, 100 - (g[v] + g[v + 1]) / DEG);
    if (pinch) { me.thumb(f, g, base, true); touch.thumb = me.low(TH + 2); c += 700 * Math.min(0.02, Math.max(0, touch.thumb)); }
    if (o.trig) { const r = me.reach(f, g, o.trig, [4, 34, 48, 26]); touch.trig = Math.hypot(...me.pad().map((v, i) => v - o.trig[i])); c += 700 * touch.trig + 0.3 * r.c * 0; for (let k = 0; k < 4; k++) g[k] = r.x[k] * DEG; }
    if (!pinch && full) { me.thumb(f, g, base, o.along); touch.thumb = me.low(TH + 2); } else if (!pinch) c += 700 * Math.min(0.012, me.blocked(f, g, base));
    return { c, f };
  };
  const lim = x0.map((v, i) => i < 3 ? [v - (o.free || 0.035), v + (o.free || 0.035)] : [v - 16, v + 16]);
  /* rough search from several places, fine search from the best one: a finger may hang on the trigger guard in one of them */
  const cost = x => score(x).c, was = o.was ? [o.was.p.concat(o.was.r).map((v, i) => Math.max(lim[i][0], Math.min(lim[i][1], v)) - x0[i])] : [], starts = (o.starts || []).concat([[0, 0, 0]], was).map(q => descend(x0.map((v, i) => v + (q[i] || 0)), lim, [0.012, 0.012, 0.012, 8, 8, 6], cost, 2));
  const r = descend(starts.sort((a, b) => a.c - b.c)[0].x, lim, [0.003, 0.003, 0.003, 2, 2, 1.5], cost, 2);
  const last = score(r.x, true), res = { p: last.f.slice(0, 3), r: r.x.slice(3), g: g.slice(), touch, cost: last.c, f: last.f };
  if (o.trig) {
    // finger straight along the frame, and pressing
    const s = g.slice(0, 4);
    const a = this.reach(last.f, g, [o.trig[0], o.trig[1], o.trig[2] + 0.006], s.map(v => v / DEG)); res.shoot = a.x;
    for (let k = 0; k < 4; k++) g[k] = [7, 0, 12, 8][k] * DEG;
    let k1 = 2; for (; k1 < 34; k1 += 2) { g[1] = k1 * DEG; this.set(last.f, g); if (Math.min(this.low(5), this.low(6), this.low(7)) < -SOFT) break; }
    res.ready = [7, k1 - 2, 12, 8];
    for (let k = 0; k < 4; k++) g[k] = s[k];
  }
  return res;
};

/* --------------------------------------------------------------- run */

const out = {};
for (const id of ids.filter(i => V.ARMS[i])) {
  const c = V.ARMS[id], md = models[c.model], t0 = Date.now();
  if (!md) { console.log(id + ': no model ' + c.model); continue; }
  const P = Rig.pose(md, md.clips.Idle ? 'Idle' : null, 0, new Float32Array(md.nodes.length * 16)), at = n => { const i = md.sock && md.sock[n] !== undefined ? md.sock[n] : md.nodes.findIndex(q => q.name === n); return i < 0 ? null : F.from(F.make(), P, i * 16); };
  const G = at('GripR') || F.make(), s = shape(md, F.inv(F.make(), G)), o = out[id] = { model: c.model };
  const box = (q, a, b) => field(s.body.concat(a || []), q.map(v => v - 0.13), q.map(v => v + 0.13), 0.0025, 0.02);
  /* trigger: middle of its front */
  let trig = null;
  if (s.trig.length) {
    let y0 = 9, y1 = -9, x = 0, n = 0;
    s.trig.forEach(t => { for (let k = 0; k < 9; k += 3) { y0 = Math.min(y0, t[k + 1]); y1 = Math.max(y1, t[k + 1]); x += t[k]; n++; } });
    const y = y0 + (y1 - y0) * 0.42; let z = 9;
    s.trig.forEach(t => { for (let k = 0; k < 9; k += 3) if (Math.abs(t[k + 1] - y) < 0.006) z = Math.min(z, t[k + 2]); });
    trig = [x / n - 0.001, y, z - 0.0075];                          // the pad is 7.5 mm thick
  }
  const show = (n, r) => console.log(`${id} ${n}: p [${r.p.map(v => v.toFixed(4))}] r [${r.r.map(v => v.toFixed(1))}] palm gap ${(r.touch.palm * 1000).toFixed(1)} web ${(r.touch.web * 1000).toFixed(1)} fingers ${r.touch.fingers.map(v => (v * 1000).toFixed(1))} thumb ${(r.touch.thumb * 1000).toFixed(1)}` + (r.touch.trig !== undefined ? ` trigger ${(r.touch.trig * 1000).toFixed(1)}` : '') + ` mm, cost ${r.cost.toFixed(2)}, ${Date.now() - t0} ms`);
  // a trigger decides how high and how far forward the hand sits on a pistol grip; on the neck of a stock it begins where viewposes.js says
  const p0 = trig && !c.R.neck ? [c.R.p[0], trig[1] - 0.055, trig[2] + 0.085] : c.R.p;
  const right = new Grasp(1, box(p0)), was = (V.FIT[id] || {}).R;
  let R;
  if (wants(id, 'R') || !was) { R = o.R = right.fit({ p: p0, r: c.R.r, f: c.R.f, trig, was, along: c.R.neck, starts: trig ? (c.R.neck ? [[0, -0.01, 0.01], [0, 0.012, 0]] : [[0, -0.014, 0], [0, -0.007, -0.008]]) : null }); show('right', R); }
  else R = { f: F.set(F.make(), was.p[0], was.p[1], was.p[2], was.r[0] * DEG, was.r[1] * DEG, was.r[2] * DEG), g: H.poseOf(was.g) };
  if (c.L && wants(id, 'L')) {
    /* the left hand's place is given relative to its own socket; a second hand on a pistol lies on the first one */
    const GL = c.L.abs ? F.make() : F.mul(F.make(), F.inv(F.make(), G), at('GripL') || at('Support') || F.make(0, 0.02, -c.len * 0.38)), extra = [];
    if (c.L.abs) {
      right.set(R.f, R.g);
      const all = []; skin.meshes.forEach(m => { const own = i => PTS[1].length && rig.arm[1].idx.includes(m.joints[i * 4]); for (let t = 0; t < m.idx.length; t += 3) if (own(m.idx[t])) all.push([m, t]); });
      all.forEach(([m, t]) => { const tri = []; for (let k = 0; k < 3; k++) { const i = m.idx[t + k]; tri.push(...skinned({ p: [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], w: [0, 1, 2, 3].map(q => m.weights[i * 4 + q]), j: [0, 1, 2, 3].map(q => m.joints[i * 4 + q]) })); } extra.push(tri); });
    }
    const f = F.mul(F.make(), GL, F.make(c.L.p[0], c.L.p[1], c.L.p[2], c.L.r[0] * DEG, c.L.r[1] * DEG, c.L.r[2] * DEG));
    const inv = F.mat(new Float32Array(16), F.inv(F.make(), GL)), mv = t => { const q = []; for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) q.push(inv[a] * t[k] + inv[4 + a] * t[k + 1] + inv[8 + a] * t[k + 2] + inv[12 + a]); return q; };
    const sd = field(s.body.concat(extra).map(mv), c.L.p.map(v => v - 0.13), c.L.p.map(v => v + 0.13), 0.0025, 0.02);
    const L = new Grasp(0, sd).fit({ p: c.L.p, r: c.L.r, f: c.L.f, was: (V.FIT[id] || {}).L, trig: null, free: 0.03, starts: c.L.abs ? [[0, -0.012, 0.008], [-0.006, 0.004, -0.008]] : null });
    o.L = L; show('left', L);
  }
}

/* ---- stations: the hand on a piece that it takes out or works with (st entries with fit: 1); only that piece counts ---- */
for (const id of ids.filter(i => out[i])) {
  const c = V.ARMS[id], md = models[c.model];
  for (const n in c.st || {}) {
    const d = c.st[n], t0 = Date.now(); if (!d.fit || !wants(id, n)) continue;
    const names = [].concat(d.on), i = md.sock[d.on] !== undefined ? md.sock[d.on] : md.nodes.findIndex(q => names.includes(q.name));
    if (i < 0) { console.log(id + ' ' + n + ': no node ' + d.on); continue; }
    const P = Rig.pose(md, null, 0, new Float32Array(md.nodes.length * 16)), at = F.from(F.make(), P, i * 16);
    let r = i; while (d.of && r >= 0 && ![].concat(d.of).includes(md.nodes[r].name)) r = md.nodes[r].p;
    if (d.of && r < 0) r = md.nodes.findIndex(q => [].concat(d.of).includes(q.name));
    const under = j => { while (j >= 0) { if (j === r) return true; j = md.nodes[j].p; } return false; };
    const s = shape({ nodes: md.nodes.map((q, j) => under(j) ? q : Object.assign({}, q, { m: [] })), meshes: md.meshes, clips: {} }, F.inv(F.make(), at));
    const sd = field(s.body, d.p.map(v => v - 0.13), d.p.map(v => v + 0.13), 0.0025, 0.02), q = new Grasp(d.hand === 'R' ? 1 : 0, sd).fit({ p: d.p, r: d.r, f: d.f || 'pinch', was: ((V.FIT[id] || {}).st || {})[n], trig: null, free: d.free || 0.02, tips: d.at === 'pinch' });
    (out[id].st = out[id].st || {})[n] = q;
    console.log(`${id} ${n}: p [${q.p.map(v => v.toFixed(4))}] r [${q.r.map(v => v.toFixed(1))}] palm gap ${(q.touch.palm * 1000).toFixed(1)} fingers ${q.touch.fingers.map(v => (v * 1000).toFixed(1))} thumb ${(q.touch.thumb * 1000).toFixed(1)} mm, ${Date.now() - t0} ms`);
  }
}

/* ---- things from the belt in the left hand ---- */
for (const u of ids.filter(i => things.includes(i))) {
  const d = V.BELT[u].hold, md = models[V.BELT[u].model], t0 = Date.now();
  if (!md) { console.log(u + ': no model ' + V.BELT[u].model); continue; }
  const i = md.sock && md.sock.GripR, s = shape(md, i === undefined ? F.make() : F.inv(F.make(), F.from(F.make(), Rig.pose(md, null, 0, new Float32Array(md.nodes.length * 16)), i * 16)));
  const q = new Grasp(0, field(s.body, d.p.map(v => v - 0.13), d.p.map(v => v + 0.13), 0.0025, 0.02)).fit({ p: d.p, r: d.r, f: d.f, was: (V.FIT[u] || {}).L, trig: null, free: 0.02, tips: d.at === 'pinch' });
  out[u] = { L: q };
  console.log(`${u}: p [${q.p.map(v => v.toFixed(4))}] r [${q.r.map(v => v.toFixed(1))}] palm gap ${(q.touch.palm * 1000).toFixed(1)} fingers ${q.touch.fingers.map(v => (v * 1000).toFixed(1))} thumb ${(q.touch.thumb * 1000).toFixed(1)} mm, ${Date.now() - t0} ms`);
}

/* ------------------------------------------------------------ write */

const n1 = v => +(+v).toFixed(1), n4 = v => +(+v).toFixed(4), deg = a => Array.from(a).map((v, i) => i >= 13 && i < 22 ? +v.toFixed(2) : Math.round(v / DEG));
/** What is stored for a weapon: the old hands and stations with the new ones in their places. */
const stored = (old, o, id) => {
  const e = r => Object.assign({ p: r.p.map(n4), r: r.r.map(n1), g: deg(r.g) }, r.ready ? { ready: r.ready.map(Math.round), shoot: r.shoot.map(Math.round) } : {}), q = parts[id] ? Object.assign({}, old) : {};
  ['R', 'L'].forEach(h => { if (o[h] && wants(id, h)) q[h] = e(o[h]); });
  for (const n in o.st || {}) if (wants(id, n)) q.st = Object.assign({}, q.st, { [n]: e(o.st[n]) });
  return q;
};
const line = o => JSON.stringify(o).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ').replace(/\{/g, '{ ').replace(/\}/g, ' }');
if (write) {
  const f = js('viewposes.js'), src = fs.readFileSync(f, 'utf8'), a = src.indexOf('/* fit:begin */'), b = src.indexOf('/* fit:end */');
  const old = V.FIT || {}, rows = Object.keys(V.ARMS).concat(things).map(id => out[id] || old[id] ? `  ${id}: ${line(out[id] ? stored(old[id], out[id], id) : old[id])}` : null).filter(Boolean);
  if (a < 0 || b < 0) throw new Error('viewposes.js has no fit block');
  fs.writeFileSync(f, src.slice(0, a) + '/* fit:begin */\nvar FIT = {\n' + rows.join(',\n') + '\n};\n' + src.slice(b));
  console.log('written: ' + f);
}
