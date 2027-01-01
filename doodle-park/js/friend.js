// The ten drawings as living clay friends. Body, head, tail and eyes move on their own, so everyone can look, blink, cheer and hug.
import * as THREE from 'three';
import { load, ready, matOf } from './pack.js';
import { Kit, OUT, keep, scrap } from './kit.js';
import { clay } from './mat.js';
import { talker, level } from './audio.js';
import { remember } from './again.js';
const { sin, cos, PI, max, min, abs, exp } = Math, INK = 0x261d33;
export const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), damp = (a, b, r, dt) => lerp(a, b, 1 - exp(-r * dt));
// s: size when riding, c/y0: centre and sole in model units, yaw: turns the model so it faces the player.
const CFG = {
  sun: { s: .96, c: [.007, 0], y0: .62, face: { part: 'body', x: 0, y: .02, z: .46, k: 1, pad: [0xffc226, .43, .5] }, spin: 1 },
  zebra: { s: .84, c: [-.12, 0], y0: 0, head: 'head', tail: 'tail', eyes: [['eyeL'], ['eyeR']], arc: .05 },
  cloud: { s: 1.16, c: [.02, 0], y0: 1.80, eyes: [['eyeL'], ['eyeR']], arc: .085, float: 1 },
  dino: { s: .68, c: [0, 0], y0: 0, yaw: PI / 2 - .95, bones: 1, eyes: [['eyeL'], ['eyeR']], arc: .085 },
  giraffe: { s: .86, c: [.05, 0], y0: 0, head: 'head', tail: 'tail', chain: ['b7', 'b6', 'b1', 'b2', 'b3', 'b4', 'b5'], eyes: [['eyeL'], ['eyeR']], arc: .045 },
  teapot: { s: .80, c: [0, 0], y0: 0, lid: 'lid', face: { part: 'body', x: 0, y: 1.10, z: 0, k: .92, on: 1, eyeOn: 'lid' } },
  snow: { s: 1.16, c: [.02, .295], y0: .68, face: { part: 'body', x: .02, y: -.02, z: .06, k: .62, pad: [0xfff3df, .235, .8] }, float: .5, spin: .5 },
  rocket: { s: .66, c: [0, 0], y0: .1, flame: 'flame', face: { part: 'hatch', x: -.12, y: -.33, z: .085, k: 1.05, rz: -.24 } },
  glove: { s: .92, c: [1.12, 0], y0: .36, face: { part: 'body', x: -.09, y: .20, z: 0, k: 1, on: 1, gap: 1.28, drop: .42 } },
  monkey: { s: .84, c: [0, 0], y0: 0, head: 'head', tail: 'tail', arm: 'arm', eyes: [['eyeL', 'pupL'], ['eyeR', 'pupR']], arc: .085 },
};
export const IDS = Object.keys(CFG);
const packOf = id => 'f_' + (id === 'glove' ? 'glove' : id);
export const loadFriend = id => load(packOf(id));
export const friendReady = id => !!ready(packOf(id));
const wob = { rays: clay({ side: 2, own: 1, vert: '{ float ra = length( position.xy ), an = atan( position.y, position.x ); transformed.xy += vec2( - position.y, position.x ) * sin( uTime * 2.4 + an * 3. ) * .045 * ra; transformed.z += sin( uTime * 1.7 + an * 5. ) * .05 * ra; }' }), flame: clay({ side: 2, own: 1, vert: '{ float d = - position.y; transformed.x += sin( uTime * 13. + position.z * 9. + d * 5. ) * .05 * d; transformed.z += cos( uTime * 11. + position.x * 9. + d * 6. ) * .05 * d; transformed.y -= ( .5 + .5 * sin( uTime * 17. + position.x * 14. ) ) * .10 * d; }' }) };
// Front surface height of a mesh at (x, y).
const surf = (geo, x, y) => { const p = geo.attributes.position.array, I = geo.index.array; let z = -9; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, d = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1]); if (abs(d) < 1e-9) continue; const u = ((x - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (y - p[a + 1])) / d, v = ((p[b] - p[a]) * (y - p[a + 1]) - (x - p[a]) * (p[b + 1] - p[a + 1])) / d; if (u >= -.01 && v >= -.01 && u + v <= 1.01) z = max(z, p[a + 2] + u * (p[b + 2] - p[a + 2]) + v * (p[c + 2] - p[a + 2])); } return z < -8 ? 0 : z; };
let ARC; export const arcMesh = r => { ARC ||= keep(new Kit().tor(1, .22, 0, -.35, 0, INK, { arc: PI, su: 14, seg: 6, gl: .5 }).geo({ ao: false })); const m = new THREE.Mesh(ARC, clay()); m.scale.setScalar(r); m.visible = false; return m; };
// The shade that was baked under the eyeballs would lie on the face like a bruise whenever they close. It goes away, once for each model.
function bare(P, eyes) { if (P.bare) return; P.bare = true; for (const [k] of eyes) { const d = P.parts[k], h = P.parts[d.up] || P.parts.body, S = d.geo.boundingSphere, r = S.radius, x = d.t[0] + S.center.x - h.t[0], y = d.t[1] + S.center.y - h.t[1], z = d.t[2] + S.center.z - h.t[2], p = h.geo.attributes.position.array, M = h.geo.attributes.aM.array; for (let i = 0, j = 0; i < M.length; i += 4, j += 3) { const q = Math.hypot(p[j] - x, p[j + 1] - y, p[j + 2] - z) / r; if (q < 2.2) M[i] = min(M[i], 20 + 235 * clamp(q - 1.2) ** 2); } } }
const eyeGeo = {}; function eyeMesh(r) { const g = eyeGeo[r] ||= keep(new Kit().ball(r, 0, 0, 0, INK, { sz: .55, seg: 14, gl: .85 }).ball(r * .3, -r * .32, r * .36, r * .46, 0xffffff, { seg: 8, sz: .5 }).ball(r * .14, r * .3, -r * .28, r * .5, 0xffffff, { seg: 6, sz: .5 }).geo({ ao: false })); const m = new THREE.Mesh(g, clay()); m.castShadow = false; return m; }

