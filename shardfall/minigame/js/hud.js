'use strict';
/**
 * In-match HUD: multi-touch controls (floating move stick, drag-to-look, action buttons),
 * keyboard + mouse for the PC client, and every on-screen readout during a match.
 */
var M = require('./math');
var D = require('./data');
var P = require('./platform');
var UI = require('./ui');
var Assets = require('./assets');
var Audio = require('./audio');
var T = require('./i18n');

var C = UI.COL;
var STICK_R = 50;
var _p = [0, 0, 0];

function HUD(match, ui) {
  this.m = match;
  this.ui = ui;
  this.inp = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, crouch: false, reload: false, slot: -1, util: false, pause: false, skip: false };
  this.touches = {};
  this.stick = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
  this.fireHeld = false;
  this.crouchOn = false;
  this.adsOn = false;
  this.wasSliding = false;
  this.wasLocked = false;
  this.lastSlot = 0;
  this.btn = {};
  this.slotR = [];
  this.pauseR = { x: 0, y: 0, w: 34, h: 34 };
  this.pressT = {};

  this.hit = { t: 0, head: false, kill: false };
  this.flashCol = 0xffffff; this.flashA = 0;
  this.hurts = [];
  this.hurtA = 0;
  this.nums = [];
  this.banner = null;
  this.medalQ = [];     // medal pills waiting on screen
  this.ann = null;      // big event call-out: shard incoming, Overdrive
  this.combo = 0; this.comboT = 0;
  this.goT = 0;
  this.roundMsg = null;
  this.death = null;
  this.victory = null;
  this.hpShown = D.MAX_HP; this.hpLag = D.MAX_HP;
  this.tut = { step: match.firstMatch ? 0 : 99, t: 0, moved: 0, looked: 0 };
  this.confirmLeave = false;
  this.time = 0;
  this._layout();
}

/* ------------------------------------------------------------------ layout */

HUD.prototype._layout = function () {
  var ui = this.ui, W = ui.W, H = ui.H, sr = ui.safeR, sb = Math.min(ui.safeB, 12), sl = ui.safeL;
  var fx = W - sr - 86, fy = H - sb - 92;
  var b = this.btn;
  b.fire = { x: fx, y: fy, r: 38, icon: 'fire' };
  b.jump = { x: fx + 46, y: fy - 80, r: 27, icon: 'jump' };
  b.reload = { x: fx - 18, y: fy - 86, r: 20, icon: 'reload' };
  b.ads = { x: fx - 74, y: fy - 36, r: 25, icon: 'aim' };
  b.crouch = { x: fx - 70, y: fy + 38, r: 24, icon: 'slide' };
  b.util = W < 740 ? { x: fx - 130, y: fy - 12, r: 23, icon: 'orb' } : { x: fx - 134, y: fy + 34, r: 24, icon: 'orb' };   // narrow phones: clear of the ammo read-out
  this.pauseR.x = sl + 10; this.pauseR.y = 8;
  var cw = 54, gap = 6, x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = H - sb - 44;
  for (var i = 0; i < 3; i++) this.slotR[i] = { x: x0 + i * (cw + gap), y: y0, w: cw, h: 36 };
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

HUD.prototype.releaseAll = function () {
  this.touches = {};
  this.stick.id = -1; this.stick.dx = 0; this.stick.dy = 0;
  this.fireHeld = false;
};

/* ------------------------------------------------------------------- input */

HUD.prototype.readInput = function (dt) {
  var inp = this.inp, m = this.m, ui = this.ui, s = ui.s, ev = P.events, i, e;
  inp.lookX = 0; inp.lookY = 0; inp.jump = false; inp.reload = false; inp.slot = -1; inp.util = false; inp.pause = false; inp.skip = false;
  this._layout();
  var cine = m.phase === 'intro' || m.phase === 'victory';
  var W = ui.W, H = ui.H;

  if (!m.paused) {
    for (i = 0; i < ev.length; i++) {
      e = ev[i];
      var x = e.x / s, y = e.y / s, t;
      if (e.t === 's') {
        if (cine) { inp.skip = true; continue; }
        var role = this._hit(x, y);
        if (role === 'pause') { inp.pause = true; continue; }
        if (role && role.charAt(0) === 's' && role.length === 5) { inp.slot = +role.charAt(4); continue; }
        if (!role) {
          if (x < W * 0.4 && this.stick.id === -1) {
            role = 'stick';
            this.stick.id = e.id;
            this.stick.ox = M.clamp(x, ui.safeL + 46, W * 0.4); this.stick.oy = M.clamp(y, 70, H - 46);
            this.stick.dx = x - this.stick.ox; this.stick.dy = y - this.stick.oy;
          } else {
            role = 'look';
            if (P.hasKeyboard && m.phase !== 'roundEnd' && m.player.alive) P.requestPointerLock();
          }
        } else {
          this.pressT[role] = 0.18;
          if (role === 'fire') this.fireHeld = true;
          else if (role === 'jump') { inp.jump = true; this.crouchOn = false; }
          else if (role === 'crouch') this.crouchOn = !this.crouchOn;
          else if (role === 'ads') this.adsOn = !this.adsOn;
          else if (role === 'reload') inp.reload = true;
          else if (role === 'util') inp.util = true;
        }
        this.touches[e.id] = { role: role, x: x, y: y };
      } else {
        t = this.touches[e.id];
        if (!t) continue;
        if (t.role === 'stick') {
          this.stick.dx = x - this.stick.ox; this.stick.dy = y - this.stick.oy;
        } else {
          inp.lookX += x - t.x; inp.lookY += y - t.y;
          this.tut.looked += Math.abs(x - t.x);
        }
        t.x = x; t.y = y;
        if (e.t === 'e') {
          if (t.role === 'stick') { this.stick.id = -1; this.stick.dx = 0; this.stick.dy = 0; }
          else if (t.role === 'fire') this.fireHeld = false;
          delete this.touches[e.id];
        }
      }
    }
  }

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
      else if (code === 'KeyR') inp.reload = true;
      else if (code === 'Digit1') inp.slot = 0;
      else if (code === 'Digit2') inp.slot = 1;
      else if (code === 'Digit3') inp.slot = 2;
      else if (code === 'KeyQ' || code === 'KeyE' || code === 'KeyG' || code === 'KeyF') inp.util = true;
    }
  }
  if (P.mouse.locked) {
    if (!m.paused) { inp.lookX += P.mouse.dx * 0.5; inp.lookY += P.mouse.dy * 0.5; }
    fireMouse = P.mouse.left; adsMouse = P.mouse.right;
    this.wasLocked = true;
  } else if (this.wasLocked) {
    // pointer lock lost (Esc in a browser): open the pause menu instead of leaving the player helpless
    this.wasLocked = false;
    if (!m.paused && m.phase === 'live' && m.player.alive) inp.pause = true;
  }
  P.mouse.dx = 0; P.mouse.dy = 0;

  inp.mx = mx; inp.my = my;
  inp.fire = !m.paused && (this.fireHeld || fireMouse);
  inp.ads = this.adsOn || adsMouse;
  inp.crouch = this.crouchOn || crouchKey;
  this.tut.moved += (Math.abs(mx) + Math.abs(my)) * dt;
};

