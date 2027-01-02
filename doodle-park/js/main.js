// Boot, the frame loop, and the way from the sketchbook to the islands, through a ride and home again.
import { U, renderer } from './mat.js';
import { Hub, STUDIO } from './hub.js';
import { Stage } from './stage.js';
import { Ride } from './ride.js';
import { Input, hush } from './input.js';
import { Quality, TIERS } from './quality.js';
import { THEME } from './world.js';
import { LEVELS } from './levels.js';
import { Friend, IDS, loadFriend, friendReady, wearPaint, PAINT } from './friend.js';
import { loadImg, image } from './paper.js';
import { photo, thing } from './things.js';
import { save, me, persist, calm, note, today } from './save.js';
import { ARTIST } from './artist.js';
import * as A from './audio.js';
import * as UI from './ui.js';
import * as C from './corners.js';
import { redraw } from './again.js';
const { min, max, abs, floor } = Math, on = UI.on, cv = document.getElementById('c'), TEST = location.hash.startsWith('#test'), input = new Input(document.getElementById('touch')); input.seen = UI.ring;
let R, Q, hub, stage, ride = null, mode = 'load', busy = true, W = 1, H = 1, played = 0, cur = -1, idle = 0, nags = 0, jar0 = 0, again = null, asked = false, told = false, gone = false, urged = false;
const hex = n => '#' + n.toString(16).padStart(6, '0'), SOFT = ['#9fdcf6', '#ffd23f', '#ffb3c4', '#a6dc7c'], cols = id => { const T = THEME[id]; return [hex(T.sky[1]), hex(T.land[0]), hex(T.side), '#ffd23f']; };
const app = { UI, input, calm, save, persist, W, H, quick: false };

// ---- picture size ----
function fit() { W = app.W = innerWidth; H = app.H = innerHeight; R.setSize(W, H, false); hub?.resize(W, H); ride?.resize(W, H); Q?.hold(1); draw(); }
let fitT; addEventListener('resize', () => { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(fit); });
function tier(t, [dpr, shadow]) { R.setPixelRatio(min(dpr, devicePixelRatio || 1)); const on_ = shadow > 0; for (const s of [hub, stage]) { const d = s?.light.d; if (!d) continue; if (d.shadow.mapSize.x !== shadow && on_) { d.shadow.mapSize.set(shadow, shadow); d.shadow.map?.dispose(); d.shadow.map = null; } d.castShadow = on_; } R.setSize(innerWidth, innerHeight, false); if (save.tier !== t) { save.tier = t; if (Q) persist(); } }
// Always onto the screen: a drawing that broke off in the middle of a shadow would leave the next ones on a hidden sheet for ever.
let bad = 0; const onto = s => { R.setRenderTarget(null); R.render(s.scene, s.cam); bad = 0; }, draw = () => { R.shadowMap.autoUpdate = true; if (ride) onto(stage); else if (hub) onto(hub); };
const theStage = () => { if (!stage) { stage = app.stage = new Stage(); app.fx = stage.fx; tier(Q.t, TIERS[Q.t]); } return stage; };

