// ─────────────────────────────────────────────────────────────
// skier.js — one person on snow, as physics (no three.js).
//
// A centre of mass rides on a sprung leg above the snow; skis
// grip sideways and glide lengthways. Speed is never set by the
// game: gravity along the slope gives it, air, snow and turning
// take it. A turn is as tight as the edges can hold (v² / r),
// and the rider flies when the snow falls away faster than legs
// can follow. The numbers are in config.js, the checks that hold
// them to the real world in tools/physics-check.mjs.
// ─────────────────────────────────────────────────────────────
import { PHYS, clamp, lerp, smoothstep } from './config.js';
import { heightAt, surfaceAt } from './terrain.js';

const G = PHYS.g, STEP = 1 / 120;
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const cross = (a, b, o) => { const x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x; o.x = x; o.y = y; o.z = z; return o; };
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; a.x /= l; a.y /= l; a.z /= l; return a; };

export class Skier {
  // height and surface can be replaced by a test's own slope
  constructor({ height = heightAt, surface = surfaceAt, mass = PHYS.mass, edgeRate = PHYS.edgeRate } = {}) {
    Object.assign(this, { height, surface, mass, edgeRate, gripMul: 1 });
    this.c = v3(); this.v = v3();       // centre of mass (m), velocity (m/s)
    this.f = v3(0, 0, -1);              // the way the skis point, along the snow
    this.n = v3(0, 1, 0);               // the snow's normal below
    this.r = v3(1, 0, 0);               // right of the skis, along the snow
    this.s = { d: 0, e: 0, half: 0, groomed: 1, depth: 0, hard: 0 };
    this.place(0, 0);
  }

  // stand (or ride at `speed`) at a point, heading so far right of straight downhill
  place(x, z, speed = 0, heading = 0) {
    this.normal(x, z);
    const { n, f, v, c } = this, l = PHYS.legRest;
    f.x = Math.sin(heading); f.y = 0; f.z = -Math.cos(heading);
    const k = dot(f, n); f.x -= k * n.x; f.y -= k * n.y; f.z -= k * n.z; norm(f); cross(f, n, this.r);
    v.x = f.x * speed; v.y = f.y * speed; v.z = f.z * speed;
    c.x = x; c.z = z; c.y = this.height(x, z) + l / n.y;
    this.surface(x, z, this.s);
    Object.assign(this, {
      edge: 0, edgeV: 0,                // how far over the skis are, −1 … 1, and how fast that changes
      leg: l, load: this.mass * G * n.y, side: 0,   // leg length (m), force on the snow (N), sideways force of the edges (N, + = right)
      contact: true, sliding: false, slip: 0,       // slip: angle from where the skis point to where they go (rad, + = right)
      sink: 0,                          // how deep the skis run in soft snow (m)
      airT: 0, landing: null, launch: null,         // seconds off the snow; what the last step brought
      scrape: 0,                        // power the edges put into the snow (W): spray and sound live on it
    });
    return this;
  }

  normal(x, z) {
    const E = 0.22, h = this.height, n = this.n;
    n.x = h(x - E, z) - h(x + E, z); n.y = 2 * E; n.z = h(x, z - E) - h(x, z + E);
    return norm(n);
  }

  get speed() { return Math.hypot(this.v.x, this.v.y, this.v.z); }
  // directions right of straight downhill: of travel, and of the skis
  get heading() { const { v } = this; return Math.hypot(v.x, v.z) > 0.4 ? Math.atan2(v.x, -v.z) : this.skiHeading; }
  get skiHeading() { return Math.atan2(this.f.x, -this.f.z); }

  // o: { steer −1…1, brake 0…1 (skis thrown across), cda, leg (length wanted), pop (leg force in body weights, 0 = none),
  //      push (m/s² from skating and poling, below 0 when riding backwards), turn (rad/s, a gentle swing of the skis on top) }
  update(dt, o) {
    this.landing = this.launch = null; this.scrape = 0;
    if (dt <= 0) return;
    const k = Math.max(1, Math.ceil(dt / STEP - 1e-6)), h = dt / k;
    for (let i = 0; i < k; i++) this.step(h, o);
    this.scrape /= k;
  }

