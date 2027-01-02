// The door of the website copy. Nothing opens without the private link and the family password.
import { html, useState, useEffect, useMemo, useRef } from './lib/h.js';
import { COLLECTIONS, localStore } from './store.js';
import { vaultStore, createVault, moveVault, dropVault, phone, visit } from './vault.js';
import { codeIn, lock, relock, unlock, whole } from './lock.js';
import { Icon, Art, Toggle } from './ui.js';
import { sky, phaseOf, mark } from './art.js';
import { sgNow, mins, yangon, clockS } from './dates.js';

/* ---------- the opened link, as this phone remembers it ---------- */

// A key is { code, data, pass, stay }: the locked part of the link, what was inside, the stretched password.
const place = (k) => (k.stay ? phone : visit);
/** The key for this link, when this phone has opened it before. */
export function recall() {
  const code = codeIn(location.href);
  const k = phone.get('key') || visit.get('key');
  return k && (!code || code === k.code) ? k : null;
}
export function remember(k) {
  const was = phone.get('key')?.data;
  if (was?.g && was.g !== k.data.g && was.h === k.data.h) phone.set('before', [...(phone.get('before') || []), was]); // the same home behind a new link
  phone.del('key'); visit.del('key'); place(k).set('key', k);
  if (codeIn(location.href) !== k.code) history.replaceState(null, '', '#' + k.code);
  return k;
}
export const forget = () => { phone.del('key'); visit.del('key'); };
export const linkOf = (k) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#${k.code}`;

export async function openStore(k) {
  if (!k.data.g) return localStore();
  const store = await vaultStore(k.data, { keep: place(k) });
  // what this phone wrote behind an old link comes along, also when it never left the phone
  const before = (phone.get('before') || []).filter((was) => was.h === k.data.h && was.g !== k.data.g);
  if (before.length) {
    store.first.then(async (bad) => {
      if (bad) return;
      for (const was of before) {
        const old = await vaultStore(was, { ask: () => Promise.reject(new Error('closed')) });
        store.adopt(old.own()); old.forget();
      }
      phone.del('before');
    });
  }
  return store;
}

/** Moves this phone's home into the family's GitHub account and makes the link for both phones. */
export async function linkUp(k, from, token, word, say = () => {}) {
  say('Checking the key');
  const data = { ...k.data, ...(await createVault(token)) };
  say('Saving your home');
  const store = await vaultStore(data, { keep: place(k) });
  try {
    for (const c of COLLECTIONS) for (const [id, d] of from.list(c)) store.patch(`${c}/${id}`, d);
    await store.flush();
    say('Opening it once more, to be sure');
    const look = await vaultStore(data, { keep: { get: () => null, set() {}, del() {} } });
    const bad = await look.first; look.close();
    if (bad) throw bad;
    if (!look.get('plan/home')?.started) throw new Error('The home did not arrive.');
  } catch (e) { store.forget(); dropVault(data).catch(() => {}); throw e; }
  const key = remember({ ...(await (word ? lock(data, word) : relock(data, k.pass))), stay: k.stay });
  phone.del('home:1'); // the copy from before, now in the shared records
  return { key, store };
}
export const newPassword = async (k, word) => remember({ ...(await lock(k.data, word)), stay: k.stay });
/** A new key from GitHub: new gist, new lock, new link. Then the old gist goes, and every old link with it. */
export async function newToken(k, from, token, word, say = () => {}) {
  say('Checking the key');
  const data = { ...k.data, ...(await moveVault(k.data, token, undefined, place(k))) };
  say('Moving your records');
  const store = await vaultStore(data, { keep: place(k) });
  try {
    const bad = await store.first;
    if (bad) throw bad;
    store.adopt(from.own());
    await store.flush();
  } catch (e) { store.forget(); dropVault(data).catch(() => {}); throw e; }
  const key = remember({ ...(await (word ? lock(data, word) : relock(data, k.pass))), stay: k.stay });
  from.forget(); phone.del('before');
  return { key, store, gone: await dropVault(k.data, token).then(() => true, (e) => e.status === 404) };
}

