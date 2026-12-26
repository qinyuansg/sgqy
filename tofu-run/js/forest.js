// ─────────────────────────────────────────────────────────────
// Forest — the spruces. The four kinds were grown twig by twig and
// photographed offline (tools/spruce.c). Beyond some 40 m a tree is
// that photograph, turned to the camera and lit by its own surface
// directions; closer in it is a real thing of about 130 boughs that
// the camera can pass. Also the list of trees a rider can hit.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, hash, clamp, smoothstep, lerp, damp } from './config.js';
import { courseX, pisteHalf, heightAt, sideAt, LIFT, BOUNDS, MAST, barrierAt, taken } from './terrain.js';
import { lit, LIGHT_BODY, noiseTexture } from './kit.js';
import { LOOSE_SNOW } from './ground.js';

const CAP = 940;                 // photographed trees per chunk, more than ever stand in one
const NEAR_CAP = 18;             // real ones, per kind
const NEAR = 36, BLEND = 5;      // m: up to here a tree is real; photographs fade in before it, boughs fade out behind
//           height  radius  snow  bare trunk — as in tools/spruce.c
const KINDS = [[21.9, 2.75, 0.78, 0.025], [21.6, 3.05, 0.52, 0.070], [22.0, 2.50, 0.24, 0.095], [21.7, 3.10, 1.02, 0.012]];
const PIC_H = 22.4, PIC_W = 5.6;

// ---------- what both kinds of tree have in common ----------
const PARS = /* glsl */`#include <common>
  uniform sampler2D uLook, uShape; uniform vec4 uSeen;
  varying vec2 vTuv; varying vec4 vT;            // vT: metres above the foot, metres in the shade of others, how much is shown, random
  varying vec3 vA, vB, vC;                       // the directions the photograph's right, up and toward-you point in
  `;
// nothing hangs or stands before the lens, or between it and the rider: `show` against a fine grid
const CLEAR = /* glsl */`
    vec3 bp = - vViewPosition;
    float along = dot( bp, uSeen.xyz ) / dot( uSeen.xyz, uSeen.xyz );
    float on = clamp( along, 0.0, 1.0 ), wide = uSeen.w * mix( 1.8, 1.0, on );
    float show = max( smoothstep( 0.70, 1.0, distance( bp, uSeen.xyz * on ) / wide ), smoothstep( 0.88, 1.0, along ) );
    float grid = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );`;
const COLOR = /* glsl */`
  vec2 at = vTuv, tpx = vTuv * TEXELS;
  float lod = 0.5 * log2( max( max( dot( dFdx( tpx ), dFdx( tpx ) ), dot( dFdy( tpx ), dFdy( tpx ) ) ), 1e-4 ) );
  #ifdef BOUGHS
    // From below a bough is twigs and needles. The pictures were taken from above, so this is the one with hardly any
    // snow on it (lower left), and what lies under that little is taken from the bough's other half.
    bool below = ! gl_FrontFacing && ( vTuv.x < 0.5 || vTuv.y > 0.5 );
    if ( below ) at = fract( vTuv * 2.0 ) * 0.5;
  #endif
  vec3 tl = texture2D( uLook, at ).rgb, ts = texture2D( uShape, at ).rgb;
  #ifdef BOUGHS
    if ( below ) {
      if ( tl.r > 0.05 ) { vec2 o = textureLod( uLook, vec2( at.x, 0.5 - at.y ), max( lod, 0.0 ) ).rg; tl.g = mix( tl.g, mix( o.g, 0.42, o.r ), tl.r ); ts = mix( ts, vec3( 0.5, 0.5, 0.75 ), tl.r ); }
      tl.g *= 0.9; tl.r = 0.0;
    }
  #endif
  float cut = tl.b * ( 1.0 + 0.22 * max( lod, 0.0 ) );       // a shrunk picture must not go bald
  cut = clamp( ( cut - 0.45 ) / max( fwidth( cut ), 0.06 ) + 0.5, 0.0, 1.0 ) * vT.z;
  if ( cut < 0.08 ) discard;
  float bark = smoothstep( 0.74, 0.86, tl.g ), snowy = tl.r;
  #ifdef BOUGHS
    snowy = clamp( vCap * smoothstep( 0.30, 0.55, tl.b ), snowy, 1.0 );      // at the rim of a sliver vCap and vOpen run far out of their range
  #endif
  vec3 needle = mix( vec3( 0.026, 0.040, 0.023 ), vec3( 0.040, 0.046, 0.022 ), vT.w ) * tl.g * 2.2;
  diffuseColor.rgb = mix( mix( needle, vec3( 0.095, 0.070, 0.052 ), bark ), vec3( 0.86, 0.89, 0.93 ), snowy );
  diffuseColor.a = cut;
  #ifdef BOUGHS
    ${CLEAR}
    if ( show <= grid ) discard;
  #endif`;
