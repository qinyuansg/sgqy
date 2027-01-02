// Keeps the website copy on the phone, so it opens at once and without internet.
// tools/site.mjs fills in the version and the list of files. Records are not handled here.
const VERSION = 'padauk-46acfcdbed';
const FILES = [
 ["app.webmanifest", "UjgfWwWHL9uAiQLFg7PSALgbkQO6dyNPV6FYd9JXG7s="],
 ["css/app.css", "0kPYxybK90llCOgNO0UdmV213HMwrUs3LSK2uUcDJZY="],
 ["household.js", "mKc+esS+xDzXObPbEin8/pqdOP7V3mZnS07THz+LTtY="],
 ["icons/180.png", "ifwUAFc6Vwic43x/q7D1rrshmR2oaPmzuyQ20IT/krg="],
 ["icons/192.png", "QXGR56otiv7lE9NoFdvEOsZmxes57deQdQXDhg95pIs="],
 ["icons/512.png", "ZeU/6JUlzw2JiUhyzqCdynT3ncx64U5DSz0BTGcW5yE="],
 ["./", "HDvpRjCkfrWgV5gfiXNt40FSXqOWSUrcI+M4bzY2UNI="],
 ["js/art.js", "nCX3Ae/+EKynjv6dDOaNFLdeq3l+PdJkMvfZuILO7vg="],
 ["js/data/child.js", "qR0vME5dwUIq0KsoCnvm7kvd6O2vmIUCbNcZ3K76aH0="],
 ["js/data/icons.js", "tzPnq+wrhPOLoJB3VSw4fUe10uV5Z2WL5omDyeTUgPI="],
 ["js/data/phrases.js", "EliA78s0Iq7j2cTZM3q96q5VbET0pETZ7Hldew6KXEY="],
 ["js/data/tasks.js", "+CtPJaaXW5KidK1aG0gjeelOS+G9k0rzq4uhpAOewO4="],
 ["js/data/words.js", "AJr6hd0vz+c8fN6r+3uu62qck6UI2DXzZY8CAJirMpw="],
 ["js/data/year2027.js", "3y0qeWr63pBX+EOuNp8w5kMstE671/ItmpXaM7PbJ7c="],
 ["js/dates.js", "4+Q/MzH4KOpA92u6aPzD7aXjGcHkp0Njx1DIvvevO0A="],
 ["js/demo.js", "L+zojAgfxZhkqEApLQAgRtEu0EoLBXPe1v8MjR+KQqs="],
 ["js/dnd.js", "1cX716R9W74k0o4TDK6JprSewc4qFyugcG4iCvv9MMo="],
 ["js/door.js", "PP+kn4z5/jN78Adw6x7+q8Eg92wC29rxA5FT7g0odEs="],
 ["js/family/home.js", "WwRvMeyd9C9Z7xn52BIY2WbL2K9+9IuWIsAAFCDRb8s="],
 ["js/family/insights.js", "gykRQmlh7DeLnMXyHl0NAHlHNox+CXSQw16UOe7kZiY="],
 ["js/family/link.js", "KPx5FBUfXeatMV7476ZFXAKmgJ+BBsZo07YXvqscP6Q="],
 ["js/family/plan.js", "x8tdj+Ywh5p1aElDVkhTRyrKUIuqxWd6T8xjEg2V4/8="],
 ["js/family/today.js", "IvJMzQrUmLS+UWA7FQwvohd0ElnoipG5KB+40KlTq+A="],
 ["js/helper/calendar.js", "dKAe2FfIaMES3eHQ6Gle5AG/gZYB1hdvNPk8Cl1J48o="],
 ["js/helper/child.js", "eEU8a7TRLxT44hRCdXKi+hWECUUBu3pLm4GVWQGPxIg="],
 ["js/helper/daylist.js", "CNXPCl4OVwGhSkpOs82qlEP8j/F1Xw4h+drzmEbLBag="],
 ["js/helper/job.js", "KAlvbupu6uJRa104SxAtpP9mosLUyTgeSdkH7m1V7Lw="],
 ["js/helper/me.js", "0IF/Hci/kEMkwvOn4zoIZrnB70XfUTi2oqTqeJuqayg="],
 ["js/helper/rest.js", "Ftb2vd4jdcNv1eTFoeAyZGVH3dPcuAtaqyKAEQ+O7iI="],
 ["js/helper/tell.js", "43fqPJx8bZA0/RrSPswVgjny7551qfQ+yyztIpZVyv8="],
 ["js/helper/today.js", "c5U3/78DLBMuP51+H+okOFRDhigOMgo3Xdz3dbIJgEY="],
 ["js/insights.js", "xnPJZLxDImtB0qhvxH6/x6n/IMdl0+HYW1Armn9hp/w="],
 ["js/lib/fflate.module.js", "HJeDFYC/SUacDcAhDiNF1OROeJBsVrdPuL6XKdPucdM="],
 ["js/lib/h.js", "f01Sl9vQOl01hbFeO/ouZTLztSloRzzb4t5S2UKjkDU="],
 ["js/lib/hooks.module.js", "dsKGeSw9UWomV1hzDFD5VWwvGkFOedjE5lKjv7R0/Ic="],
 ["js/lib/htm.module.js", "n3rrNby5cRfFLKhDgzDs0jOSl9dbqLvETjOryqJrIf4="],
 ["js/lib/preact.module.js", "a5bdt6f72w62KvpqytW8fCv+liszJ2mzad21MwvJ7iA="],
 ["js/lock.js", "xCshdwdoa321/OWCJ/NxCNmbdB0ypdApEWM9OmRPZtY="],
 ["js/main.js", "r+Vfl2bRRk+ZR9i45jf2ca6HIvStBEC0ht4zNXOC1Ng="],
 ["js/plan.js", "Z+SFkw/7w7l94MSSeodJoZ+hIcRhPmhTggvHl71BPnU="],
 ["js/shell.js", "jxw2Bupltwxas2Zs9BBqH7b9nXl6FTQhA/cA4Qi0Z4c="],
 ["js/store.js", "rhmko09Uhq9nFmfztODO/QGgRMLD7I+x17kFQKeXNZw="],
 ["js/ui.js", "aCexC9x75z89Y9UBgcijhBv5Wv9iJt7s7pNZnoMvjy4="],
 ["js/vault.js", "lhshH4QZREqzm9X4VGloyNyN6Z5zWo42nAqmBORdM6s="]
]; // [address, sha-256]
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
