// ─────────────────────────────────────────────────────────────
// TOFU RUN — main loop, states, input, scoring, missions
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, clamp, lerp, damp } from './config.js';
import { World } from './world.js';
import { heightAt, normalAt, courseX, courseSlope, pisteHalf, surfaceAt, knollInfo, pitchAt, BOUNDS } from './terrain.js';
import { Player } from './player.js';
import { Rival } from './rival.js';
import { Entities } from './entities.js';
import { Spray, Tracks } from './particles.js';
import { Eye } from './camera.js';
import { AudioSys } from './audio.js';
import { HUD } from './hud.js';
import { Post } from './post.js';
import { Progress, newRunStats, CHAPTERS, FINALE, RADIO, SKIS, UPGRADES } from './progress.js';
import { zoneAt, zoneName, difficulty } from './zones.js';

const $ = id => document.getElementById(id);
const num = n => Math.round(n).toLocaleString('en-US');
const params = new URLSearchParams(location.search);
const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;

// ---------- renderer / scene ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();   // its fog comes with the sky (sky.js)
const camera = new THREE.PerspectiveCamera(CFG.fovBase, window.innerWidth / window.innerHeight, 0.08, 6000);
scene.add(camera);
const eye = new Eye(camera, motion);

// ---------- systems ----------
const prog = new Progress();
const world = new World(scene, renderer);
const player = new Player(scene);
const rival = new Rival(scene);
const entities = new Entities(scene, world);
const spray = new Spray(scene);
const tracks = new Tracks(scene);
const audio = new AudioSys();
const hud = new HUD();
player.setColors(prog.skis);

// Quality ladder. The game starts at the top and steps down, once, each
// time the frame rate cannot be held; ?q=0…3 pins a tier.
const post = new Post(renderer);
const TIERS = [
  { pr: 2, post: true, msaa: 4, shadow: 2048, soft: true },
  { pr: 1.5, post: true, msaa: 2, shadow: 2048, soft: true },
  { pr: 1.25, post: false, shadow: 1024, soft: false },
  { pr: 1, post: false, shadow: 1024, soft: false },
];
const Q = {
  i: clamp(parseInt(params.get('q') ?? '0', 10) || 0, 0, TIERS.length - 1),
  pinned: params.has('q'), post: false, slow: 0, n: 0,
};
const _size = new THREE.Vector2();
function applyQuality() {
  const t = TIERS[Q.i], w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pr));
  renderer.setSize(w, h);
  eye.resize(w, h);
  Q.post = t.post && post.supported;
  if (Q.post) {
    renderer.getDrawingBufferSize(_size);
    post.setSize(_size.x, _size.y, t.msaa);
  }
  const type = t.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap, s = world.sky.sun.shadow;
  if (renderer.shadowMap.type !== type || s.mapSize.x !== t.shadow) {
    renderer.shadowMap.type = type;
    s.mapSize.set(t.shadow, t.shadow);
    s.map?.dispose(); s.map = null;
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }
}
applyQuality();
window.addEventListener('resize', () => { applyQuality(); frameMenu(); });
// A phone may take the graphics away from an app in the background and give them back later. three.js then loads
// everything again by itself, except for what was drawn here: the shade that trees and houses throw on the snow.
canvas.addEventListener('webglcontextrestored', () => {
  world.reset();
  world.update(0, player, camera);
  for (const g of [...world.course.gates, ...world.course.drops]) if (g.z > player.z) g.done = true;      // ridden past already
});

// taps you can feel: the native plugin inside the app, the web API elsewhere
function haptic(kind) {
  if (!prog.s.set.haptics) return;
  try {
    const H = window.Capacitor?.Plugins?.Haptics;
    if (H) {
      if (kind === 'success') H.notification({ type: 'SUCCESS' });
      else H.impact({ style: kind.toUpperCase() });
    } else if (navigator.userActivation?.hasBeenActive !== false) {      // not before the first touch
      navigator.vibrate?.(kind === 'heavy' ? 40 : kind === 'medium' ? 22 : kind === 'success' ? [16, 40, 28] : 10);
    }
  } catch { /* no haptics on this device */ }
}

// ---------- game state ----------
const G = {
  state: 'menu',
  time: 0,
  meter: 30, boostT: 0, boostTime: CFG.boostTime,
  score: 0,
  combo: 0, comboT: 0,          // style moves chained → score multiplier
  row: 0, setT: 0,              // race gates passed in a row; when the set began
  countdownT: 0, countdownStep: -1,
  endT: 0, endReason: '',
  timescale: 1,
  zone: 0,
  helmets: 0, invuln: 0,
  kick: 0,
  missionsDone: 0, missionT: 0,
  dropStreak: 0,
  cSide: 0, cHold: 0, cCounted: false, lastSide: 0, gap: 9, links: 0,
  tuckT: 0, stopV: 0,
  powderRun: 0,
  tutL: 0, tutR: 0, tutHop: false, tutHold: 0, tutT: 0, tutOn: false,
  muted: false,
  ghost: params.has('ghost'),   // dev flag: no crashes
};
let R = newRunStats();

function refreshMenu() {
  hud.menu({
    level: prog.level, title: prog.title, coins: prog.s.coins,
    missions: prog.missions(), best: prog.s.best.score, bestDist: prog.s.best.dist,
    canBuy: prog.canBuyAny(),
  });
  frameMenu();
}

// the courier stands in the space the menu leaves free
function frameMenu() {
  const q = s => document.querySelector(s).getBoundingClientRect(), h = window.innerHeight, top = q('#menu .m-head').bottom, low = q('#menu .m-rank .card').top;
  if (top) eye.headAt = eye.tall ? clamp((top + Math.max(0.02 * h, (low - top - eye.menuSize * h) * 0.5)) / h, 0.12, 0.42) : 0.31;
}

function applySettings() {
  const s = prog.s.set;
  audio.setSfx(s.sfx);
  audio.setMusic(s.music);
  audio.setPhones(s.phones);
  eye.helmet = s.helmet;
  hud.toggles(s);
}

// ---------- input ----------
const input = { lean: 0, left: false, right: false, down: false, crouch: false };
let lastSpaceTap = -10;

