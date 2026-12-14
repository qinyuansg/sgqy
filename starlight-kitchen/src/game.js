/* Starlight Kitchen: the game itself. One visit runs through five steps:
     Ask   - tap the hungry friend to hear what they want (Bobo sometimes guesses first, and is wrong)
     Pick  - find the food on the recipe card; Bobo offers one and the child decides yes or no
     Stir  - stir the pot (drag circles or tap) and a nursery tune plays note by note while Bobo heats
     Taste - the friend tastes, something is missing, add it, taste again
     Share - count out a plate for every friend, then Bobo sends more to the town and a window lights up
   then a dance, a present, and now and then a treasure chest. */
import { ENG, rig, project } from './engine.js';
import { tween, sleep, anim, wait, E, Cancel, cancelAll, stopDeco, onFrame, TIME, rand, pick, shuffle, clamp, TAU, quiet } from './anim.js';
import { FOODS, PANTRY, TOPPINGS, SILLY, TUNES, POTS, TOWN, friendById, dishById } from './data.js';
import { S, SESSION, friendsOpen, difficulty, nextOrder, addStar, jarFull, openChest, openGift, finishOrder, dailyDue, claimDaily, markDay, sleepyDue, wakeUp } from './meta.js';
import { SND, VO, MUSIC } from './audio.js';
import { HIT } from './hit.js';
import { UI, IMG, tr, nameOf, LINES, lineText } from './ui.js';
import { FX } from './fx3d.js';
import { ST, V, shot, cut, showFriend, hideFriend, hideAllFriends, moveFriend, addThing, removeThing, clearThings, food, dish, popIn, popOut, wiggle, hop, fly, sprinkle, worldOf, foodColor, syncToys, adoptToy, sillSpot, applyLook, setDim } from './stage.js';
import { traySlot, rowSlots, rowFrame } from './layout.js';
import { buildGift, buildChest, buildStar, buildSpoon } from './props.js';
import { buildDecor } from './decor.js';
import { buildHat } from './bobo.js';
import { buildPot } from './pot.js';

export const G = { token: 0, mode: 'boot', step: -1, O: null, hintN: 0, awake: null, toldMemory: false, played: false };
const $ = id => document.getElementById(id);

/* ---------- small tools for the script ---------- */
const alive = t => { if (t !== G.token) throw new Cancel(); };
/* wait for something that is not on the game clock (a tap, a sound starting); stop here if the round was abandoned */
async function ext(p) { const t = G.token, v = await p; alive(t); return v; }
const tapOn = h => new Promise(res => { h.onTap = () => res(h); });
const P = (x, y, z) => V(x, y, z);
/* somebody's head, for a thought bubble to sit beside */
const headOf = c => (c === ST.bobo ? { at: out => c.headPos(out), r: .25 } : { at: out => c.headPos(out), r: .3 * (c.size || 1) });

function speakerOf(who) { return who === 'bobo' ? ST.bobo : who === 'narrator' ? null : ST.friends.get(who) || null; }
function whoName(who) { return who === 'narrator' ? '' : who === 'bobo' ? (S.lang === 'zh' ? '波波' : 'Bobo') : nameOf(friendById(who)); }
const readTime = text => clamp(.7 + [...text].length * (S.lang === 'zh' ? .2 : .06), 1.1, 5);

/* say a line: the clip plays, the words show, the speaker's mouth moves. With wait: false it returns as the line starts. */
async function say(id, { wait: block = true, pad = .12 } = {}) {
  const line = LINES[id]; if (!line) return;
  const text = lineText(id), cap = UI.caption(whoName(line.who), text);
  const v = await ext(VO.say(id));
  const dur = v.silent ? (v.dur ? Math.max(1, v.dur * .75) : readTime(text)) : v.dur;
  const sp = speakerOf(line.who);
  if (G.mouth) { G.mouth.cancel(); G.mouth = null; }
  if (sp && sp.root.visible) G.mouth = sp.speak(v.silent ? '' : v.env, dur);
  const p = sleep(dur + pad).then(() => UI.captionOff(cap));
  if (block) await p; else quiet(p);
}
const praise = () => say('n.praise.' + (1 + Math.floor(rand(6))), { wait: false });

function hintAfter(sec, fn) { const t = G.token, n = ++G.hintN; wait(sec).then(() => { if (t === G.token && n === G.hintN && TIME.speed > 0) fn(); }); }
function noHint() { G.hintN++; UI.hand(null); for (const h of HIT.list) h.glow(false); }
function setStep(i) { G.step = i; UI.track(i); if (i >= 0 && i < 5) SND.fx.step(i); }

/* a star pops out of the world and flies into the jar */
async function star(at, why) {
  const p = project(at, {});
  SND.fx.star(S.jar); FX.burst('star', at, { n: 12 });
  addStar(1);
  const line = why && S.orders < 3 ? say('n.star.' + why) : null;        // in the first visits each star says what it is for
  if (line) line.catch(() => {});
  await ext(UI.flyStar(p.x, p.y));
  UI.jar(true); SND.fx.ding(S.jar);
  if (line) await line;
}

/* ---------- the stage between visits ---------- */
function resetCounter() {
  const L = ST.L, pot = ST.pot, B = ST.bobo;
  HIT.clear(); UI.clearOrder(); clearThings(); FX.clear();
  pot.group.visible = true; pot.clear(); pot.body.rotation.z = 0; pot.body.position.y = 0; pot.lid.position.set(0, 1.6, 0); pot.lid.rotation.set(0, 0, 0);
  ST.K.heat = 0; ST.K.party = 0; SND.sizzle(false); MUSIC.setBase(1);
  B.reset(); B.place(L.boboX, L.boboZ, L.boboRy); B.root.rotation.z = 0;
  applyLook(); setDim(0); G.O = null;
}
function resetScene() { resetCounter(); hideAllFriends(); }

