// Renders the app icons from the game's own Hannah artwork (so the icon is always the real character).
// usage: node tools/make_icons.js      (needs Playwright; only for development, never at runtime)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  fs.readFile(path.join(ROOT, u === '/' ? 'index.html' : u), (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(u)] || 'text/html' }); res.end(d);
  });
});
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:' + srv.address().port + '/?q=1');
  await p.waitForTimeout(800);
  const draw = (size, zoom, round) => {
    const H = window.H, U = H.U, Art = H.Art;
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d');
    if (round) { c.beginPath(); const r = size * .225; c.moveTo(r, 0); c.arcTo(size, 0, size, size, r); c.arcTo(size, size, 0, size, r); c.arcTo(0, size, 0, 0, r); c.arcTo(0, 0, size, 0, r); c.closePath(); c.clip(); }
    const g = c.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#BFE8FF'); g.addColorStop(.55, '#FFE1EF'); g.addColorStop(1, '#FFF1D2');
    c.fillStyle = g; c.fillRect(0, 0, size, size);
    c.save(); c.scale(size / 100, size / 100);
    Art.rainbow(c, 50, 86, 52, 15, Math.PI, Math.PI * 2, .9);
    Art.putGlow(c, '#FFF6D8', 50, 52, 46, .8, false);
    c.restore();
    // Hannah, big and close
    const P = size * zoom;
    const h = new H.Hannah();
    h.fidget = false; h.shadow = false; h.dim = 1;
    h.update(.016); h.snap();
    h.sp.smile.v = 1; h.sp.eLA.v = .5; h.sp.eRA.v = .55;
    h.s = P / 236; h.x = size / 2 + 2 * h.s; h.y = size * .56 + 146 * h.s;
    h.joints();
    c.save(); h.draw(c); c.restore();
    return cv.toDataURL('image/png');
  };
  const out = [['icon-512.png', 512, 1.3, true], ['icon-192.png', 192, 1.3, true], ['icon-maskable-512.png', 512, 1.02, false], ['apple-touch-icon.png', 180, 1.25, false]];
  for (const [name, size, zoom, round] of out) {
    const url = await p.evaluate(`(${draw.toString()})(${size}, ${zoom}, ${round})`);
    fs.writeFileSync(path.join(ROOT, 'icons', name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote icons/' + name);
  }
  await b.close(); srv.close();
})();
