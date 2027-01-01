// Rest: say good night, say good morning, and a kind word about the hours between.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Art, My, Btn, Sheet } from '../ui.js';
import { owl } from '../art.js';
import { add, between, clock, clockS, fmt, hhmm, hm, mins, DAY3, dow, yangon } from '../dates.js';
import { sleepStats } from '../insights.js';
import { sleepWords, SLEEP_WHY, AWAKE } from '../data/phrases.js';
import { ChangeDay } from './today.js';
import { sendTalk } from './tell.js';
import { Seen } from './me.js';

// A night belongs to the morning it ends on.
export const nightId = (app) => (mins(app.time) < 300 ? app.today : add(app.today, 1));

const LATE = 450; // after 7:30 the tap comes later than the waking, so the app asks instead of guessing
export function wakeNow(app) {
  const s = app.get(`sleep/${app.today}`);
  if (mins(app.time) > LATE) { app.sheet((c) => html`<${Times} date=${app.today} close=${c} ask=${s?.bed ? 'wake' : 'both'} />`); return; }
  if (!app.act([[`sleep/${app.today}`, { wake: `${app.today}T${app.time}` }]])) return;
  if (s?.bed) app.sheet((c) => html`<${Morning} close=${c} />`);
  else app.sheet((c) => html`<${Times} date=${app.today} close=${c} ask="bed" />`);
}
const sleepNow = (app) => {
  if (app.act([[`sleep/${nightId(app)}`, { bed: `${app.today}T${app.time}`, wake: null }]], { msg: 'Good night. Phone down, eyes closed.' })) app.bloom();
};

export function Morning({ close }) {
  const app = useApp();
  const s = app.get(`sleep/${app.today}`) || {};
  const min = s.bed && s.wake ? between(s.bed, s.wake) : null;
  const w = min ? sleepWords(min) : null;
  return html`<${Sheet} title=${`Good morning, ${app.home.name}`} my="မင်္ဂလာနံနက်ခင်းပါ" onClose=${close} k="night-s" foot=${(shut) => html`<${Btn} k="gold wide" onClick=${shut}>Start my day<//>`}>
    <div class="morn"><${Art} svg=${owl(120, false)} />${min ? html`<p class="hrs">${hm(min)}</p><b>${w.t}</b><${My}>${w.my}<//><p>${app.f(w.d)}</p>` : ''}</div>
    ${w?.lighter && html`<${Btn} k="soft wide" ic="scales" onClick=${() => app.sheet((c) => html`<${ChangeDay} close=${c} first="tired" />`)}>Make today lighter<//>`}
  <//>`;
}

const Pick = ({ v, set, list }) => html`<div class="chips">${list.map((t) => html`<button type="button" class=${v === t ? 'on' : ''} aria-pressed=${v === t} onClick=${() => set(t)}>${clockS(t)}</button>`)}</div>`;

export function Times({ date, close, ask }) {
  const app = useApp();
  const s = app.get(`sleep/${date}`) || {};
  const [bed, setBed] = useState(s.bed?.slice(11) || '22:30');
  const [wake, setWake] = useState(s.wake?.slice(11) || (ask === 'bed' ? app.time : '06:00'));
  const bedDate = mins(bed) < 720 ? date : add(date, -1);
  const min = between(`${bedDate}T${bed}`, `${date}T${wake}`);
  return html`<${Sheet} title=${{ bed: 'When did you go to sleep?', wake: 'When did you wake up?', both: 'How was your night?' }[ask] || `The night to ${fmt.day(date)}`} my=${{ bed: 'ဘယ်အချိန် အိပ်သလဲ', wake: 'ဘယ်အချိန် နိုးသလဲ', both: 'ညက ဘယ်လို အိပ်ရလဲ' }[ask] || ''} onClose=${close} k="night-s" foot=${(shut) => html`<${Btn} k="gold wide" disabled=${min <= 0 || min > 960} onClick=${() => { if (app.act([[`sleep/${date}`, { bed: `${bedDate}T${bed}`, wake: `${date}T${wake}` }]], { msg: ask ? '' : `${hm(min)} noted.` })) { shut(); if (ask) app.sheet((c) => html`<${Morning} close=${c} />`); } }}>Save<//>`}>
    <p class="lead">${ask === 'wake' ? `You said good night at ${clockS(bed)}. ` : ''}A guess is fine.</p>
    ${ask !== 'wake' && html`<div class="fit"><label for="sl-bed">Went to sleep</label><input id="sl-bed" type="time" value=${bed} onChange=${(e) => e.target.value && setBed(e.target.value)} /></div><${Pick} v=${bed} set=${setBed} list=${['21:30', '22:00', '22:30', '23:00', '23:30', '00:00', '00:30']} />`}
    <div class="fit"><label for="sl-wake">Woke up</label><input id="sl-wake" type="time" value=${wake} onChange=${(e) => e.target.value && setWake(e.target.value)} /></div>${ask !== 'bed' && html`<${Pick} v=${wake} set=${setWake} list=${['05:00', '05:30', '06:00', '06:30', '07:00']} />`}
    <p class="hint">${min > 0 && min <= 960 ? `That is ${hm(min)}.` : 'Please check the two times.'}</p><//>`;
}

