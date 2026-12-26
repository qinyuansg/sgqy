// ─────────────────────────────────────────────────────────────
// Rocks — boulders as they lie on a mountain in winter: a block of
// gneiss broken along its joints and weathered round at the edges,
// a cushion of snow on its back, a drift about its foot. A shape is
// one metre in radius and stands on y = 0; the material finds the
// broken faces again for every pixel, so that a few hundred
// triangles are enough.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { lit, LIGHT_BODY, noiseTexture } from './kit.js';
import { SNOW } from './look.js';

const TAU = Math.PI * 2, CUTS = 11;

// flat: height of the block against its width · lift: how far its middle lies above the ground
// cap: depth of the snow on it · steep: how steep a face (its normal's y) still holds snow · n: facets round it
function boulder({ seed, flat, lift, cap, steep, n, rows }) {
  let q = seed * 97.3;
  const rnd = () => { q = Math.sin(q * 12.9898 + 4.1) * 43758.5453; q -= Math.floor(q); return q; }, rr = (a, b) => a + (b - a) * rnd();
  // the faces: three pairs of joints about square to one another, and a few corners knocked off; each stored as normal / distance
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.4, 0.4), rr(0, TAU), rr(-0.3, 0.3))), cuts = [];
  for (const [axis, near, far] of [[[1, 0, 0], 0.70, 0.98], [[0, 1, 0], 0.72, 0.86], [[0, 0, 1], 0.66, 0.92]]) {
    for (const s of [1, -1]) cuts.push(new THREE.Vector3(...axis).multiplyScalar(s / rr(near, far)).applyQuaternion(turn));
  }
  while (cuts.length < CUTS) cuts.push(new THREE.Vector3(rr(-1, 1), rr(-0.2, 0.9), rr(-1, 1)).normalize().divideScalar(rr(0.80, 0.97)));
  const w = Array.from({ length: 6 }, () => [rr(-1, 1), rr(-1, 1), rr(-1, 1)].map(v => v * 5).concat(rr(0, TAU)));
  const rough = v => w.reduce((a, [x, y, z, p]) => a + Math.sin(v.x * x + v.y * y + v.z * z + p), 0) * 0.011;
  // where the ray (tilt from the vertical, azimuth) leaves the block
  const P = (tilt, az, out = new THREE.Vector3()) => {
    const v = out.set(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    let k = Math.pow(1 / 1.08, 22);
    for (const c of cuts) { const t = v.dot(c); if (t > 0) k += Math.pow(t, 22); }
    v.multiplyScalar(Math.pow(k, -1 / 22) + rough(v));
    return v.set(v.x, v.y * flat + lift, v.z);
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const upward = (tilt, az) => { P(tilt - 0.06, az, a); P(tilt + 0.06, az, b); b.sub(a); const l = Math.hypot(b.x, b.z); return Math.sign(b.x * Math.cos(az) + b.z * Math.sin(az)) * l / Math.hypot(l, b.y); };
  const search = (from, stop) => { let t = from; while (t < 2.9 && !stop(t)) t += 0.04; return t; };
  // how far down the snow on top reaches, drawn smooth round the block
  const wave = (az, k) => Math.sin(az * 2 + seed) * 0.5 + Math.sin(az * 3 + seed * 2.3) * 0.3 + Math.sin(az * 5 + seed * k) * 0.2;
  let edge = Array.from({ length: n }, (_, i) => { const az = i / n * TAU; return search(0.2, t => upward(t, az) < steep || P(t, az, a).y < 0.28); });
  for (let k = 0; k < 3; k++) edge = edge.map((e, i) => (edge[(i + n - 1) % n] + 2 * e + edge[(i + 1) % n]) / 4);
  edge = edge.map((e, i) => e * (1 + 0.07 * wave(i / n * TAU, 1.7)));

  const pos = [], nor = [], part = [], idx = [];
  // a sheet of rings; at(j, az, i) places a vertex, kind: 0 rock, 1 snow on it, 2 the drift, dark(j): how open it lies
  const sheet = (m, kind, at, dark, up = null) => {
    const o = pos.length / 3, G = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) G.push(at(j, i / n * TAU, i).clone());
    const g = (j, i) => G[Math.min(Math.max(j, 0), m) * n + (i + n) % n];
    for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) {
      const p = g(j, i);
      b.subVectors(g(j, i + 1), g(j, i - 1)); c.subVectors(g(j + 1, i), g(j - 1, i));
      const nn = new THREE.Vector3().crossVectors(b, c);
      if (nn.lengthSq() < 1e-12) nn.set(0, 1, 0);
      nn.normalize();
      if (up) nn.lerp(a.set(0, 1, 0), up(j)).normalize();
      pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); part.push(kind, dark(j));
      if (j < m) { const k = (i + 1) % n, s = o + j * n; idx.push(s + i, s + k, s + n + i, s + k, s + n + k, s + n + i); }
    }
  };
  const foot = Array.from({ length: n }, (_, i) => search(edge[i], t => P(t, i / n * TAU, a).y < -0.16));
  sheet(rows, 0, (j, az, i) => P(edge[i] * 0.94 + (foot[i] - edge[i] * 0.94) * j / rows, az, a), j => j === 0 ? 0.45 : j === 1 ? 0.8 : 1);
  // the cushion: [how far out, how high, how much it bulges over the rim]
  const pad = [[0, 1, 0], [0.36, 1.03, 0], [0.66, 0.99, 0.02], [0.84, 0.89, 0.11], [0.94, 0.70, 0.30], [1.00, 0.43, 0.46], [1.02, 0.15, 0.44], [1.00, -0.04, 0.27], [0.95, -0.08, 0]];
  sheet(pad.length - 1, 1, (j, az, i) => {
    const [u, h, k] = pad[j], p = P(edge[i] * u, az, a), T = cap * (1 + 0.16 * wave(az, 2.9) * u);
    return p.set(p.x + Math.cos(az) * T * k, p.y + T * h, p.z + Math.sin(az) * T * k);
  }, j => j > 6 ? 0.55 : 1);
  // the drift: it leans against the block, higher here and lower there, and runs out into the snow around
  const lean = [[-0.03, 1], [0.13, 0.62], [0.34, 0.27], [0.62, 0.03], [0.95, -0.16]];
  const from = Array.from({ length: n }, (_, i) => { const az = i / n * TAU, h = 0.21 + 0.17 * wave(az, 3.3); return [h, search(0.6, t => P(t, az, a).y < h)]; });
  sheet(lean.length - 1, 2, (j, az, i) => {
    const [h, tilt] = from[i], p = P(tilt, az, a), [out, down] = lean[j], wide = 0.70 + h * 1.9;
    return p.set(p.x + Math.cos(az) * out * wide, j < 3 ? h * down + 0.01 : down * (j === 3 ? h : 1), p.z + Math.sin(az) * out * wide);
  }, j => j === 0 ? 0.75 : 1, j => [0, 0.1, 0.4, 0.9, 1][j]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 2));
  geometry.setIndex(idx);
  // its size as a rider meets it: the outline a little above the snow, and the top of the cushion
  let wide = 0, high = 0;
  for (let i = 0; i < n; i++) { const az = i / n * TAU, p = P(search(0.6, t => P(t, az, a).y < 0.25), az, a); wide += Math.hypot(p.x, p.z) / n; }
  for (let i = 1; i < pos.length; i += 3) high = Math.max(high, pos[i]);
  return { geometry, cuts, lift, flat, wide, high };
}

