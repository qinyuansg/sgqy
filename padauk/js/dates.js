// Dates are plain 'YYYY-MM-DD' strings and times are 'HH:MM', always Singapore time.
// Noon is used inside Date objects so that no time zone can push a date to its neighbour.

const two = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const add = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = (s) => toDate(s).getDay();
export const diff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const ym = (s) => s.slice(0, 7);
export const dayNo = (s) => Number(s.slice(8, 10));
export const monthNo = (s) => Number(s.slice(5, 7));
export const yearNo = (s) => Number(s.slice(0, 4));
export const daysIn = (y, m) => new Date(y, m, 0, 12).getDate();
export const range = (from, to) => { const out = []; for (let d = from; d <= to; d = add(d, 1)) out.push(d); return out; };
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && iso(toDate(s)) === s;

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAYS_MY = ['တနင်္ဂနွေ', 'တနင်္လာ', 'အင်္ဂါ', 'ဗုဒ္ဓဟူး', 'ကြာသပတေး', 'သောကြာ', 'စနေ'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON3 = MONTHS.map((m) => m.slice(0, 3));

export const fmt = {
  long: (s) => `${DAYS[dow(s)]}, ${dayNo(s)} ${MONTHS[monthNo(s) - 1]}`,
  full: (s) => `${DAYS[dow(s)]}, ${dayNo(s)} ${MONTHS[monthNo(s) - 1]} ${yearNo(s)}`,
  mid: (s) => `${DAY3[dow(s)]} ${dayNo(s)} ${MON3[monthNo(s) - 1]}`,
  short: (s) => `${dayNo(s)} ${MON3[monthNo(s) - 1]}`,
  day: (s) => DAYS[dow(s)],
};

// "today", "tomorrow", "Friday" in the next week, otherwise "Fri 5 Feb"
export const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`);
export function near(s, today) {
  const n = diff(today, s);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n > 1 && n < 7) return DAYS[dow(s)];
  return fmt.mid(s);
}

export const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hhmm = (n) => { const v = ((Math.round(n) % 1440) + 1440) % 1440; return `${two(Math.floor(v / 60))}:${two(v % 60)}`; };
export const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${two(m)} ${h < 12 ? 'am' : 'pm'}`; };
export const clockS = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + two(m) : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const hm = (n) => { const h = Math.floor(n / 60); const m = Math.round(n % 60); return m ? `${h} h ${m} min` : `${h} h`; };
// minutes between two 'YYYY-MM-DDTHH:MM' stamps
export const between = (a, b) => diff(a.slice(0, 10), b.slice(0, 10)) * 1440 + mins(b.slice(11, 16)) - mins(a.slice(11, 16));

// Real "now" in Singapore, whatever the device is set to.
export function sgNow(d = new Date()) {
  const s = new Date(d.getTime() + 8 * 36e5);
  return { date: s.toISOString().slice(0, 10), time: s.toISOString().slice(11, 16) };
}
// Myanmar is 1 hour 30 minutes behind Singapore, all year.
export const yangon = (t) => hhmm(mins(t) - 90);

// Monday of the week, and a stable week name such as 2027-W03
export const monday = (s) => add(s, -((dow(s) + 6) % 7));
export function weekId(s) {
  const thu = add(monday(s), 3);
  const jan4 = monday(`${yearNo(thu)}-01-04`);
  return `${yearNo(thu)}-W${two(diff(jan4, monday(s)) / 7 + 1)}`;
}
export const nthInMonth = (s) => Math.ceil(dayNo(s) / 7);
export const isLastInMonth = (s) => dayNo(s) + 7 > daysIn(yearNo(s), monthNo(s));

// "3 years 8 months"
export function age(dob, on) {
  let m = (yearNo(on) - yearNo(dob)) * 12 + monthNo(on) - monthNo(dob);
  if (dayNo(on) < dayNo(dob)) m -= 1;
  return { years: Math.floor(m / 12), months: m % 12, total: m };
}
export const ageWords = (dob, on) => {
  const a = age(dob, on);
  if (a.total < 0) return '';
  const y = `${a.years} year${a.years === 1 ? '' : 's'}`;
  const m = `${a.months} month${a.months === 1 ? '' : 's'}`;
  return a.years === 0 ? m : a.months ? `${y} ${m}` : y;
};
