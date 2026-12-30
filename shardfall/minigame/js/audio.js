'use strict';
/**
 * Audio: the sounds of the Foldfire world, placed in space.
 *
 *   A.init(sfxVol, musicVol, opts)      opts { fx: false } leaves out reverb, direction and the limiter
 *   A.genStep(ms) -> 0..1               prepares sounds during boot; the rest is decoded in the background later
 *   A.setListener(x, y, z, yaw, pitch)  every frame; also drives everything that moves or is scheduled
 *   A.play(name, vol, rate, opt)        the player's own sounds and the interface (not placed in space)
 *   A.play3d(name, x, y, z, vol, rate, opt)    a sound at a point of the court; vol of bell_hit and gong_hit = force of the blow,
 *                                       of hit_body = damage / 50
 *   A.from(who, up, name, vol, rate, opt)      a sound of a courier, up metres above his feet: it goes where he { x, y, z } goes
 *   A.hush(who, word)                   what he (null: the player) still makes of the sounds that begin with word ends; '' = all
 *       opt { skip: join the sound so many seconds after its start, pace: its parts follow each other that much faster,
 *             beat: seconds between the shots of a burst; the same object with each of them, `at` is noted in it }
 *   A.fly(name, x, y, z, vx, vy, vz, vol, rate)      a sound that moves; for `whiz` x, y, z is the closest point of the pass
 *   A.loop(id, name, x, y, z, vol, radius)  start or move a lasting sound, A.loopStop(id) ends it
 *   A.space(mapId)                      ambience and reverb of a court, null = menu
 *   A.setOcclusion(fn)                  fn(x, y, z) -> 0 free .. 1 blocked, seen from the listener
 *   A.setWind(v)                        speed of the wind in m/s, every frame: 2.7 on a normal day, 16 in a gale
 *   A.storm(k)                          a storm of sand around the player, 0..1; stays until told otherwise
 *   A.prepare(what)                     'road', 'storm', 'eclipse', 'toll': decode in time what not every fight has (false as second argument: over)
 *   A.trim()                            the phone runs short of memory: give back every decoded sound that was not heard lately
 *   A.duck(k, rest)                     hold the music down, 1 = normal; rest: the game stands still, and the court with it
 *   A.music(name)                       'menu', 'road', 'battle', 'boss', 'end', null
 *   A.mood({ heat, dread, hush, edge, dark })    how the fight stands, 0..1 each, every frame: the music follows (see "the director")
 *   A.setIntensity(k)                   the same in one number, for whoever does not call mood
 *   A.sting(name, step)                 a gesture of the score: round kill multi death win lose boon warden eclipse storm toll crane last
 *   A.setVolumes(sfx, music), A.suspend(), A.resume(), A.has(name), A.stats()
 *
 * All effects come from one file (sub/core/sfx.bin, made by tools/audio/build.py), the music from loops on one grid
 * (sub/score). With WebAudio a placed sound runs through obstacles, air, distance and direction. The answer of the court
 * has two parts, because phones have no convolver: loud events bring a ready-made tail (sub/<court>/tail.bin), everything else runs through a small delay
 * network fitted to the ray-traced court (or the real impulse response, ir.mp3, where a convolver exists).
 * Without WebAudio the same clips are written to the user folder and played by a few InnerAudioContexts, which only
 * know loud and soft.
 */
var P = require('./platform');
var Loader = require('./loader');
var MAPS = require('./maps');

var SOUND = 343;                 // m/s
var NEAR = 6, WIDE = 14, EASED = 10, FLAT = 10, LAST = 7, TAIL = 6;      // voices: head-related, equal power, all placed ones of a phone that cannot keep up, not placed, lasting, tails
var ROOM = 1.25;                 // reverb a little stronger than physics, as every film mix has it

/* --------------------------------------------------------------------- mix */

/**
 * Every sound: [level, reach, room, rank, jitter, tail]
 * level   loudness in dB (50 ms, K-weighted) at volume 1 right next to the listener; the build measures every clip
 * reach   metres at which the level has dropped by 3 dB; from there on it follows 1 / distance
 * room    how strongly it excites the court
 * rank    who may keep playing when voices run out
 * jitter  random pitch, per cent up or down
 * tail    ready-made answer of the court, for loud events
 */
var MIX = {};
function mix(base, list) {
  for (var k in list) MIX[k] = [base[0] + list[k], base[1], base[2], base[3], base[4], base[5]];
}
mix([-11, 4, 1, 6, 3, 'string'], { shot_pulsar: 0, shot_hornet: -1.5, shot_sidekick: -0.5, shot_zip: -2.5 });
mix([-7, 5, 1, 7, 2, 'powder'], { shot_tricore: -0.5, shot_breaker: 1, shot_verdict: 1, shot_farsight: 0.5 });
mix([-8.5, 5, 1, 7, 2, 'rocket'], { shot_comet: 0 });
mix([-20, 2, 0.4, 3, 2], { load_pulsar: 0, load_hornet: 0, load_breaker: 0.5, load_tricore: 0, load_farsight: 0, load_comet: 0.5,
  load_sidekick: -0.5, load_zip: -1, load_verdict: 0.5, dry: 1 });
mix([-14, 2.5, 0.6, 5, 3], { swing_shiv: -2, swing_arcblade: 0, swing_quake: 0, 'throw': -4, bounce: -3 });
mix([-9, 3, 0.8, 6, 3, 'clang'], { parry: 0 });
mix([-6, 8, 1, 9, 2, 'blast'], { cracker: 0, rocket_blast: 0.5, slam: -2 });
mix([-14, 3, 0.6, 5, 0], { rocket_loop: 0, fuse_loop: -8, soul_bell: 4, stunned: 2, gourd: -5, echo_make: 0, echo_swap: 1 });
mix([-15.5, 4, 0.8, 3, 3], { hit_stone: 0, hit_sandstone: 0, hit_wood: 0, hit_bronze: 1, hit_ceramic: 1, hit_plaster: -1.5, hit_snow: -4, hit_cloth: -3.5,
  hit_water: -1, hit_paper: -2, hit_leaf: -4, hit_sand: -3.5, ricochet: 1.5, lantern_hit: 1 });
mix([-14, 2.5, 0.7, 4, 3], { whiz: 0 });
mix([-7, 7, 1, 8, 0.3, 'bell'], { bell_hit: 0 });
mix([-7.5, 7, 1, 8, 0.3, 'gong'], { gong_hit: 0 });
mix([-15.5, 3.5, 0.5, 4, 3], { step_stone: 0, step_sandstone: 0, step_wood: 0, step_snow: 0, step_water: 1, step_sand: -1, step_moss: -3.5, step_gravel: 1.5,
  land_stone: 1.5, land_sandstone: 1.5, land_wood: 1.5, land_snow: 1, land_water: 2.5, land_sand: 0.5 });
mix([-18, 2.5, 0.4, 3, 7], { slide_stone: 2, slide_sandstone: 2, slide_wood: 2, slide_snow: 1, slide_water: 3, slide_sand: 1, slide_moss: -1, slide_gravel: 3 });
mix([-18, 2.5, 0.4, 3, 3], { jump: -1, mantle: 0, robe: -4, splash: 6, wade: 0 });
mix([-12, 3, 0.6, 6, 2], { flesh: -2, head: 1, tick: 0, hurt: 1, kill: 1, defeat: -1 });
// what a blow feels like; vol of hit_body = damage / 50 (its layers begin at 0.45 and 0.8)
mix([-11, 3, 0.6, 7, 2], { hit_body: 0, hit_mask: 1, kill_confirm: 0, block: -0.5, shield_break: 2 });
mix([-8.5, 5, 0.8, 8, 1], { kill_multi: 0, sand_burst: -3, toll_small: -2.5, warden_enter: 0, refold: -3, ignite: -5 });
mix([-16, 3, 0.4, 5, 2], { fold_offer: -1, fold_pick: 2, fold_level: 3, road_step: -1, crane_dart: 2, paper_soldier_rise: 2, paper_soldier_step: -3, heartbeat: 1 });
mix([-11.5, 30, 0.5, 9, 0], { storm_come: 0, eclipse_come: -1.5 });
mix([-8.5, 14, 1, 10, 0, 'bell'], { toll_great: 0 });
mix([-11, 6, 0.8, 8, 0], { crane_call: 0, crane_wing: -4, crane_land: 0, crane_get: 1, over_end: -3 });
mix([-9, 8, 0.35, 8, 0], { count: -3, go: 0, round_win: -1, round_lose: -1, victory: 0, loss: -1, medal1: -2, medal2: -1, medal3: 0 });
mix([-16, 2, 0.4, 5, 1], { tap: -1, back: -2, equip: -1, buy: 1, unlock: 2, claim: 2, capsule: 0, error: -1, card: -3 });
mix([-12, 2, 0.6, 6, 0], { reveal0: -2, reveal1: 0, reveal2: 1, reveal3: 2, levelup: 1, story: -1 });
mix([-19, 9, 1, 1, 4], { amb_crow: 2, amb_kite: 0, amb_owl: -1, amb_drip: -4, amb_creak: -4, amb_snow: 0, amb_pebble: -2,
  amb_leaf: -4, amb_chime: -2, amb_fish: -2, amb_flap: 0, amb_sand: -2, amb_hum: -7 });
mix([-23, 2.5, 0.3, 2, 0], { loop_flag: -2, loop_wheel: 4, loop_channel: 1, loop_brook: 1, loop_embers: -3, loop_lantern: -7, loop_wind: 0, loop_sandfall: -1, loop_gap: 0, burn: 2 });
mix([-15, 6, 0.1, 9, 0], { storm_loop: 0 });

/** Sounds made of another one: [name, rate, volume]. A landing on soft or loose ground is a step with all the weight. */
var LIKE = { land_moss: ['step_moss', 0.84, 1.3], land_gravel: ['step_gravel', 0.84, 1.25], hit_moss: ['hit_snow', 0.84, 0.8], hit_gravel: ['hit_sandstone', 0.9, 1.1] };

/** Names of the earlier editions, so that nothing falls silent while other modules still use them. */
var OLD = {
  rifle: 'shot_pulsar', smg: 'shot_hornet', smg2: 'shot_zip', burst: 'shot_tricore', shotgun: 'shot_breaker', sniper: 'shot_farsight',
  pistol: 'shot_sidekick', heavy: 'shot_verdict', launch: 'shot_comet', slash: 'swing_shiv', slash2: 'swing_arcblade', smash: 'slam',
  meleehit: 'flesh', reload: 'load_pulsar', empty: 'dry', swap: 'robe', hit: 'tick', headshot: 'head', death: 'defeat', page: 'card',
  step1: 'step_stone', step2: 'step_stone', land: 'land_stone', slide: 'slide_stone', pad: 'crane_wing', djump: 'robe', whoosh: 'robe',
  heal: 'gourd', dash: 'echo_make', stun: 'soul_bell', explode: 'cracker', beep: 'count', roundwin: 'round_win', roundlose: 'round_lose',
  shardwarn: 'crane_call', shardland: 'crane_land', shardget: 'crane_get', overend: 'over_end'
};

/** Big moments push the music back: [factor, seconds held]. */
var BIG = {
  cracker: [0.45, 0.5], rocket_blast: [0.4, 0.5], slam: [0.6, 0.35], soul_bell: [0.55, 0.7], bell_hit: [0.45, 1.4], gong_hit: [0.5, 1.0],
  go: [0.6, 0.6], round_win: [0.4, 1.4], round_lose: [0.4, 1.4], victory: [0.35, 2.4], loss: [0.35, 2.4], medal3: [0.6, 0.8],
  kill_multi: [0.55, 0.5], shield_break: [0.65, 0.35], sand_burst: [0.6, 0.4], toll_small: [0.65, 0.5], toll_great: [0.3, 3], warden_enter: [0.45, 1.8], refold: [0.4, 1.8],
  storm_come: [0.5, 2.6], eclipse_come: [0.35, 3],
  crane_call: [0.6, 1.4], crane_get: [0.55, 1.1], levelup: [0.5, 1.2], reveal3: [0.45, 1.6], stunned: [0.35, 1.2]
};

/* ------------------------------------------------------------------ places */

/** What the entries of a blueprint's `sounds` stand for: [lasting sound, volume]. */
var NATURE = { brazier: ['loop_embers', 1], wheel: ['loop_wheel', 1], water: ['loop_channel', 0.8], stream: ['loop_brook', 1],
  sandfall: ['loop_sandfall', 1], 'sunken wind': ['loop_gap', 1] };       // the pass has wind enough without a slit
/**
 * loops:  [sound, volume, radius, positions ...], besides the ones of the blueprint
 * events: [sound, shortest and longest pause in s, volume, force, positions ...]; a position is [x, y, z, scatter]
 * Everything hangs where the scene shows it: banners, wind bells, lanterns, cascades.
 * ground: surfaces that lie on the floor without being a solid of the blueprint
 * wind:   see stepWind: volume, [Hz per m/s, share] of hiss, rush and howl
 * gusts:  shortest and longest pause in s, how many m/s they add
 */
