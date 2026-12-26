// ─────────────────────────────────────────────────────────────
// terrain.js — the mountain as pure maths (no three.js).
//
// One descent is 5 km long and drops about 1,400 m: a summit
// ridge above the clouds, an open bowl over the lake, a spruce
// forest, the village, then a floodlit night piste. After that
// the mountain repeats. Physics, scenery, entities, cameras and
// sound all ask this file where the snow is.
//
//   x  across the hill, +x is the rider's right
//   y  up
//   z  along the hill; the rider travels toward −z
//   s  = −z, metres ridden from the start gate
//   d  = x − courseX(z), metres right of the piste centre line
//   e  = |d| − pisteHalf(z), metres beyond the groomed edge
// ─────────────────────────────────────────────────────────────
import { smoothstep, hash } from './config.js';
import { ZONES, ZONE_LEN } from './zones.js';

export const LOOP = ZONES.length * ZONE_LEN;
const TAU = Math.PI * 2;

export function loopS(s) { const u = s % LOOP; return u < 0 ? u + LOOP : u; }

// 1 in the heart of zone i (0…4), easing to 0 across its borders
export function zoneWeight(i, s) {
  let u = loopS(s);
  const a = i * ZONE_LEN, b = a + ZONE_LEN;
  if (i === 0 && u > LOOP - 200) u -= LOOP;
  if (i === ZONES.length - 1 && u < 200) u += LOOP;
  return smoothstep(a - 120, a + 160, u) * (1 - smoothstep(b - 160, b + 120, u));
}

// ---------- the piste centre line: long S-bends ----------
const BEND0 = 70;               // the first 70 m run straight off the summit
const B1 = 26, K1 = 1 / 80;     // main swing: ±26 m every 500 m
const B2 = 6, K2 = 1 / 41;      // a second rhythm so no two bends match
let _cx = 0, _curv = 0;
function course(s) {
  if (s <= BEND0) { _cx = 0; _curv = 0; return 0; }
  const r = smoothstep(BEND0, 300, s);
  const a = (s - BEND0) * K1, b = (s - BEND0) * K2;
  const sa = Math.sin(a), sb = Math.sin(b);
  _cx = r * (B1 * sa + B2 * sb);
  _curv = -r * (B1 * K1 * K1 * sa + B2 * K2 * K2 * sb);   // d²x/ds², close enough once the bends are in
  return _cx;
}
export function courseX(z) { return course(-z); }
// metres the piste moves right for every metre ridden downhill
export function courseSlope(z) { const s = -z; return (course(s + 1) - course(s - 1)) * 0.5; }
// how hard the piste is bending (1/m); positive bends to the rider's right
export function courseCurv(z) { course(-z); return _curv; }

// half-width of the groomed corridor (m): 30–44 m pistes, pinched in the forest
export function pisteHalf(z) {
  const s = -z;
  return 19 + 3 * Math.sin(s / 173 + 0.7) - 4 * zoneWeight(2, s);
}

// ---------- the long profile: pitches and benches ----------
// gradient = M0 ± a slow swing over the whole descent ± two shorter rhythms:
// from about 9° on the flats to 23° on the steeps, 16° on average.
const M0 = 0.285, M1 = 0.035;
const G1 = 0.06, Q1 = TAU / 640;
const G2 = 0.035, Q2 = TAU / 247, F2 = 0.5;
function baseProfile(s) {
  return -(M0 * s
    + M1 * (LOOP / TAU) * Math.sin(TAU * (s - 250) / LOOP)
    + (G1 / Q1) * Math.sin(Q1 * s)
    + (G2 / Q2) * Math.sin(Q2 * s + F2));
}
const E0 = baseProfile(0);
// the summit is a rounded dome: flat enough to stand on, falling away behind
function summitProfile(s) { return E0 - 0.10 * s - (s < 0 ? 0.0020 : 0.0012) * s * s; }
function centreline(s) {
  if (s >= 70) return baseProfile(s);
  const p = summitProfile(s);
  return s <= 0 ? p : p + (baseProfile(s) - p) * smoothstep(0, 70, s);
}

