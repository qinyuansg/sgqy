/* Starlight Kitchen: the 3D engine. One WebGL renderer, a lighting rig that looks like a warm kitchen at night,
   a camera that frames shots to fit any screen shape, and a frame loop that keeps the game clock. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { step, TIME, E, tween, anim, clamp, lerp } from './anim.js';

export const ENG = {
  renderer: null, scene: null, camera: null, composer: null, bloom: null,
  tier: 2, w: 1, h: 1, portrait: true, reduced: false, software: false,
  lights: {}, fps: 60, ready: false, auto: true,
};

const resizeFns = new Set(), preFns = new Set();
export const onResize = fn => { resizeFns.add(fn); return () => resizeFns.delete(fn); };
export const beforeRender = fn => { preFns.add(fn); return () => preFns.delete(fn); };

/* quality tiers: 2 = everything, 1 = lighter post-processing and shadows, 0 = no post-processing at all */
const TIERS = [
  { dpr: 1, shadow: 0, bloom: false, samples: 0 },
  { dpr: 1.5, shadow: 1024, bloom: true, samples: 0 },
  { dpr: 2, shadow: 2048, bloom: true, samples: 4 },
];

function pickTier(gl) {
  const forced = window.__SK_TIER;
  if (forced === 0 || forced === 1 || forced === 2) return forced;
  let name = '';
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { /* hidden */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) { ENG.software = true; return 0; }
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  if (android) return mem >= 6 && cores >= 8 ? 1 : (mem <= 2 ? 0 : 1);
  if (ios) return 2;
  return cores >= 4 ? 2 : 1;
}

export function createEngine(canvas) {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('webgl2-unavailable');
  ENG.tier = pickTier(probe);
  try { probe.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { /* best effort */ }
  ENG.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: ENG.tier === 0, alpha: true, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = TIERS[ENG.tier].shadow > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x0b1030, 1);
  ENG.renderer = renderer;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1b2350, .016);
  ENG.scene = scene;

  const camera = new THREE.PerspectiveCamera(32, 1, .1, 120);
  ENG.camera = camera;

  buildEnvironment();
  buildLights();
  applyTier();
  resize();
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas.parentElement || canvas);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { rig.px = (e.clientX / window.innerWidth) * 2 - 1; rig.py = (e.clientY / window.innerHeight) * 2 - 1; }
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ENG.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { ENG.lost = false; buildEnvironment(); });
  ENG.ready = true;
  return ENG;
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
  const t = TIERS[ENG.tier], r = ENG.renderer;
  ENG.dpr = Math.min(window.devicePixelRatio || 1, t.dpr) * (window.__SK_RES || 1);
  r.setPixelRatio(ENG.dpr);
  r.shadowMap.enabled = t.shadow > 0;
  if (t.shadow > 0) {
    const sh = ENG.lights.key.shadow;
    if (sh.mapSize.x !== t.shadow) { sh.mapSize.set(t.shadow, t.shadow); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  }
  ENG.lights.key.castShadow = t.shadow > 0;
  if (ENG.composer) { ENG.composer.dispose?.(); ENG.composer = null; ENG.bloom = null; }
  if (t.bloom) {
    try {
      const size = r.getDrawingBufferSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(Math.max(2, size.x), Math.max(2, size.y), { type: THREE.HalfFloatType, samples: t.samples });
      const c = new EffectComposer(r, rt);
      c.addPass(new RenderPass(ENG.scene, ENG.camera));
      ENG.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), .34, .5, 1.0);
      c.addPass(ENG.bloom);
      c.addPass(new OutputPass());
      ENG.composer = c;
    } catch (e) { ENG.composer = null; ENG.bloom = null; }
  }
  ENG.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
}

export function setTier(n) {
  n = clamp(n, 0, 2);
  if (n === ENG.tier) return;
  ENG.tier = n; applyTier(); resize(true);
}

