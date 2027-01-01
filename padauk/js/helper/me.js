// Me: kind words, my record, my dates, words to say, good to know, my private page.
import { html, useState, useEffect } from '../lib/h.js';
import { useApp, Icon, Art, My, Btn, LinkBtn, Sheet, Seg, Row, Tile, Flowers, Toggle, Speak, Empty, useDraft } from '../ui.js';
import { flower, tea, acheik, doll } from '../art.js';
import { add, diff, fmt, near, weekId, daysIn, yearNo, monthNo } from '../dates.js';
import { workStats, sleepStats, teaLatest } from '../insights.js';
import { PHRASES, RIGHTS, HELP, SHARED, TEA_HER, STARS, MOM_GUIDE } from '../data/phrases.js';
import { TellFamily, newId } from './tell.js';

export const kindList = (app) => app.list('kind').flatMap(([, d]) => Object.entries(d.k || {})).filter(([, k]) => k && !k.gone).map(([id, k]) => ({ id, ...k })).sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1));

export function Me() {
  const app = useApp();
  const kinds = kindList(app);
  useEffect(() => { if (kinds[0] && !app.readonly && app.me.kindSeen !== kinds[0].id) app.act([['me/profile', { kindSeen: kinds[0].id }]]); }, [kinds[0]?.id]);
  const w = workStats(app.today, 31, app.get);
  const dates = nextDates(app);
  const open = (t, c, p) => app.push({ t, c, p, back: 'Me' });
  const teaOpen = !app.get(`tea/${weekId(app.today)}`)?.her?.done;
  return html`<header class="me-h" style=${{ backgroundImage: acheik('#ffffff', 0.16, 110) }}><${Art} svg=${flower(76)} /><div><h1>${app.name}</h1><p>${w.tot.d} flowers in the last month</p></div></header>
    <div class="body">
      ${kinds.length > 0 && html`<h3 class="sec">Kind words for you</h3><button type="button" class="kind" onClick=${() => open('Kind words', Kinds)}><p>“${app.f(kinds[0].text)}”</p><small>${kinds[0].who || 'The family'}, ${near(kinds[0].date, app.today)}</small><span>${kinds.length > 1 ? `${kinds.length - 1} more` : ''}<${Icon} n="b:caret-right" s=${16} /></span></button>`}
      <div class="rows"><${Row} ic="medal" tint="child" t="My record" d="Your work in numbers. It belongs to you." onClick=${() => open('My record', Record)} />
        <${Row} ic="tea-bag" tint="mine" t="Tea talk" my="လက်ဖက်ရည်ဝိုင်း" d=${teaOpen ? 'Ten minutes this week, both sides' : 'This week is done'} right=${teaOpen ? html`<em class="dot" />` : null} onClick=${() => open('Tea talk', TeaHer)} /></div>
      <h3 class="sec">My dates</h3><div class="rows">${dates.slice(0, 4).map((d) => html`<${Row} ic=${d.ic || 'calendar-blank'} tint="rest" t=${d.t} d=${`${fmt.mid(d.date)} ${yearNo(d.date) !== yearNo(app.today) ? yearNo(d.date) : ''}`} right=${html`<span class="in">${diff(app.today, d.date) < 2 ? ['Today', 'Tomorrow'][diff(app.today, d.date)] : `${diff(app.today, d.date)} days`}</span>`} onClick=${() => app.sheet((c) => html`<${DateSheet} id=${d.id} close=${c} />`)} chev=${false} />`)}
        <button type="button" class="row add-r" onClick=${() => app.sheet((c) => html`<${DateSheet} close=${c} />`)}><${Icon} n="b:plus" s=${18} /><span class="row-t"><b>Add a date</b></span></button></div>
      <h3 class="sec">Help for me</h3><div class="rows"><${Row} ic="chat-circle-text" tint="home" t="Words to say" my="ပြောချင်တာ ပြောမယ်" d="Ready English sentences, with sound" onClick=${() => open('Words to say', Words)} />
        <${Row} ic="lifebuoy" tint="ask" t="Good to know and helplines" d="Rest days, salary, who to call" onClick=${() => open('Good to know', Know)} />
        <${Row} ic="lock-simple" tint="rest" t="My private page" d="Savings and notes. The family cannot see it." onClick=${() => open('My private page', Private)} /></div>
      <div class="rows"><${Row} ic="eye" tint="home" t="What the family can see" onClick=${() => open('What the family can see', Seen)} /><${Row} ic="gear-six" tint="clean" t="Language and text size" onClick=${() => open('Language and text size', Settings)} /></div>
      ${app.switchRole && html`<button type="button" class="tx ctr" onClick=${app.switchRole}>This is not my phone</button>`}
    </div>`;
}

