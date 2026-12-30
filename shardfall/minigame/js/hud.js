'use strict';
/**
 * In-match HUD: multi-touch controls (floating move stick, drag-to-look, action buttons), keyboard + mouse for the
 * PC client, and every on-screen readout during a match. The look is ink and thin gold on a faint dark wash, so it
 * stays quiet and still reads on snow and at night. hud2.js holds the full-screen moments (intro, banners, pause).
 *
 * This file runs every frame of a match: option objects are kept at module level instead of being created per call.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var Assets = require('./assets');
var T = require('./i18n');

var C = UI.COL;
var STICK_R = 50;
var WASH = 0x0c0806, WHITE = 0xf8efdd, GOLD = 0xe6c283, HOT = 0xff7a55;
var _p = [0, 0, 0];

/** Text options: alignment, style, outline, alpha, scale, letter spacing, greatest width. The object is shared. */
var _t = { al: 'l', st: 1, ol: 0, a: 1, sc: 0, ls: 0, maxW: 0 };
function tx(al, st, ol, a, sc, ls, maxW) {
  _t.al = al; _t.st = st; _t.ol = ol; _t.a = a === undefined ? 1 : a; _t.sc = sc || 0; _t.ls = ls || 0; _t.maxW = maxW || 0;
  return _t;
}
var OL = { ol: 0.5 };                 // icons over the 3D view
var _w = { r: 9, soft: 5, a: 1 };     // plain dark wash
var _a = { a: 1 }, LINE = { a: 0.6, r: 1 };      // a tint over the whole view; the ground of the two health lines

var ICON_OF = { frag: 'orb', stun: 'bell', medi: 'gourd', dash: 'echo' };

function HUD(match, ui) {
  this.m = match;
  this.ui = ui;
  this.inp = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, crouch: false, reload: false, slot: -1, util: false, pause: false, skip: false };
  this.touches = {};
  this.stick = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
  this.fireHeld = this.fireTap = false;
  this.crouchOn = false;
  this.adsOn = false;
  this.wasSliding = false;
  this.wasLocked = false;
  this.clicked = false; // the left mouse button was down in the last frame
  this.early = false;   // a tap came before the opening may be skipped
  this.lastSlot = 0;
  this.btn = {};
  this.slotR = [];
  this.pauseR = { x: 0, y: 0, w: 34, h: 34 };
  this.pressT = {};

  this.hit = { t: 0, head: false, kill: false, big: 0 };
  this.flashCol = 0xffffff; this.flashA = 0;
  this.hurts = [];
  this.ears = [];       // sounds of rivals outside the picture, see ears.js
  this.helpA = 0;       // how clearly the help with aiming shows itself
  this.told = match.learner;                  // the first matches: signs say what they mean
  this.slips = 0;       // taps that just missed a button
  this.lockT = 0;       // when he asked for the mouse to be caught; not every window allows it
  this.coverT = 0;      // his last shot ended on what the rival stands behind
  this.mercyT = 0;      // the ward for whoever lost two rounds running is being announced
  this.desk = false;    // a mouse was at work last: the pause sheet shows its switches
  this.hurtA = 0;
  this.nums = [];
  this.banner = null;
  this.medalQ = [];     // honours waiting on screen
  this.ann = null;      // big event call-out: the Golden Crane and who caught it
  this.cranes = 0;      // cranes announced in this match
  this.folds = [];      // when the player folded his latest rivals
  this.goT = 0;
  this.roundMsg = null;
  this.death = null;
  this.victory = null;
  this.hpShown = D.MAX_HP; this.hpLag = D.MAX_HP;
  this.showT = 0;       // how long the pause sheet still shows the controls after their side or size has changed
  // hints of the first match, see _learn() in hud2.js. step: which one (99 = all given; the rules of the warm-up read this), t: seconds on screen,
  // ok: seconds since it was followed, done: what the player has done so far (bits), kind: which of two wordings, a: how far it has faded in,
  // at: in which of its two places r it lies, foe: when a rival stood in them last
  this.tut = { step: match.firstMatch ? 0 : 99, t: 0, ok: 0, done: 0, kind: 0, a: 0, moved: 0, looked: 0, msg: '', lines: null, w: 0, at: 0, r: [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }], foe: [-9, -9] };
  this.hintR = { x: 0, y: 0, w: 0, h: 0 };    // the hint on screen, w = 0: none
  this.wadeT = 0; this.echoMax = 2.4;
  this.drops = {};      // weapon id -> how far below the sights a shot lands at long range (radians)
  this.confirmLeave = false;
  this.time = 0;
  this._layout();
}

/* ------------------------------------------------------------------ layout */

function place(b, key, x, y, r, icon) {
  var o = b[key] || (b[key] = { x: 0, y: 0, r: 0, icon: icon });
  o.x = x; o.y = y; o.r = r;
}

/**
 * Where every control lies. Only this function knows the settings `mirror` (stick right, buttons left) and `btnScale` (size of the
 * buttons, 0.85 to 1.2); what is drawn, what a finger hits and where the hints point all follow it.
 * Clock, pause button, health and weapon slips stay in their places.
 */
HUD.prototype._layout = function () {
  var ui = this.ui, W = ui.W, H = ui.H, s = this.m.settings, sb = Math.min(ui.safeB, 12), b = this.btn;
  var d = this.side = s.mirror ? -1 : 1, edge = d > 0 ? W - ui.safeR : ui.safeL, cw = W < 740 ? 54 : 60, gap = 6, x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = H - sb - 44;
  var room = Math.abs(edge - W / 2) - (W / 2 - x0);                 // from the edge to the weapon slips; the slide button has to fit in there
  var k = Math.min(M.clamp(s.btnScale || 1, 0.85, 1.2), (room - 6) / 180), fx = edge - d * 86 * k, fy = H - sb - 92 * k;
  place(b, 'fire', fx, fy, 38 * k, 'fire');
  place(b, 'jump', fx + d * 46 * k, fy - 80 * k, 27 * k, 'jump');
  place(b, 'reload', fx - d * 18 * k, fy - 86 * k, 21 * k, 'reload');
  place(b, 'ads', fx - d * 74 * k, fy - 36 * k, 25 * k, 'aim');
  place(b, 'crouch', fx - d * 70 * k, fy + 38 * k, 24 * k, 'slide');
  if (W < 740 || room < 244 * k + 10) place(b, 'util', fx - d * 130 * k, Math.min(fy - 12 * k, y0 - 30 - 23 * k), 23 * k, 'orb'); else place(b, 'util', fx - d * 134 * k, fy + 34 * k, 24 * k, 'orb');   // narrow phones: clear of the ammo read-out
  this.homeX = d > 0 ? ui.safeL + 92 : W - ui.safeR - 92; this.homeY = H - 96;       // where the stick waits
  this.pauseR.x = ui.safeL + 10; this.pauseR.y = 8;
  for (var i = 0; i < 3; i++) {
    var r = this.slotR[i] || (this.slotR[i] = { x: 0, y: 0, w: 0, h: 36 });
    r.x = x0 + i * (cw + gap); r.y = y0; r.w = cw;
  }
};

HUD.prototype._hit = function (x, y) {
  var pr = this.pauseR;
  if (x >= pr.x - 6 && x <= pr.x + pr.w + 6 && y >= pr.y - 6 && y <= pr.y + pr.h + 6) return 'pause';
  for (var i = 0; i < 3; i++) { var s = this.slotR[i]; if (x >= s.x - 2 && x <= s.x + s.w + 2 && y >= s.y - 4 && y <= s.y + s.h + 8) return 'slot' + i; }
  var best = null, bd = 1e9;
  for (var k in this.btn) {
    var b = this.btn[k], dx = x - b.x, dy = y - b.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < b.r + 9 && d - b.r < bd) { bd = d - b.r; best = k; }
  }
  return best;
};

/** Just past the edge of a button: most likely meant for it. Only counted, for the record of trials. */
HUD.prototype._beside = function (x, y) {
  for (var k in this.btn) { var b = this.btn[k], dx = x - b.x, dy = y - b.y, d = Math.sqrt(dx * dx + dy * dy) - b.r; if (d >= 9 && d < 20) return true; }
  return false;
};

HUD.prototype.releaseAll = function () {
  this.ui.letGo();
  this.touches = {};
  this.stick.id = -1; this.stick.dx = 0; this.stick.dy = 0;
  this.fireHeld = this.fireTap = false;
  this.confirmLeave = false;              // a new pause asks anew
};

/* ------------------------------------------------------------------- input */

