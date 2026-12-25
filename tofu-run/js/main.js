// ─────────────────────────────────────────────────────────────
// TOFU RUN — main loop, states, camera, input, scoring, missions
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, clamp, lerp, damp } from './config.js';
import { World, heightAt } from './world.js';
import { Player } from './player.js';
import { Rival } from './rival.js';
import { Entities } from './entities.js';
import { Sparks, SpeedLines, Trail } from './particles.js';
import { AudioSys } from './audio.js';
import { HUD } from './hud.js';
import { Post } from './post.js';
import { Progress, newRunStats, CHAPTERS, FINALE, RADIO, BOARDS, UPGRADES } from './progress.js';
import { zoneAt, zoneName, difficulty } from './zones.js';

const $ = id => document.getElementById(id);
const num = n => Math.round(n).toLocaleString('en-US');
const params = new URLSearchParams(location.search);
const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;

// ---------- renderer / scene ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdde8f6, 70, 520);

const camera = new THREE.PerspectiveCamera(CFG.fovBase, window.innerWidth / window.innerHeight, 0.1, 6000);
scene.add(camera);

// Quality ladder. The game starts at the top and steps down, once, each
// time the frame rate cannot be held; ?q=0…3 pins a tier.
const post = new Post(renderer);
const TIERS = [
  { pr: 2, post: true, msaa: 4 },
  { pr: 1.5, post: true, msaa: 2 },
  { pr: 1.25, post: false },
  { pr: 1, post: false },
];
const Q = {
  i: clamp(parseInt(params.get('q') ?? '0', 10) || 0, 0, TIERS.length - 1),
  pinned: params.has('q'), post: false, slow: 0, n: 0,
};
const _size = new THREE.Vector2();
let fovK = 1;
function applyQuality() {
  const t = TIERS[Q.i];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  // a tall screen sees very little to the sides: widen the view to make up for it
  fovK = camera.aspect < 1 ? 1 + (1 / camera.aspect - 1) * 0.5 : 1;
  camera.updateProjectionMatrix();
  Q.post = t.post && post.supported;
  if (Q.post) {
    renderer.getDrawingBufferSize(_size);
    post.setSize(_size.x, _size.y, t.msaa);
  }
}
applyQuality();
window.addEventListener('resize', applyQuality);

// ---------- systems ----------
const prog = new Progress();
const world = new World(scene);
const player = new Player(scene);
const rival = new Rival(scene);
const entities = new Entities(scene);
const sparks = new Sparks(scene, 1300);
const trail = new Trail(scene);
const speedLines = new SpeedLines(camera);
const audio = new AudioSys();
const hud = new HUD();
player.setColors(prog.board);

// taps you can feel: the native plugin inside the app, the web API elsewhere
function haptic(kind) {
  if (!prog.s.set.haptics) return;
  try {
    const H = window.Capacitor?.Plugins?.Haptics;
    if (H) {
      if (kind === 'success') H.notification({ type: 'SUCCESS' });
      else H.impact({ style: kind.toUpperCase() });
    } else {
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
  orbChain: 0, orbT: 0,         // orbs picked up in quick succession
  countdownT: 0, countdownStep: -1,
  crashT: 0, crashReason: '',
  timescale: 1,
  zone: 0,
  helmets: 0, invuln: 0,
  kick: 0, shake: 0,
  missionsDone: 0, missionT: 0,
  dropStreak: 0,
  cSide: 0, cHold: 0, cCounted: false, lastSide: 0, gap: 9, links: 0,
  powderRun: 0,
  tutL: 0, tutR: 0, tutOllie: false, tutHold: 0,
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
}

function applySettings() {
  const s = prog.s.set;
  audio.setSfx(s.sfx);
  audio.setMusic(s.music);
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
    coins: prog.s.coins, board: Math.min(prog.s.board, prog.boardsUnlocked - 1),
    boards: BOARDS.map((b, i) => ({ name: b.name, locked: i >= prog.boardsUnlocked, suit: hex(b.suit), accent: hex(b.accent) })),
    upgrades: UPGRADES.map(u => ({
      id: u.id, name: u.name, desc: u.desc, max: u.cost.length,
      tier: prog.tier(u.id), price: prog.price(u.id), afford: prog.canBuy(u.id),
    })),
  }, id => {
    if (!prog.buy(id)) return;
    audio.buy(); haptic('success');
    renderGear();
  }, i => {
    if (!prog.setBoard(i)) return;
    player.setColors(prog.board);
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

const on = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); audio.ensure(); fn(e); });
on('gearBtn', openGear);
on('gearBtn2', openGear);
on('storyBtn', openStory);
on('settingsBtn', () => { audio.ui(); applySettings(); openSheet('settings'); });
on('privacyBtn', () => { audio.ui(); openSheet('privacy'); });
for (const id of ['gearClose', 'storyClose', 'settingsClose', 'privacyClose', 'luClose']) on(id, () => { audio.ui(); closeSheet(); });

