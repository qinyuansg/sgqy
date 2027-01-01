// What a ride fetches in advance: every name has its file, and nothing is said on a ride that was not fetched before. node shelf.js [0,1,2: rides to play with sound]
const fs = require('fs'), path = require('path'), L = require('./lib.js'); let bad = 0; const T = (ok, s, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', s, more); };
(async () => {
  const F = new Set(fs.readdirSync(path.join(L.ROOT, 'assets/voice')).map(f => f.replace('.mp3', '')));
  const { b, p, errs } = await L.open({ save: L.save({ stars: Object.fromEntries('sun zebra cloud dino giraffe teapot snow rocket glove monkey'.split(' ').map(k => [k, 2])), s: { sound: true, moods: [], tier: 4, all: true } }) });
  const asked = [], none = []; p.on('response', r => { const u = decodeURIComponent(r.url()), k = u.split('/').pop(); if (!u.includes('assets/voice')) return; asked.push(k); if (!r.ok()) none.push(k); });
  const lists = await p.evaluate(async () => { const R = await import('./js/ride.js'), { LEVELS, MODES } = await import('./js/levels.js'), out = {}; for (const L of LEVELS) for (const m in MODES) for (const taught of [{}, { lane: 1 }, { lane: 1, gate: 1 }, { lane: 1, gate: 1, guess: 1 }]) for (const en of [false, true]) out[[L.id, m, Object.keys(taught).join('+') || 'new', en ? 'en' : 'zh'].join(' ')] = R.words(L, MODES[m], taught, en); return out; });
  const wrong = Object.entries(lists).map(([k, l]) => [k, l.filter(w => typeof w !== 'string' || !F.has(w))]).filter(([, l]) => l.length); T(Object.keys(lists).length > 200 && !wrong.length, `${Object.keys(lists).length} lists, every name has its file`, wrong.slice(0, 3).map(([k, l]) => k + ': ' + JSON.stringify(l)).join(' | '));
  // one ride in real time and with sound: whatever is spoken lay on the shelf before
  for (const i of (process.argv[2] || '1').split(',').map(Number)) {
    await p.evaluate(s => { (0, eval)(`(()=>{let w1=0;const lazy=false,wrong=false;${s}})()`); game.save.taught = { lane: 1, gate: 1, guess: 1 }; }, L.BOT).catch(() => { });
    await p.evaluate(i => { if (game.mode === 'title') game.on.start(); }, i); await p.mouse.click(5, 5); await p.waitForFunction('game.mode==="hub"&&!game.busy', null, { timeout: 20000 }); await p.evaluate(i => { game.UI.closePanel(); game.goHub(i); game.on.play(); }, i); await p.waitForFunction('game.ride&&!game.busy', null, { timeout: 25000 }); await p.waitForFunction('game.A.shelf().waiting===0', null, { timeout: 20000 });
    const n = asked.length, id = setInterval(() => p.evaluate(() => { if (game.ride && window.bot) { window.ride = game.ride; bot(); } }).catch(() => { }), 60), t = Date.now(); await p.waitForFunction('game.mode!=="ride"', null, { timeout: 150000 }).catch(() => { }); clearInterval(id);
    const late = asked.slice(n).filter(k => !/^(rs_|res|t_|w_|w\.|fixed|go|next|love)/.test(k)); T(await p.evaluate(() => game.mode !== 'ride'), `ride ${i} played to its end`, `${((Date.now() - t) / 1000).toFixed(0)} s, ${n} files before, ${asked.length - n} later`); T(!late.length, 'nothing was said that had to be fetched first', late.join(' '));
  }
  T(!none.length, 'no missing file was asked for', none.join(' ')); console.log('errors:', errs.join('\n') || 'none'); console.log(`${bad + errs.length} bad`); await b.close(); process.exit(bad + errs.length ? 1 : 0);
})();
