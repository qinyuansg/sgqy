// ─────────────────────────────────────────────────────────────
// flora — trees built from bark-textured trunks and leaf cards,
// displaced rocks, glowing fungi and crystals, and a field of
// wind-blown grass that follows the camera.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GFX, LAYER, pbr, glowMat } from './gfx.js';
import { clamp, mulberry32, TAU, fbm, noise2 } from './util.js';
import { EARTH } from './terrain.js';

// ---------- leaf atlas (4 × 2 tiles): colour and a separate alpha so mips never fringe ----------
const TILE = 256, COLS = 4, ROWS = 2;
export const LEAF = { broad: 0, jungle: 1, pine: 2, snowpine: 3, palm: 4, fern: 5, bush: 6, grass: 7 };
function leafAtlas() {
  const W = TILE * COLS, H = TILE * ROWS;
  const cc = document.createElement('canvas'), mc = document.createElement('canvas');
  cc.width = mc.width = W; cc.height = mc.height = H;
  const c = cc.getContext('2d'), m = mc.getContext('2d');
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  const rng = mulberry32(4242);
  const R = (a, b) => a + rng() * (b - a);
  const both = (fn) => { fn(c, false); fn(m, true); };
  const tile = (i, bg, draw) => {
    const ox = (i % COLS) * TILE, oy = Math.floor(i / COLS) * TILE;
    c.fillStyle = bg; c.fillRect(ox, oy, TILE, TILE);
    both((g) => { g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, TILE - 4, TILE - 4); g.clip(); g.translate(ox, oy); });
    draw();
    both((g) => g.restore());
  };
  const leaf = (x, y, len, wid, ang, col) => both((g, mask) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = mask ? '#fff' : col;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -wid, len, 0); g.quadraticCurveTo(len * 0.5, wid, 0, 0); g.fill();
    if (!mask) { g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke(); }
    g.restore();
  });
  const line = (x0, y0, x1, y1, w, col) => both((g, mask) => { g.strokeStyle = mask ? '#fff' : col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); });
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  const cluster = (hue, sat, l0, l1, n, len) => {
    for (let b = 0; b < 7; b++) { const a = R(0, TAU), r = R(30, 100); line(128, 128, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.5, '#3b2a1a'); }
    for (let i = 0; i < n; i++) {
      const a = R(0, TAU), r = Math.sqrt(rng()) * 112, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      const k = 1 - r / 150 + (y < 128 ? 0.12 : -0.08);
      leaf(x, y, len * R(0.7, 1.25), len * R(0.2, 0.32), a + R(-0.9, 0.9), hsl(hue + R(-10, 10), sat + R(-8, 8), l0 + (l1 - l0) * clamp(k, 0, 1) + R(-4, 4)));
    }
  };
  tile(LEAF.broad, '#3f7a2c', () => cluster(100, 50, 24, 50, 170, 26));
  tile(LEAF.jungle, '#2a6630', () => cluster(124, 52, 19, 42, 120, 36));
  const pineBranch = (snow) => {
    for (let b = 0; b < 5; b++) {
      const a0 = -Math.PI / 2 + (b - 2) * 0.42, bx = 128, by = 250;
      const len = 215 - Math.abs(b - 2) * 34;
      const ex = bx + Math.cos(a0) * len, ey = by + Math.sin(a0) * len;
      line(bx, by, ex, ey, 3, '#3a2a1c');
      for (let t = 0.08; t < 1; t += 0.022) {
        const px = bx + (ex - bx) * t, py = by + (ey - by) * t, nl = (1 - t * 0.6) * 26;
        for (const sd of [-1, 1]) {
          const na = a0 + sd * R(0.75, 1.15);
          const col = snow && rng() < 0.55 ? hsl(205, 22, R(82, 96)) : hsl(146 + R(-10, 8), 42, R(17, 34));
          line(px, py, px + Math.cos(na) * nl, py + Math.sin(na) * nl, 2.2, col);
        }
      }
    }
  };
  tile(LEAF.pine, '#1f4a2a', () => pineBranch(false));
  tile(LEAF.snowpine, '#8fa3ad', () => pineBranch(true));
  tile(LEAF.palm, '#2a5a22', () => {
    line(6, 128, 250, 128, 4, '#6a7a2c');
    for (let x = 10; x < 250; x += 5) {
      const k = Math.sin((x / 250) * Math.PI) * 0.75 + 0.25, len = 92 * k;
      for (const sd of [-1, 1]) leaf(x, 128, len, 5.5, sd * (1.15 + R(-0.12, 0.12)) + 0.25 * sd * (x / 250 - 0.5), hsl(96 + R(-8, 8), 52, R(28, 46)));
    }
  });
  tile(LEAF.fern, '#254f22', () => {
    for (let f = 0; f < 7; f++) {
      const a0 = -Math.PI / 2 + (f - 3) * 0.36, len = 220 - Math.abs(f - 3) * 30, bx = 128, by = 252;
      const ex = bx + Math.cos(a0) * len, ey = by + Math.sin(a0) * len;
      line(bx, by, ex, ey, 2.5, '#2e5a24');
      for (let t = 0.12; t < 1; t += 0.05) {
        const px = bx + (ex - bx) * t, py = by + (ey - by) * t, nl = (1 - t) * 34 + 6;
        for (const sd of [-1, 1]) leaf(px, py, nl, 4.5, a0 + sd * 1.05, hsl(110 + R(-10, 10), 50, R(24, 42)));
      }
    }
  });
  tile(LEAF.bush, '#2c5a26', () => {
    cluster(96, 48, 22, 44, 150, 22);
    for (let i = 0; i < 16; i++) { const a = R(0, TAU), r = Math.sqrt(rng()) * 96, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; both((g, mask) => { g.fillStyle = mask ? '#fff' : hsl(R(300, 360), 70, 68); g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); }); }
  });
  tile(LEAF.grass, '#6c9434', () => {
    for (let i = 0; i < 46; i++) {
      const x = R(14, 242), h = R(110, 240), lean = R(-34, 34), w = R(5, 10);
      both((g, mask) => {
        const grd = g.createLinearGradient(0, 256, 0, 256 - h);
        grd.addColorStop(0, hsl(92, 46, 20)); grd.addColorStop(0.55, hsl(88 + R(-8, 8), 52, 36)); grd.addColorStop(1, hsl(76, 58, 52));
        g.fillStyle = mask ? '#fff' : grd;
        g.beginPath(); g.moveTo(x - w / 2, 256); g.quadraticCurveTo(x + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h); g.quadraticCurveTo(x + lean * 0.3 + w * 0.4, 256 - h * 0.6, x + w / 2, 256); g.fill();
      });
    }
  });
  const cd = c.getImageData(0, 0, W, H).data, md = m.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { out[i * 4] = cd[i * 4]; out[i * 4 + 1] = cd[i * 4 + 1]; out[i * 4 + 2] = cd[i * 4 + 2]; out[i * 4 + 3] = md[i * 4]; }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(4, GFX.tier.aniso); t.flipY = false; t.needsUpdate = true;
  return t;
}

