// The standing plan: what happens on which weekday. Drag a job to another day.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Btn, Sheet, Seg, Tile, Toggle, Row } from '../ui.js';
import { rota, isDaily, dayKind, RULE_WORDS, P_WORDS } from '../plan.js';
import { CATS } from '../data/tasks.js';
import { weekLoad } from '../insights.js';
import { DAYS, DAY3, clockS, fmt, isDate } from '../dates.js';
import { holiday } from '../data/year2027.js';
import { useDrag } from '../dnd.js';
import { Ask } from './today.js';
import { newId } from '../helper/tell.js';

const ORDER = [1, 2, 3, 4, 5, 6, 0];
const patchJob = (t, part) => [['plan/tasks', t.custom ? { add: { [t.id]: part } } : { ov: { [t.id]: part } }]];
const setDays = (t, w) => (t.custom ? { rule: { w, d: null, n: null, on: null } } : { w });

export function FamPlan() {
  const app = useApp();
  const all = rota(app.get);
  const on = all.filter((t) => !t.off);
  const daily = on.filter(isDaily);
  const weekly = on.filter((t) => !isDaily(t) && t.rule.w);
  const rare = on.filter((t) => !isDaily(t) && !t.rule.w && (!t.rule.on || t.rule.on.some((d) => d >= app.today)));
  const off = all.filter((t) => t.off);
  const load = weekLoad(app.today, app.get);
  const top = Math.max(...load.map((d) => d.min), 1);
  const rest = app.home.restDow ?? 0;
  const dnd = useDrag({ root: app.root, scroller: app.scroller, axis: 'zone', onDrop: (id, z) => {
    const [from, tid] = id.split('|'); const t = all.find((x) => x.id === tid); const to = Number(z.zone);
    if (!t || z.zone === undefined || to === Number(from)) return;
    if (t.rule.w.includes(to)) { app.say(`${DAYS[to]} already has this job.`); return; }
    const w = t.rule.w.map((d) => (d === Number(from) ? to : d)).sort();
    app.act(patchJob(t, setDays(t, w)), { msg: `${app.f(t.t)}: now on ${w.map((d) => DAYS[d]).join(' and ')}.`, undo: true });
  } });
  const edit = (t) => !dnd.wasDrag() && app.sheet((c) => html`<${JobEdit} id=${t.id} close=${c} />`);
  const school = on.some((t) => t.id === 'school');
  const line = (t) => html`<${Row} ic=${t.ic} tint=${t.cat} t=${app.f(t.t)} d=${`${clockS(t.at)} · ${RULE_WORDS(t.rule)}${t.note ? ' · our way noted' : ''}`} onClick=${() => edit(t)} />`;
  return html`<header class="plain-h"><h1>The plan</h1><p>Set it once. Each day’s list follows by itself.</p></header>
    <div class="body"><h3 class="sec">Weekly jobs</h3><p class="hint up">Press and hold a job, then drag it to another day. Tap it to change the time or write “our way”.</p>
      <div class="wb">${ORDER.map((d) => { const r = d === rest; const items = weekly.filter((t) => t.rule.w.includes(d)); const l = load.find((x) => x.dow === d); return html`<section key=${d} class=${`wb-d ${r ? 'rs' : ''} ${dnd.drag?.zone === String(d) ? 'aim' : ''}`} data-zone=${r ? '' : d}><div class="wb-h"><b>${DAY3[d]}</b><span>${r ? '' : `${(l.min / 60).toFixed(1).replace('.0', '')} h`}</span></div>
        <div class="wb-b">${r ? html`<small class="rs-t">Rest day</small>` : html`<i class="ld"><u style=${{ width: `${Math.round((l.min / top) * 100)}%` }} /></i>`}<div class="wb-c">${r ? '' : items.map((t) => html`<button type="button" key=${t.id} data-key=${`${d}|${t.id}`} class=${`jc t-${t.cat} ${dnd.drag?.id === `${d}|${t.id}` ? 'hole' : ''}`} ...${dnd.hold(`${d}|${t.id}`)} onClick=${() => edit(t)}><${Icon} n=${t.ic} s=${18} />${app.f(t.t)}</button>`)}</div></div></section>`; })}</div>
      <div class="btn-row"><${Btn} k="soft" ic="b:plus" onClick=${() => app.sheet((c) => html`<${JobEdit} close=${c} />`)}>New job<//><${Btn} k="soft" ic="hand-heart" onClick=${() => app.sheet((c) => html`<${Ask} close=${c} />`)}>One-time request<//></div>
      <h3 class="sec">Rest day</h3><div class="card pad"><div class="wd7" role="radiogroup" aria-label="Weekly rest day">${ORDER.map((d) => html`<button type="button" role="radio" aria-checked=${d === rest} class=${d === rest ? 'on' : ''} onClick=${() => app.act([['plan/home', { restDow: d }]], { msg: `Rest day: every ${DAYS[d]}.`, undo: true })}>${DAY3[d]}</button>`)}</div><p class="hint">One rest day each week, agreed together. At least one each month cannot be exchanged for pay.</p><${Exceptions} /></div>
      <h3 class="sec">Every day</h3><div class="rows">${daily.map(line)}</div>
      <div class="rows"><div class="row"><${Tile} n="backpack" tint="child" s=${38} /><span class="row-t"><b>${app.childName} goes to preschool</b><small>Adds the trips there and back. Outdoor play moves to the afternoon.</small></span><${Toggle} on=${school} label="Goes to preschool" onChange=${(v) => app.act([['plan/tasks', { ov: { school: { off: !v }, pickup: { off: !v }, outside: { at: v ? '15:50' : null }, play: { at: v ? '16:50' : null, min: v ? 35 : null } } }]], { msg: v ? 'School trips added, Monday to Friday.' : 'School trips removed.', undo: true })} /></div></div>
      <h3 class="sec">Once in a while</h3><div class="rows">${rare.map(line)}</div>
      ${off.length > 0 && html`<h3 class="sec">Not in the plan</h3><div class="rows">${off.map((t) => html`<div class="row"><${Tile} n=${t.ic} tint=${t.cat} s=${38} /><span class="row-t"><b>${app.f(t.t)}</b><small>${RULE_WORDS(t.rule)}</small></span><${Toggle} on=${false} label=${`Use: ${app.f(t.t)}`} onChange=${() => app.act(patchJob(t, { off: false }), { msg: 'Added to the plan.', undo: true })} /></div>`)}</div>`}
      <p class="hint">Only household work at the registered home belongs here. That is a rule from the Ministry of Manpower.</p></div>`;
}

