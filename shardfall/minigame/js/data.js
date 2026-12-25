'use strict';
/**
 * Static game data for SHARDFALL: weapons, finishes, ranks, missions, modes.
 * Everything here is original to this game.
 */

var MAX_HP = 150;

/**
 * Weapon definitions.
 *  kind: auto | semi | burst | shotgun | sniper | launcher | melee | throw | heal | dash
 *  spread values are half-angles in degrees. range = [falloff start, falloff end] in metres.
 */
var WEAPONS = {
  // ---------------- primaries ----------------
  pulsar: {
    slot: 'primary', name: 'Pulsar', kind: 'auto', desc: 'Balanced pulse rifle. Reliable at every range and easy to control.',
    dmg: 16, hs: 1.5, rpm: 600, mag: 30, reload: 1.9, pellets: 1,
    spread: 0.5, moveSpread: 1.1, bloom: 0.2, bloomMax: 2.0, adsMul: 0.4, recoil: 0.5,
    range: [20, 48], minMul: 0.6, zoom: 1.3, mob: 1.0, cost: 0, snd: 'rifle', tracer: 0x66e6ff,
    stats: [48, 62, 68, 60]
  },
  hornet: {
    slot: 'primary', name: 'Hornet', kind: 'auto', desc: 'Compact SMG with a furious fire rate. Shreds up close, fades at range.',
    dmg: 11.5, hs: 1.4, rpm: 900, mag: 34, reload: 1.7, pellets: 1,
    spread: 1.0, moveSpread: 0.8, bloom: 0.17, bloomMax: 2.6, adsMul: 0.55, recoil: 0.35,
    range: [10, 26], minMul: 0.45, zoom: 1.2, mob: 1.06, cost: 2, snd: 'smg', tracer: 0xffe066,
    stats: [36, 86, 40, 78]
  },
  breaker: {
    slot: 'primary', name: 'Breaker', kind: 'shotgun', desc: 'Pump scattergun. Nine pellets of bad news for anyone within arm\'s reach.',
    dmg: 9.5, hs: 1.25, rpm: 78, mag: 6, reload: 2.3, pellets: 9,
    spread: 4.0, moveSpread: 0.4, bloom: 0, bloomMax: 0, adsMul: 0.8, recoil: 2.6,
    range: [7, 18], minMul: 0.25, zoom: 1.15, mob: 0.98, cost: 2, snd: 'shotgun', tracer: 0xffb066,
    stats: [88, 22, 24, 56]
  },
  tricore: {
    slot: 'primary', name: 'Tricore', kind: 'burst', desc: 'Three-round burst rifle. Land the whole burst and the duel is nearly over.',
    dmg: 19, hs: 1.5, rpm: 900, burst: 3, burstGap: 0.34, mag: 27, reload: 2.0, pellets: 1,
    spread: 0.35, moveSpread: 1.2, bloom: 0.14, bloomMax: 1.2, adsMul: 0.35, recoil: 0.55,
    range: [24, 55], minMul: 0.65, zoom: 1.45, mob: 1.0, cost: 3, snd: 'burst', tracer: 0x8cff9a,
    stats: [58, 55, 76, 58]
  },
  farsight: {
    slot: 'primary', name: 'Farsight', kind: 'sniper', desc: 'Scoped rail rifle. One clean headshot ends the round. Miss and you are exposed.',
    dmg: 90, hs: 2.0, rpm: 46, mag: 5, reload: 2.6, pellets: 1,
    spread: 3.4, moveSpread: 2.4, bloom: 0, bloomMax: 0, adsMul: 0, recoil: 3.2,
    range: [60, 120], minMul: 0.85, zoom: 3.6, scope: true, mob: 0.94, cost: 4, snd: 'sniper', tracer: 0xff7de6,
    stats: [96, 12, 100, 44]
  },
  comet: {
    slot: 'primary', name: 'Comet', kind: 'launcher', desc: 'Plasma launcher. Slow shots, big splash. Aim at their feet.',
    dmg: 70, splash: 80, radius: 4.5, hs: 1, rpm: 55, mag: 3, reload: 2.8, pellets: 1,
    spread: 0.4, moveSpread: 0.5, bloom: 0, bloomMax: 0, adsMul: 0.6, recoil: 2.8,
    range: [100, 200], minMul: 1, zoom: 1.2, mob: 0.93, cost: 5, snd: 'launch', tracer: 0xff9a3d,
    projSpeed: 42, projGravity: 4,
    stats: [92, 16, 60, 42]
  },
  // ---------------- secondaries ----------------
  sidekick: {
    slot: 'secondary', name: 'Sidekick', kind: 'semi', desc: 'Trusty sidearm. Quick to draw and accurate when you pace your shots.',
    dmg: 24, hs: 1.6, rpm: 330, mag: 12, reload: 1.3, pellets: 1,
    spread: 0.7, moveSpread: 0.7, bloom: 0.5, bloomMax: 2.4, adsMul: 0.5, recoil: 0.9,
    range: [14, 34], minMul: 0.55, zoom: 1.2, mob: 1.08, cost: 0, snd: 'pistol', tracer: 0x9fe8ff,
    stats: [52, 44, 50, 84]
  },
  zip: {
    slot: 'secondary', name: 'Zip', kind: 'auto', desc: 'Pocket machine pistol. Empties its mag in a blink — make it count.',
    dmg: 10, hs: 1.35, rpm: 1050, mag: 22, reload: 1.35, pellets: 1,
    spread: 1.6, moveSpread: 0.7, bloom: 0.2, bloomMax: 3.0, adsMul: 0.6, recoil: 0.4,
    range: [7, 20], minMul: 0.4, zoom: 1.15, mob: 1.1, cost: 2, snd: 'smg2', tracer: 0xfff09a,
    stats: [32, 94, 30, 88]
  },
  verdict: {
    slot: 'secondary', name: 'Verdict', kind: 'semi', desc: 'Heavy hand cannon. Slow, loud and final.',
    dmg: 56, hs: 1.75, rpm: 115, mag: 6, reload: 2.2, pellets: 1,
    spread: 0.5, moveSpread: 1.0, bloom: 1.6, bloomMax: 3.2, adsMul: 0.4, recoil: 2.4,
    range: [22, 50], minMul: 0.6, zoom: 1.3, mob: 1.04, cost: 3, snd: 'heavy', tracer: 0xffc266,
    stats: [82, 26, 70, 70]
  },
  // ---------------- melee ----------------
  shiv: {
    slot: 'melee', name: 'Shiv', kind: 'melee', desc: 'Light combat knife. Fast slashes, and you sprint faster with it drawn.',
    dmg: 50, rate: 0.36, reach: 2.6, windup: 0.08, mob: 1.16, cost: 0, snd: 'slash', stats: [40, 90, 8, 100]
  },
  arcblade: {
    slot: 'melee', name: 'Arcblade', kind: 'melee', desc: 'Energy sabre that lunges at your target. Two cuts decide most fights.',
    dmg: 75, rate: 0.62, reach: 3.0, windup: 0.12, lunge: 6, mob: 1.1, cost: 3, snd: 'slash2', stats: [66, 58, 12, 86]
  },
  quake: {
    slot: 'melee', name: 'Quake Hammer', kind: 'melee', desc: 'Two-handed hammer. Slow wind-up, shockwave finish that hits everything in front.',
    dmg: 110, rate: 1.1, reach: 3.2, windup: 0.28, aoe: 3.2, mob: 1.02, cost: 4, snd: 'smash', stats: [96, 22, 14, 60]
  },
  // ---------------- utility ----------------
  frag: {
    slot: 'utility', name: 'Frag Orb', kind: 'throw', desc: 'Bouncing explosive. Flush enemies out of cover.',
    dmg: 120, radius: 5.5, fuse: 1.7, cd: 14, cost: 0, snd: 'throw', stats: [90, 20, 50, 0]
  },
  stun: {
    slot: 'utility', name: 'Stun Orb', kind: 'throw', desc: 'Dazzles and slows everyone caught in the pulse. Follow up fast.',
    dmg: 12, radius: 6.5, fuse: 1.2, stunTime: 2.4, cd: 16, cost: 2, snd: 'throw', stats: [12, 20, 60, 0]
  },
  medi: {
    slot: 'utility', name: 'Medi-Cell', kind: 'heal', desc: 'Restores 60 health over two seconds. Break line of sight first.',
    heal: 60, healTime: 2.2, cd: 20, cost: 3, snd: 'heal', stats: [0, 15, 0, 0]
  },
  dash: {
    slot: 'utility', name: 'Dash Core', kind: 'dash', desc: 'Instant burst of speed in the direction you are moving.',
    cd: 7, cost: 3, snd: 'dash', stats: [0, 60, 0, 100]
  }
};

