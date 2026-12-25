'use strict';
/**
 * Everything outside a match: the 3D lobby scene and all menu screens
 * (lobby, loadout, missions + daily gift, capsules, style, settings, results) with their popups.
 */
var M = require('./math');
var m4 = M.m4;
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var R = require('./renderer');
var S = require('./save');
var WorldMod = require('./world');
var Actor = require('./actor');
var Assets = require('./assets');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL, fmt = UI.fmt;
var STAT_NAMES = ['Damage', 'Fire rate', 'Range', 'Mobility'];
var SLOT_NAMES = { primary: 'PRIMARY', secondary: 'SECONDARY', melee: 'MELEE', utility: 'UTILITY' };
var SLOT_ICONS = { primary: 'gun', secondary: 'fire', melee: 'blade', utility: 'orb' };
var KIND_NAMES = { auto: 'Full auto', semi: 'Semi auto', burst: 'Burst', shotgun: 'Shotgun', sniper: 'Sniper', launcher: 'Launcher', melee: 'Melee', 'throw': 'Throwable', heal: 'Support', dash: 'Mobility' };
var CALL_A = ['Swift', 'Lucky', 'Neon', 'Silent', 'Rapid', 'Solar', 'Frost', 'Turbo', 'Mighty', 'Cosmic', 'Brave', 'Shadow', 'Crimson', 'Azure', 'Wild', 'Iron'];
var CALL_B = ['Falcon', 'Otter', 'Comet', 'Tiger', 'Pixel', 'Raven', 'Fox', 'Viper', 'Panda', 'Rocket', 'Wolf', 'Lynx', 'Hawk', 'Koi', 'Mantis', 'Yak'];
var TIPS = [
  'Headshots deal bonus damage with every gun.',
  'Slide while sprinting to cross open ground fast.',
  'Launch pads throw you onto high ground. Height wins duels.',
  'Swap to your secondary instead of reloading mid-fight.',
  'Win streaks boost the Shards you earn.',
  'Daily missions refresh at midnight. Finish all three for a free Capsule.',
  'Your utility recharges on a cooldown. Use it every round.',
  'A star shard falls every round. Grab it for Overdrive.',
  'Tap JUMP in mid-air for a second hop.',
  'Medals pay bonus XP. Try an elimination in mid-air.',
  'The Season Road never expires. Play at your own pace.'
];
var AGE_NOTE = 'SHARDFALL is a simple arena shooter for ages 12 and up, set in a fictional world of stylised robots with no realistic violence. There is no chat with strangers and nothing to buy. Minors should play in moderation, with a guardian\'s guidance.';
var _m = m4.create(), _cw = m4.create();

function Screens(g) {
  this.g = g; this.ui = g.ui; this.r = g.r; this.fx = g.fx;
  this.screen = 'lobby';
  this.fade = 0;
  this.time = 0;
  this.world = WorldMod.buildMap('lobby');
  this.meshes = [];
  for (var wm = 0; wm < this.world.meshes.length; wm++) this.meshes.push(this.r.createMesh(this.world.meshes[wm]));
  this.world.meshes = null;
  this.cam = new R.Camera();
  this.cam.pos = [1.0, 1.6, 4.6];
  this.avatar = null; this.avatarKey = '';
  this.spin = Math.PI + 0.3;
  this.emoteT = 0;
  this.sel = { slot: 'primary', id: S.d.loadout.primary };
  this.popups = [];
  this.toast = null;
  this.result = null;
  this.capAnim = null;
  this.loginSeen = false;
  this.confirmReset = false;
  this.tip = Math.floor(Math.random() * TIPS.length);
  this.preview = null;        // { id, finish, x, y, w } weapon floating in front of the camera
  this.moteT = 0;
  this.cards = null;          // story cards on screen: { lines, i, t, kind }
  this.storySel = -1;
  this.seasonPage = -1;
}

Screens.prototype.enter = function (screen) {
  var w = this.world;
  this.r.setScene({ statics: this.meshes, env: w.env, center: w.center, radius: w.radius });
  this.fx.clear();
  this.fx.halos = w.glowLights;
  Audio.music('menu');
  this.avatarKey = '';
  this.cards = null;
  this.go(screen || 'lobby');
};

Screens.prototype.go = function (screen) {
  this.screen = screen;
  this.fade = 0;
  this.confirmReset = false;
  if (screen === 'loadout') this.sel = { slot: this.sel.slot, id: S.d.loadout[this.sel.slot] };
  if (screen === 'lobby') { this.tip = (this.tip + 1) % TIPS.length; S.refreshDaily(); }
  if (screen === 'story') this.storySel = -1;
  if (screen === 'season') this.seasonPage = -1;
};

Screens.prototype.say = function (text, col) { this.toast = { text: text, col: col || 0xffffff, t: 0 }; };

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
    this.pushReward(T('WARDEN BEATEN'), out.story.reward);
    if (out.story.finale) this.startCards(D.EPILOGUE, 'epilogue');
  }
  if (out.ups.length) this.pushLevelUps(out.ups);
};

Screens.prototype._refreshAvatar = function () {
  var d = S.d, lo = d.loadout, key = d.palette + '|' + lo.primary + '|' + S.finishOf(lo.primary) + '|' + lo.secondary + '|' + lo.melee;
  if (key === this.avatarKey && this.avatar) return;
  this.avatarKey = key;
  var fin = {};
  fin[lo.primary] = S.finishOf(lo.primary); fin[lo.secondary] = S.finishOf(lo.secondary); fin[lo.melee] = S.finishOf(lo.melee);
  this.avatar = new Actor({ id: 0, name: d.name, team: 'a', friendly: true, palette: d.palette, loadout: lo, finishes: fin });
  this.avatar.reset(0, 0, 0, this.spin);
  this.avatar.spawnT = 0;
};

/* ----------------------------------------------------------------- update */

Screens.prototype.update = function (dt) {
  this.time += dt;
  this.fade = Math.min(1, this.fade + dt * 6);
  if (this.emoteT > 0) this.emoteT -= dt;
  if (this.toast) { this.toast.t += dt; if (this.toast.t > 2.2) this.toast = null; }
  if (this.popups.length) this.popups[0].t += dt;
  if (this.capAnim) this.capAnim.t += dt;
  if (this.cards) this.cards.t += dt;
  if (this.result) this.result.t += dt;
  this._refreshAvatar();
  var a = this.avatar;
  a.spawnT += dt;
  a.walkPhase += dt * 2;
  a.yaw = this.spin + Math.sin(this.time * 0.5) * 0.12;
  // ambient motes around the crystals
  this.moteT -= dt;
  if (this.moteT <= 0) {
    this.moteT = 0.25;
    var gl = this.world.glowLights, h = gl[Math.floor(Math.random() * Math.min(gl.length, 2))];
    if (h) this.fx.motes(h.x, h.y - 2, h.z, h.col, 1, 0.7);
  }
  this.fx.update(dt);
  // camera
  var cam = this.cam, t = this.time;
  var tx = 1.0, ty = 1.6, tz = 4.6, lx = 0.3, ly = 1.05;
  if (this.screen === 'style') { tx = 1.15; tz = 3.7; lx = 0.95; ly = 1.0; }
  else if (this.screen === 'results') { tx = 0.2; tz = 4.2; lx = 0; ly = 1.1; }
  cam.pos[0] = M.damp(cam.pos[0], tx + Math.sin(t * 0.3) * 0.18, 4, dt);
  cam.pos[1] = M.damp(cam.pos[1], ty + Math.sin(t * 0.23) * 0.05, 4, dt);
  cam.pos[2] = M.damp(cam.pos[2], tz, 4, dt);
  this._lx = M.damp(this._lx === undefined ? lx : this._lx, lx, 4, dt);
  this._ly = M.damp(this._ly === undefined ? ly : this._ly, ly, 4, dt);
};

/* ----------------------------------------------------------------- render */

var _pvTint = [1.3, 1.3, 1.35];   // showroom lighting: the weapon reads against dark panels

