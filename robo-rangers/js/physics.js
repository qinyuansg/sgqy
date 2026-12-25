// ─────────────────────────────────────────────────────────────
// physics — the real numbers the game is built on (SI units:
// metres, seconds, kilograms). One game unit is one metre.
// ─────────────────────────────────────────────────────────────
export const G_EARTH = 9.81;                  // m/s², standard gravity
export const G_MOON = 1.62;                   // m/s², lunar surface gravity
export const AIR_DENSITY = 1.225;             // kg/m³ at sea level, 15 °C
export const WATER_DENSITY = 1025;            // kg/m³, sea water
export const SOUND_AIR = 343;                 // m/s at 20 °C
export const SOUND_WATER = 1480;              // m/s
export const KMH = 3.6;                       // m/s → km/h
export const KNOT = 1.94384;                  // m/s → knots

/** the Moon sits far to the east of the map (x > 3000) */
export const onMoonX = (x) => x > 3000;
export const gravityAt = (x) => (x > 3000 ? G_MOON : G_EARTH);
/** speed of sound where the listener stands; the Moon has no air to carry it */
export const soundSpeedAt = (x) => (x > 3000 ? 0 : SOUND_AIR);

/** upward launch speed that reaches apex height h under gravity g: v = √(2gh) */
export const jumpSpeed = (h, g = G_EARTH) => Math.sqrt(2 * g * h);
/** speed after falling h metres from rest: v = √(2gh) */
export const fallSpeed = (h, g = G_EARTH) => Math.sqrt(2 * g * h);
/** extra aim height for a shell fired at speed v at a target dist away (flat-fire approximation): ½·g·t² */
export const dropAt = (dist, v, g = G_EARTH) => { const t = dist / v; return 0.5 * g * t * t; };
/** terminal velocity of a body: v = √(2mg / ρ·Cd·A) */
export const terminal = (mass, cdA, g = G_EARTH, rho = AIR_DENSITY) => Math.sqrt((2 * mass * g) / (rho * cdA));
/** Beaufort number from wind speed in m/s */
export const beaufort = (v) => Math.min(12, Math.round(Math.pow(v / 0.836, 2 / 3)));
/** compass point for a heading in degrees (0 = north) */
const PTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compass = (deg) => PTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/**
 * Direction to launch at speed v so a body under gravity g lands on `to` (the flatter of the two solutions):
 *   tan θ = (v² − √(v⁴ − g(g·d² + 2·h·v²))) ÷ (g·d)
 * Out of reach → 45°, the longest throw there is. Returns out (unit vector).
 */
export function lobDir(out, from, to, v, g = G_EARTH) {
  const dx = to.x - from.x, dz = to.z - from.z, h = to.y - from.y, d = Math.hypot(dx, dz);
  if (d < 1e-3 || g < 1e-6) return out.set(dx, h, dz).normalize();
  const v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * h * v2);
  const tan = disc >= 0 ? (v2 - Math.sqrt(disc)) / (g * d) : 1;
  const c = 1 / Math.sqrt(1 + tan * tan);
  return out.set((dx / d) * c, tan * c, (dz / d) * c);
}
