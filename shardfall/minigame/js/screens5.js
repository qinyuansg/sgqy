'use strict';
/**
 * Menu screens, part five: what a duel teaches. The advice of the coach on the results page with the way into the exercise for it, how this
 * duel compares with the usual ones, what lies nearest, the choice of exercises, and the record of trials.
 */
var M = require('./math');
var D = require('./data');
var UI = require('./ui');
var S = require('./save');
var P = require('./platform');
var Audio = require('./audio');
var Diary = require('./diary');
var Yard = require('./yard');
var T = require('./i18n');

var C = UI.COL, GOLD = 0xf0cd80;

function of(zh, en) { return T.of([zh, en]); }
function sec(t) { return t.toFixed(1); }

/** What lies nearest: an errand, a page of the book, a level, a step of renown. { icon, text, part: how much of it is done } */
function nextGoal() {
  var d = S.d, best = null, i, m, def, ss, t, n;
  function offer(part, icon, text) { if (part < 1 && (!best || part > best.part)) best = { part: part, icon: icon, text: text }; }
  for (i = 0; i < d.daily.list.length; i++) {
    m = d.daily.list[i]; def = S.missionDef(m.id);
    if (def && !m.claimed && m.prog < def.goal) offer(m.prog / def.goal + 0.02, 'list', T(def.text, UI.fmt(def.goal)) + '  ' + UI.fmt(m.prog) + ' / ' + UI.fmt(def.goal));
  }
  ss = S.seasonState();
  if (ss.tier < ss.max) { n = UI.fmt(ss.per - ss.into); offer(ss.into / ss.per, 'star', of('再得 ' + n + ' 经验，折火册翻到第 ' + (ss.tier + 1) + ' 页', n + ' XP to page ' + (ss.tier + 1) + ' of the book')); }
  t = D.xpForLevel(d.lvl); n = UI.fmt(t - d.xp);
  offer(d.xp / t, 'up', of('再得 ' + n + ' 经验，升到 ' + (d.lvl + 1) + ' 级', n + ' XP to level ' + (d.lvl + 1)));
  t = D.tierOf(d.rating);
  if (d.ranked && t.next) { n = UI.fmt(Math.ceil(t.next - d.rating)); offer(t.prog - 0.05, 'trophy', of('再得 ' + n + ' 声望，上一阶', n + ' renown to the next step')); }
  return best;
}

