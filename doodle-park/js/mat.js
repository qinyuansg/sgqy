// One soft-clay look for everything solid: wrapped light, warm shadows, baked occlusion, a satin rim and a trace of paper grain.
// Vertex data: color = paint, aM = (occlusion, gloss, foil, grain). A mesh without aM still looks right.
import * as THREE from 'three';

export const U = {
  uBend: { value: new THREE.Vector4(0, 0, 0, 0) },     // the world curves away: down, sideways, start z, unused
  uTime: { value: 0 },
  uGrain: { value: null },
  uRim: { value: new THREE.Color(0xfff4e2) },
  uSky: { value: new THREE.Color(0xd8f3ff) },
  uGnd: { value: new THREE.Color(0xffe9c9) },
  uScroll: { value: 0 },                                // distance driven, wrapped to one lap of the scenery
  uCalm: { value: 0 },
};

// Tiling noise: R fine paper grain, G and A soft clay dents (two directions), B crayon strokes. One look-up gives everything.
function grainTex() {
  const n = 256; let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lat = (k) => { const a = Float32Array.from({ length: k * k }, R), f = t => t * t * (3 - 2 * t); return (x, y) => { x = x / n * k; y = y / n * k; const i = Math.floor(x), j = Math.floor(y), u = f(x - i), v = f(y - j), q = (p, r) => a[(p % k) + (r % k) * k]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = lat(64), b = lat(8), d = lat(16), e = lat(9), D = new Uint8Array(n * n * 4), S = new Float32Array(n * n).fill(.5);
  for (let i = 0; i < 260; i++) { let x = R() * n, y = R() * n; const w = R() < .5 ? .26 : -.26, L = 40 + R() * 90, A = -.9 + (R() - .5) * .5; for (let k = 0; k < L; k++) { const px = ((x + Math.cos(A) * k) | 0) & 255, py = ((y + Math.sin(A) * k + 512) | 0) & 255; S[px + py * n] += w * (R() * .6 + .4); S[((px + 1) & 255) + py * n] += w * .5; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; D[i] = 255 * (.5 + (R() - .5) * .55 + (a(x, y) - .5) * .45); D[i + 1] = 255 * (b(x, y) * .62 + d(x, y) * .38); D[i + 2] = 255 * Math.min(1, Math.max(0, S[y * n + x])); D[i + 3] = 255 * (e(x, y) * .62 + d(y, x) * .38); }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---- shader pieces ----
const PROJ = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
  #ifdef WRAP
    mvPosition.z += mod( instanceMatrix[3].z + uScroll, 96. ) - 86. - instanceMatrix[3].z;
  #endif
#endif
mvPosition = modelMatrix * mvPosition;
{ float bz = min( 0.0, mvPosition.z - uBend.z ); bz *= bz; mvPosition.y -= uBend.x * bz; mvPosition.x += uBend.y * bz; }
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;
const LIGHT = `
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
float gSh = 1.0; vec3 gSpec = vec3( 0.0 );
void RE_Direct_Clay( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in LambertMaterial m, inout ReflectedLight r ) {
  float d = dot( N, L.direction ), lit = saturate( d ) * gSh, w = saturate( ( d + .55 ) / 1.55 ); w = ( w - saturate( d ) ) * .75 * mix( .55, 1., gSh );
  r.directDiffuse += L.color * ( lit + w * vec3( 1.04, .96, .92 ) ) * RECIPROCAL_PI * m.diffuseColor;
  float gl = vM.y; if ( gl > .01 && vM.z < .97 ) { vec3 H = normalize( L.direction + V ); gSpec += L.color * pow( saturate( dot( N, H ) ), mix( 14., 150., gl ) ) * gl * .16 * gSh; }
}
void RE_IndirectDiffuse_Clay( const in vec3 irradiance, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in LambertMaterial m, inout ReflectedLight r ) { r.indirectDiffuse += irradiance * RECIPROCAL_PI * m.diffuseColor; }
#define RE_Direct RE_Direct_Clay
#define RE_IndirectDiffuse RE_IndirectDiffuse_Clay`;
const FINISH = `
{ float occ = 1. - vM.x; vec3 al = diffuseColor.rgb, ao = max( vec3( occ ), ( ( occ * ( 2.0404 * al - .3324 ) + ( .6417 - 4.7951 * al ) ) * occ + ( 2.7552 * al + .6903 ) ) * occ );
  reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix( vec3( 1. ), ao, .45 );
  vec3 V = normalize( vViewPosition ), Nw = inverseTransformDirection( normal, viewMatrix ); float f = 1. - saturate( dot( normal, V ) ); float f3 = f * f * f;
  totalEmissiveRadiance += uRim * f3 * ( .10 + .34 * saturate( Nw.y * .6 + .5 ) ) * occ * mix( al, vec3( 1. ), .35 ) * RIM;
  float gw = step( 1.94, vM.y + vM.z ); totalEmissiveRadiance += al * gw * .95; if ( vM.y + vM.z > .01 && gw < .5 ) { vec3 Rw = inverseTransformDirection( reflect( - V, normal ), viewMatrix ); float h = Rw.y * .5 + .5; vec3 env = mix( uGnd * .55, uSky * 1.05, smoothstep( .30, .78, h ) ); env += vec3( .9 ) * smoothstep( .80, .90, h ) * smoothstep( -.7, .4, Rw.z );
    float k = vM.y * ( .05 + .55 * f3 ); totalEmissiveRadiance += env * k * occ; vec3 foil = al * env * 1.15; reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, foil * .72, vM.z ); reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, foil * .28, vM.z ); }
  totalEmissiveRadiance += gSpec; }`;
const LB = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*) : 1\.0;/, 'gSh = ( directLight.visible && receiveShadow ) ? $1 : 1.0;');

// Soft shadows look at the four corners of the filter first. Only pixels on a shadow's edge need the other twelve look-ups.
const SH = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/uv -= f \* texelSize;\s*shadow = \(/, `uv -= f * texelSize;
  float sA = texture2DCompare( shadowMap, uv - texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( 2. * dx, - dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( - dx, 2. * dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + 2. * texelSize, shadowCoord.z );
  if ( sA < .5 || sA > 3.5 ) shadow = sA * .25; else shadow = (`);

function patch(m, o) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms); if (o.wrap || o.air) { s.vertexShader = '#undef USE_SHADOWMAP\n' + s.vertexShader; s.fragmentShader = '#undef USE_SHADOWMAP\n' + s.fragmentShader; }   // scenery and clouds never stand in a shadow
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uBend; uniform float uTime, uScroll; ${o.wrap ? '\n#define WRAP\n' : ''} ${o.clay ? 'attribute vec4 aM; varying vec4 vM; varying vec3 vOb;' : ''} ${o.vdef || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.clay ? 'vM = aM; vOb = position;' : ''} ${o.sway ? `{ float sk = position.y * position.y * ${o.sway.toFixed(4)}; vec4 q = modelMatrix[3];\n#ifdef USE_INSTANCING\n q += instanceMatrix[3];\n#endif\n transformed.x += sin( uTime * 1.7 + q.x + q.z * .7 ) * sk; transformed.z += cos( uTime * 1.3 + q.z ) * sk * .6; }` : ''} ${o.vert || ''}`).replace('#include <project_vertex>', PROJ);
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor *= color;', 'vColor *= color * color;'));   // paint is stored as square roots: 8 bits are enough even in the shade
    if (o.norm) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.norm);
    if (o.clay) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vM; varying vec3 vOb; uniform sampler2D uGrain; uniform vec3 uRim, uSky, uGnd; uniform float uTime, uScroll; ${o.fdef || ''}\n#define RIM ${(o.rim ?? 1).toFixed(2)}`)
      .replace('#include <shadowmap_pars_fragment>', SH).replace('#include <lights_lambert_pars_fragment>', LIGHT).replace('#include <lights_fragment_begin>', LB)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec2 guv = vOb.xy * ${(o.gs || .55).toFixed(3)} + vOb.z * vec2( .375, .625 ); vec4 gn = texture2D( uGrain, guv ); diffuseColor.rgb *= 1. + ( ( gn.r - .5 ) * .10 + ( gn.g - .5 ) * .12 + ( gn.b - .5 ) * ${(o.wax || .05).toFixed(3)} ) * vM.w; ${o.paint || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize( normal + vec3( gn.g - .5, gn.a - .5, 0. ) * ${(o.dent ?? .16).toFixed(3)} * vM.w );`)
      .replace('#include <aomap_fragment>', FINISH);
    if (o.frag) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', o.frag + '\n#include <opaque_fragment>');
  };
  const key = JSON.stringify([o.clay, o.wrap, o.air, o.norm, o.sway, o.vdef, o.vert, o.rim, o.fdef, o.gs, o.wax, o.paint, o.dent, o.frag]); m.customProgramCacheKey = () => key; return m;
}
const cache = {};
/** The clay material. Same options, same material, so everything batches well. */
export function clay(o = {}) {
  U.uGrain.value ||= grainTex(); const k = o.map || o.uniforms || o.own ? null : JSON.stringify(o); if (k && cache[k]) return cache[k];
  const m = new THREE.MeshLambertMaterial({ vertexColors: o.vc !== false, map: o.map || null, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, alphaTest: o.alphaTest || 0, emissive: o.emissive ?? 0, fog: o.fog !== false });
  patch(m, { ...o, clay: true }); if (k) cache[k] = m; return m;
}
/** Unlit things (glows, stickers, paper pictures) that must bend with the world too. */
export function flat(o = {}) { const { vdef, vert, frag, uniforms, fdef, wrap, ...p } = o; const m = new THREE.MeshBasicMaterial(p); patch(m, { vdef, vert, frag, uniforms, fdef, wrap }); return m; }

// ---- sky ----
export function skyDome(r = 120) {
  const u = { a: { value: new THREE.Color(0x35b6dd) }, b: { value: new THREE.Color(0x9fe4e6) }, c: { value: new THREE.Color(0xd9f6e6) }, glow: { value: new THREE.Color(0xfff2c2) }, gp: { value: new THREE.Vector4(.0, .12, -1, .6) }, night: { value: 0 }, uTime: U.uTime, uGrain: U.uGrain };
  U.uGrain.value ||= grainTex();
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 a, b, c, glow; uniform vec4 gp; uniform float night, uTime; uniform sampler2D uGrain; varying vec3 d;
      void main(){ vec3 n = normalize( d ); float h = n.y; vec3 k = mix( c, b, smoothstep( -.06, .15, h ) ); k = mix( k, a, smoothstep( .08, .46, h ) );
        float g = max( 0., dot( n, normalize( gp.xyz ) ) ); k = mix( k, glow, gp.w * ( pow( g, 9. ) * .30 + pow( g, 60. ) * .35 ) );
        vec2 q = vec2( atan( n.x, - n.z ) * 1.3, h * 2.2 ); vec3 t = texture2D( uGrain, q * .9 ).rgb; k *= 1. + ( t.g - .5 ) * .045 + ( t.b - .5 ) * .035;
        if ( night > .01 ) { vec2 s = q * 9., i = floor( s ), f = fract( s ) - .5; float r = fract( sin( dot( i, vec2( 12.98, 78.2 ) ) ) * 43758.5 ); vec2 o = vec2( fract( r * 7. ), fract( r * 13. ) ) * .6 - .3; float w = length( f - o ), z = step( .5, r ) * smoothstep( .06 + .07 * fract( r * 31. ), .0, w ) * ( .75 + .25 * sin( uTime * ( .6 + r ) + r * 40. ) ); k += vec3( 1., .95, .8 ) * z * night * smoothstep( .02, .2, h ); }
        gl_FragColor = vec4( k, 1. );
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.renderOrder = 500; o.frustumCulled = false; o.userData.u = u; return o;   // drawn last of the solid things: only where nothing else is
}
// ---- light rig: one sun, one soft sky ----
export function rig(scene, o = {}) {
  const h = new THREE.HemisphereLight(o.sky ?? 0xdff4ff, o.gnd ?? 0xf0cfa6, o.h ?? 2.35), d = new THREE.DirectionalLight(o.sun ?? 0xfff0d6, o.d ?? 2.35), c = d.shadow.camera; d.position.set(-4.5, 10, 6.5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); c.left = -7; c.right = 7; c.top = 8; c.bottom = -8; c.near = 1; c.far = 32; d.shadow.bias = -.0012; d.shadow.normalBias = .035; d.shadow.radius = 5; scene.add(h, d, d.target); return { h, d };
}
export function renderer(canvas, dpr) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); r.setPixelRatio(dpr); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
  // Players need no compiler report. Tests read it, and a phone that takes the graphics away at that moment answers with nothing at all.
  const gl = r.getContext(), test = location.hash === '#test'; r.debug.checkShaderErrors = test; if (test) for (const k of ['getProgramInfoLog', 'getShaderInfoLog']) { const f = gl[k].bind(gl); gl[k] = s => f(s) ?? ''; }
  r.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id); return r;   // near things first: what is hidden is never painted
}
