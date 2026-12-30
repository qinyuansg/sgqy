// Paper puppets: every cut-out drawing becomes a bendable mesh with a tiny skeleton.
import * as THREE from 'three';
import { META, sticker, canvasTex, crayonTex, glowTex } from './assets.js';
const { sin, cos, abs, max, min, PI } = Math;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

const segDist = (px, py, [ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };

export class Puppet {
  constructor({ sprite, H, anchor, bones, grid = 15, flat = false }) {
    const t = sticker(sprite), { w: W, h: Hp, b } = t.userData, [sw, sh] = [W - b * 2, Hp - b * 2];
    this.k = H / sh; this.anchor = anchor || [sw / 2, sh]; this.g = new THREE.Group();
    const cols = flat ? 1 : grid, rows = flat ? 1 : grid, n = (cols + 1) * (rows + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    this.bones = (bones || [{ at: [sw / 2, sh], seg: [[sw / 2, sh * .3, sw / 2, sh * .7]] }]).map(o => ({ r: 0, sx: 1, sy: 1, tx: 0, ty: 0, ...o, m: [1, 0, 0, 1, 0, 0], ang: 0, px: this.X(o.at[0]), py: this.Y(o.at[1]) }));
    this.by = {}; this.bones.forEach((o, i) => { if (o.id) this.by[o.id] = o; o.i = i; });
    const nb = this.bones.length; this.w = new Float32Array(n * nb); this.rest = new Float32Array(n * 2);
    for (let j = 0, q = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, q++) {
      const px = i / cols * W - b, py = j / rows * Hp - b; this.rest[q * 2] = this.X(px); this.rest[q * 2 + 1] = this.Y(py); uv[q * 2] = i / cols; uv[q * 2 + 1] = 1 - j / rows;
      let s = 0; for (let a = 0; a < nb; a++) { const d = min(...this.bones[a].seg.map(z => segDist(px, py, z))) / sh + .015, v = 1 / d ** 5; this.w[q * nb + a] = v; s += v; } for (let a = 0; a < nb; a++) this.w[q * nb + a] /= s;
      if (i < cols && j < rows) idx.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2);
    }
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = this.mat = new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide });
    const m = this.mesh = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false;
    const back = this.back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, color: 0xa9927a, side: THREE.DoubleSide })); back.position.z = -.055; back.frustumCulled = false;
    this.g.add(m, back); this.att = []; this.pose();
  }
  X(px) { return (px - this.anchor[0]) * this.k; } Y(py) { return (this.anchor[1] - py) * this.k; }
  attach(obj, px, py, bone = 0, z = .03) { this.g.add(obj); this.att.push({ obj, x: this.X(px), y: this.Y(py), b: typeof bone === 'string' ? this.by[bone].i : bone, z }); return obj; }
  pose() {
    for (const o of this.bones) {
      const c = cos(o.r), s = sin(o.r), a = c * o.sx, b = s * o.sx, cc = -s * o.sy, d = c * o.sy, e = o.px + o.tx - a * o.px - cc * o.py, f = o.py + o.ty - b * o.px - d * o.py;
      if (o.p == null) { o.m = [a, b, cc, d, e, f]; o.ang = o.r; } else { const p = this.bones[typeof o.p === 'string' ? (o.p = this.by[o.p].i) : o.p], [A, B, C, D, E, F] = p.m; o.m = [A * a + C * b, B * a + D * b, A * cc + C * d, B * cc + D * d, A * e + C * f + E, B * e + D * f + F]; o.ang = p.ang + o.r; }
    }
    const P = this.geo.attributes.position, nb = this.bones.length, ar = P.array, R = this.rest, W = this.w;
    for (let q = 0, n = P.count; q < n; q++) { const x = R[q * 2], y = R[q * 2 + 1]; let X = 0, Y = 0; for (let a = 0; a < nb; a++) { const w = W[q * nb + a]; if (w < .002) continue; const m = this.bones[a].m; X += w * (m[0] * x + m[2] * y + m[4]); Y += w * (m[1] * x + m[3] * y + m[5]); } ar[q * 3] = X; ar[q * 3 + 1] = Y; }
    P.needsUpdate = true;
    for (const t of this.att) { const m = this.bones[t.b].m; t.obj.position.set(m[0] * t.x + m[2] * t.y + m[4], m[1] * t.x + m[3] * t.y + m[5], t.z); t.obj.rotation.z = this.bones[t.b].ang + (t.r || 0); }
  }
}

