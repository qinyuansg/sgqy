// The family's records, kept in the family's own GitHub account.
//
// One secret gist holds a few small files. Every file is locked with a key that only the family link
// carries, so GitHub stores text it cannot read. Each phone writes its own file for each month: two
// phones never overwrite each other. A file is a list of fields with the time they were written, and
// the newest time wins. The phone keeps a copy too: the app opens at once, works without internet and
// sends later.
import { base, merge, clone, isObj } from './store.js';
import { deflateSync, inflateSync } from './lib/fflate.module.js';
import { aesKey, seal, unseal, toText, toBytes, random } from './lock.js';

const API = 'https://api.github.com/gists';
const ABOUT = `# Padauk family records

These files are the records of your Padauk planner. They are locked with a key that only your family link carries, so nobody can read them here.

If you delete this gist, the records are gone.
`;
const CUT = '\n'; // between the keys of a nested field
const FILE = /^([a-z0-9]{6})-(\d{4}-\d\d)$/; // phone, month
const enc = new TextEncoder();
const dec = new TextDecoder();
const monthOf = (t) => new Date(t).toISOString().slice(0, 7);
const phoneName = () => [...random(6)].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const same = (e) => `${e[0]} ${e[1]}`;

const pocket = (area) => ({
  get(k) { try { return JSON.parse(area().getItem('padauk:' + k)); } catch { return null; } },
  set(k, v) { try { area().setItem('padauk:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { area().removeItem('padauk:' + k); } catch { /* nothing to remove */ } },
});
/** What this phone keeps, and what it keeps only until the page is closed. */
export const phone = pocket(() => localStorage);
export const visit = pocket(() => sessionStorage);

/** { t: { a: 1, b: null } } becomes [['t\na', 1], ['t\nb', null]] */
function fields(part, at = '', out = []) {
  for (const k of Object.keys(part)) {
    const p = at ? at + CUT + k : k;
    if (isObj(part[k]) && Object.keys(part[k]).length) fields(part[k], p, out); else out.push([p, part[k]]);
  }
  return out;
}

/** One call to GitHub. null means "nothing new". Throws { status, wait } when it does not work out. */
async function call(ask, token, path, { method = 'GET', body, etag, last } = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 25000);
  try {
    const text = body && JSON.stringify(body);
    const go = (keepalive) => ask(API + path, {
      method, body: text, signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', ...(body && { 'Content-Type': 'application/json' }), ...(etag && { 'If-None-Match': etag }) },
    });
    const late = Boolean(last && text && text.length < 60000); // lets the last change leave while the page closes
    let res;
    try { res = await go(late); } catch (e) { if (!late || stop.signal.aborted) throw e; res = await go(false); } // not every browser can do that
    if (res.status === 304) return null;
    if (res.ok) return { g: res.status === 204 ? null : await res.json(), etag: res.headers.get('etag') || '' };
    const busy = res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(await res.text())));
    const until = Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
    throw Object.assign(new Error(`GitHub ${res.status}`), { status: res.status, wait: busy ? Math.min(3600000, Math.max(60000, until || 0)) : 0 });
  } finally { clearTimeout(timer); }
}

const net = (...a) => fetch(...a);
/** Makes the secret gist. Gives back what a family link has to carry: token, gist, key, and a name for this home. */
export async function createVault(token, ask = net, { key = random(16), home = phoneName(), files = {} } = {}) {
  const r = await call(ask, token, '', { method: 'POST', body: { description: 'Padauk family records (locked)', public: false, files: { 'about.md': { content: ABOUT }, ...files } } });
  return { t: token, g: r.g.id, k: toText(key), h: home };
}
/** Copies the records into a new gist with a new lock, so that an old link opens nothing any more. */
export async function moveVault(k, token, ask = net, keep = phone) {
  const old = await call(ask, token, '/' + k.g).catch((e) => { if (e.status !== 404) throw e; return null; });
  const all = old ? Object.fromEntries(Object.entries(old.g.files).map(([f, v]) => [f, v.content])) : keep.get(`vault:${k.g}`)?.files || {}; // the gist is gone: use this phone's copy
  const from = await aesKey(toBytes(k.k)); const key = random(16); const to = await aesKey(key); const files = {};
  for (const f of Object.keys(all)) if (FILE.test(f)) { const open = await unseal(from, toBytes(all[f]), f).catch(() => null); if (open) files[f] = { content: toText(await seal(to, open, f)) }; }
  return createVault(token, ask, { key, home: k.h, files });
}
export const dropVault = (k, token = k.t, ask = net) => call(ask, token, '/' + k.g, { method: 'DELETE' });

