/* Rainbow Rose — screens and flow: title, story, map, level wrapper (intro → game → magic
   word → sticker), sticker book, grown-ups page, and the finale. */
const SAVE_KEY = 'rainbow-rose-v1';
const save = { done: {}, seenIntro: false, finale: false, unlockAll: false, muted: false, party: 0, lang: 'both' };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) { }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };
const doneCount = () => WORDS.filter(w => save.done[w.id]).length;

const backdrop = $('#backdrop');
let busy = false, screen = 'title';

function layout() {
  const app = $('#app'), cs = getComputedStyle(app);
  const aw = app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = app.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const w = Math.max(200, Math.min(aw, ah * 0.8)), h = Math.max(280, ah);
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.setProperty('--u', Math.min(w / 100, h / 140) + 'px');
  stage.style.setProperty('--v', h / 100 + 'px');
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 200));
layout();

function show(id) { $$('.screen').forEach(s => { s.hidden = s.id !== id; }); screen = id; }
function setBg(name) { backdrop.className = name; }
function clearField() { field.innerHTML = ''; caption(''); hideHand(); }
function resetHud() { $$('#stars .st').forEach(s => s.classList.remove('on')); }

async function wipe(fn) {
  const w = $('#wipe');
  w.style.pointerEvents = 'auto'; Sound.whoosh();
  await fin(w.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(125% at 50% 50%)' }], { duration: Math.max(1, T(190)), easing: 'ease-in', fill: 'forwards' }));
  await fn();
  await fin(w.animate([{ clipPath: 'circle(125% at 50% 50%)' }, { clipPath: 'circle(0% at 50% 50%)' }], { duration: Math.max(1, T(230)), easing: 'ease-out', fill: 'forwards' }));
  w.style.pointerEvents = 'none';
}

/* ---------- map ---------- */
const NODE_POS = [[20, 85], [50, 88], [80, 85], [67, 68.5], [33, 66], [20, 49], [50, 51.5], [80, 49]];
const PARTY_POS = [83, 25];

function buildMap() {
  const pts = [...NODE_POS, [50, 30]];
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], bend = y0 === y1 || Math.abs(y1 - y0) < 6 ? 5 : 0;
    d += ` Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + bend} ${x1} ${y1}`;
  }
  $$('#path path').forEach(p => p.setAttribute('d', d));
  const nodes = $('#nodes');
  WORDS.forEach((w, i) => {
    const b = el('button', 'node', nodes, `<span class="disc jelly" style="--c:${w.color}"></span><img src="${ASSET}${w.host}.webp" alt=""><b class="num">${i + 1}</b><span class="nstars">★★★</span>`);
    b.style.left = NODE_POS[i][0] + '%'; b.style.top = NODE_POS[i][1] + '%';
    b.setAttribute('aria-label', `${w.hostName}: ${w.word}`);
    b.addEventListener('click', () => {
      if (b.classList.contains('locked')) {
        Sound.oops(); shake(b);
        const next = WORDS.find(x => !save.done[x.id]);
        if (next) Voice.say('Play the glowing friend first!');
        return;
      }
      startLevel(i);
    });
    w.node = b;
  });
  const p = el('button', 'node', nodes, '<span class="disc jelly"></span><span class="big">🎉</span>');
  p.id = 'partyNode'; p.style.left = PARTY_POS[0] + '%'; p.style.top = PARTY_POS[1] + '%';
  p.setAttribute('aria-label', 'Clever Party');
  p.addEventListener('click', () => {
    if (p.classList.contains('locked')) { Sound.oops(); shake(p); Voice.say('Play with all eight friends to open the Clever Party!'); return; }
    startParty();
  });
  const petals = $('#petals');
  WORDS.forEach(w => { const i = el('i', '', petals); i.style.setProperty('--c', w.color); });
}