export function showTitle() {
  G.mode = 'title'; G.step = -1;
  resetScene(); cut('title');
  const L = ST.L, open = shuffle(friendsOpen()).slice(0, 3);
  const tr3 = L.titleRow;
  [-1, 0, 1].forEach((k, i) => { if (open[i]) { const c = showFriend(open[i], tr3.cx + k * tr3.dx, k ? L.row.zOdd : L.row.z, tr3.s, .3 + i * .25); c.setMood('happy'); wait(1.2 + i * .5).then(() => { if (G.mode === 'title') c.wave(1.6, i % 2 ? 1 : -1); }); } });
  ST.bobo.face('happy'); wait(.8).then(() => { if (G.mode === 'title') ST.bobo.wave(1.8); });
  ST.pot.lid.visible = true; ST.pot.lid.position.set(0, .368, 0); ST.pot.spoon.visible = false;
  UI.title(true); UI.track(-1); UI.jar();
  MUSIC.play('kitchen');
}

function abort() {
  G.token++; cancelAll(); stopDeco(); VO.stop(); noHint();
  if (G.stirOff) G.stirOff();
  UI.sleepy(false); G.awake = null;
}
export function home() { abort(); showTitle(); }

/* the Play button */
export function play() {
  SND.unlock(); SND.fx.tap();
  if (G.mode !== 'title') return;
  G.token++; cancelAll();
  UI.title(false);
  G.mode = 'play'; G.played = true;
  go(false);
}
const go = again => quiet(run(again)).catch(err => { console.error(err); home(); });

async function run(again) {
  const my = G.token;
  if (S.limit > 0 && SESSION.slept) { await sleepy(true); alive(my); }
  if (!again) { SND.fx.fanfare(); await intro(); } else { shot('main', .6); await sleep(.4); }
  for (;;) { await order(); alive(my); }
}

async function intro() {
  const B = ST.bobo;
  for (const c of [...ST.live]) hideFriend(c);
  shot('main', 1);
  ST.pot.lidOff();
  await say('n.title');
  if (S.orders === 0) { B.wave(1.6); await say('b.hello'); markDay(); }
  else if (dailyDue()) {
    claimDaily();
    UI.banner(tr('daily')); SND.fx.sparkle();
    await say('n.daily', { wait: false });
    for (let i = 0; i < 3; i++) { addStar(1); quiet(ext(UI.flyStar(ENG.w * (.3 + i * .2), ENG.h * .18, i * .22)).then(() => { UI.jar(true); SND.fx.ding(i); })); }
    await sleep(2.4); UI.bannerOff();
  } else { B.wave(1.2); await say('n.welcome', { wait: false }); await sleep(1.2); }
  await sleep(.3);
}

/* ---------- one visit ---------- */
async function order() {
  const L = ST.L, next = nextOrder();
  const O = G.O = { fid: next.friend, did: next.dish, dish: dishById(next.dish), D: difficulty(L.portrait), mistakes: 0, wrong: 0, left: [], tray: [], guests: [], lock: false };
  VO.warm([`f.${O.fid}.hello`, `f.${O.fid}.wish.${O.did}`, 'n.ask', 'n.here.' + O.fid, 'n.pick', 'n.pick2']);
  await arrive(O);
  await stepAsk(O);
  await stepPick(O);
  await stepStir(O);
  await stepTaste(O);
  await tada(O);
  const fin = await stepShare(O);
  await party(O);
  await rewards(O, fin);
}

async function arrive(O) {
  const L = ST.L, B = ST.bobo;
  UI.track(-1); shot('main', .8);
  /* Bobo can be tickled at any time; this target is made first, so everything made later lies on top of it */
  HIT.add({ id: 'bobo', at: out => B.headPos(out), r: .24, min: 64, label: whoName('bobo'), onTap: () => { if (B.dance) return; B.spin(); B.jump(.6); SND.fx.robot(); FX.burst('heart', B.topPos(V()), { n: 4 }); if (!VO.cur && rand() < .6) quiet(say('b.tap', { wait: false })); } });
  ST.pot.setSoup(0xbfe6f5, true); ST.pot.spoon.visible = true; ST.pot.restSpoon();
  let C = ST.friends.get(O.fid);
  if (C && ST.live.has(C) && C.root.visible) {                 // a brand-new friend is already standing there
    O.C = C; if (C.size !== L.friend.s) await ext(moveFriend(C, L.friend.x, L.friend.z, L.friend.s, .5));
    B.face('happy'); await say(pick(['b.ready.1', 'b.ready.2']));
    return;
  }
  SND.fx.doorbell(); B.face('wow');
  await say(pick(['n.doorbell.1', 'n.doorbell.2']), { wait: false });
  await sleep(1.1);
  C = O.C = showFriend(O.fid, L.friend.x, L.friend.z, L.friend.s); SND.fx.boing();
  await sleep(.5);
  B.lookAt(C.headPos(V())); B.face('happy'); FX.burst('star', C.topPos(V()), { n: 8 });
  await say('n.here.' + O.fid);
  C.wave(1.5); await say(`f.${O.fid}.hello`);
  B.lookAt(null);
  if (S.orders > 0 && rand() < .3) await say(pick(['b.ready.1', 'b.ready.2']));
}

/* ----- ASK: start from what the friend really wants ----- */
async function stepAsk(O) {
  const L = ST.L, B = ST.bobo, C = O.C;
  setStep(0); shot('ask', .9);
  B.moveTo(L.boboAsk[0], L.boboAsk[1], .7);
  let guess = null;
  if (O.D.guess && rand() < .4) {
    guess = pick(SILLY);
    B.face('think'); await sleep(.7); B.face('happy'); B.jump(.7); SND.fx.robot();
    UI.bubble(2, IMG.food(guess), headOf(B));
    await say('b.guess.' + guess);
    C.setMood('hmm');
    await say('n.ask2', { wait: false });
  } else await say('n.ask', { wait: false });
  const h = HIT.add({ id: 'ask', at: out => C.headPos(out), r: .4, tag: { icon: 'ask' }, label: tr('steps').ask });
  h.glow(true);
  hintAfter(6, () => { UI.hand(out => C.headPos(out)); quiet(say('n.hint', { wait: false })); });
  await ext(tapOn(h)); noHint(); h.remove();
  SND.fx.pop(); C.jump(.7);
  if (guess) { UI.bubble(2, IMG.food(guess), headOf(B), true); C.no(); B.face('oops'); SND.fx.no(); await say(`f.${O.fid}.nosilly`); UI.bubbleOff(2); }
  C.setMood('happy');
  UI.bubble(1, IMG.dish(O.did), headOf(C)); SND.fx.sparkle();
  await say(`f.${O.fid}.wish.${O.did}`);
  if (guess) { B.face('happy'); await say('b.guessoops'); }
  await star(C.topPos(V()), 'ask');
  if (S.orders < 2) await say('n.know'); else await sleep(.2);
  C.setMood('idle'); UI.bubbleOff(1);
}

