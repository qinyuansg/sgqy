/* Starlight Kitchen: the town outside the window. It starts dark and asleep; every finished dish lights one more
   building, and when all of them glow there are fireworks. The whole town is a handful of draw calls: one merged
   mesh of dark buildings, one of soft light sprites (windows, lamps, halos), the bay with its reflections, and the
   few things that turn (the big wheel, the windmill, the lighthouse beam). Nothing here uses real lights or shadows. */
import * as THREE from 'three';
import { canvasTexture } from './mats.js';
import { anim, E, TAU, clamp, lerp, rand, pick } from './anim.js';
import { FX } from './fx3d.js';
import { ENG } from './engine.js';
import * as KIT from './kitchen.js';

const TOTAL = 24;
const NB = 32;                          // light groups the shaders know about; 0..23 are the steps
const ID_NEVER = 24, ID_ALL = 26;       // decor that never lights up, and the garlands that come on when everything is lit
const WATER = -2.4, QUAY = -2.12;
const SILL = .52, WIN_TOP = 2.95, WALL_Z = -3.05;     // the window, in case kitchen.js does not say (ROOM.sill, .winTop, .wallZ)
const SHELF = 2.5;                                    // the shelves either side leave about this much of the window's half width in view
const DEG = Math.PI / 180;
/* The town is composed as it looks from one fixed "design" camera, C0. Every frame the whole town is then swung
   about the camera that is really in use, so that it sits in the piece of window that camera can see: its foot on
   the sill, or, when that piece is short, its skyline just under the top of the picture; and it is made smaller
   when the view is too narrow (a 4:3 tablet) or too low to hold it. So whatever the screen shape and whichever
   shot is on, the skyline fills the window instead of sinking behind the sill or running off the sides.
   top, bot and half are the town's extent in degrees as seen from C0; minV is how far it may shrink to fit the
   height before its foot is allowed to drop below the sill instead. */
const C0 = { y: 1.389, z: 3.233 };
const AIM = {
  wide: { top: 1.25, bot: -7.2, half: 22.3, minV: .86, min: .6, max: 1, bias: 0 },
  tall: { top: 4.6, bot: -7.2, half: 10.7, minV: .66, min: .5, max: 1.05, bias: 0 },
};
const PIVOT = { y: -1, z: -36 };        // the town is resized about this point, in the middle of the waterfront

/* ---------- small helpers ---------- */
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const azX = (az, z) => (C0.z - z) * Math.tan(az * DEG);            // where a bearing seen from the wide camera lands at depth z
function rng(seed) {                                               // the same town on every device
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const PAL = {
  cream: lin(0xffdfa8), peach: lin(0xffbd88), rose: lin(0xff97ac), mint: lin(0x8eeacb), sky: lin(0x8cc8ff), lilac: lin(0xbfa4ff),
  butter: lin(0xffdc70), coral: lin(0xff9078), stone: lin(0xecd8bc), white: lin(0xfff6e8),
  terra: lin(0xe2643c), plum: lin(0x9a4aa0), teal: lin(0x2fa8a8), slate: lin(0x5570c8), berry: lin(0xd4466e), moss: lin(0x4fa868),
  red: lin(0xf0444a), leaf: lin(0x3f9a5a), rock: lin(0x8088a8),
};
/* light colours (linear, about 1 at full strength; the builders multiply them above 1 so that they bloom) */
const WARM = [[1, .52, .14], [1, .42, .09], [1, .62, .24], [1, .34, .06]];
const COSY = [[1, .48, .12], [1, .6, .22], [1, .38, .1]];
const PINK = [1, .26, .46], TEALC = [.16, .9, .78], LILAC = [.5, .34, 1], WHITE = [1, .8, .52], BLACK = [0, 0, 0];
const FESTIVE = [PINK, [1, .78, .3], TEALC, LILAC, [1, .56, .24]];

/* how the sleeping town is shaded: a dark blue-violet body plus a little cool moonlight from the upper right;
   nearer layers are darker so the three depths separate even with every light off */
const MOON = [.5, .62, .6];
const NIGHT = [
  { b: [.0042, .0044, .0130], m: [.007, .011, .028] },
  { b: [.0085, .0090, .0270], m: [.011, .017, .042] },
  { b: [.0150, .0155, .0440], m: [.012, .018, .044] },
];
const WALL = 0, ROOF = 1, LAND = 2, EMIT = 3, TRIM = 4;
const FRONT = [0, 0, 1], UP = [0, 1, 0];

/* ---------- the light atlas: every glowing thing is a soft sprite cut from this ---------- */
/* red = soft halo, green = the pane itself, blue = detail inside the pane (glazing bars, curtains, clock hands) */
const PANE = 0, CROSS = 1, ARCH = 2, BOKEH = 3, GLOW = 4, CLOCK = 5, WIDE = 6, STAR = 7;
const CELL = [[40 / 128, 56 / 128], [40 / 128, 56 / 128], [40 / 128, 60 / 128], [56 / 128, 56 / 128], [1, 1], [88 / 128, 88 / 128], [84 / 128, 44 / 128], [1, 1]];
let atlasTex = null;
function atlas() {
  if (atlasTex) return atlasTex;
  atlasTex = canvasTexture(512, 256, g => {
    const rr = (w, h, r) => grow => {
      const x = -w / 2 - grow, y = -h / 2 - grow, W = w + grow * 2, H = h + grow * 2, q = Math.max(.01, Math.min(r + grow, W / 2, H / 2));
      g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + W, y, x + W, y + H, q); g.arcTo(x + W, y + H, x, y + H, q); g.arcTo(x, y + H, x, y, q); g.arcTo(x, y, x + W, y, q); g.closePath();
    };
    const arch = (w, h) => grow => { const W = w / 2 + grow, top = -h / 2 - grow, bot = h / 2 + grow; g.beginPath(); g.moveTo(-W, bot); g.lineTo(-W, top + W); g.arc(0, top + W, W, Math.PI, 0); g.lineTo(W, bot); g.closePath(); };
    const circ = r => grow => { g.beginPath(); g.arc(0, 0, Math.max(.1, r + grow), 0, TAU); };
    const lit = (h, a = 185) => { const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, `rgb(0,0,${a})`); gr.addColorStop(1, 'rgb(0,0,255)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); };
    const cell = (i, detail, shape, reach, peak, core = true) => {
      g.save(); g.beginPath(); g.rect((i & 3) * 128, (i >> 2) * 128, 128, 128); g.clip(); g.translate((i & 3) * 128 + 64, (i >> 2) * 128 + 64);
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#00f'; g.fillRect(-64, -64, 128, 128);
      if (detail) detail();
      g.globalCompositeOperation = 'lighter';
      const n = 18;
      if (shape) for (let k = 0; k < n; k++) { const t = k / (n - 1); g.fillStyle = `rgba(255,0,0,${peak * 2 * (1 - t) / n + .003})`; shape(t * reach); g.fill(); }
      if (shape && core) for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(0,255,0,.168)'; shape(2.4 - k * 1.1); g.fill(); }
      return () => g.restore();
    };
    const radial = (r, peak) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); for (let k = 0; k <= 10; k++) { const t = k / 10; gr.addColorStop(t, `rgba(255,0,0,${peak * (Math.exp(-4.2 * t * t) - Math.exp(-4.2)) / (1 - Math.exp(-4.2))})`); } g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); };
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    cell(PANE, () => lit(56), rr(40, 56, 5), 34, .6)();
    cell(CROSS, () => {
      lit(56); g.fillStyle = 'rgb(0,0,150)';                               // a hint of curtains
      g.beginPath(); g.moveTo(-22, -30); g.lineTo(-6, -30); g.quadraticCurveTo(-10, -8, -22, 8); g.fill();
      g.beginPath(); g.moveTo(22, -30); g.lineTo(6, -30); g.quadraticCurveTo(10, -8, 22, 8); g.fill();
      g.fillStyle = 'rgb(0,0,36)'; g.fillRect(-2, -30, 4, 60); g.fillRect(-22, -4, 44, 4);
    }, rr(40, 56, 4), 34, .6)();
    cell(ARCH, () => { lit(60); g.fillStyle = 'rgb(0,0,36)'; g.fillRect(-2, -32, 4, 64); g.fillRect(-22, -10, 44, 4); }, arch(40, 60), 32, .6)();
    cell(BOKEH, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 29); gr.addColorStop(0, 'rgb(0,0,150)'); gr.addColorStop(.75, 'rgb(0,0,200)'); gr.addColorStop(1, 'rgb(0,0,255)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); }, circ(27), 34, .5)();
    { const done = cell(GLOW, null, null); radial(63, 1); done(); }
    cell(CLOCK, () => {
      g.strokeStyle = 'rgb(0,0,120)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.stroke();
      g.strokeStyle = 'rgb(0,0,60)'; g.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(Math.sin(a) * 31, -Math.cos(a) * 31); g.lineTo(Math.sin(a) * 36, -Math.cos(a) * 36); g.stroke(); }
      g.strokeStyle = 'rgb(0,0,20)'; g.lineCap = 'round';
      g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(-17, -11); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(25, -16); g.stroke();
      g.fillStyle = 'rgb(0,0,20)'; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill();
    }, circ(43), 19, .55)();
    cell(WIDE, () => { lit(44, 200); g.fillStyle = 'rgb(0,0,40)'; g.fillRect(-15, -24, 3.5, 48); g.fillRect(11.5, -24, 3.5, 48); g.fillRect(-44, -11, 88, 3.5); }, rr(84, 44, 4), 21, .6)();
    { const done = cell(STAR, null, null);
      radial(40, .85);
      for (const rot of [0, Math.PI / 2]) { g.save(); g.rotate(rot); g.scale(1, .06); radial(63, .9); g.restore(); }
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(0,255,0,.168)'; g.beginPath(); g.arc(0, 0, 9 - k * 1.2, 0, TAU); g.fill(); }
      done(); }
  }, { srgb: false, aniso: 2 });
  return atlasTex;
}

