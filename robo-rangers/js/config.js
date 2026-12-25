// ─────────────────────────────────────────────────────────────
// config — every tuning number and content table in one place
// ─────────────────────────────────────────────────────────────

export const WORLD = { SIZE: 3200, N: 512, RADIUS: 430, BOUND: 1570, MOON: { c: [6000, 6000], SIZE: 800, N: 128, BOUND: 372 } };

// the archipelago. c = centre (x, z), r = rough radius. North is −z.
export const ISLES = {
  home:  { name: 'Monster Island',  c: [0, 0],        r: 430, tier: 1, element: 'goo',      blurb: 'Home of Robo Base.' },
  storm: { name: 'Thunder Marsh',   c: [-1060, 120],  r: 340, tier: 2, element: 'electric', blurb: 'A drowned jungle where the storm never ends.' },
  dune:  { name: 'Scorpion Canyon', c: [340, 1060],   r: 350, tier: 3, element: 'earth',    blurb: 'Red canyons, sandstorms and giant bugs.' },
  ember: { name: 'Ember Isle',      c: [1050, -180],  r: 330, tier: 4, element: 'fire',     blurb: 'A live volcano with rivers of lava.' },
  frost: { name: 'Frostfang',       c: [-260, -1070], r: 350, tier: 5, element: 'ice',      blurb: 'Jagged peaks lost in a blizzard.' },
  moon:  { name: 'The Moon',        c: [6000, 6000],  r: 372, tier: 6, element: 'light',    blurb: 'Where the goo first fell from the sky.', space: true },
};
export const ISLE_ORDER = ['home', 'storm', 'dune', 'ember', 'frost', 'moon'];
export const ISLETS = [[520, 560, 46], [-560, 600, 54], [-640, -430, 44], [620, -640, 50], [-80, 720, 40], [760, 360, 42], [-700, -820, 48], [130, -640, 38]];

export const PLAYER = {
  // real units: eyes 1.36 m up (a ranger about 1.48 m tall), a 23 km/h run, standard gravity,
  // and a boot-assisted jump that leaves the ground at 4.4 m/s (apex ≈ 1.0 m on Earth, ≈ 6 m on the Moon)
  eye: 1.36, radius: 0.45, speed: 6.4, accel: 14, gravity: 9.81, jump: 4.4,
  maxHp: 100, hurtCooldown: 0.7,
};

// difficulty presets — the game is meant to be finishable by a 3-year-old on "easy"
export const DIFF = {
  easy:   { label: 'Tiny Hero',  ages: 'Ages 3+',  hint: 'Auto-aim and auto-fire. Monsters are gentle.', enemyHp: 0.55, enemyDmg: 0.3, cone: 0.24, pull: 2.4, autofire: true,  regen: 7, spawn: 0.75 },
  normal: { label: 'Hero',       ages: 'Ages 7+',  hint: 'Aim help is on. A fair fight.',                enemyHp: 1.0,  enemyDmg: 0.7, cone: 0.12, pull: 1.0, autofire: false, regen: 3, spawn: 1.0 },
  hard:   { label: 'Super Hero', ages: 'Ages 11+', hint: 'You aim. Monsters hit hard.',                  enemyHp: 1.5,  enemyDmg: 1.1, cone: 0.045, pull: 0.0, autofire: false, regen: 1.2, spawn: 1.25 },
};

export const ZONES = {
  home:    { name: 'Robo Base',         tier: 0, isle: 'home' },
  meadow:  { name: 'Green Meadows',     tier: 1, isle: 'home' },
  forest:  { name: 'Whisper Woods',     tier: 2, isle: 'home' },
  desert:  { name: 'Dusty Dunes',       tier: 3, isle: 'home' },
  snow:    { name: 'Frosty Peaks',      tier: 4, isle: 'home' },
  crater:  { name: 'Goo Crater',        tier: 9, isle: 'home' },
  marsh:   { name: 'Thunder Marsh',     tier: 5, isle: 'storm' },
  spire:   { name: 'Storm Spire',       tier: 6, isle: 'storm' },
  dunes:   { name: 'Scorpion Dunes',    tier: 6, isle: 'dune' },
  canyon:  { name: 'Red Canyon',        tier: 7, isle: 'dune' },
  ash:     { name: 'Ash Fields',        tier: 7, isle: 'ember' },
  volcano: { name: 'Mount Cinder',      tier: 8, isle: 'ember' },
  taiga:   { name: 'Frozen Pines',      tier: 8, isle: 'frost' },
  glacier: { name: 'Frostfang Glacier', tier: 9, isle: 'frost' },
  moon:    { name: 'Sea of Silence',    tier: 10, isle: 'moon' },
  islet:   { name: 'Sandbar',           tier: 2, isle: null },
  sea:     { name: 'Open Sea',          tier: 1, isle: null },
};

// points of interest (x, z). North is −z.
export const POI = {
  base: [0, 40],
  workshop: [-26, 22],
  spawn: [0, 64],
  pads: { buggy: [16, 26], tank: [32, 40], heli: [-34, 66], plane: [58, 88] },
  runway: [[50, 88], [185, 88]],
  crater: [0, 292],
  mountain: [0, -272],
  rocket: [-74, 104],
  // docks are resolved onto the shoreline at build time: isle → compass angle (rad, 0 = +x, π/2 = +z)
  docks: { home: 0.3, storm: -0.12, dune: -1.78, ember: 3.05, frost: 1.45 },
  // boss arenas (world x, z, radius, floor height)
  arenas: { storm: [-1120, 50, 40, 44], dune: [340, 1080, 46, 8], ember: [900, -90, 46, 22], frost: [-200, -920, 44, 1.3], moon: [6000, 6000, 60, 2] },
  moonLanding: [6000, 6190],
};

export const RIVERS = [
  // home island: mountain spring → Mirror Lake → Deep Woods lake → west coast
  { w: 7, pts: [[-36, -150], [-66, -96], [-70, -52], [-94, -14], [-150, 24], [-204, 30], [-248, 64], [-316, 78], [-372, 112], [-440, 132]] },
];

export const NESTS = [
  { id: 'm1', zone: 'meadow', pos: [62, -92],    hp: 520,  card: 'motors',    name: 'Meadow Nest' },
  { id: 'f1', zone: 'forest', pos: [-192, -34],  hp: 900,  card: 'gears',     name: 'Woods Nest' },
  { id: 'f2', zone: 'forest', pos: [-282, 122],  hp: 1100,  card: 'ai',        name: 'Deep Woods Nest' },
  { id: 'd1', zone: 'desert', pos: [222, -112],  hp: 1400,  card: 'batteries', name: 'Dune Nest' },
  { id: 'd2', zone: 'desert', pos: [312, 42],    hp: 1600, card: 'code',      name: 'Mesa Nest' },
  { id: 's1', zone: 'snow',   pos: [-96, -214],  hp: 1900, card: 'rockets',   name: 'Ice Nest' },
  { id: 's2', zone: 'snow',   pos: [0, -272],    hp: 2300, card: 'atoms',     name: 'Peak Nest' },
  { id: 't1', zone: 'marsh',  pos: [-970, 180],  hp: 2800, card: 'weather',   name: 'Bog Nest' },
  { id: 't2', zone: 'marsh',  pos: [-1210, 230], hp: 3100, card: 'lightning', name: 'Mangrove Nest' },
  { id: 'c1', zone: 'dunes',  pos: [220, 920],   hp: 3400, card: 'swarm',     name: 'Dune Hive' },
  { id: 'c2', zone: 'canyon', pos: [410, 1210],  hp: 3700, card: 'hydraulics', name: 'Canyon Hive' },
  { id: 'e1', zone: 'ash',    pos: [850, -240],  hp: 4000, card: 'geothermal', name: 'Cinder Nest' },
  { id: 'e2', zone: 'ash',    pos: [1170, 10],   hp: 4300, card: 'alloys',    name: 'Magma Nest' },
  { id: 'g1', zone: 'taiga',  pos: [-410, -910], hp: 4600, card: 'insulation', name: 'Rime Nest' },
  { id: 'g2', zone: 'taiga',  pos: [-70, -950],  hp: 4900, card: 'satellites', name: 'Glacier Nest' },
];
export const HOME_NESTS = 7;

// landmark tech cards (the rest drop from nests)
export const CARD_SPOTS = [
  { card: 'lasers',  pos: [-5, 36] },
  { card: 'sensors', pos: [-78, 132], tower: true },
  { card: 'wings',   pos: [-150, 62], tower: true },
  { card: 'solar',   pos: [196, 2], tower: true },
  { card: 'magnets', beach: 2.25 },           // angle (rad) → placed on the shoreline
];