// ---- start ----
async function again3(f) { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 700 * (i + 1))); } }
async function boot() {
  UI.calmClass(); document.fonts?.load('40px Doodle', '画').catch(() => { }); try { R = app.R = renderer(cv, 1); } catch {
    // Taken away in this very moment, or not there at all. Twice more from the beginning, then say so.
    cv.addEventListener('webglcontextrestored', e => e.stopImmediatePropagation(), true); const n = history.state?.again || 0; if (n < 2) { history.replaceState({ again: n + 1 }, ''); setTimeout(() => location.reload(), 700 * (n + 1)); return; }
    UI.loading(0, window.phone ? '这台设备打不开 3D 画面。如果开了“锁定模式”，请为这个 App 关掉它。' : '这台设备打不开 3D 画面，请换个浏览器试试。'); return;
  }
  if (history.state?.again) history.replaceState(null, '');
  // Phones sometimes take the graphics away in the background. The ride waits and the picture comes back by itself. A fresh start is only the last resort:
  // when somebody has looked at nothing for seven seconds, whether the phone said a word about it or not.
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (ride && !busy) on.pause(); }); cv.addEventListener('webglcontextrestored', () => { redraw(); Q?.hold(2); fit(); }); let dark = 0; setInterval(() => { dark = !document.hidden && R.getContext().isContextLost() ? dark + 1 : 0; if (dark > 6) { dark = 0; persist(); location.reload(); } }, 1000); let n = 0; const all = [...LEVELS.map(l => loadImg('tiny', l.paper)), ...['sun', 'monkey'].map(k => again3(() => loadFriend(k)))]; all.forEach(p => p.then(() => UI.loading(.08 + ++n / all.length * .86), () => { })); await Promise.all(all);
  if (ARTIST && !me().name && save.players[0] === me()) me().name = ARTIST; hub = app.hub = new Hub(app); Q = new Quality((save.tier || 0) - 1, tier); if (save.paint) wearPaint(save.paint); fit(); hub.title(); hub.update(.016); draw(); UI.setFaces(portrait); by(); UI.loading(1); mode = 'title'; UI.show('title'); busy = false; requestAnimationFrame(tick); A.prime('hey', save.story ? ['title', 'mood'] : ['s1', 's2']);
  const E = IDS.map(id => () => again3(() => loadFriend(id)).catch(() => { })); for (const f of E.splice(0, 4)) await f(); setTimeout(() => /title|tale/.test(mode) && hub.warm(startAt()), 200); for (const f of E) await f(); setTimeout(theStage, 400);
}
const by = () => { const n = save.players[0].name; document.querySelector('#title .by').innerHTML = n ? `<span>小画家 ${UI.esc(n)} 的画</span>` : ''; };
// A round portrait of each friend; until the model is here, the drawing itself.
const P = {}; function portrait(id) { if (P[id]) return P[id]; if (R && friendReady(id) && !R.getContext().isContextLost()) { const f = new Friend(id), o = thing(id); f.dispose(); o.userData.friend?.setMood('happy', 9).update(.02, {}); const c = photo(R, o, 98, 98, { yaw: .12, size: id === 'rocket' ? 2.2 : 1.85 }); o.userData.friend?.dispose(); if (!R.getContext().isContextLost()) P[id] = c; return c; } const im = image('tiny', LEVELS.find(l => l.id === id)?.paper); if (!im?.width) return null; const c = document.createElement('canvas'), s = min(im.width, im.height); c.width = c.height = 98; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 98, 98); return c; }

// ---- fingers: one owner at a time ----
let g = null; const hands = {
  lane: () => 1, step: d => { if (mode === 'hub') (d < 0 ? on.prev : on.nextst)(); }, tap: () => { if (mode === 'hub') on.play(); },
  raw(t, x, y) {
    idle = 0; if (t === 'down') UI.hand(null); if (mode === 'scene') { hub.hands?.(t, x, y); return; } if (mode === 'title') { if (t === 'up' && x >= 0) on.start(); return; } if (mode !== 'hub') return; const n = performance.now();
    if (t === 'down') { g = { x0: x, y0: y, x, t: n, v: 0, far: 0 }; return; } if (!g) return; if (t === 'move') { const dx = x - g.x, dt = max(4, n - g.t); g.v = g.v * .5 + dx / dt * 500; g.x = x; g.t = n; g.far = max(g.far, abs(x - g.x0) * W); if (g.far > 12) hub.drag(dx); return; }
    const q = g; g = null; if (x < 0 || q.far > 12) { hub.drop(x < 0 || n - q.t > 90 ? 0 : q.v * .25); return; } const r = hub.tap(x, y); if (!r) return; if (r.go != null) { r.go < hub.i ? on.prev() : on.nextst(); } else if (r.studio) on[r.studio]?.(); else if (r.poke != null) { A.fx.pop(); A.say('w_' + LEVELS[r.poke].id, 2); } else if (r.play != null) on.play();
  },
};
function hold() { if (ride) return; if (busy || UI.panelOn() || !['hub', 'scene', 'title'].includes(mode)) input.disable(); else input.enable(hands); }
on.panel = open => { if (ride) return; if (open) input.disable(); else { g = null; hub.held = 0; hold(); cur = -1; } };

