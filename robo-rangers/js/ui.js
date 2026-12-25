// ─────────────────────────────────────────────────────────────
// ui — HUD, minimap, objective marker, story dialogue, title
// screen, the hub menu (missions / quests / arsenal / locker /
// squad / skills / robot / cards / codex / ranks / map / badges /
// settings) and pop-ups
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import {
  CARDS, CARD_ORDER, MODULES, MODULE_ORDER, PARTS, SKILLS, WEAPONS, WEAPON_MAX, RARITY, ELEMENTS, EL_ORDER, weaponStats, weaponPower, weaponUpCost, counterOf,
  HATS, PAINTS, STORY, BADGES, DIFF, ZONES, VEHICLES, NESTS, POI, DAILY, ISLES, ISLE_ORDER, BOSSES, BOSS_ORDER, MONSTERS, SQUAD, SQUAD_ORDER, BOND, BOND_PERK,
  SUITS, HELMS, PACKS, TRAILS, TINTS, TRACK, TRACK_STEP, MODES, xpNeed, rankFor,
} from './config.js';
import { zoneAt, isleAt, heightAt } from './world.js';
import { clamp, fmt } from './util.js';
import { KMH, KNOT, compass } from './physics.js';
import { rewardText } from './missions.js';
import { Save } from './save.js';
import { CAST } from './story.js';
import { BAG } from './loot.js';
import { CODEX_STEPS } from './meta.js';

const INK = '#0a1022';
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
  drop: '<path d="M12 2c4 5.500 7 8.800 7 12.500a7 7 0 0 1-14 0C5 10.800 8 7.500 12 2z"/>',
  flame: '<path d="M12 1c1 4 5 5.500 5 11a5 5 0 0 1-2 4c.3-2-.5-3.500-2-4.500-.3 2-2.500 3-2.500 5.500 0 1.500.8 2.500 1.500 3.500C7.500 20 5 17 5 13.500 5 8 10.500 6.500 12 1z"/>',
  snow: '<path d="M12 1v22M2.500 6.500l19 11M21.500 6.500l-19 11M12 5l-2.500-2.500M12 5l2.500-2.500M12 19l-2.500 2.500M12 19l2.500 2.500" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>',
  rock: '<path d="M3 17l3-9 6-5 7 4 2 9-5 5H7z"/><path d="M6 8l5 4 8-5M11 12l-1 9" fill="none" stroke="#0a1022" stroke-width="1.400" opacity=".45"/>',
  bio: '<circle cx="12" cy="12" r="3"/><path d="M12 9a5 5 0 1 1 5-8M9.400 13.500a5 5 0 1 1-9.400 1.500M14.600 13.500a5 5 0 1 0 9.400 1.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" transform="translate(0 2) scale(.92) translate(1 0)"/>',
  book: '<path d="M3 4.500C6 3 9 3 12 5c3-2 6-2 9-.5V19c-3-1.500-6-1.500-9 .5-3-2-6-2-9-.5z"/><path d="M12 5v14.500" stroke="#0a1022" stroke-width="1.600" opacity=".5"/>',
  shield: '<path d="M12 2l8.500 3v6.500c0 5-3.500 8.500-8.500 10.500-5-2-8.500-5.500-8.500-10.500V5z"/>',
  dash: '<path d="M13 4l8 8-8 8v-5H9V9h4zM6 9h1.800v6H6zM2.500 9h1.800v6H2.500z"/>',
  squad: '<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/><circle cx="4.500" cy="9.500" r="2.600" opacity=".7"/><circle cx="19.500" cy="9.500" r="2.600" opacity=".7"/>',
  target: '<circle cx="12" cy="12" r="9.500" fill="none" stroke="currentColor" stroke-width="2.400"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2.400"/><circle cx="12" cy="12" r="1.800"/>',
  cloud: '<path d="M7 19a5 5 0 0 1-.5-10A6.500 6.500 0 0 1 19 10.500 4.300 4.300 0 0 1 18.500 19z"/>',
  rain: '<path d="M7 14a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 6.500 4 4 0 0 1 17.500 14z"/><path d="M8 17l-1.500 4M12.500 17L11 21M17 17l-1.500 4" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  storm: '<path d="M7 13a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 5.500 4 4 0 0 1 17.500 13z"/><path d="M13 12l-4 6h3l-1.500 5 5-7h-3z" fill="#ffe14a"/>',
  tornado: '<path d="M2 4h20M4 8.500h16M7 13h11M9.500 17.500h6M12 22h2" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/>',
  wind: '<path d="M2 8h11a3 3 0 1 0-3-3M2 12.500h16a3 3 0 1 1-3 3M2 17h7" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>',
  moon: '<path d="M20 14.500A9 9 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',
  boat: '<path d="M2 15h20l-3 6H5z"/><path d="M11 3v10H4zM13 6v7h6z"/>',
  crown: '<path d="M3 18L2 7l5.500 4L12 4l4.500 7L22 7l-1 11z"/><rect x="3" y="19.500" width="18" height="2.500" rx="1"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M3 22a9 9 0 0 1 18 0z"/>',
  save: '<path d="M4 3h13l3 3v15H4z"/><rect x="7" y="3" width="8" height="6" fill="#0a1022" opacity=".5"/><rect x="7" y="13" width="10" height="6" rx="1" fill="#fff" opacity=".8"/>',
  bolt2: '<path d="M12 2l3 7h7l-5.500 4.500L18.500 21 12 16.500 5.500 21l2-7.500L2 9h7z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"/>',
  capsule: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M6 12h12" stroke="#0a1022" stroke-width="2" opacity=".5"/><circle cx="12" cy="12" r="2.400" fill="#fff"/>',
  travel: '<circle cx="12" cy="12" r="3.200"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.800" stroke-dasharray="3 3"/>',
  chat: '<path d="M3 4h18v12H10l-5 5v-5H3z"/>',
  power: '<path d="M12 2l8 8h-5v4H9v-4H4z"/><path d="M5 17h14v2.500H5zM7.500 20.500h9V23h-9z" opacity=".8"/>',
};
export const icon = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const CARD_ICON = { sensors: 'eye', motors: 'cog', batteries: 'cell', magnets: 'magnet', gears: 'gear', code: 'code', ai: 'bulb', lasers: 'fire', solar: 'sun', rockets: 'rocket', wings: 'plane', atoms: 'atom',
  weather: 'cloud', lightning: 'storm', swarm: 'squad', hydraulics: 'strong', geothermal: 'flame', alloys: 'shield', insulation: 'snow', satellites: 'travel' };
const SKILL_ICON = { agi: 'zap', str: 'strong', int: 'bulb' };
const VEH_ICON = { buggy: 'car', tank: 'tank', heli: 'heli', plane: 'plane', boat: 'boat' };
const VEH_COL = { buggy: '#ff9a2e', tank: '#3f8cff', heli: '#ff4d5e', plane: '#ffd23f', boat: '#35e4ff' };
const WX_ICON = { clear: 'sun', cloudy: 'cloud', fog: 'cloud', rain: 'rain', storm: 'storm', tornado: 'tornado', sandstorm: 'wind', ash: 'cloud', cinders: 'flame', snow: 'snow', blizzard: 'snow', space: 'moon' };
const STATUS_EL = { burn: 'fire', chill: 'ice', poison: 'toxin', shock: 'volt' };
const TABS = [['missions', 'Missions', 'flag'], ['quests', 'Quests', 'star'], ['arsenal', 'Arsenal', 'fire'], ['locker', 'Locker', 'user'], ['squad', 'Squad', 'squad'], ['skills', 'Skills', 'zap'], ['robot', 'Robot', 'wrench'],
  ['cards', 'Tech Cards', 'card'], ['codex', 'Codex', 'book'], ['ranks', 'Challenge', 'trophy'], ['map', 'Map', 'pin'], ['badges', 'Badges', 'crown'], ['settings', 'Settings', 'cog']];