// Make-up: one transparent picture (500 x 396) laid over the monkey's face from the front. He wears it everywhere.
const MK = { uPaint: { value: null }, uOn: { value: 0 } }; let faceMat; const painted = () => faceMat ||= clay({ own: 1, uniforms: MK, fdef: 'uniform sampler2D uPaint; uniform float uOn;', paint: 'if ( uOn > .5 ) { vec4 pt = texture2D( uPaint, vec2( ( vOb.x + .791 ) / 1.582, ( vOb.y + .297 ) / 1.235 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, pt.rgb, pt.a * smoothstep( -.05, .07, vOb.z ) ); }' });
export const PAINT = { canvas: null, tex: null };
export async function wearPaint(url, always) {
  if (!url && !always) { MK.uOn.value = 0; return; } const c = PAINT.canvas ||= Object.assign(document.createElement('canvas'), { width: 500, height: 396 }), g = c.getContext('2d', { willReadFrequently: true }); if (!PAINT.tex) { PAINT.tex = new THREE.CanvasTexture(c); PAINT.tex.colorSpace = THREE.SRGBColorSpace; MK.uPaint.value = PAINT.tex; }
  g.clearRect(0, 0, 500, 396); if (url) await new Promise(r => { const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, 500, 396); r(); }; im.onerror = r; im.src = url; }); remember(c); PAINT.tex.needsUpdate = true; MK.uOn.value = 1;
}
export class Friend {
  constructor(id) {
    const c = CFG[id], P = ready(packOf(id)); Object.assign(this, { id, c, P, o: new THREE.Group(), g: new THREE.Group(), q: new THREE.Group(), parts: {}, rest: {}, eyes: [], t: Math.random() * 9, acts: [], moodK: 0, mood: 'calm', yaw: 0, yawV: 0, lx: 0, ly: 0, tx: 0, ty: 0, blink: 2 + Math.random() * 3, flatK: 1, size: 1, lean: 0, beat: 0 });
    this.o.add(this.g); this.g.add(this.q); this.q.position.set(-c.c[0], -c.y0, -c.c[1]); this.base = c.yaw || 0;
    for (const k in P.parts) { const d = P.parts[k]; let m; if (d.geo.attributes.skinIndex) { const B = P.skel.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); return o; }); P.skel.forEach((b, i) => b.p >= 0 && B[b.p].add(B[i])); m = new THREE.SkinnedMesh(d.geo, matOf(P, d)); m.add(B[P.skel.findIndex(b => b.p < 0)]); m.bind(new THREE.Skeleton(B, B.map((_, i) => new THREE.Matrix4().fromArray(P.inv, i * 16))), new THREE.Matrix4()); m.frustumCulled = false; this.B = Object.fromEntries(B.map(b => [b.name.replace(/.*_/, ''), b])); this.bones = B; this.boneRest = B.map(b => b.quaternion.clone()); }
      else m = new THREE.Mesh(d.geo, id === 'sun' && k === 'rays' ? wob.rays : id === 'rocket' && k === 'flame' ? wob.flame : id === 'monkey' && k === 'head' ? painted() : matOf(P, d)); m.position.fromArray(d.t); m.castShadow = m.receiveShadow = true; this.parts[k] = m; }
    for (const k in P.parts) { const d = P.parts[k], up = d.up && this.parts[d.up]; if (up) this.parts[k].position.sub(up.position); (up || this.q).add(this.parts[k]); }
    if (c.bones) { const nod = this.bones.reduce((a, b) => { const p = b.getWorldPosition(new THREE.Vector3()), q = a.getWorldPosition(new THREE.Vector3()); return p.x < q.x ? b : a; }); this.o.updateMatrixWorld(true); this.nod = nod; for (const e of ['eyeL', 'eyeR']) nod.attach(this.parts[e]); this.chainOf = i => this.bones[i]; }
    if (c.eyes) { bare(P, c.eyes); for (const e of c.eyes) { const ms = e.map(k => this.parts[k]), s = ms.map(m => m.scale.clone()), arc = arcMesh(c.arc); if (this.nod) { const d = P.parts[e[0]], f = d.t[2] < 0 ? -1 : 1, B = d.geo.boundingBox; arc.position.fromArray(d.t); arc.position.z += (f < 0 ? B.min.z : B.max.z) * .8; arc.rotation.y = f < 0 ? PI : 0; this.q.add(arc); this.o.updateMatrixWorld(true); this.nod.attach(arc); } else { arc.position.copy(ms[0].position); arc.position.z = max(...ms.map(m => m.position.z + m.geometry.boundingBox.max.z * .8)); ms[0].parent.add(arc); } this.eyes.push({ ms, s, arc }); } }
    if (c.face) this.addFace(c.face);
    for (const k in this.parts) this.rest[k] = { p: this.parts[k].position.clone(), r: this.parts[k].rotation.clone() };
    this.setSize(1);
  }
  addFace(f) {
    const host = this.parts[f.part], g = new THREE.Group(), K = f.k; g.position.set(f.x, f.y, f.z); g.rotation.z = f.rz || 0; host.add(g); let z0 = 0; const gap = .155 * K * (f.gap || 1);
    if (f.pad) { const p = new Kit().ball(f.pad[1], 0, 0, 0, f.pad[0], { sz: f.pad[2], seg: 26, gl: .25 }).build({ ao: false }); g.add(p); z0 = f.pad[1] * f.pad[2] * .93; }
    const at = (x, y) => f.on ? surf(host.geometry, f.x + x, f.y + y) + .005 : z0 - (x * x + y * y) * (f.pad ? 1.5 : 0);
    for (const s of [-1, 1]) { const on = f.eyeOn && this.parts[f.eyeOn], e = eyeMesh(.092 * K), arc = arcMesh(.078 * K), h = on ? on : g; if (on) { const x = s * .23, y = .17; e.position.set(x, y, surf(on.geometry, x, y) + .02); e.scale.setScalar(1.15); arc.scale.setScalar(.09); } else e.position.set(s * gap, .07 * K, at(s * gap, .07 * K)); arc.position.copy(e.position); arc.position.z += .045 * K; if (on) arc.position.y += .055; h.add(e, arc); this.eyes.push({ ms: [e], s: [e.scale.clone()], arc }); if (!on) { const c = new Kit().ball(.062 * K, 0, 0, 0, 0xff8f86, { sz: .28, sy: .72, seg: 12 }).build({ ao: false, shadow: false }), cy = -.055 * K - (f.drop ? f.drop * .55 : 0); c.position.set(s * gap * (f.drop ? 1.05 : 1.72), cy, at(s * gap * (f.drop ? 1.05 : 1.72), cy)); g.add(c); } }
    const my = f.eyeOn ? .0 : -.06 * K - (f.drop || 0), mz = at(0, my), m = new THREE.Group(); m.position.set(0, my, mz + .012); const smile = new THREE.Mesh(new Kit().tor(.075 * K, .017 * K, 0, 0, 0, INK, { arc: PI, rz: PI, su: 16, seg: 6, gl: .4 }).geo({ ao: false }), clay()), open = new THREE.Mesh(new Kit().ball(.062 * K, 0, 0, 0, 0x8c2440, { sz: .35, seg: 14 }).ball(.036 * K, 0, -.03 * K, .012 * K, 0xff7f8c, { sz: .4, seg: 10 }).geo({ ao: false }), clay()); open.visible = false; m.add(smile, open); g.add(m); this.mouth = { smile, open }; this.face = g;
  }
  setSize(k) { this.size = k; this.o.scale.setScalar(this.c.s * k); return this; }
  get height() { return (this.id === 'cloud' ? 1.02 : this.id === 'teapot' ? 1.72 : this.id === 'snow' ? 1.5 : this.id === 'glove' ? 1.9 : this.id === 'sun' ? 1.65 : this.id === 'rocket' ? 3 : 2.2) * this.c.s * this.size; }
  /** Where the face is, in world space. */
  head(v = new THREE.Vector3()) { const p = this.parts.head || this.face || this.nod || this.parts.body; p.getWorldPosition(v); if (this.id === 'monkey') v.y += .45 * this.c.s * this.size; return v; }
  /** hop · cheer · spin · nod · shake · wave · bump · love · shy */
  act(n, d) { const L = { hop: .55, cheer: 1.5, spin: .8, nod: .7, shake: .9, wave: 1.6, bump: .6, love: 1.2, shy: 1.2, stretch: 1.4 }[n]; this.acts = this.acts.filter(a => a.n !== n); this.acts.push({ n, t: 0, d: d || L }); if (n === 'cheer' || n === 'love') this.setMood('happy', (d || L) + .6); return this; }
  setMood(m, d = 0) { this.mood = m; this.moodT = d; return this; }
  look(x, y) { this.tx = clamp(x, -1, 1); this.ty = clamp(y, -1, 1); return this; }
  update(dt, o = {}) {
    dt = min(dt, .05); const t = this.t += dt, calm = o.calm ? .45 : 1, c = this.c, R = this.rest, P = this.parts; if (this.moodT > 0 && (this.moodT -= dt) <= 0) this.mood = 'calm';
    this.lx = damp(this.lx, this.tx, 7, dt); this.ly = damp(this.ly, this.ty, 7, dt); let y = 0, sq = 0, rz = 0, rx = 0, ry = 0, sx = 1, arm = 0, headY = 0, headX = 0, headZ = 0;
    const who = talker(), says = who && (who === this.id || (who === 'all' && this.id !== 'monkey')), lv = this.lv = damp(this.lv || 0, says ? level() : 0, 26, dt); const breathe = sin(t * 2.1) * .014; sq += breathe + lv * (this.mouth ? .05 : .08) * calm; headX -= lv * .10 * calm; if (c.float) y += sin(t * 1.6) * .06 * c.float;
    for (const a of this.acts) { a.t += dt; const k = clamp(a.t / a.d), e = sin(k * PI); if (a.n === 'hop') { y += e * .55 * calm; sq += (k < .15 ? -.16 * sin(k / .15 * PI) : k > .85 ? -.18 * sin((k - .85) / .15 * PI) : .1 * e) * calm; } if (a.n === 'cheer') { const q = (k * 3) % 1, s = sin(q * PI); y += s * .5 * calm; sq += (q < .16 ? -.14 : .08 * s) * calm; rz += sin(k * PI * 6) * .10 * calm; arm += 1.2 * e; } if (a.n === 'spin') { ry += (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)) * PI * 2; y += e * .3 * calm; } if (a.n === 'nod') headX += sin(k * PI * 4) * .22 * (1 - k * .5); if (a.n === 'shake') { headY += sin(k * PI * 5) * .5 * (1 - k); } if (a.n === 'wave') { arm += min(1, k * 6, (1 - k) * 6) * (1.1 + .35 * sin(a.t * 13)); rz += sin(a.t * 6) * .07 * calm * min(1, (1 - k) * 4); } if (a.n === 'bump') { rz += sin(k * PI * 4) * .22 * (1 - k) * calm; sq -= .12 * e * (1 - k); } if (a.n === 'love') { sq += sin(k * PI * 4) * .07; headZ += sin(k * PI * 2) * .18; } if (a.n === 'shy') { headX += .32 * e; rz += .08 * e; } if (a.n === 'stretch') { sq += .2 * e * calm; arm += e; } } this.acts = this.acts.filter(a => a.t < a.d);
    const sad = this.sadK = damp(this.sadK || 0, this.mood === 'sad' ? 1 : 0, 6, dt); sq -= .07 * sad; headX += .26 * sad; if (this.mood === 'sleep') { headX += .3; sq += sin(t * 1.3) * .03; }
    if (o.beat) { y += abs(sin(o.beat * PI)) * .07 * calm; rz += sin(o.beat * PI) * .045 * calm; }
    this.g.position.y = y; this.g.scale.set((1 - sq * .5) * sx, 1 + sq, (1 - sq * .5) * max(.015, this.flatK)); this.g.rotation.set(rx, this.base + ry + this.yaw, rz + this.lean);
    const solo = !P.head && !c.bones; if (solo) { this.g.rotation.y += this.lx * .55 + headY; this.g.rotation.x += -this.ly * .16 + headX * .5; this.g.rotation.z += headZ * .5; }
    if (P.head) { P.head.rotation.set(R.head.r.x - this.ly * .28 + headX, this.lx * .62 + headY, headZ + sin(t * 1.1) * .03); if (this.id !== 'monkey') P.head.position.y = R.head.p.y + sin(t * 2.1 + .5) * .02; }
    if (P.tail) P.tail.rotation.set(R.tail.r.x, sin(t * 3) * .18, R.tail.r.z + sin(t * 2.2) * .14 + (this.mood === 'happy' ? sin(t * 11) * .16 : 0));
    if (P.arm) { P.arm.rotation.set(R.arm.r.x, R.arm.r.y, R.arm.r.z - arm * .75 + .25); }
    if (P.lid) { const q = this.lidK = damp(this.lidK || 0, this.mood === 'happy' || this.acts.length ? 1 : 0, 9, dt); P.lid.position.y = R.lid.p.y + abs(sin(t * 7)) * .10 * q + .008 * (1 + sin(t * 2)); P.lid.rotation.z = sin(t * 7) * .09 * q; }
    if (c.chain) c.chain.forEach((k, i) => { const m = P[k]; m.rotation.z = sin(t * 2 - i * .7) * .055 + (this.mood === 'happy' ? sin(t * 9 - i * .9) * .06 : 0); m.position.y = R[k].p.y + sin(t * 2.4 - i * .6) * .014; });
    if (this.nod) { const B = this.bones; B.forEach((b, i) => { b.quaternion.copy(this.boneRest[i]); const n = b.name; if (/Neck/i.test(n)) { b.rotateY(this.lx * .35 + headY * .5 + sin(t * .9) * .05); b.rotateZ(sin(t * 1.5) * .035 + headX * .5); } else if (/Nod|Head/i.test(n)) { b.rotateY(this.lx * .35 + headY * .5); b.rotateZ(headX * .5 + sin(t * 1.5 + 1) * .05); } else if (/Tail|Tip/i.test(n)) b.rotateY(sin(t * 2.2 - (/(Tip)/i.test(n) ? 1 : 0)) * (this.mood === 'happy' ? .3 : .14)); }); }
    // eyes: a smile is an arch, a blink and sleep are the same line the other way round; wide, sad
    this.blink -= dt; if (this.blink < -.13) this.blink = 1.8 + Math.random() * 3.4; const joy = this.mood === 'happy', line = joy || this.mood === 'sleep' || this.blink < 0; for (const e of this.eyes) { e.ms.forEach((m, i) => { m.visible = !line; const k = this.mood === 'wow' ? 1.18 : sad > .5 ? .8 : 1; m.scale.set(e.s[i].x * (this.mood === 'wow' ? 1.12 : 1), damp(m.scale.y, e.s[i].y * k, 40, dt), e.s[i].z); }); e.arc.visible = line; e.arc.scale.y = abs(e.arc.scale.y) * (joy ? 1 : -1); }
    if (P.pupL) { const k = .022; for (const [n, r] of [['pupL', R.pupL], ['pupR', R.pupR]]) { P[n].position.x = r.p.x + this.lx * k; P[n].position.y = r.p.y + this.ly * k; } }
    if (this.id === 'cloud') for (const n of ['eyeL', 'eyeR']) P[n].rotation.set(-this.ly * .5, this.lx * .6, 0);
    if (this.mouth) { const w = says ? lv > .16 : this.mood === 'wow' || (joy && !!this.acts.length); this.mouth.open.scale.set(1, says ? .55 + lv * .75 : 1, 1); this.mouth.smile.visible = !w; this.mouth.open.visible = w; this.mouth.smile.rotation.z = sad > .5 ? PI : 0; this.mouth.smile.position.y = sad > .5 ? -.07 : 0; }
  }
  dispose() { this.o.removeFromParent(); scrap(this.o); if (this.bones) this.o.traverse(m => m.isSkinnedMesh && m.skeleton.dispose()); }
}
export const make = async id => { await loadFriend(id); return new Friend(id); };

