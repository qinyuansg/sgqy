'use strict';
/**
 * Static game data for SHARDFALL: weapons, finishes, robe dyes, ranks, missions, modes, story and season.
 * Everything here is original to this game. Names are English keys; i18n.js holds the Chinese. Longer texts
 * (what a weapon does, its lore, the story) are in texts.js; the gameplay numbers of the weapons are in arms.js.
 */

var ARMS = require('./arms');
var TX = require('./texts');

var MAX_HP = 150;

/**
 * cost = Maker's Seals to unlock; stats = display bars [damage, fire rate, range, mobility], mobility comes from arms.js below;
 * v0 (muzzle or throwing speed, m/s), kg and long (m, as the model measures) describe the whole weapon. Every field of arms.js is laid over
 * these, so the armoury shows what the simulation uses (there `mass` and `len` belong to the projectile, `arm` to the weapon).
 */
var WEAPONS = {
  // ---------------- primaries ----------------
  pulsar: { slot: 'primary', name: 'Sunspindle', cost: 0, stats: [48, 62, 68, 60], v0: 95, kg: 3.6, long: 0.75 },
  hornet: { slot: 'primary', name: 'Swallowtail', cost: 2, stats: [36, 86, 40, 78], v0: 80, kg: 2.4, long: 0.63 },
  breaker: { slot: 'primary', name: 'Bellmouth', cost: 2, stats: [88, 22, 24, 56], v0: 120, kg: 4.2, long: 0.66 },
  tricore: { slot: 'primary', name: 'Three-Eye', cost: 3, stats: [58, 55, 76, 58], v0: 150, kg: 3.9, long: 0.67 },
  farsight: { slot: 'primary', name: 'Inkneedle', cost: 4, stats: [98, 14, 100, 44], v0: 420, kg: 5.1, long: 1.33 },
  comet: { slot: 'primary', name: 'Firecrow', cost: 5, stats: [100, 16, 60, 42], v0: 45, kg: 6.2, long: 0.82 },
  // ---------------- secondaries ----------------
  sidekick: { slot: 'secondary', name: 'Sparrow', cost: 0, stats: [52, 44, 50, 84], v0: 85, kg: 0.9, long: 0.32 },
  zip: { slot: 'secondary', name: 'Cicada', cost: 2, stats: [32, 94, 30, 88], v0: 75, kg: 0.8, long: 0.30 },
  verdict: { slot: 'secondary', name: 'Gavel', cost: 3, stats: [82, 26, 70, 70], v0: 180, kg: 1.7, long: 0.37 },
  // ---------------- melee ----------------
  shiv: { slot: 'melee', name: 'Papercut', cost: 0, stats: [40, 90, 8, 100], kg: 0.25, long: 0.39 },
  arcblade: { slot: 'melee', name: 'Gale Fan', cost: 3, stats: [66, 58, 12, 86], kg: 0.7, long: 0.37 },
  quake: { slot: 'melee', name: 'Toll', cost: 4, stats: [96, 22, 14, 60], kg: 7.5, long: 1.36 },
  // ---------------- utility ----------------
  frag: { slot: 'utility', name: 'Firecracker', cost: 0, stats: [90, 20, 50, 0], v0: 13, kg: 0.45, long: 0.16 },
  stun: { slot: 'utility', name: 'Soul Bell', cost: 2, stats: [12, 20, 60, 0], v0: 13, kg: 0.55, long: 0.15 },
  medi: { slot: 'utility', name: 'Tea Gourd', cost: 3, stats: [0, 15, 0, 0], kg: 0.6, long: 0.2 },
  dash: { slot: 'utility', name: 'Paper Echo', cost: 3, stats: [0, 60, 0, 100] }
};

