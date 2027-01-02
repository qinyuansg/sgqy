// Insights: the same numbers she sees in "My record", plus what the family can do.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Seg, Btn, copyText } from '../ui.js';
import { workStats, sleepStats, teaLatest, suggestions, weekLoad } from '../insights.js';
import { DAY3, clockS, dow, fmt, hhmm, hm } from '../dates.js';
import { Habits, TeaCard } from '../helper/me.js';
import { TeaFam } from './home.js';
import { Thanks } from './today.js';

const SOON = [['chart-bar', 'Jobs each day', 'done, moved, not done'], ['hourglass-medium', 'Why plans changed', 'rain, no time, something missing'], ['flower', 'Self-management', 'finishing the plan, saying why, closing the day'], ['tea-bag', 'Quality', 'five areas, from your weekly tea talk'], ['moon', 'Sleep', 'hours each night, steady bedtime']];

export function Insights() {
  const app = useApp();
  const [n, setN] = useState(14);
  const [table, setTable] = useState(false);
  const w = workStats(app.today, n, app.get);
  const s = sleepStats(app.today, Math.min(n, 14), app.get);
  const t = teaLatest(app.get, app.list);
  const tips = suggestions(app.today, app.get, app.list, app.childName);
  const wl = weekLoad(app.today, app.get);
  const [at, setAt] = useState(null);
  const rows = w.rows;
  const top = Math.max(...rows.map((r) => r.n), 1);
  const cur = rows.find((r) => r.date === at) || [...rows].reverse().find((r) => r.has && !r.rest && r.date < app.today) || rows.at(-1);
  const maxWhy = Math.max(...w.why.map((x) => x.n), 1);
  const maxL = Math.max(...wl.map((d) => d.min), 1);
  const go = (to) => () => { if (to === 'plan') app.setTab('plan'); else if (to === 'tea') app.push({ t: 'Tea talk', c: TeaFam }); else app.sheet((c) => html`<${Thanks} close=${c} />`); };
  const text = [`${app.name}, last ${n} days.`, `Plan: ${w.rate}% (${w.tot.d} of ${w.tot.n} jobs), ${w.tot.m} moved, ${w.tot.x} not done.`, w.why.length ? `Main reasons: ${w.why.slice(0, 3).map((x) => `${app.f(x.fam)} ${x.n}`).join(', ')}.` : '', s.avg ? `Sleep: ${hm(s.avg)} on average.` : '', t ? `Tea talk: ${t.areas.filter((a) => a.v).map((a) => `${a.t.toLowerCase()} ${a.v}/5`).join(', ')}.` : ''].filter(Boolean).join(' ');
  if (!w.days) {
    return html`<header class="plain-h"><h1>Insights</h1></header><div class="body"><p class="find"><b>Your first numbers come tomorrow.</b> They need one full day of ticks.</p><ul class="seen">${SOON.map(([ic, t, d]) => html`<li><${Icon} n=${ic} s=${26} /><span><b>${t}</b><small>${d}</small></span></li>`)}</ul>
      <section class="cardx"><h3>Planned work by weekday</h3><ul class="hb wkl">${wl.map((d) => html`<li><span>${d.t}</span><i><u class="alt" style=${{ width: `${(d.min / maxL) * 100}%` }} /></i><b>${d.rest ? 'Rest' : hm(d.min)}</b></li>`)}</ul></section></div>`;
  }
  return html`<header class="plain-h"><h1>Insights</h1><${Seg} label="Period" value=${n} items=${[[14, '2 weeks'], [28, '4 weeks']]} onChange=${setN} /></header>
    <div class="body"><p class="find"><b>${w.rate}% of the plan gets done.</b> ${w.why[0] ? `When something moves, the usual reason is ${app.f(w.why[0].fam).replace(/^(Not|Rain|Something|The|Another)/, (x) => x.toLowerCase())}.` : 'Nothing needed to move.'}</p>
      <section class="cardx"><div class="cx-h"><h3>Jobs each day</h3><button type="button" class="tx" aria-pressed=${table} onClick=${() => setTable(!table)}>${table ? 'Chart' : 'Table'}</button></div>
        ${table ? html`<div class="tbl"><table><thead><tr><th>Day</th><th>Done</th><th>Moved</th><th>Not done</th>${w.tot.o > 0 && html`<th>No tick</th>`}</tr></thead><tbody>${[...rows].reverse().filter((r) => r.has).map((r) => html`<tr><td>${fmt.mid(r.date)}</td>${r.rest ? html`<td colspan=${w.tot.o > 0 ? 4 : 3}>Rest day</td>` : html`<td>${r.d}</td><td>${r.m}</td><td>${r.x}</td>${w.tot.o > 0 && html`<td>${r.n - r.d - r.m - r.x}</td>`}`}</tr>`)}</tbody></table></div>`
        : html`<p class="read" aria-live="polite"><b>${fmt.mid(cur.date)}</b> ${cur.rest ? 'Rest day' : cur.has && cur.n ? `${cur.d} done${cur.m ? `, ${cur.m} moved` : ''}${cur.x ? `, ${cur.x} not done` : ''}${cur.date === app.today ? ' so far' : ''}` : 'No record'}</p>
        <div class=${'cols n' + n}>${rows.map((r) => html`<button type="button" class=${cur.date === r.date ? 'on' : ''} aria-label=${`${fmt.mid(r.date)}: ${r.rest ? 'rest day' : `${r.d} done, ${r.m} moved, ${r.x} not done`}`} onClick=${() => setAt(r.date)} onPointerEnter=${(e) => e.pointerType === 'mouse' && setAt(r.date)} onFocus=${() => setAt(r.date)}>
          <span class="col">${r.rest ? html`<i class="rs" />` : html`${r.n - r.d - r.m - r.x > 0 && html`<i class="c-o" style=${{ height: ((r.n - r.d - r.m - r.x) / top) * 100 + '%' }} />`}${r.x > 0 && html`<i class="c-x" style=${{ height: (r.x / top) * 100 + '%' }} />`}${r.m > 0 && html`<i class="c-m" style=${{ height: (r.m / top) * 100 + '%' }} />`}${r.d > 0 && html`<i class="c-d" style=${{ height: (r.d / top) * 100 + '%' }} />`}`}</span><small>${n === 14 || dow(r.date) === 1 ? DAY3[dow(r.date)][0] : ''}</small></button>`)}</div>
        <div class="lg"><span><i class="c-d" />Done</span><span><i class="c-m" />Moved to another day</span><span><i class="c-x" />Not done</span>${rows.some((r) => !r.rest && r.n - r.d - r.m - r.x > 0) && html`<span><i class="c-o" />No tick yet</span>`}</div>`}${w.tot.o > 0 && html`<p class="hint">${w.tot.o} ${w.tot.o === 1 ? 'job has' : 'jobs have'} no tick. Often it was done and there was no time to tap.</p>`}</section>
      <section class="cardx"><h3>Self-management</h3><${Habits} n=${n} />${w.own > 0 && html`<p class="hint">She added ${w.own} jobs herself.</p>`}</section>
      ${w.why.length > 0 && html`<section class="cardx"><h3>Why plans changed</h3><ul class="hb">${w.why.slice(0, 5).map((x) => html`<li><span><${Icon} n=${x.ic} s=${20} />${app.f(x.fam)}</span><i><u style=${{ width: `${(x.n / maxWhy) * 100}%` }} /></i><b>${x.n}</b></li>`)}</ul></section>`}
      <section class="cardx"><div class="cx-h"><h3>Quality, from the tea talk</h3><button type="button" class="tx" onClick=${() => app.push({ t: 'Tea talk', c: TeaFam })}>Open</button></div>${t ? html`<${TeaCard} t=${t} />` : html`<p class="hint">Rate five areas together once a week. It takes ten minutes and replaces daily comments.</p>`}</section>
      <section class="cardx"><h3>Sleep</h3>${s.avg ? html`<p class="read"><b>${hm(s.avg)}</b> on average. ${s.mid ? `Usually asleep at about ${clockS(hhmm(Math.round(s.mid / 5) * 5))}.` : ''}</p><${SleepCols} rows=${s.rows} /><p class="hint">Use this to plan evenings, not to judge. She knows you can see it.</p>` : html`<p class="hint">No nights noted yet.</p>`}</section>
      <section class="cardx"><h3>Planned work by weekday</h3><ul class="hb wkl">${wl.map((d) => html`<li><span>${d.t}</span><i><u class="alt" style=${{ width: `${(d.min / maxL) * 100}%` }} /></i><b>${d.rest ? 'Rest' : hm(d.min)}</b></li>`)}</ul></section>
      <h3 class="sec">What you can do</h3><div class="sugg">${tips.map((x) => html`<article><${Icon} n=${x.ic} s=${30} /><div><b>${x.t}</b><p>${x.d}</p>${x.go && html`<button type="button" class="tx" onClick=${go(x.go)}>${x.go === 'plan' ? 'Open the plan' : x.go === 'tea' ? 'Start the tea talk' : 'Say thank you'}</button>`}</div></article>`)}</div>
      <${Btn} k="soft wide" ic="copy" onClick=${async () => app.say((await copyText(text)) ? 'Summary copied.' : text)}>Copy a summary<//>
      <p class="hint ctr">${app.name} sees the same numbers under “My record”.</p></div>`;
}

function SleepCols({ rows }) {
  const top = 600;
  return html`<div class="slc" role="img" aria-label=${rows.map((r) => `${fmt.mid(r.date)} ${r.min ? hm(r.min) : 'no record'}`).join(', ')}><i class="l7"><span>7 h</span></i>${rows.map((r) => html`<div title=${`${fmt.mid(r.date)}: ${r.min ? hm(r.min) : 'no record'}`}><b>${r.min && rows.length <= 7 ? (r.min / 60).toFixed(1) : ''}</b><i class=${r.min ? (r.min >= 420 ? 'ok' : 'sh') : 'no'} style=${{ height: `${r.min ? (Math.min(r.min, top) / top) * 100 : 3}%` }} /><small>${DAY3[dow(r.date)][0]}</small></div>`)}</div><div class="lg"><span><i class="c-ok" />7 hours or more</span><span><i class="c-sh" />Under 7 hours</span></div>`;
}
