// Smooth motion first. Frame times are measured on the device itself; pixels go before shadows.
// A phone that is held at 30 frames by its battery mode gains nothing from fewer pixels, so a step that does not help is taken back.
// A phone that is only busy for a while (just installed, or hot) gets its sharp picture back: one step at each start, and one behind a curtain after some twenty smooth seconds.
export const TIERS = [[2, 1024], [1.5, 1024], [1.25, 1024], [1, 512], [1, 0]];
const CALM = 12; // so many times a hundred smooth frames
export class Quality {
  constructor(start, apply) { this.t = Math.max(0, Math.min(TIERS.length - 1, start | 0)); this.apply = apply; this.buf = []; this.wait = 1.5; this.done = false; this.before = 0; this.smooth = 0; this.fell = TIERS.map(() => 0); this.all = []; apply(this.t, TIERS[this.t]); }
  /** Something heavy just happened (a new scene, a rotation): do not judge the next moments. */
  hold(s = 1.5) { this.wait = Math.max(this.wait, s); this.buf.length = 0; }
  frame(ms) {
    if (this.all.length < 36000) this.all.push(ms); if (this.wait > 0) { this.wait -= ms / 1000; return; } if (ms > 250) return; this.buf.push(ms); if (this.buf.length < 100) return; const slow = this.buf.sort((x, y) => x - y)[66]; this.buf = []; // two frames out of three are faster than this
    if (this.before) { const gain = 1 - slow / this.before; this.before = 0; if (gain < .08) { this.set(this.t - 1); this.done = true; return; } }
    this.smooth = slow < 19 ? this.smooth + 1 : 0; if (this.smooth >= CALM) this.done = false; // whatever held it back is over
    if (!this.done && slow > 23 && this.t < TIERS.length - 1) { this.before = slow; this.fell[this.t]++; this.set(this.t + 1); }
  }
  /** Behind a curtain, where nobody sees it: one step better. On one visit every step gets a second chance, and no third one. */
  rise() { if (this.before || this.smooth < CALM || !this.t || this.fell[this.t - 1] > 1) return; this.smooth = 0; this.set(this.t - 1); }
  set(t) { this.t = t; this.wait = 1; this.apply(t, TIERS[t]); }
  /** Middle, slow end (95 %) and share of frames longer than 1/30 s. */
  stats() { const a = [...this.all].sort((x, y) => x - y), n = a.length; return n ? { n, mid: +a[n >> 1].toFixed(1), p95: +a[n * .95 | 0].toFixed(1), slow: +(a.filter(v => v > 34).length / n).toFixed(3), tier: this.t } : null; }
}
