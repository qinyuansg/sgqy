/* Starlight Kitchen: tiny pixel-art toolkit.
   Art is drawn at load time on character grids (one char = one art pixel = --p on screen),
   outlined, and packed into sprite sheets. No image files. */
'use strict';
const PX = (() => {
  const PAL = {
    k: '#1a1238', K: '#35294f',                 // ink outline, soft black
    w: '#ffffff', W: '#fff3d6',                 // white, cream
    g: '#dcd8f0', G: '#a9a3c9', q: '#6f6a94',   // cool greys
    r: '#ff5d5d', R: '#c93756',                 // red, deep red
    o: '#ff9a3c', O: '#e06a1b',                 // orange
    y: '#ffd23f', Y: '#f0a11a', c: '#ffe9a8',   // yellow, gold, pale yellow
    l: '#a6e86a', n: '#4ecb5c', N: '#2c9150',   // greens
    a: '#8ff3ff', b: '#58c4f5', B: '#2f86e0', D: '#232a6b', // cyan, sky, blue, navy
    p: '#ffb5d0', P: '#ff7aa8',                 // pinks
    v: '#c7a6ff', V: '#8f63e8',                 // lavender, purple
    s: '#ffd9b8',                               // peach
    t: '#f2c38b', T: '#c98a4b', m: '#8a5433', M: '#5e3520', // tan, wood, browns
    h: '#f0a94e', H: '#c9782c',                 // honey
    e: '#35d4b3', E: '#1c9c8a',                 // mint, teal
  };

  const inEll = (x, y, cx, cy, rx, ry) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1;

  class Grid {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill('.'); }
    ok(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    get(x, y) { return this.ok(x, y) ? this.d[y * this.w + x] : '.'; }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (this.ok(x, y)) this.d[y * this.w + x] = c; return this; }
    each(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) fn(x, y, this.d[y * this.w + x]); return this; }
    pts(list, c) { list.forEach(([x, y]) => this.set(x, y, c)); return this; }
    ell(cx, cy, rx, ry, c, test) {
      for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++)
        for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++)
          if (inEll(x, y, cx, cy, rx, ry) && (!test || test(x, y))) this.set(x, y, c);
      return this;
    }
    /* ellipse with a crescent of shade on the lower right */
    ball(cx, cy, rx, ry, c, s, dx = -1.1, dy = -1.3) {
      this.ell(cx, cy, rx, ry, '~');
      if (s) this.tone('~', s, (x, y) => !inEll(x, y, cx + dx, cy + dy, rx, ry));
      return this.tone('~', c);
    }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
    rr(x, y, w, h, r, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const qx = Math.min(i + .5, w - i - .5), qy = Math.min(j + .5, h - j - .5);
        if (qx < r && qy < r && (r - qx) ** 2 + (r - qy) ** 2 > r * r) continue;
        this.set(x + i, y + j, c);
      }
      return this;
    }
    line(x0, y0, x1, y1, c, th = 1) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        this.rect(x0, y0, th, th, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return this;
    }
    poly(pts, c) {
      const ys = pts.map(p => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
        const cy = y + .5, xs = [];
        for (let i = 0; i < pts.length; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
          if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax));
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2)
          for (let x = Math.ceil(xs[k] - .5); x + .5 <= xs[k + 1]; x++) this.set(x, y, c);
      }
      return this;
    }
    /* stamp literal rows; '.' is skipped; map swaps characters */
    put(x, y, rows, map) {
      rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') this.set(x + i, y + j, (map && map[ch]) || ch); }));
      return this;
    }
    tone(from, to, test) {
      this.each((x, y, c) => { if (c === from && (!test || test(x, y))) this.d[y * this.w + x] = to; });
      return this;
    }
    outline(c = 'k') {
      const src = this.d.slice(), w = this.w, h = this.h;
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? '.' : src[y * w + x];
      this.each((x, y, v) => {
        if (v === '.' && (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.')) this.d[y * w + x] = c;
      });
      return this;
    }
    mirror() {
      const w = this.w;
      for (let y = 0; y < this.h; y++) for (let x = 0; x < w >> 1; x++) this.d[y * w + (w - 1 - x)] = this.d[y * w + x];
      return this;
    }
    clone() { const g = new Grid(this.w, this.h); g.d = this.d.slice(); return g; }
  }

  function paint(grid, ctx, ox = 0, oy = 0) {
    grid.each((x, y, c) => {
      if (c === '.') return;
      ctx.fillStyle = PAL[c] || c;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    });
  }

  /* registry: name -> sheet. Frames sit on a 1px transparent gutter so neighbours never bleed. */
  const SPR = {};
  function reg(name, frames, names) {
    frames = [].concat(frames);
    const w = frames[0].w, h = frames[0].h;
    const cv = document.createElement('canvas');
    cv.width = (w + 2) * frames.length; cv.height = h + 2;
    const ctx = cv.getContext('2d');
    frames.forEach((g, i) => paint(g, ctx, i * (w + 2) + 1, 1));
    const idx = {};
    (names || []).forEach((n, i) => { idx[n] = i; });
    SPR[name] = { name, w, h, n: frames.length, idx, cv, frames, url: cv.toDataURL() };
    return SPR[name];
  }

  /* one stylesheet rule per sheet; sizes in rem, where 1rem = 2 art pixels */
  function css() {
    return Object.values(SPR).map(s =>
      `.s-${s.name}{width:${s.w / 2}rem;height:${s.h / 2}rem;background-image:url(${s.url});` +
      `background-size:${s.n * (s.w + 2) / 2}rem ${(s.h + 2) / 2}rem;background-position:-.5rem -.5rem}`).join('\n');
  }

  function frame(el, f) {
    const s = SPR[el.dataset.spr];
    if (!s) return;
    const i = typeof f === 'string' ? (s.idx[f] ?? 0) : f;
    el.style.backgroundPositionX = `${-(i * (s.w + 2) + 1) / 2}rem`;
    el.dataset.f = i;
  }

  function el(name, f = 0, cls = '') {
    const e = document.createElement('i');
    e.className = `spr s-${name} ${cls}`.trim();
    e.dataset.spr = name;
    if (f) frame(e, f);
    return e;
  }

  /* swap an element to another sheet, keeping its other classes */
  function swap(e, name, f = 0) {
    e.classList.remove(`s-${e.dataset.spr}`);
    e.classList.add(`s-${name}`);
    e.dataset.spr = name;
    e.style.backgroundPositionX = '';
    frame(e, f);
    return e;
  }

  return { PAL, Grid, inEll, paint, SPR, reg, css, frame, el, swap };
})();
