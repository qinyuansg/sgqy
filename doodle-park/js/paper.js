// The ten original drawings. When a friend climbs out, its paper keeps a pale, dotted hole.
import * as THREE from 'three';
import { META } from './meta.js';
import { again } from './again.js';
const img = {}, set = {};
export const src = (kind, n) => `assets/${kind}/${n}.${kind === 'mask' ? 'webp' : 'jpg'}`;
export const loadImg = (kind, n) => img[kind + n] ||= new Promise(r => { const im = new Image(); im.onload = () => { img[kind + n].v = im; r(im); }; im.onerror = () => { img[kind + n].v = im; console.warn('missing', kind, n); r(im); }; im.src = src(kind, n); });
export const image = (kind, n) => img[kind + n]?.v;
export const loadPaper = L => Promise.all([loadImg('paper', L.paper), ...L.parts.map(n => loadImg('mask', n))]);
const tex = c => { const t = c.getContext ? new THREE.CanvasTexture(c) : new THREE.Texture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
const tint = (im, c) => { const m = document.createElement('canvas'); m.width = im.width; m.height = im.height; const q = m.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, m.width, m.height); return m; }, ring = r => Array.from({ length: 10 }, (_, i) => [Math.cos(i * .628) * r, Math.sin(i * .628) * r]);
const ROT = { rocket: 26 * Math.PI / 180, flame: 26 * Math.PI / 180, gir_body: Math.PI / 2 };
// The seven squares pasted on the giraffe's page. They leave the paper together with it, as its neck.
const NECK = [[.395, .817, .514, .722, .612, .787, .503, .879], [.352, .665, .487, .723, .392, .818, .257, .759], [.554, .725, .702, .766, .637, .867, .488, .827], [.244, .435, .410, .445, .389, .579, .227, .568], [.576, .468, .714, .420, .796, .518, .647, .575], [.416, .587, .543, .520, .632, .608, .505, .679], [.174, .587, .331, .576, .349, .687, .193, .699]];
const holes = {};
again(() => { for (const k in holes) delete holes[k]; for (const { L, empty } of Object.values(set)) { empty.image = hole(image('paper', L.paper), L.parts); empty.needsUpdate = true; } });
/** The small picture of a drawing after its friend has climbed out. */
export const holeOf = (L, kind) => holes[L.id + kind] ||= hole(image(kind, L.paper), L.parts);
function hole(im, parts) {
  const W = im.width, H = im.height, E = Math.max(W, H) / 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, 0, 0); if (!parts.length) return c;
  if (parts.includes('gir_body')) for (const q of NECK) { g.beginPath(); for (let i = 0; i < 8; i += 2) g.lineTo(q[i] * W, q[i + 1] * H); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 8 * E; g.strokeStyle = '#8fa3b8'; g.stroke(); g.fillStyle = '#fffaf0'; g.fill(); }
  for (const n of parts) {
    const s = image('mask', n); if (!s || !s.width || !META.place[n]) continue; const [x, y, w, h] = META.place[n].map((v, i) => v * (i % 2 ? H : W)), a = tint(s, n === 'snow' ? '#ffffff' : '#8fa3b8'), b = tint(s, n === 'snow' ? '#5b6b95' : '#fffaf0'), rot = ROT[n];
    if (rot) { const k = n === 'gir_body' ? w / s.height : w / (s.width * Math.cos(rot) + s.height * Math.sin(rot)); g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(n === 'gir_body' ? -rot : rot); g.scale(k, k); for (const [p, q] of ring(5 * E / k)) g.drawImage(a, -s.width / 2 + p, -s.height / 2 + q); g.drawImage(b, -s.width / 2, -s.height / 2); g.restore(); } else { for (const [p, q] of ring(4 * E)) g.drawImage(a, x + p, y + q, w, h); g.drawImage(b, x, y, w, h); }
  } return c;
}
/** { tex, empty, w, h, at: centre of the friend (0..1), fh: its height as a share of the paper } */
const used = [];
export function paperTex(L) {
  // only the last few big pictures stay on the graphics card
  const at = used.indexOf(L.id); if (at >= 0) used.splice(at, 1); used.push(L.id); while (used.length > 4) { const k = used.shift(), q = set[k]; q?.tex.dispose(); q?.empty.dispose(); delete set[k]; }
  return set[L.id] ||= (() => { const im = image('paper', L.paper), P = L.parts.map(n => META.place[n]).filter(Boolean); let at = [.5, .46], fh = .42; if (P.length) { const x0 = Math.min(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), x1 = Math.max(...P.map(p => p[0] + p[2])), y1 = Math.max(...P.map(p => p[1] + p[3])); at = [(x0 + x1) / 2, (y0 + y1) / 2]; fh = y1 - y0; } return { L, tex: tex(im), empty: tex(hole(im, L.parts)), w: im.width || 7, h: im.height || 10, at, fh }; })();
}