// Touch-first devices get touch wording. index.html sets the class before
// first paint; the first real touch switches a hybrid device over as well.
const root = document.documentElement;
function setTouchMode(on) {
  root.classList.toggle('touch', on);
  hud.touch = on;
}
setTouchMode(root.classList.contains('touch'));

// ---------- sheets (gear, story, settings, privacy, rank up) ----------
let sheet = null;
let afterSheet = null;
function openSheet(id) {
  sheet = id;
  hud.sheet(id, true);
}
function closeSheet() {
  if (!sheet) return;
  hud.sheet(sheet, false);
  sheet = null;
  refreshMenu();
  const next = afterSheet;
  afterSheet = null;
  next?.();
}

const hex = n => '#' + n.toString(16).padStart(6, '0');
function renderGear() {
  hud.gear({
    coins: prog.s.coins, skis: prog.skiIndex,
    pairs: SKIS.map((b, i) => ({ name: b.name, locked: i >= prog.skisUnlocked, ski: hex(b.ski), trim: hex(b.trim), coat: hex(b.coat) })),
    upgrades: UPGRADES.map(u => ({
      id: u.id, name: u.name, desc: u.desc, max: u.cost.length,
      tier: prog.tier(u.id), price: prog.price(u.id), afford: prog.canBuy(u.id),
    })),
  }, id => {
    if (!prog.buy(id)) return;
    audio.buy(); haptic('success');
    renderGear();
  }, i => {
    if (!prog.setSkis(i)) return;
    player.setColors(prog.skis);
    audio.ui();
    renderGear();
  });
}
function openGear() { audio.ui(); renderGear(); openSheet('gear'); }

function chapterCard(i) {
  const c = CHAPTERS[i];
  return { head: `CHAPTER ${i + 1} · ${c.name}`, open: i <= prog.chapter, text: c.text, who: c.who, lock: `Reach level ${i * 4 + 1} to open this chapter.` };
}
function openStory() {
  audio.ui();
  const list = CHAPTERS.map((c, i) => chapterCard(i));
  list.push({ head: FINALE.name, open: prog.s.finale, text: FINALE.text, who: FINALE.who, lock: 'Finish the last chapter.' });
  hud.story(list);
  $('storyClose').textContent = 'CLOSE';
  openSheet('story');
}

// A finger that taps twice must not hit another button that has just come up beneath it, nor one
// still hammering away as she falls the results that end the run.
let tapped = { t: -1e9 }, sprung = -1e9;      // the last tap on a button; when the results last came up by themselves (ms)
const on = (id, fn) => $(id).addEventListener('click', e => {
  e.currentTarget.blur(); audio.ensure();
  const { timeStamp: t, clientX: x, clientY: y } = e;
  if (e.isTrusted && (t - sprung < 400 || t - tapped.t < 400 && id !== tapped.id && Math.hypot(x - tapped.x, y - tapped.y) < 40)) return;
  tapped = { t, x, y, id };
  fn(e);
});
// Buttons used while riding act as soon as they are touched: with a thumb on the snow already, a phone sends no click.
const inRide = (id, fn) => {
  on(id, fn);
  $(id).addEventListener('touchstart', e => { e.preventDefault(); audio.ensure(); fn(e); }, { passive: false });
};
on('gearBtn', openGear);
on('gearBtn2', openGear);
on('storyBtn', openStory);
on('settingsBtn', () => { audio.ui(); applySettings(); openSheet('settings'); });
on('privacyBtn', () => { audio.ui(); openSheet('privacy'); });
for (const id of ['gearClose', 'storyClose', 'settingsClose', 'privacyClose', 'luClose']) on(id, () => { audio.ui(); closeSheet(); });

function setView(helmet) {
  prog.s.set.helmet = helmet;
  prog.save();
  applySettings();
}
for (const [id, key] of [['setSfx', 'sfx'], ['setMusic', 'music'], ['setPhones', 'phones'], ['setHaptics', 'haptics'], ['setHelmet', 'helmet']]) {
  on(id, () => {
    prog.s.set[key] = !prog.s.set[key];
    prog.save();
    applySettings();
    audio.ui();
    if (key === 'haptics') haptic('medium');
  });
}
// asks once more, and takes no double tap for an answer
let resetArmed = null;
on('resetBtn', e => {
  const btn = e.currentTarget, since = resetArmed === null ? Infinity : e.timeStamp - resetArmed;
  if (since < 700) return;
  if (since < 4000) {
    prog.reset();
    player.setColors(prog.skis);
    applySettings();
    btn.textContent = 'PROGRESS ERASED';
    resetArmed = null;
  } else {
    const at = resetArmed = e.timeStamp;
    btn.textContent = 'TAP AGAIN TO ERASE EVERYTHING';
    setTimeout(() => { if (resetArmed === at) { btn.textContent = 'RESET ALL PROGRESS'; resetArmed = null; } }, 4000);
  }
});

// ---------- flow: a few seconds in the racing tuck ----------
function tryBoost() {
  if (G.state !== 'run' || player.crashed || G.boostT > 0) return;
  if (G.meter >= CFG.boostCost) {
    G.meter -= CFG.boostCost;
    G.boostT = G.boostTime;
    R.boosts += 1;
    audio.flow();
    haptic('medium');
  } else {
    audio.denied();
  }
}

function onSpace() {
  const now = performance.now() / 1000;
  if (G.state === 'menu') { startRun(); return; }
  if (G.state === 'gameover') { restart(); return; }
  if (G.state === 'paused') { unpause(); return; }
  if (now - lastSpaceTap < 0.32) tryBoost();
  lastSpaceTap = now;
}

const HELD = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down' };

window.addEventListener('keydown', e => {
  audio.ensure();
  if (sheet) {
    if (['Escape', 'Space', 'Enter'].includes(e.code)) { closeSheet(); e.preventDefault(); }
    return;
  }
  if (e.repeat) {
    if (HELD[e.code] || e.code === 'Space') e.preventDefault();
    return;
  }
  if (HELD[e.code]) { input[HELD[e.code]] = true; e.preventDefault(); return; }
  switch (e.code) {
    case 'Space': case 'Enter': onSpace(); e.preventDefault(); break;
    case 'ShiftLeft': case 'ShiftRight': tryBoost(); break;
    case 'KeyR':
      if (['run', 'gameover', 'crash', 'caught'].includes(G.state)) restart();
      break;
    case 'KeyP': case 'Escape':
      if (G.state === 'run') pause();
      else if (G.state === 'paused') unpause();
      break;
    case 'KeyC':
      if (G.state === 'run' || G.state === 'countdown') { setView(!eye.helmet); audio.ui(); }
      break;
    case 'KeyM':
      G.muted = !G.muted;
      audio.setMuted(G.muted);
      if (G.state === 'run') hud.announce(G.muted ? 'MUTED' : 'SOUND ON', '', 800);
      break;
  }
});
window.addEventListener('keyup', e => { if (HELD[e.code]) input[HELD[e.code]] = false; });