const PARS = /* glsl */`#include <common>
  varying mat3 vBack;                            // from the block's own directions to the world's
  varying vec3 vOwn, vAt; varying vec2 vPart;    // its own place, metres from its foot; what it is and how open it lies
  varying vec4 vMid;                             // the foot in the world, and the block's radius
  uniform sampler2D uNoise; uniform vec3 uCut[ ${CUTS} ]; uniform vec2 uSeat;
  vec4 all3(vec3 p, vec3 w) { return texture2D( uNoise, p.zy ) * w.x + texture2D( uNoise, p.xz ) * w.y + texture2D( uNoise, p.xy ) * w.z; }`;

const SURFACE = /* glsl */`
  vec3 nW = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ), at3 = vMid.xyz + vAt;
  float open_ = vPart.y;
  vec3 snow = vec3( ${SNOW.map(v => v.toFixed(2)).join(', ')} );
  {
    // the same ripples and crystals as in the snow around it (ground.js)
    vec2 g = vec2( shadeUv( at3 ).x * 170.0 - 85.0, floor( vMid.z / 100.0 ) * 100.0 - at3.z );
    vec4 big = texture2D( uNoise, vec2( g.x / 41.0, g.y * 0.02 ) ), mid = texture2D( uNoise, vec2( g.x / 10.0, g.y * 0.10 ) );
    vec4 fine = texture2D( uNoise, vec2( g.x / 2.7, g.y * 0.37 ) ), grain = texture2D( uNoise, vec2( g.x * 1.7, g.y * 1.70 ) );
    float low = mix( 0.42, 1.0, smoothstep( 0.05, 0.40, uSunW.y ) );
    vec2 k = ( ( big.gb - 0.5 ) * 0.22 + ( mid.rg - 0.5 ) * 0.52 + ( fine.rg - 0.5 ) * 0.42 ) * low + ( grain.rg - 0.5 ) * 0.22;
    snow *= 1.0 + ( big.r - 0.5 ) * 0.05;
    if ( vPart.x > 0.5 ) nW = normalize( nW + vec3( - k.x, 0.0, k.y ) * max( nW.y, 0.0 ) );
  }
  diffuseColor.rgb = snow;
  if ( vPart.x < 0.5 ) {
    vec3 w = nW * nW; w /= w.x + w.y + w.z;
    vec3 r3 = vAt + fract( vMid.xzx * vec3( 0.371, 0.193, 0.117 ) ) * 9.0;
    vec4 broad = all3( r3 * 0.42, w ), near = all3( r3 * 1.9, w ), tiny = all3( r3 * 7.0, w );
    // the faces it broke along, their edges worn
    vec3 q = ( vOwn - vec3( 0.0, uSeat.x, 0.0 ) ) / vec3( 1.0, uSeat.y, 1.0 );
    q += ( broad.rgb - 0.5 ) * 0.10 + ( near.rgb - 0.5 ) * 0.05;
    vec3 f = q * 0.004;
    for ( int i = 0; i < ${CUTS}; i ++ ) { float t = max( dot( q, uCut[ i ] ), 0.0 ), t2 = t * t, t4 = t2 * t2, t8 = t4 * t4, t16 = t8 * t8; f += uCut[ i ] * t16 * t16 * t8; }
    vec3 face = normalize( vBack * ( f / vec3( 1.0, uSeat.y, 1.0 ) ) );
    nW = normalize( nW * 0.25 + face );
    // steps and pits
    vec3 e1 = cross( nW, abs( nW.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ), e2 = cross( nW, e1 );
    vec2 k = ( broad.rg - 0.5 ) * 0.55 + ( near.rg - 0.5 ) * 0.80 + ( tiny.rg - 0.5 ) * 0.55;
    vec3 nR = normalize( nW + e1 * k.x + e2 * k.y );
    // gneiss: dark and light bands, drawn out along the joints; cracks; map lichen
    vec3 lay = normalize( uCut[ 2 ] ), along = normalize( uCut[ 0 ] );
    float bands = texture2D( uNoise, vec2( dot( r3, along ) * 0.09, dot( r3, lay ) * 0.9 + ( broad.g - 0.5 ) * 0.25 ) ).r;
    float tone = clamp( 0.50 + ( bands - 0.5 ) * 1.0 + ( broad.g - 0.5 ) * 0.55 + ( near.g - 0.5 ) * 0.30 + ( tiny.r - 0.5 ) * 0.45 + ( tiny.a - 0.5 ) * 0.22, 0.0, 1.0 );
    vec3 stone = mix( vec3( 0.090, 0.086, 0.084 ), vec3( 0.340, 0.322, 0.300 ), tone );
    vec3 joint = abs( fract( vec3( dot( r3, lay ) * 0.62, dot( r3, along ) * 0.41, dot( r3, normalize( uCut[ 4 ] ) ) * 0.48 ) + ( broad.rgb - 0.5 ) * 0.34 + ( near.rgb - 0.5 ) * 0.05 ) - 0.5 );
    float gap = max( ( 1.0 - smoothstep( 0.006, 0.024, joint.x ) ) * smoothstep( 0.42, 0.60, broad.g ), max( ( 1.0 - smoothstep( 0.004, 0.018, joint.y ) ) * smoothstep( 0.46, 0.62, broad.r ), ( 1.0 - smoothstep( 0.004, 0.018, joint.z ) ) * ( 1.0 - smoothstep( 0.42, 0.58, broad.r ) ) ) );
    stone *= 1.0 - 0.72 * gap;
    stone = mix( stone, vec3( 0.205, 0.215, 0.115 ), 0.50 * smoothstep( 0.58, 0.72, near.r ) * smoothstep( 0.54, 0.70, broad.r ) );
    // snow clings to every ledge
    float held = smoothstep( 0.52, 0.72, nR.y + ( near.b - 0.5 ) * 0.35 + ( broad.r - 0.5 ) * 0.30 );
    diffuseColor.rgb = mix( stone, snow, held );
    nW = normalize( mix( nR, nW, held * 0.6 ) );
    open_ *= ( 0.75 + 0.25 * smoothstep( 0.30, 0.55, near.g ) ) * ( 1.0 - 0.5 * gap );
  }
  normal = normalize( ( viewMatrix * vec4( nW, 0.0 ) ).xyz );`;

