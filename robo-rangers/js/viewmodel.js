// ─────────────────────────────────────────────────────────────
// viewmodel — the first-person tool. Every weapon family is built
// on the Sunwake Bubble Caster body (BubbleCaster.glb): the enamel
// takes the family colour, the charge ring and water tank take the
// element colour, the bell is reshaped and a family attachment is
// clipped on. A gloved hand holds the grip.
// Model space: metres, +Y up, muzzle toward −Z (as authored).
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { Geo } from './geo.js';
import { pbr } from './gfx.js';
import { spawn } from './assets.js';

const H = Math.PI / 2;
const AXIS_Y = 0.159;                       // barrel axis above the grip pivot
const SHELL = 0xe9e3d0, NAVY = 0x16284a, TITAN = 0x8fa9bb, INK = 0x0c1422;

// enamel colour · bell scale [radial, length] · whole-tool scale · attachment
const FAMILY = {
  blaster: { enamel: 0x2f86ff, bell: [0.92, 0.9], scale: 1, add: 'sight' },
  bubble:  { enamel: null,     bell: [1, 1],      scale: 1, add: null },
  zapper:  { enamel: 0xffc21a, bell: [0.8, 1.15], scale: 0.96, add: 'prongs' },
  scatter: { enamel: 0xff4fa8, bell: [1.42, 0.82], scale: 1.02, add: 'choke' },
  cannon:  { enamel: 0xff6a1a, bell: [1.38, 1.25], scale: 1.16, add: 'drum' },
  rail:    { enamel: 0x8c5cff, bell: [0.78, 0.9], scale: 1.04, add: 'rails' },
  beam:    { enamel: 0xffcf3a, bell: [0.95, 1.1], scale: 1, add: 'lens' },
  seeker:  { enamel: 0x2fd184, bell: [0.9, 0.8],  scale: 1.06, add: 'pod' },
  arc:     { enamel: 0x52b8ff, bell: [0.85, 0.9], scale: 1, add: 'tines' },
  flame:   { enamel: 0xff3b24, bell: [1.08, 1.3], scale: 1.04, add: 'pilot' },
  disc:    { enamel: 0xff3f62, bell: [0.9, 0.8],  scale: 1, add: 'tray' },
};
const PACK_ENAMEL = new THREE.Color().setRGB(1, 0.27, 0.022);      // the pack's own tangerine / mango, as one hue