for (const [id, key] of [['setSfx', 'sfx'], ['setMusic', 'music'], ['setHaptics', 'haptics']]) {
  on(id, () => {
    prog.s.set[key] = !prog.s.set[key];
    prog.save();
    applySettings();
    audio.ui();
    if (key === 'haptics') haptic('medium');
  });
}
let resetArmed = 0;
on('resetBtn', e => {
  const btn = e.currentTarget;
  if (performance.now() - resetArmed < 4000) {
    prog.reset();
    player.setColors(prog.board);
    applySettings();
    btn.textContent = 'PROGRESS ERASED';
    resetArmed = 0;
  } else {
    resetArmed = performance.now();
    btn.textContent = 'TAP AGAIN TO ERASE EVERYTHING';
    setTimeout(() => { if (resetArmed) btn.textContent = 'RESET ALL PROGRESS'; resetArmed = 0; }, 4000);
  }
});

// ---------- boost ----------
function tryBoost() {
  if (G.state !== 'run' || player.crashed) return;
  if (G.boostT > 0) { G.boostT = Math.min(G.boostT + 1.2, G.boostTime); return; }
  if (G.meter >= CFG.boostCost) {
    G.meter -= CFG.boostCost;
    G.boostT = G.boostTime;
    R.boosts += 1;
    audio.boost();
    haptic('medium');
    hud.boostFlash();
  } else {
    audio.boostDenied();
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
      if (G.state === 'run' || G.state === 'gameover' || G.state === 'crash') restart();
      break;
    case 'KeyP': case 'Escape':
      if (G.state === 'run') pause();
      else if (G.state === 'paused') unpause();
      break;
    case 'KeyM':
      G.muted = !G.muted;
      audio.setMuted(G.muted);
      if (G.state === 'run') hud.announce(G.muted ? 'MUTED' : 'SOUND ON', '', 800);
      break;
  }
});
window.addEventListener('keyup', e => { if (HELD[e.code]) input[HELD[e.code]] = false; });

// Touch: hold a side to carve, both sides to tuck, double-tap a side to boost.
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
  if (sheet || isUiTouch(e) || G.state !== 'run') return;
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
on('boostWrap', () => tryBoost());
on('pauseBtn', () => pause());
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
  } else if (G.state !== 'paused') {
    audio.hold(false);
  }
});

// ---------- state transitions ----------
function startRun() {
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
  hud.show('countdown');
}

function resetRun() {
  world.reset();
  entities.reset();
  sparks.reset();
  trail.reset();
  player.reset();
  rival.reset();
  clearInput();
  const m = prog.mods();
  player.mods = m;
  entities.magnet = m.magnet;
  Object.assign(G, {
    time: 0, meter: 30, boostT: 0, boostTime: CFG.boostTime + m.boostTime,
    score: 0, combo: 0, comboT: 0, orbChain: 0, orbT: 0, timescale: 1, zone: 0,
    helmets: m.helmets, invuln: 0, kick: 0, shake: 0, missionsDone: 0, missionT: 0, dropStreak: 0,
    cSide: 0, cHold: 0, cCounted: false, lastSide: 0, gap: 9, links: 0, powderRun: 0,
    tutL: 0, tutR: 0, tutOllie: false, tutHold: 0,
  });
  R = newRunStats();
  hud.hint(null);
  camPos.set(player.x, player.y + 3, player.z + 10);
  camLook.set(player.x, player.y + 1, player.z);
}