var SLOTS = ['primary', 'secondary', 'melee', 'utility'];
var WEAPON_IDS = Object.keys(WEAPONS);
var slowest = 9, fastest = 0, wi, ww, arm;
for (wi = 0; wi < WEAPON_IDS.length; wi++) {
  ww = WEAPONS[WEAPON_IDS[wi]]; arm = ARMS[WEAPON_IDS[wi]];
  ww.id = WEAPON_IDS[wi];
  ww.desc = TX.WEAPONS[ww.id].desc; ww.lore = TX.WEAPONS[ww.id].lore;      // [Chinese, English], see T.of
  for (var ak in arm) ww[ak] = arm[ak];
  if (ww.mob) { slowest = Math.min(slowest, ww.mob); fastest = Math.max(fastest, ww.mob); }
}
// how fast one runs with it in hand
for (wi = 0; wi < WEAPON_IDS.length; wi++) { ww = WEAPONS[WEAPON_IDS[wi]]; if (ww.mob) ww.stats[3] = Math.round(22 + 78 * (ww.mob - slowest) / (fastest - slowest)); }

/**
 * Finishes: real surface techniques for the lacquered parts of a weapon. rarity 0 plain .. 3 masterpiece.
 * body = lacquered parts, accent = metal fittings, glow = inlay and painted pattern (only the masterpieces give off a
 * faint light of their own). own = keep the colours its maker gave it.
 */
var FINISHES = {
  stock: { name: "Maker's Own", rarity: 0, body: 0x8f2a1e, accent: 0xb48a46, glow: 0xd9b46a, own: 1 },
  slate: { name: 'Black Lacquer', rarity: 0, body: 0x1d1a1a, accent: 0x8a857c, glow: 0x5f5950 },
  dune: { name: 'Bamboo Skin', rarity: 0, body: 0xb3975a, accent: 0x7d6236, glow: 0xdcc88e },
  moss: { name: 'Old Verdigris', rarity: 0, body: 0x4f7466, accent: 0x8a6a3e, glow: 0x9dc4b1 },
  rust: { name: 'Vermilion Lacquer', rarity: 0, body: 0xa82b1c, accent: 0xb98f47, glow: 0xd8ae62 },
  frost: { name: 'Frosted Silver', rarity: 0, body: 0xb4b8ba, accent: 0xd9dcdd, glow: 0xeef0ef },
  ember: { name: 'Gilt Black', rarity: 1, body: 0x171314, accent: 0xc2933e, glow: 0xe0b45c },
  tide: { name: 'Blue Calico', rarity: 1, body: 0x24416c, accent: 0xa9a79b, glow: 0xdde3e4 },
  bloom: { name: 'Fallen Plum', rarity: 1, body: 0xcf9d95, accent: 0xb28552, glow: 0xf4ddd4 },
  volt: { name: 'Amber Lacquer', rarity: 1, body: 0xbd7a22, accent: 0x7f5730, glow: 0xf0c469 },
  nebula: { name: 'Mother-of-Pearl', rarity: 2, body: 0x1a1820, accent: 0xb3aebb, glow: 0xa9d0cb },
  magma: { name: 'Carved Cinnabar', rarity: 2, body: 0x97201a, accent: 0xb2873a, glow: 0xd2604a },
  aurora: { name: 'Celadon', rarity: 2, body: 0x8bb09c, accent: 0xb1965c, glow: 0xd6e4d2 },
  solaris: { name: 'Gold Leaf', rarity: 3, body: 0xc99a3b, accent: 0xe3c680, glow: 0xffe3a0 },
  voidstar: { name: 'Star Glaze', rarity: 3, body: 0x10131f, accent: 0x857446, glow: 0x6f9fd8 },
  // earned, never found in cases
  warden: { name: 'Gold-Mended', rarity: 2, body: 0x3b3431, accent: 0xd3a850, glow: 0xf0cd80, excl: 'story' },
  prism: { name: 'Blue & White', rarity: 2, body: 0xe9ebe6, accent: 0x9aa2a8, glow: 0x33579c, excl: 'season' },
  starforged: { name: 'Foldfire', rarity: 3, body: 0x1c1213, accent: 0xdcab4e, glow: 0xff7f3a, excl: 'season' }
};
var FINISH_IDS = Object.keys(FINISHES);
for (var fi = 0; fi < FINISH_IDS.length; fi++) FINISHES[FINISH_IDS[fi]].id = FINISH_IDS[fi];

