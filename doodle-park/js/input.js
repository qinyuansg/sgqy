// One finger, three lanes. Steering only ever starts with a press on the play layer itself, so buttons, panels,
// hovering mice and fingers that were already down can never move the car.
const EDGE = 16;                                             // presses that start this close to the screen edge may be a system gesture
export class Input {
  constructor(el) {
    this.el = el; this.h = null; this.a = null; this.n = 0; const on = (t, f) => el.addEventListener(t, f, { passive: false });
    on('pointerdown', e => this.down(e)); on('pointermove', e => this.move(e)); on('pointerup', e => this.up(e)); on('pointercancel', e => this.drop(e)); on('lostpointercapture', e => this.drop(e)); on('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (!this.h || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return; const k = e.key; if (k === 'ArrowLeft' || k === 'a') this.h.step(-1); else if (k === 'ArrowRight' || k === 'd') this.h.step(1); else if (k === ' ' && e.target === document.body) { e.preventDefault(); this.h.tap(.5, .7); } });
    addEventListener('blur', () => this.clear());
  }
  /** h = { tap(x, y, following) in 0..1, step(±1), lane() → current lane, slide(lane), flick?(±1), raw?(type, x, y) } */
  enable(h) { this.clear(); this.h = h; this.el.classList.add('on'); }
  disable() { this.clear(); this.h = null; this.el.classList.remove('on'); }
  clear() { if (this.a) clearTimeout(this.a.timer); this.a = null; }
  xy(e) { const r = this.el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width]; }
  down(e) {
    if (!this.h || (e.pointerType === 'mouse' && e.button !== 0)) return; e.preventDefault(); if (e.timeStamp < mute) return; const [x, y, w] = this.xy(e); this.clear(); this.n++; this.seen?.(e.clientX, e.clientY); try { this.el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const a = this.a = { id: e.pointerId, t: e.timeStamp, x0: x, y0: y, x, y, w, base: this.h.lane?.() ?? 1, mode: 'wait', edge: x * w < EDGE || (1 - x) * w < EDGE };
    if (this.h.raw) { a.mode = 'raw'; this.h.raw('down', x, y); return; }
    if (!a.edge) a.timer = setTimeout(() => { if (this.a === a && a.mode === 'wait') { a.mode = 'press'; a.fx = x; this.h?.tap(x, y); } }, 85);
  }
  // A quick flick moves one lane, counted from where the car was; only a sweep over half the screen moves two. A finger that rests first and then wanders is followed.
  move(e) {
    const a = this.a; if (!a || a.id !== e.pointerId || !this.h) return; e.preventDefault(); const [x, y] = this.xy(e), dx = (x - a.x0) * a.w, dy = (y - a.y0) * this.el.clientHeight, sw = Math.max(18, a.w * .045); a.x = x; a.y = y; if (a.mode === 'raw') { this.h.raw?.('move', x, y); return; }
    if (a.mode === 'wait' || a.mode === 'press') { if (Math.abs(dx) > sw && Math.abs(dx) > Math.abs(dy) * .8) { clearTimeout(a.timer); a.mode = a.mode === 'press' && e.timeStamp - a.t > 450 ? 'follow' : 'swipe'; if (a.mode === 'swipe') this.h.flick?.(Math.sign(dx)); } else if (a.mode === 'wait' && Math.abs(dy) > 60) { clearTimeout(a.timer); a.mode = 'dead'; } }
    if (a.mode === 'follow') { if (Math.abs(x - a.fx) * a.w > sw) { a.fx = x; this.h.tap(x, y, true); } return; }
    if (a.mode === 'swipe') { const S = Math.min(240, Math.max(110, a.w * .42)), n = Math.abs(dx) < sw * .6 ? 0 : Math.sign(dx) * (1 + Math.floor(Math.max(0, Math.abs(dx) - sw) / S)); if (n !== a.n) { a.n = n; this.h.slide?.(Math.max(0, Math.min(2, a.base + n))); } }
  }
  up(e) { const a = this.a; if (!a || a.id !== e.pointerId) return; e.preventDefault(); clearTimeout(a.timer); this.a = null; if (!this.h) return; if (a.mode === 'raw') this.h.raw?.('up', a.x, a.y); else if (a.mode === 'wait') this.h.tap(a.x, a.y); }
  drop(e) { if (this.a?.id === e.pointerId) { const raw = this.a.mode === 'raw'; this.clear(); if (raw) this.h?.raw?.('up', -1, -1); } }
}
/** Panels that open or close swallow the very same press and a quick second one, so one tap can never do two things. */
let mute = 0; export const hush = (ms = 400) => { mute = performance.now() + ms; };
/** Small hands press long, slide while they press, or rest the other thumb on the glass, and a browser sends no click for any of these.
 *  Here a button counts when the finger leaves it, however long it was there. It also counts when the system takes the finger away (the other hand on the
 *  edge of the phone, a message) and it had not moved, except on pages that scroll. The browser's own click for a finger is dropped; keys still send theirs. */
const held = new Map(), early = e => e.timeStamp < mute, near = (v, a, b) => Math.max(a, Math.min(b, v));
function lift([b, x0, y0], x1, y1, most) {
  if (!b.isConnected) return; const r = b.getBoundingClientRect();
  if (Math.hypot(x1 - x0, y1 - y0) > (most || Math.max(32, Math.min(r.width, r.height) * .45))) return;            // a swipe, or a finger that changed its mind
  const x = near(x1, r.left, r.right), y = near(y1, r.top, r.bottom), X = (r.left + r.right) / 2, Y = (r.top + r.bottom) / 2;
  if (b.contains(document.elementFromPoint(X + (x - X) * .6, Y + (y - Y) * .6))) b.click();                        // unless something lies over the button by now
}
for (const [t, f] of Object.entries({
  pointerdown(e) { const b = e.button === 0 && e.target.closest?.('button'); if (b) held.set(e.pointerId, [b, e.clientX, e.clientY, e.clientX, e.clientY]); else held.delete(e.pointerId); },
  pointermove(e) { const q = held.get(e.pointerId); if (q) { q[3] = e.clientX; q[4] = e.clientY; } },
  pointercancel(e) { const q = held.get(e.pointerId); held.delete(e.pointerId); if (q && !early(e) && !q[0].closest('#pan')) lift(q, q[3], q[4], 12); },
  pointerup(e) { const q = held.get(e.pointerId); held.delete(e.pointerId); if (q && !early(e)) lift(q, e.clientX, e.clientY); },
  click(e) { if (!e.isTrusted) return; const b = e.target.closest?.('button'); if ((b && e.detail > 0) || early(e)) { e.stopPropagation(); e.preventDefault(); } },
})) addEventListener(t, f, true);
