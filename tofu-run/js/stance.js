// ─────────────────────────────────────────────────────────────
// stance.js — how a body answers the forces on it. Takes what
// the physics (or a path) says about a rider this instant and
// moves a Figure accordingly: it leans until the push of the
// snow runs through the body, bends as far as the legs were
// pressed, plants a pole between two turns, folds into a tuck.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from './config.js';

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();

// Stand something on snow with normal n, pointing `heading` right of straight downhill.
// Returns which way is up as that thing sees it (reused from call to call).
const _up = new THREE.Vector3();
export function onSnow(group, n, heading) {
  _y.set(n.x, n.y, n.z);
  _z.set(-Math.sin(heading), 0, Math.cos(heading)); _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  group.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  return _up.set(_x.y, _y.y, _z.y);
}

export class Stance {
  constructor(fig) { this.fig = fig; this.reset(); }

  reset() {
    Object.assign(this, { lean: 0, edge: 0, tuck: 0, air: 0, grab: 0, back: 0, push: 0, phase: 0, idle: 0, wob: 0, leg: 0.70, plantT: 9, plantS: 1, was: 0, t: 0, pov: 0 });
    Object.assign(this.fig.P, { armL: [0.27, -0.33, 0.33], armR: [0.27, -0.33, 0.33], offL: null, offR: null });
  }

