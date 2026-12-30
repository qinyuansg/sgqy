'use strict';
/**
 * Menu screens, part two: the story letter and its cards, the Foldfire Book and the results of a match.
 */
var M = require('./math');
var D = require('./data');
var UI = require('./ui');
var S = require('./save');
var Art = require('./art');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL, fmt = UI.fmt;
var NIGHT = 0x0c0806;
var PER_PAGE = 6;
// the two faces of an accordion fold: one turned to the light, one away from it (left edge, right edge)
var LEAF = [[0xf0e2c8, 0xdac5a0], [0xcab28a, 0xe0ccaa]], PEN = 0x241a13, PEN2 = 0x6a5440, PEN3 = 0x9c8767;       // the letter is the one thing of paper in all the menus
var STELE = [[0x2b221b, 0x15100c], [0x1f1813, 0x0e0a08]];
var OPEN = ['\u201c', '\u201d'], OPEN_ZH = ['「', '」'];

function quote(pair) { var q = T.lang === 'zh' ? OPEN_ZH : OPEN; return q[0] + T.of(pair) + q[1]; }
function other(house) { return house === 'hart' ? 'ibis' : 'hart'; }
/** The light on the painting of a card; it is dimmed behind the sheet of the letter. */
function light(ln) { return ln.fold >= 0 ? 0x8d8078 : (ln.col || 0xffffff); }