/** A finger on open ground: the first one on the side of the stick is the stick, every other one turns the view. */
HUD.prototype._free = function (id, x, y) {
  var ui = this.ui, st = this.stick, W = ui.W, left = this.side > 0;
  if ((left ? x : W - x) >= W * 0.4 || st.id !== -1) return 'look';
  st.id = id;
  st.ox = left ? M.clamp(x, ui.safeL + 46, W * 0.4) : M.clamp(x, W * 0.6, W - ui.safeR - 46); st.oy = M.clamp(y, 70, ui.H - 46);
  st.dx = x - st.ox; st.dy = y - st.oy;
  return 'stick';
};

/** A finger leaves the glass, or the system takes it away ('c'). */
HUD.prototype._lift = function (id) {
  var t = this.touches[id], st = this.stick;
  if (!t) return;
  if (t.role === 'stick') { st.id = -1; st.dx = st.dy = 0; } else if (t.role === 'fire') this.fireHeld = false;
  delete this.touches[id];
};

HUD.prototype.readInput = function (dt) {
  var inp = this.inp, m = this.m, ui = this.ui, s = ui.s, ev = P.events, i, e;
  inp.lookX = 0; inp.lookY = 0; inp.jump = false; inp.reload = false; inp.slot = -1; inp.util = false; inp.pause = false; inp.skip = false;
  this._layout();
  var cine = m.phase === 'intro' || m.phase === 'victory';
  var W = ui.W, H = ui.H;

  if (m.phase === 'camp') { inp.mx = inp.my = 0; inp.fire = inp.ads = inp.crouch = false; return; }        // the slabs listen for themselves, see hud_run.js
  if (!m.paused) {
    for (i = 0; i < ev.length; i++) {
      e = ev[i];
      var x = e.x / s, y = e.y / s, t;
      if (e.t === 's') {
        if (cine) { inp.skip = this.early = true; continue; }
        this._lift(e.id);                 // the same finger twice: the system kept the news of its end to itself
        var role = this._hit(x, y);
        if (role === 'pause') { inp.pause = true; role = 'none'; }
        else if (role && role.charAt(0) === 's' && role.length === 5) { inp.slot = +role.charAt(4); this.pressT[role] = 0.18; role = 'none'; }
        else if (!role) {
          if (m.phase === 'live' && this._beside(x, y)) this.slips++;
          role = this._free(e.id, x, y);
          if (role === 'look' && P.hasKeyboard && m.phase !== 'roundEnd' && m.player.alive) { this.lockT = this.lockT || this.time + 0.01; P.requestPointerLock(); }
        } else {
          this.pressT[role] = 0.18;
          if (role === 'fire') this.fireHeld = this.fireTap = true;
          else if (role === 'jump') { inp.jump = true; this.crouchOn = false; }
          else if (role === 'crouch') this.crouchOn = !this.crouchOn;
          else if (role === 'ads') this.adsOn = !this.adsOn;
          else if (role === 'reload') inp.reload = true;
          else if (role === 'util') inp.util = true;
        }
        this.touches[e.id] = { role: role, x: x, y: y, sx: x, sy: y, over: m.phase === 'roundEnd' && !inp.pause };
      } else {
        t = this.touches[e.id];
        if (!t) {
          // a thumb that was on the glass before the round began, or before a pause, takes part again as soon as it moves
          if (e.t !== 'm' || cine) continue;
          t = this.touches[e.id] = { role: this._hit(x, y) === 'fire' ? 'fire' : this._free(e.id, x, y), x: x, y: y };
          if (t.role === 'fire') this.fireHeld = true;
        }
        if (t.role === 'stick') {
          this.stick.dx = x - this.stick.ox; this.stick.dy = y - this.stick.oy;
        } else if (t.role !== 'none') {
          inp.lookX += x - t.x; inp.lookY += y - t.y;
          this.tut.looked += Math.abs(x - t.x) + Math.abs(y - t.y);
        }
        t.x = x; t.y = y;
        // a tap on the result of a round, wherever, goes on to the next one: only a finger that came after the last blow, and did not drag
        if (e.t === 'e' && t.over && m.phase === 'roundEnd' && Math.abs(x - t.sx) + Math.abs(y - t.sy) < 14) m.skipRound();
        if (e.t !== 'm') this._lift(e.id);
      }
    }
  }

  if (this.early && m.phase === 'intro') inp.skip = true;

  // stick -> move vector (the origin trails the thumb so it never runs out of travel)
  var st = this.stick, mx = 0, my = 0;
  if (st.id !== -1) {
    var len = Math.sqrt(st.dx * st.dx + st.dy * st.dy);
    if (len > STICK_R) {
      var over = len - STICK_R;
      st.ox += st.dx / len * over; st.oy += st.dy / len * over;
      st.dx *= STICK_R / len; st.dy *= STICK_R / len;
      len = STICK_R;
    }
    if (len > STICK_R * 0.14) { mx = st.dx / STICK_R; my = st.dy / STICK_R; }
  }

  // keyboard + mouse (WeChat PC client, browser preview)
  var K = P.keys, crouchKey = false, fireMouse = false, adsMouse = false;
  if (P.hasKeyboard) {
    var kx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ky = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
    if (kx || ky) { var kl = Math.sqrt(kx * kx + ky * ky); mx = kx / kl; my = ky / kl; }
    if (K.Space && !m.paused) inp.jump = true;
    crouchKey = !!(K.ShiftLeft || K.ControlLeft || K.KeyC);
    for (i = 0; i < P.keyPresses.length; i++) {
      var code = P.keyPresses[i];
      if (code === 'Escape' || code === 'KeyP') inp.pause = true;
      else if (m.paused) continue;
      else if (cine && (code === 'Enter' || code === 'Space')) inp.skip = true;
      else if (m.phase === 'roundEnd' && (code === 'Enter' || code === 'Space')) m.skipRound();
      else if (code === 'KeyR') inp.reload = true;
      else if (code === 'Digit1') inp.slot = 0;
      else if (code === 'Digit2') inp.slot = 1;
      else if (code === 'Digit3') inp.slot = 2;
      else if (code === 'KeyQ' || code === 'KeyE' || code === 'KeyG' || code === 'KeyF') inp.util = true;
    }
  }
  if (P.mouse.locked) {
    if (!m.paused) { inp.lookX += P.mouse.dx * 0.5; inp.lookY += P.mouse.dy * 0.5; this.tut.looked += (Math.abs(P.mouse.dx) + Math.abs(P.mouse.dy)) * 0.5; }
    fireMouse = P.mouse.left; adsMouse = P.mouse.right;
    if (fireMouse && !this.clicked && m.phase === 'roundEnd') m.skipRound();
    this.clicked = fireMouse;
    this.wasLocked = this.desk = true;
  } else if (this.wasLocked) {
    // pointer lock lost (Esc in a browser): open the pause menu instead of leaving the player helpless
    this.wasLocked = false;
    if (!m.paused && m.phase === 'live' && m.player.alive) inp.pause = true;
  }
  P.mouse.dx = 0; P.mouse.dy = 0;

  inp.mx = mx; inp.my = my;
  inp.fire = !m.paused && (this.fireHeld || this.fireTap || fireMouse);
  this.fireTap = false;                   // a touch shorter than one frame shoots as well
  inp.ads = this.adsOn || adsMouse;
  inp.crouch = this.crouchOn || crouchKey;
  if (m.phase === 'live' && !m.paused) this.tut.moved += Math.sqrt(mx * mx + my * my) * dt;
};

/* ------------------------------------------------------------------ events */

