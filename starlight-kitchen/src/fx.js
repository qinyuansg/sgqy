/* Starlight Kitchen: pixel particles (FX) and the animated kitchen backdrop (BG).
   Both draw on the same art-pixel grid as the sprites. */
'use strict';
const FX = (() => {
  const BITS = {
    spark: ['..#..', '..#..', '##.##', '..#..', '..#..'],
    plus: ['.#.', '###', '.#.'],
    dot: ['#'],
    sq: ['##', '##'],
    heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
    star: ['...#...', '..###..', '#######', '.#####.', '.#####.', '.##.##.', '.#...#.'],
    note: ['..###', '..#.#', '..#..', '..#..', '###..', '###..'],
    ring: ['.##.', '#..#', '#..#', '.##.'],
    bar: ['##'],
    col: ['#', '#'],
  };
  const CANDY = ['#ffd23f', '#ff7aa8', '#35d4b3', '#58c4f5', '#c7a6ff', '#ff9a3c', '#ffffff'];
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
  let cv, ctx, p = 4, dpr = 1, W = 0, parts = [], raf = 0, last = 0, rainTimer = 0;
  let calm = false;

  function mount(canvas, reduced) { cv = canvas; ctx = cv.getContext('2d'); calm = !!reduced; }
  function resize(w, h, px) {
    W = w; p = px; dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }

  function add(o) {
    if (parts.length > 420) parts.shift();
    parts.push(Object.assign({ vx: 0, vy: 0, g: 0, drag: 0, life: 0, ttl: 1, kind: 'dot', color: '#fff', flip: 0 }, o));
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000), s = p * dpr;
    last = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(q => (q.life += dt) < q.ttl);
    for (const q of parts) {
      q.vy += q.g * dt;
      if (q.drag) { const k = Math.max(0, 1 - q.drag * dt); q.vx *= k; q.vy *= k; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      const kind = q.flip && Math.floor(q.life * q.flip) % 2 ? (q.alt || q.kind) : q.kind;
      const bm = BITS[kind], k = q.life / q.ttl;
      ctx.globalAlpha = k > .7 ? Math.max(0, (1 - k) / .3) : 1;
      ctx.fillStyle = q.color;
      const ox = Math.round(q.x / p - bm[0].length / 2) * s, oy = Math.round(q.y / p - bm.length / 2) * s;
      for (let j = 0; j < bm.length; j++) for (let i = 0; i < bm[j].length; i++) if (bm[j][i] === '#') ctx.fillRect(ox + i * s, oy + j * s, s, s);
    }
    ctx.globalAlpha = 1;
    raf = parts.length ? requestAnimationFrame(loop) : 0;
  }

  /* x, y in CSS px; speeds are in rem (two art pixels) per second */
  function burst(x, y, kind, n = 10, o = {}) {
    const u = p * 2;
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(.4, 1) * (o.speed || 14) * u;
      if (kind === 'spark') add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 3, ttl: rnd(.45, .9), kind: 'spark', alt: 'plus', flip: 10, color: o.color || pick(['#ffd23f', '#fff3d6', '#ffffff']) });
      else if (kind === 'confetti') add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 10 * u, g: 40 * u, drag: 1.2, ttl: rnd(.9, 1.6), kind: 'bar', alt: 'col', flip: rnd(6, 12), color: pick(CANDY) });
      else if (kind === 'heart') add({ x: x + rnd(-3, 3) * u, y, vx: rnd(-3, 3) * u, vy: -rnd(8, 16) * u, drag: 1, ttl: rnd(.8, 1.3), kind: 'heart', color: pick(['#ff7aa8', '#ff5d5d', '#ffb5d0']) });
      else if (kind === 'star') add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8 * u, g: 30 * u, ttl: rnd(.7, 1.2), kind: 'star', color: '#ffd23f' });
      else if (kind === 'splash') add({ x: x + rnd(-2, 2) * u, y, vx: rnd(-9, 9) * u, vy: -rnd(10, 22) * u, g: 70 * u, ttl: rnd(.4, .7), kind: pick(['dot', 'sq']), color: o.color || '#58c4f5' });
      else if (kind === 'bubble') add({ x: x + rnd(-4, 4) * u, y, vx: rnd(-1.5, 1.5) * u, vy: -rnd(5, 10) * u, ttl: rnd(.6, 1.1), kind: 'ring', color: o.color || '#ffffff' });
      else if (kind === 'note') add({ x: x + rnd(-3, 3) * u, y, vx: rnd(-3, 3) * u, vy: -rnd(7, 12) * u, drag: .8, ttl: rnd(.9, 1.4), kind: 'note', color: pick(CANDY) });
      else if (kind === 'poof') add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 4, ttl: rnd(.35, .6), kind: 'sq', color: pick(['#ffffff', '#fff3d6', '#ffd23f']) });
      else if (kind === 'sprinkle') add({ x: x + rnd(-3, 3) * u, y: y - rnd(0, 3) * u, vx: rnd(-1, 1) * u, vy: rnd(4, 9) * u, g: 30 * u, ttl: rnd(.4, .6), kind: 'dot', color: o.color || '#ffffff' });
    }
  }

  /* confetti falling from the top of the screen */
  function rain(seconds = 2.5) {
    clearInterval(rainTimer);
    const u = p * 2, end = performance.now() + seconds * 1000;
    rainTimer = setInterval(() => {
      if (performance.now() > end) { clearInterval(rainTimer); return; }
      for (let i = 0; i < (calm ? 1 : 3); i++) add({ x: rnd(0, W), y: -8, vx: rnd(-3, 3) * u, vy: rnd(10, 20) * u, g: 6 * u, ttl: rnd(2, 3.2), kind: 'bar', alt: 'col', flip: rnd(5, 11), color: pick(CANDY) });
    }, 70);
  }
  function clear() { parts = []; clearInterval(rainTimer); }

  return { mount, resize, burst, rain, clear };
})();

