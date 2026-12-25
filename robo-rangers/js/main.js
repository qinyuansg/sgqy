// ─────────────────────────────────────────────────────────────
// Robo Rangers: Monster Island — boot, game loop, cameras,
// cinematics and the glue between every system
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { DIFF, POI, PLAYER, MONSTERS, NUKE, VEHICLES, WEAPONS, WEAPON_ORDER, MODULES, NESTS, PARTS, ZONES, xpNeed, rankFor } from './config.js';
import { Save } from './save.js';
import { Bus, clamp, damp, lerp, rand, dist2, easeInOut } from './util.js';
import { World, heightAt } from './world.js';
import { GFX, TIERS, initGfx, loadTextures } from './gfx.js';
import { Post } from './post.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Combat } from './weapons.js';
import { Enemies, BaseBots } from './enemies.js';
import { Pickups } from './pickups.js';
import { Bolt } from './companion.js';
import { Vehicles } from './vehicles.js';
import { AudioSys } from './audio.js';
import { UI } from './ui.js';
import { Missions } from './missions.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const V = () => new THREE.Vector3();
const tmp = V(), tmp2 = V(), dir = V(), look = V();
const shake = { x: 0, y: 0, z: 0 };
const NULL_INPUT = { move: { x: 0, y: 0 }, lookX: 0, lookY: 0, fire: false, jump: false, down: false, take: () => false };

const save = Save.load();
const bus = new Bus();
const canvas = $('scene'), gameEl = $('game');

// ---------- the shared game context ----------
const G = {
  save, bus, state: 'boot', time: 0, cine: null,
  diff: DIFF[save.diff] || DIFF.easy,
  targetPos: V(), targetRadius: PLAYER.radius, targetGrounded: true, airborne: false, safeAtBase: true, nearWorkshop: false,
  lowPower: false, combo: 0, comboT: 0, context: null, camYaw: 0,
  has: (id) => save.modules.includes(id),
  get vehicle() { return G.vehicles ? G.vehicles.current : null; },
  get calm() { return G.state !== 'play' || !!G.cine; },
  get invulnerable() { return !!G.cine || downT > 0 || graceT > 0; },
};
window.__game = G;

let renderer, scene, camera, world, post, fx, audio, input, ui, player, combat, enemies, pickups, vehicles, bolt, baseBots, missions;
let Q = TIERS.high, basePR = 1, prScale = 1, baseFov = 66, fovNow = 66;
let last = performance.now(), ema = 1 / 60, perfT = 0, perfHold = 0;
let timeScale = 1, slowT = 0, downT = 0, graceT = 0, nudgeT = 0, saveT = 6, saveFlag = false;
let shieldFade = 0, gooFade = 0, gooTick = 0, heat = 0, titleA = 2.2, lastCtx = '';
const paused = new Set();
const timers = [];

function pickQuality() {
  let q = params.get('q') || save.settings.quality;
  if (!TIERS[q]) q = isTouch ? ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3 ? 'low' : 'med') : 'high';
  return q;
}

// ═════════════════════════ boot ═════════════════════════
async function boot() {
  const qn = pickQuality();
  Q = TIERS[qn]; G.lowPower = qn === 'low'; G.quality = qn;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = Q.shadow > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  basePR = Math.min(window.devicePixelRatio || 1, Q.pr);
  renderer.setPixelRatio(basePR);
  renderer.info.autoReset = false;
  initGfx(qn, renderer);
  post = G.post = new Post(renderer);

  const bar = $('loadBar'), msg = $('loadMsg');
  GFX.onProgress = (k) => { if (bar) bar.style.width = Math.round(k * 70) + '%'; };
  await loadTextures();
  if (msg) msg.textContent = 'Raising the islands…';
  if (bar) bar.style.width = '78%';
  await new Promise((r) => setTimeout(r, 30));

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(baseFov, 1, 0.3, 2600);
  camera.rotation.order = 'YXZ';
  G.renderer = renderer; G.scene = scene; G.camera = camera;

  world = G.world = new World(scene, renderer);
  if (bar) bar.style.width = '92%';
  if (save.shieldDown) world.setShield(false);
  if (save.kingDown) world.craterGoo = 0;
  fx = G.fx = new FX(scene, camera, $('fxText'));
  audio = G.audio = new AudioSys(); audio.listener = camera.position;
  input = G.input = new Input(gameEl, canvas);
  ui = G.ui = new UI(G);
  player = G.player = new Player(G);
  G.targetPos.copy(player.pos);
  combat = G.combat = new Combat(G);
  enemies = G.enemies = new Enemies(G);
  pickups = G.pickups = new Pickups(G);
  vehicles = G.vehicles = new Vehicles(G);
  bolt = G.bolt = new Bolt(G); bolt.mesh.position.copy(bolt.pos);
  baseBots = G.baseBots = new BaseBots(G);
  missions = G.missions = new Missions(G);

  wireEvents();
  wireButtons();
  G.applySettings();
  resize();
  new ResizeObserver(resize).observe(gameEl);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Save.write(); audio.suspend(true); }
    else { audio.suspend(false); last = performance.now(); }
  });
  window.addEventListener('pagehide', () => Save.write());
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' && e.code !== 'KeyM') return;
    if (ui.modalOpen) return;
    if (ui.hubOpen) ui.closeHub();
  });

  G.state = 'title';
  ui.titleReady();
  requestAnimationFrame(frame);
}