var SLOTS = ['primary', 'secondary', 'melee', 'utility'];
var WEAPON_IDS = Object.keys(WEAPONS);
for (var wi = 0; wi < WEAPON_IDS.length; wi++) WEAPONS[WEAPON_IDS[wi]].id = WEAPON_IDS[wi];

/** Finishes recolour any weapon. rarity: 0 common, 1 rare, 2 epic, 3 legendary. */
var FINISHES = {
  stock: { name: 'Factory', rarity: 0, body: 0x2c3242, accent: 0x8f9bb8, glow: 0x3fd8ff },
  slate: { name: 'Slate', rarity: 0, body: 0x4a5266, accent: 0xc9d1e6, glow: 0xdfe8ff },
  dune: { name: 'Dune', rarity: 0, body: 0x8a7350, accent: 0xe3cfa0, glow: 0xfff0b8 },
  moss: { name: 'Moss', rarity: 0, body: 0x3d5238, accent: 0x9cc27a, glow: 0xc8ff7a },
  rust: { name: 'Rust', rarity: 0, body: 0x5c3a2c, accent: 0xd98a52, glow: 0xffb45a },
  frost: { name: 'Frost', rarity: 0, body: 0xdfe8f4, accent: 0x8ec5ef, glow: 0x8ff0ff },
  ember: { name: 'Ember', rarity: 1, body: 0x1d1a1c, accent: 0xff6a2b, glow: 0xffb300 },
  tide: { name: 'Tide', rarity: 1, body: 0x12305a, accent: 0x2fd3c4, glow: 0x66fff0 },
  bloom: { name: 'Bloom', rarity: 1, body: 0xf6e9f0, accent: 0xff6fae, glow: 0xff9fd0 },
  volt: { name: 'Volt', rarity: 1, body: 0x1b1b1f, accent: 0xffe033, glow: 0xfff566 },
  nebula: { name: 'Nebula', rarity: 2, body: 0x2a1458, accent: 0x9b5cff, glow: 0x4ff0ff },
  magma: { name: 'Magma', rarity: 2, body: 0x2a0d0d, accent: 0xff3b2b, glow: 0xffa21f },
  aurora: { name: 'Aurora', rarity: 2, body: 0x0e3340, accent: 0x38f5a2, glow: 0xc38bff },
  solaris: { name: 'Solaris', rarity: 3, body: 0xfff6e0, accent: 0xffc531, glow: 0xfff1a8 },
  voidstar: { name: 'Voidstar', rarity: 3, body: 0x08080e, accent: 0xff2fb0, glow: 0xff6bff },
  // earned, never found in Capsules
  warden: { name: 'Warden', rarity: 2, body: 0x1c2236, accent: 0xe8eefc, glow: 0x7cc4ff, excl: 'story' },
  prism: { name: 'Prism', rarity: 2, body: 0xf2f6ff, accent: 0x7af0e0, glow: 0xff8ad8, excl: 'season' },
  starforged: { name: 'Starforged', rarity: 3, body: 0x10142c, accent: 0xffd76a, glow: 0x9ff4ff, excl: 'season' }
};
var FINISH_IDS = Object.keys(FINISHES);
for (var fi = 0; fi < FINISH_IDS.length; fi++) FINISHES[FINISH_IDS[fi]].id = FINISH_IDS[fi];

