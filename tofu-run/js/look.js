// ─────────────────────────────────────────────────────────────
// look.js — the light at a point of the descent.
//
// zones.js says what the snow, the sky and the far peaks should
// look like on the screen. This file runs those colours backwards
// through the film curve and works out the sun, the sky light and
// the bounce that make them come out that way, then blends all of
// it from zone to zone. Exposure is 1 all day long.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { lerp } from './config.js';
import { ZONES, zoneAt } from './zones.js';

const RAD = Math.PI / 180;
export const SNOW = [0.90, 0.92, 0.95];            // how much light clean snow sends back

// ---------- the film curve, backwards ----------
// three's ACESFilmicToneMapping is matrix · curve · matrix; all three can be undone.
const OUT = [[0.643038, 0.311187, 0.045775], [0.059269, 0.931436, 0.009295], [0.005962, 0.063929, 0.930118]];
const IN = [[1.764741, -0.675778, -0.088963], [-0.147028, 1.160252, -0.013224], [-0.036337, -0.162436, 1.198773]];
const mul = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export function sceneColor(hex, out = new THREE.Color()) {
  const c = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(b => {
    const v = b / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const f = mul(OUT, c).map(v => {
    const y = Math.min(Math.max(v, 0), 0.98);
    const a = 1 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, k = -(0.000090537 + 0.238081 * y);
    return (-b + Math.sqrt(b * b - 4 * a * k)) / (2 * a);
  });
  const s = mul(IN, f).map(v => Math.max(v * 0.6, 0));
  return out.setRGB(s[0], s[1], s[2]);
}

// unit vector toward a light `az` degrees right of straight downhill and `el` above the horizon
export function lightDir(az, el, out = new THREE.Vector3()) {
  const c = Math.cos(el * RAD);
  return out.set(Math.sin(az * RAD) * c, Math.sin(el * RAD), -Math.cos(az * RAD) * c);
}

// ---------- the five zones as light ----------
const SKY = ['zen', 'low', 'hor', 'glow', 'air', 'airSun', 'lake', 'peakShade'];
const NUM = ['haze', 'cloud', 'cirrus', 'stars', 'flood', 'lamps', 'night', 'snowfall', 'trees', 'edge', 'danger', 'village', 'shutter'];
const HILL = new THREE.Vector3(0, 0.961, -0.276);  // the average slope the snow colours are meant for
const LIGHT = ZONES.map(z => {
  const o = { az: z.sun[0], el: z.sun[1], moon: z.moon, baked: z.baked, alpen: z.alpen };
  for (const k of SKY) o[k] = sceneColor(z[k]);
  const lit = sceneColor(z.lit), shade = sceneColor(z.shade), peak = sceneColor(z.peakLit);
  const nl = Math.max(lightDir(o.az, o.el).dot(HILL), 0.05);
  o.sunE = new THREE.Color(); o.skyE = new THREE.Color(); o.gndE = new THREE.Color(); o.peakSun = new THREE.Color();
  ['r', 'g', 'b'].forEach((c, i) => {
    o.sunE[c] = Math.max(lit[c] - shade[c], 0) * Math.PI / (SNOW[i] * nl);     // light on a face turned to the sun
    o.skyE[c] = shade[c] * Math.PI / SNOW[i];                                  // light on a face turned to the sky
    o.gndE[c] = Math.PI * lerp(shade[c], lit[c], 0.7);                         // light thrown up by the snow
    o.peakSun[c] = Math.max(peak[c] - o.peakShade[c], 0);
  });
  return o;
});

const COLORS = [...SKY, 'skyE', 'gndE'];
export function newLook() {
  const look = {
    zone: { ia: 0, ib: 0, k: 0 }, sunDir: new THREE.Vector3(), sunEl: 0, moon: 0, snow: new THREE.Color(),
    sunE: new THREE.Color(), peakA: new THREE.Color(), peakB: new THREE.Color(), bakedA: 0, bakedB: 0, alpenA: 0, alpenB: 0,
  };
  for (const k of COLORS) look[k] = new THREE.Color();
  for (const k of NUM) look[k] = 0;
  return look;
}

// the look of the mountain `dist` metres down from the start gate
export function lookAt(dist, look) {
  const z = zoneAt(dist), A = LIGHT[z.ia], B = LIGHT[z.ib], k = z.k;
  look.zone.ia = z.ia; look.zone.ib = z.ib; look.zone.k = k;
  for (const c of COLORS) look[c].lerpColors(A[c], B[c], k);
  for (const n of NUM) look[n] = lerp(z.a[n], z.b[n], k);
  // the light in the sky: the sun wanders; when it changes places with the moon,
  // one goes out before the other comes up
  let a = 1 - k, b = k;
  if (A.moon !== B.moon) {
    const from = k < 0.5 ? A : B;
    a = Math.max(1 - 2 * k, 0); b = Math.max(2 * k - 1, 0);
    lightDir(from.az, from.el, look.sunDir); look.sunEl = from.el; look.moon = from.moon;
  } else {
    look.sunEl = lerp(A.el, B.el, k);
    lightDir(lerp(A.az, B.az, k), look.sunEl, look.sunDir); look.moon = A.moon;
  }
  look.sunUp = A.moon !== B.moon ? a + b : 1;
  look.sunE.setRGB(A.sunE.r * a + B.sunE.r * b, A.sunE.g * a + B.sunE.g * b, A.sunE.b * a + B.sunE.b * b);
  look.peakA.copy(A.peakSun).multiplyScalar(a); look.bakedA = A.baked; look.alpenA = A.alpen;
  look.peakB.copy(B.peakSun).multiplyScalar(b); look.bakedB = B.baked; look.alpenB = B.alpen;
  // what a stretch of open piste sends back, sunlit
  const nl = Math.max(look.sunDir.dot(HILL), 0);
  look.snow.setRGB(...['r', 'g', 'b'].map((c, i) => SNOW[i] / Math.PI * (look.sunE[c] * nl + look.skyE[c])));
  return look;
}