/* ----- PICK: build the dish from parts; check the helper's suggestion ----- */
async function stepPick(O) {
  const L = ST.L, B = ST.bobo, C = O.C, needs = O.dish.needs.slice(), D = O.D;
  setStep(1); shot('pick', .9);                               // tall screens look down a little more, to tell the two rows of food apart
  B.moveTo(L.boboX, L.boboZ, .6); B.face('idle');
  UI.card.show(O.did, needs);
  const n = clamp(D.tray, needs.length + 1, L.tray.max), silly = n >= 4 ? 1 : 0;
  const others = shuffle(PANTRY.filter(f => !needs.includes(f))).slice(0, n - needs.length - silly);
  const ids = shuffle([...needs, ...others, ...(silly ? [pick(SILLY)] : [])]);
  O.left = needs.slice();
  O.tray = ids.map((id, i) => {
    const slot = traySlot(L, i, ids.length), obj = addThing(food(id), slot.x, 0, slot.z);
    popIn(obj, 1, .35, i * .08); wait(i * .08).then(() => SND.fx.pop());
    const it = { id, obj, slot, done: false };
    it.hit = HIT.add({ id: 'food-' + id, obj, r: .2, dy: .11, label: nameOf(FOODS[id]), onTap: () => quiet(tapFood(it)) });
    it.hit.enable(false);
    return it;
  });
  VO.warm(ids.map(id => 'n.food.' + id));
  await sleep(.4 + ids.length * .08);
  await say(S.orders < 2 ? 'n.pick' : 'n.pick2', { wait: false });
  for (const it of O.tray) it.hit.enable(true);
  O.picking = true;
  if (D.memory) wait(4.5).then(() => { if (G.O === O && O.picking && !O.lock) { UI.card.flip(true); SND.fx.whoosh(.08); if (!G.toldMemory) { G.toldMemory = true; quiet(say('n.memory', { wait: false })); } } });
  hintAfter(8, hintPick);
  await ext(new Promise(res => { O.pickDone = res; }));
  O.picking = false; noHint();
  for (const it of O.tray) if (!it.done) { it.hit.remove(); popOut(it.obj); }
  SND.fx.yes(); C.cheer(1); B.face('happy'); FX.burst('star', ST.pot.mouth(V()), { n: 12 });
  await sleep(.6);
  UI.card.hide();
}
export function peek() {
  const O = G.O; if (!O || !O.picking || !UI.card.flipped) return;
  UI.card.flip(false); SND.fx.tap();
  wait(2.6).then(() => { if (G.O === O && O.picking && !O.lock) UI.card.flip(true); });
}
function hintPick() {
  const O = G.O; if (!O || !O.picking || O.lock) return;
  const it = O.tray.find(t => !t.done && O.left.includes(t.id)); if (!it) return;
  it.hit.glow(true); UI.hand(out => worldOf(it.obj, .14, out)); hop(it.obj);
  if (UI.card.flipped) UI.card.flip(false);
  UI.card.flash(it.id);
  quiet(say(pick(['b.hint.1', 'b.hint.2']), { wait: false }));
}
async function toPot(obj, id) {
  const pot = ST.pot, m = pot.mouth(V()); m.y += .12;
  SND.fx.whoosh();
  await fly(obj, m, { dur: .5, height: .42, spin: rand(-2.5, 2.5) });
  await fly(obj, pot.surface(V()), { dur: .15, height: 0, scale: obj.scale.x * .55, ease: E.in2 });
  removeThing(obj);
  SND.fx.plop(); pot.plop(1); FX.burst('splash', pot.mouth(V()), { n: 10, color: pot.color.getHex() });
  pot.addBits(foodColor(id), 3); pot.mix(foodColor(id), .4);
}
async function tossOut(it) {
  const o = it.obj, to = P(o.position.x + rand(-1.4, 1.4), 2.9, o.position.z - 1.2);
  it.done = true; it.hit.remove();
  await fly(o, to, { dur: .7, height: .5, spin: 10, scale: .4, ease: E.out2 });
  removeThing(o);
}
async function tapFood(it) {
  const O = G.O; if (!O || !O.picking || it.done || O.lock) return;
  const id = it.id, C = O.C, B = ST.bobo;
  noHint();
  if (O.left.includes(id)) {
    it.done = true; it.hit.remove(); O.left.splice(O.left.indexOf(id), 1);
    await say('n.food.' + id, { wait: false });
    await toPot(it.obj, id);
    UI.card.tick(id); C.nod();
    if (!O.left.length) return O.pickDone();
    if (O.left.length === 1 && O.D.check && !O.checked && rand() < .7) { O.checked = true; await boboCheck(O); } else hintAfter(8, hintPick);
  } else if (SILLY.includes(id)) {
    it.done = true; it.hit.remove();
    await say('n.food.' + id, { wait: false });
    const m = ST.pot.mouth(V()); m.y += .12;
    await fly(it.obj, m, { dur: .5, height: .45, spin: 3 });
    SND.fx.boing(); if (id === 'duck') SND.fx.quack();
    ST.pot.plop(1.5); rig.bump(.4); C.setMood('happy'); C.jump(.8); B.face('wow');
    await fly(it.obj, P(m.x + rand(-1.3, 1.3), 2.9, m.z - 1.2), { dur: .7, height: .5, spin: 10, scale: .4, ease: E.out2 });
    removeThing(it.obj);
    await say(pick(['n.silly.1', 'n.silly.2']), { wait: false });
    await sleep(.8); B.face('idle'); C.setMood('idle');
    hintAfter(8, hintPick);
  } else {
    O.mistakes++; O.wrong++;
    SND.fx.no(); wiggle(it.obj); C.no();
    if (UI.card.flipped) UI.card.flip(false);
    if (O.wrong === 1 || rand() < .5) await say(pick(['n.wrong.1', 'n.wrong.2']), { wait: false });
    if (O.wrong >= 2) hintAfter(1.2, hintPick); else hintAfter(6, hintPick);
  }
}
/* Bobo offers the last ingredient. He is often wrong, so the child decides. */
async function boboCheck(O) {
  const L = ST.L, B = ST.bobo, C = O.C, need = O.left[0];
  O.lock = true; for (const t of O.tray) if (!t.done) t.hit.enable(false);
  const wrongs = O.tray.filter(t => !t.done && t.id !== need);
  const bad = wrongs.length > 0 && rand() < .6;
  const it = bad ? wrongs.find(t => SILLY.includes(t.id)) || pick(wrongs) : O.tray.find(t => !t.done && t.id === need);
  if (UI.card.flipped) UI.card.flip(false);
  O.offer = it.id;
  B.face('think');
  await ext(B.moveTo(it.slot.x - .3, it.slot.z - .12, .55));
  B.armR = 1; SND.fx.robot();
  const up = P(it.slot.x - .06, .8, it.slot.z - .12);
  await fly(it.obj, up, { dur: .35, height: .1 });
  B.face('happy');
  let again = false;
  for (;;) {
    await say(pick(['b.check.1', 'b.check.2']));
    const yes = await ext(UI.yesNo(again ? true : null));
    SND.fx.tap();
    if (!bad && yes) {
      B.armR = 0; SND.fx.yes(); FX.burst('star', up, { n: 10 });
      await say('b.checkright', { wait: false });
      it.done = true; it.hit.remove(); O.left = [];
      await toPot(it.obj, it.id); UI.card.tick(it.id);
      break;
    }
    if (!bad) { UI.card.flash(need); B.face('think'); await say('b.checklook'); B.face('happy'); again = true; continue; }
    if (!yes) {                                                   // well judged
      B.face('oops'); B.armR = 0; SND.fx.yes(); FX.burst('star', up, { n: 14 }); C.setMood('happy'); C.jump(.6);
      await say(pick(['b.checkoops.1', 'b.checkoops.2']));
      if (SILLY.includes(it.id)) await tossOut(it); else await fly(it.obj, P(it.slot.x, 0, it.slot.z), { dur: .35, height: .15 });
      break;
    }
    B.armR = 0; O.mistakes++;                                     // it went in, and the pot does not like it
    const m = ST.pot.mouth(V()); m.y += .12;
    await fly(it.obj, m, { dur: .5, height: .4, spin: 3 });
    SND.fx.blech(); ST.pot.plop(1.7); rig.bump(.5); B.face('oops'); C.setMood('hmm');
    if (SILLY.includes(it.id)) await tossOut(it); else await fly(it.obj, P(it.slot.x, 0, it.slot.z), { dur: .5, height: .6, spin: -3 });
    it.obj.rotation.z = 0;
    await say('b.blech');
    break;
  }
  B.face('idle'); C.setMood('idle');
  await ext(B.moveTo(L.boboX, L.boboZ, .5));
  O.lock = false; for (const t of O.tray) if (!t.done) t.hit.enable(true);
  if (!O.left.length) O.pickDone(); else hintAfter(5, hintPick);
}

