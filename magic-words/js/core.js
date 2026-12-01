/* Rainbow Rose — small engine: helpers, tweens, and the per-level "game context" (g)
   that every mini-game uses to place sprites, wait for taps, speak, and give stars. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SPEED = () => window.FAST === true ? 0.02 : (window.FAST || 1); // test hook: shrink every wait
const T = ms => ms * SPEED();
const sleep = ms => new Promise(r => setTimeout(r, T(ms)));

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

const stage = $('#stage'), field = $('#field'), captionEl = $('#caption'), handEl = $('#hand');
const RAINBOW = ['#ff4f9a', '#ff9f1c', '#ffc531', '#22c58b', '#38b6ff', '#8b5cf6'];
const PLAY_ICON = '<svg viewBox="0 0 24 24"><path d="M7 4v16l14-8z"/></svg>';

const TALL = { bunny: 2.03, princess: 1.75, piggy: 1.41, rose: 1.4, carousel: 1.35, kitty: 1.32, mermaid: 1.32, castle: 1.26 }; // height / width
class Abort extends Error { }

const NUMS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
function caption(text) {
  if (!text || !text.length) { captionEl.classList.remove('show'); return; }
  captionEl.textContent = Voice.text(text);
  captionEl.classList.add('show');
}

/* ---- tweens (Web Animations) ---- */
const fin = a => a.finished.catch(() => { });
function tween(node, frames, ms = 400, easing = 'cubic-bezier(.3,1.5,.5,1)', extra) {
  return fin(node.animate(frames, Object.assign({ duration: Math.max(1, T(ms)), easing }, extra)));
}
const pop = node => tween(node, [{ scale: '1 1' }, { scale: '1.3 0.75' }, { scale: '0.88 1.18' }, { scale: '1 1' }], 380, 'ease-out');
const shake = node => tween(node, [{ translate: '0 0' }, { translate: '-7% 0' }, { translate: '7% 0' }, { translate: '-5% 0' }, { translate: '4% 0' }, { translate: '0 0' }], 420, 'ease-out');
const popIn = (node, ms = 420) => tween(node, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], ms);
const popOut = (node, ms = 260) => tween(node, [{ scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }], ms, 'ease-in').then(() => node.remove());

/* Where an element's centre is, in % of the field. */
function posOf(node) {
  const r = node.getBoundingClientRect(), f = field.getBoundingClientRect();
  return [((r.left + r.width / 2 - f.left) / f.width) * 100, ((r.top + r.height / 2 - f.top) / f.height) * 100];
}
/* Freeze a moving element where it is right now (stops its running animations). */
function freeze(node) {
  const [x, y] = posOf(node);
  node.getAnimations().forEach(a => a.cancel());
  node.style.left = x + '%'; node.style.top = y + '%';
}
/* Move to x,y (% of field). `arc` lifts the middle of the path, for hops. */
function moveTo(node, x, y, ms = 600, easing = 'cubic-bezier(.45,0,.2,1)', arc = 0) {
  const fx = parseFloat(node.style.left), fy = parseFloat(node.style.top);
  node.style.left = x + '%'; node.style.top = y + '%';
  const frames = arc
    ? [{ left: fx + '%', top: fy + '%' }, { left: (fx + x) / 2 + '%', top: (fy + y) / 2 - arc + '%' }, { left: x + '%', top: y + '%' }]
    : [{ left: fx + '%', top: fy + '%' }, { left: x + '%', top: y + '%' }];
  return tween(node, frames, ms, easing);
}

function showHand(target) {
  if (!target || !target.isConnected) return;
  const r = target.getBoundingClientRect(), s = stage.getBoundingClientRect();
  handEl.style.left = r.left + r.width / 2 - s.left + 'px';
  handEl.style.top = r.top + r.height * 0.55 - s.top + 'px';
  handEl.hidden = false;
}
const hideHand = () => { handEl.hidden = true; };

function svgLayer() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'lines'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = '<defs><linearGradient id="rb" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="100" y2="0">' +
    RAINBOW.map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join('') + '</linearGradient></defs>';
  field.appendChild(svg);
  svg.line = (a, b) => {
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]);
    svg.appendChild(l); return l;
  };
  return svg;
}

let current = null; // the running game context, if any

