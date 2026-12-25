// ─────────────────────────────────────────────────────────────
// models2 — the archipelago bestiary, island bosses, the ranger
// avatar (player + squad), the boat, new weapons and loot.
// Models face +z. Animated parts are returned in userData.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { Geo, MAT, tinted } from './geo.js';
import { pbr, glowMat, GFX } from './gfx.js';
import { SUITS, TINTS } from './config.js';

const PI = Math.PI, H = PI / 2, TAU = PI * 2;
const INK = 0x14224a, WHITE = 0xf4f7ff, STEEL = 0x8792a8, DARK = 0x2a3350, GOLD = 0xffc928, BLACK = 0x161a26;

function group(...children) { const g = new THREE.Group(); for (const c of children) if (c) g.add(c); return g; }
function at(obj, x, y, z) { obj.position.set(x, y, z); return obj; }
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

// ---------- creature materials ----------
const cache = new Map();
function memo(key, make) { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); }
/** wet, wobbling goo skin with a coloured rim light */
export function gooMat(hex, wobble = 0.02) {
  return memo(`goo${hex}|${wobble}`, () => {
    const c = new THREE.Color(hex);
    return pbr({ color: hex, roughness: 0.24, metalness: 0.05, emissive: c.clone().multiplyScalar(0.1) }, { bump: 1.2, rough: 0.12, tone: 0.18, scale: 1.6, wobble, rim: [c.r * 1.3 + 0.1, c.g * 1.3 + 0.1, c.b * 1.3 + 0.1, 2.4] });
  });
}
/** hard insect shell / chitin */
export function shellMat(hex) {
  return memo(`shell${hex}`, () => { const c = new THREE.Color(hex); return pbr({ color: hex, roughness: 0.32, metalness: 0.35 }, { bump: 1.6, rough: 0.2, tone: 0.2, scale: 3.2, rim: [c.r * 0.5, c.g * 0.5, c.b * 0.5, 3] }); });
}
export function rockMat(hex) { return memo(`rock${hex}`, () => pbr({ color: hex, roughness: 0.9 }, { bump: 3.2, rough: 0.1, tone: 0.3, scale: 1.1 })); }
export function iceMat(hex) {
  return memo(`ice${hex}`, () => pbr({ color: hex, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.86, emissive: new THREE.Color(hex).multiplyScalar(0.18) }, { bump: 1.4, rough: 0.08, tone: 0.12, scale: 1.4, rim: [0.7, 0.95, 1.2, 2] }));
}
/** hot emissive material (lava veins, energy cores). Vertex colours pick the glow colour. */
export const HOT = glowMat({ gain: 1.5 });
const spirit = (hex, opacity = 0.7) => { const c = new THREE.Color(hex); return pbr({ color: hex, roughness: 0.2, transparent: true, opacity, emissive: c.clone().multiplyScalar(0.55), depthWrite: true }, { bump: 0.4, tone: 0.2, scale: 1.2, wobble: 0.05, rim: [c.r * 1.8, c.g * 1.8, c.b * 1.8, 1.6] }); };

function eyes(g, x, y, z, r, look = 0xffffff, pupil = 0x10142a) {
  for (const s of [-1, 1]) {
    g.orb(r, look, { p: [s * x, y, z], w: 10, h: 7 });
    g.orb(r * 0.52, pupil, { p: [s * x * 0.96, y, z + r * 0.62], w: 8, h: 6 });
    g.orb(r * 0.18, 0xffffff, { p: [s * x * 0.96 + r * 0.18, y + r * 0.2, z + r * 1.0], w: 6, h: 4 });
  }
}
const angry = (g, x, y, z, w, col = 0xff3a2a) => g.box(w, w * 0.42, 0.05, col, { p: [x, y, z], r: [0, 0, 0.4] }).box(w, w * 0.42, 0.05, col, { p: [-x, y, z], r: [0, 0, -0.4] });

// ═════════════ new monsters ═════════════
/** skitter — goo beetle that hunts in packs */
export function skitter(tint) {
  const body = new Geo().ball(0.42, 0xffffff, { s: [0.9, 0.62, 1.25], p: [0, 0.42, -0.12], jit: 0.1 }).ball(0.26, 0xdddddd, { s: [1, 0.8, 1], p: [0, 0.4, 0.42] })
    .cone(0.05, 0.3, 0xbbbbbb, { p: [0.12, 0.36, 0.72], r: [H + 0.3, 0, -0.5], seg: 4 }).cone(0.05, 0.3, 0xbbbbbb, { p: [-0.12, 0.36, 0.72], r: [H + 0.3, 0, 0.5], seg: 4 })
    .cone(0.07, 0.36, 0xeeeeee, { p: [0, 0.7, -0.2], r: [-0.5, 0, 0], seg: 4 }).cone(0.06, 0.3, 0xeeeeee, { p: [0, 0.62, -0.5], r: [-0.8, 0, 0], seg: 4 }).mesh(shellMat(tint));
  const legGeo = (side) => {
    const g = new Geo();
    for (let i = 0; i < 3; i++) { const z = 0.25 - i * 0.28; g.cyl(0.035, 0.03, 0.42, 0x333333, { p: [side * 0.42, 0.34, z], r: [0, 0, side * 1.1], seg: 4 }).cyl(0.03, 0.015, 0.42, 0x222222, { p: [side * 0.7, 0.16, z], r: [0, 0, side * 0.35], seg: 4 }); }
    return g.build();
  };
  const legsA = new THREE.Mesh(legGeo(1), tinted(shade(tint, 0.35))), legsB = new THREE.Mesh(legGeo(-1), tinted(shade(tint, 0.35)));
  const eg = new Geo().orb(0.085, 0xff3a2a, { p: [0.13, 0.5, 0.6] }).orb(0.085, 0xff3a2a, { p: [-0.13, 0.5, 0.6] }).orb(0.05, 0xffb0a0, { p: [0.05, 0.56, 0.64] }).orb(0.05, 0xffb0a0, { p: [-0.05, 0.56, 0.64] });
  const g = group(body, legsA, legsB, eg.mesh(HOT, false));
  g.userData = { body, legsA, legsB, flashParts: [body] };
  return g;
}

/** stinger — a toxic wasp. Glowing tail is the weak spot */
export function stinger(tint) {
  const body = new Geo().ball(0.34, 0xffffff, { p: [0, 0, 0.3], s: [1, 0.95, 1.05] }).ball(0.3, 0x2a2a2a, { p: [0, 0, -0.05], s: [0.9, 0.9, 0.9] })
    .ball(0.42, 0xffffff, { p: [0, -0.1, -0.62], s: [0.85, 0.85, 1.35], jit: 0.05 }).tor(0.33, 0.07, 0x1c1c1c, { p: [0, -0.08, -0.5], r: [0, 0, 0], ts: 14 }).tor(0.3, 0.07, 0x1c1c1c, { p: [0, -0.12, -0.82], ts: 14 })
    .cone(0.04, 0.3, 0x222222, { p: [0.12, 0.3, 0.5], r: [0.6, 0, -0.3], seg: 4 }).cone(0.04, 0.3, 0x222222, { p: [-0.12, 0.3, 0.5], r: [0.6, 0, 0.3], seg: 4 }).mesh(shellMat(tint));
  const tail = new Geo().cone(0.11, 0.6, 0xd8ff6a, { p: [0, -0.2, -1.32], r: [-H - 0.25, 0, 0], seg: 6 }).orb(0.17, 0xb8ff4a, { p: [0, -0.14, -1.08] }).mesh(HOT, false);
  const wingGeo = new Geo().cone(0.3, 1.2, 0xffffff, { p: [0.62, 0, 0], r: [0, 0, -H], s: [1, 1, 0.04], seg: 6 }).build();
  const wm = memo('wingGlass', () => new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  const wingL = at(new THREE.Mesh(wingGeo, wm), 0.12, 0.26, -0.05), wingR = at(new THREE.Mesh(wingGeo, wm), -0.12, 0.26, -0.05); wingR.scale.x = -1;
  const eg = new Geo().orb(0.15, 0xff3a2a, { p: [0.19, 0.08, 0.5], s: [0.8, 1.2, 1] }).orb(0.15, 0xff3a2a, { p: [-0.19, 0.08, 0.5], s: [0.8, 1.2, 1] });
  const g = group(body, tail, wingL, wingR, eg.mesh(HOT, false));
  g.userData = { body, tail, wingL, wingR, flashParts: [body], muzzle: new THREE.Vector3(0, -0.2, 0.5) };
  return g;
}

/** boomer — a walking bomb with a lit fuse */
export function boomer(tint) {
  const body = new Geo().ball(0.9, 0x3a3a3a, { p: [0, 1.15, 0], jit: 0.1 }).cyl(0.3, 0.34, 0.2, 0x555555, { p: [0, 2.05, 0], seg: 10 }).cyl(0.04, 0.04, 0.4, 0xc8b890, { p: [0.08, 2.3, 0], r: [0, 0, -0.4], seg: 5 })
    .ball(0.34, 0x4a4a4a, { p: [0.72, 0.9, 0.2], s: [1, 0.7, 1] }).ball(0.3, 0x4a4a4a, { p: [-0.7, 1.0, -0.2], s: [1, 0.7, 1] }).mesh(rockMat(mix(0x8a8a8a, tint, 0.25)));
  const cg = new Geo();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, t = 0.4 + (i % 3) * 0.5; cg.box(0.07, 0.5, 0.05, 0xffffff, { p: [Math.sin(a) * Math.sin(t) * 0.9, 1.15 + Math.cos(t) * 0.86, Math.cos(a) * Math.sin(t) * 0.9], r: [t - H, a, i] }); }
  eyes(cg, 0.3, 1.3, 0.76, 0.2, 0xfff2a0, 0x3a0a0a); angry(cg, 0.3, 1.62, 0.84, 0.36, 0x1a1a1a);
  cg.orb(0.11, 0xffffff, { p: [0.17, 2.48, 0] });
  const core = cg.mesh(memo('hot' + tint, () => { const m = glowMat({ gain: 1.4 }); m.color.multiply(new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.35)); return m; }), false);
  const legGeo = new Geo().cyl(0.12, 0.1, 0.45, 0x2a2a2a, { p: [0, -0.22, 0], seg: 6 }).ball(0.2, 0x1c1c1c, { p: [0, -0.46, 0.1], s: [1, 0.55, 1.5] }).build();
  const legL = at(new THREE.Mesh(legGeo, MAT.rubber), 0.34, 0.52, 0), legR = at(new THREE.Mesh(legGeo, MAT.rubber), -0.34, 0.52, 0);
  legL.castShadow = legR.castShadow = true;
  const g = group(body, core, legL, legR);
  g.userData = { body, core, legL, legR, flashParts: [body] };
  return g;
}

