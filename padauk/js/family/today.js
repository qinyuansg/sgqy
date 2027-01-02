// The family's Today: how the day goes, thanks, requests. To look at, not to police.
import { html, useState, useMemo } from '../lib/h.js';
import { useApp, Icon, Art, Btn, Sheet, Seg, Toggle, Row, useDraft } from '../ui.js';
import { branch, flower, acheik } from '../art.js';
import { buildDay, nowNext, bestDay } from '../plan.js';
import { SLOTS, SLOT_START, REASONS } from '../data/tasks.js';
import { between, clockS, fmt, hm, mins, near, weekId, diff, inDays } from '../dates.js';
import { holiday, upcoming } from '../data/year2027.js';
import { TellFamily, Shop, shopList, talkList, newId } from '../helper/tell.js';
import { MOODS } from '../data/child.js';
import { TeaFam } from './home.js';

export function FamToday() {
  const app = useApp();
  const day = buildDay(app.today, app.get);
  const c = day.count;
  const list = day.items.filter((i) => i.s !== 'moved' && i.s !== 'skip');
  const svg = useMemo(() => branch(list.map((i) => ({ done: i.s === 'done' })), { dark: true, label: `${c.d} of ${list.length} jobs done` }), [list.map((i) => i.s[0]).join('')]);
  const { br, next } = nowNext(day, app.time);
  const sl = app.get(`sleep/${app.today}`);
  const min = sl?.bed && sl?.wake ? between(sl.bed, sl.wake) : null;
  const h = holiday(app.today);
  const change = [...day.moved, ...day.items.filter((i) => i.s === 'skip')];
  const msgs = talkList(app, 30); const last = msgs.filter((m) => m.from === 'her').at(-1);
  const nShop = shopList(app).filter((i) => !i.done).length;
  const k = day.kid || {};
  const sh = (C, p = {}) => () => app.sheet((x) => html`<${C} close=${x} ...${p} />`);
  const teaDue = !app.get(`tea/${weekId(app.today)}`)?.fam?.done;
  return html`<header class="fam-h" style=${{ backgroundImage: acheik('#ffffff', 0.13, 120) }}><p>${fmt.long(app.today)}${h ? ` · ${h.name}` : ''}</p><h1>${day.rest ? `${app.name} rests today` : c.o === 0 ? `${app.name}’s day is in full bloom` : `${c.d} of ${list.length} done`}</h1>
      ${!day.rest && html`<${Art} svg=${svg} /><p class="fam-now">${day.close ? `Day closed at ${clockS(day.close.h || '21:00')}.` : br ? `Now: ${app.f(br.fam).replace(/^H/, 'h')}, until ${clockS(br.to)}` : next ? (mins(next.at) - mins(app.time) > 25 ? `Next: ${app.f(next.t)}, ${clockS(next.at)}` : `Now: ${app.f(next.t)}`) : c.o ? 'Some jobs have no tick yet.' : 'All jobs are done.'}</p>`}</header>
    <div class="body">
      <div class="fam-q"><button type="button" class="thx" onClick=${sh(Thanks)}><${Art} svg=${flower(34)} /><b>Say thank you</b></button><button type="button" onClick=${sh(Ask)}><${Icon} n="hand-heart" s=${30} /><b>Ask for something</b></button><button type="button" onClick=${sh(TellFamily)}><${Icon} n="chat-circle-text" s=${30} /><b>Message</b></button></div>
      ${last && html`<button type="button" class="fam-msg" onClick=${sh(TellFamily)}><${Icon} n="chat-circle-text" s=${28} /><span><b>${app.f(last.text)}</b><small>${app.name}, ${near(last.at.slice(0, 10), app.today)} ${clockS(last.at.slice(11))}</small></span></button>`}
      ${day.change && html`<div class="soft-note"><${Icon} n="hand-heart" s=${26} /><p><b>A lighter day.</b> ${app.name} moved ${day.change.n} jobs: ${({ unwell: 'not feeling well', rain: 'rain', child: `${app.childName} needed more time`, tired: 'a short night', busy: 'a very full day' })[day.change.id]}. ${day.change.id === 'unwell' || day.change.id === 'tired' ? 'A kind word helps today.' : ''}</p></div>`}
      <div class="tri">${min !== null && html`<div><${Icon} n="moon" s=${26} /><b>${hm(min)}</b><span>${min >= 420 ? 'sleep, well rested' : min >= 360 ? 'sleep, a little short' : 'sleep, a short night'}</span></div>`}
        <div><${Icon} n="sun" s=${26} /><b>${k.out ? hm(k.out * 30) : '0 h'}</b><span>${app.childName} outside</span></div><div><${Icon} n=${MOODS.find((m) => m.id === k.mood)?.ic || 'smiley'} s=${26} /><b>${MOODS.find((m) => m.id === k.mood)?.t || 'Not yet'}</b><span>${app.childName}’s mood</span></div></div>
      ${!day.rest && html`<h3 class="sec">The day</h3><ul class="tl">${SLOTS.map((s) => { const items = day.slots.find((x) => x.id === s.id).items; return items.length ? html`<li class="tl-s"><b>${s.name}</b><span>${items.filter((i) => i.s === 'done').length} of ${items.length}</span></li>${items.map((i) => html`<li class=${'tl-i ' + i.s} key=${i.key}><i>${i.s === 'done' ? html`<${Art} svg=${flower(22)} />` : ''}</i><span><b>${app.f(i.t)}</b>${i.ask && html`<small>Your request</small>`}${i.by === 'me' && html`<small>Her own idea</small>`}</span><time>${i.s === 'done' ? (i.doneAt ? clockS(i.doneAt) : 'Done') : i.s === 'skip' ? 'Not today' : clockS(i.at)}</time></li>`)}` : null; })}</ul>`}
      ${change.length > 0 && html`<h3 class="sec">Changed today</h3><ul class="mini-l box">${change.map((i) => html`<li><${Icon} n=${REASONS.find((r) => r.id === i.why)?.ic || 'b:arrow-bend-up-right'} s=${22} /><span>${app.f(i.t)}<small>${i.s === 'moved' ? `to ${near(i.to, app.today)}` : 'not today'}${i.why ? `, ${app.f(REASONS.find((r) => r.id === i.why)?.fam || REASONS.find((r) => r.id === i.why)?.t || '').replace(/^(Not|Rain|Something|The|Another)/, (x) => x.toLowerCase())}` : ''}${i.say ? `. “${i.say}”` : ''}</small></span></li>`)}</ul>`}
      <div class="rows"><${Row} ic="basket" tint="shop" t="Shopping list" d=${nShop ? `${nShop} to buy` : 'Nothing needed'} onClick=${sh(Shop)} />
        <${Row} ic="tea-bag" tint="mine" t="Tea talk" d=${teaDue ? 'Ten minutes this week' : 'Done this week'} onClick=${() => app.push({ t: 'Tea talk', c: TeaFam })} /></div>
      <${Next} />
    </div>`;
}

