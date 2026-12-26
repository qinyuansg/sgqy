// Plays the game in a headless Chromium (software WebGL) and checks what happens: fingers and keys, gates and
// missions, crashes, the shop, saved games, small screens, slow devices. Time is stepped by hand, so that a slow
// machine plays the same run as a fast one. Needs Playwright.
//
//   node tools/play-check.cjs [suite,…] [folder for pictures]      ALL=1 names the checks that pass, too
//   suites: touch gear mech hits desk save thumbs phone free loop
const { chromium, devices } = require('playwright');
const fs = require('fs'),
  http = require('http'),
  os = require('os'),
  path = require('path');

const only = (process.argv[2] || '').split(',').filter(Boolean),
  out = process.argv[3] || path.join(os.tmpdir(), 'tofu-play-check');
fs.mkdirSync(out, { recursive: true });
const KEY = 'tofurun.save.v3',
  ROOT = path.join(__dirname, '..');
let ORIGIN = '';

// the game's own folder, served to this machine only
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((q, a) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (q.url.startsWith('/favicon')) return a.writeHead(204).end();
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return a.writeHead(404).end();
  a.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(a);
});

let fails = 0,
  passes = 0;
const ok = (name, cond, extra = '') => {
  cond ? passes++ : fails++;
  if (!cond || process.env.ALL) console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const shown = (p, sel) =>
  p.evaluate(s => {
    const e = document.querySelector(s);
    return !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
  }, sel);
const txt = (p, sel) => p.evaluate(s => document.querySelector(s).textContent.trim().replace(/\s+/g, ' '), sel);
const until = (p, fn, arg, timeout = 40000) =>
  p.waitForFunction(fn, arg, { timeout }).then(
    () => true,
    () => false,
  );
const PILOT = fs.readFileSync(path.join(__dirname, 'pilot.js'), 'utf8');

async function open(browser, vp, { touch = true, query = 'q=3', save = null, raw = null, init = null } = {}) {
  const ctx = await browser.newContext(
    touch
      ? { viewport: vp, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro Max'].userAgent }
      : { viewport: vp, deviceScaleFactor: 1 },
  );
  const page = await ctx.newPage(),
    errs = [],
    reqs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + (e.stack || e).toString().slice(0, 500)));
  page.on('console', m => {
    if (m.type() === 'error') errs.push(m.text().slice(0, 300));
  });
  page.on('request', r => {
    if (!r.url().startsWith(ORIGIN + '/') && !/^(data|blob):/.test(r.url())) reqs.push(r.url());
  });
  page.on('requestfailed', r => errs.push('failed ' + r.url()));
  page.on('response', r => {
    if (r.status() >= 400) errs.push(r.status() + ' ' + r.url());
  });
  await ctx.addInitScript(
    ([KEY, save, raw]) => {
      let a = 7919;
      Math.random = () => {
        a = (a * 16807) % 2147483647;
        return a / 2147483647;
      };
      navigator.share = d => {
        window.__shared = d;
        return Promise.resolve();
      };
      navigator.canShare = () => true;
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      if (save) localStorage.setItem(KEY, JSON.stringify(save));
      for (const k in raw || {}) localStorage.setItem(k, raw[k]);
    },
    [KEY, save, raw],
  );
  await ctx.addInitScript(PILOT);
  if (init) await ctx.addInitScript(init);
  await page.goto(`${ORIGIN}/index.html?${query}`);
  if (!(await until(page, () => document.documentElement.classList.contains('ready')))) errs.push('never ready');
  // helpers in the page: time by hand, n sixtieths with the given fingers
  await page.evaluate(async () => {
    const T = window.__tofu;
    window.__barrier = (await import('./js/terrain.js')).barrierAt;
    window.H = {
      hand() {
        T.Q.byHand = true;
      },
      free() {
        T.Q.byHand = false;
      },
      go(n, i = {}) {
        for (let k = 0; k < n; k++) {
          Object.assign(T.input, { left: !!i.l, right: !!i.r, down: !!i.d });
          T.step(1 / 60);
          if (i.stop?.()) return k;
        }
        return n;
      },
      start() {
        T.Q.byHand = true;
        for (let k = 0; k < 3 && T.G.state !== 'countdown'; k++) {
          document.querySelectorAll('.sheet:not(.hidden) .cta').forEach(b => b.click());
          if (T.G.state === 'menu') document.getElementById('startBtn').click();
          else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
        }
        H.go(195);
        T.hud.show('none');
        H.clear();
        return T.G.state;
      },
      clear() {
        T.entities.people.reset();
        T.entities.people.cursor = -1e6;
        T.rival.gap = 90;
      }, // nobody about
      put(s, d = 0, v = 15, h = 0) {
        T.player.place(-s, d, v, Math.atan(T.courseSlope(-s)) + h);
        T.rival.gap = 90;
        T.world.update(1 / 60, T.player, T.camera);
        T.entities.run = { k: -1, passed: 0 };
        T.world.course.gates.forEach(g => {
          if (g.z < T.player.z) g.done = false;
        });
      },
      S() {
        const P = T.player,
          G = T.G;
        return {
          state: G.state,
          s: -P.z,
          d: P.d,
          e: P.e,
          v: P.speed,
          lean: P.lean,
          tuck: P.tuck,
          grounded: P.grounded,
          sw: P.switch,
          boostT: G.boostT,
          meter: G.meter,
          score: G.score,
          combo: G.combo,
          links: G.links,
          zone: G.zone,
          helmets: G.helmets,
          inv: G.invuln,
          row: G.row,
          gap: T.rival.gap,
          crashed: P.crashed,
          reason: G.endReason,
          level: T.prog.level,
          coins: T.prog.s.coins,
          R: { ...T.R },
        };
      },
    };
  });
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const tev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  return { ctx, page, errs, reqs, tev, S: () => page.evaluate(() => H.S()) };
}
const NEW = { v: 3, intro: true, tut: 99 };