function resize() {
  const w = gameEl.clientWidth || innerWidth, h = gameEl.clientHeight || innerHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  post.setSize(Math.round(w * renderer.getPixelRatio()), Math.round(h * renderer.getPixelRatio()));
  const aspect = w / h;
  camera.aspect = aspect;
  // keep a sensible horizontal view on tall phones
  baseFov = clamp((2 * Math.atan(Math.tan((29 * Math.PI) / 180) / aspect) * 180) / Math.PI, 66, 96);
  fovNow = camera.fov = baseFov;
  camera.updateProjectionMatrix();
  player.vmCam.aspect = aspect;
  player.vmCam.fov = clamp((2 * Math.atan(Math.tan((24 * Math.PI) / 180) / aspect) * 180) / Math.PI, 52, 88);
  player.vmCam.updateProjectionMatrix();
  fx.setViewport(h * renderer.getPixelRatio(), baseFov);
  ui.resize(w, h);
  if (paused.size) render();
}

// ---------- adaptive resolution ----------
function perf(raw) {
  ema += (raw - ema) * 0.06; perfT += raw; perfHold -= raw;
  if (perfT < 1.5 || G.state !== 'play') return;
  perfT = 0;
  if (ema > 1 / 43 && prScale > 0.56) { prScale = Math.max(0.55, prScale - 0.12); perfHold = 6; applyPR(); }
  else if (ema > 1 / 30 && prScale <= 0.56 && world.sun.castShadow) { world.sun.castShadow = false; G.lowPower = true; enemies.maxAmbient = 9; }
  else if (ema < 1 / 57 && prScale < 1 && perfHold <= 0) { prScale = Math.min(1, prScale + 0.06); perfHold = 6; applyPR(); }
}
function applyPR() {
  if (post.on) { post.setScale(Q.scale * prScale); return; }
  renderer.setPixelRatio(basePR * prScale);
  fx.setViewport(ui.h * renderer.getPixelRatio(), baseFov);
}

// ═════════════════════════ helpers on G ═════════════════════════
G.after = (sec, fn) => timers.push({ t: sec, fn });
G.saveSoon = () => { saveFlag = true; };
G.haptic = (p) => { if (!isTouch) return; try { navigator.vibrate?.(p); } catch { /* not allowed here */ } };
G.slowmo = (scale, dur) => { timeScale = scale; slowT = dur; };

G.pause = (why) => {
  paused.add(why);
  input.enabled = false; input.reset(); input.unlock();
  audio.engine(null);
};
G.resume = (why) => {
  paused.delete(why);
  if (paused.size) return;
  input.reset();
  input.enabled = G.state === 'play' && !G.cine && downT <= 0;
  last = performance.now();
};