/* ------------------------------------------------------------------ events */

HUD.prototype.flash = function (col, a) { this.flashCol = col; this.flashA = Math.max(this.flashA, a); };
HUD.prototype.hitMarker = function (head, kill) { this.hit.t = kill ? 0.45 : 0.22; this.hit.head = head; this.hit.kill = kill; };
HUD.prototype.damageNumber = function (target, amount, head) {
  for (var i = 0; i < this.nums.length; i++) {
    var n = this.nums[i];
    if (n.target === target && n.t < 0.55) { n.amount += amount; n.t = 0; n.head = n.head || head; n.y = target.y + target.h + 0.25; n.x = target.x; n.z = target.z; return; }
  }
  if (this.nums.length > 10) this.nums.shift();
  this.nums.push({ target: target, x: target.x, y: target.y + target.h + 0.25, z: target.z, amount: amount, head: head, t: 0, ox: M.rand(-12, 12) });
};
HUD.prototype.hurt = function (attacker, amount) {
  if (attacker && attacker !== this.m.player) {
    if (this.hurts.length > 5) this.hurts.shift();
    this.hurts.push({ x: attacker.x, z: attacker.z, t: 1.3 });
  }
  this.hurtA = Math.min(0.7, this.hurtA + amount / 70);
};
HUD.prototype.killBanner = function (target, head) {
  if (this.comboT > 0) this.combo++; else this.combo = 1;
  this.comboT = 5;
  this.banner = { name: target.name, head: head, t: 0, combo: this.combo };
};
HUD.prototype.medal = function (def) {
  if (this.medalQ.length > 5) this.medalQ.shift();
  this.medalQ.push({ def: def, t: -0.18 * this.medalQ.length });
};
HUD.prototype.announce = function (kind, actor) { this.ann = { kind: kind, name: actor ? actor.name : '', t: 0 }; };
HUD.prototype.onRoundStart = function () {
  this.nums.length = 0; this.hurts.length = 0; this.hurtA = 0; this.flashA = 0; this.ann = null;
  this.crouchOn = false; this.adsOn = false; this.death = null; this.roundMsg = null; this.banner = null;
  this.combo = 0; this.comboT = 0;
  this.releaseAll();
};
HUD.prototype.onGo = function () { this.goT = 0.9; };
HUD.prototype.onRoundEnd = function (winner) {
  var m = this.m;
  this.roundMsg = { won: winner === 'a', draw: !winner, t: 0, final: !!m.matchWinner, point: !m.matchWinner && (m.score.a === m.mode.target - 1 || m.score.b === m.mode.target - 1) };
  this.adsOn = false;
};
HUD.prototype.onDeath = function (killer) {
  this.death = { killer: killer, hp: killer ? Math.max(1, Math.round(killer.hp)) : 0, t: 0 };
  this.releaseAll();
  this.adsOn = false; this.crouchOn = false;
};
HUD.prototype.onVictory = function (won) { this.victory = { won: won, t: 0 }; this.releaseAll(); };

HUD.prototype.update = function (dt) {
  var m = this.m, p = m.player, i;
  this.time += dt;
  if (this.hit.t > 0) this.hit.t -= dt;
  this.flashA = Math.max(0, this.flashA - dt * (this.flashA > 0.5 ? 0.9 : 1.6));
  this.hurtA = Math.max(0, this.hurtA - dt * 1.4);
  if (this.goT > 0) this.goT -= dt;
  if (this.comboT > 0) this.comboT -= dt;
  for (i = this.hurts.length - 1; i >= 0; i--) { this.hurts[i].t -= dt; if (this.hurts[i].t <= 0) this.hurts.splice(i, 1); }
  for (i = this.nums.length - 1; i >= 0; i--) { this.nums[i].t += dt; if (this.nums[i].t > 0.9) this.nums.splice(i, 1); }
  if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.4) this.banner = null; }
  for (i = this.medalQ.length - 1; i >= 0; i--) { this.medalQ[i].t += dt; if (this.medalQ[i].t > 2.6) this.medalQ.splice(i, 1); }
  if (this.ann) { this.ann.t += dt; if (this.ann.t > 2.3) this.ann = null; }
  if (this.roundMsg) this.roundMsg.t += dt;
  if (this.death) this.death.t += dt;
  if (this.victory) this.victory.t += dt;
  for (var k in this.pressT) if (this.pressT[k] > 0) this.pressT[k] -= dt;
  this.hpShown = M.damp(this.hpShown, p.hp, 14, dt);
  this.hpLag = p.hp > this.hpLag ? p.hp : M.damp(this.hpLag, p.hp, 2.2, dt);
  // latches
  if (this.wasSliding && !p.sliding) this.crouchOn = false;
  this.wasSliding = p.sliding;
  if (p.slot !== this.lastSlot) { this.lastSlot = p.slot; this.adsOn = false; }
  if (p.cur().def.kind === 'melee' || p.reloading) this.adsOn = false;
  // tutorial progress
  var tu = this.tut;
  if (tu.step < 99 && m.phase === 'live') {
    tu.t += dt;
    if (tu.step === 0 && (tu.moved > 1.2 || tu.t > 7)) { tu.step = 1; tu.t = 0; }
    else if (tu.step === 1 && (tu.looked > 260 || tu.t > 7)) { tu.step = 2; tu.t = 0; }
    else if (tu.step === 2 && tu.t > 6) { tu.step = 3; tu.t = 0; }
    else if (tu.step === 3 && tu.t > 6) { tu.step = 4; tu.t = 0; }
    else if (tu.step === 4 && (tu.t > 7 || p.djumpT > 0)) { tu.step = 99; }
  }
};

/* -------------------------------------------------------------------- draw */

function teamCol(a) { return a.friendly ? C.ally : C.enemy; }

