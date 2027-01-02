// The phone: tabs, pages that slide in, sheets, short messages, petals.
import { html, useState, useRef, useCallback, useEffect } from './lib/h.js';
import { AppCtx, Icon, Petals } from './ui.js';
import { DEFAULT_HOME } from './plan.js';
import { clock as clockFmt } from './dates.js';

export function fill(text, child) {
  if (!text || !text.includes('{')) return text || '';
  const n = child.name || 'the child';
  const w = child.she === 'she' ? ['she', 'her', 'her'] : child.she === 'he' ? ['he', 'him', 'his'] : [n, n, `${n}’s`];
  const up = (s) => s[0].toUpperCase() + s.slice(1);
  const out = text.replaceAll('{child}', n).replaceAll('{she}', w[0]).replaceAll('{her}', w[1]).replaceAll('{hers}', w[2])
    .replaceAll('{She}', up(w[0])).replaceAll('{Her}', up(w[1])).replaceAll('{Hers}', up(w[2])).replaceAll('{age}', child.ageWords || 'about 3 years old');
  return up(out);
}

const HONS = { Ma: 'Ma', Daw: 'Daw', Naw: 'Naw', Nang: 'Nang', Mi: 'Mi', none: '' };
export const fullName = (home) => `${HONS[home.hon ?? 'Ma'] ?? home.hon ?? ''} ${home.name || ''}`.trim() || 'your helper';