const disc = (r, c, seg = 28) => new THREE.Mesh(new THREE.CircleGeometry(r, seg), new THREE.MeshBasicMaterial({ color: c }));
// The googly eyes glued on the rain-cloud drawing: loose pupils that rattle around.
export class Googly {
  constructor(r) { this.r = r; const g = this.g = new THREE.Group(); const rim = disc(r * 1.1, 0xb9c4cf), w = disc(r, 0xffffff), p = this.p = new THREE.Group(), pd = disc(r * .56, 0x15151c), hl = disc(r * .15, 0xffffff); w.position.z = .004; hl.position.set(-r * .2, r * .22, .006); p.position.z = .01; p.add(pd, hl); g.add(rim, w, p); this.x = this.y = this.vx = this.vy = 0; this.bl = 2 + Math.random() * 3; this.b = 1; }
  update(dt, lx = 0, ly = 0, ax = 0) { const M = this.r * .4, tx = lx * M, ty = ly * M - M * .25; this.vx += ((tx - this.x) * 90 - this.vx * 7 - ax * 3) * dt; this.vy += ((ty - this.y) * 90 - this.vy * 7) * dt; this.x += this.vx * dt; this.y += this.vy * dt; const d = Math.hypot(this.x, this.y); if (d > M) { this.x *= M / d; this.y *= M / d; this.vx *= -.5; this.vy *= -.5; } this.p.position.x = this.x; this.p.position.y = this.y; this.bl -= dt; if (this.bl < 0) this.bl = 1.6 + Math.random() * 3.5; this.b = this.shut ? .08 : this.bl < .13 ? .08 : 1; this.g.scale.y = damp(this.g.scale.y, this.b, 40, dt); }
}
const plane = (tex, w, h, extra) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, ...extra })); return m; };
export function spritePlane(n, h, border = 6) { const t = sticker(n, border), m = plane(t, h * t.userData.w / t.userData.h, h); m.castShadow = true; return m; }

