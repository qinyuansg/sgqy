// Loads the compact model packs in assets/m: quantised, delta-coded meshes with baked occlusion, kept in plain JSON files.
import * as THREE from 'three';
import { clay } from './mat.js';
const packs = {}, un = v => (v >>> 1) ^ -(v & 1), cls = v => v < 2 ? 0 : v < 8 ? 1 : v < 32 ? 2 : 3, cl8 = v => cls(v > 127 ? (256 - v) * 2 : v * 2);
// Adaptive range decoder: one small bit-tree of probabilities per kind of data.
function reader(s) {
  const t = atob(s), n = t.length, B = new Uint8Array(n); for (let i = 0; i < n; i++) B[i] = t.charCodeAt(i); const P = new Uint16Array(32 * 5 * 256).fill(1024); let at = 5, code = (B[1] << 24 | B[2] << 16 | B[3] << 8 | B[4]) >>> 0, range = 0xffffffff;
  const byte = c => { let m = 1; for (c <<= 8; m < 256;) { const p = P[c + m], b = (range >>> 11) * p; if (code < b) { range = b; P[c + m] = p + ((2048 - p) >> 4); m <<= 1; } else { range -= b; code -= b; P[c + m] = p - (p >> 4); m = m << 1 | 1; } while (range < 16777216) { range = (range << 8) >>> 0; code = (code << 8 | B[at++]) >>> 0; } } return m & 255; };
  return { u8(k, n) { const o = new Uint8Array(n); let q = 0; for (let i = 0; i < n; i++) o[i] = q = byte(k * 5 + cl8(q)); return o; }, u16(k, n) { const o = new Uint16Array(n); let h = 0, l = 0; for (let i = 0; i < n; i++) { const a = byte(k * 5 + cls(h)), b = byte((k + 1) * 5 + (a ? 4 : cls(l))); o[i] = a << 8 | b; h = a; l = a ? 255 : b; } return o; } };
}
const sum8 = a => { let s = 0; for (let i = 0; i < a.length; i++) a[i] = s = s + a[i] & 255; return a; };
const image = url => new Promise(res => { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; res(t); }; im.onerror = () => res(null); im.src = url; });
function geometry(d, R) {
  const n = d.v, idx = new Uint16Array(d.i); { const c = R.u16(0, d.i); let hw = 0; for (let i = 0; i < d.i; i++) { idx[i] = hw - c[i]; if (!c[i]) hw++; } }
  const pos = new Float32Array(n * 3); for (let c = 0; c < 3; c++) { const g = R.u16(2 + c * 2, n); let a = 0; for (let i = 0; i < n; i++) { a += un(g[i]); pos[i * 3 + c] = d.o[c] + a * d.s; } }
  const nor = new Int8Array(n * 4), O = [sum8(R.u8(8, n)), sum8(R.u8(9, n))]; for (let i = 0; i < n; i++) { let x = O[0][i] / 127.5 - 1, y = O[1][i] / 127.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } const l = 127 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l; }
  const col = new Uint8Array(n * 4).fill(255); for (let c = 0; c < 3; c++) { const s = sum8(R.u8(10 + c, n)); for (let i = 0; i < n; i++) col[i * 4 + c] = s[i]; }
  const M = new Uint8Array(n * 4), ao = sum8(R.u8(13, n)), q = sum8(R.u8(14, n)); for (let i = 0; i < n; i++) { const g = (q[i] & 15) * 17; M[i * 4] = ao[i] * 4; M[i * 4 + 1] = g; M[i * 4 + 2] = (q[i] >> 4) * 17; M[i * 4 + 3] = 255 - g * .75; }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(col, 4), 3, 0, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4, true));
  if (d.x) { const uv = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const q = R.u16(16 + c * 2, n); let a = 0; for (let i = 0; i < n; i++) { a += un(q[i]); uv[i * 2 + c] = a / 4095; } } const on = sum8(R.u8(20, n)); for (let i = 0; i < n; i++) if (!on[i]) uv[i * 2] = -1; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  if (d.k) { const j = sum8(R.u8(21, n)), w = sum8(R.u8(22, n)), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = j[i] & 15; J[i * 4 + 1] = j[i] >> 4; W[i * 4] = w[i]; W[i * 4 + 1] = 255 - w[i]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); }
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** Load one pack once. Resolves to { parts: {name: {geo, t, up}}, mat, matD, matT, skel, inv }. */
export function load(name) {
  return packs[name] ||= (async () => {
    const r = await fetch(`assets/m/${name}.json`); if (!r.ok) throw new Error(name + ' ' + r.status); const H = await r.json(), tex = H.tex ? await image('assets/m/' + H.tex) : null, R = reader(H.d), P = { name, parts: {}, skel: H.skel, inv: H.inv, tex };
    for (const d of H.m) P.parts[d.n] = { n: d.n, geo: Object.assign(geometry(d, R), { keep: true }), t: d.t, up: d.up, tex: !!d.x, two: !!d.d };
    P.mat = clay(); P.matD = clay({ side: THREE.DoubleSide }); P.matT = tex ? clay({ map: tex, own: 1, paint: PICT }) : null; packs[name].v = P; return P;
  })().catch(e => { delete packs[name]; throw e; });
}
// Triangles without a picture carry u < 0 and keep their own paint.
const PICT = 'if ( vMapUv.x < -.001 ) { diffuseColor.rgb = diffuseColor.rgb / max( sampledDiffuseColor.rgb, vec3( .003 ) ); }';
export const ready = name => packs[name]?.v;
export const matOf = (P, q) => q.tex ? P.matT : q.two ? P.matD : P.mat;
/** A single prop out of a loaded pack. */
export function piece(name, part, o = {}) { const P = ready(name), q = P.parts[part], m = new THREE.Mesh(q.geo, o.mat || matOf(P, q)); m.castShadow = o.shadow !== false; m.receiveShadow = true; return m; }
