'use strict';
/** What the player reads and what WeChat asks for: pictures for the console, title screen, credits, story, hints, honours. */
var fs = require('fs'), os = require('os'), path = require('path'), spawn = require('child_process').spawnSync;
var ROOT = path.join(__dirname, '..', '..'), JS = path.join(ROOT, 'minigame', 'js');
var SIZES = [[667, 376], [667, 375], [812, 375], [667, 500]];             // what ui.js makes of screens of 568x320, 667x375, 812x375 and 1024x768

global.wx = { getStorageSync: function () { return ''; }, setStorageSync: function () {}, removeStorageSync: function () {} };

/** Stands in for ui.js: keeps what is written, how wide it is (roughly: Chinese characters are square) and which area takes the finger at `tap`. */
function paper(W, H) {
  function wide(str, size, ls) { for (var i = 0, w = 0; i < str.length; i++) w += (str.charCodeAt(i) > 0x2e80 ? 1 : (/[A-Z0-9]/.test(str[i]) ? 0.66 : (/[ .,:;'il]/.test(str[i]) ? 0.3 : 0.55))) * size + (i ? ls || 0 : 0); return w; }
  var ui = { W: W, H: H, safeL: 0, safeR: 0, safeT: 0, safeB: 0, dt: 0.016, time: 1, alpha: 1, inputOn: true, capsule: null, texts: [], badges: [], tap: null,
    measure: function (str, size) { return wide(String(str), size); },
    wrap: function (str, size, st, maxW) {
      var out = [], line = '';
      (String(str).match(/\n|[\u2e80-\uffff]|[^\s\u2e80-\uffff]+ ?| /g) || []).forEach(function (w) { if (w === '\n' || wide(line + w.trim(), size) > maxW) { out.push(line.trim()); line = ''; } if (w !== '\n') line += w; });
      out.push(line.trim()); return out;
    },
    text: function (str, x, y, size, col, o) {
      o = o || {};
      var w = wide(String(str), size, o.ls); if (o.maxW && w > o.maxW) { size *= o.maxW / w; w = o.maxW; }
      ui.texts.push({ str: String(str), x: o.al === 'c' ? x - w / 2 : (o.al === 'r' ? x - w : x), y: y - size * 0.5, w: w, h: size, size: size, a: o.a === undefined ? 1 : o.a });
      return w;
    },
    textWrap: function (str, x, y, size, col, maxW, lh, o) { var l = ui.wrap(str, size, 0, maxW); l.forEach(function (s, i) { ui.text(s, x, y + i * lh, size, col, o); }); return l.length; },
    textBox: function (str, x, y, size, col, w, h, o) { var lh = (o && o.lh) || 1.5, l; for (;; size -= 0.5) { l = ui.wrap(str, size, 0, w); if (l.length * size * lh <= h || size <= 9) break; } ui.textWrap(str, x, y + size * lh / 2, size, col, w, size * lh, o); return l.length * size * lh; },
    ageBadge: function (x, y, mark) { ui.badges.push([x, y, mark]); },
    tapped: function (x, y, w, h) { var t = ui.tap; if (!t || t[0] < x || t[0] > x + w || t[1] < y || t[1] > y + h) return false; ui.tap = null; return true; },
    held: function () { return false; }, button: function (x, y, w, h) { return ui.tapped(x, y, w, h); }, ghost: function (x, y, w, h) { return ui.tapped(x, y, w, h); }, toggle: function (x, y, on) { return on; },
    tab: function (x, y, w, h, label, on, o) { ui.text(label, x + w / 2, y + h / 2 - 1, (o && o.size) || 14, 0, { al: 'c' }); return ui.tapped(x, y, w, h); },
    mix: function (c) { return c; }, _shade: function (c) { return c; } };
  /** The line that holds this text, or undefined. */
  ui.find = function (str) { return ui.texts.filter(function (t) { return t.str === str; })[0]; };
  /** Lines that leave the screen or lie on one another. */
  ui.faults = function () {
    var out = [], t = ui.texts, i, k;
    for (i = 0; i < t.length; i++) {
      if (t[i].x < 0 || t[i].x + t[i].w > W || t[i].y < 0 || t[i].y + t[i].h > H) out.push('"' + t[i].str + '" leaves the screen');
      for (k = 0; k < i; k++) if (t[i].x < t[k].x + t[k].w && t[k].x < t[i].x + t[i].w && t[i].y < t[k].y + t[k].h - 0.5 && t[k].y < t[i].y + t[i].h - 0.5) out.push('"' + t[i].str + '" lies on "' + t[k].str + '"');
    }
    return out;
  };
  return new Proxy(ui, { get: function (o, k) { return k in o ? o[k] : function () { return 0; }; } });
}

module.exports = function (T) {
  function same(got, want, msg) { got = JSON.stringify(got); want = JSON.stringify(want); T.ok(got === want, msg + ': got ' + got + ', want ' + want); }
  function mod(n) { return require(path.join(JS, n)); }
  /** fn(language, W, H, name of the case) for both languages and all four screens. */
  function everywhere(fn) { ['zh', 'en'].forEach(function (l) { mod('i18n').setLang(l); SIZES.forEach(function (g) { fn(l, g[0], g[1], l + ' ' + g.join('x')); }); }); mod('i18n').setLang('zh'); }

  /* ---- docs/assets: the icon and ten pictures the guide uploads by name ---- */
  T.test('preflight names every picture for the WeChat console that is missing or left over', function () {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-')), shots = path.join(dir, 'docs', 'assets', 'screenshots');
    var all = ['icon-512.png'].concat('01-title 02-lobby 03-battle 04-crane 05-loadout 06-missions 07-cases 08-story 09-season 10-results'.split(' ').map(function (n) { return 'screenshots/' + n + '.jpg'; }));
    function lines() {
      var r = spawn(process.execPath, [path.join(dir, 'tools', 'preflight.js')], { encoding: 'utf8' });
      return r.stdout.split('\n').filter(function (l) { return l.indexOf('docs/assets') >= 0; });
    }
    try {
      fs.cpSync(path.join(ROOT, 'tools', 'ui'), path.join(dir, 'tools', 'ui'), { recursive: true });
      fs.copyFileSync(path.join(ROOT, 'tools', 'preflight.js'), path.join(dir, 'tools', 'preflight.js'));
      fs.cpSync(path.join(ROOT, 'minigame'), path.join(dir, 'minigame'), { recursive: true, filter: function (f) { return !/\.(bin|jpg|png|mp3)$/.test(f); } });
      var none = lines();
      all.forEach(function (n) { T.ok(none.some(function (l) { return /WARN/.test(l) && l.indexOf('docs/assets/' + n + ' is missing') >= 0; }), n + ' is missing and nobody says so'); });
      fs.mkdirSync(shots, { recursive: true });
      all.forEach(function (n) { fs.writeFileSync(path.join(dir, 'docs', 'assets', n), 'a new picture'); });
      same(lines().map(function (l) { return l.trim().slice(0, 4); }), ['PASS'], 'all eleven are there');
      fs.unlinkSync(path.join(shots, '04-crane.jpg')); fs.writeFileSync(path.join(shots, '04-shard.jpg'), 'an old one');
      same(lines().map(function (l) { return (/WARN +docs\/assets\/screenshots\/(\S+) is (missing|not one)/.exec(l) || []).slice(1).join(' '); }), ['04-crane.jpg missing', '04-shard.jpg not one'], 'one renamed');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  T.test('the project files describe this edition', function () {
    ['package.json', 'minigame/project.config.json'].forEach(function (f) {
      var o = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
      T.ok(/paper and fire/.test(o.description) && !/sky|robot|neon/i.test(o.description), f + ' says "' + o.description + '"');
      T.ok(!o.version || /^3\./.test(o.version), f + ' is version ' + o.version);
    });
  });

  /* ---- title screen and lobby: what WeChat asks for, in every language ---- */
  T.test('the title screen shows the registered name, the age mark and the official advice in every language', function () {
    var P = mod('platform'), Tr = mod('i18n'), D = mod('data'), Splash = mod('splash'), Art = mod('art');
    P.gl = new Proxy({}, { get: function () { return function () {}; } }); P.canvas = { width: 1, height: 1 }; Art.pump = function () {};
    T.ok(D.AGE_RATING === '', 'an age mark is set: ' + D.AGE_RATING);
    everywhere(function (l, W, H, at) {
      var ui = paper(W, H), name, small;
      Splash.boot(ui, 0.016, 1.5, 0.4);
      name = ui.find(Tr.ZH.SHARDFALL); small = ui.find('SHARDFALL');
      T.ok(name && name.size > 50 && name.a === 1, at + ': the registered name is missing or small');
      T.ok(l === 'zh' ? !small : small && name && small.size < name.size / 2 && small.y > name.y, at + ': SHARDFALL ' + (small ? 'at size ' + small.size : 'is missing'));
      same(ui.badges, [], at + ': age mark');
      T.ok(!ui.find('适龄提示') && !ui.find('12+'), at + ': age mark in words');
      Tr.ADVICE.forEach(function (line) { var q = ui.find(line); T.ok(q && q.size >= 9 && q.a >= 0.8, at + ': the advice is missing: ' + line); });
      same(ui.faults(), [], at);
    });
    var g = fs.readFileSync(path.join(ROOT, 'minigame', 'game.js'), 'utf8'), hold = +(/if \(ready && sound >= 1 && G\.bootT > ([\d.]+)\)/.exec(g) || [])[1], first = +(/dt = dt > ([\d.]+) \? \1 : pace/.exec(g) || [])[1];
    T.ok(hold - first >= 2.45, 'the title screen stands ' + (hold - first).toFixed(2) + ' s, too little for 2.4 s in every case: the longest first step, ' + first + ' s, is over before it is drawn');
  });

  T.test('no age mark in the lobby; one that is set for the WeChat console shows there and on the title, and opens its note in every language', function () {
    var Screens = mod('screens'), D = mod('data'), S = mod('save'), Splash = mod('splash');
    S.load();
    function lobby(W, H) { var scr = Object.create(Screens.prototype); scr.ui = paper(W, H); scr.popups = []; scr.bar = [0, 0]; scr.tip = 0; scr.fade = 1; scr.cards = {}; scr.loginSeen = true; scr.g = {}; scr._lobby(); return scr.ui; }
    everywhere(function (l, W, H, at) { same(lobby(W, H).badges, [], at + ': an age mark'); });
    D.AGE_RATING = '12+';
    try {
    everywhere(function (l, W, H, at) {
      var scr = Object.create(Screens.prototype), ui = scr.ui = paper(W, H), b;
      scr.popups = []; scr.bar = [0, 0]; scr.tip = 0; scr.fade = 1; scr.cards = {}; scr.loginSeen = true; scr.g = {};
      scr._lobby(); b = ui.badges[0];
      T.ok(b && b[2] === D.AGE_RATING, at + ': no age mark'); if (!b) return;
      ui.tap = [b[0] + 20, b[1] + 20]; scr._lobby();
      T.ok(scr.popups.length === 1 && scr.popups[0].type === 'info' && scr.popups[0].text.length > 60, at + ': tapping the age mark opens ' + JSON.stringify(scr.popups));
      T.ok((l === 'zh') === /[\u4e00-\u9fff]/.test(scr.popups[0].text), at + ': the note is in the wrong language');
      T.ok(scr.bar[0] >= b[0] + 41, at + ': messages would cover the age mark');
      ui = paper(W, H); Splash.boot(ui, 0.016, 1.5, 0.4); T.ok(ui.badges.length === 1 && ui.badges[0][2] === '12+', at + ': not on the title');
    });
    } finally { D.AGE_RATING = ''; }
  });

  /** A menu page on its own: scr with a screen that writes down what is drawn. */
  function page(W, H) {
    var scr = Object.create(mod('screens').prototype);
    scr.ui = paper(W, H); scr.popups = []; scr.bar = [0, 0]; scr.tip = 1; scr.fade = 1; scr.time = 9; scr.since = 0; scr.dt = 0.016; scr.cards = {}; scr.loginSeen = true; scr.toast = null;
    scr.g = { startMatch: function (o) { scr.started = o || {}; } }; scr.lobby = { emote: function () {}, refresh: function () {} };
    return scr;
  }
  /** A run that has got as far as `stage`, taking whatever is offered first; fight: it stops before the fight, not at the fork. */
  function walked(stage, wind, fight) {
    var X = mod('crossing'), r = X.begin({ seed: 77 + stage, wind: wind || 0, day: 0, primary: 'pulsar' });
    X.take(r, 0);
    while (r.stage < stage) { X.clear(r, { hp: 130, time: 21.4, kills: 3, heads: 1, hurt: 20, clean: false, medals: 120 }); while (r.step === 'fold') X.take(r, 0); if (r.stage + 1 >= stage && !fight) break; X.choose(r, 0); }
    return r;
  }
  function tidy(ui, at, least) {
    same(ui.faults(), [], at);
    ui.texts.forEach(function (t) { T.ok(t.size >= least, at + ': "' + t.str + '" shrinks to ' + t.size.toFixed(1)); });
  }

  T.test('the lobby is in good order on every screen: first visit, a run under way, a long record, the duel at any rank', function () {
    var S = mod('save'), D = mod('data'), Tr = mod('i18n'), X = mod('crossing');
    S.load();
    try {
      everywhere(function (l, W, H, at) {
        var scr, d = S.d, c = d.crossing, r;
        d.way = ''; d.matches = 0; c.runs = 0; c.run = ''; c.wind = c.pick = 0;
        scr = page(W, H); scr._lobby(); tidy(scr.ui, at + ', first visit', 8.95);
        T.ok(scr._way() === 'duel', at + ': a new player begins with a duel'); d.matches = 1; T.ok(scr._way() === 'crossing', at + ': then the Crossing comes to the front');
        scr = page(W, H); scr._lobby(); tidy(scr.ui, at + ', before the first run', 8.95);
        d.matches = 2576; d.name = l === 'zh' ? '\u6298\u706b\u5bf9\u51b3\u4fe1\u4f7f' : 'Lantern Runner'; c.runs = 60; c.best = 9; c.wins = 14; c.score = 28450; c.fast = 401; c.wind = X.LEVELS;
        for (r = 0; r <= X.LEVELS; r++) { c.pick = r; scr = page(W, H); scr._lobby(); tidy(scr.ui, at + ', wind ' + r, 8.95); }
        [2, 5, 9].forEach(function (n) { c.run = X.pack(walked(n, 3)); T.ok(c.run, 'a run at stage ' + n); scr = page(W, H); scr._lobby(); tidy(scr.ui, at + ', resting before stage ' + n, 8.5); });
        c.run = ''; d.way = 'duel';
        for (r = 95; r < 2700; r += r < 1800 ? 100 : 800) {
          d.streak = 12; d.rating = r; scr = page(W, H); scr._lobby(); tidy(scr.ui, at + ', rating ' + r, 8.95);
          T.ok(scr.ui.texts.some(function (t) { return t.str.indexOf(Tr(D.tierOf(r).name)) === 0; }), at + ', ' + r + ': the rank is missing');
        }
      });
    } finally { S.load(); }
  });

  T.test('the end of a run, the book of folds and the questions fit every screen', function () {
    var S = mod('save'), X = mod('crossing'), F = mod('folds');
    S.load();
    function res(r, won) { return { mode: 'crossing', kills: 31, paper: 18, headshots: 9, damage: 5200, deaths: won ? 0 : 1, bySlot: { primary: 20 }, byWeapon: { pulsar: 13 }, utilityUsed: 2, flawless: 1, medals: {}, medalXp: 300, shards: 0, crossing: { run: r, over: true, won: won } }; }
    try {
      everywhere(function (l, W, H, at) {
        var scr, r, q;
        [[2, 0], [5, 4], [9, 12]].forEach(function (c) {
          r = walked(c[0], c[1], true); X.fall(r, { kills: 2, heads: 1, time: 12, medals: 40 });
          scr = page(W, H); q = res(r, false); scr.runEnd = { res: q, out: S.applyCrossing(q), run: r, t: 9 }; scr._run(); tidy(scr.ui, at + ', folded at ' + c[0], 8.5);
        });
        r = walked(9, 7, true); Object.keys(F.FOLDS).slice(0, 9).forEach(function (id) { r.lv[id] = 3; }); X.clear(r, { hp: 40, time: 60, kills: 1, heads: 1, hurt: 80, clean: false, medals: 400 });
        T.ok(r.won, 'nine stages are the whole way');
        scr = page(W, H); q = res(r, true); scr.runEnd = { res: q, out: S.applyCrossing(q), run: r, t: 9 }; scr._run(); tidy(scr.ui, at + ', finished', 7.5);
        F.FOLD_IDS.concat(F.DUO_IDS, F.PACT_IDS).forEach(function (id, i) { S.d.crossing.seen[id] = i % 4; });
        F.FOLD_IDS.concat(F.DUO_IDS, F.PACT_IDS).forEach(function (id) { scr = page(W, H); scr.foldSel = id; scr._folds(); tidy(scr.ui, at + ', book at ' + id, 7.5); });
        ['day', 'ask'].forEach(function (t) { scr = page(W, H); scr.popups = [{ type: t, t: 1, title: '\u653e\u4e0b\u8fd9\u4e00\u8d9f\uff1f', text: 'The 8 stages you have won still count. The folds stay behind.', yes: 'Leave it' }]; scr._popup(); tidy(scr.ui, at + ', question ' + t, 9); });
      });
    } finally { S.load(); }
  });

  T.test('loading page: name, description and tip of a court lie clear of one another, also with a notch', function () {
    var P = mod('platform'), Splash = mod('splash'), Art = mod('art'), D = mod('data'), gl = P.gl;
    P.gl = new Proxy({}, { get: function () { return function () {}; } }); Art.pump = function () {};
    try {
      everywhere(function (l, W, H, at) {
        Object.keys(D.MAPS).forEach(function (map) {
          [0, 24].forEach(function (notch) {
            var ui = paper(W, H); ui.safeL = ui.safeR = notch;
            Splash.loading(ui, 1, 0.5, { map: map, mode: 'duel' }, 1);
            T.ok(ui.find(mod('i18n').of(D.MAPS[map].desc)), at + ' ' + map + ': the description is not on one line');
            same(ui.faults(), [], at + ' ' + map + ', notch ' + notch);
          });
        });
      });
    } finally { P.gl = gl; }
  });

  /* ---- statements about the rules ---- */
  T.test('the texts on lacquer cases and seals name every way to get them', function () {
    var D = mod('data'), Tr = mod('i18n'), S = mod('save'), n;
    function text(start) { for (var k in Tr.ZH) if (k.indexOf(start) >= 0) return Tr.ZH[k]; return ''; }
    function ways(what) {
      var out = [], i;
      for (i = 2; i < 12; i++) if (D.levelReward(i)[what]) { out.push('升级'); break; }
      if (what === 'capsules') { S.load(); n = S.d.capsules; S.d.daily = { list: [{ id: 'win1', claimed: true }], bonus: false }; S.claimDailyBonus(); if (S.d.capsules > n) out.push('差事'); }
      if (D.DAILY_LOGIN.some(function (r) { return r[what]; })) out.push('小礼');
      if (D.SEASON.tiers.some(function (r) { return r[what]; })) out.push('折火册');
      if (D.STORY.some(function (c) { return c.reward[what]; })) out.push('故事');
      return out;
    }
    [['capsules', 'Lacquer cases are ', 5], ['cores', "Maker's Seals unlock", 4]].forEach(function (c) {
      var w = ways(c[0]);
      T.ok(w.length === c[2], c[0] + ': the rules know ' + w.join(' '));
      w.forEach(function (x) { T.ok(text(c[1]).indexOf(x) >= 0, 'the text on ' + c[0] + ' does not mention ' + x + ': ' + text(c[1])); });
      T.ok(!/只能/.test(text(c[1])), 'the text on ' + c[0] + ' still says "only"');
    });
  });

  T.test('no text says what the game disproves', function () {
    var Tr = mod('i18n'), all = [], k;
    for (k in Tr.ZH) all.push(k, Tr.ZH[k]);
    for (k in Tr.EN) all.push(Tr.EN[k]);
    (function walk(v) { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') for (var q in v) walk(v[q]); })(mod('texts'));
    [[/没有?响过|has not rung|been silent/, 'the bell of Whitebell Pass rings whenever it is hit, and the tip of the court invites to it'],
      [/今天早上|this morning/i, 'the letter comes at night, see the painting on that card'],
      [/槌比你还高|taller than you/, 'the Toll is shorter than a courier'],
      [/疗伤|\bheal(s|ing)?\b/i, 'nobody is hurt in a duel']
    ].forEach(function (c) { all.forEach(function (s) { T.ok(!c[0].test(s), '"' + s + '": ' + c[1]); }); });
  });

  T.test('the lobby says truly whether the next duel changes the renown', function () {
    var Screens = mod('screens'), Match = mod('match'), Tr = mod('i18n'), S = mod('save');
    S.load();
    try {
      everywhere(function (l, W, H, at) {
        [[0, true], [0, false], [1, true], [1, false]].forEach(function (c) {
          var scr = Object.create(Screens.prototype), ui = scr.ui = paper(W, H), lines = ['Results change your renown', 'The first duel is not ranked', 'Your renown stays as it is'], said, warm;
          scr.popups = []; scr.bar = [0, 0]; scr.tip = 1; scr.fade = 1; scr.cards = {}; scr.loginSeen = true; scr.g = {};
          S.d.way = 'duel'; S.d.matches = c[0]; S.d.ranked = c[1]; scr._lobby();
          warm = Match.makeRoster(S.d, S.d.mode, c[1], {}).warmup;                     // such a match is not ranked, see test_rules.js
          said = lines.filter(function (t) { return ui.find(Tr(t)); });
          same(said, [lines[!c[1] ? 2 : (warm ? 1 : 0)]], at + ', ' + c[0] + ' matches, ' + (c[1] ? 'ranked' : 'casual'));
          same(ui.faults().filter(function (f) { return f.indexOf(Tr(said[0])) >= 0; }), [], at);
        });
      });
    } finally { S.load(); }
  });

  T.test('the armoury calls the range of close-combat weapons by one name', function () {
    var Screens = mod('screens'), D = mod('data'), Tr = mod('i18n'), S = mod('save');
    S.load();
    everywhere(function (l, W, H, at) {
      D.WEAPON_IDS.forEach(function (id) {
        var scr = Object.create(Screens.prototype), ui = scr.ui = paper(W, H), def = D.WEAPONS[id], melee = def.slot === 'melee';
        if (def.slot === 'utility') return;
        scr.sel = { slot: def.slot, id: id }; scr.bar = [0, 0]; scr.fade = 1; scr.popups = []; scr.g = {};
        scr._loadout();
        T.ok(!!ui.find(Tr('Reach')) === melee && !!ui.find(Tr('Range')) === !melee, at + ' ' + id + ': ' + ui.texts.map(function (t) { return t.str; }).filter(function (s) { return s === Tr('Range') || s === Tr('Reach'); }));
      });
    });
  });

  T.test('a card sent to friends carries a picture of the main package', function () {
    var file = path.join(JS, 'platform.js'), was = global.wx, kept = require.cache[file], card, P, jpg, i;
    global.wx = new Proxy({ onShareAppMessage: function (fn) { card = fn; }, createCanvas: function () { return { getContext: function () { return {}; } }; } }, { get: function (o, k) { return k in o ? o[k] : function () {}; } });
    try { delete require.cache[file]; P = require(file); P.init(); } finally { global.wx = was; require.cache[file] = kept; if (!kept) delete require.cache[file]; }
    card = card(); T.ok(card.title && card.imageUrl, 'without a picture WeChat photographs the canvas: ' + JSON.stringify(card));
    if (!card.imageUrl) return;
    T.ok(!/^(\/|https?:|sub\/)/.test(card.imageUrl) && fs.existsSync(path.join(ROOT, 'minigame', card.imageUrl)), card.imageUrl + ' is not a file of the main package');
    jpg = fs.readFileSync(path.join(ROOT, 'minigame', card.imageUrl));
    for (i = 2; jpg[i] === 0xff && !(jpg[i + 1] >= 0xc0 && jpg[i + 1] <= 0xc2);) i += 2 + jpg.readUInt16BE(i + 2);      // the segment with the size of the picture
    var h = jpg.readUInt16BE(i + 5), w = jpg.readUInt16BE(i + 7);
    T.ok(jpg.length < 128 * 1024 && w >= h * 1.25 && h >= 400, card.imageUrl + ': ' + w + 'x' + h + ', ' + jpg.length + ' bytes');
  });

  T.test('on a computer the first hint already names keys, on a phone it speaks of the thumb', function () {
    var file = path.join(JS, 'platform.js'), was = global.wx, kept = require.cache[file];
    [['windows', true, true], ['mac', true, true], ['android', true, false], ['ios', true, false], ['devtools', true, false], ['windows', false, true], ['ios', false, false]].forEach(function (c) {
      var o = { getSystemInfoSync: function () { return { language: 'zh_CN', platform: c[0] }; }, createCanvas: function () { return { getContext: function () { return {}; } }; } }, P;
      if (c[1]) { o.getAppBaseInfo = function () { return { language: 'zh_CN' }; }; o.getDeviceInfo = function () { return { platform: c[0] }; }; }      // newer and older clients
      global.wx = new Proxy(o, { get: function (q, k) { return k in q ? q[k] : k === 'getDeviceInfo' || k === 'getAppBaseInfo' ? undefined : function () {}; } });
      try { delete require.cache[file]; P = require(file); P.init(); } finally { global.wx = was; require.cache[file] = kept; if (!kept) delete require.cache[file]; }
      T.ok(P.hasKeyboard === c[2], c[0] + (c[1] ? '' : ', older client') + ': ' + P.hasKeyboard);
    });
  });

  /* ---- hints of the first duel, guide window ---- */
  T.test('hints and guide name keys that do what they say with a keyboard, and buttons that are on the screen without one', function () {
    var P = mod('platform'), Tr = mod('i18n'), HUD = mod('hud'), Screens = mod('screens'), S = mod('save');
    var KEYS = { Space: ['Space', 'jump'], '\u7a7a\u683c': ['Space', 'jump'], Shift: ['ShiftLeft', 'crouch'], C: ['KeyC', 'crouch'], Q: ['KeyQ', 'util'], E: ['KeyE', 'util'], R: ['KeyR', 'reload'], Esc: ['Escape', 'pause'], 1: ['Digit1', 'slot', 0], 2: ['Digit2', 'slot', 1], 3: ['Digit3', 'slot', 2] };
    var TOUCH = /thumb|[Dd]rag|\bhere\b|red seal|Auto-fire|auto-fire|shoots by itself|\u62c7\u6307|\u62d6\u52a8|\u6ed1\u52a8|\u8fd9\u91cc|\u5370\u7ae0|\u81ea\u52a8\u5c04\u51fb/, seen;
    function hud(ui, util) { return new HUD({ firstMatch: true, phase: 'live', paused: false, settings: { autoFire: true }, player: { alive: true, util: { id: util } }, shots: null }, ui); }
    function press(code, mouse) {
      var h = hud(paper(667, 375), 'frag');
      P.keys = {}; P.keyPresses = []; P.mouse.left = mouse === 'left'; P.mouse.right = mouse === 'right';
      if (code) { P.keys[code] = true; P.keyPresses = [code]; }
      h.readInput(0.016); P.keys = {}; P.keyPresses = []; P.mouse.left = P.mouse.right = false;
      return h.inp;
    }
    function keysIn(str, at) {                                             // every key the text names must do what it is named for
      (str.replace(/W A S D|WASD/g, function () { seen.move = 1; T.ok(press('KeyW').my === -1 && press('KeyD').mx === 1, at + ': W A S D do not move'); return ''; }).match(/Space|\u7a7a\u683c|Shift|Esc|\b[A-Z](?![a-z'-])|\b[1-3]\b/g) || []).forEach(function (k) {
        var q = KEYS[k]; T.ok(q, at + ': unknown key ' + k + ' in "' + str + '"'); if (!q) return;
        var got = press(q[0])[q[1]]; seen[q[1]] = 1; T.ok(got === (q.length > 2 ? q[2] : true), at + ': ' + k + ' does not ' + q[1] + ' ("' + str + '")');
      });
    }
    S.load();
    try {
      everywhere(function (l, W, H, at) {
        [true, false].forEach(function (kb) {
          var step, ui, h, line, guide;
          P.hasKeyboard = P.mouse.locked = kb; seen = {};
          ['frag', 'medi'].forEach(function (util) {
            for (step = 0; step < 8; step++) [true, false].forEach(function (auto) {
              ui = paper(W, H); h = hud(ui, util); h.m.settings.autoFire = auto; h.tut.step = step; h.tut.kind = auto ? 1 : 0; h.tut.a = 1; h._tutorial();
              line = ui.texts.map(function (t) { return t.str; }).join(l === 'zh' ? '' : ' ');
              same(ui.faults(), [], at + ' hint ' + step); T.ok(ui.texts.length <= 2, at + ': hint ' + step + ' has ' + ui.texts.length + ' lines');
              T.ok(TOUCH.test(line) === !kb, at + (kb ? ', mouse caught' : ', touch') + ': hint ' + step + ' says "' + line + '"');
              if (kb) keysIn(line, at + ' hint ' + step); else T.ok(!/Shift|Space|\b[QR]\b|[Mm]ouse|\u9f20\u6807|\u7a7a\u683c/.test(line), at + ': a phone has no such key: "' + line + '"');
              if (kb && step === 2) T.ok(/left mouse button|\u9f20\u6807\u5de6\u952e/.test(line) && press('', 'left').fire, at + ': how to shoot: "' + line + '"');
              if (kb && step === 5) T.ok(/right mouse button|\u9f20\u6807\u53f3\u952e/.test(line) && press('', 'right').ads, at + ': how to aim: "' + line + '"');
              if (!kb && step === 2) T.ok(/red seal|\u7ea2\u8272\u5370\u7ae0/.test(line) !== auto, at + ': "' + line + '" with auto-fire ' + auto);
            });
          });
          if (kb) same(Object.keys(seen).sort(), ['crouch', 'jump', 'move', 'reload', 'slot', 'util'], at + ': the hints of the first duel name these keys');
          var scr = Object.create(Screens.prototype); scr.ui = guide = paper(W, H); scr.popups = [{ type: 'guide', t: 9 }];
          scr._popup(); same(guide.faults(), [], at + ' guide'); seen = {};
          T.ok(guide.texts.length >= 9, at + ': the guide window is empty');
          if (kb) { guide.texts.forEach(function (t) { T.ok(!TOUCH.test(t.str), at + ': the guide speaks of fingers: "' + t.str + '"'); keysIn(t.str, at + ' guide'); }); same(Object.keys(seen).sort(), ['crouch', 'jump', 'move', 'pause', 'reload', 'slot', 'util'], at + ': the guide names these keys'); }
        });
      });
    } finally { P.hasKeyboard = P.mouse.locked = false; }
  });

  /* ---- honours: what they are given for ---- */
  T.test('every honour says what it is given for: in the guide, and when its stamp on the results page is tapped', function () {
    var Screens = mod('screens'), D = mod('data'), Tr = mod('i18n'), S = mod('save'), look = {};
    S.load();
    D.MEDAL_IDS.forEach(function (id) { var d = D.MEDALS[id], k = d.icon + ' ' + d.tier; T.ok(!look[k], id + ' and ' + look[k] + ' have the same stamp'); look[k] = id; });
    everywhere(function (l, W, H, at) {
      var scr = Object.create(Screens.prototype), ui = scr.ui = paper(W, H), box, stamps, row;
      scr.popups = [{ type: 'guide', t: 9 }]; scr.g = {}; scr._popup();
      row = ui.find(Tr('Honours')); T.ok(row, at + ': no way to the honours in the guide window'); if (!row) return;
      ui.tap = [row.x + row.w / 2, row.y + row.h / 2]; scr._popup(); T.ok(scr.popups[0].fame === 1, at + ': the tab does not open');
      ui.texts.length = 0; scr._popup(); same(ui.faults(), [], at + ' list of honours');
      D.MEDAL_IDS.forEach(function (id) {
        var d = D.MEDALS[id], n = ui.texts.map(function (t) { return t.str; }).indexOf(Tr(d.name)), said = '', i;
        T.ok(d.desc && n >= 0, at + ': ' + id + ' is not in the guide'); if (n < 0) return;
        for (i = n + 1; i < ui.texts.length && ui.texts[i].size === 10; i++) said += ui.texts[i].str;
        T.ok(said.replace(/ /g, '') === Tr(d.desc).replace(/ /g, ''), at + ': the guide explains ' + id + ' with "' + said + '"'); T.ok(i - n <= 3, at + ': ' + id + ' needs ' + (i - n - 1) + ' lines');
      });
      // the row of stamps on the results page
      scr.result = { t: 9 }; stamps = []; scr._stamp = function (d, cx, cy) { if (d) stamps.push([d, cx, cy]); };
      box = { medals: {}, medalXp: 99 }; D.MEDAL_IDS.slice(0, 6).forEach(function (id) { box.medals[id] = 1; });
      scr._honours(30, 200, 280, box); T.ok(stamps.length === 6, at + ': ' + stamps.length + ' of 6 stamps');
      stamps.slice(0, 6).forEach(function (s) {
        scr.toast = null; ui.tap = [s[1], s[2]]; scr._honours(30, 200, 280, box);
        T.ok(scr.toast && scr.toast.text.indexOf(Tr(s[0].name)) === 0 && scr.toast.text.indexOf(Tr(s[0].desc)) > 0, at + ': tapping ' + s[0].id + ' says ' + JSON.stringify(scr.toast && scr.toast.text));
        T.ok(scr.toast && ui.measure(scr.toast.text, 13) + 48 < W - 60, at + ': too long for a message: ' + (scr.toast && scr.toast.text));
      });
      scr.popups = []; ui.tap = [36, 206]; scr._honours(30, 200, 280, box);
      T.ok(scr.popups.length === 1 && scr.popups[0].type === 'guide' && scr.popups[0].fame === 1 && !scr.toast, at + ': the heading of the row does not open the list');
    });
  });

  T.test('what the honours say is what the match checks', function () {
    var D = mod('data'), Match = mod('match'), Tr = mod('i18n'), GUN = { kind: 'auto' }, both = function (id) { return D.MEDALS[id].desc + ' ' + Tr.ZH[D.MEDALS[id].desc]; };
    /** Honours for one fold; o changes the state just before it. */
    function fold(o, team) {
      var got = [], p = { alive: true, hp: D.MAX_HP, onGround: true, airT: 0, overT: 0, x: 0, z: 0 }, foe = { x: o.far || 5, z: 0 }, k;
      var m = { player: p, time: 100, teams: { a: team > 1 ? [p, {}] : [p], b: team > 1 ? [foe, {}] : [foe] }, roundKills: 2, pRoundKills: 0, pKills: (o.before || []).map(function (t) { return 100 - t; }), pStreak: o.streak || 0, nemesis: o.nemesis ? foe : null, medal: function (id) { got.push(id); } };
      if (o.first) m.roundKills = 1;
      for (k in o.p || {}) p[k] = o.p[k];
      Match.prototype._killMedals.call(m, foe, { def: o.def || GUN, head: !!o.head, splash: !!o.splash }); return got.join(' ');
    }
    function round(o, team) {
      var got = [], p = { alive: o.alive !== false, damagedThisRound: !!o.hurt };
      var m = { player: p, teams: { a: team > 1 ? [p, {}, {}].slice(0, team) : [p], b: [{}, {}, {}].slice(0, team) }, score: { a: 1, b: 0 }, mode: { target: o.target || 5 }, maxBehind: o.behind || 0, matchWinner: o.match ? 'a' : '', pRoundKills: o.folds || 0, aliveCount: function () { return o.up || 1; }, medal: function (id) { got.push(id); } };
      Match.prototype._roundMedals.call(m, o.won === false ? 'b' : 'a'); return got.join(' ');
    }
    same([fold({}, 1), fold({}, 2)], ['', ''], 'an ordinary fold');
    same([fold({ first: 1 }, 2), fold({ first: 1 }, 1), fold({ nemesis: 1 }, 2), fold({ nemesis: 1 }, 1)], ['first', '', 'payback', ''], 'two honours for teams only');
    ['first', 'payback', 'ace'].forEach(function (id) { T.ok(/In teams/.test(both(id)) && /组队|全队/.test(both(id)), id + ' is for teams only: ' + both(id)); });
    same([fold({ head: 1 }, 1), fold({ splash: 1 }, 1), fold({ def: { kind: 'melee' } }, 1), fold({ p: { overT: 1 } }, 1)], ['head', 'boom', 'blade', 'surge'], 'mask, blast, close combat, crane');
    same([fold({ p: { onGround: false, airT: 0.3 } }, 1), fold({ p: { onGround: false, airT: 0.1 } }, 1)], ['sky', ''], 'in the air');
    same([fold({ far: 20.1 }, 1), fold({ far: 19.9 }, 1), fold({ far: 21, splash: 1 }, 1)], ['long', '', 'boom'], 'far away'); T.ok(/ 20 metres.* 20 米/.test(both('long')), both('long'));
    same([fold({ p: { hp: D.MAX_HP / 5 } }, 1), fold({ p: { hp: D.MAX_HP / 5 + 1 } }, 1)], ['close', ''], 'a fifth of the health'); T.ok(/a fifth .* or less .*不到两成/.test(both('close')), both('close'));
    same([fold({ before: [4.4] }, 1), fold({ before: [4.6] }, 1), fold({ before: [4.4, 1] }, 1), fold({ before: [4.6, 1] }, 1)], ['double', '', 'triple', 'double'], 'one after the other');
    T.ok(/two.* 4\.5 .*4\.5 秒内击败两名/.test(both('double')) && /three.* 4\.5 .*4\.5 秒内击败三名/.test(both('triple')), both('double') + both('triple'));
    same([fold({ streak: 1 }, 1), fold({ streak: 2 }, 1), fold({ streak: 4 }, 1)], ['', 'fire', 'unstop'], 'without being folded'); T.ok(/three.*三名/.test(both('fire')) && /five.*五名/.test(both('unstop')), both('fire') + both('unstop'));
    same([round({}, 1), round({ hurt: 1 }, 1), round({ won: false }, 1)], ['flawless', '', ''], 'a round without a scratch');
    same([round({ hurt: 1, folds: 1, up: 1 }, 3), round({ hurt: 1, folds: 1, up: 2 }, 3), round({ hurt: 1, folds: 3, up: 2 }, 3), round({ hurt: 1, folds: 1 }, 1)], ['clutch', '', 'ace', ''], 'the last of the side, every rival');
    same([round({ hurt: 1, match: 1, behind: 3 }, 1), round({ hurt: 1, match: 1, behind: 2 }, 1), round({ hurt: 1, behind: 3 }, 1)], ['comeback', '', ''], 'from far behind');
  });

  /* ---- credits and licences ---- */
  T.test('the credits say what AI made, and the licence list says it in the same words', function () {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'credits-')), js = path.join(dir, 'minigame', 'js');
    var zh = '标题、加载、故事与各菜单页中的画作以及游戏图标由 AI 生成，经挑选与裁切后使用。程序、文字与三维模型在 AI 工具协助下完成。';
    var en = 'The paintings on the title, loading, story and menu pages and the game icon were generated by AI, then selected and cropped. Code, texts and 3D models were made with the help of AI tools.';
    function run(file) { var r = spawn(process.execPath, [path.join(dir, 'tools', file)], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() }; }
    try {
      fs.mkdirSync(js, { recursive: true });
      ['texts.js', 'credits.js'].forEach(function (f) { fs.copyFileSync(path.join(ROOT, 'minigame', 'js', f), path.join(js, f)); });
      fs.cpSync(path.join(ROOT, 'docs', 'licences'), path.join(dir, 'docs', 'licences'), { recursive: true });
      ['build-licences.js', 'ui/build_credits.js'].forEach(function (f) { fs.mkdirSync(path.dirname(path.join(dir, 'tools', f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'tools', f), path.join(dir, 'tools', f)); });
      T.ok(require(path.join(ROOT, 'minigame', 'js', 'texts.js')).CREDITS.some(function (c) { return c.text[0] === zh && c.text[1] === en; }), 'the declaration is not in the credits');
      var r = run('build-licences.js'), md = fs.readFileSync(path.join(dir, 'docs', 'LICENCES.md'), 'utf8');
      T.ok(r.ok, r.out); T.ok(md.indexOf(zh) > 0 && md.indexOf(en) > 0, 'the declaration is not in LICENCES.md');
      same(md.split('\n').filter(function (l) { return /Ma ?Shan ?Zheng/.test(l); }).length, 1, 'rows for the brush typeface');
      r = run('ui/build_credits.js'); T.ok(r.ok, r.out);
      same(fs.readFileSync(path.join(js, 'credits.js'), 'utf8'), fs.readFileSync(path.join(ROOT, 'minigame', 'js', 'credits.js'), 'utf8'), 'credits.js is out of date, run tools/ui/build_credits.js');
      // a softer wording and a missing address have to be noticed
      var texts = fs.readFileSync(path.join(js, 'texts.js'), 'utf8');
      [['由 AI 生成', '在 AI 协助下完成', 'that AI made the paintings'], [/zenodo\.org\/records\/8127870/g, 'zenodo.org', 'where the motion data comes from']].forEach(function (c) {
        fs.writeFileSync(path.join(js, 'texts.js'), texts.replace(c[0], c[1]));
        T.ok(!run('ui/build_credits.js').ok, 'nobody notices when the credits no longer say ' + c[2]);
      });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    everywhere(function (l, W, H, at) {
      var scr = Object.create(mod('screens').prototype), ui = scr.ui = paper(W, H);
      scr.popups = [{ type: 'credits', t: 9 }]; scr._popup();
      same(ui.faults(), [], at); ui.texts.forEach(function (t) { T.ok(t.size >= 9.5, at + ': credits in letters of ' + t.size + ': ' + t.str); });
    });
  });
};
