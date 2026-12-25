// ─────────────────────────────────────────────────────────────
// Robo Rangers: Monster Island — boot, game loop, cameras,
// cinematics and the glue between every system
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { DIFF, POI, PLAYER, MONSTERS, NUKE, VEHICLES, MODULES, NESTS, PARTS, ZONES, ISLES, BOSSES, ELEMENTS, xpNeed, rankFor } from './config.js';
import { Save } from './save.js';
import { Bus, clamp, damp, lerp, rand, dist2, easeInOut } from './util.js';
import { World, heightAt, groundAt, zoneAt, isleAt, waterLevel } from './world.js';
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
import { Hazards } from './hazards.js';
import { Weather } from './weather.js';
import { Loot } from './loot.js';
import { Avatar } from './avatar.js';
import { Squad } from './squad.js';
import { Net } from './net.js';
import { Story } from './story.js';
import { Meta } from './meta.js';
import { ASSETS, loadAssets } from './assets.js';
import { Sunwake } from './sunwake.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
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
  downed: false, windK: 0, mode: null, rush: false, squadMenu: false, isle: 'home',
  has: (id) => save.modules.includes(id),
  get vehicle() { return G.vehicles ? G.vehicles.current : null; },
  get calm() { return G.state !== 'play' || !!G.cine; },
  get invulnerable() { return !!G.cine || downT > 0 || graceT > 0 || G.downed; },
};
window.__game = G;

let renderer, scene, camera, world, post, fx, audio, input, ui, player, combat, enemies, pickups, vehicles, bolt, baseBots, missions;
let hazards, weather, loot, avatar, squad, net, story, meta;
let Q = TIERS.high, basePR = 1, prScale = 1, baseFov = 66, fovNow = 66;
let last = performance.now(), ema = 1 / 60, perfT = 0, perfHold = 0;
let timeScale = 1, slowT = 0, downT = 0, graceT = 0, nudgeT = 0, saveT = 6, saveFlag = false;
let shieldFade = 0, gooFade = 0, gooTick = 0, heat = 0, titleA = 2.2, lastCtx = '';
let stopT = 0, stopCool = 0, windDur = 9, windLast = -99, isleT = 0, bossOn = null, travelling = false;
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
  GFX.onProgress = (k) => { if (bar) bar.style.width = Math.round(k * 55) + '%'; };
  await loadTextures();
  if (msg) msg.textContent = 'Unpacking the Sunwake kit…';
  await loadAssets('./assets/sunwake/', (k) => { if (bar) bar.style.width = Math.round(55 + k * 20) + '%'; });
  G.assets = ASSETS;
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
  hazards = G.hazards = new Hazards(G);
  weather = G.weather = new Weather(G);
  loot = G.loot = new Loot(G);
  player = G.player = new Player(G);
  G.targetPos.copy(player.pos);
  combat = G.combat = new Combat(G);
  enemies = G.enemies = new Enemies(G);
  pickups = G.pickups = new Pickups(G);
  vehicles = G.vehicles = new Vehicles(G);
  bolt = G.bolt = new Bolt(G); bolt.mesh.position.copy(bolt.pos);
  baseBots = G.baseBots = new BaseBots(G);
  avatar = G.avatar = new Avatar(G);
  net = G.net = new Net(G);
  squad = G.squad = new Squad(G);
  story = G.story = new Story(G);
  meta = G.meta = new Meta(G);
  G.sun = new Sunwake(G);
  missions = G.missions = new Missions(G);
  ui.squadPlates();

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
    if (ui.modalOpen || ui.dlg) return;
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
/** freeze the action for a blink so a big hit lands */
G.hitStop = (sec) => { if (stopCool > 0) return; stopT = Math.max(stopT, sec); stopCool = 0.14; };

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
G.reload = () => { try { location.reload(); } catch { /* ignore */ } };
G.newGame = () => { Save.reset(); G.reload(); };
G.switchSlot = (i) => { Save.use(i); G.reload(); };