Screens.prototype.render = function () {
  var r = this.r, cam = this.cam, a = this.avatar;
  cam.fovY = 44 * M.DEG; cam.roll = 0;
  cam.lookAt(this._lx || 0, this._ly || 1, 0);
  cam.update(P.W / P.H);
  Audio.setListener(cam.pos[0], cam.pos[1], cam.pos[2], cam.yaw);
  r.begin();
  var won = this.screen === 'results' && this.result && this.result.res.won;
  var showAvatar = (this.screen === 'lobby' || this.screen === 'style') && !this.capAnim;
  if (showAvatar) a.draw(r, this.time, (this.emoteT > 0 || won) ? { emote: 1 } : { relax: true });
  var pv = this.preview;
  if (pv) {
    // a weapon model pinned to a screen position, slowly turning
    var mesh = Assets.weapon(pv.id, pv.finish), bd = mesh.bounds, ui = this.ui;
    var d = 2.2, hh = d * Math.tan(cam.fovY / 2), hw = hh * cam.aspect;
    var nx = pv.x / ui.W * 2 - 1, ny = 1 - pv.y / ui.H * 2;
    var len = Math.max(bd[5] - bd[2], (bd[4] - bd[1]) * 2.9, (bd[3] - bd[0]) * 2.9, 0.2);
    var sc = (pv.w / ui.W * 2 * hw) / len;
    var Rr = cam.right, U = cam.up, F = cam.fwd;
    _cw[0] = Rr[0]; _cw[1] = Rr[1]; _cw[2] = Rr[2]; _cw[3] = 0;
    _cw[4] = U[0]; _cw[5] = U[1]; _cw[6] = U[2]; _cw[7] = 0;
    _cw[8] = -F[0]; _cw[9] = -F[1]; _cw[10] = -F[2]; _cw[11] = 0;
    _cw[12] = cam.pos[0]; _cw[13] = cam.pos[1]; _cw[14] = cam.pos[2]; _cw[15] = 1;
    m4.translate(_m, _cw, nx * hw, ny * hh, -d);
    m4.rotateY(_m, _m, Math.PI / 2 + Math.sin(this.time * 0.9) * 0.45 + (pv.spin || 0));
    m4.rotateX(_m, _m, 0.12 + Math.sin(this.time * 1.3) * 0.06);
    m4.scale(_m, _m, sc, sc, sc);
    m4.translate(_m, _m, -(bd[0] + bd[3]) / 2, -(bd[1] + bd[4]) / 2, -(bd[2] + bd[5]) / 2);
    r.draw(mesh, _m, 0, _pvTint, 1.0);
  }
  this.fx.drawSolids(r);
  this.fx.build(cam, this.time);
  var fx = this.fx;
  r.render(cam, { particles: function (rr) { fx.draw(rr); } });
};

/* --------------------------------------------------------------------- ui */

Screens.prototype.draw = function () {
  var ui = this.ui, W = ui.W, H = ui.H;
  this.preview = null;
  var modal = this.popups.length > 0 || !!this.capAnim || !!this.cards;
  var revealed = (!!this.capAnim && this.capAnim.t >= 1.0) || !!this.cards;   // the opened capsule / story card owns the whole screen
  if (!revealed) {
    if (this.screen !== 'lobby' && this.screen !== 'style' && this.screen !== 'loadout') ui.rect(0, 0, W, H, 0x060a18, { a: 0.5 * this.fade });
    ui.inputOn = !modal;
    ui.alpha = this.fade;
    switch (this.screen) {
      case 'lobby': this._lobby(); break;
      case 'loadout': this._loadout(); break;
      case 'missions': this._missions(); break;
      case 'capsules': this._capsules(); break;
      case 'style': this._style(); break;
      case 'settings': this._settings(); break;
      case 'results': this._results(); break;
      case 'story': this._story(); break;
      case 'season': this._season(); break;
    }
  }
  ui.alpha = 1;
  ui.inputOn = true;
  if (this.cards) this._cards();
  else if (this.capAnim) this._capsuleReveal();
  else if (this.popups.length) this._popup();
  if (this.toast) {
    var t = this.toast, a = Math.min(1, t.t / 0.15) * Math.min(1, (2.2 - t.t) / 0.3), tw = ui.measure(t.text, 12, 1) + 36;
    ui.alpha = a;
    ui.rect(W / 2 - tw / 2, 50, tw, 26, 0x0a1020, { r: 13, a: 0.92 });
    ui.rect(W / 2 - tw / 2, 50, tw, 26, t.col, { r: 13, stroke: 1.2 });
    ui.text(t.text, W / 2, 63, 12, t.col, { al: 'c', st: 1 });
    ui.alpha = 1;
  }
};

Screens.prototype._currencies = function () {
  var ui = this.ui, d = S.d;
  var right = ui.capsule ? ui.capsule.l - 10 : ui.W - ui.safeR - 12, y = 10;
  var items = [['shard', C.cyan, d.shards], ['core', C.violet, d.cores]];
  var x = right;
  for (var i = 0; i < items.length; i++) {
    var txt = fmt(items[i][2]), w = Math.max(62, ui.measure(txt, 12, 1) + 36);
    x -= w;
    ui.rect(x, y, w, 26, 0x0a1020, { r: 13, a: 0.7 });
    ui.rect(x, y, w, 26, items[i][1], { r: 13, a: 0.5, stroke: 1 });
    ui.icon(items[i][0], x + 14, y + 13, 15, items[i][1]);
    ui.text(txt, x + w - 10, y + 13, 12, 0xffffff, { al: 'r', st: 1 });
    x -= 8;
  }
  return x;
};

Screens.prototype._header = function (title) {
  var ui = this.ui, x = ui.safeL + 12;
  if (ui.ghost(x, 8, 40, 32, { icon: 'back', snd: 'back' })) this.go('lobby');
  ui.text(T(title), x + 52, 24, 18, 0xffffff, { st: 2, ls: 2, sh: 0.5 });
  this._currencies();
};

function rewardItems(r) {
  var out = [];
  if (r.xp) out.push(['bolt', C.green, '+' + fmt(r.xp) + ' XP']);
  if (r.shards) out.push(['shard', C.cyan, '+' + fmt(r.shards)]);
  if (r.cores) out.push(['core', C.violet, '+' + r.cores]);
  if (r.capsules) out.push(['capsule', C.gold, '+' + r.capsules]);
  if (r.finish && D.FINISHES[r.finish]) out.push(['paint', D.RARITY[D.FINISHES[r.finish].rarity].col, T(D.FINISHES[r.finish].name) + ' ' + T('finish')]);
  if (r.palette && D.PALETTES[r.palette]) out.push(['user', C.gold, T(D.PALETTES[r.palette].name) + ' ' + T('colours')]);
  return out;
}

Screens.prototype._rewardRow = function (r, cx, y, size) {
  var ui = this.ui, items = rewardItems(r), w = 0, i, ws = [];
  for (i = 0; i < items.length; i++) { ws[i] = ui.measure(items[i][2], size, 1) + size * 1.5 + 12; w += ws[i]; }
  var x = cx - w / 2;
  for (i = 0; i < items.length; i++) {
    ui.icon(items[i][0], x + size * 0.6, y, size * 1.2, items[i][1]);
    ui.text(items[i][2], x + size * 1.4, y, size, 0xffffff, { st: 1 });
    x += ws[i];
  }
};

/* ------------------------------------------------------------------ lobby */

