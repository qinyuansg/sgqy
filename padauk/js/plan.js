// The planning engine: which jobs a day has, in what order, and how to make a day lighter.
// Pure functions over `get(path)`, so they run the same in the page and in the tests.

import { TASKS, BREAKS, SLOTS, slotOf } from './data/tasks.js';
import { add, dow, mins, hhmm, nthInMonth, isLastInMonth, fmt, hm, near } from './dates.js';


export const DEFAULT_HOME = { hon: 'Ma', name: '', restDow: 0, people: {} };

export function ruleHits(rule, date) {
  if (!rule) return false;
  if (rule.d) return true;
  if (rule.w) return rule.w.includes(dow(date));
  if (rule.n) return dow(date) === rule.n[1] && nthInMonth(date) === rule.n[0];
  if (rule.last !== undefined) return dow(date) === rule.last && isLastInMonth(date);
  if (rule.on) return rule.on.includes(date);
  return false;
}
export const isDaily = (t) => Boolean(t.rule?.d) || (t.rule?.w?.length || 0) >= 6;

/** The standing plan: library, the family's changes, and jobs they added. */
export function rota(get) {
  const plan = get('plan/tasks') || {};
  const ov = plan.ov || {};
  const out = [];
  for (const t of TASKS) {
    const o = ov[t.id] || {};
    const rule = o.w ? { w: o.w } : t.rule;
    out.push({ ...t, rule, at: o.at || t.at, p: o.p || t.p, min: o.min || t.min, note: o.note || '', off: o.off ?? Boolean(t.off), changed: Boolean(o.w || o.at || o.p) });
  }
  for (const [id, a] of Object.entries(plan.add || {})) {
    if (!a || a.gone) continue;
    out.push({ id, ic: 'sparkle', cat: 'ask', min: 30, p: 2, at: '10:00', steps: [], ...a, custom: true, off: Boolean(a.off) });
  }
  return out;
}

/** 'rest', 'leave', 'work' (agreed to work on a rest day) or '' for a normal day. */
export function dayKind(date, get) {
  const home = get('plan/home') || DEFAULT_HOME;
  const off = (get('plan/off') || {})[date];
  if (off === 'work' || off === 'normal') return off === 'work' ? 'work' : '';
  if (off) return off;
  return dow(date) === (home.restDow ?? 0) ? 'rest' : '';
}
export const isRest = (date, get) => { const k = dayKind(date, get); return k === 'rest' || k === 'leave'; };

const FIXED = (t) => t.p === 1 && (t.cat === 'child' || t.cat === 'cook' || t.cat === 'ask');

export function buildDay(date, get) {
  const kind = dayKind(date, get);
  const doc = get(`days/${date}`) || {};
  const state = doc.t || {};
  const rest = kind === 'rest' || kind === 'leave';
  const raw = [];
  // the plan begins the moment the home is set up, so nobody starts with a list of old jobs
  const { started, startedAt } = get('plan/home') || {};
  const before = Boolean(started && date < started);
  const late = (t) => startedAt && date === started && mins(t.at) + 15 < mins(startedAt);

  if (!rest && !before) {
    for (const t of rota(get)) if (!t.off && ruleHits(t.rule, date) && !late(t)) raw.push({ ...t, key: t.id, by: t.custom ? 'family' : 'plan', daily: isDaily(t) });
    for (const [id, a] of Object.entries((get(`asks/${date}`) || {}).a || {})) {
      if (a && !a.gone) raw.push({ ic: 'hand-heart', cat: 'ask', min: 20, p: 1, steps: [], ...a, id, key: id, by: 'family', ask: true });
    }
  }
  for (const [id, a] of Object.entries(doc.add || {})) {
    if (a && !a.gone) raw.push({ ic: 'flower', cat: 'mine', min: 20, p: 2, steps: [], ...a, id, key: id, by: 'me' });
  }
  for (const [key, m] of Object.entries(doc.in || {})) {
    if (!m || m.gone) continue;
    const lib = rota(get).find((t) => t.id === m.id);
    const src = m.c || lib;
    if (!src) continue;
    raw.push({ steps: [], ...src, id: m.id, key, by: src.custom ? 'family' : m.c?.by || 'plan', from: m.from, daily: false, at: m.at || src.at });
  }

  const items = raw.map((t) => {
    const st = state[t.key] || {};
    const at = st.at || t.at || '10:00';
    const k = Number.isFinite(st.o) ? st.o : mins(at);
    const p = st.p || t.p || 2;
    return { ...t, p, at, k, slot: slotOf(Math.max(0, Math.min(1439, k))), fixed: FIXED({ ...t, p }), s: st.s || 'open', doneAt: st.h || '', why: st.why || '', say: st.say || '', to: st.to || '', inside: st.inside || false };
  }).sort((a, b) => a.k - b.k || a.p - b.p || (a.key < b.key ? -1 : 1));

  const active = items.filter((i) => i.s !== 'moved');
  const c = {
    n: items.length,
    d: items.filter((i) => i.s === 'done').length,
    m: items.filter((i) => i.s === 'moved').length,
    x: items.filter((i) => i.s === 'skip').length,
  };
  c.o = c.n - c.d - c.m - c.x;
  return {
    date, kind, rest, before, items,
    slots: SLOTS.map((s) => ({ ...s, items: active.filter((i) => i.slot === s.id), breaks: rest ? [] : BREAKS.filter((b) => slotOf(mins(b.at)) === s.id) })),
    moved: items.filter((i) => i.s === 'moved'),
    count: c,
    minutes: active.reduce((a, i) => a + (i.s === 'skip' ? 0 : i.min || 0), 0),
    close: doc.close || null, kid: doc.kid || null, change: doc.change || null,
  };
}

