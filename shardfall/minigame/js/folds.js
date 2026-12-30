'use strict';
/**
 * The folds of the Crossing: what a courier can learn on the way. Five schools, three depths each; two folds of different
 * schools can meet in a joint fold; pacts give much and take something. This file holds words, numbers and the rules by
 * which three of them are offered. What they do in a fight is in perks.js.
 *
 * v = value per depth, shown as {n} in the text. All words are [Chinese, English], see T.of.
 */
var SCHOOLS = {
  sand: { glyph: '砂', name: ['砂', 'Sand'], col: 0xdba765, say: ['缠住他们的脚', 'It holds them by the feet'] },
  fire: { glyph: '火', name: ['火', 'Fire'], col: 0xe8663a, say: ['烧完才算完', 'Not over until it has burnt out'] },
  wind: { glyph: '风', name: ['风', 'Wind'], col: 0xb9cbb7, say: ['快的人先到', 'Whoever is quick is there first'] },
  bell: { glyph: '钟', name: ['钟', 'Bell'], col: 0xe9c983, say: ['一声比一声重', 'Each stroke heavier than the last'] },
  paper: { glyph: '纸', name: ['纸', 'Paper'], col: 0xf1e6d2, say: ['一张纸，千百种折法', 'One sheet, a thousand ways to fold it'] }
};
var SCHOOL_IDS = ['sand', 'fire', 'wind', 'bell', 'paper'];

