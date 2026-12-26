// ─────────────────────────────────────────────────────────────
// camera.js — where the run is filmed from.
//
//   chase    another skier with a camera, five or six metres
//            behind: rides over the same snow, swings wide of the
//            turns, looks where the course goes
//   helmet   an action camera on the courier's helmet: a wide lens,
//            tilted down so that it sees gloves and ski tips
//   and the shots of the menu, the start, a fall, the end
//
// Everything is damped relative to the rider, not to the ground,
// so the picture does not stretch away at speed.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, clamp, damp, lerp, smoothstep } from './config.js';
import { heightAt, courseSlope, wallOf } from './terrain.js';

const _t = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = { x: 0, z: 0 };
const wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export class Eye {
  constructor(camera, motion = 1) {
    this.c = camera; this.motion = motion;
    this.wide = 1;                       // how much wider the view has to be on a tall screen
    this.helmet = false;                 // the choice of the player
    this.headAt = 0.33;                  // menu: how far down the screen the courier's head is
    this.at = new THREE.Vector3(); this.pos = new THREE.Vector3(0, 6, 14);
    this.off = new THREE.Vector3(0, 3, 6); this.look = new THREE.Vector3(0, -1, -10);   // relative to the rider
    this.head = new THREE.Vector3();
    this.fov = CFG.fovBase; this.roll = 0; this.yaw = 0; this.shake = 0; this.t = 0; this.dip = 0; this.dipV = 0; this.pitch = -0.3;
    this.room = 1;                       // the share of its distance to the rider that is free of houses
  }

  // a tall screen sees very little to the sides: widen the view to make up for it
  resize(w, h) {
    this.c.aspect = w / h; this.tall = h > w;
    this.wide = this.tall ? 1 + (h / w - 1) * 0.5 : 1;
    this.c.updateProjectionMatrix();
  }

  // menu: how much of the screen's height the courier takes up
  get menuSize() { return 1.74 / 5.4 / (2 * Math.tan(23 * Math.PI / 180) * this.wide); }

  // the place behind the rider, straight away (after a restart)
  reset(p) {
    this.yaw = p.heading; this.roll = 0; this.shake = 0; this.dip = this.dipV = 0; this.room = 1; this.fov = CFG.fovBase; this.fresh = true;
    this._chase(1, p, false);
    this.pos.set(p.x, p.y, p.z).add(this.off); this.at.set(p.x, p.y, p.z).add(this.look);
  }

  get inHead() { return this.helmet && (this.mode === 'run' || this.mode === 'countdown' && this.k > 0.97); }

  jolt(k) { this.shake = Math.max(this.shake, k); }
  // a hard landing goes through the camera operator's knees too
  bump(v) { this.dipV -= clamp(v, 0, 7) * 0.32; }

  _chase(dt, p, flow) {
    const v = clamp(p.speed / 34, 0, 1.15), course = Math.atan(courseSlope(p.z - 6)), tall = this.tall;
    // it follows the rider's line, but not every swing of it
    this.yaw += wrap(course * 0.42 + p.heading * 0.58 - this.yaw) * damp(3.2, dt);
    const sx = Math.sin(this.yaw), cz = -Math.cos(this.yaw), rx = -cz, rz = sx;
    const air = p.grounded ? 0 : clamp(p.airTime * 1.5, 0, 1), dist = ((tall ? 4.4 : 4.1) + v * 0.8 + (flow ? 0.4 : 0) + air * 1.2), wide = clamp(-p.lean * 0.9 * v, -0.9, 0.9);
    const x = p.x - sx * dist + rx * wide, z = p.z - cz * dist + rz * wide, lift = p.grounded ? 0 : Math.max(0, p.y - heightAt(p.x, p.z));
    const up = (tall ? 2.35 : 1.72) + v * 0.22 - (p.tuck || flow ? 0.25 : 0) + lift * 0.72;
    _t.set(x - p.x, Math.max(heightAt(x, z) + up, heightAt(x + sx * 1.5, z + cz * 1.5) + 1.2) - p.y, z - p.z);
    if (this.fresh) this.off.copy(_t); else { const h = damp(5.5, dt); this.off.x += (_t.x - this.off.x) * h; this.off.z += (_t.z - this.off.z) * h; this.off.y += (_t.y - this.off.y) * damp(7, dt); }
    const ahead = tall ? 13 : 11, ax = p.x + sx * ahead, az = p.z + cz * ahead;
    _u.set(ax - p.x, heightAt(ax, az) + 0.9 + lift * 0.45 - p.y, az - p.z);
    if (this.fresh) { this.look.copy(_u); this.fresh = false; } else this.look.lerp(_u, damp(6, dt));
  }

  // a house in the way: come closer to the rider rather than film from inside a wall
  _free(dt, p, solid) {
    const c = this.c.position, at = (o, k) => wallOf(o, lerp(p.x, c.x, k), lerp(p.z, c.z, k), _w) < 0.25;
    const by = o => (o.w || o.r > 0.9) && c.y < o.top && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 8;
    let free = 1;
    for (const o of solid) {
      if (!by(o)) continue;
      let lo = 0, hi = 0;
      while (hi < free && !at(o, hi = Math.min(hi + 0.1, free))) lo = hi;
      if (lo === hi) continue;
      for (let i = 0; i < 6; i++) { const k = (lo + hi) / 2; if (at(o, k)) hi = k; else lo = k; }
      free = lo;
    }
    this.room = Math.min(free, this.room + (1 - this.room) * damp(2.5, dt));
    const k = Math.max(this.room, 0.25);
    if (k > 0.999) return;
    c.x = lerp(p.x, c.x, k); c.z = lerp(p.z, c.z, k);
    // with her back to the wall there is no room behind her at all: then beside her
    if (free < k) for (const o of solid) if (by(o)) { const l = wallOf(o, c.x, c.z, _w); if (l < 0.25) { c.x += _w.x * (0.25 - l); c.z += _w.z * (0.25 - l); } }
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 1.7) + (1 - k) * 0.8;
  }

  _helmet(dt, p) {
    // where the eyes are, and where a skier looks: along the way the skis go, a little toward the next bend
    p.eye(this.head);
    const course = Math.atan(courseSlope(p.z - 14)), h = p.braking > 0.4 ? lerp(p.heading, course, 0.5) : p.heading * 0.75 + course * 0.25;
    this.yaw += wrap(h - this.yaw) * damp(7, dt);
    const sx = Math.sin(this.yaw), cz = -Math.cos(this.yaw), far = 16, fall = (heightAt(p.x + sx * far, p.z + cz * far) + 0.7 - this.head.y) / far;
    this.pitch += (clamp(fall, -0.75, 0.1) - (this.tall ? 0.20 : 0.36) - this.pitch) * damp(4, dt);
  }

  // mode: 'menu' | 'countdown' | 'run' | 'fall' | 'caught'; k: how far through it we are (0 … 1);
  // m: { flow, other: where Rook is, solid: what stands around (terrain.js, wallOf) }
  update(dt, mode, p, k = 0, m = {}) {
    const c = this.c;
    if (mode !== this.mode) { this.since = 0; this.mode = mode; }
    this.since += dt; this.t += dt; this.k = k;
    let fov = CFG.fovBase, roll = 0;
    const v = clamp(p.speed / 34, 0, 1.15);

    if (mode === 'menu') {
      // slowly round behind the courier: the twin peaks beyond her, the light from the left
      const a = -0.10 + 0.34 * Math.sin(this.t * 0.11), r = this.tall ? 5.4 : 4.1;
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, sx = -Math.sin(a), cz = -Math.cos(a);
      this.pos.set(x, Math.max(heightAt(x, z) + 0.95, p.y + 1.42 + 0.12 * Math.sin(this.t * 0.17)), z);
      // she stands in the free part of the screen, her head right below the title (headAt: share of the height)
      fov = 46;
      const T = Math.tan(fov * Math.PI / 360) * this.wide, up = Math.atan2(p.y + 1.74 - this.pos.y, r) - Math.atan((1 - 2 * this.headAt) * T);
      this.at.set(sx, Math.tan(up), cz).multiplyScalar(8).add(this.pos);
      this.fov = this.since < 0.1 ? fov : this.fov;
    } else if (mode === 'countdown') {
      this._chase(dt, p, false);
      // from in front of her, round the side, to the place behind her
      const e = smoothstep(0, 1, k), a1 = Math.atan2(this.off.x, this.off.z), r1 = Math.hypot(this.off.x, this.off.z);
      const a = a1 - 2.5 * (1 - e), r = lerp(this.tall ? 4.4 : 3.6, r1, e), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      this.pos.set(x, Math.max(lerp(p.y + 1.15, p.y + this.off.y, e), heightAt(x, z) + 0.8), z);
      // it looks past her down the piste only when it has nearly arrived: on a narrow screen she would slip out of the picture
      this.at.set(p.x, p.y + 1.05, p.z).lerp(_u.set(p.x, p.y, p.z).add(this.look), 0.024 / (1.024 - e) * smoothstep(0, 0.3, e));
      fov = lerp(44, CFG.fovBase, e); this.fov = fov;
    } else if (mode === 'fall') {
      // it keeps rolling where it is, turns after the fall, and drifts closer
      const d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z), near = this.tall ? 6 : 5;
      _t.set(p.x + (this.pos.x - p.x) / d * near, 0, p.z + (this.pos.z - p.z) / d * near); _t.y = heightAt(_t.x, _t.z) + 1.9;
      this.pos.lerp(_t, damp(d > 11 ? 3.4 : 0.9, dt));
      this.pos.y = Math.max(this.pos.y, heightAt(this.pos.x, this.pos.z) + 0.7);
      this.at.lerp(_t.set(p.x, p.y + 0.5, p.z), damp(9, dt)); fov = 50;
    } else if (mode === 'caught') {
      this._chase(dt, p, false);
      this.pos.lerp(_t.set(p.x, p.y, p.z).add(this.off), damp(4, dt));
      this.at.lerp(m.other ? _t.copy(m.other).setY(m.other.y + 1.0).lerp(_u.set(p.x, p.y + 1, p.z), 0.35) : _u.set(p.x, p.y + 1, p.z), damp(3.5, dt)); fov = 52;
    } else {
      this._chase(dt, p, m.flow);
      this.pos.set(p.x, p.y, p.z).add(this.off); this.at.set(p.x, p.y, p.z).add(this.look);
      fov = CFG.fovBase + (v * 9 + (m.flow ? 6 : 0) + (p.tuck ? 2 : 0)) * (0.4 + 0.6 * this.motion);
      roll = -p.lean * 0.05 * v;
      if (p.inPowder && p.grounded && p.speed > 8) this.jolt(0.05);
    }

    const inHead = this.inHead;
    if (this.helmet && (mode === 'run' || mode === 'countdown')) this._helmet(dt, p);
    if (inHead) {
      const cp = Math.hypot(1, this.pitch);
      this.pos.copy(this.head); this.pos.x -= Math.sin(this.yaw) * 0.16; this.pos.z += Math.cos(this.yaw) * 0.16; this.pos.y += 0.06;
      this.at.set(Math.sin(this.yaw) / cp, this.pitch / cp, -Math.cos(this.yaw) / cp).multiplyScalar(20).add(this.pos);
      fov = (this.tall ? 86 : 94) + (v * 5 + (m.flow ? 4 : 0)) * this.motion;
      roll = -p.stance.lean * 0.34 * (0.35 + 0.65 * this.motion);
    }
    this.fov += (fov - this.fov) * (mode === 'countdown' ? 1 : inHead && this.since < 0.1 ? 1 : damp(4, dt));
    this.roll += (roll - this.roll) * damp(9, dt);

    // the operator's hands and knees
    this.dipV += (-this.dip * 130 - this.dipV * 15) * Math.min(dt, 0.03); this.dip += this.dipV * Math.min(dt, 0.03);
    c.position.copy(this.pos); c.position.y += this.dip * (inHead ? 0.4 : 1) * this.motion;
    const t = this.t, hand = (inHead ? 0.35 : 1) * this.motion * (mode === 'run' ? 0.25 + v : 0.12);
    c.position.x += (Math.sin(t * 5.3) + Math.sin(t * 8.9 + 1)) * 0.006 * hand; c.position.y += (Math.sin(t * 6.7 + 2) + Math.sin(t * 11.3)) * 0.007 * hand;
    if (this.shake > 0.002) {
      const s = this.shake * 0.10 * this.motion;
      c.position.x += Math.sin(t * 71) * s; c.position.y += Math.sin(t * 83 + 1) * s; this.roll += Math.sin(t * 61) * s * 0.06;
      this.shake *= 1 - damp(6, dt);
    }
    if (m.solid && !inHead) this._free(dt, p, m.solid);
    c.up.set(0, 1, 0); c.lookAt(this.at);
    if (this.roll) c.quaternion.multiply(_q.setFromAxisAngle(_t.set(0, 0, 1), this.roll));
    c.fov = this.wide === 1 ? this.fov : 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * this.wide) * 180 / Math.PI;
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
