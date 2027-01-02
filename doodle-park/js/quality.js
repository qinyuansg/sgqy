// Smooth motion first. Frame times are measured on the device itself; pixels go before shadows.
// A phone that is held at 30 frames by its battery mode gains nothing from fewer pixels, so a step that does not help is taken back.
// A phone that is only busy for a while (just installed, or hot) gets its sharp picture back: one step at each start, and one behind a curtain after a smooth while.
export const TIERS = [[2, 1024], [1.5, 1024], [1.25, 1024], [1, 512], [1, 0]];
export class Quality {
  constructor(start, apply) { this.t = Math.max(0, Math.min(TIERS.length - 1, start | 0)); this.apply = apply; this.buf = []; this.wait = 1.5; this.done = false; this.before = 0; this.smooth = 0; this.best = 0; this.all = []; apply(this.t, TIERS[this.t]); }
  /** Something heavy just happened (a new scene, a rotation): do not judge the next moments. */
  hold(s = 1.5) { this.wait = Math.max(this.wait, s); this.buf.length = 0; }
  frame(ms) {
    if (this.all.length < 36000) this.all.push(ms); if (this.wait > 0) { this.wait -= ms / 1000; return; } if (this.done || ms > 250) return; this.buf.push(ms); if (this.buf.length < 100) return; const b = this.buf.sort((x, y) => x - y), mid = b[50], slow = b[66]; this.buf = [];
    if (this.before) { const gain = 1 - mid / this.before; this.before = 0; if (gain < .08) { this.set(this.t - 1); this.done = true; return; } }
    this.smooth = slow < 19 ? this.smooth + 1 : 0; if (slow > 23 && this.t < TIERS.length - 1) { this.before = mid; if (this.risen) this.best = this.t + 1; this.risen = false; this.set(this.t + 1); }
  }
  /** Behind a curtain, where nobody sees it: one step better after some twenty smooth seconds. A step that turned out too much is not tried again on this visit. */
  rise() { if (this.done || this.before || this.smooth < 12 || this.t <= this.best) return; this.smooth = 0; this.risen = true; this.set(this.t - 1); }
  set(t) { this.t = t; this.wait = 1; this.apply(t, TIERS[t]); }
  /** Middle, slow end (95 %) and share of frames longer than 1/30 s. */
  stats() { const a = [...this.all].sort((x, y) => x - y), n = a.length; return n ? { n, mid: +a[n >> 1].toFixed(1), p95: +a[n * .95 | 0].toFixed(1), slow: +(a.filter(v => v > 34).length / n).toFixed(3), tier: this.t } : null; }
}