/* ----- STIR: the child works, the robot helps ----- */
async function stepStir(O) {
  const L = ST.L, B = ST.bobo, pot = ST.pot, K = ST.K, C = O.C, tune = TUNES[O.dish.tune] || TUNES.twinkle;
  setStep(2); shot('stir', 1);
  await ext(B.moveTo(L.boboStir[0], L.boboStir[1], .6));
  B.lookAt(P(L.potX, .3, L.potZ + .75)); B.face('happy');
  anim(.9, k => { B.heat = k; K.heat = k; pot.heat = k; }); SND.sizzle(true); SND.fx.whir();
  await say('b.heat');
  await say('n.stir', { wait: false });
  MUSIC.setBase(.22);
  UI.notes(tune);
  const pad = $('stirpad'), total = tune.length;
  let idx = 0, acc = 0, last = null, finish;
  const done = new Promise(res => { finish = res; });
  const angle = e => { const c = project(pot.surface(V()), {}); return Math.atan2(e.clientY - c.y, e.clientX - c.x); };
  const tick = () => {
    while (idx < total && tune[idx] < 0) idx++;
    if (idx >= total) return;
    SND.note(tune[idx]); UI.noteOn(idx); idx++;
    if (idx === Math.ceil(total / 2) && S.orders > 0) quiet(say('b.hot', { wait: false }));
    pot.push(2.4); pot.plop(.3); FX.burst('note', pot.mouth(V()), { n: 1 }); if (rand() < .6) SND.fx.bubble();
    pot.mix(O.dish.soup, .16); C.jump(.22);
    while (idx < total && tune[idx] < 0) idx++;
    if (idx >= total) finish();
  };
  const stirHint = () => { UI.hand(out => pot.surface(out), true); quiet(say('n.stirmore', { wait: false })); };
  const down = e => { if (e.button > 0) return; last = angle(e); pot.stirTo(last); tick(); noHint(); hintAfter(6, stirHint); try { pad.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } };
  const move = e => {
    if (last == null) return;
    const a = angle(e); let d = a - last; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    last = a; acc += Math.abs(d); pot.stirTo(a); pot.push(d * 1.6);
    if (acc > 1.5) { acc = 0; tick(); }
  };
  const up = () => { last = null; };
  const key = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tick(); } };
  pad.hidden = false; pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); window.addEventListener('keydown', key);
  G.stirTick = tick;
  const off = () => { pad.hidden = true; pad.removeEventListener('pointerdown', down); pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up); pad.removeEventListener('pointercancel', up); window.removeEventListener('keydown', key); G.stirTick = null; };
  G.stirOff = off;
  hintAfter(4, stirHint);
  try { await ext(done); } finally { off(); G.stirOff = null; }
  noHint(); UI.notesOff(); pot.restSpoon(); MUSIC.setBase(1); pot.setSoup(O.dish.soup);
  SND.fx.yes(); SND.fx.sparkle(); FX.burst('star', pot.mouth(V()), { n: 16 });
  anim(.9, k => { B.heat = 1 - k; K.heat = 1 - k * .8; pot.heat = 1 - k * .72; }); SND.sizzle(false);
  B.face('happy'); B.cheer(1); C.cheer(1); B.lookAt(null);
  await say('n.stirdone');
}