function Next() {
  const app = useApp();
  const list = upcoming(app.today, 40, app.me.faith || 'all').filter((x) => x.date > app.today).slice(0, 2);
  return list.length ? html`<h3 class="sec">Plan ahead together</h3><ul class="ahead">${list.map((x) => html`<li><time><b>${Number(x.date.slice(8))}</b><small>${fmt.short(x.date).split(' ')[1]}</small></time><span><b>${x.name}${x.day ? `, ${x.day.toLowerCase()}` : ''}</b><small>${fmt.day(x.date)}, ${inDays(diff(app.today, x.date))}</small><p>${x.sg ? 'Decide now if she works or rests, and how many guests come.' : 'A day that may matter to her. You could ask about it.'}</p></span></li>`)}</ul>` : null;
}

const WARM = ['The food was so good.', 'The home feels lovely.', '{child} is so happy with you.', 'Thank you for telling us early.', 'You made my day easier.'];
export function Thanks({ close, task }) {
  const app = useApp();
  const [t, setT, sent] = useDraft(app, `thx:${task || ''}`, task ? `“${task}” was done so well.` : '');
  const [tip, setTip, sentTip] = useDraft(app, 'tip');
  const [on, setOn] = useState(false);
  const people = app.home.family || [];
  const [who, setWho] = useState(people[0]?.call || 'The family');
  const send = (shut) => { if (app.act([[`kind/${app.today.slice(0, 7)}`, { k: { [newId()]: { date: app.today, at: app.time, text: t.trim(), who, ...(on && tip.trim() ? { tip: `Small tip: ${tip.trim()}` } : {}) } } }]], { msg: `${app.name} can read it now.`, bloom: true })) { sent(); sentTip(); shut(); } };
  return html`<${Sheet} title="Say thank you" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="main wide" ic="heart" disabled=${!t.trim()} onClick=${() => send(shut)}>Send<//>`}>
    <div class="chips">${WARM.map((x) => html`<button type="button" class=${t === app.f(x) ? 'on' : ''} onClick=${() => setT(app.f(x))}>${app.f(x)}</button>`)}</div>
    <label class="fld" for="thx-t"><span>Your words</span><textarea id="thx-t" rows="3" value=${t} placeholder="Say what you saw. “The shirts look new.”" onInput=${(e) => setT(e.target.value)} /></label>
    ${people.length > 1 && html`<${Seg} label="From" value=${who} items=${people.map((p) => [p.call, p.call])} onChange=${setWho} />`}
    <div class="tell-t"><span>Add one small tip</span><${Toggle} on=${on} onChange=${setOn} label="Add one small tip" /></div>
    ${on && html`<label class="fld" for="thx-tip"><input id="thx-tip" value=${tip} aria-label="Small tip" placeholder="Iron the inside of the collar first" onInput=${(e) => setTip(e.target.value)} /></label><p class="hint">The thank-you comes first and the tip is small and grey below it. Correct in private, in person, if it is important.</p>`}
  <//>`;
}

