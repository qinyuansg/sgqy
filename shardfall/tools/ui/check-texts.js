#!/usr/bin/env node
/**
 * Checks the two languages of the interface against each other:
 *   node tools/ui/check-texts.js [--list]
 * Every key passed to T() and every name in data.js needs a Chinese entry in js/i18n.js, no entry may be left over,
 * placeholders must match, and the [Chinese, English] pairs of texts.js must be complete. The typefaces in minigame/art have to
 * carry every character that any script of the game writes, and no text may use a word that does not belong into a game for ages 12
 * and up without purchases. --list prints missing keys as JSON.
 */
var fs = require('fs'), path = require('path');
var JS = path.join(__dirname, '..', '..', 'minigame', 'js');
var T = require(path.join(JS, 'i18n.js')), D = require(path.join(JS, 'data.js')), TX = require(path.join(JS, 'texts.js'));

var used = {}, problems = [];
function use(k, where) { if (typeof k === 'string' && k) (used[k] = used[k] || {})[where] = 1; }

/* ---- keys in the sources: string literals inside T(...) and inside the helpers that translate their first argument */
var files = fs.readdirSync(JS).filter(function (f) { return /\.js$/.test(f) && f !== 'i18n.js' && f !== 'texts.js'; }).map(function (f) { return path.join(JS, f); });
files.push(path.join(JS, '..', 'game.js'));
// other modules may have functions of the same names
files = files.filter(function (f) { return /require\('\.\/(js\/)?(i18n|data)'\)/.test(fs.readFileSync(f, 'utf8')); });
var CALL = /(?:\bT|\b_header|\b_head|\bxp|\badd|\bname|\bchoices)\(/g;
files.forEach(function (file) {
  var src = fs.readFileSync(file, 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''), m;
  CALL.lastIndex = 0;
  while ((m = CALL.exec(src))) {
    // depth counts the brackets of calls and lists inside the argument; plain grouping brackets do not add to it
    var i = CALL.lastIndex, depth = 1, open = [], first = true, lit, prev = '';
    while (depth > 0 && i < src.length) {
      var c = src.charAt(i);
      if (c === '(' || c === '[') { var add = c === '[' || /[\w\])]$/.test(prev) ? 1 : 0; open.push(add); depth += add; }
      else if (c === ')' || c === ']') depth -= open.length ? open.pop() : 1;
      else if (c === ',' && depth === 1) first = false;
      else if (c === "'" || c === '"') {
        lit = ''; i++;
        while (src.charAt(i) !== c) { if (src.charAt(i) === '\\') { i++; lit += src.charAt(i) === 'n' ? '\n' : src.charAt(i); } else lit += src.charAt(i); i++; }
        // literals that are compared or used as an index are not texts
        if (first && depth === 1 && !/[=!]==\s*$/.test(prev) && !/^\s*(===|!==|\+)/.test(src.substr(i + 1, 6))) use(lit, path.basename(file));
      }
      prev = (prev + c).slice(-6);
      i++;
    }
  }
});
/* ---- keys kept in tables: marked in the sources by a comment "texts:" on the line before */
files.forEach(function (file) {
  var src = fs.readFileSync(file, 'utf8'), re = /\/\/ texts:[^\n]*\n([\s\S]*?);\n/g, m, s, lit = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
  while ((m = re.exec(src))) while ((s = lit.exec(m[1]))) { var v = (s[1] === undefined ? s[2] : s[1]).replace(/\\'/g, "'"); if (/[A-Z]/.test(v.charAt(0))) use(v, path.basename(file)); }
});

/* ---- names in the data tables */
function each(o, f) { for (var k in o) f(o[k], k); }
each(D.WEAPONS, function (w) { use(w.name, 'weapons'); });
each(D.FINISHES, function (f) { use(f.name, 'finishes'); });
each(D.RARITY, function (f) { use(f.name, 'rarity'); });
each(D.PALETTES, function (f) { use(f.name, 'dyes'); });
each(D.COURIERS, function (f) { use(f.name, 'couriers'); });
each(D.TIERS, function (f) { use(f.name, 'tallies'); });
each(D.MODES, function (f) { use(f.name, 'modes'); });
each(D.MEDALS, function (f) { use(f.name, 'honours'); use(f.desc, 'honours'); });
each(D.MUTATORS, function (f) { use(f.name, 'twists'); use(f.desc, 'twists'); });
each(D.STORY, function (f) { use(f.name, 'story'); use(f.warden, 'story'); use(f.title, 'story'); });
each(D.MISSIONS, function (f) { use(f.text, 'errands'); });
each(D.BOT_NAMES, function (f) { use(f, 'names'); });
each(D.MAPS, function (f) { use(f.name, 'courts'); });
use(D.SEASON.name, 'season');
['step1', 'step2', 'step3'].forEach(function (k) { use(k, 'tallies'); });

/* ---- compare */
var missing = Object.keys(used).filter(function (k) { return T.ZH[k] === undefined; });
if (process.argv.indexOf('--list') >= 0) { console.log(JSON.stringify(missing, null, 1)); process.exit(0); }
missing.forEach(function (k) { problems.push('no Chinese for ' + JSON.stringify(k) + ' (' + Object.keys(used[k]).join(', ') + ')'); });
Object.keys(T.ZH).forEach(function (k) {
  if (!used[k]) problems.push('unused entry ' + JSON.stringify(k));
  if ((k.indexOf('{n}') >= 0) !== (T.ZH[k].indexOf('{n}') >= 0)) problems.push('placeholder differs: ' + JSON.stringify(k));
});
Object.keys(T.EN).forEach(function (k) { if (!used[k]) problems.push('unused English entry ' + JSON.stringify(k)); });
// an entry written twice would silently replace the first one
(function () {
  var src = fs.readFileSync(path.join(JS, 'i18n.js'), 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''), re = /\bvar (\w+) = \{([\s\S]*?)\n\};/g, m, e;
  while ((m = re.exec(src))) {
    var seen = {}, entry = /(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*(:)?/g;
    while ((e = entry.exec(m[2]))) if (e[3]) { var k = (e[1] === undefined ? e[2] : e[1]).replace(/\\(.)/g, '$1'); if (seen[k]) problems.push('entry written twice in ' + m[1] + ': ' + JSON.stringify(k)); seen[k] = 1; }
  }
})();
(function pairs(o, where) {
  if (Array.isArray(o) && o.length === 2 && typeof o[0] === 'string') {
    if (!/[\u4e00-\u9fff]/.test(o[0]) || /[\u4e00-\u9fff]/.test(o[1]) || !o[1]) problems.push('incomplete pair at ' + where);
    if ((o[0].match(/\n/g) || []).length !== (o[1].match(/\n/g) || []).length) problems.push('line breaks differ at ' + where);
    return;
  }
  if (o && typeof o === 'object') each(o, function (v, k) { if (k !== 'art') pairs(v, where + '.' + k); });
})(TX, 'texts');

/* ---- characters without a glyph: the phone would draw them in a font of its own, or as empty boxes */
require('./font-chars').lacking().forEach(function (l) { problems.push(l); });

/* ---- words: nobody is hurt here, nothing is sold and nothing is a gamble. The notice for the age rating says so itself. */
(function () {
  var ZH_NO = /杀|死|尸|亡|鲜血|流血|血战|嗜血|骷髅|赌|抽奖|抽卡|中奖|开奖|博彩|彩票|充值|首充|氪|付费|购买|特价|限时|最后机会|再不/;
  var EN_NO = /\b(kill\w*|dead|deadly|deaths?|die[ds]?|dying|blood\w*|gore|corpse\w*|murder\w*|slaughter\w*|slay\w*|gambl\w*|jackpot|lotter\w*|casino|bets?|betting|purchas\w*|buy now|limited time|last chance|hurry up|K\/D)\b/i;
  function look(s, where) {
    var m = ZH_NO.exec(s) || EN_NO.exec(s);
    if (m && s !== T.ZH[NOTICE] && s !== NOTICE) problems.push('word "' + m[0] + '" at ' + where + ': ' + JSON.stringify(s.slice(0, 60)));
  }
  var NOTICE = Object.keys(T.ZH).filter(function (k) { return /simple arena shooter for ages \d+/.test(k); })[0];
  if (!NOTICE) problems.push('the notice for the age rating is missing');
  Object.keys(T.ZH).forEach(function (k) { if (T.EN[k] === undefined) look(k, 'i18n.js'); look(T.ZH[k], 'i18n.js'); });
  Object.keys(T.EN).forEach(function (k) { look(T.EN[k], 'i18n.js'); });
  (function all(o, where) { if (typeof o === 'string') look(o, where); else if (o && typeof o === 'object') each(o, function (v, k) { all(v, where + '.' + k); }); })(TX, 'texts');
})();

var odd = require('./font-chars').odd();
if (odd) console.log('  note: the typefaces of the game have no ' + odd + ' for its name; phones draw it with a typeface of their own until the developer runs tools/ui/build_fonts.py');
problems.forEach(function (p) { console.log('  - ' + p); });
console.log(problems.length ? problems.length + ' problem(s)' : 'texts ok: ' + Object.keys(used).length + ' keys');
process.exit(problems.length ? 1 : 0);