// Touch: hold a side to turn, both sides to tuck, double-tap a side for the racing tuck.
// Touches on buttons and menus belong to them (their click does the work).
const isUiTouch = e => e.target instanceof Element && !!e.target.closest('button, a, .screen:not(.transparent)');
const fingers = new Map(); // touch id → -1 left / +1 right
const lastTap = { t: -10, side: 0, x: 0 };
function syncFingers() {
  let l = false, r = false;
  for (const s of fingers.values()) { if (s < 0) l = true; else r = true; }
  input.left = l; input.right = r;
}
window.addEventListener('touchstart', e => {
  setTouchMode(true);
  audio.ensure();
  if (sheet || isUiTouch(e) || G.state !== 'run' && G.state !== 'countdown') return;     // thumbs may wait on the glass for the start
  const now = e.timeStamp / 1000;   // when the finger landed, not when this frame got round to it
  for (const t of e.changedTouches) {
    const side = t.clientX < window.innerWidth / 2 ? -1 : 1;
    if (now - lastTap.t < 0.32 && side === lastTap.side && Math.abs(t.clientX - lastTap.x) < 80) tryBoost();
    lastTap.t = now; lastTap.side = side; lastTap.x = t.clientX;
    fingers.set(t.identifier, side);
  }
  syncFingers();
}, { passive: true });
const liftFingers = e => {
  for (const t of e.changedTouches) fingers.delete(t.identifier);
  syncFingers();
};
window.addEventListener('touchend', liftFingers, { passive: true });
// the system took the touches away (call, notification, app switch)
window.addEventListener('touchcancel', liftFingers, { passive: true });
window.addEventListener('contextmenu', e => e.preventDefault());

function clearInput() {
  fingers.clear();
  input.left = input.right = input.down = false;
}

on('startBtn', () => startRun());
on('boostWrap', () => tryBoost());       // for a mouse; a thumb there steers, and taps twice as everywhere (style.css)
inRide('viewBtn', () => { setView(!eye.helmet); audio.ui(); });
inRide('pauseBtn', () => pause());
on('resumeBtn', () => unpause());
on('restartBtn', () => restart());
on('quitBtn', () => { if (G.state === 'paused') { audio.hold(false); gameOver('YOU CALLED IT A DAY'); } });
on('retryBtn', () => restart());
on('menuBtn', () => toMenu());
on('shareBtn', () => share());
if (navigator.share) hud.el.shareBtn.classList.remove('hidden');

// app switched away / screen locked: stop the run and the sound
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput();
    if (G.state === 'run') pause();
    else audio.hold(true);
    if (riding()) { syncRunStats(); prog.keep(R, G.missionsDone); }
  } else if (G.state !== 'paused') {
    audio.hold(false);
  }
});

// ---------- state transitions ----------
let ready = false;
function startRun() {
  if (!ready || G.state !== 'menu') return;
  if (!prog.s.intro) {
    // very first run: Oma Greta sets the scene, then the countdown starts
    prog.s.intro = true; prog.save();
    hud.story([chapterCard(0)]);
    $('storyClose').textContent = 'DROP IN';
    afterSheet = startCountdown;
    openSheet('story');
    return;
  }
  startCountdown();
}

function startCountdown() {
  resetRun();
  G.state = 'countdown';
  G.countdownT = 0;
  G.countdownStep = -1;
  audio.hold(false);
  hud.show('countdown');
}

function resetRun() {
  world.reset();
  entities.reset();
  spray.reset();
  tracks.reset();
  player.reset();
  rival.reset();
  clearInput();
  const m = prog.mods();
  player.mods = m;
  entities.magnet = m.magnet;
  Object.assign(G, {
    time: 0, meter: 30, boostT: 0, boostTime: CFG.boostTime + m.boostTime,
    score: 0, combo: 0, comboT: 0, row: 0, setT: 0, timescale: 1, zone: 0,
    helmets: m.helmets, invuln: 0, kick: 0, missionsDone: 0, missionT: 0, dropStreak: 0,
    cSide: 0, cHold: 0, cCounted: false, lastSide: 0, gap: 9, links: 0, tuckT: 0, stopV: 0, powderRun: 0,
    tutL: 0, tutR: 0, tutHop: false, tutHold: 0, tutT: 0, tutOn: false, endReason: '',
  });
  R = newRunStats();
  hud.hint(null);
  hud.gates(null);
  eye.reset(player);
}

// a run is under way, or has ended and is not in the books yet
const riding = () => ['run', 'paused', 'crash', 'caught'].includes(G.state);

// Off again at once. What has been ridden so far counts all the same; if it earned a new level, that is shown first.
function restart() {
  if (riding()) {
    checkMissions();
    if (prog.levelDone) { audio.hold(false); gameOver(G.endReason || 'YOU CALLED IT A DAY'); return; }
    if (R.dist > 30) prog.endRun(R, G.missionsDone);
  }
  startCountdown();
}

function toMenu() {
  resetRun();
  G.state = 'menu';
  hud.show('menu');
  refreshMenu();
}

function pause() {
  if (G.state !== 'run') return;
  G.state = 'paused';
  clearInput();
  audio.hold(true);
  syncRunStats();
  hud.pauseMissions(prog.missions(R));
  hud.show('paused');
}
function unpause() {
  if (G.state !== 'paused') return;
  G.state = 'run';
  audio.hold(false);
  hud.show('none');
}

function syncRunStats() {
  R.dist = Math.max(0, Math.floor(-player.z));
  R.score = Math.floor(G.score);
  if (!player.crashed) R.topSpeed = Math.max(R.topSpeed, Math.round(player.speed * 3.6));
}

