// ─────────────────────────────────────────────────────────────
// kit.js — what every scenery module builds with: the light and
// the air all materials share, the one lit material, and small
// mesh-building helpers. Nothing in here knows about the mountain.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

// ═════════════ shared light ═════════════
// These objects are handed to the shaders by reference: sky.js writes them once
// a frame and every material sees the change. They have to be plain {x, y, z}
// objects — three.js copies its own vector classes, once per material.
const v3 = () => ({ value: { x: 0, y: 0, z: 0 } });
export const MASTS = 16;                       // floodlights known to the shaders at a time
export const LIGHT = {
  uSunE: v3(),        // sun or moon: irradiance on a face turned to it
  uSunW: v3(),        // … and the unit vector toward it (world space)
  uSkyE: v3(),        // the open sky on a face turned upward
  uGndE: v3(),        // the snow's bounce on a face turned downward
  uLampE: v3(),       // street lamps and lit windows, right under one
  uFloodE: v3(),      // floodlights: intensity (0 by day)
  uFloodN: v3(),      // x: index of the first mast in uMast, y: mast whose shadow is drawn, z: metres between masts
  uMast: { value: Array.from({ length: MASTS }, () => new THREE.Vector3(0, -1e4, 0)) },
  uZen: v3(), uLow: v3(), uHor: v3(), uGlow: v3(),     // the sky's colours, for reflections
};
export const AIR = {
  uAirSun: v3(),      // colour of the air looking toward the sun (the rest is scene.fog.color)
  uAirDir: v3(),      // unit vector toward the sun (world space)
};
// a THREE colour or vector into one of the objects above
export function put(u, c, k = 1) {
  const v = u.value;
  if (c.isColor) { v.x = c.r * k; v.y = c.g * k; v.z = c.b * k; } else { v.x = c.x * k; v.y = c.y * k; v.z = c.z * k; }
}

// ---------- the sky as a formula: the dome draws it, shiny things reflect it ----------
export const SKY_GLSL = /* glsl */`
  vec3 skyRad(vec3 d, vec3 sunW) {
    float h = max(d.y, 0.0), s = max(dot(d, sunW), 0.0);
    vec3 c = uZen + (uLow - uZen) * exp(-2.2 * h) + (uHor - uLow) * exp(-16.0 * h);
    float side = clamp(0.5 + 0.5 * dot(d.xz, sunW.xz) / max(length(d.xz) * length(sunW.xz), 1e-5), 0.0, 1.0);    // rounding must not make it negative: pow() breaks
    c = mix(c, uGlow, 0.75 * pow(side, 6.0) * exp(-9.0 * h) * (1.0 - smoothstep(0.1, 0.5, sunW.y)));
    return c + uGlow * (0.10 * pow(s, 9.0) + 0.42 * pow(s, 90.0));
  }
  // what a shiny thing sees of it in direction r
  vec3 skyIn(vec3 r) { vec3 d = vec3(r.x, max(r.y, 0.0), r.z); return skyRad(d / max(length(d), 1e-4), uSunW); }`;

// ---------- floodlights as a formula ----------
export const FLOOD_GLSL = /* glsl */`
  // floodlights: lamps with a wide flat beam, aimed across the piste and 40° down
  vec3 floodAt(vec3 P, vec3 N, float keyShadow) {
    float i0 = floor(-P.z / uFloodN.z + 0.5) - uFloodN.x;
    vec3 E = vec3(0.0);
    for (int k = -1; k <= 1; k++) {
      int i = int(i0) + k;
      if (i < 0 || i >= ${MASTS}) continue;
      vec3 L = uMast[i] - P;
      float r2 = dot(L, L), r = sqrt(r2);
      L /= r;
      float down = degrees(asin(clamp(L.y, -1.0, 1.0))) - 34.0;
      float side = degrees(atan(L.z, max(-L.x, 1e-3)));
      if (L.x > 0.0) side = 90.0 + 90.0 * L.x;
      float e = exp(-0.693 * (side * side / 3025.0 + down * down / 784.0)) / (r2 + 170.0) * (0.12 + 0.88 * max(dot(N, L), 0.0));
      E += e * (float(i) == uFloodN.y ? keyShadow : 1.0);
    }
    return E * uFloodE;
  }`;

