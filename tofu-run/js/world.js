// ─────────────────────────────────────────────────────────────
// World — endless slope terrain, kickers, piste glow rails,
// forest with sun shadows, chairlift, lanterns, alpine village,
// peaks, sky with stars and aurora, zone lighting, snowfall
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, hash, smoothstep, clamp, lerp } from './config.js';
import { ZONES, zoneAt } from './zones.js';

const S = CFG.slope;
export const SLOPE_ANGLE = Math.atan(S);

// ---------- analytic height field (physics queries this) ----------
export function baseHeight(x, z) {
  let h = z * S;
  const a = Math.abs(x);
  const t = smoothstep(CFG.pisteHalf - 2, CFG.powderEdge, a); // 0 piste → 1 powder
  h += (Math.sin(x * 0.021 + z * 0.013) * 1.7 +
        Math.sin(x * 0.045 - z * 0.026 + 1.7) * 0.9 +
        Math.sin(x * 0.012 + z * 0.038 + 4.2) * 1.3) * (0.12 + 0.88 * t);
  h += (Math.sin(x * 0.33 + z * 0.24) * 0.22 +
        Math.sin(x * 0.57 - z * 0.43 + 2.0) * 0.15) * t;
  const w = Math.max(0, a - 95);          // valley walls
  h += w * w * 0.012;
  return h;
}

// ---------- kickers (analytic, deterministic by index) ----------
export const KICK = { spacing: 170, len: 13, w: 7.5, first: 1 };

export function kickerInfo(i) {
  if (i < KICK.first) return null;
  const r = hash(i * 3.7);
  return {
    i,
    z0: -(i * KICK.spacing + r * 60 + 150), // uphill edge (u=0)
    x: (hash(i * 7.1) * 2 - 1) * 8,
    h: 2.1 + hash(i * 13.3) * 1.1,
  };
}

export function kickerAt(x, z) {
  const gi = Math.round((-z - 150) / KICK.spacing);
  for (let j = gi - 1; j <= gi + 1; j++) {
    const k = kickerInfo(j);
    if (!k) continue;
    const u = (k.z0 - z) / KICK.len;               // 0 at start, 1 at lip
    if (u < 0 || u > 1) continue;
    const dx = Math.abs(x - k.x) / (KICK.w * 0.5);
    if (dx > 1) continue;
    const wf = 1 - smoothstep(0.55, 1, dx);
    const uu = u * u * (3 - 2 * u);
    return k.h * uu * wf;
  }
  return 0;
}

export function heightAt(x, z) { return baseHeight(x, z) + kickerAt(x, z); }

// slope of the ground along a heading (y change per meter forward)
export function slopeAlong(x, z, heading) {
  const d = 1.2, fx = Math.sin(heading), fz = -Math.cos(heading);
  return (heightAt(x + fx * d, z + fz * d) - heightAt(x - fx * d, z - fz * d)) / (2 * d);
}

// ---------- chairlift line beside the piste (analytic) ----------
export const LIFT = { x: -(CFG.pisteHalf + 14), gap: 90, h: 10.5, arm: 1.8 };
const liftZ = k => -(k * LIFT.gap + 45);
const liftTop = k => baseHeight(LIFT.x, liftZ(k)) + LIFT.h;
function liftCableY(z) {
  const f = (-z - 45) / LIFT.gap, k = Math.floor(f);
  return lerp(liftTop(k), liftTop(k + 1), f - k) - 0.2;
}

// ---------- helpers ----------
function mergeParts(parts) {
  // parts: [{geom, matrix, color}] → single non-indexed BufferGeometry with vertex colors
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const p of parts) {
    const g = p.geom.toNonIndexed();
    g.applyMatrix4(p.matrix);
    const pa = g.attributes.position, na = g.attributes.normal;
    c.set(p.color);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(na, i); nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
    p.geom.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

function m4(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
            new THREE.Vector3(sx, sy, sz));
  return m;
}

function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

// an InstancedMesh used as a slot pool
function instanced(scene, geom, mat, cap) {
  const mesh = new THREE.InstancedMesh(geom, mat, cap);
  mesh.frustumCulled = false;
  for (let i = 0; i < cap; i++) mesh.setMatrixAt(i, ZERO);
  mesh.instanceMatrix.needsUpdate = true;
  const free = [];
  for (let i = cap - 1; i >= 0; i--) free.push(i);
  scene.add(mesh);
  return { mesh, free };
}

const COLOR_KEYS = ['zen', 'mid', 'hor', 'sun', 'hemiSky', 'hemiGnd', 'fog', 'peaks'];

// ─────────────────────────────────────────────────────────────
export class World {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();          // index → chunk record
    this.chunkPool = [];
    this.kickerMeshes = new Map();    // kicker index → group
    this.scenery = [];                // {group, z, x, r, label}
    this.sceneryCursor = -60;
    this.time = 0;
    this.liftK0 = -1;
    // what the rest of the game reads about the current light
    this.env = { exposure: 1.2, glow: 0.3, night: 0 };