module.exports = function (Screens) {

  /* ---------------------------------------------------------- story cards */

  /**
   * Full-screen cards. lines = [{ art, t: [Chinese, English], who: chapter whose rival speaks, fold: chapter whose line of the
   * letter this is }]. kind: prologue | replay | intro | fold | epilogue. Set this.cards.then for what follows.
   */
  Screens.prototype.startCards = function (lines, kind) {
    this.cards = { lines: lines, i: 0, t: 0, kind: kind, then: null, shown: false, prevT: 0 };
    Audio.play('card', 0.7); Audio.play('story', 0.8);       // a leaf, a stroke of the brush, two strings
  };

  /** cancel = the player went back instead of forward: a duel that was about to start does not. */
  Screens.prototype._endCards = function (cancel) {
    var c = this.cards;
    this.cards = null;
    if (c.kind === 'prologue') S.storySeen();
    if (c.then && !(cancel && c.kind === 'intro')) c.then();
  };

  /** Cards after the first victory in a chapter: the rival's last word and the line that the fold reveals. */
  Screens.prototype.foldCards = function (i) {
    var c = D.STORY[i];
    return [{ art: c.art, t: c.win, who: i }, { art: 'letter', t: c.fold, fold: i }];
  };

  Screens.prototype._startChapter = function (i) {
    var g = this.g, c = D.STORY[i];
    if (i < S.d.story.done) { g.startMatch({ story: i }); return; }
    this.startCards([{ art: c.art, t: c.open }, { art: c.art, t: c.say, who: i }], 'intro');
    this.cards.then = function () { g.startMatch({ story: i }); };
  };

  Screens.prototype._cards = function () {
    var ui = this.ui, c = this.cards, W = ui.W, H = ui.H, n = c.lines.length, i, ln = c.lines[c.i], zh = T.lang === 'zh';
    var a = M.clamp01(c.t / (c.i ? 0.7 : 0.45)), ta = M.clamp01((c.t - 0.15) / 0.5), prev = c.i ? c.lines[c.i - 1] : null, same = prev && prev.art === ln.art;
    c.shown = c.i > 0 || c.t > 0.5;
    if (prev && a < 1 && !same) Art.pic(ui, prev.art, 0, 0, W, H, { pan: c.prevT + c.t, col: light(prev) });
    Art.pic(ui, ln.art, 0, 0, W, H, { pan: same ? c.prevT + c.t : c.t, a: same ? 1 : a, col: light(ln) });
    Art.weather(ui, ln.art, this.time, 0.75 * a);
    ui.rect(0, 0, W, 70, NIGHT, { a: 0.55 * a, a2: 0 });
    ui.rect(0, H * 0.42, W, H * 0.58 + 1, NIGHT, { a: 0, a2: 0.95 * a });
    ui.rect(0, H * 0.7, W, H * 0.3 + 1, NIGHT, { a: 0, a2: 0.6 * a });

    var head = c.kind === 'epilogue' ? 'Epilogue' : (c.kind === 'intro' || c.kind === 'fold' ? '' : 'Prologue');
    if (head && zh) ui.seal(ui.safeL + 40, 38, T(head).length > 1 ? 38 : 32, T(head), { a: 0.95 * a });
    else if (head) {
      ui.text(T(head), ui.safeL + 26, 31, 14, C.leaf, { st: 2, ls: 1.5, sh: 0.6, a: a });
    }

    if (ln.fold >= 0) this._foldCard(ln, c.t, W, H);
    else {
      var size = zh ? 19 : 17.5, lh = zh ? 30 : 26, mw = Math.min(W - 120, zh ? 620 : 640), str = T.of(ln.t), lines = ui.wrap(str, size, 2, mw, true), y;
      // two lines at the most: on narrow screens a little smaller rather than three lines
      while (lines.length > 2 && size > 14) { size -= 0.5; lh -= 0.6; lines = ui.wrap(str, size, 2, mw, true); }
      y = H - 62 - (lines.length - 1) * lh / 2;
      if (ln.who >= 0) {
        // the rival speaks: mask of the other house, name, office
        var w = D.STORY[ln.who], nm = T(w.warden), of = T(w.title), nw = ui.measure(nm, 16, 2) + ui.measure(of, 11, 1) + 12, nx = W / 2 - nw / 2 + 18, ny = y - lh / 2 - 24;
        ui.icon(other(S.d.courier), nx - 27, ny, 27, C.enemy, ta, 0, { ol: 0.4 });
        ui.text(nm, nx, ny, 16, C.leaf, { st: 2, sh: 0.6, a: ta });
        ui.text(of, nx + ui.measure(nm, 16, 2) + 12, ny + 1, 11, C.dim, { st: 1, sh: 0.6, a: ta });
      }
      for (i = 0; i < lines.length; i++) ui.text(lines[i], W / 2, y + i * lh + (1 - M.easeOut(ta)) * 8, size, 0xfff6e4, { al: 'c', st: 2, sh: 0.7, a: M.clamp01((c.t - 0.15 - i * 0.22) / 0.5), ls: zh ? 1 : 0 });
    }

    for (i = 0; i < n; i++) ui.rect(W / 2 + (i - (n - 1) / 2) * 16 - 5, H - 19, 10, 2.4, i === c.i ? C.redHi : C.text, { a: i === c.i ? 1 : 0.35, r: 1 });
    if (c.t > 1.2) ui.icon('next', W / 2 + n * 8 + 14 + Math.sin(this.time * 4) * 1.6, H - 18, 12, C.text, 0.8);
    if (n > 1 && ui.ghost(W - ui.safeR - 86, H - 40, 70, 30, { label: T('Skip'), size: 12, dk: true, a: 0.85, snd: 'back' })) { this._endCards(false); return; }
    if (c.t > 0.35 && ui.tapped(0, 0, W, H, true)) {
      if (c.i + 1 >= n) { this._endCards(false); return; }
      c.i++; c.prevT = same ? c.prevT + c.t : c.t; c.t = 0;
      Audio.play('card', 0.6);
    }
  };

  /** The line of the letter that has just been unfolded, on its own sheet. */
  Screens.prototype._foldCard = function (ln, t, W, H) {
    var ui = this.ui, zh = T.lang === 'zh', k = M.easeOut(M.clamp01((t - 0.15) / 0.7)), str = T.of(ln.t), ta = M.clamp01((t - 0.6) / 0.6), i, w, h, y;
    if (zh) {
      var lines = ui.columns(str, 9), cols = lines.length, sz = 24, cw = 40;
      w = Math.max(3, cols) * cw + 44; h = Math.min(H - 70, 268); y = H / 2 - h / 2 - 10;
      this._openSheet(W / 2, y, w, h, k);
      if (ta <= 0) return;
      for (i = 0; i < cols; i++) ui.textV(lines[i], W / 2 + ((cols - 1) / 2 - i) * cw, y + 24, sz, PEN, { st: 3, gap: 0.08, a: M.clamp01((t - 0.6 - i * 0.35) / 0.6) });
      ui.seal(W / 2 - w / 2 + 25, y + h - 27, 25, '第' + T.num(ln.fold + 1), { a: M.clamp01((t - 1.4) / 0.3) });
    } else {
      w = Math.min(W - 120, 470); h = 168; y = H / 2 - h / 2 - 12;
      this._openSheet(W / 2, y, w, h, k);
      if (ta <= 0) return;
      ui.text(T('Fold {n}', T.num(ln.fold + 1)), W / 2, y + 30, 12, C.red, { al: 'c', st: 2, a: ta });
      var ls = ui.wrap(str, 20, 2, w - 80, true);
      for (i = 0; i < ls.length; i++) ui.text(ls[i], W / 2, y + h / 2 + 8 + (i - (ls.length - 1) / 2) * 28, 20, PEN, { al: 'c', st: 2, a: M.clamp01((t - 0.6 - i * 0.3) / 0.6) });
      ui.seal(W / 2 + w / 2 - 27, y + h - 27, 25, '折', { a: M.clamp01((t - 1.4) / 0.3) });
    }
  };

  /** A folded sheet that opens sideways; k = 0..1. */
  Screens.prototype._openSheet = function (cx, y, w, h, k) {
    var ui = this.ui, n = 4, lw = w / n * k, tilt = (1 - k) * 14 + 3, i;
    ui.rect(cx - w * k / 2 + 2, y + 6, w * k - 4, h, 0x050305, { a: 0.5 * k, soft: 14, r: 4 });
    for (i = 0; i < n; i++) ui.leaf(cx + (i - n / 2) * lw, y, lw + 0.6, h, i % 2 ? tilt : 0, i % 2 ? 0 : tilt, LEAF[i % 2][0], { c2: LEAF[i % 2][1] });
  };

  /* ----------------------------------------------------------------- story */

  Screens.prototype._story = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, zh = T.lang === 'zh', done = d.story.done, n = D.STORY.length;
    if (this.storySel < 0) this.storySel = Math.min(done, n - 1);
    var gb = zh ? 58 : 70, hx = this._header('The Letter of Eight Folds', done >= n ? gb * 2 + 26 : gb + 20) + 14;
    if (ui.ghost(hx, 11, gb, 28, { label: T('Prologue'), size: 11.5, dk: true })) this.startCards(D.PROLOGUE, 'replay');
    if (done >= n && ui.ghost(hx + gb + 6, 11, gb, 28, { label: T('Epilogue'), size: 11.5, dk: true })) this.startCards(D.EPILOGUE, 'epilogue');

    var x = ui.safeL + 14, y0 = 60, R = W - ui.safeR - 14, gw = W < 740 ? 246 : Math.min(320, Math.max(272, W * 0.34)), lw = R - gw - 16 - x, h = H - y0 - 18, fw = lw / n, them = other(d.courier);
    ui.rect(x + 3, y0 + 9, lw - 6, h, 0x050305, { a: 0.55, soft: 9, r: 3 });
    for (i = 0; i < n; i++) {
      var ch = D.STORY[i], fx = x + i * fw, cx = fx + fw / 2, open = i < done, next = i === done, sel = this.storySel === i, tone = LEAF[i % 2], dim = open || next ? 1 : 0.84;
      ui.leaf(fx, y0, fw + 0.6, h, i % 2 ? 6 : 0, i % 2 ? 0 : 6, ui._shade(tone[0], dim), { c2: ui._shade(tone[1], dim) });
      if (sel) { ui.rect(fx + 1.5, y0 + 8, fw - 3, h - 9, C.red, { stroke: 1.5, r: 2 }); ui.icon('tri', cx, y0 + h + 8, 10, C.redHi, 1, Math.PI); }
      ui.text(zh ? '第' + T.num(i + 1) + '折' : ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i], cx, y0 + 22, zh ? 12 : 13, open ? C.red : (next ? PEN : PEN3), { al: 'c', st: 2, maxW: fw - 8 });
      if (open) this._foldLine(T.of(ch.fold), cx, y0 + 38, fw, h - 84, zh);
      else if (next) {
        var p = 1 + Math.sin(this.time * 2.6) * 0.035;
        ui.seal(cx, y0 + h * 0.44, Math.min(42, fw - 6) * p, '折', { round: true });
      } else ui.icon('lock', cx, y0 + h * 0.44, 17, PEN3, 0.75);
      var two = ui.caption(T(ch.warden), cx, y0 + h - 14, fw < 54 ? 10 : 11, open || next ? PEN : PEN3, fw - 6, 1) > 1;
      ui.icon(them, cx, y0 + h - (two ? 40 : 35), Math.min(24, fw * 0.5), open || next ? PEN : PEN3, open || next ? 0.9 : 0.5);
      if (ui.tapped(fx, y0, fw, h) && !sel) { this.storySel = i; Audio.play('tap', 0.6); }
    }
    this._chapterSheet(this.storySel, R - gw, y0 - 4, gw, h + 10);
  };

  /** One line of the letter written on a leaf: in columns from right to left, or wrapped for Latin script. */
  Screens.prototype._foldLine = function (str, cx, y, w, h, zh) {
    var ui = this.ui, i;
    if (!zh) { ui.textBox(str, cx, y, Math.min(11.5, w * 0.2), PEN, w - 8, h, { al: 'c', st: 2, lh: 1.32, maxW: w - 7 }); return; }
    var sz = Math.min(16, w * 0.27), l = ui.columns(str, Math.max(6, Math.min(10, Math.floor(h / (sz * 1.08)))));
    if (l.length > 2) sz = Math.min(sz, (w - 6) / (l.length * 1.3));
    for (i = 0; i < l.length; i++) ui.textV(l[i], cx + ((l.length - 1) / 2 - i) * sz * 1.36 - sz * 0.08, y, sz, PEN, { st: 3, gap: 0.08 });
  };

  /** Everything about the chosen chapter: rival, court, twist, reward, start. */
  Screens.prototype._chapterSheet = function (i, x, y, w, h) {
    var ui = this.ui, d = S.d, c = D.STORY[i], done = d.story.done, beaten = i < done, locked = i > done, p = 14, zh = T.lang === 'zh', ph = Math.max(70, Math.min(120, h * 0.27));
    ui.sheet(x, y, w, h, { corner: 0 });
    Art.pic(ui, c.art, x + 8, y + 8, w - 16, ph, { pan: this.time * 0.4, col: locked ? 0x8a8078 : 0xffffff });
    ui.rect(x + 8, y + 8 + ph * 0.3, w - 16, ph * 0.7, NIGHT, { a: 0, a2: 0.88 });
    ui.rect(x + 8, y + 8, w - 16, ph, C.leaf2, { stroke: 0.9 });
    ui.text(T('Fold {n}', T.num(i + 1)) + ' · ' + T(D.MAPS[c.map].name), x + p + 6, y + ph - 22, 10.5, C.leaf, { st: 1, sh: 0.6, maxW: w - p * 2 - 12 });
    ui.text(T(c.name), x + p + 6, y + ph - 4, 18, C.text, { st: 2, sh: 0.6, maxW: w - p * 2 - 12 });
    if (beaten) ui.seal(x + w - 32, y + 32, 34, zh ? '已拆' : '折', { frame: false });

    // from here down everything is measured from the button upwards, so short screens lose air, not text
    var by = y + h - 50, bh = 38, ty = y + ph + 22, ry = by - 20, mut = c.mut ? D.MUTATORS[c.mut] : null;
    var ml = mut ? ui.wrap(T(mut.desc), 9.5, 0, w - p * 2 - 38, true) : null, mh = mut ? 19.5 + ml.length * 11.5 : 0, my = mut ? ry - 7 - mh : ry - 6;
    var words = locked ? T('This fold is still sealed.') : quote(beaten ? c.win : c.say), tw = w - p * 2, room = my - ty - 16;
    var place = locked ? [] : ui.wrap(T.of(c.open), 10.5, 0, tw, true), ph2 = place.length * 15.5 + 7;
    if (place.length && ui.wrap(words, 12, 0, tw, false).length * 17 + ph2 <= room) {
      // the place first, as long as there is room for it
      for (var j = 0; j < place.length; j++) ui.text(place[j], x + p, ty - 2 + j * 15.5, 10.5, C.soft, { st: 0 });
      ty += ph2;
    }
    ui.text(T(c.warden), x + p, ty, 15, C.ink, { st: 2 });
    ui.text(T(c.title), x + p + ui.measure(T(c.warden), 15, 2) + 9, ty + 1, 10.5, C.soft, { st: 1 });
    ui.textBox(words, x + p, ty + 10, 12, C.ink, tw, my - ty - 16, { st: 0, lh: 1.42, bal: true });
    if (mut) {
      ui.rect(x + p, my - 5, w - p * 2, mh, 0x8a6a45, { a: 0.16, r: 2 });
      ui.icon(mut.icon, x + p + 16, my - 5 + mh / 2, 20, C.red);
      ui.text(T(mut.name), x + p + 33, my + 4, 11.5, C.ink, { st: 2 });
      for (var k = 0; k < ml.length; k++) ui.text(ml[k], x + p + 33, my + 17.5 + k * 11.5, 9.5, C.soft, { st: 0 });
    }
    if (beaten) ui.text(T('Play it again whenever you like.'), x + p, ry + 3, 11, C.soft, { st: 0, maxW: w - p * 2 });
    else { ui.text(T('First win'), x + p, ry + 3, 11, C.soft, { st: 1 }); this._rewardRow(c.reward, x + p + ui.measure(T('First win'), 11, 1) + 12, ry + 3, 12, { al: 'l', maxW: w - p * 2 - ui.measure(T('First win'), 11, 1) - 10 }); }
    if (locked) ui.button(x + p, by, w - p * 2, bh, { label: T('Open fold {n} first', T.num(done + 1)), icon: 'lock', dis: true, size: 13 });
    else if (ui.button(x + p, by, w - p * 2, bh, { label: T(beaten ? 'Duel again' : 'Accept the duel'), kind: beaten ? 'ink' : 'red', size: 16, ls: zh ? 2 : 0.3, sub: T('First to 3 rounds') })) this._startChapter(i);
  };

  /* ---------------------------------------------------------------- season */

  /** The opening of the book that holds the next page to collect. */
  function openPage() { var n = D.SEASON.tiers.length; return Math.floor(Math.min(S.d.season.claimed, n - 1) / PER_PAGE); }

  /** Pages are collected in order: every open one up to the page that was tapped. */
  Screens.prototype._claimSeason = function (upTo) {
    var sum = { shards: 0, cores: 0, capsules: 0 }, got = 0, items = [], rs, last = 0;
    while (S.d.season.claimed < upTo && (rs = S.claimSeason())) {
      got++; last = rs.tier;
      var r = rs.reward;
      sum.shards += r.shards || 0; sum.cores += r.cores || 0; sum.capsules += r.capsules || 0;
      if (r.finish) items.push({ finish: r.finish });
      if (r.palette) items.push({ palette: r.palette });
    }
    if (!got) return;
    if (sum.shards || sum.cores || sum.capsules) this.pushReward(got > 1 ? T('Pages collected') : T('Page {n}', last), sum);
    for (var i = 0; i < items.length; i++) this.pushReward(T(items[i].finish ? 'A new finish' : 'A new dye'), items[i]);
    this.seasonPage = openPage();
  };

  Screens.prototype._season = function () {
    var ui = this.ui, W = ui.W, H = ui.H, i, zh = T.lang === 'zh';
    var st = S.seasonState(), tiers = D.SEASON.tiers, pages = Math.ceil(tiers.length / PER_PAGE);
    this._header('Foldfire Book');
    if (this.seasonPage < 0) this.seasonPage = openPage();
    var x = ui.safeL + 14, y0 = 56, w = W - ui.safeR - 14 - x, th = 58, full = st.tier >= st.max, bw = 132;

    ui.sheet(x, y0, w, th, { corner: 0 });
    ui.icon('star', x + 30, y0 + th / 2, 32, C.red);
    ui.text(T('Page {n}', st.tier + ' / ' + st.max), x + 56, y0 + 21, 17, C.ink, { st: 2 });
    ui.text(full ? T('Every page is yours') : T('{n} XP to the next page', fmt(st.per - st.into)), x + 56, y0 + 41, 10.5, C.soft, { st: 0 });
    var bx = x + 56 + Math.max(150, ui.measure(full ? T('Every page is yours') : T('{n} XP to the next page', '000'), 10.5, 0) + 20), bl = x + w - bw - 28 - bx;
    ui.bar(bx, y0 + 18, bl, 8, full ? 1 : st.into / st.per, C.gold);
    ui.text(T('Any mode earns XP. The book has no deadline.'), bx, y0 + 41, 10.5, C.soft, { st: 0, maxW: bl });
    if (ui.button(x + w - bw - 14, y0 + 11, bw, 36, { label: T('Collect all') + (st.claimable ? ' · ' + st.claimable : ''), dis: st.claimable <= 0, size: 14, snd: 'claim' })) this._claimSeason(st.tier);

    // one opening of the book: six leaves
    var cy = y0 + th + 16, ch = H - cy - 32, aw = 44, gx = x + aw, gw = w - aw * 2, cw = gw / PER_PAGE, pg = this.seasonPage;
    if (pg > 0 && ui.iconBtn('back', x + 18, cy + ch / 2, 22, C.leaf, { snd: 'card', ol: 0.4 })) this.seasonPage--;
    if (pg < pages - 1 && ui.iconBtn('next', x + w - 18, cy + ch / 2, 22, C.leaf, { snd: 'card', ol: 0.4 })) this.seasonPage++;
    ui.rect(gx + 3, cy + 9, gw - 6, ch, 0x050305, { a: 0.55, soft: 9, r: 3 });
    for (i = 0; i < PER_PAGE; i++) {
      var ti = pg * PER_PAGE + i, r = tiers[ti], lx = gx + i * cw, cx = lx + cw / 2;
      var claimed = ti < st.claimed, ready = !claimed && ti < st.tier, big = !!(r.finish || r.palette), tone = STELE[i % 2], fade = claimed ? 0.5 : 1, iy = cy + ch * 0.35, ny = cy + ch * 0.56;
      ui.leaf(lx, cy, cw + 0.6, ch, i % 2 ? 6 : 0, i % 2 ? 0 : 6, tone[0], { c2: tone[1] });
      if (big) ui.rect(lx + 2, cy + 2, cw - 4, ch * 0.55, 0xe8b45c, { a: 0.12, a2: 0 });
      ui.fade(lx + 3, cy + (i % 2 ? 6 : 1), cw - 6, 1, big ? 0xffdf9a : 0xf3dfba, big ? 0.9 : 0.4, 0.05);
      ui.text(zh ? '第 ' + (ti + 1) + ' 页' : T('Page {n}', ti + 1), cx, cy + 22, 11, claimed ? C.faint : C.red, { al: 'c', st: 1, maxW: cw - 12 });
      if (r.finish) this.chip(D.FINISHES[r.finish], cx, iy, Math.min(56, cw * 0.62), 34, fade);
      else if (r.palette) this.cloth(D.PALETTES[r.palette], cx, iy, 48, 40, fade);
      else ui.icon(r.capsules ? 'capsule' : (r.cores ? 'core' : 'shard'), cx, iy, 38, r.capsules ? 0xc07a4e : (r.cores ? C.red : C.gold), fade);
      var big1 = r.finish ? T(D.FINISHES[r.finish].name) : (r.palette ? T(D.PALETTES[r.palette].name) : (r.capsules ? '×' + r.capsules : (r.cores ? '×' + r.cores : fmt(r.shards))));
      var small = r.finish ? T('Finish') : (r.palette ? T('Robe dye') : (r.capsules ? T('Lacquer case') : (r.cores ? T("Maker's Seal") : T('Stardust'))));
      if (!big) ui.text(big1, cx, ny, 16, C.ink, { al: 'c', st: 2, a: fade, maxW: cw - 10 });
      ui.text(small, cx, ny + (big && ui.caption(big1, cx, ny, 13.5, C.ink, cw - 18, 2, fade) > 1 ? 22 : 17), 10.5, C.soft, { al: 'c', st: 0, a: fade, maxW: cw - 8 });
      if (r.capsules && (r.cores || r.finish)) {
        // the second part of a double reward
        var ex = r.finish ? 'capsule' : 'core';
        ui.icon(ex, cx - 9, ny + 33, 14, ex === 'core' ? C.red : 0xc07a4e, fade); ui.text('×' + (r.finish ? r.capsules : r.cores), cx + 2, ny + 33, 10.5, C.ink, { st: 1, a: fade });
      }
      if (claimed) ui.icon('check', cx, cy + ch - 25, 13, C.leaf, 0.8);
      else if (ready) {
        // the whole leaf takes the tap, the button only shows it
        var hit = ui.tapped(lx, cy, cw, ch);
        ui.button(lx + 9, cy + ch - 41, cw - 18, 28, { label: T('Collect'), size: 13 });
        if (hit) { ui.onClick('claim'); this._claimSeason(ti + 1); }
      } else ui.icon('lock', cx, cy + ch - 25, 14, C.faint, 0.8);
    }
    for (i = 0; i < pages; i++) ui.rect(W / 2 + (i - (pages - 1) / 2) * 17 - 5.5, H - 14, 11, 2.6, i === pg ? C.redHi : C.text, { a: i === pg ? 1 : 0.4, r: 1 });
  };

  /* --------------------------------------------------------------- results */

  Screens.prototype._leaveResults = function () {
    var story = this.result && this.result.res.story >= 0;
    this.result = null;
    this.go(story ? 'story' : 'lobby');
  };

  /** The stamp of an honour: black, cinnabar or gold. No honour: black, for a text on top. */
  Screens.prototype._stamp = function (d, cx, cy, r, a) {
    this.ui.mark('sealr', cx - r, cy - r, r * 2, r * 2, !d || d.tier < 2 ? 0x3a2c25 : (d.tier > 2 ? C.gold : C.red), a);
    if (d) this.ui.icon(d.icon, cx, cy, r * 1.12, 0xfbeed6, a);
  };

  /**
   * Honours earned in this match as a row of stamps, the rarest first: a tap tells what for. What finds no place in the row
   * is counted at its end. The heading opens the list of all honours.
   */
  Screens.prototype._honours = function (x, y, w, res) {
    var ui = this.ui, ids = [], i, n, step, sz, t = this.result.t, rest = '';
    for (i = 0; i < D.MEDAL_IDS.length; i++) if (res.medals && res.medals[D.MEDAL_IDS[i]]) ids.push(D.MEDAL_IDS[i]);
    if (!ids.length) return 0;
    ids.sort(function (a, b) { return D.MEDALS[b].tier - D.MEDALS[a].tier; });
    n = this._head('Honours', x, y + 7, '+' + (res.medalXp || 0) + ' ' + T('XP'), x + w);
    ui.icon('info', x + 21 + n, y + 7, 12, C.faint);
    if (t > 0.8 && ui.tapped(x - 4, y - 28, n + 40, 44)) { Audio.play('tap', 0.6); this.toast = null; this.popups.push({ type: 'guide', fame: 1, t: 0 }); }
    step = M.clamp(w / ids.length, 24, 44); sz = Math.min(34, step - 2);
    n = Math.floor(w / step + 0.01);
    if (n < ids.length) for (i = n - 1; i < ids.length; i++) rest += (rest ? (T.lang === 'zh' ? '、' : ', ') : '') + T(D.MEDALS[ids[i]].name);
    for (i = 0; i < Math.min(n, ids.length); i++) {
      var d = D.MEDALS[ids[i]], cx = x + sz / 2 + i * step, cy = y + 36, k = M.clamp01((t - 0.5 - i * 0.1) / 0.22), r = sz / 2 * (1.6 - 0.6 * k), last = rest && i === n - 1;
      if (k <= 0) continue;
      this._stamp(last ? null : d, cx, cy, r, k);
      if (last) ui.text('+' + (ids.length - i), cx, cy, 10.5, 0xfbeed6, { al: 'c', st: 1, a: k });
      if (!last && res.medals[ids[i]] > 1) { ui.circle(cx + sz * 0.36, cy + 11, 7, C.paper, 1); ui.text('×' + res.medals[ids[i]], cx + sz * 0.36, cy + 11, 9.5, C.ink, { al: 'c', st: 1 }); }
      if (ui.tapped(cx - step / 2, cy - 22, step, 44)) { Audio.play('tap', 0.6); this.say(last ? rest : T(d.name) + '  ·  ' + T(d.desc) + '  +' + d.xp + ' ' + T('XP')); }
    }
    return 60;
  };

  Screens.prototype._results = function () {
    var ui = this.ui, W = ui.W, H = ui.H, rs = this.result, i, zh = T.lang === 'zh';
    if (!rs) { this.go('lobby'); return; }
    var res = rs.res, out = rs.out, t = rs.t, won = res.won, chap = res.story >= 0 ? D.STORY[res.story] : null;
    ui.rect(0, 0, W, 90, NIGHT, { a: 0.7, a2: 0 });
    ui.rect(0, H - 76, W, 76, NIGHT, { a: 0, a2: 0.75 });

    // headline: outcome stamped in the middle, the match on the left, the score on the right
    var word = T(res.quit ? 'You left the duel' : (won ? 'Victory' : 'Defeat')), k0 = M.easeOut(M.clamp01(t / 0.3)), ws = res.quit ? 24 : (zh ? 40 : 34);
    var ww = ui.text(word, W / 2, 31, ws, won ? 0xffe2a0 : 0xf1dcc8, { al: 'c', st: zh && !res.quit ? 3 : 2, ls: zh ? 8 : 2, sh: 0.7, c2: won ? 0xe0a647 : 0xc79f86, sc: M.lerp(1.35, 1, k0), a: k0 });
    var what = chap ? T('Fold {n}', T.num(res.story + 1)) + ' · ' + T(chap.name) : (res.mut && D.MUTATORS[res.mut] ? T("Today's Twist") + ' · ' + T(D.MUTATORS[res.mut].name) : T(D.MODES[res.mode].name) + ' ' + D.MODES[res.mode].tag);
    var lx = ui.safeL + 16, side = W / 2 - ww / 2 - 30 - lx;
    ui.text(what, lx, 25, 14, C.text, { st: 2, sh: 0.6, maxW: side });
    ui.text(T(D.MAPS[res.map].name), lx, 43, 11, C.leaf, { st: 1, sh: 0.6, maxW: side });
    var sx = ui.capsule ? Math.min(ui.capsule.l - 12, W - ui.safeR - 16) : W - ui.safeR - 16;
    ui.text(res.roundsWon + ' : ' + res.roundsLost, sx, 31, 26, C.text, { al: 'r', st: 2, sh: 0.6 });

    // on tablets the sheets keep the height of what is on them and hang a little above the middle
    var room = H - 124, ph = Math.min(room, 310), y0 = 60 + (room - ph) * 0.4;
    var x = ui.safeL + 14, gap = 12, pw = (W - ui.safeR - 14 - x - gap) / 2, p = 14;
    var told = this._scoreSheet(x, y0, pw, ph, p, res, out, chap, won);
    this._earned(x + pw + gap, y0, pw, ph, p, res, out, t, told ? 0 : Math.min(out.missions.length, 3));

    var by = H - 52, ready = t > 0.8, nextUp = chap && won && res.story + 1 < D.STORY.length && res.story + 1 <= S.d.story.done;
    // taps left over from the fight do nothing
    if (!ready) ui.inputOn = false;
    if (!S.d.settings.classic) this._next(W / 2 + 192, by, W - ui.safeR - 16 - W / 2 - 192, t);
    if (ui.ghost(W / 2 - 176, by, 148, 40, { label: T(chap ? 'The Letter' : 'Lobby'), icon: 'back', size: 14.5, st: 2, dk: true, snd: 'back' })) { this._leaveResults(); return; }
    if (ui.button(W / 2 - 14, by, 190, 40, { label: T(nextUp ? 'Next fold' : (chap ? 'Duel again' : 'Play again')), size: 18, ls: zh ? 3 : 0.5, a: ready ? 1 : 0.75 })) {
      if (nextUp) { this.result = null; this.go('story'); this.storySel = res.story + 1; this._startChapter(res.story + 1); }
      else this.g.startMatch({ again: true });      // this sheet stays until the loading picture covers it, or comes back if loading fails
    }
  };

  /** Errands this match brought forward, one line each. */
  function errands(ui, x, y, w, list, n, lh, size) {
    for (var i = 0; i < n; i++, y += lh) {
      var ms = list[i], num = fmt(ms.after) + ' / ' + fmt(ms.def.goal), col = ms.done ? C.green : C.soft;
      ui.icon(ms.done ? 'check' : 'list', x + 9, y, 13, ms.done ? C.green : C.faint);
      ui.text(T(ms.def.text, fmt(ms.def.goal)), x + 24, y, size, col, { st: 0, maxW: w - 34 - ui.measure(num, size, 1) });
      ui.text(num, x + w, y, size, col, { al: 'r', st: 1 });
    }
  }

  /**
   * Left sheet: who did what and honours; then a word from the rival, or the errands and a piece of advice where there is room.
   * Returns true if the errands stand here.
   */
  Screens.prototype._scoreSheet = function (x, y0, pw, ph, p, res, out, chap, won) {
    var ui = this.ui, i, n = res.board.length, told = false;
    ui.sheet(x, y0, pw, ph, { corner: 0 });
    var c1 = x + pw - 118, c2 = x + pw - 76, c3 = x + pw - p, hy = y0 + 18;
    this._head('Score', x + p, hy);
    ui.text(T('Folded'), c1, hy, 10.5, C.soft, { al: 'r', st: 1 }); ui.text(T('Lost'), c2, hy, 10.5, C.soft, { al: 'r', st: 1 }); ui.text(T('Damage'), c3, hy, 10.5, C.soft, { al: 'r', st: 1 });
    var rh = M.clamp((ph - 46 - (res.medalXp > 0 ? 64 : 0)) / n, 20, 25), ry = y0 + 31;      // honours keep their place under six names
    for (i = 0; i < n; i++) {
      var b = res.board[i], tc = b.team === 'a' ? C.ally : C.enemy, my = ry + (rh - 3) / 2, fs = rh < 22 ? 11.5 : 12.5;
      if (i > 0 && res.board[i - 1].team !== b.team) { ry += 5; my += 5; }
      ui.rect(x + 9, ry, pw - 18, rh - 3, b.isPlayer ? 0xd9b978 : 0x8a6a45, { a: b.isPlayer ? 0.24 : 0.10, r: 1 });
      ui.rect(x + 9, ry, 2.8, rh - 3, tc, { r: 1 });
      var nw = ui.text(T.who(b.name), x + 19, my, fs, C.ink, { st: b.isPlayer ? 2 : 1, maxW: pw - 178 });
      if (!b.isPlayer) ui.text(T('AI'), x + 25 + nw, my + 1, 9, tc, { st: 1 });
      ui.text(String(b.kills), c1, my, fs, C.ink, { al: 'r', st: 2 });
      ui.text(String(b.deaths), c2, my, fs, C.ink, { al: 'r', st: 2 });
      ui.text(fmt(b.damage), c3, my, fs, C.ink, { al: 'r', st: 2 });
      ry += rh;
    }
    var fy = ry + 8;
    if (y0 + ph - fy >= 60) fy += this._honours(x + p, fy, pw - p * 2, res);
    if (chap && y0 + ph - fy >= 48) {
      ui.rule(x + pw / 2, fy + 1, pw - p * 2, C.leaf2, 0.7);
      ui.text(T(chap.warden), x + p, fy + 15, 13, C.red, { st: 2 });
      ui.textBox(quote(won ? chap.win : chap.lose), x + p, fy + 24, 12, C.ink, pw - p * 2, y0 + ph - fy - 32, { st: 0, lh: 1.4, bal: true });
    }
    if (chap) return false;
    var hl = S.d.settings.classic ? 0 : this._lesson(0, 0, pw - p * 2, res, out, false), end = y0 + ph - 12 - (hl ? hl + 4 : 0), em = Math.min(out.missions.length, 3);
    if (em && end - fy >= 20 + em * 17) {
      this._head('Errands', x + p, fy + 7);
      errands(ui, x + p, fy + 28, pw - p * 2, out.missions, em, 17, 11);
      fy += 22 + em * 17; told = true;
    }
    if (hl) { this._lesson(x + p, y0 + ph - 8, pw - p * 2, res, out, true); return told; }
    var lw = ui.measure(T('Tip'), 11, 2) + 9, tip = ui.wrap(T.of(D.TIPS[S.d.matches % D.TIPS.length]), 10.5, 0, pw - p * 2 - lw, true), th = tip.length * 15;
    if (end - fy >= th + 14) {
      ui.rule(x + pw / 2, end - th - 7, pw - p * 2, C.leaf2, 0.7);
      ui.text(T('Tip'), x + p, end - th + 7.5, 11, C.red, { st: 2 });
      for (i = 0; i < tip.length; i++) ui.text(tip[i], x + p + lw, end - th + 7.5 + i * 15, 10.5, C.soft, { st: 0 });
    }
    return told;
  };

  /** Right sheet: what the match brought. tail = number of errands to list at the end */
  Screens.prototype._earned = function (x, y0, pw, ph, p, res, out, t, tail) {
    var ui = this.ui, i, n = out.xpParts.length, half = (pw - p * 2 - 18) / 2, y = y0 + 18, rows = Math.ceil(n / 2);
    var need = 18 + 14 + rows * 15 + 34 + 26 + 27 + (res.ranked ? 28 : 18) + tail * 15 + 6, air = Math.max(0, Math.min(8, (ph - need) / 5)), tight = need > ph;
    ui.sheet(x, y0, pw, ph, { corner: 0 });
    this._head('Earned', x + p, y, '+' + fmt(out.xp) + ' ' + T('XP'), x + pw - p);
    y += 18 + air * 0.5;
    var lh = tight ? 13 : 15;
    for (i = 0; i < n; i++) {
      var la = M.clamp01((t - 0.3 - i * 0.12) / 0.2), px = x + p + (i % 2) * (half + 18), py = y + Math.floor(i / 2) * lh, vw = ui.measure('+' + out.xpParts[i][1], 11, 1);
      ui.text(T(out.xpParts[i][0]), px, py, 11, C.soft, { st: 0, a: la, maxW: half - vw - 6 });
      ui.text('+' + out.xpParts[i][1], px + half, py, 11, C.green, { al: 'r', st: 1, a: la });
    }
    y += rows * lh + 6 + air;

    // the level bar rolls over as the XP is counted in
    var k = M.easeInOut(M.clamp01((t - 0.8) / 1.6)), lvl = out.lvlBefore, xp = out.xpBefore + out.xp * k, guard = 0;
    while (xp >= D.xpForLevel(lvl) && guard++ < 50) { xp -= D.xpForLevel(lvl); lvl++; }
    ui.text(T('Level {n}', lvl), x + p, y, 13.5, C.ink, { st: 2 });
    ui.text(fmt(Math.floor(xp)) + ' / ' + fmt(D.xpForLevel(lvl)), x + pw - p, y, 10.5, C.soft, { al: 'r', st: 1 });
    ui.bar(x + p, y + 10, pw - p * 2, 7, xp / D.xpForLevel(lvl), C.green);
    y += 30 + air;

    ui.icon('shard', x + p + 9, y, 19, C.gold);
    ui.text('+' + fmt(Math.round(out.shards * M.clamp01((t - 0.6) / 0.8))), x + p + 24, y, 16, C.ink, { st: 2 });
    if (out.streak > 1) { var sw = ui.text(T('{n} wins in a row', out.streak), x + pw - p, y, 11.5, C.red, { al: 'r', st: 1 }); ui.icon('flame', x + pw - p - sw - 10, y - 0.5, 14, C.red); }
    y += 23 + air;

    var ss = S.seasonState();
    ui.icon('star', x + p + 9, y, 17, C.red);
    ui.text(T('Foldfire Book') + ' · ' + T('Page {n}', ss.tier), x + p + 24, y, 11.5, C.ink, { st: 1, maxW: pw - p * 2 - 130 });
    if (ss.claimable > 0) ui.text(T('{n} to collect', ss.claimable), x + pw - p, y, 11, C.gold, { al: 'r', st: 1, maxW: 100 });
    ui.bar(x + p + 24, y + 9, pw - p * 2 - 24, 4.5, ss.tier >= ss.max ? 1 : ss.into / ss.per, C.gold);
    y += 25 + air;

    if (res.ranked) {
      var rt = Math.round(M.lerp(out.ratingBefore, out.ratingAfter, k)), tier = D.tierOf(rt), dl = out.ratingAfter - out.ratingBefore;
      ui.icon('trophy', x + p + 9, y, 18, tier.hi);
      ui.text(T(tier.name) + (tier.next ? ' · ' + T('step' + (tier.div + 1)) : ''), x + p + 24, y, 12.5, tier.hi, { st: 2 });
      ui.text((dl >= 0 ? '+' : '−') + Math.abs(dl) + ' ' + T('renown'), x + pw - p, y, 12, dl >= 0 ? C.green : C.red, { al: 'r', st: 1 });
      ui.bar(x + p + 24, y + 10, pw - p * 2 - 24, 4.5, tier.prog, tier.hi);
      y += 25 + air;
    } else {
      ui.text(T('Your renown stays as it is'), x + p + 24, y - 2, 10.5, C.soft, { st: 0 });
      y += 14 + air;
    }
    errands(ui, x + p, y, pw - p * 2, out.missions, tail, tight ? 13 : 15, 10.5);
  };
};