var FOLDS = {
  /* ---- sand: slows, hides, swallows */
  silt: { school: 'sand', v: [10, 14, 18], name: ['流沙', 'Quicksand'], text: ['每一下命中都让对手慢 {n}%，最多慢一半', 'Every hit slows a rival by {n}%, down to half his pace'] },
  weight: { school: 'sand', v: [20, 32, 45], name: ['沉沙', 'Dead Weight'], text: ['被流沙缠住的对手，多受 {n}% 伤害', 'Rivals caught in sand take {n}% more'], needs: 'silt' },
  veil: { school: 'sand', v: [1.2, 1.8, 2.5], name: ['沙幕', 'Sand Veil'], text: ['滑铲扬起沙幕，对手 {n} 秒看不见你', 'A slide raises a veil: rivals lose sight of you for {n} s'] },
  crust: { school: 'sand', v: [22, 34, 48], name: ['沙甲', 'Crust'], text: ['四秒没受伤，身上结一层沙甲，挡 {n} 点', 'After 4 s unhurt a crust forms that stops {n} damage'] },
  maw: { school: 'sand', v: [18, 26, 36], name: ['沙眼', 'Sinkhole'], text: ['对手折起处塌出沙眼，吸住旁人，每秒 {n} 点', 'Where a rival folds the ground gives way: it pulls others in, {n} a second'] },
  stance: { school: 'sand', v: [16, 25, 36], name: ['站沙', 'Rooted'], text: ['站定或蹲下时，伤害 +{n}%', 'Standing still or crouching: {n}% more damage'] },
  /* ---- fire: burns, bursts, feeds */
  ember: { school: 'fire', v: [7, 10, 14], name: ['余烬', 'Ember'], text: ['命中点燃对手，三秒里每秒 {n} 点', 'Hits set rivals alight: {n} a second for 3 s'] },
  wildfire: { school: 'fire', v: [45, 65, 90], name: ['燎原', 'Wildfire'], text: ['烧着折起的对手会炸开，{n} 点，并点着旁人', 'A rival who folds while burning bursts for {n} and lights the others'], needs: 'ember' },
  tinder: { school: 'fire', v: [25, 38, 52], name: ['火舌', 'Tinder'], text: ['装填后四秒内，伤害 +{n}%', 'For 4 s after a reload: {n}% more damage'] },
  trail: { school: 'fire', v: [20, 28, 38], name: ['火径', 'Fire Path'], text: ['滑铲留下一条火路，每秒 {n} 点', 'A slide leaves a path of fire: {n} a second'] },
  flash: { school: 'fire', v: [22, 32, 44], name: ['爆燃', 'Flashpoint'], text: ['打中燃烧者的面具，再炸 {n} 点', 'A hit on the mask of a burning rival bursts for another {n}'], needs: 'ember' },
  hearth: { school: 'fire', v: [12, 18, 26], name: ['薪火', 'Hearth'], text: ['每折起一个对手，回复 {n} 气力', 'Every rival you fold gives back {n} health'] },
  /* ---- wind: speed, curving darts */
  tail: { school: 'wind', v: [8, 13, 18], name: ['顺风', 'Tailwind'], text: ['跑得快 {n}%', 'Run {n}% faster'] },
  quick: { school: 'wind', v: [10, 16, 23], name: ['疾手', 'Quick Hands'], text: ['射击和装填都快 {n}%', 'Shoot and reload {n}% faster'] },
  curve: { school: 'wind', v: [1, 2, 3], name: ['回旋', 'Curving Flight'], text: ['箭矢自己拐弯，追向对手（{n} 级）', 'Darts bend towards rivals (strength {n})'] },
  skim: { school: 'wind', v: [18, 28, 40], name: ['掠水', 'Skimming'], text: ['滑铲时、腾空时和之后一秒，伤害 +{n}%', 'Sliding, in the air and for 1 s after: {n}% more damage'] },
  gust: { school: 'wind', v: [15, 22, 30], name: ['乘势', 'Momentum'], text: ['折起对手后四秒，手脚都快 {n}%', 'For 4 s after folding a rival, hands and feet are {n}% faster'] },
  wing: { school: 'wind', v: [10, 20, 32], name: ['再起', 'Second Step'], text: ['空中还能再跳一次；腾空时少受 {n}% 伤害', 'Jump once more in mid-air; {n}% less damage while airborne'] },
  /* ---- bell: rhythm, stagger, the one shot that counts */
  fifth: { school: 'bell', v: [6, 5, 4], name: ['第五声', 'Fifth Toll'], text: ['每命中 {n} 次，钟响一声：周围 30 点，并震晕', 'Every {n}th hit a bell tolls: 30 damage around it, and a stagger'] },
  resonance: { school: 'bell', v: [25, 40, 55], name: ['余音', 'Resonance'], text: ['被震晕的对手多受 {n}% 伤害，也晕得更久', 'Staggered rivals take {n}% more, and stagger longer'] },
  pitch: { school: 'bell', v: [20, 32, 46], name: ['定音', 'True Pitch'], text: ['打中面具，伤害 +{n}%', 'Hits on the mask: {n}% more damage'] },
  longnote: { school: 'bell', v: [60, 95, 135], name: ['长鸣', 'Long Note'], text: ['静默两秒后的第一发，伤害 +{n}%', 'The first shot after 2 s of silence: {n}% more damage'] },
  dawn: { school: 'bell', v: [1.2, 1.9, 2.7], name: ['晨钟', 'Morning Bell'], text: ['每程开场钟响，对手现形，震晕 {n} 秒', 'Each stage begins with a toll: rivals are revealed and stagger for {n} s'] },
  jar: { school: 'bell', v: [1.6, 2.3, 3.1], name: ['金钟罩', 'Bell Jar'], text: ['气力低于四成时钟罩落下，{n} 秒不受伤（每程一次）', 'Below 40% health a bell drops over you: unhurt for {n} s, once a stage'] },
  /* ---- paper: cranes, doubles, layers */
  cranes: { school: 'paper', v: [0.85, 0.62, 0.44], name: ['纸鹤', 'Paper Cranes'], text: ['射击时每 {n} 秒放出一只追人的纸鹤，16 点', 'While shooting, a seeking crane leaves every {n} s, 16 damage'] },
  thousand: { school: 'paper', v: [2, 4, 6], name: ['千羽', 'Thousand Wings'], text: ['折起一个对手，飞出 {n} 只纸鹤', 'Folding a rival sends out {n} cranes'] },
  standin: { school: 'paper', v: [1, 2, 3], name: ['替身', 'Stand-in'], text: ['每程前 {n} 次受伤，由纸替身顶下', 'The first {n} hits of a stage are taken by a paper double'] },
  layers: { school: 'paper', v: [24, 36, 50], name: ['叠纸', 'Layers'], text: ['每程开始叠一层纸甲，挡 {n} 点', 'Each stage begins with a layer of paper that stops {n} damage'] },
  split: { school: 'paper', v: [22, 32, 44], name: ['裂帛', 'Torn Silk'], text: ['每发多分出一支，{n}% 伤害', 'Every shot throws off a second dart at {n}% damage'] },
  crease: { school: 'paper', v: [20, 35, 50], name: ['厚纸', 'Heavy Paper'], text: ['气力上限 +{n}', '+{n} to full health'] }
};

