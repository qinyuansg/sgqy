// ─────────────────────────────────────────────────────────────
// loot — randomly rolled weapons (type × rarity × element ×
// perks), capsule drops, the backpack, salvage and upgrades
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { WEAPONS, WEAPON_ORDER, WEAPON_MAX, RARITY, PERKS, NAME_BITS, EL_ORDER, ELEMENTS, MONSTERS, ZONES, weaponPower, weaponUpCost, weaponStats } from './config.js';
import { rand, pick, clamp, TAU, randInt } from './util.js';
import { heightAt, zoneAt, waterLevel } from './world.js';
import * as Models from './models.js';
import * as Models2 from './models2.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
export const BAG = 30;

export class Loot {
  constructor(G) {
    this.G = G;
    this.caps = [];             // capsules lying in the world
    this.pity = 0;              // kills since the last capsule
  }

  // ---------- rolling ----------
  /** o: { tier, minRar, type, el, rar } */
  roll(o = {}) {
    const s = this.G.save, tier = clamp(o.tier ?? this.tier(), 1, 10);
    const types = WEAPON_ORDER.filter((t) => WEAPONS[t].level <= s.level + 2);
    const type = o.type || pick(types.length ? types : ['blaster']);
    let rar = o.rar;
    if (rar === undefined) {
      const w = RARITY.map((r, i) => (i < (o.minRar || 0) ? 0 : r.w * (1 + tier * 0.22 * i)));
      let roll = Math.random() * w.reduce((a, b) => a + b, 0);
      rar = w.findIndex((x) => (roll -= x) <= 0); if (rar < 0) rar = 0;
    }
    const el = o.el || (Math.random() < 0.26 + rar * 0.12 ? pick(EL_ORDER) : 'goo');
    const pool = Object.keys(PERKS).filter((p) => !PERKS[p].kinds || PERKS[p].kinds.includes(WEAPONS[type].kind));
    const perks = [];
    while (perks.length < RARITY[rar].perks && pool.length) perks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const lvl = clamp(Math.round(tier * 0.55 + rand(-0.8, 0.8)), 1, WEAPON_MAX - 2);
    const elName = el !== 'goo' ? ELEMENTS[el].name + ' ' : '';
    const name = rar >= 4 ? `${pick(NAME_BITS.pre)}${pick(NAME_BITS.post).toLowerCase()}` : `${rar >= 2 ? pick(NAME_BITS.pre) + ' ' : ''}${elName}${WEAPONS[type].name}`;
    return { uid: ++s.uid, type, rar, el, lvl, perks, name, fresh: true };
  }
  /** how dangerous is the place the hero is standing? */
  tier() { const z = ZONES[zoneAt(this.G.targetPos.x, this.G.targetPos.z)]; return Math.max(1, Math.min(10, (z ? z.tier : 1))); }

  get(uid) { return this.G.save.inv.find((i) => i.uid === uid) || null; }
  equipped() { const s = this.G.save; return this.get(s.loadout[s.slot]) || this.get(s.loadout.find(Boolean)) || s.inv[0]; }
  isEquipped(uid) { return this.G.save.loadout.includes(uid); }
  power(it) { return weaponPower(it); }
  /** the ranger's overall power score */
  score() {
    const s = this.G.save, eq = s.loadout.map((u) => this.get(u)).filter(Boolean).map(weaponPower).sort((a, b) => b - a);
    return Math.round((eq[0] || 0) + (eq[1] || 0) * 0.4 + (eq[2] || 0) * 0.2 + s.level * 9 + (s.skills.agi + s.skills.str + s.skills.int) * 5 + s.modules.length * 9 + s.cores.length * 25);
  }