function attachment(kind, shell, accent) {
  const g = new Geo(), a = new Geo();
  let tip = -0.44;                           // muzzle z after the attachment
  switch (kind) {
    case 'sight':
      g.box(0.022, 0.02, 0.17, NAVY, { p: [0, 0.272, -0.12] }).box(0.03, 0.03, 0.03, NAVY, { p: [0, 0.285, -0.2] });
      a.box(0.012, 0.008, 0.15, 0xffffff, { p: [0, 0.284, -0.11] });
      break;
    case 'prongs':
      for (const x of [-0.045, 0.045]) { g.cyl(0.011, 0.014, 0.24, TITAN, { p: [x, AXIS_Y, -0.52], r: [H, 0, 0], seg: 8 }); a.orb(0.02, 0xffffff, { p: [x, AXIS_Y, -0.645], w: 10, h: 8 }); }
      for (let i = 0; i < 3; i++) a.tor(0.05, 0.008, 0xffffff, { p: [0, AXIS_Y, -0.46 - i * 0.055], rs: 6, ts: 16 });
      tip = -0.66; break;
    case 'choke':
      g.tor(0.142, 0.018, NAVY, { p: [0, AXIS_Y, -0.415], rs: 8, ts: 24 });
      a.tor(0.118, 0.01, 0xffffff, { p: [0, AXIS_Y, -0.425], rs: 6, ts: 24 });
      for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; g.box(0.02, 0.02, 0.06, TITAN, { p: [Math.cos(an) * 0.13, AXIS_Y + Math.sin(an) * 0.13, -0.38] }); }
      tip = -0.43; break;
    case 'drum':
      g.tor(0.125, 0.03, NAVY, { p: [0, AXIS_Y, -0.3], rs: 10, ts: 24 }).cyl(0.118, 0.118, 0.05, TITAN, { p: [0, AXIS_Y, -0.24], r: [H, 0, 0], seg: 24, open: true })
        .box(0.04, 0.05, 0.1, NAVY, { p: [0, 0.3, -0.08] });
      a.tor(0.132, 0.011, 0xffffff, { p: [0, AXIS_Y, -0.47], rs: 6, ts: 28 }).box(0.014, 0.014, 0.08, 0xffffff, { p: [0, 0.33, -0.08] });
      tip = -0.5; break;
    case 'rails':
      for (const x of [-0.047, 0.047]) g.box(0.026, 0.05, 0.56, SHELL, { p: [x, AXIS_Y, -0.6] }).box(0.03, 0.058, 0.03, NAVY, { p: [x, AXIS_Y, -0.875] });
      for (let i = 0; i < 4; i++) { g.box(0.13, 0.016, 0.028, NAVY, { p: [0, AXIS_Y + 0.036, -0.42 - i * 0.13] }); a.box(0.06, 0.01, 0.02, 0xffffff, { p: [0, AXIS_Y, -0.44 - i * 0.13] }); }
      a.box(0.008, 0.008, 0.52, 0xffffff, { p: [0, AXIS_Y, -0.6] });
      tip = -0.9; break;
    case 'lens':
      a.orb(0.058, 0xffffff, { p: [0, AXIS_Y, -0.455], w: 16, h: 12 });
      for (let i = 0; i < 3; i++) { const an = (i / 3) * Math.PI * 2 + H; g.box(0.014, 0.06, 0.13, SHELL, { p: [Math.cos(an) * 0.098, AXIS_Y + Math.sin(an) * 0.098, -0.42], r: [0, 0, an - H] }); }
      g.tor(0.088, 0.012, TITAN, { p: [0, AXIS_Y, -0.47], rs: 6, ts: 24 });
      tip = -0.5; break;
    case 'pod':
      // twin launch tubes on a saddle over the body
      g.box(0.05, 0.05, 0.1, NAVY, { p: [0, 0.272, -0.1] });
      for (const x of [-0.043, 0.043]) {
        g.cyl(0.035, 0.035, 0.21, SHELL, { p: [x, 0.318, -0.115], r: [H, 0, 0], seg: 16 })
          .cyl(0.039, 0.039, 0.028, NAVY, { p: [x, 0.318, -0.004], r: [H, 0, 0], seg: 16 })
          .cyl(0.039, 0.039, 0.02, NAVY, { p: [x, 0.318, -0.222], r: [H, 0, 0], seg: 16 });
        a.tor(0.037, 0.006, 0xffffff, { p: [x, 0.318, -0.165], rs: 6, ts: 16 });
        a.cone(0.02, 0.04, 0xffffff, { p: [x, 0.318, -0.245], r: [-H, 0, 0], seg: 8 });
      }
      a.box(0.012, 0.008, 0.14, 0xffffff, { p: [0, 0.353, -0.11] });
      tip = -0.4; break;
    case 'tines':
      for (let i = 0; i < 3; i++) {
        const an = (i / 3) * Math.PI * 2 + H, x = Math.cos(an) * 0.07, y = AXIS_Y + Math.sin(an) * 0.07;
        g.cyl(0.009, 0.013, 0.2, TITAN, { p: [x, y, -0.5], r: [H, 0, 0], seg: 8 }); a.orb(0.022, 0xffffff, { p: [x, y, -0.61], w: 10, h: 8 });
      }
      a.orb(0.03, 0xffffff, { p: [0, AXIS_Y, -0.5], w: 12, h: 8 });
      tip = -0.62; break;
    case 'pilot':
      g.cyl(0.062, 0.088, 0.1, NAVY, { p: [0, AXIS_Y, -0.47], r: [-H, 0, 0], seg: 20, open: true }).cyl(0.009, 0.009, 0.22, TITAN, { p: [0, 0.045, -0.4], r: [H, 0, 0], seg: 6 })
        .cyl(0.05, 0.05, 0.16, 0xd8472a, { p: [0, -0.005, -0.2], r: [H, 0, 0], seg: 16 }).orb(0.05, 0xd8472a, { p: [0, -0.005, -0.28], w: 12, h: 8 });
      a.orb(0.016, 0xffffff, { p: [0, 0.045, -0.515], w: 8, h: 6 });
      tip = -0.54; break;
    case 'tray':
      g.box(0.3, 0.026, 0.2, NAVY, { p: [0, AXIS_Y, -0.5] }).box(0.03, 0.045, 0.24, SHELL, { p: [0.15, AXIS_Y, -0.5] }).box(0.03, 0.045, 0.24, SHELL, { p: [-0.15, AXIS_Y, -0.5] });
      a.cyl(0.1, 0.1, 0.012, 0xffffff, { p: [0, AXIS_Y + 0.024, -0.5], seg: 24 });
      for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; a.cone(0.02, 0.045, 0xffffff, { p: [Math.cos(an) * 0.118, AXIS_Y + 0.024, -0.5 + Math.sin(an) * 0.118], r: [H, 0, -an + H], seg: 3 }); }
      tip = -0.62; break;
    default: return { group: null, tip };
  }
  const group = new THREE.Group();
  if (g.pos.length) group.add(g.mesh(shell, false));
  if (a.pos.length) group.add(new THREE.Mesh(a.build(), accent));
  return { group, tip };
}

