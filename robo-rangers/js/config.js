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
  eye: 1.55, radius: 0.5, speed: 6.4, accel: 14, gravity: 26, jump: 9.2,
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
export const WEAPONS = {
  blaster: { name: 'Spark Blaster', dmg: 14, rate: 4.6, speed: 120, color: 0x35e4ff, spread: 0.0,  pellets: 1, level: 1, cost: 0,    blurb: 'Your trusty pew-pew.' },
  zapper:  { name: 'Rapid Zapper',  dmg: 8,  rate: 11,  speed: 130, color: 0xffe14a, spread: 0.014, pellets: 1, level: 3, cost: 250,  blurb: 'Super fast zaps.' },
  scatter: { name: 'Star Scatter',  dmg: 9,  rate: 1.7, speed: 95,  color: 0xff7ad9, spread: 0.075, pellets: 7, level: 5, cost: 700,  blurb: 'A wide fan of stars.', range: 40 },
  cannon:  { name: 'Boom Cannon',   dmg: 95, rate: 0.95, speed: 46, color: 0xff8a3c, spread: 0.0,  pellets: 1, level: 8, cost: 1400, blurb: 'One big KABOOM.', splash: 7, shell: true },
};
export const WEAPON_ORDER = ['blaster', 'zapper', 'scatter', 'cannon'];
export const WEAPON_MAX = 5;
export const weaponDmgMul = (lvl) => 1 + 0.3 * (lvl - 1);
export const weaponUpCost = (id, lvl) => Math.round((120 + WEAPONS[id].cost * 0.35) * lvl);

export const NUKE = { radius: 75, dmg: 2500, chargePerKill: 3.4 };

// ---------- skills ----------
export const SKILLS = {
  agi: { name: 'Agility',      color: '#35e4ff', max: 10, per: 'Run, jump and shoot faster',
         perks: { 3: 'Double jump', 6: 'Super sprint', 10: 'Triple jump' } },
  str: { name: 'Strength',     color: '#ff6a4d', max: 10, per: 'Hit harder and get more hearts',
         perks: { 3: 'Shots push monsters back', 6: 'Stomp shockwave when you land', 10: 'Giant cannon blasts' } },
  int: { name: 'Intelligence', color: '#b58cff', max: 10, per: 'More XP and coins. Bolt gets smarter',
         perks: { 3: 'Chests show on your map', 6: 'Bolt shoots twice', 10: 'Nuke charges twice as fast' } },
};
export const xpNeed = (lvl) => Math.round(50 + 38 * Math.pow(lvl - 1, 1.32));
export const RANKS = [[1, 'Rookie'], [4, 'Scout'], [8, 'Ranger'], [13, 'Captain'], [19, 'Commander'], [26, 'Legend']];
export const rankFor = (lvl) => { let r = RANKS[0][1]; for (const [l, n] of RANKS) if (lvl >= l) r = n; return r; };

// ---------- monsters ----------
export const MONSTERS = {
  gloop:     { name: 'Gloop',      hp: 28,   speed: 3.0, dmg: 8,  xp: 8,   coins: [1, 3],  r: 0.85, h: 1.1, move: 'hop',  attack: 'melee', aggro: 26, fact: 'A bouncy blob of goo. Loves to hop.' },
  chomper:   { name: 'Chomper',    hp: 46,   speed: 5.6, dmg: 11, xp: 14,  coins: [2, 4],  r: 0.8,  h: 1.3, move: 'run',  attack: 'melee', aggro: 32, fact: 'All mouth, tiny legs. Runs fast!' },
  spitter:   { name: 'Spitter',    hp: 60,   speed: 0,   dmg: 10, xp: 18,  coins: [2, 5],  r: 0.8,  h: 2.2, move: 'root', attack: 'spit',  aggro: 38, range: 34, fact: 'A goo plant that spits slow goo balls. Step aside!' },
  flapper:   { name: 'Flapper',    hp: 34,   speed: 7.5, dmg: 9,  xp: 16,  coins: [2, 4],  r: 0.75, h: 0.9, move: 'fly',  attack: 'swoop', aggro: 44, fact: 'One big eye and two flappy wings.' },
  brute:     { name: 'Brute',      hp: 300,  speed: 2.5, dmg: 22, xp: 70,  coins: [8, 14], r: 1.9,  h: 3.6, move: 'walk', attack: 'slam',  aggro: 36, fact: 'Big and slow. Jump when it slams the ground!' },
  glitchbot: { name: 'Glitch Bot', hp: 85,   speed: 3.2, dmg: 10, xp: 30,  coins: [3, 6],  r: 0.8,  h: 1.9, move: 'walk', attack: 'laser', aggro: 36, range: 26, rescue: true, fact: 'A good robot with goo on its head. Zap the goo to rescue it!' },
  king:      { name: 'Goo King',   hp: 5200, speed: 4.2, dmg: 26, xp: 1500, coins: [150, 200], r: 5.2, h: 8, move: 'boss', attack: 'boss', aggro: 120, fact: 'The boss of all the goo. Wears a tiny crown.' },
};
export const SPAWN_TABLE = {
  meadow: ['gloop', 'gloop', 'gloop', 'gloop', 'chomper'],
  forest: ['gloop', 'chomper', 'chomper', 'spitter', 'spitter', 'flapper'],
  desert: ['chomper', 'chomper', 'spitter', 'glitchbot', 'glitchbot', 'brute'],
  snow:   ['flapper', 'flapper', 'glitchbot', 'brute', 'gloop', 'chomper'],
  crater: ['chomper', 'flapper', 'brute', 'glitchbot', 'spitter'],
};
export const MONSTER_COLOR = { gloop: 0xc566ff, chomper: 0xff6a5a, spitter: 0xff5cb8, flapper: 0x7f72ff, brute: 0xa58ad0, glitchbot: 0xffffff, king: 0xa24dff };
export const ELITE_COLOR = 0xffc928;

