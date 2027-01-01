// The phone may take the graphics away at any time, for instance while another app is in front. The 3D picture comes back by itself, but every
// small canvas is empty then: faces, road signs, the painted monkey, a half-finished drawing. Whoever draws on one leaves word here.
const recipes = new Set(), kept = new Set(), safely = f => { try { f(); } catch (e) { console.warn('not drawn again:', e); } };
/** f() draws it again. Returns f. */
export const again = f => (recipes.add(f), f);
/** For what nobody could draw a second time, a photo or a child's own lines: the pixels are kept. To be called again after every change. */
export const remember = c => { if (!c.px) kept.add(new WeakRef(c)); c.px = c.getContext('2d').getImageData(0, 0, c.width, c.height); return c; };
/** A canvas like new: empty, and on a fresh sheet of the graphics chip. */
export const blank = c => { const w = c.width; c.width = 0; c.width = w; return c.getContext('2d'); };
/** Everything again. The kept ones come first, because the others copy from them. */
export function redraw() {
  for (const r of kept) { const c = r.deref(); if (c) safely(() => blank(c).putImageData(c.px, 0, 0)); else kept.delete(r); }
  recipes.forEach(safely);
}