function restart() { startCountdown(); }

function toMenu() {
  resetRun();
  G.state = 'menu';
  refreshMenu();
  hud.show('menu');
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
  R.dist = Math.floor(-player.z);
  R.score = Math.floor(G.score);
  R.topSpeed = Math.max(R.topSpeed, Math.round(player.speed * 3.6));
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
      ['BEST TRICK', num(R.trick)],
      ['BEST COMBO', `${R.combo}`],
      ['CLOSE CALLS', `${R.nearMiss}`],
    ],
  });
  refreshMenu();
  audio.coin();
  if (out.rankUp) {
    hud.levelUp(out.rankUp);
    openSheet('levelup');
    audio.rankUp();
    haptic('success');
    if (out.rankUp.board) {
      // a new chapter hands over its board straight away
      prog.setBoard(prog.boardsUnlocked - 1);
      player.setColors(prog.board);
    }
  }
}

function crash(reason) {
  if (G.ghost || player.crashed || G.invuln > 0 || G.state !== 'run') return;
  sparks.burst(player.x, player.y + 0.6, player.z, 70, 1, 1, 1, 9, 0.9);
  sparks.burst(player.x, player.y + 0.4, player.z, 25, 0.6, 0.85, 1, 6, 1.1);
  G.shake = 1;
  haptic('heavy');
  G.combo = 0;
  if (G.helmets > 0) {
    // the helmet takes it: you stay up, slower, and flash for a moment
    G.helmets -= 1;
    G.invuln = 2.4;
    player.stumble();
    rival.gap = Math.max(rival.gap, 24);
    rival.caught = false;
    hud.announce('HELMET SAVE', 'good', 1600);
    hud.radio(...RADIO.helmet);
    audio.helmet();
    return;
  }
  player.crashed = true;
  G.state = 'crash';
  G.crashT = 0;
  G.crashReason = reason === 'skier' ? 'YOU TOOK OUT A SKIER'
    : reason === 'tree' ? 'YOU HIT A PINE TREE'
    : reason === 'edge' ? 'YOU CAUGHT AN EDGE'
    : reason === 'rival' ? 'ROOK SNATCHED YOUR TOFU'
    : `YOU HIT ${reason.toUpperCase()}`;
  hud.hint(null);
  audio.crash();
}

// Landing a spin sideways: you go down, get up and ride on — slower, with
// the chain gone and Rook a good deal closer.
function wipeout() {
  G.combo = 0;
  G.invuln = Math.max(G.invuln, 1.3);
  G.shake = Math.max(G.shake, 0.8);
  player.stumble();
  rival.gap = Math.max(rival.gap - 9, CFG.rivalCatch + 1.5);
  sparks.burst(player.x, player.y + 0.4, player.z, 50, 1, 1, 1, 7, 0.8);
  hud.trick('WIPEOUT', 0, 1, 'bad');
  hud.announce('ROOK CLOSES IN', 'bad');
  audio.sketchy(); audio.land(8);
  haptic('heavy');
}

// ---------- style scoring ----------
const mult = () => Math.min(1 + G.combo * CFG.comboStep, CFG.comboMaxMult);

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

const SPIN_PTS = { 180: 120, 360: 350, 540: 700, 720: 1200, 900: 1800, 1080: 2600 };
const GRABS = ['MUTE', 'TAIL GRAB', 'NOSE GRAB'];
let grabCount = 0;

