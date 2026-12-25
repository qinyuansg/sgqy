// ─────────────────────────────────────────────────────────────
// avatar — the hero's own ranger (seen in third person, in the
// Locker and in cinematics) plus rendered portraits for the HUD,
// dialogue and scoreboards
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { TRAILS, RARITY, ELEMENTS } from './config.js';
import { damp, dampAngle, clamp } from './util.js';
import { ranger, poseRanger, sideArm } from './models2.js';

const _v = new THREE.Vector3();
const LUT = new Uint8ClampedArray(256);
for (let i = 0; i < 256; i++) { const x = (i / 255) * 1.35; LUT[i] = Math.round(255 * Math.pow(Math.min(1, x / (1 + x * 0.22) * 1.1), 1 / 2.2)); }

export class Avatar {
  constructor(G) {
    this.G = G;
    this.root = new THREE.Group(); G.scene.add(this.root);
    this.t = 0; this.phase = 0; this.cheer = 0; this.yaw = 0; this.trailT = 0;
    // a tiny studio for portraits
    this.studio = new THREE.Scene();
    this.studio.add(new THREE.HemisphereLight(0xffffff, 0x556688, 1.6));
    const key = new THREE.DirectionalLight(0xfff4e0, 2.4); key.position.set(1.5, 2.5, 3); this.studio.add(key);
    const rim = new THREE.DirectionalLight(0x9fd8ff, 1.6); rim.position.set(-2.5, 1.5, -2.5); this.studio.add(rim);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.rts = {}; this.cache = new Map();
    this.rebuild();
  }

  /** rebuild the hero's model after a change in the Locker */
  rebuild() {
    if (this.model) this.root.remove(this.model);
    this.model = ranger(this.G.save.look);
    this.model.scale.setScalar(0.8);                // the hero stands about 1.50 m to the top of the helmet: eyes at 1.36 m
    this.parts = this.model.userData;
    this.root.add(this.model);
    this.gun = null; this.gunKey = '';
    this.cache.delete('me');
  }
  _gun() {
    const it = this.G.loot.equipped(), key = it.type + it.el + it.rar;
    if (key === this.gunKey) return;
    this.gunKey = key;
    if (this.gun) this.parts.hand.remove(this.gun);
    this.gun = sideArm(it.el !== 'goo' ? ELEMENTS[it.el].color : RARITY[it.rar].color, it.type === 'cannon' || it.type === 'rail' || it.type === 'seeker');
    this.parts.hand.add(this.gun);
  }

  update(dt) {
    const G = this.G, p = G.player;
    this.t += dt; this.cheer = Math.max(0, this.cheer - dt);
    const show = !G.vehicle && (G.save.settings.view === 'tp' || !!G.cine || G.downed) && G.state === 'play';
    this.root.visible = show;
    if (!show) return;
    this._gun();
    this.yaw = dampAngle(this.yaw, p.yaw + Math.PI, 18, dt);
    this.root.position.copy(p.pos); this.root.rotation.y = this.yaw;
    const sp = clamp(p.speedNow / 6.4, 0, 1.5);
    this.phase += dt * (4 + sp * 7);
    poseRanger(this.parts, { t: this.t, phase: this.phase, speed: p.onGround ? sp : 0, air: p.onGround ? 0 : 1, aim: p.pitch, shoot: p.recoil, down: G.downed ? 1 : 0, cheer: this.cheer > 0 ? 1 : 0 });
    // cosmetic trail
    const tr = TRAILS[G.save.look.trail];
    if (tr && tr.color && sp > 0.4) { this.trailT -= dt; if (this.trailT <= 0) { this.trailT = 0.05; const col = G.save.look.trail === 'rainbow' ? new THREE.Color().setHSL((this.t * 0.6) % 1, 1, 0.6).getHex() : tr.color; G.fx.spark(p.pos.x, p.pos.y + 0.2 + Math.random() * 0.6, p.pos.z, col, 0.9, 0.6); } }
  }

  /**
   * Render a model to a canvas. key caches the result.
   * o: { w, h, head (close-up), yaw, object (custom Object3D), fit: [height, centreY], canvas }
   */
  snapshot(key, look, o = {}) {
    if (key && this.cache.has(key) && !o.canvas) return this.cache.get(key);
    const G = this.G, r = G.renderer, w = o.w || 128, h = o.h || 128, id = w + 'x' + h;
    const rt = this.rts[id] || (this.rts[id] = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true }));
    const obj = o.object || ranger(look);
    if (!o.object) poseRanger(obj.userData, { t: 1.3, phase: 0.6, speed: o.head ? 0 : 0.0, aim: 0, armed: false, cheer: o.cheer ? 1 : 0 });
    obj.rotation.y = o.yaw ?? 0.45;
    this.studio.add(obj);
    this.studio.environment = G.scene.environment;
    const cam = this.cam; cam.aspect = w / h;
    const [fh, cy] = o.fit || (o.head ? [0.62, 1.82] : [2.05, 0.98]);
    const dist = (fh / 2) / Math.tan((cam.fov * Math.PI) / 360) / Math.min(1, cam.aspect * 1.15);
    cam.position.set(0, cy + (o.head ? 0.04 : 0.1), dist); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
    const prev = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const alpha = r.getClearAlpha();
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, false);
    r.render(this.studio, cam);
    const buf = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    r.setRenderTarget(prev); r.setClearColor(col, alpha);
    this.studio.remove(obj);
    const cv = o.canvas || document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4, dst = y * w * 4;
      for (let x = 0; x < w * 4; x += 4) { d[dst + x] = LUT[buf[src + x]]; d[dst + x + 1] = LUT[buf[src + x + 1]]; d[dst + x + 2] = LUT[buf[src + x + 2]]; d[dst + x + 3] = buf[src + x + 3]; }
    }
    ctx.putImageData(img, 0, 0);
    if (key && !o.canvas) this.cache.set(key, cv);
    return cv;
  }
  /** data URL portrait for <img> tags */
  face(key, look, o = {}) {
    const k = 'url:' + key;
    if (!this.cache.has(k)) this.cache.set(k, this.snapshot(null, look, { w: 112, h: 112, head: true, ...o }).toDataURL());
    return this.cache.get(k);
  }
}
