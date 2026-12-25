// ─────────────────────────────────────────────────────────────
// ui — HUD, minimap, objective marker, title screen, the hub
// menu (missions / skills / robot / blasters / style / cards /
// badges / map / settings) and pop-ups
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import {
  CARDS, CARD_ORDER, MODULES, MODULE_ORDER, PARTS, SKILLS, WEAPONS, WEAPON_ORDER, WEAPON_MAX, weaponDmgMul, weaponUpCost,
  HATS, PAINTS, STORY, BADGES, DIFF, ZONES, VEHICLES, NESTS, POI, DAILY, xpNeed, rankFor,
} from './config.js';
import { zoneAt } from './world.js';
import { clamp, fmt } from './util.js';
import { rewardText } from './missions.js';

const INK = '#14224a';
const S = (w = 2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
// icon bodies — drawn on a 24 × 24 grid
const ICONS = {
  heart: '<path d="M12 21C5 15.5 2 12 2 8.2 2 5.3 4.2 3 7 3c1.900 0 3.700 1 5 2.800C13.300 4 15.100 3 17 3c2.800 0 5 2.300 5 5.200 0 3.800-3 7.300-10 12.800z"/>',
  coin: `<circle cx="12" cy="12" r="10" fill="#ffc928" ${S(2.5)}/><circle cx="12" cy="12" r="5.500" fill="none" stroke="${INK}" stroke-width="2" opacity=".45"/>`,
  gear: `<g fill="#ffd23f" ${S(1.6)}><rect x="10" y="1" width="4" height="22" rx="1"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(45 12 12)"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(90 12 12)"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(135 12 12)"/><circle cx="12" cy="12" r="7.500"/></g><circle cx="12" cy="12" r="3" fill="${INK}"/>`,
  chip: `<path d="M8 2v4M12 2v4M16 2v4M8 18v4M12 18v4M16 18v4M2 8h4M2 12h4M2 16h4M18 8h4M18 12h4M18 16h4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><rect x="5" y="5" width="14" height="14" rx="3" fill="#58d16a" ${S()}/><rect x="9" y="9" width="6" height="6" rx="1" fill="${INK}" opacity=".6"/>`,
  cell: `<rect x="7" y="5" width="10" height="17" rx="2.500" fill="#35e4ff" ${S()}/><rect x="10" y="2" width="4" height="3" rx="1" fill="${INK}"/><path d="M13 9l-3 5h2.500l-1 4 3.500-5.500h-2.500z" fill="${INK}"/>`,
  cog: '<g><rect x="10" y="1" width="4" height="22" rx="1"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(45 12 12)"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(90 12 12)"/><rect x="10" y="1" width="4" height="22" rx="1" transform="rotate(135 12 12)"/><circle cx="12" cy="12" r="7.500"/></g><circle cx="12" cy="12" r="3" fill="#fff" opacity=".9"/>',
  star: '<path d="M12 2l3.100 6.300 6.900 1-5 4.900 1.200 6.900L12 17.800l-6.200 3.300L7 14.200 2 9.300l6.900-1z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7.500a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.600"/>',
  check: '<path d="M4 12.500l5 5L20 6.500" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  fire: '<path d="M12 1l2.400 6.200L20.500 4l-3.200 6.100L24 12l-6.700 1.900 3.200 6.100-6.100-3.200L12 23l-2.400-6.200L3.500 20l3.200-6.100L0 12l6.700-1.900L3.500 4l6.100 3.200z"/>',
  up: '<path d="M12 3l8 9h-5v9H9v-9H4z"/>',
  down: '<path d="M12 21l8-9h-5V3H9v9H4z"/>',
  swap: '<path d="M4 9h13l-3.500-4M20 15H7l3.500 4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  atom: '<circle cx="12" cy="12" r="2.600"/><g fill="none" stroke="currentColor" stroke-width="1.900"><ellipse cx="12" cy="12" rx="10.500" ry="4.200"/><ellipse cx="12" cy="12" rx="10.500" ry="4.200" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10.500" ry="4.200" transform="rotate(120 12 12)"/></g>',
  car: '<path d="M2 15.500v-4l3.500-1 2.500-4h7l3 4 4 1v4z"/><circle cx="7" cy="16.500" r="3"/><circle cx="17" cy="16.500" r="3"/>',
  tank: '<rect x="2" y="13" width="20" height="7" rx="3.500"/><rect x="6" y="8" width="9" height="6" rx="2"/><rect x="14" y="9.500" width="9" height="2.500" rx="1"/>',
  heli: '<rect x="2" y="3" width="17" height="2" rx="1"/><rect x="9.500" y="4" width="2" height="4"/><path d="M4 12a6 5 0 0 1 6-5h3a5 5 0 0 1 5 5v1l4 1v2h-6l-2 2H8a4 4 0 0 1-4-4z"/><rect x="6" y="20" width="12" height="1.800" rx=".9"/>',
  plane: '<path d="M22 12c0 1.200-2 2-4 2h-3.500L9 21H6.500l3-7H5l-2 2.500H1.500l1-4.500-1-4.500H3L5 10h4.500l-3-7H9l5.500 7H18c2 0 4 .8 4 2z"/>',
  wheel: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="2.600"/><path d="M12 12L4 10M12 12l8-2M12 12v9" stroke="currentColor" stroke-width="2.600" fill="none"/>',
  exit: '<path d="M10 4H5v16h5M10 12h10m-4-4.500l4.500 4.500-4.500 4.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  wrench: '<path d="M21 6.500a5.500 5.500 0 0 1-7.600 5.100L6.500 18.500a2.100 2.100 0 0 1-3-3l6.900-6.900A5.500 5.500 0 0 1 17.500 3l-3 3 1 2.500 2.500 1z"/>',
  flag: '<path d="M5 2v20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M6.500 3.500h12l-3 4.500 3 4.500h-12z"/>',
  trophy: '<path d="M7 3h10v5a5 5 0 0 1-10 0z"/><path d="M7 4.500H3.500V7A3.500 3.500 0 0 0 7 10.500M17 4.500h3.500V7a3.500 3.500 0 0 1-3.500 3.500" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.500" y="12.500" width="3" height="4.500"/><rect x="7" y="17" width="10" height="3.500" rx="1"/>',
  card: '<rect x="5" y="2.500" width="14" height="19" rx="2.500"/><circle cx="12" cy="10" r="3.200" fill="#fff" opacity=".85"/><rect x="8" y="15.500" width="8" height="2" rx="1" fill="#fff" opacity=".85"/>',
  pin: `<path d="M12 23L4.600 12.500a8.500 8.500 0 1 1 14.800 0z"/><circle cx="12" cy="9" r="3.200" fill="${INK}"/>`,
  hat: '<path d="M12 3l6.500 16h-13z"/><rect x="3.500" y="18.500" width="17" height="3.500" rx="1.700"/><circle cx="12" cy="3" r="2.200"/>',
  zap: '<path d="M13.500 1L4 13.500h6L8.500 23 20 9.500h-6.500z"/>',
  strong: '<rect x="1.500" y="8" width="3.500" height="8" rx="1.500"/><rect x="19" y="8" width="3.500" height="8" rx="1.500"/><rect x="5" y="5" width="3.500" height="14" rx="1.500"/><rect x="15.500" y="5" width="3.500" height="14" rx="1.500"/><rect x="8" y="10.500" width="8" height="3"/>',
  bulb: '<path d="M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2z"/><rect x="8.500" y="18.500" width="7" height="2" rx="1"/><rect x="10" y="21" width="4" height="1.800" rx=".9"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1.500"/><rect x="4.500" y="13.500" width="15" height="8" rx="1.500"/><path d="M12 8C9 3 4.500 4 6 7c.5 1 6 1 6 1zm0 0c3-5 7.500-4 6-1-.5 1-6 1-6 1z"/>',
  nest: '<path d="M12 2l8.500 5v10L12 22l-8.500-5V7z"/><circle cx="12" cy="12" r="3.500" fill="#ff7ad9"/>',
  note: '<path d="M9 4l11-2v13.500a3.500 3 0 1 1-2.500-2.900V6.500l-6 1.300V18a3.500 3 0 1 1-2.500-2.900z"/>',
  bomb: '<circle cx="11" cy="14" r="7.500"/><rect x="9" y="4" width="4" height="4" rx="1"/><path d="M13 5c2-3 4-3 6-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  eye: `<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3.600" fill="${INK}"/>`,
  magnet: '<path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0z"/><path d="M4 3h5v3.500H4zM15 3h5v3.500h-5z" fill="#fff" opacity=".75"/>',
  code: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3.500M12 19.500V23M1 12h3.500M19.500 12H23M4.200 4.200l2.500 2.500M17.300 17.300l2.500 2.500M4.200 19.800l2.500-2.500M17.300 6.700l2.500-2.500" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>',
  rocket: `<path d="M12 1c4 3 5.500 7.500 5 12l3 3.500-1 3.500-4-2H9l-4 2-1-3.500L7 13C6.500 8.500 8 4 12 1z"/><circle cx="12" cy="9" r="2.200" fill="${INK}"/><path d="M10 20.500l2 2.500 2-2.500z"/>`,
  bot: `<path d="M12 5V2" stroke="${INK}" stroke-width="2"/><circle cx="12" cy="2.200" r="1.700" fill="#ff5a3c"/><rect x="3" y="5" width="18" height="15.500" rx="6.500" fill="#f4f7ff" ${S()}/><rect x="5.500" y="8.500" width="13" height="8.500" rx="4.200" fill="${INK}"/><rect x="8" y="10.500" width="2.800" height="4.500" rx="1.200" fill="#35e4ff"/><rect x="13.200" y="10.500" width="2.800" height="4.500" rx="1.200" fill="#35e4ff"/>`,
};
export const icon = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const CARD_ICON = { sensors: 'eye', motors: 'cog', batteries: 'cell', magnets: 'magnet', gears: 'gear', code: 'code', ai: 'bulb', lasers: 'fire', solar: 'sun', rockets: 'rocket', wings: 'plane', atoms: 'atom' };
const SKILL_ICON = { agi: 'zap', str: 'strong', int: 'bulb' };
const VEH_ICON = { buggy: 'car', tank: 'tank', heli: 'heli', plane: 'plane' };
const VEH_COL = { buggy: '#ff9a2e', tank: '#3f8cff', heli: '#ff4d5e', plane: '#ffd23f' };
const TABS = [['missions', 'Missions', 'flag'], ['skills', 'Skills', 'zap'], ['robot', 'Robot', 'wrench'], ['weapons', 'Blasters', 'fire'], ['style', 'Style', 'hat'], ['cards', 'Tech Cards', 'card'], ['badges', 'Badges', 'trophy'], ['map', 'Map', 'pin'], ['settings', 'Settings', 'cog']];
const _v = new THREE.Vector3();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(G) {
    this.G = G;
    const $ = (id) => document.getElementById(id);
    this.el = {};
    for (const id of ['game', 'hud', 'lvl', 'hpFill', 'hpIcon', 'shMeter', 'shFill', 'xpFill', 'coins', 'coinIcon', 'coinTxt', 'mission', 'missionIcon', 'missionTxt', 'missionProg', 'target', 'targetName', 'targetFill',
      'minimap', 'zoneName', 'cross', 'combo', 'announce', 'annBig', 'annSmall', 'hint', 'marker', 'markerIcon', 'markerDist', 'toasts', 'btnMenu', 'menuIcon', 'menuDot', 'btnFire', 'btnJump', 'btnDown', 'btnUse', 'useIcon', 'useTxt',
      'btnSwap', 'swapIcon', 'swapTxt', 'btnNuke', 'nukeRing', 'nukeIcon', 'btnCall', 'title', 'loading', 'diffPick', 'btnPlay', 'btnNew', 'hub', 'hubTitle', 'wallet', 'hubClose', 'tabs', 'hubBody', 'modal', 'modalBox',
      'hurt', 'white', 'fade', 'caption', 'skip']) this.el[id] = $(id);
    const el = this.el;
    this.w = el.game.clientWidth || innerWidth; this.h = el.game.clientHeight || innerHeight;
    this.c = {};                                  // last values written to the DOM
    this.tab = 'missions'; this.atWorkshop = false; this.hubOpen = false; this.modalOpen = false;
    this.annQueue = []; this.annT = 0; this.hintT = 0; this.hurtT = 0; this.whiteT = 0; this.targetT = 0; this.mapT = 0; this.zoneT = 0; this.pingT = 0;
    this.toastMap = new Map();
    this.coinShown = G.save.coins;
    this.mapCtx = el.minimap.getContext('2d');

    // static icons
    el.menuIcon.innerHTML = icon('bot', ''); el.hpIcon.innerHTML = icon('heart', ''); el.coinIcon.innerHTML = icon('coin', '');
    el.missionIcon.innerHTML = icon('star', ''); el.markerIcon.innerHTML = icon('pin', '');
    el.btnFire.innerHTML = icon('fire', ''); el.btnJump.innerHTML = icon('up', ''); el.btnDown.innerHTML = icon('down', '');
    el.swapIcon.innerHTML = icon('swap', ''); el.nukeIcon.innerHTML = icon('atom', ''); el.btnCall.innerHTML = icon('car', '');
    el.hubClose.innerHTML = icon('close', '');

    this._bind();
  }

  _put(key, val, fn) { if (this.c[key] !== val) { this.c[key] = val; fn(val); } }

  // ═════════════════════════ HUD ═════════════════════════
  showHud(on) { this.el.hud.classList.toggle('hidden', !on); }
  resize(w, h) { this.w = w; this.h = h; }

  update(dt, raw) {
    const G = this.G, s = G.save, p = G.player, el = this.el, veh = G.vehicle;
    // plate
    this._put('lvl', s.level, (v) => { el.lvl.textContent = v; });
    this._put('hp', Math.round(clamp(p.hp / p.maxHp, 0, 1) * 100), (v) => { el.hpFill.style.transform = `scaleX(${v / 100})`; });
    this._put('shOn', p.maxShield > 0, (v) => el.shMeter.classList.toggle('hidden', !v));
    if (p.maxShield > 0) this._put('sh', Math.round((p.shield / p.maxShield) * 50), (v) => { el.shFill.style.transform = `scaleX(${v / 50})`; });
    this._put('xp', Math.round(clamp(s.xp / xpNeed(s.level), 0, 1) * 100), (v) => { el.xpFill.style.transform = `scaleX(${v / 100})`; });
    if (this.coinShown !== s.coins) {
      const d = s.coins - this.coinShown;
      this.coinShown = Math.abs(d) < 1 ? s.coins : this.coinShown + d * Math.min(1, raw * 12);
    }
    this._put('coins', fmt(Math.round(this.coinShown)), (v) => { el.coinTxt.textContent = v; });
    this._put('dot', s.sp > 0, (v) => el.menuDot.classList.toggle('hidden', !v));

    // mission pill
    const m = G.missions.current, pr = G.missions.progress();
    this._put('mtxt', m ? m.text : 'Island saved! Explore and have fun', (v) => { el.missionTxt.textContent = v; });
    this._put('mprog', pr ? `${pr.have}/${pr.need}` : '', (v) => { el.missionProg.textContent = v; });
    if (this.pingT > 0) { this.pingT -= raw; if (this.pingT <= 0) el.mission.classList.remove('done'); }

    // zone label
    this.zoneT -= raw;
    if (this.zoneT <= 0) { this.zoneT = 0.5; this._put('zone', ZONES[zoneAt(G.targetPos.x, G.targetPos.z)].name, (v) => { el.zoneName.textContent = v; }); }

    // crosshair
    const crossOn = !veh || veh.type === 'tank' || veh.type === 'heli';
    this._put('crossOff', !crossOn, (v) => el.cross.classList.toggle('off', v));
    this._put('lock', !veh && p.lock > 0.5, (v) => el.cross.classList.toggle('lock', v));

    // combo
    this._put('comboOn', G.combo >= 2, (v) => el.combo.classList.toggle('on', v));
    if (G.combo >= 2) this._put('combo', G.combo, (v) => { el.combo.innerHTML = `x${v}<small>COMBO</small>`; el.combo.classList.remove('hit'); void el.combo.offsetWidth; el.combo.classList.add('hit'); });

    // buttons
    const ctx = G.context;
    this._put('use', ctx ? ctx.label : '', (v) => { el.btnUse.classList.toggle('hidden', !v); if (v) { el.useTxt.textContent = v; el.useIcon.innerHTML = icon(ctx.icon, ''); } });
    const vt = veh ? veh.type : '';
    this._put('veh', vt, (v) => {
      el.btnJump.classList.toggle('hidden', v === 'buggy' || v === 'tank');
      el.btnJump.innerHTML = icon(v === 'plane' ? 'bomb' : 'up', '');
      el.btnDown.classList.toggle('hidden', v !== 'heli');
    });
    const owned = WEAPON_ORDER.filter((w) => s.weapons[w]);
    this._put('swapOn', !veh && owned.length > 1, (v) => el.btnSwap.classList.toggle('hidden', !v));
    this._put('swapTxt', owned.indexOf(s.weapon) + 1, (v) => { el.swapTxt.textContent = v; });
    this._put('callOn', !veh && G.has('beamer'), (v) => el.btnCall.classList.toggle('hidden', !v));
    const hasNuke = G.has('nuke');
    this._put('nukeOn', hasNuke, (v) => el.btnNuke.classList.toggle('hidden', !v));
    if (hasNuke) {
      this._put('nuke', Math.round(s.nuke), (v) => { el.nukeRing.style.strokeDashoffset = 110 * (1 - v / 100); });
      this._put('nukeReady', s.nuke >= 100 && !G.combat.nuke, (v) => el.btnNuke.classList.toggle('ready', v));
    }

    // timers
    if (this.targetT > 0) { this.targetT -= raw; if (this.targetT <= 0) el.target.classList.add('hidden'); }
    if (this.hurtT > 0) { this.hurtT -= raw; if (this.hurtT <= 0) el.hurt.classList.remove('on'); }
    if (this.whiteT > 0) { this.whiteT -= raw; el.white.style.opacity = clamp(this.whiteT / 1.3, 0, 1); }
    if (this.hintT > 0) { this.hintT -= raw; if (this.hintT <= 0) el.hint.classList.remove('on'); }
    this.annT -= raw;
    if (this.annT <= 0 && this.annQueue.length) {
      const a = this.annQueue.shift();
      el.annBig.textContent = a.big; el.annSmall.textContent = a.small;
      el.announce.style.setProperty('--dur', a.dur + 's');
      el.announce.classList.remove('on'); void el.announce.offsetWidth; el.announce.classList.add('on');
      this.annT = a.dur;
    }
    for (const [key, t] of this.toastMap) { t.life -= raw; if (t.life <= 0) { t.el.remove(); this.toastMap.delete(key); } }

    this._marker();
    this.mapT -= raw;
    if (this.mapT <= 0) { this.mapT = 0.07; this._minimap(); }
  }

  targetBar(name, frac = 1, boss = false) {
    const el = this.el;
    if (!name) { this.targetT = 0.01; return; }
    this._put('tname', name, (v) => { el.targetName.textContent = v; });
    this._put('tboss', boss, (v) => el.target.classList.toggle('boss', v));
    el.targetFill.style.transform = `scaleX(${clamp(frac, 0, 1).toFixed(3)})`;
    el.target.classList.remove('hidden');
    this.targetT = boss ? 1.2 : 2.6;
  }
  hurtFlash() { this.el.hurt.classList.add('on'); this.hurtT = 0.14; }
  whiteout() { this.whiteT = 1.9; this.el.white.style.opacity = 1; }
  announce(big, small = '', dur = 2.6) { if (this.annQueue.length < 4) this.annQueue.push({ big, small, dur }); }
  hint(text, dur = 4) { this.el.hint.textContent = text; this.el.hint.classList.add('on'); this.hintT = dur; }
  missionPing() { this.el.mission.classList.add('done'); this.pingT = 1.6; }
  coinPing() { const c = this.el.coins; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }

  /** small sticker note. A `key` merges repeats: "+3 Gears" */
  toast(text, ic = 'star', o = {}) {
    const key = o.key || Symbol('t');
    let t = this.toastMap.get(key);
    if (t) { t.n += o.n || 1; t.life = 3.1; t.el.lastChild.textContent = o.fmt ? o.fmt(t.n) : text; return; }
    if (this.toastMap.size >= 4) { const first = this.toastMap.keys().next().value; this.toastMap.get(first).el.remove(); this.toastMap.delete(first); }
    const div = document.createElement('div');
    div.className = 'toast ' + (o.cls || '');
    div.innerHTML = icon(ic) + '<span></span>';
    t = { el: div, life: 3.1, n: o.n || 1 };
    div.lastChild.textContent = o.fmt ? o.fmt(t.n) : text;
    this.el.toasts.appendChild(div);
    this.toastMap.set(key, t);
  }

  // cinematic chrome
  cine(on, skippable = true) {
    document.body.classList.toggle('cine', on);
    this.showHud(!on);
    this.el.skip.classList.toggle('hidden', !(on && skippable));
    if (!on) this.caption(null);
  }
  caption(text) { const c = this.el.caption; if (text) { c.textContent = text; c.classList.add('on'); } else c.classList.remove('on'); }
  fade(on) { this.el.fade.classList.toggle('on', on); }

  // ---------- objective marker ----------
  _marker() {
    const G = this.G, el = this.el.marker, mp = G.missions.markPos();
    if (!mp) { this._put('markOn', false, () => { el.style.display = 'none'; }); return; }
    const d = mp.distanceTo(G.targetPos);
    if (d < 5) { this._put('markOn', false, () => { el.style.display = 'none'; }); return; }
    this._put('markOn', true, () => { el.style.display = 'flex'; });
    _v.copy(mp).project(G.camera);
    const w = this.w, h = this.h, behind = _v.z > 1;
    let x = ((_v.x + 1) / 2) * w, y = ((1 - _v.y) / 2) * h;
    const mx = 40, top = Math.min(150, h * 0.3), bot = h - Math.min(170, h * 0.36);
    if (behind) { x = w - x; y = bot; }
    const edge = behind || x < mx || x > w - mx || y < top || y > bot;
    x = clamp(x, mx, w - mx); y = clamp(y, top, bot);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    this._put('markEdge', edge, (v) => el.classList.toggle('edge', v));
    this._put('markDist', d > 12 ? Math.round(d) + ' m' : '', (v) => { this.el.markerDist.textContent = v; });
  }

  // ---------- minimap (heading-up) ----------
  _minimap() {
    const G = this.G, ctx = this.mapCtx, tp = G.targetPos, s = G.save, mf = G.world.mapFrame(tp.x), src = mf.canvas;
    const R = G.airborne ? 230 : 125, k = 100 / R, yaw = G.camYaw;
    const pxm = (src.width - 1) / mf.size;        // map pixels per metre
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = mf.moon ? '#0a0c14' : '#12549a'; ctx.fillRect(0, 0, 200, 200);
    ctx.save();
    ctx.translate(100, 100); ctx.rotate(yaw); ctx.scale(k / pxm, k / pxm);
    ctx.translate(-(tp.x - mf.ox) * pxm, -(tp.z - mf.oz) * pxm);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, -0.5, -0.5);
    ctx.restore();
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const dot = (x, z, col, r = 4, pin = false, shape = 0) => {
      const dx = x - tp.x, dz = z - tp.z;
      let mx = (dx * cy - dz * sy) * k, my = (dx * sy + dz * cy) * k;
      const d = Math.hypot(mx, my);
      if (d > 90) { if (!pin) return; mx *= 90 / d; my *= 90 / d; }
      ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      if (shape === 1) { ctx.rect(100 + mx - r, 100 + my - r, r * 2, r * 2); }
      else if (shape === 2) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.5 : r * 1.25; ctx.lineTo(100 + mx + Math.cos(a) * rr, 100 + my + Math.sin(a) * rr); } ctx.closePath(); }
      else ctx.arc(100 + mx, 100 + my, r, 0, 6.283);
      ctx.fill(); ctx.stroke();
    };
    dot(POI.base[0], POI.base[1], '#ffffff', 5, true, 1);
    for (const n of G.enemies.nests) if (n.alive) dot(n.pos.x, n.pos.z, '#c04dff', 5.5, false, 0);
    for (const v of G.vehicles.list) if (v !== G.vehicle && G.vehicles.unlocked(v.type)) dot(v.pos.x, v.pos.z, VEH_COL[v.type], 4, false, 1);
    for (const c of G.pickups.cards) dot(c.pos.x, c.pos.z, CARDS[c.id].color, 4.5);
    if (s.skills.int >= 3) for (const c of G.pickups.chests) if (!c.open) dot(c.pos.x, c.pos.z, '#ffc928', 3.2, false, 1);
    if (G.airborne) for (const r of G.pickups.rings) if (r.alive) dot(r.pos.x, r.pos.z, '#ffe14a', 3);
    if (G.has('radar')) for (const e of G.enemies.list) if (e.alive && !e.immune) dot(e.pos.x, e.pos.z, e.boss ? '#ff2d6f' : '#ff5a3c', e.boss ? 6 : 2.6);
    const mp = G.missions.markPos();
    if (mp) dot(mp.x, mp.z, '#ffd23f', 6, true, 2);
    // hero arrow
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(100, 88); ctx.lineTo(109, 110); ctx.lineTo(100, 105); ctx.lineTo(91, 110); ctx.closePath(); ctx.fill(); ctx.stroke();
    // north tick
    const nx = 100 - sy * 88, ny = 100 - cy * 88;
    ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(nx, ny, 7, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx, ny + 0.5);
  }

  _bigMap() {
    const cv = document.getElementById('bigMap'); if (!cv) return;
    const G = this.G, ctx = cv.getContext('2d'), W = cv.width, s = G.save, mf = G.world.mapFrame(G.targetPos.x), f = W / mf.size;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mf.canvas, 0, 0, W, W);
    const at = (x, z) => [(x - mf.ox) * f, (z - mf.oz) * f];
    const dot = (x, z, col, r, sq) => { const [a, b] = at(x, z); ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); if (sq) ctx.rect(a - r, b - r, r * 2, r * 2); else ctx.arc(a, b, r, 0, 6.283); ctx.fill(); ctx.stroke(); };
    const label = (x, z, text) => { const [a, b] = at(x, z); ctx.font = '900 17px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.fillStyle = '#fff'; ctx.strokeText(text, a, b); ctx.fillText(text, a, b); };
    for (const n of G.enemies.nests) dot(n.pos.x, n.pos.z, n.alive ? '#c04dff' : '#58d16a', 11);
    for (const v of G.vehicles.list) if (G.vehicles.unlocked(v.type)) dot(v.pos.x, v.pos.z, VEH_COL[v.type], 7, true);
    for (const c of G.pickups.cards) dot(c.pos.x, c.pos.z, CARDS[c.id].color, 8);
    if (s.skills.int >= 3) for (const c of G.pickups.chests) if (!c.open) dot(c.pos.x, c.pos.z, '#ffc928', 5, true);
    dot(POI.base[0], POI.base[1], '#fff', 9, true);
    label(POI.base[0], POI.base[1] + 34, 'Robo Base'); label(POI.crater[0], POI.crater[1] - 18, s.kingDown ? 'Crater' : 'Goo Crater');
    label(-250, 40, 'Whisper Woods'); label(265, -40, 'Dusty Dunes'); label(0, -330, 'Frosty Peaks');
    const mp = G.missions.markPos();
    if (mp) { const [a, b] = at(mp.x, mp.z); ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 7 : 16; ctx.lineTo(a + Math.cos(an) * rr, b + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const [px, pz] = at(G.targetPos.x, G.targetPos.z);
    ctx.save(); ctx.translate(px, pz); ctx.rotate(-G.camYaw); ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(11, 12); ctx.lineTo(0, 6); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // ═════════════════════════ title ═════════════════════════
  titleReady() {
    const G = this.G, el = this.el, s = G.save;
    el.loading.classList.add('hidden');
    el.diffPick.classList.remove('hidden'); el.btnPlay.classList.remove('hidden');
    el.btnPlay.textContent = s.started ? 'CONTINUE' : 'PLAY';
    el.btnNew.classList.toggle('hidden', !s.started);
    this._diffCards();
  }
  _diffCards() {
    const s = this.G.save;
    this.el.diffPick.innerHTML = Object.entries(DIFF).map(([id, d]) => `<button class="diff sticker${id === s.diff ? ' sel' : ''}" data-diff="${id}"><em>${d.ages}</em><b>${d.label}</b><span>${d.hint}</span></button>`).join('');
  }
  hideTitle() { this.el.title.classList.add('hidden'); }

  _bind() {
    const G = this.G, el = this.el;
    const press = (node, fn) => { node.addEventListener('pointerdown', (e) => e.stopPropagation()); node.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); };
    this.press = press;
    for (const scr of [el.title, el.hub, el.modal]) scr.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.diffPick.addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (!b) return; G.setDiff(b.dataset.diff); G.audio.unlock(); G.audio.sfx('click'); this._diffCards(); });
    el.btnPlay.addEventListener('click', () => G.start());
    el.btnNew.addEventListener('click', () => this.confirm('Start a new game?', 'Your hero goes back to level 1. This cannot be undone.', 'New game', () => G.newGame()));
    press(el.btnMenu, () => this.openHub());
    press(el.mission, () => this.openHub('missions'));
    press(el.skip, () => G.skipCine());
    el.hubClose.addEventListener('click', () => this.closeHub());
    el.tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; this.tab = b.dataset.tab; G.audio.sfx('click'); this.renderHub(); });
    el.hubBody.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this._act(b.dataset.act, b.dataset.id, b); });
    el.modalBox.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b && this.modalActs[b.dataset.m]) this.modalActs[b.dataset.m](b); });
  }

  // ═════════════════════════ hub ═════════════════════════
  openHub(tab, atWorkshop = false) {
    const G = this.G;
    if (G.state !== 'play' || G.cine || this.modalOpen) return;
    if (tab) this.tab = tab;
    this.atWorkshop = atWorkshop || G.nearWorkshop;
    this.hubOpen = true;
    this.showHud(false);
    this.el.hub.classList.remove('hidden');
    G.pause('hub');
    G.audio.sfx('click');
    this.renderHub();
  }
  closeHub() {
    if (!this.hubOpen) return;
    this.hubOpen = false;
    this.showHud(true);
    this.el.hub.classList.add('hidden');
    this.G.audio.sfx('click');
    this.G.resume('hub');
    this.G.saveSoon();
  }

  _canBuild(id) {
    const s = this.G.save, m = MODULES[id];
    if (s.modules.includes(id) || !s.cards.includes(m.card)) return false;
    for (const k in m.cost) if (s.parts[k] < m.cost[k]) return false;
    return true;
  }

  renderHub() {
    const G = this.G, s = G.save, el = this.el;
    const dots = { skills: s.sp > 0, robot: MODULE_ORDER.some((id) => this._canBuild(id)), cards: s.cards.some((c) => !s.quiz.includes(c)) };
    el.tabs.innerHTML = TABS.map(([id, name, ic]) => `<button class="tab${id === this.tab ? ' sel' : ''}" data-tab="${id}">${icon(ic)}${name}${dots[id] ? '<i></i>' : ''}</button>`).join('');
    el.hubTitle.textContent = this.tab === 'robot' ? 'Robot Workshop' : TABS.find((t) => t[0] === this.tab)[1];
    el.wallet.innerHTML = `<span class="chip">${icon('coin')}${fmt(s.coins)}</span>` + Object.keys(PARTS).map((k) => `<span class="chip">${icon(k)}${s.parts[k]}</span>`).join('');
    const top = el.hubBody.scrollTop;
    el.hubBody.innerHTML = this['_tab_' + this.tab]();
    el.hubBody.scrollTop = this._lastTab === this.tab ? top : 0;
    this._lastTab = this.tab;
    if (this.tab === 'map') this._bigMap();
    const sel = el.tabs.querySelector('.sel'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  _tab_missions() {
    const G = this.G, s = G.save, ms = G.missions, cur = s.story;
    let h = `<p class="lead">Story <b>${Math.min(cur, STORY.length)} / ${STORY.length}</b> · ${rankFor(s.level)} · Level ${s.level}. Follow the yellow marker and Bolt will show you the way.</p>`;
    for (let i = Math.max(0, cur - 1); i < Math.min(STORY.length, cur + 3); i++) {
      const st = STORY[i], done = i < cur, now = i === cur, pr = now ? ms.progress() : null;
      h += `<div class="mrow sticker ${done ? 'done' : now ? '' : 'later'}"><div class="n">${done ? icon('check', '') : i + 1}</div><div class="t">${now || done ? esc(st.text) : 'A surprise mission'}<small>${rewardText(st.reward)}</small>${pr ? `<div class="pbar"><i style="width:${(pr.have / pr.need) * 100}%"></i></div>` : ''}</div></div>`;
    }
    if (cur >= STORY.length) h += `<div class="mrow sticker done"><div class="n">${icon('trophy', '')}</div><div class="t">You finished the story!<small>Bounties never run out. Keep popping.</small></div></div>`;
    h += '<div class="sect">Bounties</div>';
    for (const b of ms.bountyList()) h += `<div class="mrow sticker"><div class="n">${icon('star', '')}</div><div class="t">${esc(b.text)}<small>${b.prog} / ${b.need} · +${b.reward} coins</small><div class="pbar"><i style="width:${(b.prog / b.need) * 100}%"></i></div></div></div>`;
    h += `<div class="sect">Vehicles</div><div class="grid">`;
    for (const t in VEHICLES) {
      const v = VEHICLES[t], ok = G.vehicles.unlocked(t), left = v.need - s.nests.length;
      h += `<div class="item sticker ${ok ? '' : 'locked'}"><h3><span class="swatch" style="background:${VEH_COL[t]};padding:5px">${icon(VEH_ICON[t], '')}</span>${v.name}</h3><p>${ok ? v.hint + ' Find it on its pad at Robo Base.' : `Free ${left} more nest${left > 1 ? 's' : ''} to unlock.`}</p></div>`;
    }
    return h + '</div>';
  }

  _tab_skills() {
    const s = this.G.save;
    let h = `<p class="lead">${s.sp > 0 ? `You have <b>${s.sp} skill point${s.sp > 1 ? 's' : ''}</b> to spend!` : 'Level up to earn skill points.'} Each level makes your hero better at something.</p>`;
    for (const id of ['agi', 'str', 'int']) {
      const sk = SKILLS[id], lv = s.skills[id], can = s.sp > 0 && lv < sk.max;
      const pips = Array.from({ length: sk.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}${sk.perks[i + 1] ? ' perk' : ''}"></i>`).join('');
      const perks = Object.entries(sk.perks).map(([n, t]) => `<span class="${lv >= n ? 'got' : ''}"><b>Lv ${n}</b> ${t}</span>`).join(' · ');
      h += `<div class="skill sticker" style="--c:${sk.color}"><div class="em" style="background:${sk.color}">${icon(SKILL_ICON[id], '')}</div><div class="mid"><h3>${sk.name} · ${lv}</h3><p>${sk.per}</p><div class="pips">${pips}</div><div class="perks">${perks}</div></div><button class="btn go${can ? '' : ' off'}" data-act="skill" data-id="${id}" aria-label="Add a point to ${sk.name}">+</button></div>`;
    }
    return h;
  }

  _tab_robot() {
    const s = this.G.save;
    let h = `<p class="lead">Find a <b>tech card</b>, collect <b>parts</b>, then build a new module for Bolt. ${this.atWorkshop ? 'You are at the Workshop. Build away!' : 'Go to the <b>Workshop dome</b> at Robo Base to build.'}</p><div class="grid">`;
    for (const id of MODULE_ORDER) {
      const m = MODULES[id], built = s.modules.includes(id), card = s.cards.includes(m.card), can = this._canBuild(id);
      const cost = Object.entries(m.cost).map(([k, n]) => `<span class="chip ${built ? '' : s.parts[k] >= n ? 'ok' : 'need'}">${icon(k)}${n}</span>`).join('');
      h += `<div class="item sticker ${built ? 'done' : card ? '' : 'locked'}">${built ? '<span class="tag">BUILT</span>' : ''}<h3>${icon(CARD_ICON[m.card])}${m.name}</h3><p>${m.blurb}</p>`;
      if (built) h += '';
      else if (!card) h += `<p>${icon('lock')} Needs the <b>${CARDS[m.card].name}</b> card</p>`;
      else h += `<div class="row">${cost}</div><button class="btn ${can && this.atWorkshop ? 'go' : 'off'}" data-act="build" data-id="${id}">${icon('wrench')}${!this.atWorkshop ? 'Go to the Workshop' : can ? 'Build' : 'Need more parts'}</button>`;
      h += '</div>';
    }
    return h + '</div>';
  }

  _tab_weapons() {
    const G = this.G, s = G.save;
    let h = '<p class="lead">Buy new blasters with coins and make them stronger. They pop monsters. Nobody gets hurt.</p><div class="grid">';
    for (const id of WEAPON_ORDER) {
      const w = WEAPONS[id], lv = s.weapons[id], col = '#' + w.color.toString(16).padStart(6, '0');
      const pow = (l) => Math.round(w.dmg * weaponDmgMul(l) * w.pellets);
      h += `<div class="item sticker ${lv ? '' : s.level >= w.level ? '' : 'locked'}">${s.weapon === id ? '<span class="tag">IN HAND</span>' : ''}<h3><span class="swatch" style="background:${col}"></span>${w.name}</h3><p>${w.blurb}</p>`;
      if (lv) {
        const pips = Array.from({ length: WEAPON_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
        h += `<div class="pips" style="--c:${col}">${pips}</div><p>Power <b>${pow(lv)}</b>${lv < WEAPON_MAX ? ` → ${pow(lv + 1)}` : ' · MAX'}</p><div class="row">`;
        if (lv < WEAPON_MAX) { const c = weaponUpCost(id, lv); h += `<button class="btn ${s.coins >= c ? '' : 'off'}" data-act="upW" data-id="${id}" style="flex:1">${icon('coin')}${c} Upgrade</button>`; }
        if (s.weapon !== id) h += `<button class="btn alt" data-act="equip" data-id="${id}" style="flex:1">Use</button>`;
        h += '</div>';
      } else if (s.level < w.level) h += `<p>${icon('lock')} Unlocks at <b>level ${w.level}</b></p>`;
      else h += `<button class="btn ${s.coins >= w.cost ? 'go' : 'off'}" data-act="buyW" data-id="${id}">${icon('coin')}${w.cost} Buy</button>`;
      h += '</div>';
    }
    return h + '</div>';
  }

  _tab_style() {
    const s = this.G.save, c = s.cosmetics;
    let h = '<p class="lead">Dress up Bolt! Hats and paint are just for fun.</p><div class="sect">Hats</div><div class="grid">';
    for (const id in HATS) {
      const it = HATS[id], own = c.hats.includes(id), on = c.hat === id;
      h += `<div class="item sticker ${on ? 'done' : ''}">${on ? '<span class="tag">WEARING</span>' : ''}<h3>${icon(id === 'none' ? 'bot' : 'hat')}${it.name}</h3>${own ? (on ? '' : `<button class="btn alt" data-act="hat" data-id="${id}">Wear</button>`) : `<button class="btn ${s.coins >= it.cost ? 'go' : 'off'}" data-act="hat" data-id="${id}">${icon('coin')}${it.cost} Buy</button>`}</div>`;
    }
    h += '</div><div class="sect">Paint</div><div class="grid">';
    for (const id in PAINTS) {
      const it = PAINTS[id], own = c.paints.includes(id), on = c.paint === id;
      const bg = id === 'rainbow' ? 'conic-gradient(#ff5a6e,#ffd23f,#8dff4a,#35e4ff,#a97bff,#ff5a6e)' : '#' + it.hex.toString(16).padStart(6, '0');
      h += `<div class="item sticker ${on ? 'done' : ''}">${on ? '<span class="tag">ON</span>' : ''}<h3><span class="swatch" style="background:${bg}"></span>${it.name}</h3>${own ? (on ? '' : `<button class="btn alt" data-act="paint" data-id="${id}">Use</button>`) : `<button class="btn ${s.coins >= it.cost ? 'go' : 'off'}" data-act="paint" data-id="${id}">${icon('coin')}${it.cost} Buy</button>`}</div>`;
    }
    return h + '</div>';
  }

  _tab_cards() {
    const s = this.G.save;
    let h = `<p class="lead">You found <b>${s.cards.length} of ${CARD_ORDER.length}</b> tech cards. Each one teaches how real robots work, and unlocks a module. Tap a card to read it.</p><div class="cgrid">`;
    for (const id of CARD_ORDER) {
      const c = CARDS[id];
      if (s.cards.includes(id)) h += `<button class="cardTile" style="background:${c.color}" data-act="card" data-id="${id}">${icon(CARD_ICON[id], 'big')}${c.name}${s.quiz.includes(id) ? '' : '<span class="chip">Quiz!</span>'}</button>`;
      else h += `<div class="cardTile miss">${icon('lock', 'big')}${NESTS.some((n) => n.card === id) ? 'Inside a goo nest' : 'Look for a light beam'}</div>`;
    }
    return h + '</div>';
  }

  _tab_badges() {
    const G = this.G, s = G.save;
    let h = `<p class="lead">You earned <b>${s.badges.length} of ${BADGES.length}</b> badges. Popped ${fmt(s.stats.kills)} monsters, rescued ${s.stats.rescued} robots.</p><div class="bgrid">`;
    for (const b of BADGES) {
      const got = s.badges.includes(b.id), have = Math.min(G.missions.stat(b.stat), b.n);
      h += `<div class="bdg sticker ${got ? 'got' : ''}"><div class="em">${icon(got ? 'trophy' : 'lock', '')}</div><div><b>${b.name}</b><span>${b.text}${got ? '' : ` · ${fmt(have)}/${fmt(b.n)}`}</span></div></div>`;
    }
    return h + '</div>';
  }

  _tab_map() {
    return `<canvas id="bigMap" width="640" height="640"></canvas><div class="legend"><span class="chip">${icon('nest')}Goo nest</span><span class="chip">${icon('star')}Mission</span><span class="chip">${icon('card')}Tech card</span><span class="chip">${icon('car')}Vehicle</span></div>`;
  }

  _tab_settings() {
    const s = this.G.save, st = s.settings;
    const seg = (key, opts, cur) => `<div class="seg">${opts.map(([v, label]) => `<button class="btn${String(cur) === String(v) ? ' sel' : ''}" data-act="set" data-id="${key}:${v}">${label}</button>`).join('')}</div>`;
    const row = (title, sub, body) => `<div class="setrow sticker"><div>${title}<small>${sub}</small></div>${body}</div>`;
    return row('Who is playing?', DIFF[s.diff].hint, seg('diff', Object.entries(DIFF).map(([id, d]) => [id, d.label]), s.diff))
      + row('Auto-fire', 'Your blaster shoots by itself when you look at a monster', seg('autofire', [['null', 'Auto'], ['true', 'On'], ['false', 'Off']], st.autofire))
      + row('Sound', 'Pews, pops and booms', seg('sfx', [['true', 'On'], ['false', 'Off']], st.sfx))
      + row('Music', 'A gentle adventure tune', seg('music', [['true', 'On'], ['false', 'Off']], st.music))
      + row('Look speed', 'How fast the view turns', seg('sens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], st.sens))
      + row('Flip up and down', 'For pilots who like it the other way', seg('invert', [['false', 'Off'], ['true', 'On']], st.invert))
      + row('Graphics', 'Lower is smoother on older phones. Applies next time you open the game', seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']], st.quality))
      + row('Full screen', 'Hide the browser bars', '<button class="btn alt" data-act="full">Full screen</button>')
      + row('Start over', 'Erase this hero and begin a new game', '<button class="btn hot" data-act="reset">New game</button>');
  }

  _act(act, id, node) {
    const G = this.G, s = G.save, A = G.audio;
    const pay = (cost) => { if (s.coins < cost) { A.sfx('deny'); return false; } s.coins -= cost; A.sfx('buy'); return true; };
    switch (act) {
      case 'skill':
        if (s.sp > 0 && s.skills[id] < SKILLS[id].max) {
          s.sp--; s.skills[id]++; A.sfx('levelup');
          const perk = SKILLS[id].perks[s.skills[id]];
          if (perk) this.toast(`New power: ${perk}`, SKILL_ICON[id], { cls: 'badge' });
          if (id === 'str') G.player.hp = Math.min(G.player.maxHp, G.player.hp + 12);
        } else A.sfx('deny');
        break;
      case 'build': {
        if (!this.atWorkshop || !this._canBuild(id)) { A.sfx('deny'); break; }
        const m = MODULES[id];
        for (const k in m.cost) s.parts[k] -= m.cost[k];
        s.modules.push(id);
        A.sfx('buy'); A.sfx('fanfare');
        G.bus.emit('build', id);
        break;
      }
      case 'buyW': if (s.level >= WEAPONS[id].level && !s.weapons[id] && pay(WEAPONS[id].cost)) { s.weapons[id] = 1; G.player.setWeapon(id, true); } break;
      case 'upW': if (s.weapons[id] && s.weapons[id] < WEAPON_MAX && pay(weaponUpCost(id, s.weapons[id]))) s.weapons[id]++; break;
      case 'equip': G.player.setWeapon(id, true); A.sfx('swap'); break;
      case 'hat': case 'paint': {
        const c = s.cosmetics, list = act === 'hat' ? c.hats : c.paints, table = act === 'hat' ? HATS : PAINTS;
        if (!list.includes(id)) { if (!pay(table[id].cost)) break; list.push(id); } else A.sfx('click');
        c[act] = id; G.bolt.applyCosmetics();
        break;
      }
      case 'card': this.cardModal(id, false); return;
      case 'set': {
        const [key, raw] = id.split(':');
        const val = raw === 'true' ? true : raw === 'false' ? false : raw === 'null' ? null : isNaN(+raw) ? raw : +raw;
        if (key === 'diff') G.setDiff(val); else s.settings[key] = val;
        G.applySettings(); A.sfx('click');
        break;
      }
      case 'full': G.fullscreen(); return;
      case 'reset': this.confirm('Start a new game?', 'Your hero goes back to level 1. This cannot be undone.', 'New game', () => G.newGame()); return;
    }
    this.coinShown = s.coins;
    this.renderHub();
  }

  // ═════════════════════════ pop-ups ═════════════════════════
  modal(html, acts = {}) {
    this.modalActs = acts;
    this.el.modalBox.innerHTML = html;
    this.el.modal.classList.remove('hidden');
    if (!this.modalOpen) { this.modalOpen = true; this.G.pause('modal'); }
    const first = this.el.modalBox.querySelector('.acts .btn'); if (first) first.focus({ preventScroll: true });
  }
  closeModal() {
    if (!this.modalOpen) return;
    this.modalOpen = false;
    this.el.modal.classList.add('hidden');
    this.G.resume('modal');
    if (this.hubOpen) this.renderHub();
  }

  confirm(title, text, yes, onYes) {
    this.modal(`<div class="head" style="background:var(--hot)">${title}</div><p>${text}</p><div class="acts"><button class="btn" data-m="no">Keep playing</button><button class="btn hot" data-m="yes">${yes}</button></div>`,
      { no: () => this.closeModal(), yes: () => { this.closeModal(); onYes(); } });
  }

  cardModal(id, fresh, onClose) {
    const G = this.G, s = G.save, c = CARDS[id];
    const mod = MODULE_ORDER.find((m) => MODULES[m].card === id);
    const order = [0, 1, 2].sort(() => Math.random() - 0.5);
    const quiz = s.quiz.includes(id)
      ? `<div class="q"><b>${icon('check')} Quiz done! You knew: ${esc(c.a[0])}</b></div>`
      : `<div class="q"><b>Quiz for bonus coins: ${esc(c.q)}</b>${order.map((i) => `<button class="btn" data-m="ans" data-i="${i}">${esc(c.a[i])}</button>`).join('')}</div>`;
    this.modal(`<div class="head" style="background:${c.color}">${icon(CARD_ICON[id], 'big')}<small>${fresh ? 'NEW TECH CARD!' : 'TECH CARD'}</small>${c.name}</div><p>${esc(c.fact)}</p>${quiz}
      ${mod && !s.modules.includes(mod) ? `<p style="font-size:14px">${icon('wrench')} Now you can build the <b>${MODULES[mod].name}</b> at the Workshop.</p>` : ''}
      <div class="acts"><button class="btn go" data-m="ok">${fresh ? 'Awesome!' : 'Close'}</button></div>`, {
      ok: () => { this.closeModal(); if (onClose) onClose(); },
      ans: (b) => {
        if (s.quiz.includes(id)) return;
        if (b.dataset.i === '0') {
          b.classList.add('right'); s.quiz.push(id); s.stats.quiz++;
          G.audio.sfx('fanfare'); G.addCoins(40, null, true); G.addXp(25, true);
          const q = b.parentNode; q.querySelectorAll('.btn').forEach((x) => { if (x !== b) x.remove(); });
          q.firstChild.textContent = 'Correct! +40 coins';
        } else { b.classList.add('wrong'); G.audio.sfx('deny'); }
      },
    });
  }

  dailyModal(d, onClose) {
    const days = DAILY.map((c, i) => `<i class="${i < d.day ? 'got' : i === d.day ? 'now' : ''}">${i < d.day ? icon('check') : c}</i>`).join('');
    this.modal(`<div class="head" style="background:var(--goo)">${icon('gift', 'big')}<small>DAY ${d.streak} IN A ROW</small>Welcome back, Ranger!</div><p>Here is your daily gift. Come back tomorrow for a bigger one.</p><div class="days">${days}</div>
      <div class="prize"><span class="chip">${icon('coin')}+${d.coins} coins</span></div><div class="acts"><button class="btn go" data-m="ok">Thanks, Bolt!</button></div>`,
      { ok: () => { this.closeModal(); this.G.addCoins(d.coins, null, true); this.G.audio.sfx('chest'); if (onClose) onClose(); } });
  }

  victoryModal() {
    const s = this.G.save;
    this.modal(`<div class="head" style="background:var(--leaf)">${icon('trophy', 'big')}<small>THE GOO KING IS GONE</small>You saved Monster Island!</div>
      <p>The goo is melting and the robots are dancing. You are a true Robo Ranger.</p>
      <div class="prize"><span class="chip">${icon('fire')}${fmt(s.stats.kills)} monsters popped</span><span class="chip">${icon('bot')}${s.stats.rescued} robots rescued</span><span class="chip">${icon('trophy')}${s.badges.length} badges</span></div>
      <p style="font-size:14px">The island is still yours to explore. Free every nest, find every card and finish your badges.</p>
      <div class="acts"><button class="btn go" data-m="ok">Keep exploring</button></div>`, { ok: () => this.closeModal() });
  }
}
