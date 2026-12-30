'use strict';
/**
 * Counts what happens to the player in a duel and says afterwards, in one sentence, what would have helped most. Every sentence
 * rests on something that was counted in this round and names it; when nothing stands out it says how close it was. It also keeps
 * the few figures by which a player can see that he gets better, and those of the record of trials (diary.js).
 *
 * A tip is { id, icon, text: [Chinese, English], drill: 'find' | 'track' | 'peek' | '' }: the drill of the practice yard that trains it.
 */
var M = require('./math');

var TICK = 0.1, NEAR = 0.105;                // s between two looks; radians: a shot this close to a rival was meant for him

function blank() {
  return { n: 0, t: 0, sight: -1, hit: -1, hurt: -1, shots: 0, hits: 0, heads: 0, dealt: 0, taken: 0, unseen: 0, cover: 0, far: 0, farD: 0, wide: 0, see: 0, still: 0, reload: 0, empty: 0, tea: 0, foeHp: 0, close: 0,
    blind: 0, late: 0, lost: 0, won: 0 };
}

function Coach(match) { this.m = match; this.rounds = []; this.r = null; this.tip = null; this.told = ''; this.offered = false; this.tickT = 0; this.seen = false; this.seenAt = -9; this.volT = -9; this.volN = 0; }

Coach.prototype.round = function () { this.r = blank(); this.r.n = 1; this.tip = null; this.tickT = 0; this.seen = false; this.who = null; };

/** The nearest rival in the picture, looked up ten times a second. */
Coach.prototype.update = function (dt) {
  var m = this.m, r = this.r, p = m.player, i, o, d, bd = 1e9, was = this.seen;
  if (!r || m.phase !== 'live') return;
  r.t += dt;
  if (!p.alive) return;
  if (r.see && this.seen) { r.see += dt; if (p.speed < 0.6 && p.lastHurtT < 2 && !p.reloading) r.still += dt; }
  if (p.hp < 60 && p.util.def.kind === 'heal' && p.util.cd <= 0 && p.drinkT <= 0) r.tea += dt;
  if ((this.tickT -= dt) > 0) return;
  this.tickT = TICK;
  this.seen = false; this.who = null;
  for (i = 0; i < m.teams.b.length; i++) {
    o = m.teams.b[i];
    if (!o.alive || !m.ears.inPicture(o)) continue;
    this.seen = true; this.seenAt = m.time; m.ears.contact();
    d = M.len(o.x - p.x, 0, o.z - p.z);
    if (d < bd) { bd = d; this.who = o; }
  }
  if (this.seen && !was && r.sight < 0) { r.sight = r.t; r.see = 0.001; }
};

/** The player has shot. */
Coach.prototype.shot = function (def) {
  var r = this.r, p = this.m.player, o = this.who, d;
  if (!r) return;
  r.shots++;
  if (!o || !def.range) return;
  d = M.len(o.x - p.x, 0, o.z - p.z);
  if (d > def.range[1] * 0.9) { r.far++; r.farD += d; }
};

/** One of his shots has ended on something. True when it was meant for a rival whom something in front of him shields. */
Coach.prototype.wall = function (s) {
  var m = this.m, r = this.r, p = m.player, i, o, dx, dz, d, off, best = null, bd = 0.2, far, n;
  if (!r || !p.alive || s.told) return false;
  s.told = true;
  for (i = 0; i < m.teams.b.length; i++) {
    o = m.teams.b[i];
    if (!o.alive) continue;
    dx = o.x - p.x; dz = o.z - p.z; d = Math.sqrt(dx * dx + dz * dz);
    off = Math.abs(M.angleDiff(M.yawTo(s.x - p.x, s.z - p.z), M.yawTo(dx, dz)));
    if (off < bd) { bd = off; best = o; far = d; }
  }
  if (!best || m.time - this.seenAt > 1) return false;                         // only what he has just seen: this must not give anybody away
  d = M.len(s.x - p.x, 0, s.z - p.z);
  if (d < far - 1.1 && bd < Math.max(NEAR, 0.7 / far)) {
    n = s.def.pellets || 1; r.cover += 1 / n;
    if (m.time - this.volT > 0.25) { this.volT = m.time; this.volN = 0; }
    return ++this.volN > n * 0.6;                                             // of a handful of pellets a few always end somewhere
  }
  r.wide += 1 / (s.def.pellets || 1);
  return false;
};

