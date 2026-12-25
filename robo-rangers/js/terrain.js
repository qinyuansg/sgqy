// ─────────────────────────────────────────────────────────────
// terrain — the archipelago's height fields (Earth + Moon),
// zones, ground layers, goo / lava / ice overlays and the
// textured PBR terrain mesh.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { WORLD, POI, NESTS, CARD_SPOTS, ISLES, ISLETS, RIVERS } from './config.js';
import { clamp, lerp, smooth, fbm, noise2, mulberry32, dist2, angleDelta } from './util.js';
import { GFX, LAYER, LAYERS } from './gfx.js';

const S = ISLES.storm.c, D = ISLES.dune.c, E = ISLES.ember.c, F = ISLES.frost.c, M = WORLD.MOON.c;

// ---------- fields ----------
function makeField(size, n, cx, cz) {
  const NV = n + 1;
  return { size, N: n, NV, cell: size / n, ox: cx - size / 2, oz: cz - size / 2, cx, cz, H: new Float32Array(NV * NV) };
}
export const EARTH = makeField(WORLD.SIZE, WORLD.N, 0, 0);
export const MOON = makeField(WORLD.MOON.SIZE, WORLD.MOON.N, M[0], M[1]);
const fieldFor = (x) => (x > 3000 ? MOON : EARTH);
export const onMoon = (x) => x > 3000;

export const LAKES = [
  { x: -94, z: -14, r: 27, level: 0 },
  { x: -248, z: 64, r: 23, level: 0 },
  { x: D[0] + 150, z: D[1] - 120, r: 26, level: 0 },       // canyon oasis
  { x: S[0] + 120, z: S[1] - 150, r: 30, level: 0 },       // marsh lagoon
];

function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function segT(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  return clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
}
export function riverDist(x, z) {
  let best = 1e9;
  for (const r of RIVERS) {
    if (x < -470 || x > 0 || z < -180 || z > 170) continue;
    for (let k = 0; k < r.pts.length - 1; k++) best = Math.min(best, segDist(x, z, r.pts[k], r.pts[k + 1]) - r.w * 0.5);
  }
  return best;
}
function coast(x, z, cx, cz, r, band, seed) {
  const d = Math.hypot(x - cx, z - cz);
  const wob = (fbm(x * 0.006 + 11.3 + seed, z * 0.006 - 4.2 + seed, 3) - 0.5) * 90;
  return 1 - smooth(r - band, r, d + wob);
}
function ridged(px, pz) {
  let v = 0, amp = 0.5, f = 1, w = 1;
  for (let o = 0; o < 4; o++) { let n = 1 - Math.abs(noise2(px * f, pz * f) * 2 - 1); n *= n; v += n * amp * w; w = clamp(n * 2, 0, 1); amp *= 0.5; f *= 2.1; }
  return v;
}

// ---------- island shapes ----------
function homeHeight(x, z) {
  const d = Math.hypot(x, z);
  const cd = dist2(x, z, POI.crater[0], POI.crater[1]);
  const md = dist2(x, z, POI.mountain[0], POI.mountain[1]);
  const wob = (fbm(x * 0.006 + 11.3, z * 0.006 - 4.2, 3) - 0.5) * 90;
  let m = 1 - smooth(WORLD.RADIUS - 85, WORLD.RADIUS, d + wob);
  m = Math.max(m, 1 - smooth(108, 132, cd), 1 - smooth(130, 172, md));
  if (m <= 0) return -12;
  let h = 5 + fbm(x * 0.007 + 3.1, z * 0.007 + 8.7, 4) * 15 + (fbm(x * 0.045, z * 0.045, 2) - 0.5) * 1.6;
  const fw = 1 - smooth(110, 230, dist2(x, z, -240, 10));
  h += fw * (fbm(x * 0.021, z * 0.021, 3) - 0.42) * 15;
  const dw = 1 - smooth(110, 215, dist2(x, z, 270, -40));
  const dune = Math.sin(x * 0.05 + fbm(x * 0.011, z * 0.011, 2) * 7) * 2.2;
  const mn = fbm(x * 0.013 + 40, z * 0.013 + 17, 3);
  const mesa = smooth(0.55, 0.585, mn) * 15 + smooth(0.66, 0.69, mn) * 9;
  h += dw * (dune + mesa);
  const ridge = 1 - Math.abs(fbm(x * 0.013 + 7, z * 0.013 + 3, 4) * 2 - 1);
  h += 84 * Math.exp(-(md * md) / (2 * 92 * 92)) * (0.74 + 0.38 * ridge);
  const rim = Math.exp(-Math.pow((cd - 80) / 15, 2)) * 27;
  const ang = Math.atan2(x - POI.crater[0], -(z - POI.crater[1]));
  const gate = 1 - smooth(0.2, 0.42, Math.abs(ang));
  h += rim * (1 - gate);
  h = lerp(h, 5.5, 1 - smooth(52, 76, cd));
  h = lerp(h, 6, gate * (1 - smooth(70, 120, cd)) * 0.9);
  // the river cuts a shallow valley down to sea level
  const rd = riverDist(x, z);
  if (rd < 34) { h = lerp(h, 1.5, (1 - smooth(4, 34, rd)) * 0.92); h = lerp(h, -1.5, 1 - smooth(-2.5, 3.5, rd)); }
  return lerp(-12, h, m);
}

function stormHeight(x, z) {
  const m = coast(x, z, S[0], S[1], 340, 85, 31);
  if (m <= 0) return -12;
  const lx = x - S[0], lz = z - S[1];
  let h = 2.6 + fbm(x * 0.012 + 70, z * 0.012 + 3, 3) * 5.5;
  const p = fbm(x * 0.017 + 9, z * 0.017 + 41, 3);
  const ch = Math.abs(fbm(x * 0.008 + 5, z * 0.008 + 77, 3) * 2 - 1);
  let wet = Math.max(smooth(0.43, 0.36, p), smooth(0.07, 0.03, ch));
  const sd = Math.hypot(lx + 60, lz + 70);
  const ridge = 1 - Math.abs(fbm(x * 0.02 + 7, z * 0.02 + 3, 4) * 2 - 1);
  const sp = Math.exp(-(sd * sd) / (2 * 66 * 66));
  wet *= 1 - smooth(0.04, 0.25, sp);
  h = lerp(h, -1.25, wet);
  h += 78 * sp * (0.72 + 0.4 * ridge);
  return lerp(-12, h, m);
}