HUD.prototype.draw = function () {
  var ui = this.ui, m = this.m, p = m.player, W = ui.W, H = ui.H, cx = W / 2, cy = H / 2;
  var phase = m.phase, play = phase === 'countdown' || phase === 'live' || phase === 'roundEnd';
  var fp = m.fpView && play;
  var def = p.cur().def;

  if (play) this._worldTags();

  // scope
  var scoped = fp && def.scope && p.ads > 0.8;
  if (scoped) {
    var sr = H * 0.44;
    ui.circle(cx, cy, sr + 900, 0x000000, 1, 900);
    ui.circle(cx, cy, sr, 0x05080f, 0.9, 3);
    ui.line(cx - sr, cy, cx - 14, cy, 1.2, 0x0a0f18, 0.9); ui.line(cx + 14, cy, cx + sr, cy, 1.2, 0x0a0f18, 0.9);
    ui.line(cx, cy - sr, cx, cy - 14, 1.2, 0x0a0f18, 0.9); ui.line(cx, cy + 14, cx, cy + sr, 1.2, 0x0a0f18, 0.9);
    ui.circle(cx, cy, 1.6, m.onTarget ? C.red : 0xffffff, 1);
  }

  // damage / low health / stun overlays
  if (play && p.alive) {
    var low = p.hp < 50 ? (1 - p.hp / 50) * (0.28 + 0.1 * Math.sin(this.time * 6)) : 0;
    var va = Math.min(0.75, this.hurtA + low);
    if (va > 0.01) ui.vignette(0xff1f3a, va, 0.55, 1.25);
    if (p.healLeft > 0) ui.vignette(0x39f59a, 0.22, 0.6, 1.3);
    if (p.stun > 0) ui.rect(0, 0, W, H, 0xe6f2ff, { a: Math.min(0.55, p.stun * 0.3) });
  }
  if (this.flashA > 0.01) ui.rect(0, 0, W, H, this.flashCol, { a: Math.min(0.9, this.flashA) });

  if (fp && p.alive) this._crosshair(scoped);
  if (play) this._hurtArcs();

  if (play) {
    this._scoreboard();
    this._events();
    this._feed();
    if (p.alive) { this._status(); if (!P.mouse.locked) this._controls(); }
    else this._deathPanel();
    // pause button
    var pr = this.pauseR;
    ui.rect(pr.x, pr.y, pr.w, pr.h, 0x0a1020, { r: 8, a: 0.5 });
    ui.rect(pr.x, pr.y, pr.w, pr.h, 0xffffff, { r: 8, a: 0.25, stroke: 1 });
    ui.icon('pause', pr.x + pr.w / 2, pr.y + pr.h / 2, 15, 0xffffff, 0.9);
  }

  this._banners();
  if (phase === 'intro') this._intro();
  if (phase === 'victory') this._victory();
  if (phase === 'live' && p.alive && this.tut.step < 99) this._tutorial();
  if (m.paused) this._pause();
};

/** Name tags, enemy health bars and floating damage numbers projected from world space. */
HUD.prototype._worldTags = function () {
  var ui = this.ui, m = this.m, p = m.player, cam = m.cam, W = ui.W, H = ui.H, i;
  for (i = 0; i < m.actors.length; i++) {
    var a = m.actors[i];
    if (!a.alive || (a === p && m.fpView)) continue;
    var showAlly = a.friendly;
    var showEnemy = !a.friendly && a.lastHurtBy === p && a.lastHurtT < 2.5;
    // rivals in plain sight get a small red marker, so friend and foe read at a glance on a phone
    var showMark = !a.friendly && !showEnemy && m.world.clear(cam.pos[0], cam.pos[1], cam.pos[2], a.x, a.y + a.h * 0.85, a.z);
    if (!showAlly && !showEnemy && !showMark) continue;
    if (!cam.project(_p, a.x, a.y + a.h + 0.32, a.z)) continue;
    var x = _p[0] * W, y = _p[1] * H, dist = _p[2];
    if (x < -40 || x > W + 40 || y < -20 || y > H + 20) continue;
    var k = M.clamp(9 / dist, 0.55, 1.1), col = teamCol(a);
    if (showMark) { ui.icon('tri', x, y + 2 * k, 8 * k, col, 0.9); continue; }
    var bw = 44 * k;
    ui.rect(x - bw / 2, y - 3 * k, bw, 4.5 * k, 0x05080f, { r: 2, a: 0.7 });
    ui.rect(x - bw / 2, y - 3 * k, Math.max(1, bw * a.hp / D.MAX_HP), 4.5 * k, col, { r: 2 });
    if (showAlly) {
      ui.text(a.name, x, y - 11 * k, 10, col, { al: 'c', sh: 0.7, sc: k });
      ui.icon('tri', x, y + 6 * k, 7 * k, col, 0.9);
    }
  }
  for (i = 0; i < this.nums.length; i++) {
    var n = this.nums[i];
    if (!cam.project(_p, n.x, n.y + n.t * 0.9, n.z)) continue;
    var t = n.t, sc = t < 0.12 ? M.lerp(1.7, 1, t / 0.12) : 1, al = t > 0.55 ? 1 - (t - 0.55) / 0.35 : 1;
    ui.text(String(n.amount), _p[0] * W + n.ox, _p[1] * H, n.head ? 18 : 14, n.head ? C.gold : 0xffffff, { al: 'c', st: 2, sh: 0.8, a: al, sc: sc });
  }
};

HUD.prototype._crosshair = function (scoped) {
  var ui = this.ui, m = this.m, p = m.player, cx = ui.W / 2, cy = ui.H / 2, def = p.cur().def;
  var col = m.onTarget ? 0xff5a5a : 0xffffff, a = 0.95;
  if (!scoped) {
    if (def.kind === 'melee') {
      ui.circle(cx, cy, 9, col, 0.8, 1.6);
      ui.circle(cx, cy, 1.5, col, 0.9);
    } else {
      var gap = Math.tan(p.spread() * M.DEG) / Math.tan(m.cam.fovY / 2) * ui.H / 2;
      gap = M.clamp(gap, 3, 70) + 2;
      var len = def.kind === 'shotgun' ? 5 : 7, w = 2;
      if (def.scope) { ui.circle(cx, cy, gap, col, 0.55, 1.4); }
      else {
        ui.rect(cx - gap - len - 0.8, cy - w / 2 - 0.8, len + 1.6, w + 1.6, 0x000000, { a: 0.35, r: 1 });
        ui.rect(cx + gap - 0.8, cy - w / 2 - 0.8, len + 1.6, w + 1.6, 0x000000, { a: 0.35, r: 1 });
        ui.rect(cx - w / 2 - 0.8, cy - gap - len - 0.8, w + 1.6, len + 1.6, 0x000000, { a: 0.35, r: 1 });
        ui.rect(cx - w / 2 - 0.8, cy + gap - 0.8, w + 1.6, len + 1.6, 0x000000, { a: 0.35, r: 1 });
        ui.rect(cx - gap - len, cy - w / 2, len, w, col, { a: a, r: 1 });
        ui.rect(cx + gap, cy - w / 2, len, w, col, { a: a, r: 1 });
        ui.rect(cx - w / 2, cy - gap - len, w, len, col, { a: a, r: 1 });
        ui.rect(cx - w / 2, cy + gap, w, len, col, { a: a, r: 1 });
      }
      ui.circle(cx, cy, 1.4, col, a);
    }
  }
  // reload ring
  if (p.reloading && def.reload) {
    var t = 1 - p.reloadT / def.reload;
    ui.arc(cx, cy, 22, 2.5, 0, M.TAU, 0x000000, 0.3);
    ui.arc(cx, cy, 22, 2.5, 0, M.TAU * t, C.cyan, 0.95);
    ui.text(T('RELOADING'), cx, cy + 36, 9, 0xffffff, { al: 'c', a: 0.8, sh: 0.6, ls: 1 });
  } else if (def.mag && p.cur().ammo === 0) {
    ui.text(T('EMPTY'), cx, cy + 36, 9, C.red, { al: 'c', sh: 0.6, ls: 1 });
  }
  // hit marker
  var h = this.hit;
  if (h.t > 0) {
    var dur = h.kill ? 0.45 : 0.22, k = 1 - h.t / dur, r0 = 6 + k * 5, r1 = r0 + (h.kill ? 9 : 6), ha = 1 - k * k;
    var hc = h.kill ? C.red : (h.head ? C.gold : 0xffffff), lw = h.kill ? 2.6 : 2;
    for (var i = 0; i < 4; i++) {
      var sx = i < 2 ? 1 : -1, sy = i % 2 ? 1 : -1;
      ui.line(cx + sx * r0, cy + sy * r0, cx + sx * r1, cy + sy * r1, lw, hc, ha);
    }
  }
};

