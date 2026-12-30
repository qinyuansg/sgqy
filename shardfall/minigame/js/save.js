'use strict';
/**
 * Player profile: persistence (wx storage) + all progression rules
 * (XP, levels, currencies, unlocks, daily missions, login streak, capsules, rating).
 */
var P = require('./platform');
var D = require('./data');
var C = require('./crossing');
var Diary = require('./diary');

var KEY = 'shardfall_save_v1';
var COUNTS = ['xp', 'shards', 'cores', 'capsules', 'rating', 'peak', 'matches', 'wins', 'kills', 'deaths', 'headshots', 'streak', 'bestStreak', 'tutorial', 'shardsTaken', 'coresSeen'];

var CROSS = ['runs', 'wins', 'best', 'wind', 'pick', 'fast', 'score', 'day', 'dayScore', 'dayStage', 'dayTries'];

var S = { d: null, dirty: false };

function today() {
  var d = new Date();
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
}

function dayNumber(str) {
  var p = String(str || '').split('-');
  if (p.length !== 3) return 0;
  return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
}

function defaults() {
  return {
    v: 1,
    name: 'Courier' + (1000 + Math.floor(Math.random() * 9000)),
    lvl: 1, xp: 0, shards: 300, cores: 2, capsules: 1,
    rating: 0, peak: 0,
    matches: 0, wins: 0, kills: 0, deaths: 0, headshots: 0, streak: 0, bestStreak: 0,
    owned: { pulsar: 1, sidekick: 1, shiv: 1, frag: 1 },
    loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' },
    finishes: { stock: 1 },
    equipFinish: {},
    mastery: {},
    palettes: { glacier: 1 },
    palette: 'glacier',
    courier: 'ibis',                      // the house whose mask the player wears
    mode: 'duel', ranked: true,
    daily: { date: '', list: [], bonus: false },
    login: { last: '', day: 0, claimed: '' },
    firstWin: '',
    tutorial: 0,
    story: { done: 0, seen: 0, lost: 0 }, // folds opened so far, prologue watched, duels lost at the fold that is next
    season: { xp: 0, claimed: 0 },        // Foldfire Book: XP and pages collected
    medals: {},                           // lifetime counts of honours
    arcade: { date: '' },                 // last day the bonus for Today's Twist was paid
    way: '',                              // which of the two ways the lobby shows: 'crossing' or 'duel'; '' until he has chosen
    // the Crossing: runs, records, highest wind level open and the one picked, the Wind of the Day, folds met so far, best wind per
    // weapon (one more than the level), and the run that waits to be taken up again, as text
    crossing: { runs: 0, wins: 0, best: 0, wind: 0, pick: 0, fast: 0, score: 0, day: 0, dayScore: 0, dayStage: 0, dayTries: 0, seen: {}, arms: {}, run: '' },
    yard: { find: { best: 0, marks: 0, tries: 0 }, track: { best: 0, marks: 0, tries: 0 }, peek: { best: 0, marks: 0, tries: 0 } },      // practice: personal bests and the marks that have been paid
    shardsTaken: 0,
    coresSeen: 0,                         // how many seals he had when he last looked into the armoury
    settings: { sens: 0.5, autoFire: true, aimAssist: true, sfx: 0.8, music: 0.5, haptics: true, motion: true, mirror: false, btnScale: 1, quality: -1, lang: '',      // motion false: the view does not sway, roll, shake or zoom; mirror: stick right, buttons left
      mouseAuto: false, mouseAssist: true,    // the same two for a caught mouse (WeChat on a computer, the preview)
      ears: true,                             // strokes around the sights show where a rival was heard
      classic: false }                        // true: without the help this edition brought, to compare the two under the same conditions
  };
}

/**
 * Copies a stored profile over the defaults. A value only counts if it has the type the game expects, so an old,
 * damaged or hand-edited save can never put a string where a number belongs.
 */
