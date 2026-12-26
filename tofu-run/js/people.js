// ─────────────────────────────────────────────────────────────
// people.js — the other people on the mountain: skiers making
// their turns, a ski school in a snowplough snake behind its
// teacher, friends who have stopped at the side. Each follows a
// path of linked turns down the piste; how they lean, bend and
// plant their poles comes out of the speed and the turn.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { hash, clamp, damp, PHYS } from './config.js';
import { courseX, courseSlope, courseCurv, pisteHalf, heightAt, normalAt, laneOffHitLine, onHitLine, hasMast, mastAt, MAST } from './terrain.js';
import { LIGHT } from './kit.js';
import { Figure } from './figure.js';
import { Stance, onSnow } from './stance.js';

const TAU = Math.PI * 2;
// Nothing slow is put on a jump's line from 70 m above the lip to 80 m below it.
const KEEP = [70, 80];

const ADULTS = [
  { coat: 0x2c5a8c, legs: 0x23262e, helmet: 0xdedad2, gaiter: 0x23262e, lens: 0x9fb4c4, ski: 0xc9cdd1, trim: 0x2c5a8c, hair: 0x8a6238 },
  { man: true, coat: 0x37513f, legs: 0xa98748, helmet: 0x1d1f22, gaiter: 0x37513f, lens: 0xc98a3a, ski: 0x22262b, trim: 0xc9a23a },
  { coat: 0xc4932b, legs: 0x343945, helmet: 0x2a2d33, gaiter: 0x5a2b35, lens: 0xb98a7a, ski: 0x5a2b35, trim: 0xe6e1d9, hair: 0x2a1c14 },
  { man: true, coat: 0x1d2a45, legs: 0x8a2a28, helmet: 0xc9ccd0, gaiter: 0x1d2a45, lens: 0x7c93a8, ski: 0x8a2a28, trim: 0xe6e1d9 },
  { coat: 0xd3cdc0, legs: 0x5a2434, helmet: 0x5a2434, gaiter: 0xd3cdc0, lens: 0xd79a6a, ski: 0x2f3a46, trim: 0xd3cdc0, hair: 0x4a2c1c },
  { man: true, coat: 0x6e6a64, legs: 0x1c1e22, helmet: 0x33506b, gaiter: 0x1c1e22, lens: 0xb8bec4, ski: 0x33506b, trim: 0xe6e1d9 },
];
const TEACHER = { man: true, coat: 0xa81a22, legs: 0x17181b, helmet: 0xe6e3dc, gaiter: 0x17181b, lens: 0xb8bec4, ski: 0xa81a22, trim: 0xf2efe8, band: 0xf2efe8 };
const KIDS = [
  { coat: 0xe3b41c, legs: 0x27466e, helmet: 0xc23a2c }, { coat: 0x2f86c4, legs: 0x2a2c33, helmet: 0xe0c23a }, { coat: 0xcf4a2b, legs: 0x3a4a34, helmet: 0x3f9a6a }, { coat: 0x8a4fa0, legs: 0x23262e, helmet: 0xe6e3dc },
].map(k => ({ ...k, child: true, poles: false, gaiter: k.legs, lens: 0xc98a3a, ski: k.helmet, trim: 0xf2efe8, band: 0xf2f0ea }));

class Person {
  constructor(scene, o) {
    this.fig = new Figure({ q: 0.5, ...o });
    this.stance = new Stance(this.fig);
    this.group = this.fig.group; this.group.visible = false;
    this.h = 1.68 * this.fig.k;
    this.on = false; this.n = { x: 0, y: 1, z: 0 }; this.m = {};
    scene.add(this.group);
  }
}

export class People {
  constructor(scene) {
    this.scene = scene;
    this.adults = ADULTS.map(o => new Person(scene, o));
    this.teacher = new Person(scene, TEACHER);
    this.kids = KIDS.map(o => new Person(scene, o));
    this.all = [...this.adults, this.teacher, ...this.kids];
    this.live = [];
    this._shadows(scene);
    this.reset();
  }

  reset() {
    for (const p of this.live) { p.on = false; p.group.visible = false; }
    this.live.length = 0; this.time = 0;
    // other people every run
    this.salt = Math.random() * 100; this.cursor = -230 - hash(this.salt) * 60;
    this.shadow.count = 0;
  }

  // ---------- who comes next ----------
  _put(p, z, o) {
    Object.assign(p, { on: true, z, s: -z, fall: 0, passed: false, phase: 0, d0: 0, A: 0, lam: 40, v: 0, wedge: 0, idle: 0, tick: 0, lead: null, back: 0, yaw: 0, drift: null, ...o });
    p.want = p.d0; p.stance.reset(); p.fresh = true;
    this._place(p, 0); p.group.visible = true;
    this.live.push(p);
  }

