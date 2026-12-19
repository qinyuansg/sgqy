/* Hannah — The Little Wonder · boot */
(function () {
  'use strict';
  var H = window.H, G = H.G;
  function start() {
    G.init();
    H.UI.bindPanel();
    var first = G.params.scene && G.scenes[G.params.scene] ? G.params.scene : 'opening';
    G.goto(first, first === 'opening' ? {} : { debug: true });
    if (G.params.snd !== '0') H.A.loadPacks();          // recorded voice, effects and instruments (?snd=0 keeps it all synthesised)
    // offline play after the first visit (not available inside some embedded viewers — that is fine)
    try {
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window.self) {
        navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ });
      }
    } catch (e) { /* optional */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // handy for testing
  window.__hanna = H;
})();
