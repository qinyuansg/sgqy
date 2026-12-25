// ─────────────────────────────────────────────────────────────
// weather — fronts that roll over each island: rain, thunder,
// fog, sandstorms, blizzards, cinder rain and tornadoes. Drives
// the sky, sea, fog, wind, wetness, particles and hazards.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { CLIMATE, WEATHER } from './config.js';
import { clamp, damp, lerp, rand, TAU, noise2 } from './util.js';
import { heightAt, regionAt, waterLevel } from './world.js';
import { GFX } from './gfx.js';
const _far = new THREE.Vector3();

const KEYS = ['cover', 'storm', 'wind', 'fog', 'wave', 'rain', 'wet', 'lightning', 'dust', 'ash', 'meteors', 'snow', 'cold', 'space', 'tornado'];
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Color();

const P_VS = `
attribute vec3 aSeed; attribute vec2 aCorner;
uniform vec3 uVel, uBox, uCam; uniform float uTime, uLen, uWidth, uAmount, uTurb;
varying float vA; varying vec2 vC;
void main(){
  vec3 p = aSeed * uBox + uVel * uTime * (0.75 + aSeed.x * 0.5);
  p.xz += vec2(sin(uTime * 1.3 + aSeed.y * 40.0), cos(uTime * 1.1 + aSeed.z * 40.0)) * uTurb;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  vec3 dir = normalize(uVel + vec3(0.0001));
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(dir, toCam));
  p += dir * aCorner.y * uLen + side * aCorner.x * uWidth;
  float d = distance(p, cameraPosition);
  vA = step(fract(aSeed.x * 7.13 + aSeed.z * 3.7), uAmount) * smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(uBox.x * 0.35, uBox.x * 0.5, d));
  vC = aCorner;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const P_FS = `precision highp float; uniform vec3 uCol; uniform float uAlpha, uSoft; varying float vA; varying vec2 vC;
void main(){
  float a = vA * uAlpha * (1.0 - abs(vC.x)) * mix(1.0, 1.0 - smoothstep(0.2, 1.0, length(vec2(vC.x, vC.y * 2.0 - 1.0))), uSoft);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uCol, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function particleLayer(count, blend) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3));
  g.instanceCount = count;
  const u = { uVel: { value: new THREE.Vector3(0, -20, 0) }, uBox: { value: new THREE.Vector3(46, 30, 46) }, uCam: { value: new THREE.Vector3() }, uTime: GFX.u.time, uLen: { value: 1 }, uWidth: { value: 0.02 }, uAmount: { value: 0 }, uTurb: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uAlpha: { value: 0.5 }, uSoft: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: P_VS, fragmentShader: P_FS, uniforms: u, transparent: true, depthWrite: false, blending: blend, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 8; m.visible = false;
  return m;
}

