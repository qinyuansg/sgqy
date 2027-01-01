// Progress lives on this device only. Every read tolerates missing or old data; games saved by the first version keep working.
const KEY = 'doodle-park-v1', phone = window.phone;             // phone: only inside the iPhone app (ios/phone.js), which keeps the progress in a file of its own
const fresh = () => ({
  v: 1,
  players: [
    { id: 'p1', face: 'zebra', name: '', stars: {}, score: 0, best: {}, love: 0 },
    { id: 'p2', face: 'teapot', name: '妈妈', stars: {}, score: 0, best: {}, love: 0 },
    { id: 'p3', face: 'dino', name: '爸爸', stars: {}, score: 0, best: {}, love: 0 },
  ],
  cur: 'p1', paint: null, artist: '', rest: 15, sound: true, music: true, voice: true, all: false, story: false, ease: 1,
  mode: 'baby',                                   // baby · play · brave
  vol: null,                                      // { voice, music, sfx } 0..3
  calm: null,                                     // reduced motion: null follows the device
  taught: {}, moods: [], pals: [], jar: 0, log: [], tier: null,
});
let S = fresh();
const fill = s => { const d = fresh(); for (const k in d) if (s[k] === undefined) s[k] = d[k]; s.vol ||= { voice: s.voice === false ? 0 : 3, music: s.music === false ? 0 : 2, sfx: 3 }; if (!Array.isArray(s.players) || !s.players.length) s.players = d.players; for (const p of s.players) { p.stars ||= {}; p.goals ||= {}; p.love ||= 0; p.score ||= 0; p.best ||= {}; } for (const k of ['moods', 'pals', 'log']) if (!Array.isArray(s[k])) s[k] = []; if (!s.taught || typeof s.taught !== 'object') s.taught = {}; return s; };
try { const j = JSON.parse((phone ? phone.saved : localStorage.getItem(KEY)) || 'null'); if (j && j.v === 1) S = j; } catch { /* private mode */ }
fill(S);
export const save = S;
export function persist() { S.music = S.vol.music > 0; S.voice = S.vol.voice > 0; try { const t = JSON.stringify(S); if (phone) phone.keep(t); else localStorage.setItem(KEY, t); return true; } catch { return false; /* full or blocked */ } }
export function reset() { for (const k in S) delete S[k]; Object.assign(S, fresh()); fill(S); persist(); }
export const me = () => S.players.find(p => p.id === S.cur) || S.players[0];
export const starSum = p => Object.values(p.stars || {}).reduce((a, b) => a + b, 0);
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => S.calm ?? mq.matches;
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** Play notes for grown-ups: what happened, when. Stays on this device, newest 400 lines. */
export function note(t, d) { S.log.push([Date.now(), t, d ?? 0]); if (S.log.length > 400) S.log.splice(0, S.log.length - 400); }
