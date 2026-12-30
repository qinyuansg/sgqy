'use strict';
/**
 * The Crossing on the screen, mixed into HUD: the stop between two stages (three slabs with folds, or the roads that lie ahead),
 * the line at the top of a fight (nine stages, the task, the health of a warden), the title of a stage and what one hears of it
 * when it is over. The rules are in crossing.js and trek.js; nothing here changes the run except through trek.take() and trek.choose().
 */
var M = require('./math');
var D = require('./data');
var UI = require('./ui');
var C = require('./crossing');
var F = require('./folds');
var T = require('./i18n');
var Assets = require('./assets');
var Audio = require('./audio');

var COL = UI.COL, BONE = 0xf6ecd8, SAND = 0xdcb878, RED = 0xd2492f, STONE = 0x1a1410, DEEP = 0x0d0907;
var GUARD = 0.4;                                       // seconds in which a stop does not listen yet: the thumbs are still fighting
var GONE = 0.5;                                        // how long the chosen slab stays before things go on
var OL = { ol: 0.5 }, _p = [0, 0, 0];

function snd(name, vol, rate, other) { if (!Audio.has || Audio.has(name)) Audio.play(name, vol, rate || 1); else if (other) Audio.play(other, vol, rate || 1); }
function of(pair) { return T.of(pair); }
function zh() { return T.lang === 'zh'; }
function ease(t) { return M.easeOut(M.clamp01(t)); }

/** What a card says: { glyph, name, text, sub, col, dots: [was, now], gold, price, arm } */
function face(c, run) {
  var f, d, kind, w, best;
  if (c.none) return { glyph: '', name: of(['空手而行', 'Walk on']), text: of(['什么也不答应', 'Promise nothing']), sub: '', col: 0x8f8069 };
  if (c.arm) {
    w = D.WEAPONS[c.arm]; best = w.slot;
    return { arm: c.arm, glyph: '', name: T(w.name), text: of(['伤害 +18%，用到这一趟结束', '18% more damage, yours until the end of the run']), sub: T(best === 'primary' ? 'Primary' : (best === 'secondary' ? 'Secondary' : 'Melee')), col: SAND };
  }
  f = F.get(c.id); kind = F.PACTS[c.id] ? 'pact' : (F.DUOS[c.id] ? 'duo' : 'fold');
  if (kind === 'pact') return { glyph: f.glyph, name: of(f.name), text: of(f.text), price: of(f.price), sub: of(C.REWARDS.pact.name), col: RED };
  if (kind === 'duo') { d = F.SCHOOLS[f.of[0]]; w = F.SCHOOLS[f.of[1]]; return { glyph: d.glyph, glyph2: w.glyph, col2: w.col, name: of(f.name), text: of(f.text), sub: of(['合折', 'Joint fold']), col: d.col, gold: true }; }
  d = F.SCHOOLS[f.school];
  return { glyph: d.glyph, name: of(f.name), text: F.say(c.id, c.lv, T.of), was: c.was && f.v ? String(F.val(c.id, c.was)) : '', sub: of(d.name), col: d.col, dots: [c.was || 0, c.lv], gold: c.gold };
}

/** What a road says. */
function way(r) {
  var k = C.KINDS[r.kind], p = C.REWARDS[r.reward], s = r.reward === 'fold' ? F.SCHOOLS[r.school] : null, w = r.kind === 'warden' ? D.STORY[r.who] : null, o = r.omen ? C.OMENS[r.omen] : null;
  return {
    glyph: k.glyph, name: w ? T(w.warden) : of(k.name), title: w ? T(w.title) : '', text: of(w ? C.WARDEN[r.who].does : k.text), omen: w ? null : o,
    pay: s ? s.glyph : p.glyph, payName: s ? of(s.name) + (zh() ? '之' : ' ') + of(p.name) : (r.reward === 'pact' ? of(['立一个契', 'A pact']) : of(p.name)), col: s ? s.col : (r.reward === 'pact' ? RED : SAND)
  };
}

