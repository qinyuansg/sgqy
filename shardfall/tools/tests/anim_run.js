'use strict';
/**
 * Runs the animation tests in plain Node: node --expose-gc tools/tests/anim_run.js [word]
 * Every anim_test*.js exports function (T, H) like the simulation tests, so tools/tests/run.js can take them over as they are.
 */
var fs = require('fs'), path = require('path'), pass = 0, fail = 0, cur = null;
var T = {
  test: function (name, fn) {
    cur = { bad: [], info: [] };
    var t0 = Date.now();
    try { fn(); } catch (e) { cur.bad.push(e.stack || String(e)); }
    if (cur.bad.length) fail++; else pass++;
    console.log((cur.bad.length ? '  FAIL ' : '  ok   ') + name + (cur.info.length ? '  [' + cur.info.join('; ') + ']' : '') + (Date.now() - t0 > 400 ? '  ' + (Date.now() - t0) + ' ms' : ''));
    cur.bad.slice(0, 8).forEach(function (b) { console.log('       ' + b); });
  },
  ok: function (v, msg) { if (!v) cur.bad.push(msg || 'expected a true value'); },
  near: function (got, want, tol, msg) { if (!(Math.abs(got - want) <= tol)) cur.bad.push((msg || 'value') + ': got ' + got + ', want ' + want + ' +- ' + tol); },
  less: function (got, lim, msg) { if (!(got <= lim)) cur.bad.push((msg || 'value') + ': got ' + got + ', limit ' + lim); },
  info: function (s) { cur.info.push(s); }
};
var only = process.argv[2] || '';
fs.readdirSync(__dirname).filter(function (f) { return /^anim_test.*\.js$/.test(f) && f.indexOf(only) >= 0; }).sort().forEach(function (f) {
  console.log(f);
  require(path.join(__dirname, f))(T, null);
});
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