module.exports = function (Screens) {
  var popup = Screens.prototype._popup;
  Screens.nextGoal = nextGoal;

  /* --------------------------------------------------------------- results */

  /**
   * At the foot of the left sheet: this duel beside the usual ones, and the advice with the exercise for it. Returns the height it needs, or
   * draws it upwards from `end` if draw is true.
   */
  Screens.prototype._lesson = function (x, end, w, res, out, draw) {
    var ui = this.ui, tip = res.coach && res.coach.tip, k = out.skill, u = k && k.was, bw = tip && tip.drill ? 74 : 0, lines = tip ? ui.wrap(T.of(tip.text), 12, 1, w - 26 - (bw ? bw + 8 : 0), true) : null;
    var th = tip ? Math.max(bw ? 34 : 0, lines.length * 16) + 10 : 0, kh = k && k.shots ? 22 : 0, i, y, s, cw, better;
    if (!draw) return th + kh;
    y = end - th - kh;
    if (kh) {
      ui.rule(x + w / 2, y, w, C.leaf2, 0.7);
      cw = w / 2; better = u && k.acc > u.acc + 0.02;
      s = of('命中率 ', 'Accuracy ') + Math.round(k.acc * 100) + '%';
      i = ui.text(s, x, y + 12, 12, better ? GOLD : C.ink, { st: 1 });
      if (u) ui.text(of('平时 ', 'usual ') + Math.round(u.acc * 100) + '%', x + i + 7, y + 12.5, 10, C.soft, { st: 0, maxW: cw - i - 12 });
      better = u && u.hit > 0 && k.hit >= 0 && k.hit < u.hit * 0.9;
      s = k.hit >= 0 ? of('首次命中 ', 'First hit ') + sec(k.hit) + of(' 秒', ' s') : of('没有命中', 'No hit');
      i = ui.text(s, x + cw, y + 12, 12, better ? GOLD : C.ink, { st: 1 });
      if (u && u.hit > 0) ui.text(of('平时 ', 'usual ') + sec(u.hit) + of(' 秒', ' s'), x + cw + i + 7, y + 12.5, 10, C.soft, { st: 0, maxW: cw - i - 8 });
      y += kh;
    }
    if (tip) {
      ui.rule(x + w / 2, y, w, C.leaf2, 0.7);
      ui.icon(tip.icon, x + 8, y + 6 + (th - 6) / 2, 18, C.red);
      for (i = 0; i < lines.length; i++) ui.text(lines[i], x + 26, y + 6 + (th - 6) / 2 + (i - (lines.length - 1) / 2) * 16, 12, C.ink, { st: 1 });
      if (bw && ui.ghost(x + w - bw, y + 6 + (th - 6) / 2 - 16, bw, 32, { label: of('练一练', 'Practise'), size: 13 }) && this.result.t > 0.8) { this.result = null; this.g.startMatch({ yard: tip.drill }); }
    }
    return th + kh;
  };

  /** Beside the buttons at the foot of the results: the next thing within reach. */
  Screens.prototype._next = function (x, y, w, t) {
    var ui = this.ui, g = this.result.goal || (this.result.goal = nextGoal()), l, a = M.clamp01((t - 1.2) / 0.4), i;
    if (!g || w < 120) return;
    ui.text(of('下一个目标', 'Next goal'), x, y + 7, 10.5, C.dim, { st: 1, sh: 0.6, a: a });
    l = ui.wrap(g.text, 12, 1, w, true);
    for (i = 0; i < Math.min(2, l.length); i++) ui.text(l[i], x, y + 22 + i * 15, 12, C.text, { st: 1, sh: 0.6, a: a, maxW: w });
    ui.alpha = a; ui.bar(x, y + 24 + Math.min(2, l.length) * 14, Math.min(w, 170), 2.4, Math.min(1, g.part), GOLD, { dk: 1 }); ui.alpha = 1;
  };

  /* ---------------------------------------------------------------- popups */

  Screens.prototype._popup = function () {
    var p = this.popups[0];
    if (p.type === 'yard') this._yardChoice(p); else if (p.type === 'diary') this._diary(p); else popup.call(this);
  };

  /** Three exercises: what each is for, the personal best, the marks. */
  Screens.prototype._yardChoice = function (p) {
    var ui = this.ui, W = ui.W, w = Math.min(560, W - 40), h = 256, i, k, id, d, y, x, r, held, go = '';
    this._letter(w, h, p.t, true); if (this.popups[0] !== p) { ui.alpha = 1; return; }
    x = this._lx; y = this._ly;
    ui.text(of('试弩场', 'Practice yard'), W / 2, y + 25, 19, C.ink, { al: 'c', st: 2, ls: T.lang === 'zh' ? 4 : 0 });
    ui.text(of('半分钟一项。没有输赢，不影响声望。', 'Half a minute each. Nothing to lose, no renown at stake.'), W / 2, y + 47, 11, C.soft, { al: 'c', st: 0 });
    for (i = 0; i < Yard.ORDER.length; i++) {
      id = Yard.ORDER[i]; d = Yard.DRILLS[id]; r = S.d.yard[id]; k = y + 64 + i * 60; held = ui.held(x + 16, k, w - 32, 54);
      ui.slip(x + 16, k, w - 32, 54, { held: held });
      ui.icon(d.icon, x + 42, k + 27, 25, C.red);
      ui.text(T.of(d.name), x + 66, k + 18, 15.5, C.ink, { st: 2 });
      ui.text(T.of(d.what), x + 66, k + 38, 11, C.soft, { st: 0, maxW: w - 300 });
      ui.text(r.tries ? of('最好 ', 'Best ') + r.best : of('还没练过', 'Not tried yet'), x + w - 176, k + 27, 12, C.soft, { al: 'r', st: 1 });
      for (var j = 0; j < 3; j++) ui.icon('crane', x + w - 146 + j * 30, k + 24, 21, j < r.marks ? GOLD : C.faint, j < r.marks ? 1 : 0.55);
      ui.icon('next', x + w - 34, k + 27, 11, C.soft);
      if (p.t > 0.25 && ui.tapped(x + 16, k, w - 32, 54)) go = id;
    }
    ui.alpha = 1;
    if (go) { Audio.play('tap', 0.6); this.popups.shift(); this.g.startMatch({ yard: go }); }
  };

  /** The last duels in figures, on this device only: read them, copy them, erase them; and the switch that takes the new help away for a comparison. */
  Screens.prototype._diary = function (p) {
    var ui = this.ui, W = ui.W, H = ui.H, w = Math.min(660, W - 30), h = Math.min(H - 14, 344), l = Diary.all(), n, i, k, e, x, y, s = S.d.settings, self = this, ry, was = s.classic, rows, cols;
    this._letter(w, h, p.t, true); if (this.popups[0] !== p) { ui.alpha = 1; return; }
    x = this._lx; y = this._ly;
    ui.text(T('Play record'), W / 2, y + 23, 17, C.ink, { al: 'c', st: 2, ls: T.lang === 'zh' ? 3 : 0 });
    ui.text(of('只存在这台设备上，不会上传。最多留最近 40 局。', 'Kept on this device only and never sent. The last 40 duels at most.'), W / 2, y + 42, 10.5, C.soft, { al: 'c', st: 0, maxW: w - 40 });
    cols = [[of('时间', 'When'), 0], [of('操作', 'Input'), 0.17], [of('比分', 'Score'), 0.28], [of('首见', 'Seen'), 0.40], [of('首中', 'Hit'), 0.50], [of('命中率', 'Accuracy'), 0.60], [of('掩体', 'Cover'), 0.72], [of('误触', 'Slips'), 0.81], [of('帧率', 'fps'), 0.90]];
    for (k = 0; k < cols.length; k++) ui.text(cols[k][0], x + 20 + cols[k][1] * (w - 40), y + 62, 10.5, C.red, { st: 1 });
    rows = Math.floor((h - 72 - 96) / 17); n = Math.min(rows, l.length);
    for (i = 0; i < n; i++) {
      e = l[l.length - 1 - i]; ry = y + 80 + i * 17;
      if (i % 2 === 0) ui.rect(x + 14, ry - 8.5, w - 28, 17, 0xf0dcb8, { a: 0.04 });
      [e.at.slice(5), (e.by === 'mouse' ? of('鼠标', 'mouse') : of('触屏', 'touch')) + (e.old ? of(' 旧', ' old') : ''), e.score + (e.quit ? of(' 退', ' left') : ''), e.see1 < 0 ? '–' : sec(e.see1), e.hit1 < 0 ? '–' : sec(e.hit1), e.acc + '%', String(e.cover), String(e.slips), String(e.fps)].forEach(function (v, q) {
        ui.text(v, x + 20 + cols[q][1] * (w - 40), ry, 11, C.ink, { st: 0 });
      });
    }
    if (!n) ui.text(of('还没有记录，先打一局。', 'Nothing yet. Play a duel first.'), W / 2, y + 100, 13, C.soft, { al: 'c', st: 1 });
    ry = y + h - 88;
    ui.rule(W / 2, ry - 2, w - 40, C.leaf2, 0.7);
    ui.text(of('旧版对照', 'Compare with the old version'), x + 20, ry + 15, 13, C.ink, { st: 1 });
    ui.text(of('打开后没有声音方向、对手描边、失败建议、护纸和鼠标辅助，用来同条件比较。', 'On: no sound directions, rival outlines, advice, paper ward or mouse help, to compare like with like.'), x + 20, ry + 31, 10, C.soft, { st: 0, maxW: w - 100 });
    s.classic = ui.toggle(x + w - 64, ry + 9, s.classic);
    if (s.classic !== was) this.g.saveSettings();
    if (P.canCopy() && ui.button(x + w - 20 - 150, y + h - 43, 150, 32, { label: of('复制全部', 'Copy all'), size: 13.5, dis: !l.length })) P.copy(Diary.text(), function (ok) { self.say(ok ? of('已复制，可以粘贴到备忘录或表格', 'Copied: paste it into a note or a spreadsheet') : of('这台设备不允许复制', 'This device does not allow copying')); });
    if (ui.ghost(x + 20, y + h - 43, 150, 32, { label: p.sure ? of('再按一次清空', 'Tap again to erase') : of('清空记录', 'Erase the record'), size: 12.5, tcol: C.red, dis: !l.length })) { if (p.sure) { Diary.erase(); p.sure = false; } else p.sure = true; }
    ui.alpha = 1;
  };
};
