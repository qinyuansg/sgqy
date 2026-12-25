// ─────────────────────────────────────────────────────────────
// Zones — the mountain is ridden top to bottom through five
// districts, each with its own light, weather and hazards.
// After the valley the sun comes up and the descent repeats,
// harder. Colours are written as display hex; the world turns
// them into linear light.
// ─────────────────────────────────────────────────────────────
import { smoothstep } from './config.js';

export const ZONE_LEN = 1000; // metres of descent per zone

export const ZONES = [
  {
    name: 'SUMMIT RIDGE', tag: 'DAWN PATROL',
    zen: 0x1c50c4, mid: 0x69a8f2, hor: 0xffd9b4,
    sun: 0xffe2c4, sunI: 3.5, sunDir: [-0.55, 0.42, -0.72], disc: 1.0,
    hemiSky: 0xa9c6ff, hemiGnd: 0xf2e6dc, hemiI: 0.95,
    fog: 0xdfe6f6, fogNear: 150, fogFar: 760, exposure: 1.28,
    stars: 0, aurora: 0, peaks: 0xfff3ea,
    snow: 0.4, shadow: 0.5, glow: 0.25, night: 0,
    trees: 0.9, danger: 0.14, village: 0.7,
  },
  {
    name: 'GLACIER BOWL', tag: 'BLUEBIRD',
    zen: 0x0f44c0, mid: 0x4f9cf2, hor: 0xd6ebff,
    sun: 0xfff6e6, sunI: 3.3, sunDir: [-0.38, 0.66, -0.65], disc: 1.0,
    hemiSky: 0x9cc2ff, hemiGnd: 0xe6eefa, hemiI: 1.0,
    fog: 0xd4e6fa, fogNear: 170, fogFar: 820, exposure: 1.2,
    stars: 0, aurora: 0, peaks: 0xffffff,
    snow: 0.15, shadow: 0.6, glow: 0.2, night: 0,
    trees: 0.55, danger: 0.08, village: 0.35,
  },
  {
    name: 'PINE FOREST', tag: 'GOLDEN HOUR',
    zen: 0x2f5fb4, mid: 0xf2a877, hor: 0xffc070,
    sun: 0xffa85a, sunI: 3.2, sunDir: [0.62, 0.24, -0.75], disc: 1.3,
    hemiSky: 0xb4c4f0, hemiGnd: 0xffdcbc, hemiI: 1.1,
    fog: 0xf6cfa8, fogNear: 110, fogFar: 620, exposure: 1.34,
    stars: 0, aurora: 0, peaks: 0xffc9a3,
    snow: 0.3, shadow: 0.7, glow: 0.45, night: 0.1,
    trees: 1.5, danger: 0.26, village: 0.8,
  },
  {
    name: 'LANTERN VILLAGE', tag: 'BLUE HOUR',
    zen: 0x2a2f78, mid: 0x9a5d9c, hor: 0xff9e6a,
    sun: 0xff8a5c, sunI: 1.3, sunDir: [0.5, 0.1, -0.86], disc: 0.9,
    hemiSky: 0x8088e0, hemiGnd: 0xd9c2d6, hemiI: 1.05,
    fog: 0x8f78b0, fogNear: 90, fogFar: 540, exposure: 1.5,
    stars: 0.35, aurora: 0, peaks: 0xc59ac0,
    snow: 0.5, shadow: 0.25, glow: 1.0, night: 0.6,
    trees: 1.0, danger: 0.16, village: 2.4,
  },
  {
    name: 'MOONLIGHT VALLEY', tag: 'NIGHT SHIFT',
    zen: 0x050a22, mid: 0x0c1c46, hor: 0x1c3566,
    sun: 0xa9c8ff, sunI: 1.5, sunDir: [-0.4, 0.6, -0.69], disc: 0.5,
    hemiSky: 0x4460b8, hemiGnd: 0x2a3a66, hemiI: 0.95,
    fog: 0x13244f, fogNear: 90, fogFar: 560, exposure: 1.7,
    stars: 1, aurora: 1, peaks: 0x3c4f86,
    snow: 0.7, shadow: 0.3, glow: 1.3, night: 1,
    trees: 1.1, danger: 0.18, village: 1.0,
  },
];

const N = ZONES.length;
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII'];

// Where a distance sits on the mountain. The last fifth of every
// zone cross-fades into the next, so a zone always opens in its own light.
export function zoneAt(dist) {
  const f = Math.max(0, dist) / ZONE_LEN;
  const i = Math.floor(f);
  return {
    i, t: f - i, loop: Math.floor(i / N),
    ia: i % N, ib: (i + 1) % N,
    a: ZONES[i % N], b: ZONES[(i + 1) % N],
    k: smoothstep(0.8, 1, f - i),
  };
}

export function zoneName(i) {
  return ZONES[i % N].name + ROMAN[Math.min(Math.floor(i / N), ROMAN.length - 1)];
}

// 1 on the first descent, climbing a little with every zone and a lot with every lap
export function difficulty(dist) {
  const z = zoneAt(dist);
  return 1 + z.loop * 0.3 + (z.i % N) * 0.05;
}
