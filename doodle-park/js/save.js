// Progress lives on this device only. Every read tolerates missing or old data.
const KEY = 'doodle-park-v1';
const fresh = () => ({
  v: 1,
  players: [
    { id: 'p1', face: 'zebra', name: '', stars: {}, score: 0, best: {}, love: 0 },
    { id: 'p2', face: 'teapot', name: '妈妈', stars: {}, score: 0, best: {}, love: 0 },
    { id: 'p3', face: 'dino', name: '爸爸', stars: {}, score: 0, best: {}, love: 0 },
  ],
  cur: 'p1', paint: null, artist: '', rest: 20, sound: true, music: true, voice: true, all: false, story: false, ease: 1,
});
let S = fresh();
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === 1) S = Object.assign(fresh(), j); } catch { /* private mode */ }
export const save = S;
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full or blocked */ } }
export function reset() { Object.assign(S, fresh()); persist(); }
export const me = () => S.players.find(p => p.id === S.cur) || S.players[0];
export const starSum = p => Object.values(p.stars || {}).reduce((a, b) => a + b, 0);
// Crayon levels: about one good ride earns one more crayon.
export const LEVEL_STEP = 2500;
export const crayon = p => Math.floor((p.score || 0) / LEVEL_STEP);
