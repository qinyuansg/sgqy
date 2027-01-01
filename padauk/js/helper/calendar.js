// The year 2027 in Singapore: week board, month, year. Every day opens its own list.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Art, My, Btn, Seg } from '../ui.js';
import { flower } from '../art.js';
import { add, fmt, dow, dayNo, monthNo, MONTHS, MON3, DAY3, daysIn, monday, range, diff, hm, inDays, DAYS_MY } from '../dates.js';
import { YEAR, HOLIDAYS, MM_DAYS, holiday, schoolHol, myanmar } from '../data/year2027.js';
import { buildDay, isRest, setMoved } from '../plan.js';
import { dayRow } from '../insights.js';
import { useDrag } from '../dnd.js';
import { DayList, AddJob } from './daylist.js';
import { Diary } from './child.js';
import { tintOf, JobSheet } from './job.js';
import { nextDates } from './me.js';

const W = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const clampYear = (d) => (d < `${YEAR}-01-01` ? `${YEAR}-01-01` : d > `${YEAR}-12-31` ? `${YEAR}-12-31` : d);

export const mmDay = (app, d) => { const m = MM_DAYS[d]; const f = app.me.faith || 'all'; return m && (m.kind === 'all' || f === 'all' || m.kind === f) ? m : null; };
const myDates = (app) => { const o = {}; for (const d of nextDates(app)) o[d.date] = d; return o; };

export function Calendar() {
  const app = useApp();
  const st = app.keep.current; // remembers the place when she comes back to this tab
  const now = clampYear(app.today);
  const [v, setV] = useState(st.calV || 'month');
  const [ym, setYm] = useState(st.calM || now.slice(0, 7));
  const [pick, setPick] = useState(st.calD || now);
  const [wk, setWk] = useState(st.calW || 0);
  Object.assign(st, { calV: v, calM: ym, calD: pick, calW: wk });
  const m = Number(ym.slice(5));
  const week = add(monday(now), wk * 7);
  const show = (s) => { setYm(s); setPick(s === now.slice(0, 7) ? now : `${s}-01`); };
  const go = (n) => (v === 'week' ? setWk(wk + n) : show(`${YEAR}-${String(m + n).padStart(2, '0')}`));
  const here = v === 'week' ? wk === 0 : ym === now.slice(0, 7);
  const stop = (n) => (v === 'week' ? add(week, n * 7) > `${YEAR}-12-31` || add(week, n * 7 + 6) < `${YEAR}-01-01` : m + n < 1 || m + n > 12);
  const end = add(week, 6);
  return html`<header class="cal-h"><div><h1>${v === 'year' ? YEAR : v === 'week' ? `${dayNo(week)}${monthNo(week) === monthNo(end) ? '' : ` ${MON3[monthNo(week) - 1]}`} to ${fmt.short(end)}` : MONTHS[m - 1]}</h1>${v !== 'week' && html`<p>${v === 'year' ? 'Singapore' : YEAR}</p>`}
      ${v !== 'year' && html`<nav aria-label="Move in the calendar">${!here && html`<button type="button" class="tx" onClick=${() => (v === 'week' ? setWk(0) : show(now.slice(0, 7)))}>Today</button>`}<button type="button" class="ib" aria-label=${v === 'week' ? 'Week before' : 'Month before'} disabled=${stop(-1)} onClick=${() => go(-1)}><${Icon} n="b:caret-left" s=${20} /></button><button type="button" class="ib" aria-label=${v === 'week' ? 'Week after' : 'Month after'} disabled=${stop(1)} onClick=${() => go(1)}><${Icon} n="b:caret-right" s=${20} /></button></nav>`}</div>
      <${Seg} label="View" value=${v} items=${[['week', 'Week'], ['month', 'Month'], ['year', 'Year']]} onChange=${setV} /></header>
    <div class="body">${v === 'month' ? html`<${Month} ym=${ym} pick=${pick} setPick=${setPick} />` : v === 'year' ? html`<${Year} onMonth=${(s) => { show(s); setV('month'); }} />` : html`<${Week} start=${week} />`}</div>`;
}

function cells(ym) {
  const y = Number(ym.slice(0, 4)); const m = Number(ym.slice(5));
  const first = `${ym}-01`; const lead = (dow(first) + 6) % 7;
  return [...Array(lead).fill(null), ...range(first, `${ym}-${String(daysIn(y, m)).padStart(2, '0')}`)];
}

