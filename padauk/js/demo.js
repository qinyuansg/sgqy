// The sample home. Everything here is made up, except the calendar.
// It opens on Thursday 21 January 2027 so that there is a history to look at.

import { buildDay, setMoved, setSkip, summary } from './plan.js';
import { merge } from './store.js';
import { add, hhmm, mins, range } from './dates.js';

export const DEMO_DAY = '2027-01-21';
export const DEMO_TIMES = [
  { t: '06:10', n: 'Early' }, { t: '10:20', n: 'Morning' }, { t: '13:10', n: 'Nap time' }, { t: '17:45', n: 'Dinner' }, { t: '22:05', n: 'Night' },
];

// small repeatable random numbers
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

export function demoSeed(child) {
  const docs = {
    'plan/home': {
      started: '2027-01-01', hon: 'Ma', name: 'Thida', restDow: 0,
      family: [{ id: 'mam', call: 'Ma’am', phone: '' }, { id: 'sir', call: 'Sir', phone: '' }],
      address: '', landmark: '',
    },
    'plan/child': { name: child.name, dob: child.dob, she: child.she || '' },
    'plan/tasks': { ov: { breakfast: { note: 'Sir leaves at 7:30 on weekdays. Coffee first, please.' }, laundry: { note: 'Use the gentle wash for {child}’s dresses.' }, dust: { note: 'The blue cloth is for glass. The yellow one is for wood.' } }, add: {} },
    'plan/off': {},
    'me/profile': {
      lang: 'both', size: 1, faith: 'bud',
      dates: {
        med: { t: 'Medical check', date: '2027-03-12', ic: 'heartbeat' },
        leave: { t: 'Home leave starts', date: '2027-04-10', ic: 'airplane-tilt' },
        pay: { t: 'Salary day', date: '2027-01-31', ic: 'money', every: 'month' },
      },
    },
    'shop/list': {
      i: {
        a1: { t: 'Brown rice, 5 kg', by: 'her', at: '2027-01-20T19:40' }, a2: { t: 'Fresh milk', by: 'fam', at: '2027-01-20T21:10' },
        a3: { t: 'Papaya', by: 'her', at: '2027-01-21T08:05' }, a4: { t: 'Washing powder', by: 'her', at: '2027-01-19T10:30', done: true },
      },
    },
    'talk/2027-01': {
      m: {
        t1: { from: 'her', at: '2027-01-12T10:05', text: 'It is raining, so {child} plays inside today. Clothes are drying indoors.', k: 'plan' },
        t2: { from: 'fam', at: '2027-01-12T10:31', text: 'Good idea. Thank you, Ma Thida.' },
        t3: { from: 'her', at: '2027-01-20T19:41', text: 'We are almost out of brown rice. Shall I buy it?', k: 'shop' },
        t4: { from: 'fam', at: '2027-01-20T21:12', text: 'Yes please, and fresh milk too. Grandma is coming tomorrow!' },
      },
    },
    'kind/2027-01': {
      k: {
        k1: { date: '2027-01-06', at: '19:50', text: 'The fish soup was so good. Everyone asked for more.', who: 'Ma’am' },
        k2: { date: '2027-01-12', at: '20:15', text: '{child} showed us the frog game. Thank you for making a rainy day fun.', who: 'Sir' },
        k3: { date: '2027-01-16', at: '18:20', text: 'The bathroom really shines.', who: 'Ma’am', tip: 'Small tip: towels can go in the warm wash.' },
        k4: { date: '2027-01-20', at: '21:13', text: 'You told us early about the rice. That helps so much.', who: 'Ma’am' },
      },
    },
    'asks/2027-01-21': { a: { q1: { t: 'Set the table for six', my: '', at: '18:35', min: 10, p: 1, ic: 'hand-heart', note: 'Grandma and Grandpa are coming for dinner.', at0: '2027-01-20' } } },
    'asks/2027-01-23': { a: { q2: { t: 'Wrap a small gift with {child}', my: '', at: '16:20', min: 20, p: 2, ic: 'gift', note: 'For a birthday party on Sunday. Paper is in the top drawer.' } } },
    'tea/2027-W01': { date: '2027-01-09', fam: { done: true, r: { cook: 4, clean: 4, wash: 3, child: 5, talk: 3 }, good: '{child} is so happy with you.', try: 'Tell us early when something runs out.' }, her: { done: true, r: { clear: 3, rest: 3, home: 4 }, wish: 'I want to learn two Singapore dishes.' } },
    'tea/2027-W02': { date: '2027-01-16', fam: { done: true, r: { cook: 4, clean: 4, wash: 4, child: 5, talk: 4 }, good: 'Great chicken rice! Your notes are clear and early.', try: 'Collars: iron the inside first.' }, her: { done: true, r: { clear: 4, rest: 3, home: 4 }, wish: 'May I sleep a little earlier on Wednesdays?' } },
  };
  const get = (p) => docs[p];
  const put = (ps) => { for (const [p, v] of ps) docs[p] = merge(docs[p], v); };

  // history: most jobs are done, a few are moved with a reason
  const changes = {
    '2027-01-05': [['mop', 'move', '2027-01-06', 'child']],
    '2027-01-08': [['deepkitchen', 'move', '2027-01-09', 'time']],
    '2027-01-12': [['mop', 'move', '2027-01-13', 'rain'], ['windows', 'move', '2027-01-14', 'rain']],
    '2027-01-13': [['dust', 'skip', '', 'time']],
    '2027-01-15': [['tidy', 'skip', '', 'unwell'], ['deepkitchen', 'move', '2027-01-16', 'unwell'], ['mop', 'move', '2027-01-18', 'unwell']],
    '2027-01-16': [['toys', 'move', '2027-01-18', 'time']],
    '2027-01-19': [['cny1', 'move', '2027-01-20', 'child'], ['bathrooms', 'move', '2027-01-20', 'child']],
    '2027-01-20': [['dust', 'move', '2027-01-21', 'rain']],
  };
  const r = rng(20270121);
  for (const date of range('2027-01-01', '2027-01-20')) {
    for (const [id, act, to, why] of changes[date] || []) {
      const item = buildDay(date, get).items.find((i) => i.id === id);
      if (!item) continue;
      put(act === 'move' ? setMoved(date, item, to, why, '', get) : setSkip(date, item.key, why, '', get));
    }
    const t = {};
    const day = buildDay(date, get);
    for (const i of day.items) if (i.s === 'open') t[i.key] = { s: 'done', h: hhmm(mins(i.at) + i.min + Math.round(r() * 14) - 4) };
    if (day.items.length) {
      put([[`days/${date}`, { t, close: { h: hhmm(1258 + Math.round(r() * 20)), send: true }, kid: { water: 4 + Math.round(r() * 2), veg: 3 + Math.round(r() * 2), out: date === '2027-01-12' || date === '2027-01-20' ? 1 : 3 + Math.round(r() * 2), book: 2 + Math.round(r() * 2), nap: 55 + Math.round(r() * 7) * 5, mood: r() > 0.25 ? 'sun' : 'ok' } }]]);
    } else put([[`days/${date}`, { rest: true }]]);
    put([[`days/${date}`, { sum: summary(buildDay(date, get)) }]]);
  }

  // sleep: wake date -> bed time and minutes
  const nights = {
    '2027-01-02': ['22:20', 455], '2027-01-03': ['22:40', 520], '2027-01-04': ['22:15', 455], '2027-01-05': ['22:30', 440], '2027-01-06': ['22:25', 445],
    '2027-01-07': ['23:10', 395], '2027-01-08': ['22:35', 435], '2027-01-09': ['22:20', 455], '2027-01-10': ['23:00', 530], '2027-01-11': ['22:10', 460],
    '2027-01-12': ['22:30', 440], '2027-01-13': ['22:45', 420], '2027-01-14': ['23:40', 365], '2027-01-15': ['00:05', 340], '2027-01-16': ['21:50', 480],
    '2027-01-17': ['22:50', 535], '2027-01-18': ['22:15', 455], '2027-01-19': ['22:30', 435], '2027-01-20': ['22:55', 410], '2027-01-21': ['23:20', 385],
  };
  for (const [date, [bed, min]] of Object.entries(nights)) {
    const bedDate = mins(bed) < 720 ? date : add(date, -1);
    docs[`sleep/${date}`] = { bed: `${bedDate}T${bed}`, wake: `${date}T${hhmm(mins(bed) + min)}`, feel: min >= 420 ? 3 : min >= 360 ? 2 : 1 };
  }
  return docs;
}

