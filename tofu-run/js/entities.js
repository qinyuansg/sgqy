// ─────────────────────────────────────────────────────────────
// entities.js — what happens between the courier and everything
// else: race gates passed, brushed or missed, tofu thrown to a
// drop point, close calls, and what one had better not run into.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { clamp, lerp, PHYS } from './config.js';
import { difficulty } from './zones.js';
import { People } from './people.js';

// how near the player came to (px, pz) during this frame, squared
function swept(px, pz, player) {
  const ax = player.prevX, az = player.prevZ, dx = player.x - ax, dz = player.z - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1);
  return (ax + dx * t - px) ** 2 + (az + dz * t - pz) ** 2;
}

const SHOULDER = 0.28;                 // half a skier's width, poles aside
const REACH = 3.0;                     // a gate counts when passed this close, on the outside
const GENTLE = 4.5;                    // m/s: below this one only bumps into things

export class Entities {
  constructor(scene, world) {
    this.scene = scene; this.course = world.course;
    this.magnet = 0;                   // extra reach at the gates, from the gear shop
    this.people = new People(scene);
    this.flying = [];
    this.reset();
  }

  reset() {
    this.people.reset();
    for (const f of this.flying) this.scene.remove(f.mesh);
    this.flying.length = 0;
    this.run = { k: -1, passed: 0 };   // the set of gates being ridden, and how many of it were passed
  }

  // the carton leaves the hand and lands on the counter of the stand, the way thrown things fly
  deliverAnim(from, drop) {
    const mesh = new THREE.Mesh(this.course.parcel, this.course.parcelMat), T = clamp(from.distanceTo(drop.stand) / 15, 0.65, 1.3);
    mesh.position.copy(from); mesh.castShadow = true;
    this.scene.add(mesh);
    const v = drop.stand.clone().sub(from).divideScalar(T); v.y += 0.5 * PHYS.g * T;
    this.flying.push({ mesh, v, T, t: 0, to: drop.stand, w: 2 + Math.random() * 3 });
  }

  update(dt, player, world, cb) {
    const p = player, diff = difficulty(-p.z);
    this.people.update(dt, p, world.ctx.camera, diff);
    if (!p.crashed) { this._gates(p, cb); this._drops(p, cb); this._people(p, cb); this._obstacles(p, world, cb); }

    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      if (f.t >= f.T) { f.mesh.position.copy(f.to); f.mesh.rotation.set(0, f.mesh.rotation.y, 0); if (!f.down) { f.down = true; cb.tofuArrived?.(f.to); } if (f.t > f.T + 3) { this.scene.remove(f.mesh); this.flying.splice(i, 1); } continue; }
      f.v.y -= PHYS.g * dt; f.mesh.position.addScaledVector(f.v, dt); f.mesh.rotation.x += f.w * dt; f.mesh.rotation.y += f.w * 0.6 * dt;
    }
  }

  _gates(p, cb) {
    for (const g of this.course.gates) {
      if (g.done || p.z > g.z) continue;
      g.done = true;
      if (g.z - p.z > 12) continue;                                    // put down behind the rider
      const t = clamp((p.prevZ - g.z) / (p.prevZ - p.z || 1e-6), 0, 1), out = (lerp(p.prevX, p.x, t) - g.x) * g.off;
      const skis = out + (p.foot.x - p.x) * g.off;                      // leaning round it, the skis run further out than the body
      const over = p.y - g.y > 1.7;                                    // flew over it
      if (!over && out > -0.75 - SHOULDER && out < SHOULDER) this.course.hit(g, p.speed, -g.off);
      if (this.run.k !== g.set.k) this.run = { k: g.set.k, passed: 0 };
      if (!over && skis > -0.10 && out <= REACH + this.magnet) {
        this.run.passed += 1;
        cb.gate(g, { brushed: out < SHOULDER, tight: skis < 1.3, n: this.run.passed });
        if (g.i === g.set.n - 1 && this.run.passed === g.set.n) cb.setDone(g.set);
      } else cb.gateMissed(g, !over && skis <= -0.10 && skis > -0.75);
    }
  }

  _drops(p, cb) {
    for (const g of this.course.drops) {
      if (g.done) continue;
      const rx = p.x - g.x, rz = p.z - g.z, past = rx * g.tx + rz * g.tz;
      if (past < -0.6) continue;
      g.done = true;
      if (past > 14) continue;
      const off = Math.abs(rx * g.nx + rz * g.nz);
      g.perfect = off < 1.1;
      if (off <= g.half) cb.delivery(g); else cb.missedDrop(g);
    }
  }

  _people(p, cb) {
    for (const s of this.people.live) {
      if (s.fall || Math.abs(s.z - p.z) > 12) continue;
      if (swept(s.x, s.z, p) < 0.85 && p.y < s.y + s.h) {
        const child = s.fig.o.child;                                    // nobody runs a child over: she throws herself down beside it
        if (!child) this.people.knock(s, p.x > s.x ? -1 : 1);
        if (p.speed > GENTLE) { cb.crash(child ? 'child' : 'skier', s); return; }
        p.stumble(0.2);
      } else if (!s.passed && p.z < s.z) {
        s.passed = true;
        if (Math.abs(p.x - s.x) < 2.6 && p.speed > 13 && p.y < s.y + 2.4) cb.nearMiss('skier', s.x - p.x);
      }
    }
  }

  _obstacles(p, world, cb) {
    for (const t of world.nearTrees(p.x, p.z)) {
      const r = t.r + SHOULDER;
      if (swept(t.x, t.z, p) < r * r && p.y < t.top) { if (this._bump(p, t, r)) { cb.crash('tree', t); return; } }
      if (!t.nm && p.z < t.z && p.z > t.z - 6) {
        t.nm = true;
        if (Math.abs(p.x - t.x) < t.r + 1.9 && p.speed > 13 && p.y < t.top) cb.nearMiss('tree', t.x - p.x); else cb.passed(t.x - p.x, 1);
      }
    }
    for (const s of world.sceneryCollidables(p.z)) {
      const r = s.r + SHOULDER;
      if (swept(s.x, s.z, p) < r * r && p.y < s.top && this._bump(p, s, r)) { cb.crash(s.label, s); return; }
    }
  }

  // slow enough, one only runs up against it; true when it was not slow
  _bump(p, o, r) {
    if (p.speed > GENTLE) return true;
    const dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1, c = p.sk.c;
    c.x = o.x + dx / l * (r + 0.05); c.z = o.z + dz / l * (r + 0.05);
    p.stumble(0.2);
    return false;
  }
}