G.setDiff = (id) => {
  if (!DIFF[id]) return;
  save.diff = id; G.diff = DIFF[id];
  if (enemies) for (const n of enemies.nests) { if (!n.alive) continue; const k = n.hp / n.maxHp; n.maxHp = n.def.hp * G.diff.enemyHp; n.hp = n.maxHp * k; }
};
G.applySettings = () => {
  const st = save.settings;
  audio.setEnabled(st.sfx, st.music);
  input.sens = st.sens || 1;
};
G.fullscreen = () => {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else { const p = document.documentElement.requestFullscreen?.(); if (p && p.catch) p.catch(() => ui.hint('Full screen is not allowed here', 3)); }
  } catch { /* the frame may refuse */ }
};
G.newGame = () => {
  Save.reset();
  try { location.reload(); } catch { /* ignore */ }
};

// ---------- progression ----------
G.addXp = (n, raw) => {
  const gain = Math.max(1, Math.round(raw ? n : n * (1 + save.skills.int * 0.06)));
  save.xp += gain;
  let up = false;
  while (save.xp >= xpNeed(save.level)) { save.xp -= xpNeed(save.level); save.level++; save.sp++; up = true; }
  if (up) levelUp();
  return gain;
};
function levelUp() {
  player.hp = player.maxHp;
  audio.sfx('levelup');
  ui.announce(`LEVEL ${save.level}!`, `${rankFor(save.level)} · +1 skill point`, 2.6);
  camera.getWorldDirection(dir);
  fx.confetti(tmp.copy(camera.position).addScaledVector(dir, 5), 40);
  bolt.cheer();
  for (const id of WEAPON_ORDER) if (WEAPONS[id].level === save.level) ui.toast(`${WEAPONS[id].name} is in the shop!`, 'fire', { cls: 'badge' });
  if (save.level === 2) bolt.say(isTouch ? 'You levelled up! Tap my face up there to pick a skill.' : 'You levelled up! Press M to pick a skill.', 6);
  saveFlag = true;
}
G.addCoins = (n, pos, raw) => {
  const gain = Math.max(1, Math.round(raw ? n : n * (1 + save.skills.int * 0.05)));
  save.coins += gain; save.stats.coins += gain;
  bus.emit('coin', gain);
  ui.coinPing();
  if (pos) fx.text(pos, '+' + gain, 'coin', 1.4, 0.9);
};
G.addPart = (type, n = 1) => {
  save.parts[type] += n;
  ui.toast('', type, { key: 'part:' + type, n, fmt: (k) => `+${k} ${PARTS[type].name}` });
};
G.collectCard = (id) => {
  if (!save.cards.includes(id)) save.cards.push(id);
  audio.sfx('card');
  bus.emit('card', id);
  const mod = Object.keys(MODULES).find((m) => MODULES[m].card === id);
  ui.cardModal(id, true, () => { if (mod && !G.has(mod)) bolt.say(`Take it to the Workshop and build the ${MODULES[mod].name}!`, 5); });
  saveFlag = true;
};

// ---------- getting hurt (nobody ever "dies") ----------
G.hurt = (dmg, from) => {
  if (G.invulnerable || G.state !== 'play') return false;
  const v = vehicles.current;
  return player.hurt(v ? dmg * v.armor : dmg, v ? null : from);
};
G.playerDown = () => {
  if (downT > 0) return;
  downT = 2.4;
  input.enabled = false; input.reset();
  ui.fade(true);
  audio.sfx('beam');
  bolt.say('Whoa, that was close! I will beam you home.', 3.5, true);
  G.combo = 0;
  G.after(0.7, () => {
    const v = vehicles.current;
    if (v) { vehicles.exit(); v.beamTo(null); }
    player.place(POI.spawn[0], POI.spawn[1], 0); player.pitch = 0; player.glide = false;
    player.hp = player.maxHp; player.shield = player.maxShield;
    ui.fade(false);
    ui.announce('BACK AT BASE', 'All fixed up. Try again!', 2.2);
  });
};
G.nudge = (kind) => {
  if (G.time < nudgeT) return;
  nudgeT = G.time + 7;
  if (kind === 'edge') ui.hint('The sea is too deep. Turn around!', 3);
  else bolt.say(G.has('nuke') ? 'Fire the Mega Nuke at the shield!' : 'The Goo Shield is too strong. We need a Mega Nuke!', 4.5);
};