function duneHeight(x, z) {
  const m = coast(x, z, D[0], D[1], 350, 85, 57);
  if (m <= 0) return -12;
  const lx = x - D[0], lz = z - D[1], d = Math.hypot(lx, lz);
  const dn = fbm(x * 0.011, z * 0.011, 2);
  let h = 4.5 + (Math.sin(x * 0.045 + dn * 7) * 0.5 + 0.5) * 8 * (0.45 + fbm(x * 0.004 + 3, z * 0.004, 2)) + fbm(x * 0.03, z * 0.03, 2) * 2;
  const pl = 1 - smooth(160, 205, d + (fbm(x * 0.012 + 20, z * 0.012 + 8, 3) - 0.5) * 70);
  const cut = Math.abs(fbm(x * 0.0065 + 13, z * 0.0065 + 29, 3) * 2 - 1);
  const canyon = smooth(0.045, 0.12, cut);
  const top = 36 + fbm(x * 0.02 + 3, z * 0.02 + 9, 3) * 8 + smooth(0.6, 0.7, fbm(x * 0.01 + 50, z * 0.01, 2)) * 12;
  const floor = 7 + fbm(x * 0.03, z * 0.03 + 7, 2) * 2;
  h = lerp(h, lerp(floor, top, canyon), pl);
  return lerp(-12, h, m);
}

/** lava weight on Ember Isle: rivers running down the cone + the caldera lake */
export function emberLava(x, z) {
  const lx = x - E[0] - 30, lz = z - E[1] + 20, d = Math.hypot(lx, lz);
  if (d > 262) return 0;
  let lava = 1 - smooth(26, 40, d);
  const ang = Math.atan2(lz, lx);
  for (const a0 of [0.6, 2.7, 4.5]) {
    const da = Math.abs(angleDelta(ang, a0 + Math.sin(d * 0.022 + a0) * 0.3));
    const w = 9 / Math.max(d, 30);
    lava = Math.max(lava, (1 - smooth(w * 0.45, w, da)) * smooth(34, 52, d) * (1 - smooth(215, 258, d)));
  }
  return lava;
}
function emberHeight(x, z) {
  const m = coast(x, z, E[0], E[1], 330, 80, 83);
  if (m <= 0) return -12;
  const lx = x - E[0] - 30, lz = z - E[1] + 20, d = Math.hypot(lx, lz);
  let h = 3.5 + fbm(x * 0.01 + 5, z * 0.01 + 60, 3) * 7;
  const ridge = 1 - Math.abs(fbm(x * 0.016 + 7, z * 0.016 + 3, 4) * 2 - 1);
  const cone = Math.pow(clamp(1 - d / 235, 0, 1), 1.55);
  h += 150 * cone * (0.82 + 0.34 * ridge * (1 - cone));
  h = lerp(h, 90 + fbm(x * 0.05, z * 0.05, 2) * 1.5, 1 - smooth(28, 50, d));
  h -= emberLava(x, z) * 2.4 * smooth(40, 60, d);
  return lerp(-12, h, m);
}

function frostHeight(x, z) {
  const m = coast(x, z, F[0], F[1], 350, 85, 101);
  if (m <= 0) return -12;
  const lx = x - F[0], lz = z - F[1];
  let h = 4 + fbm(x * 0.009 + 33, z * 0.009 + 71, 3) * 10;
  const r1 = ridged(x * 0.0062 + 3, z * 0.0062 + 9);
  const p1 = Math.exp(-((lx + 50) ** 2 + (lz + 70) ** 2) / (2 * 108 * 108)), p2 = Math.exp(-((lx - 125) ** 2 + (lz - 5) ** 2) / (2 * 78 * 78));
  h += (170 * p1 + 112 * p2) * (0.42 + 0.9 * r1);
  return lerp(-12, h, m);
}

const MOON_CRATERS = [];
{
  const rng = mulberry32(1969);
  let guard = 0;
  while (MOON_CRATERS.length < 30 && guard++ < 600) {
    const x = (rng() - 0.5) * 700, z = (rng() - 0.5) * 700, r = 10 + rng() * rng() * 44;
    if (Math.hypot(x, z) < 86 + r || Math.hypot(x, z - 190) < 40 + r) continue;
    if (MOON_CRATERS.some((c) => Math.hypot(c.x - x, c.z - z) < (c.r + r) * 0.8)) continue;
    MOON_CRATERS.push({ x, z, r, depth: r * (0.16 + rng() * 0.12) });
  }
}
function moonHeight(x, z) {
  const lx = x - M[0], lz = z - M[1], d = Math.hypot(lx, lz);
  let h = 9 + fbm(lx * 0.008 + 5, lz * 0.008 + 9, 4) * 18 + fbm(lx * 0.05, lz * 0.05, 2) * 1.3;
  for (const c of MOON_CRATERS) {
    const q = Math.hypot(lx - c.x, lz - c.z) / c.r;
    if (q < 1.7) h += (q < 1 ? (q * q - 1) * c.depth : 0) + Math.exp(-((q - 1) ** 2) / 0.035) * c.depth * 0.4;
  }
  h += smooth(330, 400, d) * 70 * (0.6 + ridged(lx * 0.01, lz * 0.01));          // ring of mountains
  return Math.max(h, 1.2);
}

function earthNatural(x, z) {
  let h = -24 - fbm(x * 0.004 + 91, z * 0.004 + 17, 2) * 12;
  if (x * x + z * z < 570 * 570) h = Math.max(h, homeHeight(x, z));
  if (dist2(x, z, S[0], S[1]) < 400) h = Math.max(h, stormHeight(x, z));
  if (dist2(x, z, D[0], D[1]) < 410) h = Math.max(h, duneHeight(x, z));
  if (dist2(x, z, E[0], E[1]) < 390) h = Math.max(h, emberHeight(x, z));
  if (dist2(x, z, F[0], F[1]) < 410) h = Math.max(h, frostHeight(x, z));
  for (const [ix, iz, r] of ISLETS) {
    const d = dist2(x, z, ix, iz);
    if (d < r + 14) h = Math.max(h, lerp(-12, 3.2 + fbm(x * 0.05, z * 0.05, 2) * 3.2, 1 - smooth(r * 0.4, r, d + (noise2(x * 0.06, z * 0.06) - 0.5) * 14)));
  }
  return h;
}
const natural = (x, z) => (x > 3000 ? moonHeight(x, z) : earthNatural(x, z));

