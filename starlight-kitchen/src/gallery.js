/* Dev only: dev/gallery.html#friends:a  #friends:bear,cat  #pot  #bobo:<expr>:<hat>  #hats  #room:main  #scene:<shot>:<friend>:<heat>  (see devstage.js) */
import * as THREE from 'three';
import { showcase, kitchenStage, ARGS } from './devstage.js';
import { buildFriend, FRIEND_IDS } from './plush.js';
import { buildPot } from './pot.js';
import { buildBobo, HATS } from './bobo.js';
import { rowSlots } from './layout.js';

const live = [];
const update = (dt, t) => { for (const o of live) o.update(dt, t); };
if (ARGS[0] === 'room') kitchenStage((scene, L, K) => { K.heat = +(ARGS[2] || 0); }, ARGS[1] || 'main');
else if (ARGS[0] === 'scene') kitchenStage((scene, L, K) => {
  K.heat = +(ARGS[3] || 0);
  const pot = buildPot(); pot.group.position.set(L.potX, 0, L.potZ); pot.heat = K.heat; pot.setSoup(0xf08a3c, true); pot.addBits(0xff8a2a, 4); scene.add(pot.group);
  const bobo = buildBobo('chef'); bobo.place(L.boboX, L.boboZ, L.boboRy); scene.add(bobo.root); bobo.heat = K.heat;
  const ids = (ARGS[2] || 'bunny').split(',');
  const friends = ids.map((id, i) => {
    const f = buildFriend(id); scene.add(f.root);
    if (ids.length === 1) f.place(L.friend.x, L.friend.z, L.friend.s); else { const g = rowSlots(L, Math.min(ids.length, L.row.max))[i % L.row.max]; f.place(g[0], g[1], g[2]); }
    return f;
  });
  return { pot, bobo, friends, update: (dt, t) => { pot.update(dt, t); bobo.update(dt, t); for (const f of friends) f.update(dt, t); } };
}, ARGS[1] || 'main');
else if (ARGS[0] === 'pot') showcase(() => { const p = buildPot(); live.push(p); p.heat = .7; p.addBits(0xff8a2a, 4); p.addBits(0xe23b3b, 3); p.setSoup(0xf08a3c, true); return [p.group]; }, { elev: +(ARGS[1] || .5), update });
else if (ARGS[0] === 'bobo') showcase(() => ['idle', 'happy', 'wow', 'oops', 'love', 'think'].map((e, i) => { const b = buildBobo(ARGS[2] || HATS[i % HATS.length]); live.push(b); b.face(ARGS[1] || e); if (i === 1) b.armR = b.waveR = 1; if (i === 2) b.armL = b.armR = 1; if (i === 3) b.heat = 1; return b.root; }), { cols: 6, dx: .62, elev: .14, update });
else if (ARGS[0] === 'hats') showcase(() => HATS.map(h => { const b = buildBobo(h); live.push(b); return b.root; }), { cols: 8, dx: .6, elev: .14, update });
else showcase(() => {
  const only = ARGS[1];
  const ids = only === 'b' ? FRIEND_IDS.slice(6) : only && only !== 'a' ? only.split(',') : FRIEND_IDS.slice(0, 6);
  return ids.map(id => { const c = buildFriend(id); live.push(c); c.baseY = .21; c.place(0, 0, 1); if (ARGS[3]) c.setMood(ARGS[3]); return c.root; });
}, { cols: 6, dx: .78, elev: +(ARGS[2] || .12), update });
