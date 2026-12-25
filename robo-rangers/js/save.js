// ─────────────────────────────────────────────────────────────
// save — player profiles (three slots), migration from the first
// version, export / import codes, guarded for sandboxed frames
// ─────────────────────────────────────────────────────────────
const KEY = 'robo-rangers-save-v2', OLD_KEY = 'robo-rangers-save-v1', META = 'robo-rangers-meta';

export function freshSave() {
  return {
    v: 3,
    started: false, created: 0, played: 0,
    callsign: '',
    diff: 'easy',
    level: 1, xp: 0, coins: 0, sp: 0,
    skills: { agi: 0, str: 0, int: 0 },
    parts: { scrap: 0, gear: 0, chip: 0, cell: 0 },
    cards: [], quiz: [], modules: [],
    inv: [{ uid: 1, type: 'blaster', rar: 0, el: 'goo', lvl: 1, perks: [], name: 'Spark Blaster' }, { uid: 2, type: 'bubble', rar: 0, el: 'goo', lvl: 1, perks: [], name: 'Bubble Caster' }],
    loadout: [1, 2, 0], slot: 0, uid: 2, crates: 0,
    nuke: 0,
    nests: [], shieldDown: false, kingDown: false,
    bosses: [], cores: [], isles: ['home'], beacons: ['home'], novaSaved: false,
    locks: [], lit: [],                         // Sunwake: opened sun locks, islands whose light path is restored
    chests: {},
    story: 0, storyProg: 0, scenes: [],
    bounties: [], bountySeed: 0,
    quests: { day: '', week: '', daily: [], weekly: [] },
    track: { stars: 0, claimed: 0 },
    badges: [],
    daily: { last: '', streak: 0 },
    cosmetics: { hats: ['none'], paints: ['sun', 'cyan'], hat: 'none', paint: 'sun' },
    look: { suit: 'ranger', helm: 'classic', pack: 'none', trail: 'none', a: -1, b: -1, owned: { suits: ['ranger'], helms: ['classic'], packs: ['none'], trails: ['none'] } },
    squad: { active: [], bond: {}, order: 'follow' },
    codex: {},                                  // monster type → kills
    seen: [],
    rides: [],
    best: { arena: 0, trial: 0, rush: 0 },
    stats: { kills: 0, coins: 0, chests: 0, rescued: 0, bestCombo: 0, rings: 0, nukeBest: 0, kings: 0, quiz: 0, streak: 0, bosses: 0, weak: 0, revives: 0, legendary: 0, isles: 1, bestWave: 0, tornado: 0, crates: 0, downs: 0, locks: 0 },
    settings: { sfx: true, music: true, autofire: null, sens: 1, quality: 'auto', invert: false, view: 'fp', shake: 1, hints: true },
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

/** bring a first-version save forward: weapons become items, everything else carries over */
function migrate(old) {
  const s = deepMerge(freshSave(), old);
  s.v = 2;                                    // repair() then brings it to v3
  if (old.weapons) {
    s.inv = []; s.uid = 0;
    const names = { blaster: 'Spark Blaster', zapper: 'Rapid Zapper', scatter: 'Star Scatter', cannon: 'Boom Cannon' };
    for (const id of ['blaster', 'zapper', 'scatter', 'cannon']) {
      const lvl = old.weapons[id]; if (!lvl) continue;
      s.inv.push({ uid: ++s.uid, type: id, rar: Math.min(3, Math.floor(lvl / 2)), el: 'goo', lvl, perks: [], name: names[id] });
    }
    if (!s.inv.length) s.inv.push({ uid: ++s.uid, type: 'blaster', rar: 0, el: 'goo', lvl: 1, perks: [], name: 'Spark Blaster' });
    s.loadout = [s.inv[0].uid, s.inv[1] ? s.inv[1].uid : 0, s.inv[2] ? s.inv[2].uid : 0]; s.slot = 0;
    delete s.weapons; delete s.weapon;
  }
  // the old story had 15 steps; steps after "Build the Mega Nuke" moved
  if (old.story !== undefined && old.story >= 12) s.story = old.kingDown ? 26 : old.shieldDown ? 25 : 12;
  return s;
}

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

export const Save = {
  data: freshSave(),
  ok: true,
  slot: 0,
  key(i = this.slot) { return i === 0 ? KEY : `${KEY}-s${i}`; },
  load() {
    try {
      const meta = JSON.parse(read(META) || '{}');
      this.slot = meta.slot | 0;
      const raw = read(this.key());
      if (raw) this.data = deepMerge(freshSave(), JSON.parse(raw));
      else if (this.slot === 0) { const old = read(OLD_KEY); if (old) this.data = migrate(JSON.parse(old)); }
    } catch { this.ok = false; }
    this.repair();
    return this.data;
  },
  /** make sure a loaded profile can never crash the game */
  repair() {
    const s = this.data;
    if (!Array.isArray(s.inv) || !s.inv.length) s.inv = freshSave().inv;
    s.uid = Math.max(s.uid | 0, ...s.inv.map((i) => i.uid | 0));
    s.loadout = [0, 1, 2].map((i) => (s.inv.some((x) => x.uid === (s.loadout || [])[i]) ? s.loadout[i] : 0));
    if (!s.loadout.some(Boolean)) s.loadout[0] = s.inv[0].uid;
    if (!s.loadout[s.slot]) s.slot = s.loadout.findIndex(Boolean);
    if (s.parts.scrap === undefined) s.parts.scrap = 0;
    // v2 → v3 (Sunwake): Pip's orange shell becomes the default paint and every ranger is handed a Bubble Caster
    if ((s.v | 0) < 3) {
      s.v = 3;
      if (!s.cosmetics.paints.includes('sun')) s.cosmetics.paints.unshift('sun');
      if (s.cosmetics.paint === 'cyan') s.cosmetics.paint = 'sun';
      if (!s.inv.some((i) => i.type === 'bubble')) {
        const it = { uid: ++s.uid, type: 'bubble', rar: 0, el: 'goo', lvl: Math.max(1, Math.min(8, Math.round((s.level || 1) / 2))), perks: [], name: 'Bubble Caster', fresh: true };
        s.inv.push(it);
        const free = s.loadout.indexOf(0); if (free >= 0) s.loadout[free] = it.uid;
      }
    }
    if (!Array.isArray(s.locks)) s.locks = [];
    if (!Array.isArray(s.lit)) s.lit = [];
  },
  write() {
    if (!put(this.key(), JSON.stringify(this.data))) this.ok = false;
    this.wrote = Date.now();
  },
  /** short summaries of all three slots for the save screen */
  slots() {
    return [0, 1, 2].map((i) => {
      try {
        const raw = read(this.key(i)) || (i === 0 ? read(OLD_KEY) : null);
        if (!raw) return { i, empty: true, current: i === this.slot };
        const d = JSON.parse(raw);
        return { i, empty: !d.started, level: d.level || 1, story: d.story || 0, nests: (d.nests || []).length, coins: d.coins || 0, callsign: d.callsign || 'Ranger', played: d.played || 0, current: i === this.slot };
      } catch { return { i, empty: true, current: i === this.slot }; }
    });
  },
  use(i) { this.write(); put(META, JSON.stringify({ slot: i })); },
  erase(i) { try { localStorage.removeItem(this.key(i)); if (i === 0) localStorage.removeItem(OLD_KEY); } catch { /* ignore */ } },
  reset() {
    const settings = this.data.settings;
    this.erase(this.slot);
    this.data = freshSave();
    this.data.settings = settings;
    this.write();
    return this.data;
  },
  /** a copy-and-paste backup code */
  export() {
    try { return 'RR2.' + btoa(unescape(encodeURIComponent(JSON.stringify(this.data)))); } catch { return ''; }
  },
  import(code) {
    try {
      const txt = String(code).trim();
      if (!txt.startsWith('RR2.')) return false;
      const d = JSON.parse(decodeURIComponent(escape(atob(txt.slice(4)))));
      if (!d || typeof d !== 'object' || typeof d.level !== 'number') return false;
      this.data = deepMerge(freshSave(), d);
      this.repair(); this.write();
      return true;
    } catch { return false; }
  },
};
