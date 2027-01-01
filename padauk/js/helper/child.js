// The child's pages: the rhythm of the day, short guides, a plate to fill, first aid, and what only the parents know.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Art, My, Btn, Tile, Speak, Row, LinkBtn, gTranslate } from '../ui.js';
import { girl, food, flower } from '../art.js';
import { RHYTHM, GUIDES, AID, CALL995, FACTS, LOG, MOODS, PLATE, SOURCES, BORN } from '../data/child.js';
import { WORDS } from '../data/phrases.js';
import { ageWords, clockS, mins, dow, DAYS, weekId, diff, yearNo, hm, fmt } from '../dates.js';
import { useDrag } from '../dnd.js';
import { TellFamily } from './tell.js';

export const wordOfWeek = (today) => WORDS[(Number(weekId(today).slice(6)) - 1 + WORDS.length) % WORDS.length];

export function Child() {
  const app = useApp();
  const c = app.child;
  const open = (t, comp, p, k) => app.push({ t, c: comp, p, k, back: app.childName });
  const now = mins(app.time);
  const ix = RHYTHM.findLastIndex((r) => mins(r.at) <= now);
  const w = wordOfWeek(app.today);
  const next = c.dob ? nextBirthday(c.dob, app.today) : null;
  return html`<header class="kid-h"><div><h1>${app.childName}</h1>${c.dob && html`<p>${ageWords(c.dob, app.today)}</p>`}${next && html`<small>${next.days === 0 ? 'Birthday today!' : `Birthday in ${next.days} days`}</small>`}</div><${Art} svg=${girl(164)} /></header>
    <div class="body up2">
      <button type="button" class="aid-b" onClick=${() => open('If something happens', Aid)}><${Icon} n="first-aid" s=${30} /><span><b>If something happens</b><small>Choking, burn, fever, fall. Call 995.</small></span><${Icon} n="b:caret-right" s=${16} /></button>
      <h3 class="sec">A sunny day, step by step</h3><div class="rhy-w"><ol class="rhy">${RHYTHM.map((r, i) => html`<li class=${i === ix ? 'on' : i < ix ? 'past' : ''} ref=${i === ix ? (el) => el && !el.dataset.seen && (el.dataset.seen = 1, el.parentElement.scrollLeft = Math.max(0, el.offsetLeft - 20)) : null}><time>${clockS(r.at)}</time><${Icon} n=${r.ic} s=${30} /><b>${app.f(r.t)}</b><small>${app.f(r.d)}</small></li>`)}</ol></div>
      <${Diary} />
      <h3 class="sec">How to care for ${app.childName}</h3><div class="gds">${GUIDES.map((g) => html`<button type="button" class=${'gd t-' + g.tint} onClick=${() => open(g.t, Guide, { id: g.id })}><${Icon} n=${g.ic} s=${38} /><b>${g.t}</b><${My}>${g.my}<//><small>${g.line}</small></button>`)}
        <button type="button" class="gd plate-b" onClick=${() => open('Fill the plate', Plate)}><span class="mini">${['broccoli', 'rice', 'fish'].map((f) => html`<${Art} svg=${food(f, 40)} />`)}</span><b>Fill the plate</b><small>Drag food, see if it is balanced</small></button></div>
      <h3 class="sec">Only the parents know</h3><div class="rows"><${Row} ic="identification-card" tint="child" t=${`About ${app.childName}`} d=${factLine(app)} onClick=${() => open(`About ${app.childName}`, About)} /></div>
      <section class="word"><div><small>Teach ${app.childName} one Myanmar word this week</small><b lang="my">${w[0]}</b><span>${w[1]}</span><em>${w[2]}</em></div></section>
      ${c.dob && html`<p class="hint ctr">${app.childName} was born on a ${DAYS[dow(c.dob)]}. In Myanmar that day belongs to the ${BORN[dow(c.dob)]}.</p>`}
    </div>`;
}

function nextBirthday(dob, today) {
  let d = `${yearNo(today)}${dob.slice(4)}`; if (d < today) d = `${yearNo(today) + 1}${dob.slice(4)}`;
  return { date: d, days: diff(today, d) };
}
const factLine = (app) => { const n = FACTS.filter((f) => app.child[f.id]).length; return n === 0 ? 'Waiting for the parents to fill in' : n === FACTS.length ? 'Allergies, doctor, comfort and more' : `${n} of ${FACTS.length} filled in`; };

export function Diary({ date }) {
  const app = useApp();
  const day = date || app.today;
  const k = app.get(`days/${day}`)?.kid || {};
  const put = (p) => app.act([[`days/${day}`, { kid: p }]]);
  return html`<section class="diary"><h3 class="sec">${day === app.today ? 'Today' : fmt.mid(day)} with ${app.childName}</h3><div class="logs">${LOG.map((l) => html`<div><${Icon} n=${l.ic} s=${26} /><b>${l.id === 'out' ? hm((k.out || 0) * 30).replace(/ (h|min)/g, ' $1') : k[l.id] || 0}${l.id !== 'out' && html`<small>${k[l.id] === 1 && l.one ? l.one : l.unit}</small>`}</b><span>${l.t}</span><div class="pm"><button type="button" aria-label=${`Less: ${l.t}`} disabled=${!k[l.id]} onClick=${() => put({ [l.id]: Math.max(0, (k[l.id] || 0) - 1) })}><${Icon} n="b:minus" s=${16} /></button><button type="button" aria-label=${`More: ${l.t}`} onClick=${() => put({ [l.id]: Math.min(l.max, (k[l.id] || 0) + 1) })}><${Icon} n="b:plus" s=${16} /></button></div></div>`)}</div>
    <div class="mood" role="radiogroup" aria-label="Mood">${MOODS.map((m) => html`<button type="button" role="radio" aria-checked=${k.mood === m.id} class=${k.mood === m.id ? 'on' : ''} onClick=${() => put({ mood: k.mood === m.id ? null : m.id })}><${Icon} n=${m.ic} s=${26} />${m.t}</button>`)}</div>
    <div class="nap"><span><b>Nap</b><small>${k.nap ? `${k.nap} minutes` : 'Not yet'}</small></span><div class="pm"><button type="button" aria-label="Nap 15 minutes less" disabled=${!k.nap} onClick=${() => put({ nap: Math.max(0, (k.nap || 0) - 15) })}><${Icon} n="b:minus" s=${16} /></button><button type="button" aria-label="Nap 15 minutes more" onClick=${() => put({ nap: Math.min(180, (k.nap || 30) + 15) })}><${Icon} n="b:plus" s=${16} /></button></div></div></section>`;
}

export function Guide({ id }) {
  const app = useApp();
  const g = GUIDES.find((x) => x.id === id);
  const words = [g.line, ...(g.steps || []).flat(), ...g.points.flat(), ...(g.care || [])].map(app.f).join('. ');
  return html`<div class="body guide"><div class=${'guide-h t-' + g.tint}><${Icon} n=${g.ic} s=${72} /><p>${app.f(g.line)}</p></div>
    <div class="btn-row"><${Speak} text=${words} label="Read this aloud" /><${LinkBtn} k="soft" ic="translate" href=${gTranslate(words)}>Read in Burmese<//></div>
    ${g.plate && html`<${PlateShow} /><${Btn} k="main wide" onClick=${() => app.push({ t: 'Fill the plate', c: Plate, back: g.t })}>Fill a plate yourself<//>`}
    ${g.steps && html`<ol class="four">${g.steps.map(([a, b], i) => html`<li><i>${i + 1}</i><b>${a}</b><p>${app.f(b)}</p></li>`)}</ol>`}
    <div class="pts">${g.points.map(([a, b]) => html`<article><h4>${app.f(a)}</h4><p>${app.f(b)}</p></article>`)}</div>
    ${g.ideas && html`<h3 class="sec">Ideas to try</h3><div class="chips ideas">${g.ideas.map((x) => html`<span>${x}</span>`)}</div>`}
    ${g.care && html`<h3 class="sec">Take care</h3><ul class="dots care">${g.care.map((x) => html`<li>${app.f(x)}</li>`)}</ul>`}
    ${g.say && html`<h3 class="sec">You can say</h3><ul class="says">${g.say.map((x) => html`<li><span>${app.f(x)}</span><${Speak} text=${app.f(x)} /></li>`)}</ul>`}
    <p class="hint">General guidance from ${SOURCES[0].split(':')[0]}, MOH, KKH, WHO and MOM. The parents and the doctor decide.</p></div>`;
}

const Wedge = ({ k, on, children }) => html`<div class=${`wd w-${k} ${on ? 'on' : ''}`}>${children}</div>`;
function PlateShow() {
  return html`<div class="plate show" role="img" aria-label="A plate: half vegetables and fruit, one quarter grains, one quarter protein"><${Wedge} k="veg"><b>Half</b>vegetables and fruit<//><${Wedge} k="grain"><b>Quarter</b>rice, noodles, bread<//><${Wedge} k="meat"><b>Quarter</b>fish, egg, tofu, chicken<//></div>`;
}