Screens.prototype._lobby = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, g = this.g, i;
  var x = ui.safeL + 12;

  // player chip
  ui.rect(x, 8, 186, 36, 0x0a1020, { r: 10, a: 0.7 });
  var pal = D.PALETTES[d.palette];
  ui.circle(x + 19, 26, 13, pal.body, 1);
  ui.circle(x + 19, 26, 13, 0xffffff, 0.8, 1.5);
  ui.icon('user', x + 19, 26, 15, pal.trim, 1);
  ui.text(d.name, x + 40, 19, 12, 0xffffff, { st: 1, maxW: 96 });
  ui.text(T('LV') + ' ' + d.lvl, x + 178, 19, 10, C.gold, { al: 'r', st: 2 });
  ui.bar(x + 40, 31, 138, 6, d.xp / D.xpForLevel(d.lvl), C.green);
  this._currencies();
  if (T.lang === 'zh') {
    ui.ageBadge(x + 194, 8, D.AGE_RATING);
    if (ui.tapped(x + 190, 4, 38, 44)) { Audio.play('tap', 0.6); this.popups.push({ type: 'info', title: T('Age rating') + ' ' + D.AGE_RATING, text: T(AGE_NOTE), t: 0 }); }
  }

  // left navigation
  var claim = S.claimable(), login = S.loginState();
  var nextCh = d.story.done < D.STORY.length;
  var nav = [
    ['story', 'crown', 'ASCENT', nextCh && d.story.done === 0 && d.matches > 0 ? true : 0], ['season', 'star', 'SEASON', S.seasonState().claimable],
    ['loadout', 'gun', 'LOADOUT', 0], ['missions', 'list', 'MISSIONS', claim + (login.canClaim ? 1 : 0)],
    ['capsules', 'capsule', 'CAPSULES', d.capsules], ['style', 'paint', 'STYLE', 0], ['settings', 'gear', 'SETTINGS', 0]
  ];
  var ny = 54, nh = Math.min(40, (H - ny - 12) / nav.length - 5);
  for (i = 0; i < nav.length; i++) {
    if (ui.ghost(x, ny + i * (nh + 5), 128, nh, { icon: nav[i][1], label: T(nav[i][2]), size: 11.5, badge: nav[i][3] || 0, a: 0.78, icol: i === 0 ? C.gold : (i === 1 ? C.gold : undefined) })) this.go(nav[i][0]);
  }

  // right column: rank, mode, play
  var pw = 214, px = W - ui.safeR - pw - 12, py = 52;
  var tier = D.tierOf(d.rating);
  ui.panel(px, py, pw, 66, { a: 0.8 });
  ui.icon('trophy', px + 26, py + 28, 30, tier.col);
  ui.text((T(tier.name) + tier.roman).toUpperCase(), px + 52, py + 18, 15, tier.col, { st: 2, ls: 1 });
  ui.text(fmt(d.rating) + ' ' + T('RP'), px + pw - 12, py + 18, 11, 0xffffff, { al: 'r', st: 1 });
  ui.bar(px + 52, py + 31, pw - 64, 7, tier.prog, tier.col);
  ui.text(tier.next ? T('Next rank at {n}', fmt(Math.ceil(tier.next))) : T('Top tier reached'), px + 52, py + 49, 8.5, C.dim, { st: 0 });
  if (d.streak > 1) {
    ui.icon('flame', px + pw - 44, py + 50, 12, C.orange);
    ui.text('x' + d.streak, px + pw - 12, py + 50, 10, C.orange, { al: 'r', st: 2 });
  }

  var my = py + 74, bw = (pw - 12) / 3;
  for (i = 0; i < D.MODE_IDS.length; i++) {
    var id = D.MODE_IDS[i], md = D.MODES[id], on = d.mode === id, bx = px + i * (bw + 6);
    ui.rect(bx, my, bw, 44, on ? 0x16305a : 0x0d1326, { r: 8, a: on ? 0.92 : 0.75 });
    ui.rect(bx, my, bw, 44, on ? C.cyan : C.line, { r: 8, stroke: on ? 1.8 : 1.2 });
    ui.text(md.tag, bx + bw / 2, my + 15, 15, on ? C.cyan : 0xffffff, { al: 'c', st: 2 });
    ui.text(T(md.name).toUpperCase(), bx + bw / 2, my + 32, 8.5, on ? 0xffffff : C.dim, { al: 'c', st: 1, ls: 0.5 });
    if (ui.tapped(bx, my, bw, 44)) { d.mode = id; S.save(); Audio.play('tap', 0.6); }
  }
  var ry = my + 52;
  ui.rect(px, ry, pw, 34, 0x0d1326, { r: 8, a: 0.75 });
  ui.text(T(d.ranked ? 'RANKED' : 'CASUAL'), px + 12, ry + 12, 11, d.ranked ? C.gold : 0xffffff, { st: 2, ls: 1 });
  ui.text(T(d.ranked ? 'Wins and losses move your rating' : 'Relaxed match, rating is safe'), px + 12, ry + 25, 7.5, C.dim, { st: 0, maxW: pw - 76 });
  var nr = ui.toggle(px + pw - 54, ry + 6, d.ranked);
  if (nr !== d.ranked) { d.ranked = nr; S.save(); }

  var ph = 54, pby = H - Math.min(ui.safeB, 10) - ph - 12;
  var ay = ry + 42, ah = Math.min(52, pby - ay - 10);
  if (ah >= 40) this._arcadeTile(px, ay, pw, ah);
  if (ui.button(px, pby, pw, ph, { label: T('PLAY'), size: 26, col: C.gold, c2: 0xff8a2b, skew: -10, glow: true, sub: T(D.MODES[d.mode].name) + ' · ' + T('vs AI rivals'), snd: 'go' })) g.startMatch();

  // centre: name plate + rotating tip
  var cx = (x + 128 + px) / 2;
  ui.text(T(TIPS[this.tip]), cx, H - 20, 9, 0xffffff, { al: 'c', st: 0, a: 0.75, sh: 0.6, maxW: px - x - 150 });
  if (d.matches > 0) {
    var kd = d.deaths ? (d.kills / d.deaths).toFixed(2) : String(d.kills);
    ui.text(T('Wins') + ' ' + d.wins + '   ·   ' + T('K/D') + ' ' + kd + '   ·   ' + T('Best streak') + ' ' + d.bestStreak, cx, H - 36, 9, C.dim, { al: 'c', st: 1, sh: 0.6 });
  } else {
    ui.text(T('Welcome, Striker. Your first match is a warm-up.'), cx, H - 36, 10, C.cyan, { al: 'c', st: 1, sh: 0.6, maxW: px - x - 150 });
  }
  // tap the Striker for a cheer
  if (ui.tapped(cx - 70, 70, 140, H - 140)) { this.emoteT = 1.6; Audio.play('claim', 0.5); }

  if (!d.story.seen && !this.cards && this.fade >= 1) this.startCards(D.PROLOGUE, 'prologue');
  else if (!this.loginSeen && login.canClaim && d.tutorial > 0 && !this.popups.length && !this.cards) { this.loginSeen = true; this.popups.push({ type: 'login', t: 0 }); }
};

/* ---------------------------------------------------------------- loadout */