const GRACE = 75; // minutes after its time before a job stops being "now"

/** What to do next: the first open job, or her own break if it is break time now. Much older jobs wait in `earlier`. */
export function nowNext(day, time) {
  const t = mins(time);
  const br = day.slots.flatMap((s) => s.breaks).find((b) => t >= mins(b.at) && t < mins(b.to));
  const open = day.items.filter((i) => i.s === 'open');
  const fresh = open.filter((i) => i.k + (i.min || 20) + GRACE >= t);
  return { br: br || null, next: fresh[0] || null, after: fresh[1] || null, left: open.length, earlier: open.filter((i) => !fresh.includes(i)) };
}

export const summary = (day) => ({ n: day.count.n, d: day.count.d, m: day.count.m, x: day.count.x });

/* ---------- changes, each returned as patches: [[path, part], ...] ---------- */

const withSum = (date, get, patches) => {
  const over = new Map(patches.map(([p, v]) => [p, v]));
  const peek = (p) => (over.has(p) ? mergeLite(get(p), over.get(p)) : get(p));
  const sum = summary(buildDay(date, peek));
  return [...patches, [`days/${date}`, { sum }]];
};
function mergeLite(a, b) {
  const o = { ...(a || {}) };
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? mergeLite(o[k], b[k]) : b[k];
  return o;
}

export const setDone = (date, key, time, get) => withSum(date, get, [[`days/${date}`, { t: { [key]: { s: 'done', h: time, why: null, say: null, to: null } } }]]);
/** Ticks for several jobs at once, after a busy time. No clock time is written, because nobody noted it. */
export const setDoneAll = (date, keys, get) => withSum(date, get, [[`days/${date}`, { t: Object.fromEntries(keys.map((k) => [k, { s: 'done', h: null, why: null, say: null, to: null }])) }]]);
export const setOpen = (date, item, get) => {
  const p = [[`days/${date}`, { t: { [item.key]: { s: 'open', h: null, why: null, say: null, to: null } } }]];
  if (item.s === 'moved' && item.to) p.push([`days/${item.to}`, { in: { [movedKey(item, date)]: { gone: true } } }]);
  return withSum(date, get, p);
};
export const setSkip = (date, key, why, say, get) => withSum(date, get, [[`days/${date}`, { t: { [key]: { s: 'skip', why, say: say || null, h: null, to: null } } }]]);

const movedKey = (item, date) => (item.key.includes('@') ? item.key : `${item.key}@${date}`);
export function setMoved(date, item, to, why, say, get) {
  // going home again: simply reopen it on the day it came from
  if (item.from && item.from === to && !item.ask && item.by !== 'me' && (get(`days/${to}`)?.t || {})[item.id]?.s === 'moved') {
    return withSum(date, get, [[`days/${to}`, { t: { [item.id]: { s: 'open', to: null, why: null, say: null } } }], [`days/${date}`, { in: { [item.key]: { gone: true } } }]]);
  }
  const own = item.ask || item.by === 'me' || item.custom;
  const c = own ? { t: item.t, my: item.my || '', ic: item.ic, cat: item.cat, min: item.min, p: item.p, at: item.at, steps: item.steps || [], good: item.good || '', safe: item.safe || '', by: item.by } : null;
  return withSum(date, get, [
    [`days/${date}`, { t: { [item.key]: { s: 'moved', to, why: why || null, say: say || null, h: null } } }],
    [`days/${to}`, { in: { [movedKey(item, date)]: { id: item.id, from: item.from || date, gone: false, ...(c ? { c } : {}) } } }],
  ]);
}