function onLanded(L) {
  if (L.quality === 'bail') { wipeout(); return; }
  if (L.impact > 2) {
    audio.land(L.impact);
    sparks.burst(player.x, player.y + 0.2, player.z, Math.floor(L.impact * 3), 0.95, 0.97, 1, 4.5, 0.5);
    G.shake = Math.max(G.shake, clamp(L.impact * 0.06, 0, 0.7));
    haptic(L.impact > 6 ? 'medium' : 'light');
  }
  if (L.air < 0.4) return;
  R.jumps += 1;
  R.air = Math.max(R.air, Math.round(L.air * 10) / 10);

  let name = '', pts = 0;
  if (L.deg >= 180) {
    name = `${L.wasSwitch ? 'SWITCH ' : ''}${L.dir > 0 ? 'FRONTSIDE' : 'BACKSIDE'} ${L.deg}`;
    pts += SPIN_PTS[L.deg] ?? 2600 + (L.deg - 1080) * 4;
  }
  if (L.grab > 0.3) {
    const g = L.dir > 0 ? 'INDY' : L.dir < 0 ? 'METHOD' : GRABS[grabCount++ % GRABS.length];
    name += (name ? ' ' : '') + (L.grab > 0.9 ? 'TWEAKED ' : '') + g;
    pts += 150 + Math.min(L.grab, 1.5) * 240;
  }
  if (!name && L.air > 1.1) { name = 'BIG AIR'; pts = 40; }
  if (!name) return;
  pts += Math.round(L.air * 80);

  if (L.quality === 'sketchy') {
    hud.trick('SKETCHY LANDING', 0, 1, 'bad');
    audio.sketchy();
    haptic('medium');
    G.combo = 0;
    return;
  }
  if (L.deg >= 180) R.spin = Math.max(R.spin, L.deg);
  if (L.deg >= 360) R.spins360 += 1;
  if (L.grab > 0.3) R.grabs += 1;
  const got = addStyle(pts, name, pts >= 700 ? 'big' : '');
  R.trick = Math.max(R.trick, got);
  G.meter = clamp(G.meter + 4 + pts * 0.012, 0, CFG.meterMax);
  audio.trick(clamp(Math.floor(pts / 400), 0, 4));
  haptic(pts >= 700 ? 'success' : 'light');
}

function onGrindEnd(e) {
  if (e.dist < 2) return;
  R.grinds += 1;
  R.grindM += Math.round(e.dist);
  addStyle(Math.round(e.dist * (e.slide ? 22 : 15)), `${e.slide ? 'BOARDSLIDE' : '50-50'} · ${Math.round(e.dist)} m`);
  G.meter = clamp(G.meter + Math.min(e.dist * 0.5, 12), 0, CFG.meterMax);
}

// Linked carves: an edge held long enough counts; swapping straight to the
// other edge links them. The rhythm pays in speed, boost and points.
function updateCarve(dt) {
  const p = player;
  const side = p.grounded && p.carveIntensity > 0.3 && p.speed > 12 ? Math.sign(p.lean) : 0;
  if (side !== G.cSide) {
    if (G.cSide !== 0 && G.cHold >= 0.35) { G.lastSide = G.cSide; G.gap = 0; }
    G.cSide = side; G.cHold = 0; G.cCounted = false;
  }
  if (side === 0) {
    G.gap += dt;
    if (G.gap > 1.1 && p.grounded) G.links = 0;
    return;
  }
  G.cHold += dt;
  if (G.cCounted || G.cHold < 0.35) return;
  G.cCounted = true;
  G.links = G.lastSide === -side && G.gap < 1.1 ? G.links + 1 : 1;
  const n = G.links;
  R.links = Math.max(R.links, n);
  if (n < 2) return;
  p.speed += 0.35;
  G.meter = clamp(G.meter + 1.5, 0, CFG.meterMax);
  G.score += 20 * Math.min(n, 10);
  audio.link(n - 2);
  if (n === 4 || n === 8 || (n >= 12 && n % 4 === 0)) addStyle(50 * n, `LINKED CARVES ×${n}`);
}

function endPowder() {
  if (G.powderRun > 80) addStyle(Math.round(G.powderRun * 1.5), `FRESH TRACKS · ${Math.round(G.powderRun)} m`);
  G.powderRun = 0;
}