// ---------- weapons ----------
/** the element that beats this one */
export const counterOf = (el) => EL_ORDER.find((e) => ELEMENTS[e].beats === el) || 'light';

// archetypes. kind: bolt (projectile) · shell (arcing explosive) · rail (instant piercing line) · beam (held ray)
// · homing (seeking rockets) · arc (chain lightning) · flame (short cone) · disc (bouncing blade)
export const WEAPONS = {
  blaster: { name: 'Blaster',  kind: 'bolt',   dmg: 14, rate: 4.6, speed: 120, color: 0x35e4ff, spread: 0.0,   pellets: 1, level: 1, kick: 0.4, blurb: 'Steady and true.' },
  bubble:  { name: 'Bubble Caster', kind: 'bubble', dmg: 16, rate: 3.3, speed: 46, color: 0x21dcd8, spread: 0.0, pellets: 1, level: 1, kick: 0.3, range: 62, splash: 2.6, blurb: 'Soaks monsters. Wet monsters take more Volt and Ice damage, and fires go out.' },
  zapper:  { name: 'Zapper',   kind: 'bolt',   dmg: 8,  rate: 11,  speed: 130, color: 0xffe14a, spread: 0.014, pellets: 1, level: 2, kick: 0.22, blurb: 'A storm of fast zaps.' },
  scatter: { name: 'Scatter',  kind: 'bolt',   dmg: 9,  rate: 1.7, speed: 95,  color: 0xff7ad9, spread: 0.075, pellets: 7, level: 3, kick: 0.85, range: 40, blurb: 'A wide fan of stars.' },
  cannon:  { name: 'Cannon',   kind: 'shell',  dmg: 95, rate: 0.95, speed: 46, color: 0xff8a3c, spread: 0.0,   pellets: 1, level: 5, kick: 1, splash: 7, shell: true, blurb: 'One big KABOOM.' },
  rail:    { name: 'Railgun',  kind: 'rail',   dmg: 135, rate: 0.75, speed: 0, color: 0xb58cff, spread: 0.0,   pellets: 1, level: 6, kick: 1, range: 160, blurb: 'A beam that goes through everything.' },
  beam:    { name: 'Sunbeam',  kind: 'beam',   dmg: 80, rate: 30,  speed: 0,   color: 0xfff2a8, spread: 0.0,   pellets: 1, level: 4, kick: 0.1, range: 55, blurb: 'Hold it on a monster and watch it melt.' },
  seeker:  { name: 'Seeker',   kind: 'homing', dmg: 20, rate: 2.2, speed: 34,  color: 0x7dffb0, spread: 0.12,  pellets: 2, level: 7, kick: 0.6, splash: 3.2, range: 110, blurb: 'Tiny rockets that chase monsters.' },
  arc:     { name: 'Arc Caster', kind: 'arc',  dmg: 26, rate: 2.6, speed: 0,   color: 0x9fd8ff, spread: 0.0,   pellets: 1, level: 5, kick: 0.5, range: 42, chain: 4, blurb: 'Lightning that hops from monster to monster.' },
  flame:   { name: 'Dragon',   kind: 'flame',  dmg: 92, rate: 24,  speed: 22,  color: 0xff9a3c, spread: 0.16,  pellets: 1, level: 4, kick: 0.06, range: 17, blurb: 'A roaring cone of fire. Get close!' },
  disc:    { name: 'Ricochet', kind: 'disc',   dmg: 32, rate: 2.0, speed: 52,  color: 0xff5a6e, spread: 0.0,   pellets: 1, level: 3, kick: 0.6, range: 150, bounce: 4, blurb: 'A saw disc that bounces between monsters.' },
};
export const WEAPON_ORDER = Object.keys(WEAPONS);
export const WEAPON_MAX = 10;                              // upgrade levels per item
export const weaponDmgMul = (lvl) => 1 + 0.16 * (lvl - 1);
export const RARITY = [
  { id: 'common',    name: 'Common',    css: '#c8d2e0', color: 0xc8d2e0, mul: 1.0,  perks: 0, w: 52, salvage: 2 },
  { id: 'uncommon',  name: 'Uncommon',  css: '#6be36a', color: 0x6be36a, mul: 1.15, perks: 1, w: 28, salvage: 4 },
  { id: 'rare',      name: 'Rare',      css: '#4da6ff', color: 0x4da6ff, mul: 1.32, perks: 2, w: 13, salvage: 8 },
  { id: 'epic',      name: 'Epic',      css: '#c06bff', color: 0xc06bff, mul: 1.52, perks: 3, w: 5.5, salvage: 16 },
  { id: 'legendary', name: 'Legendary', css: '#ffb82e', color: 0xffb82e, mul: 1.8,  perks: 4, w: 1.5, salvage: 40 },
];
export const PERKS = {
  crit:     { name: 'Keen',       text: '+12% critical hits' },
  rate:     { name: 'Rapid',      text: '+18% fire rate' },
  heavy:    { name: 'Heavy',      text: '+15% damage' },
  leech:    { name: 'Vampire',    text: 'Hits heal you a little' },
  pierce:   { name: 'Piercing',   text: 'Shots go through one extra monster', kinds: ['bolt'] },
  blast:    { name: 'Bursting',   text: 'Monsters you pop explode' },
  chain:    { name: 'Chaining',   text: 'Hits spark to a nearby monster' },
  twin:     { name: 'Twin',       text: '20% chance to fire twice' },
  hunter:   { name: 'Hunter',     text: '+40% weak-spot damage' },
  frenzy:   { name: 'Frenzy',     text: 'Pops make you shoot faster for 3 s' },
  guard:    { name: 'Guardian',   text: 'Pops give you a bit of shield' },
  lucky:    { name: 'Lucky',      text: 'Monsters drop more coins' },
  giant:    { name: 'Giant',      text: 'Bigger explosions', kinds: ['shell', 'homing'] },
  status:   { name: 'Potent',     text: 'Element effects last twice as long' },
};
export const NAME_BITS = { pre: ['Star', 'Thunder', 'Comet', 'Tiger', 'Turbo', 'Nova', 'Rocket', 'Dragon', 'Pixel', 'Hyper', 'Mega', 'Lucky', 'Brave', 'Wild', 'Echo', 'Photon'], post: ['Whisper', 'Roar', 'Spark', 'Fang', 'Heart', 'Storm', 'Wing', 'Song', 'Dash', 'Bite', 'Glow', 'Thorn'] };
/** deterministic stats for a weapon item { type, rar, el, lvl, perks } */
export function weaponStats(it) {
  const w = WEAPONS[it.type], r = RARITY[it.rar] || RARITY[0], pk = it.perks || [];
  const dmg = w.dmg * r.mul * weaponDmgMul(it.lvl || 1) * (pk.includes('heavy') ? 1.15 : 1);
  const rate = w.rate * (pk.includes('rate') ? 1.18 : 1);
  return { dmg, rate, dps: dmg * w.pellets * rate * (w.kind === 'beam' || w.kind === 'flame' ? 1 / w.rate : 1) * (w.splash ? 1.25 : 1) * (w.chain || w.bounce ? 1.3 : 1) * (w.pellets > 4 ? 0.8 : 1), crit: 0.08 + (pk.includes('crit') ? 0.12 : 0) + (it.el === 'light' ? 0.08 : 0) };
}
export const weaponPower = (it) => Math.round(weaponStats(it).dps * 0.9 + (it.perks ? it.perks.length * 6 : 0) + (it.el && it.el !== 'goo' ? 8 : 0));
export const weaponUpCost = (it) => ({ coins: Math.round(60 * (it.lvl || 1) * (1 + it.rar * 0.35)), scrap: 2 + (it.lvl || 1) + it.rar * 2 });

export const NUKE = { radius: 75, dmg: 2500, chargePerKill: 3.4 };

// ---------- skills ----------
export const SKILLS = {
  agi: { name: 'Agility',      color: '#35e4ff', max: 10, per: 'Run, jump and shoot faster',
         perks: { 3: 'Double jump', 6: 'Super sprint', 10: 'Triple jump' } },
  str: { name: 'Strength',     color: '#ff6a4d', max: 10, per: 'Hit harder and get more hearts',
         perks: { 3: 'Shots push monsters back', 6: 'Stomp shockwave when you land', 10: 'Giant cannon blasts' } },
  int: { name: 'Intelligence', color: '#b58cff', max: 10, per: 'More XP and coins. Pip gets smarter',
         perks: { 3: 'Chests show on your map', 6: 'Pip shoots twice', 10: 'Nuke charges twice as fast' } },
};
export const xpNeed = (lvl) => Math.round(50 + 38 * Math.pow(lvl - 1, 1.32));
export const RANKS = [[1, 'Rookie'], [4, 'Scout'], [8, 'Ranger'], [13, 'Captain'], [19, 'Commander'], [26, 'Legend']];
export const rankFor = (lvl) => { let r = RANKS[0][1]; for (const [l, n] of RANKS) if (lvl >= l) r = n; return r; };

