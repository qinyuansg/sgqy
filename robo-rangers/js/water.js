// ─────────────────────────────────────────────────────────────
// water — the ocean: Gerstner swell, fresnel sky reflection, sun
// glitter, depth colour, shoreline foam and storm whitecaps.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GFX } from './gfx.js';
import { EARTH } from './terrain.js';

// direction x, z · wavelength · steepness
const WAVES = [[0.86, 0.5, 46, 0.2], [-0.35, 0.94, 27, 0.17], [0.6, -0.8, 15, 0.14], [-0.92, -0.38, 8.5, 0.11]];
const WAVE_GLSL = WAVES.map((w, i) => {
  const k = (2 * Math.PI) / w[2], c = Math.sqrt(9.8 / k);
  return `{ vec2 d = vec2(${w[0].toFixed(3)}, ${w[1].toFixed(3)}); float k = ${k.toFixed(4)}; float a = ${(w[3] / k).toFixed(4)} * amp; float f = k * (dot(d, p) - ${c.toFixed(3)} * uTime) + ${(i * 1.7).toFixed(2)};
      disp += vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f)); nrm += vec3(-d.x * k * a * cos(f), 0.0, -d.y * k * a * cos(f)); }`;
}).join('\n');

const VS = `
uniform float uTime, uWave; uniform sampler2D uH; uniform vec4 uField;
varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vDepthV;
float ground(vec2 p){ vec2 uv = (p - uField.xy) / uField.z; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -30.0; return texture2D(uH, uv).r; }
void main(){
  vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
  vec2 p = wp.xz;
  vec3 disp = vec3(0.0), nrm = vec3(0.0, 1.0, 0.0);
#ifndef W_LOW
  float depth = -ground(p);
  float far = 1.0 - smoothstep(260.0, 520.0, distance(p, cameraPosition.xz));
  float amp = uWave * smoothstep(0.3, 7.0, depth) * far;
  ${WAVE_GLSL}
  vDepthV = depth;
#else
  vDepthV = 10.0;
#endif
  wp += disp;
  vCrest = disp.y;
  vW = wp; vN = normalize(nrm);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FS = `