/** col reads on paper, hi on dark ground */
var RARITY = [
  { name: 'Plain', col: 0x75644f, hi: 0xcdbd9f, odds: 0.60, dupe: 50 },
  { name: 'Fine', col: 0x2f5d7e, hi: 0x8fbcd6, odds: 0.28, dupe: 120 },
  { name: 'Rare', col: 0x733f7a, hi: 0xc79ad0, odds: 0.10, dupe: 300 },
  { name: 'Masterpiece', col: 0x9a6a12, hi: 0xf0c869, odds: 0.02, dupe: 800 }
];

var CAPSULE_COST = 400;

/** Robe dyes: body = robe, trim = lining and paper scraps (the scarf keeps the colours of the house). own = the colours of the courier's own house. */
var PALETTES = {
  glacier: { name: 'House Colours', body: 0x37302e, trim: 0xb3301f, cost: 0, own: 1 },
  onyx: { name: 'Pine Soot', body: 0x222025, trim: 0x8b8175, cost: 300 },
  citrus: { name: 'Gardenia', body: 0xc9922a, trim: 0x54361f, cost: 300 },
  rose: { name: 'Madder', body: 0x8c2f32, trim: 0xdcb48a, cost: 450 },
  jade: { name: 'Young Bamboo', body: 0x56745a, trim: 0xd8cca2, cost: 450 },
  royal: { name: 'Gromwell', body: 0x54406c, trim: 0xc49d49, cost: 600 },
  // earned, not for sale
  dawn: { name: 'Morning Glow', body: 0xcf8264, trim: 0x3c3a63, cost: 0, excl: 'season' },
  zenith: { name: 'One Robe', body: 0xece1cf, trim: 0xa03038, cost: 0, excl: 'story' }
};
var PALETTE_IDS = Object.keys(PALETTES);

/** The two houses of couriers. Team a wears the player's choice, team b the other one. */
var COURIERS = {
  ibis: { id: 'ibis', name: 'Ibis', body: 0x37302e, trim: 0xb3301f, desc: TX.COURIERS.ibis.desc },
  hart: { id: 'hart', name: 'Hart', body: 0x2c3150, trim: 0x7d5a98, desc: TX.COURIERS.hart.desc }
};
var COURIER_IDS = ['ibis', 'hart'];

/** Rating tiers: the tally a courier is trusted with. col reads on paper, hi on dark ground. */
var TIERS = [
  { name: 'Bamboo Tally', min: 0, col: 0x5f7038, hi: 0xb9c98a },
  { name: 'Iron Tally', min: 300, col: 0x5b5a58, hi: 0xb8b7b3 },
  { name: 'Bronze Tally', min: 600, col: 0x8a5526, hi: 0xe0a873 },
  { name: 'Silver Tally', min: 900, col: 0x5d6b74, hi: 0xd3dde2 },
  { name: 'Gold Tally', min: 1200, col: 0x94690f, hi: 0xf0cb70 },
  { name: 'Jade Tally', min: 1500, col: 0x2f7257, hi: 0x9fdcbd },
  { name: 'Crane Tally', min: 1800, col: 0xa92b1d, hi: 0xff9a7c }
];

function tierOf(rating) {
  var t = 0;
  for (var i = 0; i < TIERS.length; i++) if (rating >= TIERS[i].min) t = i;
  var tier = TIERS[t];
  var div = 0, next = null, prog = 1;
  if (t < TIERS.length - 1) {
    var span = (TIERS[t + 1].min - tier.min) / 3;
    div = Math.min(2, Math.floor((rating - tier.min) / span));
    next = tier.min + (div + 1) * span;
    prog = (rating - (tier.min + div * span)) / span;
  }
  return { index: t, name: tier.name, col: tier.col, hi: tier.hi, div: div, label: tier.name + (t < TIERS.length - 1 ? ' ' + ['I', 'II', 'III'][div] : ''), roman: t < TIERS.length - 1 ? ' ' + ['I', 'II', 'III'][div] : '', next: next, prog: prog };
}