const NORMAL = /* glsl */`
  vec2 tn = ts.rg * 2.0 - 1.0;
  vec3 tw = normalize( vA * tn.x + vB * tn.y + vC * sqrt( max( 1.0 - dot( tn, tn ), 0.05 ) ) );
  #ifdef BOUGHS
    if ( ! gl_FrontFacing ) tw = -tw;
  #endif
  normal = normalize( ( viewMatrix * vec4( tw, 0.0 ) ).xyz );`;
const SHADING = /* glsl */`
  float open_ = ts.b * ts.b * clamp( vOpen, 0.0, 1.2 );
  sunVis = smoothstep( -2.6, 1.6, vT.x - vT.y ) * clamp( open_ * 1.8 - 0.10, 0.0, 1.0 );
  skyVis = open_ * 0.95 + 0.05;
  gndVis = 0.45;                                 // the snow under trees lies in the shade itself
  // light finds its way round twigs, and through the snow on them when the sun stands behind
  sunFace = max( dot( wN, uSunW ) + 0.08, 0.0 ) / 1.08 + ( 0.03 + 0.10 * snowy ) * open_ * open_ * pow( max( dot( normalize( wP - cameraPosition ), uSunW ), 0.0 ), 4.0 );`;

function treeMaterial(key, uniforms, vertexPars, vertexBody, boughs) {
  const m = lit({
    key, side: boughs ? THREE.DoubleSide : THREE.FrontSide,
    alphaToCoverage: true, blending: THREE.NoBlending,          // with NormalBlending three.js would force the cut-out to 1
    patch: sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vTuv; varying vec4 vT; varying vec3 vA, vB, vC; varying float vOpen, vCap;\n${vertexPars}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0.0, 1.0, 0.0 );')
        .replace('#include <begin_vertex>', vertexBody);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', PARS + 'varying float vOpen, vCap;')
        .replace('#include <map_fragment>', COLOR)
        .replace('#include <normal_fragment_maps>', NORMAL)
        .replace('#include <lights_fragment_begin>', LIGHT_BODY.replace('#include <shade_hook>', SHADING));
    },
  });
  m.defines.TEXELS = boughs ? 'vec2( 1024.0, 512.0 )' : '1024.0';
  if (boughs) m.defines.BOUGHS = '';
  return m;
}