  _spawn(z, diff) {
    let seed = Math.floor(-z * 5.7) + this.salt;
    const rnd = () => hash(seed++ * 3.31), half = pisteHalf(z), roll = rnd();
    const lane = (d, room) => laneOffHitLine(d, z + 4, z - 26, room + 1.2, half - 2 - room, ...KEEP);
    if (roll < 0.16 + (diff - 1) * 0.2 && !this.teacher.on) {
      // the teacher in front, the children on the same line behind
      const A = 3.6, d0 = lane((rnd() * 2 - 1) * 8, A), base = { d0, A, lam: 24, phase: rnd() * TAU, v: 3.6 + rnd() * 0.8 };
      this._put(this.teacher, z, { ...base });
      this.kids.filter(k => !k.on).slice(0, 3 + (rnd() < 0.5 ? 1 : 0)).forEach((k, i) => this._put(k, z + (i + 1) * 4, { ...base, wedge: 1, lead: this.teacher, back: (i + 1) * 4 }));
      return;
    }
    const free = this.adults.filter(p => !p.on);
    if (!free.length) return;
    const pick = () => free.splice(Math.floor(rnd() * free.length), 1)[0];
    if (roll > 0.88 && free.length > 1) {
      // two who have stopped for a chat, close to the side
      const side = rnd() < 0.5 ? -1 : 1, d = side * (half - 1.6);
      if (onHitLine(courseX(z) + d, z, ...KEEP, 3)) return;
      this._put(pick(), z, { d0: d, idle: 1, yaw: -side * (1.1 + rnd() * 0.5) }); this._put(pick(), z - 1.5, { d0: d - side * 0.5, idle: 1, yaw: side * 2.4 + 0.6 });
      return;
    }
    const fast = rnd(), A = 1.6 + rnd() * 2.6, v = 7 + fast * 6;
    this._put(pick(), z, { d0: lane((rnd() * 2 - 1) * 11, A), A, lam: 26 + fast * 22, phase: rnd() * TAU, v, drift: rnd() < 0.4 ? rnd() * 2 - 1 : null });
    if (rnd() < 0.3 && free.length) this._put(pick(), z + 11, { d0: lane((rnd() * 2 - 1) * 11, A), A, lam: 30, phase: rnd() * TAU, v });
  }

  // ---------- one person's place, posture and shadow ----------
  _place(p, dt) {
    const s = p.s, z = -s, k = TAU / p.lam, a = s * k + p.phase, half = pisteHalf(z);
    const off = clamp(p.d0 + p.A * Math.sin(a), -half + 0.7, half - 0.7), m = courseSlope(z) + p.A * k * Math.cos(a) * (p.idle ? 0 : 1);
    p.z = z; p.d = p.idle ? p.d0 : off; p.x = courseX(z) + p.d;
    p.heading = p.idle ? Math.atan(courseSlope(z)) + p.yaw : Math.atan(m);
    p.y = heightAt(p.x, z);
    normalAt(p.x, z, p.n);
    const curv = p.idle ? 0 : (courseCurv(z) - p.A * k * k * Math.sin(a)) / Math.pow(1 + m * m, 1.5);
    const g = p.group, up = onSnow(g, p.n, p.heading), q = p.m;
    g.position.set(p.x, p.y + 0.01, z);
    if (p.fall) {
      // knocked over: down on one side, sliding to a stop
      const f = Math.min(p.fall * 2.2, 1), e = f * f * (3 - 2 * f);
      g.rotateZ(1.35 * e * p.side); g.position.y += 0.16 * e;
    }
    if (dt <= 0 && !p.fresh) return;
    p.fresh = false;
    q.speed = p.idle ? 0 : p.v; q.side = PHYS.mass * p.v * p.v * curv; q.load = PHYS.mass * PHYS.g; q.leg = p.idle ? 0.88 : 0.80 - 0.07 * Math.min(Math.abs(q.side) / 700, 1);
    q.edge = clamp(p.v * p.v * curv / 6, -1, 1); q.contact = true; q.wedge = p.wedge; q.idle = p.idle; q.up = up; q.wobble = p.fall ? 1 : 0;
    p.stance.update(dt || 1 / 60, q);
  }

  // The skier the player ran into goes down too.
  knock(p, side) { if (!p.fall) { p.fall = 0.01; p.side = side; } }

