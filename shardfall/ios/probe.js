/**
 * Test builds of the iOS app only (copied by copy-game.sh, put into the page before anything else by Rehearsal.swift when the app is started
 * with -probe). It changes nothing in the game. It writes down what a test without eyes has to know: which buttons are on the screen and
 * where, what the hero does, how many fingers the page felt, how loud the game is, which addresses it asked for.
 * SHARDFALLUITests/PlayTests.swift reads it and answers with real touches.
 */
(function () {
  'use strict';
  var touches = { most: 0, begun: 0, ended: 0, taken: 0 }, asked = {}, foreign = [], ears = [], now = null, last = null, wrapped = null, frames = 0, peak = 0, went = { hide: 0, show: 0 }, door = null, ready = 0;

  /* ---- fingers */
  function count(e) { touches.most = Math.max(touches.most, e.touches.length); }
  addEventListener('touchstart', function (e) { touches.begun++; count(e); }, { capture: true, passive: true });
  addEventListener('touchmove', count, { capture: true, passive: true });
  addEventListener('touchend', function () { touches.ended++; }, { capture: true, passive: true });
  addEventListener('touchcancel', function () { touches.taken++; }, { capture: true, passive: true });

  /* ---- addresses: everything has to come out of the app itself */
  function ask(url) {
    var kind = String(new URL(String(url && url.url || url), location.href).protocol);
    asked[kind] = (asked[kind] || 0) + 1;
    if (!/^(data|blob|about):$/.test(kind) && kind !== location.protocol && foreign.length < 5) foreign.push(String(url).slice(0, 120));
  }
  var get = window.fetch, open = XMLHttpRequest.prototype.open, src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  window.fetch = function (u) { ask(u); return get.apply(this, arguments); };
  XMLHttpRequest.prototype.open = function (m, u) { ask(u); return open.apply(this, arguments); };
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: true, get: src.get, set: function (u) { ask(u); src.set.call(this, u); } });
  if (window.WebSocket) { var WS = window.WebSocket; window.WebSocket = function (u, p) { ask(u); return p ? new WS(u, p) : new WS(u); }; }
  if (navigator.sendBeacon) navigator.sendBeacon = function (u) { ask(u); return false; };

  /* ---- loudness: whatever goes to the loudspeaker is measured on the way */
  var plug = window.AudioNode && AudioNode.prototype.connect;
  if (plug) AudioNode.prototype.connect = function (to) {
    var r = plug.apply(this, arguments), c = this.context, i;
    if (to && c && to === c.destination) {
      for (i = 0; i < ears.length; i++) if (ears[i].context === c) break;
      if (i === ears.length) ears.push(c.createAnalyser());
      plug.call(this, ears[i]);
    }
    return r;
  };
  setInterval(function () {
    ears.forEach(function (a) { var b = new Uint8Array(a.fftSize), i, m = 0; a.getByteTimeDomainData(b); for (i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i] - 128) / 128); peak = Math.max(peak, m); });
  }, 100);

  /* ---- buttons: the game draws them itself, so the page has none. What asks for a tap is one, and the words drawn on it are its name */
  function wrap(ui) {
    var tapped = ui.tapped, text = ui.text, begin = ui.begin;
    ui.begin = function () { if (now) last = now; now = { boxes: [], words: [] }; frames++; follow(); return begin.apply(ui, arguments); };
    ui.tapped = function (x, y, w, h, bare) { if (now && ui.inputOn && !bare && ui._visible(x + w / 2, y + h / 2)) now.boxes.push([x, y, w, h]); return tapped.apply(ui, arguments); };
    ui.text = function (s, x, y) { if (now && s !== undefined && s !== null) now.words.push([String(s), x, y]); return text.apply(ui, arguments); };
    wrapped = ui; now = last = null;
  }

  /* ---- what the hero has done since the duel began: a jump is over before a test can look again */
  var did = null, whose = null;
  function follow() {
    var m = window.__game && window.__game.match, p = m && m.player, a;
    if (!p) return;
    if (whose !== m) { whose = m; did = { walked: 0, turned: 0, shots: 0, jumps: 0, slides: 0, aims: 0, reloads: 0, both: 0, slots: [] }; did.was = null; }
    a = { x: p.x, z: p.z, yaw: p.yaw, ammo: p.cur().ammo, slot: p.slot, up: p.vy > 2, low: !!(p.crouching || p.sliding), ads: p.ads > 0.6, re: !!p.reloading };
    var w = did.was, dx, turn;
    if (w && m.phase === 'live' && !m.paused) {
      dx = Math.sqrt((a.x - w.x) * (a.x - w.x) + (a.z - w.z) * (a.z - w.z)); turn = Math.abs(a.yaw - w.yaw);
      if (dx < 1) did.walked += dx;                       // more is a new start, not a step
      if (turn < 1) did.turned += turn;
      if (dx > 0.01 && turn > 0.002) did.both++;           // moves and turns in the same picture: two fingers at work
      if (a.slot === w.slot && a.ammo < w.ammo) did.shots += w.ammo - a.ammo;
      if (a.up && !w.up) did.jumps++;
      if (a.low && !w.low) did.slides++;
      if (a.ads && !w.ads) did.aims++;
      if (a.re && !w.re) did.reloads++;
      if (did.slots.indexOf(a.slot) < 0) did.slots.push(a.slot);
    }
    did.was = a;
  }

  /* ---- the app tells the page when it leaves the screen and when it is back */
  function listen() {
    var tell = window.__native;
    if (!tell || tell === door) return;
    door = window.__native = function (what) { if (went[what] !== undefined) went[what]++; return tell.apply(this, arguments); };
  }

  function near(v, k) { return Math.round(v * k) / k; }
  function buttons(s) {
    var seen = {}, out = [];
    (last ? last.boxes : []).forEach(function (b) {
      var k = b.map(Math.round).join(), t;
      if (seen[k]) return;
      seen[k] = 1;
      t = last.words.filter(function (w) { return w[1] >= b[0] - 2 && w[1] <= b[0] + b[2] + 2 && w[2] >= b[1] - 2 && w[2] <= b[1] + b[3] + 2; }).map(function (w) { return w[0]; }).join(' ');
      out.push({ t: t, x: near((b[0] + b[2] / 2) * s, 1), y: near((b[1] + b[3] / 2) * s, 1), w: near(b[2] * s, 1), h: near(b[3] * s, 1) });
    });
    return out;
  }

  window.__probe = function () {
    var g = window.__game, app = window.__app, m = g && g.match, p = m && m.player, o, k, s, d;
    if (g && g.ui && g.ui !== wrapped) wrap(g.ui);
    listen();
    if (!ready && g && g.state !== 'boot') ready = performance.now();
    s = g && g.ui ? g.ui.s : 1;
    o = { state: g ? g.state : 'loading', screen: g && g.screens ? g.screens.screen : '', frames: frames, size: [innerWidth, innerHeight], inset: app ? app.inset() : [], errors: app ? app.errors.slice(0, 3) : [], broken: g ? g.errors : 0,
      ready: near(ready / 1000, 10), went: went, touches: touches, asked: asked, foreign: foreign, sound: app ? app.sounds.map(function (c) { return c.state; }) : [], loud: near(peak, 1000), quality: g ? g.quality : -1, buttons: g && g.state !== 'match' ? buttons(s) : [] };
    peak = 0;
    d = window.__req && window.__req('js/save.js').d;
    if (d) o.saved = { matches: d.matches, tutorial: d.tutorial, xp: d.xp, lvl: d.lvl, seen: d.story && d.story.seen, music: near(d.settings.music, 100) };
    if (p) {
      if (m.paused || m.phase === 'camp' || m.phase === 'victory') o.buttons = buttons(s);
      o.match = { phase: m.phase, paused: !!m.paused, x: near(p.x, 100), y: near(p.y, 100), z: near(p.z, 100), yaw: near(p.yaw, 1000), pitch: near(p.pitch, 1000), hp: Math.round(p.hp), slot: p.slot, ammo: p.cur().ammo, reloading: p.reloading > 0 || p.reloading === true, ads: near(p.ads, 100), low: !!p.crouching, score: [m.score.a, m.score.b], court: g.court.id, tip: m.hud.tut.step };
      if (did && whose === m) o.did = { walked: near(did.walked, 100), turned: near(did.turned, 100), shots: did.shots, jumps: did.jumps, slides: did.slides, aims: did.aims, reloads: did.reloads, both: did.both, slots: did.slots };
      o.at = {};
      for (k in m.hud.btn) o.at[k] = [near(m.hud.btn[k].x * s, 1), near(m.hud.btn[k].y * s, 1), near(m.hud.btn[k].r * s, 1)];
      o.at.pause = [near((m.hud.pauseR.x + m.hud.pauseR.w / 2) * s, 1), near((m.hud.pauseR.y + m.hud.pauseR.h / 2) * s, 1), near(m.hud.pauseR.w / 2 * s, 1)];
      m.hud.slotR.forEach(function (r, i) { o.at['slot' + i] = [near((r.x + r.w / 2) * s, 1), near((r.y + r.h / 2) * s, 1), near(r.h / 2 * s, 1)]; });
      o.at.stick = [near(m.hud.homeX * s, 1), near(m.hud.homeY * s, 1), 40];
    }
    return JSON.stringify(o);
  };
})();