var PLACE = {
  court: {
    ground: ['snow', 'cloth'],
    wind: [1, [230, 1], [60, 0.5], [34, 0.8]],             // pine needles, the wall, ropes and beams
    gusts: [7, 17, 6],
    loops: [
      ['loop_flag', 0.8, 12, [-12, 5.3, -13], [-12, 5.3, 13], [12, 5.3, -13], [12, 5.3, 13], [-8.5, 6.3, -1.6], [9.5, 6.4, 1.6]],
      ['loop_lantern', 1, 5, [-6.4, 1.7, 11.6], [4.6, 1.7, -12.4]]
    ],
    events: [
      ['amb_chime', 13, 32, 0.8, 0, [4.1, 8.9, -1.6, 0.2], [4.1, 8.9, -11.2, 0.2], [13.8, 8.9, -1.6, 0.2]],
      ['amb_crow', 24, 62, 1, 0, [-34, 16, -22, 10], [30, 20, 26, 10]],
      ['bell_hit', 80, 170, 1.6, 1, [-150, 40, -60, 10]],
      ['amb_creak', 16, 40, 0.9, 0, [6.3, 6.5, -8.9, 0.3], [-12.1, 4.8, 5.5, 0.3], [-12.1, 4.8, -5.5, 0.3]],
      ['amb_snow', 38, 90, 0.9, 0, [13.2, 7, -6.4, 1], [-7.3, 5, -5.5, 1], [-7.3, 5, 5.5, 1], [0, 7, 13.6, 2]],
      ['amb_drip', 4, 12, 0.7, 0, [6, 0.2, -2.6, 0.6], [-7.1, 0.2, 5.5, 1.2], [-8, 0.2, -3.3, 0.6]]
    ]
  },
  foundry: {
    ground: ['sand', 'water'],
    wind: [0.9, [340, 0.6], [82, 1], [27, 1]],             // flying sand, the edges of the cliff, the empty windows of the works
    gusts: [10, 24, 5],
    loops: [
      ['loop_channel', 1, 24, [-17.5, 2.5, -5.2]],         // the spring that feeds the wheel comes down the rock
      ['loop_flag', 0.7, 11, [7, 3.9, -6], [7, 3.9, 6], [-12, 3.9, 10], [-5, 6.8, -11.5]],
      ['loop_flag', 0.5, 8, [-1.1, 1.9, 1.4], [1.1, 1.9, -1.2]]              // lengths of cloth on the drying frames
    ],
    events: [
      ['amb_kite', 26, 68, 1, 0, [26, 34, 30, 14], [-20, 36, -24, 14]],
      ['amb_pebble', 20, 55, 1, 0, [-27, 6, 6, 8], [25, 7, -10, 8]],
      ['amb_creak', 7, 18, 1, 0, [-9.6, 4, -4.6, 0.3]],
      ['amb_flap', 7, 18, 0.9, 0, [0, 2.4, 0, 1.5], [7, 4, 6, 1], [7, 4, -6, 1]],
      ['amb_drip', 5, 14, 0.8, 0, [-6, 0.5, -3.4, 1], [-5.9, 1.2, 6, 0.8], [-1.1, 0.1, 1.4, 0.7]]
    ]
  },
  hollow: {
    ground: ['moss', 'gravel', 'water'],
    wind: [0.8, [310, 1], [70, 0.35], [31, 0.4]],          // bamboo leaves
    gusts: [18, 42, 4],
    loops: [
      ['loop_channel', 0.7, 20, [-16, 0.6, 0]],            // a small cascade beyond the west wall
      ['loop_lantern', 1, 6, [0, 2.4, 4.9], [-3, 2.6, -8.2], [3, 2.6, -8.2], [-3, 2.5, 4.5], [3.2, 2.4, 4.4], [-10, 2.5, 1.6], [10, 2.5, 1.6],
        [-8.7, 2.5, -3.5], [8.8, 2.4, -3.6], [-4, 2.5, -12.1], [4, 2.5, -12]]
    ],
    events: [
      ['amb_owl', 12, 30, 1, 0, [-22, 7, -14, 6], [20, 8, 18, 6]],
      ['amb_leaf', 6, 16, 0.9, 0, [-10.8, 4, 10, 1], [5, 4, 6, 1], [10.7, 4, -4.6, 1], [-5, 4, 6, 1]],
      ['amb_fish', 14, 38, 0.9, 0, [-4, -0.1, 0.4, 1.4], [5, -0.1, -0.5, 1.4]],
      ['amb_chime', 20, 48, 1.2, 0, [-18, 5, -19, 2], [19, 5, 15, 2]],
      ['amb_drip', 6, 15, 0.8, 0, [-7, -0.1, 1.8, 0.8], [7, -0.1, -1.8, 0.8]]
    ]
  },
  sunken: {                      // a hall without a roof, thirty paces high, in the sand sea; a fallen bell in the middle
    ground: ['sand', 'bell'],
    wind: [0.75, [210, 0.5], [48, 1], [19, 0.9]],          // it goes over the walls; what comes down is a rush, and in a gale the hall itself has a tone
    gusts: [12, 28, 5],
    loops: [],
    events: [
      ['amb_sand', 9, 26, 1, 0, [-14.2, 5, -9, 2], [14.2, 6, 4, 3], [5, 6, 15.6, 3], [-10, 5, 15.4, 2]],
      ['amb_hum', 45, 110, 1, 0, [0.2, 1.6, 0, 0.3]],      // the wind finds the mouth of the bell
      ['amb_creak', 14, 38, 0.8, 0, [-11.7, 7.4, -0.5, 0.2], [11.7, 7.4, 0.5, 0.2]],       // the ropes of the two bronze plates
      ['amb_pebble', 35, 90, 0.8, 0, [-15, 12, 8, 4], [15, 14, -6, 4]],
      ['amb_kite', 60, 150, 0.7, 0, [30, 50, -40, 20]]
    ]
  },
  lobby: {                       // the menu: the last slabs of a causeway on the crest of a dune, the great wall far away
    ground: [],
    wind: [0.6, [160, 0.8], [40, 1], [30, 0.35]],
    gusts: [3, 9, 3.5],                                    // wide and slow
    loops: [
      ['loop_sandfall', 0.22, 14, [2.7, -0.3, -1.6], [-2.8, -0.3, 1.2]]       // sand runs over the edge of the slabs
    ],
    events: [
      ['amb_sand', 8, 24, 0.7, 0, [6, -2.5, -5, 3], [-7, -3, -3, 3]],
      ['amb_hum', 50, 120, 2, 0, [-14, -6, -26, 8]],     // a slope lets go somewhere, and the dune hums
      ['bell_hit', 60, 150, 2, 1, [12, 20, -300, 10]]      // beyond the gap in the wall
    ]
  }
};
var HOME = 'lobby';
var BED = 28;                    // seconds of the ambience loop
var CALM = 2.7;                  // m/s, the wind of a normal day
var AIRY = { amb_sand: 1, amb_hum: 1, amb_flap: 1, amb_leaf: 1, amb_creak: 1, amb_chime: 1 };       // the harder it blows, the more often

/* ------------------------------------------------------------------- state */

var A = {
  mode: 'none',                  // 'web' | 'inner' | 'none'
  ready: false,
  ctx: null,
  sfxVol: 0.8, musicVol: 0.5, muted: false,
  intensity: 0, musicName: null, musicWanted: null,
  place: null,
  hrtf: false, convolver: false,
  eased: 0,                      // what a slow phone has given up: 1 head model, 2 reverb network as well (see checkPace)
  dropped: 0                     // sounds that found no voice
};

var fx = true;
var pack = null, tails = null;                             // directories of sfx.bin and of the court's tail.bin
var todo = [], busy = 0, busyAt = 0, first = null, firstAt = 0;      // clips to decode, most urgent first; the ones the boot waits for
var delay = {};                                            // sample rate -> seconds of silence this device's mp3 decoder puts in front
var ear = [0, 1.6, 0], yaw = 0, pitch = 0;
var recent = {}, own = {}, picked = {}, tickAt = 0;      // recent, own: what has just started, see admit
var occlusion = null, looks = 0, renewals = 0;
var still = false, calm = 1;     // the game stands still, see duck; and how loud the lasting sounds of the court are then
var loops = {};

