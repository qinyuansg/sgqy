/* Starlight Kitchen: the room. An oak counter with a stove ring, a wall of windows onto the night town,
   shelves of jars and plants, pendant lamps and a string of fairy lights. Nothing here is interactive. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, G, mesh, group, tiled, TEX, tint, PAL, canvasTexture, normalFromHeight } from './mats.js';
import { ENG } from './engine.js';
import { TAU } from './anim.js';

export const ROOM = { wallZ: -3.05, floorY: -1, backEdge: -.42, frontEdge: 1.05, sill: .52, winTop: 2.95, ceil: 3.7 };

export function buildKitchen() {
  const K = { group: new THREE.Group(), heat: 0, party: 0, wave: 0, bulbs: [], lamps: [], t: 0 };
  const add = o => { K.group.add(o); return o; };

  /* ----- counter ----- */
  const oak = new THREE.MeshPhysicalMaterial({
    map: tiled('oak', 2.6, .8), normalMap: tiled('oakN', 2.6, .8), roughnessMap: tiled('oakArm', 2.6, .8),
    roughness: .95, clearcoat: .22, clearcoatRoughness: .42, normalScale: new THREE.Vector2(.6, .6),
  });
  const top = add(mesh(new RoundedBoxGeometry(5.6, .09, 1.5, 4, .035), oak, { y: -.045, z: (ROOM.backEdge + ROOM.frontEdge) / 2, shadow: false, receive: true }));
  top.name = 'counter';
  const cab = M.gloss(0x2f7f86, { rough: .45, coat: .5, coatRough: .3 });
  add(mesh(G.box(5.5, .95, 1.36), cab, { y: -.56, z: (ROOM.backEdge + ROOM.frontEdge) / 2, shadow: false, receive: true }));
  for (let i = 0; i < 5; i++) {                                   // door panels and brass knobs on the front
    const x = (i - 2) * 1.08;
    add(mesh(new RoundedBoxGeometry(.96, .74, .04, 2, .03), M.gloss(0x3a929a, { rough: .4, coat: .5 }), { x, y: -.55, z: ROOM.frontEdge - .03, shadow: false }));
    add(mesh(G.ball(.03), M.metal(0xe0b050, .3), { x: x + .36, y: -.36, z: ROOM.frontEdge + .01, shadow: false }));
  }

  /* ----- stove ring ----- */
  K.hob = add(group([], { name: 'hob' }));
  K.hob.add(mesh(G.cyl(.47, .47, .012, 48), M.gloss(0x15161c, { rough: .12, coat: 1, coatRough: .05 }), { y: .006, shadow: false, receive: true }));
  K.ringMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  K.hob.add(mesh(new THREE.RingGeometry(.3, .345, 64), K.ringMat, { y: .0135, rx: -Math.PI / 2, shadow: false }));
  K.ring2Mat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  K.hob.add(mesh(new THREE.RingGeometry(.385, .4, 64), K.ring2Mat, { y: .0135, rx: -Math.PI / 2, shadow: false }));

  /* ----- floor and walls ----- */
  const parquet = new THREE.MeshStandardMaterial({ map: tiled('parquet', 5, 3), roughness: .55, color: 0xd8b48a });
  add(mesh(new THREE.PlaneGeometry(9, 5.2), parquet, { y: ROOM.floorY, z: -.8, rx: -Math.PI / 2, shadow: false, receive: true }));
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf2d9b8, roughness: .9, normalMap: tiled('plasterN', 5, 2), normalScale: new THREE.Vector2(.5, .5) });
  const trim = M.gloss(0xfbf1e0, { rough: .4, coat: .4, coatRough: .3 });
  const z = ROOM.wallZ;
  /* glazed square tiles, drawn rather than scanned so they read as tiles from across the room */
  const TN = 8, TP = 64, tileCols = ['#fdf3e1', '#fdf3e1', '#fbeed8', '#fff7ea', '#fdf3e1', '#bfe6dc', '#fdf3e1', '#ffd9c2', '#fbeed8', '#9fd8cf'];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tileMap = canvasTexture(TN * TP, TN * TP, g => {
    g.fillStyle = '#c9b79c'; g.fillRect(0, 0, TN * TP, TN * TP);
    for (let i = 0; i < TN; i++) for (let j = 0; j < TN; j++) { g.fillStyle = tileCols[Math.floor(rnd() * tileCols.length)]; g.fillRect(i * TP + 2, j * TP + 2, TP - 4, TP - 4); }
  }, { repeat: true, aniso: 8 });
  const tileN = normalFromHeight(TN * TP, TN * TP, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, TN * TP, TN * TP);
    for (let i = 0; i < TN; i++) for (let j = 0; j < TN; j++) for (let k = 0; k < 5; k++) { const v = 90 + k * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * TP + 2 + k, j * TP + 2 + k, TP - 4 - k * 2, TP - 4 - k * 2); }
  }, 2.2, { repeat: true });
  tileMap.repeat.set(6, 1); tileN.repeat.set(6, 1);
  const tileMat = new THREE.MeshPhysicalMaterial({ map: tileMap, normalMap: tileN, roughness: .32, clearcoat: .7, clearcoatRoughness: .12 });
  add(mesh(G.box(9, ROOM.sill - ROOM.floorY, .2), [wallMat, wallMat, wallMat, wallMat, tileMat, wallMat], { y: (ROOM.sill + ROOM.floorY) / 2, z: z - .05, shadow: false, receive: true }));   // tiled wall below the window
  add(mesh(G.box(9, ROOM.ceil - ROOM.winTop, .2), wallMat, { y: (ROOM.ceil + ROOM.winTop) / 2, z: z - .05, shadow: false, receive: true }));          // above it
  add(mesh(G.box(9, 6, .2), new THREE.MeshStandardMaterial({ color: 0xf2d9b8, roughness: .9 }), { y: ROOM.ceil + 3, z: z - .05, shadow: false }));      // and on up, for tall screens that look over the window
  add(mesh(G.box(7.6, .07, .34), trim, { y: ROOM.sill, z: z + .1, receive: true }));                                                                   // sill
  add(mesh(G.box(7.6, .14, .16), trim, { y: ROOM.winTop, z: z + .02 }));
  add(mesh(G.box(7.6, .05, .08), trim, { y: 2.3, z }));                                                                                                // transom
  for (const x of [-3.75, -2.85, -.95, .95, 2.85, 3.75]) add(mesh(G.box(.1, ROOM.winTop - ROOM.sill, .12), trim, { x, y: (ROOM.winTop + ROOM.sill) / 2, z }));
  add(mesh(new THREE.PlaneGeometry(7.6, ROOM.winTop - ROOM.sill), M.glass(0xcfe0ff, .07), { y: (ROOM.winTop + ROOM.sill) / 2, z: z - .02, shadow: false }));
  /* ----- shelves at both ends of the window ----- */
  const wood = M.matte(0xb07a45, .6), jarLid = M.metal(0xd8a848, .4);
  const jar = (x, y, zz, color, h = .22, r = .08) => group([
    mesh(G.cyl(r, r, h, 20), M.glass(0xe8f6ff, .28), { y: h / 2, shadow: false }),
    mesh(G.cyl(r * .86, r * .86, h * .62, 16), M.matte(color, .7), { y: h * .33, shadow: false }),
    mesh(G.cyl(r * 1.04, r * 1.04, .03, 20), jarLid, { y: h + .015 }),
  ], { x, y, z: zz });
  const plant = (x, y, zz, s = 1) => {
    const g = group([mesh(G.cyl(.1, .075, .15, 18), M.gloss(0xe9805a, { rough: .6, coat: .2 }), { y: .075 })], { x, y, z: zz, s });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = .05 + (i % 3) * .035;
      g.add(mesh(G.ball(.075, .04, .05, 12), M.skin(i % 2 ? 0x3f9d4a : 0x57b85c, { rough: .6 }), { x: Math.cos(a) * r, y: .2 + (i % 4) * .045, z: Math.sin(a) * r, ry: -a, rz: .5 }));
    }
    return g;
  };
  const book = (x, y, zz, color, h = .26, w = .05) => mesh(G.box(w, h, .18), M.matte(color, .7), { x, y: y + h / 2, z: zz, rz: (Math.random() - .5) * .06 });
  for (const side of [-1, 1]) {
    const sx = side * 3.05, unit = group([], { x: sx, z: z + .42 });
    unit.add(mesh(G.box(1.0, 3.3, .08), M.matte(0xe8caa0, .8), { y: .65, z: -.2, shadow: false, receive: true }));
    for (const y of [.52, 1.28, 2.04]) unit.add(mesh(G.box(1.0, .045, .42), wood, { y, receive: true }));
    for (const x of [-.5, .5]) unit.add(mesh(G.box(.05, 3.3, .42), wood, { x, y: .65 }));
    const P = side < 0 ? [0xff7d6b, 0xffd166, 0x9ad17a, 0xf4a3c0] : [0x8ecae6, 0xffb703, 0xe76f51, 0xb8de6f];
    unit.add(jar(-.3, .545, 0, P[0]), jar(-.08, .545, .02, P[1], .28), jar(.16, .545, 0, P[2], .18, .09), plant(.34, .545, 0, 1.1));
    unit.add(book(-.36, 1.305, 0, 0xd1495b), book(-.3, 1.305, 0, 0x3d7ea6, .3), book(-.235, 1.305, 0, 0xedae49, .24), book(-.17, 1.305, 0, 0x66a182, .28, .06));
    unit.add(jar(.08, 1.305, 0, P[3], .2), plant(.32, 1.305, 0, .9));
    unit.add(plant(-.28, 2.065, 0, 1.25), jar(.02, 2.065, 0, P[1], .24, .1), jar(.28, 2.065, 0, P[0], .16));
    add(unit);
  }

  /* ----- pendant lamps over the counter ----- */
  const shadeGeo = G.lathe([[.035, .2], [.06, .19], [.2, .04], [.235, 0], [.225, 0], [.19, .035], [.05, .175], [.03, .18]], 36);
  for (const [i, x] of [-1.35, 0, 1.35].entries()) {
    const col = [0x35b8a6, 0xf26a5b, 0xf4b43a][i];
    const lamp = group([
      mesh(G.cyl(.008, .008, 2, 6), M.matte(0x2a2222), { y: 1.2, shadow: false }),
      mesh(shadeGeo, new THREE.MeshPhysicalMaterial({ color: col, roughness: .3, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide, emissive: 0xffb060, emissiveIntensity: .12 }), { shadow: false }),
      mesh(G.ball(.07), M.glow(0xffd9a0, 5), { y: .06, shadow: false }),
    ], { x, y: 2.08, z: .05, name: 'lamp' });
    lamp.userData.x = x;
    K.lamps.push(add(lamp));
  }

  /* ----- fairy lights across the top of the window ----- */
  const pts = [];
  for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector3(-3.7 + i * 1.48, 2.86 - (i % 2 ? 0 : 0) , z + .14));
  const sag = t => { const seg = (t * 5) % 1; return -Math.sin(seg * Math.PI) * .16; };
  const wire = [];
  const colors = [0xffd166, 0xff7d9c, 0x7fd8ff, 0xb6f28b, 0xffa94d];
  for (let i = 0; i <= 60; i++) { const t = i / 60; wire.push(new THREE.Vector3(-3.7 + t * 7.4, 2.84 + sag(t), z + .14)); }
  add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 80, .006, 5), M.matte(0x1c1a22), { shadow: false }));
  for (let i = 0; i < 31; i++) {
    const t = (i + .5) / 31, c = colors[i % colors.length];
    const mat = new THREE.MeshBasicMaterial({ color: c });
    const b = add(mesh(G.ball(.032, .042, .032, 10), mat, { x: -3.7 + t * 7.4, y: 2.8 + sag(t), z: z + .14, shadow: false }));
    /* every colour at the same brightness: pink is not dimmer than yellow, and all sit clear of the glow's threshold */
    const base = new THREE.Color(c); base.multiplyScalar(.58 / (base.r * .299 + base.g * .587 + base.b * .114));
    K.bulbs.push({ mesh: b, mat, base, phase: Math.random() * TAU, i });
  }

  /* ----- props at the far ends of the counter (seen on wide screens) ----- */
  const bowl = group([
    mesh(G.lathe([[0, 0], [.12, 0], [.2, .06], [.23, .13], [.215, .13], [.185, .07], [.11, .025], [0, .02]], 28), M.gloss(0xf7f3ea, { rough: .35 }), {}),
    mesh(G.ball(.075), M.skin(0xd9342b), { x: -.06, y: .13, z: .02 }), mesh(G.ball(.07), M.skin(0xf2b134), { x: .07, y: .13, z: -.03 }),
    mesh(G.ball(.068), M.skin(0x7fb842), { x: .01, y: .15, z: .07 }),
  ], { x: 2.25, z: .1 });
  add(bowl);
  const crock = group([mesh(G.cyl(.11, .09, .22, 24), M.gloss(0x3d6fb4, { rough: .35 }), { y: .11 })], { x: -2.25, z: -.05 });
  for (let i = 0; i < 4; i++) crock.add(mesh(G.capsule(.014, .3, 8), M.matte([0xc99a5e, 0xb07a45, 0xd9b27a, 0x9a6a3a][i], .6), { x: (i - 1.5) * .035, y: .3, z: (i % 2) * .03, rz: (i - 1.5) * .13, rx: (i % 2 - .5) * .2 }));
  add(crock);

  /* ----- per-frame life: stove glow, twinkling bulbs, lamps that sway a little ----- */
  K.update = (dt, t) => {
    K.t = t;
    const h = K.heat;
    K.ringMat.color.setRGB(1.9 * h + .03, .5 * h * h + .012, .06 * h * h);
    K.ring2Mat.color.setRGB(.9 * h, .2 * h * h, .02 * h);
    /* the stove light breathes slowly; a quick flame flicker made the whole glow around the pot pulse */
    ENG.lights.pot.intensity = h * (1.1 + Math.sin(t * 2.9) * .035 + Math.sin(t * 1.7) * .025);
    /* string lights: a slow, slight twinkle, and at the party a soft wave that runs along the string. Always lit:
       a bulb that goes dark and bright again is a blinking bulb, and its halo comes and goes with it. */
    K.wave = K.wave + (K.party - K.wave) * (1 - Math.exp(-dt * 3));
    for (const b of K.bulbs) {
      const calm = 2.55 + Math.sin(t * 1.3 + b.phase) * .25, run = .5 + .5 * Math.sin(t * 3.6 - b.i * .9);
      b.mat.color.copy(b.base).multiplyScalar(calm + (2.45 + run * run * 1.3 - calm) * K.wave);
    }
    for (const [i, l] of K.lamps.entries()) l.rotation.z = Math.sin(t * .7 + i * 2) * .012 * (1 + K.party * 4);
  };
  /* move the furniture that depends on the screen shape */
  K.setLayout = L => {
    K.hob.position.set(L.potX, 0, L.potZ);
    ENG.lights.pot.position.set(L.potX, .14, L.potZ + .05);
    for (const [i, l] of K.lamps.entries()) { l.position.x = L.lampX[i]; l.position.y = (l.userData.y0 ??= l.position.y) + (L.lampY || 0); }
  };
  return K;
}

