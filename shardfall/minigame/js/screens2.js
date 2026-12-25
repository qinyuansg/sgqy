'use strict';
/**
 * Menu screens added on top of the core set: the Ascent (story), the Season Road,
 * the Arcade tile in the lobby and the story cards (prologue / epilogue).
 */
var M = require('./math');
var D = require('./data');
var UI = require('./ui');
var S = require('./save');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL, fmt = UI.fmt;
var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
var PER_PAGE = 6;

/** Icon, colour and label for the one thing a reward is mostly about. */
function rewardFace(r) {
  if (r.finish) return ['paint', D.RARITY[D.FINISHES[r.finish].rarity].col, T(D.FINISHES[r.finish].name), T('Weapon finish')];
  if (r.palette) return ['user', C.gold, T(D.PALETTES[r.palette].name), T('Striker colours')];
  if (r.capsules) return ['capsule', C.gold, 'x' + r.capsules, T('Capsule')];
  if (r.cores) return ['core', C.violet, 'x' + r.cores, T('Cores')];
  return ['shard', C.cyan, fmt(r.shards || 0), T('Shards')];
}

module.exports = function (Screens) {

  /* ---------------------------------------------------------- story cards */

  Screens.prototype.startCards = function (lines, kind) {
    this.cards = { lines: lines, i: 0, t: 0, kind: kind };
    Audio.play('story', 0.7);
  };

  Screens.prototype._cards = function () {
    var ui = this.ui, c = this.cards, W = ui.W, H = ui.H, n = c.lines.length, i;
    var a = M.clamp01(c.t / 0.45), rise = (1 - M.easeOut(M.clamp01(c.t / 0.5))) * 10;
    ui.rect(0, 0, W, H, 0x03050c, { a: 0.72 });
    ui.rect(0, 0, W, 34, 0x000000, {});
    ui.rect(0, H - 34, W, 34, 0x000000, {});
    ui.circle(W / 2, H / 2 - 10, 170, 0x3fe0ff, 0.07, 0, 90);
    for (i = 0; i < 5; i++) {
      var an = i * 1.3 + this.time * 0.2;
      ui.icon('shard', W / 2 + Math.cos(an) * 250, H / 2 + Math.sin(an * 1.4) * 70, 9 + (i % 3) * 4, i % 2 ? 0x9b7bff : 0x3fe0ff, 0.22, an);
    }
    ui.icon('shard', W / 2, H / 2 - 78, 26, C.cyan, 0.95, Math.sin(this.time * 1.2) * 0.15);
    ui.text(T(c.kind === 'epilogue' ? 'EPILOGUE' : 'THE ASCENT'), W / 2, H / 2 - 50, 9, C.cyan, { al: 'c', st: 1, ls: 4 });
    ui.textWrap(T(c.lines[c.i]), W / 2, H / 2 - 20 + rise, 15, 0xffffff, Math.min(470, W - 150), 22, { al: 'c', st: 1, sh: 0.8, a: a });
    for (i = 0; i < n; i++) ui.circle(W / 2 + (i - (n - 1) / 2) * 13, H / 2 + 70, 3, i === c.i ? C.cyan : 0x30384f, 1);
    ui.text(T('TAP TO CONTINUE'), W / 2, H - 17, 8, 0xffffff, { al: 'c', st: 1, a: 0.5 + 0.3 * Math.sin(this.time * 4), ls: 1 });
    var done = false;
    if (ui.ghost(W - ui.safeR - 84, H - 29, 70, 22, { label: T('SKIP'), size: 9, a: 0.45, snd: 'back' })) done = true;
    else if (c.t > 0.3 && ui.tapped(0, 0, W, H)) {
      c.i++; c.t = 0;
      if (c.i >= n) done = true; else Audio.play('page', 0.6);
    }
    if (done) {
      if (c.kind === 'prologue') S.storySeen();
      this.cards = null;
    }
  };

  /* ---------------------------------------------------------------- arcade */

  /** The daily Arcade tile in the lobby's right column. */
  Screens.prototype._arcadeTile = function (x, y, w, h) {
    var ui = this.ui, d = S.d, mut = D.MUTATORS[D.arcadeOf(S.dayNumber())];
    var held = ui.held(x, y, w, h), bonus = d.arcade.date !== S.today();
    ui.rect(x, y, w, h, held ? 0x3a2a66 : 0x241a4a, { r: 8, a: 0.92, c2: held ? 0x2a1f52 : 0x151030 });
    ui.rect(x, y, w, h, C.violet, { r: 8, stroke: 1.4, a: 0.7 + 0.2 * Math.sin(this.time * 3) });
    ui.circle(x + 24, y + h / 2, 15, 0x0a0f20, 0.85);
    ui.icon(mut.icon, x + 24, y + h / 2, 17, C.gold);
    ui.text(T('ARCADE') + '  ·  2v2', x + 46, y + 11, 8, C.violet, { st: 1, ls: 1.5 });
    ui.text(T(mut.name).toUpperCase(), x + 46, y + h / 2 + 1, 12.5, 0xffffff, { st: 2, maxW: w - 96 });
    ui.text(T(mut.desc), x + 46, y + h - 10, 7.5, C.dim, { st: 0, maxW: w - 96 });
    ui.circle(x + w - 22, y + h / 2, 13, C.violet, 1);
    ui.icon('play', x + w - 21, y + h / 2, 12, 0xffffff);
    if (bonus) {
      ui.rect(x + w - 62, y - 7, 58, 14, C.gold, { r: 7 });
      ui.text('+150 XP', x + w - 33, y, 8, 0x241400, { al: 'c', st: 2 });
    }
    if (ui.tapped(x, y, w, h)) { Audio.play('go', 0.8); this.g.startMatch({ arcade: true }); }
  };

  /* ----------------------------------------------------------------- story */

  Screens.prototype._story = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i;
    this._header('THE ASCENT');
    var done = d.story.done, n = D.STORY.length;
    if (this.storySel === undefined || this.storySel < 0) this.storySel = Math.min(done, n - 1);
    var x = ui.safeL + 12, y0 = 52, gw = Math.min(250, Math.max(214, W * 0.32)), lw = W - ui.safeR - 12 - x - gw - 10, h = H - y0 - 10;

    ui.text(T('{n} of 8 Wardens beaten', done), x + 2, y0 + 8, 10, C.cyan, { st: 1, ls: 1 });
    ui.bar(x + lw - 132, y0 + 4, 104, 7, done / n, C.gold);
    if (ui.ghost(x + lw - 22, y0 - 3, 22, 20, { icon: 'info', isz: 11, a: 0.5 })) this.startCards(D.PROLOGUE, 'replay');

    var cols = 4, cw = (lw - (cols - 1) * 6) / cols, chh = (h - 22 - 6) / 2;
    for (i = 0; i < n; i++) {
      var ch = D.STORY[i], pal = D.PALETTES[ch.palette] || D.PALETTES.glacier;
      var cx = x + (i % cols) * (cw + 6), cy = y0 + 22 + Math.floor(i / cols) * (chh + 6);
      var cleared = i < done, open = i === done, sel = this.storySel === i;
      ui.rect(cx, cy, cw, chh, sel ? 0x16305a : 0x0d1326, { r: 8, a: 0.92, c2: sel ? 0x0e2040 : 0x090d1c });
      ui.rect(cx, cy, cw, chh, sel ? C.cyan : (cleared ? C.gold : (open ? 0xffffff : C.line)), { r: 8, stroke: sel ? 1.8 : 1.1, a: sel ? 1 : (cleared ? 0.75 : (open ? 0.55 : 0.8)) });
      var la = cleared || open ? 1 : 0.42;
      ui.text(ROMAN[i], cx + 9, cy + 13, 13, cleared ? C.gold : 0xffffff, { st: 2, a: la });
      // the Warden's colours
      var py = cy + chh * 0.46;
      ui.circle(cx + cw / 2, py, 17, 0x05080f, 0.6);
      ui.circle(cx + cw / 2, py, 14, pal.body, la);
      ui.icon('user', cx + cw / 2, py, 16, pal.trim, la);
      ui.circle(cx + cw / 2, py, 14.5, cleared ? C.gold : 0xffffff, la * 0.8, 1.4);
      ui.text(T(ch.warden), cx + cw / 2, cy + chh - 25, 11, 0xffffff, { al: 'c', st: 2, a: la, maxW: cw - 8 });
      ui.text(T(ch.title), cx + cw / 2, cy + chh - 11, 7.5, C.dim, { al: 'c', st: 0, a: la, maxW: cw - 8 });
      if (cleared) ui.icon('check', cx + cw - 13, cy + 13, 12, C.green);
      else if (!open) ui.icon('lock', cx + cw - 13, cy + 13, 11, 0xffffff, 0.6);
      else ui.circle(cx + cw - 13, cy + 13, 4 + Math.sin(this.time * 5), C.gold, 1);
      if (ui.tapped(cx, cy, cw, chh) && !sel) { this.storySel = i; Audio.play('tap', 0.6); }
    }

    // the selected chapter
    var s = this.storySel, c = D.STORY[s], gx = W - ui.safeR - 12 - gw, locked = s > done, beaten = s < done;
    ui.panel(gx, y0, gw, h, { a: 0.88, line: beaten ? C.gold : C.line });
    ui.text(T('CHAPTER {n}', s + 1), gx + 12, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
    ui.text(T(D.MAPS[c.map].name), gx + gw - 12, y0 + 14, 8.5, C.dim, { al: 'r', st: 1 });
    ui.text(T(c.name).toUpperCase(), gx + 12, y0 + 34, 17, 0xffffff, { st: 2, ls: 1, maxW: gw - 24 });
    ui.text(T(c.warden) + '  ·  ' + T(c.title), gx + 12, y0 + 53, 9.5, C.enemy, { st: 1, maxW: gw - 24 });
    var ty = y0 + 72;
    var lines = ui.textWrap('\u201c' + T(beaten ? c.win : c.intro) + '\u201d', gx + 12, ty, 9.5, 0xdfe6ff, gw - 24, 13, { st: 0 });
    ty += lines * 13 + 8;
    if (c.mut) {
      var mut = D.MUTATORS[c.mut];
      ui.rect(gx + 12, ty - 8, gw - 24, 28, 0x0a0f20, { r: 6, a: 0.85 });
      ui.icon(mut.icon, gx + 26, ty + 6, 13, C.gold);
      ui.text(T(mut.name).toUpperCase(), gx + 40, ty + 1, 8.5, C.gold, { st: 2, ls: 0.5 });
      ui.text(T(mut.desc), gx + 40, ty + 12, 7.5, C.dim, { st: 0, maxW: gw - 58 });
      ty += 32;
    }
    var by = y0 + h - 46;
    ui.text(T(beaten ? 'CLEARED' : 'FIRST CLEAR REWARD'), gx + 12, by - 34, 8, beaten ? C.green : C.dim, { st: 1, ls: 1 });
    if (!beaten) this._rewardRow(c.reward, gx + gw / 2, by - 17, 10);
    else ui.text(T('Rematch any time. Rating is safe.'), gx + 12, by - 18, 8.5, C.dim, { st: 0, maxW: gw - 24 });
    if (locked) ui.button(gx + 12, by, gw - 24, 36, { label: T('Beat chapter {n} first', s), icon: 'lock', dis: true, size: 11 });
    else if (ui.button(gx + 12, by, gw - 24, 36, { label: T(beaten ? 'REMATCH' : 'CHALLENGE'), col: beaten ? C.cyan : C.gold, c2: beaten ? undefined : 0xff8a2b, glow: !beaten, skew: -6, snd: 'go', sub: T('First to 3 rounds') })) {
      this.g.startMatch({ story: s });
    }
  };

  /* ---------------------------------------------------------------- season */

  Screens.prototype._claimSeason = function (all) {
    var sum = { shards: 0, cores: 0, capsules: 0 }, got = 0, items = [], rs, last = 0;
    do {
      rs = S.claimSeason();
      if (!rs) break;
      got++; last = rs.tier;
      var r = rs.reward;
      sum.shards += r.shards || 0; sum.cores += r.cores || 0; sum.capsules += r.capsules || 0;
      if (r.finish) items.push({ finish: r.finish });
      if (r.palette) items.push({ palette: r.palette });
    } while (all);
    if (!got) return;
    if (sum.shards || sum.cores || sum.capsules) this.pushReward(got > 1 ? T('SEASON REWARDS') : T('TIER {n}', last), sum);
    for (var i = 0; i < items.length; i++) this.pushReward(T('NEW STYLE UNLOCKED'), items[i]);
    this.seasonPage = -1;
  };

  Screens.prototype._season = function () {
    var ui = this.ui, W = ui.W, H = ui.H, i;
    this._header('SEASON ROAD');
    var st = S.seasonState(), tiers = D.SEASON.tiers, pages = Math.ceil(tiers.length / PER_PAGE);
    if (this.seasonPage === undefined || this.seasonPage < 0) this.seasonPage = Math.min(pages - 1, Math.floor(Math.min(st.claimed, tiers.length - 1) / PER_PAGE));
    var x = ui.safeL + 12, y0 = 52, w = W - ui.safeR - 12 - x, th = 58;

    ui.panel(x, y0, w, th, { a: 0.86 });
    ui.icon('star', x + 26, y0 + th / 2, 26, C.gold);
    ui.text(T('SEASON 1') + '  ·  ' + T(D.SEASON.name).toUpperCase(), x + 50, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
    ui.text(T('TIER {n}', st.tier) + ' / ' + st.max, x + 50, y0 + 31, 15, 0xffffff, { st: 2 });
    var bx = x + 150, bw = w - 150 - 150;
    ui.bar(bx, y0 + 26, bw, 9, st.tier >= st.max ? 1 : st.into / st.per, C.gold);
    ui.text(st.tier >= st.max ? T('Road complete') : fmt(st.into) + ' / ' + fmt(st.per) + ' XP', bx + bw, y0 + 15, 8.5, C.dim, { al: 'r', st: 1 });
    ui.text(T('Earn XP in any mode. No deadline: rewards wait for you.'), bx, y0 + 46, 8, C.dim, { st: 0, maxW: bw });
    if (ui.button(x + w - 138, y0 + 12, 126, 34, { label: T('CLAIM ALL') + (st.claimable ? ' (' + st.claimable + ')' : ''), col: C.green, dis: st.claimable <= 0, glow: st.claimable > 0, size: 11.5, snd: 'claim' })) this._claimSeason(true);

    // one page of tier cards
    var cy = y0 + th + 10, chh = H - cy - 34, aw = 30, gx = x + aw + 6, gw = w - (aw + 6) * 2, cw = (gw - (PER_PAGE - 1) * 6) / PER_PAGE, pg = this.seasonPage;
    if (ui.ghost(x, cy + chh / 2 - 24, aw, 48, { icon: 'back', isz: 13, a: pg > 0 ? 0.85 : 0.3, snd: 'page' }) && pg > 0) this.seasonPage--;
    if (ui.ghost(x + w - aw, cy + chh / 2 - 24, aw, 48, { icon: 'next', isz: 13, a: pg < pages - 1 ? 0.85 : 0.3, snd: 'page' }) && pg < pages - 1) this.seasonPage++;
    for (i = 0; i < PER_PAGE; i++) {
      var ti = pg * PER_PAGE + i;
      if (ti >= tiers.length) break;
      var r = tiers[ti], face = rewardFace(r), cx = gx + i * (cw + 6);
      var claimed = ti < st.claimed, ready = !claimed && ti < st.tier, big = !!(r.finish || r.palette);
      var line = ready ? C.green : (big ? C.gold : C.line);
      ui.rect(cx, cy, cw, chh, ready ? 0x12331f : (big ? 0x2a2210 : 0x0d1326), { r: 8, a: 0.92, c2: 0x090d1c });
      ui.rect(cx, cy, cw, chh, line, { r: 8, stroke: ready ? 1.8 : 1.2, a: claimed ? 0.4 : 0.95 });
      ui.text(T('TIER {n}', ti + 1), cx + cw / 2, cy + 14, 8.5, claimed ? C.mute : (big ? C.gold : C.cyan), { al: 'c', st: 1, ls: 1 });
      var iy = cy + chh * 0.4, al = claimed ? 0.35 : 1;
      ui.circle(cx + cw / 2, iy, 24, face[1], 0.12 * al, 0, 10);
      if (r.finish) {
        var f = D.FINISHES[r.finish];
        ui.rect(cx + cw / 2 - 20, iy - 10, 40, 20, f.body, { r: 5, a: al });
        ui.rect(cx + cw / 2 - 20, iy + 3, 40, 7, f.accent, { r: 3, a: al });
        ui.circle(cx + cw / 2 + 12, iy - 3, 3.5, f.glow, al);
      } else if (r.palette) {
        var p = D.PALETTES[r.palette];
        ui.circle(cx + cw / 2 - 7, iy, 13, p.body, al);
        ui.circle(cx + cw / 2 + 11, iy, 9, p.trim, al);
        ui.circle(cx + cw / 2 - 7, iy, 13, 0xffffff, 0.5 * al, 1);
      } else ui.icon(face[0], cx + cw / 2, iy, 30, face[1], al);
      ui.text(face[2], cx + cw / 2, cy + chh * 0.66, 12, 0xffffff, { al: 'c', st: 2, a: al, maxW: cw - 6 });
      ui.text(face[3], cx + cw / 2, cy + chh * 0.66 + 14, 7.5, C.dim, { al: 'c', st: 0, a: al, maxW: cw - 6 });
      if (r.capsules && r.cores) ui.text('+ ' + r.cores + ' ' + T('Cores'), cx + cw / 2, cy + chh * 0.66 + 25, 7.5, C.violet, { al: 'c', st: 1, a: al, maxW: cw - 6 });
      var sy = cy + chh - 15;
      if (claimed) ui.icon('check', cx + cw / 2, sy, 13, C.green, 0.8);
      else if (ready) {
        ui.rect(cx + 8, sy - 10, cw - 16, 20, C.green, { r: 6, c2: 0x2bbf8a });
        ui.text(T('CLAIM'), cx + cw / 2, sy, 10, 0x06101f, { al: 'c', st: 2 });
      } else ui.icon('lock', cx + cw / 2, sy, 11, 0xffffff, 0.5);
      if (ready && ui.tapped(cx, cy, cw, chh)) { Audio.play('claim', 0.7); this._claimSeason(false); }
    }
    for (i = 0; i < pages; i++) ui.circle(W / 2 + (i - (pages - 1) / 2) * 12, H - 17, 3, i === pg ? C.cyan : 0x30384f, 1);
  };

  /* ---------------------------------------------------- results additions */

  /** Medals earned this match, drawn in the free space under the scoreboard. Returns the height used. */
  Screens.prototype._medalStrip = function (x, y, w, res) {
    var ui = this.ui, ids = [], i, t = this.result.t;
    for (i = 0; i < D.MEDAL_IDS.length; i++) if (res.medals && res.medals[D.MEDAL_IDS[i]]) ids.push(D.MEDAL_IDS[i]);
    if (!ids.length) return 0;
    ids.sort(function (a, b) { return D.MEDALS[b].tier - D.MEDALS[a].tier; });
    ui.text(T('MEDALS'), x, y + 6, 9, C.cyan, { st: 1, ls: 1.5 });
    ui.text('+' + (res.medalXp || 0) + ' XP', x + w, y + 6, 9, C.gold, { al: 'r', st: 1 });
    var per = Math.max(1, Math.floor(w / 34)), n = Math.min(ids.length, per);
    for (i = 0; i < n; i++) {
      var d = D.MEDALS[ids[i]], cx = x + 15 + i * 34, cy = y + 32, k = M.easeOutBack(M.clamp01((t - 0.5 - i * 0.1) / 0.3));
      if (k <= 0) continue;
      ui.circle(cx, cy, 14 * k, 0x0a0f20, 0.9);
      ui.circle(cx, cy, 14 * k, d.col, 0.95, d.tier > 2 ? 2.2 : 1.4);
      ui.icon(d.icon, cx, cy, 15 * k, d.col);
      if (res.medals[ids[i]] > 1) ui.text('x' + res.medals[ids[i]], cx + 13, cy + 11, 8, 0xffffff, { al: 'r', st: 2, sh: 0.8 });
    }
    return 56;
  };
};
