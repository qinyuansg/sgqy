'use strict';
/**
 * Everything outside a match. This file: the frame around all menu screens (transitions, header, popups, toast),
 * the lobby and the settings. screens2.js adds the story, the Foldfire Book and the results, screens3.js the armoury,
 * the attire, the lacquer cases and the errands. The 3D scene behind the lobby lives in lobby.js.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var S = require('./save');
var HUD = require('./hud');
var Lobby = require('./lobby');
var Art = require('./art');
var Audio = require('./audio');
var T = require('./i18n');
var CREDITS = require('./texts').CREDITS;
var SCANS = require('./credits').SCANS;

var C = UI.COL, fmt = UI.fmt;
var NIGHT = 0x120d13;
// texts: shown through T()
var AGE_NOTE = 'SHARDFALL is a simple arena shooter for ages 12 and up, set in a fictional world of masked paper couriers. Whoever loses a duel folds into paper and drifts away; there is no realistic violence. There is no chat with strangers and no paid content. Minors should play in moderation, with a guardian\'s guidance.';
// texts: shown through T()
var ABOUT = 'SHARDFALL is a single-player game. Every rival and partner is an AI, and no personal data is collected. Lacquer cases are given for playing, or can be bought with Stardust earned in play; the odds are shown on their page.';

// screens that lie on a painting; the others look into the 3D scene
var GROUND = { missions: 'court', capsules: 'cloth', settings: 'duo', season: 'echo', story: 'hollow', results: 'crane' };

function Screens(g) {
  this.g = g; this.ui = g.ui; this.r = g.r; this.fx = g.fx;
  this.screen = 'lobby';
  this.from = '';             // where "back" leads to, when that is not the lobby
  this.fade = 0;
  this.time = 0; this.since = 0;
  this.lobby = new Lobby(g);  // 3D scene behind the menus
  this.sel = { slot: 'primary', id: S.d.loadout.primary };
  this.styleTab = 'courier'; this.styleWeapon = '';
  this.popups = [];
  this.toast = null;
  this.bar = [0, 0];          // free part of the title line, for messages
  this.result = null;
  this.capAnim = null;
  this.loginSeen = false;
  this.confirmReset = false;
  this.showT = 0;             // how long the settings still show the controls of a duel after their side or size has changed
  this.tip = Math.floor(Math.random() * D.TIPS.length);
  this.preview = null;        // { id, finish, x, y, w, h, spin } weapon floating in front of the camera
  this.cards = null;          // story cards on screen: { lines, i, t, kind, then }
  this.storySel = -1;
  this.seasonPage = -1;
}

Screens.prototype.enter = function (screen) {
  this.lobby.enter();
  Audio.music('menu');
  this.cards = null;
  this.go(screen || 'lobby');
};

/** opt (attire only): { tab, weapon, from } */
Screens.prototype.go = function (screen, opt) {
  this.ui.letGo();
  this.toast = null;          // it spoke about the last page
  this.screen = screen;
  this.fade = 0;
  this.since = this.time;
  this.confirmReset = false; this.showT = 0;
  this.from = (opt && opt.from) || '';
  if (screen === 'loadout') this.sel = { slot: this.sel.slot, id: this.sel.keep || S.d.loadout[this.sel.slot] };
  if (screen === 'style') { this.styleTab = (opt && opt.tab) || 'courier'; this.styleWeapon = (opt && opt.weapon) || S.d.loadout.primary; }
  if (screen === 'lobby') { this.tip = (this.tip + 1) % D.TIPS.length; S.refreshDaily(); }
  if (screen === 'story') this.storySel = -1;
  if (screen === 'season') this.seasonPage = -1;
};

/** One step back, the same everywhere: close what is on top, then return to where the player came from. */
Screens.prototype.back = function () {
  if (this.cards) this._endCards(true);
  else if (this.capAnim) { if (this.capAnim.t > 1.6) this.capAnim = null; }
  else if (this.popups.length) this.popups.shift();
  else if (this.screen === 'results') this._leaveResults();
  else if (this.from) this.go(this.from);
  else if (this.screen !== 'lobby') this.go('lobby');
};

Screens.prototype.say = function (text, col) { this.toast = { text: text, col: col === undefined ? C.gold : col, t: 0 }; };

Screens.prototype.pushLevelUps = function (ups) {
  for (var i = 0; i < ups.length; i++) this.popups.push({ type: 'level', lvl: ups[i].lvl, reward: ups[i].reward, t: 0 });
};

Screens.prototype.pushReward = function (title, reward, sub) {
  this.popups.push({ type: 'reward', title: title, reward: reward, sub: sub || '', t: 0 });
};

/** Called by the game when a match ends. */
Screens.prototype.showResults = function (res, out) {
  this.result = { res: res, out: out, t: 0 };
  this.enter('results');
  if (out.story && out.story.first) {
    // the opened fold first, then what it brought; the last one is followed by the epilogue
    this.startCards(this.foldCards(res.story), 'fold');
    if (out.story.finale) { var self = this; this.cards.then = function () { self.startCards(D.EPILOGUE, 'epilogue'); }; }
    this.pushReward(T('A fold is open'), out.story.reward);
  }
  if (out.ups.length) this.pushLevelUps(out.ups);
};

/* ----------------------------------------------------------- update, render */

Screens.prototype.update = function (dt) {
  var i;
  this.time += dt;
  this.fade = Math.min(1, this.fade + dt * 5);
  if (this.toast) { this.toast.t += dt; if (this.toast.t > 2.6) this.toast = null; }
  if (this.showT > 0) this.showT -= dt;
  if (this.popups.length && !this.cards) this.popups[0].t += dt;
  if (this.capAnim) this.capAnim.t += dt;
  if (this.cards) this.cards.t += dt;
  if (this.result && !this.cards && !this.popups.length) this.result.t += dt;
  for (i = 0; i < P.keyPresses.length; i++) if (P.keyPresses[i] === 'Escape' && this.g.state === 'menu') { Audio.play('back', 0.6); this.back(); break; }
  Art.pump(4);
  this.lobby.update(dt, this.screen);
};

