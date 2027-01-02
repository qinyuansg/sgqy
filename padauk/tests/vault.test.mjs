import test from 'node:test';
import assert from 'node:assert/strict';
import { lock, relock, unlock, whole, codeIn, tidy, toText, random } from '../js/lock.js';
import { createVault, moveVault, dropVault, vaultStore } from '../js/vault.js';
import { memoryStore } from '../js/store.js';
import { demoSeed } from '../js/demo.js';
import { fakeGitHub } from './fake_github.mjs';

// one phone's memory; two stores on the same one are two tabs
const pocket = () => { const m = new Map(); return { m, get: (k) => JSON.parse(m.get(k) ?? 'null'), set: (k, v) => { m.set(k, JSON.stringify(v)); return true; }, del: (k) => m.delete(k) }; };
const slow = { every: 1e8, soon: 1e7 }; // the tests decide when to sync
const opened = [];
test.afterEach(() => opened.splice(0).forEach((s) => s.close()));
const open = async (hub, k, keep = pocket(), more = {}) => { const s = await vaultStore(k, { ask: hub.fetch, keep, ...slow, ...more }); opened.push(s); await s.first; s.keep = keep; return s; };
const pull = (s) => s.look();
const all = (s) => Object.fromEntries([...s._cols].flatMap(([c, m]) => [...m].map(([id, v]) => [`${c}/${id}`, v])).filter(([, v]) => Object.keys(v).length)); // an empty document says nothing

test('the password opens the link, and only the password', async () => {
  const a = await lock({ c: { name: 'Mia' } }, 'Mango river lamp 27');
  assert.ok(await whole(a.code));
  assert.ok(!(await whole(a.code.slice(0, -4))), 'a cut link is noticed');
  assert.equal((await unlock(a.code, ' mango-RIVER_lamp  27 ')).data.c.name, 'Mia');
  assert.equal(await unlock(a.code, 'mango river lamp 28'), null);
  const b = await relock({ c: { name: 'Mia' }, t: 'x' }, (await unlock(a.code, 'mango river lamp 27')).pass);
  assert.notEqual(a.code, b.code);
  assert.equal((await unlock(b.code, 'mango river lamp 27')).data.t, 'x', 'same password, new content');
  assert.equal(codeIn(`Look: https://example.org/padauk/#${b.code}.`), b.code);
  assert.equal(codeIn('https://example.org/padauk/#family'), '');
  assert.equal(tidy('  Two\u2013Words '), 'two-words');
});

test('two phones share one home, and GitHub only holds locked text', async () => {
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch);
  assert.equal([...hub.gists.values()][0].public, false);
  const fam = await open(hub, k);
  const seed = demoSeed({ name: 'Mia', dob: '2023-06-10' });
  for (const p of Object.keys(seed)) fam.patch(p, seed[p]);
  await fam.flush();
  const her = await open(hub, k);
  assert.deepEqual(all(her), all(memoryStore(seed)));
  her.patch('days/2027-02-02', { t: { laundry: { s: 'done', h: '08:40', why: null } } });
  fam.patch('days/2027-02-02', { t: { laundry: { note: 'Thank you' } }, kid: { water: 2 } });
  await Promise.all([her.flush(), fam.flush()]);
  await pull(her); await pull(fam);
  const want = { t: { laundry: { s: 'done', h: '08:40', why: null, note: 'Thank you' } }, kid: { water: 2 } };
  assert.deepEqual(her.get('days/2027-02-02'), want);
  assert.deepEqual(fam.get('days/2027-02-02'), want);
  const text = JSON.stringify([...hub.gists.values()]);
  for (const word of ['Mia', 'laundry', 'Thida', 'days/', '2023-06-10', 'water']) assert.ok(!text.includes(word), word);
  const stranger = await open(hub, { ...k, k: toText(random(16)) });
  assert.deepEqual(all(stranger), {}, 'the key for GitHub alone opens nothing');
});

test('the newest time wins, field by field, also for cleared fields', async () => {
  let t = Date.parse('2027-02-02T01:00:00Z'); const now = () => t;
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch);
  const a = await open(hub, k, pocket(), { now }); const b = await open(hub, k, pocket(), { now });
  a.patch('days/d', { change: { why: 'tired', n: 3 }, x: {} }); t += 1000; await a.flush(); await pull(b);
  b.patch('days/d', { change: null }); t += 1000; a.patch('days/d', { change: { say: 'hello' } });
  await Promise.all([a.flush(), b.flush()]); await pull(a); await pull(b);
  assert.deepEqual(a.get('days/d'), { change: { say: 'hello' }, x: {} });
  assert.deepEqual(b.get('days/d'), a.get('days/d'));
  t -= 3600000; // this phone's clock is one hour behind
  b.patch('days/d', { change: { say: 'later' } }); await b.flush(); await pull(a);
  assert.equal(a.get('days/d').change.say, 'later', 'a slow clock does not lose the newer change');
});