function kind(v) { return Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v); }
function merge(base, extra) {
  if (kind(extra) !== 'object') return base;
  for (var k in extra) {
    if (!Object.prototype.hasOwnProperty.call(extra, k)) continue;
    var v = extra[k], t = kind(v), known = Object.prototype.hasOwnProperty.call(base, k);
    if (t === 'null' || t === 'undefined' || (known && kind(base[k]) !== t)) continue;
    if (t === 'object' && known) merge(base[k], v); else base[k] = v;
  }
  return base;
}

function whole(v, lo, hi) { v = Math.floor(v); return v >= lo ? Math.min(v, hi === undefined ? 1e9 : hi) : lo; }
function has(map, id) { return Object.prototype.hasOwnProperty.call(map, id); }
function counts(map) { for (var id in map) map[id] = whole(map[id], 0); }
function share(v, std) { return v >= 0 && v <= 1 ? v : std; }

/**
 * Reads the profile. What the player chose must exist in this edition, otherwise the default takes its place; what the player
 * earned stays in the record even if this edition does not know it.
 */
S.load = function () {
  var std = defaults(), d = defaults(), set = d.settings, was = std.settings, i, k, id, m, raw = P.storageGet(KEY);
  if (raw) {
    try { merge(d, JSON.parse(raw)); } catch (e) { /* corrupted save: start fresh */ }
  }
  // the loadout only holds weapons that exist, fit the slot and are owned
  for (i = 0; i < D.SLOTS.length; i++) {
    k = D.SLOTS[i]; id = d.loadout[k];
    d.owned[std.loadout[k]] = 1;
    if (!has(D.WEAPONS, id) || D.WEAPONS[id].slot !== k || !d.owned[id]) d.loadout[k] = std.loadout[k];
  }
  d.finishes.stock = 1; d.palettes.glacier = 1;
  for (id in d.equipFinish) if (!has(D.WEAPONS, id) || !has(D.FINISHES, d.equipFinish[id]) || !d.finishes[d.equipFinish[id]]) delete d.equipFinish[id];
  if (!has(D.PALETTES, d.palette) || !d.palettes[d.palette]) d.palette = std.palette;
  if (!has(D.COURIERS, d.courier)) d.courier = std.courier;             // saves from before the two houses
  if (!has(D.MODES, d.mode) || D.MODES[d.mode].special) d.mode = std.mode;
  d.name = d.name.replace(/^Striker(\d+)$/, 'Courier$1').trim().slice(0, 24) || std.name;

  if (set.quality !== 0 && set.quality !== 1 && set.quality !== 2) set.quality = was.quality;
  if (set.lang !== 'zh' && set.lang !== 'en') set.lang = was.lang;
  set.sens = share(set.sens, was.sens); set.sfx = share(set.sfx, was.sfx); set.music = share(set.music, was.music);
  if (!(set.btnScale >= 0.85 && set.btnScale <= 1.2)) set.btnScale = was.btnScale;

  d.story.done = whole(d.story.done, 0, D.STORY.length); d.story.lost = whole(d.story.lost, 0, 99);
  d.season.xp = whole(d.season.xp, 0);
  d.season.claimed = whole(d.season.claimed, 0, D.SEASON.tiers.length);
  d.lvl = whole(d.lvl, 1, 9999);
  d.login.day = whole(d.login.day, 0, 6);
  for (i = 0; i < COUNTS.length; i++) d[COUNTS[i]] = whole(d[COUNTS[i]], 0);
  d.peak = Math.max(d.peak, d.rating);
  counts(d.mastery); counts(d.medals); counts(d.crossing.seen); counts(d.crossing.arms);
  m = d.crossing;
  for (i = 0; i < CROSS.length; i++) m[CROSS[i]] = whole(m[CROSS[i]], 0);
  m.wind = Math.min(m.wind, C.LEVELS); m.pick = Math.min(m.pick, m.wind); m.best = Math.min(m.best, C.STAGES);
  if (m.run && !C.unpack(m.run) && !C.unpack(m.run, true)) m.run = '';
  if (d.way !== 'crossing' && d.way !== 'duel') d.way = '';
  for (i = 0; i < d.daily.list.length; i++) {
    m = d.daily.list[i];
    if (kind(m) === 'object') { m.prog = whole(m.prog, 0); m.claimed = m.claimed === true; }
  }
  S.d = d;
  S.refreshDaily();
  return d;
};

