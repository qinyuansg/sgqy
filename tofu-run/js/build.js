// ─────────────────────────────────────────────────────────────
// build.js — solid things with real surfaces. A Builder collects
// boards, walls, panes and tubes at their true size into one
// geometry; every face takes its picture (larch, masonry, lit
// windows) by the metre. One material draws all of them:
// snow settles on whatever faces up, windows and lamps come on
// as the light goes, glass and metal reflect the sky.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { lit, LIGHT_BODY } from './kit.js';

// what a face is made of: a layer of facade.jpg, or a plain colour, or a light, or the cloth of a race gate (needs builtMaterial's `cloth`)
export const WOOD = 0, STONE = 1, GLASS = 2, PLAIN = -1, LAMP = -2, FLOOD = -3, CLOTH = -4;
const METRES = [3.0, 2.4, 2.4];                   // what one picture covers

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();

// Everywhere below, `s` is a surface: { c: colour, l: layer, f: reflectance head-on (0 = matt) }
export class Builder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.t = [];
    this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3();
  }

  // everything added from now on is placed by matrix m (none: as given)
  at(m) {
    if (m) this.M.copy(m); else this.M.identity();
    this.N.getNormalMatrix(this.M);
    return this;
  }

  _vert(p, n, s, u, v) {
    _a.copy(p).applyMatrix4(this.M); this.p.push(_a.x, _a.y, _a.z);
    _a.copy(n).applyMatrix3(this.N).normalize(); this.n.push(_a.x, _a.y, _a.z);
    _c.set(s.c ?? 0xffffff); this.c.push(_c.r, _c.g, _c.b);
    this.t.push(u, v, s.l ?? PLAIN, s.f ?? 0);
  }

  // corners counter-clockwise as seen from outside; `nn` gives them normals of their own, `uv` picture places
  quad(a, b, c, d, s, nn = null, uv = null) {
    _n.crossVectors(_a.subVectors(b, a), _b.subVectors(d, a));
    if (_n.lengthSq() < 1e-12) _n.crossVectors(_a.subVectors(c, b), _b.subVectors(d, b));
    _n.normalize();
    const n = _n.clone(), pts = [a, b, c, d], M = METRES[s.l] ?? 1;
    // the picture lies flat on the face, upright, by the metre
    const h = Math.hypot(n.x, n.z), ux = h > 0.3 ? n.z / h : 1, uz = h > 0.3 ? -n.x / h : 0;
    const place = i => uv ? uv[i] : [(pts[i].x * ux + pts[i].z * uz) / M, h > 0.3 ? -pts[i].y / M : pts[i].z / M];
    for (const i of [0, 1, 2, 0, 2, 3]) this._vert(pts[i], nn ? nn[i] : n, s, ...place(i));
    return this;
  }
  tri(a, b, c, s) { return this.quad(a, b, c, c, s); }

  // a box of size w × h × d standing on (x, y, z)
  box(w, h, d, x, y, z, s, ry = 0, rx = 0, rz = 0) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    const P = (i, j, k) => new THREE.Vector3(i * w / 2, j * h, k * d / 2).applyQuaternion(q).add(new THREE.Vector3(x, y, z));
    const f = (a, b, c, e) => this.quad(P(...a), P(...b), P(...c), P(...e), s);
    f([-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]); f([1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]);
    f([1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]); f([-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]);
    f([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); f([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]);
    return this;
  }

  // a round bar or tube from a to b ([x, y, z]), radius r at a and r2 at b
  tube(a, b, r, s, sides = 8, r2 = r, caps = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), ax = B.clone().sub(A).normalize();
    const e1 = new THREE.Vector3(Math.abs(ax.y) > 0.9 ? 1 : 0, Math.abs(ax.y) > 0.9 ? 0 : 1, 0).cross(ax).normalize(), e2 = ax.clone().cross(e1);
    const ring = i => e1.clone().multiplyScalar(Math.cos(i / sides * 6.28319)).addScaledVector(e2, Math.sin(i / sides * 6.28319));
    for (let i = 0; i < sides; i++) {
      const n0 = ring(i), n1 = ring(i + 1), at = (P, n, q) => P.clone().addScaledVector(n, q);
      const a0 = at(A, n0, r), a1 = at(A, n1, r), b0 = at(B, n0, r2), b1 = at(B, n1, r2);
      this.quad(a0, a1, b1, b0, s, [n0, n1, n1, n0]);
      if (caps && r2 > 0) this.tri(B, b0, b1, s);
      if (caps && r > 0) this.tri(A, a1, a0, s);
    }
    return this;
  }

  // a shape drawn in (x, y), counter-clockwise, pulled from z0 to z1 > z0; `soft` rounds its edges
  extrude(shape, z0, z1, s, soft = false, ends = true) {
    const V = shape.map(([x, y]) => new THREE.Vector2(x, y)), n = V.length;
    const side = i => { const a = V[i % n], b = V[(i + 1) % n]; return new THREE.Vector3(b.y - a.y, a.x - b.x, 0).normalize(); };
    for (let i = 0; i < n; i++) {
      const a = V[i], b = V[(i + 1) % n], m = side(i);
      const na = soft ? side(i + n - 1).add(m).normalize() : m, nb = soft ? side(i + 1).add(m).normalize() : m;
      const P = (v, z) => new THREE.Vector3(v.x, v.y, z);
      this.quad(P(a, z1), P(a, z0), P(b, z0), P(b, z1), s, [na, na, nb, nb]);
    }
    if (ends) {
      for (const t of THREE.ShapeUtils.triangulateShape(V, [])) {
        const [a, b, c] = t.map(k => V[k]);
        const ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0, q = ccw ? [a, b, c] : [a, c, b];
        this.tri(...q.map(v => new THREE.Vector3(v.x, v.y, z1)), s);
        this.tri(...q.reverse().map(v => new THREE.Vector3(v.x, v.y, z0)), s);
      }
    }
    return this;
  }

  // a body lofted through rounded-rectangle rings [{ y, x: half-width, z: half-length }], corner sharpness k;
  // surf(ring, i, n) says what each facet is made of
  loft(rings, n, k, surf) {
    const at = (r, i) => {
      const a = i / n * 6.28319 + 6.28319 / n / 2, c = Math.cos(a), q = Math.sin(a);
      const f = 1 / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(q), k), 1 / k);
      return new THREE.Vector3(r.x * c * f, r.y, r.z * q * f);
    };
    const nor = (j, i) => {
      const up = at(rings[Math.min(j + 1, rings.length - 1)], i).sub(at(rings[Math.max(j - 1, 0)], i));
      const v = new THREE.Vector3().crossVectors(up, at(rings[j], i + 1).sub(at(rings[j], i - 1)));
      return v.lengthSq() > 1e-12 ? v.normalize() : v.set(0, j ? 1 : -1, 0);           // where it closes to a point
    };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const A = rings[j], B = rings[j + 1];
      this.quad(at(A, i + 1), at(A, i), at(B, i), at(B, i + 1), surf(j, i, n), [nor(j, i + 1), nor(j, i), nor(j + 1, i), nor(j + 1, i + 1)]);
    }
    return this;
  }

  // a window w × h, its lower edge in the middle at (x, y, z), looking toward +z turned by ry; pane 0 … 3
  window(w, h, x, y, z, ry = 0, pane = 0, frame = 0x2a1f18) {
    const M0 = this.M.clone();
    this.at(M0.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)));
    this.box(w + 0.16, 0.10, 0.14, 0, -0.10, 0.05, { c: frame });
    const u = (pane & 1) * 0.5 + 0.004, v = (pane >> 1) * 0.5 + 0.004, q = 0.492, V = (i, j) => new THREE.Vector3(i * w / 2, j * h, 0.05);
    this.quad(V(-1, 0), V(1, 0), V(1, 1), V(-1, 1), { l: GLASS }, null, [[u, v + q], [u + q, v + q], [u + q, v], [u, v]]);
    this.box(w + 0.12, 0.08, 0.10, 0, h, 0.02, { c: frame });
    return this.at(M0);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aTex', new THREE.Float32BufferAttribute(this.t, 4));
    return g;
  }
}