HUD.prototype.flash = function (col, a) { this.flashCol = col; this.flashA = Math.max(this.flashA, a); };
HUD.prototype.hitMarker = function (head, kill, amount) {
  var h = this.hit;
  this.tut.done |= 4;
  if (h.kill && h.t > 0.2 && !kill) return;                              // nothing talks over the last one
  h.t = kill ? 0.5 : 0.26; h.head = head; h.kill = kill; h.big = M.clamp01((amount || 20) / 80);
};
HUD.prototype.damageNumber = function (target, amount, head) {
  for (var i = 0; i < this.nums.length; i++) {
    var n = this.nums[i];
    if (n.target === target && n.t < 0.55) { n.amount += amount; n.t = 0; n.fresh = true; n.head = n.head || head; n.y = target.y + target.h + 0.25; n.x = target.x; n.z = target.z; return; }
  }
  if (this.nums.length > 10) this.nums.shift();
  this.nums.push({ target: target, x: target.x, y: target.y + target.h + 0.25, z: target.z, amount: amount, head: head, t: 0, ox: M.rand(-12, 12), fresh: true, side: false });
};
HUD.prototype.hurt = function (attacker, amount) {
  if (attacker && attacker !== this.m.player) {
    if (this.hurts.length > 5) this.hurts.shift();
    this.hurts.push({ x: attacker.x, z: attacker.z, t: 1.3 });
  }
  this.hurtA = Math.min(0.7, this.hurtA + amount / 70);
};
HUD.prototype.killBanner = function (target, head) {
  // the same window as for the honours Double and Triple Fold (events.js), so that both always say the same
  var k = this.folds, now = this.m.time;
  k.push(now);
  while (now - k[0] > 4.5) k.shift();
  this.banner = { name: T.who(target.name), head: head, t: 0, combo: k.length };
  if (k.length > 2) k.length = 0;
};
HUD.prototype.medal = function (def) {
  if (this.medalQ.length > 5) this.medalQ.shift();
  this.medalQ.push({ def: def, t: -0.18 * this.medalQ.length });
};
/** kind: 'crane' (or 'shard') | 'over' | 'overAlly' | 'overEnemy' */
HUD.prototype.announce = function (kind, actor) {
  if (kind === 'shard') kind = 'crane';
  var known = kind === 'crane' && this.cranes++ > 0;                // how to catch it is explained once per match
  this.ann = { kind: kind, name: actor ? T.who(actor.name) : '', t: 0, len: known ? 1.5 : 2.3, brief: known };
};
HUD.prototype.onRoundStart = function () {
  this.nums.length = 0; this.hurts.length = 0; this.hurtA = 0; this.flashA = 0; this.ann = null; this.note = null;
  this.crouchOn = false; this.adsOn = false; this.death = null; this.roundMsg = null; this.banner = null;
  this.folds.length = 0; this.wadeT = 0; this.coverT = 0;
  this.releaseAll();
};
HUD.prototype.onGo = function () { this.goT = 0.9; };
/** The player's shot was right but for the thing in its way. */
HUD.prototype.covered = function () { if (!this.m.settings.classic) this.coverT = 0.8; };
HUD.prototype.onRoundEnd = function (winner) {
  var m = this.m, by = m.byTime, line = '';
  // under the verdict: what decided when time ran out, the own side first; otherwise what the next round can bring
  if (by) line = by.na !== by.nb ? T("Time's up · still standing {n}", by.na + ' : ' + by.nb) : T("Time's up · health left {n}", by.a + ' : ' + by.b);
  else if (!m.matchWinner && (m.score.a === m.mode.target - 1 || m.score.b === m.mode.target - 1)) line = T('The next round can decide it');
  this.roundMsg = { won: winner === 'a', draw: !winner, t: 0, final: !!m.matchWinner, line: line };
  this.adsOn = false;
};
HUD.prototype.onDeath = function (killer) {
  var f = this.m.feed[0];                         // the list of defeats already holds what did it
  this.death = { killer: killer, hp: killer ? Math.max(1, Math.round(killer.hp)) : 0, weapon: f && f.victim === this.m.player ? f.weapon : '', t: 0 };
  this.releaseAll();
  this.adsOn = false; this.crouchOn = false;
};
HUD.prototype.onVictory = function (won) { this.victory = { won: won, t: 0 }; this.releaseAll(); };

HUD.prototype.update = function (dt) {
  var m = this.m, p = m.player, i;
  this.time += dt;
  if (this.showT > 0) this.showT -= dt;
  if (this.hit.t > 0) this.hit.t -= dt;
  this.flashA = Math.max(0, this.flashA - dt * (this.flashA > 0.5 ? 0.9 : 1.6));
  this.hurtA = Math.max(0, this.hurtA - dt * 1.4);
  if (this.goT > 0) this.goT -= dt;
  if (this.coverT > 0) this.coverT -= dt;
  this.helpA = M.damp(this.helpA, m.phase === 'live' && m.aimHelp ? m.helpK : 0, 12, dt);
  for (i = this.hurts.length - 1; i >= 0; i--) { this.hurts[i].t -= dt; if (this.hurts[i].t <= 0) this.hurts.splice(i, 1); }
  for (i = this.nums.length - 1; i >= 0; i--) { this.nums[i].t += dt; if (this.nums[i].t > 0.9) this.nums.splice(i, 1); }
  if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.4) this.banner = null; }
  for (i = this.medalQ.length - 1; i >= 0; i--) { this.medalQ[i].t += dt; if (this.medalQ[i].t > 2.6) this.medalQ.splice(i, 1); }
  if (this.ann) { this.ann.t += dt; if (this.ann.t > this.ann.len) this.ann = null; }
  if (this.roundMsg) this.roundMsg.t += dt;
  if (this.death) this.death.t += dt;
  if (this.victory) this.victory.t += dt;
  for (var k in this.pressT) if (this.pressT[k] > 0) this.pressT[k] -= dt;
  if (this.note) { this.note.t += dt; if (this.note.t > this.note.len) this.note = null; }
  if (m.trek) this._runUpdate(dt);
  this.hpShown = M.damp(this.hpShown, p.hp, 14, dt);
  this.hpLag = p.hp > this.hpLag ? p.hp : M.damp(this.hpLag, p.hp, 2.2, dt);
  if (p.wade > 0.12 && p.alive) this.wadeT += dt; else this.wadeT = 0;
  // latches
  if (this.wasSliding && !p.sliding) this.crouchOn = false;
  this.wasSliding = p.sliding;
  if (p.slot !== this.lastSlot) { this.lastSlot = p.slot; this.adsOn = false; }
  if (p.cur().def.kind === 'melee' || p.reloading || p.mantle) this.adsOn = false;
  if (this.tut.step < 99 && m.phase === 'live' && p.alive && !m.paused) this._learn(dt);
};

/* -------------------------------------------------------------------- draw */

function teamCol(a) { return a.friendly ? C.ally : C.enemy; }
/** Dark air behind a line of text in the middle of the picture; it has no edge anywhere. */
function haze(ui, cx, y, w, h, a) { HAZE.a = a; HAZE.r = h / 2; ui.rect(cx - w / 2, y - h / 2, w, h, WASH, HAZE); }
var HAZE = { a: 0.5, soft: 22, r: 16 };
/** Soft dark ground under a readout. */
function wash(ui, x, y, w, h, a) { _w.a = a; ui.rect(x, y, w, h, WASH, _w); }

HUD.prototype.draw = function () {
  var ui = this.ui, m = this.m, p = m.player, W = ui.W, H = ui.H, cx = W / 2, cy = H / 2;
  var phase = m.phase, play = phase === 'countdown' || phase === 'live' || phase === 'roundEnd';
  var fp = m.fpView && play, def = p.cur().def;

  if (play) this._worldTags();

  var scoped = fp && m.view.scope > 0.5;                 // view.js draws the scope with its own hairlines: no second crosshair on top

  // hurt and nearly folded: ink creeps in from the edges
  if (play && p.alive) {
    var calm = m.settings.motion === false, low = p.hp < 50 ? (1 - p.hp / 50) * (0.5 + (calm ? 0 : 0.06 * Math.sin(this.time * 5))) : 0, va = Math.min(0.72, this.hurtA * 0.7 + low);
    if (va > 0.01) ui.vignette(0x0a0506, va, 0.92 - low * 0.08, 1.34 - low * 0.08, calm ? 0 : 0.2);              // only the outermost part: rivals, signs and buttons stay clear of it
    if (p.healLeft > 0) ui.vignette(0xbfe3c4, 0.26, 0.74, 1.35, 0.4);
    if (p.stun > 0) { _a.a = Math.min(0.6, p.stun * 0.32); ui.rect(0, 0, W, H, 0xf6ecd6, _a); }
  }
  if (this.flashA > 0.01) { _a.a = Math.min(0.9, this.flashA); ui.rect(0, 0, W, H, this.flashCol, _a); }

  if (phase === 'camp') { if (m.yard) this._yardBoard(); else this._stopScreen(); this.hintR.w = 0; return; }
  if (fp && p.alive && phase !== 'countdown') this._crosshair(scoped, def);
  if (play) {
    if (m.trek) { this._runBoard(); this._runPointer(); } else if (m.yard) this._yardBar(); else this._scoreboard();
    this._events();
    if (p.alive) { this._ears(); this._hurtArcs(); }
    if (!m.yard) this._feed();
    if (p.alive && !(phase === 'roundEnd' && m.coach && m.coach.tip)) { this._status(); if (!P.mouse.locked) this._controls(); }
    else if (!m.trek) this._deathPanel();
    var pr = this.pauseR, px = pr.x + pr.w / 2, py = pr.y + pr.h / 2;
    ui.icon('pause', px, py, 17, WHITE, 0.8, 0, OL);
  }

  if (m.trek) this._runTitle(); else if (m.yard) this._yardTitle(); else { this._banners(); this._note(); }
  if (phase === 'intro' && !m.yard) { if (m.trek) this._runIntro(); else this._intro(); }
  if (phase === 'victory') this._victory();
  this.hintR.w = 0;
  if (this.tut.step < 99 && phase === 'live' && p.alive && !m.paused) this._tutorial();
  if (m.paused) this._pause();
};