const _v = new THREE.Vector3();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const elc = (el, extra = '') => `<span class="elc" style="--ec:${ELEMENTS[el].css}${extra}">${icon(ELEMENTS[el].icon, '')}</span>`;
const mateLook = (id) => ({ suit: SQUAD[id].suit, helm: SQUAD[id].helm, pack: 'none' });
const mins = (s) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${(s / 3600).toFixed(1)} h`);

export class UI {
  constructor(G) {
    this.G = G;
    const $ = (id) => document.getElementById(id);
    this.el = {};
    for (const id of ['game', 'hud', 'lvl', 'face', 'hpFill', 'hpGhost', 'hpTxt', 'shMeter', 'shFill', 'xpFill', 'coins', 'coinIcon', 'coinTxt', 'power', 'powerIcon', 'powerTxt', 'status', 'squad', 'squadSay', 'squadSayFace', 'squadSayName', 'squadSayText',
      'mission', 'missionIcon', 'missionTxt', 'missionProg', 'modeBar', 'modeTitle', 'modeSub', 'boss', 'bossEl', 'bossName', 'bossWeak', 'bossFill', 'bossGhost', 'breakFill', 'target', 'targetName', 'targetFill',
      'minimap', 'zoneName', 'weather', 'weatherIcon', 'weatherTxt', 'cross', 'hitMark', 'dashPip', 'dashFill', 'combo', 'announce', 'annBig', 'annSmall', 'hint', 'wcard', 'gauge', 'gSpd', 'gUnit', 'gAlt', 'gHdg', 'wEl', 'wName', 'wSub', 'wSlots', 'marker', 'markerIcon', 'markerDist', 'toasts',
      'revive', 'reviveTxt', 'reviveFill', 'wind', 'windTxt', 'windFill', 'cold', 'coldIcon', 'coldFill', 'frost',
      'btnMenu', 'menuIcon', 'menuDot', 'btnFire', 'btnJump', 'btnDash', 'btnDown', 'btnUse', 'useIcon', 'useTxt', 'btnSwap', 'swapIcon', 'swapTxt', 'btnNuke', 'nukeRing', 'nukeIcon', 'btnSquad', 'squadRing', 'squadIcon', 'btnOrder', 'orderIcon', 'orderTxt', 'btnCall',
      'title', 'loading', 'diffPick', 'btnPlay', 'btnNew', 'btnSlots', 'titleLinks', 'titleFoot', 'hub', 'hubTitle', 'wallet', 'hubClose', 'tabs', 'hubBody', 'modal', 'modalBox',
      'dialog', 'dlgSkip', 'dlgBox', 'dlgFace', 'dlgCanvas', 'dlgName', 'dlgText', 'dlgChoices', 'dlgNext',
      'hurt', 'white', 'fade', 'caption', 'skip']) this.el[id] = $(id);
    const el = this.el;
    this.w = el.game.clientWidth || innerWidth; this.h = el.game.clientHeight || innerHeight;
    this.c = {};                                  // last values written to the DOM
    this.tab = 'missions'; this.atWorkshop = false; this.hubOpen = false; this.modalOpen = false; this.dlg = null;
    this.annQueue = []; this.annT = 0; this.hintT = 0; this.hurtT = 0; this.whiteT = 0; this.targetT = 0; this.bossT = 0; this.mapT = 0; this.zoneT = 0; this.pingT = 0; this.hitT = 0; this.sayT = 0; this.reviveT = 0; this.slowT = 0; this.statusHint = {};
    this.toastMap = new Map();
    this.coinShown = G.save.coins;
    this.mapCtx = el.minimap.getContext('2d');
    this.faceDirty = true; this.plates = []; this.sel = 0; this.bagSel = 0; this.rankMode = 'arena'; this.lookYaw = 0.5; this.codexTab = 'monsters';

    // static icons
    el.menuIcon.innerHTML = icon('bot', ''); el.coinIcon.innerHTML = icon('coin', ''); el.powerIcon.innerHTML = icon('power', '');
    el.missionIcon.innerHTML = icon('star', ''); el.markerIcon.innerHTML = icon('pin', ''); el.coldIcon.innerHTML = icon('snow', '');
    el.btnFire.innerHTML = icon('fire', ''); el.btnJump.innerHTML = icon('up', ''); el.btnDown.innerHTML = icon('down', ''); el.btnDash.innerHTML = icon('dash', '');
    el.swapIcon.innerHTML = icon('swap', ''); el.nukeIcon.innerHTML = icon('atom', ''); el.btnCall.innerHTML = icon('car', ''); el.squadIcon.innerHTML = icon('squad', ''); el.orderIcon.innerHTML = icon('flag', '');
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
    const hp = clamp(p.hp / p.maxHp, 0, 1);
    this._put('hp', Math.round(hp * 100), (v) => { el.hpFill.style.transform = el.hpGhost.style.transform = `scaleX(${v / 100})`; el.hpFill.parentNode.classList.toggle('low', v < 30); });
    this._put('hpTxt', Math.ceil(p.hp), (v) => { el.hpTxt.textContent = v; });
    this._put('lowHp', hp < 0.25 && !G.cine, (v) => el.hurt.classList.toggle('low', v));
    this._put('shOn', p.maxShield > 0 || p.shield > 0, (v) => el.shMeter.classList.toggle('hidden', !v));
    if (p.shield > 0 || p.maxShield > 0) this._put('sh', Math.round(clamp(p.shield / Math.max(40, p.maxShield), 0, 1) * 50), (v) => { el.shFill.style.transform = `scaleX(${v / 50})`; });
    this._put('xp', Math.round(clamp(s.xp / xpNeed(s.level), 0, 1) * 100), (v) => { el.xpFill.style.transform = `scaleX(${v / 100})`; });
    if (this.coinShown !== s.coins) {
      const d = s.coins - this.coinShown;
      this.coinShown = Math.abs(d) < 1 ? s.coins : this.coinShown + d * Math.min(1, raw * 12);
    }
    this._put('coins', fmt(Math.round(this.coinShown)), (v) => { el.coinTxt.textContent = v; });
    if (this.faceDirty && G.avatar) { this.faceDirty = false; G.avatar.snapshot(null, s.look, { w: 96, h: 96, head: true, canvas: el.face }); }

    // slower things
    this.slowT -= raw;
    if (this.slowT <= 0) {
      this.slowT = 0.5;
      this._put('power', G.loot.score(), (v) => { el.powerTxt.textContent = fmt(v); });
      this._put('dot', s.sp > 0 || G.meta.pending > 0 || s.crates > 0, (v) => el.menuDot.classList.toggle('hidden', !v));
      this._put('zone', ZONES[zoneAt(G.targetPos.x, G.targetPos.z)].name, (v) => { el.zoneName.textContent = v; });
      let st = ''; for (const k in p.status) if (p.status[k] > 0) st += k + ',';
      this._put('status', st, (v) => { el.status.innerHTML = v.split(',').filter(Boolean).map((k) => `<span style="--ec:${ELEMENTS[STATUS_EL[k]].css}">${icon(ELEMENTS[STATUS_EL[k]].icon, '')}</span>`).join(''); });
    }

    // squad plates
    for (const pl of this.plates) {
      const m = pl.m;
      this._put('m:hp:' + m.id, Math.round((m.hp / m.maxHp) * 40), (v) => { pl.bar.style.transform = `scaleX(${v / 40})`; });
      this._put('m:dn:' + m.id, m.down, (v) => pl.node.classList.toggle('down', v));
      this._put('m:ab:' + m.id, m.abil <= 0 && !m.down, (v) => pl.pip.classList.toggle('rdy', v));
    }
    if (this.sayT > 0) { this.sayT -= raw; if (this.sayT <= 0) el.squadSay.classList.remove('on'); }

    // mission pill
    const m = G.missions.current, pr = G.missions.progress();
    this._put('mtxt', m ? m.text : 'Every island is safe! Try a Challenge', (v) => { el.missionTxt.textContent = v; });
    this._put('mprog', pr ? `${pr.have}/${pr.need}` : '', (v) => { el.missionProg.textContent = v; });
    if (this.pingT > 0) { this.pingT -= raw; if (this.pingT <= 0) el.mission.classList.remove('done'); }

    // crosshair, hit marker, dash
    const crossOn = !veh || veh.type === 'tank' || veh.type === 'heli';
    this._put('crossOff', !crossOn, (v) => el.cross.classList.toggle('off', v));
    this._put('lock', !veh && p.lock > 0.5, (v) => el.cross.classList.toggle('lock', v));
    if (this.hitT > 0) { this.hitT -= raw; if (this.hitT <= 0) el.hitMark.classList.remove('on', 'big'); }
    const dashK = veh ? 1 : clamp(1 - p.dashCool / p.dashMax, 0, 1);
    this._put('dashOn', dashK < 1, (v) => { el.dashPip.classList.toggle('on', v); el.btnDash.classList.toggle('cd', v); });
    if (dashK < 1) el.dashFill.style.transform = `scaleX(${dashK.toFixed(2)})`;

    // combo
    this._put('comboOn', G.combo >= 2, (v) => el.combo.classList.toggle('on', v));
    if (G.combo >= 2) this._put('combo', G.combo, (v) => { el.combo.innerHTML = `x${v}<small>COMBO</small>`; el.combo.classList.remove('hit'); void el.combo.offsetWidth; el.combo.classList.add('hit'); });

    // buttons
    const ctx = G.context;
    this._put('use', ctx ? ctx.label : '', (v) => { el.btnUse.classList.toggle('hidden', !v); if (v) { el.useTxt.textContent = v; el.useIcon.innerHTML = icon(ctx.icon, ''); } });
    const vt = veh ? veh.type : '';
    this._put('veh', vt, (v) => {
      el.btnJump.classList.toggle('hidden', v === 'buggy' || v === 'tank' || v === 'boat');
      el.btnJump.innerHTML = icon(v === 'plane' ? 'bomb' : 'up', '');
      el.btnDown.classList.toggle('hidden', v !== 'heli');
      el.btnDash.classList.toggle('hidden', !!v);
      el.wcard.classList.toggle('hidden', !!v);
      el.gauge.classList.toggle('hidden', !v);
      el.gUnit.textContent = v === 'boat' ? 'kn' : 'km/h';
    });
    if (veh) {
      // instruments in real units: one game unit is one metre
      const sp = Math.abs(veh.speed), air = veh.type === 'heli' || veh.type === 'plane';
      this._put('gSpd', Math.round(sp * (veh.type === 'boat' ? KNOT : KMH)), (v) => { el.gSpd.textContent = v; });
      this._put('gAlt', air ? Math.round(Math.max(0, veh.pos.y - Math.max(heightAt(veh.pos.x, veh.pos.z), 0)) / 5) * 5 : -1, (v) => { el.gAlt.textContent = v < 0 ? '' : `ALT ${v} m`; });
      const hd = (((Math.atan2(Math.sin(veh.yaw), -Math.cos(veh.yaw)) * 180) / Math.PI) + 360) % 360;
      this._put('gHdg', Math.round(hd / 5) * 5 % 360, (v) => { el.gHdg.textContent = `${String(v).padStart(3, '0')}° ${compass(v)}`; });
    }
    const owned = s.loadout.filter(Boolean).length;
    this._put('swapOn', !veh && owned > 1, (v) => el.btnSwap.classList.toggle('hidden', !v));
    this._put('swapTxt', s.slot + 1, (v) => { el.swapTxt.textContent = v; });
    this._put('callOn', !veh && G.has('beamer'), (v) => el.btnCall.classList.toggle('hidden', !v));
    const hasNuke = G.has('nuke');
    this._put('nukeOn', hasNuke, (v) => el.btnNuke.classList.toggle('hidden', !v));
    if (hasNuke) {
      this._put('nuke', Math.round(s.nuke), (v) => { el.nukeRing.style.strokeDashoffset = 110 * (1 - v / 100); });
      this._put('nukeReady', s.nuke >= 100 && !G.combat.nuke, (v) => el.btnNuke.classList.toggle('ready', v));
    }
    const sq = G.squad.active.length > 0;
    this._put('sqOn', sq, (v) => { el.btnSquad.classList.toggle('hidden', !v); el.btnOrder.classList.toggle('hidden', !v); });
    if (sq) {
      this._put('sqM', Math.round(G.squad.meter), (v) => { el.squadRing.style.strokeDashoffset = 110 * (1 - v / 100); el.btnSquad.classList.toggle('ready', v >= 100); });
      this._put('order', s.squad.order, (v) => { el.orderTxt.textContent = v; });
    }

    // weapon card
    if (!veh) {
      const it = G.loot.equipped();
      this._put('wkey', it.uid + ':' + it.lvl + ':' + s.slot + ':' + s.loadout.join(), () => {
        const d = G.loot.describe(it);
        el.wcard.style.setProperty('--rc', d.rar.css);
        el.wEl.style.setProperty('--ec', d.el ? d.el.css : '#4a5c94'); el.wEl.innerHTML = icon(d.el ? d.el.icon : 'fire', '');
        el.wName.textContent = it.name; el.wSub.textContent = `Lv ${it.lvl} · ${d.power} power · ${d.rar.name}`;
        el.wSlots.innerHTML = s.loadout.map((u, i) => `<i class="${i === s.slot ? 'on' : u ? '' : 'none'}"></i>`).join('');
      });
    }

    // overlays
    this._put('downed', !!G.downed, (v) => el.wind.classList.toggle('hidden', !v));
    if (G.downed) el.windFill.style.transform = `scaleX(${clamp(G.windK, 0, 1).toFixed(2)})`;
    if (this.reviveT > 0) { this.reviveT -= raw; if (this.reviveT <= 0) el.revive.classList.add('hidden'); }
    const cold = G.weather.cold;
    this._put('coldOn', cold > 0.06, (v) => el.cold.classList.toggle('hidden', !v));
    if (cold > 0.06) { el.coldFill.style.transform = `scaleX(${cold.toFixed(2)})`; if (!G.post.on) el.frost.style.opacity = (cold * 0.9).toFixed(2); }
    else this._put('frost0', true, () => { el.frost.style.opacity = 0; });
    if (cold > 0.06) this.c.frost0 = false;

    // timers
    if (this.targetT > 0) { this.targetT -= raw; if (this.targetT <= 0) el.target.classList.add('hidden'); }
    if (this.bossT > 0) { this.bossT -= raw; if (this.bossT <= 0) { el.boss.classList.add('hidden'); this.c.bossId = null; } }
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
    if (!name || this.bossT > 0) { this.targetT = 0.01; return; }
    this._put('tname', name, (v) => { el.targetName.textContent = v; });
    el.targetFill.style.transform = `scaleX(${clamp(frac, 0, 1).toFixed(3)})`;
    el.target.classList.remove('hidden');
    this.targetT = boss ? 1.2 : 2.6;
  }
  /** the big bar at the top during boss fights. e null hides it. brk: 0..1 stagger meter */
  bossBar(e, hp = 1, brk = 0, phase = 0) {
    const el = this.el;
    if (!e) { this.bossT = 0.6; return; }
    const def = e.def.bossId ? BOSSES[e.def.bossId] : null, key = e.def.bossId || 'king';
    this._put('bossId', key, () => {
      el.bossName.textContent = def ? def.name : e.def.name;
      const elm = def ? def.el : 'goo', weak = def ? def.weak : 'light';
      el.bossEl.innerHTML = elc(elm); el.bossWeak.innerHTML = `weak to ${elc(weak)}`;
      el.boss.classList.remove('hidden'); el.target.classList.add('hidden');
    });
    el.boss.classList.remove('hidden');
    const h = clamp(hp, 0, 1).toFixed(3);
    el.bossFill.style.transform = el.bossGhost.style.transform = `scaleX(${h})`;
    el.breakFill.style.transform = `scaleX(${clamp(brk, 0, 1).toFixed(2)})`;
    this._put('bossBroken', !!(e.ctrl && e.ctrl.state === 'stun'), (v) => el.boss.classList.toggle('broken', v));
    this.bossT = 6;
  }
  hurtFlash(from, pl, elm) {
    const h = this.el.hurt;
    h.style.setProperty('--hc', elm && ELEMENTS[elm] && elm !== 'goo' ? ELEMENTS[elm].css + 'b8' : 'rgba(255, 40, 60, .72)');
    h.classList.add('on'); this.hurtT = 0.16;
  }
  statusPing(elm) {
    const G = this.G, text = { fire: 'Burning! Keep moving', ice: 'Chilled! You are slower', toxin: 'Poisoned! Find a green orb', volt: 'Zapped! Shield drained', earth: 'Knocked back!' }[elm];
    if (!text || (this.statusHint[elm] || 0) > G.time) return;
    this.statusHint[elm] = G.time + 25; this.hint(text, 2.4);
  }
  statusTick() { this.el.hurt.classList.add('on'); this.hurtT = 0.05; }
  whiteout() { this.whiteT = 1.9; this.el.white.style.opacity = 1; }
  announce(big, small = '', dur = 2.6) { if (this.annQueue.length < 4) this.annQueue.push({ big, small, dur }); }
  hint(text, dur = 4) { this.el.hint.textContent = text; this.el.hint.classList.add('on'); this.hintT = dur; }
  missionPing() { this.el.mission.classList.add('done'); this.pingT = 1.6; }
  coinPing() { const c = this.el.coins; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  weaponPing() { const c = this.el.wcard; c.classList.remove('ping'); void c.offsetWidth; c.classList.add('ping'); }
  dot() { this.slowT = 0; }
  /** the X that flashes on the crosshair when a shot lands */
  hit(kind) {
    const h = this.el.hitMark;
    h.style.setProperty('--hm', kind === 'kill' ? '#ff4d5e' : kind === 'weak' ? '#ffe14a' : kind === 'crit' ? '#ff8a3c' : '#ffffff');
    h.classList.remove('on', 'big'); void h.offsetWidth; h.classList.add('on'); if (kind) h.classList.add('big');
    this.hitT = 0.34;
  }
  weatherChip(state, name, danger) {
    const el = this.el;
    el.weatherIcon.innerHTML = icon(WX_ICON[state] || 'cloud', ''); el.weatherTxt.textContent = name; el.weather.classList.toggle('danger', !!danger);
  }
  modeBar(title, sub = '') {
    const el = this.el;
    this._put('modeOn', !!title, (v) => { el.modeBar.classList.toggle('hidden', !v); el.mission.classList.toggle('hidden', v); });
    if (!title) return;
    this._put('modeT', title, (v) => { el.modeTitle.textContent = v; }); this._put('modeS', sub, (v) => { el.modeSub.textContent = v; });
  }
  reviveBar(name, k) {
    const el = this.el;
    this._put('revName', name, (v) => { el.reviveTxt.textContent = `Helping ${v} up…`; });
    el.reviveFill.style.transform = `scaleX(${clamp(k, 0, 1).toFixed(2)})`;
    el.revive.classList.remove('hidden'); this.reviveT = 0.25;
  }
  /** (re)build the squad plates under the hero's own */
  squadPlates() {
    const G = this.G, el = this.el;
    if (!G.squad || !G.avatar) return;
    el.squad.innerHTML = G.squad.active.map((m) => `<div class="mate" style="--mc:${m.def.css}"><img alt="" src="${G.avatar.face(m.id, mateLook(m.id))}"><div><b>${esc(m.def.call)}</b><u><i></i></u></div><em></em></div>`).join('');
    this.plates = G.squad.active.map((m, i) => { const node = el.squad.children[i]; return { m, node, bar: node.querySelector('u i'), pip: node.querySelector('em') }; });
    for (const k in this.c) if (k.startsWith('m:')) delete this.c[k];
  }
  squadSay(mate, text) {
    const el = this.el, G = this.G;
    el.squadSayFace.src = G.avatar.face(mate.id, mateLook(mate.id));
    el.squadSayName.textContent = mate.def.call; el.squadSayName.style.color = mate.def.css; el.squadSayText.textContent = text;
    el.squadSay.classList.add('on'); this.sayT = 3.6;
    G.audio.sfx('talk', { pitch: mate.id === 'anvil' ? 0.6 : mate.id === 'patch' ? 1.3 : 1 });
  }

  /** small note. A `key` merges repeats: "+3 Gears" */
  toast(text, ic = 'star', o = {}) {
    const key = o.key || Symbol('t');
    let t = this.toastMap.get(key);
    if (t) { t.n += o.n || 1; t.life = 3.1; t.el.lastChild.textContent = o.fmt ? o.fmt(t.n) : text; return; }
    if (this.toastMap.size >= 4) { const first = this.toastMap.keys().next().value; this.toastMap.get(first).el.remove(); this.toastMap.delete(first); }
    const div = document.createElement('div');
    div.className = 'toast ' + (o.cls || '');
    div.innerHTML = icon(ic) + '<span></span>';
    t = { el: div, life: 3.1, n: o.n || 1 };
    if (o.html) div.lastChild.innerHTML = o.html; else div.lastChild.textContent = o.fmt ? o.fmt(t.n) : text;
    this.el.toasts.appendChild(div);
    this.toastMap.set(key, t);
  }
  lootToast(it, res) {
    const d = this.G.loot.describe(it);
    const held = this.G.loot.equipped() === it;
    this.toast('', d.el ? d.el.icon : 'capsule', { cls: `loot r${it.rar}`, html: `<b>${esc(it.name)}</b><small>${d.rar.name} · ${d.power} power${held ? ' · equipped!' : res === 'equipped' ? ' · in your loadout' : ' · in your backpack'}</small>` });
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

  // ---------- story dialogue ----------
  /** lines: [[who, text, choices?], …]. Pauses the game; `done` runs when the last line closes. */
  dialogue(lines, done) {
    const G = this.G, el = this.el;
    if (this.dlg) { this.dlg.queue.push([lines, done]); return; }
    const d = this.dlg = { lines, i: -1, done, typing: null, full: '', queue: [], lock: false };
    el.dialog.classList.remove('hidden');
    this.showHud(false);
    G.pause('dialog');
    this._dlgNext();
    void d;
  }
  _dlgFace(who) {
    const G = this.G, el = this.el, f = el.dlgFace;
    f.classList.toggle('none', who === 'narr');
    if (who === 'narr') return;
    const id = who === 'log' ? 'orla' : who;
    if (SQUAD[id]) { f.innerHTML = '<canvas width="192" height="192"></canvas>'; G.avatar.snapshot(null, mateLook(id), { w: 192, h: 192, head: true, canvas: f.firstChild, yaw: 0.35 }); }
    else f.innerHTML = `<div style="padding:16%;color:${CAST[who].css};height:100%">${icon(who === 'nova' ? 'eye' : 'bot', '')}</div>`;
  }
  _dlgNext() {
    const d = this.dlg, el = this.el, G = this.G;
    if (!d) return;
    d.i++;
    if (d.i >= d.lines.length) return this._dlgEnd();
    const [who, text, choices] = d.lines[d.i], cast = CAST[who] || CAST.narr;
    this._put('dlgWho', who, () => this._dlgFace(who));
    el.dlgBox.style.setProperty('--dc', cast.css);
    el.dlgName.textContent = who === 'log' ? 'Captain Orla · recording' : cast.name;
    el.dlgText.classList.toggle('narr', who === 'narr');
    el.dlgChoices.innerHTML = ''; el.dlgNext.style.visibility = 'hidden';
    d.full = text; d.choices = choices || null; d.shown = 0;
    clearInterval(d.typing);
    d.typing = setInterval(() => {
      d.shown = Math.min(d.full.length, d.shown + 2);
      el.dlgText.textContent = d.full.slice(0, d.shown);
      if (d.shown % 6 === 0 && who !== 'narr') G.audio.sfx('talk', { vol: 0.5, pitch: who === 'anvil' ? 0.6 : who === 'patch' ? 1.35 : who === 'bolt' ? 1.7 : who === 'nova' ? 0.45 : 1 });
      if (d.shown >= d.full.length) this._dlgShown();
    }, 22);
  }
  _dlgShown() {
    const d = this.dlg, el = this.el;
    clearInterval(d.typing); d.typing = null;
    el.dlgText.textContent = d.full;
    if (d.choices) el.dlgChoices.innerHTML = d.choices.map((c, i) => `<button class="btn ghost" data-c="${i}">${icon('chat')}${esc(c[0])}</button>`).join('');
    else el.dlgNext.style.visibility = 'visible';
  }
  _dlgTap(choice) {
    const d = this.dlg, G = this.G;
    if (!d) return;
    if (d.typing) return this._dlgShown();
    if (d.choices) {
      if (choice === undefined) return;
      const c = d.choices[choice], who = d.lines[d.i][0];
      d.choices = null; G.audio.sfx('click');
      if (c[2] && c[3]) G.squad.addBond(c[2], c[3]);
      // the speaker answers what you picked
      d.lines.splice(d.i + 1, 0, [c[2] && CAST[c[2]] && who === 'narr' ? c[2] : who, c[1]]);
    }
    this._dlgNext();
  }
  _dlgEnd() {
    const d = this.dlg, el = this.el, G = this.G;
    clearInterval(d.typing);
    this.dlg = null; this.c.dlgWho = null;
    if (d.queue.length) { const [lines, done] = d.queue.shift(); if (d.done) d.done(); G.resume('dialog'); return this.dialogue(lines, done); }
    el.dialog.classList.add('hidden');
    if (!this.hubOpen) this.showHud(true);
    G.resume('dialog');
    if (d.done) d.done();
    if (this.hubOpen) this.renderHub();
  }

  // ---------- objective marker ----------
  _marker() {
    const G = this.G, el = this.el.marker, mp = G.meta.mode ? null : G.missions.markPos();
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
    this._put('markDist', d > 12 ? (d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m') : '', (v) => { this.el.markerDist.textContent = v; });
  }

  // ---------- minimap (heading-up) ----------
  _minimap() {
    const G = this.G, ctx = this.mapCtx, tp = G.targetPos, s = G.save, mf = G.world.mapFrame(tp.x), src = mf.canvas;
    const R = G.airborne || (G.vehicle && G.vehicle.type === 'boat') ? 260 : 125, k = 100 / R, yaw = G.camYaw;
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
      else if (shape === 3) { ctx.moveTo(100 + mx, 100 + my - r * 1.3); ctx.lineTo(100 + mx + r, 100 + my); ctx.lineTo(100 + mx, 100 + my + r * 1.3); ctx.lineTo(100 + mx - r, 100 + my); ctx.closePath(); }
      else ctx.arc(100 + mx, 100 + my, r, 0, 6.283);
      ctx.fill(); ctx.stroke();
    };
    if (!mf.moon) dot(POI.base[0], POI.base[1], '#ffffff', 5, true, 1);
    for (const b of G.world.beacons) dot(b.x, b.z, s.beacons.includes(b.id) ? '#35e4ff' : '#7d88a8', 4, false, 3);
    if (G.sun) for (const L of G.sun.locks) if (!L.open) dot(L.home.x, L.home.z, '#ffbf39', 4, false, 3);
    for (const n of G.enemies.nests) if (n.alive) dot(n.pos.x, n.pos.z, '#c04dff', 5.5, false, 0);
    for (const v of G.vehicles.list) if (v !== G.vehicle && G.vehicles.unlocked(v.type)) dot(v.pos.x, v.pos.z, VEH_COL[v.type], 4, false, 1);
    for (const c of G.pickups.cards) dot(c.pos.x, c.pos.z, CARDS[c.id].color, 4.5);
    for (const c of G.loot.caps) dot(c.x, c.z, RARITY[c.it.rar].css, 4, false, 3);
    if (s.skills.int >= 3) for (const c of G.pickups.chests) if (!c.open) dot(c.pos.x, c.pos.z, '#ffc928', 3.2, false, 1);
    if (G.airborne) for (const r of G.pickups.rings) if (r.alive) dot(r.pos.x, r.pos.z, '#ffe14a', 3);
    for (const e of G.enemies.list) if (e.alive && !e.immune && (e.boss || G.has('radar'))) dot(e.pos.x, e.pos.z, e.boss ? '#ff2d6f' : '#ff5a3c', e.boss ? 6.5 : 2.6, e.boss && e.ctrl && e.ctrl.fighting);
    for (const m of G.squad.active) if (!G.squad.hidden) dot(m.pos.x, m.pos.z, m.down ? '#ff4d5e' : m.def.css, 3.6);
    const tw = G.weather.twister; if (tw && tw.on) dot(tw.pos.x, tw.pos.z, '#ffffff', 7, false, 2);
    const mp = G.meta.mode ? null : G.missions.markPos();
    if (mp) dot(mp.x, mp.z, '#ffd23f', 6, true, 2);
    // hero arrow
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(100, 88); ctx.lineTo(109, 110); ctx.lineTo(100, 105); ctx.lineTo(91, 110); ctx.closePath(); ctx.fill(); ctx.stroke();
    // north tick
    const nx = 100 - sy * 88, ny = 100 - cy * 88;
    ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(nx, ny, 7, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 10px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx, ny + 0.5);
  }

  _bigMap() {
    const cv = document.getElementById('bigMap'); if (!cv) return;
    const G = this.G, ctx = cv.getContext('2d'), W = cv.width, s = G.save, mf = G.world.mapFrame(G.targetPos.x), f = W / mf.size;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mf.canvas, 0, 0, W, W);
    const at = (x, z) => [(x - mf.ox) * f, (z - mf.oz) * f];
    const dot = (x, z, col, r, sq) => { const [a, b] = at(x, z); ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); if (sq) ctx.rect(a - r, b - r, r * 2, r * 2); else ctx.arc(a, b, r, 0, 6.283); ctx.fill(); ctx.stroke(); };
    const label = (x, z, text, col = '#fff', size = 17) => { const [a, b] = at(x, z); ctx.font = `700 ${size}px "Chakra Petch", Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.fillStyle = col; ctx.strokeText(text, a, b); ctx.fillText(text, a, b); };
    for (const n of G.enemies.nests) dot(n.pos.x, n.pos.z, n.alive ? '#c04dff' : '#58d16a', 7);
    for (const v of G.vehicles.list) if (G.vehicles.unlocked(v.type)) dot(v.pos.x, v.pos.z, VEH_COL[v.type], 5, true);
    for (const c of G.pickups.cards) dot(c.pos.x, c.pos.z, CARDS[c.id].color, 6);
    for (const b of G.world.beacons) dot(b.x, b.z, s.beacons.includes(b.id) ? '#35e4ff' : '#7d88a8', 7, true);
    if (G.sun) for (const L of G.sun.locks) if ((L.isle === 'moon') === !!mf.moon) dot(L.home.x, L.home.z, L.open ? '#58d16a' : '#ffbf39', 5.5);
    if (mf.moon) { label(ISLES.moon.c[0], ISLES.moon.c[1] - 300, 'The Moon'); const a = POI.arenas.moon; dot(a[0], a[1], s.bosses.includes('moon') ? '#58d16a' : '#ff2d6f', 11); }
    else {
      for (const id of ISLE_ORDER) { if (id === 'moon') continue; const I = ISLES[id], seen = s.isles.includes(id); label(I.c[0], I.c[1] - I.r - 24, seen ? I.name : '? ? ?', seen ? '#fff' : '#9fb0d8', 20); }
      for (const id of BOSS_ORDER) { if (id === 'moon') continue; const a = POI.arenas[id]; dot(a[0], a[1], s.bosses.includes(id) ? '#58d16a' : '#ff2d6f', 10); }
      dot(POI.base[0], POI.base[1], '#fff', 7, true);
      dot(POI.crater[0], POI.crater[1], s.kingDown ? '#58d16a' : '#ff2d6f', 10);
    }
    const mp = G.missions.markPos();
    if (mp && (mp.x > 3000) === mf.moon) { const [a, b] = at(mp.x, mp.z); ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 7 : 16; ctx.lineTo(a + Math.cos(an) * rr, b + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const [px, pz] = at(G.targetPos.x, G.targetPos.z);
    ctx.save(); ctx.translate(px, pz); ctx.rotate(-G.camYaw); ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(11, 12); ctx.lineTo(0, 6); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // ═════════════════════════ title ═════════════════════════
  titleReady() {
    const G = this.G, el = this.el, s = G.save;
    el.loading.classList.add('hidden');
    el.diffPick.classList.remove('hidden'); el.btnPlay.classList.remove('hidden'); el.titleLinks.classList.remove('hidden');
    el.btnPlay.textContent = s.started ? 'CONTINUE' : 'PLAY';
    el.btnNew.classList.toggle('hidden', !s.started);
    if (s.started) el.titleFoot.textContent = `${s.callsign || 'Ranger'} · ${rankFor(s.level)} · Level ${s.level} · Save slot ${Save.slot + 1}`;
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
    for (const scr of [el.title, el.hub, el.modal, el.dialog]) scr.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.diffPick.addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (!b) return; G.setDiff(b.dataset.diff); G.audio.unlock(); G.audio.sfx('click'); this._diffCards(); });
    el.btnPlay.addEventListener('click', () => G.start());
    el.btnNew.addEventListener('click', () => this.confirm('Start a new game?', 'This save slot goes back to level 1. This cannot be undone.', 'New game', () => G.newGame()));
    el.btnSlots.addEventListener('click', () => { G.audio.unlock(); this.slotsModal(); });
    press(el.btnMenu, () => this.openHub());
    press(el.mission, () => this.openHub('missions'));
    press(el.wcard, () => this.openHub('arsenal'));
    el.wcard.classList.add('tap');
    press(el.skip, () => G.skipCine());
    el.hubClose.addEventListener('click', () => this.closeHub());
    el.tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; this.tab = b.dataset.tab; G.audio.sfx('click'); this.renderHub(); });
    el.hubBody.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this._act(b.dataset.act, b.dataset.id, b); });
    el.modalBox.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b && this.modalActs[b.dataset.m]) this.modalActs[b.dataset.m](b); });
    el.dialog.addEventListener('click', (e) => { const c = e.target.closest('[data-c]'); if (e.target === el.dlgSkip) return; this._dlgTap(c ? +c.dataset.c : undefined); });
    el.dlgSkip.addEventListener('click', () => { const d = this.dlg; if (!d) return; clearInterval(d.typing); d.i = d.lines.length; d.choices = null; this._dlgEnd(); });
    window.addEventListener('keydown', (e) => {
      if (!this.dlg) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { e.preventDefault(); this._dlgTap(this.dlg.choices && !this.dlg.typing ? 0 : undefined); }
      else if (/^Digit[1-3]$/.test(e.code) && this.dlg.choices && !this.dlg.typing) { const i = +e.code.slice(5) - 1; if (this.dlg.choices[i]) this._dlgTap(i); }
    });
  }

  // ═════════════════════════ hub ═════════════════════════
  openHub(tab, atWorkshop = false) {
    const G = this.G;
    if (G.state !== 'play' || G.cine || this.modalOpen || this.dlg) return;
    if (tab) this.tab = tab;
    this.atWorkshop = atWorkshop || G.nearWorkshop;
    this.hubOpen = true;
    this.showHud(false);
    this.el.hub.classList.remove('hidden');
    G.pause('hub');
    G.audio.sfx('click');
    G.meta.refresh();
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
    const dots = { skills: s.sp > 0, robot: MODULE_ORDER.some((id) => this._canBuild(id)), cards: s.cards.some((c) => !s.quiz.includes(c)), quests: G.meta.pending > 0, arsenal: s.crates > 0 || s.inv.some((i) => i.fresh && !G.loot.isEquipped(i.uid)), squad: SQUAD_ORDER.some((id) => G.story.canTalk(id)) };
    el.tabs.innerHTML = TABS.map(([id, name, ic]) => `<button class="tab${id === this.tab ? ' sel' : ''}" data-tab="${id}">${icon(ic)}${name}${dots[id] ? '<i></i>' : ''}</button>`).join('');
    el.hubTitle.textContent = this.tab === 'robot' ? 'Robot Workshop' : TABS.find((t) => t[0] === this.tab)[1];
    el.wallet.innerHTML = `<span class="chip">${icon('coin')}${fmt(s.coins)}</span><span class="chip sun">${icon('star')}${s.track.stars}</span>` + Object.keys(PARTS).map((k) => `<span class="chip">${icon(k === 'scrap' ? 'cog' : k)}${s.parts[k]}</span>`).join('');
    const top = el.hubBody.scrollTop;
    el.hubBody.innerHTML = this['_tab_' + this.tab]();
    el.hubBody.scrollTop = this._lastTab === this.tab ? top : 0;
    this._lastTab = this.tab;
    if (this.tab === 'map') this._bigMap();
    if (this.tab === 'locker') { const cv = document.getElementById('lookCanvas'); if (cv) G.avatar.snapshot(null, s.look, { w: 300, h: 400, canvas: cv, yaw: this.lookYaw, cheer: true }); }
    if (this.tab === 'ranks') G.meta.fetch();
    const sel = el.tabs.querySelector('.sel'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  _tab_missions() {
    const G = this.G, s = G.save, ms = G.missions, cur = s.story;
    let h = `<p class="lead">Story <b>${Math.min(cur, STORY.length)} / ${STORY.length}</b> · ${rankFor(s.level)} · Level ${s.level} · Power <b>${fmt(G.loot.score())}</b>. Follow the yellow marker and Pip will show you the way.</p>`;
    for (let i = Math.max(0, cur - 1); i < Math.min(STORY.length, cur + 3); i++) {
      const st = STORY[i], done = i < cur, now = i === cur, pr = now ? ms.progress() : null;
      h += `<div class="mrow sticker ${done ? 'done' : now ? '' : 'later'}"><div class="n">${done ? icon('check', '') : i + 1}</div><div class="t">${now || done ? esc(st.text) : 'A surprise mission'}<small>${rewardText(st.reward)}</small>${pr ? `<div class="pbar"><i style="width:${(pr.have / pr.need) * 100}%"></i></div>` : ''}</div></div>`;
    }
    if (cur >= STORY.length) h += `<div class="mrow sticker done"><div class="n">${icon('trophy', '')}</div><div class="t">You finished the story!<small>Quests, Arena Rush and Boss Rush never run out.</small></div></div>`;
    h += '<div class="sect">Bounties</div>';
    for (const b of ms.bountyList()) h += `<div class="mrow sticker"><div class="n">${icon('star', '')}</div><div class="t">${esc(b.text)}<small>${b.prog} / ${b.need} · +${b.reward} coins</small><div class="pbar"><i style="width:${(b.prog / b.need) * 100}%"></i></div></div></div>`;
    h += `<div class="sect">Vehicles</div><div class="grid">`;
    for (const t in VEHICLES) {
      const v = VEHICLES[t], ok = G.vehicles.unlocked(t), left = v.need - s.nests.length;
      h += `<div class="item sticker ${ok ? '' : 'locked'}"><h3><span class="swatch" style="background:${VEH_COL[t]};padding:5px;color:#0a1022">${icon(VEH_ICON[t], '')}</span>${v.name}</h3><p>${ok ? v.hint + (t === 'boat' ? ' It waits at the dock of whichever island you are on.' : ' Find it on its pad at Robo Base.') : `Free ${left} more nest${left > 1 ? 's' : ''} to unlock.`}</p></div>`;
    }
    return h + '</div>';
  }

  _tab_quests() {
    const G = this.G, s = G.save, M = G.meta, t = s.track, tier = M.tier, into = t.stars % TRACK_STEP;
    let h = `<p class="lead">Finish quests to earn <b>stars</b>. Every ${TRACK_STEP} stars opens a reward on the Star Track. You are on tier <b>${tier}</b> with <b>${into} / ${TRACK_STEP}</b> stars to the next one.</p>`;
    h += `<div class="pbar" style="height:12px;margin:0 2px 10px"><i style="width:${into}%"></i></div>`;
    if (M.pending) h += `<button class="btn go" data-act="claim" style="margin:0 2px 6px">${icon('gift')}Claim reward${M.pending > 1 ? ` (${M.pending})` : ''}: ${esc(M.rewardText(M.rewardAt(t.claimed)))}</button>`;
    h += '<div class="track">';
    for (let i = Math.max(0, t.claimed - 1); i < Math.max(t.claimed + 9, tier + 2); i++) {
      const r = M.rewardAt(i), got = i < t.claimed, ready = !got && i < tier;
      h += `<div class="tier ${got ? 'got' : ready ? 'ready' : i === tier ? 'next' : ''}"><b>TIER ${i + 1}</b>${icon(got ? 'check' : r.cos ? 'user' : r.crate ? 'capsule' : r.rare ? 'fire' : r.sp ? 'zap' : r.coins ? 'coin' : 'cog', 'ic')}${esc(M.rewardText(r))}</div>`;
    }
    h += '</div>';
    const row = (it, weekly) => `<div class="mrow sticker ${it.done ? 'done' : ''}"><div class="n">${icon(it.done ? 'check' : 'star', '')}</div><div class="t">${esc(M.questText(it))}<small>${Math.min(Math.floor(it.p), it.n)} / ${it.n} · +${M.questStars(it, weekly)} stars</small><div class="pbar"><i style="width:${Math.min(100, (it.p / it.n) * 100)}%"></i></div></div></div>`;
    const now = new Date(), left = 24 - now.getHours();
    h += `<div class="sect">Today's quests · new in ${left} h</div>` + s.quests.daily.map((q) => row(q, false)).join('');
    h += '<div class="sect">This week</div>' + s.quests.weekly.map((q) => row(q, true)).join('');
    h += `<p class="note">${icon('gift')} Daily gift streak: <b>${s.daily.streak}</b> day${s.daily.streak === 1 ? '' : 's'}. Come back tomorrow for a bigger gift. There is no shop and nothing to buy with real money.</p>`;
    return h;
  }

  _wtile(it, o = {}) {
    if (!it) return `<button class="wtile r0 empty${o.sel ? ' sel' : ''}" data-act="${o.act || 'slot'}" data-id="${o.id}"><small>Empty slot ${o.slot || ''}</small></button>`;
    const d = this.G.loot.describe(it);
    return `<button class="wtile r${it.rar}${o.sel ? ' sel' : ''}" data-act="${o.act || 'pick'}" data-id="${o.id ?? it.uid}">${it.fresh && !o.slot ? '<span class="new">NEW</span>' : ''}<b>${esc(it.name)}</b><small>${d.rar.name} ${esc(d.type)} · Lv ${it.lvl}</small><span class="pw">${icon('power')}${d.power}${d.el ? ' ' + elc(it.el, ';font-size:12px') : ''}</span>${o.slot ? `<span class="slotn">SLOT ${o.slot}</span>` : ''}</button>`;
  }
  _tab_arsenal() {
    const G = this.G, s = G.save, L = G.loot;
    let h = '<p class="lead">Weapons drop from monsters, chests, nests and bosses. Every one is different: <b>rarity</b>, <b>element</b> and <b>perks</b> are rolled at random. Carry three and swap any time.</p>';
    if (s.crates > 0) h += `<div class="capsules sticker">${icon('capsule', 'big')}<div><b>${s.crates} weapon capsule${s.crates > 1 ? 's' : ''}</b><small>Open one and pick 1 of 3 weapons.</small></div><button class="btn go" data-act="openCrate">Open</button></div>`;
    h += '<div class="loadout">' + s.loadout.map((u, i) => this._wtile(L.get(u), { act: 'slot', id: i, slot: i + 1, sel: this.sel === i && !this.bagSel })).join('') + '</div>';
    const cur = L.get(s.loadout[this.sel]);
    const it = L.get(this.bagSel) || cur;
    if (it) {
      const d = L.describe(it), eq = L.isEquipped(it.uid), cost = weaponUpCost(it), w = WEAPONS[it.type];
      const cmp = !eq && cur ? d.power - weaponPower(cur) : 0;
      h += `<div class="detail sticker r${it.rar}"><div><div class="sub">${d.rar.name} ${esc(d.type)} · Level ${it.lvl} / ${WEAPON_MAX}</div><h3>${esc(it.name)}</h3><p>${esc(w.blurb)}</p></div><div class="pwr">${d.power}<small>POWER${cmp ? ` <span class="${cmp > 0 ? 'up' : 'dn'}" style="color:${cmp > 0 ? '#7df0a8' : '#ff8a96'}">${cmp > 0 ? '▲' : '▼'}${Math.abs(cmp)}</span>` : ''}</small></div>`;
      h += `<div class="stats"><span class="chip">Damage <b>${d.dmg}${d.perSec ? '/s' : ''}</b></span><span class="chip">Rate <b>${d.rate}</b></span><span class="chip">Crit <b>${d.crit}%</b></span>${d.el ? `<span class="chip" style="border-color:${d.el.css}">${elc(it.el)} ${d.el.name}: ${d.el.tip} · strong vs ${ELEMENTS[d.el.beats].name}</span>` : '<span class="chip">No element</span>'}</div>`;
      if (d.perks.length) h += '<div class="perkl">' + d.perks.map((p) => `<span><b>${p.name}</b> · ${p.text}</span>`).join('') + '</div>';
      h += '<div class="acts">';
      if (!eq) h += `<button class="btn go" data-act="equip" data-id="${it.uid}">Equip in slot ${this.sel + 1}</button>`;
      if (it.lvl < WEAPON_MAX) h += `<button class="btn ${L.canUpgrade(it) ? '' : 'off'}" data-act="upW" data-id="${it.uid}">${icon('up')}Upgrade · ${icon('coin')}${cost.coins} ${icon('cog')}${cost.scrap}</button>`;
      else h += '<button class="btn off">Max level</button>';
      if (!eq && s.inv.length > 1) h += `<button class="btn ghost" data-act="salvage" data-id="${it.uid}">${icon('cog')}Salvage +${RARITY[it.rar].salvage + (it.lvl - 1) * 2}</button>`;
      h += '</div></div>';
    }
    const bag = s.inv.filter((i) => !L.isEquipped(i.uid)).sort((a, b) => weaponPower(b) - weaponPower(a));
    h += `<div class="sect">Backpack · ${s.inv.length} / ${BAG}</div>`;
    if (!bag.length) h += '<p class="note">Your backpack is empty. Pop elite monsters and open chests to find more weapons.</p>';
    else {
      h += '<div class="bag">' + bag.map((i) => this._wtile(i, { sel: this.bagSel === i.uid })).join('') + '</div>';
      h += `<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn ghost sm" data-act="salvageAll" data-id="0">Salvage all Common</button><button class="btn ghost sm" data-act="salvageAll" data-id="1">Salvage Common + Uncommon</button></div>`;
    }
    h += `<p class="note">${icon('target')} Aim for the glowing <b>weak spot</b> on a monster for double damage. Use the element it is weak to for +50%. Scrap from salvaged weapons pays for upgrades.</p>`;
    return h;
  }

  _tab_locker() {
    const G = this.G, s = G.save, L = s.look, c = s.cosmetics;
    const group = (title, kind, table, key) => {
      let g = `<div class="sect">${title}</div><div class="swgrid">`;
      for (const id in table) {
        const it = table[id], own = L.owned[kind].includes(id) || (it.lock && s.kingDown), on = L[key] === id, a = it.a !== undefined ? hex(it.a) : it.color ? hex(it.color) : '#5a6a9a', b = it.b !== undefined ? hex(it.b) : a;
        g += `<button class="sw${on ? ' sel' : ''}${!own && it.lock ? ' lock' : ''}" data-act="look" data-id="${kind}:${id}"><span class="dot2" style="--a:${a};--b:${b}"></span>${it.name}<small>${on ? 'ON' : own ? 'Owned' : it.lock ? it.lock : icon('coin') + it.cost}</small></button>`;
      }
      return g + '</div>';
    };
    const tints = (key, title) => `<div class="sect">${title}</div><div class="tints"><button class="auto${L[key] < 0 ? ' sel' : ''}" data-act="tint" data-id="${key}:-1" aria-label="Suit default"></button>${TINTS.map((t, i) => `<button class="${L[key] === i ? 'sel' : ''}" style="background:${hex(t)}" data-act="tint" data-id="${key}:${i}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>`;
    let h = `<div class="lockerTop"><canvas id="lookCanvas" width="300" height="400"></canvas><div class="lockerSide"><div class="sub" style="font-family:var(--display);letter-spacing:.1em;color:#93a3c8;font-size:12px">CALL SIGN</div><div class="callsign">${esc(s.callsign)}</div>
      <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" data-act="reroll">New call sign</button><button class="btn ghost sm" data-act="turn">Turn around</button></div>
      <p class="note">This is your ranger. Call signs are made from fun words, so nobody ever needs to type a real name. Suits and colours are just for style.</p>
      <div class="seg"><button class="btn${s.settings.view === 'fp' ? ' sel' : ''}" data-act="set" data-id="view:fp">First person</button><button class="btn${s.settings.view === 'tp' ? ' sel' : ''}" data-act="set" data-id="view:tp">Third person</button></div></div></div>`;
    h += group('Suits', 'suits', SUITS, 'suit') + tints('a', 'Main colour') + tints('b', 'Trim colour') + group('Helmets', 'helms', HELMS, 'helm') + group('Backpacks', 'packs', PACKS, 'pack') + group('Trails', 'trails', TRAILS, 'trail');
    h += '<div class="sect">Pip\'s hats</div><div class="swgrid">';
    for (const id in HATS) { const it = HATS[id], own = c.hats.includes(id), on = c.hat === id; h += `<button class="sw${on ? ' sel' : ''}" data-act="hat" data-id="${id}">${icon(id === 'none' ? 'bot' : 'hat', 'ic')}${it.name}<small>${on ? 'ON' : own ? 'Owned' : icon('coin') + it.cost}</small></button>`; }
    h += '</div><div class="sect">Pip\'s paint</div><div class="swgrid">';
    for (const id in PAINTS) { const it = PAINTS[id], own = c.paints.includes(id), on = c.paint === id, bg = id === 'rainbow' ? 'conic-gradient(#ff5a6e,#ffd23f,#8dff4a,#35e4ff,#a97bff,#ff5a6e)' : hex(it.hex); h += `<button class="sw${on ? ' sel' : ''}" data-act="paint" data-id="${id}"><span class="dot2" style="background:${bg}"></span>${it.name}<small>${on ? 'ON' : own ? 'Owned' : icon('coin') + it.cost}</small></button>`; }
    return h + '</div>';
  }

  _tab_squad() {
    const G = this.G, s = G.save, sq = G.squad;
    let h = `<p class="lead">Rangers fight better together. Up to <b>${sq.max}</b> friends follow you, use their own abilities, pick you up when you fall, and charge a <b>Team Strike</b> (${Math.round(sq.meter)}%). Talk with them to grow your bond.</p>`;
    h += `<div class="setrow sticker"><div>Squad order<small>${isTouchUI() ? 'Tap the flag button in battle' : 'Press G in battle'} · Team Strike: ${isTouchUI() ? 'the squad button' : 'T'}</small></div><div class="seg">${[['follow', 'Follow'], ['attack', 'Attack'], ['hold', 'Hold']].map(([v, l]) => `<button class="btn${s.squad.order === v ? ' sel' : ''}" data-act="order" data-id="${v}">${l}</button>`).join('')}</div></div>`;
    for (const id of SQUAD_ORDER) {
      const d = SQUAD[id];
      if (!sq.unlocked(id)) { h += `<div class="mcard sticker locked" style="--mc:${d.css}"><div class="em" style="width:84px;height:84px;border-radius:14px;background:rgba(255,255,255,.08);padding:22px;color:#7d88a8">${icon('lock', '')}</div><div><h3>? ? ?<small>${d.role}</small></h3><p>You will meet this ranger later in the story.</p></div></div>`; continue; }
      const on = s.squad.active.includes(id), xp = s.squad.bond[id] || 0; let lv = 1; while (lv < 5 && xp >= BOND[lv]) lv++; const a = BOND[lv - 1], b = BOND[lv] ?? BOND[BOND.length - 1];
      h += `<div class="mcard sticker" style="--mc:${d.css}"><img alt="" src="${G.avatar.face(id, mateLook(id))}"><div><h3>${esc(d.name)} · “${esc(d.call)}”<small>${d.role} ${elc(d.el, ';font-size:11px')}</small></h3><p>${esc(d.text)}</p>
        <p><b style="color:${d.css}">${esc(d.ability)}</b> · likes ${esc(d.likes)} · afraid of ${esc(d.fears)}</p>
        <div class="bond">BOND ${lv}<div class="pbar"><i style="width:${lv >= 5 ? 100 : clamp(((xp - a) / (b - a)) * 100, 0, 100)}%"></i></div>${lv < 5 ? `<span style="color:#93a3c8">next: ${esc(BOND_PERK[lv + 1])}</span>` : '<span style="color:var(--sun)">MAX</span>'}</div>
        <div class="acts"><button class="btn ${on ? 'alt' : 'ghost'} sm" data-act="mate" data-id="${id}">${on ? icon('check') + 'In the squad' : 'Add to squad'}</button>${G.story.canTalk(id) ? `<button class="btn go sm" data-act="talk" data-id="${id}">${icon('chat')}Talk</button>` : ''}</div></div></div>`;
    }
    h += `<div class="sect">Play together</div><div class="grid">${G.net.lobby().map((p) => `<div class="item sticker"><h3>${icon(p.kind === 'npc' ? 'bot' : 'user')}${esc(p.name)}</h3><p>${p.you ? 'You · this device' : 'AI ranger · ready'}</p></div>`).join('')}</div>
      <p class="note">${icon('squad')} Online co-op is planned: the game already treats every squad member as a "player slot" that sends the same moves a real friend would. For now your teammates are AI rangers, so you can always play as a team, even offline.</p>`;
    return h;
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
    let h = `<p class="lead">Find a <b>tech card</b>, collect <b>parts</b>, then build a new module for Pip. ${this.atWorkshop ? 'You are at the Workshop. Build away!' : 'Go to the <b>Workshop dome</b> at Robo Base to build.'}</p><div class="grid">`;
    for (const id of MODULE_ORDER) {
      const m = MODULES[id], built = s.modules.includes(id), card = s.cards.includes(m.card), can = this._canBuild(id);
      const cost = Object.entries(m.cost).map(([k, n]) => `<span class="chip ${built ? '' : s.parts[k] >= n ? 'ok' : 'need'}">${icon(k === 'scrap' ? 'cog' : k)}${n}</span>`).join('');
      h += `<div class="item sticker ${built ? 'done' : card ? '' : 'locked'}">${built ? '<span class="tag">BUILT</span>' : ''}<h3>${icon(CARD_ICON[m.card])}${m.name}</h3><p>${m.blurb}</p>`;
      if (built) h += '';
      else if (!card) h += `<p>${icon('lock')} Needs the <b>${CARDS[m.card].name}</b> card</p>`;
      else h += `<div class="row">${cost}</div><button class="btn ${can && this.atWorkshop ? 'go' : 'off'}" data-act="build" data-id="${id}">${icon('wrench')}${!this.atWorkshop ? 'Go to the Workshop' : can ? 'Build' : 'Need more parts'}</button>`;
      h += '</div>';
    }
    return h + '</div>';
  }

  _tab_cards() {
    const s = this.G.save;
    let h = `<p class="lead">You found <b>${s.cards.length} of ${CARD_ORDER.length}</b> tech cards. Each one teaches how real robots and weather work, and unlocks a module. Tap a card to read it.</p><div class="cgrid">`;
    for (const id of CARD_ORDER) {
      const c = CARDS[id];
      if (s.cards.includes(id)) h += `<button class="cardTile" style="background:${c.color}" data-act="card" data-id="${id}">${icon(CARD_ICON[id], 'big')}${c.name}${s.quiz.includes(id) ? '' : '<span class="chip">Quiz!</span>'}</button>`;
      else h += `<div class="cardTile miss">${icon('lock', 'big')}${NESTS.some((n) => n.card === id) ? 'Inside a goo nest' : 'Look for a light beam'}</div>`;
    }
    return h + '</div>';
  }

  _tab_codex() {
    const G = this.G, s = G.save, t = this.codexTab;
    let h = `<div class="seg" style="margin-bottom:12px">${[['monsters', 'Monsters'], ['bosses', 'Bosses'], ['elements', 'Elements'], ['journal', 'Journal']].map(([v, l]) => `<button class="btn${t === v ? ' sel' : ''}" data-act="codex" data-id="${v}">${l}</button>`).join('')}</div>`;
    if (t === 'monsters') {
      const list = Object.keys(MONSTERS).filter((k) => !MONSTERS[k].bossId && k !== 'king' && k !== 'mirror');
      h += `<p class="lead">Pop a monster to learn about it. Research levels at ${CODEX_STEPS.join(', ')} pops give stars.</p><div class="cdx">`;
      for (const k of list) {
        const d = MONSTERS[k], n = s.codex[k] || 0, seen = n > 0 || s.seen.includes(k), elm = d.el || 'goo', weak = d.weak || counterOf(elm);
        if (!seen) { h += `<div class="item sticker unk"><h3>${icon('lock')}? ? ?</h3><p>Not met yet.</p></div>`; continue; }
        const lv = CODEX_STEPS.filter((x) => n >= x).length;
        h += `<div class="item sticker" style="--ec:${ELEMENTS[elm].css}"><h3>${elc(elm)}${esc(d.name)}</h3><p>${esc(d.fact || '')}</p><div class="weakrow">Weak to ${elc(weak)} ${ELEMENTS[weak].name} · popped <b style="color:#fff">${fmt(n)}</b></div><div class="pips" style="--c:${ELEMENTS[elm].css}">${CODEX_STEPS.map((x, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>`;
      }
      h += '</div>';
    } else if (t === 'bosses') {
      h += '<p class="lead">Every giant has three phases, a weak spot, and a <b>break meter</b>. Fill it with weak-spot hits and the right element to stun them.</p><div class="cdx">';
      for (const id of BOSS_ORDER) {
        const b = BOSSES[id], beat = s.bosses.includes(id), met = beat || s.isles.includes(b.isle);
        h += met ? `<div class="item sticker ${beat ? 'done' : ''}" style="--ec:${ELEMENTS[b.el].css}">${beat ? '<span class="tag">BEATEN</span>' : ''}<h3>${elc(b.el)}${esc(b.name)}</h3><p><b>${esc(b.title)}</b> · ${ISLES[b.isle].name}</p><p>${esc(beat ? b.fact : b.intro)}</p><div class="weakrow">Weak to ${elc(b.weak)} ${ELEMENTS[b.weak].name}</div></div>`
          : `<div class="item sticker unk"><h3>${icon('lock')}? ? ?</h3><p>Something huge lives on ${s.isles.includes(b.isle) ? ISLES[b.isle].name : 'an island you have not seen'}.</p></div>`;
      }
      h += `<div class="item sticker ${s.kingDown ? 'done' : ''}" style="--ec:${ELEMENTS.goo.css}">${s.kingDown ? '<span class="tag">BEATEN</span>' : ''}<h3>${elc('goo')}Goo King</h3><p><b>Ruler of the crater</b> · Monster Island</p><p>${s.kingDown ? 'He was only a puddle of something bigger.' : 'He hides behind the Goo Shield. Only the Mega Nuke can open it.'}</p><div class="weakrow">Weak to ${elc('light')} Light</div></div></div>`;
    } else if (t === 'elements') {
      h += '<p class="lead">Six elements, each one strong against another. A weapon of the right element does <b>+50%</b> damage and leaves a special effect.</p><div class="cdx">';
      for (const e of EL_ORDER) { const d = ELEMENTS[e], by = counterOf(e); h += `<div class="item sticker" style="--ec:${d.css}"><h3>${elc(e)}${d.name}</h3><p>${d.tip}.</p><div class="weakrow">Strong against ${elc(d.beats)} ${ELEMENTS[d.beats].name}</div><div class="weakrow">Weak against ${elc(by)} ${ELEMENTS[by].name}</div></div>`; }
      h += '</div>';
    } else {
      const j = G.story.journal();
      h += `<p class="lead">Your story so far: <b>${j.length}</b> chapters. Replay any scene.</p>`;
      if (!j.length) h += '<p class="note">Nothing here yet. Keep following the missions!</p>';
      j.forEach((sc, i) => { h += `<div class="mrow sticker"><div class="n">${i + 1}</div><div class="t">${esc(sc.title)}</div><button class="btn ghost sm" data-act="replay" data-id="${sc.id}">Replay</button></div>`; });
    }
    return h;
  }

  _tab_ranks() {
    const G = this.G, s = G.save, M = G.meta, mode = this.rankMode;
    let h = '<p class="lead">Challenge modes are short, replayable runs with their own scoreboards. Beat the ranger above you!</p><div class="modes">';
    for (const id in MODES) {
      const d = MODES[id], why = M.canStart(id), r = M.rank(id);
      h += `<div class="item sticker"><h3>${icon(d.icon)}${d.name}</h3><p>${d.text}</p><p>Best: <b style="color:var(--sun)">${M.fmt(id, s.best[id])}</b> · Rank ${s.best[id] ? '#' + r.place : '—'}</p>${why ? `<p class="note" style="margin:6px 0 0">${icon('lock')} ${esc(why)}</p>` : `<button class="btn go" data-act="mode" data-id="${id}">Start</button>`}</div>`;
    }
    h += `</div><div class="sect">Scoreboard</div><div class="seg" style="margin-bottom:10px">${[['arena', 'Arena Rush'], ['trial', 'Sky Trial'], ['rush', 'Boss Rush'], ['power', 'Power']].map(([v, l]) => `<button class="btn${mode === v ? ' sel' : ''}" data-act="rank" data-id="${v}">${l}</button>`).join('')}</div>`;
    const rows = M.board(mode), me = rows.findIndex((r) => r.you), show = rows.filter((r, i) => i < 12 || Math.abs(i - me) <= 1);
    h += '<div class="sticker" style="padding:6px 8px"><table class="lb">' + show.map((r) => `<tr class="${r.you ? 'you' : ''}${r.real ? ' real' : ''}${r.place <= 3 ? ' top' : ''}"><td>${r.none ? '—' : '#' + r.place}</td><td>${esc(r.name)}${r.you ? ' (you)' : ''}</td><td>${esc(M.fmt(mode, r.score))}</td></tr>`).join('') + '</table></div>';
    const c = M.cloud;
    h += `<p class="note">${c.state === 'on' ? `${icon('check')} Shared scoreboard connected. Your call sign <b>${esc(s.callsign)}</b>, level and best scores are visible to other people who can open this page. Names with a green dot are real players.` : 'The shared scoreboard is not available here, so you are racing the island\'s own rangers. Your scores are still saved on this device.'}</p>`;
    return h;
  }

  _tab_map() {
    const G = this.G, s = G.save, here = isleAt(G.targetPos.x, G.targetPos.z);
    let h = `<canvas id="bigMap" width="760" height="760"></canvas><div class="legend"><span class="chip">${icon('nest')}Goo nest</span><span class="chip">${icon('star')}Mission</span><span class="chip">${icon('card')}Tech card</span><span class="chip">${icon('travel')}Travel beacon</span><span class="chip" style="border-color:#ffbf39">${icon('sun')}Sun Lock</span><span class="chip" style="border-color:#ff2d6f">Boss</span></div>`;
    h += '<div class="sect">Fast travel</div><p class="note">Touch the glowing beacon near a dock to switch it on. After that you can beam there from anywhere.</p><div class="grid">';
    for (const id of ISLE_ORDER) {
      const I = ISLES[id], on = s.beacons.includes(id), why = G.canTravel ? G.canTravel() : '';
      h += `<div class="item sticker ${on ? '' : 'locked'}"><h3>${icon(id === 'moon' ? 'moon' : 'travel')}${s.isles.includes(id) ? I.name : '? ? ?'}</h3><p>${s.isles.includes(id) ? I.blurb : 'Not discovered yet.'}</p><p class="note">${icon('sun')} Sun Locks <b>${G.sun ? G.sun.count(id) : 0} / 3</b>${s.lit.includes(id) ? ' · light path restored' : ''}</p>${on ? `<button class="btn ${here === id || why ? 'off' : 'alt'}" data-act="travel" data-id="${id}">${here === id ? 'You are here' : why ? esc(why) : 'Beam there'}</button>` : `<p>${icon('lock')} Beacon is off</p>`}</div>`;
    }
    return h + '</div>';
  }

  _tab_badges() {
    const G = this.G, s = G.save;
    let h = `<p class="lead">You earned <b>${s.badges.length} of ${BADGES.length}</b> badges. Popped ${fmt(s.stats.kills)} monsters, rescued ${s.stats.rescued} robots, played ${mins(s.played)}.</p><div class="bgrid">`;
    for (const b of BADGES) {
      const got = s.badges.includes(b.id), have = Math.min(G.missions.stat(b.stat), b.n);
      h += `<div class="bdg sticker ${got ? 'got' : ''}"><div class="em">${icon(got ? 'trophy' : 'lock', '')}</div><div><b>${b.name}</b><span>${b.text}${got ? '' : ` · ${fmt(have)}/${fmt(b.n)}`}</span></div></div>`;
    }
    return h + '</div>';
  }

  _tab_settings() {
    const G = this.G, s = G.save, st = s.settings, c = G.meta.cloud;
    const seg = (key, opts, cur) => `<div class="seg">${opts.map(([v, label]) => `<button class="btn${String(cur) === String(v) ? ' sel' : ''}" data-act="set" data-id="${key}:${v}">${label}</button>`).join('')}</div>`;
    const row = (title, sub, body) => `<div class="setrow sticker"><div>${title}<small>${sub}</small></div>${body}</div>`;
    let h = row('Who is playing?', DIFF[s.diff].hint, seg('diff', Object.entries(DIFF).map(([id, d]) => [id, d.label]), s.diff))
      + row('Auto-fire', 'Your blaster shoots by itself when you look at a monster', seg('autofire', [['null', 'Auto'], ['true', 'On'], ['false', 'Off']], st.autofire))
      + row('Auto-equip', 'Better weapons go straight into your hands', seg('autoEquip', [['true', 'On'], ['false', 'Off']], !!st.autoEquip || s.diff === 'easy'))
      + row('View', 'See through your ranger\'s eyes, or over the shoulder', seg('view', [['fp', 'First person'], ['tp', 'Third person']], st.view))
      + row('Screen shake', 'How much the camera kicks', seg('shake', [[0, 'Off'], [0.5, 'Soft'], [1, 'Full']], st.shake))
      + row('Sound', 'Pews, pops and booms', seg('sfx', [['true', 'On'], ['false', 'Off']], st.sfx))
      + row('Music', 'Each island has its own tune', seg('music', [['true', 'On'], ['false', 'Off']], st.music))
      + row('Look speed', 'How fast the view turns', seg('sens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], st.sens))
      + row('Flip up and down', 'For pilots who like it the other way', seg('invert', [['false', 'Off'], ['true', 'On']], st.invert))
      + row('Graphics', `Now: ${G.quality}. Lower is smoother. Applies next time you open the game`, seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], st.quality))
      + row('Full screen', 'Hide the browser bars', '<button class="btn alt" data-act="full">Full screen</button>');
    h += '<div class="sect">Saves</div><p class="note">The game saves by itself every few seconds on this device. Three slots let brothers, sisters and friends each keep their own ranger.</p>';
    for (const sl of Save.slots()) h += `<div class="slot sticker ${sl.current ? 'cur' : ''}">${icon('save', 'ic')}<div><b>Slot ${sl.i + 1}${sl.current ? ' · playing now' : ''}</b><small>${sl.empty ? 'Empty' : `${esc(sl.callsign)} · Level ${sl.level} · ${sl.nests} nests · ${mins(sl.played)}`}</small></div>${sl.current ? '' : `<button class="btn alt sm" data-act="slotUse" data-id="${sl.i}">${sl.empty ? 'New ranger' : 'Play'}</button>${sl.empty ? '' : `<button class="btn ghost sm" data-act="slotErase" data-id="${sl.i}">Erase</button>`}`}</div>`;
    h += `<div class="setrow sticker"><div>Backup code<small>Copy your save as text, or paste one to restore it</small></div><div class="seg"><button class="btn" data-act="export">Make code</button><button class="btn" data-act="import">Load code</button></div></div><textarea class="code" id="saveCode" placeholder="Your backup code appears here. To restore, paste a code and press Load code." spellcheck="false"></textarea>`;
    if (c.state === 'on') h += `<div class="setrow sticker"><div>Cloud backup<small>${c.backup ? `Saved: level ${c.backup.level}, ${mins(c.backup.played)} played. Private to you.` : 'No cloud copy yet. It is private to you.'}</small></div><div class="seg"><button class="btn" data-act="cloudSave">Back up now</button>${c.backup ? '<button class="btn" data-act="cloudLoad">Load cloud save</button>' : ''}</div></div>`;
    h += row('Start over', 'Erase this slot and begin a new game', '<button class="btn hot" data-act="reset">New game</button>');
    return h;
  }

  _act(act, id, node) {
    const G = this.G, s = G.save, A = G.audio, L = G.loot;
    const pay = (cost) => { if (s.coins < cost) { A.sfx('deny'); this.toast(`You need ${cost - s.coins} more coins`, 'coin', { key: 'poor' }); return false; } s.coins -= cost; A.sfx('buy'); return true; };
    switch (act) {
      case 'skill':
        if (s.sp > 0 && s.skills[id] < SKILLS[id].max) {
          s.sp--; s.skills[id]++; A.sfx('levelup');
          const perk = SKILLS[id].perks[s.skills[id]];
          if (perk) this.toast(`New power: ${perk}`, SKILL_ICON[id], { cls: 'badge' });
          if (id === 'str') G.player.hp = Math.min(G.player.maxHp, G.player.hp + 12);
          G.meta.bump('skill', 1);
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
      case 'claim': if (!G.meta.claimTier()) A.sfx('deny'); break;
      case 'openCrate': this.crateModal(); return;
      case 'slot': { this.sel = +id; this.bagSel = 0; if (s.loadout[this.sel]) G.player.setSlot(this.sel); A.sfx('click'); break; }
      case 'pick': { const it = L.get(+id); this.bagSel = this.bagSel === +id ? 0 : +id; if (it) it.fresh = false; A.sfx('click'); break; }
      case 'equip': { L.equip(+id, this.sel); G.player.setSlot(this.sel); this.bagSel = 0; A.sfx('swap'); break; }
      case 'upW': if (L.upgrade(+id)) G.meta.bump('upgrade', 1); break;
      case 'salvage': L.salvage(+id); this.bagSel = 0; break;
      case 'salvageAll': { const n = L.salvageAll(+id); if (n) this.toast(`+${n} scrap`, 'cog'); else A.sfx('deny'); this.bagSel = 0; break; }
      case 'look': {
        const [kind, key] = id.split(':'), table = { suits: SUITS, helms: HELMS, packs: PACKS, trails: TRAILS }[kind], slot = { suits: 'suit', helms: 'helm', packs: 'pack', trails: 'trail' }[kind], it = table[key], own = s.look.owned[kind];
        if (!own.includes(key)) {
          if (it.lock) { if (!s.kingDown) { A.sfx('deny'); this.toast(it.lock, 'lock', { key: 'lock' }); break; } }
          else if (!pay(it.cost)) break;
          own.push(key);
        } else A.sfx('click');
        s.look[slot] = key; if (kind === 'suits') { s.look.a = -1; s.look.b = -1; }
        G.avatar.rebuild(); this.faceDirty = true;
        break;
      }
      case 'tint': { const [key, i] = id.split(':'); s.look[key] = +i; G.avatar.rebuild(); this.faceDirty = true; A.sfx('click'); break; }
      case 'reroll': G.meta.reroll(); A.sfx('click'); break;
      case 'turn': this.lookYaw += 1.05; A.sfx('click'); break;
      case 'hat': case 'paint': {
        const c = s.cosmetics, list = act === 'hat' ? c.hats : c.paints, table = act === 'hat' ? HATS : PAINTS;
        if (!list.includes(id)) { if (!pay(table[id].cost)) break; list.push(id); } else A.sfx('click');
        c[act] = id; G.bolt.applyCosmetics();
        break;
      }
      case 'order': G.squad.order(id); break;
      case 'mate': G.squad.toggle(id); this.squadPlates(); A.sfx('click'); break;
      case 'talk': G.story.talk(id); return;
      case 'codex': this.codexTab = id; A.sfx('click'); break;
      case 'replay': G.story.play(id, null, true); return;
      case 'rank': this.rankMode = id; A.sfx('click'); break;
      case 'mode': { const why = G.meta.canStart(id); if (why) { A.sfx('deny'); this.toast(why, 'lock', { key: 'mode' }); break; } this.closeHub(); G.meta.start(id); return; }
      case 'travel': { if (G.canTravel() || isleAt(G.targetPos.x, G.targetPos.z) === id) { A.sfx('deny'); break; } this.closeHub(); G.fastTravel(id); return; }
      case 'card': this.cardModal(id, false); return;
      case 'set': {
        const [key, raw] = id.split(':');
        const val = raw === 'true' ? true : raw === 'false' ? false : raw === 'null' ? null : isNaN(+raw) ? raw : +raw;
        if (key === 'diff') G.setDiff(val); else s.settings[key] = val;
        G.applySettings(); A.sfx('click');
        break;
      }
      case 'full': G.fullscreen(); return;
      case 'reset': this.confirm('Start a new game?', 'This save slot goes back to level 1. This cannot be undone.', 'New game', () => G.newGame()); return;
      case 'slotUse': this.confirm(`Switch to slot ${+id + 1}?`, 'Your current ranger is saved first. The game restarts with the other slot.', 'Switch', () => G.switchSlot(+id)); return;
      case 'slotErase': this.confirm(`Erase slot ${+id + 1}?`, 'That ranger will be gone for good.', 'Erase', () => { Save.erase(+id); this.renderHub(); }); return;
      case 'export': {
        const ta = document.getElementById('saveCode'); Save.write(); ta.value = Save.export(); ta.focus(); ta.select();
        try { navigator.clipboard?.writeText(ta.value).then(() => this.toast('Backup code copied', 'save', { key: 'copy' }), () => {}); } catch { /* clipboard is optional */ }
        A.sfx('click'); return;
      }
      case 'import': {
        const ta = document.getElementById('saveCode'), code = ta.value.trim();
        if (!code) { this.toast('Paste a backup code in the box first', 'save', { key: 'imp' }); A.sfx('deny'); return; }
        this.confirm('Load this backup?', 'It replaces the ranger in this save slot.', 'Load', () => { if (Save.import(code)) G.reload(); else { A.sfx('deny'); this.toast('That code did not work', 'close', { key: 'imp' }); } });
        return;
      }
      case 'cloudSave': if (G.meta.backupNow()) this.toast('Backing up to the cloud…', 'save', { key: 'cloud' }); else A.sfx('deny'); return;
      case 'cloudLoad': this.confirm('Load your cloud save?', 'It replaces the ranger in this save slot.', 'Load', () => { if (!G.meta.restore()) { A.sfx('deny'); this.toast('No cloud save found', 'close', { key: 'cloud' }); } }); return;
    }
    this.coinShown = s.coins;
    G.saveSoon();
    this.renderHub();
    void node;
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
    this.modal(`<div class="head" style="background:var(--hot)">${title}</div><p>${text}</p><div class="acts"><button class="btn ghost" data-m="no">Go back</button><button class="btn hot" data-m="yes">${yes}</button></div>`,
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
          G.audio.sfx('fanfare'); G.addCoins(40, null, true); G.addXp(25, true); G.meta.bump('quiz', 1);
          const q = b.parentNode; q.querySelectorAll('.btn').forEach((x) => { if (x !== b) x.remove(); });
          q.firstChild.textContent = 'Correct! +40 coins';
        } else { b.classList.add('wrong'); G.audio.sfx('deny'); }
      },
    });
  }

  dailyModal(d, onClose) {
    const days = DAILY.map((c, i) => `<i class="${i < d.day ? 'got' : i === d.day ? 'now' : ''}">${i < d.day ? icon('check') : c}</i>`).join('');
    this.modal(`<div class="head" style="background:linear-gradient(120deg,#7a4dff,#c04dff)">${icon('gift', 'big')}<small>DAY ${d.streak} IN A ROW</small>Welcome back, Ranger!</div><p>Here is your daily gift. Come back tomorrow for a bigger one.</p><div class="days">${days}</div>
      <div class="prize"><span class="chip">${icon('coin')}+${d.coins} coins</span>${d.crate ? `<span class="chip sun">${icon('capsule')}+1 weapon capsule</span>` : ''}</div><div class="acts"><button class="btn go" data-m="ok">Thanks, Bolt!</button></div>`,
      { ok: () => { this.closeModal(); this.G.addCoins(d.coins, null, true); if (d.crate) this.G.save.crates++; this.G.audio.sfx('chest'); if (onClose) onClose(); } });
  }

  /** a weapon capsule: three random weapons, keep one */
  crateModal(minRar = 0) {
    const G = this.G, s = G.save;
    if (s.crates <= 0) return;
    const offers = G.loot.offer(minRar);
    G.audio.sfx('capsule');
    const tile = (it, i) => { const d = G.loot.describe(it); return `<button class="wtile r${it.rar}" data-m="take" data-i="${i}"><span class="elbig" style="--ec:${d.el ? d.el.css : '#4a5c94'}">${icon(d.el ? d.el.icon : 'fire', '')}</span><b>${esc(it.name)}</b><small>${d.rar.name} ${esc(d.type)}</small><span class="pw">${icon('power')}${d.power}</span><small>${d.perks.map((p) => p.name).join(' · ') || 'No perks'}</small></button>`; };
    this.modal(`<div class="head" style="background:linear-gradient(120deg,#ff9a2e,#ffd23f);color:#0a1022;text-shadow:none">${icon('capsule', 'big')}<small>WEAPON CAPSULE</small>Pick one to keep!</div><div class="offer">${offers.map(tile).join('')}</div>
      <p style="font-size:13.5px">Power now: <b>${G.loot.describe(G.loot.equipped()).power}</b>. The other two turn into scrap.</p>`, {
      take: (b) => {
        const it = offers[+b.dataset.i];
        s.crates--; s.stats.crates = (s.stats.crates || 0) + 1; s.parts.scrap += 4;
        this.closeModal();
        G.loot.add(it, true);
        G.audio.sfx(it.rar >= 4 ? 'legend' : it.rar >= 2 ? 'fanfare' : 'chest');
        G.bus.emit('crate', it);
        G.saveSoon();
        if (this.hubOpen) { this.bagSel = G.loot.isEquipped(it.uid) ? 0 : it.uid; this.renderHub(); }
      },
    });
  }

  resultModal(o) {
    const G = this.G, lost = o.why === 'down' || o.why === 'quit' || o.why === 'time';
    const prizes = [o.coins ? `<span class="chip">${icon('coin')}+${o.coins}</span>` : '', o.stars ? `<span class="chip sun">${icon('star')}+${o.stars} stars</span>` : '', o.crates ? `<span class="chip sun">${icon('capsule')}+${o.crates} capsule${o.crates > 1 ? 's' : ''}</span>` : ''].join('');
    this.modal(`<div class="head" style="background:${o.best ? 'linear-gradient(120deg,#ff9a2e,#ffd23f)' : 'linear-gradient(120deg,#2a6cff,#35e4ff)'}">${icon(o.best ? 'trophy' : 'flag', 'big')}<small>${esc(o.name.toUpperCase())}${o.best ? ' · NEW BEST!' : ''}</small>${esc(o.text)}</div>
      <p>${o.best ? 'A new personal best. Pip is doing a victory dance.' : lost ? 'So close! Upgrade a weapon or bring a different squad and try again.' : 'Nice run, Ranger.'}</p>
      <div class="prize">${prizes}</div>
      <p style="font-size:14px">Scoreboard: <b>#${o.rank}</b>${o.next ? ` · next up: <b>${esc(o.next.name)}</b> (${esc(G.meta.fmt(o.mode, o.next.score))})` : ' · you are on top!'}</p>
      <div class="acts"><button class="btn ghost" data-m="ok">Done</button><button class="btn go" data-m="again">Play again</button></div>`,
      { ok: () => this.closeModal(), again: () => { this.closeModal(); G.meta.start(o.mode); } });
  }

  slotsModal() {
    const G = this.G;
    const rows = Save.slots().map((sl) => `<div class="slot sticker ${sl.current ? 'cur' : ''}" style="text-align:left;margin:8px 14px 0">${icon('save', 'ic')}<div><b>Slot ${sl.i + 1}${sl.current ? ' · selected' : ''}</b><small>${sl.empty ? 'Empty' : `${esc(sl.callsign)} · Level ${sl.level} · ${mins(sl.played)}`}</small></div>${sl.current ? '' : `<button class="btn alt sm" data-m="use" data-i="${sl.i}">${sl.empty ? 'New' : 'Play'}</button>`}</div>`).join('');
    this.modal(`<div class="head" style="background:linear-gradient(120deg,#2a6cff,#35e4ff)">${icon('save', 'big')}<small>THREE RANGERS, ONE DEVICE</small>Save slots</div>${rows}<p style="font-size:13.5px">Each slot keeps its own ranger, weapons and story. Erase a slot from Settings inside the game.</p><div class="acts"><button class="btn ghost" data-m="ok">Close</button></div>`,
      { ok: () => this.closeModal(), use: (b) => { this.closeModal(); G.switchSlot(+b.dataset.i); } });
  }

  /** the real ending, after NOVA is cleaned */
  victoryModal() {
    const G = this.G, s = G.save;
    this.modal(`<div class="head" style="background:linear-gradient(120deg,#25c46a,#35e4ff)">${icon('trophy', 'big')}<small>THE GOO IS GONE · NOVA IS SAFE</small>You saved every island!</div>
      <p>Five islands, one Moon, and a squad that would follow you anywhere. You are a true Robo Ranger, ${esc(s.callsign)}.</p>
      <div class="prize"><span class="chip">${icon('fire')}${fmt(s.stats.kills)} monsters popped</span><span class="chip">${icon('bot')}${s.stats.rescued} robots rescued</span><span class="chip">${icon('trophy')}${s.badges.length} badges</span><span class="chip">${icon('power')}${fmt(G.loot.score())} power</span></div>
      <p style="font-size:14px">The islands are still yours: Boss Rush is open, quests refresh every day, and there are legendary weapons left to find.</p>
      <div class="acts"><button class="btn go" data-m="ok">Keep exploring</button></div>`, { ok: () => this.closeModal() });
  }
}

function isTouchUI() { return document.body.classList.contains('touch'); }
