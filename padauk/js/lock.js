// The private link. Everything after the # is a small locked box, and the family password opens it.
// A browser never sends that part of a link to a server, so the website does not see it.

const enc = new TextEncoder();
const dec = new TextDecoder();
const ROUNDS = 600000; // makes guessing a password slow
const VERSION = 1;

const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
export const random = (n) => crypto.getRandomValues(new Uint8Array(n));
export function toText(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/* ---------- lock and open bytes (AES-GCM) ---------- */

export const aesKey = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function seal(key, bytes, about) {
  const iv = random(12);
  return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(about) }, key, bytes)));
}
export async function unseal(key, bytes, about) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(about) }, key, bytes.slice(12)));
}

/* ---------- the password ---------- */

/** "Mango river" and "mango-river" are the same password: phones like to add capitals and spaces. */
export const tidy = (password) => password.normalize('NFKC').trim().toLowerCase().replace(/[\s\-\u2010-\u2015_]+/g, '-');
export const MIN = 10;
export const longEnough = (password) => tidy(password).length >= MIN;

async function stretch(password, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(tidy(password)), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, 256));
}

/* ---------- the link ---------- */

// version 1 byte, check 2 bytes, salt 16 bytes, then the locked box
const check = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 2);

/** Locks data again with a password this phone already knows in its stretched form. */
export async function relock(data, pass) {
  const key = await aesKey(toBytes(pass.raw));
  for (;;) {
    const body = join(toBytes(pass.salt), await seal(key, enc.encode(JSON.stringify(data)), 'padauk link'));
    const code = toText(join(Uint8Array.of(VERSION), await check(body), body));
    if (/[a-z\d]$/i.test(code)) return { code, data, pass }; // some chat apps leave a last - or _ out of a link
  }
}
export async function lock(data, password) {
  const salt = random(16);
  return relock(data, { salt: toText(salt), raw: toText(await stretch(password, salt)) });
}

/** The locked part of a link or of pasted text, or '' when there is none. */
export const codeIn = (text) => /#([\w-]{60,})/.exec(text || '')?.[1] || '';

/** Is the link complete? A link that was cut in a message is not. */
export async function whole(code) {
  let b;
  try { b = toBytes(code); } catch { return false; }
  if (b[0] !== VERSION || b.length < 48) return false;
  const c = await check(b.slice(3));
  return c[0] === b[1] && c[1] === b[2];
}
/** { code, data, pass } or null when the password does not fit. */
export async function unlock(code, password) {
  const b = toBytes(code).slice(3);
  const salt = b.slice(0, 16);
  const raw = await stretch(password, salt);
  try {
    return { code, data: JSON.parse(dec.decode(await unseal(await aesKey(raw), b.slice(16), 'padauk link'))), pass: { salt: toText(salt), raw: toText(raw) } };
  } catch { return null; }
}
