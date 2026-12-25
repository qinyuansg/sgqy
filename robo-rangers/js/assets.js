// ─────────────────────────────────────────────────────────────
// assets — the Sunwake art pack: seven glTF models and four
// recorded sounds. Models are loaded once, then "baked" for this
// renderer: every primitive of a node is merged into one mesh and
// the source PBR values (colour, metalness, roughness, emissive)
// ride along as vertex attributes, so a 33-material tower costs
// two draw calls instead of thirty-three.
//
// Nothing here is required to play: if a file fails to load the
// game keeps its built-in procedural shapes.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { GFX } from './gfx.js';

export const MODEL_FILES = ['Pip', 'BubbleCaster', 'SunLock', 'Splash', 'Beacon', 'Pier', 'ShellTower'];
export const SOUND_FILES = ['Launch', 'Impact', 'Unlock', 'Pip'];

/** models: name → { scene, clips, parser } · sounds: name → ArrayBuffer (decoded later by the audio engine) */
export const ASSETS = { models: {}, sounds: {}, missing: [], loaded: false };
export const has = (name) => !!ASSETS.models[name];

// shared by every pack material
const U = { glow: { value: 2.2 }, metal: { value: 1 } };
const mats = new Map();

/** teach a standard material to read metalness / roughness / emissive per vertex */
function hook(m, tint, glowK) {
  m.userData.tint = tint; m.userData.glowK = glowK;
  m.customProgramCacheKey = () => 'sunwake-pack';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPackGlow = U.glow; sh.uniforms.uPackMetal = U.metal; sh.uniforms.uPackTint = tint; sh.uniforms.uPackK = glowK; sh.uniforms.uWetG = GFX.u.wet;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aEmi; attribute vec2 aPbr; varying vec3 vEmi; varying vec2 vPbr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmi = aEmi; vPbr = aPbr;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEmi; varying vec2 vPbr; uniform float uPackGlow; uniform float uPackMetal; uniform float uPackK; uniform vec3 uPackTint; uniform float uWetG;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vPbr.y, vPbr.y * 0.55, uWetG * 0.6), 0.045, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.x * uPackMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmi * uPackTint * (uPackGlow * uPackK);');
  };
  return m;
}

/** shared PBR material for pack models. tintable ones are unique (weapon element colours, glass) */
export function packMat(o = {}) {
  const key = `${o.ds ? 'D' : 'S'}${o.blend ? 'T' : 'O'}`;
  if (!o.tintable && mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 1,
    side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!o.blend, opacity: o.opacity ?? 1, depthWrite: !o.blend,
  });
  hook(m, { value: new THREE.Color(1, 1, 1) }, { value: 1 });
  if (!o.tintable) mats.set(key, m);
  return m;
}
/** an independent copy of a tintable material */
function ownMat(a) {
  const tint = { value: a.userData.tint.value.clone() }, glowK = { value: a.userData.glowK.value };
  const c = a.clone(); c.userData = {};
  return hook(c, tint, glowK);
}

const _c = new THREE.Color();
/** one primitive → a geometry that carries only what packMat needs */
function primGeo(mesh, recolor) {
  const src = mesh.geometry, mat = mesh.material, n = src.attributes.position.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position.clone());
  if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal.clone());
  else { const t = src.clone(); t.computeVertexNormals(); g.setAttribute('normal', t.attributes.normal); }
  const col = new Float32Array(n * 3), emi = new Float32Array(n * 3), pbr = new Float32Array(n * 2);
  let base = mat.color, em = mat.emissive, ei = mat.emissiveIntensity ?? 1, metal = mat.metalness ?? 0, rough = mat.roughness ?? 1;
  const rc = recolor && recolor[mat.name];
  if (rc) { if (rc.color !== undefined) base = new THREE.Color(rc.color); if (rc.emissive !== undefined) { em = new THREE.Color(rc.emissive); ei = rc.gain ?? 1; } if (rc.metal !== undefined) metal = rc.metal; if (rc.rough !== undefined) rough = rc.rough; }
  const vc = src.attributes.color;
  for (let i = 0; i < n; i++) {
    let r = base.r, gg = base.g, b = base.b;
    if (vc) { r *= vc.getX(i); gg *= vc.getY(i); b *= vc.getZ(i); }
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
    emi[i * 3] = em.r * ei; emi[i * 3 + 1] = em.g * ei; emi[i * 3 + 2] = em.b * ei;
    pbr[i * 2] = metal; pbr[i * 2 + 1] = rough;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aEmi', new THREE.BufferAttribute(emi, 3));
  g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 2));
  if (src.index) g.setIndex(src.index.clone());
  else { const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  return g;
}