Coach.prototype.hit = function (target, amount, head, pellets) {
  var r = this.r;
  if (!r) return;
  if (r.hit < 0) r.hit = r.t;
  r.hits += 1 / (pellets || 1); r.dealt += amount; if (head) r.heads += 1 / (pellets || 1);
  this.m.ears.contact();
};

Coach.prototype.hurt = function (attacker, amount) {
  var r = this.r, p = this.m.player, seen;
  if (!r || attacker === p) return;
  seen = attacker && this.m.ears.inPicture(attacker);
  if (r.hurt < 0) { r.hurt = r.t; r.blind = seen ? 0 : 1; }
  r.taken += amount; if (!seen) r.unseen += amount;
  if (p.hp <= 0 && attacker) {
    if (p.reloading) r.reload = 1; else if (p.cur().def.mag && p.cur().ammo <= 0) r.empty = 1;
    r.close = M.len(attacker.x - p.x, 0, attacker.z - p.z);
  }
  this.m.ears.contact();
};

/** The round is over. */
Coach.prototype.end = function (winner) {
  var m = this.m, r = this.r, i, hp = 0;
  if (!r) return;
  for (i = 0; i < m.teams.b.length; i++) if (m.teams.b[i].alive) hp += Math.max(1, Math.round(m.teams.b[i].hp));
  r.foeHp = hp; r.won = winner === 'a' ? 1 : 0; r.lost = winner === 'b' ? 1 : 0;
  r.late = r.hurt >= 0 && (r.hit < 0 || r.hurt < r.hit) ? 1 : 0;
  this.rounds.push(r); this.r = null;
  this.tip = r.won || m.settings.classic ? null : this.judge(r, 1, this.told);
  if (this.tip) this.told = this.tip.id;
};

function add(list, score, id, icon, drill, zh, en) { list.push({ score: score, id: id, icon: icon, drill: drill, text: [zh, en] }); }
function sec(t) { return t < 10 ? t.toFixed(1) : String(Math.round(t)); }

/**
 * What stands out in a round, or with k rounds in the sum of a duel. told: what was said last; it has to be clearly the worst again to be
 * said twice.
 */
