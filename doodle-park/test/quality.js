// The picture quality finds its place by itself: on a fast phone, in battery mode, on a slow phone, after one hot afternoon, on phones that are busy for a while or stumble now and then, and on one that gets hot again and again.
const L = require('./lib.js');
(async () => {
  const { b, p, errs } = await L.open({ page: 'test/blank.html', hash: '' });
  const r = await p.evaluate(async () => {
    const { Quality, TIERS } = await import('/js/quality.js'), main = await (await fetch('/js/main.js')).text(), out = [], say = (ok, t) => out.push([ok, t]);
    // the way the game itself begins: what it makes of the saved step
    const from = new Function('save', 'return ' + main.match(/new Quality\((.+?), tier\)/)[1]);
    let n = 7; const rnd = () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
    /** One visit with a curtain every 40 s. `ms` tells how long a frame takes with these pixels, this shadow, at this second. The last step is saved. */
    const visit = (save, ms, s = 300) => {
      let now, t = 0, bad = 0, low = 0, soft = 0, next = 6; const steps = [], q = new Quality(from(save), (k, [d, sh]) => { steps.push(k); now = a => ms(d, sh, a); });
      while (t < s * 1000) { const f = now(t / 1000) * (.94 + rnd() * .12); q.frame(f); t += f; if (f > 24) bad += f / 1000; if (q.t) low += f; if (q.t > 1) soft += f; if (t > next * 1000) { next += 40; q.rise(); q.hold(); } }
      save.tier = q.t; return { steps, end: q.t, bad: +bad.toFixed(1), low: low / t, soft: soft / t };
    };
    const fast = () => 16.7, battery = () => 33.3, slow = (d, sh) => Math.max(16.7, 6 + 9.5 * d * d + sh / 300), hot = (d, sh) => 1.9 * Math.max(16.7, 5 + 2.5 * d * d + sh / 300), busy = (d, sh, t) => t < 30 ? 14 + 9 * d * d + sh / 90 : 16.7;
    let s = { tier: null }, v = visit(s, fast); say(v.end === 0 && v.steps.length === 1, `a fast phone stays at the best picture: ${v.steps}`);
    s = { tier: null }; v = visit(s, battery); say(v.end === 0 && v.steps.length === 3, `a phone held at 30 frames by its battery mode: steps ${v.steps}, ends at ${v.end}`);
    s = { tier: null }; v = visit(s, slow); const first = v.end, tries = v.steps.filter((k, i) => i && k < v.steps[i - 1]).length; say(first > 0 && slow(...TIERS[first]) < 24 && tries <= 2, `a slow phone: steps ${v.steps}, a frame takes ${slow(...TIERS[0]).toFixed(0)} ms at first and ${slow(...TIERS[first]).toFixed(0)} ms then, ${v.bad} of 300 s too slow`);
    v = visit(s, slow); say(v.end === first && v.bad < 10, `the same phone, the next visit: steps ${v.steps}, ${v.bad} of 300 s too slow`);
    s = { tier: null }; v = visit(s, hot, 120); const warm = v.end, seen = []; for (let i = 0; i < 3; i++) seen.push(visit(s, fast, 120).end); say(warm > 0 && seen[0] === 0, `one hot afternoon ends at step ${warm}; the next visits: ${seen}`);
    s = { tier: null }; v = visit(s, busy); say(Math.max(...v.steps) > 1 && v.end === 0, `a phone that is busy for its first 30 s, as after an installation: steps ${v.steps}, sharp again in the same visit`);
    let below = 0; for (let k = 0; k < 400; k++) { const end = 15 + rnd() * 60, cpu = 8 + rnd() * 14, px = 1 + rnd() * 5, load = Array.from({ length: 90 }, () => .6 + rnd() * 1.5); if (visit({ tier: null }, (d, sh, t) => t < end ? Math.max(16.7, (cpu + px * d * d + sh / 300) * load[t | 0]) : 16.7, 600).end) below++; } say(!below, `400 phones that are busy in an irregular way for 15 to 75 s: ${below} stay below the best picture`);
    let low = 0, soft = 0; for (let k = 0; k < 300; k++) { const S = []; for (let t = 5 + rnd() * 30; t < 600;) { const e = t + .5 + rnd() * 2.5; S.push([t, e, 28 + rnd() * 40]); t = e + 15 + rnd() * 45; } let i = 0; v = visit({ tier: null }, (d, sh, t) => { while (S[i] && t > S[i][1]) i++; return S[i] && t >= S[i][0] ? S[i][2] : 16.7; }, 600); low += v.low / 3; soft += v.soft / 3; }
    say(low < 6 && soft < 1, `300 fast phones that stumble for up to 3 s now and then: ${low.toFixed(1)} % of the time below the best picture, ${soft.toFixed(1)} % blurry`);
    let heat = 0; v = visit({ tier: null }, (d, sh) => { const work = 4 + 2.2 * d * d + sh / 400; heat = Math.max(0, heat + (work > 14 ? 1 : -1)); return Math.max(16.7, work * (heat > 3000 ? 1.7 : 1)); }, 900); const back = v.steps.filter((k, i) => i && !k).length; say(back > 0 && back < 5 && Math.max(...v.steps) === 1 && v.bad < 40, `a phone that gets hot whenever the picture is at its best: steps ${v.steps}, ${v.bad} of 900 s too slow`);
    return out;
  });
  let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', t); }; for (const [ok, t] of r) say(ok, t); await b.close();
  // the real game behind a real curtain: from the lowest step to the one with a shadow
  const g = await L.open({ touch: true, save: L.save({ stars: { sun: 2 }, s: { moods: [], tier: 5 } }) }); await g.p.waitForSelector('#title.on', { timeout: 40000 }); await g.p.waitForTimeout(600);
  const at = () => g.p.evaluate(() => ({ mode: game.mode, t: game.Q.t, shadow: game.hub.light.d.castShadow ? game.hub.light.d.shadow.mapSize.x : 0, saved: game.save.tier })), a = await at(); await g.p.evaluate(() => { game.Q.hold(99); game.Q.smooth = 99; game.Q.before = 0; }); await g.p.tap('#title [data-a=start]'); await g.p.waitForFunction(() => game.mode === 'hub' && document.querySelector('#hub.on'), null, { timeout: 20000 }); const c = await at();
  say(a.t === 4 && a.shadow === 0 && c.t === 3 && c.shadow === 512 && c.saved === 3, `behind the curtain from step ${a.t} (shadow ${a.shadow}) to step ${c.t} (shadow ${c.shadow})`); await g.p.screenshot({ path: 'out/quality.png' }); await g.b.close();
  errs.push(...g.errs); if (errs.length) bad++; console.log(`${bad} bad, errors:`, errs.slice(0, 3).join(' | ') || 'none'); process.exit(bad ? 1 : 0);
})();