  step(dt, o) {
    const { c, v, f, r, n, mass: m } = this, P = PHYS;
    const s = this.surface(c.x, c.z, this.s);
    this.normal(c.x, c.z);
    const l = (c.y - this.height(c.x, c.z)) * n.y, sp = this.speed;
    // weight and air
    const air = 0.5 * P.rho * (o.cda ?? P.cdaStance) * sp;
    let fx = -air * v.x, fy = -m * G - air * v.y, fz = -air * v.z;
    // the body needs time to roll from one set of edges to the other
    this.edgeV += (this.edgeRate ** 2 * ((o.steer ?? 0) - this.edge) - 1.8 * this.edgeRate * this.edgeV) * dt;
    this.edge = clamp(this.edge + this.edgeV * dt, -1, 1);

    if (l < P.legMax) {
      const vn = dot(v, n), was = this.contact;
      let leg = o.pop > 0 ? o.pop * m * G : clamp(m * G * n.y + P.legK * ((o.leg ?? P.legRest) - l) - P.legC * vn, 0, P.legMaxLoad * m * G);
      if (l < P.legMin) leg += P.stopK * (P.legMin - l) + (vn < 0 ? -vn * P.stopC : 0);
      if (!was) { this.landing = { vn: Math.max(-vn, 0), drop: vn < 0 ? vn * vn / (2 * G) : 0, air: this.airT, speed: sp }; this.airT = 0; }
      this.contact = true;
      // skis stay on the snow: turn them into its plane
      let k = dot(f, n); f.x -= k * n.x; f.y -= k * n.y; f.z -= k * n.z; norm(f);
      let tx = v.x - vn * n.x, ty = v.y - vn * n.y, tz = v.z - vn * n.z;
      const spt = Math.hypot(tx, ty, tz), N = leg;
      cross(f, n, r);
      const kn = fx * n.x + fy * n.y + fz * n.z, gx = fx - kn * n.x, gy = fy - kn * n.y, gz = fz - kn * n.z;
      const soft = s.depth > 0.03 ? Math.min(s.depth / 0.25, 1) : 0;
      const grip = this.gripMul * lerp(lerp(P.gripGroomed, P.gripHard, s.hard), P.gripPowder, soft), skid = lerp(P.muSkid, P.muSkidHard, s.hard), hold = grip * N;
      // ---------- where the skis point ----------
      let turn = o.turn ?? 0;
      const brake = o.brake ?? 0;
      if (Math.abs(brake) > 0 && spt > 0.3) {
        // thrown across the direction of travel
        const want = brake * 1.5708, now = -Math.atan2((tx * r.x + ty * r.y + tz * r.z) / spt, (tx * f.x + ty * f.y + tz * f.z) / spt);
        turn = clamp((want - now) / dt, -P.pivotRate, P.pivotRate);
      } else if (N > 0) {
        const vv = Math.max(spt, 5), Fl = gx * r.x + gy * r.y + gz * r.z;
        let t = clamp(this.edge * hold / (m * vv), (-hold - Fl) / (m * vv), (hold - Fl) / (m * vv));
        // skis that have begun to slip are not turned in any further: one waits for them to bite again
        const over = spt > 3 ? -Math.sign(t) * Math.atan2(tx * r.x + ty * r.y + tz * r.z, Math.abs(tx * f.x + ty * f.y + tz * f.z)) : 0;
        if (over > 0) t *= 1 - smoothstep(0.05, 0.14, over);
        turn += t;
      }
      const ct = Math.cos(turn * dt), st = Math.sin(turn * dt);
      f.x = f.x * ct + r.x * st; f.y = f.y * ct + r.y * st; f.z = f.z * ct + r.z * st; cross(f, n, r);
      // ---------- what the snow does to them ----------
      const along = tx * f.x + ty * f.y + tz * f.z, across = tx * r.x + ty * r.y + tz * r.z;
      const need = -(m * across / dt + gx * r.x + gy * r.y + gz * r.z);      // sideways force that would stop any slipping
      this.sliding = Math.abs(need) > P.breakaway * hold;
      // like a tyre: at a few degrees of slip the edges still hold most of what they can, thrown across they only scrape
      const side = this.sliding ? Math.sign(need) * Math.min(N * lerp(0.94 * grip, skid, smoothstep(0.12, 0.45, Math.abs(Math.atan2(across, Math.abs(along))))), Math.abs(need)) : need;
      const mu = lerp(lerp(P.muGroomed, P.muHard, s.hard), P.muPowder, soft);
      const glide = mu * Math.hypot(N, side) * (Math.abs(along) > 1e-3 ? Math.sign(along) : 0);
      fx += N * n.x + side * r.x - glide * f.x; fy += N * n.y + side * r.y - glide * f.y; fz += N * n.z + side * r.z - glide * f.z;
      let lose = 0;
      if (!this.sliding) lose += lerp(P.carveDrag, P.driftDrag, smoothstep(0.55, 1, Math.abs(this.edge))) * Math.abs(side);
      if (soft > 0) {
        // soft snow: the skis sink until they plane, and push a trench of it aside
        const z = this.sink = s.depth * P.sinkShare / (1 + (spt / P.floatSpeed) ** 2);
        lose += N * z / 3.2 + 0.5 * P.powderRho * P.powderWidth * z * spt * spt;
      } else this.sink = 0;
      if (spt > 0.05) { const q = Math.min(lose, m * spt / dt) / spt; fx -= tx * q; fy -= ty * q; fz -= tz * q; }
      if (o.push) { fx += m * o.push * f.x; fy += m * o.push * f.y; fz += m * o.push * f.z; }
      this.load = N; this.side = side; this.leg = l;
      this.slip = spt > 0.6 ? Math.atan2(across, along) : 0;
      this.scrape += this.sliding ? skid * N * Math.abs(across) : lose * spt;
    } else {
      if (this.contact) { this.launch = { speed: sp, vn: dot(v, n) }; this.airT = 0; }
      this.contact = this.sliding = false;
      this.load = this.side = this.slip = this.sink = 0; this.leg = l; this.airT += dt;
    }
    v.x += fx / m * dt; v.y += fy / m * dt; v.z += fz / m * dt;
    c.x += v.x * dt; c.y += v.y * dt; c.z += v.z * dt;
  }
}