/** wisp — a cold spirit that fades in and out */
export function wisp(tint) {
  const mat = spirit(tint, 0.78).clone();
  mat.customProgramCacheKey = () => 'wisp' + (GFX.tier.post ? 'p' : 'n');
  const body = new Geo().ball(0.62, 0xffffff, { p: [0, 1.5, 0], s: [1, 1.1, 1] }).cone(0.6, 1.5, 0xdddddd, { p: [0, 0.62, 0], r: [PI, 0, 0], seg: 10, top: 0xffffff })
    .cone(0.16, 0.7, 0xeeeeee, { p: [0.36, 0.3, 0.1], r: [PI, 0, 0.2], seg: 6 }).cone(0.14, 0.6, 0xeeeeee, { p: [-0.3, 0.24, -0.2], r: [PI, 0, -0.2], seg: 6 })
    .ball(0.2, 0xffffff, { p: [0.72, 1.25, 0.25], s: [0.8, 1.3, 0.8] }).ball(0.2, 0xffffff, { p: [-0.72, 1.25, 0.25], s: [0.8, 1.3, 0.8] }).mesh(mat, false);
  const eg = new Geo().orb(0.13, 0xffffff, { p: [0.22, 1.6, 0.5], s: [0.8, 1.5, 0.6] }).orb(0.13, 0xffffff, { p: [-0.22, 1.6, 0.5], s: [0.8, 1.5, 0.6] }).orb(0.14, 0xdff6ff, { p: [0, 1.28, 0.54], s: [1, 1.4, 0.5] });
  const face = eg.mesh(HOT, false);
  const g = group(body, face);
  g.userData = { body, face, mat, flashParts: [], muzzle: new THREE.Vector3(0, 1.4, 0.7) };
  return g;
}
/** mirror — one of Glacia's decoys */
export function mirror(tint) { const g = glacia(tint); g.userData.decoy = true; return g; }

/** sparkjelly — floats and calls lightning */
export function jelly(tint) {
  const mat = memo('jelly' + tint, () => { const c = new THREE.Color(tint); return pbr({ color: tint, roughness: 0.1, transparent: true, opacity: 0.72, emissive: c.clone().multiplyScalar(0.3), side: THREE.DoubleSide }, { bump: 0.4, tone: 0.2, wobble: 0.05, rim: [c.r * 1.6, c.g * 1.6, c.b * 1.6, 1.8] }); });
  const dome = new Geo().dome(0.9, 0xffffff, { p: [0, 0, 0], s: [1, 0.8, 1] }).tor(0.86, 0.09, 0xeeeeee, { r: [H, 0, 0], ts: 20 }).mesh(mat);
  const tg = new Geo();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, r = 0.55; tg.cone(0.07, 1.3 + (i % 3) * 0.3, 0xffffff, { p: [Math.cos(a) * r, -0.7 - (i % 3) * 0.15, Math.sin(a) * r], r: [PI, 0, 0], seg: 5 }); }
  const tent = tg.mesh(mat, false);
  const core = new Geo().orb(0.36, 0xffffff, { p: [0, 0.2, 0] }).orb(0.14, 0xffffff, { p: [0.25, 0.1, 0.62] }).orb(0.14, 0xffffff, { p: [-0.25, 0.1, 0.62] }).mesh(memo('hot' + tint + 'j', () => { const m = glowMat({ gain: 1.6 }); m.color.multiply(new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.5)); return m; }), false);
  const g = group(dome, tent, core);
  g.userData = { dome, tent, core, flashParts: [dome], muzzle: new THREE.Vector3(0, -0.3, 0) };
  return g;
}

/** burrower — a tunnelling scorpion */
export function burrower(tint) {
  const m = shellMat(tint);
  const bg = new Geo().ball(0.75, 0xffffff, { p: [0, 0.62, 0], s: [1.05, 0.6, 1.4], jit: 0.1 }).ball(0.5, 0xdddddd, { p: [0, 0.62, 0.85], s: [1.1, 0.6, 0.9] });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) bg.cyl(0.07, 0.05, 0.8, 0x444444, { p: [s * 0.95, 0.42, 0.4 - i * 0.5], r: [0, 0, s * 0.95], seg: 4 });
  const body = bg.mesh(m);
  const clawGeo = new Geo().cyl(0.1, 0.12, 0.7, 0xeeeeee, { p: [0, 0, 0.35], r: [H, 0, 0], seg: 6 }).ball(0.3, 0xffffff, { p: [0, 0, 0.85], s: [0.8, 0.6, 1.2] })
    .cone(0.12, 0.55, 0xcccccc, { p: [0.12, 0, 1.3], r: [H, 0, 0.2], seg: 4 }).cone(0.1, 0.5, 0xcccccc, { p: [-0.14, 0, 1.25], r: [H, 0, -0.25], seg: 4 }).build();
  const clawL = at(new THREE.Mesh(clawGeo, m), 0.6, 0.6, 0.9), clawR = at(new THREE.Mesh(clawGeo, m), -0.6, 0.6, 0.9); clawL.rotation.y = 0.5; clawR.rotation.y = -0.5;
  const tg = new Geo(); let ty = 0, tz = 0, ang = 0.5;
  for (let i = 0; i < 5; i++) { tg.ball(0.24 - i * 0.02, 0xffffff, { p: [0, ty, tz], s: [1, 1, 1.2] }); ang += 0.42; ty += Math.sin(ang) * 0.42; tz -= Math.cos(ang) * 0.42; }
  const tailShell = tg.mesh(m);
  const sting = new Geo().cone(0.14, 0.6, 0xffffff, { p: [0, ty - 0.1, tz + 0.5], r: [H + 0.5, 0, 0], seg: 6 }).orb(0.2, 0xffffff, { p: [0, ty, tz + 0.2] }).mesh(HOT, false);
  const tail = group(tailShell, sting); tail.position.set(0, 0.8, -0.95);
  const eg = new Geo(); for (const s of [-1, 1]) eg.orb(0.09, 0xff3a2a, { p: [s * 0.2, 0.82, 1.2] }).orb(0.06, 0xff3a2a, { p: [s * 0.38, 0.78, 1.08] });
  const top = group(body, clawL, clawR, tail, eg.mesh(HOT, false));
  const mound = new Geo().cone(1.5, 0.8, 0xa08060, { p: [0, 0.35, 0], seg: 9, jit: 0.3 }).ball(0.3, 0x8a6a4a, { p: [0.9, 0.15, 0.4], d: 1, jit: 0.3 }).ball(0.26, 0x8a6a4a, { p: [-0.8, 0.12, -0.5], d: 1, jit: 0.3 }).mesh(rockMat(0xc8a880), false);
  mound.visible = false;
  const g = group(top, mound);
  g.userData = { top, body, clawL, clawR, tail, mound, flashParts: [body, tailShell, clawL, clawR] };
  return g;
}