/* ---------- the sky outside: a deep blue gradient, stars, and a big friendly moon ---------- */
export function buildSky() {
  const S = { group: new THREE.Group() };
  const grad = canvasTexture(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#070b24'); gr.addColorStop(.45, '#121a4a'); gr.addColorStop(.75, '#2a2a6e'); gr.addColorStop(.92, '#5a3a86'); gr.addColorStop(1, '#8a4a80');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(130, 46), new THREE.MeshBasicMaterial({ map: grad, fog: false, depthWrite: false }));
  sky.position.set(0, 14, -62); sky.renderOrder = -10;
  S.group.add(sky);
  /* stars */
  const n = 260, pos = new Float32Array(n * 3), colr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - .5) * 120; pos[i * 3 + 1] = 2 + Math.pow(Math.random(), .7) * 32; pos[i * 3 + 2] = -60;
    const b = .5 + Math.random() * 1.6, warm = Math.random();
    colr[i * 3] = b * (1 + warm * .1); colr[i * 3 + 1] = b; colr[i * 3 + 2] = b * (1.15 - warm * .2);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  const dot = canvasTexture(32, 32, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  S.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  S.stars.renderOrder = -9;
  S.group.add(S.stars);
  /* moon */
  const moonTex = canvasTexture(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w * .42, w * .4, w * .05, w / 2, w / 2, w * .48);
    gr.addColorStop(0, '#fffdf0'); gr.addColorStop(.7, '#fbeec2'); gr.addColorStop(1, '#e9d49a');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w * .48, 0, TAU); g.fill();
    g.fillStyle = 'rgba(205,180,120,.35)';
    for (const [x, y, r] of [[.36, .36, .09], [.62, .3, .055], [.58, .62, .11], [.3, .64, .05], [.72, .5, .04]]) { g.beginPath(); g.arc(w * x, w * y, w * r, 0, TAU); g.fill(); }
  });
  S.moon = new THREE.Mesh(new THREE.CircleGeometry(3.1, 48), new THREE.MeshBasicMaterial({ map: moonTex, fog: false, transparent: true, color: new THREE.Color(1.5, 1.45, 1.3) }));
  S.moon.position.set(13, 15.5, -58); S.moon.renderOrder = -8;
  const halo = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ map: dot, fog: false, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xcfd8ff }));
  halo.position.set(13, 15.5, -58.5); halo.renderOrder = -8.5;
  S.group.add(halo, S.moon);
  S.setLayout = L => { S.moon.position.x = halo.position.x = L.moonX; S.moon.position.y = halo.position.y = L.moonY; };
  return S;
}