// ---------- monsters ----------
// el: the monster's own element · weak: the element that hurts it most · wp: weak-point [height factor, radius factor]
export const MONSTERS = {
  gloop:     { name: 'Gloop',      hp: 28,   speed: 3.0, dmg: 8,  xp: 8,   coins: [1, 3],  r: 0.85, h: 1.1, move: 'hop',  attack: 'melee', aggro: 26, el: 'goo', weak: 'fire', fact: 'A bouncy blob of goo. Loves to hop.' },
  chomper:   { name: 'Chomper',    hp: 46,   speed: 5.6, dmg: 11, xp: 14,  coins: [2, 4],  r: 0.8,  h: 1.3, move: 'run',  attack: 'melee', aggro: 32, el: 'goo', weak: 'ice', fact: 'All mouth, tiny legs. Runs fast!' },
  spitter:   { name: 'Spitter',    hp: 60,   speed: 0,   dmg: 10, xp: 18,  coins: [2, 5],  r: 0.8,  h: 2.2, move: 'root', attack: 'spit',  aggro: 38, range: 34, el: 'toxin', weak: 'fire', wp: [0.8, 0.5], fact: 'A goo plant that spits slow goo balls. Step aside!' },
  flapper:   { name: 'Flapper',    hp: 34,   speed: 7.5, dmg: 9,  xp: 16,  coins: [2, 4],  r: 0.75, h: 0.9, move: 'fly',  attack: 'swoop', aggro: 44, el: 'goo', weak: 'volt', fact: 'One big eye and two flappy wings.' },
  brute:     { name: 'Brute',      hp: 300,  speed: 2.5, dmg: 22, xp: 70,  coins: [8, 14], r: 1.9,  h: 3.6, move: 'walk', attack: 'slam',  aggro: 36, el: 'earth', weak: 'toxin', wp: [0.82, 0.3], fact: 'Big and slow. Jump when it slams the ground!' },
  glitchbot: { name: 'Glitch Bot', hp: 85,   speed: 3.2, dmg: 10, xp: 30,  coins: [3, 6],  r: 0.8,  h: 1.9, move: 'walk', attack: 'laser', aggro: 36, range: 26, rescue: true, el: 'volt', weak: 'volt', wp: [0.9, 0.42], fact: 'A good robot with goo on its head. Zap the goo to rescue it!' },
  // ---- new in the archipelago ----
  skitter:   { name: 'Skitter',    hp: 16,   speed: 7.4, dmg: 5,  xp: 6,   coins: [1, 2],  r: 0.5,  h: 0.6, move: 'swarm', attack: 'melee', aggro: 34, el: 'toxin', weak: 'fire', pack: 5, fact: 'Goo bugs hunt in packs. Splash damage pops the whole swarm!' },
  stinger:   { name: 'Stinger',    hp: 40,   speed: 6.5, dmg: 9,  xp: 20,  coins: [2, 5],  r: 0.7,  h: 0.9, move: 'hover', attack: 'dart', aggro: 46, range: 30, el: 'toxin', weak: 'ice', wp: [0.0, 0.5], fact: 'A buzzing wasp that shoots toxic darts. Its glowing tail is the weak spot.' },
  boomer:    { name: 'Boomer',     hp: 55,   speed: 5.0, dmg: 34, xp: 24,  coins: [3, 6],  r: 0.95, h: 1.5, move: 'bomb', attack: 'explode', aggro: 34, el: 'fire', weak: 'ice', fact: 'A walking bomb! Pop it far away and it blows up its friends.' },
  wisp:      { name: 'Wisp',       hp: 70,   speed: 4.0, dmg: 12, xp: 34,  coins: [4, 8],  r: 0.8,  h: 1.8, move: 'ghost', attack: 'orb',  aggro: 40, range: 32, el: 'ice', weak: 'light', wp: [0.5, 0.4], fact: 'A cold spirit that fades away. Hit it while it is glowing solid!' },
  jelly:     { name: 'Sparkjelly', hp: 64,   speed: 2.6, dmg: 13, xp: 30,  coins: [3, 7],  r: 0.9,  h: 1.2, move: 'hover', attack: 'bolt', aggro: 36, range: 22, el: 'volt', weak: 'earth', fact: 'A floating jelly that calls lightning. Watch for the circle on the ground!' },
  burrower:  { name: 'Burrower',   hp: 130,  speed: 6.0, dmg: 16, xp: 44,  coins: [5, 9],  r: 1.2,  h: 1.4, move: 'burrow', attack: 'sting', aggro: 40, el: 'earth', weak: 'ice', wp: [1.5, 0.45], fact: 'It digs under the sand and pops up beneath you. Keep moving!' },
  golem:     { name: 'Golem',      hp: 520,  speed: 2.2, dmg: 26, xp: 120, coins: [12, 20], r: 2.1, h: 4.4, move: 'golem', attack: 'stomp', aggro: 40, range: 40, el: 'earth', weak: 'volt', wp: [0.62, 0.3], fact: 'A living boulder. Break its glowing heart when it opens up!' },
  king:      { name: 'Goo King',   hp: 14000, speed: 4.2, dmg: 28, xp: 1500, coins: [150, 200], r: 5.2, h: 8, move: 'boss', attack: 'boss', aggro: 120, el: 'goo', weak: 'light', fact: 'The boss of all the goo. Wears a tiny crown.' },
};
export const SPAWN_TABLE = {
  meadow: ['gloop', 'gloop', 'gloop', 'gloop', 'chomper'],
  forest: ['gloop', 'chomper', 'chomper', 'spitter', 'spitter', 'flapper', 'skitter'],
  desert: ['chomper', 'chomper', 'spitter', 'glitchbot', 'glitchbot', 'brute', 'boomer'],
  snow:   ['flapper', 'flapper', 'glitchbot', 'brute', 'gloop', 'chomper', 'wisp'],
  crater: ['chomper', 'flapper', 'brute', 'glitchbot', 'spitter', 'boomer'],
  marsh:  ['skitter', 'skitter', 'stinger', 'jelly', 'spitter', 'chomper', 'glitchbot'],
  spire:  ['jelly', 'jelly', 'stinger', 'flapper', 'golem'],
  dunes:  ['burrower', 'skitter', 'boomer', 'chomper', 'glitchbot', 'stinger'],
  canyon: ['burrower', 'burrower', 'golem', 'boomer', 'skitter', 'brute'],
  ash:    ['boomer', 'boomer', 'chomper', 'golem', 'flapper', 'glitchbot'],
  volcano: ['golem', 'boomer', 'flapper', 'brute'],
  taiga:  ['wisp', 'wisp', 'chomper', 'brute', 'glitchbot', 'stinger'],
  glacier: ['wisp', 'golem', 'flapper', 'brute'],
  moon:   ['wisp', 'jelly', 'golem', 'boomer', 'burrower', 'stinger', 'glitchbot'],
  islet:  ['gloop', 'chomper'],
};
// zone → element affix its monsters carry (tints them, changes what their hits do)
export const ZONE_EL = { marsh: 'volt', spire: 'volt', dunes: 'earth', canyon: 'earth', ash: 'fire', volcano: 'fire', taiga: 'ice', glacier: 'ice', moon: 'light' };
export const MONSTER_COLOR = { gloop: 0xc566ff, chomper: 0xff6a5a, spitter: 0xff5cb8, flapper: 0x7f72ff, brute: 0xa58ad0, glitchbot: 0xffffff, king: 0xa24dff,
  skitter: 0x9be04a, stinger: 0xffc43a, boomer: 0xff6a2a, wisp: 0x9fe8ff, jelly: 0x6fb8ff, burrower: 0xd89a5a, golem: 0x9a8f88 };

