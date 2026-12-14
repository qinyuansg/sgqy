/* Starlight Kitchen: what the player keeps between visits. Stars fill the jar, a full jar opens a treasure chest
   (new friends and recipes, always in the same order), every dish brings a present, and every dish lights one more
   window in the town. Nothing is ever taken away and nothing depends on coming back on time. */
import { FRIENDS, DISHES, START_FRIENDS, START_DISHES, CHESTS, GIFTS, JAR, TOWN, friendById, dishById } from './data.js';
import { pick, shuffle } from './anim.js';

const KEY = 'starlight-kitchen-v2', OLD_KEY = 'starlight-kitchen-v1';
const fresh = () => ({
  v: 2, lang: /^zh/i.test((typeof navigator !== 'undefined' && navigator.language) || '') ? 'zh' : 'en',
  voice: true, music: true, captions: true, limit: 15, quality: 'auto',
  orders: 0, stars: 0, jar: 0, chests: 0, gifts: 0, bonus: 0, town: 0, grad: false,
  friends: {}, dishes: {}, hat: 'chef', pot: 'red', hats: ['chef'], pots: ['red'], toys: [],
  tier: 0, clean: 0, lastDay: '', days: 0, last: [], queue: [],
});
export const S = fresh();
export const SESSION = { start: Date.now(), orders: 0, slept: false };

const int = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v | 0)) : d);
const ids = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter(x => ok.includes(x)))] : []);
const counts = (v, ok) => { const o = {}; if (v && typeof v === 'object') for (const k of ok) if (Number.isFinite(v[k]) && v[k] > 0) o[k] = Math.min(9999, v[k] | 0); return o; };

/* read anything saved before, however old or odd, without ever throwing */
function absorb(o) {
  if (!o || typeof o !== 'object') return;
  if (o.lang === 'en' || o.lang === 'zh') S.lang = o.lang;
  for (const k of ['voice', 'music', 'captions', 'grad']) if (typeof o[k] === 'boolean') S[k] = o[k];
  if ([0, 10, 15, 20, 30].includes(o.limit)) S.limit = o.limit;
  if (['auto', 'low', 'high'].includes(o.quality)) S.quality = o.quality;
  S.orders = int(o.orders, 0, 1e6); S.stars = int(o.stars, 0, 1e7); S.jar = int(o.jar, 0, JAR - 1);
  S.chests = int(o.chests, 0, 1e5); S.gifts = int(o.gifts, 0, 1e5); S.bonus = int(o.bonus, 0, 1e6); S.town = int(o.town, 0, TOWN);
  S.friends = counts(o.friends, FRIENDS.map(f => f.id)); S.dishes = counts(o.dishes, DISHES.map(d => d.id));
  const hats = GIFTS.filter(g => g[0] === 'hat').map(g => g[1]), pots = GIFTS.filter(g => g[0] === 'pot').map(g => g[1]), toys = GIFTS.filter(g => g[0] === 'toy').map(g => g[1]);
  S.hats = ['chef', ...ids(o.hats, hats)]; S.pots = ['red', ...ids(o.pots, pots)]; S.toys = ids(o.toys, toys);
  for (const [kind, id] of GIFTS.slice(0, S.gifts)) { const own = kind === 'hat' ? S.hats : kind === 'pot' ? S.pots : S.toys; if (!own.includes(id)) own.push(id); }   // every present already opened is owned
  S.hat = o.hat === 'none' || S.hats.includes(o.hat) ? o.hat : 'chef'; S.pot = S.pots.includes(o.pot) ? o.pot : 'red';
  S.tier = int(o.tier, 0, 3); S.clean = int(o.clean, 0, 5); S.days = int(o.days, 0, 1e5);
  if (typeof o.lastDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.lastDay)) S.lastDay = o.lastDay;
  S.last = Array.isArray(o.last) ? o.last.filter(x => typeof x === 'string').slice(-3) : [];
  S.queue = Array.isArray(o.queue) ? o.queue.filter(q => Array.isArray(q) && friendById(q[0]) && (!q[1] || dishById(q[1]))).slice(0, 4) : [];
}
/* the first version of the game kept a smaller record: carry over the language, sound choices and how much was cooked */
function absorbV1(o) {
  if (!o || typeof o !== 'object') return;
  if (o.lang === 'en' || o.lang === 'zh') S.lang = o.lang;
  if (typeof o.voice === 'boolean') S.voice = o.voice;
  if (typeof o.music === 'boolean') S.music = o.music;
  S.orders = int(o.rounds, 0, 1e6); S.stars = S.orders * 3; S.town = int(o.city, 0, TOWN);
  if (Array.isArray(o.stickers)) for (const id of o.stickers) if (START_DISHES.includes(id)) S.dishes[id] = 1;
}
function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }

export function load(extra) {
  Object.assign(S, fresh());
  const now = read(KEY);
  if (now) absorb(now); else absorbV1(read(OLD_KEY));
  if (extra) absorb({ ...S, ...extra });
  return S;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be unavailable: the game still plays */ } }
export function reset() { const keep = { lang: S.lang, voice: S.voice, music: S.music, captions: S.captions, limit: S.limit, quality: S.quality }; Object.assign(S, fresh(), keep); SESSION.start = Date.now(); SESSION.orders = 0; save(); }