const RIG = {
  zebra: { H: 1.95, a: [270, 752], bones: [{ id: 'root', at: [270, 752], seg: [[230, 230, 480, 190], [300, 300, 170, 500], [120, 530, 440, 530]] }, { id: 'head', p: 'root', at: [215, 215], seg: [[110, 50, 110, 225]] }, { id: 'tail', p: 'root', at: [472, 470], seg: [[500, 490, 510, 560]] }, { id: 'lf', p: 'root', at: [150, 570], seg: [[150, 610, 110, 745]] }, { id: 'lb', p: 'root', at: [390, 575], seg: [[380, 610, 400, 745]] }] },
  dino: { H: 1.55, a: [470, 555], bones: [{ id: 'root', at: [470, 555], seg: [[300, 300, 680, 290], [400, 400, 600, 390]] }, { id: 'n1', p: 'root', at: [235, 330], seg: [[150, 220, 200, 320]] }, { id: 'n2', p: 'n1', at: [155, 190], seg: [[140, 90, 145, 180]] }, { id: 'head', p: 'n2', at: [125, 60], seg: [[25, 90, 95, 35]] }, { id: 't1', p: 'root', at: [690, 370], seg: [[740, 380, 830, 420]] }, { id: 't2', p: 't1', at: [855, 420], seg: [[890, 420, 985, 385]] }, { id: 'lf', p: 'root', at: [310, 380], seg: [[310, 440, 250, 540]] }, { id: 'l1', p: 'root', at: [570, 430], seg: [[565, 475, 535, 535]] }, { id: 'l2', p: 'root', at: [640, 400], seg: [[640, 440, 645, 545]] }] },
  teapot: { H: 1.55, a: [420, 565], bones: [{ id: 'root', at: [420, 565], seg: [[420, 230, 420, 520], [300, 330, 560, 330]] }, { id: 'spout', p: 'root', at: [215, 350], seg: [[30, 170, 170, 330]] }, { id: 'hand', p: 'root', at: [610, 330], seg: [[700, 190, 790, 260], [790, 260, 700, 440]] }, { id: 'lid', p: 'root', at: [420, 190], seg: [[330, 70, 520, 70], [430, 30, 430, 90]] }], eyes: [[328, 236], [508, 236], 34], smile: [418, 478, .62] },
  rocket: { H: 1.95, a: [325, 890], bones: [{ id: 'root', at: [325, 890], seg: [[325, 420, 325, 830]] }, { id: 'nose', p: 'root', at: [320, 420], seg: [[315, 60, 320, 330]] }, { id: 'fl', p: 'root', at: [160, 640], seg: [[40, 770, 110, 680]] }, { id: 'fr', p: 'root', at: [490, 640], seg: [[620, 770, 540, 650]] }], eyes: [[250, 300], [392, 300], 44], smile: [320, 392, .66] },
  glove: { H: 1.7, a: [330, 695], bones: [{ id: 'root', at: [330, 695], seg: [[150, 400, 420, 600], [300, 350, 330, 640]] }, { id: 'f1', p: 'root', at: [150, 230], seg: [[150, 190, 190, 60]] }, { id: 'f2', p: 'root', at: [280, 210], seg: [[280, 170, 290, 40]] }, { id: 'f3', p: 'root', at: [390, 220], seg: [[395, 170, 410, 60]] }, { id: 'f4', p: 'root', at: [480, 260], seg: [[490, 210, 520, 110]] }, { id: 'th', p: 'root', at: [530, 430], seg: [[580, 400, 625, 340]] }], eyes: [[222, 158], [392, 178], 52], smile: [232, 470, .85] },
  sun: { H: 1.7, a: [400, 795], bones: [{ id: 'root', at: [400, 795], seg: [[300, 420, 500, 420]] }, { id: 'l', p: 'root', at: [400, 400], seg: [[60, 400, 150, 400]] }, { id: 'r', p: 'root', at: [400, 400], seg: [[650, 400, 740, 400]] }, { id: 't', p: 'root', at: [400, 400], seg: [[400, 60, 400, 150]] }], eyes: [[300, 350], [500, 350], 62], smile: [400, 505, 1.15] },
  snow: { H: 1.75, a: [310, 582], bones: [{ id: 'root', at: [310, 582], seg: [[330, 270, 330, 520]] }, { id: 'a1', p: 'root', at: [330, 260], seg: [[160, 220, 30, 230]] }, { id: 'a2', p: 'root', at: [330, 260], seg: [[180, 380, 40, 440]] }, { id: 'a3', p: 'root', at: [330, 260], seg: [[460, 270, 600, 290]] }, { id: 'a4', p: 'root', at: [330, 260], seg: [[480, 130, 580, 80]] }, { id: 'a5', p: 'root', at: [330, 260], seg: [[330, 130, 345, 30]] }], eyes: [[270, 235], [388, 235], 46], smile: [328, 318, .72] },
  cloud: { H: 1.35, a: [470, 548], bones: [{ id: 'root', at: [470, 548], seg: [[330, 330, 640, 330]] }, { id: 'l', p: 'root', at: [300, 350], seg: [[60, 340, 150, 300]] }, { id: 'r', p: 'root', at: [680, 350], seg: [[800, 330, 890, 340]] }, { id: 't', p: 'root', at: [470, 330], seg: [[250, 100, 560, 70]] }], eyes: [[...META.cloudEyes[0]], [...META.cloudEyes[1]], 36], smile: [META.cloudSmile[0], META.cloudSmile[1], .88] },
};
const SQ = [0xffdf50, 0xea4b17, 0xea4b17, 0xf9a044, 0xea4b17, 0xf3ec5c, 0xea4b17, 0xffdf50];

