// Picture cards for the learning gates, drawn like marker on paper.
import { canvasTex, image } from './assets.js';
import { HEX } from './levels.js';
const cache = {};
const INK = '#1f2a2a';
function scribble(g, c, w, h, seed = 3) { let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = 17; for (let k = 0; k < 2; k++) { g.beginPath(); for (let y = 52; y < h - 46; y += 12) { const q = Math.sin((y - 46) / (h - 92) * Math.PI), a = w / 2 - q * 84 - R() * 8, b = w / 2 + q * 84 + R() * 8; g.lineTo(a, y); g.lineTo(b, y + 5 + R() * 5); } g.stroke(); } }
export function face(g, mood, cx, cy, r) {
  g.save(); g.translate(cx, cy); g.fillStyle = '#ffdf50'; g.strokeStyle = INK; g.lineWidth = r * .09; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
  g.fillStyle = INK; const e = mood === 'wow' ? .17 : .12; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * .36, -r * .2, r * e, 0, 7); g.fill(); }
  g.beginPath(); if (mood === 'happy') { g.arc(0, r * .08, r * .52, .25, Math.PI - .25); g.stroke(); } if (mood === 'sad') { g.arc(0, r * .78, r * .46, Math.PI + .45, -.45); g.stroke(); g.fillStyle = '#4fb5f0'; g.beginPath(); g.ellipse(-r * .42, r * .22, r * .09, r * .16, 0, 0, 7); g.fill(); } if (mood === 'wow') { g.ellipse(0, r * .42, r * .2, r * .27, 0, 0, 7); g.fill(); }
  g.restore();
}
export function drawCard(g, k, w = 256, h = 256) {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  const spr = (n, x, y, H) => { const i = image('spr', n), W = i.width / i.height * H; g.drawImage(i, x - W / 2, y - H / 2, W, H); }, big = (s, c) => { g.fillStyle = c; g.font = '900 190px "ZCOOL KuaiLe","Arial Rounded MT Bold",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2 + 10); };
  const shape = (c, p) => { g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); p(); g.closePath(); g.fill(); g.stroke(); };
  if (HEX[k]) scribble(g, HEX[k], w, h, k.length * 91);
  else if (/^n[1-5]$/.test(k)) { const n = +k[1], P = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[0, -1], [-1, 1], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1.15, -1.1], [1.15, -1.1], [0, 0], [-1.15, 1.1], [1.15, 1.1]] }[n]; for (const [x, y] of P) spr('st_star_yel', w / 2 + x * 56, h / 2 + y * 54, n === 1 ? 130 : 84); }
  else if (k === 'heart') spr('st_heart_red', w / 2, h / 2, 170); else if (k === 'star') spr('st_star_yel', w / 2, h / 2, 180); else if (k === 'flower') spr('st_flower', w / 2, h / 2, 180);
  else if (k === 'big') spr('dino', w / 2, h / 2, 136); else if (k === 'small') spr('dino', w / 2, h / 2 + 30, 46);
  else if (k === 'happy' || k === 'sad' || k === 'wow') face(g, k, w / 2, h / 2, 88);
  else if (k === 'circle') shape('#4fb5f0', () => g.arc(w / 2, h / 2, 82, 0, 7)); else if (k === 'square') shape('#ea4b17', () => g.rect(w / 2 - 76, h / 2 - 76, 152, 152)); else if (k === 'triangle') shape('#6fcf5f', () => { g.moveTo(w / 2, 42); g.lineTo(w - 38, h - 52); g.lineTo(38, h - 52); });
  else if (k === 'go' || k === 'stop') { const c = k === 'go'; g.fillStyle = '#2a2a33'; g.beginPath(); g.roundRect(78, 18, 100, 220, 26); g.fill(); [['#e8352e', 76, !c], ['#3fd062', 180, c]].forEach(([q, y, on]) => { g.fillStyle = on ? q : '#55555f'; g.beginPath(); g.arc(w / 2, y, 40, 0, 7); g.fill(); if (on) { g.strokeStyle = q; g.globalAlpha = .35; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, y, 50, 0, 7); g.stroke(); g.globalAlpha = 1; } }); }
  else if (/^[A-Z]$/.test(k)) big(k, k === 'Z' || k === 'N' ? '#1f1f28' : '#8a8a96');
  else if (['dino', 'cloud', 'sun', 'rocket', 'teapot', 'zebra', 'monkey'].includes(k)) spr(k, w / 2, h / 2, k === 'dino' || k === 'cloud' || k === 'teapot' ? 130 : 190); else if (k === 'giraffe') { spr('gir_head', w / 2, h / 2, 180); }
  else { const i = image('tex', 'card_' + k); if (i) g.drawImage(i, 16, 0, w - 32, h); }
  g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
}
export const cardTex = k => cache[k] ||= canvasTex(256, 256, g => drawCard(g, k));