/**
 * Merge the primitives of every node. Node objects (and their names, which the animation clips
 * address) are kept; only the per-material meshes underneath are replaced.
 * opt.recolor: { 'material name': { color, emissive, gain, metal, rough } }
 * opt.part:    (materialName) => '' | 'A' | 'E' … parts with a letter get their own tintable material
 *              (shared by every node of this template); see inst.parts
 */
function bake(root, parser, opt = {}) {
  const assoc = (o) => parser.associations.get(o);
  const isPrim = (o) => { const a = assoc(o); return o.isMesh && a && a.primitives !== undefined && a.nodes === undefined; };
  const nodes = []; root.traverse((o) => { if (!isPrim(o)) nodes.push(o); });
  const parts = {};
  for (const node of nodes) {
    const prims = node.isMesh ? [node] : node.children.filter(isPrim);
    if (!prims.length) continue;
    const buckets = new Map();
    for (const p of prims) {
      const m = p.material, part = (opt.part && opt.part(m.name)) || (m.transparent ? 'T' : '');
      const key = (m.transparent ? 'T' : 'O') + (m.side === THREE.DoubleSide ? 'D' : 'S') + part;
      if (!buckets.has(key)) buckets.set(key, { list: [], blend: m.transparent, ds: m.side === THREE.DoubleSide, opacity: m.opacity, part });
      buckets.get(key).list.push(primGeo(p, opt.recolor));
    }
    const made = [];
    for (const [key, b] of buckets) {
      const geo = b.list.length > 1 ? mergeGeometries(b.list, false) : b.list[0];
      for (const g of b.list) if (g !== geo) g.dispose();
      let mat;
      if (b.part) mat = parts[b.part] || (parts[b.part] = packMat({ ds: b.ds, blend: b.blend, opacity: b.blend ? Math.min(1, b.opacity * (opt.glass ?? 2.2)) : 1, tintable: true }));
      else mat = packMat({ ds: b.ds });
      made.push({ geo, mat, key, blend: b.blend });
    }
    if (node.isMesh) {
      // a single-primitive node is itself the mesh
      node.geometry = made[0].geo; node.material = made[0].mat; node.userData.bucket = made[0].key;
      node.castShadow = !made[0].blend; node.receiveShadow = !made[0].blend; if (made[0].blend) node.renderOrder = 3;
    } else {
      for (const p of prims) node.remove(p);
      for (const m of made) {
        const mesh = new THREE.Mesh(m.geo, m.mat); mesh.name = `${node.name}__${m.key}`; mesh.userData.bucket = m.key;
        mesh.castShadow = !m.blend; mesh.receiveShadow = !m.blend; if (m.blend) mesh.renderOrder = 3;
        node.add(mesh);
      }
    }
  }
  root.userData.parts = parts;
  return root;
}

/** collapse a static model into one mesh per material bucket (world transforms baked in) */
export function flatten(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const key = o.userData.bucket || 'OS';
    if (!buckets.has(key)) buckets.set(key, { list: [], mat: o.material });
    buckets.get(key).list.push(g);
  });
  const out = new THREE.Group(); out.name = root.name;
  for (const [key, b] of buckets) {
    const geo = b.list.length > 1 ? mergeGeometries(b.list, false) : b.list[0];
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, b.mat); mesh.name = `${root.name}__${key}`;
    mesh.castShadow = !b.mat.transparent; mesh.receiveShadow = !b.mat.transparent;
    out.add(mesh);
  }
  return out;
}