// ═════════════════════════ events ═════════════════════════
function wireEvents() {
  bus.on('kill', (k) => {
    const def = MONSTERS[k.type];
    save.stats.kills++;
    heat = 1;
    if (k.source !== 'nest') {
      G.combo++; G.comboT = 4.5;
      if (G.combo > save.stats.bestCombo) save.stats.bestCombo = G.combo;
      bus.emit('combo', G.combo);
      if (G.combo % 5 === 0) { audio.sfx('combo', { pitch: 1 + Math.min(G.combo, 30) * 0.02 }); G.addCoins(G.combo, null, true); ui.toast(`x${G.combo} combo! +${G.combo} coins`, 'zap'); }
    }
    const xp = G.addXp(def.xp * (k.elite ? 2.5 : 1) * (1 + Math.min(G.combo, 20) * 0.04));
    fx.text(tmp.set(k.pos.x, k.pos.y + def.h + 1.5, k.pos.z), `+${xp} XP`, 'xp', 1.8, 1);
    if (G.has('nuke') && save.nuke < 100) {
      save.nuke = Math.min(100, save.nuke + NUKE.chargePerKill * (save.skills.int >= 10 ? 2 : 1));
      if (save.nuke >= 100) { audio.sfx('fanfare'); ui.announce('NUKE READY!', isTouch ? 'Tap the atom button' : 'Press Q to launch', 2.2); }
    }
  });
  bus.on('rescue', () => {
    save.stats.rescued++;
    baseBots.sync();
    if (save.stats.rescued === 1) bolt.say('You saved a robot! It flew home to Robo Base.', 5);
  });
  bus.on('seen', (type) => {
    if (save.seen.includes(type)) return;
    save.seen.push(type);
    const d = MONSTERS[type];
    bolt.say(`${d.name}! ${d.fact}`, 5.5);
  });
  bus.on('chest', () => { save.stats.chests++; });
  bus.on('ring', () => { save.stats.rings++; });
  bus.on('nest', (n) => {
    G.slowmo(0.3, 0.7);
    ui.announce('NEST FREED!', `${n.def.name} is clean again`, 2.8);
    G.addXp(100 + ZONES[n.def.zone].tier * 40, true);
    for (const t in VEHICLES) if (VEHICLES[t].need === save.nests.length) ui.announce(`${VEHICLES[t].name.toUpperCase()} UNLOCKED!`, 'Find it on its pad at Robo Base', 3.2);
    if (save.nests.length === NESTS.length) ui.announce('EVERY NEST IS FREE!', 'The whole island is green again', 3.2);
    if (!save.cards.includes(n.def.card)) bolt.say('A tech card popped out. Grab it!', 4.5);
    Save.write();
  });
  bus.on('nuke', (e) => {
    save.stats.nukeBest = Math.max(save.stats.nukeBest, e.kills);
    if (e.shield && world.shieldUp) {
      world.shieldUp = false; save.shieldDown = true; shieldFade = 1;
      ui.announce('SHIELD DOWN!', 'The Goo King is waiting inside', 3.2);
      audio.sfx('fanfare');
      Save.write();
    } else if (e.kills > 0) ui.announce(`${e.kills} POPPED!`, 'Mega Nuke', 2.2);
  });
  bus.on('bossIntro', (king) => {
    const tp = G.targetPos; let dx = tp.x - king.pos.x, dz = tp.z - king.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const b = king.pos, y = b.y;
    audio.sfx('roar');
    startCine([{
      dur: 3.1, caption: 'The Goo King wakes up!',
      from: V().set(b.x + dx * 32 + dz * 8, y + 3.5, b.z + dz * 32 - dx * 8), to: V().set(b.x + dx * 20 - dz * 5, y + 9, b.z + dz * 20 + dx * 5),
      lookFrom: V().set(b.x, y + 4.5, b.z), lookTo: V().set(b.x, y + 6.5, b.z),
    }]);
  });
  bus.on('boss', () => {
    save.kingDown = true; save.stats.kings++; gooFade = 1;
    G.slowmo(0.25, 1.2);
    ui.announce('YOU DID IT!', 'The Goo King is gone', 3.6);
    audio.sfx('fanfare');
    G.after(5.5, () => ui.victoryModal());
    Save.write();
  });
  bus.on('ride', (type) => {
    const first = !save.rides.includes(type);
    if (first) save.rides.push(type);
    const tips = isTouch
      ? { buggy: 'Push the stick up to drive. Hold FIRE to zap.', tank: 'Stick drives. Drag to aim the big cannon.', heli: 'Hold the UP arrow to rise. Stick flies, drag turns.', plane: 'It takes off by itself! Stick turns. Tap the bomb to drop one.' }
      : { buggy: 'W/S drive · A/D steer · Click to zap · E to get out', tank: 'WASD drive · Mouse aims the cannon · E to get out', heli: 'Space up · Shift down · WASD fly · Mouse turns', plane: 'Takes off by itself · A/D turn · W/S nose · Space drops a bomb' };
    ui.hint(tips[type], 7);
    if (first) bolt.say(VEHICLES[type].hint, 4.5);
  });
  bus.on('build', (id) => {
    const m = MODULES[id];
    ui.announce(`${m.name.toUpperCase()}!`, m.blurb, 2.8);
    bolt.cheer();
    if (id === 'shield') player.shield = player.maxShield;
    if (id === 'nuke') save.nuke = 100;
    bolt.say(`${m.name} is ready! ${m.blurb}`, 5);
    saveFlag = true;
  });
}