    // zone palettes as linear colours
    this.zc = ZONES.map(z => {
      const o = { sunDir: new THREE.Vector3(...z.sunDir).normalize() };
      for (const k of COLOR_KEYS) o[k] = new THREE.Color(z[k]);
      return o;
    });
    this.sunDir = this.zc[0].sunDir.clone();

    this.terrainU = { uPiste: { value: CFG.pisteHalf }, uSparkle: { value: 1 } };
    this.terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.terrainMat.onBeforeCompile = sh => this._snowShader(sh);
    this.railMat = new THREE.MeshBasicMaterial({
      color: 0x2fd4f7, transparent: true, opacity: 0.75, depthWrite: false,
    });
    this.kickerMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.lipMat = new THREE.MeshBasicMaterial({
      color: 0x1ecbf2, transparent: true, opacity: 0.95, depthWrite: false,
    });
    // shared village materials (windows glow harder as the light goes)
    this.wallMat = new THREE.MeshLambertMaterial({ color: 0xefe6d4 });
    this.roofMat = new THREE.MeshLambertMaterial({ color: 0x7b4b31 });
    this.roofSnowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff });
    this.stoneMat = new THREE.MeshLambertMaterial({ color: 0x8a8378 });
    this.slateMat = new THREE.MeshLambertMaterial({ color: 0x4e5b66 });
    this.winMat = new THREE.MeshBasicMaterial({ color: 0xffcf7a });

    this._buildLights();
    this._buildSky();
    this._buildPeaks();
    this._buildTrees();
    this._buildMarkers();
    this._buildLift();
    this._buildSnowfall();
    this.applyZone(0);
  }

  // groomed corduroy on the piste + view-dependent sparkle everywhere
  _snowShader(sh) {
    Object.assign(sh.uniforms, this.terrainU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>',
        '#include <common>\nvarying vec3 vWPos;\nuniform float uPiste;\nuniform float uSparkle;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dCam = distance(cameraPosition, vWPos);
        float pisteM = 1.0 - smoothstep(uPiste - 1.5, uPiste + 1.0, abs(vWPos.x));
        float cord = sin(vWPos.x * 20.0) * 0.5 + 0.5;
        diffuseColor.rgb *= 1.0 - cord * 0.07 * pisteM * (1.0 - smoothstep(16.0, 55.0, dCam));`)
      .replace('#include <tonemapping_fragment>', `
        vec2 gp = vWPos.xz * 18.0;
        vec2 gc = floor(gp);
        float gh = fract(sin(dot(gc, vec2(127.1, 311.7))) * 43758.5453);
        vec3 gv = normalize(cameraPosition - vWPos);
        float tw = fract(gh * 91.0 + dot(gv, vec3(5.1, 3.7, 4.3)) * 3.0);
        float dotM = 1.0 - smoothstep(0.1, 0.42, length(fract(gp) - 0.5));
        float glint = step(0.93, gh) * smoothstep(0.7, 1.0, tw) * dotM * (1.0 - smoothstep(6.0, 45.0, dCam));
        gl_FragColor.rgb += vec3(2.2, 2.3, 2.6) * glint * uSparkle;
        #include <tonemapping_fragment>`);
  }

  // ---------- lighting ----------
  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe2ff, 0xf3efe6, 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffeacd, 2.45);
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget);
    this.sun.target = this.sunTarget;
    this.scene.add(this.sun);
    // a pool of light around the rider once the sun is gone
    this.headlamp = new THREE.PointLight(0xcfe8ff, 0, 46, 1.5);
    this.scene.add(this.headlamp);

    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
      transparent: true, opacity: 0.6, fog: false,
    }));
    spr.scale.setScalar(420);
    this.sunSprite = spr;
    this.scene.add(spr);
  }

  // ---------- sky dome ----------
  _buildSky() {
    const geo = new THREE.SphereGeometry(2400, 32, 20);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        sunDir: { value: this.sunDir },
        zen: { value: new THREE.Color() }, mid: { value: new THREE.Color() },
        hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
        stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 sunDir, zen, mid, hor, sunCol;
        uniform float stars, aurora, time;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.15, 1.0);
          vec3 col = mix(hor, mid, smoothstep(0.0, 0.2, h));
          col = mix(col, zen, smoothstep(0.15, 0.7, h));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunCol * (pow(s, 700.0) * 9.0 + pow(s, 48.0) * 0.4 + pow(s, 7.0) * 0.14);
          if (stars > 0.01) {
            vec2 uv = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
            vec2 id = floor(uv), f = fract(uv) - 0.5;
            float r = h21(id);
            vec2 jit = (vec2(h21(id + 1.3), h21(id + 7.1)) - 0.5) * 0.6;
            float star = step(0.9, r) * smoothstep(0.11, 0.0, length(f + jit));
            star *= 0.55 + 0.45 * sin(time * (2.0 + r * 5.0) + r * 40.0);
            col += vec3(0.85, 0.92, 1.0) * star * stars * 3.0 * smoothstep(0.03, 0.3, d.y);
          }
          if (aurora > 0.01) {
            float az = atan(d.x, -d.z);
            float band = 0.34 + sin(az * 3.0 + time * 0.12) * 0.08 + sin(az * 7.0 - time * 0.09) * 0.03;
            float curtain = smoothstep(0.2, 0.0, abs(d.y - band));
            float rays = 0.5 + 0.5 * sin(az * 54.0 + time * 0.7 + sin(az * 13.0) * 4.0);
            vec3 ac = mix(vec3(0.08, 1.0, 0.5), vec3(0.45, 0.25, 1.0), smoothstep(band - 0.06, band + 0.16, d.y));
            col += ac * curtain * (0.35 + 0.65 * rays) * aurora * 0.8;
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
  }

  // ---------- distant peaks (fog-free painted backdrop, tinted per zone) ----------
  _buildPeaks() {
    const g = new THREE.Group();
    this.peakMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const base = new THREE.Color(0x9db6dc), top = new THREE.Color(0xffffff), c = new THREE.Color();
    for (let i = 0; i < 15; i++) {
      const r = hash(i * 5.3), r2 = hash(i * 9.1);
      let px = -1050 + (i / 14) * 2100 + (r - 0.5) * 160;
      if (Math.abs(px) < 180) px += Math.sign(px || 1) * 220;
      const h = 380 + r2 * 340;
      const cone = new THREE.ConeGeometry(h * (0.75 + r * 0.4), h, 5 + Math.floor(r * 3));
      cone.rotateY(r * Math.PI);
      // vertex gradient: hazy base → white summit
      const pa = cone.attributes.position;
      const col = new Float32Array(pa.count * 3);
      for (let v = 0; v < pa.count; v++) {
        const t = clamp((pa.getY(v) / h) + 0.5, 0, 1);
        c.copy(base).lerp(top, Math.pow(t, 1.4));
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      }
      cone.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(cone, this.peakMat);
      m.position.set(px, h * 0.5 - 240, -(1150 + r2 * 250));
      g.add(m);
    }
    g.renderOrder = -9;
    this.peaks = g;
    this.scene.add(g);
  }

  // ---------- trees (one InstancedMesh) + their sun shadows (another) ----------
  _buildTrees() {
    const parts = [
      { geom: new THREE.CylinderGeometry(0.16, 0.26, 1.7, 6), matrix: m4(0, 0.85, 0), color: 0x6b4a33 },
      { geom: new THREE.ConeGeometry(1.95, 2.7, 8), matrix: m4(0, 2.4, 0), color: 0x2c6b4e },
      { geom: new THREE.ConeGeometry(1.45, 2.3, 8), matrix: m4(0, 3.7, 0, 1, 1, 1, 0.4), color: 0x35755a },
      { geom: new THREE.ConeGeometry(0.95, 1.9, 8), matrix: m4(0, 4.9, 0, 1, 1, 1, 0.8), color: 0x2c6b4e },
      { geom: new THREE.ConeGeometry(1.5, 1.1, 8), matrix: m4(0, 3.35, 0, 1, 1, 1, 0.2), color: 0xe9f2f7 },
      { geom: new THREE.ConeGeometry(1.05, 0.95, 8), matrix: m4(0, 4.55, 0, 1, 1, 1, 0.6), color: 0xf1f7fb },
      { geom: new THREE.ConeGeometry(0.6, 0.8, 8), matrix: m4(0, 5.6, 0), color: 0xf7fbfe },
    ];
    this.treeCap = 720;
    const t = instanced(this.scene, mergeParts(parts),
      new THREE.MeshLambertMaterial({ vertexColors: true }), this.treeCap);
    this.treeMesh = t.mesh; this.treeFree = t.free;

    // Shadow = one soft quad per tree, laid on the snow and stretched away from
    // the sun in the vertex shader. The instance matrix carries the tree's foot,
    // its scale and the local ground gradient instead of a real transform.
    const quad = new THREE.PlaneGeometry(2, 1);
    quad.translate(0, 0.5, 0);
    this.shadowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uDir: { value: new THREE.Vector2(0, -1) }, uLen: { value: 6 }, uAlpha: { value: 0.5 } },
      vertexShader: `
        uniform vec2 uDir; uniform float uLen;
        varying vec2 vUv; varying float vFade;
        void main(){
          vUv = vec2(position.x * 0.5 + 0.5, position.y);
          vec3 o = instanceMatrix[3].xyz;
          float s = instanceMatrix[0].x;
          vec2 g = instanceMatrix[1].xz;
          vec2 off = vec2(-uDir.y, uDir.x) * position.x * 1.7 * s + uDir * position.y * uLen * s;
          vec3 w = vec3(o.x + off.x, o.y + 0.1 + dot(off, g), o.z + off.y);
          vec4 mv = viewMatrix * vec4(w, 1.0);
          vFade = (1.0 - smoothstep(170.0, 320.0, -mv.z)) * step(0.001, s);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying vec2 vUv; varying float vFade;
        void main(){
          float a = (1.0 - smoothstep(0.12, 0.5, abs(vUv.x - 0.5)))
                  * (1.0 - smoothstep(0.3, 1.0, vUv.y)) * smoothstep(0.0, 0.05, vUv.y);
          gl_FragColor = vec4(0.16, 0.25, 0.5, a * uAlpha * vFade);
        }`,
    });
    this.shadowMesh = new THREE.InstancedMesh(quad, this.shadowMat, this.treeCap);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.renderOrder = -1;
    for (let i = 0; i < this.treeCap; i++) this.shadowMesh.setMatrixAt(i, ZERO);
    this.scene.add(this.shadowMesh);
  }

  // ---------- piste marker poles + village lanterns ----------
  _buildMarkers() {
    const pole = mergeParts([
      { geom: new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6), matrix: m4(0, 0.75, 0), color: 0xff6a1a },
      { geom: new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), matrix: m4(0, 1.62, 0), color: 0x14181f },
    ]);
    this.poles = instanced(this.scene, pole, new THREE.MeshLambertMaterial({ vertexColors: true }), 80);

    const lantern = mergeParts([
      { geom: new THREE.CylinderGeometry(0.04, 0.06, 2.6, 6), matrix: m4(0, 1.3, 0), color: 0x0b0b10 },
      { geom: new THREE.SphereGeometry(0.2, 10, 8), matrix: m4(0, 2.75, 0), color: 0xffb65c },
    ]);
    this.lanternMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.lanterns = instanced(this.scene, lantern, this.lanternMat, 72);
  }

  // ---------- chairlift ----------
  _buildLift() {
    const steel = 0x8794a6, dark = 0x3b4350;
    const pylon = mergeParts([
      { geom: new THREE.CylinderGeometry(0.26, 0.42, LIFT.h, 8), matrix: m4(0, LIFT.h / 2, 0), color: steel },
      { geom: new THREE.BoxGeometry(LIFT.arm * 2 + 0.8, 0.28, 0.32), matrix: m4(0, LIFT.h - 0.1, 0), color: dark },
      { geom: new THREE.BoxGeometry(0.5, 0.3, 1.5), matrix: m4(-LIFT.arm, LIFT.h - 0.3, 0), color: dark },
      { geom: new THREE.BoxGeometry(0.5, 0.3, 1.5), matrix: m4(LIFT.arm, LIFT.h - 0.3, 0), color: dark },
      { geom: new THREE.ConeGeometry(0.5, 0.45, 8), matrix: m4(0, LIFT.h + 0.25, 0), color: 0xf4f9ff },
    ]);
    this.pylonN = 9;
    this.pylons = new THREE.InstancedMesh(pylon, new THREE.MeshLambertMaterial({ vertexColors: true }), this.pylonN);
    this.pylons.frustumCulled = false;
    this.scene.add(this.pylons);

    const chair = mergeParts([
      { geom: new THREE.BoxGeometry(0.07, 2.3, 0.07), matrix: m4(0, -1.15, 0), color: dark },
      { geom: new THREE.BoxGeometry(1.7, 0.09, 0.55), matrix: m4(0, -2.3, 0), color: 0xc7402f },
      { geom: new THREE.BoxGeometry(1.7, 0.55, 0.07), matrix: m4(0, -2.0, 0.28), color: 0xc7402f },
      { geom: new THREE.BoxGeometry(1.7, 0.05, 0.05), matrix: m4(0, -1.75, -0.3), color: dark },
    ]);
    this.chairN = 44;
    this.chairs = new THREE.InstancedMesh(chair, new THREE.MeshLambertMaterial({ vertexColors: true }), this.chairN);
    this.chairs.frustumCulled = false;
    this.scene.add(this.chairs);

    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.pylonN - 1) * 2 * 2 * 3), 3));
    this.cables = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x4a5462 }));
    this.cables.frustumCulled = false;
    this.scene.add(this.cables);
  }

  _updateLift(pz) {
    const k0 = Math.max(0, Math.floor((-pz - 45) / LIFT.gap) - 1);
    if (k0 !== this.liftK0) {
      this.liftK0 = k0;
      const cp = this.cables.geometry.attributes.position;
      let n = 0;
      for (let j = 0; j < this.pylonN; j++) {
        const z = liftZ(k0 + j);
        _m.makeTranslation(LIFT.x, baseHeight(LIFT.x, z) - 0.3, z);
        this.pylons.setMatrixAt(j, _m);
        if (j === this.pylonN - 1) break;
        for (const side of [-1, 1]) {
          const x = LIFT.x + side * LIFT.arm;
          cp.setXYZ(n++, x, liftTop(k0 + j) - 0.2, z);
          cp.setXYZ(n++, x, liftTop(k0 + j + 1) - 0.2, liftZ(k0 + j + 1));
        }
      }
      this.pylons.instanceMatrix.needsUpdate = true;
      cp.needsUpdate = true;
    }
    // chairs ride up one cable and down the other
    const sp = 28, per = this.chairN / 2;
    let idx = 0;
    for (const side of [-1, 1]) {
      const off = (((this.time * 2.4 * -side) % sp) + sp) % sp;
      const first = Math.floor((pz + 70 - off) / sp) * sp + off;
      for (let j = 0; j < per; j++) {
        const z = first - j * sp;
        if (z > -45) this.chairs.setMatrixAt(idx++, ZERO);
        else {
          _m.makeTranslation(LIFT.x + side * LIFT.arm, liftCableY(z), z);
          this.chairs.setMatrixAt(idx++, _m);
        }
      }
    }
    this.chairs.instanceMatrix.needsUpdate = true;
  }

  // ---------- ambient snowfall around camera ----------
  _buildSnowfall() {
    const N = 360;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snowPts = new THREE.Points(g, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.14, transparent: true, opacity: 0.55,
      depthWrite: false, sizeAttenuation: true,
    }));
    this.snowPts.frustumCulled = false;
    this.scene.add(this.snowPts);
  }

  // ---------- zone light: sky, sun, fog, glow ----------
  applyZone(dist) {
    const z = zoneAt(dist), A = this.zc[z.ia], B = this.zc[z.ib], a = z.a, b = z.b, k = z.k;
    const mix = key => lerp(a[key], b[key], k);
    const u = this.sky.material.uniforms;
    u.zen.value.lerpColors(A.zen, B.zen, k);
    u.mid.value.lerpColors(A.mid, B.mid, k);
    u.hor.value.lerpColors(A.hor, B.hor, k);
    u.sunCol.value.lerpColors(A.sun, B.sun, k).multiplyScalar(mix('disc'));
    u.stars.value = mix('stars');
    u.aurora.value = mix('aurora');
    u.time.value = this.time;

    this.sunDir.lerpVectors(A.sunDir, B.sunDir, k).normalize();
    this.sun.color.lerpColors(A.sun, B.sun, k);
    this.sun.intensity = mix('sunI');
    this.hemi.color.lerpColors(A.hemiSky, B.hemiSky, k);
    this.hemi.groundColor.lerpColors(A.hemiGnd, B.hemiGnd, k);
    this.hemi.intensity = mix('hemiI');
    const fog = this.scene.fog;
    fog.color.lerpColors(A.fog, B.fog, k);
    fog.near = mix('fogNear'); fog.far = mix('fogFar');
    this.peakMat.color.lerpColors(A.peaks, B.peaks, k);

    const glow = mix('glow'), night = mix('night');
    this.env.exposure = mix('exposure');
    this.env.glow = glow;
    this.env.night = night;

    // emissive things are pushed past 1.0 so the bloom pass picks them up
    this.winMat.color.setRGB(1.0, 0.72, 0.36).multiplyScalar(0.8 + glow * 2.4);
    this.lanternMat.color.setScalar(0.6 + glow * 2.2);
    this.railMat.color.setRGB(0.05, 0.62, 1.0).multiplyScalar(1.2 + glow * 0.7);
    this.lipMat.color.setRGB(0.03, 0.6, 1.0).multiplyScalar(1.3 + glow * 0.45);
    this.sunSprite.material.color.copy(this.sun.color);
    this.sunSprite.material.opacity = 0.5 * mix('disc');
    this.headlamp.intensity = night * 60;
    this.snowPts.material.opacity = 0.2 + mix('snow') * 0.5;
    this.terrainU.uSparkle.value = 1 - night * 0.35;

    // tree shadows: away from the sun, longer as it drops
    const sx = this.sunDir.x, sy = this.sunDir.y, sz = this.sunDir.z;
    const flat = Math.hypot(sx, sz) || 1e-4;
    this.shadowMat.uniforms.uDir.value.set(-sx / flat, -sz / flat);
    this.shadowMat.uniforms.uLen.value = clamp(5.5 * flat / Math.max(sy, 0.05), 2, 22);
    this.shadowMat.uniforms.uAlpha.value = mix('shadow');
    return z;
  }

  // ---------- terrain chunks ----------
  _chunkGeom() {
    if (this.chunkPool.length) return this.chunkPool.pop();
    const segX = 100, segZ = 40;
    const geo = new THREE.PlaneGeometry(CFG.chunkW, CFG.chunkLen, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('color', new THREE.BufferAttribute(
      new Float32Array(geo.attributes.position.count * 3), 3));
    // rails: two strips (left/right piste edges), (segs+1)*2 verts each
    const railSegs = 50;
    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.BufferAttribute(
      new Float32Array((railSegs + 1) * 4 * 3), 3));
    const idx = [];
    for (const side of [0, 1]) {
      const off = side * (railSegs + 1) * 2;
      for (let i = 0; i < railSegs; i++) {
        const a = off + i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }
    railGeo.setIndex(idx);
    return { geo, railGeo, railSegs };
  }

  _fillChunk(rec, ci) {
    const { geo, railGeo, railSegs } = rec.gg;
    const centerZ = -(ci + 0.5) * CFG.chunkLen;
    const pa = geo.attributes.position, ca = geo.attributes.color;
    for (let i = 0; i < pa.count; i++) {
      const wx = pa.getX(i);
      const worldZ = centerZ + pa.getZ(i);
      pa.setY(i, baseHeight(wx, worldZ));
      // color: piste bright groomed / powder blue-white with dappled shade
      const a = Math.abs(wx);
      const p = 1 - smoothstep(CFG.pisteHalf - 2, CFG.pisteHalf + 6, a);
      const sparkle = hash(Math.floor(wx * 3.1) * 13.7 + Math.floor(worldZ * 3.1)) * 0.02;
      const dapple = (1 - p) * (Math.sin(wx * 0.33 + worldZ * 0.24) * 0.5 + Math.sin(wx * 0.57 - worldZ * 0.43 + 2.0) * 0.5) * 0.045;
      ca.setXYZ(i,
        0.855 + p * 0.125 + sparkle + dapple,
        0.895 + p * 0.09 + sparkle + dapple,
        0.965 + p * 0.035 + sparkle + dapple * 0.6);
    }
    pa.needsUpdate = true; ca.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    // glow rails along piste edges
    const rp = railGeo.attributes.position;
    const hw = 0.32;
    for (const [side, sx] of [[0, -1], [1, 1]]) {
      const off = side * (railSegs + 1) * 2;
      const x = sx * (CFG.pisteHalf + 0.15);
      for (let i = 0; i <= railSegs; i++) {
        const wz = -(ci * CFG.chunkLen) - (i / railSegs) * CFG.chunkLen;
        const y = baseHeight(x, wz) + 0.07;
        rp.setXYZ(off + i * 2, x - hw, y, wz);
        rp.setXYZ(off + i * 2 + 1, x + hw, y, wz);
      }
    }
    rp.needsUpdate = true;
    railGeo.computeBoundingSphere();
    rec.mesh.position.set(0, 0, centerZ);
    rec.mesh.geometry = geo;
    rec.rail.position.set(0, 0, 0);

    // what grows here depends on the zone this chunk belongs to
    const zn = zoneAt((ci + 0.5) * CFG.chunkLen);
    const density = lerp(zn.a.trees, zn.b.trees, zn.k);
    const danger = lerp(zn.a.danger, zn.b.danger, zn.k);
    const glow = lerp(zn.a.glow, zn.b.glow, zn.k);
    const chunkZ = -(ci * CFG.chunkLen);

    rec.trees = [];
    rec.treeSlots = [];
    const nTrees = Math.round(16 * density);
    for (let t = 0; t < nTrees; t++) {
      const r1 = hash(ci * 91.7 + t * 17.3), r2 = hash(ci * 57.1 + t * 29.9), r3 = hash(ci * 23.3 + t * 41.1);
      const sideSign = t % 2 === 0 ? -1 : 1;
      const ax = r3 < danger ? CFG.pisteHalf + 2.5 + r1 * 5   // danger tree near the piste
                             : CFG.pisteHalf + 9 + r1 * 95;
      const x = sideSign * ax;
      const z = chunkZ - r2 * CFG.chunkLen;
      if (Math.abs(x) > 150) continue;
      if (Math.abs(x - LIFT.x) < 3.5) continue;           // keep the lift line clear
      if (kickerAt(x, z) > 0.01) continue;
      if (this.treeFree.length === 0) break;
      const y = baseHeight(x, z);
      const s = 0.8 + hash(ci * 7.7 + t * 3.1) * 0.75;
      const slot = this.treeFree.pop();
      _e.set(0, r1 * 6.28, 0);
      _m.compose(_v.set(x, y - 0.15, z), _q.setFromEuler(_e), _s.set(s, s, s));
      this.treeMesh.setMatrixAt(slot, _m);
      // shadow instance: scale, ground gradient and foot position packed into the matrix
      const gx = (baseHeight(x + 1, z) - baseHeight(x - 1, z)) * 0.5;
      const gz = (baseHeight(x, z + 1) - baseHeight(x, z - 1)) * 0.5;
      _m.set(s, gx, 0, x,  0, 0, 0, y,  0, gz, 1, z,  0, 0, 0, 1);
      this.shadowMesh.setMatrixAt(slot, _m);
      rec.treeSlots.push(slot);
      if (Math.abs(x) < 70) rec.trees.push({ x, z, r: 0.85 * s, top: y + 5.5 * s, nm: false });
    }
    this.treeMesh.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;

    // marker poles down both piste edges; lanterns once the light fades
    rec.poleSlots = []; rec.lanternSlots = [];
    for (let i = 0; i < 4; i++) {
      const z = chunkZ - 12.5 - i * 25;
      for (const sx of [-1, 1]) {
        const lit = glow > 0.6;
        const pool = lit ? this.lanterns : this.poles;
        if (!pool.free.length) continue;
        const x = sx * (CFG.pisteHalf + (lit ? 1.6 : 0.9));
        const slot = pool.free.pop();
        _m.makeTranslation(x, baseHeight(x, z) - 0.1, z);
        pool.mesh.setMatrixAt(slot, _m);
        (lit ? rec.lanternSlots : rec.poleSlots).push(slot);
      }
    }
    this.poles.mesh.instanceMatrix.needsUpdate = true;
    this.lanterns.mesh.instanceMatrix.needsUpdate = true;
  }

  _makeChunk(ci) {
    const gg = this._chunkGeom();
    const rec = {
      gg,
      mesh: new THREE.Mesh(gg.geo, this.terrainMat),
      rail: new THREE.Mesh(gg.railGeo, this.railMat),
      trees: [], treeSlots: [], poleSlots: [], lanternSlots: [],
    };
    rec.mesh.frustumCulled = false;
    rec.rail.frustumCulled = false;
    this._fillChunk(rec, ci);
    this.scene.add(rec.mesh, rec.rail);
    this.chunks.set(ci, rec);
  }

  _dropChunk(ci) {
    const rec = this.chunks.get(ci);
    if (!rec) return;
    this.scene.remove(rec.mesh, rec.rail);
    for (const slot of rec.treeSlots) {
      this.treeMesh.setMatrixAt(slot, ZERO);
      this.shadowMesh.setMatrixAt(slot, ZERO);
      this.treeFree.push(slot);
    }
    for (const slot of rec.poleSlots) { this.poles.mesh.setMatrixAt(slot, ZERO); this.poles.free.push(slot); }
    for (const slot of rec.lanternSlots) { this.lanterns.mesh.setMatrixAt(slot, ZERO); this.lanterns.free.push(slot); }
    this.treeMesh.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.poles.mesh.instanceMatrix.needsUpdate = true;
    this.lanterns.mesh.instanceMatrix.needsUpdate = true;
    this.chunkPool.push(rec.gg);
    this.chunks.delete(ci);
  }

  nearTrees(x, z) {
    const ci = Math.floor(-z / CFG.chunkLen);
    const out = [];
    for (let j = ci - 1; j <= ci + 1; j++) {
      const rec = this.chunks.get(j);
      if (rec) out.push(...rec.trees);
    }
    return out;
  }

  // ---------- kicker meshes ----------
  _buildKickerMesh(k) {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(KICK.w, KICK.len, 14, 26);
    geo.rotateX(-Math.PI / 2);
    const pa = geo.attributes.position;
    const col = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const wx = k.x + pa.getX(i);
      const wz = k.z0 - (pa.getZ(i) + KICK.len / 2);
      pa.setX(i, wx);
      pa.setZ(i, wz);
      pa.setY(i, heightAt(wx, wz) + 0.04);
      const u = (k.z0 - wz) / KICK.len;
      const edge = smoothstep(0.75, 1, u) * 0.4;
      col[i * 3] = 0.93 - edge * 0.35; col[i * 3 + 1] = 0.96; col[i * 3 + 2] = 1.0;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.kickerMat);
    mesh.frustumCulled = false;
    g.add(mesh);
    // glowing lip bar
    const lipZ = k.z0 - KICK.len + 0.25;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(KICK.w - 0.8, 0.1, 0.3), this.lipMat);
    lip.position.set(k.x, heightAt(k.x, lipZ) + 0.12, lipZ);
    g.add(lip);
    // glowing side rails up the ramp
    for (const sx of [-1, 1]) {
      const x = k.x + sx * (KICK.w / 2 - 1.1);
      const segs = 12, hw = 0.14;
      const rp = new Float32Array((segs + 1) * 2 * 3);
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const wz = k.z0 - (i / segs) * KICK.len;
        const y = heightAt(x, wz) + 0.09;
        rp.set([x - hw, y, wz, x + hw, y, wz], i * 6);
        if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
      rg.setIndex(idx);
      g.add(new THREE.Mesh(rg, this.lipMat));
    }
    this.scene.add(g);
    return g;
  }

  // ---------- scenery: chalets, church ----------
  _chalet(rnd) {
    const g = new THREE.Group();
    const w = 5.5 + rnd() * 2.5, d = 4.5 + rnd() * 2, hgt = 2.6 + rnd() * 0.8;
    const big = Math.max(w, d);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), this.wallMat);
    body.position.y = hgt / 2;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(big * 0.78, 2.1, 4), this.roofMat);
    roof.position.y = hgt + 1.05;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / big * 1.05, 1, d / big * 1.05);
    g.add(roof);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(big * 0.8, 0.5, 4), this.roofSnowMat);
    snow.position.y = hgt + 2.0;
    snow.rotation.y = Math.PI / 4;
    snow.scale.copy(roof.scale);
    g.add(snow);
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), this.winMat);
      win.position.set(-w / 2 + 1.2 + i * (w - 2.4) / 2, hgt * 0.55, d / 2 + 0.02);
      g.add(win);
    }
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), this.stoneMat);
    chim.position.set(w * 0.25, hgt + 1.8, 0);
    g.add(chim);
    return { group: g, r: big * 0.72 };
  }

  _church() {
    const g = new THREE.Group();
    const nave = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 9), this.wallMat);
    nave.position.y = 2; g.add(nave);
    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.6, 4), this.roofMat);
    naveRoof.position.y = 5.2; naveRoof.rotation.y = Math.PI / 4; naveRoof.scale.z = 1.5;
    g.add(naveRoof);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8, 2.6), this.wallMat);
    tower.position.set(0, 4, 5.6); g.add(tower);
    const steeple = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.5, 8), this.slateMat);
    steeple.position.set(0, 10.2, 5.6); g.add(steeple);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.6), this.winMat);
    win.position.set(0, 4.6, 6.92); g.add(win);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), this.winMat);
    clock.position.set(0, 6.8, 6.92); g.add(clock);
    return { group: g, r: 6.5 };
  }

  _spawnScenery(z) {
    let seed = Math.floor(-z * 7.3);
    const rnd = () => hash(seed++ * 1.71);
    const isChurch = rnd() < 0.12;
    const built = isChurch ? this._church() : this._chalet(rnd);
    // buildings keep to the side without the lift
    const side = rnd() < 0.78 ? 1 : -1;
    const x = side > 0 ? 32 + rnd() * 26 : -(42 + rnd() * 20);
    const y = baseHeight(x, z);
    built.group.position.set(x, y - 0.3, z);
    built.group.rotation.y = (rnd() - 0.5) * 0.9 + (side > 0 ? Math.PI : 0);
    this.scene.add(built.group);
    this.scenery.push({ group: built.group, z, x, r: built.r, label: isChurch ? 'the village church' : 'a chalet' });
  }

  // buildings and lift towers close enough to hit
  sceneryCollidables(z) {
    const out = this.scenery.filter(s => Math.abs(s.z - z) < 30);
    const k = Math.round((-z - 45) / LIFT.gap);
    if (k >= 0) out.push({ x: LIFT.x, z: liftZ(k), r: 0.8, label: 'a lift tower' });
    return out;
  }

  // ---------- per-frame ----------
  update(dt, player, camera) {
    this.time += dt;
    const pz = player.z;

    // chunks
    const ci = Math.floor(-pz / CFG.chunkLen);
    const lo = Math.max(0, ci - CFG.chunksBehind), hi = ci + CFG.chunksAhead;
    for (const key of [...this.chunks.keys()]) {
      if (key < lo || key > hi) this._dropChunk(key);
    }
    for (let i = lo; i <= hi; i++) if (!this.chunks.has(i)) this._makeChunk(i);

    // kicker meshes
    const kiLo = Math.max(KICK.first, Math.round((-pz - 150) / KICK.spacing) - 1);
    for (let j = kiLo; j <= kiLo + 4; j++) {
      const k = kickerInfo(j);
      if (!k) continue;
      if (k.z0 < pz - 620) continue;
      if (!this.kickerMeshes.has(j)) this.kickerMeshes.set(j, this._buildKickerMesh(k));
    }
    for (const [j, g] of [...this.kickerMeshes]) {
      if (kickerInfo(j).z0 > pz + 80) {
        this.scene.remove(g);
        g.traverse(o => o.geometry?.dispose());
        this.kickerMeshes.delete(j);
      }
    }

    // scenery — sparse on the glacier, a proper street in the village
    while (this.sceneryCursor > pz - 560) {
      const zn = zoneAt(-this.sceneryCursor);
      const density = lerp(zn.a.village, zn.b.village, zn.k);
      this.sceneryCursor -= (70 + hash(Math.floor(-this.sceneryCursor)) * 90) / density;
      this._spawnScenery(this.sceneryCursor);
    }
    for (let i = this.scenery.length - 1; i >= 0; i--) {
      if (this.scenery[i].z > pz + 70) {
        const g = this.scenery[i].group;
        this.scene.remove(g);
        g.traverse(o => o.geometry?.dispose());
        this.scenery.splice(i, 1);
      }
    }

    this._updateLift(pz);
    this.applyZone(-pz);

    // rails pulse
    this.railMat.opacity = 0.5 + 0.2 * Math.sin(this.time * 2.2);
    this.lipMat.opacity = 0.65 + 0.3 * Math.sin(this.time * 3.6);

    // lights + sky follow
    this.sun.position.set(player.x + this.sunDir.x * 220, player.y + this.sunDir.y * 220, pz + this.sunDir.z * 220);
    this.sunTarget.position.set(player.x, player.y, pz);
    this.headlamp.position.set(player.x, player.y + 2.4, pz - 2.5);
    this.sunSprite.position.copy(camera.position).addScaledVector(this.sunDir, 1600);
    this.sky.position.copy(camera.position);
    this.peaks.position.set(camera.position.x * 0.92, player.y, pz);

    // snowfall drift + wrap around camera
    const sp = this.snowPts.geometry.attributes.position;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
      y -= dt * (1.6 + (i % 5) * 0.3);
      x += dt * Math.sin(this.time * 0.7 + i) * 0.5;
      if (y < cy - 20) y += 40; else if (y > cy + 20) y -= 40;
      if (x < cx - 35) x += 70; else if (x > cx + 35) x -= 70;
      if (z < cz - 45) z += 70; else if (z > cz + 25) z -= 70;
      sp.setXYZ(i, x, y, z);
    }
    sp.needsUpdate = true;
  }

  reset() {
    for (const key of [...this.chunks.keys()]) this._dropChunk(key);
    for (const [j, g] of [...this.kickerMeshes]) {
      this.scene.remove(g);
      this.kickerMeshes.delete(j);
    }
    for (const s of this.scenery) this.scene.remove(s.group);
    this.scenery.length = 0;
    this.sceneryCursor = -60;
  }
}
