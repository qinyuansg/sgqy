// The page inside the iPhone app. `saved.js` comes first: the app answers it with the stored progress. This file is the only place where
// the page and the app talk to each other; the game itself asks for `window.phone` and does without it in a browser.
(() => {
  const port = window.webkit?.messageHandlers?.phone, tell = (what, more) => port?.postMessage({ do: what, ...more });
  let away = () => { }, back = () => { }, gone = false, touched = 0;
  window.phone = {
    saved: window.saved ?? null,                                   // the stored progress as text, null on the very first day
    loud: true,                                                    // sound may begin by itself; a browser waits for a tap
    keep: text => tell('keep', { text }),
    buzz: how => tell('buzz', { how }),                            // soft · bump · yes
    meet(a, b) { away = a; back = b; tell('ready'); if (gone) away(); },
    /** Called by the app: something else is in front of the game, or the game is in front again. */
    front(yes) { if (gone === !yes) return; gone = !yes; yes ? back() : away(); },
  };
  // Two fingers never enlarge the page, and a text field does not either.
  document.querySelector('meta[name=viewport]').content += ',maximum-scale=1,user-scalable=no';
  // The screen stays bright while a child plays, also during a story without a touch; the app lets it sleep three minutes after the last one.
  addEventListener('pointerdown', () => { const t = performance.now(); if (!touched || t - touched > 9000) { touched = t; tell('awake'); } }, { capture: true, passive: true });
})();
