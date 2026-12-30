'use strict';
/**
 * Menu screens, part three: the armoury, the attire, the lacquer cases and the errands.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var S = require('./save');
var Art = require('./art');
var Assets = require('./assets');
var Loader = require('./loader');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL, fmt = UI.fmt;
var NIGHT = 0x120d13;
var SLOT_ICONS = { primary: 'gun', secondary: 'dart', melee: 'blade', utility: 'gourd' };
// texts: labels
var SLOT_NAMES = { primary: 'Primary', secondary: 'Secondary', melee: 'Melee', utility: 'Tool' };
// texts: labels
var KIND_NAMES = { auto: 'Repeater', semi: 'Single shot', burst: 'Three-shot', shotgun: 'Scatter shot', sniper: 'Long shot', launcher: 'Rocket', melee: 'Close combat', 'throw': 'Thrown', heal: 'Remedy', dash: 'Paper art' };
// texts: labels (the rate of fire is among the real specifications)
var STAT_NAMES = ['Damage', '', 'Range', 'Mobility'];
// two halves of a random road name, per language
var CALL_ZH = [['踏雪', '听风', '拾星', '逐月', '折枝', '晚钟', '青灯', '早雁', '闲云', '春山', '寒江', '望舒'], ['信使', '小鹿', '白鹮', '行者', '旅人', '书童', '野鹤', '纸鸢', '掌柜', '渡客', '樵夫', '归人']];
var CALL_EN = [['Quiet', 'Swift', 'Paper', 'Amber', 'Winter', 'Moon', 'Ink', 'Lantern', 'River', 'Plum', 'Copper', 'Early'], ['Crane', 'Fox', 'Runner', 'Heron', 'Sparrow', 'Lark', 'Hare', 'Reed', 'Moth', 'Stag', 'Ferry', 'Bell']];

/** Real specifications of a weapon as [label, value] pairs. */
function specs(w) {
  var out = [], kg = w.kind === 'throw' && w.mass ? w.mass : (w.arm || w.kg), n;
  function add(label, v, unit) { if (v !== undefined && v === v) out.push([label, v + (unit ? ' ' + unit : '')]); }
  function dec(v, d) { return v === undefined ? undefined : String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)); }
  if (w.kind === 'throw') {
    add('Throw', dec(w.v0, 0), 'm/s'); add('Fuse', dec(w.fuse, 1), 's'); add('Radius', dec(w.radius, 1), 'm'); add('Ready again', w.cd, 's');
  } else if (w.kind === 'heal') {
    add('Restores', w.heal); add('Takes', dec(w.drink || w.healTime, 1), 's'); add('Ready again', w.cd, 's');
  } else if (w.kind === 'dash') {
    add('Replays', 2.4, 's'); add('Ready again', w.cd, 's');
  } else if (w.kind === 'melee') {
    add('One stroke', dec(w.rate, 2), 's'); add('Reach', dec(w.reach, 2), 'm');
  } else {
    if (w.thrust) add('Top speed', dec(w.v0 + w.thrust * w.burn, 0), 'm/s');      // a rocket leaves slowly and is fastest when it has burnt out
    else add('Muzzle speed', dec(w.v0, 0), 'm/s');
    n = w.kind === 'burst' ? 60 * w.burst / ((w.burst - 1) * 60 / w.rpm + w.burstGap) : w.rpm;
    add('Rate', dec(n / 10, 0) * 10, T('/min'));
    if (w.arm && w.mass) add(w.dart ? 'Dart' : (w.kind === 'launcher' ? 'Rocket weight' : 'Shot'), dec(w.mass * 1000, 1), 'g');
    add('Magazine', w.mag + ' · ' + dec(w.reload, 1), 's');
  }
  add('Weight', kg < 1 ? dec(kg * 1000, 0) : dec(kg, 1), kg < 1 ? 'g' : 'kg');
  if (w.long) add('Length', w.long < 1 ? dec(w.long * 100, 0) : dec(w.long, 2), w.long < 1 ? 'cm' : 'm');
  return out;
}

// English labels for narrow columns
var SHORT = { 'Muzzle speed': 'Muzzle', 'Top speed': 'Speed', 'Rocket weight': 'Rocket', 'Magazine': 'Load', 'One stroke': 'Stroke' };

// texts: labels
var STYLE_TABS = [['courier', 'Courier'], ['dye', 'Robe dye'], ['finish', 'Finish']];

/** The weapon files travel in a package of their own and can arrive after the lobby does. */
function onTheWay() { return !!Loader.coming && (Loader.coming('arms') || Loader.coming('core')); }