function refreshMap() {
  const n = doneCount();
  let openSet = false;
  WORDS.forEach((w, i) => {
    const done = !!save.done[w.id];
    const open = !done && !openSet && (i === 0 || save.done[WORDS[i - 1].id] || save.unlockAll);
    if (open) openSet = true;
    w.node.classList.toggle('done', done);
    w.node.classList.toggle('open', open);
    w.node.classList.toggle('locked', !done && !open && !save.unlockAll);
  });
  const all = n === WORDS.length;
  $('#partyNode').classList.toggle('locked', !all && !save.unlockAll);
  $('#partyNode').classList.toggle('open', all && !save.party);
  $('#mapRose').style.filter = `grayscale(${1 - n / WORDS.length}) brightness(${0.9 + 0.1 * n / WORDS.length})`;
  $$('#petals i').forEach((p, i) => p.classList.toggle('on', !!save.done[WORDS[i].id]));
  $('#musicBtn').classList.toggle('dim', Sound.muted);
}

async function toMap(celebrate) {
  if (current) { current.kill(); current = null; }
  Voice.stop();
  await wipe(() => { show('map'); setBg('sky'); clearField(); Sound.setMood('map'); if (!celebrate) refreshMap(); });
  if (!celebrate) Voice.say('Tap a friend to play!');
  if (celebrate) {
    await sleep(250);
    refreshMap(); Sound.sparkle(); pop($('#mapRose')); FX.at($('#mapRose'), { n: 30, speed: 360 });
    Voice.say(doneCount() === WORDS.length ? 'The Rainbow Rose has all her colours!' : 'The rose got a new colour!');
    const next = $('.node.open'); if (next) { await sleep(500); pop(next); FX.at(next, { n: 14 }); Sound.pop(); }
  }
}

/* ---------- a level: intro → game → magic word → sticker ---------- */
async function runLevel(bg, body, pack) {
  if (busy) return; busy = true;
  Voice.stop(); Voice.load(pack);
  await wipe(() => { show('play'); setBg(bg); clearField(); resetHud(); Sound.setMood('game'); });
  const g = current = makeCtx();
  busy = false;
  try { await body(g); }
  catch (e) { if (!(e instanceof Abort)) { console.error(e); if (current === g) toMap(); } }
}

function startLevel(i) {
  const w = WORDS[i];
  return runLevel(w.bg, async g => {
    await Games[w.id](g);
    const first = !save.done[w.id];
    save.done[w.id] = true; persist();
    await finishCard(g, w, first);
    current = null; g.kill();
    if (doneCount() === WORDS.length && !save.finale) return runFinale();
    // first time through, roll straight on to the next friend; replays go back to the map
    const next = WORDS.findIndex(x => !save.done[x.id]);
    if (first && next >= 0) return startLevel(next);
    await toMap(false);
  }, w.id);
}

function startParty() {
  return runLevel('dream', async g => {
    Sound.setMood('party');
    await Games.party(g);
    save.party++; persist();
    await goButton(g, 50, 60);
    current = null; g.kill();
    await toMap(false);
  }, 'party');
}

async function goButton(g, x, y) {
  const go = el('button', 'jelly goBtn', field, PLAY_ICON);
  go.setAttribute('aria-label', 'Next');
  if (x != null) { go.style.left = x + '%'; go.style.top = y + '%'; }
  popIn(go, 260); g.hint(go);
  await g.tap(go);
  Sound.pop();
}

/* One quick card: the sticker lands, the idea she just played gets its name, and on we go. */
async function finishCard(g, w, first) {
  await g.guard(tween(field, [{ opacity: 1 }, { opacity: 0 }], 160, 'ease-in'));
  clearField(); field.style.opacity = '';
  el('div', 'rays', field);
  el('div', 'ribbon', field, first ? 'New sticker!' : 'Great practice!');
  const st = g.spr(w.host, 50, 42, 40, '');
  Sound.bigWin(); FX.confetti(100);
  tween(st, [{ scale: 3, rotate: '-40deg', opacity: 0 }, { scale: 0.9, rotate: '6deg', opacity: 1 }, { scale: 1, rotate: '-3deg', opacity: 1 }], 450, 'cubic-bezier(.3,1.3,.5,1)')
    .then(() => { st.classList.add('bob'); FX.at(st, { n: 26, speed: 380 }); });
  st.style.rotate = '-3deg'; g.pet(st);
  const tag = g.box('wordtag', 50, 70, w.word); tag.style.setProperty('--c', w.color);
  tag.style.fontSize = `calc(var(--u) * ${w.word.length > 16 ? 6 : 7.6})`; tag.style.whiteSpace = 'nowrap'; popIn(tag, 500);
  const n = doneCount();
  const rose = g.spr('rose', 13, 72, 15, ''); rose.style.filter = `grayscale(${1 - n / WORDS.length})`; popIn(rose, 600);
  if (first) setTimeout(() => { if (rose.isConnected) { pop(rose); FX.at(rose, { n: 12 }); Sound.sparkle(); } }, T(900));
  g.tell([first ? 'You won a new sticker!' : 'Great practice!', w.done]);
  const next = WORDS.find(x => !save.done[x.id]); if (next) Voice.load(next.id); // have the next friend's voice ready
  await goButton(g);
}

