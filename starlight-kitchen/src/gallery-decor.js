/* Dev only: the twelve presents (src/decor.js) under the game's lights.
   dev/gallery-decor.html                 all twelve in two rows, seen from a little above
   #a   #b                                one row of six at a time
   #a:.25   #b:.5                         ... with the camera elevation in radians (default .2, about what the game shows)
   #duck,car:.4                           just those toys (one toy alone fills the page, as when a present is opened)
   #a:.2:7.5   #a:.2:=3                   third argument: seconds added to the clock, or with = the clock stopped at that moment,
                                          to look at one moment of the idle animations
   #a:.2:0:.6                             fourth argument: camera azimuth in radians
   #spin:dino   #spin:dino:.4             one toy six times, turned a sixth of the way round each time
   #sill   #sill:main   #sill:close       the whole set on the real kitchen windowsill, at the size the game shows it
   window.__decor lists triangles, draw calls, size and build time per toy. */
import * as THREE from 'three';
import { showcase, kitchenStage, ARGS } from './devstage.js';
import { rig } from './engine.js';
import { ROOM } from './kitchen.js';
import { buildDecor, DECOR_IDS } from './decor.js';

const toys = [], frozen = (ARGS[2] || '')[0] === '=', T0 = +(ARGS[2] || '0').replace('=', '');
const make = id => { const t0 = performance.now(), o = buildDecor(id); o.userData.ms = performance.now() - t0; toys.push(o); return o; };
const update = (dt, t) => { for (const o of toys) if (o.userData.update) o.userData.update(frozen ? 0 : dt, frozen ? T0 : t + T0); };
const measure = () => {
  window.__decor = Object.fromEntries(toys.map(o => {
    let tris = 0, draws = 0;
    o.traverse(m => { if (!m.isMesh) return; draws++; const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += n * (m.isInstancedMesh ? m.count : 1); });
    const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
    return [o.userData.decor, { tris: Math.round(tris), draws, w: +size.x.toFixed(3), h: +box.max.y.toFixed(3), d: +size.z.toFixed(3), y0: +box.min.y.toFixed(4), anim: !!o.userData.update, ms: +o.userData.ms.toFixed(1) }];
  }));
};

if (ARGS[0] === 'sill') {
  const close = ARGS[1] === 'close';
  kitchenStage(scene => {
    DECOR_IDS.forEach((id, i) => { const o = make(id); o.position.set((i - 5.5) * .42, ROOM.sill + .035, ROOM.wallZ + .12); scene.add(o); });
    measure();
    return { update };
  }, close ? 'main' : ARGS[1] || 'main').then(() => { if (close) rig.set({ lx: 0, ly: ROOM.sill + .22, lz: ROOM.wallZ + .1, elev: .16, azim: 0, hw: 2.6, hh: .42, fov: 30, oy: 0 }); });
} else if (ARGS[0] === 'spin') {
  showcase(() => { const all = [0, 1, 2, 3, 4, 5].map(i => { const o = make(ARGS[1] || 'duck'); o.rotation.y = i * Math.PI / 3; return o; }); measure(); return all; }, { cols: 6, dx: .5, elev: +(ARGS[2] || .25), update: (dt, t) => update(0, 0) });
} else {
  const which = ARGS[0];
  const ids = which === 'a' ? DECOR_IDS.slice(0, 6) : which === 'b' ? DECOR_IDS.slice(6) : which ? which.split(',') : DECOR_IDS;
  showcase(() => { const all = ids.map(make); measure(); return all; }, { cols: 6, dx: .5, dz: .6, elev: +(ARGS[1] || (which ? .2 : .5)), azim: +(ARGS[3] || 0), update });
}