/** The painting under the current screen, or '' when the 3D scene shows. */
Screens.prototype._groundArt = function () {
  if (this.capAnim && this.capAnim.t >= 1) return '';
  if (this.screen === 'story') return D.STORY[Math.max(0, Math.min(D.STORY.length - 1, this.storySel < 0 ? S.d.story.done : this.storySel))].art;
  if (this.screen === 'results' && this.result && !this.result.res.won) return 'echo';
  return GROUND[this.screen] || '';
};

Screens.prototype.render = function () {
  // a painting that already covers everything saves the whole 3D pass
  if (this.cards && this.cards.shown) return;
  if (this.fade >= 1 && !this.cards) { var art = this._groundArt(); if (art && Art.has(art)) return; }
  this.lobby.render({
    screen: this.screen,
    preview: this.preview,
    avatar: (this.screen === 'lobby' || (this.screen === 'style' && this.styleTab !== 'finish')) && !this.capAnim,
    won: this.screen === 'results' && !!this.result && this.result.res.won
  });
};

Screens.prototype.draw = function () {
  var ui = this.ui, W = ui.W, H = ui.H, art;
  this.preview = null;
  this.bar[0] = this.bar[1] = 0;
  var modal = this.popups.length > 0 || !!this.capAnim || !!this.cards;
  var alone = (!!this.capAnim && this.capAnim.t >= 1.0) || !!this.cards;     // an opened case or a story card owns the whole screen
  if (!alone) {
    art = this._groundArt();
    if (art) {
      Art.pic(ui, art, 0, 0, W, H, { pan: this.time - this.since, a: this.fade });
      ui.rect(0, 0, W, H, NIGHT, { a: 0.40 * this.fade, a2: 0.62 * this.fade });
    }
    ui.inputOn = !modal && this.fade > 0.4;
    ui.alpha = this.fade;
    this['_' + this.screen]();
  }
  ui.alpha = 1;
  ui.inputOn = true;
  if (this.cards) this._cards();
  else if (this.capAnim) this._capsuleReveal();
  else if (this.popups.length) this._popup();
  if (this.toast) this._toast();
};

/** A message on a strip of paper: in the title line if there is room beside the title, else just below it. */
Screens.prototype._toast = function () {
  var ui = this.ui, t = this.toast, a = Math.min(1, t.t / 0.18) * Math.min(1, (2.6 - t.t) / 0.35), tw = Math.min(ui.W - 60, ui.measure(t.text, 13, 1) + 48), x = ui.W / 2 - tw / 2;
  var y = 50 - (1 - M.easeOut(Math.min(1, t.t / 0.25))) * 14, b = this.bar;
  if (b[1] - b[0] >= tw + 16) { x = M.clamp(x, b[0] + 8, b[1] - 8 - tw); y -= 41; }
  ui.alpha = a;
  ui.sheet(x, y, tw, 32, { frame: false });
  ui.rect(x + 7, y + 8, 2.4, 16, t.col, { r: 1 });
  ui.text(t.text, x + tw / 2 + 3, y + 16, 13, C.ink, { al: 'c', st: 1, maxW: tw - 32 });
  ui.alpha = 1;
};

/* ------------------------------------------------------------ shared pieces */

/** Stardust and seals, right-aligned at the top (left of the WeChat menu capsule). Returns the free x to the left of them. */
Screens.prototype._currencies = function (dkText) {
  var ui = this.ui, d = S.d, x = ui.capsule ? ui.capsule.l - 12 : ui.W - ui.safeR - 14, y = 25;
  // texts: hints
  var items = [['core', 0xf08a72, d.cores, 'Maker\'s Seals unlock weapons. Levels, gifts, the book and the story bring them.'], ['shard', C.leaf, d.shards, 'Stardust buys lacquer cases and robe dyes.']];
  for (var i = 0; i < items.length; i++) {
    var txt = fmt(items[i][2]), w = ui.measure(txt, 15, 2) + 27;
    x -= w;
    ui.icon(items[i][0], x + 9, y, 17, items[i][1], 1, 0, OL);
    ui.text(txt, x + 23, y, 15, C.text, { st: 2, sh: 0.6 });
    if (ui.tapped(x - 6, 3, w + 10, 44)) { Audio.play('tap', 0.6); this.say(T(items[i][3])); }
    x -= 16;
  }
  return x;
};
var OL = { ol: 0.35 };

/** Title line of a sub-screen with the way back. keep: width needed behind the title. Returns the x where the title ends. */
Screens.prototype._header = function (title, keep) {
  var ui = this.ui, x = ui.safeL + 14, zh = T.lang === 'zh';
  ui.rect(0, 0, ui.W, 58, NIGHT, { a: 0.62, a2: 0 });
  if (ui.iconBtn('back', x + 10, 25, 21, C.text, { snd: 'back', ol: 0.35 })) this.back();
  var free = this._currencies();
  var w = ui.text(T(title), x + 34, 25, 21, C.text, { st: 2, ls: zh ? 3 : 0.3, sh: 0.6, maxW: free - x - 40 - (keep || 0) });
  ui.brush('line', x + 31, 38, Math.max(46, w * 0.82), 7, C.redHi, 0.95);
  this.bar[0] = x + 34 + w + (keep || 0); this.bar[1] = free;
  return x + 34 + w;
};

/** Section heading on paper. */
Screens.prototype._head = function (str, x, y, right, rx) {
  var ui = this.ui, w = ui.text(T(str), x + 9, y, 13.5, C.ink, { st: 2, ls: T.lang === 'zh' ? 1.5 : 0 });
  ui.rect(x, y - 5.5, 2.6, 11, C.red, { r: 1 });
  if (right) ui.text(right, rx, y, 11, C.soft, { al: 'r', st: 1 });
  return w;
};