module.exports = function (HUD) {

  /* ------------------------------------------------------- called by trek.js */

  HUD.prototype.camp = function () { this.stop = { t: 0, pick: -1, gone: 0, step: '', seen: this.m.time }; this.roundMsg = null; this.done = null; this.title = null; };
  HUD.prototype.stage = function () { this.title = { t: 0 }; this.stop = null; this.done = null; };
  HUD.prototype.cleared = function (sum) { this.done = { t: 0, won: true, sum: sum, tr: this.m.trek }; };
  HUD.prototype.fallenHere = function () { this.done = { t: 0, won: false, sum: null, tr: this.m.trek }; };
  HUD.prototype.chapter = function (k, n) { this.note = { t: 0, len: 1.9, text: of(['第 ' + T.num(k) + ' 章', 'Chapter ' + k]), sub: '', col: RED }; void n; };
  HUD.prototype.refolded = function (left) { this.note = { t: 0, len: 2.2, text: of(['重折', 'Refolded']), sub: left ? of(['还能再折 ' + left + ' 次', left + ' left']) : of(['这是最后一次', 'That was the last one']), col: BONE }; };
  HUD.prototype.lostCranes = function () { this.note = { t: 0, len: 2.2, text: of(['鹤被他抢走了', 'He has the cranes']), sub: of(['折起他，或者撑下去', 'Fold him to go on']), col: RED }; };
  /** Something comes over the court: its name, and what it means. On the Crossing the title of the stage has already said so. */
  HUD.prototype.omen = function (id) {
    var o = C.OMENS[id];
    if (!o || (this.title && this.title.t < 2.2)) return;
    this.note = { t: 0, len: 2.8, text: of(o.name), sub: of(o.text), col: BONE };
  };
  HUD.prototype.blocked = function () { this.blockT = 0.35; };

  HUD.prototype._runUpdate = function (dt) {
    var m = this.m, s = this.stop, tr = m.trek;
    if (this.title) { this.title.t += dt; if (this.title.t > 3.2) this.title = null; }
    if (this.done) this.done.t += dt;
    if (this.blockT > 0) this.blockT -= dt;
    if (!s) return;
    s.t += dt;
    if (s.pick < 0) return;
    s.gone += dt;
    if (s.gone < GONE) return;
    var i = s.pick, road = tr.run.step === 'road';
    s.pick = -1; s.gone = 0; s.t = 0; s.step = '';
    if (road) tr.choose(i); else tr.take(i);
  };

  /* -------------------------------------------------------------- the stop */

  /** The nine stages as upright stones; the one in front stands in the light, the wardens' are taller. */
  HUD.prototype._stones = function (cx, y, k, a, stage) {
    var ui = this.ui, i, w = 17 * k, x = cx - w * 4, h, dark = ui.alpha * a * 0.5;
    for (i = 1; i <= C.STAGES; i++) {
      h = (i % C.ACT === 0 ? 13 : 8) * k;
      ui.rect(x + (i - 1) * w - 2.3 * k, y - h / 2 - 1, 4.6 * k, h + 2, 0x0a0605, { a: dark, r: 1 });
      ui.rect(x + (i - 1) * w - 1.4 * k, y - h / 2, 2.8 * k, h, i < stage ? SAND : (i === stage ? RED : BONE), { a: a * (i < stage ? 0.9 : (i === stage ? 1 : 0.42)) });
      if (i === stage) ui.rect(x + (i - 1) * w - 5 * k, y + h / 2 + 3.4 * k, 10 * k, 1.2 * k, RED, { a: a });
    }
  };

  /** One slab. e: 0 .. 1 how far it has risen, lit: a finger rests on it. */
  HUD.prototype._slab = function (x, y, w, h, col, e, lit, gold, a) {
    var ui = this.ui;
    y += (1 - e) * 26 - (lit ? 3 : 0);
    ui.alpha = a * e;
    ui.rect(x, y + 8, w, h, 0x050302, { a: 0.5, soft: 18, r: 3 });
    ui.rect(x, y, w, h, lit ? 0x33271d : 0x211913, { a: 0.93, a2: 0.86, c2: DEEP, r: 1 });
    // light from above falls on the upper edge and a little way down the face
    ui.fade(x, y, w, 1.1, gold ? 0xffdf9a : 0xf3dfba, gold ? 1 : 0.62, gold ? 0.35 : 0.06);
    ui.rect(x, y + 1, w, h * 0.42, gold ? 0xe8b45c : 0xf0dcb8, { a: gold ? 0.13 : 0.055, a2: 0 });
    ui.rect(x + w / 2 - 13, y + h - 1.6, 26, 1.6, col, { a: 0.9 });
    return y;
  };

  HUD.prototype._stopScreen = function () {
    var ui = this.ui, m = this.m, tr = m.trek, run = tr.run, s = this.stop, W = ui.W, H = ui.H, road = run.step === 'road', list = road ? run.roads : run.cards, i, n, self = this;
    if (!s) return;
    var a = M.clamp01(s.t / 0.35), out = s.pick >= 0 ? 1 - M.clamp01(s.gone / 0.3) : 1;
    ui.alpha = 1;
    ui.rect(0, 0, W, H, DEEP, { a: 0.34 });
    ui.rect(0, 0, W, H * 0.34, DEEP, { a: 0.72, a2: 0 }); ui.rect(0, H * 0.55, W, H * 0.45 + 1, DEEP, { a: 0, a2: 0.86 });
    if (!list) return;
    if (s.step !== run.step + run.stage + (run.cards ? run.cards.length + ':' + (run.cards[0].id || '') : '')) {
      s.step = run.step + run.stage + (run.cards ? run.cards.length + ':' + (run.cards[0].id || '') : ''); s.t = 0; a = 0;
      snd('fold_offer', 0.6, 1, 'card');
    }

    // above: how far, how well, what for
    var L = ui.safeL + 24, R = W - ui.safeR - 24, top = 30;
    this._stones(W / 2, top - 4, 1, a, road ? run.stage + 1 : (run.gift ? 1 : run.stage + 1 > C.STAGES ? C.STAGES : run.stage + (run.gift ? 0 : 1)));
    ui.alpha = a;
    var full = C.limit(run), hp = Math.min(full, Math.max(0, run.hp > 0 ? run.hp : full));
    ui.text(of(['气力', 'Health']), L, top - 12, 10.5, COL.dim, { st: 1, ls: zh() ? 2 : 0, sh: 0.6 });
    ui.text(String(hp), L, top + 5, 19, hp < full * 0.35 ? COL.rose : BONE, { st: 2, sh: 0.6 });
    ui.text('/ ' + full, L + ui.measure(String(hp), 19, 2) + 5, top + 7, 11, COL.dim, { st: 1, sh: 0.6 });
    for (i = 0; i < run.refolds; i++) ui.icon('crane', L + 82 + i * 17, top + 4, 15, SAND, a, 0, OL);
    ui.text(of(['得分', 'Score']), (ui.capsule ? ui.capsule.l - 14 : R), top - 12, 10.5, COL.dim, { al: 'r', st: 1, ls: zh() ? 2 : 0, sh: 0.6 });
    ui.text(UI.fmt(run.score), (ui.capsule ? ui.capsule.l - 14 : R), top + 5, 19, BONE, { al: 'r', st: 2, sh: 0.6 });

    var act = Math.floor((run.stage + (road ? 0 : -1)) / C.ACT), title = road ? of(run.roads[0].kind === 'warden' ? ['谁在关前', 'Who waits at the gate'] : ['前路', 'The way ahead']) :
      (run.gift ? of(['临别一折', 'A parting fold']) : of(run.cards[0].arm ? ['借一件兵器', 'Borrow a weapon'] : (run.at.reward === 'pact' && F.PACTS[run.cards[0].id] ? ['立一个契', 'Make a pact'] : ['选一道折法', 'Choose a fold'])));
    void act;
    n = list.length;
    var gap = Math.min(22, W * 0.022), h = Math.min(228, H - 134), w = Math.min(road ? 196 : 184, (R - L - gap * (n - 1)) / n), x0 = W / 2 - (w * n + gap * (n - 1)) / 2, y0 = H / 2 - h / 2 + 12;
    ui.text(title, W / 2, y0 - 22, 17, BONE, { al: 'c', st: 2, ls: zh() ? 7 : 1.2, sh: 0.7 });

    for (i = 0; i < n; i++) (function (i) {
      var x = x0 + i * (w + gap), e = ease((s.t - 0.06 - i * 0.09) / 0.42), picked = s.pick === i, live = s.pick < 0 && s.t > GUARD, held = live && ui.held(x, y0, w, h), al = picked ? 1 - M.clamp01((s.gone - 0.28) / 0.2) : out, y;
      if (e <= 0 || al <= 0) return;
      if (road) y = self._road(way(run.roads[i]), x, y0 - (picked ? ease(s.gone / 0.25) * 8 : 0), w, h, e, held || picked, al);
      else y = self._card(face(run.cards[i], run), x, y0 - (picked ? ease(s.gone / 0.25) * 8 : 0), w, h, e, held || picked, al);
      void y;
      if (live && ui.tapped(x, y0 - 6, w, h + 12, true)) {
        s.pick = i; s.gone = 0;
        snd(road ? 'road_step' : (run.cards[i].lv > 1 ? 'fold_level' : 'fold_pick'), 0.85, 1, road ? 'back' : 'claim');
        if (!road && !run.cards[i].none && Audio.sting) Audio.sting('boon');
        m.buzz('light');
      }
    })(i);

    // below: what one carries, and the way to stop for today
    ui.alpha = a * out;
    this._belt(L + (zh() ? 112 : 132), H - 25, R - L - (zh() ? 112 : 132));
    if (ui.ghost(L - 6, H - 42, zh() ? 104 : 124, 32, { label: of(['改日再走', 'Rest for today']), size: 12.5, dk: 1, snd: 'back' }) && s.pick < 0 && s.t > GUARD) m.finish(true);
    ui.alpha = 1;
  };

  HUD.prototype._card = function (f, x, y0, w, h, e, lit, a) {
    var ui = this.ui, y = this._slab(x, y0, w, h, f.col, e, lit, f.gold, a), cx = x + w / 2, i, g = Math.min(62, h * 0.27), gy = y + h * 0.24, ty = y + h * 0.475, lines, size = zh() ? 12.5 : 11.5;
    if (f.sub) ui.text(f.sub, x + 13, y + 17, 10.5, COL.dim, { st: 1, ls: zh() ? 1.5 : 0.2 });
    if (f.arm) Assets.drawIcon(ui, f.arm, cx - w * 0.36, gy - w * 0.18, w * 0.72, 0xffffff, 1);
    else if (f.glyph2) { ui.text(f.glyph, cx - g * 0.46, gy, g * 0.82, f.col, { al: 'c', st: 3 }); ui.text(f.glyph2, cx + g * 0.46, gy + g * 0.08, g * 0.82, f.col2, { al: 'c', st: 3 }); }
    else if (f.glyph) ui.text(f.glyph, cx, gy, g, f.col, { al: 'c', st: 3 });
    else ui.icon('road', cx, gy, g * 0.7, f.col);
    if (f.dots) for (i = 0; i < 3; i++) {
      // three steps down into the fold: those one has, and those this card adds
      var dx = x + w - 14 - (2 - i) * 9, on = i < f.dots[0], add = i >= f.dots[0] && i < f.dots[1];
      ui.rect(dx - 3, y + 14 + (2 - i) * 0, 6, 6, on ? SAND : (add ? RED : BONE), { a: on || add ? 1 : 0.18, r: 3 });
    }
    ui.text(f.name, cx, ty, zh() ? 20 : 17, BONE, { al: 'c', st: 2, ls: zh() ? 4 : 0.3, maxW: w - 20 });
    lines = ui.wrap(f.text, size, 0, w - 28, true);
    for (i = 0; i < lines.length; i++) ui.text(lines[i], cx, ty + 24 + i * (size + 4.5), size, 0xd9cbb0, { al: 'c', st: 0 });
    if (f.price) {
      ui.fade(x + 20, y + h - 47, (w - 40) / 2, 0.8, RED, 0, 0.8); ui.fade(cx, y + h - 47, (w - 40) / 2, 0.8, RED, 0.8, 0);
      lines = ui.wrap(f.price, size, 0, w - 26, true);
      for (i = 0; i < lines.length; i++) ui.text(lines[i], cx, y + h - 32 + (i - (lines.length - 1) / 2) * 14, size, COL.rose, { al: 'c', st: 0 });
    } else if (f.was) ui.text(of(['原先是 ' + f.was, 'was ' + f.was]), cx, y + h - 20, 10.5, COL.mute, { al: 'c', st: 0 });
    ui.alpha = 1;
    return y;
  };

  HUD.prototype._road = function (r, x, y0, w, h, e, lit, a) {
    var ui = this.ui, y = this._slab(x, y0, w, h, r.col, e, lit, false, a), cx = x + w / 2, g = Math.min(64, h * 0.29), ty = y + h * 0.475, lines, i, size = zh() ? 12 : 11.5, py;
    if (r.title) ui.text(r.title, x + 13, y + 17, 10.5, COL.dim, { st: 1, ls: zh() ? 1.5 : 0.2, maxW: w * 0.55 });
    ui.text(r.glyph, cx, y + h * 0.235, g, BONE, { al: 'c', st: 3 });
    if (r.omen) {
      // the omen hangs over the road at the upper right
      ui.circle(x + w - 21, y + 21, 12, RED, 0.9, 1);
      ui.text(r.omen.glyph, x + w - 21, y + 21, 12.5, COL.rose, { al: 'c', st: 2 });
    }
    ui.text(r.name, cx, ty, zh() ? 19 : 16.5, BONE, { al: 'c', st: 2, ls: zh() ? 4 : 0.3, maxW: w - 20 });
    lines = ui.wrap(r.omen ? of(r.omen.text) : r.text, size, 0, w - 26, true);
    for (i = 0; i < lines.length; i++) ui.text(lines[i], cx, ty + 23 + i * (size + 4), size, r.omen ? COL.rose : 0xcdbd9f, { al: 'c', st: 0 });
    py = y + h - 25;
    ui.fade(x + 16, py - 19, (w - 32) / 2, 0.8, 0xf3dfba, 0, 0.35); ui.fade(cx, py - 19, (w - 32) / 2, 0.8, 0xf3dfba, 0.35, 0);
    var tw = ui.measure(r.payName, 13, 2) + 26;
    ui.text(r.pay, cx - tw / 2 + 9, py, 17, r.col, { al: 'c', st: 3 });
    ui.text(r.payName, cx - tw / 2 + 24, py, 13, r.col, { st: 2, maxW: w - 44 });
    ui.alpha = 1;
    return y;
  };

  /** Everything one has learnt so far, as a quiet row of signs. */
  HUD.prototype._belt = function (x, y, w) {
    var ui = this.ui, run = this.m.trek.run, id, f, ids = [], step, i, k, s;
    for (id in run.lv) if (F.get(id)) ids.push(id);
    if (!ids.length) return;
    step = Math.min(zh() ? 62 : 92, w / ids.length);
    x += w - step * ids.length;
    for (i = 0; i < ids.length; i++) {
      id = ids[i]; f = F.get(id); s = f.school ? F.SCHOOLS[f.school].col : (f.of ? F.SCHOOLS[f.of[0]].col : RED);
      ui.text(of(f.name), x + (i + 0.5) * step, y - 3, zh() ? 12 : 10.5, s, { al: 'c', st: 2, maxW: step - 6, sh: 0.6 });
      for (k = 0; f.v && k < 3; k++) ui.rect(x + (i + 0.5) * step - 9 + k * 7, y + 8, 4, 1.6, k < run.lv[id] ? s : BONE, { a: k < run.lv[id] ? 0.95 : 0.2 });
    }
  };

  /* --------------------------------------------------------------- the fight */

  /** In place of the score of a duel: the stones, the task, the warden. */
  HUD.prototype._runBoard = function () {
    var ui = this.ui, m = this.m, tr = m.trek, run = tr.run, cx = ui.W / 2, t = tr.task(), b = tr.boss, y = 15, s = '', f, i, n, w;
    ui.rect(cx - 190, -20, 380, 74, 0x0a0605, { a: 0.4, soft: 34, r: 30 });
    this._stones(cx, y, 0.95, 1, run.stage);
    if (this.title && this.title.t < 1.9 && tr.kind !== 'warden') return;               // the title says it larger
    if (tr.kind === 'warden' && b) {
      n = tr.spec.chapters; w = 236; f = M.clamp01(b.hp / b.maxHp);
      this.bossLag = this.bossLag === undefined || this.bossLag < f ? f : M.damp(this.bossLag, f, 2.4, 1 / 60);
      ui.text(T.who(b.name), cx, y + 21, zh() ? 14 : 13, BONE, { al: 'c', st: 2, ls: zh() ? 4 : 0.6, ol: 0.4 });
      ui.rect(cx - w / 2, y + 32, w, 3, BONE, { a: 0.2 });
      ui.rect(cx - w / 2, y + 32, w * this.bossLag, 3, BONE, { a: 0.6 });
      ui.rect(cx - w / 2, y + 32, w * f, 3, b.guardT > 0 ? BONE : RED);
      for (i = 1; i < n; i++) ui.rect(cx - w / 2 + w * i / n - 0.8, y + 30, 1.6, 7, 0x0a0605);
      return;
    }
    if (tr.kind === 'vigil' && t) s = of(['守灯  ', 'Vigil  ']) + t.n + ' / ' + t.of;
    else if (tr.kind === 'flock' && t) s = of(['金鹤  ', 'Cranes  ']) + t.n + ' / 3' + (t.them ? of(['   他  ', '   He  ']) + t.them : '');
    else if (tr.kind === 'host' && t) s = of(['纸兵  ', 'Host  ']) + Math.max(0, t.of - t.n);
    else s = of(C.KINDS[tr.kind].name);
    ui.text(s, cx, y + 21, 13.5, tr.kind === 'vigil' && t && !t.on ? COL.rose : BONE, { al: 'c', st: 2, ls: zh() ? 1.5 : 0.3, ol: 0.45 });
    if (t && tr.kind !== 'host') { ui.rect(cx - 60, y + 32, 120, 2, BONE, { a: 0.2 }); ui.rect(cx - 60, y + 32, 120 * M.clamp01(tr.kind === 'vigil' ? tr.lamp.t / tr.lamp.need : t.n / 3), 2, SAND); }
  };

  /** A line in the upper middle: a chapter, a refolding, an omen. The call-out of the crane goes first. */
  HUD.prototype._note = function () {
    var ui = this.ui, m = this.m, W = ui.W, H = ui.H, n = this.note;
    if (!n || m.phase !== 'live' || (this.ann && this.ann.t < this.ann.len)) return;
    ui.alpha = M.clamp01(n.t / 0.12) * M.clamp01((n.len - n.t) / 0.5);
    ui.rect(W / 2 - 200, H * 0.27 - 30, 400, 66, 0x0a0605, { a: 0.4, soft: 34, r: 30 });
    ui.text(n.text, W / 2, H * 0.27, zh() ? 30 : 25, n.col, { al: 'c', st: 2, ls: zh() ? 10 : 1.4, sh: 0.7, sc: M.lerp(1.18, 1, ease(n.t / 0.25)) });
    if (n.sub) ui.text(n.sub, W / 2, H * 0.27 + 27, 12, 0xe2d3b6, { al: 'c', st: 1, sh: 0.7 });
    ui.alpha = 1;
  };

  /** Title of a stage while the countdown runs, and a moment into it. */
  HUD.prototype._runTitle = function () {
    var ui = this.ui, m = this.m, tr = m.trek, run = tr.run, t = this.title, W = ui.W, H = ui.H, k, a, w, o, size;
    if (t) {
      k = C.KINDS[tr.kind]; w = tr.kind === 'warden' ? D.STORY[run.at.who] : null; o = run.at.omen ? C.OMENS[run.at.omen] : null;
      a = M.clamp01(t.t / 0.2) * M.clamp01((2.1 - t.t) / 0.5);
      if (a > 0) {
        ui.alpha = a; size = zh() ? 38 : 30;
        ui.rect(W / 2 - 250, H * 0.27 - 46, 500, 100, 0x0a0605, { a: 0.42, soft: 40, r: 40 });
        ui.text(of(['第 ' + T.num(run.stage) + ' 程', 'Stage ' + run.stage]) + (o ? '   ' + of(o.name) : ''), W / 2, H * 0.27 - 32, 12.5, o ? COL.rose : SAND, { al: 'c', st: 1, ls: zh() ? 3 : 0.6, sh: 0.6 });
        ui.text(w ? T(w.warden) : of(k.name), W / 2, H * 0.27, size, BONE, { al: 'c', st: 2, ls: (zh() ? 14 : 2) * M.lerp(1.5, 1, ease(t.t / 0.7)), sh: 0.7 });
        ui.text(w ? T(w.title) : of(k.text), W / 2, H * 0.27 + 32, 12.5, 0xe2d3b6, { al: 'c', st: 1, sh: 0.7 });
        ui.alpha = 1;
      }
    }
    this._note();
    var d = this.done;
    if (d && m.phase === 'roundEnd') {
      a = M.clamp01(d.t / 0.18); k = ease(d.t / 0.55);
      ui.alpha = a;
      ui.rect(0, H * 0.27 - 62, W, 130, 0x0a0605, { a: 0.5, soft: 40 });
      ui.fade(W / 2 - 170 * k, H * 0.27 + 33, 170 * k, 1, d.won ? SAND : RED, 0, 0.9); ui.fade(W / 2, H * 0.27 + 33, 170 * k, 1, d.won ? SAND : RED, 0.9, 0);
      ui.text(d.won ? of(tr.kind === 'warden' ? ['过关', 'The gate is open'] : ['过', 'Passed']) : of(['折于此处', 'Folded here']), W / 2, H * 0.27 - 4, d.won ? (zh() ? 46 : 32) : (zh() ? 38 : 32), d.won ? BONE : COL.rose, { al: 'c', st: 2, ls: zh() ? 16 : 2, sh: 0.7, sc: M.lerp(1.3, 1, k) });
      if (d.won && d.sum) ui.text(d.sum.time.toFixed(1) + of([' 秒', ' s']) + (d.sum.clean ? '   ·   ' + T('Not a Crease') : ''), W / 2, H * 0.27 + 50, 12.5, 0xe2d3b6, { al: 'c', st: 1, sh: 0.6 });
      else if (!d.won) ui.text(of(['第 ' + T.num(run.stage) + ' 程', 'Stage ' + run.stage]), W / 2, H * 0.27 + 50, 12.5, 0xe2d3b6, { al: 'c', st: 1, sh: 0.6 });
      ui.alpha = 1;
    }
  };

  /** Where the lamp is, when it is out of sight or far. */
  HUD.prototype._runPointer = function () {
    var ui = this.ui, m = this.m, l = m.trek.lamp, p = m.player, W = ui.W, H = ui.H, x, y, side = 0, vis;
    if (!l || l.on || m.phase !== 'live') return;
    vis = m.cam.project(_p, l.x, l.y + 2.1, l.z); x = _p[0] * W; y = _p[1] * H;
    if (!vis) { side = M.angleDiff(p.yaw, M.yawTo(l.x - p.x, l.z - p.z)) > 0 ? -1 : 1; x = side < 0 ? 0 : W; y = H * 0.42; }
    var lx = ui.safeL + 60, rx = W - ui.safeR - 60;
    if (x < lx) { x = lx; side = -1; } else if (x > rx) { x = rx; side = 1; }
    y = M.clamp(y, 74, H - 150);
    ui.circle(x, y, 15, 0x0a0605, 0.5, 0, 2); ui.circle(x, y, 14, SAND, 0.75 + 0.2 * Math.sin(this.time * 6), 1.2);
    ui.text('灯', x, y, 14, SAND, { al: 'c', st: 2 });
    if (side) ui.icon('next', x + side * 21, y, 10, SAND, 0.9, side < 0 ? Math.PI : 0, OL);
  };

  /** The opening of a court on the Crossing: its name, wide and quiet. */
  HUD.prototype._runIntro = function () {
    var ui = this.ui, m = this.m, W = ui.W, H = ui.H, t = m.introT, map = D.MAPS[m.mapId], run = m.trek.run, act = Math.floor((run.stage - 1) / C.ACT) + 1, a = M.clamp01(t / 0.45) * M.clamp01((m.introLen - t) / 0.35), k = ease(t / 1.6);
    this._letterbox(M.easeOut(t / 0.5));
    ui.rect(0, H * 0.3, W, H * 0.7 + 1, 0x0a0605, { a: 0, a2: 0.72 });
    ui.alpha = a;
    ui.text(of(['远行   第 ' + T.num(act) + ' 段', 'The Crossing   part ' + act]), W / 2, H * 0.5 - 40, 12.5, SAND, { al: 'c', st: 1, ls: zh() ? 3 : 0.8, sh: 0.6 });
    ui.text(T(map.name), W / 2, H * 0.5, zh() ? 50 : 38, BONE, { al: 'c', st: 2, ls: (zh() ? 22 : 4) * M.lerp(1.35, 1, k), sh: 0.7 });
    ui.text(T.of(map.desc), W / 2, H * 0.5 + 42, 13, 0xe2d3b6, { al: 'c', st: 1, sh: 0.7, maxW: W - 120 });
    ui.alpha = 1;
    ui.text(T('Tap to skip'), W - ui.safeR - 22, H - 15, 11, BONE, { al: 'r', st: 1, a: 0.7 });
  };
};
