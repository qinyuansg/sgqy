// ─────────────────────────────────────────────────────────────
// shade.js — the shade that stands still.
//
// Trees, houses and masts throw shadows up to a hundred metres
// long across the piste. They never move, so each is drawn once,
// when its chunk comes into range, into one long picture of the
// mountain seen from above:
//
//   across   metres right of the piste centre line, −85 … +85
//   down     metres along the piste, 1000 m and then round again
//   R  how much of the sun is gone      G  how much of the sky is gone
//   B  old ski tracks in the piste      A  lamplight on the snow
//
// The snow and everything on it look their shade up in there
// (SHADE in kit.js). Shadows get softer the farther they fall, as
// they do under a sun half a degree wide.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG } from './config.js';
import { courseX, heightAt } from './terrain.js';
import { SHADE } from './kit.js';
import { newLook, lookAt } from './look.js';

const HALF = 85, RING = 1000;                  // must match shadeUv() in kit.js and ground.js
const TILES = RING / CFG.chunkLen;
const W = 768, H = 384 * TILES;
const MAX_V = 60000;

const KIND = { tree: 1, bar: 2, block: 3, well: 4, track: 5, lamp: 6, screen: 7, mound: 8, front: 9 };

export class Shade {
  constructor(renderer) {
    this.r = renderer;
    this.rt = new THREE.WebGLRenderTarget(W, H, {
      depthBuffer: false, generateMipmaps: true, anisotropy: 8,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.RepeatWrapping,
    });
    SHADE.value = this.rt.texture;

    this.geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(MAX_V * 3), 3);   // d, s, kind
    this.uv = new THREE.BufferAttribute(new Float32Array(MAX_V * 4), 4);    // across −1…1, along 0…1, blur, strength
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('aUv', this.uv);
    const mat = off => new THREE.ShaderMaterial({
      uniforms: { uRing: { value: 0 }, uOff: { value: off } },
      depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `
        attribute vec4 aUv; uniform float uRing, uOff;
        varying vec4 q; varying float vKind;
        void main(){
          q = aUv; vKind = position.z;
          gl_Position = vec4(position.x / ${HALF.toFixed(1)}, ((position.y - uRing) / ${RING.toFixed(1)} - uOff) * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: `
        varying vec4 q; varying float vKind;
        void main(){
          float x = abs(q.x), t = q.y, blur = q.z, c, a = 0.0;
          vec3 o = vec3(0.0);
          if (vKind < 1.5) {            // a spruce: layers of boughs, each widest at its lower edge
            float w = ((1.0 - t) * 0.86 + 0.02) * (1.0 - 0.26 * fract(t * 11.0)) * (1.0 - 0.15 * fract(t * 4.0 + 0.4));
            float soft = 0.05 + blur * t;
            c = (1.0 - smoothstep(w - soft, w + soft, x)) * (1.0 - smoothstep(0.94 - blur * 0.1, 1.02, t));
            o.r = c * (0.95 - 0.25 * t);
          } else if (vKind < 2.5) {     // a pole, a mast, a trunk
            o.r = (1.0 - smoothstep(0.45, 1.0, x)) * (1.0 - smoothstep(0.97, 1.0, t));
          } else if (vKind < 3.5) {     // a house
            float soft = 0.03 + blur * t;
            o.r = (1.0 - smoothstep(1.0 - 2.0 * soft, 1.0, x)) * (1.0 - smoothstep(1.0 - soft - 0.02, 1.0, t));
          } else if (vKind < 4.5) {     // the ground close around something
            o.g = 1.0 - smoothstep(0.25, 1.0, length(q.xy));
          } else if (vKind < 5.5) {     // a line somebody skied
            o.b = 1.0 - smoothstep(0.2, 1.0, x);
          } else if (vKind < 6.5) {     // the pool of light under a lamp a quarter as high as the pool is wide each way
            float r2 = min(dot(q.xy, q.xy), 1.0);
            a = (1.0 - r2) * (1.0 - r2) * pow(1.0 + 16.0 * r2, -1.5);
          } else if (vKind > 8.5) {     // light that falls out of a row of windows, along: 4.2 times as far as they are high
            float f = t * 4.2;
            a = (1.0 - f / sqrt(1.0 + f * f)) * (1.0 - smoothstep(blur, 1.0, x)) * (1.0 - smoothstep(0.75, 1.0, t));
          } else if (vKind < 7.5) {     // a net or a fence: thin, long, and light comes through
            o.r = (1.0 - smoothstep(0.92 - blur, 1.0, t));
          } else {                      // a boulder: round at the far end
            float far = length(vec2(x * (1.0 + 0.07 * sin(t * 9.0 + blur * 90.0)), t));
            o.r = (1.0 - smoothstep(0.92 - blur, 1.0, far));
          }
          gl_FragColor = vec4(o, a) * q.w;
        }`,
    });
    this.scene = new THREE.Scene();
    this.scene.matrixAutoUpdate = false;
    const wipe = new THREE.ShaderMaterial({
      uniforms: { uFrom: { value: 0 }, uTo: { value: 0 } },
      depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      vertexShader: 'uniform float uFrom, uTo; void main(){ gl_Position = vec4(position.x * 2.0, mix(uFrom, uTo, position.y + 0.5) * 2.0 - 1.0, 0.0, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    });
    this.wipes = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wipe.clone());
      m.frustumCulled = false; m.renderOrder = -1;
      this.scene.add(m); this.wipes.push(m);
    }
    this.layers = [mat(0), mat(1)].map(m => {
      const mesh = new THREE.Mesh(this.geo, m);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return m;
    });
    this.cam = new THREE.Camera();
    this.look = newLook();
    this.n = 0;
  }

  // Start on the shadows of chunk `index`. They may reach one chunk up or down
  // the hill, so the tile ahead is wiped now, before anything falls on it.
  begin(index, first) {
    this.n = 0;
    this.index = index;
    this._suns = new Map();
    this.wipes.forEach((m, i) => {
      const t = index + 1 - i;                 // the one ahead always, the others only at the very start
      m.visible = i === 0 || first;
      const u = ((t % TILES) + TILES) % TILES;
      m.material.uniforms.uFrom.value = u / TILES;
      m.material.uniforms.uTo.value = (u + 1) / TILES;
    });
  }

  // where the light comes from `s` metres down the mountain
  _sun(s) {
    const k = Math.round(s / 5);
    let v = this._suns.get(k);
    if (!v) {
      const l = lookAt(k * 5, this.look), flat = Math.hypot(l.sunDir.x, l.sunDir.z);
      this._suns.set(k, v = { ux: -l.sunDir.x / flat, uz: -l.sunDir.z / flat, tan: Math.max(l.sunDir.y / flat, 0.085) });
    }
    return v;
  }

  _v(x, z, kind, a, t, blur, k) {
    const i = this.n++;
    if (i >= MAX_V) { this.n = MAX_V; return; }
    this.pos.array[i * 3] = x - courseX(z); this.pos.array[i * 3 + 1] = -z; this.pos.array[i * 3 + 2] = kind;
    const u = this.uv.array;
    u[i * 4] = a; u[i * 4 + 1] = t; u[i * 4 + 2] = blur; u[i * 4 + 3] = k;
  }

  // a strip from the foot (x, z) along (ux, uz)
  _strip(kind, x, z, ux, uz, len, half, blur, k, segs) {
    const px = -uz * half, pz = ux * half;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs, l0 = t0 * len, l1 = t1 * len;
      const ax = x + ux * l0, az = z + uz * l0, bx = x + ux * l1, bz = z + uz * l1;
      this._v(ax - px, az - pz, kind, -1, t0, blur, k); this._v(ax + px, az + pz, kind, 1, t0, blur, k); this._v(bx + px, bz + pz, kind, 1, t1, blur, k);
      this._v(ax - px, az - pz, kind, -1, t0, blur, k); this._v(bx + px, bz + pz, kind, 1, t1, blur, k); this._v(bx - px, bz - pz, kind, -1, t1, blur, k);
    }
  }

  // the shadow of something `h` metres high standing at (x, z)
  _cast(kind, x, z, h, half, k = 1, round = 0) {
    const S = this._sun(-z), y = heightAt(x, z);
    let m = (heightAt(x + S.ux * 10, z + S.uz * 10) - y) / 10;
    let len = Math.min(h / Math.max(S.tan + m, 0.06), 115);
    m = (heightAt(x + S.ux * len, z + S.uz * len) - y) / len;
    len = Math.hypot(Math.min((len + h / Math.max(S.tan + m, 0.06)) / 2, 115), round);
    const d0 = x - courseX(z), d1 = x + S.ux * len - courseX(z + S.uz * len);
    if (Math.min(Math.abs(d0), Math.abs(d1)) > HALF + 6 && d0 * d1 > 0) return;
    // half-width in metres that the sun's width smears an edge over at the far end
    const blur = (0.1 + len * 0.0047) / half;
    this._strip(kind, x, z, S.ux, S.uz, len, half, Math.min(blur, 0.5), k, Math.max(2, Math.ceil(len / 9)));
  }

  tree(x, z, h, r) {
    this._cast(KIND.tree, x, z, h, r * 1.12);
    this.well(x, z, r * 1.5, 0.75);
  }
  pole(x, z, h, r) {
    const half = Math.max(r, 0.24);
    this._cast(KIND.bar, x, z, h, half, Math.min(1, r * 1.6 / half));
  }
  house(x, z, h, half) { this._cast(KIND.block, x, z, h, half); this.well(x, z, half * 1.6, 0.7); }
  mound(x, z, h, r) { this._cast(KIND.mound, x, z, h, r, 1, r); this.well(x, z, r * 1.5, 0.6); }
  // a lamp h metres up
  lamp(x, z, h, k = 1) { this.well(x, z, h * 4, k, KIND.lamp); }
  // a front with windows, half metres to each side of (x, z), looking toward (ux, uz) and lit up to h metres
  front(x, z, ux, uz, half, h, k) { const wide = half + h * 1.6; this._strip(KIND.front, x, z, ux, uz, h * 4.2, wide, half / wide * 0.8, k, 3); }
  // a net or fence from a to b that lets part of the light through
  screen(xa, za, xb, zb, h, k) {
    const S = this._sun(-za);
    const reach = (x, z) => {
      const y = heightAt(x, z), m = (heightAt(x + S.ux * 4, z + S.uz * 4) - y) / 4;
      return Math.min(h / Math.max(S.tan + m, 0.06), 30);
    };
    const la = reach(xa, za), lb = reach(xb, zb), blur = 0.02 + la * 0.004;
    const v = (x, z, l, t) => this._v(x + S.ux * l * t, z + S.uz * l * t, KIND.screen, 0, t, blur, k);
    v(xa, za, la, 0); v(xb, zb, lb, 0); v(xb, zb, lb, 1); v(xa, za, la, 0); v(xb, zb, lb, 1); v(xa, za, la, 1);
  }
  well(x, z, r, k, kind = KIND.well) {
    const v = (a, b) => this._v(x + a * r, z + b * r, kind, a, b, 0, k);
    v(-1, -1); v(1, -1); v(1, 1); v(-1, -1); v(1, 1); v(-1, 1);
  }
  // a skied line: path(s) → metres right of the centre line
  track(s0, s1, path, half, k) {
    const STEP = 2.5;
    for (let s = s0; s < s1 - 0.01; s += STEP) {
      const e = Math.min(s + STEP, s1), da = path(s), db = path(e), xa = courseX(-s), xb = courseX(-e);
      this._v(xa + da - half, -s, KIND.track, -1, 0, 0, k); this._v(xa + da + half, -s, KIND.track, 1, 0, 0, k); this._v(xb + db + half, -e, KIND.track, 1, 1, 0, k);
      this._v(xa + da - half, -s, KIND.track, -1, 0, 0, k); this._v(xb + db + half, -e, KIND.track, 1, 1, 0, k); this._v(xb + db - half, -e, KIND.track, -1, 1, 0, k);
    }
  }

  // draw what has been collected
  end() {
    const r = this.r, n = this.n;
    for (const [at, k] of [[this.pos, 3], [this.uv, 4]]) {
      at.clearUpdateRanges?.(); at.addUpdateRange?.(0, Math.max(n, 3) * k);
      at.needsUpdate = true;
    }
    this.geo.setDrawRange(0, n);
    // the ring's seam may run through the middle of a shadow: draw on both sides of it
    const ring = Math.floor((this.index - 1) / TILES) * RING;
    for (const m of this.layers) m.uniforms.uRing.value = ring;
    const auto = r.autoClear, target = r.getRenderTarget();
    r.autoClear = false;
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.cam);
    r.setRenderTarget(target);
    r.autoClear = auto;
  }
}
