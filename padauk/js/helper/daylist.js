// The list for one day: four parts of the day, drag to sort, drag to another day.
import { html, useState, useRef } from '../lib/h.js';
import { useApp, Icon, My, Btn, Sheet, useFlip, Seg, useDraft } from '../ui.js';
import { buildDay, placeBetween, setMoved, setOpen, bestDay, isRest } from '../plan.js';
import { SLOTS, SLOT_START } from '../data/tasks.js';
import { near, add, clockS, mins } from '../dates.js';
import { useDrag } from '../dnd.js';
import { JobRow, JobSheet, NotToday, WeekStrip } from './job.js';
import { newId } from './tell.js';

export function DayList({ date, fold = true }) {
  const app = useApp();
  const day = buildDay(date, app.get);
  const box = useRef();
  const [openSlot, setOpenSlot] = useState({});
  const byKey = new Map(day.items.map((i) => [i.key, i]));
  const tomorrow = (() => { for (let n = 1; n < 9; n++) { const d = add(date, n); if (!isRest(d, app.get)) return d; } return add(date, 1); })();

  const drop = (key, t) => {
    const i = byKey.get(key);
    if (!i) return;
    if (t.dock) {
      if (t.dock === 'pick') { app.sheet((c) => html`<${PickDay} date=${date} k=${key} close=${c} />`); return; }
      if (i.daily) { app.sheet((c) => html`<${NotToday} date=${date} k=${key} close=${c} />`); return; }
      app.act(setMoved(date, i, tomorrow, '', '', app.get), { msg: `Moved to ${near(tomorrow, app.today)}.`, undo: true });
      return;
    }
    if (t.before === key) return;
    app.act(placeBetween(date, i, t.zone, t.before, day));
  };
  const dnd = useDrag({ root: app.root, scroller: app.scroller, onDrop: drop });
  useFlip(box);

  const keyMove = (i, dir) => {
    const all = day.slots.flatMap((s) => s.items.map((x) => ({ x, s: s.id })));
    const at = all.findIndex((a) => a.x.key === i.key);
    if (dir < 0) {
      if (at > 0) app.act(placeBetween(date, i, all[at - 1].s, all[at - 1].x.key, day));
    } else if (at < all.length - 1) {
      const to = all[at + 1]; const after = all[at + 2];
      app.act(placeBetween(date, i, to.s, after && after.s === to.s ? after.x.key : null, day));
    }
    requestAnimationFrame(() => app.root.current?.querySelector(`[data-key="${CSS.escape(i.key)}"] .grip`)?.focus());
  };

  const open = (i) => { if (!dnd.wasDrag()) app.sheet((c) => html`<${JobSheet} date=${date} k=${i.key} close=${c} />`); };
  const d = dnd.drag;
  const dragged = d && byKey.get(d.id);

  return html`<div class=${'daylist ' + (d ? 'is-drag' : '')} ref=${box}>
    ${day.slots.map((s) => {
      let list = s.items;
      if (dragged) {
        list = list.filter((x) => x.key !== d.id);
        if (d.zone === s.id) { const at = d.before ? list.findIndex((x) => x.key === d.before) : list.length; list = [...list.slice(0, at), dragged, ...list.slice(at)]; } else if (!d.zone && dragged.slot === s.id) list = s.items;
      }
      const left = s.items.filter((x) => x.s === 'open').length;
      const full = s.items.length > 0 && left === 0;
      const shut = fold && full && !openSlot[s.id] && !d;
      // her own breaks sit between the jobs by time
      const rows = [];
      const br = [...s.breaks];
      for (const x of list) { while (br.length && mins(br[0].at) <= x.k) rows.push({ br: br.shift() }); rows.push({ x }); }
      for (const b of br) rows.push({ br: b });
      return html`<section class=${'slot ' + (shut ? 'shut' : '')} key=${s.id}>
        <button type="button" class="slot-h" aria-expanded=${!shut} disabled=${!full} onClick=${() => setOpenSlot({ ...openSlot, [s.id]: !openSlot[s.id] })}><b>${s.name}</b><${My}>${s.my}<//><span>${!s.items.length ? '' : full ? 'All done' : `${left} to do`}</span>${full && html`<${Icon} n=${shut ? 'b:caret-down' : 'b:caret-up'} s=${15} />`}</button>
        ${!shut && html`<ul class="jobs" data-zone=${s.id}>${rows.map((r) => (r.br
          ? html`<li class="brk" key=${r.br.id} data-still="1"><${Icon} n=${r.br.ic} s=${24} /><span><b>${app.f(r.br.t)}</b><small>${clockS(r.br.at)} to ${clockS(r.br.to)} · ${r.br.line}</small></span><${My}>${r.br.my}<//></li>`
          : html`<${JobRow} key=${r.x.key} i=${r.x} date=${date} ghost=${d?.id === r.x.key} grip=${dnd.grip(r.x.key)} hold=${dnd.hold(r.x.key)} onOpen=${open} onKeyMove=${keyMove} />`))}
          ${!rows.length && html`<li class="none" data-still="1">Nothing here. Drop a job if you like.</li>`}</ul>`}</section>`;
    })}
    ${day.moved.length > 0 && html`<section class="slot"><div class="slot-h"><b>Moved to another day</b><span>${day.moved.length}</span></div><ul class="jobs mv">${day.moved.map((i) => html`<li key=${i.key} class="mvd"><${Icon} n="b:arrow-bend-up-right" s=${18} /><span><b>${app.f(i.t)}</b><small>to ${near(i.to, app.today)}</small></span><button type="button" class="tx" onClick=${() => app.act(setOpen(date, i, app.get), { msg: 'Back on today’s list.' })}>Bring back</button></li>`)}</ul></section>`}
    <button type="button" class="add" onClick=${() => app.sheet((c) => html`<${AddJob} date=${date} close=${c} />`)}><${Icon} n="b:plus" s=${18} />Add my own job</button>
    ${d && html`<${Dock} on=${d.dock} tomorrow=${tomorrow} daily=${dragged?.daily} />`}
  </div>`;
}

function Dock({ on, tomorrow, daily }) {
  const app = useApp();
  return html`<div class="dock"><div data-dock="tomorrow" class=${on === 'tomorrow' ? 'on' : ''}><${Icon} n=${daily ? 'moon' : 'sun-horizon'} s=${24} />${daily ? 'Not today' : near(tomorrow, app.today) === 'tomorrow' ? 'Tomorrow' : near(tomorrow, app.today)}</div>
    <div data-dock="pick" class=${on === 'pick' ? 'on' : ''}><${Icon} n="calendar-blank" s=${24} />Another day</div></div>`;
}

export function PickDay({ date, k, close }) {
  const app = useApp();
  const i = buildDay(date, app.get).items.find((x) => x.key === k);
  const best = i ? bestDay(i, date, app.get) : null;
  const [to, setTo] = useState(best);
  if (!i) return null;
  return html`<${Sheet} title="Choose a day" my="ရက်ရွေးမယ်" onClose=${close} foot=${(shut) => html`<${Btn} k="main wide" disabled=${!to} onClick=${() => { if (app.act(setMoved(date, i, to, '', '', app.get), { msg: `Moved to ${near(to, app.today)}.`, undo: true })) shut(); }}>Move to ${to ? near(to, app.today) : 'another day'}<//>`}>
    <p class="lead">${app.f(i.t)}</p><${WeekStrip} from=${date} value=${to} onPick=${setTo} />${best && html`<p class="hint">The lightest day is chosen for you.</p>`}<//>`;
}