module.exports = function (Screens) {

  /**
   * A weapon hangs at x, y in front of the camera (the lobby draws it behind the interface), w = width of the longest ones,
   * h = the height no weapon may exceed.
   * While its files are on the way a parcel lies there: paper, a red cord, a seal that says what is inside. The line about it
   * stands below the parcel, or ends at tx, ty.
   */
  Screens.prototype._hang = function (id, finish, x, y, w, h, spin, tx, ty) {
    if (!onTheWay()) { this.preview = { id: id, finish: finish, x: x, y: y, w: w, h: h, spin: spin || 0 }; return; }
    var ui = this.ui, pw = Math.min(w * 0.58, 190), ph = pw * 0.34, l = x - pw / 2, t = y - ph / 2 - 6, i, cx, job = Loader.need('arms');
    ui.rect(l - 4, t + ph * 0.82, pw + 8, ph * 0.34, 0x000000, { a: 0.5, soft: 9, r: 8 });
    ui.fibre(l, t, pw, ph, 0xe6d3b0, { c2: 0xc4a87c, deckle: 0.8, r: 2 });
    // the flap, folded over from above
    ui.leaf(l + 1, t + 1, pw - 2, ph * 0.46, 0, 0, 0xf0dfc2, { c2: 0xdcc59c });
    ui.rect(l + 1, t + ph * 0.46, pw - 2, 2.4, 0x6b4a2a, { a: 0.3, a2: 0 });
    for (i = 0; i < 2; i++) {
      cx = l + pw * (i ? 0.78 : 0.22);
      ui.rect(cx - 1.4, t - 0.6, 2.8, ph + 1.2, C.red, { c2: 0x7d1d14 });
    }
    ui.rect(l - 0.6, t + ph * 0.5 - 1.2, pw + 1.2, 2.4, C.red, { c2: 0x8a2318 });
    ui.seal(x, t + ph * 0.5, ph * 0.72, '');
    ui.icon(SLOT_ICONS[D.WEAPONS[id].slot], x, t + ph * 0.5, ph * 0.46, 0xf9ead0);
    if (tx === undefined) {
      tx = x + 45; ty = t + ph + 18;
      ui.rect(x - 80, ty - 11, 160, 28, NIGHT, { a: 0.55, soft: 9, r: 10 });
      ui.text(T('Unwrapping the weapons...'), x, ty, 10.5, C.text, { al: 'c', st: 0, sh: 0.6 });
    } else ui.text(T('Unwrapping the weapons...'), tx, ty, 10.5, C.dim, { al: 'r', st: 0, sh: 0.6 });
    ui.bar(tx - 90, ty + 8.5, 90, 3, job.prog || 0, C.leaf, { dk: 1 });
  };

  /** Small picture of a weapon on paper, 2:1. A sign for its kind stands in until the picture has been taken. */
  Screens.prototype._weaponPic = function (id, x, y, w, a) {
    var info = Assets.iconInfo[id];
    if (onTheWay() || !(info && info.finish)) this.ui.icon(SLOT_ICONS[D.WEAPONS[id].slot], x + w / 2, y + w / 4, Math.min(26, w * 0.42), C.soft, 0.55 * a);
    else Assets.drawIcon(this.ui, id, x, y, w, 0xffffff, a);
  };

  /* --------------------------------------------------------------- armoury */

  Screens.prototype._loadout = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, sel = this.sel, zh = T.lang === 'zh';
    var x = ui.safeL + 14, y0 = 56, R = W - ui.safeR - 14, tabW = 58, lx = x + tabW + 10, lw = W < 740 ? 168 : 190;
    var wx = lx + lw + 12, ww = R - wx, wh = Math.max(86, H * 0.31 + Math.max(0, H - 400) * 0.45), sy = y0 + wh + 8, sh = H - sy - 12;
    // the wood around the show window is dark, the window itself stays open to the 3D weapon behind the interface
    ui.rect(0, 0, W, y0, NIGHT, { a: 0.72 }); ui.rect(0, y0, wx, H - y0, NIGHT, { a: 0.72 });
    ui.rect(R, y0, W - R, H - y0, NIGHT, { a: 0.72 }); ui.rect(wx, y0 + wh, ww, H - y0 - wh, NIGHT, { a: 0.72 });
    this._header('Armoury');
    S.armourySeen();

    for (i = 0; i < 4; i++) {
      var sl = D.SLOTS[i], th = Math.min(66, (H - y0 - 14) / 4 - 6), ty = y0 + i * (th + 6), on = sel.slot === sl, held = ui.held(x - 6, ty, tabW + 10, th + 5);
      if (on) ui.fibre(x, ty, tabW, th, C.red, { deckle: 1.4, r: 2, c2: 0x7d1d14 });
      else { ui.fibre(x, ty, tabW, th, held ? 0x4a3a3c : 0x1d161b, { a: 0.7, deckle: 0.8, r: 2 }); ui.rect(x + 0.5, ty + 0.5, tabW - 1, th - 1, C.leaf2, { stroke: 0.8, a: 0.55, r: 2 }); }
      ui.icon(SLOT_ICONS[sl], x + tabW / 2, ty + th * 0.38, 25, on ? 0xfbeed6 : C.leaf);
      ui.text(T(SLOT_NAMES[sl]), x + tabW / 2, ty + th - 13, 11, on ? 0xfbeed6 : C.dim, { al: 'c', st: 1, maxW: tabW - 9 });
      for (var q = 0; q < D.WEAPON_IDS.length; q++) if (D.WEAPONS[D.WEAPON_IDS[q]].slot === sl && S.affords(D.WEAPON_IDS[q])) { ui.icon('core', x + tabW - 9, ty + 10, 12, 0xfbeed6); break; }      // something to be had in here
      if (ui.tapped(x - 6, ty, tabW + 10, th + 5) && !on) { sel.slot = sl; sel.id = d.loadout[sl]; Audio.play('tap', 0.6); }
    }

    var ids = [];
    for (i = 0; i < D.WEAPON_IDS.length; i++) if (D.WEAPONS[D.WEAPON_IDS[i]].slot === sel.slot) ids.push(D.WEAPON_IDS[i]);
    var ch = Math.min(56, (H - y0 - 10) / ids.length - 5);
    for (i = 0; i < ids.length; i++) {
      var id = ids[i], w = D.WEAPONS[id], own = S.owns(id), can = S.affords(id), eq = d.loadout[sel.slot] === id, cy = y0 + i * (ch + 5), iw = Math.min(82, ch * 1.62);
      ui.slip(lx, cy, lw, ch, { sel: sel.id === id, dim: !own && !can, held: ui.held(lx, cy, lw, ch + 4) });
      this._weaponPic(id, lx + 5, cy + (ch - iw / 2) / 2, iw, own || can ? 1 : 0.55);
      ui.text(T(w.name), lx + iw + 12, cy + ch * 0.36, zh ? 15 : 13.5, own || can ? C.ink : C.soft, { st: 2, maxW: lw - iw - 20 });
      if (eq) { ui.icon('check', lx + iw + 18, cy + ch * 0.72, 10, C.red); ui.text(T('Carried'), lx + iw + 26, cy + ch * 0.72, 10.5, C.red, { st: 1 }); }
      else if (own) ui.text(T('Owned'), lx + iw + 12, cy + ch * 0.72, 10.5, C.faint, { st: 1 });
      else {
        // the price; on a red slip when the seals suffice
        if (can) ui.fibre(lx + iw + 9, cy + ch * 0.72 - 8, 40, 16, C.red, { deckle: 0.8, r: 1.5 });
        ui.icon('core', lx + iw + 18, cy + ch * 0.72, 13, can ? 0xfbeed6 : C.red); ui.text('×' + w.cost, lx + iw + 27, cy + ch * 0.72, 11, can ? 0xfbeed6 : C.ink, { st: 1 });
      }
      if (ui.tapped(lx, cy, lw, ch + 4) && sel.id !== id) { sel.id = id; Audio.play('tap', 0.6); }
    }

    // show window
    var def = D.WEAPONS[sel.id], owned = S.owns(sel.id), equipped = d.loadout[sel.slot] === sel.id, fin = S.finishOf(sel.id);
    ui.rect(wx, y0, ww, wh * 0.5, NIGHT, { a: 0.5, a2: 0 }); ui.rect(wx, y0 + wh * 0.6, ww, wh * 0.4, NIGHT, { a: 0, a2: 0.7 });
    ui.fade(wx, y0, ww * 0.6, wh, NIGHT, 0.78, 0);
    ui.frame(wx - 3, y0 - 3, ww + 6, wh + 6, C.leaf2, 0.9, 3, 20);
    if (onTheWay()) this._hang(sel.id, fin, wx + ww * 0.6, y0 + wh * 0.535, Math.min(ww * 0.66, wh * 2.3), wh, 0, wx + ww - 14, y0 + 13);
    else this._hang(sel.id, fin, wx + ww * 0.56, y0 + wh * 0.53, Math.min(ww * 0.66, wh * 2.3), wh - 16, sel.id === 'dash' ? Math.PI / 2 : 0);      // the paper figure is flat: face on
    ui.text(T(def.name), wx + 14, y0 + 21, 23, C.text, { st: 2, sh: 0.6, ls: zh ? 2 : 0 });
    ui.text(T(KIND_NAMES[def.kind] || ''), wx + 15, y0 + (zh ? 42 : 45), 11.5, C.leaf, { st: 1, sh: 0.6 });      // Latin letters hang below the line
    if (def.slot !== 'utility') {
      var ms = S.masteryLevel(sel.id), mw = ui.text(T('Mastery {n}', ms.lvl), wx + 14, y0 + wh - 15, 11, C.leaf, { st: 1, sh: 0.6 });
      if (ms.next) { ui.bar(wx + 24 + mw, y0 + wh - 18, 70, 5, (ms.kills - ms.prev) / (ms.next - ms.prev), C.leaf, { dk: 1 }); ui.text(ms.kills + ' / ' + ms.next, wx + 102 + mw, y0 + wh - 15, 10.5, C.dim, { st: 1, sh: 0.6 }); }
      // finish, with the way to change it
      var fl = T(D.FINISHES[fin].name), fw = ui.measure(fl, 11.5, 1) + 58;
      if (ui.ghost(wx + ww - fw - 8, y0 + wh - 33, fw, 26, { dk: true, a: owned ? 1 : 0.6, dis: !owned })) { sel.keep = sel.id; this.go('style', { tab: 'finish', weapon: sel.id, from: 'loadout' }); return; }
      this.chip(D.FINISHES[fin], wx + ww - fw + 10, y0 + wh - 20, 22, 14);
      ui.text(fl, wx + ww - fw + 27, y0 + wh - 20, 11.5, C.text, { st: 1 });
      ui.icon('next', wx + ww - 17, y0 + wh - 20, 10, C.leaf);
    }

    // data sheet
    ui.sheet(wx, sy, ww, sh, { corner: 0 });
    var p = 14, rw = Math.max(166, ww * 0.44), rx = wx + ww - p - rw, tw = rx - 18 - wx - p, y = sy + 12, bh = 38, by = sy + sh - bh - 12;
    // the specifications stand under the description, or on narrow screens under the bars
    var util = def.slot === 'utility', sp = specs(def), rows = Math.ceil(sp.length / 2), wide = tw >= 215 || util, sr = wide ? Math.min(20, sh * 0.095) : 15.5;
    var foot = wide ? rows * sr + 14 : 0, end = sy + sh - 12 - foot, dw = tw;
    // tools have no bars: where the column is too narrow for their texts, these take the whole sheet
    if (util && ui.wrap(T.of(def.desc), 12.5, 0, tw, true).length * 18 + ui.wrap(T.of(def.lore), 12, 2, tw - 10, true).length * 18 + 8 > end - y) dw = ww - p * 2;
    y += ui.textBox(T.of(def.desc), wx + p, y, 12.5, C.ink, dw, (end - y) * 0.45, { st: 0, lh: 1.45, bal: true }) + 8;
    var lh = ui.textBox(T.of(def.lore), wx + p + 10, y, 12, C.soft, dw - 10, end - y, { st: 2, lh: 1.5, bal: true });
    ui.rect(wx + p, y + 2, 2, lh - 5, C.red, { a: 0.8 });

    y = sy + 20;
    var rh = wide ? Math.min(24, sh * 0.13) : 17;
    if (!util) for (i = 0; i < 4; i++) {
      if (!STAT_NAMES[i]) continue;
      ui.text(T(i === 2 && def.slot === 'melee' ? 'Reach' : STAT_NAMES[i]), rx, y, 11.5, C.soft, { st: 1, maxW: 52 });
      ui.bar(rx + 56, y - 3.5, rw - 56, 7, def.stats[i] / 100, 0x5a3a26);
      y += rh;
    }
    if (!wide) { ui.rule(rx + rw / 2, y - 3, rw, C.leaf2, 0.7); y += 10; }
    var px = wide ? wx + p : rx, pw = wide ? tw : rw, gut = wide && !util ? 16 : 11, hw = (pw - gut) / 2, need = [0, 0];
    if (wide) { y = sy + sh - 14 - (rows - 0.5) * sr; ui.rule(px + pw / 2, y - sr * 0.5 - 6, pw, C.leaf2, 0.7); }
    for (i = 0; i < sp.length; i++) {
      if (!wide && !zh && SHORT[sp[i][0]]) sp[i][0] = SHORT[sp[i][0]]; else sp[i][0] = T(sp[i][0]);
      need[i % 2] = Math.max(need[i % 2], ui.measure(sp[i][0], 10.5, 0) + 5 + ui.measure(sp[i][1], 11.5, 2));
    }
    // two columns of the same width, unless one of them needs more; where both do, everything is set a little smaller
    var fit = Math.min(1, (pw - gut) / (need[0] + need[1]));
    hw = M.clamp(hw, need[0] * fit, pw - gut - need[1] * fit);
    for (i = 0; i < sp.length; i++) {
      var sx = i % 2 ? px + hw + gut : px, cw = i % 2 ? pw - gut - hw : hw, yy = y + Math.floor(i / 2) * sr;
      ui.text(sp[i][0], sx, yy, 10.5 * fit, C.soft, { st: 0 });
      ui.text(sp[i][1], sx + cw, yy, 11.5 * fit, C.ink, { al: 'r', st: 2 });
    }
    if (equipped) ui.button(rx, by, rw, bh, { label: T('Carried'), icon: 'check', dis: true, size: 15 });
    else if (owned) { if (ui.button(rx, by, rw, bh, { label: T('Carry this'), size: 16, snd: 'equip' })) { S.equip(sel.id); this.lobby.refresh(); } }
    else {
      can = S.affords(sel.id);
      if (ui.button(rx, by, rw, bh, { label: T('Unlock') + '  ×' + def.cost, icon: 'core', dis: !can, size: 15, sub: can ? '' : T("Not enough Maker's Seals"), snd: 'unlock' }) && S.unlock(sel.id)) {
        S.equip(sel.id); this.lobby.refresh();
        this.say(T('{n} is yours', T(def.name)));
      }
    }
  };

  /* ---------------------------------------------------------------- attire */

  Screens.prototype._style = function () {
    var ui = this.ui, W = ui.W, H = ui.H, i, p = ui.ptr, tab = this.styleTab, TABS = STYLE_TABS;
    var pw = Math.min(400, Math.max(344, W * 0.47)), x = W - ui.safeR - 14 - pw, y0 = 56, h = H - y0 - 12;
    ui.rect(0, H - 110, W, 110, NIGHT, { a: 0, a2: 0.86 });
    ui.fade(W * 0.45, 0, W * 0.55 + 1, H, NIGHT, 0, 0.7);
    this._header('Attire');
    // drag anywhere beside the sheet to turn the courier
    if (tab !== 'finish' && ui.inputOn && p.down && p.sx < x - 10 && p.sy > 50) this.lobby.turn(p.dx * 0.012);
    ui.sheet(x, y0, pw, h, { corner: 0 });
    for (i = 0; i < 3; i++) if (ui.tab(x + 10 + i * (pw - 20) / 3, y0 + 2, (pw - 20) / 3, 44, T(TABS[i][1]), tab === TABS[i][0], { size: 15 })) this.styleTab = TABS[i][0];
    ui.rect(x + 14, y0 + 46, pw - 28, 0.8, C.line, { a: 0.5 });
    this['_style_' + tab](x + 14, y0 + 54, pw - 28, h - 66, (ui.safeL + x) / 2);
  };

  Screens.prototype._style_courier = function (x, y, w, h, mid) {
    var ui = this.ui, d = S.d, i, gap = 10, cw = (w - gap) / 2, nh = 50, ch = h - nh - 10, ph = ch * 0.56, zh = T.lang === 'zh', size = 11.5;
    // both cards are set in the same size, the largest one in which either text fits
    for (i = 0; i < 2; i++) while (size > 9 && ui.wrap(T.of(D.COURIERS[D.COURIER_IDS[i]].desc), size, 0, cw - 20, true).length * size * 1.42 > ch - ph - 16) size -= 0.5;
    for (i = 0; i < 2; i++) {
      var id = D.COURIER_IDS[i], cr = D.COURIERS[id], on = d.courier === id, cx = x + i * (cw + gap);
      ui.slip(cx, y, cw, ch, { sel: on });
      Art.pic(ui, id, cx + 5, y + 5, cw - 10, ph, { col: on ? 0xffffff : 0xb8b0a6 });
      ui.rect(cx + 5, y + 5 + ph * 0.55, cw - 10, ph * 0.45, NIGHT, { a: 0, a2: 0.75 });
      ui.text(T(cr.name), cx + 14, y + ph - 9, 19, C.text, { st: 2, sh: 0.6, ls: zh ? 2 : 0 });
      if (on) ui.seal(cx + cw - 23, y + 23, 25, '我', { round: true });
      ui.textBox(T.of(cr.desc), cx + 10, y + ph + 11, size, C.soft, cw - 20, ch - ph - 16, { st: 0, lh: 1.42, bal: true });
      if (ui.tapped(cx, y, cw, ch) && !on) { S.setCourier(id); this.lobby.refresh(); this.lobby.emote(1.2); Audio.play('equip', 0.7); }
    }
    y += ch + 10;
    ui.text(T('Road name'), x, y + 9, 10.5, C.soft, { st: 1 });
    ui.text(T.who(d.name), x, y + 31, 19, C.ink, { st: 2, maxW: w - 150 });
    if (ui.ghost(x + w - 138, y + 8, 138, 34, { label: T('Another name'), icon: 'swap', size: 12.5 })) {
      var c = zh ? CALL_ZH : CALL_EN, nm;
      do { nm = M.pick(c[0]) + (zh ? '' : ' ') + M.pick(c[1]); } while (nm === d.name);
      d.name = nm;
      this.lobby.refresh();
      S.save();
    }
    ui.text(T('Drag to turn'), mid, ui.H - 20, 11, C.text, { al: 'c', st: 0, a: 0.8, sh: 0.6 });
  };

  Screens.prototype._style_dye = function (x, y, w, h, mid) {
    var ui = this.ui, d = S.d, i, cols = 4, gap = 8, cw = (w - gap * (cols - 1)) / cols, ch = Math.min(146, (h - 28 - gap) / 2);
    for (i = 0; i < D.PALETTE_IDS.length; i++) {
      var id = D.PALETTE_IDS[i], pal = D.PALETTES[id], own = !!d.palettes[id], on = d.palette === id;
      var cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap), mx = cx + cw / 2, fy = cy + ch - 14;
      ui.slip(cx, cy, cw, ch, { sel: on, dim: !own && !!pal.excl });
      var up = ui.measure(T(pal.name), 12, 2) > (cw - 8) * 1.06 ? 8 : 0;                       // a name on two lines
      ui.caption(T(pal.name), mx, cy + ch - (up ? 35 : 32), 12, C.ink, cw - 8, 2);
      this.cloth(pal, mx, cy + (ch - 38) / 2 + 3 - up, Math.min(58, cw - 20), Math.min(62, ch - 50) - up, own || !pal.excl ? 1 : 0.65);
      if (on) ui.text(T('Worn'), mx, fy, 10.5, C.red, { al: 'c', st: 1 });
      else if (own) ui.text(T('Owned'), mx, fy, 10.5, C.faint, { al: 'c', st: 1 });
      else if (pal.excl) ui.label(T(pal.excl === 'story' ? 'The Letter' : 'The Book'), 'lock', mx, fy, 9.5, C.gold, 1, cw - 8);
      else ui.label(String(pal.cost), 'shard', mx, fy, 11, d.shards >= pal.cost ? C.ink : C.red, 1, cw - 8, 1, C.gold);
      if (!ui.tapped(cx, cy, cw, ch) || on) continue;
      if (pal.excl && !own) { this.say(T(pal.excl === 'story' ? 'Waits at the end of the letter' : 'Waits in the Foldfire Book')); Audio.play('error', 0.5); }
      else if (S.buyPalette(id)) { Audio.play(own ? 'equip' : 'buy', 0.7); this.lobby.refresh(); this.lobby.emote(1.2); if (!own) this.say(T('{n} is yours', T(pal.name))); }
      else { this.say(T('Not enough Stardust'), C.red); Audio.play('error', 0.6); }
    }
    ui.text(T('Partners always match your robe.'), x + w / 2, y + h - 8, 10.5, C.soft, { al: 'c', st: 0, maxW: w });
    ui.text(T('Drag to turn'), mid, ui.H - 20, 11, C.text, { al: 'c', st: 0, a: 0.8, sh: 0.6 });
  };

  /** Finishes for one weapon after the other; the weapon itself hangs in the open space on the left. */
  Screens.prototype._style_finish = function (x, y, w, h, mid) {
    var ui = this.ui, d = S.d, H = ui.H, i, ids = [], wid, cur, cols = 6, gap = T.lang === 'zh' ? 6 : 4, rows = Math.ceil(D.FINISH_IDS.length / cols), cw = (w - gap * (cols - 1)) / cols, ch = Math.min(100, (h - 4 + gap) / rows - gap);
    for (i = 0; i < D.WEAPON_IDS.length; i++) if (D.WEAPONS[D.WEAPON_IDS[i]].slot !== 'utility' && S.owns(D.WEAPON_IDS[i])) ids.push(D.WEAPON_IDS[i]);
    var at = Math.max(0, ids.indexOf(this.styleWeapon));
    wid = ids[at]; cur = S.finishOf(wid);
    var left = ui.safeL + 14, pw = (mid - left) * 2 - 14, my = H * 0.5;
    this._hang(wid, cur, mid, my, Math.min(pw * 0.72, H * 0.95), H * 0.5);
    if (ids.length > 1) {
      if (ui.iconBtn('back', left + 14, my, 22, C.leaf, { ol: 0.4 })) this.styleWeapon = ids[(at + ids.length - 1) % ids.length];
      if (ui.iconBtn('next', left + pw - 14, my, 22, C.leaf, { ol: 0.4 })) this.styleWeapon = ids[(at + 1) % ids.length];
    }
    ui.text(T(D.WEAPONS[wid].name), mid, H - 50, 20, C.text, { al: 'c', st: 2, sh: 0.6 });
    ui.text(T(D.FINISHES[cur].name) + ' · ' + T(D.RARITY[D.FINISHES[cur].rarity].name), mid, H - 28, 12, D.RARITY[D.FINISHES[cur].rarity].hi, { al: 'c', st: 1, sh: 0.6 });
    for (i = 0; i < D.FINISH_IDS.length; i++) {
      var fid = D.FINISH_IDS[i], f = D.FINISHES[fid], has = !!d.finishes[fid], on = cur === fid, cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap);
      ui.slip(cx, cy, cw, ch, { sel: on, dim: !has });
      this.chip(f, cx + cw / 2, cy + ch * 0.36, Math.min(48, cw - 10), Math.min(32, ch * 0.4), has ? 1 : 0.5);
      ui.rect(cx + cw / 2 - 9, cy + ch * 0.64, 18, 1.8, D.RARITY[f.rarity].col, { a: has ? 1 : 0.5, r: 1 });
      ui.caption(T(f.name), cx + cw / 2, cy + ch * 0.83, 9.8, has ? C.ink : C.faint, cw - 5, 1);
      if (!has) ui.icon('lock', cx + cw / 2, cy + ch * 0.36, 15, 0xf6e8cd, 0.95, 0, { ol: 0.5 });
      if (!ui.tapped(cx, cy, cw, ch) || on) continue;
      if (has) { S.setFinish(wid, fid); Assets.setIconFinish(wid, fid); this.lobby.refresh(); Audio.play('equip', 0.6); }
      else { this.say(T(f.excl === 'story' ? 'Waits inside the letter' : (f.excl ? 'Waits in the Foldfire Book' : 'Found in lacquer cases'))); Audio.play('tap', 0.5); }
    }
  };

  /* --------------------------------------------------------- lacquer cases */

  /** The case itself. lift 0..1 raises the lid. */
  Screens.prototype._case = function (cx, cy, s, lift, a) {
    var ui = this.ui, w = s, h = s * 0.62, ly = cy - h / 2 - lift * s * 0.42, by = cy - h / 2 + h * 0.36;
    ui.rect(cx - w * 0.52, cy + h * 0.40, w * 1.04, h * 0.2, 0x000000, { a: 0.5 * a, soft: s * 0.07, r: s * 0.1 });
    if (lift > 0) ui.rect(cx - w * 0.44, by - 3 - lift * 5, w * 0.88, h * 0.2, 0xffdf9a, { a: lift * 0.9 * a, soft: 7 });
    // body
    ui.fibre(cx - w / 2, by, w, h * 0.64, 0x8a2318, { a: a, c2: 0x4a120c, deckle: 0.6, r: 3 });
    ui.rect(cx - w / 2 + 3, by + 3, w - 6, h * 0.64 - 6, 0xd9ac58, { stroke: 1.1, a: 0.85 * a, r: 2 });
    ui.icon('plum', cx - w * 0.29, by + h * 0.34, h * 0.36, 0xd9ac58, 0.85 * a); ui.icon('plum', cx + w * 0.29, by + h * 0.34, h * 0.36, 0xd9ac58, 0.85 * a);
    // lid
    var lh = h * 0.40, lw = w * 1.05;
    ui.fibre(cx - lw / 2, ly, lw, lh, 0xa42d1e, { a: a, c2: 0x741b12, deckle: 0.6, r: 5 });
    ui.rect(cx - lw / 2 + 4, ly + 3, lw - 8, lh * 0.28, 0xffffff, { a: 0.16 * a, a2: 0.01, r: 3 });
    ui.rect(cx - lw / 2 + 3, ly + 3, lw - 6, lh - 6, 0xd9ac58, { stroke: 1.1, a: 0.85 * a, r: 3 });
    // clasp
    var r = s * 0.085, my = ly + lh;
    ui.circle(cx, my + 1.5, r * 1.1, 0x000000, 0.4 * a, 0, 3);
    ui.circle(cx, my, r, 0xe0b765, a); ui.circle(cx, my, r * 0.72, 0x7d1d14, a);
    ui.icon('crane', cx, my, r * 1.25, 0xf3d899, a);
  };

  Screens.prototype._capsules = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, zh = T.lang === 'zh';
    this._header('Lacquer Cases');
    var x = ui.safeL + 14, y0 = 56, lw = W < 740 ? 210 : 236, h = H - y0 - 12, mx = x + lw / 2, n = d.capsules;
    ui.fibre(x, y0, lw, h, 0x1d1519, { a: 0.8, deckle: 1, r: 3 });
    ui.frame(x, y0, lw, h, C.leaf2, 0.8, 5, 24);
    var cy = y0 + 22 + (h - 150) / 2;
    ui.circle(mx, cy, 86, 0xffb45a, 0.13, 0, 46);
    this._case(mx, cy + Math.sin(this.time * 1.6) * 1.5, Math.min(128, (h - 150) * 1.0), 0, n > 0 ? 1 : 0.75);
    ui.text(zh ? '余 ' + n + ' 匣' : (n === 1 ? '1 case' : n + ' cases'), mx, y0 + h - 132, 15, C.text, { al: 'c', st: 2 });
    ui.textWrap(T('One finish in every case. A duplicate turns into Stardust.'), mx, y0 + h - 114, 10.5, C.dim, lw - 28, 14, { al: 'c', st: 0, bal: true });
    if (ui.button(x + 16, y0 + h - 86, lw - 32, 38, { label: T('Open'), dis: n <= 0, size: 18, ls: zh ? 4 : 0.5, snd: 'capsule' })) {
      var res = S.openCapsule();
      if (res) this.capAnim = { res: res, t: 0, boom: false };
    }
    var can = d.shards >= D.CAPSULE_COST;
    if (ui.ghost(x + 16, y0 + h - 42, lw - 32, 30, { label: T('Another case') + '  ' + fmt(D.CAPSULE_COST), icon: 'shard', icol: C.leaf, size: 13, dk: true, tcol: can ? C.text : C.mute, snd: can ? 'buy' : 'error' })) {
      if (!S.buyCapsule()) this.say(T('Not enough Stardust'), C.red);
    }

    // what can be inside: the odds first, then every finish
    var rx = x + lw + 12, rw = W - ui.safeR - 14 - rx, p = 14, list = [], owned = 0;
    ui.sheet(rx, y0, rw, h, { corner: 0 });
    for (i = 0; i < D.FINISH_IDS.length; i++) if (D.FINISH_IDS[i] !== 'stock' && !D.FINISHES[D.FINISH_IDS[i]].excl) { list.push(D.FINISH_IDS[i]); if (d.finishes[D.FINISH_IDS[i]]) owned++; }
    this._head('Odds', rx + p, y0 + 19, T('Duplicates pay Stardust'), rx + rw - p);
    var ow = (rw - p * 2 - 18) / 4;
    for (i = 0; i < 4; i++) {
      var ra = D.RARITY[i], ox = rx + p + i * (ow + 6);
      ui.rect(ox, y0 + 31, ow, 34, ra.col, { a: 0.13, r: 1.5 }); ui.rect(ox, y0 + 31, ow, 2, ra.col, {});
      var pc = ui.text(Math.round(ra.odds * 100) + '%', ox + ow - 6, y0 + 43, 12.5, C.ink, { al: 'r', st: 2 });
      ui.text(T(ra.name), ox + 6, y0 + 43, 11, ra.col, { st: 2, maxW: ow - pc - 15 });
      ui.icon('shard', ox + 13, y0 + 57, 10, C.gold); ui.text(String(ra.dupe), ox + 21, y0 + 57, 10, C.soft, { st: 1 });
    }
    this._head('Collection', rx + p, y0 + 82, owned + ' / ' + list.length, rx + rw - p);
    var cols = 7, gap = 6, cw = (rw - p * 2 - gap * (cols - 1)) / cols, rows = Math.ceil(list.length / cols), tall = Math.max(0, H - 400), chh = Math.min(104 + tall * 0.5, (h - 106) / rows - gap);
    for (i = 0; i < list.length; i++) {
      var f = D.FINISHES[list[i]], has = !!d.finishes[list[i]], gx = rx + p + (i % cols) * (cw + gap), gy = y0 + 94 + Math.floor(i / cols) * (chh + gap);
      ui.slip(gx, gy, cw, chh, { dim: !has });
      this.chip(f, gx + cw / 2, gy + chh * 0.34, Math.min(48, cw - 9), Math.min(33 + tall * 0.15, chh * 0.38), has ? 1 : 0.55);
      ui.rect(gx + cw / 2 - 9, gy + chh * 0.61, 18, 1.8, D.RARITY[f.rarity].col, { r: 1, a: has ? 1 : 0.6 });
      ui.caption(T(f.name), gx + cw / 2, gy + chh * 0.81, 9.8, has ? C.ink : C.faint, cw - 6, 1);
      if (ui.tapped(gx, gy, cw, chh)) { Audio.play('tap', 0.5); if (has) { this.go('style', { tab: 'finish', weapon: d.loadout.primary, from: 'capsules' }); return; } this.say(T(f.name) + ' · ' + T(D.RARITY[f.rarity].name)); }
    }
  };

  Screens.prototype._capsuleReveal = function () {
    var ui = this.ui, an = this.capAnim, W = ui.W, H = ui.H, t = an.t, res = an.res, f = D.FINISHES[res.id], ra = D.RARITY[res.rarity], i, zh = T.lang === 'zh';
    if (t >= 1.0) ui.vignette(0x0b070b, 0.97, 0.3, 0.94, 0.14);              // the light stays on what came out
    else ui.rect(0, 0, W, H, 0x0b070b, { a: Math.min(0.9, t * 4) });
    if (t < 1.0) {
      // it rattles, then the lid comes off
      var lift = M.easeOut(M.clamp01((t - 0.72) / 0.28)), sh = t < 0.7 ? Math.sin(t * 50) * (1 + t * 5) : 0;
      ui.circle(W / 2, H / 2, 90 + t * 40, 0xffb45a, 0.10 + t * 0.12, 0, 50);
      this._case(W / 2 + sh, H / 2 + 10, 170, lift, 1);
      return;
    }
    if (!an.boom) {
      an.boom = true;
      Audio.play('reveal' + res.rarity, 0.9);
      if (S.d.settings.haptics) P.vibrate(res.rarity >= 2 ? 'heavy' : 'medium');
    }
    var k = t - 1.0, e = M.easeOut(M.clamp01(k / 0.45)), my = H * 0.47;
    if (k < 0.4) ui.rect(0, 0, W, H, 0xffedc9, { a: (1 - k / 0.4) * 0.8 });
    // scraps of paper and gold leaf that flew out of the case
    for (i = 0; i < 26 + res.rarity * 10; i++) {
      var an0 = i * 2.399, sp = 90 + (i * 37 % 100) * 1.9, px = W / 2 + Math.cos(an0) * sp * (1 - Math.exp(-k * 2.2)), py = my + Math.sin(an0) * sp * 0.55 * (1 - Math.exp(-k * 2.2)) + k * k * 6 + k * 8, tw = k * (1.6 + i % 3) + i;
      var pa = M.clamp01(3.4 - k) * 0.9;
      if (pa > 0) ui.flake('scrap', px, py, 7 + i % 4, tw, Math.sin(tw * 1.7), i % 3 ? 0xf3e3c2 : (i % 2 ? ra.hi : 0xe6b95c), pa);
    }
    // a sample of the finish stands in while the weapon files are on the way
    if (onTheWay()) this.chip(f, W / 2, my, 132 * e, 84 * e, 1);
    else this._hang(S.d.loadout.primary, res.id, W / 2, my, Math.min(430, W * 0.52) * e, H * 0.5, 2.6 * Math.exp(-k * 2));      // whirls out of the case and comes to rest side on
    ui.alpha = M.clamp01(k / 0.3);
    ui.text(T(ra.name), W / 2, H * 0.105, 13, ra.hi, { al: 'c', st: 2, ls: zh ? 6 : 2, sh: 0.6 });
    ui.text(T(f.name), W / 2, H * 0.105 + 27, 30, C.text, { al: 'c', st: 2, ls: zh ? 3 : 0.5, sh: 0.6 });
    ui.brush('line', W / 2 - 60, H * 0.105 + 46, 120, 8, C.redHi, 0.95);
    if (res.dupe) {
      ui.text(T('You have this one already. It turns into Stardust.'), W / 2, H - 98, 12, C.dim, { al: 'c', st: 0, sh: 0.6 });
      this._rewardRow({ shards: res.shards }, W / 2, H - 76, 16, { dk: true });
    } else {
      ui.seal(W / 2 + Math.min(216, W * 0.27), H * 0.27, 42, '新', { a: M.clamp01((k - 0.35) / 0.12) });
      ui.text(T('Goes on any weapon. Choose it under Attire.'), W / 2, H - 82, 12, C.dim, { al: 'c', st: 0, sh: 0.6 });
    }
    ui.alpha = 1;
    if (k < 0.5) return;
    var bw = 156, more = S.d.capsules > 0;
    if (more) {
      if (ui.ghost(W / 2 - bw - 7, H - 56, bw, 40, { label: T('Done'), size: 15, st: 2, dk: true })) { this.capAnim = null; return; }
      if (ui.button(W / 2 + 7, H - 56, bw, 40, { label: T('Next case'), size: 16, snd: 'capsule' })) { var nx = S.openCapsule(); if (nx) this.capAnim = { res: nx, t: 0, boom: false }; }
    } else if (ui.button(W / 2 - bw / 2, H - 56, bw, 40, { label: T('Done'), size: 16 })) this.capAnim = null;
  };

  /* --------------------------------------------------------------- errands */

  Screens.prototype._missions = function () {
    var ui = this.ui, d = S.d, W = ui.W, H = ui.H, i, p = 14;
    this._header('Errands');
    var x = ui.safeL + 14, y0 = 56, gw = W < 740 ? 238 : Math.min(330, W * 0.36), lw = W - ui.safeR - 14 - x - gw - 12, h = H - y0 - 12;
    var n = d.daily.list.length, ch = Math.min(84, (h - 8 * n) / (n + 0.82)), cy = y0, bw = 88;
    for (i = 0; i < n; i++) {
      var ms = d.daily.list[i], def = S.missionDef(ms.id);
      if (!def) continue;
      var done = ms.prog >= def.goal, tw = lw - p * 2 - bw - 12;
      ui.slip(x, cy, lw, ch, { dim: ms.claimed });
      ui.text(T(def.text, fmt(def.goal)), x + p, cy + ch * 0.29, 14.5, ms.claimed ? C.soft : C.ink, { st: 2, maxW: tw });
      ui.bar(x + p, cy + ch * 0.55, tw - 62, 6, ms.prog / def.goal, done ? C.green : C.red);
      ui.text(fmt(ms.prog) + ' / ' + fmt(def.goal), x + p + tw, cy + ch * 0.55 + 3, 10.5, C.soft, { al: 'r', st: 1 });
      this._rewardRow({ shards: def.shards, xp: def.xp }, x + p, cy + ch * 0.80, 11, { al: 'l' });
      if (ms.claimed) ui.seal(x + lw - p - bw / 2, cy + ch / 2, Math.min(40, ch - 14), '收', { frame: true, a: 0.85 });
      else if (done) {
        if (ui.button(x + lw - p - bw, cy + ch / 2 - 17, bw, 34, { label: T('Collect'), size: 14, snd: 'claim' })) {
          var rs = S.claimMission(i);
          if (rs) { this.pushReward(T('Errand done'), { shards: rs.shards, xp: rs.xp }); this.pushLevelUps(rs.ups); }
        }
      } else ui.text(T('Under way'), x + lw - p - bw / 2, cy + ch / 2, 11, C.faint, { al: 'c', st: 1 });
      cy += ch + 8;
    }
    var all = S.allMissionsClaimed(), bh = y0 + h - cy;
    if (bh >= 34) {
      bh = Math.min(bh, 62);
      ui.fibre(x, cy, lw, bh, 0x1d1519, { a: 0.8, deckle: 0.9, r: 2 });
      ui.rect(x + 3, cy + 3, lw - 6, bh - 6, C.leaf2, { stroke: 0.8, a: 0.7, r: 1 });
      ui.icon('capsule', x + 28, cy + bh / 2, 27, C.leaf);
      ui.text(T('All three done'), x + 50, cy + bh / 2 - 8, 13, C.text, { st: 2, maxW: lw - 170 });
      ui.text(T('One lacquer case on top'), x + 50, cy + bh / 2 + 9, 10.5, C.dim, { st: 0, maxW: lw - 170 });
      if (d.daily.bonus) ui.seal(x + lw - p - bw / 2, cy + bh / 2, Math.min(36, bh - 10), '收', { frame: true, col: 0xe07a5c, a: 0.9 });
      else if (ui.button(x + lw - p - bw, cy + bh / 2 - 15, bw, 30, { label: T('Collect'), dis: !all, size: 14, snd: 'claim' })) {
        var b = S.claimDailyBonus();
        if (b) this.pushReward(T('A day well run'), b);
      }
    }
    // on tablets the second sheet ends where the first column does
    var gx = W - ui.safeR - 14 - gw, gh = Math.min(h, Math.max(cy - y0 + (bh >= 34 ? bh : -8), 306));
    ui.sheet(gx, y0, gw, gh, { corner: 0 });
    this._loginCalendar(gx, y0, gw, gh, false);
  };

  /** Seven small gifts, one for each day the player stops by. Drawn on a sheet that is already there. */
  Screens.prototype._loginCalendar = function (x, y, w, h, popup) {
    var ui = this.ui, st = S.loginState(), i, p = popup ? 22 : 14, zh = T.lang === 'zh';
    ui.text(T('Gifts of the road'), x + w / 2, y + 26, 18, C.ink, { al: 'c', st: 2, ls: zh ? 2 : 0 });
    ui.text(T('A small gift for each day you stop by. No hurry.'), x + w / 2, y + 45, 10.5, C.soft, { al: 'c', st: 0, maxW: w - 20 });
    var cols = 4, gap = 6, cw = (w - p * 2 - (cols - 1) * gap) / cols, by = y + h - 50, gy = y + 58, chh = Math.min(86, (by - gy - 4) / 2 - gap);
    for (i = 0; i < 7; i++) {
      var cx = x + p + (i % cols) * (cw + gap), cy = gy + Math.floor(i / cols) * (chh + gap), wide = i === 6 ? cw * 2 + gap : cw, mx = cx + wide / 2;
      var claimed = st.canClaim ? i < st.day : i <= st.day, today = st.canClaim && i === st.day, items = Screens.rewardItems(D.DAILY_LOGIN[i]);
      ui.slip(cx, cy, wide, chh, { sel: today, col: today ? 0xfbefd8 : (claimed ? 0xd9c5a0 : 0xe8d5b2) });
      ui.text(T('Day {n}', zh ? T.num(i + 1) : i + 1), mx, cy + 11, 10, today ? C.red : C.soft, { al: 'c', st: 1 });
      for (var k = 0; k < items.length; k++) {
        var ix = cx + wide * (k + 0.5) / items.length;
        ui.icon(items[k][0], ix, cy + chh * 0.5 + 2, Math.min(24, chh * 0.38), items[k][1], claimed ? 0.35 : 1);
        ui.text(items[k][2].replace('+', '×').replace('×', items[k][0] === 'shard' ? '' : '×'), ix, cy + chh - 10, 11, C.ink, { al: 'c', st: 2, a: claimed ? 0.4 : 1 });
      }
      if (claimed) ui.seal(mx, cy + chh / 2 + 3, Math.min(32, chh * 0.6), '收', { frame: true, a: 0.9 });
    }
    if (st.canClaim) {
      if (ui.button(x + w / 2 - 82, by, 164, 36, { label: T("Take today's gift"), size: 15, snd: 'claim' })) {
        var got = S.claimLogin();
        if (got) { if (popup) this.popups.shift(); this.pushReward(T('Gifts of the road'), got); }
      }
    } else ui.text(T("Today's gift is already in your bag."), x + w / 2, by + 18, 11.5, C.soft, { al: 'c', st: 0, maxW: w - 24 });
  };
};
