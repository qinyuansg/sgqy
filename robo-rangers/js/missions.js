// ─────────────────────────────────────────────────────────────
// missions — the story chain, rotating bounties, badges and the
// daily gift. Also answers "where should the hero go next?"
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { STORY, BOUNTIES, BADGES, DAILY, NESTS, POI, PARTS } from './config.js';
import { heightAt, isleAt, onMoon, DOCKS } from './world.js';
import { dist2, pick } from './util.js';

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function rewardText(r) {
  const out = [];
  if (r.coins) out.push(`+${r.coins} coins`);
  if (r.xp) out.push(`+${r.xp} XP`);
  for (const k in PARTS) if (r[k]) out.push(`+${r[k]} ${PARTS[k].name.toLowerCase()}`);
  if (r.crate) out.push(`+${r.crate} weapon capsule${r.crate > 1 ? 's' : ''}`);
  return out.join(' · ');
}

export class Missions {
  constructor(G) {
    this.G = G;
    this.t = 1; this.wait = 0;
    this._mark = new THREE.Vector3();
    const s = G.save, b = G.bus;
    s.bounties = s.bounties.filter((x) => BOUNTIES.some((d) => d.id === x.id));
    while (s.bounties.length < 3) this._newBounty();
    b.on('kill', (k) => {
      if (this.goal?.t === 'kill') s.storyProg++;
      this._bounty('kill', 1); this._bounty('kill:' + k.type, 1);
      if (k.source === 'bump') this._bounty('bump', 1);
    });
    b.on('coin', (n) => this._bounty('coin', n));
    b.on('chest', () => this._bounty('chest', 1));
    b.on('rescue', () => this._bounty('rescue', 1));
    b.on('combo', (n) => this._bounty('combo', n));
    b.on('ring', () => { if (this.goal?.t === 'rings') s.storyProg++; this._bounty('ring', 1); });
  }

  get current() { return STORY[this.G.save.story] || null; }
  get goal() { return this.current?.goal || null; }

  /** { have, need } for counting goals, else null */
  progress() {
    const g = this.goal, s = this.G.save;
    if (!g) return null;
    if (g.t === 'kill' || g.t === 'rings') return { have: Math.min(s.storyProg, g.n), need: g.n };
    if (g.t === 'allNests') return { have: s.nests.length, need: NESTS.length };
    return null;
  }

  _done(g) {
    const s = this.G.save;
    switch (g.t) {
      case 'kill': case 'rings': return s.storyProg >= g.n;
      case 'card': return s.cards.includes(g.id);
      case 'build': return s.modules.includes(g.id);
      case 'ride': return s.rides.includes(g.id);
      case 'nest': return g.zone ? NESTS.some((n) => n.zone === g.zone && s.nests.includes(n.id)) : s.nests.includes(g.id);
      case 'skill': return s.skills.agi + s.skills.str + s.skills.int > 0;
      case 'nukeShield': return s.shieldDown;
      case 'boss': return s.kingDown;
      case 'allNests': return s.nests.length >= NESTS.length;
      case 'visit': return s.isles.includes(g.isle);
      case 'bossIsle': return s.bosses.includes(g.id);
    }
    return false;
  }

  give(r) {
    const G = this.G;
    if (r.coins) G.addCoins(r.coins, null, true);
    if (r.xp) G.addXp(r.xp, true);
    for (const k in PARTS) if (r[k]) G.addPart(k, r[k]);
    if (r.crate) { G.save.crates += r.crate; G.ui.toast(`+${r.crate} weapon capsule${r.crate > 1 ? 's' : ''}! Open it in the Arsenal`, 'gift', { cls: 'badge' }); G.ui.dot?.(); }
  }

  _complete(m) {
    const G = this.G, s = G.save;
    this.give(m.reward);
    s.story++; s.storyProg = 0;
    G.audio.sfx('mission');
    G.ui.announce('MISSION DONE!', rewardText(m.reward), 2.8);
    G.ui.missionPing();
    G.bolt.cheer();
    this.wait = 3.4;
    G.meta.addStars(15);
    G.squad.sync();
    G.saveSoon();
  }