var RARITY = [
  { name: 'Common', col: 0x9fb0d4, odds: 0.60, dupe: 50 },
  { name: 'Rare', col: 0x3fb0ff, odds: 0.28, dupe: 120 },
  { name: 'Epic', col: 0xb46bff, odds: 0.10, dupe: 300 },
  { name: 'Legendary', col: 0xffc531, odds: 0.02, dupe: 800 }
];

var CAPSULE_COST = 400;

/** Striker (avatar) colour schemes. */
var PALETTES = {
  glacier: { name: 'Glacier', body: 0xe6ecf5, trim: 0x55617f, cost: 0 },
  onyx: { name: 'Onyx', body: 0x2a2e3c, trim: 0x8892ad, cost: 300 },
  citrus: { name: 'Citrus', body: 0xffd23f, trim: 0x3b3320, cost: 300 },
  rose: { name: 'Rose', body: 0xff8fb5, trim: 0x5a2a45, cost: 450 },
  jade: { name: 'Jade', body: 0x4fd6a0, trim: 0x1f4a44, cost: 450 },
  royal: { name: 'Royal', body: 0x6b4fd8, trim: 0xf2c94c, cost: 600 },
  // earned, not for sale
  dawn: { name: 'Dawn', body: 0xffb27a, trim: 0x3a2a5c, cost: 0, excl: 'season' },
  zenith: { name: 'Zenith', body: 0x14182e, trim: 0xffd76a, cost: 0, excl: 'story' }
};
var PALETTE_IDS = Object.keys(PALETTES);