/** Chip of a weapon finish: lacquer ground, metal rim, inlaid blossom. */
Screens.prototype.chip = function (f, cx, cy, w, h, a) {
  var ui = this.ui, fl = Math.min(h * 0.72, w * 0.56);
  if (a === undefined) a = 1;
  ui.rect(cx - w / 2, cy - h / 2 + 1.2, w, h, 0x1a0f08, { r: 3, a: 0.35 * a, soft: 1.6 });
  ui.rect(cx - w / 2, cy - h / 2, w, h, f.body, { r: 3, a: a, c2: ui._shade(f.body, 0.72) });
  ui.rect(cx - w / 2 + 1.5, cy - h / 2 + 1.2, w - 3, h * 0.3, 0xffffff, { r: 2, a: 0.20 * a, a2: 0.02 * a });
  ui.icon('plum', cx + Math.min(w * 0.16, (w - fl) / 2 - 2), cy + h * 0.04, fl, f.glow, 0.92 * a);
  ui.rect(cx - w / 2, cy - h / 2, w, h, f.accent, { r: 3, a: a, stroke: 1.6 });
};

/** A robe dye: a length of cloth with its lining. */
Screens.prototype.cloth = function (pal, cx, cy, w, h, a) {
  var ui = this.ui, p = pal.own ? D.COURIERS[S.d.courier] : pal;
  if (a === undefined) a = 1;
  ui.fibre(cx - w / 2, cy - h / 2, w * 0.7, h, p.body, { a: a, c2: ui._shade(p.body, 0.75), deckle: 1.5, r: 1.5 });
  ui.fibre(cx + w * 0.14, cy - h / 2 + h * 0.10, w * 0.36, h * 0.9, p.trim, { a: a, c2: ui._shade(p.trim, 0.78), deckle: 1.5, r: 1.5 });
};

function rewardItems(r) {
  var out = [];
  if (r.xp) out.push(['bolt', C.green, '+' + fmt(r.xp) + ' ' + T('XP')]);
  if (r.shards) out.push(['shard', C.gold, '+' + fmt(r.shards)]);
  if (r.cores) out.push(['core', C.red, '+' + r.cores]);
  if (r.capsules) out.push(['capsule', 0x6b3a22, '+' + r.capsules]);
  if (r.finish && D.FINISHES[r.finish]) out.push(['finish', 0, T(D.FINISHES[r.finish].name), D.FINISHES[r.finish]]);
  if (r.palette && D.PALETTES[r.palette]) out.push(['palette', 0, T(D.PALETTES[r.palette].name), D.PALETTES[r.palette]]);
  return out;
}
Screens.rewardItems = rewardItems;

/** What a reward contains, in one centred line. o: { dk: on dark ground, al: 'l' } */
Screens.prototype._rewardRow = function (r, cx, y, size, o) {
  var ui = this.ui, items = rewardItems(r), w = 0, i, ws = [], dk = o && o.dk, gap = size * 1.05;
  for (i = 0; i < items.length; i++) { ws[i] = ui.measure(items[i][2], size, 2) + size * (items[i][3] ? 2.35 : 1.55); w += ws[i] + (i ? gap : 0); }
  if (o && o.maxW && w > o.maxW) return this._rewardRow(r, cx, y, Math.max(9, size * o.maxW / w), { al: o.al, dk: dk });
  var x = o && o.al === 'l' ? cx : cx - w / 2;
  for (i = 0; i < items.length; i++) {
    var it = items[i];
    if (it[0] === 'finish') this.chip(it[3], x + size * 0.95, y, size * 1.8, size * 1.2);
    else if (it[0] === 'palette') this.cloth(it[3], x + size * 0.95, y, size * 1.8, size * 1.2);
    else ui.icon(it[0], x + size * 0.62, y, size * 1.3, dk ? (it[0] === 'core' ? 0xf08a72 : (it[0] === 'bolt' ? C.jade : C.leaf)) : it[1]);
    ui.text(it[2], x + size * (it[3] ? 2.25 : 1.45), y, size, dk ? C.text : C.ink, { st: 2 });
    x += ws[i] + gap;
  }
  return w;
};

/* ------------------------------------------------------------------- lobby */

