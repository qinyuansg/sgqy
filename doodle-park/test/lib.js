// Shared helpers: a small file server, a fresh page with an optional save, errors collected, time either real or stepped by the test.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.PAGE ? path.resolve(process.env.PAGE) : path.join(__dirname, '..'), ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', txt: 'text/plain' };
process.chdir(__dirname); fs.mkdirSync('out', { recursive: true }); exports.ARGS = ARGS; exports.TYPE = TYPE; exports.ROOT = ROOT; exports.BOT = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');
/** Serves the game on a free port, so that several tests can run at the same time. VOICE=folder tries another set of voice clips, PAGE=folder another copy of the whole game. */
let up; exports.serve = () => up ||= new Promise(ok => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; let f = path.join(ROOT, u); if (process.env.VOICE && u.includes('assets/voice/')) f = path.join(process.env.VOICE, path.basename(u)); else if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, e ? {} : { 'content-type': TYPE[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }); }).listen(0, () => { s.unref(); ok(`http://localhost:${s.address().port}/`); }); });
/** A saved game. The picture quality (tier, 0 the best to 4) begins one step better than what was saved, so tier: 5 holds it at the lowest, where a machine without a graphics card is quick. */
exports.save = (o = {}) => ({ v: 1, story: true, sound: false, players: [{ id: 'p1', face: 'zebra', name: '', stars: o.stars || {}, score: 0, best: {}, love: 0 }, { id: 'p2', face: 'teapot', name: '妈妈', stars: {}, score: 0, best: {}, love: 0 }], cur: 'p1', taught: o.taught === false ? {} : { lane: 1 }, ...o.s });
exports.open = async (o = {}) => {
  const base = await exports.serve(), b = o.browser || await chromium.launch({ args: ARGS }), c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference' }); const p = await c.newPage(), errs = [];
  p.on('console', m => { const t = m.text(); if (/GPU stall|GL Driver|willReadFrequently/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + t.slice(0, 500) + (/Failed to load/.test(t) ? ' ' + m.location().url : '')); }); p.on('pageerror', e => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').slice(0, 700)));
  if (o.save !== undefined) await p.addInitScript(s => { if (!sessionStorage.getItem('t')) { localStorage.setItem('doodle-park-v1', s); sessionStorage.setItem('t', 1); } }, JSON.stringify(o.save)); await p.goto(base + (o.page || '') + (o.hash ?? '#test')); return { b, c, p, errs, base };
};
/** Stepped time: the frame loop stands still and the test advances it. */
exports.step = (p, s, dt = 1 / 30) => p.evaluate(async ([s, dt]) => { const a = game.app; a.manual = true; a.blind = true; const n = Math.round(s / dt); for (let i = 0; i < n; i++) { if (i === n - 1) a.blind = false; game.frame(dt); await null; await null; if (i % 3 === 0) await new Promise(r => setTimeout(r)); } a.blind = false; }, [s, dt]);
/** In the page before everything else: every small canvas that is drawn on is known, but not kept alive. note2d() remembers what is on them, empty2d() empties them as a phone
 *  does when it takes the graphics away, look2d() tells which of them are still in use, and empty or different. Needs the browser with --js-flags=--expose-gc. */
exports.WATCH = () => {
  const all = [], get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const g = get.call(this, t, ...a); if (t === '2d' && g && !this.known) { this.known = all.push(new WeakRef(this)); this.from = new Error().stack.split('\n').slice(2, 4).map(l => l.match(/js\/(\w+)\.js/)?.[1]).filter(Boolean)[0] || '?'; } return g; };
  const px = c => get.call(c, '2d').getImageData(0, 0, c.width, c.height).data, mean = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; }, full = d => d.some((v, i) => i % 4 === 3 && v > 8);
  const alive = () => { gc(); return all.map(r => r.deref()).filter(c => c && c.id !== 'wipe' && c.width > 1); }, name = c => `${c.from} ${c.width}x${c.height}${document.contains(c) ? ' on the page' : ''}`;
  window.note2d = async () => { await new Promise(r => setTimeout(r, 30)); window.was = alive().map(c => ({ c, px: px(c) })).filter(q => full(q.px)); return was.length; };
  window.empty2d = () => { for (const c of alive()) get.call(c, '2d').putImageData(new ImageData(c.width, c.height), 0, 0); return was.filter(q => full(px(q.c))).length; };
  /** What had something on it before and is still in use: how many are empty now, or look different? A picture that was replaced is thrown away, and on a busy machine the collector needs a moment to find it; one that is in use never goes. */
  window.look2d = async () => {
    const W = was.map(q => ({ r: new WeakRef(q.c), px: q.px })); window.was = null; let s;
    const see = () => { const A = W.map(q => ({ c: q.r.deref(), px: q.px })).filter(q => q.c); return { n: A.length, empty: A.filter(q => !full(px(q.c))).map(q => name(q.c)), other: A.filter(q => full(px(q.c)) && mean(px(q.c), q.px) > 2.5).map(q => name(q.c) + ' ' + mean(px(q.c), q.px).toFixed(1)) }; };
    for (let i = 0; i < 10; i++) { await new Promise(r => setTimeout(r, i ? 250 : 60)); gc(); await new Promise(r => setTimeout(r)); s = { ...see(), looks: i + 1 }; if (!s.empty.length && !s.other.length) break; } return s;
  };
};
/** In the page before everything else: notes every sentence that is started (HEARD: its file, the state of the sound, the time in the ride) and every effect that has to wait because the sound is off (BURST). */
exports.EARS = () => {
  const tag = new WeakMap(), H = window.HEARD = [], B = window.BURST = [], ab = Response.prototype.arrayBuffer, P = BaseAudioContext.prototype, dec = P.decodeAudioData, cut = ArrayBuffer.prototype.slice, Q = AudioScheduledSourceNode.prototype, o = Q.start, S = AudioBufferSourceNode.prototype, st = S.start;
  Response.prototype.arrayBuffer = async function () { const a = await ab.call(this), m = /voice\/(\w+)\.mp3/.exec(this.url); if (m) tag.set(a, m[1]); return a; }; ArrayBuffer.prototype.slice = function (...a) { const r = cut.apply(this, a), k = tag.get(this); if (k) tag.set(r, k); return r; };
  P.decodeAudioData = function (a, y, n) { const k = tag.get(a); return dec.call(this, a, b => { if (k) tag.set(b, k); y?.(b); }, n); };
  S.start = function (...a) { const k = tag.get(this.buffer); window.CTX = this.context; if (k) H.push([k, this.context.state, window.game?.ride?.t ?? -1]); else if (this.context.state !== 'running' && !this.loop) B.push(1); return st.apply(this, a); };
  Q.start = function (...a) { if (this.context.state !== 'running' && !(this.frequency?.value < 5)) B.push(1); /* slower ones only let the wind swell */ return o.apply(this, a); };
};
