// Small, soft celebrations: paper bits, clay puffs, hearts and mini stars. No flashes, no shaking.
import * as THREE from 'three';
import { clay, flat } from './mat.js';
import { Kit } from './kit.js';
const { sin, cos, PI, min, max } = Math, R = (a = 1, b) => b === undefined ? (Math.random() - .5) * 2 * a : a + Math.random() * (b - a);
export const PAPER = [0xf2574a, 0xffc53a, 0x4fb5f0, 0x5fc66a, 0xb07ce8, 0xff8fb0, 0xffffff].map(c => new THREE.Color(c));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), K = new THREE.Color();
const KIND = {
  paper: [120, () => new THREE.PlaneGeometry(.2, .15), () => flat({ side: THREE.DoubleSide })], puff: [40, () => new Kit().ball(.22, 0, 0, 0, 0xffffff, { seg: 9, gl: 0 }).geo({ ao: false }), () => clay({ own: 1 })],
  heart: [26, () => new Kit().heart(.2, .08, 0, 0, 0, 0xffffff, { seg: 20, rings: 3, gl: .4 }).geo({ ao: false }), () => clay({ own: 1 })], star: [44, () => new Kit().star(.17, .06, 0, 0, 0, 0xffffff, { seg: 20, rings: 2, glow: 1 }).geo({ ao: false }), () => clay({ own: 1 })],
};
export class Fx {
  constructor(scene) { this.scene = scene; this.calm = false; this.k = {}; this.tw = []; }
  pool(n) { return this.k[n] ||= (() => { const [c, g, m] = KIND[n], mesh = new THREE.InstancedMesh(g(), m(), c); mesh.frustumCulled = false; mesh.castShadow = false; mesh.visible = false; mesh.renderOrder = 3; for (let i = 0; i < c; i++) mesh.setColorAt(i, PAPER[i % 7]); this.scene.add(mesh); return { mesh, c, i: 0, on: 0, P: Array.from({ length: c }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3() })) }; })(); }
  emit(n, x, y, z, o = {}) {
    const k = this.pool(n), p = k.P[k.i = (k.i + 1) % k.c], s = o.spread ?? 2.4, b = o.box ?? .2; p.p.set(x + R(b), y + R(o.boxy ?? b), z + R(o.boxz ?? b)); p.v.set(R(s) + (o.vx || 0), R(.5, 1) * (o.up ?? 4), R(s) * .7 + (o.vz || 0)); n === 'paper' ? (p.r.set(R(3), R(3), R(3)), p.w.set(R(7), R(7), R(7))) : (p.r.set(0, 0, R(.4)), p.w.set(0, 0, R(n === 'heart' ? .5 : 2))); p.l = p.L = R(.8, 1.4) * (o.life || 1); p.s = R(.75, 1.35) * (o.size || 1); p.g = o.g ?? 7; p.d = o.drag ?? 1.4; p.up = n === 'puff'; k.mesh.setColorAt(k.i, o.color != null ? K.set(Array.isArray(o.color) ? o.color[Math.random() * o.color.length | 0] : o.color) : PAPER[Math.random() * 7 | 0]); k.mesh.instanceColor.needsUpdate = true; k.mesh.visible = true;
  }
  burst(n, x, y, z, c = 16, o) { if (this.calm) c = Math.ceil(c * .35); for (let i = 0; i < c; i++) this.emit(n, x, y, z, o); }
  /** Move any object along a soft arc and call back when it arrives. to: a Vector3 or a function that returns one. */
  fly(o, to, d, done, h = 1.2, s1) { this.tw.push({ o, a: o.position.clone(), to, d, t: 0, done, h, s0: o.scale.x, s1: s1 ?? o.scale.x }); return o; }
  update(dt, vz = 0) {
    for (const n in this.k) { const k = this.k[n]; if (!k.mesh.visible) continue; let live = 0; for (let i = 0; i < k.c; i++) { const p = k.P[i]; if (p.l > 0) { live++; p.l -= dt; p.v.y -= p.g * dt; p.v.multiplyScalar(max(0, 1 - p.d * dt)); p.p.addScaledVector(p.v, dt); p.p.z += vz * dt; if (p.p.y < .05 && p.g > 0) { p.p.y = .05; p.v.set(p.v.x * .7, 0, p.v.z * .7); } p.r.addScaledVector(p.w, dt); const q = 1 - p.l / p.L; S3.setScalar(max(.0001, p.s * (p.up ? min(1, q * 6) * (1 - q * q) : min(1, q * 8, p.l * 4)))); } else S3.setScalar(.0001); k.mesh.setMatrixAt(i, M.compose(p.p, Q.setFromEuler(E.set(p.r.x, p.r.y, p.r.z)), S3)); } k.mesh.instanceMatrix.needsUpdate = true; k.mesh.visible = live > 0; }
    for (const w of this.tw) { w.t += dt; const k = min(1, w.t / w.d), e = k * k * (3 - 2 * k), b = typeof w.to === 'function' ? w.to() : w.to; w.o.position.lerpVectors(w.a, b, e); w.o.position.y += sin(k * PI) * w.h; w.o.scale.setScalar(w.s0 + (w.s1 - w.s0) * e); w.o.rotation.y += dt * 6; if (k >= 1) { w.end = 1; w.done?.(w.o); } } this.tw = this.tw.filter(w => !w.end);
  }
  clear() { this.tw = []; for (const n in this.k) { this.k[n].P.forEach(p => p.l = 0); this.k[n].mesh.visible = false; } }
}
export { P3 };