// ---------- elements ----------
// status: what a hit leaves behind. beats: the element it is strong against (+50%), and weak against its own (-40%).
export const ELEMENTS = {
  goo:   { name: 'Goo',    color: 0xb04dff, css: '#b86bff', icon: 'drop' },
  fire:  { name: 'Fire',   color: 0xff7a2a, css: '#ff8a3c', icon: 'flame', status: 'burn',   beats: 'ice',   tip: 'Burns over time' },
  ice:   { name: 'Ice',    color: 0x7fd8ff, css: '#8fdcff', icon: 'snow',  status: 'chill',  beats: 'volt',  tip: 'Slows, then freezes' },
  volt:  { name: 'Volt',   color: 0xffe14a, css: '#ffe14a', icon: 'zap',   status: 'shock',  beats: 'earth', tip: 'Jumps to nearby monsters' },
  earth: { name: 'Earth',  color: 0xd89a5a, css: '#e0a868', icon: 'rock',  status: 'crack',  beats: 'toxin', tip: 'Cracks armour, big knock-back' },
  toxin: { name: 'Toxin',  color: 0x8dff4a, css: '#9dff5a', icon: 'bio',   status: 'poison', beats: 'fire',  tip: 'Poison that makes monsters weak' },
  light: { name: 'Light',  color: 0xfff2a8, css: '#fff2a8', icon: 'sun',   status: 'dazzle', beats: 'goo',   tip: 'Dazzles and finds weak spots' },
};
export const EL_ORDER = ['fire', 'ice', 'volt', 'earth', 'toxin', 'light'];
export const elMul = (atk, target) => {
  if (!atk || atk === 'goo' || !target) return 1;
  if (target.weak === atk) return 1.5;
  if (target.el === atk) return 0.6;
  return ELEMENTS[atk].beats === target.el ? 1.25 : 1;
};

// ---------- island bosses ----------
// attacks are names from the boss attack library in bosses.js
export const BOSSES = {
  storm: { id: 'storm', type: 'voltra', name: 'Voltra', title: 'The Storm Eel', isle: 'storm', el: 'volt', weak: 'earth', hp: 10000, dmg: 22, r: 3.2, h: 6, color: 0x6fb8ff, core: 'storm', power: 260,
    phases: [['bolts', 'dive', 'chain'], ['bolts', 'summon', 'dive', 'beam'], ['storm', 'dive', 'beam', 'chain']], minion: 'jelly',
    intro: 'A crackle runs through the clouds. Something enormous is swimming in the storm.', fact: 'Voltra soaks up lightning. Ground her with Earth damage!' },
  dune: { id: 'dune', type: 'skitterking', name: 'King Skitter', title: 'The Sand Scorpion', isle: 'dune', el: 'earth', weak: 'ice', hp: 13000, dmg: 25, r: 4.2, h: 4.2, color: 0xd89a5a, core: 'earth', power: 420,
    phases: [['claws', 'sting', 'burrow'], ['sting', 'summon', 'burrow', 'quake'], ['burrow', 'quake', 'sting', 'claws']], minion: 'skitter',
    intro: 'The sand shivers. A tail as tall as a tower rises from the dunes.', fact: 'King Skitter hates the cold. Ice slows his digging.' },
  ember: { id: 'ember', type: 'magmaw', name: 'Magmaw', title: 'The Lava Golem', isle: 'ember', el: 'fire', weak: 'ice', hp: 16500, dmg: 30, r: 4.4, h: 9, color: 0xff6a2a, core: 'fire', power: 600,
    phases: [['slam', 'mortar', 'charge'], ['meteor', 'slam', 'summon', 'mortar'], ['meteor', 'rings', 'charge', 'slam']], minion: 'boomer',
    intro: 'The volcano coughs. A mountain of burning rock opens two furnace eyes.', fact: 'Magmaw overheats after big attacks. That is when his heart shows.' },
  frost: { id: 'frost', type: 'glacia', name: 'Glacia', title: 'The Frost Wraith', isle: 'frost', el: 'ice', weak: 'fire', hp: 20000, dmg: 32, r: 3.0, h: 7, color: 0x9fe8ff, core: 'ice', power: 800,
    phases: [['spikes', 'orbs', 'blink'], ['clones', 'spikes', 'breath', 'orbs'], ['blizzard', 'clones', 'spikes', 'breath']], minion: 'wisp',
    intro: 'The wind stops. Snow hangs in the air, and a cold voice whispers your name.', fact: 'Only one Glacia is real. The copies shatter in one hit.' },
  moon: { id: 'moon', type: 'nova', name: 'NOVA', title: 'The Lonely Star', isle: 'moon', el: 'light', weak: 'toxin', hp: 26000, dmg: 34, r: 4.6, h: 9, color: 0xfff2a8, core: 'light', power: 1000,
    phases: [['orbs', 'beam', 'bolts'], ['meteor', 'summon', 'beam', 'rings'], ['storm', 'spikes', 'beam', 'meteor', 'rings']], minion: 'wisp',
    intro: 'A machine the size of a house turns one enormous, tired eye toward you.', fact: 'NOVA was built to look after the island. Something went very wrong.' },
};
export const BOSS_ORDER = ['storm', 'dune', 'ember', 'frost', 'moon'];
for (const id of BOSS_ORDER) {
  const b = BOSSES[id];
  MONSTERS[b.type] = { name: b.name, hp: b.hp, speed: 6, dmg: b.dmg, xp: 900 + b.power * 2, coins: [120, 160], r: b.r, h: b.h, move: 'boss', attack: 'boss', aggro: 140, el: b.el, weak: b.weak, fact: b.fact, bossId: id, wp: [0.62, 0.34] };
  MONSTER_COLOR[b.type] = b.color;
}
MONSTERS.mirror = { name: 'Mirror', hp: 1, speed: 3, dmg: 14, xp: 5, coins: [0, 1], r: 2.2, h: 6, move: 'ghost', attack: 'orb', aggro: 90, range: 46, el: 'ice', weak: 'fire', decoy: true, fact: 'A copy made of snow.' };
MONSTER_COLOR.mirror = 0x9fe8ff;

export const ELITE_COLOR = 0xffc928;

// ---------- vehicles ----------
export const VEHICLES = {
  buggy: { name: 'Zoom Buggy',  need: 0, speed: 27, hint: 'Fast! Bump the little monsters.' },
  boat:  { name: 'Wave Skipper', need: 2, speed: 30, hint: 'Sail to the other islands!' },
  tank:  { name: 'Boom Tank',   need: 1, speed: 11, hint: 'Big cannon. Squashes goo.' },
  heli:  { name: 'Whirly Bird', need: 2, speed: 26, hint: 'Fly anywhere. Hold UP to rise.' },
  plane: { name: 'Sky Dart',    need: 3, speed: 44, hint: 'Zoom through the sky rings!' },
};