Screens.prototype._lobby = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, zh = T.lang === 'zh';
  var L = ui.safeL + 14, R = W - ui.safeR - 14, lw = W < 740 ? 200 : 214, sw = W < 740 ? 214 : 238, extra = Math.max(0, H - 375);
  ui.fade(0, 0, W * 0.46, H, NIGHT, 0.80, 0);
  ui.rect(0, 0, W, 64, NIGHT, { a: 0.6, a2: 0 });
  ui.rect(0, H - 104, W, 104, NIGHT, { a: 0, a2: 0.86 });

  // the player: mask of the house, name, level
  ui.mark('sealr', L - 2, 5, 44, 44, d.courier === 'hart' ? 0x3a4272 : C.red, 1);
  ui.icon(d.courier, L + 20, 27, 33, 0xfbeed6);
  var tw = lw - 100;
  ui.text(T.who(d.name), L + 50, 18, 15, C.text, { st: 2, maxW: tw, sh: 0.5 });
  ui.text(T('Level {n}', d.lvl), L + 50, 34, 10.5, C.leaf, { st: 1 });
  var lvw = ui.measure(T('Level {n}', d.lvl), 10.5, 1) + 8;
  ui.bar(L + 50 + lvw, 31.5, Math.max(30, Math.min(110, tw - lvw)), 5, d.xp / D.xpForLevel(d.lvl), C.leaf, { dk: 1 });
  if (P.ageMark()) ui.ageBadge(L + lw - 41, 6, D.AGE_RATING);
  if (P.ageMark() && ui.tapped(L + lw - 44, 2, 50, 50)) { Audio.play('tap', 0.6); this.popups.push({ type: 'info', title: T('Age rating') + ' ' + D.AGE_RATING, text: T(AGE_NOTE), t: 0 }); }
  if (ui.tapped(L - 4, 2, lw - 40, 50)) { Audio.play('tap', 0.6); this.go('style'); return; }
  this.bar[0] = L + lw + 8; this.bar[1] = this._currencies();

  // the letter: where the story stands
  var y = 60 + extra * 0.16, done = d.story.done, all = done >= D.STORY.length, ch = D.STORY[Math.min(done, D.STORY.length - 1)], sh = 76;
  var held = ui.held(L, y, lw, sh);
  ui.slip(L, y, lw, sh, { col: held ? 0xe3cfab : 0xf2e3c8 });
  Art.pic(ui, all ? 'gate' : ch.art, L + 5, y + 5, 62, sh - 10, { r: 1 });
  ui.rect(L + 5, y + 5, 62, sh - 10, C.leaf2, { stroke: 0.8, a: 0.9 });
  ui.text(T('The Letter'), L + 76, y + 14, 11, C.red, { st: 1, ls: zh ? 1 : 0 });
  var title = all ? T('Delivered') : T(ch.name), two = !zh && ui.measure(title, 14.5, 2) > (lw - 82) * 1.12 ? ui.wrap(title, 13, 2, lw - 82, true) : null, low = 0;
  if (two && two.length === 2) { low = 4; ui.text(two[0], L + 76, y + 29, 13, C.ink, { st: 2 }); ui.text(two[1], L + 76, y + 43.5, 13, C.ink, { st: 2 }); }
  else ui.text(title, L + 76, y + 34, zh ? 17 : 14.5, C.ink, { st: 2, maxW: lw - 82 });
  ui.text(all ? T('All eight folds are open') : T('Fold {n}', T.num(done + 1)) + ' · ' + T(ch.warden), L + 76, y + 53 + low, 10.5, C.soft, { st: 0, maxW: lw - 84 });
  for (i = 0; i < 8; i++) ui.rect(L + 76 + i * 9, y + 64 + low * 0.7, 6.5, 3, i < done ? C.red : C.line, { a: i < done ? 1 : 0.4 });
  if (!done && d.matches > 0) ui.badge(L + lw - 6, y + 6, true);
  if (ui.tapped(L, y, lw, sh)) { Audio.play('tap', 0.6); this.go('story'); return; }

  // the Foldfire Book
  y += sh + 8 + extra * 0.10;
  var ss = S.seasonState();
  held = ui.held(L, y, lw, 50);
  ui.slip(L, y, lw, 50, { col: held ? 0xe3cfab : 0xf2e3c8 });
  ui.icon('star', L + 24, y + 24, 30, C.red);
  ui.text(T('Foldfire Book'), L + 47, y + 17, 15, C.ink, { st: 2, maxW: lw - 100 });
  ui.text(ss.tier + ' / ' + ss.max, L + lw - 12, y + 17, 12, C.soft, { al: 'r', st: 1 });
  ui.bar(L + 47, y + 32, lw - 60, 5, ss.tier >= ss.max ? 1 : ss.into / ss.per, C.gold);
  if (ss.claimable) ui.badge(L + lw - 6, y + 6, ss.claimable);
  if (ui.tapped(L, y, lw, 50)) { Audio.play('tap', 0.6); this.go('season'); return; }

  // everything else
  y += 50 + 10 + extra * 0.10;
  var login = S.loginState(), gw = (lw - 12) / 3, gh = Math.min(60, Math.max(52, (H - y - 34) / 2 - 6));
  // texts: labels
  var nav = [['loadout', 'gun', 'Armoury', S.armouryNews()], ['style', 'paint', 'Attire', 0], ['missions', 'scroll', 'Errands', S.claimable() + (login.canClaim ? 1 : 0)],
    ['capsules', 'capsule', 'Cases', d.capsules], ['settings', 'gear', 'Settings', 0], ['guide', 'info', 'Guide', d.matches === 0 ? true : 0]];
  for (i = 0; i < nav.length; i++) {
    var nx = L + (i % 3) * (gw + 6), ny = y + Math.floor(i / 3) * (gh + 6);
    held = ui.held(nx, ny, gw, gh);
    ui.fibre(nx, ny, gw, gh, held ? 0x4a3a3c : 0x221a20, { a: 0.72, deckle: 0.8, r: 2 });
    ui.rect(nx + 0.5, ny + 0.5, gw - 1, gh - 1, C.leaf2, { stroke: 0.8, a: 0.6, r: 2 });
    ui.icon(nav[i][1], nx + gw / 2, ny + gh * 0.36, 23, C.leaf);
    ui.text(T(nav[i][2]), nx + gw / 2, ny + gh - 11.5, 11.5, C.text, { al: 'c', st: 1, maxW: gw - 4 });
    if (nav[i][3]) ui.badge(nx + gw - 5, ny + 5, nav[i][3]);
    if (ui.tapped(nx, ny, gw, gh)) {
      Audio.play('tap', 0.6);
      if (nav[i][0] === 'guide') this.popups.push({ type: 'guide', t: 0 }); else { this.go(nav[i][0]); return; }
    }
  }

  this._challenge(R - sw, 52, sw, H - 52 - 10 - Math.min(ui.safeB, 8));

  // between the two: how it is going, and a tip
  var cx = (L + lw + R - sw) / 2, mw = R - sw - L - lw - 24, tip = T.of(D.TIPS[this.tip]), ty = H - 29 - Math.max(0, ui.wrap(tip, 10.5, 0, mw, true).length - 2) * 14;
  var rs = d.matches > 0 ? 11 : 12, line = T('Welcome, courier. Play one duel to get the feel of it.'), rows;
  if (d.matches > 0) {
    var kd = d.deaths ? (d.kills / d.deaths).toFixed(2) : String(d.kills);
    rows = [T('Wins') + ' ' + d.wins + '  ·  ' + T('Folds per loss') + ' ' + kd, T('Best streak') + ' ' + d.bestStreak]; line = rows.join('  ·  ');
  } else rows = ui.wrap(line, rs, 1, mw, true);
  if (ui.measure(line, rs, 1) < mw * 1.12) rows = [line];                       // too long for a narrow phone: two rows instead of small letters
  for (i = 0; i < rows.length; i++) ui.text(rows[i], cx, ty - 17 - (rows.length - 1 - i) * 15, rs, C.leaf, { al: 'c', st: 1, sh: 0.7, maxW: mw });
  ui.textWrap(tip, cx, ty, 10.5, C.text, mw, 14, { al: 'c', st: 0, sh: 0.7, bal: true });
  // tap the courier for a greeting
  if (ui.tapped(cx - 80, 66, 160, H - 130, true)) { this.lobby.emote(1.6); Audio.play('card', 0.5); }

  if (!d.story.seen && !this.cards && this.fade >= 1) this.startCards(D.PROLOGUE, 'prologue');
  else if (!this.loginSeen && login.canClaim && d.tutorial > 0 && !this.popups.length && !this.cards) { this.loginSeen = true; this.popups.push({ type: 'login', t: 0 }); }
};