function Month({ ym, pick, setPick }) {
  const app = useApp();
  const mine = myDates(app);
  return html`<div class="mon"><div class="wd-h" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => html`<span class=${i > 4 ? 'we' : ''}>${d}</span>`)}</div>
      <div class="mon-g">${cells(ym).map((d) => {
        if (!d) return html`<span />`;
        const h = holiday(d); const r = dayRow(d, app.get); const mmd = mmDay(app, d); const full = myanmar(d)?.phase === 'full';
        const sc = schoolHol(d); const rest = isRest(d, app.get); const share = r.n ? r.d / r.n : 0;
        return html`<button type="button" key=${d} class=${`dc ${h ? 'ph' : ''} ${d === app.today ? 'tdy' : ''} ${d === pick ? 'sel' : ''} ${rest ? 'rest-d' : ''} ${sc ? 'sch' : ''} ${dow(d) % 6 === 0 ? 'we' : ''}`} aria-pressed=${d === pick} aria-label=${`${fmt.long(d)}${h ? ', public holiday, ' + h.name : ''}${rest ? ', rest day' : ''}${r.has && r.n ? `, ${r.d} of ${r.n} done` : ''}`} onClick=${() => setPick(d)}>
          <b>${dayNo(d)}</b><span class="fl">${r.has && !rest && share > 0 && d <= app.today ? html`<${Art} svg=${flower(share > 0.97 ? 19 : share > 0.6 ? 16 : 12)} />` : ''}</span><span class="mk">${full && html`<i class="moon" />`}${mmd && !full && html`<i class="mmk" />`}${mine[d] && html`<i class="mine" />`}</span></button>`;
      })}</div>
      <div class="lg"><span><i class="k-ph" />Public holiday</span><span><i class="k-re" />Rest day</span><span><i class="k-sc" />School holiday</span><span><i class="moon" />Full moon</span><span><i class="mine" />My date</span></div></div>
    <${DayCard} date=${pick} mine=${mine[pick]} />`;
}

function DayCard({ date, mine }) {
  const app = useApp();
  const day = buildDay(date, app.get);
  const h = holiday(date); const mm = mmDay(app, date); const m = myanmar(date); const s = schoolHol(date);
  const extra = day.items.filter((i) => !i.daily && i.s !== 'moved');
  const kid = app.child.dob && app.child.dob.slice(5) === date.slice(5);
  return html`<section class="day-c"><div class="day-ch"><div><h2>${fmt.long(date)}</h2>${m && html`<p>${m.lineEn}${app.lang !== 'en' ? html` <span lang="my" class="my in">${DAYS_MY[dow(date)]}နေ့၊ ${m.line}</span>` : ''}</p>`}</div>${date !== app.today && html`<span class="in">${inDays(diff(app.today, date))}</span>`}</div>
    ${h && html`<div class="ev ph"><${Icon} n="calendar-star" s=${26} /><span><b>${h.name}${h.day ? `, ${h.day.toLowerCase()}` : ''}</b><small>Public holiday in Singapore</small><p>${h.prep}</p></span></div>`}
    ${mm && html`<div class="ev mmd"><${Icon} n="flower" s=${26} /><span><b>${mm.name}</b><${My}>${mm.my}<//>${mm.note && html`<p>${mm.note}</p>`}</span></div>`}
    ${kid && html`<div class="ev"><${Icon} n="cake" s=${26} /><span><b>${app.childName}’s birthday</b><p>Ask the family about cake, guests and timing one week before.</p></span></div>`}
    ${mine && html`<div class="ev me-d"><${Icon} n=${mine.ic || 'calendar-blank'} s=${26} /><span><b>${mine.t}</b><small>My date</small></span></div>`}
    ${s && html`<p class="hint">${s.name}</p>`}
    ${day.rest ? html`<p class="day-r">${day.kind === 'leave' ? 'Leave. No jobs.' : 'Rest day. No jobs.'}</p>` : day.before ? html`<p class="day-r">Before you started with this app.</p>` : html`<p class="day-r"><b>${day.items.length - day.moved.length} jobs</b>${date <= app.today && day.count.d ? `, ${day.count.d} done` : ''}${day.kind === 'work' ? ', agreed to work on this rest day' : ''}</p>${extra.length > 0 && html`<ul class="mini-l">${extra.slice(0, 5).map((i) => html`<li><${Icon} n=${i.ic} s=${20} />${app.f(i.t)}</li>`)}<li class="more">and the every-day jobs</li></ul>`}`}
    <${Btn} k="main wide" onClick=${() => app.push({ t: fmt.mid(date), c: DayPage, p: { date }, back: 'Calendar' })}>${date === app.today ? 'Open today' : date < app.today ? 'Look back or add a note' : 'Open this day'}<//></section>`;
}

export function DayPage({ date }) {
  const app = useApp();
  const h = holiday(date);
  const day = buildDay(date, app.get);
  return html`<div class="body dayp"><div class="dayp-h"><h2>${fmt.long(date)}</h2><p>${h ? `${h.name}, public holiday` : schoolHol(date)?.name || (dow(date) % 6 === 0 ? 'Weekend' : 'Normal day')}</p></div>
    ${day.rest ? html`<div class="soft-note"><${Icon} n="tea-bag" s=${28} /><p>This is a rest day. No jobs are planned. You can still add something for yourself.</p></div><button type="button" class="add" onClick=${() => app.sheet((c) => html`<${AddJob} date=${date} close=${c} />`)}><${Icon} n="b:plus" s=${18} />Add my own job</button>${day.items.length > 0 && html`<${DayList} date=${date} fold=${false} />`}` : html`<${DayList} date=${date} fold=${date < app.today} />`}
    ${date <= app.today && !day.rest && html`<${Diary} date=${date} />`}</div>`;
}

