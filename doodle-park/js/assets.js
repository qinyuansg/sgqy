import * as THREE from 'three';
import { META } from './meta.js';
export { META };
const imgs = {}, texs = {};
const url = { spr: n => `assets/spr/${n}.webp`, tex: n => `assets/tex/${n}.jpg`, paper: n => `assets/paper/${n}.jpg` };
function loadImg(kind, n) {
  const k = kind + '/' + n;
  if (imgs[k]) return imgs[k].p;
  const im = new Image(); const p = new Promise(r => { im.onload = () => r(im); im.onerror = () => { console.warn('missing', k); r(im); }; });
  im.src = url[kind](n); imgs[k] = { im, p }; return p;
}
export const image = (kind, n) => imgs[kind + '/' + n]?.im;
export const src = (kind, n) => url[kind](n);
const TEX = ['mat', 'paper', 'crepe', 'cotton', 'dabs', 'crayonblue', 'rainbow', 'foil', 'brown', 'fork', 'card_nose', 'card_nail', 'card_nest', 'card_needle', 'card_nine', 'card_frog', 'card_ball', 'card_dinoc', 'card_Nn'];
export async function preload(onProg) {
  const jobs = [...Object.keys(META.spr).map(n => ['spr', n]), ...TEX.map(n => ['tex', n]), ...Object.keys(META.paper).map(n => ['paper', n])];
  let d = 0; await Promise.all(jobs.map(([k, n]) => loadImg(k, n).then(() => onProg(++d / jobs.length))));
}
let aniso = 4; export const setAniso = a => { aniso = Math.min(8, a); };
function finish(t, repeat) {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = repeat === 'mirror' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  t.needsUpdate = true; return t;
}
export function tex(n, repeat = 'mirror') { const k = 't' + n + repeat; return texs[k] ||= finish(new THREE.Texture(imgs['tex/' + n].im), repeat); }
export function paperTex(n) { return texs['p' + n] ||= finish(new THREE.Texture(imgs['paper/' + n].im)); }
export function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, c); const t = finish(new THREE.CanvasTexture(c), repeat); return t; }
// A die-cut sticker: the drawing's cut-out with a white paper rim.
export function sticker(n, border = 9) {
  const k = 's' + n + border; if (texs[k]) return texs[k];
  const im = imgs['spr/' + n].im, w = im.width || 8, h = im.height || 8;
  const t = canvasTex(w + border * 2, h + border * 2, (g, W, H, c) => {
    if (border) {
      const m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d');
      q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fffdf6'; q.fillRect(0, 0, w, h); const d = tint(im, '#4a4157');
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; g.drawImage(d, border + Math.cos(a) * border * .93, border + Math.sin(a) * border * .93); } for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; g.drawImage(m, border + Math.cos(a) * border * .66, border + Math.sin(a) * border * .66); }
    }
    g.drawImage(im, border, border);
  });
  t.userData = { w: w + border * 2, h: h + border * 2, b: border }; return texs[k] = t;
}
// The paper after its hero jumped out: a pale hole with a dotted line, like the dotted letters on the worksheet.
export function emptyPaper(paper, parts, seed = 0) {
  const k = 'e' + paper; if (texs[k]) return texs[k];
  const im = imgs['paper/' + paper].im, W = im.width, H = im.height;
  return texs[k] = canvasTex(W, H, g => {
    g.drawImage(im, 0, 0);
    for (const n of parts) {
      const [x, y, w, h] = META.place[n].map((v, i) => v * (i % 2 ? H : W)), s = imgs['spr/' + n].im;
      if (n === 'rocket' || n === 'flame' || n === 'gir_body') {
        const rot = n === 'gir_body' ? Math.PI / 2 : 26 * Math.PI / 180, sc = n === 'gir_body' ? w / s.height : (w / (s.width * Math.cos(rot) + s.height * Math.sin(rot)));
        const m = tint(s, '#fffaf0'); g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(n === 'gir_body' ? -rot : rot); g.scale(sc, sc); for (const [a, b] of ring(5 / sc)) g.drawImage(tint(s, '#8fa3b8'), -s.width / 2 + a, -s.height / 2 + b); g.drawImage(m, -s.width / 2, -s.height / 2); g.restore(); continue;
      }
      const m = tint(s, n === 'snow' ? '#5b6b95' : '#fffaf0'), e = tint(s, n === 'snow' ? '#ffffff' : '#8fa3b8');
      for (const [a, b] of ring(4)) g.drawImage(e, x + a, y + b, w, h);
      g.drawImage(m, x, y, w, h);
    }
  });
}
const ring = r => Array.from({ length: 10 }, (_, i) => [Math.cos(i * .628) * r, Math.sin(i * .628) * r]);
function tint(im, c) { const m = document.createElement('canvas'); m.width = im.width; m.height = im.height; const q = m.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, m.width, m.height); return m; }
// Soft round glow and crayon scribble used everywhere.
export const glowTex = () => texs.glow ||= canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export const shadowTex = () => texs.shadow ||= canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(20,20,40,.55)'); r.addColorStop(.6, 'rgba(20,20,40,.28)'); r.addColorStop(1, 'rgba(20,20,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export const crayonTex = () => texs.crayon ||= canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 620; i++) { const x = R() * w, y = R() * h, L = 60 + R() * 190, a = -.95 + (R() - .5) * .5; g.strokeStyle = R() < .55 ? `rgba(120,110,130,${.05 + R() * .1})` : `rgba(255,255,255,${.35 + R() * .5})`; g.lineWidth = 2 + R() * 5; for (const [ox, oy] of [[0, 0], [-w, 0], [0, h], [w, 0], [0, -h]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * L * .5 + (R() - .5) * 8, y + oy + Math.sin(a) * L * .5, x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke(); } }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(255,255,255,${R() * .4})`; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
}, 'repeat');
