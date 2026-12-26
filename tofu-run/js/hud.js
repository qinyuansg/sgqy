// ─────────────────────────────────────────────────────────────
// HUD — DOM overlay: score, speed, flow, gates, zone, rival, trick
// call-outs, radio lines, hints, and every menu screen
// ─────────────────────────────────────────────────────────────
import { clamp } from './config.js';

const $ = id => document.getElementById(id);
const num = n => Math.round(n).toLocaleString('en-US');
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const SCREENS = ['menu', 'countdown', 'gameover', 'paused'];

export class HUD {
  constructor() {
    this.el = {};
    for (const id of ['hud', 'score', 'mult', 'dist', 'tofu', 'speedVal', 'boostBar', 'boostWrap',
      'boostHint', 'rival', 'rivalGap', 'zoneName', 'zoneFill', 'gateBar', 'trick', 'announce', 'hint', 'radio',
      'radioWho', 'radioTxt', 'vignette', 'menu', 'countdown', 'countNum', 'gameover', 'paused',
      'goReason', 'goStats', 'goRecord', 'goScore', 'goCoins', 'goEarn', 'goMissions', 'goMissionH',
      'menuBest', 'menuMissions', 'pauseMissions', 'rankLv', 'rankTitle', 'rankPips', 'coins', 'gearDot',
      'gearDot2', 'luLv', 'luTitle', 'luRewards', 'luStory', 'luChapter', 'luText', 'luWho',
      'gearCoins', 'skiRow', 'upgList', 'storyList', 'shareBtn']) this.el[id] = $(id);
    this._lastSpeed = -1;
    this._lastScore = -1;
    this._hint = null;
    this.touch = false; // set by main.js: touch devices get touch wording
  }

  show(name) {
    for (const s of SCREENS) this.el[s].classList.toggle('hidden', s !== name);
    this.el.hud.classList.toggle('hidden', name === 'menu' || name === 'gameover' || name === 'countdown');
  }

  sheet(id, open) { $(id).classList.toggle('hidden', !open); }

  // ---------- mission rows (menu, pause, results) ----------
  _missions(host, list) {
    host.innerHTML = '';
    for (const m of list) {
      const row = el('div', 'mission' + (m.done ? ' done' : ''));
      row.append(el('i', 'tick', m.done ? '✓' : ''), el('span', 'm-text', m.text));
      if (!m.done && m.showBar && m.n > 1) {
        const shown = m.n < 10 && !Number.isInteger(m.have) ? m.have.toFixed(1) : num(m.have);
        row.append(el('span', 'm-num mono', `${shown} / ${num(m.n)}`));
        const bar = el('div', 'm-bar');
        const fill = el('i');
        fill.style.width = clamp(m.have / m.n, 0, 1) * 100 + '%';
        bar.append(fill);
        row.append(bar);
      }
      host.append(row);
    }
  }

  // ---------- menu ----------
  menu(v) {
    const e = this.el;
    e.rankLv.textContent = `LV ${v.level}`;
    e.rankTitle.textContent = v.title;
    e.coins.textContent = `◈ ${num(v.coins)}`;
    [...e.rankPips.children].forEach((p, i) => p.classList.toggle('on', v.missions[i].done));
    e.menuBest.textContent = v.best > 0 ? `BEST ${num(v.best)} PTS · ${num(v.bestDist)} M` : 'FIRST RUN — MAKE IT COUNT';
    this._missions(e.menuMissions, v.missions);
    e.gearDot.classList.toggle('hidden', !v.canBuy);
    e.gearDot2.classList.toggle('hidden', !v.canBuy);
  }

  pauseMissions(list) { this._missions(this.el.pauseMissions, list); }

  countdown(txt, final) {
    const n = this.el.countNum;
    n.textContent = txt;
    n.classList.toggle('go', final);
    n.classList.remove('pop');
    void n.offsetWidth; // restart animation
    n.classList.add('pop');
  }