/** Put the sample day at a time of day: earlier jobs done, sleep noted or not. */
export function demoAt(docs, time) {
  const d = structuredClone(docs);
  const get = (p) => d[p];
  const now = mins(time);
  const day = buildDay(DEMO_DAY, get);
  const t = {};
  for (const i of day.items) {
    const end = mins(i.at) + i.min;
    const late = i.id === 'kitchen' ? 0 : 6;
    t[i.key] = end + late <= now ? { s: 'done', h: hhmm(end - 2) } : { s: 'open' };
  }
  const part = (now - 420) / 840;
  const k = Math.max(0, Math.min(1, part));
  d[`days/${DEMO_DAY}`] = merge(d[`days/${DEMO_DAY}`] || {}, {
    t, kid: now < 480 ? null : { water: Math.round(5 * k), veg: Math.round(4 * k), out: now > 585 ? (now > 1040 ? 4 : 2) : 0, book: now > 1230 ? 3 : now > 1000 ? 1 : 0, nap: now > 880 ? 75 : 0, mood: 'sun' },
  });
  d[`days/${DEMO_DAY}`].sum = summary(buildDay(DEMO_DAY, get));
  if (now < 400) d[`sleep/${DEMO_DAY}`] = { bed: d[`sleep/${DEMO_DAY}`].bed };
  return d;
}
