// One small document store with four places to keep the data:
//   memory  the sample home, nothing is saved
//   local   this browser only
//   shared  the private database of a claude.ai page, live on both phones
//   vault   the family's own GitHub account, locked, live on both phones (vault.js)
//
// Documents are plain objects at 'collection/id'. Both sides only ever patch the
// fields they own, so her ticks and the family's notes never overwrite each other.
// A field is cleared by writing null, never by deleting it.

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export function merge(a, b) {
  const out = { ...(isObj(a) ? a : {}) };
  for (const k of Object.keys(b)) out[k] = isObj(b[k]) ? merge(out[k], b[k]) : b[k];
  return out;
}
export const clone = (v) => JSON.parse(JSON.stringify(v));

export const COLLECTIONS = ['plan', 'days', 'sleep', 'asks', 'talk', 'kind', 'shop', 'tea', 'me'];

export function base(kind) {
  const cols = new Map(COLLECTIONS.map((c) => [c, new Map()]));
  const subs = new Set();
  const api = {
    kind,
    version: 0,
    ready: kind === 'memory' || kind === 'local',
    stale: false,
    error: '',
    get(path) { const [c, id] = path.split('/'); return cols.get(c)?.get(id); },
    list(c) { return [...(cols.get(c) || [])].sort((x, y) => (x[0] < y[0] ? -1 : 1)); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    _cols: cols,
    _put(path, data) { const [c, id] = path.split('/'); if (!cols.has(c)) cols.set(c, new Map()); if (data === undefined) cols.get(c).delete(id); else cols.get(c).set(id, data); },
    _emit() { api.version++; subs.forEach((f) => f(api.version)); },
  };
  return api;
}

export function memoryStore(seed = {}) {
  const s = base('memory');
  s.load = (docs) => { for (const m of s._cols.values()) m.clear(); for (const p in docs) s._put(p, clone(docs[p])); s._emit(); };
  s.patch = (path, part) => { s._put(path, merge(s.get(path), clone(part))); s._emit(); };
  s.load(seed);
  return s;
}

const KEY = 'padauk:home:1';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const hasLocal = () => Boolean(readLocal()?.['plan/home']?.started);

export function localStore() {
  const s = base('local');
  const fill = () => { const d = readLocal() || {}; for (const m of s._cols.values()) m.clear(); for (const p in d) s._put(p, d[p]); };
  const save = () => {
    const d = {};
    for (const [c, m] of s._cols) for (const [id, v] of m) d[`${c}/${id}`] = v;
    try { localStorage.setItem(KEY, JSON.stringify(d)); s.error = ''; } catch { s.error = 'This browser did not let us save. Please free some space.'; }
  };
  fill();
  s.patch = (path, part) => { s._put(path, merge(s.get(path), clone(part))); save(); s._emit(); };
  const onStorage = (e) => { if (e.key === KEY) { fill(); s._emit(); } };
  globalThis.addEventListener?.('storage', onStorage);
  s.close = () => globalThis.removeEventListener?.('storage', onStorage);
  return s;
}

/** Live store on the page's database. Resolves through `ready` and `subscribe`. */
export function sharedStore(db) {
  const s = base('shared');
  const known = new Set();      // collections with a confirmed first read
  const server = new Map();     // path -> last body from the database
  const queue = new Map();      // path -> { sending, waiting }
  const offs = [];

  const view = (path) => {
    const q = queue.get(path);
    let v = server.get(path);
    if (q?.sending) v = merge(v, q.sending);
    if (q?.waiting) v = merge(v, q.waiting);
    return v;
  };

  const pump = async (path) => {
    const q = queue.get(path);
    if (!q || q.busy || !q.waiting || !known.has(path.split('/')[0])) return;
    q.busy = true; q.sending = q.waiting; q.waiting = null;
    const ref = db.doc(path);
    for (let attempt = 0; ; attempt++) {
      try {
        if (server.has(path)) await ref.update(q.sending); else await ref.set(merge({}, q.sending));
        server.set(path, merge(server.get(path), q.sending));
        s.error = '';
        break;
      } catch (e) {
        const code = e?.code || 'unavailable';
        if ((code === 'unavailable' || code === 'resource_exhausted') && attempt < 4) {
          await new Promise((r) => setTimeout(r, 700 * 2 ** attempt + Math.random() * 400));
          continue;
        }
        s.error = code === 'invalid_argument'
          ? 'You can look, but this account cannot save. Ask the family to invite you as an Editor.'
          : code === 'quota_exceeded' ? 'The shared space is full.'
          : 'We could not save the last change. Please check the internet and try again.';
        break;
      }
    }
    q.sending = null; q.busy = false;
    s._put(path, view(path));
    s._emit();
    if (q.waiting) pump(path);
  };

  s.patch = (path, part) => {
    const q = queue.get(path) || {};
    queue.set(path, q);
    q.waiting = merge(q.waiting || {}, clone(part));
    s._put(path, view(path));
    s._emit();
    pump(path);
  };

  const slow = setTimeout(() => { if (!s.ready) { s.stale = true; s._emit(); } }, 10000);
  for (const c of COLLECTIONS) {
    offs.push(db.collection(c).onSnapshot((snap) => {
      const seen = new Set();
      for (const d of snap.docs) { const p = `${c}/${d.id}`; seen.add(p); server.set(p, d.data()); }
      if (!snap.metadata.fromCache) {
        known.add(c);
        for (const p of [...server.keys()]) if (p.startsWith(`${c}/`) && !seen.has(p)) server.delete(p);
      }
      const ids = new Set([...seen, ...[...queue.keys()].filter((p) => p.startsWith(`${c}/`))]);
      s._cols.get(c).clear();
      for (const p of ids) { const v = view(p); if (v) s._put(p, v); }
      if (known.size === COLLECTIONS.length && !s.ready) { s.ready = true; s.stale = false; clearTimeout(slow); }
      s._emit();
      for (const p of queue.keys()) if (p.startsWith(`${c}/`)) pump(p);
    }, (e) => { s.error = e?.code === 'revoked' ? 'This page lost its connection. Please open it again.' : 'The shared space is not reachable right now.'; s.stale = true; s._emit(); }));
  }
  s.close = () => { clearTimeout(slow); offs.forEach((f) => f()); };
  return s;
}