/* ----- TASTE: test with one friend, listen, fix, test again ----- */
async function sip(O) {
  const C = O.C, pot = ST.pot, from = pot.surface(V());
  const sp = addThing(buildSpoon(pot.color.getHex()), from.x, from.y + .05, from.z, .01);
  sp.rotation.y = -Math.PI / 2; popIn(sp, 1.1, .2);
  C.lookAt(pot.mouth(V()));
  const m = C.mouthPos(V()); m.z += .14; m.y -= .02;
  await fly(sp, m, { dur: .65, height: .22 });
  C.eat(); SND.fx.slurp();
  await sleep(.3); popOut(sp, .2); await sleep(1); C.lookAt(null);
}
async function stepTaste(O) {
  const L = ST.L, B = ST.bobo, C = O.C;
  setStep(3); shot('taste', .9);
  B.moveTo(L.boboX, L.boboZ, .6);
  if (S.orders < 2) await say('n.taste'); else await sleep(.3);
  await sip(O);
  const want = O.want = pick(O.dish.fix);
  VO.warm(['b.topping.' + want, `f.${O.fid}.yum`, 'n.food.' + want]);
  C.setMood('hmm'); SND.fx.hmm();
  await say(`f.${O.fid}.hmm`);
  UI.bubble(1, IMG.food(want), headOf(C)); B.face('think');
  await say('b.topping.' + want, { wait: false });
  const ids = shuffle([want, ...shuffle(TOPPINGS.filter(t => t !== want)).slice(0, O.D.tier >= 1 ? 2 : 1)]);
  O.fix = ids.map((id, i) => {
    const x = L.fix.x0 + (i - (ids.length - 1) / 2) * L.fix.dx, obj = addThing(food(id), x, 0, L.fix.z);
    popIn(obj, 1.2, .35, i * .09); wait(i * .09).then(() => SND.fx.pop());
    const it = { id, obj, x };
    it.hit = HIT.add({ id: 'fix-' + id, obj, r: .22, dy: .13, label: nameOf(FOODS[id]), onTap: () => quiet(tapFix(it)) });
    return it;
  });
  O.fixing = true; O.fixWrong = 0;
  hintAfter(8, hintFix);
  await ext(new Promise(res => { O.fixDone = res; }));
  UI.bubbleOff(1); B.face('happy');
  await sip(O);
  C.setMood('happy'); C.cheer(1.2); FX.burst('heart', C.topPos(V()), { n: 12 }); SND.fx.yes();
  await say(`f.${O.fid}.yum`);
  await star(C.topPos(V()), 'taste');
  if (S.orders < 2) await say('n.fixed'); else await sleep(.2);
}
function hintFix() {
  const O = G.O; if (!O || !O.fixing) return;
  const it = O.fix.find(f => f.id === O.want); if (!it) return;
  it.hit.glow(true); UI.hand(out => worldOf(it.obj, .16, out)); hop(it.obj);
  quiet(say('n.fixpick', { wait: false }));
}
async function tapFix(it) {
  const O = G.O; if (!O || !O.fixing) return;
  noHint();
  if (it.id !== O.want) {
    O.mistakes++; O.fixWrong++; SND.fx.no(); wiggle(it.obj); O.C.no();
    await say('n.fixwrong', { wait: false });
    hintAfter(O.fixWrong >= 2 ? 1 : 4, hintFix);
    return;
  }
  O.fixing = false;
  for (const f of O.fix) f.hit.remove();
  await say('n.food.' + it.id, { wait: false });
  const m = ST.pot.mouth(V()); m.y += .4;
  await fly(it.obj, m, { dur: .5, height: .3 });
  anim(.7, (k, u) => { it.obj.rotation.z = Math.sin(u * Math.PI) * 2; }, E.lin);
  sprinkle(foodColor(it.id)); SND.fx.sparkle(); ST.pot.mix(foodColor(it.id), .1); ST.pot.addBits(foodColor(it.id), 2, 'leaf');
  await sleep(.75);
  for (const f of O.fix) popOut(f.obj);
  O.fixDone();
}

/* ----- the reveal ----- */
async function tada(O) {
  const L = ST.L, B = ST.bobo, C = O.C, pot = ST.pot;
  shot('main', .8);
  B.moveTo(L.boboX, L.boboZ, .5);
  pot.restSpoon(); pot.lidOn(); await sleep(.45); SND.fx.lid();
  SND.fx.roll(1.1); pot.rattle(1.15); B.face('wow'); C.setMood('wow');
  await sleep(1.2);
  const at = P(L.potX, 0, L.potZ);
  FX.burst('poof', P(at.x, .25, at.z), { n: 18 }); FX.burst('star', P(at.x, .4, at.z), { n: 20 }); SND.fx.poof(); SND.fx.fanfare(); rig.bump(.5);
  pot.group.visible = false; ST.K.heat = 0; pot.heat = 0;
  O.master = addThing(dish(O.did), at.x, 0, at.z, .01); popIn(O.master, 1.3, .5);
  anim(1.3, k => { O.master.rotation.y = (1 - k) * TAU; }, E.out3);
  B.cheer(1.2); C.cheer(1.2); FX.confetti(P(at.x, 1.4, at.z), 40, .9, 2.2);
  await say('n.tada');
  await say('n.dish.' + O.did);
  B.face('happy'); C.setMood('happy');
}

