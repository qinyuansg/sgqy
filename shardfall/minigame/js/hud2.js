'use strict';
/**
 * The large moments of a match, mixed into HUD: court title and team cards, countdown, round results, the panel for
 * a folded player, victory, first-match hints and the pause sheet.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var S = require('./save');
var T = require('./i18n');

var C = UI.COL;
var WASH = 0x140f0e, WHITE = 0xfbf1de, GOLD = 0xf0cd80, HOT = 0xff8a66;
var OL = { ol: 0.5 };
var COUNT_ZH = ['', '一', '二', '三'];

function quote(pair) { return T.lang === 'zh' ? '「' + T.of(pair) + '」' : '\u201c' + T.of(pair) + '\u201d'; }

module.exports = function (HUD) {

  /**
   * What folded the player and, once the round is over, the one thing that would have helped (coach.js). The sentence also comes when he
   * still stands and the round is lost on time. A tap goes on at once.
   */
  HUD.prototype._deathPanel = function () {
    var ui = this.ui, m = this.m, d = this.death, W = ui.W, H = ui.H, tip = m.phase === 'roundEnd' && m.coach ? m.coach.tip : null;
    if (!d && !tip) return;
    var w = Math.min(430, W - ui.safeL - ui.safeR - 20), x = W / 2 - w / 2, lines = tip ? ui.wrap(T.of(tip.text), 13.5, 1, w - 74, true) : null, th = tip ? 20 + lines.length * 19 : 0, dh = d ? 54 : 0, h = dh + th, y = H - 22 - h, i, ty;
    ui.alpha = M.clamp01((d ? d.t : this.roundMsg ? this.roundMsg.t : 1) / 0.3);
    ui.sheet(x, y, w, h, { corner: 0 });
    if (tip) {
      ty = y + dh;
      if (d) ui.rect(x + 14, ty, w - 28, 1, C.leaf2, { a: 0.7 });
      ui.icon(tip.icon, x + 30, ty + th / 2, 24, C.red);
      for (i = 0; i < lines.length; i++) ui.text(lines[i], x + 56, ty + th / 2 + (i - (lines.length - 1) / 2) * 19, 13.5, C.ink, { st: 1 });
    }
    if (d) this._foldedBy(d, x, y, w);
    if (tip && !m.matchWinner && this.roundMsg && this.roundMsg.t > 0.9) {
      var go = T('Tap: straight into the next round'), gw = ui.measure(go, 12, 1);
      ui.rect(W / 2 - gw / 2 - 14, y - 27, gw + 28, 21, WASH, { a: 0.5, soft: 7, r: 9 });
      ui.text(go, W / 2, y - 16, 12, WHITE, { al: 'c', st: 1, ol: 0.4 });
    }
    var sp = m.specTarget;
    if (d && sp && sp.friendly && m.phase === 'live') {
      var s = T('Watching') + '  ' + T.who(sp.name), sw = ui.measure(s, 12.5, 1);
      ui.icon('eye', W / 2 - sw / 2 - 13, y - 15, 17, C.ally, 1, 0, OL);
      ui.text(s, W / 2 + 4, y - 15, 12.5, C.ally, { al: 'c', st: 1, ol: 0.6 });
    }
    ui.alpha = 1;
  };

  HUD.prototype._foldedBy = function (d, x, y, w) {
    var ui = this.ui, def = D.WEAPONS[d.weapon];
    ui.icon('fold', x + 30, y + 27, 30, C.red);
    ui.text(T('Folded by'), x + 56, y + 17, 11, C.soft, { st: 1 });
    ui.text(d.killer ? T.who(d.killer.name) : T('your own blast'), x + 56, y + 36, 18, C.ink, { st: 2, maxW: 150 });
    if (def) {
      var wx = x + w - (d.killer ? 140 : 54);
      this._weaponSign(d.weapon, wx, y + 20, 46, C.ink, 1);
      ui.text(T(def.name), wx, y + 41, 10.5, C.soft, { al: 'c', st: 1, maxW: 74 });
    }
    if (!d.killer) return;
    ui.text(T('Health left'), x + w - 16, y + 17, 11, C.soft, { al: 'r', st: 1 });
    ui.text(String(d.hp), x + w - 16, y + 36, 18, C.red, { al: 'r', st: 2 });
  };

  /** Small line under a banner, on a breath of ink so that it reads on snow. */
  function under(ui, str, cx, y) {
    var w = ui.measure(str, 12, 1);
    ui.rect(cx - w / 2 - 12, y - 10, w + 24, 20, WASH, { a: 0.5, soft: 7, r: 9 });
    ui.text(str, cx, y, 12, GOLD, { al: 'c', st: 1, ol: 0.4 });
  }

  /** Result of a round or a match: verdict and score side by side on a band of ink. e = 0..1 unrolls it. */
  function verdict(ui, cx, y, word, size, score, col, line, e) {
    var zh = T.lang === 'zh', st = zh ? 3 : 2, ls = zh && word.length > 1 ? 7 : 1, ss = size * 0.76, ww = ui.measure(word, size, st) + word.length * ls, all = ww + 30 + ui.measure(score, ss, 2), h = size * 1.1 + 34;
    var w = Math.min(all + 190, Math.max(all + 70, ui.W - 2 * (ui.safeL + 176)));            // clear of the honours on the left
    ui.rect(cx - w / 2 * e, y - h / 2, w * e, h, WASH, { a: 0.52, soft: 34, r: h / 2 });
    ui.fade(cx - all / 2 * e, y + h * 0.36, all / 2 * e, 1.2, line, 0, 0.95); ui.fade(cx, y + h * 0.36, all / 2 * e, 1.2, line, 0.95, 0);
    ui.text(word, cx - all / 2 + ww / 2, y - 4, size, col, { al: 'c', st: st, ls: ls, sh: 0.6, sc: M.lerp(1.25, 1, e) });
    ui.text(score, cx + all / 2, y - 2, ss, WHITE, { al: 'r', st: 2, sh: 0.6 });
  }

  /** Rival folded, countdown, go, round result. */
  HUD.prototype._banners = function () {
    var ui = this.ui, m = this.m, H = ui.H, cx = ui.W / 2, b = this.banner, zh = T.lang === 'zh';
    if (b && m.phase !== 'victory') {
      var t = b.t, sc = t < 0.15 ? M.lerp(1.3, 1, t / 0.15) : 1, y = H * 0.665, label = T(b.combo >= 3 ? 'Triple Fold' : (b.combo === 2 ? 'Double Fold' : 'Rival folded'));
      ui.alpha = M.clamp01(t < 0.12 ? t / 0.12 : (t > 2 ? 1 - (t - 2) / 0.4 : 1));
      var lw = ui.measure(label, 17, 2), bw = Math.max(lw + 90, 190);
      ui.rect(cx - bw / 2, y - 20, bw, 42, WASH, { a: 0.4, soft: 20, r: 20 });
      ui.icon(b.head ? 'head' : 'fold', cx - lw / 2 - 9, y - 6, 19, b.head ? GOLD : HOT, 1, 0, OL);
      ui.text(label, cx + 8, y - 6, 17, b.head ? GOLD : WHITE, { al: 'c', st: 2, ol: 0.45, sc: sc });
      ui.text(b.name + (b.head ? '  ·  ' + T('Bullseye') : ''), cx, y + 12, 11.5, C.enemy, { al: 'c', st: 1, ol: 0.55 });
      ui.alpha = 1;
    }
    var last = m.score.a === m.mode.target - 1 || m.score.b === m.mode.target - 1;
    if (m.phase === 'countdown') {
      var n = Math.ceil(m.phaseT), fr = n - m.phaseT;
      ui.rect(cx - 100, H * 0.225 - 16, 200, 32, WASH, { a: 0.42 * M.clamp01(m.phaseT), soft: 26, r: 16 });
      ui.text(T('Round {n}', T.num(m.round)), cx, H * 0.225, 20, WHITE, { al: 'c', st: 2, ol: 0.3, ls: zh ? 4 : 1 });
      if (last) under(ui, T('This round can decide it'), cx, H * 0.225 + 31);
      else if (m.mercy) under(ui, T('Two rounds lost: you start with a layer of paper armour'), cx, H * 0.225 + 31);
      else if (m.warmup && m.round === 1) under(ui, T('Your first duel is a warm-up: rivals go easy on you'), cx, H * 0.225 + 31);
      if (n >= 1 && n <= 3) ui.text(zh ? COUNT_ZH[n] : String(n), cx, H * 0.44, 74, WHITE, { al: 'c', st: zh ? 3 : 2, ol: 0.45, sc: M.lerp(1.35, 0.95, M.easeOut(fr)), a: 1 - fr * fr * 0.85 });
    }
    if (this.goT > 0 && m.phase === 'live') {
      // it rises out of the way: the crosshair is in use from the first moment
      var g = 1 - this.goT / 0.9;
      ui.text(T('Begin!'), cx, H * (0.4 - 0.14 * M.easeOut(g * 1.6)), zh ? 72 : 48, GOLD, { al: 'c', st: zh ? 3 : 2, ol: 0.45, sc: M.lerp(0.85, 1.3, M.easeOut(g)), a: 1 - g * g });
    }
    var rm = this.roundMsg;
    if (rm && m.phase === 'roundEnd') {
      var e = M.easeOut(rm.t / 0.35), yy = H * 0.31, big = rm.final;
      var title = T(big ? (rm.won ? 'Victory' : 'Defeat') : (rm.draw ? 'Draw' : (rm.won ? 'Round won' : 'Round lost')));
      ui.alpha = M.clamp01(rm.t / 0.2);
      verdict(ui, cx, yy, title, big ? 44 : 34, m.score.a + ' : ' + m.score.b, rm.won ? GOLD : (rm.draw ? WHITE : 0xffc0a8), rm.won ? GOLD : (rm.draw ? C.dim : C.redHi), e);
      if (rm.line) under(ui, rm.line, cx, yy + 52);
      ui.alpha = 1;
      // from now on a tap goes on, see Match.skipRound(); after a few matches everybody knows
      if (rm.t > 1.2 && S.d && S.d.matches < 3 && !(m.coach && m.coach.tip && !big)) ui.text(T('Tap to continue'), ui.W - ui.safeR - 22, H - 15, 11, WHITE, { al: 'r', st: 1, ol: 0.5, a: 0.9 * M.clamp01((rm.t - 1.2) / 0.2) });
    }
  };

  HUD.prototype._letterbox = function (k) {
    var ui = this.ui, h = 30 * k;
    ui.rect(0, 0, ui.W, h, 0x080506); ui.rect(0, ui.H - h, ui.W, h, 0x080506);
  };

  HUD.prototype._teamCard = function (x, y, w, list, right, k) {
    var ui = this.ui, col = right ? C.enemy : C.ally, rh = 42;
    for (var i = 0; i < list.length; i++) {
      var a = list[i], tier = D.tierOf(a.rating || 0), yy = y + i * (rh + 6), xx = x + (1 - M.easeOut(M.clamp01(k * 1.6 - i * 0.15))) * (right ? 300 : -300);
      var al = right ? 'r' : 'l', tx = right ? xx + w - 52 : xx + 52, mx = right ? xx + w - 27 : xx + 27;
      ui.fade(right ? xx - 60 : xx, yy, w + 60, rh, WASH, right ? 0 : 0.66, right ? 0.66 : 0);
      ui.rect(right ? xx + w - 2 : xx, yy + 6, 2, rh - 12, col);
      ui.icon(a.courier || (right ? 'hart' : 'ibis'), mx, yy + 21, 26, col);
      ui.text(T.who(a.name), tx, yy + 15, 15.5, C.ink, { al: al, st: 2, maxW: w - 66 });
      ui.text((a.isPlayer ? T('You') : (a.title ? T(a.title) : T('AI'))) + ' · ' + T(tier.name), tx, yy + 32, 10.5, C.soft, { al: al, st: 1, maxW: w - 66 });
    }
  };

  HUD.prototype._intro = function () {
    var ui = this.ui, m = this.m, W = ui.W, H = ui.H, t = m.introT, vs = t - (m.introLen - m.vsLen), zh = T.lang === 'zh';
    var mut = m.mutId ? D.MUTATORS[m.mutId] : null, st = m.story, map = D.MAPS[m.mapId];
    var line = st ? T('Fold {n}', T.num(st.index + 1)) + '  ·  ' + T(st.chapter.name) : T(m.modeId === 'arcade' ? "Today's Twist" : (m.ranked ? 'Ranked' : 'Casual')) + '  ·  ' + T(m.modeId === 'arcade' ? 'Doubles' : m.mode.name) + ' ' + m.mode.tag;
    this._letterbox(M.easeOut(t / 0.5));
    if (vs < 0) {
      // the court says its name, wide and quiet in the middle of the picture
      ui.alpha = M.clamp01(t / 0.5) * M.clamp01(-vs / 0.3);
      var name = T(map.name), wide = M.lerp(1.35, 1, M.easeOut(M.clamp01(t / 1.6)));
      ui.rect(W / 2 - 230, H * 0.5 - 60, 460, 120, WASH, { a: 0.34, soft: 60, r: 50 });
      ui.text(line, W / 2, H * 0.5 - 42, 12.5, GOLD, { al: 'c', st: 1, sh: 0.6, ls: 3 });
      ui.text(name, W / 2, H * 0.5, zh ? 50 : 40, WHITE, { al: 'c', st: 2, sh: 0.7, ls: (zh ? 22 : 6) * wide, maxW: W - 120 });
      ui.text(T.of(map.desc), W / 2, H * 0.5 + 43, 13, 0xe2d3b6, { al: 'c', st: 1, sh: 0.7, maxW: W - 120 });
      ui.alpha = 1;
    } else {
      var k = M.clamp01(vs / 0.8), cw = Math.min(250, W * 0.33), n = m.teams.a.length, th = n * 48 - 6, extra = (st ? 62 : 0) + (mut ? 40 : 0) + 24;
      var y0 = Math.max(40, H / 2 - (th + extra) / 2), my = y0 + th / 2;
      ui.rect(0, 0, W, H, WASH, { a: (st ? 0.62 : 0.52) * M.clamp01(vs / 0.3) });
      this._teamCard(W / 2 - 38 - cw, y0, cw, m.teams.a, false, k);
      this._teamCard(W / 2 + 38, y0, cw, m.teams.b, true, k);
      var s = M.easeOut(M.clamp01(vs / 0.35));
      ui.seal(W / 2, my, 46 * M.lerp(1.8, 1, s), zh ? '对' : '', { round: true, a: s, st: 3 });
      if (!zh) ui.text('vs', W / 2, my - 1, 21, 0xfbeed6, { al: 'c', st: 2, a: s });
      var ly = y0 + th + 26;
      if (st) {
        // a word from the rival before it starts
        var qa = M.clamp01((vs - 0.7) / 0.5), lines = ui.wrap(quote(st.chapter.say), 15, 2, Math.min(500, W - 120), true);
        for (var i = 0; i < lines.length; i++) ui.text(lines[i], W / 2, ly + i * 21, 15, WHITE, { al: 'c', st: 2, sh: 0.6, a: qa });
        ly += lines.length * 21 + 14;
      }
      if (mut) {
        var mn = T(mut.name), mw = ui.measure(mn, 14, 2);
        ui.icon(mut.icon, W / 2 - mw / 2 - 5, ly, 18, GOLD, k, 0, OL);
        ui.text(mn, W / 2 + 10, ly, 14, GOLD, { al: 'c', st: 2, sh: 0.6, a: k });
        ui.text(T(mut.desc), W / 2, ly + 19, 12, WHITE, { al: 'c', st: 0, sh: 0.6, a: k * 0.92, maxW: W - 80 });
        ly += 42;
      }
      ui.text(T('First to {n} rounds', m.mode.target) + '  ·  ' + T('Every rival here is an AI'), W / 2, ly, 11, WHITE, { al: 'c', st: 1, sh: 0.6, a: k * 0.85 });
    }
    ui.text(T('Tap to skip'), W - ui.safeR - 22, H - 15, 11, this.early ? GOLD : WHITE, { al: 'r', st: 1, a: this.early ? 1 : 0.75 });
  };

  HUD.prototype._victory = function () {
    var ui = this.ui, v = this.victory, W = ui.W, H = ui.H, m = this.m, zh = T.lang === 'zh';
    if (!v) return;
    this._letterbox(M.easeOut(v.t / 0.5));
    var e = M.easeOut(M.clamp01(v.t / 0.4)), y = 72, names = [], l = m.teams[m.matchWinner] || [];
    ui.alpha = M.clamp01(v.t / 0.25);
    verdict(ui, W / 2, y, T(v.won ? 'Victory' : 'Defeat'), 50, m.score.a + ' : ' + m.score.b, v.won ? GOLD : 0xffc0a8, v.won ? GOLD : C.redHi, e);
    for (var i = 0; i < l.length; i++) names.push(T.who(l[i].name));
    names = names.join('   ·   ');
    var nw = ui.measure(names, 15, 2);
    ui.rect(W / 2 - nw / 2 - 14, H - 62, nw + 28, 24, WASH, { r: 9, soft: 6, a: 0.55 });
    ui.text(names, W / 2, H - 50, 15, v.won ? C.ally : C.enemy, { al: 'c', st: 2, ol: 0.55 });
    ui.alpha = 1;
    if (v.t > 2) ui.text(T('Tap to continue'), W / 2, H - 15, 11, WHITE, { al: 'c', st: 1, a: 0.75 });
  };

  /* ---- first match: what a new player needs, one hint after the other ---- */
  // move, look, hit the rival, jump, slide, aim, reload or change weapons, tool: the longest time each stays on screen
  var LONGEST = [9, 9, 12, 8, 8, 8, 8, 8], SAY = { ic: '', on: '' }, _p = [0, 0, 0];
  var SHEET = { frame: false }, HAIR = { stroke: 0.8, a: 0.8, r: 1 }, RING = { stroke: 1.7, a: 1, r: 5 }, INK = { st: 1 };

  /** The line of the present hint. SAY.ic is its sign, SAY.on what the thumb needs for it: a button, 'stick', 'look' or 'slips'. */
  HUD.prototype._lesson = function () {
    var tu = this.tut, kb = P.hasKeyboard, lock = P.mouse.locked, step = tu.step;
    if (step === 0) { SAY.ic = 'road'; SAY.on = 'stick'; return T(kb ? 'Move with W A S D' : 'Drag here to move'); }
    if (step === 1) { SAY.ic = 'eye'; SAY.on = 'look'; return T(lock ? 'Look around with the mouse' : (!kb ? 'Drag here to look around' : (this.lockT && this.time - this.lockT > 0.8 ? 'Hold the mouse button and drag to look around' : 'Click the game, then aim with the mouse'))); }
    if (step === 2) {                // while the mouse is caught the red seal is not on the screen, and nothing fires by itself
      SAY.ic = 'aim'; var self = lock ? this.m.settings.mouseAuto : this.m.settings.autoFire;
      SAY.on = self || lock ? '' : 'fire';
      return T(lock && !self ? 'Aim at your rival and hold the left mouse button' : (SAY.on ? 'Aim at your rival and hold the red seal' : 'Aim at your rival: it shoots by itself'));
    }
    if (step === 3) { SAY.ic = SAY.on = 'jump'; return T(kb ? 'Press Space to jump' : 'Tap here to jump'); }
    if (step === 4) { SAY.ic = 'slide'; SAY.on = 'crouch'; return T(kb ? 'Run, then press Shift or C to slide' : 'Run, then tap here to slide'); }
    if (step === 5) { SAY.ic = 'aim'; SAY.on = 'ads'; return T(kb ? 'Hold the right mouse button to aim. The mask counts for more' : 'Tap here to aim. The mask counts for more'); }
    if (step === 6) {
      SAY.ic = tu.kind ? 'swap' : 'reload'; SAY.on = tu.kind ? 'slips' : 'reload';
      return tu.kind ? T(kb ? 'Press 1, 2 or 3 to change weapons' : 'Tap here to change weapons') : T(kb ? 'Press R to reload' : 'Tap here to reload');
    }
    SAY.ic = this.btn.util.icon; SAY.on = 'util';
    return this.m.player.util.id === 'frag' ? T(kb ? 'Press Q to throw your firecracker' : 'Tap here to throw your firecracker') : T(kb ? 'Press Q to use your tool' : 'Tap here to use your tool');
  };

  /**
   * What the player has done already is not taught. A hint goes as soon as he has done what it says, or after its time on screen; it
   * makes room for banners, for a rival behind it and for danger, and its time stands still meanwhile.
   */
  HUD.prototype._learn = function (dt) {
    var p = this.m.player, inp = this.inp, tu = this.tut, now = this.time, step = tu.step, gun = p.cur().def.mag, full = !gun || p.cur().ammo >= gun;
    if (tu.moved > 0.8) tu.done |= 1;
    if (tu.looked > 90) tu.done |= 2;                     // 4: hitMarker()
    if (inp.jump) tu.done |= 8;
    if (p.sliding) tu.done |= 16;
    if (inp.ads) tu.done |= 32;
    if (inp.reload || inp.slot >= 0) tu.done |= 64;
    if (inp.util) tu.done |= 128;
    if (tu.ok > 0 || (tu.done & (1 << step))) tu.ok += dt;                          // a tick shows for a moment that this was it
    var show = tu.ok < 0.4 && tu.t < LONGEST[step] && !this.ann && !this.banner && this.goT <= 0 && (step < 2 || p.lastHurtT > 2) && now - tu.foe[tu.at] > 0.5;
    if ((step === 2 || step === 5) && !gun) show = false;                           // nothing of that with a blade in hand
    if (step === 6 && !tu.kind && full && tu.ok <= 0) show = false;                 // it has reloaded by itself
    if (P.hasKeyboard && this.told) for (var i = 0; i < this.ears.length; i++) if (this.ears[i].kind !== 'step' && this.ears[i].kind !== 'shot') show = false;      // there the hint would lie on the words at the ring
    tu.a = M.clamp01(tu.a + (show ? dt / 0.18 : -dt / 0.12));
    if (show) tu.t += dt;
    if (tu.a > 0) return;
    if (tu.ok > 0 || tu.t >= LONGEST[step]) {
      tu.step = step < 7 ? step + 1 : 99; tu.t = tu.ok = tu.at = 0;
      tu.foe[0] = tu.foe[1] = now - 0.45;                                           // first see who stands there
    } else tu.at = now - tu.foe[0] > 0.5 || now - tu.foe[1] <= 0.5 ? 0 : 1;
    tu.kind = full ? 1 : 0;
  };

  /** Does a rival in sight stand where the hint lies, or where it could go instead? */
  HUD.prototype._standsIn = function (a) {
    var cam = this.m.cam, tu = this.tut, W = this.ui.W, H = this.ui.H, x, y0, y1, half, i, r;
    if (!cam.project(_p, a.x, a.y + a.h + 0.5, a.z)) return;
    x = _p[0] * W; y0 = _p[1] * H; y1 = cam.project(_p, a.x, a.y, a.z) ? _p[1] * H : H; half = (y1 - y0) * 0.3 + 6;
    for (i = 0; i < 2; i++) { r = tu.r[i]; if (r.w && x + half > r.x && x - half < r.x + r.w && y1 > r.y - 6 && y0 < r.y + r.h + 6) tu.foe[i] = this.time; }
  };

  HUD.prototype._tutorial = function () {
    var ui = this.ui, m = this.m, p = m.player, tu = this.tut, W = ui.W, kb = P.hasKeyboard, msg = this._lesson(), on = SAY.on, thumb = on === 'look' && !kb, s0 = this.slotR[0], s2 = this.slotR[2], r = tu.r[0], q = tu.r[1], x0 = ui.safeL + 10, x1 = W - ui.safeR - 10, n, i;
    if (msg !== tu.msg) {              // on a phone rather two short lines than one that reaches under the crosshair
      tu.msg = msg; tu.lines = ui.wrap(msg, 13.5, 1, kb ? 430 : (on === 'slips' ? 130 : W / 2 - x0 - (thumb ? 126 : 100)), true); tu.w = 0;
      for (i = 0; i < tu.lines.length; i++) tu.w = Math.max(tu.w, ui.measure(tu.lines[i], 13.5, 1));
    }
    n = tu.lines.length;
    // where the thumb has to go: above the stick, above the buttons, above the weapon slips; otherwise under the clock and the wind vane
    var w = tu.w + (thumb ? 86 : 60), h = 16 + 18 * n, top = m.shots && (m.shots.windX || m.shots.windZ) ? 72 : 50, low = s0.y - 36 - h - (p.overT > 0 ? 19 : 0) - (p.wade > 0.12 ? 19 : 0);
    r.w = q.w = w; r.h = q.h = h; r.x = q.x = W / 2 - w / 2; r.y = top; q.y = kb ? low : top;
    if (on === 'slips') {              // between the stick and the buttons
      i = this.btn.util; r.y = low; q.y = top;
      r.x = this.side > 0 ? Math.min(r.x, i.x - i.r - 8 - w) : Math.max(r.x, i.x + i.r + 8);
    }
    else if (!kb && on === 'stick') { r.x = M.clamp(this.homeX - w / 2, x0, x1 - w); r.y = this.homeY - HUD.STICK_R - 10 - h; }
    else if (!kb) { r.x = this.side > 0 ? x1 - w : x0; r.y = this.btn.jump.y - this.btn.jump.r - 10 - h; }
    if (tu.a <= 0) return;
    if (tu.at) r = q;
    q = this.hintR; q.x = r.x; q.y = r.y; q.w = w; q.h = h;

    var beat = 0.5 + 0.5 * Math.sin(this.time * 5), swing = Math.sin(this.time * 2.6), b = this.btn[on], y = r.y + h / 2, ok = tu.ok > 0;
    ui.alpha = tu.a;
    if (!ok && on === 'slips') { RING.a = 0.55 + 0.4 * beat; ui.rect(s0.x - 4, s0.y - 4, s2.x + s2.w - s0.x + 8, s0.h + 8, GOLD, RING); }
    else if (!ok && !kb && b) ui.circle(b.x, b.y, b.r + 4 + 2 * beat, GOLD, 0.55 + 0.4 * beat, 1.8);
    else if (!ok && !kb && on === 'stick' && this.stick.id === -1) {
      ui.circle(this.homeX, this.homeY, HUD.STICK_R, GOLD, 0.55 + 0.4 * beat, 1.6); ui.circle(this.homeX + swing * 24, this.homeY, 17, WHITE, 0.6, 0, 1);
    }
    ui.sheet(r.x, r.y, w, h, SHEET);
    ui.rect(r.x + 2.5, r.y + 2.5, w - 5, h - 5, C.leaf2, HAIR);
    if (thumb && !ok) {                // a fingertip that goes to and fro
      ui.icon('next', r.x + 13, y, 9, C.soft, 1, Math.PI); ui.icon('next', r.x + 57, y, 9, C.soft);
      ui.circle(r.x + 35 + swing * 10, y, 7.5, C.red, 0.92, 0, 1);
    } else ui.icon(ok ? 'check' : SAY.ic, r.x + (thumb ? 35 : 23), y, ok ? 17 : 22, C.red);
    for (i = 0; i < n; i++) ui.text(tu.lines[i], r.x + (thumb ? 70 : 42), y + (i - (n - 1) / 2) * 18, 13.5, C.ink, INK);
    ui.alpha = 1;
  };

  // texts: what can be switched in the middle of a duel, its setting, and whether the switch works the other way round
  // text, setting, setting the other way round; thumbs and mouse have their own two
  var SWITCHES = [['Auto-fire', 'autoFire'], ['Aim assist', 'aimAssist'], ['Reduce motion', 'motion', true], ['Mirror the controls', 'mirror'], ['Show where sounds come from', 'ears']];
  // texts: the same for a caught mouse
  var MOUSE = [['Auto-fire (mouse)', 'mouseAuto'], ['Aim assist (mouse)', 'mouseAssist'], SWITCHES[2], SWITCHES[4]];

  HUD.prototype._pause = function () {
    var ui = this.ui, m = this.m, W = ui.W, H = ui.H, s = m.settings, w = Math.min(540, W - ui.safeL - ui.safeR - 20), list = this.desk ? MOUSE : SWITCHES, h = list.length > 4 ? 340 : 300, x = W / 2 - w / 2, y = H / 2 - h / 2, p = 24, zh = T.lang === 'zh', before = JSON.stringify(s), was = s.btnScale, side = s.mirror;
    ui.rect(0, 0, W, H, 0x080504, { a: 0.74 });
    ui.sheet(x, y, w, h, {});
    ui.text(T('Paused'), W / 2, y + 27, 21, C.ink, { al: 'c', st: 2, ls: zh ? 6 : 1 });
    ui.text(m.trek && m.phase !== 'camp' ? T.of(['现在歇下，下次从这一程的开头接着走，气力少四分之一', 'Rest now and you start this stage again next time, with a quarter less health']) : T('Take your time. Every rival here is an AI.'), W / 2, y + 48, 11, C.soft, { al: 'c', st: 0, maxW: w - 40 });
    var ry = y + 68, cw = (w - p * 2 - 32) / 2, x2 = x + p + cw + 32, sl = Math.min(118, cw * 0.5), i, q, on, qx;
    ui.text(T('Look sensitivity'), x + p, ry + 11, 13.5, C.ink, { st: 1, maxW: cw - sl - 14 });
    s.sens = ui.slider('sens', x + p + cw - sl, ry, sl, s.sens);
    ui.text(T('Button size'), x2, ry + 11, 13.5, C.ink, { st: 1, maxW: cw - sl - 48 });
    HUD.sizeSlider(ui, s, x2 + cw - sl, ry, sl);
    for (i = 0; i < list.length; i++) {
      q = list[i]; qx = i % 2 ? x2 : x + p; if (i % 2 === 0) ry += list.length > 4 ? 41 : 44;
      ui.text(T(q[0]), qx, ry + 11, 13.5, C.ink, { st: 1, maxW: cw - 54 });
      on = ui.toggle(qx + cw - 44, ry, q[2] ? !s[q[1]] : s[q[1]]);
      s[q[1]] = q[2] ? !on : on;
    }
    if (s.btnScale !== was || s.mirror !== side) this.showT = 1.4; else if (this.showT > 0 && ui.ptr.down) this.showT = Math.max(this.showT, 0.6);
    if (JSON.stringify(s) !== before) this.unsaved = true;
    if (this.unsaved && !ui.ptr.down) { this.unsaved = false; m.g.saveSettings(); }      // once the finger has left the slider
    ry += 42;
    if (ui.button(x + p, ry, w - p * 2, 42, { label: m.trek ? T.of(['接着走', 'Go on']) : (m.yard ? T.of(['接着练', 'Go on']) : T('Back to the duel')), size: 17, ls: zh ? 2 : 0.3 })) m.setPaused(false);
    ry += 51;
    if (m.trek) {
      var hw = (w - p * 2 - 12) / 2;
      if (ui.ghost(x + p, ry, hw, 36, { label: T.of(['存好，改日再走', 'Save and rest']), size: 13.5, snd: 'back' })) { m.paused = false; m.finish(true); return; }
      if (ui.ghost(x + p + hw + 12, ry, hw, 36, { label: T.of(this.confirmLeave ? ['再按一次：就到这里', 'Tap again to end it here'] : ['结束这一趟', 'End this run']), tcol: this.confirmLeave ? 0xfcefd9 : C.rose, sel: this.confirmLeave, size: 13.5, snd: 'back' })) {
        if (this.confirmLeave) { m.paused = false; m.trek.giveUp(); return; }
        this.confirmLeave = true;
      }
    } else if (ui.ghost(x + p, ry, w - p * 2, 36, { label: m.yard ? T.of(['离开试弩场', 'Leave the yard']) : T(this.confirmLeave ? 'Tap again: leaving counts as a loss' : 'Leave the duel'), icon: 'exit', tcol: this.confirmLeave ? 0xfcefd9 : C.red, sel: this.confirmLeave, size: 13, snd: 'back' })) {
      if (this.confirmLeave || m.yard) { m.paused = false; m.finish(true); } else this.confirmLeave = true;
    }
    if (this.showT > 0) HUD.sample(ui, s, Math.min(1, this.showT / 0.4));
  };
};