function checkMissions() {
  syncRunStats();
  for (const text of prog.tick(R)) {
    G.missionsDone += 1;
    hud.announce(`✓ MISSION · ${text}`, 'goal', 2800);
    audio.mission();
    haptic('success');
  }
}

function gameOver(reason) {
  G.state = 'gameover';
  G.timescale = 1;
  hud.hint(null);
  endPowder();
  checkMissions();
  const missions = prog.missions(R);          // as they stand at the end of this run
  const out = prog.endRun(R, G.missionsDone);
  hud.results({
    reason, score: R.score, record: out.record, coins: out.coins, earn: out.earn,
    missions, rankUp: out.rankUp,
    stats: [
      ['DISTANCE', `${num(R.dist)} m`],
      ['DROPS', `${R.deliveries}`],
      ['TOP SPEED', `${R.topSpeed} km/h`],
      ['GATES', `${R.gates}`],
      ['BEST TRICK', num(R.trick)],
      ['LONGEST JUMP', `${R.jumpM} m`],
    ],
  });
  refreshMenu();
  audio.coin();
  if (out.rankUp) celebrate(out.rankUp);
}

function celebrate(up) {
  hud.levelUp(up);
  openSheet('levelup');
  audio.rankUp();
  haptic('success');
  if (up.skis) {
    // a new chapter hands over its skis straight away
    prog.setSkis(prog.skisUnlocked - 1);
    player.setColors(prog.skis);
  }
}

function endRun(state, reason) {
  G.state = state;
  G.endT = 0;
  G.boostT = 0;
  G.endReason = reason;
  hud.hint(null);
}

const _n = { x: 0, y: 1, z: 0 };
// reason: what it was; o: where it stands, if it stands anywhere. False when she stays on her feet.
function crash(reason, o = null) {
  if (G.ghost || player.crashed || G.state !== 'run') return true;
  if (G.invuln > 0) return false;
  const p = player;
  G.combo = 0;
  haptic('heavy');
  if (reason === 'tree') { spray.treeLoad(p.x, p.z, p.y + 12); audio.treeLoad(); }
  spray.burst(p.x, heightAt(p.x, p.z), p.z, normalAt(p.x, p.z, _n), p.sk.v, 1);
  if (G.helmets > 0) {
    // the helmet takes it: you stay up, slower, and nothing else happens for a moment
    G.helmets -= 1;
    G.invuln = 2.4;
    p.stumble();
    rival.gap = Math.max(rival.gap, 45);               // he has to swerve round you: time to get going again
    eye.jolt(1);
    hud.announce('HELMET SAVE', 'good', 1600);
    hud.radio(...RADIO.helmet);
    audio.helmet();
    return false;
  }
  // a trunk or a wall stops you nearly dead; another skier gives way
  p.fallDown(o, reason === 'child' ? 0.8 : reason === 'skier' ? 0.6 : 0.35);
  eye.jolt(1);
  endRun('crash', reason === 'skier' ? 'YOU TOOK OUT A SKIER'
    : reason === 'child' ? 'YOU FELL TO MISS A CHILD'
    : reason === 'tree' ? 'YOU HIT A SPRUCE'
    : reason === 'bounds' ? 'YOU LEFT THE SKI AREA'
    : `YOU HIT ${reason.toUpperCase()}`);
  audio.crash(p.sk.speed, reason);
  return true;
}

// A landing that cannot be held: a hand in the snow, most of the speed gone,
// the chain with it, and Rook a good deal closer.
function wipeout() {
  G.combo = 0;
  G.invuln = Math.max(G.invuln, 1.3);
  player.stumble(0.4);
  eye.jolt(0.9);
  rival.gap = Math.max(rival.gap - 9, CFG.rivalCatch + 1.5);
  hud.trick('HARD LANDING', 0, 1, 'bad');
  hud.announce('ROOK CLOSES IN', 'bad');
  audio.sketchy();
  haptic('heavy');
}

// ---------- style scoring ----------
const mult = () => Math.min(1 + G.combo * CFG.comboStep, CFG.comboMaxMult);
const fill = n => { G.meter = clamp(G.meter + n, 0, CFG.meterMax); };

// every style move feeds the chain; the chain multiplies the next one
function addStyle(points, label, cls = '') {
  G.combo += 1;
  G.comboT = CFG.comboWindow;
  R.combo = Math.max(R.combo, G.combo);
  const m = mult();
  const got = Math.round(points * m);
  G.score += got;
  if (label) hud.trick(label, got, m, cls);
  return got;
}

const SPIN_PTS = { 180: 160, 360: 420, 540: 850, 720: 1500, 900: 2300 };
const GRABS = ['SAFETY', 'MUTE GRAB', 'TAIL GRAB', 'JAPAN'];
let grabCount = 0;

function onLanded(L) {
  const p = player;
  spray.burst(p.foot.x, heightAt(p.foot.x, p.foot.z), p.foot.z, p.sk.n, p.sk.v, clamp(L.impact / 9, 0, 1) * (p.inPowder ? 1.2 : 0.7));
  audio.land(L.impact, p.depth);
  eye.bump(L.impact);
  if (L.impact > 2) { eye.jolt(clamp(L.impact * 0.06, 0, 0.6)); haptic(L.impact > 5 ? 'medium' : 'light'); }
  if (L.quality === 'bail') { wipeout(); return; }
  if (L.air < 0.4) return;
  R.jumps += 1;
  R.air = Math.max(R.air, Math.round(L.air * 10) / 10);
  R.jumpM = Math.max(R.jumpM, Math.floor(L.dist));

  let name = '', pts = 0;
  if (L.deg >= 180) {
    name = `${L.wasSwitch ? 'SWITCH ' : ''}${L.dir > 0 ? 'RIGHT' : 'LEFT'} ${L.deg}`;
    pts += SPIN_PTS[L.deg] ?? 2300 + (L.deg - 900) * 5;
  }
  if (L.grab > 0.25) {
    name += (name ? ' ' : '') + (L.grab > 0.7 ? 'LONG ' : '') + GRABS[grabCount++ % GRABS.length];
    pts += 180 + Math.min(L.grab, 1.4) * 320;
  }
  if (!name) { name = 'JUMP'; pts = 30; }
  name += ` · ${Math.round(L.dist)} m`;
  pts += Math.round(L.dist * 5 + L.air * 60);

  if (L.quality === 'sketchy') {
    hud.trick('SKETCHY LANDING', 0, 1, 'bad');
    audio.sketchy();
    haptic('medium');
    G.combo = 0;
    return;
  }
  if (L.deg >= 180) R.spin = Math.max(R.spin, L.deg);
  if (L.deg >= 360) R.spins360 += 1;
  if (L.grab > 0.25) R.grabs += 1;
  const got = addStyle(pts, name, pts >= 700 ? 'big' : '');
  R.trick = Math.max(R.trick, got);
  fill(5 + pts * 0.014);
  audio.trick(clamp(Math.floor(pts / 400), 0, 4));
  haptic(pts >= 700 ? 'success' : 'light');
}

