// Ten little worlds on one gold-trimmed stage. The stage, the hills and all scenery scroll on the graphics chip.
import * as THREE from 'three';
import { U, clay, flat, skyDome } from './mat.js';
import { Kit, keep } from './kit.js';
import { PROP, ARCH, RB, geoOf, packGeo } from './props.js';
import { load } from './pack.js';
export const LAP = 96, LANE = 2, HALF = 3.05, NEAR = 10;
const { sin, abs, max, min, PI } = Math, ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HILL = 'float hill( vec2 p ) { float a = abs( p.x ); return -.36 + smoothstep( 4.4, 15., a ) * ( 1.3 + .95 * sin( p.y * .19635 + p.x * .23 ) + .8 * sin( p.y * .1309 - p.x * .31 + 2.1 ) ) + max( 0., a - 13. ) * .07; }';
/** Ground height at x and at distance z along the lap (world z minus distance driven). */
export const hill = (x, z) => { const a = abs(x); return -.36 + ss(4.4, 15, a) * (1.3 + .95 * sin(z * .19635 + x * .23) + .8 * sin(z * .1309 - x * .31 + 2.1)) + max(0, a - 13) * .07; };
const FN = `uniform vec3 k1, k2, k3, k4; uniform float uRain;
float aa( float d ) { float w = fwidth( d ) + 1e-4; return 1. - smoothstep( - w, w, d ); }
float saw( float v, float per ) { return abs( mod( v, per ) - per * .5 ); }
float hsh( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float dotty( vec2 p, float s, float r ) { vec2 i = floor( p / s ), f = fract( p / s ) - .5; float h = hsh( mod( i, vec2( 1e3, 96. / s ) ) ); f -= ( vec2( fract( h * 7.3 ), fract( h * 13.7 ) ) - .5 ) * .5; return aa( length( f ) * s - r * ( .5 + .5 * h ) ); }
float seg( vec2 p, vec2 a, vec2 b ) { p -= a; b -= a; return length( p - b * clamp( dot( p, b ) / dot( b, b ), 0., 1. ) ); }
float stitch( vec2 p ) { return aa( abs( abs( p.x ) - 1. ) - .045 ) * aa( saw( p.y, 1. ) - .29 ); }`;
// Surface patterns. p.x runs across, p.y along the way. k1..k4 are the colours of the theme.
const ROAD = {
  sun: 'float q = mod( floor( ( p.x + 3. ) / 2. ) + floor( p.y / 4. ), 2. ); vec3 c = mix( k1, k2, q ); c = mix( c, k3, stitch( p ) );',
  zebra: 'vec3 c = k1; c = mix( c, k2, aa( abs( abs( p.x ) - 1. ) - .07 ) * aa( saw( p.y, 2. ) - .55 ) ); float z = aa( abs( mod( p.y, 16. ) - 8. ) - 1.5 ); c = mix( c, k3, z * aa( saw( p.x + .35, .7 ) - .175 ) );',
  cloud: 'float w = sin( p.y * 1.5708 + sin( p.x * 1.9 ) * 1.1 ); vec3 c = mix( k1, k2, smoothstep( .1, .9, w ) ); c = mix( c, k3, aa( abs( w - .82 ) - .06 ) * .8 ); c = mix( c, k3, stitch( p ) );',
  dino: 'vec3 c = mix( k1, k2, .5 + .5 * sin( p.y * .3927 + p.x * 1.3 ) ); vec2 f = vec2( saw( p.x + 1., 2. ) , 0. ); vec2 e = vec2( mod( p.x + 1., 2. ) - 1. - ( mod( floor( p.y / 2. ), 2. ) - .5 ) * .7, mod( p.y, 2. ) - 1. ); float t = min( seg( e, vec2( 0., .16 ), vec2( 0., -.34 ) ) - .085, min( seg( e, vec2( 0., .12 ), vec2( .27, -.2 ) ) - .075, seg( e, vec2( 0., .12 ), vec2( -.27, -.2 ) ) - .075 ) ); c = mix( c, k3, aa( t ) * .75 ); c = mix( c, k4, stitch( p ) * .8 );',
  giraffe: 'vec3 c = k1; float lx = mod( p.x + 1., 2. ) - 1.; c = mix( c, k2, aa( saw( p.y, 1. ) - .2 ) * aa( abs( lx ) - .82 ) ); c = mix( c, k3, aa( abs( abs( lx ) - .56 ) - .06 ) );',
  teapot: 'float a = step( .5, fract( p.x * .5 + .25 ) ), b = step( .5, fract( p.y * .5 ) ); vec3 c = mix( k1, k2, ( a + b ) * .5 ); c = mix( c, k3, aa( saw( p.x, 1. ) - .02 ) * .25 + aa( saw( p.y + .5, 1. ) - .02 ) * .25 );',
  snow: 'float w = sin( p.y * .7854 + p.x * 1.4 ); vec3 c = mix( k1, k2, .5 + .5 * w ); c = mix( c, k3, aa( abs( mod( p.y + p.x * .8, 8. ) - 4. ) - .5 ) * .5 + aa( abs( mod( p.y + p.x * .8 + 1.4, 8. ) - 4. ) - .14 ) * .5 ); c = mix( c, k3, stitch( p ) );',
  rocket: 'vec3 c = mix( k1, k2, mod( floor( ( p.x + 3. ) / 2. ), 2. ) ); c = mix( c, k3, dotty( p, 2., .1 ) ); c = mix( c, k4, stitch( p ) ); c += k4 * .22 * aa( saw( p.y, 8. ) - .07 );',
  glove: 'vec3 c = k1; c = mix( c, k2, aa( saw( p.y, 2. ) - .045 ) ); c = mix( c, k3, aa( abs( p.x + 2.62 ) - .035 ) ); c = mix( c, k4, stitch( p ) );',
  monkey: 'float i = mod( floor( ( p.x + 3. ) / 2. ) * 2. + floor( p.y / 2. ), 6. ); vec3 c = i < .5 ? vec3( 1., .52, .46 ) : i < 1.5 ? vec3( 1., .78, .34 ) : i < 2.5 ? vec3( .47, .78, .42 ) : i < 3.5 ? vec3( .40, .70, .95 ) : i < 4.5 ? vec3( .68, .52, .92 ) : vec3( 1., .62, .76 ); c = mix( c * c, vec3( 1. ), .34 ); c = mix( c, k3, aa( saw( p.x, 2. ) - .03 ) * aa( saw( p.y, .5 ) - .14 ) + aa( saw( p.y + 1., 2. ) - .03 ) * aa( saw( p.x, .5 ) - .14 ) );',
};
const LAND = {
  sun: 'vec3 c = mix( k1, k2, smoothstep( -.25, .25, sin( p.x * .9 + sin( p.y * .19635 ) * 2. ) ) ); c = mix( c, k3, dotty( p, 1.5, .11 ) );',
  zebra: 'vec3 c = mix( k1, k2, smoothstep( -.12, .12, sin( ( p.x + sin( p.y * .3927 ) * 1.2 ) * .8 ) ) ); c = mix( c, k3, dotty( p, 3., .12 ) );',
  cloud: 'vec3 c = mix( k1, k2, .5 + .5 * sin( p.y * .3927 + sin( p.x * .5 ) * 2. ) ); float w = sin( p.x * .7 + sin( p.y * .589 ) ); c = mix( c, k3, aa( abs( w ) - .04 ) * .6 );',
  dino: 'vec3 c = mix( k1, k2, dotty( p, 2., .85 ) ); c = mix( c, k3, dotty( p + 7., 1.5, .42 ) * .6 );',
  giraffe: 'vec3 c = k1; vec2 g = p * .5, i = floor( g ); float m = 9., m2 = 9.; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 q = i + vec2( x, y ); float h = hsh( vec2( q.x, mod( q.y, 48. ) ) ); vec2 o = q + .5 + ( vec2( h, fract( h * 17. ) ) - .5 ) * .7; float d = length( g - o ); if ( d < m ) { m2 = m; m = d; } else if ( d < m2 ) m2 = d; } c = mix( k3, mix( k1, k2, .35 ), smoothstep( .10, .13, m2 - m ) );',
  teapot: 'float a = step( .5, fract( p.x * .25 ) ), b = step( .5, fract( p.y * .25 ) ); vec3 c = mix( k1, k2, ( a + b ) * .5 );',
  snow: 'vec3 c = mix( k1, k2, .5 + .5 * sin( p.y * .19635 + p.x * .3 ) ); c = mix( c, k3, dotty( p, 2., .09 ) );',
  rocket: 'vec3 c = mix( k1, k2, .5 + .5 * sin( p.y * .3927 + p.x * .4 ) ); c = mix( c, k3, dotty( p, 3., .5 ) * .5 ); c = mix( c, k4, dotty( p + 3., 4., .1 ) );',
  glove: 'vec3 c = k1; c = mix( c, k2, aa( saw( p.y, 2. ) - .05 ) ); c = mix( c, k3, dotty( p, 4., .1 ) );',
  monkey: 'vec3 c = mix( k1, k2, smoothstep( -.2, .2, sin( p.x * .8 + p.y * .3927 ) ) ); vec2 i = floor( p / 1.5 ); float h = hsh( vec2( i.x, mod( i.y, 64. ) ) ); vec3 r = .5 + .5 * cos( 6.283 * ( h * 5. + vec3( 0., .33, .67 ) ) ); c = mix( c, mix( r, vec3( 1. ), .25 ), dotty( p, 1.5, .13 ) );',
};
const S = 's_common', X = (g, n) => ({ g, n });
// near / mid / far: what stands beside the stage, nearest first. a: arch spacing, sky: top, middle, horizon, glow.
export const THEME = {
  sun: { sky: [0x1f8fdd, 0x74c8f2, 0xd4f1f7, 0xfff3c4], road: [0xfff4d6, 0xffe2a0, 0xf0983a], land: [0x93d468, 0x7ec85c, 0xfff3b0], side: 0xf6a13a, cloud: 0xffffff, tint: [1, 1],
    near: [['pom', 0xffc62e, 0xffe58a], ['pom', 0xf1502f, 0xff9a4a], ['flower', 0xff8fb0], ['pom', 0xff9a2e, 0xffd23f]], mid: ['@cotL*3.1', '@cotR*3.1', ['swing'], ['tree', 0x5fb85a, 0x7ccd68]], far: ['@cotL*5.5', ['tree', 0x4faa56, 0x66bc5c], '@cotR*5.5', ['balloon', 0xf1502f]], small: [['tuft', 0x5fb04c], ['flower', 0xffd23f]] },
  zebra: { sky: [0xff7fa6, 0xffb1c8, 0xffe3e4, 0xfff0e0], road: [0xa9a2c8, 0xffffff, 0xfffaf2], land: [0xffb9ca, 0xffa9be, 0xffffff], side: 0xffffff, cloud: 0xffffff,
    near: [['light'], ['ztree', 0xff8fb0], ['cone'], ['ztree', 0xffc53a]], mid: [['house', 0xfff2dc, 0xf2574a], ['house', 0xbfe3ff, 0x3d8bff, 3.4], ['ztree', 0x7ccf74], ['house', 0xffe08a, 0xff8a3d, 2.4]], far: [['house', 0xd9c9ff, 0x9a62d6, 4.4], ['house', 0xffd0dc, 0xf2475f, 3.4], ['balloon', 0x3d9bf0], ['house', 0xc8f0d0, 0x4fb05c, 4.4]], small: [['cone'], ['bush', 0xff8fae]] },
  cloud: { sky: [0x2a90e6, 0x7cc6f7, 0xcdeafb, 0xffffff], road: [0x9fd6fb, 0xbfe6ff, 0xffffff], land: [0xb9dff7, 0xa3d2f2, 0xffffff], side: 0x6fbff2, cloud: 0xffffff,
    near: ['#straw', ['umbrella', 0xff8fb0, 0xffffff], ['drops', 0x4fb0f2], '#straw'], mid: ['@cotL*3', '#straw', ['umbrella', 0xffd23f, 0xff8a3d], '@cotR*3'], far: ['@cotL*5.5', ['umbrella', 0x9a62d6, 0xffffff], '@cotR*5.5', '#straw'], small: [['drops', 0x74c4f7], ['flower', 0xffffff]], rain: 1 },
  dino: { sky: [0x35a98a, 0x8fdcb0, 0xe2f7cf, 0xfff8c8], road: [0xecd9a4, 0xe2cb8e, 0xc9a765, 0x7aa95a], land: [0x5fb25c, 0x4ea254, 0x8ed07a], side: 0x8a6a3c, cloud: 0xffffff,
    near: ['@tree0*2.3', ['fern', 0x46a860], ['egg', 0xffe9c4, 0xff9a5a], '@tree3*2.2'], mid: ['@tree1*2.6', '@tree4*2.3', ['egg', 0xd8f0ff, 0x4fa8e8], '@tree2*2.7', ['stone', 0xb9b3a6]], far: ['@tree4*4', '@tree1*4.2', ['tree', 0x2f8a50, 0x46a860], '@tree2*4.4'], small: ['@clump0*2.4', ['stone', 0xc9c2b4], '@clump1*2.4', ['fern', 0x6cc06a]] },
  giraffe: { sky: [0xf08a2c, 0xffbf62, 0xffecc0, 0xfff6dc], road: [0xf7e2b4, 0xc99258, 0x8e87a8], land: [0xf3cc74, 0xeab95a, 0xfbe6ae], side: 0xd9803a, cloud: 0xfff6e2,
    near: [['blocks', [[1, 0xf2574a], [2, 0xff8a2e]]], ['signal'], ['blocks', [[3, 0xffc53a], [4, 0xf2574a]]], ['bush', 0xb2cf5c]], mid: [['acacia'], ['blocks', [[5, 0xff8a2e], [6, 0xffc53a], [7, 0xf2574a]]], ['acacia'], ['stone', 0xd8b47c]], far: [['acacia'], ['blocks', [[2, 0xffc53a], [4, 0xf2574a], [6, 0xff8a2e]]], ['balloon', 0xffd23f], ['acacia']], small: [['tuft', 0xc9b24a], ['stone', 0xe2c08a]] },
  teapot: { sky: [0x54b4dc, 0x9fdcee, 0xffe6ee, 0xffffff], road: [0xffffff, 0xffc4d2, 0xff9db3], land: [0xffffff, 0xffd3dd, 0xffb3c4], side: 0xffffff, cloud: 0xffffff,
    near: [['cup', 0xffa9bb, 0xffffff], ['lolly', 'heart', 0xf2475f], ['cake', 0xff9db8, 0xf2574a], ['lolly', 'star', 0xffc53a]], mid: [['cake', 0xfff0f4, 0x7cc8f0], ['cup', 0x9fdcf0, 0xffffff], ['spoon'], ['sugar']], far: [['cake', 0xffd0a0, 0xa8653a], ['cup', 0xffd98a, 0xf2475f], ['lolly', 'flower', 0xff8a3d], ['balloon', 0xff8fb0]], small: [['sugar'], ['flower', 0xf2475f]] },
  snow: { night: 1, sky: [0x0d1438, 0x22387a, 0x6d97d6, 0x9fc6ff], road: [0xa6cdf5, 0xc2e0fc, 0xffffff], land: [0xe4effc, 0xc6dbf5, 0xffffff], side: 0x6f8fd0, cloud: 0x8fa9d8,
    near: [['pine', 0x3f8f7a, 1], ['lamp', 0xffd88a], ['snowman'], ['pine', 0x4a9ab0, 1]], mid: [['pine', 0x2f7f78, 1], '%flake', ['pine', 0x5aa8b8, 1], ['snowman']], far: [['pine', 0x35708a, 1], ['pine', 0x2f7f78, 1], ['lamp', 0xffd88a]], small: [['stone', 0xffffff], ['bush', 0xeaf4ff]], fall: 1 },
  rocket: { night: 1, sky: [0x0b0d2c, 0x231c56, 0x6b3f8c, 0xff8a70], road: [0x6f62b4, 0x8073c6, 0xffe9a0, 0xffb44a], land: [0x4a4180, 0x3f3870, 0x37306a, 0xffe9a0], side: 0xff5a6a, cloud: 0x5a4a94,
    near: [['fstar', 0xffd76a], ['lamp', 0x8ff0ff], ['fstar', 0xdfe6f2], ['crater', 0x5d5296]], mid: [['planet', 0xff8a5a, 0xffc07a], ['coaster'], ['planet', 0x5fc6d8, 0xa8ecf2], ['fstar', 0xff9db8]], far: [['coaster'], ['planet', 0xb07ce8, 0xdcb8ff], ['planet', 0x7ccf74, 0xc8f0b0]], small: [['crater', 0x5d5296], ['stone', 0x6a5fa0]] },
  glove: { sky: [0xffb81f, 0xffd968, 0xfff4cc, 0xffffff], road: [0xffffff, 0x9fd0f7, 0xff8fa4, 0xb9c4d6], land: [0xfffdf2, 0xb5daf7, 0xffb0be], side: 0x3d9bf0, cloud: 0xffffff,
    near: ['$nose', ['pencil', 0xf2475f], '$nest', ['bigN', 0x3d9bf0], '$nine'], mid: [['pencil', 0x4fc06a], '$frog', ['eraser'], ['bigN', 0xff8a3d], '$needle'], far: [['bigN', 0x9a62d6], ['pencil', 0xffb02e], '$nail', ['bigN', 0x4fc06a]], small: [['eraser'], ['flower', 0x3d9bf0]] },
  monkey: { sky: [0x7450dc, 0xd68ee6, 0xffdfe6, 0xfff2d8], road: [0xffffff, 0xffffff, 0xffffff], land: [0x9fdc86, 0x8dd078, 0xffffff], side: 0xffc53a, cloud: 0xfff4fb,
    near: [['balloon', 0xf2574a], ['gift', 0x3d9bf0, 0xffd23f], ['balloon', 0xffd23f], ['gift', 0xff8fb0, 0xffffff], ['balloon', 0x3d9bf0]], mid: [['tent', 0xf2574a, 0xffffff], ['tree', 0x5fb85a, 0x86d472], ['cup', 0xffa9bb, 0xffffff], ['swing']], far: [['tent', 0x3d9bf0, 0xfff0c0], ['balloon', 0x9a62d6], ['tree', 0x4faa56, 0x7ccd68], ['coaster']], small: [['flower', 0xf2574a], ['flower', 0xffd23f]] },
};
export const packsOf = T => { const s = new Set(); for (const k of [...T.near, ...T.mid, ...T.far, ...T.small]) { if (k[0] === '@') s.add(S); if (k[0] === '$') s.add('s_tiles'); if (k === '#straw') s.add('s_straw'); if (k === '%flake') { s.add('f_snow'); s.add('s_gate'); } } return [...s]; };
const cache = {};
// name → { geo, scale, y, tex }
export function prop(k, P) {
  const key = JSON.stringify(k); if (cache[key]) return cache[key]; let r;
  if (typeof k === 'string') { if (k[0] === '@') { const [n, s] = k.slice(1).split('*'); r = { geo: packGeo(S, n), s: +s, tex: P[S].parts[n].tex, sway: /tree/.test(n) ? .012 : 0, foot: /cot/.test(n) ? .5 : .32 }; } else if (k[0] === '$') r = { geo: packGeo('s_tiles', k.slice(1)), s: 4.4, y: 1.32, foot: .24, turn: .5 }; else if (k === '#straw') r = { many: [0, 1, 2, 3, 4, 5].map(i => ({ geo: packGeo('s_straw', 'straw' + i), s: 17, y: 1.7, foot: .09, turn: 9 })) }; else if (k === '%flake') r = { geo: packGeo('f_snow', 'body'), s: 1.5, y: 1.9, foot: .4, hang: 1 }; }
  else { const [n, ...a] = k; r = { geo: keep(geoOf(PROP[n](...a))), s: 1, sway: { flower: .05, pom: .03, balloon: .014, ztree: .012, tree: .012, fern: .05, tuft: .2, acacia: .006 }[n] || 0, turn: { blocks: .3, house: .16, light: .2, signal: .3, bigN: .3, cup: .5, snowman: .4, tent: .2, planet: .3, coaster: .6, lolly: .3, fstar: .3 }[n] ?? 9, foot: { house: 1.4, tent: 1.5, cup: 1.1, planet: .5, balloon: .45, coaster: 1.2, crater: 0, swing: 1.1, stone: .5 }[n] ?? .7 }; }
  return cache[key] = r;
}
const blobTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.72)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
export const BLOB = blobTex();
const strip = (f, z0 = NEAR, z1 = -92, st = 2) => { const p = [], n = [], I = [], rows = Math.round((z0 - z1) / st); for (let j = 0; j <= rows; j++) for (const [x, y, nx, ny] of f) { p.push(x, y, z0 - j * st); n.push(nx, ny, 0); } const w = f.length; for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, b, d, a, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(I); return g; };

