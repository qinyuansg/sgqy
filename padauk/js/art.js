// Hand-drawn SVG for Padauk. Every function returns an SVG string made only of
// numbers and fixed text, never of saved data.
//
// Cultural notes, so that nobody "improves" these by accident:
//  - padauk: gold blossom that opens around Thingyan. Singapore's angsana is its cousin.
//  - Pyit Taing Htaung: papier-mache doll that always stands up again.
//  - zee kwet: golden owl, kept at home for good luck.
//  - acheik: the wave weave from Amarapura, used here as the only pattern.
//  - no Buddha images, pagodas or monks as decoration. That would be disrespectful.

let n = 0;
const uid = (p) => `${p}${(++n).toString(36)}`;
const r1 = (v) => Math.round(v * 10) / 10;
const wrap = (vb, body, cls = '', extra = '') =>
  `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false" ${extra}>${body}</svg>`;

/* ---------- padauk: petal, flower, bud, leaf ---------- */

const PETAL = 'M0 0C-3.4-2-6.4-5.2-5.7-8.5c.4-2 2.2-2.9 3.6-2.1.4-1.3 1.3-1.8 2.1-1.8s1.7.5 2.1 1.8c1.4-.8 3.2.1 3.6 2.1C6.4-5.2 3.4-2 0 0Z';
const PETAL_SHADE = 'M0 0C2-3.6 2.4-7.6 1.5-11.6c.3.2.5.5.6 1 1.4-.8 3.2.1 3.6 2.1C6.4-5.2 3.4-2 0 0Z';

export const flowerBody = (light = '#FFD24A', shade = '#F5AE0B', eye = '#B45F06') => {
  let s = '';
  for (let i = 0; i < 5; i++) {
    s += `<g transform="rotate(${i * 72})"><path d="${PETAL}" fill="${light}"/><path d="${PETAL_SHADE}" fill="${shade}" opacity=".62"/></g>`;
  }
  s += `<circle r="2.5" fill="#E98F00"/>`;
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 + 36) * Math.PI / 180;
    s += `<circle cx="${r1(Math.sin(a) * 2.9)}" cy="${r1(-Math.cos(a) * 2.9)}" r=".85" fill="${eye}"/>`;
  }
  return s;
};

const BUD = (tip = '#F2B01E', cup = '#5C8A3A') =>
  `<path d="M0 1C-3-.6-3.7-4.3-2-7.1-1.2-8.5 0-9.6 0-9.6s1.2 1.1 2 2.5C3.7-4.3 3-.6 0 1Z" fill="${tip}"/>` +
  `<path d="M-3-2.2C-2-.9-1-2.9 0-3.4 1-2.9 2-.9 3-2.2 3.1-.1 1.6 1.6 0 1.6S-3.1-.1-3-2.2Z" fill="${cup}"/>`;

const LEAF = (c = '#4E8B3C', d = '#3B7330') =>
  `<path d="M0 0C3.4-5.6 10.4-7.4 16.6-3.4 12 2.6 4.6 3.8 0 0Z" fill="${c}"/><path d="M0 0c4.600.2 11-.4 16.600-3.400C12 2.600 4.600 3.800 0 0Z" fill="${d}"/>`;

export const flower = (size = 28, cls = '') => wrap('-13 -13 26 26', flowerBody(), cls, `width="${size}" height="${size}"`);
export const flowerLine = (size = 30, cls = '') => {
  const ring = (r, a) => Array.from({ length: 5 }, (_, i) => `<circle transform="rotate(${i * 72})" cx="0" cy="-6.6" r="${r}" ${a}/>`).join('');
  return wrap('-14 -14 28 28', `${ring(5.9, 'fill="currentColor"')}${ring(4.1, 'fill="var(--card)"')}<circle r="5.2" fill="var(--card)"/><circle r="2" fill="none" stroke="currentColor" stroke-width="1.5"/>`, cls, `width="${size}" height="${size}"`);
};
export const bud = (size = 20, cls = '') => wrap('-6 -11 12 14', BUD(), cls, `width="${size * 0.86}" height="${size}"`);
/* ---------- today's branch: one bud for each job, a flower when it is done ---------- */

export const branchY = (x, W) => 50 + 7 * Math.sin(x / (W / 6.4) + 0.5) - x * 0.022;

