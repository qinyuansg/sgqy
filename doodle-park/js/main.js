// Boot, the frame loop, fingers, and the road from playground to ride and back.
import * as THREE from 'three';
import { preload, setAniso, image } from './assets.js';
import { LEVELS } from './levels.js';
import { ParkScene } from './park.js';
import { RunScene } from './run.js';
import * as A from './audio.js';
import * as UI from './ui.js';
import { save, persist, me } from './save.js';
const { min, max } = Math, on = UI.on, cv = document.getElementById('c');
let R, park, run = null, busy = false, paused = false, W = 1, H = 1, played = 0, nagT = 0, dpr = min(2, devicePixelRatio || 1), slow = 0, fast = 0, cur = 0;
try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { UI.loading(0, '这台设备打不开 3D 画面，请换个浏览器试试。'); throw new Error('WebGL unavailable'); }
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; setAniso(R.capabilities.getMaxAnisotropy());
function fit() { W = innerWidth; H = innerHeight; R.setPixelRatio(dpr); R.setSize(W, H, false); park?.resize(W, H); run?.resize(W, H); } addEventListener('resize', fit);
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
const cols = L => [...L.ink.c, L.sky[0], '#ffd23f'].filter((c, i, a) => a.indexOf(c) === i);

async function boot() {
  document.fonts?.load('40px Doodle').catch(() => { }); await preload(k => UI.loading(k * .9)); await new Promise(r => setTimeout(r, 30)); park = new ParkScene(); fit(); R.compile(park.scene, park.cam); UI.loading(1); requestAnimationFrame(tick); UI.show('title');
}
// ---- playground ----
function music() { A.music('park', 0); A.setHeat(0); }
function hub(i) { park.hub(); if (i != null) park.go(i); UI.show('hub'); cur = -1; nagT = 5; }
on.start = () => { A.unlock(); A.applyVolumes(); A.say('title', 2); music(); A.prime('story', 'wake', 'who'); if (!save.story) tale(); else { hub(max(0, park.next())); } };
let taleT; function tale() { park.story(true); UI.show('tale'); A.say('story', 1); A.fx.ooh(1); clearTimeout(taleT); taleT = setTimeout(on.skiptale, 9200); } on.story = tale;
on.skiptale = () => { if (!UI.shown('tale')) return; clearTimeout(taleT); save.story = true; persist(); park.story(false); hub(max(0, park.next())); };
on.prev = () => park.go(park.i - 1); on.nextst = () => park.go(park.i + 1); on.who = UI.who; on.cup = UI.cup; on.paint = UI.paint; on.crown = () => { on.hard = !on.hard; cur = -1; if (on.hard) A.fx.fanfare(); };
on.paintDone = () => { park.boss.setPaint(save.paint); A.say('m_paint', 2); A.fx.twinkle(); }; on.switched = love => { park.refresh(); cur = -1; park.go(max(0, park.next())); if (love) { A.say('love', 1); for (let i = 0; i < 10; i++) park.fx.sprite('st_heart_red', park.x + (Math.random() - .5) * 6, 2 + Math.random() * 4, 3, { life: 1.8, g: -1 }); } };
on.play = () => { const i = park.i; if (busy) return; if (!park.open(i)) { A.fx.boing(); park.wob = 1; const n = park.next(); if (n >= 0) setTimeout(() => park.go(n), 450); return; } launch(i); };
function launch(i, quick) { busy = true; park.go(i); UI.show(); const L = LEVELS[i]; A.prime('ready', 'm_come', 'm_hee', 'r_' + L.id, 'w_' + L.id); const go = () => UI.wipe(cols(L), () => { park.endWake(); start(i); }).then(() => { busy = false; }); if (quick) return go(); park.wake(i, go); if (me().stars[L.id]) park.act.quick = true; }
// ---- ride ----
function start(i) { run?.dispose(); const p = me(), L = LEVELS[i], hard = !!on.hard && !!p.stars[L.id]; UI.run.begin(L); UI.run.paused = false; run = new RunScene(L, i, UI.run, { hard, first: !Object.keys(p.stars).length }, r => finish(i, r, hard)); run.resize(W, H); R.compile(run.scene, run.cam); UI.show('hud'); paused = false; }
function finish(i, r, hard) {
  const L = LEVELS[i], p = me(), first = !p.stars[L.id], from = p.score, newAll = first && Object.keys(p.stars).length === 9; p.stars[L.id] = max(p.stars[L.id] || 0, r.stars); p.score += r.score; p.best[L.id] = max(p.best[L.id] || 0, r.score); if (hard) (p.crown ||= {})[L.id] = 1; const K = p.learn ||= {}; for (const [t, ok] of r.learn || []) { const q = K[t] ||= [0, 0]; q[1]++; if (ok) q[0]++; } persist(); busy = true;
  UI.wipe(cols(L), () => { run.dispose(); run = null; park.win(i, first); UI.show(); music(); }).then(() => { busy = false; setTimeout(() => { if (park.mode !== 'win') return; A.say('r_' + L.id, 2); UI.result(r, from, p.score); on.again = () => { UI.show(); launch(i, true); }; on.dance = () => dance(i, () => leave(i, newAll)); on.onward = () => first ? on.dance() : leave(i, newAll); }, first ? 1700 : 500); });
}
function dance(i, then) { park.move(i, true); UI.moves(LEVELS[i], () => park.jump(), ok => { if (ok) { me().score += 50; persist(); } park.move(i, false); then(); }); }
function leave(i, all) { park.refresh(); const n = park.next(); hub(n >= 0 ? n : i); if (all) setTimeout(UI.cert, 900); else if (n >= 0) A.say('next', 1); restCheck(); }
function restCheck() { if (save.rest && played > save.rest * 60) { UI.rest(() => { played = 0; }); return true; } }
on.pause = () => { if (!run || busy) return; paused = UI.run.paused = true; A.suspend(true); UI.pause(); }; on.resume = () => { UI.closePanel(); A.suspend(false); paused = UI.run.paused = false; }; on.quit = () => { UI.closePanel(); A.suspend(false); UI.run.stop?.(); const i = park.i; busy = true; UI.wipe(cols(LEVELS[i]), () => { run?.dispose(); run = null; paused = false; park.refresh(); music(); hub(i); }).then(() => busy = false); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (run && !paused && !busy) on.pause(); A.suspend(true); } else if (!paused) A.suspend(false); });
// ---- fingers ----
const P = { id: null, x0: 0, x: 0, t: 0, far: 0, v: 0 }, nx = e => e.clientX / W * 2 - 1, ny = e => 1 - e.clientY / H * 2;
addEventListener('pointerdown', e => { A.unlock(); if (e.target.closest?.('button,.shade,input')) return; if (run) { run.steer(nx(e)); P.id = e.pointerId; return; } if (P.id == null) Object.assign(P, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: performance.now(), far: 0, v: 0 }); });
addEventListener('pointermove', e => { if (run) { if (e.pointerType === 'mouse' || e.pointerId === P.id) run.steer(nx(e)); return; } if (e.pointerId !== P.id) return; const d = (e.clientX - P.x) / W * 2; P.x = e.clientX; P.v = P.v * .6 + d * .4; P.far = max(P.far, Math.abs(e.clientX - P.x0)); if (P.far > 9) park?.drag(d); });
const up = e => { A.unlock(); if (e.pointerId !== P.id) return; P.id = null; if (run || !park || park.mode !== 'hub') return; if (P.far > 9) { park.drop(-P.v * 8); return; } const r = park.tap(nx(e), ny(e)); if (!r) return; if (r.go != null) { A.fx.tap(); park.go(r.go); } else if (r.paper != null && park.open(r.paper)) on.play(); else if (r.ride != null) { const o = park.st[r.ride]; if (o.on) park.poke(r.ride); else on.play(); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('.panel')) e.preventDefault(); }, { passive: false });
const keys = {}; addEventListener('keydown', e => { if (e.target.closest?.('input')) return; const L = e.key === 'ArrowLeft' || e.key === 'a', Q = e.key === 'ArrowRight' || e.key === 'd'; if (run) { if (e.key === ' ' && UI.run.key) { e.preventDefault(); if (!e.repeat) UI.run.key(); } if (L) keys.l = 1; if (Q) keys.r = 1; if (e.key === 'Escape') paused ? on.resume() : on.pause(); return; } if (UI.shown('hub') && !UI.shown('pan')) { if (L) on.prev(); if (Q) on.nextst(); } }); addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = 0; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = 0; });
// ---- frame ----
let last = 0; function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = min(.05, raw || .016); last = now; if (document.hidden) return; if (!paused) { played += dt; quality(raw); }
  if (run) { if (!paused) { if (keys.l) run.nudge(-dt * 7); if (keys.r) run.nudge(dt * 7); run.update(dt); } if (run) R.render(run.scene, run.cam); return; }
  park.update(dt); if (UI.shown('hub')) { if (park.i !== cur) { cur = park.i; UI.hub(cur, park.open(cur)); } if ((nagT -= dt) < 0 && !UI.shown('pan')) { nagT = 16; if (!restCheck() && !me().stars[LEVELS[cur].id] && park.open(cur)) A.say('wake', 0); } } R.render(park.scene, park.cam);
}
// Old phones: fewer pixels first, then no shadows. Smooth motion matters more than sharp edges.
function quality(raw) { if (!raw || raw > .25) return; if (raw > .024) slow++; else fast++; if (slow + fast < 90) return; const bad = slow > 45; slow = fast = 0; if (!bad) return; if (dpr > 1) { dpr = max(1, dpr - .35); fit(); } else if (R.shadowMap.enabled) { R.shadowMap.enabled = false; for (const s of [park, run]) s?.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); } }
if (location.hash === '#test') window.game = { get park() { return park; }, get run() { return run; }, UI, on, save, A, LEVELS, start: launch };
boot().catch(e => { console.error(e); UI.loading(1, '加载出错了，请刷新试试。'); });