export function nextDates(app) {
  return Object.entries(app.me.dates || {}).filter(([, d]) => d && !d.gone && d.date).map(([id, d]) => {
    let date = d.date;
    if (d.every === 'month') {
      const want = Number(d.date.slice(8)); let y = yearNo(app.today); let m = monthNo(app.today);
      const mk = () => `${y}-${String(m).padStart(2, '0')}-${String(Math.min(want, daysIn(y, m))).padStart(2, '0')}`;
      date = mk(); if (date < app.today) { m++; if (m > 12) { m = 1; y++; } date = mk(); }
    }
    return { id, ...d, date };
  }).filter((d) => d.date >= app.today).sort((a, b) => (a.date < b.date ? -1 : 1));
}

const KINDS = [['heartbeat', 'Medical check'], ['money', 'Salary day'], ['identification-card', 'Work permit'], ['airplane-tilt', 'Home leave'], ['cake', 'Birthday'], ['calendar-star', 'Other']];
function DateSheet({ id, close }) {
  const app = useApp();
  const old = id ? app.me.dates?.[id] : null;
  const [t, setT] = useState(old?.t || '');
  const [ic, setIc] = useState(old?.ic || 'calendar-star');
  const [date, setDate] = useState(old?.date || add(app.today, 7));
  const [every, setEvery] = useState(old?.every || '');
  const save = (shut) => { if (app.act([['me/profile', { dates: { [id || newId()]: { t: t.trim() || KINDS.find((k) => k[0] === ic)[1], ic, date, every: every || null, gone: false } } }]], { msg: 'Saved.' })) shut(); };
  return html`<${Sheet} title=${old ? old.t : 'Add a date'} my="ရက်စွဲ" onClose=${close} foot=${(shut) => html`${old && html`<${Btn} k="soft" onClick=${() => { if (app.act([['me/profile', { dates: { [id]: { gone: true } } }]], { msg: 'Removed.', undo: true })) shut(); }}>Remove<//>`}<${Btn} k="main grow" onClick=${() => save(shut)}>Save<//>`}>
    <div class="chips">${KINDS.map(([k, n]) => html`<button type="button" class=${ic === k ? 'on' : ''} aria-pressed=${ic === k} onClick=${() => { setIc(k); if (!t || KINDS.some((x) => x[1] === t)) setT(k === 'calendar-star' ? '' : n); if (k === 'money') setEvery('month'); }}><${Icon} n=${k} s=${18} />${n}</button>`)}</div>
    <label class="fld" for="dt-t"><span>Name</span><input id="dt-t" value=${t} onInput=${(e) => setT(e.target.value)} /></label>
    <label class="fld" for="dt-d"><span>Date</span><input id="dt-d" type="date" value=${date} onChange=${(e) => e.target.value && setDate(e.target.value)} /></label>
    <div class="tell-t"><span>Every month</span><${Toggle} on=${every === 'month'} label="Every month" onChange=${(v) => setEvery(v ? 'month' : '')} /></div><//>`;
}

function Kinds() {
  const app = useApp();
  return html`<div class="body"><div class="kinds">${kindList(app).map((k) => html`<article><${Art} svg=${flower(30)} /><p>${app.f(k.text)}</p>${k.tip && html`<p class="tip">${app.f(k.tip)}</p>`}<small>${k.who || 'The family'}, ${fmt.mid(k.date)}</small></article>`)}</div></div>`;
}