S.save = function () {
  try { P.storageSet(KEY, JSON.stringify(S.d)); } catch (e) {}
};

S.reset = function () {
  var keep = S.d.settings;
  S.d = defaults();
  S.d.settings = keep;
  S.refreshDaily();
  Diary.erase();
  S.save();
};

/* --------------------------------------------------------------- practice */

/** An exercise in the yard is over. Every mark is paid once; the score itself is only for the player. */
S.bookYard = function (id, score, marks) {
  var y = S.d.yard[id], out = { score: score, was: y.best, best: Math.max(y.best, score), marks: marks, fresh: Math.max(0, marks - y.marks), tries: y.tries + 1, xp: 0, shards: 0, ups: [] };
  y.tries++; y.best = out.best;
  if (out.fresh) { y.marks = marks; out.xp = 40 * out.fresh; out.shards = 20 * out.fresh; out.ups = S.grant({ xp: out.xp, shards: out.shards }); }
  S.save();
  return out;
};
S.yardMarks = function () { var y = S.d.yard, n = 0, k; for (k in y) n += y[k].marks || 0; return n; };

/* ---------------------------------------------------------------- currency */

/** Apply a reward bundle { shards, cores, capsules, xp, finish, palette }. Returns level-ups caused by xp. */
S.grant = function (r) {
  var d = S.d, ups = [];
  if (!r) return ups;
  if (r.shards) d.shards += r.shards;
  if (r.cores) d.cores += r.cores;
  if (r.capsules) d.capsules += r.capsules;
  if (r.finish && D.FINISHES[r.finish]) d.finishes[r.finish] = 1;
  if (r.palette && D.PALETTES[r.palette]) d.palettes[r.palette] = 1;
  if (r.xp) ups = S.addXp(r.xp);
  return ups;
};

S.addXp = function (n) {
  var d = S.d, ups = [];
  n = Math.max(0, Math.round(n));
  d.xp += n;
  d.season.xp += n;            // every bit of XP also turns the pages of the Foldfire Book
  var guard = 0;
  while (d.xp >= D.xpForLevel(d.lvl) && guard++ < 50) {
    d.xp -= D.xpForLevel(d.lvl);
    d.lvl++;
    var rw = D.levelReward(d.lvl);
    d.shards += rw.shards; d.cores += rw.cores; d.capsules += rw.capsules;
    ups.push({ lvl: d.lvl, reward: rw });
  }
  return ups;
};

/* ----------------------------------------------------------------- loadout */

S.owns = function (id) { return !!S.d.owned[id]; };

/** Do the seals suffice for this weapon, which the player does not own yet? */
S.affords = function (id) { return !S.d.owned[id] && S.d.cores >= D.WEAPONS[id].cost; };

/** The mark on the armoury: there is a weapon to be had, and he has not been there with that many seals. */
S.armouryNews = function () { return S.d.cores !== S.d.coresSeen && D.WEAPON_IDS.some(S.affords); };
S.armourySeen = function () { if (S.d.coresSeen !== S.d.cores) { S.d.coresSeen = S.d.cores; S.save(); } };

S.unlock = function (id) {
  var w = D.WEAPONS[id], d = S.d;
  if (!w || d.owned[id] || d.cores < w.cost) return false;
  d.cores -= w.cost;
  d.owned[id] = 1;
  S.save();
  return true;
};

