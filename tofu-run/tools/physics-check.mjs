// Does the skier in js/skier.js behave like a real one? Runs the game's own
// physics on test slopes and compares it with closed formulas and with
// published figures. Usage: node tools/physics-check.mjs
import { Skier } from '../js/skier.js';
import { PHYS } from '../js/config.js';

const rad = Math.PI / 180, G = PHYS.g;
let bad = 0;
const check = (name, got, want, tol, unit = '') => {
  const ok = Math.abs(got - want) <= Math.abs(want) * tol;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}: ${got.toFixed(2)} ${unit} (expected ${want.toFixed(2)} ± ${(tol * 100).toFixed(0)} %)`);
};
const range = (name, got, lo, hi, unit = '') => {
  const ok = got >= lo && got <= hi;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}: ${got.toFixed(2)} ${unit} (expected ${lo} … ${hi})`);
};
const snow = (depth = 0, hard = 0) => (x, z, o) => Object.assign(o, { d: x, e: 0, half: 20, groomed: depth ? 0 : 1, depth, hard });
const plane = deg => (x, z) => z * Math.tan(deg * rad);
const make = (height, speed = 0, o = {}) => { const k = new Skier({ height, surface: snow(o.depth, o.hard) }); k.place(0, o.z ?? 0, speed); return k; };
const DT = 1 / 120;

console.log('— top speed on a straight run: v² = 2 m g (sin a − µ cos a) / (rho CdA)');
for (const a of [10, 15, 20, 25, 30]) for (const [name, cda] of [['upright', PHYS.cdaUpright], ['stance', PHYS.cdaStance], ['tuck', PHYS.cdaTuck]]) {
  const k = make(plane(a), 20);
  for (let i = 0; i < 120 * 150; i++) k.update(DT, { cda });
  check(`${a}° ${name}`, k.speed * 3.6, 3.6 * Math.sqrt(2 * PHYS.mass * G * (Math.sin(a * rad) - PHYS.muGroomed * Math.cos(a * rad)) / (PHYS.rho * cda)), 0.01, 'km/h');
}
{
  const k = make(plane(15), 0.05);
  const at = {};
  for (let i = 1; i <= 2400; i++) { k.update(DT, {}); at[i] = k.speed; }
  check('from rest on 15°, after 5 s', at[600], 10.3, 0.03, 'm/s'); check('… after 10 s', at[1200], 18.0, 0.03, 'm/s'); check('… after 20 s', at[2400], 25.1, 0.03, 'm/s');
}

console.log('— tightest turn: r = v² / (grip g cos a)');
for (const kmh of [60, 90, 120]) {
  const k = make(plane(15), kmh / 3.6); k.edge = 1;
  // measured in the plane of the slope: path length over change of direction
  const u = { ...k.v }, v0 = k.speed; let s = 0;
  for (let i = 0; i < 24; i++) { const { x, y, z } = k.c; k.update(DT, { steer: 1 }); s += Math.hypot(k.c.x - x, k.c.y - y, k.c.z - z); }
  const by = Math.acos((u.x * k.v.x + u.y * k.v.y + u.z * k.v.z) / v0 / k.speed);
  check(`${kmh} km/h on 15°`, s / by, (kmh / 3.6) ** 2 / (PHYS.gripGroomed * G * Math.cos(15 * rad)), 0.03, 'm');
}
{
  const k = make(plane(15), 20); let t = 0;
  for (let i = 0; i < 240; i++) k.update(DT, { steer: -1 });
  while (k.edge < 0.9 && t < 2) { k.update(DT, { steer: 1 }); t += DT; }
  range('from one edge to the other', t, 0.35, 0.55, 's');
}