// ---- playground ----
const music = () => { A.music('park', 0); A.setHeat(0); };
/** Change scenes behind the crayon curtain. Nothing can be pressed until it has opened again. */
async function curtain(c, f) { busy = true; hold(); try { await UI.wipe(c, async () => { await f(); if (mode === 'hub') await hub.there(); Q.rise(); Q.hold(); draw(); }); } catch (e) { (R.getContext().isContextLost() ? console.log : console.error)(e); if (ride) endRide(); goHub(hub.i); } busy = false; hold(); if (gone) away(); }
function goHub(i) { C.stop(); hub.hands = null; UI.tray(''); UI.breath(''); hub.home(i, true); hub.refresh(); mode = 'hub'; cur = -1; idle = 0; nags = 0; UI.show('hub'); music(); A.prime(mooded() ? [] : ['mood', ...MOODS.map(m => 'md_' + m[0])], 'go', [i, i + 1, i - 1].map(j => LEVELS[j] && 'w_' + LEVELS[j].id), 'next', 'love', 'lock', 'jar', 'who'); }
/** When this browser still keeps the sound back, the hand shows a short tap once more. After that the game begins in any case. */
on.start = async () => { if (busy || mode !== 'title') return; A.unlock(); if (!urged && await A.needsTap()) { urged = true; UI.handOn('start'); return; } if (busy || mode !== 'title') return; A.applyVolumes(); music(); if (!save.story) tale(); else { const hi = A.talk(mooded() ? ['hey', 'title'] : ['hey'], .2); curtain(SOFT, () => goHub(startAt())).then(() => hello(hi)); } };
const startAt = () => { const n = hub.next(); return n >= 0 ? n : 0; };
// Four pictures. The storyteller speaks, and the monkey answers with his own voice. The words on the page are the words that are spoken.
const TALE = [[['hey', `嘿，${ARTIST || '小画家'}！`], ['s1', '嘘，你听！画本里，住着十个好朋友。']], [['s2', '可是呀，小猴子拿走了魔法蜡笔，画得到处都是！'], ['s2m', '嘿嘿，真好玩！']], [['s3m', '我也想，跟大家一起玩。'], ['s3', '原来呀，他只是不知道怎么说。']], [['s4', '走，我们坐上小车，去告诉他：一起玩吧！']]];
async function tale() { mode = 'tale'; hold(); UI.caption(''); UI.show('tale'); A.prime(TALE.flat().map(l => l[0])); await hub.story(async k => { for (const [id, t] of TALE[k]) { if (mode !== 'tale') return; UI.caption(t, id.endsWith('m') && 'monkey'); await A.talk([id], .9 + t.length * .16); } }); if (mode === 'tale') on.skiptale(); }
on.skiptale = () => { if (mode !== 'tale') return; mode = 'x'; hub.mode = 'hub'; A.hushVoice(); save.story = true; persist(); curtain(SOFT, () => goHub(startAt())); };
on.story = () => curtain(SOFT, async () => { hub.leaveNook(); hub.leaveTitle(); hub.buildBook(); hub.ring.visible = false; hub.fam.visible = true; hub.mode = 'story'; for (const id of IDS) { hub.climb(id, true); } hub.shot('title', true); UI.show(null); }).then(tale);
on.prev = () => { if (mode === 'hub' && hub.i > 0) { A.fx.swing(-.4); hub.go(hub.i - 1); idle = 0; } }; on.nextst = () => { if (mode === 'hub' && hub.i < STUDIO) { A.fx.swing(.4); hub.go(hub.i + 1); idle = 0; } }; on.studio = () => { if (mode === 'hub') { A.fx.swing(.4); hub.go(STUDIO); } };
on.who = () => UI.who(); on.family = () => UI.family(); on.parents = () => { note('parents'); UI.parents(); }; on.named = by; on.settings = () => { hub.refresh(); by(); cur = -1; for (const d in P) if (!friendReady(d)) delete P[d]; };
on.switched = love => { hub.refresh(); cur = -1; hub.go(startAt()); if (love) { A.say('love', 1); hub.fx.burst('heart', 0, 2.4, 2, 14, { up: 2.6, g: .2, spread: 2.4, color: [0xff5f7e, 0xffb3c4, 0xffffff] }); } };
// Once a day, never on the very first one: how are you today?
const MOODS = [['happy', '开心'], ['calm', '平静'], ['sad', '难过'], ['angry', '生气']], facePic = {};
// Once a day, after the first adventure: how do you feel? The faces come at once, the question waits until the greeting has been said.
const mooded = () => asked || !Object.keys(me().stars).length || save.moods.some(m => m[0] === today());
function hello(hi) { if (mode !== 'hub' || mooded()) return; asked = true; UI.moods(MOODS.map(([k, zh]) => [k, zh, facePic[k] ||= photo(R, thing(k), 112, 112, { yaw: .1, size: 1.72 })]), async k => { save.moods.push([today(), k]); if (save.moods.length > 60) save.moods.shift(); persist(); const s = hub.star; s.show = 1; s.to(-1.2, 5.4, 1, true).to(1.35, 3.3, 3.4); s.set(k === 'happy' ? 'happy' : 'calm', 3); A.fx.twinkle(); hub.fx.burst('heart', 1.3, 3.2, 3, 5, { up: 1.6, g: .2, color: 0xff8fa8 }); await A.talk(['md_' + k], 2.6); s.show = 0; if (k === 'angry' && mode === 'hub' && !busy && !UI.panelOn()) on.quiet(); }, hi); }