function Exceptions() {
  const app = useApp();
  const [d, setD] = useState('');
  const off = Object.entries(app.get('plan/off') || {}).filter(([k, v]) => v && v !== 'normal' && k >= app.today).sort();
  const kind = d && isDate(d) ? dayKind(d, app.get) : '';
  const put = (v, msg) => { if (app.act([['plan/off', { [d]: v }]], { msg, undo: true })) setD(''); };
  return html`<label class="fld" for="off-d"><span>Change one date</span><input id="off-d" type="date" value=${d} min=${app.today} onChange=${(e) => setD(e.target.value)} /></label>
    ${d && isDate(d) && html`<p class="hint">${fmt.long(d)}${holiday(d) ? `, ${holiday(d).name}` : ''}: now a ${kind === 'rest' ? 'rest day' : kind === 'leave' ? 'leave day' : 'working day'}.</p><div class="btn-row">${kind === 'rest' ? html`<${Btn} k="soft" onClick=${() => put('work', 'Noted. Give another rest day this month, or extra pay.')}>She agreed to work<//>` : kind ? html`<${Btn} k="soft" onClick=${() => put('normal', 'Back to a normal day.')}>Normal day<//>` : html`<${Btn} k="soft" onClick=${() => put('rest', `${fmt.day(d)} is a rest day.`)}>Rest day<//><${Btn} k="soft" onClick=${() => put('leave', 'Leave noted.')}>Home leave<//>`}</div>`}
    ${off.length > 0 && html`<ul class="mini-l">${off.slice(0, 8).map(([k, v]) => html`<li><${Icon} n=${v === 'work' ? 'hand-coins' : 'tea-bag'} s=${20} /><span>${fmt.mid(k)}<small>${v === 'work' ? 'Works, by agreement' : v === 'leave' ? 'Home leave' : 'Rest day'}</small></span><button type="button" class="tx" onClick=${() => app.act([['plan/off', { [k]: null }]], { undo: true, msg: 'Removed.' })}>Remove</button></li>`)}</ul>`}`;
}