Screens.prototype._loadout = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, sel = this.sel;
  var x = ui.safeL + 12, y0 = 52;
  // dim everything except the showroom window, so the 3D weapon behind the UI stays fully lit
  var wx0 = x + 106 + 148 + 10, ww = W - ui.safeR - 12 - wx0, wh = Math.max(70, Math.min(104, H * 0.27)), dim = { a: 0.5 };
  ui.rect(0, 0, W, y0, 0x060a18, dim);
  ui.rect(0, y0 + wh, W, H - y0 - wh, 0x060a18, dim);
  ui.rect(0, y0, wx0, wh, 0x060a18, dim);
  ui.rect(wx0 + ww, y0, W - wx0 - ww, wh, 0x060a18, dim);
  this._header('LOADOUT');
  for (i = 0; i < D.SLOTS.length; i++) {
    var sl = D.SLOTS[i];
    if (ui.ghost(x, y0 + i * 40, 98, 34, { icon: SLOT_ICONS[sl], label: T(SLOT_NAMES[sl]), size: 10, sel: sel.slot === sl })) { sel.slot = sl; sel.id = d.loadout[sl]; }
  }
  ui.text(T('Cores unlock weapons.'), x, y0 + 4 * 40 + 14, 8, C.dim, { st: 0 });
  ui.text(T('Earn them by levelling up.'), x, y0 + 4 * 40 + 26, 8, C.dim, { st: 0 });

  // weapon list for the slot
  var ids = [];
  for (i = 0; i < D.WEAPON_IDS.length; i++) if (D.WEAPONS[D.WEAPON_IDS[i]].slot === sel.slot) ids.push(D.WEAPON_IDS[i]);
  var lx = x + 106, lw = 148, ch = Math.min(46, (H - y0 - 10) / ids.length - 4);
  for (i = 0; i < ids.length; i++) {
    var id = ids[i], w = D.WEAPONS[id], own = S.owns(id), eq = d.loadout[sel.slot] === id, on = sel.id === id, cy = y0 + i * (ch + 4);
    ui.rect(lx, cy, lw, ch, on ? 0x16305a : 0x0d1326, { r: 8, a: 0.9 });
    ui.rect(lx, cy, lw, ch, on ? C.cyan : (eq ? C.green : C.line), { r: 8, stroke: on ? 1.8 : 1.2 });
    Assets.drawIcon(ui, id, lx + 4, cy + (ch - 32) / 2, 64, 0xffffff, own ? 1 : 0.45);
    ui.text(T(w.name), lx + lw - 8, cy + ch / 2 - 7, 11, own ? 0xffffff : C.dim, { al: 'r', st: 1, maxW: lw - 76 });
    if (eq) ui.text(T('EQUIPPED'), lx + lw - 8, cy + ch / 2 + 8, 7.5, C.green, { al: 'r', st: 1, ls: 0.5 });
    else if (!own) { ui.icon('core', lx + lw - 26, cy + ch / 2 + 8, 10, C.violet); ui.text(String(w.cost), lx + lw - 8, cy + ch / 2 + 8, 9, C.violet, { al: 'r', st: 1 }); }
    else ui.text(T('OWNED'), lx + lw - 8, cy + ch / 2 + 8, 7.5, C.dim, { al: 'r', st: 1, ls: 0.5 });
    if (ui.tapped(lx, cy, lw, ch)) { sel.id = id; Audio.play('tap', 0.6); }
  }

  // detail column
  var def = D.WEAPONS[sel.id], owned = S.owns(sel.id), equipped = d.loadout[sel.slot] === sel.id;
  var dx = lx + lw + 10, dw = W - ui.safeR - 12 - dx, pvh = Math.max(70, Math.min(104, H * 0.27));
  ui.rect(dx, y0, dw, pvh * 0.4, 0x060a18, { r: 10, a: 0.5, c2: 0x060a18, a2: 0 });
  ui.rect(dx, y0 + pvh * 0.62, dw, pvh * 0.38, 0x060a18, { r: 10, a: 0, c2: 0x060a18, a2: 0.6 });
  ui.rect(dx, y0, dw, pvh, C.line, { r: 10, stroke: 1.2, a: 0.9 });
  this.preview = { id: sel.id, finish: S.finishOf(sel.id), x: dx + dw / 2, y: y0 + pvh / 2 + 4, w: Math.min(dw * 0.7, pvh * 2.1) };
  ui.text(T(def.name).toUpperCase(), dx + 12, y0 + 14, 15, 0xffffff, { st: 2, ls: 1, sh: 0.6 });
  ui.text(T(KIND_NAMES[def.kind] || ''), dx + dw - 12, y0 + 14, 9, C.cyan, { al: 'r', st: 1, sh: 0.6 });
  var ms = S.masteryLevel(sel.id);
  if (def.slot !== 'utility') {
    ui.icon('star', dx + 16, y0 + pvh - 12, 11, C.gold);
    ui.text(T('Mastery') + ' ' + ms.lvl, dx + 26, y0 + pvh - 12, 8.5, C.gold, { st: 1, sh: 0.6 });
    if (ms.next) { ui.bar(dx + 84, y0 + pvh - 15, 60, 5, (ms.kills - ms.prev) / (ms.next - ms.prev), C.gold); ui.text(ms.kills + '/' + ms.next, dx + 150, y0 + pvh - 12, 7.5, C.dim, { st: 1 }); }
  }

  var py = y0 + pvh + 6, ph = H - py - 10;
  ui.panel(dx, py, dw, ph, { a: 0.86 });
  var ty = py + 14;
  var lines = ui.textWrap(T(def.desc), dx + 12, ty, 9, C.dim, dw - 24, 12, { st: 0 });
  ty += lines * 12 + 4;
  var half = (dw - 36) / 2;
  for (i = 0; i < 4; i++) {
    if (def.slot === 'utility' && (i === 1 || i === 3)) continue;
    var col = i % 2, row = Math.floor(i / 2), sx = dx + 12 + col * (half + 12), sy = ty + row * 20;
    if (def.slot === 'utility') { sx = dx + 12 + (i / 2) * (half + 12); sy = ty; }
    ui.text(T(def.slot === 'utility' ? (i === 0 ? 'Power' : 'Radius') : STAT_NAMES[i]), sx, sy, 8, 0xffffff, { st: 1 });
    ui.bar(sx, sy + 7, half, 5, def.stats[i] / 100, C.cyan);
  }
  ty += (def.slot === 'utility' ? 24 : 44);
  if (def.cd) { ui.icon('clock', dx + 18, ty, 10, C.dim); ui.text(T('Cooldown') + ' ' + def.cd + 's', dx + 28, ty, 8.5, C.dim, { st: 1 }); ty += 14; }

  // finishes (weapon skins won from capsules)
  if (def.slot !== 'utility') {
    ui.text(T('FINISH'), dx + 12, ty + 2, 8, C.dim, { st: 1, ls: 1 });
    var cur = S.finishOf(sel.id), fx0 = dx + 56, n = 0, per = Math.max(4, Math.floor((dw - 68) / 21));
    for (i = 0; i < D.FINISH_IDS.length; i++) {
      var fid = D.FINISH_IDS[i], f = D.FINISHES[fid];
      if (!d.finishes[fid]) continue;
      var cxp = fx0 + (n % per) * 21 + 8, cyp = ty + 2 + Math.floor(n / per) * 21;
      n++;
      ui.circle(cxp, cyp, 8, f.body, 1);
      ui.circle(cxp, cyp, 4, f.accent, 1);
      ui.circle(cxp, cyp, 8.5, cur === fid ? 0xffffff : D.RARITY[f.rarity].col, cur === fid ? 1 : 0.7, cur === fid ? 2 : 1.2);
      if (owned && ui.tapped(cxp - 10, cyp - 10, 20, 20)) { S.setFinish(sel.id, fid); Assets.setIconFinish(sel.id, fid); Audio.play('equip', 0.6); }
    }
    if (n <= 1) ui.text(T('Open Capsules to collect finishes'), fx0 + 22, ty + 2, 8, C.mute, { st: 0 });
  }

  var bh = 34, by = py + ph - bh - 10;
  if (equipped) ui.button(dx + 12, by, dw - 24, bh, { label: T('EQUIPPED'), icon: 'check', dis: true });
  else if (owned) {
    if (ui.button(dx + 12, by, dw - 24, bh, { label: T('EQUIP'), col: C.cyan, snd: 'equip' })) S.equip(sel.id);
  } else {
    var can = d.cores >= def.cost;
    if (ui.button(dx + 12, by, dw - 24, bh, { label: T('UNLOCK') + '  ' + def.cost, icon: 'core', col: C.violet, tcol: 0xffffff, dis: !can, sub: can ? '' : T('Not enough Cores'), snd: 'unlock' })) {
      if (S.unlock(sel.id)) { S.equip(sel.id); this.say(T(def.name) + ' ' + T('unlocked!'), C.green); }
    }
  }
};

/* --------------------------------------------------------------- missions */

function untilMidnight() {
  var n = new Date(), e = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  var m = Math.max(0, Math.floor((e - n) / 60000));
  return Math.floor(m / 60) + 'h ' + (m % 60 < 10 ? '0' : '') + (m % 60) + 'm';
}

Screens.prototype._missions = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i;
  this._header('MISSIONS');
  var x = ui.safeL + 12, y0 = 52, gw = 214, lw = W - ui.safeR - 12 - x - gw - 12;
  ui.text(T('DAILY MISSIONS'), x + 2, y0 + 8, 10, C.cyan, { st: 1, ls: 1.5 });
  ui.icon('clock', x + lw - 62, y0 + 8, 10, C.dim);
  ui.text(untilMidnight(), x + lw - 2, y0 + 8, 9, C.dim, { al: 'r', st: 1 });
  var ch = Math.min(62, (H - y0 - 90) / 3 - 6), cy = y0 + 20;
  for (i = 0; i < d.daily.list.length; i++) {
    var ms = d.daily.list[i], def = S.missionDef(ms.id);
    if (!def) continue;
    var done = ms.prog >= def.goal;
    ui.panel(x, cy, lw, ch, { a: 0.84, line: done && !ms.claimed ? C.green : C.line });
    ui.text(T(def.text, fmt(def.goal)), x + 12, cy + ch * 0.3, 11, ms.claimed ? C.dim : 0xffffff, { st: 1, maxW: lw - 120 });
    ui.bar(x + 12, cy + ch * 0.62, lw - 124, 7, ms.prog / def.goal, done ? C.green : C.cyan);
    ui.text(fmt(ms.prog) + ' / ' + fmt(def.goal), x + 12, cy + ch * 0.62 + 15, 7.5, C.dim, { st: 1 });
    if (ms.claimed) { ui.icon('check', x + lw - 54, cy + ch / 2, 18, C.green); }
    else if (done) {
      if (ui.button(x + lw - 100, cy + ch / 2 - 15, 88, 30, { label: T('CLAIM'), col: C.green, glow: true, size: 12, snd: 'claim' })) {
        var rs = S.claimMission(i);
        if (rs) { this.pushReward(T('MISSION COMPLETE'), { shards: rs.shards, xp: rs.xp }); this.pushLevelUps(rs.ups); }
      }
    } else {
      ui.icon('shard', x + lw - 88, cy + ch / 2 - 7, 11, C.cyan); ui.text('+' + def.shards, x + lw - 12, cy + ch / 2 - 7, 10, 0xffffff, { al: 'r', st: 1 });
      ui.icon('bolt', x + lw - 88, cy + ch / 2 + 8, 11, C.green); ui.text('+' + def.xp + ' XP', x + lw - 12, cy + ch / 2 + 8, 10, 0xffffff, { al: 'r', st: 1 });
    }
    cy += ch + 6;
  }
  // bonus for clearing all three
  var all = S.allMissionsClaimed(), bh = H - cy - 10;
  if (bh > 30) {
    bh = Math.min(bh, 46);
    ui.panel(x, cy, lw, bh, { a: 0.84, line: all && !d.daily.bonus ? C.gold : C.line });
    ui.icon('capsule', x + 22, cy + bh / 2, 22, C.gold);
    ui.text(T('Clear all three missions'), x + 42, cy + bh / 2 - 7, 10.5, 0xffffff, { st: 1, maxW: lw - 150 });
    ui.text(T('Bonus: 1 free Capsule'), x + 42, cy + bh / 2 + 8, 8.5, C.gold, { st: 1 });
    if (d.daily.bonus) ui.icon('check', x + lw - 54, cy + bh / 2, 18, C.green);
    else if (ui.button(x + lw - 100, cy + bh / 2 - 14, 88, 28, { label: T('CLAIM'), col: C.gold, dis: !all, glow: all, size: 12, snd: 'claim' })) {
      var b = S.claimDailyBonus();
      if (b) this.pushReward(T('DAILY BONUS'), b);
    }
  }
  // daily gift calendar
  var gx = W - ui.safeR - 12 - gw;
  this._loginCalendar(gx, y0, gw, H - y0 - 10, false);
};