/** Name tags, health lines and floating damage numbers projected from world space. */
HUD.prototype._worldTags = function () {
  var ui = this.ui, m = this.m, p = m.player, cam = m.cam, W = ui.W, H = ui.H, i;
  for (i = 0; i < m.actors.length; i++) {
    var a = m.actors[i];
    if (!a.alive || (a === p && m.fpView)) continue;
    var showEnemy = !a.friendly && a.lastHurtBy === p && a.lastHurtT < 2.5;
    // rivals in plain sight get a small marker, so friend and foe read at a glance on a phone
    var known = !a.friendly && a.markT > 0;               // a toll or a fold has given him away: his sign shows through walls
    var mark = !a.friendly && !showEnemy && !known && m.world.clear(cam.pos[0], cam.pos[1], cam.pos[2], a.x, a.y + a.h * 0.85, a.z);
    if (!a.friendly && !showEnemy && !mark && !known) continue;
    if (!a.friendly && this.tut.step < 99) this._standsIn(a);
    if (!cam.project(_p, a.x, a.y + a.h + 0.32, a.z)) continue;
    var x = _p[0] * W, y = _p[1] * H, k = M.clamp(9 / _p[2], 0.6, 1.1), col = teamCol(a);
    if (x < -40 || x > W + 40 || y < -20 || y > H + 20) continue;
    if (mark) { ui.icon('tri', x, y + 2 * k, 9 * k, col, 0.95, 0, OL); continue; }
    if (known && !showEnemy) { ui.icon('tri', x, y + 2 * k, 12 * k, HOT, 0.95 * M.clamp01(a.markT * 3), 0, OL); ui.circle(x, y + 2 * k, 9.5 * k, HOT, 0.6 * M.clamp01(a.markT * 3), 1); continue; }
    var bw = 42 * k, f = a.hp / a.maxHp, dx = x - W / 2, dy = y - H / 2;
    if (a.friendly) ui.alpha = 0.25 + 0.75 * M.clamp01((Math.sqrt(dx * dx + dy * dy) - 18) / 30);      // a partner in the sights: keep them clear
    ui.rect(x - bw / 2 - 1, y - 2.6 * k, bw + 2, 4.4 * k, WASH, LINE);
    ui.rect(x - bw / 2, y - 1.7 * k, Math.max(1, bw * f), 2.6 * k, col);
    if (a.friendly) {
      ui.text(T.who(a.name), x, y - 11 * k, 10.5, col, tx('c', 1, 0.6, 1, k));
      ui.icon('tri', x, y + 6 * k, 8 * k, col, 0.95, 0, OL);
      ui.alpha = 1;
    }
  }
  var stage = this.roundMsg ? 1 - this.roundMsg.t / 0.25 : 1;                              // the verdict of the round takes over
  if (stage > 0) for (i = 0; i < this.nums.length; i++) {
    var n = this.nums[i];
    if (!cam.project(_p, n.x, n.y + n.t * 0.9, n.z)) continue;
    var t = n.t, sc = t < 0.13 ? M.lerp(n.head ? 2 : 1.6, 1, M.easeOut(t / 0.13)) : 1, al = t > 0.55 ? 1 - (t - 0.55) / 0.35 : 1, nx = _p[0] * W + n.ox, ny = Math.max(m.trek ? 74 : 56, _p[1] * H - 13);      // above the health line, below the score
    if (n.fresh) { n.fresh = false; n.side = n.side || (Math.abs(nx - W / 2) < 40 && Math.abs(ny - H / 2) < 30); }
    if (n.side) { nx = W / 2 + 41 + n.ox * 0.4; ny = H / 2 - 12 - t * 16; }                   // never on the crosshair, but beside it
    ui.text(String(n.amount), nx, ny, n.head ? 20 : 15, WHITE, tx('c', 2, 0.65, al * stage, sc));
    if (n.head) ui.icon('head', nx - 8 - 5.5 * String(n.amount).length, ny, 15, WHITE, al * stage, 0, OL);
  }
  // the place Paper Echo would take the player back to
  var ec = p.echo;
  if (ec && p.alive && m.fpView && cam.project(_p, ec.x, ec.y + 2.1, ec.z)) {
    var ex = M.clamp(_p[0] * W, ui.safeL + 60, W - ui.safeR - 60), ey = M.clamp(_p[1] * H, 60, H - 130);
    ui.icon('echo', ex, ey, 21, WHITE, ec.live ? 0.95 : 0.5, 0, OL);
  }
};

/** Angle by which a shot lands below the sights (zeroed at 15 m) at the far end of the weapon's range. */
HUD.prototype._drop = function (def) {
  var hit = this.drops[def.id];
  if (hit !== undefined) return hit;
  var far = def.range ? Math.min(40, def.range[1]) : 0, x = 0, y = 0, vx = def.v0 || 0, vy = 0, t = 0, dt = 0.004, y15 = 0;
  if (!far || !vx || def.scope) return (this.drops[def.id] = 0);
  while (x < far && t < 6) {
    var v = Math.sqrt(vx * vx + vy * vy), a = (def.thrust && t < def.burn ? def.thrust : 0) / v - (def.k || 0) * v;
    vx += vx * a * dt; vy += (vy * a - 9.81) * dt; x += vx * dt; y += vy * dt; t += dt;
    if (x <= 15) y15 = y;
  }
  return (this.drops[def.id] = Math.max(0, Math.atan2(-(y - y15 / 15 * far), far)));
};

function tick(ui, x, y, w, h, col, a) {
  ui.rect(x - 0.9, y - 0.9, w + 1.8, h + 1.8, 0x0c0807, INK1);
  ui.rect(x, y, w, h, col, a);
}
var INK1 = { a: 0.45, r: 1 }, FULL = { a: 0.96, r: 0.6 };
/** The lines of the crosshair, 0 .. 1. */
function lines(k) { INK1.a = 0.45 * k; FULL.a = 0.96 * k; }