/** Little Star: curious, helpful and sometimes mistaken. Children teach it and check its guesses. */
export class Starlet {
  constructor() {
    const o = this.o = new THREE.Group(), g = this.g = new THREE.Group(); o.add(g); this.body = new Kit().star(.46, .19, 0, 0, 0, 0xffd34a, { k: .66, soft: .95, seg: 50, rings: 5, gl: .5 }).tube([[0, .44, 0], [.02, .58, 0], [-.03, .68, 0]], .018, 0xe09a1a).build({ ao: false }); g.add(this.body);
    this.bulb = new THREE.Mesh(new Kit().ball(.062, -.03, .72, 0, 0xff7a86, { seg: 12, gl: .8 }).geo({ ao: false }), clay({ own: 1, emissive: 0xffffff })); this.bulb.material.emissive.set(0x000000); g.add(this.bulb); this.eyes = []; for (const s of [-1, 1]) { const e = eyeMesh(.066), a = arcMesh(.055); e.position.set(s * .125, .06, .175); a.position.set(s * .125, .06, .20); const c = new Kit().ball(.045, s * .235, -.03, .135, 0xff9b7c, { sz: .3, sy: .7, seg: 10 }).build({ ao: false, shadow: false }); g.add(e, a, c); this.eyes.push([e, a]); }
    this.smile = new THREE.Mesh(new Kit().tor(.055, .013, 0, -.035, .19, INK, { arc: PI, rz: PI, su: 12, seg: 6 }).geo({ ao: false }), clay()); this.oh = new THREE.Mesh(new Kit().ball(.036, 0, -.05, .185, 0x8c2440, { sz: .4, seg: 10 }).geo({ ao: false }), clay()); g.add(this.smile, this.oh); this.t = 0; this.mood = 'calm'; this.p = new THREE.Vector3(); this.k = 0; this.show = 0; o.scale.setScalar(.001); this.spinT = 0; this.blink = 2;
  }
  to(x, y, z, now) { this.p.set(x, y, z); if (now) this.o.position.copy(this.p); return this; }
  set(m, d = 0) { this.mood = m; this.md = d; if (m === 'happy') this.spinT = .8; return this; }
  update(dt) {
    this.t += dt; if (this.md > 0 && (this.md -= dt) <= 0) this.mood = 'calm'; const o = this.o, t = this.t; o.position.x = damp(o.position.x, this.p.x, 4, dt); o.position.y = damp(o.position.y, this.p.y, 4, dt); o.position.z = damp(o.position.z, this.p.z, 4, dt); this.k = damp(this.k, this.show, 9, dt); o.visible = this.k > .01; o.scale.setScalar(max(.001, this.k * (this.size || 1)));
    this.spinT = max(0, this.spinT - dt); const think = this.mood === 'think'; this.g.position.y = sin(t * 2.3) * .07; this.g.rotation.set(0, sin(t * 1.1) * .18 + this.spinT * this.spinT * 9.8, think ? sin(t * 5) * .16 : sin(t * 1.7) * .09); this.bulb.material.emissive.setScalar(0); this.bulb.material.emissive.set(0xffa040).multiplyScalar(think ? .5 + .5 * sin(t * 7) : this.mood === 'happy' ? .8 : .12);
    this.blink -= dt; if (this.blink < -.12) this.blink = 2 + Math.random() * 3; for (const [e, a] of this.eyes) { const j = this.mood === 'happy'; e.visible = !j; a.visible = j; e.scale.y = this.blink < 0 ? .1 : 1; e.position.y = .06 + (think ? .02 : 0); } const says = talker() === 'star', lv = this.lv = damp(this.lv || 0, says ? level() : 0, 26, dt); this.oh.visible = says ? lv > .16 : this.mood === 'oops' || think; this.oh.scale.set(1, says ? .6 + lv * .9 : 1, 1); this.g.scale.setScalar(1 + lv * .06); this.smile.visible = !this.oh.visible;
  }
}
