// ─────────────────────────────────────────────────────────────
// save — player profile, guarded for sandboxed frames
// ─────────────────────────────────────────────────────────────
const KEY = 'robo-rangers-save-v1';

export function freshSave() {
  return {
    v: 1,
    started: false,
    diff: 'easy',
    level: 1, xp: 0, coins: 0, sp: 0,
    skills: { agi: 0, str: 0, int: 0 },
    parts: { gear: 0, chip: 0, cell: 0 },
    cards: [], quiz: [], modules: [],
    weapons: { blaster: 1, zapper: 0, scatter: 0, cannon: 0 },
    weapon: 'blaster',
    nuke: 0,
    nests: [], shieldDown: false, kingDown: false,
    chests: {},
    story: 0, storyProg: 0,
    bounties: [], bountySeed: 0,
    badges: [],
    daily: { last: '', streak: 0 },
    cosmetics: { hats: ['none'], paints: ['cyan'], hat: 'none', paint: 'cyan' },
    seen: [],
    rides: [],
    stats: { kills: 0, coins: 0, chests: 0, rescued: 0, bestCombo: 0, rings: 0, nukeBest: 0, kings: 0, quiz: 0, streak: 0 },
    settings: { sfx: true, music: true, autofire: null, sens: 1, quality: 'auto', invert: false },
    pos: null,
  };
}

function deepMerge(base, extra) {
  for (const k in extra) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], v);
    else base[k] = v;
  }
  return base;
}

export const Save = {
  data: freshSave(),
  ok: true,
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = deepMerge(freshSave(), JSON.parse(raw));
    } catch { this.ok = false; }
    return this.data;
  },
  write() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { this.ok = false; }
  },
  reset() {
    const settings = this.data.settings;
    this.data = freshSave();
    this.data.settings = settings;
    this.write();
    return this.data;
  },
};
