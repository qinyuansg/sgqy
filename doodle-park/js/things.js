// Picture answers as things you can almost touch: a chunky crayon, n clay marbles, a letter, a friend, one of the reading-sheet tiles.
import * as THREE from 'three';
import { clay } from './mat.js';
import { Kit, OUT, keep } from './kit.js';
import { PROP } from './props.js';
import { load, piece } from './pack.js';
import { loadFriend, Friend, IDS } from './friend.js';
import { HEX } from './levels.js';
import { remember } from './again.js';
const { PI } = Math, INK = 0x33304a, G = {};
const geo = (k, f) => G[k] ||= (() => { const q = new Kit(); f(q); return keep(q.geo()); })();
const mesh = g => { const m = new THREE.Mesh(g, clay()); m.castShadow = m.receiveShadow = true; return m; };
const TILE = { nose: 'nose', nail: 'nail', nest: 'nest', needle: 'needle', nine: 'nine', frog: 'frog', ball: 'egg', dinoc: 'sauropod' };
const SPOT = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[0, .95], [-1, -.75], [1, -.75]], 4: [[-1, .95], [1, .95], [-1, -.95], [1, -.95]], 5: [[-1.15, 1.1], [1.15, 1.1], [0, 0], [-1.15, -1.1], [1.15, -1.1]] };
const LET = {
  Z: k => k.cap(.17, .95, 0, .62, 0, INK, { axis: 'x' }).cap(.17, 1.45, 0, 0, 0, INK, { rz: -.69 }).cap(.17, .95, 0, -.62, 0, INK, { axis: 'x' }),
  N: k => { for (const x of [-.5, .5]) k.cap(.17, 1.22, x, 0, 0, INK); k.cap(.17, 1.5, 0, 0, 0, INK, { rz: .69 }); },
  O: k => k.tor(.58, .17, 0, 0, 0, 0x8d88a8, { sy: 1.12, su: 34, seg: 12 }), A: k => { for (const s of [-1, 1]) k.cap(.17, 1.32, s * .32, 0, 0, 0x8d88a8, { rz: s * .45 }); k.cap(.14, .5, 0, -.2, 0, 0x8d88a8, { axis: 'x' }); },
};
export const face = (k, m, x = 0, y = 0, z = 0, r = .74) => k.at(x, y, z, { s: r / .74 }, q => {
  q.ball(.74, 0, 0, 0, { happy: 0xffd23f, sad: 0x7cc0f5, wow: 0xffa24a, calm: 0x9be08a, angry: 0xf2705c }[m], { sz: .62, seg: 24, gl: .4 }); const Z = (a, b) => .74 * .62 * Math.sqrt(Math.max(.05, 1 - (a * a + b * b) / .5476)); for (const s of [-1, 1]) m === 'happy' || m === 'calm' ? q.tor(.1, .034, s * .26, .12, Z(.26, .14), INK, { arc: PI, su: 10, seg: 6 }) : q.ball(m === 'wow' ? .13 : .095, s * .26, .14, Z(.26, .14) - .03, INK, { sz: .5, seg: 10, gl: .8 });
  if (m === 'happy') q.tor(.27, .042, 0, -.09, Z(0, -.2) + .015, INK, { arc: PI, rz: PI, su: 16, seg: 6 }); if (m === 'calm') q.tor(.18, .038, 0, -.14, Z(0, -.2) + .015, INK, { arc: PI, rz: PI, su: 14, seg: 6 }); if (m === 'sad') q.tor(.2, .042, 0, -.42, Z(0, -.3) + .01, INK, { arc: PI, su: 14, seg: 6 }).puff(OUT.drop(.12), .06, -.3, -.12, Z(.3, -.12) + .03, 0xffffff, { seg: 14, gl: .8 }); if (m === 'wow') q.ball(.15, 0, -.27, Z(0, -.27) - .03, 0x8c2440, { sz: .5, sy: 1.25, seg: 12 }); if (m === 'angry') { q.cap(.036, .3, 0, -.28, Z(0, -.28) + .01, INK, { axis: 'x' }); for (const s of [-1, 1]) q.cap(.036, .2, s * .27, .34, Z(.27, .34) + .015, INK, { rz: PI / 2 + s * .5 }); } for (const s of [-1, 1]) q.ball(.09, s * .44, -.1, Z(.44, -.1) - .02, 0xff8f86, { sz: .4, seg: 8, noao: 1 });
});
const MAKE = {
  heart: k => k.heart(.86, .3, 0, 0, 0, 0xf2475f, { gl: .5 }), star: k => k.star(.95, .3, 0, 0, 0, 0xffc53a, { gl: .5 }), flower: k => k.puff(OUT.flower(.88, 5, .34), .24, 0, 0, 0, 0xff8a3d).ball(.27, 0, 0, .2, 0xffe27a, { sz: .6 }),
  circle: k => k.cyl(.8, .36, 0, 0, 0, 0x3d9bf0, { axis: 'z', seg: 34, r: .13 }), square: k => k.box(1.42, 1.42, .38, 0, 0, 0, 0xf2574a, { r: .13 }), triangle: k => k.puff(a => .56 / Math.max(.5, Math.cos((a % (PI * 2 / 3)) - PI / 3)), .24, 0, -.18, 0, 0x4fc06a, { seg: 60, pw: 6 }),
  go: k => light(k, 0), stop: k => light(k, 1), happy: k => face(k, 'happy'), sad: k => face(k, 'sad'), wow: k => face(k, 'wow'), calm: k => face(k, 'calm'), angry: k => face(k, 'angry'),
  big: k => k.at(0, -.86, 0, { s: 1.38 }, q => PROP.egg(0xffe9c4, 0xff8a5a)(q)), small: k => k.at(0, -.78, 0, { s: .6 }, q => PROP.egg(0xffe9c4, 0xff8a5a)(q)),
};
function light(k, stop) { k.box(.86, 1.72, .42, 0, 0, 0, INK, { r: .24 }); [[0xf2453d, .4, stop], [0x3fd062, -.4, !stop]].forEach(([c, y, on]) => { k.ball(.3, 0, y, .2, on ? c : 0x6a6780, { sz: .5, seg: 18, glow: on ? 1 : 0 }); if (on) k.tor(.36, .045, 0, y, .22, 0xffffff, { su: 26, seg: 6 }); }); }
const crayon = c => k => k.at(0, 0, 0, { rz: -.5 }, q => q.cyl(.31, 1.22, 0, -.2, 0, c, { seg: 16, r: .05, cap: 0xffffff }).cyl(.33, .74, 0, -.2, 0, 0xfffdf4, { seg: 16, r: .03, paint: (x, y) => Math.abs(Math.abs(y) - .24) < .05 ? c : null }).cyl(.27, .12, 0, .46, 0, c, { seg: 16, r: .04 }).cone(.24, .42, 0, .7, 0, c, { seg: 16, top: .34 }));
/** Load what these answers need. */
export const need = keys => Promise.all([...new Set(keys)].map(k => TILE[k] ? load('s_tiles') : IDS.includes(k) ? loadFriend(k) : 0));
/** A picture answer about 1.7 units tall, centred on its middle. userData.items: parts that can be counted. */
export function thing(k) {
  const o = new THREE.Group(); o.userData.key = k; let m;
  if (HEX[k]) m = mesh(geo(k, crayon(HEX[k])));
  else if (/^n[1-5]$/.test(k)) { const n = +k[1], s = n === 1 ? .46 : n < 4 ? .34 : .29; o.userData.items = SPOT[n].map(([x, y]) => { const b = mesh(geo('apple', q => q.ball(1, 0, 0, 0, 0xf2574a, { seg: 18, sy: .92, gl: .6 }).tube([[0, .8, 0], [.06, 1.1, 0], [.16, 1.32, 0]], .07, 0x7a4a2c).puff(OUT.drop(.3), .06, .38, 1.16, 0, 0x4fb05c, { rz: -1.2, seg: 14 }))); b.scale.setScalar(s); b.position.set(x * .5, y * .5 - .04, 0); o.add(b); return b; }); return o; }
  else if (LET[k]) m = mesh(geo('L' + k, LET[k]));
  else if (TILE[k]) { m = piece('s_tiles', TILE[k]); m.scale.setScalar(2.75); }
  else if (IDS.includes(k)) { const f = new Friend(k), tall = { cloud: 1.15, sun: 1.5, glove: 1.5, teapot: 1.4, dino: 1.3, rocket: 1.9 }[k] || 1.75; f.setSize(tall / f.height); f.o.position.y = -tall / 2; o.userData.friend = f; o.add(f.o); return o; }
  else m = mesh(geo(k, MAKE[k]));
  o.add(m); return o;
}
export const isThing = k => !!(HEX[k] || /^n[1-5]$/.test(k) || LET[k] || TILE[k] || IDS.includes(k) || MAKE[k]);
// ---- little pictures for the page: any object, photographed with the same light ----
const LUT = Uint8Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); });
let S, C, RT; export function photo(R, o, w, h, { size = 2.1, yaw = 0, pitch = .1, y = 0 } = {}) {
  if (!S) { S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xeaf6ff, 0xf6d9b6, 2.5)); const d = new THREE.DirectionalLight(0xfff0d6, 2.5); d.position.set(-3, 6, 6); S.add(d); C = new THREE.PerspectiveCamera(20, 1, .1, 60); }
  const d = Math.min(2, window.devicePixelRatio || 1) * 2, W = Math.round(w * d), H = Math.round(h * d), keep = o.parent, A = [R.getRenderTarget(), R.shadowMap.autoUpdate, new THREE.Color(), R.getClearAlpha()]; R.getClearColor(A[2]); RT = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace }); RT.isXRRenderTarget = true;
  const D = size / 2 / Math.tan(PI / 18) * Math.max(1, h / w); C.aspect = w / h; C.updateProjectionMatrix(); C.position.set(Math.sin(yaw) * D, y + Math.sin(pitch) * D, Math.cos(yaw) * Math.cos(pitch) * D); C.lookAt(0, y, 0); S.add(o); const bend = photo.U.uBend.value.x; photo.U.uBend.value.x = 0; const px = new Uint8Array(W * H * 4);
  try { R.shadowMap.autoUpdate = false; R.setRenderTarget(RT); R.setClearColor(0, 0); R.clear(); R.render(S, C); R.readRenderTargetPixels(RT, 0, 0, W, H, px); } finally { R.setRenderTarget(A[0]); R.setClearColor(A[2], A[3]); R.shadowMap.autoUpdate = A[1]; photo.U.uBend.value.x = bend; S.remove(o); keep?.add(o); RT.dispose(); }
  for (let i = 0; i < px.length; i++) if ((i & 3) !== 3) px[i] = LUT[px[i]];   // the target encodes once more than the screen does
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let q = 0; q < H; q++) im.data.set(px.subarray((H - 1 - q) * W * 4, (H - q) * W * 4), q * W * 4); for (let i = 0; i < im.data.length; i += 4) { const a = im.data[i + 3]; if (a && a < 255) { im.data[i] = Math.min(255, im.data[i] * 255 / a); im.data[i + 1] = Math.min(255, im.data[i + 1] * 255 / a); im.data[i + 2] = Math.min(255, im.data[i + 2] * 255 / a); } } g.putImageData(im, 0, 0); { const b = document.createElement('canvas'); b.width = W / 2; b.height = H / 2; const q = b.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, W / 2, H / 2); c.width = W / 2; c.height = H / 2; g.drawImage(b, 0, 0); } c.style.width = w + 'px'; c.style.height = h + 'px'; return remember(c);
}
import { U } from './mat.js'; photo.U = U;
