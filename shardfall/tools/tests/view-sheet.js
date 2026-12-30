#!/usr/bin/env node
'use strict';
/**
 * Contact sheets of the first-person view (needs Playwright with Chromium).
 *   node tools/tests/view-sheet.js <out folder> [set] [weapon ids, comma separated]
 *         ... try <weapon id> '[[x, y, z, pitch, yaw, roll], ...]'     compare places at the hip
 *         ... whole <ids>     the weapon in the hands from six sides
 *         ... film <weapon id> <scene> <from> <to> [<hand> <yaw> <pitch> <distance>]     twelve pictures of a movement (scenes: view-page.js),
 *                             from the eye or from a camera that looks at hand 0 (left) or 1
 *   sets: hold (hip, aim, sprint ...), grip (both hands from outside), reload (8 phases), act (draw, shot, blows), belt, move, all
 * Real files are used when they are there (see view-files.js), stand-ins fill the gaps.
 */
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'); }

const root = path.join(__dirname, '..', '..'), out = path.resolve(process.argv[2] || '/tmp/view-sheets'), set = process.argv[3] || 'all';
const D = require(path.join(root, 'minigame/js/data')), V = require(path.join(root, 'minigame/js/viewposes'));
const ids = process.argv[4] ? process.argv[4].split(',') : Object.keys(V.ARMS);
fs.mkdirSync(out, { recursive: true });

const Files = require('./view-files'), list = Files.models, hands = Files.hands;