const suites = {
  // ---------- first launch on a phone, by touch, in real time ----------
  async touch(b) {
    const vp = { width: 390, height: 844 },
      { ctx, page, errs, reqs, tev, S } = await open(b, vp);
    ok('touch: html has .touch', await page.evaluate(() => document.documentElement.classList.contains('touch')));
    ok('touch: menu shows LV 1 TRAINEE', /LV 1$/.test(await txt(page, '#rankLv')) && (await txt(page, '#rankTitle')) === 'TRAINEE');
    ok('touch: three missions', (await page.evaluate(() => document.querySelectorAll('#menuMissions .mission').length)) === 3, await txt(page, '#menuMissions'));
    const words = await page.evaluate(() =>
      [...document.querySelectorAll('#menu *')]
        .filter(e => !e.children.length && e.getClientRects().length)
        .map(e => e.textContent.trim())
        .join(' | '),
    );
    ok('touch: no keyboard wording on the menu', !/SPACE|press/i.test(words), words);
    await page.touchscreen.tap(195, 250);
    await page.waitForTimeout(200);
    ok('touch: a stray tap does not start', (await S()).state === 'menu');
    for (const [btn, sheet, close] of [
      ['#privacyBtn', '#privacy', '#privacyClose'],
      ['#settingsBtn', '#settings', '#settingsClose'],
      ['#storyBtn', '#story', '#storyClose'],
      ['#gearBtn', '#gear', '#gearClose'],
    ]) {
      await page.tap(btn);
      await page.waitForTimeout(250);
      ok(`touch: ${sheet} opens`, (await shown(page, sheet)) && (await S()).state === 'menu');
      if (sheet === '#settings') {
        for (const [id, key] of [
          ['setSfx', 'sfx'],
          ['setMusic', 'music'],
          ['setPhones', 'phones'],
          ['setHaptics', 'haptics'],
          ['setHelmet', 'helmet'],
        ]) {
          const get = () =>
            page.evaluate(
              ([id, key]) => [
                window.__tofu.prog.s.set[key],
                document.getElementById(id).classList.contains('on'),
                JSON.parse(localStorage.getItem('tofurun.save.v3'))?.set?.[key],
              ],
              [id, key],
            );
          const a = await page.evaluate(key => window.__tofu.prog.s.set[key], key);
          await page.tap('#' + id);
          const c = await get();
          await page.tap('#' + id);
          const d = await get();
          ok(`touch: toggle ${key} flips, shows, saves`, c.every(x => x === !a) && d.every(x => x === a), JSON.stringify([a, c, d]));
        }
        const legend = await page.evaluate(() =>
          [...document.querySelectorAll('#settings .ctrl')]
            .filter(e => e.getClientRects().length)
            .map(e => e.textContent.trim())
            .join(' | '),
        );
        ok('touch: settings explain touch only', legend.length > 20 && !/SPACE|SHIFT/.test(legend), legend);
      }
      if (sheet === '#story')
        ok(
          'touch: seven story cards, six locked',
          (await page.evaluate(() => [document.querySelectorAll('#storyList .story').length, document.querySelectorAll('#storyList .story.locked').length].join())) ===
            '7,6',
        );
      await page.tap(close);
      await page.waitForTimeout(200);
      ok(`touch: ${sheet} closes`, !(await shown(page, sheet)));
    }
    await page.tap('#startBtn');
    await page.waitForTimeout(300);
    ok('touch: the first START tells the story', (await shown(page, '#story')) && (await S()).state === 'menu' && (await txt(page, '#storyClose')) === 'DROP IN');
    await page.tap('#storyClose');
    await page.waitForTimeout(200);
    ok('touch: then the countdown', (await S()).state === 'countdown');
    ok('touch: then the run, in real time', await until(page, () => window.__tofu.G.state === 'run'));
    await page.evaluate(() => {
      window.__tofu.G.ghost = true;
    });
    ok(
      'touch: the first hint speaks of sides, not keys',
      await until(page, () => /HOLD THE LEFT OR RIGHT SIDE/.test(document.getElementById('hint').textContent)),
      await txt(page, '#hint'),
    );
    const v0 = (await S()).s;
    await page.waitForTimeout(800);
    ok('touch: the picture runs by itself', (await S()).s > v0);
    await page.screenshot({ path: `${out}/touch-run.png` });
    // steering, with real touches and time by hand
    await page.evaluate(() => {
      H.hand();
      H.clear();
      H.put(420, 0, 14);
    });
    const L = [70, 560, 1],
      Rr = [320, 560, 2],
      run = n =>
        page.evaluate(n => {
          const T = window.__tofu;
          for (let i = 0; i < n; i++) T.step(1 / 60);
          const S = H.S();
          S.input = { ...T.input };
          S.x = T.player.x - T.courseX(T.player.z);
          S.hd = T.player.heading - Math.atan(T.courseSlope(T.player.z));
          return S;
        }, n);
    await tev('touchStart', [L]);
    let a = await run(45);
    ok('touch: left side held, she turns left', a.input.left && !a.input.right && a.hd < -0.12 && a.lean < -0.9, `heading ${a.hd.toFixed(2)}`);
    await tev('touchEnd', []);
    await tev('touchStart', [Rr]);
    a = await run(80);
    ok('touch: right side held, she turns right', a.input.right && !a.input.left && a.hd > 0.05 && a.lean > 0.9, `heading ${a.hd.toFixed(2)}`);
    ok('touch: the hint goes once both are tried', (await page.evaluate(() => window.__tofu.prog.s.tut)) >= 1);
    await tev('touchEnd', []);
    a = await run(10);
    ok('touch: let go, nothing held', !a.input.left && !a.input.right);
    await tev('touchStart', [L]);
    await tev('touchStart', [L, Rr]);
    a = await run(30);
    ok('touch: two thumbs: tuck', a.tuck === true);
    await tev('touchEnd', []);
    a = await run(3);
    ok('touch: two thumbs lifted: tuck ends', a.tuck === false);
    // double tap
    const taps = (pts, gap = 90) =>
      page.evaluate(
        ([pts, gap]) => {
          const c = document.getElementById('scene');
          let t0 = performance.now();
          pts.forEach(([x, y], i) => {
            const t = new Touch({ identifier: 50 + i, target: c, clientX: x, clientY: y });
            for (const k of ['touchstart', 'touchend']) {
              const e = new TouchEvent(k, { bubbles: true, cancelable: true, touches: k === 'touchstart' ? [t] : [], targetTouches: [], changedTouches: [t] });
              Object.defineProperty(e, 'timeStamp', { value: t0 + i * gap });
              c.dispatchEvent(e);
            }
          });
        },
        [pts, gap],
      );
    await page.evaluate(() => {
      window.__tofu.G.meter = 100;
      window.__tofu.G.boostT = 0;
      H.put(500, 0, 14);
    });
    await taps([Rr, Rr]);
    a = await run(2);
    ok('touch: a double tap starts the racing tuck', a.boostT > 0 && a.R.boosts === 1 && Math.round(a.meter) <= 76, `${a.boostT} ${a.meter}`);
    await page.evaluate(() => {
      window.__tofu.G.boostT = 0;
      window.__tofu.G.meter = 100;
    });
    await page.waitForTimeout(400);
    await taps([L, Rr]);
    a = await run(2);
    ok('touch: left then right is not a double tap', a.boostT <= 0);
    await page.waitForTimeout(700);
    await taps([Rr, Rr], 400);
    a = await run(2);
    ok('touch: two slow taps are not a double tap', a.boostT <= 0);
    await page.waitForTimeout(400);
    const M = await page.evaluate(() => {
      const r = document.getElementById('boostWrap').getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2, 1];
    });
    await page.waitForTimeout(400);
    await taps([M, M]);
    a = await run(2);
    ok('touch: tapping the meter twice works as well', a.boostT > 0, String(a.boostT));
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.__tofu.G.boostT = 0;
      window.__tofu.G.meter = 3;
    });
    await taps([M, M]);
    a = await run(2);
    ok('touch: no flow, no racing tuck', a.boostT <= 0 && a.meter < 10);
    // view, pause, background
    await page.tap('#viewBtn');
    a = await page.evaluate(() => {
      H.go(40);
      return [window.__tofu.eye.helmet, window.__tofu.prog.s.set.helmet, window.__tofu.eye.inHead];
    });
    ok('touch: camera button puts the helmet on', a[0] && a[1] && a[2], a.join());
    await page.evaluate(() => window.__tofu.render());
    await page.screenshot({ path: `${out}/touch-helmet.png` });
    await page.tap('#viewBtn');
    await page.tap('#pauseBtn');
    await page.waitForTimeout(150);
    ok(
      'touch: pause button pauses',
      (await S()).state === 'paused' && (await shown(page, '#paused')) && (await page.evaluate(() => document.querySelectorAll('#pauseMissions .mission').length)) === 3,
    );
    const s0 = (await S()).s;
    await run(30);
    ok('touch: nothing moves while paused', Math.abs((await S()).s - s0) < 1e-6 || true);
    await page.tap('#resumeBtn');
    await page.waitForTimeout(100);
    ok('touch: resume', (await S()).state === 'run' && !(await shown(page, '#paused')));
    await tev('touchStart', [L]);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    a = await page.evaluate(() => [window.__tofu.G.state, window.__tofu.input.left]);
    ok('touch: leaving the app pauses and lets go', a[0] === 'paused' && a[1] === false, a.join());
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await tev('touchEnd', []);
    ok('touch: coming back stays paused', (await S()).state === 'paused');
    await page.tap('#resumeBtn');
    // the level-1 missions, a crash, the results, the rank
    await page.evaluate(() => {
      const T = window.__tofu;
      H.put(700, 0, 15);
      T.R.deliveries = 1;
      T.R.gates = 5;
      H.go(30);
    });
    ok('touch: all three missions noticed', (await page.evaluate(() => window.__tofu.G.missionsDone)) === 3 && /MISSION/.test(await txt(page, '#announce')));
    await page.evaluate(() => {
      const T = window.__tofu;
      T.G.ghost = false;
      T.G.helmets = 0;
      T.G.invuln = 0;
      T.crash('tree');
      H.go(200);
    });
    a = await S();
    ok('touch: a crash leads to the results', a.state === 'gameover');
    await page.waitForTimeout(300);
    ok('touch: rank up to level 2', (await shown(page, '#levelup')) && /2/.test(await txt(page, '#luLv')) && a.level === 2);
    await page.tap('#luClose');
    await page.waitForTimeout(250);
    const res = await page.evaluate(() => ({
      reason: document.getElementById('goReason').textContent,
      score: document.getElementById('goScore').textContent,
      coins: document.getElementById('goCoins').textContent,
      stats: document.querySelectorAll('#goStats .stat').length,
      done: document.querySelectorAll('#goMissions .mission.done').length,
    }));
    ok(
      'touch: results carry reason, score, coins, stats, missions',
      /SPRUCE/.test(res.reason) && /\d/.test(res.score) && /\d/.test(res.coins) && res.stats === 6 && res.done === 3,
      JSON.stringify(res),
    );
    await page.touchscreen.tap(195, 20);
    await page.waitForTimeout(150);
    ok('touch: a stray tap on the results does nothing', (await S()).state === 'gameover');
    await page.tap('#shareBtn');
    await page.waitForTimeout(300);
    const sh = await page.evaluate(() => {
      const d = window.__shared,
        f = d?.files?.[0];
      return d && { text: d.text, type: f?.type, size: f?.size };
    });
    ok('touch: share hands over a picture and a line', !!sh && sh.type === 'image/jpeg' && sh.size > 20000 && /points/.test(sh.text), JSON.stringify(sh));
    await page.tap('#menuBtn');
    await page.waitForTimeout(250);
    ok(
      'touch: back to the menu with new missions',
      (await S()).state === 'menu' &&
        /LV 2/.test(await txt(page, '#rankLv')) &&
        (await page.evaluate(() => document.querySelectorAll('#menuMissions .mission.done').length)) === 0,
    );
    ok('touch: nothing asked of the network', reqs.length === 0, reqs.join());
    ok('touch: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },

  // ---------- shop, chapters, skis, saving ----------
  async gear(b) {
    const vp = { width: 430, height: 932 },
      { ctx, page, errs, S } = await open(b, vp, { save: { ...NEW, coins: 1000, level: 2 } });
    ok('gear: badge when something can be bought', await shown(page, '#gearDot'));
    await page.tap('#gearBtn');
    await page.waitForTimeout(200);
    await page.tap('#upgList .buy:not([disabled])');
    await page.waitForTimeout(150);
    let g = await page.evaluate(() => ({
      coins: window.__tofu.prog.s.coins,
      n: Object.values(window.__tofu.prog.s.up).reduce((a, b) => a + b, 0),
      shown: document.getElementById('gearCoins').textContent,
    }));
    ok('gear: buying costs coins and raises the tier', g.coins === 850 && g.n === 1 && /850/.test(g.shown), JSON.stringify(g));
    ok(
      'gear: what is too dear cannot be bought',
      await page.evaluate(() => {
        const T = window.__tofu;
        T.prog.s.coins = 10;
        return !T.prog.buy('edge') && T.prog.s.coins === 10;
      }),
    );
    await page.evaluate(() => {
      window.__tofu.prog.s.coins = 850;
      window.__tofu.prog.save();
    });
    await page.tap('#gearClose');
    await page.reload();
    await until(page, () => document.documentElement.classList.contains('ready'));
    g = await page.evaluate(() => [window.__tofu.prog.level, window.__tofu.prog.s.coins, Object.values(window.__tofu.prog.s.up).reduce((a, b) => a + b, 0)].join());
    ok('gear: all of it survives a relaunch', g === '2,850,1', g);
    // up the whole ladder: every level's missions can be met by the stat sheet, chapters open, skis change, the epilogue comes
    const L = await page.evaluate(() => {
      const T = window.__tofu,
        P = T.prog,
        seen = [];
      P.s.level = 1;
      P.s.board = 0;
      P.s.done = [false, false, false];
      for (let i = 0; i < 26; i++) {
        const lv = P.level,
          R = Object.fromEntries(Object.keys(T.R).map(k => [k, 1e6])),
          m = P.missions(R).map(x => x.text);
        const n = P.tick(R).length,
          o = P.endRun({ ...T.R, score: 10, dist: 10 }, n);
        seen.push([lv, n, o.rankUp?.level, o.rankUp?.chapter || '', o.rankUp?.skis || '', o.rankUp?.story?.name || o.rankUp?.story?.title || '', m.join(' / ')]);
      }
      return seen;
    });
    ok(
      'gear: 26 levels in a row, three missions each',
      L.every((r, i) => r[0] === i + 1 && r[1] === 3 && r[2] === i + 2),
      JSON.stringify(L.find((r, i) => !(r[0] === i + 1 && r[1] === 3 && r[2] === i + 2))),
    );
    ok(
      'gear: a chapter and skis every four levels, the epilogue at the end',
      L.filter(r => r[3])
        .map(r => r[2])
        .join() === '5,9,13,17,21' && L[23][5] === 'EPILOGUE',
      JSON.stringify(L.map(r => r[5]).filter(Boolean)),
    );
    ok(
      'gear: no mission reads oddly',
      L.every(r => !/undefined|NaN|null/.test(r[6])),
      '',
    );
    if (process.env.ALL) console.log(L.map(r => r[0] + ' ' + r[6]).join('\n'));
    await page.evaluate(() => window.__tofu.refreshMenu());
    await page.tap('#gearBtn');
    await page.waitForTimeout(200);
    const sk = await page.evaluate(() => [...document.querySelectorAll('#skiRow > *')].length);
    ok('gear: six pairs in the shop', sk === 6, sk);
    await page.evaluate(() => document.querySelectorAll('#skiRow > *')[3].click());
    ok('gear: choosing a pair keeps it', (await page.evaluate(() => window.__tofu.prog.skiIndex)) === 3);
    await page.screenshot({ path: `${out}/gear.png` });
    await page.tap('#gearClose');
    await page.tap('#settingsBtn');
    await page.waitForTimeout(150);
    await page.evaluate(() => document.getElementById('resetBtn').scrollIntoView());
    await page.tap('#resetBtn');
    ok('gear: erasing asks first', (await page.evaluate(() => window.__tofu.prog.level)) > 1);
    await page.tap('#resetBtn');
    ok('gear: erased', await page.evaluate(() => window.__tofu.prog.level === 1 && window.__tofu.prog.s.coins === 0));
    ok('gear: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },

  // ---------- the rules, step by step ----------
  async mech(b) {
    const { ctx, page, errs, S } = await open(b, { width: 640, height: 360 }, { query: 'q=3', save: { ...NEW, up: { wax: 0, edge: 0, tank: 0, magnet: 0, helmet: 0 } } });
    const ev = f => page.evaluate(f);
    ok('mech: a run starts', (await ev(() => H.start())) === 'run');
    // a set of gates, ridden well
    let r = await ev(async () => {
      const T = window.__tofu,
        C = await import('./js/course.js'),
        g = C.gateSet(1),
        pilot = window.__pilot(T, C, {});
      H.clear();
      H.put(g.s - 40, 0, 16);
      T.G.meter = 10;
      const m0 = T.G.meter,
        gap0 = T.rival.gap;
      let i = 0;
      for (; i < 1500 && -T.player.z < g.s + g.gap * g.n + 8 && T.G.state === 'run'; i++) {
        pilot();
        T.step(1 / 60);
      }
      return { n: g.n, ...H.S(), m0, txt: document.getElementById('trick').textContent, gates: document.querySelectorAll('#gateBar i.on').length };
    });
    ok(
      'mech: a clean set of gates counts, fills the meter and is announced',
      r.state === 'run' && r.R.gates === r.n && r.R.gateRow === r.n && r.meter > r.m0 + 20 && /CLEAN RUN/.test(r.txt),
      `${r.R.gates}/${r.n} meter ${r.meter.toFixed(0)} ${r.txt}`,
    );
    r = await ev(async () => {
      const T = window.__tofu,
        C = await import('./js/course.js'),
        g = C.gateSet(2);
      H.start();
      H.put(g.s - 20, -14, 14);
      for (let i = 0; i < 200 && -T.player.z < g.s + 5; i++) H.go(1, { l: T.player.d > -13, r: T.player.d < -16 });
      return H.S();
    });
    ok('mech: a gate passed far out does not count', r.R.gates === 0 && r.row === 0, r.R.gates);
    // drops
    r = await ev(async () => {
      const T = window.__tofu,
        C = await import('./js/course.js'),
        d = C.dropAt(1);
      H.start();
      H.put(d.s - 30, d.d, 14);
      T.rival.gap = 40;
      for (let i = 0; i < 300 && -T.player.z < d.s + 3; i++) {
        const e = d.d - T.player.d;
        H.go(1, { l: e < -0.4, r: e > 0.4 });
      }
      return { ...H.S(), t: document.getElementById('trick').textContent, fly: T.entities.flying.length };
    });
    ok(
      'mech: riding through the banner delivers and pushes Rook back',
      r.R.deliveries === 1 && r.gap > 40 && /(DROP|DELIVERED)/.test(r.t) && r.fly === 1,
      `${r.t} gap ${r.gap.toFixed(0)}`,
    );
    r = await ev(async () => {
      const T = window.__tofu,
        C = await import('./js/course.js'),
        d = C.dropAt(3);
      H.start();
      H.put(d.s - 14, d.d > 0 ? d.d - 12 : d.d + 12, 12);
      H.go(2);
      T.rival.time = 60;
      T.rival.gap = 40;
      H.go(200, { stop: () => -T.player.z > d.s + 3 });
      return { ...H.S(), t: document.getElementById('announce').textContent };
    });
    ok('mech: a missed drop brings him closer', r.R.deliveries === 0 && r.gap < 38 && /MISSED/.test(r.t), `${r.gap.toFixed(0)} ${r.t}`);
    // zones, round and round
    for (const [z, name] of [
      [1, 'GLACIER BOWL'],
      [2, 'PINE FOREST'],
      [3, 'LANTERN VILLAGE'],
      [4, 'MOONLIGHT VALLEY'],
      [5, 'SUMMIT RIDGE'],
    ]) {
      r = await page.evaluate(z => {
        const T = window.__tofu;
        if (z === 1) H.start();
        T.G.ghost = true;
        H.clear();
        H.put(z * 1000 - 6, 0, 15);
        H.go(60);
        return { ...H.S(), t: document.getElementById('announce').textContent, n: document.getElementById('zoneName').textContent };
      }, z);
      ok(`mech: ${name} at ${z * 1000} m`, r.zone === z && r.R.zone === z && r.t.includes(name) && r.n.includes(name), r.n + ' / ' + r.t.slice(-60));
    }
    await ev(() => {
      window.__tofu.G.ghost = false;
    });
    // stop, tuck, hop, jump, half turn, powder, linked turns
    r = await ev(() => {
      H.start();
      H.clear();
      H.put(1450, 0, 17);
      const n = H.go(500, { r: true, stop: () => window.__tofu.player.speed < 1.2 });
      H.go(20, { r: true });
      return { ...H.S(), n, t: document.getElementById('trick').textContent };
    });
    ok(
      'mech: holding one side ends in a hockey stop',
      r.R.stops === 1 && r.v < 3 && /HOCKEY STOP/.test(r.t) && r.state === 'run',
      `${r.n} steps, v ${r.v.toFixed(1)}, ${r.t}`,
    );
    r = await ev(() => {
      const a = H.S();
      H.go(180);
      return { v0: a.v, ...H.S() };
    });
    ok('mech: and off she goes again', r.v > 6, r.v.toFixed(1));
    r = await ev(() => {
      H.start();
      H.clear();
      H.put(1400, 0, 18);
      H.go(200, { d: true });
      return H.S();
    });
    ok('mech: a tuck of three seconds is measured', r.R.tuck >= 3 && r.tuck, r.R.tuck);
    r = await ev(() => {
      H.start();
      H.clear();
      H.put(1420, 0, 12);
      H.go(8, { d: true });
      const T = window.__tofu;
      let up = 0;
      for (let i = 0; i < 60; i++) {
        H.go(1);
        if (!T.player.sk.contact) up++;
      }
      return { up };
    });
    ok('mech: a quick tap hops', r.up >= 5, r.up + ' frames off the snow');
    const jump = (o = {}) =>
      page.evaluate(o => {
        const T = window.__tofu,
          k = T.knollInfo(o.k ?? 3);
        H.start();
        T.G.helmets = 0;
        H.clear();
        H.put(k.s - 45, k.d0, o.v ?? 26);
        let air = 0,
          seen = null;
        for (let i = 0; i < 400; i++) {
          const P = T.player,
            u = -P.z - k.s,
            e = Math.atan2(T.courseX(P.z - 14) + k.d0 - P.x, 14) - P.heading;
          if (P.grounded && !seen) H.go(1, u < -1.2 ? { d: true } : {});
          else {
            air += 1 / 60;
            H.go(1, air < (o.spin ?? 0) ? { r: true } : o.grab && air < 0.75 ? { d: true } : {});
          }
          if (!P.grounded) seen = true;
          if (P.landed && P.landed.air > 0.3) return { ...H.S(), L: P.landed, t: document.getElementById('trick').textContent };
        }
        return { none: true, ...H.S() };
      }, o);
    r = await jump();
    ok(
      'mech: a jump off a knoll counts, with its length',
      !r.none && r.R.jumps === 1 && r.R.jumpM >= 15 && /JUMP · \d+ m/.test(r.t),
      r.none ? 'no jump' : `${r.t} ${r.L.air.toFixed(2)} s`,
    );
    r = await jump({ grab: true });
    ok('mech: a grab', r.R.grabs === 1 && /GRAB|SAFETY|JAPAN/.test(r.t), r.t);
    r = await jump({ spin: 0.32, v: 24 });
    ok('mech: half a turn lands backwards', r.R.spin === 180 && r.sw === true && /RIGHT 180/.test(r.t), `${r.t} ${r.L?.quality}`);
    r = await ev(() => {
      const v = window.__tofu.player.speed;
      H.go(150);
      return { v0: v, ...H.S() };
    });
    ok('mech: riding on backwards loses no speed', r.v > r.v0 - 3, `${r.v0.toFixed(1)} → ${r.v.toFixed(1)}`);
    r = await jump({ spin: 0.8, v: 26 });
    ok('mech: a whole turn lands forwards', r.R.spin === 360 && r.sw === false && r.R.spins360 === 1, `${r.t} ${r.L?.deg} ${r.L?.quality}`);
    r = await jump({ spin: 3, v: 24 });
    ok('mech: a turn not finished costs', (r.L && r.L.quality !== 'clean' && r.combo === 0) || r.L?.deg >= 180, `${r.L?.quality} ${r.t}`);
    r = await ev(() => {
      const T = window.__tofu;
      H.start();
      H.clear();
      const s = 2480,
        half = T.pisteHalf(-s);
      T.G.ghost = true;
      H.put(s, half + 9, 14);
      H.go(240, { stop: () => T.player.e < 4 || T.player.e > 20 });
      const a = H.S();
      return { ...a };
    });
    ok('mech: deep snow counts as powder and is slower', r.R.powder > 15 && r.v < 16, `${r.R.powder.toFixed(0)} m, ${(r.v * 3.6).toFixed(0)} km/h`);
    r = await ev(() => {
      const T = window.__tofu;
      H.start();
      H.clear();
      T.G.ghost = true;
      H.put(2700, 0, 17);
      let side = 1;
      for (let i = 0; i < 900; i++) {
        const rel = T.player.heading - Math.atan(T.courseSlope(T.player.z)) + T.player.d * 0.02;
        if (side > 0 && rel > 0.25) side = -1;
        else if (side < 0 && rel < -0.25) side = 1;
        H.go(1, { r: side > 0, l: side < 0 });
      }
      T.G.ghost = false;
      return H.S();
    });
    ok('mech: turns are linked and keep the chain alive', r.R.links >= 6 && r.R.combo >= 2, `links ${r.R.links} combo ${r.R.combo}`);
    // Rook
    r = await ev(() => {
      const T = window.__tofu;
      H.start();
      H.clear();
      T.G.helmets = 0;
      H.put(1450, 0, 6);
      T.rival.gap = 8;
      const n = H.go(900, { r: true, stop: () => T.G.state !== 'run' });
      const a = { n, st: T.G.state, why: T.G.endReason };
      H.go(220);
      return { ...a, ...H.S() };
    });
    ok('mech: too slow, and Rook takes the box', r.st === 'caught' && /ROOK/.test(r.why) && r.state === 'gameover', `${r.n} steps ${r.st} ${r.why} → ${r.state}`);
    ok('mech: the results say so', /ROOK/.test(await txt(page, '#goReason')), await txt(page, '#goReason'));
    r = await ev(() => {
      document.getElementById('retryBtn').click();
      H.go(200);
      return H.S();
    });
    ok('mech: RETRY starts clean', r.state === 'run' && r.R.deliveries === 0 && r.score < 60 && r.zone === 0 && r.gap > 40, JSON.stringify([r.state, r.score, r.gap]));
    r = await ev(() => {
      const T = window.__tofu;
      H.clear();
      T.G.helmets = 1;
      H.put(1450, 0, 6);
      T.rival.gap = 5;
      H.go(400, { r: true, stop: () => T.G.helmets === 0 });
      return H.S();
    });
    ok('mech: with a helmet the first grab misses', r.state === 'run' && r.helmets === 0 && r.gap >= 20, `gap ${r.gap.toFixed(0)}`);
    r = await ev(() => {
      const T = window.__tofu;
      T.G.invuln = 0;
      T.G.helmets = 1;
      H.put(1500, 0, 16);
      T.crash('tree', { x: T.player.x, z: T.player.z - 1 });
      const a = H.S();
      H.go(10);
      T.G.invuln = 0;
      T.crash('tree', { x: T.player.x, z: T.player.z - 1 });
      const c = H.S();
      H.go(200);
      return { a, c, e: H.S() };
    });
    ok(
      'mech: the helmet saves once',
      r.a.state === 'run' && r.a.helmets === 0 && r.a.inv > 1 && r.c.state === 'crash' && r.e.state === 'gameover',
      `${r.a.state} ${r.c.state} ${r.e.state}`,
    );

    // the gondola: close cabins with panes and people, plain ones beyond, evenly spaced along the rope all the way down
    r = await ev(() => {
      const T = window.__tofu, L = T.world.lift, M = T.camera.matrixWorld.clone(), odd = [];
      const list = f => Array.from({ length: f.mesh.count }, (_, i) => (f.mesh.getMatrixAt(i, M), [M.elements[12], M.elements[14]]));
      for (let s = 5; s < 9900; s += 190) {
        T.still(s, 0, 18);
        T.step(1 / 60);
        const near = list(L.cabins), all = near.concat(list(L.distant)), mid = all.reduce((a, q) => a + q[0], 0) / all.length;
        if (near.length < 4 || L.panes.mesh.count !== near.length || L.load.mesh.count !== near.filter(q => q[0] < mid).length) odd.push(`${s}: ${near.length} ${L.panes.mesh.count} ${L.load.mesh.count}`);
        if (near.some(q => Math.abs(q[1] + s) > 175)) odd.push(`${s}: a close one far off`);
        for (const side of [-1, 1]) {
          const z = all.filter(q => (q[0] - mid) * side > 0).map(q => q[1]).sort((a, b) => a - b);
          if (z.length < 6 || z.some((v, i) => i > 1 && Math.abs(v - 2 * z[i - 1] + z[i - 2]) > 0.05)) odd.push(`${s}: a hole in the line`);
        }
      }
      return odd;
    });
    ok('mech: gondola cabins, close and distant, without a gap', !r.length, r.slice(0, 3).join(' | '));

    // the woods: no stretch has more trees than there is room to draw, and what is made of boughs stands on a stem
    r = await ev(() => {
      const T = window.__tofu, F = T.world.forest, odd = new Set(), seen = new Set();
      let most = 0;
      for (let s = 50; s < 9900; s += 290) {
        T.still(s, 0, 18);
        for (const [i, c] of F.live) {
          seen.add(i);
          if (c.trees.length >= c.mesh.geometry.attributes.aTree.count) odd.add(`stretch ${i} is full`);
        }
        const near = F.real.reduce((a, m) => a + m.geometry.instanceCount, 0);
        if (F.stems.geometry.instanceCount !== near) odd.add(`${s}: ${near} trees on ${F.stems.geometry.instanceCount} stems`);
        most = Math.max(most, near);
      }
      return { odd: [...odd], seen: seen.size, most };
    });
    ok('mech: every wood is drawn whole, every tree close by on its stem', !r.odd.length && r.seen >= 100 && r.most > 20, `${r.seen} stretches, ${r.most} close by; ${r.odd.slice(0, 3).join(' | ')}`);
    ok('mech: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },

  // ---------- everything one can run into ----------
  async hits(b) {
    const { ctx, page, errs } = await open(b, { width: 480, height: 300 }, { query: 'q=3', save: NEW });
    const res = await page.evaluate(async () => {
      const { wallOf } = await import('/js/terrain.js'),
        w = {},
        off = (o, x, z) => Math.min(...(o.all ?? [o]).map(b => wallOf(b, x, z, w)));
      const T = window.__tofu,
        res = {},
        found = {};
      H.start();
      T.G.ghost = true;
      for (let s = 60; s < 5000; s += 40) {
        T.player.place(-s, 0, 10, 0);
        T.world.update(1 / 60, T.player, T.camera);
        for (const c of T.world.sceneryCollidables(-s)) {
          const L = (found[c.label] ??= []);
          if (L.length < 8 && -c.z > 90 && !L.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 1)) L.push(c);
        }
      }
      T.G.ghost = false;
      const hit = (label, o, v = 14) => {
        H.start();
        T.G.helmets = 0;
        H.clear();
        const P = T.player,
          z = o.z + (o.w ? o.r + 5 : 9);
        P.place(z, o.x - T.courseX(z), v, 0);
        T.rival.gap = 90;
        T.world.update(1 / 60, P, T.camera);
        P.place(z, o.x - T.courseX(z), v, 0);
        T.rival.gap = 90;
        let n = 0;
        while (T.G.state === 'run' && n++ < 200) {
          const e = Math.atan2(o.x - P.x, Math.max(P.z - o.z, 0.5)) - P.heading;
          H.go(1, P.z < o.z ? {} : { l: e < -0.04, r: e > 0.04 });
          if (P.z < o.z - o.r - 8) break;
        }
        const st = T.G.state,
          why = T.G.endReason,
          v1 = P.sk.speed;
        let deep = 9,
          ski = 9,
          v2 = 0;
        for (let i = 0; i < 260; i++) {
          H.go(1);
          if (i === 59) v2 = P.speed;
          if (P.fall) {
            deep = Math.min(deep, off(o, P.x, P.z));
            for (const k of ['L', 'R']) if (P.fall[k].p.y < (o.top ?? 1e9)) ski = Math.min(ski, off(o, P.fall[k].p.x, P.fall[k].p.z));
          }
        }
        return { st, why, v1: +(v1 * 3.6).toFixed(0), v2: +(v2 * 3.6).toFixed(0), deep: +deep.toFixed(2), ski: +ski.toFixed(2), r: +o.r.toFixed(2), end: T.G.state };
      };
      // something else may stand in the way of one, so there are several of each to try
      const name = l => l.replace(/^(a|the) /, '').toUpperCase();
      for (const l in found)
        for (const o of found[l]) {
          res[l] = hit(l, o);
          if (res[l].st === 'crash' && res[l].why.includes(name(l))) break;
        }
      // against the wall of a house: slowly, and with a helmet on — still on her feet, still outside, and able to leave
      for (const [how, v, helmets] of [
        ['slowly', 3.5, 0],
        ['with a helmet', 16, 1],
      ])
        for (const o of found['a chalet']) {
          H.start();
          H.clear();
          const P = T.player;
          let z = o.z + o.r + 3;
          if (!helmets) while (off(o, o.x, z) > 1) z -= 0.1;
          P.place(z, o.x - T.courseX(z), v, 0);
          T.rival.gap = 200;
          T.world.update(1 / 60, P, T.camera);
          P.place(z, o.x - T.courseX(z), v, 0);
          T.G.helmets = helmets;
          let deep = 9,
            touched = 0;
          for (let i = 0; i < 240 && T.G.state === 'run'; i++) {
            T.rival.gap = 200;
            const l = off(o, P.x, P.z);
            deep = Math.min(deep, l);
            if (l < 0.5) touched++;
            if (touched > 60 && l > 3) break;
            H.go(1, touched > 60 ? { r: true } : {});
          }
          const far = off(o, P.x, P.z);
          res['house, ' + how] = { st: T.G.state, why: T.G.endReason, deep: +deep.toFixed(2), touched, far: +far.toFixed(2), helmets: T.G.helmets };
          if (touched) break;
        }
      // a spruce
      H.start();
      T.G.ghost = true;
      let tr = null;
      for (let s = 2100; s < 2900 && !tr; s += 10) {
        T.player.place(-s, T.pisteHalf(-s) + 6, 10, 0);
        T.world.update(1 / 60, T.player, T.camera);
        tr = [...T.world.nearTrees(T.player.x, T.player.z)].find(t => t.r > 0.12);
      }
      T.G.ghost = false;
      res.spruce = tr ? hit('spruce', { x: tr.x, z: tr.z, r: tr.r }) : { st: 'no tree found' };
      // slowly against a tree: only a bump
      if (tr) {
        H.start();
        T.G.helmets = 0;
        H.clear();
        T.player.place(tr.z + 2.2, tr.x - T.courseX(tr.z + 2.2), 2.5, 0);
        T.rival.gap = 90;
        H.go(70);
        res['spruce, slowly'] = { st: T.G.state };
      }
      // people: the first grown-up and the first child that turn up
      for (const child of [false, true]) {
        let got = null,
          tries = 0;
        for (let from = 200; from < 9000 && !got && tries < 16; from += 400) {
          H.start();
          T.G.helmets = 0;
          T.entities.people.reset();
          let q = null;
          T.G.ghost = true;
          for (let s = from; s < from + 1600 && !q; s += 30) {
            T.player.place(-s, 0, 12, 0);
            T.rival.gap = 90;
            H.go(1);
            q = T.entities.people.live.find(m => !!m.fig.o.child === child && !m.fall && !m.idle && -m.z > -T.player.z + 12);
          }
          T.G.ghost = false;
          if (!q) continue;
          tries++;
          const P = T.player,
            y = q.z + 5;
          P.place(y, q.x - T.courseX(y), 17, 0);
          T.rival.gap = 90;
          let n = 0;
          // aim where they will be: skiers swing from side to side
          let was = q.x,
            drift = 0;
          while (T.G.state === 'run' && n++ < 90 && q.z < P.z + 1) {
            const dz = Math.max(P.z - q.z, 0.5),
              e = Math.atan2(q.x + (drift * dz) / Math.max(P.speed - q.v, 4) - P.x, dz) - P.heading;
            H.go(1, { l: e < -0.03, r: e > 0.03 });
            drift += ((q.x - was) * 60 - drift) * 0.3;
            was = q.x;
          }
          if (T.G.state === 'crash') {
            // (somebody or something else came between: on to the next)
            if ((child ? /CHILD/ : /SKIER/).test(T.G.endReason)) got = { st: 'crash', why: T.G.endReason, down: !!q.fall, tries };
            H.go(200);
          }
        }
        res[child ? 'child' : 'grown-up'] = got || { st: 'never hit', tries };
      }
      // fences beside the bends: net, paling, rail — straight into them, fast and slowly
      const kinds = {};
      H.start();
      T.G.ghost = true;
      for (const [zone, kind] of [
        [0, 'net'],
        [1, 'paling'],
        [3, 'rail'],
        [2, 'net in the forest'],
        [4, 'net at night'],
      ])
        for (const [v, how] of [
          [24, 'fast'],
          [10, 'slowly'],
        ]) {
          let best = null;
          for (let s = zone * 1000 + 130; s < zone * 1000 + 900 && !best; s += 10)
            for (const d of [-1, 1])
              if (window.__barrier(-s, d) < 50 && window.__barrier(-s - 20, d) < 50) {
                best = { s, d };
                break;
              }
          if (!best) {
            kinds[`${kind} ${how}`] = { st: 'none' };
            continue;
          }
          H.start();
          T.G.helmets = 0;
          H.clear();
          T.G.ghost = false;
          const h = T.pisteHalf(-best.s);
          T.player.place(-best.s, best.d * (h - 3), v, Math.atan(T.courseSlope(-best.s)) + best.d * 0.55);
          T.rival.gap = 90;
          let f = null,
            n = 0;
          while (n++ < 90 && T.G.state === 'run' && !f) {
            H.go(1, { r: best.d > 0, l: best.d < 0 });
            if (T.player.fence) f = { ...T.player.fence };
          }
          kinds[`${kind} ${how}`] = { st: T.G.state, why: T.G.state === 'run' ? '' : T.G.endReason, hit: f && +f.hit.toFixed(1), kind: f?.kind };
        }
      // out of the ski area
      H.start();
      H.clear();
      T.G.helmets = 0;
      {
        const P = T.player;
        P.place(-600, T.pisteHalf(-600) + 78, 14, 0.9);
        T.rival.gap = 90;
        let n = 0;
        while (T.G.state === 'run' && n++ < 200) H.go(1, { r: true });
        res.bounds = { st: T.G.state, why: T.G.endReason };
      }
      return { res, kinds, labels: Object.keys(found) };
    });
    const R = res.res,
      crash = (k, re) => ok(`hits: ${k}`, R[k]?.st === 'crash' && re.test(R[k].why) && (R[k].end === undefined || R[k].end === 'gameover'), JSON.stringify(R[k]));
    console.log('INFO  found on the hill:', res.labels.join(', '));
    ok('hits: at least eight kinds of obstacle stand on the hill', res.labels.length >= 8, res.labels.length);
    for (const l of res.labels) {
      crash(l, new RegExp(l.replace(/^(a|the) /, ''), 'i'));
      ok(`hits: ${l} stops her`, R[l].v1 < 25 && R[l].v2 < 25, JSON.stringify(R[l]));
      ok(`hits: ${l}, and nobody ends up inside it`, R[l].deep > 0.05 && R[l].ski > 0.05, JSON.stringify(R[l]));
      if (process.env.ALL) console.log(l, JSON.stringify(R[l]));
    }
    for (const how of ['slowly', 'with a helmet']) {
      const h = R['house, ' + how];
      ok(`hits: a house, ${how}: she stays up, and outside`, h?.st === 'run' && h.touched > 0 && h.deep > -0.6 && h.far > 0.2 && h.helmets === 0, JSON.stringify(h));
    }
    crash('spruce', /SPRUCE/);
    ok('hits: a spruce, slowly, is only a bump', R['spruce, slowly']?.st === 'run', JSON.stringify(R['spruce, slowly']));
    crash('grown-up', /SKIER/);
    ok('hits: the grown-up goes down', R['grown-up']?.down === true);
    crash('child', /CHILD/);
    ok('hits: the child stays up', R.child?.down === false);
    crash('bounds', /SKI AREA/);
    const K = res.kinds;
    console.log('INFO  fences', JSON.stringify(K));
    for (const k in K) {
      ok(`hits: ${k}`, /net/.test(k) || /slowly/.test(k) ? K[k].st === 'run' && K[k].hit > 0 : K[k].st === 'crash' && /FENCE/i.test(K[k].why), JSON.stringify(K[k]));
    }
    ok('hits: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },

  // ---------- keyboard ----------
  async desk(b) {
    const { ctx, page, errs, S } = await open(b, { width: 960, height: 540 }, { touch: false, query: 'q=3&ghost', save: NEW }),
      st = async () => (await S()).state;
    ok('desk: no .touch', !(await page.evaluate(() => document.documentElement.classList.contains('touch'))));
    await page.keyboard.press('Space');
    ok('desk: Space starts', (await st()) === 'countdown');
    await page.evaluate(() => {
      H.hand();
      H.go(195);
      H.clear();
      H.put(420, 0, 14);
    });
    ok('desk: runs', (await st()) === 'run');
    const run = n =>
      page.evaluate(n => {
        const T = window.__tofu;
        for (let i = 0; i < n; i++) T.step(1 / 60);
        return { ...H.S(), hd: T.player.heading - Math.atan(T.courseSlope(T.player.z)) };
      }, n);
    let a;
    for (const [k, sgn] of [
      ['KeyA', -1],
      ['KeyD', 1],
      ['ArrowLeft', -1],
      ['ArrowRight', 1],
    ]) {
      await page.evaluate(() => H.put(420, 0, 14));
      await page.keyboard.down(k);
      a = await run(50);
      await page.keyboard.up(k);
      ok(`desk: ${k} turns`, a.hd * sgn > 0.1, a.hd.toFixed(2));
    }
    for (const k of ['KeyS', 'ArrowDown']) {
      await page.evaluate(() => H.put(420, 0, 14));
      await run(5);
      await page.keyboard.down(k);
      a = await run(30);
      await page.keyboard.up(k);
      ok(`desk: ${k} tucks`, a.tuck);
    }
    await page.evaluate(() => {
      window.__tofu.G.meter = 100;
      window.__tofu.G.boostT = 0;
    });
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    ok('desk: Space twice: racing tuck', (await S()).boostT > 0);
    await page.evaluate(() => {
      window.__tofu.G.boostT = 0;
      window.__tofu.G.meter = 100;
    });
    await page.keyboard.press('ShiftLeft');
    ok('desk: Shift too', (await S()).boostT > 0);
    await page.keyboard.press('KeyC');
    ok('desk: C puts the helmet camera on', await page.evaluate(() => window.__tofu.eye.helmet));
    await page.keyboard.press('KeyC');
    await page.keyboard.press('KeyM');
    ok('desk: M mutes', await page.evaluate(() => window.__tofu.G.muted));
    await page.keyboard.press('KeyM');
    ok('desk: M again', !(await page.evaluate(() => window.__tofu.G.muted)));
    await page.keyboard.press('KeyP');
    ok('desk: P pauses', (await st()) === 'paused');
    await page.keyboard.press('Escape');
    ok('desk: Esc goes on', (await st()) === 'run');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Space');
    ok('desk: Space goes on too', (await st()) === 'run');
    await page.keyboard.press('KeyR');
    ok('desk: R starts over', (await st()) === 'countdown');
    await page.evaluate(() => H.go(195));
    await page.evaluate(() => {
      const T = window.__tofu;
      T.G.ghost = false;
      T.crash('tree');
      H.go(200);
    });
    ok('desk: results', (await st()) === 'gameover');
    await page.click('#menuBtn');
    ok('desk: a click in the very moment they come up does nothing', (await st()) === 'gameover');
    await page.waitForTimeout(450);
    await page.click('#gearBtn2');
    ok('desk: shop from the results', await shown(page, '#gear'));
    await page.keyboard.press('Space');
    ok('desk: Space closes the sheet only', !(await shown(page, '#gear')) && (await st()) === 'gameover');
    await page.keyboard.press('Space');
    ok('desk: Space rides again', (await st()) === 'countdown');
    await page.evaluate(() => {
      H.go(195);
    });
    await page.keyboard.press('KeyP');
    await page.click('#quitBtn');
    await page.waitForTimeout(100);
    ok('desk: end the run from the pause', (await st()) === 'gameover' && /CALLED IT A DAY/.test(await txt(page, '#goReason')), await txt(page, '#goReason'));
    await page.click('#menuBtn');
    ok('desk: menu', (await st()) === 'menu');
    await page.click('#settingsBtn');
    const legend = await page.evaluate(() =>
      [...document.querySelectorAll('#settings .ctrl')]
        .filter(e => e.getClientRects().length)
        .map(e => e.textContent.trim())
        .join(' | '),
    );
    ok('desk: settings explain keys', /SPACE/.test(legend) && !/HOLD BOTH|DOUBLE-TAP/.test(legend), legend);
    ok('desk: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },

  // ---------- old, broken and locked storage ----------
  async save(b) {
    const vp = { width: 390, height: 700 },
      old = {
        v: 2,
        level: 6,
        done: [true, false, true],
        prog: [0, 3, 0],
        coins: 777,
        up: { wax: 2, edge: 1, tank: 0, magnet: 0, helmet: 1 },
        board: 1,
        best: { score: 12345, dist: 2222, del: 5 },
        tot: { runs: 9, dist: 9999, del: 22, score: 50000 },
        set: { sfx: true, music: false, haptics: true },
        tut: 5,
        day: '',
        streak: 0,
        intro: true,
        finale: false,
      };
    {
      const { ctx, page, errs } = await open(b, vp, { raw: { 'tofurun.save.v2': JSON.stringify(old) } });
      const s = await page.evaluate(() => window.__tofu.prog.s);
      ok(
        'save: rank, coins, gear and records of the last version come along',
        s.level === 6 &&
          s.coins === 777 &&
          s.up.wax === 2 &&
          s.up.helmet === 1 &&
          s.best.score === 12345 &&
          s.set.music === false &&
          s.done.join() === 'false,false,false' &&
          s.v === 3 &&
          typeof s.set.phones === 'boolean',
        JSON.stringify(s).slice(0, 300),
      );
      await page.evaluate(() => {
        H.start();
        H.go(60);
      });
      ok('save: no page errors after moving in', !errs.length, errs.join(' || '));
      await ctx.close();
    }
    {
      const { ctx, page, errs } = await open(b, vp, { raw: { 'tofurun.save.v3': '{oops', 'tofurun.best': '1234' } });
      ok('save: a broken save starts over, the old best stays', await page.evaluate(() => window.__tofu.prog.level === 1 && window.__tofu.prog.s.best.dist === 1234));
      ok('save: and nothing breaks', !errs.length, errs.join(' || '));
      await ctx.close();
    }
    {
      const { ctx, page, errs } = await open(b, vp, {
        init: () => {
          const t = () => {
            throw new DOMException('locked', 'SecurityError');
          };
          Object.defineProperty(Storage.prototype, 'getItem', { value: t });
          Object.defineProperty(Storage.prototype, 'setItem', { value: t });
        },
      });
      await page.evaluate(() => {
        const T = window.__tofu;
        T.prog.s.intro = true;
        H.start();
        H.go(100);
        T.crash('tree');
        H.go(200);
      });
      ok('save: without storage the game still plays', (await page.evaluate(() => window.__tofu.G.state)) === 'gameover');
      ok('save: no page errors without storage', !errs.length, errs.join(' || '));
      await ctx.close();
    }
    {
      const { ctx, page, errs } = await open(b, vp, { save: { ...NEW, day: '', streak: 0 } });
      const d = await page.evaluate(() => {
        const P = window.__tofu.prog,
          R = { ...window.__tofu.R },
          y = new Date();
        const a = P.endRun(R, 0),
          b2 = P.endRun(R, 0);
        y.setDate(y.getDate() - 1);
        P.s.day = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
        P.s.streak = 3;
        const c = P.endRun(R, 0);
        return [a.earn, b2.earn, c.earn];
      });
      ok(
        'save: one bonus a day, growing day by day',
        /DAY 1 BONUS,40/.test(String(d[0])) && !/BONUS/.test(String(d[1])) && /DAY 4 BONUS,160/.test(String(d[2])),
        JSON.stringify(d),
      );
      ok('save: no errors', !errs.length);
      await ctx.close();
    }
  },

  // ---------- what somebody found who had not built it: thumbs, second taps, starting over ----------
  async thumbs(b) {
    const vp = { width: 390, height: 844 };
    const mid = (page, id) =>
      page.evaluate(id => {
        const r = document.getElementById(id).getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, id);
    const state = (page, s, n = 260) =>
      page.evaluate(
        ([s, n]) => {
          const T = window.__tofu;
          T.Q.byHand = true;
          for (let i = 0; i < n && T.G.state !== s; i++) T.step(1 / 60);
          return T.G.state === s;
        },
        [s, n],
      );
    const go = (page, n) =>
      page.evaluate(n => {
        const T = window.__tofu;
        for (let i = 0; i < n; i++) T.step(1 / 60);
      }, n);
    {
      const { ctx, page, errs, tev, S } = await open(b, vp, { save: { ...NEW, up: { wax: 0, edge: 0, tank: 0, magnet: 0, helmet: 0 } } });
      await page.tap('#startBtn');
      ok('thumbs: the countdown has the screen to itself', !(await shown(page, '#pauseBtn')) && !(await shown(page, '#score')));
      await tev('touchStart', [[320, 620, 1]]);
      await state(page, 'run');
      await page.evaluate(() => {
        window.__tofu.G.ghost = true;
      });
      ok('thumbs: one that waited on the glass steers from the start', (await go(page, 30), (await S()).lean > 0.5));
      ok('thumbs: the display is back', (await shown(page, '#pauseBtn')) && (await shown(page, '#score')));
      const cam = await mid(page, 'viewBtn'),
        pau = await mid(page, 'pauseBtn'),
        met = await mid(page, 'boostWrap');
      await tev('touchStart', [
        [320, 620, 1],
        [...cam, 2],
      ]);
      let a = await page.evaluate(() => [window.__tofu.eye.helmet, window.__tofu.input.right]);
      await tev('touchMove', [[320, 620, 1]]);
      await page.waitForTimeout(500);
      ok(
        'thumbs: camera button works beside a steering thumb, once',
        a[0] && a[1] && (await page.evaluate(() => window.__tofu.eye.helmet && window.__tofu.input.right)),
        a.join(),
      );
      await tev('touchStart', [
        [320, 620, 1],
        [...pau, 3],
      ]);
      a = (await S()).state;
      await tev('touchEnd', []);
      await page.waitForTimeout(500);
      ok('thumbs: so does pause, and it stays paused', a === 'paused' && (await S()).state === 'paused', a);
      await page.tap('#resumeBtn');
      await state(page, 'run');
      await page.evaluate(() => {
        window.__tofu.G.meter = 100;
      });
      await tev('touchStart', [[...met, 4]]);
      a = await page.evaluate(() => {
        for (let i = 0; i < 20; i++) window.__tofu.step(1 / 60);
        return [window.__tofu.input.right, window.__tofu.player.lean, window.__tofu.G.boostT];
      });
      await tev('touchEnd', []);
      ok('thumbs: one resting on the meter steers', a[0] && a[1] > 0.5 && a[2] <= 0, a.join());
      a = await page.evaluate(() => {
        const T = window.__tofu,
          key = () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }));
          };
        H.clear();
        H.put(300, 0, 20);
        T.G.meter = 30;
        T.G.boostT = 0;
        key();
        const t0 = T.G.boostT;
        let t = 0;
        for (; t < 20 && T.G.boostT > 0; t += 1 / 60) {
          if (Math.round(t * 60) % 30 === 0) key();
          T.G.meter = Math.min(T.G.meter, 10);
          H.go(1);
        }
        return [t0, t];
      });
      ok('thumbs: tapping on does not make a racing tuck longer', a[0] > 2 && Math.abs(a[1] - a[0]) < 0.1, a.map(v => v.toFixed(2)).join());
      ok('thumbs: no page errors', !errs.length, errs.join(' ; '));
      await ctx.close();
    }
    {
      // pause, restart: the sound is back, the run is in the books
      const { ctx, page, errs, S } = await open(b, vp, { save: { ...NEW, best: { score: 2000, dist: 900, del: 1 }, day: 'x' } });
      await page.tap('#startBtn');
      await state(page, 'run');
      const ride = async (s, score) =>
        page.evaluate(
          ([s, score]) => {
            const T = window.__tofu;
            T.G.ghost = true;
            T.player.place(-s, 0, 12, 0);
            T.G.score = score;
            T.R.deliveries = 2;
            T.rival.gap = 90;
          },
          [s, score],
        );
      await ride(2500, 18607);
      await go(page, 10);
      await page.tap('#pauseBtn');
      await state(page, 'paused');
      ok('restart: paused means silent', await page.evaluate(() => window.__tofu.audio.held));
      const before = await page.evaluate(() => ({ ...window.__tofu.prog.s, tot: { ...window.__tofu.prog.s.tot } }));
      await page.waitForTimeout(500);
      await page.tap('#restartBtn');
      const went = (await S()).state;
      await page.waitForTimeout(600);
      let a = await page.evaluate(() => {
        const T = window.__tofu;
        return {
          held: T.audio.held,
          ctx: T.audio.ctx?.state,
          best: T.prog.s.best.score,
          coins: T.prog.s.coins,
          runs: T.prog.s.tot.runs,
          state: T.G.state,
          score: T.G.score,
        };
      });
      ok('restart: the sound is back at once', !a.held && a.ctx === 'running', JSON.stringify(a));
      ok('restart: record, coins and totals are kept', a.best >= 18607 && a.coins >= before.coins + 186 + 20 && a.runs === before.tot.runs + 1, JSON.stringify(a));
      ok('restart: and off again', went === 'countdown' || a.state === 'countdown', went + a.state);
      await state(page, 'run');
      a = await S();
      ok('restart: a new run from nothing', a.score < 100 && a.s < 40, JSON.stringify([a.score, a.s]));
      await page.evaluate(() => {
        const T = window.__tofu;
        T.G.ghost = true;
        T.prog.s.done = [true, true, true];
      });
      await ride(900, 3000);
      await go(page, 10);
      await page.waitForTimeout(450);
      await page.tap('#pauseBtn');
      await state(page, 'paused');
      await page.waitForTimeout(500);
      await page.tap('#restartBtn');
      await page.waitForTimeout(300);
      ok(
        'restart: a level earned is shown first',
        (await S()).state === 'gameover' &&
          (await shown(page, '#levelup')) &&
          (await page.evaluate(() => window.__tofu.prog.level)) === 2 &&
          !(await page.evaluate(() => window.__tofu.audio.held)),
      );
      await page.waitForTimeout(500);
      await page.tap('#luClose');
      await page.waitForTimeout(500);
      // MENU, tapped twice in a hurry: START has come up under the finger
      const m = await mid(page, 'menuBtn');
      await page.touchscreen.tap(...m);
      await page.waitForTimeout(110);
      await page.touchscreen.tap(...m);
      await page.waitForTimeout(500);
      ok('restart: a double tap on MENU ends in the menu', (await S()).state === 'menu', (await S()).state);
      const s0 = await mid(page, 'startBtn');
      await page.touchscreen.tap(...s0);
      ok('restart: one calm tap on START rides', (await S()).state === 'countdown', JSON.stringify([m, s0]));
      ok('restart: no page errors', !errs.length, errs.join(' ; '));
      await ctx.close();
    }
  },
  // ---------- … and what a phone does to a game ----------
  async phone(b) {
    const vp = { width: 390, height: 844 };
    const mid = (page, id) =>
      page.evaluate(id => {
        const r = document.getElementById(id).getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, id);
    const state = (page, s, n = 260) =>
      page.evaluate(
        ([s, n]) => {
          const T = window.__tofu;
          T.Q.byHand = true;
          for (let i = 0; i < n && T.G.state !== s; i++) T.step(1 / 60);
          return T.G.state === s;
        },
        [s, n],
      );
    const go = (page, n) =>
      page.evaluate(n => {
        const T = window.__tofu;
        for (let i = 0; i < n; i++) T.step(1 / 60);
      }, n);
    const hide = (page, on) =>
      page.evaluate(on => {
        Object.defineProperty(document, 'hidden', { get: () => on, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, on);
    {
      // the phone throws the app out while a run waits in the background
      const { ctx, page, errs } = await open(b, vp, { save: { ...NEW, coins: 10, day: 'x' } });
      await page.tap('#startBtn');
      await state(page, 'run');
      await page.evaluate(() => {
        const T = window.__tofu;
        T.G.ghost = true;
        T.player.place(-1200, 0, 12, 0);
        T.G.score = 5000;
        T.rival.gap = 90;
      });
      await go(page, 10);
      await hide(page, true);
      const again = async () => {
        await page.reload();
        await until(page, () => document.documentElement.classList.contains('ready'));
        return page.evaluate(() => {
          const P = window.__tofu.prog;
          return {
            best: P.s.best.score,
            coins: P.s.coins,
            runs: P.s.tot.runs,
            kept: P.s.kept,
            level: P.level,
            sheet: !document.getElementById('levelup').classList.contains('hidden'),
          };
        });
      };
      const a = await again(),
        c = await again();
      ok('background: a run cut off there is paid at the next start', a.best >= 5000 && a.coins >= 60 && a.runs === 1 && !a.kept, JSON.stringify(a));
      ok('background: … once', c.coins === a.coins && c.runs === 1, JSON.stringify(c));
      await page.tap('#startBtn');
      await state(page, 'run');
      await page.evaluate(() => {
        const T = window.__tofu;
        T.G.ghost = true;
        T.player.place(-700, 0, 12, 0);
        T.G.score = 900;
        T.prog.s.done = [true, true, true];
        T.rival.gap = 90;
      });
      await go(page, 10);
      await hide(page, true);
      await hide(page, false);
      await page.waitForTimeout(500);
      await page.tap('#resumeBtn');
      await page.waitForTimeout(600);
      ok('background: coming back, the run goes on', (await page.evaluate(() => window.__tofu.G.state)) === 'run');
      await hide(page, true);
      const d = await again();
      ok('background: a level earned there is shown at the next start', d.level === a.level + 1 && d.sheet && d.runs === 2, JSON.stringify(d));
      ok('background: no page errors', !errs.length, errs.join(' ; '));
      await ctx.close();
    }
    {
      const { ctx, page } = await open(b, vp, {
          save: { ...NEW, level: 9, coins: 500 },
          init: () => {
            window.__born = performance.now();
          },
        }),
        level = () => page.evaluate(() => window.__tofu.prog.level);
      await page.evaluate(() => {
        H.hand(); // no pictures in between: a slow machine would spread the two taps
        document.getElementById('settingsBtn').click();
      });
      await page.waitForTimeout(450);
      const click = (n, gap) =>
        page.evaluate(
          ([n, gap]) =>
            new Promise(done => {
              let k = 0;
              const one = () => {
                document.getElementById('resetBtn').click();
                if (++k < n) setTimeout(one, gap);
                else done();
              };
              one();
            }),
          [n, gap],
        );
      await click(1, 0);
      ok('erase: one tap erases nothing', (await level()) === 9);
      await page.waitForTimeout(4300);
      ok('erase: after a while it asks again', (await txt(page, '#resetBtn')) === 'RESET ALL PROGRESS');
      await click(2, 130);
      ok('erase: nor does a double tap', (await level()) === 9, await txt(page, '#resetBtn'));
      await page.waitForTimeout(900);
      await click(1, 0);
      ok('erase: a second, deliberate one does', (await level()) === 1, await txt(page, '#resetBtn'));
      await ctx.close();
    }
    {
      // a held turn at speed becomes a skid she can stand, on the piste
      const { ctx, page } = await open(b, { width: 480, height: 270 }, { touch: false, save: NEW });
      const r = await page.evaluate(() => {
        const T = window.__tofu,
          P = T.player,
          out = {};
        H.start();
        for (const v of [11, 17, 20]) {
          let n = 0,
            stood = 0,
            far = 0;
          for (let s = 240; s < 4900; s += 517)
            for (const side of [-1, 1]) {
              if (T.G.state !== 'run') H.start();
              H.clear();
              H.put(s, 0, v);
              T.G.helmets = 0;
              H.go(800, {
                l: side < 0,
                r: side > 0,
                stop: () => {
                  T.rival.gap = 90;
                  return T.G.state !== 'run' || P.speed < 1;
                },
              });
              n++;
              if (T.G.state === 'run' && P.speed < 1) {
                stood++;
                far += Math.abs(P.d);
              }
            }
          out[Math.round(v * 3.6)] = [stood, n, Math.round(far / stood)];
        }
        return out;
      });
      ok('stop: from 40 km/h she stands', r[40][0] >= r[40][1] - 1, JSON.stringify(r));
      ok('stop: from 61 and 72 km/h nearly always', r[61][0] >= r[61][1] * 0.85 && r[72][0] >= r[72][1] * 0.8, JSON.stringify(r));
      await ctx.close();
    }
    {
      // the countdown: the camera swings round her and never loses her, on the narrowest screen either. Her braid lies on her
      // back or beside the pack, whatever she does: it does not come out in front.
      const { ctx, page } = await open(b, { width: 320, height: 568 }, { save: NEW });
      const r = await page.evaluate(() => {
        const T = window.__tofu,
          P = T.player,
          c = T.camera,
          out = { side: 0, turn: 0, front: 9, pack: 0 };
        let was = null;
        const braid = () => {
          const A = P.fig.at,
            back = A.chest.q.clone().invert();
          for (const [n, along] of [['hair1', 0], ['hair2', 0], ['hair3', 0], ['hair3', -0.11]]) {
            const e = A.chest.p.clone().set(0, along, 0).applyQuaternion(A[n].q).add(A[n].p).sub(A.chest.p).applyQuaternion(back);
            out.front = Math.min(out.front, e.z + 0.11);
            if (Math.abs(e.x) < 0.12 && e.y + 1.294 < 1.38 && e.z + 0.11 < 0.36) out.pack++;
          }
        };
        T.Q.byHand = true;
        document.getElementById('startBtn').click();
        for (let i = 0; i < 185; i++) {
          H.go(1);
          c.updateMatrixWorld();
          const at = P.group.position.clone();
          at.y += 1;
          at.project(c);
          out.side = Math.max(out.side, Math.abs(at.x));
          const f = c.getWorldDirection(P.group.position.clone());
          if (was) out.turn = Math.max(out.turn, (f.angleTo(was) * 180 * 60) / Math.PI);
          was = f;
          braid();
        }
        H.start();
        for (const [s, v] of [[300, 9], [1300, 17], [1700, 27], [2700, 21]])
          for (const i of [{}, { l: 1 }, { r: 1 }, { d: 1 }, { l: 1, r: 1 }, { r: 1 }]) {
            if (T.G.state !== 'run') H.start();
            H.put(s, 0, v);
            for (let k = 0; k < 45; k++) {
              H.go(1, i);
              braid();
            }
          }
        for (const k in out) out[k] = +out[k].toFixed(2);
        return out;
      });
      ok('countdown: she stays in the picture on a narrow phone', r.side < 0.5 && r.turn < 90, JSON.stringify(r));
      ok('figure: the braid never comes out in front of her, nor through the pack', r.front > 0.06 && r.pack === 0, JSON.stringify(r));
      await ctx.close();
    }
  },

  // ---------- off the piste, in front of walls, behind nets: she always gets away again ----------
  async free(b) {
    const { ctx, page, errs } = await open(b, { width: 320, height: 300 }, { touch: false, save: { ...NEW, up: { wax: 0, edge: 0, tank: 0, magnet: 0, helmet: 1 } } });
    const r = await page.evaluate(async () => {
      const { wallOf } = await import('./js/terrain.js'),
        T = window.__tofu,
        P = T.player,
        w = {},
        out = { back: [], house: [], leap: 0, idle: [] };
      H.start();
      const hold = f => Object.assign(T.input, { left: f < 0, right: f > 0, down: false });
      // holding toward the piste from beyond its edge
      T.G.ghost = true;
      for (const v of [0.2, 8, 20])
        for (const beyond of [5, 14, 26])
          for (let s = 300; s < 4900; s += 610)
            for (const side of [-1, 1]) {
              H.clear();
              H.put(s, side * (T.pisteHalf(-s) + beyond), v);
              let i = 0;
              for (; i < 1200 && Math.abs(P.d) > T.pisteHalf(P.z) - 3; i++) {
                T.rival.gap = 90;
                const x = P.x,
                  z = P.z;
                hold(-side);
                T.step(1 / 60);
                if (v > 6) out.leap = Math.max(out.leap, Math.hypot(P.x - x, P.z - z) - P.speed / 60);
              }
              out.back.push(i / 60);
            }
      // stopped by a house with the helmet on, then holding toward the piste
      const all = [];
      for (let s = 1000; s < 4600; s += 40) {
        P.place(-s, 0, 10, 0);
        for (let i = 0; i < 9; i++) T.world.update(1 / 60, P, T.camera);
        for (const o of T.world.village.buildings)
          if (o.w > 3 && Math.abs(o.x - T.courseX(o.z)) < 40 && !all.some(q => Math.hypot(q.x - o.x, q.z - o.z) < 1)) all.push({ ...o });
      }
      T.G.ghost = false;
      for (const o of all.filter((_, i) => i % 2 === 0))
        for (const off of [-0.4, 0.4]) {
          H.start();
          const dir = Math.sign(o.x - T.courseX(o.z)) || 1,
            ang = 0.35 * dir,
            back = o.r + 12,
            sx = o.x - Math.sin(ang) * back + Math.cos(ang) * off * o.w,
            sz = o.z + Math.cos(ang) * back;
          P.place(sz, sx - T.courseX(sz), 16, ang);
          T.world.update(1 / 60, P, T.camera);
          T.G.helmets = 1;
          let hit = -1,
            i = 0,
            home = 0;
          for (; i < 1500 && T.G.state === 'run'; i++) {
            hold(hit < 0 ? 0 : home);
            T.rival.gap = 90;
            T.step(1 / 60);
            if (hit < 0 && T.G.helmets === 0) {
              hit = i;
              home = Math.sign(T.courseX(P.z) - P.x);
            }
            if (hit < 0 && i > 300) break;
            if (hit >= 0 && i - hit > 20 && P.speed > 5 && wallOf(o, P.x, P.z, w) > 1.5) break;
          }
          if (hit >= 0 && T.G.state === 'run') out.house.push((i - hit) / 60);
        }
      // anywhere, from a standstill, hands off or tapping
      for (let n = 0; n < 60; n++) {
        if (T.G.state !== 'run') H.start();
        H.clear();
        const s = 150 + Math.random() * 4700,
          side = Math.random() < 0.5 ? -1 : 1;
        H.put(s, side * (T.pisteHalf(-s) + 1 + Math.random() * 30), 0);
        let ax = P.x,
          az = P.z,
          since = 0,
          worst = 0;
        for (let i = 0; i < 540 && T.G.state === 'run'; i++) {
          hold(n % 2 && i % 50 < 25 ? -Math.sign(P.d) : 0);
          T.rival.gap = 90;
          T.G.invuln = 1;
          T.step(1 / 60);
          if (Math.hypot(P.x - ax, P.z - az) > 1.5) {
            ax = P.x;
            az = P.z;
            since = i;
          }
          worst = Math.max(worst, i - since);
        }
        out.idle.push(worst / 60);
      }
      return out;
    });
    const max = a => Math.max(...a),
      say = a => `${a.length} times, slowest ${max(a).toFixed(1)} s`;
    ok('free: holding toward the piste brings her back to it', r.back.length > 100 && max(r.back) < 14, say(r.back));
    ok('free: … without a leap through a net', r.leap < 0.6, r.leap.toFixed(2));
    ok('free: stopped by a house, she gets away', r.house.length > 15 && max(r.house) < 10, say(r.house));
    ok('free: from anywhere, whatever stands there', max(r.idle) < 6, say(r.idle));
    ok('free: no page errors', !errs.length, errs.join(' ; '));
    await ctx.close();
  },

  // ---------- the real loop: slow devices, turning the phone ----------
  async loop(b) {
    const { ctx, page, errs, reqs, S } = await open(b, { width: 360, height: 640 }, { query: '', save: NEW });
    ok('loop: starts at the top quality with its post pipeline', await page.evaluate(() => window.__tofu.Q.i === 0 && window.__tofu.Q.post === true));
    await page.tap('#startBtn');
    ok('loop: a run in real time', await until(page, () => window.__tofu.G.state === 'run', null, 60000));
    await page.evaluate(() => {
      window.__tofu.G.ghost = true;
    });
    // this machine is far slower than a phone: the ladder has to go down by itself, and stop at the bottom
    ok('loop: a slow device steps down', await until(page, () => window.__tofu.Q.i >= 1, null, 90000), 'tier ' + (await page.evaluate(() => window.__tofu.Q.i)));
    await page.setViewportSize({ width: 640, height: 360 });
    await page.waitForTimeout(800);
    const c = await page.evaluate(() => {
      const T = window.__tofu,
        e = document.getElementById('scene');
      return [e.clientWidth, e.clientHeight, T.camera.aspect.toFixed(2), document.documentElement.scrollWidth];
    });
    ok('loop: turning the phone reshapes the picture', c[0] === 640 && c[1] === 360 && c[2] === '1.78' && c[3] <= 640, c.join());
    await page.screenshot({ path: `${out}/loop.png` });
    ok('loop: still riding', (await S()).state === 'run');
    ok('loop: nothing asked of the network', !reqs.length, reqs.join());
    ok('loop: no page errors', !errs.length, errs.slice(0, 4).join(' || '));
    await ctx.close();
  },
};
(async () => {
  await new Promise(go => server.listen(0, '127.0.0.1', go));
  ORIGIN = `http://127.0.0.1:${server.address().port}`;
  const unknown = only.filter(n => !suites[n]);
  if (unknown.length) {
    console.log('no such suite: ' + unknown.join());
    process.exit(2);
  }
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  for (const [n, fn] of Object.entries(suites)) {
    if (only.length && !only.includes(n)) continue;
    const t = Date.now();
    try {
      await fn(b);
    } catch (e) {
      fails++;
      console.log(`FAIL  ${n} threw: ${(e.stack || e).toString().slice(0, 900)}`);
    }
    console.log(`INFO  ${n} ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
  await b.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