// ---------- one light model for every lit material ----------
// Replaces three's own light loop: sun with the moving shadow and the standing
// shade (see shade.js), sky and bounce, and the floodlights of the night piste.
const LIGHT_PARS = /* glsl */`
  uniform vec3 uSunE, uSunW, uSkyE, uGndE, uLampE, uFloodE, uFloodN, uZen, uLow, uHor, uGlow;
  uniform vec3 uMast[${MASTS}];
  ${SKY_GLSL}
  #ifdef SHADE_TEX
    // R: how much of the sun trees and houses take away, G: how much of the sky, A: lamplight. Laid out
    // in (metres right of the centre line, metres down the piste), 1000 m long, going round and round.
    uniform sampler2D uShade;
  #endif
  ${FLOOD_GLSL}`;

const LIGHT_BODY = /* glsl */`
  vec3 geometryPosition = - vViewPosition;
  vec3 geometryNormal = normal;
  vec3 geometryViewDir = normalize( vViewPosition );
  vec3 geometryClearcoatNormal = vec3( 0.0 );
  vec3 iblIrradiance = vec3( 0.0 );
  vec3 wN = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
  vec3 wP = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz;
  float keyShadow = 1.0, sunVis = 1.0, skyVis = 1.0, gndVis = 1.0, lampVis = 0.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow ) keyShadow = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize,
      directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
  #endif
  float sunFace = max( dot( wN, uSunW ), 0.0 );
  #include <shade_hook>
  vec3 irradiance = uSunE * sunFace * sunVis * ( uFloodE.x > 0.0 ? 1.0 : keyShadow )
    + mix( uGndE * gndVis, uSkyE, 0.5 + 0.5 * wN.y ) * skyVis + uLampE * lampVis;
  if ( uFloodE.x > 0.0 ) irradiance += floodAt( wP, wN, keyShadow );
  #ifdef GLOSS
  {
    // polished things: the sky and the sun in them
    vec3 wV = normalize( cameraPosition - wP ), R = reflect( - wV, wN );
    float nv = max( dot( wN, wV ), 0.0 );
    vec3 F = mix( GLOSS_TINT, vec3( 1.0 ), pow( max( 1.0 - nv, 0.0 ), 5.0 ) * GLOSS );
    vec3 under = mix( uGndE * 0.318, uHor, smoothstep( -0.25, 0.0, R.y ) );
    vec3 env = mix( under, skyIn( R ), smoothstep( -0.02, 0.05, R.y ) );
    float hl = pow( max( dot( normalize( uSunW + wV ), wN ), 0.0 ), GLOSS_POW ) * ( GLOSS_POW + 8.0 ) * 0.04;
    totalEmissiveRadiance += F * ( env * skyVis + uSunE * hl * sunFace * sunVis * ( uFloodE.x > 0.0 ? 1.0 : keyShadow ) );
    if ( uFloodE.x > 0.0 ) totalEmissiveRadiance += F * floodAt( wP, R, 1.0 ) * 0.5;
  }
  #endif`;

// things on or near the piste stand in the shade the trees throw on the snow a metre below them
export const SHADE_UV_GLSL = /* glsl */`
  vec2 shadeUv(vec3 P) {
    float s = -P.z, k = smoothstep(70.0, 300.0, s) * step(70.0, s);
    float c = k * (26.0 * sin((s - 70.0) / 80.0) + 6.0 * sin((s - 70.0) / 41.0));
    return vec2((P.x - c) / 170.0 + 0.5, s / 1000.0);
  }`;
const SHADE_PARS = `#include <common>${SHADE_UV_GLSL}`;
const SHADE_HOOK = `{
    vec4 sh = texture2D( uShade, shadeUv( wP - uSunW * ( 1.0 / ( uSunW.y + 0.25 ) ) ) );
    sunVis = 1.0 - sh.r; skyVis = 1.0 - 0.4 * sh.g; lampVis = 0.6 * sh.a;
  }`;

// ---------- air: far things take on its colour, more so toward the sun ----------
const FOG_PARS = /* glsl */`
  #ifdef USE_FOG
    uniform vec3 fogColor, uAirSun, uAirDir;
    uniform float fogDensity;
    varying vec3 vFogPos;
    vec3 throughAir(vec3 c, float dist, vec3 dirW) {
      float g = max(dot(dirW, uAirDir), 0.0);
      vec3 air = mix(fogColor, uAirSun, g * g * g * (1.0 - 0.5 * uAirDir.y));
      return mix(air, c, exp(-pow(dist * fogDensity, 0.75)));
    }
  #endif`;
const FOG_BODY = /* glsl */`
  #ifdef USE_FOG
    gl_FragColor.rgb = throughAir(gl_FragColor.rgb, length(vFogPos), normalize((vec4(vFogPos, 0.0) * viewMatrix).xyz));
  #endif`;

