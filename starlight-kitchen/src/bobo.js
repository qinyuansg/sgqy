/* Starlight Kitchen: Bobo, the helper robot. A glossy golden toy that hovers over the counter, with a little
   screen for a face (the one place the game keeps its pixel-art heart), an antenna that changes colour, two arms,
   and a hat the player can change. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, G, mesh, group } from './mats.js';
import { anim, E, Spring, rand, TAU, clamp, damp, lerp } from './anim.js';

export const HATS = ['chef', 'party', 'crown', 'flower', 'propeller', 'wizard', 'bunny', 'star'];

function buildHat(id) {
  const g = new THREE.Group();
  if (id === 'chef') {
    const w = M.plush(0xf3efe6);
    g.add(mesh(G.cyl(.125, .12, .09, 24), w, { y: .045 }));
    for (const [x, z, r] of [[0, 0, .1], [-.085, .02, .08], [.085, .02, .08], [0, .075, .075], [0, -.075, .08]]) g.add(mesh(G.ball(r, r * .85, r, 16), w, { x, y: .14 + (x === 0 && z === 0 ? .03 : 0), z }));
  } else if (id === 'party') {
    g.add(mesh(G.cone(.1, .24, 24), M.gloss(0xff5d8f, { rough: .4 }), { y: .12 }));
    for (let i = 0; i < 3; i++) g.add(mesh(G.torus(.078 - i * .026, .011, 20, 6), M.gloss(0xffe066, { rough: .4 }), { y: .045 + i * .065, rx: Math.PI / 2, shadow: false }));
    g.add(mesh(G.ball(.035), M.plush(0x7fd8ff), { y: .25 }));
  } else if (id === 'crown') {
    const gold = M.gloss(0xffc93c, { rough: .3, coat: .6 });
    g.add(mesh(G.cyl(.12, .115, .06, 24, true), gold, { y: .03 }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(mesh(G.cone(.03, .08, 4), gold, { x: Math.cos(a) * .115, y: .095, z: Math.sin(a) * .115 })); g.add(mesh(G.ball(.016), M.gloss([0xff5d7a, 0x5cc8ff, 0x7be37b][i % 3], { rough: .15 }), { x: Math.cos(a) * .121, y: .035, z: Math.sin(a) * .121, shadow: false })); }
  } else if (id === 'flower') {
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(mesh(G.ball(.05, .016, .032, 12), M.felt(0xff8fc2), { x: Math.cos(a) * .06, y: .05, z: Math.sin(a) * .06, ry: -a })); }
    g.add(mesh(G.ball(.04, .03, .04, 14), M.plush(0xffd23f), { y: .055 }), mesh(G.cyl(.012, .012, .05, 8), M.matte(0x4fbf4a), { y: .02 }));
  } else if (id === 'propeller') {
    g.add(mesh(G.ball(.135, .08, .135, 24), M.gloss(0x4f8ff0, { rough: .4 }), { y: .02 }), mesh(G.cyl(.01, .01, .07, 8), M.metal(), { y: .12 }));
    const spin = new THREE.Group(); spin.position.y = .155; spin.name = 'spin';
    for (const s of [0, 1]) spin.add(mesh(G.ball(.09, .008, .03, 12), M.gloss(s ? 0xff5d7a : 0xffd23f, { rough: .3 }), { x: s ? .08 : -.08 }));
    g.add(spin, mesh(G.ball(.02), M.gloss(0xff5d7a), { y: .16 }));
  } else if (id === 'wizard') {
    g.add(mesh(G.cyl(.19, .19, .012, 28), M.felt(0x5b3fc4), { y: .006 }), mesh(G.cone(.115, .3, 24), M.felt(0x5b3fc4), { y: .15, rz: .12 }));
    for (const [x, y, z] of [[.06, .09, .08], [-.05, .16, .07], [.02, .22, .05]]) g.add(mesh(G.ball(.016), M.glow(0xffe680, 2.2), { x, y, z, shadow: false }));
  } else if (id === 'bunny') {
    g.add(mesh(G.torus(.12, .014, 20, 6, Math.PI), M.felt(0xff8fc2), { y: -.04, rz: 0 }));
    for (const s of [-1, 1]) g.add(mesh(G.capsule(.04, .2, 10), M.plush(0xf3efe6), { x: s * .07, y: .2, rz: -s * .18 }), mesh(G.capsule(.02, .15, 8), M.felt(0xffb3c6), { x: s * .07, y: .2, z: .028, rz: -s * .18, shadow: false }));
  } else if (id === 'star') {
    g.add(mesh(G.torus(.12, .012, 20, 6, Math.PI), M.metal(0xffd35a, .3), { y: -.04 }));
    for (const s of [-1, 1]) { g.add(mesh(G.cyl(.004, .004, .14, 6), M.metal(0xdfe6ee, .4), { x: s * .07, y: .13, rz: -s * .2 })); g.add(mesh(new THREE.OctahedronGeometry(.045), M.glow(0xffe066, 2.4), { x: s * .085, y: .22, shadow: false })); }
  }
  return g;
}

/* the face: a 24 x 15 grid of glowing pixels drawn on a canvas */
const FACE_W = 24, FACE_H = 15, PX = 10, BG = '#07111f';
function drawFace(g, expr, mouth, blink, t) {
  g.fillStyle = BG; g.fillRect(0, 0, FACE_W * PX, FACE_H * PX);
  const dot = (x, y, c = '#8df9ff') => { g.fillStyle = c; g.fillRect(x * PX + 1, y * PX + 1, PX - 2, PX - 2); };
  const block = (x, y, w, h, c) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) dot(x + i, y + j, c); };
  const pts = (list, c) => { for (const [x, y] of list) dot(x, y, c); };
  const L = 5, R = 16, PINK = '#ff86b4', WHITE = '#f2ffff';
  const eyesOpen = () => { for (const x of [L, R]) { block(x, 3, 3, 5); dot(x, 3, WHITE); } };
  const eyesLine = () => { for (const x of [L, R]) block(x, 6, 3, 1); };
  const eyesArc = () => { for (const x of [L - 1, R - 1]) pts([[x, 6], [x + 1, 5], [x + 2, 4], [x + 3, 5], [x + 4, 6]]); };
  const heart = x => pts([[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [2, 4]].map(([a, b]) => [x + a, 3 + b]), PINK);
  if (blink && expr !== 'love') eyesLine();
  else if (expr === 'happy') eyesArc();
  else if (expr === 'love') { heart(L - 1); heart(R - 1); }
  else if (expr === 'wow') { for (const x of [L - 1, R - 1]) { block(x, 2, 5, 6); block(x + 1, 3, 3, 4, BG); block(x + 2, 4, 1, 2); } }
  else if (expr === 'oops') { pts([[5, 3], [6, 4], [7, 5], [6, 6], [5, 7], [18, 3], [17, 4], [16, 5], [17, 6], [18, 7]]); }
  else if (expr === 'wink') { block(L, 3, 3, 5); dot(L, 3, WHITE); block(R - 1, 6, 5, 1); }
  else if (expr === 'think') { for (const x of [L + 1, R + 1]) { block(x, 2, 3, 4); dot(x + 2, 2, WHITE); } }
  else if (expr === 'sleep') eyesLine();
  else eyesOpen();
  if (mouth > .08) { const h = Math.max(1, Math.round(mouth * 4)); block(10, 10, 4, h); if (h > 1) block(11, 11, 2, h - 1, PINK); }
  else if (expr === 'wow') block(11, 10, 2, 3);
  else if (expr === 'oops') pts([[8, 11], [9, 10], [10, 11], [11, 10], [12, 11], [13, 10], [14, 11], [15, 10]]);
  else if (expr === 'think') { const n = 1 + (Math.floor(t * 3) % 3); for (let i = 0; i < n; i++) dot(10 + i * 2, 11); }
  else if (expr === 'sleep') block(11, 10, 2, 2);
  else { dot(9, 10); dot(14, 10); block(10, 11, 4, 1); }
  if (expr === 'happy' || expr === 'love') { block(2, 9, 2, 1, PINK); block(20, 9, 2, 1, PINK); }
}