Screens.prototype._loginCalendar = function (x, y, w, h, popup) {
  var ui = this.ui, st = S.loginState(), i;
  ui.panel(x, y, w, h, { a: popup ? 0.96 : 0.84, line: st.canClaim ? C.gold : C.line });
  ui.text(T('DAILY GIFT'), x + w / 2, y + 16, 13, C.gold, { al: 'c', st: 2, ls: 2 });
  ui.text(T('Come back every day for bigger gifts'), x + w / 2, y + 31, 8, C.dim, { al: 'c', st: 0, maxW: w - 16 });
  var cols = 4, cw = (w - 20 - (cols - 1) * 5) / cols, chh = Math.min(54, (h - 96) / 2 - 5), gy = y + 42;
  for (i = 0; i < 7; i++) {
    var col = i % cols, row = Math.floor(i / cols), cx = x + 10 + col * (cw + 5), cy = gy + row * (chh + 5);
    var wide = i === 6 ? cw * 2 + 5 : cw;
    var claimed = st.canClaim ? i < st.day : i <= st.day, today = st.canClaim && i === st.day;
    var rw = D.DAILY_LOGIN[i];
    ui.rect(cx, cy, wide, chh, today ? 0x3a2f10 : 0x0d1326, { r: 6, a: 0.92 });
    ui.rect(cx, cy, wide, chh, today ? C.gold : (claimed ? C.green : C.line), { r: 6, stroke: today ? 1.8 : 1.1 });
    ui.text(T('DAY {n}', i + 1), cx + wide / 2, cy + 9, 7.5, today ? C.gold : C.dim, { al: 'c', st: 1 });
    if (claimed) ui.icon('check', cx + wide / 2, cy + chh / 2 + 5, 16, C.green);
    else {
      var items = rewardItems(rw), iw = wide / items.length;
      for (var k = 0; k < items.length; k++) {
        ui.icon(items[k][0], cx + iw * (k + 0.5), cy + chh / 2 + 1, 14, items[k][1], 1);
        ui.text(items[k][2], cx + iw * (k + 0.5), cy + chh - 8, 8, 0xffffff, { al: 'c', st: 1 });
      }
    }
  }
  var by = y + h - 42;
  if (st.canClaim) {
    if (ui.button(x + 12, by, w - 24, 32, { label: T('CLAIM TODAY'), col: C.gold, glow: true, size: 13, snd: 'claim' })) {
      var got = S.claimLogin();
      if (got) { if (popup) this.popups.shift(); this.pushReward(T('DAILY GIFT'), got); }
    }
  } else {
    ui.button(x + 12, by, w - 24, 32, { label: T('COME BACK TOMORROW'), dis: true, size: 11 });
  }
};

/* --------------------------------------------------------------- capsules */

Screens.prototype._capsules = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i;
  this._header('CAPSULES');
  var x = ui.safeL + 12, y0 = 52, lw = 220, h = H - y0 - 10;
  ui.panel(x, y0, lw, h, { a: 0.84 });
  var cy = y0 + h * 0.3, bob = Math.sin(this.time * 2) * 4;
  ui.circle(x + lw / 2, cy + bob, 44, C.gold, 0.14, 0, 16);
  ui.icon('capsule', x + lw / 2, cy + bob, 72, C.gold, 1, Math.sin(this.time * 1.3) * 0.08);
  ui.text('x' + d.capsules, x + lw / 2 + 44, cy + 30, 18, 0xffffff, { al: 'c', st: 2, sh: 0.7 });
  ui.text(T('Each Capsule holds one weapon finish.'), x + lw / 2, y0 + h * 0.54, 8.5, C.dim, { al: 'c', st: 0, maxW: lw - 20 });
  ui.text(T('Duplicates turn into Shards.'), x + lw / 2, y0 + h * 0.54 + 12, 8.5, C.dim, { al: 'c', st: 0, maxW: lw - 20 });
  var by = y0 + h - 86;
  if (ui.button(x + 14, by, lw - 28, 36, { label: T('OPEN'), icon: 'capsule', col: C.gold, c2: 0xff8a2b, dis: d.capsules <= 0, glow: d.capsules > 0, snd: 'capsule' })) {
    var res = S.openCapsule();
    if (res) this.capAnim = { res: res, t: 0, boom: false };
  }
  var can = d.shards >= D.CAPSULE_COST;
  if (ui.ghost(x + 14, by + 44, lw - 28, 30, { label: T('BUY') + '  ' + fmt(D.CAPSULE_COST), icon: 'shard', icol: C.cyan, size: 12, tcol: can ? 0xffffff : C.mute })) {
    if (S.buyCapsule()) { Audio.play('claim', 0.7); } else { this.say(T('Not enough Shards'), C.red); Audio.play('error', 0.6); }
  }

  // odds + collection
  var rx = x + lw + 10, rw = W - ui.safeR - 12 - rx;
  ui.panel(rx, y0, rw, h, { a: 0.84 });
  ui.text(T('DROP RATES'), rx + 12, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
  var ow = (rw - 24) / 4;
  for (i = 0; i < D.RARITY.length; i++) {
    var ra = D.RARITY[i], ox = rx + 12 + i * ow;
    ui.rect(ox, y0 + 24, ow - 5, 30, 0x0d1326, { r: 6, a: 0.9 });
    ui.rect(ox, y0 + 24, ow - 5, 3, ra.col, { r: 1 });
    ui.text(T(ra.name), ox + (ow - 5) / 2, y0 + 36, 8, ra.col, { al: 'c', st: 1, maxW: ow - 10 });
    ui.text(Math.round(ra.odds * 100) + '%', ox + (ow - 5) / 2, y0 + 47, 9.5, 0xffffff, { al: 'c', st: 2 });
  }
  var owned = 0, total = 0;
  for (i = 0; i < D.FINISH_IDS.length; i++) { if (D.FINISH_IDS[i] !== 'stock' && !D.FINISHES[D.FINISH_IDS[i]].excl) { total++; if (d.finishes[D.FINISH_IDS[i]]) owned++; } }
  ui.text(T('COLLECTION'), rx + 12, y0 + 70, 9, C.cyan, { st: 1, ls: 1.5 });
  ui.text(owned + ' / ' + total, rx + rw - 12, y0 + 70, 9, 0xffffff, { al: 'r', st: 1 });
  var cols = rw > 330 ? 7 : 5, cw = (rw - 24 - (cols - 1) * 5) / cols, n = 0, rows = Math.ceil(total / cols), chh = Math.min(48, (h - 92) / rows - 5);
  for (i = 0; i < D.FINISH_IDS.length; i++) {
    var fid = D.FINISH_IDS[i], f = D.FINISHES[fid];
    if (fid === 'stock' || f.excl) continue;
    var gx = rx + 12 + (n % cols) * (cw + 5), gy = y0 + 80 + Math.floor(n / cols) * (chh + 5), has = !!d.finishes[fid], rc = D.RARITY[f.rarity].col;
    n++;
    ui.rect(gx, gy, cw, chh, 0x0d1326, { r: 6, a: 0.92 });
    ui.rect(gx, gy, cw, chh, has ? rc : C.line, { r: 6, stroke: has ? 1.5 : 1, a: has ? 1 : 0.7 });
    var sy = gy + chh * 0.4;
    ui.rect(gx + cw / 2 - 13, sy - 7, 26, 14, f.body, { r: 4, a: has ? 1 : 0.25 });
    ui.rect(gx + cw / 2 - 13, sy + 2, 26, 5, f.accent, { r: 2, a: has ? 1 : 0.25 });
    ui.circle(gx + cw / 2 + 8, sy - 2, 2.6, f.glow, has ? 1 : 0.25);
    if (!has) ui.icon('lock', gx + cw / 2, sy, 11, 0xffffff, 0.55);
    ui.text(T(f.name), gx + cw / 2, gy + chh - 8, 7.5, has ? 0xffffff : C.mute, { al: 'c', st: 1, maxW: cw - 4 });
  }
};

