// ─────────────────────────────────────────────────────────────
// TOFU RUN — real-world numbers, tuning constants, tiny helpers.
// Everything in the game is in SI units: metres, seconds,
// kilograms, radians. 1 world unit = 1 metre.
// ─────────────────────────────────────────────────────────────

// Physics of a skier on snow. Where the numbers come from is in the README;
// tools/physics-check.mjs compares what they add up to with real skiing.
export const PHYS = {
  g: 9.81,              // m/s²
  rho: 1.007,           // air density at 2000 m (kg/m³)
  mass: 78,             // rider 60 kg + boots, skis, poles, clothes, delivery pack

  // drag area CdA (m²) by posture
  cdaUpright: 0.60,     // standing tall, arms out
  cdaStance: 0.45,      // normal athletic stance, hands forward
  cdaTuck: 0.27,        // compact tuck, poles under the arms
  cdaFlow: 0.20,        // the racing tuck you only hold for a few seconds

  // ski–snow friction along the ski
  muGroomed: 0.04,
  muHard: 0.028,
  muPowder: 0.05,

  // edges: sideways force they can hold, in multiples of the load on the snow
  gripGroomed: 1.3,     // a strong skier on corduroy: 1.3 g, a 23 m turn at 60 km/h
  gripHard: 0.95,
  gripPowder: 1.0,
  breakaway: 1.10,      // beyond this share of it they let go …
  muSkid: 0.65,         // … and scrape
  muSkidHard: 0.45,
  carveDrag: 0.07,      // a carved turn costs this share of the sideways force
  driftDrag: 0.14,      // a hard, half-skidded one twice that
  edgeRate: 9,          // rad/s: 0.45 s from edge to edge (a snowboarder: 6, 0.67 s)
  pivotRate: 8,         // rad/s, how fast the skis are thrown across for a stop

  // soft snow
  sinkShare: 0.667,     // fresh snow (100 kg/m³) packs to a third under a ski
  floatSpeed: 14,       // m/s at which the skis have half risen out of it
  powderRho: 100, powderWidth: 0.22,

  // legs: height of the centre of mass above the snow, and the springs that hold it
  legMax: 0.95, legMin: 0.50, legRest: 0.80, legTuck: 0.60,
  legK: 14900, legC: 1500,            // 2.2 Hz, damping ratio 0.7
  legMaxLoad: 4.0,                    // body weights
  stopK: 150000, stopC: 2000,
  popMin: 1.5, popMax: 2.0,           // leg force of a jump (body weights): 1.2 … 2.4 m/s off the snow

  // landing: height of the drop onto flat ground that would hit as hard (m)
  dropClean: 1.0, dropHeavy: 2.0, dropCrash: 3.3,
};

// Real dimensions (metres) that more than one module needs.
export const REAL = {
  riderHeight: 1.68,
  eyeHeight: 1.46,       // skiing stance
  skiLength: 1.63, skiTip: 0.124, skiWaist: 0.086, skiTail: 0.108,
  poleLength: 1.15,
  boardLength: 1.58, boardWaist: 0.255,
  corduroyPitch: 0.034,  // one ridge of groomed snow
  tillerWidth: 5.4,      // one pass of the snow groomer
  markerPole: 1.8, markerDia: 0.045,
  gsPole: 1.83, gsPanelW: 0.75, gsPanelH: 0.5,
  netHeight: 2.0, netPost: 2.0,
  fenceHeight: 1.25,
  spruceMin: 12, spruceMax: 27,
  mastHeight: 12,
  cabinW: 2.1, cabinL: 2.4, cabinH: 2.3,
};

export const CFG = {
  // world streaming
  chunkLen: 100,
  chunkW: 340,
  chunksAhead: 7,
  chunksBehind: 1,

  // controls
  leanResponse: 10,     // how fast the body follows the fingers (1/s); the edges take their own time on top
  tuckGrip: 0.55,       // how hard one can turn in a tuck
  seek: 0.30,           // 1/s, how fast the skis find the fall line again with hands off
  skidFrom: 1.0,        // rad off the fall line: from here a held turn becomes a skid, and then a stop
  hopTap: 0.26,         // s: a tap of both sides shorter than this is a hop

  // air
  spinMax: 9.4,         // rad/s (540°/s, what a strong freeskier can throw)
  spinAccel: 8,
  landClean: 0.40,      // rad off the direction of travel that still rides away clean
  landSketchy: 0.90,

  // flow (the tight racing tuck you earn and spend)
  boostTime: 3.2,
  flowPush: 1.9,        // m/s² of skating that goes with it, fading toward 60 m/s
  boostCost: 25,
  meterMax: 100,
  brushFill: 9,
  skatePush: 3.6,       // m/s² from skating and poling at the start and on flats
  skateUntil: 10,       // m/s

  // style
  comboWindow: 3.0,
  comboStep: 0.25,
  comboMaxMult: 6,

  // rival
  rivalStartGap: 55,
  rivalCatch: 3,
  rivalSpeed: 26,       // m/s, his own pace on the first pitch; see rival.js for the rest

  // camera
  fovBase: 62,
  camDist: 6.6,
  camHeight: 2.5,
};

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
// deterministic hash → [0,1)
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function damp(rate, dt) { return 1 - Math.exp(-rate * dt); }
