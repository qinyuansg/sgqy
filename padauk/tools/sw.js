// Keeps the website copy on the phone, so it opens at once and without internet.
// tools/site.mjs fills in the version and the list of files. Records are not handled here.
const VERSION = 'padauk-%VERSION%';
const FILES = %FILES%; // [address, sha-256]
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// every file has to match its fingerprint: a half-updated site is never stored
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION)
  .then((c) => c.addAll(FILES.map(([f, h]) => new Request(f, { cache: 'reload', integrity: `sha256-${h}` }))))
  .then(() => self.skipWaiting(), (no) => caches.delete(VERSION).then(() => { throw no; }))));

self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((all) => Promise.all(all.filter((k) => k.startsWith('padauk-') && k !== VERSION && k !== 'padauk-fonts').map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (FONTS.includes(u.origin)) {
    e.respondWith(caches.open('padauk-fonts').then(async (c) => {
      const old = await c.match(e.request);
      if (old) return old;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
  } else if (u.href.startsWith(self.registration.scope)) {
    const f = e.request.mode === 'navigate' ? './' : u.href;
    e.respondWith(caches.match(f, { cacheName: VERSION }).then((r) => r || fetch(e.request)));
  }
});
