// The Singapore year 2027, with Myanmar days beside it.
//
// Public holidays: Ministry of Manpower, gazetted for 2027.
// School holidays: Ministry of Education calendar for 2027 (primary and secondary).
// Myanmar months: computed, then checked day by day against a second program
// for 1 Dec 2026 to 31 Dec 2027 with no differences.

import { add, diff, range } from '../dates.js';

export const YEAR = 2027;

// prep: what usually changes at home, so she can get ready early.
export const HOLIDAYS = {
  '2027-01-01': { name: 'New Year’s Day', prep: 'A quiet morning for most families. Ask what time breakfast should be.' },
  '2027-02-06': { name: 'Chinese New Year', day: 'Day 1', prep: 'Visitors and red packets. Many shops close, so shop early. Families like red and bright colours today, not black or white.' },
  '2027-02-07': { name: 'Chinese New Year', day: 'Day 2', prep: 'More visiting. Many families do not sweep the floor on the first days. Ask first.' },
  '2027-02-08': { name: 'Chinese New Year', day: 'Holiday in lieu', lieu: true, prep: 'Day 2 is a Sunday, so Monday is a holiday too. Offices and schools are closed.' },
  '2027-03-10': { name: 'Hari Raya Puasa', prep: 'The end of the fasting month for Muslims. Muslim neighbours may have visitors.' },
  '2027-03-26': { name: 'Good Friday', prep: 'A holy day for Christians. Offices and schools are closed.' },
  '2027-05-01': { name: 'Labour Day', prep: 'A holiday that thanks everyone who works.' },
  '2027-05-17': { name: 'Hari Raya Haji', prep: 'A holy day for Muslims. Offices and schools are closed.' },
  '2027-05-20': { name: 'Vesak Day', prep: 'The same full moon as Kason in Myanmar. Temples are busy from early morning.' },
  '2027-08-09': { name: 'National Day', prep: 'Singapore’s birthday. Fireworks and planes can be loud for small children.' },
  '2027-10-28': { name: 'Deepavali', prep: 'The Hindu festival of lights. Little India is bright and busy.' },
  '2027-12-25': { name: 'Christmas Day', prep: 'Gifts and family meals. Ask early about guests and cooking.' },
};

export const SCHOOL = [
  { from: '2026-11-21', to: '2027-01-03', name: 'School holidays' },
  { from: '2027-03-13', to: '2027-03-21', name: 'March school holidays' },
  { from: '2027-05-29', to: '2027-06-27', name: 'June school holidays' },
  { from: '2027-07-05', to: '2027-07-05', name: 'Youth Day, schools closed' },
  { from: '2027-08-10', to: '2027-08-10', name: 'Day after National Day, schools closed' },
  { from: '2027-09-03', to: '2027-09-12', name: 'September school holidays' },
  { from: '2027-11-20', to: '2027-12-31', name: 'Year-end school holidays' },
];

// [first day, English name, Burmese name, Myanmar year, length in days]
const MONTHS_MM = [
  ['2026-11-10', 'Tazaungmon', 'တန်ဆောင်မုန်း', 1388, 30],
  ['2026-12-10', 'Nadaw', 'နတ်တော်', 1388, 29],
  ['2027-01-08', 'Pyatho', 'ပြာသို', 1388, 30],
  ['2027-02-07', 'Tabodwe', 'တပို့တွဲ', 1388, 29],
  ['2027-03-08', 'Tabaung', 'တပေါင်း', 1388, 30],
  ['2027-04-07', 'Tagu', 'တန်ခူး', 1388, 29],
  ['2027-05-06', 'Kason', 'ကဆုန်', 1389, 30],
  ['2027-06-05', 'Nayon', 'နယုန်', 1389, 29],
  ['2027-07-04', 'Waso', 'ဝါဆို', 1389, 30],
  ['2027-08-03', 'Wagaung', 'ဝါခေါင်', 1389, 29],
  ['2027-09-01', 'Tawthalin', 'တော်သလင်း', 1389, 30],
  ['2027-10-01', 'Thadingyut', 'သီတင်းကျွတ်', 1389, 29],
  ['2027-10-30', 'Tazaungmon', 'တန်ဆောင်မုန်း', 1389, 30],
  ['2027-11-29', 'Nadaw', 'နတ်တော်', 1389, 29],
  ['2027-12-28', 'Pyatho', 'ပြာသို', 1389, 30],
  ['2028-01-27', 'Tabodwe', 'တပို့တွဲ', 1389, 29],
];

const MY_DIGITS = '၀၁၂၃၄၅၆၇၈၉';
export const myNum = (n) => String(n).replace(/\d/g, (c) => MY_DIGITS[c]);

