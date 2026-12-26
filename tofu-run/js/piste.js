// ─────────────────────────────────────────────────────────────
// piste.js — what a night's grooming and a morning's skiing leave
// in the snow, as one picture seen from above that goes round and
// round: four passes of the groomer wide, 100 m long.
//
//   R  tilt of the lines the comb has drawn    G  how light they are
//   B  tilt of the grooves skis have cut       A  where skis have been
//
// The ridges of the corduroy itself are finer than that; ground.js
// draws them as a formula.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { REAL, clamp, lerp } from './config.js';

export const DRAWN = { w: REAL.tillerWidth * 4, l: 100 };   // metres
const W = 1024, H = 2048, TAU = Math.PI * 2;                // powers of two
const DX = DRAWN.w / W, DS = DRAWN.l / H;

// The people who were here before, as turns in 100 m and metres to either side: some carve wide arcs, some swing
// short turns and scrape, some hardly turn at all.
const PEOPLE = [[3, 2.6], [2, 3.4], [7, 0.9], [3, 1.9], [1, 0.8], [5, 1.5], [2, 2.7], [8, 0.8], [1, 1.2], [4, 1.8], [3, 2.9],
  [6, 1.0], [2, 1.6], [1, 0.5], [2, 4.1], [4, 1.3], [1, 2.2], [3, 1.4], [9, 0.6], [2, 0.7], [1, 1.6], [3, 2.2]];

// Cross-section of the line a ski cuts, −4 … 4 half-widths from its middle: the tilt of a groove with the snow thrown
// out of it heaped up on one side, and how thoroughly it has wiped out the corduroy.
const FINE = 32, REACH = 4;
const TILT = Float32Array.from({ length: 2 * REACH * FINE + 1 }, (_, k) => {
  const x = k / FINE - REACH, y = x - 1.7;
  return 2 * x * Math.exp(-x * x) - 1.3 * y * Math.exp(-y * y);
});
const WIPE = Float32Array.from(TILT, (_, k) => Math.exp(-((k / FINE - REACH) ** 2) / 2.2));

export function drawnTexture() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const px = new Uint8ClampedArray(W * H * 4), tilt = new Float32Array(W * H), wiped = new Float32Array(W * H);

  // The comb: lines of every width from 4 cm to 2.7 m, the fine ones stronger, so that whatever the distance there are
  // some that the eye can just make out. Most of a line lasts for the whole pass, some of it changes on the way.
  const comb = () => {
    const out = new Float32Array(W);
    for (let n = W / 2; n >= 8; n /= 2) {
      const g = Float32Array.from({ length: n }, () => (rnd() - 0.5) * 0.36 * n ** 0.24);
      for (let i = 0; i < W; i++) { const u = i * n / W, k = u | 0, f = u - k; out[i] += lerp(g[k], g[(k + 1) % n], f * f * (3 - 2 * f)); }
    }
    return out;
  };
  const KNOTS = 16;
  for (let c = 0; c < 2; c++) {
    const stays = comb(), turns = Array.from({ length: KNOTS }, comb);
    for (let j = 0; j < H; j++) {
      const u = j * KNOTS / H, k = u | 0, f = u - k, a = turns[k], b = turns[(k + 1) % KNOTS];
      for (let i = 0, p = j * W * 4 + c; i < W; i++, p += 4) px[p] = 127.5 + 46.5 * stays[i] + 31 * (a[i] + (b[i] - a[i]) * f);
    }
  }

  // one ski's line across row j: `at` metres from the left, `half` as wide, thrown up to the `side`
  const cut = (j, at, half, side, deep) => {
    const from = Math.ceil((at - REACH * half) / DX), to = Math.floor((at + REACH * half) / DX), wipe = Math.min(deep * 1.6, 1), row = j * W;
    for (let i = from; i <= to; i++) {
      const k = (side * (i * DX - at) / half + REACH) * FINE + 0.5 | 0, p = row + (i & W - 1);
      tilt[p] += deep * side * TILT[k];
      const w = wipe * WIPE[k];
      if (w > wiped[p]) wiped[p] = w;
    }
  };
  const path = new Float32Array(H), at = j => path[j & H - 1], metre = Math.round(1 / DS);
  PEOPLE.forEach(([n, wide], who) => {
    const mid = (who * 0.618 + 0.1) % 1 * DRAWN.w, f1 = rnd() * TAU, f2 = rnd() * TAU, drift = 0.3 + rnd() * 0.7;
    const apart = 0.14 + rnd() * 0.12, deep = 0.18 + 0.6 * rnd() ** 1.6, half = 0.022 + rnd() * 0.014;
    const chatter = Float32Array.from({ length: H / 4 }, () => 0.45 + rnd() * 1.1);       // a ski digs in more here, less there
    for (let j = 0; j < H; j++) {
      const a = TAU * j / H;
      path[j] = mid + wide * Math.sin(n * a + f1 + 0.5 * Math.sin(a + f2)) + drift * Math.sin(a + f2);
    }
    for (let j = 0; j < H; j++) {
      const slope = (at(j + 2) - at(j - 2)) / (4 * DS), long = Math.hypot(1, slope), turn = clamp((at(j + metre) + at(j - metre) - 2 * at(j)) * 6, -1, 1);
      const hard = (0.35 + 0.65 * Math.abs(turn)) * lerp(chatter[j >> 2], chatter[(j >> 2) + 1 & H / 4 - 1], (j & 3) / 4), side = turn < 0 ? 1 : -1;
      for (const o of [-apart * long, apart * long]) {
        cut(j, at(j) + o, half * long, side, deep * hard * (o * turn < 0 ? 1.2 : 0.75));  // the outer ski carries the weight
        const scrape = n > 4 ? (Math.abs(turn) - 0.45) / 0.55 : 0;
        if (scrape > 0) cut(j, at(j) + o + side * 0.13, 0.11 * long, side, deep * 0.55 * scrape);
      }
    }
  });
  for (let i = 0, p = 2; i < W * H; i++, p += 4) { px[p] = 127.5 + 120 * tilt[i]; px[p + 1] = 255 * wiped[i]; }

  const t = new THREE.DataTexture(new Uint8Array(px.buffer), W, H);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
