// ─────────────────────────────────────────────────────────────
// gfx — graphics tiers, shared GPU resources (noise, detail and
// terrain textures), shared shader uniforms and the PBR material
// helpers every model uses.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';

export const TIERS = {
  // pr: max pixel ratio · scale: internal render scale · tex: terrain texture size
  low:   { pr: 1,    scale: 0.85, post: false, bloom: 0, fxaa: false, rays: false, shadow: 0,    tex: 512,  grass: 0,    detail: 0.5,  far: 520,  env: false, clouds: 2, water: 0, aniso: 1 },
  med:   { pr: 1.25, scale: 1,    post: true,  bloom: 4, fxaa: false, rays: false, shadow: 1024, tex: 512,  grass: 0.45, detail: 0.75, far: 800,  env: true,  clouds: 3, water: 1, aniso: 2 },
  high:  { pr: 1.5,  scale: 1,    post: true,  bloom: 5, fxaa: true,  rays: true,  shadow: 2048, tex: 1024, grass: 1,    detail: 1,    far: 1200, env: true,  clouds: 4, water: 2, aniso: 8 },
  ultra: { pr: 2,    scale: 1,    post: true,  bloom: 6, fxaa: true,  rays: true,  shadow: 4096, tex: 1024, grass: 1.5,  detail: 1.25, far: 1500, env: true,  clouds: 5, water: 2, aniso: 16 },
};

/** shared state: one object so every module sees the same tier and uniforms */
export const GFX = {
  tier: TIERS.high, name: 'high', hdr: true,
  glow: 2.6,                                   // HDR gain on emissive / unlit "glow" materials
  u: {
    time: { value: 0 },
    wind: { value: new THREE.Vector4(1, 0, 0.35, 0) },      // xy = direction, z = strength, w = gust phase
    wet: { value: 0 },                                       // 0 dry … 1 soaked
    snow: { value: 0 },
    camPos: { value: new THREE.Vector3() },
    sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    sunCol: { value: new THREE.Color(1, 1, 1) },
    skyCol: { value: new THREE.Color(0.5, 0.7, 1) },         // horizon colour (linear)
    zenCol: { value: new THREE.Color(0.2, 0.4, 0.9) },
    flash: { value: 0 },                                     // lightning
    detail: { value: null },
    noise: { value: null },
  },
  tex: {},
  onProgress: null,
};

// ---------- tileable noise ----------
function hash2(ix, iy, seed, period) {
  ix = ((ix % period) + period) % period; iy = ((iy % period) + period) % period;
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function tnoise(x, y, seed, period) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed, period), b = hash2(ix + 1, iy, seed, period), c = hash2(ix, iy + 1, seed, period), d = hash2(ix + 1, iy + 1, seed, period);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function tfbm(u, v, seed, base, oct) {
  let s = 0, amp = 0.5, n = 0, f = base;
  for (let i = 0; i < oct; i++) { s += tnoise(u * f, v * f, seed + i * 17, f) * amp; n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}

function makeNoise(size = 256) {
  // R: soft fbm · G: second fbm · B: fine grain · A: cellular-ish ridges
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    d[i] = tfbm(u, v, 1, 4, 6) * 255;
    d[i + 1] = tfbm(u, v, 7, 8, 5) * 255;
    d[i + 2] = tfbm(u, v, 13, 32, 3) * 255;
    d[i + 3] = (1 - Math.abs(tfbm(u, v, 23, 6, 5) * 2 - 1)) * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

function makeDetail(size = 256) {
  // RG: normal.xy · B: height · A: roughness / tone variation. Generic surface grain for models.
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    h[y * size + x] = tfbm(u, v, 31, 5, 5) * 0.8 + tfbm(u, v, 47, 24, 2) * 0.2;
  }
  const d = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9;
    d[i] = Math.max(0, Math.min(255, (0.5 - dx) * 255)); d[i + 1] = Math.max(0, Math.min(255, (0.5 - dy) * 255));
    d[i + 2] = h[y * size + x] * 255;
    d[i + 3] = tfbm(x / size, y / size, 71, 3, 5) * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ---------- terrain texture arrays ----------
export const LAYERS = ['grass', 'forest', 'sand', 'rock', 'snow', 'mesa', 'dry', 'basalt', 'mud', 'moon', 'moss'];
export const LAYER = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
export const EXTRA_TEX = ['bark', 'metal', 'concrete'];

function loadImage(url) {
  return new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = url;
  });
}
function pixels(img, size, fallback) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (img) ctx.drawImage(img, 0, 0, size, size);
  else { ctx.fillStyle = fallback; ctx.fillRect(0, 0, size, size); }
  try { return ctx.getImageData(0, 0, size, size).data; } catch { return pixels(null, size, fallback); }   // unreadable image: flat colour
}
const FALLBACK = { grass: '#5d7a3a', forest: '#5a4a2a', sand: '#c9b88e', rock: '#8a8782', snow: '#e8eef5', mesa: '#a3603a', dry: '#c2a078', basalt: '#2a2624', mud: '#4d3f2a', moon: '#8d8a84', moss: '#4a5a22' };

