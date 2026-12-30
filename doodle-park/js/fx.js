import * as THREE from 'three';
import { glowTex, sticker } from './assets.js';
const R = (a = 1, b) => b === undefined ? (Math.random() - .5) * 2 * a : a + Math.random() * (b - a);
export const PAPER = [0xf25b3a, 0xffd23f, 0x4fb5f0, 0x6fcf5f, 0xb57be0, 0xff9db0, 0xffffff].map(c => new THREE.Color(c));
// Paper confetti in one draw call, plus a small pool of sticker sprites and glows.
export class Fx {
  constructor(scene, n = 220) {
    this.n = n; this.i = 0; this.P = Array.from({ length: n }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, g: 9 }));
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.m.frustumCulled = false; for (let i = 0; i < n; i++) this.m.setColorAt(i, PAPER[i % 7]); scene.add(this.m); this.o = new THREE.Object3D();
    this.S = Array.from({ length: 26 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return { m, l: 0, v: new THREE.Vector3() }; }); this.si = 0;
  }
  emit(x, y, z, o = {}) { const p = this.P[this.i = (this.i + 1) % this.n]; const s = o.spread ?? 3; p.p.set(x + R(o.box || .2), y + R(o.box || .2), z + R(o.boxz ?? o.box ?? .2)); p.v.set(R(s) + (o.vx || 0), R(s * .4, s) * (o.up ?? 1.4), R(s) + (o.vz || 0)); p.r.set(R(3), R(3), R(3)); p.w.set(R(9), R(9), R(9)); p.l = p.L = R(.7, 1.5) * (o.life || 1); p.s = R(.6, 1.5) * (o.size || 1); p.g = o.g ?? 9; if (o.color != null) this.m.setColorAt(this.i, tmp.set(o.color)); else this.m.setColorAt(this.i, PAPER[Math.random() * 7 | 0]); this.m.instanceColor.needsUpdate = true; }
  burst(x, y, z, n = 24, o) { for (let i = 0; i < n; i++) this.emit(x, y, z, o); }
  sprite(name, x, y, z, o = {}) { const s = this.S[this.si = (this.si + 1) % this.S.length], t = name === 'glow' ? glowTex() : sticker(name, 6); s.m.material.map = t; s.m.material.color.set(o.color ?? 0xffffff); s.m.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending; s.m.material.opacity = 1; s.m.material.needsUpdate = true; s.asp = t.userData?.w ? t.userData.w / t.userData.h : 1; s.m.visible = true; s.m.position.set(x, y, z); s.v.set(o.vx ?? R(2), o.vy ?? R(2, 5), o.vz ?? R(1)); s.g = o.g ?? 6; s.l = s.L = o.life || 1; s.s0 = o.s0 ?? .4; s.s1 = o.s1 ?? .8; s.rot = o.rot ?? R(4); }
  update(dt) {
    const o = this.o; for (let i = 0; i < this.n; i++) { const p = this.P[i]; if (p.l > 0) { p.l -= dt; p.v.y -= p.g * dt; p.v.multiplyScalar(1 - 1.3 * dt); p.p.addScaledVector(p.v, dt); if (p.p.y < .04 && p.g > 0) { p.p.y = .04; p.v.set(p.v.x * .8, 0, p.v.z); } p.r.x += p.w.x * dt; p.r.y += p.w.y * dt; o.position.copy(p.p); o.rotation.copy(p.r); o.scale.setScalar(p.s * Math.min(1, p.l * 3)); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true;
    for (const s of this.S) if (s.l > 0) { s.l -= dt; s.v.y -= s.g * dt; s.m.position.addScaledVector(s.v, dt); const k = 1 - s.l / s.L, z = s.s0 + (s.s1 - s.s0) * Math.min(1, k * 3); s.m.scale.set(z * s.asp, z, 1); s.m.material.rotation += s.rot * dt; s.m.material.opacity = Math.min(1, s.l * 3); if (s.l <= 0) s.m.visible = false; }
  }
}
const tmp = new THREE.Color();
