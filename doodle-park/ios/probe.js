// Test builds of the iPhone app only (Probe.swift puts it into the page before anything else). It changes nothing in the game. It says what is
// on the screen, where a finger would go next, whether anything is really heard, and every error. DoodleParkUITests answers with real touches.
(() => {
  const errors = [], events = [], sent = {}, fingers = { down: 0, up: 0, taken: 0, click: 0, long: 0 }, T0 = performance.now(), at = () => ((performance.now() - T0) / 1000).toFixed(1) + ' s ', dark = () => !!window.game?.R?.getContext().isContextLost();
  // While the system has taken the graphics away, what the page says about it is a remark and not an error.
  const oops = t => { const L = dark() ? events : errors; if (L.length < 30) L.push(at() + String(t).slice(0, 300)); }; let ready = 0, ear = null, loud = 0, hush = 0, frames = 0;
  addEventListener('error', e => oops(e.message || 'did not load: ' + (e.target.src || e.target.href)), true); addEventListener('unhandledrejection', e => oops('promise: ' + (e.reason?.message || e.reason)));
  for (const k of ['error', 'warn']) { const f = console[k]; console[k] = (...a) => { oops(k + ': ' + a.map(String).join(' ')); f.apply(console, a); }; }
  let came = 0; for (const [t, k] of [['pointerdown', 'down'], ['pointerup', 'up'], ['pointercancel', 'taken']]) addEventListener(t, e => { fingers[k]++; if (k === 'down') came = e.timeStamp; else fingers.long = Math.round(e.timeStamp - came); }, { capture: true, passive: true }); addEventListener('click', e => { if (e.isTrusted) fingers.click++; }, true);
  // The app keeps this diary, because a page that starts again knows nothing of the one before.
  const diary = t => { events.push(at() + t); window.webkit?.messageHandlers?.phone?.postMessage({ do: 'note', text: t }); }; diary('a page begins'); addEventListener('pagehide', () => diary('the page leaves'));
  for (const [t, w] of [['webglcontextlost', 'graphics lost'], ['webglcontextrestored', 'graphics back']]) addEventListener(t, () => diary(`${w}, ${window.game?.mode || 'loading'}, tier ${window.game?.save.tier}`), true);
  // Small pictures: faces on the page, road signs, the pages of the book, a child's own drawing. The system empties them together with the graphics, and the game has to draw them again.
  const small = { n: 0, empty: 0, gone: 0, left: -1, times: 0 }, count = () => {
    const g = window.game, L = new Set([...document.querySelectorAll('canvas'), g?.PAINT?.canvas]); for (const s of [g?.hub?.scene, g?.stage?.scene]) s?.traverse(m => { for (const q of [m.material].flat()) L.add(q?.map?.image); }); const A = [...L].filter(c => c instanceof HTMLCanvasElement && c.width && c.id !== 'c' && c.id !== 'wipe');
    small.n = A.length; return small.empty = A.filter(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return false; return true; }).length;
  };
  setInterval(() => { if (window.game && !dark() && small.left) count(); }, 10000); addEventListener('webglcontextrestored', () => { small.gone = count(); small.left = -1; diary(`${small.gone} of ${small.n} small pictures are empty`); setTimeout(() => { small.left = count(); small.times++; diary(`a moment later ${small.left} of ${small.n}`); }, 1500); }, true);
  const get = window.fetch; window.fetch = (...a) => get(...a).then(r => { if (!r.ok) oops(r.status + ' ' + a[0]); return r; }, e => { oops('fetch ' + a[0] + ' ' + e.message); throw e; });
  addEventListener('DOMContentLoaded', () => { const p = window.phone; for (const k of ['keep', 'buzz']) { const f = p[k]; p[k] = a => { const n = k === 'buzz' ? 'buzz ' + a : k; sent[n] = (sent[n] || 0) + 1; return f(a); }; } const m = p.front; p.front = y => { const n = y ? 'front' : 'behind'; sent[n] = (sent[n] || 0) + 1; m(y); }; });
  // Loudness of everything together, at the last stage before the loudspeaker.
  setInterval(() => { const b = window.game?.A.buses(); if (!b) return; if (!ear) { ear = b.C.createAnalyser(); ear.fftSize = 2048; b.out.connect(ear); } const d = new Float32Array(2048); ear.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); loud = Math.max(m, loud * .8); if (m < .0005) hush += .1; else hush = 0; }, 100);
  (function count() { frames++; requestAnimationFrame(count); })();
  const said = []; new MutationObserver(() => { const c = document.querySelector('#tale.on .cap')?.textContent; if (c && said.at(-1) !== c) said.push(c); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  const box = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, seen = e => { const [x, y, w, h] = box(e); if (w < 2 || getComputedStyle(e).visibility === 'hidden') return false; const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
  /** Where a finger would go next in a ride: the lane a careful child would choose, the right door, or wherever the hand on the screen points. */
  function next(r) {
    const W = innerWidth, H = innerHeight, hand = document.querySelector('#hand.on'), plan = document.querySelector('#arrows.on') && document.querySelector('#plan .now use')?.getAttribute('href').slice(3);
    if (plan) return box(document.querySelector(`#arrows [data-a=${plan}]`)).slice(0, 2); if (r.state === 'gate' && r.g && r.onTap) { const d = r.g.right; return d && r.screen(d.g.position.clone().setY(1.6)); }
    if (hand && r.state !== 'ride') { const m = getComputedStyle(hand).transform.match(/matrix\(([^)]*)\)/)?.[1].split(',').map(Number); return m && [m[4], m[5]]; }
    if (r.lesson) return r.lampT && r.lane !== r.lampL ? [(.17 + r.lampL * .33) * W, H * .72] : null; if (r.state !== 'ride') return null;
    const s = r.stars.filter(s => s.m - r.dist > .5).sort((a, b) => a.m - b.m)[0], bad = r.haz.L.filter(q => !q.gone && !q.done && q.m - r.dist < r.V * 2.6 && q.m > r.dist - 1).map(q => q.lane); let l = s ? s.lane : r.lane; if (bad.includes(l)) l = [0, 1, 2].filter(q => !bad.includes(q)).sort((a, b) => Math.abs(a - r.lane) - Math.abs(b - r.lane))[0] ?? l; return l === r.lane ? null : [(.17 + l * .33) * W, H * .72];
  }
  let pad = null; const safe = () => { if (!pad && document.body) { pad = document.createElement('i'); pad.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(pad); } const s = pad && getComputedStyle(pad); return s ? [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat) : []; };
  window.look = () => {
    const g = window.game, r = g?.ride, c = g?.A.buses()?.C, v = visualViewport; if (!ready && g?.mode === 'title') ready = +((performance.now() - T0) / 1000).toFixed(1); const n = r && !r.paused && next(r), p = g?.save.players[0];
    return JSON.stringify({
      ready, mode: g?.mode ?? 'load', busy: !!g?.busy, at: g?.hub?.i ?? -1, studio: g ? g.LEVELS.length : 0, size: [innerWidth, innerHeight, devicePixelRatio], safe: safe(), frames, view: [scrollX, scrollY, v.offsetTop, v.scale, v.height].map(Math.round), caption: document.querySelector('#tale.on .cap')?.textContent || '', said,
      ride: r ? { id: r.L.id, state: r.lesson ? 'lesson' : r.state, lane: r.lane, stars: r.n, hits: r.hits, fixes: r.fixes, paused: !!r.paused, t: +r.t.toFixed(1), next: n ? n.map(Math.round) : null } : null,
      panel: g?.UI.panelOn() ? document.querySelector('#pan h2')?.textContent || 'panel' : '', sound: { state: c?.state || 'none', t: +(c?.currentTime || 0).toFixed(2), kind: navigator.audioSession?.type || 'unknown', loud: +loud.toFixed(3), voice: +(g?.A.level() || 0).toFixed(3), quiet: +hush.toFixed(1), speaking: !!g?.A.speaking() },
      speed: g?.Q?.stats() ?? null, saved: p ? { name: p.name, stars: p.stars, pals: g.save.pals.length, story: g.save.story, log: g.save.log.length, first: window.phone?.saved == null } : null, sent, fingers, small, errors, events, dark: dark(), lost: events.filter(e => e.includes('graphics lost')).length, back: events.filter(e => e.includes('graphics back')).length, rides: window.rides, before: window.before || [],
      buttons: [...document.querySelectorAll('button,input')].filter(seen).map(b => { const [x, y, w, h] = box(b); return { t: b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30), a: b.dataset.a || b.dataset.hold || b.dataset.x || b.dataset.n || '', x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; }),
    });
  };
  // Plays by itself when the app was started with -play: title, then each ride up to its result, and on to the next.
  const lazy = false, wrong = false; let busy = false; window.lazy = lazy; window.wrong = wrong; Object.defineProperty(window, 'ride', { get: () => window.game?.ride, configurable: true });
  setInterval(async () => { const g = window.game; if (!g || busy || !window.rides?.length || g.busy) return; if (g.ride) { if (!g.ride.paused) window.bot(); return; } if (g.mode === 'title') { g.on.start(); return; } if (g.mode === 'tale') { g.on.skiptale(); return; } if (g.UI.panelOn()) { g.UI.closePanel(); return; }
    if (g.mode === 'res') { busy = true; await new Promise(r => setTimeout(r, 5200)); window.rides.shift(); window.bot.t = 0; if (g.mode === 'res') g.on.onward(); busy = false; return; } if (g.mode === 'hub') { const i = window.rides[0]; if (g.hub.i !== i) { g.hub.go(i, true); return; } busy = true; await new Promise(r => setTimeout(r, 2500)); g.on.play(); await new Promise(r => setTimeout(r, 600)); busy = false; } }, 380);
})();