/** golem — living boulders with a glowing heart. Tint decides rock, lava or frost */
export function golem(tint) {
  const c = new THREE.Color(tint), hot = c.r > c.b * 1.6, cold = c.b > c.r * 1.25;
  const m = cold ? iceMat(mix(0xcfefff, tint, 0.3)) : rockMat(hot ? 0x4a3a36 : mix(0x9a8f88, tint, 0.25));
  const rock = (g, r, p, s = [1, 1, 1]) => g.ball(r, 0xffffff, { d: 1, flat: true, p, s, jit: 0.3 });
  const tg = new Geo();
  rock(tg, 1.5, [0, 2.9, 0], [1.2, 1.05, 0.95]); rock(tg, 1.05, [0, 1.5, 0], [1.15, 0.8, 0.9]); rock(tg, 0.7, [0, 4.35, 0.25]);
  rock(tg, 0.75, [1.55, 3.7, 0], [1.1, 0.8, 1]); rock(tg, 0.75, [-1.55, 3.7, 0], [1.1, 0.8, 1]);
  for (const s of [-1, 1]) { rock(tg, 0.62, [s * 0.72, 0.85, 0], [0.9, 1.3, 0.9]); rock(tg, 0.6, [s * 0.76, 0.3, 0.18], [1, 0.55, 1.3]); }
  const torso = tg.mesh(m);
  const ag = new Geo(); rock(ag, 0.55, [0, -0.7, 0], [0.9, 1.4, 0.9]); rock(ag, 0.5, [0, -1.75, 0.1], [0.9, 1.2, 0.9]); rock(ag, 0.85, [0, -2.75, 0.2]);
  const armGeo = ag.build();
  const armL = at(new THREE.Mesh(armGeo, m), 1.95, 3.7, 0), armR = at(new THREE.Mesh(armGeo, m), -1.95, 3.7, 0);
  armL.castShadow = armR.castShadow = true;
  const glowCol = hot ? 0xff8a2a : cold ? 0x9fe8ff : tint;
  const hg = new Geo().orb(0.52, 0xffffff, { p: [0, 2.9, 0.95], s: [1, 1, 0.6] });
  angry(hg, 0.26, 4.42, 0.86, 0.3, 0xffffff);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1.2 + (i % 4) * 0.8; hg.box(0.09, 0.7, 0.06, 0xffffff, { p: [Math.sin(a) * 1.25, y, Math.cos(a) * 1.0 + 0.1], r: [0.2, a, i * 0.7] }); }
  const heart = hg.mesh(memo('hot' + glowCol + 'g', () => { const mm = glowMat({ gain: 1.7 }); mm.color.multiply(new THREE.Color(glowCol).lerp(new THREE.Color(0xffffff), 0.3)); return mm; }), false);
  const g = group(torso, armL, armR, heart);
  g.userData = { torso, armL, armR, heart, flashParts: [torso, armL, armR], muzzle: new THREE.Vector3(1.9, 4.6, 0.8) };
  return g;
}

// ═════════════ island bosses ═════════════
const hotOf = (hex, gain = 1.8) => memo('hotb' + hex + gain, () => { const m = glowMat({ gain }); m.color.multiply(new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.25)); return m; });

/** Voltra — a storm eel that swims through the air. userData.pose animates the chain. */
export function voltra(tint) {
  const m = gooMat(tint, 0.03), dark = shellMat(shade(tint, 0.35));
  const N = 11, segs = [];
  const head = group(
    new Geo().ball(1.5, 0xffffff, { p: [0, 0, 0.3], s: [1, 0.85, 1.5], jit: 0.06 }).ball(1.0, 0xdddddd, { p: [0, -0.5, 1.6], s: [1.1, 0.5, 1.2] })
      .cone(0.4, 1.6, 0xeeeeee, { p: [0.7, 1.2, -0.3], r: [-0.6, 0, -0.3], s: [1, 1, 0.3], seg: 5 }).cone(0.4, 1.6, 0xeeeeee, { p: [-0.7, 1.2, -0.3], r: [-0.6, 0, 0.3], s: [1, 1, 0.3], seg: 5 }).mesh(m),
    (() => { const e = new Geo(); eyes(e, 0.95, 0.35, 1.5, 0.36, 0xfff2a0, 0x1a1a3a); angry(e, 0.9, 0.86, 1.72, 0.7, 0x10142a); for (let i = -3; i <= 3; i++) e.cone(0.12, 0.5, 0xffffff, { p: [i * 0.3, -0.32, 2.55 - Math.abs(i) * 0.12], r: [PI, 0, 0], seg: 4 }); e.orb(0.4, 0xffffff, { p: [0, 1.5, 0.6] }); return e.mesh(hotOf(0xbfe0ff), false); })(),
  );
  const jaw = new Geo().ball(0.95, 0xdddddd, { p: [0, 0, 0.6], s: [1.05, 0.35, 1.3] }).mesh(dark); jaw.position.set(0, -0.75, 1.0); head.add(jaw);
  const segGeo = new Geo().ball(1.0, 0xffffff, { s: [1, 1, 1.25], jit: 0.07 }).cone(0.4, 1.3, 0xdddddd, { p: [0, 1.15, 0], s: [0.3, 1, 1], seg: 5 }).build();
  const nodeGeo = new Geo().orb(0.3, 0xffffff, { p: [0.95, 0, 0] }).orb(0.3, 0xffffff, { p: [-0.95, 0, 0] }).build(), nodeMat = hotOf(0x9fd8ff, 2.2);
  for (let i = 0; i < N; i++) {
    const s = 1.05 - (i / N) * 0.6, sm = new THREE.Mesh(segGeo, m); sm.castShadow = true;
    const sg = group(sm, new THREE.Mesh(nodeGeo, nodeMat)); sg.scale.setScalar(s); segs.push(sg);
  }
  const tail = new Geo().cone(0.9, 2.6, 0xffffff, { p: [0, 0, -1.2], r: [-H, 0, 0], s: [0.25, 1, 1.6], seg: 6 }).mesh(m);
  segs[N - 1].add(tail);
  const g = group(head, ...segs);
  const hist = [];
  g.userData = { head, jaw, segs, flashParts: [head.children[0], ...segs.map((s) => s.children[0])],
    /** head leads; the body follows the head's recent path */
    pose(c) {
      head.rotation.set(Math.sin(c.t * 1.3) * 0.12 - c.wind * 0.4, 0, Math.sin(c.t * 0.9) * 0.1);
      jaw.rotation.x = 0.15 + c.wind * 0.7 + Math.abs(Math.sin(c.t * 2)) * 0.1;
      g.updateMatrixWorld(true);
      const hp = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
      if (!hist.length || hist[0].distanceToSquared(hp) > 0.16) { hist.unshift(hp); if (hist.length > 90) hist.pop(); }
      const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), prev = new THREE.Vector3().copy(hp), up = new THREE.Vector3(0, 1, 0), q = new THREE.Matrix4();
      for (let i = 0; i < N; i++) {
        const idx = Math.min(hist.length - 1, (i + 1) * 4), w = (hist[idx] || hp).clone();
        w.y += Math.sin(c.t * 3 - i * 0.7) * 0.5; w.x += Math.cos(c.t * 2.2 - i * 0.6) * 0.3;
        if (hist.length < 6) w.set(hp.x - Math.sin(g.rotation.y) * (i + 1) * 1.5, hp.y + Math.sin(c.t * 3 - i * 0.7) * 0.5, hp.z - Math.cos(g.rotation.y) * (i + 1) * 1.5);
        q.lookAt(w, prev, up);
        segs[i].position.copy(w).applyMatrix4(inv);
        segs[i].quaternion.setFromRotationMatrix(q).premultiply(g.quaternion.clone().invert());
        segs[i].children[1].scale.setScalar(1 + Math.sin(c.t * 9 - i) * 0.25 + c.wind * 0.6);
        prev.copy(w);
      }
    } };
  return g;
}

