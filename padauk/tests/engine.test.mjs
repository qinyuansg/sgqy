import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/dates.js';
import * as P from '../js/plan.js';
import * as Y from '../js/data/year2027.js';
import { TASKS } from '../js/data/tasks.js';
import { memoryStore, merge } from '../js/store.js';
import { demoSeed, demoAt, DEMO_DAY, DEMO_TIMES } from '../js/demo.js';
import { workStats, sleepStats, teaLatest, weekLoad, suggestions } from '../js/insights.js';

const child = { name: 'Mia', dob: '2023-06-10' };
const fresh = () => { const docs = { 'plan/home': { restDow: 0, name: 'A' } }; return { docs, get: (p) => docs[p], put: (ps) => { for (const [p, v] of ps) docs[p] = merge(docs[p], v); } }; };

test('2027 has 365 days, starts on a Friday and lists 11 gazetted holidays plus one in lieu', () => {
  const days = Y.yearDays();
  assert.equal(days.length, 365);
  assert.equal(D.dow('2027-01-01'), 5);
  assert.equal(Object.values(Y.HOLIDAYS).filter((h) => !h.lieu).length, 11);
  assert.equal(Y.HOLIDAYS['2027-02-08'].lieu, true);
  for (const d of days) assert.ok(Y.myanmar(d), d);
});

test('every full-moon festival sits on a computed full moon', () => {
  for (const [d, m] of Object.entries(Y.MM_DAYS)) if (m.name.startsWith('Full moon')) assert.equal(Y.myanmar(d).phase, 'full', d);
});

test('weeks, ages and midnight sleep are counted right', () => {
  assert.equal(D.weekId('2027-01-01'), '2026-W53');
  assert.equal(D.weekId('2027-01-04'), '2027-W01');
  assert.equal(D.ageWords('2023-06-10', '2027-01-21'), '3 years 7 months');
  assert.equal(D.ageWords('2023-06-10', '2027-06-10'), '4 years');
  assert.equal(D.between('2027-01-20T23:20', '2027-01-21T05:45'), 385);
  assert.equal(D.between('2027-01-21T00:05', '2027-01-21T05:45'), 340);
  assert.equal(D.yangon('08:00'), '06:30');
  assert.equal(D.yangon('01:00'), '23:30');
  assert.deepEqual(D.sgNow(new Date('2026-12-31T17:30:00Z')), { date: '2027-01-01', time: '01:30' });
});

test('every day of the year has a plan, rest days are empty, no id appears twice', () => {
  const { get } = fresh();
  for (const d of Y.yearDays()) {
    const day = P.buildDay(d, get);
    if (D.dow(d) === 0) { assert.equal(day.items.length, 0); assert.ok(day.rest); continue; }
    assert.ok(day.items.length >= 12 && day.items.length <= 17, `${d} has ${day.items.length}`);
    assert.equal(new Set(day.items.map((i) => i.key)).size, day.items.length);
  }
});

test('ticking, undoing and the saved day total agree', () => {
  const h = fresh(); const d = '2027-02-02';
  const n = P.buildDay(d, h.get).count.n;
  h.put(P.setDone(d, 'mop', '11:10', h.get));
  assert.deepEqual(h.docs[`days/${d}`].sum, { n, d: 1, m: 0, x: 0 });
  const item = P.buildDay(d, h.get).items.find((i) => i.key === 'mop');
  assert.equal(item.doneAt, '11:10');
  h.put(P.setOpen(d, item, h.get));
  assert.deepEqual(h.docs[`days/${d}`].sum, { n, d: 0, m: 0, x: 0 });
});

test('moving a job puts it on the other day, moving again keeps its origin, undo takes it back', () => {
  const h = fresh();
  const mop = P.buildDay('2027-02-02', h.get).items.find((i) => i.id === 'mop');
  h.put(P.setMoved('2027-02-02', mop, '2027-02-03', 'rain', '', h.get));
  let there = P.buildDay('2027-02-03', h.get).items.find((i) => i.id === 'mop');
  assert.equal(there.from, '2027-02-02');
  h.put(P.setMoved('2027-02-03', there, '2027-02-04', 'time', '', h.get));
  const last = P.buildDay('2027-02-04', h.get).items.find((i) => i.id === 'mop');
  assert.equal(last.from, '2027-02-02');
  there = P.buildDay('2027-02-03', h.get).items.find((i) => i.id === 'mop');
  assert.equal(there.s, 'moved');
  h.put(P.setOpen('2027-02-03', there, h.get));
  assert.equal(P.buildDay('2027-02-04', h.get).items.some((i) => i.id === 'mop'), false);
  assert.equal(P.buildDay('2027-02-03', h.get).items.find((i) => i.id === 'mop').s, 'open');
});

