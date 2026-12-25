// ─────────────────────────────────────────────────────────────
// meta — everything that keeps you coming back: daily and weekly
// quests, the star reward track, the monster codex, challenge
// modes (Arena Rush, Sky Trial, Boss Rush) and the scoreboards
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { QUESTS, TRACK, TRACK_STEP, RIVALS, MODES, MONSTERS, SPAWN_TABLE, BOSS_ORDER, BOSSES, POI, PARTS, CALLSIGN, SUITS, HELMS, PACKS, TRAILS } from './config.js';
import { Save } from './save.js';
import { rand, pick, TAU, clamp } from './util.js';
import { heightAt, waterLevel, zoneAt, onMoon } from './world.js';

const _v = new THREE.Vector3();
const COS = { suits: SUITS, helms: HELMS, packs: PACKS, trails: TRAILS };
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return 'w' + dayKey(t); };
function rng(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const fmtTime = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}.${Math.floor((s * 10) % 10)}`;
export const CODEX_STEPS = [10, 50, 150];

export class Meta {
  constructor(G) {
    this.G = G;
    this.mode = null; this.playT = 0; this.breakT = 0;
    this.cloud = { state: 'off', db: null, uid: null, rows: [], at: 0, busy: false, dirty: false, saveAt: 0, backup: null };
    const s = G.save;
    if (!s.callsign) s.callsign = this.newCallsign();
    this.refresh();

    const bus = G.bus;
    bus.on('kill', (k) => {
      s.codex[k.type] = (s.codex[k.type] || 0) + 1;
      const c = s.codex[k.type], step = CODEX_STEPS.indexOf(c);
      if (step >= 0 && !MONSTERS[k.type].bossId) { this.addStars(10 + step * 10); G.ui.toast(`Codex: ${MONSTERS[k.type].name} research ${'I'.repeat(step + 1)}`, 'book', { cls: 'badge' }); }
      if (k.source === 'nest') return;
      this.bump('kill');
      if (k.elite) this.bump('elite');
      if (k.el && k.el !== 'goo') this.bump('el:' + k.el);
      if (G.weather.bad) this.bump('stormkill');
      if (this.mode && this.mode.id === 'arena' && k.e && k.e.wave) this.mode.left--;
    });
    for (const ev of ['weak', 'nest', 'chest', 'rescue', 'crate', 'wave', 'revive', 'bossdown']) bus.on(ev, () => this.bump(ev));
    bus.on('combo', (n) => this.bump('combo', n));
    bus.on('coin', (n) => this.bump('coin', n));
    bus.on('ring', () => { const m = this.mode; if (m && m.id === 'trial') { m.rings++; if (!m.started) { m.started = true; m.t = 0; } if (m.rings >= m.need) this.end('win'); } });
    bus.on('bossdown', () => { const m = this.mode; if (m && m.id === 'rush') { m.beat++; m.next = 4; } });
    this._connect();
  }

  newCallsign() { return `${pick(CALLSIGN.a)} ${pick(CALLSIGN.b)}`; }
  reroll() { this.G.save.callsign = this.newCallsign(); this.G.saveSoon(); this.submit(true); return this.G.save.callsign; }

  // ═════════ quests ═════════
  refresh() {
    const G = this.G, q = G.save.quests, d = dayKey(), w = weekKey();
    const ok = (def) => !(def.ev === 'revive' && !G.save.squad.active.length) && !(def.ev === 'bossdown' && G.save.story < 9) && !(def.ev === 'wave' && G.save.story < 4);
    const roll = (key, n, weekly) => {
      const r = rng(key + (G.save.created || 0)), pool = QUESTS.filter(ok), out = [];
      while (out.length < n && pool.length) {
        const def = pool.splice(Math.floor(r() * pool.length), 1)[0];
        const k = weekly ? 3 : 1, lo = def.n[0], hi = def.n[1];
        let amt = Math.round(lo + (hi - lo) * r() * 0.7); if (!def.max) amt *= k; else amt = Math.round(lo + (hi - lo) * (weekly ? 1 : 0.4));
        if (amt > 20) amt = Math.round(amt / 5) * 5;
        out.push({ id: def.id, n: amt, p: 0, done: false });
      }
      return out;
    };
    let fresh = false;
    if (q.day !== d) { q.day = d; q.daily = roll(d, 3, false); fresh = true; }
    if (q.week !== w) { q.week = w; q.weekly = roll(w, 3, true); fresh = true; }
    return fresh;
  }
  bump(ev, n = 1) {
    const G = this.G, q = G.save.quests;
    for (const [list, mul] of [[q.daily, 1], [q.weekly, 3]]) for (const it of list) {
      if (it.done) continue;
      const def = QUESTS.find((x) => x.id === it.id);
      if (!def || def.ev !== ev) continue;
      it.p = def.max ? Math.max(it.p, n) : it.p + n;
      if (it.p >= it.n) {
        it.p = it.n; it.done = true;
        const stars = def.stars * mul;
        this.addStars(stars);
        G.ui.toast(`${mul > 1 ? 'Weekly quest' : 'Quest'} done! +${stars} stars`, 'star', { cls: 'badge' });
        G.audio.sfx('badge'); G.saveSoon();
      }
    }
  }
  questText(it) { const def = QUESTS.find((x) => x.id === it.id); return def ? def.text(it.n) : ''; }
  questStars(it, weekly) { const def = QUESTS.find((x) => x.id === it.id); return def ? def.stars * (weekly ? 3 : 1) : 0; }

  // ═════════ star track ═════════
  addStars(n) {
    const t = this.G.save.track, before = this.tier;
    t.stars += Math.round(n);
    if (this.tier > before) { this.G.ui.toast('Reward ready on the Star Track!', 'gift', { cls: 'badge' }); this.G.ui.dot?.(); }
  }
  get tier() { return Math.floor(this.G.save.track.stars / TRACK_STEP); }
  get pending() { return Math.max(0, this.tier - this.G.save.track.claimed); }
  rewardAt(i) { return i < TRACK.length ? TRACK[i] : { crate: 1, coins: 500 }; }
  rewardText(r) {
    const out = [];
    if (r.coins) out.push(`${r.coins} coins`);
    if (r.crate) out.push(`${r.crate} weapon capsule${r.crate > 1 ? 's' : ''}`);
    for (const p in PARTS) if (r[p]) out.push(`${r[p]} ${PARTS[p].name}`);
    if (r.sp) out.push(`${r.sp} skill point`);
    if (r.rare) out.push(['', '', 'Rare', 'Epic', 'Legendary'][r.rare] + ' weapon');
    if (r.cos) out.push(`${COS[r.cos[0]][r.cos[1]].name} ${{ suits: 'suit', helms: 'helmet', packs: 'backpack', trails: 'trail' }[r.cos[0]]}`);
    return out.join(' + ');
  }
  grant(r, quiet) {
    const G = this.G, s = G.save;
    if (r.coins) G.addCoins(r.coins, null, true);
    if (r.crate) s.crates += r.crate;
    for (const p in PARTS) if (r[p]) s.parts[p] += r[p];
    if (r.sp) s.sp += r.sp;
    if (r.cos) { const own = s.look.owned[r.cos[0]]; if (!own.includes(r.cos[1])) own.push(r.cos[1]); }
    if (r.rare) G.loot.add(G.loot.roll({ minRar: r.rare, rar: r.rare }), !quiet);
    if (r.stars) this.addStars(r.stars);
    G.saveSoon();
  }
  claimTier() {
    const t = this.G.save.track;
    if (!this.pending) return null;
    const r = this.rewardAt(t.claimed); t.claimed++;
    this.grant(r);
    this.G.audio.sfx('fanfare');
    return r;
  }

  // ═════════ challenge modes ═════════
  canStart(id) {
    const G = this.G, s = G.save;
    if (this.mode) return 'Finish your current challenge first.';
    if (G.vehicle) return 'Hop out of your vehicle first.';
    for (const k in G.enemies.bosses) { const b = G.enemies.bosses[k]; if (b && b.ctrl && b.ctrl.fighting) return 'Not during a boss fight!'; }
    if (G.enemies.king && G.enemies.king.state !== 'sleep') return 'Not during a boss fight!';
    if (id === 'arena') { if (s.story < 4) return 'Free the Meadow Nest first.'; if (onMoon(G.player.pos.x)) return 'Arena Rush only works on the islands.'; const z = zoneAt(G.player.pos.x, G.player.pos.z); if (z === 'sea') return 'Stand on dry land first.'; }
    if (id === 'trial' && !G.vehicles.unlocked('plane')) return 'Unlock the Sky Dart first.';
    if (id === 'rush' && !s.kingDown) return 'Beat the Goo King to open Boss Rush.';
    return '';
  }
  start(id) {
    const G = this.G, why = this.canStart(id);
    if (why) { G.audio.sfx('deny'); G.ui.hint(why, 3); return false; }
    const p = G.player;
    G.enemies.clearAmbient?.();
    if (id === 'arena') {
      const zone = zoneAt(p.pos.x, p.pos.z);
      this.mode = { id, t: 0, wave: 0, left: 0, rest: 2.5, x: p.pos.x, z: p.pos.z, zone: zone === 'home' || !SPAWN_TABLE[zone] ? 'meadow' : zone, warn: 0 };
      G.ui.announce('ARENA RUSH', 'Stay in the ring. How many waves can you clear?', 2.4);
    } else if (id === 'trial') {
      for (const r of G.pickups.rings) { r.alive = true; r.mesh.visible = true; r.t = 0; }
      const plane = G.vehicles.list.find((v) => v.type === 'plane');
      plane.reset(); G.vehicles.enter(plane);
      this.mode = { id, t: 0, rings: 0, need: 12, started: false };
      G.ui.announce('SKY TRIAL', '12 rings. The clock starts at the first one!', 2.6);
    } else if (id === 'rush') {
      G.rush = true;
      this.mode = { id, t: 0, beat: 0, i: -1, next: 0.1, home: p.pos.clone() };
      G.ui.announce('BOSS RUSH', 'Five giants. No breaks. Good luck, legend!', 2.6);
    }
    G.mode = this.mode;
    G.audio.sfx('fanfare');
    G.squad.regroup();
    return true;
  }
  _wave() {
    const G = this.G, m = this.mode;
    m.wave++;
    const n = Math.min(G.lowPower ? 10 : 16, 4 + Math.floor(m.wave * 1.4));
    const table = SPAWN_TABLE[m.zone] || SPAWN_TABLE.meadow, types = [];
    for (const t of table) if (MONSTERS[t] && !MONSTERS[t].rescue) types.push(t);
    let made = 0, elites = Math.floor(m.wave / 3);
    for (let k = 0; k < n * 4 && made < n; k++) {
      const a = rand(TAU), r = rand(22, 34), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
      if (heightAt(x, z) < waterLevel(x) + 0.2 || G.world.blocked(x, heightAt(x, z) + 1, z)) continue;
      const big = m.wave % 5 === 0 && made === 0;
      const type = big ? (MONSTERS.golem && m.wave >= 10 ? 'golem' : 'brute') : pick(types);
      const e = G.enemies.spawn(type, x, z, { wave: true, aggro: true, zone: m.zone, elite: big || elites-- > 0, power: 1 + m.wave * 0.09, scale: big ? 1.3 : 1 });
      if (e) made++;
    }
    m.left = made;
    G.ui.announce(`WAVE ${m.wave}`, m.wave % 5 === 0 ? 'A big one is coming!' : `${made} monsters`, 1.6);
    G.audio.sfx('alert');
  }
  end(why) {
    const G = this.G, m = this.mode, s = G.save;
    if (!m) return;
    this.mode = null; G.mode = null;
    let score = 0, text = '', best = false, coins = 0, stars = 0, crates = 0;
    if (m.id === 'arena') {
      score = Math.max(0, m.wave - 1);                                // waves fully cleared
      for (const e of G.enemies.list) if (e.alive && e.wave) G.enemies.release(e);
      coins = score * 25; stars = Math.min(80, score * 5); crates = Math.min(3, Math.floor(score / 5));
      if (score > s.best.arena) { s.best.arena = score; best = true; }
      s.stats.bestWave = Math.max(s.stats.bestWave, score);
      text = `${score} wave${score === 1 ? '' : 's'} cleared`;
    } else if (m.id === 'trial') {
      if (why === 'win') {
        score = Math.round(m.t * 10) / 10; coins = 150; stars = 30 + (score < 75 ? 20 : 0);
        if (!s.best.trial || score < s.best.trial) { s.best.trial = score; best = true; }
        text = `Finished in ${fmtTime(score)}`;
      } else text = `${m.rings} of ${m.need} rings`;
    } else if (m.id === 'rush') {
      G.rush = false;
      score = m.beat; coins = score * 120; stars = score * 20; crates = score >= 5 ? 2 : score >= 3 ? 1 : 0;
      for (const id in G.enemies.bosses) { const b = G.enemies.bosses[id]; if (b && b.alive) G.enemies.release(b); delete G.enemies.bosses[id]; }
      G.ui.bossBar(null);
      if (score > s.best.rush || (score === s.best.rush && score > 0 && (!s.best.rushT || m.t < s.best.rushT))) { s.best.rush = score; s.best.rushT = Math.round(m.t); best = true; }
      text = `${score} of ${BOSS_ORDER.length} bosses in ${fmtTime(m.t)}`;
      G.travel?.(m.home.x, m.home.z, 0);
    }
    if (coins) G.addCoins(coins, null, true);
    if (stars) this.addStars(stars);
    if (crates) s.crates += crates;
    const rank = this.rank(m.id);
    G.player.hp = G.player.maxHp; G.player.cleanse();
    G.ui.modeBar(null);
    G.ui.resultModal({ mode: m.id, name: MODES[m.id].name, text, best, coins, stars, crates, rank: rank.place, next: rank.next, why });
    G.saveSoon();
    if (best) this.submit();
  }
  /** called when the hero falls during a challenge. Returns true if the mode handled it. */
  onDown() {
    const m = this.mode;
    if (!m) return false;
    this.end('down');
    return true;
  }

  update(dt, raw) {
    const G = this.G, m = this.mode, p = G.player;
    this.playT += raw; G.save.played += raw; this.breakT += raw;
    if (this.breakT > 1500 && !G.cine && !m && !G.ui.hubOpen) { this.breakT = 0; G.bolt.say('We have played for a while! Stretch, blink, and drink some water.', 6); }
    const c = this.cloud;
    if (c.dirty && c.db && !c.busy && G.time > c.saveAt) this._backup();
    if (!m) return;
    m.t += dt;
    if (m.id === 'arena') {
      if (m.left <= 0) {
        if (m.rest === 0 && m.wave > 0) {                                  // wave just cleared
          G.bus.emit('wave', m.wave);
          p.heal(p.maxHp * 0.3);
          G.pickups.loot(_v.set(m.x, heightAt(m.x, m.z), m.z), { coins: 10 + m.wave * 3, orbs: 2, spread: 4 });
          m.rest = 3.2;
        }
        m.rest -= dt;
        if (m.rest <= 0) { m.rest = 0; this._wave(); }
      } else { let alive = 0; for (const e of G.enemies.list) if (e.alive && e.wave) alive++; m.left = alive; if (!alive) m.rest = 0; }
      const d = Math.hypot(p.pos.x - m.x, p.pos.z - m.z);
      if (d > 48) { m.warn += dt; if (m.warn > 0.2) G.ui.hint('Get back in the ring!', 1); if (m.warn > 5 || d > 80) this.end('left'); } else m.warn = 0;
      if (Math.random() < dt * 8) { const a = rand(TAU); G.fx.spark(m.x + Math.cos(a) * 46, Math.max(heightAt(m.x + Math.cos(a) * 46, m.z + Math.sin(a) * 46), 0) + rand(0.3, 2.5), m.z + Math.sin(a) * 46, 0xffd23f, 1.2, 0.8); }
      G.ui.modeBar(`Arena Rush · Wave ${Math.max(1, m.wave)}`, m.left > 0 ? `${m.left} left` : 'Get ready…');
    } else if (m.id === 'trial') {
      if (!G.vehicle || G.vehicle.type !== 'plane') { this.end('left'); return; }
      if (m.started && m.t > 300) { this.end('time'); return; }
      G.ui.modeBar(`Sky Trial · ${m.rings}/${m.need} rings`, m.started ? fmtTime(m.t) : 'Fly through a ring to start');
    } else if (m.id === 'rush') {
      if (m.next > 0) {
        m.next -= dt;
        if (m.next <= 0) {
          m.i++;
          if (m.i >= BOSS_ORDER.length) { this.end('win'); return; }
          const id = BOSS_ORDER[m.i], [ax, az, ar] = POI.arenas[id];
          if (G.vehicle) G.vehicles.exit();
          G.travel?.(ax, az + ar * 0.8, 0);
          p.hp = p.maxHp; p.cleanse();
          G.ui.announce(`BOSS ${m.i + 1} OF ${BOSS_ORDER.length}`, BOSSES[id].name, 2.2);
        }
      }
      G.ui.modeBar(`Boss Rush · ${m.beat}/${BOSS_ORDER.length}`, fmtTime(m.t));
    }
  }

  // ═════════ scoreboards ═════════
  score(mode) { const s = this.G.save; return mode === 'power' ? this.G.loot.score() : s.best[mode] || 0; }
  /** rival rangers: steady targets that shuffle a little each week */
  rivals(mode) {
    const r = rng(weekKey() + mode);
    return RIVALS.map(([name, f]) => {
      const w = f * (0.9 + r() * 0.2);
      const v = mode === 'arena' ? Math.round(3 + w * 14) : mode === 'trial' ? Math.round((104 - w * 34) * 10) / 10 : mode === 'rush' ? clamp(Math.round(w * 4.3), 1, 5) : Math.round(180 + w * 2100);
      return { name, score: v, npc: true };
    });
  }
  board(mode) {
    const s = this.G.save, lower = !!(MODES[mode] && MODES[mode].lower);
    const rows = this.rivals(mode);
    for (const row of this.cloud.rows) { if (row.uid === this.cloud.uid) continue; let v = Number(row[mode]) || 0;
      // shared rows are other people's data: keep them inside what the game can really produce
      if (mode === 'arena') v = Math.round(clamp(v, 0, 300)); else if (mode === 'trial') v = v && v < 25 ? 0 : Math.min(v, 3600); else if (mode === 'rush') v = Math.round(clamp(v, 0, BOSS_ORDER.length)); else v = Math.round(clamp(v, 0, 20000));
      if (v > 0) rows.push({ name: String(row.name || 'Ranger').replace(/[^\w .'!-]/g, '').slice(0, 20) || 'Ranger', score: v, real: true });
    }
    const mine = this.score(mode);
    rows.push({ name: s.callsign, score: mine, you: true, none: !mine });
    rows.sort((a, b) => (a.none ? 1 : b.none ? -1 : lower ? a.score - b.score : b.score - a.score));
    rows.forEach((r, i) => { r.place = i + 1; });
    return rows;
  }
  rank(mode) {
    const rows = this.board(mode), i = rows.findIndex((r) => r.you);
    return { place: i + 1, of: rows.length, next: i > 0 ? rows[i - 1] : null };
  }
  fmt(mode, v) { return !v ? '—' : mode === 'trial' ? fmtTime(v) : mode === 'arena' ? `${v} waves` : mode === 'rush' ? `${v} bosses` : String(v); }

  // ═════════ shared scoreboard + cloud backup (only where the page provides them) ═════════
  async _connect() {
    const c = this.cloud;
    try {
      if (!window.claude || !window.claude.use) return;
      c.state = 'connecting';
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) { c.state = 'off'; return; }
      const uid = await user.id();
      if (!uid) { c.state = 'off'; return; }
      c.db = db; c.uid = uid; c.state = 'on';
      this.fetch();
      try { const snap = await db.doc(`data/users/${uid}/save`).get(); if (snap.exists && !snap.metadata.fromCache) { const d = snap.data(); c.backup = { code: String(d.code || ''), level: d.level | 0, played: Number(d.played) || 0, slot: d.slot | 0, t: Number(d.t) || 0 }; } } catch { /* no backup yet */ }
    } catch { c.state = 'off'; }
  }
  async fetch() {
    const c = this.cloud, G = this.G;
    if (!c.db || c.fetching || (c.at && Date.now() - c.at < 30000)) return;
    c.fetching = true;
    const timer = setTimeout(() => { c.fetching = false; }, 10000);
    try {
      const snap = await c.db.collection('scores').limit(200).get();
      c.rows = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      c.at = Date.now();
      if (G.ui.hubOpen && G.ui.tab === 'ranks') G.ui.renderHub();
    } catch { /* offline: rivals only */ }
    clearTimeout(timer); c.fetching = false;
  }
  async submit(force) {
    const c = this.cloud, s = this.G.save;
    if (!c.db || c.posting) return;
    const row = { name: s.callsign, arena: s.best.arena || 0, trial: s.best.trial || 0, rush: s.best.rush || 0, power: this.G.loot.score(), level: s.level, t: Date.now() };
    const key = JSON.stringify([row.name, row.arena, row.trial, row.rush, Math.round(row.power / 25)]);
    if (key === c.lastKey && !force) return;
    c.posting = true;
    try { await c.db.doc(`scores/${c.uid}`).set(row); c.lastKey = key; } catch { /* read-only viewers simply keep local scores */ }
    c.posting = false;
  }
  /** mark the save as changed; a copy goes to the private cloud slot a little later */
  touch() { const c = this.cloud; if (!c.db) return; c.dirty = true; c.saveAt = Math.max(c.saveAt, this.G.time + 20); }
  async _backup() {
    const c = this.cloud, s = this.G.save;
    c.busy = true; c.dirty = false; c.saveAt = this.G.time + 120;
    try {
      const doc = { code: Save.export(), level: s.level, played: Math.round(s.played), slot: Save.slot, t: Date.now() };
      await c.db.doc(`data/users/${c.uid}/save`).set(doc);
      c.backup = doc; c.saved = Date.now();
    } catch { c.failed = true; }
    c.busy = false;
  }
  backupNow() { const c = this.cloud; if (!c.db || c.busy) return false; this._backup().then(() => { if (this.G.ui.hubOpen) this.G.ui.renderHub(); }); return true; }
  /** replace the current slot with the cloud copy */
  restore() {
    const c = this.cloud;
    if (!c.backup || !c.backup.code) return false;
    if (!Save.import(c.backup.code)) return false;
    try { location.reload(); } catch { /* ignore */ }
    return true;
  }
}
