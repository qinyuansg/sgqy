// ─────────────────────────────────────────────────────────────
// Ground — the snow itself: one mesh for every 100 m chunk of
// mountain, cut from terrain.js, and the snow material: corduroy
// at its true size, groomer lanes, worn and refrozen patches,
// the berm at the piste edge, wind-blown powder beside it.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, REAL } from './config.js';
import { courseX, heightAt, surfaceAt } from './terrain.js';
import { lit, SHADE, LIGHT_BODY, noiseTexture } from './kit.js';
import { SNOW } from './look.js';
import { DRAWN, drawnTexture } from './piste.js';

// A chunk is a grid in (d, z): the vertex in column i of the row at z sits at
// x = courseX(z) + COLS[i], so the rows bend with the piste. Columns are 1 m
// apart on and beside the piste, 2 m where a rider can still go, and wider
// toward the chunk's edge.
const COLS = (() => {
  const half = CFG.chunkW / 2, side = [];
  let d = 0;
  while (d < half) {
    d += d < 27 ? 1 : d < 61 ? 2 : d < 130 ? 5 : 10;
    side.push(Math.min(d, half));
  }
  return Float32Array.from([...side.map(v => -v).reverse(), 0, ...side]);
})();
const NC = COLS.length;
const ROWS = 40;                                 // rows are 2.5 m apart
const DZ = CFG.chunkLen / ROWS;
// heights of the chunk being built, with one extra row beyond each end
const H = new Float64Array(NC * (ROWS + 3));

const PARS = /* glsl */`#include <common>
  varying vec4 vSurf; varying vec2 vSV;          // (d, half-width, soft snow, hardness) · (metres into the chunk, place on the shade ring)
  uniform sampler2D uNoise, uDrawn; uniform vec2 uWood;`;