/** King Skitter — the sand scorpion */
export function skitterking(tint) {
  const m = shellMat(tint), dark = shellMat(shade(tint, 0.4));
  const bg = new Geo().ball(3.0, 0xffffff, { p: [0, 2.3, 0], s: [1.1, 0.55, 1.5], jit: 0.1 }).ball(2.0, 0xdddddd, { p: [0, 2.2, 3.3], s: [1.15, 0.6, 1.0] })
    .ball(1.2, 0xeeeeee, { p: [1.6, 3.0, -0.6], s: [1, 0.6, 1.4] }).ball(1.2, 0xeeeeee, { p: [-1.6, 3.0, -0.6], s: [1, 0.6, 1.4] });
  for (let i = 0; i < 5; i++) bg.cone(0.35, 1.1, 0xbbbbbb, { p: [0, 3.9 - i * 0.05, 1.6 - i * 1.0], r: [-0.3, 0, 0], seg: 4 });
  const body = bg.mesh(m);
  const legGeo = new Geo().cyl(0.26, 0.2, 3.0, 0xffffff, { p: [1.3, 0.9, 0], r: [0, 0, -1.0], seg: 5 }).cyl(0.2, 0.08, 3.2, 0xcccccc, { p: [3.0, 0.1, 0], r: [0, 0, 0.35], seg: 5 }).build();
  const legs = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const l = new THREE.Mesh(legGeo, dark); l.position.set(s * 2.4, 2.0, 2.2 - i * 1.5); l.scale.x = s; l.rotation.y = s * (0.5 - i * 0.3); l.castShadow = true; legs.push(l); }
  const clawGeo = new Geo().cyl(0.4, 0.5, 2.6, 0xeeeeee, { p: [0, 0, 1.3], r: [H, 0, 0], seg: 7 }).ball(1.25, 0xffffff, { p: [0, 0, 3.4], s: [0.9, 0.6, 1.3], jit: 0.1 })
    .cone(0.5, 2.3, 0xcccccc, { p: [0.55, 0, 5.2], r: [H, 0, 0.18], s: [1, 1, 0.6], seg: 5 }).cone(0.42, 2.0, 0xcccccc, { p: [-0.6, 0, 5.0], r: [H, 0, -0.3], s: [1, 1, 0.6], seg: 5 }).build();
  const clawL = at(new THREE.Mesh(clawGeo, m), 2.0, 2.2, 3.6), clawR = at(new THREE.Mesh(clawGeo, m), -2.0, 2.2, 3.6); clawL.castShadow = clawR.castShadow = true;
  // tail: a chain of pivots curling up and over
  const tailSegs = []; let parent = null; const tail = new THREE.Group(); tail.position.set(0, 2.6, -3.6);
  const tsGeo = new Geo().ball(0.95, 0xffffff, { p: [0, 0.9, 0], s: [1, 1.25, 1], jit: 0.1 }).build();
  for (let i = 0; i < 6; i++) { const p = new THREE.Group(); const sm = new THREE.Mesh(tsGeo, m); sm.castShadow = true; sm.scale.setScalar(1 - i * 0.07); p.add(sm); p.position.y = i ? 1.75 : 0; (parent || tail).add(p); parent = p; tailSegs.push(p); }
  const sting = new Geo().orb(0.85, 0xffffff, { p: [0, 1.6, 0] }).cone(0.5, 2.4, 0xffffff, { p: [0, 2.9, 0.5], r: [0.5, 0, 0], seg: 7 }).mesh(hotOf(0xb8ff4a, 2), false);
  parent.add(sting);
  const eg = new Geo(); for (const s of [-1, 1]) { eg.orb(0.32, 0xff3a2a, { p: [s * 0.7, 3.2, 4.6] }).orb(0.2, 0xff3a2a, { p: [s * 1.3, 3.0, 4.2] }).orb(0.16, 0xff3a2a, { p: [s * 0.3, 3.4, 4.75] }); }
  eg.orb(0.9, 0xffb040, { p: [0, 3.75, -0.2], s: [1, 0.5, 1.3] });
  const face = eg.mesh(hotOf(0xff5a3a, 1.8), false);
  const top = group(body, ...legs, clawL, clawR, tail, face);
  const mound = new Geo().cone(6, 2.2, 0xa08060, { p: [0, 1, 0], seg: 12, jit: 0.3 }).mesh(rockMat(0xc8a880), false); mound.visible = false;
  const g = group(top, mound);
  g.userData = { top, body, legs, clawL, clawR, tailSegs, mound, flashParts: [body, clawL, clawR, ...tailSegs.map((s) => s.children[0])],
    pose(c) {
      legs.forEach((l, i) => { l.rotation.z = Math.sin(c.t * 9 * c.move + i * 1.9) * 0.22 * c.move * (i % 2 ? 1 : -1); });
      const snap = c.strike > 0 ? Math.sin(c.strike * PI) : 0, open = 0.35 + Math.sin(c.t * 2) * 0.1 + c.wind * 0.5;
      clawL.rotation.set(-c.wind * 0.5 + snap * 0.6, open - snap * 0.6, 0); clawR.rotation.set(-c.wind * 0.5 + snap * 0.6, -open + snap * 0.6, 0);
      const curl = 0.42 + Math.sin(c.t * 1.6) * 0.04 - c.wind * 0.16 + (c.tail || 0) * 0.3;
      tailSegs.forEach((s, i) => { s.rotation.x = i === 0 ? -0.5 + curl * 0.4 : curl + (c.tail || 0) * 0.12; s.rotation.z = Math.sin(c.t * 1.3 + i * 0.5) * 0.05; });
      top.position.y = Math.sin(c.t * 2.2) * 0.12 - (c.stun ? 1.1 : 0); top.rotation.z = c.stun ? 0.12 : 0;
    } };
  return g;
}

/** Magmaw — the lava golem */
export function magmaw(tint) {
  const m = rockMat(0x3a2e2c), hot = hotOf(0xff7a1a, 2.0);
  const rock = (g, r, p, s = [1, 1, 1]) => g.ball(r, 0xffffff, { d: 1, flat: true, p, s, jit: 0.35 });
  const tg = new Geo();
  rock(tg, 3.2, [0, 6.0, 0], [1.25, 1.0, 1.0]); rock(tg, 2.3, [0, 3.2, 0], [1.2, 0.8, 0.95]); rock(tg, 1.6, [3.4, 7.8, 0], [1.2, 0.85, 1.1]); rock(tg, 1.6, [-3.4, 7.8, 0], [1.2, 0.85, 1.1]);
  for (const s of [-1, 1]) { rock(tg, 1.35, [s * 1.6, 1.9, 0], [0.95, 1.4, 0.95]); rock(tg, 1.3, [s * 1.7, 0.65, 0.4], [1.1, 0.55, 1.4]); tg.cone(0.6, 2.2, 0xdddddd, { p: [s * 3.6, 9.3, 0], r: [0, 0, -s * 0.5], seg: 5 }); tg.cone(0.45, 1.6, 0xdddddd, { p: [s * 2.2, 9.0, -0.8], r: [-0.3, 0, -s * 0.2], seg: 5 }); }
  const torso = tg.mesh(m);
  const hg = new Geo(); rock(hg, 1.5, [0, 0, 0], [1.05, 0.9, 1]); hg.cone(0.5, 1.8, 0xcccccc, { p: [1.0, 1.2, 0], r: [0, 0, -0.5], seg: 5 }).cone(0.5, 1.8, 0xcccccc, { p: [-1.0, 1.2, 0], r: [0, 0, 0.5], seg: 5 });
  const headRock = hg.mesh(m);
  const fg = new Geo(); angry(fg, 0.55, 0.25, 1.32, 0.62, 0xffffff); fg.orb(0.8, 0xffffff, { p: [0, -0.7, 1.05], s: [1.2, 0.5, 0.5] });
  const head = group(headRock, fg.mesh(hot, false)); head.position.set(0, 9.0, 0.9);
  const ag = new Geo(); rock(ag, 1.2, [0, -1.5, 0], [0.9, 1.5, 0.9]); rock(ag, 1.1, [0, -3.8, 0.2], [0.9, 1.3, 0.9]); rock(ag, 1.9, [0, -6.0, 0.4]);
  const armGeo = ag.build(), vg = new Geo();
  for (let i = 0; i < 5; i++) vg.box(0.16, 1.4, 0.12, 0xffffff, { p: [Math.sin(i * 2.1) * 0.9, -1.4 - i * 1.05, Math.cos(i * 2.1) * 0.9], r: [0.2, i * 2.1, i] });
  const veinGeo = vg.build();
  const mkArm = (s) => { const a = group(new THREE.Mesh(armGeo, m), new THREE.Mesh(veinGeo, hot)); a.children[0].castShadow = true; a.position.set(s * 4.4, 7.8, 0); return a; };
  const armL = mkArm(1), armR = mkArm(-1);
  const cg = new Geo().orb(1.35, 0xffffff, { p: [0, 6.0, 2.5], s: [1, 1, 0.55] });
  for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 2.2 + (i % 6) * 1.1; cg.box(0.2, 1.5, 0.12, 0xffffff, { p: [Math.sin(a) * 3.0, y, Math.cos(a) * 2.3 + 0.3], r: [0.2, a, i * 0.7] }); }
  const heart = cg.mesh(hot, false);
  const g = group(torso, head, armL, armR, heart);
  g.userData = { torso, head, armL, armR, heart, flashParts: [torso, headRock, armL.children[0], armR.children[0]], muzzle: new THREE.Vector3(0, 8.4, 2.4),
    pose(c) {
      const sw = Math.sin(c.t * 3.2 * Math.max(c.move, 0.2)) * 0.25 * c.move, slam = c.strike > 0 ? Math.sin(Math.min(1, c.strike) * H) : 0;
      armL.rotation.x = sw - c.wind * 2.5 + slam * 3.0; armR.rotation.x = -sw - c.wind * 2.5 + slam * 3.0;
      armL.rotation.z = c.wind * 0.3 + (c.stun ? 0.5 : 0); armR.rotation.z = -c.wind * 0.3 - (c.stun ? 0.5 : 0);
      head.rotation.x = c.stun ? 0.6 : Math.sin(c.t * 1.1) * 0.05 - c.wind * 0.3; head.rotation.y = Math.sin(c.t * 0.7) * 0.12;
      heart.scale.setScalar(1 + Math.sin(c.t * 4) * 0.03 + c.wind * 0.05);
      g.position.y += Math.abs(Math.sin(c.t * 3.2)) * 0.25 * c.move;
      torso.rotation.x = head.position.z > 0 ? c.wind * -0.08 + (c.stun ? 0.18 : 0) : 0;
    } };
  return g;
}