// ---------- the material ----------
const U = { uFacade: { value: null }, uBurn: { value: { x: 0, y: 0, z: 0 } } };   // x: windows and lanterns, y: floodlights, z: seconds, for what moves in the wind
export function burn(lamps, flood) { U.uBurn.value.x = lamps; U.uBurn.value.y = flood; }
export function breeze(dt) { U.uBurn.value.z = (U.uBurn.value.z + dt) % 628.3185; }

let _load = null;
// resolves when facade.jpg has arrived and been cut into its three layers; the fourth, the gates' cloth, is drawn here
export function facadeReady() {
  return _load ??= new Promise(done => {
    const make = data => {
      const t = new THREE.DataArrayTexture(data, data.length === 16 ? 1 : 512, data.length === 16 ? 1 : 512, 4);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      U.uFacade.value?.dispose(); U.uFacade.value = t;
    };
    make(new Uint8Array(16).fill(120));
    new THREE.ImageLoader().load(new URL('./tex/facade.jpg', import.meta.url).href, img => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 2048;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); clothPicture(g, 1536);
      make(new Uint8Array(g.getImageData(0, 0, 512, 2048).data.buffer)); done(true);
    }, undefined, () => done(false));
  });
}

// The cloth of a gate, 75 × 50 cm on 512 × 512, from row `top`. Red: how light the weave is; green: white print; blue: how much light it lets through
function clothPicture(g, top) {
  const mx = 512 / 0.75, my = 512 / 0.5, col = (r, q, b) => { g.fillStyle = `rgb(${r},${q},${b})`; }, box = (x, y, w, h) => g.fillRect(x * mx, top + y * my, w * mx, h * my);
  col(150, 0, 235); g.fillRect(0, top, 512, 512);
  for (let i = 0; i < 512; i += 4) { g.fillStyle = `rgba(${(i / 4) % 2 ? 190 : 100},0,235,.30)`; g.fillRect(0, top + i, 512, 2); g.fillRect(i, top, 2, 512); }
  // print: the race's name
  g.save(); g.translate(256, top + 262); g.scale(mx / my, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; col(150, 255, 90);
  let s = 190; do { s -= 4; g.font = `italic 900 ${s}px Inter, "Helvetica Neue", Arial, sans-serif`; } while (g.measureText('TOFU RUN').width > 0.52 * my);
  g.fillText('TOFU RUN', 0, 0); g.restore();
  // hems: doubled, stitched; an eyelet in each corner
  const hem = 0.024;
  col(128, 0, 95); for (const q of [[0, 0, 0.75, hem], [0, 0.5 - hem, 0.75, hem], [0, 0, hem, 0.5], [0.75 - hem, 0, hem, 0.5]]) box(...q);
  col(70, 0, 95);
  for (let x = hem; x < 0.75 - hem; x += 0.011) for (const y of [hem - 0.004, 0.5 - hem + 0.002]) box(x, y, 0.007, 0.002);
  for (let y = hem; y < 0.5 - hem; y += 0.011) for (const x of [hem - 0.004, 0.75 - hem + 0.002]) box(x, y, 0.002, 0.007);
  for (const x of [0.040, 0.71]) for (const y of [0.012, 0.488]) { col(60, 150, 0); g.beginPath(); g.ellipse(x * mx, top + y * my, 0.008 * mx, 0.008 * my, 0, 0, 7); g.fill(); col(10, 0, 0); g.beginPath(); g.ellipse(x * mx, top + y * my, 0.004 * mx, 0.004 * my, 0, 0, 7); g.fill(); }
}

const SURFACE = /* glsl */`
  vec3 upN = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
  bool glass = abs( vTex.z - 2.0 ) < 0.5, cloth = vTex.z < -3.5;
  float thin = 0.0;                                 // how much of the light behind it comes through
  vec3 pic = texture( uFacade, vec3( vTex.xy, cloth ? 3.0 : max( floor( vTex.z + 0.5 ), 0.0 ) ) ).rgb;
  if ( ! cloth ) pic = vTex.z < -0.5 ? vec3( 0.222 ) : pic * pic;
  float lie = glass || vTex.z < -1.5 ? 0.0 : smoothstep( 0.52, 0.78, upN.y );
  #ifdef BARE
    lie = 0.0;
  #endif
  if ( glass ) {
    diffuseColor.rgb = pic * 0.25;
    totalEmissiveRadiance += pic * ( 0.03 + 1.9 * uBurn.x );
  } else if ( cloth ) {
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.40 + 1.02 * pic.r ), vec3( 0.78 ), smoothstep( 0.25, 0.75, pic.g ) );
    thin = 0.62 * pic.b;
  } else if ( vTex.z < -2.5 ) totalEmissiveRadiance += diffuseColor.rgb * ( 0.3 + 16.0 * uBurn.y );
  else if ( vTex.z < -1.5 ) totalEmissiveRadiance += diffuseColor.rgb * ( 0.1 + 5.0 * uBurn.x );
  else diffuseColor.rgb = mix( min( diffuseColor.rgb * pic * 4.5, vec3( 0.95 ) ), vec3( 0.86, 0.89, 0.93 ), lie );`;
const SHEEN = LIGHT_BODY + /* glsl */`
  #ifdef CLOTH
    if ( thin > 0.0 ) {
      irradiance += thin * ( uSunE * max( - dot( wN, uSunW ), 0.0 ) * sunVis + mix( uGndE * gndVis, uSkyE, 0.5 - 0.5 * wN.y ) * skyVis );
      if ( uFloodE.x > 0.0 ) irradiance += thin * floodAt( wP, - wN, 1.0 );
    }
  #endif
  float f0 = glass ? 0.07 : vTex.w * ( 1.0 - lie );
  if ( f0 > 0.004 ) {
    vec3 eyeW = normalize( cameraPosition - wP ), Rw = reflect( - eyeW, wN );
    float F = f0 + ( 1.0 - f0 ) * pow( clamp( 1.0 - dot( wN, eyeW ), 0.0, 1.0 ), 5.0 ) * ( glass ? 1.0 : 0.6 );
    vec3 under = mix( uGndE * 0.318, uHor, smoothstep( -0.25, 0.0, Rw.y ) );
    vec3 env = mix( under, skyIn( Rw ), smoothstep( -0.02, 0.05, Rw.y ) );
    float hl = pow( max( dot( normalize( uSunW + eyeW ), wN ), 0.0 ), 70.0 ) * 3.0;
    totalEmissiveRadiance += F * ( env * skyVis + uSunE * hl * sunFace * sunVis );
  }`;

// options as for lit(); bare: true keeps snow from settling (things that move); cloth: true for what has CLOTH in it
export function builtMaterial({ bare = false, cloth = false, ...opts } = {}) {
  facadeReady();
  const m = lit({
    vertexColors: true, solid: true, key: `built${bare ? 'B' : ''}${cloth ? 'C' : ''}`, ...opts,
    patch: sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aTex; varying vec4 vTex;${cloth ? ' uniform vec3 uBurn;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n vTex = aTex;${cloth ? ' transformed.z *= fill;' : ''}`);
      // the wind fills a panel more and less; its folds lie across z
      if (cloth) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float fill = 1.0;
        if ( aTex.z < -3.5 ) {
          float at = instanceMatrix[ 3 ].z + position.x * 2.6;
          fill += 0.42 * sin( uBurn.z * 5.3 + at ) + 0.24 * sin( uBurn.z * 8.9 + at * 2.3 + position.y * 3.0 );
          objectNormal.xy *= fill;
        }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vTex; uniform mediump sampler2DArray uFacade; uniform vec3 uBurn;')
        .replace('#include <normal_fragment_maps>', SURFACE)
        .replace('#include <lights_fragment_begin>', opts.shade
          ? SHEEN.replace('#include <shade_hook>', `{
              vec4 sh = texture2D( uShade, shadeUv( wP - uSunW * ( 1.0 / ( uSunW.y + 0.25 ) ) ) );
              sunVis = 1.0 - sh.r; skyVis = 1.0 - 0.4 * sh.g; lampVis = 0.6 * sh.a;
            }`) : SHEEN);
    },
  });
  if (bare) m.defines.BARE = '';
  if (cloth) m.defines.CLOTH = '';
  return m;
}

// ---------- many of the same ----------
// An InstancedMesh whose members come and go; only those present are drawn.
const _m = new THREE.Matrix4();
export class Flock {
  constructor(scene, geom, mat, cap) {
    this.mesh = new THREE.InstancedMesh(geom, mat, cap);
    this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false;
    this.cap = cap; this.who = [];
    scene.add(this.mesh);
  }
  // returns a handle for remove(), or null when there is no room
  add(m) {
    const i = this.who.length;
    if (i >= this.cap) return null;
    const h = { i };
    this.who.push(h); this.mesh.setMatrixAt(i, m); this._changed();
    return h;
  }
  set(h, m) { this.mesh.setMatrixAt(h.i, m); this.mesh.instanceMatrix.needsUpdate = true; }
  remove(h) {
    const last = this.who.pop();
    if (last !== h) { this.mesh.getMatrixAt(this.who.length, _m); this.mesh.setMatrixAt(h.i, _m); last.i = h.i; this.who[h.i] = last; }
    this._changed();
  }
  _changed() {
    this.mesh.count = this.who.length; this.mesh.visible = this.who.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