export function Plate() {
  const app = useApp();
  const [on, setOn] = useState([]);
  const used = new Set(on.map((x) => x.id));
  const count = (g) => on.filter((x) => x.g === g).length;
  const add = (id) => { const f = PLATE.find((x) => x.id === id); if (f && !used.has(id) && count(f.g) < (f.g === 'veg' ? 4 : 2)) setOn([...on, f]); };
  const dnd = useDrag({ root: app.root, scroller: app.scroller, axis: 'zone', press: false, onDrop: (id, t) => { if (t.zone === 'plate') add(id); else if (t.zone === 'tray') setOn((o) => o.filter((x) => x.id !== id)); } });
  const v = count('veg'); const g = count('grain'); const m = count('meat');
  const ok = v >= 2 && g >= 1 && m >= 1 && g + m <= v + 1;
  const tip = !on.length ? 'Drag food to the plate, or tap it.' : v < 2 ? 'Good start. Add more vegetables or fruit, two kinds at least.' : !g ? 'Now one kind of rice, noodles or bread.' : !m ? 'One more: fish, egg, tofu or chicken.' : !ok ? 'A bit less rice or meat, a bit more green.' : 'A beautiful, balanced plate.';
  return html`<div class="body plate-g"><p class=${'plate-tip ' + (ok ? 'ok' : '')} role="status">${ok && html`<${Art} svg=${flower(26)} />`}${tip}</p>
    <div class=${'plate ' + (dnd.drag ? 'aim' : '')} data-zone="plate"><${Wedge} k="veg" on=${v >= 2}>${!v && html`<b>Half</b>vegetables and fruit`}<div class="in-w">${on.filter((x) => x.g === 'veg').map((x) => html`<button type="button" aria-label=${`Take off ${x.t}`} onClick=${() => setOn(on.filter((y) => y.id !== x.id))}><${Art} svg=${food(x.id, 54)} /></button>`)}</div><//>
      <${Wedge} k="grain" on=${g >= 1}>${!g && html`<b>Quarter</b>grains`}<div class="in-w">${on.filter((x) => x.g === 'grain').map((x) => html`<button type="button" aria-label=${`Take off ${x.t}`} onClick=${() => setOn(on.filter((y) => y.id !== x.id))}><${Art} svg=${food(x.id, 46)} /></button>`)}</div><//>
      <${Wedge} k="meat" on=${m >= 1}>${!m && html`<b>Quarter</b>protein`}<div class="in-w">${on.filter((x) => x.g === 'meat').map((x) => html`<button type="button" aria-label=${`Take off ${x.t}`} onClick=${() => setOn(on.filter((y) => y.id !== x.id))}><${Art} svg=${food(x.id, 46)} /></button>`)}</div><//></div>
    <div class="tray" data-zone="tray">${PLATE.map((f) => html`<button type="button" class=${used.has(f.id) ? 'off' : ''} disabled=${used.has(f.id)} key=${f.id} ...${dnd.grip(f.id)} onClick=${() => !dnd.wasDrag() && add(f.id)}><${Art} svg=${food(f.id, 46)} /><span>${f.t}</span></button>`)}</div>
    <div class="btn-row"><${Btn} k="soft" onClick=${() => setOn([])}>Start again<//>${ok && html`<${Btn} k="soft" ic="paper-plane-tilt" onClick=${() => app.sheet((c) => html`<${TellFamily} close=${c} start=${`Idea for ${app.childName}’s lunch: ${on.map((x) => x.t.toLowerCase()).join(', ')}. Is that OK?`} />`)}>Ask the family<//>`}</div></div>`;
}