HUD.prototype._crosshair = function (scoped, def) {
  var ui = this.ui, m = this.m, p = m.player, cx = ui.W / 2, cy = ui.H / 2, col = m.onTarget ? HOT : WHITE, kind = def.kind, i;
  var climb = p.mantle && p.mantle.y1 - p.mantle.y0 > 0.46;      // anything lower is just a high step
  if (!scoped && !climb && m.phase !== 'roundEnd') {
    var px = 1 / Math.tan(m.cam.fovY / 2) * ui.H / 2, gap = M.clamp(Math.tan(p.spread() * M.DEG) * px, 3, 70) + 2;
    if (kind === 'melee') {
      // the arc of a stroke; closed when a rival is within reach
      ui.arc(cx, cy, 13, 3.4, -0.95, 0.95, 0x0c0807, 0.4); ui.arc(cx, cy, 13, 1.7, -0.95, 0.95, col, 0.95);
      if (m.onTarget) ui.arc(cx, cy, 13, 1.7, Math.PI - 0.95, Math.PI + 0.95, col, 0.95);
      ui.circle(cx, cy, 2.3, 0x0c0807, 0.4); ui.circle(cx, cy, 1.4, col, 0.95);
    } else if (kind === 'shotgun') {
      for (i = 0; i < 4; i++) { var a0 = i * Math.PI / 2 + 0.42, a1 = a0 + Math.PI / 2 - 0.84; ui.arc(cx, cy, gap + 2, 3.4, a0, a1, 0x0c0807, 0.38); ui.arc(cx, cy, gap + 2, 1.7, a0, a1, col, 0.95); }
      ui.circle(cx, cy, 2.3, 0x0c0807, 0.4); ui.circle(cx, cy, 1.4, col, 0.95);
    } else if (kind === 'sniper') {
      ui.circle(cx, cy, gap + 1, 0x0c0807, 0.35, 3); ui.circle(cx, cy, gap, col, 0.8, 1.3);
    } else {
      // these weapons have sights of their own: at the eye the drawn lines give way to them, only the dot stays
      var len = kind === 'burst' ? 5 : 7;
      lines(kind === 'launcher' ? 1 : 1 - M.clamp01((p.ads - 0.5) / 0.4));
      if (FULL.a > 0.01) {
        tick(ui, cx - gap - len, cy - 0.9, len, 1.8, col, FULL);
        tick(ui, cx + gap, cy - 0.9, len, 1.8, col, FULL);
        if (kind === 'auto') tick(ui, cx - 0.9, cy - gap - len, 1.8, len, col, FULL);
        if (kind === 'burst') for (i = -1; i < 2; i++) tick(ui, cx + i * 4.4 - 0.9, cy + gap + 1, 1.8, 5, col, FULL);        // three barrels
        else if (kind === 'launcher') { tick(ui, cx - 5, cy + gap + 5, 10, 1.6, col, FULL); tick(ui, cx - 3.2, cy + gap + 12, 6.4, 1.6, col, FULL); }
        else tick(ui, cx - 0.9, cy + gap, 1.8, len, col, FULL);
      }
      lines(1);
      ui.circle(cx, cy, 2.4, 0x0c0807, 0.4); ui.circle(cx, cy, 1.4, col, 0.96);
      // gravity is real: with slow projectiles a small ring shows where a shot lands at long range
      var d = Math.tan(this._drop(def)) * px;
      if (d > gap + len + 3) { ui.circle(cx, cy + d, 2.4, 0x0c0807, 0.4); ui.circle(cx, cy + d, 1.5, WHITE, 0.95, 0.9); }
    }
  }
  if (climb) {
    var mt = M.clamp01(p.mantle.t / (p.mantle.dur || 0.45));
    ui.icon('climb', cx, cy, 24, WHITE, 0.9, 0, OL); ui.arc(cx, cy, 20, 2, 0, M.TAU * mt, WHITE, 0.9);
  } else if (p.drinkT > 0 || (p.reloading && def.reload)) {
    // both hands are busy: with the gourd or with the magazine
    var tea = p.drinkT > 0, t = M.clamp01(1 - (tea ? p.drinkT / (p.util.def.drink || 1.2) : p.reloadT * p.loadK / (def.reload * (m.reloadK || 1))));
    ui.arc(cx, cy, 24, 4, 0, M.TAU, 0x0c0807, 0.28);
    ui.arc(cx, cy, 24, 2.4, 0, M.TAU * t, WHITE, 0.95);
    ui.text(T(tea ? 'Drinking' : 'Reloading'), cx, cy + 39, 11, WHITE, tx('c', 1, 0.6, 0.9));
  } else if (def.mag && p.cur().ammo === 0) ui.text(T('Empty'), cx, cy + 39, 12, HOT, tx('c', 1, 0.65));
  else if (this.coverT > 0 && m.phase === 'live') {
    var ca = M.clamp01(this.coverT / 0.25), cs = T('Behind cover'), cw = ui.measure(cs, 11.5, 1);
    ui.icon('wall', cx - cw / 2 - 5, cy + 39, 15, WHITE, ca, 0, OL); ui.text(cs, cx + 7, cy + 39, 11.5, WHITE, tx('c', 1, 0.65, ca));
  }
  this._help(cx, cy, scoped || climb);

  // hit confirm: four slips of paper snap shut around the point and spring open again; with folded corners for the mask, golden for the last one
  var h = this.hit;
  if (h.t <= 0) return;
  var dur = h.kill ? 0.5 : 0.26, t0 = dur - h.t, in0 = h.kill ? 0.055 : 0.04, e = t0 < in0 ? 1 - t0 / in0 : 0, k = M.clamp01((t0 - in0) / (dur - in0)), wide = h.kill ? 12 : 3 + 3 * h.big;
  var r0 = 5.5 + e * (h.kill ? 26 : 13) + M.easeOut(k) * wide, r1 = r0 + (h.kill ? 10 : 6 + 2.5 * h.big), ha = (1 - k * k * k) * (1 - e * 0.55), hc = h.kill ? GOLD : WHITE, lw = (h.kill ? 3.4 : (h.head ? 2.9 : 2.1)) * (1 - 0.45 * k);
  if (h.kill) {
    ui.circle(cx, cy, 9 + M.easeOut(k) * 27, 0x0c0807, 0.35 * (1 - k), 4 * (1 - k) + 1); ui.circle(cx, cy, 9 + M.easeOut(k) * 27, GOLD, 0.85 * (1 - k), 2.4 * (1 - k) + 0.5);
  }
  for (i = 0; i < 4; i++) {
    var sx = i < 2 ? 1 : -1, sy = i % 2 ? 1 : -1;
    ui.line(cx + sx * r0, cy + sy * r0, cx + sx * r1, cy + sy * r1, lw + 1.8, 0x0c0807, ha * 0.5);
    ui.line(cx + sx * r0, cy + sy * r0, cx + sx * r1, cy + sy * r1, lw, hc, ha);
    // the folded corner of the slip
    if (h.head || h.kill) ui.line(cx + sx * r1, cy + sy * r1, cx + sx * (r1 - 3.6), cy + sy * (r1 + 0.6), 1.5, hc, ha);
  }
};

/** Strokes of ink and vermilion on the side the hit came from. */
HUD.prototype._hurtArcs = function () {
  var ui = this.ui, p = this.m.player, cx = ui.W / 2, cy = ui.H / 2, yaw = this.m.fpView ? p.yaw : this.m.cam.yaw;
  for (var i = 0; i < this.hurts.length; i++) {
    var h = this.hurts[i], a = -M.angleDiff(yaw, M.yawTo(h.x - p.x, h.z - p.z)), al = Math.min(1, h.t / 0.5);
    ui.arc(cx, cy, 60, 8.5, a - 0.33, a + 0.33, 0x0c0506, al * 0.45);
    ui.arc(cx, cy, 60, 4.4, a - 0.31, a + 0.31, 0xd8432c, al * 0.95);
    ui.arc(cx, cy, 64.6, 1.5, a - 0.19, a + 0.19, 0xffb59c, al * 0.8);
  }
};

/**
 * The rivals' sounds: strokes of paper white on a ring of their own, outside that of the wounds. Steps are two thin strokes, a shot three,
 * the side where they start or were last heard one wide one with a point. A direction, not a place.
 */
HUD.prototype._ears = function () {
  var ui = this.ui, L = this.ears, cx = ui.W / 2, cy = ui.H / 2, yaw = this.m.fpView ? this.m.player.yaw : this.m.cam.yaw, i, j, e, a, al, n, w, r;
  for (i = 0; i < L.length; i++) {
    e = L[i]; a = -M.angleDiff(yaw, e.yaw);
    al = Math.min(1, (e.len - e.t) / 0.12) * M.clamp01(e.t / 0.45) * (0.62 + 0.38 * e.k);
    n = e.kind === 'shot' ? 3 : (e.kind === 'step' ? 2 : 1); w = n === 1 ? 0.34 : 0.17;
    for (j = 0; j < n; j++) {
      r = 78 + j * 6.5;
      ui.arc(cx, cy, r, 10, a - w - j * 0.045 - 0.05, a + w + j * 0.045 + 0.05, 0x0c0807, al * 0.16);                // before snow, too
      ui.arc(cx, cy, r, 5.4, a - w - j * 0.045 - 0.025, a + w + j * 0.045 + 0.025, 0x0c0807, al * 0.72);
      ui.arc(cx, cy, r, n === 1 ? 2.8 : 2.2, a - w - j * 0.045, a + w + j * 0.045, WHITE, al * (1 - j * 0.2));
    }
    if (n > 1) continue;
    ui.icon('next', cx + Math.sin(a) * 90, cy - Math.cos(a) * 90, 12, WHITE, al, a - Math.PI / 2, OL);
    if (this.told) this._sideWord(e, a, cx, cy, al);
  }
};
/** In the first matches the stroke says what it is. */
HUD.prototype._sideWord = function (e, a, cx, cy, al) {
  var ui = this.ui, s = T(e.kind === 'start' ? 'Your rival starts over there' : 'You hear him over there'), w = ui.measure(s, 12, 1), x = cx + Math.sin(a) * 104, y = cy - Math.cos(a) * 104;
  x = Math.sin(a) >= 0 ? x + w / 2 * Math.min(1, Math.abs(Math.sin(a)) * 1.6) : x - w / 2 * Math.min(1, Math.abs(Math.sin(a)) * 1.6);
  haze(ui, x, y, w + 18, 20, 0.42 * al);
  ui.text(s, x, y, 12, WHITE, tx('c', 1, 0.55, al));
};

/** The help with aiming shows itself: four small corners draw in on the rival while it holds him; under the mouse a word when auto-fire shoots. */
HUD.prototype._help = function (cx, cy, off) {
  var ui = this.ui, m = this.m, k = this.helpA, i, x, y, r;
  if (m.settings.classic) return;
  if (off || k < 0.06) return;
  r = M.lerp(32, 25, k);
  for (i = 0; i < 4; i++) {
    x = cx + (i < 2 ? r : -r); y = cy + (i % 2 ? r : -r) * 0.86;
    HOLD.a = 0.62 * M.clamp01(k * 1.8);
    ui.rect(i < 2 ? x - 6 : x, y - 0.6, 6, 1.4, WHITE, HOLD); ui.rect(x - 0.7, i % 2 ? y - 6 : y, 1.4, 6, WHITE, HOLD);
  }
  if (m.autoShot && P.mouse.locked) ui.text(T('Auto'), cx, cy + 39, 11, WHITE, tx('c', 1, 0.6, 0.9));
};
var HOLD = { a: 0.6 }, AUTO0 = { a: 0.55, r: 7 }, AUTO1 = { a: 0.95, r: 7 };

