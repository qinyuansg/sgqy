/* Starlight Kitchen: the game.
   One round is five steps (ask, pick, stir, taste, share), then a dance party and a sticker.
   The round is written as one long async function; every wait can be cancelled when the player goes home. */
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const pick = a => a[(Math.random() * a.length) | 0];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const SPEED = window.__SK_SPEED || 1;
  const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- saved state: language, sound choices, stickers ---------- */
  const KEY = 'starlight-kitchen-v1';
  const S = { lang: /^zh/i.test(navigator.language || '') ? 'zh' : 'en', voice: true, music: true, stickers: [], rounds: 0, city: 0, grad: false };
  function load(extra) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    [saved, extra].forEach(o => {
      if (!o || typeof o !== 'object') return;
      if (o.lang === 'en' || o.lang === 'zh') S.lang = o.lang;
      if (typeof o.voice === 'boolean') S.voice = o.voice;
      if (typeof o.music === 'boolean') S.music = o.music;
      if (Array.isArray(o.stickers)) S.stickers = o.stickers.filter(id => DATA.dishes.some(d => d.id === id));
      if (Number.isFinite(o.rounds)) S.rounds = Math.max(0, o.rounds | 0);
      if (Number.isFinite(o.city)) S.city = Math.max(0, o.city | 0);
      if (typeof o.grad === 'boolean') S.grad = o.grad;
    });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be unavailable */ } }

  /* ---------- words ---------- */
  const tr = (k, v) => {
    const s = (TXT[S.lang] && TXT[S.lang][k]) ?? TXT.en[k] ?? k;
    return typeof s === 'string' ? s.replace(/\{(\w)\}/g, (_, n) => (v && v[n]) ?? '') : s;
  };
  const foodName = f => DATA.foods[f][S.lang];
  const friendName = k => DATA.friends[k][S.lang];

  /* ---------- page ---------- */
  const app = $('#app'), hud = $('#hud'), track = $('#track'), sky = $('#sky'), actors = $('#actors'), bubble = $('#bubble'),
    caption = $('#caption'), tray = $('#tray'), flyLayer = $('#fly'), hand = $('#hand'), popLayer = $('#pop'),
    title = $('#title'), card = $('#card'), book = $('#book'), grown = $('#grown'), irisEl = $('#iris'),
    btnBook = $('#btnBook'), btnGrown = $('#btnGrown');
  let P = 5, U = 10;                    // css px per art pixel and per rem
  const A = {};                         // friend, pot, bobo
  const blinkers = new Set();
  let current = null;                   // the round being played (also read by tests)

  function layout() {
    const w = document.documentElement.clientWidth, hgt = document.documentElement.clientHeight;
    if (!w || !hgt) return;
    const land = w / hgt > 1.05, dpr = window.devicePixelRatio || 1;
    let p = Math.min(w / (land ? 128 : 80), hgt / (land ? 88 : 134));
    p = Math.max(1 / dpr, Math.floor(p * dpr) / dpr);        // whole device pixels per art pixel: crisp sprites
    P = p; U = p * 2;
    document.documentElement.style.fontSize = U + 'px';
    app.classList.toggle('land', land);
    app.classList.toggle('port', !land);
    const ar = actors.getBoundingClientRect(), pr = A.pot.el.getBoundingClientRect(), hr = hud.getBoundingClientRect();
    BG.layout({
      W: Math.ceil(w / p), H: Math.ceil(hgt / p), p, floorY: Math.round(ar.bottom / p) - 5, potX: Math.round((pr.left + pr.width / 2) / p),
      top: Math.round(hr.bottom / p), skyB: Math.round(ar.top / p), side: land ? Math.round(tray.offsetLeft / p) : 0,
    });
    FX.resize(w, hgt, p);
  }

  /* ---------- cancellable time ---------- */
  class Cancel extends Error {}
  let epoch = 0;
  const cancels = new Set();
  function cancelAll() {
    epoch++;
    [...cancels].forEach(fn => { try { fn(); } catch (e) { /* keep unwinding */ } });
    cancels.clear();
  }
  function sleep(ms) {
    const e = epoch;
    return new Promise((res, rej) => {
      const stop = () => { clearTimeout(id); rej(new Cancel()); };
      const id = setTimeout(() => { cancels.delete(stop); if (e === epoch) res(); else rej(new Cancel()); }, ms / SPEED);
      cancels.add(stop);
    });
  }
  const fire = p => { if (p && p.catch) p.catch(() => {}); };

  /* ---------- motion ---------- */
  const KF = {
    hop: [{ transform: 'translateY(0) scale(1.12,.88)' }, { transform: 'translateY(-3rem) scale(.92,1.1)', offset: .4 }, { transform: 'translateY(0) scale(1.14,.86)', offset: .78 }, { transform: 'translateY(0) scale(1,1)' }],
    jello: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.22,.8)' }, { transform: 'scale(.88,1.14)' }, { transform: 'scale(1.08,.94)' }, { transform: 'scale(1,1)' }],
    no: [{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }],
    popIn: [{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: .6 }, { transform: 'scale(.94)', offset: .82 }, { transform: 'scale(1)' }],
    popOut: [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: .3 }, { transform: 'scale(0)' }],
    spin: [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(180deg) scale(1.15)' }, { transform: 'rotate(360deg) scale(1)' }],
    chew: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.08,.93)' }, { transform: 'scale(1,1)' }],
    tilt: [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)', offset: .2 }, { transform: 'rotate(-10deg)', offset: .8 }, { transform: 'rotate(0)' }],
  };
  /* resolves when the animation ends; rejects with Cancel if the round was abandoned meanwhile */
  function anim(el, kf, dur = 400, opt = {}) {
    const e = epoch;
    let a;
    try { a = el.animate(typeof kf === 'string' ? KF[kf] : kf, Object.assign({ duration: Math.max(1, dur / SPEED), easing: 'ease-out' }, opt)); }
    catch (err) { return Promise.resolve(); }
    return a.finished.then(() => {}, () => {}).then(() => { if (e !== epoch) throw new Cancel(); });
  }
  const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  /* a small camera bump for the big moments */
  const bump = () => { if (!REDUCED) fire(anim($('#main'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-.75rem)' }, { transform: 'translateY(.5rem)' }, { transform: 'translateY(0)' }], 240)); };

  /* a sprite flies along an arc from one place to another */
  async function fly(name, from, to, o = {}) {
    const { dur = 600, arc = 6, spin = 0, s0 = 1, s1 = 1, keep = false } = o;
    const [ax, ay] = Array.isArray(from) ? from : center(from), [bx, by] = Array.isArray(to) ? to : center(to);
    const s = PX.SPR[name], w = s.w * P, hh = s.h * P, el = PX.el(name, 0, 'flyer'), kf = [], n = 14;
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = ax + (bx - ax) * k, y = ay + (by - ay) * k - Math.sin(Math.PI * k) * arc * U;
      kf.push({ transform: `translate(${x - w / 2}px,${y - hh / 2}px) rotate(${spin * k}deg) scale(${s0 + (s1 - s0) * k})` });
    }
    el.style.transform = kf[0].transform;
    flyLayer.append(el);
    try { await anim(el, kf, dur, { easing: 'ease-in-out', fill: 'forwards' }); }
    finally { if (!keep) el.remove(); }
    return el;
  }

  /* ---------- input ---------- */
  /* pointerdown for fingers (a toddler's tap often drifts, which cancels a click), click for the keyboard */
  function listen(els, fn) {
    els = [].concat(els);
    const hd = ev => {
      if (ev.type === 'click' && ev.detail !== 0) return;
      if (ev.type === 'pointerdown' && ev.button > 0) return;
      fn(ev.currentTarget, ev);
    };
    els.forEach(el => { el.addEventListener('pointerdown', hd); el.addEventListener('click', hd); });
    return () => els.forEach(el => { el.removeEventListener('pointerdown', hd); el.removeEventListener('click', hd); });
  }
  /* an interactive wait: setup(done) wires listeners and returns its cleanup */
  function phase(setup) {
    const e = epoch;
    return new Promise((res, rej) => {
      let clean = null, over = false;
      const end = () => { over = true; cancels.delete(stop); if (clean) { try { clean(); } catch (x) { /* ignore */ } } };
      const stop = () => { if (over) return; end(); rej(new Cancel()); };
      const done = v => { if (over) return; end(); if (e === epoch) res(v); else rej(new Cancel()); };
      cancels.add(stop);
      clean = setup(done);
      if (over && clean) clean();
    });
  }
  function showHand(target) {
    const r = target.getBoundingClientRect();
    hand.style.left = (r.left + r.width * .55) + 'px';
    hand.style.top = (r.top + r.height * .55) + 'px';
    hand.hidden = false;
  }
  const hideHand = () => { hand.hidden = true; };
  /* wait for a tap on one target; a pointing hand appears if nothing happens */
  function tap(el, hint = 3500) {
    return phase(done => {
      el.classList.add('can-tap');
      const off = listen(el, () => done(el));
      const tm = setTimeout(() => showHand(el), hint / SPEED);
      return () => { off(); clearTimeout(tm); el.classList.remove('can-tap'); hideHand(); };
    });
  }

  /* ---------- actors ---------- */
  function actor(el, sprite) {
    el.textContent = '';
    const body = h('span', 'body'), spr = PX.el(sprite);
    body.append(spr);
    el.append(PX.el('shadow', 0, 'shadow'), body);
    const a = { el, body, spr, kind: sprite, expr: 'idle' };
    blinkers.add(a);
    return a;
  }
  const face = (a, e) => { a.expr = e; PX.frame(a.spr, e); };
  const faceFor = (a, e, ms) => { face(a, e); setTimeout(() => { if (a.expr === e) face(a, 'idle'); }, ms / SPEED); };
  const pitchOf = kind => (DATA.friends[kind] ? DATA.friends[kind].pitch : 72);
  function poke(a) {
    fire(anim(a.body, 'jello', 380));
    if (a.kind === 'bobo') SND.fx.robot(); else if (a.kind === 'pot') SND.fx.ding(2); else SND.fx.talk(pitchOf(a.kind), 3);
  }
  const mouthOf = a => { const r = a.spr.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .66]; };
  const chestOf = a => { const r = a.spr.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .78]; };
  const lapOf = a => { const r = a.el.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 3.5 * U]; };
  function hold(a, dish) {
    a.el.querySelectorAll('.held').forEach(x => x.remove());
    const s = PX.el(dish, 0, 'held');
    a.el.append(s);
    fire(anim(s, 'jello', 300));
  }

  function buildStage() {
    A.friend = actor($('#friend'), 'bunny');
    A.bobo = actor($('#bobo'), 'bobo');
    A.bobo.body.append(PX.el('jet', 0, 'jet'));
    const el = $('#pot');
    el.textContent = '';
    const body = h('span', 'body'), spr = PX.el('pot'), soup = PX.el('soup', 'water', 'soup'), box = h('span', 'spoonbox'), spoon = PX.el('spoon');
    box.append(spoon);
    body.append(h('span', 'glow'), spr, soup, box);
    el.append(PX.el('flame', 0, 'flame'), body, PX.el('stove', 0, 'stove'));
    A.pot = { el, body, spr, soup, box, spoon, kind: 'pot', expr: 'idle' };
    blinkers.add(A.pot);
    /* everything answers a touch, even when it is not its turn */
    [A.friend, A.pot, A.bobo].forEach(a => listen(a.el, () => {
      if (a.el.classList.contains('can-tap') || app.classList.contains('party')) return;
      poke(a);
    }));
    hand.append(PX.el('hand'));
    btnBook.append(PX.el('book'), h('b', '', '0'));
    btnGrown.append(PX.el('gear'));
    $('#btnPlay').prepend(PX.el('play'));
    setInterval(() => blinkers.forEach(a => {
      if (!a.el.isConnected) { blinkers.delete(a); return; }
      if (a.expr !== 'idle' || Math.random() > .45) return;
      PX.frame(a.spr, 'blink');
      setTimeout(() => { if (a.expr === 'idle') PX.frame(a.spr, 'idle'); }, 140);
    }), 1700);
  }

  function buildTitle() {
    const cast = $('#cast');
    cast.textContent = '';
    [['bunny', 'cast-a'], ['bobo', 'cast-b'], ['cat', 'cast-a']].forEach(([k, cls]) => {
      const a = actor(h('div', 'actor ' + cls), k);
      if (k === 'bobo') a.body.append(PX.el('jet', 0, 'jet'));
      cast.append(a.el);
      listen(a.el, () => poke(a));
    });
  }

  /* a sprite frame as a small picture of fixed size, for the grown-ups sheet, which is not on the art-pixel grid */
  function icon(name, f, scale) {
    const sp = PX.SPR[name], c = document.createElement('canvas');
    c.width = sp.w; c.height = sp.h;
    PX.paint(sp.frames[typeof f === 'string' ? (sp.idx[f] ?? 0) : f], c.getContext('2d'));
    c.className = 'icon';
    c.style.width = sp.w * scale + 'px'; c.style.height = sp.h * scale + 'px';
    return c;
  }

  /* ---------- step track ---------- */
  function buildTrack() {
    track.textContent = '';
    DATA.steps.forEach(s => track.append(h('li', 'step todo', PX.el('step-' + s, 'todo'), h('b'))));
  }
  function setStep(i, quiet) {
    [...track.children].forEach((li, j) => {
      const st = j < i ? 'done' : j === i ? 'now' : 'todo';
      li.className = 'step ' + st;
      PX.frame(li.firstChild, st);
    });
    app.dataset.step = i >= 0 && i < 5 ? DATA.steps[i] : '';
    if (!quiet && i >= 0 && i < 5) SND.fx.step(i);
  }
  /* a star flies from the action to the step tile, which turns gold */
  async function winStep(i, from) {
    const li = track.children[i], [x, y] = center(from);
    FX.burst(x, y, 'spark', 8);
    SND.fx.whoosh();
    await fly('star', [x, y], li.firstChild, { dur: 560, arc: 5, spin: 360 });
    li.className = 'step done';
    PX.frame(li.firstChild, 'done');
    SND.fx.ding(i + 2);
    const [tx, ty] = center(li.firstChild);
    FX.burst(tx, ty, 'spark', 10);
    fire(anim(li, 'jello', 400));
    await sleep(350);
  }

  /* ---------- words on screen and aloud ---------- */
  function say(key, vars, quiet) {
    const text = tr(key, vars);
    caption.textContent = text;
    fire(anim(caption, [{ transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 260));
    if (!quiet) VOICE.say(text, S.lang);
  }
  const speak = (text, queue) => VOICE.say(text, S.lang, queue);
  function pop(text, color) {
    const el = h('div', 'popword', text), r = sky.getBoundingClientRect();
    if (color) el.style.color = color;
    popLayer.append(el);
    const x = r.left + r.width / 2, y = r.top + r.height * .45;
    const T = s => `translate(${x}px,${y}px) translate(-50%,-50%) ${s}`;
    el.animate([
      { transform: T('scale(0) rotate(-10deg)'), opacity: 1 }, { transform: T('scale(1.2) rotate(4deg)'), opacity: 1, offset: .22 },
      { transform: T('scale(1) rotate(-2deg)'), opacity: 1, offset: .36 }, { transform: T('scale(1.03) rotate(0deg)'), opacity: 1, offset: .8 },
      { transform: T('scale(1.5) rotate(0deg)'), opacity: 0 },
    ], { duration: 1300 / SPEED, easing: 'ease-out', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
  }

  /* ---------- bubble and tray ---------- */
  let bubbleGen = 0;
  const slot = food => { const s = h('span', 'slot', PX.el(food)); s.dataset.food = food; return s; };
  function bubbleShow(nodes, cls) {
    bubbleGen++;
    bubble.className = 'bubble ' + (cls || '');
    bubble.textContent = '';
    bubble.append(...nodes, PX.el('tail'));
    bubble.hidden = false;
    fire(anim(bubble, 'popIn', 320));
  }
  function bubbleHide() {
    const g = ++bubbleGen;
    if (bubble.hidden) return;
    fire(anim(bubble, 'popOut', 200).then(() => { if (g === bubbleGen) bubble.hidden = true; }));
  }
  let trayGen = 0;
  /* the tray comes up with something to press on it, and slides away again when there is nothing to press */
  function trayShow(cls) { trayGen++; tray.textContent = ''; tray.className = cls || ''; }
  function trayHide(now) {
    const g = ++trayGen;
    tray.classList.add('empty');
    if (now) tray.textContent = ''; else setTimeout(() => { if (g === trayGen) tray.textContent = ''; }, 260);
  }
  function trayItems(list) {
    trayShow();
    const grid = h('div', 'grid');
    grid.dataset.n = list.length;
    list.forEach((f, i) => {
      const b = h('button', 'key item', PX.el(f));
      b.type = 'button'; b.dataset.food = f; b.setAttribute('aria-label', foodName(f));
      grid.append(b);
      fire(anim(b, 'popIn', 300, { delay: i * 60 / SPEED, fill: 'backwards' }));
    });
    tray.append(grid);
    return [...grid.children];
  }

  /* pick the foods that match the bubble; wrong picks are funny, never punished */
  function choose(needs, onGood) {
    const need = new Set(needs), btns = [...tray.querySelectorAll('.item')];
    let landed = 0, wrong = 0;
    return phase(done => {
      let idle = 0;
      const hint = () => {
        const b = btns.find(x => need.has(x.dataset.food));
        if (b) { b.classList.add('hint'); showHand(b); }
      };
      const arm = ms => { clearTimeout(idle); idle = setTimeout(hint, ms / SPEED); };
      const off = listen(btns, async b => {
        if (b.classList.contains('used') || b.classList.contains('busy')) return;
        const food = b.dataset.food;
        hideHand();
        btns.forEach(x => x.classList.remove('hint'));
        try {
          if (need.has(food)) {
            need.delete(food);
            b.classList.add('used');
            SND.fx.pop(); speak(foodName(food));
            arm(4500);
            await fly(food, b, A.pot.soup, { dur: 520, arc: 9, spin: 200 });
            onGood(food, landed++);
            if (landed === needs.length) done();
          } else {
            b.classList.add('busy');
            wrong++;
            if (DATA.silly.includes(food)) {
              if (food === 'duck') SND.fx.quack(); else SND.fx.giggle();
              fire(anim(b, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-4rem) rotate(180deg)' }, { transform: 'translateY(0) rotate(360deg)' }], 520));
              faceFor(A.friend, 'yum', 900);
              fire(anim(A.friend.body, 'hop', 420));
              say('silly', { X: foodName(food) });
            } else {
              SND.fx.boing();
              fire(anim(b, 'no', 380));
              faceFor(A.bobo, 'hmm', 800);
              fire(anim(A.bobo.body, 'no', 380));
              fire(anim(bubble, 'jello', 380));
              say('nope', null, wrong > 1);
            }
            await sleep(480);
            b.classList.remove('busy');
            arm(wrong >= 2 ? 400 : 2500);
          }
        } catch (err) { if (!(err instanceof Cancel)) throw err; }
      });
      arm(current && current.n === 0 ? 2500 : 4500);
      return () => { off(); clearTimeout(idle); hideHand(); btns.forEach(x => x.classList.remove('hint')); };
    });
  }

  /* ---------- the round ---------- */
  let lastDish = '', lastFriend = '';
  function plan(n) {
    const D = DATA.dishes, names = Object.keys(DATA.friends);
    let dish, friend;
    if (n < D.length) { dish = D[n]; friend = dish.friend; }
    else { dish = pick(D.filter(d => d.id !== lastDish)); friend = pick(names.filter(k => k !== lastFriend)); }
    lastDish = dish.id; lastFriend = friend;
    const size = n === 0 ? 4 : n < 3 ? 5 : 6;
    const others = shuffle(DATA.pantry.filter(f => !dish.needs.includes(f)));
    const items = shuffle([...dish.needs, DATA.silly[n % 2], ...others.slice(0, size - dish.needs.length - 1)]);
    const fix = pick(dish.fix);
    const fixChoices = shuffle([fix, ...shuffle(DATA.toppings.filter(t => t !== fix)).slice(0, 2)]);
    const guests = shuffle(names.filter(k => k !== friend)).slice(0, 3);
    return { n, dish, friend, items, fix, fixChoices, guests, seats: [] };
  }

  function reset(R) {
    flyLayer.textContent = ''; popLayer.textContent = '';
    FX.clear(); hideHand();
    bubbleGen++; bubble.hidden = true;
    trayHide(true);
    card.hidden = true;
    app.classList.remove('party', 'b0', 'b1');
    BG.party(false); BG.setLit(S.city);
    [A.friend, A.pot, A.bobo].forEach(a => {
      a.el.classList.remove('can-tap', 'dancer', 'alt');
      a.el.querySelectorAll('.think,.held').forEach(x => x.remove());
      face(a, 'idle');
    });
    A.pot.el.classList.remove('hot', 'magic');
    A.pot.box.classList.remove('in');
    A.pot.soup.style.visibility = '';
    PX.frame(A.pot.soup, 'water');
    A.friend.el.classList.add('away');
    if (R) {
      PX.swap(A.friend.spr, R.friend, 'idle');
      A.friend.kind = R.friend;
      A.friend.el.setAttribute('aria-label', friendName(R.friend));
    }
    caption.textContent = '';
    setStep(-1, true);
    SND.play('kitchen');
  }

  async function iris(open) {
    const d = Math.hypot(window.innerWidth, window.innerHeight) * 2.1, [x, y] = center(A.pot.el);
    const big = { width: d + 'px', height: d + 'px' }, none = { width: '0px', height: '0px' };
    irisEl.style.left = x + 'px'; irisEl.style.top = y + 'px';
    Object.assign(irisEl.style, open ? none : big);
    irisEl.getAnimations().forEach(a => a.cancel());
    irisEl.hidden = false;
    try { await anim(irisEl, open ? [none, big] : [big, none], REDUCED ? 1 : 520, { easing: open ? 'ease-out' : 'ease-in', fill: 'forwards' }); }
    finally { if (open) { irisEl.hidden = true; irisEl.getAnimations().forEach(a => a.cancel()); } }
  }

  /* the friend hops in from the left edge of the screen */
  async function enter() {
    const a = A.friend, hops = 4, kf = [];
    a.el.classList.remove('away');
    const dist = a.el.getBoundingClientRect().right + 2 * U;
    for (let i = 0; i <= hops * 2; i++) {
      kf.push({ transform: `translate(${-dist * (1 - i / (hops * 2))}px,${i % 2 ? -3 * U : 0}px)`, easing: i % 2 ? 'ease-in' : 'ease-out' });
      if (i && i % 2 === 0) setTimeout(() => SND.fx.tap(), i / (hops * 2) * 1100 / SPEED);
    }
    await anim(a.el, kf, 1100, { easing: 'linear' });
    fire(anim(a.body, 'jello', 350));
  }

  /* a spoonful travels from the pot to the friend, who chews it over while the drum rolls */
  async function sip() {
    face(A.friend, 'open');
    A.pot.box.classList.remove('in');
    SND.fx.whoosh();
    await fly('spoon', A.pot.box, mouthOf(A.friend), { dur: 480, arc: 5, spin: -80 });
    A.pot.box.classList.add('in');
    SND.fx.slurp();
    SND.fx.roll(.85);
    for (let i = 0; i < 3; i++) {
      face(A.friend, i % 2 ? 'open' : 'chew');
      fire(anim(A.friend.body, 'chew', 260));
      await sleep(290);
    }
  }
  async function eat(a) {
    face(a, 'open');
    await sleep(160);
    SND.fx.nom();
    for (let i = 0; i < 4; i++) {
      face(a, i % 2 ? 'open' : 'chew');
      fire(anim(a.body, 'chew', 200));
      await sleep(140);
    }
    face(a, 'yum');
    const [x, y] = center(a.spr);
    FX.burst(x, y, 'heart', 4);
    SND.fx.talk(pitchOf(a.kind), 3);
  }

  const TUNE = [72, 74, 76, 72, 72, 74, 76, 72];        // the first eight notes of a nursery round, one per stir
  const PADS = ['#ff5d5d', '#ff9a3c', '#ffd23f', '#4ecb5c', '#35d4b3', '#58c4f5', '#8f63e8', '#ff7aa8'];
  function stirOnce(i, R) {
    const [x, y] = center(A.pot.soup), dir = i % 2 ? 1 : -1, pad = tray.querySelectorAll('.pad')[i];
    SND.fx.note(TUNE[i]);
    if (pad) { pad.classList.add('on'); fire(anim(pad, 'jello', 300)); }
    fire(anim(A.pot.spoon, [
      { transform: 'translateX(0) rotate(16deg)' }, { transform: `translateX(${-3.5 * dir}rem) rotate(${-14 * dir}deg)` },
      { transform: `translateX(${2 * dir}rem) rotate(${24 * dir}deg)` }, { transform: 'translateX(0) rotate(16deg)' },
    ], 320));
    fire(anim(A.pot.body, 'chew', 260));
    FX.burst(x, y, 'bubble', 3);
    if (i % 2 === 0) FX.burst(x, y - 3 * U, 'note', 1);
    A.pot.el.classList.add('hot');
    face(A.bobo, 'work');
    fire(anim(A.bobo.body, 'hop', 300));
    const flame = A.pot.el.querySelector('.flame');
    fire(fly('star', chestOf(A.bobo), flame, { dur: 220, arc: 1, spin: 180, s0: .5, s1: .5 }).then(() => {
      const [fx, fy] = center(flame);
      FX.burst(fx, fy, 'spark', 4, { color: '#ff9a3c', speed: 9 });
    }));
    if (i === 3) {                                         // halfway: the water turns into the dish
      PX.frame(A.pot.soup, R.dish.soup);
      SND.fx.sparkle();
      FX.burst(x, y, 'spark', 10);
      faceFor(A.pot, 'wow', 600);
    }
  }
  async function stir(R) {
    trayShow();
    const pads = h('div', 'pads');
    PADS.forEach(c => { const p = h('span', 'pad'); p.style.setProperty('--c', c); pads.append(p); });
    tray.append(pads);
    A.pot.box.classList.add('in');
    fire(anim(A.pot.box, 'popIn', 300));
    let count = 0, lastT = 0;
    await phase(done => {
      let idle = 0;
      const arm = ms => { clearTimeout(idle); idle = setTimeout(() => showHand(A.pot.el), ms / SPEED); };
      A.pot.el.classList.add('can-tap');
      const off = listen([A.pot.el, tray], () => {
        const now = performance.now();
        if (count >= 8 || now - lastT < 90) return;
        lastT = now; hideHand(); arm(3500);
        stirOnce(count++, R);
        if (count === 3) say('team');
        if (count === 8) done();
      });
      arm(R.n === 0 ? 1500 : 3500);
      return () => { off(); clearTimeout(idle); hideHand(); A.pot.el.classList.remove('can-tap'); };
    });
    await sleep(200);
    SND.fx.tune([76, 77, 79, 76, 77, 79, 84], .1);
    A.pot.el.classList.add('magic');
    face(A.pot, 'happy'); face(A.bobo, 'happy');
    fire(anim(A.bobo.body, 'spin', 600));
    const [x, y] = center(A.pot.soup);
    FX.burst(x, y, 'spark', 16);
    FX.burst(x, y - 2 * U, 'note', 4);
    await sleep(950);
    A.pot.el.classList.remove('hot');
  }

  async function serve(R, V) {
    const dish = 'dish-' + R.dish.id, [sx, sy] = center(A.pot.soup), up = [sx, sy - 9 * U];
    SND.fx.poof();
    FX.burst(sx, sy, 'poof', 18);
    A.pot.box.classList.remove('in');
    A.pot.el.classList.remove('magic');
    pop(tr('popTada'));
    bump();
    say('tada', V);
    const shown = await fly(dish, [sx, sy], up, { dur: 420, arc: 0, s0: .2, s1: 1.4, keep: true });
    A.pot.soup.style.visibility = 'hidden';
    SND.fx.sparkle();
    FX.burst(up[0], up[1], 'spark', 14);
    await sleep(1000);
    shown.remove();
    face(A.friend, 'wow');
    await fly(dish, up, lapOf(A.friend), { dur: 480, arc: 3, s0: 1.4, s1: 1 });
    hold(A.friend, dish);
    await eat(A.friend);
    await sleep(500);
  }

  /* three more friends sit down; each tap on Bobo sends one a bowl */
  async function guests(R, V) {
    const dish = 'dish-' + R.dish.id;
    SND.fx.bell();
    await sleep(450);
    trayShow('table');
    R.seats = R.guests.map(kind => {
      const el = h('button', 'actor guest'), seat = h('div', 'seat', el);
      el.type = 'button'; el.style.visibility = 'hidden'; el.setAttribute('aria-label', friendName(kind));
      const a = actor(el, kind);
      tray.append(seat);
      listen(el, () => { if (!app.classList.contains('party')) poke(a); });
      return { seat, a };
    });
    for (const g of R.seats) {
      face(g.a, 'hungry');
      g.a.el.style.visibility = '';
      SND.fx.pop(); SND.fx.talk(pitchOf(g.a.kind), 3);
      fire(anim(g.a.el, [{ transform: 'translateY(100%)' }, { transform: 'translateY(-8%)', offset: .7 }, { transform: 'translateY(0)' }], 420));
      await sleep(260);
    }
    say('more', V);
    let sent = 0, fed = 0;
    await phase(done => {
      let idle = 0;
      const arm = ms => { clearTimeout(idle); idle = setTimeout(() => showHand(A.bobo.el), ms / SPEED); };
      const send = async i => {
        const g = R.seats[i], from = chestOf(A.bobo);
        face(A.bobo, 'work');
        SND.fx.robot();
        fire(anim(A.bobo.body, 'jello', 300));
        FX.burst(from[0], from[1], 'spark', 5);
        await fly(dish, from, lapOf(g.a), { dur: 560, arc: 9, spin: 360, s0: .4, s1: 1 });
        hold(g.a, dish);
        SND.fx.ding(i + 1);
        speak(tr('count')[i]);
        const num = h('span', 'num', String(i + 1));
        g.seat.append(num);
        num.animate([{ transform: 'translateX(-50%) scale(0)' }, { transform: 'translateX(-50%) scale(1.2)', offset: .3 }, { transform: 'translateX(-50%) scale(1)', offset: .8 }, { transform: 'translateX(-50%) scale(0)' }],
          { duration: 1000 / SPEED }).finished.then(() => num.remove(), () => num.remove());
        face(A.bobo, 'happy');
        await eat(g.a);
        if (++fed === R.seats.length) done();
      };
      A.bobo.el.classList.add('can-tap');
      const off = listen(A.bobo.el, () => {
        if (sent >= R.seats.length) return;
        hideHand(); arm(3200);
        fire(send(sent++));
        if (sent === R.seats.length) { clearTimeout(idle); A.bobo.el.classList.remove('can-tap'); }
      });
      arm(R.n === 0 ? 1500 : 3200);
      return () => { off(); clearTimeout(idle); hideHand(); A.bobo.el.classList.remove('can-tap'); };
    });
    say('thanks', V);
    R.seats.forEach((g, i) => setTimeout(() => fire(anim(g.a.body, 'hop', 420)), i * 120 / SPEED));
    await sleep(1400);
  }

  /* Bobo has learned the recipe: bowls fly out to the town, and its windows light up */
  async function fountain(R, V) {
    const dish = 'dish-' + R.dish.id, base = S.city, n = 10;
    face(A.bobo, 'star');
    SND.fx.whir();
    fire(anim(A.bobo.body, 'spin', 700));
    say('learned', V);
    await sleep(800);
    const from = chestOf(A.bobo);
    for (let i = 0; i < n; i++) {
      const to = BG.cityPoint(base + i);
      SND.fx.pop();
      fire(anim(A.bobo.body, 'chew', 180));
      fire(fly(dish, from, to, { dur: 760, arc: 8, spin: 540, s0: .5, s1: .2 }).then(() => {
        BG.setLit(base + i + 1);
        SND.fx.ding(i);
        FX.burst(to[0], to[1], 'spark', 3);
      }));
      await sleep(125);
    }
    await sleep(900);
    S.city = Math.min(BG.lights, base + n);
    save();
    SND.fx.cheer();
    await sleep(500);
  }

  let fallbackBeat = 0, drumI = 0;
  async function party(R, V) {
    const all = [A.friend, A.pot, A.bobo, ...R.seats.map(s => s.a)];
    const SCALE = [72, 74, 76, 79, 81, 84, 86];
    SND.play('party');
    BG.party(true);
    app.classList.add('party', 'b0');
    if (!SND.ready) { let b = 0; fallbackBeat = setInterval(() => beat(b++), 455); }
    FX.rain(3);
    pop(tr('popParty'));
    say('party', V);
    all.forEach((a, i) => { a.el.classList.add('dancer'); a.el.classList.toggle('alt', i % 2 === 1); face(a, 'happy'); });
    face(A.bobo, 'star');
    try {
      /* the party lasts five bars of the song; every friend is an instrument while it does */
      await phase(done => {
        const off = listen(all.map(a => a.el), el => {
          const i = all.findIndex(a => a.el === el), a = all[i], [x, y] = center(a.spr);
          fire(anim(a.body, 'hop', 420));
          if (a.kind === 'bobo') SND.fx.drum(drumI++); else SND.fx.note(SCALE[i % SCALE.length], 'triangle');
          FX.burst(x, y - 4 * U, 'note', 2);
          FX.burst(x, y, 'spark', 4);
        });
        const tm = setTimeout(done, 9100 / SPEED);
        return () => { off(); clearTimeout(tm); };
      });
    } finally {
      clearInterval(fallbackBeat);
      app.classList.remove('party', 'b0', 'b1');
      all.forEach(a => a.el.classList.remove('dancer', 'alt'));
      BG.party(false);
    }
  }
  function beat(b) {
    if (!app.classList.contains('party')) return;
    app.classList.toggle('b0', b % 2 === 0);
    app.classList.toggle('b1', b % 2 === 1);
  }

  /* the dish becomes a sticker, and the five steps are sung back in order */
  async function award(R, V) {
    const isNew = !S.stickers.includes(R.dish.id), dish = 'dish-' + R.dish.id;
    const tiles = DATA.steps.map(s => PX.el('step-' + s, 'done'));
    const st = h('div', 'sticker', PX.el(dish)), btn = h('button', 'key', PX.el('play'));
    btn.type = 'button'; btn.setAttribute('aria-label', tr('next'));
    card.textContent = '';
    card.append(h('div', 'card-in', h('div', 'rays'), st, h('div', 'card-title', tr(isNew ? 'sticker' : 'again', V)),
      h('div', 'card-steps', ...tiles), h('div', 'card-sub', tr('recap')), btn));
    btn.style.visibility = 'hidden';                     // it appears once the five steps have been sung back
    card.hidden = false;
    SND.fx.big();
    fire(anim(st, 'popIn', 450));
    speak(tr(isNew ? 'sticker' : 'again', V));
    speak(tr('recap'), true);
    await sleep(500);
    const [cx, cy] = center(st);
    FX.burst(cx, cy, 'confetti', 30);
    for (let i = 0; i < 5; i++) {
      SND.fx.step(i);
      fire(anim(tiles[i], 'jello', 300));
      await sleep(330);
    }
    btn.style.visibility = '';
    fire(anim(btn, 'popIn', 300));
    await phase(done => {
      const off = listen(btn, () => { SND.fx.tap(); done(); });
      const tm = setTimeout(done, 12000 / SPEED);
      return () => { off(); clearTimeout(tm); };
    });
    const from = center(st);
    card.hidden = true;
    await fly(dish, from, btnBook, { dur: 620, arc: 6, spin: 360, s0: 2, s1: .6 });
    if (isNew) S.stickers.push(R.dish.id);
    S.rounds++;
    save();
    updateBook();
    SND.fx.stamp();
    fire(anim(btnBook, 'jello', 400));
    const [bx, by] = center(btnBook);
    FX.burst(bx, by, 'star', 6);
    await sleep(600);
  }

  async function graduate() {
    S.grad = true;
    S.city = BG.lights;
    save();
    const btn = h('button', 'key', tr('more2'));
    btn.type = 'button';
    const st = h('div', 'sticker', PX.el('hat'));
    card.textContent = '';
    card.append(h('div', 'card-in', h('div', 'rays'), st, h('div', 'card-title', tr('grad')), h('div', 'card-sub', tr('gradSub')), btn));
    btn.style.visibility = 'hidden';
    card.hidden = false;
    BG.setLit(S.city);
    SND.fx.big();
    speak(tr('grad'));
    fire(anim(st, 'popIn', 500));
    const boom = setInterval(() => {
      FX.burst(Math.random() * window.innerWidth, Math.random() * window.innerHeight * .6, pick(['confetti', 'spark', 'star']), 22);
      SND.fx.pop();
    }, 420);
    try {
      await sleep(1200);
      SND.fx.fanfare();
      btn.style.visibility = '';
      fire(anim(btn, 'popIn', 300));
      await phase(done => {
        const off = listen(btn, () => { SND.fx.tap(); done(); });
        const tm = setTimeout(done, 40000 / SPEED);
        return () => { off(); clearTimeout(tm); };
      });
    } finally { clearInterval(boom); card.hidden = true; }
  }

  async function round(n) {
    const R = current = plan(n);
    const V = { F: friendName(R.friend), D: cap(R.dish[S.lang]), d: R.dish[S.lang] };
    const quick = n === 0 ? 1300 : 3500;       // the pointing hand shows up sooner in the very first round
    reset(R);
    await iris(true);

    /* 1 ASK: find out what the friend wants before cooking anything */
    setStep(0);
    SND.fx.bell();
    await sleep(450);
    await enter();
    face(A.friend, 'hungry');
    SND.fx.rumble();
    fire(anim(A.friend.body, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.92)' }, { transform: 'scale(.96,1.04)' }, { transform: 'scale(1.08,.94)' }, { transform: 'scale(1,1)' }], 600));
    say('hungry', V);
    const think = h('span', 'think', PX.el('step-ask', 'now'));
    A.friend.el.append(think);
    fire(anim(think, 'popIn', 300));
    SND.fx.pop();
    await sleep(1400);
    say('askTap', V);
    await tap(A.friend.el, quick);
    think.remove();
    face(A.friend, 'happy');
    SND.fx.talk(pitchOf(R.friend), 6);
    fire(anim(A.friend.body, 'hop', 450));
    bubbleShow([slot('dish-' + R.dish.id)], 'wish');
    say('wish', V);
    await sleep(1800);
    await winStep(0, A.friend.spr);

    /* 2 PICK: the dish is made of parts; match them to the picture */
    setStep(1);
    face(A.friend, 'idle');
    bubbleShow(R.dish.needs.map(slot));
    say('pick', V);
    speak(R.dish.needs.map(foodName).join(S.lang === 'zh' ? '、' : ', '), true);
    trayItems(R.items);
    await sleep(400);
    await choose(R.dish.needs, (food, i) => {
      const [x, y] = center(A.pot.soup), s = bubble.querySelector(`.slot[data-food="${food}"]`);
      SND.fx.plop(); SND.fx.ding(i);
      FX.burst(x, y, 'splash', 12, { color: DATA.foods[food].splash });
      fire(anim(A.pot.body, 'jello', 380));
      faceFor(A.pot, 'wow', 500);
      if (s) { s.classList.add('got'); fire(anim(s, 'jello', 350)); }
      faceFor(A.friend, 'happy', 700);
      fire(anim(A.friend.body, 'hop', 420));
    });
    await sleep(450);
    await winStep(1, A.pot.soup);
    bubbleHide();

    /* 3 STIR: the child stirs, Bobo heats; a tune plays one note per stir */
    setStep(2);
    say('stir', V);
    await stir(R);
    await winStep(2, A.pot.soup);
    trayHide();

    /* 4 TASTE: one friend tries it first; something is missing, so fix it and taste again */
    setStep(3);
    face(A.pot, 'idle'); face(A.bobo, 'idle');
    say('tasteTap', V);
    await tap(A.friend.el, quick);
    await sip();
    face(A.friend, 'hmm'); face(A.bobo, 'hmm');
    SND.fx.hmm();
    pop(tr('popHmm'), '#c7a6ff');
    fire(anim(A.friend.body, 'tilt', 900));
    await sleep(700);
    bubbleShow([slot(R.fix)]);
    say('needs', { X: foodName(R.fix) });
    trayItems(R.fixChoices);
    await choose([R.fix], food => {
      const [x, y] = center(A.pot.soup), s = bubble.querySelector('.slot');
      SND.fx.sparkle();
      FX.burst(x, y - 3 * U, 'sprinkle', 14, { color: DATA.foods[food].splash });
      fire(anim(A.pot.body, 'jello', 380));
      if (s) { s.classList.add('got'); fire(anim(s, 'jello', 350)); }
    });
    await sleep(600);
    bubbleHide();
    trayHide();
    face(A.friend, 'idle'); face(A.bobo, 'idle');
    say('tasteAgain', V);
    await tap(A.friend.el, 2500);
    await sip();
    face(A.friend, 'yum'); face(A.pot, 'happy'); face(A.bobo, 'happy');
    pop(tr('popYum'));
    bump();
    say('yummy');
    SND.fx.fanfare();
    for (let i = 0; i < 2; i++) {
      const [x, y] = center(A.friend.spr);
      FX.burst(x, y, 'heart', 6);
      fire(anim(A.friend.body, 'hop', 450));
      await sleep(520);
    }
    await sleep(500);
    await winStep(3, A.friend.spr);

    /* 5 SHARE: serve the friend, then Bobo copies the dish for everyone */
    setStep(4);
    face(A.pot, 'idle'); face(A.bobo, 'idle');
    await serve(R, V);
    await guests(R, V);
    await fountain(R, V);
    await winStep(4, A.bobo.spr);

    await party(R, V);
    await award(R, V);
    if (!S.grad && DATA.dishes.every(d => S.stickers.includes(d.id))) await graduate();
    await iris(false);
  }

  let running = false;
  async function loop() {
    const e = epoch;
    let errors = 0;
    while (e === epoch) {
      try { await round(S.rounds); errors = 0; }
      catch (err) {
        if (err instanceof Cancel || e !== epoch) return;
        console.error(err);
        if (++errors > 2) { goHome(); return; }
        try { await sleep(400); } catch (x) { return; }
      }
    }
  }

  async function start() {
    if (running) return;
    running = true;
    SND.unlock();
    SND.fx.fanfare();
    SND.play('kitchen');
    VOICE.say(tr('title1') + ' ' + tr('title2'), S.lang, true);       // spoken inside the tap itself: phones only start speech from a gesture
    cancelAll();
    try { await iris(false); } catch (e) { return; }
    title.hidden = true;
    app.classList.remove('home');
    BG.bare(false);
    loop();
  }
  function goHome() {
    cancelAll();
    running = false;
    grown.hidden = true; book.hidden = true;
    reset(null);
    irisEl.hidden = true;
    app.classList.add('home');
    BG.bare(true);
    title.hidden = false;
  }

  /* ---------- sticker book ---------- */
  function updateBook() { btnBook.querySelector('b').textContent = String(S.stickers.length); }
  function openBook() {
    SND.fx.pop();
    const grid = h('div', 'book-grid'), close = h('button', 'key', tr('close'));
    close.type = 'button';
    DATA.dishes.forEach(d => {
      const have = S.stickers.includes(d.id), b = h('button', have ? 'have' : '', PX.el('dish-' + d.id));
      b.type = 'button'; b.setAttribute('aria-label', d[S.lang]);
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        fire(anim(b, 'jello', 350));
        if (have) { SND.fx.ding(3); speak(d[S.lang]); } else SND.fx.boing();
      });
      grid.append(b);
    });
    const inner = h('div', 'book-in', h('h2', '', tr('book'), h('b', '', ` ${S.stickers.length}/${DATA.dishes.length}`)), grid, close);
    inner.addEventListener('click', ev => ev.stopPropagation());
    close.addEventListener('click', () => { book.hidden = true; });
    book.textContent = '';
    book.append(inner);
    book.hidden = false;
    fire(anim(inner, 'popIn', 300));
  }

  /* ---------- grown-ups sheet ---------- */
  function setLang(l) { S.lang = l; save(); applyLang(); }
  function renderGrown() {
    const btn = (label, pressed, fn, cls) => {
      const b = h('button', cls || '', label);
      b.type = 'button';
      if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
      b.addEventListener('click', fn);
      return b;
    };
    const row = (label, ...btns) => h('div', 'set-row', h('span', '', label), ...btns);
    const table = h('table');
    table.append(h('tr', '', h('th'), h('th', '', tr('gPlay')), h('th', '', tr('gIdea'))));
    tr('gRows').forEach(([game, idea], i) => {
      table.append(h('tr', '', h('td', '', h('span', '', icon('step-' + DATA.steps[i], 'now', 4), tr('steps')[i])), h('td', '', game), h('td', 'idea', idea)));
    });
    const talk = h('ul');
    tr('gTalk').forEach(s => talk.append(h('li', '', s)));
    const reset = btn(tr('gReset'), null, () => {
      Object.assign(S, { stickers: [], rounds: 0, city: 0, grad: false });
      save(); updateBook(); BG.setLit(0);
      reset.textContent = tr('gCleared');
    }, 'warn');
    grown.textContent = '';
    grown.append(h('div', 'sheet',
      h('h2', '', tr('gTitle')), h('p', '', tr('gIntro')), table,
      h('h3', '', tr('gTalkTitle')), talk,
      h('h3', '', tr('gSet')),
      row(tr('gLang'), btn('English', S.lang === 'en', () => { setLang('en'); renderGrown(); }), btn('中文', S.lang === 'zh', () => { setLang('zh'); renderGrown(); })),
      row(tr('gVoice'), btn(tr('on'), S.voice, () => { S.voice = true; VOICE.set(true); VOICE.say(tr('gVoice'), S.lang, true); save(); renderGrown(); }), btn(tr('off'), !S.voice, () => { S.voice = false; VOICE.set(false); save(); renderGrown(); })),
      row(tr('gMusic'), btn(tr('on'), S.music, () => { S.music = true; SND.setMusic(true); save(); renderGrown(); }), btn(tr('off'), !S.music, () => { S.music = false; SND.setMusic(false); save(); renderGrown(); })),
      h('div', 'sheet-foot', btn(tr('gBack'), null, () => { grown.hidden = true; }, 'go'), btn(tr('gHome'), null, goHome), reset)));
  }
  function openGrown() { SND.fx.pop(); renderGrown(); grown.hidden = false; }
  /* a toddler taps; only a held press opens the grown-ups sheet */
  function holdToOpen(btn) {
    let tm = 0;
    const stop = () => { clearTimeout(tm); btn.classList.remove('holding'); };
    btn.addEventListener('pointerdown', ev => {
      if (ev.button > 0) return;
      btn.classList.add('holding');
      tm = setTimeout(() => { stop(); openGrown(); }, 900);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, stop));
    btn.addEventListener('click', ev => { if (ev.detail === 0) openGrown(); });
  }

  function applyLang() {
    document.documentElement.lang = S.lang === 'zh' ? 'zh-Hans' : 'en';
    $('#logo1').textContent = tr('title1'); $('#logo2').textContent = tr('title2');
    $('#tagline').textContent = tr('tagline'); $('#playLabel').textContent = tr('play');
    $('#btnLang').textContent = tr('otherLang'); $('#btnGrown2').textContent = tr('hold');
    [...track.children].forEach((li, i) => { li.lastChild.textContent = tr('steps')[i]; });
    btnGrown.setAttribute('aria-label', tr('hold')); btnBook.setAttribute('aria-label', tr('book'));
    A.pot.el.setAttribute('aria-label', tr('aPot')); A.bobo.el.setAttribute('aria-label', tr('aBobo'));
    A.friend.el.setAttribute('aria-label', tr('aFriend'));
  }
  /* Chinese display face, fetched as a subset holding only the characters the game uses */
  function loadChineseFont() {
    const all = JSON.stringify(TXT.zh) + JSON.stringify(DATA);
    const chars = [...new Set([...all].filter(ch => ch.charCodeAt(0) > 0x2000))].join('');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=ZCOOL+KuaiLe&display=swap&text=' + encodeURIComponent(chars);
    document.head.append(link);
  }

  function boot(data) {
    load(data);
    const st = document.createElement('style');
    st.textContent = PX.css();
    document.head.append(st);
    loadChineseFont();
    BG.mount($('#bg'));
    BG.bare(true);
    FX.mount($('#fx'), REDUCED);
    buildTrack(); buildStage(); buildTitle();
    VOICE.set(S.voice); SND.setMusic(S.music);
    applyLang(); updateBook();
    setStep(-1, true);
    layout();
    BG.setLit(S.city);
    window.addEventListener('resize', layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout).catch(() => {});
    SND.onBeat(beat);

    $('#btnPlay').addEventListener('click', start);
    $('#btnLang').addEventListener('click', () => { SND.unlock(); SND.fx.tap(); setLang(S.lang === 'en' ? 'zh' : 'en'); });
    holdToOpen(btnGrown); holdToOpen($('#btnGrown2'));
    listen(btnBook, openBook);
    book.addEventListener('click', () => { book.hidden = true; });
    /* housekeeping for touch screens */
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, () => SND.unlock(), { passive: true }));
    document.addEventListener('contextmenu', ev => ev.preventDefault());
    document.addEventListener('gesturestart', ev => ev.preventDefault());
    document.addEventListener('touchstart', () => {}, { passive: true });
    document.addEventListener('visibilitychange', () => {
      SND.pause(document.hidden);
      if (document.hidden) { try { window.speechSynthesis.cancel(); } catch (e) { /* no speech */ } }
    });

    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ lang: S.lang, voice: S.voice, music: S.music, stickers: S.stickers, rounds: S.rounds, city: S.city, grad: S.grad }));
    window.__sk = { S, get round() { return current; } };
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