/* ----- SHARE: one good result becomes many ----- */
async function stepShare(O) {
  const L = ST.L, B = ST.bobo, C = O.C;
  setStep(4);
  const pool = shuffle(friendsOpen().filter(f => f !== O.fid)).slice(0, Math.min(O.D.guests, L.row.max - 1));
  const slots = rowSlots(L, pool.length + 1), mi = Math.ceil(pool.length / 2), rest = slots.filter((g, i) => i !== mi);
  const fr = O.frame = rowFrame(L, slots);
  shot('share', 1, fr);
  moveFriend(C, ...slots[mi], .7); C.slot = slots[mi];
  SND.fx.doorbell();
  O.guests = pool.map((id, i) => { const g = rest[i], c = showFriend(id, g[0], g[1], g[2], .2 + i * .2); c.slot = g; c.setMood('hmm'); wait(.2 + i * .2).then(() => SND.fx.boing()); return c; });
  const all = [C, ...O.guests].sort((a, b) => a.slot[0] - b.slot[0]);
  for (const c of all) c.fed = false;
  VO.warm(all.map((c, i) => 'n.count.' + (i + 1)));
  await say('n.share');
  B.moveTo(fr.bobo[0], fr.bobo[1], .6).then(() => { if (G.O === O) B.lookAt(P(O.master.position.x, .3, O.master.position.z + .9)); });
  B.face('happy'); B.jump(.8); SND.fx.robot();
  await say('b.copy');
  await say('n.serve', { wait: false });
  let served = 0, finish;
  const done = new Promise(res => { finish = res; });
  const hits = all.map(c => {
    const h = HIT.add({ id: 'serve-' + c.id, at: out => c.headPos(out), r: .34 * (c.size || 1) + .06, tag: { icon: 'heart', cls: 'gold' }, label: nameOf(friendById(c.id)), onTap: () => quiet(serve(c, h)) });
    h.glow(true); return h;
  });
  const serve = async (c, h) => {
    if (c.fed) return; c.fed = true; h.remove(); noHint();
    const n = ++served;
    B.pointing = 1; B.face('wow'); SND.fx.whir();
    const plate = addThing(dish(O.did), O.master.position.x, .05, O.master.position.z, .3);
    FX.burst('spark', worldOf(O.master, .2), { n: 10 });
    const to = P(c.slot[0], 0, c.slot[1] + L.plateDz);
    SND.fx.count(n - 1); UI.count(n, out => out.copy(to).setY(.35));
    await say('n.count.' + n, { wait: false });
    await fly(plate, to, { dur: .55, height: .55, scale: .9 * c.slot[2] });
    SND.fx.plop(); c.setMood('happy'); c.eat(); FX.burst('heart', c.topPos(V()), { n: 6 }); SND.fx.nom();
    B.pointing = 0; B.face('happy');
    if (served >= all.length) finish(); else { if (n === 2 && !VO.cur) quiet(say('b.copy2', { wait: false })); hintAfter(6, serveHint); }
  };
  const serveHint = () => { const c = all.find(x => !x.fed); if (c) UI.hand(out => c.headPos(out)); };
  hintAfter(7, serveHint);
  await ext(done);
  noHint(); for (const h of hits) h.remove();
  await sleep(.9); UI.countOff();
  SND.fx.yes(); for (const c of all) c.cheer(1);
  await say('n.all');
  /* and now for the whole town */
  const fin = finishOrder(O.fid, O.did, O.mistakes);
  B.face('love'); B.cheer(1.4); SND.fx.whir();
  shot('town', 1.3);
  /* the town swings with the camera, so the house we are aiming for is asked for again on every frame */
  const house = Math.max(0, S.town - 1), target = V(), aim = () => ST.city.target(house, target);
  aim();
  for (let i = 0; i < 5; i++) {
    const mini = addThing(dish(O.did), O.master.position.x, .2, O.master.position.z, .25);
    const off = P(rand(-2, 2), rand(-.5, 1.5), 0), to = V();
    anim(.2 + i * .13, null).then(() => { SND.fx.whoosh(.07); return anim(1, k => { to.copy(aim()).add(off); mini.position.lerpVectors(O.master.position, to, k); mini.position.y += Math.sin(k * Math.PI) * 1.6; mini.scale.setScalar(.25 + k * .5); mini.rotation.y = k * 9; }, E.io2); }).then(() => removeThing(mini));
  }
  await sleep(1.5);
  aim();
  if (fin.lit) { ST.city.lightNext(); SND.fx.star(3); SND.fx.sparkle(); FX.burst('star', target, { n: 26, scale: 5 }); }
  else { ST.city.fireworks(2.5); SND.fx.firework(); }
  await say('n.town');
  await star(target, 'share');
  return fin;
}