  // m: { speed, side, load (N), leg (m, centre of mass above the snow), edge −1…1, slip (rad), contact, brake,
  //      tuck 0…1, push 0…1, idle 0…1, grab 0…1, wobble 0…1, wedge 0…1 (a snowplough), switch 0…1 (riding
  //      backwards: one looks over the shoulder), up {x, y, z}, pov 0…1 (seen through the rider's own eyes) }
  update(dt, m) {
    const f = this.fig, P = f.P, to = (k, v, rate) => (this[k] += (v - this[k]) * damp(rate, dt)), board = f.o.board;
    this.t += dt;
    const speedN = clamp(m.speed / 32, 0, 1.2);
    // lean: along the force of the snow; off the snow it slowly straightens
    const want = m.contact ? clamp(Math.atan2(m.side, Math.max(m.load, 200)), -1.12, 1.12) : this.lean * 0.6;
    const lean = to('lean', want, m.contact ? 15 : 3), a = Math.abs(lean);
    const edge = to('edge', m.edge ?? 0, 18), turn = clamp(a / 0.9, 0, 1);
    const tuck = to('tuck', m.tuck ?? 0, 7), air = to('air', m.contact ? 0 : 1, m.contact ? 12 : 5), grab = to('grab', m.grab ?? 0, 9);
    const push = to('push', m.push ?? 0, 6), idle = to('idle', m.idle ?? 0, 4), wob = to('wob', m.wobble ?? 0, m.wobble > this.wob ? 20 : 5);
    this.phase += dt * lerp(1.0, 1.35, speedN);
    const beat = 0.5 - 0.5 * Math.cos(this.phase * 6.2832), stride = Math.sin(this.phase * 3.1416);

    // legs: as long as the physics says, shorter where the body is folded
    to('leg', clamp(0.42 + ((m.leg ?? 0.8) - 0.5) * 0.877 - 0.05 * push * beat - 0.10 * wob - (m.contact ? 0 : 0.10), 0.40, 0.805), 24);
    P.leg = lerp(this.leg, 0.43, grab * 0.9) + 0.06 * idle * (1 - tuck);
    P.lean = lean + 0.06 * push * stride + 0.22 * wob * Math.sin(this.t * 11);
    P.back = 0.10 + 0.05 * tuck;

    // skis: edged a little more than the body leans; the inner one leads
    const E = lean + 0.15 * edge * (m.contact ? 1 : 0);
    P.edgeL = E * (lean > 0 ? 1 : 0.93); P.edgeR = E * (lean > 0 ? 0.93 : 1);
    P.lead = 0.16 * Math.sin(lean); P.stance = 0.26 + 0.05 * turn + 0.05 * air;
    P.yawL = -0.20 * push - 0.14 * wob; P.yawR = 0.20 * push + 0.10 * wob;
    P.liftL = 0.07 * push * Math.max(stride, 0) + 0.05 * wob; P.liftR = 0.07 * push * Math.max(-stride, 0);
    P.pitchL = P.pitchR = 0;
    if (m.wedge) { const w = m.wedge * 0.30; P.yawL = w; P.yawR = -w; P.stance = 0.34; P.edgeL = -0.10 + 0.5 * lean; P.edgeR = 0.10 + 0.5 * lean; P.lead = 0; }

    // trunk: tips to the outside of the turn, keeps facing where the skier is going
    const slip = clamp(m.slip ?? 0, -1.5, 1.5);
    P.hip = lean * lerp(0.42, 0.25, tuck);
    P.twist = clamp(-0.24 * lean + 0.62 * slip, -1.0, 1.0) * (board ? 0.4 : 1);
    const back = to('back', m.switch ?? 0, 6);
    P.look = lerp(clamp(0.85 * slip + 0.30 * edge, -1.1, 1.1), 1.75, back); P.twist = lerp(P.twist, 0.75, back);
    P.trunk = lerp(0.46 + 0.10 * speedN + 0.55 * clamp(0.70 - this.leg, 0, 0.3) + 0.25 * push * beat, 1.30, tuck) - 0.30 * idle + 0.12 * air + 0.35 * grab + (board ? -0.06 : 0);
    P.tuck = board ? 0 : tuck; P.gaze = 0.06 * tuck - 0.05 * idle; P.up = m.up ?? null;

    // arms: ahead and out; wider in a turn, up in the air, one hand to a ski in a grab
    const flail = wob * Math.sin(this.t * 13), pov = to('pov', m.pov ?? 0, 5) * (1 - tuck);
    for (const s of [-1, 1]) {
      const A = s < 0 ? P.armL : P.armR, inner = s * lean > 0 ? turn : 0, outer = s * lean < 0 ? turn : 0;
      let x = 0.29 + 0.10 * inner + 0.07 * outer + 0.17 * air + 0.10 * pov, y = -0.30 + 0.05 * inner - 0.03 * outer + 0.17 * air + 0.02 * pov, z = 0.40 + 0.05 * outer - 0.04 * inner - 0.14 * air + 0.04 * pov;
      if (board) { x += 0.10; y += 0.02; z -= 0.10; }
      x = lerp(x, s > 0 ? 0.30 : 0.44, grab); y = lerp(y, s > 0 ? -0.62 : 0.10, grab); z = lerp(z, s > 0 ? 0.06 : -0.10, grab);
      A[0] = x - 0.05 * idle + 0.22 * wob; A[1] = y - 0.07 * idle + 0.20 * wob + 0.16 * flail * s; A[2] = z - 0.06 * idle - 0.10 * wob;
    }
    // poles: swept back by the wind; planted between two turns, and to push off
    P.pole = lerp(0.62 + 0.45 * speedN, 0.30, idle) + 0.25 * air; P.poleOut = 0.16 + 0.16 * air + 0.10 * turn;
    const now = edge > 0.12 ? 1 : edge < -0.12 ? -1 : 0;
    if (now && now !== this.was) { if (this.was && m.speed > 2 && m.speed < 17 && m.contact && tuck < 0.3) { this.plantT = 0; this.plantS = now; } this.was = now; }
    this.plantT += dt;
    const pl = this.plantT < 0.36 ? Math.sin(this.plantT / 0.36 * Math.PI) : 0, dig = push * smoothstep(0.15, 0.75, beat);
    P.plantL = Math.max(this.plantS < 0 ? pl : 0, dig); P.plantR = Math.max(this.plantS > 0 ? pl : 0, dig);
    P.wind = m.speed; P.sway = m.contact ? m.side / 78 : 0;
    f.solve(P, dt);
  }
}