// Linked turns: an edge held long enough counts; swapping straight to the
// other edge links them. The rhythm pays in flow and points.
function updateTurns(dt) {
  const p = player;
  const side = p.grounded && p.carve > 0.4 && p.speed > 9 ? Math.sign(p.lean) : 0;
  if (side !== G.cSide) {
    if (G.cSide !== 0 && G.cHold >= 0.3) { G.lastSide = G.cSide; G.gap = 0; }
    G.cSide = side; G.cHold = 0; G.cCounted = false;
  }
  if (side === 0) {
    G.gap += dt;
    if (G.gap > 1.3 && p.grounded) G.links = 0;
  } else {
    G.cHold += dt;
    if (G.cHold > 0.25) R.gforce = Math.max(R.gforce, Math.floor(p.carve * 10) / 10);
    if (!G.cCounted && G.cHold >= 0.3) {
      G.cCounted = true;
      const linked = G.links > 0 && G.gap < 1.3;
      if (!(linked && G.lastSide === side)) {        // easing off within a turn does not end it
        const n = G.links = linked ? G.links + 1 : 1;
        R.links = Math.max(R.links, n);
        if (n >= 2) {
          fill(1.6);
          G.score += 20 * Math.min(n, 10);
          if (G.combo > 0) G.comboT = Math.max(G.comboT, CFG.comboKeep);   // a good rhythm keeps the chain alive
          if (n === 4 || n === 8 || (n >= 12 && n % 4 === 0)) { addStyle(50 * n, `${n} LINKED TURNS`); audio.link(n); }
        }
      }
    }
  }

  // the longest tuck, and stops: skis thrown across, from speed to standing
  G.tuckT = p.tuck && p.speed > 7 || G.boostT > 0 && p.grounded ? G.tuckT + dt : 0;
  R.tuck = Math.max(R.tuck, Math.floor(G.tuckT * 10) / 10);
  if (p.braking > 0.6 && !G.stopV) G.stopV = p.speed;
  else if (p.braking < 0.05) G.stopV = 0;
  if (G.stopV > 8 && p.speed < 3) { G.stopV = 0.01; R.stops += 1; addStyle(120, 'HOCKEY STOP'); }
}

function endPowder() {
  if (G.powderRun > 80) addStyle(Math.round(G.powderRun * 1.5), `FRESH TRACKS · ${Math.round(G.powderRun)} m`);
  G.powderRun = 0;
}

// ---------- entity callbacks ----------
const callbacks = {
  crash,
  gate(g, o) {
    if (g.i === 0 || o.n === 1) G.setT = G.time;
    G.row += 1;
    R.gates += 1;
    R.gateRow = Math.max(R.gateRow, G.row);
    fill(5 + Math.min(G.row, 8) * 0.6 + (o.tight ? 2 : 0));
    G.score += Math.round((30 + 5 * Math.min(G.row, 10) + (o.tight ? 20 : 0)) * mult());
    if (G.combo > 0) G.comboT = Math.max(G.comboT, CFG.comboKeep);   // gates keep a style chain alive between moves
    hud.gates(g.set.n, g.i, true);
    audio.gate(G.row - 1, o.brushed, g.x - player.x);
    haptic('light');
  },
  gateMissed(g, straddled) {
    const was = G.row;
    G.row = 0;
    if (straddled) { player.wobble = Math.max(player.wobble, 0.5); audio.gate(0, true, g.x - player.x); }
    hud.gates(g.set.n, g.i, false);
    if (was > 2) audio.missed(0.5);
  },
  setDone(set) {
    addStyle(60 * set.n, `CLEAN RUN · ${set.n} GATES · ${(G.time - G.setT).toFixed(2)} s`, 'big');
    fill(14);
    rival.gap = clamp(rival.gap + 4, 0, 110);
    audio.setDone();
    haptic('success');
  },
  nearMiss(kind, dx) {
    R.nearMiss += 1;
    addStyle(kind === 'skier' ? 180 : 120, kind === 'skier' ? 'CLOSE CALL' : 'TREE LINE');
    fill(5);
    audio.nearMiss(kind, dx);
    haptic('light');
  },
  delivery(gate) {
    G.dropStreak += 1;
    R.deliveries += 1;
    R.streak = Math.max(R.streak, G.dropStreak);
    fill(16);
    rival.gap = clamp(rival.gap + (gate.perfect ? 11 : 7), 0, 110);
    const label = gate.perfect ? 'PERFECT DROP' : 'TOFU DELIVERED';
    addStyle(400 + 100 * Math.min(G.dropStreak - 1, 6) + (gate.perfect ? 250 : 0),
      G.dropStreak > 1 ? `${label} ×${G.dropStreak}` : label, 'big');
    audio.delivery(gate.perfect);
    haptic('success');
    if (R.deliveries === 1 && prog.s.tot.del === 0) hud.radio(...RADIO.firstDrop);
    entities.deliverAnim(player.eye(new THREE.Vector3()), gate);
  },
  missedDrop() {
    G.dropStreak = 0;
    rival.gap = clamp(rival.gap - 8, 0, 110);
    audio.missed();
    hud.announce('DROP MISSED — ROOK CLOSES IN', 'bad');
  },
  tofuArrived() { audio.parcel(); },
  passed(dx, big) { audio.pass(dx, big); },
};