const BG = (() => {
  const C = {
    wall: '#241a52', dot: '#2d2163', grout: '#20164a', tileA: '#2e2364', tileB: '#352a70',
    base: '#4a3391', baseHi: '#5f47ad', floorA: '#4b2a78', floorB: '#58348c',
    wood: '#c98a4b', woodD: '#8a5433', woodL: '#f2c38b',
    sky: ['#0e0f3d', '#161650', '#241c66', '#3a2478', '#5a2d82'],
    moon: '#fff3d6', city: '#0a0926', win: '#ffd23f', cord: '#120c30', bulbOff: '#4a3f7a',
  };
  const BULBS = ['#ffd23f', '#ff7aa8', '#35d4b3', '#58c4f5'];
  /* skyline inside the window: [x, width, height], plus a wheel and three towers under one long deck */
  const BLD = [[0, 4, 5], [4, 3, 8], [7, 2, 4], [17, 2, 9], [21, 2, 9], [25, 2, 9], [29, 3, 6], [32, 2, 8]];
  let cv, ctx, off, octx, L = null, timer = 0, tick = 0, lit = 0, fast = false, bare = false, stars = [], pts = [], flash = [];

  const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const rng = seed => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
  const spr = n => PX.SPR[n].frames[0];

  function mount(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    off = document.createElement('canvas'); octx = off.getContext('2d');
    const r = rng(11);
    pts = [];
    BLD.forEach(([x, w, h]) => { for (let j = 1; j < h; j += 2) for (let i = 0; i < w; i += (w > 2 ? 2 : 1)) pts.push([x + i, j]); });
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  }

  /* l: { W, H (art px), p (css px per art px), floorY, potX, top } */
  function layout(l) {
    L = Object.assign({}, l, { ww: 34, wh: 22 });
    /* the window hangs under the fairy lights; on a tall wall it drops to the middle, but stays clear of the speech bubble */
    const skyB = L.skyB || L.top + 26;
    L.wx = L.potX - 17;
    L.wy = Math.max(L.top + 10, Math.min(Math.round((L.top + skyB) / 2) - 13, skyB - 53));
    cv.width = off.width = L.W; cv.height = off.height = L.H;
    cv.style.width = L.W * L.p + 'px'; cv.style.height = L.H * L.p + 'px';
    const r = rng(7);
    stars = [];
    for (let i = 0; i < 18; i++) {
      const x = 1 + Math.floor(r() * (L.ww - 2)), y = 1 + Math.floor(r() * (L.wh - 12)), ph = r() * 6.28, sp = .8 + r() * 1.6;
      if (!(x > L.ww - 13 && y < 10)) stars.push([x, y, ph, sp]);
    }
    paintStatic(); frame();
    if (!timer) timer = setInterval(() => { tick++; frame(); }, 180);
  }

  function paintStatic() {
    const c = octx, { W, H, floorY: fy, top, potX, wx, wy, ww, wh } = L;
    px(c, 0, 0, W, H, C.wall);
    for (let y = 5, r = 0; y < fy - 24; y += 9, r++) for (let x = (r % 2 ? 7 : 2); x < W; x += 11) { px(c, x, y + 1, 3, 1, C.dot); px(c, x + 1, y, 1, 3, C.dot); }
    /* tiled splashback, skirting, checkered floor */
    const t0 = fy - 20;
    px(c, 0, t0 - 1, W, 19, C.grout);
    for (let y = t0, r = 0; y < fy - 2; y += 6, r++) for (let i = -1; i * 6 < W; i++) px(c, i * 6 + (r % 2 ? 3 : 0), y, 5, 5, ((i + r) & 1) ? C.tileA : C.tileB);
    px(c, 0, fy - 2, W, 2, C.base); px(c, 0, fy - 2, W, 1, C.baseHi);
    for (let y = fy, r = 0; y < H; y += 4, r++) for (let i = 0; i * 8 < W; i++) px(c, i * 8, y, 8, 4, ((i + r) & 1) ? C.floorA : C.floorB);
    for (let x = 0; x < W; x++) px(c, x, wireY(x) - 1, 1, 1, C.cord);                      // fairy-light wire
    if (H - fy >= 44) rug(c, potX, fy + 15 + Math.round((H - fy - 15) / 2), Math.min(34, Math.floor(W / 2) - 5), Math.min(15, Math.floor((H - fy - 15) / 2) - 4));
    if (bare) return;                                                                        // the title screen keeps the room empty
    /* warm glow around the pot, dithered at the edge */
    for (let y = fy - 42; y < fy + 12; y++) for (let x = potX - 32; x < potX + 32; x++) {
      const wall = y < fy;
      const d = wall ? ((x + .5 - potX) / 30) ** 2 + ((y + .5 - (fy - 14)) / 26) ** 2 : ((x + .5 - potX) / 32) ** 2 + ((y + .5 - (fy + 3)) / 8) ** 2;
      if (d < .45 || (d < 1 && (x + y) % 2 === 0)) px(c, x, y, 1, 1, 'rgba(255,210,120,.085)');
      if (d < .2) px(c, x, y, 1, 1, 'rgba(255,210,120,.05)');
    }
    /* shelves */
    const sy = wy + 15;
    px(c, potX - 41, sy, 19, 2, C.wood); px(c, potX - 41, sy + 1, 19, 1, C.woodD);
    PX.paint(spr('jar-a'), c, potX - 40, sy - 10); PX.paint(spr('plant'), c, potX - 32, sy - 12);
    px(c, potX + 22, sy, 19, 2, C.wood); px(c, potX + 22, sy + 1, 19, 1, C.woodD);
    PX.paint(spr('jar-b'), c, potX + 23, sy - 10); PX.paint(spr('mug'), c, potX + 32, sy - 7);
    /* window: night sky, moon, skyline */
    px(c, wx - 2, wy - 2, ww + 4, wh + 4, C.woodD); px(c, wx - 1, wy - 1, ww + 2, wh + 2, C.wood);
    for (let y = 0; y < wh; y++) {
      const k = y / wh * (C.sky.length - 1), i = Math.floor(k), fr = k - i;
      for (let x = 0; x < ww; x++) px(c, wx + x, wy + y, 1, 1, (fr > .5 && (x + y) % 2) ? C.sky[i + 1] : C.sky[i]);
    }
    const mx = wx + ww - 7.5, my = wy + 6;
    for (let y = wy; y < wy + 12; y++) for (let x = wx + ww - 13; x < wx + ww; x++) {
      if (PX.inEll(x, y, mx, my, 3.6, 3.6) && !PX.inEll(x, y, mx - 1.9, my - 1.2, 3.2, 3.2)) px(c, x, y, 1, 1, C.moon);
    }
    const gy = wy + wh;
    BLD.forEach(([x, w, h]) => px(c, wx + x, gy - h, w, h, C.city));
    px(c, wx + 16, gy - 10, 12, 1, C.city); px(c, wx + 15, gy - 11, 2, 1, C.city); px(c, wx + 27, gy - 11, 2, 1, C.city);
    for (let y = gy - 9; y < gy; y++) for (let x = wx + 8; x < wx + 17; x++) {
      if (PX.inEll(x, y, wx + 12.5, gy - 4.5, 3.6, 3.6) && !PX.inEll(x, y, wx + 12.5, gy - 4.5, 2.5, 2.5)) px(c, x, y, 1, 1, C.city);
    }
    px(c, wx + 12, gy - 4, 1, 4, C.city); px(c, wx + 10, gy - 1, 5, 1, C.city);
    px(c, wx - 3, gy + 2, ww + 6, 2, C.woodL); px(c, wx - 3, gy + 3, ww + 6, 1, C.wood);
    if (L.side) nook(c, L.side, fy);
  }

  /* the corner beside the stove, seen in wide layouts when the tray is away: a fridge, a clock, a step stool */
  function nook(c, x0, fy) {
    const K = '#1a1238', x = x0 + 8, w = 22, h = 45, y = fy - h + 1;
    px(c, x - 1, y + 1, w + 2, h - 1, K); px(c, x, y, w, h + 1, K);
    px(c, x, y + 1, w, h - 1, '#7385d1');
    px(c, x, y + 1, w, 1, '#a9b6ee'); px(c, x, y + 1, 1, h - 1, '#a9b6ee');
    px(c, x + w - 3, y + 2, 3, h - 2, '#5c6cb8');
    px(c, x, y + 15, w, 1, K); px(c, x + 1, y + 16, w - 4, 1, '#a9b6ee');
    px(c, x + 3, y + 6, 1, 6, '#eef1ff'); px(c, x + 3, y + 19, 1, 9, '#eef1ff');
    /* a drawing held by a magnet, a heart and a star */
    px(c, x + 9, y + 20, 8, 9, K); px(c, x + 10, y + 21, 6, 7, '#fff3d6');
    px(c, x + 11, y + 23, 4, 1, '#ff7aa8'); px(c, x + 11, y + 25, 3, 1, '#58c4f5'); px(c, x + 12, y + 20, 2, 2, '#ff5d5d');
    [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]].forEach(([i, j]) => px(c, x + 9 + i, y + 5 + j, 1, 1, '#ff7aa8'));
    [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]].forEach(([i, j]) => px(c, x + 15 + i, y + 9 + j, 1, 1, '#ffd23f'));
    px(c, x + 1, fy + 1, 3, 1, K); px(c, x + w - 4, fy + 1, 3, 1, K);
    for (let i = -2; i < w + 2; i += 2) px(c, x + i, fy + 2, 1, 1, 'rgba(10,6,30,.45)');
    /* clock */
    const cx = x0 + 40.5, cy = y + 7.5;
    for (let j = Math.floor(cy - 6); j <= cy + 6; j++) for (let i = Math.floor(cx - 6); i <= cx + 6; i++) {
      if (PX.inEll(i, j, cx, cy, 5.6, 5.6)) px(c, i, j, 1, 1, PX.inEll(i, j, cx, cy, 4.4, 4.4) ? '#fff3d6' : K);
    }
    px(c, cx - .5, cy - 3.5, 1, 4, K); px(c, cx - .5, cy - .5, 3, 1, K); px(c, cx - .5, cy - .5, 1, 1, '#ff5d5d');
    /* step stool, for a small cook */
    const sx = x0 + 35, sy = fy - 8;
    px(c, sx - 1, sy, 13, 3, K); px(c, sx, sy, 11, 2, C.woodL); px(c, sx, sy + 1, 11, 1, C.wood);
    px(c, sx, sy + 3, 3, 6, K); px(c, sx + 8, sy + 3, 3, 6, K); px(c, sx + 1, sy + 3, 1, 5, C.woodD); px(c, sx + 9, sy + 3, 1, 5, C.woodD);
    px(c, sx + 3, sy + 5, 5, 1, C.woodD);
  }

  /* an oval rug on the floor in front of the stove */
  function rug(c, cx, cy, rx, ry) {
    if (rx < 12 || ry < 6) return;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2;
      if (d > 1) continue;
      const col = d > .86 ? '#2b1a5e' : d > .7 ? '#e58bb0' : d > .56 ? '#8a3f8f' : d > .44 ? '#f2c38b' : ((x + y) % 2 ? '#8a3f8f' : '#7a3585');
      px(c, x, y, 1, 1, col);
    }
    const star = ['...#...', '...#...', '.#####.', '..###..', '.##.##.', '.#...#.'];
    star.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') px(c, Math.round(cx) - 4 + i, Math.round(cy) - 3 + j, 1, 1, '#f2c38b'); }));
  }
  const wireY = x => L.top + 2 + Math.round(3 * Math.sin(Math.PI * ((x % 28) / 28)));

  function frame() {
    if (!L) return;
    const { wx, wy, wh, W } = L, t = tick;
    ctx.drawImage(off, 0, 0);
    if (!bare) {
      for (const [x, y, ph, sp] of stars) {
        const v = Math.sin(t * .35 * sp + ph);
        if (v > -.2) px(ctx, wx + x, wy + y, 1, 1, v > .6 ? '#ffffff' : '#b9b3e6');
      }
      const n = Math.min(lit, pts.length);
      for (let i = 0; i < n; i++) px(ctx, wx + pts[i][0], wy + wh - 1 - pts[i][1], 1, 1, flash[i] > t ? '#ffffff' : C.win);
    }
    for (let x = 2, i = 0; x < W; x += 5, i++) {
      const y = wireY(x), on = fast ? (i + t) % 2 === 0 : (i + (t >> 2)) % 3 !== 0, col = BULBS[i % 4];
      if (on) { px(ctx, x - 1, y, 4, 2, col + '44'); px(ctx, x, y - 1, 2, 4, col + '44'); }
      px(ctx, x, y, 2, 2, on ? col : C.bulbOff);
    }
  }

  /* n lights are on in the skyline; newly lit ones flash white first */
  function setLit(n) {
    for (let i = lit; i < n; i++) flash[i] = tick + 3;
    lit = Math.max(0, n);
    frame();
  }
  /* where on screen (css px) the i-th city light sits: dishes fly there */
  function cityPoint(i) {
    if (!L) return [0, 0];
    const q = pts[i % pts.length];
    return [(L.wx + q[0] + .5) * L.p, (L.wy + L.wh - 1 - q[1] + .5) * L.p];
  }
  return {
    mount, layout, setLit, cityPoint, party(v) { fast = !!v; }, get lights() { return pts.length; },
    bare(v) { if (bare === !!v) return; bare = !!v; if (L) { paintStatic(); frame(); } },
  };
})();
