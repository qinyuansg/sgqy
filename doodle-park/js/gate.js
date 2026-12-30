// A calm question: the car waits, two (or three) picture doors stand well apart, and nothing hurries.
import * as THREE from 'three';
import { clay, flat, U } from './mat.js';
import { Kit, keep } from './kit.js';
import { thing, need } from './things.js';
import { decal } from './hazard.js';
import { damp, clamp, lerp } from './friend.js';
const { sin, PI, max, min } = Math; const G = {}, geo = (k, f) => G[k] ||= (() => { const q = new Kit(); f(q); return keep(q.geo({ ground: 0 })); })();
// A storybook door: rounded frame, paper leaf, two feet. Unit width 2.3, leaf is a separate mesh so it can roll up.
const frame = c => k => { const W = 1.12, H = 2.0; k.tube([[-W, 0, 0], [-W, H * .5, 0], [-W, H, 0], [-W * .82, H + .62, 0], [-W * .4, H + 1.0, 0], [0, H + 1.1, 0], [W * .4, H + 1.0, 0], [W * .82, H + .62, 0], [W, H, 0], [W, H * .5, 0], [W, 0, 0]], .16, c, { su: 44, seg: 10, gl: .4 }); for (const s of [-1, 1]) k.cyl(.3, .22, s * W, .1, 0, 0xffc53a, { seg: 16, r: .07, gl: .5 }); };
const leafShape = (() => { let g; return () => g ||= (() => { const W = 1.1, H = 2.0, s = new THREE.Shape(); s.moveTo(-W, .05); s.lineTo(-W, H); s.bezierCurveTo(-W, H + .7, -W * .55, H + 1.08, 0, H + 1.08); s.bezierCurveTo(W * .55, H + 1.08, W, H + .7, W, H); s.lineTo(W, .05); const q = new THREE.ShapeGeometry(s, 12); q.translate(0, -(H + 1.08), 0); return keep(q); })(); })();
// A door that was not the one draws its curtain and takes a nap: clear, and nobody is told off.
const nap = k => { for (const s of [-1, 1]) k.tube([[s * .42 - .2, 0, 0], [s * .42 - .1, -.11, 0], [s * .42 + .1, -.11, 0], [s * .42 + .2, 0, 0]], .045, 0x3a3550, { su: 14, seg: 6 }).ball(.13, s * .66, -.3, -.03, 0xff9db4, { sz: .25, seg: 12 }); k.tube([[-.13, -.3, 0], [0, -.38, 0], [.13, -.3, 0]], .04, 0x3a3550, { su: 10, seg: 6 }); };
export const DOORZ = -6.2;
export class Gate {
  /** spec 'color:yellow,blue' – the first one is what we look for. */
  static keys(spec, n = 9) { return spec.split(':')[1].split(',').slice(0, n); }
  static need(spec) { return need(Gate.keys(spec)); }
  constructor(scene, spec, picks, color) {
    this.o = new THREE.Group(); scene.add(this.o); [this.kind] = spec.split(':'); const K = Gate.keys(spec, picks); this.ask = K[0]; this.tries = 0; this.t = 0; this.open = null; this.D = [];
    const order = K.map((k, i) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(a => a[1]), n = order.length, gap = n === 2 ? 3.7 : 2.62, S = n === 2 ? 1.12 : .88;
    order.forEach((k, i) => { const g = new THREE.Group(), x = (i - (n - 1) / 2) * gap; g.position.set(x, 0, DOORZ); g.scale.setScalar(.001); const f = new THREE.Mesh(geo('f' + color, frame(color)), clay()); f.castShadow = f.receiveShadow = true; const leaf = new THREE.Mesh(leafShape(), clay({ vc: false, color: 0xfffaf0, side: THREE.DoubleSide, dent: .3 })); leaf.position.y = 3.08; leaf.receiveShadow = true; const t = thing(k); t.position.set(0, 1.62, .42); t.scale.setScalar(1.06); const nod = new THREE.Mesh(geo('nap', nap), clay()); nod.position.set(0, 1.86, .16); nod.visible = false; g.add(f, leaf, t, nod); this.o.add(g); this.D.push({ k, g, f, leaf, t, nod, x, S, s: 0, wob: 0, up: 0, ok: k === this.ask, dim: 0, shut: 0, i }); });
    this.mark = decal('arrow', 1.3, 1.3); this.mark.visible = false; this.o.add(this.mark);
  }
  get right() { return this.D.find(d => d.ok); }
  /** Which door did the finger mean? Everything left of the gap belongs to the left door, so there is no dead space. */
  pick(x) { return this.D.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a); }
  /** true: the right one · false: not this one · null: a door that is already asleep. */
  choose(d) { if (d.ok) { this.open = d; return true; } d.wob = 1; if (d.dim) return null; this.tries++; d.dim = 1; return false; }
  /** The curtain comes down over the doors that were not it, so the choice gets easier. */
  close() { for (const d of this.D) if (d.dim && !d.cur) { d.cur = new THREE.Mesh(leafShape(), clay({ vc: false, color: 0xc9bfe6, side: THREE.DoubleSide, dent: .4 })); d.cur.position.set(0, 3.08, .1); d.cur.scale.y = .03; d.g.add(d.cur); } }
  update(dt, dz, calm) {
    this.t += dt; for (const d of this.D) { const out = this.gone || (this.drive && this.open !== d); d.s = damp(d.s, out ? 0 : d.S, out ? 11 : 5, dt); d.g.visible = d.s > .02; d.g.scale.setScalar(max(.001, d.s)); d.g.position.z += dz; d.wob = max(0, d.wob - dt * 1.4); d.g.rotation.z = sin(d.wob * PI * 4) * .07 * d.wob * (calm ? .4 : 1); const on = this.open === d; d.up = damp(d.up, on ? 1 : 0, 6, dt); d.leaf.scale.y = max(.03, 1 - d.up); const f = d.t.userData.friend; if (f) f.update(dt, { calm }); const hint = this.hint && d.ok && !this.open ? .5 + .5 * sin(this.t * 3.6) : 0; d.t.position.y = 1.62 + (calm ? 0 : sin(this.t * 1.8 + d.i * 1.7) * .05) + d.up * 2.35 + hint * .1; d.t.scale.setScalar(max(.001, (1.06 + hint * .13) * lerp(1, .8, d.dim) * (1 + d.up * .1) * (1 - clamp(d.shut * 1.6)))); d.t.visible = d.shut < .62; if (!f) d.t.rotation.y = sin(this.t * 1.2 + d.i) * (calm ? .12 : .3) + (on ? d.up * PI * 2 : 0); d.t.position.z = .42 + d.up * .2; if (d.cur) { d.shut = damp(d.shut, 1, 5, dt); d.cur.scale.y = max(.03, d.shut); d.nod.visible = d.shut > .8; d.nod.scale.setScalar(clamp((d.shut - .8) * 5)); d.nod.position.y = 1.86 + (calm ? 0 : sin(this.t * 1.6) * .03); } if (d.dim && !d.tint) { d.tint = 1; d.leaf.material = clay({ vc: false, color: 0xd9d4de, side: THREE.DoubleSide, dent: .3 }); } }
    const r = this.right; if (this.mark.visible = !!(this.hint && !this.open && r)) { this.mark.position.set(r.x, .04, r.g.position.z + 1.9 + (calm ? 0 : sin(this.t * 3.6) * .16)); }
  }
  /** One item after another, for counting along. */
  count(i) { const a = this.right.t.userData.items; if (!a || !a[i]) return false; a[i].userData.h = 1; return a.length; }
  dispose() { this.o.removeFromParent(); this.mark.material.dispose(); }
}
