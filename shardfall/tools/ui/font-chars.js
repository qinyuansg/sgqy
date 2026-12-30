#!/usr/bin/env node
/**
 * Which characters the three typefaces of the interface need, and whether the built files have them.
 *   node tools/ui/font-chars.js            the needed characters as JSON { sans, serif, brush } (build_fonts.py reads this)
 *   node tools/ui/font-chars.js --check    names every character that a file in minigame/art lacks, with the scripts that write it
 * check-texts.js does the same test, so a new text in any module of the merged game fails there until the fonts are built again.
 *
 * The sans has to carry every string of every script of the package: messages of game.js or loader.js count as well. The serif and
 * the brush carry the texts that are set in them; where one of their characters is missing the sans stands in.
 */
var fs = require('fs'), path = require('path');
var GAME = path.join(__dirname, '..', '..', 'minigame'), JS = path.join(GAME, 'js'), FACES = ['sans', 'serif', 'brush'];

var MARKS = '\u00b7\u00d7\u2013\u2014\u2018\u2019\u201c\u201d\u2026，。！？：；、（）「」《》·';
// Their Chinese strings are texts. In all other modules short strings are seals and single words, which are set in the serif, and
// sentences are notices for the phone's own dialog.
var TEXT_FILES = ['i18n.js', 'texts.js', 'data.js', 'credits.js'], SHORT = 14;
// The game may have to take another name when it is registered (tools/set-listing.js). The names the publishing guide proposes for
// that (docs/wechat-publish-sop.md, A.1) are in all three typefaces; a character of any other name may be missing.
var SPARE = ['折火对决', '一纸对决', '碎星信使'], TITLE = 'the name of the game';

