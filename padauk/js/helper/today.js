// Today: sky, branch, what is next, the day's list.
import { html, useState, useMemo, useEffect } from '../lib/h.js';
import { useApp, Icon, Art, My, Btn, LinkBtn, Sheet, Tile, waLink, copyText, Toggle, useDraft } from '../ui.js';
import { sky, branch, phaseOf, doll, flowerLine } from '../art.js';
import { buildDay, nowNext, lighter, applyLighter, sortDay, applySort, bestDay, setMoved, setDoneAll, dayMessage } from '../plan.js';
import { CHANGES } from '../data/tasks.js';
import { clock, clockS, fmt, mins, yangon, near, add, diff, inDays, dow, DAYS_MY } from '../dates.js';
import { myanmar, moonLight, holiday, upcoming } from '../data/year2027.js';
import { DayList } from './daylist.js';
import { JobSheet, toggleJob, tintOf } from './job.js';
import { TellFamily, Shop, shopList, talkList, familyPhone } from './tell.js';
import { wakeNow } from './rest.js';

const hello = (t) => { const m = mins(t); return m < 240 ? 'Rest well' : m < 720 ? 'Good morning' : m < 1020 ? 'Good afternoon' : m < 1290 ? 'Good evening' : 'Rest well'; };

// the height this phone really has for the app; the framed phone on a laptop has its own
function useRoom(frame) {
  const [h, set] = useState(innerHeight);
  useEffect(() => { const f = () => set(innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return frame ? Math.min(844, Math.max(660, h - 112)) : h;
}

export function Today() {
  const app = useApp();
  const day = buildDay(app.today, app.get);
  const ph = phaseOf(mins(app.time));
  const moon = moonLight(app.today);
  const low = useRoom(app.frame) <= 740;
  const scene = useMemo(() => sky(ph, { moon: moon.lit, waxing: moon.waxing, low }), [ph, app.today, low]);
  const mm = myanmar(app.today);
  const hol = holiday(app.today);
  const big = app.me.size > 1;
  return html`<div class=${'hero' + (low ? ' low' : '')}><${Art} svg=${scene} c="hero-s" /><div class="hero-t">
      <p class="mm" lang="my">မင်္ဂလာပါ${low && mm && html`<span>${mm.line}</span>`}</p><h1>${hello(app.time)}, ${(big ? app.home.name : app.name).replace(/ /g, '\u00a0')}</h1>
      <p>${fmt.long(app.today)}</p>
      ${mm && !low && html`<p class="mm-d" lang="my">${DAYS_MY[dow(app.today)]}နေ့၊ ${mm.line}</p>`}${hol && html`<p class="hol">Public holiday: ${hol.name}</p>`}
      </div><p class="two-c"><span>Yangon <b>${clockS(yangon(app.time))}</b></span><span>Singapore <b>${clockS(app.time)}</b></span></p></div>
    <div class="body up">
      ${day.rest ? html`<${RestDay} day=${day} />` : html`<${Branch} day=${day} /><${Wake} from=${240} to=${450} /><${Earlier} day=${day} /><${Now} day=${day} /><${Wake} from=${450} to=${780} /><${Yesterday} day=${day} /><${Quick} day=${day} />
        ${day.change && html`<div class="soft-note"><${Icon} n="hand-heart" s=${24} /><p>Lighter day. ${day.change.n} jobs are changed${day.change.say ? ', and the family knows' : ''}.</p></div>`}
        <${DayList} date=${app.today} /><${Evening} day=${day} />`}
      <${Ahead} />
    </div>`;
}

function Branch({ day }) {
  const app = useApp();
  const c = day.count;
  const list = day.items.filter((i) => i.s !== 'moved' && i.s !== 'skip');
  const svg = useMemo(() => branch(list.map((i) => ({ done: i.s === 'done' })), { dark: app.dark, label: `${c.d} of ${list.length} flowers are open` }), [list.map((i) => i.s[0]).join(''), app.dark]);
  const left = list.length - c.d;
  return html`<section class="bough"><${Art} svg=${svg} /><div class="bough-t"><b>${c.d === 0 ? 'A new branch' : left === 0 ? 'All flowers open' : `${c.d} flower${c.d === 1 ? '' : 's'} open`}</b><span>${left === 0 ? 'Thank you for today.' : c.d === 0 ? `${left} jobs, one flower each` : `${left} to go. One at a time.`}</span></div></section>`;
}

// Early it comes first. Later in the morning it waits below the job.
function Wake({ from, to }) {
  const app = useApp();
  const s = app.get(`sleep/${app.today}`);
  const m = mins(app.time);
  if (s?.wake || m < from || m >= to) return null;
  return html`<section class="wake"><${Art} svg=${doll(64)} /><div><b>Did you sleep well?</b><${My}>အိပ်ရေးဝလား<//></div><${Btn} k="gold" onClick=${() => wakeNow(app)}>I am awake<//></section>`;
}

// A busy morning leaves no time to tick. This card ticks the finished jobs in one tap.
function CatchUp({ date, items, title, my, line, more }) {
  const app = useApp();
  const tick = (list) => app.act(setDoneAll(date, list.map((i) => i.key), app.get), { msg: list.length > 1 ? `${list.length} more flowers. Well done.` : 'One more flower.', undo: true, bloom: list.length > 1 ? 'big' : true });
  return html`<section class="catch"><div><b>${title}</b><${My}>${my}<//></div><p>${line}</p>
    <div class="catch-l">${items.map((i) => html`<button type="button" key=${i.key} aria-label=${`Mark as done: ${app.f(i.t)}`} onClick=${() => tick([i])}><${Art} svg=${flowerLine(24)} />${app.f(i.t)}</button>`)}</div>
    <div class="btn-row">${items.length > 1 && html`<${Btn} k="gold" onClick=${() => tick(items)}>All ${items.length} are done<//>`}${more}</div></section>`;
}

function Earlier({ day }) {
  const app = useApp();
  const { earlier } = nowNext(day, app.time);
  if (!earlier.length || day.close) return null;
  return html`<${CatchUp} date=${app.today} items=${earlier} title="Done already?" my="ပြီးပြီလား" line=${earlier.length > 1 ? 'You were busy. Tap what is finished, or all at once.' : 'You were busy. Tap it if it is finished.'} />`;
}

// Yesterday's open jobs, once, in the morning. A closed day is never asked about again.
function Yesterday({ day: today }) {
  const app = useApp();
  const date = add(app.today, -1);
  const day = buildDay(date, app.get);
  const items = day.items.filter((i) => i.s === 'open');
  if (mins(app.time) > 780 || day.rest || day.before || day.close || !items.length || nowNext(today, app.time).earlier.length) return null;
  const look = html`<${Btn} k="soft" onClick=${() => app.push({ t: 'Yesterday', c: () => html`<div class="body dayp"><${DayList} date=${date} fold=${false} /></div>`, back: 'Today' })}>Open yesterday<//>`;
  return html`<${CatchUp} date=${date} items=${items.slice(0, 6)} title="Yesterday" my="မနေ့က" line=${`${items.length} ${items.length === 1 ? 'job has' : 'jobs have'} no tick. Were they finished?`} more=${look} />`;
}

function Now({ day }) {
  const app = useApp();
  const { br, next, after } = nowNext(day, app.time);
  if (br) {
    return html`<section class="now brk-now"><div class="now-t"><small>Now, your own time until ${clockS(br.to)}</small><h2>${app.f(br.t)}</h2><${My}>${br.my}<//><p>${br.line}</p></div><${Icon} n=${br.ic} s=${64} /></section>`;
  }
  if (!next) return null;
  const wait = mins(next.at) - mins(app.time);
  return html`<section class=${'now t-' + tintOf(next)}><button type="button" class="now-o" onClick=${() => app.sheet((c) => html`<${JobSheet} date=${app.today} k=${next.key} close=${c} />`)}><div class="now-t"><small>${wait > 25 ? `Next, at ${clockS(next.at)}` : 'Now'}${next.min ? ` · about ${next.min} min` : ''}</small><h2>${app.f(next.t)}</h2><${My}>${next.my}<//></div><${Tile} n=${next.ic} tint=${tintOf(next)} s=${60} /></button>
    <div class="now-b"><${Btn} k="soft" onClick=${() => app.sheet((c) => html`<${JobSheet} date=${app.today} k=${next.key} close=${c} />`)}>See the steps<//><${Btn} k="main grow" ic="b:check" onClick=${() => toggleJob(app, app.today, next)}>Done<//></div>
    ${after && html`<p class="then">Then: ${app.f(after.t)}, ${clockS(after.at)}</p>`}</section>`;
}

function Quick({ day }) {
  const app = useApp();
  const n = shopList(app).filter((i) => !i.done).length;
  const q = [
    ['scales', 'Change my day', () => app.sheet((c) => html`<${ChangeDay} close=${c} />`)],
    ['sparkle', 'Sort for me', () => app.sheet((c) => html`<${SortDay} close=${c} />`)],
    ['chats-circle', 'Tell family', () => app.sheet((c) => html`<${TellFamily} close=${c} />`)],
    ['basket', 'Shopping', () => app.sheet((c) => html`<${Shop} close=${c} />`), n],
  ];
  return html`<div class="quick">${q.map(([ic, t, go, num]) => html`<button type="button" onClick=${go}><${Icon} n=${ic} s=${28} /><span>${t}</span>${num > 0 && html`<em aria-label=${`${num} to buy`}>${num}</em>`}</button>`)}</div>`;
}

export function ChangeDay({ close, first }) {
  const app = useApp();
  const [id, setId] = useState(first || '');
  const ch = CHANGES.find((c) => c.id === id);
  const picks = useMemo(() => (ch ? lighter(app.today, ch, app.get) : []), [id]);
  const [off, setOff] = useState({});
  const [tell, setTell] = useState(true);
  const [say, setSay] = useState(null);
  const text = say ?? (ch ? app.f(ch.say) : '');
  const use = picks.filter((p) => !off[p.item.key]);
  const go = (shut) => {
    const p = applyLighter(app.today, ch, use, tell, app.time, app.get);
    if (!app.act(p, { msg: use.length ? 'Your day is lighter now.' : 'Noted.', undo: true })) return;
    if (tell && text.trim()) app.store.patch(`talk/${app.today.slice(0, 7)}`, { m: { ['c' + Date.now().toString(36)]: { from: 'her', at: `${app.today}T${app.time}`, text: text.trim(), k: 'plan' } } });
    shut();
  };
  return html`<${Sheet} title=${ch ? app.f(ch.t) : 'What changed today?'} my=${ch ? ch.my : 'ဒီနေ့ ဘာပြောင်းသလဲ'} onClose=${close} k="tall" foot=${ch ? (shut) => html`<${Btn} k="soft" onClick=${() => { setId(''); setOff({}); setSay(null); }}>Back<//><${Btn} k="main grow" onClick=${() => go(shut)}>Use this plan<//>` : null}>
    ${!ch && html`<p class="lead">Days change. Choose one and the app makes a new plan for you.</p><div class="chg">${CHANGES.map((c) => html`<button type="button" onClick=${() => setId(c.id)}><${Icon} n=${c.ic} s=${34} /><span><b>${app.f(c.t)}</b><${My}>${c.my}<//></span><${Icon} n="b:caret-right" s=${16} c="chev" /></button>`)}</div>`}
    ${ch && html`<p class="lead">${app.f(ch.line)}</p>
      ${picks.length ? html`<h3>What we change</h3><ul class="picks">${picks.map((p) => html`<li><${Tile} n=${p.item.ic} tint=${tintOf(p.item)} s=${36} /><span><b>${app.f(p.item.t)}</b><small>${p.act === 'move' ? `to ${near(p.to, app.today)}` : p.act === 'skip' ? 'rest today, back tomorrow' : 'play inside instead'}</small></span><${Toggle} on=${!off[p.item.key]} label=${`Change: ${app.f(p.item.t)}`} onChange=${(v) => setOff({ ...off, [p.item.key]: !v })} /></li>`)}</ul>` : html`<p class="hint">Your plan is already light. Nothing needs to move.</p>`}
      ${ch.rain && html`<h3>Ideas for inside</h3><ul class="dots"><li>Dance, then freeze</li><li>Build a house from boxes</li><li>Jump over cushions</li><li>Hang clothes near a fan, with space between them</li></ul>`}
      <h3>Message to the family</h3><div class="tell-t"><span>Send it with the plan</span><${Toggle} on=${tell} onChange=${setTell} label="Send a message to the family" /></div>
      ${tell && html`<label class="fld" for="chg-say"><textarea id="chg-say" rows="3" value=${text} aria-label="Message to the family" onInput=${(e) => setSay(e.target.value)} /></label>`}`}
  <//>`;
}

export function SortDay({ close }) {
  const app = useApp();
  const day = buildDay(app.today, app.get);
  const plan = useMemo(() => sortDay(day, app.time), []);
  const fixed = day.items.filter((i) => i.s === 'open' && i.fixed && mins(i.at) + i.min > mins(app.time)).map((i) => ({ item: i, at: i.at, fix: true }));
  const all = [...plan.placed, ...fixed].sort((a, b) => mins(a.at) - mins(b.at));
  const go = (shut) => {
    const p = applySort(app.today, plan);
    const over = [...p];
    let get = app.get;
    for (const i of plan.over) { if (i.daily) continue; const to = bestDay(i, app.today, get); if (to) over.push(...setMoved(app.today, i, to, 'time', '', get)); }
    if (app.act(over, { msg: 'Sorted. One job at a time.', undo: true })) shut();
  };
  return html`<${Sheet} title="A calm order for today" my="ဒီနေ့အတွက် အစီအစဉ်" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="soft" onClick=${shut}>Keep mine<//><${Btn} k="main grow" onClick=${() => go(shut)}>Use this order<//>`}>
    <p class="lead">Meals and ${app.childName}’s times stay. Important jobs come first. Your breaks stay free.</p>
    <ol class="order">${all.map((x) => html`<li><time>${clockS(x.at)}</time><${Tile} n=${x.item.ic} tint=${tintOf(x.item)} s=${34} /><span><b>${app.f(x.item.t)}</b><small>${x.fix ? 'Stays at this time' : x.at !== x.item.at ? `was ${clockS(x.item.at)}` : 'Same time'}</small></span></li>`)}</ol>
    ${plan.over.length > 0 && html`<div class="soft-note"><${Icon} n="calendar-blank" s=${24} /><p>${plan.over.map((i) => app.f(i.t)).join(', ')}: there is no space left today. ${plan.over.some((i) => !i.daily) ? 'We move this to your lightest day.' : 'It can wait.'}</p></div>`}
  <//>`;
}

function Evening({ day }) {
  const app = useApp();
  if (mins(app.time) < 1185 && !day.close) return null;
  if (day.close) return html`<section class="eve done"><${Art} svg=${doll(72)} /><div><b>Your day is closed</b><p>The family has your message. Good night, ${app.home.name}.</p><${My}>အိပ်မက်လှလှ မက်ပါစေ<//></div></section>`;
  return html`<section class="eve"><${Art} svg=${doll(88)} /><div><b>Ready to close the day?</b><p>The message for the family is already written.</p><${Btn} k="gold" onClick=${() => app.sheet((c) => html`<${CloseDay} close=${c} />`)}>Close my day<//></div></section>`;
}

export function CloseDay({ close }) {
  const app = useApp();
  const day = buildDay(app.today, app.get);
  const [own, setText, sent] = useDraft(app, `close:${app.today}`, null); // her own words, once she changes the ready message
  const text = own ?? dayMessage(day, { me: app.home.name || '', family: (app.home.family || []).map((p) => p?.call).filter(Boolean), child: app.childName, buy: shopList(app).filter((i) => !i.done).map((i) => i.t) });
  const open = day.items.filter((i) => i.s === 'open');
  const send = (shut) => {
    if (!app.act([[`days/${app.today}`, { close: { h: app.time, send: true } }]], { msg: 'Sent. Your work is finished for today.', bloom: 'big' })) return;
    app.store.patch(`talk/${app.today.slice(0, 7)}`, { m: { ['d' + Date.now().toString(36)]: { from: 'her', at: `${app.today}T${app.time}`, text: text.trim(), k: 'day' } } });
    sent();
    shut();
  };
  return html`<${Sheet} title="Close my day" my="ဒီနေ့ အလုပ်ပြီးပြီ" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="main wide" ic="paper-plane-tilt" onClick=${() => send(shut)}>Send and finish<//>`}>
    ${open.length > 0 && html`<p class="lead">${open.length} ${open.length === 1 ? 'job is' : 'jobs are'} still open. That is OK. You can leave ${open.length === 1 ? 'it' : 'them'}, or tap to say why.</p><ul class="jobs">${open.map((i) => html`<li class="mvd"><${Tile} n=${i.ic} tint=${tintOf(i)} s=${34} /><span><b>${app.f(i.t)}</b></span><button type="button" class="tx" onClick=${() => app.sheet((c) => html`<${JobSheet} date=${app.today} k=${i.key} close=${c} />`)}>Open</button></li>`)}</ul>${open.length > 1 && html`<${Btn} k="gold wide" onClick=${() => app.act(setDoneAll(app.today, open.map((i) => i.key), app.get), { undo: true, msg: 'All flowers are open.' })}>All ${open.length} are done<//>`}`}
    <h3>Your message</h3><label class="fld" for="close-msg"><textarea id="close-msg" rows="11" aria-label="Your message" value=${text} onInput=${(e) => setText(e.target.value)} /></label>${own !== null && html`<button type="button" class="tx" onClick=${() => { setText(null); sent(); }}>Use the ready message again</button>`}
    <div class="btn-row"><${LinkBtn} k="soft" ic="whatsapp-logo" href=${waLink(text, familyPhone(app))}>WhatsApp<//><${Btn} k="soft" ic="copy" onClick=${async () => app.say((await copyText(text)) ? 'Copied.' : 'Please select the text and copy it.')}>Copy<//></div>
  <//>`;
}

function RestDay({ day }) {
  const app = useApp();
  return html`<section class="restday"><${Art} svg=${doll(120)} /><h2>${day.kind === 'leave' ? 'You are on leave' : 'Today is your rest day'}</h2><${My}>နားရက်မှာ ပျော်ရွှင်ပါစေ<//><p>No jobs today. This day is yours.</p>
    <ul class="dots"><li>Meet friends at Peninsula Plaza, near City Hall MRT. There is Myanmar food and groceries.</li><li>Walk in Botanic Gardens or East Coast Park. Both are free.</li><li>Call home. It is ${clock(yangon(app.time))} in Yangon.</li></ul></section>`;
}

function Ahead() {
  const app = useApp();
  const list = upcoming(app.today, 45, app.me.faith || 'all').filter((x) => x.date > app.today).slice(0, 3);
  const last = talkList(app, 30).filter((m) => m.from === 'fam').at(-1);
  return html`${last && html`<h3 class="sec">From the family</h3><button type="button" class="fam-msg" onClick=${() => app.sheet((c) => html`<${TellFamily} close=${c} />`)}><${Icon} n="chat-circle-text" s=${28} /><span><b>${app.f(last.text)}</b><small>${near(last.at.slice(0, 10), app.today)}, ${clockS(last.at.slice(11))}</small></span></button>`}
    ${list.length > 0 && html`<h3 class="sec">Coming soon</h3><ul class="ahead">${list.map((x) => html`<li><time><b>${Number(x.date.slice(8))}</b><small>${fmt.short(x.date).split(' ')[1]}</small></time><span><b>${x.name}${x.day ? `, ${x.day.toLowerCase()}` : ''}</b><small>${fmt.day(x.date)}, ${inDays(diff(app.today, x.date))}${x.sg ? ' · public holiday' : ''}</small>${x.prep && html`<p>${x.prep}</p>`}</span></li>`)}</ul>`}`;
}