export function Aid() {
  const app = useApp();
  const home = app.home;
  const [id, setId] = useState('');
  const a = AID.find((x) => x.id === id);
  const addr = [home.address, home.landmark && `Near ${home.landmark}`].filter(Boolean).join('. ');
  return html`<div class="body aid"><a class="call" href="tel:995"><${Icon} n="ambulance" s=${40} /><span><b>995</b>Ambulance, free to call</span></a>
    <div class="aid-t" role="tablist" aria-label="What happened">${AID.map((x) => html`<button type="button" role="tab" aria-selected=${id === x.id} class=${id === x.id ? 'on' : ''} onClick=${() => setId(id === x.id ? '' : x.id)}><${Icon} n=${x.ic} s=${30} /><b>${x.t}</b><${My}>${x.my}<//></button>`)}</div>
    ${a ? html`<section class="aid-s"><div class="aid-h"><h2>${a.t}</h2><${Speak} text=${[a.t, app.f(a.sign), ...a.steps.flat().map(app.f), app.f(a.note)].join('. ')} label="Read aloud" /></div><p>${app.f(a.sign)}</p><ol>${a.steps.map(([t, d], i) => html`<li><i>${i + 1}</i><div><b>${app.f(t)}</b><p>${app.f(d)}</p></div></li>`)}</ol><div class="soft-note warn"><${Icon} n="info" s=${26} /><p>${app.f(a.note)}</p></div></section>` : html`<p class="hint ctr">Tap what happened. Each has a few short steps.</p>`}
    <h3 class="sec">What to say to 995</h3><div class="card"><ol class="say9">${CALL995.map((x) => html`<li>${app.f(x).replace('{problem}', a ? a.t.toLowerCase() : 'what happened')}</li>`)}</ol><p class=${'addr ' + (addr ? '' : 'blank')}><small>Our address</small>${addr || 'The family has not written it yet.'}</p></div>
    <h3 class="sec">Then call</h3><div class="rows">${(home.family || []).filter((p) => p).map((p) => (p.phone ? html`<a class="row" href=${'tel:' + p.phone.replace(/[^\d+]/g, '')}><${Tile} n="phone-call" tint="home" s=${38} /><span class="row-t"><b>${p.call}</b><small>${p.phone}</small></span></a>` : html`<div class="row"><${Tile} n="phone" tint="clean" s=${38} /><span class="row-t"><b>${p.call}</b><small>Phone number not written yet</small></span></div>`))}</div>
    <p class="hint">${SOURCES[2]}. ${SOURCES[3]}. This page helps until help arrives. It is not a doctor.</p></div>`;
}

export function About() {
  const app = useApp();
  const c = app.child;
  const ask = (f) => app.sheet((x) => html`<${TellFamily} close=${x} start=${`Could you please write ${app.childName}’s ${app.f(f.t).toLowerCase()} in the app? I want to be careful.`} />`);
  const edit = app.side === 'fam';
  return html`<div class="body"><p class="lead">${edit ? `${app.name} sees this page. Blank lines show as “not written yet”, never as a guess.` : 'The parents write this page. If a line is empty, please ask, do not guess.'}</p>
    <div class="facts">${FACTS.map((f) => html`<div class=${f.top ? 'top' : ''}><${Icon} n=${f.ic} s=${26} /><span><b>${app.f(f.t)}</b>${edit ? html`<input id=${'fact-' + f.id} aria-label=${app.f(f.t)} value=${c[f.id] || ''} placeholder=${app.f(f.hint) || 'Write here'} onChange=${(e) => app.act([['plan/child', { [f.id]: e.target.value.trim() }]], { msg: 'Saved.' })} />` : c[f.id] ? html`<p>${c[f.id]}</p>` : html`<p class="blank">Not written yet</p>`}</span>${!edit && !c[f.id] && html`<button type="button" class="tx" onClick=${() => ask(f)}>Ask</button>`}</div>`)}</div></div>`;
}