// ---------- tech cards (the "knowledge" collectibles) ----------
export const CARDS = {
  sensors:   { name: 'Sensors',   color: '#35e4ff', fact: 'Sensors are a robot\'s eyes, ears and skin. Cameras see, microphones hear, and touch sensors feel bumps.', q: 'What does a robot use to see?', a: ['A camera', 'A battery', 'A wheel'] },
  motors:    { name: 'Motors',    color: '#ff8a3c', fact: 'Motors are a robot\'s muscles. Electricity makes them spin, and that turns wheels and moves arms.', q: 'What works like a robot\'s muscles?', a: ['Motors', 'Sensors', 'Antennas'] },
  batteries: { name: 'Batteries', color: '#7be36a', fact: 'A battery stores energy, like a lunchbox for robots. When it runs low, the robot must plug in and recharge.', q: 'What does a battery store?', a: ['Energy', 'Water', 'Sound'] },
  magnets:   { name: 'Magnets',   color: '#ff5a6e', fact: 'An electromagnet is a magnet you can switch on and off with electricity. Scrapyard cranes use them to lift whole cars!', q: 'What switches an electromagnet on?', a: ['Electricity', 'Sunshine', 'Wind'] },
  gears:     { name: 'Gears',     color: '#ffd23f', fact: 'Gears are wheels with teeth. A small gear turning a big gear gives more pushing power. Bikes use gears to climb hills.', q: 'What do gears have around the edge?', a: ['Teeth', 'Eyes', 'Wings'] },
  code:      { name: 'Code',      color: '#6ea8ff', fact: 'Robots follow instructions called code. Code is a list of steps, like a recipe, and the robot follows it exactly.', q: 'What is code most like?', a: ['A recipe of steps', 'A battery', 'A wheel'] },
  ai:        { name: 'AI',        color: '#b58cff', fact: 'AI lets a robot learn from examples. Show it lots of cat pictures and it learns to spot a cat all by itself.', q: 'How does AI learn?', a: ['From lots of examples', 'By sleeping', 'By eating'] },
  lasers:    { name: 'Lasers',    color: '#ff4dd2', fact: 'A laser is a very straight, narrow beam of light. Robots bounce lasers off things to measure how far away they are.', q: 'A laser is a beam of…', a: ['Light', 'Water', 'Sand'] },
  solar:     { name: 'Solar Power', color: '#ffb300', fact: 'Solar panels turn sunlight into electricity. Rovers on Mars have used them to power up far from home.', q: 'What do solar panels need?', a: ['Sunlight', 'Rain', 'Snow'] },
  rockets:   { name: 'Rockets',   color: '#ff6a4d', fact: 'A rocket pushes hot gas down very fast, and that pushes the rocket up. Every push has a push back!', q: 'Which way does a rocket push gas to go up?', a: ['Down', 'Up', 'Sideways'] },
  wings:     { name: 'Wings',     color: '#59d4ff', fact: 'Wings are shaped so that air rushing past lifts the plane up. Helicopter blades are wings that spin.', q: 'What lifts an airplane?', a: ['Air on its wings', 'Its wheels', 'Its paint'] },
  atoms:     { name: 'Atoms',     color: '#a6ff4d', fact: 'Everything is made of tiny atoms. Splitting the centre of an atom lets out a huge amount of energy. Power stations use it to make electricity.', q: 'What is everything made of?', a: ['Atoms', 'Glitter', 'Clouds'] },
};
Object.assign(CARDS, {
  weather:    { name: 'Weather',    color: '#7fc8ff', fact: 'Warm wet air rises and cools into clouds. When the drops get heavy enough, they fall as rain. Weather robots measure wind, rain and heat.', q: 'What are clouds made of?', a: ['Tiny water drops', 'Smoke', 'Cotton'] },
  lightning:  { name: 'Lightning',  color: '#ffe14a', fact: 'Lightning is a giant spark of electricity jumping between a cloud and the ground. A lightning rod gives it a safe path down.', q: 'What is lightning?', a: ['A giant electric spark', 'Fire from the sun', 'A falling star'] },
  swarm:      { name: 'Swarm Robots', color: '#9be04a', fact: 'Lots of small simple robots can work together like ants. Each follows easy rules, and together they do big jobs.', q: 'Swarm robots copy which animals?', a: ['Ants and bees', 'Whales', 'Owls'] },
  hydraulics: { name: 'Hydraulics', color: '#e0a868', fact: 'Hydraulics push liquid through tubes to move heavy things. Diggers use them to lift huge scoops of earth.', q: 'What do hydraulics push through tubes?', a: ['Liquid', 'Sand', 'Light'] },
  geothermal: { name: 'Geothermal', color: '#ff7a3c', fact: 'Deep underground the Earth is very hot. Geothermal power uses that heat to boil water and spin turbines for electricity.', q: 'Where does geothermal heat come from?', a: ['Deep underground', 'The moon', 'The ocean'] },
  alloys:     { name: 'Alloys',     color: '#c8d2e0', fact: 'Mixing metals makes an alloy. Steel is iron mixed with carbon, and it is much stronger than iron alone.', q: 'What is an alloy?', a: ['A mix of metals', 'A kind of rock', 'A plastic'] },
  insulation: { name: 'Insulation', color: '#8fdcff', fact: 'Insulation traps air so heat cannot escape. It keeps houses warm, drinks cold, and robots working in freezing places.', q: 'What does insulation trap?', a: ['Air', 'Light', 'Sound'] },
  satellites: { name: 'Satellites', color: '#b58cff', fact: 'A satellite circles the Earth high in space. Satellites take weather pictures and help robots know exactly where they are.', q: 'Where do satellites fly?', a: ['In space, around the Earth', 'Under the sea', 'Inside clouds'] },
});
export const CARD_ORDER = Object.keys(CARDS);

// ---------- robot modules built at the workshop ----------
export const MODULES = {
  laser:   { name: 'Laser Eye',      card: 'lasers',    cost: { gear: 2, chip: 2, cell: 1 }, blurb: 'Pip zaps monsters for you.' },
  radar:   { name: 'Monster Radar',  card: 'sensors',   cost: { gear: 2, chip: 4, cell: 1 }, blurb: 'Monsters show up on your map.' },
  turbo:   { name: 'Turbo Motors',   card: 'motors',    cost: { gear: 5, chip: 1, cell: 2 }, blurb: 'You and your vehicles go faster.' },
  magnet:  { name: 'Coin Magnet',    card: 'magnets',   cost: { gear: 4, chip: 2, cell: 2 }, blurb: 'Coins fly to you from far away.' },
  shield:  { name: 'Bubble Shield',  card: 'batteries', cost: { gear: 3, chip: 3, cell: 5 }, blurb: 'A shield that recharges by itself.' },
  gearbox: { name: 'Power Gears',    card: 'gears',     cost: { gear: 8, chip: 2, cell: 2 }, blurb: 'Vehicle weapons hit much harder.' },
  beamer:  { name: 'Vehicle Beamer', card: 'code',      cost: { gear: 4, chip: 6, cell: 3 }, blurb: 'Call your last vehicle to you.' },
  brain:   { name: 'Smart Brain',    card: 'ai',        cost: { gear: 3, chip: 8, cell: 3 }, blurb: 'Pip aims better and hits harder.' },
  medic:   { name: 'Sun Healer',     card: 'solar',     cost: { gear: 2, chip: 4, cell: 6 }, blurb: 'Pip slowly fixes your hearts.' },
  jet:     { name: 'Jet Boots',      card: 'rockets',   cost: { gear: 6, chip: 3, cell: 6 }, blurb: 'Hold JUMP in the air to fly!' },
  ace:     { name: 'Flight Computer', card: 'wings',    cost: { gear: 5, chip: 6, cell: 4 }, blurb: 'Plane and helicopter fly faster.' },
  nuke:    { name: 'Mega Nuke',      card: 'atoms',     cost: { gear: 8, chip: 8, cell: 8 }, blurb: 'One giant boom that clears everything.' },
};
Object.assign(MODULES, {
  barometer: { name: 'Storm Sense',    card: 'weather',    cost: { gear: 5, chip: 6, cell: 4 }, blurb: 'Bad weather hurts you much less.' },
  rod:       { name: 'Lightning Rod',  card: 'lightning',  cost: { gear: 6, chip: 5, cell: 7 }, blurb: 'Lightning near you zaps monsters instead.' },
  drones:    { name: 'Drone Swarm',    card: 'swarm',      cost: { gear: 7, chip: 9, cell: 5 }, blurb: 'Two tiny drones fight beside Pip.' },
  hydro:     { name: 'Power Legs',     card: 'hydraulics', cost: { gear: 9, chip: 4, cell: 5 }, blurb: 'Dash farther. Land with a bigger stomp.' },
  thermal:   { name: 'Heat Core',      card: 'geothermal', cost: { gear: 6, chip: 6, cell: 9 }, blurb: 'Walk on lava for a moment. No more freezing.' },
  plating:   { name: 'Alloy Plating',  card: 'alloys',     cost: { gear: 12, chip: 4, cell: 4 }, blurb: 'Take a quarter less damage.' },
  thermos:   { name: 'Second Wind+',   card: 'insulation', cost: { gear: 5, chip: 7, cell: 8 }, blurb: 'Second Wind lasts longer and recharges faster.' },
  uplink:    { name: 'Sat Uplink',     card: 'satellites', cost: { gear: 6, chip: 12, cell: 6 }, blurb: 'Call an orbital strike with the squad button.' },
});
export const MODULE_ORDER = Object.keys(MODULES);
export const PARTS = { scrap: { name: 'Scrap', color: '#c8d2e0' }, gear: { name: 'Gears', color: '#ffd23f' }, chip: { name: 'Chips', color: '#58d16a' }, cell: { name: 'Power cells', color: '#35e4ff' } };

// ---------- accessories ----------
export const HATS = {
  none:   { name: 'No hat', cost: 0 },
  party:  { name: 'Party hat', cost: 150 },
  flower: { name: 'Flower', cost: 250 },
  cap:    { name: 'Spinner cap', cost: 400 },
  phones: { name: 'Headphones', cost: 600 },
  pirate: { name: 'Pirate hat', cost: 800 },
  wizard: { name: 'Wizard hat', cost: 1100 },
  crown:  { name: 'Gold crown', cost: 2000 },
};
export const PAINTS = {
  sun:     { name: 'Sunwake', hex: 0xff7a1e, cost: 0 },
  cyan:    { name: 'Sky', hex: 0x35e4ff, cost: 0 },
  pink:    { name: 'Bubblegum', hex: 0xff6ec7, cost: 120 },
  lime:    { name: 'Lime', hex: 0x8dff4a, cost: 120 },
  orange:  { name: 'Tiger', hex: 0xff9a2e, cost: 120 },
  violet:  { name: 'Grape', hex: 0xa97bff, cost: 300 },
  gold:    { name: 'Gold', hex: 0xffd23f, cost: 900 },
  rainbow: { name: 'Rainbow', hex: 0xffffff, cost: 2500 },
};