// ---------- knolls: where the piste rolls over and a fast skier flies ----------
// Each is a bench that eases the slope, then a break into a steeper pitch.
// On the marked hit line the break is sharp (a shaped lip); beside it the
// roll is gentle enough to stay on the snow. The numbers are balanced so a
// knoll adds no net height: 20·0.096 = 24·0.08 and 4.5·0.11 = 5.5·0.09.
export const KNOLL = { first: 310, spacing: 330, jitter: 90, reach: 170 };
const KA = 0.096, KLA = 20, KOA = 24;
const KB = 0.080, KLB = 24, KOB = 26;
const KA2 = 0.11, KLA2 = 4.5, KOA2 = 5;
const KB2 = 0.09, KLB2 = 5.5, KOB2 = 6;
const _knolls = new Map();
export function knollInfo(i) {
  let k = _knolls.get(i);
  if (k) return k;
  const r = hash(i * 7.31 + 3.1), r2 = hash(i * 3.17 + 9.7), r3 = hash(i * 5.91 + 1.3), r4 = hash(i * 2.13 + 6.6);
  const s = KNOLL.first + i * KNOLL.spacing + (r - 0.5) * KNOLL.jitter;
  const side = i === 0 ? 0 : r3 < 0.34 ? -1 : r3 < 0.67 ? 0 : 1;
  k = {
    i, s, z: -s,
    size: 0.8 + r2 * 0.45,          // scales the bench and the pitch behind it
    kick: i === 0 ? 0.85 : 0.75 + r4 * 0.55,   // how sharp the lip is on the hit line
    side,                           // −1 left, 0 centre, 1 right of the piste
    d0: side * 0.42 * pisteHalf(-s),
    hitHalf: 5.5,                   // full lip within ±5.5 m of d0, gone by ±11 m
  };
  if (_knolls.size > 400) _knolls.clear();
  _knolls.set(i, k);
  return k;
}
// index of the knoll nearest to z (never negative)
export function knollNear(z) {
  return Math.max(0, Math.round((-z - KNOLL.first) / KNOLL.spacing));
}
// Is (x, z) on a knoll's hit line — the strip a rider takes off from, flies
// over and lands on? The strip is the lip's full width plus `pad` metres each
// side, from `before` metres above the break to `after` metres below it.
// Nothing should be put down there.
export function onHitLine(x, z, before = 70, after = 80, pad = 0) {
  const s = -z, d = x - course(s), i0 = knollNear(z);
  for (let i = Math.max(0, i0 - 1); i <= i0 + 1; i++) {
    const k = knollInfo(i), u = s - k.s;
    if (u >= -before && u <= after && Math.abs(d - k.d0) <= k.hitHalf + pad) return true;
  }
  return false;
}
// The lane (metres right of the centre line) nearest to `d` that is off every
// hit line between z0 and z1 (z0 uphill): d itself where nothing is in the
// way, else just beside the strip, on the side nearer to d — or on the other
// side where that one would lie beyond ±lim.
export function laneOffHitLine(d, z0, z1, pad = 0, lim = Infinity, before = 70, after = 80) {
  const s0 = -z0, s1 = -z1;
  for (let i = Math.max(0, knollNear(z0) - 1); i <= knollNear(z1) + 1; i++) {
    const k = knollInfo(i), w = k.hitHalf + pad, off = d - k.d0;
    if (s1 < k.s - before || s0 > k.s + after || Math.abs(off) > w) continue;
    const side = off < 0 ? -1 : 1;
    d = k.d0 + side * (w + 0.01);
    if (Math.abs(d) > lim) d = k.d0 - side * (w + 0.01);
  }
  return d;
}
function knolls(s, d) {
  const i0 = Math.round((s - KNOLL.first) / KNOLL.spacing);
  let h = 0;
  for (let i = Math.max(0, i0 - 1); i <= i0 + 1; i++) {
    const k = knollInfo(i), u = s - k.s;
    if (u < -KNOLL.reach || u > KNOLL.reach) continue;
    h += k.size * (KA * KLA * Math.tanh((u + KOA) / KLA) - KB * KLB * Math.tanh((u - KOB) / KLB));
    const dd = Math.abs(d - k.d0);
    if (dd < k.hitHalf * 2 && u > -40 && u < 48) {
      const w = 1 - smoothstep(k.hitHalf, k.hitHalf * 2, dd);
      h += w * k.kick * (KA2 * KLA2 * Math.tanh((u + KOA2) / KLA2) - KB2 * KLB2 * Math.tanh((u - KOB2) / KLB2));
    }
  }
  return h;
}