(async () => {
  const bundle = path.join(out, 'view-page.bundle.js');
  execFileSync(process.execPath, [path.join(root, 'tools/build-preview.js'), path.join(__dirname, 'view-page.js'), bundle], { stdio: 'ignore' });
  const files = [], serve = f => '/f/' + (files.push(f) - 1);
  const urls = { models: list.map(serve), skins: {} };
  for (const k in hands) if (hands[k]) urls.skins[k] = serve(hands[k]);
  const srv = http.createServer((q, s) => {
    const m = /^\/f\/(\d+)/.exec(q.url);
    if (q.url === '/') { s.writeHead(200, { 'Content-Type': 'text/html' }); s.end('<!doctype html><body style="margin:0;background:#222"><script src="/b.js"></script>'); return; }
    fs.readFile(m ? files[+m[1]] : bundle, (e, b) => { s.writeHead(e ? 404 : 200, { 'Content-Type': m ? 'application/octet-stream' : 'text/javascript' }); s.end(b); });
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const br = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await br.newPage({ viewport: { width: 900, height: 420 }, deviceScaleFactor: 1 });
  pg.on('pageerror', e => console.log('PAGE ERROR', e.message)); pg.on('console', m => { if (m.type() === 'error') console.log('console', m.text()); });
  await pg.goto('http://127.0.0.1:' + srv.address().port + '/');
  console.log('real:', (await pg.evaluate(u => window.__view.start(u), urls)).join(' ') || 'none');

  const shot = async (name, cells, opt) => {
    const t = Date.now(), d = await pg.evaluate(a => window.__view.sheet(a[0], a[1]), [cells, opt]);
    const f = path.join(out, name + '.jpg');
    fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
    console.log(f, Date.now() - t + ' ms');
  };
  const gun = id => D.WEAPONS[id].kind !== 'melee', on = s => set === s || set === 'all';
  const eight = T => [0.04, 0.14, 0.27, 0.4, 0.54, 0.68, 0.82, 0.97].map(k => +(k * T).toFixed(3));
  if (set === 'film') {
    const [a, b, at, yaw, pitch, d] = process.argv.slice(6).map(Number);
    await shot('film_' + ids[0], { id: ids[0], scene: process.argv[5], orbit: d ? { at, yaw, pitch, d } : null, times: Array.from({ length: 12 }, (_, i) => +(a + (b - a) * i / 11).toFixed(3)) }, { cols: 3, scale: 0.75 });
  }
  if (set === 'try') await shot('try_' + ids[0], JSON.parse(process.argv[5]).map(hip => ({ id: ids[0], times: [0], hip, label: hip.join(' ') })), { cols: 2, scale: 1 });
  if (on('hold')) {
    await shot('hip', ids.map(id => ({ id, times: [0] })), { cols: 3, scale: 0.75 });
    await shot('aim', ids.filter(gun).map(id => ({ id, scene: 'aim', times: [0.8] })), { cols: 3, scale: 0.75 });
    await shot('sprint', ids.map(id => ({ id, scene: 'sprint', times: [1.1] })), { cols: 3, scale: 0.75 });
  }
  if (set === 'whole') for (const id of ids) await shot('whole_' + id, [[90, 4], [-90, 4], [30, 35], [180, 5], [90, 89], [90, -60]].map(a => ({ id, times: [0], label: id + ' yaw ' + a[0] + ' pitch ' + a[1], orbit: { at: 1, yaw: a[0], pitch: a[1], d: 1.25, ahead: 0.2 } })), { cols: 3, w: 640, h: 420, scale: 1 });
  if (on('grip')) for (const id of ids) await shot('grip_' + id, [].concat(...[1, 0].filter(at => at || V.ARMS[id].L).map(at => [[95, 5], [10, 40], [-80, 10], [180, 10], [60, -50]].map(a => (
    { id, times: [0], label: id + (at ? ' right' : ' left') + ' yaw ' + a[0], orbit: { at, yaw: a[0], pitch: a[1], d: 0.42 } })))), { cols: 5, w: 480, h: 420, scale: 0.8 });
  if (on('reload')) for (const id of ids.filter(gun)) await shot('reload_' + id, { id, scene: 'reload', times: eight(D.WEAPONS[id].reload) }, { cols: 2, scale: 1 });
  if (on('act')) for (const id of ids) {
    await shot('draw_' + id, { id, scene: 'draw', times: [1.03, 1.08, 1.12, 1.17, 1.22, 1.28, 1.36, 1.5] }, { cols: 2, scale: 1 });
    if (gun(id)) await shot('shot_' + id, { id, scene: 'shot', times: [0, 0.034, 0.067, 0.1, 0.15, 0.22, 0.32, 0.5] }, { cols: 2, scale: 1 });
    else {
      const T = D.WEAPONS[id].rate;
      await shot('blow_' + id, { id, scene: 'melee', times: [0.03, 0.07, 0.11, 0.15, 0.2, 0.3, 0.45, 0.65].map(k => +(k * T / 0.62).toFixed(3)) }, { cols: 2, scale: 1 });
      await shot('blow2_' + id, { id, scene: 'melee', times: [0.03, 0.07, 0.11, 0.15, 0.2, 0.3, 0.45, 0.65].map(k => +(T + 0.02 + k * T / 0.62).toFixed(3)) }, { cols: 2, scale: 1 });
      if (V.ARMS[id].guard) await shot('guard_' + id, { id, scene: 'guard', times: [0.03, 0.08, 0.12, 0.2, 0.3, 0.4, 0.5, 0.7] }, { cols: 2, scale: 1 });
    }
  }
  if (on('belt')) for (const u of ['frag', 'stun', 'medi', 'dash']) {
    const T = u === 'medi' ? 1.5 : 0.8;
    await shot('belt_' + u, { id: ids[0], scene: 'util', util: u, label: u, times: [0.04, 0.12, 0.2, 0.3, 0.42, 0.56, 0.72, 0.95].map(k => +(k * T).toFixed(3)) }, { cols: 2, scale: 1 });
  }
  if (on('move')) for (const id of ids) await shot('move_' + id, [
    { id, scene: 'run', times: [1.0] }, { id, scene: 'strafe', times: [0.5] }, { id, scene: 'crouch', times: [0.6] }, { id, scene: 'slide', times: [0.5] },
    { id, scene: 'jump', times: [0.08, 0.35, 0.78] }, { id, scene: 'climb', times: [0.12, 0.25, 0.4] }, { id, scene: 'wall', times: [0.6] }, { id, scene: 'turn', times: [0.3] }], { cols: 3, scale: 0.75 });
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