/** Lets the phone keep the app: it opens without internet and can sit on the home screen. */
export function settle() {
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
  // An iPhone gives the home screen app its own memory, so there the icon has to keep the whole link.
  if ('standalone' in navigator || /iP(hone|ad|od)/.test(navigator.userAgent)) return;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'app.webmanifest' }));
}

/* ---------- the screen ---------- */

export function Door({ onOpen }) {
  const now = useMemo(sgNow, []);
  const scene = useMemo(() => sky(phaseOf(mins(now.time)), { low: true }), []);
  const [code, setCode] = useState(codeIn(location.href));
  const [fits, setFits] = useState(null); // is the link complete
  const [word, setWord] = useState('');
  const [paste, setPaste] = useState('');
  const [show, setShow] = useState(false);
  const [stay, setStay] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const field = useRef();
  useEffect(() => { let on = true; if (code) whole(code).then((v) => on && setFits(v)); return () => { on = false; }; }, [code]);

  const open = async () => {
    if (busy || !word.trim()) return;
    setBusy(true); setNote('');
    const k = await unlock(code, word).catch(() => null);
    if (k) { onOpen({ ...k, stay }); return; }
    setBusy(false); setShow(true);
    setNote('That password does not open this link. Please look at it again, letter by letter. Capital letters and spaces do not matter.');
    field.current?.focus();
  };
  const useLink = () => {
    const c = codeIn(paste);
    if (!c) { setNote('This does not look like the link. Please copy all of it, from “https” to the last letter.'); return; }
    setNote(''); setPaste(''); setFits(null); setCode(c);
    history.replaceState(null, '', '#' + c);
  };
  const lost = !code || fits === false;
  return html`<main class="door"><div class="door-c">
    <div class="door-s"><${Art} svg=${scene} c="hero-s" /><p class="two-c"><span>Yangon <b>${clockS(yangon(now.time))}</b></span><span>Singapore <b>${clockS(now.time)}</b></span></p></div>
    <form class="app fam" onSubmit=${(e) => { e.preventDefault(); if (lost) useLink(); else open(); }}>
      <div class="door-m"><${Art} svg=${mark(68)} /><div><p class="my" lang="my">မင်္ဂလာပါ</p><h1>Mingalaba</h1></div></div>
      ${lost ? html`<p class="lead">${code ? 'A part of this link is missing. Please copy the whole link again and put it here.' : 'This planner is private. It opens with the long link that your family sent you. Tap that link, or put it here.'}</p>
        <label class="fld" for="dr-l"><span>Your private link</span><input id="dr-l" type="text" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck=${false} placeholder="https://" value=${paste} onInput=${(e) => setPaste(e.target.value)} /></label>
        ${note && html`<p class="door-n" role="alert">${note}</p>`}
        <button type="submit" class="btn main wide" disabled=${!paste.trim()}>Next</button>`
      : html`<p class="lead">This planner is private. Please type the family password.</p>
        <input type="text" name="username" autocomplete="username" value="Padauk" readonly hidden />
        <label class="fld" for="dr-p"><span>Family password</span><span class="door-p"><input ref=${field} id="dr-p" name="password" type=${show ? 'text' : 'password'} autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck=${false} enterkeyhint="go" value=${word} onInput=${(e) => { setWord(e.target.value); setNote(''); }} />
          <button type="button" class="tx" aria-pressed=${show} onClick=${() => setShow(!show)}>${show ? 'Hide' : 'Show'}</button></span></label>
        ${note && html`<p class="door-n" role="alert">${note}</p>`}
        <button type="submit" class="btn main wide" disabled=${busy || !word.trim()}>${busy ? 'Opening' : 'Open'}</button>
        <div class="tell-t"><span>Stay open on this phone<small>Then you type the password only once.</small></span><${Toggle} on=${stay} label="Stay open on this phone" onChange=${setStay} /></div>`}
      <p class="hint ctr"><${Icon} n="lock-simple" s=${16} /> Locked. Only your family can read it.</p>
    </form></div></main>`;
}