/** Rating tiers. */
var TIERS = [
  { name: 'Spark', min: 0, col: 0x9fb0d4 },
  { name: 'Ember', min: 300, col: 0xff9a3d },
  { name: 'Blaze', min: 600, col: 0xff5263 },
  { name: 'Storm', min: 900, col: 0x3fb0ff },
  { name: 'Nova', min: 1200, col: 0xb46bff },
  { name: 'Zenith', min: 1500, col: 0x51f5a1 },
  { name: 'Apex', min: 1800, col: 0xffc531 }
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
  return { index: t, name: tier.name, col: tier.col, div: div, label: tier.name + (t < TIERS.length - 1 ? ' ' + ['I', 'II', 'III'][div] : ''), roman: t < TIERS.length - 1 ? ' ' + ['I', 'II', 'III'][div] : '', next: next, prog: prog };
}

function xpForLevel(lvl) { return Math.min(2400, 260 + (lvl - 1) * 110); }

/** Reward granted when reaching `lvl`. */
function levelReward(lvl) {
  var r = { shards: 100 + Math.min(300, lvl * 10), cores: 1, capsules: 0 };
  if (lvl % 3 === 0) r.capsules = 1;
  if (lvl % 5 === 0) r.cores = 2;
  return r;
}

var MODES = {
  duel: { name: 'Duel', tag: '1v1', team: 1, target: 5, desc: 'One on one. First to 5 rounds.' },
  doubles: { name: 'Doubles', tag: '2v2', team: 2, target: 4, desc: 'You and an AI wingmate. First to 4 rounds.' },
  trios: { name: 'Trios', tag: '3v3', team: 3, target: 4, desc: 'Full squad brawl. First to 4 rounds.' }
};
var MODE_IDS = ['duel', 'doubles', 'trios'];
// special playlists (not part of the ranked rotation)
MODES.arcade = { name: 'Arcade', tag: '2v2', team: 2, target: 3, desc: 'Today\'s twist on the rules. First to 3 rounds.', special: true };
MODES.story = { name: 'Ascent', tag: '1v1', team: 1, target: 3, desc: 'Duel a Warden. First to 3 rounds.', special: true };

/**
 * Medals: feats that pay bonus XP during a match. tier 1..3 picks the fanfare.
 */
