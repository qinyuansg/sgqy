// The family's Home tab: the facts only they know, the tea talk, and the same transparency list she has.
import { html, useEffect } from '../lib/h.js';
import { useApp, Icon, Art, Btn, Row, Seg, Flowers, useDraft } from '../ui.js';
import { tea } from '../art.js';
import { weekId, near, isDate } from '../dates.js';
import { FACTS } from '../data/child.js';
import { TEA, TEA_HER, STARS } from '../data/phrases.js';
import { teaLatest } from '../insights.js';
import { About } from '../helper/child.js';
import { Seen, Know, TeaCard } from '../helper/me.js';
import { Connect, FamilyLink } from './link.js';

export function FamHome() {
  const app = useApp();
  const filled = FACTS.filter((f) => app.child[f.id]).length;
  const open = (t, c) => app.push({ t, c, back: 'Home' });
  const fam = app.home.family || [];
  const alone = app.link && !app.link.on; // this home is still on one phone only
  const join = () => open('Connect her phone', Connect);
  useEffect(() => { if (app.askLink?.() && alone) join(); }, []); // right after the first questions
  const need = [!app.home.address && 'address', !fam.some((p) => p?.phone) && 'phone numbers', filled < 3 && `${app.childName}’s facts`].filter(Boolean);
  return html`<header class="plain-h"><h1>Our home</h1></header><div class="body">
    ${alone && html`<div class="wake join"><${Icon} n="device-mobile" s=${34} /><div><b>Connect her phone</b><p>Your home is only on this phone now.</p></div><${Btn} k="main" onClick=${join}>Connect both phones<//></div>`}
    ${need.length > 0 && html`<div class="soft-note"><${Icon} n="first-aid" s=${28} /><p><b>Please fill in: ${need.join(', ')}.</b> ${app.name} needs these if something happens to ${app.childName}.</p></div>`}
    <div class="rows"><${Row} ic="first-aid" tint="ask" t="Address and phone numbers" d=${app.home.address || 'Shown on the 995 page'} onClick=${() => open('Address and phones', Contacts)} />
      <${Row} ic="baby" tint="child" t=${`About ${app.childName}`} d=${`${filled} of ${FACTS.length} filled in`} onClick=${() => open(`About ${app.childName}`, About)} />
      <${Row} ic="tea-bag" tint="mine" t="Tea talk" d="Ten minutes a week, both sides" onClick=${() => open('Tea talk', TeaFam)} /></div>
    <h3 class="sec">${app.name}</h3><div class="rows"><${Row} ic="user-circle" tint="rest" t="Name and how you call each other" d=${`${app.name}, ${fam.map((p) => p?.call).filter(Boolean).join(' and ')}`} onClick=${() => open('Names', Names)} />
      <${Row} ic="eye" tint="home" t="What you can see, and what you cannot" d="She has the same list" onClick=${() => open('What you can see', Seen)} />
      <${Row} ic="lifebuoy" tint="clean" t="Good to know and helplines" d="Rest days, salary, windows, from MOM" onClick=${() => open('Good to know', Know)} /></div>
    <h3 class="sec">This app</h3><div class="rows">${app.link?.on && html`<${Row} ic="link" tint="ask" t="Family link" d="For her phone and for new phones" onClick=${() => open('Family link', FamilyLink)} />`}
      ${app.share && html`<div class="row"><${Icon} n="share-network" s=${26} /><span class="row-t"><b>Invite ${app.name}</b><small>Share with her email, as Editor</small></span>${app.share}</div>`}
      ${app.showHer && html`<${Row} ic="device-mobile" tint="rest" t="Open her app" d=${app.demo ? 'Try what she sees' : 'To look at. Only she ticks.'} onClick=${app.showHer} />`}
      ${app.switchRole && html`<${Row} ic="users-three" tint="shop" t="Change who uses this phone" onClick=${app.switchRole} />`}
      ${app.lookSample && html`<${Row} ic="sparkle" tint="child" t="Look at the sample home" onClick=${app.lookSample} />`}
      ${app.startReal && html`<${Row} ic="house-line" tint="child" t="Start with our own home" d="Leave the sample" onClick=${app.startReal} />`}</div>
    <p class="hint">${app.store.kind === 'shared' ? 'Saved in your private shared space. Both phones update by themselves.' : app.store.kind === 'vault' ? 'Saved in your own GitHub account, locked. Both phones update by themselves.' : app.store.kind === 'local' ? 'Saved on this device only.' : 'This is a sample home. Nothing is saved.'}</p></div>`;
}

function Contacts() {
  const app = useApp();
  const h = app.home; const fam = h.family || [];
  const put = (p) => app.act([['plan/home', p]], { msg: 'Saved.' });
  const setP = (i, p) => put({ family: fam.map((x, n) => (n === i ? { ...x, ...p } : x)) });
  return html`<div class="body"><p class="lead">This is what ${app.name} reads to 995. Write it the way you say it.</p>
    <label class="fld" for="ct-a"><span>Full address with unit number</span><textarea id="ct-a" rows="2" value=${h.address || ''} placeholder="Block, street, unit number, postcode" onChange=${(e) => put({ address: e.target.value.trim() })} /></label>
    <label class="fld" for="ct-l"><span>A place nearby that everyone knows</span><input id="ct-l" value=${h.landmark || ''} placeholder="Opposite the primary school" onChange=${(e) => put({ landmark: e.target.value.trim() })} /></label>
    ${fam.map((p, i) => html`<label class="fld" for=${'ct-p' + i}><span>${p.call}’s phone</span><input id=${'ct-p' + i} type="tel" value=${p.phone || ''} placeholder="+65" onChange=${(e) => setP(i, { phone: e.target.value.trim() })} /></label>`)}
    <label class="fld" for="ct-h"><span>${app.name}’s phone, for WhatsApp</span><input id="ct-h" type="tel" value=${h.phone || ''} placeholder="+65" onChange=${(e) => put({ phone: e.target.value.trim() })} /></label></div>`;
}

const HONS = [['Ma', 'Ma'], ['Daw', 'Daw'], ['Naw', 'Naw'], ['Nang', 'Nang'], ['Mi', 'Mi'], ['none', 'None']];
export function Names() {
  const app = useApp();
  const h = app.home; const fam = h.family || []; const c = app.child;
  const put = (p) => app.act([['plan/home', p]], { msg: 'Saved.' });
  return html`<div class="body"><label class="fld" for="nm-n"><span>Her name</span><input id="nm-n" value=${h.name || ''} onChange=${(e) => e.target.value.trim() && put({ name: e.target.value.trim() })} /></label>
    <h3 class="sec">Polite word before her name</h3><${Seg} label="Polite word" value=${h.hon || 'Ma'} items=${HONS} onChange=${(v) => put({ hon: v })} /><p class="hint">Most Myanmar people have no family name. Ma is for a young woman or a peer, Daw for someone older. Naw is Karen, Nang is Shan, Mi is Mon. Ask her which one she likes.</p>
    <h3 class="sec">What she calls you</h3>${fam.map((p, i) => html`<label class="fld" for=${'nm-f' + i}><input id=${'nm-f' + i} value=${p.call} aria-label="Name she uses" onChange=${(e) => e.target.value.trim() && put({ family: fam.map((x, n) => (n === i ? { ...x, call: e.target.value.trim() } : x)) })} /></label>`)}
    ${fam.length < 4 && html`<button type="button" class="tx" onClick=${() => put({ family: [...fam, { id: 'p' + Date.now().toString(36), call: 'Grandma', phone: '' }] })}>Add a person</button>`}
    <h3 class="sec">The child</h3><label class="fld" for="nm-c"><span>Name</span><input id="nm-c" value=${c.name || ''} onChange=${(e) => e.target.value.trim() && app.act([['plan/child', { name: e.target.value.trim() }]], { msg: 'Saved.' })} /></label>
    <label class="fld" for="nm-d"><span>Birthday</span><input id="nm-d" type="date" value=${c.dob || ''} onChange=${(e) => isDate(e.target.value) && app.act([['plan/child', { dob: e.target.value }]], { msg: 'Saved.' })} /></label>
    <${Seg} label="How the app speaks about the child" value=${c.she || ''} items=${[['', 'Name only'], ['she', 'She'], ['he', 'He']]} onChange=${(v) => app.act([['plan/child', { she: v }]])} /></div>`;
}

export function TeaFam() {
  const app = useApp();
  const id = weekId(app.today);
  const d = app.get(`tea/${id}`) || {};
  const r = d.fam?.r || {};
  const [good, setGood, sentGood] = useDraft(app, `good:${id}`, d.fam?.good || '');
  const [tr, setTry, sentTry] = useDraft(app, `try:${id}`, d.fam?.try || '');
  const put = (p, msg) => app.act([[`tea/${id}`, { date: app.today, fam: p }]], { msg });
  const prev = teaLatest(app.get, app.list);
  const herR = d.her?.done ? d.her : null;
  const last = prev && prev.last.id !== id ? prev : null;
  return html`<div class="body"><div class="tea-h"><${Art} svg=${tea(190)} /><p>Ten minutes, two cups of tea. Start with what went well. One thing to try, not five.</p></div>
    <h3 class="sec">How was this week?</h3><div class="rate">${TEA.map((a) => html`<div><span><${Icon} n=${a.ic} s=${24} /><b>${a.t}</b>${r[a.id] ? html`<small>${STARS[r[a.id]]}</small>` : ''}</span><${Flowers} v=${r[a.id] || 0} label=${a.t} onChange=${(v) => put({ r: { [a.id]: v } })} /></div>`)}</div>
    <label class="fld" for="tf-g"><span>What went well</span><textarea id="tf-g" rows="2" value=${good} placeholder="Say something you saw" onInput=${(e) => setGood(e.target.value)} /></label>
    <label class="fld" for="tf-t"><span>One thing to try next</span><textarea id="tf-t" rows="2" value=${tr} placeholder="One small thing, how to do it" onInput=${(e) => setTry(e.target.value)} /></label>
    <${Btn} k="main wide" disabled=${!good.trim() || !Object.keys(r).length} onClick=${() => { if (put({ good: good.trim(), try: tr.trim(), done: true }, `${app.name} can read it now.`)) { sentGood(); sentTry(); } }}>${d.fam?.done ? 'Save again' : 'Share with her'}<//>${!good.trim() ? html`<p class="hint ctr">“What went well” comes first, then you can share.</p>` : !Object.keys(r).length && html`<p class="hint ctr">Give flowers to one area or more, then you can share.</p>`}
    <h3 class="sec">Her side</h3>${herR ? html`<div class="tea-c">${TEA_HER.map((a) => html`<div><span><b>${a.t}</b></span><${Flowers} v=${herR.r?.[a.id] || 0} label=${a.t} s=${20} /></div>`)}${herR.wish && html`<p><b>She would like.</b> ${herR.wish}</p>`}</div>` : html`<p class="hint">${app.name} has not filled in her side yet. Ask her about it over tea.</p>`}
    ${last && html`<h3 class="sec">Last time, ${near(last.last.date, app.today)}</h3><${TeaCard} t=${last} />`}</div>`;
}
