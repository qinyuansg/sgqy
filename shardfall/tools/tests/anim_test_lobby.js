'use strict';
/** The scene behind the menus with a real Actor and ActorView. Screen, sound, save file, world and renderer are stand-ins. */
var fs = require('fs'), path = require('path'), Module = require('module');
var S = require('./anim_stage'), KIT = require('./anim_kit'), Assets = require('../../minigame/js/assets'), Anim = require('../../minigame/js/anim'), M = require('../../minigame/js/math');
var JS = path.join(__dirname, '../../minigame/js'), DT = 1 / 60;

module.exports = function (T) {
  var hidden = {}, handles = {}, weapon0 = Assets.weapon, striker0 = Assets.striker, made = 0;
  function put(name, exp) {
    var f = path.join(JS, name + '.js'), m;
    if (!fs.existsSync(f)) return;
    hidden[f] = require.cache[f] || null;
    m = new Module(f, null); m.filename = f; m.loaded = true; m.exports = exp; require.cache[f] = m;
  }
  function Camera() { this.pos = [0, 0, 0]; this.yaw = this.pitch = this.roll = 0; this.fovY = 1; this.aspect = 2; this.right = [1, 0, 0]; this.up = [0, 1, 0]; this.fwd = [0, 0, -1]; }
  Camera.prototype.lookAt = function (x, y, z) { var p = this.pos; this.yaw = M.yawTo(x - p[0], z - p[2]); this.pitch = M.pitchTo(x - p[0], y - p[1], z - p[2]); };
  Camera.prototype.update = function (a) {
    var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    this.aspect = a; this.fwd = [-sy * cp, sp, -cy * cp]; this.right = [cy, 0, -sy]; this.up = [sy * sp, cp, cy * sp];
  };
  var save = { d: { name: 'x', courier: 'ibis', palette: 'own', loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' } }, fin: {}, finishOf: function (id) { return this.fin[id] || 'stock'; } };
  put('platform', { W: 812, H: 375 }); put('audio', { setListener: function () {} }); put('renderer', { Camera: Camera }); put('save', save);
  put('world', { buildMap: function () { return { meshes: [], env: {}, center: [0, 0, 0], radius: 5, glowLights: [] }; } });
  put('scene', { create: function (r, id) { return { id: id, env: { wind: [1, 0] } }; } });
  S.assets({});
  Assets.weapon = function (id, fin) { var k = id + '|' + fin; return handles[k] || (handles[k] = { id: id, count: 3, bounds: [-0.05, -0.15, -0.6, 0.05, 0.12, 0.2], model: null }); };
  Assets.striker = function () { return {}; };
  delete require.cache[path.join(JS, 'lobby.js')];
  var Lobby = require('../../minigame/js/lobby'), f;
  for (f in hidden) if (hidden[f]) require.cache[f] = hidden[f]; else delete require.cache[f];
  delete require.cache[path.join(JS, 'lobby.js')];

  function lobby() {
    var r = S.recorder(), fx = { halos: null, clear: function () {}, update: function () {}, draw: function () {}, drawSolids: function () {}, build: function () {}, unfold: function () { made++; } }, l;
    r.createMesh = function (d) { return d; }; r.setScene = r.begin = r.render = function () {}; r.lamps = 0; r.addLight = function () { this.lamps++; };
    l = new Lobby({ r: r, fx: fx, ui: { W: 812, H: 375 } });
    l.enter();
    return l;
  }
  function run(l, sec, screen, o, each) {
    for (var i = 0, n = Math.round(sec / DT); i < n; i++) { l.update(DT, screen); l.r.log.length = 0; l.r.lamps = 0; l.render(o || { screen: screen, avatar: screen === 'lobby' || screen === 'style' }); if (each) each(i * DT, l); }
  }
  function count(l, k) { return l.r.log.filter(function (e) { return e.k === k; }).length; }
  function finite(a) { for (var i = 0; i < a.length; i++) if (!isFinite(a[i])) return false; return true; }

  T.test('every screen: courier or not, camera glides inside the lit part of the terrace', function () {
    var l = lobby(), last = null, far = 0, out = 0;
    ['lobby', 'style', 'loadout', 'lobby', 'results', 'missions', 'lobby', 'settings', 'style'].forEach(function (s) {
      run(l, 1.4, s, null, function () {
        var p = l.cam.pos;
        if (p[0] < -0.9 || p[0] > 2.2 || p[1] < 0.6 || p[1] > 2.4 || p[2] < 0.8 || p[2] > 5.3 || !finite(p)) out++;
        if (last) far = Math.max(far, Math.sqrt(Math.pow(p[0] - last[0], 2) + Math.pow(p[1] - last[1], 2) + Math.pow(p[2] - last[2], 2)) / DT);
        last = p.slice();
      });
      T.ok(count(l, 'skin') === (s === 'lobby' || s === 'style' || s === 'results' ? 1 : 0), s + ' drew ' + count(l, 'skin') + ' bodies');
      T.ok(l.r.lamps <= 4, s + ': ' + l.r.lamps + ' lamps');
    });
    T.ok(out === 0, out + ' frames outside'); T.less(far, 1.8, 'fastest camera movement m/s');
    T.info('fastest camera movement ' + far.toFixed(2) + ' m/s');
  });

  T.test('new courier, dye, finish or weapon: the same body goes on, what was chosen comes into the hand', function () {
    var l = lobby(), v, a;
    run(l, 2, 'lobby'); v = l.avatar.view;
    function change(what) { what(); l.refresh(); run(l, 0.05, 'lobby'); a = l.avatar; T.ok(a.view === v && v.a === a, 'one view'); }
    change(function () { save.d.palette = 'glacier'; }); T.ok(a.slot === 0 && a.spawnT > 1, 'dye alone leaves the rest');
    change(function () { save.d.loadout.melee = 'arcblade'; }); T.ok(a.slot === 2 && a.swapT > 0, 'the fan is taken out');
    run(l, 1.5, 'lobby'); T.ok(a.swapT === 0 && v.kit.I.cls === 'fan' && v.kit.I.draw === 0, 'and held');
    change(function () { save.fin.pulsar = 'gold'; }); T.ok(a.slot === 0, 'a new finish is shown');
    made = 0; change(function () { save.d.courier = 'hart'; }); T.ok(a.spawnT < 0.2 && made === 1 && v.kit.id === 'hart', 'the other courier unfolds');
    run(l, 2, 'lobby'); l.enter(); run(l, 0.05, 'lobby'); T.ok(l.avatar.spawnT < 0.2 && l.avatar.view === v, 'unfolds again after a match');
    run(l, 3, 'loadout'); f = v.kit.anim.time; run(l, 1, 'loadout'); T.ok(v.kit.anim.time === f, 'works on although nobody sees him'); run(l, 0.1, 'lobby'); T.ok(v.kit.anim.time > f, 'and goes on when he is seen');
    save.d.courier = 'ibis'; save.d.palette = 'own'; save.d.loadout.melee = 'shiv'; save.fin = {};
  });

  T.test('greeting: weapon on the back, turn to the viewer, one gesture at a time, then at ease again', function () {
    var l = lobby(), names = [], stow = 0;
    run(l, 1, 'lobby'); l.calm = 99;
    ['salute', 'wave', 'letter'].forEach(function (n) {
      l.emote(1.6); run(l, 1.2, 'lobby');
      T.ok(l.clip === n && l.busy > 0 && l.stage.stow > 0.6, 'plays ' + l.clip + ' instead of ' + n);
      l.emote(1.6); T.ok(l.next === '', 'a second tap waits');
      T.less(Math.abs(M.angleDiff(l.avatar.yaw, M.yawTo(l.cam.pos[0], l.cam.pos[2]))), 0.12, 'faces the viewer');
      run(l, 5, 'lobby', null, function () { stow = Math.max(stow, l.stage.stow); });
    });
    run(l, 6, 'lobby'); T.ok(l.stage.stow === 0 && stow === 1 && !l.free, 'weapon in hand again');
    l.emote(1.2); run(l, 1.5, 'lobby'); T.ok(l.clip === 'lobby_glove', 'a look at the new cloth: ' + l.clip);
    run(l, 70, 'lobby', null, function () { if (l.busy > 0 && names.indexOf(l.clip) < 0) names.push(l.clip); });
    T.ok(names.length === 2, 'idle gestures seen in 70 s: ' + names);
  });

  T.test('dragging turns the courier with steps, planted feet stay where they are', function () {
    var l = lobby(), A, slip = 0, was = [null, null], steps = 0, on = [1, 1];
    run(l, 2, 'style'); l.calm = 99; A = l.avatar.view.kit.anim;
    function look() {
      for (var i = 0; i < 2; i++) {
        var F = A.foot[i], p = [F.x, F.z];
        if (F.step >= 0) { if (on[i]) steps++; on[i] = 0; was[i] = null; } else { on[i] = 1; if (was[i]) slip = Math.max(slip, Math.abs(p[0] - was[i][0]) + Math.abs(p[1] - was[i][1])); else was[i] = p; }
      }
    }
    run(l, 0.6, 'style', null, function () { l.turn(1.9 / 36); look(); });
    run(l, 2.5, 'style', null, look);
    T.near(l.avatar.yaw, l.spin, 0.01, 'reached'); T.ok(steps >= 4, steps + ' steps'); T.less(slip, 0.02, 'a planted foot moved');
    T.info(steps + ' steps for 109 degrees, planted feet moved ' + (slip * 1000).toFixed(1) + ' mm');
    run(l, 0.05, 'lobby'); T.less(Math.abs(l.spin - Math.PI), Math.PI, 'goes back the short way');
  });

  T.test('the letter is a real sheet: four panels of 6 x 16 cm, folded flat, gone in the end', function () {
    var l = lobby(), seen = 0, bad = 0, wide = 9, late = 0;
    run(l, 1, 'lobby'); l.next = 'letter'; l.free = true;
    run(l, 7, 'lobby', null, function () {
      var g = l.paper, t = 5 - l.busy, p, i, w;
      if (!g || l.clip !== 'letter' || l.busy <= 0) return;
      p = g.page.pos; if (!finite(p) || !finite(g.page.nrm)) bad++;
      if (count(l, 'cloth') > 2) seen++; else if (t > 0.5 && t < 4) late++;
      if (t < 0.8 || t > 4) return;
      for (i = 0; i < 4; i++) { w = Math.sqrt(Math.pow(p[i * 12] - p[i * 12 + 3], 2) + Math.pow(p[i * 12 + 1] - p[i * 12 + 4], 2) + Math.pow(p[i * 12 + 2] - p[i * 12 + 5], 2)); if (Math.abs(w - 0.06) > 0.001) bad++; }
      if (t > 2.1) wide = Math.min(wide, Math.sqrt(Math.pow(p[0] - p[39], 2) + Math.pow(p[1] - p[40], 2) + Math.pow(p[2] - p[41], 2)));
    });
    T.ok(seen > 200 && !late, seen + ' frames, ' + late + ' without'); T.ok(!bad, bad + ' bent panels'); T.less(wide, 0.03, 'not folded');
    run(l, 1, 'lobby'); T.ok(count(l, 'cloth') === 2, 'letter still there');
  });

  T.test('results: proud or downcast', function () {
    var l = lobby(), o = [0, 0, 0], y = [0, 0], i;
    function show(sec, i) { run(l, sec, 'results', { screen: 'results', avatar: false, won: !i }); return l.avatar.view.kit.anim.actName; }
    for (i = 0; i < 2; i++) {
      l.enter();
      if (!i) T.ok(show(1, 0) === 'salute', 'the winner greets first');
      T.ok(show(3.5, i) === (i ? 'dejected' : 'victory'), l.avatar.view.kit.anim.actName); y[i] = l.avatar.view.socket('head', o)[1];
    }
    T.ok(y[0] > y[1] + 0.03, 'head at ' + y);
    run(l, 1, 'lobby'); T.ok(l.avatar.view.kit.anim.actEnd < 1e8, 'and over on the next screen');
  });

  T.test('weapon on show: fits the width it is given, small ones look smaller', function () {
    var l = lobby(), box = { pulsar: [-0.06, -0.14, -0.62, 0.06, 0.26, 0.3], shiv: [-0.02, -0.05, -0.17, 0.02, 0.03, 0.12], arcblade: [-0.02, -0.1, -0.2, 0.02, 0.05, 0.15], medi: [-0.05, -0.1, -0.05, 0.05, 0.1, 0.05] }, FAN = [-0.25, -0.09, -0.02, 0.25, 0.27, 0.02], W = {};
    function width(e, b, up) { // widest (or, with up, highest) reach in units of the interface
      var hh = Math.tan(l.cam.fovY / 2), a = 1e9, z = -1e9, i, p, c = l.cam, x, d, m = e.mat, q = up ? c.up : c.right;
      for (i = 0; i < 8; i++) { p = [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]; p = [0, 1, 2].map(function (k) { return m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k] - c.pos[k]; });
        d = p[0] * c.fwd[0] + p[1] * c.fwd[1] + p[2] * c.fwd[2]; x = (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / d / hh / c.aspect; a = Math.min(a, x); z = Math.max(z, x); }
      return (z - a) / 2 * 812;
    }
    Object.keys(box).forEach(function (id) {                                                    // it sways with a period of 11.4 s: one whole of them is looked at
      var h = Assets.weapon(id, 'stock'), wide = 0, o = { screen: 'loadout', preview: { id: id, finish: 'stock', x: 520, y: 140, w: 240 } };
      h.bounds = box[id]; h.model = null; run(l, 0.5, 'loadout', o); T.ok(count(l, 'mesh') === 1, id + ': stand-in');
      h.model = { name: id, nodes: [{}], clips: { Idle: { dur: 2, tr: [] }, Open: { dur: 0.45, tr: [] } }, bounds: box[id], sock: {} };
      run(l, 13.2, 'loadout', o, function (t) { var e = l.r.log.filter(function (q) { return q.k === 'model'; })[0]; if (!e || !finite(e.mat) || e.pose.length !== 16) { wide = 1e9; return; } if (t > 1.5) wide = Math.max(wide, width(e, id === 'arcblade' ? FAN : box[id])); });
      W[id] = Math.round(wide); T.less(wide, 252, id + ' is too wide'); T.less(60, wide, id + ' is too small');
      o.preview.h = 48; wide = 0;
      run(l, 13.2, 'loadout', o, function (t) { var e = l.r.log.filter(function (q) { return q.k === 'model'; })[0]; if (t > 1.5) wide = Math.max(wide, width(e, id === 'arcblade' ? FAN : box[id], true)); });
      T.less(wide, 50, id + ' is too high'); T.less(20, wide, id + ' is too low'); W[id] += '/' + Math.round(wide);
      h.model = null;
    });
    T.ok(parseInt(W.medi, 10) < parseInt(W.shiv, 10) && parseInt(W.shiv, 10) < parseInt(W.pulsar, 10), 'sizes'); T.info('width for 240 units / height for 48: ' + JSON.stringify(W));
  });

  T.test('no garbage worth mentioning, little time', function () {
    var l = lobby(), t, m0, o = { screen: 'lobby', avatar: true }, i, n = 3000, r = l.r, none = function () {};
    r.drawSkin = r.drawCloth = r.drawModel = r.draw = none;
    run(l, 30, 'lobby', o);
    function go(k) { for (i = 0; i < k; i++) { l.update(DT, 'lobby'); l.render(o); } }
    t = KIT.cost(go, n / 3, 3); m0 = KIT.garbage(go, 1500);
    T.info(t.toFixed(3) + ' ms and ' + Math.round(m0.bytes) + ' bytes per frame (' + m0.top + ')');
    T.less(t, 1.2, 'ms per frame'); T.less(m0.bytes, 9000, 'bytes per frame');
  });

  Assets.weapon = weapon0; Assets.striker = striker0;
};