function wireButtons() {
  input.hold($('btnFire'), 'fire', true);
  input.hold($('btnJump'), 'jump', true);
  input.hold($('btnDown'), 'down', true);
  input.tap($('btnUse'), 'use');
  input.tap($('btnSwap'), 'swap');
  input.tap($('btnNuke'), 'nuke');
  input.tap($('btnCall'), 'call');
}

// ═════════════════════════ flow ═════════════════════════
G.start = () => {
  if (G.state !== 'title') return;
  audio.unlock(); G.applySettings(); audio.sfx('click');
  ui.hideTitle();
  G.state = 'play';
  const first = !save.started;
  save.started = true; Save.write();
  if (first && !params.has('nointro')) introCine(() => beginPlay(true));
  else beginPlay(first);
};

function beginPlay(first) {
  ui.showHud(true);
  player.place(POI.spawn[0], POI.spawn[1], 0); player.pitch = 0;
  input.reset(); input.enabled = true;
  graceT = 2;
  if (save.story === 0) enemies.spawnTutorial(player.pos.x, player.pos.z, player.yaw);
  ui.announce(first ? 'GO, RANGER!' : 'WELCOME BACK!', first ? 'Save Monster Island' : `${rankFor(save.level)} · Level ${save.level}`, 2.2);
  const daily = missions.checkDaily();
  if (daily && !first) ui.dailyModal(daily, () => missions.brief());
  else G.after(1.6, () => missions.brief());
  if (first) G.after(0.5, () => ui.hint(isTouch ? 'Drag to look around. Left thumb walks.' : 'WASD walk · Mouse look · Click to zap · E use · M menu', 9));
  saveFlag = true;
}

// ---------- cinematics ----------
function startCine(shots, onDone) {
  G.cine = { shots, i: 0, t: 0, fresh: true, onDone };
  ui.cine(true);
  input.enabled = false; input.reset();
}
function endCine() {
  const c = G.cine;
  if (!c) return;
  G.cine = null;
  ui.cine(false); ui.fade(false);
  if (vehicles.current) vehicles.current.camInit = false;
  graceT = 1.5;
  input.reset(); input.enabled = !paused.size && downT <= 0;
  if (c.onDone) c.onDone();
}
G.skipCine = endCine;
function cineCamera(raw) {
  const c = G.cine, s = c.shots[c.i];
  if (c.fresh) { c.fresh = false; ui.caption(s.caption || null); ui.fade(false); }
  c.t += raw;
  const lin = clamp(c.t / s.dur, 0, 1), k = lerp(lin, easeInOut(lin), 0.4);
  camera.position.lerpVectors(s.from, s.to, k);
  if (s.look) s.look(lin, look); else look.lerpVectors(s.lookFrom, s.lookTo, k);
  camera.up.set(0, 1, 0); camera.lookAt(look);
  if (s.cut && c.t > s.dur - 0.4) ui.fade(true);
  if (c.t >= s.dur) { c.i++; c.t = 0; c.fresh = true; if (c.i >= c.shots.length) endCine(); }
}
const above = (x, y, z) => V().set(x, Math.max(y, Math.max(heightAt(x, z), 0) + 7), z);