// what the surface does within a square metre: tilts the normal, tints the snow
const DETAIL = /* glsl */`
  float d = vSurf.x, e = abs(d) - vSurf.y, side = d < 0.0 ? -1.0 : 1.0, dist = length( vViewPosition ), sL = vSV.x;
  vec4 shadeMask = texture2D( uShade, vec2( d / 170.0 + 0.5, vSV.y ) );
  vec4 big = texture2D( uNoise, vec2( d / 41.0, sL * 0.02 ) );
  vec4 mid = texture2D( uNoise, vec2( d / 10.0, sL * 0.10 ) );
  vec4 fine = texture2D( uNoise, vec2( d / 2.7, sL * 0.37 ) );
  vec4 grain = texture2D( uNoise, vec2( d * 1.7, sL * 1.70 ) );
  // lines of the comb and grooves of skis (piste.js); every tile beside the first has them a stretch further down.
  // It is the dearest look-up of all, so only the piste pays for it.
  vec2 dv = vec2( d / ${DRAWN.w.toFixed(2)} + 0.5, vSV.y * ${(1000 / DRAWN.l).toFixed(1)} ), dvx = dFdx( dv ), dvy = dFdy( dv );
  vec4 drawn = vec4( 0.5, 0.5, 0.5, 0.0 );
  if ( e < 0.6 ) drawn = textureGrad( uDrawn, dv + vec2( 0.0, floor( dv.x ) * 0.37 ), dvx, dvy );
  float groom = 1.0 - smoothstep( -0.35, 0.1, e + ( mid.r - 0.5 ) * 0.9 );
  float off = 1.0 - groom, crust = vSurf.w * off, ice = vSurf.w * groom;
  float wear = clamp( smoothstep( 0.50, 0.85, big.r ) * 0.8 + shadeMask.b * 0.9 + ice * 0.7, 0.0, 1.0 );
  float gd = 0.0, gs = 0.0;                      // rise per metre to the right, and downhill

  // corduroy: a ridge every 3.4 cm, drawn only where the screen can hold it (2.4 pixels a ridge or more, across or
  // down); farther off the lines are left
  float cord = d / ${REAL.corduroyPitch.toFixed(4)}, phase = 6.28318 * cord, res = 1.0 - smoothstep( 0.24, 0.42, max( abs( dFdx( cord ) ), abs( dFdy( cord ) ) ) );
  float been = drawn.a * groom, ribs = groom * ( 1.0 - 0.8 * wear ) * ( 1.0 - 0.9 * been );
  float bead = 1.0 + ( grain.b - 0.5 ) * 1.1;                          // crumbs on the ridges
  gd += sin( phase ) * 0.42 * bead * res * ribs + ( drawn.r - 0.5 ) * mix( 1.4, 0.6, res ) * ribs + ( drawn.b - 0.5 ) * 1.9 * groom;
  float tone = 1.0 + ( ( drawn.g - 0.5 ) * mix( 0.42, 0.22, res ) + ( grain.b - 0.5 ) * 0.22 ) * ribs + 0.05 * been;
  // the sun does not reach the bottom of the grooves; there they are blue from the sky
  float mean = ribs * mix( 0.52, 0.42, res ) + groom * 0.12, dark = clamp( mean + ribs * res * 0.40 * cos( phase ) * bead, 0.0, 0.96 );
  // lanes: the groomer's tiller is 5.4 m wide; every pass leaves a thin seam and lies the other way
  float lane = d / ${REAL.tillerWidth.toFixed(2)} + 0.5 + ( big.g - 0.5 ) * 0.03, fl = fract( lane ), seam = ( fl < 0.5 ? fl : fl - 1.0 ) * ${REAL.tillerWidth.toFixed(2)};
  tone *= 1.0 + ( mod( floor( lane ), 2.0 ) - 0.5 ) * 0.035 * groom;
  gd += -seam * 9.0 * exp( -seam * seam * 190.0 ) * groom * mid.g * ( 1.0 - 0.7 * wear );
  // skied-out snow is scraped smooth here and pushed into soft heaps there
  gd += ( ( mid.r - 0.5 ) * 0.16 + ( fine.r - 0.5 ) * 0.34 ) * groom * wear;
  gs += ( ( mid.g - 0.5 ) * 0.16 + ( fine.g - 0.5 ) * 0.30 ) * groom * wear;
  // the berm the groomer leaves at the edge
  float b = ( e - 0.30 ) / 0.34;
  gd += -side * b * 0.95 * exp( -b * b ) * ( 0.55 + 0.9 * fine.b );
  // wind-blown powder beside the piste; on the ridge the wind has carved it into waves
  gd += ( ( big.g - 0.5 ) * 0.22 + ( mid.r - 0.5 ) * 0.52 + ( fine.r - 0.5 ) * 0.42 ) * off;
  gs += ( ( big.b - 0.5 ) * 0.22 + ( mid.g - 0.5 ) * 0.52 + ( fine.g - 0.5 ) * 0.42 ) * off;
  vec2 wv = vec2( d * 0.055 + sL * 0.02, sL * 0.16 - d * 0.03 ), wx = dFdx( wv ), wy = dFdy( wv );
  float waves = 0.5;
  if ( crust > 0.002 ) waves = textureGrad( uNoise, wv, wx, wy ).b;
  gs += ( waves - 0.5 ) * 1.1 * crust; gd += ( waves - 0.5 ) * 0.45 * crust;
  // a low sun picks out every ripple; soften them as the eye does
  float low = mix( 0.60, 1.0, smoothstep( 0.05, 0.40, uSunW.y ) );
  gd = mix( gd * low, gd, res * ribs ); gs *= low;
  // the grain of the crystals, close by
  gd += ( grain.r - 0.5 ) * 0.22; gs += ( grain.g - 0.5 ) * 0.22;

  vec3 nW = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
  nW = normalize( nW - normalize( vec3( nW.y, - nW.x, 0.0 ) ) * gd - normalize( vec3( 0.0, nW.z, - nW.y ) ) * gs );
  normal = normalize( ( viewMatrix * vec4( nW, 0.0 ) ).xyz );

  vec3 snow = vec3( ${SNOW.map(v => v.toFixed(2)).join(', ')} ) * tone;
  snow *= 1.0 - 0.05 * groom - 0.10 * wear * groom + ( big.r - 0.5 ) * 0.05;
  snow = mix( snow, vec3( 0.66, 0.76, 0.86 ), ice * 0.55 + crust * 0.12 );
  diffuseColor.rgb = snow;
  diffuseColor.a = ( 1.0 - smoothstep( 560.0, 690.0, dist ) ) * ( 1.0 - smoothstep( 138.0, 166.0, abs( d ) ) );`;