Coach.prototype.judge = function (r, k, told) {
  var L = [], p = this.m.player, def = p.slots[0].def, acc = r.shots ? r.hits / r.shots : 0, desk = !!this.desk, auto = this.auto !== false, i, best = null, n;
  if (r.sight < 0) add(L, 100, 'lost', 'sound', 'find', '这一局没有见到对手。准星外的白弧是他的声音，朝它转过去。', 'You never saw your rival. The white strokes around your sights are his sounds: turn towards them.');
  else if (r.see > 2.5 * k && r.shots < 1) add(L, 80, 'shy', 'fire', 'track', '对手在画面里待了 ' + sec(r.see) + ' 秒，你还没有出手。' + (desk ? '按住左键就能射。' : (auto ? '把准星放到他身上，会自动射。' : '按住红印就能射。')),
    'He stood in your picture for ' + sec(r.see) + ' s and you never fired. ' + (desk ? 'Hold the left button.' : (auto ? 'Rest your aim on him and it shoots.' : 'Hold the red seal.')));
  // whoever plays with a mouse does not know that it can be helped too: said once in a duel, when it goes wrong for the second time
  if (k === 1 && desk && !auto && !this.offered && this.rounds.length > 1 && acc < 0.3) add(L, 95, 'auto', 'fire', 'track', '跟不住他？按 P 暂停，打开“自动射击（鼠标）”，准星停在他身上就会射。',
    'Hard to follow him? Press P and switch on auto-fire for the mouse: it shoots while your aim rests on him.');
  if (r.unseen >= 30 * k && r.unseen >= r.taken * 0.4) add(L, 58 + Math.min(30, r.unseen / k * 0.3), 'blind', 'eye', 'find', '有 ' + Math.round(r.unseen) + ' 点伤害来自画面外。红弧在哪边，先往哪边转。', Math.round(r.unseen) + ' damage came from outside your view. Turn to the side of the red stroke first.');
  if (r.cover >= 3 * k && r.cover > r.shots * 0.15) add(L, 56 + Math.min(30, r.cover / k * 2.2), 'cover', 'wall', 'peek', '有 ' + Math.round(r.cover) + ' 箭打在掩体上。先横移一步，准星变红再射。', Math.round(r.cover) + ' shots ended on cover. Step aside first and fire when the sights turn red.');
  if (k === 1 && r.reload) add(L, 72, 'reload', 'reload', 'peek', '你在装箭时被折。先退到掩体后再装，或者换副手兵器接着射。', 'You were folded while reloading. Reload behind cover, or switch to your second weapon.');
  if (k === 1 && r.empty) add(L, 70, 'empty', 'swap', 'peek', '箭射空了还在对峙。这时换副手兵器，比装箭快。', 'Your magazine was empty. Switching to your second weapon is quicker than reloading.');
  if (r.still >= 1.4 * k && r.taken >= 40 * k) add(L, 50 + Math.min(25, r.still / k * 5), 'still', 'slide', 'peek', '挨打时你有 ' + sec(r.still) + ' 秒站着没动。边横移边射，他更难打中你。', 'You stood still for ' + sec(r.still) + ' s under fire. Shoot while stepping sideways: you are harder to hit.');
  if (r.shots >= 8 * k && acc < 0.28) add(L, 54 + (0.28 - acc) * 60, 'wide', 'aim', 'track', '射出 ' + Math.round(r.shots) + ' 箭，中了 ' + Math.round(r.hits) + ' 箭。先让准星贴住他，再跟着他走。', 'You hit with ' + Math.round(r.hits) + ' of ' + Math.round(r.shots) + ' shots. Bring your aim to rest on him first, then follow.');
  if (r.far >= 4 * k && r.far > r.shots * 0.4) { n = Math.round(r.farD / r.far); add(L, 52, 'far', 'road', 'track', '离他有 ' + n + ' 米，这把兵器在 ' + def.range[0] + ' 米内最有力。再近几步。', 'He was ' + n + ' m away; this weapon is at its best within ' + def.range[0] + ' m. Get closer.'); }
  if (r.tea > 1.5 * k && r.lost) add(L, 48, 'tea', 'gourd', '', '茶还没有喝。血量过半时躲起来喝一口，能多撑一轮。', 'Your tea was still full. Drink it behind cover once your health is down to half.');
  if (k === 1 && r.foeHp > 0 && r.foeHp <= 45) { n = Math.max(1, Math.ceil(r.foeHp / Math.max(1, def.dmg * (def.pellets || 1)))); add(L, 57, 'close', 'aim', '', '他只剩 ' + r.foeHp + ' 点。再中 ' + n + ' 箭，这一局就是你的。', 'He had ' + r.foeHp + ' health left: ' + n + ' more hit' + (n > 1 ? 's' : '') + ' and the round was yours.'); }
  if (r.late && r.hurt >= 0) add(L, 30, 'late', 'eye', 'find', r.hit < 0 ? '他先出手，你还没有打中他。先找掩体，看清他在哪边再露头。' : '他第 ' + sec(r.hurt / k) + ' 秒先打中你，你第 ' + sec(r.hit / k) + ' 秒才还手。看见白弧就先转身。',
    r.hit < 0 ? 'He struck first and you had no hit. Take cover, find out where he is, then show yourself.' : 'He hit you after ' + sec(r.hurt / k) + ' s, you hit him after ' + sec(r.hit / k) + ' s. Turn as soon as you see a white stroke.');
  add(L, 5, 'again', 'aim', '', '打出了 ' + Math.round(r.dealt) + ' 点伤害。换一条路靠近他，再试一次。', 'You dealt ' + Math.round(r.dealt) + ' damage. Try another way in.');
  for (i = 0; i < L.length; i++) {
    if (L[i].id === told && L[i].id !== 'lost') L[i].score -= 18;
    if (!best || L[i].score > best.score) best = L[i];
  }
  if (best.id === 'auto') this.offered = true;
  return best;
};

/** The whole duel for the results: figures, and the sentence that fits it best. */
Coach.prototype.sum = function () {
  var R = this.rounds, s = blank(), i, k, n = R.length, see = 0, seen = 0, hit = 0, hits = 0;
  for (i = 0; i < n; i++) {
    for (k in s) if (k !== 'sight' && k !== 'hit' && k !== 'hurt') s[k] += R[i][k];
    if (R[i].sight >= 0) { see += R[i].sight; seen++; }
    if (R[i].hit >= 0) { hit += R[i].hit; hits++; }
  }
  s.sight = seen ? see / seen : -1; s.hit = hits ? hit / hits : -1; s.hurt = -1;
  s.first = n ? { sight: R[0].sight, hit: R[0].hit, hurt: R[0].hurt, t: R[0].t } : null;
  s.acc = s.shots ? Math.min(1, s.hits / s.shots) : 0;
  s.tip = s.lost ? this.judge(s, Math.max(1, n * 0.55), '') : null;
  return s;
};

module.exports = Coach;