export function AddJob({ date, close }) {
  const app = useApp();
  const [t, setT, sent] = useDraft(app, 'add');
  const [slot, setSlot] = useState(app.today === date ? SLOTS.find((s) => mins(app.time) < s.to)?.id || 'e' : 'm');
  const save = (shut) => {
    const v = t.trim(); if (!v) return;
    const at = date === app.today && mins(app.time) > mins(SLOT_START[slot]) && mins(app.time) < SLOTS.find((s) => s.id === slot).to ? app.time : SLOT_START[slot];
    if (app.act([[`days/${date}`, { add: { [newId()]: { t: v, at, min: 20, p: 2, ic: 'flower', cat: 'mine' } } }]], { msg: 'Added. Good thinking.' })) { sent(); shut(); }
  };
  return html`<${Sheet} title="Add my own job" my="ကိုယ့်ဘာသာ ထည့်မယ်" onClose=${close} foot=${(shut) => html`<${Btn} k="main wide" disabled=${!t.trim()} onClick=${() => save(shut)}>Add<//>`}>
    <label class="fld" for="add-job"><span>What is it?</span><input id="add-job" value=${t} placeholder="For example: fix the button on the blue shirt" onInput=${(e) => setT(e.target.value)} /></label>
    <${Seg} label="When" value=${slot} items=${SLOTS.map((s) => [s.id, s.name])} onChange=${setSlot} /><//>`;
}
