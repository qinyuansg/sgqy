'use strict';
/**
 * Even steps. The screen shows its pictures at equal intervals, but the clock a script reads at the start of each one wobbles
 * by a millisecond or two, and a camera that turns by that clock trembles. So the time between two pictures is taken as a whole
 * number of beats of the screen, whose length is learnt on the way (60, 90, 120 in a second, whatever the phone has); what the
 * real clock says more or less is worked off in portions nobody sees. A picture that really came late is counted as it was.
 */
function Pace() { this.beat = 1 / 60; this.err = 0; this.odd = 0; this.mean = 0; this.good = 0; }

Pace.prototype.step = function (dt) {
  var n, want, fix;
  if (!(dt > 0.003 && dt < 0.07)) { this.err = 0; return dt; }
  n = Math.max(1, Math.round(dt / this.beat)); want = n * this.beat;
  if (n > 4 || Math.abs(dt - want) > this.beat * 0.45) {
    // not in time. If it stays so, the screen has another beat than thought
    this.mean += dt;
    if (++this.odd > 15) { this.beat = Math.min(1 / 30, Math.max(1 / 144, this.mean / this.odd)); this.odd = this.mean = 0; }
    return dt;
  }
  if (this.odd && ++this.good > 6) this.odd = this.mean = this.good = 0;
  this.beat += (dt / n - this.beat) * 0.03;
  this.err += dt - want;
  fix = Math.max(-0.0005, Math.min(0.0005, this.err * 0.12)); this.err -= fix;
  return want + fix;
};

module.exports = Pace;
