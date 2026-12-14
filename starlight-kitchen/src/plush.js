/* Starlight Kitchen: the hungry friends. Twelve plush animals, each built from soft rounded shapes with glossy
   bead eyes, and each able to blink, look around, talk, hop, wave, eat, cheer and dance. */
import * as THREE from 'three';
import { M, G, mesh, group, tint } from './mats.js';
import { anim, E, Spring, rand, TAU, clamp, damp, lerp } from './anim.js';

export const SPECIES = {
  bunny:    { fur: 0xeee4d2, belly: 0xf6efe2, muzzle: 0xf6efe2, nose: 0xff7f9f, inner: 0xffb3c6, ears: 'long', acc: ['bow', 0xff5d8f], cheeks: 0xff9fb4, teeth: true },
  monkey:   { fur: 0x9a5a32, belly: 0xf3c999, muzzle: 0xf3c999, nose: 0x5a3320, inner: 0xf3c999, ears: 'side', face: 0xf3c999, acc: ['bandana', 0xe5483f], cheeks: 0xf08f7a },
  pig:      { fur: 0xffa3ba, belly: 0xffc6d4, nose: 0xff7797, inner: 0xff86a6, ears: 'fold', snout: true, acc: ['bow', 0x4fb8f0], cheeks: 0xff6f93 },
  panda:    { fur: 0xece7dc, belly: 0xece7dc, muzzle: 0xf5f1e8, nose: 0x26252b, dark: 0x2b2a31, ears: 'round', patches: true, acc: ['scarf', 0x45b866], cheeks: 0xffa9ba },
  cat:      { fur: 0xf6a548, belly: 0xfff1dd, muzzle: 0xfff7ec, nose: 0xff7f9f, inner: 0xffb3c6, ears: 'point', whiskers: true, stripes: 0xd67f26, acc: ['collar', 0x8e6bd9], cheeks: 0xff9494 },
  bear:     { fur: 0xa86d38, belly: 0xdcaa70, muzzle: 0xecc692, nose: 0x3a2317, inner: 0xdcaa70, ears: 'round', acc: ['scarf', 0xffc531], cheeks: 0xee8a72, scale: 1.1 },
  fox:      { fur: 0xf07a28, belly: 0xfff5e8, muzzle: 0xfff5e8, nose: 0x2a1b1b, inner: 0x3a2521, ears: 'point', bigEars: true, long: true, tufts: true, tail: true, acc: ['scarf', 0x2cc4a8], cheeks: 0xffa07a },
  frog:     { fur: 0x69c048, belly: 0xe9f6b4, ears: 'none', frog: true, acc: ['bowtie', 0xff5d7a], cheeks: 0xff9c8f },
  penguin:  { fur: 0x343a48, belly: 0xf2eee6, ears: 'none', penguin: true, acc: ['scarf', 0xe5483f], cheeks: 0xffa3b6, scale: .92 },
  elephant: { fur: 0x9db3cd, belly: 0xc6d4e5, inner: 0xf6b4c8, ears: 'big', trunk: true, acc: ['bow', 0xffc531], cheeks: 0xf59fb6, scale: 1.1 },
  puppy:    { fur: 0xf4d8a4, belly: 0xfff7e8, muzzle: 0xfff7e8, nose: 0x2a1b1b, ears: 'hang', earColor: 0x8c5a32, patch: 0x8c5a32, tongue: true, acc: ['collar', 0xe5483f], cheeks: 0xff9c9c },
  unicorn:  { fur: 0xf1e8ee, belly: 0xf7f0f4, muzzle: 0xffd5e5, nose: 0xff8fbb, inner: 0xffbdd8, ears: 'point', horn: true, mane: true, long: true, acc: ['bow', 0xa883ff], cheeks: 0xff9fca },
};
export const FRIEND_IDS = Object.keys(SPECIES);

const HC = .25;                       // head centre above the neck
const HR = [.29, .255, .265];         // head radii
const REST = -.92;                    // arm angle when the paws sit on the counter