// ---------- into three.js ----------
(function patch() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogPos;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogPos = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = FOG_PARS;
  C.fog_fragment = FOG_BODY;
  C.shade_hook = '';
  C.lights_pars_begin += LIGHT_PARS;
  C.lights_fragment_begin = LIGHT_BODY;
  // the moving shadow: fades out toward the edge of its box; the cheap filter is a plain 2 × 2
  const s = C.shadowmap_pars_fragment;
  const a = s.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  C.shadowmap_pars_fragment = (s.slice(0, a) + /* glsl */`#if defined( SHADOWMAP_TYPE_PCF )
      vec2 tx = 1.0 / shadowMapSize, uv = shadowCoord.xy * shadowMapSize - 0.5, f = fract( uv );
      uv = ( floor( uv ) + 0.5 ) * tx;
      shadow = mix(
        mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( tx.x, 0.0 ), shadowCoord.z ), f.x ),
        mix( texture2DCompare( shadowMap, uv + vec2( 0.0, tx.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + tx, shadowCoord.z ), f.x ), f.y );
      ` + s.slice(b)).replace('}\n\t\treturn shadow;', `
      vec2 rim = abs( shadowCoord.xy - 0.5 );
      shadow = mix( shadow, 1.0, smoothstep( 0.42, 0.5, max( rim.x, rim.y ) ) );
      }
      return shadow;`);
  for (const lib of Object.values(THREE.ShaderLib)) {
    if ('fogColor' in lib.uniforms) Object.assign(lib.uniforms, AIR);
    if ('directionalLights' in lib.uniforms) Object.assign(lib.uniforms, LIGHT);
  }
  Object.assign(THREE.UniformsLib.fog, AIR);
})();

// ═════════════ materials ═════════════
// the shade texture is drawn by shade.js; materials take it from here
export const SHADE = { value: null };

