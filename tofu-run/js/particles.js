// ─────────────────────────────────────────────────────────────
// particles.js — snow on the move, and what is left behind.
//
//   Spray    snow thrown by edges, landings and falls: single
//            grains that fly like stones, sheets that tear, and
//            smoke of the finest crystals that hangs in the air.
//            All of it is lit by the sun, the sky and the lamps:
//            it glows when one looks through it into a low sun.
//   Tracks   the two lines the skis cut: hair-thin in a carve, a
//            scraped band where they slip, a trench in powder.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { PHYS, REAL, clamp, damp, lerp } from './config.js';
import { heightAt, normalAt } from './terrain.js';
import { LIGHT, SHADE, SHADE_UV_GLSL, FLOOD_GLSL, MASTS, lit, noiseTexture } from './kit.js';

const rnd = Math.random, spread = () => rnd() * 2 - 1;
const GRAIN = 0, SHEET = 1, SMOKE = 2;
//              drag 1/s  weight  grows m/s
const KIND = [[0.35, 1.0, 0.0], [1.7, 0.80, 0.55], [3.2, 0.055, 0.60]];
const CAP = 1100, F = 16;            // floats per particle: position, radius · velocity, alpha · kind, seed, age, life · snow plane

export class Spray {
  constructor(scene) {
    this.d = new Float32Array(CAP * F); this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = new THREE.InstancedInterleavedBuffer(this.d, F); this.buf.setUsage(THREE.DynamicDrawUsage);
    ['aPos', 'aVel', 'aAge', 'aGnd'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0;
    this.camV = new THREE.Vector3(); this.who = new THREE.Vector3(0, -999, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...LIGHT, uShade: SHADE, uNoise: { value: noiseTexture() }, uCamV: { value: this.camV }, uWho: { value: this.who } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec4 aPos, aVel, aAge, aGnd;
        uniform vec3 uWho, uCamV, uSunE, uSunW, uSkyE, uGndE, uLampE, uFloodE, uFloodN, uMast[${MASTS}];
        uniform sampler2D uShade;
        centroid varying vec2 q; varying vec4 vK; varying vec3 vSun, vAmb, vS; varying float vH, vL;
        ${SHADE_UV_GLSL} ${FLOOD_GLSL}
        void main(){
          float kind = aAge.x, seed = aAge.y, t = aAge.z / aAge.w, r = aPos.w;
          vec4 a = viewMatrix * vec4(aPos.xyz, 1.0);
          float far = max(-a.z, 0.0);
          // a sixtieth of a second smears whatever is fast
          vec3 blur = mat3(viewMatrix) * (aVel.xyz - uCamV) * 0.013;
          float len = length(blur.xy), k = 1.0;
          vec2 al = len > 1e-4 ? blur.xy / len : vec2(0.0, 1.0);
          if (kind < 0.5) { float thin = 0.0007 * far; k = min(1.0, r / thin * 1.4); r = max(r, thin); k *= r / (r + len * 0.35); }
          else if (kind > 1.5) { al = vec2(cos(seed * 6.28), sin(seed * 6.28)); len *= 0.4; }
          vec2 off = vec2(al.y, -al.x) * position.x * r + al * position.y * (r * (kind > 0.5 && kind < 1.5 ? 1.7 : 1.0) + 0.5 * len);
          a.xy += off;
          q = position.xy; vK = vec4(kind, seed, t, 0.0);
          // how far this corner is above the snow
          vec3 W = aPos.xyz + (vec4(off, 0.0, 0.0) * viewMatrix).xyz;
          vH = (dot(aGnd.xyz, W) - aGnd.w) / max(0.03, r * 0.6);
          vL = smoothstep(0.02, 0.55, dot(aGnd.xyz, aPos.xyz) - aGnd.w + 0.25 * seed);
          vK.w = aVel.w * k * smoothstep(0.5 + 0.8 * r, 1.6 + 2.2 * r, far);
          // a cloud right in front of the rider lets her show through
          vec3 toWho = uWho - cameraPosition, toMe = aPos.xyz - cameraPosition;
          float al1 = dot(toMe, toWho) / max(dot(toWho, toWho), 1.0), miss = length(toMe - toWho * al1) / max(al1, 0.1);
          if (kind > 0.5) vK.w *= 1.0 - 0.72 * (1.0 - smoothstep(0.55, 1.35, miss)) * (1.0 - smoothstep(0.86, 1.0, al1)) * step(3.0, length(toWho));
          // the light on it
          vec3 D = normalize(aPos.xyz - cameraPosition);
          vec4 sh = texture2D(uShade, shadeUv(aPos.xyz - uSunW * ((dot(aGnd.xyz, aPos.xyz) - aGnd.w) / (uSunW.y + 0.25))));
          float toward = max(dot(D, uSunW), 0.0);
          vSun = uSunE * (1.0 - sh.r) * (0.30 + 0.30 * pow(toward, 4.0) + 0.75 * pow(toward, 24.0));
          vAmb = ((uSkyE * 0.66 + uGndE * 0.34) * (1.0 - 0.4 * sh.g) + uLampE * sh.a * 0.6) * 0.30;
          if (uFloodE.x > 0.0) vAmb += floodAt(aPos.xyz, vec3(0.0, 1.0, 0.0), 1.0) * 0.36;
          vS = mat3(viewMatrix) * uSunW;
          gl_Position = projectionMatrix * a;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise;
        centroid varying vec2 q; varying vec4 vK; varying vec3 vSun, vAmb, vS; varying float vH, vL;
        void main(){
          float r2 = dot(q, q), a = 1.0 - r2;
          if (a <= 0.0) discard;
          vec3 c = vAmb + vSun;
          if (vK.x > 0.5) {
            // torn by the wind, more so as it gets older
            vec2 uv = q * (vK.x > 1.5 ? 0.16 : 0.11) + vK.y * vec2(7.3, 3.1);
            float n = texture2D(uNoise, uv).r * 0.65 + texture2D(uNoise, uv * 3.1 + 0.37).g * 0.35;
            a = smoothstep(0.30 + 0.25 * vK.z, 0.78, a * 0.62 + (n - 0.5) * 1.15 + 0.10) * a;
            // the side toward the sun is the bright one; the other, and what is low in the plume, lies in the shade of the rest
            float lit = clamp(0.62 + 0.75 * dot(q, vS.xy) + 1.5 * (n - 0.5), 0.0, 1.35) * mix(0.55, 1.0, vL);
            c = vAmb * (0.88 + 0.16 * q.y) + vSun * lit;
            a *= smoothstep(0.0, 1.0, vH + 0.15);
          } else a = min(a * 1.6, 1.0);
          gl_FragColor = vec4(c, a * vK.w);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    // the same particles once more, laid flat where the sun throws their shadow
    this.dark = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...LIGHT, uShade: SHADE }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */`
        attribute vec4 aPos, aVel, aAge, aGnd;
        uniform vec3 uSunW, uSunE; uniform sampler2D uShade;
        varying vec2 q; varying float vA;
        ${SHADE_UV_GLSL}
        void main(){
          vec3 N = aGnd.xyz; float nl = dot(N, uSunW), h = max(dot(N, aPos.xyz) - aGnd.w, 0.0);
          if (aAge.x < 0.5 || nl < 0.05 || uSunE.x + uSunE.y < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 C = aPos.xyz - uSunW * min(h / nl, 9.0), along = normalize(uSunW - N * nl), across = cross(N, along);
          float r = aPos.w * 1.15 + 0.10 * h;
          q = position.xy;
          vec3 W = C + across * q.x * r + along * q.y * r * min(1.0 / nl, 4.0) + N * 0.02;
          vA = aVel.w * 0.42 * (1.0 - texture2D(uShade, shadeUv(C)).r) / (1.0 + 1.6 * h);
          gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uSunE, uSkyE; varying vec2 q; varying float vA;
        void main(){ float a = max(1.0 - dot(q, q), 0.0); vec3 sky = uSkyE / max(uSkyE + uSunE * 0.6, vec3(1e-4)); gl_FragColor = vec4(mix(vec3(1.0), sky, a * a * vA), 1.0); }`,
    }));
    this.dark.frustumCulled = false; this.dark.renderOrder = -2;
    scene.add(this.dark);
    this.N = new THREE.Vector3(0, 1, 0); this.pl = 0;
    this.acc = [0, 0, 0];
  }