// ---------- stamps: flat pads, roads and basins pressed into the terrain ----------
const STAMPS = [];
export const DOCKS = {};
/** pier decks (walkable surfaces above the sea): { x0, z0, ca, sa, len, y } */
export const DECKS = [];
export const DECK_Y = 1.1, PIER_SEG = 4, PIER_N = 9;
function buildStamps() {
  STAMPS.length = 0; DECKS.length = 0;
  const flat = (x, z, r, f, h) => STAMPS.push({ kind: 'c', x, z, r, f, h: h ?? Math.max(4, natural(x, z)) });
  flat(POI.base[0], POI.base[1], 52, 36, 8);
  STAMPS.push({ kind: 's', a: POI.runway[0], b: POI.runway[1], r: 12, f: 18, h: 8 });
  flat(POI.rocket[0], POI.rocket[1], 13, 14, 8);
  for (const n of NESTS) {
    const peak = n.id === 's2';
    flat(n.pos[0], n.pos[1], peak ? 20 : 15, peak ? 26 : 20, peak ? 76 : Math.max(4, natural(n.pos[0], n.pos[1])));
  }
  for (const c of CARD_SPOTS) if (c.pos && c.tower) flat(c.pos[0], c.pos[1], 6, 9);
  for (const k in POI.arenas) { const a = POI.arenas[k]; flat(a[0], a[1], a[2], k === 'storm' ? 16 : 30, a[3]); }
  flat(POI.moonLanding[0], POI.moonLanding[1], 22, 24, 10);
  // a ramp up the Storm Spire into its crown
  STAMPS.push({ kind: 'r', a: [S[0] + 62, S[1] - 34], b: [POI.arenas.storm[0] + 34, POI.arenas.storm[1] + 6], ha: Math.max(3, natural(S[0] + 62, S[1] - 34)), hb: 44, r: 6.5, f: 12 });
  // docks: walk out from the island centre until the sea, then build a stone jetty with a mooring beside it
  for (const id in POI.docks) {
    const isle = ISLES[id], a = POI.docks[id], ca = Math.cos(a), sa = Math.sin(a);
    let r = isle.r * 0.45;
    while (r < isle.r + 120 && natural(isle.c[0] + ca * (r + 5), isle.c[1] + sa * (r + 5)) > 0.4) r += 2.5;
    const sx = isle.c[0] + ca * r, sz = isle.c[1] + sa * r, tip = [sx + ca * 34, sz + sa * 34];
    DOCKS[id] = { id, x: sx, z: sz, ca, sa, land: [sx - ca * 20, sz - sa * 20], tip, boat: [tip[0] - ca * 9 - sa * 11, tip[1] - sa * 9 + ca * 11] };
    // a real pier: the beach slopes down to deck height, the deck then runs out over open water on piles
    const deck = { x0: sx + ca, z0: sz + sa, ca, sa, len: PIER_SEG * PIER_N, y: DECK_Y };
    DOCKS[id].deck = deck; DECKS.push(deck);
    flat(sx - ca * 20, sz - sa * 20, 12, 16, 2.6);
    STAMPS.push({ kind: 'r', a: [sx - ca * 12, sz - sa * 12], b: [sx + ca * 3, sz + sa * 3], ha: 2.5, hb: DECK_Y - 0.12, r: 3.4, f: 6 });
    STAMPS.push({ kind: 'r', a: [sx + ca * 4, sz + sa * 4], b: [sx + ca * 20, sz + sa * 20], ha: DECK_Y - 0.5, hb: -2.6, r: 1.2, f: 7 });
    if (id === 'home') {
      // Sunport: a terrace beside the harbour for the shell tower
      const tx = sx - ca * 34 - sa * 30, tz = sz - sa * 34 + ca * 30;
      DOCKS[id].tower = [tx, tz]; flat(tx, tz, 15, 16, clamp(natural(tx, tz), 3.4, 7.5));
    }
    STAMPS.push({ kind: 'c', x: DOCKS[id].boat[0], z: DOCKS[id].boat[1], r: 4.5, f: 3, h: -3.6 });
  }
}

function finalHeight(x, z) {
  let h = natural(x, z);
  for (const s of STAMPS) {
    if (s.kind === 'c') {
      const dx = x - s.x, dz = z - s.z, rr = s.r + s.f;
      if (dx > rr || dx < -rr || dz > rr || dz < -rr) continue;
      const d = Math.hypot(dx, dz);
      if (d < rr) h = lerp(h, s.h, 1 - smooth(s.r, rr, d));
    } else {
      const d = segDist(x, z, s.a, s.b);
      if (d < s.r + s.f) h = lerp(h, s.kind === 'r' ? lerp(s.ha, s.hb, segT(x, z, s.a, s.b)) : s.h, 1 - smooth(s.r, s.r + s.f, d));
    }
  }
  if (x < 3000) for (const l of LAKES) {
    const d = dist2(x, z, l.x, l.z);
    if (d < l.r + 26) {
      h = lerp(h, l.level + 1.1, 1 - smooth(l.r + 4, l.r + 26, d));
      h = lerp(h, l.level - 3.2, 1 - smooth(l.r * 0.35, l.r + 2, d));
    }
  }
  return h;
}