// ---- ride ----
on.play = () => { const i = hub.i; if (busy || mode !== 'hub' || i === STUDIO) return; if (hub.open(i)) { launch(i); return; } A.fx.boing(); hub.isles[i].wob = 1; A.talk(['lock']); const n = hub.next(); if (n >= 0) { const at = hub.i; setTimeout(() => { if (mode === 'hub' && hub.i === at && !busy) hub.go(n); }, 1500); } };
function launch(i) {
  if (busy) return; const L = LEVELS[i], p = me(); UI.hand(null); UI.resultStop(); again = null; A.prime('wake', 'ready', 'w_' + L.id); hub.isles[i].poke(); const need = again3(() => Ride.need(L));
  return curtain(cols(L.id), async () => { await need; theStage(); C.stop(); hub.leaveNook(); const r = new Ride(app, L, { mode: save.mode, first: !Object.keys(p.stars).length, seen: !!p.stars[L.id] }, q => finish(i, q)); await r.build(); mode = 'ride'; U.uBend.value.x = .0021; jar0 = save.jar; ride = r; R.compile(stage.scene, stage.cam); r.play().catch(e => { console.error(e); if (ride === r) curtain(SOFT, () => { endRide(); goHub(i); }); }); });
}
function endRide() { ride?.dispose(); ride = null; }
function finish(i, r) {
  const L = LEVELS[i], p = me(), first = !p.stars[L.id], all = first && LEVELS.every(l => l === L || p.stars[l.id]); p.stars[L.id] = max(p.stars[L.id] || 0, r.stars); const G = p.goals[L.id] ||= {}; for (const k in r.goals) if (r.goals[k]) G[k] = 1; const K = p.learn ||= {}; for (const [t, ok] of r.learn) { const q = K[t] ||= [0, 0]; q[1]++; if (ok) q[0]++; } p.score += r.n; r.gift = floor(save.jar / 25) > floor(jar0 / 25) && C.pensOpen() <= C.PENS.length; note('done', L.id); persist();
  curtain(cols(L.id), async () => { endRide(); await hub.isles[i].build(); hub.win(i, first); mode = 'res'; UI.show(null); music(); }).then(() => { if (mode !== 'res') return; again = { i, all, first }; UI.result(r, L, { nextColor: C.PENS[min(C.PENS.length - 1, C.pensOpen())] }); });
}
on.again = () => { if (!again || busy) return; const i = again.i; note('again', LEVELS[i].id); A.hushVoice(); launch(i); };
on.onward = () => { if (!again || busy) return; hush(700); const a = again; again = null; UI.resultStop(); A.hushVoice(); leave(a); };
on.move = () => { if (!again || busy) return; hush(700); const a = again; again = null; UI.resultStop(); A.hushVoice(); mode = 'scene'; hold(); after = () => leave(a, true); C.move(hub, LEVELS[a.i].id, () => on.leave()); };
function leave(a, cut) { const go = () => { const n = hub.next(); C.stop(); hub.home(cut ? a.i : null, cut); hub.shot('hub'); hub.refresh(); mode = 'hub'; cur = -1; idle = 0; nags = 0; UI.show('hub'); hold(); hub.go(n >= 0 ? n : (a.i + 1) % LEVELS.length); if (a.first && n >= 0) A.say('next', 1); if (a.all) setTimeout(() => mode === 'hub' && UI.cert(), 900); else rest(); }; if (cut) curtain(SOFT, go); else go(); }
/** Time to look out of the window. Only a grown-up starts the next round. */
function rest() { if (!save.rest || played < save.rest * 60 || UI.panelOn()) return false; A.music(null); UI.rest(() => { played = 0; music(); }); return true; }
on.pause = () => { if (!ride || busy || ride.paused || ride.state === 'load') return; ride.pause(); note('pause', ride.state); A.suspend(true); UI.pause(); };
on.resume = () => { if (!ride?.paused) return; UI.closePanel(); A.suspend(false); ride.resume(); Q.hold(.6); if (!A.speaking()) UI.askAgain(); }; // after a break nobody knows the question any more
on.quit = () => { if (!ride || busy) return; const i = LEVELS.indexOf(ride.L); note('quit', ride.state); UI.closePanel(); A.suspend(false); A.hushVoice(); persist(); curtain(cols(LEVELS[i].id), () => { endRide(); goHub(i); }); };
const away = () => { gone = true; if (ride && !busy) on.pause(); A.suspend(true); persist(); }, back = () => { gone = false; last = performance.now(); Q?.hold(1.5); if (!ride?.paused) A.suspend(false); };
document.addEventListener('visibilitychange', () => document.hidden ? away() : back()); window.phone?.meet(away, back); // an app is also told about calls and the control centre
addEventListener('pagehide', () => persist());

