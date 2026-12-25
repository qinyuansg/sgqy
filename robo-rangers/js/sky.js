// ─────────────────────────────────────────────────────────────
// sky — atmosphere, sun and moon, shader clouds, stars, the view
// from space, the day cycle, sun shadows and the environment map
// that lights every PBR surface.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GFX } from './gfx.js';
import { clamp, lerp, smooth } from './util.js';

// soften the hard edge where the sun shadow map ends
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  'return shadow;\n\t}\n\tvec2 cubeToUV',
  'vec2 sE = abs( shadowCoord.xy - 0.5 ); shadow = mix( shadow, 1.0, smoothstep( 0.38, 0.5, max( sE.x, sE.y ) ) );\n\t\treturn shadow;\n\t}\n\tvec2 cubeToUV');

const SKY_FS = `
precision highp float;
varying vec3 vDir;
uniform vec3 uZen, uHor, uGround, uSunPos, uSunCol, uMoonPos, uCloudLit, uCloudDark, uEarthDir, uLightDir;
uniform float uSunDisk, uMoon, uStars, uCover, uCloudT, uSpace, uFlash, uMie;
uniform sampler2D uNoise;
float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cloudN(vec2 p){
  float n = texture2D(uNoise, p + vec2(uCloudT, uCloudT * 0.35)).r * 0.62;
  n += texture2D(uNoise, p * 2.7 - vec2(uCloudT * 1.7, 0.0)).g * 0.26;
#if CLOUD_OCT > 2
  n += texture2D(uNoise, p * 7.3 + vec2(0.0, uCloudT * 2.9)).r * 0.12;
#else
  n += 0.06;
#endif
  return n;
}
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(uHor, uZen, pow(up, 0.42));
  col = mix(col, uGround, smoothstep(0.0, -0.22, d.y));
  float mu = dot(d, uSunPos);
  // forward scattering glow around the sun
  float g = 0.78; float mie = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  col += uSunCol * mie * uMie * 0.018;
  col += uSunCol * pow(max(mu, 0.0), 5.0) * 0.06 * uMie;
  // stars and the moon
  if (uStars > 0.003) {
    vec3 gcell = floor(d * 170.0);
    float h = hash(gcell);
    float st = step(0.9972, h) * smoothstep(-0.05, 0.25, d.y + uSpace);
    float tw = 0.7 + 0.3 * sin(h * 90.0 + uCloudT * 900.0);
    col += st * uStars * tw * (1.2 + 3.0 * hash(gcell + 7.0)) * mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.85, 0.7), hash(gcell + 3.0));
    float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.5, -0.8))) * 3.2, 2.0));
    col += band * uStars * vec3(0.05, 0.06, 0.1) * (0.5 + texture2D(uNoise, d.xz * 0.8).r) * (0.3 + uSpace);
  }
  float mm = dot(d, uMoonPos);
  if (uMoon > 0.003 && mm > 0.9992) {
    float md = smoothstep(0.9992, 0.9995, mm);
    float crater = texture2D(uNoise, d.xy * 22.0).r;
    col = mix(col, vec3(1.25, 1.2, 1.05) * (0.75 + crater * 0.5) * 2.2, md * uMoon);
  }
  col += vec3(0.5, 0.6, 0.9) * pow(max(mm, 0.0), 220.0) * 0.5 * uMoon;

  // the Earth, seen from the Moon
  if (uSpace > 0.01) {
    float R = 0.2; float ce = dot(d, uEarthDir);
    if (ce > cos(R)) {
      vec3 ex = normalize(cross(uEarthDir, vec3(0.0, 1.0, 0.0))), ey = cross(ex, uEarthDir);
      vec2 q = vec2(dot(d, ex), dot(d, ey)) / sin(R); float z = sqrt(max(1.0 - dot(q, q), 0.0));
      vec3 n = normalize(ex * q.x + ey * q.y - uEarthDir * z);
      float nl = max(dot(n, uSunPos), 0.0);
      vec2 suv = q * 0.5 + vec2(uCloudT * 0.6, 0.0);
      float land = smoothstep(0.5, 0.56, texture2D(uNoise, suv * 0.7).r);
      vec3 surf = mix(vec3(0.02, 0.13, 0.42), mix(vec3(0.1, 0.32, 0.1), vec3(0.45, 0.36, 0.2), texture2D(uNoise, suv * 2.0).g), land);
      float cl = smoothstep(0.52, 0.7, texture2D(uNoise, suv * 1.6 + 0.3).g); surf = mix(surf, vec3(0.95), cl);
      vec3 e = surf * (nl * 2.4 + 0.015) + vec3(0.25, 0.55, 1.0) * pow(1.0 - z, 2.5) * (nl + 0.08) * 2.5;
      col = mix(col, e, uSpace * smoothstep(cos(R), cos(R * 0.985), ce));
    }
    col += vec3(0.2, 0.45, 1.0) * pow(max(ce, 0.0), 60.0) * 0.12 * uSpace;
  }

  // sun disc (kept out of the environment capture)
  col += uSunCol * smoothstep(0.99975, 0.99992, mu) * 26.0 * uSunDisk;

  // clouds: one projected layer, shaded by marching a step towards the light
  if (d.y > 0.004 && uCover > 0.01) {
    vec2 uv = d.xz / (d.y + 0.11) * 0.05;
    float th = mix(0.74, 0.34, uCover);
    float n = cloudN(uv);
    float dens = smoothstep(th, th + 0.2, n);
    if (dens > 0.001) {
      vec2 sd = normalize(uLightDir.xz + vec2(1e-4)) * 0.012 * (1.2 - uLightDir.y);
      float n2 = cloudN(uv + sd);
      float shade = smoothstep(th - 0.04, th + 0.26, n2);
      vec3 cc = mix(uCloudLit, uCloudDark, clamp(shade * 0.85 + dens * 0.25, 0.0, 1.0));
      cc += uSunCol * pow(max(mu, 0.0), 10.0) * (1.0 - dens) * 0.35;          // silver lining
      cc += vec3(0.9, 0.95, 1.0) * uFlash * (0.6 + n) * 2.5;                   // lightning inside the cloud
      float fade = smoothstep(0.004, 0.16, d.y);
      col = mix(col, mix(uHor, cc, fade), dens * (0.25 + 0.75 * fade));
    }
  }
  col += uFlash * vec3(0.25, 0.28, 0.35);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const K = (t, zen, hor, sun, sunI, el, o = {}) => ({ t, zen, hor, sun, sunI, el, stars: 0, moon: false, amb: 1, ...o });
// colours are linear RGB radiance. "moon" frames light the world from the moon instead.
const KEYS = [
  K(0.00, [0.07, 0.24, 0.84], [0.42, 0.66, 1.0], [1.0, 0.92, 0.78], 3.4, 38),
  K(0.30, [0.055, 0.21, 0.86], [0.38, 0.64, 1.02], [1.0, 0.98, 0.93], 3.8, 66),
  K(0.54, [0.14, 0.30, 0.80], [0.82, 0.72, 0.62], [1.0, 0.86, 0.62], 3.3, 30),
  K(0.66, [0.13, 0.15, 0.46], [1.05, 0.48, 0.20], [1.0, 0.50, 0.20], 2.5, 8),
  K(0.705, [0.05, 0.06, 0.2], [0.42, 0.2, 0.2], [1.0, 0.4, 0.2], 0.5, 1.5, { stars: 0.3 }),
  K(0.72, [0.02, 0.03, 0.10], [0.07, 0.08, 0.17], [0.55, 0.68, 1.0], 0.35, 30, { stars: 0.8, moon: true }),
  K(0.78, [0.012, 0.022, 0.075], [0.04, 0.06, 0.15], [0.55, 0.68, 1.0], 1.0, 46, { stars: 1, moon: true }),
  K(0.93, [0.014, 0.025, 0.08], [0.05, 0.07, 0.16], [0.55, 0.68, 1.0], 1.0, 34, { stars: 0.9, moon: true }),
  K(0.965, [0.06, 0.09, 0.26], [0.5, 0.3, 0.3], [1.0, 0.6, 0.4], 0.5, 4, { stars: 0.3 }),
  K(1.00, [0.07, 0.24, 0.84], [0.42, 0.66, 1.0], [1.0, 0.92, 0.78], 3.4, 38),
];
const _c = new THREE.Color(), _v = new THREE.Vector3();
const mixA = (a, b, k, out) => out.setRGB(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.time = 0.06; this.dayLength = 600;
    // weather inputs (set by the weather system)
    this.cover = 0.35; this.storm = 0; this.space = 0; this.haze = 0; this.cloudSpeed = 1;
    this.tint = new THREE.Color(1, 1, 1);              // extra fog/sky tint (sandstorm, ash, toxic haze)
    this.tintK = 0;
    this.night = 0; this.sunDir = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
    this.cloudT = 0; this.envT = 0; this.envKey = '';
    this.fogCol = new THREE.Color(0.6, 0.75, 0.95);

    const u = this.u = {
      uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGround: { value: new THREE.Color(0.12, 0.13, 0.12) },
      uSunPos: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uMoonPos: { value: new THREE.Vector3(0, 1, 0) },
      uLightDir: { value: new THREE.Vector3(0, 1, 0) }, uEarthDir: { value: new THREE.Vector3(0.35, 0.55, -0.75).normalize() },
      uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
      uSunDisk: { value: 1 }, uMoon: { value: 0 }, uStars: { value: 0 }, uCover: { value: 0.35 }, uCloudT: { value: 0 }, uSpace: { value: 0 }, uFlash: GFX.u.flash, uMie: { value: 1 },
      uNoise: GFX.u.noise,
    };
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
      defines: { CLOUD_OCT: GFX.tier.clouds },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: SKY_FS,
    });
    const geo = new THREE.SphereGeometry(1, 32, 16);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    scene.add(this.mesh);

    // lights
    this.hemi = new THREE.HemisphereLight(0xcfe9ff, 0x6b7a55, 0.35);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 3);
    const sh = GFX.tier.shadow;
    this.sun.castShadow = sh > 0;
    this.shadowSpan = 74;
    const sc = this.sun.shadow.camera;
    sc.left = -this.shadowSpan; sc.right = this.shadowSpan; sc.top = this.shadowSpan; sc.bottom = -this.shadowSpan; sc.near = 1; sc.far = 520;
    this.sun.shadow.mapSize.set(sh || 512, sh || 512);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = sh >= 2048 ? 0.25 : 0.5;
    scene.add(this.hemi, this.sun, this.sun.target);
    if (!GFX.hdr) scene.fog = new THREE.Fog(0xbfe4ff, GFX.tier.far * 0.2, GFX.tier.far * 0.95);

    // environment map
    if (GFX.tier.env && GFX.hdr) {
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.envScene = new THREE.Scene();
      const m = new THREE.Mesh(geo, this.mat); m.scale.setScalar(50); m.frustumCulled = false;
      this.envScene.add(m);
    }
    this._apply(0);
    this.refreshEnv(true);
  }

  refreshEnv(force) {
    if (!this.pmrem) return;
    const key = `${Math.round(this.time * 90)}|${Math.round(this.cover * 8)}|${Math.round(this.storm * 6)}|${Math.round(this.space * 4)}|${Math.round(this.tintK * 5)}`;
    if (!force && key === this.envKey) return;
    this.envKey = key;
    const r = this.renderer, rt = r.getRenderTarget(), disk = this.u.uSunDisk.value, fl = GFX.u.flash.value;
    this.u.uSunDisk.value = 0; GFX.u.flash.value = 0;
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    const env = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    r.toneMapping = tm;
    this.u.uSunDisk.value = disk; GFX.u.flash.value = fl;
    r.setRenderTarget(rt);
    if (this.env) this.env.dispose();
    this.env = env;
    this.scene.environment = env.texture;
  }

  _apply() {
    const t = this.time, u = this.u;
    let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = smooth(a.t, b.t, t);
    const zen = u.uZen.value, hor = u.uHor.value, sunCol = u.uSunCol.value;
    mixA(a.zen, b.zen, k, zen); mixA(a.hor, b.hor, k, hor); mixA(a.sun, b.sun, k, sunCol);
    let sunI = lerp(a.sunI, b.sunI, k);
    const stars = lerp(a.stars, b.stars, k);
    const moonLit = a.moon;
    const el = lerp(a.el, b.el, moonLit === b.moon ? k : (moonLit ? 0 : k)) * Math.PI / 180;
    const az = 0.9 + t * 2.2 + (moonLit ? 2.4 : 0);
    this.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    this.night = clamp(stars, 0, 1);
    this.moonLit = moonLit;

    // weather: overcast greys the sky and dims the sun
    const ov = clamp(this.cover * 1.25 - 0.45, 0, 1) * 0.75 + this.storm * 0.25, st = this.storm;
    const lum = (zen.r + zen.g + zen.b + hor.r + hor.g + hor.b) / 6;
    _c.setRGB(lum * 0.9, lum * 0.95, lum * 1.05).multiplyScalar(lerp(1.0, 0.42, st));
    zen.lerp(_c, ov * 0.85); hor.lerp(_c, ov * 0.8);
    sunI *= lerp(1, 0.16, clamp(ov * 0.75 + st * 0.45, 0, 1));
    if (this.tintK > 0) { hor.lerp(_c.copy(this.tint).multiplyScalar(lum * 2.2 + 0.05), this.tintK * 0.8); zen.lerp(_c, this.tintK * 0.55); }
    // space: black sky, hard sunlight
    if (this.space > 0) {
      zen.multiplyScalar(1 - this.space); hor.multiplyScalar(1 - this.space);
      sunCol.lerp(_c.setRGB(1, 0.98, 0.95), this.space); sunI = lerp(sunI, 4.2, this.space);
      this.sunDir.lerp(_v.set(-0.5, 0.42, 0.55).normalize(), this.space).normalize();
    }
    u.uStars.value = Math.max(stars * (1 - ov), this.space);
    u.uSpace.value = this.space;
    u.uCover.value = this.cover * (1 - this.space);
    u.uMie.value = (1 - ov * 0.8) * (moonLit ? 0.25 : 1);
    u.uLightDir.value.copy(this.sunDir);
    if (moonLit && this.space < 0.5) { u.uMoonPos.value.copy(this.sunDir); u.uSunPos.value.set(-this.sunDir.x, -0.3, -this.sunDir.z).normalize(); u.uMoon.value = 1 - ov; }
    else { u.uSunPos.value.copy(this.sunDir); u.uMoon.value = 0; u.uMoonPos.value.set(0, -1, 0); }
    u.uSunDisk.value = (1 - ov) * (moonLit && this.space < 0.5 ? 0 : 1);
    // cloud colours
    const day = 1 - this.night;
    u.uCloudLit.value.copy(sunCol).multiplyScalar(sunI * 0.3 + 0.03).lerp(hor, 0.35).multiplyScalar(lerp(1, 0.55, st));
    u.uCloudDark.value.copy(zen).lerp(hor, 0.5).multiplyScalar(lerp(0.75, 0.22, st) * (0.35 + 0.65 * day) + 0.012);
    u.uGround.value.copy(hor).multiplyScalar(0.28);

    // lights
    this.sun.color.copy(sunCol); this.sun.intensity = sunI;
    this.hemi.color.copy(hor).lerp(zen, 0.4); this.hemi.groundColor.copy(hor).multiplyScalar(0.35);
    const amb = Math.max(hor.r, hor.g, hor.b);
    this.hemi.intensity = GFX.tier.env && GFX.hdr ? 0.25 + this.night * 0.9 + st * 0.3 : 1.15 + this.night * 1.6;
    if (amb > 0) this.hemi.color.multiplyScalar(1 / Math.max(amb, 0.25));
    this.hemi.color.r = Math.min(this.hemi.color.r, 1.5); this.hemi.color.g = Math.min(this.hemi.color.g, 1.5); this.hemi.color.b = Math.min(this.hemi.color.b, 1.5);

    // shared uniforms
    GFX.u.sunDir.value.copy(this.sunDir);
    GFX.u.sunCol.value.copy(sunCol).multiplyScalar(sunI);
    GFX.u.skyCol.value.copy(hor); GFX.u.zenCol.value.copy(zen);
    this.fogCol.copy(hor);
    if (this.scene.fog) this.scene.fog.color.copy(hor);
  }

  update(dt, cam, focus) {
    this.time = (this.time + dt / this.dayLength) % 1;
    this.cloudT += dt * 0.0016 * this.cloudSpeed;
    this.u.uCloudT.value = this.cloudT;
    this._apply();
    this.mesh.position.copy(cam.position);
    this.mesh.scale.setScalar(cam.far * 0.92);
    // sun shadow follows the action, snapped to texels so it does not swim
    const texel = (this.shadowSpan * 2) / this.sun.shadow.mapSize.x * 2;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 240);
    this.envT -= dt;
    if (this.envT <= 0) { this.envT = GFX.name === 'med' ? 9 : 4; this.refreshEnv(false); }
  }
}