S.equip = function (id) {
  var w = D.WEAPONS[id];
  if (!w || !S.d.owned[id]) return false;
  S.d.loadout[w.slot] = id;
  S.save();
  return true;
};

S.finishOf = function (weaponId) {
  var f = S.d.equipFinish[weaponId];
  return (f && S.d.finishes[f] && D.FINISHES[f]) ? f : 'stock';
};

S.setFinish = function (weaponId, finishId) {
  if (!S.d.finishes[finishId]) return false;
  S.d.equipFinish[weaponId] = finishId;
  S.save();
  return true;
};

S.buyPalette = function (id) {
  var p = D.PALETTES[id], d = S.d;
  if (!p) return false;
  if (!d.palettes[id]) {
    if (p.excl || d.shards < p.cost) return false;      // earned palettes are never sold
    d.shards -= p.cost;
    d.palettes[id] = 1;
  }
  d.palette = id;
  S.save();
  return true;
};

S.setCourier = function (id) {
  if (!D.COURIERS[id]) return false;
  S.d.courier = id;
  S.save();
  return true;
};

S.masteryLevel = function (id) {
  var k = S.d.mastery[id] || 0, steps = [10, 30, 75, 150, 300], lvl = 0;
  for (var i = 0; i < steps.length; i++) if (k >= steps[i]) lvl = i + 1;
  return { kills: k, lvl: lvl, next: lvl < steps.length ? steps[lvl] : 0, prev: lvl > 0 ? steps[lvl - 1] : 0 };
};

/* ---------------------------------------------------------------- capsules */

S.buyCapsule = function () {
  var d = S.d;
  if (d.shards < D.CAPSULE_COST) return false;
  d.shards -= D.CAPSULE_COST;
  d.capsules++;
  S.save();
  return true;
};

/** Opens one capsule. Returns { id, rarity, dupe, shards } or null when none are left. */
S.openCapsule = function () {
  var d = S.d;
  if (d.capsules <= 0) return null;
  d.capsules--;
  var r = Math.random(), rar = 0, acc = 0;
  for (var i = 0; i < D.RARITY.length; i++) { acc += D.RARITY[i].odds; if (r < acc) { rar = i; break; } rar = i; }
  var pool = [];
  for (var k = 0; k < D.FINISH_IDS.length; k++) {
    var f = D.FINISHES[D.FINISH_IDS[k]];
    if (f.rarity === rar && f.id !== 'stock' && !f.excl) pool.push(f.id);
  }
  // prefer something new within the rolled rarity
  var fresh = pool.filter(function (id) { return !d.finishes[id]; });
  var id = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh.length : pool.length))];
  var res = { id: id, rarity: rar, dupe: false, shards: 0 };
  if (d.finishes[id]) { res.dupe = true; res.shards = D.RARITY[rar].dupe; d.shards += res.shards; }
  else d.finishes[id] = 1;
  S.save();
  return res;
};

/* ------------------------------------------------------- daily + login loop */

S.refreshDaily = function () {
  var d = S.d, t = today(), ok = d.daily.list.length > 0;
  for (var q = 0; q < d.daily.list.length; q++) if (!d.daily.list[q] || !S.missionDef(d.daily.list[q].id)) ok = false;
  if (d.daily.date === t && ok) return;
  // deterministic pick per day so reopening the game does not reshuffle
  var seed = dayNumber(t) * 2654435761 >>> 0, pool = D.MISSIONS.slice(), list = [], types = {};
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  var guard = 0;
  while (list.length < 3 && pool.length && guard++ < 100) {
    var i = Math.floor(rnd() * pool.length), m = pool.splice(i, 1)[0];
    if (types[m.type]) continue;
    types[m.type] = 1;
    list.push({ id: m.id, prog: 0, claimed: false });
  }
  d.daily = { date: t, list: list, bonus: false };
  S.save();
};