const Bar = ({ v, t, d }) => html`<div class="hab"><div><b>${t}</b><span>${v === null ? 'Not yet' : `${v}%`}</span></div><i><u style=${{ width: `${v || 0}%` }} /></i>${d && html`<small>${d}</small>`}</div>`;
export function Habits({ n = 28 }) {
  const app = useApp();
  const w = workStats(app.today, n, app.get); const s = sleepStats(app.today, n, app.get);
  const her = app.side === 'her';
  return html`<div class="habs"><${Bar} v=${w.rate} t=${her ? 'I finish the plan' : 'The plan is finished'} d=${`${w.tot.d} of ${w.tot.n} jobs`} />
    <${Bar} v=${w.told} t=${her ? 'I say why when plans change' : 'Says why when plans change'} d=${w.changed ? `${w.toldN} of ${w.changed} changes had a reason` : 'No changes yet'} />
    <${Bar} v=${w.closed} t=${her ? 'I close my day with a message' : 'Closes the day with a message'} />
    <${Bar} v=${s.steady} t=${her ? 'I sleep at a steady time' : 'Sleeps at a steady time'} d="Within 30 minutes of the usual bedtime" /></div>`;
}

function Record() {
  const app = useApp();
  const w = workStats(app.today, 31, app.get);
  const t = teaLatest(app.get, app.list);
  const best = t ? [...t.areas].sort((a, b) => b.v - a.v)[0] : null;
  const up = t ? t.areas.find((a) => a.was && a.v > a.was) : null;
  const text = `${app.name}, last 31 days: ${w.tot.d} jobs done on ${w.days} working days. ${w.rate}% of the plan finished.${best ? ` Strongest: ${best.t}.` : ''}`;
  return html`<div class="body"><div class="rec"><div><b>${w.tot.d}</b><span>jobs done</span></div><div><b>${w.days}</b><span>working days</span></div><div><b>${kindList(app).length}</b><span>kind words</span></div></div>
    ${best && html`<div class="soft-note"><${Icon} n="medal" s=${28} /><p><b>${best.t} is your strength.</b> The family gave it ${best.v} of 5 flowers.${up ? ` ${up.t} went up since last time.` : ''}</p></div>`}
    <h3 class="sec">My steady habits</h3><${Habits} /><p class="hint">The family sees the same numbers. There is no other score.</p>
    <${Btn} k="soft wide" ic="copy" onClick=${async () => { const { copyText } = await import('../ui.js'); app.say((await copyText(text)) ? 'Copied. You can keep it or send it.' : text); }}>Copy my record<//></div>`;
}

export function TeaHer() {
  const app = useApp();
  const id = weekId(app.today);
  const d = app.get(`tea/${id}`) || {};
  const r = d.her?.r || {};
  const [wish, setWish, sent] = useDraft(app, `wish:${id}`, d.her?.wish || '');
  const prev = teaLatest(app.get, app.list);
  const put = (part, msg) => app.act([[`tea/${id}`, { date: app.today, her: part }]], { msg });
  return html`<div class="body"><div class="tea-h"><${Art} svg=${tea(190)} /><p>Once a week, ten minutes with two cups of tea. Both sides say what goes well and what would help.</p></div>
    <h3 class="sec">How is it for you?</h3><div class="rate">${TEA_HER.map((a) => html`<div><span><${Icon} n=${a.ic} s=${24} /><b>${a.t}</b></span><${Flowers} v=${r[a.id] || 0} label=${a.t} onChange=${(v) => put({ r: { [a.id]: v } })} /></div>`)}</div>
    <label class="fld" for="tea-wish"><span>One thing I would like</span><textarea id="tea-wish" rows="3" value=${wish} placeholder="For example: I want to learn one new dish" onInput=${(e) => setWish(e.target.value)} /></label>
    <${Btn} k="main wide" onClick=${() => { if (put({ wish: wish.trim(), done: true }, 'Shared with the family.')) sent(); }}>${d.her?.done ? 'Save again' : 'Share with the family'}<//>
    ${prev && html`<h3 class="sec">What the family said, ${near(prev.last.date, app.today)}</h3><${TeaCard} t=${prev} />`}</div>`;
}
export function TeaCard({ t }) {
  const app = useApp();
  return html`<div class="tea-c">${t.areas.filter((a) => a.v).map((a) => html`<div><span><b>${a.t}</b><small>${STARS[a.v]}${a.was && a.v > a.was ? ', better than last time' : ''}</small></span><${Flowers} v=${a.v} label=${a.t} s=${20} /></div>`)}
    ${t.last.fam.good && html`<p><b>Went well.</b> ${app.f(t.last.fam.good)}</p>`}${t.last.fam.try && html`<p><b>Try next.</b> ${app.f(t.last.fam.try)}</p>`}${t.last.her?.wish && html`<p><b>${app.side === 'her' ? 'My wish.' : `${app.name} would like.`}</b> ${t.last.her.wish}</p>`}</div>`;
}