HUD.prototype._scoreboard = function () {
  var ui = this.ui, m = this.m, cx = ui.W / 2, y = 5, i, n = m.mode.target, na = m.teams.a.length, w = 118 + na * 34;
  ui.rect(cx - w / 2, y - 20, w, 52, WASH, BOARD);
  var sec = Math.max(0, Math.ceil(m.roundTime)), late = sec <= 10 && m.phase === 'live';
  if (sec !== this._sec) { this._sec = sec; this._clock = Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60); }
  ui.text(m.phase === 'countdown' ? '–:––' : this._clock, cx, y + 13, 16, late ? HOT : WHITE, tx('c', 2, 0.35));
  ui.text(String(m.score.a), cx - 40, y + 13, 21, C.ally, tx('c', 2, 0.35));
  ui.text(String(m.score.b), cx + 40, y + 13, 21, C.enemy, tx('c', 2, 0.35));
  // rounds won out of the rounds needed
  for (i = 0; i < n; i++) {
    ui.rect(cx - 9 - i * 9 - 6.5, y + 27.5, 6.5, 2.6, i < m.score.a ? C.ally : WHITE, i < m.score.a ? P1 : P0);
    ui.rect(cx + 9 + i * 9, y + 27.5, 6.5, 2.6, i < m.score.b ? C.enemy : WHITE, i < m.score.b ? P1 : P0);
  }
  // a mask for everyone still standing, a folded sheet for everyone who is not
  for (i = 0; i < na; i++) {
    var a = m.teams.a[i], b = m.teams.b[i];
    ui.icon(a.alive ? (a.courier || 'ibis') : 'fold', cx - 67 - i * 17, y + 14, a.alive ? 18 : 14, a.alive ? C.ally : WHITE, a.alive ? 1 : 0.4);
    ui.icon(b.alive ? (b.courier || 'hart') : 'fold', cx + 67 + i * 17, y + 14, b.alive ? 18 : 14, b.alive ? C.enemy : WHITE, b.alive ? 1 : 0.4);
  }
};
var P1 = { a: 1 }, P0 = { a: 0.28 }, BOARD = { a: 0.40, soft: 22, r: 20 };

/** How far down a list may reach at the left (-1) or right (1) edge: the buttons may lie on either side, and be large, and a hint may stand above them. */
HUD.prototype._floor = function (side) {
  var y = side === this.side ? this.btn.jump.y - this.btn.jump.r : this.ui.H, r = this.hintR;
  if (r.w && (side < 0 ? r.x < this.ui.safeL + 60 : r.x + r.w > this.ui.W - this.ui.safeR - 60)) y = Math.min(y, r.y);
  return y - 4;
};

/** The lowest place at x for the sign of the crane, which reaches from 14 above to 28 below it: clear of every button and of a hint above them. */
HUD.prototype._above = function (x) {
  var y = this.ui.H - 130, r = this.hintR, k, b;
  for (k in this.btn) { b = this.btn[k]; if (Math.abs(x - b.x) < b.r + 22) y = Math.min(y, b.y - b.r - 36); }
  if (r.w && r.y > 110 && x > r.x - 22 && x < r.x + r.w + 22) y = Math.min(y, r.y - 36);
  return y;
};

/** Honours, event call-outs, the crane marker, the crane's favour, wading, and the twist that is in force. */
HUD.prototype._events = function () {
  var ui = this.ui, m = this.m, p = m.player, W = ui.W, H = ui.H, cx = W / 2, i, y = 54, mx = ui.safeL + 10, floor = this._floor(-1);
  // honours stack up under the pause button, clear of the banners in the middle
  for (i = 0; i < this.medalQ.length && i < 4 && y + 24 <= floor; i++) {
    var q = this.medalQ[i], d = q.def, t = q.t;
    if (t < 0) continue;
    var label = T(d.name), tw = ui.measure(label, 13, 2) + 72, ox = (1 - M.easeOut(M.clamp01(t / 0.2))) * -40, k = M.clamp01(t / 0.18);
    ui.alpha = M.clamp01(t < 0.15 ? t / 0.15 : (t > 2.2 ? 1 - (t - 2.2) / 0.4 : 1));
    ui.fade(mx + ox, y, tw, 24, WASH, 0.5, 0);
    if (d.tier > 1) ui.mark('sealr', mx + ox - 1 - (1 - k) * 5, y - 1 - (1 - k) * 5, 26 + (1 - k) * 10, 26 + (1 - k) * 10, d.tier > 2 ? 0xc08a2c : C.red, 1);
    ui.icon(d.icon, mx + ox + 12, y + 12, 15, 0xfbeed6);
    ui.text(label, mx + ox + 31, y + 12, 13, WHITE, tx('l', 2, 0.3));
    ui.text('+' + d.xp, mx + ox + tw - 8, y + 12, 11, GOLD, tx('r', 1, 0.3));
    ui.alpha = 1;
    y += 28;
  }

  var an = this.ann, ay = Math.max(86, H * 0.232);
  if (an && m.phase === 'live') {
    var e = M.easeOut(M.clamp01(an.t / 0.3)), title, sub, col;
    if (an.kind === 'crane') { title = T('A Golden Crane'); sub = an.brief ? '' : T('Touch it, or bring it down'); col = GOLD; }
    else if (an.kind === 'over') { title = T("The crane's favour"); sub = T('Hit harder and run faster'); col = GOLD; }
    else if (an.kind === 'overEnemy') { title = T('A rival has the crane'); sub = an.name; col = HOT; }
    else { title = T('Your partner has the crane'); sub = an.name; col = C.ally; }
    ui.alpha = M.clamp01((an.len - an.t) / 0.4) * M.clamp01(an.t / 0.12);
    var tw2 = ui.measure(title, 20, 2) + 40, bw = Math.max(220, tw2 + 60) * e;
    haze(ui, cx, ay, bw, 34, 0.46);
    ui.icon('crane', cx - tw2 / 2 + 10, ay, 25, col);
    ui.text(title, cx + 15, ay, 20, col, tx('c', 2, 0.3, 1, 0, T.lang === 'zh' ? 2 : 0));
    if (sub) {
      tw2 = ui.measure(sub, 11.5, 1);
      wash(ui, cx - tw2 / 2 - 9, ay + 18, tw2 + 18, 18, 0.4);
      ui.text(sub, cx, ay + 27, 11.5, WHITE, tx('c', 1, 0.5));
    }
    ui.alpha = 1;
  }

  // where is the crane? the marker sticks to the edge of the screen when it is out of view
  var cr = m.crane || m.shard;
  if (cr && cr.state !== 'taken' && m.phase === 'live' && p.alive && m.fpView) {
    var ddx = cr.x - p.x, ddz = cr.z - p.z, dist = Math.sqrt(ddx * ddx + ddz * ddz);
    if (dist > 4) {
      // the sign hovers just above the crane at any distance and never covers it
      var vis = m.cam.project(_p, cr.x, cr.y + (m.crane ? 0.4 : 1.9), cr.z), sx = _p[0] * W, sy = _p[1] * H - 35, side = 0, rise = 0;
      if (!vis) { side = M.angleDiff(p.yaw, M.yawTo(ddx, ddz)) > 0 ? -1 : 1; sx = side < 0 ? 0 : W; sy = H * 0.45; }
      var lx = ui.safeL + 66, rx = W - ui.safeR - 66;
      if (sx < lx) { sx = lx; side = -1; } else if (sx > rx) { sx = rx; side = 1; }
      if (!side) rise = sy < 40 ? -1 : (sy > H - 85 ? 1 : 0);              // overhead, or at the player's feet
      if (y > 54 && sx < mx + 190) { if (y + 22 <= this._above(sx)) sy = Math.max(sy, y + 22); else sx = mx + 204; }      // below the honours, or beside them where the buttons leave no room
      sy = M.clamp(sy, 74, this._above(sx));
      if (an && Math.abs(sx - cx) < 170 && sy > ay - 40 && sy < ay + 54) sy = ay + 66;      // clear of the call-out
      if (this.hintR.w && this.hintR.y <= 110 && sx > this.hintR.x - 20 && sx < this.hintR.x + this.hintR.w + 20) sy = Math.max(sy, this.hintR.y + this.hintR.h + (rise < 0 ? 28 : 19));      // below a hint at the top
      // whoever aims at the crane sees the crane, not its sign (the sign reaches from sy - 14 to sy + 28)
      var ox0 = sx - cx, oy0 = M.clamp(H / 2, sy, sy + 22) - H / 2, near = M.clamp01((Math.sqrt(ox0 * ox0 + oy0 * oy0) - 24) / 26);
      if (near > 0) {
        ui.alpha = near;
        ui.circle(sx, sy, 14, WASH, 0.5, 0, 1.5);
        ui.circle(sx, sy, 14, GOLD, 0.7 + 0.25 * Math.sin(this.time * 6), 1.3);
        ui.icon('crane', sx, sy, 19, GOLD);
        if (side) ui.icon('next', sx + side * 21, sy, 10, GOLD, 0.9, side < 0 ? Math.PI : 0, OL);
        else if (rise) ui.icon('next', sx, rise < 0 ? sy - 21 : sy + 36, 10, GOLD, 0.9, rise * Math.PI / 2, OL);
        ui.text(Math.round(dist) + ' m', sx, sy + 22, 10.5, WHITE, tx('c', 1, 0.6));
        ui.alpha = 1;
      }
    }
  }

  var s0 = this.slotR[0], s2 = this.slotR[2], sxx = s0.x, sw = s2.x + s2.w - s0.x, oy = s0.y - 47;
  if (p.alive && p.overT > 0) {
    var ok = M.clamp01(p.overT / D.OVERDRIVE.time);
    ui.icon('crane', sxx + 8, oy + 5, 19, GOLD, 1, 0, OL);
    ui.rect(sxx + 20, oy + 5, sw - 46, 1, GOLD, P0);
    ui.rect(sxx + 20, oy + 4, (sw - 46) * ok, 3, GOLD, P1);
    ui.text(p.overT.toFixed(1), sxx + sw, oy + 5, 13, GOLD, tx('r', 2, 0.55));
    oy -= 19;
  }
  if (p.wade > 0.12 && p.alive) {
    // spelled out for a moment, then only the sign stays
    var wa = M.clamp01(3 - this.wadeT);
    ui.icon('water', sxx + 8, oy + 5, 17, 0xb9d6e2, 0.95, 0, OL);
    if (wa > 0) ui.text(T('Wading: slow and loud'), sxx + 21, oy + 5, 11, 0xd8e8ee, tx('l', 1, 0.6, wa));
  }

  if (m.mutId) {
    var md = D.MUTATORS[m.mutId], pr = this.pauseR, name = T(md.name), cw = ui.measure(name, 12, 2) + 34;
    wash(ui, pr.x + pr.w + 8, pr.y + 6, cw, 22, 0.52);
    ui.icon(md.icon, pr.x + pr.w + 21, pr.y + 17, 16, GOLD);
    ui.text(name, pr.x + pr.w + 33, pr.y + 17, 12, GOLD, tx('l', 2, 0.35));
  }
  if (m.shots && (m.shots.windX || m.shots.windZ)) this._wind(m.shots.windX, m.shots.windZ);
};

