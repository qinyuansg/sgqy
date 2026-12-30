'use strict';
/**
 * The Crossing: one run of nine stages over three courts. This file is the run itself, without any picture or sound: which
 * roads there are, who waits at the end of them, what one takes along. The fights are led by trek.js, the folds live in
 * folds.js, the screens in screens4.js.
 *
 * A run is plain data (see begin()), so it can be stored after every decision and taken up again on another day. Everything
 * that is left to chance comes out of run.rs, one number that travels with it: nobody gets better cards by starting again,
 * and on the same day everybody walks the same roads in the Wind of the Day.
 *
 *   step 'fold'  three cards are on the table (run.cards)       step 'road'  the way forks (run.roads)
 *   step 'fight' the stage run.at waits or is being fought      step 'end'   it is over (run.won)
 */
var D = require('./data');
var F = require('./folds');

var STAGES = 9, ACT = 3, LEVELS = 12;
/** The kinds of stages. from = first stage at which a road can lead there, w = how often. */
var KINDS = {
  duel: { glyph: '决', name: ['对决', 'Duel'], text: ['折起一名对手', 'Fold one rival'], from: 2, w: 3 },
  host: { glyph: '兵', name: ['纸兵', 'Paper Host'], text: ['折起整队纸兵', 'Fold the whole host of paper'], from: 1, w: 4 },
  pair: { glyph: '双', name: ['双影', 'Two at Once'], text: ['同时应付两名对手', 'Two rivals at the same time'], from: 3, w: 2.4 },
  vigil: { glyph: '灯', name: ['守灯', 'Vigil'], text: ['守在灯边，等它烧完', 'Stay by the lamp until it has burnt down'], from: 2, w: 2.6 },
  flock: { glyph: '鹤', name: ['逐鹤', 'Crane Chase'], text: ['抢在对手之前，得到三只金鹤', 'Take three golden cranes before your rival does'], from: 2, w: 2 },
  elite: { glyph: '强', name: ['劲敌', 'Strong Hand'], text: ['他也会折法', 'This one knows folds too'], from: 4, w: 2.2 },
  warden: { glyph: '关', name: ['守关者', 'Warden'], text: ['过了这一关，才有下一程', 'Past this one lies the next court'], from: 99, w: 0 }
};
/** What a road pays besides rest. */
var REWARDS = {
  fold: { name: ['折法', 'Fold'] },                                              // of one school
  deep: { glyph: '深', name: ['加深', 'Deepen'], text: ['把一道折法加深一层', 'Take one of your folds one step deeper'] },
  gild: { glyph: '金', name: ['金折', 'Gilded Fold'], text: ['三道深一层的折法，任选其一', 'Choose among three folds, each one step deeper'] },
  arms: { glyph: '器', name: ['借兵器', 'Borrowed Arms'], text: ['借一件兵器走完全程，伤害 +18%', 'Borrow a weapon for this run, 18% more damage'] },
  tea: { glyph: '茶', name: ['一盏茶', 'Tea'], text: ['气力全满，上限 +12', 'Full health, and 12 more to the limit'] },
  pact: { glyph: '契', name: ['契', 'Pact'], text: ['得到很多，也付出一些', 'It gives much and asks for something'] }
};
/** What lies over a stage; see omens.js. */
var OMENS = {
  sand: { glyph: '沙', name: ['沙暴', 'Sandstorm'], text: ['十步以外看不见人', 'Nobody sees further than ten paces'] },
  eclipse: { glyph: '蚀', name: ['日蚀', 'Eclipse'], text: ['天地成墨，打中面具更痛', 'The world turns to ink; hits on the mask hurt more'] },
  toll: { glyph: '钟', name: ['钟鸣', 'Tolling'], text: ['钟每响一次，谁也藏不住', 'With every toll nobody stays hidden'] },
  gale: { glyph: '飙', name: ['横风', 'Crosswind'], text: ['箭矢会被吹偏', 'Darts are blown off course'] }
};
var OMEN_IDS = ['sand', 'eclipse', 'toll', 'gale'];

