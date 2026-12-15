/* Starlight Kitchen: everything drawn over the 3D scene with ordinary page elements: the step track and star jar,
   the recipe card, thought bubbles, captions, big buttons, the book and the grown-ups panel. */
import * as THREE from 'three';
import { project, pxPerUnit, thumb, ENG } from './engine.js';
import { TXT, STEPS, FRIENDS, DISHES, FOODS, HATS, POTS, TOYS, JAR, TOWN, friendById } from './data.js';
import { S, save, reset, friendsOpen, dishesOpen, hearts, mastery, level } from './meta.js';
import { buildFood, buildDish } from './foods.js';
import { buildFriend } from './plush.js';
import { buildHat } from './bobo.js';
import { buildPot } from './pot.js';
import { buildDecor } from './decor.js';
import { SND } from './audio.js';
import LINES_DATA from './lines.json';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const icon = (id, cls = '') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
export const tr = k => (TXT[S.lang] || TXT.en)[k] ?? TXT.en[k] ?? k;
export const nameOf = o => (o ? o[S.lang] || o.en : '');

export const LINES = Object.fromEntries(LINES_DATA.lines.map(l => [l.id, l]));
export const lineText = id => { const l = LINES[id]; return l ? l[S.lang] || l.en : ''; };

/* ---------- pictures of the 3D models, for cards, bubbles and the book ---------- */
export const IMG = {
  food: id => thumb('food:' + id, () => buildFood(id), { size: 160, yaw: .5, pitch: .5 }),
  dish: id => thumb('dish:' + id, () => buildDish(id), { size: 220, yaw: .4, pitch: .62 }),
  friend: id => thumb('friend:' + id, () => { const c = buildFriend(id); c.root.position.set(0, 0, 0); c.update(.016, 0); return c.root; }, { size: 220, yaw: .25, pitch: .1 }),
  hat: id => thumb('hat:' + id, () => buildHat(id), { size: 180, yaw: .4, pitch: .3 }),
  pot: p => thumb('pot:' + p.id, () => { const o = buildPot(p.c); o.empty(); o.spoon.visible = false; return o.group; }, { size: 180, yaw: .4, pitch: .45 }),
  toy: id => thumb('toy:' + id, () => buildDecor(id), { size: 180, yaw: .5, pitch: .3 }),
};

const anchors = [];                                   // things that follow a point in the 3D world
const _v = new THREE.Vector3(), _p = {};
function follow(node, at, opt = {}) { const a = { node, at, dx: 0, dy: 0, center: true, head: 0, side: 1, top: 6, ...opt }; anchors.push(a); placeAnchor(a); return a; }
function unfollow(node) { for (let i = anchors.length - 1; i >= 0; i--) if (anchors[i].node === node) anchors.splice(i, 1); }
function placeAnchor(a) {
  a.at(_v); project(_v, _p);
  const w = a.node.offsetWidth, h = a.node.offsetHeight;
  let x, y;
  if (a.head) {                                       // beside a head of this radius, up and to one side, never on the face
    const r = pxPerUnit(_v) * a.head;
    x = _p.x + a.side * (r * .78 + w * .5) - w / 2; y = _p.y - r * .95 - h * .62;
    if (y < a.top) x += a.side * Math.min(r * .5, a.top - y);      // pushed down by the top bar: slide further out
  } else { x = _p.x + a.dx * w - (a.center ? w / 2 : 0); y = _p.y + a.dy * h - (a.center ? h / 2 : 0); }
  x = Math.max(6, Math.min(ENG.w - w - 6, x)); y = Math.max(a.top, Math.min(ENG.h - h - 6, y));
  a.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}
/* the lowest pixel of the bar at the top, so that things in the world can keep clear of it */
function topSafe() { const hud = $('hud'); if (hud.hidden) return 6; const r = $('track').getBoundingClientRect(); return Math.max(6, r.bottom + r.height * .42); }

