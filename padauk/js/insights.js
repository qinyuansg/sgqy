// Numbers for "My record" on her side and "Insights" on the family side.
// Both sides read the same functions, so there is never a second, hidden score.

import { buildDay, isRest, load, summary } from './plan.js';
import { add, between, diff, dow, mins, range, weekId, DAYS, hm } from './dates.js';
import { reason } from './data/tasks.js';
import { TEA } from './data/phrases.js';

export function dayRow(date, get) {
  const doc = get(`days/${date}`);
  if (!doc) return { date, rest: isRest(date, get), n: 0, d: 0, m: 0, x: 0, has: false };
  const rest = isRest(date, get);
  const sum = doc.sum || summary(buildDay(date, get));
  return { date, rest, has: true, closed: Boolean(doc.close), ...sum };
}

export function daysBack(today, n, get) {
  return range(add(today, -(n - 1)), today).map((d) => dayRow(d, get));
}

export function workStats(today, n, get) {
  const rows = daysBack(today, n, get);
  const past = rows.filter((r) => r.has && !r.rest && r.date < today && r.n);
  const tot = past.reduce((a, r) => ({ n: a.n + r.n, d: a.d + r.d, m: a.m + r.m, x: a.x + r.x }), { n: 0, d: 0, m: 0, x: 0 });
  tot.o = tot.n - tot.d - tot.m - tot.x; // no tick: maybe done, maybe not
  const why = {};
  let told = 0; let changed = 0; let own = 0;
  for (const r of past) {
    const doc = get(`days/${r.date}`) || {};
    for (const st of Object.values(doc.t || {})) {
      if (!st || (st.s !== 'moved' && st.s !== 'skip')) continue;
      changed++;
      if (st.why) { told++; why[st.why] = (why[st.why] || 0) + 1; }
    }
    own += Object.values(doc.add || {}).filter((a) => a && !a.gone).length;
  }
  return {
    rows, tot, days: past.length,
    rate: tot.n ? Math.round((tot.d / tot.n) * 100) : null,
    told: changed ? Math.round((told / changed) * 100) : null, toldN: told, changed, own,
    closed: past.length ? Math.round((past.filter((r) => r.closed).length / past.length) * 100) : null,
    why: Object.entries(why).map(([id, c]) => ({ id, n: c, t: reason(id)?.t || id, fam: reason(id)?.fam || reason(id)?.t || id, ic: reason(id)?.ic || 'info' })).sort((a, b) => b.n - a.n),
  };
}

export function sleepRows(today, n, get) {
  return range(add(today, -(n - 1)), today).map((date) => {
    const s = get(`sleep/${date}`);
    const min = s?.bed && s?.wake ? between(s.bed, s.wake) : null;
    return { date, min: min > 0 && min < 1000 ? min : null, bed: s?.bed?.slice(11) || '', wake: s?.wake?.slice(11) || '', feel: s?.feel || 0 };
  });
}

const bedMin = (t) => { const v = mins(t); return v < 720 ? v + 1440 : v; };
export function sleepStats(today, n, get) {
  const rows = sleepRows(today, n, get);
  const ok = rows.filter((r) => r.min);
  const avg = ok.length ? Math.round(ok.reduce((a, r) => a + r.min, 0) / ok.length) : null;
  const beds = ok.map((r) => bedMin(r.bed)).sort((a, b) => a - b);
  const mid = beds.length ? beds[Math.floor(beds.length / 2)] : null;
  const steady = beds.length ? Math.round((beds.filter((b) => Math.abs(b - mid) <= 30).length / beds.length) * 100) : null;
  let short = 0;
  for (let i = rows.length - 1; i >= 0; i--) { if (rows[i].min && rows[i].min < 390) short++; else if (rows[i].min) break; }
  return { rows, avg, mid, steady, count: ok.length, short, enough: ok.filter((r) => r.min >= 420).length };
}

export function teaRows(get, list) {
  return list('tea').filter(([, t]) => t?.fam && Object.keys(t.fam.r || {}).length).map(([id, t]) => ({ id, ...t }));
}
export function teaLatest(get, list) {
  const rows = teaRows(get, list);
  const last = rows.at(-1); const prev = rows.at(-2);
  if (!last) return null;
  const areas = TEA.map((a) => ({ ...a, v: last.fam.r[a.id] || 0, was: prev?.fam.r[a.id] || 0 }));
  const rated = areas.filter((a) => a.v);
  return { last, prev, areas, avg: rated.length ? rated.reduce((s, a) => s + a.v, 0) / rated.length : 0 };
}

/** Minutes of planned work for each weekday, over the next four weeks. */
export function weekLoad(today, get) {
  const out = Array.from({ length: 7 }, (_, i) => ({ dow: i, t: DAYS[i], sum: 0, n: 0, rest: false }));
  for (let i = 0; i < 28; i++) {
    const d = add(today, i);
    const o = out[dow(d)];
    if (isRest(d, get)) continue;
    o.sum += load(d, get); o.n++;
  }
  return [1, 2, 3, 4, 5, 6, 0].map((i) => ({ ...out[i], min: out[i].n ? Math.round(out[i].sum / out[i].n) : 0, rest: !out[i].n }));
}

/** What the family can do. Each line is about the plan or the home, never about blame. */
export function suggestions(today, get, list, child = 'the child') {
  const out = [];
  const w = workStats(today, 21, get);
  const s = sleepStats(today, 7, get);
  const wl = weekLoad(today, get).filter((d) => !d.rest);
  const top = [...wl].sort((a, b) => b.min - a.min)[0];
  const low = [...wl].sort((a, b) => a.min - b.min)[0];
  if (top && low && top.min - low.min >= 40) out.push({ ic: 'scales', t: `${top.t} carries the most work`, d: `About ${hm(top.min)}, against ${hm(low.min)} on ${low.t}. Moving one job would even out the week.`, go: 'plan' });
  if (s.avg && s.avg < 420) out.push({ ic: 'moon', t: `She sleeps ${hm(s.avg)} on average`, d: 'Adults do best with 7 hours or more. Could the last evening job wait until morning?', go: 'plan' });
  const r = w.why[0];
  const words = {
    rain: ['Rain changed the plan most often', 'An indoor drying rack or a fan would help on wet days.'],
    child: [`${child} needed her most often`, 'That is good care. Plan less cleaning on days when you come home late.'],
    time: ['Some days are simply too full', 'Take one job off the list, or mark it “If there is time”.'],
    item: ['Something was missing', 'Look at the shopping list together twice a week.'],
    unwell: ['She did not feel well', 'Ask how she is, and offer a doctor’s visit.'],
    unsure: ['She was not sure how', 'Show it once, side by side. Then write “our way” on the job.'],
    family: ['The family changed the plan', 'Send changes before 9 am so that she can sort her day.'],
    other: ['Plans changed for other reasons', 'Ask about it at the next tea talk.'],
  };
  if (r && words[r.id]) out.push({ ic: r.ic, t: words[r.id][0], d: words[r.id][1] });
  const kinds = list('kind').flatMap(([, k]) => Object.values(k.k || {})).filter((k) => k && !k.gone);
  const last = kinds.map((k) => k.date).sort().at(-1);
  if (!last || diff(last, today) >= 4) out.push({ ic: 'heart', t: 'Time for a thank-you', d: 'Name one thing she did well this week. It takes ten seconds.', go: 'kind' });
  if (!get(`tea/${weekId(today)}`)?.fam?.done) out.push({ ic: 'tea-bag', t: 'This week’s tea talk is open', d: 'Ten minutes, two cups of tea. What went well, what to try next.', go: 'tea' });
  return out.slice(0, 4);
}
