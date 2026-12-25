// ─────────────────────────────────────────────────────────────
// Progress — everything that survives a run: the mission ladder,
// ranks and story chapters, coins, gear upgrades, boards,
// settings. Stored on the device only.
// ─────────────────────────────────────────────────────────────
import { zoneName } from './zones.js';

const KEY = 'tofurun.save.v2';
const mem = new Map(); // sandboxed frames where localStorage throws
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } },
};

// ---------- story ----------
// Six chapters of four levels each. A chapter opens with a dispatch.
export const CHAPTERS = [
  { title: 'TRAINEE', name: 'FIRST SHIFT', who: 'OMA GRETA',
    text: 'Tofu is pressed at dawn and eaten by noon. Sankt Lorenz is a long way below us and the road is buried. Ride it down warm, rookie — and bring my board back in one piece.' },
  { title: 'COURIER', name: 'THE RED RIDER', who: 'ROOK',
    text: 'Nice little box. REDLINE Logistics has bid on this mountain, and I don\'t lose routes to a trainee. Stay ahead of me if you can.' },
  { title: 'PISTE RUNNER', name: 'POWDER DAY', who: 'OMA GRETA',
    text: 'Forty centimetres overnight. The piste is the fast way down; the powder is the beautiful one. The village doesn\'t mind which you take, as long as the tofu arrives.' },
  { title: 'FREERIDER', name: 'NIGHT SHIFT', who: 'OMA GRETA',
    text: 'Lantern festival tonight — every house wants a block for the hot pot. Follow the lights, and mind the lift towers after dark.' },
  { title: 'MOUNTAIN ACE', name: 'THE CONTRACT', who: 'ROOK',
    text: 'The council votes at the end of the season: the old lady\'s shop or my company. Fastest courier takes the mountain. I\'ll be right behind you.' },
  { title: 'ROUTE LEGEND', name: 'LEGEND OF THE ROUTE', who: 'OMA GRETA',
    text: 'They have started naming your line down the ridge, you know. One more season like this and REDLINE can pack up its drones.' },
];
export const FINALE = { name: 'EPILOGUE', who: 'ROOK',
  text: 'The vote wasn\'t close. …Is that shop of yours hiring? I ride better than I lose.' };
const LEVELS_PER_CHAPTER = 4;
export const MAX_LEVEL = CHAPTERS.length * LEVELS_PER_CHAPTER; // 24

// short radio lines, keyed by zone index within a descent
export const RADIO = {
  zone: [
    ['OMA GRETA', 'Sun\'s coming up again. You rode the whole mountain!'],
    ['OMA GRETA', 'Glacier Bowl. Wide and fast — let the board run.'],
    ['OMA GRETA', 'Into the pines. Pretty light, but watch the tree line.'],
    ['OMA GRETA', 'Lanterns ahead — Sankt Lorenz. Keep it tidy through the village.'],
    ['ROOK', 'Night valley, rookie. Hope that box glows in the dark.'],
  ],
  firstDrop: ['OMA GRETA', 'First drop of the day. Lovely.'],
  surge: ['ROOK', 'On your tail.'],
  helmet: ['OMA GRETA', 'That is what the helmet is for. Up you get!'],
};

// ---------- boards (one colourway per chapter) ----------
export const BOARDS = [
  { name: 'FIRST LIGHT', suit: 0x1492c4, accent: 0x7af0ff, board: 0x0e1420, top: 0x59e6ff },
  { name: 'EMBER', suit: 0x2c1612, accent: 0xff8a3d, board: 0x1a0d08, top: 0xff8a3d },
  { name: 'POWDER MINT', suit: 0xe4edf2, accent: 0x3fe0b0, board: 0xf2f6f8, top: 0x3fe0b0 },
  { name: 'LANTERN', suit: 0x2b1f3a, accent: 0xffc857, board: 0x1b1326, top: 0xffc857 },
  { name: 'AURORA', suit: 0x0d2030, accent: 0x8a7dff, board: 0x0a1622, top: 0x4dffc3 },
  { name: 'LEGEND', suit: 0x15130f, accent: 0xffe08a, board: 0x1c1608, top: 0xffe08a },
];

// ---------- gear upgrades ----------
const TIER = [150, 400, 900, 1800, 3500];
export const UPGRADES = [
  { id: 'wax', name: 'RACE WAX', desc: 'Higher top speed', cost: TIER },
  { id: 'edge', name: 'SHARP EDGES', desc: 'Quicker, tighter carves', cost: TIER },
  { id: 'tank', name: 'BOOST FLASK', desc: 'Longer boost', cost: TIER },
  { id: 'magnet', name: 'ORB MAGNET', desc: 'Collect orbs from further away', cost: TIER },
  { id: 'helmet', name: 'HELMET', desc: 'Survive one crash per run, per level', cost: [1200, 4000] },
];