export function branch(items, { W = 360, dark = false, label = '' } = {}) {
  const N = Math.max(items.length, 1);
  const H = 92;
  const bark = dark ? '#8C6A4B' : '#6E4B2F';
  const barkLight = dark ? '#AE8A66' : '#93694A';
  let d = '';
  let d2 = '';
  for (let x = -12; x <= W + 12; x += 12) {
    const y = branchY(x, W);
    d += `${x === -12 ? 'M' : 'L'}${r1(x)} ${r1(y)}`;
    d2 += `${x === -12 ? 'M' : 'L'}${r1(x)} ${r1(y - 1.1)}`;
  }
  const scale = N <= 9 ? 1.12 : N <= 12 ? 1 : N <= 15 ? 0.86 : 0.74;
  const pad = 24;
  const step = N > 1 ? (W - pad * 2) / (N - 1) : 0;
  let twigs = '';
  let leaves = '';
  let blooms = '';
  items.forEach((it, i) => {
    const x = N > 1 ? pad + step * i : W / 2;
    const y = branchY(x, W);
    const up = i % 2 === 0;
    const lean = (i % 3 - 1) * 5;
    const len = (up ? 17 + (i % 4) * 2.2 : 13 + (i % 3) * 2);
    const tx = x + lean + 3;
    const ty = up ? y - len : y + len;
    twigs += `<path d="M${r1(x - 4)} ${r1(y)}Q${r1(x)} ${r1((y + ty) / 2)} ${r1(tx)} ${r1(ty)}" stroke="${bark}" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
    const la = up ? [-158, 18] : [150, -14];
    leaves += `<g transform="translate(${r1(x - 1)} ${r1((y + ty) / 2 + (up ? 2 : -2))}) rotate(${la[i % 2]}) scale(${r1(0.72 * scale * 10) / 10})">${LEAF(dark ? '#5E9A4C' : '#4E8B3C', dark ? '#477D3A' : '#3B7330')}</g>`;
    if (i % 3 === 1) {
      const lx = x + step / 2;
      leaves += `<g transform="translate(${r1(lx)} ${r1(branchY(lx, W))}) rotate(${up ? 34 : -40}) scale(${r1(0.78 * scale * 10) / 10})">${LEAF(dark ? '#6DAA59' : '#67A34F', dark ? '#4F8741' : '#4E8B3C')}</g>`;
    }
    const open = it.done;
    const rot = (i * 47) % 72;
    blooms += `<g class="bl ${open ? 'on' : ''}" data-i="${i}" transform="translate(${r1(tx)} ${r1(ty)})">` +
      `<g class="bl-b" transform="rotate(${up ? lean * 2 : 180 - lean * 2}) scale(${r1(scale * 1.12 * 100) / 100})">${BUD(it.moved ? '#C9CDB0' : '#F2B01E', dark ? '#7BA857' : '#5C8A3A')}</g>` +
      `<g class="bl-f"><g transform="rotate(${rot}) scale(${scale})">${flowerBody()}</g></g></g>`;
  });
  return `<svg class="branch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet">` +
    `<path d="${d}" stroke="${bark}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d2}" stroke="${barkLight}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".85"/>` +
    twigs + leaves + blooms + `</svg>`;
}

/* ---------- one sky, two homes ---------- */

export const SKY = {
  dawn: {
    sky: ['#234A74', '#6F7FA6', '#F0A98C', '#FFD9A0'], far: '#8C86A6', mid: '#5E6A86', near: '#35496A', water: ['#F3B795', '#8C8FB0'],
    hdbFar: '#A596AE', hdb: '#E9C7B4', hdbSide: '#C79F98', band: '#C4566A', win: '#7B6B86', lit: '#FFE39A', litN: 5,
    tree: '#35506A', treeLight: '#4A6A80', boat: '#22304A', sun: '#FFE9B8', sunX: 222, sunY: 196, glow: '#FFD79A', cloud: '#FFD9C4', cloudO: 0.75,
  },
  morning: {
    sky: ['#0B5A78', '#17799A', '#7CC8D2', '#FCE5AE'], far: '#7FB3A9', mid: '#4E9282', near: '#256B5A', water: ['#BFE3DA', '#3E93A0'],
    hdbFar: '#C9DCD3', hdb: '#FBF3E2', hdbSide: '#E2D2B4', band: '#E9803D', win: '#86B2B6', lit: '#86B2B6', litN: 0,
    tree: '#2C7357', treeLight: '#4A946A', boat: '#173F43', sun: '#FFF4CC', sunX: 238, sunY: 168, glow: '#FFE9A8', cloud: '#FFFFFF', cloudO: 0.85,
  },
  noon: {
    sky: ['#0A5C93', '#1F86BD', '#79C4E3', '#DDF1EE'], far: '#86BCAF', mid: '#4F9C80', near: '#2A7A5C', water: ['#B5E0E6', '#2F94AE'],
    hdbFar: '#CFE2E6', hdb: '#FFFBF0', hdbSide: '#E6DCC4', band: '#E9803D', win: '#7FB6CC', lit: '#7FB6CC', litN: 0,
    tree: '#2F8159', treeLight: '#57A46C', boat: '#14444F', sun: '#FFF7D6', sunX: 236, sunY: 164, glow: '#FFF1BC', cloud: '#FFFFFF', cloudO: 0.95,
  },
  dusk: {
    sky: ['#33235E', '#6E3A74', '#D2697A', '#FFB86E'], far: '#8E5A82', mid: '#5E3F70', near: '#352A57', water: ['#FFB77C', '#7A4A7E'],
    hdbFar: '#A0668A', hdb: '#D98C86', hdbSide: '#A9617A', band: '#FFC46B', win: '#7A4468', lit: '#FFE08A', litN: 9,
    tree: '#2F2A50', treeLight: '#4A3C66', boat: '#1F1A3C', sun: '#FFE3A6', sunX: 214, sunY: 206, glow: '#FFC37A', cloud: '#F4A08E', cloudO: 0.7,
  },
  night: {
    sky: ['#0B1030', '#151C48', '#27306B', '#40508C'], far: '#2C3768', mid: '#1F2955', near: '#121A3E', water: ['#3C4C88', '#1A2350'],
    hdbFar: '#2B3566', hdb: '#3A4579', hdbSide: '#29325F', band: '#8E4B79', win: '#222B56', lit: '#FFD77A', litN: 17,
    tree: '#0F1738', treeLight: '#1B2650', boat: '#0A1030', sun: '#FFF3D0', sunX: 236, sunY: 164, glow: '#9FAEE8', cloud: '#53629E', cloudO: 0.45,
  },
};

export const phaseOf = (mins) =>
  mins < 300 ? 'night' : mins < 420 ? 'dawn' : mins < 660 ? 'morning' : mins < 1020 ? 'noon' : mins < 1160 ? 'dusk' : 'night';

// Toddy palm: a straight thin trunk and a round head of fan leaves.
const palm = (x, y, h, s, c, c2) => {
  let head = '';
  for (let i = 0; i < 13; i++) {
    const a = -142 + i * 23.7;
    head += `<path d="M0 0L-3.600-11.500-2.400-15-.9-13.200 0-16.500 .9-13.200 2.400-15 3.600-11.500Z" transform="rotate(${r1(a)})" fill="${i % 2 ? c : c2}"/>`;
  }
  return `<g transform="translate(${x} ${y})"><path d="M-1.500 0C-1-${h * 0.5} -.3-${h * 0.8} 1.200-${h}h2C2.300-${h * 0.8} 1.900-${h * 0.5} 2.100 0Z" fill="${c}"/><g transform="translate(2.200 ${-h}) scale(${s})">${head}<circle r="3.600" fill="${c}"/></g></g>`;
};

const cloud = (x, y, s, c, o) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity="${o}"><path d="M4 16c-5 0-8-3-8-7s4-7 8-6c1-6 7-10 14-9 5 1 8 4 9 8 5-2 11 1 12 6 5 0 8 2 8 5s-3 4-7 4Z"/></g>`;

const leafOfRain = (x, y, w, c, c2, trunk) => // rain tree: wide umbrella crown
  `<g transform="translate(${x} ${y}) scale(${w})"><path d="M-1.600 0C-1.200-8-4-13-9-17l1.600-1.200C-4-15.400-1.600-13.400-.4-10.600.4-14 4-17 8-18.600l.9 1.400C4.600-14.600 1.800-9 2 0Z" fill="${trunk}"/><path d="M-27-17c-3-5 2-10 8-9 2-6 11-8 17-5 7-5 17-2 19 4 7-1 12 5 9 10-5 4-14 3-19 2-8 2-13 2-18 0-6 1-12 2-16-2Z" fill="${c}"/><path d="M-20-24c5-5 12-6 18-4 7-4 15-2 18 3-6-2-11-1-15 2-7-4-14-4-21-1Z" fill="${c2}"/></g>`;

// The greeting lies on this picture, so sun, moon, clouds and roofs keep below its last line.
// `low` is the same view for a short screen: lower roofs, lower sun.
export function sky(phase = 'morning', { moon = 0.5, waxing = true, low = false } = {}) {
  const p = { ...(SKY[phase] || SKY.morning) };
  if (low) { p.sunX = 242; p.sunY = 206; }
  const id = uid('s');
  const W = 390;
  const H = 330;
  const T = 40; // extra sky above the scene, for the greeting
  let s = `<defs>` +
    `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset=".42" stop-color="${p.sky[1]}"/><stop offset=".74" stop-color="${p.sky[2]}"/><stop offset=".92" stop-color="${p.sky[3]}"/></linearGradient>` +
    `<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.water[0]}"/><stop offset="1" stop-color="${p.water[1]}"/></linearGradient>` +
    `<radialGradient id="${id}g"><stop offset="0" stop-color="${p.glow}" stop-opacity=".8"/><stop offset=".45" stop-color="${p.glow}" stop-opacity=".26"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.hdb}"/><stop offset="1" stop-color="${p.hdb}"/></linearGradient>` +
    `</defs><rect y="${-T}" width="${W}" height="${H + T}" fill="url(#${id}a)"/>`;

  if (phase === 'night') {
    const st = [[300, -22, 1], [352, -8, 0.8], [246, -14, 0.9], [96, 20, 1.1], [168, 14, 1], [262, 52, 1.1], [338, 34, 1.1], [366, 88, 0.9], [318, 138, 0.8], [150, 190, 1], [208, 196, 0.7], [376, 22, 0.7]];
    s += st.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFF6DC" opacity="${0.5 + (x % 5) / 10}"/>`).join('');
  }
  // sun or moon
  s += `<circle cx="${p.sunX}" cy="${p.sunY}" r="${phase === 'night' ? 62 : 84}" fill="url(#${id}g)"/>`;
  if (phase === 'night') {
    const R = 19;
    // lit part of the moon: one half disc plus or minus an ellipse
    const k = Math.cos(Math.PI * 2 * (moon / 2)); // 1 new .. -1 full
    const sweep = k > 0 ? 0 : 1;
    const rx = r1(Math.abs(k) * R);
    const lit = `M0-${R}A${R} ${R} 0 0 1 0 ${R}A${rx} ${R} 0 0 ${sweep} 0-${R}Z`;
    s += `<g transform="translate(${p.sunX} ${p.sunY}) rotate(18) scale(${waxing ? 1 : -1} 1)"><circle r="${R}" fill="#FFF3D0" opacity=".13"/><path d="${lit}" fill="#FFF3D0"/></g>`;
  } else {
    s += `<circle cx="${p.sunX}" cy="${p.sunY}" r="${phase === 'noon' ? 20 : 25}" fill="${p.sun}"/>`;
  }
  s += cloud(232, low ? 166 : 94, low ? 0.6 : 0.82, p.cloud, p.cloudO * 0.55) + cloud(326, low ? 166 : 116, low ? 0.7 : 1, p.cloud, p.cloudO * 0.7);
  if (phase !== 'night') {
    s += `<g fill="none" stroke="${p.near}" stroke-width="1.500" stroke-linecap="round" opacity=".7"><path d="M150 ${low ? 194 : 156}q4-4 7 0 3-4 7 0"/><path d="M170 ${low ? 203 : 167}q3-3 5.500 0 2.500-3 5.500 0"/><path d="M140 ${low ? 206 : 172}q2.500-2.500 4.500 0 2-2.500 4.500 0"/></g>`;
  }

  // far hills, left: Shan hills feel
  s += low ? '<g transform="translate(0 50) scale(1 .8)">' : '<g>';
  s += `<path d="M-4 248v-60c14-10 26-20 42-21 18-1 26 12 42 11 20-1 28-15 48-10 28 7 44 44 104 80Z" fill="${p.far}"/>`;
  s += `<path d="M-4 252v-34c18-14 40-16 60-4 16 10 26 6 42 12 22 8 40 20 70 26Z" fill="${p.mid}"/></g>`;

  // far blocks, right
  s += `<path d="M338 246V${low ? 186 : 150}h26v${low ? 60 : 96}ZM366 246V${low ? 176 : 134}h28v${low ? 70 : 112}Z" fill="${p.hdbFar}"/>`;

  // water between
  s += `<path d="M-4 246h398v88H-4Z" fill="url(#${id}w)"/>`;
  s += `<g stroke="${p.sun}" stroke-linecap="round" opacity="${phase === 'noon' ? 0.55 : 0.75}"><path d="M${p.sunX - 22} 254h44M${p.sunX - 14} 260h30M${p.sunX - 26} 267h22M${p.sunX + 4} 267h18M${p.sunX - 10} 274h24" stroke-width="1.800"/></g>`;

  // near bank with palms, left
  s += palm(36, 244, low ? 45 : 78, 1.18, p.near, p.mid === p.near ? p.near : p.near) + palm(62, 250, low ? 48 : 56, 1, p.near, p.near) + palm(14, 250, 52, .94, p.near, p.near);
  s += `<path d="M-4 272v-32c16-4 30-3 46 2 22 7 44 14 84 18-26 9-82 14-130 12Z" fill="${p.near}"/>`;

  // HDB block with its corridors, right
  const bx = 276;
  const by = low ? 172 : 138;
  s += `<path d="M${bx} 262V${by}h62v${262 - by}Z" fill="url(#${id}h)"/><path d="M${bx + 62} 262V${by}h20v${262 - by}Z" fill="${p.hdbSide}"/>`;
  s += `<path d="M${bx + 24} 262V${by - 9}h14v${271 - by}Z" fill="${p.band}"/><path d="M${bx - 2} ${by}h86v3.500h-86Z" fill="${p.hdbSide}"/>`;
  for (let row = 0; row < (low ? 6 : 9); row++) {
    const y = by + 9 + row * 12.4;
    s += `<path d="M${bx} ${r1(y + 7.6)}h24v1.700h-24ZM${bx + 38} ${r1(y + 7.6)}h24v1.700h-24Z" fill="${p.hdbSide}"/>`;
    for (const wx of [3, 13, 41, 51]) {
      const on = p.litN && ((row * 7 + wx * 3) % 23) < p.litN;
      s += `<rect x="${bx + wx}" y="${r1(y)}" width="7.400" height="5.800" rx=".8" fill="${on ? p.lit : p.win}"/>`;
    }
    const onS = p.litN && ((row * 5) % 17) < p.litN;
    s += `<rect x="${bx + 67}" y="${r1(y)}" width="9" height="5.800" rx=".8" fill="${onS ? p.lit : p.win}" opacity="${onS ? 1 : 0.75}"/>`;
  }
  // right bank with rain trees
  s += `<path d="M394 276v-22c-44-4-92-1-142 10 36 8 92 14 142 12Z" fill="${p.near}"/>`;
  s += leafOfRain(262, 264, 0.95, p.tree, p.treeLight, p.near) + leafOfRain(352, 266, 1.25, p.tree, p.treeLight, p.near);

  // leg rower from Inle, on the way across
  s += `<g transform="translate(192 255) scale(.84)" fill="${p.boat}">` +
    `<path d="M-40-1.500C-26 4 20 4.600 40-4.500 36 3 26 7.500 2 7.800-20 8-33 5-40-1.500Z"/>` +
    `<path d="M21 1.500c.4-7-1.200-12-.6-17.500.3-3 1.500-5 3.600-5.600l3 .8c1.400 1.800 1.300 4 .8 6.600-.9 5-1.300 10-1.200 15.700Z"/>` +
    `<circle cx="25.600" cy="-25" r="2.900"/><path d="M18.600-26.300 25.600-31.400 32.600-26.300Q25.600-24.600 18.600-26.300Z"/>` +
    `<path d="M26.400-10c3.600.6 6.600 3.400 7.600 7.600l-2 .6c-1-3.200-3-5.200-6-5.800Z"/><path d="M27-19.600 36.400 13.400 34.800 14 25.600-18.400Z"/>` +
    `<path d="M-22 1.500c-.6-4.500 1-9 5-9.500s6.500 4 6.500 9.700Z" opacity=".9"/>` +
    (phase === 'night' || phase === 'dusk' ? `<circle cx="-30" cy="-5" r="6" fill="#FFD77A" opacity=".28"/><circle cx="-30" cy="-5" r="2" fill="#FFE6A8"/>` : '') +
    `</g>`;
  return wrap(`0 ${-T} ${W} ${H + T}`, s, 'sky', 'preserveAspectRatio="xMidYMax slice"');
}