async function party(O) {
  const B = ST.bobo, all = [O.C, ...O.guests];
  shot('party', .9, O.frame ? { lx: O.frame.lx, hw: O.frame.hw * 1.06 } : null); MUSIC.play('party', .4); ST.K.party = 1; B.lookAt(null);
  for (const c of all) { c.dance = 1; c.setMood('happy'); } B.dance = 1; B.face('happy');
  SND.fx.cheer(); FX.confetti(P(0, 2.3, -.2), 70, 1.6, 1.2);
  if (S.orders <= 3) await say('n.party', { wait: false }); else await praise();
  const hits = all.map(c => HIT.add({ id: 'dance-' + c.id, at: out => c.headPos(out), r: .3, onTap: () => { c.jump(1.1); SND.fx.boing(); FX.burst('heart', c.topPos(V()), { n: 5 }); } }));
  hits.push(HIT.add({ id: 'dance-bobo', at: out => B.headPos(out), r: .28, onTap: () => { B.spin(); SND.fx.robot(); FX.burst('note', B.topPos(V()), { n: 5 }); } }));
  for (let i = 0; i < 16; i++) {
    for (const c of all) c.onBeat(i); B.onBeat(i);
    if (i % 4 === 2) FX.confetti(P(rand(-1.2, 1.2), 2.2, rand(-.5, .2)), 18, 1.2, 1);
    if (i === 3) { O.C.wave(1.4); await say(`f.${O.fid}.thanks`, { wait: false }); }
    if (i === 9) await say(rand() < .4 ? 'b.team' : pick(['b.yay.1', 'b.yay.2', 'b.yay.3']), { wait: false });
    const w = TIME.speed === 1 ? MUSIC.toBeat() : null;                // hop on the beat of the party tune when it is playing
    await sleep(w == null ? .5 : w < .2 ? w + MUSIC.cur.beat : w);
  }
  for (const h of hits) h.remove();
  for (const c of all) c.dance = 0; B.dance = 0; ST.K.party = 0;
  MUSIC.play('kitchen', .8);
}

/* ---------- presents, the chest, bedtime ---------- */
async function reveal(r, from) {
  const L = ST.L, B = ST.bobo, mid = P(L.gift.x, .62, L.gift.z);
  let obj, text, line, size = 1.5, after;
  if (r.kind === 'hat') {
    obj = buildHat(r.id); text = tr('newHat'); line = 'n.gift.hat'; size = 1.7;
    after = async () => { await fly(obj, B.topPos(V()), { dur: .5, height: .3, scale: 1 }); removeThing(obj); applyLook(); B.jump(1); B.spin(); SND.fx.yes(); FX.burst('star', B.topPos(V()), { n: 10 }); await say('b.hat'); };
  } else if (r.kind === 'pot') {
    const p = buildPot((POTS.find(x => x.id === r.id) || POTS[0]).c); p.empty(); p.spoon.visible = false; obj = p.group; text = tr('newPot'); line = 'n.gift.pot'; size = .8;
    after = async () => { await ext(popOut(obj)); applyLook(); };
  } else if (r.kind === 'toy') {
    obj = buildDecor(r.id); text = tr('newToy'); line = 'n.gift.toy';
    after = async () => {
      const i = Math.max(0, S.toys.indexOf(r.id)), to = sillSpot(i);
      shot('main', .9);
      await fly(obj, to, { dur: 1, height: .9, scale: 1 }); obj.userData.update = own; adoptToy(r.id, obj); SND.fx.ding(4); FX.burst('star', to.clone().setY(to.y + .2), { n: 10, scale: 2 });
      await sleep(.5);
    };
  } else { obj = buildStar(.17); text = tr('bonus'); line = 'n.gift.bonus'; size = 1.3; after = async () => { await ext(popOut(obj)); }; }
  let spinning = true; const own = obj.userData.update;
  obj.userData.update = (dt, t) => { if (own) own(dt, t); if (spinning) obj.rotation.y += dt * 1.9; };
  addThing(obj, from.x, from.y, from.z, .01);
  UI.banner(text);
  await fly(obj, mid, { dur: .6, height: .25, scale: size });
  await say(line);
  await sleep(.6);
  UI.bannerOff(); spinning = false; obj.rotation.y = 0;
  await after();
}

async function present() {
  const L = ST.L, B = ST.bobo;
  shot('gift', .9);
  B.moveTo(L.boboGift[0], L.boboGift[1], .6); B.face('wow');
  const papers = [[0xff5d8f, 0xffd23f], [0x4d8dff, 0xffffff], [0x2cc4a8, 0xff8fb5], [0x8a5cf0, 0xffd23f], [0xff8a2a, 0x4d8dff]];
  const gift = buildGift(...pick(papers)), g = addThing(gift.group, L.gift.x, 2.4, L.gift.z);
  g.userData.update = gift.update;
  await fly(g, P(L.gift.x, 0, L.gift.z), { dur: .6, height: 0, ease: E.outBounce }); SND.fx.boing(); rig.bump(.3);
  await say('n.gift', { wait: false });
  const h = HIT.add({ id: 'gift', obj: g, r: .3, dy: .17, label: tr('newToy') }); h.glow(true);
  hintAfter(5, () => { UI.hand(out => worldOf(g, .2, out)); quiet(say('n.hint', { wait: false })); });
  for (let i = 0; i < 3; i++) {
    await ext(tapOn(h)); noHint();
    gift.shake = .6 + i * .35; SND.fx.rattle(); hop(g, .05 + i * .03); FX.burst('spark', worldOf(g, .3), { n: 6 + i * 3 });
  }
  h.remove();
  SND.fx.pop(); SND.fx.fanfare(); gift.inner.visible = true;
  anim(.7, k => { gift.lid.position.set(k * .9, .24 + Math.sin(k * Math.PI) * .9 + k * .6, -k * .5); gift.lid.rotation.z = -k * 2.6; }, E.out2).then(() => { gift.lid.visible = false; });
  FX.burst('star', worldOf(g, .35), { n: 26 }); FX.confetti(worldOf(g, .7), 50, .6, 2.6);
  await reveal(openGift(), worldOf(g, .3));
  popOut(g);
}

