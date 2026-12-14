/* Dev only: a small stage for looking at models under the game's own lights. Never shipped.
   showcase(make, opts): make() returns an array of THREE.Object3D (origin at the bottom centre of each);
   they are laid out in a grid on an oak table and the camera frames them.
   kitchenStage(extra, shot): the real kitchen room and sky, plus whatever extra(scene, L) adds. */
import * as THREE from 'three';
import { createEngine, ENG, rig, start, renderNow } from './engine.js';
import { M, G, mesh, loadTextures, tiled } from './mats.js';
import { buildKitchen, buildSky } from './kitchen.js';
import { layoutFor } from './layout.js';
import { onFrame } from './anim.js';
import { FX } from './fx3d.js';

const args = (location.hash || '#').slice(1).split(':');      // dev/page.html#a:b:c  ->  ['a', 'b', 'c']
export const ARGS = args;

async function boot() {
  const eng = createEngine(document.getElementById('c'));
  await loadTextures('../assets/tex/');
  FX.init();
  return eng;
}
function done(extra = {}) {
  window.__stage = { ENG, rig, THREE, ...extra };
  start();
  setTimeout(() => { renderNow(); window.__ready = true; }, 350);
}

export async function showcase(make, { cols = 6, dx = .5, dz = .6, elev = .5, azim = 0, pad = .12, update } = {}) {
  const eng = await boot();
  const oak = new THREE.MeshPhysicalMaterial({ map: tiled('oak', 3, 1.5), roughness: .9, clearcoat: .2, clearcoatRoughness: .4 });
  eng.scene.add(mesh(G.box(12, .2, 6), oak, { y: -.1, shadow: false, receive: true }));
  const items = make(args) || [], all = new THREE.Group();
  const rows = Math.ceil(items.length / cols);
  items.forEach((o, i) => {
    const r = Math.floor(i / cols), n = r === rows - 1 ? items.length - r * cols : cols;
    o.position.x += (i % cols - (n - 1) / 2) * dx; o.position.z += (r - (rows - 1) / 2) * dz;
    all.add(o);
  });
  eng.scene.add(all);
  const box = new THREE.Box3().setFromObject(all), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  if (update) onFrame(update);
  rig.sway = 0;
  rig.set({ lx: c.x, ly: c.y, lz: c.z, elev, azim, hw: sz.x / 2 + pad, hh: (sz.y * Math.cos(elev) + sz.z * Math.sin(elev)) / 2 + pad, fov: 30, oy: 0 });
  done({ items });
}

export async function kitchenStage(extra, shot = 'main') {
  const eng = await boot();
  const L = layoutFor(eng.portrait), K = buildKitchen(), S = buildSky();
  eng.scene.add(K.group, S.group);
  K.setLayout(L); S.setLayout(L);
  const more = (extra && extra(eng.scene, L, K, S)) || {};
  onFrame((dt, t) => { K.update(dt, t); if (more.update) more.update(dt, t); });
  rig.sway = 0;
  rig.set(L.shots[shot] || L.shots.main);
  done({ L, K, S, ...more });
}
