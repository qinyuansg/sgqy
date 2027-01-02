// Smooth motion first. Frame times are measured on the device itself; pixels go before shadows.
// A short hiccup (a message arrives, another app loads) is no reason to step down. The slowness has to last, and longer where the phone has already managed this step.
// A phone that is held at 30 frames by its battery mode gains nothing from fewer pixels, so a step that does not help is taken back.
// A phone that was only busy or hot gets its sharp picture back: one step at each start, and one behind a curtain after a smooth while. After each failure it waits three times as long.
export const TIERS = [[2, 1024], [1.5, 1024], [1.25, 1024], [1, 512], [1, 0]];
const CALM = 13, LAST = TIERS.length - 1; // thirteen looks are twenty seconds
export class Quality {
  constructor(start, apply) { this.t = Math.max(0, Math.min(LAST, start | 0)); this.apply = apply; this.buf = []; this.sum = 0; this.wait = 1.5; this.done = false; this.before = this.smooth = this.late = 0; this.up = 99; this.fell = TIERS.map(() => 0); this.good = []; this.all = []; apply(this.t, TIERS[this.t]); }
  /** Something heavy just happened (a new scene, a rotation): do not judge the next moments. */
  hold(s = 1.5) { this.wait = Math.max(this.wait, s); this.buf.length = this.sum = this.late = 0; }
  frame(ms) {
    if (this.all.length < 36000) this.all.push(ms); if (this.wait > 0) { this.wait -= ms / 1000; return; } if (ms > 250) return; this.buf.push(ms); this.sum += ms; if (this.sum < 1500) return;
    const slow = this.buf.sort((x, y) => x - y)[this.buf.length * .66 | 0]; this.buf = []; this.sum = 0; this.up++; // two frames out of three were faster than this
    if (this.before) { const gain = 1 - slow / this.before; this.before = 0; if (gain < .08) { this.set(this.t - 1); this.done = true; return; } }
    this.smooth = slow < 19 ? this.smooth + 1 : 0; this.late = slow > 23 ? this.late + 1 : 0; if (this.smooth >= CALM) { this.done = false; this.good[this.t] = true; }
    if (this.done || this.t === LAST || this.late < (this.good[this.t] ? 5 : 2)) return;
    this.before = slow; this.fell[this.t] += this.up < 4 ? 2 : 1; this.set(this.t + 1); // too much right after the way up counts double
  }
  /** Behind a curtain, where nobody sees it: one step better. */
  rise() { if (this.before || !this.t || this.smooth < CALM * 3 ** Math.max(0, this.fell[this.t - 1] - 1)) return; this.smooth = this.up = 0; this.set(this.t - 1); }
  set(t) { this.t = t; this.wait = 1; this.late = 0; this.apply(t, TIERS[t]); }
  /** Middle, slow end (95 %) and share of frames longer than 1/30 s. */
  stats() { const a = [...this.all].sort((x, y) => x - y), n = a.length; return n ? { n, mid: +a[n >> 1].toFixed(1), p95: +a[n * .95 | 0].toFixed(1), slow: +(a.filter(v => v > 34).length / n).toFixed(3), tier: this.t } : null; }
}
