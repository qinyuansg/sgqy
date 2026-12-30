// The paper-plate monkey, grown giant. He is a tease, not a villain: he only wants someone to play with.
import * as THREE from 'three';
import { META, sticker, tex, canvasTex, crayonTex } from './assets.js';
import { Puppet, Hero, disc, plane, damp, clamp, lerp } from './puppet.js';
import { Toy } from './toy.js';
const { sin, cos, abs, min, max, PI } = Math, INK = '#1d3b36';
const S = 5.4 / 792;            // drawing pixels to world units
let mouths;
function mouthTex() {
  if (mouths) return mouths; const L = (g, w = 13) => { g.strokeStyle = INK; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
  const mk = f => canvasTex(320, 220, g => { L(g); f(g); });
  mouths = {
    o: mk(g => { g.fillStyle = '#6b1622'; g.beginPath(); g.ellipse(160, 108, 58, 74, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#e8616c'; g.beginPath(); g.ellipse(160, 152, 36, 24, 0, 0, 7); g.fill(); }),
    laugh: mk(g => { g.fillStyle = '#6b1622'; g.beginPath(); g.moveTo(40, 44); g.quadraticCurveTo(160, 78, 280, 44); g.quadraticCurveTo(268, 196, 160, 200); g.quadraticCurveTo(52, 196, 40, 44); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(62, 54); g.quadraticCurveTo(160, 82, 258, 54); g.lineTo(250, 84); g.quadraticCurveTo(160, 108, 70, 84); g.fill(); g.fillStyle = '#e8616c'; g.beginPath(); g.ellipse(160, 172, 56, 24, 0, 0, 7); g.fill(); }),
    grin: mk(g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(34, 74); g.quadraticCurveTo(160, 122, 286, 74); g.quadraticCurveTo(262, 168, 160, 170); g.quadraticCurveTo(58, 168, 34, 74); g.fill(); g.stroke(); L(g, 7); for (const x of [84, 122, 160, 198, 236]) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x, 164); g.stroke(); } }),
    tongue: mk(g => { g.beginPath(); g.moveTo(50, 70); g.quadraticCurveTo(160, 130, 270, 70); g.stroke(); g.fillStyle = '#f0707c'; g.beginPath(); g.moveTo(150, 106); g.quadraticCurveTo(150, 190, 192, 188); g.quadraticCurveTo(230, 184, 222, 96); g.fill(); g.stroke(); }),
    wavy: mk(g => { g.beginPath(); g.moveTo(40, 110); for (let i = 0; i <= 40; i++) g.lineTo(40 + i * 6, 110 + Math.sin(i * .8) * 20); g.stroke(); }),
  }; return mouths;
}
export class Boss {
  constructor(color = 0xf25b3a) {
    const g = this.g = new THREE.Group(); this.t = 0; this.mood = 0; this.look = { x: 0, y: 0 }; this.mouthMode = 'smile'; this.arms = []; this.sh = 0; this.bl = 2; this.talkT = 0; this.peekK = 0; this.hugK = 0;
    const brown = new THREE.MeshLambertMaterial({ map: tex('brown'), side: THREE.DoubleSide }), cream = new THREE.MeshBasicMaterial({ color: 0xfff0d2, side: THREE.DoubleSide }), blk = new THREE.MeshBasicMaterial({ color: 0x1d1b22, side: THREE.DoubleSide });
    // body: painted card, cut by hand
    const sh = new THREE.Shape(); sh.moveTo(-2.3, 0); sh.quadraticCurveTo(-2.9, 2.2, -1.9, 4.4); sh.quadraticCurveTo(0, 5.2, 1.9, 4.4); sh.quadraticCurveTo(2.9, 2.2, 2.3, 0); sh.closePath();
    const bg = new THREE.ShapeGeometry(sh, 14), uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .4, uv.getY(i) * .4);
    const body = this.body = new THREE.Group(), bm = new THREE.Mesh(bg, brown), bo = new THREE.Mesh(bg, blk); bo.scale.set(1.035, 1.02, 1); bo.position.z = -.05; const belly = new THREE.Mesh(new THREE.CircleGeometry(1.55, 30), cream); belly.position.set(0, 1.9, .03); belly.scale.y = 1.15; const bow = this.bow = new THREE.Group(); body.add(bo, bm, belly); g.add(body); bm.castShadow = true;
    for (const s of [-1, 1]) { const t = new THREE.Shape(); t.moveTo(0, 0); t.lineTo(s * .75, .42); t.lineTo(s * .75, -.42); const m = new THREE.Mesh(new THREE.ShapeGeometry(t), new THREE.MeshBasicMaterial({ color: 0xc21f2e, side: THREE.DoubleSide })); bow.add(m); } bow.add(disc(.2, 0xe8352e)); bow.position.set(0, 4.0, .3); body.add(bow);
    // head from the drawing
    const p = this.p = new Puppet({ sprite: 'monkey', H: 5.4, anchor: [465, 700], bones: [{ id: 'root', at: [465, 700], seg: [[250, 400, 700, 400], [465, 100, 465, 700]] }, { id: 'el', p: 'root', at: [100, 260], seg: [[20, 260, 60, 260]] }, { id: 'er', p: 'root', at: [860, 330], seg: [[900, 330, 970, 330]] }] });
    p.g.position.set(0, 4.35, .35); g.add(p.g); this.head = p.g; this.pup = [];
    for (const [x, y, r] of META.pupils) { const o = new THREE.Group(), d = disc(r * S, 0x15151c), h = disc(r * S * .26, 0xffffff); h.position.set(-r * S * .3, r * S * .34, .01); d.add(h); o.add(d); const lid = new THREE.Group(), l1 = disc(r * S * 1.5, 0xfff0d2); const ln = new THREE.Mesh(new THREE.TorusGeometry(r * S * 1.0, .05, 5, 16, PI), blk); ln.rotation.z = PI; lid.add(l1, ln); lid.position.z = .02; ln.position.z = .01; lid.visible = false; o.add(lid); p.attach(o, x, y, 0, .06); this.pup.push({ d, lid, r: r * S }); }
    this.brows = [[363, 118, 1], [594, 112, -1]].map(([x, y, s]) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.09, 1.0, 3, 8), blk), o = new THREE.Group(); m.rotation.z = PI / 2; m.scale.z = .2; o.add(m); p.attach(o, x, y, 0, .08); o.visible = false; return { o, s, m }; });
    this.mSmile = plane(sticker('mouth', 0), META.mouthAt[2] * S * 1.25, 117 / 443 * META.mouthAt[2] * S * 1.25, { alphaTest: .3 }); this.mAlt = plane(mouthTex().laugh, 2.2, 1.5, { alphaTest: .4 }); this.mAlt.visible = false; const mg = this.mg = new THREE.Group(); mg.add(this.mSmile, this.mAlt); p.attach(mg, META.mouthAt[0], META.mouthAt[1] - 6, 0, .06);
    // painted face from the make-up studio
    const [w, h] = META.spr.monkey; this.paint = new THREE.Mesh(new THREE.PlaneGeometry(w * S, h * S), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); this.paint.visible = false; p.attach(this.paint, w / 2, h / 2, 0, .045);
    // arms with giant crayons
    for (const s of [-1, 1]) {
      const a = { s, up: new THREE.Group(), lo: new THREE.Group(), hx: s * 3.1, hy: 2.4, tx: s * 3.1, ty: 2.4, sw: 0 }; const cap = (L, w) => { const G = new THREE.Group(), c = new THREE.CapsuleGeometry(w, L, 4, 12), m = new THREE.Mesh(c, brown), o = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ color: 0x1d1b22, side: THREE.BackSide })); m.position.y = o.position.y = -L / 2; o.scale.set(1.13, 1.05, 1.13); m.castShadow = true; G.add(o, m); return G; };
      a.up.add(cap(2.1, .42)); a.lo.add(cap(2.0, .36)); const hand = a.hand = new THREE.Group(), pd = new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 10), new THREE.MeshLambertMaterial({ color: 0xffe9c4 })); pd.scale.z = .7; hand.add(pd);
      const cr = new Toy().cyl(.24, 2.4, 0, .75, 0, color, { seg: 10 }).cyl(.25, .4, 0, .2, 0, 0xffffff, { seg: 10, line: .02 }).cone(.24, .55, 0, 2.2, 0, color, { seg: 10 }).build(); hand.add(cr); a.crayon = cr; hand.position.set(0, -2.0, .35); a.lo.add(hand); a.lo.position.y = -2.1; a.up.add(a.lo); a.up.position.set(s * 2.0, 3.9, .28); g.add(a.up); this.arms.push(a);
    }
  }
  setPaint(url) { if (!url) { this.paint.visible = false; return; } const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.paint.material.map = t; this.paint.material.needsUpdate = true; this.paint.visible = true; }; im.src = url; }
  mouth(m, sec = 1) { this.mouthMode = m; this.mouthT = sec; }
  swing(side = 1) { const a = this.arms[side > 0 ? 1 : 0]; a.sw = 1; if (Math.random() < .4) this.mouth(['o', 'grin', 'tongue'][Math.random() * 3 | 0], .5); }
  raise(on) { this.raised = on; } laugh(s = 1.2) { this.mouth('laugh', s); this.shake = s; } peek(on) { this.peek_ = on; } hug(on) { this.hug_ = on; }
  update(dt, st = {}) {
    dt = min(dt, .05); this.t += dt; const t = this.t, m = this.mood; this.mouthT = max(0, (this.mouthT || 0) - dt); this.shake = max(0, (this.shake || 0) - dt); this.peekK = damp(this.peekK, this.peek_ ? 1 : 0, 9, dt); this.hugK = damp(this.hugK, this.hug_ ? 1 : 0, 6, dt);
    const bob = abs(sin(t * (3.8 + m * 1.2))) * (.1 + m * .06), hd = this.head; hd.position.y = 4.35 + bob + (this.shake ? abs(sin(t * 22)) * .22 : 0) - this.peekK * .3; hd.rotation.z = sin(t * 1.9) * .05 * (1 + m * .7) - clamp(this.look.x * .06, -.12, .12); hd.position.x = damp(hd.position.x, clamp(this.look.x * .22, -.6, .6), 4, dt); this.body.rotation.z = -hd.rotation.z * .5; this.body.scale.y = 1 + bob * .12; hd.scale.setScalar(1 + this.hugK * .05);
    const e = this.p.by; e.el.r = sin(t * 7) * .09 * (1 + m); e.er.r = -sin(t * 7) * .09 * (1 + m); this.p.pose();
    this.bl -= dt; if (this.bl < -.12) this.bl = 1.4 + Math.random() * 3; const shut = this.bl < 0 || this.hugK > .5 || (this.shake > .1 && this.mouthMode === 'laugh');
    for (const q of this.pup) { q.lid.visible = shut; q.d.visible = !shut; const lx = clamp(this.look.x * .28, -.5, .5) * q.r, ly = (-.32 + (this.look.y || 0)) * q.r; q.d.position.x = damp(q.d.position.x, lx, 10, dt); q.d.position.y = damp(q.d.position.y, ly, 10, dt); q.d.scale.setScalar(damp(q.d.scale.x, m > 1 ? .8 : 1, 6, dt)); }
    for (const b of this.brows) { b.o.visible = m > 0 && !this.hug_; b.m.rotation.z = PI / 2 - b.s * (m > 1 ? .5 : .22) - 0; b.m.position.y = m > 1 ? -.16 + sin(t * 16) * .03 : .06; }
    const alt = this.mouthT > 0 && this.mouthMode !== 'smile'; this.mSmile.visible = !alt; this.mAlt.visible = alt; if (alt) this.mAlt.material.map = mouthTex()[this.mouthMode]; this.mg.scale.y = this.talking ? .7 + abs(sin(t * 15)) * .7 : 1;
    for (const a of this.arms) {
      const s = a.s; let tx = s * 3.15 + sin(t * 2.4 + s) * .2, ty = 2.3 + sin(t * 3.1 + s * 2) * .25 + (m > 1 ? 1.2 + sin(t * 9 + s) * .4 : 0), k = 7;
      if (this.raised) { tx = s * 2.6 + sin(t * 20 + s) * .12; ty = 7.6 + sin(t * 23) * .12; k = 10; } if (a.sw > 0) { a.sw -= dt * 2.6; if (a.sw > .55) { tx = s * 3.3; ty = 7.4; k = 22; } else { tx = -s * .6; ty = 1.5; k = 34; } }
      if (this.peekK > .3) { tx = s * 1.0; ty = 7.6; k = 14; } if (this.hugK > .2) { tx = s * lerp(4.4, 1.55, this.hugIn || 0); ty = lerp(4.6, 2.3, this.hugIn || 0); k = 12; }
      a.crayon.visible = this.peekK < .4 && this.hugK < .4; a.hx = damp(a.hx, tx, k, dt); a.hy = damp(a.hy, ty, k, dt);
      const ox = s * 2.0, oy = 3.9, dx = a.hx - ox, dy = a.hy - oy, D = clamp(Math.hypot(dx, dy), .8, 4.05), A = 2.1, B = 2.0, base = Math.atan2(dx, -dy), c1 = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), c2 = Math.acos(clamp((A * A + B * B - D * D) / (2 * A * B), -1, 1)); a.up.rotation.z = base + s * c1; a.lo.rotation.z = -s * (PI - c2); a.up.position.z = this.hugK > .2 ? lerp(.9, 2.75, this.hugK) : a.sw > 0 || this.peekK > .3 ? .9 : .28; a.aim = damp(a.aim ?? -s * 1.1, a.sw > .55 ? s * .5 : a.sw > 0 ? s * 1.9 : this.raised ? -s * .25 : -s * (1.15 + sin(t * 2.6 + s) * .15), 16, dt); a.hand.rotation.z = a.aim - (a.up.rotation.z + a.lo.rotation.z);
    }
  }
}
// Level ten turns the tables: the monkey drives and all nine friends do the teasing.
export class Friends {
  constructor() { this.g = new THREE.Group(); this.mood = 0; this.look = { x: 0, y: 0 }; this.list = ['sun', 'cloud', 'rocket', 'dino', 'giraffe', 'teapot', 'zebra', 'snow', 'glove'].map((id, i) => { const h = new Hero(id, i < 3 ? 1.9 : 1.55), r = i < 3; h.base = r ? [(i - 1) * 3.4, 4.1, -1.2] : [((i - 3) - 2.5) * 1.75, (i % 2) * .5, (i % 2) * -.5]; h.g.position.set(...h.base); this.g.add(h.g); return h; }); this.i = 0; }
  setPaint() { } mouth() { } raise(on) { this.raised = on; } peek(on) { this.peek_ = on; } hug(on) { this.hug_ = on; }
  swing() { const h = this.list[this.i = (this.i + 1 + (Math.random() * 3 | 0)) % this.list.length]; h.hop(6.5); h.joy = 1; h.talk = .4; }
  laugh() { this.list.forEach((h, i) => setTimeout(() => { h.hop(5); h.joy = 1.2; h.talk = .8; }, i * 60)); }
  update(dt) { this.list.forEach((h, i) => { if (this.raised || this.hug_) h.joy = 1; if (this.hug_ && h.hopY === 0 && Math.random() < dt * 3) h.hop(5); h.g.scale.y = damp(h.g.scale.y, this.peek_ ? .15 : 1, 12, dt); h.update(dt, { lx: clamp(this.look.x * .3, -1, 1), ly: -.4, run: this.mood * .4 }); }); }
}
