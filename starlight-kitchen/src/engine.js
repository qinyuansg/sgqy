/* Starlight Kitchen: the 3D engine. One WebGL renderer, a lighting rig that looks like a warm kitchen at night,
   a camera that frames shots to fit any screen shape, and a frame loop that keeps the game clock. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { step, TIME, E, tween, anim, clamp, lerp } from './anim.js';

export const ENG = {
  renderer: null, scene: null, camera: null, composer: null, bloom: null,
  tier: 2, cap: 2, w: 1, h: 1, dpr: 1, portrait: true, reduced: false, software: false, mobile: false,
  hdr: true, msaa: 4, budget: 1, lights: {}, fps: 60, ready: false, auto: true, lost: false, losses: 0,
  changes: [],                                    // every change of quality, for the test tools
};

const resizeFns = new Set(), preFns = new Set();
export const onResize = fn => { resizeFns.add(fn); return () => resizeFns.delete(fn); };
export const beforeRender = fn => { preFns.add(fn); return () => preFns.delete(fn); };

const EXPOSURE = 1.08;
/* Nothing in the picture may be more than HDR_MAX times brighter than white, and the glow never sees more than
   GLOW_MAX. A mirror-like glint the size of one pixel otherwise reaches values in the thousands, comes and goes
   from one frame to the next, and the glow turns each of those into a flash across the screen.
   GLOW_KNEE: light fades into the glow between "white" and white x (1 + knee). With a hard edge, a lamp that
   breathes across that one brightness has a halo that pops on and off: that reads as blinking. */
const HDR_MAX = 12, GLOW_MAX = 6, GLOW_KNEE = .4;

/* quality tiers: 2 = everything, 1 = lighter post-processing and shadows, 0 = no post-processing at all.
   px is the most pixels (in millions) the 3D picture may have: a large tablet or a 4K screen must not ask the
   graphics chip for more memory than it can give, because a chip that runs out takes the whole picture away. */
const TIERS = [
  { dpr: 1, shadow: 0, bloom: false, samples: 0, px: 1.5 },
  { dpr: 1.5, shadow: 1024, bloom: true, samples: 0, px: 2.6 },
  { dpr: 2, shadow: 2048, bloom: true, samples: 4, px: 4 },
];

function pickTier(gl) {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  ENG.mobile = ios || android;
  ENG.budget = ENG.mobile ? .5 : 1;
  const forced = window.__SK_TIER;
  if (forced === 0 || forced === 1 || forced === 2) return forced;
  let name = '';
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { /* hidden */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) { ENG.software = true; return 0; }
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  if (android) return mem <= 2 ? 0 : 1;
  if (ios) return 2;
  return cores >= 4 ? 2 : 1;
}