  // ---------- in-run ----------
  update(state) {
    const e = this.el;
    const kmh = Math.round(state.speed * 3.6);
    if (kmh !== this._lastSpeed) {
      e.speedVal.textContent = kmh;
      this._lastSpeed = kmh;
    }
    e.speedVal.classList.toggle('hot', state.boosting);

    const sc = Math.floor(state.score);
    if (sc !== this._lastScore) { e.score.textContent = num(sc); this._lastScore = sc; }
    e.mult.textContent = `×${state.mult % 1 ? state.mult.toFixed(2).replace(/0$/, '') : state.mult}`;
    e.mult.classList.toggle('on', state.mult > 1);
    e.mult.style.setProperty('--left', clamp(state.comboLeft, 0, 1).toFixed(2));
    e.dist.textContent = `${num(state.dist)} m`;
    e.tofu.textContent = `◻ ${state.deliveries}`;

    e.zoneFill.style.width = (state.zoneT * 100).toFixed(1) + '%';
    if (e.zoneName.textContent !== state.zoneName) e.zoneName.textContent = state.zoneName;

    const ready = state.meter >= state.cost && !state.boosting;
    e.boostBar.style.width = clamp(state.meter / 100, 0, 1) * 100 + '%';
    e.boostWrap.classList.toggle('ready', ready);
    e.boostWrap.classList.toggle('boosting', state.boosting);
    const hint = state.boosting ? 'RACING TUCK' : ready ? (this.touch ? 'FLOW · DOUBLE-TAP' : 'FLOW · SHIFT') : 'FLOW · RIDE THE GATES';
    if (e.boostHint.textContent !== hint) e.boostHint.textContent = hint;

    e.rivalGap.textContent = `${Math.round(state.rivalGap)} m`;
    const danger = clamp((26 - state.rivalGap) / 22, 0, 1);
    e.rival.classList.toggle('danger', danger > 0.35);
    e.vignette.style.opacity = (danger * 0.75).toFixed(2);
  }

  announce(text, cls = '', ms = 1600) {
    const host = this.el.announce;
    while (host.children.length > 1) host.firstChild.remove();   // two at a time, newest last
    const div = el('div', 'toast ' + cls, text);
    host.appendChild(div);
    setTimeout(() => div.classList.add('out'), ms);
    setTimeout(() => div.remove(), ms + 500);
    return div;
  }

  // the big call-out for a landed trick or a style move
  trick(name, points, mult, cls = '') {
    const t = this.el.trick;
    t.className = cls;
    t.innerHTML = '';
    t.append(el('div', 't-name', name));
    if (points > 0) t.append(el('div', 't-pts mono', `+${num(points)}` + (mult > 1 ? `  ×${mult}` : '')));
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(this._trickT);
    this._trickT = setTimeout(() => t.classList.remove('show'), 1300);
  }

  zoneBanner(index, name, tag) {
    const div = this.announce(`ZONE ${index} · ${name}`, 'zone', 2800);
    if (tag) div.append(el('small', '', tag));
  }

  radio(who, text, ms = 4200) {
    const e = this.el;
    e.radioWho.textContent = who;
    e.radioTxt.textContent = text;
    e.radio.classList.toggle('rival', who === 'ROOK');
    e.radio.classList.remove('hidden');
    clearTimeout(this._radioT);
    this._radioT = setTimeout(() => e.radio.classList.add('hidden'), ms);
  }

  hint(text) {
    if (text === this._hint) return;
    this._hint = text;
    this.el.hint.classList.toggle('hidden', !text);
    if (text) this.el.hint.textContent = text;
  }

  // the race gates of the set being ridden: one mark each, filled when passed
  gates(n, i, ok) {
    const bar = this.el.gateBar;
    clearTimeout(this._gateT);
    if (!n) { bar.classList.add('hidden'); return; }
    if (i === 0 || bar.children.length !== n || bar.classList.contains('hidden')) {
      bar.innerHTML = '';
      for (let k = 0; k < n; k++) bar.append(el('i', k % 2 ? 'blue' : 'red'));
    }
    bar.children[i].classList.add(ok ? 'on' : 'off');
    bar.classList.remove('hidden');
    this._gateT = setTimeout(() => bar.classList.add('hidden'), i === n - 1 ? 1500 : 6000);
  }

