// The picture quality finds its place by itself: on a fast phone, a phone in battery mode, a slow phone, and after one hot afternoon.
const L = require('./lib.js');
(async () => {
  const { b, p, errs } = await L.open({ page: 'test/blank.html', hash: '' });
  const r = await p.evaluate(async () => {
    const { Quality, TIERS } = await import('/js/quality.js'), main = await (await fetch('/js/main.js')).text(), out = [], say = (ok, t) => out.push([ok, t]);
    // the way the game itself begins: what it makes of the saved step
    const from = new Function('save', 'return ' + main.match(/new Quality\((.+?), tier\)/)[1]);
    let n = 0; const rnd = () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
    /** One visit: `ms` tells how long a frame takes with these pixels and this shadow. Returns the steps, the last one is saved. */
    const visit = (save, ms, s = 120) => { let now, t = 0, bad = 0; const steps = [], q = new Quality(from(save), (k, [d, sh]) => { steps.push(k); now = ms(d, sh); }); while (t < s * 1000) { const f = now * (.94 + rnd() * .12); q.frame(f); t += f; if (f > 24) bad += f / 1000; } save.tier = q.t; return { steps, end: q.t, bad: +bad.toFixed(1) }; };
    const fast = () => 16.7, battery = () => 33.3, slow = (d, sh) => Math.max(16.7, 6 + 9.5 * d * d + sh / 300), hot = (d, sh) => 1.9 * Math.max(16.7, 5 + 2.5 * d * d + sh / 300);
    let s = { tier: null }, v = visit(s, fast); say(v.end === 0 && v.steps.length === 1, `a fast phone stays at the best picture: ${v.steps}`);
    s = { tier: null }; v = visit(s, battery); say(v.end === 0, `a phone held at 30 frames by its battery mode: steps ${v.steps}, ends at ${v.end}`);
    s = { tier: null }; v = visit(s, slow); const first = v.end; say(first > 0 && slow(...TIERS[first]) < 24, `a slow phone: steps ${v.steps}, a frame takes ${slow(...TIERS[0]).toFixed(0)} ms at first and ${slow(...TIERS[first]).toFixed(0)} ms then, ${v.bad} s too slow`);
    v = visit(s, slow); say(v.end === first && v.steps.length <= 2, `the same phone, the next visit: steps ${v.steps}, ${v.bad} s too slow`);
    s = { tier: null }; v = visit(s, hot); const warm = v.end, seen = []; for (let i = 0; i < 5; i++) seen.push(visit(s, fast).end); say(warm > 0 && seen[seen.length - 1] === 0, `one hot afternoon ends at step ${warm}; the next visits: ${seen}`);
    return out;
  });
  let bad = 0; for (const [ok, t] of r) { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', t); } if (errs.length) bad++; console.log(`${bad} bad, errors:`, errs.slice(0, 3).join(' | ') || 'none'); await b.close(); process.exit(bad ? 1 : 0);
})();
