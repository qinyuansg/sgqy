// ─────────────────────────────────────────────────────────────
// models — every 3D asset, built from code. Models face +z.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { Geo, MAT, tinted } from './geo.js';

const PI = Math.PI, H = PI / 2;
const INK = 0x14224a, WHITE = 0xf4f7ff, STEEL = 0x8792a8, DARK = 0x2a3350, GOLD = 0xffc928;

/** accent material shared by Bolt and the player's weapons (recoloured by paint jobs) */
export const ACCENT = new THREE.MeshBasicMaterial({ color: 0x35e4ff });

function group(...children) { const g = new THREE.Group(); for (const c of children) if (c) g.add(c); return g; }
function at(obj, x, y, z) { obj.position.set(x, y, z); return obj; }

// ═════════════ scenery (geometry only — instanced by the world) ═════════════
export function treeRound() {
  return new Geo()
    .cyl(0.22, 0.4, 2.4, 0x8a5a3a, { p: [0, 1.2, 0], seg: 6 })
    .ball(1.9, 0x4cc45a, { p: [0, 3.6, 0], jit: 0.22 })
    .ball(1.3, 0x5fd468, { p: [1.1, 2.9, 0.4], jit: 0.22 })
    .ball(1.25, 0x41b552, { p: [-1.0, 3.0, -0.5], jit: 0.22 })
    .ball(1.0, 0x74e274, { p: [0.1, 4.9, 0.2], jit: 0.22 }).build();
}
export function pine(snowy) {
  const g = new Geo().cyl(0.2, 0.34, 1.6, 0x7a4f35, { p: [0, 0.8, 0], seg: 6 });
  const c = snowy ? 0x3f9480 : 0x2f9d6a, t = snowy ? 0xffffff : 0x4fc27e;
  g.cone(1.9, 2.5, c, { p: [0, 2.4, 0], top: t, jit: 0.12 });
  g.cone(1.5, 2.2, c, { p: [0, 3.7, 0], top: t, jit: 0.12 });
  g.cone(1.05, 2.0, c, { p: [0, 5.0, 0], top: snowy ? 0xffffff : 0x6fdc8e, jit: 0.12 });
  return g.build();
}
export function palm() {
  const g = new Geo();
  for (let i = 0; i < 5; i++) g.cyl(0.2 - i * 0.015, 0.24 - i * 0.015, 1.15, i % 2 ? 0xb98a5a : 0xa67848, { p: [i * i * 0.07, 0.55 + i * 1.05, 0], r: [0, 0, -i * 0.07], seg: 6 });
  const tx = 1.15, ty = 5.3;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    g.cone(0.5, 3.0, 0x3fb85a, { p: [tx + Math.cos(a) * 1.25, ty - 0.35, Math.sin(a) * 1.25], r: [0, -a, -H - 0.38], s: [1, 1, 0.16], seg: 4, top: 0x8be36a });
  }
  g.ball(0.2, 0x6b4a2e, { p: [tx + 0.2, ty - 0.2, 0.15] }).ball(0.2, 0x6b4a2e, { p: [tx - 0.15, ty - 0.25, -0.15] });
  return g.build();
}
export function cactus() {
  return new Geo()
    .cyl(0.32, 0.36, 2.4, 0x49b56a, { p: [0, 1.2, 0], seg: 7, top: 0x7fdc7a })
    .ball(0.33, 0x7fdc7a, { p: [0, 2.4, 0] })
    .cyl(0.19, 0.19, 0.8, 0x49b56a, { p: [0.55, 1.3, 0], r: [0, 0, H], seg: 6 })
    .cyl(0.19, 0.19, 0.9, 0x5cc572, { p: [0.92, 1.72, 0], seg: 6 }).ball(0.2, 0x7fdc7a, { p: [0.92, 2.17, 0] })
    .cyl(0.17, 0.17, 0.7, 0x49b56a, { p: [-0.5, 0.9, 0], r: [0, 0, H], seg: 6 })
    .cyl(0.17, 0.17, 0.7, 0x5cc572, { p: [-0.82, 1.22, 0], seg: 6 }).ball(0.18, 0x7fdc7a, { p: [-0.82, 1.57, 0] })
    .ball(0.14, 0xff6ec7, { p: [0.05, 2.72, 0] }).build();
}
export function rock() {
  return new Geo()
    .ball(1, 0x9aa1ae, { d: 0, s: [1.1, 0.75, 0.9], p: [0, 0.4, 0], jit: 0.3 })
    .ball(0.55, 0x868d9c, { d: 0, s: [1, 0.8, 1], p: [0.85, 0.2, 0.4], jit: 0.3 }).build();
}
export function deadTree() {
  return new Geo()
    .cyl(0.14, 0.32, 3.4, 0x4a3a5e, { p: [0, 1.7, 0], seg: 5 })
    .cyl(0.06, 0.12, 1.6, 0x4a3a5e, { p: [0.5, 2.9, 0], r: [0, 0, -0.9], seg: 4 })
    .cyl(0.05, 0.1, 1.3, 0x5a476f, { p: [-0.45, 2.4, 0.1], r: [0.2, 0, 1.0], seg: 4 })
    .cyl(0.04, 0.08, 1.0, 0x5a476f, { p: [0.1, 3.6, -0.3], r: [-0.7, 0, 0.2], seg: 4 }).build();
}
export function grassTuft() {
  const g = new Geo();
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    g.cone(0.09, 0.55 + (i % 3) * 0.15, 0x46a83a, { p: [Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16], r: [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], seg: 3, top: 0xb4f070 });
  }
  return g.build();
}
export function flower() {
  const g = new Geo().cyl(0.03, 0.03, 0.5, 0x58c060, { p: [0, 0.25, 0], seg: 4 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; g.ball(0.11, 0xffffff, { p: [Math.cos(a) * 0.14, 0.55, Math.sin(a) * 0.14], d: 0 }); }
  g.ball(0.09, 0xfff0a0, { p: [0, 0.6, 0], d: 0 });
  return g.build();
}
export function mushroom() {
  const g = new Geo().cyl(0.16, 0.22, 0.6, 0xfff3dc, { p: [0, 0.3, 0], seg: 7 }).dome(0.62, 0xff5a5a, { p: [0, 0.52, 0], s: [1, 0.8, 1], w: 8, h: 4 });
  for (let i = 0; i < 5; i++) { const a = i * 1.3; g.ball(0.1, 0xffffff, { p: [Math.cos(a) * 0.36, 0.86, Math.sin(a) * 0.36], d: 0 }); }
  return g.build();
}
export function crystal() {
  const oct = (r) => new THREE.OctahedronGeometry(r);
  return new Geo()
    .add(oct(0.5), 0x8a3cff, { s: [0.55, 2.1, 0.55], p: [0, 0.9, 0], top: 0xff8af0, jit: 0.25 })
    .add(oct(0.4), 0x6a2ae0, { s: [0.5, 1.6, 0.5], p: [0.45, 0.55, 0.2], r: [0.2, 0, -0.4], top: 0xd87aff, jit: 0.25 })
    .add(oct(0.35), 0x7a35d6, { s: [0.5, 1.4, 0.5], p: [-0.4, 0.45, -0.15], r: [-0.2, 0, 0.45], top: 0xff9af5, jit: 0.25 }).build();
}

// ═════════════ structures ═════════════
function gearGeo(R, th, color, teeth = 10) {
  const g = new Geo().cyl(R, R, th, color, { seg: 16 }).cyl(R * 0.35, R * 0.35, th * 1.3, 0xb98a1e, { seg: 10 });
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * PI * 2; g.box(R * 0.36, th, R * 0.3, color, { p: [Math.cos(a) * R * 1.08, 0, Math.sin(a) * R * 1.08], r: [0, -a, 0] }); }
  return g;
}
export function workshop() {
  const body = new Geo()
    .cyl(9.3, 9.8, 1.1, 0x6f7f9c, { p: [0, 0.55, 0], seg: 18 })
    .dome(8.7, WHITE, { p: [0, 1.1, 0], w: 18, h: 7, jit: 0.05 })
    .tor(8.72, 0.22, 0x35c4f0, { p: [0, 1.25, 0], r: [H, 0, 0], ts: 24 })
    .tor(7.5, 0.18, 0x35c4f0, { p: [0, 5.5, 0], r: [H, 0, 0], ts: 24 })
    .box(5.2, 4.6, 1.6, 0x56617e, { p: [0, 2.3, 8.2] })
    .box(3.6, 3.7, 0.5, INK, { p: [0, 1.95, 8.85] })
    .cyl(0.5, 0.5, 2.0, STEEL, { p: [0, 10.4, 0], seg: 8 })
    .cyl(0.08, 0.08, 4, STEEL, { p: [4.5, 8.8, -3], seg: 5 })
    .dome(1.3, 0xdfe6f2, { p: [4.5, 10.9, -3], r: [PI - 0.6, 0, 0.3], w: 10, h: 4 })
    .mesh(MAT.lambert);
  body.receiveShadow = true;
  const glow = new Geo()
    .box(4.0, 0.25, 0.3, 0x35e4ff, { p: [0, 4.05, 8.95] }).box(0.25, 3.9, 0.3, 0x35e4ff, { p: [-2.0, 2.0, 8.95] }).box(0.25, 3.9, 0.3, 0x35e4ff, { p: [2.0, 2.0, 8.95] });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + 0.3; if (Math.abs(Math.sin(a)) > 0.9 && Math.cos(a) > 0) continue; glow.orb(0.55, 0xffe98a, { p: [Math.sin(a) * 8.1, 3.4, Math.cos(a) * 8.1], s: [1, 1, 0.5], r: [0, a, 0] }); }
  const gear = gearGeo(2.4, 0.6, GOLD, 10).mesh(MAT.shiny);
  gear.position.set(0, 11.6, 0); gear.rotation.x = 0.0;
  const g = group(body, glow.mesh(MAT.glow, false), gear);
  g.userData.gear = gear;
  return g;
}
export function pad(color) {
  const base = new Geo().cyl(4.4, 4.8, 0.3, 0x5b6884, { p: [0, 0.0, 0], seg: 6 }).cyl(3.5, 3.5, 0.34, 0x3b4661, { p: [0, 0.01, 0], seg: 6 }).mesh(MAT.lambert, false);
  base.receiveShadow = true;
  const ring = new Geo().tor(3.95, 0.14, color, { p: [0, 0.2, 0], r: [H, 0, 0], ts: 6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + PI / 6; ring.box(0.5, 0.12, 0.5, color, { p: [Math.cos(a) * 4.4, 0.2, Math.sin(a) * 4.4], r: [0, -a, 0] }); }
  return group(base, ring.mesh(MAT.glow, false));
}
export function runwayMarks(len) {
  const g = new Geo();
  for (let x = 8; x < len - 6; x += 10) g.box(5, 0.04, 0.55, 0xf4f7ff, { p: [x, 0, 0] });
  for (let i = -2; i <= 2; i++) g.box(4, 0.04, 0.7, 0xf4f7ff, { p: [len - 4, 0, i * 1.5] });
  for (let x = 0; x <= len; x += 12) { g.ball(0.22, 0xffe14a, { p: [x, 0.1, 6.6], d: 0 }); g.ball(0.22, 0xffe14a, { p: [x, 0.1, -6.6], d: 0 }); }
  return g.mesh(MAT.glow, false);
}
export function flagPole(color) {
  const pole = new Geo().cyl(0.5, 0.6, 0.3, STEEL, { p: [0, 0.15, 0] }).cyl(0.07, 0.09, 7.4, WHITE, { p: [0, 3.9, 0], seg: 6 }).ball(0.18, GOLD, { p: [0, 7.7, 0] }).mesh(MAT.shiny);
  const flag = new Geo().box(1.9, 1.15, 0.05, color, { p: [1.0, 6.85, 0] }).box(0.5, 0.5, 0.07, 0xffffff, { p: [1.0, 6.85, 0], r: [0, 0, PI / 4] }).mesh(MAT.lambert);
  return group(pole, flag);
}
export function radioTower() {
  const g = new Geo();
  for (let i = 0; i < 6; i++) { const r0 = 1.25 - i * 0.17, r1 = 1.25 - (i + 1) * 0.17; g.cyl(r1, r0, 2, i % 2 ? 0xff5a5a : WHITE, { p: [0, 1 + i * 2, 0], seg: 4 }); }
  g.cyl(1.5, 1.5, 0.15, STEEL, { p: [0, 9, 0], seg: 8 }).cyl(0.05, 0.05, 2.2, STEEL, { p: [0, 13.1, 0], seg: 4 })
    .dome(1.1, 0xdfe6f2, { p: [0.9, 10.6, 0.5], r: [PI - 0.9, 0.5, 0], w: 10, h: 4 });
  const light = new Geo().orb(0.36, 0xff4d5e).mesh(MAT.glow, false);
  light.position.set(0, 14.3, 0);
  const grp = group(g.mesh(MAT.lambert), light);
  grp.userData.light = light;
  return grp;
}
export function lighthouse() {
  const g = new Geo()
    .cyl(1.5, 2.4, 3.4, WHITE, { p: [0, 1.7, 0], seg: 10 }).cyl(1.25, 1.5, 3.2, 0xff5a5a, { p: [0, 5.0, 0], seg: 10 }).cyl(1.05, 1.25, 3.0, WHITE, { p: [0, 8.1, 0], seg: 10 })
    .cyl(1.7, 1.7, 0.2, DARK, { p: [0, 9.7, 0], seg: 10 }).cone(1.5, 1.4, 0xff5a5a, { p: [0, 12.3, 0], seg: 10 });
  const light = new Geo().cyl(1.0, 1.0, 1.7, 0xfff2a0, { seg: 10 }).mesh(MAT.glow, false);
  light.position.set(0, 10.7, 0);
  const grp = group(g.mesh(MAT.lambert), light);
  grp.userData.light = light;
  return grp;
}
export function crates() {
  return new Geo()
    .box(1.3, 1.3, 1.3, 0xc9995a, { p: [0, 0.65, 0], jit: 0.1 }).box(1.36, 0.14, 1.36, 0x9a7040, { p: [0, 0.65, 0] })
    .box(1.0, 1.0, 1.0, 0x58a6ff, { p: [1.25, 0.5, 0.3], r: [0, 0.4, 0] }).box(0.9, 0.9, 0.9, 0xffd23f, { p: [0.2, 1.75, 0.05], r: [0, 0.7, 0] })
    .cyl(0.42, 0.42, 1.1, 0xff6a4d, { p: [-1.1, 0.55, 0.6], seg: 10 }).build();
}

// ═════════════ pickups ═════════════
export function coinGeo() {
  return new Geo().cyl(0.34, 0.34, 0.09, 0xffc928, { r: [H, 0, 0], seg: 14 }).cyl(0.23, 0.23, 0.12, 0xffe27a, { r: [H, 0, 0], seg: 10 }).build();
}
export function gemGeo() { return new Geo().add(new THREE.OctahedronGeometry(0.26), 0x35a0ff, { s: [0.8, 1.2, 0.8], top: 0xb8f4ff, jit: 0.2 }).build(); }
export function gearPartGeo() { const geo = gearGeo(0.26, 0.1, 0xffd23f, 8).build(); geo.rotateX(H); return geo; }
export function chipGeo() {
  const g = new Geo().box(0.5, 0.08, 0.5, 0x2fb55a).box(0.26, 0.11, 0.26, 0x1c2b3a);
  for (let i = -1; i <= 1; i++) { g.box(0.09, 0.04, 0.12, 0xdfe6f2, { p: [i * 0.15, -0.02, 0.3] }); g.box(0.09, 0.04, 0.12, 0xdfe6f2, { p: [i * 0.15, -0.02, -0.3] }); }
  const geo = g.build(); geo.rotateX(1.1); return geo;
}
export function cellGeo() {
  return new Geo().cyl(0.17, 0.17, 0.5, 0x35e4ff, { seg: 10 }).cyl(0.18, 0.18, 0.1, 0xdfe6f2, { p: [0, 0.24, 0], seg: 10 }).cyl(0.18, 0.18, 0.1, 0xdfe6f2, { p: [0, -0.24, 0], seg: 10 }).cyl(0.07, 0.07, 0.08, 0xdfe6f2, { p: [0, 0.32, 0], seg: 6 }).build();
}
export function heartGeo() {
  return new Geo().ball(0.2, 0xff4d6a, { p: [0.14, 0.1, 0], d: 1 }).ball(0.2, 0xff4d6a, { p: [-0.14, 0.1, 0], d: 1 }).cone(0.33, 0.42, 0xff3355, { p: [0, -0.14, 0], r: [PI, 0, 0], s: [1, 1, 0.6], seg: 8 }).build();
}
export function chest() {
  const base = new Geo().box(1.4, 0.75, 0.95, 0xa0622d, { p: [0, 0.375, 0], jit: 0.08 }).box(1.46, 0.12, 1.0, GOLD, { p: [0, 0.72, 0] }).box(0.16, 0.8, 1.0, GOLD, { p: [-0.5, 0.38, 0] }).box(0.16, 0.8, 1.0, GOLD, { p: [0.5, 0.38, 0] }).mesh(MAT.shiny);
  const lidG = new Geo().cyl(0.48, 0.48, 1.4, 0xb8733a, { p: [0, 0, 0.475], r: [0, 0, H], seg: 10 }).box(0.16, 0.1, 1.0, GOLD, { p: [-0.5, 0.45, 0.475] }).box(0.16, 0.1, 1.0, GOLD, { p: [0.5, 0.45, 0.475] }).box(0.26, 0.3, 0.1, GOLD, { p: [0, 0.0, 0.97] });
  const lid = lidG.mesh(MAT.shiny);
  lid.position.set(0, 0.75, -0.475);
  const g = group(base, lid);
  g.userData.lid = lid;
  return g;
}
export function cardMesh(hex) {
  const g = new Geo().box(0.8, 1.1, 0.06, 0xffffff).box(0.64, 0.94, 0.08, hex).ball(0.2, 0xffffff, { p: [0, 0.1, 0.05], d: 0, s: [1, 1, 0.3] }).box(0.4, 0.07, 0.09, 0xffffff, { p: [0, -0.3, 0] });
  return g.mesh(MAT.glow, false);
}
/** additive light column that fades toward the top */
export function beam(hex, r = 1, h = 40) {
  const geo = new THREE.CylinderGeometry(r * 0.6, r, h, 12, 1, true);
  geo.translate(0, h / 2, 0);
  const c = new THREE.Color(hex), col = [], pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const k = Math.pow(1 - pos.getY(i) / h, 1.5); col.push(c.r * k, c.g * k, c.b * k); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 4;
  return m;
}
export function ringMesh(R = 6) {
  const m = new Geo().tor(R, 0.45, 0xffd23f, { rs: 6, ts: 22 }).tor(R * 0.86, 0.14, 0xffffff, { rs: 4, ts: 22 }).mesh(MAT.glowFogless, false);
  return m;
}

// ═════════════ monsters ═════════════
function eyePair(g, x, y, z, r, look = 0xffffff, pupil = 0x10142a) {
  for (const s of [-1, 1]) {
    g.orb(r, look, { p: [s * x, y, z], w: 10, h: 7 });
    g.orb(r * 0.52, pupil, { p: [s * x * 0.96, y, z + r * 0.62], w: 8, h: 6 });
    g.orb(r * 0.18, 0xffffff, { p: [s * x * 0.96 + r * 0.18, y + r * 0.2, z + r * 1.0], w: 6, h: 4 });
  }
}

export function gloop(tint) {
  const body = new Geo().ball(0.85, 0xffffff, { d: 2, s: [1, 0.82, 1], p: [0, 0.66, 0], jit: 0.07, top: 0xffffff })
    .ball(0.3, 0xe8e8e8, { p: [0.6, 0.18, 0.3], s: [1, 0.6, 1] }).ball(0.26, 0xe8e8e8, { p: [-0.55, 0.15, -0.35], s: [1, 0.6, 1] }).ball(0.22, 0xe8e8e8, { p: [0.1, 0.14, -0.7], s: [1, 0.6, 1] })
    .ball(0.16, 0xffffff, { p: [0.05, 1.42, 0] }).mesh(tinted(tint));
  const eg = new Geo(); eyePair(eg, 0.3, 0.86, 0.6, 0.22);
  eg.orb(0.2, 0x3a1030, { p: [0, 0.48, 0.74], s: [1.1, 0.55, 0.4] });
  const eyes = eg.mesh(MAT.glow, false);
  const g = group(body, eyes);
  g.userData = { body, eyes, flashParts: [body] };
  return g;
}

export function chomper(tint) {
  const dark = new THREE.Color(tint).multiplyScalar(0.55).getHex();
  const lowG = new Geo().add(new THREE.SphereGeometry(0.78, 12, 6, 0, PI * 2, H, H), 0xffffff, { p: [0, 0, 0], smooth: true });
  const low = lowG.mesh(tinted(tint));
  const lowGl = new Geo().cyl(0.72, 0.72, 0.04, 0x7a1238, { p: [0, -0.02, 0], seg: 12 }).ball(0.3, 0xff6a9a, { p: [0, 0.02, 0.2], s: [0.8, 0.3, 1.3] });
  for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; lowGl.cone(0.1, 0.26, 0xffffff, { p: [Math.sin(a) * 0.66, 0.1, Math.cos(a) * 0.66], seg: 5 }); }
  const lower = group(low, lowGl.mesh(MAT.glow, false));
  lower.position.y = 1.0;
  const upG = new Geo().add(new THREE.SphereGeometry(0.78, 12, 6, 0, PI * 2, 0, H), 0xffffff, { p: [0, 0, 0.6], smooth: true })
    .cone(0.13, 0.4, 0xdddddd, { p: [0.32, 0.72, 0.5], r: [0, 0, -0.35], seg: 5 }).cone(0.13, 0.4, 0xdddddd, { p: [-0.32, 0.72, 0.5], r: [0, 0, 0.35], seg: 5 });
  const upGl = new Geo(); eyePair(upGl, 0.3, 0.42, 1.14, 0.2);
  for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; upGl.cone(0.1, 0.26, 0xffffff, { p: [Math.sin(a) * 0.66, -0.1, 0.6 + Math.cos(a) * 0.66], r: [PI, 0, 0], seg: 5 }); }
  const upper = group(upG.mesh(tinted(tint)), upGl.mesh(MAT.glow, false));
  upper.position.set(0, 1.0, -0.6);
  const legGeo = new Geo().cyl(0.11, 0.13, 0.5, 0xffffff, { p: [0, -0.25, 0], seg: 6 }).ball(0.2, 0xffffff, { p: [0, -0.5, 0.1], s: [1, 0.6, 1.4] }).build();
  const legL = at(new THREE.Mesh(legGeo, tinted(dark)), 0.32, 0.6, 0), legR = at(new THREE.Mesh(legGeo, tinted(dark)), -0.32, 0.6, 0);
  legL.castShadow = legR.castShadow = true;
  const g = group(lower, upper, legL, legR);
  g.userData = { jaw: upper, legL, legR, flashParts: [low, upper.children[0]] };
  return g;
}