export const friendsOpen = () => [...START_FRIENDS, ...CHESTS.slice(0, S.chests).filter(c => c[0] === 'friend').map(c => c[1])];
export const dishesOpen = () => [...START_DISHES, ...CHESTS.slice(0, S.chests).filter(c => c[0] === 'dish').map(c => c[1])];
export const hearts = id => { const n = S.friends[id] || 0; return n >= 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0; };
export const mastery = id => { const n = S.dishes[id] || 0; return n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0; };
export const level = () => 1 + Math.floor(S.stars / 12);

/* how hard the next dish is: more look-alikes on the tray, more guests to count, and later the recipe card hides */
export function difficulty(portrait) {
  const t = S.orders < 1 ? 0 : S.tier;
  return {
    tier: t, tray: [4, 5, 6, 6][t], guests: [1, 2, 3, 4][t], memory: t >= 2,
    check: S.orders >= 2, guess: S.orders >= 1,
  };
}

/* who comes next, and what they would like. The very first visit is always Bunny and carrot soup. */
export function nextOrder() {
  if (S.orders === 0 && !S.queue.length) return { friend: 'bunny', dish: 'soup' };
  const open = friendsOpen(), dishes = dishesOpen();
  while (S.queue.length) {
    const [f, d] = S.queue.shift();
    if (!open.includes(f)) continue;
    const likes = friendById(f).likes.filter(x => dishes.includes(x));
    return { friend: f, dish: d && dishes.includes(d) ? d : pick(likes) };
  }
  let pool = open.filter(f => !S.last.includes(f)); if (!pool.length) pool = open;
  /* friends who have visited least come a little more often */
  const least = Math.min(...pool.map(f => S.friends[f] || 0));
  const fresher = pool.filter(f => (S.friends[f] || 0) <= least + 1);
  const friend = pick(fresher.length ? fresher : pool);
  const likes = friendById(friend).likes.filter(x => dishes.includes(x));
  const min = Math.min(...likes.map(d => S.dishes[d] || 0));
  return { friend, dish: pick(likes.filter(d => (S.dishes[d] || 0) === min)) };
}

export function addStar(n = 1) { S.stars += n; S.jar += n; save(); return S.jar >= JAR; }
export const jarFull = () => S.jar >= JAR;

/* a full jar opens the next chest; after the last one the chest holds golden stars instead */
export function openChest() {
  S.jar = Math.max(0, S.jar - JAR);
  const c = CHESTS[S.chests];
  S.chests++;
  let out;
  if (!c) { S.bonus += 3; out = { kind: 'bonus', n: 3 }; }
  else if (c[0] === 'friend') { S.queue.unshift([c[1], null]); out = { kind: 'friend', id: c[1] }; }
  else { const who = FRIENDS.find(f => f.likes[0] === c[1] && friendsOpen().includes(f.id)) || FRIENDS.find(f => f.likes.includes(c[1]) && friendsOpen().includes(f.id)); if (who) S.queue.unshift([who.id, c[1]]); out = { kind: 'dish', id: c[1] }; }
  save();
  return out;
}
export const chestPeek = () => CHESTS[S.chests] || null;

export function openGift() {
  const g = GIFTS[S.gifts];
  S.gifts++;
  let out;
  if (!g) { S.bonus++; out = { kind: 'bonus', n: 1 }; }
  else {
    const [kind, id] = g;
    if (kind === 'hat') { if (!S.hats.includes(id)) S.hats.push(id); S.hat = id; }
    else if (kind === 'pot') { if (!S.pots.includes(id)) S.pots.push(id); S.pot = id; }
    else if (!S.toys.includes(id)) S.toys.push(id);
    out = { kind, id };
  }
  save();
  return out;
}

export function finishOrder(friend, dish, mistakes) {
  S.orders++; SESSION.orders++;
  S.friends[friend] = (S.friends[friend] || 0) + 1; S.dishes[dish] = (S.dishes[dish] || 0) + 1;
  S.last = [...S.last, friend].slice(-2);
  const lit = S.town < TOWN; if (lit) S.town++;
  if (mistakes === 0) { if (++S.clean >= 2) { S.tier = Math.min(3, S.tier + 1); S.clean = 0; } }
  else if (mistakes >= 3) { S.tier = Math.max(0, S.tier - 1); S.clean = 0; } else S.clean = 0;
  const townDone = lit && S.town >= TOWN && !S.grad; if (townDone) S.grad = true;
  save();
  return { lit, townDone };
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* a small hello present on the first visit of a day; missing a day costs nothing */
export function dailyDue() { return S.orders > 0 && S.lastDay !== today(); }
export function claimDaily() { S.lastDay = today(); S.days++; save(); }
export function markDay() { if (!S.lastDay) { S.lastDay = today(); S.days = 1; save(); } }

export function sleepyDue() { return S.limit > 0 && !SESSION.slept && (Date.now() - SESSION.start) / 60000 >= S.limit; }
export function wakeUp() { SESSION.start = Date.now(); SESSION.slept = false; }

export { shuffle };
