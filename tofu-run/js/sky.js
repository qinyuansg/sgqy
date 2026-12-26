// ─────────────────────────────────────────────────────────────
// Sky — everything beyond the reach of the skis: the sky, sun,
// moon and stars, the panorama of the Twin Peaks with the valley
// and the cloud that lies in it, and the falling snow. It also
// hands the light of the hour to every material (LIGHT and AIR in
// kit.js) and moves the light whose shadows follow the rider.
//
// The panorama is a photograph of a mountain range that was grown
// and eroded on the computer (tools/panorama.c). What is stored is
// not colour but how much sun and sky each point gets, what it is
// made of and how far away it is — so it can be lit for any hour.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { LIGHT, AIR, SKY_GLSL, MASTS, put, noiseTexture } from './kit.js';
import { MAST, mastAt, hasMast } from './terrain.js';
import { smoothstep } from './config.js';

const BAKE = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const RAD = Math.PI / 180;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0xdde8f6, 1 / 30000);
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this._buildLight();
    this._buildDome();
    this._buildSnowfall();
    this.flood = 0;
    this._mast = new THREE.Vector3();
    this._mast2 = new THREE.Vector3();
  }

  // ---------- the light that casts the shadows around the rider ----------
  _buildLight() {
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.castShadow = true;
    const c = sun.shadow.camera;
    c.left = c.bottom = -15; c.right = c.top = 15; c.near = 5; c.far = 150;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.03;
    this.target = new THREE.Object3D();
    sun.target = this.target;
    this.scene.add(sun, this.target);
    this._right = new THREE.Vector3(); this._up = new THREE.Vector3(); this._d = new THREE.Vector3(); this._at = new THREE.Vector3();
  }

  // ---------- sky, range and valley in one ----------
  _buildDome() {
    const ELS = [-30, -24, -12, -4, 4, 12, 24, 45, 70, 90], N = 96, R = 3000;
    const pos = [], u = [], idx = [];
    for (const el of ELS) {
      for (let i = 0; i <= N; i++) {
        const az = -180 + i * 360 / N, c = Math.cos(el * RAD);
        pos.push(Math.sin(az * RAD) * c * R, Math.sin(el * RAD) * R, -Math.cos(az * RAD) * c * R);
        const a = Math.abs(az), k = a < 75 ? 0.7 * a / 75 : 0.7 + 0.3 * (a - 75) / 105;
        u.push(0.5 + 0.5 * Math.sign(az) * k);
      }
    }
    for (let j = 0; j < ELS.length - 1; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aU', new THREE.Float32BufferAttribute(u, 1));
    geo.setIndex(idx);

    // the three pictures; the game opens its eyes once they are here
    const loader = new THREE.TextureLoader();
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    const names = ['pano-light.jpg', 'pano-land.jpg', 'pano-depth.png'];
    const U = this.u = {
      tLight: { value: blank }, tLand: { value: blank }, tDepth: { value: blank }, tNoise: { value: noiseTexture() },
      uSunW: LIGHT.uSunW, uZen: LIGHT.uZen, uLow: LIGHT.uLow, uHor: LIGHT.uHor, uGlow: LIGHT.uGlow,
      fogColor: { value: new THREE.Color() }, uAirSun: AIR.uAirSun, uAirDir: AIR.uAirDir, fogDensity: { value: 1 / 30000 },
      uPeakA: { value: new THREE.Color() }, uPeakB: { value: new THREE.Color() }, uBakeA: { value: BAKE[0] }, uBakeB: { value: BAKE[0] },
      uAlpen: { value: new THREE.Vector2() }, uPeakShade: { value: new THREE.Color() }, uLake: { value: new THREE.Color() },
      uDisc: { value: new THREE.Vector2(1, 0) }, uStars: { value: 0 }, uTown: { value: 0 }, uCloud: { value: 0 }, uCirrus: { value: 0 },
      uAbove: { value: 450 }, uLift: { value: 0 }, uTime: { value: 0 },
    };
    this.ready = Promise.all(names.map((n, i) => new Promise(done => {
      loader.load(new URL(`./tex/${n}`, import.meta.url).href, t => {
        t.colorSpace = THREE.NoColorSpace;
        t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
        t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2;
        U[['tLight', 'tLand', 'tDepth'][i]].value = t;
        done(true);
      }, undefined, () => done(false));
    })));

    const mat = new THREE.ShaderMaterial({
      uniforms: U, depthWrite: false, depthTest: false,
      vertexShader: `
        attribute float aU; varying vec3 vDir; varying float vU;
        void main(){ vDir = position; vU = aU; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir; varying float vU;
        uniform sampler2D tLight, tLand, tDepth, tNoise;
        uniform vec3 uSunW, uZen, uLow, uHor, uGlow, fogColor, uAirSun, uAirDir;
        uniform vec3 uPeakA, uPeakB, uBakeA, uBakeB, uPeakShade, uLake;
        uniform vec2 uAlpen, uDisc;
        uniform float fogDensity, uStars, uTown, uCloud, uCirrus, uAbove, uLift, uTime;
        ${SKY_GLSL}
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 airAt(vec3 d){ float g = max(dot(d, uAirDir), 0.0); return mix(fogColor, uAirSun, g * g * g * (1.0 - 0.5 * uAirDir.y)); }
        // how high the cloud stands at p, in billows above or below its mean: hollows some kilometres wide and heaps on them
        float puff(vec2 p, float lod){
          return (textureLod(tNoise, p / 19000.0 + 0.31, lod - 1.9).g - 0.5) * 4.6 + (textureLod(tNoise, p / 6100.0, lod).r - 0.5) * 2.6 + (textureLod(tNoise, p / 1900.0 + 0.2, lod + 1.6).g - 0.5) * 1.1;
        }
        void main(){
          vec3 d = normalize(vDir);
          float flat_ = length(d.xz), el = degrees(atan(d.y, flat_)) - uLift, tanEl = tan(radians(el));
          vec3 col = skyRad(d, uSunW);

          // thin high cloud, combed by the wind and lit from below at the ends of the day
          vec2 cp = d.xz / (d.y + 0.10);
          vec2 cq = vec2(cp.x * 0.8 + cp.y * 0.6, cp.y * 0.8 - cp.x * 0.6);
          float ci = texture2D(tNoise, cq * vec2(0.045, 0.16) + vec2(uTime * 0.0004, 0.13)).r * 0.6
                   + texture2D(tNoise, cq * vec2(0.13, 0.55) + 0.37).g * 0.28 + texture2D(tNoise, cq * vec2(0.4, 1.1)).r * 0.12;
          ci = smoothstep(0.50, 0.78, ci) * uCirrus * smoothstep(0.015, 0.16, d.y);
          float sunny = max(dot(d, uSunW), 0.0);
          col = mix(col, mix(uLow, uHor, 0.55) * (1.05 + 0.5 * sunny) + uGlow * 0.18 * sunny * sunny, ci * 0.8);

          // the sun or the moon itself
          float a = degrees(acos(clamp(dot(d, uSunW), -1.0, 1.0)));
          float px = degrees(length(fwidth(d))) + 0.02;
          float disc = 1.0 - smoothstep(0.27 - px, 0.27 + px, a);
          col += uGlow * uDisc.x * (disc * 40.0 + 0.9 * exp(-a * 0.55));
          float moon = 1.0 - smoothstep(0.42 - px, 0.42 + px, a);
          col += vec3(0.75, 0.86, 1.0) * uDisc.y * (moon * (1.5 + 0.8 * texture2D(tNoise, d.xy * 24.0).r) + 0.05 * exp(-a * 0.35));

          if (uStars > 0.01) {
            // about one star to every four square degrees, few of them bright
            vec2 q = vec2(degrees(atan(d.x, -d.z)), degrees(asin(clamp(d.y, -1.0, 1.0)))) * 0.62, id = floor(q);
            vec3 r = vec3(h21(id), h21(id + 7.1), h21(id + 3.7));
            float off = length((fract(q) - 0.15 - 0.7 * r.xy) * vec2(max(cos(radians(id.y / 0.62)), 0.1), 1.0)) / 0.62;
            float size = max(0.045, px * 0.75), mag = pow(r.z, 7.0);
            float s = (1.0 - smoothstep(size * 0.4, size, off)) * (0.10 + 1.6 * mag) * (0.8 + 0.2 * sin(uTime * (2.0 + 5.0 * r.x) + r.y * 40.0));
            col += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), r.x * r.x) * s * uStars * smoothstep(0.02, 0.25, d.y) * step(0.35, r.y);
          }

          // ----- the range and the valley -----
          vec2 uv = vec2(vU, clamp((el + 24.0) / 36.0, 0.001, 0.999));
          vec3 sun = texture2D(tLight, uv).rgb, land = texture2D(tLand, uv).rgb, dep = texture2D(tDepth, uv).rgb;
          sun *= sun;
          float dist = 600.0 * pow(100.0, dep.r), alt = 2150.0 + dist * tanEl;
          float lake = smoothstep(0.3, 0.7, min(land.g, land.b)), rock = land.g * (1.0 - lake), wood = land.b * (1.0 - lake);
          float high = smoothstep(2350.0, 2850.0, alt);
          vec3 c = uPeakShade * (land.r * land.r) * 1.12
                 + (uPeakA * dot(sun, uBakeA) * mix(1.0, high, uAlpen.x) + uPeakB * dot(sun, uBakeB) * mix(1.0, high, uAlpen.y)) * 1.45;
          c *= 1.0 + rock * vec3(0.06, -0.08, -0.30) + wood * vec3(-0.12, 0.02, 0.04);          // pale limestone
          c = mix(c, uLake * (0.85 + 0.3 * texture2D(tNoise, vec2(vU * 30.0, uv.y * 220.0) + uTime * 0.004).r), lake);
          c += vec3(1.9, 1.05, 0.42) * dep.b * uTown * (0.85 + 0.15 * sin(uTime * 3.0 + vU * 9000.0));
          vec3 air = airAt(d);
          c = mix(air, c, exp(-pow(dist * fogDensity, 0.75)));

          // low cloud lying in the valley, its tops uAbove metres below. The eye is led down through it from above the highest
          // heap and gathers what it meets, until it comes to the land; so hills look out of it and its rims are soft. It stops at
          // the same places whichever way it looks, 4 % farther each time: that hides the steps
          if (uCloud > 0.0 && el < -0.2 && el > -26.0) {
            // how far the land is, smoothed: the picture knows it only in steps of 2 %
            float ld = dep.r, n = 1.0;
            for (int k = -2; k <= 2; k++) {
              float l = k == 0 ? 9.0 : texture2D(tDepth, uv + vec2(0.0, float(k) / 684.0)).r;
              if (abs(l - dep.r) < 0.02) { ld += l; n += 1.0; }
            }
            float land_ = 600.0 * pow(100.0, ld / n);
            vec2 way = d.xz / flat_, w = vec2(uTime * 6.0, uTime * 2.0), s = uSunW.xz / max(length(uSunW.xz), 1e-3);
            float T = max(-tanEl, 0.004), up = uAbove + (1.0 - uCloud) * 380.0, A = min(110.0, 1500.0 * T), S = 45.0;
            float r = exp2(ceil(log2(max(up - 1.7 * A - S, 30.0) / T) * 18.0) / 18.0);
            float lod = clamp(log2(r * 0.0012 * pow(T, -0.72) / 20.0), 0.0, 5.0), see = 1.0, fwd = max(dot(d, uSunW), 0.0);
            float shore = smoothstep(-20.0, 130.0, A * puff(way * land_ + w, lod) - up + land_ * T);       // it thins out where the land rises from it
            vec3 sum = vec3(0.0), sunC = uPeakA + uPeakB;
            sunC = mix(vec3(dot(sunC, vec3(0.3, 0.6, 0.1))), sunC, 0.45);                                  // light that has been through a cloud is whiter
            for (int i = 0; i < 20; i++) {
              float len = min(r * 0.0385, land_ - r * 0.981);
              if (len <= 0.0 || see < 0.02) break;
              vec2 q = way * r + w;
              float h = puff(q, lod), thick = (1.0 - smoothstep(-S, S, up - A * h - r * T)) * (1.0 - smoothstep(up + 0.4 * A, up + 1.1 * A, r * T));
              if (thick > 0.002) {
                float a = 1.0 - exp(-thick * len / 260.0 * mix(shore, 1.0, smoothstep(300.0, 2000.0, land_ - r)));
                float litn = smoothstep(-0.50, 0.75, (h - puff(q + s * 330.0, lod)) * 1.5 + 0.2 * h);
                vec3 lump = uPeakShade * (0.86 + 0.24 * clamp(h, -1.0, 1.0)) + sunC * (0.05 + 0.70 * litn + 0.4 * fwd * fwd * fwd * (1.0 - thick));
                sum += see * a * mix(air, lump, exp(-pow(r * fogDensity * 0.8, 0.75)));
                see *= 1.0 - a;
              }
              r *= 1.03926;
            }
            c = c * see + sum;
          }
          col = mix(col, c, smoothstep(0.0, 1.0, dep.g) * step(-90.0, el));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
  }

  // ---------- snowfall: flakes in a box that travels with the camera ----------
  _buildSnowfall() {
    const N = this.flakes = 700, seeds = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) seeds[i] = Math.random();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = N;
    this.snowU = {
      uTime: { value: 0 }, uVel: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uAmount: { value: 0 },
      uSunE: LIGHT.uSunE, uSunW: LIGHT.uSunW,
    };
    this.snow = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.snowU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime, uAmount; uniform vec3 uVel;
        centroid varying vec2 q; varying float vA;
        const vec3 BOX = vec3(36.0, 18.0, 44.0);
        void main(){
          vec3 fall = vec3(0.6 * sin(uTime * 0.6 + aSeed.w * 6.3), -1.1 - 0.7 * aSeed.w, 0.4 * cos(uTime * 0.5 + aSeed.x * 6.3));
          vec3 p = aSeed.xyz * BOX + vec3(0.5, -1.2, 0.0) * uTime * (0.8 + 0.4 * aSeed.w);
          p = mod(p - cameraPosition, BOX) - BOX * 0.5;
          vec4 a = viewMatrix * vec4(p + cameraPosition, 1.0);
          // what a sixtieth of a second of the ride does to a flake
          vec3 blur = mat3(viewMatrix) * (fall - uVel) * 0.018;
          float len = length(blur.xy);
          vec2 along = len > 1e-4 ? blur.xy / len : vec2(0.0, 1.0), across = vec2(along.y, -along.x);
          float r = 0.006 + 0.010 * aSeed.w + 0.0011 * max(-a.z, 0.0);
          a.xyz += blur * position.y;
          a.xy += across * position.x * r + along * (position.y - 0.5) * 2.0 * r;
          q = vec2(position.x, position.y * 2.0 - 1.0);
          vA = step(aSeed.w * 0.999, uAmount) * smoothstep(0.6, 2.0, -a.z) * (1.0 - smoothstep(12.0, 21.0, -a.z)) * min(1.0, 0.25 + r / (r + len * 0.6));
          gl_Position = projectionMatrix * a;
        }`,
      fragmentShader: `
        uniform vec3 uCol; centroid varying vec2 q; varying float vA;
        void main(){
          float a = max(1.0 - q.x * q.x, 0.0) * max(1.0 - q.y * q.y, 0.0) * clamp(vA, 0.0, 1.0) * 0.85;
          gl_FragColor = vec4(uCol, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 6;
    this.scene.add(this.snow);
  }

  // ---------- zone light ----------
  apply(look) {
    this.sunDir.copy(look.sunDir);
    this.sunEl = look.sunEl;
    this.flood = look.flood;
    put(LIGHT.uSunE, look.sunE); put(LIGHT.uSunW, look.sunDir);
    { const v = LIGHT.uLampE.value, k = Math.max(look.lamps - 0.25, 0); v.x = 4.6 * k; v.y = 2.55 * k; v.z = 0.92 * k; }   // 2700 K
    put(LIGHT.uSkyE, look.skyE); put(LIGHT.uGndE, look.gndE);
    put(LIGHT.uZen, look.zen); put(LIGHT.uLow, look.low); put(LIGHT.uHor, look.hor); put(LIGHT.uGlow, look.glow);
    put(AIR.uAirSun, look.airSun); put(AIR.uAirDir, look.sunDir);
    const f = LIGHT.uFloodE.value, k = 2600 * look.flood;       // 3 W/m² in the middle of a pool, 20 m from the lamp
    f.x = 0.86 * k; f.y = 0.92 * k; f.z = k;                    // cool white LEDs
    const fog = this.scene.fog;
    fog.color.copy(look.air); fog.density = 0.001 / look.haze;

    const U = this.u;
    U.fogColor.value.copy(look.air); U.fogDensity.value = fog.density;
    U.uPeakA.value.copy(look.peakA); U.uPeakB.value.copy(look.peakB);
    U.uBakeA.value = BAKE[look.bakedA]; U.uBakeB.value = BAKE[look.bakedB];
    U.uAlpen.value.set(look.alpenA, look.alpenB);
    U.uPeakShade.value.copy(look.peakShade); U.uLake.value.copy(look.lake);
    U.uDisc.value.set(look.moon ? 0 : look.sunUp * smoothstep(1, 5, look.sunEl), look.moon * look.sunUp);
    U.uStars.value = look.stars; U.uTown.value = look.lamps; U.uCloud.value = look.cloud; U.uCirrus.value = look.cirrus;
    this.snowU.uAmount.value = look.snowfall;
    this.snowU.uCol.value.copy(look.snow).lerp(look.skyE, 0.15);
    if (look.flood > 0) this.snowU.uCol.value.r += 0.3 * look.flood, this.snowU.uCol.value.g += 0.28 * look.flood, this.snowU.uCol.value.b += 0.26 * look.flood;
  }

  fill() {}
  free() {}

  // ---------- per frame ----------
  update(dt, ctx) {
    const { player, camera, time, dist } = ctx, U = this.u;
    U.uTime.value = time % 5000; this.snowU.uTime.value = time % 5000;
    this.dome.position.copy(camera.position);
    const loop = ((dist % 5000) + 5000) % 5000;
    U.uAbove.value = 600 - 100 * smoothstep(0, 1000, loop) * (1 - smoothstep(4800, 5000, loop));                          // the cloud comes closer on the way down
    U.uLift.value = 1.6 * smoothstep(0, 1400, loop) * (1 - smoothstep(4800, 5000, loop));   // and the peaks stand taller

    // how fast the flakes seem to come: the camera's own speed
    if (dt > 0) {
      const v = this._d.copy(camera.position);
      if (this._cam) {
        v.sub(this._cam).divideScalar(dt);
        if (v.lengthSq() < 4900) this.snowU.uVel.value.lerp(v, 0.25);
      } else this._cam = new THREE.Vector3();
      this._cam.copy(camera.position);
    }

    // floodlights: the sixteen masts from a little behind to half a kilometre ahead
    const base = Math.floor(dist / MAST.gap) - 3, near = Math.round(dist / MAST.gap);
    LIGHT.uFloodN.value.x = base; LIGHT.uFloodN.value.z = MAST.gap; LIGHT.uFloodN.value.y = -1;
    let dir = this.sunDir;
    if (this.flood > 0) {
      for (let j = 0; j < MASTS; j++) {
        const m = LIGHT.uMast.value[j];
        if (hasMast(base + j)) mastAt(base + j, m); else m.set(0, -1e4, 0);
      }
      if (hasMast(near)) {
        // the rider's shadow falls away from the nearest lamp and sweeps round on passing
        LIGHT.uFloodN.value.y = near - base;
        mastAt(near, this._mast);
        dir = this._mast2.set(this._mast.x - player.x, this._mast.y - player.y, this._mast.z - player.z).normalize();
      }
    }

    // keep the shadow map around the rider, moved in whole texels so that edges stand still
    const s = this.sun, half = s.shadow.camera.right, tx = 2 * half / s.shadow.mapSize.x;
    const D = this._d.copy(dir);
    if (D.y < 0.07) { D.y = 0.07; D.normalize(); }
    const at = this._at.set(player.x, player.y + 0.6, player.z - 7);
    const X = this._right.set(0, 1, 0).cross(D).normalize(), Y = this._up.copy(D).cross(X);
    const a = at.dot(X), b = at.dot(Y);
    at.addScaledVector(X, Math.round(a / tx) * tx - a).addScaledVector(Y, Math.round(b / tx) * tx - b);
    this.target.position.copy(at);
    s.position.copy(at).addScaledVector(D, 70);
  }
}
