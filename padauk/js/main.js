// Starts the page: the sample home, or the family's real home once they have set it up.
import { html, render, useState, useEffect, useMemo, useRef } from './lib/h.js';
import household from '../household.js';
import { memoryStore, sharedStore, localStore } from './store.js';
import { Door, settle, recall, remember, forget, openStore, linkUp, newPassword, newToken, linkOf } from './door.js';
import { codeIn } from './lock.js';
import { demoSeed, demoAt, DEMO_DAY, DEMO_TIMES } from './demo.js';
import { useMakeApp, Phone, fullName } from './shell.js';
import { sgNow, clockS, mins, DAY3, DAYS, isDate, fmt } from './dates.js';
import { Icon, Art, Btn, Seg, Toggle, Sheet, AppCtx, drafts } from './ui.js';
import { mark, flower, doll } from './art.js';
import { buildDay } from './plan.js';
import { Today } from './helper/today.js';
import { Calendar } from './helper/calendar.js';
import { Child } from './helper/child.js';
import { Rest } from './helper/rest.js';
import { Me, kindList } from './helper/me.js';
import { FamToday } from './family/today.js';
import { Insights } from './family/insights.js';
import { FamPlan } from './family/plan.js';
import { FamHome } from './family/home.js';

const box = {
  get(k) { try { return localStorage.getItem('padauk:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('padauk:' + k, v); return true; } catch { return false; } },
};

const HER = {
  tabs: [{ id: 'today', t: 'Today', ic: 'sun-horizon' }, { id: 'calendar', t: 'Calendar', ic: 'calendar-blank' }, { id: 'child', t: '{child}', ic: 'baby' }, { id: 'rest', t: 'Rest', ic: 'moon-stars' },
    { id: 'me', t: 'Me', ic: 'user-circle', badge: (app) => { const k = kindList(app)[0]; return Boolean(k && k.id !== app.me.kindSeen); } }],
  views: { today: Today, calendar: Calendar, child: Child, rest: Rest, me: Me },
};
const FAM = {
  tabs: [{ id: 'home', t: 'Today', ic: 'sun-horizon' }, { id: 'insights', t: 'Insights', ic: 'chart-bar' }, { id: 'plan', t: 'Plan', ic: 'kanban' }, { id: 'house', t: 'Home', ic: 'house-line' }],
  views: { home: FamToday, insights: Insights, plan: FamPlan, house: FamHome },
};
const open = { her: null, fam: null }; // last open tab of each side, kept when the page is updated

/* ---------- one phone ---------- */

function Side({ side, store, now, demo, readonly, frame, extra }) {
  const made = useMakeApp({ side, store, now, demo, readonly, frame, household, extra, first: open[side] });
  const { app } = made;
  open[side] = app.tab;
  useEffect(() => { if (side === 'her' && !demo && !readonly && store.ready && !app.me.hello) app.sheet((c) => html`<${Hello} app=${app} close=${c} />`); }, []);
  useNudges(app, side === 'her' && !demo && !readonly);
  return html`<${Phone} made=${made} tabs=${(side === 'her' ? HER : FAM).tabs} views=${(side === 'her' ? HER : FAM).views} frame=${frame} dark=${extra.dark} />`;
}

// While the app is open: a soft line when a meal, a rest or a fixed time comes.
function useNudges(app, on) {
  const last = useRef('');
  useEffect(() => {
    if (!on || last.current === app.time) return;
    last.current = app.time;
    const day = buildDay(app.today, app.get);
    if (day.rest || day.close) return;
    const b = day.slots.flatMap((s) => s.breaks).find((x) => x.at === app.time);
    const soon = day.items.find((i) => i.fixed && i.s === 'open' && mins(i.at) - mins(app.time) === 10);
    if (b) app.say(`${app.f(b.t)}. ${b.line}`);
    else if (soon) app.say(`In 10 minutes: ${app.f(soon.t)}`);
    else if (app.time === '22:00') app.say('A good time to rest soon.');
  }, [app.time, on]);
}

function Hello({ app, close }) {
  const put = (p) => app.act([['me/profile', p]]);
  const lines = [['list-checks', 'See your day in one look. No need to remember everything.'], ['hand-heart', 'Plans change. Move a job, say why, and it is fine.'], ['moon', 'Your rest counts too. Say good night and good morning.'], ['eye', 'You always see what the family can see.']];
  return html`<${Sheet} title=${`Mingalaba, ${app.name}`} my="မင်္ဂလာပါ။ ဒီ App က မိမိအတွက်ပါ" onClose=${close} k="tall" foot=${(shut) => html`<${Btn} k="main wide" onClick=${() => { put({ hello: true }); shut(); }}>Open my day<//>`}>
    <div class="hello">${lines.map(([ic, t]) => html`<div><${Icon} n=${ic} s=${30} /><p>${t}</p></div>`)}</div>
    <h3>Language</h3><${Seg} label="Language" value=${app.me.lang || 'both'} items=${[['both', 'English + မြန်မာ'], ['en', 'English only']]} onChange=${(v) => put({ lang: v })} />
    <h3>Text size</h3><${Seg} label="Text size" value=${app.me.size || 1} items=${[[1, 'Normal'], [1.12, 'Large'], [1.24, 'Very large']]} onChange=${(v) => put({ size: v })} /><//>`;
}

/* ---------- where the data lives ---------- */

// One write at a time, and the newest value always wins.
function latest(write, onError) {
  let busy = false; let next;
  const run = async () => { if (busy || next === undefined) return; busy = true; const v = next; next = undefined; try { await write(v); } catch (e) { onError(e); } busy = false; run(); };
  return (v) => { next = v; run(); };
}
const onPhone = (where) => ({
  where,
  async get() { try { return JSON.parse(box.get('private') || '{}'); } catch { return {}; } },
  set(v, fail) { if (!box.set('private', JSON.stringify(v))) fail?.(); },
});
function privatePage(db, uid, owner, site) {
  if (!db) return onPhone(site ? 'Saved on this phone only. Please add Padauk to your home screen, so the phone keeps it.' : 'Saved on this phone only.');
  if (owner || !uid) return onPhone('This phone uses the family’s account, so this page is saved on this phone only.');
  const doc = db.doc(`data/users/${uid}/private`);
  let fail = null;
  const write = latest((v) => doc.set(v), () => fail?.());
  return {
    where: 'Saved for your own account. The family’s account cannot open it.',
    async get() { const s = await doc.get(); if (!s.exists && s.metadata?.fromCache) throw new Error('offline'); return s.exists ? { ...s.data() } : {}; },
    set(v, f) { fail = f; write(v); },
  };
}

async function connect(key) {
  const use = async (n) => { try { return (await window.claude?.use?.(n)) || null; } catch { return null; } };
  const db = window.claude?.use ? await use('db') : null;
  if (!db) return { store: key ? await openStore(key) : localStore(), owner: null, priv: privatePage(null, '', false, Boolean(key)), shared: false };
  const user = await use('user');
  const owner = (await user?.isOwner?.()) ?? false;
  const editor = (await user?.canEdit?.()) ?? owner;
  const uid = (await user?.id?.()) || '';
  const ui = await use('ui');
  return { store: sharedStore(db), owner, editor, priv: privatePage(db, uid, owner), shared: true, share: Boolean(ui) };
}

/* ---------- the page ---------- */

// draws again after every change, also after one that came in before this page was listening
const useTick = (store) => { const [, set] = useState(0); useEffect(() => { if (!store) return undefined; set(store.version); return store.subscribe((v) => set(v)); }, [store]); };
function useWidth() {
  const [w, set] = useState(innerWidth);
  useEffect(() => { const f = () => set(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return w;
}
function useDark() {
  const read = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  const [d, set] = useState(read);
  useEffect(() => {
    const f = () => set(read());
    const m = matchMedia('(prefers-color-scheme: dark)'); m.addEventListener?.('change', f);
    const o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { m.removeEventListener?.('change', f); o.disconnect(); };
  }, []);
  return d;
}
function useNow(live) {
  const [now, set] = useState(sgNow);
  useEffect(() => {
    if (!live) return undefined;
    const f = () => set((o) => { const n = sgNow(); return n.date === o.date && n.time === o.time ? o : n; });
    f(); const id = setInterval(f, 10000); document.addEventListener('visibilitychange', f);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); };
  }, [live]);
  return now;
}

function App({ was, first }) {
  const w = useWidth();
  const dark = useDark();
  const [live, setLive] = useState(null);
  const [key, setKey] = useState(first); // what the private link carried, on the website copy only
  const [time, setTime] = useState(was.time || '10:20');
  const [view, setView] = useState(was.view || (location.hash === '#family' ? 'fam' : 'her'));
  const [role, setRole] = useState(was.role || (location.hash === '#her' ? 'her' : location.hash === '#family' ? 'fam' : box.get('role')));
  const [peek, setPeek] = useState(false);
  const [setup, setSetup] = useState(Boolean(was.form));
  const [sample, setSample] = useState(false); // look at the sample again after the real start
  const seed = useMemo(() => demoSeed(household.child), []);
  const demo = useMemo(() => memoryStore(demoAt(seed, time)), []);
  const notes = useRef({});

  useEffect(() => { let on = true; connect(first).then((c) => on && setLive(c)); return () => { on = false; }; }, []);
  useTick(live?.store); useTick(demo);
  App.state = { time, view, role };

  const started = Boolean(live?.store.get('plan/home')?.started);
  const now = useNow(started && !sample);
  const knew = box.get('home') === '1' || Boolean(key?.data.g);
  useEffect(() => { if (started) box.set('home', '1'); }, [started]);
  const go = (t) => { setTime(t); demo.load(demoAt(seed, t)); };
  const change = (k, store) => { setKey(k); if (store) { live.store.close?.(); setLive({ ...live, store }); } };
  const link = key && live && {
    on: Boolean(key.data.g), url: linkOf(key),
    connect: async (token, word, say) => { const n = await linkUp(key, live.store, token, word, say); change(n.key, n.store); },
    password: async (word) => change(await newPassword(key, word)),
    renew: async (token, word, say) => { const n = await newToken(key, live.store, token, word, say); change(n.key, n.store); return n.gone; },
    out: async (sure) => { if (!sure) await live.store.flush?.(); live.store.forget?.(); forget(); box.set('role', ''); location.reload(); },
  };
  const pick = (r) => { setRole(r); setPeek(false); box.set('role', r); open.her = null; open.fam = null; };

  if (setup) return html`<${Setup} live=${live} dark=${dark} was=${was.form} onBack=${() => { App.form = null; setSetup(false); }} onDone=${() => { App.form = null; pick('fam'); open.fam = 'house'; open.link = Boolean(link && !link.on); setSample(false); setSetup(false); }} />`;

  // a phone that already knows its home waits for it instead of flashing the sample
  const here = Boolean(live) && (live.store.ready || live.store.stale); // every part has arrived
  const waiting = (started || knew) && !here;
  if (waiting && !sample) {
    return html`<main class="opening"><${Art} svg=${flower(84)} /><b>Opening your home</b>${live?.store.stale && html`<p>${live.store.error || 'This takes longer than usual. Please check the internet.'}</p><button type="button" class="tx" onClick=${() => location.reload()}>Try again</button>`}</main>`;
  }

  if (started && !sample) {
    const me = role || (live.owner ? 'fam' : null);
    if (!me) return html`<${Who} store=${live.store} onPick=${pick} />`;
    const common = { dark, priv: live.priv, switchRole: () => { setRole(null); setPeek(false); box.set('role', ''); }, lookSample: () => setSample(true) };
    const share = live.share && live.owner ? html`<claude-share hidden><button type="button" class="tx">Share</button></claude-share>` : null;
    const wide = w >= 900 && me === 'fam';
    const fam = { ...common, share, link, askLink: () => { const a = open.link; open.link = false; return a; }, showHer: wide ? null : () => setPeek(true) };
    if (wide) {
      return html`<main class="stage pair" style=${{ '--wv': 'none' }}><div class="dev"><p>Family</p><div class="device"><${Side} side="fam" store=${live.store} now=${now} frame extra=${fam} /></div></div>
        <div class="dev"><p>${fullName(live.store.get('plan/home'))}’s app, to look at</p><div class="device"><${Side} side="her" store=${live.store} now=${now} readonly frame extra=${common} /></div></div></main>`;
    }
    if (me === 'fam' && peek) return html`<main class="solo"><div class="bar"><p>${fullName(live.store.get('plan/home'))}’s app. Only she ticks here.</p><button type="button" class="go" onClick=${() => setPeek(false)}>Back</button></div><${Side} side="her" store=${live.store} now=${now} readonly extra=${common} /></main>`;
    const one = html`<${Side} key=${me} side=${me} store=${live.store} now=${now} frame=${w >= 700} extra=${me === 'fam' ? fam : common} />`;
    return w >= 700 ? html`<main class="stage solo-s"><div class="device">${one}</div></main>` : html`<main class="solo">${one}</main>`;
  }

  // the sample home
  const canStart = Boolean(live) && !started && (!live.shared || live.owner);
  const n = { date: DEMO_DAY, time };
  const start = canStart ? () => setSetup(true) : null;
  const base = { dark, startReal: start, priv: { where: '', get: async () => notes.current, set: (v) => { notes.current = v; } } };
  const Dev = ({ side, label }) => html`<div class="dev">${label && html`<p>${label}</p>`}<div class="device"><${Side} key=${side} side=${side} store=${demo} now=${n} demo frame extra=${side === 'fam' ? { ...base, showHer: w >= 1180 ? null : () => setView('her') } : base} /></div></div>`;
  // someone else's account, and no home to open yet: say what is missing
  const hint = sample || !live?.shared || live.owner ? '' : live.editor ? 'This is a sample. Your own home opens here as soon as the family starts it.' : 'This is a sample. To open your own home, ask the family to invite you as an Editor.';
  const back = sample ? html`<${Btn} onClick=${() => setSample(false)}>Back to our home<//>` : start ? html`<${Btn} onClick=${start}>Start with our own home<//>` : null;
  if (w < 700) {
    return html`<main class="solo"><div class="bar"><div class="swap" role="tablist" aria-label="Whose phone"><button type="button" role="tab" aria-selected=${view === 'her'} class=${view === 'her' ? 'on' : ''} onClick=${() => setView('her')}>Her app</button><button type="button" role="tab" aria-selected=${view === 'fam'} class=${view === 'fam' ? 'on' : ''} onClick=${() => setView('fam')}>Family</button></div>
      <select aria-label="Time in the sample day" value=${time} onChange=${(e) => go(e.target.value)}>${DEMO_TIMES.map((t) => html`<option value=${t.t}>${clockS(t.t)}</option>`)}</select>${sample ? html`<button type="button" class="go" onClick=${() => setSample(false)}>Back</button>` : start ? html`<button type="button" class="go" onClick=${start}>Start</button>` : null}</div>${hint && html`<p class="bar-n">${hint}</p>`}
      <${Side} key=${view} side=${view} store=${demo} now=${n} demo extra=${view === 'fam' ? { ...base, showHer: () => setView('her') } : base} /></main>`;
  }
  const two = w >= 1180;
  return html`<main class=${'stage ' + (two ? 'st-two' : 'st-one')}><div class="side"><div class="brand"><${Art} svg=${mark(52)} />Padauk</div>
      <h1>${two ? 'Her day, and your quiet view of it' : 'Her day, in her own hands'}</h1>
      <p>${two ? 'What she ticks on the left shows on your phone on the right.' : 'A planner that belongs to the helper. The family sees what she shares.'}</p>
      ${!two && html`<div class="swap" role="tablist" aria-label="Whose phone"><button type="button" role="tab" aria-selected=${view === 'her'} class=${view === 'her' ? 'on' : ''} onClick=${() => setView('her')}>Her app</button><button type="button" role="tab" aria-selected=${view === 'fam'} class=${view === 'fam' ? 'on' : ''} onClick=${() => setView('fam')}>Family</button></div>`}
      <h2>Move through the sample day</h2><div class="times">${DEMO_TIMES.map((t) => html`<button type="button" aria-pressed=${t.t === time} class=${t.t === time ? 'on' : ''} onClick=${() => go(t.t)}>${clockS(t.t)}</button>`)}</div>
      <h2 class="try">Things to try</h2><ul><li>Tap an empty flower to finish a job.</li><li>Hold the six dots and drag a job up, down, or to “Tomorrow”.</li><li>Open Calendar, then Week, and drag a job to another day.</li><li>On the family phone, send a thank-you.</li></ul>
      ${back}${hint && html`<p class="hintb">${hint}</p>`}<p class="note">Sample home for ${fmt.full(DEMO_DAY)}. The names, jobs and history are made up. The 2027 calendar is real.</p></div>
    ${two ? html`${Dev({ side: 'her', label: 'Her phone' })}${Dev({ side: 'fam', label: 'Your phone' })}` : Dev({ side: view })}</main>`;
}

/* ---------- first questions ---------- */

function Who({ store, onPick }) {
  const h = store.get('plan/home') || {};
  return html`<main class="who"><${Art} svg=${flower(72)} /><h1>Who uses this phone?</h1><div class="rows">
    <button type="button" class="row" onClick=${() => onPick('her')}><${Art} svg=${doll(52)} /><span class="row-t"><b>${fullName(h)}</b><small>This is my own planner</small></span><${Icon} n="b:caret-right" s=${18} /></button>
    <button type="button" class="row" onClick=${() => onPick('fam')}><${Art} svg=${mark(52)} /><span class="row-t"><b>${(h.family || []).map((p) => p.call).join(' or ') || 'The family'}</b><small>Plan, thanks and how the days go</small></span><${Icon} n="b:caret-right" s=${18} /></button></div></main>`;
}

const ORDER = [1, 2, 3, 4, 5, 6, 0];
function Setup({ live, dark, was, onBack, onDone }) {
  const c = household.child;
  const [v, setV] = useState(was || { hon: 'Ma', name: '', a: 'Ma’am', b: 'Sir', child: c.name, dob: c.dob, she: c.she || '', rest: 0, school: false });
  App.form = v;
  const put = (p) => setV((o) => ({ ...o, ...p }));
  const ok = live && v.name.trim() && v.child.trim() && isDate(v.dob);
  const save = () => {
    const s = live.store;
    const fam = [v.a, v.b].map((x) => x.trim()).filter(Boolean).map((call, i) => ({ id: i ? 'sir' : 'mam', call, phone: '' }));
    if (v.school) s.patch('plan/tasks', { ov: { school: { off: false }, pickup: { off: false }, outside: { at: '15:50' }, play: { at: '16:50', min: 35 } } });
    s.patch('plan/child', { name: v.child.trim(), dob: v.dob, she: v.she });
    const n = sgNow();
    s.patch('plan/home', { started: n.date, startedAt: n.time, hon: v.hon, name: v.name.trim(), restDow: v.rest, family: fam.length ? fam : [{ id: 'mam', call: 'Ma’am', phone: '' }] });
    onDone();
  };
  const ctx = { lang: 'both' };
  return html`<${AppCtx.Provider} value=${ctx}><main class="setup"><form class="app fam tab-house" onSubmit=${(e) => { e.preventDefault(); if (ok) save(); }}>
    <button type="button" class="back" onClick=${onBack}><${Icon} n="b:caret-left" s=${20} />Back to the sample</button>
    <h1>Our own home</h1><p class="lead">Five short questions. You can change everything later.</p>
    <section><h2>Your helper</h2><label class="fld" for="su-n"><span>Her name, as she likes to be called</span><input id="su-n" value=${v.name} autocomplete="off" onInput=${(e) => put({ name: e.target.value })} /></label>
      <span class="q">Polite word before her name</span><${Seg} label="Polite word" value=${v.hon} items=${[['Ma', 'Ma'], ['Daw', 'Daw'], ['Naw', 'Naw'], ['Nang', 'Nang'], ['Mi', 'Mi'], ['none', 'None']]} onChange=${(x) => put({ hon: x })} /><p class="hint">Ma for a young woman or a peer, Daw for someone older, Naw for Karen, Nang for Shan, Mi for Mon. Ask her which one she likes.</p></section>
    <section><h2>What she calls you</h2><div class="two"><label class="fld" for="su-a"><input id="su-a" aria-label="First person" value=${v.a} onInput=${(e) => put({ a: e.target.value })} /></label><label class="fld" for="su-b"><input id="su-b" aria-label="Second person" value=${v.b} onInput=${(e) => put({ b: e.target.value })} /></label></div></section>
    <section><h2>Your child</h2><label class="fld" for="su-c"><span>Name</span><input id="su-c" value=${v.child} onInput=${(e) => put({ child: e.target.value })} /></label><label class="fld" for="su-d"><span>Birthday</span><input id="su-d" type="date" value=${v.dob} onInput=${(e) => put({ dob: e.target.value })} /></label>
      <span class="q">How the app speaks about ${v.child || 'the child'}</span><${Seg} label="Pronoun" value=${v.she} items=${[['', 'Name only'], ['she', 'She'], ['he', 'He']]} onChange=${(x) => put({ she: x })} />
      <div class="tell-t"><span>${v.child || 'The child'} goes to preschool</span><${Toggle} on=${v.school} label="Goes to preschool" onChange=${(x) => put({ school: x })} /></div></section>
    <section><h2>Her weekly rest day</h2><div class="wd7" role="radiogroup" aria-label="Weekly rest day">${ORDER.map((d) => html`<button type="button" role="radio" aria-checked=${v.rest === d} aria-label=${DAYS[d]} class=${v.rest === d ? 'on' : ''} onClick=${() => put({ rest: d })}>${DAY3[d]}</button>`)}</div><p class="hint">Agree on it together. No jobs are planned on this day.</p></section>
    <button type="submit" class="btn main wide" disabled=${!ok}>Start</button><p class="hint ctr">${!live ? '' : household.door ? 'Next, you connect her phone.' : live.shared ? 'Saved in the private space of this page. Only people you invite can see it.' : 'Saved in this browser only. Open the page from Claude to use it on two phones.'}</p>
  </form></main><//>`;
}

/* ---------- go ---------- */

const root = document.getElementById('root');
function start(was = {}) {
  Object.assign(open, was.open || {}); Object.assign(drafts, was.drafts || {});
  const begin = (key) => { Object.assign(household.child, key?.data.c); render(html`<${App} was=${was} first=${key} />`, root); };
  if (!household.door || window.claude?.use) { begin(null); return; }
  // the website copy stays shut until the private link and the password fit
  const enter = (k) => { settle(); render(null, root); begin(k); };
  addEventListener('hashchange', () => { if (codeIn(location.href) && !recall()) location.reload(); }); // another link was opened in this window
  const known = recall();
  if (known) enter(remember(known)); else render(html`<${Door} onOpen=${(k) => enter(remember(k))} />`, root);
}
// a new version of the page opens with the same view and the same unsent words
window.claude?.hot?.snapshot?.(() => ({ ...App.state, open: { ...open }, form: App.form || null, drafts: { ...drafts } }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
