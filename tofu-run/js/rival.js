// ─────────────────────────────────────────────────────────────
// rival.js — Rook of REDLINE Logistics, a snowboarder in black.
// He rides the line you have just ridden, `gap` metres behind,
// a little faster with every zone, and pulls out beside you when
// he gets close. If he reaches you, he has your tofu.
// ─────────────────────────────────────────────────────────────
import { CFG, PHYS, clamp, damp, lerp, smoothstep } from './config.js';
import { heightAt, normalAt, courseX, courseSlope } from './terrain.js';
import { Figure, print } from './figure.js';
import { Stance, onSnow } from './stance.js';

export class Rival {
  constructor(scene) {
    this.fig = new Figure({
      man: true, board: true, poles: false, coat: 0x242429, legs: 0x303238, helmet: 0x18191b, band: 0xc0143c, gaiter: 0x1e2023,
      lens: 0xaeb6bf, ski: 0x17181a, trim: 0xc0143c, base: 0xc0143c, pack: 0xc0143c,
      print: print({ base: '#a81235', label: '#a81235', ink: '#edebe6', text: 'REDLINE', strip: '#c9cbcf' }),
    });
    this.group = this.fig.group;
    this.stance = new Stance(this.fig);
    this.n = { x: 0, y: 1, z: 0 }; this.m = {};
    scene.add(this.group);
    this.trail = [];                  // your line: { s, x, lift }, s metres down the hill
    this.reset();
  }

  reset() {
    Object.assign(this, { gap: CFG.rivalStartGap, pace: 1, surgeT: 26, surging: 0, time: 0, caught: false, peek: 0, heading: 0, side: 0, speed: 0, yours: 22, side0: 1, fresh: true });
    this.trail.length = 0;
    this.stance.reset();
    // he waits above the start, on the crest
    this.place(-CFG.rivalStartGap, courseX(CFG.rivalStartGap), 0, 0);
  }

  record(player) {
    const t = this.trail, s = -player.z;
    if (t.length && s < t[t.length - 1].s + 0.8) return;
    t.push({ s, x: player.x, lift: player.grounded ? 0 : Math.max(0, player.y - heightAt(player.x, player.z)) });
    while (t.length > 2 && t[1].s < s - 140) t.shift();
  }

  // your line at s: x and height above the snow; ahead of you, straight on down the piste
  _at(s, out) {
    const t = this.trail;
    out.x = courseX(-s); out.lift = 0;
    if (!t.length) return out;
    if (s <= t[0].s) { const k = smoothstep(-30, 0, s - t[0].s); out.x = lerp(out.x, t[0].x, k); return out; }
    let a = 0, b = t.length - 1;
    if (s >= t[b].s) { out.x += t[b].x - courseX(-t[b].s); return out; }
    while (b - a > 1) { const m = (a + b) >> 1; if (t[m].s <= s) a = m; else b = m; }
    const k = (s - t[a].s) / Math.max(t[b].s - t[a].s, 1e-4);
    out.x = lerp(t[a].x, t[b].x, k); out.lift = lerp(t[a].lift, t[b].lift, k);
    return out;
  }

  place(s, x, lift, dt) {
    const z = -s;
    normalAt(x, z, this.n);
    const up = onSnow(this.group, this.n, this.heading), y = heightAt(x, z), m = this.m;
    this.x = x; this.z = z;
    this.group.position.set(x, y + lift + 0.012, z);
    Object.assign(m, {
      speed: this.speed, side: this.side, load: PHYS.mass * PHYS.g, leg: 0.80 - 0.08 * clamp(Math.abs(this.side) / 800, 0, 1), edge: clamp(this.side / 620, -1, 1),
      contact: lift < 0.05, up, idle: this.speed < 1 ? 1 : 0, tuck: 0, grab: lift > 0.6 ? 1 : 0,
    });
    this.stance.update(dt || 1 / 60, m);
  }

  update(dt, player, boosting, events) {
    this.time += dt;
    this.record(player);

    // every half minute or so he puts in a burst
    this.surgeT -= dt;
    if (this.surgeT <= 0 && this.surging <= 0 && this.gap < 80 && !this.caught) {
      this.surging = 5; this.surgeT = 30 + Math.random() * 12;
      events.onSurge?.();
    }
    if (this.surging > 0) this.surging -= dt;

    // He rides about as fast as you have been riding lately, pulled toward a pace of his own that
    // rises with every zone. Dawdle or skid about and he closes in; ride well and he hangs back.
    // While you fly down in a racing tuck he falls behind, in a burst of his own he comes on.
    this.yours += (clamp(player.speed, 12, 36) - this.yours) * damp(0.12, dt);
    let v = lerp(CFG.rivalSpeed + (this.pace - 1) * 30, this.yours, 0.7) + (this.gap - 45) * 0.06 + Math.min(this.gap - 26, 0) * 0.10 / this.pace ** 2;
    if (this.surging > 0) v += 2 + (this.pace - 1) * 8;
    if (boosting) v -= 3;
    v *= clamp(this.time / 12, 0.1, 1);                      // he has to get going too
    let closing = player.speed * Math.cos(player.heading) - v;
    if (this.caught) closing = Math.min(player.speed - 25, -7);      // off he goes with the box
    else if (closing < -4) closing = -4;                             // he never dive-bombs you
    this.gap = clamp(this.gap + closing * dt, this.caught ? -90 : 0, 110);
    if (this.gap <= CFG.rivalCatch && !this.caught && !player.crashed) { this.caught = true; events.onCatch?.(); }

    // on your line; close up he pulls out of it to one side, where you can see him
    const s = -player.z - this.gap, A = this._at(s, _a), side = player.d > 0 ? -1 : 1;
    if (!this.caught) this.side0 = side;
    this.peek += (clamp((20 - this.gap) / 14, 0, 1) * (this.caught ? 1.7 : 3.2) * this.side0 - this.peek) * damp(1.6, dt);
    const B = this._at(s + 2.4, _b), C = this._at(s - 2.4, _c), h1 = Math.atan2(B.x - A.x, 2.4), h0 = Math.atan2(A.x - C.x, 2.4);
    const px = this.x ?? A.x, x = A.x + this.peek + 0.35 * Math.sin(this.time * 1.9);
    this.speed = Math.max(0, lerp(this.speed, player.speed - closing, damp(4, dt)));
    this.heading += ((h0 + h1) / 2 - this.heading) * damp(9, dt);
    this.side += (clamp(PHYS.mass * this.speed ** 2 * (h1 - h0) / 2.4 + 260 * Math.sin(this.time * 1.9 + 3.1), -950, 950) - this.side) * damp(7, dt);
    this.place(s, this.fresh ? x : px + (x - px) * damp(10, dt), A.lift, dt);
    this.fresh = false;
  }

  // standing at the start, or skidding up to where you fell
  idle(dt) { this.speed = 0; this.side = 0; this.place(-this.z, this.x, 0, dt); }
}
const _a = {}, _b = {}, _c = {};