/** Joint folds: need one fold of each school named in `of`; offered at most once a run each. */
var DUOS = {
  devil: { of: ['fire', 'wind'], name: ['火龙卷', 'Fire Devil'], text: ['火会蹿向最近的对手，烧得也更猛', 'Flames leap to the nearest rival, and burn half as hard again'], needs: 'ember' },
  sunken: { of: ['sand', 'bell'], name: ['钟潮', 'Bell Tide'], text: ['每次钟响，把六米内的对手拖到一处', 'Each toll drags all rivals within 6 m together'], needs: 'fifth' },
  phoenix: { of: ['fire', 'paper'], name: ['火鹤', 'Firebirds'], text: ['纸鹤带火，每只多 10 点', 'Your cranes carry fire: 10 more damage each, and they set alight'], needs: 'cranes|thousand' },
  kite: { of: ['wind', 'paper'], name: ['纸鸢', 'Kite'], text: ['滑铲和腾空时，纸鹤一只接一只飞出去', 'While you slide or fly, cranes leave one after another'] },
  choir: { of: ['bell', 'paper'], name: ['和鸣', 'Choir'], text: ['每次钟响飞出两只纸鹤；纸鹤命中也算数', 'Each toll sends out two cranes, and their hits count towards the next'], needs: 'fifth' },
  glass: { of: ['sand', 'fire'], name: ['琉璃', 'Glass'], text: ['又慢又烧着的对手脆如琉璃：打中面具或近身一击 +120%', 'Slowed and burning rivals turn to glass: hits on the mask and blows deal 120% more'], needs: 'silt+ember' },
  simoom: { of: ['sand', 'wind'], name: ['沙暴', 'Simoom'], text: ['全速奔跑时身边起沙暴，四米内每秒 16 点', 'At a full run a storm goes with you: 16 a second within 4 m'] },
  knell: { of: ['fire', 'bell'], name: ['丧钟', 'Knell'], text: ['气力不到两成的对手，被火或钟碰到就折起', 'Rivals below a fifth of their health fold at the touch of fire or bell'], needs: 'ember|fifth' }
};

/** Pacts: something big for something that hurts. */
var PACTS = {
  thin: { glyph: '薄', name: ['薄衣', 'Thin Robe'], text: ['伤害 +45%', '45% more damage'], price: ['气力上限减四成', 'Full health shrinks by two fifths'] },
  fast: { glyph: '斋', name: ['苦行', 'The Fast'], text: ['往后学到的折法都深一层', 'Every fold you learn from now on is one deeper'], price: ['过程之间不再恢复', 'No rest between stages'] },
  burden: { glyph: '负', name: ['负重', 'The Burden'], text: ['少受 28% 伤害', '28% less damage taken'], price: ['跑得慢一成', 'Run a tenth slower'] },
  stake: { glyph: '注', name: ['孤注', 'All In'], text: ['射速 +35%', 'Shoot 35% faster'], price: ['装填慢四成', 'Reload 40% slower'] },
  greed: { glyph: '贪', name: ['贪纸', 'Greed'], text: ['马上得到两道折法', 'Two folds at once'], price: ['少一次重折', 'One refold less'] },
  dark: { glyph: '夜', name: ['夜行', 'Night Road'], text: ['打中面具，伤害 +60%', '60% more damage to the mask'], price: ['往后每程都是日蚀', 'Every stage from now on lies in eclipse'] }
};