  reset() { this.n = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = this.dark.visible = false; this.last = null; this.camV.set(0, 0, 0); }

  // the snow surface the next particles come from and fall back to
  from(x, y, z, n) { this.N.set(n.x, n.y, n.z); this.pl = n.x * x + n.y * y + n.z * z; }

  add(kind, x, y, z, vx, vy, vz, r, alpha, life) {
    // when it gets too much the oldest make room
    const i = this.n < CAP ? this.n++ : (this.old = ((this.old ?? 0) + 1) % CAP), d = this.d, o = i * F, N = this.N;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = alpha;
    d[o + 8] = kind; d[o + 9] = rnd(); d[o + 10] = 0; d[o + 11] = life; d[o + 12] = N.x; d[o + 13] = N.y; d[o + 14] = N.z; d[o + 15] = this.pl;
  }

  // Skis at work. at: a point between the boots on the snow; k: a Skier (skier.js) or anything with the same
  // fields f, r, n, v, side, slip, scrape, sink, s.hard; len: how long the edge is; share: 0 … 1 for people farther off.
  skis(dt, at, k, share = 1, len = REAL.skiLength) {
    if (dt <= 0) return;
    const { f, r, n, v } = k, sp = Math.hypot(v.x, v.y, v.z), hard = k.s?.hard ?? 0, soft = clamp(k.sink / 0.10, 0, 1);
    if (sp < 2) return;
    // P: how hard the edges work, 0 … 1.25 (a full carve about 0.6, skis thrown across at speed 1.25)
    const P = clamp(k.scrape / 2700, 0, 1.25);
    this.from(at.x, at.y, at.z, n);
    const slide = Math.min(Math.abs(Math.sin(k.slip)), 1), out = k.side ? -Math.sign(k.side) : 0, across = sp * slide, wake = clamp(sp / 28, 0, 1.3) ** 2;
    const rate = [(620 * P * (1 - 0.6 * soft) + 60 * soft) * (1 + 0.4 * hard), (190 * P + 70 * soft * sp / 15) * (1 - 0.5 * hard), (46 * P + 9 * wake) * (1 - hard) + 60 * soft * clamp(sp / 14, 0, 1.3)];
    const tx = v.x / (sp || 1), ty = v.y / (sp || 1), tz = v.z / (sp || 1);
    for (let kind = 0; kind < 3; kind++) {
      this.acc[kind] += rate[kind] * share * dt;
      for (; this.acc[kind] >= 1; this.acc[kind]--) {
        // from the edge of the outer ski mostly, the length of it; in powder from the shovels
        const u = kind === SMOKE && soft ? lerp(-0.2, 0.42, rnd()) * len : lerp(-0.45, 0.30, rnd()) * len, s = (rnd() < 0.72 ? out || spread() : -out || spread()) * 0.15;
        const x = at.x + f.x * u + r.x * s, y = at.y + f.y * u + r.y * s, z = at.z + f.z * u + r.z * s;
        const q = rnd(), fw = sp * (0.16 + 0.22 * rnd() + 0.22 * soft), side = soft && !slide ? spread() * (0.8 + 0.10 * sp) + out * 0.10 * sp * q : out * (sp * (0.05 + 0.20 * q) * Math.min(P * 2, 1) + across * (0.22 + 0.46 * rnd()));
        const up = 0.3 + (0.5 + 2.1 * q) * (0.35 + 0.65 * Math.min(P * 1.4, 1)) + slide * across * 0.20 * rnd() + soft * (0.6 + 1.6 * rnd()) * Math.min(sp / 14, 1);
        const lift = kind === GRAIN ? 0.02 : 0.05;
        const X = x + n.x * lift, Yy = y + n.y * lift, Z = z + n.z * lift, vx = tx * fw + r.x * side + n.x * up + spread() * 0.35, vy = ty * fw + r.y * side + n.y * up + spread() * 0.3, vz = tz * fw + r.z * side + n.z * up + spread() * 0.35;
        if (kind === GRAIN) this.add(kind, X, Yy, Z, vx, vy, vz, 0.004 + 0.011 * rnd() * rnd(), 0.95, 0.9 + rnd() * 0.5);
        else if (kind === SHEET) this.add(kind, X, Yy, Z, vx, vy, vz, 0.05 + (0.07 + 0.11 * Math.min(P, 1)) * rnd(), 0.42 + 0.45 * Math.min(P + soft, 1), 0.35 + 0.45 * rnd());
        else this.add(kind, X, Yy, Z, vx * 0.8, vy * 0.8, vz * 0.8, 0.12 + (0.10 + 0.14 * Math.min(P + soft, 1)) * rnd(), 0.10 + 0.26 * soft + 0.24 * P, 0.7 + 1.0 * rnd());
      }
    }
  }

