// ─────────────────────────────────────────────────────────────
// geo — tiny procedural mesh builder. Every model in the game is
// assembled from primitives here and merged into one vertex-coloured
// BufferGeometry so it costs a single draw call.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { GFX, pbr, glowMat } from './gfx.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();

export class Geo {
  constructor() { this.pos = []; this.nor = []; this.col = []; }

  /**
   * Add a primitive.
   * o: { p:[x,y,z], r:[rx,ry,rz], s:number|[x,y,z], smooth:bool, top:color (vertical gradient), jit:number }
   */
  add(g, color, o = {}) {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0];
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(s[0], s[1], s[2]));
    _nm.getNormalMatrix(_m);
    const pa = ng.attributes.position, na = ng.attributes.normal;
    _c.set(color);
    const grad = o.top !== undefined;
    let minY = 0, maxY = 1;
    if (grad) { _c2.set(o.top); ng.computeBoundingBox(); minY = ng.boundingBox.min.y; maxY = ng.boundingBox.max.y; }
    const jit = o.jit || 0, js = 2.6 / (Math.cbrt(Math.abs(s[0] * s[1] * s[2])) || 1), jo = jit ? Math.random() * 40 : 0;
    const start = this.pos.length;
    for (let i = 0; i < pa.count; i += 3) {
      let shade = jit && !o.smooth ? 1 + (Math.random() - 0.5) * jit : 1;
      for (let k = 0; k < 3; k++) {
        _a.fromBufferAttribute(pa, i + k);
        if (jit && o.smooth) shade = 1 + (Math.sin(_a.x * js * 3.1 + jo) * Math.sin(_a.y * js * 2.7 + jo * 1.3) * Math.sin(_a.z * js * 3.3 + jo * 0.7)) * jit * 0.9;
        let cr = _c.r, cg = _c.g, cb = _c.b;
        if (grad) { const t = (_a.y - minY) / (maxY - minY || 1); cr += (_c2.r - cr) * t; cg += (_c2.g - cg) * t; cb += (_c2.b - cb) * t; }
        _a.applyMatrix4(_m);
        this.pos.push(_a.x, _a.y, _a.z);
        this.col.push(cr * shade, cg * shade, cb * shade);
        if (o.smooth) { _n.fromBufferAttribute(na, i + k).applyMatrix3(_nm).normalize(); this.nor.push(_n.x, _n.y, _n.z); }
      }
      if (!o.smooth) {
        const j = start + i * 3;
        _a.set(this.pos[j], this.pos[j + 1], this.pos[j + 2]);
        _b.set(this.pos[j + 3], this.pos[j + 4], this.pos[j + 5]);
        _d.set(this.pos[j + 6], this.pos[j + 7], this.pos[j + 8]);
        _n.subVectors(_b, _a).cross(_d.sub(_a)).normalize();
        for (let k = 0; k < 3; k++) this.nor.push(_n.x, _n.y, _n.z);
      }
    }
    if (ng !== g) ng.dispose();
    g.dispose();
    return this;
  }

  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  /** ball (icosphere). o.d = detail; d:0 or o.flat keeps hard facets (gems, crystals) */
  ball(r, color, o = {}) {
    const flat = o.flat ?? o.d === 0;
    return this.add(new THREE.IcosahedronGeometry(r, flat ? (o.d ?? 0) : Math.max(o.d ?? 1, 2)), color, { ...o, smooth: !flat });
  }
  /** smooth sphere */
  orb(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.w ?? 18, o.h ?? 12), color, { ...o, smooth: true }); }
  /** round things are smooth; 3-5 sided ones stay faceted */
  cyl(rt, rb, h, color, o = {}) {
    const seg = o.seg ?? 8, flat = o.flat ?? seg <= 5;
    return this.add(new THREE.CylinderGeometry(rt, rb, h, flat ? seg : Math.max(seg, 12), 1, !!o.open), color, { ...o, smooth: !flat });
  }
  cone(r, h, color, o = {}) {
    const seg = o.seg ?? 7, flat = o.flat ?? seg <= 5;
    return this.add(new THREE.ConeGeometry(r, h, flat ? seg : Math.max(seg, 12)), color, { ...o, smooth: !flat });
  }
  tor(R, r, color, o = {}) { return this.add(new THREE.TorusGeometry(R, r, Math.max(o.rs ?? 6, 8), Math.max(o.ts ?? 14, 20), o.arc ?? Math.PI * 2), color, { ...o, smooth: !o.flat }); }
  /** half sphere dome */
  dome(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, Math.max(o.w ?? 12, 16), Math.max(o.h ?? 6, 8), 0, Math.PI * 2, 0, Math.PI / 2), color, { ...o, smooth: !o.flat }); }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = MAT.lambert, shadow = true) {
    const m = new THREE.Mesh(this.build(), mat);
    m.castShadow = shadow; m.receiveShadow = false;
    return m;
  }
}

// ---------- shared materials (physically based; the names are kept from the first version) ----------
export const MAT = {
  lambert: pbr({ roughness: 0.78 }),                                   // painted / matte surfaces
  shiny: pbr({ roughness: 0.3, metalness: 0.6 }, { bump: 0.25, rough: 0.18, tone: 0.08 }),   // metal
  rubber: pbr({ roughness: 0.92 }, { bump: 0.8 }),
  glow: glowMat(),
  glowFogless: glowMat({ fog: false }),
  flash: glowMat({ vertexColors: false, gain: 1.6 }),
  flashBig: glowMat({ vertexColors: false, gain: 0.62 }),   // giants: a white blink that does not bloom out the whole screen
  glass: new THREE.MeshStandardMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.42, roughness: 0.04, metalness: 0.35 }),
  additive: (hex, opacity = 1) => {
    const m = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    m.color.multiplyScalar(GFX.hdr ? 1.8 : 1);
    return m;
  },
};

const tintCache = new Map();
/** material that multiplies vertex colours by a tint (shared per tint) */
export function tinted(hex, shiny = false) {
  const key = hex + (shiny ? 's' : '');
  if (!tintCache.has(key)) tintCache.set(key, shiny ? pbr({ color: hex, roughness: 0.3, metalness: 0.6 }, { bump: 0.25, rough: 0.18, tone: 0.08 }) : pbr({ color: hex, roughness: 0.78 }));
  return tintCache.get(key);
}