export function JobEdit({ id, close }) {
  const app = useApp();
  const old = id ? rota(app.get).find((t) => t.id === id) : null;
  const [v, setV] = useState(() => (old ? { t: app.f(old.t), at: old.at, min: old.min, p: old.p, note: old.note || '', w: old.rule.d ? [0, 1, 2, 3, 4, 5, 6] : old.rule.w || null, cat: old.cat } : { t: '', at: '10:00', min: 30, p: 2, note: '', w: [1], cat: 'clean' }));
  const put = (p) => setV({ ...v, ...p });
  const own = !old || old.custom;
  const save = (shut) => {
    const base = { at: v.at, min: Number(v.min) || 30, p: v.p, note: v.note.trim() };
    let p;
    if (own) p = [['plan/tasks', { add: { [id || newId()]: { ...base, t: v.t.trim(), cat: v.cat, ic: old?.ic || { cook: 'cooking-pot', clean: 'broom', wash: 't-shirt', child: 'baby', home: 'house-line', shop: 'basket' }[v.cat] || 'sparkle', rule: v.w.length >= 7 ? { d: 1, w: null } : { w: v.w, d: null } } } }]];
    else p = patchJob(old, { ...base, ...(v.w && !(old.rule.d && v.w.length === 7) ? { w: v.w } : {}) });
    if (app.act(p, { msg: 'Saved. It starts with the next list.' })) shut();
  };
  const gone = (shut) => { if (app.act(own ? [['plan/tasks', { add: { [id]: { gone: true } } }]] : patchJob(old, { off: true }), { msg: 'Taken off the plan.', undo: true })) shut(); };
  return html`<${Sheet} title=${old ? app.f(old.t) : 'New job'} onClose=${close} k="tall" foot=${(shut) => html`${old && html`<${Btn} k="soft" onClick=${() => gone(shut)}>Take off<//>`}<${Btn} k="main grow" disabled=${own && !v.t.trim()} onClick=${() => save(shut)}>Save<//>`}>
    ${own && html`<label class="fld" for="je-t"><span>Job</span><input id="je-t" value=${v.t} placeholder="Water the orchids" onInput=${(e) => put({ t: e.target.value })} /></label><div class="chips">${['cook', 'clean', 'wash', 'child', 'home', 'shop'].map((c) => html`<button type="button" class=${v.cat === c ? 'on' : ''} aria-pressed=${v.cat === c} onClick=${() => put({ cat: c })}>${CATS[c]}</button>`)}</div>`}
    ${v.w ? html`<h3>Days</h3><div class="wd7">${ORDER.map((d) => html`<button type="button" aria-pressed=${v.w.includes(d)} disabled=${d === (app.home.restDow ?? 0)} class=${v.w.includes(d) ? 'on' : ''} onClick=${() => put({ w: v.w.includes(d) ? v.w.filter((x) => x !== d) : [...v.w, d].sort() })}>${DAY3[d]}</button>`)}</div>` : html`<p class="hint">${RULE_WORDS(old.rule)}</p>`}
    <div class="fit"><label for="je-at">Time</label><input id="je-at" type="time" value=${v.at} onChange=${(e) => e.target.value && put({ at: e.target.value })} /></div>
    <div class="fit"><label for="je-min">About how long, in minutes</label><input id="je-min" type="number" min="5" max="180" step="5" value=${v.min} onChange=${(e) => put({ min: e.target.value })} /></div>
    <${Seg} label="How important" value=${v.p} items=${[1, 2, 3].map((p) => [p, P_WORDS[p]])} onChange=${(p) => put({ p })} />
    <label class="fld" for="je-n"><span>Our home’s way</span><textarea id="je-n" rows="3" value=${v.note} placeholder="Short and kind. “The blue cloth is for glass.”" onInput=${(e) => put({ note: e.target.value })} /></label><p class="hint">She sees this at the top of the job. Showing once is better than writing three times.</p>
  <//>`;
}
