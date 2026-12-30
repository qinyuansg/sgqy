'use strict';
/**
 * Runs the simulation and animation tests in plain Node (no browser, no packages):
 *   node tools/tests/run.js            all test_*.js and anim_test*.js in this folder
 *   node tools/tests/run.js ballistics only files whose name contains the word
 * A test file exports function (T, H): T.test(name, fn), T.ok, T.near, T.less, T.info; H = harness.js.
 * Every file has a process of its own, because the harness puts stand-ins in the place of real modules; a few run at the same time.
 */
var fs = require('fs'), os = require('os'), path = require('path'), spawn = require('child_process').spawn;

if (process.argv[2] === '--file') one(process.argv[3]); else all(process.argv[2] || '');

/** One file, in this process. */
function one(f) {
  var pass = 0, fail = 0, cur = null;
  var T = {
    test: function (name, fn) {
      if (cur) throw new Error('the test "' + name + '" stands inside another one, whose failures would be lost');
      cur = { bad: [], info: [] };
      var t0 = Date.now();
      try { fn(); } catch (e) { cur.bad.push(e.stack || String(e)); }
      if (cur.bad.length) fail++; else pass++;
      console.log((cur.bad.length ? '  FAIL ' : '  ok   ') + name + (cur.info.length ? '  [' + cur.info.join('; ') + ']' : '') + (Date.now() - t0 > 400 ? '  ' + (Date.now() - t0) + ' ms' : ''));
      cur.bad.slice(0, 6).forEach(function (b) { console.log('       ' + b); });
      cur = null;
    },
    ok: function (v, msg) { if (!v) cur.bad.push(msg || 'expected a true value'); },
    /** |got - want| <= tol */
    near: function (got, want, tol, msg) { if (!(Math.abs(got - want) <= tol)) cur.bad.push((msg || 'value') + ': got ' + got + ', want ' + want + ' +- ' + tol); },
    less: function (got, lim, msg) { if (!(got <= lim)) cur.bad.push((msg || 'value') + ': got ' + got + ', limit ' + lim); },
    info: function (s) { cur.info.push(s); }
  };
  require(path.join(__dirname, f))(T, require('./harness'));
  console.log('#' + pass + ' ' + fail);
  process.exitCode = fail ? 1 : 0;
}

/** All files whose name contains the word; their reports appear in the order of the names. */
function all(word) {
  var files = fs.readdirSync(__dirname).filter(function (f) { return /^(anim_)?test.*\.js$/.test(f) && f.indexOf(word) >= 0; }).sort();
  var out = [], next = 0, shown = 0, pass = 0, fail = 0, i;
  function start() {
    if (next >= files.length) return;
    var k = next++, text = '', p = spawn(process.execPath, ['--expose-gc', __filename, '--file', files[k]]);
    p.stdout.on('data', function (d) { text += d; });
    p.stderr.on('data', function (d) { text += d; });
    p.on('close', function (code) {
      var m = /#(\d+) (\d+)\s*$/.exec(text);
      if (m) { pass += +m[1]; fail += +m[2]; text = text.slice(0, m.index); } else { fail++; text += '  FAIL ended early (' + code + ')\n'; }
      out[k] = files[k] + '\n' + text;
      while (shown < files.length && out[shown] !== undefined) process.stdout.write(out[shown++]);
      if (shown === files.length) { console.log(pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0; }
      start();
    });
  }
  if (!files.length) console.log('no test file with "' + word + '" in its name');
  for (i = 0; i < Math.max(2, os.cpus().length - 1); i++) start();
}