/* ---------- acheik waves ---------- */

export function acheik(color = '#ffffff', opacity = 0.14, size = 96) {
  const wave = (y) => `M-8 ${y}c8 0 10-12 20-12s12 12 20 12 10-12 20-12 12 12 20 12 10-12 20-12 12 12 20 12`;
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size * 0.625}" viewBox="0 0 80 50"><g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.600" stroke-linecap="round"><path d="${wave(16)}"/><path d="${wave(20)}"/><path d="${wave(24)}"/><path d="${wave(41)}"/></g><g fill="${color}" fill-opacity="${opacity}"><circle cx="12" cy="34" r="1.700"/><circle cx="52" cy="34" r="1.700"/><path d="M32 30.500l2.200 3.500-2.200 3.500-2.200-3.500ZM72 30.500l2.200 3.500-2.200 3.500-2.200-3.500Z"/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
}

/* ---------- Pyit Taing Htaung: falls seven times, stands up eight ---------- */

export function doll(size = 96, cls = '') {
  const id = uid('d');
  return wrap('0 0 120 148', `<defs><radialGradient id="${id}b" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#E4506A"/><stop offset=".55" stop-color="#C22F50"/><stop offset="1" stop-color="#8E1F41"/></radialGradient>` +
    `<clipPath id="${id}c"><path d="M60 15c25 0 46 36 46 76 0 31-20 49-46 49S14 122 14 91c0-40 21-76 46-76Z"/></clipPath></defs>` +
    `<ellipse cx="60" cy="141" rx="36" ry="5" fill="#000" opacity=".13"/>` +
    `<g class="doll-b"><circle cx="60" cy="14" r="10" fill="#231A1E"/><path d="M53 9c3-3 9-4 13-1" stroke="#5B474E" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    `<path d="M60 15c25 0 46 36 46 76 0 31-20 49-46 49S14 122 14 91c0-40 21-76 46-76Z" fill="url(#${id}b)"/>` +
    `<g clip-path="url(#${id}c)">` +
    `<path d="M8 74C8 30 34 12 60 12s52 18 52 62c-8-20-24-30-52-30S16 54 8 74Z" fill="#231A1E"/>` +
    `<ellipse cx="60" cy="65" rx="32" ry="29" fill="#FBDDB6"/><path d="M28 63c2-20 15-28 32-28s30 8 32 28c-6-12-14-18-20-20-9 5-28 6-44 20Z" fill="#231A1E"/>` +
    `<path d="M4 99c18 8 36 11 56 11s38-3 56-11v9c-18 8-36 11-56 11S22 116 4 108Z" fill="#F5B301"/>` +
    `<path d="M10 106.500c6 0 6 4.500 12 5s7-2 12-1 7 4 13 4 7-2.500 13-2.500 7 2.500 13 2.500 7-3 13-4 7 1.500 12 1 6-5 12-5" fill="none" stroke="#8E1F41" stroke-width="1.700"/>` +
    `<g fill="#F8C63B"><circle cx="40" cy="127" r="2.600"/><circle cx="60" cy="129" r="2.600"/><circle cx="80" cy="127" r="2.600"/><circle cx="23" cy="121" r="2"/><circle cx="97" cy="121" r="2"/></g>` +
    `</g>` +
    `<path d="M45 64q4.500-5.500 9 0M66 64q4.500-5.500 9 0" fill="none" stroke="#2A1B1F" stroke-width="2.600" stroke-linecap="round"/>` +
    `<path d="M53 76.500q7 6.500 14 0-7 2-14 0Z" fill="#C22F50" stroke="#C22F50" stroke-width="1.400" stroke-linejoin="round"/>` +
    `<circle cx="40.500" cy="73" r="6" fill="#F4E6A8"/><circle cx="79.500" cy="73" r="6" fill="#F4E6A8"/><path d="M37.500 73a3 3 0 1 1 3 3M76.500 73a3 3 0 1 1 3 3" fill="none" stroke="#DCC674" stroke-width="1.200" stroke-linecap="round"/>` +
    `<g transform="translate(86 36) rotate(20) scale(.92)">${flowerBody()}</g></g>`, `doll ${cls}`, `width="${size}" height="${r1(size * 148 / 120)}"`);
}

/* ---------- zee kwet, the golden owl ---------- */

export function owl(size = 120, asleep = false, cls = '') {
  const id = uid('o');
  let scales = '';
  const rows = [[122, 3], [134, 4], [146, 3]];
  rows.forEach(([y, k], ri) => {
    for (let i = 0; i < k; i++) {
      const x = 80 + (i - (k - 1) / 2) * 17;
      scales += `<path d="M${x - 8} ${y - 6}q8 15 16 0" fill="${ri % 2 ? '#F7C948' : '#FFE08A'}" stroke="#B4741A" stroke-width="1.500" stroke-linecap="round"/>`;
    }
  });
  const eye = (cx) => `<circle cx="${cx}" cy="72" r="23" fill="#FFF6DA" stroke="#B22F4D" stroke-width="3.400"/>` +
    (asleep
      ? `<path d="M${cx - 11} 73q11 9 22 0" fill="none" stroke="#3A2413" stroke-width="3.600" stroke-linecap="round"/><path d="M${cx - 7} 79l-2 3.600M${cx} 80.600v4M${cx + 7} 79l2 3.600" stroke="#3A2413" stroke-width="2.200" stroke-linecap="round"/>`
      : `<circle cx="${cx}" cy="73" r="13.500" fill="#2A1A10"/><circle cx="${cx + 4.5}" cy="68" r="4.400" fill="#fff"/><circle cx="${cx - 4.500}" cy="78" r="1.900" fill="#fff" opacity=".8"/>`);
  return wrap('0 0 160 176', `<defs><radialGradient id="${id}b" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#FFE38C"/><stop offset=".5" stop-color="#F5B72A"/><stop offset="1" stop-color="#C27D12"/></radialGradient></defs>` +
    `<ellipse cx="80" cy="168" rx="44" ry="5.500" fill="#000" opacity=".2"/>` +
    `<path d="M44 16c12-1 22 7 30 11 4-1 8-1 12 0 8-4 18-12 30-11-1 12-2 20-5 28 15 15 23 36 23 60 0 40-23 62-54 62s-54-22-54-62c0-24 8-45 23-60-3-8-4-16-5-28Z" fill="url(#${id}b)"/>` +
    `<path d="M26 104c-4 26 4 46 20 54-6-20-4-42 2-58-8-4-18-3-22 4ZM134 104c4 26-4 46-20 54 6-20 4-42-2-58 8-4 18-3 22 4Z" fill="#D9931B"/>` +
    `<path d="M33 112q7 5 12 1M31 124q8 5 13 1M33 136q8 5 13 1M127 112q-7 5-12 1M129 124q-8 5-13 1M127 136q-8 5-13 1" fill="none" stroke="#2F7D4F" stroke-width="2.400" stroke-linecap="round"/>` +
    `<ellipse cx="80" cy="134" rx="34" ry="29" fill="#FFE9A9"/>${scales}` +
    `<path d="M80 30c6 5 8 11 8 16s-4 9-8 9-8-4-8-9 2-11 8-16Z" fill="#2F7D4F"/><circle cx="80" cy="46" r="3.600" fill="#FFE38C"/>` +
    `<path d="M49 22c5 2 10 6 14 9M111 22c-5 2-10 6-14 9" stroke="#B22F4D" stroke-width="3" stroke-linecap="round" fill="none"/>` +
    eye(56) + eye(104) +
    `<path d="M80 80c5 3 7 8 6 13-1 4-3 7-6 9-3-2-5-5-6-9-1-5 1-10 6-13Z" fill="#E8742C"/><path d="M80 80c5 3 7 8 6 13-1 4-3 7-6 9Z" fill="#C4551A"/>` +
    `<path d="M62 165q-3-5 1-7M68 166q-1-6 2-7M74 165q1-5-1-7M86 165q-1-5 1-7M92 166q1-6-2-7M98 165q3-5-1-7" stroke="#C4551A" stroke-width="3" stroke-linecap="round" fill="none"/>`, `owl ${cls}`, `width="${size}" height="${r1(size * 1.1)}"`);
}