function introCine(done) {
  const m1 = NESTS[0].pos, nh = heightAt(m1[0], m1[1]);
  const eye = player.eye;
  startCine([
    { dur: 4.4, cut: true, caption: 'Monster Island was a happy home for robots…', from: above(300, 150, -250), to: above(215, 118, -165), lookFrom: V().set(0, 30, -40), lookTo: V().set(0, 12, 30) },
    { dur: 4.4, cut: true, caption: '…until the Goo King splashed purple goo everywhere!', from: above(-150, 78, 150), to: above(-112, 60, 190), lookFrom: V().set(POI.crater[0], 34, POI.crater[1]), lookTo: V().set(POI.crater[0], 22, POI.crater[1]) },
    { dur: 3.8, cut: true, caption: 'His goo nests keep making monsters.', from: above(m1[0] + 42, nh + 22, m1[1] + 30), to: above(m1[0] + 26, nh + 13, m1[1] + 16), lookFrom: V().set(m1[0], nh + 5, m1[1]), lookTo: V().set(m1[0], nh + 6.5, m1[1]) },
    { dur: 4.2, caption: 'Ranger! You and Bolt can save the island.', from: above(34, 44, 132), to: V().copy(eye), lookFrom: V().set(POI.base[0], 14, POI.base[1]), lookTo: V().set(eye.x, eye.y, eye.z - 30) },
  ], done);
}

// ---------- the Mega Nuke ----------
function fireNuke() {
  if (!G.has('nuke')) return;
  if (save.nuke < 100 || combat.nuke) { audio.sfx('deny'); ui.hint(`Nuke is charging: ${Math.round(save.nuke)}%. Pop monsters to fill it!`, 2.8); return; }
  camera.getWorldDirection(dir);
  const tp = G.targetPos, cx = POI.crater[0], cz = POI.crater[1], target = tmp2;
  const toC = Math.hypot(cx - tp.x, cz - tp.z) || 1;
  if (world.shieldUp && toC < 340 && ((cx - tp.x) * dir.x + (cz - tp.z) * dir.z) / toC > 0.5) {
    const k = Math.min(1, 58 / toC);                       // just inside the dome, on the hero's side
    target.set(cx + (tp.x - cx) * k, 0, cz + (tp.z - cz) * k);
  } else {
    const t = enemies.pickTarget(camera.position, dir, 0.3, 260);
    if (t) target.copy(t.point);
    else { let d = world.rayGround(camera.position, dir, 260); if (d < 0) d = 80; target.copy(camera.position).addScaledVector(dir, clamp(d, 30, 260)); }
  }
  target.y = Math.max(heightAt(target.x, target.z), 0);
  if (!combat.launchNuke(target)) return;
  save.nuke = 0;
  const T = target.clone();
  let dx = tp.x - T.x, dz = tp.z - T.z; const d = Math.hypot(dx, dz);
  if (d < 1) { dx = -dir.x; dz = -dir.z; } else { dx /= d; dz /= d; }
  startCine([{
    dur: 5.6, caption: 'Mega Nuke launched!',
    from: above(T.x + dx * 165 + dz * 30, T.y + 30, T.z + dz * 165 - dx * 30), to: above(T.x + dx * 138 + dz * 12, T.y + 40, T.z + dz * 138 - dx * 12),
    lookFrom: V().set(T.x, T.y + 75, T.z), lookTo: V().set(T.x, T.y + 26, T.z),
  }]);
}

function useAction() {
  const c = G.context;
  if (!c) return;
  if (c.act === 'exit') vehicles.exit();
  else if (c.act === 'ride') vehicles.enter(c.v);
  else if (c.act === 'locked') {
    const left = c.v.def.need - save.nests.length;
    audio.sfx('deny');
    bolt.say(`Free ${left} more goo nest${left > 1 ? 's' : ''} to unlock the ${c.v.def.name}!`, 4, true);
  } else if (c.act === 'build') ui.openHub('robot', true);
}

function actions() {
  if (input.take('menu')) { ui.openHub(); return; }
  if (input.take('use')) useAction();
  const onFoot = !vehicles.current;
  if (input.take('swap') && onFoot) player.cycleWeapon();
  if (input.take('nuke')) fireNuke();
  if (input.take('call') && G.has('beamer')) { if (vehicles.call()) bolt.say('Beaming your ride over!', 2.5); else audio.sfx('deny'); }
  for (let i = 0; i < 4; i++) if (input.take('w' + (i + 1)) && onFoot) player.setWeapon(WEAPON_ORDER[i]);
}