const rivalEvents = {
  onSurge() {
    audio.surge();
    hud.radio(...RADIO.surge, 2600);
  },
  onCatch() {
    if (G.ghost || G.state !== 'run') { rival.caught = false; return; }
    if (G.invuln > 0 || G.helmets > 0) {
      // the first grab for the box misses
      if (G.invuln <= 0) { G.helmets -= 1; hud.announce('YOU HOLD ON TO THE BOX', 'good', 1800); audio.helmet(); }
      G.invuln = Math.max(G.invuln, 1.5);
      rival.caught = false; rival.gap = Math.max(rival.gap, 40);
      return;
    }
    haptic('heavy');
    audio.caught();
    endRun('caught', 'ROOK SNATCHED YOUR TOFU');
  },
};

// ---------- first-run coaching ----------
const TUT = [
  { t: 'HOLD THE LEFT OR RIGHT SIDE TO TURN', k: 'A / D  OR  ← →  TO TURN', done: () => G.tutL > 0.3 && G.tutR > 0.3 },
  { t: 'RED AND BLUE GATES: PASS CLOSE ON THE OUTSIDE', k: 'RED AND BLUE GATES: PASS CLOSE ON THE OUTSIDE', done: () => R.gates > 2 || G.time > 24 },
  { t: 'HOLD BOTH SIDES TO TUCK · LET GO AT AN EDGE TO JUMP', k: 'HOLD S TO TUCK · LET GO AT AN EDGE TO JUMP', done: () => R.tuck > 1 && (G.tutHop || R.jumps > 0) },
  { t: 'DOUBLE-TAP FOR THE RACING TUCK', k: 'SHIFT, OR SPACE TWICE, FOR THE RACING TUCK', show: () => G.meter >= CFG.boostCost, done: () => R.boosts > 0 },
  // not at the end of a racing tuck, and not at the edge of the piste: she would do as she is told
  { t: 'TOO FAST? HOLD ONE SIDE LONGER TO SKID AND STOP', k: 'TOO FAST? HOLD ONE SIDE LONGER TO SKID AND STOP', show: () => player.speed < (G.tutOn ? 24 : 19) && G.boostT <= 0 && player.e < -9, done: () => R.stops > 0 || player.braking > 0.6 },
  { t: 'IN THE AIR: HOLD ONE SIDE TO SPIN · BOTH TO GRAB', k: 'IN THE AIR: A / D TO SPIN · S TO GRAB', done: () => R.spin >= 180 || R.grabs > 0 || R.jumps >= 3 },
];
function updateTutorial(dt) {
  const s = TUT[prog.s.tut];
  if (!s) return;
  if (input.left && !input.right) G.tutL += dt;
  if (input.right && !input.left) G.tutR += dt;
  if (s.done() || prog.s.tut > 0 && G.tutT > 20) {         // done, or read often enough
    prog.s.tut += 1; prog.save();
    hud.hint(null);
    G.tutHold = 1.2; G.tutT = 0; G.tutOn = false;
    return;
  }
  if (G.tutHold > 0) { G.tutHold -= dt; return; }
  G.tutOn = G.time > 1 && (!s.show || s.show());
  if (G.tutOn) G.tutT += dt;
  hud.hint(G.tutOn ? (hud.touch ? s.t : s.k) : null);
}

// ---------- what the skis do to the snow ----------
const _s = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
let slideT = 0;
function workSnow(dt) {
  const p = player, k = p.sk, f = p.fig;
  if (p.crashed) {
    // a body sliding down the hill ploughs up a cloud of it
    slideT -= dt;
    if (slideT <= 0 && p.speed > 1.5 && k.c.y - heightAt(k.c.x, k.c.z) < 0.6) { slideT = 0.05; spray.burst(p.x, heightAt(p.x, p.z), p.z, k.n, k.v, clamp(p.speed / 38, 0.05, 0.45), 0.7); }
    return;
  }
  if (k.contact) spray.skis(dt, p.foot, k);
  // each ski its own line
  const slip = Math.abs(Math.sin(k.slip)), half = 0.5 * (1.5 * slip + 0.075 * Math.abs(Math.cos(k.slip))), soft = clamp(k.sink / 0.04, 0, 1), edge = Math.abs(k.edge);
  for (const [i, H] of [[0, 'L'], [1, 'R']]) {
    _s.copy(f.at['ski' + H].p).multiplyScalar(f.k).applyQuaternion(p.group.quaternion).add(p.group.position);
    tracks.mark(i, k.contact, _s.x, _s.z, k.v.x, k.v.z,
      lerp(lerp(half, 0.030, edge * (1 - slip)), Math.max(0.13, half * 0.8), soft),
      lerp(0.006 + 0.022 * edge * (1 - slip) + 0.012 * slip, 0.05 + k.sink * 0.9, soft), lerp(0.55 + 0.4 * Math.max(edge, slip), 0.95, soft), k.n);
  }
}
// people close by throw some as well
const near = { f: new THREE.Vector3(), r: new THREE.Vector3(), n: null, v: new THREE.Vector3(), side: 0, slip: 0, scrape: 0, sink: 0, s: { hard: 0 } };
function theirSnow(dt) {
  const one = (x, y, z, n, heading, speed, side, board) => {
    const d = Math.hypot(x - camera.position.x, z - camera.position.z);
    if (d > 70 || speed < 3) return;
    near.f.set(Math.sin(heading), 0, -Math.cos(heading)); near.n = n; near.r.crossVectors(near.f, _v.set(n.x, n.y, n.z)).normalize();
    near.v.copy(near.f).multiplyScalar(speed); near.v.y = -(near.v.x * n.x + near.v.z * n.z) / n.y;
    near.side = side; near.scrape = Math.abs(side) * speed * 0.10; near.sink = 0;
    spray.skis(dt, _s.set(x, y, z), near, clamp(1.1 - d / 65, 0.15, 0.7), board ? 1.5 : 1.6);
  };
  for (const q of entities.people.live) if (q.group.visible && !q.idle && !q.fall) one(q.x, q.y, q.z, q.n, q.heading, q.v, q.m.side ?? 0);
  if (rival.gap < 26) one(rival.x, heightAt(rival.x, rival.z), rival.z, rival.n, rival.heading, rival.speed, rival.side, true);
}