export function spitter(tint) {
  const baseG = new Geo().cyl(0.2, 0.32, 1.5, 0xdfffdf, { p: [0, 0.75, 0], seg: 7 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; baseG.cone(0.42, 1.5, 0xc8f5c8, { p: [Math.cos(a) * 0.7, 0.16, Math.sin(a) * 0.7], r: [0, -a, -H + 0.25], s: [1, 1, 0.25], seg: 4 }); }
  const base = baseG.mesh(tinted(tint));
  const headBody = new Geo().ball(0.62, 0xffffff, { d: 2, jit: 0.06 }).cyl(0.2, 0.32, 0.55, 0xeeeeee, { p: [0, 0.12, 0.66], r: [H - 0.25, 0, 0], seg: 8 }).tor(0.22, 0.07, 0xff9ac0, { p: [0, 0.19, 0.92], r: [-0.25, 0, 0] })
    .cone(0.14, 0.4, 0xeeeeee, { p: [0, 0.75, -0.1], seg: 5 }).cone(0.12, 0.34, 0xeeeeee, { p: [0.3, 0.62, -0.2], r: [0, 0, -0.5], seg: 5 }).cone(0.12, 0.34, 0xeeeeee, { p: [-0.3, 0.62, -0.2], r: [0, 0, 0.5], seg: 5 }).mesh(tinted(tint));
  const eg = new Geo(); eyePair(eg, 0.3, 0.3, 0.44, 0.17);
  const head = group(headBody, eg.mesh(MAT.glow, false));
  head.position.y = 1.7;
  const g = group(base, head);
  g.userData = { head, flashParts: [base, headBody], muzzle: new THREE.Vector3(0, 1.95, 1.0) };
  return g;
}

export function flapper(tint) {
  const dark = new THREE.Color(tint).multiplyScalar(0.6).getHex();
  const body = new Geo().ball(0.62, 0xffffff, { d: 2, jit: 0.06 }).cone(0.12, 0.36, 0xdddddd, { p: [0.3, 0.55, 0], r: [0, 0, -0.5], seg: 5 }).cone(0.12, 0.36, 0xdddddd, { p: [-0.3, 0.55, 0], r: [0, 0, 0.5], seg: 5 })
    .cone(0.1, 0.4, 0xcccccc, { p: [0, -0.1, -0.7], r: [-H, 0, 0], seg: 4 }).mesh(tinted(tint));
  const eg = new Geo().orb(0.34, 0xffffff, { p: [0, 0.05, 0.4] }).orb(0.19, 0x10142a, { p: [0, 0.05, 0.62] }).orb(0.06, 0xffffff, { p: [0.07, 0.12, 0.78] })
    .orb(0.14, 0x3a1030, { p: [0, -0.34, 0.5], s: [1.4, 0.5, 0.5] });
  const eye = eg.mesh(MAT.glow, false);
  const wingGeo = new Geo().cone(0.75, 1.7, 0xffffff, { p: [0.85, 0, 0], r: [0, 0, -H], s: [1, 1, 0.07], seg: 3 }).cone(0.5, 1.2, 0xdddddd, { p: [0.6, 0, -0.3], r: [0, 0.5, -H], s: [1, 1, 0.07], seg: 3 }).build();
  const mat = tinted(dark).clone(); mat.side = THREE.DoubleSide;
  const wingL = at(new THREE.Mesh(wingGeo, mat), 0.4, 0.1, 0);
  const wingR = at(new THREE.Mesh(wingGeo, mat), -0.4, 0.1, 0); wingR.scale.x = -1;
  const g = group(body, eye, wingL, wingR);
  g.userData = { wingL, wingR, flashParts: [body] };
  return g;
}

export function brute(tint) {
  const torso = new Geo().ball(1.6, 0xb8bcc8, { d: 1, s: [1.15, 1.2, 0.95], p: [0, 2.3, 0], jit: 0.28 })
    .ball(0.7, 0xc8ccd8, { d: 1, p: [0, 3.85, 0.55], jit: 0.25 }).cone(0.2, 0.6, 0xeeeeee, { p: [0.35, 4.5, 0.5], r: [0, 0, -0.4], seg: 5 }).cone(0.2, 0.6, 0xeeeeee, { p: [-0.35, 4.5, 0.5], r: [0, 0, 0.4], seg: 5 })
    .cyl(0.5, 0.62, 1.1, 0x9a9fae, { p: [0.75, 0.55, 0], seg: 7, jit: 0.2 }).cyl(0.5, 0.62, 1.1, 0x9a9fae, { p: [-0.75, 0.55, 0], seg: 7, jit: 0.2 })
    .ball(0.7, 0xffffff, { p: [1.0, 3.4, -0.3], s: [1, 0.6, 1] }).ball(0.6, 0xffffff, { p: [-1.1, 3.3, 0.1], s: [1, 0.6, 1] }).mesh(tinted(tint));
  const armGeo = new Geo().cyl(0.36, 0.55, 2.0, 0xa8adba, { p: [0, -1.0, 0], seg: 7, jit: 0.2 }).ball(0.8, 0xc4c8d4, { d: 1, p: [0, -2.3, 0], jit: 0.28 }).build();
  const armL = at(new THREE.Mesh(armGeo, tinted(tint)), 1.85, 3.1, 0), armR = at(new THREE.Mesh(armGeo, tinted(tint)), -1.85, 3.1, 0);
  armL.castShadow = armR.castShadow = true;
  const eg = new Geo().box(0.3, 0.12, 0.06, 0xffe14a, { p: [0.26, 3.95, 1.2], r: [0, 0, 0.35] }).box(0.3, 0.12, 0.06, 0xffe14a, { p: [-0.26, 3.95, 1.2], r: [0, 0, -0.35] })
    .box(0.5, 0.1, 0.06, 0x3a1030, { p: [0, 3.62, 1.2] });
  const g = group(torso, armL, armR, eg.mesh(MAT.glow, false));
  g.userData = { armL, armR, flashParts: [torso, armL, armR] };
  return g;
}

export function glitchbot() {
  const body = new Geo().box(1.0, 1.05, 0.72, 0xdfe6f2, { p: [0, 1.2, 0] }).box(0.6, 0.4, 0.06, 0x56617e, { p: [0, 1.28, 0.37] })
    .cyl(0.12, 0.12, 0.2, STEEL, { p: [0, 1.82, 0], seg: 6 })
    .cyl(0.1, 0.12, 0.8, STEEL, { p: [0.64, 1.2, 0], seg: 6 }).ball(0.16, 0xffb300, { p: [0.64, 0.75, 0], d: 0 })
    .cyl(0.1, 0.12, 0.8, STEEL, { p: [-0.64, 1.2, 0], seg: 6 }).ball(0.16, 0xffb300, { p: [-0.64, 0.75, 0], d: 0 }).mesh(MAT.shiny);
  const headBody = new Geo().box(0.92, 0.7, 0.72, WHITE, { p: [0, 0.35, 0] }).box(0.74, 0.3, 0.06, INK, { p: [0, 0.38, 0.37] }).cyl(0.03, 0.03, 0.4, STEEL, { p: [0.25, 0.9, 0], seg: 4 }).ball(0.08, 0xffb300, { p: [0.25, 1.12, 0], d: 0 }).mesh(MAT.shiny);
  const bad = new Geo().box(0.16, 0.12, 0.04, 0xff3344, { p: [0.18, 0.38, 0.41], r: [0, 0, 0.4] }).box(0.16, 0.12, 0.04, 0xff3344, { p: [-0.18, 0.38, 0.41], r: [0, 0, -0.4] }).mesh(MAT.glow, false);
  const good = new Geo().box(0.14, 0.18, 0.04, 0x35e4ff, { p: [0.18, 0.38, 0.41] }).box(0.14, 0.18, 0.04, 0x35e4ff, { p: [-0.18, 0.38, 0.41] }).box(0.3, 0.05, 0.04, 0x35e4ff, { p: [0, 0.16, 0.41] }).mesh(MAT.glow, false);
  good.visible = false;
  const goo = new Geo().ball(0.56, 0x9b4dff, { d: 1, s: [1.05, 0.6, 1.05], p: [0, 0.78, 0], jit: 0.15 }).ball(0.2, 0x7a35d6, { p: [0.42, 0.5, 0.3], s: [1, 1.5, 1] }).ball(0.16, 0x7a35d6, { p: [-0.4, 0.45, -0.2], s: [1, 1.8, 1] }).ball(0.14, 0xb36bff, { p: [-0.2, 0.52, 0.4], s: [1, 1.6, 1] }).mesh(MAT.lambert);
  const head = group(headBody, bad, good, goo);
  head.position.y = 1.9;
  const legGeo = new Geo().box(0.28, 0.7, 0.3, STEEL, { p: [0, -0.35, 0] }).box(0.34, 0.16, 0.5, DARK, { p: [0, -0.72, 0.08] }).build();
  const legL = at(new THREE.Mesh(legGeo, MAT.shiny), 0.26, 0.8, 0), legR = at(new THREE.Mesh(legGeo, MAT.shiny), -0.26, 0.8, 0);
  legL.castShadow = legR.castShadow = true;
  const g = group(body, head, legL, legR);
  g.userData = { head, legL, legR, bad, good, goo, flashParts: [body, headBody], muzzle: new THREE.Vector3(0, 2.2, 0.6) };
  return g;
}

export function king(tint) {
  const body = new Geo().ball(5, 0xffffff, { d: 3, s: [1, 0.8, 1], p: [0, 3.9, 0], jit: 0.06 })
    .ball(1.8, 0xeeeeee, { p: [3.9, 0.9, 1.6], s: [1, 0.6, 1], d: 1 }).ball(1.5, 0xeeeeee, { p: [-3.8, 0.8, -1.5], s: [1, 0.6, 1], d: 1 }).ball(1.6, 0xeeeeee, { p: [0.6, 0.8, -4.2], s: [1, 0.6, 1], d: 1 }).ball(1.3, 0xeeeeee, { p: [-2.2, 0.7, 3.6], s: [1, 0.6, 1], d: 1 })
    .mesh(tinted(tint));
  const eg = new Geo(); eyePair(eg, 1.6, 5.0, 3.9, 0.95, 0xfff2a0, 0x3a0a20);
  eg.box(2.0, 0.4, 0.3, 0x2a0a3a, { p: [1.7, 6.1, 4.3], r: [0, 0, 0.35] }).box(2.0, 0.4, 0.3, 0x2a0a3a, { p: [-1.7, 6.1, 4.3], r: [0, 0, -0.35] });
  eg.orb(1.7, 0x2a0a3a, { p: [0, 2.7, 4.55], s: [1.3, 0.55, 0.3] });
  for (let i = -3; i <= 3; i++) eg.cone(0.24, 0.6, 0xffffff, { p: [i * 0.55, 3.25 - Math.abs(i) * 0.08, 4.85], r: [PI, 0, 0], seg: 5 });
  const eyes = eg.mesh(MAT.glow, false);
  const cg = new Geo().cyl(1.5, 1.7, 0.8, GOLD, { p: [0, 0.4, 0], seg: 12, open: true });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; cg.cone(0.42, 1.2, GOLD, { p: [Math.cos(a) * 1.5, 1.3, Math.sin(a) * 1.5], seg: 5 }); cg.ball(0.22, i % 2 ? 0xff4d6a : 0x35e4ff, { p: [Math.cos(a) * 1.5, 2.0, Math.sin(a) * 1.5], d: 0 }); }
  const crown = cg.mesh(MAT.shiny);
  crown.material = MAT.shiny.clone(); crown.material.side = THREE.DoubleSide;
  crown.position.set(0, 7.75, 0);
  const g = group(body, eyes, crown);
  g.userData = { crown, eyes, flashParts: [body] };
  return g;
}