export function Rest() {
  const app = useApp();
  const m = mins(app.time);
  const today = app.get(`sleep/${app.today}`) || {};
  const tonight = app.get(`sleep/${nightId(app)}`) || {};
  const evening = m >= 1140 || m < 240;
  const asleep = evening ? Boolean(tonight.bed && !tonight.wake) : !today.wake && m < 720;
  const last = today.bed && today.wake ? between(today.bed, today.wake) : null;
  const st = sleepStats(app.today, 7, app.get);
  const w = last ? sleepWords(last) : null;
  const rise = 360; // ready for the first job at 6:45
  const ifNow = (rise - m + 1440) % 1440;
  const [aw, setAw] = useState('');
  const A = AWAKE.find((a) => a.id === aw);

  return html`<div class="rest"><div class="stars" aria-hidden="true" />
    <header class="rest-h"><h1>Rest</h1><${My}>အနားယူမယ်<//></header>
    <div class="rest-o"><${Art} svg=${owl(168, asleep)} /></div>
    ${evening && !tonight.bed && html`<section class="rest-c"><h2>Going to sleep?</h2><p>${ifNow >= 420 ? `If you sleep now and wake at 6, you get ${hm(ifNow)}.` : `It is ${clockS(app.time)}. Sleep now and you still get ${hm(ifNow)}.`}</p><${Btn} k="gold wide" ic="moon-stars" onClick=${() => sleepNow(app)}>Good night<//><small>In Yangon it is ${clock(yangon(app.time))}. Time for a short call home?</small></section>`}
    ${evening && tonight.bed && html`<section class="rest-c"><h2>Sleep well, ${app.home.name}</h2><p>Good night at ${clock(tonight.bed.slice(11))}. See you in the morning.</p><${My}>အိပ်မက်လှလှ မက်ပါစေ<//><${Btn} k="line wide" onClick=${() => app.sheet((c) => html`<${Times} date=${nightId(app)} close=${c} />`)}>Change the time<//></section>`}
    ${!evening && !today.wake && html`<section class="rest-c"><h2>${m < 720 ? 'Good morning' : 'How was your night?'}</h2><p>${today.bed ? `You said good night at ${clock(today.bed.slice(11))}.` : 'Tell the app when you slept. A guess is fine.'}</p><${Btn} k="gold wide" ic="sun-horizon" onClick=${() => (m < 720 ? wakeNow(app) : app.sheet((c) => html`<${Times} date=${app.today} close=${c} />`))}>${m < 720 ? 'I am awake' : 'Add my night'}<//></section>`}
    ${!evening && w && html`<section class="rest-c"><small>Last night</small><p class="hrs">${hm(last)}</p><h2>${w.t}</h2><${My}>${w.my}<//><p>${app.f(w.d)}</p>
      <ul class="tips">${w.tips.map(([t, ic]) => html`<li><${Icon} n=${ic} s=${24} />${t}</li>`)}</ul>
      ${w.lighter && html`<${Btn} k="gold wide" ic="scales" onClick=${() => app.sheet((c) => html`<${ChangeDay} close=${c} first="tired" />`)}>Make today lighter<//>`}
      <button type="button" class="tx" onClick=${() => app.sheet((c) => html`<${Times} date=${app.today} close=${c} />`)}>${clockS(today.bed.slice(11))} to ${clockS(today.wake.slice(11))}. Change</button></section>`}
    ${st.short >= 3 && !evening && html`<section class="rest-c low"><h2>${st.short} short nights in a row</h2><p>Many short nights feel like one night without sleep. It is good to talk about this. You are not complaining, you are taking care.</p></section>`}

    <section class="rest-p"><h3>Seven nights</h3><${Nights} rows=${st.rows} /><p>${st.avg ? `${hm(st.avg)} on average.` : ''} ${st.mid ? `You usually sleep at about ${clockS(hhmm(Math.round(st.mid / 5) * 5))}. The same time every night helps most.` : 'Say good night and good morning for a few days, and your pattern shows here.'}</p></section>
    <section class="rest-p"><h3>What keeps you awake?</h3><div class="chips">${AWAKE.map((a) => html`<button type="button" class=${aw === a.id ? 'on' : ''} aria-pressed=${aw === a.id} onClick=${() => setAw(aw === a.id ? '' : a.id)}><${Icon} n=${a.ic} s=${18} />${app.f(a.t)}</button>`)}</div>
      ${A ? html`<div class="aw"><p>${A.tip}</p>${A.say && html`<blockquote>${A.say}</blockquote><${Btn} k="line" ic="paper-plane-tilt" onClick=${() => { if (sendTalk(app, A.say, 'her')) setAw(''); }}>Send this to the family<//>`}</div>` : html`<p>Only you see this, unless you press Send.</p>`}</section>
    <section class="rest-p"><h3>Why sleep helps you</h3><div class="why4">${SLEEP_WHY.map((x) => html`<div><${Icon} n=${x.ic} s=${26} /><b>${x.t}</b><p>${x.d}</p></div>`)}</div></section>
    <button type="button" class="rest-f" onClick=${() => app.push({ t: 'What the family can see', c: Seen })}><${Icon} n="eye" s=${22} /><span>The family can see your sleep times, so that they can plan work kindly. See the full list.</span><${Icon} n="b:caret-right" s=${16} /></button>
  </div>`;
}

export function Nights({ rows, h = 120 }) {
  const top = 600;
  return html`<div class="nights" style=${{ height: h + 'px' }} role="img" aria-label=${rows.map((r) => `${DAY3[dow(r.date)]} ${r.min ? hm(r.min) : 'no record'}`).join(', ')}>
    <i class="line7" style=${{ bottom: `${24 + (420 / top) * (h - 44)}px` }}><span>7 h</span></i>
    ${rows.map((r) => html`<div><b>${r.min ? (r.min / 60).toFixed(1).replace('.0', '') : ''}</b><i class=${r.min ? (r.min >= 420 ? 'ok' : 'sh') : 'no'} style=${{ height: `${r.min ? (Math.min(r.min, top) / top) * (h - 44) : 4}px` }} /><small>${DAY3[dow(r.date)]}</small></div>`)}</div>`;
}