/** All string literals of a script, unescaped. Comments and regular expressions are passed over. */
function strings(src, name) {
  var out = [], i = 0, n = src.length, prev = '', c, q, s;
  while (i < n) {
    c = src.charAt(i);
    if (c === '/' && src.charAt(i + 1) === '/') { while (i < n && src.charAt(i) !== '\n') i++; continue; }
    if (c === '/' && src.charAt(i + 1) === '*') { i = src.indexOf('*/', i + 2) + 2; if (i < 2) throw new Error(name + ': a comment does not end'); continue; }
    if (c === '/' && (/[(,=:\[!&|?{};+\-*%~^<>]/.test(prev) || !prev || /\breturn\s*$/.test(src.slice(Math.max(0, i - 10), i)))) {
      for (i++, q = false; i < n; i++) { c = src.charAt(i); if (c === '\\') i++; else if (c === '[') q = true; else if (c === ']') q = false; else if (c === '/' && !q) break; else if (c === '\n') throw new Error(name + ': cannot read a regular expression'); }
      i++; prev = '/'; continue;
    }
    if (c === "'" || c === '"') {
      for (q = c, s = '', i++; ; i++) {
        c = src.charAt(i);
        if (c === q) break;
        if (c === '' || c === '\n') throw new Error(name + ': cannot read a string: ' + s.slice(0, 40));
        if (c !== '\\') { s += c; continue; }
        c = src.charAt(++i);
        if (c === 'u') { s += String.fromCharCode(parseInt(src.substr(i + 1, 4), 16)); i += 4; }
        else if (c === 'x') { s += String.fromCharCode(parseInt(src.substr(i + 1, 2), 16)); i += 2; }
        else if (c === '\r' || c === '\n') { /* the string goes on in the next line */ }
        else s += { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[c] || c;
      }
      out.push(s); i++; prev = q; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

function scripts(dir, out) {
  fs.readdirSync(dir).sort().forEach(function (f) {
    var p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) scripts(p, out); else if (/\.js$/.test(f) && f !== 'manifest.js') out.push(p);
  });
  return out;
}

/** { sans: { character: [scripts] }, serif: …, brush: … } without plain ASCII, which every face with Latin letters has anyway. */
function need() {
  var set = { sans: {}, serif: {}, brush: {} };
  function put(face, str, where) { for (var i = 0; i < str.length; i++) { var c = str.charAt(i), l; if (c > '\x7f') { l = set[face][c] || (set[face][c] = []); if (l.indexOf(where) < 0) l.push(where); } } }
  function all(o, face, where, skip) { if (typeof o === 'string') put(face, o, where); else for (var k in o) if (!skip || skip.indexOf(k) < 0) all(o[k], face, where, skip); }
  var T = require(path.join(JS, 'i18n.js')), X = require(path.join(JS, 'texts.js')), D = require(path.join(JS, 'data.js')), k, n, was = T.lang, name = T.ZH.SHARDFALL;
  scripts(GAME, []).forEach(function (p) {
    var f = path.relative(GAME, p).replace(/\\/g, '/');
    strings(fs.readFileSync(p, 'utf8'), f).forEach(function (s) {
      s = s.split(name).join('');
      put('sans', s, f);
      if (TEXT_FILES.indexOf(path.basename(p)) < 0 && s.length <= SHORT) put('serif', s.replace(/[^\u2e80-\uffff]/g, ''), f);
    });
  });
  put('sans', MARKS, 'marks'); put('serif', MARKS, 'marks');
  FACES.forEach(function (face) { put(face, name, TITLE); SPARE.forEach(function (s) { put(face, s, 'spare names'); }); });

  // which texts are set in the serif and the brush: text styles 2 and 3 of js/ui.js
  // names, headings, buttons and other short words; whole sentences of the interface are set in the sans
  for (k in T.ZH) if (T.ZH[k].length <= SHORT && k !== 'SHARDFALL') put('serif', T.ZH[k], 'i18n.js');
  all([X.COURTS, X.PROLOGUE, X.CHAPTERS, X.EPILOGUE], 'serif', 'texts.js', ['art', 'tip', 'lose']);
  for (k in X.WEAPONS) all(X.WEAPONS[k].lore, 'serif', 'texts.js');
  all(D.COURT_SEAL, 'serif', 'data.js');
  T.setLang('zh');
  for (n = 0; n <= 10; n++) put('serif', T.num(n), 'i18n.js');      // put into texts like "Fold {n}" while the game runs
  T.setLang(was);
  X.CHAPTERS.forEach(function (c) { put('brush', c.fold[0], 'texts.js'); });
  for (k in D.MAPS) put('brush', T.ZH[D.MAPS[k].name], 'i18n.js');
  ['Victory', 'Defeat', 'Begin!', 'Draw', 'Round won', 'Round lost'].forEach(function (w) { put('brush', T.ZH[w], 'i18n.js'); });
  put('brush', '一二三对', 'hud2.js');
  // the signs on the slabs of the Crossing
  var R = require(path.join(JS, 'crossing.js')), F = require(path.join(JS, 'folds.js'));
  [F.SCHOOLS, F.PACTS].forEach(function (o) { for (var k in o) put('brush', o[k].glyph || '', 'folds.js'); });
  [R.KINDS, R.REWARDS, R.OMENS].forEach(function (o) { for (var k in o) put('brush', o[k].glyph || '', 'crossing.js'); });
  put('brush', '远行折谱', 'screens.js');
  return set;
}

/** Characters of a TrueType file: { character code: true }, read from its character map (formats 4 and 12). */
function cmap(file) {
  var b = fs.readFileSync(file), i, j, c, at = 0, best = -1, sub = 0, has = {};
  for (i = 0; i < b.readUInt16BE(4); i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') at = b.readUInt32BE(20 + i * 16);
  if (!at) throw new Error(file + ' has no character map');
  for (i = 0; i < b.readUInt16BE(at + 2); i++) {
    var p = b.readUInt16BE(at + 4 + i * 8), e = b.readUInt16BE(at + 6 + i * 8), o = at + b.readUInt32BE(at + 8 + i * 8), f = b.readUInt16BE(o), rank = (f === 12 ? 2 : (f === 4 ? 1 : -1)) * (p === 3 || p === 0 ? 1 : -1);
    if (rank > best) { best = rank; sub = o; }
  }
  if (best < 0) throw new Error(file + ': unknown kind of character map');
  if (b.readUInt16BE(sub) === 12) {
    for (i = 0; i < b.readUInt32BE(sub + 12); i++) for (c = b.readUInt32BE(sub + 16 + i * 12); c <= b.readUInt32BE(sub + 20 + i * 12); c++) has[c] = true;
    return has;
  }
  var n = b.readUInt16BE(sub + 6) / 2, end = sub + 14, start = end + n * 2 + 2, delta = start + n * 2, range = delta + n * 2;
  for (i = 0; i < n; i++) {
    var s = b.readUInt16BE(start + i * 2), t = b.readUInt16BE(end + i * 2), d = b.readUInt16BE(delta + i * 2), r = b.readUInt16BE(range + i * 2);
    for (c = s; c <= t && c < 0xffff; c++) {
      j = r === 0 ? (c + d) & 0xffff : b.readUInt16BE(range + i * 2 + r + (c - s) * 2);
      if (j) has[c] = true;
    }
  }
  return has;
}

/** Characters of the game's name that a typeface lacks: a phone draws them with a typeface of its own, the title looks patched. */
function odd() {
  var set = need(), out = '';
  FACES.forEach(function (face) {
    var has = cmap(path.join(GAME, 'art', 'fold_' + face + '.ttf')), c;
    for (c in set[face]) if (String(set[face][c]) === TITLE && !has[c.charCodeAt(0)] && out.indexOf(c) < 0) out += c;
  });
  return out;
}

/** One line for every typeface that lacks something, apart from the name of the game: see odd(). */
function lacking() {
  var set = need(), out = [];
  FACES.forEach(function (face) {
    var file = path.join(GAME, 'art', 'fold_' + face + '.ttf'), has = cmap(file), gone = [], where = {}, c;
    for (c in set[face]) {
      // some letters in the names of people (the L with a stroke, for one) are not in these typefaces: the device draws them with its own font
      if (has[c.charCodeAt(0)] || (c >= '\u0100' && c < '\u0250') || String(set[face][c]) === TITLE) continue;
      gone.push(c); set[face][c].forEach(function (f) { where[f] = 1; });
    }
    if (face !== 'brush') for (c = 32; c < 127; c++) if (!has[c]) gone.push(String.fromCharCode(c));
    if (gone.length) out.push('art/fold_' + face + '.ttf has no ' + gone.sort().join('') + ' (' + Object.keys(where).join(', ') + '): run tools/ui/build_fonts.py');
  });
  return out;
}

module.exports = { strings: strings, need: need, cmap: cmap, lacking: lacking, odd: odd };

if (require.main === module) {
  if (process.argv.indexOf('--check') >= 0) {
    var bad = lacking();
    bad.forEach(function (l) { console.log('  - ' + l); });
    console.log(bad.length ? 'fonts are incomplete' : 'fonts cover every text');
    process.exit(bad.length ? 1 : 0);
  }
  var set = need(), res = {};
  FACES.forEach(function (f) { res[f] = Object.keys(set[f]).sort().join(''); });
  console.log(JSON.stringify(res));
}