var k;
for (k in FOLDS) { FOLDS[k].id = k; FOLDS[k].glyph = SCHOOLS[FOLDS[k].school].glyph; }
for (k in DUOS) { DUOS[k].id = k; DUOS[k].duo = true; }
for (k in PACTS) { PACTS[k].id = k; PACTS[k].pact = true; }
var FOLD_IDS = Object.keys(FOLDS), DUO_IDS = Object.keys(DUOS), PACT_IDS = Object.keys(PACTS);

/** Fold, joint fold or pact by its id. */
function get(id) { return FOLDS[id] || DUOS[id] || PACTS[id] || null; }

/** The value of fold `id` at depth lv (1..3; 0: none). */
function val(id, lv) { var f = FOLDS[id]; return f && lv > 0 ? f.v[Math.min(3, lv) - 1] : 0; }

/** needs: 'a', 'a|b' (either) or 'a+b' (both) */
function met(needs, have) {
  if (!needs) return true;
  if (needs.indexOf('+') > 0) return needs.split('+').every(function (n) { return have[n]; });
  return needs.split('|').some(function (n) { return have[n]; });
}

function schoolsOf(have) {
  var s = {}, id;
  for (id in have) if (FOLDS[id]) s[FOLDS[id].school] = 1;
  return s;
}

/** Joint folds that have become possible with what one has. */
function duosFor(have) {
  var s = schoolsOf(have);
  return DUO_IDS.filter(function (id) { var d = DUOS[id]; return !have[id] && s[d.of[0]] && s[d.of[1]] && met(d.needs, have); });
}

/**
 * Three cards out of one school, or out of all ('' = any). o: { deep: how many steps deeper each card is, n: how many }.
 * Each card { id, lv, was, gold }: lv the depth it would reach, gold = it came deeper than usual. rnd() = 0..1.
 */
function offer(have, school, rnd, o) {
  o = o || {};
  var out = [], n = o.n || 3, pool = [], id, f, i, w, sum, r, duos = duosFor(have), taken = {};
  for (id in FOLDS) {
    f = FOLDS[id];
    if ((have[id] || 0) >= 3 || !met(f.needs, have)) continue;
    w = !school || f.school === school ? 1 : 0;
    // what one already has comes up a little more often, so that a run can grow around something
    if (w && have[id]) w = 1.25;
    if (w) pool.push([id, w]);
  }
  // a joint fold turns up as the last card as soon as there is one, more often than not
  var duo = duos.length && rnd() < 0.62 ? duos[Math.floor(rnd() * duos.length)] : '';
  while (out.length < n - (duo ? 1 : 0) && pool.length) {
    for (sum = 0, i = 0; i < pool.length; i++) sum += pool[i][1];
    r = rnd() * sum;
    for (i = 0; i < pool.length - 1 && (r -= pool[i][1]) > 0; i++);
    id = pool.splice(i, 1)[0][0];
    var was = have[id] || 0, up = 1 + (o.deep | 0), gold = rnd() < 0.12 + (o.luck || 0);
    if (gold) up++;
    out.push({ id: id, was: was, lv: Math.min(3, was + up), gold: gold || !!o.deep });
    taken[id] = 1;
  }
  if (duo) out.push({ id: duo, was: 0, lv: 1, gold: true });
  // a school that has nothing left is filled up from the others
  if (out.length < n && school) offer(have, '', rnd, { n: 9, deep: o.deep }).forEach(function (c) { if (out.length < n && !taken[c.id] && c.id !== duo) { taken[c.id] = 1; out.push(c); } });
  return out;
}

/** The text of a fold at depth lv in the present language, with the number in its place. of = T.of */
function say(id, lv, of) {
  var f = get(id), s = f ? of(f.text) : '';
  return f && f.v ? s.replace('{n}', String(val(id, lv))) : s;
}

module.exports = {
  SCHOOLS: SCHOOLS, SCHOOL_IDS: SCHOOL_IDS, FOLDS: FOLDS, FOLD_IDS: FOLD_IDS, DUOS: DUOS, DUO_IDS: DUO_IDS, PACTS: PACTS, PACT_IDS: PACT_IDS,
  get: get, val: val, met: met, offer: offer, duosFor: duosFor, schoolsOf: schoolsOf, say: say
};