test('no internet: changes stay on the phone, also after a restart, and go out later', async () => {
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch);
  const keep = pocket(); let her = await open(hub, k, keep); const fam = await open(hub, k);
  her.patch('plan/home', { started: '2027-01-02', name: 'Thida' }); await her.flush();
  hub.down = true;
  her.patch('sleep/2027-01-03', { bed: '2027-01-02T22:10' });
  await assert.rejects(her.flush()); await her.look();
  assert.match(her.error, /No internet\. Your changes are safe/); assert.ok(her.calm);
  her.close();
  her = await open(hub, k, keep);
  assert.ok(her.ready, 'opens without internet');
  assert.equal(her.get('sleep/2027-01-03').bed, '2027-01-02T22:10');
  hub.down = false; await her.flush(); await pull(fam);
  assert.equal(fam.get('sleep/2027-01-03').bed, '2027-01-02T22:10');
  assert.equal(her.error, ''); assert.equal(her.waiting(), 0);
});

test('two tabs on one phone do not lose each other’s changes', async () => {
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch);
  const keep = pocket(); const a = await open(hub, k, keep); const b = await open(hub, k, keep);
  a.patch('days/d', { t: { one: { s: 'done' } } }); await a.flush();
  b.patch('days/d', { t: { two: { s: 'done' } } }); await b.flush(); // b never heard of a's change before writing
  await a.look(); await a.flush(); await b.look();
  const c = await open(hub, k);
  for (const s of [a, b, c]) assert.deepEqual(s.get('days/d'), { t: { one: { s: 'done' }, two: { s: 'done' } } });
});

test('asking for news is cheap, and a new month starts a new file', async () => {
  let t = Date.parse('2027-01-31T10:00:00Z');
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch);
  const a = await open(hub, k, pocket(), { now: () => t });
  a.patch('days/2027-01-31', { kid: { mood: 'sunny' } }); await a.flush();
  hub.log.length = 0; await a.look(); await a.look();
  assert.deepEqual(hub.log, ['GET 304', 'GET 304']);
  t = Date.parse('2027-02-01T10:00:00Z');
  a.patch('days/2027-01-31', { kid: { mood: 'calm' } }); await a.flush();
  const files = Object.keys([...hub.gists.values()][0].files).filter((f) => f !== 'about.md').map((f) => f.slice(7)).sort();
  assert.deepEqual(files, ['2027-01', '2027-02']);
  const b = await open(hub, k); assert.equal(b.get('days/2027-01-31').kid.mood, 'calm');
});

test('an ended key and a busy GitHub are explained, and nothing is lost', async () => {
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch); const a = await open(hub, k);
  hub.busy = true; a.patch('plan/home', { started: '2027-01-02' });
  await assert.rejects(a.flush(), (e) => e.wait >= 29000); assert.ok(a.calm); assert.equal(a.toHer, '');
  hub.busy = false; hub.token = 'github_pat_new';
  await assert.rejects(a.flush(), (e) => e.status === 401); assert.ok(!a.calm); assert.match(a.error, /new key/); assert.match(a.toHer, /safe on this phone/);
});

test('a new key moves the home, shuts the old link and keeps what never left her phone', async () => {
  const hub = fakeGitHub(); const k = await createVault(hub.token, hub.fetch); const fam = await open(hub, k); const her = await open(hub, k);
  fam.patch('plan/home', { started: '2027-01-02' }); await fam.flush();
  her.patch('days/d', { t: { one: { s: 'done' } } }); await her.flush();
  const old = hub.token; hub.token = 'github_pat_new';
  her.patch('days/d', { t: { two: { s: 'done' } } }); await assert.rejects(her.flush(), (e) => e.status === 401);
  await assert.rejects(moveVault(k, old, hub.fetch), (e) => e.status === 401); assert.equal(hub.gists.size, 1, 'a wrong key leaves nothing behind');
  const n = await moveVault(k, hub.token, hub.fetch, fam.keep); await dropVault(k, hub.token, hub.fetch);
  assert.notEqual(n.k, k.k); assert.notEqual(n.g, k.g); assert.equal(n.h, k.h); assert.equal(hub.gists.size, 1);
  const spy = await open(hub, { ...n, k: k.k }); assert.deepEqual(all(spy), {}, 'the old lock opens nothing in the new place');
  const her2 = await open(hub, n, her.keep); assert.equal(her2.get('plan/home').started, '2027-01-02'); assert.deepEqual(her2.get('days/d'), { t: { one: { s: 'done' } } });
  her2.adopt(her.own()); assert.equal(her2.waiting(), 1, 'only what is missing goes out'); await her2.flush();
  const fam2 = await open(hub, n); assert.deepEqual(fam2.get('days/d'), { t: { one: { s: 'done' }, two: { s: 'done' } } });
  // somebody deleted the gist: the copy on the phone brings it back
  hub.gists.clear(); const back = await moveVault(n, hub.token, hub.fetch, fam2.keep); assert.deepEqual(all(await open(hub, back)), all(fam2));
});