test('a family request can move with its own words', () => {
  const h = fresh();
  h.docs['asks/2027-02-03'] = { a: { q1: { t: 'Post a letter', at: '10:00', min: 15, p: 2 } } };
  const it = P.buildDay('2027-02-03', h.get).items.find((i) => i.key === 'q1');
  h.put(P.setMoved('2027-02-03', it, '2027-02-04', 'rain', '', h.get));
  assert.equal(P.buildDay('2027-02-04', h.get).items.find((i) => i.id === 'q1').t, 'Post a letter');
});

test('dragging keeps the order asked for, in every position', () => {
  const h = fresh(); const d = '2027-02-02';
  const day = P.buildDay(d, h.get);
  const mop = day.items.find((i) => i.id === 'mop');
  for (const s of day.slots) {
    const list = s.items.filter((i) => i.key !== 'mop');
    for (const before of [...list.map((i) => i.key), null]) {
      const g = fresh(); g.put(P.placeBetween(d, mop, s.id, before, day));
      const after = P.buildDay(d, g.get).slots.find((x) => x.id === s.id).items.map((i) => i.key);
      const want = list.map((i) => i.key); want.splice(before ? want.indexOf(before) : want.length, 0, 'mop');
      assert.deepEqual(after, want, `${s.id} before ${before}`);
    }
  }
});

test('a lighter day keeps meals and child care, and never moves work to a rest day', () => {
  const h = fresh(); const d = '2027-02-05'; // Friday before Chinese New Year
  const picks = P.lighter(d, { id: 'unwell', keep: 1, why: 'unwell' }, h.get);
  assert.ok(picks.length >= 4);
  for (const x of picks) { assert.notEqual(x.item.p, 1); if (x.act === 'move') assert.notEqual(D.dow(x.to), 0); }
  h.put(P.applyLighter(d, { id: 'unwell', why: 'unwell' }, picks, 'hi', '08:00', h.get));
  const left = P.buildDay(d, h.get).items.filter((i) => i.s === 'open');
  assert.ok(left.every((i) => i.p === 1 || ['snack', 'kitchen'].includes(i.id)));
  for (const x of picks.filter((p) => p.act === 'move')) assert.ok(P.buildDay(x.to, h.get).items.some((i) => i.id === x.item.id && i.from === d));
});

test('sort my day never overlaps two jobs and keeps her breaks free', () => {
  const { get } = fresh();
  for (const d of Y.yearDays().filter((x) => D.dow(x) !== 0)) {
    const day = P.buildDay(d, get);
    const r = P.sortDay(day, '06:30');
    const busy = [...r.placed.map((p) => [D.mins(p.at), D.mins(p.at) + p.item.min, p.item.id])];
    for (const i of day.items) if (i.fixed) busy.push([D.mins(i.at), D.mins(i.at) + i.min, i.id]);
    for (const s of day.slots) for (const b of s.breaks) busy.push([D.mins(b.at), D.mins(b.to), b.id]);
    busy.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < busy.length; i++) {
      const both = [busy[i - 1][2], busy[i][2]];
      const placed = r.placed.some((p) => both.includes(p.item.id));
      if (placed) assert.ok(busy[i][0] >= busy[i - 1][1], `${d}: ${both.join(' and ')} overlap`);
    }
  }
});

test('rest day can move by agreement', () => {
  const h = fresh();
  h.docs['plan/off'] = { '2027-01-24': 'work', '2027-01-25': 'rest' };
  assert.ok(P.buildDay('2027-01-24', h.get).items.length > 10);
  assert.equal(P.buildDay('2027-01-25', h.get).items.length, 0);
});

test('family changes: weekday, off switch, extra job', () => {
  const h = fresh();
  h.docs['plan/tasks'] = { ov: { mop: { w: [3] }, toys: { off: true }, school: { off: false } }, add: { x1: { t: 'Feed the fish', rule: { d: 1 }, at: '07:30', min: 5, p: 3 } } };
  assert.equal(P.buildDay('2027-02-02', h.get).items.some((i) => i.id === 'mop'), false);
  assert.ok(P.buildDay('2027-02-03', h.get).items.some((i) => i.id === 'mop'));
  assert.equal(P.buildDay('2027-01-23', h.get).items.some((i) => i.id === 'toys'), false);
  assert.ok(P.buildDay('2027-02-02', h.get).items.some((i) => i.id === 'school'));
  assert.ok(P.buildDay('2027-02-02', h.get).items.some((i) => i.id === 'x1'));
});