function resize(force) {
  const r = ENG.renderer, el = r.domElement.parentElement || r.domElement;
  const w = Math.max(1, Math.round(el.clientWidth)), h = Math.max(1, Math.round(el.clientHeight));
  if (!force && w === ENG.w && h === ENG.h) return;
  ENG.w = w; ENG.h = h; ENG.portrait = w / h <= 1.05;
  r.setPixelRatio(ENG.dpr);
  r.setSize(w, h, false);
  if (ENG.composer) { ENG.composer.setPixelRatio(ENG.dpr); ENG.composer.setSize(w, h); }
  ENG.camera.aspect = w / h;
  ENG.camera.updateProjectionMatrix();
  for (const f of resizeFns) f(ENG);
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
const thumbs = new Map();
let tScene = null, tCam = null, tCanvas = null;
export function thumb(key, make, { size = 200, yaw = .55, pitch = .42, zoom = 1 } = {}) {
  if (thumbs.has(key)) return thumbs.get(key);
  const r = ENG.renderer;
  let url = '';
  try {
    if (!tScene) {
      tScene = new THREE.Scene();
      const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(-2, 4, 3); tScene.add(k);
      const f = new THREE.DirectionalLight(0xbfd0ff, .9); f.position.set(3, 1, -2); tScene.add(f);
      tCam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50);
      tCanvas = document.createElement('canvas');
    }
    tScene.environment = ENG.scene.environment; tScene.environmentIntensity = .9;
    const obj = make();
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
    const pr = r.getPixelRatio(), buf = r.getDrawingBufferSize(new THREE.Vector2());
    const px = Math.min(size, buf.x, buf.y), vs = px / pr;
    const oldTarget = r.getRenderTarget(), oldColor = r.getClearColor(new THREE.Color()), oldAlpha = r.getClearAlpha();
    r.setRenderTarget(null);
    r.setViewport(0, 0, vs, vs); r.setScissor(0, 0, vs, vs); r.setScissorTest(true);
    r.setClearColor(0x000000, 0); r.clear();
    const sm = r.shadowMap.enabled; r.shadowMap.enabled = false;
    r.render(tScene, tCam);
    r.shadowMap.enabled = sm;
    tCanvas.width = tCanvas.height = px;
    const g = tCanvas.getContext('2d');
    g.clearRect(0, 0, px, px);
    g.drawImage(r.domElement, 0, r.domElement.height - px, px, px, 0, 0, px, px);
    url = tCanvas.toDataURL('image/png');
    r.setScissorTest(false); r.setViewport(0, 0, ENG.w, ENG.h);
    r.setClearColor(oldColor, oldAlpha); r.setRenderTarget(oldTarget);
    tScene.remove(obj);
  } catch (e) { url = ''; }
  thumbs.set(key, url);
  return url;
}

/* ---------- the frame loop ---------- */
let last = 0, raf = 0, slow = 0, acc = 0, n = 0, warm = 0;
function frame(ms) {
  raf = requestAnimationFrame(frame);
  let dt = (ms - last) / 1000; last = ms;
  if (!(dt > 0) || dt > 2.5) dt = 0;              // first frame, or the tab was asleep
  if (ENG.lost) return;
  step(dt);
  rig.update(TIME.dt);
  for (const f of preFns) f(TIME.dt);
  if (ENG.composer) ENG.composer.render(); else ENG.renderer.render(ENG.scene, ENG.camera);
  watch(dt);
}
/* drop a quality tier when the device cannot keep up; never climb back, so it cannot flip-flop */
function watch(dt) {
  if (dt <= 0 || !ENG.auto || window.__SK_TIER !== undefined || ENG.software) return;
  warm += dt; if (warm < 3) return;
  acc += dt; n++;
  if (n < 90) return;
  const avg = acc / n; ENG.fps = 1 / avg; acc = 0; n = 0;
  if (avg > 1 / 31) { if (++slow >= 2 && ENG.tier > 0) { slow = 0; warm = 0; setTier(ENG.tier - 1); } } else slow = 0;
}
export function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
export function stop() { cancelAnimationFrame(raf); raf = 0; }
/* draw one frame right now (used by tests and before the first screenshot) */
export function renderNow() {
  rig.update(0);
  for (const f of preFns) f(0);
  if (ENG.composer) ENG.composer.render(); else ENG.renderer.render(ENG.scene, ENG.camera);
}
export { THREE, tween };
