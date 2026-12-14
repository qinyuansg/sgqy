/* Starlight Kitchen: particles in the 3D world. One draw call of point sprites (sparkles, stars, hearts, steam,
   bubbles, notes, splashes) and one of tumbling paper confetti. */
import * as THREE from 'three';
import { ENG, beforeRender } from './engine.js';
import { canvasTexture } from './mats.js';
import { rand, pick, TAU, clamp } from './anim.js';

const N = 700, NC = 260;
const GLYPH = { dot: 0, star: 1, heart: 2, ring: 3, puff: 4, note: 5, spark: 6, drop: 7 };
let pts, geo, mat, pos, colr, misc, live = 0, confetti, cLive = 0;
const P = [];          // particle records, parallel to the buffers
const C = [];          // confetti records
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

function atlas() {
  return canvasTexture(256, 128, g => {
    const cell = (i, draw) => { g.save(); g.translate((i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32); draw(); g.restore(); };
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    cell(0, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); });
    cell(1, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 28, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 5; g.stroke(); g.fill(); });
    cell(2, () => { g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-34, -2, -22, -30, 0, -12); g.bezierCurveTo(22, -30, 34, -2, 0, 24); g.fill(); });
    cell(3, () => { g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.stroke(); g.beginPath(); g.arc(-9, -9, 5, 0, TAU); g.fill(); });
    cell(4, () => { for (const [x, y, r] of [[0, 2, 20], [-12, 4, 14], [12, 5, 14], [-4, -8, 14], [8, -6, 12]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); } });
    cell(5, () => { g.beginPath(); g.ellipse(-8, 16, 10, 7.5, -.4, 0, TAU); g.fill(); g.fillRect(-1, -24, 5, 40); g.beginPath(); g.moveTo(4, -24); g.quadraticCurveTo(24, -18, 20, 2); g.quadraticCurveTo(18, -10, 4, -12); g.fill(); });
    cell(6, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 5 : 30, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); });
    cell(7, () => { g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(18, 0, 16, 22, 0, 22); g.bezierCurveTo(-16, 22, -18, 0, 0, -24); g.fill(); });
  }, { srgb: false });
}