/* ---------- story + finale ---------- */
function story() {
  return runLevel('sky', async g => {
    const rose = g.pet(g.spr('rose', 50, 44, 46));
    rose.style.filter = 'grayscale(1) brightness(.9)'; popIn(rose);
    const spots = [[16, 21], [84, 22], [12, 58], [88, 58], [24, 78], [76, 78], [50, 16]];
    ['bunny', 'piggy', 'princess', 'mermaid', 'kitty', 'castle', 'carousel'].forEach((n, i) => {
      popIn(g.pet(g.spr(n, spots[i][0], spots[i][1], 19)), 300 + i * 90);
    });
    Sound.gliss();
    g.tell('Oh no! The Rainbow Rose lost her colours. Play with her friends to bring them back!');
    save.seenIntro = true; persist();
    await goButton(g, 50, 82);
    current = null; g.kill();
    return startLevel(0);
  });
}

function runFinale() {
  return runLevel('dream', async g => {
    Sound.setMood('party');
    const car = g.spr('carousel', 50, 50, 44);
    const rose = g.spr('rose', 50, 15, 22); rose.style.zIndex = 3;
    const riders = WORDS.filter(w => w.host !== 'carousel' && w.host !== 'rose').map(w => g.spr(w.host, 50, 50, 17, ''));
    let t0 = performance.now();
    g.every(33, () => {
      const t = (performance.now() - t0) / 1000;
      riders.forEach((r, i) => {
        const a = t * 0.9 + i * (Math.PI * 2 / riders.length);
        r.style.left = 50 + Math.cos(a) * 37 + '%'; r.style.top = 52 + Math.sin(a) * 15 + '%';
        r.style.zIndex = Math.sin(a) > 0 ? 2 : 0; r.style.scale = 0.85 + Math.sin(a) * 0.18;
      });
    });
    car.style.zIndex = 1;
    g.every(900, () => { FX.firework(); if (Math.random() < 0.5) Sound.sparkle(); });
    Sound.bigWin(); FX.confetti(140);
    g.tell('You did it! The Rainbow Rose has all her colours back!');
    riders.forEach(r => g.pet(r)); g.pet(car);
    await g.wait(2600);
    g.tell('You practised, saved, chose, shared, and looked closely. You are a superstar! The Clever Party is open now.');
    save.finale = true; persist();
    await goButton(g, 50, 86);
    current = null; g.kill();
    await toMap(false);
  });
}

/* ---------- sticker book ---------- */
function openAlbum() {
  const grid = $('#albumGrid'); grid.innerHTML = '';
  const prompt = doneCount() ? 'Tap a sticker to hear what you learned.' : 'Play to win stickers!';
  $('#albumSay').textContent = Voice.text(prompt); Voice.say(prompt);
  WORDS.forEach(w => {
    const got = !!save.done[w.id];
    const c = el('button', 'cell' + (got ? '' : ' none'), grid, `<img src="${ASSET}${w.host}.webp" alt=""><b>${got ? w.word : '?'}</b>`);
    c.style.setProperty('--c', w.color);
    c.setAttribute('aria-label', got ? w.word : 'Sticker not won yet');
    c.addEventListener('click', () => {
      if (!got) { Sound.oops(); shake(c); return; }
      Sound.sparkle(); pop(c); FX.at(c, { n: 14 });
      $('#albumSay').textContent = Voice.text(w.meaning);
      Voice.say(w.meaning);
    });
  });
  show('album');
}