export function buildFriend(id) {
  const sp = SPECIES[id], S = sp.scale || 1;
  const fur = M.plush(sp.fur), bellyM = M.plush(sp.belly ?? sp.fur), dark = sp.dark ? M.plush(sp.dark) : null;
  const C = { id, sp, root: new THREE.Group(), t: rand(10), mood: 'idle', mouth: 0, talk: 0, armL: 0, armR: 0, waveL: 0, waveR: 0, dance: 0, beat: 0, chew: 0, lean: 0, shakeHead: 0, nodHead: 0, rise: 0 };
  C.root.name = 'friend-' + id;
  const body = C.body = new THREE.Group();
  C.root.add(body);
  body.scale.setScalar(S);

  /* ----- torso and arms ----- */
  body.add(mesh(G.ball(.245, .28, .21), fur, { y: .07, receive: true }));
  if (sp.belly !== undefined && sp.belly !== sp.fur) body.add(mesh(G.ball(.17, .2, .09), bellyM, { y: .05, z: .135, shadow: false }));
  const armMat = dark || fur;
  const makeArm = s => {
    const a = new THREE.Group(); a.position.set(s * .215, .25, .05);
    if (sp.penguin) a.add(mesh(G.ball(.05, .17, .095), fur, { y: -.15 }));
    else { a.add(mesh(G.capsule(.066, .19, 12), armMat, { y: -.14 })); a.add(mesh(G.ball(.078, .07, .078), armMat, { y: -.29 })); }
    body.add(a); return a;
  };
  C.aL = makeArm(-1); C.aR = makeArm(1);
  if (dark) body.add(mesh(G.ball(.25, .11, .2), dark, { y: .25, shadow: false }));          // panda's dark shoulders

  /* ----- head ----- */
  const head = C.head = new THREE.Group(); head.position.set(0, .34, .01);
  body.add(head);
  const hr = sp.frog ? [.3, .22, .26] : HR;
  head.add(mesh(G.ball(hr[0], hr[1], hr[2], 36), fur, { y: HC, receive: true }));
  const zs = (x, y) => hr[2] * Math.sqrt(Math.max(0, 1 - (x / hr[0]) ** 2 - (y / hr[1]) ** 2));
  const on = (x, y, lift = 0) => ({ x, y: HC + y, z: zs(x, y) + lift });

  /* eyes: glossy beads with two little window highlights; a happy arc swaps in when they smile with their eyes */
  C.eyes = []; C.arcs = [];
  const eyeY = sp.frog ? .19 : -.005, eyeX = sp.frog ? .125 : .112, eyeR = sp.frog ? .05 : .05;
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    if (sp.frog) {
      head.add(mesh(G.ball(.088, .088, .088), fur, { x: s * eyeX, y: HC + .17, z: .08 }));
      head.add(mesh(G.ball(.07, .07, .05), M.gloss(0xffffff, { rough: .2 }), { x: s * eyeX, y: HC + .185, z: .125, shadow: false }));
      e.position.set(s * eyeX, HC + .185, .16);
    } else e.position.copy(on(s * eyeX, eyeY, sp.face || sp.patches || sp.patch || sp.penguin ? .012 : -.016));
    e.add(mesh(G.ball(eyeR, eyeR * 1.08, eyeR * .62, 20), M.eye(), { shadow: false }));
    e.add(mesh(G.ball(.014, .014, .008, 10), M.glow(0xffffff, 1.05), { x: -.016, y: .02, z: eyeR * .55, shadow: false }));
    e.add(mesh(G.ball(.007, .007, .005, 8), M.glow(0xffffff, .9), { x: .016, y: -.014, z: eyeR * .58, shadow: false }));
    head.add(e); C.eyes.push(e);
    const arc = mesh(G.torus(.04, .011, 16, 8, Math.PI), M.matte(0x1a1016, .5), { shadow: false });
    arc.position.copy(e.position); arc.position.z += .02; arc.position.y -= .012; arc.visible = false;
    head.add(arc); C.arcs.push(arc);
  }

  /* muzzle, nose and mouth */
  const mz = sp.long ? .13 : .085, muzY = sp.frog ? -.03 : -.075;
  let mouthAt = on(0, muzY - .03, .012);
  if (sp.face) for (const s of [-1, 1]) head.add(mesh(G.ball(.105, .1, .05), M.plush(sp.face), { ...on(s * .075, .03, -.035), shadow: false }));
  if (sp.muzzle !== undefined) {
    head.add(mesh(G.ball(sp.face ? .14 : .112, sp.face ? .1 : .082, mz), M.plush(sp.muzzle), { x: 0, y: HC + muzY, z: hr[2] - .075, shadow: false }));
    mouthAt = { x: 0, y: HC + muzY - .035, z: hr[2] - .075 + mz * .93 };
  }
  if (sp.nose !== undefined && !sp.snout) head.add(mesh(G.ball(.036, .027, .024, 14), M.gloss(sp.nose, { rough: .25 }), { x: 0, y: HC + muzY + .035, z: hr[2] - .075 + mz + .004, shadow: false }));
  if (sp.snout) {
    head.add(mesh(G.cyl(.078, .084, .06, 24), M.plush(sp.nose), { ...on(0, -.05, .012), rx: Math.PI / 2 }));
    for (const s of [-1, 1]) head.add(mesh(G.ball(.014, .022, .008, 10), M.matte(0xb5486a, .6), { x: s * .03, y: HC - .05, z: zs(0, -.05) + .044, shadow: false }));
    mouthAt = on(0, -.15, .004);
  }
  if (sp.penguin) {
    for (const s of [-1, 1]) head.add(mesh(G.ball(.125, .15, .06), M.plush(0xf2eee6), { ...on(s * .085, -.02, -.045), shadow: false }));
    head.add(mesh(G.cone(.062, .12, 16), M.gloss(0xffa42b, { rough: .35 }), { ...on(0, -.075, .035), rx: Math.PI / 2, sy: 1, sz: .7 }));
    mouthAt = on(0, -.14, .0);
  }
  if (sp.trunk) {
    const pts = [[0, -.03, .25], [0, -.09, .32], [0, -.16, .355], [0, -.225, .385], [0, -.25, .435], [0, -.215, .47]];
    C.trunk = new THREE.Group(); C.trunk.position.set(0, HC, 0);
    pts.forEach((p, i) => C.trunk.add(mesh(G.ball(.066 - i * .0055, .066 - i * .0055, .066 - i * .0055, 16), fur, { x: p[0], y: p[1], z: p[2] })));
    head.add(C.trunk);
    mouthAt = on(0, -.16, -.01);
  }
  if (sp.teeth) head.add(mesh(G.box(.034, .03, .012), M.gloss(0xffffff, { rough: .3 }), { x: 0, y: mouthAt.y - .012, z: mouthAt.z + .002, shadow: false }));
  /* the mouth: a smile when shut, a dark opening with a tongue when talking or eating */
  const smileR = sp.frog ? .15 : .034;
  C.smile = mesh(G.torus(smileR, sp.frog ? .008 : .0075, 20, 8, Math.PI), M.matte(0x2a1418, .5), { ...mouthAt, rz: Math.PI, shadow: false });
  if (sp.frog) { C.smile.position.set(0, HC - .02, zs(0, -.02) - .035); C.smile.scale.set(1, .45, 1); mouthAt = on(0, -.1, .0); }
  C.open = group([
    mesh(G.ball(.04, .04, .016, 16), M.matte(0x5a1420, .6), { shadow: false }),
    mesh(G.ball(.026, .018, .012, 12), M.matte(0xff7a94, .5), { y: -.018, z: .008, shadow: false }),
  ], mouthAt);
  C.open.position.y -= sp.teeth ? .04 : .012;
  C.open.scale.set(1, .01, 1); C.open.visible = false;
  if (!sp.penguin && !sp.trunk) head.add(C.smile);
  head.add(C.open);
  if (sp.tongue) head.add(mesh(G.ball(.024, .034, .008, 12), M.matte(0xff7a94, .5), { x: .012, y: mouthAt.y - .04, z: mouthAt.z + .004, shadow: false }));
  if (sp.cheeks) for (const s of [-1, 1]) head.add(mesh(G.ball(.045, .03, .012, 14), M.felt(sp.cheeks), { ...on(s * .185, -.075, -.006), ry: s * .7, shadow: false }));

  /* ----- ears ----- */
  C.ears = [];
  const earMat = M.plush(sp.earColor ?? (sp.dark ?? sp.fur)), innerM = sp.inner !== undefined ? M.felt(sp.inner) : null;
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    if (sp.ears === 'long') {
      e.position.set(s * .11, HC + .2, -.02); e.rotation.z = -s * .16;
      e.add(mesh(G.capsule(.062, .3, 14), earMat, { y: .2 }), mesh(G.capsule(.034, .24, 10), innerM, { y: .2, z: .04, shadow: false }));
    } else if (sp.ears === 'round') {
      e.position.set(s * .205, HC + .18, -.01);
      e.add(mesh(G.ball(.095, .095, .055), earMat, {}));
      if (innerM) e.add(mesh(G.ball(.055, .055, .02), innerM, { z: .045, shadow: false }));
    } else if (sp.ears === 'side') {
      e.position.set(s * .285, HC + .02, -.01);
      e.add(mesh(G.ball(.09, .095, .04), earMat, {}), mesh(G.ball(.055, .06, .02), innerM, { z: .03, shadow: false }));
    } else if (sp.ears === 'point') {
      const big = sp.bigEars ? 1.3 : 1;
      e.position.set(s * .165, HC + .17, 0); e.rotation.z = -s * .28;
      e.add(mesh(G.cone(.09 * big, .19 * big, 18), earMat, { y: .07 * big, sz: .6 }));
      if (innerM) e.add(mesh(G.cone(.055 * big, .13 * big, 14), innerM, { y: .06 * big, z: .028, sz: .4, shadow: false }));
    } else if (sp.ears === 'fold') {
      e.position.set(s * .17, HC + .19, .03); e.rotation.set(.55, 0, -s * .5);
      e.add(mesh(G.cone(.085, .15, 16), earMat, { y: .03, sz: .45 }), mesh(G.cone(.05, .1, 12), innerM, { y: .02, z: .022, sz: .3, shadow: false }));
    } else if (sp.ears === 'hang') {
      e.position.set(s * .25, HC + .12, 0); e.rotation.z = s * .22;
      e.add(mesh(G.ball(.075, .17, .04), earMat, { y: -.13 }));
    } else if (sp.ears === 'big') {
      e.position.set(s * .25, HC + .05, -.03); e.rotation.y = -s * .45;
      e.add(mesh(G.ball(.2, .22, .035), earMat, { x: s * .13 }), mesh(G.ball(.14, .16, .02), innerM, { x: s * .13, z: .025, shadow: false }));
    }
    if (e.children.length) { head.add(e); C.ears.push({ g: e, s, rz: e.rotation.z, rx: e.rotation.x, ry: e.rotation.y }); }
  }

  /* ----- one-of-a-kind details ----- */
  if (sp.patches) for (const s of [-1, 1]) head.add(mesh(G.ball(.075, .092, .03), M.plush(sp.dark), { ...on(s * .112, -.012, -.03), rz: s * .42, shadow: false }));
  if (sp.patch) head.add(mesh(G.ball(.085, .095, .03), M.plush(sp.patch), { ...on(.112, .0, -.03), rz: .3, shadow: false }));
  if (sp.whiskers) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    head.add(mesh(G.cyl(.0028, .0028, .15, 5), M.matte(0xffffff, .4), { x: s * .19, y: HC - .07 + (i - 1) * .022, z: hr[2] - .05, rz: Math.PI / 2 + s * (i - 1) * .2, ry: s * .5, shadow: false }));
  }
  if (sp.stripes) for (let i = -1; i <= 1; i++) head.add(mesh(G.ball(.017, .05, .012, 10), M.plush(sp.stripes), { ...on(i * .055, .17 - Math.abs(i) * .012, -.004), rx: -.72, rz: -i * .12, shadow: false }));
  if (sp.tufts) for (const s of [-1, 1]) head.add(mesh(G.ball(.07, .055, .05, 14), M.plush(sp.muzzle), { x: s * .19, y: HC - .115, z: .15, rz: s * .5 }));
  if (sp.tail) {
    C.tail = group([mesh(G.ball(.11, .2, .11), fur, { y: .16 }), mesh(G.ball(.085, .1, .085), M.plush(0xf2eee6), { y: .31 })], { x: .3, y: -.12, z: -.14, rz: -.75 });
    body.add(C.tail);
  }
  if (sp.horn) {
    const gold = M.gloss(0xffd76a, { rough: .28, coat: .8 });
    head.add(mesh(G.cone(.052, .25, 16), gold, { x: 0, y: HC + hr[1] + .09, z: .09, rx: .28 }));
    for (let i = 0; i < 3; i++) head.add(mesh(G.torus(.045 - i * .012, .008, 16, 6), M.gloss(0xfff0b8, { rough: .3 }), { x: 0, y: HC + hr[1] + .01 + i * .06, z: .07 + i * .017, rx: Math.PI / 2 + .28, shadow: false }));
  }
  if (sp.mane) {
    const cols = [0xff8fc2, 0xffd166, 0x7fe0c4, 0x7fc4ff, 0xb79bff];
    cols.forEach((c, i) => { const a = -.5 + i * .5; head.add(mesh(G.ball(.075, .075, .075, 14), M.plush(c), { x: -.03 + (i % 2) * .06, y: HC + Math.cos(a) * hr[1] * .98, z: -Math.sin(a) * hr[2] * .98 - .02 })); });
    head.add(mesh(G.ball(.06, .085, .06, 14), M.plush(cols[0]), { x: -.07, y: HC + hr[1] * .9, z: .15, rz: .5 }), mesh(G.ball(.055, .09, .055, 14), M.plush(cols[3]), { x: -.27, y: HC + .02, z: -.08 }), mesh(G.ball(.05, .08, .05, 14), M.plush(cols[4]), { x: -.26, y: HC - .12, z: -.1 }));
  }

  /* ----- something to wear ----- */
  const [kind, color] = sp.acc, cloth = M.felt(color), ny = .345;
  if (kind === 'scarf') {
    body.add(mesh(G.torus(.18, .062, 24, 10), cloth, { y: ny, rx: Math.PI / 2, sy: 1, sz: .7 }));
    body.add(mesh(G.ball(.05, .12, .028), cloth, { x: -.1, y: ny - .13, z: .19, rz: .25 }));
  } else if (kind === 'bow' || kind === 'bowtie') {
    for (const s of [-1, 1]) body.add(mesh(G.ball(.075, .052, .03), cloth, { x: s * .078, y: ny - .01, z: .215, rz: s * .25 }));
    body.add(mesh(G.ball(.03, .034, .03), M.felt(tint(color, -.15).getHex()), { y: ny - .01, z: .23 }));
  } else if (kind === 'bandana') {
    body.add(mesh(G.torus(.185, .035, 24, 8), cloth, { y: ny, rx: Math.PI / 2, sz: .7 }));
    body.add(mesh(G.cone(.11, .15, 3), cloth, { y: ny - .09, z: .2, rx: Math.PI, ry: Math.PI / 6, sz: .3 }));
  } else if (kind === 'bib') {
    body.add(mesh(G.ball(.135, .125, .03), M.felt(0xf4f0e8), { y: ny - .12, z: .2, rx: -.25 }));
    body.add(mesh(G.ball(.118, .108, .03), cloth, { y: ny - .12, z: .21, rx: -.25, shadow: false }));
    body.add(mesh(G.torus(.185, .022, 24, 8), M.felt(0xf4f0e8), { y: ny, rx: Math.PI / 2, sz: .7 }));
  } else if (kind === 'collar') {
    body.add(mesh(G.torus(.19, .024, 24, 8), cloth, { y: ny - .005, rx: Math.PI / 2, sz: .74 }));
    body.add(mesh(G.ball(.036, .036, .036), M.metal(0xffd35a, .25), { y: ny - .05, z: .19 }));
  }

  /* ----- motion ----- */
  C.hop = new Spring(0, 150, 9); C.squash = new Spring(0, 240, 12); C.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 };
  C.tilt = new Spring(0, 60, 9); C.earLag = new Spring(0, 90, 7);
  C.blink = rand(1, 4); C.eyeOpen = 1; C.baseY = 0; C.home = new THREE.Vector3();
  const _t = new THREE.Vector3();

  C.place = (x, z, s = 1, ry = 0) => { C.root.position.set(x, C.baseY, z); C.root.scale.setScalar(s); C.root.rotation.y = ry; C.home.set(x, 0, z); C.size = s; };
  /* turn the head toward a point in the world (or straight ahead with no argument) */
  C.lookAt = p => {
    if (!p) { C.look.ty = 0; C.look.tp = 0; return; }
    C.head.getWorldPosition(_t);
    const dx = p.x - _t.x, dy = p.y - (_t.y + HC * S), dz = p.z - _t.z;
    C.look.ty = clamp(Math.atan2(dx, dz), -.75, .75); C.look.tp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.45, .5);
  };
  C.setMood = m => { C.mood = m; };
  C.jump = (power = 1) => { C.hop.kick(3.3 * power); C.squash.kick(-2.5 * power); };
  C.poke = () => { C.squash.kick(3); C.tilt.kick(rand(-3, 3)); };
  C.popIn = (delay = 0) => {
    C.root.visible = true; C.rise = -1.25;
    return anim(.55 + delay, (k, u) => { const v = clamp((u * (.55 + delay) - delay) / .55); C.rise = -1.25 * (1 - E.outBack(v)); }, E.lin).then(() => { C.rise = 0; C.squash.kick(2); });
  };
  C.popOut = () => anim(.4, k => { C.rise = -1.25 * k; }, E.inBack).then(() => { C.root.visible = false; });
  C.wave = (dur = 1.2, side = 1) => anim(dur, (k, u) => { const a = Math.sin(clamp(u * 5) * Math.PI / 2) * clamp((1 - u) * 5); if (side > 0) { C.armR = a; C.waveR = a; } else { C.armL = a; C.waveL = a; } }, E.lin);
  C.cheer = (dur = 1.2) => { C.jump(1); return anim(dur, (k, u) => { const a = clamp(u * 6) * clamp((1 - u) * 5); C.armL = C.armR = a; C.waveL = C.waveR = a * .5; }, E.lin); };
  C.nod = () => anim(.6, (k, u) => { C.nodHead = Math.sin(u * TAU * 2) * .22 * (1 - u); }, E.lin);
  C.no = () => anim(.7, (k, u) => { C.shakeHead = Math.sin(u * TAU * 2.5) * .3 * (1 - u * .6); }, E.lin).then(() => { C.shakeHead = 0; });
  /* lean in, open wide, chomp, then chew */
  C.eat = () => anim(1.5, (k, u) => {
    C.lean = Math.sin(clamp(u * 2.2) * Math.PI) * .32;
    C.mouth = u < .22 ? u / .22 : u < .34 ? 1 - (u - .22) / .12 : 0;
    C.chew = u > .36 ? Math.sin(clamp((1 - u) * 6)) : 0;
  }, E.lin).then(() => { C.lean = 0; C.mouth = 0; C.chew = 0; });
  C.rumble = () => anim(.9, (k, u) => { body.rotation.z = Math.sin(u * 50) * .035 * Math.sin(u * Math.PI); }, E.lin).then(() => { body.rotation.z = 0; });
  /* drive the mouth from a loudness envelope while a voice clip plays; returns a stopper */
  C.speak = (env, dur) => {
    let stop = false;
    const p = anim(dur, (k, u) => { if (stop) return; const i = Math.min(env.length - 1, Math.floor(u * env.length)); C.talk = env.length ? env[i] / 9 : .5 + Math.sin(u * dur * 22) * .5; }, E.lin).then(() => { C.talk = 0; });
    p.cancel = () => { stop = true; C.talk = 0; };
    return p;
  };
  C.onBeat = n => { if (C.dance > 0) { C.beat = n; C.hop.kick(1.9); C.squash.kick(-1.2); C.tilt.kick((n % 2 ? 1 : -1) * 2.4); } };

  C.update = (dt, t) => {
    if (!C.root.visible) return;
    C.t += dt; const tt = C.t;
    const hop = Math.max(-.04, C.hop.update(dt)), sq = C.squash.update(dt);
    C.root.position.y = C.baseY + (hop + C.rise) * (C.size || 1);
    const br = Math.sin(tt * 1.7) * .012;
    body.scale.set(S * (1 - sq * .05), S * (1 + sq * .07 + br), S * (1 - sq * .05));
    body.rotation.x = C.lean;
    /* head */
    C.look.yaw = damp(C.look.yaw, C.look.ty, 6, dt); C.look.pitch = damp(C.look.pitch, C.look.tp, 6, dt);
    const moodTilt = C.mood === 'hmm' ? .26 : C.mood === 'sad' ? -.1 : 0;
    head.rotation.y = C.look.yaw + Math.sin(tt * .6) * .05 + C.shakeHead;
    head.rotation.x = C.look.pitch + C.nodHead + (C.mood === 'sad' ? .2 : 0) + (C.mood === 'hmm' ? -.14 : 0) + C.talk * .05 - C.lean * .3;
    head.rotation.z = C.tilt.update(dt) * .05 + moodTilt + Math.sin(tt * .47) * .035 + (C.dance ? Math.sin(tt * 6) * .05 : 0);
    /* arms */
    const happy = C.mood === 'happy' ? .12 : 0;
    const armPose = (g, s, up, wave) => {
      const a = clamp(up + happy);
      g.rotation.x = lerp(REST, -2.75, a) + Math.sin(tt * 1.7 + s) * .02;
      g.rotation.z = s * (.06 + a * .42) + (wave ? Math.sin(tt * 13) * .32 * wave * s : 0);
    };
    const dl = C.dance ? (C.beat % 2 === 0 ? .85 : .2) : 0, dr = C.dance ? (C.beat % 2 === 0 ? .2 : .85) : 0;
    if (sp.penguin) {
      C.aL.rotation.set(0, 0, -.18 - clamp(C.armL + dl) * 1.6 - Math.sin(tt * 13) * .25 * C.waveL);
      C.aR.rotation.set(0, 0, .18 + clamp(C.armR + dr) * 1.6 + Math.sin(tt * 13) * .25 * C.waveR);
    } else {
      armPose(C.aL, -1, Math.max(C.armL, dl), C.waveL); armPose(C.aR, 1, Math.max(C.armR, dr), C.waveR);
      if (C.mood === 'hmm') { C.aR.rotation.x = -2.2; C.aR.rotation.z = -.55; }
    }
    /* ears trail behind when the body moves */
    const lag = C.earLag.update(dt); C.earLag.to = -C.hop.v * .1;
    for (const e of C.ears) {
      if (sp.ears === 'long') { e.g.rotation.x = e.rx + lag * .5 + Math.sin(tt * 1.3 + e.s) * .03 + (C.mood === 'sad' ? .7 : 0); e.g.rotation.z = e.rz - e.s * Math.abs(lag) * .2; }
      else if (sp.ears === 'hang') e.g.rotation.z = e.rz + e.s * (Math.abs(lag) * .5 + Math.sin(tt * 2 + e.s) * .03);
      else if (sp.ears === 'big') e.g.rotation.y = e.ry - e.s * (Math.sin(tt * 2.2) * .12 + Math.abs(lag) * .3 + (C.mood === 'happy' ? Math.sin(tt * 9) * .2 : 0));
      else e.g.rotation.z = e.rz + Math.sin(tt * 1.1 + e.s * 2) * .02 - e.s * lag * .1;
    }
    if (C.tail) C.tail.rotation.z = -.75 + Math.sin(tt * (C.mood === 'happy' || C.dance ? 9 : 2)) * .14;
    if (C.trunk) C.trunk.rotation.x = Math.sin(tt * 1.4) * .04 - C.mouth * .5 - (C.mood === 'happy' ? .35 + Math.sin(tt * 8) * .08 : 0);
    /* eyes */
    C.blink -= dt;
    if (C.blink < 0) C.blink = rand(1.8, 4.6);
    const shut = C.blink < .11 ? 1 : 0, smiling = C.mood === 'happy' || C.chew > 0;
    C.eyeOpen = damp(C.eyeOpen, shut ? .08 : C.mood === 'sad' ? .72 : C.mood === 'wow' ? 1.18 : 1, 30, dt);
    for (let i = 0; i < 2; i++) {
      C.eyes[i].visible = !smiling; C.arcs[i].visible = smiling;
      C.eyes[i].scale.set(C.mood === 'wow' ? 1.12 : 1, C.eyeOpen, 1);
    }
    /* mouth: whichever is larger of talking, eating, or a surprised "o" */
    const chewing = C.chew > 0 ? (Math.sin(tt * 17) * .5 + .5) * .5 * C.chew : 0;
    const m = Math.max(C.mouth, C.talk * .95, chewing, C.mood === 'wow' ? .55 : 0, C.mood === 'hmm' ? .22 : 0);
    C.open.visible = m > .06; C.smile.visible = !C.open.visible && C.mood !== 'sad';
    if (C.open.visible) C.open.scale.set(C.mood === 'hmm' || C.mood === 'wow' ? .7 : 1 - m * .15, Math.max(.05, m), 1);
    if (C.smile.visible) C.smile.scale.x = smiling ? 1.25 : 1;
  };
  /* a point in front of the mouth, for spoons and hearts */
  C.mouthPos = (out = new THREE.Vector3()) => C.open.getWorldPosition(out);
  C.headPos = (out = new THREE.Vector3()) => { C.head.getWorldPosition(out); out.y += HC * S * (C.size || 1); return out; };
  C.topPos = (out = new THREE.Vector3()) => { C.head.getWorldPosition(out); out.y += (HC + hr[1] + .1) * S * (C.size || 1); return out; };
  C.reset = () => { C.mood = 'idle'; C.mouth = C.talk = C.armL = C.armR = C.waveL = C.waveR = C.dance = C.chew = C.lean = C.shakeHead = C.nodHead = C.rise = 0; C.hop.set(0); C.squash.set(0); C.lookAt(null); };
  C.root.traverse(o => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  return C;
}