/* a button that only works when held down, so that small fingers do not wander into settings */
function holdButton(node, fn, ms = 1400) {
  let timer = 0;
  const stop = () => { clearTimeout(timer); timer = 0; node.classList.remove('holding'); };
  node.addEventListener('pointerdown', e => { if (e.button > 0) return; stop(); node.classList.add('holding'); timer = setTimeout(() => { stop(); fn(); }, ms); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) node.addEventListener(ev, stop);
  node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  node.addEventListener('contextmenu', e => e.preventDefault());
}
const once = (node, fn) => { let last = 0; node.addEventListener('click', e => { const n = performance.now(); if (n - last < 350) return; last = n; fn(e); }); };

let capToken = 0, handAnchor = null, bookTab = 'friends', handlers = {};

export const UI = {
  init(h) {
    handlers = h;
    $('track').innerHTML = STEPS.map(s => `<li data-step="${s}">${icon(s)}<b></b></li>`).join('');
    $('jarStars').innerHTML = Array.from({ length: JAR }, () => `<i>${icon('star')}</i>`).join('');
    once($('btnPlay'), () => h.play());
    once($('btnBook'), () => { SND.unlock(); SND.fx.tap(); UI.book.open(); });
    once($('btnLang'), () => { SND.unlock(); SND.fx.tap(); h.lang(S.lang === 'en' ? 'zh' : 'en'); });
    once($('btnHome'), () => { SND.fx.tap(); h.home(); });
    once($('bookClose'), () => { SND.fx.tap(); UI.book.close(); });
    once($('grownClose'), () => { SND.fx.tap(); UI.grown.close(); });
    once($('btnSleepHome'), () => { SND.fx.tap(); h.home(); });
    holdButton($('btnGrown'), () => { SND.unlock(); UI.grown.open(); });
    holdButton($('btnAwake'), () => h.awake());
    $('book').addEventListener('click', e => { if (e.target === $('book')) UI.book.close(); });
    $('grown').addEventListener('click', e => { if (e.target === $('grown')) UI.grown.close(); });
    once($('card'), () => h.peek && h.peek());
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { UI.book.close(); UI.grown.close(); } });
    UI.lang();
  },
  lang() {
    document.documentElement.lang = S.lang;
    document.title = tr('title');
    $('logoText').textContent = tr('title'); $('logoSub').textContent = tr('sub'); $('playText').textContent = tr('play');
    $('bookText').textContent = tr('book'); $('grownText').textContent = tr('gHold'); $('btnLang').textContent = S.lang === 'en' ? '中文' : 'English';
    $('loadTitle').textContent = tr('title'); $('gTitle').textContent = tr('gTitle');
    $('sleepyTitle').textContent = tr('sleepyTitle'); $('sleepyText').textContent = tr('sleepy'); $('awakeText').textContent = tr('grownHold');
    $('btnHome').setAttribute('aria-label', tr('home')); $('bookClose').setAttribute('aria-label', tr('gClose')); $('grownClose').setAttribute('aria-label', tr('gClose'));
    $('btnYes').setAttribute('aria-label', tr('yes')); $('btnNo').setAttribute('aria-label', tr('no')); $('btnSleepHome').setAttribute('aria-label', tr('home'));
    $('jar').setAttribute('aria-label', `${Math.min(JAR, S.jar)} / ${JAR}`);
    for (const li of $('track').children) { const s = li.dataset.step; li.querySelector('b').textContent = tr('steps')[s]; li.setAttribute('aria-label', tr('steps')[s]); }
    if (!$('book').hidden) UI.book.render();
    if (!$('grown').hidden) UI.grown.render();
  },
  orient(portrait) { document.body.classList.toggle('port', portrait); document.body.classList.toggle('land', !portrait); },
  update() { for (const a of anchors) placeAnchor(a); },

  loader: {
    progress(k, msg) { $('barFill').style.width = `${Math.round(4 + k * 96)}%`; if (msg) $('loadMsg').textContent = msg; },
    done() { $('loader').classList.add('gone'); setTimeout(() => { $('loader').hidden = true; }, 700); },
    fail(a, b) { const l = $('loader'); l.hidden = false; l.classList.remove('gone'); l.classList.add('fail'); $('loadMsg').innerHTML = ''; $('loadMsg').append(a, document.createElement('br'), b); },
    clear() { const l = $('loader'); l.classList.remove('fail'); l.classList.add('gone'); l.hidden = true; },
  },
  fade(on) { $('fade').classList.toggle('on', on); return new Promise(r => setTimeout(r, 520)); },

  title(show) { $('title').hidden = !show; $('hud').hidden = show; if (show) { $('lvlN').textContent = S.stars; $('lvl').hidden = S.stars < 1; $('lvl').setAttribute('aria-label', `${tr('level')} ${level()}, ${S.stars}`); } },
  hud(show) { $('hud').hidden = !show; },
  track(i) { [...$('track').children].forEach((li, n) => { li.classList.toggle('on', n === i); li.classList.toggle('done', n < i); }); },
  jar(pop) {
    const n = Math.min(JAR, S.jar);
    [...$('jarStars').children].forEach((s, i) => s.classList.toggle('on', i < n));
    $('jar').classList.toggle('full', S.jar >= JAR);
    $('jar').setAttribute('aria-label', `${n} / ${JAR}`);
    if (pop) { $('jar').classList.remove('pop'); void $('jar').offsetWidth; $('jar').classList.add('pop'); }
  },
  jarPoint() { const r = $('jar').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .6 }; },

  /* the words being spoken, with who is speaking */
  caption(who, text) {
    const t = ++capToken;
    if (!S.captions || !text) { $('caption').hidden = true; return t; }
    $('capWho').textContent = who || ''; $('capText').textContent = text; $('caption').hidden = false;
    return t;
  },
  captionOff(t) { if (t === capToken) $('caption').hidden = true; },

  card: {
    show(dishId, needs) {
      $('cardDish').src = IMG.dish(dishId); $('cardDish').alt = nameOf(DISHES.find(d => d.id === dishId));
      $('cardNeeds').innerHTML = '';
      for (const id of needs) { const n = el('div', 'need', `<img alt="${nameOf(FOODS[id])}" src="${IMG.food(id)}"><i>${icon('check')}</i>`); n.dataset.food = id; $('cardNeeds').append(n); }
      $('card').classList.remove('flip'); $('card').hidden = false;
    },
    tick(id) { const n = $('cardNeeds').querySelector(`[data-food="${id}"]:not(.ok)`); if (n) n.classList.add('ok'); },
    flash(id) { const n = $('cardNeeds').querySelector(`[data-food="${id}"]:not(.ok)`); if (n) { n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); } },
    flip(back) { $('card').classList.toggle('flip', back); },
    get flipped() { return $('card').classList.contains('flip'); },
    hide() { $('card').hidden = true; },
  },

  /* a thought bubble beside somebody's head; which = 1 for friends (up and right), 2 for Bobo (up and left).
     head = { at(out): centre of the head in the world, r: its radius } */
  bubble(which, src, head, cross = false) {
    const b = $(which === 2 ? 'bubble2' : 'bubble'), img = $(which === 2 ? 'bubble2Img' : 'bubbleImg');
    img.src = src; b.querySelector('.x')?.remove();
    if (cross) b.insertAdjacentHTML('beforeend', icon('cross', 'x'));
    b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    unfollow(b); follow(b, head.at, { head: head.r, side: which === 2 ? -1 : 1, top: topSafe() });
  },
  bubbleOff(which) { const b = $(which === 2 ? 'bubble2' : 'bubble'); b.hidden = true; unfollow(b); },

  /* the two big buttons for "is Bobo right?" */
  yesNo(pulse) {
    return new Promise(done => {
      const yn = $('yn'), yes = $('btnYes'), no = $('btnNo');
      yes.classList.toggle('pulse', pulse === true); no.classList.toggle('pulse', pulse === false);
      yn.hidden = false;
      const fin = v => { yes.onpointerdown = no.onpointerdown = yes.onclick = no.onclick = null; yn.hidden = true; UI.yesNoCancel = null; done(v); };
      yes.onpointerdown = e => { if (!e.button) fin(true); }; no.onpointerdown = e => { if (!e.button) fin(false); };
      yes.onclick = () => fin(true); no.onclick = () => fin(false);
      UI.yesNoCancel = () => { yes.onpointerdown = no.onpointerdown = yes.onclick = no.onclick = null; yn.hidden = true; };
    });
  },
  yesNoCancel: null,

  notes(seq) { $('notes').innerHTML = seq.map(s => `<i class="${s < 0 ? 'gap' : ''}"></i>`).join(''); $('notes').hidden = false; },
  noteOn(i) { const n = $('notes').children[i]; if (n) n.classList.add('on'); },
  notesOff() { $('notes').hidden = true; },

  count(n, at) {
    const c = $('count'); c.textContent = n; c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    unfollow(c); follow(c, at, { dy: -.9 });
  },
  countOff() { $('count').hidden = true; unfollow($('count')); },

  banner(text) { const b = $('banner'); $('bannerText').textContent = text; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; },
  bannerOff() { $('banner').hidden = true; },

  /* the big "next" button; resolves when it is pressed */
  next(text) {
    return new Promise(done => {
      const b = $('btnNext'); $('nextText').textContent = text; b.hidden = false;
      const fin = () => { b.onclick = null; b.hidden = true; UI.nextCancel = null; done(); };
      b.onclick = fin; UI.nextCancel = () => { b.onclick = null; b.hidden = true; };
    });
  },
  nextCancel: null,

  /* the helping hand: points at a place in the world, or draws circles around it */
  hand(at, circle = false) {
    const h = $('hand');
    if (handAnchor) { unfollow(h); handAnchor = null; }
    if (!at) { h.hidden = true; return; }
    h.hidden = false; h.classList.toggle('circle', circle);
    if (circle) {
      const t0 = performance.now();
      handAnchor = follow(h, out => { at(out); const a = (performance.now() - t0) / 1000 * 3.2; out.x += Math.cos(a) * .2; out.z += Math.sin(a) * .2; }, { dx: .3, dy: .35 });
    } else handAnchor = follow(h, at, { dx: .3, dy: .4 });
  },

  /* a star flies from a spot on screen into the jar */
  flyStar(x, y, delay = 0) {
    return new Promise(done => {
      const s = el('div', 'flystar', icon('star')); $('fly').append(s);
      const to = UI.jarPoint(), mx = (x + to.x) / 2 + (Math.random() - .5) * 120, my = Math.min(y, to.y) - 90 - Math.random() * 60;
      const a = s.animate([
        { transform: `translate(${x}px, ${y}px) scale(.2) rotate(0deg)`, offset: 0 },
        { transform: `translate(${x}px, ${y - 30}px) scale(1.5) rotate(90deg)`, offset: .25 },
        { transform: `translate(${mx}px, ${my}px) scale(1.2) rotate(250deg)`, offset: .62 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(.5) rotate(360deg)`, offset: 1 },
      ], { duration: 950, delay: delay * 1000, easing: 'ease-in-out', fill: 'both' });
      const fin = () => { s.remove(); done(); };
      a.onfinish = fin; a.oncancel = fin; setTimeout(fin, 950 + delay * 1000 + 400);
    });
  },
  clearOrder() {
    UI.card.hide(); UI.bubbleOff(1); UI.bubbleOff(2); UI.notesOff(); UI.countOff(); UI.bannerOff(); UI.hand(null);
    if (UI.yesNoCancel) UI.yesNoCancel(); if (UI.nextCancel) UI.nextCancel();
    $('caption').hidden = true; $('fly').innerHTML = ''; $('stirpad').hidden = true;
  },
  sleepy(show) { $('sleepy').hidden = !show; },

  /* ---------- the book: friends, recipes, treasures ---------- */
  book: {
    open(tab) { if (tab) bookTab = tab; $('book').hidden = false; UI.book.render(); handlers.pause && handlers.pause(true); },
    close() { if ($('book').hidden) return; $('book').hidden = true; handlers.pause && handlers.pause(false); },
    render() {
      const tabs = [['friends', tr('tabFriends')], ['dishes', tr('tabDishes')], ['things', tr('tabThings')]];
      $('tabs').innerHTML = '';
      for (const [id, label] of tabs) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === bookTab); b.onclick = () => { SND.fx.tap(); bookTab = id; UI.book.render(); }; $('tabs').append(b); }
      const body = $('bookBody'); body.innerHTML = ''; body.scrollTop = 0;
      const marks = (n, kind) => `<span class="marks ${kind === 'star' ? 'stars' : ''}">${[0, 1, 2].map(i => icon(kind, i < n ? 'on' : '')).join('')}</span>`;
      const cell = (o, src, open, extra = '', tag = 'div') => { const c = el(tag, 'cell' + (open ? '' : ' locked'), `<img alt="" src="${src}">${open ? '' : icon('lock', 'lock')}<span>${open ? nameOf(o) : tr('locked')}</span>${open ? extra : ''}`); if (tag === 'button') c.type = 'button'; return c; };
      if (bookTab === 'friends') {
        const open = friendsOpen(), g = el('div', 'grid');
        for (const f of FRIENDS) g.append(cell(f, IMG.friend(f.id), open.includes(f.id), marks(hearts(f.id), 'heart')));
        body.append(g);
      } else if (bookTab === 'dishes') {
        const open = dishesOpen(), g = el('div', 'grid');
        for (const d of DISHES) g.append(cell(d, IMG.dish(d.id), open.includes(d.id), marks(mastery(d.id), 'star')));
        body.append(g);
      } else {
        const sect = (title, list, has, src, sel, pickFn) => {
          body.append(el('p', 'sub', title));
          const g = el('div', 'grid');
          for (const o of list) {
            const open = has(o.id), c = cell(o, src(o), open, '', pickFn && open ? 'button' : 'div');
            if (sel && sel(o.id)) c.classList.add('sel');
            if (pickFn && open) c.onclick = () => { SND.fx.pop(); pickFn(o.id); UI.book.render(); };
            g.append(c);
          }
          body.append(g);
        };
        sect(tr('hats'), HATS, id => S.hats.includes(id), o => IMG.hat(o.id), id => S.hat === id, id => { S.hat = S.hat === id && id !== 'chef' ? 'chef' : id; save(); handlers.wear && handlers.wear('hat'); });
        sect(tr('pots'), POTS, id => S.pots.includes(id), o => IMG.pot(o), id => S.pot === id, id => { S.pot = id; save(); handlers.wear && handlers.wear('pot'); });
        sect(tr('toys'), TOYS, id => S.toys.includes(id), o => IMG.toy(o.id), null, null);
      }
    },
  },

  /* ---------- for grown-ups: what the game teaches, settings, credits ---------- */
  grown: {
    open() { $('grown').hidden = false; UI.grown.render(); handlers.pause && handlers.pause(true); },
    close() { if ($('grown').hidden) return; $('grown').hidden = true; handlers.pause && handlers.pause(false); },
    render() {
      $('gTitle').textContent = tr('gTitle');
      const body = $('grownBody'); body.innerHTML = '';
      const add = (tag, cls, text) => { const e = el(tag, cls); if (text != null) e.textContent = text; body.append(e); return e; };
      add('p', '', tr('gIntro'));
      const steps = add('div', 'steps');
      tr('gRows').forEach((row, i) => {
        const r = el('div', 'steprow', `<div class="ic">${icon(STEPS[i])}</div><div><small></small><b></b><span></span></div><div><small></small><span></span></div>`);
        const [a, b] = r.querySelectorAll('div:not(.ic)');
        a.querySelector('small').textContent = tr('gPlay'); a.querySelector('b').textContent = tr('steps')[STEPS[i]]; a.querySelector('span').textContent = row[0];
        b.querySelector('small').textContent = tr('gIdea'); b.querySelector('span').textContent = row[1];
        steps.append(r);
      });
      add('h3', '', tr('gTalkTitle'));
      const ul = add('ul', 'talk'); for (const q of tr('gTalk')) { const li = el('li'); li.textContent = q; ul.append(li); }

      add('h3', '', tr('gProgress'));
      const st = add('div', 'stats');
      for (const t of [`${S.orders} ${tr('gDishes')}`, `${friendsOpen().length}/${FRIENDS.length} ${tr('tabFriends')}`, `${dishesOpen().length}/${DISHES.length} ${tr('tabDishes')}`, `${S.town}/${TOWN}`]) { const s = el('span'); s.textContent = t; st.append(s); }

      add('h3', '', tr('gSettings'));
      const seg = (label, options, cur, pickFn) => {
        const row = add('div', 'set'), name = el('span'); name.textContent = label; row.append(name);
        const g = el('div', 'seg');
        for (const [val, text] of options) { const b = el('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', val === cur); b.onclick = () => { SND.fx.tap(); pickFn(val); save(); UI.grown.render(); }; g.append(b); }
        row.append(g); return row;
      };
      const onoff = [[true, tr('on')], [false, tr('off')]];
      seg(tr('gLang'), [['en', 'English'], ['zh', '中文']], S.lang, v => handlers.lang(v));
      seg(tr('gVoice'), onoff, S.voice, v => { S.voice = v; SND.setVoice(v); });
      seg(tr('gMusic'), onoff, S.music, v => { S.music = v; SND.setMusic(v); });
      seg(tr('gCaptions'), onoff, S.captions, v => { S.captions = v; });
      seg(tr('gLimit'), [[0, tr('gLimitOff')], [10, '10'], [15, '15'], [20, '20'], [30, '30']], S.limit, v => { S.limit = v; handlers.limit && handlers.limit(); });
      add('p', 'note', tr('gLimitNote'));
      seg(tr('gQuality'), [['auto', tr('gAuto')], ['low', tr('gLow')], ['high', tr('gHigh')]], S.quality, v => { S.quality = v; handlers.quality && handlers.quality(); });
      const rr = add('div', 'set'), rl = el('span'); rl.textContent = tr('gReset'); rr.append(rl);
      const rb = el('button', 'danger'); rb.type = 'button'; rb.textContent = tr('gReset');
      rb.onclick = () => { if (!rb.classList.contains('sure')) { rb.classList.add('sure'); rb.textContent = tr('gResetYes'); rl.textContent = tr('gResetAsk'); return; } reset(); handlers.resetAll && handlers.resetAll(); UI.grown.close(); };
      rr.append(rb);

      if (window.customElements && customElements.get('claude-share')) { add('h3', '', tr('gShare')); body.append(document.createElement('claude-share')); }   // only where the page is hosted as an artifact
      add('h3', '', tr('gCredits'));
      add('p', 'note', tr('credits'));
    },
  },
};
export { follow, unfollow, pxPerUnit };