HUD.prototype._hurtArcs = function () {
  var ui = this.ui, p = this.m.player, cx = ui.W / 2, cy = ui.H / 2;
  var yaw = this.m.fpView ? p.yaw : this.m.cam.yaw;
  for (var i = 0; i < this.hurts.length; i++) {
    var h = this.hurts[i];
    var rel = M.angleDiff(yaw, M.yawTo(h.x - p.x, h.z - p.z));
    var a = -rel, al = Math.min(1, h.t / 0.5) * 0.85;
    ui.arc(cx, cy, 74, 5, a - 0.3, a + 0.3, 0xff3040, al);
    ui.arc(cx, cy, 80, 2, a - 0.2, a + 0.2, 0xff8a94, al * 0.8);
  }
};

HUD.prototype._scoreboard = function () {
  var ui = this.ui, m = this.m, W = ui.W, cx = W / 2, y = 6, i;
  var w = 196, h = 30;
  ui.rect(cx - w / 2, y, w, h, 0x0a1020, { r: 8, a: 0.62, skew: -6 });
  ui.rect(cx - w / 2, y + h - 2.5, w / 2 - 28, 2.5, C.ally, { a: 0.9, skew: -0.5 });
  ui.rect(cx + 28, y + h - 2.5, w / 2 - 28, 2.5, C.enemy, { a: 0.9, skew: -0.5 });
  ui.text(String(m.score.a), cx - 44, y + 14, 20, C.ally, { al: 'c', st: 2, sh: 0.5 });
  ui.text(String(m.score.b), cx + 44, y + 14, 20, C.enemy, { al: 'c', st: 2, sh: 0.5 });
  var sec = Math.max(0, Math.ceil(m.roundTime)), ts = Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
  ui.text(m.phase === 'countdown' ? '--:--' : ts, cx, y + 12, 14, sec <= 10 && m.phase === 'live' ? C.red : 0xffffff, { al: 'c', st: 1 });
  ui.text(T('FIRST TO {n}', m.mode.target), cx, y + 24, 7, C.dim, { al: 'c', st: 1, ls: 0.5 });
  // alive pips for each side
  var na = m.teams.a.length;
  for (i = 0; i < na; i++) {
    var a = m.teams.a[i], b = m.teams.b[i];
    ui.circle(cx - 70 - i * 11, y + 14, 3.6, a.alive ? C.ally : 0x30384f, a.alive ? 1 : 0.8);
    ui.circle(cx + 70 + i * 11, y + 14, 3.6, b.alive ? C.enemy : 0x30384f, b.alive ? 1 : 0.8);
  }
  ui.text(T('YOU'), cx - w / 2 - 6, y + 14, 8, C.ally, { al: 'r', st: 1, sh: 0.6, a: 0.9 });
  ui.text(T('AI'), cx + w / 2 + 6, y + 14, 8, C.enemy, { al: 'l', st: 1, sh: 0.6, a: 0.9 });
};

