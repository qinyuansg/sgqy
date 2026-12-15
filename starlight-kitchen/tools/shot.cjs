/* Dev tool: screenshot a page of the game in headless Chromium.
   node tools/shot.cjs <path#hash> <out.png> [width] [height] [dpr] [tier] [js-to-run-before-shot]
   Serves this folder over http so fetch() and textures work. Prints console errors. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.SK_ROOT || path.join(__dirname, '..'));        // SK_ROOT: test another copy of the game (an older build, the published files)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.css': 'text/css' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end('not found'); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}
module.exports = { serve, root };
if (require.main === module) (async () => {
  const [, , page = 'dev/gallery.html', out = 'shot.png', w = 1280, h = 800, dpr = 1, tier = 2, js = ''] = process.argv;
  const s = await serve(), port = s.address().port;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
  const p = await ctx.newPage();
  await p.addInitScript(t => { window.__SK_TIER = t; window.__SK_SHOT = true; }, +tier);
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  p.on('pageerror', e => console.log('[pageerror]', String(e.stack || e).slice(0, 600)));
  const t0 = Date.now();
  await p.goto(`http://127.0.0.1:${port}/${page}`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 90000 }).catch(() => console.log('[timeout] page never set __ready'));
  if (js) console.log('js ->', JSON.stringify(await p.evaluate(js)));
  await p.waitForTimeout(400);
  await p.screenshot({ path: out });
  console.log(`saved ${out} (${w}x${h}@${dpr}, tier ${tier}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await b.close(); s.close();
})();