// Some hosts serve .glb files only to signed-in visitors. The same models are kept as base64 in one JS module, loaded on demand.
let packed = null;
async function fromPack(base, name) {
  packed = packed || import(new URL(`${base}models.pack.js`, document.baseURI).href).then((m) => m.default);
  const b64 = (await packed)[name];
  if (!b64) throw new Error(`${name} is not in models.pack.js`);
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
async function loadModel(loader, base, name) {
  let buf;
  try {
    const res = await fetch(`${base}models/${name}.glb`);
    if (!res.ok) throw new Error(`${name}.glb ${res.status}`);
    buf = await res.arrayBuffer();
    if (new DataView(buf).getUint32(0, true) !== 0x46546c67) throw new Error(`${name}.glb is not a glTF binary`);      // 'glTF': an error page, not the model
  } catch { buf = await fromPack(base, name); }
  const gltf = await new Promise((ok, bad) => loader.parse(buf, '', ok, bad));
  const clips = {}; for (const c of gltf.animations) clips[c.name] = c;
  return { gltf, clips };
}

/** load everything (called once at boot). Never rejects. */
export async function loadAssets(base = './assets/sunwake/', onProgress) {
  U.glow.value = GFX.hdr ? 2.2 : 1.15;
  U.metal.value = GFX.tier.env ? 1 : 0.18;
  const loader = new GLTFLoader();
  const total = MODEL_FILES.length + SOUND_FILES.length; let done = 0;
  const tick = () => { done++; if (onProgress) onProgress(done / total); };
  const jobs = [];
  for (const name of MODEL_FILES) {
    jobs.push(loadModel(loader, base, name).then(({ gltf, clips }) => {
      ASSETS.models[name] = { raw: gltf.scene, parser: gltf.parser, clips, baked: {} };
    }).catch((e) => { ASSETS.missing.push(name); console.warn('[assets] model not loaded:', name, e && e.message); }).then(tick));
  }
  for (const name of SOUND_FILES) {
    jobs.push(fetch(`${base}audio/${name}.wav`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((buf) => { ASSETS.sounds[name] = buf; })
      .catch((e) => { ASSETS.missing.push(name + '.wav'); console.warn('[assets] sound not loaded:', name, e && e.message); }).then(tick));
  }
  await Promise.all(jobs);
  ASSETS.loaded = true;
  return ASSETS;
}

/** the baked template of a model (cached per variant) */
function template(name, variant = 'default', opt) {
  const m = ASSETS.models[name]; if (!m) return null;
  if (!m.baked[variant]) {
    // GLTFLoader objects are baked in place the first time; later variants re-parse from a clone of the raw tree
    const src = m.raw.clone(true);
    // clone() makes new objects, so carry the primitive/node associations across by walking both trees together
    const a = [], b = []; m.raw.traverse((o) => a.push(o)); src.traverse((o) => b.push(o));
    const parser = { associations: new Map() };
    for (let i = 0; i < a.length; i++) { const as = m.parser.associations.get(a[i]); if (as) parser.associations.set(b[i], as); }
    m.baked[variant] = bake(src, parser, opt);
  }
  return m.baked[variant];
}

/**
 * A fresh, animatable copy of a model.
 * → { root, mixer, actions: {clipName: AnimationAction}, parts: {letter: material}, play(name, opts), update(dt) }
 * opt.variant + opt.recolor / opt.part make a recoloured version; opt.own gives this copy its own tintable materials.
 */
export function spawn(name, opt = {}) {
  const tpl = template(name, opt.variant, opt);
  if (!tpl) return null;
  const root = tpl.clone(true);
  let parts = tpl.userData.parts || {};
  if (opt.own) {
    // this copy gets its own tintable materials (so two instances can be coloured differently)
    const map = new Map(), mine = {};
    for (const k in parts) { mine[k] = ownMat(parts[k]); map.set(parts[k], mine[k]); }
    root.traverse((o) => { if (o.isMesh && map.has(o.material)) o.material = map.get(o.material); });
    parts = mine;
  }
  const clips = ASSETS.models[name].clips, mixer = new THREE.AnimationMixer(root), actions = {};
  for (const k in clips) actions[k] = mixer.clipAction(clips[k]);
  const inst = {
    name, root, mixer, actions, parts, current: null,
    /** cross-fade to a clip. o: { loop=true, fade=0.2, speed=1, hold=false } */
    play(clip, o = {}) {
      const a = actions[clip]; if (!a) return null;
      a.reset(); a.timeScale = o.speed ?? 1;
      a.setLoop(o.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!o.hold;
      a.enabled = true; a.setEffectiveWeight(1);
      const prev = inst.current;
      if (prev && prev !== a && (o.fade ?? 0.2) > 0) { a.play(); prev.crossFadeTo(a, o.fade ?? 0.2, false); }
      else { if (prev && prev !== a) prev.stop(); a.play(); }
      inst.current = a;
      return a;
    },
    update(dt) { mixer.update(dt); },
    node(n) { return root.getObjectByName(n) || root.getObjectByName(n.replace(/[.\s]/g, '')); },
  };
  return inst;
}
/** a static model collapsed to its fewest meshes (shared geometry: clone the group to place it again) */
export function staticModel(name) {
  const m = ASSETS.models[name]; if (!m) return null;
  if (!m.flat) m.flat = flatten(template(name).clone(true));
  return m.flat;
}

/** axis-aligned size of a model in its own space, metres */
export function sizeOf(name) {
  const tpl = template(name); if (!tpl) return null;
  return new THREE.Box3().setFromObject(tpl).getSize(new THREE.Vector3());
}