S.missionDef = function (id) {
  for (var i = 0; i < D.MISSIONS.length; i++) if (D.MISSIONS[i].id === id) return D.MISSIONS[i];
  return null;
};

/** Number of rewards waiting to be claimed (missions). */
S.claimable = function () {
  var d = S.d, n = 0;
  for (var i = 0; i < d.daily.list.length; i++) {
    var m = d.daily.list[i], def = S.missionDef(m.id);
    if (def && !m.claimed && m.prog >= def.goal) n++;
  }
  if (S.allMissionsClaimed() && !d.daily.bonus) n++;
  return n;
};

S.allMissionsClaimed = function () {
  var l = S.d.daily.list;
  if (!l.length) return false;
  for (var i = 0; i < l.length; i++) if (!l[i].claimed) return false;
  return true;
};

S.claimMission = function (i) {
  var d = S.d, m = d.daily.list[i];
  if (!m) return null;
  var def = S.missionDef(m.id);
  if (!def || m.claimed || m.prog < def.goal) return null;
  m.claimed = true;
  var ups = S.grant({ shards: def.shards, xp: def.xp });
  S.save();
  return { shards: def.shards, xp: def.xp, ups: ups };
};

S.claimDailyBonus = function () {
  var d = S.d;
  if (!S.allMissionsClaimed() || d.daily.bonus) return null;
  d.daily.bonus = true;
  S.grant({ capsules: 1 });
  S.save();
  return { capsules: 1 };
};

/**
 * Login calendar state: { day (0..6), canClaim }. A missed day costs nothing: the calendar goes on where it stopped.
 */
S.loginState = function () {
  var l = S.d.login, can = l.claimed !== today();
  return { day: can && l.claimed ? (l.day + 1) % 7 : (can ? 0 : l.day), canClaim: can };
};

S.claimLogin = function () {
  var st = S.loginState(), d = S.d;
  if (!st.canClaim) return null;
  var rw = D.DAILY_LOGIN[st.day];
  d.login.day = st.day;
  d.login.claimed = today();
  S.grant(rw);
  S.save();
  return rw;
};

/* ------------------------------------------------------- season + story */

/** { tier (reached), into, per, claimed, claimable, max } */
S.seasonState = function () {
  var s = S.d.season, per = D.SEASON.per, n = D.SEASON.tiers.length;
  var tier = Math.min(n, Math.floor(s.xp / per));
  return { tier: tier, into: tier >= n ? per : s.xp - tier * per, per: per, claimed: s.claimed, claimable: Math.max(0, tier - s.claimed), max: n };
};

/** Collect the next waiting page of the Foldfire Book. Returns { tier, reward } or null. */
S.claimSeason = function () {
  var st = S.seasonState(), d = S.d;
  if (st.claimable <= 0) return null;
  var idx = d.season.claimed, rw = D.SEASON.tiers[idx];
  d.season.claimed = idx + 1;
  S.grant(rw);
  S.save();
  return { tier: idx + 1, reward: rw };
};

S.storySeen = function () { S.d.story.seen = 1; S.save(); };

/* ------------------------------------------------------------ match results */

/**
 * res: { mode, ranked, won, roundsWon, roundsLost, kills, deaths, headshots, damage,
 *        bySlot: {primary,secondary,melee,utility}, byWeapon: {id: n}, utilityUsed, flawless }
 * Returns a breakdown for the results screen.
 */