/** Glacia — the frost wraith */
export function glacia(tint) {
  const cloth = spirit(mix(tint, 0xffffff, 0.3), 0.9).clone(); cloth.side = THREE.DoubleSide; cloth.customProgramCacheKey = () => 'glacia' + (GFX.tier.post ? 'p' : 'n');
  const ice = iceMat(0xbfeaff);
  const robe = new Geo().cone(2.3, 5.4, 0xdddddd, { p: [0, 2.3, 0], seg: 14, top: 0xffffff, open: true }).ball(1.15, 0xffffff, { p: [0, 5.1, 0], s: [1.25, 1.05, 0.85] })
    .cone(0.7, 2.6, 0xcccccc, { p: [1.2, 0.2, 0.3], r: [PI, 0, 0.3], seg: 6 }).cone(0.6, 2.2, 0xcccccc, { p: [-1.1, 0.1, -0.5], r: [PI, 0, -0.3], seg: 6 }).cone(0.6, 2.0, 0xcccccc, { p: [0.1, 0, -1.2], r: [PI + 0.3, 0, 0], seg: 6 }).mesh(cloth, false);
  const headShell = new Geo().ball(0.95, 0xffffff, { p: [0, 0, 0], s: [0.95, 1.15, 0.95] }).mesh(ice);
  const crown = new Geo(); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; crown.cone(0.2, 1.3 + (i === 3 ? 0.9 : (i % 2) * 0.4), 0xffffff, { p: [Math.sin(a) * 0.85, 1.15, Math.cos(a) * 0.3 - 0.2], r: [-0.25, 0, -Math.sin(a) * 0.5], seg: 4 }); }
  const fg = new Geo().orb(0.2, 0xffffff, { p: [0.33, 0.1, 0.82], s: [1.2, 0.55, 0.5] }).orb(0.2, 0xffffff, { p: [-0.33, 0.1, 0.82], s: [1.2, 0.55, 0.5] }).orb(0.14, 0xffffff, { p: [0, -0.5, 0.82], s: [1.2, 0.6, 0.4] });
  const head = group(headShell, crown.mesh(ice), fg.mesh(hotOf(0x9fe8ff, 2.2), false)); head.position.set(0, 6.5, 0.2);
  const armGeo = new Geo().cyl(0.26, 0.2, 2.2, 0xffffff, { p: [0, -1.1, 0], seg: 6 }).ball(0.4, 0xffffff, { p: [0, -2.4, 0] }).cone(0.12, 1.0, 0xffffff, { p: [0.2, -3.1, 0.1], r: [PI, 0, 0.2], seg: 4 }).cone(0.12, 1.1, 0xffffff, { p: [-0.15, -3.2, 0.1], r: [PI, 0, -0.15], seg: 4 }).cone(0.12, 0.9, 0xffffff, { p: [0, -3.1, -0.2], r: [PI - 0.2, 0, 0], seg: 4 }).build();
  const armL = at(new THREE.Mesh(armGeo, ice), 1.6, 5.4, 0.2), armR = at(new THREE.Mesh(armGeo, ice), -1.6, 5.4, 0.2);
  const shards = new THREE.Group(); shards.position.y = 4.2;
  const shardGeo = new Geo().ball(0.5, 0xffffff, { d: 0, s: [0.5, 1.6, 0.5] }).build();
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(shardGeo, ice); const a = (i / 6) * TAU; s.position.set(Math.cos(a) * 3.4, Math.sin(i * 1.7) * 0.8, Math.sin(a) * 3.4); s.rotation.set(i, i * 2, i * 3); shards.add(s); }
  const core = new Geo().orb(0.6, 0xffffff, { p: [0, 4.6, 0.75], s: [1, 1, 0.5] }).mesh(hotOf(0x9fe8ff, 2.4), false);
  const g = group(robe, head, armL, armR, shards, core);
  g.userData = { robe, head, armL, armR, shards, core, mat: cloth, flashParts: [headShell, armL, armR], muzzle: new THREE.Vector3(0, 5, 1.5),
    pose(c) {
      g.position.y += 1.2 + Math.sin(c.t * 1.5) * 0.4;
      robe.rotation.y = Math.sin(c.t * 0.8) * 0.25; robe.scale.set(1 + Math.sin(c.t * 2.1) * 0.04, 1, 1 + Math.cos(c.t * 1.9) * 0.04);
      const cast = c.wind, strike = c.strike > 0 ? Math.sin(c.strike * PI) : 0;
      armL.rotation.set(-cast * 2.6 - strike * 0.6, 0, 0.35 + Math.sin(c.t * 1.2) * 0.1 + cast * 0.5); armR.rotation.set(-cast * 2.6 - strike * 0.6, 0, -0.35 - Math.sin(c.t * 1.2) * 0.1 - cast * 0.5);
      head.rotation.set(c.stun ? 0.5 : -cast * 0.25, Math.sin(c.t * 0.6) * 0.15, c.stun ? 0.2 : 0);
      shards.rotation.y = c.t * (0.6 + cast * 2.4); shards.scale.setScalar(1 - cast * 0.3);
      core.scale.setScalar(1 + Math.sin(c.t * 5) * 0.08 + cast * 0.3);
    } };
  return g;
}

/** NOVA — the lonely star: a caretaker machine wrapped in goo */
export function nova(tint) {
  const shell = tinted(0xe8ecf6, true), darkM = tinted(0x39415c, true);
  const bodyG = new Geo().ball(3.4, 0xffffff, { p: [0, 0, 0], d: 3 }).tor(3.5, 0.32, 0x8a94ae, { r: [H, 0, 0], ts: 28 }).cyl(1.2, 1.5, 1.2, 0x8a94ae, { p: [0, -3.5, 0], seg: 12 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; bodyG.box(1.4, 0.5, 0.5, 0x6a7490, { p: [Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5], r: [0, -a, 0] }); }
  const body = bodyG.mesh(shell);
  const eyeG = new Geo().orb(1.75, 0x10142a, { p: [0, 0.2, 2.25], s: [1, 1, 0.55] });
  const socket = eyeG.mesh(darkM);
  const iris = new Geo().orb(1.15, 0xffffff, { p: [0, 0, 0], s: [1, 1, 0.4] }).orb(0.5, 0x10142a, { p: [0, 0, 0.42], s: [1, 1, 0.3] }).orb(0.2, 0xffffff, { p: [0.3, 0.3, 0.6] }).mesh(hotOf(tint, 2.2), false);
  iris.position.set(0, 0.2, 2.95);
  const goo = new Geo().ball(2.6, 0xffffff, { p: [0.6, 2.0, -0.4], s: [1.2, 0.7, 1.2], jit: 0.2 }).ball(1.2, 0xeeeeee, { p: [2.6, 0.9, 0.6], s: [0.8, 1.4, 0.8] }).ball(1.0, 0xeeeeee, { p: [-2.3, 1.2, -1.2], s: [0.8, 1.6, 0.8] })
    .ball(0.9, 0xeeeeee, { p: [-1.0, 1.8, 2.2], s: [0.8, 1.5, 0.7] }).ball(0.7, 0xeeeeee, { p: [1.4, 1.5, 2.4], s: [0.7, 1.7, 0.7] }).mesh(gooMat(0x9b4dff, 0.06));
  const mkRing = (R, col) => { const r = new Geo().tor(R, 0.16, 0xffffff, { ts: 36 }).mesh(hotOf(col, 1.6), false); return r; };
  const ringA = mkRing(5.2, tint), ringB = mkRing(6.0, 0x9fd8ff), ringC = mkRing(6.8, 0xff6ec7);
  const panelGeo = new Geo().box(0.2, 2.6, 4.6, 0x2a3a6a, { p: [0, 0, 0] }).box(0.26, 0.16, 4.8, 0xc8d2e6, { p: [0, 1.3, 0] }).box(0.26, 0.16, 4.8, 0xc8d2e6, { p: [0, -1.3, 0] }).box(0.3, 2.7, 0.16, 0xc8d2e6, { p: [0, 0, 0] }).cyl(0.2, 0.2, 2.0, 0x8a94ae, { p: [-1.0, 0, 0], r: [0, 0, H], seg: 6 }).build();
  const panels = [];
  for (const s of [-1, 1]) { const p = new THREE.Mesh(panelGeo, MAT.shiny); p.position.set(s * 5.6, 0, 0); p.scale.x = s; p.castShadow = true; panels.push(p); }
  const thr = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 12).rotateX(PI).translate(0, -1.7, 0), MAT.additive(0x9fd8ff, 0.7)); thr.position.y = -4.0;
  const core = group(body, socket, iris, goo, ...panels, thr);
  core.position.y = 6.5;
  const rings = group(ringA, ringB, ringC); rings.position.y = 6.5;
  const g = group(core, rings);
  g.userData = { core, iris, goo, rings, panels, flashParts: [body], muzzle: new THREE.Vector3(0, 6.7, 3.4),
    pose(c) {
      core.position.y = 6.5 + Math.sin(c.t * 1.2) * 0.5 - (c.stun ? 2.2 : 0);
      rings.position.y = core.position.y;
      const sp = 0.5 + c.wind * 3 + (c.phase || 0) * 0.35;
      ringA.rotation.set(c.t * sp, c.t * 0.3, 0); ringB.rotation.set(0.6, c.t * sp * 0.8, c.t * 0.5); ringC.rotation.set(c.t * 0.4, 0, c.t * sp * 0.7);
      rings.scale.setScalar(c.stun ? 0.55 : 1 + c.wind * 0.12);
      iris.scale.setScalar(c.stun ? 0.5 : 1 + c.wind * 0.35 + Math.sin(c.t * 3) * 0.04);
      iris.position.x = Math.sin(c.t * 0.9) * 0.25; iris.position.y = 0.2 + Math.cos(c.t * 0.7) * 0.2;
      panels[0].rotation.x = Math.sin(c.t * 0.8) * 0.3 + c.wind; panels[1].rotation.x = -Math.sin(c.t * 0.8) * 0.3 - c.wind;
      core.rotation.z = c.stun ? 0.35 : Math.sin(c.t * 0.5) * 0.05;
      thr.scale.set(1, c.stun ? 0.2 : 0.8 + Math.random() * 0.4, 1);
      goo.scale.setScalar(c.gooK ?? 1); goo.visible = (c.gooK ?? 1) > 0.02;
    } };
  return g;
}