  update(dt, player, camera, diff) {
    this.time += dt;
    const pz = player.z;
    while (this.cursor > pz - 460) {
      const q = Math.floor(-this.cursor);
      this.cursor -= (85 + hash(q * 2.9 + this.salt) * 75) / diff;
      if (hash(q * 4.7 + this.salt) < 0.86) this._spawn(this.cursor, diff);
    }
    let n = 0;
    const eye = camera ? camera.position : player.group.position;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (p.z > pz + 32 || p.z < pz - 640) { p.on = false; p.group.visible = false; this.live.splice(i, 1); continue; }
      if (p.fall) { p.fall += dt; p.v *= 1 - damp(1.6, dt); }
      if (!p.idle) {
        if (p.lead?.on && !p.fall) { p.s = p.lead.s - p.back; p.d0 = p.lead.d0; }
        else {
          p.s += p.v * dt * 0.95 / Math.hypot(1, courseSlope(p.z) + p.A * TAU / p.lam * Math.cos(p.s * TAU / p.lam + p.phase));
          const half = pisteHalf(p.z), room = p.A + 1.2;
          // some cross the piste as you come up behind them, on their way somewhere else
          if (p.drift !== null && p.z > pz - 130 && p.z < pz - 40) { p.want = clamp(player.d + p.drift * 4, -half + room, half - room); p.drift = null; }
          p.want = laneOffHitLine(p.want, p.z + 4, p.z - 34, room, half - 1.5 - p.A, ...KEEP);
          p.d0 += clamp(p.want - p.d0, -1.8 * dt, 1.8 * dt);
        }
      }
      const far = Math.hypot(p.x - eye.x, p.z - eye.z), behind = p.z > eye.z + 1.5;
      p.group.visible = !behind;
      // those far off move just as smoothly, but bend their knees less often
      p.tick += dt;
      const every = far < 70 ? 0 : far < 160 ? 1 / 30 : 1 / 12;
      if (p.tick >= every && !(p.idle && far > 40 && p.tick < 0.5)) { this._place(p, behind ? 0 : p.tick); p.tick = 0; } else this._place(p, 0);
      // the moving shadow map covers 15 m round the rider; beyond it a shape on the snow does
      const near = Math.hypot(p.x - player.x, p.z - player.z + 7);
      p.fig.mesh.castShadow = near < 15 && !behind;
      if (!behind) this._cast(n++, p, 1 - clamp((14 - near) / 3, 0, 1));
    }
    this.shadow.count = n; this.shadow.visible = n > 0;
    if (n) { this.shadow.instanceMatrix.needsUpdate = true; this.shadow.geometry.attributes.aK.needsUpdate = true; }
  }

  // ---------- shadows of people beyond the shadow map ----------
  _shadows(scene) {
    const cap = 16, g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    this.shadow = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uSunE: LIGHT.uSunE, uSkyE: LIGHT.uSkyE, uFloodE: LIGHT.uFloodE },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      // it takes light away from the snow that is already there
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `
        attribute float aK; varying vec2 q; varying float vK;
        void main(){ q = vec2(position.x * 2.0, position.y); vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.0); vK = aK * (1.0 - smoothstep(90.0, 260.0, -p.z)); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `
        uniform vec3 uSunE, uSkyE, uFloodE; varying vec2 q; varying float vK;
        void main(){
          // skis and boots, legs, jacket with arms out, head
          float x = abs(q.x), t = q.y, soft = 0.10 + 0.25 * t;
          float w = t < 0.10 ? 0.62 : t < 0.46 ? mix(0.34, 0.40, t * 2.0) : t < 0.82 ? 0.66 : 0.26;
          float m = (1.0 - smoothstep(w - soft, w + soft, x)) * (1.0 - smoothstep(0.96, 1.02, t)) * smoothstep(-0.01, 0.02, t);
          vec3 key = uSunE * 0.35 + uFloodE * 0.0009, k = uSkyE / max(uSkyE + key, vec3(1e-4));
          gl_FragColor = vec4(mix(vec3(1.0), k, m * vK * 0.9), 1.0);
        }`,
    }), cap);
    this.shadow.frustumCulled = false; this.shadow.renderOrder = -3; this.shadow.count = 0;
    scene.add(this.shadow);
  }

  _cast(i, p, k) {
    if (i >= 16) return;
    const L = _l.copy(LIGHT.uSunW.value), mast = Math.round(p.s / MAST.gap);
    if (LIGHT.uFloodE.value.x > 0 && hasMast(mast)) { mastAt(mast, L); L.x -= p.x; L.y -= p.y; L.z -= p.z; L.divideScalar(Math.hypot(L.x, L.y, L.z)); }
    _n.set(p.n.x, p.n.y, p.n.z);
    // where the top of the head falls on the slope
    const nl = Math.max(_n.x * L.x + _n.y * L.y + _n.z * L.z, 0.10), t = p.h * _n.y / nl;
    _d.set(-L.x * t, p.h - L.y * t, -L.z * t).addScaledVector(_n, -(_n.x * -L.x * t + _n.y * (p.h - L.y * t) + _n.z * -L.z * t));
    const len = Math.min(_d.length(), 11);
    _d.normalize(); _r.crossVectors(_d, _n).normalize();
    _m.makeBasis(_r.multiplyScalar(0.80 * p.h / 1.68), _d.multiplyScalar(len), _n).setPosition(p.x, p.y + 0.02, p.z);
    this.shadow.setMatrixAt(i, _m); this.shadow.geometry.attributes.aK.setX(i, k);
  }
}
const _l = new THREE.Vector3(), _n = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4();