/** a right hand in a ranger glove, wrapped around the grip (origin = grip pivot) */
function glove() {
  const g = new Geo(), GL = 0x1a2b52, PAD = 0xff7a22, CUFF = 0xdcdfe6;
  // palm behind the grip, heel of the hand below it
  g.orb(0.052, GL, { p: [0.004, -0.006, 0.058], s: [1.0, 1.25, 0.82], w: 14, h: 10 });
  g.orb(0.045, GL, { p: [0.012, -0.066, 0.07], s: [1.05, 1.0, 0.9], w: 12, h: 8 });
  // four fingers curl around the front of the grip
  for (let i = 0; i < 4; i++) {
    const y = 0.028 - i * 0.027, r = 0.0155 - i * 0.0008;
    g.cyl(r, r, 0.066, GL, { p: [-0.008, y, -0.012], r: [0, 0, H], seg: 10 });                       // across the front
    g.orb(r * 1.06, GL, { p: [-0.041, y, -0.008], w: 8, h: 6 }).orb(r * 1.06, GL, { p: [0.027, y, -0.01], w: 8, h: 6 });
    g.cyl(r, r, 0.05, GL, { p: [0.033, y, 0.018], r: [H, 0, 0], seg: 10 });                         // back along the right side
    g.orb(r * 0.82, PAD, { p: [0.047, y, 0.02], s: [0.5, 1, 1.5], w: 8, h: 6 });                     // knuckle pad
  }
  // thumb lies along the left side
  g.cyl(0.0165, 0.019, 0.07, GL, { p: [-0.046, 0.03, 0.028], r: [H + 0.25, 0.1, 0], seg: 10 }).orb(0.0175, GL, { p: [-0.047, 0.04, -0.006], w: 8, h: 6 });
  // back-of-hand plate, wrist cuff and sleeve running out of frame
  g.box(0.052, 0.058, 0.012, PAD, { p: [0.044, -0.01, 0.062], r: [0, 0.5, 0] });
  g.cyl(0.046, 0.05, 0.05, PAD, { p: [0.03, -0.118, 0.105], r: [0.62, 0, -0.2], seg: 16 });
  g.cyl(0.05, 0.062, 0.42, CUFF, { p: [0.073, -0.285, 0.235], r: [0.62, 0, -0.2], seg: 16 });
  g.cyl(0.053, 0.053, 0.028, GL, { p: [0.041, -0.158, 0.135], r: [0.62, 0, -0.2], seg: 16 });
  return g.mesh(pbr({ roughness: 0.62, metalness: 0.02 }, { bump: 0.9, scale: 9, rough: 0.2, tone: 0.1 }), false);
}

