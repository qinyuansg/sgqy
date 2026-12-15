/* Behaviour test and screenshot tour: plays whole visits through the same buttons a child would tap.
   node tools/play.cjs [--orders 2] [--w 1280 --h 720] [--tier 0] [--speed 4] [--shots dir] [--lang en] [--wrong] [--save '{"orders":5}']
                       [--home] [--rotate] [--sleepy] [--frames dir] [--raf 2] [--jitter 0.7] [--pace 33.4] [--inject file.js]
     --wrong   taps wrong foods and toppings on purpose first
     --home    goes back to the title in the middle of the first visit, then plays again
     --rotate  turns the screen in the middle of the first visit
     --sleepy  makes it bedtime after the first visit: checks that a tap does not wake the kitchen and a long press does
   Exits non-zero on a page error, a console error, or a step that never arrives. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./shot.cjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1]); };
(async () => {
  const W = +arg('w', 1280), H = +arg('h', 720), tierArg = arg('tier', 0), tier = tierArg === 'auto' ? undefined : +tierArg, speed = +arg('speed', 4), orders = +arg('orders', 2), shots = arg('shots', ''), lang = arg('lang', 'en'), wrong = !!arg('wrong', false);
  const rafEvery = +arg('raf', 1), frames = arg('frames', ''), inject = arg('inject', ''), jitter = +arg('jitter', 0);
  /* --pace 33.4 or --pace '16.7*150,1300*3': the frame times (ms) the game is told, repeated for ever, whatever this machine really needs */
  const pace = String(arg('pace', '')).split(',').filter(Boolean).flatMap(x => { const [ms, n = 1] = x.split('*').map(Number); return Array(n).fill(ms); });
  const seed = JSON.parse(arg('save', '{}'));
  const goHome = !!arg('home', false), rotate = !!arg('rotate', false), bedtime = !!arg('sleepy', false);
  let wentHome = false, rotated = false, slept = false;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const s = await serve(), port = s.address().port, b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +arg('dpr', 1), hasTouch: H > W });
  const p = await ctx.newPage();
  const errors = [], log = [];
  await p.addInitScript(([t, sp, sv, every, pace]) => {
    window.__SK_SPEED = sp; window.__SK_SAVE = sv; try { localStorage.clear(); } catch (e) {}
    if (t !== null) window.__SK_TIER = t;
    else {                                             // let the game choose and adapt, as on a real device: hide that this is a software renderer
      const get = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'WEBGL_debug_renderer_info' ? null : get.call(this, n); };
    }
    if (every > 1) {                                   // the page is only allowed to draw on every n-th screen refresh (Safari does this in frames and in Low Power Mode)
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => { let left = every; const wait = t => (--left > 0 ? raf(wait) : cb(t)); return raf(wait); };
    }
    if (pace.length) {
      const raf = window.requestAnimationFrame.bind(window); let clock = performance.now(), i = 0;
      window.requestAnimationFrame = cb => raf(() => { clock += pace[i++ % pace.length]; cb(clock); });
    }
  }, [tier === undefined ? null : tier, speed, { lang, limit: 0, ...seed }, rafEvery, pace]);
  /* --frames: keep every picture the browser puts on screen, to look for blank or flashing ones afterwards (tools/blink.py) */
  let cast = null, castN = 0; const castLog = [];
  if (frames) {
    fs.mkdirSync(frames, { recursive: true });
    cast = await ctx.newCDPSession(p);
    cast.on('Page.screencastFrame', ev => {
      fs.writeFileSync(path.join(frames, String(castN).padStart(5, '0') + '.jpg'), Buffer.from(ev.data, 'base64'));
      castLog.push({ n: castN++, t: ev.metadata.timestamp });
      cast.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
    });
    await cast.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 640, maxHeight: 640, everyNthFrame: 1 });
  }
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/404|GPU stall/.test(t)) errors.push(t.slice(0, 400)); });
  p.on('pageerror', e => errors.push('pageerror: ' + String(e.stack || e).slice(0, 800)));
  const t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  let shotN = 0;
  const snap = async name => { if (shots) await p.screenshot({ path: path.join(shots, `${String(++shotN).padStart(2, '0')}-${name}.png`) }); };
  const note = m => { log.push(`${el()} ${m}`); console.log(`${el()} ${m}`); };
  const state = () => p.evaluate(() => { const g = window.__game, O = g.G.O; return { mode: g.G.mode, step: g.G.step, orders: g.S.orders, jar: g.S.jar, stars: g.S.stars, town: g.S.town, chests: g.S.chests, gifts: g.S.gifts, left: O ? O.left : [], want: O ? O.want : '', offer: O ? O.offer : '', picking: !!(O && O.picking), fixing: !!(O && O.fixing), lock: !!(O && O.lock), fid: O ? O.fid : '', did: O ? O.did : '', hits: [...g.HIT.list].filter(h => h.on).map(h => h.id), yn: !document.getElementById('yn').hidden, next: !document.getElementById('btnNext').hidden, stir: !document.getElementById('stirpad').hidden, sleepy: !document.getElementById('sleepy').hidden, banner: document.getElementById('banner').hidden ? '' : document.getElementById('bannerText').textContent, shot: g.ST.shot, tier: g.ENG.tier, fps: Math.round(g.ENG.fps), clock: g.TIME.now }; });
  /* press a tap target the way a finger would; a target that has just gone away is not an error */
  const tap = id => p.evaluate(i => { const e = document.querySelector(`.hit[data-id="${i}"]`); if (!e || e.disabled) return false; e.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerType: 'touch', bubbles: true })); return true; }, id);
  try {
    await p.goto(`http://127.0.0.1:${port}/index.html`);
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    note(`ready (${W}x${H}, tier ${tier === undefined ? 'auto, starts at ' + await p.evaluate(() => window.__game.ENG.tier) : tier}, speed x${speed}${rafEvery > 1 ? ', drawing every ' + rafEvery + ' refreshes' : ''})`); await snap('title');
    /* count the lines that are really spoken, and those that only show as words */
    await p.evaluate(() => { const VO = window.__game.VO, say = VO.say.bind(VO), n = window.__vo = { spoken: 0, words: 0, missing: [] }; VO.say = async (id, o) => { const r = await say(id, o); if (!r.silent) n.spoken++; else { n.words++; if (r.missing) n.missing.push(id); } return r; }; });
    if (inject) await p.evaluate(fs.readFileSync(inject, 'utf8'));           // a diagnostic script; what it leaves in window.__report is printed at the end
    await p.click('#btnPlay', { force: true });
    let done = 0, last = '', lastChange = Date.now(), lastClock = 0, snapped = new Set(), stirred = 0, triedWrong = new Set(), lastOrder = -1, lastTier = null;
    const first = (await state()).orders;                    // a seeded save may already have visits behind it
    let jitAt = Date.now(), jitN = 0;
    while (done < orders) {
      /* --jitter s: every s seconds the screen gets a few pixels taller or shorter, as when a phone's toolbar slides or a panel is dragged */
      if (jitter > 0 && Date.now() - jitAt > jitter * 1000) { jitAt = Date.now(); jitN++; await p.setViewportSize({ width: W + (jitN % 3 === 0 ? 6 : 0), height: H + (jitN % 2 ? -9 : 0) }); }
      const st = await state();
      if (st.orders !== lastOrder) { lastOrder = st.orders; stirred = 0; }
      if (st.tier !== lastTier) { if (lastTier !== null) note(`  graphics quality went from ${lastTier} to ${st.tier} (about ${st.fps} frames a second before)`); lastTier = st.tier; }
      const key = JSON.stringify([st.step, st.hits, st.yn, st.next, st.stir, st.orders, st.left]);
      if (key !== last) { last = key; lastChange = Date.now(); lastClock = st.clock; }
      /* stuck: nothing new for a minute, of this machine's time and of the game's own (with --pace the game can run far slower than the clock on the wall) */
      const idle = Date.now() - lastChange;
      if (idle > 600000 || (idle > 60000 && st.clock - lastClock > 60 * speed)) throw new Error('stuck: ' + JSON.stringify(st));
      const once = async name => { const k = `${st.orders}-${name}`; if (!snapped.has(k)) { snapped.add(k); await p.waitForTimeout(350); await snap(`o${st.orders + 1}-${name}`); note(`${name}  (${st.fid} wants ${st.did})`); } };
      /* extra pictures: every banner (a present, a chest, graduation) and the first look at the town */
      if (st.banner && !snapped.has('banner ' + st.banner)) { snapped.add('banner ' + st.banner); await p.waitForTimeout(900); await snap('banner'); note(`  banner: ${st.banner}`); }
      if (st.shot === 'town' && !snapped.has(st.orders + ' town')) { snapped.add(st.orders + ' town'); await p.waitForTimeout(1500); await snap('town'); }
      if (st.hits.includes('bobo') && !snapped.has('tickle')) { snapped.add('tickle'); await tap('bobo'); await p.waitForTimeout(300); note('  tickled Bobo'); }
      if (st.sleepy) {
        await once('sleepy');
        if (!bedtime) throw new Error('the kitchen went to sleep although no bedtime was set');
        await p.click('#btnAwake', { force: true }); await p.waitForTimeout(400);
        if (!(await state()).sleepy) throw new Error('a short tap woke the kitchen; only a long press should');
        /* keep the finger down until the kitchen wakes: the software renderer can make the 1.4 s timer late */
        await p.locator('#btnAwake').dispatchEvent('pointerdown', { button: 0 });
        await p.waitForFunction(() => document.getElementById('sleepy').hidden, null, { timeout: 12000 }).catch(() => {});
        await p.locator('#btnAwake').dispatchEvent('pointerup', { button: 0 });
        await p.waitForTimeout(300);
        if ((await state()).sleepy) throw new Error('a long press did not wake the kitchen');
        slept = true; note('  bedtime: a tap did nothing, a long press woke the kitchen');
      }
      else if (st.hits.includes('ask')) { await once('ask'); await tap('ask'); }
      else if (st.yn) { await once('bobo-check'); const right = st.offer === st.left[0]; note(`  Bobo offers ${st.offer}; needed ${st.left[0]} -> answer ${right ? 'yes' : 'no'}`); await p.locator(right ? '#btnYes' : '#btnNo').dispatchEvent('pointerdown', { button: 0 }); }
      else if (st.picking && !st.lock && st.left.length) {
        await once('pick');
        if (goHome && !wentHome) {
          wentHome = true; await p.click('#btnHome'); await p.waitForTimeout(600);
          const m = await p.evaluate(() => ({ mode: window.__game.G.mode, title: !document.getElementById('title').hidden, hits: window.__game.HIT.list.size }));
          if (m.mode !== 'title' || !m.title || m.hits) throw new Error('home did not return to a clean title: ' + JSON.stringify(m));
          note('  home in the middle of a visit: back at the title'); await snap('home'); await p.click('#btnPlay', { force: true }); snapped.clear(); continue;
        }
        const foods = st.hits.filter(h => h.startsWith('food-')).map(h => h.slice(5));
        const bad = foods.find(f => !st.left.includes(f) && !triedWrong.has(st.orders + f));
        if (wrong && bad) { triedWrong.add(st.orders + bad); note(`  wrong on purpose: ${bad}`); await tap('food-' + bad); await p.waitForTimeout(900); }
        else if (foods.includes(st.left[0])) await tap('food-' + st.left[0]);
      }
      else if (st.stir) {
        await once('stir');
        if (rotate && !rotated) {
          rotated = true; const v = p.viewportSize(); await p.setViewportSize({ width: v.height, height: v.width }); await p.waitForTimeout(900);
          const m = await p.evaluate(() => ({ port: window.__game.ENG.portrait, cls: document.body.className, stir: !document.getElementById('stirpad').hidden }));
          note('  turned the screen: ' + JSON.stringify(m)); if (m.stir) throw new Error('the stirring pad stayed up after the screen was turned');
          await snap('rotated'); snapped.clear(); stirred = 0; continue;
        }
        const lit = () => p.evaluate(() => document.querySelectorAll('#notes i.on').length);
        if (stirred++ === 0) {                // first by dragging circles round the pot, as a finger would
          const before = await lit();
          const c = await p.evaluate(() => { const g = window.__game, v = g.ST.pot.surface(), q = v.clone().project(g.ENG.camera); return { x: (q.x * .5 + .5) * innerWidth, y: (-q.y * .5 + .5) * innerHeight }; });
          await p.mouse.move(c.x + 90, c.y); await p.mouse.down();
          for (let a = 0; a <= 6.4; a += .4) await p.mouse.move(c.x + Math.cos(a) * 90, c.y + Math.sin(a) * 60);
          await p.mouse.up();
          const after = await lit(); note(`  dragging one circle played ${after - before} notes`);
          if (after - before < 2) throw new Error('stirring by dragging did not play notes');
        } else if (stirred === 2) { const before = await lit(); await p.locator('#stirpad').dispatchEvent('pointerdown', { button: 0, clientX: W / 2, clientY: H / 2 }); if (await lit() - before !== 1) throw new Error('a tap on the pot should play exactly one note'); }
        else await p.evaluate(() => { const g = window.__game.G; if (g.stirTick) g.stirTick(); });
      }
      else if (st.fixing && st.want && st.hits.includes('fix-' + st.want)) {
        await once('taste');
        const bad = st.hits.find(h => h.startsWith('fix-') && h !== 'fix-' + st.want);
        if (wrong && bad && !triedWrong.has(st.orders + bad)) { triedWrong.add(st.orders + bad); await tap(bad); await p.waitForTimeout(700); }
        else await tap('fix-' + st.want);
      }
      else if (st.hits.some(h => h.startsWith('serve-'))) { await once('share'); await tap(st.hits.find(h => h.startsWith('serve-'))); await p.waitForTimeout(250); }
      else if (st.hits.some(h => h.startsWith('dance-'))) { await once('party'); await tap(st.hits.find(h => h.startsWith('dance-'))); }
      else if (st.hits.includes('gift')) { await once('gift'); if (bedtime && !slept) await p.evaluate(() => { const g = window.__game; g.S.limit = 15; g.SESSION.start = Date.now() - 3600e3; }); await tap('gift'); }
      else if (st.hits.includes('chest')) { await once('chest'); await tap('chest'); }
      else if (st.next) { await once('next'); note(`  order ${st.orders} done: stars ${st.stars}, jar ${st.jar}, town ${st.town}, gifts ${st.gifts}, chests ${st.chests}`); done = st.orders - first; if (done < orders) await p.click('#btnNext', { force: true }); }
      await p.waitForTimeout(120);
    }
    if (bedtime && !slept) throw new Error('bedtime never came');
    const fin = await state();
    if (jitter > 0) note(`the screen changed size ${jitN} times`);
    const gfx = await p.evaluate(() => { const E = window.__game.ENG, c = E.renderer.domElement; return { tier: E.tier, dpr: +E.dpr.toFixed(2), canvas: c.width + 'x' + c.height, fps: Math.round(E.fps), changes: E.changes || [], lost: E.losses || 0 }; });
    note(`graphics at the end: ${JSON.stringify(gfx)}`);
    note(`finished ${done} visits: ${JSON.stringify({ stars: fin.stars, jar: fin.jar, town: fin.town, gifts: fin.gifts, chests: fin.chests })}`);
    const vo = await p.evaluate(() => window.__vo);
    note(`voice: ${vo.spoken} lines spoken, ${vo.words} shown as words only${vo.missing.length ? ', no clip for: ' + [...new Set(vo.missing)].join(' ') : ''}`);
    if (arg('voice', false) && (!vo.spoken || vo.missing.length)) throw new Error('the voice pack did not play every line');
  } catch (e) { errors.push(String(e.stack || e).slice(0, 1200)); await snap('FAILED').catch(() => {}); }
  if (inject) await p.evaluate(() => { const r = window.__report; if (r && r.done) r.done(); return r || null; }).then(r => note('report: ' + JSON.stringify(r)), () => {});
  if (cast) { await cast.send('Page.stopScreencast').catch(() => {}); fs.writeFileSync(path.join(frames, 'frames.json'), JSON.stringify({ frames: castLog, log })); console.log(`${castN} frames kept in ${frames}`); }
  await b.close(); s.close();
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
  console.log('OK');
})();
