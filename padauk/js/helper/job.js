// One job: its row, its details, and "Not today".
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Art, Tile, My, Btn, LinkBtn, Sheet, Seg, Speak, gTranslate, useDraft } from '../ui.js';
import { flower, flowerLine } from '../art.js';
import { REASONS, CATS } from '../data/tasks.js';
import { setDone, setOpen, setSkip, setMoved, buildDay, isRest, bestDay, P_WORDS } from '../plan.js';
import { clockS, near, add, fmt, DAY3, dow, dayNo, mins } from '../dates.js';
import { TellFamily } from './tell.js';

export const tintOf = (i) => (i.by === 'me' ? 'mine' : i.cat);
const PRAISE = ['Lovely.', 'One more flower.', 'Nicely done.', 'That helps everyone.', 'Good work.', 'တော်ပါတယ်'];

export function toggleJob(app, date, i) {
  if (i.s === 'done') { app.act(setOpen(date, i, app.get)); return; }
  const day = buildDay(date, app.get);
  const last = day.count.o === 1 && i.s === 'open';
  const t = date === app.today ? app.time : i.at;
  const msg = last ? 'Every flower is open. Thank you for today.' : PRAISE[(day.count.d + date.length) % PRAISE.length];
  app.act(setDone(date, i.key, t, app.get), { msg, undo: true, bloom: last ? 'big' : true });
}

export function JobRow({ i, date, grip, hold, onOpen, onKeyMove, ghost }) {
  const app = useApp();
  const done = i.s === 'done';
  const title = app.f(i.t);
  return html`<li class=${`job s-${i.s} p${i.p} ${ghost ? 'hole' : ''}`} data-key=${i.key} ...${hold || {}}>
    <button type="button" class="ck" aria-pressed=${done} aria-label=${done ? `${title}, done. Tap to undo` : `Mark as done: ${title}`} onClick=${(e) => { e.stopPropagation(); toggleJob(app, date, i); }}>
      ${done ? html`<${Art} svg=${flower(34)} c="pop" />` : html`<${Art} svg=${flowerLine(31)} />`}</button>
    <button type="button" class="job-m" onClick=${() => onOpen(i)}>
      <${Tile} n=${i.ic} tint=${tintOf(i)} s=${40} />
      <span class="job-t"><b>${title}</b>${i.my && html`<${My}>${i.my}<//>`}
        <small>${done ? html`Done${i.doneAt ? ` ${clockS(i.doneAt)}` : ''}` : i.s === 'skip' ? html`Not today · ${app.f(REASONS.find((r) => r.id === i.why)?.t || 'Other')}` : html`${clockS(i.at)}${i.min ? ` · ${i.min} min` : ''}`}
          ${!done && i.s !== 'skip' && i.p === 1 && html`<em class="p1">First</em>`}${!done && i.s !== 'skip' && i.p === 3 && html`<em class="p3">If there is time</em>`}
          ${i.from && html`<em class="from">from ${near(i.from, app.today)}</em>`}${i.ask && html`<em class="ask">Family request</em>`}${i.inside && html`<em class="from">Inside today</em>`}</small></span></button>
    ${grip && html`<button type="button" class="grip" aria-label=${`Move ${title}. Drag, or press the up and down arrow keys.`} ...${grip} onKeyDown=${(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); onKeyMove(i, e.key === 'ArrowUp' ? -1 : 1); } }}><${Icon} n="b:dots-six-vertical" s=${22} /></button>`}
  </li>`;
}

export function JobSheet({ date, k, close }) {
  const app = useApp();
  const day = buildDay(date, app.get);
  const i = day.items.find((x) => x.key === k);
  const [ticks, setTicks] = useState({});
  if (!i) return null;
  const title = app.f(i.t);
  const steps = (i.steps || []).map(app.f);
  const all = [title, ...steps, i.good && `Looks good when: ${app.f(i.good)}`, i.safe && `Stay safe: ${app.f(i.safe)}`].filter(Boolean).join('. ');
  const set = (part, msg) => app.act([[`days/${date}`, { t: { [i.key]: part } }]], { msg });
  return html`<${Sheet} title=${title} my=${i.my} onClose=${close} k="tall" foot=${(shut) => html`
      ${i.s === 'done' ? html`<${Btn} k="soft wide" ic="b:arrow-counter-clockwise" onClick=${() => { toggleJob(app, date, i); }}>Not done yet<//>`
      : html`<${Btn} k="soft" onClick=${() => app.sheet((c) => html`<${NotToday} date=${date} k=${k} close=${c} done=${shut} />`)}>Not today<//><${Btn} k="main grow" ic="b:check" onClick=${() => { toggleJob(app, date, i); shut(); }}>Done<//>`}`}>
    <div class="job-top"><${Tile} n=${i.ic} tint=${tintOf(i)} s=${56} /><div><b>${clockS(i.at)}</b><small>About ${i.min} minutes · ${CATS[i.cat] || 'Job'}</small>${i.from && html`<small>Moved from ${near(i.from, app.today)}</small>`}</div><${Speak} text=${all} label="Read this aloud" /></div>
    ${i.note && html`<div class="way"><${Icon} n="house-line" s=${22} /><div><b>Our home’s way</b><p>${app.f(i.note)}</p></div></div>`}
    ${steps.length > 0 && html`<h3>Steps</h3><ol class="steps">${steps.map((s, n) => html`<li><button type="button" class=${ticks[n] ? 'on' : ''} aria-pressed=${Boolean(ticks[n])} onClick=${() => setTicks({ ...ticks, [n]: !ticks[n] })}><i>${ticks[n] ? html`<${Icon} n="b:check" s=${14} />` : n + 1}</i><span>${s}</span></button></li>`)}</ol>
      <${LinkBtn} k="text" ic="translate" href=${gTranslate(all)}>Read it in Burmese<//>`}
    ${(i.good || i.safe) && html`<div class="two">${i.good && html`<div class="good"><${Art} svg=${flower(30)} /><b>Looks good when</b><p>${app.f(i.good)}</p></div>`}${i.safe && html`<div class="safe"><${Icon} n="shield-check" s=${28} /><b>Stay safe</b><p>${app.f(i.safe)}</p></div>`}</div>`}
    <h3>Make it fit your day</h3>
    <div class="fit"><label for=${'tm-' + i.key.replace(/\W/g, '')}>Time</label><input id=${'tm-' + i.key.replace(/\W/g, '')} type="time" value=${i.at} onChange=${(e) => e.target.value && set({ at: e.target.value, o: mins(e.target.value) })} /></div>
    <${Seg} label="How important" value=${i.p} items=${[1, 2, 3].map((p) => [p, P_WORDS[p]])} onChange=${(p) => setP(app, date, i, p)} />
    <${Btn} k="text" ic="hand-waving" onClick=${() => app.sheet((c) => html`<${TellFamily} close=${c} start=${`I have a question about “${title.toLowerCase()}”. Could you show me once, please?`} />`)}>Ask the family about this<//>
  <//>`;
}