/** Medal pills, event call-outs, the shard marker, the Overdrive timer and the active rule twist. */
HUD.prototype._events = function () {
  var ui = this.ui, m = this.m, p = m.player, W = ui.W, H = ui.H, cx = W / 2, i;
  // medals stack up under the pause button, clear of the banners in the middle
  var y = 52, mx = ui.safeL + 10;
  for (i = 0; i < this.medalQ.length && i < 4; i++) {
    var q = this.medalQ[i], d = q.def, t = q.t;
    if (t < 0) continue;
    var al = t < 0.15 ? t / 0.15 : (t > 2.2 ? 1 - (t - 2.2) / 0.4 : 1), sc = t < 0.2 ? M.lerp(1.6, 1, t / 0.2) : 1;
    var label = T(d.name).toUpperCase(), tw = ui.measure(label, 11, 2) + 62, ox = (1 - M.easeOut(M.clamp01(t / 0.2))) * -40;
    ui.alpha = M.clamp01(al);
    ui.rect(mx + ox, y, tw, 20, 0x0a1020, { r: 10, a: 0.74 });
    ui.rect(mx + ox, y, tw, 20, d.col, { r: 10, a: 0.95, stroke: 1.4 });
    ui.icon(d.icon, mx + ox + 14, y + 10, 12 * sc, d.col);
    ui.text(label, mx + ox + 26, y + 10, 11, 0xffffff, { st: 2, ls: 0.5 });
    ui.text('+' + d.xp, mx + ox + tw - 9, y + 10, 10, C.gold, { al: 'r', st: 2 });
    ui.alpha = 1;
    y += 24;
  }

  var an = this.ann;
  if (an && m.phase === 'live') {
    var e = M.easeOut(M.clamp01(an.t / 0.3)), out = an.t > 1.9 ? 1 - (an.t - 1.9) / 0.4 : 1, title, sub, col;
    if (an.kind === 'shard') { title = T('SHARD INCOMING'); sub = T('Grab it for Overdrive'); col = 0x9ff4ff; }
    else if (an.kind === 'over') { title = T('OVERDRIVE'); sub = T('More damage, more speed'); col = C.gold; }
    else if (an.kind === 'overEnemy') { title = T('RIVAL OVERDRIVE'); sub = an.name; col = C.red; }
    else { title = T('ALLY OVERDRIVE'); sub = an.name; col = C.ally; }
    var yy = H * 0.3;
    ui.alpha = M.clamp01(out) * M.clamp01(an.t / 0.12);
    ui.rect(cx - 150 * e, yy - 15, 300 * e, 30, 0x05080f, { a: 0.5, skew: -12 });
    ui.rect(cx - 150 * e, yy - 15, 300 * e, 2, col, { skew: -1 });
    var tw2 = ui.measure(title, 17, 2) + title.length * 2;
    ui.icon(an.kind === 'shard' ? 'shard' : 'star', cx - tw2 / 2 - 4, yy - 1, 15, col);
    ui.text(title, cx + 12, yy - 1, 17, col, { al: 'c', st: 2, sh: 0.8, ls: 2, sc: M.lerp(1.25, 1, e) });
    ui.text(sub, cx, yy + 25, 9.5, 0xffffff, { al: 'c', st: 1, sh: 0.8, a: 0.9 });
    ui.alpha = 1;
  }

  // where is the shard? a marker that sticks to the screen edge when it is out of view
  var sh = m.shard;
  var ddx = sh ? sh.x - p.x : 0, ddz = sh ? sh.z - p.z : 0, dist = Math.sqrt(ddx * ddx + ddz * ddz);
  if (sh && sh.state !== 'taken' && m.phase === 'live' && p.alive && m.fpView && dist > 5) {
    var vis = m.cam.project(_p, sh.x, sh.y + 2.4, sh.z), sx = _p[0] * W, sy = _p[1] * H;
    if (!vis) { sx = M.angleDiff(p.yaw, M.yawTo(ddx, ddz)) > 0 ? 0 : W; sy = H * 0.45; }
    sx = M.clamp(sx, ui.safeL + 70, W - ui.safeR - 70); sy = M.clamp(sy, 70, H - 120);
    // keep clear of the event banner while it is up
    if (an && m.phase === 'live' && Math.abs(sx - cx) < 172 && sy > H * 0.3 - 36 && sy < H * 0.3 + 50) sy = H * 0.3 + 62;
    var pl = 0.75 + 0.25 * Math.sin(this.time * 7);
    ui.circle(sx, sy, 13, 0x05080f, 0.55);
    ui.circle(sx, sy, 13, 0x9ff4ff, 0.9 * pl, 1.6);
    ui.icon('shard', sx, sy, 13, 0x9ff4ff, 1);
    ui.text(Math.round(dist) + 'm', sx, sy + 21, 9, 0xffffff, { al: 'c', st: 2, sh: 0.8 });
  }

  if (p.alive && p.overT > 0) {
    var s0 = this.slotR[0], s2 = this.slotR[2], ox = s0.x, ow = s2.x + s2.w - s0.x, oy = s0.y - 36;
    var k = M.clamp01(p.overT / D.OVERDRIVE.time);
    ui.rect(ox, oy, ow, 12, 0x05080f, { r: 3, a: 0.55, skew: -3 });
    ui.rect(ox, oy, ow * k, 12, C.gold, { r: 3, c2: 0xff8a2b, skew: -3 });
    ui.icon('star', ox + 9, oy + 6, 9, 0x241400, 1);
    ui.text(T('OVERDRIVE'), ox + 18, oy + 6.5, 8, 0x241400, { st: 2, ls: 1 });
    ui.text(p.overT.toFixed(1), ox + ow - 6, oy + 6.5, 8, 0xffffff, { al: 'r', st: 2, sh: 0.7 });
  }

  if (m.mutId) {
    var md = D.MUTATORS[m.mutId], pr = this.pauseR, name = T(md.name).toUpperCase(), cw = ui.measure(name, 8.5, 2) + 30;
    ui.rect(pr.x + pr.w + 8, pr.y + 7, cw, 20, 0x0a1020, { r: 10, a: 0.55 });
    ui.icon(md.icon, pr.x + pr.w + 21, pr.y + 17, 10, C.gold, 0.95);
    ui.text(name, pr.x + pr.w + 31, pr.y + 17, 8.5, C.gold, { st: 2, ls: 0.5 });
  }
};

HUD.prototype._feed = function () {
  var ui = this.ui, m = this.m, W = ui.W, x1 = W - ui.safeR - 10;
  var y = ui.capsule ? Math.max(46, ui.capsule.b + 8) : 46;
  for (var i = 0; i < m.feed.length && i < 4; i++) {
    var f = m.feed[i], al = f.t > 5 ? 6 - f.t : Math.min(1, f.t / 0.15);
    var vn = f.victim.name, kn = f.killer ? f.killer.name : '';
    var vw = ui.measure(vn, 10, 1), kw = kn ? ui.measure(kn, 10, 1) : 0;
    var iw = 26 + (f.head ? 13 : 0), tw = vw + kw + iw + 16;
    ui.rect(x1 - tw, y, tw, 17, 0x0a1020, { r: 5, a: 0.55 * al });
    ui.text(vn, x1 - 6, y + 8.5, 10, teamCol(f.victim), { al: 'r', a: al });
    var ix = x1 - 6 - vw - iw;
    if (D.WEAPONS[f.weapon] && D.WEAPONS[f.weapon].slot !== 'utility') Assets.drawIcon(ui, f.weapon, ix + 1, y + 2.5, 24, 0xffffff, al);
    else ui.icon('orb', ix + 13, y + 8.5, 11, 0xffffff, al);
    if (f.head) ui.icon('head', ix + 32, y + 8.5, 10, C.gold, al);
    if (kn) ui.text(kn, ix - 4, y + 8.5, 10, teamCol(f.killer), { al: 'r', a: al });
    else ui.icon('skull', ix - 8, y + 8.5, 10, 0xffffff, al);
    y += 20;
  }
};

/** Health, ammo and the three weapon cards at the bottom centre. */
HUD.prototype._status = function () {
  var ui = this.ui, m = this.m, p = m.player, i;
  var s0 = this.slotR[0], s2 = this.slotR[2], x0 = s0.x, x1 = s2.x + s2.w, y = s0.y - 19;
  var hp = Math.max(0, this.hpShown), col = hp > 75 ? 0xffffff : (hp > 40 ? C.gold : C.red);
  ui.icon('plus', x0 + 6, y + 6, 10, col, 0.95);
  ui.text(String(Math.ceil(hp)), x0 + 14, y + 6, 14, col, { st: 2, sh: 0.6 });
  var bx = x0 + 46, bw = x1 - bx - 54;
  ui.rect(bx, y + 1, bw, 10, 0x05080f, { r: 3, a: 0.6, skew: -3 });
  ui.rect(bx, y + 1, bw * M.clamp01(this.hpLag / D.MAX_HP), 10, 0xff6b6b, { r: 3, a: 0.75, skew: -3 });
  ui.rect(bx, y + 1, bw * M.clamp01(hp / D.MAX_HP), 10, hp > 40 ? 0x5df2a6 : C.red, { r: 3, c2: hp > 40 ? 0x2bbf8a : 0xc22a3c, skew: -3 });
  ui.rect(bx, y + 1, bw, 10, 0xffffff, { r: 3, a: 0.3, stroke: 1, skew: -3 });
  var cur = p.cur();
  if (cur.def.mag) {
    var lowAmmo = cur.ammo <= cur.def.mag * 0.25;
    ui.text('/' + cur.def.mag, x1, y + 7, 9, C.dim, { al: 'r', st: 1, sh: 0.6 });
    ui.text(String(cur.ammo), x1 - ui.measure('/' + cur.def.mag, 9, 1) - 2, y + 6, 16, lowAmmo ? C.red : 0xffffff, { al: 'r', st: 2, sh: 0.6 });
  } else {
    ui.icon('blade', x1 - 8, y + 6, 13, 0xffffff, 0.9);
  }
  for (i = 0; i < 3; i++) {
    var r = this.slotR[i], sl = p.slots[i], on = p.slot === i;
    ui.rect(r.x, r.y, r.w, r.h, on ? 0x16305a : 0x0a1020, { r: 6, a: on ? 0.8 : 0.5 });
    ui.rect(r.x, r.y, r.w, r.h, on ? C.cyan : 0xffffff, { r: 6, a: on ? 1 : 0.22, stroke: on ? 1.6 : 1 });
    Assets.drawIcon(ui, sl.id, r.x + 3, r.y + 5, r.w - 6, 0xffffff, on ? 1 : 0.7);
    ui.text(String(i + 1), r.x + 5, r.y + 7, 8, on ? C.cyan : C.dim, { st: 1 });
    if (sl.def.mag) ui.text(String(sl.ammo), r.x + r.w - 4, r.y + r.h - 6, 8, sl.ammo === 0 ? C.red : (on ? 0xffffff : C.dim), { al: 'r', st: 1 });
  }
};

