/* Starlight Kitchen: where things stand and how the camera frames them, for wide and for tall screens.
   A shot is a point to look at (lx, ly, lz), a direction (elev, azim), a box that must stay in view (hw, hh) and a
   screen slide (oy: negative pushes the scene down the screen, positive lifts it). */
const LAND = {
  portrait: false,
  potX: 0, potZ: .2, boboX: -1.02, boboZ: .18, boboRy: .45,
  boboAsk: [-.74, -.08], boboStir: [-.78, .2], boboGift: [-1.0, .3],
  lampX: [-1.5, 0, 1.5], moonX: 15, moonY: 13.5,
  friend: { x: 0, z: -.74, s: 1 },
  /* the row of friends at sharing time: centred on cx, at most dx apart, never wider than width; Bobo stands left of it */
  row: { cx: 0, z: -.74, zOdd: -.8, dx: .71, width: 3.1, s: .86, max: 5, boboGap: .3, boboZ: .32, pad: .14, minHw: 1.8, boboIn: .36 },
  titleRow: { cx: 0, dx: .71, s: .86 },
  plateDz: .56,
  tray: { z: [.84], x0: -.17, dx: .4, max: 6, perRow: 6 },                 // kept left of the recipe card
  fix: { z: .84, x0: 0, dx: .5 },
  gift: { x: 0, z: .34 },
  sill: [-.78, .78, -1.14, 1.14, -1.5, 1.5, -1.86, 1.86, -2.22, 2.22, -2.56, 2.56],
  shots: {
    main:  { lx: 0, ly: .42, lz: 0, elev: .34, azim: 0, hw: 1.7, hh: 1.1, fov: 30, oy: -.02 },
    title: { lx: 0, ly: .62, lz: -.2, elev: .22, azim: -.1, hw: 1.9, hh: 1.02, fov: 30, oy: -.16 },
    ask:   { lx: -.16, ly: .52, lz: -.45, elev: .25, azim: .05, hw: 1.16, hh: .8, fov: 30, oy: -.1 },
    stir:  { lx: -.1, ly: .16, lz: .12, elev: .84, azim: 0, hw: 1.12, hh: .7, fov: 30, oy: .04 },
    taste: { lx: -.12, ly: .44, lz: -.1, elev: .32, azim: -.04, hw: 1.4, hh: .98, fov: 30, oy: -.03 },
    share: { lx: 0, ly: .44, lz: -.25, elev: .3, azim: 0, hw: 1.95, hh: 1.02, fov: 30, oy: -.06 },
    town:  { lx: 0, ly: 1.5, lz: -3, elev: .05, azim: 0, hw: 3.1, hh: 1.35, fov: 30, oy: 0 },
    party: { lx: 0, ly: .52, lz: -.25, elev: .27, azim: 0, hw: 2.05, hh: 1.1, fov: 30, oy: -.08 },
    gift:  { lx: -.2, ly: .4, lz: .1, elev: .34, azim: 0, hw: 1.3, hh: .8, fov: 30, oy: -.04 },
  },
};
const PORT = {
  portrait: true,
  potX: .14, potZ: .1, boboX: -.5, boboZ: .16, boboRy: .5,
  boboAsk: [-.42, -.1], boboStir: [-.46, .2], boboGift: [-.46, .3],
  lampX: [-.72, .06, .84], lampY: .8, moonX: 3.2, moonY: 22,
  friend: { x: .16, z: -.72, s: 1 },
  row: { cx: .2, z: -.74, zOdd: -.78, dx: .56, width: 1.72, s: .8, max: 4, boboGap: .1, boboZ: .36, pad: .05, minHw: .7, boboIn: .32 },
  titleRow: { cx: .27, dx: .44, s: .64 },
  plateDz: .5,
  tray: { z: [.7, .99], x0: .04, dx: .44, max: 6, perRow: 3, stagger: .11 },
  fix: { z: .86, x0: .06, dx: .46 },
  gift: { x: .1, z: .36 },
  sill: [-.5, .82, -.86, 1.18, -1.22, 1.54, -1.58, 1.9, -1.94, 2.26, -2.3, 2.6],
  shots: {
    main:  { lx: .04, ly: .5, lz: .05, elev: .46, azim: 0, hw: .82, hh: 1.2, fov: 38, oy: -.3 },
    title: { lx: .04, ly: .6, lz: 0, elev: .42, azim: -.06, hw: .86, hh: 1.3, fov: 38, oy: -.22 },
    pick:  { lx: .04, ly: .3, lz: .3, elev: .62, azim: 0, hw: .84, hh: 1.2, fov: 38, oy: -.2 },
    ask:   { lx: -.06, ly: .5, lz: -.4, elev: .4, azim: .04, hw: .7, hh: 1, fov: 38, oy: -.2 },
    stir:  { lx: -.08, ly: .1, lz: .12, elev: .86, azim: 0, hw: .76, hh: .9, fov: 38, oy: -.16 },
    taste: { lx: -.02, ly: .45, lz: -.2, elev: .42, azim: -.04, hw: .82, hh: 1.05, fov: 38, oy: -.12 },
    share: { lx: .1, ly: .5, lz: -.3, elev: .44, azim: 0, hw: 1, hh: 1.3, fov: 38, oy: -.24 },
    town:  { lx: 0, ly: 1.7, lz: -3, elev: .1, azim: 0, hw: 1.5, hh: 1.6, fov: 38, oy: 0 },
    party: { lx: .1, ly: .52, lz: -.3, elev: .42, azim: 0, hw: 1.02, hh: 1.3, fov: 38, oy: -.22 },
    gift:  { lx: -.08, ly: .36, lz: .25, elev: .46, azim: 0, hw: .72, hh: 1, fov: 38, oy: -.1 },
  },
};
export const layoutFor = portrait => (portrait ? PORT : LAND);

/* n places along the back of the counter, as [x, z, size]; fewer friends stand further apart and bigger */
export function rowSlots(L, n) {
  const r = L.row, dx = Math.min(r.dx, r.width / n), s = r.s * dx / r.dx;
  return Array.from({ length: n }, (_, i) => [r.cx + (i - (n - 1) / 2) * dx, i % 2 ? r.zOdd : r.z, s]);
}
/* where Bobo stands beside that row, and the part of the scene the camera should hold: { bobo: [x, z], lx, hw } */
export function rowFrame(L, slots) {
  const r = L.row, a = slots[0], b = slots[slots.length - 1];
  const bx = a[0] - a[2] * .34 - r.boboGap - .3, x0 = bx - r.boboIn, x1 = b[0] + b[2] * .36;       // boboIn: how much of Bobo, left of his middle, stays in view
  return { bobo: [bx, r.boboZ], lx: (x0 + x1) / 2, hw: Math.max(r.minHw, (x1 - x0) / 2 + r.pad) };
}

/* where the n-th of count things sits on the tray; with two rows of the same length the rows are shifted apart,
   so that nothing in the back row hides behind the front one */
export function traySlot(L, i, count) {
  const t = L.tray, rows = Math.ceil(count / t.perRow), first = Math.ceil(count / rows);
  const r = Math.floor(i / first), n = Math.min(first, count - r * first), c = i - r * first;
  const zs = rows === 1 ? [(t.z[0] + t.z[t.z.length - 1]) / 2] : t.z;
  const shift = rows > 1 && count - first === first ? (r ? 1 : -1) * (t.stagger || 0) : 0;
  return { x: t.x0 + (c - (n - 1) / 2) * t.dx + shift, z: zs[Math.min(r, zs.length - 1)] };
}