// ---------- entity callbacks ----------
const callbacks = {
  collectOrb(pos) {
    G.orbT = 2.4;
    G.orbChain += 1;
    const fill = 1 + Math.min(G.orbChain - 1, 8) * 0.25;
    G.meter = clamp(G.meter + CFG.orbFill * fill, 0, CFG.meterMax);
    R.orbs += 1;
    G.score += Math.round(25 * mult());
    // orbs keep a style chain alive between moves
    if (G.combo > 0) G.comboT = Math.max(G.comboT, 2.2);
    audio.orb(G.orbChain - 1);
    haptic('light');
    sparks.burst(pos.x, pos.y, pos.z, 16, 0.55, 0.95, 1, 5, 0.5);
  },
  crash,
  nearMiss(kind) {
    R.nearMiss += 1;
    addStyle(kind === 'skier' ? 180 : 120, kind === 'skier' ? 'CLOSE CALL' : 'TREE LINE');
    G.meter = clamp(G.meter + 5, 0, CFG.meterMax);
    audio.nearMiss();
    haptic('light');
  },
  grindStart(rail) {
    player.startGrind(rail);
    audio.grindOn();
    haptic('medium');
  },
  delivery(gate) {
    G.dropStreak += 1;
    R.deliveries += 1;
    R.streak = Math.max(R.streak, G.dropStreak);
    G.meter = clamp(G.meter + 16, 0, CFG.meterMax);
    rival.gap = clamp(rival.gap + (gate.perfect ? 11 : 7), 0, 110);
    const label = gate.perfect ? 'PERFECT DROP' : 'TOFU DELIVERED';
    addStyle(400 + 100 * Math.min(G.dropStreak - 1, 6) + (gate.perfect ? 250 : 0),
      G.dropStreak > 1 ? `${label} ×${G.dropStreak}` : label, 'big');
    audio.delivery();
    haptic('success');
    if (R.deliveries === 1 && prog.s.tot.del === 0) hud.radio(...RADIO.firstDrop);
    entities.deliverAnim(new THREE.Vector3(player.x, player.y + 1.1, player.z), gate);
  },
  missedGate() {
    G.dropStreak = 0;
    rival.gap = clamp(rival.gap - 8, 0, 110);
    audio.missed();
    hud.announce('DROP MISSED — ROOK CLOSES IN', 'bad');
  },
  tofuArrived(pos) {
    sparks.burst(pos.x, pos.y, pos.z, 22, 0.6, 1, 1, 5, 0.6);
  },
};

const rivalEvents = {
  onSurge() {
    audio.surge();
    hud.radio(...RADIO.surge, 2600);
  },
  onCatch() {
    crash('rival');
    if (G.state === 'run') rival.caught = false;   // saved or shielded: he gets another go
  },
};

// ---------- first-run coaching ----------
const TUT = [
  { t: 'HOLD THE LEFT OR RIGHT SIDE TO CARVE', k: 'A / D  OR  ← →  TO CARVE', done: () => G.tutL > 0.3 && G.tutR > 0.3 },
  { t: 'DOUBLE-TAP — OR TAP THE METER — TO BOOST', k: 'DOUBLE-TAP SPACE TO BOOST', show: () => G.meter >= CFG.boostCost, done: () => R.boosts > 0 },
  { t: 'HOLD BOTH SIDES TO TUCK · LET GO TO OLLIE', k: 'HOLD S TO TUCK · LET GO TO OLLIE', done: () => G.tutOllie },
  { t: 'IN THE AIR: HOLD ONE SIDE TO SPIN · BOTH TO GRAB', k: 'IN THE AIR: A / D TO SPIN · S TO GRAB', done: () => R.spin >= 180 || R.grabs > 0 || R.jumps >= 3 },
];
function updateTutorial(dt) {
  const s = TUT[prog.s.tut];
  if (!s) return;
  if (input.left && !input.right) G.tutL += dt;
  if (input.right && !input.left) G.tutR += dt;
  if (s.done()) {
    prog.s.tut += 1; prog.save();
    hud.hint(null);
    G.tutHold = 1.2;
    return;
  }
  if (G.tutHold > 0) { G.tutHold -= dt; return; }
  hud.hint(G.time > 1 && (!s.show || s.show()) ? (hud.touch ? s.t : s.k) : null);
}

