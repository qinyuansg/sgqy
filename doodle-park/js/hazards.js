// The monkey's crayon strokes. Each one is announced early, travels down the lane and lands on a drum beat.
import * as THREE from 'three';
import { canvasTex, glowTex, shadowTex, tex, sticker } from './assets.js';
import { Toy } from './toy.js';
import { lerp, clamp } from './puppet.js';
const { sin, cos, tan, abs, min, max, PI } = Math;
const H = 17;
// ---- Ink: the look of a stroke comes from the level's drawing ----
const inks = {};
function inkTex(k) {
  const id = k.style; if (inks[id]) return inks[id]; if (id === 'rainbow') return inks[id] = canvasTex(64, 256, (g, w, h) => { ['#ff4d4d', '#ff9a2f', '#ffd23f', '#5fce6a', '#45b5ff', '#a86be0'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 6, w, h / 6 + 1); }); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; g.drawImage(tex('rainbow').image, 0, 0, w, h); }, 'repeat'); if (id === 'crepe') { return inks[id] = canvasTex(64, 256, (g) => { for (let y = -64; y < 256; y += 16) { g.fillStyle = (y / 16 & 3) < 2 ? k.c[0] : k.c[1]; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 34); g.lineTo(64, y + 52); g.lineTo(0, y + 18); g.fill(); } g.globalAlpha = .28; for (let i = 0; i < 60; i++) { g.strokeStyle = i % 2 ? '#fff' : '#a33a10'; g.beginPath(); const x = Math.random() * 64; g.moveTo(x, 0); g.lineTo(x + 8, 256); g.stroke(); } }, 'repeat'); }
  return inks[id] = canvasTex(64, 256, (g, w, h) => {
    const [a, b] = k.c; g.fillStyle = a; g.fillRect(0, 0, w, h);
    if (id === 'stripe') { g.fillStyle = b; for (let y = 0; y < h; y += 32) { g.beginPath(); if (y / 32 & 1) { g.moveTo(0, y); g.lineTo(58, y + 12); g.lineTo(0, y + 24); } else { g.moveTo(64, y); g.lineTo(6, y + 12); g.lineTo(64, y + 24); } g.fill(); } }
    if (id === 'straw') { for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, y, w, 7); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(12, 0, 10, h); }
    if (id === 'dab') { for (let i = 0; i < 260; i++) { g.fillStyle = i % 3 ? b : '#0f5f3c'; g.globalAlpha = .6; g.fillRect(Math.random() * w, Math.random() * h, 5, 4); } }
    if (id === 'square') { for (let y = 0; y < h; y += 64) { g.fillStyle = b; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(6, y + 6, 20, 5); } }
    if (id === 'tea') { g.fillStyle = b; for (let y = 0; y < h; y += 64) { g.beginPath(); g.arc(20, y + 26, 13, 0, 7); g.arc(44, y + 26, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(8, y + 31); g.lineTo(32, y + 58); g.lineTo(56, y + 31); g.fill(); } }
    if (id === 'fork') { g.strokeStyle = '#7fc4ff'; g.lineWidth = 3; for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y + 22); g.stroke(); } }
    if (id === 'flame') { for (let x = 0; x < w; x += 16) { g.fillStyle = x / 16 & 1 ? '#ff7a3a' : '#e3271c'; g.fillRect(x, 0, 13, h); } g.fillStyle = b; g.globalAlpha = .7; g.fillRect(26, 0, 10, h); }
    if (id === 'dotted') { g.fillStyle = '#fff'; for (let y = 6; y < h; y += 32) { g.beginPath(); g.roundRect(18, y, 28, 18, 8); g.fill(); } }
  }, 'repeat');
}
let ribbon, fade; const ribbonGlow = () => ribbon ||= canvasTex(64, 4, (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }), fadeTex = () => fade ||= canvasTex(64, 64, (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const flat = (w, d, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); q.rotation.x = -PI / 2; return q; };

class Beam {
  constructor() {
    const g = this.g = new THREE.Group(), t = this.tilt = new THREE.Group(); g.add(t); const geo = new THREE.PlaneGeometry(1, H); geo.translate(0, H / 2, 0);
    this.strip = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.edge = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x1d1b22, side: THREE.DoubleSide })); this.edge.position.z = -.03; this.glow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...add, map: ribbonGlow() })); this.glow.position.z = -.06;
    const sg = new THREE.PlaneGeometry(6, H); sg.translate(-3, H / 2, 0); sg.rotateY(PI / 2); this.sheet = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ ...add, map: fadeTex(), opacity: .2 })); this.sheet.scale.z = 1; t.add(this.sheet, this.glow, this.edge, this.strip);
    this.floor = flat(.16, 5, new THREE.MeshBasicMaterial({ ...add })); this.floor.position.set(0, .05, -2.4); g.add(this.floor); g.visible = false; g.traverse(o => o.frustumCulled = false);
  }
  set(ink, mul = 1) { this.strip.material.map = inkTex(ink); this.strip.material.needsUpdate = true; for (const m of [this.glow, this.sheet, this.floor]) m.material.color.set(ink.glow); this.mul = mul; }
}
export class Hazards {
  constructor(scene, L, fx) {
    this.L = L; this.gl = L.night ? 1 : .55; this.busy = 1; this.fx = fx; this.g = new THREE.Group(); scene.add(this.g); this.live = []; this.beams = Array.from({ length: 26 }, () => { const b = new Beam(); this.g.add(b.g); return b; }); this.marks = Array.from({ length: 26 }, () => { const m = flat(1, 1, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; m.position.y = .045; this.g.add(m); return m; }); this.free = this.beams.slice(); this.fm = this.marks.slice(); this.splats = []; this.z0 = -20;
  }
  mark() { const m = this.fm.pop(); if (m) { m.visible = true; m.rotation.z = 0; } return m; }
  // --- spawners: every hazard has T (seconds until it reaches the player) ---
  beam(x, tilt, T, o = {}) { const b = this.free.pop(); if (!b) return; b.set(o.ink || this.L.ink); const m = this.mark(); if (m) { m.material.map = ribbonGlow(); m.material.color.set(o.hot ? 0xff3b3b : 0xff7a2a); m.scale.set(1.0, 7, 1); m.position.set(x, .045, -.4); m.material.needsUpdate = true; } b.g.visible = true; b.g.position.set(x, 0, this.z0); this.live.push({ k: 'beam', b, m, x, tilt, T, t: 0, spin: o.spin || 0 }); }
  drop(x, T, kind) { let o; const c = [0xf23d3d, 0xffd23f, 0x2f8fe8, 0x3dab57, 0xb57be0, 0xff9db0][Math.random() * 6 | 0]; if (kind === 'straw') o = new Toy().cyl(.52, 3.0, 0, 1.5, 0, c, { seg: 12, cap: 0x3a2a35 }).cyl(.54, .22, 0, .5, 0, 0xffffff, { seg: 12, line: 0 }).cyl(.54, .22, 0, 1.1, 0, 0xffffff, { seg: 12, line: 0 }).cyl(.54, .22, 0, 1.7, 0, 0xffffff, { seg: 12, line: 0 }).build(); else o = new Toy().cyl(.8, .7, 0, .5, 0, 0x1f8a5b, { seg: 14, cap: 0x9cff8a }).cyl(.3, .9, 0, 1.2, 0, 0xf9d9a8, { seg: 10 }).build(); this.g.add(o); const m = this.mark(); if (m) { m.material.map = shadowTex(); m.material.color.set(0xffffff); m.position.set(x, .05, 0); m.scale.setScalar(.2); m.material.opacity = 1; m.material.needsUpdate = true; } const ring = flat(1, 1, new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, depthWrite: false, color: c })); ring.position.set(x, .06, 0); this.g.add(ring); this.live.push({ k: 'drop', o, m, ring, x, r: kind === 'straw' ? .55 : .85, T, t: 0, c, kind }); }
  wall(gx, gw, T) { const g = new THREE.Group(), C = [0xffdf50, 0xea4b17, 0xf9a044]; const tiles = []; for (let i = 0; i < 7; i++) { const x = (i - 3) * .93; if (abs(x - gx) < gw / 2) continue; const m = new Toy().box(.88, .88, .5, 0, .46, 0, C[(i * 2 + 1) % 3]).build(); m.position.set(x, 0, 0); g.add(m); const m2 = new Toy().box(.88, .88, .5, 0, .46, 0, C[(i + 2) % 3]).build(); if (i % 2) { m2.position.set(x, .92, 0); m2.rotation.z = .06 * (i - 3); g.add(m2); } tiles.push(m, m2); } this.g.add(g); this.live.push({ k: 'wall', o: g, gx, gw, T, t: 0, tiles, x: gx }); }
  roll(x, T, spr) { const t = sticker(spr, 8), a = t.userData.w / t.userData.h, h = spr === 'snow' ? 2.5 : 1.9, o = new THREE.Group(), m0 = new THREE.Mesh(new THREE.PlaneGeometry(h * a, h), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide })), m1 = new THREE.Mesh(m0.geometry, new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, color: 0x9a8a8a, side: THREE.DoubleSide })); m1.position.z = -.12; const w = new THREE.Group(); w.add(m0, m1); w.position.y = h * .46; o.add(w); const sh = flat(1.9, 1, new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false })); sh.position.y = .04; o.add(sh); this.g.add(o); const m = this.mark(); if (m) { m.material.map = ringTex(); m.material.color.set(0xff5a4a); m.position.set(x, .05, 0); m.scale.set(2, 2, 1); m.material.needsUpdate = true; } this.live.push({ k: 'roll', o, w, m, x, r: .72, T, t: 0, ph: Math.random() < .5 ? 1 : -1, amp: 1.5 }); }
  star(x, T, spr = 'st_star_yel', h = .85) { const t = sticker(spr, 8), a = t.userData.w / t.userData.h, o = new THREE.Mesh(new THREE.PlaneGeometry(h * a, h), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide })); o.castShadow = true; this.g.add(o); this.live.push({ k: 'star', o, x, T, t: 0, spr }); }
  square(x, T) { const o = new Toy().box(.6, .6, .12, 0, 0, 0, [0xffdf50, 0xea4b17, 0xf9a044][Math.random() * 3 | 0]).build(); this.g.add(o); this.live.push({ k: 'star', o, x, T, t: 0, sq: true }); }
  zAt(h) { const u = h.t / h.T; return u < 1 ? lerp(this.z0, 0, u) : (h.t - h.T) * (-this.z0 / h.T); }
  clear() { for (const h of this.live) this.kill(h); this.live.length = 0; }
  kill(h) { if (h.b) { h.b.g.visible = false; this.free.push(h.b); } if (h.m) { h.m.visible = false; this.fm.push(h.m); } if (h.o) { this.g.remove(h.o); h.o.traverse(q => { q.geometry?.dispose(); }); } if (h.ring) { this.g.remove(h.ring); h.ring.geometry.dispose(); } }
  // Calls cb(h) once at the moment a hazard meets the player line.
  update(dt, time, cb) {
    this.busy = lerp(this.busy, this.storm ? .42 : 1, min(1, dt * 4)); const G = this.gl * this.busy;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const h = this.live[i]; h.t += dt; const u = h.t / h.T, z = this.zAt(h), arrive = !h.done && u >= 1; if (arrive) { h.done = true; cb(h); }
      const v = clamp(u);
      if (h.k === 'beam') {
        const b = h.b, w = (u < 1 ? lerp(.07, .26, v ** 2) : .42) * b.mul, ang = h.tilt + h.spin * (1 - v) * PI; b.g.position.z = z; b.tilt.rotation.z = -ang; b.strip.scale.x = w; b.edge.scale.x = w + .1; b.strip.material.map.repeat.y = 5; const fl = u < 1 ? .55 + .25 * sin(time * 14) * v : this.L.night ? 1.4 : 1; b.glow.scale.x = w * (u < 1 ? 5 : 9); b.glow.material.opacity = min(1, fl) * G; b.sheet.material.opacity = (u < 1 ? .05 + .16 * v : .3 * max(0, 1 - (u - 1) * 6)) * G * G; b.floor.material.opacity = .9 * G; b.floor.scale.x = 1 + v * 2;
        if (h.m) { h.m.material.opacity = u < 1 ? (.18 + .5 * v) * (.65 + .35 * sin(h.t * (7 + v * 4))) : 0; h.m.scale.x = lerp(.5, 1.0, v); } if (z > 7) { this.kill(h); this.live.splice(i, 1); }
      } else if (h.k === 'drop') {
        const y = u < 1 ? (1 - max(0, (u - .72) / .28) ** 1.4) * 13 : 0; h.o.position.set(h.x, u < .3 ? 30 : y, 0); h.o.rotation.y = time * 2; if (h.m) { h.m.scale.setScalar(lerp(.6, h.r * 3.1, v)); h.m.material.opacity = .35 + .65 * v; } const rs = lerp(h.r * 5.2, h.r * 2.3, v); h.ring.scale.set(rs, rs, 1); h.ring.material.opacity = u < 1 ? .35 + .65 * v : 0; if (u > 1) { const q = min(1, (h.t - h.T) * 4); h.o.scale.set(1 + q * .3 * (1 - q), 1 - q * .25 * (1 - q) * 4, 1 + q * .3 * (1 - q)); h.o.position.z = (h.t - h.T) * 9; if (h.m) { h.m.position.z = h.o.position.z; h.m.material.opacity = .6; } } if (h.o.position.z > 7) { this.kill(h); this.live.splice(i, 1); }
      } else if (h.k === 'wall') { h.o.position.z = z; h.o.position.y = max(0, .3 - h.t) * 6; h.o.children.forEach((c, j) => { if (!c.userData.v) c.rotation.y = sin(time * 6 + j) * .07; else { c.userData.v.y -= 16 * dt; c.position.addScaledVector(c.userData.v, dt); c.rotation.x += dt * 6; c.rotation.z += dt * 5; } }); if (z > 7) { this.kill(h); this.live.splice(i, 1); }
      } else if (h.k === 'roll') { const off = sin((1 - v) * PI * 2.5) * h.amp * h.ph * min(1, (1 - v) * 3); h.o.position.set(h.x + off, abs(sin(time * 7)) * .22, z); h.w.rotation.z = -time * 5 * h.ph; if (h.m) h.m.material.opacity = u < 1 ? .25 + .5 * v * (.6 + .4 * sin(time * 14)) : 0; if (z > 7) { this.kill(h); this.live.splice(i, 1); }
      } else if (h.k === 'star') { h.o.position.set(h.x, 1.05 + sin(time * 5 + h.T) * .13, z); h.o.rotation.y = sin(time * 3.5 + h.T * 2) * .5; h.o.rotation.z = sin(time * 2 + h.T) * .15; if (h.got) { h.g = (h.g || 0) + dt * 6; h.o.scale.setScalar(max(0, 1 - h.g)); h.o.position.y += h.g * 1.6; } if (z > 5 || h.g > 1) { this.kill(h); this.live.splice(i, 1); } }
    }
  }
}
let rt; const ringTex = () => rt ||= canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 11; g.setLineDash([22, 12]); g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); });
