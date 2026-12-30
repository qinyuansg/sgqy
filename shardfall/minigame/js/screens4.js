'use strict';
/**
 * The way in and the way out: the lobby with its two roads (the Crossing and the duel), what a run has brought, and the book of
 * folds. Few things on much empty dark, so that the courier in the middle has the picture. Mixed into Screens.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var S = require('./save');
var X = require('./crossing');
var F = require('./folds');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL, fmt = UI.fmt, NIGHT = 0x0c0806, BONE = 0xf6ecd8, SAND = 0xdcb878;
var ALL = F.FOLD_IDS.concat(F.DUO_IDS, F.PACT_IDS);

function zh() { return T.lang === 'zh'; }
function of(pair) { return T.of(pair); }
function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + s % 60; }
function windName(n) { return n ? of([T.num(n) + '级风', 'Wind ' + n]) : of(['无风', 'No wind']); }
/** Colour of a fold: that of its school, cinnabar for a pact. */
function hue(f) { return f.school ? F.SCHOOLS[f.school].col : (f.of ? F.SCHOOLS[f.of[0]].col : C.red); }
function seen() { var n = 0, i, s = S.d.crossing.seen; for (i = 0; i < ALL.length; i++) if (s[ALL[i]]) n++; return n; }

module.exports = function (Screens) {

  /** A line of light that is brightest at its beginning. */
  function hair(ui, x, y, w, a) { ui.fade(x, y, w, 0.8, 0xf3dfba, a === undefined ? 0.26 : a, 0.02); }

  /** One entry of a list: name at the left, something to know at the right. Returns true when tapped. */
  function row(ui, x, y, w, h, name, info, o) {
    o = o || {};
    var held = ui.held(x - 8, y, w + 16, h), iw = 0, cy = y + h / 2 + 0.5, news = o.news;
    if (held) ui.fade(x - 14, y, w + 14, h, 0xf3dfba, 0.10, 0);
    if (held) ui.rect(x - 14, y + h / 2 - 8, 1.8, 16, C.red);
    if (o.next) { ui.icon('next', x + w - 5, cy, 9, C.faint); iw = 15; }
    if (info) iw += ui.text(info, x + w - iw, cy, 11.5, o.col || C.dim, { al: 'r', st: 1, sh: 0.6, maxW: w * 0.62 }) + 6;
    var nw = ui.text(name, x + (held ? 3 : 0), cy, o.size || 16, BONE, { st: 2, ls: zh() ? 2.5 : 0.3, sh: 0.7, maxW: w - iw });
    if (news) ui.rect(nw + 15 > w - iw ? x - 9 : x + nw + 6, y + h / 2 - (nw + 15 > w - iw ? 2 : 7), 5, 5, C.red, { r: 2.5 });       // in front, where there is no room behind
    hair(ui, x, y + h - 0.4, w);
    if (!ui.tapped(x - 8, y, w + 16, h)) return false;
    Audio.play('tap', 0.6);
    return true;
  }
  Screens.row = row; Screens.hair = hair;

  /* ----------------------------------------------------------------- lobby */

  Screens.prototype._way = function () { return S.d.way || (S.d.matches < 1 ? 'duel' : 'crossing'); };

  Screens.prototype._lobby = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, small = W < 740, z = zh();
    var L = ui.safeL + 24, R = W - ui.safeR - 24, lw = small ? 158 : 186, sw = small ? 204 : 236, login = S.loginState(), way = this._way();
    ui.fade(0, 0, L + lw + 50, H, NIGHT, 0.84, 0); ui.fade(R - sw - 90, 0, 104, H, NIGHT, 0, 0.62); ui.fade(R - sw + 14, 0, W - R + sw - 13, H, NIGHT, 0.62, 0.9);
    ui.rect(0, 0, W, 70, NIGHT, { a: 0.5, a2: 0 }); ui.rect(0, H - 90, W, 90, NIGHT, { a: 0, a2: 0.6 });

    // who one is
    ui.icon(d.courier, L + 13, 28, 31, d.courier === 'hart' ? C.enemy : C.ally, 1, 0, { ol: 0.3 });
    ui.text(T.who(d.name), L + 38, 21, 15, BONE, { st: 2, maxW: lw - 40, sh: 0.6 });
    var lvw = ui.text(T('Level {n}', d.lvl), L + 38, 37, 10.5, C.dim, { st: 1, sh: 0.6 }) + 8;
    ui.bar(L + 38 + lvw, 35.5, Math.max(26, Math.min(80, lw - 46 - lvw)), 2.4, d.xp / D.xpForLevel(d.lvl), SAND, { dk: 1 });
    if (ui.tapped(L - 8, 4, lw, 46)) { Audio.play('tap', 0.6); this.go('style'); return; }
    this.bar[0] = L + lw + 8; this.bar[1] = this._currencies();

    // everything there is, as a plain list
    var done = d.story.done, ss = S.seasonState(), tall = H > 420, y0 = 64 + (tall ? (H - 420) * 0.22 : 0), rh = M.clamp((H - y0 - 50) / 6, 36, 46), y = y0, got = S.claimable() + (login.canClaim ? 1 : 0);
    // texts: labels
    var list = [
      ['story', T('The Letter'), done >= D.STORY.length ? T('Delivered') : done + ' / ' + D.STORY.length, !done && d.matches > 0],
      ['season', T('Foldfire Book'), ss.tier + ' / ' + ss.max, ss.claimable > 0],
      ['loadout', T('Armoury'), T(D.WEAPONS[d.loadout.primary].name), S.armouryNews()],
      ['style', T('Attire'), '', false],
      ['missions', T('Errands'), got ? of([got + ' 件可领', got + ' ready']) : '', got > 0],
      ['capsules', T('Cases'), d.capsules ? '×' + d.capsules : '', d.capsules > 0]
    ];
    for (i = 0; i < list.length; i++, y += rh) if (row(ui, L, y, lw, rh, list[i][1], list[i][2], { news: list[i][3], col: list[i][3] ? SAND : 0 })) { this.go(list[i][0]); return; }
    var by = H - 26;
    if (ui.iconBtn('gear', L + 9, by, 19, C.dim, { ol: 0.35 })) { this.go('settings'); return; }
    if (ui.iconBtn('info', L + 55, by, 19, d.matches === 0 ? SAND : C.dim, { ol: 0.35 })) this.popups.push({ type: 'guide', t: 0 });
    if (D.AGE_RATING && P.ageMark()) {
      ui.ageBadge(L + 88, by - 20, D.AGE_RATING);
      if (ui.tapped(L + 84, by - 22, 46, 46)) { Audio.play('tap', 0.6); this.popups.push({ type: 'info', title: T('Age rating') + ' ' + D.AGE_RATING, text: T(Screens.AGE_NOTE), t: 0 }); }
    }

    // the two roads
    var x = R - sw, half = sw / 2, ids = ['crossing', 'duel'], ty = 78 + (tall ? (H - 420) * 0.2 : 0);
    for (i = 0; i < 2; i++) {
      var on = way === ids[i], lab = i ? of(['对决', 'Duel']) : of(['远行', 'Crossing']), hx = x + i * half + half / 2;
      ui.text(lab, hx, ty, z ? 25 : 20, on ? BONE : C.dim, { al: 'c', st: 2, ls: z ? 8 : 0.6, sh: 0.7 });
      if (on) ui.rect(hx - 13, ty + 22, 26, 2, C.red);
      if (ui.tapped(x + i * half, ty - 24, half, 50) && !on) { d.way = ids[i]; way = ids[i]; S.save(); this.wayT = this.time; Audio.play('tap', 0.6); }
    }
    ui.fade(x, ty + 34, half, 0.8, 0xf3dfba, 0.02, 0.26); ui.fade(x + half, ty + 34, half, 0.8, 0xf3dfba, 0.26, 0.02);
    var k = M.easeOut(M.clamp01((this.time - (this.wayT || 0)) / 0.28)), keep = ui.alpha;
    ui.alpha = keep * k;
    if (this[way === 'duel' ? '_wayDuel' : '_wayCrossing'](x, ty + 44, sw, H - ty - 44 - 20)) return;
    ui.alpha = keep;

    // tap the courier for a greeting
    if (ui.tapped(L + lw + 30, 66, x - L - lw - 60, H - 110, true)) { this.lobby.emote(1.6); Audio.play('card', 0.5); }

    if (!d.story.seen && !this.cards && this.fade >= 1) this.startCards(D.PROLOGUE, 'prologue');
    else if (!this.loginSeen && login.canClaim && d.tutorial > 0 && !this.popups.length && !this.cards) { this.loginSeen = true; this.popups.push({ type: 'login', t: 0 }); }
  };

  /** The panel of the Crossing: go on where one stopped, or choose the wind and set out. Returns true when the screen has changed. */
  Screens.prototype._wayCrossing = function (x, y, w, h) {
    var ui = this.ui, d = S.d, c = d.crossing, run = c.run ? this._kept() : null, z = zh(), bh = 48, by = y + h - bh, self = this, rec = S.dayRecord(), i, n, l, s;
    var gap = Math.max(0, (h - 246) / 4);
    if (run) {
      // on the way: how far, with what
      y += gap;
      ui.text(of(['停在第' + T.num(Math.min(X.STAGES, run.stage + (run.step === 'road' ? 1 : 0))) + '程', 'Resting before stage ' + Math.min(X.STAGES, run.stage + (run.step === 'road' ? 1 : 0))]), x + w / 2, y + 16, 15, BONE, { al: 'c', st: 2, ls: z ? 3 : 0.3, sh: 0.6 });
      stones(ui, x + w / 2, y + 42, 1.15, run.stage + (run.step === 'road' ? 1 : 0), 1);
      ui.text((run.day ? of(['今日之风', 'Wind of the Day']) : windName(run.wind)) + '   ·   ' + fmt(run.score) + of([' 分', '']), x + w / 2, y + 66, 11.5, C.dim, { al: 'c', st: 1, sh: 0.6 });
      l = []; for (s in run.lv) if (F.get(s)) l.push(s);
      names(ui, l.slice(0, z ? 8 : Math.floor((w + 8) / 83.6) * 2), x + w / 2, y + 94, w + 8, z ? 13 : 11, 21, null, 0);
      if (row(ui, x, by - 48 - gap, w, 36, of(['另起一趟', 'Set out anew']), '', { size: 13.5, next: 1 })) {
        this.popups.push({ type: 'ask', t: 0, title: of(['放下这一趟？', 'Leave this run behind?']), text: of(['走过的 ' + run.best + ' 程照样记下，学到的折法不能带走。', 'The ' + run.best + ' stages you have won still count. The folds stay behind.']),
          yes: of(['放下', 'Leave it']), act: function () { S.dropRun(); self.kept = null; } });
      }
      if (ui.button(x, by, w, bh, { label: of(['继续', 'Go on']), size: z ? 20 : 18, ls: z ? 8 : 0.5, snd: 'tap' })) { this.g.startMatch({ run: S.run() }); return true; }
      return false;
    }
    if (c.runs < 1) {
      l = ui.wrap(of(['九程，三座场。每过一程，折一道新法；走到哪里，全看你怎么折。', 'Nine stages, a new fold after each. No two runs fold alike.']), 12.5, 1, w - 6, true);
      for (i = 0; i < l.length; i++) ui.text(l[i], x + w / 2, y + 16 + i * 19, 12.5, 0xe2d3b6, { al: 'c', st: 1, sh: 0.6 });
      y += 14 + l.length * 19;
    } else {
      // how far one has come
      half(ui, x, y + 4, w / 3, c.wins ? String(c.wins) : of(['第' + T.num(c.best || 1) + '程', String(c.best || 1)]), c.wins ? of(['走完', 'Finished']) : of(['最远', 'Furthest']));
      half(ui, x + w / 3, y + 4, w / 3, fmt(c.score), of(['最高分', 'Best score']));
      half(ui, x + w * 2 / 3, y + 4, w / 3, c.fast ? clock(c.fast) : '—', of(['最快', 'Fastest']));
      y += 50;
    }
    y += gap;
    // the wind
    var pick = Math.min(c.pick, c.wind), wy = y + 20;
    ui.text(windName(pick), x + w / 2, wy, z ? 17 : 15, pick ? SAND : BONE, { al: 'c', st: 2, ls: z ? 4 : 0.3, sh: 0.6 });
    l = ui.wrap(of(X.WINDS[pick]), 11, 1, w - 30, true);
    for (i = 0; i < l.length; i++) ui.text(l[i], x + w / 2, wy + 20 + i * 14, 11, C.dim, { al: 'c', st: 1, sh: 0.6 });
    if (c.wind > 0) for (i = -1; i <= 1; i += 2) {
      var can = i < 0 ? pick > 0 : pick < c.wind, ax = x + w / 2 + i * (w / 2 - 12);
      ui.icon('next', ax, wy, 13, can ? BONE : C.faint, can ? 0.9 : 0.35, i < 0 ? Math.PI : 0, { ol: 0.4 });
      if (can && ui.tapped(ax - 24, wy - 22, 48, 44)) { c.pick = pick + i; S.save(); Audio.play('tap', 0.6); }
    }
    y = wy + 24 + (l.length - 1) * 14 + 8 + gap;
    // the Wind of the Day and the book of folds
    var rh = Math.min(38, (by - 8 - y) / 2);
    hair(ui, x, y, w);
    if (row(ui, x, y, w, rh, of(['今日之风', 'Wind of the Day']), rec.score ? fmt(rec.score) : windName(S.dayWind()), { size: 14, next: 1, news: !rec.tries && c.runs > 0 })) this.popups.push({ type: 'day', t: 0 });
    if (row(ui, x, y + rh, w, rh, of(['折谱', 'Book of Folds']), seen() + ' / ' + ALL.length, { size: 14, next: 1 })) { this.go('folds'); return true; }
    if (ui.button(x, by, w, bh, { label: of(['启程', 'Set out']), size: z ? 21 : 18, ls: z ? 10 : 0.5, snd: 'tap' })) { this.g.startMatch({ run: S.beginRun(false) }); return true; }
    return false;
  };

  /** Figure above, what it counts below. */
  function half(ui, x, y, w, big, small) {
    ui.text(big, x + w / 2, y + 12, 17, BONE, { al: 'c', st: 2, sh: 0.6, maxW: w - 6 });
    ui.text(small, x + w / 2, y + 31, 10.5, C.dim, { al: 'c', st: 1, sh: 0.6, maxW: w - 4 });
  }

  /**
   * Names of folds in rows around cx, no wider than w; with lv the depth of each stands below it. Returns the height. each(id, x, y, w) is
   * called for every one of them.
   */
  function names(ui, ids, cx, y, w, size, lh, lv, a, each) {
    var step = zh() ? size * 4.1 : size * 7.6, per = Math.max(1, Math.min(ids.length, Math.floor(w / step))), rows = Math.ceil(ids.length / per), i, k, n, x, f, yy;
    per = Math.ceil(ids.length / rows);
    for (i = 0; i < ids.length; i++) {
      f = F.get(ids[i]); k = Math.floor(i / per); n = Math.min(per, ids.length - k * per); x = cx + (i % per - (n - 1) / 2) * step; yy = y + k * lh;
      var al = a ? a(i) : 1;
      ui.text(of(f.name), x, yy, size, hue(f), { al: 'c', st: 2, sh: 0.6, maxW: step - 6, a: al });
      if (lv) for (n = 0; f.v && n < 3; n++) ui.rect(x - 9 + n * 7, yy + size * 0.5 + 5, 4, 1.6, n < lv[ids[i]] ? hue(f) : BONE, { a: (n < lv[ids[i]] ? 0.95 : 0.2) * al });
      if (each) each(ids[i], x, yy, step, al);
    }
    return rows * lh;
  }

  /** The stored run, unpacked once per text. */
  Screens.prototype._kept = function () {
    var t = S.d.crossing.run;
    if (!this.kept || this.kept.text !== t) this.kept = { text: t, run: S.run() };
    if (!this.kept.run) S.d.crossing.run = '';
    return this.kept.run;
  };

  function stones(ui, cx, y, k, stage, a, fallen) {
    var i, w = 17 * k, x = cx - w * 4, h;
    for (i = 1; i <= X.STAGES; i++) {
      h = (i % X.ACT === 0 ? 13 : 8) * k;
      ui.rect(x + (i - 1) * w - 1.3 * k, y - h / 2, 2.6 * k, h, i < stage ? SAND : (i === stage ? C.red : BONE), { a: a * (i < stage ? 0.9 : (i === stage ? 1 : 0.24)) });
      if (i === stage && !fallen) ui.rect(x + (i - 1) * w - 5 * k, y + h / 2 + 3.4 * k, 10 * k, 1.2 * k, C.red, { a: a });
    }
  }

  /** The panel of the duel: renown, how many a side, ranked or not, the twist of the day. */
  Screens.prototype._wayDuel = function (x, y, w, h) {
    var ui = this.ui, d = S.d, i, tier = D.tierOf(d.rating), z = zh(), bh = 48, by = y + h - bh, gap = Math.max(0, (h - 246) / 4), id, md, on, mw = w / 3;
    var step = tier.next ? T('step' + (tier.div + 1)) : '', fw = ui.text(fmt(d.rating), x + w, y + 13, 15, BONE, { al: 'r', st: 2, sh: 0.6 });
    ui.text(T(tier.name) + (step ? '  ' + step : ''), x, y + 13, 15, tier.hi, { st: 2, sh: 0.6, maxW: w - fw - 14 });
    ui.bar(x, y + 28, w, 2.2, tier.prog, tier.hi, { dk: 1 });
    if (d.streak > 1) ui.text(T('{n} wins in a row', d.streak), x, y + 42, 10.5, C.rose, { st: 1, sh: 0.6 });
    ui.text(tier.next ? T('Next step at {n}', fmt(Math.ceil(tier.next))) : T('The highest tally'), x + w, y + 42, 10.5, C.dim, { al: 'r', st: 1, sh: 0.6, maxW: w * 0.6 });
    y += 54 + gap;
    for (i = 0; i < D.MODE_IDS.length; i++) {
      id = D.MODE_IDS[i]; md = D.MODES[id]; on = d.mode === id;
      ui.text(T(md.name), x + (i + 0.5) * mw, y + 18, z ? 16 : 14, on ? BONE : C.dim, { al: 'c', st: 2, ls: z ? 2 : 0, sh: 0.6, maxW: mw - 6 });
      if (on) ui.rect(x + (i + 0.5) * mw - 9, y + 33, 18, 1.8, C.red);
      if (ui.tapped(x + i * mw, y - 2, mw, 44) && !on) { d.mode = id; S.save(); Audio.play('tap', 0.6); }
    }
    y += 42 + gap;
    hair(ui, x, y, w);
    // the very first duel is a warm-up, see makeRoster()
    ui.text(T(d.ranked ? 'Ranked' : 'Casual'), x, y + 13, 14, BONE, { st: 2, sh: 0.6 });
    ui.text(T(!d.ranked ? 'Your renown stays as it is' : (d.matches < 1 ? 'The first duel is not ranked' : 'Results change your renown')), x, y + 28.5, 10, C.dim, { st: 1, sh: 0.6, maxW: w - 54 });
    var nr = ui.toggle(x + w - 40, y + 9, d.ranked);
    if (nr !== d.ranked) { d.ranked = nr; S.save(); }
    y += 40;
    hair(ui, x, y, w);
    var mut = D.MUTATORS[D.arcadeOf(S.dayNumber())], bonus = d.arcade.date !== S.today();
    var rh = Math.min(38, by - y - 8), two = by - y - 8 >= 72, yw = two ? w : w * 0.42, marks = S.yardMarks();
    if (row(ui, x, y, two ? w : w * 0.52, rh, T("Today's Twist"), two ? T(mut.name) : '', { size: 14, next: 1, news: bonus && d.matches > 1 })) this.popups.push({ type: 'twist', mut: mut, bonus: bonus, t: 0 });
    if (row(ui, two ? x : x + w - yw, two ? y + rh : y, yw, rh, of(['试弩场', 'Practice']), marks ? marks + ' / 9' : '', { size: 14, next: 1 })) this.popups.push({ type: 'yard', t: 0 });
    if (ui.button(x, by, w, bh, { label: of(['出发', 'Duel']), size: z ? 21 : 18, ls: z ? 10 : 0.5, snd: 'tap' })) { this.g.startMatch(); return true; }
    return false;
  };

  /* --------------------------------------------------------- after a run */

  /** Called by the game when a run is over. out as from S.applyCrossing. */
  Screens.prototype.showRun = function (res, out, ups) {
    this.runEnd = { res: res, out: out, run: res.crossing.run, t: 0 };
    this.enter('run');
    if (Audio.sting) Audio.sting(res.crossing.won ? 'win' : 'lose');
    if (ups && ups.length) this.pushLevelUps(ups);
  };

  Screens.prototype._leaveRun = function () { this.runEnd = null; this.go('lobby'); };

  /** What the run was: how far, how well, with which folds, and what it leaves behind. */
  Screens.prototype._run = function () {
    var ui = this.ui, W = ui.W, H = ui.H, e = this.runEnd, z = zh(), cx = W / 2;
    if (!e) { this.go('lobby'); return; }
    if (!this.popups.length) e.t += Math.min(0.05, this.dt || 0.016);
    var run = e.run, out = e.out, d = S.d, c = d.crossing, t = e.t, won = e.res.crossing.won, sp = Math.max(0, Math.min(1, (H - 340) / 120)), y = 22 + sp * 12, i, k, id, l, n, ids = [], ready = t > 0.7;
    function at(a, len) { return M.easeOut(M.clamp01((t - a) / (len || 0.35))); }
    ui.rect(0, 0, W, H, NIGHT, { a: 0.35 });
    ui.fade(0, 0, cx, H, NIGHT, 0, 0.42); ui.fade(cx, 0, cx, H, NIGHT, 0.42, 0);

    ui.text((run.day ? of(['今日之风', 'Wind of the Day']) + '   ·   ' : of(['远行', 'The Crossing']) + '   ·   ') + windName(run.wind), cx, y, 12, SAND, { al: 'c', st: 1, ls: z ? 2 : 0.3, sh: 0.6, a: at(0) });
    y += 33 + sp * 8; k = at(0.05, 0.5);
    ui.text(won ? of(['走完了', 'All nine stages']) : of(['止于第' + T.num(run.stage) + '程', 'Folded at stage ' + run.stage]), cx, y, z ? 38 : 30, won ? 0xffe9bf : BONE, { al: 'c', st: 2, ls: (z ? 14 : 2) * M.lerp(1.4, 1, k), sh: 0.7, a: k });
    y += 38 + sp * 6;
    stones(ui, cx, y, 1.5, won ? 10 : run.stage, at(0.25), true);

    // the score is counted up
    y += 41 + sp * 10; k = at(0.35, 1.1);
    n = ui.text(fmt(Math.round(run.score * k)), cx, y, 40, BONE, { al: 'c', st: 2, sh: 0.7, a: M.clamp01((t - 0.3) / 0.2) });
    var tag = out.record ? of(['新纪录', 'New record']) : (out.day ? of(['今日最高', 'Best today']) : ''), old = run.day ? S.dayRecord().score : c.score;
    if (tag && t > 1.3) ui.seal(cx + n / 2 + 36, y - 2, 44 * M.lerp(1.6, 1, at(1.3, 0.2)), z ? (out.record ? '新' : '今') : '', { round: true, a: at(1.3, 0.15) });
    if (tag && t > 1.3 && !z) ui.icon('star', cx + n / 2 + 36, y - 2, 20, BONE);
    ui.text(tag || of([(run.day ? '今日最高 ' : '最高分 ') + fmt(old), (run.day ? 'Best today ' : 'Best ') + fmt(old)]), cx, y + 28, 11, tag ? SAND : C.dim, { al: 'c', st: 1, sh: 0.6, a: at(1.2) });

    y += 53 + sp * 8;
    l = [[String(run.kills), T('Folded')], [String(run.heads), of(['打中面具', 'On the mask'])], [clock(run.time), of(['用时', 'Time'])], ['+' + fmt(run.xp || out.xp), T('XP')], ['+' + fmt(run.dust || out.shards), T('Stardust')]];
    var cw = Math.min(104, (W - 60) / l.length);
    for (i = 0; i < l.length; i++) { ui.alpha = at(0.7 + i * 0.08); half(ui, cx + (i - l.length / 2) * cw, y - 12, cw, l[i][0], l[i][1]); }
    ui.alpha = 1;

    // the folds of this run; a tap tells what each did
    y += 46 + sp * 10;
    for (id in run.lv) if (F.get(id)) ids.push(id);
    var self = this, many = ids.length > (z ? 11 : 7), fold = many ? (z ? 12.5 : 10.5) : (z ? 14 : 11.5);
    if (many) y -= 8;
    n = names(ui, ids, cx, y, W - 40, fold, 24, run.lv, function (i) { return at(1.0 + i * 0.06); }, function (id, x, yy, step, al) {
      if ((c.seen[id] || 0) === 1) ui.rect(x + step / 2 - 7, yy - 11, 4.5, 4.5, C.red, { r: 2.2, a: al });
      if (ready && ui.tapped(x - step / 2, yy - (many ? 12 : 20), step, many ? 24 : 40)) { Audio.play('tap', 0.6); self.say(of(F.get(id).name) + '  ·  ' + F.say(id, run.lv[id], T.of)); }
    });
    if (many) y += n - 24;

    // what is next: the nearest thing worth another walk
    y += 30 + sp * 10;
    var bw = Math.min(330, W - 80), next = this._nextGoal(run, out, won);
    k = M.easeInOut(M.clamp01((t - 0.9) / 1.2));
    var lv = out.lvlBefore, xp = out.xpBefore + out.xp * k, guard = 0;
    while (xp >= D.xpForLevel(lv) && guard++ < 50) { xp -= D.xpForLevel(lv); lv++; }
    n = ui.text(T('Level {n}', lv), cx - bw / 2, y, 11, C.dim, { st: 1, sh: 0.6, a: at(0.9) }) + 10;
    ui.alpha = at(0.9); ui.bar(cx - bw / 2 + n, y - 1.2, bw - n, 2.4, xp / D.xpForLevel(lv), SAND, { dk: 1 }); ui.alpha = 1;
    ui.text(next, cx, y + 18, 11.5, 0xe2d3b6, { al: 'c', st: 1, sh: 0.6, a: at(1.5), maxW: W - 60 });

    if (!ready) ui.inputOn = false;
    var by = H - 52, up = out.wind > 0;
    if (ui.ghost(cx - 176, by, 142, 40, { label: T('Lobby'), size: 14.5, st: 2, dk: true, snd: 'back' })) { this._leaveRun(); return; }
    if (ui.button(cx - 14, by, 190, 40, { label: run.day ? of(['再试今日之风', 'Try the day again']) : (up ? of(['迎上' + windName(out.wind), 'Into wind ' + out.wind]) : of(['再走一趟', 'Set out again'])), size: 17, ls: z ? 3 : 0.4, a: ready ? 1 : 0.75 })) this.g.startMatch({ run: S.beginRun(!!run.day) });
  };

  /** One sentence about the nearest thing to reach. */
  Screens.prototype._nextGoal = function (run, out, won) {
    var c = S.d.crossing, n = seen(), left = D.xpForLevel(S.d.lvl) - S.d.xp, fresh = 0, id;
    for (id in run.lv) if (F.get(id) && c.seen[id] === 1) fresh++;
    if (out.wind) return of([windName(out.wind) + '开了：' + X.WINDS[out.wind][0], 'Wind ' + out.wind + ' is open: ' + X.WINDS[out.wind][1]]);
    if (!won && run.stage % X.ACT === 0 && D.STORY[run.at.who]) return of(['守关的是' + T(D.STORY[run.at.who].warden) + '。过了他，又是一程天地。', T(D.STORY[run.at.who].warden) + ' held the gate. Behind it lies another court.']);
    if (!won && run.stage >= 7) return of(['离终点只差 ' + (X.STAGES - run.stage + 1) + ' 程。', (X.STAGES - run.stage + 1) + ' stages short of the end.']);
    if (left < 260) return of(['再得 ' + left + ' 修为，升到 ' + (S.d.lvl + 1) + ' 级。', left + ' XP to level ' + (S.d.lvl + 1) + '.']);
    if (fresh) return of(['折谱添了 ' + fresh + ' 道，共 ' + n + ' / ' + ALL.length + '。', fresh + ' new in the Book of Folds: ' + n + ' of ' + ALL.length + '.']);
    return of(['折谱已有 ' + n + ' / ' + ALL.length + '。不同门派的两道折法，会合成一道。', 'Book of Folds: ' + n + ' of ' + ALL.length + '. Folds of two schools can join into one.']);
  };

  /* -------------------------------------------------------- book of folds */

  Screens.prototype._folds = function () {
    var ui = this.ui, W = ui.W, H = ui.H, c = S.d.crossing, z = zh(), L = ui.safeL + 24, R = W - ui.safeR - 24, i, k, self = this;
    ui.rect(0, 0, W, H, NIGHT, { a: 0.5 });
    this._header('Book of Folds');
    var thin = W < 740, lab = z ? 38 : (thin ? 30 : 50), air = thin ? 11 : 26, bw = Math.min(z ? 54 : 62, (R - L - lab - air * 2 - (z ? 150 : (thin ? 122 : 190))) / 10), y0 = 72 + Math.max(0, (H - 420) * 0.25), rh = Math.min(56, (H - y0 - 16) / 5), dx, x2;
    if (!this.foldSel || !F.get(this.foldSel)) this.foldSel = Object.keys(c.seen)[0] || 'silt';
    function cell(id, x, y, w) {
      var f = F.get(id), n = c.seen[id] || 0, on = self.foldSel === id;
      if (on) ui.rect(x + 2, y + 3, w - 4, rh - 8, 0xf3dfba, { a: 0.10, r: 1 });
      if (on) ui.rect(x + w / 2 - 8, y + rh - 7, 16, 1.6, C.red);
      var nm = n ? of(f.name) : (z ? '？' : '?'), sz = z ? 14.5 : 10.5, l = z || !n ? [nm] : ui.wrap(nm, sz, 2, w - 4);
      for (var q = 0; q < l.length; q++) ui.text(l[q], x + w / 2, y + rh / 2 - 3 + (q - (l.length - 1) / 2) * 12, sz, n ? hue(f) : C.faint, { al: 'c', st: 2, maxW: w - 3, sh: 0.5 });
      if (ui.tapped(x, y, w, rh)) { self.foldSel = id; Audio.play('tap', 0.6); }
    }
    for (i = 0; i < F.SCHOOL_IDS.length; i++) {
      var s = F.SCHOOLS[F.SCHOOL_IDS[i]], y = y0 + i * rh, m = 0;
      ui.text(s.glyph, L + 13, y + rh / 2 - 3, 24, s.col, { al: 'c', st: 3, sh: 0.5 });
      for (k = 0; k < F.FOLD_IDS.length; k++) if (F.FOLDS[F.FOLD_IDS[k]].school === F.SCHOOL_IDS[i]) cell(F.FOLD_IDS[k], L + lab + (m++) * bw, y, bw);
      hair(ui, L, y + rh - 2, lab + 6 * bw, 0.18);
    }
    x2 = L + lab + 6 * bw + air;
    ui.text(of(['合折', 'Joint']), x2 + 4, y0 + 10, 12, C.dim, { st: 1, ls: z ? 2 : 0 });
    for (k = 0; k < F.DUO_IDS.length; k++) cell(F.DUO_IDS[k], x2 + (k % 4) * bw, y0 + rh * 0.4 + Math.floor(k / 4) * rh, bw);
    ui.text(of(['契', 'Pacts']), x2 + 4, y0 + rh * 2.62, 12, C.dim, { st: 1 });
    for (k = 0; k < F.PACT_IDS.length; k++) cell(F.PACT_IDS[k], x2 + (k % 4) * bw, y0 + rh * 2.9 + Math.floor(k / 4) * rh, bw);

    // the chosen one
    dx = x2 + 4 * bw + air;
    var dw = R - dx, dh = Math.min(rh * 5, 290), f = F.get(this.foldSel), known = c.seen[this.foldSel] || 0, col = hue(f), cy = y0 + 4, l, t;
    if (dw < 110) return;
    ui.sheet(dx, cy, dw, dh, {});
    var mx = dx + dw / 2;
    if (f.of) { ui.text(F.SCHOOLS[f.of[0]].glyph, mx - 17, cy + 36, 32, F.SCHOOLS[f.of[0]].col, { al: 'c', st: 3 }); ui.text(F.SCHOOLS[f.of[1]].glyph, mx + 17, cy + 39, 32, F.SCHOOLS[f.of[1]].col, { al: 'c', st: 3 }); }
    else ui.text(f.glyph, mx, cy + 37, 40, col, { al: 'c', st: 3 });
    ui.text(known ? of(f.name) : of(['还没遇到', 'Not met yet']), mx, cy + 77, z ? 18 : 15, BONE, { al: 'c', st: 2, ls: z ? 3 : 0.2, maxW: dw - 20 });
    ui.fade(dx + 16, cy + 94, dw / 2 - 16, 0.8, 0xf3dfba, 0, 0.3); ui.fade(mx, cy + 94, dw / 2 - 16, 0.8, 0xf3dfba, 0.3, 0);
    y = cy + 111;
    t = known ? (f.v ? of(f.text).replace('{n}', f.v.join(' / ')) : of(f.text)) : (f.of ? of(['先各学一道' + of(F.SCHOOLS[f.of[0]].name) + '和' + of(F.SCHOOLS[f.of[1]].name) + '，它才会出现。', 'It turns up once you know a fold of ' + F.SCHOOLS[f.of[0]].name[1] + ' and one of ' + F.SCHOOLS[f.of[1]].name[1] + '.']) :
      (f.pact ? of(['走立契的路，才会遇到。', 'Take a road that offers a pact.']) : of(['走' + of(F.SCHOOLS[f.school].name) + '的路，多半会遇到。', 'Roads that pay in ' + F.SCHOOLS[f.school].name[1] + ' are where to look.'])));
    l = ui.wrap(t, 12, 0, dw - 26, true);
    for (i = 0; i < l.length; i++) ui.text(l[i], mx, y + i * 17.5, 12, 0xd9cbb0, { al: 'c', st: 0 });
    y += l.length * 17.5 + 4;
    if (known && f.price) { l = ui.wrap(of(f.price), 12, 0, dw - 26, true); for (i = 0; i < l.length; i++) ui.text(l[i], mx, y + i * 17, 12, C.rose, { al: 'c', st: 0 }); }
    if (known) ui.text(of(['学过 ' + known + ' 次', known === 1 ? 'Learnt once' : 'Learnt ' + known + ' times']), mx, cy + dh - 17, 10.5, C.mute, { al: 'c', st: 1 });
  };

  /* --------------------------------------------------------------- popups */

  var popup = Screens.prototype._popup;
  Screens.prototype._popup = function () {
    var ui = this.ui, p = this.popups[0], W = ui.W, z = zh(), w, h, y, l, i, self = this;
    if (p.type !== 'ask' && p.type !== 'day') return popup.call(this);
    if (p.type === 'day') {
      var rec = S.dayRecord(), wind = S.dayWind(), kept = S.d.crossing.run, hrs = 24 - new Date().getHours();
      p.title = of(['今日之风', 'Wind of the Day']);
      p.text = of(['今天人人走的是同一条路：同样的岔道，同样的折法。风力' + T.num(wind) + '级，想走几趟都行，只记最好的一趟。', 'Today everybody walks the same road: the same forks, the same folds, wind ' + wind + '. Try as often as you like, the best run counts.']);
      p.foot = rec.score ? of(['今日最高 ' + fmt(rec.score) + '，走了 ' + rec.tries + ' 趟', 'Best today ' + fmt(rec.score) + ', ' + rec.tries + (rec.tries === 1 ? ' try' : ' tries')]) : of(['离换风还有 ' + hrs + ' 小时', hrs + ' h until the wind turns']);
      if (kept) p.foot = of(['停在路上的那一趟会先放下', 'The run you are resting on will be left behind']);
      p.yes = of(['启程', 'Set out']);
    }
    w = Math.min(380, W - 40); l = ui.wrap(p.text, 12.5, 0, w - 56, true); h = 134 + l.length * 19 + (p.foot ? 22 : 0);
    this._letter(w, h, p.t, true); if (this.popups[0] !== p) { ui.alpha = 1; return; }
    y = this._ly;
    ui.text(p.title, W / 2, y + 34, 18, C.ink, { al: 'c', st: 2, ls: z ? 4 : 0.4 });
    for (i = 0; i < l.length; i++) ui.text(l[i], W / 2, y + 66 + i * 19, 12.5, 0xd9cbb0, { al: 'c', st: 0 });
    if (p.foot) ui.text(p.foot, W / 2, y + 70 + l.length * 19, 11, SAND, { al: 'c', st: 1 });
    if (ui.ghost(W / 2 - 148, y + h - 52, 130, 36, { label: of(['再想想', 'Not now']), size: 14, st: 2, dk: 1, snd: 'back' })) this.popups.shift();
    else if (ui.button(W / 2 + 2, y + h - 52, 146, 36, { label: p.yes, size: 16, ls: z ? 4 : 0.4 })) {
      this.popups.shift();
      if (p.act) p.act();
      if (p.type === 'day') { if (S.d.crossing.run) S.dropRun(); self.kept = null; this.g.startMatch({ run: S.beginRun(true) }); }
    }
    ui.alpha = 1;
  };
};