/** Live store on that gist. k is what createVault gave. */
export async function vaultStore(k, { ask = net, keep = phone, every = 10000, soon = 1200, now = Date.now } = {}) {
  const s = base('vault');
  const key = await aesKey(toBytes(k.k));
  const HERE = `vault:${k.g}`; const OUT = `${HERE}:out`;
  const names = keep === visit ? phone : keep; // one name for each phone, so there are never many files
  const me = names.get('phone') || phoneName();
  names.set('phone', me);

  const all = new Map();  // path -> Map(field -> [time, phone, value])
  const read = new Map(); // file -> the text we have taken in
  let snap = { etag: '', files: {}, at: 0 }; // what GitHub last told us
  let out = [];           // [time, path, fields] written here and not yet on GitHub
  let clock = 0; let tries = 0; let timer = 0; let busy = null; let closed = false; let peek = false;
  const hidden = () => globalThis.document?.hidden === true;

  const put = (path, field, t, who, v) => {
    clock = Math.max(clock, t);
    if (!all.has(path)) all.set(path, new Map());
    const m = all.get(path); const o = m.get(field);
    if (o && (o[0] > t || (o[0] === t && o[1] >= who))) return false;
    m.set(field, [t, who, v]);
    return true;
  };
  const build = (path) => {
    const doc = {};
    for (const [field, [, , v]] of [...all.get(path)].sort(([, a], [, b]) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))) {
      const keys = field.split(CUT); const end = keys.pop(); let x = doc;
      for (const q of keys) { if (!isObj(x[q])) x[q] = {}; x = x[q]; }
      if (!isObj(v)) x[end] = v; else if (!isObj(x[end])) x[end] = {};
    }
    s._put(path, doc);
  };
  /** This phone's own file for one month. */
  const mine = (month) => {
    const o = {};
    for (const [path, m] of all) for (const [field, [t, who, v]] of m) if (who === me && monthOf(t) === month) (o[path] = o[path] || {})[field] = [t, v];
    return o;
  };

  const queue = (list) => { out.push(...list); keep.set(OUT, [...(keep.get(OUT) || []), ...list]); };
  const unqueue = (list) => { const gone = new Set(list.map(same)); out = out.filter((e) => !gone.has(same(e))); keep.set(OUT, (keep.get(OUT) || []).filter((e) => !gone.has(same(e)))); };
  const redo = (e) => { let hit = false; for (const [f, v] of e[2]) if (put(e[1], f, e[0], me, v)) hit = true; return hit; };

  const take = async (files) => {
    const changed = new Set();
    for (const f of Object.keys(files)) {
      const name = FILE.exec(f);
      if (!name || read.get(f) === files[f]) continue;
      let data;
      try { data = JSON.parse(dec.decode(inflateSync(await unseal(key, toBytes(files[f]), f)))); } catch { continue; } // not one of ours
      if (closed) return false;
      read.set(f, files[f]);
      for (const path of Object.keys(data)) for (const field of Object.keys(data[path])) if (put(path, field, data[path][field][0], name[1], data[path][field][1])) changed.add(path);
      if (name[1] !== me) continue;
      // Two tabs on one phone share a file. What the other tab did not know goes out again.
      const own = mine(name[2]); const waits = new Set(out.map(same)); const lost = [];
      for (const path of Object.keys(own)) for (const field of Object.keys(own[path])) { const [t, v] = own[path][field]; if (!(data[path]?.[field]?.[0] >= t) && !waits.has(`${t} ${path}`)) lost.push([t, path, [[field, v]]]); }
      if (lost.length) queue(lost);
    }
    for (const p of changed) build(p);
    return changed.size > 0;
  };
  const accept = async (r) => {
    const files = {};
    for (const f of Object.keys(r.g.files || {})) if (FILE.test(f)) files[f] = r.g.files[f].content;
    const changed = await take(files);
    snap = { etag: r.etag, files, at: Math.max(Date.now(), snap.at + 1) }; keep.set(HERE, snap);
    return changed;
  };
  /** Another tab of this phone may have written or heard something. */
  const others = async () => {
    peek = false;
    const known = new Set(out.map(same)); const paths = new Set();
    for (const e of keep.get(OUT) || []) if (!known.has(same(e))) { out.push(e); if (redo(e)) paths.add(e[1]); }
    for (const p of paths) build(p);
    const there = keep.get(HERE);
    if (!there || there.at === snap.at) return paths.size > 0;
    snap = there;
    return (await take(there.files)) || paths.size > 0;
  };

  const push = async () => {
    const batch = out.slice(); const files = {};
    for (const month of new Set(batch.map((e) => monthOf(e[0])))) {
      const f = `${me}-${month}`;
      files[f] = toText(await seal(key, deflateSync(enc.encode(JSON.stringify(mine(month)))), f));
    }
    const r = await call(ask, k.t, '/' + k.g, { method: 'PATCH', last: hidden(), body: { files: Object.fromEntries(Object.entries(files).map(([f, content]) => [f, { content }])) } });
    for (const f of Object.keys(files)) read.set(f, files[f]);
    unqueue(batch);
    return accept(r);
  };
  const pull = async () => { const r = await call(ask, k.t, '/' + k.g, { etag: snap.etag }); return r ? accept(r) : false; };

  const words = (e) => {
    s.calm = ![401, 403, 404].includes(e.status) || e.wait > 0; // nothing to do but wait
    s.toHer = s.calm ? '' : 'Your changes are safe on this phone, but the family cannot see them now. Please ask them for the new link.';
    if (!s.calm) return 'This link does not work any more. Is there a new family link? Please open it. If not, put in a new key: Home, then Family link.';
    if (tries < 2) return '';
    const why = e.status ? 'GitHub is busy.' : 'No internet.';
    return out.length ? `${why} Your changes are safe.` : `${why} This is the last update.`;
  };
  const later = (ms) => { clearTimeout(timer); if (!closed && (!hidden() || out.length)) timer = setTimeout(sync, ms); };
  function sync() {
    if (busy || closed) return busy;
    const was = () => [s.ready, s.stale, s.error].join();
    const before = was();
    busy = (async () => {
      let next = every; let changed = false; let bad = null;
      try {
        if (peek) changed = await others();
        if (!out.length || !snap.at) changed = (await pull()) || changed; // read before the first write
        if (out.length) changed = (await push()) || changed;
        tries = 0; s.ready = true; s.stale = false; s.error = ''; s.toHer = ''; s.calm = false;
        if (out.length) next = soon;
      } catch (e) {
        bad = e; tries++;
        s.error = words(e); if (!s.ready) s.stale = true;
        next = e.wait || Math.min(60000, soon * 2 ** tries);
      }
      busy = null;
      if (closed) return bad;
      if (changed || was() !== before) s._emit();
      later(next);
      return bad;
    })();
    return busy;
  }

  s.patch = (path, part) => {
    const list = fields(clone(part));
    if (!list.length) return;
    clock = Math.max(now(), clock + 1);
    const e = [clock, path, list];
    redo(e);
    s._put(path, merge(s.get(path), clone(part)));
    queue([e]);
    s._emit();
    if (!busy) later(soon);
  };
  /** Sends everything now. Throws when it does not arrive. */
  s.flush = async () => { await busy; while (out.length && !closed) { const bad = await sync(); if (bad) throw bad; } };
  /** Looks for news now. */
  s.look = async () => { await busy; peek = true; return sync(); };
  s.waiting = () => out.length;
  /** Everything that was written on this phone, and the way to bring it into another store of the same home. */
  s.own = () => [...all].flatMap(([path, m]) => [...m].filter(([, e]) => e[1] === me).map(([field, [t, , v]]) => [t, path, [[field, v]]]));
  s.adopt = (list) => {
    const news = list.filter(redo);
    if (!news.length) return;
    for (const p of new Set(news.map((e) => e[1]))) build(p);
    queue(news); s._emit();
    if (!busy) later(soon);
  };

  const wake = () => { peek = true; if (hidden()) { if (out.length) sync(); else clearTimeout(timer); } else sync(); };
  const heard = (e) => { if (e.key === 'padauk:' + HERE || e.key === 'padauk:' + OUT) others().then((c) => { if (c && !closed) s._emit(); }); };
  globalThis.document?.addEventListener('visibilitychange', wake);
  globalThis.addEventListener?.('online', wake);
  globalThis.addEventListener?.('storage', heard);
  const slow = setTimeout(() => { if (!s.ready && !closed) { s.stale = true; s._emit(); } }, 10000);
  s.close = () => {
    closed = true; clearTimeout(timer); clearTimeout(slow);
    globalThis.document?.removeEventListener('visibilitychange', wake);
    globalThis.removeEventListener?.('online', wake);
    globalThis.removeEventListener?.('storage', heard);
  };
  /** Takes the records off this phone. */
  s.forget = () => { s.close(); keep.del(HERE); keep.del(OUT); };

  // first what this phone remembers, then what GitHub knows
  await others();
  s.ready = Boolean(s.get('plan/home')?.started);
  s.first = sync();
  return s;
}
