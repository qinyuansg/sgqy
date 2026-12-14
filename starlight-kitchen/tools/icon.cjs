/* Draws the app icon: Bobo in his chef hat on the night sky, rendered from the game's own model.
   node tools/icon.cjs        writes assets/icon/icon-512.png, icon-192.png and icon-180.png */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { serve, root } = require('./shot.cjs');
(async () => {
  const s = await serve(), port = s.address().port, b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 })).newPage();
  await p.addInitScript(() => { window.__SK_TIER = 1; window.__SK_SAVE = { hat: 'chef', pot: 'red', limit: 0 }; try { localStorage.clear(); } catch (e) {} });
  await p.goto(`http://127.0.0.1:${port}/index.html`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
  const icons = await p.evaluate(async () => {
    const g = window.__game, B = g.ST.bobo;
    B.reset(); B.face('happy'); B.root.position.set(0, 0, 0); B.root.rotation.set(0, 0, 0); B.yaw = B.tyaw = 0; B.armR = .9; B.waveR = .5;
    for (let i = 0; i < 40; i++) B.update(1 / 60, i / 60);
    const url = g.thumb('icon', () => B.root, { size: 1024, yaw: .32, pitch: .1, zoom: 1 });
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const draw = px => {
      const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
      const sky = x.createLinearGradient(0, 0, 0, px); sky.addColorStop(0, '#2a1f7a'); sky.addColorStop(.6, '#5b3aa8'); sky.addColorStop(1, '#f08a5d');
      x.fillStyle = sky; x.fillRect(0, 0, px, px);
      const glow = x.createRadialGradient(px * .5, px * .62, px * .05, px * .5, px * .62, px * .62); glow.addColorStop(0, '#ffe9a399'); glow.addColorStop(1, '#ffe9a300');
      x.fillStyle = glow; x.fillRect(0, 0, px, px);
      const star = (cx, cy, r, col) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fillStyle = col; x.fill(); };
      star(px * .17, px * .2, px * .07, '#ffd23f'); star(px * .86, px * .16, px * .045, '#fff3c4'); star(px * .9, px * .44, px * .03, '#ffd23f'); star(px * .1, px * .5, px * .028, '#fff3c4');
      const k = px * .98; x.drawImage(img, (px - k) / 2, px * .06, k, k);
      return c.toDataURL('image/png');
    };
    return { 512: draw(512), 192: draw(192), 180: draw(180) };
  });
  fs.mkdirSync(path.join(root, 'assets/icon'), { recursive: true });
  for (const [px, url] of Object.entries(icons)) { const f = path.join(root, `assets/icon/icon-${px}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', f, fs.statSync(f).size); }
  await b.close(); s.close();
})();