  // a body, a pair of skis or a falling load of snow hits the ground: `power` 0 … 1
  burst(x, y, z, n, v, power, wide = 1) {
    this.from(x, y, z, n);
    const many = [Math.round(90 * power), Math.round(22 * power), Math.round(4 + 12 * power)];
    for (let kind = 0; kind < 3; kind++) for (let i = 0; i < many[kind]; i++) {
      const a = rnd() * 6.283, s = (1.0 + 3.6 * rnd() * power) * wide, up = 0.4 + (0.6 + 2.6 * power) * rnd(), c = 0.15 + 0.45 * rnd();
      const ox = Math.cos(a), oz = Math.sin(a), oy = -(ox * n.x + oz * n.z) / n.y;
      this.add(kind, x + ox * 0.25 * wide * rnd(), y + oy * 0.25 * wide * rnd() + 0.05, z + oz * 0.25 * wide * rnd(), v.x * c + ox * s, v.y * c + oy * s + up, v.z * c + oz * s,
        kind === GRAIN ? 0.005 + 0.012 * rnd() * rnd() : kind === SHEET ? 0.07 + 0.12 * rnd() : 0.18 + 0.2 * rnd(), kind === GRAIN ? 0.95 : kind === SHEET ? 0.5 : 0.30 * Math.min(power + 0.3, 1), kind === SMOKE ? 0.9 + rnd() : 0.5 + 0.6 * rnd());
    }
  }