/** The sheet on the right of the lobby: rank, mode, twist of the day, start. */
Screens.prototype._challenge = function (x, y, w, h) {
  var ui = this.ui, d = S.d, i, g = this.g, tier = D.tierOf(d.rating), ex = Math.max(0, h - 312), p = 14, zh = T.lang === 'zh';
  ui.sheet(x, y, w, h, {});
  // rank
  var ry = y + 32 + ex * 0.08;
  ui.mark('sealf', x + p - 4, ry - 21, 42, 42, tier.col, 0.9);
  ui.icon('trophy', x + p + 17, ry, 27, tier.col);
  // name and step leave room for the figure; in English they are one text, so that a narrow phone shrinks them alike
  var figw = ui.text(fmt(d.rating), x + w - p, ry - 10, 15, C.ink, { al: 'r', st: 2 }), step = tier.next ? T('step' + (tier.div + 1)) : '';
  var tnw = ui.text(T(tier.name) + (step && !zh ? ' ' + step : ''), x + p + 46, ry - 10, 16, tier.col, { st: 2, maxW: w - p * 2 - 54 - figw });
  if (step && zh) ui.text(step, x + p + 51 + tnw, ry - 9, 11, tier.col, { st: 1 });
  ui.bar(x + p + 46, ry + 2, w - p * 2 - 46, 5, tier.prog, tier.col);
  var row = d.streak > 1 ? ui.text('×' + d.streak, x + w - p, ry + 16, 11, C.red, { al: 'r', st: 1 }) + 13 : 0;       // the running streak
  if (row) ui.icon('flame', x + w - p - row + 6, ry + 15.5, 12, C.red);
  ui.text(tier.next ? T('Next step at {n}', fmt(Math.ceil(tier.next))) : T('The highest tally'), x + p + 46, ry + 16, 10, C.soft, { st: 0, maxW: w - p * 2 - 46 - (row ? row + 4 : 0) });

  // mode
  var my = ry + 32 + ex * 0.08, mw = (w - p * 2) / 3;
  ui.rule(x + w / 2, my - 2, w - p * 2, C.leaf2, 0.8);
  for (i = 0; i < D.MODE_IDS.length; i++) {
    var id = D.MODE_IDS[i], md = D.MODES[id], on = d.mode === id, mx = x + p + i * mw;
    ui.text(T(md.name), mx + mw / 2, my + 17, zh ? 17 : 14.5, on ? C.red : C.soft, { al: 'c', st: 2, maxW: mw - 4 });
    ui.text(md.tag, mx + mw / 2, my + 34, 10.5, on ? C.ink : C.faint, { al: 'c', st: 1 });
    if (on) ui.brush('line', mx + mw * 0.14, my + 38, mw * 0.76, 7, C.red, 0.95);
    if (ui.tapped(mx, my + 1, mw, 46)) { d.mode = id; S.save(); Audio.play('tap', 0.6); }
  }

  // ranked or casual
  var ky = my + 52 + ex * 0.08;
  ui.text(T(d.ranked ? 'Ranked' : 'Casual'), x + p, ky + 9, 13.5, C.ink, { st: 2 });
  // the very first duel is a warm-up, see makeRoster()
  ui.text(T(!d.ranked ? 'Your renown stays as it is' : (d.matches < 1 ? 'The first duel is not ranked' : 'Results change your renown')), x + p, ky + 25, 10, C.soft, { st: 0, maxW: w - p * 2 - 52 });
  var nr = ui.toggle(x + w - p - 44, ky + 6, d.ranked);
  if (nr !== d.ranked) { d.ranked = nr; S.save(); }

  // start; its place at the bottom right is where the thumb rests
  var bh = 50, by = y + h - bh - 13, gap = by - ky - 41 - ex * 0.08 - 58;
  if (gap > 60) ui.icon('crane', x + w / 2, by - gap / 2 - 2, Math.min(84, gap - 14), C.line, 0.34);      // tall screens: a crane in faded ink fills the sheet
  this._twist(x + p - 3, ky + 41 + ex * 0.08, w - p * 2 + 6, Math.min(58, by - ky - 41 - 10 - ex * 0.08));
  if (ui.button(x + p, by, w - p * 2, bh, { label: T('Play'), size: zh ? 22 : 21, ls: zh ? 4 : 1, sub: T(D.MODES[d.mode].name) + ' · ' + T('AI rivals'), snd: 'tap' })) g.startMatch();
};

/** Today's Twist: one special rule per day, with a bonus for the first win. */
Screens.prototype._twist = function (x, y, w, h) {
  var ui = this.ui, d = S.d, mut = D.MUTATORS[D.arcadeOf(S.dayNumber())], held = ui.held(x, y, w, h), bonus = d.arcade.date !== S.today();
  if (h < 34) return;
  ui.fibre(x, y, w, h, held ? 0x1b2038 : 0x262b48, { deckle: 1, r: 2, c2: 0x1a1e36 });
  ui.rect(x + 2.5, y + 2.5, w - 5, h - 5, C.leaf2, { stroke: 0.7, a: 0.7, r: 1 });
  ui.icon(mut.icon, x + 25, y + h / 2, 27, C.leaf);
  ui.text(T("Today's Twist") + (bonus ? '  ·  +150 ' + T('XP') : ''), x + 47, y + h * 0.27, 10, bonus ? C.leaf : C.dim, { st: 1, maxW: w - 72 });
  ui.text(T(mut.name), x + 47, y + h * 0.66, 15.5, C.text, { st: 2, maxW: w - 74 });
  ui.icon('next', x + w - 15, y + h / 2, 14, C.leaf);
  if (ui.tapped(x, y, w, h)) { Audio.play('tap', 0.7); this.popups.push({ type: 'twist', mut: mut, bonus: bonus, t: 0 }); }
};