precision highp float;
uniform float uTime, uWave, uRain, uMurk;
uniform sampler2D uH, uDetail, uNoise; uniform vec4 uField;
uniform vec3 uSunDir, uSunCol, uSky, uZen, uShallow, uDeep, uFogCol; uniform vec2 uFogNF;
varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vDepthV;
float ground(vec2 p){ vec2 uv = (p - uField.xy) / uField.z; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -30.0; return texture2D(uH, uv).r; }
void main(){
  float h = ground(vW.xz);
  float depth = max(-h, 0.0) + max(vCrest, -0.4) * 0.4;
  vec3 V = normalize(cameraPosition - vW);
  float dist = distance(cameraPosition, vW);
  // surface normal: swell + two layers of fine ripples
  vec2 r1 = texture2D(uDetail, vW.xz * 0.045 + vec2(uTime * 0.021, uTime * 0.012)).rg - 0.5;
  vec2 r2 = texture2D(uDetail, vW.xz * 0.16 - vec2(uTime * 0.035, -uTime * 0.05)).rg - 0.5;
  vec2 r3 = texture2D(uDetail, vW.xz * 0.6 + vec2(-uTime * 0.11, uTime * 0.09)).rg - 0.5;
  float nearK = 1.0 - smoothstep(60.0, 320.0, dist);
  vec2 rip = (r1 * 1.3 + r2 * 0.9 * (0.3 + 0.7 * nearK) + r3 * uRain * 2.2 * nearK) * (0.5 + uWave * 0.45);
  vec3 N = normalize(vN + vec3(rip.x, 0.0, rip.y));
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  // body colour by depth, lit by the sky
  float lum = dot(uSky, vec3(0.33)) * 1.6 + 0.02;
  float dk = 1.0 - exp(-depth * 0.32);
  vec3 body = mix(uShallow, uDeep, dk) * lum;
  body = mix(body, vec3(0.1, 0.085, 0.03) * lum, uMurk * 0.75);
  float sss = pow(max(dot(V, -uSunDir) * 0.5 + 0.5, 0.0), 3.0) * max(vCrest, 0.0) * 0.35;
  body += vec3(0.05, 0.35, 0.3) * sss * uSunCol * 0.25;
  // reflection: the same gradient the sky draws, plus the sun
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 refl = mix(uSky, uZen, pow(R.y, 0.42));
  float sd = max(dot(R, uSunDir), 0.0);
  vec3 spec = uSunCol * (pow(sd, 900.0) * 14.0 + pow(sd, 90.0) * 0.5 + pow(sd, 12.0) * 0.03);
  vec3 col = mix(body, refl, fres * (1.0 - uMurk * 0.5)) + spec * (1.0 - uMurk * 0.6);
  // foam: shoreline lace and storm whitecaps
  float fn = texture2D(uNoise, vW.xz * 0.08 + vec2(uTime * 0.012, 0.0)).r, fn2 = texture2D(uNoise, vW.xz * 0.31 - vec2(0.0, uTime * 0.02)).b;
  float sh = depth + sin(uTime * 1.1 + vW.x * 0.13 + vW.z * 0.1) * 0.18;
  float foam = (1.0 - smoothstep(0.0, 0.9, sh)) * smoothstep(0.25, 0.75, fn * 0.6 + fn2 * 0.6);
  foam += (1.0 - smoothstep(0.0, 0.22, abs(sh - 1.5 - sin(uTime * 0.7) * 0.3))) * 0.4 * fn2;
  float patchy = smoothstep(0.5, 0.72, texture2D(uNoise, vW.xz * 0.006 + vec2(uTime * 0.003, 0.0)).r);
  foam += smoothstep(0.75, 1.7, vCrest * (0.5 + fn * 0.9)) * smoothstep(0.4, 0.75, fn2) * 0.7 * patchy * (0.25 + 0.75 * nearK) * clamp(uWave - 0.5, 0.0, 1.5);
  foam = clamp(foam, 0.0, 1.0) * (1.0 - uMurk * 0.6);
  col = mix(col, vec3(0.92, 0.96, 1.0) * (lum * 1.25 + dot(uSunCol, vec3(0.2))), foam);
  float alpha = clamp(mix(0.32, 1.0, smoothstep(0.0, 3.2, depth)) + fres * 0.5 + foam, 0.0, 1.0) * smoothstep(-0.05, 0.12, depth + 0.02);
#ifdef W_FOG
  col = mix(col, uFogCol, smoothstep(uFogNF.x, uFogNF.y, dist));
#endif
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Water {
  constructor(scene) {
    const low = GFX.tier.water === 0;
    this.u = {
      uTime: GFX.u.time, uWave: { value: 1 }, uRain: { value: 0 }, uMurk: { value: 0 },
      uH: { value: EARTH.tex }, uDetail: GFX.u.detail, uNoise: GFX.u.noise,
      uField: { value: new THREE.Vector4(EARTH.ox, EARTH.oz, EARTH.size, 0) },
      uSunDir: GFX.u.sunDir, uSunCol: GFX.u.sunCol, uSky: GFX.u.skyCol, uZen: GFX.u.zenCol,
      uShallow: { value: new THREE.Color(0.045, 0.58, 0.55) }, uDeep: { value: new THREE.Color(0.006, 0.07, 0.17) },
      uFogCol: GFX.u.skyCol, uFogNF: { value: new THREE.Vector2(100, 500) },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, fog: false,
      defines: { ...(low ? { W_LOW: 1 } : {}), ...(GFX.hdr ? {} : { W_FOG: 1 }) },
    });
    // a disc of rings centred on the camera: dense underfoot, sparse at the horizon
    const rings = low ? 14 : GFX.tier.water === 1 ? 44 : 72, segs = low ? 24 : GFX.tier.water === 1 ? 64 : 112;
    const pos = [], idx = [];
    pos.push(0, 0, 0);
    for (let r = 1; r <= rings; r++) {
      const t = r / rings, rad = 3 * Math.pow(1300, t);
      for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2 + (r % 2) * (Math.PI / segs); pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * segs, b0 = 1 + r * segs, odd = r % 2 === 1;
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs;
        if (odd) idx.push(a0 + s, a0 + s1, b0 + s1, a0 + s, b0 + s1, b0 + s);
        else idx.push(a0 + s, a0 + s1, b0 + s, a0 + s1, b0 + s1, b0 + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
    this.wave = 1;
  }

  /** vertical swell at a point (for boats and floating things) */
  heightAt(x, z, t = GFX.u.time.value) {
    let y = 0;
    for (let i = 0; i < WAVES.length; i++) {
      const w = WAVES[i], k = (2 * Math.PI) / w[2], c = Math.sqrt(9.8 / k);
      y += (w[3] / k) * this.wave * Math.sin(k * (w[0] * x + w[1] * z - c * t) + i * 1.7);
    }
    return y;
  }

  update(cam, o) {
    this.mesh.position.set(cam.position.x, 0, cam.position.z);
    this.mesh.visible = cam.position.x < 3000;
    this.wave = o.wave; this.u.uWave.value = o.wave; this.u.uRain.value = o.rain; this.u.uMurk.value = o.murk;
    if (o.fog) this.u.uFogNF.value.set(o.fog[0], o.fog[1]);
  }
}
