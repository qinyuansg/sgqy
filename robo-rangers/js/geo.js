// ─────────────────────────────────────────────────────────────
// geo — tiny procedural mesh builder. Every model in the game is
// assembled from primitives here and merged into one vertex-coloured
// BufferGeometry so it costs a single draw call.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';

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
    const jit = o.jit || 0;
    const start = this.pos.length;
    for (let i = 0; i < pa.count; i += 3) {
      const shade = jit ? 1 + (Math.random() - 0.5) * jit : 1;
      for (let k = 0; k < 3; k++) {
        _a.fromBufferAttribute(pa, i + k);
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
  /** faceted ball (icosahedron); o.d = detail */
  ball(r, color, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 1), color, o); }
  /** smooth sphere */
  orb(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.w ?? 14, o.h ?? 10), color, { ...o, smooth: true }); }
  cyl(rt, rb, h, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 8, 1, !!o.open), color, o); }
  cone(r, h, color, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.seg ?? 7), color, o); }
  tor(R, r, color, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.rs ?? 6, o.ts ?? 14, o.arc ?? Math.PI * 2), color, o); }
  /** half sphere dome */
  dome(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.w ?? 12, o.h ?? 6, 0, Math.PI * 2, 0, Math.PI / 2), color, o); }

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

// ---------- shared materials ----------
export const MAT = {
  lambert: new THREE.MeshLambertMaterial({ vertexColors: true }),
  shiny: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x666666 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glowFogless: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
  flash: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  glass: new THREE.MeshPhongMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.5, shininess: 140, specular: 0xffffff }),
  additive: (hex, opacity = 1) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
};

const tintCache = new Map();
/** lambert material that multiplies vertex colours by a tint (shared per tint) */
export function tinted(hex, shiny = false) {
  const key = hex + (shiny ? 's' : '');
  if (!tintCache.has(key)) {
    tintCache.set(key, shiny
      ? new THREE.MeshPhongMaterial({ vertexColors: true, color: hex, shininess: 60, specular: 0x555555 })
      : new THREE.MeshLambertMaterial({ vertexColors: true, color: hex }));
  }
  return tintCache.get(key);
}