function makeCtx() {
  const g = { dead: false, lastLine: '', hintTarget: null, lastInput: performance.now() };
  const rejecters = new Set(), timers = new Set();

  /* Wrap a promise so it rejects with Abort once the player leaves the level. */
  g.guard = p => new Promise((res, rej) => {
    if (g.dead) return rej(new Abort());
    rejecters.add(rej);
    Promise.resolve(p).then(v => { rejecters.delete(rej); g.dead ? rej(new Abort()) : res(v); }, rej);
  });
  g.wait = ms => g.guard(sleep(ms));
  /* A line worth pausing for. Still never traps the player: any tap skips it. */
  g.say = (text, opts) => {
    g.lastLine = text; g.reminded = false; caption(text);
    return g.guard(new Promise(res => {
      const t0 = performance.now(); let over = false;
      const end = () => { if (over) return; over = true; document.removeEventListener('pointerdown', skip, true); res(); };
      const skip = () => { if (performance.now() - t0 > T(500)) { Voice.stop(); end(); } };
      document.addEventListener('pointerdown', skip, true);
      Voice.say(text).then(end);
    }));
  };
  /* A little emoji that floats up from something: instant feedback without words. */
  g.emote = (emoji, node, size = 9) => {
    const [x, y] = posOf(node), e = g.obj(emoji, x, y - 6, size);
    e.style.zIndex = 5;
    tween(e, [{ translate: '0 0', opacity: 0, scale: 0.4 }, { translate: '0 -60%', opacity: 1, scale: 1.1, offset: 0.25 }, { translate: '0 -160%', opacity: 0, scale: 1 }], 1100, 'ease-out').then(() => e.remove());
  };
  /* Friends react when poked, so nothing on screen is dead. */
  g.pet = node => {
    node.style.pointerEvents = 'auto';
    node.addEventListener('pointerdown', () => { if (node.classList.contains('tapme')) return; pop(node); Sound.boing(); FX.hearts(node); });
    return node;
  };
  g.tell = text => { g.lastLine = text; g.reminded = false; caption(text); Voice.say(text); };
  g.count = async n => { Sound.note(n - 1); await g.say(NUMS[n - 1]); };
  g.every = (ms, fn) => { const id = setInterval(() => { if (!g.dead) fn(); }, Math.max(15, T(ms))); timers.add(id); return () => { clearInterval(id); timers.delete(id); }; };

  g.kill = () => {
    if (g.dead) return;
    g.dead = true; timers.forEach(clearInterval); timers.clear();
    rejecters.forEach(r => r(new Abort())); rejecters.clear();
    Voice.stop(); hideHand();
  };

  /* Resolve when the player taps `node`. */
  g.tap = node => g.choose([node]);
  /* Resolve with whichever of `nodes` is tapped first. */
  g.choose = nodes => g.guard(new Promise(res => {
    const on = e => {
      e.preventDefault();
      nodes.forEach(n => { n.removeEventListener('pointerdown', on); n.classList.remove('tapme'); });
      Sound.tap(); res(e.currentTarget);
    };
    nodes.forEach(n => { n.classList.add('tapme'); n.addEventListener('pointerdown', on); });
  }));

  /* After a few idle seconds a hand points at `target` (an element, or a function returning one). */
  g.hint = target => { g.hintTarget = target; g.lastInput = performance.now(); hideHand(); };
  g.every(500, () => {
    if (!g.hintTarget || performance.now() - g.lastInput < T(3500)) return;
    const t = typeof g.hintTarget === 'function' ? g.hintTarget() : g.hintTarget;
    if (t) showHand(t);
    // still stuck after a while: say the instruction once more
    if (!g.reminded && g.lastLine && performance.now() - g.lastInput > T(9000)) { g.reminded = true; Voice.say(g.lastLine); }
  });

  /* `w` is the width a sticker of ordinary shape gets; tall ones are narrowed so heights match. */
  g.spr = (name, x, y, w, cls = 'bob') => {
    const d = el('div', 'spr ' + cls, field);
    d.style.cssText = `left:${x}%;top:${y}%;width:calc(var(--u)*${(w * Math.min(1, 1.45 / (TALL[name] || 1.35))).toFixed(1)})`;
    const i = el('img', '', d); i.src = ASSET + name + '.webp'; i.alt = ''; i.draggable = false;
    return d;
  };
  g.obj = (text, x, y, size = 12, cls = '') => {
    const d = el('div', 'obj ' + cls, field, text);
    d.style.cssText = `left:${x}%;top:${y}%;font-size:calc(var(--u)*${size})`;
    return d;
  };
  g.box = (cls, x, y, html) => {
    const d = el('div', 'box ' + cls, field, html);
    d.style.left = x + '%'; d.style.top = y + '%';
    return d;
  };

  let stars = 0;
  g.star = async () => {
    const s = $$('#stars .st')[stars++];
    if (s) { s.classList.add('on'); FX.at(s, { n: 12 }); }
    Sound.star(); Voice.cheer();
    await g.wait(350);
  };
  g.yay = node => { Sound.win(); if (node) FX.at(node, { n: 22, speed: 340 }); };
  return g;
}

/* Taps anywhere: a little ring + sparkle trail, and the idle hint timer resets. */
document.addEventListener('pointerdown', e => {
  FX.ring(e.clientX, e.clientY);
  if (current) { current.lastInput = performance.now(); hideHand(); }
}, true);
document.addEventListener('pointermove', e => { if (e.pressure > 0 || e.pointerType === 'mouse' && e.buttons) FX.trail(e.clientX, e.clientY); }, true);
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dragstart', e => e.preventDefault());