// ---------- story missions ----------
// goal types: kill, card, build, ride, nest, skill, rings, nukeShield, boss, allNests
// goal types: kill, card, build, ride, nest, skill, rings, visit, bossIsle, nukeShield, boss, moonBoss, allNests
// scene: a dialogue scene from story.js played when the step begins
export const STORY = [
  { text: 'Pop 3 goo monsters',              goal: { t: 'kill', n: 3 },              reward: { coins: 40, xp: 30 }, bolt: 'Goo monsters! Point at them and zap!' },
  { text: 'Grab the glowing card',           goal: { t: 'card', id: 'lasers' },      reward: { coins: 30, gear: 2, chip: 2, cell: 1 }, mark: 'card:lasers', bolt: 'See that pink light? Walk into it!' },
  { text: 'Build the Laser Eye at the Workshop', goal: { t: 'build', id: 'laser' },  reward: { coins: 60, xp: 40 }, mark: 'workshop', bolt: 'Walk to the big dome and build my Laser Eye!' },
  { text: 'Hop in the Zoom Buggy',           goal: { t: 'ride', id: 'buggy' },       reward: { coins: 40 }, mark: 'veh:buggy', bolt: 'Want a ride? The orange buggy is yours.' },
  { text: 'Smash the Meadow Nest',           goal: { t: 'nest', id: 'm1' },          reward: { coins: 150, xp: 80, crate: 1 }, mark: 'nest:m1', bolt: 'That purple nest makes monsters. Shoot its glowing heart!' },
  { text: 'Use a skill point',               goal: { t: 'skill' },                   reward: { coins: 50 }, scene: 'blaze', bolt: 'You got stronger! Tap my face, then SKILLS.' },
  { text: 'Take the Boom Tank to the Woods Nest', goal: { t: 'nest', id: 'f1' },     reward: { coins: 250, xp: 120 }, mark: 'nest:f1', bolt: 'The tank is unlocked! Its cannon loves nests.' },
  { text: 'Fly the helicopter to the Woods tower', goal: { t: 'card', id: 'wings' }, reward: { coins: 150 }, mark: 'card:wings', bolt: 'The Whirly Bird is ready! Hold UP to fly.' },
  { text: 'Free a nest in the Dusty Dunes',  goal: { t: 'nest', id: 'd1', zone: 'desert' }, reward: { coins: 300, xp: 150, crate: 1 }, mark: 'nest:d1', bolt: 'The desert needs us. Watch out for Brutes!' },
  { text: 'Fly the Sky Dart through 6 rings', goal: { t: 'rings', n: 6 },            reward: { coins: 300, xp: 150 }, mark: 'veh:plane', bolt: 'The plane is unlocked! Catch the sky rings.' },
  { text: 'Free the Peak Nest on the mountain', goal: { t: 'nest', id: 's2' },       reward: { coins: 400, xp: 200, gear: 4, chip: 4, cell: 4 }, mark: 'nest:s2', bolt: 'The ATOM card is on top of the mountain. Fly up!' },
  { text: 'Build the Mega Nuke',             goal: { t: 'build', id: 'nuke' },       reward: { coins: 200 }, mark: 'workshop', bolt: 'We have the ATOM card. Build the Mega Nuke!' },
  // ---- act 2: the four Element Cores ----
  { text: 'Sail to Thunder Marsh',           goal: { t: 'visit', isle: 'storm' },    reward: { coins: 200, xp: 150 }, mark: 'isle:storm', scene: 'cores', bolt: 'Take the Wave Skipper from the dock. Thunder Marsh is to the west!' },
  { text: 'Free the Bog Nest',               goal: { t: 'nest', id: 't1' },          reward: { coins: 350, xp: 200, crate: 1 }, mark: 'nest:t1', scene: 'storm', bolt: 'Sparkjellies call lightning. Watch the circles on the ground!' },
  { text: 'Defeat Voltra on the Storm Spire', goal: { t: 'bossIsle', id: 'storm' },  reward: { coins: 800, xp: 500, crate: 2 }, mark: 'arena:storm', scene: 'patch', bolt: 'Climb the spire. Voltra lives in the storm at the top.' },
  { text: 'Cross the sea to Scorpion Canyon', goal: { t: 'visit', isle: 'dune' },    reward: { coins: 250, xp: 200 }, mark: 'isle:dune', bolt: 'One core down! Scorpion Canyon is far to the south.' },
  { text: 'Free the Dune Hive',              goal: { t: 'nest', id: 'c1' },          reward: { coins: 450, xp: 260, crate: 1 }, mark: 'nest:c1', scene: 'dune', bolt: 'Burrowers dig under the sand. Keep moving!' },
  { text: 'Defeat King Skitter in the canyon', goal: { t: 'bossIsle', id: 'dune' },  reward: { coins: 1000, xp: 650, crate: 2 }, mark: 'arena:dune', scene: 'anvil', bolt: 'The canyon floor is his throne room. Bring the whole squad.' },
  { text: 'Sail east to Ember Isle',         goal: { t: 'visit', isle: 'ember' },    reward: { coins: 300, xp: 250 }, mark: 'isle:ember', bolt: 'Two cores! Ember Isle is the smoking one in the east.' },
  { text: 'Free the Cinder Nest',            goal: { t: 'nest', id: 'e1' },          reward: { coins: 550, xp: 320, crate: 1 }, mark: 'nest:e1', scene: 'ember', bolt: 'Do not stand in the lava! Boomers blow up, so pop them from far away.' },
  { text: 'Defeat Magmaw at the Forge',      goal: { t: 'bossIsle', id: 'ember' },   reward: { coins: 1200, xp: 800, crate: 2 }, mark: 'arena:ember', bolt: 'Magmaw is waiting on the forge terrace. Ice hurts him most.' },
  { text: 'Head north to Frostfang',         goal: { t: 'visit', isle: 'frost' },    reward: { coins: 350, xp: 300 }, mark: 'isle:frost', bolt: 'Three cores! The last one is in the frozen north.' },
  { text: 'Free the Rime Nest',              goal: { t: 'nest', id: 'g1' },          reward: { coins: 650, xp: 380, crate: 1 }, mark: 'nest:g1', scene: 'frost', bolt: 'Wisps fade away. Hit them when they glow solid!' },
  { text: 'Defeat Glacia on the frozen lake', goal: { t: 'bossIsle', id: 'frost' },  reward: { coins: 1500, xp: 1000, crate: 2 }, mark: 'arena:frost', scene: 'orlaLog', bolt: 'She makes copies of herself. Only one is real.' },
  // ---- act 3: the king and the star ----
  { text: 'Nuke the Goo Shield',             goal: { t: 'nukeShield' },              reward: { coins: 400, xp: 300 }, mark: 'crater', scene: 'fourCores', bolt: 'All four cores power the nuke now. Fire it at the purple shield!' },
  { text: 'Defeat the Goo King',             goal: { t: 'boss' },                    reward: { coins: 2000, xp: 1200, crate: 3 }, mark: 'crater', bolt: 'The Goo King! Keep moving and keep zapping!' },
  { text: 'Ride the rocket to the Moon',     goal: { t: 'visit', isle: 'moon' },     reward: { coins: 500, xp: 400 }, mark: 'rocket', scene: 'orla', bolt: 'The goo came from the Moon. The rocket at Robo Base is ready!' },
  { text: 'Find NOVA at the heart of the Moon', goal: { t: 'bossIsle', id: 'moon' }, reward: { coins: 3000, xp: 2000, crate: 3 }, mark: 'arena:moon', scene: 'moon', bolt: 'Low gravity! Jump high. NOVA is in the ring of black stones.' },
  { text: 'Free every nest in the islands',  goal: { t: 'allNests' },                reward: { coins: 3000, xp: 1500, crate: 3 }, scene: 'ending', bolt: 'Let\'s clean up every last nest together!' },
];

// ---------- the squad ----------
// role abilities live in squad.js. bond levels unlock perks and new lines.
export const SQUAD = {
  blaze: { name: 'Kira', call: 'Blaze', role: 'Assault', color: 0xff6a3c, css: '#ff7a4a', suit: 'magma', helm: 'visor', weapon: 'zapper', el: 'fire', hp: 150,
    ability: 'Fire Burst', text: 'Brave and loud. Wants to be the best ranger ever.', join: 5, likes: 'big pops', fears: 'deep water' },
  patch: { name: 'Tomo', call: 'Patch', role: 'Medic', color: 0x58e08a, css: '#68e89a', suit: 'jungle', helm: 'bubble', weapon: 'blaster', el: 'toxin', hp: 130,
    ability: 'Heal Bubble', text: 'Gentle and a little nervous. Fixes robots, plants and friends.', join: 15, likes: 'rescued robots', fears: 'thunder' },
  anvil: { name: 'Bruno', call: 'Anvil', role: 'Guardian', color: 0x6ea8ff, css: '#7eb4ff', suit: 'royal', helm: 'horned', weapon: 'cannon', el: 'earth', hp: 240,
    ability: 'Shield Wall', text: 'Calm, strong and kind. Built half of Robo Base with his own hands.', join: 18, likes: 'freed nests', fears: 'losing his friends' },
  orla:  { name: 'Captain Orla', call: 'Comet', role: 'Sharpshooter', color: 0xffd23f, css: '#ffd84f', suit: 'gold', helm: 'classic', weapon: 'rail', el: 'light', hp: 170,
    ability: 'Mark Target', text: 'Your teacher. She vanished the day the goo came.', join: 26, likes: 'weak-spot hits', fears: 'nothing she will admit' },
};
export const SQUAD_ORDER = Object.keys(SQUAD);
export const BOND = [0, 60, 160, 320, 560, 900];           // bond xp for levels 1-5
export const BOND_PERK = ['', 'Follows you into battle', '+15% damage', 'Ability recharges faster', 'Revives you in Second Wind', 'Signature move unlocked'];