function xpForLevel(lvl) { return Math.min(2400, 260 + (lvl - 1) * 110); }

/** Reward granted when reaching `lvl` (shards = Stardust, cores = Maker's Seals, capsules = lacquer cases). */
function levelReward(lvl) {
  var r = { shards: 100 + Math.min(300, lvl * 10), cores: 1, capsules: 0 };
  if (lvl % 3 === 0) r.capsules = 1;
  if (lvl % 5 === 0) r.cores = 2;
  return r;
}

var MODES = {
  duel: { name: 'Duel', tag: '1v1', team: 1, target: 5 },
  doubles: { name: 'Doubles', tag: '2v2', team: 2, target: 4 },
  trios: { name: 'Trios', tag: '3v3', team: 3, target: 4 }
};
var MODE_IDS = ['duel', 'doubles', 'trios'];
// special playlists (not part of the ranked rotation)
MODES.arcade = { name: "Today's Twist", tag: '2v2', team: 2, target: 3, special: true };
MODES.story = { name: 'The Letter of Eight Folds', tag: '1v1', team: 1, target: 3, special: true };
MODES.crossing = { name: 'The Crossing', tag: '', team: 1, target: 99, special: true };

/**
 * Honours: feats that pay bonus XP during a match. tier 1..3 picks the fanfare and the ink: black, cinnabar, gold.
 * desc = what it is given for, just as _killMedals and _roundMedals in events.js decide it.
 */
var MEDALS = {
  first: { name: 'First Strike', desc: 'In teams, make the first fold of a round', tier: 1, xp: 10, icon: 'bolt' },
  head: { name: 'Bullseye', desc: 'Fold a rival with a hit to the mask', tier: 1, xp: 8, icon: 'head' },
  boom: { name: 'Thunderclap', desc: 'Fold a rival with a blast', tier: 1, xp: 10, icon: 'orb' },
  shard: { name: 'Crane Catcher', desc: 'Touch a Golden Crane, or bring it down', tier: 1, xp: 10, icon: 'crane' },
  sky: { name: 'Mid-Air', desc: 'Fold a rival while in the air', tier: 2, xp: 15, icon: 'jump' },
  long: { name: 'A Hundred Paces', desc: 'Fold a rival over 20 metres away', tier: 2, xp: 15, icon: 'aim' },
  close: { name: 'By a Thread', desc: 'Fold a rival with a fifth of your health or less', tier: 2, xp: 15, icon: 'plus' },
  blade: { name: 'Up Close', desc: 'Fold a rival with a melee weapon', tier: 2, xp: 15, icon: 'blade' },
  surge: { name: 'On the Wing', desc: "Fold a rival while you have the crane's favour", tier: 2, xp: 15, icon: 'crane' },
  payback: { name: 'Return to Sender', desc: 'In teams, fold the rival who last folded you', tier: 2, xp: 15, icon: 'letter' },
  flawless: { name: 'Not a Crease', desc: 'Win a round without a scratch', tier: 2, xp: 20, icon: 'fold' },
  double: { name: 'Double Fold', desc: 'Fold two rivals within 4.5 seconds', tier: 2, xp: 20, icon: 'fire' },
  fire: { name: 'On Fire', desc: 'Fold three rivals without being folded', tier: 2, xp: 20, icon: 'flame' },
  triple: { name: 'Triple Fold', desc: 'Fold three rivals within 4.5 seconds', tier: 3, xp: 40, icon: 'fire' },
  unstop: { name: 'Unstoppable', desc: 'Fold five rivals without being folded', tier: 3, xp: 40, icon: 'flame' },
  clutch: { name: 'Against the Odds', desc: 'Win a round as the last of your side', tier: 3, xp: 35, icon: 'water' },
  ace: { name: 'Clean Sweep', desc: 'In teams, fold every rival of a round yourself', tier: 3, xp: 40, icon: 'crown' },
  comeback: { name: 'Turned Tide', desc: 'Come back from far behind and win', tier: 3, xp: 40, icon: 'up' }
};
var MEDAL_IDS = Object.keys(MEDALS);
for (var mi = 0; mi < MEDAL_IDS.length; mi++) MEDALS[MEDAL_IDS[mi]].id = MEDAL_IDS[mi];