HUD.prototype._button = function (key, col, active) {
  var ui = this.ui, b = this.btn[key], down = this.pressT[key] > 0 || active;
  var r = b.r * (down ? 0.94 : 1);
  ui.circle(b.x, b.y, r, down ? col : 0x0a1020, down ? 0.5 : 0.36);
  ui.circle(b.x, b.y, r, active ? col : 0xffffff, active ? 1 : 0.5, 1.6);
  ui.icon(b.icon, b.x, b.y, b.r * 0.95, active ? col : 0xffffff, 0.92);
};

HUD.prototype._controls = function () {
  var ui = this.ui, m = this.m, p = m.player, st = this.stick, def = p.cur().def;
  // move stick: faint home ring when idle, live ring + knob while held
  if (st.id !== -1) {
    ui.circle(st.ox, st.oy, STICK_R + 6, 0xffffff, 0.08);
    ui.circle(st.ox, st.oy, STICK_R + 6, 0xffffff, 0.35, 1.5);
    var full = Math.sqrt(st.dx * st.dx + st.dy * st.dy) > STICK_R * 0.86;
    ui.circle(st.ox + st.dx, st.oy + st.dy, 21, full ? C.cyan : 0xffffff, 0.55);
    ui.circle(st.ox + st.dx, st.oy + st.dy, 21, 0xffffff, 0.8, 1.5);
  } else {
    var hx = ui.safeL + 92, hy = ui.H - 96;
    ui.circle(hx, hy, STICK_R, 0xffffff, 0.05);
    ui.circle(hx, hy, STICK_R, 0xffffff, 0.2, 1.5);
    ui.circle(hx, hy, 18, 0xffffff, 0.16);
  }
  // fire
  var f = this.btn.fire, fd = this.fireHeld;
  ui.circle(f.x, f.y, f.r * (fd ? 0.94 : 1), fd ? 0xff5a5a : 0x1a0f18, fd ? 0.6 : 0.42);
  ui.circle(f.x, f.y, f.r * (fd ? 0.94 : 1), 0xff7a7a, 0.9, 2);
  ui.icon(def.kind === 'melee' ? 'blade' : 'fire', f.x, f.y, 30, 0xffffff, 0.95);
  this._button('jump', C.cyan, false);
  this._button('crouch', C.cyan, this.crouchOn || p.sliding);
  if (def.kind !== 'melee') {
    this._button('ads', C.gold, this.adsOn);
    this._button('reload', C.cyan, p.reloading);
  }
  // utility with cooldown ring
  var u = this.btn.util, ud = p.util.def, cd = p.util.cd, ready = cd <= 0;
  u.icon = ud.kind === 'heal' ? 'plus' : (ud.kind === 'dash' ? 'bolt' : (ud.id === 'stun' ? 'stun' : 'orb'));
  ui.circle(u.x, u.y, u.r, ready ? 0x143a2e : 0x0a1020, 0.5);
  ui.circle(u.x, u.y, u.r, ready ? C.green : 0xffffff, ready ? 0.95 : 0.3, 1.6);
  ui.icon(u.icon, u.x, u.y, u.r * 0.95, ready ? C.green : 0xffffff, ready ? 1 : 0.35);
  if (!ready) {
    ui.arc(u.x, u.y, u.r, 2.6, 0, M.TAU * (1 - cd / ud.cd), C.green, 0.9);
    ui.text(String(Math.ceil(cd)), u.x, u.y, 13, 0xffffff, { al: 'c', st: 2, sh: 0.8 });
  }
};

HUD.prototype._deathPanel = function () {
  var ui = this.ui, m = this.m, d = this.death, W = ui.W, H = ui.H;
  if (!d) return;
  var a = M.clamp01(d.t / 0.3), w = 250, x = W / 2 - w / 2, y = H - 78;
  ui.alpha = a;
  ui.rect(x, y, w, 44, 0x1a0a12, { r: 8, a: 0.75, skew: -6 });
  ui.rect(x, y, w, 44, C.red, { r: 8, a: 0.8, stroke: 1.2, skew: -6 });
  ui.icon('skull', x + 24, y + 22, 20, C.red);
  if (d.killer) {
    ui.text(T('ELIMINATED BY'), x + 44, y + 14, 9, C.dim, { st: 1, ls: 1 });
    ui.text(d.killer.name, x + 44, y + 29, 15, 0xffffff, { st: 2, maxW: 120 });
    ui.text(d.hp + ' HP', x + w - 16, y + 29, 13, C.enemy, { al: 'r', st: 2 });
    ui.text(T('LEFT'), x + w - 16, y + 14, 8, C.dim, { al: 'r', st: 1, ls: 1 });
  } else {
    ui.text(T('ELIMINATED'), x + 44, y + 22, 15, 0xffffff, { st: 2 });
  }
  var spec = m.specTarget;
  if (spec && spec.friendly && m.phase === 'live') ui.text(T('SPECTATING') + '  ' + spec.name, W / 2, y - 12, 10, C.ally, { al: 'c', st: 1, sh: 0.7, ls: 1 });
  ui.alpha = 1;
};