// the same snow for what lies on it, a drift behind a rock or a heap round a tree: its colour, and in k its ripples (rise
// per metre to the right, and downhill). z0: a full hundred metres near by, which keeps the numbers small
export const LOOSE_SNOW = /* glsl */`
  vec3 looseSnow( vec3 at, float z0, float sunUp, out vec2 k ) {
    vec2 g = vec2( shadeUv( at ).x * 170.0 - 85.0, z0 - at.z );
    vec4 big = texture2D( uNoise, vec2( g.x / 41.0, g.y * 0.02 ) ), mid = texture2D( uNoise, vec2( g.x / 10.0, g.y * 0.10 ) );
    vec4 fine = texture2D( uNoise, vec2( g.x / 2.7, g.y * 0.37 ) ), grain = texture2D( uNoise, vec2( g.x * 1.7, g.y * 1.70 ) );
    float low = mix( 0.60, 1.0, smoothstep( 0.05, 0.40, sunUp ) );
    k = ( ( big.gb - 0.5 ) * 0.22 + ( mid.rg - 0.5 ) * 0.52 + ( fine.rg - 0.5 ) * 0.42 ) * low + ( grain.rg - 0.5 ) * 0.22;
    return vec3( ${SNOW.map(v => v.toFixed(2)).join(', ')} ) * ( 1.0 + ( big.r - 0.5 ) * 0.05 );
  }`;

const SHADE_LOOKUP = /* glsl */`
  // beyond the picture's edge: the average shade under trees
  float beyond = smoothstep( 74.0, 84.0, abs( d ) );
  sunVis = ( 1.0 - mix( shadeMask.r, uWood.x * smoothstep( 0.35, 0.65, mid.r ), beyond ) ) * ( 1.0 - dark );
  skyVis = ( 1.0 - 0.55 * mix( shadeMask.g, uWood.x * 0.4, beyond ) ) * ( 1.0 + 0.6 * ( mean - dark ) );
  lampVis = shadeMask.a * ( 1.0 - beyond );`;

const GLINT = LIGHT_BODY.replace('#include <shade_hook>', SHADE_LOOKUP)
  .replace('floodAt( wP, wN, keyShadow )', '( 1.0 - 0.6 * dark ) * $&') + /* glsl */`
  {
    vec3 wV = normalize( cameraPosition - wP );
    float key = sunVis * ( uFloodE.x > 0.0 ? 1.0 : keyShadow );
    // looking toward a low sun, packed snow shines
    float nh = max( dot( normalize( uSunW + wV ), wN ), 0.0 );
    totalEmissiveRadiance += uSunE * key * ( pow( nh, 26.0 ) * ( 0.030 + 0.05 * groom + 0.25 * vSurf.w ) + pow( nh, 160.0 ) * 0.5 * vSurf.w );
    // single crystals flash as the eye moves past them
    vec2 gp = vec2( d, sL ) * 46.0, gc = floor( gp );
    float gh = fract( sin( dot( gc, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
    float tw = fract( gh * 91.0 + dot( wV, vec3( 5.1, 3.7, 4.3 ) ) * 3.0 );
    float glint = step( 0.955, gh ) * smoothstep( 0.86, 1.0, tw ) * ( 1.0 - smoothstep( 0.10, 0.45, length( fract( gp ) - 0.5 ) ) ) * ( 1.0 - smoothstep( 5.0, 26.0, dist ) );
    totalEmissiveRadiance += ( uSunE * key * 0.45 + uSkyE * 0.12 + uFloodE * 0.0009 ) * glint;
  }`;

