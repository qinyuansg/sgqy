'use strict';
/**
 * The record of trials: what happened in the last duels, in figures, so that two versions, two people or two settings can be compared.
 * It stays in the storage of this device. Nothing here sends anything anywhere: whoever wants to pass it on copies it by hand
 * (settings, "Play record") and can erase it there. No names, no numbers that identify a device, only the size of its screen.
 */
var P = require('./platform');

var KEY = 'shardfall_trials_v1', MOST = 40, EDITION = 5, FEW = 3, LAST = 10;
var list = null;

var Diary = {};

function load() {
  if (list) return list;
  list = [];
  try { var l = JSON.parse(P.storageGet(KEY) || '[]'); if (Array.isArray(l)) list = l.filter(function (e) { return e && typeof e === 'object' && e.at; }).slice(-MOST); } catch (e) { list = []; }
  return list;
}
function r1(v) { return Math.round(v * 10) / 10; }
function two(n) { return (n < 10 ? '0' : '') + n; }

/** One finished duel. res as from Match._buildResult, s = settings, ui = where it was drawn. */
Diary.add = function (res, s, ui) {
  var c = res.coach, d = new Date(P.now()), m = res.meter || { n: 0, t: 0, slow: 0, worst: 0 }, f = c && c.first, e;
  if (!c) return null;
  e = {
    v: EDITION, old: s.classic ? 1 : 0, at: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()),
    by: res.desk ? 'mouse' : 'touch', map: res.map, mode: res.mode, ranked: res.ranked ? 1 : 0, won: res.won ? 1 : 0, quit: res.quit ? 1 : 0, score: res.roundsWon + ':' + res.roundsLost, sec: Math.round(c.t),
    see1: f ? r1(f.sight) : -1, hit1: f ? r1(f.hit) : -1, see: r1(c.sight), hit: r1(c.hit),                                       // first round, then the average of all; -1 = never
    shots: c.shots, hits: Math.round(c.hits), acc: Math.round(c.acc * 100), cover: Math.round(c.cover), taken: Math.round(c.taken), unseen: Math.round(c.unseen), slips: res.slips || 0,
    fps: m.t > 0 ? Math.round(m.n / m.t) : 0, slow: m.n ? r1(100 * m.slow / m.n) : 0, worst: Math.round(m.worst * 1000),
    sens: Math.round(s.sens * 100), auto: (res.desk ? s.mouseAuto : s.autoFire) ? 1 : 0, help: (res.desk ? s.mouseAssist : s.aimAssist) ? 1 : 0, calm: s.motion === false ? 1 : 0, size: Math.round((s.btnScale || 1) * 100), q: s.quality,
    screen: ui ? Math.round(ui.W) + 'x' + Math.round(ui.H) + '@' + r1(ui.s) : ''
  };
  load().push(e);
  while (list.length > MOST) list.shift();
  Diary.save();
  return e;
};

Diary.save = function () { P.storageSet(KEY, JSON.stringify(list || [])); };
Diary.all = function () { return load(); };
Diary.erase = function () { list = []; Diary.save(); };
Diary.forget = function () { list = null; };             // for tests: read the storage again

/** How it usually goes: average accuracy and time to the first hit of the last duels with the same input, or null as long as there are too few. */
Diary.usual = function (by) {
  var l = load().filter(function (e) { return e.by === by && !e.old && !e.quit && e.shots >= 5; }).slice(-LAST), a = 0, h = 0, n = 0, i;
  if (l.length < FEW) return null;
  for (i = 0; i < l.length; i++) { a += l[i].acc; if (l[i].hit >= 0) { h += l[i].hit; n++; } }
  return { n: l.length, acc: a / l.length / 100, hit: n ? h / n : -1 };
};

var COLS = ['v', 'old', 'at', 'by', 'map', 'mode', 'ranked', 'won', 'quit', 'score', 'sec', 'see1', 'hit1', 'see', 'hit', 'shots', 'hits', 'acc', 'cover', 'taken', 'unseen', 'slips', 'fps', 'slow', 'worst', 'sens', 'auto', 'help', 'calm', 'size', 'q', 'screen'];
/** The whole record as a table that any spreadsheet opens. */
Diary.text = function () {
  return COLS.join(',') + '\n' + load().map(function (e) { return COLS.map(function (k) { return e[k] === undefined ? '' : e[k]; }).join(','); }).join('\n');
};
Diary.COLS = COLS;

module.exports = Diary;