/** Kill banner, countdown, GO, round result. */
HUD.prototype._banners = function () {
  var ui = this.ui, m = this.m, W = ui.W, H = ui.H, cx = W / 2;
  var b = this.banner;
  if (b && m.phase !== 'victory') {
    var t = b.t, al = t < 0.12 ? t / 0.12 : (t > 2 ? 1 - (t - 2) / 0.4 : 1), sc = t < 0.15 ? M.lerp(1.35, 1, t / 0.15) : 1;
    var y = H * 0.68;
    ui.alpha = M.clamp01(al);
    var label = b.combo >= 3 ? T('TRIPLE DOWN') : (b.combo === 2 ? T('DOUBLE DOWN') : T('ELIMINATED'));
    ui.rect(cx - 110, y - 13, 220, 26, 0x000000, { a: 0.4, a2: 0.4, r: 4, skew: -8, soft: 6 });
    ui.icon(b.head ? 'head' : 'skull', cx - ui.measure(label, 13, 2) * sc / 2 - 14, y - 4, 14, b.head ? C.gold : C.red);
    ui.text(label, cx, y - 4, 13, b.head ? C.gold : 0xffffff, { al: 'c', st: 2, sh: 0.8, sc: sc, ls: 1 });
    ui.text(b.name + (b.head ? '  ·  ' + T('HEADSHOT') : ''), cx, y + 11, 10, C.enemy, { al: 'c', st: 1, sh: 0.8 });
    ui.alpha = 1;
  }
  if (m.phase === 'countdown') {
    var n = Math.ceil(m.phaseT), fr = n - m.phaseT;
    ui.text(T('ROUND {n}', m.round), cx, H * 0.24, 18, 0xffffff, { al: 'c', st: 2, sh: 0.8, ls: 3 });
    if (m.score.a === m.mode.target - 1 || m.score.b === m.mode.target - 1) ui.text(T('MATCH POINT'), cx, H * 0.24 + 20, 10, C.gold, { al: 'c', st: 1, sh: 0.8, ls: 2 });
    if (n >= 1 && n <= 3) ui.text(String(n), cx, H * 0.42, 60, C.cyan, { al: 'c', st: 2, sh: 0.6, sc: M.lerp(1.5, 0.9, M.easeOut(fr)), a: 1 - fr * fr * 0.8 });
  }
  if (this.goT > 0) {
    var g = 1 - this.goT / 0.9;
    ui.text(T('FIGHT!'), cx, H * 0.42, 44, C.gold, { al: 'c', st: 2, sh: 0.6, sc: M.lerp(0.8, 1.5, M.easeOut(g)), a: 1 - g * g, ls: 2 });
  }
  var rm = this.roundMsg;
  if (rm && m.phase === 'roundEnd') {
    var e = M.easeOut(rm.t / 0.35), col = rm.draw ? 0xffffff : (rm.won ? C.cyan : C.red);
    var title = rm.final ? (rm.won ? T('VICTORY') : T('DEFEAT')) : (rm.draw ? T('DRAW') : (rm.won ? T('ROUND WON') : T('ROUND LOST')));
    var yy = H * 0.3;
    ui.alpha = M.clamp01(rm.t / 0.2);
    ui.rect(cx - 190 * e, yy - 24, 380 * e, 48, 0x05080f, { a: 0.6, skew: -14 });
    ui.rect(cx - 190 * e, yy - 24, 380 * e, 2, col, { skew: -1 });
    ui.rect(cx - 190 * e - 13, yy + 22, 380 * e, 2, col, { skew: -1 });
    ui.text(title, cx, yy - 3, rm.final ? 34 : 28, col, { al: 'c', st: 2, sh: 0.7, ls: 3, sc: M.lerp(1.3, 1, e), maxW: 340 });
    ui.text(m.score.a + '  –  ' + m.score.b, cx, yy + 16, 11, 0xffffff, { al: 'c', st: 1, a: 0.9 });
    if (rm.point) ui.text(T('MATCH POINT'), cx, yy + 38, 10, C.gold, { al: 'c', st: 1, sh: 0.8, ls: 2 });
    ui.alpha = 1;
  }
};

HUD.prototype._letterbox = function (k) {
  var ui = this.ui, h = 30 * k;
  ui.rect(0, 0, ui.W, h, 0x000000, { a: 1 });
  ui.rect(0, ui.H - h, ui.W, h, 0x000000, { a: 1 });
};

HUD.prototype._teamCard = function (x, y, w, list, right, k) {
  var ui = this.ui, col = right ? C.enemy : C.ally, rh = 30;
  for (var i = 0; i < list.length; i++) {
    var a = list[i], yy = y + i * (rh + 5), off = (1 - M.easeOut(M.clamp01(k * 1.6 - i * 0.15))) * (right ? 260 : -260), xx = x + off;
    ui.rect(xx, yy, w, rh, 0x0a1020, { r: 6, a: 0.8, skew: right ? 6 : -6 });
    ui.rect(right ? xx + w - 4 : xx, yy, 4, rh, col, { skew: right ? 6 : -6 });
    var tier = D.tierOf(a.rating);
    var tx = right ? xx + w - 14 : xx + 14, al = right ? 'r' : 'l';
    ui.text(a.name, tx, yy + 11, 13, 0xffffff, { al: al, st: 2, maxW: w - 80 });
    ui.text(a.isPlayer ? T('YOU') : (a.title ? T(a.title).toUpperCase() : T('AI')), tx, yy + 23, 8, col, { al: al, st: 1, ls: 1 });
    ui.text(T(tier.name) + tier.roman, right ? xx + 14 : xx + w - 14, yy + 15, 9, tier.col, { al: right ? 'l' : 'r', st: 1 });
  }
};