/** load every texture the world needs. Never rejects: missing files fall back to flat colours. */
export async function loadTextures(base = './assets/tex/') {
  const size = GFX.tier.tex, n = LAYERS.length;
  let done = 0; const total = (n + EXTRA_TEX.length) * 2;
  const tick = () => { done++; if (GFX.onProgress) GFX.onProgress(done / total); };
  const get = (name) => loadImage(base + name).then((im) => { tick(); return im; });
  const [la, ln, ea, en] = await Promise.all([
    Promise.all(LAYERS.map((l) => get(l + '_a.jpg'))), Promise.all(LAYERS.map((l) => get(l + '_n.jpg'))),
    Promise.all(EXTRA_TEX.map((l) => get(l + '_a.jpg'))), Promise.all(EXTRA_TEX.map((l) => get(l + '_n.jpg'))),
  ]);
  const A = new Uint8Array(size * size * 4 * n), N = new Uint8Array(size * size * 4 * n);
  const avg = [];
  for (let i = 0; i < n; i++) {
    const pa = pixels(la[i], size, FALLBACK[LAYERS[i]]);
    A.set(pa, i * size * size * 4);
    N.set(pixels(ln[i], size, '#8080d8'), i * size * size * 4);
    let r = 0, g = 0, b = 0; for (let k = 0; k < pa.length; k += 64) { r += pa[k]; g += pa[k + 1]; b += pa[k + 2]; }
    const c = pa.length / 64; avg.push([r / c / 255, g / c / 255, b / c / 255]);
  }
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, size, size, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = GFX.tier.aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  GFX.tex.terrainA = mk(A, true); GFX.tex.terrainN = mk(N, false);
  GFX.tex.layerAvg = avg;                                   // sRGB mean colour per layer (used by the minimap)
  EXTRA_TEX.forEach((name, i) => {
    const mk2 = (img, srgb, fb) => {
      let t;
      if (img) { t = new THREE.Texture(img); } else { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = fb; x.fillRect(0, 0, 4, 4); t = new THREE.CanvasTexture(c); }
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = GFX.tier.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      return t;
    };
    GFX.tex[name + 'A'] = mk2(ea[i], true, '#666'); GFX.tex[name + 'N'] = mk2(en[i], false, '#8080b0');
  });
}