var MEDALS = {
  first: { name: 'First Strike', tier: 1, xp: 10, icon: 'bolt', col: 0x3fe0ff },
  head: { name: 'Sharpshooter', tier: 1, xp: 8, icon: 'head', col: 0xffc531 },
  boom: { name: 'Blast Radius', tier: 1, xp: 10, icon: 'orb', col: 0xff9a3d },
  shard: { name: 'Shard Taker', tier: 1, xp: 10, icon: 'shard', col: 0x9ff4ff },
  sky: { name: 'Skyshot', tier: 2, xp: 15, icon: 'jump', col: 0x7cc4ff },
  long: { name: 'Longshot', tier: 2, xp: 15, icon: 'aim', col: 0x7cc4ff },
  close: { name: 'Close Call', tier: 2, xp: 15, icon: 'plus', col: 0x51f5a1 },
  blade: { name: 'Up Close', tier: 2, xp: 15, icon: 'blade', col: 0xff8ad8 },
  surge: { name: 'Supercharged', tier: 2, xp: 15, icon: 'star', col: 0xffd76a },
  payback: { name: 'Payback', tier: 2, xp: 15, icon: 'swap', col: 0xff5263 },
  flawless: { name: 'Flawless', tier: 2, xp: 20, icon: 'check', col: 0x51f5a1 },
  double: { name: 'Double Down', tier: 2, xp: 20, icon: 'fire', col: 0xff9a3d },
  fire: { name: 'On Fire', tier: 2, xp: 20, icon: 'flame', col: 0xff9a3d },
  triple: { name: 'Triple Threat', tier: 3, xp: 40, icon: 'fire', col: 0xff5263 },
  unstop: { name: 'Unstoppable', tier: 3, xp: 40, icon: 'flame', col: 0xff5263 },
  clutch: { name: 'Clutch', tier: 3, xp: 35, icon: 'crown', col: 0xffc531 },
  ace: { name: 'Ace', tier: 3, xp: 40, icon: 'crown', col: 0xffc531 },
  comeback: { name: 'Comeback', tier: 3, xp: 40, icon: 'up', col: 0xb46bff }
};
var MEDAL_IDS = Object.keys(MEDALS);
for (var mi = 0; mi < MEDAL_IDS.length; mi++) MEDALS[MEDAL_IDS[mi]].id = MEDAL_IDS[mi];

/** Overdrive: the buff a fallen star shard gives to whoever grabs it. */
var OVERDRIVE = { time: 8, dmg: 1.25, speed: 1.12, heal: 30 };

/**
 * Mutators bend the rules of a match. Arcade plays one per day; some story chapters use them too.
 * gravity / speed / dmg / reload are multipliers, leech heals a share of damage dealt,
 * shardEvery (s) makes star shards rain, primary forces everyone's primary weapon, hs scales headshots.
 */
var MUTATORS = {
  lowgrav: { name: 'Low Gravity', desc: 'Jumps carry you across the arena.', icon: 'jump', gravity: 0.45 },
  glass: { name: 'Glass Cannon', desc: 'Every hit deals double damage.', icon: 'fire', dmg: 2 },
  storm: { name: 'Shard Storm', desc: 'Star shards rain down all round long.', icon: 'shard', shardEvery: 6 },
  turbo: { name: 'Turbo', desc: 'Everyone moves and reloads faster.', icon: 'bolt', speed: 1.28, reload: 0.6 },
  leech: { name: 'Leech', desc: 'Dealing damage heals you.', icon: 'plus', leech: 0.35 },
  rockets: { name: 'Rocket Rumble', desc: 'Launchers for everyone, in low gravity.', icon: 'orb', gravity: 0.6, primary: 'comet' },
  hunter: { name: 'Headhunter', desc: 'Headshots hit much harder.', icon: 'head', hs: 1.8 }
};
var ARCADE = ['lowgrav', 'glass', 'storm', 'turbo', 'leech', 'rockets', 'hunter'];
function arcadeOf(dayNumber) { return ARCADE[((dayNumber % ARCADE.length) + ARCADE.length) % ARCADE.length]; }