/* ---------- a little girl with thanaka on her cheeks ---------- */

export function girl(size = 140, cls = '') {
  return wrap('0 0 160 160',
    `<path d="M34 44c-14-4-26 6-26 20s8 26 20 28c4-8 8-30 6-48ZM126 44c14-4 26 6 26 20s-8 26-20 28c-4-8-8-30-6-48Z" fill="#2B1D1C"/>` +
    `<path d="M14 58c2-5 7-8 12-8M146 58c-2-5-7-8-12-8" stroke="#5C4541" stroke-width="2.600" fill="none" stroke-linecap="round"/>` +
    `<path d="M80 12c34 0 54 24 54 56 0 20-6 38-18 48H44C32 106 26 88 26 68c0-32 20-56 54-56Z" fill="#2B1D1C"/>` +
    `<path d="M70 104h20v20H70Z" fill="#E6B383"/>` +
    `<path d="M28 162c2-24 16-40 36-43 5 7 27 7 32 0 20 3 34 19 36 43Z" fill="#FFC22E"/><path d="M96 119c20 3 34 19 36 43h-22c0-16-5-31-14-43Z" fill="#F2A60C"/>` +
    `<path d="M58 121c4 10 12 14 22 14s18-4 22-14l-7-3c-5 7-25 7-30 0Z" fill="#fff"/>` +
    `<g fill="#FFF3C4"><circle cx="58" cy="148" r="3"/><circle cx="80" cy="150" r="3"/><circle cx="102" cy="148" r="3"/></g>` +
    `<circle cx="38" cy="80" r="7" fill="#F0C193"/><circle cx="122" cy="80" r="7" fill="#F0C193"/>` +
    `<path d="M80 32c27 0 42 18 42 44 0 23-18 38-42 38S38 99 38 76c0-26 15-44 42-44Z" fill="#F8D0A4"/>` +
    `<path d="M36 74C36 40 54 24 80 24s44 16 44 50c-4-12-9-20-17-26-3 6-6 9-10 11 0-4 0-7-1-10-10 10-36 18-60 25Z" fill="#2B1D1C"/>` +
    `<circle cx="62" cy="80" r="4.600" fill="#2B1D1C"/><circle cx="98" cy="80" r="4.600" fill="#2B1D1C"/><circle cx="63.600" cy="78.400" r="1.500" fill="#fff"/><circle cx="99.600" cy="78.400" r="1.500" fill="#fff"/>` +
    `<circle cx="52" cy="91" r="8" fill="#F3E4A4" opacity=".95"/><circle cx="108" cy="91" r="8" fill="#F3E4A4" opacity=".95"/><path d="M48.500 91a3.500 3.500 0 1 1 3.500 3.500M104.500 91a3.500 3.500 0 1 1 3.500 3.500" fill="none" stroke="#D9C26B" stroke-width="1.400" stroke-linecap="round"/>` +
    `<path d="M70 93c3 8 17 8 20 0-6 2-14 2-20 0Z" fill="#C2454F" stroke="#C2454F" stroke-width="1.600" stroke-linejoin="round"/><path d="M78 86.500q2 1.500 4 0" stroke="#D79C6B" stroke-width="1.800" fill="none" stroke-linecap="round"/>` +
    `<g transform="translate(37 42) rotate(-18) scale(1.060)">${flowerBody()}</g><g transform="translate(123 42) rotate(30) scale(1.060)">${flowerBody()}</g>`, `girl ${cls}`, `width="${size}" height="${size}"`);
}