HUD.prototype._intro = function () {
  var ui = this.ui, m = this.m, W = ui.W, H = ui.H, t = m.introT, vs = t - (m.introLen - m.vsLen);
  var mut = m.mutId ? D.MUTATORS[m.mutId] : null, st = m.story;
  var modeLine = st ? T('THE ASCENT') + '  ·  ' + T('CHAPTER {n}', st.index + 1) + '  ·  ' + T(st.chapter.name).toUpperCase()
    : (m.modeId === 'arcade' ? T('ARCADE') + '  ·  ' + m.mode.tag : T(m.ranked ? 'RANKED' : 'CASUAL') + ' ' + T(m.mode.name).toUpperCase() + '  ·  ' + m.mode.tag);
  this._letterbox(M.easeOut(t / 0.5));
  var map = D.MAPS[m.mapId];
  if (vs < 0) {
    var a = M.clamp01(t / 0.5) * M.clamp01(-vs / 0.3), x = ui.safeL + 28 + (1 - M.easeOut(t / 0.7)) * -40;
    ui.alpha = a;
    ui.rect(x, H - 104, 3, 46, C.cyan);
    ui.text(modeLine, x + 12, H - 98, 10, C.cyan, { st: 1, ls: 2, sh: 0.7 });
    ui.text(T(map.name).toUpperCase(), x + 12, H - 78, 28, 0xffffff, { st: 2, sh: 0.7, ls: 1 });
    ui.text(T(map.desc), x + 12, H - 60, 10, C.dim, { st: 0, sh: 0.7 });
    ui.alpha = 1;
  } else {
    var k = M.clamp01(vs / 0.8), cw = Math.min(240, W * 0.34), n = m.teams.a.length;
    var y0 = H / 2 - (n * 35 - 5) / 2;
    ui.rect(0, 0, W, H, 0x05080f, { a: (st ? 0.55 : 0.28) * M.clamp01(vs / 0.3) });
    this._teamCard(W / 2 - 36 - cw, y0, cw, m.teams.a, false, k);
    this._teamCard(W / 2 + 36, y0, cw, m.teams.b, true, k);
    var s = M.easeOutBack(M.clamp01(vs / 0.45));
    ui.text('VS', W / 2, H / 2, 34, C.gold, { al: 'c', st: 2, sh: 0.8, sc: s });
    var ly = y0 + n * 35 + 16;
    if (st) {
      // the Warden has something to say
      var qa = M.clamp01((vs - 0.7) / 0.5);
      ui.text(T(st.chapter.warden).toUpperCase() + '  ·  ' + T(st.chapter.title).toUpperCase(), W / 2, ly, 9, C.enemy, { al: 'c', st: 1, ls: 1.5, a: qa });
      ui.textWrap('\u201c' + T(st.chapter.intro) + '\u201d', W / 2, ly + 17, 12, 0xffffff, Math.min(430, W - 120), 15, { al: 'c', st: 1, sh: 0.8, a: qa });
      ly += 52;
    }
    if (mut) {
      ui.icon(mut.icon, W / 2 - ui.measure(T(mut.name).toUpperCase(), 11, 2) / 2 - 20, ly, 12, C.gold, k);
      ui.text(T(mut.name).toUpperCase(), W / 2, ly, 11, C.gold, { al: 'c', st: 2, ls: 1.5, a: k });
      ui.text(T(mut.desc), W / 2, ly + 14, 9, 0xffffff, { al: 'c', st: 0, a: k * 0.85, sh: 0.7 });
      ly += 30;
    }
    ui.text(T('FIRST TO {n}', m.mode.target) + '  ·  ' + T('Opponents are AI rivals'), W / 2, ly, 9, C.dim, { al: 'c', st: 1, a: k });
  }
  ui.text(T('TAP TO SKIP'), W - ui.safeR - 20, H - 15, 8, 0xffffff, { al: 'r', st: 1, a: 0.5 + 0.3 * Math.sin(this.time * 4), ls: 1 });
};

HUD.prototype._victory = function () {
  var ui = this.ui, v = this.victory, W = ui.W, H = ui.H, m = this.m;
  if (!v) return;
  this._letterbox(M.easeOut(v.t / 0.5));
  var col = v.won ? C.gold : C.red, e = M.easeOutBack(M.clamp01(v.t / 0.5));
  ui.alpha = M.clamp01(v.t / 0.25);
  ui.text(v.won ? T('VICTORY') : T('DEFEAT'), W / 2, 66, 44, col, { al: 'c', st: 2, sh: 0.8, ls: 5, sc: e, c2: v.won ? 0xff9a3d : 0x9a1f3a });
  ui.text(m.score.a + '  –  ' + m.score.b, W / 2, 96, 14, 0xffffff, { al: 'c', st: 1, sh: 0.8, ls: 2 });
  var names = [], l = m.teams[m.matchWinner];
  for (var i = 0; i < l.length; i++) names.push(l[i].name);
  ui.text(names.join('   ·   '), W / 2, H - 52, 12, v.won ? C.ally : C.enemy, { al: 'c', st: 2, sh: 0.8 });
  ui.alpha = 1;
  if (v.t > 2) ui.text(T('TAP TO CONTINUE'), W / 2, H - 15, 8, 0xffffff, { al: 'c', st: 1, a: 0.5 + 0.3 * Math.sin(this.time * 4), ls: 1 });
};

HUD.prototype._tutorial = function () {
  var ui = this.ui, tu = this.tut, W = ui.W, msg;
  var kb = P.hasKeyboard;
  if (tu.step === 4) msg = T('Tap JUMP again in mid-air for a second hop');
  else if (tu.step === 0) msg = kb ? T('Move with W A S D') : T('Drag the LEFT side of the screen to move');
  else if (tu.step === 1) msg = kb ? T('Click the game to aim with the mouse') : T('Drag the RIGHT side to look around');
  else if (tu.step === 2) msg = this.m.settings.autoFire && !P.mouse.locked ? T('Auto-fire is on: rest the crosshair on a rival') : T('Hold FIRE to shoot. Headshots hit harder');
  else msg = T('Slide while sprinting, and ride launch pads to high ground');
  var a = M.clamp01(tu.t / 0.3), w = ui.measure(msg, 11, 1) + 44;
  ui.alpha = a;
  ui.rect(W / 2 - w / 2, 52, w, 24, 0x0a1020, { r: 12, a: 0.8 });
  ui.rect(W / 2 - w / 2, 52, w, 24, C.cyan, { r: 12, a: 0.9, stroke: 1.2 });
  ui.icon('info', W / 2 - w / 2 + 15, 64, 12, C.cyan);
  ui.text(msg, W / 2 + 9, 64, 11, 0xffffff, { al: 'c', st: 1 });
  ui.alpha = 1;
};

HUD.prototype._pause = function () {
  var ui = this.ui, m = this.m, W = ui.W, H = ui.H, s = m.settings;
  ui.rect(0, 0, W, H, 0x05080f, { a: 0.72 });
  var w = 320, h = 252, x = W / 2 - w / 2, y = H / 2 - h / 2;
  ui.panel(x, y, w, h);
  ui.text(T('PAUSED'), W / 2, y + 22, 18, 0xffffff, { al: 'c', st: 2, ls: 3 });
  ui.text(T('The match waits for you: every rival here is AI.'), W / 2, y + 40, 8.5, C.dim, { al: 'c', st: 0 });
  var ry = y + 62;
  ui.text(T('Look sensitivity'), x + 22, ry + 11, 11, 0xffffff, { st: 1 });
  s.sens = ui.slider('sens', x + 170, ry, 124, s.sens);
  ry += 34;
  ui.text(T('Auto-fire'), x + 22, ry + 11, 11, 0xffffff, { st: 1 });
  s.autoFire = ui.toggle(x + w - 66, ry, s.autoFire);
  ry += 32;
  ui.text(T('Aim assist'), x + 22, ry + 11, 11, 0xffffff, { st: 1 });
  s.aimAssist = ui.toggle(x + w - 66, ry, s.aimAssist);
  ry += 40;
  if (ui.button(x + 22, ry, w - 44, 38, { label: T('RESUME'), icon: 'play', col: C.cyan, glow: true })) {
    this.confirmLeave = false;
    m.g.saveSettings();
    m.setPaused(false);
  }
  ry += 46;
  if (ui.ghost(x + 22, ry, w - 44, 28, { label: this.confirmLeave ? T('Tap again: leaving counts as a loss') : T('Leave match'), icon: 'exit', col: C.red, sel: this.confirmLeave, size: 11 })) {
    if (this.confirmLeave) { m.g.saveSettings(); m.paused = false; m.finish(true); } else this.confirmLeave = true;
  }
};

module.exports = HUD;