// ---------- geometry builder with UVs ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
class FGeo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  /** merge a primitive that already has uvs */
  add(g, color, o = {}) {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(s[0], s[1], s[2]));
    _nm.getNormalMatrix(_m); _c.set(color);
    const pa = ng.attributes.position, na = ng.attributes.normal, ua = ng.attributes.uv, us = o.uv || [1, 1];
    for (let i = 0; i < pa.count; i++) {
      _a.fromBufferAttribute(pa, i).applyMatrix4(_m); this.pos.push(_a.x, _a.y, _a.z);
      _n.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize(); this.nor.push(_n.x, _n.y, _n.z);
      this.uv.push(ua.getX(i) * us[0], ua.getY(i) * us[1]); this.col.push(_c.r, _c.g, _c.b);
    }
    if (ng !== g) ng.dispose(); g.dispose();
    return this;
  }
  /** tapered, optionally leaning limb from a to b */
  limb(a, b, r0, r1, color = 0xffffff, seg = 7) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    _q.setFromUnitVectors(_p.set(0, 1, 0), _a.set(dx / len, dy / len, dz / len));
    _e.setFromQuaternion(_q);
    return this.add(new THREE.CylinderGeometry(r1, r0, len, seg, 1, true), color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [_e.x, _e.y, _e.z], uv: [2, len * 0.45] });
  }
  /**
   * a leaf card. centre c, half-size (w,h), orientation by yaw/tilt, atlas tile index.
   * normals point away from `from` (a canopy centre) so foliage shades like a soft volume.
   */
  card(c, w, h, yaw, tilt, tileIdx, from, shade = 1, pivotBottom = false) {
    const u0 = (tileIdx % COLS) / COLS, v0 = Math.floor(tileIdx / COLS) / ROWS, du = 1 / COLS, dv = 1 / ROWS;
    _e.set(tilt, yaw, 0, 'YXZ'); _q.setFromEuler(_e);
    const corners = pivotBottom ? [[-w, 0], [w, 0], [w, 2 * h], [-w, 2 * h]] : [[-w, -h], [w, -h], [w, h], [-w, h]];
    const uvs = [[u0, v0 + dv], [u0 + du, v0 + dv], [u0 + du, v0], [u0, v0]];
    const P = corners.map(([x, y]) => _a.set(x, y, 0).applyQuaternion(_q).add(_p.set(c[0], c[1], c[2])).clone());
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = P[i]; this.pos.push(v.x, v.y, v.z);
      if (from) _n.set(v.x - from[0], v.y - from[1], v.z - from[2]).normalize(); else _n.set(0, 1, 0);
      _n.y += 0.35; _n.normalize();
      this.nor.push(_n.x, _n.y, _n.z); this.uv.push(uvs[i][0], uvs[i][1]);
      const k = shade * (from ? clamp(0.55 + (v.y - from[1]) * 0.16, 0.45, 1.1) : 1);
      this.col.push(k, k, k);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- materials ----------
let M = null;
function materials() {
  if (M) return M;
  const atlas = leafAtlas();
  const leaf = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.62, metalness: 0 });
  leaf.customProgramCacheKey = () => 'leafcard';
  leaf.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = GFX.u.time; sh.uniforms.uWind = GFX.u.wind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
        #endif
          float ph = dot(ip.xz, vec2(0.37, 0.23));
          float hgt = max(position.y - 0.6, 0.0);
          float sway = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7 + position.y) * 0.4;
          transformed.xz += (sway * 0.03 + 0.02) * hgt * uWind.z * vec2(0.8, 0.6);
          transformed += normal * sin(uTime * (3.0 + uWind.z) + position.x * 2.7 + position.z * 3.1 + ph) * 0.035 * uWind.z;
        }`);
    // foliage keeps its soft "volume" normals on both faces, and glows a little when backlit
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #if NUM_DIR_LIGHTS > 0
          totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 4.0) * 0.22;
        #endif`);
  };
  const bark = new THREE.MeshStandardMaterial({ map: GFX.tex.barkA, normalMap: GFX.tex.barkN, vertexColors: true, roughness: 0.92, metalness: 0 });
  bark.normalScale.set(0.9, 0.9);
  const rock = (layer, key) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: true });
    m.customProgramCacheKey = () => 'rock' + key;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTA = { value: GFX.tex.terrainA }; sh.uniforms.uTN = { value: GFX.tex.terrainN };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTA; uniform sampler2DArray uTN; varying vec3 vOP; varying vec3 vON; float rRough;`)
        .replace('#include <map_fragment>', `
          vec3 rb = pow(abs(normalize(vON)), vec3(5.0)); rb /= (rb.x + rb.y + rb.z);
          float L = ${layer.toFixed(1)};
          vec3 ra = texture(uTA, vec3(vOP.zy * 0.45, L)).rgb * rb.x + texture(uTA, vec3(vOP.xz * 0.45, L)).rgb * rb.y + texture(uTA, vec3(vOP.xy * 0.45, L)).rgb * rb.z;
          vec3 rn = texture(uTN, vec3(vOP.zy * 0.45, L)).rgb * rb.x + texture(uTN, vec3(vOP.xz * 0.45, L)).rgb * rb.y + texture(uTN, vec3(vOP.xy * 0.45, L)).rgb * rb.z;
          diffuseColor.rgb *= ra * 1.15; rRough = rn.b;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rRough, 0.05, 1.0);')
        .replace('#include <normal_fragment_maps>', `{
          float dH = dot(ra, vec3(0.6));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(dH) * r1 + dFdy(dH) * r2) * 0.05);
        }`);
    };
    return m;
  };
  M = {
    atlas, leaf, bark,
    rock: rock(LAYER.rock, 'g'), mesa: rock(LAYER.mesa, 'm'), basalt: rock(LAYER.basalt, 'b'), moon: rock(LAYER.moon, 'o'),
    glow: glowMat(),
    solid: pbr({ roughness: 0.7 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xb8e4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, vertexColors: true }),
    obsidian: pbr({ roughness: 0.12, metalness: 0.35 }, { bump: 0.2 }),
  };
  return M;
}