const FUNNEL_VS = `varying vec2 vUv; varying float vH; uniform float uTime;
void main(){ vUv = uv; vH = position.y; vec3 p = position; float sway = sin(uTime * 0.9 + position.y * 0.05) * position.y * 0.07; p.x += sway; p.z += cos(uTime * 0.7 + position.y * 0.04) * position.y * 0.05;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const FUNNEL_FS = `precision highp float; varying vec2 vUv; varying float vH; uniform float uTime, uFade; uniform sampler2D uNoise; uniform vec3 uCol;
void main(){
  float n = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.55, vUv.y * 1.3 - uTime * 0.12)).r;
  float n2 = texture2D(uNoise, vec2(vUv.x * 5.0 + uTime * 0.9, vUv.y * 4.0 - uTime * 0.3)).g;
  float a = smoothstep(0.25, 0.75, n * 0.7 + n2 * 0.5) * (0.55 + 0.45 * smoothstep(0.0, 0.15, vUv.y)) * (1.0 - smoothstep(0.8, 1.0, vUv.y)) * uFade;
  gl_FragColor = vec4(uCol * (0.35 + n * 0.9), a * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Weather {
  constructor(G) {
    this.G = G;
    this.region = 'home'; this.state = 'clear'; this.timer = rand(70, 130); this.forced = null;
    this.k = {}; for (const key of KEYS) this.k[key] = 0;
    Object.assign(this.k, { cover: 0.3, wind: 0.3, fog: 0.0011, wave: 0.9 });
    this.tint = new THREE.Color(1, 1, 1); this.tintK = 0;
    this.windDir = new THREE.Vector2(0.8, 0.6); this.windA = 0.64;
    this.boltT = 4; this.meteorT = 3; this.cold = 0; this.coldTick = 0; this.visibility = 1; this.announced = '';
    const n = Math.round(1400 + 2600 * clamp(GFX.tier.detail, 0.5, 1.25));
    this.rain = particleLayer(n, THREE.NormalBlending);
    this.soft = particleLayer(Math.round(n * 0.7), THREE.NormalBlending);
    this.embers = particleLayer(Math.round(n * 0.2), THREE.AdditiveBlending);
    G.scene.add(this.rain, this.soft, this.embers);
    // tornado
    const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(1.6 + Math.pow(t, 2.2) * 26, t * 130)); }
    this.funnel = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.ShaderMaterial({ vertexShader: FUNNEL_VS, fragmentShader: FUNNEL_FS, uniforms: { uTime: GFX.u.time, uFade: { value: 0 }, uNoise: GFX.u.noise, uCol: { value: new THREE.Color(0.5, 0.5, 0.55) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.funnel.visible = false; this.funnel.renderOrder = 5; this.funnel.frustumCulled = false;
    G.scene.add(this.funnel);
    this.twister = { on: false, pos: new THREE.Vector3(), a: 0, fade: 0, caught: 0, seed: rand(99) };
  }

  is(...names) { return names.includes(this.state); }
  get def() { return WEATHER[this.state]; }
  get bad() { return !!this.def.danger; }
  get wet() { return this.k.wet; }

  /** change the weather now (story beats, debug) */
  set(state, hold = 120) { if (!WEATHER[state]) return; this.state = state; this.timer = hold; this._announce(); }

  _pick() {
    const table = CLIMATE[this.region] || CLIMATE.home;
    let total = 0; for (const k in table) total += table[k];
    let r = Math.random() * total;
    for (const k in table) { r -= table[k]; if (r <= 0) return k; }
    return 'clear';
  }
  _announce() {
    const d = this.def, G = this.G;
    if (this.announced === this.state || G.state !== 'play') return;
    this.announced = this.state;
    if (d.danger) { G.ui.hint(d.danger, 5); G.audio.sfx('alert'); G.bus.emit('weather', this.state); }
    const kmh = Math.round((d.wind || 0) * 12 * 3.6 / 5) * 5;        // wind 1.0 = 12 m/s: rain is a fresh breeze, a thunderstorm a gale
    G.ui.weatherChip?.(this.state, kmh >= 25 ? `${d.name} · ${kmh} km/h` : d.name, !!d.danger);
  }

  update(dt) {
    const G = this.G, tp = G.targetPos, cam = G.camera, k = this.k, sky = G.world.sky;
    // which island's climate are we under?
    const region = regionAt(tp.x, tp.z);
    if (region !== this.region) { this.region = region; this.state = this._pick(); if (region !== 'moon' && this.def.tornado) this.state = 'storm'; this.timer = rand(80, 150); this.announced = ''; this._announce(); }
    this.timer -= dt;
    if (this.timer <= 0) {
      const next = this._pick();
      this.state = next === this.state && Math.random() < 0.6 ? this._pick() : next;
      this.timer = this.def.danger ? rand(55, 90) : rand(90, 170);
      this._announce();
    }
    const d = this.def, rate = this.region === 'moon' || d.space ? 2 : 0.22;
    for (const key of KEYS) k[key] = damp(k[key], d[key] || 0, key === 'fog' ? rate * 1.5 : rate, dt);
    if (d.tint) { this.tint.lerp(_c.setRGB(d.tint[0], d.tint[1], d.tint[2]), Math.min(1, dt * 0.4)); this.tintK = damp(this.tintK, 1, 0.25, dt); } else this.tintK = damp(this.tintK, 0, 0.25, dt);

    // wind
    this.windA += (noise2(G.time * 0.03, 7) - 0.5) * dt * 0.6;
    this.windDir.set(Math.cos(this.windA), Math.sin(this.windA));
    const gust = 0.7 + 0.6 * noise2(G.time * 0.25, 3);
    GFX.u.wind.value.set(this.windDir.x, this.windDir.y, 0.25 + k.wind * gust * 0.9, G.time);
    GFX.u.wet.value = damp(GFX.u.wet.value, k.wet, k.wet > GFX.u.wet.value ? 0.12 : 0.03, dt);

    // sky, sea and fog
    sky.cover = k.cover; sky.storm = k.storm; sky.space = k.space; sky.cloudSpeed = 1 + k.wind * 2.5;
    sky.tint.copy(this.tint); sky.tintK = this.tintK;
    const sea = G.world.sea; sea.wave = k.wave; sea.rain = k.rain; sea.murk = this.region === 'storm' ? 0.35 : 0;
    const post = G.post;
    post.p.fog.x = k.fog; post.p.fog.w = lerp(0.9, 0.985, clamp(k.fog * 90, 0, 1));
    post.p.rays = 0.5 * (1 - clamp(k.cover * 1.2 - 0.3, 0, 1));
    post.p.sat = 1.16 - k.storm * 0.22; post.p.exposure = 1.05 - k.storm * 0.12 + sky.night * 0.25;
    if (G.scene.fog) { const far = GFX.tier.far * 0.95 / (1 + k.fog * 260); G.scene.fog.near = far * 0.15; G.scene.fog.far = far; }
    this.visibility = clamp(1 - k.fog * 70 - k.dust * 0.25, 0.3, 1);

    // particles
    const wx = this.windDir.x * k.wind, wz = this.windDir.y * k.wind;
    const rainK = Math.max(k.rain, 0), snowK = k.snow, dustK = k.dust, ashK = k.ash;
    const show = (m, on) => { m.visible = on; if (on) m.material.uniforms.uCam.value.copy(cam.position); };
    show(this.rain, rainK > 0.02);
    if (this.rain.visible) {
      const u = this.rain.material.uniforms;
      u.uVel.value.set(wx * 9, -9.2, wz * 9); u.uLen.value = 0.46;      // large drops fall at about 9 m/s; the streak is what a 1/20 s exposure sees
      u.uWidth.value = 0.014; u.uAmount.value = rainK; u.uAlpha.value = 0.34; u.uTurb.value = 0; u.uSoft.value = 0;
      u.uCol.value.copy(GFX.u.skyCol.value).multiplyScalar(1.5).addScalar(0.12);
    }
    const softK = Math.max(snowK, dustK, ashK);
    show(this.soft, softK > 0.02);
    if (this.soft.visible) {
      const u = this.soft.material.uniforms;
      if (snowK >= dustK && snowK >= ashK) { u.uVel.value.set(wx * 11, -1.5 - k.wind * 0.8, wz * 11); u.uLen.value = 0.09 + k.wind * 0.12; u.uWidth.value = 0.05; u.uAlpha.value = 0.85; u.uTurb.value = 0.6; u.uCol.value.copy(GFX.u.skyCol.value).multiplyScalar(1.2).addScalar(0.35); }
      else if (dustK >= ashK) { u.uVel.value.set(wx * 16, -0.6, wz * 16); u.uLen.value = 0.7; u.uWidth.value = 0.11; u.uAlpha.value = 0.3; u.uTurb.value = 0.5; u.uCol.value.setRGB(0.85, 0.6, 0.36).multiplyScalar(GFX.u.skyCol.value.g + 0.25); }
      else { u.uVel.value.set(wx * 3, -1.3, wz * 3); u.uLen.value = 0.08; u.uWidth.value = 0.045; u.uAlpha.value = 0.7; u.uTurb.value = 0.9; u.uCol.value.setRGB(0.09, 0.08, 0.08); }
      u.uAmount.value = softK; u.uSoft.value = 1;
    }
    show(this.embers, ashK > 0.05);
    if (this.embers.visible) { const u = this.embers.material.uniforms; u.uVel.value.set(wx * 2, 2.2, wz * 2); u.uLen.value = 0.07; u.uWidth.value = 0.035; u.uAmount.value = ashK; u.uAlpha.value = 1; u.uTurb.value = 1.2; u.uSoft.value = 1; u.uCol.value.setRGB(6, 1.6, 0.3); }

    G.audio.ambience?.(clamp(k.wind * 0.35 + k.dust * 0.3 + k.snow * 0.2, 0, 1), rainK);
    if (G.state !== 'play' || G.cine) return;

    // lightning
    if (k.lightning > 0.15) {
      // strikes far out over the sea: the sky flickers, and the thunder rolls in seconds later (343 m/s)
      this.farT = (this.farT ?? 5) - dt * k.lightning;
      if (this.farT <= 0) {
        this.farT = rand(5, 13);
        const a = rand(TAU), r = rand(350, 1700);
        GFX.u.flash.value = Math.max(GFX.u.flash.value, 0.38 * clamp(1.3 - r / 1700, 0.2, 1));
        G.audio.sfx('thunder', { at: _far.set(tp.x + Math.cos(a) * r, 400, tp.z + Math.sin(a) * r), vol: 1.6 });
      }
    }
    if (k.lightning > 0.3) {
      this.boltT -= dt * k.lightning;
      if (this.boltT <= 0) {
        this.boltT = rand(2.2, 6);
        const aimed = Math.random() < 0.3 && !G.safeAtBase, a = rand(TAU), r = aimed ? rand(0, 9) : rand(18, 70);
        const x = tp.x + Math.cos(a) * r, z = tp.z + Math.sin(a) * r;
        if (G.has('rod')) {                                   // the rod bends lightning onto the nearest monster
          let best = null, bd = 45; for (const e of G.enemies.list) { if (!e.alive || e.immune) continue; const dd = e.pos.distanceTo(tp); if (dd < bd) { bd = dd; best = e; } }
          if (best) { G.hazards.strike({ x: best.pos.x, z: best.pos.z, r: 4.5, delay: 0.5, dmg: 60, el: 'volt', kind: 'bolt', owner: 'player' }); return; }
        }
        G.hazards.strike({ x, z, r: 4.5, delay: aimed ? 1.5 : 0.7, dmg: 16 * G.diff.enemyDmg * (G.has('barometer') ? 0.4 : 1), el: 'volt', kind: 'bolt', owner: 'weather' });
      }
    }
    // cinder rain
    if (k.meteors > 0.4) {
      this.meteorT -= dt;
      if (this.meteorT <= 0) {
        this.meteorT = rand(1.6, 3.6);
        const a = rand(TAU), r = rand(4, 34);
        G.hazards.strike({ x: tp.x + Math.cos(a) * r, z: tp.z + Math.sin(a) * r, r: 4.2, delay: 1.7, dmg: 18 * G.diff.enemyDmg * (G.has('barometer') ? 0.4 : 1), el: 'fire', kind: 'meteor', owner: 'weather', linger: 3 });
      }
    }
    // cold: a blizzard slowly freezes anyone standing about outside
    const warm = !!G.vehicle || G.safeAtBase || G.has('thermal') || G.world.beacons.some((b) => Math.hypot(b.x - tp.x, b.z - tp.z) < 14);
    this.cold = clamp(this.cold + (k.cold > 0.5 && !warm ? dt / (G.has('barometer') ? 70 : 34) : -dt / 6), 0, 1);
    post.p.frost = damp(post.p.frost, this.cold, 3, dt);
    if (this.cold >= 1) { this.coldTick -= dt; if (this.coldTick <= 0) { this.coldTick = 2; G.hurt(6 * G.diff.enemyDmg, null, 'ice', true); G.ui.hint('You are freezing! Warm up at a beacon or in a vehicle.', 3); } }

    this._tornado(dt);
  }

  _tornado(dt) {
    const G = this.G, tw = this.twister, tp = G.targetPos, k = this.k;
    const want = this.def.tornado && tp.x < 3000 && !G.safeAtBase;
    if (want && !tw.on) { tw.on = true; const a = rand(TAU); tw.pos.set(tp.x + Math.cos(a) * 150, 0, tp.z + Math.sin(a) * 150); tw.a = a + Math.PI; tw.caught = 0; G.audio.sfx('siren'); }
    tw.fade = damp(tw.fade, want ? 1 : 0, 0.6, dt);
    if (!want && tw.fade < 0.03) { if (tw.on) { tw.on = false; if (tw.caught === 0 && G.state === 'play') G.save.stats.tornado++; } this.funnel.visible = false; return; }
    if (!tw.on) return;
    // wander, loosely stalking the hero
    const toP = Math.atan2(tp.z - tw.pos.z, tp.x - tw.pos.x);
    tw.a += clamp(((toP - tw.a + Math.PI * 3) % TAU) - Math.PI, -1, 1) * dt * 0.35 + (noise2(G.time * 0.2, tw.seed) - 0.5) * dt * 1.6;
    const sp = 9;
    tw.pos.x += Math.cos(tw.a) * sp * dt; tw.pos.z += Math.sin(tw.a) * sp * dt;
    tw.pos.y = Math.max(heightAt(tw.pos.x, tw.pos.z), waterLevel(tw.pos.x));
    const f = this.funnel;
    f.visible = true; f.position.copy(tw.pos); f.rotation.y -= dt * 2.4;
    f.material.uniforms.uFade.value = tw.fade;
    f.material.uniforms.uCol.value.copy(GFX.u.skyCol.value).multiplyScalar(0.6).lerp(_c.setRGB(0.55, 0.42, 0.3), k.dust * 0.7 + (this.region === 'dune' ? 0.5 : 0));
    // debris swirling at the foot
    for (let i = 0; i < 2; i++) { const a = rand(TAU), r = rand(2, 9); G.fx.puff(_v.set(tw.pos.x + Math.cos(a) * r, tw.pos.y + rand(0.3, 6), tw.pos.z + Math.sin(a) * r), _v2.set(-Math.sin(a) * 14, rand(3, 9), Math.cos(a) * 14), rand(1.6, 3), 0.9, 0x9a8f80, 0x554a44, 0.8, -1, 0.6); }
    const pull = (pos, vel, mass, isPlayer) => {
      const dx = tw.pos.x - pos.x, dz = tw.pos.z - pos.z, d = Math.hypot(dx, dz);
      if (d > 46 || d < 0.01) return 0;
      const s = (1 - d / 46) * 24 * tw.fade / mass;
      vel.x += ((dx / d) * 0.7 - (dz / d) * 0.9) * s * dt; vel.z += ((dz / d) * 0.7 + (dx / d) * 0.9) * s * dt;
      if (d < 9 && pos.y - tw.pos.y < 40) { vel.y = Math.max(vel.y, 13 / mass); return isPlayer ? 2 : 1; }
      return 0;
    };
    const veh = G.vehicle, pl = G.player;
    if (veh) { if (!veh.flying || veh.pos.y - tw.pos.y < 60) { _v.set(0, 0, 0); if (pull(veh.pos, _v, 2.5, false)) veh.pos.y += dt * 3; veh.pos.x += _v.x * dt * 6; veh.pos.z += _v.z * dt * 6; } }
    else if (pull(pl.pos, pl.vel, 1, true) === 2) {
      pl.onGround = false; tw.caught += dt;
      if (tw.caught > 0.4) { tw.caught = -3; G.hurt(12 * G.diff.enemyDmg, tw.pos, 'earth'); G.ui.hint('The tornado threw you! Run sideways to escape it.', 3.5); }
    }
    for (const e of G.enemies.list) {
      if (!e.alive || e.boss) continue;
      if (pull(e.pos, e.knock, 0.5 + e.rad * 0.5, false)) { e.air = 1; e.hit(e.maxHp * 0.6 * dt + 8 * dt, _v.set(0, 1, 0), 'weather', 0, { el: 'earth', quiet: true }); }
    }
    G.audio.ambience?.(1, k.rain);
  }
}