export function createEngine(canvas) {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('webgl2-unavailable');
  ENG.tier = pickTier(probe);
  try { probe.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { /* best effort */ }
  ENG.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!THREE.ShaderChunk.tonemapping_fragment.includes('HDR_MAX')) {
    THREE.ShaderChunk.tonemapping_fragment = `gl_FragColor.rgb = min( gl_FragColor.rgb, vec3( ${HDR_MAX.toFixed(1)} ) ); // HDR_MAX\n` + THREE.ShaderChunk.tonemapping_fragment;
  }

  /* The canvas is opaque: the page can never show through it, and the browser has less to blend. */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: ENG.tier === 0, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = TIERS[ENG.tier].shadow > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x0b1030, 1);
  ENG.renderer = renderer;
  /* what this graphics chip can do: bright (floating point) pictures for the glow, and how much edge smoothing on them */
  const gl = renderer.getContext();
  ENG.hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  ENG.msaa = 0;
  try { const list = gl.getInternalformatParameter(gl.RENDERBUFFER, ENG.hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); ENG.msaa = Math.min(4, list && list.length ? Math.max(...list) : 0); } catch (e) { /* no smoothing then */ }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1b2350, .016);
  ENG.scene = scene;

  const camera = new THREE.PerspectiveCamera(32, 1, .1, 120);
  ENG.camera = camera;

  buildEnvironment();
  buildLights();
  applyTier();
  resize(true);
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas.parentElement || canvas);
  window.addEventListener('resize', () => resize());
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { rig.px = (e.clientX / window.innerWidth) * 2 - 1; rig.py = (e.clientY / window.innerHeight) * 2 - 1; }
  }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) wasHidden = true; else { shownAt = performance.now(); if (ENG.lost) armGone(); } });

  /* The graphics chip can take everything away at any moment. While it is gone the canvas is hidden, so the
     night-blue page shows instead of a dead rectangle. If it happened while the game was in view, the likely reason
     is that the chip ran out of memory: the game then comes back asking for less than before and stays there, so
     the picture cannot be lost again and again. (A phone that clears up behind an app in the background is normal.) */
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); ENG.lost = true; ENG.losses++;
    lostAway = document.hidden || performance.now() - shownAt < 1500;
    canvas.style.visibility = 'hidden';
    armGone();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(goneTimer); if (told && ENG.onGone) ENG.onGone(false); told = false;
    if (!lostAway) { ENG.cap = Math.max(0, Math.min(ENG.cap, ENG.tier - 1)); ENG.tier = Math.min(ENG.tier, ENG.cap); ENG.budget *= .6; }
    ENG.composer = null; ENG.bloom = null; tRT = null; tOut = null; tQuad = null;      // they died with the old context
    const sh = ENG.lights.key.shadow; if (sh.map) { sh.map.dispose(); sh.map = null; }
    try {
      buildEnvironment(); applyTier();
      ENG.lost = false; warm = 0; slow = 0; pending = -1; count = 0; acc = 0;
      resize(true);
      canvas.style.visibility = '';
    } catch (err) { ENG.lost = true; told = true; if (ENG.onGone) ENG.onGone(true); }
  });
  ENG.ready = true;
  return ENG;
}
/* if the picture stays away for a long time while the game is in view, say so instead of showing an empty night */
let goneTimer = 0, told = false, lostAway = false, shownAt = -1e9;
function armGone() {
  clearTimeout(goneTimer);
  goneTimer = setTimeout(() => { if (ENG.lost && !document.hidden && ENG.onGone) { told = true; ENG.onGone(true); } }, 12000);
}

/* The reflections and soft fill light come from a small invisible "studio": a warm ceiling, a cool window wall,
   and a few bright lamps whose shapes show up as highlights on anything glossy. */
function buildEnvironment() {
  const env = new THREE.Scene();
  const panel = (w, h, color, power, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x2a1d24, side: THREE.BackSide }));
  env.add(room);
  panel(20, 20, 0xffdcae, .9, [0, 5.9, 0], [0, 0, 0]);        // warm ceiling
  panel(20, 12, 0x6f8fe6, .55, [0, 0, -9.9], [0, 0, 0]);      // cool night window
  panel(20, 12, 0xffc890, .5, [0, 0, 9.9], [0, 0, 0]);        // warm room behind the viewer
  panel(20, 12, 0xffb27a, .35, [-9.9, 0, 0], [0, 0, 0]);
  panel(20, 12, 0xff9f8a, .3, [9.9, 0, 0], [0, 0, 0]);
  panel(20, 20, 0x5a3a26, .5, [0, -5.9, 0], [0, 0, 0]);       // wooden bounce from below
  panel(5, 3, 0xfff4e0, 6, [-3, 5, 4], [0, 0, 0]);            // key softbox
  panel(2.2, 2.2, 0xffe2b0, 4.5, [3.5, 4.5, 1], [0, 0, 0]);     // pendant lamp
  panel(1.6, 1.6, 0xbfd4ff, 5, [4, 2.5, -6], [0, 0, 0]);      // moon through the window
  const pm = new THREE.PMREMGenerator(ENG.renderer);
  const rt = pm.fromScene(env, .035);
  ENG.scene.environment = rt.texture;
  ENG.scene.environmentIntensity = .55;
  pm.dispose();
  env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
}