// The drift lies in the shade as the snow around it does, the block's own shadow included. The block itself is
// shaded by whatever stands between it and the sun: that is looked up on the snow before its sunny side.
const SHADING = /* glsl */`{
    vec2 sunward = uSunW.xz / max( length( uSunW.xz ), 1e-3 );
    vec3 from = wP;
    if ( vPart.x < 1.5 ) from.xz += sunward * max( vMid.w * 1.15 - dot( wP.xz - vMid.xz, sunward ), 0.0 );
    vec4 sh = texture2D( uShade, shadeUv( from ) );
    sunVis = 1.0 - sh.r; skyVis = ( 1.0 - 0.55 * sh.g ) * open_; lampVis = sh.a;
  }`;

// `shapes`: what boulder() takes. Returns [{ geometry, material, wide, high }]
export function boulders(shapes) {
  return shapes.map(o => {
    const { geometry, cuts, lift, flat, wide, high } = boulder(o);
    const material = lit({
      key: 'boulder', shade: true, solid: true,
      patch: sh => {
        sh.uniforms.uNoise = { value: noiseTexture() };
        sh.uniforms.uCut = { value: cuts };
        sh.uniforms.uSeat = { value: new THREE.Vector2(lift, flat) };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 aPart;\nvarying mat3 vBack;\nvarying vec3 vOwn, vAt; varying vec2 vPart; varying vec4 vMid;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            mat3 own3 = mat3( instanceMatrix );
            vOwn = position; vAt = own3 * position; vMid = vec4( instanceMatrix[ 3 ].xyz, length( own3[ 0 ] ) ); vPart = aPart;
            vBack = mat3( own3[ 0 ] / dot( own3[ 0 ], own3[ 0 ] ), own3[ 1 ] / dot( own3[ 1 ], own3[ 1 ] ), own3[ 2 ] / dot( own3[ 2 ], own3[ 2 ] ) );`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', PARS)
          .replace('#include <normal_fragment_maps>', SURFACE)
          .replace('#include <lights_fragment_begin>', LIGHT_BODY.replace('#include <shade_hook>', SHADING));
      },
    });
    return { geometry, material, wide, high };
  });
}