/* ---------------------------------------------------------------- settings */

Screens.prototype._settings = function () {
  var ui = this.ui, d = S.d, s = d.settings, W = ui.W, H = ui.H, g = this.g, i;
  this._header('Settings');
  var x = ui.safeL + 14, y0 = 56, w = W - ui.safeR - 14 - x, h = H - y0 - 12, p = 18;
  ui.sheet(x, y0, w, h, {});
  var gap = 26, cw = (w - p * 2 - gap) / 2, rh = Math.min(66, (h - 82) / 5), lx = x + p, rx = lx + cw + gap, y = y0 + 11, before = JSON.stringify(s), sl = Math.min(150, cw * 0.5), size = s.btnScale, side = s.mirror;
  var self = this;
  function name(str, sub, px, py, mw) {
    // a label that finds no room on one line takes the place of its explanation
    var l = mw && ui.measure(str, 13.5, 1) > mw * 1.08 ? ui.wrap(str, 12.5, 1, mw, true) : null;
    if (l && l.length === 2) { ui.text(l[0], px, py + rh / 2 - 7.5, 12.5, C.ink, { st: 1 }); ui.text(l[1], px, py + rh / 2 + 7.5, 12.5, C.ink, { st: 1 }); return; }
    if (ui.measure(sub, 10, 0) > (mw || cw - 56) * 1.12) sub = '';                     // no room for an explanation in letters that can be read
    ui.text(str, px, py + rh / 2 - (sub ? 6.5 : 0), 13.5, C.ink, { st: 1, maxW: mw || cw - 60 });
    if (sub) ui.text(sub, px, py + rh / 2 + 9, 10, C.soft, { st: 0, maxW: mw || cw - 56 });
  }
  name(T('Look sensitivity'), '', lx, y);
  s.sens = ui.slider('sens', lx + cw - sl, y + rh / 2 - 11, sl, s.sens);
  name(T('Auto-fire'), T('Shoots when your aim rests on a rival'), rx, y);
  s.autoFire = ui.toggle(rx + cw - 44, y + rh / 2 - 11, s.autoFire);
  y += rh;
  name(T('Button size'), '', lx, y, cw - sl - 48);
  HUD.sizeSlider(ui, s, lx + cw - sl, y + rh / 2 - 11, sl);
  name(T('Mirror the controls'), T('Stick on the right, buttons on the left'), rx, y);
  s.mirror = ui.toggle(rx + cw - 44, y + rh / 2 - 11, s.mirror);
  y += rh;
  name(T('Sound effects'), '', lx, y);
  s.sfx = ui.slider('sfx', lx + cw - sl, y + rh / 2 - 11, sl, s.sfx);
  name(T('Aim assist'), T('Slows your aim gently near a rival'), rx, y);
  s.aimAssist = ui.toggle(rx + cw - 44, y + rh / 2 - 11, s.aimAssist);
  y += rh;
  name(T('Music'), '', lx, y);
  s.music = ui.slider('music', lx + cw - sl, y + rh / 2 - 11, sl, s.music);
  var vw = Math.min((cw - 24) / 2, ui.measure(T('Vibration'), 13.5, 1) + 74), mx = rx + vw + 24;      // two switches share this half
  name(T('Vibration'), '', rx, y, vw - 54);
  s.haptics = ui.toggle(rx + vw - 44, y + rh / 2 - 11, s.haptics);
  name(T('Reduce motion'), T('The view stays calm'), mx, y, cw - vw - 24 - 54);
  s.motion = !ui.toggle(rx + cw - 44, y + rh / 2 - 11, !s.motion);
  y += rh;
  ui.rule(x + w / 2, y + 1, w - p * 2, C.leaf2, 0.75);
  y += 3;

  var lab = [ui.measure(T('Graphics'), 13.5, 1) + 12, ui.measure(T('Language'), 13.5, 1) + 12], bw = Math.min(96, (w - p * 2 - lab[0] - lab[1] - 22 - 4 * 5) / 6);
  function choices(label, k, px, list, isOn, pick) {
    ui.text(T(label), px, y + rh / 2, 13.5, C.ink, { st: 1 });
    px += lab[k];
    for (i = 0; i < list.length; i++) if (ui.ghost(px + i * (bw + 5), y + rh / 2 - 16, bw, 32, { label: list[i][0], size: 12.5, sel: isOn(list[i][1]) })) pick(list[i][1]);
  }
  choices('Graphics', 0, lx, [[T('Auto'), -1], [T('Low'), 0], [T('Medium'), 1], [T('High'), 2]], function (v) { return s.quality === v; }, function (v) { s.quality = v; });
  choices('Language', 1, x + w - p - lab[1] - bw * 2 - 5, [['简体中文', 'zh'], ['English', 'en']], function (v) { return T.lang === v; }, function (v) { s.lang = v; T.setLang(v); });
  y += rh;
  // at the foot: what the game is, whose work is in it, and the way to begin again, whose question takes both places
  var fh = Math.max(44, y0 + h - 9 - y), rw = 186, ry = y + fh / 2 - 16, r1 = 72, pol = P.hasPolicy() ? 80 : 0;
  ui.textBox(T(ABOUT), lx, y + 1, 10.5, C.soft, w - p * 2 - rw - pol - 18, fh, { st: 0, lh: 1.42 });
  if (pol && !self.confirmReset && ui.ghost(x + w - p - rw - pol, ry, 72, 32, { label: T('Privacy'), size: 12.5 })) P.openPolicy(T.lang);
  if (!self.confirmReset && ui.ghost(x + w - p - rw, ry, r1, 32, { label: T('Credits'), size: 12.5 })) this.popups.push({ type: 'credits', t: 0 });
  if (ui.ghost(x + w - p - (self.confirmReset ? rw : rw - r1 - 8), ry, self.confirmReset ? rw : rw - r1 - 8, 32, { label: self.confirmReset ? T('Tap again to erase everything') : T('Reset progress'), size: 12, tcol: C.red })) {
    if (self.confirmReset) { S.reset(); self.confirmReset = false; self.lobby.refresh(); self.say(T('Progress erased'), C.red); } else self.confirmReset = true;
  }
  if (s.btnScale !== size || s.mirror !== side) this.showT = 1.4; else if (this.showT > 0 && ui.ptr.down) this.showT = Math.max(this.showT, 0.6);
  if (JSON.stringify(s) !== before) { this.unsaved = true; Audio.setVolumes(s.sfx, s.music); }      // heard at once,
  if (this.unsaved && !ui.ptr.down) { this.unsaved = false; g.saveSettings(); }                       // stored when the finger lifts
  if (this.showT > 0) HUD.sample(ui, s, Math.min(1, this.showT / 0.4));
};