S.applyMatch = function (res) {
  var d = S.d, t = today();
  var out = { xpParts: [], xp: 0, shards: 0, ratingBefore: d.rating, ratingAfter: d.rating, ups: [], lvlBefore: d.lvl, xpBefore: d.xp, firstWin: false, streak: 0, missions: [] };

  function xp(label, v) { if (v > 0) { out.xpParts.push([label, Math.round(v)]); out.xp += Math.round(v); } }
  xp('Match played', res.quit ? 0 : 60);
  xp('Rounds won', res.roundsWon * 25);
  xp('Rivals folded', res.kills * 18);
  xp('Hits to the mask', res.headshots * 8);
  if (res.won) xp('Duel won', 120);
  xp('Honours', res.medalXp || 0);
  // whoever did better than he usually does is told so and gets a little for it, defeat or not
  var c = res.coach, u = c && !res.quit && c.shots >= 5 ? Diary.usual(res.desk ? 'mouse' : 'touch') : null;
  if (c && !res.quit) out.skill = { acc: c.acc, hit: c.hit, shots: c.shots, was: u };
  if (u && c.acc > u.acc + 0.02) xp('Better aim than usual', 25);
  if (u && u.hit > 0 && c.hit >= 0 && c.hit < u.hit * 0.9) xp('Quicker to the first hit', 25);
  if (res.mode === 'arcade' && res.won && d.arcade.date !== t) { xp('First win in Today\'s Twist', 150); d.arcade.date = t; }
  var mid, nMedals = 0;
  for (mid in (res.medals || {})) {
    if (!D.MEDALS[mid]) continue;
    d.medals[mid] = (d.medals[mid] || 0) + res.medals[mid];
    nMedals += res.medals[mid];
  }
  d.shardsTaken += res.shards || 0;
  // story duels: the first win over each rival pays out and opens the next fold
  if (res.story >= 0 && D.STORY[res.story]) {
    out.story = { index: res.story, first: false, reward: null, finale: false };
    if (res.won && res.story === d.story.done) {
      d.story.done++; d.story.lost = 0;
      out.story.first = true;
      out.story.reward = D.STORY[res.story].reward;
      out.story.finale = d.story.done >= D.STORY.length;
      S.grant(out.story.reward);
    } else if (res.story === d.story.done && res.roundsLost > res.roundsWon) d.story.lost = Math.min(99, d.story.lost + 1);       // his rival holds back a little next time, see Match.makeRoster()
  }
  if (res.won && d.firstWin !== t) { xp('First win of the day', 200); d.firstWin = t; out.firstWin = true; }

  d.matches++;
  d.kills += res.kills; d.deaths += res.deaths; d.headshots += res.headshots;
  if (res.won) d.wins++;
  if (!(res.story >= 0)) {       // a story rival is meant to be tried again: it never breaks a win streak
    if (res.won) { d.streak++; if (d.streak > d.bestStreak) d.bestStreak = d.streak; }
    else d.streak = 0;
  }
  out.streak = d.streak;

  var sh = 30 + res.roundsWon * 8 + res.kills * 4 + (res.won ? 50 : 0);
  if (res.won && d.streak > 1) sh = Math.round(sh * (1 + Math.min(5, d.streak - 1) * 0.1));
  out.shards = sh;
  d.shards += sh;

  if (res.ranked) {
    // A clear result moves the renown further than a narrow one, and the third win in a row and those after it bring more: whoever is too good
    // for his rivals soon meets better ones (see Match.makeRoster). Where they are his equals an average win brings as much as an average
    // defeat costs, so the ladder comes to rest where he wins every other duel. The first tally forgives defeats; leaving counts as a clear one.
    var lead = res.quit ? 1 : (res.roundsWon - res.roundsLost) / (D.MODES[res.mode] || D.MODES.duel).target, delta;
    lead = Math.min(1, lead * lead);
    if (res.won) delta = 10 + 26 * lead + 9 * Math.max(0, Math.min(5, d.streak - 2));
    else delta = d.rating < 300 ? Math.min(4, res.quit ? 0 : res.roundsWon) - 6 : -(14 + D.tierOf(d.rating).index / 2 + 10 * lead);
    d.rating = Math.max(0, d.rating + Math.round(delta));
    if (d.rating > d.peak) d.peak = d.rating;
    out.ratingAfter = d.rating;
  }

  // weapon mastery
  for (var id in res.byWeapon) {
    if (D.WEAPONS[id]) d.mastery[id] = (d.mastery[id] || 0) + res.byWeapon[id];
  }

  errands(res, nMedals, res.won ? 1 : 0, 1, res.roundsWon, out);

  out.ups = S.addXp(out.xp);
  out.lvlAfter = d.lvl; out.xpAfter = d.xp;
  if (d.tutorial < 2) d.tutorial++;
  S.save();
  return out;
};