  // the load of a spruce comes down when somebody runs into it
  treeLoad(x, z, top) {
    const n = normalAt(x, z, _n), y = heightAt(x, z);
    this.from(x, y, z, n);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.283, h = 1.5 + rnd() * Math.min(top - y, 9), r = (0.3 + 1.6 * rnd()) * (1 - h / 14);
      this.add(i % 3 ? SHEET : SMOKE, x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, spread() * 0.4, -0.5 - rnd() * 2, spread() * 0.4, 0.16 + 0.2 * rnd(), 0.55, 0.9 + rnd() * 1.1);
    }
  }

  // who: the one it must not hide
  update(dt, camera, who = null) {
    if (who) this.who.set(who.x, who.y + 0.8, who.z);
    const d = this.d;
    for (let i = this.n - 1; i >= 0; i--) {
      const o = i * F, K = KIND[d[o + 8]];
      d[o + 10] += dt;
      const h = d[o + 12] * d[o] + d[o + 13] * d[o + 1] + d[o + 14] * d[o + 2] - d[o + 15];
      if (d[o + 10] >= d[o + 11] || d[o + 8] === GRAIN && h < -0.03) { this.n--; if (i !== this.n) d.copyWithin(o, this.n * F, this.n * F + F); continue; }
      const q = 1 - damp(K[0], dt);
      d[o + 4] *= q; d[o + 5] = (d[o + 5] - PHYS.g * K[1] * dt) * q; d[o + 6] *= q;
      d[o] += d[o + 4] * dt; d[o + 1] += d[o + 5] * dt; d[o + 2] += d[o + 6] * dt;
      if (d[o + 8] !== GRAIN) {
        const t = d[o + 10] / d[o + 11];
        d[o + 3] += K[2] * (1 - 0.7 * t) * dt; d[o + 7] *= 1 - damp((d[o + 8] === SHEET ? 1.1 : 0.7) + 2.6 * t * t, dt);
        if (h < 0.02 && d[o + 5] < 0) d[o + 5] *= 0.6;                 // smoke lies down on the snow, it does not go through it
      }
    }
    this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.dark.visible = this.n > 0;
    this.buf.clearUpdateRanges?.(); this.buf.addUpdateRange?.(0, Math.max(this.n, 1) * F); this.buf.needsUpdate = true;
    // the camera's own speed, for the smear
    if (dt > 0 && camera) {
      const v = _v.copy(camera.position);
      if (this.last) { v.sub(this.last).divideScalar(dt); if (v.lengthSq() < 4900) this.camV.lerp(v, 0.4); } else this.last = new THREE.Vector3();
      this.last.copy(camera.position);
    }
  }
}
const _n = { x: 0, y: 1, z: 0 }, _v = new THREE.Vector3();

// ---------- tracks ----------
const SECT = 240;                   // sections per ski, one every 35 cm or every frame