/** Overdrive ("the crane's favour"): the buff the Golden Crane gives to whoever catches it. */
var OVERDRIVE = { time: 8, dmg: 1.25, speed: 1.12, heal: 30 };

/**
 * Twists on the rules: name, text and icon. "Today's Twist" plays one per day, some story chapters use them too.
 * What each of them changes is set in RULES in events.js under the same (old) ids.
 */
var MUTATORS = {
  lowgrav: { name: 'Mountain Wind', desc: 'A gale sweeps the court. Darts drift, so aim upwind.', icon: 'wind' },
  glass: { name: 'Thin Paper', desc: 'Everyone is folded from thin paper. Every hit counts double.', icon: 'fold' },
  storm: { name: 'Flight of Cranes', desc: 'One Golden Crane after another, all round long.', icon: 'crane' },
  turbo: { name: 'Light Packs', desc: 'No luggage today. Everyone moves and reloads faster.', icon: 'bolt' },
  leech: { name: 'Second Wind', desc: 'Every hit you land gives you back some of your strength.', icon: 'gourd' },
  rockets: { name: 'Night of Firecrows', desc: 'A Firecrow for everyone. Keep off the walls.', icon: 'orb' },
  hunter: { name: 'Between the Eyes', desc: 'Hits to the mask count for far more.', icon: 'head' }
};
var ARCADE = ['lowgrav', 'glass', 'storm', 'turbo', 'leech', 'rockets', 'hunter'];
function arcadeOf(dayNumber) { return ARCADE[((dayNumber % ARCADE.length) + ARCADE.length) % ARCADE.length]; }