/** Mountain Wind: a vane under the clock shows where the wind blows as seen by the player, and how hard. */
HUD.prototype._wind = function (wx, wz) {
  var ui = this.ui, cam = this.m.cam, cx = ui.W / 2, y = 56, v = Math.round(Math.sqrt(wx * wx + wz * wz)), F = cam.fwd, fl = Math.sqrt(F[0] * F[0] + F[2] * F[2]) || 1;
  // on the dial up is ahead and right is right
  var a = Math.atan2((wx * cam.right[0] + wz * cam.right[2]), (wx * F[0] + wz * F[2]) / fl), s = Math.sin(a), c = -Math.cos(a), x = cx - 17;
  if (v !== this._wv) { this._wv = v; this._ws = v + ' m/s'; }
  wash(ui, cx - 34, y - 11, 72, 22, 0.42);
  ui.line(x - s * 8, y - c * 8, x + s * 8, y + c * 8, 1.8, GOLD, 1);
  ui.line(x + s * 8, y + c * 8, x + s * 2.5 - c * 4, y + c * 2.5 + s * 4, 1.8, GOLD, 1);
  ui.line(x + s * 8, y + c * 8, x + s * 2.5 + c * 4, y + c * 2.5 - s * 4, 1.8, GOLD, 1);
  ui.text(this._ws, cx - 1, y, 11.5, WHITE, tx('l', 1, 0.4));
};

HUD.prototype._feed = function () {
  var ui = this.ui, m = this.m, x1 = ui.W - ui.safeR - 10, y = ui.capsule ? Math.max(46, ui.capsule.b + 8) : 46;
  for (var i = 0, floor = this._floor(1); i < m.feed.length && i < 4 && y + 20 <= floor; i++) {
    var f = m.feed[i], al = f.t > 5 ? 6 - f.t : Math.min(1, f.t / 0.15);
    var vn = T.who(f.victim.name), kn = f.killer ? T.who(f.killer.name) : '', vw = ui.measure(vn, 11, 1), kw = kn ? ui.measure(kn, 11, 1) : 0;
    var iw = 34 + (f.head ? 14 : 0), tw = vw + (kn ? kw : 12) + iw + 18, ix = x1 - 8 - vw - iw;
    wash(ui, x1 - tw, y, tw, 20, 0.46 * al);
    ui.text(vn, x1 - 8, y + 10, 11, teamCol(f.victim), tx('r', 1, 0.35, al));
    if (kn) ui.text(kn, ix - 2, y + 10, 11, teamCol(f.killer), tx('r', 1, 0.35, al)); else ui.icon('fold', ix - 6, y + 10, 13, WHITE, al);
    if (f.head) ui.icon('head', x1 - 8 - vw - 11, y + 10, 13, GOLD, al);
    this._weaponSign(f.weapon, ix + 17.5, y + 10, 31, WHITE, al);
    y += 23;
  }
};

/** Picture of a weapon, w wide, or the sign of a tool, around cx, cy. */
HUD.prototype._weaponSign = function (id, cx, cy, w, col, a) {
  var def = D.WEAPONS[id];
  if (def && def.slot !== 'utility') Assets.drawIcon(this.ui, id, cx - w / 2, cy - w / 4, w, 0xffffff, a);
  else this.ui.icon(ICON_OF[id] || 'orb', cx, cy, w * 0.48, col, a);
};

/** Health, ammunition and the three weapons at the bottom centre: numbers and hairlines straight on the picture. */
HUD.prototype._status = function () {
  var ui = this.ui, p = this.m.player, i, s0 = this.slotR[0], s2 = this.slotR[2], x0 = s0.x, x1 = s2.x + s2.w, y = s0.y - 17, r, sl, on;
  var hp = Math.max(0, this.hpShown), cur = p.cur(), col = hp > 40 ? WHITE : HOT;
  wash(ui, x0 - 10, y - 8, x1 - x0 + 20, 60, 0.34);
  if (hp !== this._hpv) { this._hpv = hp; this._hps = String(Math.ceil(hp)); }
  ui.text(this._hps, x0 + 30, y + 1, 20, col, tx('r', 2, 0.45));
  var bx = x0 + 37, bw = x1 - bx - (cur.def.mag ? 58 : 30), full = p.maxHp || D.MAX_HP, shield = p.ward > 0 ? p.ward : 0;
  ui.rect(bx, y, bw, 3, WHITE, HPBED);
  if (this.hpLag > hp + 0.5) ui.rect(bx, y, bw * M.clamp01(this.hpLag / full), 3, HOT, LAG);
  if (hp > 0.5) ui.rect(bx, y, bw * M.clamp01(hp / full), 3, col);
  if (shield) ui.rect(bx, y - 3.6, Math.min(bw, bw * shield / full), 1.8, this.blockT > 0 ? HOT : BONE);
  if (this.m.trek) for (i = 0; i < this.m.trek.run.refolds; i++) ui.icon('crane', bx + 6 + i * 13, y - 10, 12, GOLD, 0.95, 0, OL);
  if (cur.def.mag) {
    if (cur.ammo !== this._am) { this._am = cur.ammo; this._ams = String(cur.ammo); }
    var ms = this._mag === cur.def.mag ? this._mags : (this._mag = cur.def.mag, this._mags = '/ ' + cur.def.mag), mw = ui.measure(ms, 10.5, 1);
    ui.text(ms, x1, y + 2, 10.5, SPARE, tx('r', 1, 0.6));
    ui.text(this._ams, x1 - mw - 4, y + 1, 18, cur.ammo <= cur.def.mag * 0.25 ? HOT : WHITE, tx('r', 2, 0.45));
  } else ui.icon('blade', x1 - 9, y + 1, 17, WHITE, 0.95, 0, OL);

  for (i = 0; i < 3; i++) {
    r = this.slotR[i]; on = p.slot === i;
    if (this.pressT[SLOT[i]] > 0) ui.rect(r.x, r.y, r.w, r.h, WHITE, CARD0);
    ui.rect(r.x + 4, r.y + r.h - 2, r.w - 8, on ? 2 : 1, on ? C.redHi : WHITE, on ? P1 : P0);
  }
  for (i = 0; i < 3; i++) {
    // a dark twin beneath, or the small pictures drown in whatever lies behind them
    r = this.slotR[i]; on = p.slot === i; bx = r.x - 5; bw = r.w + 10; y = r.y + 17 - bw / 4;
    Assets.drawIcon(ui, p.slots[i].id, bx + 0.9, y + 1.1, bw, 0x000000, on ? 0.9 : 0.6); Assets.drawIcon(ui, p.slots[i].id, bx - 0.8, y - 0.5, bw, 0x000000, on ? 0.7 : 0.4);
    Assets.drawIcon(ui, p.slots[i].id, bx, y, bw, 0xffffff, on ? 1 : 0.75); if (on) Assets.drawIcon(ui, p.slots[i].id, bx, y, bw, 0xffffff, 0.8);
  }
  for (i = 0; i < 3; i++) {
    r = this.slotR[i]; sl = p.slots[i]; on = p.slot === i;
    if (P.hasKeyboard) ui.text(KEYS[i], r.x + 6, r.y + 8, 9.5, on ? WHITE : C.dim, tx('l', 1, 0.5));
    if (sl.def.mag && !on) ui.text(String(sl.ammo), r.x + r.w - 5, r.y + r.h - 7, 10, sl.ammo === 0 ? HOT : SPARE, tx('r', 1, 0.6));
  }
};
var BONE = 0xe9dcc2, CARD0 = { a: 0.16, r: 2 }, HPBED = { a: 0.22 }, LAG = { a: 0.55 }, KEYS = ['1', '2', '3'], SLOT = ['slot0', 'slot1', 'slot2'], SPARE = 0xe9dcc2;