export function Ask({ close, on }) {
  const app = useApp();
  const [t, setT, sent] = useDraft(app, 'ask');
  const [date, setDate] = useState(on || app.today);
  const late = date === app.today && mins(app.time) > 1080;
  const [slot, setSlot] = useState('a');
  const [note, setNote, sentNote] = useDraft(app, 'ask-note');
  const [p, setP] = useState(2);
  const day = buildDay(date, app.get);
  const light = bestDay({ id: '-', min: 30 }, app.today, app.get);
  const send = (shut) => { if (app.act([[`asks/${date}`, { a: { [newId()]: { t: t.trim(), at: SLOT_START[slot], min: 30, p, note: note.trim(), ic: 'hand-heart' } } }]], { msg: `Added to ${near(date, app.today)}.` })) { sent(); sentNote(); shut(); } };
  return html`<${Sheet} title="Ask for something" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="main wide" disabled=${!t.trim() || day.rest} onClick=${() => send(shut)}>Add to ${near(date, app.today)}<//>`}>
    <label class="fld" for="ask-t"><span>What would you like?</span><input id="ask-t" value=${t} placeholder="Wash the school bag" onInput=${(e) => setT(e.target.value)} /></label>
    <label class="fld" for="ask-d"><span>Which day?</span><input id="ask-d" type="date" value=${date} min=${app.today} onChange=${(e) => e.target.value && setDate(e.target.value)} /></label>
    ${day.rest ? html`<div class="soft-note"><${Icon} n="tea-bag" s=${26} /><p>${fmt.day(date)} is her rest day. Please choose another day.</p></div>` : html`<p class="hint">${fmt.day(date)} already has ${day.items.length} jobs, about ${hm(day.minutes)}.${light && light !== date && day.minutes > 560 ? ` ${fmt.day(light)} is lighter.` : ''}${late ? ' It is evening now, tomorrow may be kinder.' : ''}</p>`}
    <${Seg} label="Part of the day" value=${slot} items=${SLOTS.map((s) => [s.id, s.name])} onChange=${setSlot} />
    <${Seg} label="How important" value=${p} items=${[[1, 'First'], [2, 'Today'], [3, 'If there is time']]} onChange=${setP} />
    <label class="fld" for="ask-n"><span>How you like it, in short sentences</span><textarea id="ask-n" rows="2" value=${note} placeholder="Cold water, no softener." onInput=${(e) => setNote(e.target.value)} /></label>
  <//>`;
}
