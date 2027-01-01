// The first press decides whether there is sound. Safari lets sound begin only after a short, quiet tap; a long or a sliding press starts everything but the sound.
// Here the browser is just as strict, and a press made by the page itself does not count for it. Nothing in this file may use p.evaluate: that counts as a tap. node first.js [folder of a game]
const { chromium } = require('playwright'), L = require('./lib.js'), fs = require('fs'), wait = ms => new Promise(r => setTimeout(r, ms)), CASES = {
  'a short tap, coming back': { back: 1, go: ['tap'], want: { first: 'hub', heard: ['hey'] } },
  'a short tap, the very first visit': { go: ['tap'], want: { first: 'tale', heard: ['hey', 's1'] } },
  'a long press, then a short tap': { back: 1, go: ['long', 'tap'], want: { first: 'title', heard: ['hey'] } },
  'a long press on the very first visit, then a short tap': { go: ['long', 'tap'], want: { first: 'title', heard: ['hey', 's1'] } },
  'a long press where the browser claims a tap that was none, then a short tap': { back: 1, claims: 1, go: ['long', 'tap'], want: { first: 'title', heard: ['hey'] } },
  'a short tap with headphones that need 0.6 s': { back: 1, late: 600, go: ['tap'], want: { first: 'hub', heard: ['hey'] } },
  'only long presses, and a short tap somewhere later': { go: ['long', 'long', 'tap later'], want: { first: 'title', second: 'tale', heard: ['s'] } },
  'a long press in the app, where sound needs no tap': { app: 1, go: ['long'], want: { first: 'tale', heard: ['hey', 's1'] } },
};
(async () => {
  const base = await L.serve(process.argv[2]); let bad = 0; fs.mkdirSync('out', { recursive: true });
  await Promise.all(Object.entries(CASES).map(async ([name, K], i) => {
    await wait(i * 400); const b = await chromium.launch({ args: [...L.ARGS, '--autoplay-policy=' + (K.app ? 'no-user-gesture-required' : 'document-user-activation-required')] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(), wrong = [], said = []; p.on('pageerror', e => wrong.push('error: ' + e.message));
    await p.addInitScript(L.EARS); await p.addInitScript(([save, app, claims, late]) => {
      if (save) localStorage.setItem('doodle-park-v1', save); if (app) window.phone = { saved: save || null, loud: true, keep() { }, buzz() { }, meet() { }, front() { } };
      if (claims) Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true, isActive: false } }); if (late) { const r = AudioContext.prototype.resume; AudioContext.prototype.resume = function () { return new Promise(f => setTimeout(f, late)).then(() => r.call(this)); }; }
    }, [K.back ? JSON.stringify(L.save({ stars: { sun: 2, zebra: 2 }, s: { sound: true, moods: [[new Date().toDateString(), 'md_happy']] } })) : '', !!K.app, !!K.claims, K.late || 0]);
    await p.goto(base + '#test'); const cdp = await c.newCDPSession(p), ev = async e => { const r = await cdp.send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: false }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const until = async (e, s = 40) => { for (let n = 0; n < s * 10; n++) { if (await ev(`!!(${e})`)) return true; await wait(100); } return false; }, shot = async n => fs.writeFileSync(`out/first_${i}_${n}.png`, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')), START = `document.querySelector('#title [data-a=start]')`;
    await until(`window.game && document.querySelector('#title.on')`); await wait(1200); const look = () => ev(`({ mode: game.mode, sound: window.CTX?.state || 'none', tap: navigator.userActivation.hasBeenActive, hand: document.querySelector('#hand').classList.contains('on'), heard: HEARD.filter(h => h[1] === 'running').map(h => h[0]), lost: HEARD.filter(h => h[1] !== 'running').map(h => h[0]), waiting: BURST.length })`), at = [];
    for (const g of K.go) {
      if (g === 'long') await ev(`(async () => { const b = ${START}, r = b.getBoundingClientRect(), o = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; b.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 })); await new Promise(f => setTimeout(f, 1500)); b.dispatchEvent(new PointerEvent('pointerup', o)); })()`);
      else { if (g === 'tap later') await wait(9000); const [x, y] = g === 'tap' ? await ev(`(() => { const r = ${START}.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`) : [60, 60]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wait(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      await wait(1400); const s = await look(); at.push(s); said.push(`${g}: ${s.mode}, sound ${s.sound}${s.hand ? ', the hand points' : ''}`); await shot(at.length);
    }
    await wait(9000); const end = await look(); said.push(`9 s later: ${end.mode}, sound ${end.sound}, heard ${end.heard.join(' ') || 'nothing'}${end.lost.length ? ', said into silence ' + end.lost.join(' ') : ''}, ${end.waiting} effects had piled up`);
    const now = k => at[k]?.mode === 'x' ? 'hub' : at[k]?.mode, W = K.want; if (W.first === 'title' ? now(0) !== 'title' || !at[0].hand : now(0) === 'title') wrong.push(`after the first press: ${now(0)}, hand ${at[0].hand}`); if (W.second && now(1) === 'title') wrong.push('two presses did not start it'); for (const k of W.heard) if (!end.heard.some(h => h === k || h === k + '_2' || (k === 's' && /^s\d/.test(h)))) wrong.push('never heard: ' + k); if (end.sound !== 'running') wrong.push('no sound at the end'); if (end.waiting > 4) wrong.push(end.waiting + ' effects go off at once'); if (end.lost.length) wrong.push('words said into silence');
    if (wrong.length) bad++; console.log(wrong.length ? 'BAD ' : 'ok  ', name + '\n       ' + said.join('\n       ') + (wrong.length ? '\n       -> ' + wrong.join('; ') : '')); await b.close();
  })); console.log(bad, 'bad'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