  /** put an item in the backpack. Returns what happened: 'equipped' | 'bag' | 'salvaged' */
  add(it, announce = true) {
    const G = this.G, s = G.save;
    let res = 'bag';
    if (s.inv.length >= BAG) {
      // make room: salvage the weakest thing that is not equipped
      const spare = s.inv.filter((i) => !this.isEquipped(i.uid)).sort((a, b) => weaponPower(a) - weaponPower(b))[0];
      if (spare && weaponPower(spare) < weaponPower(it)) this.salvage(spare.uid, true);
      else { s.parts.scrap += RARITY[it.rar].salvage; if (announce) G.ui.toast(`Backpack full: +${RARITY[it.rar].salvage} scrap`, 'gear'); return 'salvaged'; }
    }
    s.inv.push(it);
    const empty = s.loadout.indexOf(0);
    const auto = s.diff === 'easy' || s.settings.autoEquip, before = weaponPower(this.equipped());
    if (empty >= 0) { s.loadout[empty] = it.uid; res = 'equipped'; if (auto && weaponPower(it) > before) s.slot = empty; }
    else if (auto) {
      // little heroes never have to open a menu: better gear goes straight into the weakest slot
      let worst = 0; for (let i = 1; i < 3; i++) if (weaponPower(this.get(s.loadout[i])) < weaponPower(this.get(s.loadout[worst]))) worst = i;
      if (weaponPower(it) > weaponPower(this.get(s.loadout[worst])) * 1.1) { s.loadout[worst] = it.uid; res = 'equipped'; if (weaponPower(it) > before) s.slot = worst; }
    }
    if (it.rar >= 4) s.stats.legendary++;
    if (announce) {
      const r = RARITY[it.rar];
      G.ui.lootToast(it, res);
      G.audio.sfx(it.rar >= 3 ? 'legend' : 'chest', { pitch: 1 + it.rar * 0.08 });
      if (it.rar >= 3) { G.ui.announce(`${r.name.toUpperCase()}!`, it.name, 2.4); G.bolt.cheer(); }
    }
    G.player.refreshWeapon(false);
    G.saveSoon();
    return res;
  }
  equip(uid, slot) {
    const s = this.G.save, it = this.get(uid); if (!it) return;
    const from = s.loadout.indexOf(uid);
    if (from >= 0) s.loadout[from] = s.loadout[slot];
    s.loadout[slot] = uid; it.fresh = false;
    if (!s.loadout[s.slot]) s.slot = slot;
    this.G.player.refreshWeapon(); this.G.audio.sfx('swap'); this.G.saveSoon();
  }
  salvage(uid, quiet) {
    const G = this.G, s = G.save, i = s.inv.findIndex((x) => x.uid === uid);
    if (i < 0 || this.isEquipped(uid) || s.inv.length <= 1) return 0;
    const it = s.inv[i], n = RARITY[it.rar].salvage + (it.lvl - 1) * 2;
    s.inv.splice(i, 1); s.parts.scrap += n;
    if (!quiet) { G.audio.sfx('part'); G.ui.toast(`+${n} scrap`, 'gear'); }
    G.saveSoon();
    return n;
  }
  /** sell every unequipped item at or below a rarity */
  salvageAll(maxRar) {
    const s = this.G.save; let n = 0;
    for (const it of [...s.inv]) if (!this.isEquipped(it.uid) && it.rar <= maxRar) n += this.salvage(it.uid, true);
    if (n) { this.G.audio.sfx('part'); this.G.ui.toast(`+${n} scrap`, 'gear'); }
    return n;
  }
  canUpgrade(it) { const c = weaponUpCost(it), s = this.G.save; return it.lvl < WEAPON_MAX && s.coins >= c.coins && s.parts.scrap >= c.scrap; }
  upgrade(uid) {
    const G = this.G, s = G.save, it = this.get(uid);
    if (!it || !this.canUpgrade(it)) { G.audio.sfx('deny'); return false; }
    const c = weaponUpCost(it);
    s.coins -= c.coins; s.parts.scrap -= c.scrap; it.lvl++;
    G.audio.sfx('buy'); G.player.refreshWeapon(false); G.saveSoon();
    return true;
  }
  /** capsule machine: three choices, keep one */
  offer(minRar = 0) { const out = []; for (let i = 0; i < 3; i++) out.push(this.roll({ tier: Math.max(this.tier(), Math.ceil(this.G.save.level / 3)), minRar: i === 0 ? Math.max(minRar, 1) : minRar })); return out; }