  // ---------- results ----------
  results(v) {
    const e = this.el;
    e.goReason.textContent = v.reason;
    e.goRecord.classList.toggle('hidden', !v.record);
    e.goCoins.textContent = `+${num(v.coins)} ◈`;
    e.goEarn.innerHTML = '';
    for (const [label, n] of v.earn) e.goEarn.append(el('span', 'earn-chip mono', `${label} +${num(n)}`));
    e.goStats.innerHTML = '';
    for (const [label, val] of v.stats) {
      const d = el('div', 'stat');
      d.append(el('span', 'v', val), el('span', 'l', label));
      e.goStats.appendChild(d);
    }
    e.goMissionH.textContent = v.rankUp ? 'MISSIONS · ALL COMPLETE' : 'MISSIONS';
    this._missions(e.goMissions, v.missions);
    this.show('gameover');

    // the score counts up
    cancelAnimationFrame(this._countRaf);
    const t0 = performance.now(), dur = 900;
    const step = now => {
      const k = clamp((now - t0) / dur, 0, 1);
      e.goScore.textContent = num(v.score * (1 - Math.pow(1 - k, 3)));
      if (k < 1) this._countRaf = requestAnimationFrame(step);
    };
    e.goScore.textContent = num(v.score);
    this._countRaf = requestAnimationFrame(step);
  }

  levelUp(v) {
    const e = this.el;
    e.luLv.textContent = `LV ${v.level}`;
    e.luTitle.textContent = v.title;
    e.luRewards.innerHTML = '';
    e.luRewards.append(el('span', 'earn-chip mono', `+${num(v.reward)} ◈`));
    if (v.skis) e.luRewards.append(el('span', 'earn-chip', `NEW SKIS · ${v.skis}`));
    e.luStory.classList.toggle('hidden', !v.story);
    if (v.story) {
      e.luChapter.textContent = v.chapter ? `CHAPTER ${v.chapter} · ${v.story.name}` : v.story.name;
      e.luText.textContent = `“${v.story.text}”`;
      e.luWho.textContent = `— ${v.story.who}`;
    }
    this.sheet('levelup', true);
  }

  // ---------- gear ----------
  gear(v, onBuy, onSkis) {
    const e = this.el;
    e.gearCoins.textContent = `◈ ${num(v.coins)}`;
    e.skiRow.innerHTML = '';
    v.pairs.forEach((b, i) => {
      const btn = el('button', 'pair' + (i === v.skis ? ' on' : '') + (b.locked ? ' locked' : ''));
      // jacket, ski, and the two bars of its trim
      const sw = el('i', 'swatch');
      sw.style.background = `linear-gradient(105deg, ${b.coat} 46%, ${b.ski} 46% 74%, ${b.trim} 74% 80%, ${b.ski} 80% 85%, ${b.trim} 85% 91%, ${b.ski} 91%)`;
      btn.append(sw, el('span', '', b.locked ? `CH ${i + 1}` : b.name));
      btn.disabled = b.locked;
      btn.addEventListener('click', () => onSkis(i));
      e.skiRow.append(btn);
    });
    e.upgList.innerHTML = '';
    for (const u of v.upgrades) {
      const row = el('div', 'upg glass');
      const info = el('div', 'upg-info');
      const pips = el('div', 'pips');
      for (let i = 0; i < u.max; i++) pips.append(el('i', i < u.tier ? 'on' : ''));
      info.append(el('div', 'upg-name', u.name), el('div', 'upg-desc', u.desc), pips);
      const btn = el('button', 'buy mono', u.price === null ? 'MAX' : `◈ ${num(u.price)}`);
      btn.disabled = u.price === null || !u.afford;
      btn.addEventListener('click', () => onBuy(u.id));
      row.append(info, btn);
      e.upgList.append(row);
    }
  }

  story(chapters) {
    const host = this.el.storyList;
    host.innerHTML = '';
    for (const c of chapters) {
      const card = el('div', 'story glass' + (c.open ? '' : ' locked'));
      card.append(el('div', 'card-h', c.head));
      if (c.open) card.append(el('p', '', `“${c.text}”`), el('div', 'who', `— ${c.who}`));
      else card.append(el('p', '', c.lock));
      host.append(card);
    }
  }

  toggles(set) {
    for (const [id, on] of [['setSfx', set.sfx], ['setMusic', set.music], ['setPhones', set.phones], ['setHaptics', set.haptics], ['setHelmet', set.helmet]]) {
      $(id).classList.toggle('on', on);
      $(id).setAttribute('aria-checked', String(on));
    }
  }
}
