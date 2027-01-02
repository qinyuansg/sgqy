// A quick child and slow files: who presses start at once still finds the first park in its place. Only after five seconds of waiting the curtain opens without it, and then it grows. node slowfiles.js
const L = require('./lib.js'), t = new Date(), day = [t.getFullYear(), t.getMonth() + 1, t.getDate()].join('-'); let bad = 0; const T = (ok, s, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', s, more); };
const visit = async (text, late, fresh, watch) => {
  const { p, errs, b } = await L.open({ touch: true, fresh, save: fresh ? undefined : L.save({ stars: { sun: 3, zebra: 2, cloud: 1 }, s: { moods: [[day, 'happy']] } }) });
  await p.waitForSelector('#title.on'); await p.route('**/assets/**', async r => { await new Promise(k => setTimeout(k, late)); await r.continue().catch(() => { }); }); await p.waitForFunction('!game.busy');
  const ready = await p.evaluate(() => { game.on.start(); return game.hub.isles.filter(q => q.built).length; }); if (fresh) { await p.waitForFunction('game.mode==="tale"'); await p.waitForTimeout(watch); await p.evaluate(() => game.on.skiptale()); }
  const r = await p.evaluate(() => new Promise(ok => { const t0 = performance.now(), wipe = document.querySelector('#wipe'); let open = 0, small = 0; (function look() { const n = performance.now(), q = game.hub.isles[game.hub.i]; if (!open && game.mode === 'hub' && !game.busy && getComputedStyle(wipe).visibility === 'hidden') open = n; if (open && q.built && q.o.scale.x < .8) small++; if (open && q.built && q.o.scale.x === 1 || n - t0 > 40000) return ok({ shut: Math.round(open - t0), empty: Math.round(n - open), built: q.built, small }); setTimeout(look, 15); })(); }));
  T(r.built && (r.empty < 700 || r.shut > 5000 && r.small > 0) && (late < 2000 || r.small > 0), text, `${ready} islands ready at the press, the curtain opened after ${r.shut} ms, the island was whole ${r.empty} ms later`); T(!errs.length, 'no errors', errs.join(' | ').slice(0, 300)); await b.close();
};
(async () => {
  await Promise.all([visit('the story, left after nine seconds', 1200, true, 9000), visit('a second visit, pressed at once', 1200, false), visit('files that take four seconds each: the island grows', 4000, false)]);
  console.log(`${bad} bad`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.slice(0, 500)); process.exit(1); });
