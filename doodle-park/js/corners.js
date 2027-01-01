// Small quiet places on the studio island: breathe with the cloud, move with a friend, paint the monkey, meet the friend you drew.
import * as THREE from 'three';
import { byId } from './levels.js';
import { IDS, PAINT, wearPaint } from './friend.js';
import { palMesh } from './pal.js';
import { photo, thing } from './things.js';
import { save, me, persist, note } from './save.js';
import * as A from './audio.js';
import * as UI from './ui.js';
import { remember } from './again.js';
const { min, max, PI, random, hypot } = Math;
export const PENS = ['#f2453d', '#ff8a2e', '#ffc92e', '#46b85a', '#2f8df0', '#8b52cf', '#ff7fae', '#7a4a2c', '#3a3550', '#6fd3e8', '#b7dd4a', '#ffffff'];
export const pensOpen = () => min(PENS.length, 6 + Math.floor(save.jar / 25));
let now = null; export const stop = () => { now?.end?.(); now = null; };
const begin = (hub, n, shot = 'nook') => { stop(); hub.enterNook(n); hub.shot(shot, true); UI.tray(''); UI.breath(''); UI.show('scene'); const me_ = now = {}; return { set end(f) { me_.end = f; }, get on() { return now === me_; } }; };

/** Four slow breaths. The cloud grows while air comes in and shrinks while it goes out. */
export async function quiet(hub, done) {
  const s = begin(hub, 'quiet'); const f = await hub.actor('cloud', 1.9, 1.1); if (!s.on) return; f.look(0, 0); A.music(null); note('calm'); await A.talk(['br0'], 2.2);
  for (let i = 0; i < 4 && s.on; i++) for (const [k, word, clip, t] of [[1, '吸气', 'br_in', 4], [0, '呼气', 'br_out', 5]]) { hub.breath = k; UI.breath(word); A.fx.breeze(k); if (i < 2) A.talk([clip], .1); await hub.wait(t); if (!s.on) return; }
  if (!s.on) return; UI.breath('真舒服'); f.act('love').setMood('happy', 4); await A.talk(['br_end'], 3.2); if (s.on) { await hub.wait(.6); s.on && done(); }
}
// What the friend shows while the voice says it.
const MOVE = { sun: 'stretch', zebra: 'hop', cloud: 'wave', dino: 'hop', giraffe: 'stretch', teapot: 'shy', snow: 'spin', rocket: 'hop', glove: 'wave', monkey: 'cheer' };
/** Stand up and copy the friend, five times. Nobody checks, nobody fails. */
export async function move(hub, id, done) {
  const s = begin(hub, 'move'); const f = await hub.actor(id, id === 'cloud' ? 1.5 : 1.35, id === 'cloud' ? 1 : 0); if (!s.on) return; f.setMood('happy', 40); f.act('wave'); await A.talk(['moveit', 'b_' + id], 1.6); if (!s.on) return; UI.breath(byId(id).move);
  for (let i = 1; i <= 5 && s.on; i++) { f.act(MOVE[id], 1.15); A.fx.key(i); A.say('c' + i, 2); if (id === 'dino') hub.kick = 1; await hub.wait(1.35); } if (!s.on) return;
  UI.breath(''); f.act('cheer'); hub.fx.burst('paper', 0, 3, 1, 34, { spread: 4, up: 5 }); A.fx.right(); await A.talk(['moved'], 1.6); note('move', id); if (s.on) { await hub.wait(.5); s.on && done(); }
}
/** Crayons and stickers straight onto the clay face. The monkey keeps it on in every ride. */
export async function makeup(hub, R, after) {
  const s = begin(hub, 'makeup', 'face'), p = me(), f = await hub.actor('monkey', 2.0, -1.25); if (!s.on) return; await wearPaint(save.paint, true); A.talk(['paint'], .3); f.look(0, 0); const cv = PAINT.canvas, g = cv.getContext('2d'), S = ['heart', 'star', 'flower', ...IDS.filter(i => p.stars[i] && i !== 'monkey')], pic = {}; let tool = PENS[0], last = null, any = 0, dirty = false;
  const t = UI.tray(`<div class="pens">${PENS.slice(0, pensOpen()).map((c, i) => `<button data-c="${c}" style="--c:${c}" class="${i ? '' : 'on'}" aria-label="蜡笔 ${i + 1}"></button>`).join('')}<button data-bin class="binb" aria-label="擦掉重画">${UI.ic('bin')}</button></div><div class="stk">${S.map(k => `<button data-s="${k}" aria-label="贴纸"></button>`).join('')}</div>`);
  for (const b of t.querySelectorAll('[data-s]')) { const k = b.dataset.s, o = thing(k); o.userData.friend?.setMood('happy', 9).update(.02, {}); pic[k] = photo(R, o, 52, 52, { yaw: .15, size: k === 'rocket' ? 2.3 : 2 }); o.userData.friend?.dispose(); b.append(pic[k]); }
  t.onclick = e => { const b = e.target.closest('button'); if (!b) return; A.unlock(); if ('bin' in b.dataset) { g.clearRect(0, 0, cv.width, cv.height); remember(cv); PAINT.tex.needsUpdate = true; A.fx.slide(); f.act('shake'); dirty = true; return; } A.fx.tap(); t.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); tool = b.dataset.c || b.dataset.s; };
  const ray = new THREE.Raycaster(), v = new THREE.Vector2(), at = (x, y) => { ray.setFromCamera(v.set(x * 2 - 1, 1 - y * 2), hub.cam); const h = ray.intersectObject(f.parts.head, false)[0]; if (!h) return null; const q = f.parts.head.worldToLocal(h.point.clone()); return q.z < -.02 ? null : [(q.x + .791) / 1.582 * cv.width, (1 - (q.y + .297) / 1.235) * cv.height]; };
  const dab = (x, y) => { g.fillStyle = tool; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.globalAlpha = .3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + (random() - .5) * 25, y + (random() - .5) * 25, 1.5 + random() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
  hub.hands = (type, x, y) => { if (type === 'up') { remember(cv); if (last && ++any % 3 === 0) { f.act('love'); A.say('m_hee', 0); } last = null; return; } const q = at(x, y); if (!q) { last = null; return; } if (type === 'down') { if (tool[0] !== '#') { const im = pic[tool], k = 74; g.save(); g.translate(...q); g.rotate((random() - .5) * .5); g.drawImage(im, -k / 2, -k / 2, k, k); g.restore(); A.fx.glue(); f.act('hop', .4); last = null; any++; } else { dab(...q); last = q; A.fx.wood(); } } else if (last && tool[0] === '#') { const n = max(1, hypot(q[0] - last[0], q[1] - last[1]) / 4); for (let i = 1; i <= n; i++) dab(last[0] + (q[0] - last[0]) * i / n, last[1] + (q[1] - last[1]) * i / n); last = q; } PAINT.tex.needsUpdate = true; dirty = true; };
  s.end = () => { hub.hands = null; t.onclick = null; if (!dirty) return; const px = g.getImageData(0, 0, cv.width, cv.height).data; let some = false; for (let i = 3; i < px.length; i += 64) if (px[i]) { some = true; break; } save.paint = some ? cv.toDataURL('image/png') : null; persist(); wearPaint(save.paint); after?.(some); };
}
/** The drawing gets round, opens its eyes and hops. */
export async function pal(hub, canvas) {
  const s = begin(hub, 'pal'); const small = document.createElement('canvas'); small.width = small.height = 256; small.getContext('2d').drawImage(canvas, 0, 0, 256, 256); const m = await palMesh({ canvas }).catch(() => null); if (!s.on) return; if (!m) return false;
  save.pals.push({ png: small.toDataURL('image/png'), t: Date.now() }); while (save.pals.length > 12) save.pals.shift(); while (!persist() && save.pals.length > 1) save.pals.shift(); note('draw'); hub.stock(); const k = 1.45; hub.np = m; hub.npk = 0; hub.npy = .05; hub.nook.add(m); m.scale.set(k, k, .02); m.position.y = .05; A.fx.up(); await hub.wait(.5);
  await hub.anim(.9, q => { const e = 1 - (1 - q) ** 3; m.scale.set(k * (1 + Math.sin(q * PI * 3) * .06 * (1 - q)), k, k * max(.02, e)); }); if (!s.on) return; hub.npk = 1; A.fx.twinkle(); hub.fx.burst('paper', 0, 3, .8, 30, { spread: 4, up: 5 }); hub.fx.burst('heart', 0, 2, 1, 8, { up: 2.4, g: .2, color: [0xff5f7e, 0xffb3c4] }); await A.talk(['draw_ok', .5, 'draw_name'], 2); return true;
}