/* ---------- grown-ups ---------- */
function openGrown() {
  const body = $('#grownBody');
  body.innerHTML =
    '<p>Eight big ideas, each one played rather than explained. She does the thing, sees what it causes, and only then hears its name. A sticker painted by her is the reward.</p>' +
    '<p><em>Every instruction and every "well done" is spoken by a recorded storyteller, in English, Mandarin, or one after the other. Choose on the title screen, or with the EN / 中 button on the map. The same words show at the bottom of the screen. Play never waits for the voice, any tap skips it, and it repeats itself if she seems stuck.</em></p>' +
    WORDS.map(w => `<h3 style="--c:${w.color}">${w.word}</h3><p>Child-size: “${w.meaning}”</p><p><em>What she does:</em> ${w.grown}</p><p><em>Ask later:</em> ${w.ask}</p>`).join('') +
    '<div class="tools"><button id="unlockBtn"></button><button id="resetBtn">Start over</button></div>';
  const ub = $('#unlockBtn'), rb = $('#resetBtn');
  const label = () => { ub.textContent = save.unlockAll ? 'Levels: all open' : 'Levels: one at a time'; };
  label();
  ub.addEventListener('click', () => { save.unlockAll = !save.unlockAll; persist(); label(); });
  let armed = false;
  rb.addEventListener('click', () => {
    if (!armed) { armed = true; rb.textContent = 'Tap again to erase stickers'; return; }
    Object.assign(save, { done: {}, seenIntro: false, finale: false, party: 0 }); persist();
    armed = false; rb.textContent = 'Erased. Start over';
  });
  show('grown');
}

/* ---------- wiring ---------- */
function boot() {
  const logo = $('#logo'), text = 'Rainbow Rose';
  let i = 0;
  logo.innerHTML = text.split(' ').map(word => '<div>' + [...word].map(ch => `<span style="--c:${RAINBOW[i % 6]};--i:${i++}">${ch}</span>`).join('') + '</div>').join('');
  buildMap(); refreshMap();
  Sound.setMuted(!!save.muted);

  // voice language: English, Mandarin, or one after the other
  const LANG_TAG = { en: 'EN', zh: '中', both: 'EN中' };
  const setLang = (l, greet) => {
    Voice.setLang(l); save.lang = Voice.lang; persist();
    $$('#langSel button').forEach(b => b.classList.toggle('on', b.dataset.lang === save.lang));
    $('#langBtn').textContent = LANG_TAG[save.lang];
    if (current && current.lastLine) caption(current.lastLine);
    if (greet) { Sound.init(); Voice.load(); Voice.say('Hello! Let us play!'); }
  };
  setLang(save.lang);
  $$('#langSel button').forEach(b => b.addEventListener('click', () => { Sound.init(); Sound.pop(); setLang(b.dataset.lang, true); }));
  $('#langBtn').addEventListener('click', () => { Sound.pop(); setLang({ en: 'zh', zh: 'both', both: 'en' }[save.lang], true); });

  $('#playBtn').addEventListener('click', () => {
    Sound.init(); Sound.startMusic(); Voice.unlock(); Voice.load(); Sound.pop(); FX.at($('#playBtn'), { n: 24 });
    if (!save.seenIntro && !doneCount()) story(); else { if (busy) return; busy = true; toMap(false).then(() => { busy = false; }); }
  });
  $('#grownBtn').addEventListener('click', openGrown);
  $('#albumBtn').addEventListener('click', () => { Sound.pop(); openAlbum(); });
  $$('.backBtn').forEach(b => b.addEventListener('click', () => {
    Sound.tap(); Voice.stop();
    if (screen === 'grown') { refreshMap(); show('title'); } else show('map');
  }));
  $('#musicBtn').addEventListener('click', () => { save.muted = !Sound.muted; Sound.setMuted(save.muted); persist(); refreshMap(); Sound.pop(); });
  $('#homeBtn').addEventListener('click', () => { if (busy) return; busy = true; Sound.tap(); toMap(false).then(() => { busy = false; }); });
  $('#sayBtn').addEventListener('click', () => { if (current && current.lastLine) { caption(current.lastLine); Voice.say(current.lastLine); } });

  document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.pause(); Voice.stop(); } else Sound.resume(); });
}

/* Keep progress across a live republish when the host offers it. */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) try { hot.snapshot(() => ({ save })); } catch (e) { }
function start(data) { if (data && data.save) Object.assign(save, data.save); boot(); }
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