// ---------- beside the piste ----------
// How the mountain falls away (−) or climbs (+) on each side, every 500 m of
// the descent: a ridge above the clouds, then the lake on the right, a gully
// through the forest, the village shelf, and the valley lights on the right.
const SIDE_L = [-0.9, -0.7, 0.8, 1.0, 0.6, 0.7, 0.5, 0.3, 0.9, 0.4];
const SIDE_R = [-1.0, -0.9, -0.8, -0.6, 0.5, 0.7, -0.3, 0.2, -0.5, -0.8];
// sgn −1 = the rider's left, +1 = right. Returns −1 (drops away) … +1 (climbs).
export function sideAt(z, sgn) {
  const arr = sgn < 0 ? SIDE_L : SIDE_R;
  const u = loopS(-z) / 500, i = Math.floor(u), f = u - i;
  const a = arr[i % 10], b = arr[(i + 1) % 10];
  return a + (b - a) * f * f * (3 - 2 * f);
}
function relief(e, side) {
  const u = e - 10;
  if (u <= 0) return 0;
  const ease = u * u / (u + 12);
  return side > 0 ? side * 0.26 * ease : side * (0.20 * ease + 0.0011 * u * u);
}
function lumps(x, z) {
  return 1.9 * Math.sin(x * 0.043 + z * 0.021 + 1.3) * Math.sin(z * 0.037 - x * 0.011)
    + 0.55 * Math.sin(x * 0.19 + z * 0.07) * Math.sin(z * 0.13 + 1.7)
    + 0.16 * Math.sin(x * 0.61 + 0.4 * Math.sin(z * 0.31)) * Math.sin(z * 0.53);
}

const BANK = 11.5;                 // bends are banked up to about 5°
export const BOUNDS = 80;          // metres beyond the piste edge where the ski area ends

export function heightAt(x, z) {
  const s = -z;
  const d = x - course(s), curv = _curv;
  const e = Math.abs(d) - pisteHalf(z);
  let h = centreline(s) + knolls(s, d);
  if (curv !== 0) h -= BANK * curv * d * (1 - smoothstep(4, 30, e));
  if (e > 0) {
    h += smoothstep(0, 16, e) * lumps(x, z);
    h += relief(e, sideAt(z, d < 0 ? -1 : 1));
  }
  return h;
}

// surface normal (unit, y up) into out = {x, y, z}
export function normalAt(x, z, out) {
  const E = 0.6;
  const dx = heightAt(x + E, z) - heightAt(x - E, z);
  const dz = heightAt(x, z + E) - heightAt(x, z - E);
  const nx = -dx, ny = 2 * E, nz = -dz;
  const l = 1 / Math.hypot(nx, ny, nz);
  out.x = nx * l; out.y = ny * l; out.z = nz * l;
  return out;
}

// rise per metre travelled in the direction `heading` (0 = straight down the
// hill, positive = toward the rider's right). Negative means going downhill.
export function slopeAlong(x, z, heading) {
  const E = 0.75, sx = Math.sin(heading), cz = -Math.cos(heading);
  return (heightAt(x + sx * E, z + cz * E) - heightAt(x - sx * E, z - cz * E)) / (2 * E);
}

// gradient of the piste centre line at z, as a positive tangent (0.29 ≈ 16°)
export function pitchAt(z) {
  const s = -z;
  return (centreline(s - 1) + knolls(s - 1, 1e6) - centreline(s + 1) - knolls(s + 1, 1e6)) * 0.5;
}

// ---------- what the snow is like at a point ----------
//   d, e, half   as defined at the top of the file
//   groomed      1 on corduroy … 0 off it
//   depth        metres of soft snow on top (0 on the piste)
//   hard         0 … 1, wind-scoured or refrozen: fast, and it holds an edge badly
const SURF = { d: 0, e: 0, half: 0, groomed: 1, depth: 0, hard: 0 };
export function surfaceAt(x, z, out = SURF) {
  const s = -z;
  const d = x - course(s), half = pisteHalf(z), e = Math.abs(d) - half;
  const groomed = 1 - smoothstep(-0.5, 2.5, e);
  const off = smoothstep(0.5, 9, e);
  const ridge = zoneWeight(0, s), forest = zoneWeight(2, s), village = zoneWeight(3, s), night = zoneWeight(4, s);
  const drift = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.043) * Math.sin(z * 0.071 - x * 0.03);
  const patch = smoothstep(0.62, 0.9, 0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.047) * Math.sin(z * 0.09 + x * 0.05));
  out.d = d; out.e = e; out.half = half; out.groomed = groomed;
  out.depth = off * (0.24 + 0.2 * forest + 0.06 * night + 0.1 * drift) * (1 - 0.8 * ridge);
  out.hard = Math.min(1, off * ridge * 0.85 + groomed * patch * (0.2 * village + 0.55 * night));
  return out;
}

