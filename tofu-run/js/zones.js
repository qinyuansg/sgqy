// ─────────────────────────────────────────────────────────────
// Zones — the mountain is ridden top to bottom through five
// districts, each with its own light, weather and hazards.
// After the valley the sun comes up and the descent repeats,
// harder.
//
// Every colour is written the way it should look on the screen,
// as measured on photographs of that hour of the day. look.js
// works out how strong the sun and the sky have to be for the
// snow to come out like that.
// ─────────────────────────────────────────────────────────────
import { smoothstep } from './config.js';

export const ZONE_LEN = 1000; // metres of descent per zone

//  zen low hor glow      the sky: overhead, 20° up, at the horizon, around the sun
//  sun                   [degrees right of straight downhill, degrees above the horizon]
//  moon                  1 when that light is the moon
//  lit shade             snow in the sun and in the shade
//  peakLit peakShade     the same, for the far mountains
//  baked                 which of the panorama's three suns is nearest (0 dawn, 1 noon, 2 evening)
//  air airSun haze       colour of the air, and toward the sun; km until it hides 63 %
//  lake                  the water down in the valley
//  cloud cirrus stars    cloud in the valley, thin cloud above, stars: 0 … 1
//  alpen                 afterglow on the highest summits only
//  flood                 floodlight masts along the piste: 0 … 1
//  lamps                 how much windows, lanterns and the town light up
//  shutter               the camera's: 1/x s. The darker it is, the longer it stays open, the more the speed blurs
//  snowfall trees danger village    weather and hazards
//  edge                  how much of the way tall trees stand right beside the piste: 0 … 1
export const ZONES = [
  {
    name: 'SUMMIT RIDGE', tag: 'DAWN PATROL',
    zen: 0x5583b6, low: 0xa4bed2, hor: 0xe8d8c2, glow: 0xffdca2, sun: [-62, 7], moon: 0,
    lit: 0xc9b8ba, shade: 0x7d8bab, peakLit: 0xf7cda2, peakShade: 0x7488a8, baked: 0,
    air: 0x9aa5b9, airSun: 0xe0c6b2, haze: 40, lake: 0x6d7f9c,
    cloud: 1, cirrus: 0.45, stars: 0, alpen: 0.6, flood: 0, lamps: 0.3, night: 0,
    shutter: 130, snowfall: 0.12, trees: 0.7, edge: 1.2, danger: 0.12, village: 0.12,
  },
  {
    name: 'GLACIER BOWL', tag: 'BLUEBIRD',
    zen: 0x3f74bd, low: 0x8db7e3, hor: 0xcfe0ee, glow: 0xeaf4ff, sun: [-62, 20], moon: 0,
    lit: 0xdcdce1, shade: 0x62779a, peakLit: 0xecebee, peakShade: 0x6b89b4, baked: 1,
    air: 0x9dbfe5, airSun: 0xdfe8ee, haze: 48, lake: 0x40718e,
    cloud: 0, cirrus: 0.35, stars: 0, alpen: 0, flood: 0, lamps: 0.12, night: 0,
    shutter: 300, snowfall: 0.04, trees: 0.8, edge: 0.95, danger: 0.08, village: 0.3,
  },
  {
    name: 'PINE FOREST', tag: 'GOLDEN HOUR',
    zen: 0x5a80b8, low: 0xb5bfd2, hor: 0xf2cfa4, glow: 0xffd08a, sun: [44, 13], moon: 0,
    lit: 0xecd0b4, shade: 0x66759a, peakLit: 0xf4cfae, peakShade: 0x8390ae, baked: 2,
    air: 0xb9aeb3, airSun: 0xf8d3a0, haze: 13, lake: 0x7d8da8,
    cloud: 0, cirrus: 0.6, stars: 0, alpen: 0, flood: 0, lamps: 0.45, night: 0.05,
    shutter: 170, snowfall: 0.3, trees: 1.9, edge: 1, danger: 0.26, village: 0.45,
  },
  {
    name: 'LANTERN VILLAGE', tag: 'BLUE HOUR',
    zen: 0x7d80b8, low: 0xb3a9cc, hor: 0xdcb4c2, glow: 0xf4b49c, sun: [66, 3], moon: 0,
    lit: 0xa79db8, shade: 0x938db2, peakLit: 0xf6bfae, peakShade: 0xa3a2cb, baked: 2,
    air: 0xa59cc0, airSun: 0xdcb0b8, haze: 18, lake: 0x8f8fb8,
    cloud: 0, cirrus: 0.7, stars: 0.06, alpen: 1, flood: 0, lamps: 1, night: 0.5,
    shutter: 100, snowfall: 0.35, trees: 1.0, edge: 0.45, danger: 0.16, village: 5.5,
  },
  {
    name: 'MOONLIGHT VALLEY', tag: 'NIGHT SHIFT',
    zen: 0x030c22, low: 0x0c2145, hor: 0x17305a, glow: 0x17305a, sun: [-72, 36], moon: 1,
    lit: 0x2f3d5a, shade: 0x212c44, peakLit: 0x4a638c, peakShade: 0x1f2e4a, baked: 1,
    air: 0x14264a, airSun: 0x14264a, haze: 16, lake: 0x0e1c38,
    cloud: 0, cirrus: 0, stars: 1, alpen: 0, flood: 1, lamps: 1.25, night: 1,
    shutter: 90, snowfall: 0.45, trees: 1.5, edge: 0.8, danger: 0.18, village: 0.8,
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