export class Tracks {
  constructor(scene, skis = 2) {
    this.skis = skis;
    const nv = SECT * 2 * skis, g = new THREE.BufferGeometry(), idx = [];
    this.at = { position: 3, normal: 3, aT: 4, aR: 4 };
    for (const [k, n] of Object.entries(this.at)) { const a = new THREE.BufferAttribute(new Float32Array(nv * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.at[k] = a; }
    for (let s = 0; s < skis; s++) for (let i = 0; i < SECT - 1; i++) { const a = (s * SECT + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, lit({
      key: 'track', shade: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      patch: sh => {
        sh.uniforms.uNoise = { value: noiseTexture() };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 aT, aR; varying vec4 vT, vR;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aT; vR = aR;');
        // aT: across (−1.4 … 1.4 half-widths), half-width (m), depth (m), strength · aR: which way is right, metres along
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec4 vT, vR; uniform sampler2D uNoise;
            float cut(float x, float w, float dep, float n) {
              float a = abs(x) / w;                    // a flat floor, steep walls, and what was pushed out lies along the rim
              float q = (a - 1.12) * 6.0;
              return dep * (smoothstep(0.62, 1.0, a) + 0.45 * (0.4 + n) * exp(-q * q));
            }`)
          .replace('#include <normal_fragment_maps>', `
            float w = max(vT.y, 0.01), x = vT.x * w, n = texture2D(uNoise, vec2(vR.w * 0.31, vT.x * 0.21)).r, e = max(w * 0.12, fwidth(x) * 0.5);
            float slope = (cut(x + e, w, vT.z, n) - cut(x - e, w, vT.z, n)) / (2.0 * e);
            slope += (texture2D(uNoise, vec2(vR.w * 0.9, x * 5.0)).g - 0.5) * 0.35 * smoothstep(0.06, 0.4, w);      // scraped snow is rough
            normal = normalize(normal - (viewMatrix * vec4(vR.xyz / max(length(vR.xyz), 0.001), 0.0)).xyz * clamp(slope, -1.6, 1.6));
            diffuseColor.rgb = vec3(0.86, 0.89, 0.935) * mix(1.0 - min(vT.z * 2.2, 0.30), 1.0, smoothstep(0.7, 1.1, abs(vT.x)));
            diffuseColor.a = vT.w * (1.0 - smoothstep(1.12, 1.4, abs(vT.x)));`);
      },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -4; this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    this.reset();
  }

  reset() {
    for (const a of Object.values(this.at)) { a.array.fill(0); a.needsUpdate = true; }
    this.last = Array.from({ length: this.skis }, () => ({ x: 0, z: 1e9, run: 0, down: false }));
    this.mesh.visible = false;
  }

  _push(s, x, z, dx, dz, half, depth, k, n) {
    // the newest section goes last, the rest move one place up
    const L = this.last[s], w = half * 1.4;
    for (const a of Object.values(this.at)) { const m = a.itemSize * 2, o = s * SECT * m; a.array.copyWithin(o, o + m, o + SECT * m); }
    const v = (s * SECT + SECT - 1) * 2, { position, normal, aT, aR } = this.at;
    for (const e of [0, 1]) {
      const q = e ? 1 : -1, X = x + dx * w * q, Z = z + dz * w * q;
      position.setXYZ(v + e, X, heightAt(X, Z) + 0.012, Z); normal.setXYZ(v + e, n.x, n.y, n.z);
      aT.setXYZW(v + e, 1.4 * q, half, depth, k); aR.setXYZW(v + e, dx, 0, dz, L.run);
    }
    // the far end fades
    for (let i = 0; i < 24; i++) for (const e of [0, 1]) { const j = (s * SECT + i) * 2 + e; aT.setW(j, Math.min(aT.getW(j), i / 24)); }
    for (const a of Object.values(this.at)) a.needsUpdate = true;
    this.mesh.visible = true;
  }

  // ski s at (x, z): on the snow or not, how wide a band it leaves (half, m), how deep (m), how plainly (0 … 1)
  mark(s, on, x, z, vx, vz, half, depth, k, n) {
    const L = this.last[s], sp = Math.hypot(vx, vz);
    if (!on || sp < 0.3) {
      if (L.down && !on) { this._push(s, L.x, L.z, 0, 0, 0.01, 0, 0, n); L.down = false; }
      return;
    }
    const d = Math.hypot(x - L.x, z - L.z), dx = -vz / sp, dz = vx / sp;
    if (L.down && d < 0.35) return;
    if (L.down && d > 6) L.down = false;
    if (L.z > 1e8) {
      // the very first mark: gather all the empty sections there
      const { position, normal } = this.at, y = heightAt(x, z);
      for (let i = s * SECT * 2; i < (s + 1) * SECT * 2; i++) { position.setXYZ(i, x, y, z); normal.setXYZ(i, n.x, n.y, n.z); }
    }
    if (!L.down) { L.down = true; this._push(s, x, z, dx, dz, half, depth, 0, n); } else { L.run += d; this._push(s, x, z, dx, dz, half, depth, k, n); }
    L.x = x; L.z = z;
  }
}