export function Words() {
  const app = useApp();
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  return html`<div class="body"><label class="search" for="w-q"><${Icon} n="b:magnifying-glass" s=${18} /><input id="w-q" type="search" value=${q} placeholder="Search, in English or မြန်မာ" aria-label="Search sentences" onInput=${(e) => setQ(e.target.value)} /></label>
    ${PHRASES.map((g) => { const items = g.items.filter(([en, my]) => !s || app.f(en).toLowerCase().includes(s) || my.includes(q.trim())); return items.length ? html`<h3 class="sec">${app.f(g.g)} <${My}>${g.my}<//></h3><ul class="phr">${items.map(([en, my]) => html`<li><div><b>${app.f(en)}</b><${My}>${my}<//></div><${Speak} text=${app.f(en)} /><button type="button" class="ib" aria-label="Send to the family" title="Send to the family" onClick=${() => app.sheet((c) => html`<${TellFamily} close=${c} start=${app.f(en)} />`)}><${Icon} n="paper-plane-tilt" s=${22} /></button></li>`)}</ul>` : null; })}
    ${s && !PHRASES.some((g) => g.items.some(([en, my]) => app.f(en).toLowerCase().includes(s) || my.includes(q.trim()))) && html`<${Empty} art=${doll(84)} t="No sentence with these words" d="Try one short word, like “rest” or “doctor”." />`}</div>`;
}

export function Know() {
  return html`<div class="body"><div class="help">${HELP.map((x) => html`<a class=${x.big ? 'sos' : ''} href=${'tel:' + x.n.replace(/\s/g, '')}><${Icon} n=${x.ic} s=${x.big ? 34 : 26} /><span><b>${x.n}</b>${x.t}${x.d && html`<small>${x.d}</small>`}</span></a>`)}</div>
    <h3 class="sec">Good to know</h3><div class="know">${RIGHTS.map((x) => html`<div><${Tile} n=${x.ic} tint="home" s=${38} /><span><b>${x.t}</b><p>${x.d}</p></span></div>`)}</div>
    <${LinkBtn} k="soft wide" ic="book-open" href=${MOM_GUIDE}>MOM guide in English and Burmese<//><p class="hint">From Singapore’s Ministry of Manpower. Rules can change, so check mom.gov.sg for the newest.</p></div>`;
}

export function Seen() {
  const app = useApp();
  const her = app.side === 'her';
  return html`<div class="body"><p class="lead">${her ? 'No secrets here. This is everything the family can see in this app, and you see it too.' : `${app.name} sees this same list in her app. Nothing else is collected.`}</p>
    <h3 class="sec">${her ? 'The family can see' : 'You can see'}</h3><ul class="seen">${SHARED.yes.map(([a, b, c]) => html`<li><${Icon} n="eye" s=${24} /><span><b>${app.f(a)}</b><small>${her ? b : c}</small></span></li>`)}</ul>
    <h3 class="sec">${her ? 'The family cannot see' : 'You cannot see'}</h3><ul class="seen no">${SHARED.no.map(([a, b, c, d]) => html`<li><${Icon} n="lock-simple" s=${24} /><span><b>${app.f(her || !d ? a : d)}</b><small>${her ? b : c}</small></span></li>`)}</ul>
    ${her && html`<p class="hint">If something here does not feel right, talk about it at the next tea talk.</p>`}</div>`;
}