function buildLights() {
  const s = ENG.scene, L = ENG.lights;
  L.key = new THREE.SpotLight(0xffe6c4, 1.95, 0, .62, .85, 0);        // decay 0: brightness does not depend on distance
  L.key.position.set(-1.9, 4.6, 3.4);
  L.key.target.position.set(.1, .1, -.35);
  L.key.castShadow = true;
  L.key.shadow.camera.near = 2; L.key.shadow.camera.far = 11;
  L.key.shadow.bias = -.0004; L.key.shadow.normalBias = .018; L.key.shadow.radius = 3.5;
  s.add(L.key, L.key.target);
  L.rim = new THREE.DirectionalLight(0x9db8ff, 1.5);                  // moonlight from behind: separates heads from the night
  L.rim.position.set(2.6, 3.2, -4.5);
  s.add(L.rim);
  L.fill = new THREE.DirectionalLight(0xffb48a, .5);                  // warm bounce from the right
  L.fill.position.set(3.5, 1.2, 3);
  s.add(L.fill);
  L.pot = new THREE.PointLight(0xff8a3c, 0, 2.6, 2);                  // the stove's glow; the pot code drives it
  L.pot.position.set(0, .12, .2);
  s.add(L.pot);
}

function applyTier() {
  const t = TIERS[ENG.tier], r = ENG.renderer, shadows = t.shadow > 0;
  if (r.shadowMap.enabled !== shadows) {
    r.shadowMap.enabled = shadows;                 // shadows are switched on or off inside every surface's shader
    ENG.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  }
  ENG.lights.key.castShadow = shadows;
  if (shadows) {
    const sh = ENG.lights.key.shadow;
    if (sh.mapSize.x !== t.shadow) { sh.mapSize.set(t.shadow, t.shadow); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  }
  if (ENG.composer) { try { ENG.composer.dispose(); } catch (e) { /* already gone */ } ENG.composer = null; ENG.bloom = null; }
  if (t.bloom && ENG.hdr) {
    try {
      const size = r.getDrawingBufferSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(Math.max(2, size.x), Math.max(2, size.y), { type: THREE.HalfFloatType, samples: Math.min(t.samples, ENG.msaa) });
      const c = new EffectComposer(r, rt);
      c.setPixelRatio(1);                          // the composer is always told the real pixel size
      c.addPass(new RenderPass(ENG.scene, ENG.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), .34, .5, 1.0);
      steadyGlow(bloom);
      c.addPass(bloom);
      c.addPass(new OutputPass());
      ENG.composer = c; ENG.bloom = bloom;
    } catch (e) { ENG.composer = null; ENG.bloom = null; }
  }
}

/* the glow looks only at a tamed copy of the picture: a soft edge, nothing brighter than GLOW_MAX, and no broken numbers */
function steadyGlow(bloom) {
  if (bloom.highPassUniforms && bloom.highPassUniforms.smoothWidth) bloom.highPassUniforms.smoothWidth.value = GLOW_KNEE;
  const m = bloom.materialHighPassFilter, read = 'vec4 texel = texture2D( tDiffuse, vUv );';
  if (!m || !m.fragmentShader.includes(read)) return;
  m.fragmentShader = m.fragmentShader.replace(read, `${read}
			if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0, 0.0, 0.0, 1.0 );
			texel.rgb = clamp( texel.rgb, 0.0, ${GLOW_MAX.toFixed(1)} );`);
  m.needsUpdate = true;
}

export function setTier(n, draw = true) {
  n = clamp(n, 0, ENG.cap);
  if (n === ENG.tier) return;
  ENG.changes.push({ at: Math.round(performance.now()), from: ENG.tier, to: n, fps: Math.round(ENG.fps) });
  ENG.tier = n; applyTier(); resize(true, draw);
  warm = 0; slow = 0; count = 0; acc = 0;         // measure the new set-up from scratch, after it has settled
}

const _size = new THREE.Vector2();
function resize(force, draw = true) {
  const r = ENG.renderer, el = r.domElement.parentElement || r.domElement;
  const w = Math.max(1, Math.round(el.clientWidth)), h = Math.max(1, Math.round(el.clientHeight));
  if (!force && w === ENG.w && h === ENG.h) return;
  /* tall or wide? Once chosen, the screen has to change shape clearly before the kitchen is rearranged,
     so a panel that is nearly square cannot flip the layout back and forth */
  const ratio = w / h;
  ENG.portrait = ENG.sized ? (ENG.portrait ? ratio < 1.15 : ratio <= .97) : ratio <= 1.05;
  ENG.sized = true; ENG.w = w; ENG.h = h;
  const t = TIERS[ENG.tier], most = t.px * 1e6 * ENG.budget;
  let dpr = Math.min(window.devicePixelRatio || 1, t.dpr);
  if (w * h * dpr * dpr > most) dpr = Math.sqrt(most / (w * h));
  ENG.dpr = dpr * (window.__SK_RES || 1);
  if (r.getPixelRatio() !== ENG.dpr) r.setPixelRatio(ENG.dpr);
  r.getSize(_size); if (_size.x !== w || _size.y !== h) r.setSize(w, h, false);
  if (ENG.composer) { r.getDrawingBufferSize(_size); ENG.composer.setSize(Math.max(2, _size.x), Math.max(2, _size.y)); }
  ENG.camera.aspect = w / h;
  ENG.camera.updateProjectionMatrix();
  for (const f of resizeFns) f(ENG);
  /* giving the canvas a new size empties it: draw at once, or the empty canvas is shown for a frame */
  if (draw && raf && !ENG.lost) renderNow();
}

/* ---------- the camera rig ---------- */
/* A shot says what to look at and how big a box around it must stay in view; the rig works out the distance for
   the screen's shape. oy slides the picture up or down the screen (in half-screens) without changing the view. */
const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3();
export const rig = {
  s: { lx: 0, ly: .4, lz: 0, elev: .38, azim: 0, hw: 1.2, hh: 1, fov: 32, oy: 0 },
  px: 0, py: 0, sx: 0, sy: 0, shake: 0, sway: 1, t: 0,
  set(shot) { Object.assign(this.s, shot); },
  /* glide to another shot */
  go(shot, dur = .9, ease = E.io3) {
    const from = { ...this.s }, to = { ...this.s, ...shot };
    if (ENG.reduced) dur = Math.min(dur, .25);
    return anim(dur, k => { for (const key in to) this.s[key] = lerp(from[key], to[key], k); }, ease);
  },
  bump(amount = 1) { this.shake = Math.min(1.5, this.shake + amount); },
  update(dt) {
    const s = this.s, cam = ENG.camera;
    this.t += dt;
    this.sx += (this.px - this.sx) * Math.min(1, dt * 3); this.sy += (this.py - this.sy) * Math.min(1, dt * 3);
    const calm = ENG.reduced ? 0 : this.sway;
    const az = s.azim + (Math.sin(this.t * .23) * .012 + this.sx * .03) * calm;
    const el = s.elev + (Math.sin(this.t * .31 + 1) * .008 - this.sy * .015) * calm;
    if (cam.fov !== s.fov) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
    const th = Math.tan(THREE.MathUtils.degToRad(s.fov) / 2);
    const d = Math.max(s.hh / th, s.hw / (th * cam.aspect));
    _v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    cam.position.set(s.lx + _v.x * d, s.ly + _v.y * d, s.lz + _v.z * d);
    cam.up.set(0, 1, 0);
    cam.lookAt(s.lx, s.ly, s.lz);
    if (s.oy) {                                   // slide the frame: move camera and target together along the camera's up
      cam.updateMatrixWorld();
      _u.setFromMatrixColumn(cam.matrixWorld, 1).multiplyScalar(-s.oy * d * th);
      cam.position.add(_u);
    }
    if (this.shake > .001) {
      const a = this.shake * .02;
      cam.position.x += (Math.random() - .5) * a; cam.position.y += (Math.random() - .5) * a;
      this.shake *= Math.exp(-dt * 9);
    }
    cam.updateMatrixWorld();
    this.dist = d;
  },
};

/* where a point in the world lands on screen, in CSS pixels of the canvas box */
export function project(v, out = {}) {
  _v.copy(v).project(ENG.camera);
  out.x = (_v.x * .5 + .5) * ENG.w; out.y = (-_v.y * .5 + .5) * ENG.h; out.behind = _v.z > 1;
  return out;
}
/* how many screen pixels one world unit covers at that point */
export function pxPerUnit(v) {
  const d = _r.copy(v).sub(ENG.camera.position).dot(_u.set(0, 0, -1).transformDirection(ENG.camera.matrixWorld));
  return ENG.h / (2 * Math.tan(THREE.MathUtils.degToRad(ENG.camera.fov) / 2) * Math.max(.1, d));
}
/* the point under a screen position on the horizontal plane at height y */
const _ray = new THREE.Raycaster(), _plane = new THREE.Plane(), _ndc = new THREE.Vector2();
export function unproject(x, y, planeY, out = new THREE.Vector3()) {
  _ndc.set((x / ENG.w) * 2 - 1, -(y / ENG.h) * 2 + 1);
  _ray.setFromCamera(_ndc, ENG.camera);
  _plane.set(_u.set(0, 1, 0), -planeY);
  return _ray.ray.intersectPlane(_plane, out) || out.set(0, planeY, 0);
}

/* ---------- pictures of single objects, for recipe cards and the sticker book ---------- */
/* Each picture is drawn on a hidden surface of its own and read back from there. The game canvas is never touched:
   whatever is on screen stays exactly as the last full frame left it. */
const thumbs = new Map();
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
let tScene = null, tCam = null, tCanvas = null, tRT = null, tOut = null, tQuad = null, tPlain = false;
function thumbSurfaces(px) {
  if (!tRT) {
    tRT = new THREE.WebGLRenderTarget(px, px, tPlain ? {} : { type: ENG.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: ENG.msaa });
    tOut = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false });
    /* from the bright, see-through picture to what a screen shows: the same film look as the game, then plain colours with their own transparency */
    tQuad = new FullScreenQuad(new THREE.RawShaderMaterial({
      uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: EXPOSURE } },
      vertexShader: `precision highp float;
        uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
        attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `precision highp float;
        uniform sampler2D tDiffuse;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        varying vec2 vUv;
        void main() {
          vec4 t = texture2D( tDiffuse, vUv );
          float a = clamp( t.a, 0.0, 1.0 );
          vec3 c = a > 0.0005 ? max( t.rgb, 0.0 ) / a : vec3( 0.0 );
          gl_FragColor = sRGBTransferOETF( vec4( ACESFilmicToneMapping( c ), a ) );
        }`,
      depthTest: false, depthWrite: false,
    }));
  }
  if (tRT.width !== px) { tRT.setSize(px, px); tOut.setSize(px, px); }
}
export function thumb(key, make, { size = 200, yaw = .55, pitch = .42, zoom = 1 } = {}) {
  if (thumbs.has(key)) return thumbs.get(key);
  if (ENG.lost) return BLANK;                     // nothing can be drawn right now: an empty picture, and try again next time
  const r = ENG.renderer;
  const keep = { target: r.getRenderTarget(), color: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), shadows: r.shadowMap.enabled, auto: r.autoClear };
  let url = '', obj = null;
  try {
    if (!tScene) {
      tScene = new THREE.Scene();
      const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(-2, 4, 3); tScene.add(k);
      const f = new THREE.DirectionalLight(0xbfd0ff, .9); f.position.set(3, 1, -2); tScene.add(f);
      tCam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50);
      tCanvas = document.createElement('canvas');
    }
    tScene.environment = ENG.scene.environment; tScene.environmentIntensity = .9;
    obj = make();
    tScene.add(obj);
    obj.updateMatrixWorld(true);
    /* measure only what will be drawn (a hidden lid or spoon must not shrink the picture) */
    const box = new THREE.Box3(), part = new THREE.Box3();
    obj.traverseVisible(m => {
      if (!m.geometry) return;
      if (m.isInstancedMesh) { m.computeBoundingBox(); part.copy(m.boundingBox); } else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); part.copy(m.geometry.boundingBox); }
      box.union(part.applyMatrix4(m.matrixWorld));
    });
    if (box.isEmpty()) box.setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    tCam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * 10, c.y + Math.sin(pitch) * 10, c.z + Math.cos(yaw) * Math.cos(pitch) * 10);
    tCam.lookAt(c); tCam.updateMatrixWorld(true);
    /* frame the picture on what the camera really sees of the model, so that long thin things fill it too */
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const inv = tCam.matrixWorldInverse.copy(tCam.matrixWorld).invert(), q = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    const rad = Math.max(x1 - x0, y1 - y0, .01) * .5 / zoom * 1.06, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    tCam.left = mx - rad; tCam.right = mx + rad; tCam.top = my + rad; tCam.bottom = my - rad; tCam.updateProjectionMatrix();
    const px = Math.max(16, Math.round(size)), data = new Uint8Array(px * px * 4);
    r.shadowMap.enabled = false; r.autoClear = true;
    r.setClearColor(0x000000, 0);
    for (let attempt = 0; attempt < 2; attempt++) {
      thumbSurfaces(px);
      r.setRenderTarget(tRT); r.render(tScene, tCam);
      tQuad.material.uniforms.tDiffuse.value = tRT.texture;
      r.setRenderTarget(tOut); tQuad.render(r);
      r.readRenderTargetPixels(tOut, 0, 0, px, px, data);
      let seen = 0; for (let i = 3; i < data.length && !seen; i += 28) seen = data[i];
      if (seen) break;
      /* nothing arrived: this chip cannot draw on the fine surface. Use the plainest kind from now on. */
      if (tPlain || attempt) throw new Error('no picture');
      tPlain = true; tRT.dispose(); tOut.dispose(); tRT = null; tOut = null;
    }
    tCanvas.width = tCanvas.height = px;
    const g = tCanvas.getContext('2d'), img = g.createImageData(px, px), row = px * 4;
    for (let y = 0; y < px; y++) img.data.set(data.subarray((px - 1 - y) * row, (px - y) * row), y * row);   // the read-back is bottom row first
    g.putImageData(img, 0, 0);
    url = tCanvas.toDataURL('image/png');
  } catch (e) { url = ''; }
  r.shadowMap.enabled = keep.shadows; r.autoClear = keep.auto;
  r.setClearColor(keep.color, keep.alpha); r.setRenderTarget(keep.target);
  if (obj && tScene) tScene.remove(obj);
  if (!url || ENG.lost) return BLANK;             // do not remember a picture that could not be made
  thumbs.set(key, url);
  return url;
}

/* ---------- the frame loop ---------- */
let last = 0, raf = 0, wasHidden = false, stalls = 0, pending = -1;
function frame(ms) {
  raf = requestAnimationFrame(frame);
  let dt = (ms - last) / 1000; last = ms;
  if (!(dt > 0)) dt = 0;
  if (dt > 2.5) {                                 // the tab was asleep; or, three times in a row while in view, this quality is hopeless here
    if (!wasHidden && ++stalls >= 3 && canAdapt()) pending = 0;
    dt = wasHidden ? 0 : .1;
  } else stalls = 0;
  wasHidden = false;
  if (ENG.lost) return;
  /* a change of quality happens here, before the frame is drawn, so the new set-up is on screen at once */
  if (pending >= 0) { const to = pending; pending = -1; stalls = 0; if (canAdapt()) setTier(to, false); }
  step(dt);
  rig.update(TIME.dt);
  for (const f of preFns) f(TIME.dt);
  if (ENG.composer) ENG.composer.render(); else ENG.renderer.render(ENG.scene, ENG.camera);
  watch(dt);
}
/* Drop a quality tier when the device cannot keep up; never climb back, so it cannot flip-flop.
   "Cannot keep up" means clearly under 30 pictures a second: phones that are saving power, and browsers that pace a
   page shown inside another page, draw exactly 30, and that is not the device struggling.
   The pace is the typical (median) frame of the last few seconds, so a few long frames in a row (pictures being
   made, surfaces seen for the first time) never count as a slow device. */
const SLOW = 1 / 25, WINDOW = 2.5, times = new Float32Array(512);
let warm = 0, acc = 0, count = 0, slow = 0;
const canAdapt = () => ENG.auto && window.__SK_TIER === undefined && !ENG.software && ENG.tier > 0;
function watch(dt) {
  if (!(dt > 0)) return;
  warm += dt; if (warm < 3) return;
  acc += dt; if (count < times.length) times[count++] = dt;
  if (!(acc >= 6 || (acc >= WINDOW && count >= 12))) return;
  const typical = times.slice(0, count).sort()[count >> 1];
  ENG.fps = 1 / typical; acc = 0; count = 0;
  if (!canAdapt() || typical <= SLOW) { slow = 0; return; }
  if (typical > 1 / 12 || ++slow >= 2) pending = typical > 1 / 6 ? 0 : ENG.tier - 1;        // very slow: act on the first measurement
}
export function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
export function stop() { cancelAnimationFrame(raf); raf = 0; }
/* draw one frame right now (after a change of size, by tests, and before the first screenshot) */
export function renderNow() {
  if (ENG.lost) return;
  rig.update(0);
  for (const f of preFns) f(0);
  if (ENG.composer) ENG.composer.render(); else ENG.renderer.render(ENG.scene, ENG.camera);
}
export { THREE, tween };