/** Round control: ink wash, gold hairline, brush sign. */
HUD.prototype._button = function (key, active) {
  var ui = this.ui, b = this.btn[key], down = this.pressT[key] > 0 || active, r = b.r * (down ? 0.95 : 1);
  ui.circle(b.x, b.y, r, down ? 0xb93c25 : WASH, down ? 0.55 : 0.26, 0, 1.5);
  ui.circle(b.x, b.y, r - 0.5, WHITE, down ? 0.9 : 0.34, 0.9);
  ui.icon(b.icon, b.x, b.y, b.r * 1.06, WHITE, 0.92, 0, OL);
};

HUD.prototype._controls = function () {
  var ui = this.ui, p = this.m.player, st = this.stick, def = p.cur().def;
  // move stick: a faint home ring when idle, ring and knob under the thumb while held
  if (st.id !== -1) {
    var full = st.dx * st.dx + st.dy * st.dy > STICK_R * STICK_R * 0.74;
    ui.circle(st.ox, st.oy, STICK_R + 6, WASH, 0.24, 0, 2);
    ui.circle(st.ox, st.oy, STICK_R + 5, WHITE, 0.42, 1.1);
    ui.circle(st.ox + st.dx, st.oy + st.dy, 20, full ? 0xf3dcae : 0xe9dcc2, 0.8, 0, 1);
  } else {
    var hx = this.homeX, hy = this.homeY;
    ui.circle(hx, hy, STICK_R, WHITE, 0.2, 0.9);
    ui.circle(hx, hy, 5, WHITE, 0.35, 0, 1);
  }
  // fire: the vermilion seal under the right thumb
  var f = this.btn.fire, fd = this.fireHeld || this.pressT.fire > 0, fr = f.r * (fd ? 0.95 : 1);
  ui.circle(f.x, f.y, fr, fd ? 0xd8482c : 0x9c2f1c, fd ? 0.86 : 0.6, 0, 1);
  ui.circle(f.x, f.y, fr - 0.6, 0xffd9c0, fd ? 1 : 0.6, 1);
  ui.icon(def.kind === 'melee' ? 'blade' : 'fire', f.x, f.y, f.r * 1.026, WHITE, 1, 0, OL);
  // auto-fire says that it is there, and lights up while it is the one that shoots
  if (this.m.autoOn && !this.m.settings.classic) {
    var af = this.m.autoShot, aw = ui.measure(T('Auto'), 10.5, 1) + 14;
    ui.rect(f.x - aw / 2, f.y + f.r - 9, aw, 15, af ? 0xffd9c0 : WASH, af ? AUTO1 : AUTO0);
    ui.text(T('Auto'), f.x, f.y + f.r - 1.5, 10.5, af ? 0x7a1d0c : WHITE, tx('c', 1, 0, af ? 1 : 0.85));
  }
  this._button('jump', false);
  this._button('crouch', this.crouchOn || p.sliding);
  if (def.kind !== 'melee') { this._button('ads', this.adsOn); this._button('reload', p.reloading); }
  this._utility(p);
};

/** The tool: ready, on its way back, or, with a Paper Echo in the court, the time left to trade places with it. */
HUD.prototype._utility = function (p) {
  var ui = this.ui, u = this.btn.util, ud = p.util.def, cd = p.util.cd, ec = p.echo, down = this.pressT.util > 0;
  u.icon = ICON_OF[ud.id] || 'orb';
  if (ec) {
    if (ec.t > this.echoMax) this.echoMax = ec.t;
    var pl = ec.live ? 0.8 + 0.2 * Math.sin(this.time * 9) : 0.55;
    ui.circle(u.x, u.y, u.r, down ? 0x6a2a1c : WASH, 0.62, 0, 1);
    ui.arc(u.x, u.y, u.r, 2.6, 0, M.TAU * M.clamp01(ec.t / this.echoMax), WHITE, pl);
    ui.icon('swap', u.x, u.y, u.r * 1.12, WHITE, ec.live ? 1 : 0.6, 0, OL);
    ui.text(T('Swap'), u.x, u.y - u.r - 9, 11.5, WHITE, tx('c', 1, 0.6, pl));
    return;
  }
  var ready = cd <= 0;
  ui.circle(u.x, u.y, u.r, down ? 0x6a2a1c : WASH, down ? 0.62 : 0.42, 0, 1);
  ui.circle(u.x, u.y, u.r - 0.5, WHITE, ready ? 0.95 : 0.24, ready ? 1.6 : 1.1);
  ui.icon(u.icon, u.x, u.y, u.r * 1.12, WHITE, ready ? 1 : 0.34, 0, OL);
  if (ready) return;
  ui.arc(u.x, u.y, u.r, 2.4, 0, M.TAU * M.clamp01(1 - cd / ud.cd), WHITE, 0.85);
  var c = Math.ceil(cd);
  if (c !== this._cd) { this._cd = c; this._cds = String(c); }
  ui.text(this._cds, u.x, u.y, 16, WHITE, tx('c', 2, 0.65));
};

/** The controls in their places, for the settings and the pause sheet: seen for a moment after their side or size has changed. */
HUD.sample = function (ui, settings, a) {
  var h = SAMPLE, k, b;
  h.ui = ui; h.m.settings = settings; h._layout();
  for (k in h.btn) {
    b = h.btn[k];
    ui.circle(b.x, b.y, b.r, k === 'fire' ? 0x7a2115 : WASH, 0.8 * a, 0, 1); ui.circle(b.x, b.y, b.r - 0.5, GOLD, a, 1.1);
    ui.icon(b.icon, b.x, b.y, b.r * 1.1, WHITE, a);
  }
  ui.circle(h.homeX, h.homeY, STICK_R, WASH, 0.6 * a, 0, 1); ui.circle(h.homeX, h.homeY, STICK_R, GOLD, a, 1.1); ui.circle(h.homeX, h.homeY, 17, WHITE, 0.6 * a, 0, 1);
};
HUD.STICK_R = STICK_R;
var SAMPLE = Object.create(HUD.prototype);
SAMPLE.m = { settings: null }; SAMPLE.btn = {}; SAMPLE.slotR = []; SAMPLE.pauseR = { x: 0, y: 0, w: 34, h: 34 };

/** Slider for the size of the buttons, 85 to 120 %, with its value in front. */
HUD.sizeSlider = function (ui, settings, x, y, w) {
  settings.btnScale = Math.round(85 + 35 * ui.slider('btn', x, y, w, (settings.btnScale - 0.85) / 0.35)) / 100;
  ui.text(Math.round(settings.btnScale * 100) + '%', x - 17, y + 11, 11, C.soft, { al: 'r', st: 1 });
};

require('./hud2')(HUD);
require('./hud_run')(HUD);
require('./hud_yard')(HUD);

module.exports = HUD;