export class World {
  constructor(scene) {
    this.o = new THREE.Group(); scene.add(this.o); this.scene = scene; this.sky = skyDome(); scene.add(this.sky); scene.fog = new THREE.Fog(0xffffff, 26, 84); this.dyn = []; this.dist = 0;
    const V = () => ({ value: new THREE.Color() }); this.uR = { k1: V(), k2: V(), k3: V(), k4: V(), uRain: { value: 0 } }; this.uL = { k1: V(), k2: V(), k3: V(), k4: V(), uRain: { value: 0 } };
    this.road = new THREE.Mesh(strip(Array.from({ length: 13 }, (_, i) => [-HALF + i / 12 * HALF * 2, 0, 0, 1]))); this.road.receiveShadow = true;
    // the raised gold lip and the side wall of the stage
    const lip = []; for (let i = 0; i <= 8; i++) { const a = PI - i / 8 * PI; lip.push([HALF + .17 + Math.cos(a) * .17, sin(a) * .16, Math.cos(a), sin(a)]); } const wall = [[HALF + .30, -.02, 1, 0], [HALF + .30, -1.6, 1, 0]]; this.trimU = { gold: { value: new THREE.Color(0xffc23a) }, side: V() };
    const both = f => { const a = strip(f), b = strip(f.map(([x, y, nx, ny]) => [-x, y, -nx, ny]).reverse()); return [a, b]; }; this.trim = both(lip).map(g => { const m = new THREE.Mesh(g, clay({ vc: false, color: 0xffc23a, own: 1, gs: .5, paint: '{ float s = abs( mod( vOb.z, 2. ) - 1. ); float w = fwidth( s ); diffuseColor.rgb = mix( vec3( 1., .86, .52 ), diffuseColor.rgb, smoothstep( .5 - w, .5 + w, s ) ); }', vert: 'vOb.z -= uScroll;' })); m.receiveShadow = true; this.o.add(m); return m; }); this.walls = both(wall).map(g => { const m = new THREE.Mesh(g, this.wallMat ||= clay({ vc: false, own: 1, vert: 'vOb.z -= uScroll;' })); this.o.add(m); return m; });
    const N = 58, W = 62, g = new THREE.PlaneGeometry(1, 1, N, 51), p = g.attributes.position; g.rotateX(-PI / 2); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, x = Math.sign(u) * (abs(u) < .12 ? abs(u) / .12 * 4 : 4 + ((abs(u) - .12) / .88) ** 1.5 * (W - 4)); p.setXYZ(i, x, 0, NEAR - (.5 - p.getZ(i)) * 102); } this.land = new THREE.Mesh(g); this.land.receiveShadow = true; this.land.frustumCulled = false;
    this.o.add(this.road, this.land); this.road.frustumCulled = false; this.road.renderOrder = 3; this.land.renderOrder = 4; this.walls.forEach(m => m.renderOrder = 5);
    this.clouds = new THREE.InstancedMesh(geoOf(PROP.cloud()), this.cloudMat = clay({ own: 1, air: 1, rim: .8, fog: false, frag: 'outgoingLight = mix( outgoingLight, mix( uSky, vec3( 1. ), .8 ) * mix( vec3( 1. ), diffuse, .8 ), .66 );', vert: '{ float q = instanceMatrix[3].x; transformed.x += sin( uTime * .05 + q ) * 1.2; }' }), 13); this.clouds.frustumCulled = false; this.clouds.renderOrder = 6; this.o.add(this.clouds); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); [[-22, 15, -62, 2.6], [20, 19, -70, 3.1], [-7, 24, -80, 2.7], [38, 13, -74, 3.4], [-42, 20, -76, 3.8], [9, 30, -84, 3], [-26, 33, -84, 3.2], [28, 34, -86, 3.4], [-60, 14, -70, 4], [60, 24, -78, 4.4], [2, 41, -86, 2.6], [-14, 12.5, -84, 1.9], [15, 12.4, -84, 1.7]].forEach(([x, y, z, s], i) => this.clouds.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.3), new THREE.Vector3(s, s * .82, s))));
    U.uBend.value.set(.0021, 0, -5, 0);
  }
  /** Fetch what a theme needs. Safe to call early so that nothing waits later. */
  static need(id) { return Promise.all(packsOf(THEME[id]).map(load)); }
  async build(id) {
    const T = this.T = THEME[id], list = await World.need(id), P = Object.fromEntries(list.map(p => [p.name, p])); this.clear(); this.id = id; const set = (u, a) => ['k1', 'k2', 'k3', 'k4'].forEach((k, i) => u[k].value.set(a[i] ?? a[a.length - 1]));
    const u = this.sky.userData.u; u.a.value.set(T.sky[0]); u.b.value.set(T.sky[1]); u.c.value.set(T.sky[2]); u.glow.value.set(T.sky[3]); u.night.value = T.night ? 1 : 0; u.gp.value.set(-.25, .16, -1, T.night ? .5 : .8); this.scene.fog.color.set(T.sky[2]); this.scene.fog.near = T.night ? 26 : 38; this.scene.fog.far = 90; U.uSky.value.set(T.sky[1]).lerp(new THREE.Color(0xffffff), .35); U.uGnd.value.set(T.land[0]).lerp(new THREE.Color(0xffffff), .3);
    set(this.uR, T.road); set(this.uL, T.land); this.wallMat.color.set(T.side); this.cloudMat.color.set(T.cloud);
    this.road.material = clay({ vc: false, own: 1, uniforms: this.uR, fdef: FN, dent: .10, vert: 'vOb.z -= uScroll;', paint: `{ vec2 p = vOb.xz; ${ROAD[id]} if ( uRain > .001 ) { float b = ( p.x + 3.05 ) / 6.1 * 6., i = floor( b ); vec3 r = i < .5 ? vec3( .95, .30, .27 ) : i < 1.5 ? vec3( 1., .62, .24 ) : i < 2.5 ? vec3( 1., .86, .34 ) : i < 3.5 ? vec3( .42, .80, .47 ) : i < 4.5 ? vec3( .34, .66, .95 ) : vec3( .67, .49, .90 ); r = mix( r * r, vec3( 1. ), .16 ); float q = smoothstep( 0., 8., uRain * 60. + ( vOb.z + uScroll ) - 6. ); c = mix( c, r * ( .94 + .06 * sin( p.y * 1.5708 ) ), q ); } diffuseColor.rgb *= c; diffuseColor.rgb *= mix( .80, 1., smoothstep( 0., .5, ${HALF.toFixed(2)} - abs( p.x ) ) ); }` });
    this.land.material = clay({ vc: false, own: 1, uniforms: this.uL, fdef: FN, vdef: HILL, dent: .22, rim: .5, vert: '{ float e = .4; vec2 q = vec2( position.x, position.z - uScroll ); transformed.y = hill( q ); vOb.z = q.y; vM.x = .35 * ( 1. - smoothstep( 3.3, 5.6, abs( position.x ) ) ); }', norm: '{ vec2 q = vec2( position.x, position.z - uScroll ); objectNormal = normalize( vec3( hill( q - vec2( .4, 0. ) ) - hill( q + vec2( .4, 0. ) ), .8, hill( q - vec2( 0., .4 ) ) - hill( q + vec2( 0., .4 ) ) ) ); }', paint: `{ vec2 p = vOb.xz; ${LAND[id]} diffuseColor.rgb *= c; }` });
    // set dressing: rows of slots on both sides, each prop shares one draw call
    let s = 7 + id.length * 31 + id.charCodeAt(1); const R = () => (s = (s * 16807) % 2147483647) / 2147483647, put = new Map(), blob = [];
    const place = (k, x, z, sc) => { let d = prop(k, P); if (d.many) d = d.many[R() * d.many.length | 0]; const q = d.s * sc, y = hill(x, z + NEAR) - .04, a = d.turn === 9 ? R() * 6.28 : (R() - .5) * 2 * (d.turn ?? .4) - Math.sign(x) * .25; if (!put.has(d)) put.set(d, []); put.get(d).push([x, y + (d.y || 0) * sc, z, a, q]); if (d.foot) blob.push([x, y + .05, z, d.foot * (typeof k === 'string' ? d.s : 1) * sc * 1.5]); };
    const row = (L, x0, x1, gap, s0, s1, off) => { for (const side of [-1, 1]) { let i = side > 0 ? 1 : 0; for (let z = off + (side > 0 ? gap / 2 : 0); z < LAP + off - .1; z += gap) place(L[i++ % L.length], side * (x0 + R() * (x1 - x0)), (z + (R() - .5) * gap * .25 + LAP) % LAP, s0 + R() * (s1 - s0)); } };
    row(T.near, 4.9, 5.9, 8, .86, 1.04, 2); row(T.mid, 7.4, 10.5, 8, 1.05, 1.35, 5); row(T.far, 13, 21, 9.6, 1.5, 2.1, 1); row(T.small, 4.2, 4.7, 4, .5, .72, 0); row(T.small, 6, 8, 6, .7, 1, 3);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), inst = (geo, mat, A) => { const m = new THREE.InstancedMesh(geo, mat, A.length); A.forEach(([x, y, z, a, k], i) => m.setMatrixAt(i, M.compose(p3.set(x, y, z), Q.setFromAxisAngle(up, a), s3.setScalar(k)))); m.frustumCulled = false; m.renderOrder = 2; this.o.add(m); this.dyn.push(m); return m; };
    for (const [d, A] of put) inst(d.geo, d.tex ? clay({ map: P[S].tex, own: 1, wrap: 1, sway: d.sway, paint: 'if ( vMapUv.x < -.001 ) { diffuseColor.rgb = diffuseColor.rgb / max( sampledDiffuseColor.rgb, vec3( .003 ) ); }' }) : clay({ wrap: 1, ...(d.sway ? { sway: d.sway } : {}) }), A);
    const bg = new THREE.PlaneGeometry(2, 2); bg.rotateX(-PI / 2); this.blobs = inst(bg, flat({ map: BLOB, alphaMap: null, color: new THREE.Color(T.land[1]).multiplyScalar(T.night ? .28 : .34), transparent: true, opacity: .55, depthWrite: false, wrap: 1, polygonOffset: true, polygonOffsetFactor: -2 }), blob.map(([x, y, z, r]) => [x, y, z, 0, r])); this.blobs.renderOrder = 1;
    // Every arch is wide enough to roll past the friend at the end of the road without touching or hiding the face, and opens up further before it reaches the car.
    // The ice ring is a full circle: its lower half has to stay under the road, or it would sweep over the car.
    const A = id === 'snow' ? packGeo('s_gate', 'ring') : geoOf(ARCH[id === 'cloud' ? 'wideBow' : id]), k = id === 'snow' ? 4.5 : 1.42, wide = { zebra: 1.12, cloud: 1.22, giraffe: 1.1, rocket: 1.2, glove: 1.4 }[id] || 1, lift = id === 'snow' ? -3.4 : 3; this.arch = inst(A, clay({ wrap: 1, own: 1, vert: `{ float az = mod( instanceMatrix[3].z + uScroll, 96. ) - 86.; float ag = smoothstep( -17., -2., az ); transformed.xy *= mix( ${wide.toFixed(2)}, 2.15, ag ); transformed.y += ag * ${(lift / k).toFixed(2)}; }` }), [0, 1].map(i => [0, id === 'snow' ? -3.2 : -.4, 20 + i * 48, 0, k])); this.archM = [20, 68];
    if (T.fall || T.rain) this.fall(T); this.setDist(this.dist); return this;
  }
  fall(T) { const n = 90, g = T.fall ? new Kit().ball(.09, 0, 0, 0, 0xffffff, { seg: 6 }).geo({ ao: false }) : new Kit().cap(.025, .34, 0, 0, 0, 0xbfe8ff, { seg: 5, gl: .7 }).geo({ ao: false }), m = new THREE.InstancedMesh(g, clay({ own: 1, vert: `{ vec3 q = instanceMatrix[3].xyz; float k = fract( uTime * ${T.fall ? '.11' : '.5'} * ( .7 + .6 * fract( q.x * 7.1 ) ) + q.z * .13 ); transformed.y += 15. * ( 1. - k ) - q.y; transformed.x += ${T.fall ? 'sin( uTime * .8 + q.z ) * .9' : '0.'}; }` }), n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 34; m.setMatrixAt(i, M.makeTranslation(x + (abs(x) < 3.6 ? Math.sign(x) * 4 : 0), 0, 4 - Math.random() * 46)); } m.frustumCulled = false; this.o.add(m); this.dyn.push(m); }
  clear() { for (const m of this.dyn) { m.removeFromParent(); if (!m.geometry.keep) m.geometry.dispose(); m.dispose?.(); } this.dyn = []; this.road.material?.dispose?.(); this.land.material?.dispose?.(); }
  setDist(d) { this.dist = d; U.uScroll.value = d % LAP; }
  /** Is an arch standing close to the camera, or will it be after d more metres? */
  archNear(d = 0) { return this.archM?.some(m => { const z = ((m + this.dist + d) % LAP + LAP) % LAP - LAP + NEAR; return z > -20 && z < 9.6; }); }
  archShow(v) { if (this.arch) this.arch.visible = v; }
  update(dt, v) { this.setDist(this.dist + v * dt); }
}