/* ---------- foods for the plate game, 48 x 48 ---------- */

const F = {
  rice: `<path d="M7 24h34c0 11-7 18-17 18S7 35 7 24Z" fill="#3C7D8C"/><path d="M24 42c10 0 17-7 17-18h-7c0 9-4 16-10 18Z" fill="#2B6473"/><path d="M8 24c0-8 7-13 16-13s16 5 16 13Z" fill="#D9A566"/><g stroke="#B97F3F" stroke-width="1.600" stroke-linecap="round"><path d="M15 19l2-1.500M22 15.500l2.400.6M30 18l2 1.500M19 22l2.400-.6M27 21.500l2.400.6"/></g>`,
  noodles: `<path d="M6 24h36c0 11-8 18-18 18S6 35 6 24Z" fill="#B23A55"/><path d="M24 42c10 0 18-7 18-18h-8c0 9-4 16-10 18Z" fill="#8E2A44"/><path d="M8 24c1-7 8-11 16-11s15 4 16 11Z" fill="#F4D58B"/><g fill="none" stroke="#D9A94A" stroke-width="1.800" stroke-linecap="round"><path d="M12 22c2-4 6-5 9-3s6 1 8-1 6-1 7 3M15 17c3-1 5 1 8 1s5-3 9-1"/></g><circle cx="31" cy="17" r="3.400" fill="#fff"/><circle cx="31" cy="17" r="1.500" fill="#F5B301"/>`,
  bread: `<path d="M9 17c-4-6 2-11 9-10h13c7-1 12 4 8 10v20c0 2-1 3-3 3H12c-2 0-3-1-3-3Z" fill="#A8692F"/><path d="M12.500 17.500c-3-5 1-7.500 6-7h12c5-.5 8 2.500 5 7v18.500h-23Z" fill="#D9A566"/><g fill="#A8692F"><circle cx="19" cy="19" r="1.200"/><circle cx="27" cy="23" r="1.200"/><circle cx="21" cy="29" r="1.200"/><circle cx="30" cy="31" r="1.200"/><circle cx="30" cy="16" r="1.100"/></g>`,
  potato: `<path d="M8 27c0-9 9-15 20-14 9 1 14 7 12 14-2 8-11 12-19 11C13 37 8 34 8 27Z" fill="#B4567A"/><path d="M28 13c9 1 14 7 12 14-2 8-11 12-19 11 9-3 14-12 7-25Z" fill="#964464"/><path d="M14 25q5-7 13-6M15 31q3 2 6 2" stroke="#D58AA8" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  fish: `<path d="M5 25c5-8 13-11 21-10 6 .6 10 3 13 7l6-5c-1 5-1 9 0 14l-6-5c-3 5-8 8-14 8-8 0-15-3-20-9Z" fill="#6FA7C4"/><path d="M5 25c6 2 24 2 34 1-3 5-8 8-14 8-8 0-15-3-20-9Z" fill="#B9DCEA"/><circle cx="13" cy="22.500" r="1.900" fill="#173A4A"/><path d="M20 17c2 5 2 10 0 15" stroke="#4A86A6" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M26 21q3 2 0 5M31 21q3 2 0 5" stroke="#4A86A6" stroke-width="1.500" fill="none" stroke-linecap="round"/>`,
  egg: `<path d="M8 27c-3-8 4-15 12-15 7-4 17-1 19 7 4 7 0 16-8 17-7 5-20 2-23-9Z" fill="#FFFDF5" stroke="#E6DDC4" stroke-width="1.400"/><circle cx="24" cy="24.500" r="8" fill="#F8B51E"/><path d="M19 22c1-3 4-4.500 6.500-4" stroke="#FFE49A" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
  tofu: `<path d="M7 19 24 11l17 8-17 8Z" fill="#FFFBEF"/><path d="M7 19l17 8v13L7 32Z" fill="#EFE4C8"/><path d="M41 19l-17 8v13l17-8Z" fill="#DCCBA2"/><path d="M20 18.500l4-2M26 20.500l4-2" stroke="#E4D6B2" stroke-width="1.600" stroke-linecap="round"/><path d="M29 14.500c2-3 5-3 7-1-2 2-5 3-7 1Z" fill="#4E8B3C"/>`,
  chicken: `<path d="M8 20c2-9 14-13 23-7 7 5 7 14 0 17-5 2-8 1-11 4l-5 5c-1 3-6 3-6-1-3 0-4-4-1-5l4-4c2-3-5-4-4-9Z" fill="#C97B3A"/><path d="M31 13c7 5 7 14 0 17-5 2-8 1-11 4l-5 5 .5-3c4-5 7-5 11-7 5-3 7-9 4.500-16Z" fill="#A65E26"/><path d="M14 19c2-4 7-6 12-5" stroke="#EDB57C" stroke-width="2.200" stroke-linecap="round" fill="none"/>`,
  broccoli: `<path d="M20 26h8l2 14c-4 2-8 2-12 0Z" fill="#9CC36B"/><path d="M26 26h2l2 14c-2 1-3.500 1.400-5 1.500Z" fill="#7BA650"/><path d="M8 23c-2-5 2-10 7-9 1-5 7-8 12-5 5-2 10 1 11 6 5 2 5 9 0 11-3 3-8 3-11 1-3 2-7 2-9 0-4 2-9 0-10-4Z" fill="#3F8A3F"/><path d="M12 17c2-2 4-2 6-1 1-3 5-5 9-3" stroke="#74B65E" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
  carrot: `<path d="M27 16c5 1 7 5 5 9-4 7-13 14-22 17 2-9 7-19 13-24 1-1 2-2 4-2Z" fill="#F08326"/><path d="M32 25c-4 7-13 14-22 17 9-7 15-14 18-25 4 1.500 5.500 5 4 8Z" fill="#D2661140"/><path d="M19 26l4 2.500M15 33l3 2" stroke="#C7600F" stroke-width="1.700" stroke-linecap="round"/><path d="M27 17c-2-5 0-9 3-11 1 3 1 6 0 9 2-4 6-6 10-5-1 4-5 7-10 7 3 0 6 1 7 4-4 1-8 0-10-4Z" fill="#4E8B3C"/>`,
  tomato: `<path d="M24 15c12-3 18 4 17 12-1 9-8 14-17 14S8 36 7 27C6 19 12 12 24 15Z" fill="#DF4436"/><path d="M34 14.500c6 2 7.500 7 7 12.500-1 9-8 14-17 14 9-4 14-14 10-26.500Z" fill="#BC2F27"/><path d="M24 16c-3-1-6 0-8 2 1-3 3-5 5-5-1-1-2-2-4-2 3-1 5-1 7 1 1-2 3-3 5-3-1 1-1 2-2 3 3 0 5 1 7 3-3-1-7-1-10 1Z" fill="#3F8A3F"/><path d="M12 25c0-3 1-5 3-6" stroke="#F79184" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
  greens: `<path d="M23 42c-1-8-1-14 1-20l3 .6C25 29 25 35 26 42Z" fill="#A9CF7A"/><path d="M24 24C14 25 8 20 7 10c9-1 16 4 17 14Z" fill="#3F8A3F"/><path d="M25 26c0-10 6-17 16-18 1 10-5 17-16 18Z" fill="#5BA34B"/><path d="M24 35c-7 1-12-2-14-8 7-2 12 1 14 8Z" fill="#5BA34B"/><path d="M26 36c1-6 6-10 13-9-1 6-6 10-13 9Z" fill="#3F8A3F"/>`,
  papaya: `<path d="M12 36C5 29 10 14 24 8c6-2 12 1 14 6 4 10-4 22-14 25-5 1.500-9 0-12-3Z" fill="#4E8B3C"/><path d="M14 34C8.500 28 13 16 25 10.500c5-2 9.500 0 11 4.500 3 8-4 19-12.500 21.500-4 1.200-7 .2-9.500-2.500Z" fill="#F58A3A"/><path d="M19 30c-2.500-3.500 0-10 6-13 3-1.400 5.500 0 5.500 3-.4 5-5 10-8.500 11-1.500.4-2.400 0-3-1Z" fill="#FFC07A"/><g fill="#2B1D1C"><circle cx="21.500" cy="27" r="1.500"/><circle cx="24" cy="23" r="1.500"/><circle cx="27" cy="20" r="1.500"/><circle cx="25.500" cy="26.500" r="1.400"/></g>`,
  banana: `<path d="M9 12c1 15 11 25 27 26 2 0 3 2 1 3C21 45 5 33 6 13Z" fill="#F7C52D"/><path d="M9 12c1 15 11 25 27 26-15 3-29-9-28.500-25.500Z" fill="#FFDD6B"/><path d="M5.500 9.500 9.400 8l.8 4-4.400 1.200ZM36 37.500c2-.2 3.400.8 3.400 2s-1.400 2-3.400 1.800Z" fill="#7A5A22"/>`,
  orange: `<circle cx="24" cy="26" r="15.500" fill="#F58F1F"/><circle cx="24" cy="26" r="12.600" fill="#FFE0AE"/><g fill="#F9A63C"><path id="o" d="M24 24.500 19.600 15.600a11 11 0 0 1 8.800 0Z"/><path d="M25.300 25.200l8.800-4.600a11 11 0 0 1 1.400 8.700ZM24.900 27l7.200 6.900a11 11 0 0 1-7.600 3.200ZM23.100 27l.3 10.100a11 11 0 0 1-7.500-3.200ZM22.700 25.200 12.500 29.300a11 11 0 0 1 1.400-8.700Z"/></g><path d="M25 10c2-4 6-5 10-4-1 4-5 6-10 4Z" fill="#4E8B3C"/>`,
  water: `<path d="M12 9h24l-3 30c-.2 2-1.500 3-3.500 3h-11c-2 0-3.300-1-3.500-3Z" fill="#CFE9F2"/><path d="M13.200 20h21.600L33 39c-.2 2-1.500 3-3.500 3h-11c-2 0-3.300-1-3.500-3Z" fill="#63B4D3"/><path d="M13.200 20c4-2 7 2 11 0s7-2 10.600 0l-.3 3c-4-2-7 2-11 0s-7-1-10 1Z" fill="#8FD0E6"/><path d="M18 26l1 11" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`,
  milk: `<path d="M14 18 18 9h12l4 9v22c0 1.500-1 2-2 2H16c-1 0-2-.5-2-2Z" fill="#F4F7FA"/><path d="M14 18h20v4H14ZM26 42V18h8v22c0 1.500-1 2-2 2Z" fill="#DDE7EF"/><path d="M14 25h20v9H14Z" fill="#3E8FC1"/><path d="M18 9h12v-3H18Z" fill="#3E8FC1"/>`,
  sweet: `<path d="M14 24l-8-6c0 4 0 8 0 12ZM34 24l8-6c0 4 0 8 0 12Z" fill="#E58AB0"/><circle cx="24" cy="24" r="11" fill="#D4487E"/><path d="M24 13c6 3 6 8 0 11s-6 8 0 11c6.500-.3 11-5 11-11s-4.500-10.700-11-11Z" fill="#F5B6CF"/>`,
};
export const food = (k, size = 48) => wrap('0 0 48 48', F[k] || F.rice, 'food', `width="${size}" height="${size}"`);

/* ---------- app mark ---------- */

export function mark(size = 64, round = true) {
  const id = uid('m');
  const wave = (y) => `M-8 ${y}c8 0 10-10 20-10s12 10 20 10 10-10 20-10 12 10 20 10 10-10 20-10 12 10 20 10`;
  return wrap('0 0 96 96', `<defs><linearGradient id="${id}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#14808C"/><stop offset="1" stop-color="#0A4E5C"/></linearGradient><clipPath id="${id}c"><rect width="96" height="96" rx="${round ? 22 : 0}"/></clipPath></defs><g clip-path="url(#${id}c)"><rect width="96" height="96" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="2.200">${[78, 84, 90].map((y) => `<path d="${wave(y)}"/>`).join('')}</g><g transform="translate(20 70) rotate(-28) scale(1.900)">${LEAF('#7DBB5B', '#5C9A45')}</g><g transform="translate(73 68) rotate(206) scale(1.700)">${LEAF('#7DBB5B', '#5C9A45')}</g><g transform="translate(48 45) scale(2.700)">${flowerBody()}</g></g>`, 'mark', `width="${size}" height="${size}"`);
}

/* ---------- small scenes ---------- */

// Tea table for the weekly talk: two cups and pickled tea leaves.
export function tea(size = 120) {
  return wrap('0 0 160 110', `<ellipse cx="80" cy="96" rx="66" ry="9" fill="#5E1F3E" opacity=".22"/><path d="M20 84c0-8 27-14 60-14s60 6 60 14-27 14-60 14-60-6-60-14Z" fill="#8A4A2B"/><path d="M26 82c0-6 24-11 54-11s54 5 54 11-24 11-54 11-54-5-54-11Z" fill="#B66A3E"/>` +
    `<ellipse cx="80" cy="77" rx="24" ry="9" fill="#7B2D50"/><ellipse cx="80" cy="75" rx="20.500" ry="7" fill="#F7EBCB"/><path d="M68 74c2-6 8-7 12-5 5-2 11 0 12 5-6 4-18 4-24 0Z" fill="#4E8B3C"/><path d="M73 72c3-3 8-3 11-1" stroke="#7DBB5B" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="66" cy="77" r="1.800" fill="#D9A566"/><circle cx="93" cy="77.500" r="1.800" fill="#C2454F"/><circle cx="88" cy="79.500" r="1.600" fill="#D9A566"/>` +
    [[38, 1], [122, -1]].map(([x, d]) => `<g transform="translate(${x} 62) scale(${d} 1)"><path d="M-14-6h28c0 14-5 22-14 22S-14 8-14-6Z" fill="#FFFDF6"/><path d="M4 15.600C10.500 13.500 14 6 14-6H7C7 4 6.500 11 4 15.600Z" fill="#E4DCC6"/><ellipse cy="-6" rx="14" ry="4" fill="#F1E7CF"/><ellipse cy="-5.600" rx="11.500" ry="2.800" fill="#C77B3A"/><path d="M-14 0c-6-2-9 2-7 6 1.500 3 5 4 9 2" fill="none" stroke="#FFFDF6" stroke-width="3" stroke-linecap="round"/><path d="M-13 1.500c8 2.500 18 2.500 26 0" stroke="#B22F4D" stroke-width="1.700" fill="none"/></g>`).join('') +
    `<g fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="2.600" stroke-linecap="round"><path d="M35 46c-5-6 5-10 0-17M43 44c-4-5 4-8 0-13"/><path d="M119 46c-5-6 5-10 0-17M127 44c-4-5 4-8 0-13"/></g>`, 'tea', `width="${size}"`);
}