console.log('— hockey stop (skis thrown across): 6.4 m/s² on the flat');
for (const [a, kmh, want] of [[0, 30, 5.8], [0, 50, 15.2], [0, 70, 28.3], [15, 50, 25.9]]) {
  const k = make(plane(a), kmh / 3.6); let s = 0;
  for (let i = 0; i < 3000 && k.speed > 0.35; i++) { const x = k.c.x, y = k.c.y, z = k.c.z; k.update(DT, { brake: 1 }); s += Math.hypot(k.c.x - x, k.c.y - y, k.c.z - z); }
  check(`from ${kmh} km/h on ${a}°`, s, want, 0.06, 'm');
}

console.log('— deep snow, 40 cm: a straight run settles at');
for (const [a, want] of [[20, 32], [25, 40], [30, 48]]) {
  const k = make(plane(a), 8, { depth: 0.4 });
  for (let i = 0; i < 120 * 60; i++) k.update(DT, { cda: 0.5 });
  check(`${a}°`, k.speed * 3.6, want, 0.06, 'km/h');
}

console.log('— a roll from 15° into 30°, 30 m radius');
function roll(R, z0 = 60) {
  const a1 = 15 * rad, a2 = 30 * rad, y0 = -z0 * Math.tan(a1), zc = z0 - R * Math.sin(a1), yc = y0 - R * Math.cos(a1), z1 = zc + R * Math.sin(a2), y1 = yc + R * Math.cos(a2);
  return (x, z) => { const s = -z; return s <= z0 ? -s * Math.tan(a1) : s <= z1 ? yc + Math.sqrt(R * R - (s - zc) ** 2) : y1 - (s - z1) * Math.tan(a2); };
}
for (const [kmh, air, far, drop] of [[70, 0.63, 13.2, 0.31], [90, 1.12, 29.7, 1.03], [110, 1.52, 47.5, 1.89]]) {
  const k = make(roll(30), kmh / 3.6, { z: -57 }); let best = null, from = null;
  for (let i = 0; i < 700; i++) { k.update(DT, {}); if (k.launch) from = { ...k.c }; if (k.landing && from && (!best || k.landing.air > best.air)) best = { ...k.landing, far: Math.hypot(k.c.x - from.x, k.c.y - from.y, k.c.z - from.z) }; }
  check(`${kmh} km/h: time in the air`, best?.air ?? 0, air, 0.08, 's'); check('  distance flown', best?.far ?? 0, far, 0.08, 'm'); check('  lands like a drop of', best?.drop ?? 0, drop, 0.15, 'm');
}
{
  let lo = 5, hi = 40;
  for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2, k = make(roll(30), mid, { z: -57 }); let flew = false; for (let j = 0; j < 500; j++) { k.update(DT, {}); flew ||= !!k.launch; } if (flew) hi = mid; else lo = mid; }
  check('slowest speed that leaves the snow', hi * 3.6, 59.6, 0.04, 'km/h');
}

console.log('— a jump from the legs, and a landing they can take');
for (const [name, bw, leg, want] of [['quick hop', PHYS.popMin, 0.80, 1.26], ['full spring', PHYS.popMax, 0.65, 2.44]]) {
  const k = make(plane(15), 15); for (let i = 0; i < 120; i++) k.update(DT, { leg });
  let vn = 0; for (let i = 0; i < 120 && !vn; i++) { k.update(DT, { pop: bw }); if (k.launch) vn = k.launch.vn; }
  check(`${name} leaves the snow at`, vn, want, 0.12, 'm/s');
}
for (const [drop, bottoms] of [[0.9, false], [2.5, true]]) {
  const k = make(plane(0), 0); k.c.y += 0.15; k.contact = false; k.v.y = -Math.sqrt(2 * G * drop); let low = 1;
  for (let i = 0; i < 120; i++) { k.update(DT, {}); low = Math.min(low, k.leg); }
  const ok = (low < PHYS.legMin) === bottoms; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  a drop of ${drop} m squeezes the legs to ${low.toFixed(2)} m (${bottoms ? 'past' : 'short of'} their limit ${PHYS.legMin})`);
}
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