// ---------- ranger looks ----------
export const SUITS = {
  ranger: { name: 'Ranger', cost: 0, a: 0xf4f7ff, b: 0x35a0ff },
  stealth: { name: 'Night Ops', cost: 400, a: 0x2a3350, b: 0x35e4ff },
  jungle: { name: 'Jungle', cost: 400, a: 0x4a7a3a, b: 0xd8c070 },
  arctic: { name: 'Arctic', cost: 600, a: 0xe8f4ff, b: 0x8fdcff },
  magma:  { name: 'Magma', cost: 600, a: 0x3a2a2a, b: 0xff6a2a },
  royal:  { name: 'Royal', cost: 900, a: 0x3b3f9a, b: 0xffd23f },
  neon:   { name: 'Neon', cost: 1200, a: 0x1c1e2a, b: 0xff4dd2 },
  gold:   { name: 'Champion', cost: 0, a: 0xffd23f, b: 0xfff2a8, lock: 'Beat the Goo King' },
};
export const HELMS = { classic: { name: 'Classic', cost: 0 }, visor: { name: 'Racer', cost: 300 }, bubble: { name: 'Bubble', cost: 300 }, horned: { name: 'Viking', cost: 700 }, ears: { name: 'Kitty', cost: 700 } };
export const PACKS = { none: { name: 'None', cost: 0 }, jet: { name: 'Jet pack', cost: 350 }, wings: { name: 'Wings', cost: 800 }, antenna: { name: 'Radio', cost: 250 }, tank: { name: 'Bubble tank', cost: 500 } };
export const TRAILS = { none: { name: 'None', cost: 0 }, spark: { name: 'Sparks', cost: 500, color: 0x35e4ff }, star: { name: 'Stardust', cost: 900, color: 0xffd23f }, heart: { name: 'Hearts', cost: 900, color: 0xff6ec7 }, rainbow: { name: 'Rainbow', cost: 2000, color: 0xffffff } };
export const TINTS = [0x35a0ff, 0x35e4ff, 0x58e08a, 0x8dff4a, 0xffd23f, 0xff9a2e, 0xff5a3c, 0xff6ec7, 0xa97bff, 0xf4f7ff, 0x8792a8, 0x2a3350];
export const CALLSIGN = { a: ['Swift', 'Brave', 'Lucky', 'Mighty', 'Clever', 'Turbo', 'Sunny', 'Cosmic', 'Electric', 'Golden', 'Rapid', 'Shiny', 'Bouncy', 'Daring', 'Fuzzy', 'Jolly'],
  b: ['Falcon', 'Otter', 'Comet', 'Panda', 'Rocket', 'Tiger', 'Robot', 'Dolphin', 'Phoenix', 'Badger', 'Gecko', 'Wolf', 'Koala', 'Dragon', 'Puffin', 'Lynx'] };

// ---------- weather ----------
// per island: how likely each sky is. Each front lasts a few minutes.
export const CLIMATE = {
  home:  { clear: 6, cloudy: 3, rain: 2, storm: 0.7, fog: 0.8 },
  storm: { rain: 3, storm: 5, fog: 1, cloudy: 1, tornado: 1 },
  dune:  { clear: 4, sandstorm: 3, cloudy: 1, tornado: 1.2 },
  ember: { ash: 4, clear: 1, cinders: 2.5 },
  frost: { snow: 3, blizzard: 3, clear: 1, fog: 1 },
  moon:  { space: 1 },
};
export const WEATHER = {
  clear:     { name: 'Clear skies', cover: 0.25, storm: 0, wind: 0.3, fog: 0.0011, wave: 0.9 },
  cloudy:    { name: 'Cloudy', cover: 0.65, storm: 0.1, wind: 0.5, fog: 0.0014, wave: 1.1 },
  fog:       { name: 'Thick fog', cover: 0.75, storm: 0.15, wind: 0.15, fog: 0.007, wave: 0.7 },
  rain:      { name: 'Rain', cover: 0.9, storm: 0.45, wind: 0.8, fog: 0.0028, wave: 1.5, rain: 0.6, wet: 1 },
  storm:     { name: 'Thunderstorm', cover: 1, storm: 1, wind: 1.5, fog: 0.004, wave: 2.4, rain: 1, wet: 1, lightning: 1, danger: 'Lightning! Stay away from the circles.' },
  tornado:   { name: 'Tornado', cover: 1, storm: 0.9, wind: 2.2, fog: 0.0045, wave: 2.6, rain: 0.5, wet: 0.6, lightning: 0.4, tornado: 1, danger: 'A tornado! Do not let it catch you.' },
  sandstorm: { name: 'Sandstorm', cover: 0.5, storm: 0.3, wind: 2.0, fog: 0.011, wave: 1.4, dust: 1, tint: [1.0, 0.72, 0.42], danger: 'Sandstorm! You can hardly see.' },
  ash:       { name: 'Falling ash', cover: 0.8, storm: 0.35, wind: 0.5, fog: 0.004, wave: 1.1, ash: 0.6, tint: [0.75, 0.5, 0.42] },
  cinders:   { name: 'Cinder rain', cover: 0.95, storm: 0.6, wind: 0.9, fog: 0.005, wave: 1.4, ash: 1, meteors: 1, tint: [1.0, 0.45, 0.25], danger: 'Burning rocks are falling! Watch the sky.' },
  snow:      { name: 'Snowfall', cover: 0.85, storm: 0.25, wind: 0.6, fog: 0.004, wave: 1.1, snow: 0.6 },
  blizzard:  { name: 'Blizzard', cover: 1, storm: 0.7, wind: 2.2, fog: 0.012, wave: 2.0, snow: 1, cold: 1, danger: 'Blizzard! Find shelter or keep moving to stay warm.' },
  space:     { name: 'Starlight', cover: 0, storm: 0, wind: 0, fog: 0.0002, wave: 0, space: 1 },
};