function updateTarget() {
  const v = vehicles.current, p = player;
  if (v) {
    p.pos.copy(v.pos);
    G.targetPos.set(v.pos.x, v.pos.y + 1.2, v.pos.z); G.targetRadius = v.radius;
    G.targetGrounded = !(v.flying || v.air); G.airborne = !!v.flying;
  } else {
    G.targetPos.set(p.pos.x, p.pos.y + 0.9, p.pos.z); G.targetRadius = PLAYER.radius;
    G.targetGrounded = p.onGround; G.airborne = p.pos.y - Math.max(heightAt(p.pos.x, p.pos.z), 0) > 7;
  }
  G.safeAtBase = dist2(G.targetPos.x, G.targetPos.z, POI.base[0], POI.base[1]) < 82;
  G.nearWorkshop = !v && dist2(p.pos.x, p.pos.z, POI.workshop[0], POI.workshop[1]) < 15.5;

  // what would the USE button do right now?
  let c = null;
  if (v) c = { act: 'exit', label: 'EXIT', icon: 'exit' };
  else {
    const near = vehicles.near(p.pos);
    if (near) c = vehicles.unlocked(near.type) ? { act: 'ride', label: 'RIDE', icon: 'wheel', v: near } : { act: 'locked', label: 'LOCKED', icon: 'lock', v: near };
    else if (G.nearWorkshop) c = { act: 'build', label: 'BUILD', icon: 'wrench' };
  }
  G.context = c;
  const key = c ? c.act : '';
  if (key !== lastCtx) {
    lastCtx = key;
    if (key === 'ride') ui.hint(isTouch ? 'Tap RIDE to hop in' : 'Press E to hop in', 3);
    else if (key === 'build') ui.hint(isTouch ? 'Tap BUILD to open the Workshop' : 'Press E to open the Workshop', 3.5);
  }
}