/** Wind levels: each adds one thing to those before it. */
var WINDS = [
  ['先认识这条路', 'Get to know the road'],
  ['对手的气力多一成', 'Rivals have a tenth more health'],
  ['每程之后歇得更少', 'You recover less between stages'],
  ['劲敌和守关者多会一道折法', 'Strong hands and wardens know one more fold'],
  ['纸兵跑得更快，也更多', 'The paper host is faster, and larger'],
  ['每一段路的头一程都有天象', 'An omen lies over the first stage of every court'],
  ['少一次重折', 'One refold less'],
  ['对手出手更重', 'Rivals hit harder'],
  ['守关者会多撑一章', 'Wardens hold out for one more chapter'],
  ['三选一变成二选一', 'Two cards instead of three'],
  ['对手的气力再多一成半', 'Another sixth more health for rivals'],
  ['每个对手都会一道折法', 'Every rival knows a fold'],
  ['没有重折', 'No refolds at all']
];

/* ------------------------------------------------------------------ chance */

/** The next number of the run, 0 <= n < 1. */
function roll(run) {
  var t = run.rs = (run.rs + 0x6D2B79F5) | 0;
  t = Math.imul ? Math.imul(t ^ (t >>> 15), 1 | t) : ((t ^ (t >>> 15)) * (1 | t)) | 0;
  t = (t + (Math.imul ? Math.imul(t ^ (t >>> 7), 61 | t) : ((t ^ (t >>> 7)) * (61 | t)) | 0)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function dice(run) { return function () { return roll(run); }; }
function pick(run, list) { return list[Math.floor(roll(run) * list.length)]; }
function between(run, lo, hi) { return lo + (hi - lo) * roll(run); }
/** One key of `table`, chances after `weight(key)`. */
function lot(run, keys, weight) {
  var i, sum = 0, r;
  for (i = 0; i < keys.length; i++) sum += weight(keys[i]);
  r = roll(run) * sum;
  for (i = 0; i < keys.length - 1; i++) if ((r -= weight(keys[i])) < 0) return keys[i];
  return keys[keys.length - 1];
}
function shuffle(run, list) {
  var i, j, t;
  for (i = list.length - 1; i > 0; i--) { j = Math.floor(roll(run) * (i + 1)); t = list[i]; list[i] = list[j]; list[j] = t; }
  return list;
}

/* --------------------------------------------------------------------- run */

/**
 * A new run. o: { seed, wind 0..12, day (number of the day for the Wind of the Day, else 0), primary: weapon taken along }
 */
function begin(o) {
  var run = {
    v: 1, seed: o.seed | 0, rs: o.seed | 0, wind: Math.max(0, Math.min(LEVELS, o.wind | 0)), day: o.day | 0,
    stage: 1,                                          // the stage that is next or being fought, 1 .. 9
    step: 'fold', maps: null, at: null, cards: null, roads: null, extra: 0,      // extra: cards still to be drawn after this one
    lv: {}, hp: -1, tea: 0, refolds: 2, arms: {}, primary: o.primary || '',
    score: 0, time: 0, kills: 0, heads: 0, hurt: 0, spent: 0, best: 0, paid: 0, won: false, names: {}
  };
  run.maps = shuffle(run, D.MAP_IDS.slice()).slice(0, STAGES / ACT);
  while (run.maps.length < STAGES / ACT) run.maps.push(run.maps[0]);
  run.refolds = Math.max(0, 2 - (run.wind >= 6 ? 1 : 0) - (run.wind >= 12 ? 1 : 0));
  run.at = { kind: 'host', reward: 'fold', school: '', omen: run.wind >= 5 ? omen(run) : '' };
  run.hp = limit(run);
  draw(run, '', 0);
  run.gift = 1;                                        // the cards on the table are the parting gift: afterwards the first stage begins
  return run;
}

function omen(run) { return pick(run, OMEN_IDS); }
function mapOf(run, stage) { return run.maps[Math.min(run.maps.length - 1, Math.floor(((stage || run.stage) - 1) / ACT))]; }
/** Full health of the courier on this run. */
function limit(run) { return Math.round((D.MAX_HP + run.tea + F.val('crease', run.lv.crease)) * (run.lv.thin ? 0.6 : 1)); }

/* ------------------------------------------------------------------- cards */

/** Three cards are laid out. deep: each one step deeper. */
function draw(run, school, deep) {
  run.cards = F.offer(run.lv, school, dice(run), { deep: (deep ? 1 : 0) + (run.lv.fast ? 1 : 0), n: run.wind >= 9 ? 2 : 3, luck: run.wind * 0.004 });
  run.step = 'fold';
}

/** Cards of the reward of the stage that has just been won. */
function pay(run) {
  var a = run.at, have = [], id, n = run.wind >= 9 ? 2 : 3, pool, i;
  if (a.reward === 'deep') {
    for (id in run.lv) if (F.FOLDS[id] && run.lv[id] < 3) have.push(id);
    if (have.length) {
      run.cards = shuffle(run, have).slice(0, n).map(function (f) { return { id: f, was: run.lv[f], lv: Math.min(3, run.lv[f] + (run.lv.fast ? 2 : 1)), gold: true }; });
      run.step = 'fold';
      return;
    }
  } else if (a.reward === 'arms') {
    pool = D.WEAPON_IDS.filter(function (w) { var d = D.WEAPONS[w]; return d.slot !== 'utility' && run.arms[d.slot] !== w && w !== run.primary; });
    shuffle(run, pool).sort(function (x, y) { return (D.WEAPONS[x].slot === 'primary' ? 0 : 1) - (D.WEAPONS[y].slot === 'primary' ? 0 : 1); });
    run.cards = pool.slice(0, Math.max(1, n - 1)).concat(pool.filter(function (w) { return D.WEAPONS[w].slot !== 'primary'; }).slice(0, 1)).map(function (w) { return { arm: w }; });
    run.step = 'fold';
    return;
  } else if (a.reward === 'tea') {
    run.tea += 12; run.hp = limit(run); run.poured = 1;
    fork(run);
    return;
  } else if (a.reward === 'pact') {
    pool = shuffle(run, F.PACT_IDS.filter(function (p) { return !run.lv[p] && !(p === 'greed' && run.refolds < 1) && !(p === 'fast' && run.stage > 7); }));
    if (pool.length) { run.cards = pool.slice(0, 2).map(function (p) { return { id: p, was: 0, lv: 1 }; }).concat([{ none: 1 }]); run.step = 'fold'; return; }
  }
  for (i = 0; i < 1; i++) draw(run, a.reward === 'fold' ? a.school : '', a.reward === 'gild');
}

/** The courier takes card i. */
function take(run, i) {
  var c = run.cards && run.cards[i], was, k;
  if (!c || run.step !== 'fold') return null;
  was = limit(run);
  if (c.arm) { run.arms[D.WEAPONS[c.arm].slot] = c.arm; }
  else if (c.id) {
    run.lv[c.id] = c.lv;
    if (c.id === 'greed') { run.refolds = Math.max(0, run.refolds - 1); run.extra += 2; }
    k = limit(run) - was;
    if (run.hp > 0 && k) run.hp = k > 0 ? run.hp + k : Math.max(1, Math.round(run.hp * limit(run) / was));
  }
  if (run.extra > 0) { run.extra--; draw(run, '', 0); return c; }
  if (run.gift) { run.gift = 0; run.cards = null; run.step = 'fight'; run.hp = limit(run); return c; }
  fork(run);
  return c;
}

/* ------------------------------------------------------------------- roads */

/** The stage is won: score, rest, reward. res: { hp, time, kills, heads, hurt, clean, medals (points) } */
function clear(run, res) {
  var par = 32 + run.stage * 2, rest = (run.wind >= 2 ? 24 : 40) * (run.lv.fast ? 0 : 1), warden = run.at.kind === 'warden', p;
  run.kills += res.kills | 0; run.heads += res.heads | 0; run.hurt += Math.round(res.hurt || 0); run.time += res.time || 0;
  p = { stage: 100 * run.stage, quick: Math.round(Math.max(0, par - res.time) * 6), clean: res.clean ? 150 : 0, style: res.medals | 0, warden: warden ? 400 : 0 };
  p.sum = Math.round((p.stage + p.quick + p.clean + p.style + p.warden) * (1 + 0.15 * run.wind));
  run.score += p.sum; run.last = p;
  run.best = run.stage;
  run.hp = Math.min(limit(run), Math.max(1, Math.round(res.hp)) + (warden && !run.lv.fast ? limit(run) : rest));
  if (run.stage >= STAGES) { run.score += Math.round(Math.max(0, 600 - run.time) * 2 * (1 + 0.15 * run.wind)) + run.refolds * 200; run.step = 'end'; run.won = true; return p; }
  pay(run);
  return p;
}

/** The courier was folded for good. */
function fall(run, res) {
  run.kills += res.kills | 0; run.heads += res.heads | 0; run.time += res.time || 0; run.score += res.medals | 0;
  run.step = 'end'; run.won = false;
}

/** The way forks: two or three roads to the next stage. */
function fork(run) {
  var next = run.stage + 1, warden = next % ACT === 0, n = warden ? 2 : (run.wind >= 9 ? 2 : 3), out = [], used = {}, paid = {}, i, kinds, k, r, w, act = (next - 1) / ACT | 0;
  run.cards = null;
  if (warden) {
    // the wardens of the letter: the first act meets the first ones, the last act the last ones
    w = act === 0 ? [0, 1, 2] : (act === 1 ? [3, 4, 5] : [6, 7]);
    shuffle(run, w);
    r = shuffle(run, ['gild', 'arms', 'gild', 'pact']);
    for (i = 0; i < 2; i++) out.push({ kind: 'warden', who: w[i], reward: i ? (r[0] === 'gild' ? r[1] === 'gild' ? r[2] : r[1] : r[0]) : 'gild', school: '', omen: act === 2 && i ? 'eclipse' : '' });
  } else {
    kinds = Object.keys(KINDS).filter(function (id) { return KINDS[id].w && KINDS[id].from <= next; });
    for (i = 0; i < n; i++) {
      k = lot(run, kinds, function (id) { return used[id] ? 0.05 : KINDS[id].w * (id === run.at.kind ? 0.35 : 1); });
      used[k] = 1;
      r = reward(run, k, paid);
      r.kind = k;
      r.omen = roll(run) < 0.2 + 0.03 * run.wind + (run.stage > 4 ? 0.1 : 0) || (run.wind >= 5 && next % ACT === 1) ? omen(run) : '';
      out.push(r);
    }
  }
  if (run.lv.dark) for (i = 0; i < out.length; i++) out[i].omen = 'eclipse';
  run.roads = out; run.step = 'road';
}

/** What a road pays: schools one has begun come up more often, no two roads pay the same. */
function reward(run, kind, paid) {
  var have = F.schoolsOf(run.lv), id, key, tries = 0, elite = kind === 'elite', next = run.stage + 1;
  do {
    id = elite ? 'gild' : lot(run, ['fold', 'deep', 'arms', 'tea', 'pact'], function (r) {
      if (r === 'fold') return 6;
      if (r === 'deep') return next > 3 ? 1.6 : 0;
      if (r === 'arms') return next > 1 ? 1.1 : 0;
      if (r === 'tea') return run.hp < limit(run) * 0.5 ? 2.2 : 0.6;
      return next > 3 ? 0.9 : 0;
    });
    key = id;
    var school = '';
    if (id === 'fold') { school = lot(run, F.SCHOOL_IDS, function (s) { return have[s] ? 1.7 : 1; }); key = school; }
  } while (paid[key] && ++tries < 12);
  paid[key] = 1;
  return { kind: '', reward: id, school: school, omen: '' };
}

/** Road i is taken. */
function choose(run, i) {
  var r = run.roads && run.roads[i];
  if (!r || run.step !== 'road') return null;
  run.stage++; run.at = r; run.roads = null; run.step = 'fight'; run.poured = 0;
  return r;
}

/* ------------------------------------------------------------------- rivals */

/** How strong the other side is at a stage: 0 at the first, 1 at the last. */
function grade(run, stage) { return ((stage || run.stage) - 1) / (STAGES - 1); }

function kit(run, skill, not) {
  function one(slot) {
    var l = D.WEAPON_IDS.filter(function (w) { var d = D.WEAPONS[w]; return d.slot === slot && !(skill < 0.3 && (d.kind === 'sniper' || d.kind === 'launcher')) && w !== not; });
    return pick(run, l);
  }
  return { primary: one('primary'), secondary: one('secondary'), melee: one('melee'), utility: one('utility') };
}
/** Folds of a rival: n of them, all from the same school or its neighbour, each `lv` deep. */
var THEIRS = ['silt', 'veil', 'crust', 'ember', 'tinder', 'hearth', 'tail', 'quick', 'gust', 'fifth', 'pitch', 'cranes', 'layers', 'standin', 'crease', 'split'];
function knows(run, n, lv, wish) {
  var out = {}, l = shuffle(run, THEIRS.slice()), i;
  for (i = 0; wish && i < wish.length && n > 0; i++) if (!out[wish[i]]) { out[wish[i]] = lv; n--; }
  for (i = 0; i < l.length && n > 0; i++) if (!out[l[i]]) { out[l[i]] = lv; n--; }
  return out;
}

/** The folds that belong to each warden, in the order of the letter. */
var WARDEN = [
  { folds: ['tail', 'layers'], calls: 'host', omen: '', does: ['手快，会唤纸兵', 'Quick hands, and calls for paper soldiers'] },
  { folds: ['ember', 'silt'], calls: '', omen: 'sand', does: ['唤来沙暴，火藏在沙里', 'Raises a sandstorm and hides fire in it'] },
  { folds: ['cranes', 'veil'], calls: '', omen: 'eclipse', does: ['吹熄太阳，放出纸鹤', 'Puts out the sun and lets cranes fly'] },
  { folds: ['silt', 'stance'], calls: 'host', omen: '', k: 0.9, does: ['落子无声，纸兵合围', 'Stands still while paper soldiers close in'] },
  { folds: ['tail', 'gust', 'skim'], calls: '', omen: 'gale', does: ['借大风滑行，从不停步', 'Rides the gale and never stands still'] },
  { folds: ['pitch', 'standin'], calls: 'host', omen: 'eclipse', does: ['在日蚀里远射，只打面具', 'Shoots from afar in the eclipse, at the mask'] },
  { folds: ['fifth', 'resonance', 'crust'], calls: '', omen: 'toll', does: ['每第五击，便是一记钟', 'Every fifth hit rings like a bell'] },
  { folds: ['cranes', 'thousand', 'fifth'], calls: 'host', omen: 'eclipse', k: 0.7, does: ['日蚀，纸兵，千鹤齐飞', 'The eclipse, paper soldiers and a thousand cranes'] }
];

/**
 * Who waits at the present stage: { list: rivals, host: { n, atOnce, hp, pace, bows }, chapters }. Rolled from a copy of the
 * number of the run, so that the same stage always brings the same people, however often it is begun.
 */
function foes(run) {
  var me = { rs: (run.seed ^ (run.stage * 7919)) | 0 }, a = run.at, g = grade(run), w = run.wind, out = { list: [], host: null, chapters: 1 };
  var hp = (1 + (w >= 1 ? 0.1 : 0) + (w >= 10 ? 0.15 : 0)), hit = (0.46 + 0.3 * g) * (w >= 7 ? 1.18 : 1), sk = -0.14 + 0.6 * g + 0.012 * w, extra = w >= 11 ? 1 : 0;
  var n = Math.round((9 + 11 * g) * (w >= 4 ? 1.2 : 1)), names = D.BOT_NAMES;
  function rival(o) {
    var s = o.skill === undefined ? sk : o.skill, f = o.lv || (extra ? knows(me, extra, 1) : null);
    out.list.push({
      type: o.type || 'rival', name: o.name || pick(me, names), title: o.title || '', skill: s, maxHp: Math.round((o.hp || 130 + 50 * g) * hp), hitK: hit * (o.hit || 1), pace: o.pace || 1,
      lv: f, palette: o.palette || pick(me, D.PALETTE_IDS.filter(function (p) { return !D.PALETTES[p].excl; })), loadout: o.loadout || kit(me, s, ''), warden: o.type === 'warden'
    });
  }
  function host(k, atOnce, more) { return { n: Math.max(3, Math.round(n * k)), atOnce: atOnce, hp: Math.round((36 + 26 * g) * hp), pace: (0.92 + 0.12 * g) * (w >= 4 ? 1.1 : 1), hitK: hit * 0.62, bows: 0.16 + 0.2 * g, endless: !!more }; }
  switch (a.kind) {
    case 'pair': rival({ hp: 78 + 34 * g, hit: 0.72, skill: sk - 0.12 }); rival({ hp: 78 + 34 * g, hit: 0.72, skill: sk - 0.12 }); break;
    case 'host': out.host = host(1, g < 0.2 ? 3 : (g < 0.6 ? 4 : 5)); break;
    case 'vigil': out.host = host(1, g < 0.4 ? 3 : 4, true); out.need = Math.round(16 + 6 * g); break;
    case 'flock': rival({ hp: 105 + 34 * g, hit: 0.8 }); out.need = 3; break;
    case 'elite': rival({ type: 'elite', title: '', hp: 185 + 70 * g, skill: sk + 0.06, lv: knows(me, 2 + (w >= 3 ? 1 : 0), g > 0.6 ? 2 : 1) }); break;
    case 'warden':
      var c = D.STORY[a.who], k = WARDEN[a.who], act = run.stage / ACT | 0;
      rival({ type: 'warden', name: c.warden, title: c.title, palette: c.palette, loadout: c.loadout, skill: Math.max(-0.1, sk), hp: [0, 300, 370, 450][act], hit: [0, 0.9, 0.7, 0.66][act] * (k.k || 1), lv: knows(me, k.folds.length - (act < 2 ? 1 : 0) + (w >= 3 ? 1 : 0), 1, k.folds) });
      out.chapters = (act < 2 ? 2 : 3) + (w >= 8 ? 1 : 0); out.calls = k.calls; out.sky = k.omen;
      out.host = k.calls ? host(0.35, 3) : null;
      break;
    default: rival({}); break;
  }
  return out;
}

/* ----------------------------------------------------------- save and resume */

/** As text for the profile. A run that is over stays as well until its reward has been booked (S.settleRun); '' when nothing is left of it. */
function pack(run) { return run && !(run.step === 'end' && run.booked) ? JSON.stringify(run) : ''; }

/** Back from text. Anything that does not make sense is no run, and one that is over only for whoever asks for it with `over`. */
function unpack(text, over) {
  var r, id;
  if (!text) return null;
  try { r = JSON.parse(text); } catch (e) { return null; }
  if (!r || r.v !== 1 || !(r.stage >= 1 && r.stage <= STAGES) || !Array.isArray(r.maps) || !r.at || !KINDS[r.at.kind] || !r.lv || typeof r.lv !== 'object' || !r.arms) return null;
  if (!r.maps.length || (r.step === 'end') !== !!over) return null;
  for (id in COUNTS) if (typeof r[id] !== 'number' || !isFinite(r[id]) || r[id] < 0) { if (r[id] === undefined || r[id] === null) r[id] = 0; else return null; }
  for (id = 0; id < r.maps.length; id++) if (D.MAP_IDS.indexOf(r.maps[id]) < 0) return null;
  for (id in r.lv) if (!F.get(id) || !(r.lv[id] >= 1 && r.lv[id] <= 3)) return null;
  for (id in r.arms) if (!D.WEAPONS[r.arms[id]] || D.WEAPONS[r.arms[id]].slot !== id) return null;
  if (r.at.kind === 'warden' && !D.STORY[r.at.who]) return null;
  if (r.step === 'fold' ? !Array.isArray(r.cards) || !r.cards.length || !r.cards.every(known) : (r.step === 'road' ? !Array.isArray(r.roads) || !r.roads.length || !r.roads.every(road) : r.step !== 'fight' && r.step !== 'end')) return null;
  if (!(r.hp > 0)) r.hp = limit(r);
  if (!(r.wind >= 0 && r.wind <= LEVELS)) return null;
  return r;
}
var COUNTS = { refolds: 1, tea: 1, score: 1, time: 1, best: 1, paid: 1, kills: 1, heads: 1, extra: 1, spent: 1 };
function known(c) { return !!c && (c.none || (c.arm && D.WEAPONS[c.arm]) || !!F.get(c.id)); }
function road(r) { return !!r && !!KINDS[r.kind] && !!REWARDS[r.reward] && (!r.omen || !!OMENS[r.omen]) && (r.kind !== 'warden' || !!D.STORY[r.who]) && (r.reward !== 'fold' || !r.school || !!F.SCHOOLS[r.school]); }

/** The seed of a day, the same for everybody. */
function daySeed(day) { var x = (day * 2654435761) | 0; return (x ^ (x >>> 13)) | 0; }

module.exports = {
  STAGES: STAGES, ACT: ACT, LEVELS: LEVELS, KINDS: KINDS, REWARDS: REWARDS, OMENS: OMENS, OMEN_IDS: OMEN_IDS, WINDS: WINDS, WARDEN: WARDEN,
  begin: begin, take: take, clear: clear, fall: fall, choose: choose, foes: foes, limit: limit, grade: grade, mapOf: mapOf,
  pack: pack, unpack: unpack, daySeed: daySeed, roll: roll
};