/** Story: eight duels, one fold of the letter each. The lines are in texts.js. */
var STORY = [
  { name: 'At the Gate', warden: 'Xiaoman', title: 'Gate Apprentice', map: 'court', skill: -0.45, palette: 'citrus', mut: '',
    loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' }, reward: { shards: 200, cores: 1 } },
  { name: 'An Old Dye', warden: 'Madam Qian', title: 'Master Dyer', map: 'foundry', skill: -0.35, palette: 'rose', mut: '',
    loadout: { primary: 'breaker', secondary: 'zip', melee: 'quake', utility: 'frag' }, reward: { shards: 250, capsules: 1 } },
  { name: 'A Lantern Left Lit', warden: 'Tingxue', title: 'Lantern Keeper', map: 'hollow', skill: -0.1, palette: 'jade', mut: 'lowgrav',
    loadout: { primary: 'hornet', secondary: 'sidekick', melee: 'arcblade', utility: 'dash' }, reward: { shards: 300, cores: 1 } },
  { name: 'The Unfinished Game', warden: 'Luozi', title: 'Go Player', map: 'court', skill: 0.15, palette: 'royal', mut: 'storm',
    loadout: { primary: 'tricore', secondary: 'verdict', melee: 'shiv', utility: 'stun' }, reward: { shards: 300, finish: 'warden' } },
  { name: 'Outrunning the Wind', warden: 'Chiyu', title: 'Fastest in Saffron', map: 'foundry', skill: 0.35, palette: 'dawn', mut: 'turbo',
    loadout: { primary: 'hornet', secondary: 'zip', melee: 'arcblade', utility: 'dash' }, reward: { shards: 350, cores: 2 } },
  { name: 'The Wrong Drawer', warden: 'Mo Shou', title: 'Keeper of Letters', map: 'hollow', skill: 0.5, palette: 'onyx', mut: 'hunter',
    loadout: { primary: 'farsight', secondary: 'verdict', melee: 'shiv', utility: 'medi' }, reward: { shards: 400, capsules: 1 } },
  { name: 'The Silent Bell', warden: 'Zhenyue', title: 'Bell Striker', map: 'court', skill: 0.7, palette: 'citrus', mut: 'glass',
    loadout: { primary: 'comet', secondary: 'verdict', melee: 'quake', utility: 'frag' }, reward: { shards: 450, cores: 2 } },
  { name: 'Plum Blossom Night', warden: 'Wenren Ji', title: 'Master of the Bell', map: 'hollow', skill: 0.88, palette: 'zenith', mut: 'storm',
    loadout: { primary: 'tricore', secondary: 'verdict', melee: 'arcblade', utility: 'medi' }, reward: { shards: 800, cores: 3, capsules: 2, palette: 'zenith' } }
];
for (var si = 0; si < STORY.length; si++) for (var tk in TX.CHAPTERS[si]) STORY[si][tk] = TX.CHAPTERS[si][tk];

/** The Foldfire Book: free rewards for XP earned in any mode. It never expires. */
var SEASON = { id: 's1', name: 'Foldfire', per: 420, tiers: [] };
(function () {
  for (var i = 1; i <= 30; i++) {
    var r;
    if (i === 10) r = { palette: 'dawn' };
    else if (i === 20) r = { finish: 'prism' };
    else if (i === 30) r = { finish: 'starforged', capsules: 1 };
    else if (i % 5 === 0) r = { capsules: 1, cores: 1 };
    else if (i % 3 === 0) r = { cores: 1 };
    else r = { shards: 100 + i * 10 };
    SEASON.tiers.push(r);
  }
})();

/** Daily mission pool. type keys are matched against match stats in save.js. */
var MISSIONS = [
  { id: 'win2', type: 'wins', goal: 2, text: 'Win {n} matches', shards: 220, xp: 300 },
  { id: 'win1', type: 'wins', goal: 1, text: 'Win {n} match', shards: 140, xp: 200 },
  { id: 'play3', type: 'matches', goal: 3, text: 'Play {n} matches', shards: 150, xp: 220 },
  { id: 'rounds6', type: 'rounds', goal: 6, text: 'Win {n} rounds', shards: 150, xp: 220 },
  { id: 'elim10', type: 'kills', goal: 10, text: 'Beat {n} rivals', shards: 160, xp: 240 },
  { id: 'elim18', type: 'kills', goal: 18, text: 'Beat {n} rivals', shards: 240, xp: 340 },
  { id: 'head4', type: 'headshots', goal: 4, text: 'Beat {n} rivals with a hit to the mask', shards: 220, xp: 320 },
  { id: 'dmg2k', type: 'damage', goal: 2000, text: 'Deal {n} damage', shards: 170, xp: 240 },
  { id: 'prim6', type: 'kills_primary', goal: 6, text: 'Beat {n} rivals with your primary weapon', shards: 150, xp: 220 },
  { id: 'sec4', type: 'kills_secondary', goal: 4, text: 'Beat {n} rivals with your secondary weapon', shards: 200, xp: 280 },
  { id: 'melee2', type: 'kills_melee', goal: 2, text: 'Beat {n} rivals up close', shards: 240, xp: 320 },
  { id: 'util3', type: 'utility', goal: 3, text: 'Use your tool {n} times', shards: 120, xp: 180 },
  { id: 'flawless', type: 'flawless', goal: 1, text: 'Win a round without a scratch', shards: 200, xp: 260 },
  { id: 'streak2', type: 'wins', goal: 3, text: 'Win {n} matches', shards: 320, xp: 420 },
  { id: 'shard2', type: 'shards', goal: 2, text: 'Catch {n} Golden Cranes', shards: 180, xp: 260 },
  { id: 'medal6', type: 'medals', goal: 6, text: 'Earn {n} honours', shards: 200, xp: 280 }
];

var DAILY_LOGIN = [
  { shards: 100 }, { cores: 1 }, { shards: 200 }, { capsules: 1 }, { shards: 300 }, { cores: 2 }, { capsules: 1, shards: 500 }
];

/** Road names of the AI couriers; shown through T() */
var BOT_NAMES = ['Kestrel', 'Thrush', 'Magpie', 'Heron', 'Oriole', 'Skylark', 'Old Crow', 'White Egret', 'Night Heron', 'Swift',
  'Juniper', 'Old Pine', 'Sweet Olive', 'Wild Ginger', 'Reed Flute', 'Water Chestnut', 'Lotus Root', 'Maple', 'Bitter Tea', 'Persimmon',
  'First Snow', 'Late Frost', 'Drizzle', 'Thaw', 'South Wind', 'Morning Star', 'Thin Mist', 'Harvest Moon', 'Dew', 'Long Night',
  'Paper Kite', 'Inkstone', 'Straw Hat', 'Oil Lamp', 'Bamboo Raft', 'Copper Coin', 'Wax Seal', 'Clay Whistle', 'Tea Smoke', 'Stone Lion'];

var MAPS = {
  court: { name: 'Whitebell Pass' }, foundry: { name: 'Saffron Works' }, hollow: { name: 'Moonfall Orchard' }, sunken: { name: 'Sunken Bell' }
};
for (var mk in MAPS) { MAPS[mk].desc = TX.COURTS[mk].desc; MAPS[mk].lore = TX.COURTS[mk].lore; MAPS[mk].tip = TX.COURTS[mk].tip; }
/** A court is offered when its scene is in the package. */
var FILES = require('./manifest');
var MAP_IDS = ['court', 'foundry', 'hollow', 'sunken'].filter(function (id) { return FILES[id] && FILES[id].files.some(function (f) { return /scene\.bin$/.test(f[0]); }); });
/** The stamp of each court; a picture, so it is the same in both languages */
var COURT_SEAL = { court: '白钟', foundry: '番红', hollow: '月落', sunken: '沉钟' };

/** Age mark of the title picture and the lobby (China's 适龄提示). Empty = none is shown, as the owner wants it: the rating is chosen in the store. tools/set-listing.js --age sets one. */
var AGE_RATING = '';

module.exports = {
  AGE_RATING: AGE_RATING,
  MEDALS: MEDALS, MEDAL_IDS: MEDAL_IDS, OVERDRIVE: OVERDRIVE, MUTATORS: MUTATORS, ARCADE: ARCADE, arcadeOf: arcadeOf,
  PROLOGUE: TX.PROLOGUE, EPILOGUE: TX.EPILOGUE, TIPS: TX.TIPS, STORY: STORY, SEASON: SEASON,
  MAX_HP: MAX_HP, WEAPONS: WEAPONS, WEAPON_IDS: WEAPON_IDS, SLOTS: SLOTS,
  FINISHES: FINISHES, FINISH_IDS: FINISH_IDS, RARITY: RARITY, CAPSULE_COST: CAPSULE_COST,
  PALETTES: PALETTES, PALETTE_IDS: PALETTE_IDS, COURIERS: COURIERS, COURIER_IDS: COURIER_IDS,
  TIERS: TIERS, tierOf: tierOf, xpForLevel: xpForLevel, levelReward: levelReward,
  MODES: MODES, MODE_IDS: MODE_IDS, MISSIONS: MISSIONS, DAILY_LOGIN: DAILY_LOGIN,
  BOT_NAMES: BOT_NAMES, MAPS: MAPS, MAP_IDS: MAP_IDS, COURT_SEAL: COURT_SEAL
};