/** Put a job between two others. Returns the patch for its new place and time. */
export function placeBetween(date, item, slotId, before, day) {
  const slot = SLOTS.find((s) => s.id === slotId);
  const list = day.slots.find((s) => s.id === slotId).items.filter((i) => i.key !== item.key);
  const at = before ? list.findIndex((i) => i.key === before) : list.length;
  const prev = list[at - 1];
  const next = list[at];
  let k;
  if (prev && next) { const end = prev.k + (prev.min || 15); k = end < next.k ? end : (prev.k + next.k) / 2; }
  else if (prev) k = prev.k + Math.min(prev.min || 15, 45);
  else if (next) k = next.k - Math.min(item.min || 15, 20);
  else k = { m: 510, d: 690, a: 915, e: 1050 }[slotId];
  k = Math.max(slot.from, Math.min(slot.to - 1, k));
  const t = {};
  if (prev && next && next.k - prev.k < 0.02) {
    // two jobs share the same minute: nudge everything after this point so there is room
    k = prev.k + 0.5;
    let run = k;
    for (const i of list.slice(at)) { if (i.k > run + 0.01) break; run += 0.5; t[i.key] = { o: run }; }
  } else {
    if (next && k >= next.k) k = (Math.max(prev ? prev.k : slot.from, next.k - 1) + next.k) / 2;
    if (prev && k <= prev.k) k = prev.k + 0.01;
  }
  t[item.key] = { s: item.s === 'done' ? 'done' : 'open', o: k, at: hhmm(Math.round(k / 5) * 5) };
  return [[`days/${date}`, { t }]];
}

/* ---------- lighter day ---------- */

export const load = (date, get) => buildDay(date, get).minutes;

/** The quietest of the next days that can take this job. */
export function bestDay(item, date, get, extra = {}, span = 6) {
  let best = null;
  for (let i = 1; i <= span; i++) {
    const d = add(date, i);
    if (isRest(d, get)) continue;
    const day = buildDay(d, get);
    if (day.items.some((x) => x.id === item.id)) continue;
    const m = day.minutes + (extra[d] || 0) + i * 2;
    if (!best || m < best.m) best = { d, m };
  }
  return best?.d || null;
}

const ALWAYS = new Set(['snack', 'kitchen', 'school', 'pickup', 'pet']);

/** keep 1: only what matters most. keep 2: daily jobs stay. keep 0: rain. */
export function lighter(date, change, get) {
  const day = buildDay(date, get);
  const extra = {};
  const out = [];
  for (const i of day.items) {
    if (i.s !== 'open') continue;
    if (change.rain) {
      if (i.id === 'outside') out.push({ item: i, act: 'inside' });
      else if (i.id === 'windows') { const to = bestDay(i, date, get, extra); if (to) { extra[to] = (extra[to] || 0) + i.min; out.push({ item: i, act: 'move', to }); } }
      continue;
    }
    if (i.p === 1 || i.ask || ALWAYS.has(i.id)) continue;
    if (i.daily) { if (change.keep === 1) out.push({ item: i, act: 'skip' }); continue; }
    const to = bestDay(i, date, get, extra);
    if (to) { extra[to] = (extra[to] || 0) + i.min; out.push({ item: i, act: 'move', to }); } else out.push({ item: i, act: 'skip' });
  }
  return out;
}

export function applyLighter(date, change, picks, say, time, get) {
  const over = new Map();
  const peek = (p) => over.get(p) || get(p);
  const push = (ps) => ps.forEach(([p, v]) => over.set(p, mergeLite(peek(p), v)));
  const list = [];
  const addAll = (ps) => { push(ps); list.push(...ps); };
  for (const x of picks) {
    if (x.act === 'move') addAll(setMoved(date, x.item, x.to, change.why, '', peek));
    else if (x.act === 'skip') addAll(setSkip(date, x.item.key, change.why, '', peek));
    else addAll([[`days/${date}`, { t: { [x.item.key]: { inside: true } } }]]);
  }
  list.push([`days/${date}`, { change: { id: change.id, say, h: time, n: picks.length } }]);
  return list;
}