// ---------- a tree of real boughs ----------
// Every bough is a sagging, roof-shaped card with snow on it (three pictures:
// much, some, hardly any) and a curtain of hanging branchlets below.
function boughTree(kind) {
  const [h, rmax, load, open] = KINDS[kind];
  let seed = 77 + kind * 131;
  const rnd = () => hash(seed++ * 1.37), rr = (a, b) => a + (b - a) * rnd();
  const P = [], N = [], T = [], UV = [], O = [], C = [], idx = [];
  const vert = (p, n, t, u, v, o, c = 0) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(t.x, t.y, t.z); UV.push(u, v); O.push(o); C.push(c); return O.length - 1; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const y0 = open * h;
  let az = rr(0, 6.28);
  for (let y = y0; y < h - 0.25;) {
    const f = (h - y) / (h - y0);
    const tier = rr(0.86, 1.1), n = 4 + Math.round(1.7 * smoothstep(0.05, 0.5, f) + rnd() * 0.6);
    for (let k = 0; k < n; k++) {
      const L = rmax * (Math.pow(f, 0.74) * 1.04 - 0.12 * smoothstep(0.85, 1, f)) * tier * rr(0.84, 1.12) + 0.12;
      const tilt = 0.6 * (1 - smoothstep(0.02, 0.2, f)) - 0.20 - 0.46 * load * smoothstep(0.08, 0.6, f) + rr(-0.10, 0.10);
      const droop = 0.20 + 0.30 * smoothstep(0.1, 0.8, f);
      az += 6.2832 / n + rr(-0.25, 0.25);
      const out = V(Math.cos(az) * Math.cos(tilt), Math.sin(tilt), Math.sin(az) * Math.cos(tilt));
      const side = V(-Math.sin(az), 0, Math.cos(az)), up = V(0, 0, 0).crossVectors(side, out);
      if (up.y < 0) up.negate();
      const foot = V(0, y + rr(-0.08, 0.08), 0);
      const wide = L * 0.33 * (1 + 0.35 * (1 - f)), roof = 0.24 + 0.20 * load;
      const own = load * rr(0.5, 1.2), lit_ = rr(0.80, 1.12), pic = own > 0.60 ? 0 : own > 0.27 ? 1 : 2;
      const u0 = (pic & 1) * 0.5, v0 = pic < 2 ? 0.75 : 0.25;               // centre line of the picture
      const at = (t, s, dy) => foot.clone().addScaledVector(out, L * t).addScaledVector(up, -droop * L * t * t * 0.72 + dy).addScaledVector(side, s);
      const base = O.length;
      for (let i = 0; i <= 2; i++) {
        const t = i / 2, nn = up.clone().addScaledVector(out, 0.35 + droop * t).normalize(), o = lerp(0.42, 1, Math.pow(t, 0.7)) * lit_;
        for (const s of [-1, 0, 1]) {
          const w = wide * (i === 2 ? 0.55 : 1);
          vert(at(t, s * w, -Math.abs(s) * w * roof * 2), nn.clone().addScaledVector(side, s * 0.5).normalize(), out,
            u0 + 0.5 * (0.01 + 0.97 * t), v0 + s * 0.243 * (i === 2 ? 0.55 : 1), o);
        }
        if (i < 2) for (let q = 0; q < 2; q++) { const a = base + i * 3 + q; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
      }
      // the curtain, from just under the bough: above it, its edge would show as a dark line along the ridge
      const c = O.length, deep = 0.50 * Math.min(1, 0.45 + L / 4), cap = pic === 0 ? 0.9 : pic === 1 ? 0.5 : 0;
      const ridge = t => (t < 0.5 ? at(0, 0, 0).lerp(at(0.5, 0, 0), t * 2) : at(0.5, 0, 0).lerp(at(1, 0, 0), t * 2 - 1));
      for (const t of [0.04, 0.5, 0.96]) {
        for (const d of [0, 1]) {
          const p = ridge(t); p.y -= 0.015 + d * deep * (1 - 0.35 * t);
          vert(p, side, out, 0.5 + 0.5 * t, 0.5 - 0.043 - d * 0.235 - 0.07 * t * t * 0.7, lerp(0.3, 0.75, t) * (1 - 0.2 * d) * lit_, d ? -1.6 * cap : cap);   // snow on its upper edge
        }
      }
      idx.push(c, c + 1, c + 2, c + 1, c + 3, c + 2, c + 2, c + 3, c + 4, c + 3, c + 5, c + 4);
    }
    az += rr(0.3, 0.9);
    y += rr(0.70, 0.92) * (0.36 + 0.64 * Math.pow(f, 0.6));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(T, 3));
  g.setAttribute('aUv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aOpen', new THREE.Float32BufferAttribute(O, 1));
  g.setAttribute('aCap', new THREE.Float32BufferAttribute(C, 1));
  g.setIndex(idx);
  return g;
}

// ---------- what the boughs hang on, and the snow heaped round its foot ----------
// One shape for all kinds: its stem grows with the tree, the heap hardly. The heap lies on the slope the tree stands
// on and is higher on the uphill side, where the snow comes to rest against the bark.
const STEM = 0.262, HEAP = 0.27;               // m: radius of a stem of 21.8 m, depth of the snow against it
function stemGeometry() {
  const P = [], N = [], K = [], idx = [], n = 10;
  const rings = (rows, snow) => {
    for (const [j, [y, r, up]] of rows.entries()) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), flat = Math.sqrt(1 - up * up);
      P.push(c * r, y, s * r); N.push(c * flat, up, s * flat); K.push(snow, i / n);
      if (j && i < n) { const k = K.length / 2 - 1, b = k - n - 1; idx.push(b, k, b + 1, k, k + 1, b + 1); }
    }
  };
  rings([[-0.6, 1.45, 0.15], [0.3, 1.22, 0.15], [0.9, 1.04, 0.06], [3, 0.96, 0.03], [13.5, 0.42, 0.05]].map(([y, r, up]) => [y, r * STEM, up]), 0);
  rings([[-0.13, 1.8, 0.98], [-0.01, 1.35, 0.98], [0.055, 0.95, 0.97], [0.15, 0.62, 0.93], [HEAP, 0.36, 0.91], [0.36, 0.05, 0.96]], 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(K, 2));
  g.setIndex(idx);
  // (foot, size), (turn, height of the lowest bough, shade, random) and the slope: rise per metre along x and z
  for (const [name, size] of [['aTree', 4], ['aKind', 4], ['aLie', 2]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(NEAR_CAP * 4 * size), size));
  g.instanceCount = 0;
  return g;
}
function stemMaterial(uniforms) {
  return lit({
    key: 'stem', shade: true, solid: true,
    patch: sh => {
      Object.assign(sh.uniforms, uniforms, { uNoise: { value: noiseTexture() } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aTree, aKind; attribute vec2 aPart, aLie; uniform float uNear;
          varying vec4 vStem, vT; varying float vBase;`)
        .replace('#include <beginnormal_vertex>', `
          float ct = cos( aKind.x ), st = sin( aKind.x ), much = mix( 0.7, 1.0, aTree.w );
          mat3 turn = mat3( ct, 0.0, - st, 0.0, 1.0, 0.0, st, 0.0, ct );
          vec3 own = turn * position, objectNormal = turn * normal;
          float hill = 1.0 + clamp( 1.6 * dot( own.xz, aLie ) / length( own.xz ), -0.7, 0.9 );
          own *= aPart.x > 0.5 ? vec3( much, much * hill, much ) : vec3( aTree.w );
          float lie = dot( own.xz, aLie );
          if ( aPart.x > 0.5 ) { own.y += lie; objectNormal = normalize( objectNormal - objectNormal.y * vec3( aLie.x, 0.0, aLie.y ) ); }`)
        .replace('#include <begin_vertex>', `
          vec3 transformed = aTree.xyz + own;
          // snow or wood, times round, metres above the snow, metres above the lowest bough
          vStem = vec4( aPart, own.y - lie - ${HEAP.toFixed(2)} * much * hill, own.y - aKind.y );
          vT = vec4( own.y, aKind.z, 1.0 - smoothstep( uNear, uNear + ${BLEND.toFixed(1)}, distance( transformed.xz + modelMatrix[ 3 ].xz, cameraPosition.xz ) ), aKind.w );
          vBase = floor( ( aTree.z + modelMatrix[ 3 ].z ) / 100.0 ) * 100.0;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uNoise; uniform vec4 uSeen; varying vec4 vStem, vT; varying float vBase;
          ${LOOSE_SNOW}`)
        .replace('#include <map_fragment>', `${CLEAR}
          if ( show * vT.z <= grid ) discard;`)
        .replace('#include <normal_fragment_maps>', `
          vec3 nW = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ), at3 = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz;
          vec2 ripple; vec3 snow = looseSnow( at3, vBase, uSunW.y, ripple );
          vec4 broad = texture2D( uNoise, vec2( vStem.y + vT.w, vT.x * 0.32 ) ), scale = texture2D( uNoise, vec2( vStem.y * 5.0, vT.x * 2.7 + vT.w ) );
          if ( vStem.x > 0.5 ) {
            diffuseColor.rgb = snow;
            nW = normalize( nW + vec3( - ripple.x, 0.0, ripple.y ) * max( nW.y, 0.0 ) );
          } else {
            // a spruce's bark is scaly, grey over red-brown; the wind comes from up the hill and plasters it with snow
            float tone = clamp( 0.5 + ( scale.b - 0.5 ) * 1.3 + ( broad.r - 0.5 ) * 0.7, 0.0, 1.0 );
            vec3 bark = mix( vec3( 0.040, 0.029, 0.023 ), mix( vec3( 0.185, 0.140, 0.112 ), vec3( 0.170, 0.160, 0.145 ), smoothstep( 0.42, 0.62, broad.g ) ), tone );
            float held = smoothstep( 0.60, 0.68, broad.g * 0.62 + scale.r * 0.16 + 0.24 * dot( nW.xz, vec2( -0.6, 0.8 ) ) + 0.16 * ( 1.0 - smoothstep( 0.2, 2.2, vStem.z ) ) );
            held = max( held, 1.0 - smoothstep( 0.0, 0.04, vStem.z - scale.g * 0.16 - ( broad.r - 0.35 ) * 0.25 ) );
            diffuseColor.rgb = mix( bark, snow, held );
            vec2 b = ( ( scale.rg - 0.5 ) * 0.9 + ( broad.rb - 0.5 ) * 0.5 ) * ( 1.0 - 0.5 * held );
            nW = normalize( nW + normalize( vec3( - nW.z, 0.0, nW.x ) ) * b.x + vec3( 0.0, b.y, 0.0 ) );
          }
          normal = normalize( ( viewMatrix * vec4( nW, 0.0 ) ).xyz );`)
        .replace('#include <lights_fragment_begin>', LIGHT_BODY.replace('#include <shade_hook>', `{
            vec4 sh = texture2D( uShade, shadeUv( wP ) );
            sunVis = 1.0 - sh.r; skyVis = 1.0 - 0.55 * sh.g; lampVis = sh.a;
            if ( vStem.x < 0.5 ) {
              float under = mix( 1.0, 0.25, smoothstep( -0.6, 1.2, vStem.w ) );
              sunVis = smoothstep( -2.6, 1.6, vT.x - vT.y ) * under; skyVis = 0.75 * under; gndVis = 0.6;
            }
          }`));
    },
  });
}

export class Forest {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map();            // chunk index → { mesh, trees }
    this.pool = [];
    this._near = [];                  // scratch list handed out by near()
    this._ax = this._at = 1e9;                   // where the real trees were last chosen

    // pictures
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    const loader = new THREE.TextureLoader(), waits = [];
    const load = name => {
      const u = { value: blank };
      waits.push(new Promise(done => loader.load(new URL(`./tex/${name}.jpg`, import.meta.url).href, t => {
        t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
        u.value = t; done(true);
      }, undefined, () => done(false))));
      return u;
    };
    const uNear = { value: NEAR };
    this.farU = { uLook: load('trees-look'), uShape: load('trees-shape'), uNear };
    // uSeen: the rider as the camera sees her, and how wide the view of her is kept clear
    this.nearU = { uLook: load('boughs-look'), uShape: load('boughs-shape'), uNear, uSeen: { value: new THREE.Vector4(0, 0, -1, 0.5) } };
    this.wide = NEAR;                 // how far the real trees reach at the moment
    this.ready = Promise.all(waits);

    // photographs: a card cut to the outline of a spruce, one draw call per chunk
    this.card = { position: new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0.42, 0, 0.36, 1, 0, -0.36, 1, 0, -1, 0.42, 0], 3), index: [0, 1, 2, 0, 2, 5, 5, 2, 3, 5, 3, 4] };
    this.farMat = treeMaterial('treeFar', this.farU,
      'attribute vec4 aTree, aKind; uniform float uNear;',
      `vec3 camL = cameraPosition - modelMatrix[ 3 ].xyz;
       vec2 to = camL.xz - aTree.xz; float far_ = length( to ); to /= max( far_, 0.01 );
       vA = vec3( to.y, 0.0, - to.x ); vB = vec3( 0.0, 1.0, 0.0 ); vC = vec3( to.x, 0.0, to.y );
       float size = aTree.w / 21.8;
       vec3 transformed = aTree.xyz + vA * position.x * ${(PIC_W / 2).toFixed(2)} * size * abs( aKind.y ) + vec3( 0.0, ( position.y * ${PIC_H.toFixed(2)} - 0.25 ) * size, 0.0 );
       vTuv = vec2( ( aKind.x + 0.5 + 0.496 * position.x * sign( aKind.y ) ) * 0.25, position.y * 0.999 );
       vA *= sign( aKind.y );
       float span = distance( transformed, camL );
       vT = vec4( position.y * ${PIC_H.toFixed(2)} * size, aKind.z, smoothstep( uNear - ${BLEND.toFixed(1)}, uNear, far_ ) * ( 1.0 - smoothstep( 560.0, 690.0, span ) ), aKind.w );
       vOpen = 1.0; vCap = 0.0;`, false);

    // real trees: four shapes, instanced; the instance is (foot, size) + (turn, width, shade, random)
    this.nearMat = treeMaterial('treeNear', this.nearU,
      'attribute vec4 aTree, aKind; attribute vec3 aTan; attribute vec2 aUv; attribute float aOpen, aCap; uniform float uNear;',
      `float ct = cos( aKind.x ), st = sin( aKind.x );
       mat3 turn = mat3( ct, 0.0, - st, 0.0, 1.0, 0.0, st, 0.0, ct );
       vec3 local = position * vec3( aKind.y, 1.0, aKind.y ) * aTree.w;
       vec3 transformed = aTree.xyz + turn * local;
       vTuv = aUv;
       vA = turn * aTan; vC = turn * normal; vB = cross( vC, vA );
       vT = vec4( local.y, aKind.z, 1.0 - smoothstep( uNear, uNear + ${BLEND.toFixed(1)}, distance( transformed.xz + modelMatrix[ 3 ].xz, cameraPosition.xz ) ), aKind.w );
       vOpen = aOpen; vCap = aCap;`, true);
    this.real = KINDS.map((_, k) => {
      const g = boughTree(k);
      g.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(NEAR_CAP * 4), 4));
      g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(NEAR_CAP * 4), 4));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, this.nearMat);
      mesh.frustumCulled = false; mesh.renderOrder = -2;
      mesh.onBeforeRender = (r, s, camera) => this._look(camera);
      scene.add(mesh);
      return mesh;
    });
    this.stems = new THREE.Mesh(stemGeometry(), stemMaterial({ uNear, uSeen: this.nearU.uSeen }));
    this.stems.frustumCulled = false; this.stems.renderOrder = -1.5; this.stems.receiveShadow = true;
    this.stems.onBeforeRender = (r, s, camera) => this._look(camera);
    scene.add(this.stems);
  }

  _mesh() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', this.card.position); g.setIndex(this.card.index);
    g.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4));
    g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4));
    const mesh = new THREE.Mesh(g, this.farMat);
    mesh.frustumCulled = false; mesh.renderOrder = -1;
    return mesh;
  }

  apply() { /* the trees take their light from LIGHT (kit.js) */ }

  // What grows in this chunk depends on the zone it belongs to. Trees stand in
  // cells of 5 m; a slow noise opens clearings, the zone says how many. Where the
  // piste was cut through a wood the tall ones stand right beside it, for a few
  // dozen metres at a time; their shade lies across the snow.
  fill(chunk) {
    const ci = chunk.index, look = chunk.look, trees = [];
    const cover = clamp(look.trees * 0.52, 0, 1), alpine = 1 - smoothstep(820, 1300, loopDist(chunk.z0));
    const ROWS = 20, COLS = 27, step = CFG.chunkLen / ROWS;
    const tanSun = Math.max(look.sunDir.y / Math.hypot(look.sunDir.x, look.sunDir.z), 0.06);
    const sx = look.sunDir.x / Math.hypot(look.sunDir.x, look.sunDir.z), sz = look.sunDir.z / Math.hypot(look.sunDir.x, look.sunDir.z);
    for (let j = 0; j < ROWS; j++) {
      for (const side of [-1, 1]) {
        for (let i = -1; i < COLS; i++) {
          const id = ci * 1009.3 + j * 53.7 + i * 7.13 + side * 311.9;
          const r1 = hash(id), r2 = hash(id + 0.37), r3 = hash(id + 0.71);
          const e = i < 0 ? 4.4 + r1 * 3 : i === 0 ? 2.6 + r1 * 5 : 4.5 + i * 4.6 + (r1 - 0.5) * 3.6;   // metres beyond the piste edge
          const z = chunk.z0 - (j + r2) * step;
          // one column right beside the piste: few, small, and part of the game
          if (i === 0 && r3 > look.trees * look.danger * 0.40) continue;
          const d = side * (pisteHalf(z) + e), x = courseX(z) + d;
          if (Math.abs(d) > CFG.chunkW / 2 - 14) continue;
          // the edge of the wood: more of it where the hill climbs beside the piste, none under the floodlights
          let stand = 0;
          if (i !== 0 && i < 5 && !(look.flood > 0 && side === MAST.side)) {
            const much = look.edge * lerp(0.45, 1, smoothstep(-0.4, 0.4, sideAt(z, side))) * smoothstep(200, 600, loopDist(z));   // the summit is bare
            stand = smoothstep(1 - much * 0.75, 1.25 - much * 0.75, 0.5 + 0.5 * Math.sin(z * 0.052 + side * 1.9 + 1.4 * Math.sin(z * 0.017 + side)));
          }
          if (i < 0 && r3 > stand * 0.62) continue;
          if (i > 0) {
            const n = 0.5 + 0.25 * Math.sin(x * 0.043 + z * 0.019 + 2) * Math.cos(z * 0.031 - x * 0.012) + 0.25 * Math.sin(z * 0.011 + side * 1.7 + 0.6 * Math.sin(x * 0.02));
            // toward the rim of the modelled ground the forest closes: behind it the panorama takes over
            const rim = smoothstep(78, 112, Math.abs(d)) * (1 - alpine);
            const want = Math.max(smoothstep(0.98 - cover * 0.95, 1.16 - cover * 0.72, n + 0.10 * Math.min(i, 5) / 5 * cover), rim * 0.9, stand * 0.8);
            if (r3 > want * (alpine > 0.5 ? 0.55 : 0.86)) continue;
          }
          if (Math.abs(x - LIFT.x) < 7.5) continue;                       // the lane under the lift is cut clear
          if (e < 6 && barrierAt(z, side) < 9) continue;                  // nor may one stand in a net
          if (taken(chunk.keepOut, x, z)) continue;
          if (trees.length >= CAP) break;
          const r4 = hash(id + 1.9), r5 = hash(id + 2.7), r6 = hash(id + 3.3);
          let h = i === 0 ? 6 + r4 * 7 : lerp(9, 17, i < 0 ? 0.5 : Math.max(Math.min(i, 5) / 5, stand * 0.7)) + r4 * 8;
          h *= lerp(1, 0.46, alpine) * (0.9 + 0.2 * Math.sin(x * 0.07) * Math.sin(z * 0.05));
          const wide = lerp(1.35, 0.95, clamp((h - 5) / 17, 0, 1)) * (0.92 + 0.2 * r5);
          // the colder and stiller the place, the more snow stays on the boughs
          const kind = r6 < 0.18 ? 2 : r6 < (ci >= 0 && look.zone.ia === 1 ? 0.75 : 0.42) ? 1 : r6 < 0.78 ? 0 : 3;
          trees.push({ x, z, y: heightAt(x, z), h, wide, kind, e, turn: r5 * 6.28, rnd: r4, shade: -3, r: 0, top: 0, nm: false, lie: null });
        }
      }
    }
    // how far up each is in the shade of the others: look toward the sun
    for (const t of trees) {
      for (const o of trees) {
        const dx = o.x - t.x, dz = o.z - t.z, along = dx * sx + dz * sz;
        if (along < 1.5 || along > 60) continue;
        const across = Math.abs(dx * sz - dz * sx);
        if (across > 3.2) continue;
        const s = o.y + o.h * (1 - across / 4.6) * 0.86 - along * tanSun - t.y;
        if (s > t.shade) t.shade = Math.min(s, t.h * 0.92);
      }
    }
    trees.sort((a, b) => b.z - a.z);                 // nearest first, so that they hide the rest early

    const mesh = this.pool.pop() || this._mesh();
    const at = mesh.geometry.attributes, A = at.aTree.array, K = at.aKind.array;
    const zMid = (chunk.z0 + chunk.z1) / 2;
    trees.forEach((t, i) => {
      A[i * 4] = t.x; A[i * 4 + 1] = t.y; A[i * 4 + 2] = t.z - zMid; A[i * 4 + 3] = t.h;
      K[i * 4] = t.kind; K[i * 4 + 1] = t.wide * (t.rnd < 0.5 ? -1 : 1); K[i * 4 + 2] = t.shade; K[i * 4 + 3] = t.rnd;
      const crown = KINDS[t.kind][1] * t.h / 21.8 * t.wide;
      t.r = 0.3 + crown * 0.34; t.top = t.y + t.h * 0.93;
      chunk.shade.tree(t.x, t.z, t.h, crown);
    });
    at.aTree.needsUpdate = true; at.aKind.needsUpdate = true;
    mesh.geometry.instanceCount = trees.length;
    mesh.position.set(0, 0, zMid);
    mesh.updateMatrixWorld();
    this.scene.add(mesh);
    this.live.set(ci, { mesh, trees });
    this._ax = this._at = 1e9;
  }

  free(chunk) {
    const rec = this.live.get(chunk.index);
    if (!rec) return;
    this.scene.remove(rec.mesh);
    this.pool.push(rec.mesh);
    this.live.delete(chunk.index);
  }

  // where in the picture the rider is; through her own eyes only the lens itself is kept clear
  _look(camera) {
    const p = this.rider, u = this.nearU.uSeen.value;
    if (!p) return;
    _v.set(p.x, p.y + 0.95, p.z).applyMatrix4(camera.matrixWorldInverse);
    if (_v.lengthSq() > 2.2) u.set(_v.x, _v.y, _v.z, 1.35); else u.set(0, 0, -0.3, 0.45);
  }

  // choose the trees that are close enough to be made of boughs
  update(dt, ctx) {
    const c = ctx.camera.position, near = this.nearU.uNear;
    this.rider = ctx.player;
    near.value = Math.min(this.wide, near.value + (this.wide - near.value) * damp(1.5, dt));
    if (Math.hypot(c.x - this._ax, c.z - this._at) < 2.5) return;
    this._ax = c.x; this._at = c.z;
    const ci = Math.floor(-c.z / CFG.chunkLen), n = [0, 0, 0, 0], reach = NEAR + BLEND + 3;
    const picked = [];
    for (let j = ci - 1; j <= ci + 1; j++) {
      const rec = this.live.get(j);
      if (rec) for (const t of rec.trees) {
        const dz = t.z - c.z;
        if (dz > 12 || dz < -reach) continue;
        const q = (t.x - c.x) ** 2 + dz * dz;
        if (q < reach * reach) picked.push([q, t]);
      }
    }
    picked.sort((a, b) => a[0] - b[0]);
    // in dense forest there are more than can be real: then the photographs begin nearer (3.5: until the next choice, and half a crown)
    const more = picked[NEAR_CAP * 4];
    this.wide = more ? clamp(Math.sqrt(more[0]) - BLEND - 3.5, 10, NEAR) : NEAR;
    near.value = Math.min(near.value, this.wide);
    const z0 = Math.round(c.z), S = this.stems.geometry.attributes;
    let m = 0;
    for (const [, t] of picked) {
      // when a kind has run out, the next one stands in
      let k = t.kind;
      for (let q = 0; q < 4 && n[k] >= NEAR_CAP; q++) k = (k + 1) % 4;
      if (n[k] >= NEAR_CAP) break;
      const at = this.real[k].geometry.attributes, i = n[k]++;
      at.aTree.array.set([t.x, t.y, t.z - z0, t.h / 21.8], i * 4);
      at.aKind.array.set([t.turn, t.wide, t.shade, t.rnd], i * 4);
      if (t.lie === null) t.lie = [(heightAt(t.x + 0.9, t.z) - heightAt(t.x - 0.9, t.z)) / 1.8, (heightAt(t.x, t.z + 0.9) - heightAt(t.x, t.z - 0.9)) / 1.8];
      S.aTree.array.set([t.x, t.y, t.z - z0, t.h / 21.8], m * 4);
      S.aKind.array.set([t.turn, KINDS[k][3] * t.h, t.shade, t.rnd], m * 4);
      S.aLie.array.set(t.lie, m * 2);
      m++;
    }
    this.stems.geometry.instanceCount = m; this.stems.visible = m > 0;
    this.stems.position.set(0, 0, z0);
    S.aTree.needsUpdate = S.aKind.needsUpdate = S.aLie.needsUpdate = true;
    this.real.forEach((m, k) => {
      m.geometry.instanceCount = n[k];
      m.visible = n[k] > 0;
      m.position.set(0, 0, z0);
      m.geometry.attributes.aTree.needsUpdate = true; m.geometry.attributes.aKind.needsUpdate = true;
    });
  }

  // Trees close enough to (x, z) to matter: { x, z, r, top, nm }. The list is
  // reused from call to call — read it, do not keep it.
  near(x, z) {
    const ci = Math.floor(-z / CFG.chunkLen), out = this._near;
    out.length = 0;
    for (let j = ci - 1; j <= ci + 1; j++) {
      const rec = this.live.get(j);
      if (rec) for (const t of rec.trees) if (Math.abs(t.z - z) < 14 && Math.abs(t.x - x) < 14 && t.e < BOUNDS + 5) out.push(t);
    }
    return out;
  }
}

const _v = new THREE.Vector3();
function loopDist(z) { const u = -z % 5000; return u < 0 ? 0 : u; }