// ---------- the gondola line: dead straight, as lift lines are ----------
// It runs down the rider's left; the piste swings toward it and away again.
export const LIFT = {
  x: -(B1 + B2 + 23 + 13),   // 13 m clear of the piste at its nearest
  span: 150,                 // tower to tower
  towerH: 15,                // rope height at a tower
  sag: 3.5,                  // mid-span sag
  cabinGap: 75,              // cabin to cabin
  speed: 6,                  // m/s rope speed
};
export function liftTowerZ(i) { return -(60 + i * LIFT.span); }

// ---------- floodlights ----------
// One line of 12 m masts down the rider's left through the last zone, a mast
// every 40 m, 2.75 m beyond the groomed edge, lamps aimed across the piste.
export const MAST = { gap: 40, side: -1, out: 2.75, lampH: 11.6, height: 12 };
export function hasMast(i) { const u = loopS(i * MAST.gap); return i > 0 && u >= 4 * ZONE_LEN - 5 && u <= 5 * ZONE_LEN - 60; }
// where the lamps of mast i are, into out = {x, y, z}
export function mastAt(i, out) {
  const z = -i * MAST.gap;
  out.x = courseX(z) + MAST.side * (pisteHalf(z) + MAST.out);
  out.z = z;
  out.y = heightAt(out.x, z) + MAST.lampH;
  return out;
}

// ---------- barriers ----------
// Where the piste bends hard, its outer edge is fenced: in stretches of 20 m,
// a little way beyond the groomed snow. Stretch j runs from s = 20 j to 20 (j + 1).
export const BARRIER = { gap: 20, out: 3.2, height: { net: 2, paling: 1.2, rail: 1.1 } };
const BARRIER_KIND = ['net', 'paling', 'net', 'rail', 'net'];
// the side it stands on: −1 left, +1 right, 0 none
export function barrierSide(j) {
  const c = courseCurv(-(j + 0.5) * BARRIER.gap);
  return j < 4 || Math.abs(c) < 1 / 230 ? 0 : c > 0 ? -1 : 1;
}
export function barrierKind(j) { return BARRIER_KIND[Math.floor(loopS((j + 0.5) * BARRIER.gap) / ZONE_LEN)]; }
// metres beyond the piste edge where stretch j stands: behind the floodlights where there are any
export function barrierOut(j) { return barrierSide(j) === MAST.side && loopS(j * BARRIER.gap) >= 4 * ZONE_LEN ? 4.4 : BARRIER.out; }
// the same for a point z down the hill, or Infinity if `side` is open there
export function barrierAt(z, side) {
  const j = Math.floor(-z / BARRIER.gap);
  return barrierSide(j) === side ? barrierOut(j) : Infinity;
}

// ---------- solid things ----------
// What one can run into is round, { x, z, r, top }, or a box, { x, z, w, d, c, s, r, top }:
// half its width and depth, the cosine and sine of its yaw, r the circle round it.
// How far (x, z) is from the wall of one, negative inside; `out` becomes the way away from it.
export function wallOf(o, x, z, out) {
  const dx = x - o.x, dz = z - o.z;
  if (!o.w) { const l = Math.hypot(dx, dz); out.x = l ? dx / l : 1; out.z = l ? dz / l : 0; return l - o.r; }
  const a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c, qa = Math.abs(a) - o.w, qb = Math.abs(b) - o.d;
  const corner = qa > 0 && qb > 0, l = corner ? Math.hypot(qa, qb) : Math.max(qa, qb);
  const na = Math.sign(a || 1) * (corner ? qa / l : qa > qb ? 1 : 0), nb = Math.sign(b || 1) * (corner ? qb / l : qa > qb ? 0 : 1);
  out.x = na * o.c + nb * o.s; out.z = nb * o.c - na * o.s;
  return l;
}

// is (x, z) within `more` metres of a place in `list`, circles { x, z, r }, that is taken?
export function taken(list, x, z, more = 0) {
  for (const c of list) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + more) ** 2) return true;
  return false;
}
