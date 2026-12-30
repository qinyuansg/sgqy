'use strict';
/**
 * What the scripted players of thumbs.js reach in the three exercises of the practice yard: to set the marks, and to see whether the
 * scores tell a practised hand from a new one. Not people, see there.
 *
 *   node tools/playtest/yard.js [times 30] [player] [touch|mouse]
 */
var path = require('path'), U = require('./thumbs');
var dir = path.join(__dirname, '..', '..', 'minigame', 'js'), times = +process.argv[2] || 30, only = process.argv[3], mouse = process.argv[4] === 'mouse';

function rng(seed) { var r = seed | 1; return function () { r = Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; }
function q(l, p) { l = l.slice().sort(function (a, b) { return a - b; }); return l[Math.min(l.length - 1, Math.floor(l.length * p))]; }

Object.keys(U.PEOPLE).filter(function (k) { return !only || k === only; }).forEach(function (who) {
  var G = U.load(dir), Yard = require(path.join(dir, 'yard.js')), S = require(path.join(dir, 'save.js')), was = Math.random, out = {};
  S.load();
  Yard.ORDER.forEach(function (id) {
    var i, m, th, t, l = [], hurt = [], prof = G.profile({ matches: 6, rating: 0 });
    for (i = 0; i < times; i++) {
      Math.random = rng(i * 104729 + 7);
      m = new G.Match(G.game, { mode: 'duel', ranked: false, map: 'court', mut: '', yard: id, roster: G.Match.makeRoster(prof, 'duel', false, { run: true }),
        settings: { sens: 0.5, autoFire: true, aimAssist: true, haptics: false, motion: true, mirror: false, btnScale: 1, sfx: 0.8, music: 0.5, mouseAuto: false, mouseAssist: true, ears: true, classic: false }, firstMatch: false, learner: true });
      G.P.keys = {}; G.P.hasKeyboard = G.P.mouse.locked = G.P.mouse.left = false;
      m.hud.saveSettings = null; m.introT = 999;
      while (m.nav.survey && !m.nav.survey(500));
      th = new U.Thumbs(G, m, who, rng(i * 7919 + 13)); th.mouse = mouse;
      for (t = 0; m.phase !== 'camp' && t < 6000; t++) { th.step(1 / 60); m.update(1 / 60); }
      if (m.phase !== 'camp') throw new Error(id + ' never ends: ' + m.phase);
      l.push(m.yard.score); hurt.push(m.yard.hurts);
    }
    out[id] = { low: q(l, 0.1), mid: q(l, 0.5), high: q(l, 0.9), top: q(l, 1), hurts: q(hurt, 0.5), marks: Yard.DRILLS[id].marks.map(function (k) { return l.filter(function (s) { return s >= k; }).length; }).join('/') };
  });
  Math.random = was;
  console.log(who + (mouse ? ' mouse' : ' touch'), JSON.stringify(out));
});
