// ─────────────────────────────────────────────────────────────
// dye.js — blue food dye sprayed on the snow, the way race
// crews mark a line, a jump and the edge of a landing. Strips
// follow the snow and carry its light and shade.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { lit, noiseTexture } from './kit.js';
import { courseX, heightAt, normalAt } from './terrain.js';

let _mat = null;
function material() {
  return _mat ??= lit({
    key: 'dye', shade: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    patch: sh => {
      sh.uniforms.uNoise = { value: noiseTexture() };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aAt; varying vec3 vAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = aAt;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uNoise;')
        .replace('#include <normal_fragment_maps>', `
          // a spray can held at the hip: dense in the middle, speckled at the rim, thicker here and there
          float n = texture2D( uNoise, vAt.yz * vec2( 0.31, 0.11 ) ).r, g = texture2D( uNoise, vAt.yz * 2.3 ).a;
          float rim = 1.0 - smoothstep( 0.30 + 0.45 * n, 1.0, abs( vAt.x ) );
          diffuseColor.rgb = mix( vec3( 0.045, 0.25, 0.78 ), vec3( 0.20, 0.46, 0.84 ), smoothstep( 0.3, 0.9, n ) );
          diffuseColor.a = rim * ( 0.62 + 0.38 * g ) * 0.86;`);
    },
  });
}

// strips: [{ pts: [[d, s], …], half }], d metres right of the centre line, s metres down the piste.
// Returns a mesh; whoever made it adds it to the scene and disposes of its geometry.
export function dye(strips) {
  const pos = [], nor = [], at = [], idx = [], n = { x: 0, y: 1, z: 0 };
  for (const { pts, half } of strips) {
    // a station every 70 cm or so
    const P = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7));
      for (let k = 0; k < m; k++) P.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]);
    }
    P.push(pts[pts.length - 1]);
    let run = 0;
    P.forEach(([d, s], i) => {
      const p = P[Math.max(i - 1, 0)], q = P[Math.min(i + 1, P.length - 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      if (i) run += Math.hypot(d - P[i - 1][0], s - P[i - 1][1]);
      const base = pos.length / 3;
      for (const e of [-1, 0, 1]) {
        const ds = s - (q[0] - p[0]) / l * half * e, z = -ds, x = courseX(z) + d + (q[1] - p[1]) / l * half * e;
        normalAt(x, z, n);
        pos.push(x, heightAt(x, z) + 0.025, z); nor.push(n.x, n.y, n.z); at.push(e, run + d, e * half);
      }
      if (i) for (const k of [0, 1]) { const a = base - 3 + k, c = base + k; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material());
  m.renderOrder = -4; m.receiveShadow = true;
  return m;
}