function Year({ onMonth }) {
  const app = useApp();
  const list = Object.entries(HOLIDAYS);
  return html`<div class="yr">${MONTHS.map((n, i) => {
    const m = `${YEAR}-${String(i + 1).padStart(2, '0')}`;
    const ph = list.filter(([d]) => d.startsWith(m)).length;
    return html`<button type="button" key=${m} class=${'ym ' + (app.today.startsWith(m) ? 'tdy' : '')} aria-label=${`${n}, ${ph} public holidays. Open month`} onClick=${() => onMonth(m)}><b>${n}</b><div>${W.map((w) => html`<em>${w}</em>`)}${cells(m).map((d) => { if (!d) return html`<i />`; const r = dayRow(d, app.get); const full = r.n && d <= app.today ? r.d / r.n : 0; return html`<i class=${`${HOLIDAYS[d] ? 'ph' : ''} ${isRest(d, app.get) ? 'rs' : ''} ${d === app.today ? 'td' : ''} ${full > 0.9 ? 'f3' : full > 0.5 ? 'f2' : full > 0 ? 'f1' : ''}`}>${dayNo(d)}</i>`; })}</div></button>`;
  })}</div>
  <div class="lg"><span><i class="k-ph" />Public holiday</span><span><i class="k-f3" />Your day in bloom</span><span><i class="k-re" />Rest day</span></div>
  <h3 class="sec">Public holidays in Singapore, ${YEAR}</h3><ul class="ahead all">${list.map(([d, h]) => html`<li class=${d < app.today ? 'gone' : ''}><time><b>${dayNo(d)}</b><small>${MON3[monthNo(d) - 1]}</small></time><span><b>${h.name}${h.day ? `, ${h.day.toLowerCase()}` : ''}</b><small>${fmt.day(d)}${d === app.today ? ', today' : d > app.today ? `, ${inDays(diff(app.today, d))}` : ''}</small></span></li>`)}</ul>
  <p class="hint">A public holiday is not always your rest day. Ask the family what they plan.</p>`;
}

/* ---------- week board ---------- */

function Week({ start }) {
  const app = useApp();
  const days = range(start, add(start, 6));
  const built = days.map((d) => buildDay(d, app.get));
  const find = (id) => { const [d, k] = id.split('|'); return { d, i: built.find((b) => b.date === d)?.items.find((x) => x.key === k) }; };
  const dnd = useDrag({ root: app.root, scroller: app.scroller, axis: 'zone', onDrop: (id, t) => {
    const { d, i } = find(id);
    if (!i || !t.zone || t.zone === d) return;
    const to = buildDay(t.zone, app.get);
    if (to.items.some((x) => x.id === i.id && x.s !== 'moved')) { app.say(`${fmt.day(t.zone)} already has this job.`); return; }
    app.act(setMoved(d, i, t.zone, '', '', app.get), { msg: `${app.f(i.t)}: moved to ${fmt.day(t.zone)}.`, undo: true });
  } });
  const top = Math.max(...built.map((b) => b.minutes), 1);
  return html`<div class="wb">${built.map((b) => { const past = b.date < app.today; const h = holiday(b.date); const items = b.items.filter((i) => !i.daily && i.s !== 'moved'); return html`<section key=${b.date} class=${`wb-d ${b.date === app.today ? 'tdy' : ''} ${past ? 'past' : ''} ${b.rest ? 'rs' : ''} ${dnd.drag?.zone === b.date ? 'aim' : ''}`} data-zone=${b.rest || past ? '' : b.date}>
      <button type="button" class="wb-h" onClick=${() => app.push({ t: fmt.mid(b.date), c: DayPage, p: { date: b.date }, back: 'Calendar' })}><b>${DAY3[dow(b.date)]}</b><span>${dayNo(b.date)}</span></button>
      <div class="wb-b">${h && html`<small class="ph-t">${h.name}</small>`}${b.rest ? html`<small class="rs-t">Rest day</small>` : html`<i class="ld" title=${hm(b.minutes)}><u style=${{ width: `${Math.round((b.minutes / top) * 100)}%` }} /></i>`}
        <div class="wb-c">${items.map((i) => html`<button type="button" key=${i.key} data-key=${`${b.date}|${i.key}`} class=${`jc t-${tintOf(i)} ${i.s} ${dnd.drag?.id === `${b.date}|${i.key}` ? 'hole' : ''}`} ...${past || i.s === 'done' ? {} : dnd.hold(`${b.date}|${i.key}`)} onClick=${() => !dnd.wasDrag() && app.sheet((c) => html`<${JobSheet} date=${b.date} k=${i.key} close=${c} />`)}><${Icon} n=${i.s === 'done' ? 'b:check' : i.ic} s=${18} />${app.f(i.t)}</button>`)}${!items.length && !b.rest && html`<small class="only">Only every-day jobs</small>`}</div></div></section>`; })}</div>
    <p class="hint">Press and hold a job, then drag it. The line shows how full each day is. Every-day jobs are not shown here.</p>`;
}