// ---------- vehicles ----------
export const VEHICLES = {
  buggy: { name: 'Zoom Buggy',  need: 0, speed: 27, hint: 'Fast! Bump the little monsters.' },
  tank:  { name: 'Boom Tank',   need: 1, speed: 11, hint: 'Big cannon. Squashes goo.' },
  heli:  { name: 'Whirly Bird', need: 2, speed: 22, hint: 'Fly anywhere. Hold UP to rise.' },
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
export const CARD_ORDER = Object.keys(CARDS);

// ---------- robot modules built at the workshop ----------
export const MODULES = {
  laser:   { name: 'Laser Eye',      card: 'lasers',    cost: { gear: 2, chip: 2, cell: 1 }, blurb: 'Bolt zaps monsters for you.' },
  radar:   { name: 'Monster Radar',  card: 'sensors',   cost: { gear: 2, chip: 4, cell: 1 }, blurb: 'Monsters show up on your map.' },
  turbo:   { name: 'Turbo Motors',   card: 'motors',    cost: { gear: 5, chip: 1, cell: 2 }, blurb: 'You and your vehicles go faster.' },
  magnet:  { name: 'Coin Magnet',    card: 'magnets',   cost: { gear: 4, chip: 2, cell: 2 }, blurb: 'Coins fly to you from far away.' },
  shield:  { name: 'Bubble Shield',  card: 'batteries', cost: { gear: 3, chip: 3, cell: 5 }, blurb: 'A shield that recharges by itself.' },
  gearbox: { name: 'Power Gears',    card: 'gears',     cost: { gear: 8, chip: 2, cell: 2 }, blurb: 'Vehicle weapons hit much harder.' },
  beamer:  { name: 'Vehicle Beamer', card: 'code',      cost: { gear: 4, chip: 6, cell: 3 }, blurb: 'Call your last vehicle to you.' },
  brain:   { name: 'Smart Brain',    card: 'ai',        cost: { gear: 3, chip: 8, cell: 3 }, blurb: 'Bolt aims better and hits harder.' },
  medic:   { name: 'Sun Healer',     card: 'solar',     cost: { gear: 2, chip: 4, cell: 6 }, blurb: 'Bolt slowly fixes your hearts.' },
  jet:     { name: 'Jet Boots',      card: 'rockets',   cost: { gear: 6, chip: 3, cell: 6 }, blurb: 'Hold JUMP in the air to fly!' },
  ace:     { name: 'Flight Computer', card: 'wings',    cost: { gear: 5, chip: 6, cell: 4 }, blurb: 'Plane and helicopter fly faster.' },
  nuke:    { name: 'Mega Nuke',      card: 'atoms',     cost: { gear: 8, chip: 8, cell: 8 }, blurb: 'One giant boom that clears everything.' },
};
export const MODULE_ORDER = Object.keys(MODULES);
export const PARTS = { gear: { name: 'Gears', color: '#ffd23f' }, chip: { name: 'Chips', color: '#58d16a' }, cell: { name: 'Power cells', color: '#35e4ff' } };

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
export const STORY = [
  { text: 'Pop 3 goo monsters',              goal: { t: 'kill', n: 3 },              reward: { coins: 40, xp: 30 }, bolt: 'Goo monsters! Point at them and zap!' },
  { text: 'Grab the glowing card',           goal: { t: 'card', id: 'lasers' },      reward: { coins: 30, gear: 2, chip: 2, cell: 1 }, mark: 'card:lasers', bolt: 'See that pink light? Walk into it!' },
  { text: 'Build the Laser Eye at the Workshop', goal: { t: 'build', id: 'laser' },  reward: { coins: 60, xp: 40 }, mark: 'workshop', bolt: 'Walk to the big dome and build my Laser Eye!' },
  { text: 'Hop in the Zoom Buggy',           goal: { t: 'ride', id: 'buggy' },       reward: { coins: 40 }, mark: 'veh:buggy', bolt: 'Want a ride? The orange buggy is yours.' },
  { text: 'Smash the Meadow Nest',           goal: { t: 'nest', id: 'm1' },          reward: { coins: 150, xp: 80 }, mark: 'nest:m1', bolt: 'That purple nest makes monsters. Shoot its glowing heart!' },
  { text: 'Use a skill point',               goal: { t: 'skill' },                   reward: { coins: 50 }, bolt: 'You got stronger! Tap my face, then SKILLS.' },
  { text: 'Take the Boom Tank to the Woods Nest', goal: { t: 'nest', id: 'f1' },     reward: { coins: 250, xp: 120 }, mark: 'nest:f1', bolt: 'The tank is unlocked! Its cannon loves nests.' },
  { text: 'Fly the helicopter to the Woods tower', goal: { t: 'card', id: 'wings' }, reward: { coins: 150 }, mark: 'card:wings', bolt: 'The Whirly Bird is ready! Hold UP to fly.' },
  { text: 'Free a nest in the Dusty Dunes',  goal: { t: 'nest', id: 'd1', zone: 'desert' }, reward: { coins: 300, xp: 150 }, mark: 'nest:d1', bolt: 'The desert needs us. Watch out for Brutes!' },
  { text: 'Fly the Sky Dart through 6 rings', goal: { t: 'rings', n: 6 },            reward: { coins: 300, xp: 150 }, mark: 'veh:plane', bolt: 'The plane is unlocked! Catch the sky rings.' },
  { text: 'Free the Peak Nest on the mountain', goal: { t: 'nest', id: 's2' },       reward: { coins: 400, xp: 200, gear: 4, chip: 4, cell: 4 }, mark: 'nest:s2', bolt: 'The ATOM card is on top of the mountain. Fly up!' },
  { text: 'Build the Mega Nuke',             goal: { t: 'build', id: 'nuke' },       reward: { coins: 200 }, mark: 'workshop', bolt: 'We have the ATOM card. Build the Mega Nuke!' },
  { text: 'Nuke the Goo Shield',             goal: { t: 'nukeShield' },              reward: { coins: 300, xp: 200 }, mark: 'crater', bolt: 'Pop monsters to charge the nuke. Then fire it at the purple shield!' },
  { text: 'Defeat the Goo King',             goal: { t: 'boss' },                    reward: { coins: 1500, xp: 800 }, mark: 'crater', bolt: 'The Goo King! Keep moving and keep zapping!' },
  { text: 'Free every nest on the island',   goal: { t: 'allNests' },                reward: { coins: 2000, xp: 1000 }, bolt: 'Let\'s clean up the whole island!' },
];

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
  { id: 'cards',   name: 'Professor',       text: 'Find all 12 tech cards',     stat: 'cards', n: 12 },
  { id: 'quiz',    name: 'Quiz Whiz',       text: 'Answer 6 quizzes right',     stat: 'quiz', n: 6 },
  { id: 'mods',    name: 'Robot Builder',   text: 'Build 6 robot modules',      stat: 'modules', n: 6 },
  { id: 'modsall', name: 'Master Engineer', text: 'Build every robot module',   stat: 'modules', n: 12 },
  { id: 'rescue5', name: 'Robot Friend',    text: 'Rescue 5 Glitch Bots',       stat: 'rescued', n: 5 },
  { id: 'rescue20', name: 'Robot Hero',     text: 'Rescue 20 Glitch Bots',      stat: 'rescued', n: 20 },
  { id: 'nest1',   name: 'Nest Smasher',    text: 'Free your first nest',       stat: 'nests', n: 1 },
  { id: 'nestall', name: 'Island Hero',     text: 'Free all 7 nests',           stat: 'nests', n: 7 },
  { id: 'rides',   name: 'Driver, Pilot, Captain', text: 'Ride all 4 vehicles', stat: 'rides', n: 4 },
  { id: 'rings',   name: 'Sky Ace',         text: 'Fly through 30 sky rings',   stat: 'rings', n: 30 },
  { id: 'nuke',    name: 'Big Boom',        text: 'Pop 12 monsters with one nuke', stat: 'nukeBest', n: 12 },
  { id: 'king',    name: 'King Popper',     text: 'Defeat the Goo King',        stat: 'kings', n: 1 },
  { id: 'lvl10',   name: 'Rising Star',     text: 'Reach level 10',             stat: 'level', n: 10 },
  { id: 'streak3', name: 'Back Again',      text: 'Play 3 days in a row',       stat: 'streak', n: 3 },
];

export const DAILY = [60, 90, 120, 160, 220, 300, 500]; // coins by streak day

export const COLORS = {
  ink: 0x14224a, bolt: 0x35e4ff, sun: 0xffd23f, goo: 0x9b4dff, gooDark: 0x4a1d8f, hot: 0xff5a3c, leaf: 0x58d16a, coin: 0xffc928,
};