/* ------------------------------------------------------------------ popups */

// texts: icon, line for touch, line for keyboard and mouse
var GUIDE = [
  ['swap', 'Left thumb: move. Right thumb: look.', 'WASD to move, Space to jump, mouse to look.'],
  ['fire', 'Fire by yourself, or let auto-fire do it when your aim is true.', 'Left button fires, right button aims.'],
  ['aim', 'Aim down the sights for a steadier shot.', 'R reloads, 1 2 3 change weapons, Esc pauses.'],
  ['slide', 'Crouch while sprinting to slide.', 'Shift or C crouches; while sprinting it slides.'],
  ['climb', 'Run or jump at a low wall to climb over it.', 'Run or jump at a low wall to climb over it.'],
  ['echo', 'Your tool recharges by itself. Use it every round.', 'Q or E uses your tool. It recharges by itself.'],
  ['crane', 'Catch the Golden Crane: more damage, more speed.', 'Catch the Golden Crane: more damage, more speed.'],
  ['crown', 'Fold every rival to win the round. When time runs out, more couriers standing win, then more health left.', 'Fold every rival to win the round. When time runs out, more couriers standing win, then more health left.']
];

/** Paper sheet in the middle of the screen with a way to close it. Returns [x, y]. */
Screens.prototype._letter = function (w, h, t, close) {
  var ui = this.ui, W = ui.W, H = ui.H, e = M.easeOut(M.clamp01(t / 0.28)), x = W / 2 - w / 2, y = H / 2 - h / 2 + (1 - e) * 22;
  ui.alpha = 1;
  ui.rect(0, 0, W, H, 0x0b070b, { a: Math.min(0.72, t * 4) });
  ui.alpha = M.clamp01(t / 0.18);
  ui.sheet(x, y, w, h, {});
  if (close) {
    var cap = ui.capsule, cx = x + w - 20;
    if (cap && cx + 22 > cap.l && y - 2 < cap.b) cx = cap.l - 24;           // beside the WeChat menu capsule, never under it
    if (ui.iconBtn('close', cx, y + 20, 15, C.soft, { snd: 'back' })) this.popups.shift();
  }
  this._lx = x; this._ly = y;
};

/** Whose work is in the game: one row per kind of work, set as large as the space allows. */
Screens.prototype._credits = function (x, y, w, h) {
  var ui = this.ui, zh = T.lang === 'zh', col = zh ? 48 : 74, gap = 6, size = 12, list = CREDITS, scans = SCANS.join(zh ? '、' : ', '), lh, sum, i, k, l;
  function lines(i) { return ui.wrap(T.of(list[i].text).replace('{scans}', scans), size, 0, w - col); }
  for (;; size -= 0.5) {
    lh = size * 1.42;
    for (sum = gap * (list.length - 1), i = 0; i < list.length; i++) sum += lines(i).length * lh;
    if (sum <= h || size <= 9) break;
  }
  y += Math.max(0, (h - sum) / 2) + lh / 2;
  for (i = 0; i < list.length; i++) {
    l = lines(i);
    ui.text(T.of(list[i].head), x, y, size, C.red, { st: 1, maxW: col - 10 });
    for (k = 0; k < l.length; k++) ui.text(l[k], x + col, y + k * lh, size, C.ink, { st: 0 });
    y += l.length * lh + gap;
  }
};

/** All honours and what they are given for, three in a row. */
Screens.prototype._fame = function (x, y, w, h) {
  var ui = this.ui, n = D.MEDAL_IDS.length, cw = (w - 16) / 3, ch = h / Math.ceil(n / 3), i, k, d, l, cx, cy;
  for (i = 0; i < n; i++) {
    d = D.MEDALS[D.MEDAL_IDS[i]]; l = ui.wrap(T(d.desc), 10, 0, cw - 32, true);
    cx = x + (i % 3) * (cw + 8); cy = y + (Math.floor(i / 3) + 0.5) * ch;
    this._stamp(d, cx + 13, cy, 13, 1);
    cy -= l.length * 6;
    ui.text(T(d.name), cx + 32, cy, 12.5, C.ink, { st: 2, maxW: cw - 32 });
    for (k = 0; k < l.length; k++) ui.text(l[k], cx + 32, cy + 12.5 + k * 11.5, 10, C.soft, { st: 0 });
  }
};