// ---------- missions ----------
// stat → [wording, kind]. 'sum' adds up over a run; 'max' is a best-in-run value.
const num = n => n.toLocaleString('en-US');
const STAT = {
  deliveries: [n => `Deliver ${n} tofu`, 'sum'],
  streak: [n => `Make ${n} drops in a row`, 'max'],
  dist: [n => `Ride ${num(n)} m`, 'sum'],
  orbs: [n => `Collect ${n} orbs`, 'sum'],
  topSpeed: [n => `Hit ${n} km/h`, 'max'],
  boosts: [n => `Boost ${n} times`, 'sum'],
  jumps: [n => `Land ${n} jumps`, 'sum'],
  air: [n => `Stay in the air for ${n} s`, 'max'],
  spin: [n => `Land a ${n}° spin`, 'max'],
  spins360: [n => `Land ${n} spins of 360° or more`, 'sum'],
  grabs: [n => (n === 1 ? 'Land a grab' : `Land ${n} grabs`), 'sum'],
  trick: [n => `Land one trick worth ${num(n)} points`, 'max'],
  grinds: [n => (n === 1 ? 'Grind a rail' : `Grind ${n} rails`), 'sum'],
  grindM: [n => `Grind ${n} m of rail`, 'sum'],
  nearMiss: [n => `Make ${n} close calls`, 'sum'],
  powder: [n => `Ride ${num(n)} m of powder`, 'sum'],
  links: [n => `Link ${n} carves in a row`, 'max'],
  combo: [n => `Chain a ${n}-move style combo`, 'max'],
  score: [n => `Score ${num(n)} points`, 'sum'],
  zone: [n => `Reach ${zoneName(n)}`, 'max'],
};
const M = (stat, n, total = false) => ({ stat, n, total });

// Hand-built ladder: each level teaches or stretches one thing.
const LADDER = [
  // chapter 1 — the basics
  [M('deliveries', 1), M('orbs', 10), M('dist', 600)],
  [M('boosts', 2), M('topSpeed', 100), M('dist', 2500, true)],
  [M('jumps', 2), M('links', 4), M('deliveries', 2)],
  [M('zone', 1), M('nearMiss', 2), M('orbs', 60, true)],
  // chapter 2 — first tricks
  [M('spin', 180), M('air', 1.2), M('score', 6000)],
  [M('grinds', 1), M('deliveries', 6, true), M('topSpeed', 145)],
  [M('spin', 360), M('grabs', 1), M('combo', 5)],
  [M('zone', 2), M('grindM', 30), M('score', 12000)],
  // chapter 3 — powder and flow
  [M('powder', 300), M('links', 8), M('nearMiss', 4)],
  [M('streak', 3), M('spins360', 2), M('dist', 10000, true)],
  [M('trick', 1200), M('grinds', 3), M('powder', 1500, true)],
  [M('zone', 3), M('score', 25000), M('deliveries', 5)],
  // chapter 4 — into the night
  [M('spin', 540), M('nearMiss', 30, true), M('topSpeed', 165)],
  [M('combo', 10), M('grabs', 4), M('grindM', 250, true)],
  [M('zone', 4), M('streak', 5), M('trick', 2000)],
  [M('score', 45000), M('spins360', 4), M('jumps', 60, true)],
  // chapter 5 — the contract
  [M('dist', 5000), M('links', 14), M('deliveries', 40, true)],
  [M('spin', 720), M('nearMiss', 8), M('orbs', 120)],
  [M('zone', 5), M('grinds', 6), M('score', 70000)],
  [M('streak', 8), M('trick', 3500), M('dist', 60000, true)],
  // chapter 6 — legend
  [M('spin', 900), M('combo', 16), M('powder', 800)],
  [M('score', 100000), M('deliveries', 12), M('spins360', 8)],
  [M('zone', 7), M('nearMiss', 14), M('grindM', 120)],
  [M('score', 150000), M('spin', 1080), M('dist', 9000)],
];
// past the last chapter the ladder keeps going on bigger numbers
function legend(level) {
  const k = level - MAX_LEVEL;
  return [M('score', 150000 + k * 25000), M('deliveries', 12 + k), M('dist', 9000 + k * 500)];
}
export function missionsFor(level) { return LADDER[level - 1] ?? legend(level); }
export function missionText(m) {
  const [say, kind] = STAT[m.stat];
  return say(m.n) + (m.total ? ' in total' : kind === 'sum' ? ' in one run' : '');
}

// a fresh per-run stat sheet (every stat a mission can ask about)
export function newRunStats() {
  const R = {};
  for (const k of Object.keys(STAT)) R[k] = 0;
  return R;
}

const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const fresh = () => ({
  v: 2, level: 1, done: [false, false, false], prog: [0, 0, 0],
  coins: 0, up: { wax: 0, edge: 0, tank: 0, magnet: 0, helmet: 0 }, board: 0,
  best: { score: 0, dist: 0, del: 0 }, tot: { runs: 0, dist: 0, del: 0, score: 0 },
  set: { sfx: true, music: true, haptics: true },
  tut: 0, day: '', streak: 0, intro: false, finale: false,
});

export class Progress {
  constructor() { this.load(); }