/** Myanmar date for a day, or null outside the table. */
export function myanmar(date) {
  for (let i = MONTHS_MM.length - 1; i >= 0; i--) {
    const [start, en, my, yr, len] = MONTHS_MM[i];
    if (date < start) continue;
    const n = diff(start, date) + 1;
    if (n > len) return null;
    const year = date >= '2027-04-17' ? 1389 : yr === 1389 ? 1389 : 1388;
    const base = { en, my, n, len, year, age: (n - 1) / len };
    if (n < 15) return { ...base, phase: 'waxing', d: n, line: `${my} လဆန်း ${myNum(n)} ရက်`, lineEn: `${en}, waxing ${n}` };
    if (n === 15) return { ...base, phase: 'full', d: 15, line: `${my} လပြည့်`, lineEn: `Full moon of ${en}` };
    if (n < len) return { ...base, phase: 'waning', d: n - 15, line: `${my} လဆုတ် ${myNum(n - 15)} ရက်`, lineEn: `${en}, waning ${n - 15}` };
    return { ...base, phase: 'new', d: n - 15, line: `${my} လကွယ်`, lineEn: `New moon of ${en}` };
  }
  return null;
}

// Lit share of the moon, 0 new to 1 full, for the night sky picture.
export function moonLight(date) {
  const m = myanmar(date);
  if (!m) return { lit: 0.5, waxing: true };
  const a = m.n <= 15 ? m.n / 15 : 1 - (m.n - 15) / (m.len - 15);
  return { lit: Math.max(0.04, Math.min(1, a)), waxing: m.n <= 15 };
}

// Days many Myanmar people keep. kind: 'all' for everyone, 'bud' for Buddhist families.
export const MM_DAYS = {
  '2027-01-04': { name: 'Independence Day', my: 'လွတ်လပ်ရေးနေ့', kind: 'all' },
  '2027-02-12': { name: 'Union Day', my: 'ပြည်ထောင်စုနေ့', kind: 'all' },
  '2027-02-21': { name: 'Full moon of Tabodwe', my: 'တပို့တွဲ လပြည့်', kind: 'bud', note: 'Time for htamanè, warm sticky rice with sesame and peanuts.' },
  '2027-03-22': { name: 'Full moon of Tabaung', my: 'တပေါင်း လပြည့်', kind: 'bud' },
  '2027-04-13': { name: 'Thingyan eve', my: 'သင်္ကြန်အကြိုနေ့', kind: 'all', note: 'Padauk flowers open around now.' },
  '2027-04-14': { name: 'Thingyan, day 1', my: 'သင်္ကြန်အကျနေ့', kind: 'all' },
  '2027-04-15': { name: 'Thingyan, day 2', my: 'သင်္ကြန်အကြတ်နေ့', kind: 'all' },
  '2027-04-16': { name: 'Thingyan, last day', my: 'သင်္ကြန်အတက်နေ့', kind: 'all' },
  '2027-04-17': { name: 'Myanmar New Year', my: 'နှစ်ဆန်းတစ်ရက်နေ့', kind: 'all', note: 'The year 1389 begins. A kind day to call home.' },
  '2027-05-20': { name: 'Full moon of Kason', my: 'ကဆုန် လပြည့်', kind: 'bud', note: 'The same day as Vesak in Singapore, so it is a public holiday here too.' },
  '2027-06-19': { name: 'Full moon of Nayon', my: 'နယုန် လပြည့်', kind: 'bud' },
  '2027-07-18': { name: 'Full moon of Waso', my: 'ဝါဆို လပြည့်', kind: 'bud', note: 'The start of the rains retreat.' },
  '2027-08-17': { name: 'Full moon of Wagaung', my: 'ဝါခေါင် လပြည့်', kind: 'bud' },
  '2027-09-15': { name: 'Full moon of Tawthalin', my: 'တော်သလင်း လပြည့်', kind: 'bud' },
  '2027-10-15': { name: 'Full moon of Thadingyut', my: 'သီတင်းကျွတ် လပြည့်', kind: 'bud', note: 'Festival of lights. A day to thank parents and teachers.' },
  '2027-11-13': { name: 'Full moon of Tazaungmon', my: 'တန်ဆောင်မုန်း လပြည့်', kind: 'bud', note: 'The second festival of lights.' },
  '2027-12-25': { name: 'Christmas', my: 'ခရစ္စမတ်', kind: 'chr', note: 'Kept by many Kachin, Karen and Chin families.' },
};

// Small heads-ups before busy seasons. These are reminders, not extra work.
export const holiday = (d) => HOLIDAYS[d] || null;
export const schoolHol = (d) => SCHOOL.find((s) => d >= s.from && d <= s.to) || null;
export const yearDays = () => range(`${YEAR}-01-01`, `${YEAR}-12-31`);

/** The next things worth knowing about, within n days. */
export function upcoming(today, n = 30, faith = 'all') {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const d = add(today, i);
    if (HOLIDAYS[d]) out.push({ date: d, sg: true, ...HOLIDAYS[d] });
    const m = MM_DAYS[d];
    if (m && (m.kind === 'all' || faith === 'all' || m.kind === faith)) out.push({ date: d, mm: true, ...m });
  }
  return out;
}