test('sample home: history is complete and the numbers agree with each other', () => {
  const docs = demoSeed(child); const get = (p) => docs[p];
  const list = (c) => Object.entries(docs).filter(([p]) => p.startsWith(c + '/')).map(([p, v]) => [p.split('/')[1], v]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const d of D.range('2027-01-01', '2027-01-20')) {
    const day = P.buildDay(d, get);
    assert.equal(day.count.o, 0, `${d} has open jobs`);
    if (!day.rest) assert.deepEqual(docs[`days/${d}`].sum, P.summary(day), d);
  }
  const w = workStats(DEMO_DAY, 21, get);
  assert.equal(w.tot.n, w.tot.d + w.tot.m + w.tot.x);
  assert.ok(w.rate > 88 && w.rate < 100, String(w.rate));
  assert.equal(w.told, 100);
  const s = sleepStats(DEMO_DAY, 7, get);
  assert.equal(s.count, 7);
  assert.ok(teaLatest(get, list).avg > 4);
  assert.equal(weekLoad(DEMO_DAY, get).length, 7);
  assert.ok(suggestions(DEMO_DAY, get, list, 'Mia').length >= 3);
  for (const { t } of DEMO_TIMES) {
    const at = demoAt(docs, t); const day = P.buildDay(DEMO_DAY, (p) => at[p]);
    assert.ok(day.count.n <= 17, `${t}: ${day.count.n}`);
  }
});

test('library: every job has steps, a picture of "good" and a safety line', () => {
  for (const t of TASKS) { assert.ok(t.steps.length >= 3, t.id); assert.ok(t.good && t.safe && t.my, t.id); }
});

test('store merges fields from both sides', () => {
  const s = memoryStore({ 'days/2027-02-02': { t: { a: { s: 'open' } } } });
  s.patch('days/2027-02-02', { t: { a: { s: 'done' } } });
  s.patch('days/2027-02-02', { kid: { water: 2 } });
  assert.deepEqual(s.get('days/2027-02-02'), { t: { a: { s: 'done' } }, kid: { water: 2 } });
});

test('the evening message reads like a person wrote it', () => {
  const docs = demoAt(demoSeed({ name: 'Mia', dob: '2023-06-10', she: 'she' }), '22:05');
  const day = P.buildDay(DEMO_DAY, (p) => docs[p]);
  const text = P.dayMessage(day, { me: 'Thida', family: ['Ma’am', 'Sir'], child: 'Mia', buy: ['Papaya', 'Fresh milk'] });
  assert.match(text, /^Good evening, Ma’am and Sir\.\n\nAll \d+ jobs are done today\.\n/);
  assert.match(text, /New Year cleaning/); // names keep their capitals
  assert.match(text, /Mia napped 1 h 15 min, played outside for 2 h and read 3 books\./);
  assert.match(text, /To buy: papaya and fresh milk\.\n\nGood night,\nThida$/);
  assert.doesNotMatch(text, /\{|undefined|null/);
});

test('a busy morning: old jobs wait in "earlier", and one tap ticks them all', () => {
  const s = memoryStore({ 'plan/home': { started: '2027-03-01', startedAt: '07:00', name: 'Aye', restDow: 0 } });
  const day = P.buildDay('2027-03-02', s.get);
  const now = P.nowNext(day, '11:20');
  assert.ok(now.earlier.length >= 3, 'breakfast and the early jobs are old by now');
  assert.ok(now.earlier.every((i) => i.k < 660) && D.mins(now.next.at) >= 540);
  for (const [p, v] of P.setDoneAll('2027-03-02', now.earlier.map((i) => i.key), s.get)) s.patch(p, v);
  const after = P.buildDay('2027-03-02', s.get);
  assert.equal(after.count.d, now.earlier.length);
  assert.ok(after.items.filter((i) => i.s === 'done').every((i) => i.doneAt === ''), 'no invented clock times');
  assert.deepEqual(s.get('days/2027-03-02').sum, P.summary(after));
  assert.equal(P.nowNext(after, '11:20').earlier.length, 0);
});

test('the plan starts at the minute the home is set up', () => {
  const s = memoryStore({ 'plan/home': { started: '2027-03-02', startedAt: '15:00', name: 'Aye', restDow: 0 } });
  assert.equal(P.buildDay('2027-03-01', s.get).count.n, 0);
  assert.equal(P.buildDay('2027-03-01', s.get).before, true);
  const first = P.buildDay('2027-03-02', s.get);
  assert.ok(first.count.n > 0 && first.items.every((i) => D.mins(i.at) >= 14 * 60 + 45));
  assert.ok(P.buildDay('2027-03-03', s.get).count.n > first.count.n);
});