// With multisampling a pixel is worked out at its middle even if the triangle covers only its rim. For a sliver of a
// triangle that means reading colour, normal and place far outside it: wild numbers, a flashing dot, on some graphics
// chips a broken one that the glow then blows up. So solid things are read at a point inside the triangle. (Not the
// snow: there it would leave a faint dotted line along the edges of the mesh.)
function centroid(glsl) {
  const open = t => t.replace(/^[ \t]*#include +<([\w./]+)>/gm, (all, name) => THREE.ShaderChunk[name] === undefined ? all : open(THREE.ShaderChunk[name]));
  return open(glsl).replace(/(^|[;{\n])([ \t]*)varying /g, '$1$2centroid varying ');
}

// The one lit material. Options besides MeshLambertMaterial's own:
//   shade: true            it stands on or near the piste and gets the trees' shade
//   gloss: [f0, power]     it is polished: reflectance head-on (number or [r, g, b]) and tightness of the highlight
//   patch(shader)          further changes to the shader; needs `key`, a name for them
//   solid: true            a thing made of many small triangles: read safely at their rims (see centroid)
export function lit({ shade = false, gloss = null, patch = null, key = '', solid = false, ...opts } = {}) {
  const m = new THREE.MeshLambertMaterial(opts);
  m.defines = {};
  if (shade) m.defines.SHADE_TEX = '';
  if (gloss) {
    const f = Array.isArray(gloss[0]) ? gloss[0] : [gloss[0], gloss[0], gloss[0]];
    m.defines.GLOSS = '1.0';
    m.defines.GLOSS_TINT = `vec3(${f.map(v => v.toFixed(3)).join(',')})`;
    m.defines.GLOSS_POW = gloss[1].toFixed(1);
  }
  m.onBeforeCompile = sh => {
    patch?.(sh);                                 // first: it may bring a light model of its own
    if (shade) {
      sh.uniforms.uShade = SHADE;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', SHADE_PARS)
        .replace('#include <lights_fragment_begin>', LIGHT_BODY.replace('#include <shade_hook>', SHADE_HOOK));
    }
    if (solid) { sh.vertexShader = centroid(sh.vertexShader); sh.fragmentShader = centroid(sh.fragmentShader); }
  };
  m.customProgramCacheKey = () => `${shade ? 'S' : ''}${solid ? 'C' : ''}${key}`;
  return m;
}
export { LIGHT_BODY };

// ---------- noise, tileable, the same picture for everyone ----------
// R, G: two independent clouds of 5 octaves · B: ridges · A: fine grain
let _noise = null;
export function noiseTexture() {
  if (_noise) return _noise;
  const N = 256, px = new Uint8Array(N * N * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (f0, oct, ridge) => {
    const out = new Float32Array(N * N);
    for (let o = 0, f = f0, a = 1; o < oct; o++, f *= 2, a *= 0.5) {
      const g = new Float32Array(f * f * 2);
      for (let i = 0; i < f * f; i++) { const t = rnd() * 6.2832; g[i * 2] = Math.cos(t); g[i * 2 + 1] = Math.sin(t); }
      for (let y = 0; y < N; y++) {
        const v = y * f / N, y0 = v | 0, fy = v - y0, y1 = (y0 + 1) % f, wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
        for (let x = 0; x < N; x++) {
          const u = x * f / N, x0 = u | 0, fx = u - x0, x1 = (x0 + 1) % f, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
          const dot = (ix, iy, dx, dy) => { const k = (iy * f + ix) * 2; return g[k] * dx + g[k + 1] * dy; };
          const p = dot(x0, y0, fx, fy), q = dot(x1, y0, fx - 1, fy), r = dot(x0, y1, fx, fy - 1), s = dot(x1, y1, fx - 1, fy - 1);
          const n = (p + (q - p) * wx) * (1 - wy) + (r + (s - r) * wx) * wy;
          out[y * N + x] += a * (ridge ? 0.5 - Math.abs(n) * 1.6 : n);
        }
      }
    }
    return out;
  };
  const chans = [layer(4, 5, false), layer(4, 5, false), layer(6, 4, true)];
  chans.forEach((c, k) => {
    let m = 0, d = 0;
    for (const v of c) m += v / c.length;
    for (const v of c) d += (v - m) ** 2 / c.length;
    d = Math.sqrt(d);
    for (let i = 0; i < c.length; i++) px[i * 4 + k] = Math.max(0, Math.min(255, 127.5 + (c[i] - m) / d * 46));
  });
  for (let i = 0; i < N * N; i++) px[i * 4 + 3] = rnd() * 255;
  _noise = new THREE.DataTexture(px, N, N);
  _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping;
  _noise.magFilter = THREE.LinearFilter; _noise.minFilter = THREE.LinearMipmapLinearFilter;
  _noise.generateMipmaps = true; _noise.anisotropy = 4;
  _noise.needsUpdate = true;
  return _noise;
}

// ═════════════ building meshes ═════════════
// parts: [{geom, matrix, color}] → single non-indexed BufferGeometry with vertex colors
export function mergeParts(parts) {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const p of parts) {
    const g = p.geom.index ? p.geom.toNonIndexed() : p.geom.clone();
    if (p.matrix) g.applyMatrix4(p.matrix);
    const flip = p.matrix && p.matrix.determinant() < 0;
    const pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color;
    c.set(p.color ?? 0xffffff);
    for (let k = 0; k < pa.count; k++) {
      const i = flip && k % 3 ? k + (k % 3 === 1 ? 1 : -1) : k;      // a mirrored part keeps its outside outside
      v.fromBufferAttribute(pa, i); pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(na, i); nor.push(n.x, n.y, n.z);
      if (ca) col.push(ca.getX(i) * c.r, ca.getY(i) * c.g, ca.getZ(i) * c.b);
      else col.push(c.r, c.g, c.b);
    }
    g.dispose();
    p.geom.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// a placement matrix: position, scale, turn about the vertical (then x, then z)
export function m4(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
            new THREE.Vector3(sx, sy, sz));
  return m;
}

// a straight bar from a to b ([x, y, z] each): round, or square with sides = 4
export function bar(a, b, r, color, sides = 6, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r2, r, len, sides, 1);
  if (sides === 4) g.rotateY(Math.PI / 4);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return { geom: g, matrix: new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), color };
}
export function box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) {
  return { geom: new THREE.BoxGeometry(w, h, d), matrix: m4(x, y, z, 1, 1, 1, ry, rx, rz), color };
}

// the matrix of an instance that is not in use
export const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// An InstancedMesh used as a slot pool: pop a slot from `free` and set its
// matrix to show an instance, set it to ZERO and push the slot back to hide it.
export function instanced(scene, geom, mat, cap) {
  const mesh = new THREE.InstancedMesh(geom, mat, cap);
  mesh.frustumCulled = false;
  for (let i = 0; i < cap; i++) mesh.setMatrixAt(i, ZERO);
  mesh.instanceMatrix.needsUpdate = true;
  const free = [];
  for (let i = cap - 1; i >= 0; i--) free.push(i);
  scene.add(mesh);
  return { mesh, free };
}