// ---------- sampling ----------
/** bare terrain height (no piers) */
export function groundAt(x, z) {
  const f = x > 3000 ? MOON : EARTH, N = f.N, NV = f.NV, H = f.H;
  const gx = clamp((x - f.ox) / f.cell, 0, N - 0.0001), gz = clamp((z - f.oz) / f.cell, 0, N - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const i = iz * NV + ix;
  const h00 = H[i], h10 = H[i + 1], h01 = H[i + NV], h11 = H[i + NV + 1];
  if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
/** walkable surface: the terrain, or a pier deck where one stands above it */
export function heightAt(x, z) {
  const g = groundAt(x, z);
  if (x > 3000) return g;
  for (let i = 0; i < DECKS.length; i++) {
    const d = DECKS[i], dx = x - d.x0, dz = z - d.z0;
    if (dx > 44 || dx < -44 || dz > 44 || dz < -44) continue;
    const along = dx * d.ca + dz * d.sa; if (along < -0.4 || along > d.len + 0.4) continue;
    const lat = dz * d.ca - dx * d.sa; if (lat > 1.95 || lat < -1.95) continue;
    return g > d.y ? g : d.y;
  }
  return g;
}
/** pier rails: keep a circle on the deck between the handrails. Mutates p; y = feet height. Returns true on contact */
export function deckRails(p, r, y) {
  for (let i = 0; i < DECKS.length; i++) {
    const d = DECKS[i], dx = p.x - d.x0, dz = p.z - d.z0;
    if (dx > 44 || dx < -44 || dz > 44 || dz < -44) continue;
    const along = dx * d.ca + dz * d.sa; if (along < 0.6 || along > d.len + 0.3) continue;
    const lat = dz * d.ca - dx * d.sa, al = Math.abs(lat);
    if (al > 2.25 + r || y > d.y + 0.95 || y < d.y - 1.4) continue;          // clear of the rail, above it (a jump), or down in the water
    const lim = 1.72 - r;
    if (al <= lim) return false;
    const want = al < 1.86 ? Math.sign(lat || 1) * lim : Math.sign(lat) * (2.02 + r), k = want - lat;
    p.x += -d.sa * k; p.z += d.ca * k;
    return true;
  }
  return false;
}
export function normalAt(x, z, out) {
  const e = 2.2;
  const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}
/** sea level, or far below ground where there is no sea (the Moon) */
export const waterLevel = (x) => (x > 3000 ? -1e4 : 0);

export function isleAt(x, z) {
  if (x > 3000) return 'moon';
  if (x * x + z * z < 540 * 540) return 'home';
  if (dist2(x, z, S[0], S[1]) < 400) return 'storm';
  if (dist2(x, z, D[0], D[1]) < 410) return 'dune';
  if (dist2(x, z, E[0], E[1]) < 390) return 'ember';
  if (dist2(x, z, F[0], F[1]) < 410) return 'frost';
  return null;
}
/** which island's weather and travel region a point belongs to (wider than the land itself) */
export function regionAt(x, z) {
  if (x > 3000) return 'moon';
  let best = 'home', bd = Math.hypot(x, z) - 60;
  for (const id of ['storm', 'dune', 'ember', 'frost']) { const d = dist2(x, z, ISLES[id].c[0], ISLES[id].c[1]); if (d < bd) { bd = d; best = id; } }
  return best;
}

const SEEDS = [['forest', -240, 10], ['desert', 270, -40], ['snow', 0, -270], ['meadow', 0, 60], ['meadow', -150, 230], ['meadow', 170, 220], ['meadow', 40, -90]];
export function zoneAt(x, z) {
  if (x > 3000) return 'moon';
  if (x * x + z * z < 540 * 540) {
    if (dist2(x, z, POI.crater[0], POI.crater[1]) < 104) return 'crater';
    if (dist2(x, z, POI.base[0], POI.base[1]) < 88) return 'home';
    if (groundAt(x, z) < -2.5 && Math.hypot(x, z) > 380) return 'sea';
    const jx = x + (noise2(x * 0.02, z * 0.02) - 0.5) * 50, jz = z + (noise2(x * 0.02 + 50, z * 0.02 + 50) - 0.5) * 50;
    let best = 'meadow', bd = 1e9;
    for (const s of SEEDS) { const d = dist2(jx, jz, s[1], s[2]); if (d < bd) { bd = d; best = s[0]; } }
    return best;
  }
  let d = dist2(x, z, S[0], S[1]);
  if (d < 400) return groundAt(x, z) < -3 && d > 300 ? 'sea' : dist2(x, z, S[0] - 60, S[1] - 70) < 100 ? 'spire' : 'marsh';
  d = dist2(x, z, D[0], D[1]);
  if (d < 410) return groundAt(x, z) < -3 && d > 300 ? 'sea' : d + (noise2(x * 0.02, z * 0.02) - 0.5) * 40 < 200 ? 'canyon' : 'dunes';
  d = dist2(x, z, E[0], E[1]);
  if (d < 390) return groundAt(x, z) < -3 && d > 290 ? 'sea' : dist2(x, z, E[0] + 30, E[1] - 20) < 170 ? 'volcano' : 'ash';
  d = dist2(x, z, F[0], F[1]);
  if (d < 410) return groundAt(x, z) < -3 && d > 300 ? 'sea' : groundAt(x, z) > 34 ? 'glacier' : 'taiga';
  if (groundAt(x, z) > 0.5) return 'islet';
  return 'sea';
}

// ---------- ground layers ----------
const W = new Float32Array(12);
const TINT = [1, 1, 1];
const L = LAYER;
function layersFor(x, z, h, ny, zone) {
  W.fill(0);
  let steep = 1 - smooth(0.62, 0.86, ny);
  const n1 = fbm(x * 0.03 + 3, z * 0.03 + 7, 2), n2 = noise2(x * 0.11, z * 0.11), n3 = fbm(x * 0.008 + 60, z * 0.008 + 20, 2);
  let rockL = L.rock, beachL = L.sand, beach = 1 - smooth(1.3, 3.5, h + (n2 - 0.5) * 1.3);
  let tr = 1, tg = 1, tb = 1;
  switch (zone) {
    case 'home': case 'meadow':
      W[L.grass] = 1; W[L.forest] = smooth(0.6, 0.8, n1) * 0.3;
      tr = 0.62 + n3 * 0.2; tg = 1.3 + n3 * 0.2; tb = 0.48; break;
    case 'forest':
      W[L.forest] = 0.3 + smooth(0.35, 0.6, n1) * 0.6; W[L.grass] = 1 - W[L.forest]; W[L.moss] = smooth(0.5, 0.75, n3) * 0.5;
      tr = 0.6; tg = 1.12; tb = 0.5; break;
    case 'desert':
      W[L.sand] = 1; W[L.dry] = smooth(0.5, 0.72, n1) * 0.8 + smooth(24, 30, h); rockL = L.mesa;
      tr = 1.45; tg = 1.12; tb = 0.78; break;
    case 'snow': {
      const s = smooth(11, 28, h + n1 * 9);
      W[L.snow] = s; W[L.grass] = (1 - s) * 0.75; W[L.rock] = (1 - s) * 0.25;
      tr = lerp(0.7, 1.05, s); tg = lerp(1.1, 1.07, s); tb = lerp(0.75, 1.12, s); break;
    }
    case 'crater': W[L.rock] = 0.55; W[L.basalt] = 0.45; rockL = L.basalt; beach = 0; tr = 0.85; tg = 0.72; tb = 1.05; break;
    case 'marsh': {
      const mud = 1 - smooth(0.6, 3.8, h + (n1 - 0.5) * 3);
      W[L.mud] = mud; W[L.moss] = (1 - mud) * 0.8; W[L.forest] = (1 - mud) * 0.2 + n2 * 0.15; beachL = L.mud;
      tr = 0.72; tg = 1.05; tb = 0.62; break;
    }
    case 'spire': W[L.moss] = 0.6 * (1 - smooth(30, 60, h)); W[L.rock] = 0.5; tr = 0.72; tg = 0.82; tb = 0.9; break;
    case 'dunes': W[L.sand] = 1; W[L.dry] = smooth(0.62, 0.78, n1) * 0.45; rockL = L.mesa; tr = 1.5; tg = 1.08; tb = 0.7; break;
    case 'canyon':
      W[L.dry] = 0.75; W[L.sand] = 0.35 * n1 + (1 - smooth(8, 12, h)) * 0.6; W[L.mesa] = smooth(22, 34, h) * 0.55; rockL = L.mesa;
      tr = 1.35; tg = 0.98; tb = 0.72; break;
    case 'ash': W[L.basalt] = 0.55 + n1 * 0.45; W[L.moon] = (1 - n1) * 0.55; rockL = L.basalt; beachL = L.basalt; tr = 1.75; tg = 1.6; tb = 1.55; break;
    case 'volcano': W[L.basalt] = 1; W[L.mesa] = smooth(0.55, 0.8, n1) * 0.25; rockL = L.basalt; beachL = L.basalt; tr = 1.9; tg = 1.55; tb = 1.4; break;
    case 'taiga': {
      const s = smooth(2.6, 8, h + n1 * 5);
      W[L.snow] = s; W[L.forest] = (1 - s) * 0.55; W[L.rock] = (1 - s) * 0.45;
      tr = lerp(0.8, 1.04, s); tg = lerp(0.9, 1.07, s); tb = lerp(0.85, 1.13, s); beachL = L.rock; break;
    }
    case 'glacier': W[L.snow] = 1; tr = 1.12; tg = 1.16; tb = 1.22; beach = 0; break;
    case 'moon': W[L.moon] = 1; W[L.rock] = smooth(0.58, 0.8, n1) * 0.35; beach = 0; tr = 1.0; tg = 0.99; tb = 0.97; break;
    case 'islet': W[L.sand] = 1; W[L.grass] = smooth(3.6, 5.2, h); tr = 1.0; tg = 1.15; tb = 0.8; break;
    default: W[L.sand] = 1;
  }
  if (zone === 'glacier' || zone === 'taiga' || zone === 'snow') steep = Math.max(0, steep - smooth(60, 120, h) * 0.15);
  const flatK = 1 - steep * 0.94;
  for (let i = 0; i < 12; i++) W[i] *= flatK;
  W[rockL] += steep * 1.5;
  if (beach > 0) {
    for (let i = 0; i < 12; i++) W[i] *= 1 - beach;
    W[beachL] += beach;
    const bt = beachL === L.sand ? [1.28, 1.2, 1.02] : [0.9, 0.9, 0.9];
    tr = lerp(tr, bt[0], beach); tg = lerp(tg, bt[1], beach); tb = lerp(tb, bt[2], beach);
  }
  if (steep > 0.2) { const k = smooth(0.2, 0.7, steep), rt = rockL === L.mesa ? [1.25, 1.0, 0.85] : rockL === L.basalt ? [1.7, 1.5, 1.45] : [0.92, 0.94, 1.0]; tr = lerp(tr, rt[0], k); tg = lerp(tg, rt[1], k); tb = lerp(tb, rt[2], k); }
  let sum = 0; for (let i = 0; i < 12; i++) sum += W[i];
  if (sum <= 0) { W[L.sand] = 1; sum = 1; }
  for (let i = 0; i < 12; i++) W[i] /= sum;
  const j = 0.92 + n2 * 0.16;
  TINT[0] = tr * j; TINT[1] = tg * j; TINT[2] = tb * j;
}

const PATHS = [
  [[0, 58], [0, 74], [-10, 100]],
  [[4, 20], [30, -40], [62, -78]],
  [[-40, 40], [-110, 50], [-150, 56], [-192, -20]],
  [[50, 60], [110, 30], [190, 4], [222, -96]],
  [[0, 90], [-6, 150], [0, 214]],
  [[-20, 0], [-40, -90], [-70, -160], [-96, -200]],
  [[185, 88], [300, 100], [390, 118]],
];
export function pathDist(x, z) {
  if (x * x + z * z > 470 * 470) return 99;
  let pd = 99;
  for (const p of PATHS) for (let k = 0; k < p.length - 1; k++) pd = Math.min(pd, segDist(x, z, p[k], p[k + 1]));
  return pd;
}

// ---------- the terrain shader (standard material + texture-array splatting) ----------
function terrainMaterial() {
  const low = !GFX.tier.post;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  mat.customProgramCacheKey = () => 'terrain' + (low ? 'L' : 'H');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTA = { value: GFX.tex.terrainA }; sh.uniforms.uTN = { value: GFX.tex.terrainN };
    sh.uniforms.uNoise = GFX.u.noise; sh.uniforms.uTime = GFX.u.time; sh.uniforms.uWet = GFX.u.wet;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aW0; attribute vec4 aW1; attribute vec4 aW2; attribute vec4 aFx; attribute vec3 aTint;
        varying vec4 vW0; varying vec4 vW1; varying vec4 vW2; varying vec4 vFx; varying vec3 vTint; varying vec3 vWP; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vW0 = aW0; vW1 = aW1; vW2 = aW2; vFx = aFx; vTint = aTint * 2.0; vWP = position; vWN = normal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uTA; uniform sampler2DArray uTN; uniform sampler2D uNoise; uniform float uTime, uWet;
        varying vec4 vW0; varying vec4 vW1; varying vec4 vW2; varying vec4 vFx; varying vec3 vTint; varying vec3 vWP; varying vec3 vWN;
        vec3 tAlb; vec3 tNrm; float tRgh; float tSum; vec3 tGeoN;
        vec2 tUv, tDx, tDy, sUv, sDx, sDy; float tSteep; vec2 tNz; float tFar;
        void tLayer(float idx, float w, float side) {
          if (w < 0.006) return;
          float nz = mod(idx, 2.0) < 0.5 ? tNz.x : tNz.y;
          w = w * w * (0.35 + nz * 1.3);
          vec4 a = vec4(0.0), n = vec4(0.5, 0.5, 0.8, 1.0);
          vec2 fUv = tUv.yx * 0.23 + 0.37;
          if (tFar < 0.99) a = textureGrad(uTA, vec3(tUv, idx), tDx, tDy);
          if (tFar > 0.01) a = mix(a, textureGrad(uTA, vec3(fUv, idx), tDy.yx * 0.23, tDx.yx * 0.23), tFar);
        #ifndef T_LOW
          if (tFar < 0.99) n = textureGrad(uTN, vec3(tUv, idx), tDx, tDy);
          if (tFar > 0.01) n = mix(n, vec4(0.5, 0.5, textureGrad(uTN, vec3(fUv, idx), tDy.yx * 0.23, tDx.yx * 0.23).z, 1.0), tFar);
          if (side > 0.5 && tSteep > 0.02) {
            a = mix(a, textureGrad(uTA, vec3(sUv, idx), sDx, sDy), tSteep);
            n = mix(n, textureGrad(uTN, vec3(sUv, idx), sDx, sDy), tSteep);
          }
          tNrm += vec3(n.xy * 2.0 - 1.0, n.z) * w;
        #endif
          tAlb += a.rgb * w; tSum += w;
        }`)
      .replace('#include <map_fragment>', `
        tGeoN = normalize(vWN);
        tUv = vWP.xz * 0.16; tDx = dFdx(tUv); tDy = dFdy(tUv);
        tSteep = 1.0 - smoothstep(0.5, 0.78, tGeoN.y);
        bool xSide = abs(tGeoN.x) > abs(tGeoN.z);
        vec2 sA = vWP.zy * 0.11, sB = vWP.xy * 0.11;
        sUv = xSide ? sA : sB; sDx = xSide ? dFdx(sA) : dFdx(sB); sDy = xSide ? dFdy(sA) : dFdy(sB);
        tNz = texture2D(uNoise, vWP.xz * 0.045).rg;
        tFar = smoothstep(55.0, 190.0, distance(vWP, cameraPosition)) * 0.85;
        tAlb = vec3(0.0); tNrm = vec3(0.0); tSum = 0.0;
        tLayer(0.0, vW0.x, 0.0); tLayer(1.0, vW0.y, 0.0); tLayer(2.0, vW0.z, 0.0); tLayer(3.0, vW0.w, 1.0);
        tLayer(4.0, vW1.x, 0.0); tLayer(5.0, vW1.y, 1.0); tLayer(6.0, vW1.z, 0.0); tLayer(7.0, vW1.w, 1.0);
        tLayer(8.0, vW2.x, 0.0); tLayer(9.0, vW2.y, 0.0); tLayer(10.0, vW2.z, 0.0);
        tAlb /= max(tSum, 1e-4); tNrm /= max(tSum, 1e-4);
        float macro = texture2D(uNoise, vWP.xz * 0.0031).r;
        vec3 tCol = tAlb * vTint * (0.78 + macro * 0.5);
        tRgh = tNrm.z;
        // wet shoreline
        float shore = (1.0 - smoothstep(-0.1, 1.0, vWP.y)) * (1.0 - vFx.w);
        tCol *= 1.0 - shore * 0.38; tRgh = mix(tRgh, 0.25, shore);
        // rain: darker ground and mirror puddles on the flats
        float puddle = smoothstep(0.52, 0.62, texture2D(uNoise, vWP.xz * 0.02).g) * smoothstep(0.93, 0.985, tGeoN.y) * uWet * (1.0 - vFx.w);
        tCol *= 1.0 - uWet * 0.3 * (1.0 - vFx.w); tRgh = mix(mix(tRgh, 0.45, uWet * 0.6), 0.04, puddle);
        // ice
        tCol = mix(tCol, vec3(0.5, 0.74, 0.92) * (0.75 + macro * 0.5), vFx.z * 0.85); tRgh = mix(tRgh, 0.07, vFx.z);
        // goo: glossy purple with slow glowing veins
        vec3 tEmis = vec3(0.0);
        if (vFx.x > 0.01) {
          vec2 gu = vWP.xz * 0.03;
          float v1 = texture2D(uNoise, gu + vec2(uTime * 0.008, 0.0)).a, v2 = texture2D(uNoise, gu * 2.3 - vec2(0.0, uTime * 0.011)).r;
          float vein = smoothstep(0.78, 0.97, v1) * (0.6 + 0.4 * sin(uTime * 2.0 + v2 * 12.0));
          float gk = smoothstep(0.0, 0.5, vFx.x + (v2 - 0.5) * 0.35 * step(vFx.x, 0.98));
          tCol = mix(tCol, mix(vec3(0.16, 0.03, 0.42), vec3(0.42, 0.1, 0.7), v2), gk);
          tRgh = mix(tRgh, 0.16, gk); tEmis += vec3(0.75, 0.2, 1.4) * vein * gk;
          puddle = max(puddle, gk * 0.6);
        }
        // lava: black crust that cracks open as the flow creeps downhill
        if (vFx.y > 0.01) {
          vec2 lu = vWP.xz * 0.045;
          float c1 = texture2D(uNoise, lu + vec2(0.0, uTime * 0.012)).a, c2 = texture2D(uNoise, lu * 2.6 + vec2(uTime * 0.02, 0.0)).r;
          float lk = smoothstep(0.25, 0.75, vFx.y + (c2 - 0.5) * 0.4);
          float hot = smoothstep(0.42, 0.9, c1 * 0.75 + c2 * 0.45) * lk;
          tCol = mix(tCol, vec3(0.03, 0.02, 0.02), lk);
          tRgh = mix(tRgh, 0.55, lk);
          tEmis += mix(vec3(1.6, 0.18, 0.02), vec3(4.5, 2.2, 0.5), hot) * hot * (1.8 + 0.5 * sin(uTime * 1.3 + c1 * 9.0));
          puddle = max(puddle, lk);
        }
        diffuseColor.rgb = tCol;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(tRgh, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        #ifndef T_LOW
        {
          vec2 nxy = tNrm.xy * (1.0 - puddle) * (1.0 - vFx.z * 0.8) * 1.15;
          vec3 top = vec3(nxy.x, 0.0, -nxy.y);
          vec3 sd = xSide ? vec3(0.0, -nxy.y, nxy.x) : vec3(nxy.x, -nxy.y, 0.0);
          vec3 wn = normalize(tGeoN + mix(top, sd, tSteep));
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += tEmis;`);
    if (low) sh.fragmentShader = '#define T_LOW\n' + sh.fragmentShader;
  };
  return mat;
}

// ─────────────────────────────────────────────────────────────
export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.nestFade = {}; this.craterGoo = 1;
    for (const n of NESTS) this.nestFade[n.id] = 1;
    buildStamps();
    for (const f of [EARTH, MOON]) {
      const { NV, cell, ox, oz, H } = f;
      for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) H[iz * NV + ix] = finalHeight(ix * cell + ox, iz * cell + oz);
    }
    this.mat = terrainMaterial();
    this.group = new THREE.Group();
    scene.add(this.group);
    for (const f of [EARTH, MOON]) this._attributes(f);
    for (const f of [EARTH, MOON]) this._chunks(f);
    this._heightTex();
  }

  _attributes(f) {
    const { NV, N, cell, ox, oz, H } = f, n = NV * NV;
    f.NRM = new Float32Array(n * 3); f.W = new Uint8Array(n * 12); f.FX = new Uint8Array(n * 4); f.TINT = new Uint8Array(n * 3);
    f.GRASS = new Uint8Array(n);
    const earth = f === EARTH;
    for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
      const i = iz * NV + ix, x = ix * cell + ox, z = iz * cell + oz, h = H[i];
      const hl = H[iz * NV + Math.max(ix - 1, 0)], hr = H[iz * NV + Math.min(ix + 1, N)], hu = H[Math.max(iz - 1, 0) * NV + ix], hd = H[Math.min(iz + 1, N) * NV + ix];
      let nx = hl - hr, ny = 2 * cell, nz = hu - hd; const il = 1 / Math.hypot(nx, ny, nz);
      nx *= il; ny *= il; nz *= il;
      f.NRM[i * 3] = nx; f.NRM[i * 3 + 1] = ny; f.NRM[i * 3 + 2] = nz;
      if (earth && h < -9) { f.W[i * 12 + L.sand] = 255; f.TINT[i * 3] = f.TINT[i * 3 + 1] = f.TINT[i * 3 + 2] = 110; continue; }
      const zone = zoneAt(x, z);
      layersFor(x, z, h, ny, zone);
      // roads on the home island
      if (earth && h > 1.5) {
        const pd = pathDist(x, z);
        if (pd < 7) { const k = (1 - smooth(1.5, 6, pd)) * 0.85; for (let l = 0; l < 12; l++) W[l] *= 1 - k; W[L.dry] += k; TINT[0] = lerp(TINT[0], 1.15, k); TINT[1] = lerp(TINT[1], 1.02, k); TINT[2] = lerp(TINT[2], 0.85, k); }
      }
      for (let l = 0; l < 12; l++) f.W[i * 12 + l] = Math.round(W[l] * 255);
      f.TINT[i * 3] = clamp(TINT[0] * 127.5, 0, 255); f.TINT[i * 3 + 1] = clamp(TINT[1] * 127.5, 0, 255); f.TINT[i * 3 + 2] = clamp(TINT[2] * 127.5, 0, 255);
      // overlays: x goo (dynamic), y lava, z ice, w "dry world" (no shoreline, no rain)
      let lava = 0, ice = 0, dry = 0;
      if (zone === 'volcano' || zone === 'ash') lava = emberLava(x, z);
      if (zone === 'taiga' || zone === 'glacier') { const a = POI.arenas.frost; ice = 1 - smooth(a[2] - 2, a[2] + 10, dist2(x, z, a[0], a[1])); }
      if (!earth) dry = 1;
      f.FX[i * 4 + 1] = lava * 255; f.FX[i * 4 + 2] = ice * 255; f.FX[i * 4 + 3] = dry * 255;
      // grass density for the blade system
      const gw = (W[L.grass] + W[L.moss] * 0.8 + W[L.forest] * 0.35) * smooth(0.86, 0.95, ny) * smooth(2.6, 4, h);
      f.GRASS[i] = clamp(gw * (earth && pathDist(x, z) < 4 ? 0 : 1) * 255, 0, 255);
    }
    this._goo(f, 0, N, 0, N);
  }

  /** goo corruption around living nests and in the crater */
  _goo(f, x0, x1, z0, z1) {
    if (f !== EARTH) return;
    const { NV, cell, ox, oz, H } = f;
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const i = iz * NV + ix, vx = ix * cell + ox, vz = iz * cell + oz;
      let g = 0;
      if (H[i] > -0.6) {
        for (const n of NESTS) {
          const fd = this.nestFade[n.id]; if (fd <= 0) continue;
          const dx = vx - n.pos[0], dz = vz - n.pos[1];
          if (dx > 52 || dx < -52 || dz > 52 || dz < -52) continue;
          const d = Math.hypot(dx, dz);
          if (d < 52) g = Math.max(g, (1 - smooth(16, 50, d + (noise2(vx * 0.1, vz * 0.1) - 0.5) * 16)) * fd);
        }
        const cd = dist2(vx, vz, POI.crater[0], POI.crater[1]);
        if (cd < 70) g = Math.max(g, this.craterGoo * (1 - smooth(30, 62, cd)) * 0.9);
      }
      f.FX[i * 4] = g * 255;
    }
  }

  _chunks(f) {
    const { NV, N, cell, ox, oz, H } = f;
    const per = 32, CH = N / per;
    f.per = per; f.CH = CH; f.chunks = new Array(CH * CH).fill(null);
    // shared index buffer
    const idx = new Uint16Array(per * per * 6); let k = 0;
    const pv = per + 1;
    for (let iz = 0; iz < per; iz++) for (let ix = 0; ix < per; ix++) {
      const a = iz * pv + ix, b = a + 1, c = a + pv, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const index = new THREE.BufferAttribute(idx, 1);
    for (let cz = 0; cz < CH; cz++) for (let cx = 0; cx < CH; cx++) {
      let lo = 1e9, hi = -1e9;
      for (let iz = cz * per; iz <= (cz + 1) * per; iz++) for (let ix = cx * per; ix <= (cx + 1) * per; ix++) { const h = H[iz * NV + ix]; if (h < lo) lo = h; if (h > hi) hi = h; }
      if (hi < -7.5) continue;                                 // open sea: nothing to draw
      const nv = pv * pv;
      const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), W0 = new Uint8Array(nv * 4), W1 = new Uint8Array(nv * 4), W2 = new Uint8Array(nv * 4), FX = new Uint8Array(nv * 4), TI = new Uint8Array(nv * 3);
      let v = 0;
      for (let iz = cz * per; iz <= (cz + 1) * per; iz++) for (let ix = cx * per; ix <= (cx + 1) * per; ix++, v++) {
        const i = iz * NV + ix;
        P[v * 3] = ix * cell + ox; P[v * 3 + 1] = H[i]; P[v * 3 + 2] = iz * cell + oz;
        Nn[v * 3] = f.NRM[i * 3]; Nn[v * 3 + 1] = f.NRM[i * 3 + 1]; Nn[v * 3 + 2] = f.NRM[i * 3 + 2];
        for (let l = 0; l < 4; l++) { W0[v * 4 + l] = f.W[i * 12 + l]; W1[v * 4 + l] = f.W[i * 12 + 4 + l]; W2[v * 4 + l] = f.W[i * 12 + 8 + l]; FX[v * 4 + l] = f.FX[i * 4 + l]; }
        TI[v * 3] = f.TINT[i * 3]; TI[v * 3 + 1] = f.TINT[i * 3 + 1]; TI[v * 3 + 2] = f.TINT[i * 3 + 2];
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(index);
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
      g.setAttribute('aW0', new THREE.BufferAttribute(W0, 4, true)); g.setAttribute('aW1', new THREE.BufferAttribute(W1, 4, true)); g.setAttribute('aW2', new THREE.BufferAttribute(W2, 4, true));
      const fxa = new THREE.BufferAttribute(FX, 4, true); fxa.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aFx', fxa);
      g.setAttribute('aTint', new THREE.BufferAttribute(TI, 3, true));
      const w = per * cell;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((cx + 0.5) * w + ox, (lo + hi) / 2, (cz + 0.5) * w + oz), Math.hypot(w * 0.71, (hi - lo) / 2 + 4));
      const m = new THREE.Mesh(g, this.mat);
      m.receiveShadow = true; m.castShadow = GFX.tier.shadow >= 2048; m.matrixAutoUpdate = false;
      this.group.add(m);
      f.chunks[cz * CH + cx] = fxa;
    }
  }

  /** re-evaluate goo in a disc (world units) and push it to the GPU */
  recolor(x, z, r) {
    const f = EARTH, { N, NV, cell, ox, oz, per, CH } = f;
    let x0 = 0, x1 = N, z0 = 0, z1 = N;
    if (x !== undefined) {
      x0 = clamp(Math.floor((x - r - ox) / cell), 0, N); x1 = clamp(Math.ceil((x + r - ox) / cell), 0, N);
      z0 = clamp(Math.floor((z - r - oz) / cell), 0, N); z1 = clamp(Math.ceil((z + r - oz) / cell), 0, N);
    }
    this._goo(f, x0, x1, z0, z1);
    const pv = per + 1;
    const c0x = Math.max(0, Math.floor((x0 - 1) / per)), c1x = Math.min(CH - 1, Math.floor(x1 / per)), c0z = Math.max(0, Math.floor((z0 - 1) / per)), c1z = Math.min(CH - 1, Math.floor(z1 / per));
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      const attr = f.chunks[cz * CH + cx]; if (!attr) continue;
      const a = attr.array;
      for (let iz = Math.max(z0, cz * per); iz <= Math.min(z1, (cz + 1) * per); iz++) for (let ix = Math.max(x0, cx * per); ix <= Math.min(x1, (cx + 1) * per); ix++) {
        a[((iz - cz * per) * pv + (ix - cx * per)) * 4] = f.FX[(iz * NV + ix) * 4];
      }
      attr.needsUpdate = true;
    }
  }

  _heightTex() {
    const mk = (f) => {
      const { NV, H } = f, d = new Uint16Array(NV * NV * 4);
      for (let i = 0; i < NV * NV; i++) {
        d[i * 4] = THREE.DataUtils.toHalfFloat(H[i]); d[i * 4 + 1] = THREE.DataUtils.toHalfFloat(f.GRASS[i] / 255);
        d[i * 4 + 2] = THREE.DataUtils.toHalfFloat(f.TINT[i * 3 + 1] / 127.5); d[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
      }
      const t = new THREE.DataTexture(d, NV, NV, THREE.RGBAFormat, THREE.HalfFloatType);
      t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      return t;
    };
    EARTH.tex = mk(EARTH); MOON.tex = mk(MOON);
  }

  /** overlay strengths at a point: { goo, lava, ice } 0..1 */
  fxAt(x, z, out) {
    const f = fieldFor(x);
    const ix = clamp(Math.round((x - f.ox) / f.cell), 0, f.N), iz = clamp(Math.round((z - f.oz) / f.cell), 0, f.N), i = (iz * f.NV + ix) * 4;
    out.goo = f.FX[i] / 255; out.lava = f.FX[i + 1] / 255; out.ice = f.FX[i + 2] / 255;
    return out;
  }

  /** paint a top-down colour map of a field into a canvas (1 pixel per vertex) */
  drawMap(canvas, f = EARTH) {
    const { NV, H } = f;
    canvas.width = canvas.height = NV;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(NV, NV), d = img.data, avg = GFX.tex.layerAvg || LAYERS.map(() => [0.5, 0.5, 0.5]);
    for (let i = 0; i < NV * NV; i++) {
      const h = H[i];
      let r = 0, g = 0, b = 0;
      if (f === EARTH && h < 0) { const k = smooth(0, -9, h); r = lerp(92, 18, k); g = lerp(190, 84, k); b = lerp(200, 150, k); }
      else {
        for (let l = 0; l < 11; l++) { const w = f.W[i * 12 + l] / 255; if (w > 0) { r += avg[l][0] * w; g += avg[l][1] * w; b += avg[l][2] * w; } }
        const tr = f.TINT[i * 3] / 127.5, tg = f.TINT[i * 3 + 1] / 127.5, tb = f.TINT[i * 3 + 2] / 127.5;
        const sh = clamp(1 + (H[Math.min(i + 1, NV * NV - 1)] - h) * 0.06, 0.6, 1.4) * 255 * 1.12;
        r = Math.pow(r, 0.9) * Math.sqrt(tr) * sh; g = Math.pow(g, 0.9) * Math.sqrt(tg) * sh; b = Math.pow(b, 0.9) * Math.sqrt(tb) * sh;
        const goo = f.FX[i * 4] / 255, lava = f.FX[i * 4 + 1] / 255, ice = f.FX[i * 4 + 2] / 255;
        if (goo > 0) { r = lerp(r, 122, goo); g = lerp(g, 53, goo); b = lerp(b, 214, goo); }
        if (lava > 0.3) { r = lerp(r, 255, lava); g = lerp(g, 120, lava); b = lerp(b, 30, lava); }
        if (ice > 0) { r = lerp(r, 170, ice); g = lerp(g, 215, ice); b = lerp(b, 240, ice); }
      }
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
}