/** Story: opening lines, then eight Warden duels. */
var EPILOGUE = [
  'The Heartshard is home. Driftwood climbs back into the light.',
  'The Wardens saved a ninth seat for you. The Aerie is watching what you do next.'
];
var PROLOGUE = [
  'High above the clouds drifts the Aerie: a ring of islands held up by shards of a fallen star.',
  'Each season the star sheds new shards. Wherever they land, Strikers duel to claim them.',
  'Your home island, Driftwood, is sinking. Its last shard is fading.',
  'Climb the Ascent. Beat the eight Wardens. Bring a Heartshard home.'
];
var STORY = [
  { name: 'The Gate', warden: 'Pip', title: 'Gatekeeper', map: 'court', skill: 0.07, palette: 'citrus', mut: '',
    loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' },
    intro: 'A rookie from Driftwood? Nobody gets past the gate on the first try.',
    win: 'Huh. The gate is open. Do not make me regret it.', reward: { shards: 200, cores: 1 } },
  { name: 'Hot Metal', warden: 'Brasa', title: 'Forge Warden', map: 'foundry', skill: 0.2, palette: 'onyx', mut: '',
    loadout: { primary: 'breaker', secondary: 'zip', melee: 'quake', utility: 'frag' },
    intro: 'The Foundry forges Strikers or breaks them. Let us see which you are.',
    win: 'Tempered, not broken. Go on, then.', reward: { shards: 250, capsules: 1 } },
  { name: 'Weightless', warden: 'Lumen', title: 'Keeper of the Hollow', map: 'hollow', skill: 0.3, palette: 'jade', mut: 'lowgrav',
    loadout: { primary: 'hornet', secondary: 'sidekick', melee: 'arcblade', utility: 'dash' },
    intro: 'In the Hollow even gravity lets go. Try to keep up.',
    win: 'You dance well in the dark.', reward: { shards: 300, cores: 1 } },
  { name: 'Starfall', warden: 'Tessel', title: 'The Tactician', map: 'court', skill: 0.42, palette: 'royal', mut: 'storm',
    loadout: { primary: 'tricore', secondary: 'verdict', melee: 'shiv', utility: 'stun' },
    intro: 'Shards fall where I say they fall. Adapt, or lose.',
    win: 'You adapted. That is all the Ascent asks.', reward: { shards: 300, finish: 'warden' } },
  { name: 'Redline', warden: 'Vex', title: 'The Blur', map: 'foundry', skill: 0.52, palette: 'rose', mut: 'turbo',
    loadout: { primary: 'hornet', secondary: 'zip', melee: 'arcblade', utility: 'dash' },
    intro: 'Blink and you will miss me. You will miss me anyway.',
    win: 'Fine. You are fast. I will say it once.', reward: { shards: 350, cores: 2 } },
  { name: 'Long Shadows', warden: 'Orrin', title: 'The Long Eye', map: 'hollow', skill: 0.62, palette: 'onyx', mut: 'hunter',
    loadout: { primary: 'farsight', secondary: 'verdict', melee: 'shiv', utility: 'medi' },
    intro: 'I saw you coming three islands away.',
    win: 'A clean shot ends every story. Yours is not over.', reward: { shards: 400, capsules: 1 } },
  { name: 'Thunderhead', warden: 'Kaida', title: 'Stormcaller', map: 'court', skill: 0.74, palette: 'glacier', mut: 'glass',
    loadout: { primary: 'comet', secondary: 'verdict', melee: 'quake', utility: 'frag' },
    intro: 'One mistake. That is all the storm needs.',
    win: 'The sky bows to you today, Striker.', reward: { shards: 450, cores: 2 } },
  { name: 'Zenith', warden: 'Zenith', title: 'First of the Aerie', map: 'hollow', skill: 0.88, palette: 'zenith', mut: 'storm',
    loadout: { primary: 'tricore', secondary: 'verdict', melee: 'arcblade', utility: 'medi' },
    intro: 'I climbed from Driftwood once, too. Show me our island still breeds Strikers.',
    win: 'Take the Heartshard home. Then come back: the Aerie needs a ninth Warden.', reward: { shards: 800, cores: 3, capsules: 2, palette: 'zenith' } }
];

