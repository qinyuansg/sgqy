/* Starlight Kitchen: the stage. Builds the room, the town, the pot, Bobo and the friends once, keeps them where the
   layout says for this screen shape, and offers the moves the game script is made of (fly, pop, sprinkle...). */
import * as THREE from 'three';
import { ENG, rig, onResize, beforeRender } from './engine.js';
import { buildKitchen, buildSky, ROOM } from './kitchen.js';
import { buildCity } from './city.js';
import { buildPot, POT } from './pot.js';
import { buildBobo } from './bobo.js';
import { buildFriend } from './plush.js';
import { buildFood, buildDish } from './foods.js';
import { buildDecor } from './decor.js';
import { FX } from './fx3d.js';
import { layoutFor } from './layout.js';
import { S } from './meta.js';
import { POTS, FOODS } from './data.js';
import { anim, tween, E, lerp, onFrame, clamp, rand, TAU } from './anim.js';
import { HIT } from './hit.js';
import { UI } from './ui.js';

export const ST = {
  L: null, K: null, sky: null, city: null, pot: null, bobo: null,
  friends: new Map(), live: new Set(), toys: new Map(), things: new Set(), shot: 'title', dim: 0,
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildStage() {
  const scene = ENG.scene;
  ST.L = layoutFor(ENG.portrait);
  ST.K = buildKitchen(); ST.sky = buildSky(); ST.city = buildCity();
  scene.add(ST.K.group, ST.sky.group, ST.city.group);
  ST.pot = buildPot(potColor()); scene.add(ST.pot.group);
  ST.bobo = buildBobo(S.hat); scene.add(ST.bobo.root);
  FX.init();
  ST.city.setLit(S.town, true);
  placeAll();
  syncToys(true);
  ST.exposure = ENG.renderer.toneMappingExposure;

  onFrame((dt, t) => {
    ST.K.update(dt, t); ST.city.update(dt, t); ST.pot.update(dt, t); ST.bobo.update(dt, t);
    for (const c of ST.live) c.update(dt, t);
    for (const o of ST.things) if (o.userData.update) o.userData.update(dt, t);
    for (const o of ST.toys.values()) if (o.userData.update) o.userData.update(dt, t);
    FX.update(dt);
  });
  beforeRender(() => { HIT.update(); UI.update(); });
  onResize(() => {
    const L = layoutFor(ENG.portrait);
    UI.orient(ENG.portrait);
    if (L !== ST.L) { ST.L = L; ST.frame = null; placeAll(); syncToys(true); if (ST.onLayout) ST.onLayout(); rig.set(L.shots[ST.shot] || L.shots.main); }
  });
  UI.orient(ENG.portrait);
}

export const potColor = () => (POTS.find(p => p.id === S.pot) || POTS[0]).c;
export function applyLook() { ST.bobo.setHat(S.hat); ST.pot.setColor(potColor()); }

/* put the fixed things where this screen shape wants them */
function placeAll() {
  const L = ST.L;
  ST.K.setLayout(L); ST.sky.setLayout(L); if (ST.city.setLayout) ST.city.setLayout(L);
  ST.pot.group.position.set(L.potX, 0, L.potZ);
  ST.bobo.place(L.boboX, L.boboZ, L.boboRy);
}

/* glide to a named shot; frame = { lx, hw } re-aims it at a group of a different width */
export function shot(name, dur = .9, frame = null) {
  const base = ST.L.shots[name] || ST.L.shots.main;
  ST.shot = name; ST.frame = frame;
  return rig.go(frame ? { ...base, lx: frame.lx, hw: frame.hw } : base, dur);
}
export function cut(name) { ST.shot = name; rig.set(ST.L.shots[name] || ST.L.shots.main); }

/* ---------- friends ---------- */
export function friend(id) {
  let c = ST.friends.get(id);
  if (!c) { c = buildFriend(id); c.id = id; c.root.visible = false; ENG.scene.add(c.root); ST.friends.set(id, c); }
  return c;
}
export function showFriend(id, x, z, s = 1, delay = 0) { const c = friend(id); c.reset(); c.place(x, z, s); ST.live.add(c); c.popIn(delay); return c; }
export function hideFriend(c, now = false) {
  if (!c) return;
  if (now) { c.root.visible = false; ST.live.delete(c); return; }
  c.popOut().then(() => ST.live.delete(c));
}
export function hideAllFriends() { for (const c of [...ST.live]) { c.root.visible = false; c.reset(); } ST.live.clear(); }
/* slide somebody along the back of the counter and resize them */
export function moveFriend(c, x, z, s, dur = .6) {
  const fx = c.root.position.x, fz = c.root.position.z, fs = c.size || 1;
  return anim(dur, k => { c.place(lerp(fx, x, k), lerp(fz, z, k), lerp(fs, s, k)); }, E.io3);
}

/* ---------- windowsill toys ---------- */
export function sillSpot(i, out = V()) { return out.set(ST.L.sill[i % ST.L.sill.length], ROOM.sill + .036, ROOM.wallZ + .19); }
export function syncToys(now) {
  S.toys.forEach((id, i) => {
    let o = ST.toys.get(id);
    if (!o) { o = buildDecor(id); ENG.scene.add(o); ST.toys.set(id, o); }
    sillSpot(i, o.position); o.rotation.y = (i % 2 ? -.25 : .25); o.scale.setScalar(1);
  });
  for (const [id, o] of ST.toys) if (!S.toys.includes(id)) { ENG.scene.remove(o); ST.toys.delete(id); }
}
/* a toy that has just come out of a present moves straight onto the sill (each toy is built only once) */
export function adoptToy(id, obj) {
  const old = ST.toys.get(id); if (old && old !== obj) ENG.scene.remove(old);
  ST.things.delete(obj); ST.toys.set(id, obj); syncToys();
}

/* ---------- loose things on the counter (food, dishes, presents) ---------- */
export function addThing(obj, x, y, z, s = 1) { obj.position.set(x, y, z); obj.scale.setScalar(s); ENG.scene.add(obj); ST.things.add(obj); return obj; }
export function removeThing(obj) { if (!obj) return; ENG.scene.remove(obj); ST.things.delete(obj); }
export function clearThings() { for (const o of [...ST.things]) removeThing(o); }
export const food = id => buildFood(id);
export const dish = id => buildDish(id);

export function popIn(obj, s = 1, dur = .4, delay = 0) {
  obj.scale.setScalar(.001);
  return anim(dur + delay, (k, u) => { const v = clamp((u * (dur + delay) - delay) / dur); obj.scale.setScalar(Math.max(.001, s * E.outBack(v))); }, E.lin);
}
export function popOut(obj, dur = .25) { const s = obj.scale.x; return anim(dur, k => obj.scale.setScalar(Math.max(.001, s * (1 - k))), E.in2).then(() => removeThing(obj)); }
/* a hop on the spot, for "not this one" */
export function wiggle(obj, dur = .45) { const x = obj.position.x, r = obj.rotation.z; return anim(dur, (k, u) => { const a = Math.sin(u * TAU * 3) * (1 - u); obj.position.x = x + a * .035; obj.rotation.z = r + a * .22; }, E.lin).then(() => { obj.position.x = x; obj.rotation.z = r; }); }
export function hop(obj, h = .12, dur = .32) { const y = obj.position.y; return anim(dur, (k, u) => { obj.position.y = y + Math.sin(u * Math.PI) * h; }, E.lin).then(() => { obj.position.y = y; }); }

/* fly along an arc; flow = true makes it a step the script waits for (and that stops if the round is abandoned) */
export function fly(obj, to, { dur = .55, height = .5, spin = 0, scale = null, ease = E.io2, flow = true } = {}) {
  const from = obj.position.clone(), s0 = obj.scale.x, r0 = obj.rotation.z;
  const fn = (k, u) => {
    obj.position.lerpVectors(from, to, k); obj.position.y += Math.sin(k * Math.PI) * height;
    if (spin) obj.rotation.z = r0 + k * spin;
    if (scale != null) obj.scale.setScalar(lerp(s0, scale, k));
  };
  return (flow ? tween : anim)(dur, fn, ease);
}

/* shake a topping over the pot */
export function sprinkle(color, n = 26) {
  const at = ST.pot.mouth(V()); at.y += .34;
  for (let i = 0; i < 3; i++) anim(.1 + i * .16, null).then(() => FX.burst('crumb', V(at.x + rand(-.1, .1), at.y, at.z + rand(-.1, .1)), { n: Math.round(n / 3), color }));
}
export const worldOf = (obj, dy = 0, out = V()) => { obj.getWorldPosition(out); out.y += dy; return out; };
export const foodColor = id => (FOODS[id] ? FOODS[id].c : 0xffffff);

/* the room grows dim and warm when the kitchen "gets sleepy" */
export function setDim(k) {
  ST.dim = k;
  ENG.renderer.toneMappingExposure = ST.exposure * (1 - k * .62);
}
export { V, POT, ROOM };