// ---------- camera ----------
const camPos = new THREE.Vector3(0, 6, 14);
const camLook = new THREE.Vector3(0, 0, 0);
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
let fov = CFG.fovBase;

function updateCamera(dt) {
  const p = player;
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const rx = -fz, rz = fx; // right vector

  if (G.state === 'menu') {
    const a = G.time * 0.22;
    tmpV.set(p.x + Math.sin(a) * 9, p.y + 2.4, p.z + Math.cos(a) * 9);
    tmpV.y = Math.max(tmpV.y, heightAt(tmpV.x, tmpV.z) + 1.2);
    camPos.lerp(tmpV, damp(2.5, dt));
    camLook.lerp(tmpV2.set(p.x, p.y + 1, p.z), damp(4, dt));
    fov = lerp(fov, 55, damp(3, dt));
  } else if (G.state === 'countdown') {
    const t = clamp(G.countdownT / 3.2, 0, 1);
    const e = t * t * (3 - 2 * t);
    // sweep: hero close-up → chase position
    tmpV.set(p.x - 5, p.y + 1.4, p.z - 6);
    tmpV2.set(p.x - fx * CFG.camDist, p.y + CFG.camHeight, p.z - fz * CFG.camDist);
    camPos.lerpVectors(tmpV, tmpV2, e);
    camLook.set(p.x, p.y + 1.2, p.z);
    fov = lerp(48, CFG.fovBase, e);
  } else if (G.state === 'crash' || G.state === 'gameover') {
    camPos.y += dt * 1.2;
    camLook.lerp(tmpV2.set(p.x, p.y + 0.8, p.z), damp(5, dt));
    fov = lerp(fov, 60, damp(1.5, dt));
  } else {
    const boosting = G.boostT > 0;
    const speedN = clamp(p.speed / 40, 0, 1.2);
    const air = p.grounded ? 0 : clamp(p.airTime * 1.6, 0, 1);
    // pull back and up at speed and in the air; sit lower when tucked
    const dist = (CFG.camDist + speedN * 2.2 + (boosting ? 0.9 : 0) + air * 1.6) * (fovK > 1 ? 0.82 : 1);
    const swing = -p.lean * 2.1;
    tmpV.set(p.x - fx * dist + rx * swing, 0, p.z - fz * dist + rz * swing);
    // The camera sits well above the snow under it (it is uphill of the rider),
    // so the piste ahead fills the screen instead of a thin strip; higher still
    // on a tall screen. It follows the rider up when they leave the ground.
    const lift = Math.max(0, p.y - heightAt(p.x, p.z));
    tmpV.y = heightAt(tmpV.x, tmpV.z) + (fovK > 1 ? 5.0 : 3.5) + speedN * 0.5 + air * 0.5 - (p.tuck ? 0.5 : 0) + lift * 0.75;
    camPos.lerp(tmpV, damp(5.2, dt));
    const ahead = fovK > 1 ? 17 : 13;
    const ax = p.x + fx * ahead, az = p.z + fz * ahead;
    tmpV.set(ax, heightAt(ax, az) + 1.4 + lift * 0.45, az);
    camLook.lerp(tmpV, damp(8, dt));
    const targetFov = CFG.fovBase + (speedN * 14 + (boosting ? 13 : 0) + (p.tuck ? 3 : 0)) * (0.4 + 0.6 * motion);
    fov = lerp(fov, targetFov, damp(4, dt));
    // powder judder
    if (p.inPowder && p.grounded && p.speed > 8) G.shake = Math.max(G.shake, 0.1);
  }

  camera.position.copy(camPos);
  if (G.shake > 0.002) {
    const s = G.shake * 0.5 * motion;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    G.shake *= 1 - damp(7, dt);
  }
  camera.lookAt(camLook);
  camera.rotateZ(-player.lean * 0.045 * motion);
  camera.fov = fovK === 1 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * fovK) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}