/** Season road: free rewards for XP earned in any mode. It never expires. */
var SEASON = { id: 's1', name: 'First Light', per: 420, tiers: [] };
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
  { id: 'elim10', type: 'kills', goal: 10, text: 'Get {n} eliminations', shards: 160, xp: 240 },
  { id: 'elim18', type: 'kills', goal: 18, text: 'Get {n} eliminations', shards: 240, xp: 340 },
  { id: 'head4', type: 'headshots', goal: 4, text: 'Get {n} headshot eliminations', shards: 220, xp: 320 },
  { id: 'dmg2k', type: 'damage', goal: 2000, text: 'Deal {n} damage', shards: 170, xp: 240 },
  { id: 'prim6', type: 'kills_primary', goal: 6, text: 'Get {n} eliminations with a primary', shards: 150, xp: 220 },
  { id: 'sec4', type: 'kills_secondary', goal: 4, text: 'Get {n} eliminations with a secondary', shards: 200, xp: 280 },
  { id: 'melee2', type: 'kills_melee', goal: 2, text: 'Get {n} melee eliminations', shards: 240, xp: 320 },
  { id: 'util3', type: 'utility', goal: 3, text: 'Use your utility {n} times', shards: 120, xp: 180 },
  { id: 'flawless', type: 'flawless', goal: 1, text: 'Win a round without taking damage', shards: 200, xp: 260 },
  { id: 'streak2', type: 'wins', goal: 3, text: 'Win {n} matches', shards: 320, xp: 420 },
  { id: 'shard2', type: 'shards', goal: 2, text: 'Grab {n} star shards', shards: 180, xp: 260 },
  { id: 'medal6', type: 'medals', goal: 6, text: 'Earn {n} medals', shards: 200, xp: 280 }
];

var DAILY_LOGIN = [
  { shards: 100 }, { cores: 1 }, { shards: 200 }, { capsules: 1 }, { shards: 300 }, { cores: 2 }, { capsules: 1, shards: 500 }
];

var BOT_NAMES = ['Kestrel', 'Vanta', 'Juno', 'Orbit', 'Pixel', 'Mako', 'Nyx', 'Rook', 'Echo', 'Zephyr', 'Tango', 'Onyx', 'Halo', 'Quill',
  'Bramble', 'Cinder', 'Dax', 'Fable', 'Glint', 'Havoc', 'Iris', 'Jinx', 'Koda', 'Lumen', 'Moxie', 'Nova', 'Opal', 'Pike', 'Riven', 'Sable',
  'Talon', 'Umbra', 'Vex', 'Wren', 'Xeno', 'Yara', 'Zed', 'Astra', 'Bolt', 'Comet', 'Drift', 'Ember', 'Flux', 'Ghost', 'Hex'];

var MAPS = {
  court: { name: 'Crystal Court', desc: 'A sunlit sky plaza around a singing shard.' },
  foundry: { name: 'Sunset Foundry', desc: 'Cargo stacks and catwalks above the clouds.' },
  hollow: { name: 'Neon Hollow', desc: 'A midnight arena lit by glowing rails.' }
};
var MAP_IDS = ['court', 'foundry', 'hollow'];

/** Age rating mark shown on the title screen (China's 适龄提示). Keep in step with the rating chosen in the WeChat console. */
var AGE_RATING = '12+';

module.exports = {
  AGE_RATING: AGE_RATING,
  MEDALS: MEDALS, MEDAL_IDS: MEDAL_IDS, OVERDRIVE: OVERDRIVE, MUTATORS: MUTATORS, ARCADE: ARCADE, arcadeOf: arcadeOf,
  PROLOGUE: PROLOGUE, EPILOGUE: EPILOGUE, STORY: STORY, SEASON: SEASON,
  MAX_HP: MAX_HP, WEAPONS: WEAPONS, WEAPON_IDS: WEAPON_IDS, SLOTS: SLOTS,
  FINISHES: FINISHES, FINISH_IDS: FINISH_IDS, RARITY: RARITY, CAPSULE_COST: CAPSULE_COST,
  PALETTES: PALETTES, PALETTE_IDS: PALETTE_IDS,
  TIERS: TIERS, tierOf: tierOf, xpForLevel: xpForLevel, levelReward: levelReward,
  MODES: MODES, MODE_IDS: MODE_IDS, MISSIONS: MISSIONS, DAILY_LOGIN: DAILY_LOGIN,
  BOT_NAMES: BOT_NAMES, MAPS: MAPS, MAP_IDS: MAP_IDS
};