Screens.prototype._capsuleReveal = function () {
  var ui = this.ui, an = this.capAnim, W = ui.W, H = ui.H, t = an.t, res = an.res, f = D.FINISHES[res.id], ra = D.RARITY[res.rarity];
  if (t >= 1.0) { ui.rect(0, 0, W, H, 0x04060e, { a: 0.3 }); ui.vignette(0x04060e, 0.94, 0.26, 0.9); }
  else ui.rect(0, 0, W, H, 0x04060e, { a: Math.min(0.9, t * 4) });
  if (t < 1.0) {
    var sh = Math.sin(t * 46) * (2 + t * 9), sc = 1 + t * 0.35;
    ui.circle(W / 2, H / 2, 60 + t * 50, ra.col, 0.12 + t * 0.2, 0, 26);
    ui.icon('capsule', W / 2 + sh, H / 2, 96 * sc, C.gold, 1, sh * 0.012);
    return;
  }
  if (!an.boom) {
    an.boom = true;
    Audio.play(res.rarity >= 2 ? 'levelup' : 'unlock', 0.9);
    if (S.d.settings.haptics) P.vibrate(res.rarity >= 2 ? 'heavy' : 'medium');
  }
  var k = t - 1.0, e = M.easeOutBack(M.clamp01(k / 0.45));
  if (k < 0.35) ui.rect(0, 0, W, H, 0xffffff, { a: (1 - k / 0.35) * 0.85 });
  // rays
  for (var i = 0; i < 12; i++) {
    var a = i / 12 * M.TAU + this.time * 0.35, r0 = 40, r1 = 150 + 24 * Math.sin(this.time * 2 + i);
    ui.line(W / 2 + Math.sin(a) * r0, H * 0.47 - Math.cos(a) * r0, W / 2 + Math.sin(a) * r1, H * 0.47 - Math.cos(a) * r1, 7, ra.col, 0.1 * e);
  }
  ui.circle(W / 2, H * 0.47, 96, ra.col, 0.14 * e, 0, 40);
  var wid = S.d.loadout.primary;
  this.preview = { id: wid, finish: res.id, x: W / 2, y: H * 0.47, w: 250 * e, spin: k * 0.6 };
  ui.alpha = M.clamp01(k / 0.3);
  ui.text(T(ra.name).toUpperCase(), W / 2, H * 0.14, 11, ra.col, { al: 'c', st: 1, ls: 4 });
  ui.text(T(f.name).toUpperCase() + ' ' + T('FINISH'), W / 2, H * 0.14 + 22, 26, 0xffffff, { al: 'c', st: 2, ls: 2, sh: 0.6, c2: ra.col });
  if (res.dupe) {
    ui.text(T('Already owned'), W / 2, H * 0.72, 10, C.dim, { al: 'c', st: 1 });
    this._rewardRow({ shards: res.shards }, W / 2, H * 0.72 + 18, 13);
  } else {
    ui.text(T('NEW!'), W / 2, H * 0.72, 14, C.green, { al: 'c', st: 2, ls: 2 });
    ui.text(T('Equip it on any weapon in Loadout'), W / 2, H * 0.72 + 17, 9, C.dim, { al: 'c', st: 0 });
  }
  ui.alpha = 1;
  if (k > 0.5) {
    var bw = 150, more = S.d.capsules > 0;
    if (more) {
      if (ui.button(W / 2 + 6, H - 56, bw, 36, { label: T('OPEN NEXT'), col: C.gold, c2: 0xff8a2b, snd: 'capsule' })) {
        var nx = S.openCapsule();
        if (nx) this.capAnim = { res: nx, t: 0, boom: false };
        return;
      }
      if (ui.ghost(W / 2 - bw - 6, H - 56, bw, 36, { label: T('DONE') })) this.capAnim = null;
    } else if (ui.button(W / 2 - bw / 2, H - 56, bw, 36, { label: T('DONE'), col: C.cyan })) this.capAnim = null;
  }
};

/* ------------------------------------------------------------------ style */