// ═════════════ the ranger (player, squad, portraits) ═════════════
/**
 * A jointed humanoid ranger. look: { suit, helm, pack, a, b } (a/b index TINTS, -1 = suit default)
 * userData: { hips, torso, head, armL, foreL, armR, foreR, legL, shinL, legR, shinR, hand, pack, flashParts }
 */
export function ranger(look = {}) {
  const suit = SUITS[look.suit] || SUITS.ranger;
  const A = look.a >= 0 ? TINTS[look.a] : suit.a, B = look.b >= 0 ? TINTS[look.b] : suit.b;
  const trim = shade(A, 0.62), body = pbr({ roughness: 0.42, metalness: 0.25 }, { bump: 0.6, rough: 0.2, tone: 0.1, scale: 5 });
  const glow = glowMat({ gain: 1.3 });
  const part = (geo, x, y, z, parent) => { const m = new THREE.Mesh(geo.build(), body); m.castShadow = true; m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const root = new THREE.Group();
  const hips = part(new Geo().ball(0.2, trim, { s: [1.1, 0.75, 0.85] }).box(0.36, 0.07, 0.24, BLACK, { p: [0, 0.1, 0] }).box(0.1, 0.09, 0.05, B, { p: [0, 0.1, 0.12] }), 0, 0.92, 0, root);
  const torso = part(new Geo().ball(0.26, A, { p: [0, 0.3, 0], s: [1.08, 1.12, 0.78] }).ball(0.19, trim, { p: [0, 0.06, 0], s: [1.05, 0.9, 0.8] })
    .box(0.3, 0.2, 0.06, B, { p: [0, 0.36, 0.17], r: [-0.12, 0, 0] }).box(0.1, 0.07, 0.03, WHITE, { p: [0.07, 0.38, 0.205], r: [-0.12, 0, 0] })
    .ball(0.13, B, { p: [0.31, 0.48, 0], s: [1.1, 0.8, 1.1] }).ball(0.13, B, { p: [-0.31, 0.48, 0], s: [1.1, 0.8, 1.1] }).cyl(0.075, 0.09, 0.09, BLACK, { p: [0, 0.6, 0], seg: 8 }), 0, 0.06, 0, hips);
  // head and helmet
  const head = new THREE.Group(); head.position.set(0, 0.7, 0); torso.add(head);
  const hg = new Geo(), vis = new Geo();
  const helm = look.helm || 'classic';
  if (helm === 'bubble') {
    hg.ball(0.14, 0xf0c8a0, { p: [0, 0.14, 0] }).ball(0.15, 0x4a2a1a, { p: [0, 0.2, -0.03], s: [1, 0.8, 1] }).tor(0.19, 0.035, B, { p: [0, 0.0, 0], r: [H, 0, 0] });
    vis.orb(0.022, 0x10142a, { p: [0.05, 0.16, 0.13] }).orb(0.022, 0x10142a, { p: [-0.05, 0.16, 0.13] });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), MAT.glass); dome.position.y = 0.16; head.add(dome);
  } else {
    hg.ball(0.22, A, { p: [0, 0.16, 0], s: [1, 1.02, 1.05] }).ball(0.17, BLACK, { p: [0, 0.14, 0.085], s: [0.98, 0.72, 0.8] }).box(0.04, 0.16, 0.2, B, { p: [0, 0.34, -0.04], r: [0.25, 0, 0] });
    vis.box(0.22, 0.035, 0.02, B, { p: [0, 0.17, 0.215] });
    if (helm === 'classic') hg.cyl(0.06, 0.06, 0.05, B, { p: [0.22, 0.15, 0], r: [0, 0, H], seg: 8 }).cyl(0.06, 0.06, 0.05, B, { p: [-0.22, 0.15, 0], r: [0, 0, H], seg: 8 });
    if (helm === 'visor') { hg.cone(0.07, 0.34, B, { p: [0, 0.38, -0.12], r: [-0.9, 0, 0], s: [0.3, 1, 1], seg: 4 }); vis.box(0.3, 0.02, 0.02, B, { p: [0, 0.1, 0.2] }); }
    if (helm === 'horned') for (const s of [-1, 1]) hg.cone(0.055, 0.26, WHITE, { p: [s * 0.2, 0.33, 0], r: [0, 0, -s * 0.7], seg: 5 });
    if (helm === 'ears') for (const s of [-1, 1]) hg.cone(0.075, 0.17, A, { p: [s * 0.13, 0.4, 0], r: [0, 0, -s * 0.2], seg: 4 }).cone(0.04, 0.1, 0xffa8d0, { p: [s * 0.13, 0.39, 0.03], r: [0, 0, -s * 0.2], seg: 4 });
  }
  part(hg, 0, 0, 0, head);
  const visor = new THREE.Mesh(vis.build(), glow); head.add(visor);
  // arms
  const armGeo = () => new Geo().cyl(0.07, 0.062, 0.3, A, { p: [0, -0.15, 0], seg: 8 }).ball(0.07, trim, { p: [0, -0.3, 0] });
  const foreGeo = () => new Geo().cyl(0.064, 0.074, 0.26, trim, { p: [0, -0.13, 0], seg: 8 }).cyl(0.08, 0.08, 0.07, B, { p: [0, -0.2, 0], seg: 8 }).ball(0.075, BLACK, { p: [0, -0.31, 0], s: [1, 1.1, 1] });
  const armL = part(armGeo(), 0.35, 0.46, 0, torso), foreL = part(foreGeo(), 0, -0.3, 0, armL);
  const armR = part(armGeo(), -0.35, 0.46, 0, torso), foreR = part(foreGeo(), 0, -0.3, 0, armR);
  const hand = new THREE.Group(); hand.position.set(0, -0.33, 0.02); hand.rotation.x = -H; foreR.add(hand);
  // legs
  const legGeo = () => new Geo().cyl(0.095, 0.08, 0.4, trim, { p: [0, -0.2, 0], seg: 8 }).ball(0.085, A, { p: [0, -0.42, 0.01] });
  const shinGeo = () => new Geo().cyl(0.078, 0.09, 0.38, A, { p: [0, -0.19, 0], seg: 8 }).box(0.17, 0.11, 0.3, BLACK, { p: [0, -0.43, 0.05] }).box(0.17, 0.04, 0.3, B, { p: [0, -0.37, 0.05] });
  const legL = part(legGeo(), 0.12, -0.04, 0, hips), shinL = part(shinGeo(), 0, -0.43, 0, legL);
  const legR = part(legGeo(), -0.12, -0.04, 0, hips), shinR = part(shinGeo(), 0, -0.43, 0, legR);
  // backpack
  const pg = new Geo(), pk = look.pack || 'none'; let flame = null;
  if (pk === 'jet') { for (const s of [-1, 1]) pg.cyl(0.07, 0.085, 0.36, STEEL, { p: [s * 0.11, 0.3, -0.24], seg: 8 }).cone(0.07, 0.1, B, { p: [s * 0.11, 0.52, -0.24], seg: 8 }); flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8).rotateX(PI).translate(0, -0.17, 0), MAT.additive(0x6fe8ff, 0.85)); }
  else if (pk === 'wings') for (const s of [-1, 1]) pg.cone(0.2, 0.75, B, { p: [s * 0.36, 0.4, -0.26], r: [0.2, 0, -s * 1.1], s: [1, 1, 0.12], seg: 4 }).cone(0.14, 0.5, WHITE, { p: [s * 0.3, 0.26, -0.26], r: [0.2, 0, -s * 1.5], s: [1, 1, 0.12], seg: 4 });
  else if (pk === 'antenna') pg.box(0.26, 0.3, 0.12, DARK, { p: [0, 0.3, -0.23] }).cyl(0.012, 0.012, 0.6, STEEL, { p: [0.09, 0.74, -0.24], seg: 4 }).ball(0.035, B, { p: [0.09, 1.05, -0.24], d: 0 });
  else if (pk === 'tank') pg.cyl(0.13, 0.13, 0.36, B, { p: [0, 0.3, -0.26], seg: 10 }).ball(0.13, WHITE, { p: [0, 0.5, -0.26] }).tor(0.13, 0.02, STEEL, { p: [0, 0.3, -0.26], r: [H, 0, 0] });
  else pg.box(0.26, 0.26, 0.09, trim, { p: [0, 0.32, -0.2] });
  const pack = part(pg, 0, 0, 0, torso);
  if (flame) { flame.position.set(0, 0.12, -0.24); pack.add(flame); const f2 = flame.clone(); flame.position.x = 0.11; f2.position.set(-0.11, 0.12, -0.24); pack.add(f2); flame.userData.twin = f2; }
  root.userData = { hips, torso, head, visor, armL, foreL, armR, foreR, legL, shinL, legR, shinR, hand, pack, flame, colors: { A, B }, flashParts: [torso, hips], body };
  return root;
}