export function nest() {
  const m = new Geo();
  const blobs = [[0, 1.6, 0, 4.2], [3.2, 0.9, 1.2, 2.6], [-3.0, 1.0, -1.4, 2.8], [1.0, 0.8, -3.4, 2.4], [-1.6, 0.8, 3.2, 2.5], [3.0, 0.6, -2.6, 1.8], [-3.6, 0.5, 2.0, 1.7]];
  for (const [x, y, z, r] of blobs) m.ball(r, 0x5a22b0, { d: 1, p: [x, y, z], s: [1, 0.85, 1], jit: 0.25, top: 0x8a45e6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.4; m.cone(0.55, 4.2, 0x3a1470, { p: [Math.cos(a) * 4.4, 2.4, Math.sin(a) * 4.4], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], seg: 5, top: 0xd87aff }); }
  const mound = m.mesh(MAT.lambert);
  const core = new Geo().orb(1.5, 0xff5ad8, { w: 14, h: 10 }).orb(1.05, 0xffd0f6, { p: [0, 0, 0] }).mesh(MAT.glow, false);
  core.position.set(0, 6.4, 0);
  const ring = new Geo().tor(2.1, 0.16, 0xd87aff, { rs: 5, ts: 16 }).mesh(MAT.glow, false);
  ring.position.copy(core.position);
  const g = group(mound, core, ring);
  g.userData = { mound, core, ring };
  return g;
}

