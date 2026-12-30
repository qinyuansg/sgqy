'use strict';
/**
 * The phone may take the graphics memory away at any moment, also while the game is setting itself up: iPhone simulators do it at a cold
 * start. Whatever the moment, the game has to arrive in the lobby, with its quality as it was. A phone that is still busy can refuse the sound as well,
 * or say it runs and stand still: it has to come by itself later, but not during a call. Plays in a browser without a window (needs Playwright).
 *
 *   sh ios/copy-game.sh <new folder> && node tools/playtest/start.js <that folder>
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), T = { js: 'text/javascript', html: 'text/html', jpg: 'image/jpeg', ttf: 'font/ttf' };
// the call in the middle of which it happens, which one of them, how often in all, whether the memory comes back
const CASES = [
  ['getExtension', 1], ['getShaderPrecisionFormat', 1], ['compileShader', 2], ['linkProgram', 1], ['linkProgram', 3], ['linkProgram', 3, 3], ['getUniformLocation', 20],
  ['texImage2D', 2], ['texImage2D', 40], ['bufferData', 30], ['drawArrays', 1], ['drawElements', 4], ['drawElements', 400, 2], ['linkProgram', 1, 1, 'never']
];
function lose(o) {                                             // in the page, before anything else
  var P = WebGLRenderingContext.prototype, plain = P[o.call], n = 0, times = 0;
  window.__lost = 0;
  P[o.call] = function () {
    var r, x;
    if (++n % o.at === 0 && times < o.times && !this.isContextLost()) {
      times++; window.__lost++;
      x = P.getExtension.__plain ? P.getExtension.__plain.call(this, 'WEBGL_lose_context') : (o.call === 'getExtension' ? plain : P.getExtension).call(this, 'WEBGL_lose_context');
      x.loseContext();
      if (!o.never) setTimeout(function () { x.restoreContext(); }, 700);
    }
    r = plain.apply(this, arguments);
    return r;
  };
}
function refuse(how) {                                          // in the page: no sound for the first eight seconds
  var P = BaseAudioContext.prototype, C = AudioContext.prototype, resume = C.resume, suspend = C.suspend, t0 = performance.now(), made = [], early = function () { return performance.now() - t0 < 8000; };
  var time = Object.getOwnPropertyDescriptor(P, 'currentTime').get, state = Object.getOwnPropertyDescriptor(P, 'state').get;
  C.resume = function () { if (early() && how === 'refused') return Promise.reject(new Error('busy')); this.__wanted = true; return resume.call(this); };
  C.suspend = function () { this.__wanted = false; return suspend.call(this); };
  Object.defineProperty(P, 'state', { get: function () { if (made.indexOf(this) < 0) { made.push(this); suspend.call(this); this.__stuck = true; } return early() ? how === 'refused' ? 'suspended' : 'running' : this.__stuck && how === 'still' && !this.__again ? 'running' : state.call(this); } });
  Object.defineProperty(P, 'currentTime', { get: function () { return early() ? 0 : time.call(this); } });
  var s2 = C.suspend; C.suspend = function () { if (!early()) this.__again = true; return s2.call(this); };
}
http.createServer((q, r) => {
  const f = path.join(ROOT, q.url.split('?')[0]);
  if (/saved\.js$/.test(f)) { r.setHeader('Content-Type', T.js); return r.end('window.__saved = {}'); }
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f).slice(1)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0, async function () {
  const at = 'http://localhost:' + this.address().port + '/index.html', todo = CASES.filter(c => !process.argv[3] || c.join(' ').includes(process.argv[3])), t0 = Date.now();
  let bad = 0;
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  async function one(c) {
    const p = await b.newPage({ viewport: { width: 480, height: 220 }, deviceScaleFactor: 1, locale: 'en-US' }), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript('(' + lose + ')(' + JSON.stringify({ call: c[0], at: c[1], times: c[2] || 1, never: !!c[3] }) + ')');
    await p.goto(at);
    let ok = true, note = '';
    try {
      if (c[3]) {                                              // it never comes back: the game says so and starts again when asked to
        await p.waitForFunction("document.getElementById('note') && /graphics memory/.test(document.getElementById('note').textContent)", null, { timeout: 25000 });
      } else {
        await p.waitForFunction((n) => window.__lost >= n && window.__game && __game.state === 'menu' && __game.screens && !__game.r.gl.isContextLost(), c[2] || 1, { timeout: 45000 });
        note = await p.evaluate("'tier ' + __game.quality + ' step ' + __game.step + (__game.qLock ? ' LOCKED' : '') + ' frame errors ' + __game.errors.toFixed(1) + (__game.fatal ? ' FATAL' : '')");
        ok = !/LOCKED|FATAL/.test(note);
      }
    } catch (e) { ok = false; note = await p.evaluate("(window.__game ? __game.state : 'no game') + ' lost ' + window.__lost + ' ' + (document.getElementById('note') || {}).textContent"); }
    if (errors.length) ok = false;
    if (!ok) bad++;
    console.log((ok ? '  ok   ' : '  FAIL ') + c.join(' ') + ': ' + note + ' ' + errors.join(' | ').slice(0, 200));
    await p.close();
  }
  async function sound(how) {
    const p = await b.newPage({ viewport: { width: 480, height: 220 }, deviceScaleFactor: 1, locale: 'en-US' }), live = "__app.sounds.length && __app.sounds[0].state === 'running' && __app.sounds[0].currentTime > ";
    let note = '';
    await p.addInitScript('(' + refuse + ')(' + JSON.stringify(how) + ')');
    await p.goto(at);
    try {
      await p.waitForFunction(live + '0', null, { timeout: 40000 }); note = 'by itself after ' + await p.evaluate('Math.round(performance.now() / 1000)') + ' s';
      await p.evaluate("__native('soundOff')"); await p.waitForTimeout(5000);
      if (await p.evaluate('__app.sounds[0].state') !== 'suspended') throw new Error('it plays during a call');
      const t = await p.evaluate("__native('soundOn'), __app.sounds[0].currentTime");
      await p.waitForFunction(live + (t + 0.2), null, { timeout: 8000 }); note += ', silent during a call, back after it';
      console.log('  ok   sound ' + how + ': ' + note);
    } catch (e) { bad++; console.log('  FAIL sound ' + how + ': ' + note + ' ' + e.message.split('\n')[0] + ' ' + await p.evaluate('JSON.stringify(__app.sounds.map(function (c) { return [c.state, c.currentTime]; }))')); }
    await p.close();
  }
  if (!process.argv[3] || process.argv[3] === 'sound') await Promise.all(['refused', 'still'].map(sound));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()); }));
  await b.close();
  console.log(bad + ' failed, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  process.exit(bad ? 1 : 0);
});