/* ---------- sort my day ---------- */

/** Fits the open jobs around meals, child care and her own breaks, most important first. */
export function sortDay(day, time) {
  const start = Math.max(mins(time), 390);
  const end = 1265;
  const busy = [];
  for (const i of day.items) if (i.s === 'open' && i.fixed) busy.push([mins(i.at), mins(i.at) + i.min]);
  for (const s of day.slots) for (const b of s.breaks) busy.push([mins(b.at), mins(b.to)]);
  busy.sort((a, b) => a[0] - b[0]);
  const free = [];
  let c = Math.ceil(start / 5) * 5;
  for (const [a, b] of busy) { if (a > c) free.push([c, a]); c = Math.max(c, b); }
  if (c < end) free.push([c, end]);

  const flex = day.items.filter((i) => i.s === 'open' && !i.fixed).sort((a, b) => a.p - b.p || mins(a.at) - mins(b.at));
  const placed = [];
  const over = [];
  for (const i of flex) {
    const want = mins(i.at);
    const fits = (g, from) => { const s = Math.max(g[0], from); return g[1] - s >= i.min ? s : null; };
    let hit = null;
    for (const g of free) { const s = want >= start ? fits(g, want) : fits(g, g[0]); if (s !== null) { hit = [g, s]; break; } }
    if (!hit) for (const g of free) { const s = fits(g, g[0]); if (s !== null) { hit = [g, s]; break; } }
    if (!hit) { over.push(i); continue; }
    const [g, s] = hit;
    const e = s + i.min;
    const ix = free.indexOf(g);
    free.splice(ix, 1, ...[[g[0], s], [e, g[1]]].filter(([x, y]) => y - x >= 10));
    placed.push({ item: i, at: hhmm(s) });
  }
  return { placed: placed.sort((a, b) => mins(a.at) - mins(b.at)), over };
}

export function applySort(date, plan) {
  const t = {};
  for (const { item, at } of plan.placed) t[item.key] = { o: mins(at), at };
  return [[`days/${date}`, { t }]];
}

/* ---------- words ---------- */

export const RULE_WORDS = (rule) => {
  const D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (!rule) return '';
  if (rule.d) return 'Every day';
  if (rule.w) return rule.w.length >= 7 ? 'Every day' : rule.w.length === 0 ? 'No day yet' : rule.w.map((d) => D[d].slice(0, 3)).join(', ');
  if (rule.n) return `${['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'][rule.n[0]]} ${D[rule.n[1]]} of the month`;
  if (rule.last !== undefined) return `Last ${D[rule.last]} of the month`;
  if (rule.on) return rule.on.length === 1 ? fmt.mid(rule.on[0]) : rule.on.map(fmt.short).join(', ');
  return '';
};
export const P_WORDS = { 1: 'First', 2: 'Today', 3: 'If there is time' };

const low = (t) => (/^(New Year|\{|[A-Z]{2})/.test(t) ? t : t[0].toLowerCase() + t.slice(1));
export const listWords = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

/** The evening message, written for her. She can change every word. She signs with her name alone, as people do in Myanmar. */
export function dayMessage(day, { me, family = [], child, buy = [] }) {
  const c = day.count;
  const top = c.d === 0 ? [] : [c.d === c.n ? `All ${c.n} jobs are done today.` : `${c.d} of ${c.n} jobs are done today.`];
  const extra = day.items.filter((i) => i.s === 'done' && !i.daily).map((i) => low(i.t));
  if (extra.length) top.push(`Besides the daily jobs: ${listWords(extra)}.`);
  const mv = day.moved.map((i) => `${low(i.t)} (to ${i.to ? near(i.to, day.date) : 'another day'})`);
  if (mv.length) top.push(`Moved: ${listWords(mv)}.`);
  const k = day.kid || {};
  const kid = [k.nap && `napped ${hm(k.nap)}`, k.out && `played outside for ${hm(k.out * 30)}`, k.book && `read ${k.book} book${k.book === 1 ? '' : 's'}`].filter(Boolean);
  const mid = [kid.length && `${child} ${listWords(kid)}.`, k.note].filter(Boolean);
  return [`Good evening${family.length ? `, ${listWords(family)}` : ''}.`, top.join('\n'), mid.join(' '), buy.length ? `To buy: ${listWords(buy.map(low))}.` : '', `Good night,\n${me}`]
    .filter(Boolean).join('\n\n').replaceAll('{child}', child);
}
