// ─────────────────────────────────────────────────────────────
// hazards — telegraphed strikes (lightning, meteors, ice spikes,
// eruptions) and lingering elemental zones (fire, toxic gas, ice).
// Bosses, monsters, weather and the player all use the same code.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { ELEMENTS } from './config.js';
import { rand, TAU, clamp } from './util.js';
import { heightAt, waterLevel } from './world.js';
import { GFX } from './gfx.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Object3D(), _c = new THREE.Color(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
const MAXT = 64, MAXZ = 32, SEG = 12, BOLTS = 7;

const DISC_VS = `varying vec2 vUv; varying vec3 vCol; varying float vK;
attribute vec3 aCol; attribute float aK;
void main(){ vUv = uv; vCol = aCol; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
// k: 0..1 fill progress for telegraphs, or remaining life for zones (negative = zone)
const DISC_FS = `precision highp float; varying vec2 vUv; varying vec3 vCol; varying float vK; uniform float uTime; uniform sampler2D uNoise;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a;
  if (vK >= 0.0) {
    float ring = smoothstep(0.9, 0.96, r) + smoothstep(0.05, 0.0, abs(r - vK)) * 0.9;
    float fill = step(r, vK) * (0.22 + 0.12 * sin(uTime * 22.0));
    float spokes = step(0.9, fract(atan(p.y, p.x) * 1.9099 + uTime * 0.4)) * 0.25 * step(r, 0.9);
    a = ring + fill + spokes;
  } else {
    float n = texture2D(uNoise, vUv * 1.7 + vec2(uTime * 0.05, -uTime * 0.03)).r;
    a = smoothstep(1.0, 0.55, r + (n - 0.5) * 0.5) * (0.35 + n * 0.5) * clamp(-vK, 0.0, 1.0);
  }
  gl_FragColor = vec4(vCol * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Hazards {
  constructor(G) {
    this.G = G;
    this.tele = []; this.zones = []; this.pending = [];
    const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const mk = (n) => {
      const g = new THREE.InstancedBufferGeometry().copy(disc);
      g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: DISC_VS, fragmentShader: DISC_FS, uniforms: { uTime: GFX.u.time, uNoise: GFX.u.noise }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), n);
      m.frustumCulled = false; m.renderOrder = 4; m.count = 0;
      G.scene.add(m);
      return m;
    };
    this.teleMesh = mk(MAXT); this.zoneMesh = mk(MAXZ);
    // lightning bolts: chains of glowing segments
    this.boltMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), BOLTS * SEG * 2);
    this.boltMesh.frustumCulled = false; this.boltMesh.count = 0; this.boltMesh.renderOrder = 7;
    G.scene.add(this.boltMesh);
    this.bolts = [];
    this.light = new THREE.PointLight(0xbfd8ff, 0, 160, 1.6);
    G.scene.add(this.light);
  }

  ground(x, z) { return Math.max(heightAt(x, z), waterLevel(x)); }

  /**
   * a telegraphed strike. o: { x, z, r, delay, dmg, el, kind, owner, linger, lingerDps, push, by }
   * kind: bolt | meteor | spike | burst | quake | geyser | orbital
   * owner: 'enemy' hurts the hero and squad · 'player' hurts monsters · 'weather' hurts everyone
   */
  strike(o) {
    if (this.tele.length >= MAXT) return null;
    const t = { x: o.x, z: o.z, r: o.r || 4, delay: o.delay ?? 1, t: 0, dmg: o.dmg || 0, el: o.el || 'goo', kind: o.kind || 'burst', owner: o.owner || 'enemy', linger: o.linger || 0, lingerDps: o.lingerDps || 0, push: o.push || 0, by: o.by || null, quiet: !!o.quiet };
    t.y = this.ground(t.x, t.z) + 0.12;
    this.tele.push(t);
    if (t.kind === 'meteor') this.pending.push({ t, p: new THREE.Vector3(t.x + rand(-30, 30), t.y + 90, t.z + rand(-30, 30)) });
    return t;
  }

  /** strikes marching along a line (ice spikes, eruptions) */
  line(x0, z0, x1, z1, o) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / ((o.r || 3) * 1.5)));
    for (let i = 0; i < n; i++) { const k = i / (n - 1); this.strike({ ...o, x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, delay: (o.delay ?? 0.8) + k * (o.span ?? 0.7) }); }
  }

  /** a lingering elemental area. o: { x, z, r, life, el, dps, owner, slow } */
  zone(o) {
    if (this.zones.length >= MAXZ) this.zones.shift();
    const z = { x: o.x, z: o.z, r: o.r || 4, life: o.life || 4, max: o.life || 4, el: o.el || 'fire', dps: o.dps || 6, owner: o.owner || 'enemy', tick: 0, slow: o.slow || 0 };
    z.y = this.ground(z.x, z.z) + 0.1;
    this.zones.push(z);
    return z;
  }

  /** draw a lightning bolt between two points (pure visual) */
  bolt(from, to, color = 0xcfe4ff, width = 0.35, life = 0.22, jag = 0.07) {
    if (this.bolts.length >= BOLTS * 2) this.bolts.shift();
    const pts = [], n = SEG;
    const len = from.distanceTo(to);
    for (let i = 0; i <= n; i++) {
      const k = i / n, j = Math.sin(k * Math.PI) * len * jag;
      pts.push(new THREE.Vector3().lerpVectors(from, to, k).add(_v.set(rand(-j, j), rand(-j, j) * 0.4, rand(-j, j))));
    }
    this.bolts.push({ pts, color, width, life, max: life });
  }

  _damage(t) {
    const G = this.G, r = t.r;
    if (t.dmg <= 0) return;
    _v.set(t.x, t.y, t.z);
    const tall = t.kind === 'bolt' || t.kind === 'meteor' || t.kind === 'orbital' || t.kind === 'geyser';
    if (t.owner !== 'player') {
      const tp = G.targetPos, d = Math.hypot(tp.x - t.x, tp.z - t.z);
      if (d < r + G.targetRadius * 0.5 && (tall || tp.y - t.y < 3.2)) {
        if (t.owner === 'weather' && t.el === 'volt' && G.has('rod')) G.ui.toast('Lightning Rod saved you!', 'zap');
        else G.hurt(t.dmg, _v, t.el);
      }
      if (G.squad) G.squad.areaHit(t.x, t.z, r, t.dmg * 0.6, t.el);
    }
    if (t.owner !== 'enemy') {
      const mul = t.owner === 'weather' ? 2.2 : 1;
      for (const e of G.enemies.list) {
        if (!e.alive || e.immune) continue;
        const d = Math.hypot(e.pos.x - t.x, e.pos.z - t.z) - e.rad;
        if (d < r) e.hit(t.dmg * mul, _v2.set(e.pos.x - t.x, 0.5, e.pos.z - t.z).normalize(), t.owner === 'weather' ? 'weather' : 'player', t.push || 6, { el: t.el, by: t.by });
      }
      for (const n of G.enemies.nests) if (n.alive && Math.hypot(n.pos.x - t.x, n.pos.z - t.z) < r + 4) n.hit(t.dmg * 0.6, 'player');
    }
  }

  _fire(t) {
    const G = this.G, fx = G.fx, col = ELEMENTS[t.el].color, p = _v.set(t.x, t.y, t.z);
    const near = clamp(1 - G.camera.position.distanceTo(p) / 90, 0, 1);
    switch (t.kind) {
      case 'bolt': {
        const top = _v2.set(t.x + rand(-14, 14), t.y + 120, t.z + rand(-14, 14));
        this.bolt(top, p, 0xdfeaff, 0.5 + t.r * 0.06, 0.28);
        this.bolt(_v2.set(top.x + rand(-6, 6), t.y + 60, top.z + rand(-6, 6)), new THREE.Vector3(t.x + rand(-9, 9), t.y + rand(8, 26), t.z + rand(-9, 9)), 0xbfd8ff, 0.22, 0.2);
        fx.flash(p, 0xdfeaff, t.r * 1.6, 0.22, 60);
        fx.burst(p, 0xffffff, 18, 16, { size: 0.5, life: 0.45, up: 8, gravity: 16 });
        fx.ring(p, 0xbfd8ff, 0.5, t.r, 0.3);
        this.light.position.set(t.x, t.y + 14, t.z); this.light.intensity = 900;
        GFX.u.flash.value = Math.max(GFX.u.flash.value, 0.5 + near * 0.9);
        if (!t.quiet) G.audio.sfx('thunder', { at: _v2.set(t.x, t.y + 60, t.z) });          // heard late: about three seconds for every kilometre
        fx.shake(near * 0.7);
        break;
      }
      case 'meteor': case 'orbital':
        fx.boom(p, t.r * 0.7, t.kind === 'orbital' ? 0x9fe8ff : 0xff8a3c); fx.debris(p, 0x3a2a24, 12, 16, { size: 0.5, life: 1.4 });
        fx.ring(p, col, 0.6, t.r * 1.2, 0.4); fx.flash(p, col, t.r * 1.5, 0.25, 40);
        G.audio.sfx('boom', { at: p, pitch: 0.8 }); fx.shake(near * 0.9);
        break;
      case 'spike':
        for (let i = 0; i < 5; i++) { const a = rand(TAU), d = rand(t.r * 0.7); fx.puff(_v2.set(t.x + Math.cos(a) * d, t.y + 0.5, t.z + Math.sin(a) * d), new THREE.Vector3(0, rand(9, 15), 0), 0.9, 0.5, 0xffffff, col, 0.4, 14, 1.6); }
        fx.burst(p, col, 14, 9, { size: 0.5, life: 0.5, up: 9, gravity: 18 }); fx.ring(p, col, 0.4, t.r, 0.3);
        G.audio.sfx('ice', { at: p });
        break;
      case 'geyser':
        for (let i = 0; i < 8; i++) fx.puff(_v2.set(t.x + rand(-1, 1), t.y + i * 1.4, t.z + rand(-1, 1)), new THREE.Vector3(rand(-2, 2), rand(12, 20), rand(-2, 2)), rand(1.6, 2.6), rand(0.6, 1), col, 0x333333, 0.9, -2, 1);
        fx.flash(p, col, t.r * 1.4, 0.3, 30); fx.ring(p, col, 0.5, t.r, 0.35);
        G.audio.sfx('boom', { at: p, pitch: 1.3, vol: 0.7 });
        break;
      case 'quake':
        fx.ring(p, col, 0.5, t.r, 0.45); fx.debris(p, 0x8a6a4a, 10, 10, { size: 0.5, life: 1 }); fx.burst(p, 0xd8b890, 12, t.r * 1.5, { size: 0.7, life: 0.5, up: 3, gravity: 12 });
        G.audio.sfx('thump', { at: p }); fx.shake(near * 0.6);
        break;
      default:
        fx.ring(p, col, 0.5, t.r, 0.35); fx.burst(p, col, 14, t.r * 1.6, { size: 0.6, life: 0.45, up: 4, gravity: 10 }); fx.flash(p, col, t.r, 0.2, 20);
        G.audio.sfx('thump', { at: p });
    }
    this._damage(t);
    if (t.linger > 0) this.zone({ x: t.x, z: t.z, r: t.r * 0.9, life: t.linger, el: t.el, dps: t.lingerDps || t.dmg * 0.25, owner: t.owner === 'weather' ? 'weather' : t.owner });
  }

  update(dt) {
    const G = this.G;
    // ---- telegraphs ----
    let n = 0;
    const tm = this.teleMesh, ta = tm.geometry.attributes;
    for (let i = this.tele.length - 1; i >= 0; i--) {
      const t = this.tele[i];
      t.t += dt;
      if (t.t >= t.delay) { this.tele.splice(i, 1); this._fire(t); continue; }
    }
    for (const t of this.tele) {
      _d.position.set(t.x, t.y, t.z); _d.scale.set(t.r, 1, t.r); _d.rotation.set(0, 0, 0); _d.updateMatrix();
      tm.setMatrixAt(n, _d.matrix);
      _c.set(t.owner === 'player' ? 0x35e4ff : ELEMENTS[t.el].color).multiplyScalar(GFX.hdr ? 2.2 : 1);
      if (t.owner !== 'player') _c.lerp(_v.set(2.4, 0.25, 0.2), 0.45);
      ta.aCol.setXYZ(n, _c.r, _c.g, _c.b); ta.aK.setX(n, clamp(t.t / t.delay, 0, 1));
      n++;
    }
    tm.count = n; tm.instanceMatrix.needsUpdate = true; ta.aCol.needsUpdate = true; ta.aK.needsUpdate = true;
    // falling meteors
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const m = this.pending[i], k = clamp(m.t.t / m.t.delay, 0, 1);
      if (k >= 1 || !this.tele.includes(m.t)) { this.pending.splice(i, 1); continue; }
      _v.set(m.t.x, m.t.y, m.t.z).lerp(m.p, 1 - k * k);
      G.fx.spark(_v.x, _v.y, _v.z, 0xffb060, 3.2, 0.3);
      if (Math.random() < 0.5) G.fx.puff(_v, _v2.set(0, 2, 0), 1.6, 0.7, 0xff9a40, 0x443a3a, 1.2, -1, 1);
    }

    // ---- lingering zones ----
    n = 0;
    const zm = this.zoneMesh, za = zm.geometry.attributes, tp = G.targetPos;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt; z.tick -= dt;
      if (z.life <= 0) { this.zones.splice(i, 1); continue; }
      if (z.tick <= 0) {
        z.tick = 0.4;
        if (z.owner !== 'player' && G.targetGrounded && Math.hypot(tp.x - z.x, tp.z - z.z) < z.r && Math.abs(tp.y - z.y) < 3) G.hurt(z.dps * 0.4, null, z.el, true);
        if (z.owner !== 'enemy') for (const e of G.enemies.list) if (e.alive && !e.immune && Math.hypot(e.pos.x - z.x, e.pos.z - z.z) < z.r + e.rad && e.def.move !== 'hover' && e.def.move !== 'fly') e.hit(z.dps * 0.4, _up, 'zone', 0, { el: z.el, quiet: true });
        const a = rand(TAU), d = rand(z.r), col = ELEMENTS[z.el].color;
        if (z.el === 'fire') G.fx.puff(_v.set(z.x + Math.cos(a) * d, z.y + 0.3, z.z + Math.sin(a) * d), _v2.set(0, 4, 0), 1.1, 0.6, 0xffc060, 0x402010, 0.8, -3, 1);
        else if (z.el === 'toxin') G.fx.puff(_v.set(z.x + Math.cos(a) * d, z.y + 0.6, z.z + Math.sin(a) * d), _v2.set(0, 1.2, 0), 2.2, 1.4, col, 0x2a5a1a, 0.5, -0.4, 0.6);
        else G.fx.spark(z.x + Math.cos(a) * d, z.y + 0.4, z.z + Math.sin(a) * d, col, 0.9, 0.5);
      }
      _d.position.set(z.x, z.y, z.z); _d.scale.set(z.r, 1, z.r); _d.rotation.set(0, z.x, 0); _d.updateMatrix();
      zm.setMatrixAt(n, _d.matrix);
      _c.set(ELEMENTS[z.el].color).multiplyScalar(GFX.hdr ? 1.6 : 0.8);
      za.aCol.setXYZ(n, _c.r, _c.g, _c.b); za.aK.setX(n, -Math.min(1, z.life * 1.5) * Math.min(1, (z.max - z.life) * 3 + 0.2));
      n++;
    }
    zm.count = n; zm.instanceMatrix.needsUpdate = true; za.aCol.needsUpdate = true; za.aK.needsUpdate = true;

    // ---- lightning visuals ----
    n = 0;
    const bm = this.boltMesh;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) { this.bolts.splice(i, 1); continue; }
      const k = b.life / b.max, w = b.width * (0.4 + 0.6 * k) * (Math.random() < 0.3 ? 0.5 : 1);
      _c.set(b.color).multiplyScalar((GFX.hdr ? 5 : 1.4) * k);
      for (let s = 0; s < b.pts.length - 1 && n < bm.instanceMatrix.count; s++) {
        const a = b.pts[s], c = b.pts[s + 1];
        _v.subVectors(c, a); const len = _v.length();
        _q.setFromUnitVectors(_up, _v.multiplyScalar(1 / (len || 1)));
        _d.position.copy(a); _d.quaternion.copy(_q); _d.scale.set(w, len, w); _d.updateMatrix();
        bm.setMatrixAt(n, _d.matrix); bm.setColorAt(n, _c); n++;
      }
    }
    _d.quaternion.identity();
    bm.count = n; bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    this.light.intensity *= Math.max(0, 1 - dt * 9);
    GFX.u.flash.value *= Math.max(0, 1 - dt * 5);
  }

  /** is a point inside a dangerous telegraph or zone? (squad AI steps out of these) */
  danger(x, z) {
    for (const t of this.tele) if (t.owner !== 'player' && Math.hypot(t.x - x, t.z - z) < t.r + 1) return t;
    for (const zn of this.zones) if (zn.owner !== 'player' && Math.hypot(zn.x - x, zn.z - z) < zn.r + 0.5) return zn;
    return null;
  }
}
