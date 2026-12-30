'use strict';
/** The practice yard on the screen, mixed into HUD: the line at the top, the title before the clock runs, and the board at the end. Rules: yard.js. */
var M = require('./math');
var UI = require('./ui');
var Yard = require('./yard');
var T = require('./i18n');

var C = UI.COL, WHITE = 0xfbf1de, GOLD = 0xf0cd80, HOT = 0xff8a66, WASH = 0x140f0e, OL = { ol: 0.5 };
var GUARD = 0.7;                                       // seconds in which the board does not listen yet: the thumbs are still at work

function of(zh, en) { return T.of([zh, en]); }

module.exports = function (HUD) {
  HUD.prototype.yardDone = function () { this.boardT = 0; };

  /** Three cranes, golden when earned, with what each asks for beneath. */
  HUD.prototype._cranes = function (cx, y, size, have, marks, a, step) {
    var i, ui = this.ui, x;
    for (i = 0; i < 3; i++) {
      x = cx + (i - 1) * step;
      ui.icon('crane', x, y, size, i < have ? GOLD : WHITE, (i < have ? 1 : 0.3) * a, 0, OL);
      if (marks) ui.text(String(marks[i]), x, y + size * 0.78, 10.5, i < have ? GOLD : C.soft, { al: 'c', st: 1, a: a });
    }
  };

  HUD.prototype._yardBar = function () {
    var ui = this.ui, m = this.m, y = m.yard, cx = ui.W / 2, left = Math.max(0, Math.ceil(m.phase === 'live' ? y.clock : y.d.time)), have = Yard.count(y.score, y.d.marks), next = have < 3 ? y.d.marks[have] : 0;
    ui.rect(cx - 96, -15, 192, 62, WASH, { a: 0.42, soft: 22, r: 20 });
    ui.text(left + (T.lang === 'zh' ? ' 秒' : ' s'), cx - 52, 18, 15, left <= 5 && m.phase === 'live' ? HOT : WHITE, { al: 'c', st: 2, ol: 0.35 });
    ui.text(String(y.score), cx, 17, 25, WHITE, { al: 'c', st: 2, ol: 0.35 });
    ui.text(next ? '/ ' + next : '', cx + 32, 19, 12, GOLD, { al: 'c', st: 1, ol: 0.4 });
    ui.icon('crane', cx + 60, 17, 17, have ? GOLD : WHITE, have ? 1 : 0.5, 0, OL);
    if (have) ui.text('×' + have, cx + 77, 19, 11, GOLD, { al: 'c', st: 1, ol: 0.4 });
  };

  HUD.prototype._yardTitle = function () {
    var ui = this.ui, m = this.m, d = m.yard.d, cx = ui.W / 2, H = ui.H, zh = T.lang === 'zh', n, l, i, w;
    if (m.phase === 'countdown') {
      n = Math.ceil(m.phaseT); l = ui.wrap(T.of(d.how), 13.5, 1, Math.min(460, ui.W - 80), true); w = 0;
      for (i = 0; i < l.length; i++) w = Math.max(w, ui.measure(l[i], 13.5, 1));
      ui.rect(cx - Math.max(110, w / 2 + 20), H * 0.225 - 18, Math.max(220, w + 40), 46 + l.length * 19, WASH, { a: 0.5, soft: 24, r: 18 });
      ui.text(T.of(d.name), cx, H * 0.225, 21, WHITE, { al: 'c', st: 2, ol: 0.3, ls: zh ? 6 : 1 });
      for (i = 0; i < l.length; i++) ui.text(l[i], cx, H * 0.225 + 27 + i * 19, 13.5, WHITE, { al: 'c', st: 1, ol: 0.4 });
      if (n >= 1) ui.text(String(n), cx, H * 0.56, 54, WHITE, { al: 'c', st: 2, ol: 0.45, a: 0.4 + 0.6 * (n - m.phaseT < 0.5 ? 1 : 0.6) });
    }
  };

  /** What it was worth, how far it is to the next mark, and on: once more, the next exercise, or into a duel. */
  HUD.prototype._yardBoard = function () {
    var ui = this.ui, m = this.m, y = m.yard, e = y.end, d = y.d, W = ui.W, H = ui.H, cx = W / 2, w = Math.min(500, W - ui.safeL - ui.safeR - 24), h = 252, x = cx - w / 2, t = m.phaseT, a = M.easeOut(M.clamp01(t / 0.3)), y0 = H / 2 - h / 2 + (1 - a) * 14, by = y0 + h - 56, on = ui.inputOn, line, bw, nx;
    if (!e) return;
    ui.rect(0, 0, W, H, 0x080504, { a: 0.62 * a });
    ui.alpha = a;
    ui.sheet(x, y0, w, h, {});
    ui.text(of('试弩场', 'Practice yard') + '  ·  ' + T.of(d.name), cx, y0 + 24, 15, C.soft, { al: 'c', st: 2, ls: T.lang === 'zh' ? 2 : 0 });
    ui.text(String(e.score), cx - 92, y0 + 80, 52, C.ink, { al: 'c', st: 2 });
    ui.text(T.of(d.unit), cx - 92, y0 + 117, 11.5, C.soft, { al: 'c', st: 1 });
    this._cranes(cx + 76, y0 + 72, 34, Math.max(e.marks, 0), d.marks, 1, 52);
    line = e.tries < 2 ? of('第一次的成绩，记下了', 'Your first result is noted') : (e.score > e.was ? of('新的个人最好，比之前多 ' + (e.score - e.was), 'A new personal best, ' + (e.score - e.was) + ' more than before') :
      of('个人最好 ' + e.best, 'Personal best ' + e.best));
    ui.text(line, cx + 76, y0 + 118, 12, e.score > e.was && e.tries > 1 ? GOLD : C.soft, { al: 'c', st: 1, maxW: w / 2 - 10 });
    if (y.id === 'track') line = y.shots ? of('射出 ' + y.shots + ' 箭，命中率 ' + Math.round(100 * Math.min(1, y.hits / y.shots)) + '%', y.shots + ' shots, ' + Math.round(100 * Math.min(1, y.hits / y.shots)) + '% on target') : '';
    else if (y.id === 'peek') line = of('折了 ' + y.folds + ' 个，挨了 ' + y.hurts + ' 箭', y.folds + ' folded, ' + y.hurts + ' darts taken');
    else line = e.score ? of('平均 ' + (d.time / e.score).toFixed(1) + ' 秒找到一个', 'One every ' + (d.time / e.score).toFixed(1) + ' s') : of('还没找到。停下来，看白弧在哪边', 'None yet. Stand still and see where the white strokes are');
    ui.text(line, cx, y0 + 146, 13, C.ink, { al: 'c', st: 1, maxW: w - 40 });
    if (e.fresh) line = of('新得 ' + e.fresh + ' 枚鹤印：+' + e.xp + ' 经验，+' + e.shards + ' 碎星', e.fresh + (e.fresh > 1 ? ' new marks' : ' new mark') + ': +' + e.xp + ' XP, +' + e.shards + ' shards');
    else if (e.marks < 3) line = of('再多 ' + (d.marks[e.marks] - e.score) + '，就是第 ' + (e.marks + 1) + ' 枚鹤印', (d.marks[e.marks] - e.score) + ' more for mark ' + (e.marks + 1));
    else line = of('三枚鹤印都到手了', 'All three marks are yours');
    ui.text(line, cx, y0 + 169, 13, e.fresh ? GOLD : C.soft, { al: 'c', st: 1, maxW: w - 40 });
    if (t < GUARD) ui.inputOn = false;
    bw = (w - 32 - 30) / 4; nx = Yard.after(y.id);
    if (ui.ghost(x + 16, by, bw - 14, 40, { label: T('Lobby'), size: 13.5, snd: 'back' })) { y.to = ''; m.finish(true); }
    else if (ui.ghost(x + 16 + bw - 4, by, bw + 8, 40, { label: of('练', 'Try ') + T.of(Yard.DRILLS[nx].name), size: 13.5 })) y.next = nx;
    else if (ui.button(x + 16 + 2 * bw + 14, by, bw, 40, { label: of('去决斗', 'Duel'), kind: 'ink', size: 15 })) { y.to = 'duel'; m.finish(true); }
    else if (ui.button(x + 16 + 3 * bw + 24, by, bw + 6, 40, { label: of('再练一次', 'Once more'), size: 15 })) y.next = y.id;
    ui.inputOn = on;
    ui.alpha = 1;
  };
};