/** What a match has done for the errands of the day. */
function errands(res, nMedals, wins, matches, rounds, out) {
  var d = S.d, i, m, def, before, stat = {
    wins: wins, matches: matches, rounds: rounds, kills: res.kills, headshots: res.headshots, damage: Math.round(res.damage),
    kills_primary: res.bySlot.primary || 0, kills_secondary: res.bySlot.secondary || 0, kills_melee: res.bySlot.melee || 0,
    utility: res.utilityUsed || 0, flawless: res.flawless || 0, shards: res.shards || 0, medals: nMedals
  };
  S.refreshDaily();
  for (i = 0; i < d.daily.list.length; i++) {
    m = d.daily.list[i]; def = S.missionDef(m.id);
    if (!def || m.claimed) continue;
    before = m.prog;
    m.prog = Math.min(def.goal, m.prog + (stat[def.type] || 0));
    if (m.prog !== before) out.missions.push({ def: def, before: before, after: m.prog, done: m.prog >= def.goal });
  }
}

/* ------------------------------------------------------------ the Crossing */

/** The run that waits, or null. */
S.run = function () { return C.unpack(S.d.crossing.run); };

/** Stores the run after every decision and every outcome. */
S.keepRun = function (run) { if (S.d) { S.d.crossing.run = C.pack(run); S.save(); } };

/** A fold is in the player's hands: from now on it stands in the book of folds. */
S.sawFold = function (id) { var c = S.d && S.d.crossing; if (c) c.seen[id] = (c.seen[id] || 0) + 1; };

/** Wind level of the Wind of the Day, the same for everybody. */
S.dayWind = function () { return 1 + S.dayNumber() % 5; };

/** The best score of today, and how often he set out today. */
S.dayRecord = function () { var c = S.d.crossing, on = c.day === S.dayNumber(); return { score: on ? c.dayScore : 0, stage: on ? c.dayStage : 0, tries: on ? c.dayTries : 0 }; };

/** A new run is about to begin; daily: in the Wind of the Day. The seed of a free run comes from chance. */
S.beginRun = function (daily) {
  var c = S.d.crossing, day = S.dayNumber(), run;
  run = C.begin({ seed: daily ? C.daySeed(day) : Math.floor(Math.random() * 4294967296) | 0, wind: daily ? S.dayWind() : c.pick, day: daily ? day : 0, primary: S.d.loadout.primary });
  if (daily) { if (c.day !== day) { c.day = day; c.dayScore = c.dayStage = c.dayTries = 0; } c.dayTries++; }
  c.runs++;
  S.keepRun(run);
  return run;
};

/** Wages of the stages won since the last time they were paid. Returns how many wardens were among them. */
function wages(run, out) {
  for (var st = (run.paid || 0) + 1, gate = 0; st <= run.best; st++) {
    out.xp += 40 + 12 * st + (st % C.ACT === 0 ? 60 : 0); out.shards += 8 + 3 * st;
    if (st % C.ACT === 0) gate++;
  }
  run.paid = Math.max(run.paid || 0, run.best);
  out.xp = Math.round(out.xp * (1 + 0.05 * run.wind));
  return gate;
}