export function initGfx(tierName, renderer) {
  GFX.name = tierName; GFX.tier = TIERS[tierName];
  const gl = renderer.getContext();
  const canHdr = renderer.capabilities.isWebGL2 && (!!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'));
  GFX.hdr = GFX.tier.post && canHdr;
  if (!GFX.hdr) GFX.glow = 1.35;
  GFX.tier.aniso = Math.min(GFX.tier.aniso, renderer.capabilities.getMaxAnisotropy());
  GFX.u.noise.value = GFX.tex.noise = makeNoise(256);
  GFX.u.detail.value = GFX.tex.detail = makeDetail(256);
  for (const m of glowMats) m.color.setScalar(GFX.glow * m.userData.gain);
  if (!GFX.tier.env) for (const m of pbrMats) dull(m);
  GFX.ready = true;
}
const pbrMats = [];
function dull(m) { if (m.metalness > 0.2) { m.metalness = 0.12; m.roughness = Math.max(0.3, m.roughness); } }

// ---------- material helpers ----------
const glowMats = [];
/** unlit material whose colour is boosted so it blooms */
export function glowMat(o = {}) {
  const { gain, ...rest } = o;
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, ...rest });
  m.userData.gain = o.gain ?? 1;
  m.color.setScalar(GFX.glow * m.userData.gain);
  glowMats.push(m);
  return m;
}

/**
 * Add object-space triplanar surface grain (bump + roughness + tone variation) to a standard material,
 * plus optional extras: rim light, wind sway, slime wobble.
 * o: { scale, bump, rough, tone, rim:[r,g,b,power], wobble }
 */
export function detailed(mat, o = {}) {
  const scale = o.scale ?? 2.4, bump = o.bump ?? 0.5, rough = o.rough ?? 0.25, tone = o.tone ?? 0.14;
  mat.userData.detail = { scale, bump, rough, tone };
  const key = `d${scale}|${bump}|${rough}|${tone}|${o.rim ? o.rim.join(',') : ''}|${o.wobble || 0}|${o.wet ? 1 : 0}`;
  mat.customProgramCacheKey = () => key + (GFX.tier.post ? 'p' : 'n');
  mat.onBeforeCompile = (sh) => {
    if (!GFX.tier.post) return;
    sh.uniforms.uDetail = GFX.u.detail; sh.uniforms.uTime = GFX.u.time; sh.uniforms.uWetG = GFX.u.wet;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOP = position; vON = normal;
        ${o.wobble ? `{ float w = ${o.wobble.toFixed(3)}; transformed += normal * (sin(uTime*3.1 + position.y*2.3 + position.x*1.7) * 0.5 + sin(uTime*2.3 + position.z*2.9) * 0.5) * w; }` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D uDetail; uniform float uWetG;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 dBw = pow(abs(vON), vec3(4.0)); dBw /= (dBw.x + dBw.y + dBw.z + 1e-5);
        vec4 dTex = texture2D(uDetail, vOP.zy * ${scale.toFixed(3)}) * dBw.x + texture2D(uDetail, vOP.xz * ${scale.toFixed(3)}) * dBw.y + texture2D(uDetail, vOP.xy * ${scale.toFixed(3)}) * dBw.z;
        diffuseColor.rgb *= 1.0 + (dTex.a - 0.5) * ${(tone * 2).toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (dTex.b - 0.5) * ${(rough * 2).toFixed(3)}, 0.04, 1.0);
        ${o.wet ? 'roughnessFactor = mix(roughnessFactor, 0.12, uWetG * 0.7);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float dH = dTex.b * ${(bump * 0.012).toFixed(5)};
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(dH) * r1 + dFdy(dH) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${o.rim ? `{ float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), ${(o.rim[3] ?? 2.5).toFixed(2)}); totalEmissiveRadiance += vec3(${o.rim[0].toFixed(3)}, ${o.rim[1].toFixed(3)}, ${o.rim[2].toFixed(3)}) * rim; }` : ''}`);
  };
  return mat;
}

/** standard PBR material with vertex colours and surface grain */
export function pbr(o = {}, d = {}) {
  const { detail = true, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, ...rest });
  pbrMats.push(m);
  if (GFX.ready && !GFX.tier.env) dull(m);
  return detail ? detailed(m, d) : m;
}

/** small procedural canvas texture helper */
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = GFX.tier.aniso;
  return t;
}
