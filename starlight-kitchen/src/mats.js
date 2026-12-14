/* Starlight Kitchen: materials. Everything in the kitchen is a well-made toy seen under real light:
   plush fabric with a fuzzy sheen, glossy enamel, brushed metal, varnished wood. */
import * as THREE from 'three';

export const PAL = {
  night: 0x141a3a, cream: 0xfff1d6, gold: 0xffc93c, berry: 0xff5d7a, mint: 0x35d0b4, sky: 0x5cc8ff,
  wood: 0xc98a4b, woodDark: 0x8a5a2b, steel: 0xc9d1d9, ink: 0x1b1430, white: 0xffffff, leaf: 0x4fbf4a,
};

const cache = new Map();
const memo = (key, make) => { let m = cache.get(key); if (!m) { m = make(); cache.set(key, m); } return m; };
const hex = c => (typeof c === 'number' ? c : new THREE.Color(c).getHex());
export const col = c => new THREE.Color(c);
export const tint = (c, amt) => { const k = new THREE.Color(c); return amt >= 0 ? k.lerp(new THREE.Color(0xffffff), amt) : k.lerp(new THREE.Color(0x000000), -amt); };

/* ---------- small procedural textures ---------- */
export function canvasTexture(w, h, draw, { srgb = true, repeat = false, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

/* a tangent-space normal map from a greyscale height drawing */
export function normalFromHeight(w, h, draw, strength = 2, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g, w, h);
  const src = g.getImageData(0, 0, w, h), out = g.createImageData(w, h);
  const H = (x, y) => src.data[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * .5 + .5) * 255; out.data[i + 1] = (dy / l * .5 + .5) * 255; out.data[i + 2] = (1 / l * .5 + .5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opts.aniso || 4;
  return t;
}

/* ---------- photographed textures (public-domain scans) ---------- */
export const TEX = {};
const FILES = {
  oak: ['oak.jpg', true], oakN: ['oak_n.jpg', false], oakArm: ['oak_arm.jpg', false],
  fleeceN: ['fleece_n.jpg', false], parquet: ['parquet.jpg', true], plasterN: ['plaster_n.jpg', false],
};
/* starts every download and resolves when all have arrived (or failed: a flat colour is a fine fallback) */
export function loadTextures(base = 'assets/tex/', onProgress) {
  const loader = new THREE.TextureLoader();
  const names = Object.keys(FILES);
  let done = 0;
  return Promise.all(names.map(name => new Promise(res => {
    const [file, srgb] = FILES[name];
    const t = loader.load(base + file, () => { done++; onProgress && onProgress(done / names.length); res(); }, undefined, () => { done++; onProgress && onProgress(done / names.length); res(); });
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    TEX[name] = t;
  })));
}
function texture(name) {
  if (!TEX[name]) {                               // asked for before loadTextures(): start it now
    const [file, srgb] = FILES[name];
    const t = new THREE.TextureLoader().load('assets/tex/' + file);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    TEX[name] = t;
  }
  return TEX[name];
}
/* a copy of a texture with its own tiling */
export function tiled(name, rx, ry, rot = 0) {
  const t = texture(name).clone();
  t.repeat.set(rx, ry); t.rotation = rot; t.needsUpdate = true;
  return t;
}

/* Fabric grain that sticks to the object whatever its shape: a scanned fleece normal map is projected from three
   sides and blended by the surface direction (no UVs needed), tilting the normal and mottling the colour.
   Mip-mapping makes it fade out cleanly at a distance. */
function addGrain(material, scale, amount, mottle) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uFuzz = { value: texture('fleeceN') };
    shader.uniforms.uFuzzScale = { value: scale };
    shader.uniforms.uFuzzAmt = { value: amount };
    shader.uniforms.uFuzzMottle = { value: mottle };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nvObjN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;\nuniform sampler2D uFuzz;\nuniform float uFuzzScale;\nuniform float uFuzzAmt;\nuniform float uFuzzMottle;\nuniform mat3 normalMatrix;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gw = abs( vObjN ); gw = gw * gw; gw /= ( gw.x + gw.y + gw.z + 1e-4 );
        vec3 gq = vObj * uFuzzScale;
        vec2 gxy = texture2D( uFuzz, gq.xy ).xy * 2.0 - 1.0;
        vec2 gyz = texture2D( uFuzz, gq.yz ).xy * 2.0 - 1.0;
        vec2 gzx = texture2D( uFuzz, gq.zx ).xy * 2.0 - 1.0;
        gxy += ( texture2D( uFuzz, gq.xy * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        gyz += ( texture2D( uFuzz, gq.yz * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        gzx += ( texture2D( uFuzz, gq.zx * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        vec3 grain = vec3( gxy.x, gxy.y, 0.0 ) * gw.z + vec3( 0.0, gyz.x, gyz.y ) * gw.x + vec3( gzx.y, 0.0, gzx.x ) * gw.y;
        diffuseColor.rgb *= 1.0 + ( grain.x + grain.y + grain.z ) * uFuzzMottle;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( normal + normalMatrix * grain * uFuzzAmt );');
  };
  material.customProgramCacheKey = () => `grain:${scale}:${amount}:${mottle}`;
  return material;
}

/* ---------- the material kit ---------- */
export const M = {
  /* soft toy fabric: rough, with a bright fuzzy rim */
  plush(color, { rim = .3, grain = .5 } = {}) {
    return memo(`plush:${hex(color)}:${rim}:${grain}`, () => addGrain(new THREE.MeshPhysicalMaterial({
      color, roughness: 1, metalness: 0, sheen: .85, sheenRoughness: .42, sheenColor: tint(color, rim).multiplyScalar(.75),
    }), 9, grain * 5, .5));
  },
  /* felt: flatter than plush, for patches, ears' insides, paws */
  felt(color) {
    return memo(`felt:${hex(color)}`, () => addGrain(new THREE.MeshPhysicalMaterial({
      color, roughness: 1, sheen: .3, sheenRoughness: .8, sheenColor: tint(color, .25).multiplyScalar(.5),
    }), 16, .45, .12));
  },
  /* shiny enamel or hard plastic with a clear top coat */
  gloss(color, { rough = .28, coat = 1, coatRough = .12 } = {}) {
    return memo(`gloss:${hex(color)}:${rough}:${coat}:${coatRough}`, () => new THREE.MeshPhysicalMaterial({
      color, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: coatRough,
    }));
  },
  /* fruit and vegetable skin: a soft highlight, a little waxy */
  skin(color, { rough = .5, coat = .35 } = {}) {
    return memo(`skin:${hex(color)}:${rough}:${coat}`, () => new THREE.MeshPhysicalMaterial({
      color, roughness: rough, clearcoat: coat, clearcoatRoughness: .35, sheen: .25, sheenRoughness: .6, sheenColor: tint(color, .4),
    }));
  },
  matte(color, rough = .85) {
    return memo(`matte:${hex(color)}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
  },
  /* bread, pancakes, cake: dry and slightly mottled */
  crumb(color) {
    return memo(`crumb:${hex(color)}`, () => addGrain(new THREE.MeshStandardMaterial({ color, roughness: .95 }), 9, .9, .3));
  },
  metal(color = PAL.steel, rough = .3) {
    return memo(`metal:${hex(color)}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 }));
  },
  /* glass without the cost of real refraction: mostly reflection */
  glass(color = 0xffffff, opacity = .22) {
    return memo(`glass:${hex(color)}:${opacity}`, () => new THREE.MeshPhysicalMaterial({
      color, roughness: .04, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6, depthWrite: false, clearcoat: 1,
    }));
  },
  /* something that gives off light; intensity above 1 blooms */
  glow(color, intensity = 2) {
    return memo(`glow:${hex(color)}:${intensity}`, () => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
      m.toneMapped = true;
      return m;
    });
  },
  /* a lit surface that also glows, with its own brightness you can animate */
  lamp(color, emissive, intensity = 1.5) {
    return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: .5 });
  },
  eye() {
    return memo('eye', () => new THREE.MeshPhysicalMaterial({ color: 0x0c070f, roughness: .1, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .45 }));
  },
};

/* ---------- geometry helpers shared by every model file ---------- */
export function mesh(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx, sy, sz, shadow = true, receive = false, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.scale.set(sx ?? s, sy ?? s, sz ?? s);
  m.castShadow = shadow; m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}
export function group(children = [], opts = {}) {
  const g = new THREE.Group();
  for (const c of children) if (c) g.add(c);
  const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, name } = opts;
  g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s);
  if (name) g.name = name;
  return g;
}
const geoCache = new Map();
/* shapes are sized in the geometry, not with mesh.scale, so that fabric grain keeps one size everywhere */
export const G = {
  ball(rx, ry = rx, rz = rx, seg = 28) {
    return memoGeo(`ball:${rx}:${ry}:${rz}:${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * .7)).scale(rx, ry, rz));
  },
  capsule(r, len, seg = 14) {
    return memoGeo(`cap:${r}:${len}:${seg}`, () => new THREE.CapsuleGeometry(r, len, 6, seg));
  },
  cyl(rTop, rBot, h, seg = 28, open = false) {
    return memoGeo(`cyl:${rTop}:${rBot}:${h}:${seg}:${open}`, () => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open));
  },
  cone(r, h, seg = 24) { return memoGeo(`cone:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg)); },
  torus(R, r, seg = 28, tube = 12, arc = Math.PI * 2) {
    return memoGeo(`torus:${R}:${r}:${seg}:${tube}:${arc}`, () => new THREE.TorusGeometry(R, r, tube, seg, arc));
  },
  box(w, h, d) { return memoGeo(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)); },
  disc(r, seg = 28) { return memoGeo(`disc:${r}:${seg}`, () => new THREE.CircleGeometry(r, seg)); },
  /* spin a profile [[radius, height], ...] around the y axis */
  lathe(points, seg = 32) {
    return new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), seg);
  },
};
function memoGeo(key, make) { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; }

/* a soft round shadow that sits under small things so they look planted on the table */
let blobTex = null;
export function blobShadow(r, opacity = .38) {
  if (!blobTex) {
    blobTex = canvasTexture(64, 64, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.55, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }, { srgb: false });
  }
  const m = new THREE.Mesh(G.disc(1, 20), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false, color: 0x1a0d05 }));
  m.rotation.x = -Math.PI / 2; m.scale.setScalar(r); m.position.y = .004; m.renderOrder = 1;
  m.userData.blob = true;
  return m;
}