// ═════════════ Bolt, the robot buddy ═════════════
export function bolt() {
  const body = new Geo().orb(0.42, WHITE, { w: 16, h: 12 }).orb(0.37, INK, { p: [0, 0.02, 0.13], s: [0.96, 0.74, 0.82] })
    .cyl(0.14, 0.2, 0.16, STEEL, { p: [0, -0.44, 0], seg: 10 }).cyl(0.02, 0.02, 0.26, STEEL, { p: [0, 0.52, 0], seg: 4 })
    .tor(0.43, 0.03, 0xc8d2e6, { r: [H, 0, 0], p: [0, -0.16, 0], ts: 18 }).mesh(MAT.shiny);
  const accent = new Geo().cyl(0.13, 0.13, 0.1, 0xffffff, { p: [0.42, 0, 0], r: [0, 0, H], seg: 10 }).cyl(0.13, 0.13, 0.1, 0xffffff, { p: [-0.42, 0, 0], r: [0, 0, H], seg: 10 }).ball(0.06, 0xffffff, { p: [0, 0.68, 0] }).build();
  const acc = new THREE.Mesh(accent, ACCENT);
  const eyeGeo = new Geo().box(0.1, 0.17, 0.02, 0xffffff, { p: [0.13, 0, 0] }).box(0.1, 0.17, 0.02, 0xffffff, { p: [-0.13, 0, 0] }).build();
  const eyes = new THREE.Mesh(eyeGeo, ACCENT); eyes.position.set(0, 0.05, 0.435);
  const handGeo = new Geo().orb(0.1, WHITE).build();
  const handL = at(new THREE.Mesh(handGeo, MAT.shiny), 0.56, -0.22, 0.1), handR = at(new THREE.Mesh(handGeo, MAT.shiny), -0.56, -0.22, 0.1);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 8).rotateX(PI).translate(0, -0.25, 0), MAT.additive(0x6fe8ff, 0.85));
  flame.position.y = -0.5;
  const hat = new THREE.Group(); hat.position.y = 0.4;
  const g = group(body, acc, eyes, handL, handR, flame, hat);
  body.castShadow = true;
  g.userData = { eyes, handL, handR, flame, hat };
  return g;
}
export function hat(id) {
  const g = new Geo();
  switch (id) {
    case 'party': g.cone(0.2, 0.46, 0xff6ec7, { p: [0, 0.22, 0], seg: 8, top: 0xffe14a }).ball(0.07, 0xffffff, { p: [0, 0.47, 0] }); break;
    case 'flower': g.cyl(0.02, 0.02, 0.2, 0x58c060, { p: [0, 0.1, 0], seg: 4 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; g.ball(0.09, 0xff8ad0, { p: [Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12], d: 0 }); } g.ball(0.08, 0xffe14a, { p: [0, 0.27, 0], d: 0 }); break;
    case 'cap': g.dome(0.3, 0xff4d5e, { p: [0, -0.02, 0], w: 10, h: 4 }).cyl(0.2, 0.2, 0.03, 0x3f8cff, { p: [0, 0.02, 0.32], seg: 8 }).cyl(0.015, 0.015, 0.14, STEEL, { p: [0, 0.34, 0], seg: 4 }).box(0.5, 0.02, 0.08, 0xffe14a, { p: [0, 0.42, 0] }).box(0.08, 0.02, 0.5, 0x58d16a, { p: [0, 0.42, 0] }); break;
    case 'phones': g.tor(0.44, 0.04, DARK, { p: [0, -0.38, 0], arc: PI, ts: 10 }).cyl(0.16, 0.16, 0.12, 0xff6a4d, { p: [0.46, -0.4, 0], r: [0, 0, H], seg: 10 }).cyl(0.16, 0.16, 0.12, 0xff6a4d, { p: [-0.46, -0.4, 0], r: [0, 0, H], seg: 10 }); break;
    case 'pirate': g.cyl(0.26, 0.34, 0.2, 0x1c1c28, { p: [0, 0.06, 0], seg: 8 }).box(0.9, 0.05, 0.5, 0x1c1c28, { p: [0, 0.0, 0], r: [0, 0, 0] }).cone(0.2, 0.3, 0x1c1c28, { p: [0, 0.24, 0], seg: 6 }).ball(0.07, 0xffffff, { p: [0, 0.1, 0.33], d: 0 }); break;
    case 'wizard': g.cyl(0.46, 0.46, 0.04, 0x6a3fd6, { p: [0, 0.0, 0], seg: 12 }).cone(0.28, 0.75, 0x6a3fd6, { p: [0, 0.38, 0], seg: 8, top: 0xb58cff }).ball(0.06, 0xffe14a, { p: [0.12, 0.3, 0.2], d: 0 }).ball(0.05, 0xffe14a, { p: [-0.1, 0.5, 0.12], d: 0 }); break;
    case 'crown': g.cyl(0.24, 0.27, 0.14, GOLD, { p: [0, 0.07, 0], seg: 10, open: true }); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; g.cone(0.07, 0.2, GOLD, { p: [Math.cos(a) * 0.24, 0.23, Math.sin(a) * 0.24], seg: 4 }); g.ball(0.04, 0xff4d6a, { p: [Math.cos(a) * 0.24, 0.35, Math.sin(a) * 0.24], d: 0 }); } break;
    default: return null;
  }
  const m = g.mesh(MAT.shiny.clone(), false); m.material.side = THREE.DoubleSide;
  return m;
}
/** small friendly robot that wanders the base once rescued */
export function miniBot(hex) {
  const b = new Geo().box(0.6, 0.6, 0.5, hex, { p: [0, 0.75, 0] }).box(0.56, 0.42, 0.46, WHITE, { p: [0, 1.3, 0] }).box(0.44, 0.18, 0.04, INK, { p: [0, 1.32, 0.24] })
    .box(0.18, 0.44, 0.2, STEEL, { p: [0.17, 0.22, 0] }).box(0.18, 0.44, 0.2, STEEL, { p: [-0.17, 0.22, 0] }).cyl(0.02, 0.02, 0.24, STEEL, { p: [0, 1.62, 0], seg: 4 }).ball(0.06, 0xffb300, { p: [0, 1.76, 0], d: 0 });
  const e = new Geo().box(0.09, 0.11, 0.03, 0x35e4ff, { p: [0.11, 1.32, 0.265] }).box(0.09, 0.11, 0.03, 0x35e4ff, { p: [-0.11, 1.32, 0.265] });
  return group(b.mesh(MAT.shiny), e.mesh(MAT.glow, false));
}

