/* Starlight Kitchen: small props for the reward moments: a present, a treasure chest, a golden star, a tasting spoon. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, G, mesh, group, tiled } from './mats.js';
import { TAU } from './anim.js';

let starGeo = null;
export function starGeometry() {
  if (starGeo) return starGeo;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .47 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  starGeo = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelThickness: .14, bevelSize: .16, bevelSegments: 4, curveSegments: 3 });
  starGeo.center();
  return starGeo;
}
export function buildStar(r = .12, glow = 1) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffc21f, roughness: .25, clearcoat: 1, clearcoatRoughness: .1, emissive: 0xffa000, emissiveIntensity: .55 * glow });
  const m = mesh(starGeometry(), mat, { s: r / 1.16 });
  return m;
}

/* a wrapped present: the lid is a separate piece so that it can fly off */
export function buildGift(paper = 0xff5d8f, ribbon = 0xffd23f) {
  const P = { group: new THREE.Group(), t: 0, shake: 0 };
  const pm = M.gloss(paper, { rough: .45, coat: .5 }), rm = M.gloss(ribbon, { rough: .3, coat: .8 });
  P.body = group([
    mesh(new RoundedBoxGeometry(.34, .25, .34, 3, .03), pm, { y: .125 }),
    mesh(G.box(.07, .252, .345), rm, { y: .125 }), mesh(G.box(.345, .252, .07), rm, { y: .125 }),
  ]);
  P.lid = group([
    mesh(new RoundedBoxGeometry(.38, .09, .38, 3, .03), pm, { y: .045 }),
    mesh(G.box(.075, .094, .385), rm, { y: .045 }), mesh(G.box(.385, .094, .075), rm, { y: .045 }),
  ], { y: .24 });
  for (const s of [-1, 1]) P.lid.add(mesh(G.torus(.062, .026, 18, 8), rm, { x: s * .07, y: .135, rz: s * .5, sy: .8 }));
  P.lid.add(mesh(G.ball(.04), rm, { y: .11 }));
  P.inner = mesh(G.box(.3, .01, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1) }), { y: .245, shadow: false }); P.inner.visible = false;
  P.group.add(P.body, P.lid, P.inner);
  P.update = (dt, t) => {
    P.t += dt;
    const w = P.shake > 0 ? Math.sin(P.t * 34) * P.shake : Math.sin(P.t * 2.2) * .03;
    P.group.rotation.z = w * .22; P.shake = Math.max(0, P.shake - dt * 1.6);
  };
  return P;
}

/* a wooden treasure chest with golden bands; the lid swings on a hinge at the back */
export function buildChest() {
  const C = { group: new THREE.Group(), t: 0, shake: 0, openK: 0 };
  const wood = new THREE.MeshPhysicalMaterial({ map: tiled('oak', 1, .6), color: 0xb86a32, roughness: .7, clearcoat: .3, clearcoatRoughness: .4 });
  const gold = M.gloss(0xffc93c, { rough: .28, coat: .8 });
  C.body = group([mesh(new RoundedBoxGeometry(.52, .26, .36, 3, .03), wood, { y: .13 })]);
  for (const x of [-.19, .19]) C.body.add(mesh(G.box(.06, .266, .366), gold, { x, y: .13 }));
  C.body.add(mesh(G.box(.526, .04, .366), gold, { y: .25 }));
  C.glow = mesh(G.box(.46, .01, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1) }), { y: .262, shadow: false }); C.glow.visible = false;
  C.lid = new THREE.Group(); C.lid.position.set(0, .262, -.18);
  /* a solid half barrel lying along x, flat side down */
  const barrel = (r, len) => { const sh = new THREE.Shape(); sh.moveTo(r, 0); sh.absarc(0, 0, r, 0, Math.PI, false); sh.lineTo(r, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2); return g; };
  C.lid.add(mesh(barrel(.18, .52), wood, { z: .18 }));
  for (const x of [-.19, .19]) C.lid.add(mesh(barrel(.186, .06), gold, { x, z: .18 }));
  C.lid.add(mesh(new RoundedBoxGeometry(.09, .1, .04, 2, .012), gold, { y: .0, z: .36 }), mesh(G.ball(.016), M.gloss(0x5a3a22), { y: -.01, z: .385, shadow: false }));
  C.group.add(C.body, C.glow, C.lid);
  C.setOpen = k => { C.openK = k; C.lid.rotation.x = -k * 1.9; C.glow.visible = k > .05; };
  C.update = (dt, t) => { C.t += dt; C.group.rotation.z = C.shake > 0 ? Math.sin(C.t * 30) * C.shake * .12 : 0; C.shake = Math.max(0, C.shake - dt * 1.4); };
  return C;
}

/* a little spoon with a taste of whatever is in the pot */
export function buildSpoon(color = 0xf08a3c) {
  const wood = M.matte(0xd9a05b, .6);
  const g = group([
    mesh(G.capsule(.012, .2, 8), wood, { x: .13, rz: Math.PI / 2 }),
    mesh(G.ball(.05, .016, .038, 14), wood, {}),
    mesh(G.ball(.04, .016, .03, 12), M.gloss(color, { rough: .2 }), { y: .008, shadow: false, name: 'sip' }),
  ]);
  return g;
}

/* a plain plate for things that are served without their own dish */
export function buildPlate(r = .2) {
  return mesh(G.lathe([[0, 0], [r * .62, 0], [r * .7, .012], [r, .034], [r, .044], [r * .68, .024], [0, .02]], 32), M.gloss(0xfdf6ea, { rough: .25, coat: .8 }), { receive: true });
}