// ---- studio ----
let after = null; const corner = (c, f) => { if (busy || (mode !== 'hub' && mode !== 'scene')) return; A.hushVoice(); after = null; curtain(c, () => { mode = 'scene'; f(); }); };
on.leave = () => { if (busy || mode !== 'scene') return; A.hushVoice(); const f = after; after = null; if (f) { mode = 'x'; f(); return; } curtain(SOFT, () => { goHub(STUDIO); }); };
on.quiet = () => corner(['#b9d7f7', '#d9c8f5'], () => C.quiet(hub, () => on.leave())); on.makeup = () => corner(['#ffb3c4', '#ffd23f', '#9fdcf6'], () => C.makeup(hub, R, some => { if (some) A.say('m_paint', 2); }));
on.draw = () => { if (!busy && mode === 'hub') UI.draw(C.PENS, C.pensOpen(), c => corner(SOFT, () => C.pal(hub, c))); };
on.gallery = () => UI.gallery(save.pals, q => { hub.fx.burst('heart', 0, 2, 2, 8, { up: 2, g: .2, color: [0xff5f7e, 0xffb3c4] }); if (q.id) A.say('w_' + q.id, 0); }); on.pal = () => { if (hub.pl?.length) { A.fx.boing(); hub.fx.burst('heart', 0, 1.4, 1.6, 6, { up: 2, g: .2, color: [0xff5f7e, 0xffb3c4] }); } else on.draw(); };

// ---- keys, for grown-ups at a desk ----
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.repeat) return; if (ride) ride.paused ? on.resume() : on.pause(); else if (UI.panelOn()) UI.closePanel(); else if (mode === 'scene') on.leave(); });

// ---- frame ----
// One bad step is forgotten. A hundred without a single picture would be a game that stands still for ever: then it starts again, with all its stars.
let last = 0, acc = 0, odd = false; function tick(now) { requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (document.hidden || app.manual || !(raw > 0)) return; try { frame(raw); } catch (e) { if (!bad) console.error(e); if (++bad > 99) { bad = 0; persist(); location.reload(); } } }
function frame(raw) {
  if (R.getContext().isContextLost()) return;   // without a picture the world stands still
  const dt = min(.05, raw); if (ride) { if (ride.paused) return; played += dt; ride.update(dt); if (!ride) return; R.shadowMap.autoUpdate = true; if (!app.blind) onto(stage); Q.frame(raw * 1000); return; } if (!hub) return;
  const still = UI.panelOn(); acc += dt; if (still && acc < .062) return; const d = acc; acc = 0; if (!still) played += dt; hub.update(d); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = still || !(odd = !odd); if (!app.blind) onto(hub); if (!still) Q.frame(raw * 1000);
  if (mode !== 'hub') return; if (hub.i !== cur) { cur = hub.i; UI.hand(null); UI.hub(cur, hub.open(cur), STUDIO + 1); idle = 0; nags = 0; } if (still || busy) return; idle += dt; const fresh = !Object.keys(me().stars).length; if (idle > (nags ? 22 : fresh ? 2.2 : cur === STUDIO && !told ? 1.5 : 7) && nags < 3) { idle = 0; nags++; if (rest()) return; if (cur === STUDIO) { if (!told) { told = true; A.say('nook', 0); } } else if (hub.open(cur) && !me().stars[LEVELS[cur].id]) { A.say('go', 0); if (fresh) UI.handOn('play'); } }
}
if (TEST) window.game = { app, on, UI, A, save, LEVELS, C, PAINT, input, launch, goHub, frame, get hub() { return hub; }, get ride() { return ride; }, get stage() { return stage; }, get mode() { return mode; }, get busy() { return busy; }, get R() { return R; }, get Q() { return Q; }, set played(v) { played = v; } };
boot().catch(e => { console.error(e); UI.loading(1, '加载出错了，请刷新试试。'); });