/**
 * Pose a ranger. c: { t, speed (0..1.6), air, aim (pitch), shoot (0..1 recoil), down (0..1), cheer (0..1), sit, swim }
 */
export function poseRanger(u, c) {
  const run = Math.min(1.4, c.speed || 0), ph = (c.phase ?? c.t * 9), s = Math.sin(ph), co = Math.cos(ph);
  const down = c.down || 0, cheer = c.cheer || 0, sit = c.sit || 0, air = c.air || 0;
  u.hips.position.y = 0.92 + Math.abs(co) * 0.035 * run - down * 0.62 - sit * 0.34 + Math.sin(c.t * 2) * 0.006;
  u.hips.rotation.set(-down * 1.35 + run * 0.1, 0, 0);
  u.torso.rotation.set(run * 0.12 + (c.aim || 0) * -0.25 + sit * -0.1, s * 0.1 * run, 0);
  u.head.rotation.set((c.aim || 0) * -0.5 + down * 0.5, c.look || 0, 0);
  const legAmp = 0.85 * run;
  u.legL.rotation.x = -s * legAmp - sit * 1.5 - air * 0.5; u.legR.rotation.x = s * legAmp - sit * 1.5 - air * 0.2;
  u.shinL.rotation.x = Math.max(0, co) * 1.2 * run + sit * 1.5 + air * 0.9 + down * 0.4; u.shinR.rotation.x = Math.max(0, -co) * 1.2 * run + sit * 1.5 + air * 0.5 + down * 0.4;
  // right arm holds the weapon out front; left arm swings or supports
  const aimX = -H + (c.aim || 0) * -0.9 - (c.shoot || 0) * 0.22;
  const armed = c.armed !== false && !down;
  u.armR.rotation.set(armed ? aimX * 0.72 : s * 0.7 * run, 0, armed ? 0.12 : -0.08);
  u.foreR.rotation.set(armed ? aimX * 0.28 : -0.25 - run * 0.5, 0, 0);
  u.armL.rotation.set(armed ? aimX * 0.55 : -s * 0.7 * run, 0, armed ? -0.5 : 0.08);
  u.foreL.rotation.set(armed ? -0.8 : -0.25 - run * 0.5, 0, 0);
  if (cheer > 0) { const w = Math.sin(c.t * 12) * 0.25; u.armL.rotation.set(-2.7 + w, 0, 0.5); u.foreL.rotation.set(-0.3, 0, 0); u.armR.rotation.set(-2.7 - w, 0, -0.5); u.foreR.rotation.set(-0.3, 0, 0); u.hips.position.y += Math.abs(Math.sin(c.t * 9)) * 0.18 * cheer; }
  if (down) { u.armL.rotation.set(-0.4, 0, 0.9); u.armR.rotation.set(-0.4, 0, -0.9); }
  if (u.flame) { const k = air > 0.2 ? 1 : 0.001; u.flame.scale.set(1, k * (0.7 + Math.random() * 0.6), 1); u.flame.userData.twin.scale.copy(u.flame.scale); }
}

/** small third-person gun for rangers */
export function sideArm(hex = 0x35e4ff, big = false) {
  const g = new Geo().box(0.07, 0.09, big ? 0.52 : 0.34, WHITE, { p: [0, 0, 0.14] }).box(0.05, 0.12, 0.06, DARK, { p: [0, -0.08, 0.02], r: [0.25, 0, 0] }).cyl(big ? 0.05 : 0.03, big ? 0.05 : 0.03, 0.2, DARK, { p: [0, 0.005, big ? 0.48 : 0.36], r: [H, 0, 0], seg: 8 }).mesh(MAT.shiny, false);
  const a = new Geo().tor(big ? 0.06 : 0.04, 0.012, 0xffffff, { p: [0, 0.005, big ? 0.5 : 0.36], rs: 5, ts: 10 }).box(0.02, 0.012, 0.2, 0xffffff, { p: [0, 0.052, 0.12] }).mesh(hotOf(hex, 1.4), false);
  const grp = group(g, a); grp.userData.muzzle = new THREE.Vector3(0, 0.005, big ? 0.62 : 0.5);
  return grp;
}

// ═════════════ the boat ═════════════
export function boat() {
  const hull = new Geo();
  hull.add(new THREE.SphereGeometry(1, 18, 10, 0, TAU, H, H), 0xf4f7ff, { s: [1.5, 1.05, 3.6], p: [0, 0.75, 0], smooth: true });
  hull.box(2.7, 0.1, 6.4, 0xd9b77a, { p: [0, 0.74, -0.1] }).box(3.05, 0.14, 0.2, 0xff8a3c, { p: [0, 0.8, 3.0] });
  hull.add(new THREE.TorusGeometry(1, 0.085, 6, 30), 0xff8a3c, { s: [1.52, 3.62, 1], r: [H, 0, 0], p: [0, 0.8, 0], smooth: true });
  hull.box(1.9, 0.75, 1.5, WHITE, { p: [0, 1.2, -1.0] }).box(2.0, 0.08, 1.7, 0x35a0ff, { p: [0, 1.62, -1.0] }).box(1.7, 0.32, 0.9, 0x2a3350, { p: [0, 1.0, 0.7] })
    .cyl(0.035, 0.035, 1.5, STEEL, { p: [0.8, 2.3, -1.6], seg: 5 }).box(0.6, 0.36, 0.03, 0xff5a3c, { p: [1.1, 2.86, -1.6] })
    .box(0.6, 0.6, 0.9, DARK, { p: [0.75, 1.0, -3.0] }).box(0.6, 0.6, 0.9, DARK, { p: [-0.75, 1.0, -3.0] }).cyl(0.2, 0.2, 0.5, STEEL, { p: [0.75, 0.5, -3.5], r: [H, 0, 0], seg: 8 }).cyl(0.2, 0.2, 0.5, STEEL, { p: [-0.75, 0.5, -3.5], r: [H, 0, 0], seg: 8 });
  const body = hull.mesh(MAT.shiny);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.06).rotateX(-0.35), MAT.glass); glass.position.set(0, 1.55, -0.15);
  const lampG = new Geo().orb(0.14, 0xfff2c0, { p: [0.6, 1.25, 1.6] }).orb(0.14, 0xfff2c0, { p: [-0.6, 1.25, 1.6] }).box(1.2, 0.05, 0.03, 0x35e4ff, { p: [0, 1.5, -0.22] });
  const lamps = lampG.mesh(MAT.glow, false);
  const g = group(body, glass, lamps);
  g.userData = { body };
  return g;
}