/* ---------- shaders ---------- */
const FOG_GLSL = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
float fogAmt( float d ) {
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      return 1.0 - exp( - fogDensity * fogDensity * d * d );
    #else
      return smoothstep( fogNear, fogFar, d );
    #endif
  #else
    return 0.0;
  #endif
}
vec3 fogMix( vec3 c, float f ) {
  #ifdef USE_FOG
    return mix( c, fogColor, f );
  #else
    return c;
  #endif
}`;
const OUT_GLSL = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const W_GLSL = WATER.toFixed(3);

/* dark buildings: a night colour, plus a warm colour that is added as the building's light group comes on */
const SOLID_VS = /* glsl */`
attribute vec3 aNight; attribute vec3 aGlow; attribute float aId;
uniform float uOn[${NB}]; uniform float uPulse[${NB}]; uniform vec3 uFlash;
varying vec3 vCol;
${FOG_GLSL}
void main() {
  int id = int( aId + 0.5 );
  float on = uOn[ id ];
  float k = on * on * ( 3.0 - 2.0 * on );
  vec3 c = aNight * ( 1.0 + uFlash * 7.0 ) + aGlow * ( k + uPulse[ id ] * 0.9 );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  vCol = fogMix( c, fogAmt( - mv.z ) );
}`;
const SOLID_FS = /* glsl */`
varying vec3 vCol;
void main() {
  gl_FragColor = vec4( vCol, 1.0 );
  ${OUT_GLSL}
}`;

/* light sprites. aData = group, order (0 first .. 1 last to come on), seed, mode; aParm = halo, glass, twinkle, pulse.
   modes: 0 comes on with a little shimmer and stays, 1 soft glow that follows the group, 2 beacon that breathes,
          3 running lights, 4 lighthouse lamp, 5 a pane that stays dark.
   Nothing here switches hard between off and on: seen through the kitchen window all game long, that reads as blinking. */
const LIGHT_VS = /* glsl */`
attribute vec3 aColor; attribute vec4 aData; attribute vec4 aParm;
uniform float uOn[${NB}]; uniform float uPulse[${NB}]; uniform float uTime; uniform float uBeam; uniform vec3 uGlass;
varying vec2 vUv; varying vec3 vLit; varying vec4 vGlass; varying float vHalo;
${FOG_GLSL}
void main() {
  vUv = uv;
  int id = int( aData.x + 0.5 );
  float on = uOn[ id ], pulse = uPulse[ id ];
  float seed = aData.z, mode = aData.w;
  float w = clamp( ( on - aData.y * 0.7 ) / 0.3, 0.0, 1.0 );
  float lit = 0.0, boost = 1.0 + pulse * aParm.w;
  if ( mode < 0.5 ) {
    lit = w * mix( 0.75 + 0.25 * sin( w * 14.0 + seed * 40.0 ), 1.0, w );
  } else if ( mode < 1.5 ) {
    lit = on * on; boost = 1.0;
    lit += pulse * aParm.w;
  } else if ( mode < 2.5 ) {
    lit = w * ( 0.72 + 0.28 * sin( 6.2832 * ( uTime * 0.4 + seed ) ) );
  } else if ( mode < 3.5 ) {
    float s = 0.5 + 0.5 * sin( uTime * 3.2 - seed * 6.2832 );
    lit = w * ( 0.4 + 0.6 * s * s );
  } else if ( mode < 4.5 ) {
    float c = cos( uBeam - seed * 6.2832 );
    lit = w * ( 0.45 + 1.5 * pow( abs( c ), 60.0 ) );
  }
  float tw = 1.0 + aParm.z * sin( uTime * ( 1.1 + seed * 2.7 ) + seed * 61.0 );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  float fog = fogAmt( - mv.z );
  vLit = aColor * ( lit * tw * boost * ( 1.0 - fog * 0.7 ) );
  vHalo = aParm.x;
  float g = aParm.y * ( 1.0 - min( 1.0, lit ) );
  vGlass = vec4( fogMix( uGlass * ( 0.7 + 0.7 * fract( seed * 13.7 ) ), fog ), 1.0 ) * g;
}`;
const LIGHT_FS = /* glsl */`
uniform sampler2D uAtlas;
varying vec2 vUv; varying vec3 vLit; varying vec4 vGlass; varying float vHalo;
void main() {
  vec3 t = texture2D( uAtlas, vUv ).rgb;
  vec3 c = vLit * ( t.g * t.b + t.r * vHalo ) + vGlass.rgb * ( t.g * ( 0.55 + 0.45 * t.b ) );
  float a = t.g * vGlass.a;
  if ( max( max( c.r, c.g ), max( c.b, a ) ) < 0.0015 ) discard;
  gl_FragColor = vec4( c, a );
  ${OUT_GLSL}
}`;

/* the bay: dark near the viewer, picking up the horizon's glow far away, with slow ripples and a moon path */
const WATER_VS = /* glsl */`
varying vec3 vPos; varying float vDepth;
void main() {
  vPos = position;
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vDepth = - mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const WATER_FS = /* glsl */`
uniform vec3 uCam; uniform float uTime; uniform float uTown; uniform vec3 uFlash; uniform float uMoonTan;
varying vec3 vPos; varying float vDepth;
${FOG_GLSL}
void main() {
  vec2 d = vPos.xz - uCam.xz;
  float dist = length( d );
  float h = max( 0.4, uCam.y - ( ${W_GLSL} ) );
  float far = 1.0 - smoothstep( 0.0, 0.2, h / max( dist, 1.0 ) );
  float calm = smoothstep( 58.0, 16.0, dist );
  float r1 = sin( vPos.z * 2.6 + sin( vPos.x * 0.55 + uTime * 0.45 ) * 1.4 + sin( vPos.x * 7.0 + vPos.z * 1.3 ) * 1.6 + uTime * 0.9 );
  float r2 = sin( vPos.z * 6.1 - vPos.x * 1.1 - uTime * 1.6 ) * calm;
  float rip = r1 * 0.65 + r2 * 0.35;
  vec3 deep = vec3( 0.0055, 0.009, 0.028 );
  vec3 sheen = mix( vec3( 0.052, 0.034, 0.105 ), vec3( 0.115, 0.058, 0.095 ), uTown );
  vec3 c = mix( deep, sheen, far * far * ( 0.8 + 0.2 * rip ) );
  c += vec3( 0.016, 0.02, 0.04 ) * smoothstep( 0.55, 1.0, rip ) * ( 0.25 + 0.75 * far );
  float az = d.x / max( 1.0, - d.y );
  float moon = exp( - pow( ( az - uMoonTan ) / 0.05, 2.0 ) ) * smoothstep( 0.1, 0.9, rip ) * far;
  c += vec3( 0.09, 0.11, 0.17 ) * moon;
  c += uFlash * ( 0.3 * far );
  gl_FragColor = vec4( fogMix( c, fogAmt( vDepth ) ), 1.0 );
  ${OUT_GLSL}
}`;

/* reflections: one streak per waterfront building, laid on the water between the building and the viewer */
const STREAK_VS = /* glsl */`
attribute vec4 aBase; attribute vec2 aQ; attribute vec3 aColor; attribute vec2 aMisc;
uniform vec3 uCam; uniform float uOn[${NB}]; uniform float uPulse[${NB}];
varying vec3 vC; varying vec2 vQ; varying vec3 vW;
${FOG_GLSL}
void main() {
  int id = int( aMisc.x + 0.5 );
  float on = uOn[ id ];
  float h = max( 0.5, uCam.y - ( ${W_GLSL} ) );
  float t = h / ( h + aBase.w * 1.8 * aQ.y );
  vec2 dir = aBase.xy - uCam.xz;
  vec2 p = uCam.xz + dir * t;
  p += normalize( vec2( - dir.y, dir.x ) ) * ( aQ.x * aBase.z * t );
  vec4 mv = modelViewMatrix * vec4( p.x, ${W_GLSL} + 0.02, p.y, 1.0 );
  gl_Position = projectionMatrix * mv;
  vC = aColor * ( ( on * on + uPulse[ id ] * 0.7 ) * ( 1.0 - fogAmt( - mv.z ) * 0.7 ) );
  vQ = aQ; vW = vec3( p, aMisc.y );
}`;
const STREAK_FS = /* glsl */`
uniform float uTime;
varying vec3 vC; varying vec2 vQ; varying vec3 vW;
void main() {
  float u = vQ.x, sd = vW.z;
  float soft = 1.0 - u * u; soft *= soft;
  float cols = exp( - pow( ( u + 0.5 - 0.25 * sd ) / 0.17, 2.0 ) ) + exp( - pow( ( u - 0.08 + 0.2 * sd ) / 0.2, 2.0 ) ) + 0.8 * exp( - pow( ( u - 0.62 + 0.15 * sd ) / 0.15, 2.0 ) );
  float along = pow( 1.0 - vQ.y, 1.3 ) * smoothstep( 0.0, 0.03, vQ.y );
  float ph = 2.6 * sin( vW.x * 5.3 + 1.9 * sin( vW.x * 2.1 + sd * 30.0 ) + uTime * 0.6 );          // two trains of ripples that cross
  float w1 = sin( vW.y * 7.9 + ph + uTime * 2.1 );
  float w2 = sin( vW.y * 3.7 - ph * 0.7 + vW.x * 2.3 - uTime * 1.4 );
  float rip = smoothstep( -0.5, 0.8, w1 * 0.6 + w2 * 0.55 );
  gl_FragColor = vec4( vC * ( ( cols * 0.85 + soft * 0.3 ) * along * ( 0.5 + 0.5 * rip ) ), 0.0 );
  ${OUT_GLSL}
}`;

/* afterglow along the horizon, behind the hills; it warms a little as the town lights up. Higher up it fades into
   the kitchen's own sky backdrop (a gradient plane at z = -62 whose bottom edge is at y = -9); where the town has been
   swung down so far that the backdrop's bottom edge would show, this carries the backdrop's colour on downward. */
const BAND_VS = /* glsl */`
varying vec2 vUv; varying vec3 vWorld;
void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BAND_FS = /* glsl */`
uniform float uTown; uniform vec3 uFlash;
varying vec2 vUv; varying vec3 vWorld;
void main() {
  float y = vUv.y;
  float a = 1.0 - smoothstep( 0.3, 1.0, y );
  float yHit = cameraPosition.y + ( vWorld.y - cameraPosition.y ) * ( cameraPosition.z + 62.0 ) / max( 1.0, cameraPosition.z - vWorld.z );
  float under = 1.0 - smoothstep( -8.6, -5.0, yHit );
  vec3 sky = pow( mix( vec3( 0.541, 0.290, 0.502 ), vec3( 0.027, 0.043, 0.141 ), clamp( ( yHit + 9.0 ) / 46.0, 0.0, 1.0 ) ), vec3( 2.2 ) );
  vec3 glow = mix( vec3( 0.20, 0.07, 0.21 ), vec3( 0.40, 0.15, 0.16 ), uTown * 0.6 );
  vec3 c = mix( glow, sky, smoothstep( 0.05, 0.6, y ) ) + uFlash * ( 0.35 * ( 1.0 - y ) );
  gl_FragColor = vec4( c, max( a * a, under ) );
  ${OUT_GLSL}
}`;

/* the lighthouse beam: two soft wedges that turn about the lamp and always face the viewer */
const BEAM_VS = /* glsl */`
attribute vec3 aB;
uniform vec3 uLamp; uniform float uBeam; uniform float uOn[${NB}]; uniform float uBeamId;
varying vec2 vB; varying float vI;
${FOG_GLSL}
void main() {
  float a = uBeam + ( aB.z > 0.0 ? 0.0 : 3.14159265 );
  vec3 lv = ( modelViewMatrix * vec4( uLamp, 1.0 ) ).xyz;
  vec3 ax = ( modelViewMatrix * vec4( sin( a ), -0.02, cos( a ), 0.0 ) ).xyz;
  float sc = length( ax );
  ax /= sc;
  vec3 eye = normalize( - lv );
  vec3 sd = cross( ax, eye );
  float sl = length( sd );
  sd /= max( sl, 0.001 );
  vec3 p = lv + ax * ( aB.x * 15.0 * sc ) + sd * ( aB.y * ( 0.1 + aB.x * 2.4 ) * sc );
  gl_Position = projectionMatrix * vec4( p, 1.0 );
  vB = aB.xy;
  float on = uOn[ int( uBeamId + 0.5 ) ];
  vI = on * on * ( 0.3 + 0.7 * sl ) * ( 1.0 - fogAmt( - lv.z ) * 0.6 );
}`;
const BEAM_FS = /* glsl */`
varying vec2 vB; varying float vI;
void main() {
  float across = 1.0 - abs( vB.y ); across = across * across * ( 3.0 - 2.0 * across );
  float along = pow( 1.0 - vB.x, 1.6 ) * smoothstep( 0.0, 0.015, vB.x );
  gl_FragColor = vec4( vec3( 1.0, 0.8, 0.5 ) * ( across * along * vI * 0.5 ), 0.0 );
  ${OUT_GLSL}
}`;

const ADD = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
function shader(vs, fs, uniforms, opts = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, ...opts });
}

/* ---------- mesh builders ---------- */
function Solid() {
  const P = [], N = [], G = [], D = [], I = [];
  let n = 0;
  return {
    get tris() { return I.length / 3; },
    v(x, y, z, nr, ng, nb, gr, gg, gb, id) { P.push(x, y, z); N.push(nr, ng, nb); G.push(gr, gg, gb); D.push(id); return n++; },
    tri(a, b, c) { I.push(a, b, c); },
    quad(a, b, c, d) { I.push(a, b, c, a, c, d); },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('aNight', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('aGlow', new THREE.Float32BufferAttribute(G, 3));
      g.setAttribute('aId', new THREE.Float32BufferAttribute(D, 1));
      g.setIndex(I);
      return g;
    },
  };
}
function Lights() {
  const P = [], UV = [], C = [], D = [], Q = [], I = [];
  let n = 0;
  return {
    get count() { return n / 4; },
    /* w, h are the size of the pane itself; the sprite is bigger so that its halo fits */
    add(cell, x, y, z, w, h, col, id, order, mode, halo, glass, tw, pulse, seed) {
      const c = CELL[cell], hw = w / c[0] / 2, hh = h / c[1] / 2, pu = .6 / 512, pv2 = .6 / 256;
      const u0 = (cell & 3) / 4 + pu, u1 = ((cell & 3) + 1) / 4 - pu, v1 = 1 - (cell >> 2) / 2 - pv2, v0 = 1 - ((cell >> 2) + 1) / 2 + pv2;
      P.push(x - hw, y - hh, z, x + hw, y - hh, z, x + hw, y + hh, z, x - hw, y + hh, z);
      UV.push(u0, v0, u1, v0, u1, v1, u0, v1);
      for (let k = 0; k < 4; k++) { C.push(col[0], col[1], col[2]); D.push(id, order, seed, mode); Q.push(halo, glass, tw, pulse); }
      I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('aData', new THREE.Float32BufferAttribute(D, 4));
      g.setAttribute('aParm', new THREE.Float32BufferAttribute(Q, 4));
      g.setIndex(I);
      return g;
    },
  };
}

/* ---------- the shape kit: everything is drawn through a context K (which mesh, which light group, which layer) ---------- */
function pv(K, x, y, z, n, kind, col) {
  const hf = clamp((y - K.y0) / ((K.y1 - K.y0) || 1));
  const N = NIGHT[K.layer];
  const mo = Math.max(0, n[0] * MOON[0] + n[1] * MOON[1] + n[2] * MOON[2]);
  const a = (kind === ROOF ? 1.3 : kind === TRIM ? 2.1 : kind === LAND ? .85 : 1) * (.7 + .5 * hf), m = mo * (kind === WALL ? .8 : 1.2);
  let gr, gg, gb;
  if (kind === EMIT) { gr = col[0]; gg = col[1]; gb = col[2]; } else {
    const s = K.glow * (kind === ROOF ? .055 : kind === LAND ? .025 : kind === TRIM ? .1 : (.02 + .13 * (1 - hf) * (1 - hf)) * (.5 + .5 * Math.max(0, n[2])));
    gr = col[0] * s; gg = col[1] * s * .84; gb = col[2] * s * .62;
  }
  const b = K.bb;
  if (b) { if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (y < b[2]) b[2] = y; if (y > b[3]) b[3] = y; if (z > b[4]) b[4] = z; }
  return K.S.v(x, y, z, N.b[0] * a + N.m[0] * m, N.b[1] * a + N.m[1] * m, N.b[2] * a + N.m[2] * m, gr, gg, gb, K.id);
}
const q4 = (K, a, b, c, d, n, kind, col) => K.S.quad(pv(K, a[0], a[1], a[2], n, kind, col), pv(K, b[0], b[1], b[2], n, kind, col), pv(K, c[0], c[1], c[2], n, kind, col), pv(K, d[0], d[1], d[2], n, kind, col));
const t3 = (K, a, b, c, n, kind, col) => K.S.tri(pv(K, a[0], a[1], a[2], n, kind, col), pv(K, b[0], b[1], b[2], n, kind, col), pv(K, c[0], c[1], c[2], n, kind, col));
/* a box without a back or a bottom; the side the viewer cannot see is left out */
function box(K, x0, x1, y0, y1, z0, z1, col, top = col, topKind = ROOF, kind = WALL) {
  q4(K, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], FRONT, kind, col);
  if (x1 < 1.2) q4(K, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], kind, col);
  if (x0 > -1.2) q4(K, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], kind, col);
  if (top) q4(K, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], UP, topKind, top);
}
/* a round thing spun from a profile [[radius, y], ...]; only the half facing the viewer is built */
function tube(K, cx, cz, prof, seg, col, kind = WALL, arc = 1.85) {
  const th0 = Math.atan2(-cx, C0.z - cz), many = Array.isArray(col[0]);
  for (let j = 0; j < prof.length - 1; j++) {
    const r0 = prof[j][0], y0 = prof[j][1], r1 = prof[j + 1][0], y1 = prof[j + 1][1];
    const dr = r1 - r0, dy = y1 - y0, len = Math.hypot(dr, dy) || 1, nr = dy / len, ny = -dr / len;
    const c = many ? col[j % col.length] : col, kd = Array.isArray(kind) ? kind[j % kind.length] : kind;
    let pa = -1, pb = -1;
    for (let i = 0; i <= seg; i++) {
      const th = th0 + (i / seg - .5) * 2 * arc, s = Math.sin(th), co = Math.cos(th), n = [nr * s, ny, nr * co];
      const a = pv(K, cx + r0 * s, y0, cz + r0 * co, n, kd, c), b = pv(K, cx + r1 * s, y1, cz + r1 * co, n, kd, c);
      if (i) K.S.quad(pa, a, b, pb);
      pa = a; pb = b;
    }
  }
}
function pyramid(K, x, y, z, half, h, col, kind = ROOF) {
  const a = [x - half, y, z + half], b = [x + half, y, z + half], c = [x + half, y, z - half], d = [x - half, y, z - half], t = [x, y + h, z];
  t3(K, a, b, t, norm3(0, half, h), kind, col);
  if (x < 1.2) t3(K, b, c, t, norm3(h, half, 0), kind, col);
  if (x > -1.2) t3(K, d, a, t, norm3(-h, half, 0), kind, col);
}
/* flat things that face the viewer: a board from a to b, a disc, a ring */
function bar(K, ax, ay, bx, by, z, w, kind, col) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, px = -dy / l * w / 2, py = dx / l * w / 2;
  q4(K, [ax - px, ay - py, z], [bx - px, by - py, z], [bx + px, by + py, z], [ax + px, ay + py, z], FRONT, kind, col);
}
function disc(K, x, y, z, r, seg, kind, col) {
  const c = pv(K, x, y, z, FRONT, kind, col);
  let p = -1;
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, v = pv(K, x + Math.cos(a) * r, y + Math.sin(a) * r, z, FRONT, kind, col); if (i) K.S.tri(c, p, v); p = v; }
}
function ring(K, x, y, z, r, w, seg, kind, col) {
  let pa = -1, pb = -1;
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a);
    const va = pv(K, x + c * (r - w / 2), y + s * (r - w / 2), z, FRONT, kind, col), vb = pv(K, x + c * (r + w / 2), y + s * (r + w / 2), z, FRONT, kind, col);
    if (i) K.S.quad(pa, va, vb, pb);
    pa = va; pb = vb;
  }
}

/* ---------- lights ---------- */
function tintOf(R, pal) {
  const r = R(), c = r < .07 ? PINK : r < .12 ? TEALC : pal[(R() * pal.length) | 0], k = .95 + R() * .75;
  return [c[0] * k, c[1] * k, c[2] * k];
}
function win(K, cell, x, y, z, w, h, o = {}) {
  const R = K.R, on = o.lit ?? (R() < (o.p ?? .82));
  const col = on ? mul(o.col || tintOf(R, o.pal || K.pal), K.gain) : BLACK;
  const order = o.order ?? (clamp((y - K.y0) / ((K.y1 - K.y0) || 1)) * .85 + R() * .15);
  K.L.add(cell, x, y, z + K.eps, w, h, col, K.id, order, on ? (o.mode ?? 0) : 5, o.halo ?? K.halo, o.glass ?? K.glass, o.tw ?? .05, o.pulse ?? .5, o.seed ?? R());
  if (on) { K.acc[0] += col[0]; K.acc[1] += col[1]; K.acc[2] += col[2]; K.acc[3]++; }
}
function lamp(K, x, y, z, r, col, o = {}) {
  K.L.add(o.cell ?? BOKEH, x, y, z + K.eps, r * 2, r * 2, col, o.id ?? K.id, o.order ?? .04, o.mode ?? 0, o.halo ?? .55, 0, o.tw ?? .1, o.pulse ?? .5, o.seed ?? K.R());
}
function glow(K, x, y, z, w, h, col, pulse = .45) {
  K.L.add(GLOW, x, y, z + K.eps, w, h, col, K.id, 0, 1, 1, 0, 0, pulse, K.R());
}

/* ---------- buildings ---------- */
/* a storybook house. type: 'side' (ridge runs left to right), 'front' (gable faces the viewer), 'hip', 'flat', 'mans' */
function house(K, x, z, o) {
  const R = K.R, w = o.w, d = o.d ?? 1.7, h = o.h, type = o.type || 'side', rh = o.rh ?? (type === 'flat' ? .14 : w * .4);
  const lift = o.lift || 0, y = (o.y ?? (K.layer === 1 && z > -36 ? QUAY : K.ground(x, z))) + lift;
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, yt = y + h, ov = o.ov ?? .09;
  const wall = o.wall, roof = o.roof;
  K.y0 = y; K.y1 = yt + rh * (type === 'side' ? 1 : .7); K.pal = o.pal || WARM;
  box(K, x0, x1, y - .9 - lift, yt, z0, z1, wall, null);
  if (type === 'side') {
    const zm = (z0 + z1) / 2, n = norm3(0, z1 + ov - zm, rh);
    q4(K, [x0 - ov, yt - .05, z1 + ov], [x1 + ov, yt - .05, z1 + ov], [x1 + ov, yt + rh, zm], [x0 - ov, yt + rh, zm], n, ROOF, roof);
    if (x1 < 1.2) t3(K, [x1, yt, z1], [x1, yt, z0], [x1, yt + rh, zm], [1, 0, 0], WALL, wall);
    if (x0 > -1.2) t3(K, [x0, yt, z0], [x0, yt, z1], [x0, yt + rh, zm], [-1, 0, 0], WALL, wall);
    for (let i = 0; i < (o.dormers || 0); i++) {                       // dormer windows sitting on the roof
      const dx = x0 + (i + .5) * w / o.dormers, dw = Math.min(.6, w / o.dormers * .52), dz = z1 - d * .12, dy = yt + rh * .14, dh = Math.min(.5, rh * .7);
      box(K, dx - dw / 2, dx + dw / 2, dy, dy + dh, dz - .5, dz, wall, null);
      t3(K, [dx - dw / 2 - .04, dy + dh, dz + .03], [dx + dw / 2 + .04, dy + dh, dz + .03], [dx, dy + dh + dw * .5, dz + .03], FRONT, ROOF, roof);
      win(K, CROSS, dx, dy + dh * .52, dz, dw * .6, dh * .68, { order: .75 + R() * .2, lit: o.fairy ? true : undefined });
    }
    if (o.fairy) { const n = Math.round(w / .3); for (let i = 0; i <= n; i++) lamp(K, x0 + i / n * w, yt + rh + .05, zm, .042, mul(FESTIVE[(i + o.fairy) % 5], 1.5), { order: .8 + .15 * i / n, halo: .6, tw: .15 }); }
  } else if (type === 'front') {
    const sl = rh / (w / 2);
    t3(K, [x0, yt, z1], [x1, yt, z1], [x, yt + rh, z1], FRONT, WALL, wall);
    if (x0 > -1.2) q4(K, [x0 - ov, yt - ov * sl, z1 + ov], [x, yt + rh, z1 + ov], [x, yt + rh, z0], [x0 - ov, yt - ov * sl, z0], norm3(-rh, w / 2, 0), ROOF, roof);
    if (x1 < 1.2) q4(K, [x1 + ov, yt - ov * sl, z1 + ov], [x1 + ov, yt - ov * sl, z0], [x, yt + rh, z0], [x, yt + rh, z1 + ov], norm3(rh, w / 2, 0), ROOF, roof);
    bar(K, x0 - ov, yt - ov * sl, x, yt + rh + .02, z1 + ov, .1, ROOF, roof);      // the roof's edge, seen end on
    bar(K, x1 + ov, yt - ov * sl, x, yt + rh + .02, z1 + ov, .1, ROOF, roof);
    if (o.attic !== false) win(K, o.atticCell ?? BOKEH, x, yt + rh * .36, z1, Math.min(.3, w * .17), Math.min(.3, w * .17), { order: .95 });
  } else if (type === 'hip') {
    const half = w / 2 + ov;
    t3(K, [x0 - ov, yt, z1 + ov], [x1 + ov, yt, z1 + ov], [x, yt + rh, z], norm3(0, d / 2, rh), ROOF, roof);
    if (x1 < 1.2) t3(K, [x1 + ov, yt, z1 + ov], [x1 + ov, yt, z0], [x, yt + rh, z], norm3(rh, half, 0), ROOF, roof);
    if (x0 > -1.2) t3(K, [x0 - ov, yt, z0], [x0 - ov, yt, z1 + ov], [x, yt + rh, z], norm3(-rh, half, 0), ROOF, roof);
  } else if (type === 'mans') {                                        // steep slate front with a flat top
    const zi = z1 - .28;
    q4(K, [x0 - ov, yt, z1 + ov], [x1 + ov, yt, z1 + ov], [x1, yt + rh, zi], [x0, yt + rh, zi], norm3(0, .5, .86), ROOF, roof);
    q4(K, [x0, yt + rh, zi], [x1, yt + rh, zi], [x1, yt + rh, z0], [x0, yt + rh, z0], UP, ROOF, roof);
    if (x1 < 1.2) q4(K, [x1, yt, z1], [x1, yt, z0], [x1, yt + rh, z0], [x1, yt + rh, zi], [1, 0, 0], ROOF, roof);
    if (x0 > -1.2) q4(K, [x0, yt, z0], [x0, yt, z1], [x0, yt + rh, zi], [x0, yt + rh, z0], [-1, 0, 0], ROOF, roof);
    const nd = o.dormers || 0;
    for (let i = 0; i < nd; i++) { const dx = x0 + (i + .5) * w / nd; win(K, ARCH, dx, yt + rh * .5, z1 - .1, Math.min(.26, w / nd * .4), rh * .56, { order: .8 + R() * .15 }); }
  } else {                                                             // flat roof with a low wall round it
    box(K, x0 - .05, x1 + .05, yt, yt + rh, z0, z1 + .05, wall, roof);
  }
  if (o.chimney != null) { const cx = x + (o.chimney - .5) * w, cz = (z0 + z1) / 2 + (type === 'side' ? 0 : -.2), cy = yt + (type === 'flat' ? rh : rh * (type === 'side' ? .55 : .35)); box(K, cx - .12, cx + .12, cy, yt + rh + .28, cz - .12, cz + .12, wall, roof); }
  /* windows and the door */
  const cols = o.cols, rows = o.rows, fh = h / rows, ww = o.ww ?? Math.min(.42, w / cols * .46), wh = o.wh ?? Math.min(fh * .56, ww * 1.45);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const wx = x0 + (i + .5) * w / cols;
    if (j === 0 && i === o.door) { win(K, ARCH, wx, y + fh * .4, z1, ww * .95, fh * .74, { col: mul(pick2(R, COSY), 1.7), lit: true, order: R() * .1 }); continue; }
    if (j === 0 && o.shop) { if (i === 0) win(K, WIDE, x + (o.door != null ? w / cols / 2 : 0), y + fh * .46, z1, w * (o.door != null ? .5 : .72), fh * .56, { lit: true, order: .05 }); continue; }
    win(K, o.cell ?? (K.layer === 2 ? PANE : CROSS), wx, y + (j + .54) * fh, z1, ww, wh, o.winOpts);
  }
  return { x0, x1, y, yt, z1, top: yt + rh };
}
const pick2 = (R, arr) => arr[(R() * arr.length) | 0];

function clockTower(K, x, z, o = {}) {
  const lift = o.lift || 0, y = (z > -36 ? QUAY : K.ground(x, z)) + lift, s = .43, z1 = z + s;
  K.y0 = y; K.y1 = y + 4.5; K.pal = COSY;
  box(K, x - s, x + s, y - .9 - lift, y + 2.7, z - s, z1, PAL.cream, null);
  box(K, x - s - .12, x + s + .12, y + 2.7, y + 2.82, z - s - .12, z1 + .12, PAL.stone, PAL.stone, TRIM, TRIM);
  box(K, x - s - .04, x + s + .04, y + 2.82, y + 3.72, z - s - .04, z1 + .04, PAL.cream, null);
  pyramid(K, x, y + 3.72, z, s + .14, 1.0, PAL.teal);
  bar(K, x, y + 4.66, x, y + 4.98, z, .045, TRIM, PAL.butter);
  for (const [i, wy] of [.95, 1.55, 2.15].entries()) win(K, PANE, x, y + wy, z1, .17, .32, { order: .15 + i * .12, lit: true });
  win(K, ARCH, x, y + .34, z1, .3, .56, { lit: true, order: .02, col: mul(COSY[1], 1.8) });
  K.L.add(CLOCK, x, y + 3.27, z1 + .04 + K.eps, .78, .78, [1.25, .98, .58], K.id, .8, 0, .5, 2.3, .03, 1, K.R());
  K.acc[0] += 4; K.acc[1] += 3.2; K.acc[2] += 1.8; K.acc[3] += 2;
}

function lighthouse(K, x, z) {
  const s = 1.3, yb = WATER + .42, H = 2.6 * s;
  K.y0 = WATER; K.y1 = yb + H + .9 * s; K.pal = COSY;
  tube(K, x, z, [[1.55, WATER - .15], [1.2, WATER + .24], [.72, WATER + .4], [0, WATER + .46]], 8, PAL.rock, LAND, 2.6);
  const bands = 5, prof = [], cols = [], kinds = [];
  for (let i = 0; i <= bands; i++) prof.push([lerp(.42, .27, i / bands) * s, yb + i / bands * H]);
  for (let i = 0; i < bands; i++) { cols.push(i % 2 ? PAL.white : PAL.red); kinds.push(i % 2 ? TRIM : WALL); }
  K.glow = 1.5; tube(K, x, z, prof, 8, cols, kinds); K.glow = 1;
  const yg = yb + H;
  tube(K, x, z, [[.27 * s, yg], [.43 * s, yg + .03 * s], [.43 * s, yg + .12 * s], [.2 * s, yg + .12 * s]], 8, PAL.stone, TRIM);
  tube(K, x, z, [[.2 * s, yg + .12 * s], [.2 * s, yg + .5 * s]], 8, [1.5, 1.2, .62], EMIT);
  tube(K, x, z, [[.31 * s, yg + .5 * s], [0, yg + .86 * s]], 8, PAL.red, ROOF);
  const th = Math.atan2(-x, C0.z - z), fx = x + Math.sin(th) * .46 * s, fz = z + Math.cos(th) * .46 * s;
  win(K, PANE, fx, yb + 1.0 * s, fz, .15 * s, .28 * s, { lit: true, order: .2 }); win(K, PANE, fx, yb + 1.85 * s, fz, .14 * s, .25 * s, { lit: true, order: .4 });
  win(K, ARCH, fx, yb + .3 * s, fz, .26 * s, .46 * s, { lit: true, order: .03 });
  /* the lamp flares when the beam swings past the viewer */
  K.L.add(STAR, fx, yg + .31 * s, fz + .05, 2.1, 2.1, [1.5, 1.25, .8], K.id, .7, 4, 1, 0, .04, .4, (th / TAU + 1) % 1);
  K.acc[0] += 5; K.acc[1] += 4; K.acc[2] += 2.2; K.acc[3] += 3;
  K.V.beam = { x, y: yg + .31 * s, z, id: K.id };
}

function windmill(K, x, z) {
  const y = K.ground(x, z) - .05, th = Math.atan2(-x, C0.z - z);
  K.y0 = y; K.y1 = y + 2.3; K.pal = COSY;
  tube(K, x, z, [[.56, y - .3], [.33, y + 1.72]], 6, PAL.cream);
  tube(K, x, z, [[.38, y + 1.72], [.33, y + 1.95], [0, y + 2.24]], 6, PAL.berry, ROOF);
  const fx = x + Math.sin(th) * .5, fz = z + Math.cos(th) * .5;
  win(K, ARCH, fx, y + .3, fz, .26, .46, { lit: true, order: .05 }); win(K, PANE, fx, y + 1.05, fz, .17, .26, { lit: true, order: .4 });
  const sp = spinner(K, x + Math.sin(th) * .46, y + 1.84, z + Math.cos(th) * .46, .5, 1.3);
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + .35, c = Math.cos(a), s = Math.sin(a), r = 1.28, px = -s * .3, py = c * .3;
    bar(sp, 0, 0, c * r, s * r, 0, .05, TRIM, PAL.cream);
    q4(sp, [c * .3, s * .3, -.01], [c * r, s * r, -.01], [c * r + px, s * r + py, -.01], [c * .3 + px, s * .3 + py, -.01], FRONT, WALL, PAL.peach);
    lamp(sp, c * r, s * r, 0, .05, mul(WHITE, 1.7), { order: .5 + k * .1, tw: .2 });
  }
  disc(sp, 0, 0, .01, .1, 8, TRIM, PAL.butter);
  lamp(sp, 0, 0, .02, .07, mul(COSY[0], 2), { order: .45 });
  K.acc[0] += 3; K.acc[1] += 2.3; K.acc[2] += 1; K.acc[3] += 2;
}

function observatory(K, x, z) {
  const y = K.ground(x, z) - .1, r = 1.08, th = Math.atan2(-x, C0.z - z);
  K.y0 = y; K.y1 = y + 2; K.pal = [TEALC, WHITE, [.5, .8, 1]];
  tube(K, x, z, [[r, y - .4], [r, y + .78]], 9, PAL.sky);
  tube(K, x, z, [[r + .07, y + .78], [r + .07, y + .88]], 9, PAL.stone, TRIM);
  const prof = [];
  for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; prof.push([Math.cos(a) * r, y + .88 + Math.sin(a) * r]); }
  tube(K, x, z, prof, 9, PAL.mint, ROOF);
  /* the slit the telescope looks through: it glows when the stargazers are awake */
  const sa = th + .5;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * 1.35 + .12, a1 = ((i + 1) / 4) * 1.35 + .12, r0 = Math.cos(a0) * (r + .02), r1 = Math.cos(a1) * (r + .02), y0 = y + .88 + Math.sin(a0) * (r + .02), y1 = y + .88 + Math.sin(a1) * (r + .02);
    const sx = Math.sin(sa), sz = Math.cos(sa), tx = Math.cos(sa) * .1, tz = -Math.sin(sa) * .1;
    q4(K, [x + sx * r0 - tx, y0, z + sz * r0 - tz], [x + sx * r0 + tx, y0, z + sz * r0 + tz], [x + sx * r1 + tx, y1, z + sz * r1 + tz], [x + sx * r1 - tx, y1, z + sz * r1 - tz], norm3(sx, .5, sz), EMIT, [.55, 1.9, 1.7]);
  }
  for (const [i, da] of [-.75, -.1, .6].entries()) { const a = th + da; win(K, PANE, x + Math.sin(a) * (r + .01), y + .4, z + Math.cos(a) * (r + .01), .2, .3, { lit: true, order: .1 + i * .1 }); }
  lamp(K, x + Math.sin(sa) * .5, y + 2.75, z, .5, [.7, 1.5, 1.6], { cell: STAR, mode: 3, seed: .3, order: .9, halo: 1 });   // a star the telescope has found
  K.acc[0] += 1; K.acc[1] += 3.2; K.acc[2] += 3; K.acc[3] += 2;
}

function tallTower(K, x, z) {
  const y = K.ground(x, z) - .1, H = 3.5;
  K.y0 = y; K.y1 = y + H; K.pal = [TEALC, PINK];
  const prof = [];
  for (let i = 0; i <= 4; i++) prof.push([lerp(.3, .13, i / 4), y - .4 + i / 4 * 2.62]);                 // a candy-striped stalk
  tube(K, x, z, prof, 6, [PAL.lilac, PAL.white, PAL.lilac, PAL.white], [WALL, TRIM, WALL, TRIM]);
  tube(K, x, z, [[.13, y + 2.2], [.36, y + 2.33], [.46, y + 2.56], [.36, y + 2.79], [.2, y + 2.9]], 8, [PAL.sky, [.5, 1.7, 1.55], [.5, 1.7, 1.55], PAL.sky], [TRIM, EMIT, EMIT, TRIM]);   // a round lantern
  tube(K, x, z, [[.31, y + 2.87], [0, y + 3.36]], 8, PAL.berry, ROOF);                                   // with a pointed hat
  tube(K, x, z, [[.03, y + 3.3], [.02, y + H + .12]], 3, PAL.white, TRIM);
  for (let i = 0; i < 6; i++) lamp(K, x, y + .3 + i * .34, z + .3 - i * .03, .045, mul(PINK, 1.9), { mode: 3, seed: i / 6, order: i / 8, tw: 0 });
  lamp(K, x, y + H + .16, z, .75, [2.6, .5, .45], { cell: STAR, mode: 2, seed: .1, order: .95, halo: 1, tw: 0 });
  K.acc[0] += 2.5; K.acc[1] += 2.5; K.acc[2] += 2.6; K.acc[3] += 3;
}

function castle(K, x, z) {
  const y = K.ground(x, z) - .15, st = PAL.stone, z1 = z + .5;
  K.y0 = y; K.y1 = y + 2.7; K.pal = [[1, .7, .34], [1, .56, .3], PINK]; K.glow = 1.35;
  box(K, x - 2.35, x + 2.35, y - .6, y + .82, z - .5, z1, st, st);
  for (let i = 0; i < 11; i++) { const mx = x - 2.1 + i * .42; box(K, mx - .1, mx + .1, y + .82, y + .98, z1 - .16, z1, st, st); }
  box(K, x - .95, x + .95, y - .3, y + 1.55, z - 1.05, z - .15, st, st);                     // the keep
  for (let i = 0; i < 5; i++) { const mx = x - .76 + i * .38; box(K, mx - .1, mx + .1, y + 1.55, y + 1.7, z - .31, z - .15, st, st); }
  const towers = [[-2.35, .5, .4, 1.5, .62, PAL.plum], [2.35, .5, .4, 1.5, .62, PAL.plum], [-.6, -.55, .32, 2.02, .66, PAL.berry], [.75, -.75, .24, 1.75, .5, PAL.teal]];
  for (const [tx, tz, r, h, rh, rc] of towers) {
    tube(K, x + tx, z + tz, [[r, y - .5], [r, y + h]], 7, st);
    tube(K, x + tx, z + tz, [[r + .07, y + h], [0, y + h + rh]], 7, rc, ROOF);
    const th = Math.atan2(-(x + tx), C0.z - z - tz), fx = x + tx + Math.sin(th) * (r + .01), fz = z + tz + Math.cos(th) * (r + .01);
    win(K, ARCH, fx, y + h - .34, fz, .16, .28, { lit: true, order: .6 + K.R() * .2 });
    if (h > 1.6) win(K, ARCH, fx, y + h - .95, fz, .15, .26, { order: .45 });
    t3(K, [x + tx, y + h + rh + .22, z + tz], [x + tx, y + h + rh + .05, z + tz], [x + tx + .26, y + h + rh + .14, z + tz], FRONT, EMIT, [1.2, .35, .5]);   // a flag
    bar(K, x + tx, y + h + rh - .03, x + tx, y + h + rh + .23, z + tz, .03, TRIM, PAL.white);
  }
  win(K, ARCH, x, y + .36, z1, .5, .68, { lit: true, order: .02, col: [2.1, 1.3, .55], halo: .45 });       // the gate
  for (const [i, wx] of [-1.55, -.85, .85, 1.55].entries()) win(K, ARCH, x + wx, y + .45, z1, .17, .3, { order: .15 + i * .04 });
  for (const [i, wx] of [-.55, 0, .55].entries()) win(K, ARCH, x + wx, y + 1.18, z - .15, .2, .34, { lit: true, order: .5 + i * .05 });
  for (const [i, gx] of [-1.7, 0, 1.7].entries()) glow(K, x + gx, y + .5, z1 + .2, 2.6, 2.2, mul(i === 1 ? [1, .6, .3] : PINK, .16), .5);   // floodlights
}

function chapel(K, x, z) {
  const y = K.ground(x, z) - .1;
  house(K, x, z, { y, w: 1.15, d: 1.5, h: .95, rh: .62, type: 'front', cols: 2, rows: 1, wall: PAL.cream, roof: PAL.slate, cell: ARCH, ww: .16, wh: .36, atticCell: BOKEH, pal: [PINK, TEALC, [1, .8, .4]] });
  K.y1 = y + 2.7;
  box(K, x + .34, x + .82, y - .3, y + 1.75, z - .2, z + .28, PAL.cream, null);
  pyramid(K, x + .58, y + 1.75, z + .04, .29, .85, PAL.slate);
  win(K, ARCH, x + .58, y + 1.35, z + .28, .17, .3, { lit: true, order: .7, col: mul(TEALC, 1.8) });
  lamp(K, x + .58, y + 2.66, z + .04, .28, mul(WHITE, 1.5), { cell: STAR, order: .95, halo: 1, tw: .25 });
}

/* a handful of little houses on the hillside */
function village(K, x, z, seed = 1, n = 7) {
  const R = rng(seed * 977), walls = [PAL.cream, PAL.peach, PAL.rose, PAL.mint, PAL.butter], roofs = [PAL.terra, PAL.plum, PAL.teal, PAL.berry];
  const spots = [[-1.5, .6], [-.55, 1.1], [.5, .7], [1.45, 1.2], [-.95, -.5], [.15, -.6], [1.1, -.4]];
  for (const [i, [dx, dz]] of spots.slice(0, n).entries()) {
    const w = .78 + R() * .34, hx = x + dx + (R() - .5) * .2, hz = z + dz;
    house(K, hx, hz, { w, d: .9, h: .55 + R() * .3, rh: .36 + R() * .12, type: i % 3 === 1 ? 'front' : 'side', cols: i % 2 ? 2 : 1, rows: 1, wall: walls[i % walls.length], roof: roofs[i % roofs.length], ww: .19, wh: .24, attic: R() < .6, ov: .05, winOpts: { p: .9 } });
  }
  K.y0 = K.ground(x, z + 1.2) - .2; K.y1 = K.ground(x, z - .6) + 1.2;
}

/* an arched bridge over the river mouth, with lamp posts and a string of lights */
function bridge(K, x, z, o = {}) {
  const span = o.span ?? 9, arches = o.arches ?? 4;
  const x0 = x - span / 2, deck = t => WATER + 1.2 + .34 * Math.sin(clamp(t) * Math.PI), aw = span / arches, zf = z + .28, zb = z - .28;
  K.y0 = WATER; K.y1 = WATER + 2.2; K.pal = COSY;
  const under = px => { const u = ((px - x0) / aw) % 1, c = (u - .5) * 2 * 1.08; return Math.abs(c) >= 1 ? WATER - .2 : WATER + (deck((px - x0) / span) - WATER - .3) * Math.sqrt(1 - c * c); };
  const n = arches * 9;
  let pa = -1, pb = -1, pc = -1, pd = -1;
  for (let i = 0; i <= n; i++) {
    const px = x0 + i / n * span, yd = deck(i / n);
    const a = pv(K, px, under(px), zf, FRONT, WALL, PAL.stone), b = pv(K, px, yd, zf, FRONT, WALL, PAL.stone), c = pv(K, px, yd, zf, UP, TRIM, PAL.stone), d = pv(K, px, yd, zb, UP, TRIM, PAL.stone);
    if (i) { K.S.quad(pa, a, b, pb); K.S.quad(pc, c, d, pd); }
    pa = a; pb = b; pc = c; pd = d;
  }
  let lx = 0, ly = 0;
  for (let i = 0; i <= arches; i++) {
    const t = i / arches, px = x0 + t * span, yd = deck(t);
    bar(K, px, yd, px, yd + .62, zf, .05, TRIM, PAL.stone);
    lamp(K, px, yd + .68, zf, .1, mul(WHITE, 2), { order: t * .5 });
    if (i) for (let k = 1; k < 6; k++) {                                  // the garland sags between the posts
      const u = k / 6, gx = lerp(lx, px, u), gy = lerp(ly, yd + .62, u) - Math.sin(u * Math.PI) * .2, col = FESTIVE[(i * 5 + k) % FESTIVE.length];
      lamp(K, gx, gy, zf, .042, mul(col, 1.9), { mode: 3, seed: (i * 5 + k) / 7, order: lerp((i - 1) / arches, t, u) * .8 + .1, tw: 0, halo: .7 });
    }
    lx = px; ly = yd + .62;
  }
  K.acc[0] += 6; K.acc[1] += 4.6; K.acc[2] += 2.6; K.acc[3] += 4;
}

function carousel(K, x, z) {
  const y = K.ground(x, z), r = .78;
  K.y0 = y; K.y1 = y + 1.75; K.pal = COSY;
  tube(K, x, z, [[r, y - .3], [r, y + .12]], 10, PAL.stone, TRIM);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * .55, px = x + Math.sin(a) * r * .86, pz = z + Math.cos(a) * r * .86; bar(K, px, y + .12, px, y + 1.0, pz, .04, TRIM, PAL.butter); }
  tube(K, x, z, [[.3, y + .12], [.3, y + 1.0]], 6, [1.2, .85, .4], EMIT);                       // the bright middle
  /* striped tent roof */
  const th0 = Math.atan2(-x, C0.z - z), seg = 10;
  for (let i = 0; i < seg; i++) {
    const a0 = th0 + (i / seg - .5) * 3.7, a1 = th0 + ((i + 1) / seg - .5) * 3.7, col = i % 2 ? [.9, .25, .4] : [1.0, .82, .6], am = (a0 + a1) / 2;
    t3(K, [x + Math.sin(a0) * (r + .16), y + 1.0, z + Math.cos(a0) * (r + .16)], [x + Math.sin(a1) * (r + .16), y + 1.0, z + Math.cos(a1) * (r + .16)], [x, y + 1.58, z], norm3(Math.sin(am), .9, Math.cos(am)), WALL, mul(col, 2.2));
  }
  bar(K, x, y + 1.56, x, y + 1.8, z, .035, TRIM, PAL.butter);
  for (let i = 0; i < 9; i++) { const a = th0 + (i / 8 - .5) * 2.7; lamp(K, x + Math.sin(a) * (r + .17), y + .99, z + Math.cos(a) * (r + .17), .045, mul(FESTIVE[i % 3], 2), { mode: 3, seed: i / 9 * 2, order: i / 12, tw: 0, halo: .7 }); }
  lamp(K, x, y + 1.84, z, .3, mul(WHITE, 1.6), { cell: STAR, order: .9, halo: 1, tw: .2 });
  glow(K, x, y + .6, z + r, 2.2, 1.7, mul(COSY[0], .3), .5);
  K.acc[0] += 5; K.acc[1] += 3.4; K.acc[2] += 1.6; K.acc[3] += 3;
}

/* the big wheel: legs that stay put and a rim, spokes and cabins that turn */
function wheel(K, x, z, o = {}) {
  const r = o.r ?? 1.95, y = QUAY, hy = y + r + .3;
  K.y0 = y; K.y1 = hy + r; K.pal = FESTIVE;
  box(K, x - 1.85, x + 1.85, WATER - .3, y, -33.2, z + .95, PAL.stone, PAL.stone, TRIM);          // the pier it stands on
  for (const sd of [-1, 1]) { bar(K, x + sd * 1.7, y, x + sd * 1.7, y + .55, z + .93, .04, TRIM, PAL.stone); lamp(K, x + sd * 1.7, y + .62, z + .93, .085, mul(WHITE, 1.8), { order: 0 }); }
  box(K, x - 1.5, x + 1.5, y, y + .14, z - .45, z + .5, PAL.stone, PAL.stone, TRIM);
  for (const s of [-1, 1]) bar(K, x + s * 1.2, y + .1, x, hy, z + .22, .1, TRIM, PAL.sky);
  const sp = spinner(K, x, hy, z, -.3, r + .3);
  sp.bb = null;
  const seg = 36, cabins = 12;
  ring(sp, 0, 0, 0, r, .06, seg, TRIM, PAL.white);
  ring(sp, 0, 0, 0, r * .84, .04, seg, TRIM, PAL.white);
  for (let i = 0; i < seg; i++) { const a0 = i / seg * TAU, a1 = (i + .5) / seg * TAU, a2 = (i + 1) / seg * TAU, ri = r * .84; bar(sp, Math.cos(a0) * ri, Math.sin(a0) * ri, Math.cos(a1) * r, Math.sin(a1) * r, 0, .03, TRIM, PAL.sky); bar(sp, Math.cos(a1) * r, Math.sin(a1) * r, Math.cos(a2) * ri, Math.sin(a2) * ri, 0, .03, TRIM, PAL.sky); }
  for (let i = 0; i < cabins; i++) {
    const a = i / cabins * TAU, c = Math.cos(a), s = Math.sin(a), col = FESTIVE[i % FESTIVE.length];
    bar(sp, 0, 0, c * r * .84, s * r * .84, -.01, .04, TRIM, PAL.white);
    disc(sp, c * (r + .04), s * (r + .04), .03, .19, 8, EMIT, mul(col, .5));
    lamp(sp, c * (r + .04), s * (r + .04), .04, .12, mul(col, 2.1), { order: i / cabins * .8, tw: .12, halo: .6 });
    for (const [k, f] of [.36, .6].entries()) lamp(sp, c * r * f, s * r * f, .02, .04, mul(k ? TEALC : PINK, 1.7), { mode: 3, seed: f * 2 + i / cabins, order: f * .6, tw: 0, halo: .7 });
  }
  for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * TAU; lamp(sp, Math.cos(a) * r, Math.sin(a) * r, .02, .04, mul(WHITE, 1.9), { mode: 3, seed: i / seg * 3, order: i / seg * .9, tw: 0, halo: .7 }); }
  disc(sp, 0, 0, .03, .22, 10, EMIT, [1.3, .9, .4]);
  lamp(sp, 0, 0, .05, .5, mul(WHITE, 1.6), { cell: STAR, order: .5, halo: 1, tw: .2 });
  const b = K.bb; b[0] = Math.min(b[0], x - r); b[1] = Math.max(b[1], x + r); b[3] = Math.max(b[3], hy + r);
  K.center = [x, hy, z];
  K.acc[0] += 9; K.acc[1] += 6; K.acc[2] += 5.5; K.acc[3] += 6;
}
/* a part that turns about z: its own little pair of meshes, drawn with the same materials */
function spinner(K, x, y, z, speed, r) {
  const S = Solid(), L = Lights();
  K.V.spin.push({ x, y, z, speed, S, L, id: K.id, a: 0 });
  return { ...K, S, L, y0: -r, y1: r, bb: null, eps: 0 };
}

/* a little sailing boat on the bay, with a lantern at the stern and one at the masthead */
function boat(K, x, z, s, dir) {
  const y = WATER + .02;
  K.y0 = y - .6; K.y1 = y + 1.9 * s; K.glow = 1.6;
  q4(K, [x - .5 * s, y, z], [x + .5 * s, y, z], [x + .74 * s, y + .3 * s, z], [x - .74 * s, y + .3 * s, z], FRONT, TRIM, PAL.terra);
  bar(K, x, y + .3 * s, x, y + 1.85 * s, z, .045 * s, TRIM, PAL.stone);
  t3(K, [x + .07 * s * dir, y + .44 * s, z], [x + .85 * s * dir, y + .5 * s, z], [x + .07 * s * dir, y + 1.75 * s, z], FRONT, TRIM, PAL.cream);
  t3(K, [x - .07 * s * dir, y + .5 * s, z], [x - .5 * s * dir, y + .52 * s, z], [x - .07 * s * dir, y + 1.3 * s, z], FRONT, TRIM, PAL.cream);
  lamp(K, x - .62 * s * dir, y + .52 * s, z, .075 * s, mul(COSY[1], 2), { order: .2, tw: .25 });
  lamp(K, x, y + 1.92 * s, z, .05 * s, mul(WHITE, 1.8), { order: .6, tw: .25 });
  K.V.streaks.push({ x, z, hw: .5 * s, H: 1.5, col: [.5, .26, .08], id: K.id });
}

function tree(K, x, z, s, conifer = false) {
  const y = K.ground(x, z) - .05;
  if (y < WATER) return;
  K.y0 = y - s * 1.2; K.y1 = y + s * 1.5;
  if (conifer) tube(K, x, z, [[.34 * s, y + .1 * s], [0, y + 1.5 * s]], 4, PAL.moss, LAND);
  else tube(K, x, z, [[.16 * s, y + .12 * s], [.46 * s, y + .5 * s], [.5 * s, y + .85 * s], [.3 * s, y + 1.2 * s], [0, y + 1.32 * s]], K.layer === 2 ? 3 : 5, PAL.leaf, LAND);
}

/* ---------- the plan: 24 steps, in the order the town wakes up ---------- */
/* wide = [bearing in degrees from the wide main camera, z]; tall = [x, z] for tall screens */
const HOUSE = {
  cotA: { w: 2.3, d: 2, h: .95, rh: .62, cols: 3, rows: 1, door: -1, fairy: 1, dormers: 2, chimney: .8, wall: PAL.cream, roof: PAL.terra, pal: COSY },
  cotB: { w: 1.9, h: 1.5, rh: .8, cols: 3, rows: 2, door: 1, dormers: 1, chimney: .2, wall: PAL.peach, roof: PAL.teal },
  cotC: { w: 2.2, d: 2, h: .95, rh: .62, cols: 3, rows: 1, door: -1, fairy: 2, dormers: 2, chimney: .25, wall: PAL.rose, roof: PAL.slate, pal: COSY },
  town: { w: 1.4, h: 2.45, rh: .8, type: 'front', cols: 2, rows: 3, door: 0, wall: PAL.butter, roof: PAL.berry },
  pink: { w: 1.7, h: 1.9, rh: .75, type: 'front', cols: 2, rows: 2, door: 1, chimney: .8, wall: PAL.rose, roof: PAL.plum },
  roofD: { w: 2.4, d: 2, h: .95, rh: .66, cols: 3, rows: 1, door: -1, fairy: 3, dormers: 3, chimney: .5, wall: PAL.mint, roof: PAL.berry, pal: COSY },
  tall: { w: 1.5, h: 2.7, rh: .5, type: 'hip', cols: 2, rows: 3, door: 1, chimney: .2, wall: PAL.sky, roof: PAL.terra },
  blue: { w: 1.7, h: 1.6, rh: .7, cols: 3, rows: 2, door: 0, dormers: 1, chimney: .75, wall: PAL.sky, roof: PAL.plum },
  nearE: { w: 2.2, d: 2, h: .95, rh: .62, cols: 3, rows: 1, door: -1, fairy: 4, dormers: 2, chimney: .7, wall: PAL.butter, roof: PAL.teal, pal: COSY },
  hotel: { w: 2.7, d: 2, h: 2.25, rh: .55, type: 'mans', cols: 5, rows: 3, door: 2, dormers: 4, chimney: .12, wall: PAL.cream, roof: PAL.slate },
  narrow: { w: 1.15, h: 2.15, rh: .7, type: 'front', cols: 2, rows: 3, door: 0, wall: PAL.mint, roof: PAL.terra },
  market: { w: 2.5, d: 2, h: 1.35, rh: .7, type: 'front', cols: 5, rows: 1, door: 2, cell: ARCH, wh: .62, ww: .26, wall: PAL.coral, roof: PAL.teal, pal: COSY, atticCell: BOKEH },
};
const hs = name => (K, x, z, o) => house(K, x, z, { ...HOUSE[name], ...o });
const hamlet = (K, x, z, o) => village(K, x, z, o.seed, o.n);
/* wide and tall = [bearing in degrees as seen from the camera, z, options]. On a tall screen only a narrow slice of
   the bay is in view, so there the town climbs a steeper hill instead of spreading along the shore. */
const STEPS = [
  { name: 'cottage',      layer: 0, make: hs('cotA'),   wide: [14.5, -14.5],  tall: [9.2, -14.5] },
  { name: 'quay cottage', layer: 1, make: hs('cotB'),   wide: [-5.3, -34.6],  tall: [-1.6, -34.6] },
  { name: 'cottage',      layer: 0, make: hs('cotC'),   wide: [-15.5, -14.5], tall: [-9.2, -14.5] },
  { name: 'townhouse',    layer: 1, make: hs('town'),   wide: [6.0, -34.8],   tall: [.6, -38, { lift: 1 }] },
  { name: 'windmill',     layer: 2, make: windmill,     wide: [16.6, -52],    tall: [5.4, -51] },
  { name: 'pink house',   layer: 1, make: hs('pink'),   wide: [-17.6, -34.6], tall: [-4.5, -34.6] },
  { name: 'hill village', layer: 2, make: hamlet,       wide: [-10.6, -47, { seed: 3 }], tall: [-.9, -45, { seed: 3, n: 4 }], reflect: false },
  { name: 'bridge',       layer: 1, make: bridge,       wide: [.9, -41.5],    tall: [3.6, -41.5, { span: 4.4, arches: 3 }] },
  { name: 'cottage',      layer: 0, make: hs('roofD'),  wide: [21.5, -15.5],  tall: [-7.4, -38, { layer: 1, lift: 1.6 }] },
  { name: 'tall house',   layer: 1, make: hs('tall'),   wide: [3.9, -34.6],   tall: [7.6, -34.6] },
  { name: 'clock tower',  layer: 1, make: clockTower,   wide: [11.8, -35],    tall: [5.9, -35.2] },
  { name: 'blue house',   layer: 1, make: hs('blue'),   wide: [-20.3, -34.8], tall: [-7.2, -34.8] },
  { name: 'lighthouse',   layer: 1, make: lighthouse,   wide: [20.2, -30],    tall: [2.4, -30] },
  { name: 'chapel',       layer: 2, make: chapel,       wide: [-1.4, -50.5],  tall: [-7.9, -45] },
  { name: 'cottage',      layer: 0, make: hs('nearE'),  wide: [-22, -15.5],   tall: [3.2, -15.5] },
  { name: 'observatory',  layer: 2, make: observatory,  wide: [-20.2, -52],   tall: [-5.6, -52] },
  { name: 'hotel',        layer: 1, make: hs('hotel'),  wide: [14.6, -34.8],  tall: [-2.6, -38, { lift: 1.6 }] },
  { name: 'narrow house', layer: 1, make: hs('narrow'), wide: [-2.9, -34.6],  tall: [.9, -34.6] },
  { name: 'tall tower',   layer: 2, make: tallTower,    wide: [-4.4, -51],    tall: [-2.9, -52] },
  { name: 'hill village', layer: 2, make: hamlet,       wide: [20.8, -47, { seed: 8 }], tall: [9.3, -45, { seed: 8, n: 4 }], reflect: false },
  { name: 'market hall',  layer: 1, make: hs('market'), wide: [17.7, -35],    tall: [3.6, -44.5, { layer: 2 }] },
  { name: 'castle',       layer: 2, make: castle,       wide: [3.4, -52.5],   tall: [1.4, -52.5] },
  { name: 'carousel',     layer: 1, make: carousel,     wide: [-10.9, -34.2], tall: [-.2, -33.6] },
  { name: 'big wheel',    layer: 1, make: wheel,        wide: [-14.4, -32],   tall: [-4.9, -32] },
];
/* hills: bumps on the far ridge [bearing, height, width]; base and rise: how the land climbs; river: the mouth's
   bearing and half width; boats: [bearing, z, size, heading, the step whose lights they share] */
const TERRAIN = {
  wide: { base: .85, rise: [-37.5, -53], river: [.9, 1.5], boats: [[-6, -29.5, 1, 1, 1], [5, -28.2, 1.1, -1, 9], [13.4, -31, .9, 1, 10]], hills: [[-20.2, .75, 4.5], [-4.4, .25, 3], [3.4, 1.25, 5.5], [16.6, .7, 4], [20.8, 1.3, 3.5], [-10.6, 1.3, 3.2], [-27, .6, 6]] },
  tall: { base: 3.2, rise: [-36.5, -47], river: [3.6, .73], boats: [[-.6, -28.6, 1, 1, 22], [6.2, -31, .9, -1, 9]], hills: [[-5.6, .5, 2.2], [1.4, .9, 3.2], [-2.9, .3, 1.5], [5.4, 1.4, 1.8]] },
};

/* ---------- one arrangement of the town (wide or tall), built once and kept ---------- */
function buildVariant(tall, U, mats) {
  const V = { tall, group: new THREE.Group(), S: Solid(), L: Lights(), R: rng(20241), bb: [], spin: [], centers: [], streaks: [], beam: null, tris: 0 };
  const land = tall ? TERRAIN.tall : TERRAIN.wide;
  const where = st => { const p = tall ? st.tall : st.wide; return [azX(p[0], p[1]), p[1], p[2] || {}]; };
  const hills = land.hills.map(([az, h, s]) => [azX(az, -52), h, s]);
  const river = { x: azX(land.river[0], -36), w: land.river[1] };
  /* the lie of the land: a slope below the kitchen, the bay, the quay, then hills with a river valley through them */
  V.ground = (x, z) => {
    if (z > -27) { const t = (z + 22.6 + Math.sin(x * .21 + 1) * .5) / 16.6; return t < 0 ? WATER + t * 4 : WATER + .1 + .95 * Math.pow(Math.min(t, 1.2), 1.5); }
    if (z > -32.99) return WATER - .6;
    const up = smooth(land.rise[0], land.rise[1], z);
    let h = land.base + .25 * Math.sin(x * .13 + 2) + .12 * Math.sin(x * .41);
    for (const b of hills) h += b[1] * Math.exp(-(((x - b[0]) / b[2]) ** 2));
    let y = QUAY + h * up;
    const dx = Math.abs(x - river.x + (z + 33) * .05) / (river.w * (1 - .4 * up));
    if (dx < 1.5) y = lerp(WATER - .5, y, smooth(.8, 1.5, dx));
    return y;
  };
  const ctx = (id, layer) => ({ V, S: V.S, L: V.L, R: V.R, id, layer, ground: V.ground, y0: 0, y1: 1, glow: 1, glass: layer === 2 ? 0 : 1, halo: [.1, .13, .22][layer], gain: [.82, 1, 1.15][layer], eps: [.03, .05, .08][layer], pal: WARM, acc: [0, 0, 0, 0], bb: null, center: null });

  /* land */
  {
    const K = ctx(ID_NEVER, 1); K.y0 = -2.6; K.y1 = .4;
    const grid = (xs, zs, layerOf, edge) => {
      const idx = [];
      for (const [j, z] of zs.entries()) {
        K.layer = layerOf(z); idx.push([]);
        for (const x of xs) {
          const y = edge(j, x, z), e = .4, n = norm3(V.ground(x - e, z) - V.ground(x + e, z), 2 * e, V.ground(x, z - e) - V.ground(x, z + e));
          idx[j].push(pv(K, x, y, z, j < 2 && zs[0] === zs[1] ? FRONT : n, j < 2 && zs[0] === zs[1] ? TRIM : LAND, j < 2 && zs[0] === zs[1] ? PAL.stone : PAL.leaf));
        }
      }
      for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) K.S.quad(idx[j][i], idx[j][i + 1], idx[j + 1][i + 1], idx[j + 1][i]);
    };
    const xs = []; for (let x = -54; x <= 54.01; x += 1.2) xs.push(x);
    const zs = [-33, -33, -34.6, -36.2, -37.6, -39.5, -42, -45, -48, -50.5, -53, -55.5, -59];
    grid(xs, zs, z => (z > -41 ? 1 : 2), (j, x, z) => (j === 0 ? Math.min(WATER - .3, V.ground(x, -33.01)) : j === zs.length - 1 ? V.ground(x, -55.5) - 1.5 : V.ground(x, j === 1 ? -33.01 : z)));
    const xn = []; for (let x = -36; x <= 36.01; x += 2) xn.push(x);
    const zn = [-24.5, -22.4, -21, -19, -16.5, -13.5, -10, -6];
    K.layer = 0;
    grid(xn, zn, () => 0, (j, x, z) => V.ground(x, z));
  }

  /* the 24 steps */
  for (const [i, st] of STEPS.entries()) {
    const [x, z, o] = where(st), layer = o.layer ?? st.layer, K = ctx(i, layer);
    K.bb = V.bb[i] = [1e9, -1e9, 1e9, -1e9, -1e9];
    st.make(K, x, z, o);
    const b = K.bb, cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2, w = b[1] - b[0], h = b[3] - b[2];
    V.centers[i] = K.center ? new THREE.Vector3(...K.center) : new THREE.Vector3(cx, Math.max(cy, K.y0 + h * .45), b[4]);
    const n = Math.max(1, K.acc[3]), avg = [K.acc[0] / n, K.acc[1] / n, K.acc[2] / n], m = Math.max(avg[0], avg[1], avg[2], .01);
    const hue = [avg[0] / m, avg[1] / m, avg[2] / m];
    K.L.add(GLOW, cx, cy + h * .05, b[4] + .12 + K.eps, Math.max(w * 1.9, 2.4), Math.max(h * 1.6, 2.4), mul(hue, .03), i, 0, 1, 1, 0, 0, 12, K.R());      // the soft bloom of a whole building
    if (layer === 1 && z > -36 && st.reflect !== false) V.streaks.push({ x: cx, z: b[4], hw: Math.max(w * .5, .7), H: Math.max(1.2, b[3] - WATER), col: mul(hue, .62), id: i });
  }

  /* trees, quay lamps, and the garlands that only come on when the whole town is awake */
  {
    const R = rng(77), near = STEPS.map((st, i) => { const p = where(st); return { i, p, layer: p[2].layer ?? st.layer }; });
    const nearest = (x, layer) => { let best = ID_NEVER, bd = 4.5; for (const s of near) if (s.layer === layer) { const d = Math.abs(s.p[0] - x); if (d < bd) { bd = d; best = s.i; } } return best; };
    const spread = tall ? .5 : 1;
    for (let i = 0; i < 26; i++) { const x = (R() - .5) * 46 * spread, z = -53 + R() * 9, K = ctx(nearest(x, 2), 2); tree(K, x, z, .5 + R() * .45, R() < .45); }
    for (let i = 0; i < 16; i++) { const x = (R() - .5) * 38 * spread, z = -37.4 - R() * 1.6, K = ctx(nearest(x, 1), 1); tree(K, x, z, .8 + R() * .5, R() < .3); }
    for (let i = 0; i < 12; i++) { const x = (R() - .5) * 30 * spread, z = -21.6 + R() * 3.6, K = ctx(nearest(x, 0), 0); tree(K, x, z, .55 + R() * .4, R() < .35); }
    for (const [az, z, size, dir, id] of land.boats) boat(ctx(id, 1), azX(az, z), z, size, dir);
    for (let x = -18 * spread; x <= 18 * spread + .01; x += 1.85) {
      if (V.ground(x, -33.3) < QUAY - .05) continue;
      const K = ctx(nearest(x, 1), 1); K.y0 = QUAY; K.y1 = QUAY + 1;
      bar(K, x, QUAY, x, QUAY + .62, -33.25, .035, TRIM, PAL.stone);
      lamp(K, x, QUAY + .68, -33.25, .085, mul(WHITE, 1.8), { order: 0 });
      const G = ctx(ID_ALL, 1);
      for (let k = 1; k < 5; k++) { const u = k / 5; if (V.ground(x + 1.85, -33.3) < QUAY - .05) break; lamp(G, x + u * 1.85, QUAY + .62 - Math.sin(u * Math.PI) * .16, -33.25, .036, mul(FESTIVE[Math.abs(k + Math.round(x * 3)) % 5], 1.9), { mode: 3, seed: (x + u * 1.85) * .35, order: .5 + x / 80, tw: 0, halo: .7 }); }
    }
  }

  /* meshes */
  const add = (m, order = 0) => { m.castShadow = m.receiveShadow = false; m.renderOrder = order; V.group.add(m); return m; };
  const flat = (x0, x1, y0, y1, z0, z1, vertical) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertical ? [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0] : [x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const camLocal = (r, s, camera) => { U.uCam.value.setFromMatrixPosition(camera.matrixWorld); V.group.worldToLocal(U.uCam.value); };
  add(new THREE.Mesh(flat(-95, 95, WATER - 2.5, 11, -59.6, 0, true), mats.band), -7);
  const water = add(new THREE.Mesh(flat(-95, 95, WATER, 0, -59.5, -4, false), mats.water));
  water.onBeforeRender = camLocal;
  add(new THREE.Mesh(V.S.geometry(), mats.solid));
  V.tris += V.S.tris + 4;
  {
    const P = [], B = [], Q = [], C = [], M = [], I = [], R = rng(5);
    for (const [k, s] of V.streaks.entries()) {
      const seed = R();
      for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(s.x, WATER, s.z); B.push(s.x, s.z, s.hw, s.H); Q.push(u, v); C.push(s.col[0], s.col[1], s.col[2]); M.push(s.id, seed); }
      I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aBase', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aMisc', new THREE.Float32BufferAttribute(M, 2)); g.setIndex(I);
    const m = add(new THREE.Mesh(g, mats.streak), -3); m.frustumCulled = false; m.onBeforeRender = camLocal;
    V.tris += I.length / 3;
  }
  add(new THREE.Mesh(V.L.geometry(), mats.light), -2);
  V.tris += V.L.count * 2;
  for (const s of V.spin) {
    s.node = new THREE.Group(); s.node.position.set(s.x, s.y, s.z);
    const a = new THREE.Mesh(s.S.geometry(), mats.solid), b = new THREE.Mesh(s.L.geometry(), mats.light);
    a.castShadow = a.receiveShadow = b.castShadow = b.receiveShadow = false; b.renderOrder = -2;
    s.node.add(a, b); V.group.add(s.node);
    V.tris += s.S.tris + s.L.count * 2;
  }
  if (V.beam) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(24).fill(0), 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute([0, -1, 1, 0, 1, 1, 1, 1, 1, 1, -1, 1, 0, -1, -1, 0, 1, -1, 1, 1, -1, 1, -1, -1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const m = add(new THREE.Mesh(g, mats.beam), -1); m.frustumCulled = false;
    m.onBeforeRender = () => { mats.beam.uniforms.uLamp.value.set(V.beam.x, V.beam.y, V.beam.z); mats.beam.uniforms.uBeamId.value = V.beam.id; };
    V.tris += 4;
  }
  return V;
}

/* ---------- the town ---------- */
export function buildCity() {
  const U = {
    uOn: { value: new Float32Array(NB) }, uPulse: { value: new Float32Array(NB) }, uTime: { value: 0 }, uBeam: { value: 0 },
    uFlash: { value: new THREE.Vector3() }, uTown: { value: 0 }, uCam: { value: new THREE.Vector3(0, C0.y, C0.z) }, uMoonTan: { value: .24 },
  };
  const side = { side: THREE.DoubleSide };
  const mats = {
    solid: shader(SOLID_VS, SOLID_FS, { uOn: U.uOn, uPulse: U.uPulse, uFlash: U.uFlash }, side),
    light: shader(LIGHT_VS, LIGHT_FS, { uOn: U.uOn, uPulse: U.uPulse, uTime: U.uTime, uBeam: U.uBeam, uGlass: { value: new THREE.Vector3(.03, .042, .09) }, uAtlas: { value: atlas() } }, { ...ADD, ...side }),
    water: shader(WATER_VS, WATER_FS, { uCam: U.uCam, uTime: U.uTime, uTown: U.uTown, uFlash: U.uFlash, uMoonTan: U.uMoonTan }),
    streak: shader(STREAK_VS, STREAK_FS, { uCam: U.uCam, uOn: U.uOn, uPulse: U.uPulse, uTime: U.uTime }, { ...ADD, ...side }),
    band: shader(BAND_VS, BAND_FS, { uTown: U.uTown, uFlash: U.uFlash }, { transparent: true, depthWrite: false, fog: false, ...side }),
    beam: shader(BEAM_VS, BEAM_FS, { uLamp: { value: new THREE.Vector3() }, uBeam: U.uBeam, uOn: U.uOn, uBeamId: { value: 0 } }, { ...ADD, ...side }),
  };
  const on = U.uOn.value, pulse = U.uPulse.value;
  const group = new THREE.Group();
  group.name = 'city';
  const variants = {};
  const running = new Map();          // step -> its light-up animation, so setLit() can cut it short
  let V = null, lit = 0;
  const was = [NaN, NaN, NaN, NaN, NaN], sky = { lo: 0, hi: .1, side: .3, far: true };
  const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _a = new THREE.Matrix4();

  function use(tall) {
    const key = tall ? 'tall' : 'wide';
    if (V && V.tall === tall) return;
    if (V) group.remove(V.group);
    V = variants[key] || (variants[key] = buildVariant(tall, U, mats));
    group.add(V.group);
  }
  /* swing (and size) the town for the camera in use: see the note at the top */
  const seen = (deg, z, s) => { const y = C0.y + Math.tan(deg * DEG) * (C0.z - z); return Math.atan2(PIVOT.y + s * (y - PIVOT.y) - C0.y, C0.z - PIVOT.z - s * (z - PIVOT.z)); };
  function aim(force) {
    const cam = ENG.camera, room = KIT.ROOM || {};
    let cy = C0.y, cz = C0.z, pitch = -.24, half = 15 * DEG, aspect = 1.78;
    if (cam) { cam.getWorldPosition(_v); cy = _v.y; cz = _v.z; cam.getWorldDirection(_v); pitch = Math.asin(clamp(_v.y, -1, 1)); half = (cam.fov || 30) * DEG / 2; aspect = cam.aspect || aspect; }
    if (!force && cy === was[0] && cz === was[1] && pitch === was[2] && half === was[3] && aspect === was[4]) return;
    was[0] = cy; was[1] = cz; was[2] = pitch; was[3] = half; was[4] = aspect;
    const a = V.tall ? AIM.tall : AIM.wide, d = Math.max(1, cz - (room.wallZ ?? WALL_Z));
    const sill = Math.atan2((room.sill ?? SILL) - cy, d), top = Math.min(Math.atan2((room.winTop ?? WIN_TOP) - cy, d), pitch + half) - .008;
    const tv = Math.tan(clamp(top - pitch, -half, half)), view = Math.atan2(Math.tan(half) * aspect, Math.max(.2, Math.cos(pitch) - tv * Math.sin(pitch)));   // how far to the side the screen shows
    const side = Math.max(4 * DEG, Math.min(view, Math.atan2(SHELF, Math.max(1, d - .35))) - .4 * DEG);
    const s = clamp(Math.min(Math.max((top - sill) / ((a.top - a.bot) * DEG), a.minV), Math.tan(side) / Math.tan(a.half * DEG)), a.min, a.max);
    const foot = seen(a.bot, -15, s), head = seen(a.top, PIVOT.z, s);
    const lift = clamp((top - sill - head + foot) * .2, 0, 1.6 * DEG);          // with room to spare, show a little more of the near rooftops
    const tilt = clamp(Math.min(sill - foot + lift, top - head) + a.bias * DEG, -.7, .2);
    /* where fireworks may burst: in the sky between the skyline and the top of the view; if there is no sky in view, in front of the town */
    sky.hi = top - 2.4 * DEG; sky.lo = Math.min(head + tilt + 1.2 * DEG, sky.hi - 2.5 * DEG); sky.far = head + tilt + 1.2 * DEG < sky.hi - 1.5 * DEG; sky.side = Math.max(3 * DEG, side - 3.5 * DEG);
    _m.makeTranslation(0, cy, cz).multiply(_a.makeRotationX(tilt)).multiply(_a.makeTranslation(0, PIVOT.y - C0.y, PIVOT.z - C0.z)).multiply(_a.makeScale(s, s, s)).multiply(_a.makeTranslation(0, -PIVOT.y, -PIVOT.z));
    _m.decompose(group.position, group.quaternion, group.scale);
  }
  function stop(i) { const p = running.get(i); if (p) { running.delete(i); p.stop(); } }
  function wake(i, dur = 1.15) {
    stop(i);
    const p = anim(dur, (k, u) => { if (running.get(i) !== p) return; on[i] = Math.min(1, u * 1.12); const q = clamp((u - .22) / .78); pulse[i] = Math.pow(Math.sin(q * Math.PI), 1.4); }, E.lin);
    running.set(i, p);
    return p.then(() => { if (running.get(i) === p) { running.delete(i); on[i] = 1; pulse[i] = 0; } });
  }

  const C = {
    group, total: TOTAL,
    get lit() { return lit; },
    setLit(n, instant = true) {
      n = clamp(Math.round(+n || 0), 0, TOTAL);
      for (let i = 0; i < TOTAL; i++) {
        const want = i < n ? 1 : 0;
        if (instant || want === 0 || on[i] === 1) { stop(i); on[i] = want; pulse[i] = 0; } else if (!running.has(i)) wake(i, .8);
      }
      lit = n;
      if (instant) { U.uTown.value = lit / TOTAL; on[ID_ALL] = lit === TOTAL ? 1 : 0; }
    },
    lightNext() {
      if (lit >= TOTAL) return Promise.resolve();
      return wake(lit++);
    },
    target(i, out = new THREE.Vector3()) {
      const c = V.centers[clamp(i | 0, 0, TOTAL - 1)];
      aim();
      group.updateWorldMatrix(true, false);
      return out.copy(c).applyMatrix4(group.matrixWorld);
    },
    fireworks(seconds = 6) {
      const calm = ENG.reduced || ENG.tier === 0;
      let next = .05, n = 0;
      const flashes = [];
      return anim(seconds, (k, u) => {
        const now = u * seconds;
        while (now >= next && next < seconds - 1.7) { flashes.push(launch(n++, next, calm)); next += (n < 3 ? .3 : rand(.3, .62)) * (calm ? 1.5 : 1) * (sky.side < 9 * DEG ? 1.5 : 1); }
        for (let i = flashes.length - 1; i >= 0; i--) if (now >= flashes[i].t) { U.uFlash.value.addScaledVector(flashes[i].c, .07); flashes.splice(i, 1); }
      }, E.lin);
    },
    update(dt, t) {
      U.uTime.value = t;
      U.uBeam.value = (t * .75) % TAU;
      U.uFlash.value.multiplyScalar(Math.exp(-dt * 4.5));
      U.uTown.value += (lit / TOTAL - U.uTown.value) * Math.min(1, dt * 1.5);
      on[ID_ALL] += ((lit === TOTAL ? 1 : 0) - on[ID_ALL]) * Math.min(1, dt * .8);
      if (!V) return;
      aim();
      for (const s of V.spin) { const o = on[s.id]; if (o > 0) { s.a += dt * s.speed * o * o; s.node.rotation.z = s.a; } }
    },
    setLayout(L) {
      use(!!(L && L.portrait));
      aim(true);
      if (L && L.moonX != null) U.uMoonTan.value = L.moonX / 62;
    },
    /* dev: triangles in the arrangement on show */
    get tris() { return V ? V.tris : 0; },
  };

  /* one rocket: a short trail up, then a shell of sparks, placed in the patch of sky the camera can see.
     Returns when and in what colour it lights the town. */
  function launch(n, at, calm) {
    aim();
    const hue = pick([[2.7, 1.7, .5], [2.7, .7, 1.4], [.6, 2.4, 2.1], [1.6, .9, 2.9], [2.5, 2.2, 1.7], [2.9, .85, .3], [.8, 2.6, .8]]);
    const sc = group.scale.x, D = sky.far ? 44 : 30, az = (n % 2 ? -1 : 1) * rand(.08, 1) * sky.side, el = lerp(sky.lo, sky.hi, rand(0, 1));
    const px = D * Math.sin(az) * Math.cos(el), py = was[0] + D * Math.sin(el), pz = was[1] - D * Math.cos(az) * Math.cos(el);
    const rise = .55, kind = n % 5, count = calm ? 18 : kind === 3 ? 24 : 30, speed = rand(3.4, 5.2) * sc * D / 44;
    for (let i = 0; i < 6; i++) { const u = i / 6; FX.emit({ x: px + rand(-.05, .05), y: py - (1 - u) * (1 - u) * 5.5 * sc, z: pz, vy: .6, life: .32, size: .42 * sc, glyph: 'spark', r: 2.2, gg: 1.8, b: 1.1, add: 1, delay: u * rise, rot: rand(TAU) }); }
    FX.emit({ x: px, y: py, z: pz, life: .3, size: 5 * sc, glyph: 'dot', r: hue[0], gg: hue[1], b: hue[2], a: .14, add: 1, delay: rise, fadeIn: .15 });
    const hue2 = kind === 2 ? pick([[2.6, 2.3, 1.8], [2.7, .7, 1.4], [.6, 2.4, 2.1]]) : hue;
    for (let i = 0; i < count; i++) {
      const a = rand(TAU), w = rand(-1, 1), q = Math.sqrt(1 - w * w);
      let dx = Math.cos(a) * q, dy = w, dz = Math.sin(a) * q, v = speed * rand(.82, 1.05), g = -1.3, drag = 1.55, life = rand(1.15, 1.6), c = i % 2 ? hue2 : hue;
      if (kind === 1) { dx = Math.cos(i / count * TAU); dy = Math.sin(i / count * TAU); dz = rand(-.15, .15); v = speed * .95; }       // a ring
      if (kind === 3) { g = -2.6; drag = 1.1; life = rand(1.6, 2.1); c = [2.6, 1.7, .55]; v *= .8; }                                   // a golden willow
      FX.emit({ x: px, y: py, z: pz, vx: dx * v, vy: dy * v + .5, vz: dz * v * .6, g, drag, life, size: rand(.5, .85) * sc * D / 44, glyph: 'spark', r: c[0], gg: c[1], b: c[2], add: 1, delay: rise, rot: rand(TAU), spin: rand(-3, 3), fadeIn: .04 });
    }
    if (kind === 3 && !calm) for (let i = 0; i < 8; i++) { const a = rand(TAU), r = rand(1.2, 2.6) * sc; FX.emit({ x: px + Math.cos(a) * r, y: py + Math.sin(a) * r * .7 - .8, z: pz, life: .3, size: .5 * sc, glyph: 'star', r: 2.6, gg: 2.4, b: 2, add: 1, delay: rise + rand(.7, 1.3), rot: rand(TAU) }); }
    return { t: at + rise, c: new THREE.Vector3(hue[0], hue[1], hue[2]) };
  }

  use(false);
  aim(true);
  return C;
}