export class ToolRig {
  /** accent: the shared glow material the player recolours per weapon */
  constructor(accent) {
    this.ok = false;
    this.caster = spawn('BubbleCaster', {
      variant: 'tool', own: true, glass: 2.4,
      part: (n) => (/Tangerine|Mango/.test(n) ? 'E' : /Mint|Pool/.test(n) ? 'A' : ''),
      recolor: {
        'Tangerine • enamel': { color: new THREE.Color(0.82, 0.82, 0.82) }, 'Mango • trim': { color: new THREE.Color(1, 1, 1) },
        'Mint • charged': { color: new THREE.Color(0.85, 0.85, 0.85), emissive: new THREE.Color(0.9, 0.9, 0.9) },
        'Pool • bubble core': { color: new THREE.Color(0.5, 0.5, 0.5), emissive: new THREE.Color(0.3, 0.3, 0.3) },
        'Aqua • clear tank': { color: new THREE.Color(1, 1, 1) },
      },
    });
    if (!this.caster) return;
    this.ok = true;
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);
    this.body.add(this.caster.root);
    this.caster.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    this.bell = this.caster.node('PulseBell'); this.origin = this.caster.node('BubbleOrigin');
    this.bellZ = this.bell.position.z;
    this.hand = glove(); this.root.add(this.hand);
    const shell = pbr({ roughness: 0.26, metalness: 0.12 }, { bump: 0.15, rough: 0.08, tone: 0.04 });
    this.adds = {}; this.tips = {};
    for (const id in FAMILY) {
      const { group, tip } = attachment(FAMILY[id].add, shell, accent);
      this.tips[id] = tip;
      if (group) { group.visible = false; group.traverse((o) => { o.frustumCulled = false; }); this.body.add(group); this.adds[id] = group; }
    }
    this.muzzle = new THREE.Vector3(0, AXIS_Y, -0.44);     // in this.root space
    this.id = null; this.pulse = 0;
    this._col = new THREE.Color();
  }

  /** dress the tool as a weapon family, coloured by the item's element / rarity */
  show(id, color) {
    const f = FAMILY[id] || FAMILY.blaster, p = this.caster.parts;
    this.id = id;
    for (const k in this.adds) this.adds[k].visible = k === id;
    this.body.scale.setScalar(f.scale);
    this.bell.scale.set(f.bell[0], f.bell[0], f.bell[1]);
    this.bell.position.z = this.bellZ;
    if (p.E) { if (f.enamel === null) p.E.color.copy(PACK_ENAMEL); else p.E.color.set(f.enamel); }
    this.tint(color);
    this.muzzle.set(0, AXIS_Y * f.scale, this.tips[id] * f.scale);
  }
  tint(color) {
    const p = this.caster.parts, c = this._col.set(color);
    if (p.A) { p.A.color.copy(c); p.A.userData.tint.value.copy(c); }
    if (p.T) p.T.color.copy(c).lerp(WHITE, 0.25);
  }
  /** play the pack's BubblePulse on a shot */
  fire(fast) { this.caster.play('BubblePulse', { loop: false, fade: 0, speed: fast ? 2.4 : 1 }); this.pulse = 1; }
  update(dt) {
    this.caster.update(dt);
    this.pulse = Math.max(0, this.pulse - dt * 5);
    const p = this.caster.parts;
    if (p.A) p.A.userData.glowK.value = 1 + this.pulse * 1.6;
  }
}
const WHITE = new THREE.Color(1, 1, 1);