const LIGHT = .733;                               // the brightness (luma) every colour of Bobo's lights is brought to
export function buildBobo(hat = 'chef') {
  const B = { root: new THREE.Group(), t: 0, ph: 0, lit: 0, expr: 'idle', mouth: 0, talk: 0, armL: 0, armR: 0, waveL: 0, waveR: 0, heat: 0, dance: 0, beat: 0, pointing: 0, glow: new THREE.Color(0x66d9ff), hat: null, nodHead: 0, shakeHead: 0, spinY: 0 };
  B.root.name = 'bobo';
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffbe2e, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, metalness: .15 });
  const cream = M.gloss(0xfff3dc, { rough: .35 }), dark = M.gloss(0x1c2233, { rough: .3 });
  const body = B.body = new THREE.Group(); B.root.add(body);

  /* hover ring under the body */
  B.ringMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: .9 });
  body.add(mesh(G.torus(.085, .016, 24, 8), B.ringMat, { y: .045, rx: Math.PI / 2, shadow: false }));
  body.add(mesh(G.lathe([[0, .05], [.09, .055], [.15, .11], [.175, .2], [.165, .3], [.12, .365], [0, .38]], 32), gold, { receive: true }));
  body.add(mesh(G.ball(.105, .095, .03, 20), cream, { y: .215, z: .145, shadow: false }));
  B.chestMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff });
  B.chest = mesh(G.ball(.035, .035, .014, 16), B.chestMat, { y: .225, z: .168, shadow: false });
  body.add(B.chest);
  for (const [i, x] of [-.045, 0, .045].entries()) body.add(mesh(G.ball(.011, .011, .006, 8), M.gloss([0xff5d7a, 0xffd23f, 0x7be37b][i], { rough: .2 }), { x, y: .16, z: .166, shadow: false }));

  /* head */
  const head = B.head = new THREE.Group(); head.position.set(0, .385, 0); body.add(head);
  head.add(mesh(new RoundedBoxGeometry(.38, .27, .27, 5, .095), gold, { y: .145, receive: true }));
  head.add(mesh(G.cyl(.05, .05, .02, 20), dark, { y: .0, shadow: false }));                              // neck
  const cv = document.createElement('canvas'); cv.width = FACE_W * PX; cv.height = FACE_H * PX;
  B.g2d = cv.getContext('2d');
  B.faceTex = new THREE.CanvasTexture(cv); B.faceTex.colorSpace = THREE.SRGBColorSpace; B.faceTex.magFilter = THREE.NearestFilter;
  head.add(mesh(new RoundedBoxGeometry(.31, .2, .03, 3, .04), dark, { y: .145, z: .128, shadow: false }));
  head.add(mesh(new THREE.PlaneGeometry(.272, .17), new THREE.MeshBasicMaterial({ map: B.faceTex, color: new THREE.Color(1.7, 1.7, 1.7) }), { y: .145, z: .1445, shadow: false }));
  head.add(mesh(new THREE.PlaneGeometry(.29, .185), M.glass(0xffffff, .1), { y: .145, z: .1465, shadow: false }));
  for (const s of [-1, 1]) {
    head.add(mesh(G.cyl(.055, .055, .035, 20), cream, { x: s * .2, y: .14, rz: Math.PI / 2 }));
    head.add(mesh(G.ball(.02), M.metal(0xdfe6ee, .3), { x: s * .222, y: .14, shadow: false }));
  }
  /* antenna */
  B.ant = new THREE.Group(); B.ant.position.set(.11, .27, -.02); head.add(B.ant);
  B.ant.add(mesh(G.cyl(.006, .008, .13, 8), M.metal(0xdfe6ee, .3), { y: .065 }));
  B.bulbMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff });
  B.ant.add(mesh(G.ball(.03), B.bulbMat, { y: .145, shadow: false }));
  B.hatMount = new THREE.Group(); B.hatMount.position.set(-.03, .28, 0); B.hatMount.rotation.z = .1; head.add(B.hatMount);

  /* arms */
  const makeArm = s => {
    const a = new THREE.Group(); a.position.set(s * .17, .3, .01);
    a.add(mesh(G.ball(.04), dark, { shadow: false }), mesh(G.capsule(.032, .13, 10), gold, { y: -.105 }), mesh(G.ball(.05, .05, .05, 16), cream, { y: -.215 }));
    const hand = new THREE.Group(); hand.position.y = -.215; a.add(hand); a.userData.hand = hand;
    body.add(a); return a;
  };
  B.aL = makeArm(-1); B.aR = makeArm(1);
  B.handMatGlow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
  for (const a of [B.aL, B.aR]) a.add(mesh(G.ball(.062), B.handMatGlow, { y: -.215, shadow: false }));

  B.hover = new Spring(0, 120, 8); B.squash = new Spring(0, 240, 12); B.antS = new Spring(0, 70, 4); B.lean = new Spring(0, 80, 10);
  B.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 }; B.blink = 2; B.faceKey = ''; B.yaw = 0; B.tyaw = 0; B.home = new THREE.Vector3();
  const _t = new THREE.Vector3();

  B.setHat = id => {
    B.hatMount.clear(); B.hatId = id;
    if (id && id !== 'none') { B.hat = buildHat(id); B.hatMount.add(B.hat); } else B.hat = null;
  };
  B.place = (x, z, ry = 0) => { B.root.position.set(x, 0, z); B.home.set(x, 0, z); B.yaw = B.tyaw = B.baseYaw = ry; };
  B.face = e => { B.expr = e; };
  B.lookAt = p => {
    if (!p) { B.look.ty = 0; B.look.tp = 0; B.tyaw = B.baseYaw || 0; return; }
    B.root.getWorldPosition(_t);
    const dx = p.x - _t.x, dz = p.z - _t.z, dy = p.y - (_t.y + .55);
    const want = Math.atan2(dx, dz);
    B.tyaw = clamp(want, -1.3, 1.6);
    B.look.ty = clamp(want - B.tyaw, -.6, .6); B.look.tp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.4, .45);
  };
  B.jump = (p = 1) => { B.hover.kick(2.6 * p); B.squash.kick(-2.2 * p); B.antS.kick(6 * p); };
  B.wave = (dur = 1.2) => anim(dur, (k, u) => { const a = clamp(u * 5) * clamp((1 - u) * 5); B.armR = a; B.waveR = a; }, E.lin);
  B.cheer = (dur = 1.2) => { B.jump(1); return anim(dur, (k, u) => { const a = clamp(u * 6) * clamp((1 - u) * 5); B.armL = B.armR = a; B.waveL = B.waveR = a * .6; }, E.lin); };
  B.nod = () => anim(.6, (k, u) => { B.nodHead = Math.sin(u * TAU * 2) * .2 * (1 - u); }, E.lin);
  B.no = () => anim(.7, (k, u) => { B.shakeHead = Math.sin(u * TAU * 2.5) * .35 * (1 - u * .6); }, E.lin).then(() => { B.shakeHead = 0; });
  B.spin = () => anim(.7, k => { B.spinY = k * TAU; }, E.io3).then(() => { B.spinY = 0; });
  /* fly to another spot on the counter */
  B.moveTo = (x, z, dur = .6) => {
    const fx = B.root.position.x, fz = B.root.position.z;
    B.lean.kick((x - fx) * 4);
    return anim(dur, k => { B.root.position.x = lerp(fx, x, k); B.root.position.z = lerp(fz, z, k); }, E.io3);
  };
  B.speak = (env, dur) => {
    let stop = false;
    const p = anim(dur, (k, u) => { if (stop) return; const i = Math.min(env.length - 1, Math.floor(u * env.length)); B.talk = env.length ? env[i] / 9 : .5 + Math.sin(u * dur * 22) * .5; }, E.lin).then(() => { B.talk = 0; });
    p.cancel = () => { stop = true; B.talk = 0; };
    return p;
  };
  B.onBeat = n => { if (B.dance > 0) { B.beat = n; B.hover.kick(1.7); B.squash.kick(-1); B.antS.kick(n % 2 ? 4 : -4); } };
  /* something for Bobo to hold up in the right hand */
  B.hold = obj => { B.held = obj; B.aR.userData.hand.add(obj); obj.position.set(0, -.07, .02); obj.rotation.set(Math.PI, 0, 0); };
  B.release = () => { const o = B.held; B.held = null; return o; };

  B.update = (dt, t) => {
    B.t += dt; const tt = B.t;
    const hv = B.hover.update(dt), sq = B.squash.update(dt);
    B.root.position.y = .03 + Math.sin(tt * 2.3) * .012 + Math.max(-.02, hv) + (B.dance ? Math.abs(Math.sin(tt * 6)) * .02 : 0);
    body.scale.set(1 - sq * .05, 1 + sq * .07, 1 - sq * .05);
    B.yaw = damp(B.yaw, B.tyaw, 6, dt);
    B.root.rotation.y = B.yaw + B.spinY + (B.dance ? Math.sin(tt * 3) * .35 : 0);
    body.rotation.z = B.lean.update(dt) * -.06 + (B.dance ? Math.sin(tt * 6) * .08 : 0);
    B.look.yaw = damp(B.look.yaw, B.look.ty, 7, dt); B.look.pitch = damp(B.look.pitch, B.look.tp, 7, dt);
    head.rotation.y = B.look.yaw + Math.sin(tt * .7) * .04 + B.shakeHead;
    head.rotation.x = B.look.pitch + B.nodHead + B.talk * .04;
    head.rotation.z = Math.sin(tt * .9) * .025 + (B.dance ? Math.sin(tt * 6 + 1) * .1 : 0);
    B.ant.rotation.z = B.antS.update(dt) * .08 + Math.sin(tt * 2.9) * .05;
    /* arms: 0 hangs by the side, 1 is straight up; heating and pointing reach forward */
    const dl = B.dance ? (B.beat % 2 ? .9 : .15) : 0, dr = B.dance ? (B.beat % 2 ? .15 : .9) : 0;
    const pose = (g, s, up, wave, fwd) => {
      const a = clamp(up);
      g.rotation.z = s * (.22 + a * 2.5) + (wave ? Math.sin(tt * 14) * .3 * wave * s : 0);
      g.rotation.x = -fwd * 1.35 + Math.sin(tt * 2 + s) * .03;
    };
    const reach = Math.max(B.heat, B.pointing);
    pose(B.aL, -1, Math.max(B.armL, dl) * (1 - B.heat), B.waveL, B.heat);
    pose(B.aR, 1, Math.max(B.armR, dr, B.held ? .92 : 0) * (1 - reach), B.waveR, reach);
    /* lights: antenna and chest go from cool blue to hot orange while heating.  They breathe slowly and never flash:
       - the pulse keeps its own phase (time x speed would race while the speed changes) and is shallow;
       - the bulb swells softly while Bobo talks instead of following every syllable;
       - every colour is brought to the same brightness, and that brightness sits clear of the glow's threshold, so a
         halo never comes and goes with the pulse or with the hue (dark blue used to switch it off, yellow on). */
    B.ph += dt * (2.6 + B.heat * 1.6);
    const pulse = .93 + Math.sin(B.ph) * (.07 - B.heat * .03);
    B.lit = damp(B.lit, Math.min(1, B.talk * 1.5), 4, dt);
    B.glow.setRGB(lerp(.4, 1, B.heat), lerp(.85, .55, B.heat), lerp(1, .15, B.heat));
    if (B.dance) B.glow.setHSL((tt * .22) % 1, .9, .62);
    B.glow.multiplyScalar(LIGHT / (B.glow.r * .299 + B.glow.g * .587 + B.glow.b * .114));
    B.bulbMat.color.copy(B.glow).multiplyScalar(2.2 * pulse + B.lit * .5);
    B.chestMat.color.copy(B.glow).multiplyScalar(1.95 * (.5 + .5 * pulse));
    B.ringMat.color.copy(B.glow).multiplyScalar(1.95);
    B.handMatGlow.opacity = B.heat * (.42 + pulse * .18); B.handMatGlow.color.setRGB(3.3, 1.25, .28);
    if (B.hat && B.hatId === 'propeller') B.hat.getObjectByName('spin').rotation.y += dt * (6 + B.dance * 14 + Math.abs(hv) * 40);
    /* face: redraw only when something on it changes */
    B.blink -= dt; if (B.blink < 0) B.blink = rand(2, 5);
    const blink = B.blink < .12, m = Math.max(B.mouth, B.talk);
    const mq = Math.round(m * 4), tq = B.expr === 'think' ? Math.floor(tt * 3) % 3 : 0;
    const key = `${B.expr}|${mq}|${blink ? 1 : 0}|${tq}`;
    if (key !== B.faceKey) { B.faceKey = key; drawFace(B.g2d, B.expr, mq / 4, blink, tt); B.faceTex.needsUpdate = true; }
  };
  B.chestPos = (out = new THREE.Vector3()) => B.chest.getWorldPosition(out);
  B.handPos = (out = new THREE.Vector3()) => B.aR.userData.hand.getWorldPosition(out);
  B.headPos = (out = new THREE.Vector3()) => { B.head.getWorldPosition(out); out.y += .16; return out; };
  B.topPos = (out = new THREE.Vector3()) => { B.head.getWorldPosition(out); out.y += .5; return out; };
  B.reset = () => { B.expr = 'idle'; B.mouth = B.talk = B.armL = B.armR = B.waveL = B.waveR = B.heat = B.dance = B.pointing = B.nodHead = B.shakeHead = B.spinY = 0; B.lookAt(null); };
  B.setHat(hat);
  drawFace(B.g2d, 'idle', 0, false, 0);
  return B;
}
export { buildHat };