export class Ground {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map();            // chunk index → mesh
    this.pool = [];                   // meshes waiting for their next chunk
    this.uniforms = { uShade: SHADE, uNoise: { value: noiseTexture() }, uDrawn: { value: drawnTexture() }, uWood: { value: new THREE.Vector2() } };
    this.material = lit({
      key: 'snow',
      // opaque, but melting into the panorama at the far end
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      patch: sh => {
        Object.assign(sh.uniforms, this.uniforms);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 aSurf;\nvarying vec4 vSurf; varying vec2 vSV;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vSurf = aSurf;
            float sLocal = ${(CFG.chunkLen / 2).toFixed(1)} - position.z;
            vSV = vec2( sLocal, ( mod( floor( - modelMatrix[ 3 ].z / ${CFG.chunkLen.toFixed(1)} + 0.001 ), 10.0 ) + sLocal / ${CFG.chunkLen.toFixed(1)} ) / 10.0 );`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', PARS)
          .replace('#include <normal_fragment_maps>', DETAIL)
          .replace('#include <lights_fragment_begin>', GLINT);
      },
    });
    this.material.defines.SHADE_TEX = '';

    // every chunk is the same grid, so they all share one index buffer
    const idx = new Uint16Array((NC - 1) * ROWS * 6);
    let n = 0;
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < NC - 1; i++) {
        const a = j * NC + i, b = a + 1, c = a + NC, d = c + 1;
        idx[n++] = a; idx[n++] = b; idx[n++] = c;
        idx[n++] = b; idx[n++] = d; idx[n++] = c;
      }
    }
    this.index = new THREE.BufferAttribute(idx, 1);
  }

  _mesh() {
    const n = NC * (ROWS + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    // what the snow is like at the vertex: (d, half-width of the piste, depth, hard) from surfaceAt
    geo.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    geo.setIndex(this.index);
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = -5;                       // right after the sky it melts into
    return mesh;
  }

  apply(look) {
    this.uniforms.uWood.value.x = Math.min(look.trees * 0.5, 0.85);
  }

  update() { /* the snow does not move */ }

  fill(chunk) {
    const mesh = this.pool.pop() || this._mesh();
    const at = mesh.geometry.attributes;
    const pos = at.position.array, nor = at.normal.array, surf = at.aSurf.array;
    const zMid = (chunk.z0 + chunk.z1) / 2;

    for (let j = -1; j <= ROWS + 1; j++) {
      const z = chunk.z0 - j * DZ, cx = courseX(z), o = (j + 1) * NC;
      for (let i = 0; i < NC; i++) H[o + i] = heightAt(cx + COLS[i], z);
    }

    let v = 0;
    for (let j = 0; j <= ROWS; j++) {
      const z = chunk.z0 - j * DZ, cx = courseX(z);
      const bend = (courseX(z + DZ) - courseX(z - DZ)) / (2 * DZ);   // dx/dz of the centre line
      for (let i = 0; i < NC; i++, v++) {
        const d = COLS[i], x = cx + d, o = (j + 1) * NC + i;
        pos[v * 3] = x; pos[v * 3 + 1] = H[o]; pos[v * 3 + 2] = z - zMid;

        // Normal from the height field. The grid is sheared, P(d, z) =
        // (courseX(z) + d, h, z), so its normal is (−h_d, 1, bend·h_d − h_z).
        const iL = i > 0 ? -1 : 0, iR = i < NC - 1 ? 1 : 0;
        const hd = (H[o + iR] - H[o + iL]) / (COLS[i + iR] - COLS[i + iL]);
        const hz = (H[o - NC] - H[o + NC]) / (2 * DZ);
        const nz = bend * hd - hz, l = 1 / Math.hypot(hd, 1, nz);
        nor[v * 3] = -hd * l; nor[v * 3 + 1] = l; nor[v * 3 + 2] = nz * l;

        const s = surfaceAt(x, z);
        surf[v * 4] = d; surf[v * 4 + 1] = s.half; surf[v * 4 + 2] = s.depth; surf[v * 4 + 3] = s.hard;
      }
    }
    at.position.needsUpdate = true; at.normal.needsUpdate = true; at.aSurf.needsUpdate = true;

    mesh.position.set(0, 0, zMid);
    mesh.updateMatrixWorld();
    this.scene.add(mesh);
    this.live.set(chunk.index, mesh);

    // lines other people have skied, each a wide S down the whole chunk
    const s0 = -chunk.z0, s1 = -chunk.z1;
    for (let t = 0; t < 7; t++) {
      const a = 2.5 + 4 * ((t * 0.37) % 1), len = 21 + 13 * ((t * 0.61) % 1), at0 = -12 + t * 4;
      const path = off => s => at0 + off + a * Math.sin(s / len * 2 + t * 2.1) + 1.5 * Math.sin(s / 71 + t);
      const k = 0.35 + 0.5 * ((t * 0.73) % 1);
      chunk.shade.track(s0, s1, path(0), 0.22, k);
      chunk.shade.track(s0, s1, path(0.42), 0.22, k);
    }
  }

  free(chunk) {
    const mesh = this.live.get(chunk.index);
    if (!mesh) return;
    this.scene.remove(mesh);
    this.pool.push(mesh);
    this.live.delete(chunk.index);
  }
}