/** The player lays the stored run down for good: how far he came still counts and is paid. */
S.dropRun = function () {
  var c = S.d.crossing, run = S.run(), out = { xp: 0, shards: 0, ups: [] };
  if (run) {
    wages(run, out); S.d.shards += out.shards; if (out.xp) out.ups = S.addXp(out.xp);
    c.best = Math.max(c.best, run.best); c.score = Math.max(c.score, run.score);
    if (run.day && run.day === c.day && run.score > c.dayScore) { c.dayScore = run.score; c.dayStage = run.best; }
  }
  c.run = ''; S.save();
  return out;
};

/** A run that was over while the game was closed or broke off before its reward was booked: now it is. Returns what applyCrossing says, or null. */
S.settleRun = function () {
  var run = S.d && C.unpack(S.d.crossing.run, true);
  if (!run) return null;
  return S.applyCrossing({ kills: 0, headshots: 0, damage: 0, bySlot: {}, byWeapon: {}, medals: {}, medalXp: 0, crossing: { run: run, over: true, won: !!run.won, paper: 0 } });
};

/**
 * After every court of a run, also when the player leaves in the middle: stages won since the last time are paid at once. When the run is
 * over the records are kept. res as in applyMatch, res.crossing = { run, over, won, paper: soldiers among the defeats }.
 */
S.applyCrossing = function (res) {
  var d = S.d, c = d.crossing, k = res.crossing, run = k.run, out = { xp: 0, shards: 0, ups: [], missions: [], lvlBefore: d.lvl, xpBefore: d.xp, wind: 0, record: false, fastest: false, arm: false, day: false }, mid, n = 0, id, paper = k.paper || 0, first = run.paid || 0, gate = wages(run, out);
  out.xp += Math.min(120, (k.medals === undefined ? res.medalXp : k.medals) || 0);          // only those of stages that are over: nobody earns the same ones twice
  if (k.won) { out.xp += 150; out.shards += 80 + 10 * run.wind; }
  for (mid in (res.medals || {})) if (D.MEDALS[mid]) { d.medals[mid] = (d.medals[mid] || 0) + res.medals[mid]; n += res.medals[mid]; }
  d.shardsTaken += res.shards || 0;
  d.kills += Math.max(0, res.kills - paper); d.headshots += res.headshots;
  for (id in res.byWeapon) if (D.WEAPONS[id]) d.mastery[id] = (d.mastery[id] || 0) + Math.min(14, Math.ceil(res.byWeapon[id] / 2));        // paper soldiers of a vigil never end
  errands(res, n, gate, k.over ? 1 : 0, run.best - first, out);
  if (k.over) {
    d.matches++;
    if (!k.won) d.deaths++; else { d.wins++; c.wins++; }
    if (k.won && !run.day && run.wind >= c.wind && c.wind < C.LEVELS) { c.wind = run.wind + 1; c.pick = c.wind; out.wind = c.wind; }
    if (run.best > c.best) { c.best = run.best; out.record = true; }
    if (run.score > c.score) { out.record = c.score > 0; c.score = run.score; }
    if (k.won && (!c.fast || run.time < c.fast)) { out.fastest = c.fast > 0; c.fast = Math.max(1, Math.round(run.time)); }
    if (k.won && run.primary && run.wind + 1 > (c.arms[run.primary] || 0)) { c.arms[run.primary] = run.wind + 1; out.arm = true; }
    if (run.day && run.day === c.day && run.score > c.dayScore) { out.day = c.dayScore > 0; c.dayScore = run.score; c.dayStage = run.best; }
    run.booked = 1; c.run = '';
  } else c.run = C.pack(run);
  d.shards += out.shards;
  out.ups = S.addXp(out.xp);
  out.lvlAfter = d.lvl; out.xpAfter = d.xp;
  if (d.tutorial < 2) d.tutorial = 2;
  run.xp = (run.xp || 0) + out.xp; run.dust = (run.dust || 0) + out.shards;
  S.save();
  return out;
};

S.today = today;
/** Days since 1970 in local time: what the daily rotations key on. */
S.dayNumber = function () { return dayNumber(today()); };

module.exports = S;