const VERT = `
attribute vec4 aColor; attribute vec4 aMisc;
uniform float uScale;
varying vec4 vColor; varying vec3 vMisc;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp( aMisc.x * uScale / max( 0.1, -mv.z ), 1.0, 240.0 );
  vColor = aColor; vMisc = aMisc.yzw;
}`;
const FRAG = `
uniform sampler2D uAtlas;
varying vec4 vColor; varying vec3 vMisc;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float c = cos( vMisc.y ), s = sin( vMisc.y );
  p = vec2( c * p.x - s * p.y, s * p.x + c * p.y ) * 1.18 + 0.5;
  if ( p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 ) discard;
  vec2 cell = vec2( mod( vMisc.x, 4.0 ), floor( vMisc.x / 4.0 ) );
  float a = texture2D( uAtlas, ( cell + p ) / vec2( 4.0, 2.0 ) ).a * vColor.a;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vColor.rgb * a, a * ( 1.0 - vMisc.z ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const FX = {
  init() {
    pos = new Float32Array(N * 3); colr = new Float32Array(N * 4); misc = new Float32Array(N * 4);
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colr, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aMisc', new THREE.BufferAttribute(misc, 4).setUsage(THREE.DynamicDrawUsage));
    const tex = atlas(); tex.flipY = false; tex.needsUpdate = true;
    mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: tex }, uScale: { value: 500 } }, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 20;
    geo.setDrawRange(0, 0);
    ENG.scene.add(pts);

    const cm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .03), cm, NC);
    confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    confetti.frustumCulled = false; confetti.count = 0;
    confetti.setColorAt(0, _c.set(0xffffff));
    ENG.scene.add(confetti);
    beforeRender(dt => FX.update(dt));
  },

  /* one particle; everything has a sensible default */
  emit(o) {
    if (live >= N) return;
    P[live++] = {
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, drag: o.drag || 0,
      life: o.life || 1, t: -(o.delay || 0), size: o.size || .08, grow: o.grow || 0, glyph: GLYPH[o.glyph || 'dot'],
      r: o.r ?? 1, gg: o.gg ?? 1, b: o.b ?? 1, a: o.a ?? 1, add: o.add ?? 0, rot: o.rot ?? 0, spin: o.spin || 0, sway: o.sway || 0, ph: rand(TAU),
      fadeIn: o.fadeIn ?? .1, pop: o.pop || 0,
    };
  },

  /* named bursts used all over the game; pos is a THREE.Vector3 in world space */
  burst(kind, at, o = {}) {
    const n = Math.round((o.n || 10) * (ENG.reduced ? .5 : 1) * (ENG.tier === 0 ? .7 : 1));
    const col = c => { _c.set(c); return { r: _c.r, gg: _c.g, b: _c.b }; };
    const sc = o.scale || 1;
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), u = rand(-1, 1), k = Math.sqrt(1 - u * u), dx = Math.cos(a) * k, dy = u, dz = Math.sin(a) * k;
      const base = { x: at.x, y: at.y, z: at.z };
      if (kind === 'spark') {
        const v = rand(.5, 1.6) * sc;
        FX.emit({ ...base, ...col(o.color || pick([0xfff2b0, 0xffd166, 0xffffff])), vx: dx * v, vy: dy * v + .4, vz: dz * v, drag: 2.4, g: -.6, life: rand(.5, .95), size: rand(.05, .11) * sc, glyph: 'spark', add: .85, spin: rand(-4, 4), delay: rand(.08) });
      } else if (kind === 'star') {
        const v = rand(.8, 1.9) * sc;
        FX.emit({ ...base, ...col(o.color || 0xffd23f), vx: dx * v, vy: Math.abs(dy) * v + .9, vz: dz * v * .6, drag: 1.4, g: -3.2, life: rand(.8, 1.3), size: rand(.07, .13) * sc, glyph: 'star', add: .3, spin: rand(-6, 6), rot: rand(TAU) });
      } else if (kind === 'heart') {
        FX.emit({ ...base, x: at.x + rand(-.18, .18) * sc, z: at.z + rand(-.1, .1), ...col(o.color || pick([0xff5d8f, 0xff8fb0, 0xff3d6e])), vy: rand(.35, .7), drag: .4, life: rand(1, 1.6), size: rand(.08, .14) * sc, glyph: 'heart', sway: rand(.4, .9), delay: i * .07, pop: 1 });
      } else if (kind === 'note') {
        FX.emit({ ...base, x: at.x + rand(-.1, .1), ...col(o.color || pick([0xff7d9c, 0x7fd8ff, 0xffd166, 0xb6f28b])), vy: rand(.5, .8), vx: rand(-.2, .2), drag: .3, life: rand(1, 1.5), size: rand(.1, .14) * sc, glyph: 'note', sway: rand(.5, 1), delay: i * .08, pop: 1 });
      } else if (kind === 'splash') {
        const v = rand(.7, 1.5) * sc;
        FX.emit({ ...base, x: at.x + dx * .12, z: at.z + dz * .12, ...col(o.color || 0x9fd8f2), vx: dx * v * .6, vy: rand(1.4, 2.6) * sc, vz: dz * v * .6, g: -7.5, life: rand(.45, .75), size: rand(.035, .07) * sc, glyph: 'drop', rot: Math.PI });
      } else if (kind === 'poof') {
        const v = rand(.5, 1.3) * sc;
        FX.emit({ ...base, ...col(o.color || 0xffffff), vx: dx * v, vy: dy * v * .7 + .3, vz: dz * v, drag: 3, life: rand(.5, .9), size: rand(.16, .3) * sc, grow: .35, glyph: 'puff', a: .75, rot: rand(TAU), spin: rand(-1, 1) });
      } else if (kind === 'bubble') {
        FX.emit({ ...base, x: at.x + rand(-.2, .2) * sc, z: at.z + rand(-.2, .2) * sc, ...col(o.color || 0xffffff), vy: rand(.25, .6), drag: .2, life: rand(.7, 1.3), size: rand(.04, .09) * sc, glyph: 'ring', sway: rand(.2, .5), a: .8, delay: rand(.3) });
      } else if (kind === 'crumb') {
        const v = rand(.4, 1.1) * sc;
        FX.emit({ ...base, ...col(o.color || 0xffffff), vx: dx * v * .5, vy: rand(.2, .8), vz: dz * v * .5, g: -4.5, life: rand(.5, .8), size: rand(.02, .04) * sc, glyph: 'dot' });
      }
    }
  },

  /* a wisp of steam; call it every frame with the amount (0..1) */
  steam(at, amount, dt, spread = .22) {
    if (amount <= 0 || Math.random() > dt * amount * 11) return;
    const a = rand(TAU), d = Math.sqrt(Math.random()) * spread;
    FX.emit({ x: at.x + Math.cos(a) * d, y: at.y, z: at.z + Math.sin(a) * d, vy: rand(.2, .36), vx: rand(-.04, .04), drag: .5, life: rand(.9, 1.5), size: rand(.07, .12), grow: .1, glyph: 'puff', a: .05 + amount * .07, rot: rand(TAU), spin: rand(-.5, .5), sway: .2, fadeIn: .35 });
  },

  /* paper confetti that tumbles down through the kitchen */
  confetti(at, n = 60, spread = 1.4, up = 3) {
    n = Math.round(n * (ENG.reduced ? .4 : 1) * (ENG.tier === 0 ? .6 : 1));
    const cols = [0xff5d7a, 0xffc93c, 0x35d0b4, 0x5cc8ff, 0xb388ff, 0xffffff, 0xff9a3c];
    for (let i = 0; i < n && cLive < NC; i++) {
      const a = rand(TAU), v = rand(.3, 1) * spread;
      C[cLive] = { x: at.x + rand(-.1, .1), y: at.y, z: at.z + rand(-.1, .1), vx: Math.cos(a) * v, vy: rand(.5, 1) * up, vz: Math.sin(a) * v * .6, rx: rand(TAU), ry: rand(TAU), rz: rand(TAU), sx: rand(-9, 9), sy: rand(-9, 9), life: rand(2.6, 3.8), t: 0, ph: rand(TAU), s: rand(.8, 1.5) };
      confetti.setColorAt(cLive, _c.set(pick(cols)));
      cLive++;
    }
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
  },
  /* confetti falling from above across the whole view */
  rain(n = 90, center = { x: 0, y: 2.4, z: 0 }, width = 3) {
    const before = cLive;
    FX.confetti({ x: center.x, y: center.y, z: center.z }, n, .6, .4);
    for (let i = before; i < cLive; i++) { C[i].x = center.x + rand(-width / 2, width / 2); C[i].y = center.y + rand(0, 1.4); C[i].z = center.z + rand(-.9, .6); C[i].vy = rand(-.6, .1); C[i].life = rand(3, 4.4); }
  },

  update(dt) {
    if (!pts) return;
    mat.uniforms.uScale.value = ENG.renderer.getDrawingBufferSize(_v2).y / (2 * Math.tan(THREE.MathUtils.degToRad(ENG.camera.fov) / 2));
    dt = Math.min(dt, .05);
    let i = 0;
    while (i < live) {
      const p = P[i];
      p.t += dt;
      if (p.t >= p.life) { P[i] = P[--live]; continue; }
      if (p.t >= 0) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy = p.vy * d + p.g * dt; p.vz *= d;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      }
      const u = Math.max(0, p.t) / p.life;
      const fade = p.t < 0 ? 0 : Math.min(1, u / p.fadeIn) * Math.min(1, (1 - u) * 3);
      const pop = p.pop ? Math.min(1, u * 8) * (1 + Math.max(0, .25 - u * 2.5)) : 1;
      const o3 = i * 3, o4 = i * 4;
      pos[o3] = p.x + (p.sway ? Math.sin(p.t * 3 + p.ph) * p.sway * .08 : 0); pos[o3 + 1] = p.y; pos[o3 + 2] = p.z;
      colr[o4] = p.r; colr[o4 + 1] = p.gg; colr[o4 + 2] = p.b; colr[o4 + 3] = p.a * fade;
      misc[o4] = (p.size + p.grow * u) * pop; misc[o4 + 1] = p.glyph; misc[o4 + 2] = p.rot; misc[o4 + 3] = p.add;
      i++;
    }
    geo.setDrawRange(0, live);
    geo.attributes.position.needsUpdate = geo.attributes.aColor.needsUpdate = geo.attributes.aMisc.needsUpdate = true;

    let j = 0;
    while (j < cLive) {
      const c = C[j];
      c.t += dt;
      if (c.t >= c.life || c.y < -1.2) {
        cLive--;
        if (j !== cLive) { C[j] = C[cLive]; confetti.getColorAt(cLive, _c); confetti.setColorAt(j, _c); }
        continue;
      }
      c.vy -= 2.6 * dt; const drag = Math.exp(-1.6 * dt);
      c.vx *= drag; c.vz *= drag; if (c.vy < -.75) c.vy = -.75;
      c.x += (c.vx + Math.sin(c.t * 4 + c.ph) * .25) * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.rx += c.sx * dt; c.ry += c.sy * dt;
      const k = Math.min(1, (c.life - c.t) * 2.5) * c.s;
      _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.rx, c.ry, c.rz)), _s.set(k, k, k));
      confetti.setMatrixAt(j, _m);
      j++;
    }
    confetti.count = cLive;
    confetti.instanceMatrix.needsUpdate = true;
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
  },
  clear() { live = 0; cLive = 0; if (geo) geo.setDrawRange(0, 0); if (confetti) confetti.count = 0; },
  get count() { return live + cLive; },
};
const _v2 = new THREE.Vector2();
