// ─────────────────────────────────────────────────────────────
// fx — pooled particles, chunky debris, smoke puffs, shockwave
// rings, flashes, floating numbers, screen shake
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { clamp, lerp, rand, TAU } from './util.js';

const _c = new THREE.Color(), _c2 = new THREE.Color(), _d = new THREE.Object3D(), _v = new THREE.Vector3();

export class FX {
  constructor(scene, camera, textLayer) {
    this.scene = scene; this.camera = camera; this.layer = textLayer;
    this.shakeAmt = 0;

    // ---- glow points ----
    const NP = 900;
    this.NP = NP; this.pHead = 0;
    this.pPos = new Float32Array(NP * 3); this.pVel = new Float32Array(NP * 3); this.pCol = new Float32Array(NP * 3);
    this.pSize = new Float32Array(NP); this.pAlpha = new Float32Array(NP); this.pLife = new Float32Array(NP); this.pMax = new Float32Array(NP);
    this.pGrav = new Float32Array(NP); this.pBase = new Float32Array(NP);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pg.setAttribute('pcolor', new THREE.BufferAttribute(this.pCol, 3));
    pg.setAttribute('psize', new THREE.BufferAttribute(this.pSize, 1));
    pg.setAttribute('palpha', new THREE.BufferAttribute(this.pAlpha, 1));
    this.pointsMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 400 } },
      vertexShader: `attribute vec3 pcolor; attribute float psize; attribute float palpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = pcolor; vA = palpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = psize*uScale/max(-mv.z, 0.1); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `precision mediump float; varying vec3 vC; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float a = (1.0 - smoothstep(0.12, 0.5, d)) * vA; gl_FragColor = vec4(vC*a, a);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(pg, this.pointsMat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);

    // ---- chunky cubes ----
    this.cubes = this._pool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 260);
    // ---- puffs ----
    this.puffs = this._pool(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: 0x30303a }), 300);

    // ---- rings ----
    this.rings = [];
    const rg = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.visible = false; m.renderOrder = 5; scene.add(m);
      this.rings.push({ m, t: 0, dur: 0 });
    }
    // ---- flashes ----
    this.flashes = [];
    const fg = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; m.renderOrder = 5; scene.add(m);
      this.flashes.push({ m, t: 0, dur: 0, size: 1 });
    }
    // one shared light for explosions / muzzle
    this.light = new THREE.PointLight(0xffffff, 0, 40, 1.6);
    scene.add(this.light);
    this.lightT = 0;

    // ---- floating text ----
    this.texts = [];
    for (let i = 0; i < 22; i++) {
      const el = document.createElement('div'); el.className = 'ftext'; el.style.display = 'none';
      textLayer.appendChild(el);
      this.texts.push({ el, t: 0, dur: 0, pos: new THREE.Vector3(), vy: 0 });
    }
    this.tHead = 0;
  }

  _pool(geo, mat, n) {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.frustumCulled = false; im.castShadow = false;
    _d.scale.setScalar(0); _d.updateMatrix();
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, _d.matrix); im.setColorAt(i, _c.set(0xffffff)); }
    this.scene.add(im);
    const items = [];
    for (let i = 0; i < n; i++) items.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), rv: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: 0, grav: 0, a: new THREE.Color(), b: new THREE.Color(), drag: 0 });
    return { im, items, head: 0, n, dirty: false };
  }

  setViewport(h, fovDeg) { this.pointsMat.uniforms.uScale.value = h / (2 * Math.tan((fovDeg * Math.PI) / 360)); }

  // ---------- emitters ----------
  burst(pos, color, n = 12, speed = 6, o = {}) {
    _c.set(color);
    for (let i = 0; i < n; i++) {
      const k = this.pHead; this.pHead = (k + 1) % this.NP;
      const a = Math.random() * TAU, e = Math.acos(rand(-1, 1)), s = speed * (0.35 + Math.random() * 0.65);
      this.pPos[k * 3] = pos.x + rand(-1, 1) * (o.spread || 0.2); this.pPos[k * 3 + 1] = pos.y + rand(-1, 1) * (o.spread || 0.2); this.pPos[k * 3 + 2] = pos.z + rand(-1, 1) * (o.spread || 0.2);
      this.pVel[k * 3] = Math.sin(e) * Math.cos(a) * s; this.pVel[k * 3 + 1] = Math.cos(e) * s + (o.up || 0); this.pVel[k * 3 + 2] = Math.sin(e) * Math.sin(a) * s;
      const j = 0.75 + Math.random() * 0.5;
      this.pCol[k * 3] = _c.r * j; this.pCol[k * 3 + 1] = _c.g * j; this.pCol[k * 3 + 2] = _c.b * j;
      this.pBase[k] = (o.size || 0.5) * (0.6 + Math.random() * 0.8);
      this.pMax[k] = this.pLife[k] = (o.life || 0.6) * (0.6 + Math.random() * 0.7);
      this.pGrav[k] = o.gravity ?? 6;
    }
  }
  /** single glow point (trails) */
  spark(x, y, z, color, size = 0.5, life = 0.3) {
    const k = this.pHead; this.pHead = (k + 1) % this.NP; _c.set(color);
    this.pPos[k * 3] = x; this.pPos[k * 3 + 1] = y; this.pPos[k * 3 + 2] = z;
    this.pVel[k * 3] = this.pVel[k * 3 + 1] = this.pVel[k * 3 + 2] = 0;
    this.pCol[k * 3] = _c.r; this.pCol[k * 3 + 1] = _c.g; this.pCol[k * 3 + 2] = _c.b;
    this.pBase[k] = size; this.pMax[k] = this.pLife[k] = life; this.pGrav[k] = 0;
  }
  _emit(pool, pos, vel, size, life, a, b, grow, grav, drag) {
    const it = pool.items[pool.head]; pool.head = (pool.head + 1) % pool.n;
    it.alive = true; it.p.copy(pos); it.v.copy(vel); it.size = size; it.life = it.max = life; it.grow = grow; it.grav = grav; it.drag = drag;
    it.a.set(a); it.b.set(b);
    it.r.set(rand(TAU), rand(TAU), rand(TAU)); it.rv.set(rand(-6, 6), rand(-6, 6), rand(-6, 6));
    return it;
  }
  debris(pos, color, n = 8, speed = 7, o = {}) {
    for (let i = 0; i < n; i++) {
      _v.set(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
      this._emit(this.cubes, pos, _v, (o.size || 0.2) * rand(0.6, 1.4), (o.life || 0.9) * rand(0.7, 1.2), color, color, 0, o.gravity ?? 9.81, 0);
    }
  }
  confetti(pos, n = 30) {
    const cols = [0xff6ec7, 0xffe14a, 0x35e4ff, 0x8dff4a, 0xff8a3c, 0xb58cff];
    for (let i = 0; i < n; i++) {
      _v.set(rand(-1, 1), rand(0.6, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(4, 11));
      const c = cols[i % cols.length];
      this._emit(this.cubes, pos, _v, rand(0.1, 0.2), rand(1.2, 2.2), c, c, 0, 9, 1.2);
    }
  }
  puff(pos, vel, size, life, a = 0xffffff, b = 0x888888, grow = 1.2, grav = -1, drag = 1) {
    return this._emit(this.puffs, pos, vel, size, life, a, b, grow, grav, drag);
  }
  ring(pos, color, r0, r1, dur = 0.5) {
    const r = this.rings.find((x) => !x.m.visible) || this.rings[0];
    r.m.visible = true; r.m.position.copy(pos); r.m.material.color.set(color); r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1;
  }
  flash(pos, color, size = 2, dur = 0.18, light = 0) {
    const f = this.flashes.find((x) => !x.m.visible) || this.flashes[0];
    f.m.visible = true; f.m.position.copy(pos); f.m.material.color.set(color); f.t = 0; f.dur = dur; f.size = size;
    if (light > 0) { this.light.position.copy(pos); this.light.position.y += 1; this.light.color.set(color); this.light.intensity = light; this.light.distance = size * 9; this.lightT = dur * 2.2; this.lightMax = light; this.lightDur = dur * 2.2; }
  }
  text(pos, str, cls = '', rise = 1.6, dur = 0.9) {
    const t = this.texts[this.tHead]; this.tHead = (this.tHead + 1) % this.texts.length;
    t.el.textContent = str; t.el.className = 'ftext ' + cls; t.el.style.display = 'block';
    t.pos.copy(pos); t.vy = rise; t.t = 0; t.dur = dur;
  }
  shake(a) { this.shakeAmt = Math.min(1.6, Math.max(this.shakeAmt, a)); }

  /** stylised explosion */
  boom(pos, size = 3, color = 0xffb04a) {
    this.flash(pos, 0xfff2c0, size * 1.1, 0.22, 60);
    this.ring(_v.copy(pos).setY(pos.y + 0.15), color, size * 0.3, size * 2.2, 0.45);
    this.burst(pos, color, 16, size * 4, { size: 0.7, life: 0.5, up: 3 });
    this.debris(pos, 0x5a5062, 6, size * 3.2, { size: 0.22 });
    for (let i = 0; i < 7; i++) {
      _v.set(rand(-1, 1), rand(0.3, 1.2), rand(-1, 1)).multiplyScalar(size * 1.1);
      this.puff(pos, _v, size * rand(0.3, 0.5), rand(0.5, 0.9), i < 3 ? 0xffe9a0 : 0xff9a3c, 0x4a4450, 1.0, -2, 2.5);
    }
  }
  /** cute monster pop */
  pop(pos, color, size = 1) {
    this.flash(pos, 0xffffff, size * 1.1, 0.12);
    this.burst(pos, color, 14, 7 * size, { size: 0.55 * size, life: 0.45, up: 2 });
    this.burst(pos, 0xffffff, 6, 4 * size, { size: 0.35, life: 0.35 });
    this.debris(pos, color, Math.round(7 * size), 6 * size, { size: 0.2 * size, life: 0.8 });
    this.ring(_v.copy(pos), color, 0.3 * size, 2.2 * size, 0.3);
  }

  // ---------- update ----------
  update(dt, rawDt) {
    // points
    const P = this.pPos, V = this.pVel;
    for (let k = 0; k < this.NP; k++) {
      if (this.pLife[k] <= 0) { if (this.pAlpha[k] !== 0) { this.pAlpha[k] = 0; this.pSize[k] = 0; } continue; }
      this.pLife[k] -= dt;
      const t = Math.max(0, this.pLife[k] / this.pMax[k]);
      V[k * 3 + 1] -= this.pGrav[k] * dt;
      P[k * 3] += V[k * 3] * dt; P[k * 3 + 1] += V[k * 3 + 1] * dt; P[k * 3 + 2] += V[k * 3 + 2] * dt;
      this.pAlpha[k] = t; this.pSize[k] = this.pBase[k] * (0.4 + 0.6 * t);
    }
    const ga = this.points.geometry.attributes;
    ga.position.needsUpdate = ga.pcolor.needsUpdate = ga.psize.needsUpdate = ga.palpha.needsUpdate = true;

    this._stepPool(this.cubes, dt, true);
    this._stepPool(this.puffs, dt, false);

    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.t += dt; const k = r.t / r.dur;
      if (k >= 1) { r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 2.5);
      r.m.scale.setScalar(lerp(r.r0, r.r1, e)); r.m.material.opacity = (1 - k) * 0.9;
    }
    for (const f of this.flashes) {
      if (!f.m.visible) continue;
      f.t += dt; const k = f.t / f.dur;
      if (k >= 1) { f.m.visible = false; continue; }
      f.m.scale.setScalar(f.size * (0.4 + 0.6 * Math.sqrt(k))); f.m.material.opacity = (1 - k) * 0.95;
    }
    if (this.lightT > 0) { this.lightT -= dt; this.light.intensity = this.lightMax * Math.max(0, this.lightT / this.lightDur); } else this.light.intensity = 0;

    // floating text → screen
    const w = this.layer.clientWidth, h = this.layer.clientHeight;
    for (const t of this.texts) {
      if (t.dur <= 0) continue;
      t.t += rawDt;
      if (t.t >= t.dur) { t.dur = 0; t.el.style.display = 'none'; continue; }
      t.pos.y += t.vy * rawDt;
      _v.copy(t.pos).project(this.camera);
      if (_v.z > 1 || _v.z < -1) { t.el.style.opacity = 0; continue; }
      const k = t.t / t.dur, s = k < 0.15 ? 0.5 + (k / 0.15) * 0.7 : 1.2 - Math.min(0.2, (k - 0.15) * 0.8);
      t.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      t.el.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translate(-50%,-50%) scale(${s.toFixed(3)})`;
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - rawDt * 2.6);
  }

  _stepPool(pool, dt, spin) {
    let any = false;
    const im = pool.im;
    for (let i = 0; i < pool.n; i++) {
      const it = pool.items[i];
      if (!it.alive) continue;
      any = true;
      it.life -= dt;
      if (it.life <= 0) { it.alive = false; _d.scale.setScalar(0); _d.updateMatrix(); im.setMatrixAt(i, _d.matrix); continue; }
      const t = 1 - it.life / it.max;
      it.v.y -= it.grav * dt;
      if (it.drag) it.v.multiplyScalar(Math.max(0, 1 - it.drag * dt));
      it.p.addScaledVector(it.v, dt);
      let s = it.size * (1 + it.grow * t);
      s *= t < 0.12 ? t / 0.12 : t > 0.7 ? (1 - t) / 0.3 : 1;
      _d.position.copy(it.p); _d.scale.setScalar(Math.max(s, 0.0001));
      if (spin) { it.r.addScaledVector(it.rv, dt); _d.rotation.set(it.r.x, it.r.y, it.r.z); } else _d.rotation.set(0, 0, 0);
      _d.updateMatrix(); im.setMatrixAt(i, _d.matrix);
      im.setColorAt(i, _c.copy(it.a).lerp(it.b, clamp(t * 1.3, 0, 1)));
    }
    if (any || pool.dirty) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    pool.dirty = any;
  }
}