function Private() {
  const app = useApp();
  const [d, setD] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => { let on = true; app.priv.get().then((v) => on && setD(v || {}), () => on && setBad(true)); return () => { on = false; }; }, []);
  const [amt, setAmt] = useState('');
  if (app.readonly) return html`<div class="body"><div class="soft-note"><${Icon} n="lock-simple" s=${26} /><p>This page belongs to ${app.name}. It does not open here.</p></div></div>`;
  if (!d) return html`<div class="body"><p class="hint">${bad ? 'This page cannot open right now. Please check the internet and try again.' : 'Opening…'}</p></div>`;
  const save = (part) => { const v = { ...d, ...part }; setD(v); app.priv.set(v, () => app.say('Not saved. Please check the internet and try again.')); };
  const goal = Number(d.goal) || 0; const got = (d.saved || []).reduce((a, x) => a + x.n, 0);
  const pct = goal ? Math.min(100, Math.round((got / goal) * 100)) : 0;
  return html`<div class="body"><div class="soft-note"><${Icon} n="lock-simple" s=${26} /><p>${app.demo ? 'In the sample, nothing is saved.' : app.priv.where} The family app has no button to open this page.</p></div>
    <h3 class="sec">I am saving for</h3><label class="fld" for="pv-what"><input id="pv-what" aria-label="Saving for" value=${d.what || ''} placeholder="For example: a sewing machine for Mother" onChange=${(e) => save({ what: e.target.value })} /></label>
    <label class="fld" for="pv-goal"><span>How much, in S$</span><input id="pv-goal" inputmode="numeric" value=${d.goal || ''} onChange=${(e) => save({ goal: e.target.value.replace(/\D/g, '') })} /></label>
    ${goal > 0 && html`<div class="save-b"><div><b>S$${got}</b><span>of S$${goal}</span></div><i><u style=${{ width: pct + '%' }} /></i></div><form class="composer" onSubmit=${(e) => { e.preventDefault(); const n = Number(amt); if (n) { save({ saved: [...(d.saved || []), { n, date: app.today }] }); setAmt(''); if (got + n >= goal) app.bloom(true); } }}><input id="pv-add" inputmode="numeric" value=${amt} placeholder="Add an amount" aria-label="Add an amount" onInput=${(e) => setAmt(e.target.value)} /><button type="submit" class="send" disabled=${!Number(amt)} aria-label="Add"><${Icon} n="b:plus" s=${22} /></button></form>`}
    <h3 class="sec">My notes</h3><label class="fld" for="pv-note"><textarea id="pv-note" rows="7" aria-label="My notes" value=${d.note || ''} placeholder="Write anything, in any language" onChange=${(e) => save({ note: e.target.value })} /></label></div>`;
}

const FAITH = [['all', 'All'], ['bud', 'Buddhist'], ['chr', 'Christian'], ['none', 'National']];
function Settings() {
  const app = useApp();
  const put = (p) => app.act([['me/profile', p]]);
  return html`<div class="body"><h3 class="sec">Language</h3><${Seg} label="Language" value=${app.lang} items=${[['both', 'English + မြန်မာ'], ['en', 'English only']]} onChange=${(v) => put({ lang: v })} />
    <h3 class="sec">Text size</h3><${Seg} label="Text size" value=${app.me.size || 1} items=${[[1, 'Normal'], [1.12, 'Large'], [1.24, 'Very large']]} onChange=${(v) => put({ size: v })} />
    <h3 class="sec">Myanmar days in my calendar</h3><${Seg} label="Myanmar days" value=${app.me.faith || 'all'} items=${FAITH} onChange=${(v) => put({ faith: v })} /><p class="hint">Choose the days that matter to you. National shows only days like Independence Day and Thingyan.</p></div>`;
}