// ═════════════ loot ═════════════
/** a weapon capsule that floats and spins; colour = rarity */
export function capsule(hex) {
  const shell = new Geo().cyl(0.34, 0.34, 0.5, STEEL, { seg: 12 }).dome(0.34, WHITE, { p: [0, 0.25, 0] }).dome(0.34, WHITE, { p: [0, -0.25, 0], r: [PI, 0, 0] }).tor(0.35, 0.045, DARK, { r: [H, 0, 0], p: [0, 0.22, 0] }).tor(0.35, 0.045, DARK, { r: [H, 0, 0], p: [0, -0.22, 0] }).mesh(MAT.shiny, false);
  const band = new Geo().cyl(0.355, 0.355, 0.26, 0xffffff, { seg: 14, open: true }).orb(0.13, 0xffffff, { p: [0, 0.62, 0] }).mesh(hotOf(hex, 1.6), false);
  const g = group(shell, band);
  g.userData = { band };
  return g;
}
/** Element Core trophy dropped by island bosses */
export function coreGem(hex) {
  const gem = new Geo().ball(0.6, 0xffffff, { d: 0, s: [0.8, 1.3, 0.8] }).mesh(hotOf(hex, 2.2), false);
  const cage = new Geo().tor(0.85, 0.05, GOLD, { ts: 24 }).tor(0.85, 0.05, GOLD, { ts: 24, r: [H, 0, 0] }).tor(0.85, 0.05, GOLD, { ts: 24, r: [0, H, 0] }).mesh(MAT.shiny, false);
  const g = group(gem, cage); g.userData = { gem, cage };
  return g;
}
/** Drone Swarm helper */
export function drone(hex = 0x35e4ff) {
  const b = new Geo().ball(0.16, WHITE, { s: [1, 0.7, 1.2] }).box(0.5, 0.02, 0.06, DARK, {}).box(0.06, 0.02, 0.5, DARK, {}).mesh(MAT.shiny, false);
  const e = new Geo().orb(0.06, 0xffffff, { p: [0, 0, 0.17] }).orb(0.035, 0xffffff, { p: [0.25, 0.03, 0] }).orb(0.035, 0xffffff, { p: [-0.25, 0.03, 0] }).mesh(hotOf(hex, 1.6), false);
  return group(b, e);
}

// ═════════════ first-person weapons for the new archetypes ═════════════
function arm(g) {
  g.ball(0.07, INK, { p: [0, -0.1, -0.11], s: [1.1, 1.2, 1.1] }).cyl(0.058, 0.075, 0.46, WHITE, { p: [0.06, -0.24, -0.34], r: [1.15, 0, 0.22], seg: 10 }).cyl(0.066, 0.066, 0.05, 0x35c4f0, { p: [0.025, -0.14, -0.17], r: [1.15, 0, 0.22], seg: 10 });
}
/** returns { body Geo, accent Geo, muzzle } or null for the four classics (models.js) */
export function weaponParts(id) {
  const g = new Geo(), a = new Geo(); let muzzle;
  const grip = (z = -0.1) => g.box(0.07, 0.15, 0.075, DARK, { p: [0, -0.11, z], r: [0.28, 0, 0] });
  switch (id) {
    case 'rail':
      g.box(0.08, 0.1, 0.5, 0xe6dcff, { p: [0, 0, 0.06] }).box(0.035, 0.04, 0.62, DARK, { p: [0.035, 0.03, 0.42] }).box(0.035, 0.04, 0.62, DARK, { p: [-0.035, 0.03, 0.42] }).box(0.1, 0.06, 0.16, STEEL, { p: [0, -0.06, 0.0] }).cyl(0.03, 0.03, 0.2, STEEL, { p: [0, 0.09, 0.02], r: [H, 0, 0], seg: 8 });
      grip(-0.14);
      for (let i = 0; i < 5; i++) a.box(0.09, 0.012, 0.03, 0xffffff, { p: [0, 0.03, 0.2 + i * 0.11] });
      a.box(0.012, 0.012, 0.6, 0xffffff, { p: [0, 0.03, 0.42] });
      muzzle = new THREE.Vector3(0, 0.03, 0.76); break;
    case 'beam':
      g.cyl(0.07, 0.07, 0.4, 0xfff6d0, { p: [0, 0.02, 0.06], r: [H, 0, 0], seg: 12 }).cyl(0.1, 0.07, 0.14, DARK, { p: [0, 0.02, 0.34], r: [H, 0, 0], seg: 12, open: true }).box(0.05, 0.05, 0.3, STEEL, { p: [0, 0.1, 0.02] }).cyl(0.045, 0.045, 0.16, STEEL, { p: [0, -0.07, 0.08], r: [0, 0, H], seg: 8 });
      grip();
      a.orb(0.055, 0xffffff, { p: [0, 0.02, 0.36] }).tor(0.085, 0.012, 0xffffff, { p: [0, 0.02, 0.2] }).tor(0.085, 0.012, 0xffffff, { p: [0, 0.02, 0.1] });
      muzzle = new THREE.Vector3(0, 0.02, 0.44); break;
    case 'seeker':
      g.box(0.105, 0.105, 0.38, 0xd8ffe6, { p: [0, 0.02, 0.08] }).box(0.12, 0.028, 0.28, DARK, { p: [0, 0.085, 0.06] }).box(0.05, 0.05, 0.2, STEEL, { p: [0, -0.055, 0.04] }).box(0.02, 0.04, 0.1, STEEL, { p: [0, 0.115, -0.02] });
      for (const [x, y] of [[-0.027, -0.005], [0.027, -0.005], [-0.027, 0.047], [0.027, 0.047]]) g.cyl(0.021, 0.021, 0.06, BLACK, { p: [x, y, 0.29], r: [H, 0, 0], seg: 8 });
      grip(-0.12);
      for (const [x, y] of [[-0.027, -0.005], [0.027, -0.005], [-0.027, 0.047], [0.027, 0.047]]) a.cone(0.015, 0.045, 0xffffff, { p: [x, y, 0.32], r: [H, 0, 0], seg: 6 });
      a.box(0.11, 0.012, 0.02, 0xffffff, { p: [0, 0.075, 0.2] });
      muzzle = new THREE.Vector3(0, 0.02, 0.36); break;
    case 'arc':
      g.box(0.09, 0.1, 0.34, 0xd8ecff, { p: [0, 0, 0.02] }).cyl(0.02, 0.02, 0.3, STEEL, { p: [0.05, 0.03, 0.32], r: [H, 0, 0.0], seg: 6 }).cyl(0.02, 0.02, 0.3, STEEL, { p: [-0.05, 0.03, 0.32], r: [H, 0, 0], seg: 6 }).cyl(0.02, 0.02, 0.3, STEEL, { p: [0, -0.04, 0.32], r: [H, 0, 0], seg: 6 });
      for (let i = 0; i < 3; i++) g.cyl(0.065, 0.065, 0.03, DARK, { p: [0, 0.0, 0.08 + i * 0.06], r: [H, 0, 0], seg: 12 });
      grip();
      a.orb(0.03, 0xffffff, { p: [0.05, 0.03, 0.48] }).orb(0.03, 0xffffff, { p: [-0.05, 0.03, 0.48] }).orb(0.03, 0xffffff, { p: [0, -0.04, 0.48] }).orb(0.045, 0xffffff, { p: [0, 0.01, 0.42] });
      muzzle = new THREE.Vector3(0, 0.01, 0.5); break;
    case 'flame':
      g.cyl(0.05, 0.05, 0.46, 0xffe0c0, { p: [0, 0.04, 0.14], r: [H, 0, 0], seg: 10 }).cyl(0.075, 0.05, 0.12, DARK, { p: [0, 0.04, 0.42], r: [H, 0, 0], seg: 10, open: true }).cyl(0.075, 0.075, 0.3, 0xff8a3c, { p: [0, -0.075, 0.06], r: [H, 0, 0], seg: 10 }).ball(0.075, 0xff8a3c, { p: [0, -0.075, 0.21] }).cyl(0.012, 0.012, 0.2, STEEL, { p: [0, 0.1, 0.36], r: [H, 0, 0], seg: 4 });
      grip(-0.12);
      a.orb(0.028, 0xffffff, { p: [0, 0.1, 0.47] }).tor(0.078, 0.012, 0xffffff, { p: [0, -0.075, 0.0] });
      muzzle = new THREE.Vector3(0, 0.04, 0.5); break;
    case 'disc':
      g.box(0.1, 0.09, 0.3, 0xffd8dc, { p: [0, 0, 0.0] }).box(0.3, 0.035, 0.2, DARK, { p: [0, 0.0, 0.26] }).box(0.04, 0.05, 0.3, STEEL, { p: [0.14, 0, 0.26] }).box(0.04, 0.05, 0.3, STEEL, { p: [-0.14, 0, 0.26] });
      grip();
      a.cyl(0.11, 0.11, 0.016, 0xffffff, { p: [0, 0.03, 0.28], seg: 14 });
      for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; a.cone(0.025, 0.06, 0xffffff, { p: [Math.cos(an) * 0.13, 0.03, 0.28 + Math.sin(an) * 0.13], r: [H, 0, -an + H], seg: 3 }); }
      muzzle = new THREE.Vector3(0, 0.03, 0.44); break;
    default: return null;
  }
  arm(g);
  return { g, a, muzzle };
}
