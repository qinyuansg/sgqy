// The playground: ten stations side by side. Swipe to walk, tap to wake a drawing. It is also where every victory is celebrated.
import * as THREE from 'three';
import { crayonTex, paperTex, emptyPaper, META } from './assets.js';
import { Hero, damp, clamp, lerp, spritePlane } from './puppet.js';
import { Ride } from './rides.js';
import { Boss } from './boss.js';
import { Toy } from './toy.js';
import { Fx } from './fx.js';
import { skyTex, prop, animateProp, lights, puff, bigWheel, weather } from './world.js';
import { LEVELS } from './levels.js';
import * as A from './audio.js';
import { save, me } from './save.js';
const { sin, cos, abs, min, max, PI, random, round } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0];
const GAP = 9.5; const BR = [0xf25b3a, 0xffd23f, 0x4fb5f0, 0x6fcf5f, 0xb57be0, 0xff9db0];
export class ParkScene {
  constructor() {
    const s = this.scene = new THREE.Scene(); this.t = 0; this.cam = new THREE.PerspectiveCamera(60, 1, .1, 200); this.x = -GAP; this.to = 0; this.vx = 0; this.mode = 'title'; this.cp = V(-GAP, 6, 18); this.cl = V(-GAP, 6, 0); this.li = lights(s, false); this.li.d.shadow.camera.left = -7; this.li.d.shadow.camera.right = 7;
    this.sA = new THREE.Color(LEVELS[0].sky[0]); this.sB = new THREE.Color(LEVELS[0].sky[1]); this.gC = new THREE.Color(LEVELS[0].ground); s.background = this.sA.clone(); s.fog = new THREE.Fog(LEVELS[0].sky[1], 30, 75);
    // sky veil: transparent on top, pale at the horizon, with crayon strokes
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.62, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512); g.lineCap = 'round'; for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${.08 + random() * .16})`; g.lineWidth = 2 + random() * 5; const x = random() * 256, y = random() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + random() * 50, y - 15 - random() * 30); g.stroke(); }
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(190, 120), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, fog: false, depthWrite: false, color: LEVELS[0].sky[1] })); this.veil.position.set(0, 30, -70); this.veil.renderOrder = -5; s.add(this.veil);
    const gt = crayonTex().clone(); gt.repeat.set(34, 14); gt.needsUpdate = true; this.gm = new THREE.MeshLambertMaterial({ map: gt }); const gd = new THREE.Mesh(new THREE.PlaneGeometry(240, 100), this.gm); gd.rotation.x = -PI / 2; gd.position.set(40, -.02, -30); gd.receiveShadow = true; s.add(gd);
    // a foam-mat path joins all rides
    const path = new Toy(); const C = [0xffc4b8, 0xffe9a8, 0xbfe6fb, 0xccf0c0, 0xe4cdf7, 0xffd6e0]; for (let i = -8; i < 11 * 3.4; i++) for (const j of [0, 1]) path.box(2.9, .1, 2.0, i * 3, .03, 5.4 + j * 2.1, C[((i * 2 + j * 3) % 6 + 6) % 6], { line: .02 }); s.add(path.build(false));
    this.fx = new Fx(s, 260); this.props = []; this.st = LEVELS.map((L, i) => { const r = new Ride(L, this.fx); r.g.position.set(i * GAP, 0, -.6); s.add(r.g); const P = this.poster(L, i); L.props.slice(0, 4).forEach((k, j) => { const p = prop(k, L); p.position.set(i * GAP + [-GAP / 2 + .2, GAP / 2 - .4, -2.6, 2.9][j], 0, [-1.5, -3.2, -6.5, -7.5][j]); if (j > 1) p.scale.multiplyScalar(1.5); s.add(p); this.props.push({ g: p, i: i * 3 + j, x: i * GAP }); }); return { L, r, P, x: i * GAP }; });
    this.sky = new THREE.Group(); s.add(this.sky); this.sun = new Hero('sun', 4.2); this.sun.g.position.set(-17, 27, -56); this.sun.g.traverse(o => { if (o.material) o.material.fog = false; o.castShadow = false; }); this.sky.add(this.sun.g); this.puffs = []; for (let i = 0; i < 7; i++) { const m = i % 3 ? puff(R(3, 6)) : spritePlane('cloud', 5.5, 6); m.material.fog = false; m.castShadow = false; m.position.set(-30 + i * 10, R(18, 40), -58 - i * .3); this.sky.add(m); this.puffs.push(m); }
    this.wheel = bigWheel({}, Object.keys(META.paper).map(paperTex), 15); this.wheel.position.set(-GAP + 1, 20.5, -30); s.add(this.wheel); const leg = new Toy(); for (const k of [-1, 1]) leg.box(1, 23, .8, k * 5.6, 9.5, 0, 0xffffff, { rz: k * .5, line: .1 }); const lg = leg.build(false); lg.position.set(-GAP + 1, 0, -31); s.add(lg);
    this.boss = new Boss(0xf25b3a); this.boss.setPaint(save.paint); this.boss.g.position.set(-GAP, -11, -7); s.add(this.boss.g); this.bossY = -11;
    this.peek = new Hero('monkey', 1.5); this.peek.g.position.set(0, -3, -3.6); s.add(this.peek.g); this.pk = { s: 0, t: 6, y: -3 }; this.actors = {}; this.refresh();
  }
  // Every drawing hangs above its ride on two balloons.
  poster(L, i) {
    const g = new THREE.Group(), t = paperTex(L.paper), im = t.image, k = im.width / im.height, w = k > 1 ? 5.0 : 3.9 * k * 1.05, h = w / k, H = min(h, 4.1), W = H * k; const f = new Toy().box(W + .42, H + .42, .12, 0, 0, -.09, BR[i % 6]).build(), m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t })); g.add(f, m);
    const b = new Toy(); for (const s of [-1, 1]) { const c = BR[(i + (s > 0 ? 2 : 4)) % 6]; b.cyl(.025, 1.5, s * W * .4, H / 2 + .8, -.05, 0xffffff, { seg: 4, line: 0 }).ball(.62, s * W * .4, H / 2 + 2.0, -.1, c, { seg: 12, sy: 1.15 }).cone(.13, .2, s * W * .4, H / 2 + 1.27, -.1, c, { seg: 6 }); } g.add(b.build(false)); g.position.set(i * GAP, 7.7, -1.4); this.scene.add(g); return { g, m, W, H, full: t, y: 7.7 };
  }
  // Which stations are open: the first three, then one more for every drawing woken.
  open(i) { const p = me(), won = LEVELS.filter(l => p.stars[l.id]).length; return save.all || i < 3 + won || !!p.stars[LEVELS[i].id]; }
  next() { const p = me(); for (let i = 0; i < 10; i++) if (!p.stars[LEVELS[i].id] && this.open(i)) return i; return -1; }
  refresh() { const p = me(); this.st.forEach((o, i) => { const on = !!p.stars[o.L.id]; o.r.paintAll(on); o.P.m.material.map = on && o.L.parts.length ? emptyPaper(o.L.paper, o.L.parts) : o.P.full; o.P.m.material.color.set(this.open(i) ? 0xffffff : 0x9aa0b5); o.on = on; }); }
  get i() { return clamp(round(this.to / GAP), 0, 9); }
  go(i, snap) { this.to = clamp(i, 0, 9) * GAP; if (snap) { this.x = this.to; } }
  resize(w, h) { const a = this.asp = w / h; this.cam.aspect = a; this.fov = clamp(2 * Math.atan(Math.tan(24 * PI / 180) / a) * 180 / PI, 44, 80); this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); this.dist = max(10.6, 8.2 / Math.tan(this.fov * PI / 360)); this.hw = this.dist * Math.tan(this.fov * PI / 360) * a; }
  // finger
  drag(dx) { if (this.mode !== 'hub') return; this.to = clamp(this.to - dx * this.hw * 1.1, -2.5, 9 * GAP + 2.5); this.vx = -dx; }
  drop(flick) { let n = round(this.to / GAP + clamp(flick * 1.4, -.6, .6)); this.go(n); }
  project(v) { const q = v.clone().project(this.cam); return [q.x, q.y]; }
  // Forgiving taps: whatever friend is nearest to the finger answers.
  tap(nx, ny) {
    if (this.mode !== 'hub') return null; const A2 = this.asp, near = (v, r) => { const [x, y] = this.project(v); return Math.hypot((x - nx) * A2, y - ny) < r * A2; };
    if (this.pk.s === 1 && near(V(this.peek.g.position.x, this.peek.g.position.y + 1.4, -3.6), .34)) { this.pk.s = 2; this.peek.joy = 2; this.peek.hop(6); this.fx.burst(this.peek.g.position.x, 4, -3, 30, { spread: 5 }); A.fx.star(4); A.say('m_peek', 2); return { peek: true }; }
    const o = this.st[this.i]; if (near(V(o.x, 2.4, 0), .62)) return { ride: this.i }; if (near(V(o.x, 7.7, 0), .55)) return { paper: this.i }; if (nx > .62) return { go: this.i + 1 }; if (nx < -.62) return { go: this.i - 1 }; return null;
  }
  poke(i) { const o = this.st[i]; if (o.on) { o.r.poke(); this.fx.burst(o.x, 2.5, 1, 14, { spread: 4 }); } else this.wob = 1; }
  // The drawing peels off its paper and lands in front of the child.
  wake(i, done) {
    const o = this.st[i], L = o.L, P = o.P; const h = this.actors[L.id] ||= new Hero(L.id, 1); this.act = { h, t: 0, o, done, from: V(o.x, P.y, -1), s0: 1.0 }; if (o.on) { this.act.from.set(o.x, 2.5, .4); o.r.hero.g.visible = false; } else if (L.parts.length) { const b = META.place[L.parts[0]], pl = b; const cx = pl[0] + pl[2] / 2, cy = pl[1] + pl[3] / 2; this.act.from.set(o.x + (cx - .5) * P.W, P.y + (.5 - cy) * P.H - .6, -1.1); P.m.material.map = emptyPaper(L.paper, L.parts); this.act.s0 = clamp(pl[3] * P.H / h.H, .3, 1.6); }
    if (L.id === 'giraffe') h.setNeck(3); h.g.position.copy(this.act.from); h.g.scale.setScalar(this.act.s0); this.scene.add(h.g); this.mode = 'wake'; A.fx.up(); this.fx.burst(this.act.from.x, this.act.from.y + .8, 0, 26, { spread: 5 }); h.talk = 0; A.say('w_' + L.id, 2).then(d => { h.talk = d || 1.6; });
  }
  endWake() { const a = this.act; if (!a) return; this.scene.remove(a.h.g); a.o.r.hero.g.visible = a.o.on; this.act = null; }
  // Colour floods in and the ride starts to run.
  win(i, first) { this.go(i, true); this.mode = 'win'; this.refresh(); const o = this.st[i]; if (first) { o.r.paintAll(false); this.paintAt = .8; } else this.paintAt = 0; this.wi = i; this.wt = 0; this.x = this.to; }
  celebrate() { const o = this.st[this.wi]; o.r.paintAll(true); o.r.k = 1; o.r.hero.joy = 4; A.fx.boom(); for (let k = 0; k < 7; k++) this.fx.burst(o.x + R(-3, 3), R(1.5, 6), R(-1, 2), 20, { spread: 6, g: 5 }); }
  story(on) { this.mode = on ? 'story' : 'title'; if (on) { this.boss.laugh(1.4); this.boss.swing(1); } }
  hub() { this.mode = 'hub'; }
  update(dt, t0) {
    dt = min(dt, .05); this.t += dt; const t = this.t, m = this.mode;
    const title = m === 'title' || m === 'story'; const tx = title ? -GAP : this.to; this.x = damp(this.x, tx, title ? 2.5 : 7, dt); const x = this.x;
    let p, l, k = 3.5, d = this.dist || 12; if (title) { p = V(x + sin(t * .25) * 1.5, 5.5, d + 4); l = V(x, 10, -8); } else if (m === 'wake') { const a = this.act; p = V(x, 3.6, d - 1.6); l = V(x, 3.6, 0); } else if (m === 'win') { p = V(x + sin(t * .5) * 1.2, 4.6, d + .6); l = V(x, .6, 0); } else if (m === 'move') { p = V(x, 3.1, d - 2.5); l = V(x, 2.9, 0); } else { p = V(x, 4.0, d); l = V(x, 3.3, 0); k = 6; }
    this.cp.x = x + (p.x - x); this.cp.y = damp(this.cp.y, p.y, k, dt); this.cp.z = damp(this.cp.z, p.z, k, dt); this.cl.x = l.x; this.cl.y = damp(this.cl.y, l.y, k, dt); this.cl.z = damp(this.cl.z, l.z, k, dt); this.cam.position.copy(this.cp); this.cam.lookAt(this.cl);
    const L = LEVELS[clamp(round(x / GAP), 0, 9)], nt = L.night ? 1 : 0; const lc = 1 - Math.exp(-3.5 * dt); this.sA.lerp(tc.set(L.sky[0]), lc); this.sB.lerp(tc.set(L.sky[1]), lc); this.gC.lerp(tc.set(L.ground), lc); this.scene.background.copy(this.sA); this.veil.material.color.copy(this.sB); this.scene.fog.color.copy(this.sB); this.gm.color.copy(this.gC); this.nt = damp(this.nt || 0, nt, 3.5, dt); this.li.h.intensity = 2.3 - this.nt * .5; this.li.h.groundColor.setHex(0xcfc2b8).lerp(tc.set(0x4a4f86), this.nt); this.li.d.intensity = 1.9 - this.nt * .5; this.li.d.position.set(x + 4, 11, 7); this.li.d.target.position.set(x, 0, 0); this.li.d.target.updateMatrixWorld();
    this.veil.position.x = x; this.sky.position.x = x * .92; this.sun.g.position.y = 27 - this.nt * 26; this.sun.update(dt, { lx: .4, ly: -.4 }); this.puffs.forEach((q, i) => { q.position.x += dt * (.3 + i * .05); if (q.position.x > 34) q.position.x = -34; q.material.color.setRGB(1, 1, 1).lerp(tc.set(0x8a93c4), this.nt); });
    const wv = x < GAP * 1.4; this.wheel.visible = wv; if (wv) this.wheel.tick(t); for (const q of this.props) { q.g.visible = abs(q.x - x) < GAP * 1.6; if (q.g.visible) animateProp(q.g, t, q.i); }
    for (const [i, o] of this.st.entries()) { const v = abs(o.x - x) < GAP * 1.35 || (title && i < 2); o.r.g.visible = o.P.g.visible = v; if (!v) continue; o.r.near = abs(o.x - x) < 3 && !title; o.r.update(dt, x); const P = o.P; P.g.position.y = P.y + sin(t * 1.3 + i * 2) * .12; P.g.rotation.z = sin(t * .9 + i) * .025; const cur = i === this.i && m === 'hub' && !o.on && this.open(i); P.g.scale.setScalar(1 + (cur ? abs(sin(t * 3.2)) * .035 : 0)); if (cur) P.g.rotation.z += sin(t * 17) * .018 * max(0, sin(t * 1.6)); if (o.on && !o.L.parts.length) { } }
    if (this.wob) { this.wob = max(0, this.wob - dt * 2); this.st[this.i].r.inner.rotation.z = sin(t * 30) * .04 * this.wob; }
    // giant monkey in the story
    const by = m === 'story' ? .2 : -13; this.bossY = damp(this.bossY, by, m === 'story' ? 4 : 3, dt); this.boss.g.visible = this.bossY > -12.5; if (this.boss.g.visible) { this.boss.g.position.y = this.bossY; this.boss.look.x = sin(t * 1.3) * 3; this.boss.update(dt); if (m === 'story' && random() < dt * .7) this.boss.swing(random() < .5 ? 1 : -1); }
    // the little monkey plays hide and seek behind the rides
    const K = this.pk, pg = this.peek.g; K.t -= dt; if (K.t < 0) { if (K.s === 0 && m === 'hub') { K.s = 1; K.t = 5; K.x = this.st[this.i].x + pick([-1, 1]) * 2.9; pg.position.x = K.x; } else if (K.s) { K.s = 0; K.t = R(7, 15); } } if (K.s === 2 && K.t > 1.6) K.t = 1.6; K.y = damp(K.y, K.s ? 1.7 : -3.4, 7, dt); pg.position.y = K.y; pg.visible = K.y > -3.2; if (pg.visible) this.peek.update(dt, { lx: clamp((x - pg.position.x) * .5, -1, 1), ly: -.3, lean: sin(t * 3) * .3 });
    // the actor that just woke up
    const a = this.act; if (a) { a.t += dt; const h = a.h, u = clamp((a.t - .25) / .75), e = u * u * (3 - 2 * u); h.g.position.set(lerp(a.from.x, a.o.x, e), lerp(a.from.y, .5, e) + sin(u * PI) * 1.6, lerp(a.from.z, 3.4, e)); h.g.scale.setScalar(lerp(a.s0, 1.55, e)); h.g.rotation.y = sin(u * PI) * .8; if (u >= 1 && !a.land) { a.land = 1; h.squash(12); h.joy = 3; A.fx.big(); this.fx.burst(a.o.x, .5, 3.4, 22, { spread: 5 }); } if (a.t > 1.7 && !a.h2) { a.h2 = 1; h.hop(5.5); } h.update(dt, { lx: 0, ly: 0, run: .2 }); if (a.t > (a.quick ? 1.5 : 2.9) && a.done) { const f = a.done; a.done = null; f(); } }
    if (m === 'win') { this.wt += dt; if (this.paintAt >= 0 && this.wt > this.paintAt) { this.paintAt = -1; this.celebrate(); } if (random() < dt * 5) this.fx.burst(x + R(-4, 4), R(6, 10), R(-2, 2), 5, { spread: 3, g: 2.5, life: 1.6 }); }
    if (m === 'move' && this.mv) { this.mv.update(dt, { run: 1, lx: 0 }); }
    this.wT = (this.wT || 0) - dt; if (this.wT < 0 && !title) { this.wT = .22; weather(this.fx, L.weather, x); } this.fx.update(dt);
  }
  // Body time: the hero grows, and jumps on every count.
  move(i, on) { if (on) { const o = this.st[i], h = this.mv = this.actors[o.L.id] ||= new Hero(o.L.id, 1); this.act = null; h.g.position.set(o.x, .5, 3.6); h.g.rotation.y = 0; h.g.scale.setScalar(1.7); this.scene.add(h.g); this.mode = 'move'; o.r.g.position.z = -4; } else if (this.mv) { this.scene.remove(this.mv.g); this.mv = null; this.st[i].r.g.position.z = -.6; } }
  jump() { const h = this.mv; if (!h) return; h.hop(7); h.joy = 1; this.fx.burst(h.g.position.x, .5, 3.6, 14, { spread: 5 }); }
}
const tc = new THREE.Color();