// ---------- share card ----------
function share() {
  render();
  const src = renderer.domElement, W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const s = Math.max(W / src.width, H / src.height);
  g.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
  const shade = g.createLinearGradient(0, H * 0.4, 0, H);
  shade.addColorStop(0, 'rgba(14,17,24,0)'); shade.addColorStop(1, 'rgba(14,17,24,0.92)');
  g.fillStyle = shade; g.fillRect(0, 0, W, H);
  const font = (w, px) => `${w} ${px}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = '#ff8a55'; g.font = font(700, 34); g.fillText('T O F U   R U N', W / 2, H - 400);
  g.fillStyle = '#ffffff'; g.font = font(200, 190); g.fillText(num(R.score), W / 2, H - 220);
  g.fillStyle = 'rgba(244,241,236,0.78)'; g.font = font(600, 38);
  g.fillText(`${num(R.dist)} m  ·  ${R.deliveries} drops  ·  LV ${prog.level} ${prog.title}`, W / 2, H - 130);
  const data = {
    title: 'TOFU RUN',
    text: `${num(R.score)} points delivering tofu down the mountain in TOFU RUN. Level ${prog.level} ${prog.title}.`,
  };
  try {
    // built in the same tick as the tap so the share sheet is allowed to open
    const bin = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], 'tofu-run.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) data.files = [file];
  } catch { /* text only */ }
  // where the browser keeps the share sheet shut, the words at least go onto the clipboard
  navigator.share(data).catch(async e => {
    if (e?.name === 'AbortError' || e?.name === 'InvalidStateError') return;      // closed without sharing, or already open
    const btn = hud.el.shareBtn, say = btn.textContent;
    let said = 'NOT POSSIBLE HERE';
    btn.disabled = true;
    try { await navigator.clipboard.writeText(data.text); said = 'TEXT COPIED'; } catch { /* nor that */ }
    btn.textContent = said;
    setTimeout(() => { btn.textContent = say; btn.disabled = false; }, 2200);
  });
}

// ---------- main loop ----------
function render(dt = 0) {
  player.fig.headless = player.pov = eye.inHead; player.fig.mine = !!(Q.post && post.supported);
  if (Q.post) {
    post.render(scene, camera, {
      exposure: 1,
      bloom: 0.45 + world.env.lamps * 0.25,
      kick: G.kick * 0.35 * motion,
      shutter: motion < 1 || G.state === 'menu' ? 0 : 1 / world.look.shutter, dt,
    });
  } else {
    renderer.render(scene, camera);
  }
}

function runLogic(sdt, boosting) {
  const p = player;
  if (p.popped) { audio.pop(); G.tutHop = true; haptic('light'); }
  if (p.justLaunched) audio.launch();
  if (p.landed) onLanded(p.landed);
  if (p.fence) {
    const { kind, hit } = p.fence;
    audio.fence(kind, hit);
    eye.jolt(clamp(hit / 10, 0.2, 0.9));
    haptic(hit > 5 ? 'heavy' : 'medium');
    spray.burst(p.foot.x, p.foot.y, p.foot.z, p.sk.n, p.sk.v, clamp(hit / 14, 0.1, 0.7));
    G.combo = 0;
    // a net catches you; wood does not
    if (kind !== 'net' && hit > 8) crash(kind === 'rail' ? 'a fence rail' : 'the snow fence');
  }
  if (G.state !== 'run') return;   // that ended the run

  G.invuln = Math.max(0, G.invuln - sdt);

  // the style chain only runs down while the skis are on the snow
  if (G.combo > 0 && p.grounded) {
    G.comboT -= sdt;
    if (G.comboT <= 0) G.combo = 0;
  }

  const dz = p.prevZ - p.z;
  if (dz > 0) G.score += dz;       // a point a metre

  updateTurns(sdt);
  if (p.grounded && p.inPowder && p.speed > 6) {
    const d = p.speed * sdt;
    R.powder += d; G.powderRun += d; G.score += d * 0.6;
  } else if (p.grounded && !p.inPowder) endPowder();

  rival.pace = difficulty(-p.z);
  rival.update(sdt, p, boosting, rivalEvents);
  if (G.state !== 'run') return;
  entities.update(sdt, p, world, callbacks);
  // the ski area ends a little way beyond the piste: out there the run is over
  if (p.e > BOUNDS) crash('bounds');
  if (G.state !== 'run') return;

  const z = zoneAt(-p.z);
  if (z.i > G.zone) {
    G.zone = z.i; R.zone = z.i;
    hud.zoneBanner(z.i + 1, zoneName(z.i), `${z.a.tag} · BONUS +${num(500 * z.i)}`);
    G.score += 500 * z.i;
    hud.radio(...RADIO.zone[z.ia]);
    audio.zone();
    haptic('medium');
  }

  G.missionT -= sdt;
  if (G.missionT <= 0) { G.missionT = 0.25; checkMissions(); }
  updateTutorial(sdt);
}

// how the camera is to look at what is going on
function film(dt) {
  const s = G.state, flow = G.boostT > 0;
  if (s === 'menu') eye.update(dt, 'menu', player);
  else if (s === 'countdown') eye.update(dt, 'countdown', player, clamp(G.countdownT / 3.1, 0, 1));
  else {
    const solid = world.sceneryCollidables(player.z);
    if (player.crashed) eye.update(dt, 'fall', player, 0, { solid });
    else if (s === 'caught' || rival.caught) eye.update(dt, 'caught', player, 0, { solid, other: rival.group.position });
    else eye.update(dt, 'run', player, 0, { solid, flow });
  }
}

let lastT = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - lastT) / 1000;
  lastT = now;
  if (!ready || Q.byHand) return;

  // step the picture quality down when the device cannot keep up
  // (below ~26 fps for a good part of two seconds; a phone capped at 30 fps
  // by low-power mode is left alone, and so are the first seconds of a run)
  if (!Q.pinned && G.state === 'run' && G.time > 2 && Q.i < TIERS.length - 1) {
    Q.n += 1;
    if (raw > 0.038) Q.slow += 1;
    if (Q.n >= 120) {
      if (Q.slow > 48) { Q.i += 1; applyQuality(); }
      Q.n = 0; Q.slow = 0;
    }
  }

  const dt = G.state !== 'paused' && G.state !== 'still' ? clamp(raw, 0, 0.05) : 0;
  if (dt) step(dt);
  render(dt);
  if (audio.todo) audio.prepare(G.state === 'menu' ? 5 : 2);
}

// one step of everything but the picture
function step(dt) {
  // a fall runs at half speed, so that one sees what happens
  G.timescale = lerp(G.timescale, G.state === 'crash' ? 0.5 : 1, damp(7, dt));
  const sdt = dt * G.timescale;
  G.time += G.state === 'run' ? sdt : dt;
  if (G.state === 'crash' || G.state === 'caught') {
    G.endT += dt;
    if (G.endT > (G.state === 'crash' ? 2.4 : 3.0)) { sprung = performance.now(); gameOver(G.endReason); }
  }

  // countdown sequencing
  if (G.state === 'countdown') {
    G.countdownT += dt;
    const step = Math.floor(G.countdownT);
    if (step !== G.countdownStep) {
      G.countdownStep = step;
      const labels = ['3', '2', '1', 'DROP'];
      if (step < 4) {
        hud.countdown(labels[step], step === 3);
        audio.countdown(step === 3);
      }
    }
    if (G.countdownT >= 3.1) {
      G.state = 'run';
      G.time = 0;
      setTimeout(() => { if (G.state === 'run') hud.show('none'); }, 500);
      hud.el.hud.classList.remove('hidden');
    }
  }

  input.lean = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  input.crouch = input.down || (input.left && input.right);

  const boosting = G.boostT > 0;
  if (G.state === 'run') {
    if (G.boostT > 0) G.boostT -= sdt;
    player.update(sdt, input, boosting);
    runLogic(sdt, boosting);
    workSnow(sdt); theirSnow(sdt);
  } else if (player.crashed) {
    player.update(sdt, input, false);
    rival.crashed?.(sdt, player);
    entities.people.update(sdt, player, camera, 1);
    workSnow(sdt); theirSnow(sdt);
  } else if (rival.caught) {
    // robbed: she stops, he rides off with the box
    player.update(sdt, { lean: player.d > 0 ? -1 : 1, crouch: false }, false);
    rival.update(sdt, player, false, rivalEvents);
    entities.people.update(sdt, player, camera, 1);
    workSnow(sdt); theirSnow(sdt);
  } else if (G.state !== 'gameover') {
    player.idle(dt); rival.idle(dt);
  }

  world.update(sdt, player, camera);
  film(dt);
  spray.update(sdt, camera, player);
  G.kick += ((boosting && G.state === 'run' ? 1 : 0) - G.kick) * damp(5, dt);

  const k = player.sk, moving = G.state === 'run' || G.state === 'caught';
  audio.update(dt, {
    state: G.state, running: G.state === 'run', moving, inHead: eye.inHead, speed: player.speed, tumble: player.crashed ? player.speed : 0,
    contact: k.contact && moving, airTime: player.grounded ? 0 : player.airTime, edge: k.edge, carve: player.carve, slip: k.slip, load: k.load, sink: k.sink,
    hard: player.hard, groomed: k.s.groomed, heading: player.heading, course: Math.atan(courseSlope(player.z)), spin: player.spin,
    push: player.o.push, stride: Math.sin(player.stance.phase * 3.1416), stance: player.stance, tuck: player.tuck, boosting,
    x: player.x, z: player.z, d: player.d, zone: zoneAt(-player.z), time: world.time, rival, people: entities.people.live, camera,
  });

  if (G.state === 'run' || G.state === 'crash' || G.state === 'caught') {
    const z = zoneAt(-player.z);
    hud.update({
      speed: player.speed, score: G.score, mult: mult(), comboLeft: G.comboT / CFG.comboWindow,
      dist: Math.max(0, -player.z), deliveries: R.deliveries,
      zoneT: z.t, zoneName: zoneName(z.i),
      meter: G.meter, cost: CFG.boostCost, boosting, rivalGap: Math.max(rival.gap, 0),
    });
  }
}

applySettings();
hud.show('menu');
refreshMenu();

// ---------- opening the curtain ----------
// Lay out the first kilometre, have every shader ready, wait for the pictures the
// trees and houses are painted with; then fade the mountain in.
async function open() {
  eye.reset(player);
  world.update(1 / 60, player, camera);
  film(1 / 60);
  const hidden = [];
  scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.setRenderTarget(Q.post ? post.scene : null);
  try { await renderer.compileAsync?.(scene, camera); } catch { /* compiled when first seen, then */ }
  renderer.setRenderTarget(null);
  for (const o of hidden) o.visible = false;
  // while those are on their way, work out the sounds; whatever is left is done bit by bit in the menu
  let here = false;
  const pictures = Promise.race([world.ready, new Promise(r => setTimeout(r, 12000))]).then(() => { here = true; });
  while (!here && !audio.prepare(8)) await new Promise(r => setTimeout(r));
  await pictures;
  // Not every graphics driver does what it promises. Draw one picture and look at it: if nothing arrives,
  // go on without multisampling, and if that does not help, without the film pipeline.
  while (Q.post && !post.works(scene, camera)) {
    if (post.most) post.most = 0; else post.supported = false;
    applyQuality();
  }
  ready = true;
  lastT = performance.now();
  root.classList.add('ready');
  if (prog.news) { celebrate(prog.news); prog.news = null; }
}
requestAnimationFrame(frame);
const opened = open();

// dev/debug handle (also used by the automated tests)
window.__tofu = {
  player, rival, G, world, entities, heightAt, audio, prog, hud, Q, input, post, crash, checkMissions, refreshMenu, eye, spray, tracks,
  courseX, courseSlope, pisteHalf, surfaceAt, knollInfo, pitchAt, renderer, opened,
  get R() { return R; },
  // put the rider down `s` metres from the start and hold the picture (for screenshots)
  still(s, lane = 0, speed = 20, then = null) {
    if (G.state !== 'still') { resetRun(); hud.show('none'); }
    G.state = 'run'; G.time = 5;
    player.place(-s, lane, speed, Math.atan(courseSlope(-s)));
    then?.(player);
    world.update(1 / 60, player, camera);
    eye.reset(player);
    for (let i = 0; i < 40; i++) eye.update(0.05, 'run', player, 0, { flow: false });
    world.update(0, player, camera);
    G.state = 'still';
  },
  camera, scene, step, render,     // with Q.byHand set, tests call these two themselves
};
