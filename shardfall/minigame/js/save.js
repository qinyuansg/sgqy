'use strict';
/**
 * Player profile: persistence (wx storage) + all progression rules
 * (XP, levels, currencies, unlocks, daily missions, login streak, capsules, rating).
 */
var P = require('./platform');
var D = require('./data');

var KEY = 'shardfall_save_v1';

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
    name: 'Striker' + (1000 + Math.floor(Math.random() * 9000)),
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
    mode: 'duel', ranked: true,
    daily: { date: '', list: [], bonus: false },
    login: { last: '', day: 0, claimed: '' },
    firstWin: '',
    tutorial: 0,
    story: { done: 0, seen: 0 },          // Wardens beaten so far, prologue watched
    season: { xp: 0, claimed: 0 },        // Season Road progress and tiers collected
    medals: {},                           // lifetime medal counts
    arcade: { date: '' },                 // last day the Arcade win bonus was paid
    shardsTaken: 0,
    settings: { sens: 0.5, autoFire: true, aimAssist: true, sfx: 0.8, music: 0.5, haptics: true, quality: -1, lang: '' }
  };
}

function merge(base, extra) {
  for (var k in extra) {
    if (!Object.prototype.hasOwnProperty.call(extra, k)) continue;
    var v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], v);
    else if (v !== undefined && v !== null) base[k] = v;
  }
  return base;
}

S.load = function () {
  var d = defaults();
  var raw = P.storageGet(KEY);
  if (raw) {
    try { merge(d, JSON.parse(raw)); } catch (e) { /* corrupted save: start fresh */ }
  }
  // sanity: make sure the loadout only references owned, existing weapons
  for (var i = 0; i < D.SLOTS.length; i++) {
    var slot = D.SLOTS[i], id = d.loadout[slot];
    if (!D.WEAPONS[id] || D.WEAPONS[id].slot !== slot || !d.owned[id]) d.loadout[slot] = defaults().loadout[slot];
  }
  if (!D.PALETTES[d.palette]) d.palette = 'glacier';
  if (!D.MODES[d.mode] || D.MODES[d.mode].special) d.mode = 'duel';
  d.story.done = Math.max(0, Math.min(D.STORY.length, Math.floor(d.story.done) || 0));
  d.season.xp = Math.max(0, Math.floor(d.season.xp) || 0);
  d.season.claimed = Math.max(0, Math.min(D.SEASON.tiers.length, Math.floor(d.season.claimed) || 0));
  d.lvl = Math.max(1, Math.floor(d.lvl) || 1);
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
  S.save();
};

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
  d.season.xp += n;            // every bit of XP also moves the Season Road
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
  var d = S.d, t = today();
  if (d.daily.date === t && d.daily.list.length) return;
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

/** Login calendar state: { day (0..6), canClaim } */
S.loginState = function () {
  var d = S.d, t = today();
  var can = d.login.claimed !== t;
  var day = d.login.day;
  if (can) {
    var gap = dayNumber(t) - dayNumber(d.login.claimed);
    if (d.login.claimed && gap > 1) day = 0;           // streak broken
    else if (d.login.claimed) day = (d.login.day + 1) % 7;
    else day = 0;
  }
  return { day: day, canClaim: can };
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

/** Collect the next waiting Season Road tier. Returns { tier, reward } or null. */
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
  xp('Eliminations', res.kills * 18);
  xp('Headshots', res.headshots * 8);
  if (res.won) xp('Victory', 120);
  xp('Medals', res.medalXp || 0);
  if (res.mode === 'arcade' && res.won && d.arcade.date !== t) { xp('Arcade win of the day', 150); d.arcade.date = t; }
  var mid, nMedals = 0;
  for (mid in (res.medals || {})) {
    if (!D.MEDALS[mid]) continue;
    d.medals[mid] = (d.medals[mid] || 0) + res.medals[mid];
    nMedals += res.medals[mid];
  }
  d.shardsTaken += res.shards || 0;
  // story duels: the first win over each Warden pays out and opens the next chapter
  if (res.story >= 0 && D.STORY[res.story]) {
    out.story = { index: res.story, first: false, reward: null, finale: false };
    if (res.won && res.story === d.story.done) {
      d.story.done++;
      out.story.first = true;
      out.story.reward = D.STORY[res.story].reward;
      out.story.finale = d.story.done >= D.STORY.length;
      S.grant(out.story.reward);
    }
  }
  if (res.won && d.firstWin !== t) { xp('First win of the day', 200); d.firstWin = t; out.firstWin = true; }

  d.matches++;
  d.kills += res.kills; d.deaths += res.deaths; d.headshots += res.headshots;
  if (res.won) d.wins++;
  if (!(res.story >= 0)) {       // a Warden is meant to be retried: it never breaks a win streak
    if (res.won) { d.streak++; if (d.streak > d.bestStreak) d.bestStreak = d.streak; }
    else d.streak = 0;
  }
  out.streak = d.streak;

  var sh = 30 + res.roundsWon * 8 + res.kills * 4 + (res.won ? 50 : 0);
  if (res.won && d.streak > 1) sh = Math.round(sh * (1 + Math.min(5, d.streak - 1) * 0.1));
  out.shards = sh;
  d.shards += sh;

  if (res.ranked) {
    var tier = D.tierOf(d.rating).index, delta;
    if (res.won) delta = 26 + Math.min(5, d.streak) * 2 + (res.roundsLost === 0 ? 4 : 0);
    else delta = -(d.rating < 300 ? 6 : 12 + tier * 2) + Math.min(6, res.roundsWon);
    d.rating = Math.max(0, d.rating + delta);
    if (d.rating > d.peak) d.peak = d.rating;
    out.ratingAfter = d.rating;
  }

  // weapon mastery
  for (var id in res.byWeapon) {
    if (D.WEAPONS[id]) d.mastery[id] = (d.mastery[id] || 0) + res.byWeapon[id];
  }

  // daily missions
  S.refreshDaily();
  var stat = {
    wins: res.won ? 1 : 0, matches: 1, rounds: res.roundsWon, kills: res.kills, headshots: res.headshots, damage: Math.round(res.damage),
    kills_primary: res.bySlot.primary || 0, kills_secondary: res.bySlot.secondary || 0, kills_melee: res.bySlot.melee || 0,
    utility: res.utilityUsed || 0, flawless: res.flawless || 0, shards: res.shards || 0, medals: nMedals
  };
  for (var i = 0; i < d.daily.list.length; i++) {
    var m = d.daily.list[i], def = S.missionDef(m.id);
    if (!def || m.claimed) continue;
    var before = m.prog;
    m.prog = Math.min(def.goal, m.prog + (stat[def.type] || 0));
    if (m.prog !== before) out.missions.push({ def: def, before: before, after: m.prog, done: m.prog >= def.goal });
  }

  out.ups = S.addXp(out.xp);
  out.lvlAfter = d.lvl; out.xpAfter = d.xp;
  if (d.tutorial < 2) d.tutorial++;
  S.save();
  return out;
};

S.today = today;
/** Days since 1970 in local time: what the daily rotations key on. */
S.dayNumber = function () { return dayNumber(today()); };

module.exports = S;
