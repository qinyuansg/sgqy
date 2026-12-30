'use strict';
/** Interface: characters and words of all texts, fingers on the glass, layout of the controls, reading of saved profiles. */
var path = require('path'), spawn = require('child_process').spawnSync;
var ROOT = path.join(__dirname, '..', '..'), JS = path.join(ROOT, 'minigame', 'js');

var store = {}, KEY = 'shardfall_save_v1';
global.wx = new Proxy({
  getStorageSync: function (k) { return store[k] === undefined ? '' : store[k]; },
  setStorageSync: function (k, v) { store[k] = v; },
  removeStorageSync: function (k) { delete store[k]; }
}, {});

module.exports = function (T) {
  var P = require(path.join(JS, 'platform')), UI = require(path.join(JS, 'ui')), HUD = require(path.join(JS, 'hud'));
  var D = require(path.join(JS, 'data')), S = require(path.join(JS, 'save'));

  function same(got, want, msg) { got = JSON.stringify(got); want = JSON.stringify(want); T.ok(got === want, msg + ': got ' + got + ', want ' + want); }

  T.test('every text has a translation, its characters are in the typefaces, no word is unsuitable', function () {
    var r = spawn(process.execPath, [path.join(ROOT, 'tools', 'ui', 'check-texts.js')], { encoding: 'utf8' });
    T.ok(r.status === 0, (r.stdout + r.stderr).trim());
  });

  T.test('another name or age mark, set for the WeChat console, passes the same check', function () {
    var fs = require('fs'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'listing-')), tool = path.join(dir, 'tools');
    function run(file, args) { var r = spawn(process.execPath, [path.join(tool, file)].concat(args || []), { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() }; }
    try {
      // what the check reads: the scripts and the typefaces
      fs.cpSync(path.join(ROOT, 'tools', 'ui'), path.join(tool, 'ui'), { recursive: true });
      fs.copyFileSync(path.join(ROOT, 'tools', 'set-listing.js'), path.join(tool, 'set-listing.js'));
      fs.cpSync(path.join(ROOT, 'minigame'), path.join(dir, 'minigame'), { recursive: true, filter: function (f) { return !/\.(bin|jpg|png|mp3)$/.test(f); } });
      [['折火对决', '16+'], ['一纸对决', '8+'], ['碎星信使', '12+']].forEach(function (c) {
        T.ok(run('set-listing.js', ['--name', c[0], '--age', c[1]]).ok, c[0] + ' is refused');
        var r = run('ui/check-texts.js');
        T.ok(r.ok && !/note:/.test(r.out), c.join(' ') + ': ' + r.out);
      });
      T.ok(/none shown/.test(run('set-listing.js', ['--age', 'off']).out) && /none shown/.test(run('set-listing.js').out) && run('ui/check-texts.js').ok, 'the mark can be taken away again');
      run('set-listing.js', ['--name', '云端信差']);
      T.ok(/note: .*端/.test(run('ui/check-texts.js').out) && run('ui/check-texts.js').ok, 'a name with characters the typefaces lack has to pass with a note');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  /* ---- fingers ---- */
  /** The interface with its real buttons and touch areas, on a screen that writes down what is drawn (ui.show) and where a finger counts (ui.areas). */
  function screen(W, H, l, r, b) {
    var ui = Object.create(UI.prototype), marks;
    function wide(str, size) { for (var i = 0, w = 0; i < str.length; i++) w += (str.charCodeAt(i) > 0x2e80 ? 1 : 0.55) * size; return w; }
    ui.W = W; ui.H = H; ui.s = 1; ui.safeL = l || 0; ui.safeR = r || 0; ui.safeB = b || 0; ui.safeT = 0; ui.capsule = null; ui.time = 1; ui.dt = 0.016; ui.clips = []; ui.onClick = null;
    ui.ptr = { id: -1, x: 0, y: 0, sx: 0, sy: 0, dx: 0, dy: 0, down: false, pressed: false, released: false, tap: false, felt: false, moved: 0 };
    'rect circle line arc fibre leaf mark brush rule frame text textV icon flake image pic vignette fade'.split(' ').forEach(function (n) {
      ui[n] = function (str, x, y, size, col, o) { marks.push(n + JSON.stringify([].slice.call(arguments)) + ui.alpha); return n === 'text' ? Math.min(wide(String(str), size), (o && o.maxW) || 1e9) : true; };
    });
    ui.measure = function (str, size) { return wide(String(str), size); };
    ui.wrap = function (str, size, st, maxW) {
      var out = [], line = '';
      (String(str).match(/\n|[\u2e80-\uffff]|[^\s\u2e80-\uffff]+ ?| /g) || []).forEach(function (w) { if (w === '\n' || wide(line + w.trim(), size) > maxW) { out.push(line.trim()); line = ''; } if (w !== '\n') line += w; });
      out.push(line.trim()); return out;
    };
    ui.tapped = function (x, y, w, h) { if (ui.inputOn) ui.areas.push([x, y, w, h]); return UI.prototype.tapped.apply(ui, arguments); };
    /** One frame as a text. how: 'down' a finger has just been put at x, y; 'tap' it leaves the glass there. */
    ui.show = function (fn, x, y, how) {
      var p = ui.ptr;
      p.x = p.sx = how ? x : -99; p.y = p.sy = how ? y : -99; p.down = p.pressed = how === 'down'; p.tap = p.released = how === 'tap'; p.moved = 0; p.felt = false;
      marks = []; ui.areas = []; ui.alpha = 1; ui.inputOn = true; fn();
      return marks.join('\n');
    };
    return ui;
  }

  function glass(W, H, l, r, b, settings, first) {
    var ui = screen(W, H, l, r, b), h, me = { alive: true, hp: 150, slot: 0, sliding: false, wade: 0, overT: 0, lastHurtT: 99, stun: 0, healLeft: 0, drinkT: 0, h: 1.7, friendly: true, name: 'A', util: { id: 'frag', def: D.WEAPONS.frag, cd: 0 }, spread: function () { return 1; },
      slots: ['pulsar', 'sidekick', 'shiv'].map(function (id) { return { id: id, def: D.WEAPONS[id], ammo: 5 }; }), cur: function () { return this.slots[this.slot]; } };
    h = new HUD({ firstMatch: !!first, phase: 'live', phaseT: 0, round: 1, roundTime: 60, paused: false, fpView: true, settings: settings || { sens: 0.5, autoFire: false }, view: { scope: 0 }, world: { clear: function () { return false; } }, mode: D.MODES.duel, score: { a: 0, b: 0 }, feed: [],
      cam: { fovY: 1, pos: [0, 0, 0], project: function () { return false; } }, player: me, actors: [me], teams: { a: [me], b: [{ alive: true }] }, g: { saveSettings: function () {} }, setPaused: function (v) { this.paused = v; } }, ui);
    P.events.length = 0; P.hasKeyboard = false;
    /** One frame with these touches: 's' start, 'm' move, 'e' end, 'c' taken away by the system. */
    h.touch = function () { for (var i = 0; i < arguments.length; i++) P.events.push({ t: arguments[i][0], id: arguments[i][1], x: arguments[i][2], y: arguments[i][3] }); h.readInput(h.dt || 0.016); P.events.length = 0; return h.inp; };
    return h;
  }

  T.test('stick and seal follow the fingers, also when the end of a touch is lost or cancelled', function () {
    var h = glass(812, 375, 44, 44, 21), f = h.btn.fire;
    h.touch(['s', 0, 120, 280]); same([h.touch(['m', 0, 150, 280]).mx > 0.1, h.stick.id], [true, 0], 'thumb on the left');
    same([h.touch(['s', 0, 560, 150]).mx, h.stick.id, h.touches[0].role], [0, -1, 'look'], 'the same finger again without an end');
    h.touch(['s', 1, 120, 280]); same([Math.abs(h.touch(['m', 1, 120, 240]).my) > 0.1, h.stick.id], [true, 1], 'the next thumb');
    same([Math.abs(h.touch(['c', 1, 120, 240]).my), h.stick.id], [0, -1], 'cancelled');
    same([h.touch(['s', 2, f.x, f.y]).fire, h.touch(['c', 2, f.x, f.y]).fire], [true, false], 'seal cancelled');
    same([h.touch(['s', 3, f.x, f.y], ['e', 3, f.x, f.y]).fire, h.touch().fire], [true, false], 'a touch shorter than a frame shoots once');
    h.releaseAll(); h.touch(['m', 5, 130, 250]); same([h.touch(['m', 5, 160, 250]).mx > 0, h.stick.id], [true, 5], 'a thumb that rested on the glass before the round');
    same([h.touch(['s', 7, h.pauseR.x + 10, h.pauseR.y + 10]).pause, h.touch(['m', 7, 300, 20]).lookX], [true, 0], 'pause turns nothing');
  });

  T.test('in the menus the newest finger counts, a cancelled one or one of the last page presses nothing', function () {
    var ui = glass(812, 375, 0, 0, 0).ui, p = ui.ptr;
    function ev(t, id, x) { ui.feed([{ t: t, id: id, x: x, y: 200 }]); }
    ev('s', 1, 100); ev('s', 2, 400); same([p.id, p.x], [2, 400], 'second finger'); ev('e', 1, 100); same(p.tap, false, 'first one lifted'); ev('e', 2, 401); same(p.tap, true, 'tap');
    ev('s', 3, 400); ev('c', 3, 400); same([p.tap, p.down], [false, false], 'cancelled');
    ev('s', 4, 400); ui.letGo(); ev('e', 4, 400); same(p.tap, false, 'finger of the last page');
    ev('s', 6, 400); ev('m', 6, 440); ev('e', 6, 400); same(p.tap, false, 'drag');
  });

  T.test('whatever takes a finger shows it on the frame of the touch: menus, windows, controls of a duel', function () {
    var Screens = require(path.join(JS, 'screens')), Art = require(path.join(JS, 'art')), Assets = require(path.join(JS, 'assets')), pump = Art.pump, icon = Assets.drawIcon, n = 0, k;
    Art.pump = function () {}; Assets.drawIcon = function (ui, id, x, y, w, c, a) { ui.rect(x, y, w, w / 2, c, { a: a }); };
    function page(W, H, name, opt, popup) {
      var ui = screen(W, H), scr = Object.create(Screens.prototype), d;
      store = {}; S.load(); d = S.d; d.matches = 9; d.shards = 1940; d.cores = 4; d.capsules = 3; d.tutorial = 1; d.story.done = 3; d.story.seen = 1; d.season.xp = 3100; d.season.claimed = 2;
      scr.g = { state: 'menu', startMatch: function () { scr.went = 1; }, saveSettings: function () {} }; scr.lobby = { refresh: function () {}, emote: function () { scr.greets = 1; }, turn: function () {} }; scr.ui = ui;
      scr.sel = { slot: 'primary', id: 'pulsar' }; scr.popups = []; scr.bar = [0, 0]; scr.time = 1; scr.since = 0; scr.tip = 0; scr.loginSeen = true; scr.cards = scr.capAnim = scr.result = null; scr.go(name, opt); scr.fade = 1;
      if (popup) scr.popups.push(popup);
      ui.page = function (x, y, how) { return ui.show(function () { scr.draw(); }, x, y, how); };
      ui.state = function () { return JSON.stringify([S.d, scr.screen, scr.popups, scr.toast, scr.sel, scr.styleTab, scr.styleWeapon, scr.storySel, scr.seasonPage, !!scr.cards, scr.went, scr.confirmReset]); };
      return ui;
    }
    try {
      [[812, 375], [667, 376]].forEach(function (g) {
        [['lobby'], ['story'], ['season'], ['loadout'], ['missions'], ['capsules'], ['settings'], ['style', { tab: 'courier' }], ['style', { tab: 'dye' }], ['style', { tab: 'finish' }],
          ['lobby', null, { type: 'guide', t: 9 }], ['lobby', null, { type: 'credits', t: 9 }], ['lobby', null, { type: 'login', t: 9 }], ['lobby', null, { type: 'twist', t: 9, mut: D.MUTATORS[D.arcadeOf(1)] }], ['lobby', null, { type: 'reward', t: 9, title: '', reward: { shards: 5 } }]
        ].forEach(function (c) {
          var make = function () { return page(g[0], g[1], c[0], c[1], c[2]); }, first = make(), name = g.join('x') + ' ' + c[0] + ' ' + ((c[1] || c[2] || {}).tab || (c[2] || {}).type || '');
          first.page();
          first.areas.slice().forEach(function (r) {
            if (r[2] >= g[0] || (c[0] === 'lobby' && r[2] === 160 && r[3] > 200)) return;                // a tap anywhere; the courier herself, who answers with a greeting
            [[r[0] + r[2] / 2, r[1] + r[3] / 2], [r[0] + r[2] - 2, Math.min(g[1] - 2, r[1] + r[3] - 2)]].forEach(function (q) {
              var ui = make(), calm = ui.page(), was; n++;
              if (ui.page(q[0], q[1], 'down') !== calm) return;
              ui = make(); ui.page(); was = ui.state(); ui.page(q[0], q[1], 'tap');
              T.ok(ui.state() === was, name + ': nothing shows the finger at ' + q.map(Math.round) + ', in the area ' + r.map(Math.round));
            });
          });
        });
      });
      T.ok(n > 500, 'only ' + n + ' touches');
      // two small buttons side by side: their touch areas overlap, only the one that gets the tap looks pressed
      var ui = screen(812, 375), took = '', two = function () { took = (ui.ghost(100, 100, 30, 30, {}) ? 'a' : '') + (ui.ghost(136, 100, 30, 30, {}) ? 'b' : ''); }, calm = ui.show(two).split('\n'), down = ui.show(two, 132, 115, 'down').split('\n');
      T.ok(down.slice(-1)[0] === calm.slice(-1)[0] && down[0] !== calm[0], 'both buttons look pressed'); ui.show(two, 132, 115, 'tap'); same(took, 'a', 'the tap goes to');
      // the duel: also a touch that starts and ends within one frame
      var spots = { stick: function () { return [120, 280]; } };
      ['fire', 'jump', 'reload', 'ads', 'crouch', 'util'].forEach(function (b) { spots[b] = function (h) { return [h.btn[b].x, h.btn[b].y]; }; });
      [0, 1, 2].forEach(function (i) { spots['weapon ' + (i + 1)] = function (h) { var s = h.slotR[i]; return [s.x + s.w / 2, s.y + s.h / 2]; }; });
      for (k in spots) [false, true].forEach(function (brief) {
        var h = glass(812, 375, 0, 0, 0), q = spots[k](h), calm;
        function frame() { h.touch.apply(h, arguments); h.update(0.016); h.time = 1; return h.ui.show(function () { h.draw(); }); }
        if (brief && k === 'stick') return;
        frame(); calm = frame();
        T.ok((brief ? frame(['s', 0, q[0], q[1]], ['e', 0, q[0], q[1]]) : frame(['s', 0, q[0], q[1]])) !== calm, 'the control "' + k + '" does not show ' + (brief ? 'a touch shorter than a frame' : 'the finger'));
      });
    } finally { Art.pump = pump; Assets.drawIcon = icon; store = {}; S.load(); }
  });

  T.test('a tap in the first moments of the opening is kept until the opening may be skipped', function () {
    var h = glass(812, 375, 0, 0, 0); h.m.phase = 'intro';
    same([h.touch().skip, h.touch(['s', 0, 400, 200]).skip, h.touch(['e', 0, 400, 200]).skip, h.touch().skip], [false, true, true, true], 'opening');
    h.m.phase = 'countdown'; same(h.touch().skip, false, 'countdown');
  });

  // [width, height, safe area left, right, bottom] of the screens the interface is made for, with and without a notch
  var GLASS = [[667, 376, 0, 0, 0], [667, 375, 0, 0, 0], [667, 375, 44, 44, 21], [736, 375, 44, 44, 21], [810, 375, 0, 0, 0], [812, 375, 44, 44, 21], [813, 375, 47, 47, 21], [667, 500, 0, 0, 0], [667, 500, 20, 20, 20]];

  T.test('controls: large enough, inside the safe area, none on top of another, on either side and in every size', function () {
    var calm = glass(812, 375, 0, 0, 0).btn;
    same(['fire', 'jump', 'reload', 'ads', 'crouch', 'util'].map(function (k) { return [calm[k].x, calm[k].y, calm[k].r]; }), [[726, 283, 38], [772, 203, 27], [708, 197, 21], [652, 247, 25], [656, 321, 24], [592, 317, 24]], 'places without any settings');
    GLASS.forEach(function (g) {
      [false, true].forEach(function (mirror) {
        [0.85, 1, 1.1, 1.2].forEach(function (size) {
          var h = glass(g[0], g[1], g[2], g[3], g[4], { mirror: mirror, btnScale: size }), k, q, b, o, x, at = g.slice(0, 3).join(' ') + (mirror ? ' mirrored ' : ' ') + size + ' ', home = mirror ? g[0] - h.homeX : h.homeX;
          for (k in h.btn) {
            b = h.btn[k];
            T.ok((b.r + 9) * 2 >= 44, at + k + ' is too small'); T.ok(h._hit(b.x, b.y) === k, at + k + ' is hidden');
            T.ok(b.x - b.r >= g[2] && b.x + b.r <= g[0] - g[3] && b.y + b.r <= g[1] - 2 && b.y - b.r >= 60, at + k + ' leaves the safe area');
            T.ok((b.x > g[0] / 2) !== mirror, at + k + ' is on the wrong side');
            for (q in h.btn) { o = h.btn[q]; if (q < k) T.ok(Math.sqrt((o.x - b.x) * (o.x - b.x) + (o.y - b.y) * (o.y - b.y)) > o.r + b.r, at + k + ' touches ' + q); }
            h.slotR.forEach(function (s) { T.ok(b.x + b.r < s.x || b.x - b.r > s.x + s.w || b.y + b.r < s.y - 26, at + k + ' lies on a weapon or on the health line'); });
            for (x = b.x - b.r; x <= b.x + b.r; x += 4) T.ok(h._above(x) + 28 < b.y - b.r, at + 'the sign of the crane lies on ' + k);
          }
          T.ok(home >= g[2] + 60 && home + 50 < h.slotR[0].x, at + 'the stick has no room');
          // the stick on one side, looking round on the other, wherever there is no button
          x = g[0] * 0.3; if (mirror) x = g[0] - x;
          same([h._free(1, x, 200), h.stick.id, h._free(2, g[0] - x, 110), h._free(3, x, 200)], ['stick', 1, 'look', 'look'], at + 'free ground');
          T.ok(h.stick.ox === x, at + 'the stick does not begin under the thumb');
        });
        // mirrored means mirrored: the same distances from the other edge
        var l = glass(g[0], g[1], g[2], g[3], g[4], { mirror: false, btnScale: 1 }), r = glass(g[0], g[1], g[2], g[3], g[4], { mirror: true, btnScale: 1 }), k;
        for (k in l.btn) T.near(r.btn[k].x, g[0] - l.btn[k].x, 0.01, g.join(' ') + ' ' + k);
        same([r.pauseR.x, r.slotR[0].x], [l.pauseR.x, l.slotR[0].x], 'pause button and weapons');
      });
    });
  });

  /* ---- hints of the first match ---- */
  /** One frame: these touches, the rules (nothing), the picture. */
  function frame(h) { h.dt = 0.05; h.touch.apply(h, [].slice.call(arguments, 1)); h.m.player.lastHurtT += 0.05; h.update(0.05); return h.ui.show(function () { h.draw(); }); }
  function hint(h) { return h.hintR.w ? h.tut.step : -1; }
  function cuts(r, x, y, w, h) { return r.x < x + w && x < r.x + r.w && r.y < y + h && y < r.y + r.h; }

  T.test('first match: move, look, hit, jump, slide, aim, reload, tool; each hint goes once it has been followed, and nothing is taught twice', function () {
    var h = glass(812, 375, 44, 44, 21, null, true), me = h.m.player, seen = [], i, n, b = h.btn;
    function run(sec) { for (var t = 0; t < sec; t += 0.05) { frame(h); if (hint(h) >= 0 && seen[seen.length - 1] !== hint(h)) seen.push(hint(h)); } }
    me.slots[0].ammo = D.WEAPONS.pulsar.mag; me.slots[0].ammo--;
    run(3); same([seen, h.tut.step], [[0], 0], 'the first hint stays while nothing happens');
    frame(h, ['s', 1, 140, 290]); frame(h, ['m', 1, 140, 240]); run(1.6); frame(h, ['e', 1, 140, 240]); same([seen, hint(h)], [[0, 1], 1], 'moved');
    frame(h, ['s', 2, 560, 120]); frame(h, ['m', 2, 660, 120]); frame(h, ['e', 2, 660, 120]); run(1); same([seen, hint(h)], [[0, 1, 2], 2], 'looked');
    h.hitMarker(false, false); run(1); same([seen, hint(h)], [[0, 1, 2, 3], 3], 'hit');
    frame(h, ['s', 3, b.jump.x, b.jump.y]); frame(h, ['e', 3, b.jump.x, b.jump.y]); run(1); same(hint(h), 4, 'jumped');
    me.sliding = true; frame(h); me.sliding = false; run(1); same(hint(h), 5, 'slid');
    frame(h, ['s', 4, b.ads.x, b.ads.y]); frame(h, ['e', 4, b.ads.x, b.ads.y]); run(1); same([hint(h), h.tut.kind], [6, 0], 'aimed: now the magazine, which is not full');
    frame(h, ['s', 5, b.reload.x, b.reload.y]); frame(h, ['e', 5, b.reload.x, b.reload.y]); run(1); same(hint(h), 7, 'reloaded');
    frame(h, ['s', 6, b.util.x, b.util.y]); frame(h, ['e', 6, b.util.x, b.util.y]); run(1); same([hint(h), h.tut.step], [-1, 99], 'all given');
    same(seen, [0, 1, 2, 3, 4, 5, 6, 7], 'order');

    // somebody who knows it all already sees next to nothing
    h = glass(812, 375, 44, 44, 21, null, true); b = h.btn; seen = [];
    frame(h, ['s', 1, b.jump.x, b.jump.y]); frame(h, ['e', 1, b.jump.x, b.jump.y], ['s', 2, b.ads.x, b.ads.y]); frame(h, ['e', 2, b.ads.x, b.ads.y], ['s', 3, h.slotR[1].x + 9, h.slotR[1].y + 9]); frame(h, ['e', 3, h.slotR[1].x + 9, h.slotR[1].y + 9]);
    h.tut.done |= 1 | 2 | 4; run(1.2); same([seen, hint(h)], [[0, 4], 4], 'only sliding is left to learn before the tool');

    // without an answer every hint ends by itself, together they last longer than the rest the warm-up grants
    h = glass(812, 375, 44, 44, 21, null, true); for (n = 0; h.tut.step < 99 && n < 4000; n++) frame(h);
    T.ok(n * 0.05 > 40 && n * 0.05 < 90, 'all hints without an answer take ' + (n * 0.05).toFixed(1) + ' s');
    // the second match has none
    h = glass(812, 375, 44, 44, 21); seen = []; run(2); same([seen, h.tut.step], [[], 99], 'second match');
  });

  T.test('a hint makes room for banners, danger and the rival behind it, and its time stands still meanwhile', function () {
    var h = glass(812, 375, 44, 44, 21, null, true), i, t, foe = { alive: true, friendly: false, x: 0, y: 0, z: 9, h: 1.7, hp: 150, name: 'B' }, box = null, bad = [], n = [0, 0, 0];
    function wait(sec) { for (var s = 0; s < sec; s += 0.05) frame(h); }
    wait(1); same(hint(h), 0, 'there it is');
    [['ann', { kind: 'crane', name: '', t: 0, len: 9 }], ['banner', { name: 'B', t: 0, combo: 1 }], ['goT', 0.9]].forEach(function (c) {
      var keep = h[c[0]]; h[c[0]] = c[1]; wait(0.3); t = h.tut.t; same([hint(h), h.hintR.w], [-1, 0], c[0] + ' and a hint together'); wait(0.4); same(h.tut.t, t, 'its time under ' + c[0]);
      h[c[0]] = keep; wait(0.6); same(hint(h), 0, 'back after ' + c[0]);
    });
    h.m.player.alive = false; wait(0.3); same(hint(h), -1, 'while the player lies folded'); h.m.player.alive = true;
    h.tut.step = 3; wait(1); same(hint(h), 3, 'jump'); h.m.player.lastHurtT = 0; wait(0.3); same(hint(h), -1, 'just after a wound'); wait(3); same(hint(h), 3, 'some seconds later');

    // a rival walks through the picture: his body (with the sign over his head) and the hint never share a place
    h.m.actors.push(foe); h.m.world.clear = function () { return true; };
    h.m.cam.project = function (o, x, y) { if (!box) return false; o[0] = box[0] / 812; o[1] = (box[1] + box[3] * (1 - y / 2.2)) / 375; o[2] = 9; return true; };
    [0, 1, 3, 6].forEach(function (step) {
      [60, 120, 220].forEach(function (tall) {
        for (var x = 20; x < 800; x += 8) {
          h.tut.step = step; h.tut.t = 1; h.tut.ok = 0; h.tut.done = 0; box = [x, 190 - tall * 0.55, 0, tall]; frame(h);
          n[hint(h) < 0 ? 2 : h.tut.at]++;
          // it needs a moment to fade: only what is still well visible counts
          if (h.tut.a > 0.9 && cuts(h.hintR, x - tall * 0.2, box[1], tall * 0.4, tall)) bad.push([step, tall, x]);
        }
      });
    });
    same(bad.slice(0, 4), [], bad.length + ' times over the rival'); T.ok(n[0] > 200 && n[1] > 20, 'places used: ' + n);
  });

  T.test('every hint points to the right place: beside the thumb, on either side, in every size, clear of all controls and of the crosshair', function () {
    var Tr = require(path.join(JS, 'i18n')), Assets = require(path.join(JS, 'assets')), icon = Assets.drawIcon, lang = Tr.lang; Assets.drawIcon = function () {};
    try {
      ['zh', 'en'].forEach(function (l) {
        Tr.setLang(l);
        GLASS.forEach(function (g) {
          [false, true].forEach(function (mirror) {
            [0.85, 1, 1.2].forEach(function (size) {
              [0, 1, 2, 3, 4, 5, 6, 6.5, 7].forEach(function (st) {
                [true, false].forEach(function (auto) {
                  var h = glass(g[0], g[1], g[2], g[3], g[4], { sens: 0.5, autoFire: auto, mirror: mirror, btnScale: size }, true), r = h.hintR, k, b, at = l + ' ' + g.slice(0, 3).join(' ') + (mirror ? ' mirrored ' : ' ') + size + ' hint ' + st + ': ', place, cy = g[1] / 2;
                  h.tut.step = Math.floor(st); h.tut.kind = st === 6.5 ? 1 : 0; h.tut.a = 1; h.ui.show(function () { h._tutorial(); });
                  for (place = 0; place < 2; place++) {
                    h.tut.at = place; h.ui.show(function () { h._tutorial(); });
                    T.ok(r.w > 0 && r.x >= g[2] + 4 && r.x + r.w <= g[0] - g[3] - 4 && r.y >= 46, at + 'leaves the screen ' + JSON.stringify(r));
                    for (k in h.btn) { b = h.btn[k]; T.ok(!cuts(r, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2), at + 'lies on ' + k); }
                    T.ok(!cuts(r, h.homeX - 50, h.homeY - 50, 100, 100), at + 'lies on the stick');
                    T.ok(!cuts(r, h.slotR[0].x - 6, h.slotR[0].y - 30, 200, 80), at + 'lies on health and weapons');
                    T.ok(!cuts(r, h.pauseR.x, h.pauseR.y, 34, 34) && !cuts(r, g[0] / 2 - 24, cy - 24, 48, 48), at + 'lies on the pause button or the crosshair ' + JSON.stringify(r));
                  }
                  h.tut.at = 0; h.ui.show(function () { h._tutorial(); });
                  // at the thumb that has to do it
                  var side = st === 6.5 ? 0 : (st === 0) === mirror ? 1 : -1, mid = r.x + r.w / 2 - g[0] / 2;
                  T.ok(side ? mid * side > 0 : Math.abs(mid) < 100, at + 'on the wrong side');
                });
              });
            });
          });
        });
      });
    } finally { Tr.setLang(lang); Assets.drawIcon = icon; }
  });

  /* ---- the end of a round ---- */
  T.test('when time decides a round, the line under the verdict says by what and names both numbers', function () {
    var Tr = require(path.join(JS, 'i18n')), lang = Tr.lang;
    function said(winner, by, final, score) {
      var h = glass(812, 375, 44, 44, 21); h.m.phase = 'roundEnd'; h.m.byTime = by; h.m.matchWinner = final || null; if (score) h.m.score = score;
      h.onRoundEnd(winner); h.roundMsg.t = 1; return h.ui.show(function () { h.draw(); });
    }
    try {
      [['zh', '时间到 · 剩余体力 150 : 149', '时间到 · 场上人数 2 : 1', '下一回合可定胜负', '时间到'], ['en', 'Time\u2019s up · health left 150 : 149', 'Time\u2019s up · still standing 2 : 1', 'The next round can decide it', 'Time\u2019s up']].forEach(function (c) {
        Tr.setLang(c[0]);
        T.ok(said('a', { a: 150, b: 149, na: 1, nb: 1 }).indexOf(c[1]) > 0, c[0] + ': health decided');
        T.ok(said('b', { a: 40, b: 149, na: 2, nb: 2 }).indexOf(c[1].replace('150', '40')) > 0, c[0] + ': lost by health');
        T.ok(said('a', { a: 20, b: 149, na: 2, nb: 1 }, 'a').indexOf(c[2]) > 0, c[0] + ': the number of couriers decided, in the last round');
        T.ok(said(null, { a: 90, b: 90, na: 1, nb: 1 }).indexOf(c[1].replace('150', '90').replace('149', '90')) > 0, c[0] + ': a draw');
        T.ok(said('a', null, null, { a: 4, b: 1 }).indexOf(c[3]) > 0 && said('a', null, null, { a: 4, b: 1 }).indexOf(c[4]) < 0, c[0] + ': nothing of time when the rival has been folded');
        T.ok(said('a', { a: 9, b: 8, na: 1, nb: 1 }, null, { a: 4, b: 1 }).indexOf(c[3]) < 0, c[0] + ': one line, not two');
      });
    } finally { Tr.setLang(lang); }
  });

  T.test('a tap on the result of a round goes on to the next one; no drag, no finger from before, not the pause button', function () {
    var h = glass(812, 375, 44, 44, 21), m = h.m, n = 0, b = h.btn, was = S.d;
    m.skipRound = function () { n++; return true; };
    function tap(x, y, x1) { h.touch(['s', 1, x, y]); h.touch(['m', 1, x1 || x, y]); h.touch(['e', 1, x1 || x, y]); var r = n; n = 0; return r; }
    same(tap(400, 150), 0, 'in the middle of a round'); h.touch(['s', 7, 560, 150]);
    m.phase = 'roundEnd'; h.onRoundEnd('a'); h.touch(['e', 7, 560, 150]); same(n, 0, 'a finger from before the last blow');
    same([tap(400, 150), tap(120, 280), tap(b.fire.x, b.fire.y), tap(h.slotR[1].x + 9, h.slotR[1].y + 9)], [1, 1, 1, 1], 'anywhere, buttons too');
    same([tap(400, 150, 460), tap(h.pauseR.x + 10, h.pauseR.y + 10)], [0, 0], 'a drag, the pause button');
    h.touch(['s', 1, 400, 150], ['c', 1, 400, 150]); same(n, 0, 'taken away by the system');
    P.hasKeyboard = true; P.keyPresses = ['Space']; h.touch(); P.keyPresses = ['Enter']; h.touch(); P.keyPresses = ['KeyW']; h.touch(); P.keyPresses = []; same(n, 2, 'space bar and enter key'); n = 0;
    P.mouse.locked = P.mouse.left = true; h.touch(); h.touch(); P.mouse.left = false; h.touch(); P.mouse.left = true; h.touch(); P.mouse.locked = P.mouse.left = P.hasKeyboard = false; same(n, 2, 'two clicks'); h.touch();
    try {
      store = {}; S.load();
      function line(t, matches) { h.roundMsg.t = t; S.d.matches = matches; return /Tap to continue|轻触继续/.test(h.ui.show(function () { h.draw(); })); }
      same([line(0.6, 0), line(1.5, 0), line(1.5, 2), line(1.5, 3)], [false, true, true, false], 'the line that says so');
    } finally { store = {}; S.d = was; }
  });

  T.test('the armoury carries a mark while the seals suffice for a new weapon, until he has been there with that many', function () {
    var Screens = require(path.join(JS, 'screens')), Assets = require(path.join(JS, 'assets')), icon = Assets.drawIcon, was = S.d; Assets.drawIcon = function () {};
    try {
      store = {}; S.load(); var d = S.d, scr = Object.create(Screens.prototype), ui = scr.ui = screen(812, 375), seen;
      scr.g = { fx: {}, r: {} }; scr.sel = { slot: 'primary', id: 'pulsar' }; scr.popups = []; scr.bar = [0, 0]; scr.lobby = { refresh: function () {} }; scr._hang = function () {};
      /** Weapons of the list with a price on a red slip. */
      function look(slot) { scr.sel = { slot: slot, id: d.loadout[slot] }; seen = ui.show(function () { scr._loadout(); }); return (seen.match(/rect\[[\d.]+,[\d.]+,40,16,/g) || []).length; }
      T.ok(d.cores === 2 && S.armouryNews(), 'a new player can have a weapon at once: the mark is there');
      same([look('primary'), look('secondary'), look('melee'), look('utility')], [2, 1, 0, 1], 'weapons for two seals');
      T.ok(!S.armouryNews(), 'he has seen them'); S.load(); T.ok(!S.armouryNews(), 'also after the next start'); d = S.d;
      d.cores = 3; T.ok(S.armouryNews(), 'one more seal'); same([look('secondary'), look('melee')], [2, 1], 'weapons for three seals'); T.ok(!S.armouryNews(), 'seen again');
      d.cores = 1; T.ok(!S.armouryNews(), 'one seal buys nothing'); same(look('primary'), 0, 'no price on a red slip');
      d.cores = 40; D.WEAPON_IDS.forEach(function (id) { d.owned[id] = 1; }); T.ok(!S.armouryNews() && look('primary') === 0, 'nothing left to be had');
    } finally { Assets.drawIcon = icon; store = {}; S.d = was; }
  });

  T.test('side and size of the controls: changed in the pause sheet and in the settings, at once and for good', function () {
    var Screens = require(path.join(JS, 'screens')), Art = require(path.join(JS, 'art')), pump = Art.pump, P0 = P.hasKeyboard; Art.pump = function () {};
    /** Finds the switch or slider behind a label and touches it. */
    function touch(ui, draw, label, at) {
      var spot = null, text = ui.text, tog = ui.toggle, sld = ui.slider, seen = null;
      ui.text = function (str) { if (str === label) seen = 1; return text.apply(ui, arguments); };
      ui.toggle = function (x, y) { if (seen === 1) { seen = 2; spot = [x + 22, y + 11]; } return tog.apply(ui, arguments); };
      ui.slider = function (id, x, y, w) { if (seen === 1) { seen = 2; spot = [x + w * at, y + 11]; } return sld.apply(ui, arguments); };
      ui.show(draw); ui.text = text; ui.toggle = tog; ui.slider = sld;
      T.ok(spot, 'no control for "' + label + '"'); if (!spot) return;
      ui.show(draw, spot[0], spot[1], 'down'); ui.show(draw, spot[0], spot[1], 'tap');
    }
    try {
      store = {}; S.load(); var saved = 0, set = S.d.settings, h = glass(812, 375, 44, 44, 21, set);
      h.m.paused = true; h.m.g.saveSettings = function () { saved++; };
      function sheet() { h._layout(); h._pause(); }
      same([set.mirror, set.btnScale], [false, 1], 'a new profile');
      touch(h.ui, sheet, 'Mirror the controls'); h._layout(); T.ok(set.mirror === true && h.btn.fire.x < 406 && saved === 1 && h.showT > 0, 'the switch of the pause sheet: ' + JSON.stringify([set.mirror, h.btn.fire.x, saved, h.showT]));
      touch(h.ui, sheet, 'Button size', 1); h._layout(); T.ok(set.btnScale === 1.2 && Math.abs(h.btn.fire.r - 38 * 1.2) < 0.01 && saved === 2, 'the slider of the pause sheet: ' + JSON.stringify([set.btnScale, h.btn.fire.r, saved]));
      var scr = Object.create(Screens.prototype), ui = scr.ui = screen(812, 375); saved = 0;
      scr.g = h.m.g; scr.popups = []; scr.bar = [0, 0]; scr.lobby = {}; scr.showT = 0;
      function page() { scr._settings(); }
      touch(ui, page, 'Mirror the controls'); touch(ui, page, 'Button size', 0);
      same([set.mirror, set.btnScale, saved, scr.showT > 0], [false, 0.85, 2, true], 'the settings page');
      S.save(); S.load(); same([S.d.settings.mirror, S.d.settings.btnScale], [false, 0.85], 'stored');
      [['1.4', { btnScale: 1.4 }, 1], ['"big"', { btnScale: 'big' }, 1], ['0', { btnScale: 0 }, 1], ['1.13', { btnScale: 1.13 }, 1.13]].forEach(function (c) { store[KEY] = JSON.stringify({ settings: c[1] }); S.load(); same(S.d.settings.btnScale, c[2], 'size ' + c[0] + ' in the save'); });
    } finally { Art.pump = pump; P.hasKeyboard = P0; store = {}; S.load(); }
  });

  /* ---- saves ---- */
  function load(change) { var d = JSON.parse(JSON.stringify(profile)); change(d); store = {}; store[KEY] = JSON.stringify(d); S.load(); return S.d; }
  // a profile as the last edition wrote it: without courier and calm view
  var profile = {
    name: 'Striker2046', lvl: 9, xp: 77, shards: 4321, cores: 7, capsules: 2, rating: 742, peak: 760, matches: 23, wins: 14, kills: 71, deaths: 39, headshots: 12, streak: 2, bestStreak: 5, tutorial: 2,
    owned: { pulsar: 1, hornet: 1, sidekick: 1, shiv: 1, frag: 1, medi: 1 }, loadout: { primary: 'hornet', secondary: 'sidekick', melee: 'shiv', utility: 'medi' },
    finishes: { stock: 1, magma: 1, moss: 1 }, equipFinish: { hornet: 'magma' }, palettes: { glacier: 1, onyx: 1 }, palette: 'onyx', mastery: { hornet: 31 }, medals: { first: 3 }, mode: 'duel', ranked: true,
    story: { done: 3, seen: 1 }, season: { xp: 3100, claimed: 4 }, settings: { sens: 0.61, sfx: 0.4, music: 0, quality: 2, lang: 'zh', haptics: false, autoFire: false, aimAssist: true }
  };

  T.test('a profile of the last edition keeps everything the player earned and chose', function () {
    var d = load(function () {}), k;
    ['lvl', 'xp', 'shards', 'cores', 'capsules', 'rating', 'peak', 'matches', 'wins', 'kills', 'deaths', 'headshots', 'streak', 'bestStreak', 'loadout', 'palette', 'mastery', 'medals', 'season'].forEach(function (k) { same(d[k], profile[k], k); });
    same(d.story, { done: 3, seen: 1, lost: 0 }, 'story');
    ['owned', 'finishes', 'equipFinish', 'palettes'].forEach(function (g) { for (k in profile[g]) same(d[g][k], profile[g][k], g + ' ' + k); });
    for (k in profile.settings) same(d.settings[k], profile.settings[k], 'setting ' + k);
    same([d.name, d.courier, d.settings.motion, d.settings.mirror, d.settings.btnScale], ['Courier2046', 'ibis', true, false, 1], 'what is new');
  });

  T.test('choices this edition does not know become the default, all the rest stays', function () {
    [['quality 9', function (d) { d.settings.quality = 9; }, function (d) { return d.settings.quality; }, -1],
      ['language fr', function (d) { d.settings.lang = 'fr'; }, function (d) { return d.settings.lang; }, ''],
      ['sensitivity 7', function (d) { d.settings.sens = 7; }, function (d) { return d.settings.sens; }, 0.5],
      ['courier fox', function (d) { d.courier = 'fox'; }, function (d) { return d.courier; }, 'ibis'],
      ['finish dragon', function (d) { d.finishes.dragon = 1; d.equipFinish.hornet = 'dragon'; }, function () { return S.finishOf('hornet'); }, 'stock'],
      ['dye neon', function (d) { d.palettes.neon = 1; d.palette = 'neon'; }, function (d) { return d.palette; }, 'glacier'],
      ['weapon lance', function (d) { d.owned.lance = 1; d.loadout.primary = 'lance'; }, function (d) { return d.loadout.primary; }, 'pulsar'],
      ['mode royale', function (d) { d.mode = 'royale'; }, function (d) { return d.mode; }, 'duel'],
      ['fold 99', function (d) { d.story.done = 99; }, function (d) { return d.story.done; }, D.STORY.length]
    ].forEach(function (c) {
      var d = load(c[1]);
      same(c[2](d), c[3], c[0]);
      same([d.shards, d.cores, d.lvl, d.xp, d.wins, d.finishes.magma, d.owned.hornet, d.palettes.onyx], [4321, 7, 9, 77, 14, 1, 1, 1], c[0] + ', the rest');
    });
    store = {}; store[KEY] = '{cut off'; S.load(); same(S.d.lvl, 1, 'a file that breaks off opens a new profile');
  });
};