// ═════════════ vehicles ═════════════
function wheelGeo(r, w) {
  return new Geo().cyl(r, r, w, 0x252a3a, { r: [0, 0, H], seg: 12 }).cyl(r * 0.55, r * 0.55, w * 1.08, 0xdfe6f2, { r: [0, 0, H], seg: 8 }).cyl(r * 0.2, r * 0.2, w * 1.2, 0xffb300, { r: [0, 0, H], seg: 6 }).build();
}
export function buggy() {
  const O = 0xff8a1e, S = 0xffffff;
  const body = new Geo()
    .box(1.9, 0.5, 3.5, O, { p: [0, 0.85, 0] }).box(1.7, 0.3, 1.2, O, { p: [0, 1.15, 1.05], r: [0.18, 0, 0] })
    .box(0.4, 0.06, 3.52, S, { p: [0, 1.11, 0] }).box(2.0, 0.24, 0.3, STEEL, { p: [0, 0.72, 1.86] }).box(2.0, 0.24, 0.3, STEEL, { p: [0, 0.72, -1.86] })
    .box(0.7, 0.5, 0.6, DARK, { p: [0.42, 1.2, -0.45] }).box(0.7, 0.5, 0.6, DARK, { p: [-0.42, 1.2, -0.45] })
    .cyl(0.06, 0.06, 1.3, DARK, { p: [0.9, 1.7, -0.9], seg: 5 }).cyl(0.06, 0.06, 1.3, DARK, { p: [-0.9, 1.7, -0.9], seg: 5 })
    .cyl(0.06, 0.06, 1.5, DARK, { p: [0.9, 1.62, 0.25], r: [-0.5, 0, 0], seg: 5 }).cyl(0.06, 0.06, 1.5, DARK, { p: [-0.9, 1.62, 0.25], r: [-0.5, 0, 0], seg: 5 })
    .box(1.9, 0.08, 1.3, DARK, { p: [0, 2.3, -0.4] })
    .box(2.1, 0.08, 0.55, O, { p: [0, 1.75, -1.85] }).box(0.1, 0.6, 0.3, DARK, { p: [0.8, 1.42, -1.8] }).box(0.1, 0.6, 0.3, DARK, { p: [-0.8, 1.42, -1.8] })
    .cyl(0.09, 0.09, 1.1, DARK, { p: [0.62, 1.32, 1.5], r: [H, 0, 0], seg: 6 }).cyl(0.09, 0.09, 1.1, DARK, { p: [-0.62, 1.32, 1.5], r: [H, 0, 0], seg: 6 })
    .mesh(MAT.shiny);
  const glow = new Geo().orb(0.17, 0xfff2a0, { p: [0.7, 0.95, 1.78] }).orb(0.17, 0xfff2a0, { p: [-0.7, 0.95, 1.78] }).box(0.4, 0.14, 0.05, 0xff3344, { p: [0.65, 0.95, -1.77] }).box(0.4, 0.14, 0.05, 0xff3344, { p: [-0.65, 0.95, -1.77] })
    .cyl(0.06, 0.06, 0.12, 0x35e4ff, { p: [0.62, 1.32, 2.08], r: [H, 0, 0], seg: 6 }).cyl(0.06, 0.06, 0.12, 0x35e4ff, { p: [-0.62, 1.32, 2.08], r: [H, 0, 0], seg: 6 }).mesh(MAT.glow, false);
  const wg = wheelGeo(0.54, 0.42), wheels = [];
  for (const [x, z] of [[1.08, 1.2], [-1.08, 1.2], [1.08, -1.25], [-1.08, -1.25]]) { const w = at(new THREE.Mesh(wg, MAT.lambert), x, 0.54, z); w.castShadow = true; wheels.push(w); }
  const g = group(body, glow, ...wheels);
  g.userData = { wheels, muzzles: [new THREE.Vector3(0.62, 1.32, 2.2), new THREE.Vector3(-0.62, 1.32, 2.2)] };
  return g;
}
export function tank() {
  const B = 0x3f8cff, B2 = 0x62a4ff, Y = 0xffd23f;
  const hullG = new Geo()
    .box(2.8, 0.9, 4.4, B, { p: [0, 1.15, 0] }).box(2.8, 0.6, 1.2, B, { p: [0, 1.0, 2.5], r: [0.5, 0, 0] }).box(2.8, 0.5, 0.9, B, { p: [0, 1.1, -2.4], r: [-0.4, 0, 0] })
    .box(2.82, 0.12, 4.42, Y, { p: [0, 0.76, 0] }).box(0.7, 0.05, 0.7, Y, { p: [0, 1.61, 1.5], r: [0, PI / 4, 0] });
  for (const s of [-1, 1]) {
    hullG.box(0.75, 0.95, 5.0, DARK, { p: [s * 1.72, 0.62, 0] }).cyl(0.48, 0.48, 0.75, DARK, { p: [s * 1.72, 0.62, 2.5], r: [0, 0, H], seg: 10 }).cyl(0.48, 0.48, 0.75, DARK, { p: [s * 1.72, 0.62, -2.5], r: [0, 0, H], seg: 10 });
    for (let i = -2; i <= 2; i++) hullG.cyl(0.36, 0.36, 0.8, STEEL, { p: [s * 1.74, 0.5, i * 1.1], r: [0, 0, H], seg: 8 });
    hullG.box(0.95, 0.1, 5.3, B2, { p: [s * 1.7, 1.15, 0] });
  }
  const hull = hullG.mesh(MAT.shiny);
  const turretBody = new Geo().cyl(1.15, 1.4, 0.8, B2, { p: [0, 0.4, 0], seg: 10 }).dome(0.5, B, { p: [0.35, 0.8, -0.3], w: 8, h: 3 }).cyl(0.02, 0.02, 1.6, STEEL, { p: [-0.8, 1.5, -0.6], seg: 4 }).ball(0.07, 0xff4d5e, { p: [-0.8, 2.32, -0.6], d: 0 })
    .box(1.0, 0.5, 0.6, B, { p: [0, 0.42, 1.15] }).mesh(MAT.shiny);
  const barrel = new Geo().cyl(0.2, 0.22, 2.7, DARK, { p: [0, 0, 1.35], r: [H, 0, 0], seg: 10 }).cyl(0.32, 0.32, 0.45, STEEL, { p: [0, 0, 2.75], r: [H, 0, 0], seg: 10 }).cyl(0.26, 0.26, 0.3, Y, { p: [0, 0, 0.6], r: [H, 0, 0], seg: 10 }).mesh(MAT.shiny);
  barrel.position.set(0, 0.45, 1.3);
  const turret = group(turretBody, barrel);
  turret.position.set(0, 1.6, -0.2);
  const g = group(hull, turret);
  g.userData = { turret, barrel, muzzles: [new THREE.Vector3(0, 0, 3.0)] };
  return g;
}
export function heli() {
  const R = 0xff4d5e, W = 0xffffff;
  const body = new Geo()
    .ball(1.3, R, { d: 2, s: [1, 1, 1.55], p: [0, 1.75, 0], jit: 0.03 })
    .cyl(0.16, 0.36, 3.4, R, { p: [0, 2.05, -3.2], r: [-H, 0, 0], seg: 8 }).box(0.1, 1.3, 0.8, W, { p: [0, 2.55, -4.7], r: [0.3, 0, 0] }).box(1.4, 0.08, 0.5, W, { p: [0, 2.1, -4.5] })
    .box(2.64, 0.24, 0.4, W, { p: [0, 1.5, 0] })
    .cyl(0.06, 0.06, 3.0, DARK, { p: [0.85, 0.2, 0.2], r: [H, 0, 0], seg: 5 }).cyl(0.06, 0.06, 3.0, DARK, { p: [-0.85, 0.2, 0.2], r: [H, 0, 0], seg: 5 });
  for (const [x, z] of [[0.75, 0.9], [-0.75, 0.9], [0.75, -0.5], [-0.75, -0.5]]) body.cyl(0.05, 0.05, 0.75, DARK, { p: [x * 1.06, 0.55, z], r: [0, 0, x > 0 ? 0.25 : -0.25], seg: 4 });
  body.cyl(0.14, 0.14, 0.9, DARK, { p: [1.42, 1.3, 0.3], r: [H, 0, 0], seg: 6 }).cyl(0.14, 0.14, 0.9, DARK, { p: [-1.42, 1.3, 0.3], r: [H, 0, 0], seg: 6 }).cyl(0.2, 0.26, 0.5, STEEL, { p: [0, 3.05, -0.1], seg: 8 });
  const bodyM = body.mesh(MAT.shiny);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.02, 14, 10), MAT.glass); glass.position.set(0, 1.86, 0.95); glass.scale.set(0.98, 0.86, 1.0);
  const rotor = group(new Geo().box(8.4, 0.06, 0.36, DARK).box(0.36, 0.06, 8.4, DARK).cyl(0.2, 0.2, 0.2, STEEL, { seg: 8 }).mesh(MAT.lambert),
    new THREE.Mesh(new THREE.CircleGeometry(4.2, 24).rotateX(-H), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })));
  rotor.position.set(0, 3.38, -0.1);
  const tail = new Geo().box(0.05, 1.5, 0.18, DARK).box(0.05, 0.18, 1.5, DARK).mesh(MAT.lambert, false);
  tail.position.set(0.2, 2.6, -4.75);
  const glow = new Geo().cyl(0.08, 0.08, 0.1, 0x35e4ff, { p: [1.42, 1.3, 0.8], r: [H, 0, 0], seg: 6 }).cyl(0.08, 0.08, 0.1, 0x35e4ff, { p: [-1.42, 1.3, 0.8], r: [H, 0, 0], seg: 6 }).mesh(MAT.glow, false);
  const g = group(bodyM, glass, rotor, tail, glow);
  g.userData = { rotor, tail, muzzles: [new THREE.Vector3(1.42, 1.3, 1.0), new THREE.Vector3(-1.42, 1.3, 1.0)] };
  return g;
}
export function plane() {
  const Y = 0xffd23f, R = 0xff4d5e;
  const body = new Geo()
    .cyl(0.72, 0.42, 5.4, Y, { p: [0, 1.6, -0.3], r: [H, 0, 0], seg: 10 }).cyl(0.74, 0.74, 0.5, R, { p: [0, 1.6, 2.4], r: [H, 0, 0], seg: 10 })
    .box(9.0, 0.16, 1.6, Y, { p: [0, 1.5, 0.5] }).box(1.2, 0.18, 1.62, R, { p: [4.0, 1.5, 0.5] }).box(1.2, 0.18, 1.62, R, { p: [-4.0, 1.5, 0.5] })
    .box(3.2, 0.12, 0.9, Y, { p: [0, 1.75, -2.7] }).box(0.12, 1.35, 1.0, R, { p: [0, 2.4, -2.7], r: [0.25, 0, 0] })
    .cyl(0.05, 0.05, 0.9, DARK, { p: [1.3, 0.95, 0.6], seg: 4 }).cyl(0.05, 0.05, 0.9, DARK, { p: [-1.3, 0.95, 0.6], seg: 4 })
    .cyl(0.36, 0.36, 0.22, 0x252a3a, { p: [1.3, 0.4, 0.6], r: [0, 0, H], seg: 10 }).cyl(0.36, 0.36, 0.22, 0x252a3a, { p: [-1.3, 0.4, 0.6], r: [0, 0, H], seg: 10 })
    .cyl(0.2, 0.2, 0.14, 0x252a3a, { p: [0, 0.6, -2.6], r: [0, 0, H], seg: 8 }).cyl(0.04, 0.04, 0.8, DARK, { p: [0, 1.0, -2.6], seg: 4 })
    .cyl(0.1, 0.1, 1.0, DARK, { p: [2.2, 1.36, 0.9], r: [H, 0, 0], seg: 6 }).cyl(0.1, 0.1, 1.0, DARK, { p: [-2.2, 1.36, 0.9], r: [H, 0, 0], seg: 6 })
    .mesh(MAT.shiny);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), MAT.glass); glass.position.set(0, 2.2, 0.4); glass.scale.set(0.9, 0.8, 1.5);
  const prop = group(new Geo().cone(0.36, 0.7, R, { r: [H, 0, 0], p: [0, 0, 0.3], seg: 8 }).box(0.24, 2.9, 0.07, DARK).box(2.9, 0.24, 0.07, DARK).mesh(MAT.lambert, false),
    new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })));
  prop.position.set(0, 1.6, 2.7);
  const g = group(body, glass, prop);
  g.userData = { prop, muzzles: [new THREE.Vector3(2.2, 1.36, 1.5), new THREE.Vector3(-2.2, 1.36, 1.5)] };
  return g;
}

