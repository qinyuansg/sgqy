/* How steady is the picture while nothing happens?
   Holds a few quiet moments of the game (the title, the robot talking, the pot heating, the party lights, the town
   with every light on), moves the
   game clock one sixtieth of a second per frame whatever this machine really needs, and measures every frame: the
   brightness of each cell of a 16 x 9 grid over the 3D picture, and how much light goes into the glow.
   For each moment it reports how much of that changes more than once a second (what the eye reads as flicker) and
   how far the slow breathing of the lights swings.

   node tools/steady.cjs [--tier 2] [--w 640 --h 360] [--secs 6] [--only idle,talk,heat,party,town] [--json out.json [--raw 1]]
   SK_ROOT=/another/copy node tools/steady.cjs ...     # measure another build */
const fs = require('fs');
const { chromium } = require('playwright');
const { serve } = require('./shot.cjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const GX = 16, GY = 9;

/* runs in the page: keeps one row of numbers per frame while window.__rec.on is set */
const RECORDER = `(() => {
  const g = window.__game, ENG = g.ENG, r = ENG.renderer, gl = r.getContext(), GX = ${GX}, GY = ${GY};
  const half = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) { const s = i >> 15 ? -1 : 1, e = (i >> 10) & 31, m = i & 1023; half[i] = e === 0 ? s * Math.pow(2, -14) * (m / 1024) : e === 31 ? (m ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + m / 1024); }
  const EDGES = [.5, .8, .9, 1, 1.1, 1.25, 1.5, 2, 4];
  const REC = window.__rec = { on: false, rows: [], glow: [], jumps: [], hist: new Array(EDGES.length + 1).fill(0), frames: 0 };
  let px = null, hb = null, sb = null, glow = 0, lum = null, was = null, before = -1;
  const sample = () => {
    if (!REC.on) return;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (!px || px.length !== w * h * 4) px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const cells = new Float64Array(GX * GY), cnt = new Uint32Array(GX * GY);
    for (let y = 0; y < h; y += 2) {
      const cy = (GY - 1 - Math.min(GY - 1, (y * GY / h) | 0)) * GX;            // the read-back is bottom row first
      for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4, c = cy + Math.min(GX - 1, (x * GX / w) | 0); cells[c] += px[i] * .299 + px[i + 1] * .587 + px[i + 2] * .114; cnt[c]++; }
    }
    REC.rows.push(Array.from(cells, (v, i) => +(v / (cnt[i] || 1)).toFixed(2)));
    REC.glow.push(+glow.toFixed(5));
    REC.frames++;
  };
  const hookBloom = () => {
    const bloom = ENG.bloom; if (!bloom || bloom.__steady) return; bloom.__steady = true;
    const orig = bloom.render.bind(bloom);
    bloom.render = (renderer, wb, rb, dt, mask) => {
      orig(renderer, wb, rb, dt, mask);
      if (!REC.on) return;
      const keep = renderer.getRenderTarget();
      /* the light that passed the glow's threshold, before it is blurred */
      const t = bloom.renderTargetBright, w = t.width, h = t.height;
      if (!hb || hb.length !== w * h * 4) hb = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(t, 0, 0, w, h, hb);
      if (!lum || lum.length !== w * h) { lum = new Float32Array(w * h); was = new Float32Array(w * h); before = -1; }
      [lum, was] = [was, lum];
      let sum = 0;
      for (let i = 0, j = 0; i < hb.length; i += 4, j++) { const v = half[hb[i]] * .299 + half[hb[i + 1]] * .587 + half[hb[i + 2]] * .114; lum[j] = v < 1e6 ? v : 0; sum += lum[j]; }
      glow = sum / (w * h);
      /* a jump of more than a tenth from one frame to the next: where on the screen did the light come or go? */
      if (before > 0 && Math.abs(glow - before) > .1 * before) {
        let m = 0, cx = 0, cy = 0;
        for (let j = 0; j < lum.length; j++) { const d = Math.abs(lum[j] - was[j]); if (d > 0) { m += d; cx += d * (j % w); cy += d * ((j / w) | 0); } }
        if (m > 0 && REC.jumps.length < 60) REC.jumps.push({ frame: REC.frames, by: +((glow - before) / before).toFixed(2), x: +(cx / m / w).toFixed(2), y: +(1 - cy / m / h).toFixed(2) });
      }
      before = glow;
      /* now and then: how bright is the 3D picture itself, before the glow? */
      if (REC.frames % 30 === 0) {
        const W = rb.width, H = rb.height;
        if (!sb || sb.length !== W * H * 4) sb = new Uint16Array(W * H * 4);
        renderer.readRenderTargetPixels(rb, 0, 0, W, H, sb);
        for (let i = 0; i < sb.length; i += 16) { const v = half[sb[i]] * .299 + half[sb[i + 1]] * .587 + half[sb[i + 2]] * .114; let k = 0; while (k < EDGES.length && v >= EDGES[k]) k++; REC.hist[k]++; }
      }
      renderer.setRenderTarget(keep);
    };
  };
  const hookDraw = () => {
    hookBloom();
    const c = ENG.composer;
    if (c && !c.__steady) { c.__steady = true; const o = c.render.bind(c); c.render = (...a) => { o(...a); sample(); }; }
  };
  const rr = r.render.bind(r);
  r.render = (sc, cam) => { rr(sc, cam); if (!ENG.composer && sc === ENG.scene && r.getRenderTarget() === null) sample(); };
  setInterval(hookDraw, 200); hookDraw();
  window.__frames = n => new Promise(res => { const f0 = g.TIME.frame; const tick = () => (g.TIME.frame - f0 >= n ? res() : setTimeout(tick, 30)); tick(); });
  window.__take = async n => { REC.rows = []; REC.glow = []; REC.jumps = []; REC.hist.fill(0); REC.frames = 0; before = -1; REC.on = true; await window.__frames(n); REC.on = false; return { rows: REC.rows.slice(0, n), glow: REC.glow.slice(0, n), jumps: REC.jumps.slice(), hist: REC.hist.slice(), edges: EDGES }; };
})();`;

/* the quiet moments, all set up from the title screen */
const MOMENTS = {
  idle: `(() => {})()`,
  talk: `(() => { const g = window.__game, n = SECS * 20, env = Array.from({ length: n }, (_, i) => { const s = Math.sin(i / 20 * Math.PI * 2 * 3.7); return i % 46 > 38 ? 0 : Math.round(9 * Math.max(0, s) ** 1.5); }); g.ST.bobo.speak(env, SECS + 1); })()`,
  heat: `(() => { const g = window.__game, S = g.ST; S.K.heat = 1; S.pot.heat = 1; S.bobo.heat = 1; S.pot.setSoup(0xf08a3c, true); S.pot.addBits(0xff8a2a, 4); g.rig.set(S.L.shots.stir); })()`,
  party: `(() => { const g = window.__game, S = g.ST; S.K.heat = 0; S.pot.heat = 0; S.bobo.heat = 0; S.K.party = 1; S.bobo.dance = 1; g.rig.set(S.L.shots.party); })()`,
  town: `(() => { const g = window.__game, S = g.ST; S.K.heat = 0; S.pot.heat = 0; S.bobo.heat = 0; S.K.party = 0; S.bobo.dance = 0; S.city.setLit(S.city.total, true); g.rig.set(S.L.shots.town); })()`,
};

/* slow and quick parts of a series sampled 60 times a second */
function split(x) {
  const n = x.length, slow = new Float64Array(n), half = 30;                    // a one-second moving average
  let run = 0; const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { run += x[i]; pre[i + 1] = run; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - half), b = Math.min(n, i + half + 1); slow[i] = (pre[b] - pre[a]) / (b - a); }
  let q = 0, lo = Infinity, hi = -Infinity, step = 0, mean = run / n;
  for (let i = half; i < n - half; i++) { const d = x[i] - slow[i]; q += d * d; lo = Math.min(lo, slow[i]); hi = Math.max(hi, slow[i]); }
  for (let i = 1; i < n; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
  return { mean, quick: Math.sqrt(q / Math.max(1, n - 2 * half)), swing: hi - lo, step };
}

(async () => {
  const W = +arg('w', 640), H = +arg('h', 360), tier = +arg('tier', 2), secs = +arg('secs', 6), only = String(arg('only', 'idle,talk,heat,party,town')).split(',');
  const s = await serve(), b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: W, height: H } }), p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  p.on('console', m => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await p.addInitScript(t => {
    window.__SK_TIER = t; window.__SK_SPEED = 1; window.__SK_SAVE = { lang: 'en', limit: 0 }; try { localStorage.clear(); } catch (e) { /* fine */ }
    const raf = window.requestAnimationFrame.bind(window); let clock = performance.now();
    window.requestAnimationFrame = cb => raf(() => { clock += 1000 / 60; cb(clock); });
  }, tier);
  await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  await p.evaluate(RECORDER);
  const out = {};
  for (const name of only) {
    if (!MOMENTS[name]) { console.log('no such moment: ' + name); continue; }
    await p.evaluate(MOMENTS[name].replace(/SECS/g, String(secs)));
    await p.evaluate(n => window.__frames(n), 75);                              // let the camera and the lights settle
    const t0 = Date.now(), d = await p.evaluate(n => window.__take(n), secs * 60);
    const n = d.rows.length, whole = split(d.rows.map(r => r.reduce((a, v) => a + v, 0) / r.length)), glow = split(d.glow);
    const cells = []; for (let c = 0; c < GX * GY; c++) cells.push({ c, ...split(d.rows.map(r => r[c])) });
    const byQuick = [...cells].sort((a, b) => b.quick - a.quick), bySwing = [...cells].sort((a, b) => b.swing - a.swing);
    const at = c => `col ${c.c % GX + 1} row ${Math.floor(c.c / GX) + 1}`;
    const total = d.hist.reduce((a, v) => a + v, 0) || 1;
    out[name] = {
      frames: n, whole: { mean: +whole.mean.toFixed(2), quick: +whole.quick.toFixed(3), swing: +whole.swing.toFixed(2), step: +whole.step.toFixed(2) },
      glow: { mean: +glow.mean.toFixed(4), quick: +(glow.quick / (glow.mean || 1)).toFixed(3), swing: +(glow.swing / (glow.mean || 1)).toFixed(3), step: +(glow.step / (glow.mean || 1)).toFixed(3) },
      cells: { quickMax: +byQuick[0].quick.toFixed(2), quickAt: at(byQuick[0]), quickOver1: cells.filter(c => c.quick > 1).length, swingMax: +bySwing[0].swing.toFixed(1), swingAt: at(bySwing[0]), swingOver6: cells.filter(c => c.swing > 6).length, stepMax: +Math.max(...cells.map(c => c.step)).toFixed(1) },
      jumps: d.jumps,
      bright: Object.fromEntries(d.hist.map((v, i) => [i < d.edges.length ? '<' + d.edges[i] : '>=' + d.edges[d.edges.length - 1], +(100 * v / total).toFixed(2)])),
    };
    if (arg('raw', '')) out[name].raw = { glow: d.glow, rows: d.rows };
    const o = out[name];
    console.log(`${name.padEnd(6)} ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    console.log(`  whole picture  brightness ${o.whole.mean} of 255   quick changes ${o.whole.quick}   slow swing ${o.whole.swing}   biggest step ${o.whole.step}`);
    console.log(`  glow           light in ${o.glow.mean}   quick changes ${(o.glow.quick * 100).toFixed(1)}%   slow swing ${(o.glow.swing * 100).toFixed(0)}%   biggest step ${(o.glow.step * 100).toFixed(1)}%`);
    console.log(`  worst cell     quick ${o.cells.quickMax} (${o.cells.quickAt}; ${o.cells.quickOver1} cells over 1)   slow swing ${o.cells.swingMax} (${o.cells.swingAt}; ${o.cells.swingOver6} cells over 6)   biggest step ${o.cells.stepMax}`);
    if (tier > 0) console.log(`  3D brightness  ${Object.entries(o.bright).map(([k, v]) => k + ': ' + v + '%').join('  ')}`);
    if (d.jumps.length) console.log(`  glow jumps     ${d.jumps.length}: ${d.jumps.slice(0, 8).map(j => `frame ${j.frame} ${j.by > 0 ? '+' : ''}${Math.round(j.by * 100)}% at ${Math.round(j.x * 100)}% across, ${Math.round(j.y * 100)}% down`).join('; ')}`);
  }
  if (arg('json', '')) fs.writeFileSync(arg('json'), JSON.stringify(out, null, 1));
  await b.close(); s.close();
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
})();