// ---------- quests and the ranger track ----------
// ev: bus event · n: target by tier
export const QUESTS = [
  { id: 'pop',     text: (n) => `Pop ${n} monsters`,               ev: 'kill',       n: [30, 60],  stars: 20 },
  { id: 'weak',    text: (n) => `Land ${n} weak-spot hits`,        ev: 'weak',       n: [15, 40],  stars: 25 },
  { id: 'elite',   text: (n) => `Pop ${n} golden elites`,          ev: 'elite',      n: [3, 8],    stars: 30 },
  { id: 'nest',    text: (n) => `Free ${n} goo nest${n > 1 ? 's' : ''}`, ev: 'nest', n: [1, 3],    stars: 40 },
  { id: 'chest',   text: (n) => `Open ${n} treasure chests`,       ev: 'chest',      n: [4, 10],   stars: 20 },
  { id: 'rescue',  text: (n) => `Rescue ${n} Glitch Bots`,         ev: 'rescue',     n: [3, 8],    stars: 25 },
  { id: 'combo',   text: (n) => `Reach a x${n} combo`,             ev: 'combo',      n: [12, 25],  stars: 25, max: true },
  { id: 'fire',    text: (n) => `Pop ${n} monsters with Fire`,     ev: 'el:fire',    n: [12, 30],  stars: 25 },
  { id: 'ice',     text: (n) => `Pop ${n} monsters with Ice`,      ev: 'el:ice',     n: [12, 30],  stars: 25 },
  { id: 'volt',    text: (n) => `Pop ${n} monsters with Volt`,     ev: 'el:volt',    n: [12, 30],  stars: 25 },
  { id: 'crate',   text: (n) => `Open ${n} weapon capsules`,       ev: 'crate',      n: [2, 5],    stars: 20 },
  { id: 'wave',    text: (n) => `Clear ${n} Arena waves`,          ev: 'wave',       n: [5, 15],   stars: 35 },
  { id: 'revive',  text: (n) => `Revive a squadmate ${n} time${n > 1 ? 's' : ''}`, ev: 'revive', n: [1, 4], stars: 25 },
  { id: 'storm',   text: (n) => `Pop ${n} monsters in bad weather`, ev: 'stormkill', n: [15, 40],  stars: 30 },
  { id: 'coins',   text: (n) => `Collect ${n} coins`,              ev: 'coin',       n: [400, 1200], stars: 20 },
  { id: 'boss',    text: (n) => `Beat ${n} boss${n > 1 ? 'es' : ''}`, ev: 'bossdown', n: [1, 2],   stars: 50 },
];
export const TRACK_STEP = 100;                             // stars per tier
export const TRACK = [
  { coins: 150 }, { crate: 1 }, { scrap: 10 }, { cos: ['suits', 'stealth'] }, { coins: 300 }, { crate: 1 }, { gear: 6, chip: 6, cell: 6 }, { cos: ['packs', 'antenna'] }, { coins: 400 }, { crate: 2 },
  { scrap: 20 }, { cos: ['helms', 'visor'] }, { coins: 500 }, { crate: 1, rare: 2 }, { sp: 1 }, { cos: ['trails', 'spark'] }, { coins: 700 }, { crate: 2 }, { scrap: 30 }, { cos: ['suits', 'arctic'] },
  { coins: 900 }, { crate: 1, rare: 3 }, { sp: 1 }, { cos: ['packs', 'wings'] }, { coins: 1200 }, { crate: 3 }, { scrap: 50 }, { cos: ['helms', 'ears'] }, { coins: 1500 }, { crate: 1, rare: 4, cos: ['trails', 'rainbow'] },
];
// rival rangers on the scoreboards (the squad and friends play too)
export const RIVALS = [['Blaze', 0.92], ['Patch', 0.55], ['Anvil', 0.7], ['Comet', 1.18], ['Pip', 0.35], ['Pixel Otter', 0.8], ['Turbo Lynx', 1.05], ['Sunny Gecko', 0.45], ['Cosmic Wolf', 1.3], ['Jolly Puffin', 0.62], ['Daring Falcon', 1.5], ['Fuzzy Panda', 0.28]];
export const MODES = {
  arena: { name: 'Arena Rush', text: 'Waves of monsters with your squad. How far can you go?', unit: 'wave', icon: 'trophy' },
  trial: { name: 'Sky Trial', text: 'Fly the Sky Dart through 12 rings as fast as you can.', unit: 's', icon: 'plane', lower: true },
  rush:  { name: 'Boss Rush', text: 'Every boss, one after another. For legends only.', unit: 'bosses', icon: 'fire', need: 'kingDown' },
};

// rotating bounties
export const BOUNTIES = [
  { id: 'pop',     text: (n) => `Pop ${n} monsters`,            ev: 'kill',   n: [20, 35, 50],   reward: 120 },
  { id: 'coins',   text: (n) => `Collect ${n} coins`,           ev: 'coin',   n: [150, 300, 500], reward: 100 },
  { id: 'chest',   text: (n) => `Open ${n} treasure chests`,    ev: 'chest',  n: [3, 5, 8],      reward: 150 },
  { id: 'rescue',  text: (n) => `Rescue ${n} Glitch Bots`,      ev: 'rescue', n: [2, 4, 6],      reward: 180 },
  { id: 'combo',   text: (n) => `Reach a x${n} combo`,          ev: 'combo',  n: [8, 12, 18],    reward: 140, max: true },
  { id: 'drive',   text: (n) => `Bump ${n} monsters with a vehicle`, ev: 'bump', n: [8, 14, 20], reward: 130 },
  { id: 'ring',    text: (n) => `Fly through ${n} sky rings`,   ev: 'ring',   n: [5, 8, 12],     reward: 150 },
  { id: 'brute',   text: (n) => `Pop ${n} Brutes`,              ev: 'kill:brute', n: [2, 4, 6],  reward: 200 },
];

// badges
export const BADGES = [
  { id: 'pop1',    name: 'First Pop',       text: 'Pop your first monster',     stat: 'kills', n: 1 },
  { id: 'pop100',  name: 'Goo Buster',      text: 'Pop 100 monsters',           stat: 'kills', n: 100 },
  { id: 'pop500',  name: 'Goo Master',      text: 'Pop 500 monsters',           stat: 'kills', n: 500 },
  { id: 'combo10', name: 'Combo Kid',       text: 'Reach a x10 combo',          stat: 'bestCombo', n: 10 },
  { id: 'combo25', name: 'Combo Legend',    text: 'Reach a x25 combo',          stat: 'bestCombo', n: 25 },
  { id: 'coins1k', name: 'Piggy Bank',      text: 'Collect 1,000 coins',        stat: 'coins', n: 1000 },
  { id: 'coins10k', name: 'Treasure Dragon', text: 'Collect 10,000 coins',      stat: 'coins', n: 10000 },
  { id: 'chest10', name: 'Treasure Hunter', text: 'Open 10 chests',             stat: 'chests', n: 10 },
  { id: 'cards',   name: 'Professor',       text: 'Find 12 tech cards',         stat: 'cards', n: 12 },
  { id: 'cards20', name: 'Grand Professor', text: 'Find all 20 tech cards',     stat: 'cards', n: 20 },
  { id: 'quiz',    name: 'Quiz Whiz',       text: 'Answer 6 quizzes right',     stat: 'quiz', n: 6 },
  { id: 'mods',    name: 'Robot Builder',   text: 'Build 6 robot modules',      stat: 'modules', n: 6 },
  { id: 'modsall', name: 'Master Engineer', text: 'Build every robot module',   stat: 'modules', n: 12 },
  { id: 'rescue5', name: 'Robot Friend',    text: 'Rescue 5 Glitch Bots',       stat: 'rescued', n: 5 },
  { id: 'rescue20', name: 'Robot Hero',     text: 'Rescue 20 Glitch Bots',      stat: 'rescued', n: 20 },
  { id: 'nest1',   name: 'Nest Smasher',    text: 'Free your first nest',       stat: 'nests', n: 1 },
  { id: 'nestall', name: 'Island Hero',     text: 'Free 7 nests',               stat: 'nests', n: 7 },
  { id: 'nest15',  name: 'Archipelago Hero', text: 'Free all 15 nests',         stat: 'nests', n: 15 },
  { id: 'rides',   name: 'Driver, Pilot, Captain', text: 'Ride 5 vehicles',     stat: 'rides', n: 5 },
  { id: 'boss1',   name: 'Giant Slayer',    text: 'Beat an island boss',        stat: 'bosses', n: 1 },
  { id: 'boss5',   name: 'Legend of the Isles', text: 'Beat every island boss', stat: 'bosses', n: 5 },
  { id: 'crit',    name: 'Sharp Eye',       text: 'Land 100 weak-spot hits',    stat: 'weak', n: 100 },
  { id: 'revive',  name: 'Got Your Back',   text: 'Revive a squadmate 5 times', stat: 'revives', n: 5 },
  { id: 'legend',  name: 'Golden Find',     text: 'Find a Legendary weapon',    stat: 'legendary', n: 1 },
  { id: 'isles',   name: 'Explorer',        text: 'Visit all 6 islands',        stat: 'isles', n: 6 },
  { id: 'wave10',  name: 'Arena Star',      text: 'Reach wave 10 in the Arena', stat: 'bestWave', n: 10 },
  { id: 'storm',   name: 'Storm Chaser',    text: 'Survive a tornado',          stat: 'tornado', n: 1 },
  { id: 'rings',   name: 'Sky Ace',         text: 'Fly through 30 sky rings',   stat: 'rings', n: 30 },
  { id: 'lock1',   name: 'Light Bringer',   text: 'Open your first Sun Lock',   stat: 'locks', n: 1 },
  { id: 'lit1',    name: 'Harbour Light',   text: 'Light a whole island',       stat: 'lit', n: 1 },
  { id: 'lock18',  name: 'Sunwake',         text: 'Open all 18 Sun Locks',      stat: 'locks', n: 18 },
  { id: 'nuke',    name: 'Big Boom',        text: 'Pop 12 monsters with one nuke', stat: 'nukeBest', n: 12 },
  { id: 'king',    name: 'King Popper',     text: 'Defeat the Goo King',        stat: 'kings', n: 1 },
  { id: 'lvl10',   name: 'Rising Star',     text: 'Reach level 10',             stat: 'level', n: 10 },
  { id: 'streak3', name: 'Back Again',      text: 'Play 3 days in a row',       stat: 'streak', n: 3 },
];

export const DAILY = [60, 90, 120, 160, 220, 300, 500]; // coins by streak day

export const COLORS = {
  ink: 0x14224a, bolt: 0x35e4ff, sun: 0xffd23f, goo: 0x9b4dff, gooDark: 0x4a1d8f, hot: 0xff5a3c, leaf: 0x58d16a, coin: 0xffc928,
};