  /** Bolt explains the mission that is now active */
  brief(urgent = true) {
    const G = this.G, m = this.current;
    const say = () => { if (m) G.bolt.say(m.bolt, 6, urgent); else G.bolt.say('Every island is safe! Try Arena Rush or Boss Rush from the menu.', 6, urgent); };
    // a new chapter may open with a scene between the rangers
    if (m && m.scene && !G.story.seen(m.scene)) G.story.play(m.scene, say); else say();
  }

  update(dt) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.brief(); return; }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    const m = this.current;
    if (m && this._done(m.goal)) this._complete(m);
    this._badges();
  }

  // ---------- where to go ----------
  /** world position of the current objective, or null */
  markPos() {
    const G = this.G, g = this.goal, v = this._mark;
    if (!g || this.wait > 0) return null;
    const tp = G.targetPos, nests = G.enemies.nests;
    const nestMark = (n) => v.set(n.pos.x, n.core.y + 2, n.pos.z);
    const nearestNest = (zone) => {
      let best = null, bd = 1e9;
      for (const n of nests) { if (!n.alive || (zone && n.def.zone !== zone)) continue; const d = dist2(n.pos.x, n.pos.z, tp.x, tp.z); if (d < bd) { bd = d; best = n; } }
      return best ? nestMark(best) : null;
    };
    // objectives on another island: point at the boat, the dock or the rocket first
    const route = (x, y, z) => {
      const veh = G.vehicle, moonT = onMoon(x), moonP = onMoon(tp.x);
      if (moonT !== moonP) { const r = moonP ? POI.moonLanding : POI.rocket; return v.set(r[0], heightAt(r[0], r[1]) + 16, r[1]); }
      if (moonT || (veh && (veh.type === 'boat' || veh.flying))) return v.set(x, y, z);
      const here = isleAt(tp.x, tp.z), there = isleAt(x, z);
      if (!here || !there || here === there) return v.set(x, y, z);
      const boat = G.vehicles.by.boat, d = DOCKS[here];
      if (d && Math.hypot(boat.pos.x - d.boat[0], boat.pos.z - d.boat[1]) > 45) return v.set(d.tip[0], 5, d.tip[1]);
      return v.set(boat.pos.x, 5, boat.pos.z);
    };
    switch (g.t) {
      case 'visit': {
        if (g.isle === 'moon') return route(POI.moonLanding[0], 20, POI.moonLanding[1]);
        const d = DOCKS[g.isle]; return route(d.tip[0], 6, d.tip[1]);
      }
      case 'bossIsle': { const a = POI.arenas[g.id]; return route(a[0], a[3] + 14, a[1]); }
      case 'kill': {
        let best = null, bd = 160;
        for (const e of G.enemies.list) { if (!e.alive || e.immune) continue; const d = e.pos.distanceTo(tp); if (d < bd) { bd = d; best = e; } }
        return best ? v.set(best.pos.x, best.pos.y + best.height + 1.2, best.pos.z) : null;
      }
      case 'card': {
        const p = G.pickups.cardPos(g.id);
        if (p) return v.set(p.x, p.y + 3.4, p.z);
        const n = nests.find((k) => k.def.card === g.id && k.alive);
        return n ? nestMark(n) : null;
      }
      case 'build': return v.set(POI.workshop[0] + 8, heightAt(POI.workshop[0] + 8, POI.workshop[1] + 8) + 3, POI.workshop[1] + 8);
      case 'ride': {
        const veh = G.vehicles.by[g.id];
        return G.vehicle === veh ? null : v.set(veh.pos.x, veh.pos.y + 4.5, veh.pos.z);
      }
      case 'nest': {
        if (g.zone) return nearestNest(g.zone);
        const n = nests.find((k) => k.id === g.id);
        return n && n.alive ? route(n.pos.x, n.core.y + 2, n.pos.z) : null;
      }
      case 'rings': {
        if (G.airborne) { const r = G.pickups.nextRing(); return r ? v.copy(r.pos) : null; }
        const veh = G.vehicle && (G.vehicle.type === 'plane' || G.vehicle.type === 'heli') ? null : G.vehicles.by.plane;
        return veh ? v.set(veh.pos.x, veh.pos.y + 4.5, veh.pos.z) : null;
      }
      case 'nukeShield': {
        const dx = tp.x - POI.crater[0], dz = tp.z - POI.crater[1], d = Math.hypot(dx, dz) || 1;
        const x = POI.crater[0] + (dx / d) * 96, z = POI.crater[1] + (dz / d) * 96;
        return v.set(x, Math.max(heightAt(x, z), 0) + 10, z);
      }
      case 'boss': {
        const k = G.enemies.king;
        return k ? v.set(k.pos.x, k.pos.y + 11, k.pos.z) : v.set(POI.crater[0], heightAt(POI.crater[0], POI.crater[1]) + 8, POI.crater[1]);
      }
      case 'allNests': { const m = nearestNest(null); return m ? route(m.x, m.y, m.z) : null; }
    }
    return null;
  }

  // ---------- bounties ----------
  _bountyOk(def) {
    const freed = this.G.save.nests.length;
    if (def.ev === 'rescue' || def.ev === 'kill:brute' || def.ev === 'ring') return freed >= 2;
    return true;
  }
  _newBounty() {
    const s = this.G.save, have = s.bounties.map((b) => b.id);
    let pool = BOUNTIES.filter((b) => !have.includes(b.id) && this._bountyOk(b));
    if (!pool.length) pool = BOUNTIES.filter((b) => !have.includes(b.id));
    const def = pick(pool);
    const tier = Math.min(2, Math.floor(s.bountySeed / 4));
    s.bountySeed++;
    s.bounties.push({ id: def.id, tier, prog: 0 });
  }
  _bounty(ev, n) {
    const G = this.G, s = G.save;
    let done = null;
    for (const b of s.bounties) {
      const def = BOUNTIES.find((d) => d.id === b.id);
      if (!def || def.ev !== ev) continue;
      b.prog = def.max ? Math.max(b.prog, n) : b.prog + n;
      if (b.prog >= def.n[b.tier]) done = b;
    }
    if (!done) return;
    const def = BOUNTIES.find((d) => d.id === done.id);
    const reward = Math.round(def.reward * (1 + done.tier * 0.5));
    s.bounties.splice(s.bounties.indexOf(done), 1);
    this._newBounty();
    G.addCoins(reward, null, true);
    G.ui.toast(`Bounty done! +${reward}`, 'star', { cls: 'badge' });
    G.audio.sfx('mission', { vol: 0.7 });
  }
  bountyList() {
    return this.G.save.bounties.map((b) => {
      const def = BOUNTIES.find((d) => d.id === b.id), need = def.n[b.tier];
      return { text: def.text(need), prog: Math.min(Math.floor(b.prog), need), need, reward: Math.round(def.reward * (1 + b.tier * 0.5)) };
    });
  }

  // ---------- badges ----------
  stat(name) {
    const s = this.G.save;
    switch (name) {
      case 'cards': return s.cards.length;
      case 'modules': return s.modules.length;
      case 'nests': return s.nests.length;
      case 'rides': return s.rides.length;
      case 'level': return s.level;
      case 'isles': return s.isles.length;
      case 'locks': return s.locks.length;
      case 'lit': return s.lit.length;
      case 'bosses': return s.bosses.length + (s.kingDown ? 1 : 0);
      default: return s.stats[name] || 0;
    }
  }
  _badges() {
    const G = this.G, s = G.save;
    for (const b of BADGES) {
      if (s.badges.includes(b.id) || this.stat(b.stat) < b.n) continue;
      s.badges.push(b.id);
      G.addCoins(50, null, true);
      G.ui.toast(`Badge: ${b.name}`, 'trophy', { cls: 'badge' });
      G.audio.sfx('badge');
      break;                                   // one per tick so toasts do not pile up
    }
  }

  // ---------- daily gift ----------
  /** returns { day, coins, streak } once per calendar day, else null */
  checkDaily() {
    const s = this.G.save, now = new Date(), today = dayKey(now);
    if (s.daily.last === today) return null;
    const yesterday = dayKey(new Date(now.getTime() - 864e5));
    s.daily.streak = s.daily.last === yesterday ? s.daily.streak + 1 : 1;
    s.daily.last = today;
    s.stats.streak = Math.max(s.stats.streak, s.daily.streak);
    const day = (s.daily.streak - 1) % DAILY.length;
    return { day, coins: DAILY[day], streak: s.daily.streak };
  }
}