function misc(dt, raw) {
  if (G.combo > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  if (downT > 0) { downT -= raw; if (downT <= 0) { input.reset(); input.enabled = !paused.size && !G.cine; graceT = 2.5; } }
  if (graceT > 0) graceT -= raw;

  // the goo shield melts after the nuke
  if (shieldFade > 0) {
    shieldFade = Math.max(0, shieldFade - dt / 2.6);
    world.shieldMat.uniforms.uFade.value = shieldFade; world.shieldMat.uniforms.uHit.value = 1;
    if (Math.random() < dt * 30) { const a = rand(6.283), el = rand(0.1, 1.3); fx.burst(tmp.set(POI.crater[0] + Math.cos(a) * Math.cos(el) * 96, Math.sin(el) * 96, POI.crater[1] + Math.sin(a) * Math.cos(el) * 96), 0xd87aff, 6, 9, { size: 1.4, life: 0.8 }); }
    if (shieldFade === 0) world.setShield(false);
  }
  // …and the crater heals when the king is gone
  if (gooFade > 0) {
    gooFade = Math.max(0, gooFade - dt / 5);
    world.craterGoo = gooFade;
    if (gooTick++ % 3 === 0 || gooFade === 0) world.recolor(POI.crater[0], POI.crater[1], 118);
    if (gooFade === 0) world.redrawMap();
  }

  // music heats up when monsters are after you
  let hot = 0;
  for (const e of enemies.list) if (e.alive && e.state === 'chase' && e.pos.distanceTo(G.targetPos) < 45) hot++;
  if (enemies.king && enemies.king.state !== 'sleep') hot += 4;
  heat = Math.max(0, heat - dt * 0.2);
  audio.intensity = damp(audio.intensity, clamp(hot / 4, 0, 1) * 0.8 + heat * 0.2, 1.5, dt);

  saveT -= raw;
  if (saveT <= 0 || (saveFlag && saveT < 6)) { saveT = 8; saveFlag = false; Save.write(); }
}

const vmPass = { scene: null, camera: null };
function render() {
  let vm = null;
  if (!vehicles.current && !G.cine && G.state === 'play' && !player.hideVm) {
    player.vmSun.color.copy(world.sun.color); player.vmSun.intensity = world.sun.intensity * 0.8;
    player.vmHemi.color.copy(world.hemi.color); player.vmHemi.intensity = world.hemi.intensity * 1.15 + 0.35;
    player.vmScene.environment = scene.environment;
    vmPass.scene = player.vmScene; vmPass.camera = player.vmCam; vm = vmPass;
  }
  renderer.info.reset();
  post.p.fogCol.copy(world.sky.fogCol);
  post.render(scene, camera, vm);
  G.draws = renderer.info.render.calls; G.tris = renderer.info.render.triangles;
}

// ═════════════════════════ frame ═════════════════════════
function titleFrame(raw) {
  G.time += raw; titleA += raw * 0.06;
  const bx = POI.base[0], bz = POI.base[1];
  const x = bx + Math.cos(titleA) * 84, z = bz + Math.sin(titleA) * 84;
  camera.position.set(x, Math.max(heightAt(x, z), 0) + 22, z);
  camera.up.set(0, 1, 0); camera.lookAt(bx, heightAt(bx, bz) + 9, bz);
  camera.updateMatrixWorld();
  bolt.mesh.position.y = bolt.pos.y + Math.sin(G.time * 2) * 0.15; bolt.mesh.rotation.y += raw * 0.8;
  fx.update(raw, raw);
  world.update(raw, camera, tmp.set(bx, 8, bz));
  renderer.info.reset();
  post.p.fogCol.copy(world.sky.fogCol);
  post.render(scene, camera, null);
  input.endFrame();
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = clamp((now - last) / 1000, 0.001, 0.05);
  last = now;
  if (G.state === 'title') { titleFrame(raw); return; }
  if (paused.size) { input.endFrame(); return; }
  perf(raw);
  input.poll();
  if (slowT > 0) { slowT -= raw; if (slowT <= 0) timeScale = 1; }
  const dt = raw * timeScale;
  G.time += dt;
  for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; t.t -= dt; if (t.t <= 0) { timers.splice(i, 1); t.fn(); } }

  const frozen = !!G.cine || downT > 0;
  const inp = frozen ? NULL_INPUT : input;
  if (!frozen) actions();
  if (paused.size) { input.endFrame(); return; }          // an action opened a menu

  const riding = vehicles.current;
  if (riding || G.cine) player.tick(dt); else player.update(dt, inp);
  vehicles.update(dt, inp);
  updateTarget();
  combat.update(dt);
  enemies.update(dt);
  pickups.update(dt);
  bolt.update(dt);
  baseBots.update(dt);
  missions.update(dt);
  misc(dt, raw);

  // camera
  const veh = vehicles.current;
  const a = fx.shakeAmt * 2.4;
  shake.x = rand(-a, a); shake.y = rand(-a, a); shake.z = rand(-a, a);
  if (G.cine) cineCamera(raw);
  else if (veh) veh.applyCamera(camera, dt, shake);
  else player.applyCamera(camera, shake);
  const boost = veh && !G.cine ? clamp(Math.abs(veh.speed) / veh.def.speed, 0, 1) * (veh.type === 'plane' || veh.type === 'buggy' ? 9 : 3) : 0;
  const wantFov = baseFov + boost;
  if (Math.abs(wantFov - fovNow) > 0.05) { fovNow = damp(fovNow, wantFov, 4, dt); camera.fov = fovNow; camera.updateProjectionMatrix(); }
  if (G.debugCam) { camera.position.fromArray(G.debugCam.p); camera.up.set(0, 1, 0); camera.lookAt(G.debugCam.l[0], G.debugCam.l[1], G.debugCam.l[2]); }
  camera.updateMatrixWorld();
  camera.getWorldDirection(dir);
  G.camYaw = Math.atan2(-dir.x, -dir.z);

  fx.update(dt, raw);
  world.update(dt, camera, G.targetPos);
  ui.update(dt, raw);
  render();
  input.endFrame();
}

// build after the first paint so "Building the island…" is visible
setTimeout(() => {
  boot().catch((err) => {
    console.error(err);
    const l = $('loading');
    l.classList.remove('hidden');
    l.textContent = renderer ? 'Oops, the islands did not load. Please refresh the page.' : 'This device cannot show 3D graphics.';
  });
}, 40);