  load() {
    const s = fresh();
    let raw = null;
    try { raw = JSON.parse(ls.get(KEY)); } catch { /* corrupt → start over */ }
    if (raw && raw.v === 2) {
      for (const k of Object.keys(s)) {
        if (raw[k] === undefined) continue;
        if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) Object.assign(s[k], raw[k]);
        else s[k] = raw[k];
      }
    } else {
      // carry the personal best over from the first version of the game
      const old = parseFloat(ls.get('tofurun.best') ?? '0');
      if (old > 0) s.best.dist = old;
    }
    this.s = s;
  }

  save() { ls.set(KEY, JSON.stringify(this.s)); }
  reset() { this.s = fresh(); this.save(); }

  get level() { return this.s.level; }
  get chapter() { return Math.min(Math.floor((this.s.level - 1) / LEVELS_PER_CHAPTER), CHAPTERS.length - 1); }
  get title() { return CHAPTERS[this.chapter].title; }
  get boardsUnlocked() { return this.chapter + 1; }

  // what a mission currently reads, given the live run sheet (or none on the menu)
  _have(m, i, R) { return (m.total ? this.s.prog[i] : 0) + (R ? R[m.stat] : 0); }

  missions(R = null) {
    return missionsFor(this.s.level).map((m, i) => ({
      text: missionText(m), n: m.n, done: this.s.done[i],
      have: Math.min(this._have(m, i, R), m.n),
      // only running totals are worth a progress bar between runs
      showBar: m.total || !!R,
    }));
  }

  // call during a run; returns the missions that just completed
  tick(R) {
    const out = [];
    missionsFor(this.s.level).forEach((m, i) => {
      if (this.s.done[i] || this._have(m, i, R) < m.n) return;
      this.s.done[i] = true;
      out.push(missionText(m));
    });
    if (out.length) this.save();
    return out;
  }

  // bank a finished run; returns what the results screen needs
  endRun(R, missionsThisRun) {
    const s = this.s;
    missionsFor(s.level).forEach((m, i) => {
      if (m.total && !s.done[i]) s.prog[i] += R[m.stat];
    });
    const record = R.score > s.best.score;
    s.best.score = Math.max(s.best.score, R.score);
    s.best.dist = Math.max(s.best.dist, R.dist);
    s.best.del = Math.max(s.best.del, R.deliveries);
    s.tot.runs += 1; s.tot.dist += R.dist; s.tot.del += R.deliveries; s.tot.score += R.score;

    const earn = [
      ['SCORE', Math.floor(R.score / 100)],
      ['DROPS', R.deliveries * 10],
      ['MISSIONS', missionsThisRun * 50],
    ];
    const today = localDay();
    if (s.day !== today) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      s.streak = s.day === localDay(y) ? s.streak + 1 : 1;
      s.day = today;
      earn.push([`DAY ${s.streak} BONUS`, 40 * Math.min(s.streak, 5)]);
    }

    let rankUp = null;
    if (s.done.every(Boolean)) {
      const before = this.chapter;
      const wasLast = s.level === MAX_LEVEL;
      s.level += 1; s.done = [false, false, false]; s.prog = [0, 0, 0];
      const reward = 100 + 50 * s.level;
      earn.push(['RANK UP', reward]);
      const ch = this.chapter;
      rankUp = { level: s.level, title: this.title, reward };
      if (ch !== before) {
        rankUp.story = CHAPTERS[ch];
        rankUp.chapter = ch + 1;
        rankUp.board = BOARDS[ch].name;
      } else if (wasLast && !s.finale) {
        s.finale = true;
        rankUp.story = FINALE;
      }
    }
    const coins = earn.reduce((a, e) => a + e[1], 0);
    s.coins += coins;
    this.save();
    return { coins, earn: earn.filter(e => e[1] > 0), record, rankUp };
  }

  // ---------- gear ----------
  tier(id) { return this.s.up[id] ?? 0; }
  price(id) {
    const u = UPGRADES.find(x => x.id === id);
    return u.cost[this.tier(id)] ?? null; // null = maxed
  }
  canBuy(id) { const p = this.price(id); return p !== null && this.s.coins >= p; }
  canBuyAny() { return UPGRADES.some(u => this.canBuy(u.id)); }
  buy(id) {
    if (!this.canBuy(id)) return false;
    this.s.coins -= this.price(id);
    this.s.up[id] += 1;
    this.save();
    return true;
  }
  setBoard(i) {
    if (i < 0 || i >= this.boardsUnlocked) return false;
    this.s.board = i; this.save();
    return true;
  }
  get board() { return BOARDS[Math.min(this.s.board, this.boardsUnlocked - 1)]; }

  // how the gear changes a run
  mods() {
    const u = this.s.up;
    return {
      dragMul: 1 - 0.03 * u.wax,
      turnMul: 1 + 0.04 * u.edge,
      leanMul: 1 + 0.08 * u.edge,
      boostTime: 0.25 * u.tank,
      magnet: 0.35 * u.magnet,
      helmets: u.helmet,
    };
  }
}