function setP(app, date, i, p) {
  app.act([[`days/${date}`, { t: { [i.key]: { p } } }]]);
}

export function WeekStrip({ from, value, onPick, skip }) {
  const app = useApp();
  return html`<div class="wk" role="radiogroup" aria-label="Choose a day">${Array.from({ length: 7 }, (_, n) => add(from, n + 1)).map((d) => {
    const rest = isRest(d, app.get); const m = rest ? 0 : buildDay(d, app.get).minutes;
    return html`<button type="button" role="radio" aria-checked=${value === d} disabled=${rest || skip?.(d)} class=${value === d ? 'on' : ''} onClick=${() => onPick(d)}><small>${DAY3[dow(d)]}</small><b>${dayNo(d)}</b><i style=${{ '--h': Math.min(1, m / 620) }} /><span>${rest ? 'Rest' : m < 515 ? 'Light' : m < 570 ? 'Normal' : 'Full'}</span></button>`;
  })}</div>`;
}

export function NotToday({ date, k, close, done, preset }) {
  const app = useApp();
  const i = buildDay(date, app.get).items.find((x) => x.key === k);
  const [why, setWhy] = useState(preset?.why || '');
  const [note, setNote, sent] = useDraft(app, `why:${date}:${k}`);
  const best = i && !i.daily ? bestDay(i, date, app.get) : null;
  const [next, setNext] = useState(preset?.to ? 'day' : i?.daily ? 'skip' : 'day');
  const [to, setTo] = useState(preset?.to || best);
  if (!i) return null;
  const evening = add(date, 0);
  const save = (shut) => {
    let p; let msg;
    if (next === 'skip') { p = setSkip(date, i.key, why || 'other', note, app.get); msg = i.daily ? 'Noted. Tomorrow is a new day.' : 'Noted. It comes back next time.'; }
    else if (next === 'later') { p = [[`days/${date}`, { t: { [i.key]: { s: 'open', at: '20:00', o: 1200 } } }]]; msg = 'Moved to this evening.'; }
    else { p = setMoved(date, i, to, why || 'other', note, app.get); msg = `Moved to ${near(to, app.today)}. All good.`; }
    if (app.act(p, { msg, undo: true })) { sent(); shut(); done?.(); }
  };
  return html`<${Sheet} title="Not today? That is OK" my="အားမနာပါနဲ့" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="main wide" disabled=${next === 'day' && !to} onClick=${() => save(shut)}>${next === 'skip' ? 'Save' : next === 'later' ? 'Move to this evening' : `Move to ${to ? near(to, app.today) : 'another day'}`}<//>`}>
    <p class="lead">${app.f(i.t)}. What happened? One tap is enough.</p>
    <div class="why" role="radiogroup" aria-label="Reason">${REASONS.map((r) => html`<button type="button" role="radio" aria-checked=${why === r.id} class=${why === r.id ? 'on' : ''} onClick=${() => setWhy(why === r.id ? '' : r.id)}><${Icon} n=${r.ic} s=${26} /><span>${app.f(r.t)}</span></button>`)}</div>
    <label class="fld" for="why-note"><span>A few words, only if you want to</span><textarea id="why-note" rows="2" value=${note} placeholder="English or မြန်မာ, both are fine" onInput=${(e) => setNote(e.target.value)} /></label>
    <h3>What next?</h3>
    <${Seg} label="What next" value=${next} items=${i.daily ? [['skip', 'Skip today'], ['later', 'This evening']] : [['day', 'Another day'], ['later', 'This evening'], ['skip', 'Skip']]} onChange=${setNext} />
    ${next === 'day' && html`<${WeekStrip} from=${evening} value=${to} onPick=${setTo} />${best && to === best && html`<p class="hint">${fmt.day(best)} is your lightest day, so it is chosen for you.</p>`}`}
  <//>`;
}