/** Everything a screen needs, for one side. */
export function useMakeApp({ side, store, now, demo, readonly, frame, household, extra, first }) {
  const [sheets, setSheets] = useState([]);
  const [toast, setToast] = useState(null);
  const [burst, setBurst] = useState({ n: 0 });
  const [tab, setTabRaw] = useState(first || (side === 'her' ? 'today' : 'home'));
  const [stack, setStack] = useState([]);
  const root = useRef();
  const scroller = useRef();
  const timer = useRef();
  const keep = useRef({});

  const get = store.get;
  const home = { ...DEFAULT_HOME, ...(get('plan/home') || {}) };
  const child = { name: household.child.name, dob: household.child.dob, she: household.child.she || '', ...(get('plan/child') || {}) };
  const me = get('me/profile') || {};
  const lang = me.lang || 'both';

  const say = useCallback((text, undo, k = '') => {
    clearTimeout(timer.current);
    setToast({ text, undo, k, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3400);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const app = {
    side, store, get, list: store.list, demo, readonly, frame, home, child, me, lang, household, root, scroller, tab, stack, keep, ...extra,
    today: now.date, time: now.time,
    name: fullName(home), childName: child.name || 'the child',
    f: (t) => fill(t, child),
    say,
    act(patches, opt = {}) {
      if (readonly) { say(side === 'her' ? 'This is a look at her app. Only she ticks here.' : 'You are only looking here.'); return false; }
      const before = opt.undo ? patches.map(([p]) => p).filter((p, i, a) => a.indexOf(p) === i).map((p) => [p, JSON.parse(JSON.stringify(store.get(p) || {}))]) : null;
      for (const [p, v] of patches) store.patch(p, v);
      if (opt.bloom) setBurst((b) => ({ n: b.n + 1, big: opt.bloom === 'big' }));
      if (opt.msg) say(opt.msg, before ? () => { for (const [p, old] of before) store.patch(p, undoPatch(store.get(p), old)); } : null);
      return true;
    },
    bloom: (big) => setBurst((b) => ({ n: b.n + 1, big })),
    sheet: (fn) => setSheets((s) => [...s, { fn, id: Date.now() + Math.random() }]),
    closeSheet: (id) => setSheets((s) => s.filter((x) => x.id !== id)), // by id, so one sheet can open the next
    closeAll: () => setSheets([]),
    setTab: (t) => { if (t === tab && !stack.length) scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); setStack([]); setSheets([]); setTabRaw(t); },
    push: (page) => setStack((s) => [...s, { ...page, id: Date.now() }]),
    pop: () => setStack((s) => s.slice(0, -1)),
  };
  return { app, sheets, toast, burst, setToast };
}

// Writes back old values, and nulls for fields that did not exist before.
function undoPatch(cur, old) {
  const out = {};
  for (const k of new Set([...Object.keys(cur || {}), ...Object.keys(old || {})])) {
    const a = cur?.[k]; const b = old?.[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) out[k] = undoPatch(a, b);
    else if (b === undefined) out[k] = a && typeof a === 'object' && !Array.isArray(a) ? { ...Object.fromEntries(Object.keys(a).map((x) => [x, null])), gone: true } : null;
    else out[k] = b;
  }
  return out;
}

export function Phone({ made, tabs, views, frame, dark }) {
  const { app, sheets, toast, burst, setToast } = made;
  const Tab = views[app.tab];
  const page = app.stack.at(-1);
  const night = app.tab === 'rest' && !page;
  return html`<${AppCtx.Provider} value=${app}>
    <div class=${`app ${app.side} tab-${app.tab} ${frame ? 'framed' : 'full'} ${night ? 'night' : ''} lang-${app.lang}`} style=${{ '--z': app.me.size || 1 }} ref=${app.root} data-side=${app.side}>
      ${frame && html`<div class="status" aria-hidden="true"><b>${clockFmt(app.time).replace(/ .m$/, '')}</b><i /><span><svg viewBox="0 0 18 12" width="18" height="12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg><svg viewBox="0 0 27 12" width="27" height="12"><rect x=".5" y=".5" width="22" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".45" /><rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor" /><path d="M24 4v4c1.200-.4 1.800-1.200 1.800-2S25.200 4.400 24 4Z" fill="currentColor" opacity=".5" /></svg></span></div>`}
      <div class="view" ref=${page ? null : app.scroller} key=${app.tab} inert=${Boolean(page) || sheets.length > 0}><${Tab} /></div>
      ${app.stack.map((p, i) => html`<div class=${'page ' + (p.k || '')} key=${p.id} inert=${i < app.stack.length - 1 || sheets.length > 0}>
        <div class="page-h"><button type="button" class="back" onClick=${app.pop}><${Icon} n="b:caret-left" s=${20} /><span>${p.back && p.back.length <= 6 ? p.back : 'Back'}</span></button><b>${app.f(p.t)}</b><span class="page-r" /></div>
        <div class="page-b" ref=${i === app.stack.length - 1 ? app.scroller : null}><${p.c} ...${p.p || {}} /></div></div>`)}
      <nav class="tabs" aria-label=${app.side === 'her' ? 'Her app' : 'Family app'} inert=${sheets.length > 0}>${tabs.map((t) => html`<button type="button" class=${app.tab === t.id ? 'on' : ''} aria-current=${app.tab === t.id ? 'page' : null} onClick=${() => app.setTab(t.id)}>
        <${Icon} n=${(app.tab === t.id ? 'f:' : 'r:') + t.ic} s=${26} /><span>${app.f(t.t)}</span>${t.badge?.(app) ? html`<em aria-label="new" />` : null}</button>`)}</nav>
      ${sheets.map((s) => html`<${SheetHost} key=${s.id} fn=${s.fn} close=${() => app.closeSheet(s.id)} />`)}
      <${Petals} burst=${burst} />
      <div class="toast-w" role="status" aria-live="polite">${toast && html`<div class="toast" key=${toast.id}><span>${toast.text}</span>${toast.undo && html`<button type="button" onClick=${() => { toast.undo(); setToast(null); }}>Undo</button>`}</div>`}</div>
      <${StoreNote} app=${app} />
    </div></${AppCtx.Provider}>`;
}
const SheetHost = ({ fn, close }) => fn(close);

// No internet is nobody's fault: a small line above the tabs. Only what needs a person is said on top.
function StoreNote({ app }) {
  const [read, setRead] = useState('');
  const text = (app.side === 'her' && app.store.toHer) || app.store.error;
  if (!text || text === read) return null;
  return app.store.calm ? html`<p class="calm" role="status"><${Icon} n="globe-hemisphere-east" s=${16} />${text}</p>`
    : html`<div class="err" role="alert"><p>${text}</p><button type="button" class="tx" onClick=${() => setRead(text)}>OK</button></div>`;
}