async function chest() {
  const L = ST.L, B = ST.bobo;
  shot('gift', .8);
  SND.fx.big(); UI.jar(true);
  await say('n.jar');
  const ch = buildChest(), c = addThing(ch.group, L.gift.x, 2.5, L.gift.z);
  c.userData.update = ch.update;
  await fly(c, P(L.gift.x, 0, L.gift.z), { dur: .6, height: 0, ease: E.outBounce }); SND.fx.boing(); rig.bump(.5); B.face('wow');
  await say('n.chest', { wait: false });
  const h = HIT.add({ id: 'chest', obj: c, r: .34, dy: .2, label: tr('locked') }); h.glow(true);
  hintAfter(5, () => { UI.hand(out => worldOf(c, .25, out)); quiet(say('n.hint', { wait: false })); });
  await ext(tapOn(h)); noHint(); h.remove();
  ch.shake = 1; SND.fx.rattle(); await sleep(.55);
  SND.fx.creak(); await tween(.6, k => ch.setOpen(k), E.outBack); SND.fx.big();
  FX.burst('star', worldOf(c, .4), { n: 30 }); FX.confetti(worldOf(c, .9), 80, .8, 3);
  const r = openChest(); UI.jar();
  if (r.kind === 'friend') {
    UI.banner(tr('newFriend'));
    await say('n.newfriend');
    for (const f of [...ST.live]) hideFriend(f);
    popOut(c); await sleep(.5);
    shot('main', .8);
    const nf = showFriend(r.id, L.friend.x, L.friend.z, L.friend.s); SND.fx.boing(); FX.confetti(P(L.friend.x, 2, L.friend.z), 60, 1, 1.5);
    await sleep(.5);
    await say('n.here.' + r.id); nf.wave(1.5); nf.setMood('happy');
    await say(`f.${r.id}.hello`);
    UI.bannerOff();
  } else if (r.kind === 'dish') {
    const d = addThing(dish(r.id), c.position.x, .3, c.position.z, .01);
    d.userData.update = dt => { d.rotation.y += dt * 1.6; };
    UI.banner(tr('newDish'));
    await fly(d, P(L.gift.x, .66, L.gift.z + .1), { dur: .6, height: .2, scale: 1.5 });
    await say('n.newdish'); await say('n.dish.' + r.id);
    await sleep(.5); UI.bannerOff(); popOut(d); popOut(c);
  } else {
    UI.banner(tr('bonus'));
    for (let i = 0; i < 3; i++) { const s = addThing(buildStar(.14), c.position.x, .35, c.position.z, .01); anim(1.4, k => { s.position.set(c.position.x + (i - 1) * .34 * k, .35 + Math.sin(k * Math.PI) * .5 + k * .3, c.position.z); s.scale.setScalar(Math.max(.01, Math.sin(k * Math.PI) * 1.4)); s.rotation.y = k * 8; }, E.out2).then(() => removeThing(s)); }
    await say('n.gift.bonus'); await sleep(.6); UI.bannerOff(); popOut(c);
  }
}

async function graduation() {
  shot('town', 1.4); MUSIC.play('party', .5);
  ST.city.fireworks(8); UI.banner(tr('gradTitle'));
  quiet((async () => { for (let i = 0; i < 7; i++) { SND.fx.firework(); await sleep(1); } })());
  await say('n.townfull'); await say('n.grad');
  await sleep(2.5); UI.bannerOff(); MUSIC.play('kitchen', 1);
}

/* the kitchen gets sleepy: a natural place to stop. Only a grown-up's long press keeps it open. */
async function sleepy(again = false) {
  SESSION.slept = true; G.mode = 'sleepy';
  if (!again) {
    MUSIC.silence(1.6); SND.fx.lullaby(); shot('main', 1.5);
    anim(2.6, k => setDim(k), E.io2); ST.bobo.face('sleep');
    for (const c of ST.live) { c.setMood('idle'); c.wave(2); }
    await say('n.sleepy'); await say('b.bye', { wait: false });
  } else setDim(1);
  UI.sleepy(true); UI.hud(false);
  await ext(new Promise(res => { G.awake = res; }));
  G.awake = null; G.mode = 'play'; UI.sleepy(false); UI.hud(true); wakeUp();
  anim(1.2, k => setDim(1 - k), E.io2); MUSIC.play('kitchen'); ST.bobo.face('happy'); SND.fx.sparkle();
}
export function awake() { if (G.awake) G.awake(); }

async function rewards(O, fin) {
  const L = ST.L;
  UI.track(5);
  for (const o of [...ST.things]) popOut(o);
  /* the guests go home full and happy; the friend who asked stays in the middle to see the present */
  if (O.guests.length) {
    for (const g of O.guests) g.wave(.7);
    await sleep(.6);
    for (const g of O.guests) hideFriend(g);
    SND.fx.pop(); moveFriend(O.C, L.friend.x, L.friend.z, L.friend.s, .7);
  }
  await sleep(.3);
  await present();
  if (jarFull()) await chest();
  if (fin.townDone) await graduation();
  UI.jar();
  if (sleepyDue()) await sleepy();
  shot('main', .9); ST.bobo.moveTo(L.boboX, L.boboZ, .6); ST.bobo.face('happy');
  await say('n.next', { wait: false });
  await ext(UI.next(tr('next')));
  SND.fx.tap();
  /* whoever is coming next (a friend fresh out of a chest, say) stays at the counter; everybody else goes home */
  const stay = S.queue.length ? ST.friends.get(S.queue[0][0]) : null;
  const keep = stay && ST.live.has(stay) && stay.root.visible ? stay : null;
  for (const c of [...ST.live]) if (c !== keep) hideFriend(c);
  await sleep(.5);
  resetCounter();
  if (keep) { keep.setMood('idle'); keep.dance = 0; }
}

/* ---------- things that run all the time ---------- */
export function initGame() {
  const _m = V();
  onFrame(dt => {
    const pot = ST.pot;
    if (pot.group.visible && pot.heat > .08 && !pot.lid.visible) FX.steam(pot.mouth(_m), pot.heat, dt, .22);
  });
  /* a turned screen has a different layout: tidy up and start the visit again (stars and presents are kept) */
  ST.onLayout = () => {
    if (G.mode === 'title') return showTitle();
    if (G.mode === 'play' || G.mode === 'sleepy') { abort(); resetScene(); G.mode = 'play'; go(true); }
  };
  ENG.renderer.domElement.addEventListener('pointerdown', () => { SND.unlock(); });
}
export function pauseGame(p) { TIME.speed = p ? 0 : (window.__SK_SPEED || 1); }
export { say, resetScene };