// ---------- spray, sparks, tracks ----------
function emitSpray(dt) {
  const p = player;
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const rx = -fz, rz = fx;

  // the line left in the snow
  const riding = p.grounded && !p.crashed;
  trail.update(riding, p.x, p.y + 0.04, p.z, rx, rz,
    p.inPowder ? 0.17 : 0.09 - Math.min(p.carveIntensity, 1) * 0.035,
    p.inPowder ? 0.6 : 0.16 + Math.min(p.carveIntensity, 1) * 0.36);
  trail.mat.color.setScalar(1 - world.env.night * 0.55);

  if (p.rail && !p.crashed) {
    // steel on steel
    for (let i = 0; i < Math.floor(160 * dt) + 1; i++) {
      sparks.emit(p.x + (Math.random() - 0.5) * 0.2, p.y + 0.05, p.z + (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 4, 1 + Math.random() * 3, 2 + Math.random() * 5,
        1.0, 0.55 + Math.random() * 0.3, 0.25, 0.25 + Math.random() * 0.25, 9);
    }
    return;
  }
  if (!riding) return;
  const carve = p.carveIntensity;
  const speedN = p.speed / 40;
  const boosting = G.boostT > 0;
  const side = Math.sign(p.lean) || 1;

  // hard carving → big white fan of snow
  const n = Math.floor(carve * carve * 130 * dt * (0.5 + speedN)) + (p.inPowder ? Math.floor(90 * dt * speedN) : 0);
  for (let i = 0; i < n; i++) {
    const back = 0.4 + Math.random() * 0.5;
    const jitter = (Math.random() - 0.5) * 0.4;
    const px = p.x - fx * back + rx * (side * 0.35 + jitter);
    const pz = p.z - fz * back + rz * (side * 0.35 + jitter);
    const spread = carve * (2.5 + Math.random() * 3.5);
    sparks.emit(
      px, p.y + 0.15, pz,
      rx * side * spread - fx * (1 + Math.random() * 2),
      1.4 + Math.random() * (2 + carve * 2.2),
      rz * side * spread - fz * (1 + Math.random() * 2),
      0.95, 0.97, 1.0,
      0.45 + Math.random() * 0.4, 9
    );
  }

  if (boosting) {
    for (let i = 0; i < Math.floor(240 * dt); i++) {
      sparks.emit(
        p.x - fx * 0.8 + (Math.random() - 0.5) * 0.3,
        p.y + 0.25 + Math.random() * 0.3,
        p.z - fz * 0.8 + (Math.random() - 0.5) * 0.3,
        -fx * (4 + Math.random() * 4), 0.5 + Math.random(), -fz * (4 + Math.random() * 4),
        0.35, 0.9, 1.0, 0.35 + Math.random() * 0.25, 2
      );
    }
  }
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
  shade.addColorStop(0, 'rgba(6,12,26,0)'); shade.addColorStop(1, 'rgba(6,12,26,0.92)');
  g.fillStyle = shade; g.fillRect(0, 0, W, H);
  const font = (w, px) => `${w} ${px}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = '#59e6ff'; g.font = font(700, 34); g.fillText('T O F U   R U N', W / 2, H - 400);
  g.fillStyle = '#ffffff'; g.font = font(200, 190); g.fillText(num(R.score), W / 2, H - 220);
  g.fillStyle = 'rgba(238,246,255,0.75)'; g.font = font(600, 38);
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
  navigator.share(data).catch(() => { /* closed without sharing */ });
}

// ---------- main loop ----------
function render() {
  renderer.toneMappingExposure = world.env.exposure;
  if (Q.post) {
    post.render(scene, camera, {
      exposure: world.env.exposure,
      bloom: 0.5 + world.env.glow * 0.4,
      kick: G.kick * 0.9 * motion,
    });
  } else {
    renderer.render(scene, camera);
  }
}

function runLogic(sdt, boosting) {
  const p = player;
  if (p.justLaunched) {
    if (p.ollied) { audio.ollie(); G.tutOllie = true; haptic('light'); }
    else audio.launch();
  }
  if (p.grindEnded) onGrindEnd(p.grindEnded);
  if (p.landed) onLanded(p.landed);
  if (G.state !== 'run') return;   // that landing ended the run

  G.invuln = Math.max(0, G.invuln - sdt);
  p.group.visible = G.invuln <= 0 || Math.floor(G.time * 14) % 2 === 0;

  // the style chain only runs down while the board is on the snow
  if (G.combo > 0 && p.grounded) {
    G.comboT -= sdt;
    if (G.comboT <= 0) G.combo = 0;
  }
  G.orbT -= sdt;
  if (G.orbT <= 0) G.orbChain = 0;

  const dz = p.prevZ - p.z;
  if (dz > 0) G.score += dz;       // a point a metre

  updateCarve(sdt);
  if (p.grounded && p.inPowder && p.speed > 10) {
    const d = p.speed * sdt;
    R.powder += d; G.powderRun += d; G.score += d * 0.6;
  } else if (p.grounded && !p.inPowder) endPowder();

  rival.pace = difficulty(-p.z);
  rival.update(sdt, p, boosting, rivalEvents);
  entities.update(sdt, p, world, callbacks);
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

let lastT = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - lastT) / 1000;
  lastT = now;
  const dt = Math.min(raw, 0.05);

  if (G.state === 'paused') { render(); return; }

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

  // slow-mo on crash
  if (G.state === 'crash') {
    G.timescale = lerp(G.timescale, 0.28, damp(6, dt));
    G.crashT += dt;
    if (G.crashT > 1.25) {
      G.timescale = 1;
      gameOver(G.crashReason);
    }
  } else {
    G.timescale = lerp(G.timescale, 1, damp(6, dt));
  }
  const sdt = dt * G.timescale;
  G.time += G.state === 'run' ? sdt : dt;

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
    if (G.countdownT >= 3.7) {
      G.state = 'run';
      G.time = 0;
      hud.show('none');
    }
  }

  input.lean = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  input.crouch = input.down || (input.left && input.right);

  const boosting = G.boostT > 0;
  const live = G.state === 'run' || G.state === 'crash';
  if (live) {
    if (G.boostT > 0) G.boostT -= sdt;
    player.update(sdt, input, boosting);
    if (G.state === 'run') runLogic(sdt, boosting);
    emitSpray(sdt);
  } else if (G.state === 'menu') {
    // idle rider sway on the start line
    player.rig.rotation.z = Math.sin(G.time * 1.2) * 0.05;
  }

  world.update(sdt, player, camera);
  entities.setGlow(world.env.glow);
  sparks.update(sdt);
  speedLines.update(dt, G.state === 'run' ? player.speed : 0, boosting);
  updateCamera(dt);
  G.kick += ((boosting && G.state === 'run' ? 1 : 0) - G.kick) * damp(5, dt);

  audio.update(dt, {
    running: G.state === 'run',
    speed: G.state === 'run' ? player.speed : 0,
    carve: player.carveIntensity,
    grounded: player.grounded,
    powder: player.inPowder,
    grinding: !!player.rail && G.state === 'run',
    boosting, combo: G.combo,
  });

  if (live) {
    const z = zoneAt(-player.z);
    hud.update({
      speed: player.speed, score: G.score, mult: mult(), comboLeft: G.comboT / CFG.comboWindow,
      dist: -player.z, deliveries: R.deliveries,
      zoneT: z.t, zoneName: zoneName(z.i),
      meter: G.meter, cost: CFG.boostCost, boosting, rivalGap: rival.gap,
    });
  }

  render();
}

applySettings();
refreshMenu();
hud.show('menu');
requestAnimationFrame(frame);

// dev/debug handle (also used by the automated tests)
window.__tofu = {
  player, rival, G, world, entities, heightAt, audio, prog, hud, Q, input, post, crash, checkMissions, refreshMenu,
  get R() { return R; },
};
