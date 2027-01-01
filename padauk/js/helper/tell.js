// Talking with the family: ready sentences, notes, the shopping list.
import { html, useState, useRef, useEffect } from '../lib/h.js';
import { useApp, Icon, My, LinkBtn, Sheet, Speak, gTranslate, waLink, Empty, useDraft } from '../ui.js';
import { PHRASES } from '../data/phrases.js';
import { ym, clock, near } from '../dates.js';
import { doll } from '../art.js';

const id = () => 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const newId = id;

export function sendTalk(app, text, from, k = 'note') {
  return app.act([[`talk/${ym(app.today)}`, { m: { [id()]: { from, at: `${app.today}T${app.time}`, text, k } } }]], { msg: from === 'her' ? 'Sent. Thank you for telling us.' : `Sent to ${app.name}.` });
}
export function talkList(app, n = 40) {
  return app.list('talk').slice(-2).flatMap(([, d]) => Object.entries(d.m || {})).filter(([, m]) => m && !m.gone).map(([i, m]) => ({ id: i, ...m })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(-n);
}
export const familyPhone = (app) => (app.home.family || []).find((p) => p?.phone)?.phone || '';

export function TellFamily({ close, start = '' }) {
  const app = useApp();
  const [text, setText, sent] = useDraft(app, 'tell' + start, start);
  const [g, setG] = useState(0);
  const end = useRef();
  const [more, setMore] = useState(false);
  const all = talkList(app, 60);
  const msgs = more ? all : all.slice(-3);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length]);
  const mine = app.side;
  const send = () => { const t = text.trim(); if (t && sendTalk(app, t, mine)) { setText(''); sent(); } };
  return html`<${Sheet} title=${mine === 'her' ? 'Tell the family' : `Message ${app.name}`} my=${mine === 'her' ? 'မိသားစုကို ပြောမယ်' : ''} onClose=${close} k="tall chat" foot=${() => html`<form class="composer" onSubmit=${(e) => { e.preventDefault(); send(); }}>
      <textarea id="tell-text" rows="1" value=${text} aria-label="Message" placeholder="Write here" onInput=${(e) => setText(e.target.value)} /><button type="submit" class="send" disabled=${!text.trim()} aria-label="Send"><${Icon} n="b:arrow-up" s=${22} /></button></form>`}>
    <div class="msgs">${all.length > msgs.length && html`<button type="button" class="tx ctr" onClick=${() => setMore(true)}>Earlier messages</button>`}${msgs.length ? msgs.map((m, n) => html`${(n === 0 || msgs[n - 1].at.slice(0, 10) !== m.at.slice(0, 10)) && html`<div class="day-l">${near(m.at.slice(0, 10), app.today)}</div>`}<div key=${m.id} class=${`msg ${m.from === mine ? 'me' : ''}`}><p>${app.f(m.text)}</p><small>${clock(m.at.slice(11))}${m.from !== mine ? html` · <a href=${gTranslate(app.f(m.text), mine === 'her' ? 'my' : 'en')} target="_blank" rel="noopener noreferrer">Translate</a>` : ''}</small></div>`) : html`<${Empty} art=${doll(84)} t="No messages yet" d="A short note is enough." />`}<i ref=${end} /></div>
    ${mine === 'her' && html`<h3>Ready sentences</h3>
    <div class="chips scroll">${PHRASES.map((p, n) => html`<button type="button" class=${g === n ? 'on' : ''} aria-pressed=${g === n} onClick=${() => setG(n)}>${app.f(p.g)}</button>`)}</div>
    <ul class="phr">${PHRASES[g].items.map(([en, my]) => html`<li><button type="button" class="phr-b" onClick=${() => setText(app.f(en))}><b>${app.f(en)}</b><${My}>${my}<//></button><${Speak} text=${app.f(en)} /></li>`)}</ul>
    <p class="hint">Tap a sentence to put it in the box. You can change it.</p>`}
    ${text.trim() && html`<div class="btn-row"><${LinkBtn} k="soft" ic="whatsapp-logo" href=${waLink(text, mine === 'her' ? familyPhone(app) : app.home.phone)}>WhatsApp<//><${LinkBtn} k="soft" ic="translate" href=${gTranslate(text, mine === 'her' ? 'en' : 'my')}>Translate<//></div>`}
  <//>`;
}

const QUICK = ['Rice', 'Eggs', 'Milk', 'Fish', 'Chicken', 'Tofu', 'Vegetables', 'Fruit', 'Cooking oil', 'Washing powder', 'Dish soap', 'Bin bags', 'Toilet paper', 'Plasters'];
export function shopList(app) {
  return Object.entries((app.get('shop/list') || {}).i || {}).filter(([, v]) => v && !v.gone).map(([k, v]) => ({ id: k, ...v })).sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)) || (a.at < b.at ? 1 : -1));
}
export function Shop({ close }) {
  const app = useApp();
  const [t, setT] = useState('');
  const items = shopList(app);
  const open = items.filter((i) => !i.done);
  const have = new Set(open.map((i) => i.t.toLowerCase()));
  const put = (name) => { const v = name.trim(); if (v) { app.act([['shop/list', { i: { [id()]: { t: v, by: app.side, at: `${app.today}T${app.time}` } } }]]); setT(''); } };
  const tick = (i) => app.act([['shop/list', { i: { [i.id]: { done: !i.done } } }]]);
  const text = `Shopping list: ${open.map((i) => i.t).join(', ')}`;
  return html`<${Sheet} title="Shopping list" my="ဈေးဝယ်စာရင်း" onClose=${close} k="tall" foot=${() => html`<form class="composer" onSubmit=${(e) => { e.preventDefault(); put(t); }}><input id="shop-new" value=${t} aria-label="Add to the list" placeholder="Add something" autocomplete="off" onInput=${(e) => setT(e.target.value)} /><button type="submit" class="send" disabled=${!t.trim()} aria-label="Add"><${Icon} n="b:plus" s=${22} /></button></form>`}>
    <p class="lead">You and the family share this list. ${open.length ? `${open.length} to buy.` : 'Nothing to buy now.'}</p>
    <ul class="shop">${items.map((i) => html`<li key=${i.id} class=${i.done ? 'done' : ''}><button type="button" aria-pressed=${Boolean(i.done)} onClick=${() => tick(i)}><i>${i.done && html`<${Icon} n="b:check" s=${16} />`}</i><span>${i.t}<small>${i.by === app.side ? 'You' : app.side === 'her' ? 'Family' : app.name}, ${near(i.at.slice(0, 10), app.today)}</small></span></button>
      ${i.done && html`<button type="button" class="ib" aria-label=${`Remove ${i.t}`} onClick=${() => app.act([['shop/list', { i: { [i.id]: { gone: true } } }]], { undo: true, msg: 'Removed.' })}><${Icon} n="b:x" s=${18} /></button>`}</li>`)}</ul>
    <h3>Add with one tap</h3>
    <div class="chips">${QUICK.filter((q) => !have.has(q.toLowerCase())).map((q) => html`<button type="button" onClick=${() => put(q)}><${Icon} n="b:plus" s=${14} />${q}</button>`)}</div>
    ${open.length > 0 && html`<div class="btn-row"><${LinkBtn} k="soft" ic="whatsapp-logo" href=${waLink(text, app.side === 'her' ? familyPhone(app) : app.home.phone)}>Send by WhatsApp<//></div>`}
  <//>`;
}