// ---------- models: each returns { parts: [{ geo, mat, shadow }] } ----------
function broadleaf(rng, o = {}) {
  const T = new FGeo(), Lf = new FGeo();
  const h = o.h ?? 3.4 + rng() * 1.6, lean = (rng() - 0.5) * 0.5, r = o.r ?? 0.26;
  const top = [lean, h, (rng() - 0.5) * 0.4];
  T.limb([0, -0.4, 0], [lean * 0.4, h * 0.5, 0], r * 1.25, r * 0.8).limb([lean * 0.4, h * 0.5, 0], top, r * 0.8, r * 0.45);
  const cr = o.cr ?? 2.3 + rng() * 0.7, cc = [top[0], h + cr * 0.45, top[2]];
  const nb = 4 + Math.floor(rng() * 2);
  const centres = [cc];
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + rng(), e = [top[0] + Math.cos(a) * cr * 0.75, h + cr * (0.15 + rng() * 0.5), top[2] + Math.sin(a) * cr * 0.75];
    T.limb([top[0], h - 0.5, top[2]], e, r * 0.4, r * 0.12, 0xffffff, 5);
    centres.push(e);
  }
  const tile = o.tile ?? LEAF.broad;
  for (const c of centres) {
    const n = c === cc ? 7 : 5, rr = c === cc ? cr * 0.8 : cr * 0.55;
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, el = (rng() - 0.35) * 1.4, d = rr * (0.35 + rng() * 0.65);
      const p = [c[0] + Math.cos(a) * Math.cos(el) * d, c[1] + Math.sin(el) * d * 0.75, c[2] + Math.sin(a) * Math.cos(el) * d];
      const sz = cr * (0.42 + rng() * 0.22);
      Lf.card(p, sz, sz, rng() * TAU, (rng() - 0.5) * 1.6, tile, cc, 0.85 + rng() * 0.3);
    }
  }
  return { trunk: T.build(), leaves: Lf.build(), radius: 0.5, height: h + cr * 1.6 };
}
function pine(rng, snow) {
  const T = new FGeo(), Lf = new FGeo();
  const h = 7 + rng() * 3.5, r = 0.24;
  T.limb([0, -0.4, 0], [0, h, 0], r * 1.3, 0.04, 0xffffff, 7);
  const tile = snow ? LEAF.snowpine : LEAF.pine, tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1), y = 1.5 + k * (h - 1.9), len = (1 - k * 0.82) * 2.6 + 0.3, n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * 0.9 + rng() * 0.3;
      const c = [Math.cos(a) * len * 0.55, y - len * 0.16, Math.sin(a) * len * 0.55];
      Lf.card(c, len * 0.62, len * 0.62, -a + Math.PI / 2, -Math.PI / 2 + 0.42, tile, [0, y - 2.2, 0], 0.75 + k * 0.35);
    }
  }
  Lf.card([0, h - 0.6, 0], 0.8, 1.1, 0, 0, tile, [0, h - 3, 0], 1.1).card([0, h - 0.6, 0], 0.8, 1.1, Math.PI / 2, 0, tile, [0, h - 3, 0], 1.1);
  return { trunk: T.build(), leaves: Lf.build(), radius: 0.45, height: h };
}
function palm(rng) {
  const T = new FGeo(), Lf = new FGeo();
  const h = 5.5 + rng() * 2, bend = 0.9 + rng() * 0.8; let prev = [0, -0.3, 0];
  for (let i = 1; i <= 5; i++) { const k = i / 5, p = [bend * k * k, h * k, 0]; T.limb(prev, p, 0.24 - k * 0.07, 0.24 - (k + 0.2) * 0.07, 0xd9c8a8, 7); prev = p; }
  const top = prev;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rng() * 0.3, droop = 0.25 + rng() * 0.3, len = 2.6 + rng() * 0.6;
    for (let s = 0; s < 2; s++) {
      const t0 = s * 0.5, dr = droop + s * 0.55;
      const c = [top[0] + Math.cos(a) * len * (t0 + 0.25) * Math.cos(dr), top[1] + 0.2 - Math.sin(dr) * len * (t0 + 0.25) - s * 0.25, top[2] + Math.sin(a) * len * (t0 + 0.25) * Math.cos(dr)];
      Lf.card(c, len * 0.27, 0.85, -a, -Math.PI / 2 + dr, LEAF.palm, [top[0], top[1] - 2, top[2]], 1);
    }
  }
  return { trunk: T.build(), leaves: Lf.build(), radius: 0.4, height: h };
}
function mangrove(rng) {
  const T = new FGeo(), Lf = new FGeo();
  const h = 6 + rng() * 3, r = 0.55;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + rng() * 0.4, d = 1.6 + rng() * 1.2; T.limb([Math.cos(a) * d, -0.8, Math.sin(a) * d], [Math.cos(a) * 0.3, 1.6 + rng() * 0.8, Math.sin(a) * 0.3], 0.1, 0.2, 0xb8b0a0, 5); }
  T.limb([0, 1.2, 0], [0.3, h, 0.2], r, r * 0.6, 0xc8c0b0, 8);
  const cc = [0.3, h + 1.6, 0.2], cr = 4.2 + rng();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + rng(), e = [cc[0] + Math.cos(a) * cr * 0.8, h + rng() * 1.6, cc[2] + Math.sin(a) * cr * 0.8]; T.limb([0.3, h - 0.4, 0.2], e, r * 0.4, 0.1, 0xc8c0b0, 5); }
  for (let i = 0; i < 34; i++) {
    const a = rng() * TAU, d = cr * Math.sqrt(rng()), p = [cc[0] + Math.cos(a) * d, cc[1] + (rng() - 0.3) * 1.8 * (1 - d / cr / 1.3), cc[2] + Math.sin(a) * d];
    Lf.card(p, 1.7 + rng() * 0.7, 1.7 + rng() * 0.7, rng() * TAU, (rng() - 0.5) * 1.3 + (rng() < 0.5 ? Math.PI / 2 : 0), LEAF.jungle, [cc[0], cc[1] - 2.5, cc[2]], 0.8 + rng() * 0.3);
  }
  for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = cr * (0.4 + rng() * 0.55); Lf.card([cc[0] + Math.cos(a) * d, cc[1] - 2.2 - rng(), cc[2] + Math.sin(a) * d], 0.7, 1.7, rng() * TAU, Math.PI, LEAF.fern, [cc[0], cc[1] - 6, cc[2]], 0.7); }
  return { trunk: T.build(), leaves: Lf.build(), radius: 1.1, height: h + 4 };
}
function deadTree(rng, tint = 0x7a6a5a) {
  const T = new FGeo(); const h = 3.6 + rng() * 2.4;
  T.limb([0, -0.3, 0], [0.2, h * 0.55, 0], 0.28, 0.17, tint).limb([0.2, h * 0.55, 0], [-0.2, h, 0.2], 0.17, 0.05, tint, 6);
  for (let i = 0; i < 4; i++) { const a = rng() * TAU, y = h * (0.4 + rng() * 0.4), l = 0.9 + rng() * 1.3; T.limb([0.1, y, 0], [Math.cos(a) * l, y + l * (0.5 + rng() * 0.5), Math.sin(a) * l], 0.1, 0.02, tint, 5); }
  return { trunk: T.build(), radius: 0.4, height: h };
}
function bush(rng, tile = LEAF.bush) {
  const Lf = new FGeo();
  for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = rng() * 0.6; Lf.card([Math.cos(a) * d, 0.55 + rng() * 0.4, Math.sin(a) * d], 0.8, 0.8, rng() * TAU, (rng() - 0.5) * 1.5, tile, [0, -0.3, 0], 0.8 + rng() * 0.3); }
  return { leaves: Lf.build() };
}
function fern(rng) {
  const Lf = new FGeo();
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rng(); Lf.card([Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], 0.55, 0.75, -a + Math.PI / 2, -0.75, LEAF.fern, null, 0.85 + rng() * 0.3, true); }
  return { leaves: Lf.build() };
}
function reed(rng) {
  const Lf = new FGeo();
  for (let i = 0; i < 3; i++) Lf.card([(rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5], 0.7, 1.1, (i / 3) * Math.PI + rng() * 0.3, 0, LEAF.grass, null, 0.8, true);
  return { leaves: Lf.build() };
}
function rockGeo(rng, detail = 2, rough = 0.34) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, sx = 0.9 + rng() * 0.5, sy = 0.55 + rng() * 0.4, sz = 0.8 + rng() * 0.5, o = rng() * 50;
  for (let i = 0; i < p.count; i++) {
    _a.fromBufferAttribute(p, i);
    const n = fbm(_a.x * 1.3 + o, _a.y * 1.3 + _a.z * 1.7 + o, 3) - 0.5, n2 = noise2(_a.x * 3.1 + o, _a.z * 3.1 - _a.y * 2.0) - 0.5;
    const k = 1 + n * rough * 2.2 + n2 * rough * 0.5;
    p.setXYZ(i, _a.x * k * sx, Math.max(_a.y * k * sy, -0.35) + 0.25, _a.z * k * sz);
  }
  const ng = g.index ? g.toNonIndexed() : g; if (ng !== g) g.dispose();
  // weld by position so the displaced surface shades smoothly
  const map = new Map(), pos = ng.attributes.position, nor = new Float32Array(pos.count * 3);
  ng.computeVertexNormals();
  const na = ng.attributes.normal, key = (i) => `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i); const v = map.get(k) || [0, 0, 0]; v[0] += na.getX(i); v[1] += na.getY(i); v[2] += na.getZ(i); map.set(k, v); }
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = map.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1;
    nor[i * 3] = v[0] / l; nor[i * 3 + 1] = v[1] / l; nor[i * 3 + 2] = v[2] / l;
    const ao = clamp(0.6 + pos.getY(i) * 0.4, 0.5, 1.05); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
  }
  ng.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ng.computeBoundingSphere();
  return ng;
}
function spikeGeo(rng, n = 4, color = 0x22202a, top = 0x4a4660) {
  const pos = [], nor = [], col = []; const c0 = new THREE.Color(color), c1 = new THREE.Color(top);
  for (let s = 0; s < n; s++) {
    const g = new THREE.ConeGeometry(0.28 + rng() * 0.3, 1.4 + rng() * 2.2, 5, 1).toNonIndexed(); g.computeVertexNormals();
    const a = rng() * TAU, d = s === 0 ? 0 : 0.3 + rng() * 0.5, tilt = s === 0 ? 0 : 0.2 + rng() * 0.5;
    _m.compose(_p.set(Math.cos(a) * d, 0.6, Math.sin(a) * d), _q.setFromEuler(_e.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt)), _s.set(1, 1, 1)); _nm.getNormalMatrix(_m);
    const p = g.attributes.position, nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { _a.fromBufferAttribute(p, i); const k = clamp(_a.y / 2 + 0.5, 0, 1); _a.applyMatrix4(_m); pos.push(_a.x, _a.y, _a.z); _n.fromBufferAttribute(nn, i).applyMatrix3(_nm).normalize(); nor.push(_n.x, _n.y, _n.z); _c.copy(c0).lerp(c1, k); col.push(_c.r, _c.g, _c.b); }
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
function shroomGeo(rng, glow) {
  const pos = [], nor = [], col = [];
  const put = (g, c0, c1) => { const ng = g.index ? g.toNonIndexed() : g; const p = ng.attributes.position, n = ng.attributes.normal; ng.computeBoundingBox(); const y0 = ng.boundingBox.min.y, y1 = ng.boundingBox.max.y; const a = new THREE.Color(c0), b = new THREE.Color(c1); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); _c.copy(a).lerp(b, (p.getY(i) - y0) / (y1 - y0 || 1)); col.push(_c.r, _c.g, _c.b); } };
  for (let s = 0; s < 3; s++) {
    const h = 0.7 + rng() * 1.5, x = (rng() - 0.5) * 1.2, z = (rng() - 0.5) * 1.2, r = 0.35 + rng() * 0.45;
    if (!glow) put(new THREE.CylinderGeometry(0.07, 0.11, h, 6).translate(x, h / 2, z), 0xd8d0c0, 0xf0e8d8);
    else put(new THREE.SphereGeometry(r, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, h, z), 0x0a5a70, 0x30e0ff);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/** every scenery kind: parts to instance, whether it casts shadows, cull distance class */
export function floraDefs() {
  const m = materials(), rng = mulberry32(77123);
  const tree = (t) => [{ geo: t.trunk, mat: m.bark, shadow: true }, ...(t.leaves ? [{ geo: t.leaves, mat: m.leaf, shadow: true }] : [])];
  const defs = {};
  const add = (k, parts, o = {}) => { defs[k] = { parts, small: !!o.small, r: o.r ?? 0, top: o.top ?? 5 }; };
  for (let i = 0; i < 3; i++) { const t = broadleaf(rng); add('tree' + i, tree(t), { r: 0.5, top: 6 }); }
  { const t = broadleaf(rng, { h: 5.5, cr: 3.6, r: 0.4, tile: LEAF.jungle }); add('oak', tree(t), { r: 0.7, top: 8 }); }
  for (let i = 0; i < 2; i++) { add('pine' + i, tree(pine(rng, false)), { r: 0.45, top: 8 }); add('snowpine' + i, tree(pine(rng, true)), { r: 0.45, top: 8 }); }
  add('palm', tree(palm(rng)), { r: 0.4, top: 6 });
  for (let i = 0; i < 2; i++) add('mangrove' + i, tree(mangrove(rng)), { r: 1.2, top: 9 });
  add('dead', [{ geo: deadTree(rng).trunk, mat: m.bark, shadow: true }], { r: 0.4, top: 4 });
  add('charred', [{ geo: deadTree(rng, 0x2a2420).trunk, mat: m.bark, shadow: true }], { r: 0.4, top: 4 });
  add('bush', [{ geo: bush(rng).leaves, mat: m.leaf, shadow: false }], { small: true });
  add('fern', [{ geo: fern(rng).leaves, mat: m.leaf, shadow: false }], { small: true });
  add('reed', [{ geo: reed(rng).leaves, mat: m.leaf, shadow: false }], { small: true });
  for (const [k, mat] of [['rock', m.rock], ['mesarock', m.mesa], ['basaltrock', m.basalt], ['moonrock', m.moon]]) add(k, [{ geo: rockGeo(rng, GFX.tier.detail >= 1 ? 2 : 1), mat, shadow: true }]);
  add('boulder', [{ geo: rockGeo(rng, 2, 0.5), mat: m.rock, shadow: true }]);
  add('obsidian', [{ geo: spikeGeo(rng, 4), mat: m.obsidian, shadow: true }]);
  add('ice', [{ geo: spikeGeo(rng, 5, 0x9fd6ff, 0xf2fbff), mat: m.ice, shadow: false }]);
  add('glowshroom', [{ geo: shroomGeo(rng, false), mat: m.solid, shadow: false }, { geo: shroomGeo(mulberry32(5), true), mat: m.glow, shadow: false }], { small: true });
  return defs;
}

// ─────────────────────────────────────────────────────────────
// grass: one instanced draw call of crossed blade cards that wraps around the camera
// ─────────────────────────────────────────────────────────────
export class Grass {
  constructor(scene) {
    const dens = GFX.tier.grass;
    if (!dens) { this.mesh = null; return; }
    const m = materials();
    const side = Math.round(96 * Math.sqrt(dens)), cell = 0.95, count = side * side;
    this.cell = cell; this.range = side * cell * 0.5;
    const base = new FGeo();
    for (let i = 0; i < 2; i++) base.card([0, 0, 0], 0.5, 0.27, (i / 2) * Math.PI + 0.4, 0, LEAF.grass, null, 1, true);
    const bg = base.build();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', bg.attributes.position); g.setAttribute('uv', bg.attributes.uv); g.setAttribute('normal', bg.attributes.normal);
    const cells = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { cells[i * 2] = (i % side) - side / 2; cells[i * 2 + 1] = Math.floor(i / side) - side / 2; }
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    g.instanceCount = count;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mat = new THREE.MeshStandardMaterial({ map: m.atlas, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 });
    mat.customProgramCacheKey = () => 'grassfield';
    this.u = { uOrigin: { value: new THREE.Vector2() }, uField: { value: new THREE.Vector4(EARTH.ox, EARTH.oz, EARTH.size, cell) }, uH: { value: EARTH.tex }, uRange: { value: this.range } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u, { uTime: GFX.u.time, uWind: GFX.u.wind });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 aCell; uniform vec2 uOrigin; uniform vec4 uField; uniform sampler2D uH; uniform float uRange, uTime; uniform vec4 uWind;
          varying float vShade; varying float vTintG;
          float gh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
          vec2 wc = uOrigin + aCell;
          float r1 = gh(wc), r2 = gh(wc + 17.3), r3 = gh(wc + 41.7);
          vec2 wp = (wc + vec2(r1, r2)) * uField.w;
          vec4 fld = texture2D(uH, (wp - uField.xy) / uField.z);
          float dist = distance(wp, cameraPosition.xz);
          float keep = step(r3, fld.g * 1.15) * (1.0 - smoothstep(uRange * 0.62, uRange * 0.97, dist));
          float sc = keep * (0.7 + r1 * 0.75);
          float ca = cos(r2 * 6.283), sa = sin(r2 * 6.283);
          vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * sc;
          float bend = position.y * position.y * 3.2;
          float gust = sin(uTime * 1.7 + wp.x * 0.21 + wp.y * 0.17) * 0.6 + sin(uTime * 3.3 + wp.x * 0.5) * 0.4;
          transformed.xz += uWind.xy * (0.1 + gust * 0.14) * bend * uWind.z;
          transformed += vec3(wp.x, fld.r - 0.04, wp.y);
          vShade = 0.5 + 0.5 * clamp(position.y * 2.4, 0.0, 1.0); vTintG = fld.b;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vShade; varying float vTintG;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif')
        .replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= vShade * vec3(0.95, 0.78 + vTintG * 0.3, 0.7);`);
    };
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  }
  update(cam) {
    if (!this.mesh) return;
    this.mesh.visible = cam.position.x < 3000 && cam.position.y < 90;
    this.u.uOrigin.value.set(Math.floor(cam.position.x / this.cell), Math.floor(cam.position.z / this.cell));
  }
}