// ---------- progression ----------
G.addXp = (n, raw) => {
  const gain = Math.max(1, Math.round(raw ? n : n * (1 + save.skills.int * 0.06) * (save.lit.includes(G.isle) ? 1.1 : 1)));      // a lit island pays 10% more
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
  bolt.cheer(); avatar.cheer = 2;
  if (save.level % 5 === 0) { save.crates++; ui.toast('Level gift: +1 weapon capsule', 'capsule', { cls: 'badge' }); }
  if (save.level === 2) bolt.say(isTouch ? 'You levelled up! Tap my face up there to pick a skill.' : 'You levelled up! Press M to pick a skill.', 6);
  meta.submit();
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
  ui.toast('', type === 'scrap' ? 'cog' : type, { key: 'part:' + type, n, fmt: (k) => `+${k} ${PARTS[type].name}` });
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
G.hurt = (dmg, from, el, quiet) => {
  if (G.invulnerable || G.state !== 'play') return false;
  const v = vehicles.current;
  return player.hurt(v ? dmg * v.armor : dmg, v ? null : from, el, quiet);
};
/** feedback for every shot of yours that lands */
G.onHit = (e, dmg, o, killed) => {
  if (o.quiet) return;
  ui.hit(killed ? 'kill' : o.weak ? 'weak' : o.crit ? 'crit' : '');
  if (killed) { audio.sfx('kill'); G.hitStop(e.boss ? 0.16 : e.elite ? 0.08 : 0.04); G.haptic(e.boss ? [30, 40, 60] : 16); }
  else if (o.crit) { audio.sfx('crit'); G.hitStop(0.03); G.haptic(9); }
  else if (o.weak) G.haptic(6);
};

/** where a fallen hero wakes up: the nearest switched-on beacon on this island, else Robo Base */
function safeSpot() {
  const tp = G.targetPos, here = isleAt(tp.x, tp.z) || G.isle;
  if (here === 'moon') return { x: POI.moonLanding[0], z: POI.moonLanding[1] - 14, yaw: 0, name: 'the lander' };
  const b = world.beacons.find((k) => k.id === here && save.beacons.includes(k.id));
  if (b && here !== 'home') return { x: b.x + 3, z: b.z + 3, yaw: 0, name: b.name };
  return { x: POI.spawn[0], z: POI.spawn[1], yaw: 0, name: 'Robo Base' };
}
function beamOut(text) {
  if (downT > 0) return;
  G.downed = false; downT = 2.4;
  input.enabled = false; input.reset();
  ui.fade(true);
  audio.sfx('beam');
  G.combo = 0;
  const spot = safeSpot();
  bolt.say(text || 'Whoa, that was close! I will beam you somewhere safe.', 3.5, true);
  G.after(0.7, () => {
    const v = vehicles.current;
    if (v) { vehicles.exit(); if (v.type !== 'boat') v.beamTo(null); }
    player.place(spot.x, spot.z, spot.yaw); player.pitch = 0; player.glide = false;
    player.hp = player.maxHp; player.shield = player.maxShield; player.cleanse();
    squad.regroup();
    ui.fade(false);
    ui.announce(spot.name === 'Robo Base' ? 'BACK AT BASE' : 'BEAMED TO SAFETY', 'All fixed up. Try again!', 2.2);
  });
}
G.playerDown = () => {
  if (downT > 0 || G.downed) return;
  save.stats.downs = (save.stats.downs || 0) + 1;
  // Second Wind: a few seconds to pop a monster (or be helped up) and carry on
  let near = false;
  for (const e of enemies.list) if (e.alive && !e.immune && e.pos.distanceTo(G.targetPos) < 70) { near = true; break; }
  const helper = squad.active.some((m) => !m.down && (m.id === 'patch' || m.bond >= 4));
  if (vehicles.current || (!near && !helper)) { if (!meta.onDown()) beamOut(); return; }
  G.downed = true; G.windK = 1;
  windDur = (save.diff === 'easy' ? 11 : save.diff === 'hard' ? 7 : 9) * (G.time - windLast < 25 ? 0.6 : 1);
  player.hp = 1; player.cleanse();
  audio.sfx('alert'); G.slowmo(0.45, 0.7); fx.shake(0.5); G.haptic([40, 30, 40]);
  G.combo = 0;
  const m = squad.active.find((x) => !x.down); if (m) m.say('help', true);
};
/** get back up. amount 1 = right now (a pop); smaller amounts add up while a friend helps */
G.secondWind = (amount = 1, helper) => {
  if (!G.downed) return;
  G.windK += amount * 0.5;
  if (amount < 1 && G.windK < 1.25) return;
  G.downed = false; windLast = G.time; graceT = 1.6;
  player.hp = Math.max(player.hp, player.maxHp * (helper ? 0.5 : 0.4)); player.shield = Math.max(player.shield, player.maxShield * 0.5);
  audio.sfx('fanfare'); G.slowmo(0.5, 0.5);
  fx.ring(tmp.copy(player.pos).setY(player.pos.y + 0.2), 0x7dffb0, 0.5, 7, 0.6);
  ui.announce('SECOND WIND!', helper ? `${helper.def.call} picked you up` : 'Back in the fight', 1.8);
  save.stats.winds = (save.stats.winds || 0) + 1;
  if (helper) squad.addBond(helper.id, 12);
};
G.nudge = (kind) => {
  if (G.time < nudgeT) return;
  nudgeT = G.time + 7;
  if (kind === 'edge') ui.hint(G.isle === 'moon' ? 'The crater wall is too steep. Turn around!' : 'The open ocean is too rough out here. Turn around!', 3);
  else if (kind === 'lava') bolt.say(G.has('thermal') ? 'Hot hot hot! The Heat Shield will not last long.' : 'Lava! Jump out! A Heat Shield module would help.', 4);
  else if (!save.kingDown) bolt.say(save.cores.length >= 4 ? (G.has('nuke') ? 'All four cores are in. Fire the Mega Nuke at the shield!' : 'We need the Mega Nuke to open that shield.') : `The Goo Shield is too strong. We need the four Element Cores! (${save.cores.length}/4)`, 4.5);
};

// ---------- travel ----------
G.canTravel = () => (G.cine ? 'Not right now' : G.downed ? 'Get back up first' : meta.mode ? 'Finish your challenge first' : bossOn ? 'Not during a boss fight' : '');
/** fade out, move the hero (and squad), fade in */
G.travel = (x, z, yaw = 0, done) => {
  if (travelling) return;
  travelling = true;
  ui.fade(true); audio.sfx('beam');
  input.enabled = false; input.reset();
  G.after(0.5, () => {
    const v = vehicles.current; if (v) vehicles.exit();
    player.place(x, z, yaw); player.pitch = 0; player.glide = false;
    G.targetPos.set(player.pos.x, player.pos.y + 0.9, player.pos.z);
    squad.regroup();
    isleT = 0; graceT = 2;
    fx.ring(tmp.copy(player.pos).setY(player.pos.y + 0.3), 0x6fe8ff, 0.5, 6, 0.6);
    ui.fade(false);
    travelling = false;
    input.enabled = !paused.size && !G.cine;
    if (done) done();
  });
};
G.fastTravel = (id) => {
  if (G.canTravel()) { audio.sfx('deny'); return; }
  if (id === 'moon') { G.travel(POI.moonLanding[0], POI.moonLanding[1] - 14, 0); return; }
  const b = world.beacons.find((k) => k.id === id);
  if (b) G.travel(b.x + 3, b.z + 3, 0, () => ui.announce(ISLES[id].name.toUpperCase(), 'Beamed in', 1.8));
};
function rocketTrip(toMoon) {
  if (G.canTravel()) { audio.sfx('deny'); return; }
  const r = toMoon ? world.rocket : world.lander, p = r.position, y0 = p.y;
  audio.sfx('launch');
  const cam = V().set(p.x + 26, y0 + 6, p.z + 30);
  startCine([{
    dur: 4.2, cut: true, caption: toMoon ? 'Three… two… one… lift-off!' : 'Next stop: home.',
    from: cam, to: V().set(cam.x + 6, cam.y + 3, cam.z + 6),
    look: (k, out) => { const lift = k * k * 150; r.position.y = y0 + lift; out.set(p.x, y0 + 8 + lift * 0.8, p.z); if (Math.random() < 0.7) fx.burst(tmp.set(p.x + rand(-1, 1), y0 + lift + 1, p.z + rand(-1, 1)), toMoon ? 0xffb04a : 0x9fe8ff, 3, 7, { size: 1.6, life: 0.7, up: -6 }); fx.shake(0.12); },
  }], () => {
    r.position.y = y0;
    const to = toMoon ? [POI.moonLanding[0], POI.moonLanding[1] - 14] : [POI.rocket[0] + 9, POI.rocket[1] + 9];
    player.place(to[0], to[1], 0); player.pitch = 0;
    G.targetPos.set(player.pos.x, player.pos.y + 0.9, player.pos.z);
    squad.regroup(); isleT = 0;
    if (toMoon) ui.announce('THE MOON', 'Real lunar gravity, 1.62 m/s²: you jump six times higher', 3.5);
    else ui.announce('HOME AGAIN', 'Monster Island', 2.2);
  });
}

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
      if (G.combo % 5 === 0) { audio.sfx('combo', { pitch: 1 + Math.min(G.combo, 30) * 0.02 }); G.addCoins(G.combo, null, true); ui.toast(`x${G.combo} combo! +${G.combo} coins`, 'zap', { key: 'combo', fmt: () => `x${G.combo} combo! +${G.combo} coins` }); }
    }
    const xp = G.addXp(def.xp * (k.elite ? 2.5 : 1) * (1 + Math.min(G.combo, 20) * 0.04));
    fx.text(tmp.set(k.pos.x, k.pos.y + def.h + 1.5, k.pos.z), `+${xp} XP`, 'xp', 1.8, 1);
    if (G.has('nuke') && save.nuke < 100) {
      save.nuke = Math.min(100, save.nuke + NUKE.chargePerKill * (save.skills.int >= 10 ? 2 : 1));
      if (save.nuke >= 100) { audio.sfx('fanfare'); ui.announce('NUKE READY!', isTouch ? 'Tap the atom button' : 'Press Q to launch', 2.2); }
    }
    if (k.by === 'player' || k.source === 'player') {
      if (G.downed) G.secondWind(1);
      const perks = k.item && k.item.perks ? k.item.perks : null;
      if (perks) {
        if (perks.includes('frenzy')) player.frenzy = 3;
        if (perks.includes('guard')) player.shield = Math.min(Math.max(40, player.maxShield), player.shield + 8);
        if (perks.includes('blast') && k.source !== 'nest') combat.shock(tmp2.set(k.pos.x, k.pos.y + def.h * 0.5, k.pos.z), 5.5, 14 + save.level * 3, 'player', k.item.el !== 'goo' ? k.item.el : null);
      }
    }
    if (k.el && k.el !== 'goo') save.stats.elKills = (save.stats.elKills || 0) + 1;
  });
  bus.on('weak', () => { save.stats.weak = (save.stats.weak || 0) + 1; });
  bus.on('rescue', () => {
    save.stats.rescued++;
    baseBots.sync();
    if (save.stats.rescued === 1) bolt.say('You saved a robot! It flew home to Robo Base.', 5);
  });
  bus.on('seen', (type) => {
    if (save.seen.includes(type)) return;
    save.seen.push(type);
    const d = MONSTERS[type];
    if (d.bossId) return;
    const el = d.el && d.el !== 'goo' ? ` It is a ${ELEMENTS[d.el].name} monster: use ${ELEMENTS[d.weak] ? ELEMENTS[d.weak].name : 'its weak element'}!` : '';
    bolt.say(`${d.name}! ${d.fact}${save.story >= 12 ? el : ''}`, 6);
  });
  bus.on('chest', () => { save.stats.chests++; });
  bus.on('ring', () => { save.stats.rings++; });
  bus.on('crate', () => { saveFlag = true; });
  bus.on('dodge', () => { save.stats.dodges = (save.stats.dodges || 0) + 1; fx.text(tmp.copy(player.pos).setY(player.pos.y + 2.2), 'DODGE!', 'good', 1.2, 0.7); });
  bus.on('revive', () => { ui.toast('Squadmate back up!', 'squad', { key: 'rev' }); });
  bus.on('mateDown', (m) => { if (m && m.def) ui.hint(`${m.def.call} is down! Stand next to them to help.`, 4); });
  bus.on('bond', (o) => {
    if (o && o.id && story.canTalk(o.id)) ui.toast(`${squad.mates[o.id].def.call} wants to talk (Squad menu)`, 'chat', { cls: 'badge' });
    avatar.cheer = 1.5; ui.dot();
  });
  bus.on('nest', (n) => {
    G.slowmo(0.3, 0.7);
    ui.announce('NEST FREED!', `${n.def.name} is clean again`, 2.8);
    G.addXp(100 + ZONES[n.def.zone].tier * 40, true);
    for (const t in VEHICLES) if (VEHICLES[t].need === save.nests.length) ui.announce(`${VEHICLES[t].name.toUpperCase()} UNLOCKED!`, t === 'boat' ? 'It waits at the dock. Sail to new islands!' : 'Find it on its pad at Robo Base', 3.2);
    if (save.nests.length === NESTS.length) ui.announce('EVERY NEST IS FREE!', 'All the islands are green again', 3.2);
    if (!save.cards.includes(n.def.card)) bolt.say('A tech card popped out. Grab it!', 4.5);
    Save.write(); meta.touch();
  });
  bus.on('nuke', (e) => {
    save.stats.nukeBest = Math.max(save.stats.nukeBest, e.kills);
    if (e.shield && world.shieldUp) {
      if (save.cores.length < 4) {
        world.shieldMat.uniforms.uHit.value = 1;
        ui.announce('THE SHIELD HELD!', `The nuke needs all four Element Cores (${save.cores.length}/4)`, 3.4);
        bolt.say('It just soaked it up! Each island boss guards a core. We need all four.', 6, true);
        save.nuke = Math.max(save.nuke, 50);
        return;
      }
      world.shieldUp = false; save.shieldDown = true; shieldFade = 1;
      ui.announce('SHIELD DOWN!', 'The Goo King is waiting inside', 3.2);
      audio.sfx('fanfare');
      Save.write();
    } else if (e.kills > 0) ui.announce(`${e.kills} POPPED!`, 'Mega Nuke', 2.2);
  });
  bus.on('bossIntro', (king) => {
    const tp = G.targetPos; let dx = tp.x - king.pos.x, dz = tp.z - king.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const b = king.pos, y = b.y;
    audio.sfx('roar'); bossOn = 'king';
    startCine([{
      dur: 3.1, caption: 'The Goo King wakes up!',
      from: V().set(b.x + dx * 32 + dz * 8, y + 3.5, b.z + dz * 32 - dx * 8), to: V().set(b.x + dx * 20 - dz * 5, y + 9, b.z + dz * 20 + dx * 5),
      lookFrom: V().set(b.x, y + 4.5, b.z), lookTo: V().set(b.x, y + 6.5, b.z),
    }]);
  });
  bus.on('boss', () => {
    save.kingDown = true; save.stats.kings++; gooFade = 1; bossOn = null;
    G.slowmo(0.25, 1.2);
    ui.announce('THE GOO KING IS GONE!', 'But where did the goo come from?', 3.8);
    audio.sfx('fanfare');
    if (!save.look.owned.suits.includes('gold')) { save.look.owned.suits.push('gold'); ui.toast('New suit: Champion', 'user', { cls: 'badge' }); }
    Save.write(); meta.submit(true);
  });
  // island bosses
  bus.on('bossIntro2', ({ e, def }) => {
    const tp = G.targetPos; let dx = tp.x - e.pos.x, dz = tp.z - e.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const b = e.pos, y = b.y, R = def.r * 6 + 14, hgt = def.h;
    bossOn = def.id;
    audio.sfx('roar', { pitch: def.id === 'moon' ? 0.6 : 0.85 }); fx.shake(0.5);
    startCine([
      { dur: 1.7, caption: def.intro, from: V().set(b.x + dx * R * 1.5 + dz * 10, y + 2.5, b.z + dz * R * 1.5 - dx * 10), to: V().set(b.x + dx * R * 1.1 + dz * 4, y + 3, b.z + dz * R * 1.1 - dx * 4), lookFrom: V().set(b.x, y + hgt * 0.4, b.z), lookTo: V().set(b.x, y + hgt * 0.7, b.z) },
      { dur: 1.9, caption: `${def.name} · ${def.title}`, from: V().set(b.x + dx * R * 0.7 - dz * R * 0.5, y + hgt * 0.5, b.z + dz * R * 0.7 + dx * R * 0.5), to: V().set(b.x + dx * R * 0.6 + dz * R * 0.4, y + hgt * 1.1, b.z + dz * R * 0.6 - dx * R * 0.4), lookFrom: V().set(b.x, y + hgt * 0.75, b.z), lookTo: V().set(b.x, y + hgt * 0.8, b.z) },
    ], () => {
      ui.announce(def.name.toUpperCase(), def.title, 2.4);
      const tip = `${def.name} is weak to ${ELEMENTS[def.weak].name}. Hit the glowing spot to fill the BREAK bar!`;
      if (!save.seen.includes('boss:' + def.id)) { save.seen.push('boss:' + def.id); bolt.say(tip, 6.5, true); }
    });
  });
  bus.on('bossReset', () => { bossOn = null; ui.hint('The boss went back to sleep and healed.', 3); });
  bus.on('stagger', () => { ui.announce('BROKEN!', 'Hit it with everything!', 1.6); G.haptic([20, 20, 50]); });
  bus.on('bossdown', ({ id, def }) => {
    bossOn = null;
    G.slowmo(0.22, 1.4); G.hitStop(0.2);
    if (G.rush) { ui.announce(`${def.name.toUpperCase()} DOWN!`, 'Boss Rush', 2); return; }
    save.stats.bossKills = (save.stats.bossKills || 0) + 1;
    if (!save.bosses.includes(id)) save.bosses.push(id);
    if (id === 'moon') {
      save.novaSaved = true;
      ui.announce('NOVA IS FREE!', 'The last of the goo is gone', 4);
      G.after(2.5, () => story.play('ending', () => ui.victoryModal()));
    } else {
      if (!save.cores.includes(def.core)) save.cores.push(def.core);
      ui.announce(`${def.name.toUpperCase()} DEFEATED!`, `${ELEMENTS[def.el].name} Core ${save.cores.length}/4 · +10 max health, +6% damage`, 4);
      player.hp = player.maxHp;
      world.recolor(); world.redrawMap();
      if (save.cores.length >= 4) G.after(5, () => bolt.say('That is all four cores! The Mega Nuke can crack the Goo Shield now.', 6, true));
    }
    audio.sfx('fanfare'); avatar.cheer = 3;
    Save.write(); meta.submit(true); meta.touch();
  });
  bus.on('weather', (state) => { if (state === 'tornado') bolt.say('Tornado! Run sideways, not away from it!', 4.5, true); });
  bus.on('ride', (type) => {
    const first = !save.rides.includes(type);
    if (first) save.rides.push(type);
    const tips = isTouch
      ? { buggy: 'Push the stick up to drive. Hold FIRE to zap.', tank: 'Stick drives. Drag to aim the big cannon.', heli: 'Hold the UP arrow to rise. Stick flies, drag turns.', plane: 'It takes off by itself! Stick turns. Tap the bomb to drop one.', boat: 'Push the stick up to sail. Head for the yellow marker.' }
      : { buggy: 'W/S drive · A/D steer · Click to zap · E to get out', tank: 'WASD drive · Mouse aims the cannon · E to get out', heli: 'Space up · Ctrl down · WASD fly · Mouse turns', plane: 'Takes off by itself · A/D turn · W/S nose · Space drops a bomb', boat: 'W/S throttle · A/D steer · Click to fire · E to get out at a dock' };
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
    saveFlag = true; meta.touch();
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
  input.tap($('btnDash'), 'dash');
  input.tap($('btnSquad'), 'squad');
  input.tap($('btnOrder'), 'order');
}

// ═════════════════════════ flow ═════════════════════════
G.start = () => {
  if (G.state !== 'title') return;
  audio.unlock(); G.applySettings(); audio.sfx('click');
  ui.hideTitle();
  G.state = 'play';
  const first = !save.started;
  save.started = true; if (!save.created) save.created = Date.now();
  Save.write();
  if (first && !params.has('nointro')) introCine(() => beginPlay(true));
  else beginPlay(first);
};

function beginPlay(first) {
  ui.showHud(true);
  // carry on from where you stopped, when that is a safe place to stand
  let px = POI.spawn[0], pz = POI.spawn[1];
  const sp = save.pos;
  if (!first && sp && isleAt(sp[0], sp[1]) && heightAt(sp[0], sp[1]) > waterLevel(sp[0]) + 0.6) {
    const isle = isleAt(sp[0], sp[1]);
    if (isle === 'moon') { px = POI.moonLanding[0]; pz = POI.moonLanding[1] - 14; }
    else if (isle !== 'home') { const b = world.beacons.find((k) => k.id === isle); if (b && save.beacons.includes(isle)) { px = b.x + 3; pz = b.z + 3; } }
  }
  player.place(px, pz, 0); player.pitch = 0;
  G.targetPos.set(player.pos.x, player.pos.y + 0.9, player.pos.z);
  squad.sync(true);
  input.reset(); input.enabled = true;
  graceT = 2;
  if (save.story === 0) enemies.spawnTutorial(player.pos.x, player.pos.z, player.yaw);
  ui.announce(first ? 'GO, RANGER!' : 'WELCOME BACK!', first ? 'Save Monster Island' : `${save.callsign} · ${rankFor(save.level)} · Level ${save.level}`, 2.2);
  const daily = missions.checkDaily();
  if (daily) { daily.crate = daily.day === 2 || daily.day === 6; }
  if (daily && !first) ui.dailyModal(daily, () => missions.brief());
  else G.after(1.6, () => missions.brief());
  if (first) G.after(0.5, () => ui.hint(isTouch ? 'Drag to look around. Left thumb walks.' : input.pad ? 'Left stick walk · Right stick look · RT zap · A jump · B dash' : 'WASD walk · Mouse look · Click to zap · Shift dash · E use · M menu', 9));
  meta.refresh();
  ui.weatherChip(weather.state, weather.def.name, weather.bad);
  saveFlag = true;
}

// ---------- cinematics ----------
function startCine(shots, onDone) {
  if (G.cine) endCine();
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
  // never let a scripted camera sink into a hillside
  const gy = Math.max(heightAt(camera.position.x, camera.position.z), waterLevel(camera.position.x)) + 1.3;
  if (camera.position.y < gy) camera.position.y = gy;
  if (s.look) s.look(lin, look); else look.lerpVectors(s.lookFrom, s.lookTo, k);
  camera.up.set(0, 1, 0); camera.lookAt(look);
  if (s.cut && c.t > s.dur - 0.4) ui.fade(true);
  if (c.t >= s.dur) { c.i++; c.t = 0; c.fresh = true; if (c.i >= c.shots.length) endCine(); }
}
const above = (x, y, z) => V().set(x, Math.max(y, Math.max(heightAt(x, z), 0) + 7), z);

function introCine(done) {
  const m1 = NESTS[0].pos, nh = heightAt(m1[0], m1[1]);
  const eye = player.eye, st = ISLES.storm.c, em = ISLES.ember.c;
  startCine([
    { dur: 4.4, cut: true, caption: 'The Robo Islands were a happy home for robots…', from: above(300, 150, -250), to: above(215, 118, -165), lookFrom: V().set(0, 30, -40), lookTo: V().set(0, 12, 30) },
    { dur: 4.2, cut: true, caption: '…until purple goo fell from the sky.', from: above(-150, 78, 150), to: above(-112, 60, 190), lookFrom: V().set(POI.crater[0], 34, POI.crater[1]), lookTo: V().set(POI.crater[0], 22, POI.crater[1]) },
    { dur: 3.8, cut: true, caption: 'It woke up storms, fire and ice on every island.', from: above(em[0] - 330, 150, em[1] + 300), to: above(em[0] - 250, 120, em[1] + 230), lookFrom: V().set(em[0], 80, em[1]), lookTo: V().set(em[0], 60, em[1]) },
    { dur: 3.6, cut: true, caption: 'Captain Orla went to stop it. She never came back.', from: above(st[0] + 300, 110, st[1] + 260), to: above(st[0] + 240, 90, st[1] + 200), lookFrom: V().set(st[0], 50, st[1]), lookTo: V().set(st[0], 36, st[1]) },
    { dur: 3.6, cut: true, caption: 'Goo nests keep making monsters.', from: above(m1[0] + 42, nh + 22, m1[1] + 30), to: above(m1[0] + 26, nh + 13, m1[1] + 16), lookFrom: V().set(m1[0], nh + 5, m1[1]), lookTo: V().set(m1[0], nh + 6.5, m1[1]) },
    { dur: 4.2, caption: 'Now it is up to you, Ranger, and a little robot called Pip.', from: above(34, 44, 132), to: V().copy(eye), lookFrom: V().set(POI.base[0], 14, POI.base[1]), lookTo: V().set(eye.x, eye.y, eye.z - 30) },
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
    const t = enemies.pickTarget(camera.position, dir, 0.3, 260, false);
    if (t) target.copy(t.point);
    else { let d = world.rayGround(camera.position, dir, 260); if (d < 0) d = 80; target.copy(camera.position).addScaledVector(dir, clamp(d, 30, 260)); }
  }
  target.y = Math.max(heightAt(target.x, target.z), waterLevel(target.x), heightAt(target.x, target.z));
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
  else if (c.act === 'beacon') {
    save.beacons.push(c.id);
    audio.sfx('fanfare'); fx.ring(tmp.set(c.b.x, c.b.y + 0.3, c.b.z), 0x35e4ff, 1, 10, 0.8); fx.confetti(tmp.set(c.b.x, c.b.y + 6, c.b.z), 30);
    player.hp = player.maxHp; player.cleanse();
    ui.announce('BEACON ONLINE', `Fast travel to ${c.b.name} unlocked`, 2.8);
    bolt.say('Beacon is on! Open the Map any time to beam back here.', 5);
    Save.write();
  } else if (c.act === 'travel') ui.openHub('map');
  else if (c.act === 'rocket') rocketTrip(true);
  else if (c.act === 'lander') rocketTrip(false);
  else if (c.act === 'rocketLocked') { audio.sfx('deny'); bolt.say('The rocket has no fuel yet. We must beat the Goo King first!', 4, true); }
}

function actions() {
  if (input.take('menu')) { ui.openHub(); return; }
  if (input.take('map')) { ui.openHub('map'); return; }
  if (input.take('use')) useAction();
  const onFoot = !vehicles.current;
  if (input.take('swap') && onFoot) player.cycleWeapon(1);
  if (input.take('swapPrev') && onFoot) player.cycleWeapon(-1);
  if (input.take('nuke')) fireNuke();
  if (input.take('call') && G.has('beamer')) { if (vehicles.call()) bolt.say('Beaming your ride over!', 2.5); else audio.sfx('deny'); }
  if (input.take('order') && squad.active.length) squad.order();
  if (input.take('squad') && squad.active.length) squad.teamStrike();
  if (input.take('view')) { save.settings.view = save.settings.view === 'tp' ? 'fp' : 'tp'; ui.hint(save.settings.view === 'tp' ? 'Third-person view' : 'First-person view', 1.6); saveFlag = true; }
  for (let i = 0; i < 3; i++) if (input.take('w' + (i + 1)) && onFoot) player.setSlot(i);
  if (!onFoot) input.take('dash');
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
    if (near) c = vehicles.unlocked(near.type) ? { act: 'ride', label: near.type === 'boat' ? 'SAIL' : 'RIDE', icon: near.type === 'boat' ? 'boat' : 'wheel', v: near } : { act: 'locked', label: 'LOCKED', icon: 'lock', v: near };
    else if (G.nearWorkshop) c = { act: 'build', label: 'BUILD', icon: 'wrench' };
    else if (dist2(p.pos.x, p.pos.z, POI.rocket[0], POI.rocket[1]) < 9) c = save.kingDown ? { act: 'rocket', label: 'LAUNCH', icon: 'rocket' } : { act: 'rocketLocked', label: 'LOCKED', icon: 'lock' };
    else if (G.isle === 'moon' && dist2(p.pos.x, p.pos.z, POI.moonLanding[0], POI.moonLanding[1]) < 9) c = { act: 'lander', label: 'HOME', icon: 'rocket' };
    else for (const b of world.beacons) if (dist2(p.pos.x, p.pos.z, b.x, b.z) < 5.5) { c = save.beacons.includes(b.id) ? { act: 'travel', label: 'TRAVEL', icon: 'travel' } : { act: 'beacon', label: 'SWITCH ON', icon: 'travel', id: b.id, b }; break; }
  }
  G.context = c;
  const key = c ? c.act : '';
  if (key !== lastCtx) {
    lastCtx = key;
    const k = isTouch ? 'Tap' : input.pad ? 'Press X' : 'Press E';
    if (key === 'ride') ui.hint(`${k}${isTouch ? ` ${c.label}` : ''} to hop in`, 3);
    else if (key === 'build') ui.hint(`${k} to open the Workshop`, 3.5);
    else if (key === 'beacon') ui.hint(`${k} to switch on the travel beacon`, 4);
    else if (key === 'travel') ui.hint(`${k} to fast travel`, 3);
    else if (key === 'rocket') ui.hint(`${k} to fly to the Moon`, 4);
    else if (key === 'lander') ui.hint(`${k} to fly home`, 4);
  }
}

/** which island are we on? Discover new ones, switch the music */
function whereAmI() {
  const tp = G.targetPos, isle = isleAt(tp.x, tp.z);
  if (isle) {
    if (isle !== G.isle) { G.isle = isle; }
    if (!save.isles.includes(isle) && !G.cine && (G.targetGrounded || isle === 'moon') && !(vehicles.current && vehicles.current.flying)) {
      save.isles.push(isle); save.stats.isles = save.isles.length;
      const I = ISLES[isle];
      audio.sfx('fanfare');
      ui.announce(`NEW ISLAND: ${I.name.toUpperCase()}`, I.blurb, 4);
      G.addXp(120 * I.tier, true); meta.addStars(20);
      if (isle === 'moon' && !save.beacons.includes('moon')) save.beacons.push('moon');
      if (isle !== 'moon' && isle !== 'home') G.after(4.5, () => bolt.say('Look for the travel beacon near the dock. Switch it on so we can beam back here!', 6));
      if (isle === 'moon') G.after(5, () => bolt.say('Listen. No air up here, so sound cannot travel. You only hear what shakes your suit and your boots.', 7));
      Save.write();
    }
  }
  const fight = bossOn || (enemies.king && enemies.king.state !== 'sleep' && enemies.king.state !== 'dying');
  const mood = fight ? 'boss' : G.isle || 'home';
  if (audio.mood !== mood) audio.mood = mood;
  if (bossOn && bossOn !== 'king') { const b = enemies.bosses[bossOn]; if (!b || !b.alive || !b.ctrl || !b.ctrl.fighting) bossOn = null; }
  if (bossOn === 'king' && !enemies.king) bossOn = null;
  if (!vehicles.current) save.pos = [Math.round(player.pos.x), Math.round(player.pos.z)];
}

function misc(dt, raw) {
  if (G.combo > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  if (downT > 0) { downT -= raw; if (downT <= 0) { input.reset(); input.enabled = !paused.size && !G.cine; graceT = 2.5; } }
  if (graceT > 0) graceT -= raw;
  if (stopCool > 0) stopCool -= raw;

  // Second Wind runs out
  if (G.downed) {
    G.windK -= raw / windDur;
    if (vehicles.current) G.secondWind(1);
    else if (G.windK <= 0) { G.downed = false; if (!meta.onDown()) beamOut('I have got you! Beaming you somewhere safe.'); }
  }
  isleT -= raw;
  if (isleT <= 0) { isleT = 0.4; whereAmI(); }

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
  if (bossOn) hot += 4;
  heat = Math.max(0, heat - dt * 0.2);
  audio.intensity = damp(audio.intensity, clamp(hot / 4, 0, 1) * 0.8 + heat * 0.2, 1.5, dt);

  saveT -= raw;
  if (saveT <= 0 || (saveFlag && saveT < 6)) { saveT = 8; saveFlag = false; Save.write(); meta.touch(); }
}

const vmPass = { scene: null, camera: null };
// ---------- distance culling ----------
// Chests, nests, parked vehicles and base props on a far island cost a draw call each
// and cover no pixels. A few objects are checked every frame and anything too small to
// see from here is moved to a camera layer that is not drawn (visible flags stay untouched,
// they belong to the gameplay code).
const cullInfo = new WeakMap(), cullBox = new THREE.Box3(), cullSphere = new THREE.Sphere();
let cullI = 0;
function cullSet(o, off) { o.traverse((c) => { if (c.isMesh || c.isPoints || c.isLine || c.isSprite) c.layers.set(off ? 1 : 0); }); }
function cullOne(o, cp, cap) {
  if (o.isInstancedMesh || o.isLight || o.isCamera || o.isPoints || o.isLine || o.isSprite || (o.isMesh && !o.frustumCulled)) return;
  let c = cullInfo.get(o);
  if (!c) {
    if (o.children.length > 40) c = { big: true };
    else {
      // things parked at the exact origin draw world-space geometry (trails, bolts): leave them alone
      if (!o.visible || o.scale.x < 0.5 || o.position.lengthSq() < 1e-6) return;
      cullBox.setFromObject(o);
      if (cullBox.isEmpty()) return;
      cullBox.getBoundingSphere(cullSphere);
      c = { r: cullSphere.radius / o.scale.x, off: false };
    }
    cullInfo.set(o, c);
  }
  if (c.big) { for (const k of o.children) cullOne(k, cp, cap); return; }
  o.getWorldPosition(tmp2);
  const r = c.r * o.scale.x, far = clamp(r * 70, 210, cap);
  const off = o.visible && r < 60 && tmp2.distanceTo(cp) - r > far;
  if (off !== c.off) { c.off = off; cullSet(o, off); }
}
function cullFar() {
  const list = scene.children, n = list.length, cap = GFX.tier.far * 2.2, cp = camera.position;
  for (let k = 0; k < 70 && k < n; k++) { cullI = (cullI + 1) % n; cullOne(list[cullI], cp, cap); }
}

function render() {
  let vm = null;
  if (!vehicles.current && !G.cine && G.state === 'play' && !player.hideVm) {
    player.vmSun.color.copy(world.sun.color); player.vmSun.intensity = world.sun.intensity * 0.8;
    player.vmHemi.color.copy(world.hemi.color); player.vmHemi.intensity = world.hemi.intensity * 1.15 + 0.35;
    player.vmScene.environment = scene.environment;
    vmPass.scene = player.vmScene; vmPass.camera = player.vmCam; vm = vmPass;
  }
  cullFar();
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
  G.targetPos.set(bx, 8, bz);
  weather.update(raw);
  world.update(raw, camera, G.targetPos);
  cullFar();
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
  let dt = raw * timeScale;
  if (stopT > 0) { stopT -= raw; dt *= 0.05; }
  G.time += dt;
  for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; t.t -= dt; if (t.t <= 0) { timers.splice(i, 1); t.fn(); } }

  const frozen = !!G.cine || downT > 0 || travelling;
  const inp = frozen ? NULL_INPUT : input;
  if (!frozen) actions();
  if (paused.size) { input.endFrame(); return; }          // an action opened a menu

  const riding = vehicles.current;
  if (riding || G.cine) player.tick(dt); else player.update(dt, inp);
  vehicles.update(dt, inp);
  updateTarget();
  combat.update(dt);
  hazards.update(dt);
  enemies.update(dt);
  squad.update(dt);
  pickups.update(dt);
  loot.update(dt);
  bolt.update(dt);
  G.sun.update(dt);
  baseBots.update(dt);
  avatar.update(dt);
  weather.update(dt);
  missions.update(dt);
  story.update(dt);
  meta.update(dt, raw);
  misc(dt, raw);
  if (paused.size) { input.endFrame(); return; }          // a story scene or pop-up opened

  // camera
  const veh = vehicles.current;
  const a = fx.shakeAmt * 2.4 * (save.settings.shake ?? 1);
  shake.x = rand(-a, a); shake.y = rand(-a, a); shake.z = rand(-a, a);
  if (G.cine) cineCamera(raw);
  else if (veh) veh.applyCamera(camera, dt, shake);
  else player.applyCamera(camera, shake);
  const boost = veh && !G.cine ? clamp(Math.abs(veh.speed) / veh.def.speed, 0, 1) * (veh.type === 'plane' || veh.type === 'buggy' || veh.type === 'boat' ? 9 : 3) : (!veh && player.dashT > 0 ? 7 : 0);
  const wantFov = baseFov + boost;
  if (Math.abs(wantFov - fovNow) > 0.05) { fovNow = damp(fovNow, wantFov, veh ? 4 : 9, dt); camera.fov = fovNow; camera.updateProjectionMatrix(); }
  if (G.debugCam) { camera.position.fromArray(G.debugCam.p); camera.up.set(0, 1, 0); camera.lookAt(G.debugCam.l[0], G.debugCam.l[1], G.debugCam.l[2]); }
  camera.updateMatrixWorld();
  camera.getWorldDirection(dir);
  G.camYaw = Math.atan2(-dir.x, -dir.z);

  fx.update(dt, raw);
  world.update(dt, camera, G.targetPos);
  soundscape(raw, veh);
  ui.update(dt, raw);
  render();
  input.endFrame();
}

// what the ears need to know about where the hero is standing
const SURF = { dunes: 'sand', canyon: 'sand', ash: 'ash', volcano: 'rock', glacier: 'snow', taiga: 'snow', spire: 'rock', crater: 'rock', islet: 'sand', sea: 'water' };
const earEnv = { moon: false, night: 0, shore: 0, zone: 'meadow', surface: 'grass', riding: false };
let earT = 0;
function soundscape(raw, veh) {
  if ((earT -= raw) <= 0) {
    earT = 0.2;
    const p = player.pos, cx = camera.position.x, cz = camera.position.z, moon = cx > 3000;
    const zone = zoneAt(p.x, p.z), g = groundAt(p.x, p.z), wl = waterLevel(p.x);
    earEnv.moon = moon; earEnv.night = world.sky.night; earEnv.zone = zone; earEnv.riding = !!veh;
    // the sea is loudest on the beach and from a boat, and fades as the land climbs away from it
    earEnv.shore = moon ? 0 : clamp(1 - (groundAt(cx, cz) - 1) / 14, 0, 1) * clamp(1 - (camera.position.y - 30) / 120, 0, 1);
    earEnv.surface = moon ? 'moon' : p.y < wl + 0.15 ? 'water' : heightAt(p.x, p.z) > g + 0.05 ? 'wood' : dist2(p.x, p.z, POI.base[0], POI.base[1]) < 30 ? 'rock' : g < 2.2 ? 'sand' : SURF[zone] || 'grass';
  }
  audio.update(raw, camera, earEnv);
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
