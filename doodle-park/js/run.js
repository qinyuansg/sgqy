// The ride itself: slide left and right, dodge the crayon strokes, reach the monkey, give him a hug.
import * as THREE from 'three';
import { tex, crayonTex, glowTex, shadowTex, paperTex, META } from './assets.js';
import { Hero, damp, lerp, clamp, spritePlane } from './puppet.js';
import { Block, Toy } from './toy.js';
import { Boss, Friends } from './boss.js';
import { Hazards } from './hazards.js';
import { Fx } from './fx.js';
import { skyTex, laneTex, edgeTex, prop, animateProp, lights, puff, bigWheel, weather } from './world.js';
import { cardTex } from './cards.js';
import * as A from './audio.js';
import { save, crayon, me } from './save.js';
import { HEX } from './levels.js';
const { sin, cos, abs, min, max, PI, random } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0];
const SLOT = [-1.55, 0, 1.55], LANE = 3.2, LEN = 46; export const TRAIL = [0xf25b3a, 0xff8a1f, 0xffd23f, 0x6fcf5f, 0x4fb5f0, 0x2f63d6, 0xb57be0, 0xff7aa8, 0xffffff, 0xff5ad1];

export class RunScene {
  constructor(L, index, ui, opt, done) {
    this.L = L; this.ui = ui; this.done = done; this.hard = opt.hard; this.lv = index; this.first = opt.first; const s = this.scene = new THREE.Scene(); this.t = 0; this.time = 0; this.p = 0; this.score = 0; this.got = 0; this.combo = 0; this.best = 0; this.dodged = 0; this.hits = 0; this.ease = save.ease || 1; this.right = 0; this.shake = 0; this.stop = 0; this.stormK = 0; this.storm = false; this.speed = 0; this.moved = 0; this.idle = 0; this.debris = []; this.rescued = 0; this.wait = 0; this.dead = false;
    this.cam = new THREE.PerspectiveCamera(60, 1, .1, 160); this.cp = V(0, 6, 2); this.cl = V(0, 5, -14); this.camMode = 'intro';
    const C = c => new THREE.Color(c); this.skyA = C(0xffffff); this.stormC = C(L.storm); s.fog = new THREE.Fog(L.sky[1], 26, 62); this.fogC = C(L.sky[1]); s.background = C(L.sky[1]); this.li = lights(s, L.night); this.li.d.position.set(3, 11, 6); this.li.d.target.position.set(0, 0, -2);
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(300, 110), new THREE.MeshBasicMaterial({ map: skyTex(L.sky[0], L.sky[1], L), fog: false, depthWrite: false })); { const m = this.sky.material.map; m.wrapS = THREE.MirroredRepeatWrapping; m.repeat.x = 2.5; m.offset.x = -.75; } this.sky.position.set(0, 26, -62); this.sky.renderOrder = -5; s.add(this.sky);
    const gt = crayonTex(), gm = this.gm = new THREE.MeshLambertMaterial({ map: gt.clone(), color: L.ground }); gm.map.repeat.set(44, 18); gm.map.needsUpdate = true; const gr = new THREE.Mesh(new THREE.PlaneGeometry(250, 100), gm); gr.rotation.x = -PI / 2; gr.position.set(0, -.12, -36); gr.receiveShadow = true; s.add(gr);
    this.laneT = laneTex(L); const vs = LANE * 2 * 512 / 768; this.laneT.repeat.set(1, LEN / vs); this.vs = vs; const ln = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 2, LEN), new THREE.MeshLambertMaterial({ map: this.laneT })); ln.rotation.x = -PI / 2; ln.position.set(0, 0, 9 - LEN / 2); ln.receiveShadow = true; s.add(ln);
    this.edges = [-1, 1].map(k => { const t = edgeTex('#' + C(L.lane).multiplyScalar(.86).getHexString()); t.repeat.set(1, LEN / 4.27); const m = new THREE.Mesh(new THREE.PlaneGeometry(.55, LEN), new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide })); m.rotation.x = -PI / 2; m.scale.x = k; m.position.set(k * (LANE + .27), -.01, 9 - LEN / 2); s.add(m); return t; });
    // far playground skyline and props
    this.props = []; const P = L.props; for (let i = 0; i < 18; i++) { const g = prop(P[i % P.length], L), k = i & 1 ? 1 : -1, far = i % 3 === 2; g.position.set(k * (far ? R(8.5, 12) : R(4.9, 6.6)), 0, 5 - i * 3.0); const c = far ? 1.7 : 1.05; g.scale.setScalar(c); s.add(g); this.props.push({ g, i }); }
    this.fx = new Fx(s); this.haz = new Hazards(s, L, this.fx);
    // sky friends: her crepe sun and cotton clouds hang in every sky
    this.deco = []; const sun = L.night ? spritePlane('snow', 5, 4) : (this.sunHero = new Hero('sun', 3.6)).g; sun.position.set(-15, 20, -54); sun.traverse(o => { if (o.material) o.material.fog = false; o.castShadow = false; }); if (L.id !== 'sun') s.add(sun);
    for (let i = 0; i < 6; i++) { const m = i % 3 ? puff(R(3, 5.5)) : spritePlane('cloud', 5, 6); m.material.fog = false; m.castShadow = false; m.position.set([-26, -17, -6, 15, 14, 25][i], i & 1 ? R(12, 20) : R(30, 42), i & 1 ? -48 : -56); if (L.night) m.material.color.set(0x8a93c4); s.add(m); this.deco.push(m); }
    this.wheel = bigWheel(L, Object.keys(META.paper).map(paperTex)); this.wheel.position.set(5, 24, -55); s.add(this.wheel);
    // player
    this.block = new Block(L.id); s.add(this.block.g); this.bx = 0; this.tx = 0; this.vx = 0; this.cx = 0; this.hero = new Hero(L.id, 1); s.add(this.hero.g); this.heroY = 1; this.pz = 0; this.trail = []; this.trailC = TRAIL[min(9, crayon(me()))];
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); s.add(this.shield);
    const tg = this.tg = new THREE.PlaneGeometry(1, 8, 1, 12); this.tm = [-1, 1].map(() => { const m = new THREE.Mesh(tg.clone(), new THREE.MeshBasicMaterial({ color: this.trailC, map: crayonTex(), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; s.add(m); return m; }); this.hist = Array(14).fill(0);
    this.boss = L.party ? new Friends() : new Boss(L.ink.style === 'stripe' ? 0x2a2a33 : L.ink.c[0]); this.boss.setPaint(save.paint); s.add(this.boss.g); this.bz = -25; if (!L.party) { const t = new Toy(); for (let i = 0; i < 5; i++) t.box(1.25, 1.1, .5, (i - 2) * 1.3, .55, 0, [0xf25b3a, 0xffd23f, 0x4fb5f0, 0x6fcf5f, 0xff9db0][i]); this.stand = t.build(); this.boss.g.add(this.stand); this.stand.position.z = 1.1; this.boss.g.scale.setScalar(1.0); }
    this.gate = null; this.gates = L.gates.slice().sort(() => random() - .5).slice(0, 2); this.it = this.script();
    A.prime('m_come', 'm_hee', 'ready', 'm_dun', 'm_look', 'm_wow', 'hug', 'm_hug', 'm_friend', 'near1', 'near2', 'near3', 'ouch1', 'ouch2', 'ouch3', 'glue', 'right1', 'right2', 'right3', 'wrong', 'taptap', this.gates.map(g => 'q_' + this.q(g).a), this.gates.map(g => 'a_' + this.q(g).a), this.first ? ['drag', 'follow'] : []);
    A.music(L.song, L.key); A.setHeat(0);
  }
  q(s) { const [type, o] = s.split(':'), opts = o.split(','); return { type, a: opts[0], opts: opts.slice() }; }
  // ----- input: the ride goes where the finger is -----
  steer(nx) { const w = this.halfW || 3; const x = clamp(nx * w * 1.06, -3, 3); this.moved += abs(x - this.tx); this.tx = x; this.idle = 0; }
  nudge(d) { this.tx = clamp(this.tx + d, -2.6, 2.6); this.moved += abs(d); this.idle = 0; }
  resize(w, h) { const a = w / h; this.cam.aspect = a; const hf = 23.5 * PI / 180; this.fov0 = clamp(2 * Math.atan(Math.tan(hf) / a) * 180 / PI, 46, 82); this.cam.fov = this.fov0; this.cam.updateProjectionMatrix(); this.halfW = min(3.4, 8.6 * Math.tan(this.fov0 * PI / 360) * a); }
  // ----- the show -----
  get T() { return lerp(2.7, 1.95, this.lv / 9) * this.ease * (this.hard ? .66 : 1); }
  *script() {
    const L = this.L, hard = this.hard, lv = this.lv; this.speed = 1.5; this.boss.laugh(1.6); A.fx.ooh(1); A.say(L.party ? 'w_monkey' : pick(['m_come', 'm_hee']), 2); if (L.party) this.hero.talk = 2; yield 1.7; this.camMode = 'play'; A.say('ready'); yield 1.1; A.fx.count(1); this.ui.count?.('3'); yield .55; A.fx.count(1); this.ui.count?.('2'); yield .55; A.fx.count(1); this.ui.count?.('1'); yield .55; A.fx.count(0); this.speed = 6; this.live = true;
    if (this.first) { this.ui.hand(true); A.say('drag', 2); const s = this.time; this.moved = 0; yield () => this.moved > 2.4 || this.time - s > 7; this.ui.hand(false); A.say('follow'); for (const [i, x] of [-1.5, 0, 1.5].entries()) this.haz.star(x, 1.6 + i * .8); yield 3.2; }
    this.seg = [0, .3]; yield* this.wave(hard ? 6 : lv < 2 ? 4 : 5, 1); yield* this.ask(0, .3); A.setHeat(1); this.boss.mood = 1; this.seg = [.3, .62]; yield* this.wave(hard ? 8 : 5 + min(2, lv >> 2), 2);
    yield* this.tease(); this.seg = [.62, .7]; yield* this.wave(hard ? 4 : 2, 3); yield* this.ask(1, .72); yield* this.stormy(hard ? 15 : 9 + lv * .35); yield* this.finale();
  }
  roll(w) { let s = 0; for (const k in w) s += w[k]; let r = random() * s; for (const k in w) if ((r -= w[k]) <= 0) return k; return 'beam'; }
  stars(x, T, n = 2) { for (let i = 0; i < n; i++) { const t = T - .22 + i * .2; if (this.L.id === 'giraffe') this.haz.square(x, t); else this.haz.star(x, t, this.L.id === 'teapot' ? pick(['st_heart_red', 'st_star_yel', 'st_flower']) : 'st_star_yel'); } }
  toss(x) { this.boss.swing(x > .1 ? 1 : x < -.1 ? -1 : random() < .5 ? 1 : -1); A.fx.swing(x / 3); }
  *wave(n, level) {
    for (let i = 0; i < n; i++) {
      this.p = lerp(this.seg[0], this.seg[1], i / n); const k = this.roll(this.L.kinds), px = this.vis(), T = A.toBeat(this.T * (k === 'wall' ? 1.35 : k === 'roll' ? 1.2 : 1)), L = this.L; let gap = T * (level === 1 ? .92 : .74) + .1;
      if (level === 1 && this.ease > 1.25) gap *= 1.15; const pair = level > 1 && random() < (L.pairs || .4);
      if (k === 'beam') {
        if (level === 3) { const o = random() < .5 ? [0, 1, 2] : [2, 1, 0], b = A.beatLen(); o.forEach((s, j) => { const sd = j === 2 ? (s ? -1 : 1) : (o[2] - o[0]) / 2; this.later(j * b, () => { this.toss(SLOT[s]); this.haz.beam(SLOT[s], sd * .3 * (j === 2 ? -1 : -1), T, { hot: true }); this.stars(SLOT[j === 2 ? o[0] : o[2]], T, 1); }); }); gap = T + b * 1.6; }
        else if (pair) { const s = pick([0, 1, 2]); for (let j = 0; j < 3; j++) if (j !== s) { this.toss(SLOT[j]); this.haz.beam(SLOT[j] + (j - s) * .12, Math.sign(j - s) * R(.12, .5), T, { spin: L.spin ? pick([-1, 1]) * .8 : 0 }); } this.stars(SLOT[s], T); }
        else { const x = clamp(px + R(-.3, .3), -1.9, 1.9); let sd = px > .25 ? -1 : px < -.25 ? 1 : pick([-1, 1]); if (abs(x + sd * 1.7) > 1.8) sd = -sd; this.toss(x); this.haz.beam(x, -sd * R(.1, .52), T, { spin: L.spin ? pick([-1, 1]) * .8 : 0 }); this.stars(clamp(x + sd * 1.75, -1.75, 1.75), T); }
      } else if (k === 'drop') { const s = SLOT.reduce((a, c) => abs(c - px) < abs(a - px) ? c : a); this.toss(s); if (pair || level === 3) { const free = pick(SLOT.filter(c => c !== s)); for (const c of SLOT) if (c !== free) this.haz.drop(c, T + (c === s ? 0 : .12), L.drop); this.stars(free, T); } else { this.haz.drop(s, T, L.drop); this.stars(pick(SLOT.filter(c => c !== s)), T); } }
      else if (k === 'wall') { const c = pick(SLOT.filter(c => abs(c - px) > .6)); this.toss(0); this.haz.wall(c, level === 1 ? 3 : 2.7, T); this.stars(c, T); }
      else if (k === 'roll') { const s = SLOT.reduce((a, c) => abs(c - px) < abs(a - px) ? c : a), free = pick(SLOT.filter(c => c !== s)); this.toss(s); this.haz.roll(s, T, pick(L.roll)); if (pair) { const o = SLOT.find(c => c !== s && c !== free); this.haz.roll(o, T + A.beatLen() * .5, pick(L.roll)); } this.stars(free, T); }
      yield gap;
    }
    yield this.T * .5;
  }
  later(t, f) { (this.q2 ||= []).push([this.time + t, f]); }
  // The comic pause: dun… dun… dun… dun? Then he peeks out and strikes.
  *tease() { this.boss.peek(true); A.setHeat(0); yield .5; A.say('m_dun', 2); for (let i = 0; i < 4; i++) { A.fx.dun(i); this.shake = .12 + i * .05; yield .46; } yield .55; this.boss.peek(false); this.boss.laugh(1); A.fx.ooh(1.2); A.say('m_look', 2); this.hero.fear = 1; yield .6; A.setHeat(1); }
  *ask(i, p) {
    yield () => !this.haz.live.some(h => h.k !== 'star' && !h.done); this.p = p; const q = this.q(this.gates[i]), n = q.opts.length, T = (this.hard ? 3.6 : 5.0) * max(1, this.ease * .95), w = LANE * 2 / n, g = new THREE.Group(); q.opts.sort(() => random() - .5);
    const O = q.opts.map((k, j) => { const x = (j - (n - 1) / 2) * w, c = HEX[k] ? new THREE.Color(HEX[k]).getHex() : [0xffd23f, 0x4fb5f0, 0xff9db0][j], s = min(2.7, w * .92), f = new THREE.Group(), t = new Toy(); t.box(.16, 2.3, .16, -w / 2 + .12, 1.15, 0, c).box(.16, 2.3, .16, w / 2 - .12, 1.15, 0, c).box(s + .22, s + .22, .14, 0, 2.2 + s / 2, 0, c); f.add(t.build()); const card = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: cardTex(k) })); card.position.set(0, 2.2 + s / 2, .09); f.add(card); const rug = new THREE.Mesh(new THREE.PlaneGeometry(w - .1, 5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .45, depthWrite: false })); rug.rotation.x = -PI / 2; rug.position.set(0, .03, 1.6); f.add(rug); f.position.x = x; g.add(f); return { k, x, f, rug, card }; });
    this.scene.add(g); this.gate = { g, O, T, t: 0, a: q.a, w }; this.ui.ask(q.a, q.type); A.say('q_' + q.a, 2); A.fx.twinkle(); this.speed = 3.4; yield T; const pickd = O.reduce((a, o) => abs(o.x - this.vis()) < abs(a.x - this.vis()) ? o : a), ok = pickd.k === q.a; this.gate.res = ok; this.gate.pick = pickd; this.speed = 6;
    if (ok) { this.right++; this.score += 100; A.fx.right(); A.say('right' + (1 + random() * 3 | 0), 2); A.say('a_' + q.a); this.fx.burst(this.vis(), 2.4, 0, 50, { spread: 5 }); this.hero.hop(6); this.hero.joy = 1.4; this.ui.answer(true, q.a); if (this.block.vol < .995) { this.later(.25, () => this.glue()); } } else { A.fx.wrong(); A.say('wrong', 2); A.say('a_' + q.a); this.ui.answer(false, q.a); this.hero.fear = .6; }
    this.gate.t = T; (this.learn ||= []).push([q.type, ok]); yield 1.5; this.gate && this.scene.remove(this.gate.g); this.gate = null;
  }
  glue() { this.block.reset(); this.score += 30; A.fx.glue(); A.say('glue', 0); this.block.g.scale.set(1.25, .7, 1.25); this.fx.burst(this.vis(), 1, 0, 30, { spread: 4 }); for (let i = 0; i < 5; i++) this.fx.sprite(pick(['st_star_yel', 'st_heart_red', 'st_flower']), this.vis(), 1, .5, { s1: .7 }); }
  *stormy(sec) {
    A.setHeat(2); this.storm = true; this.boss.mood = 2; this.boss.laugh(.8); A.fx.roll(); A.say('m_wow', 2); this.shake = .5; yield .9; const end = this.time + sec, b = A.beatLen(); let c = 1, step = 0, t0 = this.time;
    while (this.time < end) {
      this.p = lerp(.72, .95, (this.time - t0) / sec); const nx = pick([0, 1, 2].filter(i => abs(i - c) === 1)), hold = this.hard ? 3 : 4, T = A.toBeat(this.T * .82);
      for (let i = 0; i < hold; i++) { const last = i === hold - 1; for (let j = 0; j < 3; j++) if (j !== c && !(last && j === nx) && (this.hard || (step + j) % 2 === 0 || i === 0)) { const jj = j, cc = c; this.haz.beam(SLOT[jj] + Math.sign(jj - cc) * .1, Math.sign(jj - cc) * R(.12, .55), T, { hot: true }); this.toss(SLOT[jj]); }
        for (const sd of [-1, 1]) if (random() < .85) this.haz.beam(sd * R(2.9, 4.6), sd * R(-.12, .6) + sd * .2, T + R(0, .2), { ink: this.L.ink, hot: false }); this.stars(SLOT[last ? nx : c], T, 1); step++; yield b * (this.hard ? .8 : 1); }
      c = nx;
    }
    yield this.T * .75; this.storm = false; this.p = .96;
  }
  // Muscle moment: tap like crazy, or trace the big dotted letter.
  *finale() {
    this.haz.clear(); this.boss.raise(true); this.boss.mood = 2; this.hero.fear = .8; A.setHeat(2); this.camMode = 'final'; this.speed = 2; yield .5; let k = 0, tgt = 0, ok = false; const f = this.L.finale; this.power = 0.001;
    if (f === 'tap') { A.say('taptap', 2); this.ui.tap(v => { tgt = v; this.hero.squash(5); this.shake = .15; this.fx.burst(this.vis(), 1, .5, 6, { spread: 4 }); }, () => ok = true, this.hard ? 22 : 14, this.L.countdown); } else { A.say('trace' + f, 2); this.ui.trace(f, v => { tgt = v; this.hero.squash(3); this.fx.burst(this.vis(), 1.2, 0, 8, { spread: 4 }); }, () => ok = true); }
    while (!ok) { this.power = k = damp(k, tgt, 6, .05); yield .05; }
    this.power = 1; this.p = 1; this.live = false; A.fx.boom(); this.boss.raise(false); this.boss.mood = 0; this.boss.hug(true); this.ui.flash(); this.camMode = 'hug'; this.hug = true; for (let i = 0; i < 6; i++) this.fx.burst(R(-3, 3), R(2, 7), R(-8, 0), 22, { spread: 6, g: 5 }); yield .75; A.say('hug', 2); A.fx.fanfare(); A.setHeat(1); this.boss.hugIn = 1; this.hero.joy = 4; for (let i = 0; i < 12; i++) { this.fx.sprite(pick(['st_heart_red', 'st_heart_pink']), pick([-1, 1]) * R(1.6, 3.4), R(2, 4), this.bz + 3.2, { vy: R(2, 4), g: 1, life: 1.8, s1: 1.1 }); yield .1; } this.boss.laugh?.(1); A.say('m_hug'); yield 1.1; A.say('m_friend'); yield 2.3; this.finish();
  }
  finish() { if (this.dead) return; const v = this.block.vol, stars = 1 + (v > .42 || this.right === 2 ? 1 : 0) + (v > .72 ? 1 : 0); this.score += 200 + Math.round(v * 200); if (this.hard) this.score = Math.round(this.score * 1.5); save.ease = clamp(this.ease * .5 + (save.ease || 1) * .5, .8, 1.35); this.dead = true; this.done({ stars, score: this.score, got: this.got, right: this.right, dodged: this.dodged, vol: v, best: this.best, learn: this.learn }); }
  vis() { return this.bx + this.cx; }
  // ----- contact -----
  contact(h) {
    const X = this.bx, vis = this.vis(), hw = this.block.hw;
    if (h.k === 'star') { if (abs(h.x - vis) < 1.0 + hw * .35) { h.got = true; this.got++; this.score += 10; this.chain = (this.time - (this.lastStar || 0) < 1.6 ? (this.chain || 0) + 1 : 0); this.lastStar = this.time; A.fx.star(this.chain); this.fx.sprite('glow', h.x, 1.4, .4, { add: true, s0: 1, s1: 3.2, life: .35, vy: 0, g: 0, color: 0xffe48a }); this.hero.joy = max(this.hero.joy, .35); this.ui.star(this.got); if (h.sq && this.hero.setNeck && this.hero.neck && this.got % 2 === 0) { this.hero.setNeck(this.hero.neck.length + 1); } } return; }
    let hit = false, near = false, n, d; const pan = h.x / 3;
    if (h.k === 'beam') { A.fx.slash(pan); this.shake = max(this.shake, .1); n = V(cos(h.tilt), -sin(h.tilt), 0); d = n.x * (h.x - X); hit = true; const s = n.x * (vis - h.x) - n.y * 0; near = abs(s) < hw + .7; this.fx.burst(h.x, .1, 0, 5, { spread: 2.5, color: this.L.ink.c[0], life: .5 }); }
    else { const c = h.k === 'wall' ? 0 : h.x, e = vis - h.x; if (h.k === 'drop') { A.fx.drop(pan); this.shake = max(this.shake, .22); this.fx.burst(h.x, .2, 0, 14, { spread: 4, color: h.c, life: .7 }); if (h.kind === 'dab') A.fx.splat(); } if (h.k === 'wall') { hit = abs(e) > h.gw / 2 - hw * .62; if (hit) for (const m of h.tiles) if (abs(m.position.x - vis) < 1.5) m.userData.v = V(R(-3, 3), R(3, 7), R(-3, 2)); near = !hit; } else { A.fx.boing; hit = abs(e) < h.r + hw * .62; near = abs(e) < h.r + hw + .6; } if (hit) { const sd = h.k === 'wall' ? Math.sign(e) || 1 : Math.sign(-e) || 1; const t = R(-.25, .25); n = V(cos(t), -sin(t), 0); d = n.x * (this.cx + sd * hw * .42) - n.y * -.5; } }
    if (hit && this.shieldT > 0) { hit = false; near = true; this.shieldT = min(this.shieldT, .3); A.fx.pop(); }
    if (hit && this.live) { const r = this.block.cut(n, d); if (r) return this.ouch(r, h, n); hit = false; }
    if (!hit && this.live) { this.dodged++; this.combo++; this.best = max(this.best, this.combo); this.score += 20; if (this.combo % 5 === 0) { this.ease = max(.8, this.ease - .025); this.ui.combo(this.combo); } if (near) { this.score += 15; A.fx.near(); this.hero.fear = .7; if (random() < .28) A.say(pick(['near1', 'near2', 'near3']), 0); if (random() < .3) this.boss.mouth('o', .5); } }
  }
  ouch(r, h, n) {
    this.hits++; this.combo = 0; this.ease = min(1.4, this.ease + .07); this.shake = .5; this.stop = .07; A.fx.cut(); navigator.vibrate?.(35); this.hero.hop(5.2); this.hero.fear = 1; this.hero.talk = .5; if (this.hits < 3 || random() < .5) A.say(pick(['ouch1', 'ouch2', 'ouch3']), 0); this.boss.laugh(.7); if (random() < .4) this.later(.7, () => A.say('m_hee', 0)); this.ui.hit();
    this.fx.burst(this.vis(), 1, .2, 26, { spread: 5 }); this.fx.sprite('glow', h.x, 1, .6, { add: true, s0: 1, s1: 5, life: .22, vy: 0, g: 0 });
    if (r.mesh) { r.mesh.position.set(this.bx + r.c.x, r.c.y + this.block.g.position.y, r.c.z); this.scene.add(r.mesh); const s = r.side; this.debris.push({ m: r.mesh, v: V(n.x * s * 2.6, 2.6, 1.2), w: V(R(-1, 1), R(-2, 2), -s * 3.2), l: 4 }); if (this.L.id === 'giraffe') this.hero.setNeck(this.hero.neck.length - 1); }
    if ((this.block.vol < .34 || r.tiny) && !this.res) this.rescue();
  }
  // The blue glove from the N worksheet swoops in with a high five and glues everything back.
  rescue() { this.res = 1; this.later(.5, () => { const g = this.gl ||= new Hero(this.L.id === 'glove' ? 'sun' : 'glove', 1.1); g.g.position.set(6, 1.5, .8); this.scene.add(g.g); this.glT = 0; g.talk = 1; A.fx.up(); }); }
  update(dt) {
    dt = min(dt, .05); if (this.stop > 0) { this.stop -= dt; dt *= .08; } this.time += dt; const t = this.time, L = this.L; this.idle += dt;
    if (!this.dead) { this.wait -= typeof this.wait === 'number' ? dt : 0; let guard = 0; while (this.it && guard++ < 6) { if (typeof this.cond === 'function') { if (!this.cond()) break; this.cond = null; this.wait = 0; } else if (this.wait > 0) break; const r = this.it.next(); if (r.done) { this.it = null; break; } if (typeof r.value === 'function') this.cond = r.value; else this.wait = max(0, this.wait) + r.value - (this.wait < 0 ? min(.03, -this.wait) : 0); } }
    if (this.q2) for (let i = this.q2.length - 1; i >= 0; i--) if (this.q2[i][0] <= t) this.q2.splice(i, 1)[0][1]();
    // player glide
    const b = this.block, hw = min(b.hw, 1.05), icy = L.icy ? 5.5 : 13; this.cx = damp(this.cx, b.cx, 6, dt); const goal = clamp(this.tx, -LANE + hw * .86, LANE - hw * .86) - this.cx, ox = this.bx; this.bx = damp(this.bx, goal, icy, dt); const v = (this.bx - ox) / max(dt, .001), ax = v - this.vx; this.vx = damp(this.vx, v, 14, dt); const lean = clamp(this.vx / 9, -1, 1);
    const g = b.g; if (this.hug) this.pz = damp(this.pz, this.bz + (L.party ? 4.2 : 2.3), 3.6, dt); g.position.set(this.bx, damp(g.position.y, -b.minY * (b.minY > .02 ? 1 : 0), 10, dt) + (this.speed > 0 ? abs(sin(t * 15)) * .018 : 0), this.pz); g.rotation.z = -lean * .13 + (this.power ? sin(t * 40) * .02 * (1 + this.power) : 0); g.rotation.y = -lean * .22; g.scale.x = damp(g.scale.x, 1, 9, dt); g.scale.y = damp(g.scale.y, 1, 9, dt); g.scale.z = damp(g.scale.z, 1, 9, dt); this.heroY = damp(this.heroY, b.topY + g.position.y, 12, dt);
    const H = this.hero; H.g.position.set(this.bx + b.seatX * .8, this.heroY, this.pz + .1); H.update(dt, { lean, ax: clamp(ax, -9, 9), run: this.speed > 4 ? .25 : 0, lx: clamp(-H.g.position.x * .3 + lean * .6, -1, 1), ly: this.storm ? .5 : .1 });
    this.shieldT = max(0, (this.shieldT || 0) - dt); this.shield.position.set(this.vis(), 1.3, this.pz); this.shield.material.opacity = this.shieldT > 0 ? .22 + sin(t * 8) * .06 : 0; this.shield.visible = this.shieldT > 0;
    if (this.glT != null) { this.glT += dt; const q = this.gl, k = this.glT; q.g.position.x = k < .7 ? lerp(6, this.vis() + 1.7, k / .7) : k < 1.2 ? this.vis() + 1.7 - sin((k - .7) * 6.3) * .8 : lerp(this.vis() + 1.7, -8, (k - 1.2) / .8); q.g.position.y = 1.4 + sin(k * 5) * .3; q.update(dt, { lean: -.3, lx: -1 }); if (k > .95 && !this.gled) { this.gled = 1; A.fx.tap(); A.fx.big(); this.fx.sprite('glow', this.vis() + .8, 1.8, 1, { add: true, s0: 1, s1: 4, life: .3, vy: 0, g: 0 }); this.glue(); this.shieldT = 4; } if (k > 2) { this.scene.remove(q.g); this.glT = null; this.gled = 0; } }
    // world scroll
    this.sp = damp(this.sp || 0, this.speed + (this.storm ? 3 : 0), 3, dt); const mv = this.sp * dt; this.laneT.offset.y += mv / this.vs; for (const e of this.edges) e.offset.y += mv / 4.27; this.gm.map.offset.y += mv / (100 / 18); for (const o of this.props) { o.g.position.z += mv; if (o.g.position.z > 9) o.g.position.z -= 54; animateProp(o.g, t, o.i); } for (const [i, d] of this.deco.entries()) d.position.x += dt * (.25 + i * .05), d.position.x > 28 && (d.position.x = -28); this.wheel.tick(t); this.sunHero?.update(dt, { lx: .4, ly: -.4 });
    for (let i = 0; i < 14; i++) this.hist[i] = i ? this.hist[i] : this.vis(); this.hT = (this.hT || 0) + dt; if (this.hT > .045) { this.hT = 0; this.hist.pop(); this.hist.unshift(this.vis()); } this.tm.forEach((m, k) => { const P = m.geometry.attributes.position; for (let i = 0; i <= 12; i++) { const z = .5 + i * .62 + this.pz, x = this.hist[i] + (k ? 1 : -1) * hw * .62, w = .1 * (1 - i / 18); P.setXYZ(i * 2, x - w, .035, z); P.setXYZ(i * 2 + 1, x + w, .035, z); } P.needsUpdate = true; m.visible = this.sp > 2; });
    // boss looms closer
    this.bz = damp(this.bz, this.camMode === 'intro' ? -13 : this.hug ? -9 : this.camMode === 'final' ? -10.5 : lerp(-25, -14, this.p), this.camMode === 'intro' ? 9 : 1.6, dt); this.haz.z0 = this.bz + 2.2; this.haz.storm = this.storm; if (this.hug) this.tx = damp(this.tx, 0, 5, dt); const B = this.boss; B.g.position.set(0, 0, this.bz); B.look.x = this.vis(); B.talking = A.speaking() && L.id !== 'monkey' && this.camMode === 'intro'; B.update(dt);
    if (this.live || this.camMode === 'play') this.haz.update(dt, t, h => this.contact(h)); else this.haz.update(dt, t, () => { });
    if (this.gate) { const G = this.gate; G.t += G.res == null ? dt : 0; const z = G.res == null ? lerp(this.haz.z0, 0, min(1, G.t / G.T) ** .85) : G.g.position.z + dt * 9; G.g.position.z = z; const near = G.O.reduce((a, o) => abs(o.x - this.vis()) < abs(a.x - this.vis()) ? o : a); for (const o of G.O) { const on = o === near, good = o.k === G.a, hint = good && !on && G.t > G.T * .42; o.rug.material.opacity = on ? .75 : hint ? .35 + .35 * sin(t * 12) : .28; o.f.position.y = hint ? abs(sin(t * 7)) * .4 : 0; o.f.scale.setScalar(damp(o.f.scale.x, G.res != null && good ? 1.12 : on ? 1.04 : 1, 10, dt)); } }
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.l -= dt; d.v.y -= 13 * dt; d.m.position.addScaledVector(d.v, dt); d.m.position.z += mv * .9; d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt; if (d.m.position.y < .3) { d.m.position.y = .3; d.v.y = abs(d.v.y) * .35; d.v.x *= .7; d.w.multiplyScalar(.6); } if (d.l < 0 || d.m.position.z > 9) { this.scene.remove(d.m); d.m.children.forEach(q => q.geometry.dispose()); this.debris.splice(i, 1); } }
    // weather and light
    this.stormK = damp(this.stormK, this.storm || this.camMode === 'final' ? 1 : 0, 3, dt); const k = this.stormK; this.sky.material.color.setRGB(1, 1, 1).lerp(this.stormC, k * .72); this.scene.fog.color.copy(this.fogC).lerp(this.stormC, k * .6); this.scene.background.copy(this.scene.fog.color); this.li.h.intensity = (L.night ? 2.1 : 2.3) * (1 - k * .32); this.li.h.color.setRGB(1, 1, 1).lerp(this.stormC, k * .35); this.weather(dt, t); this.fx.update(dt);
    if (this.camMode === 'play' && this.first && this.idle > 7 && this.live && !this.handOn) { this.handOn = true; this.ui.hand(true); this.moved = 0; } if (this.handOn && this.moved > .8) { this.handOn = false; this.ui.hand(false); }
    this.ui.progress(this.p); this.camera(dt, t);
  }
  weather(dt) { this.wT = (this.wT || 0) - dt; if (this.wT > 0) return; this.wT = this.storm ? .05 : .16; weather(this.fx, this.L.weather); }
  camera(dt, t) {
    const vx = this.vis(), m = this.camMode, port = this.cam.aspect < .9; let p, l, k = 3.2, fov = this.fov0;
    if (m === 'intro') { p = V(sin(t * .5) * 1.2, 5.6, -1.5); l = V(0, 5.4, -14); k = 9; } else if (m === 'play') { p = V(vx * .3, port ? 4.7 : 4.2, port ? 8.2 : 7.6); l = V(vx * .16, port ? 1.55 : 1.7, -7); fov += this.stormK * 4; k = this.time < 6 ? 3.4 : 6; } else if (m === 'final') { p = V(vx * .3, 3.9, 6.6); l = V(vx * .1, 3.2, -8); fov += (this.power || 0) * 12; } else { p = V(1.4, 4.8, this.bz + 12.2); l = V(0, 3.6, this.bz + 1); k = 4; }
    this.cp.x = damp(this.cp.x, p.x, k, dt); this.cp.y = damp(this.cp.y, p.y, k, dt); this.cp.z = damp(this.cp.z, p.z, k, dt); this.cl.x = damp(this.cl.x, l.x, k, dt); this.cl.y = damp(this.cl.y, l.y, k, dt); this.cl.z = damp(this.cl.z, l.z, k, dt); this.shake = max(0, this.shake - dt * 1.3); const s = this.shake ** 1.5 * .8; this.cam.position.set(this.cp.x + sin(t * 71) * s, this.cp.y + sin(t * 83) * s, this.cp.z); this.cam.lookAt(this.cl); this.cam.rotation.z += sin(t * 63) * s * .04 - clamp(this.vx * .003, -.03, .03); if (this.fov0) { this.cam.fov = damp(this.cam.fov, fov, 4, dt); this.cam.updateProjectionMatrix(); }
  }
  dispose() { this.dead = true; A.setHeat(0); this.scene.traverse(o => { o.geometry?.dispose?.(); if (o.material && !o.material.map) o.material.dispose?.(); }); this.laneT.dispose(); this.edges.forEach(e => e.dispose()); this.sky.material.map.dispose(); this.li.d.shadow.map?.dispose(); }
}