  // ---------- drops ----------
  /** everything a popped monster leaves behind */
  drop(e, o = {}) {
    const G = this.G, def = e.def, pl = G.player, s = G.save;
    const big = e.type === 'brute' || e.type === 'golem';
    const lucky = o.item && o.item.perks && o.item.perks.includes('lucky') ? 1.5 : 1;
    const [a, b] = def.coins;
    const low = pl.hp < pl.maxHp * 0.6;
    G.pickups.loot(e.pos, { coins: Math.round(rand(a, b) * (e.elite ? 3 : 1) * lucky), parts: big || e.elite ? 2 : Math.random() < 0.24 ? 1 : 0, scrap: Math.random() < 0.3 ? 1 : 0, heart: low && Math.random() < 0.16, orbs: (low ? 0.4 : 0.1) + (o.weak ? 0.5 : 0) > Math.random() ? 1 : 0 });
    this.pity++;
    const chance = (e.elite ? 0.4 : big ? 0.18 : 0.022) + Math.min(0.2, Math.max(0, this.pity - 26) * 0.012);
    if (Math.random() < chance && !e.wave && !e.tutorial) { this.pity = 0; this.capsule(e.pos, { minRar: e.elite ? 1 : 0 }); }
  }
  /** a capsule you can walk into */
  capsule(pos, o = {}) {
    const G = this.G, it = this.roll(o), r = RARITY[it.rar];
    const mesh = Models2.capsule(r.color), beam = Models.beam(r.color, 0.7, 18 + it.rar * 8);
    const a = rand(TAU), d = o.spread ?? 2.5, x = pos.x + Math.cos(a) * d, z = pos.z + Math.sin(a) * d, y = Math.max(heightAt(x, z), waterLevel(x));
    mesh.position.set(pos.x, pos.y + 1.5, pos.z); beam.position.set(x, y, z); beam.visible = false;
    G.scene.add(mesh, beam);
    this.caps.push({ it, mesh, beam, x, y, z, t: 0, from: new THREE.Vector3(pos.x, pos.y + 1.5, pos.z) });
    G.audio.sfx('drop', { at: pos });
    return it;
  }
  bossDrop(pos, n, def) {
    for (let i = 0; i < n; i++) this.capsule(pos, { minRar: i === 0 ? 3 : 2, tier: 10, spread: 5 + i * 2, el: def && i === 0 ? def.el : undefined });
    this.G.save.crates += 1;
  }

  update(dt) {
    const G = this.G, tp = G.targetPos;
    for (let i = this.caps.length - 1; i >= 0; i--) {
      const c = this.caps[i]; c.t += dt;
      const k = Math.min(1, c.t / 0.6), m = c.mesh;
      m.position.set(c.from.x + (c.x - c.from.x) * k, c.from.y + (c.y + 1.1 - c.from.y) * k + Math.sin(k * Math.PI) * 3 + (k >= 1 ? Math.sin(c.t * 2.4) * 0.15 : 0), c.from.z + (c.z - c.from.z) * k);
      m.rotation.y = c.t * 2; m.rotation.z = Math.sin(c.t * 1.7) * 0.2;
      c.beam.visible = k >= 1;
      if (k >= 1 && Math.random() < dt * 6) G.fx.spark(c.x + rand(-0.5, 0.5), c.y + rand(0.5, 2), c.z + rand(-0.5, 0.5), RARITY[c.it.rar].color, 0.8, 0.5);
      const d = Math.hypot(tp.x - c.x, tp.z - c.z);
      if ((k >= 1 && d < (G.vehicle ? 5 : 2.4) && Math.abs(tp.y - c.y) < 7) || c.t > 240) {
        G.scene.remove(m, c.beam); this.caps.splice(i, 1);
        if (c.t <= 240) { G.fx.confetti(_v.set(c.x, c.y + 1.5, c.z), 20 + c.it.rar * 10); G.fx.flash(_v, RARITY[c.it.rar].color, 3, 0.3, 20); this.add(c.it); G.bus.emit('crate', c.it); G.save.stats.crates++; }
      }
    }
  }
  /** nearest capsule, for the compass */
  nearest() { let best = null, bd = 80; for (const c of this.caps) { const d = Math.hypot(this.G.targetPos.x - c.x, this.G.targetPos.z - c.z); if (d < bd) { bd = d; best = c; } } return best; }

  describe(it) {
    const w = WEAPONS[it.type], st = weaponStats(it);
    return { name: it.name, type: w.name, rar: RARITY[it.rar], el: it.el !== 'goo' ? ELEMENTS[it.el] : null, lvl: it.lvl, power: weaponPower(it), dmg: Math.round(st.dmg * (w.kind === 'beam' || w.kind === 'flame' ? 1 : w.pellets)), rate: w.kind === 'beam' || w.kind === 'flame' ? 'stream' : st.rate.toFixed(1) + '/s', crit: Math.round(st.crit * 100), perks: it.perks.map((p) => PERKS[p]), blurb: w.blurb, perSec: w.kind === 'beam' || w.kind === 'flame' };
  }
}