Screens.prototype._style = function () {
  var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i;
  this._header('STYLE');
  // drag anywhere on the left to turn the Striker
  var p = ui.ptr;
  if (p.down && p.sx < W * 0.5 && p.sy > 50) this.spin += p.dx * 0.012;
  var pw = Math.min(300, W * 0.42), x = W - ui.safeR - 12 - pw, y0 = 52, h = H - y0 - 10;
  ui.panel(x, y0, pw, h, { a: 0.84 });
  ui.text(T('STRIKER COLOURS'), x + 12, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
  var cols = 4, cw = (pw - 24 - (cols - 1) * 6) / cols, chh = Math.min(64, (h - 112) / 2 - 6);
  for (i = 0; i < D.PALETTE_IDS.length; i++) {
    var id = D.PALETTE_IDS[i], pal = D.PALETTES[id], own = !!d.palettes[id], on = d.palette === id;
    var cx = x + 12 + (i % cols) * (cw + 6), cy = y0 + 24 + Math.floor(i / cols) * (chh + 6);
    ui.rect(cx, cy, cw, chh, on ? 0x16305a : 0x0d1326, { r: 8, a: 0.92 });
    ui.rect(cx, cy, cw, chh, on ? C.cyan : C.line, { r: 8, stroke: on ? 1.8 : 1.1 });
    ui.circle(cx + cw / 2 - 6, cy + chh * 0.36, 9, pal.body, 1);
    ui.circle(cx + cw / 2 + 7, cy + chh * 0.36, 6, pal.trim, 1);
    ui.circle(cx + cw / 2 - 6, cy + chh * 0.36, 9, 0xffffff, 0.5, 1);
    ui.text(T(pal.name), cx + cw / 2, cy + chh - 20, 8.5, 0xffffff, { al: 'c', st: 1, maxW: cw - 4 });
    if (on) ui.text(T('EQUIPPED'), cx + cw / 2, cy + chh - 8, 7, C.green, { al: 'c', st: 1 });
    else if (own) ui.text(T('OWNED'), cx + cw / 2, cy + chh - 8, 7, C.dim, { al: 'c', st: 1 });
    else if (pal.excl) { ui.icon('lock', cx + cw / 2 - 16, cy + chh - 8, 8, C.gold); ui.text(T(pal.excl === 'story' ? 'ASCENT' : 'SEASON'), cx + cw / 2 - 9, cy + chh - 8, 7, C.gold, { st: 1 }); }
    else { ui.icon('shard', cx + cw / 2 - 14, cy + chh - 8, 9, C.cyan); ui.text(String(pal.cost), cx + cw / 2 - 6, cy + chh - 8, 8.5, d.shards >= pal.cost ? 0xffffff : C.red, { st: 1 }); }
    if (ui.tapped(cx, cy, cw, chh) && !on) {
      if (pal.excl && !own) { this.say(T(pal.excl === 'story' ? 'Earned by finishing the Ascent' : 'Earned on the Season Road'), C.gold); Audio.play('error', 0.5); }
      else if (S.buyPalette(id)) { Audio.play(own ? 'equip' : 'unlock', 0.7); this.emoteT = 1.2; if (!own) this.say(T(pal.name) + ' ' + T('unlocked!'), C.green); }
      else { this.say(T('Not enough Shards'), C.red); Audio.play('error', 0.6); }
    }
  }
  var ny = y0 + h - 78;
  ui.text(T('CALLSIGN'), x + 12, ny, 9, C.cyan, { st: 1, ls: 1.5 });
  ui.rect(x + 12, ny + 10, pw - 24, 26, 0x0a0f20, { r: 6, a: 0.9 });
  ui.text(d.name, x + 22, ny + 23, 13, 0xffffff, { st: 2, maxW: pw - 44 });
  if (ui.ghost(x + 12, ny + 42, pw - 24, 28, { label: T('New random callsign'), icon: 'swap', size: 11 })) {
    d.name = M.pick(CALL_A) + M.pick(CALL_B) + M.randInt(10, 99);
    this.avatarKey = '';
    S.save();
  }
  ui.text(T('Drag to turn your Striker'), (ui.safeL + x) / 2, H - 18, 9, 0xffffff, { al: 'c', st: 0, a: 0.7, sh: 0.6 });
};

/* --------------------------------------------------------------- settings */

Screens.prototype._settings = function () {
  var ui = this.ui, d = S.d, s = d.settings, W = ui.W, H = ui.H, g = this.g;
  this._header('SETTINGS');
  var x = ui.safeL + 12, y0 = 52, w = W - ui.safeR - 12 - x, h = H - y0 - 10;
  ui.panel(x, y0, w, h, { a: 0.86 });
  var cw = (w - 36) / 2, rh = Math.min(40, (h - 16) / 6), lx = x + 12, rx = x + 24 + cw, y = y0 + 10, before = JSON.stringify(s);

  ui.text(T('Look sensitivity'), lx, y + rh / 2, 11, 0xffffff, { st: 1 });
  s.sens = ui.slider('sens', lx + cw - 130, y + rh / 2 - 11, 120, s.sens);
  ui.text(T('Auto-fire'), rx, y + rh / 2 - 5, 11, 0xffffff, { st: 1 });
  ui.text(T('Shoots when your crosshair is on a rival'), rx, y + rh / 2 + 8, 7.5, C.dim, { st: 0, maxW: cw - 60 });
  s.autoFire = ui.toggle(rx + cw - 46, y + rh / 2 - 11, s.autoFire);
  y += rh;
  ui.text(T('Sound effects'), lx, y + rh / 2, 11, 0xffffff, { st: 1 });
  s.sfx = ui.slider('sfx', lx + cw - 130, y + rh / 2 - 11, 120, s.sfx);
  ui.text(T('Aim assist'), rx, y + rh / 2 - 5, 11, 0xffffff, { st: 1 });
  ui.text(T('Gently slows your aim near targets'), rx, y + rh / 2 + 8, 7.5, C.dim, { st: 0, maxW: cw - 60 });
  s.aimAssist = ui.toggle(rx + cw - 46, y + rh / 2 - 11, s.aimAssist);
  y += rh;
  ui.text(T('Music'), lx, y + rh / 2, 11, 0xffffff, { st: 1 });
  s.music = ui.slider('music', lx + cw - 130, y + rh / 2 - 11, 120, s.music);
  ui.text(T('Vibration'), rx, y + rh / 2, 11, 0xffffff, { st: 1 });
  s.haptics = ui.toggle(rx + cw - 46, y + rh / 2 - 11, s.haptics);
  y += rh;

  ui.text(T('Graphics'), lx, y + rh / 2, 11, 0xffffff, { st: 1 });
  var q = [['Auto', -1], ['Low', 0], ['Medium', 1], ['High', 2]], qw = (w - 24 - 110) / 4, i;
  for (i = 0; i < q.length; i++) {
    if (ui.ghost(lx + 110 + i * qw, y + rh / 2 - 13, qw - 6, 26, { label: T(q[i][0]), size: 10, sel: s.quality === q[i][1] })) s.quality = q[i][1];
  }
  y += rh;
  ui.text(T('Language'), lx, y + rh / 2, 11, 0xffffff, { st: 1 });
  var langs = [['English', 'en'], ['简体中文', 'zh']], cur = T.lang;
  for (i = 0; i < langs.length; i++) {
    if (ui.ghost(lx + 110 + i * qw, y + rh / 2 - 13, qw - 6, 26, { label: langs[i][0], size: 10, sel: cur === langs[i][1] })) { s.lang = langs[i][1]; T.setLang(s.lang); }
  }
  if (ui.ghost(lx + 110 + 2 * qw, y + rh / 2 - 13, qw * 2 - 6, 26, { label: this.confirmReset ? T('Tap again to erase everything') : T('Reset progress'), size: 10, col: C.red, sel: this.confirmReset, tcol: C.red })) {
    if (this.confirmReset) { S.reset(); this.confirmReset = false; this.avatarKey = ''; this.say(T('Progress reset'), C.red); } else this.confirmReset = true;
  }
  y += rh;
  ui.textWrap(T('SHARDFALL is a single-player arena shooter. Every rival and teammate is an AI. Capsules are opened only with currency earned by playing; drop rates are shown on the Capsules screen.'),
    lx, y + 12, 8, C.mute, w - 24, 11, { st: 0 });

  if (JSON.stringify(s) !== before) g.saveSettings();
};

/* ---------------------------------------------------------------- results */

Screens.prototype._results = function () {
  var ui = this.ui, W = ui.W, H = ui.H, rs = this.result, i;
  if (!rs) { this.go('lobby'); return; }
  var res = rs.res, out = rs.out, t = rs.t, won = res.won;
  var col = won ? C.gold : C.red;
  ui.text(res.quit ? T('MATCH LEFT') : (won ? T('VICTORY') : T('DEFEAT')), W / 2, 26, 30, col, { al: 'c', st: 2, ls: 4, sh: 0.7, c2: won ? 0xff9a3d : 0x9a1f3a, sc: M.lerp(1.4, 1, M.easeOut(t / 0.3)) });
  var chap = res.story >= 0 ? D.STORY[res.story] : null;
  var what = chap ? T('CHAPTER {n}', res.story + 1) + ' ' + T(chap.name) : (res.mut && D.MUTATORS[res.mut] ? T('Arcade') + ' ' + T(D.MUTATORS[res.mut].name) : T(D.MODES[res.mode].name));
  ui.text(what + '  ·  ' + T(D.MAPS[res.map].name) + '  ·  ' + res.roundsWon + ' – ' + res.roundsLost, W / 2, 50, 10, C.dim, { al: 'c', st: 1, ls: 1 });

  var x = ui.safeL + 12, y0 = 64, gap = 10, pw = (W - ui.safeR - 12 - x - gap) / 2, ph = H - y0 - 62;
  // scoreboard
  ui.panel(x, y0, pw, ph, { a: 0.86 });
  ui.text(T('SCOREBOARD'), x + 12, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
  var c1 = x + pw - 110, c2 = x + pw - 74, c3 = x + pw - 14;
  ui.text(T('K'), c1, y0 + 14, 8, C.dim, { al: 'r', st: 1 }); ui.text(T('D'), c2, y0 + 14, 8, C.dim, { al: 'r', st: 1 }); ui.text(T('DMG'), c3, y0 + 14, 8, C.dim, { al: 'r', st: 1 });
  var rh = Math.min(24, (ph - 34) / res.board.length), ry = y0 + 26;
  for (i = 0; i < res.board.length; i++) {
    var b = res.board[i], tc = b.team === 'a' ? C.ally : C.enemy;
    if (i > 0 && res.board[i - 1].team !== b.team) ry += 6;
    ui.rect(x + 8, ry, pw - 16, rh - 3, b.isPlayer ? 0x1b3566 : 0x0d1326, { r: 5, a: 0.9 });
    ui.rect(x + 8, ry, 3, rh - 3, tc, { r: 1 });
    ui.text(b.name, x + 18, ry + (rh - 3) / 2, 10.5, b.isPlayer ? 0xffffff : 0xd5def5, { st: 1, maxW: pw - 190 });
    if (!b.isPlayer) ui.text(T('AI'), x + 20 + Math.min(pw - 190, ui.measure(b.name, 10.5, 1)) + 4, ry + (rh - 3) / 2, 7, tc, { st: 1 });
    ui.text(String(b.kills), c1, ry + (rh - 3) / 2, 10.5, 0xffffff, { al: 'r', st: 1 });
    ui.text(String(b.deaths), c2, ry + (rh - 3) / 2, 10.5, 0xffffff, { al: 'r', st: 1 });
    ui.text(fmt(b.damage), c3, ry + (rh - 3) / 2, 10.5, 0xffffff, { al: 'r', st: 1 });
    ry += rh;
  }
  // free space under the scoreboard: medals, then what the Warden had to say
  var fy = ry + 6;
  if (y0 + ph - fy >= 56) fy += this._medalStrip(x + 12, fy, pw - 24, res);
  if (chap && y0 + ph - fy >= 44) {
    ui.rect(x + 8, fy, pw - 16, Math.min(62, y0 + ph - fy - 8), 0x0a0f20, { r: 6, a: 0.8 });
    ui.text(T(chap.warden) + '  ·  ' + T(chap.title), x + 18, fy + 12, 8.5, C.enemy, { st: 1 });
    ui.textWrap('\u201c' + T(won ? chap.win : chap.intro) + '\u201d', x + 18, fy + 27, 9, 0xdfe6ff, pw - 36, 12, { st: 0 });
  }

  // rewards
  var rx = x + pw + gap;
  ui.panel(rx, y0, pw, ph, { a: 0.86 });
  ui.text(T('REWARDS'), rx + 12, y0 + 14, 9, C.cyan, { st: 1, ls: 1.5 });
  var ly = y0 + 28, lh = Math.min(13, (ph - 146) / Math.max(1, out.xpParts.length));
  for (i = 0; i < out.xpParts.length; i++) {
    var la = M.clamp01((t - 0.3 - i * 0.12) / 0.2);
    ui.text(T(out.xpParts[i][0]), rx + 14, ly, 9, 0xffffff, { st: 0, a: la * 0.9 });
    ui.text('+' + out.xpParts[i][1] + ' XP', rx + pw - 14, ly, 9, C.green, { al: 'r', st: 1, a: la });
    ly += lh;
  }
  // xp bar with level roll-over
  var k = M.easeInOut(M.clamp01((t - 0.8) / 1.6)), lvl = out.lvlBefore, xp = out.xpBefore + out.xp * k, guard = 0;
  while (xp >= D.xpForLevel(lvl) && guard++ < 50) { xp -= D.xpForLevel(lvl); lvl++; }
  ly += 6;
  ui.text(T('LV') + ' ' + lvl, rx + 14, ly, 11, C.gold, { st: 2 });
  ui.text(Math.floor(xp) + ' / ' + D.xpForLevel(lvl), rx + pw - 14, ly, 8, C.dim, { al: 'r', st: 1 });
  ui.bar(rx + 14, ly + 8, pw - 28, 8, xp / D.xpForLevel(lvl), C.green);
  ly += 30;
  ui.icon('shard', rx + 22, ly, 15, C.cyan);
  ui.text('+' + fmt(Math.round(out.shards * M.clamp01((t - 0.6) / 0.8))), rx + 34, ly, 13, 0xffffff, { st: 2 });
  if (out.streak > 1) { ui.icon('flame', rx + pw - 62, ly, 12, C.orange); ui.text(T('Streak') + ' x' + out.streak, rx + pw - 14, ly, 9, C.orange, { al: 'r', st: 1 }); }
  else if (out.firstWin) ui.text(T('First win of the day'), rx + pw - 14, ly, 9, C.gold, { al: 'r', st: 1 });
  ly += 22;
  // Season Road progress
  var ss = S.seasonState();
  ui.icon('star', rx + 22, ly, 13, C.gold);
  ui.text(T('SEASON') + ' ' + T('TIER {n}', ss.tier), rx + 34, ly, 9.5, C.gold, { st: 2 });
  if (ss.claimable > 0) ui.text(T('{n} rewards ready', ss.claimable), rx + pw - 14, ly, 8.5, C.green, { al: 'r', st: 1 });
  ui.bar(rx + 14, ly + 9, pw - 28, 5, ss.tier >= ss.max ? 1 : ss.into / ss.per, C.gold);
  ly += 24;
  if (res.ranked) {
    var rt = Math.round(M.lerp(out.ratingBefore, out.ratingAfter, k)), tier = D.tierOf(rt), dl = out.ratingAfter - out.ratingBefore;
    ui.icon('trophy', rx + 22, ly, 16, tier.col);
    ui.text(T(tier.name) + tier.roman, rx + 34, ly, 11, tier.col, { st: 2 });
    ui.text((dl >= 0 ? '+' : '') + dl + ' ' + T('RP'), rx + pw - 14, ly, 11, dl >= 0 ? C.green : C.red, { al: 'r', st: 2 });
    ui.bar(rx + 14, ly + 10, pw - 28, 6, tier.prog, tier.col);
    ly += 26;
  } else {
    ui.text(T('Casual match: rating unchanged'), rx + 14, ly, 9, C.dim, { st: 0 });
    ly += 16;
  }
  for (i = 0; i < out.missions.length && ly < y0 + ph - 8; i++) {
    var ms = out.missions[i];
    ui.icon(ms.done ? 'check' : 'list', rx + 20, ly, 10, ms.done ? C.green : C.dim);
    ui.text(T(ms.def.text, fmt(ms.def.goal)), rx + 30, ly, 8.5, ms.done ? C.green : 0xffffff, { st: 0, maxW: pw - 100 });
    ui.text(fmt(ms.after) + '/' + fmt(ms.def.goal), rx + pw - 14, ly, 8.5, ms.done ? C.green : C.dim, { al: 'r', st: 1 });
    ly += 13;
  }

  var by = H - 50, ready = t > 0.8;
  var nextUp = chap && won && res.story + 1 < D.STORY.length && res.story + 1 <= S.d.story.done;
  if (ui.ghost(W / 2 - 176, by, 150, 38, { label: T(chap ? 'ASCENT' : 'LOBBY'), icon: 'back', size: 13 }) && ready) { this.result = null; this.go(chap ? 'story' : 'lobby'); }
  if (ui.button(W / 2 - 16, by, 192, 38, { label: T(nextUp ? 'NEXT CHAPTER' : (chap ? 'REMATCH' : 'PLAY AGAIN')), col: C.gold, c2: 0xff8a2b, glow: true, skew: -8, snd: 'go' }) && ready) {
    this.result = null;
    this.g.startMatch(nextUp ? { story: res.story + 1 } : { again: true });
  }
};

/* ----------------------------------------------------------------- popups */

Screens.prototype._popup = function () {
  var ui = this.ui, p = this.popups[0], W = ui.W, H = ui.H, t = p.t;
  ui.rect(0, 0, W, H, 0x04060e, { a: Math.min(0.78, t * 5) });
  if (p.type === 'login') {
    var lw = Math.min(360, W - 40), lh = Math.min(250, H - 40), lx = W / 2 - lw / 2, ly = H / 2 - lh / 2;
    this._loginCalendar(lx, ly, lw, lh, true);
    if (ui.ghost(lx + lw - 34, ly + 6, 28, 24, { icon: 'close', snd: 'back', a: 0.5 })) this.popups.shift();
    return;
  }
  if (p.type === 'info') {
    var iw = Math.min(420, W - 60), ih = 232, ix = W / 2 - iw / 2, iy = H / 2 - ih / 2;
    ui.panel(ix, iy, iw, ih, { a: 0.97, line: C.cyan });
    ui.text(p.title, W / 2, iy + 22, 14, 0xffffff, { al: 'c', st: 2, ls: 1 });
    ui.textWrap(p.text, ix + 18, iy + 46, 9.5, 0xdfe6ff, iw - 36, 14, { st: 0 });
    ui.text(T.ADVICE[0] + T.ADVICE[1], W / 2, iy + ih - 54, 7, C.dim, { al: 'c', st: 0, maxW: iw - 24 });
    if (ui.button(W / 2 - 70, iy + ih - 42, 140, 30, { label: T('GOT IT'), col: C.cyan, size: 12 }) || (t > 0.4 && ui.tapped(0, 0, W, H))) this.popups.shift();
    return;
  }
  var e = M.easeOutBack(M.clamp01(t / 0.35)), w = 300, h = 178, x = W / 2 - w / 2, y = H / 2 - h / 2 + (1 - e) * 30;
  if (t < 0.05 && !p.snd) { p.snd = true; Audio.play(p.type === 'level' ? 'levelup' : 'claim', 0.8); if (p.type === 'level') this.fx.confetti(0, 0.2, 1.5, 40); }
  ui.alpha = M.clamp01(t / 0.2);
  var col = p.type === 'level' ? C.gold : C.green;
  ui.circle(W / 2, y + 40, 80, col, 0.12, 0, 30);
  ui.panel(x, y, w, h, { a: 0.97, line: col });
  if (p.type === 'level') {
    ui.text(T('LEVEL UP'), W / 2, y + 26, 13, col, { al: 'c', st: 1, ls: 4 });
    ui.text(String(p.lvl), W / 2, y + 66, 44, 0xffffff, { al: 'c', st: 2, sh: 0.5, sc: e, c2: col });
  } else {
    ui.icon('gift', W / 2, y + 44, 40, col);
    ui.text(p.title, W / 2, y + 82, 15, 0xffffff, { al: 'c', st: 2, ls: 2 });
  }
  this._rewardRow(p.reward, W / 2, y + 108, 13);
  ui.alpha = 1;
  if (ui.button(W / 2 - 80, y + h - 46, 160, 34, { label: T('COLLECT'), col: col, snd: 'tap' }) || (t > 0.4 && ui.tapped(0, 0, W, H))) this.popups.shift();
};

require('./screens2')(Screens);

module.exports = Screens;