// ═════════════ first-person weapons (face +z, flipped by the viewmodel) ═════════════
function arm(g) {
  // robot glove + forearm reaching back toward the player
  g.ball(0.07, INK, { p: [0, -0.1, -0.11], s: [1.1, 1.2, 1.1] }).cyl(0.058, 0.075, 0.46, WHITE, { p: [0.06, -0.24, -0.34], r: [1.15, 0, 0.22], seg: 10 })
    .cyl(0.066, 0.066, 0.05, 0x35c4f0, { p: [0.025, -0.14, -0.17], r: [1.15, 0, 0.22], seg: 10 });
}
export function weaponModel(id) {
  const g = new Geo(), a = new Geo();
  let muzzle;
  if (id === 'blaster') {
    g.box(0.085, 0.11, 0.32, WHITE, { p: [0, 0, 0.02] }).box(0.07, 0.15, 0.075, DARK, { p: [0, -0.11, -0.1], r: [0.28, 0, 0] })
      .cyl(0.034, 0.04, 0.2, DARK, { p: [0, 0.008, 0.27], r: [H, 0, 0], seg: 10 }).box(0.03, 0.05, 0.2, DARK, { p: [0, 0.075, -0.02] })
      .box(0.09, 0.04, 0.12, STEEL, { p: [0, -0.05, 0.08] });
    a.tor(0.045, 0.012, 0xffffff, { p: [0, 0.008, 0.22], rs: 5, ts: 10 }).tor(0.045, 0.012, 0xffffff, { p: [0, 0.008, 0.3], rs: 5, ts: 10 }).box(0.02, 0.012, 0.16, 0xffffff, { p: [0, 0.103, -0.02] })
      .cyl(0.022, 0.022, 0.09, 0xffffff, { p: [0.05, 0.0, 0.0], r: [H, 0, 0], seg: 6 });
    muzzle = new THREE.Vector3(0, 0.008, 0.4);
  } else if (id === 'zapper') {
    g.box(0.09, 0.1, 0.42, 0xfff0b8, { p: [0, 0, 0.04] }).box(0.07, 0.15, 0.075, DARK, { p: [0, -0.11, -0.12], r: [0.28, 0, 0] })
      .cyl(0.024, 0.024, 0.3, DARK, { p: [0.026, 0.01, 0.38], r: [H, 0, 0], seg: 8 }).cyl(0.024, 0.024, 0.3, DARK, { p: [-0.026, 0.01, 0.38], r: [H, 0, 0], seg: 8 })
      .cyl(0.07, 0.07, 0.1, STEEL, { p: [0, -0.08, 0.1], r: [0, 0, H], seg: 10 }).box(0.03, 0.04, 0.26, DARK, { p: [0, 0.07, 0.0] });
    for (let i = 0; i < 3; i++) a.tor(0.05, 0.012, 0xffffff, { p: [0, 0.01, 0.3 + i * 0.07], rs: 5, ts: 10 });
    muzzle = new THREE.Vector3(0, 0.01, 0.55);
  } else if (id === 'scatter') {
    g.box(0.11, 0.11, 0.3, 0xffd6ee, { p: [0, 0, 0] }).box(0.07, 0.15, 0.075, DARK, { p: [0, -0.11, -0.1], r: [0.28, 0, 0] })
      .cyl(0.1, 0.055, 0.2, DARK, { p: [0, 0, 0.25], r: [H, 0, 0], seg: 10, open: true }).cyl(0.03, 0.03, 0.22, STEEL, { p: [0, -0.075, 0.12], r: [H, 0, 0], seg: 6 })
      .box(0.13, 0.03, 0.1, STEEL, { p: [0, 0.06, -0.05] });
    a.tor(0.1, 0.014, 0xffffff, { p: [0, 0, 0.35], rs: 5, ts: 12 }).ball(0.035, 0xffffff, { p: [0, 0.085, -0.05], d: 0 });
    muzzle = new THREE.Vector3(0, 0, 0.4);
  } else {
    g.cyl(0.095, 0.095, 0.62, 0xffe0c0, { p: [0, 0.03, 0.08], r: [H, 0, 0], seg: 12 }).cyl(0.125, 0.11, 0.12, DARK, { p: [0, 0.03, 0.42], r: [H, 0, 0], seg: 12 })
      .cyl(0.105, 0.105, 0.07, 0xff8a3c, { p: [0, 0.03, 0.2], r: [H, 0, 0], seg: 12 }).cyl(0.105, 0.105, 0.07, 0xff8a3c, { p: [0, 0.03, -0.1], r: [H, 0, 0], seg: 12 })
      .box(0.07, 0.15, 0.075, DARK, { p: [0, -0.13, -0.08], r: [0.28, 0, 0] }).box(0.04, 0.06, 0.1, STEEL, { p: [0, 0.15, 0.0] });
    a.tor(0.115, 0.014, 0xffffff, { p: [0, 0.03, 0.48], rs: 5, ts: 12 });
    muzzle = new THREE.Vector3(0, 0.03, 0.5);
  }
  arm(g);
  const body = g.mesh(MAT.shiny, false), acc = new THREE.Mesh(a.build(), ACCENT);
  const grp = group(body, acc);
  grp.userData.muzzle = muzzle;
  return grp;
}
