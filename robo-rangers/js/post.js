// ─────────────────────────────────────────────────────────────
// post — HDR render pipeline: scene → depth fog and god rays →
// bloom → filmic tone map, grade, vignette, grain → FXAA.
// On the low tier (or without float targets) it renders straight
// to the screen with the renderer's own tone mapping.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GFX } from './gfx.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;\nvarying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

const PREFILTER = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh, uKnee;
vec3 s(vec2 o){ return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0)); }
void main(){
  vec3 c = (s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0))) * 0.25;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThresh + uKnee, 0.0, 2.0 * uKnee); soft = soft * soft / (4.0 * uKnee + 1e-4);
  gl_FragColor = vec4(c * max(soft, br - uThresh) / max(br, 1e-4), 1.0);
}`;
const DOWN = `
uniform sampler2D tSrc; uniform vec2 uTexel;
vec3 s(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main(){
  vec3 a = s(-2.0,-2.0), b = s(0.0,-2.0), c = s(2.0,-2.0), d = s(-2.0,0.0), e = s(0.0,0.0), f = s(2.0,0.0), g = s(-2.0,2.0), h = s(0.0,2.0), i = s(2.0,2.0);
  vec3 j = s(-1.0,-1.0), k = s(1.0,-1.0), l = s(-1.0,1.0), m = s(1.0,1.0);
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(o, 1.0);
}`;
const UP = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
vec3 s(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main(){
  vec3 o = s(0.0,0.0) * 4.0 + (s(-1.0,0.0) + s(1.0,0.0) + s(0.0,-1.0) + s(0.0,1.0)) * 2.0 + s(-1.0,-1.0) + s(1.0,-1.0) + s(-1.0,1.0) + s(1.0,1.0);
  gl_FragColor = vec4(o * (uGain / 16.0), 1.0);
}`;
const RAYMASK = `
uniform sampler2D tSrc, tDepth; uniform vec2 uSun; uniform float uAspect;
void main(){
  float d = texture2D(tDepth, vUv).x;
  vec3 c = texture2D(tSrc, vUv).rgb;
  vec2 q = (vUv - uSun) * vec2(uAspect, 1.0);
  float near = exp(-dot(q, q) * 5.0);
  float sky = step(0.99995, d);
  gl_FragColor = vec4(min(c, vec3(6.0)) * sky * near, 1.0);
}`;
const RAYBLUR = `
uniform sampler2D tSrc; uniform vec2 uSun; uniform float uLen;
void main(){
  vec2 dir = (uSun - vUv) * uLen;
  vec3 o = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 8; i++) { float t = float(i) / 8.0; float k = 1.0 - t * 0.7; o += texture2D(tSrc, vUv + dir * t).rgb * k; w += k; }
  gl_FragColor = vec4(o / w, 1.0);
}`;
const COMPOSITE = `
uniform sampler2D tScene, tBloom, tDepth, tRays;
uniform mat4 uInvProj, uInvView;
uniform vec3 uCam, uSunDir, uSunCol, uFogCol, uZenCol, uTint, uLift;
uniform vec4 uFog;          // density, height falloff, base height, max
uniform float uExposure, uBloom, uRays, uVignette, uGrain, uSat, uContrast, uCA, uHurt, uLowHp, uFlash, uUnder, uSpeed, uTime, uFrost, uNear, uFar;
uniform vec3 uHurtCol;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = I * c; c = RRTAndODTFit(c); return clamp(O * c, 0.0, 1.0);
}
vec3 toSrgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 scene(vec2 uv){
#ifdef USE_CA
  vec2 d = (uv - 0.5) * uCA * dot(uv - 0.5, uv - 0.5) * 4.0;
  return vec3(texture2D(tScene, uv + d).r, texture2D(tScene, uv).g, texture2D(tScene, uv - d).b);
#else
  return texture2D(tScene, uv).rgb;
#endif
}
void main(){
  vec2 uv = vUv;
  if (uUnder > 0.001) uv += vec2(sin(uv.y * 28.0 + uTime * 2.3), cos(uv.x * 24.0 + uTime * 1.9)) * 0.0035 * uUnder;
  vec3 col;
  if (uSpeed > 0.002) {
    vec2 dir = (uv - 0.5) * uSpeed * -0.09; col = vec3(0.0);
    float j = hash(uv * 311.0 + uTime) * 0.25;
    for (int i = 0; i < 5; i++) col += texture2D(tScene, uv + dir * (float(i) + j)).rgb;
    col *= 0.2;
  } else col = scene(uv);

  // ---- atmosphere: distance + height fog tinted towards the sun ----
  float depth = texture2D(tDepth, uv).x;
  vec4 vp = uInvProj * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0); vp /= vp.w;
  vec3 ray = normalize((uInvView * vec4(vp.xyz, 0.0)).xyz);
  float dist = length(vp.xyz);
  if (depth < 0.99995) {
    vec3 wp = uCam + ray * dist;
    float f = 1.0 - exp(-pow(dist * uFog.x, 1.35));
    float hf = exp(-max(wp.y - uFog.z, 0.0) * uFog.y);
    f = clamp(f * mix(0.3, 1.0, hf), 0.0, uFog.w);
    float sunK = pow(max(dot(ray, uSunDir), 0.0), 8.0);
    vec3 fc = mix(uFogCol, uZenCol, clamp(ray.y * 1.5, 0.0, 0.6)) + uSunCol * sunK * 0.18;
    col = mix(col, fc, f);
  }
  if (uUnder > 0.001) { float uf = 1.0 - exp(-dist * 0.06); col = mix(col, vec3(0.02, 0.16, 0.22), uf * uUnder); col *= mix(vec3(1.0), vec3(0.55, 0.9, 1.0), uUnder); }

#ifdef USE_RAYS
  col += texture2D(tRays, uv).rgb * uRays;
#endif
#ifdef USE_BLOOM
  vec3 bl = texture2D(tBloom, uv).rgb;
  col += bl * uBloom;
#endif
  col += uFlash * vec3(1.0, 0.98, 0.95);

  col *= uExposure;
  col = aces(col);
  // grade
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat * (1.0 - uLowHp * 0.75));
  col = (col - 0.5) * uContrast + 0.5;
  col = col * uTint + uLift * (1.0 - l);
  // vignette + screen-edge effects
  vec2 q = vUv - 0.5; float r2 = dot(q, q);
  col *= 1.0 - smoothstep(0.18, 0.85, r2) * uVignette;
  float edge = smoothstep(0.1, 0.55, r2);
  col = mix(col, uHurtCol, edge * uHurt);
  col = mix(col, vec3(0.75, 0.9, 1.0), edge * uFrost * (0.55 + 0.45 * hash(floor(vUv * 90.0))));
  col *= 1.0 - edge * uLowHp * (0.35 + 0.2 * sin(uTime * 5.5));
  col = toSrgb(clamp(col, 0.0, 1.0));
  col += (hash(vUv * 733.0 + fract(uTime) * 91.0) - 0.5) * uGrain;
  gl_FragColor = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}`;
const FXAA = `
uniform sampler2D tSrc; uniform vec2 uTexel;
void main(){
  vec4 m = texture2D(tSrc, vUv);
  float lNW = texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uTexel).a, lNE = texture2D(tSrc, vUv + vec2(1.0, -1.0) * uTexel).a;
  float lSW = texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uTexel).a, lSE = texture2D(tSrc, vUv + vec2(1.0, 1.0) * uTexel).a, lM = m.a;
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
  float rc = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rc, vec2(-8.0), vec2(8.0)) * uTexel;
  vec4 a = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)) + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)));
  vec4 b = a * 0.5 + 0.25 * (texture2D(tSrc, vUv + dir * -0.5) + texture2D(tSrc, vUv + dir * 0.5));
  gl_FragColor = vec4((b.a < lMin || b.a > lMax) ? a.rgb : b.rgb, 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.on = GFX.hdr;
    this.scale = GFX.tier.scale;
    this.p = {
      exposure: 1.05, bloom: 0.3, rays: 0.5, vignette: 0.36, grain: 0.022, sat: 1.16, contrast: 1.06, ca: 0.0022,
      hurt: 0, lowHp: 0, flash: 0, under: 0, speed: 0, frost: 0,
      tint: new THREE.Color(1, 1, 1), lift: new THREE.Color(0, 0, 0), hurtCol: new THREE.Color(0.75, 0.02, 0.04),
      fog: new THREE.Vector4(0.0011, 0.012, 6, 0.92), fogCol: new THREE.Color(0.6, 0.75, 0.95),
    };
    if (!this.on) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
      return;
    }
    renderer.toneMapping = THREE.NoToneMapping;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.tri = new THREE.Mesh(geo); this.tri.frustumCulled = false;
    this.fs = new THREE.Scene(); this.fs.add(this.tri);
    this.cam = new THREE.Camera();
    const T = GFX.tier;
    this.levels = T.bloom;
    this.mPre = pass(PREFILTER, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 1.35 }, uKnee: { value: 0.45 } });
    this.mDown = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mMask = pass(RAYMASK, { tSrc: { value: null }, tDepth: { value: null }, uSun: { value: new THREE.Vector2() }, uAspect: { value: 1 } });
    this.mRay = pass(RAYBLUR, { tSrc: { value: null }, uSun: { value: new THREE.Vector2() }, uLen: { value: 0.6 } });
    const p = this.p;
    this.mComp = pass(COMPOSITE, {
      tScene: { value: null }, tBloom: { value: null }, tDepth: { value: null }, tRays: { value: null },
      uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uSunDir: GFX.u.sunDir, uSunCol: GFX.u.sunCol, uFogCol: { value: p.fogCol }, uZenCol: GFX.u.zenCol,
      uTint: { value: p.tint }, uLift: { value: p.lift }, uFog: { value: p.fog }, uHurtCol: { value: p.hurtCol },
      uExposure: { value: 1 }, uBloom: { value: 0.5 }, uRays: { value: 0 }, uVignette: { value: 0.4 }, uGrain: { value: 0.03 }, uSat: { value: 1 }, uContrast: { value: 1 },
      uCA: { value: 0.012 }, uHurt: { value: 0 }, uLowHp: { value: 0 }, uFlash: { value: 0 }, uUnder: { value: 0 }, uSpeed: { value: 0 }, uTime: GFX.u.time, uFrost: { value: 0 },
      uNear: { value: 0.3 }, uFar: { value: 1000 },
    }, { defines: { ...(T.bloom ? { USE_BLOOM: 1 } : {}), ...(T.rays ? { USE_RAYS: 1 } : {}), ...(T.fxaa ? { USE_CA: 1 } : {}) } });
    this.mFxaa = pass(FXAA, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.sunNdc = new THREE.Vector3();
    this.w = this.h = 0;
  }

  _rt(w, h, hdr, depth) {
    const rt = new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: !!depth, stencilBuffer: false, generateMipmaps: false,
    });
    if (depth) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter; }
    return rt;
  }

  /** w,h = canvas drawing buffer size in pixels */
  setSize(w, h) {
    this.cw = w; this.ch = h;
    if (!this.on) return;
    const sw = Math.round(w * this.scale), sh = Math.round(h * this.scale);
    if (sw === this.w && sh === this.h) return;
    this.w = sw; this.h = sh;
    this.dispose();
    this.rtScene = this._rt(sw, sh, true, true);
    this.mips = [];
    let mw = sw >> 1, mh = sh >> 1;
    for (let i = 0; i < this.levels; i++) { this.mips.push(this._rt(mw, mh, true)); mw >>= 1; mh >>= 1; if (mw < 4 || mh < 4) break; }
    if (GFX.tier.rays) { this.rayA = this._rt(sw >> 2, sh >> 2, true); this.rayB = this._rt(sw >> 2, sh >> 2, true); }
    if (GFX.tier.fxaa) this.rtLdr = this._rt(w, h, false);
  }
  setScale(s) { if (Math.abs(s - this.scale) < 0.01) return; this.scale = s; this.w = 0; this.setSize(this.cw, this.ch); }
  dispose() {
    for (const rt of [this.rtScene, this.rayA, this.rayB, this.rtLdr, ...(this.mips || [])]) if (rt) { if (rt.depthTexture) rt.depthTexture.dispose(); rt.dispose(); }
    this.rtScene = this.rayA = this.rayB = this.rtLdr = null; this.mips = [];
  }

  _blit(mat, target) {
    this.tri.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.fs, this.cam);
  }

  /** vm: optional { scene, camera } first-person overlay drawn over the world */
  render(scene, camera, vm) {
    const r = this.r;
    if (!this.on) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      if (vm) { r.autoClear = false; r.clearDepth(); r.render(vm.scene, vm.camera); r.autoClear = true; }
      return;
    }
    const p = this.p, gl = r.getContext();
    r.setRenderTarget(this.rtScene);
    r.render(scene, camera);
    if (vm) {
      r.autoClear = false; gl.depthRange(0, 0.02);
      r.render(vm.scene, vm.camera);
      gl.depthRange(0, 1); r.autoClear = true;
    }
    const auto = r.autoClear; r.autoClear = false;

    // bloom
    if (this.mips.length) {
      const m = this.mips;
      this.mPre.uniforms.tSrc.value = this.rtScene.texture; this.mPre.uniforms.uTexel.value.set(1 / this.w, 1 / this.h);
      this._blit(this.mPre, m[0]);
      for (let i = 1; i < m.length; i++) {
        this.mDown.uniforms.tSrc.value = m[i - 1].texture; this.mDown.uniforms.uTexel.value.set(1 / m[i - 1].width, 1 / m[i - 1].height);
        this._blit(this.mDown, m[i]);
      }
      for (let i = m.length - 2; i >= 0; i--) {
        this.mUp.uniforms.tSrc.value = m[i + 1].texture; this.mUp.uniforms.uTexel.value.set(1 / m[i + 1].width, 1 / m[i + 1].height);
        this.mUp.uniforms.uGain.value = 1;
        this._blit(this.mUp, m[i]);
      }
    }
    // god rays
    let rays = 0;
    if (this.rayA) {
      const s = this.sunNdc.copy(GFX.u.sunDir.value).multiplyScalar(500).add(camera.position).project(camera);
      const facing = s.z < 1 && Math.abs(s.x) < 1.6 && Math.abs(s.y) < 1.6;
      if (facing && p.rays > 0.01) {
        const su = (s.x + 1) / 2, sv = (s.y + 1) / 2;
        rays = p.rays * (1 - Math.min(1, Math.max(Math.abs(s.x), Math.abs(s.y)) / 1.6) ** 2);
        this.mMask.uniforms.tSrc.value = this.rtScene.texture; this.mMask.uniforms.tDepth.value = this.rtScene.depthTexture;
        this.mMask.uniforms.uSun.value.set(su, sv); this.mMask.uniforms.uAspect.value = this.w / this.h;
        this._blit(this.mMask, this.rayA);
        this.mRay.uniforms.uSun.value.set(su, sv);
        this.mRay.uniforms.tSrc.value = this.rayA.texture; this.mRay.uniforms.uLen.value = 0.35; this._blit(this.mRay, this.rayB);
        this.mRay.uniforms.tSrc.value = this.rayB.texture; this.mRay.uniforms.uLen.value = 0.75; this._blit(this.mRay, this.rayA);
      }
    }
    // composite
    const u = this.mComp.uniforms;
    u.tScene.value = this.rtScene.texture; u.tDepth.value = this.rtScene.depthTexture;
    u.tBloom.value = this.mips.length ? this.mips[0].texture : null; u.tRays.value = this.rayA ? this.rayA.texture : null;
    u.uInvProj.value.copy(camera.projectionMatrixInverse); u.uInvView.value.copy(camera.matrixWorld); u.uCam.value.copy(camera.position);
    u.uExposure.value = p.exposure; u.uBloom.value = p.bloom; u.uRays.value = rays; u.uVignette.value = p.vignette; u.uGrain.value = p.grain;
    u.uSat.value = p.sat; u.uContrast.value = p.contrast; u.uCA.value = p.ca; u.uHurt.value = p.hurt; u.uLowHp.value = p.lowHp; u.uFlash.value = p.flash + GFX.u.flash.value * 0.25;
    u.uUnder.value = p.under; u.uSpeed.value = p.speed; u.uFrost.value = p.frost;
    if (this.rtLdr) {
      this._blit(this.mComp, this.rtLdr);
      this.mFxaa.uniforms.tSrc.value = this.rtLdr.texture; this.mFxaa.uniforms.uTexel.value.set(1 / this.rtLdr.width, 1 / this.rtLdr.height);
      this._blit(this.mFxaa, null);
    } else this._blit(this.mComp, null);
    r.autoClear = auto;
  }
}