export class Hero {
  constructor(id, scale = 1) {
    this.id = id; this.g = new THREE.Group(); this.in = new THREE.Group(); this.g.add(this.in); this.in.scale.setScalar(scale); this.t = Math.random() * 9; this.eyes = []; this.lean = 0; this.hopY = 0; this.vy = 0; this.joy = 0; this.fear = 0; this.talk = 0; this.sq = 0; this.sqv = 0; this.face = 1; this.spin = 0;
    if (id === 'giraffe') this.buildGiraffe(); else if (id === 'monkey') this.buildMonkey(); else {
      const R = RIG[id], p = this.p = new Puppet({ sprite: id, H: R.H, anchor: R.a, bones: R.bones }); this.H = R.H; this.in.add(p.g);
      if (R.eyes) for (const q of [0, 1]) { const e = new Googly(R.eyes[2] * p.k); p.attach(e.g, ...R.eyes[q], 0, .04 + q * .001); this.eyes.push(e); }
      if (R.smile) { const [w] = META.spr.smile, s = this.smile = spritePlane('smile', META.spr.smile[1] * R.smile[2] * p.k * (META.spr.cloud[0] / 1082), 0); s.castShadow = false; p.attach(s, R.smile[0], R.smile[1], 0, .035); if (id !== 'cloud') s.geometry.scale(1, 1, 1); }
      if (id === 'sun') this.buildRays(R);
      if (id === 'rocket') { const f = this.fl = new Puppet({ sprite: 'flame', H: 1.0, anchor: [205, 20], grid: 10, bones: [{ at: [205, 20], seg: [[40, 60, 370, 60]] }, ...[50, 150, 250, 350].map((x, i) => ({ id: 'q' + i, p: 0, at: [x, 130], seg: [[x, 230, x, 470]] }))] }); f.g.position.set(0, .12, -.03); this.in.add(f.g); p.g.position.y = .5; this.H = 2.3; }
    }
  }
  buildRays(R) {
    const pl = META.place, b = pl.sun, k = META.spr.sun[0] / (b[2] * 1000) * this.p.k, G = this.rays = new THREE.Group(); G.position.set(0, this.H / 2, -.1); this.in.add(G); const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2; this.rayL = [];
    for (const n of ['y1', 'y2', 'y3', 'r1', 'r2', 'r3', 'r4']) { const [x, y, w, h] = pl['ray_' + n], s = spritePlane('ray_' + n, h * 699 * k, 5); s.position.set((x + w / 2 - cx) * 1000 * k, -(y + h / 2 - cy) * 699 * k, 0); const h2 = new THREE.Group(); h2.add(s); G.add(h2); this.rayL.push(h2); }
    G.scale.setScalar(.92);
  }
  buildGiraffe() {
    this.H = 2.6; this.neck = []; const B = this.body = new Puppet({ sprite: 'gir_body', H: 1.0, bones: [{ id: 'root', at: [160, 265], seg: [[150, 60, 150, 230]] }, { id: 'tail', p: 'root', at: [280, 170], seg: [[305, 40, 300, 120]] }] }); this.in.add(B.g);
    const Hd = this.head = new Puppet({ sprite: 'gir_head', H: 1.02, anchor: [150, 330], bones: [{ id: 'root', at: [150, 330], seg: [[60, 260, 240, 260]] }, { id: 'el', p: 'root', at: [90, 120], seg: [[60, 70, 75, 60]] }, { id: 'er', p: 'root', at: [220, 130], seg: [[270, 110, 285, 125]] }] }); this.in.add(Hd.g); this.setNeck(3);
  }
  setNeck(n) {
    n = clamp(n, 2, 9); while (this.neck.length < n) { const i = this.neck.length, s = .44, m = new THREE.Mesh(new THREE.BoxGeometry(s, s, .05), new THREE.MeshBasicMaterial({ color: SQ[i % 8], map: crayonTex() })); m.castShadow = true; m.userData = { a: 0, v: 0, jx: ((i * 37) % 7 - 3) * .012, jr: ((i * 53) % 9 - 4) * .035, pop: 0 }; this.in.add(m); this.neck.push(m); }
    while (this.neck.length > n) this.in.remove(this.neck.pop());
  }
  buildMonkey() {
    this.H = 1.6; const p = this.p = new Puppet({ sprite: 'monkey', H: 1.6, anchor: [465, 785], bones: [{ id: 'root', at: [465, 785], seg: [[250, 400, 700, 400], [465, 100, 465, 700]] }, { id: 'el', p: 'root', at: [90, 260], seg: [[20, 260, 60, 260]] }, { id: 'er', p: 'root', at: [860, 330], seg: [[900, 330, 970, 330]] }] }); this.in.add(p.g);
    for (const [x, y, r] of META.pupils) { const e = disc(r * p.k, 0x15151c), h = disc(r * p.k * .24, 0xffffff); h.position.set(-r * p.k * .3, r * p.k * .32, .003); e.add(h); const o = new THREE.Group(); o.add(e); p.attach(o, x, y, 0, .03); this.eyes.push({ g: o, r: r * p.k, update: (dt, lx, ly) => { e.position.x = damp(e.position.x, lx * r * p.k * .3, 9, dt); e.position.y = damp(e.position.y, ly * r * p.k * .3, 9, dt); } }); }
    const m = this.smile = spritePlane('mouth', 117 * p.k * META.mouthAt[2] / 443 * 1.15, 0); m.castShadow = false; p.attach(m, META.mouthAt[0], META.mouthAt[1], 0, .03);
  }
  hop(v = 5) { if (this.hopY <= .02) this.vy = v; }
  squash(v = 6) { this.sqv -= v; }
  update(dt, st = {}) {
    dt = min(dt, .05); this.t += dt; const t = this.t, { lean = 0, lx = 0, ly = 0, run = 0, ax = 0 } = st; this.lean = damp(this.lean, lean, 9, dt); this.joy = max(0, this.joy - dt * .55); this.fear = max(0, this.fear - dt * 1.4); this.talk = max(0, this.talk - dt);
    if (this.hopY > 0 || this.vy > 0) { this.hopY += this.vy * dt; this.vy -= 17 * dt; if (this.hopY <= 0) { this.hopY = 0; this.squash(3 + abs(this.vy) * .35); this.vy = 0; } }
    this.sqv += (-this.sq * 210 - this.sqv * 12) * dt; this.sq += this.sqv * dt; const sq = clamp(this.sq + sin(t * 3.1) * .012, -.38, .38);
    this.in.position.y = this.hopY; this.in.scale.y = this.in.scale.z * (1 + sq); this.in.scale.x = this.in.scale.z * (1 - sq * .7) * (this.flip ? this.face : 1); this.in.rotation.z = -this.lean * .28 + sin(t * 14) * .04 * this.fear + (this.joy > 0 ? sin(t * 9) * .1 * min(1, this.joy) : 0);
    if (this.id === 'dino') { this.flip = true; if (abs(lean) > .25) this.want = lean > 0 ? -1 : 1; this.face = damp(this.face, this.want || 1, 14, dt); if (abs(this.face) < .05) this.face = .05 * (this.want || 1); }
    const e = this.p?.by, w = sin(t * 7.5), w2 = sin(t * 2.2), J = min(1, this.joy) + run;
    switch (this.id) {
      case 'zebra': e.root.sx = 1; e.head.r = w2 * .07 + w * .09 * J - this.lean * .18; e.head.ty = w * .02; e.tail.r = sin(t * 6) * .45; e.lf.r = sin(t * 11) * .2 * min(1, J + .12); e.lb.r = -sin(t * 11) * .2 * min(1, J + .12); break;
      case 'dino': e.n1.r = w2 * .1 + this.lean * .12 * this.face; e.n2.r = sin(t * 2.2 - .7) * .13; e.head.r = sin(t * 2.2 - 1.3) * .12 + (this.talk > 0 ? sin(t * 22) * .1 : 0); e.t1.r = sin(t * 3) * .1; e.t2.r = sin(t * 3 - .9) * .22; e.lf.r = sin(t * 10) * .16 * min(1, J + .1); e.l1.r = sin(t * 10) * .18 * min(1, J + .1); e.l2.r = -sin(t * 10) * .14 * min(1, J + .1); break;
      case 'teapot': e.lid.ty = max(0, sin(t * 6)) * .05 * (1 + J * 2); e.lid.r = w * .03 * (1 + J); e.spout.r = w2 * .07 + J * .12 * w; e.hand.r = -w2 * .06; break;
      case 'rocket': e.nose.r = w2 * .03 - this.lean * .1; e.fl.r = w * .04; e.fr.r = -w * .04; { const f = this.fl; f.bones.forEach((o, i) => { if (i) { o.r = sin(t * 13 + i * 1.7) * .13 + sin(t * 23 + i) * .06; o.sy = 1 + sin(t * 17 + i * 2.1) * .16 + J * .25; } }); f.pose(); this.p.g.position.y = .5 + sin(t * 4) * .03; } break;
      case 'glove': for (let i = 1; i <= 4; i++) e['f' + i].r = sin(t * 5 + i * .6) * .07 * (1 + J * 1.4); e.th.r = sin(t * 5) * .14; e.root.r = sin(t * 2.5) * .04; break;
      case 'sun': e.l.tx = -abs(sin(t * 2.6)) * .02; e.r.tx = -e.l.tx; this.rays.rotation.z = -t * .35 - J * t * .2 % 6.28; this.rayL.forEach((r, i) => r.scale.setScalar(1 + sin(t * 4.5 + i * 1.8) * .07 + J * .1)); break;
      case 'snow': for (let i = 1; i <= 5; i++) e['a' + i].r = sin(t * 3 + i * 1.3) * .09 * (1 + J); break;
      case 'cloud': e.l.ty = sin(t * 2.4) * .05; e.r.ty = sin(t * 2.4 + 2) * .05; e.t.ty = sin(t * 2.4 + 1) * .04; break;
      case 'monkey': e.el.r = w * .12; e.er.r = -w * .12; break;
      case 'giraffe': this.poseNeck(dt, t, J); break;
    }
    if (this.spin) { this.sp = (this.sp || 0) + dt * this.spin; this.in.rotation.z += this.sp; }
    if (this.smile) { const o = this.talk > 0 ? 1 + abs(sin(t * 16)) * .6 : 1 + this.fear * .5 + J * .15; this.smile.scale.set(1 - this.fear * .25, o, 1); }
    for (const q of this.eyes) q.update(dt, lx, ly + this.fear * .6, ax);
    this.p?.pose();
  }
  poseNeck(dt, t, J) {
    const B = this.body, n = this.neck.length; B.by.tail.r = sin(t * 5) * .25; B.pose(); let x = -.02, y = .9, a = 0; const s = .44;
    this.neck.forEach((m, i) => { const d = m.userData, tgt = -this.lean * .13 + sin(t * 1.9 - i * .55) * (.05 + J * .05); d.v += ((tgt - d.a) * 70 - d.v * 7) * dt; d.a += d.v * dt; a += d.a; d.pop = min(1, d.pop + dt * 4); const sc = d.pop < 1 ? 1 + sin(d.pop * PI) * .5 : 1; m.position.set(x - sin(a) * s * .46 + d.jx, y + cos(a) * s * .46, .02 + (i % 2) * .012); m.rotation.z = a + d.jr; m.scale.setScalar(sc * min(1, .2 + d.pop)); x -= sin(a) * s * .9; y += cos(a) * s * .9; });
    const h = this.head; h.g.position.set(x, y - .12, .06); h.g.rotation.z = a * .6 + sin(t * 2.3) * .05; h.by.el.r = sin(t * 6) * .12; h.by.er.r = -sin(t * 6) * .12; h.pose(); this.H = y + .85;
  }
}
export { plane, disc, glowTex, canvasTex };