function amp(db) { return Math.pow(10, db / 20); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function any(list) { return list[Math.random() * list.length | 0]; }
function clamp1(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function now() { return A.ctx && typeof A.ctx.currentTime === 'number' ? A.ctx.currentTime : 0; }
function has(c, fn) { return typeof c[fn] === 'function'; }

/* ------------------------------------------------------------------- clips */

/**
 * Open a sound container: 'SND1', length of the directory, directory (JSON), mp3 clips. Clips turn into objects
 * { id, raw, at, n, sec, loop, sr, parts: moments at which something new happens in a long clip, or null,
 *   buf: AudioBuffer, st: 0 packed / 1 decoding / 2 ready / 3 broken, bad: failed once, heard: when it was last played,
 *   late: a request that waits }.
 */
function open(path) {
  var raw = Loader.raw(path), b, n, s = '', i, d, k, tag;
  if (!raw) return null;
  tag = path.replace(/^sub\/|\.bin$/g, '').replace(/\W/g, '_');
  try {
    b = new Uint8Array(raw, 0, 8);
    if (b[0] !== 83 || b[1] !== 78 || b[2] !== 68 || b[3] !== 49) return null;
    n = b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24;
    b = new Uint8Array(raw, 8, n);
    for (i = 0; i < n; i += 4096) s += String.fromCharCode.apply(null, b.subarray(i, Math.min(n, i + 4096)));
    d = JSON.parse(s);
  } catch (e) { return null; }
  d.clips = d.clips.map(function (c, i) { return { id: tag + i, raw: raw, at: 8 + n + c[0], n: c[1], sec: c[2], loop: c[3], sr: c[4], parts: c[5] || null, buf: null, st: 0, bad: false, heard: -1e9, late: null }; });
  function real(id) { return d.clips[id]; }
  for (k in d.sounds) for (i = 0; i < d.sounds[k].length; i++) d.sounds[k][i][2] = d.sounds[k][i][2].map(real);
  for (k in d.tails) d.tails[k][2] = d.tails[k][2].map(real);
  return d;
}

function bytes(c) { return c.raw.slice(c.at, c.at + c.n); }

function clipsOf(name) {
  var l = pack.sounds[name], out = [], i;
  if (l) for (i = 0; i < l.length; i++) out = out.concat(l[i][2]);
  return out;
}

/** Ask for clips; urgent ones go to the head of the queue. */
function want(clips, urgent) {
  for (var i = clips.length - 1; i >= 0; i--) {
    var c = clips[i], k;
    if (c.st) continue;
    k = todo.indexOf(c);
    if (k >= 0) { if (!urgent) continue; todo.splice(k, 1); }
    if (urgent) todo.unshift(c); else todo.push(c);
  }
}

function drop(clips) { for (var i = 0; i < clips.length; i++) if (clips[i].st === 2) { clips[i].buf = null; clips[i].st = 0; } }

/** Two clips at a time, each started from the callback of the one before: decoding never piles up in one frame. */
function pump() { while (busy < 2 && todo.length) decode(todo.shift()); }

function decode(c) {
  if (c.st) return;
  c.st = 1; busy++; busyAt = P.now();
  function end(b) {
    var w = c.late;
    busy = Math.max(0, busy - 1);
    c.buf = b; c.late = null;
    c.st = b ? 2 : A.ready && !c.bad ? 0 : 3;              // what fails while a call comes in may work the next time
    c.bad = !b;
    if (b) measure(c, b);
    if (b && w && P.now() - w.t < (w.a.s ? 130 : 400)) start(w.a);
    if (typeof setTimeout === 'function') setTimeout(pump, 0); else pump();
  }
  P.decodeAudio(A.ctx, bytes(c), end, function () { end(null); });
}

/** Calibration clips hold one click 0.1 s after their start: whatever comes before that is the decoder's own delay. */
function measure(c, b) {
  if (pack.clips[pack.cal[c.sr]] !== c) return;
  var d = b.getChannelData(0), m = 0, k = 0, j, s;
  for (j = 0; j < d.length; j++) if (Math.abs(d[j]) > m) { m = Math.abs(d[j]); k = j; }
  s = k / b.sampleRate - 0.1;
  delay[c.sr] = s > -0.005 && s < 0.12 ? Math.max(0, s) : 0.025;
}
function lead(rate) { return delay[rate] === undefined ? 0.025 : delay[rate]; }

/** Surfaces a court has; the sounds of all others stay packed. */
function surfaces(id) {
  var s = { paper: 1, wood: 1, body: 1, mask: 1 }, m = MAPS[id], i;       // hit_body and hit_mask belong to the couriers
  for (i = 0; m && i < m.solids.length; i++) s[m.solids[i].surf] = 1;
  for (i = 0; m && m.water && i < m.water.length; i++) s.water = 1;
  for (i = 0; m && m.dyn && i < m.dyn.length; i++) s[m.dyn[i].kind] = 1;
  for (i = 0; i < PLACE[id].ground.length; i++) s[PLACE[id].ground[i]] = 1;
  if (s.ceramic || s.bronze || s.plaster) s.stone = 1;     // feet find stone there, see FLOOR in combat.js
  return s;
}

var lean = false;                                                         // short of memory: decode only what is asked for
var DESK = /^(buy|unlock|claim|capsule|reveal.|levelup|story)$/;          // belongs to the menu
var SOON = /^(count|go$|step_|jump|robe|shot_|tick|flesh|hurt|hit_|kill|block)/;       // heard in the first seconds of a round
/** What only some fights have; decoded when it is asked for or announced, see A.prepare. */
var RARE = {
  road: /^(fold_|road_step|refold|warden_enter|ignite|burn$|toll_small|crane_dart|sand_burst|paper_soldier_|shield_break|block)/,
  storm: /^storm_/, eclipse: /^(eclipse_come|heartbeat)/, toll: /^toll_/
};
var asked = {};                                                           // which of them have been announced
function rare(name) { var out = false, k; for (k in RARE) if (RARE[k].test(name)) { if (asked[k]) return false; out = true; } return out; }

/**
 * Decode what a place needs and give back the memory of what it does not. Anything else is decoded when it is asked for.
 * The menu, with time on its hands, also prepares what every fight begins with. Without WebAudio: write the files, see innerWrite.
 */
function stock(id) {
  var s = surfaces(id), menu = id === HOME, early = menu ? DESK : SOON, names = Object.keys(pack.sounds), used = {}, like = {}, i, k, m, keep;
  todo = [];
  names.sort(function (a, b) { return early.test(b) - early.test(a); });
  for (k in loops) used[loops[k].name] = 1;
  for (k = 0; k < PLACE[id].events.length; k++) used[PLACE[id].events[k][0]] = 1;
  used.loop_wind = 1;
  for (k in LIKE) if (s[k.slice(k.indexOf('_') + 1)]) like[LIKE[k][0]] = 1;
  for (i = 0; i < names.length; i++) {
    k = names[i];
    m = /^(hit|step|land|slide)_(.+)$/.exec(k) || /^((bell|gong))_hit$/.exec(k);
    keep = used[k] || /^(tap|back|card|equip|error)$/.test(k) ||
      (/^(amb|loop)_/.test(k) ? false : rare(k) ? false : menu ? DESK.test(k) || (SOON.test(k) && !m) : !DESK.test(k) && (!m || s[m[2]] || like[k]));
    if (!keep) drop(clipsOf(k)); else if (!lean || used[k]) want(clipsOf(k), false);
  }
  if (A.mode === 'web') pump();
}

/** Something is coming that not every fight has: 'road' (a journey), 'storm', 'eclipse', 'toll'. Its sounds are decoded in time; false: it is over. */
A.prepare = function (what, off) {
  if (!RARE[what] || asked[what] === (off !== false)) return;
  asked[what] = off !== false;
  if (!pack || !A.ready || !asked[what]) return;           // later: stock looks at it. What is over goes with the next change of place
  for (var k in pack.sounds) if (RARE[what].test(k)) want(clipsOf(k), false);
  if (A.mode === 'web') pump();
};

A.trim = function () {
  var t = P.now();
  if (A.mode !== 'web') return;                            // files take no memory
  lean = true;
  if (!A.ready) return;
  todo = [];
  pack.clips.concat(tails ? tails.clips : []).forEach(function (c) { if (t - c.heard > 20000 && !c.loop) drop([c]); });       // what plays without end is in use
  startMusic();                                            // the smaller cast
};

/* ------------------------------------------------------------------- clock */

var clock = { t: 0, at: -1e9 };  // last reading of the audio clock, and when it was last seen to move
var held = null;                 // the tap that wakes the phone's sound up, heard as soon as it runs
var hidden = false, mutedAt = 0, wokeAt = -2e9, pokedAt = -2e9, askedAt = 0;

/**
 * Browsers keep a new context asleep until the first touch, phones stop it for a call. Whatever starts while its clock
 * stands still comes out in one burst later, so nothing may. The clock has the last word: some clients report no state,
 * others report "running" and stand still.
 */
function asleep() {
  var t = now(), w = P.now(), s = A.ctx.state;
  if (t > clock.t) { clock.t = t; clock.at = w; }
  return w - clock.at > (s && s !== 'running' ? 40 : 500);
}

/** Ask the context to `suspend` or `resume`; it may refuse, now or later. */
function ask(what) {
  try { var p = A.ctx[what] && A.ctx[what](); if (p && p['catch']) p['catch'](function () {}); } catch (e) {}
}

/** Not again within `gap` ms. */
function wake(gap) {
  var w = P.now();
  if (A.mode !== 'web' || A.muted || w - wokeAt < gap || !asleep()) return;
  wokeAt = w; askedAt = askedAt || w;
  if (A.ctx.state === 'running' && w - pokedAt > 1500) { pokedAt = w; ask('suspend'); }       // it claims to run: iOS after some calls
  ask('resume');
}

/**
 * Sound may start in answer to a touch only: some systems mean its beginning, others its end. A touch also ends a pause
 * whose end the system forgot to report.
 */
function touched() {
  var e = P.events, i = e ? e.length : 0, yes = !!(P.keyPresses && P.keyPresses.length);
  while (!yes && i--) yes = e[i].t === 's' || e[i].t === 'e';
  if (!yes || hidden) return;
  if (A.muted && P.now() - mutedAt > 1000) A.resume();
  wake(50);
}

var dying = [];                  // { t: audio time, n: nodes }

/** Nodes that are done get unplugged by hand: many phones never let go of what is still connected. */
function unplug(n) { if (n) { try { n.disconnect(); } catch (e) {} } }
function bury(sec, nodes) { dying.push({ t: now() + sec + 0.1, n: nodes }); }
function stepDying() {
  for (var t = now(), i = dying.length - 1; i >= 0; i--) {
    if (t < dying[i].t) continue;
    dying[i].n.forEach(unplug);
    dying[i] = dying[dying.length - 1];
    dying.length--;
  }
}

/* --------------------------------------------------------- parameter helper */

/**
 * WeChat documents nothing but `value` for audio parameters. Where automation exists it is used, after a short test
 * that it really works (see checkProbe); elsewhere `glides` walks the values once per frame: [parameter, target, time constant].
 */
var glides = [], auto = true, probe = null;

function set(p, v) { if (p && typeof p === 'object') p.value = v; }

/**
 * Move a parameter to v with time constant tau, starting at `when` (audio clock, optional). Older systems keep every step
 * they were ever told and walk through all of them for each block of sound: `fresh`, now and then, makes them forget.
 */
function glide(p, v, tau, when, fresh) {
  if (!p) return;
  if (auto && p.setTargetAtTime) {
    var t = Math.max(now(), when || 0), x;
    try {
      if (fresh && p.cancelScheduledValues && p.setValueAtTime) { x = p.value; p.cancelScheduledValues(0); p.setValueAtTime(x, now()); }
      else if (p.cancelScheduledValues) p.cancelScheduledValues(t);
      p.setTargetAtTime(v, t, Math.max(tau, 0.001));
      return;
    } catch (e) {}
  }
  for (var i = 0; i < glides.length; i++) if (glides[i][0] === p) { glides[i][1] = v; glides[i][2] = Math.max(tau, 0.02); return; }
  glides.push([p, v, Math.max(tau, 0.02)]);
}

/** Go to v and back to 1 (or `rest`) after `hold` seconds. */
function dip(p, v, rest, hold, back) {
  glide(p, v, 0.03, 0, true);
  if (auto && p.setTargetAtTime) { try { p.setTargetAtTime(rest, now() + hold, back); return; } catch (e) {} }
  if (typeof setTimeout === 'function') setTimeout(function () { glide(p, rest, back); }, hold * 1000);
}

/** Take a value at once. */
function fix(p, x) {
  if (!p) return;
  try { if (auto && p.cancelScheduledValues) p.cancelScheduledValues(0); } catch (e) {}
  for (var i = 0; i < glides.length; i++) if (glides[i][0] === p) { glides.splice(i, 1); break; }
  p.value = x;
}

function stepGlides(dt) {
  for (var i = glides.length - 1; i >= 0; i--) {
    var g = glides[i], d = g[1] - g[0].value;
    if (Math.abs(d) < 0.002) { g[0].value = g[1]; glides.splice(i, 1); } else g[0].value += d * (1 - Math.exp(-dt / g[2]));
  }
}

/* ------------------------------------------------------------------- graph */

var bus = {};                    // out, sfx, world, amb, roomIn, roomOut, music, space (filter), sting, duckHand, duckAuto, muffle

function gainNode(v, to) { var g = A.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }

function filter(type, f, db, to) {
  if (!has(A.ctx, 'createBiquadFilter')) return null;
  var b = A.ctx.createBiquadFilter();
  b.type = type;
  set(b.frequency, f);
  if (type === 'lowpass') set(b.Q, -3); else set(b.gain, db);        // Q -3 dB: no resonance
  if (to) b.connect(to);
  return b;
}

// the sliders stand at 0.8 and 0.5 by default: there the mix has the levels of the table; without WebAudio nothing limits the sum, so all of it is 4 dB lower
function sfxGain() { return A.sfxVol / 0.8 * (A.mode === 'inner' ? 0.63 : 1); }
function musicGain() { return A.musicVol / 0.5 * (A.mode === 'inner' ? 0.63 : 1); }

function buildGraph() {
  var c = A.ctx, last = c.destination;
  if (fx && has(c, 'createDynamicsCompressor')) {
    try {
      // limiter: single sounds pass untouched, pile-ups stay below -2.5 dBFS. The node adds 1.95 dB of its own, 0.8 takes them out
      var post = gainNode(0.8, last), lim = c.createDynamicsCompressor();
      set(lim.threshold, -5); set(lim.knee, 5); set(lim.ratio, 20); set(lim.attack, 0.0015); set(lim.release, 0.14);
      lim.connect(post);
      last = lim;
    } catch (e) { last = c.destination; }
  }
  bus.out = gainNode(1, last);
  bus.sfx = gainNode(sfxGain(), bus.out);
  bus.muffle = fx ? filter('lowpass', 20000, 0, bus.sfx) : null;
  bus.world = bus.muffle || bus.sfx;
  bus.amb = gainNode(1, bus.world);
  bus.duckHand = gainNode(1, bus.out);
  bus.duckAuto = gainNode(1, bus.duckHand);
  bus.space = fx ? filter('peaking', 2100, 0, bus.duckAuto) : null;       // where steps are heard, see stepMood
  if (bus.space) set(bus.space.Q, 0.6);
  bus.music = gainNode(musicGain(), bus.space || bus.duckAuto);
  bus.sting = gainNode(musicGain(), bus.duckHand);
  if (fx) { bus.roomOut = gainNode(ROOM, bus.world); bus.roomIn = gainNode(1); }
  // does automation work here, and does the head-related panner deserve its name? Both are tried out unheard and looked at later
  var mute = gainNode(0, last), g = gainNode(1, mute), s = c.createBufferSource(), b = c.createBuffer(1, 4096, c.sampleRate || 44100), d = b.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  s.buffer = b; s.loop = true;
  s.connect(g); s.start(0);
  auto = !!g.gain.setTargetAtTime;
  if (auto) { try { g.gain.setTargetAtTime(0, now(), 0.01); } catch (e2) { auto = false; } }
  A.hrtf = fx && has(c, 'createPanner');
  probe = { g: g, s: s, mute: mute, t: now(), ears: A.hrtf ? bothEars(s, mute) : null };
}

/** Noise from the right through a head-related panner, with an analyser at the left and at the right ear. */
function bothEars(noise, to) {
  var c = A.ctx, p = c.createPanner(), q, e = [], i;
  p.panningModel = 'HRTF';
  A.hrtf = p.panningModel === 'HRTF';
  if (!A.hrtf || !has(c, 'createChannelSplitter') || !has(c, 'createAnalyser')) return null;
  try {
    q = c.createChannelSplitter(2);
    p.rolloffFactor = 0; direct(p, 1, 0, 0);
    noise.connect(p); p.connect(q);
    e.before = [p, q];
    for (i = 0; i < 2; i++) { e[i] = c.createAnalyser(); e[i].fftSize = 1024; q.connect(e[i], i); e[i].connect(to); }
    return e;
  } catch (x) { return null; }
}

function peak(analyser) {
  var d = new Uint8Array(1024), m = 0, i;
  analyser.getByteTimeDomainData(d);
  for (i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - 128));
  return m;
}

function checkProbe() {
  var t = now() - probe.t, e = probe.ears, right;
  if (t < 0.4) return;
  if (probe.g.gain.value > 0.5) auto = false;
  try {
    right = e ? peak(e[1]) : 0;
    if (e && right < 8 && t < 8) return;                   // the head model is still being loaded
    if (right >= 8 && peak(e[0]) < 2) A.hrtf = false;      // nothing at the far ear: this phone only turns the balance
  } catch (x) {}
  if (e) { try { probe.s.disconnect(); probe.s.connect(probe.g); } catch (x2) {} e.concat(e.before).forEach(unplug); }
  probe = null;                                            // its silent source plays on: the audio clock never has a reason to stop
}

/* ------------------------------------------------------------------ reverb */

var room = null;                 // the reverb in use: { id, gain, head, nodes }

/** `ir`: decoded impulse response, or null for the delay network; `id`: entry in the pack's table of rooms. */
function setRoom(id, ir) {
  if (!bus.roomIn || A.eased > 1 || (room && room.id === id)) return;
  var info = pack.rooms[id], r = { id: id, gain: null, head: null, nodes: [] }, old = room;
  if (!info) return;
  try {
    r.gain = gainNode(0, bus.roomOut);
    r.nodes.push(r.gain);
    r.head = ir ? convolver(info, ir, r) : info.net ? network(info.net, r) : r.gain;       // open country answers nothing
    if (r.head !== r.gain) bus.roomIn.connect(r.head);
  } catch (e) { return; }
  glide(r.gain.gain, 1, 0.05);
  room = r;
  if (old) leaveRoom(old);
}

function leaveRoom(old) {
  glide(old.gain.gain, 0, 0.08);
  function gone() {
    try { bus.roomIn.disconnect(); if (room && room.head !== room.gain) bus.roomIn.connect(room.head); } catch (e) {}       // not every phone can cut a single connection
    for (var i = 0; i < old.nodes.length; i++) { try { old.nodes[i].disconnect(); } catch (e3) {} }
  }
  if (typeof setTimeout === 'function') setTimeout(gone, 500); else gone();
}

function convolver(info, ir, r) {
  var c = A.ctx, rate = ir.sampleRate, from = Math.round(lead(44100) * rate), n = Math.min(ir.length - from, Math.floor(info.sec * rate));
  var b = c.createBuffer(ir.numberOfChannels, n, rate), ch, i, s, d, v = c.createConvolver();
  for (ch = 0; ch < ir.numberOfChannels; ch++) {
    s = ir.getChannelData(ch); d = b.getChannelData(ch);
    for (i = 0; i < n; i++) d[i] = s[from + i] * info.gain;
  }
  v.normalize = false;                                     // the response carries its physical level
  v.buffer = b;
  v.connect(r.gain);
  r.nodes.push(v);
  return v;
}

/**
 * The reverb of phones. tools/audio/net.py has the drawing and fits the numbers to the ray trace: a few stages of sums,
 * differences and delays smear a click into two bursts of echoes, taps after the third stage are the first reflections,
 * and eight echo loops, each losing its highs a little faster than the rest, give the decay.
 */
function network(net, r) {
  var c = A.ctx, rate = c.sampleRate || 44100, ears = [gain(1), gain(1)], side = [gain(net.out), gain(net.out)], feed, i, j, d, f, s;
  var head = gain(1), L = head, R = null;
  function keep(n) { r.nodes.push(n); return n; }
  function gain(v, to) { return keep(gainNode(v, to)); }
  function line(sec) { var n = keep(c.createDelay(1)); n.delayTime.value = Math.round(sec * rate) / rate; return n; }
  function shelf(f0, db, to) { var n = filter('highshelf', f0, db, to); return n ? keep(n) : gain(1, to); }
  for (i = 0; i < net.smear.length; i++) {
    s = gain(1); d = line(net.smear[i]);
    L.connect(s); L.connect(d);
    if (R) { R.connect(s); R.connect(gain(-1, d)); }
    L = s; R = d;
    if (i === net.split - 1) {
      for (j = 0; j < net.tap.length; j++) { d = line(net.tap[j][0]); (j % 2 ? R : L).connect(d); d.connect(gain(net.tap[j][1], ears[j % 2])); }
    }
  }
  feed = [shelf(net.eq[0], net.eq[1]), shelf(net.eq[0], net.eq[1])];
  L.connect(feed[0]); R.connect(feed[1]);
  for (i = 0; i < net.line.length; i++) {
    d = line(net.line[i][0] - 128 / rate);                 // a sound that runs in a circle comes back one block late
    f = shelf(net.fs, net.line[i][2], gain(net.line[i][1], d));
    feed[i % 2].connect(d); d.connect(f); d.connect(side[(i >> 1) % 2]);
  }
  side[0].connect(ears[0]); side[0].connect(ears[1]); side[1].connect(ears[0]); side[1].connect(gain(-1, ears[1]));
  if (has(c, 'createChannelMerger')) {
    s = keep(c.createChannelMerger(2));
    ears[0].connect(s, 0, 0); ears[1].connect(s, 0, 1);
    s.connect(r.gain);
  } else { ears[0].connect(r.gain); ears[1].connect(r.gain); }
  return head;
}

/* -------------------------------------------------------------------- pace */

var pace = { at: 0, clock: 0, late: 0 };

/**
 * When a phone cannot compute the sound in time it crackles, and the audio clock falls behind the wall clock. After
 * two such spells of 4 s in a row the costliest part goes: the head model first, then the reverb network.
 * Loud events keep their ready-made tails. The time while clips are being decoded does not count, and a clock that
 * hardly moves at all says nothing about speed.
 */
function checkPace() {
  var t = P.now(), k;
  if (A.eased > 1 || busy || todo.length || (A.ctx.state && A.ctx.state !== 'running')) { pace.at = pace.late = 0; return; }
  if (pace.at && t - pace.at < 4000) return;
  if (pace.at) {
    k = (now() - pace.clock) * 1000 / (t - pace.at);
    pace.late = k > 0.3 && k < 0.96 ? pace.late + 1 : 0;
    if (pace.late > 1) {
      pace.late = 0;
      A.eased = A.hrtf ? 1 : 2;
      A.hrtf = false;
      if (A.eased > 1 && room) { k = room; room = null; leaveRoom(k); }
    }
  }
  pace.at = t; pace.clock = now();
}

/* ------------------------------------------------------------------ voices */

var flat = [], near = [], wide = [], lasting = [], answers = [];

/**
 * kind 2: head-related panner, 1: equal power, 0: not placed, -1: a tail (stereo, no reverb of its own).
 * source -> own gain -> head: low-pass (air, obstacles) -> distance -> direction -> world, and from the head to the reverb.
 */
function Voice(kind) {
  this.kind = kind;
  this.src = null; this.own = null; this.name = ''; this.start = 0; this.end = 0; this.rank = 0; this.live = false; this.on = false;
  this.x = this.y = this.z = this.vx = this.vy = this.vz = this.up = 0; this.who = null;
  this.level = 0; this.norm = 1; this.reach = 1; this.wet = 0; this.rate = 1; this.dop = 1; this.radius = 0; this.loop = null;
  this.free = false; this.occ = 0; this.occWant = 0; this.occAt = 0;
  this.g = this.f = this.s = -1; this.px = this.py = this.pz = 9; this.told = 0;       // what the nodes were last told
  this.gain = gainNode(0);
  this.send = kind >= 0 && bus.roomIn ? gainNode(0, bus.roomIn) : null;
  this.lp = kind > 0 && fx ? filter('lowpass', 18000, 0, this.gain) : null;
  this.head = this.lp || (this.send ? gainNode(1, this.gain) : this.gain);       // the reverb is fed before the distance, not after it
  if (this.send) this.head.connect(this.send);
  this.pan = null;
  if (kind > 0 && fx && has(A.ctx, 'createPanner')) {
    this.pan = A.ctx.createPanner();
    this.pan.panningModel = kind === 2 ? 'HRTF' : 'equalpower';
    this.pan.rolloffFactor = 0;                            // distance is our business
    this.gain.connect(this.pan);
  }
  this.tail = this.pan || this.gain;
}

function direct(p, x, y, z) {
  if (p.positionX && typeof p.positionX === 'object') { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
}

/**
 * A head model remembers where its last sound came from and glides from there to the next place for 43 ms, longer than a
 * knock lasts; resting does not make it forget, another model does. So voices are renewed when they have fallen silent.
 */
function renew(v) {
  v.px = v.py = v.pz = 9;
  try { v.pan.panningModel = 'equalpower'; v.pan.panningModel = 'HRTF'; } catch (e) {}
}

/** What reaches the reverb: beside the source all of it, and far away the court still answers almost as loud. */
function roomLaw(q, reach) { var c = 1 / (1 + q * q); return c + (1 - c) * 0.32 * reach; }

/** Where is it, how loud, how dull? `snap`: a sound is about to start, take the values at once. */
function place(v, snap) {
  var dx = v.x - ear[0], dy = v.y - ear[1], dz = v.z - ear[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), q = d / v.reach, o = v.occ;
  var edge = v.radius ? clamp1((v.radius - d) / (v.radius * 0.35)) : 1;
  var g = (v.kind === 2 ? 0.8 : 1) * v.level * edge * (1 - 0.6 * o) / Math.sqrt(1 + q * q);      // the head's own resonance adds 2 dB
  // head coordinates: right, up, forward
  var cy = Math.cos(yaw), sy = Math.sin(yaw), r = dx * cy - dz * sy, f = -dx * sy - dz * cy, u = dy, l, k;
  if (pitch) { var cp = Math.cos(pitch), sp = Math.sin(pitch); k = f * cp + dy * sp; u = dy * cp - f * sp; f = k; }
  if (d < 0.4) { r *= d; u *= d; f = 1; }                   // inside the head there is no direction
  l = Math.sqrt(r * r + u * u + f * f) || 1;
  r /= l; u /= l; f /= l;
  var back = f < 0 ? f : 0;
  if (v.kind === 1) { r *= 0.9; f = Math.sqrt(Math.max(0, 1 - r * r - u * u)); }      // the far ear never falls silent
  k = Math.abs(r - v.px) + Math.abs(u - v.py) + Math.abs(f - v.pz);
  if (snap && v.kind === 2 && k > 0.3 && v.px < 9) renew(v);                          // there was no time for it yet
  if (v.pan && (snap || k > 0.02)) { v.px = r; v.py = u; v.pz = f; direct(v.pan, r, u, -f); }
  // air swallows the highs; an obstacle lets only the lows bend around it
  var fa = 19000 / (1 + Math.pow(d / 30, 1.5)), fo = 19000 * Math.pow(0.037, o), cut = fa * fo / Math.sqrt(fa * fa + fo * fo) * 1.3;
  if (v.kind === 1) cut = 1 / (1 / cut - back / 3600);      // without a head model the outer ear's shadow tells behind from before
  if (cut > 18000) cut = 18000;
  // birds and distant bells are outside: the court does not answer them more than it hears them
  var s = v.wet * (v.free ? g : v.level * edge * roomLaw(q, v.reach) * (1 - 0.35 * o));
  if (snap) {
    fix(v.gain.gain, g); if (v.lp) fix(v.lp.frequency, cut); if (v.send) fix(v.send.gain, s);
    v.told = 0;
  } else {
    var all = ++v.told > 120;
    if (all) v.told = 0;
    if (all || Math.abs(g - v.g) > 0.03 * v.g + 0.0004) glide(v.gain.gain, g, 0.03, 0, all); else g = v.g;
    if (v.lp && (all || Math.abs(cut - v.f) > 0.06 * v.f)) glide(v.lp.frequency, cut, 0.04, 0, all); else cut = v.f;
    if (v.send && (all || Math.abs(s - v.s) > 0.05 * v.s + 0.0004)) glide(v.send.gain, s, 0.05, 0, all); else s = v.s;
  }
  v.g = g; v.f = cut; v.s = s;
}

/** End a voice's sound within `sec`. */
function release(v, sec) {
  if (v.src) { glide(v.own.gain, 0, sec / 6); halt(v.src, sec); bury(sec, [v.src, v.own]); }
  v.src = v.own = v.loop = v.who = null; v.live = false; v.end = now() + sec;
}

/** Its sound has ended by itself. */
function retire(v) {
  unplug(v.src); unplug(v.own);
  v.src = v.own = v.loop = v.who = null; v.live = false;
}

function halt(src, sec) { try { src.stop(now() + sec); } catch (e) { try { src.stop(0); } catch (e2) {} } }

function blocked(x, y, z) {
  if (!occlusion) return 0;
  try { return clamp1(+occlusion(x, y, z) || 0); } catch (e) { return 0; }
}

/** How much a sound matters: its rank, one more for every 12 dB. */
function worth(rank, loud) { return rank + 0.72 * Math.log(loud + 1e-4); }

var least = 0;                                             // what the least important voice of the pool asked last is worth
/**
 * A free voice. With all `size` of them busy the least important one goes, if it matters no more than the new sound (and
 * none does if `polite`); two spare voices let it fade while the new one already plays.
 */
function pick(pool, size, kind, rank, loud, polite) {
  var t = now(), n = 0, i, v, w, idle = null, last = null, best = null, low = 1e9;
  for (i = 0; i < pool.length; i++) {
    v = pool[i];
    if (v.live && t > v.end) retire(v);
    if (!v.live) { if (t <= v.end) last = v; else if (!idle || (idle.px < 9 && v.px === 9)) idle = v; continue; }       // rather a renewed one
    n++;
    // what has been heard (a blow or a shot is, after 80 ms) may go first: it counts no more than a step, and less and less while it dies away
    w = t - v.start < 0.08 || v.radius ? worth(v.rank, v.g * v.norm) : worth(Math.min(v.rank, 4), v.g * v.norm) - 4 * (t - v.start) / (v.end - v.start);
    if (w < low) { low = w; best = v; }
  }
  least = n < size ? 1e9 : low;
  if (n >= size) {
    if (polite || low > worth(rank, loud)) return null;
    release(best, 0.03);
    last = last || best;
  }
  if (!idle && pool.length < size + 2) { try { idle = new Voice(kind); pool.push(idle); } catch (e) {} }
  return idle || last;
}

/**
 * A voice for a placed sound: with the head model if it is close, but nobody has to go while others rest, and if somebody
 * has to, it is the least important one of all.
 */
function seat(close, rank, loud) {
  if (!A.hrtf) return pick(wide, A.eased ? EASED : NEAR + WIDE, 1, rank, loud);
  var v = among(close, rank, loud, true), a = least;
  return v || among(!close, rank, loud, true) || among(a <= least ? close : !close, rank, loud);
}
function among(heads, rank, loud, polite) { return heads ? pick(near, NEAR, 2, rank, loud, polite) : pick(wide, WIDE, 1, rank, loud, polite); }

/** Let `v` play clip c in `wait` seconds, from `skip` seconds into the sound; pace: its parts follow each other that much faster. */
function sing(v, c, wait, skip, open, pace) {
  var t = now(), src = A.ctx.createBufferSource(), from = lead(c.sr) + skip;
  src.buffer = c.buf;
  var parts = c.parts && auto && src.playbackRate && src.playbackRate.setValueAtTime;
  if (!c.parts) pace = 1; else pace = pace || 1;
  if (src.playbackRate) src.playbackRate.value = v.rate * (parts ? 1 : pace);
  v.own = gainNode(open, v.head);
  src.connect(v.own);
  if (c.loop) { from += pack.margin; src.loop = true; src.loopStart = lead(c.sr) + pack.margin; src.loopEnd = src.loopStart + c.sec; }
  if (!v.on) { v.tail.connect(bus.world); v.on = true; }
  try { src.start(wait > 0 ? t + wait : 0, Math.max(0, from - 0.0005)); } catch (e) { src.start(0); }
  v.src = src; v.live = true; v.start = t + wait; c.heard = P.now();
  if (parts) loosen(v, c, t + wait, skip, pace);
  v.end = c.loop ? 1e12 : t + wait + (c.sec - skip) / Math.max(0.2, v.rate * pace * (c.parts ? 0.94 : 1)) + 0.06;
}

/**
 * No two reloads or slides sound the same: every part comes a little higher or lower, sooner or later, louder or softer.
 * Quicker hands (pace) shorten what lies between two noises; the noises themselves, the first third of a part, keep their pitch.
 */
function loosen(v, c, at, skip, pace) {
  var parts = c.parts, i, k = v.rate, was = skip, len, near = pace > 1.05 && pace < 2.3 ? (1 / pace - 1 / 2.4) / (1 - 1 / 2.4) : 0, base = near || pace < 1.05 ? 1 : pace;
  try {
    v.src.playbackRate.setValueAtTime(k *= base, at);
    for (i = 0; i <= parts.length; i++) {
      len = (i < parts.length ? parts[i] : c.sec) - was;                  // the part that ends at the noise i
      if (len <= 0) continue;
      if (near) v.src.playbackRate.setValueAtTime(v.rate * 2.4, at + len * near / k);
      at += near ? len * (near / k + (1 - near) / v.rate / 2.4) : len / k;
      if (i === parts.length) return;
      was = parts[i]; k = v.rate * base * rnd(0.94, 1.06);
      v.src.playbackRate.setValueAtTime(k, at); v.own.gain.setTargetAtTime(rnd(0.7, 1.15), at - 0.02, 0.006);
    }
  } catch (e) {}
}

/** The court's answer to a loud event, as a ready-made stereo tail. False when it has none (yet). */
function answer(kind, level, rank, rate, wait) {
  var e = tails && tails.tails[kind], t = now(), c, v, g;
  if (!e) return false;
  c = take(kind, e[2]);
  if (!c) { pump(); return false; }
  if (t - e.at < 0.09) return true;                        // the shots of a burst share one
  g = level * amp(e[0] - e[1]) * ROOM;
  v = pick(answers, TAIL, -1, rank, g * amp(e[1]));
  if (!v) return true;
  e.at = t;
  v.rank = rank; v.rate = rate; v.g = g; v.norm = amp(e[1]); v.radius = 0;
  fix(v.gain.gain, g);
  sing(v, c, wait, 0, 1);
  return true;
}

/* ----------------------------------------------------------------- playing */

/** A random take that is ready, never the same one twice in a row unless there is no other. */
function take(name, clips) {
  var last = picked[name], c = null, n = 0, i, k;
  for (i = 0; i < clips.length; i++) {
    k = clips[i];
    if (k.st === 0) want([k], true);
    if (k.st === 2 && k !== last && Math.random() * ++n < 1) c = k;
  }
  return (picked[name] = c || (last && last.st === 2 && clips.indexOf(last) >= 0 ? last : null));
}

/**
 * One sound. a: { n name, v volume, r rate, s placed?, x, y, z, vx, vy, vz, f force, h part of the ambience, w wait, who, up, o options }
 */
function emit(a) {
  var m = MIX[a.n], layers = pack.sounds[a.n], L = layers[0], i, t = now(), c, v = null, wait = a.w || 0, skip = (a.o && a.o.skip) || 0, d = 0;
  for (i = 1; i < layers.length; i++) if ((a.f || a.v) >= layers[i][0]) L = layers[i];
  c = take(a.n, L[2]);
  if (!c) {                                                // still packed: the first take to be ready makes up for it
    for (i = 0; i < L[2].length; i++) if (L[2][i].st < 2) { L[2][i].late = { t: P.now(), a: a }; break; }
    pump();
    return;
  }
  var full = a.v * amp(m[0]), level = full * amp(-L[1]), loud = full, rate = (a.r || 1) * (1 + rnd(-m[4], m[4]) / 100);
  if (a.s) {
    var dx = a.x - ear[0], dy = a.y - ear[1], dz = a.z - ear[2];
    d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    loud = full * m[1] / Math.sqrt(m[1] * m[1] + d * d);
    if (loud < 0.0006) return;                             // -65 dB: nobody hears it
    v = seat(d < 22 || a.h, m[3], loud);
  } else v = pick(flat, FLAT, 0, m[3], loud * 0.707);
  if (!v) { A.dropped++; return; }
  v.name = a.n; v.rank = m[3]; v.level = level; v.norm = full / level; v.reach = m[1]; v.wet = m[2]; v.rate = rate; v.radius = 0; v.dop = 1; v.occ = v.occWant = 0;
  v.vx = a.vx || 0; v.vy = a.vy || 0; v.vz = a.vz || 0; v.free = !!a.h; v.who = a.who || null; v.up = a.up || 0;
  if (a.o && a.o.beat) wait += keepTime(a.o, t);
  if (d > 5) wait += d / SOUND;
  if (a.s) {
    v.x = a.x; v.y = a.y; v.z = a.z;
    if (!a.h) { v.occ = v.occWant = blocked(a.x, a.y, a.z); v.occAt = t; }
  }
  // the tail belongs to the whole event, not to the tick of a dart on the great bell
  if (m[5] && (layers.length === 1 || L !== layers[0]) &&
      answer(m[5], full * m[2] * (a.h ? loud / full : a.s ? roomLaw(d / m[1], m[1]) * (1 - 0.35 * v.occ) : 1), m[3], rate, wait)) v.wet = 0;
  if (a.s) {
    if (a.n === 'whiz') {                                  // the clip passes its closest point after 60 ms; join it 25 ms before
      if (!(v.vx || v.vy || v.vz)) pass(v, dx, dy, dz, d);
      skip = 0.035; wait = 0;
      v.x -= v.vx * 0.025; v.y -= v.vy * 0.025; v.z -= v.vz * 0.025;
    }
    place(v, true);
  } else {
    v.g = level * 0.707;                                   // it comes out of both sides
    fix(v.gain.gain, v.g);
    if (v.send) fix(v.send.gain, level * v.wet);
  }
  sing(v, c, wait, skip, skip ? 0 : 1, a.o && a.o.pace);
  if (skip) glide(v.own.gain, 1, a.o ? 0.05 : 0.005);
  if (c.loop) release(v, c.sec);                           // a lasting sound asked for as a single one: it fades out
  var big = BIG[a.n];
  if (big && !a.h && (layers.length === 1 || a.v >= 0.8)) push(1 - (1 - big[0]) * Math.min(1, loud / full * 1.4), big[1]);
}

/**
 * The game looses a shot with the first picture after its moment: up to 33 ms late, and never equally late. The first shot
 * of a burst sounds at once, each other one as long after the last as the gun takes, if that is less than a picture away.
 */
function keepTime(o, t) {
  var w = (o.at || 0) + 0.99 * o.beat - t;                 // one per cent sooner: what a hiccup has added wears off again
  if (!(w > 0 && w < 0.045)) w = 0;
  o.at = t + w;
  return w;
}

/** Nobody told where the dart came from: from ahead then, square to the line between it and the ear. */
function pass(v, dx, dy, dz, d) {
  var ax = -Math.sin(yaw), az = -Math.cos(yaw), k = d > 0.05 ? (ax * dx + az * dz) / (d * d) : 0;
  var x = k * dx - ax, y = k * dy, z = k * dz - az, l = Math.sqrt(x * x + y * y + z * z);
  if (l < 0.2) { x = -az; y = 0; z = ax; l = 1; }          // straight ahead: it crosses the view
  v.vx = 110 * x / l; v.vy = 110 * y / l; v.vz = 110 * z / l;
}

var ducked = { k: 1, end: 0 };

/** Music steps back for a big moment and returns by itself. A smaller one meanwhile does not cut the big one short. */
function push(k, hold) {
  var t = now();
  if (k >= 0.97) return;
  if (t < ducked.end) { k = Math.min(k, ducked.k); hold = Math.max(hold, ducked.end - t); }
  ducked.k = k; ducked.end = t + hold;
  dip(bus.duckAuto.gain, k, 1, hold, 0.45);
}

function volume(v) { return v === undefined || v === null ? 1 : +v || 0; }

/**
 * May this sound start now? Equal sounds at the same instant and place would only add up to one loud one; the pellets of a
 * blunderbuss (`spray`) come in as three separate hits instead. At another place it is another sound: the steps of all five
 * others are heard. log: `recent` for placed sounds, `own` for the rest. Returns the wait in s, or -1 for no.
 */
function admit(log, name, vol, gap, x, y, z) {
  if (A.muted || A.sfxVol <= 0.001 || !pack || !MIX[name] || !pack.sounds[name] || !(vol > 0.004)) return -1;
  var t = P.now(), r = log[name] || (log[name] = { t: -1e9, n: 0, at: [], spray: /^hit_/.test(name) }), p = r.at, same = false, i;
  if (t - r.t >= gap) { r.t = t; r.n = 0; }
  if (r.n >= (r.spray ? 3 : 5)) return -1;
  for (i = 0; i < r.n * 3; i += 3) same = same || Math.abs(x - p[i]) + Math.abs(y - p[i + 1]) + Math.abs(z - p[i + 2]) < 2;
  if (same && !r.spray) return -1;
  p[i] = x; p[i + 1] = y; p[i + 2] = z;
  r.n++;
  return same ? rnd(0.008, 0.03) * (r.n - 1) : 0;
}

/** A sound begins now, or never: while the phone keeps the audio clock stopped only the latest one of the player's own is kept. */
function start(a) {
  if (A.mode !== 'web') return;
  if (asleep()) {
    if (!a.s) { held = { t: P.now(), a: a }; wake(700); }
    return;
  }
  try { if (a.g) gesture.apply(null, a.g); else emit(a); } catch (e) {}
}

var HANDS = /^(load_.*|gourd|defeat)$/;                    // whoever does this has let go of a half-finished reload

A.play = function (name, vol, rate, opt) {
  var l = LIKE[name];
  if (l) return A.play(l[0], volume(vol) * l[2], (rate || 1) * l[1], opt);
  name = OLD[name] || name;
  vol = volume(vol);
  touched();
  if (admit(own, name, vol, 28, 0, 0, 0) < 0) return;
  if (HANDS.test(name)) A.hush(null, 'load_');
  if (A.mode === 'web') {
    start({ n: name, v: vol, r: rate, s: false, o: opt });
    if (name === 'stunned' && bus.muffle) dip(bus.muffle.frequency, 900, 20000, 1.3, 0.7);       // as if through cotton; no ringing tone
  } else if (A.mode === 'inner') innerPlay(name, vol, 1, 0, null, opt);
};

A.play3d = function (name, x, y, z, vol, rate, opt) { spot(name, x, y, z, 0, 0, 0, vol, rate, null, 0, opt); };
A.fly = function (name, x, y, z, vx, vy, vz, vol, rate) { spot(name, x, y, z, vx, vy, vz, vol, rate); };
A.from = function (who, up, name, vol, rate, opt) {
  if (HANDS.test(name)) A.hush(who, 'load_');
  spot(name, who.x, who.y + up, who.z, 0, 0, 0, vol, rate, who, up, opt);
};

A.hush = function (who, word) {
  function end(v) { if (v.live && v.who === who && v.name.indexOf(word) === 0) release(v, 0.12); }
  if (A.mode === 'web') { if (who) { near.forEach(end); wide.forEach(end); } else flat.forEach(end); }
  else if (A.mode === 'inner') innerHush(who, word);
};

function spot(name, x, y, z, vx, vy, vz, vol, rate, who, up, opt) {
  var l = LIKE[name];
  if (l) return spot(l[0], x, y, z, vx, vy, vz, volume(vol) * l[2], (rate || 1) * l[1], who, up, opt);
  name = OLD[name] || name;
  vol = volume(vol);
  if (!(x === x && y === y && z === z)) return;
  var wait = admit(recent, name, vol, 18, x, y, z), m = MIX[name];
  if (wait < 0) return;
  if (A.mode === 'web') start({ n: name, v: vol, r: rate, s: true, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, w: wait, who: who, up: up, o: opt });
  else if (A.mode === 'inner') {
    var dx = x - ear[0], dy = y - ear[1], dz = z - ear[2];
    innerPlay(name, vol, Math.sqrt(1 + (dx * dx + dy * dy + dz * dz) / (m[1] * m[1])), blocked(x, y, z), who, opt);
  }
}

/* ---------------------------------------------------------- lasting sounds */

/** Start a lasting sound or move it; call it every frame for things that fly: once they fly, a pause in the calls is a pause of the game. */
A.loop = function (id, name, x, y, z, vol, radius) {
  var l = loops[id];
  if (!l) l = loops[id] = { name: name, x: x, y: y, z: z, vol: 1, radius: 0, voice: null, mine: false, flies: false, at: 0, px: x, py: y, pz: z };
  else if (l.x !== x || l.y !== y || l.z !== z) l.flies = true;
  l.at = P.now();
  if (l.name !== name) { if (l.voice) { release(l.voice, 0.15); l.voice = null; } l.name = name; }
  l.x = x; l.y = y; l.z = z; l.vol = volume(vol); l.radius = radius || 25;
};

A.loopStop = function (id) {
  var l = loops[id];
  if (!l) return;
  if (l.voice) release(l.voice, 0.18);
  delete loops[id];
};

function halted(l) { return l.flies && P.now() - l.at > 400; }

/** Banners flap louder and faster the harder it blows. */
function flutter(name) { return name === 'loop_flag' ? Math.pow(Math.max(wind.v, 0.5) / CALM, 0.8) : 1; }
function haste(name) { return name === 'loop_flag' ? 1 + (Math.min(wind.v, 16) - CALM) * 0.05 : 1; }

function stepLoops(dt) {
  for (var id in loops) {
    var l = loops[id], v = l.voice, m = MIX[l.name], s = pack.sounds[l.name], c, o, loud;
    if (!m || !s) continue;
    var dx = l.x - ear[0], dy = l.y - ear[1], dz = l.z - ear[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), full = l.vol * amp(m[0]) * flutter(l.name) * (l.mine || l.about ? calm : 1);
    if (v && (v.loop !== l || !v.live)) v = l.voice = null;             // another sound took it, or a single sound has ended: once more
    if (halted(l)) { if (v) { release(v, 0.2); l.voice = null; } continue; }
    if (!v) {
      c = s[0][2][0];
      if (d > l.radius * 0.98) continue;
      if (c.st !== 2) { if (!c.st) { want([c], !l.mine); pump(); } continue; }
      // with more loops than voices the nearest ones sound; a newcomer has to be 3 dB louder, or two of them would take turns
      loud = 0.7 * full * clamp1((l.radius - d) / (l.radius * 0.35)) * m[1] / Math.sqrt(m[1] * m[1] + d * d);
      if (loud < 0.0004) continue;
      v = pick(lasting, LAST, A.hrtf && lasting.length < 2 ? 2 : 1, m[3], loud);
      if (!v) continue;
      o = l.mine || l.about ? 0 : blocked(l.x, l.y, l.z);
      v.name = l.name; v.rank = m[3]; v.reach = m[1]; v.wet = m[2]; v.rate = l.mine || l.about ? rnd(0.93, 1.07) * haste(l.name) : 1; v.dop = 1; v.radius = l.radius;
      v.norm = amp(s[0][1]); v.level = full / v.norm;
      v.x = l.x; v.y = l.y; v.z = l.z; v.vx = v.vy = v.vz = 0;
      v.free = !!l.about; v.occ = v.occWant = o; v.occAt = now();
      place(v, true);
      sing(v, c, 0, Math.random() * c.sec * 0.9, 0);
      glide(v.own.gain, 1, l.mine || l.about ? 0.4 : 0.03);
      v.loop = l; l.voice = v; l.px = l.x; l.py = l.y; l.pz = l.z; l.pace = haste(l.name);
      continue;
    }
    if (d > l.radius * 1.12) { release(v, 0.3); l.voice = null; continue; }
    if (dt > 0) {                                          // speed towards the ear bends the pitch
      bend(v, d > 0.3 ? ((l.x - l.px) * dx + (l.y - l.py) * dy + (l.z - l.pz) * dz) / d / dt : 0, haste(l.name) / l.pace);
      l.px = l.x; l.py = l.y; l.pz = l.z;
    }
    v.x = l.x; v.y = l.y; v.z = l.z; v.level = full / v.norm;
  }
}

/** Doppler shift for a source that moves away at that many m/s; k: another reason to run faster. */
function bend(v, away, k) {
  k *= SOUND / (SOUND + (away > 120 ? 120 : away < -120 ? -120 : away));
  if (Math.abs(k - v.dop) < (v.loop && v.loop.mine ? 0.02 : 0.004) || !v.src || !v.src.playbackRate) return;
  v.dop = k;
  glide(v.src.playbackRate, v.rate * k, 0.03);
}

function stepVoices(pool, dt) {
  for (var t = now(), i = 0; i < pool.length; i++) {
    var v = pool[i];
    if (!v.live) {
      if (v.on && t > v.end + 0.5) { v.on = false; try { v.tail.disconnect(); } catch (e) {} }       // silent voices cost nothing
      if (v.kind === 2 && v.px < 9 && t > v.end && renewals > 0) { renewals--; renew(v); }
      continue;
    }
    if (t > v.end) { retire(v); continue; }
    if (v.kind <= 0) continue;
    if (v.who) { v.x = v.who.x; v.y = v.who.y + v.up; v.z = v.who.z; }
    if (v.vx || v.vy || v.vz) {
      v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt;
      if (v.name !== 'whiz') {                             // that recording already holds its own sweep
        var dx = v.x - ear[0], dy = v.y - ear[1], dz = v.z - ear[2];
        bend(v, (v.vx * dx + v.vy * dy + v.vz * dz) / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1), 1);
      }
    }
    if (occlusion && !v.free && looks > 0 && t - v.occAt > 0.18) { looks--; v.occAt = t; v.occWant = blocked(v.x, v.y, v.z); }
    v.occ += (v.occWant - v.occ) * Math.min(1, dt * 9);
    place(v, false);
  }
}

/* -------------------------------------------------------------------- wind */

/**
 * The wind is no recording: two streams of noise, one from either end of the court, follow its speed v. Air that breaks
 * away behind something d metres thick hums at 0.2 v/d Hz, so needles and leaves hiss, walls and cliffs rush below that,
 * and ropes and gaps begin to howl when it blows hard. Loudness grows with v^1.5. The game gives the speed (setWind),
 * the gusts of a normal day are made here: they rise at one end and reach the other a second later.
 */
var wind = { want: CALM, v: CALM, turn: 0, turns: 0, gust: 2, sides: null };
var BAND = [0.7, 0.8, 9, 0.7];   // how sharp hiss, rush and howl are (Q); the hiss is filtered twice
var WIND = -24;                  // dB, the noise before its filters in a wind of 10 m/s

var gale = { want: 0, v: 0 };
/** A storm of sand around the player, 0..1; stays until it is told otherwise. The wind is a different matter, see setWind. */
A.storm = function (k) { gale.want = clamp1(+k || 0); if (gale.want) A.prepare('storm'); };

function stepStorm(dt) {
  var g = gale, i;
  if (!g.want && !g.v) return;
  g.v += (g.want - g.v) * Math.min(1, dt * (g.want > g.v ? 1.6 : 0.7));
  if (!g.want && g.v < 0.02) { g.v = 0; A.loopStop('storm1'); A.loopStop('storm-1'); return; }
  for (i = -1; i < 2; i += 2) {                            // two storms, east and west: turning one's head moves them
    A.loop('storm' + i, 'storm_loop', ear[0] + i * 2.4, ear[1] + 0.3, ear[2] - i * 0.7, g.v, 60);
    loops['storm' + i].about = true;
  }
}

A.setWind = function (v) { wind.want = v > 0 ? Math.min(+v, 30) : 0; };

function Side(c, x) {
  var to = gainNode(1), i;
  this.x = x; this.r = 9; this.phase = rnd(0, 60);
  this.goal = this.wait = this.hold = this.rise = this.puff = 0;
  this.tone = []; this.vol = [];
  this.pan = has(A.ctx, 'createPanner') ? A.ctx.createPanner() : null;
  if (this.pan) { this.pan.panningModel = 'equalpower'; this.pan.rolloffFactor = 0; to.connect(this.pan); }
  (this.pan || to).connect(bus.amb);
  this.src = cycle(c.buf, c.sec, 0, Math.random() * c.sec * 0.9, c.sr);
  for (i = 0; i < 4; i++) {
    if (i < 3) this.vol[i] = gainNode(0, to);
    this.tone[i] = filter('bandpass', 400, 0, i < 3 ? this.vol[i] : this.tone[0]);
    set(this.tone[i].Q, BAND[i]);
    if (i) this.src.connect(this.tone[i]);
  }
}

function stepWind(dt) {
  var w = wind, here = PLACE[A.place], k = here.wind, L = pack.sounds.loop_wind, i, s, v, a, r, t, c, turn, fresh;
  w.v += (w.want - w.v) * Math.min(1, dt * 4);
  if (!w.sides) {
    if (!fx || !L || !has(A.ctx, 'createBiquadFilter')) return;
    c = L[0][2][0];
    if (c.st !== 2) { if (!c.st) { want([c], false); pump(); } return; }
    w.sides = [new Side(c, 1), new Side(c, -1)];
  }
  if ((w.gust -= dt) < 0) {
    w.gust = rnd(here.gusts[0], here.gusts[1]);
    a = here.gusts[2] * rnd(0.6, 1) * clamp1(1.4 - w.v / 15); i = Math.random() * 2 | 0;
    s = w.sides[i]; s.goal = a; s.wait = 0; s.hold = rnd(0.9, 2.2);
    s = w.sides[1 - i]; s.goal = a * 0.8; s.wait = rnd(0.7, 1.4); s.hold = rnd(0.9, 2.2);
  }
  if ((turn = (w.turn -= dt) < 0)) { w.turn = 0.07; fresh = ++w.turns % 64 === 0; }
  for (i = 0; i < 2; i++) {
    s = w.sides[i];
    if (s.wait > 0) s.wait -= dt; else s.hold -= dt;
    s.rise += ((s.wait <= 0 && s.hold > 0 ? s.goal : 0) - s.rise) * Math.min(1, dt * 2.2);
    s.puff += (s.rise - s.puff) * Math.min(1, dt * 2.2);
    r = 0.8 * (s.x * 0.95 * Math.cos(yaw) - s.x * 0.3 * Math.sin(yaw));                 // both ears always hear some of it
    if (s.pan && Math.abs(r - s.r) > 0.02) { s.r = r; direct(s.pan, r, 0.2, -Math.sqrt(1 - r * r)); }
    t = now() + s.phase;
    v = Math.max(0.3, w.v * (1 + 0.10 * Math.sin(t * 0.83) + 0.08 * Math.sin(t * 2.1) + 0.05 * Math.sin(t * 5.3)) + s.puff);
    if (v > 5) s.tone[2].frequency.value = 60 + k[3][0] * v * (s.x < 0 ? 1.27 : 1);       // set by hand: a filter that glides costs ten times as much
    if (!turn) continue;
    a = amp(WIND - L[0][1]) * k[0] * Math.pow(v / 10, 1.5);
    s.tone[0].frequency.value = s.tone[3].frequency.value = Math.min(7500, 60 + k[1][0] * v);
    s.tone[1].frequency.value = 60 + k[2][0] * v;
    glide(s.vol[0].gain, a * k[1][1], 0.07, 0, fresh);
    glide(s.vol[1].gain, a * k[2][1], 0.07, 0, fresh);
    glide(s.vol[2].gain, a * k[3][1] * 2 * clamp1((v - 5) / 9) * clamp1(0.4 + 0.6 * Math.sin(t * 0.47)), 0.1, 0, fresh);       // howling comes and goes
  }
}

/* ------------------------------------------------------------------- space */

var bed = null, events = [], waits = {};             // waits: files of the court that are still to be used
var byHand = false, guess = false;

/** Ambience and echo of a court. Without a call since the last menu the music decides: a fight takes place in the court that is loaded. */
A.space = function (id) { byHand = true; go(id); };

function go(id) {
  if (!PLACE[id]) id = HOME;
  if (A.place === id) return;
  A.place = id;
  if (pack && A.ready) enter(id);
}

function enter(id) {
  var here = (MAPS[id] && MAPS[id].sounds) || [], p = PLACE[id], n = 0, i, j, k, s;
  events.length = 0; waits = {}; tails = null;
  for (k in loops) A.loopStop(k);
  if (bed) { leave(bed, 0.25, 1.5); bed = null; }
  gale.want = gale.v = 0;
  wind.want = Math.min(wind.want, 1.3 * CALM);             // no gale follows; a breeze may have been reported just before
  function mine(l, at, vol, radius) { A.loop('~' + n, l, at[0], at[1], at[2], vol, radius); loops['~' + n++].mine = true; }
  for (i = 0; i < here.length; i++) if ((s = NATURE[id + ' ' + here[i].id] || NATURE[here[i].id])) mine(s[0], here[i].p, s[1], here[i].r);
  for (i = 0; i < p.loops.length; i++) for (j = 3; j < p.loops[i].length; j++) mine(p.loops[i][0], p.loops[i][j], p.loops[i][1], p.loops[i][2]);
  for (i = 0; i < p.events.length; i++) events.push({ e: p.events[i], at: rnd(1.5, 2 + p.events[i][2] * 0.6) });
  waits.bed = 'sub/' + (id === HOME ? 'core' : id) + '/amb.mp3';
  if (A.mode !== 'web') { stock(id); innerSpace(); return; }
  waits.ir = 'sub/' + id + '/ir.mp3';
  if (id !== HOME) waits.tail = 'sub/' + id + '/tail.bin';
  stock(id);
  stepSpace();
}

/** The files of a court are used as soon as they are there. */
function stepSpace() {
  var id = A.place, raw, k;
  if (waits.tail && Loader.has(waits.tail)) {
    tails = open(waits.tail);
    waits.tail = null;
    if (tails) { for (k in tails.tails) tails.tails[k].at = -1; want(tails.clips, true); pump(); }
  }
  if (waits.ir && (!A.convolver || id === HOME)) { waits.ir = null; setRoom(id, null); }
  else if (waits.ir && (raw = Loader.raw(waits.ir))) {
    waits.ir = null;
    P.decodeAudio(A.ctx, raw.slice(0), function (b) { if (A.place === id) setRoom(id, b); }, function () { if (A.place === id) setRoom(id, null); });
  }
  if (waits.bed && (raw = Loader.raw(waits.bed))) {
    waits.bed = null;
    P.decodeAudio(A.ctx, raw.slice(0), function (b) {
      if (A.place !== id || bed) return;
      bed = { src: cycle(b, BED, 0, Math.random() * BED * 0.9), g: gainNode(0, bus.amb) };
      bed.src.connect(bed.g);
      glide(bed.g.gain, 0.215, 0.7);                       // the file is mastered to -20 LUFS, the bed lies at -33: steps stay clear of it
    }, function () {});
  }
}

/** Seamless loop of `len` seconds out of a file with the pack's margin before and after it. sr: sample rate of the file. */
function cycle(b, len, when, offset, sr) {
  var src = A.ctx.createBufferSource(), rate = b.sampleRate, from = Math.round((lead(sr || 44100) + pack.margin) * rate) / rate;
  src.buffer = b;
  src.loop = true; src.loopStart = from; src.loopEnd = from + len;
  try { src.start(when || 0, from + (offset || 0)); } catch (e) { src.start(0); }
  return src;
}

/** Fade a long sound { src, g, lp } with time constant tau (from `when` on) and take it apart after `sec`. */
function leave(o, tau, sec, when) {
  glide(o.g.gain, 0, tau, when);
  halt(o.src, sec);
  bury(sec, [o.src, o.g, o.lp]);
}

/** Birds, wind bells, creaking timber: single sounds that come and go around the court. */
function stepEvents(dt) {
  if (still) return;                                       // whoever has stopped the game hears nothing new
  for (var i = 0; i < events.length; i++) {
    var w = events[i], e = w.e, p, s, k = AIRY[e[0]] ? wind.v / CALM : 1;
    w.at -= dt * (k > 4 ? 4 : k);
    if (w.at > 0) continue;
    w.at = rnd(e[1], e[2]);
    p = e[5 + (Math.random() * (e.length - 5) | 0)]; s = p[3];
    start({ n: e[0], v: e[3] * rnd(0.6, 1) * Math.min(2, Math.sqrt(k)), r: e[0] === 'bell_hit' ? 0.84 : 1, s: true,       // the next monastery has a bigger bell
      x: p[0] + rnd(-s, s), y: p[1] + rnd(-s, s) * 0.3, z: p[2] + rnd(-s, s), f: e[4], h: true });
  }
}

/* ------------------------------------------------------------------- music */

/**
 * The pieces of the score (tools/audio/score.py) share one grid: bars of 1.25 s in 6/8. All of them are loops of whole bars
 * counted from the same moment, so that each can come in and go at any beat and is always where it would have been.
 * bars: length of the loop; in, out: it may enter and leave every so many beats (two to a bar); rise, fall: time constants in s;
 * rests: bars of the loop at which a singer may begin (never in the middle of a line); cut: a filter of its own
 */
var BAR = 1.25, BEAT = 0.625, EIGHTH = BAR / 6;
var FOLD = 5 * BAR;              // by then the last chord of LastFold has died away
var STEM = {
  sand: { bars: 16, 'in': 1, rise: 0.9, out: 2, fall: 1.5 },
  pulse: { bars: 8, 'in': 1, rise: 0.12, out: 2, fall: 0.6, cut: 'lowpass' },
  voice: { bars: 24, 'in': 2, rise: 0.5, out: 1, fall: 0.8, rests: [0, 6, 13] },
  war: { bars: 16, 'in': 1, rise: 0.012, out: 2, fall: 0.9 },
  blaze: { bars: 24, 'in': 2, rise: 0.3, out: 2, fall: 0.9 },
  boss: { bars: 12, 'in': 2, rise: 0.3, out: 2, fall: 1 },
  road: { bars: 24, 'in': 1, rise: 0.7, out: 2, fall: 0.8 },
  eclipse: { bars: 12, 'in': 1, rise: 1, out: 2, fall: 1 },
  veil: { bars: 24, 'in': 4, rise: 0.25, out: 2, fall: 0.8, cut: 'highpass' }
};
/**
 * What plays in which state of the fight: piece -> [gain when it is calm for that state, gain when it is heated].
 * calm: nobody about. stalk: somebody is near and not seen. hush: one against one, and nobody has made a sound for a while.
 * contact: shots. peak: it does not stop. Loudness (tools/audio/render.js): -28, -26, -33, -20, -17 LUFS.
 * Every register belongs to one piece at a time: under the voice there is no string, over the growl of blaze no reed.
 */
var SCENE = {
  battle: {
    calm: { sand: [0.36, 0.36], pulse: [0.22, 0.26], voice: [0.34, 0.34] },
    stalk: { sand: [0.36, 0.44], pulse: [0.42, 0.52] },
    hush: { sand: [0.10, 0.10], pulse: [0.40, 0.40] },
    contact: { sand: [0.30, 0.22], pulse: [0.26, 0.20], war: [0.50, 0.62] },
    peak: { war: [0.62, 0.68], blaze: [0.48, 0.62] }
  },
  boss: {
    calm: { sand: [0.24, 0.24], pulse: [0.24, 0.28], boss: [0.16, 0.18] },
    stalk: { pulse: [0.44, 0.52], boss: [0.18, 0.22] },
    hush: { pulse: [0.42, 0.42], sand: [0.10, 0.10] },
    contact: { war: [0.38, 0.48], boss: [0.38, 0.46] },
    peak: { war: [0.54, 0.60], boss: [0.52, 0.60] }
  },
  menu: { calm: { road: [0.30, 0.30], veil: [0.30, 0.30] } },                   // SilentInk, the kit's own song, with a horizon behind it
  road: { calm: { road: [0.52, 0.52] } }
};
/** The last point: the kit's song returns, and over the drums of war it is the kit's RedThread. In the peak the growl has the low strings, so only the lute and the flute are left of it. */
var THREAD = { calm: 0, stalk: 0, hush: 0, contact: 0.34, peak: 0.30 };
/** The sun is gone (mood.dark): next to nothing, whatever happens. */
var DARK = {
  calm: { eclipse: [0.5, 0.5], pulse: [0.12, 0.16] }, stalk: { eclipse: [0.5, 0.5], pulse: [0.34, 0.44] }, hush: { eclipse: [0.34, 0.34], pulse: [0.34, 0.34] },
  contact: { eclipse: [0.42, 0.34], war: [0.34, 0.46] }, peak: { eclipse: [0.3, 0.3], war: [0.54, 0.6] }
};
var HEAT = { calm: 0, hush: 0, stalk: 1, contact: 2, peak: 3 };                 // how high a state stands
var STAY = { calm: 0, hush: 2, stalk: 3, contact: 4, peak: 4 };                 // bars it lasts at least before a lower one may follow

var mus = { t0: 0, tracks: {}, bufs: {}, bad: {}, busy: null, busyAt: 0, fold: null, foldAt: 0, stings: null };
var mood = { heat: 0, dread: 0, hush: 0, edge: 0, dark: 0, at: -1e9 };         // what the game says
var dir = { state: 'calm', since: 0, heat: 0, dread: 0, quiet: -1e9, dip: 0, turn: 0, shut: 0, fine: 0 };        // what the director makes of it, see stepMood
var score = 0, scoreTry = 0;     // 0 not asked for, 1 loading, 2 there

function stepScore() {
  if (score === 2) {
    if (mus.fold && A.musicWanted !== 'end' && time() > mus.fold.end) { endFold(); startMusic(); }
    return;
  }
  var j = Loader.need('score'), t = P.now();
  score = 1;
  if (j.error) {                                           // offline: play on without music, ask again now and then
    if (t > scoreTry) { if (scoreTry) Loader.free('score'); scoreTry = t + 15000; }
    return;
  }
  if (!j.done) { Loader.step(2); return; }
  score = 2;
  if (!mus.stings) mus.stings = open('sub/score/stings.bin');
  startMusic();
}

/** A decoded piece, or null while it is being prepared. One after the other: half a minute of music is a lot of work for a phone. */
function track(k) {
  var b = mus.bufs[k], raw;
  if (b || mus.bad[k]) return b || null;
  if (mus.busy && P.now() - mus.busyAt < 8000) return null;
  raw = Loader.raw('sub/score/' + k + '.mp3');
  if (!raw) { score = 0; return null; }                    // the loader was emptied meanwhile
  mus.busy = k; mus.busyAt = P.now();
  P.decodeAudio(A.ctx, raw.slice(0), function (d) { mus.bufs[k] = d; mus.busy = null; startMusic(); }, function () { mus.bad[k] = true; mus.busy = null; startMusic(); });       // broken: the others play without it
  return null;
}

/** The pieces a scene may need, the most urgent first. What is not on the list gives its memory back. */
function cast(name) {
  if (name === 'menu') return ['veil', 'road'];
  if (name === 'road') return ['road'];
  var l = name === 'boss' ? ['pulse', 'war', 'boss', 'sand'] : ['pulse', 'war', 'sand'];
  if (mood.dark > 0.1) { l.push('eclipse'); return l; }
  if (name !== 'boss' && !lean) l.push('blaze', mood.edge > 0.3 ? 'veil' : 'voice');
  return l;
}

/** Decode one more piece of the cast, if any is missing, and forget who no longer belongs to it. Never more than some 180 s of one channel: 35 MB. */
function rehearse() {
  var l = cast(A.musicWanted), i, k;
  for (k in mus.bufs) if (l.indexOf(k) < 0 && !mus.tracks[k]) delete mus.bufs[k];
  for (i = 0; i < l.length; i++) if (!mus.bad[l[i]] && !track(l[i])) return l;
  return l;
}

function startMusic() {
  var name = A.musicWanted, l;
  if (score !== 2 || !name || A.musicVol <= 0.001) return;
  if (mus.fold && name !== 'end') return;                  // the lobby lets LastFold finish; stepScore comes back
  if (A.mode === 'inner') { innerMusic(name); return; }
  if (name === 'end') { playFold(); return; }
  l = rehearse();
  if (!mus.bufs[l[0]] && !mus.bad[l[0]]) return;
  if (!mus.t0) mus.t0 = now() + 0.06;
  if (A.musicName !== name) { A.musicName = name; dir.fine = 0; }
  balance();
}

/** The next moment at which something may begin that keeps to every nth beat (or fraction of one). */
function boundary(n, soon) { var u = n * BEAT, t = now() + (soon || 0.02); return mus.t0 + Math.max(0, Math.ceil((t - mus.t0) / u - 1e-3)) * u; }

function enterStem(k, v) {
  var s = STEM[k], len = s.bars * BAR, when = boundary(s['in']), i, at, g, f;
  if (s.rests && A.musicName !== 'menu') {                 // a line begins at its beginning, or not now
    at = Math.round(((when - mus.t0) % len) / BAR);
    if (s.rests.indexOf(at % s.bars) < 0) return;
  }
  g = gainNode(0, bus.music);
  f = s.cut && fx ? filter(s.cut, s.cut === 'lowpass' ? 20000 : 10, 0, g) : null;
  if (f && s.cut === 'highpass') set(f.Q, -3);
  i = { src: cycle(mus.bufs[k], len, when, Math.max(0, when - mus.t0) % len), g: g, lp: f, v: v, on: when, f: 0 };
  i.src.connect(f || g);
  glide(g.gain, v, s.rise, when);
  mus.tracks[k] = i;
}

/** Bring every piece to the gain the scene wants. Small changes wait: a filter or a gain that is told something every frame costs time and pumps. */
function balance() {
  var name = A.musicName, all = SCENE[name], S = all && (all[dir.state] || all.calm), k, w, r, T, s, t = now(), h = dir.heat;
  if (!S || !mus.t0 || mus.fold) return;
  if (mood.dark > 0.5 && all.peak) S = DARK[dir.state];
  if (dir.state === 'stalk' || dir.state === 'calm') h = dir.dread; else if (dir.state === 'contact') h = clamp1((h - 0.12) / 0.56); else if (dir.state === 'peak') h = clamp1((h - 0.42) / 0.5);
  for (k in STEM) {
    s = STEM[k]; T = mus.tracks[k]; r = S[k];
    w = r ? r[0] + (r[1] - r[0]) * h : 0;
    if (k === 'veil' && all.peak && mood.edge > 0.5 && mood.dark < 0.5 && name !== 'boss') w = THREAD[dir.state];
    // who sings all the time is not heard any more: one round of the song, then one without it
    if (k === 'voice' && w && (mood.edge > 0.3 || (!T && (t - dir.since < 2 * BAR || Math.floor((t - mus.t0) / (24 * BAR) + 0.02) % 2)))) w = 0;
    if (k === 'voice' && w && T && t - T.on > 23 * BAR) w = 0;
    if (w && !T) { if (mus.bufs[k]) enterStem(k, w); }
    else if (!w && T) {
      leave(T, s.fall, s.fall * 7 + s.out * BEAT, Math.max(boundary(s.out), T.on + 0.1));
      delete mus.tracks[k];
    } else if (T && Math.abs(w - T.v) > 0.05 * T.v + 0.004) {
      glide(T.g.gain, w, w > T.v ? 0.25 : 1.2, T.on, ++dir.fine % 32 === 0);
      T.v = w;
    }
  }
}

/**
 * The director. The game says every frame how things stand (A.mood), and he turns that into a state of the fight and a balance
 * of the pieces. He is quick to rise and slow to fall: a shot is answered on the next beat, but four bars must pass before it may
 * get quieter, and then by one step at a time. The thresholds for coming and going lie far apart, so that nothing flickers.
 */
function stepMood(dt) {
  var m = mood, d = dir, t = now(), held = t - d.since, raw = m.heat, s = d.state, want, k, up = 0.08 * clamp1(m.edge), hot, x;
  if (!SCENE[A.musicName] || !SCENE[A.musicName].peak) { d.state = 'calm'; d.since = t; d.heat = 0; if (mus.t0 && (d.turn -= dt) < 0) { d.turn = 1; rehearse(); } return; }
  if (still) return;                                       // a pause: things stay as they are
  if (P.now() - m.at > 1500) raw = 0;                      // nobody says anything any more
  d.heat += (raw - d.heat) * (1 - Math.exp(-dt / (raw > d.heat ? 0.12 : m.hush > 0.55 ? 1.2 : 3.6)));
  d.dread += (m.dread - d.dread) * (1 - Math.exp(-dt / (m.dread > d.dread ? 0.5 : 2.5)));
  hot = d.heat + up;
  if (hot > (s === 'peak' ? 0.42 : 0.68)) want = 'peak';
  else if (hot > (HEAT[s] > 1 ? 0.12 : 0.28)) want = 'contact';
  else if (m.hush > (s === 'hush' ? 0.3 : 0.55)) want = 'hush';
  else if (d.dread > (s === 'stalk' ? 0.2 : 0.4)) want = 'stalk';
  else want = 'calm';
  if (s === 'hush') d.quiet = t;
  if (want !== s) {
    k = HEAT[want] - HEAT[s];
    if (k > 0 && want === 'peak' && (s !== 'contact' || held < 2 * BAR)) { want = 'contact'; k = HEAT[want] - HEAT[s]; }      // a storm gathers before it breaks
    else if (k < -1 && s === 'peak') want = 'contact';
    if (want !== s && (k > 0 || held > STAY[s] * BAR)) {
      if (k > 0 && want === 'contact') A.sting(t - d.quiet < 2 * BAR ? 'break' : held > 8 * BAR ? 'first' : '');       // the first shot after a silence is a blow
      d.state = want; d.since = t;
      balance();
    }
  }
  if ((d.turn -= dt) > 0) return;
  d.turn = 0.08;
  // whoever is afraid listens: the music makes room where steps are heard. The heart keeps beating while its ticking stops
  x = -(d.state === 'hush' ? 9 : 8 * clamp1(d.dread * 1.2) * (d.state === 'peak' ? 0.4 : 1));
  if (bus.space && Math.abs(x - d.dip) > 0.1) { d.dip += 0.12 * (x - d.dip); bus.space.gain.value = d.dip; }
  x = d.state === 'hush' ? 1 : 0;
  if (Math.abs(x - d.shut) > 0.01) {
    d.shut += (x - d.shut) * (x ? 0.10 : 0.5);
    if (Math.abs(x - d.shut) <= 0.01) d.shut = x;
  }
  k = mus.tracks.pulse;
  if (k && k.lp && Math.abs(k.f - d.shut) > 0.005) { k.f = d.shut; k.lp.frequency.value = 20000 * Math.pow(0.011, d.shut); }
  k = mus.tracks.veil;
  if (k && k.lp) { x = d.state === 'peak' ? 1 : 0; if (k.f !== x) { k.f += (x - k.f) * 0.2; if (Math.abs(x - k.f) < 0.02) k.f = x; k.lp.frequency.value = 10 * Math.pow(48, k.f); } }
  if (A.musicVol > 0.001 && score === 2) rehearse();
  balance();
}

/**
 * How the fight stands, 0..1 each; call it every frame. heat: shots and hits of the last seconds. dread: a rival is near but not
 * seen, time or health is running out. hush: one against one, and nobody has seen or heard the other for some seconds. edge: the
 * last point. dark (may be left out): the sun is gone.
 */
A.mood = function (m) {
  mood.heat = clamp1(+m.heat || 0); mood.dread = clamp1(+m.dread || 0); mood.hush = clamp1(+m.hush || 0); mood.edge = clamp1(+m.edge || 0); mood.dark = clamp1(+m.dark || 0);
  mood.at = mood.said = P.now();
  A.intensity = mood.heat;
};

/** The single number of the earlier editions, 0..1. Whoever calls mood does not need it. */
A.setIntensity = function (k) {
  k = clamp1(+k || 0);
  if (mood.said && P.now() - mood.said < 1000) return;
  mood.heat = clamp1((k - 0.22) / 0.5); mood.dread = mood.hush = mood.edge = mood.dark = 0;
  mood.at = P.now();
  A.intensity = k;
};

/* ----------------------------------------------------------------- stings */

/**
 * Short gestures in the key of the score (sub/score/stings.bin): [level in dB, plays on every nth beat (0 = at once), how far the
 * music steps back, for how many seconds]. Those that answer the player begin with a noise at once, and what has a pitch
 * (`name~`) waits for the next eighth.
 */
var STING = {
  round: [-20, 1, 0.8, 1.2], kill: [-17, 0, 0.75, 0.6], multi: [-14, 0, 0.55, 1.2], death: [-15, 0, 0.35, 2], win: [-13, 0, 0.3, 3], lose: [-14, 0, 0.3, 3], boon: [-17, 1, 0.6, 1.4],
  warden: [-14, 0, 0.4, 3.5], eclipse: [-15, 0, 0.3, 4], storm: [-14, 0, 0.4, 3], toll: [-12, 0, 0.35, 4], crane: [-17, 1, 0.6, 1.5], last: [-18, 1, 0.6, 2.4],
  'break': [-11, 0, 0.9, 0.3], first: [-17, 1, 1, 0]
};
var LADDER = [0, 3, 5, 7, 10, 12];                         // one step up the scale for every further kill
var stingBus = [];

/** step: the how manieth of a row it is (kill), 0 = the first. */
A.sting = function (name, step) {
  var q = STING[name], b = mus.stings, t, at;
  if (!q || !b || A.muted || A.musicVol <= 0.001 || score !== 2) return;
  if (A.mode === 'inner') { innerSting(name, q); return; }
  if (A.mode !== 'web' || asleep()) return;
  t = now(); at = q[1] && mus.t0 ? boundary(q[1]) : t;
  gesture(name, amp(q[0]), at, 1);
  gesture(name + '~', amp(q[0]), mus.t0 ? Math.max(boundary(1 / 3, 0.012), at) : at + 0.1, step ? Math.pow(2, LADDER[Math.min(step, 5)] / 12) : 1);
  if (q[2] < 1) push(q[2], at - t + q[3]);
};

function gesture(name, level, when, rate) {
  var l = mus.stings.sounds[name], c, src, g, i;
  if (!l) return;
  c = take('sting ' + name, l[0][2]);
  if (!c) {                                                // still packed. A tenth of a second late it is still an answer
    for (i = 0; i < l[0][2].length; i++) if (l[0][2][i].st < 2) { l[0][2][i].late = { t: P.now(), a: { s: true, g: [name, level, when, rate] } }; break; }
    pump();
    return;
  }
  for (i = stingBus.length - 1; i >= 0; i--) if (now() > stingBus[i].end) stingBus.splice(i, 1);
  if (stingBus.length > 5) { i = stingBus.shift(); leave(i, 0.05, 0.4); }
  g = gainNode(level * amp(-l[0][1]), bus.sting); src = A.ctx.createBufferSource();
  src.buffer = c.buf;
  if (src.playbackRate) src.playbackRate.value = rate;
  src.connect(g);
  try { src.start(Math.max(when, now()), lead(c.sr)); } catch (e) { src.start(0); }
  c.heard = P.now();
  i = { src: src, g: g, end: Math.max(when, now()) + c.sec / rate + 0.1 };
  stingBus.push(i);
  bury(i.end - now(), [src, g]);
}

function dropTracks(sec, tau) {
  for (var k in mus.tracks) leave(mus.tracks[k], tau, sec);
  mus.tracks = {};
}

/** The gong speaks first, the loops leave within a beat, LastFold enters on a bar line. */
function playFold() {
  var b = track('fold'), t = now(), g, src;
  if (mus.fold) return;
  if (!mus.foldAt) mus.foldAt = mus.t0 ? boundary(2, 1.7) : t + 1.7;
  dropTracks(1.5, BEAT / 3);
  if (!b) return;                                          // comes back when it is decoded
  g = gainNode(0.5, bus.music); src = A.ctx.createBufferSource();
  src.buffer = b;
  src.connect(g);
  try { src.start(Math.max(t + 0.02, mus.foldAt), lead(44100)); } catch (e) { src.start(0); }
  mus.fold = { src: src, g: g, end: Math.max(t, mus.foldAt) + FOLD };
  mus.t0 = 0;                                              // whatever comes next counts from one
  A.musicName = 'end';
}

function time() { return A.mode === 'web' ? now() : P.now() / 1000; }

function endFold() {
  if (mus.fold && mus.fold.src) leave(mus.fold, 0.25, 1.4);
  mus.fold = null;
}

/** 'menu', 'road', 'battle', 'boss', 'end', or null for silence. */
A.music = function (name) {
  if (!SCENE[name] && name !== 'end') name = null;
  if (name === 'menu') { byHand = false; go(HOME); } else if (name) guess = true;       // until the next frame the game may still say where
  if (A.musicWanted === name) return;
  A.musicWanted = name;
  if (name !== 'end' && name !== 'menu') endFold();        // a new duel does not wait
  if (A.mode === 'inner') { if (score === 2) innerMusic(name); return; }
  if (A.mode !== 'web') return;
  if (name === 'end' && pack) {                             // the results come next, with their own sounds
    for (var k in pack.sounds) if (DESK.test(k)) want(clipsOf(k), false);
    pump();
  }
  if (name === 'road') A.prepare('road'); else if (name === 'menu') asked = {};
  if (name !== 'end') { mus.foldAt = 0; delete mus.bufs.fold; }       // heard once, then it only takes memory
  if (name === 'battle' || name === 'boss') { dir.state = 'calm'; dir.since = now(); dir.heat = dir.dread = 0; if (mus.stings) { for (k in mus.stings.sounds) want(mus.stings.sounds[k][0][2], false); pump(); } }
  if (name) startMusic(); else { dropTracks(2, 0.4); A.musicName = null; }
};

function loaded() {
  for (var id in PLACE) if (Loader.raw('sub/' + id + '/amb.mp3')) return id;
  return A.place;
}

/** Hold the music down for longer (end of a match, a pause). 1 = normal. `rest`: the court steps back as far, and nothing new begins in it. */
A.duck = function (k, rest) {
  k = clamp1(volume(k)); still = !!rest;
  if (A.mode === 'web') { glide(bus.duckHand.gain, k, 0.12, 0, true); glide(bus.amb.gain, still ? k : 0.5 + 0.5 * k, 0.3, 0, true); }
  else if (A.mode === 'inner') { inn.duck = k; innerLevels(); }
};

/* ------------------------------------------------- InnerAudioContext instead */

var inn = { pool: [], sting: null, music: null, bed: null, loop: null, duck: 1, loopAt: 0 };

/** Clips are written to the user folder: in the menu and behind the loading picture, or at the latest when they are needed. */
function innerWrite(ms) {
  var t = P.now(), c;
  do { c = todo.shift(); if (c && !c.st) c.st = innerPath(c) ? 2 : 3; } while (todo.length && P.now() - t < ms);
}

function innerPath(c) {
  if (c.path === undefined) c.path = P.writeUserFile('sf4_' + c.id + '.mp3', bytes(c)) || null;
  return c.path;
}

/** What a player was told for the last sound holds for the next one too. Not every client knows both properties. */
function innerTell(c, key, v) { if (c[key] !== v) { c[key] = v; try { c.ctx[key] = v; } catch (e) {} } }

/** far: 1 = beside the listener, 2 = half as loud ...; occ: 0..1 blocked; who, opt: see A.from */
function innerPlay(name, vol, far, occ, who, opt) {
  var layers = pack.sounds[name], L = layers[0], i, t = P.now(), c = null, clip, g, pool = inn.pool;
  for (i = 1; i < layers.length; i++) if (vol >= layers[i][0]) L = layers[i];
  do clip = any(L[2]); while (clip === picked[name] && L[2].length > 1);
  picked[name] = clip;
  g = clamp1(vol * amp(MIX[name][0] - L[1]) / far * (1 - 0.7 * occ) * sfxGain());
  if (g < 0.006 || !innerPath(clip)) return;
  try {
    for (i = 0; i < pool.length; i++) if (pool[i].clip === clip && t > pool[i].end) { c = pool[i]; break; }
    if (!c && pool.length < 8) { var ic = P.createInnerAudio(); if (!ic) return; c = { ctx: ic, clip: null, end: 0, startTime: 0, playbackRate: 1 }; pool.push(c); }
    if (!c) { c = pool[0]; for (i = 1; i < pool.length; i++) if (pool[i].end < c.end) c = pool[i]; }     // the one that ends first
    try { c.ctx.stop(); } catch (e) {}
    if (c.clip !== clip) { c.ctx.src = clip.path; c.clip = clip; }
    innerTell(c, 'startTime', (opt && opt.skip) || 0); innerTell(c, 'playbackRate', Math.min(2, (opt && opt.pace) || 1));
    c.end = t + (clip.sec - c.startTime) / c.playbackRate * 1000 + 60; c.name = name; c.who = who || null;
    c.ctx.volume = g;
    c.ctx.play();
  } catch (e2) {}
}

function innerHush(who, word) {
  var t = P.now();
  inn.pool.forEach(function (c) { if (t < c.end && c.who === who && c.name.indexOf(word) === 0) { c.end = t; try { c.ctx.stop(); } catch (e) {} } });
}

/** Only the part that answers at once. */
function innerSting(name, q) {
  var l = mus.stings.sounds[name], c = l && any(l[0][2]), ic, g;
  if (!c || !innerPath(c)) return;
  try {
    g = clamp1(amp(q[0] - l[0][1]) * musicGain() * inn.duck);
    ic = inn.sting = inn.sting || P.createInnerAudio();
    if (!ic) return;
    ic.stop(); ic.src = c.path; ic.volume = g; ic.play();
  } catch (e) {}
}

/** Every change is a call into the phone's system: only for one that can be heard. */
function innerVolume(c, v) {
  v = clamp1(v);
  if (Math.abs(v - c.vol) < 0.01 + 0.04 * v) return;
  c.vol = v; c.ctx.volume = v;
}

/** One player per layer: music, ambience, the nearest lasting sound. */
function innerTrack(slot, src, loop, vol) {
  var c = inn[slot];
  try {
    if (!src) { if (c && c.src) { c.src = ''; c.ctx.stop(); } return; }
    if (!c) { var ic = P.createInnerAudio(); if (!ic) return; c = inn[slot] = { ctx: ic, src: '', vol: -9 }; }
    innerVolume(c, vol);
    if (c.src === src) return;
    if (c.src) c.ctx.stop();
    c.src = src;
    c.ctx.src = src; c.ctx.loop = loop;
    if (!A.muted) c.ctx.play();
  } catch (e) {}
}

function innerMusic(name) {
  if (name === 'end') mus.fold = { end: time() + FOLD }; else if (mus.fold && name) return;
  A.musicName = name;
  var f = name === 'end' ? 'fold' : name === 'menu' ? 'veil' : name === 'road' ? 'road' : name ? 'mix' : '';
  innerTrack('music', f && A.musicVol > 0.001 ? 'sub/score/' + f + '.mp3' : '', name !== 'end', innerMusicVol());
}
function innerMusicVol() { return musicGain() * inn.duck * (A.musicName === 'menu' ? 0.6 : A.musicName === 'end' ? 0.5 : A.musicName === 'road' ? 0.55 : mood.hush > 0.55 ? 0.1 : 0.3 + 0.42 * dir.heat); }
function innerBedVol() { return 0.215 * sfxGain() * calm * (1 + 1.5 * clamp1((wind.v - CALM) / 13)); }       // its wind is part of the recording
function innerSpace() { innerTrack('bed', waits.bed && Loader.has(waits.bed) ? waits.bed : '', true, innerBedVol()); }

function innerLoops() {
  var best = null, g = 0, k, l, m, s, d, w;
  for (k in loops) {
    l = loops[k]; m = MIX[l.name]; s = pack.sounds[l.name];
    if (!m || !s || halted(l)) continue;
    d = Math.sqrt(Math.pow(l.x - ear[0], 2) + Math.pow(l.y - ear[1], 2) + Math.pow(l.z - ear[2], 2));
    w = l.vol * amp(m[0] - s[0][1]) * flutter(l.name) * (l.mine ? calm : 1) / Math.sqrt(1 + d * d / (m[1] * m[1])) * clamp1((l.radius - d) / (l.radius * 0.35));
    if (w > g) { g = w; best = s[0][2][0]; }
  }
  innerTrack('loop', best && g > 0.004 ? innerPath(best) : '', true, g * sfxGain());
}

function innerLevels() {
  if (inn.music) innerVolume(inn.music, innerMusicVol());
  if (inn.bed) innerVolume(inn.bed, innerBedVol());
}

function innerPause(stop) {
  [inn.music, inn.bed, inn.loop].forEach(function (c) { if (c && c.src) { try { if (stop) c.ctx.pause(); else c.ctx.play(); } catch (e) {} } });
  if (stop) inn.pool.forEach(function (c) { try { c.ctx.stop(); } catch (e) {} });
}

/* ---------------------------------------------------------------- life cycle */

A.init = function (sfxVol, musicVol, opts) {
  A.sfxVol = sfxVol; A.musicVol = musicVol;
  fx = !(opts && opts.fx === false);
  var c = P.createWebAudio();
  if (c && has(c, 'createBufferSource') && has(c, 'createGain') && has(c, 'decodeAudioData')) {
    try {
      A.ctx = c;
      buildGraph();
      A.convolver = fx && has(c, 'createConvolver');       // browsers only
      A.mode = 'web';
    } catch (e) { A.ctx = null; }
  }
  if (A.mode === 'none') useInner();
  P.onHide(function () { hidden = true; A.suspend(); });
  P.onShow(function () { hidden = false; A.resume(); });
  // a phone call or an alarm: stop at once, come back when the system says so, but not behind another app
  if (P.onInterrupt) P.onInterrupt(function (on) { if (on) A.suspend(); else if (!hidden) A.resume(); });
  if (typeof setTimeout === 'function') beat();
};

/** WebAudio is there but of no use: the old way then. */
function fallBack() {
  ask('close');
  A.ctx = null; todo = []; busy = 0;
  pack.clips.forEach(function (c) { c.st = 0; c.buf = null; });
  useInner();
}

function useInner() {
  var probe = P.createInnerAudio();
  A.mode = probe ? 'inner' : 'none';
  if (probe && probe.destroy) { try { probe.destroy(); } catch (e) {} }
}

var alone = false;               // no screen reports a listener

/** Screens that report no listener (the loading picture) must not stop the music from arriving. */
function beat() {
  if (P.now() - tickAt > 100) { alone = true; A.setListener(ear[0], ear[1], ear[2], yaw, pitch); alone = false; }
  setTimeout(beat, 60);
}

A.genStep = function (ms) {
  if (A.mode === 'none' || A.ready) return 1;
  var t = P.now(), n = 0, good = 0, k, i;
  if (!pack) {
    pack = open('sub/core/sfx.bin');
    if (!pack) { if (Loader.done('core')) { A.mode = 'none'; return 1; } return 0; }       // a broken file must not lock the game
    first = [];
    if (A.mode === 'web') for (k in pack.cal) first.push(pack.clips[pack.cal[k]]);
    ['tap', 'back', 'card', 'equip', 'error'].forEach(function (s) { first = first.concat(clipsOf(s)); });
    firstAt = t;
    todo = first.slice();
  }
  if (A.mode === 'web') pump();
  else for (i = 0; i < first.length && P.now() - t < ms; i++) if (!first[i].st) first[i].st = innerPath(first[i]) ? 2 : 3;
  for (i = 0; i < first.length; i++) { if (first[i].st > 1) n++; if (first[i].st === 2) good++; }
  if (n < first.length && t - firstAt < 6000) return n / first.length * 0.99;
  if (!good && A.mode === 'web') fallBack();               // it cannot decode
  A.ready = true;
  if (A.mode !== 'none') enter(A.place || (A.place = HOME));
  return 1;
};

A.setListener = function (x, y, z, turn, tilt) {
  if (x === x) { ear[0] = x; ear[1] = y; ear[2] = z; }
  yaw = typeof turn === 'number' && turn === turn ? turn : 0;
  pitch = typeof tilt === 'number' && tilt === tilt ? tilt : 0;
  var t = P.now(), dt = (t - tickAt) / 1000;
  touched();
  if (!A.ready || A.muted || dt < 0.004) return;
  tickAt = t;
  tick(Math.min(2, dt));                                   // real time also on a slow phone; what was missed in a longer gap is gone
};

function tick(dt) {
  if (A.mode === 'none') return;
  if (guess) { guess = false; if (!byHand) go(loaded()); }
  stepScore();
  calm += ((still ? 0.35 : 1) - calm) * Math.min(1, dt * 4);
  if (A.mode === 'web') {
    if (busy && P.now() - busyAt > 5000) { busy = 0; pump(); }       // a decoder that never answered
    if (waits.bed || waits.ir || waits.tail) stepSpace();
    if (asleep()) {
      pace.at = 0;
      if (clock.t || !askedAt || P.now() - askedAt < 20000 || (A.ctx.state && A.ctx.state !== 'running')) return;
      fallBack();                                          // touched long ago, and its clock has never moved
      if (A.mode === 'inner') { enter(A.place); if (score === 2) innerMusic(A.musicWanted); }
      return;
    }
    if (held) { if (P.now() - held.t < 500) start(held.a); held = null; }
    looks = 2; renewals = 1;                               // rays per frame for obstacles, head models started afresh
    if (probe) checkProbe(); else checkPace();
    stepMood(dt);
    if (glides.length) stepGlides(dt);
    if (dying.length) stepDying();
    stepWind(dt);
    stepStorm(dt);
    stepLoops(dt);
    stepVoices(near, dt); stepVoices(wide, dt); stepVoices(lasting, dt); stepVoices(flat, dt); stepVoices(answers, dt);
    stepEvents(dt);
  } else {
    if (todo.length) innerWrite(alone ? 12 : 1);
    if ((inn.loopAt -= dt) > 0) return;
    stepStorm(0.2);
    inn.loopAt = 0.2; wind.v += (wind.want - wind.v) * 0.5;
    dir.heat += (mood.heat - dir.heat) * (mood.heat > dir.heat ? 0.6 : 0.07);
    innerLoops();
    innerSpace();
    innerLevels();
  }
}

A.setOcclusion = function (fn) { occlusion = typeof fn === 'function' ? fn : null; };

A.setVolumes = function (sfx, music) {
  var was = A.musicVol;
  A.sfxVol = sfx; A.musicVol = music;
  if (A.mode === 'web') {
    glide(bus.sfx.gain, sfxGain(), 0.03, 0, true); glide(bus.music.gain, musicGain(), 0.05, 0, true); glide(bus.sting.gain, musicGain(), 0.05, 0, true);
    if (was <= 0.001 && music > 0.001) startMusic();
  } else if (A.mode === 'inner') {
    innerLevels();
    if ((was <= 0.001) !== (music <= 0.001) && score === 2) innerMusic(A.musicWanted);
  }
};

/** Stop and go on. The game going to the background, coming back and phone calls are seen to in init. */
A.suspend = function () {
  A.muted = true; mutedAt = P.now(); held = null;
  if (A.mode === 'web') ask('suspend'); else if (A.mode === 'inner') innerPause(true);
};

A.resume = function () {
  A.muted = false;
  tickAt = wokeAt = P.now(); pace.at = pace.late = 0;
  if (A.mode === 'web') ask('resume'); else if (A.mode === 'inner') innerPause(false);
};

/** Is there a sound of this name (old names included)? */
A.has = function (name) { name = LIKE[name] ? LIKE[name][0] : OLD[name] || name; return !!(MIX[name] && pack && pack.sounds[name]); };

/** Figures for tests and the performance overlay. */
A.stats = function () {
  var live = 0, sec = 0, clips = 0;
  [flat, near, wide, lasting, answers].forEach(function (p) { p.forEach(function (v) { if (v.live) live++; }); });
  (pack ? pack.clips : []).concat(tails ? tails.clips : []).forEach(function (c) { if (c.buf) { clips++; sec += c.buf.duration * c.buf.numberOfChannels; } });
  return {
    mode: A.mode, voices: live, loops: Object.keys(loops).length, clips: clips, seconds: sec, waiting: todo.length + busy, dropped: A.dropped, delay: delay, auto: auto,
    room: room && room.id, tails: !!tails, hrtf: A.hrtf, convolver: A.convolver, eased: A.eased, music: A.musicName, place: A.place, tracks: Object.keys(mus.tracks).length, bed: !!bed,
    asleep: A.mode === 'web' && asleep(), wind: wind.v
  };
};

module.exports = A;