Screens.prototype._popup = function () {
  var ui = this.ui, p = this.popups[0], W = ui.W, H = ui.H, t = p.t, x, y, w, h, i, zh = T.lang === 'zh';
  if (p.type === 'login') {
    w = Math.min(430, W - 40); h = Math.min(286, H - 24);
    this._letter(w, h, t, true); if (this.popups[0] !== p) { ui.alpha = 1; return; }
    this._loginCalendar(this._lx, this._ly, w, h, true);
    ui.alpha = 1;
    return;
  }
  if (p.type === 'info') {
    w = Math.min(500, W - 40); h = Math.min(H - 16, ui.wrap(p.text, 12, 0, w - 44).length * 18.6 + (zh ? 162 : 148));
    this._letter(w, h, t, true); x = this._lx; y = this._ly;
    ui.text(p.title, W / 2, y + 26, 18, C.ink, { al: 'c', st: 2, ls: 1 });
    ui.rule(W / 2, y + 43, w * 0.6, C.leaf2, 0.9);
    ui.textBox(p.text, x + 22, y + 52, 12, C.ink, w - 44, h - (zh ? 160 : 146), { st: 0, lh: 1.55 });
    ui.text(T('HEALTHY GAMING'), W / 2, y + h - (zh ? 92 : 78), 11, C.red, { al: 'c', st: 1 });
    ui.text(zh ? T.ADVICE[0] : T('Suitable for ages 12 and up. Play in moderation and take regular breaks.'), W / 2, y + h - (zh ? 76 : 62), 9.5, C.soft, { al: 'c', st: 0, maxW: w - 24 });
    if (zh) ui.text(T.ADVICE[1], W / 2, y + h - 62, 9.5, C.soft, { al: 'c', st: 0, maxW: w - 24 });
    if (ui.button(W / 2 - 66, y + h - 45, 132, 31, { label: T('Got it'), size: 14 })) this.popups.shift();
    ui.alpha = 1;
    return;
  }
  if (p.type === 'credits') {
    w = Math.min(640, W - 28); h = Math.min(350, H - 12);
    this._letter(w, h, t, true); x = this._lx; y = this._ly;
    ui.text(T('Credits'), W / 2, y + 24, 18, C.ink, { al: 'c', st: 2, ls: zh ? 4 : 1 });
    ui.rule(W / 2, y + 40, w * 0.6, C.leaf2, 0.9);
    this._credits(x + 24, y + 50, w - 48, h - 102);
    if (ui.button(W / 2 - 66, y + h - 43, 132, 31, { label: T('Got it'), size: 14 })) this.popups.shift();
    ui.alpha = 1;
    return;
  }
  if (p.type === 'guide') {
    w = Math.min(640, W - 24); h = Math.min(352, H - 12);
    this._letter(w, h, t, true); x = this._lx; y = this._ly;
    for (i = 0; i < 2; i++) if (ui.tab(W / 2 - 150 + i * 150, y + 5, 150, 44, T(i ? 'Honours' : 'How to duel'), !!p.fame === !!i, { size: 17 })) p.fame = i;
    var gw = (w - 60) / 2, gh = (h - 104) / 4, kb = P.hasKeyboard ? 2 : 1, line;
    if (p.fame) this._fame(x + 20, y + 52, w - 40, h - 102);
    else for (i = 0; i < GUIDE.length; i++) {
      var gx = x + 22 + (i % 2) * (gw + 16), gy = y + 52 + Math.floor(i / 2) * gh;
      ui.icon(GUIDE[i][0], gx + 14, gy + gh / 2, 25, C.red);
      line = T(kb === 1 && !i && S.d.settings.mirror ? 'Right thumb: move. Left thumb: look.' : GUIDE[i][kb]);
      var gl = ui.wrap(line, 11.5, 0, gw - 36, true);
      ui.textWrap(line, gx + 34, gy + gh / 2 - (gl.length - 1) * 7.5, 11.5, C.ink, gw - 36, 15, { st: 0, bal: true });
    }
    if (ui.button(W / 2 - 66, y + h - 43, 132, 31, { label: T('Got it'), size: 14 })) this.popups.shift();
    ui.alpha = 1;
    return;
  }
  if (p.type === 'twist') {
    w = Math.min(380, W - 40); h = 214;
    this._letter(w, h, t, true); x = this._lx; y = this._ly;
    ui.text(T("Today's Twist"), W / 2, y + 25, 12, C.red, { al: 'c', st: 1, ls: zh ? 2 : 0 });
    ui.icon(p.mut.icon, W / 2, y + 58, 36, C.ink);
    ui.text(T(p.mut.name), W / 2, y + 95, 21, C.ink, { al: 'c', st: 2 });
    ui.textWrap(T(p.mut.desc), W / 2, y + 119, 12, C.soft, w - 50, 16, { al: 'c', st: 0, bal: true });
    if (p.bonus) ui.text(T('First win today: +150 XP'), W / 2, y + 150, 11, C.gold, { al: 'c', st: 1 });
    if (ui.button(W / 2 - 90, y + h - 48, 180, 35, { label: T('Play'), sub: '', size: 17, ls: zh ? 3 : 0.5 })) { this.popups.shift(); this.g.startMatch({ arcade: true }); }
    ui.alpha = 1;
    return;
  }
  // rewards and level-ups
  if (t < 0.05 && !p.snd) { p.snd = true; Audio.play(p.type === 'level' ? 'levelup' : 'claim', 0.8); }
  w = Math.min(350, W - 40); h = 208;
  this._letter(w, h, t, false); y = this._ly;
  if (p.type === 'level') {
    ui.text(T('A new level'), W / 2, y + 29, 14, C.red, { al: 'c', st: 2, ls: zh ? 4 : 1 });
    ui.text(String(p.lvl), W / 2, y + 74, 52, C.ink, { al: 'c', st: 2, sc: M.lerp(1.25, 1, M.easeOut(M.clamp01(t / 0.35))) });
  } else {
    var st = 1 + (1 - M.easeOut(M.clamp01((t - 0.12) / 0.22))) * 0.7;
    if (t > 0.12) ui.seal(W / 2, y + 52, 50 * st, p.reward.finish || p.reward.palette ? '新' : '收', { a: M.clamp01((t - 0.12) / 0.12) });
    ui.text(p.title, W / 2, y + 96, 18, C.ink, { al: 'c', st: 2, ls: zh ? 1.5 : 0, maxW: w - 40 });
  }
  ui.rule(W / 2, y + 115, w * 0.66, C.leaf2, 0.8);
  this._rewardRow(p.reward, W / 2, y + 134, 15);
  if (ui.button(W / 2 - 78, y + h - 52, 156, 38, { label: T('Collect'), size: 16 }) || (t > 0.5 && ui.tapped(0, 0, W, H, true))) this.popups.shift();
  ui.alpha = 1;
};

require('./screens2')(Screens);
require('./screens3')(Screens);

module.exports = Screens;
