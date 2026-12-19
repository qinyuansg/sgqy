/* Hannah — The Little Wonder · offline support.
   Everything the game needs is a handful of small files; they are cached on first visit so the
   game keeps working with no connection. Nothing is ever sent anywhere. */
var VERSION = 'hannah-v3';
var FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/hannah.css',
  'js/snd/voice-zh.js', 'js/snd/voice-en.js', 'js/snd/sfx.js', 'js/snd/inst.js',
  'js/util.js', 'js/name.js', 'js/engine.js', 'js/art.js', 'js/audio.js', 'js/hannah.js', 'js/creatures.js', 'js/ui.js', 'js/world.js',
  'js/opening.js', 'js/map.js', 'js/garden.js', 'js/sky.js', 'js/forest.js', 'js/ocean.js', 'js/moon.js', 'js/home.js',
  'js/bloom.js', 'js/book.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k !== VERSION && k.indexOf('hannah-') === 0 ? caches.delete(k) : null; }));
  }).then(function () { return self.clients.claim(); }));
});
// cached copy first (instant, offline), refreshed quietly in the background when online
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req.url.split('?')[0], res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
