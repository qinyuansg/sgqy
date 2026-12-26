// ─────────────────────────────────────────────────────────────
// player.js — you: fingers → body → skis. The motion itself is
// physics (skier.js) and the body follows it (stance.js); this
// file decides what a finger means, keeps score of what happens
// in the air, and lets you fall.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, PHYS, clamp, damp, lerp, smoothstep } from './config.js';
import { heightAt, courseX, courseSlope, pisteHalf, surfaceAt, knollInfo, knollNear, barrierAt, barrierKind, BARRIER, wallOf } from './terrain.js';
import { Skier } from './skier.js';
import { Figure, print } from './figure.js';
import { Stance } from './stance.js';

const PI = Math.PI, TAU = PI * 2, wrap = a => a - TAU * Math.round(a / TAU);
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const ACROSS = new THREE.Vector3(), NONE = new THREE.Quaternion(), _w = { x: 0, z: 0 };

export class Player {
  constructor(scene) {
    this.fig = new Figure({
      coat: 0xc8482c, hair: 0x5a3521, pack: 0x3a3c44,
      print: print({ base: '#33343c', label: '#e6e1d9', ink: '#c8482c', text: 'TOFU', strip: '#c9cbcf' }),
    });
    this.group = this.fig.group;
    scene.add(this.group);
    this.sk = new Skier();
    this.stance = new Stance(this.fig);
    this.up = new THREE.Vector3(0, 1, 0);
    this.foot = new THREE.Vector3();         // where the skis are
    this.upIn = { x: 0, y: 1, z: 0 };        // world up as the figure sees it
    this.o = { steer: 0, brake: 0, cda: 0, leg: 0, pop: 0, push: 0, turn: 0 };
    this.mods = { dragMul: 1, gripMul: 1, leanMul: 1 };
    this.pov = false;                         // the player looks through the rider's eyes
    this.reset();
  }

  // the outfit of the shop
  setColors(b) { this.fig.paint(b.ski, b.trim, b.coat); }

  // the middle of the goggles, in the world
  eye(out) {
    const h = this.fig.at.head;
    out.set(0, 0.075, -0.135).applyQuaternion(h.q).add(h.p).multiplyScalar(this.fig.k);
    return out.applyQuaternion(this.group.quaternion).add(this.group.position);
  }

  reset() { this.place(-6, 0, 0, 0); }

  // stand at z, `lane` metres right of the centre line
  place(z, lane, speed, heading) {
    const x = courseX(z) + lane;
    this.sk.place(x, z, speed, heading);
    Object.assign(this, {
      x, z, y: heightAt(x, z), prevX: x, prevZ: z,
      heading, speed, lean: 0,
      grounded: true, airTime: 0, airPeak: 0, airDist: 0,
      tuck: false, crouchT: 0, popT: 0, popBW: 0, braking: 0, skid: 0, skidSide: 0,
      spin: 0, spinRate: 0, held: 0, grabT: 0, grabbing: false, switch: false,
      inPowder: false, carve: 0, wobble: 0, around: [], gap: 0, stopped: false, way: 0, wayT: 0, wish: 0, beyond: false, under: false, crashed: false, fall: null, stood: speed < 1 ? 1 : 0, lvis: PHYS.legRest,
      landed: null, justLaunched: false, popped: false, fence: null,     // one-frame events for the game to read
    });
    this.up.set(this.sk.n.x, this.sk.n.y, this.sk.n.z);
    this._surface();
    this.beyond = this.e > Math.min(barrierAt(z, this.d < 0 ? -1 : 1), BARRIER.out);
    this.stance.reset();
    this.group.visible = true;
    this._pose(1 / 60, false);
  }

  // where on the mountain this is
  _surface() {
    const s = this.sk.s;
    surfaceAt(this.x, this.z, s);
    this.d = s.d; this.e = s.e; this.groomed = s.groomed > 0.5; this.depth = s.depth; this.hard = s.hard;
    this.inPowder = s.depth > (this.inPowder ? 0.03 : 0.07);
  }

  // helmet save, a catch in the net, a botched landing: still up, but slow
  stumble(keep = 0.45) {
    const v = this.sk.v; v.x *= keep; v.y *= keep; v.z *= keep;
    this.wobble = 1; this.spin = this.spinRate = this.skid = 0;
    this._square();
  }

  // turn the skis into the direction of travel (tail first if that is nearer)
  _square() {
    const { v, f, n } = this.sk, l = Math.hypot(v.x, v.y, v.z);
    if (l < 1) return;
    const s = v.x * f.x + v.y * f.y + v.z * f.z < 0 ? -1 : 1, k = v.x * n.x + v.y * n.y + v.z * n.z;
    f.x = s * (v.x - k * n.x) / l; f.y = s * (v.y - k * n.y) / l; f.z = s * (v.z - k * n.z) / l;
  }

  // just above the lip of a knoll, on its hit line?
  _atLip() {
    const k = knollInfo(knollNear(this.z)), u = -this.z - k.s;
    return u > -Math.max(8, this.speed * 0.45) && u < 5 && Math.abs(this.d - k.d0) < k.hitHalf * 1.7;
  }

  update(dt, input, boosting) {
    const k = this.sk, o = this.o;
    this.prevX = this.x; this.prevZ = this.z;
    this.landed = this.fence = null; this.justLaunched = this.popped = false;
    if (this.crashed) { this._tumble(dt); return; }

    // fingers → body
    this.lean += (clamp(input.lean, -1, 1) - this.lean) * damp(CFG.leanResponse * this.mods.leanMul, dt);
    const lean = this.lean, v = k.speed, h = k.heading, course = Math.atan(courseSlope(this.z)), crouch = !!input.crouch;
    k.gripMul = this.mods.gripMul; k.edgeRate = PHYS.edgeRate * this.mods.leanMul;

    // both hands: tuck. A quick tap hops; letting go of a tuck at a lip springs off it.
    if (crouch) this.crouchT += dt;
    else {
      if (k.contact && this.crouchT > 0.02) {
        const quick = this.crouchT < CFG.hopTap, lip = this._atLip();
        if (quick || lip) { this.popT = 0.34; this.popBW = lip ? PHYS.popMax : PHYS.popMin; }
      }
      this.crouchT = 0;
    }
    this.tuck = crouch && k.contact && this.crouchT > 0.12;
    if (this.popT > 0) { this.popT -= dt; if (!k.contact) { this.popT = 0; this.popped = true; } }
    o.pop = this.popT > 0 ? this.popBW : 0;

    // steering: the edges carve, as long as there is room on the piste to carve back; held on beyond that,
    // the skis are thrown sideways and stop. The faster, the sooner
    const held = Math.abs(lean) > 0.35 && k.contact, across = Math.sign(lean) * wrap(h - course), from = Math.min(Math.atan(CFG.skidFrom / Math.max(v, 1)), 1);
    // (back from beyond the edge of the piste one traverses instead)
    const home = -this.d * Math.sign(lean) > pisteHalf(this.z) - 6, idle = Math.abs(lean) < 0.12;
    const to = this._stepTo(dt, course, idle ? 0 : lean), blocked = this.stopped, skids = held && !home && !blocked;
    if (held && Math.sign(lean) !== this.skidSide) { this.skid = Math.max(0, this.skid - dt * 5); if (!this.skid) this.skidSide = Math.sign(lean); }
    else this.skid = clamp(this.skid + (skids && v > 0.8 && (this.skid > 0 || across > from) ? dt / 0.45 : -dt / 0.25), 0, 1);
    this.braking = smoothstep(0, 1, this.skid);
    // turned past square, scraping skis also push one sideways: as much of that as it takes to stay on the piste
    const drift = v * Math.sin(h - course) * this.skidSide, room = pisteHalf(this.z) - 1.5 - this.d * this.skidSide;
    o.brake = this.skidSide * this.braking * (1 + CFG.skidOver * clamp((drift * v / 6 - room) / 12, 0, 1));
    o.steer = (blocked ? clamp(wrap(to - h) * 1.5, -1, 1) : lean * (home ? smoothstep(1.25, 0.90, across) : 1)) * (this.tuck ? CFG.tuckGrip : 1) * (1 - this.wobble * 0.6) * smoothstep(0.5, 5, v);
    if (this.switch && k.contact && v < 2.5) this.switch = false;            // too slow to go on backwards: turn round
    // off the edges the skis swing back into the fall line by themselves; standing, one steps round
    const slip = this.switch ? wrap(k.slip - PI) : k.slip, ski = wrap(k.skiHeading + (this.switch ? PI : 0));
    o.turn = this.braking ? 0
      : Math.abs(slip) > 0.10 && v > 2 ? clamp(slip * 7, -5, 5)                             // after a skid: square again with the way one goes
      : v < 4 ? clamp((wrap(to - course) - wrap(ski - course)) * 2.2, -3.2, 3.2) * smoothstep(5, 2.5, v)     // by way of the fall line
      : idle ? wrap(to - h) * lerp(1.1, CFG.seek, smoothstep(5, 17, v)) : 0;
    const a = Math.abs(k.edge);
    o.cda = (boosting ? PHYS.cdaFlow + 0.14 * a : this.tuck ? PHYS.cdaTuck + 0.10 * a : this.braking > 0.3 || v < 4 ? PHYS.cdaUpright : PHYS.cdaStance + 0.06 * a) * this.mods.dragMul;
    o.leg = this.tuck ? PHYS.legTuck : boosting ? 0.55 : PHYS.legRest - 0.07 * a;
    const free = k.contact && !this.braking && !this.tuck && (blocked ? Math.abs(wrap(ski - to)) < 0.6 : Math.abs(ski - course) < (home ? 1.35 : 1.1));
    const until = blocked ? CFG.wallUntil : CFG.skateUntil;
    o.push = (free && v < until ? (blocked ? CFG.wallPush : CFG.skatePush) * (1 - (v / until) ** 2) : 0) + (boosting && k.contact ? CFG.flowPush * (1 - v / 60) : 0);
    if (this.switch) o.push = -o.push;                                       // backwards, the tails lead

    if (!k.contact) this._fly(dt, input);
    k.update(dt, o);

    this.x = k.c.x; this.z = k.c.z; this.speed = k.speed; this.heading = k.heading;
    this._surface();
    this._fence();
    const ground = heightAt(this.x, this.z);

    if (k.landing) {
      if (!this.grounded) this._land(k.landing);
      this.grounded = true; this.airTime = 0;
    }
    if (!k.contact) {
      this.airTime = k.airT;
      this.airPeak = Math.max(this.airPeak, k.c.y - ground - PHYS.legMax);
      this.airDist += Math.hypot(this.x - this.prevX, this.z - this.prevZ);
      // a skip over a bump is not a jump
      if (this.grounded && k.airT > 0.09) { this.grounded = false; this.justLaunched = true; this.held = Math.sign(input.lean); this.airTotal = k.airT + this._flight(); }
    } else if (this.grounded) { this.airPeak = 0; this.airDist = 0; this.spin = 0; this.spinRate = 0; this.grabT = 0; this.grabbing = false; }
    this.carve += ((k.contact ? Math.abs(k.side) / (k.mass * PHYS.g) : 0) - this.carve) * damp(14, dt);
    this.wobble = Math.max(0, this.wobble - dt / 1.1);
    this.stood += ((v < 1.5 ? 1 : 0) - this.stood) * damp(3, dt);
    this.lvis = k.contact ? k.leg : this.lvis;
    this.y = k.contact ? ground : k.c.y - this.lvis;
    this._pose(dt, boosting);
  }

  // The way to point the skis at walking pace: to the side of the finger, never uphill. Stopped by something solid
  // (holdOff) she looks round, twice a second, for the direction nearest to that in which there is room to go, rather
  // down than up, rather toward the piste than away from it, until the way she wants to go is free. Fingers that
  // change their mind do not count at once.
  _stepTo(dt, course, lean) {
    if (this.stopped && (this.wayT -= dt) <= 0) {
      const want = this.wish * 0.8;
      this.stopped = this._room(course + want) < 4 && this.speed < 6;
      this.wayT = 0.5;
      let least = 1e9, way = want;
      for (let a = -2.8; this.stopped && a < 2.85; a += 0.1) {
        const room = this._room(course + a), cost = 4 - room + (room < 1 ? 4 : 0) + 0.6 * Math.abs(a - want) + 0.25 * Math.abs(a - this.way) + 1.5 * Math.max(0, Math.abs(a) - 1.5) + (a * this.d > 0 ? 0.3 : 0);
        if (cost < least) { least = cost; way = a; }
      }
      this.way = way;
    }
    if (this.stopped) this.wish += (lean - this.wish) * damp(1.5, dt);
    else { this.wish = lean; this.way = lean * 0.8; this.wayT = 0; }
    return course + this.way;
  }
  // metres, up to 4, that she could go that way without getting too near to a fence or to anything around her
  // (out of a gap that is too narrow for her, any way is good that leads out)
  _room(heading) {
    const sx = Math.sin(heading), sz = -Math.cos(heading);
    let r = 0.2;
    for (; r < 4; r += 0.3) {
      const x = this.x + sx * r, z = this.z + sz * r;
      if (this._shut(x, z)) break;
      if (this.around.some(o => wallOf(o, x, z, _w) < Math.min(this.gap, wallOf(o, this.x, this.z, _w)) - 0.005)) break;
    }
    return Math.min(r, 4);
  }

  // how long until the skis touch down again: the flight worked out ahead against the mountain
  _flight() {
    const { c, v } = this.sk;
    for (let t = 0.05; t < 4; t += 0.05) if (c.y + v.y * t - 0.5 * PHYS.g * t * t - 0.85 < heightAt(c.x + v.x * t, c.z + v.z * t)) return t;
    return 4;
  }

  // off the snow: hold a side to spin, both to grab
  _fly(dt, input) {
    const side = Math.sign(input.lean), left = this.grounded ? 0 : this.airTotal - this.airTime;
    if (side !== this.held) this.held = 0;                 // a finger that was carving at the lip is not asking for a spin
    this.grabbing = !!input.crouch && this.airTime > 0.10;
    if (this.grabbing) this.grabT += dt;
    // nobody throws a spin off a ripple, or just before touching down
    const want = input.crouch || this.held || (Math.abs(this.spinRate) < 1 ? left < 0.62 : left < 0.12) ? 0 : side;
    const was = this.spin;
    if (want) this.spinRate += (want * CFG.spinMax - this.spinRate) * damp(CFG.spinAccel, dt);
    else if (this.grabbing) this.spinRate *= 1 - damp(0.3, dt);
    else {
      // hands off: the rotation settles onto the nearest clean half-turn
      this.spinRate *= 1 - damp(3.4, dt);
      this.spin += (Math.round(this.spin / PI) * PI - this.spin) * damp(6, dt);
    }
    // one spots the landing and helps the last bit along
    if (left < 0.28) { this.spinRate *= 1 - damp(4, dt); this.spin += (Math.round(this.spin / PI) * PI - this.spin) * damp(4, dt); }
    this.spin += this.spinRate * dt;
    _q.setFromAxisAngle(this.up, was - this.spin);
    const f = this.sk.f; _v.set(f.x, f.y, f.z).applyQuaternion(_q); f.x = _v.x; f.y = _v.y; f.z = _v.z;
  }

  // judge the landing: how far round, how square to the direction of travel, how hard
  _land(L) {
    const half = Math.round(this.spin / PI), off = Math.abs(this.spin - half * PI);
    const quality = L.drop > PHYS.dropCrash || off > CFG.landSketchy ? 'bail' : L.drop > PHYS.dropHeavy || off > CFG.landClean ? 'sketchy' : 'clean';
    this.landed = {
      impact: L.vn, drop: L.drop, air: L.air, height: this.airPeak, dist: this.airDist,
      deg: Math.abs(half) * 180, dir: Math.sign(half), grab: this.grabT, quality, wasSwitch: this.switch,
    };
    if (quality !== 'bail') { if (half & 1) this.switch = !this.switch; if (off < CFG.landClean) this._square(); }
    if (quality === 'sketchy') this.wobble = Math.max(this.wobble, 0.7);
    this.fig.bounceV -= Math.min(L.vn, 6) * 0.07;
  }

  // nets and fences beside the bends. They hold from either side, but whoever got behind one ducks through it, slowly
  _fence() {
    const side = this.d < 0 ? -1 : 1, k = this.sk, line = barrierAt(this.z, side);
    if (line === Infinity || !k.contact || this.e < 0) { this.beyond = this.e > Math.min(line, BARRIER.out); return; }
    if (this.under) {
      if (Math.abs(this.e - line) < 0.45) return;
      this.under = false; this.beyond = this.e > line;
    }
    const from = this.beyond ? -1 : 1, over = this.e - line + from * 0.45;            // > 0 outward of where one touches it
    if (over * from <= 0) return;
    const kind = barrierKind(Math.floor(-this.z / BARRIER.gap)), m = courseSlope(this.z), l = Math.hypot(1, m), nx = from * side / l, nz = from * side * m / l;
    const vn = k.v.x * nx + k.v.z * nz, back = Math.min(over * from, 0.5);
    if (this.beyond && vn < 3.5) { this.under = back < 0.3; if (this.under) return; }
    k.c.x -= nx * back; k.c.z -= nz * back; k.c.y = heightAt(k.c.x, k.c.z) + k.leg / k.n.y;
    if (vn <= 0.2) return;
    k.v.x -= nx * vn * 1.25; k.v.z -= nz * vn * 1.25;
    this.x = k.c.x; this.z = k.c.z;
    if (vn > 1.2) { this.stumble(0.5); this.fence = { kind, hit: vn }; } else { const q = 1 - 0.1 * vn; k.v.x *= q; k.v.y *= q; k.v.z *= q; }
    this.speed = k.speed;
  }
  // is there a fence between her and (x, z)?
  _shut(x, z) {
    const side = this.d < 0 ? -1 : 1, line = barrierAt(z, side), e = side * (x - courseX(z)) - pisteHalf(z);
    return line < Infinity && !this.beyond && e > line - 0.3;
  }

  // up against something solid and still standing: `gap` metres off it, and no longer going into it
  holdOff(o, gap) {
    const k = this.sk, l = wallOf(o, k.c.x, k.c.z, _w);
    if (l >= gap) return;
    this.gap = gap;
    if (!this.stopped) { this.stopped = true; this.wayT = 0; }
    k.c.x += _w.x * (gap - l); k.c.z += _w.z * (gap - l);
    if (k.contact) k.c.y = heightAt(k.c.x, k.c.z) + k.leg / k.n.y;
    const vn = -(k.v.x * _w.x + k.v.z * _w.z);
    if (vn > 0) { const back = vn + Math.min(vn * 0.1, 0.4); k.v.x += _w.x * back; k.v.z += _w.z * back; }
    if (vn > 1.2) this.stumble(0.5);
    this.x = k.c.x; this.z = k.c.z; this.speed = k.speed;
  }

  // ---------- the body ----------
  _pose(dt, boosting) {
    const k = this.sk, up = this.up, P = this.fig.P;
    // on the snow the skis lie in its plane; in the air the body tips toward the landing
    up.lerp(_v.set(k.n.x, k.n.y, k.n.z), damp(k.contact ? 26 : 2.6, dt)).normalize();
    if (!k.contact) {
      const gap = (k.c.y - k.height(k.c.x, k.c.z)) * k.n.y, soon = clamp(1 - (gap - PHYS.legMax) / Math.max(1.2, 2.2), 0, 1);
      this.lvis += (Math.min(lerp(0.70, 0.93, soon), gap) - this.lvis) * damp(9, dt);
    }
    _z.set(-k.f.x, -k.f.y, -k.f.z).addScaledVector(up, k.f.x * up.x + k.f.y * up.y + k.f.z * up.z).normalize();
    _x.crossVectors(up, _z);
    this.group.quaternion.setFromRotationMatrix(_m.makeBasis(_x, up, _z));
    this.upIn.x = _x.y; this.upIn.y = up.y; this.upIn.z = _z.y;
    // the skis run outside the body in a turn: it leans in over them
    const lean = this.stance.lean, out = Math.sin(lean) * this.lvis * 0.95;
    const foot = this.foot.set(k.c.x, k.c.y, k.c.z).addScaledVector(up, -this.lvis).addScaledVector(_x, -out);
    if (k.contact) foot.y = heightAt(foot.x, foot.z) - k.sink * 0.8 + 0.012;
    this.group.position.copy(foot);
    P.up = P.up ?? new THREE.Vector3();
    const m = this.m ??= {};
    Object.assign(m, {
      speed: this.speed, side: k.side, load: k.load, leg: k.contact ? k.leg : this.lvis, edge: k.edge, slip: this.switch ? 0 : k.slip,
      contact: k.contact, brake: this.braking, tuck: this.tuck ? 1 : boosting && k.contact ? 1 : 0, push: this.o.push > 0.6 && this.speed < CFG.skateUntil ? 1 : 0,
      idle: this.stood, grab: this.grabbing ? 1 : 0, wobble: this.wobble, up: P.up.set(this.upIn.x, this.upIn.y, this.upIn.z),
    });
    m.switch = this.switch && k.contact ? 1 : 0;
    m.pov = this.pov ? 1 : 0;
    this.stance.update(dt, m);
  }

  // waiting on the start line
  idle(dt) { this.stood = 1; this.o.push = 0; this.sk.edge = 0; this._pose(dt, false); }

  // ---------- falling ----------
  // The bindings open, the skis go their own way, the body tumbles and slides out.
  // o: what she ran into, if anything; keep: how much of the speed past it is left
  fallDown(o = null, keep = 1) {
    const { v, c } = this.sk, body = this.group.quaternion;
    if (o) {
      wallOf(o, c.x, c.z, _w);
      const vn = v.x * _w.x + v.z * _w.z;
      if (vn < 0) { v.x -= 1.15 * vn * _w.x; v.z -= 1.15 * vn * _w.z; }
      v.x *= keep; v.y *= keep; v.z *= keep;
    }
    const sp = Math.max(this.sk.speed, 3);
    this.crashed = true; this.grounded = true; this.tuck = this.grabbing = false;
    const ski = s => ({
      p: new THREE.Vector3(s * 0.13, 0.03, 0).applyQuaternion(body).add(this.group.position), q: body.clone(),
      v: new THREE.Vector3(v.x, v.y, v.z).multiplyScalar(0.8 + 0.25 * Math.random()).add(_v.set((Math.random() - 0.5) * 4 + s * 1.5, 2 + Math.random() * 2.5, (Math.random() - 0.5) * 3)),
      w: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 2, Math.random() - 0.5).normalize().multiplyScalar(7 + 7 * Math.random()),
    });
    this.fall = { t: 0, solid: o?.r ? o.all ?? [o] : [], q: body.clone(), w: Math.min(sp / 0.55, 12), L: ski(-1), R: ski(1), side: Math.random() < 0.5 ? -1 : 1 };
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.5); v.y += 1.6;
  }

  _tumble(dt) {
    const F = this.fall ?? (this.fallDown(), this.fall), { v, c } = this.sk, P = this.fig.P, g = PHYS.g;
    F.t += dt;
    const slide = (p, u, low, mu) => {
      u.y -= g * dt; p.x += u.x * dt; p.y += u.y * dt; p.z += u.z * dt;
      const h = heightAt(p.x, p.z) + low;
      if (p.y > h) return false;
      const n = this.sk.normal(p.x, p.z), vn = u.x * n.x + u.y * n.y + u.z * n.z;
      p.y = h;
      if (vn < 0) { const b = vn < -2 ? 1.28 : 1; u.x -= b * vn * n.x; u.y -= b * vn * n.y; u.z -= b * vn * n.z; }
      const s = Math.hypot(u.x, u.y, u.z), q = s > 0.01 ? Math.max(0, 1 - mu * g * dt / s) : 0; u.x *= q; u.y *= q; u.z *= q;
      return true;
    };
    // neither she nor her skis end up inside what she ran into
    const keepOut = (p, u) => {
      for (const o of F.solid) {
        const l = p.y > o.top ? 1 : wallOf(o, p.x, p.z, _w) - 0.12, vn = u.x * _w.x + u.z * _w.z;
        if (l > 0) continue;
        p.x -= _w.x * l; p.z -= _w.z * l;
        if (vn < 0) { u.x -= 1.3 * vn * _w.x; u.z -= 1.3 * vn * _w.z; }
      }
    };
    const down = slide(c, v, 0.30, 0.62); keepOut(c, v);
    const sp = Math.hypot(v.x, v.y, v.z);
    F.w += ((sp > 1.5 ? Math.min(sp / 0.6, 11) : 0) - F.w) * damp(down ? 5 : 0.8, dt);
    ACROSS.set(-v.z, 0, v.x).normalize();                                 // head over heels, the way it is going
    if (sp > 0.2) F.q.premultiply(_q.setFromAxisAngle(ACROSS, -F.w * dt));
    if (F.w < 3.5) {
      // it ends on the back, feet downhill
      const n = this.sk.n; _y.set(n.x * 0.2 - 0, n.y * 0.2 + 0.25, n.z * 0.2 + 1).normalize(); _z.set(-n.x, -n.y, -n.z).addScaledVector(_y, _y.dot(_v.set(n.x, n.y, n.z))).normalize(); _x.crossVectors(_y, _z);
      F.q.slerp(_q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)), damp(5, dt));
    }
    this.group.quaternion.copy(F.q);
    this.group.position.set(c.x, c.y, c.z).sub(_v.set(0, 0.72, 0.02).applyQuaternion(F.q));
    // skis: fly, land flat, stop on their brakes
    for (const s of ['L', 'R']) {
      const S = F[s], hit = slide(S.p, S.v, 0.02, 0.45); keepOut(S.p, S.v);
      if (hit) { S.w.multiplyScalar(1 - damp(7, dt)); const n = this.sk.n; _y.set(0, 1, 0).applyQuaternion(S.q); S.q.premultiply(_q.setFromUnitVectors(_y, _v.set(n.x, n.y, n.z).multiplyScalar(_y.y < 0 ? -1 : 1)).slerp(NONE, 1 - damp(8, dt))); }
      const w = S.w.length(); if (w > 0.05) S.q.premultiply(_q.setFromAxisAngle(_v.copy(S.w).divideScalar(w), w * dt));
      const O = P['off' + s] ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() };
      _q.copy(F.q).invert(); O.p.copy(S.p).sub(this.group.position).applyQuaternion(_q); O.q.copy(_q).multiply(S.q);
    }
    // arms and legs fly about, less and less
    const a = clamp(F.w / 10, 0, 1), t = F.t * 9;
    P.up = null; P.tuck = 0; P.lean = 0.15 * a * Math.sin(t); P.leg = 0.60 + 0.12 * a * Math.sin(t * 0.8); P.trunk = 0.55 + 0.45 * a * Math.sin(t * 0.7 + 1); P.twist = 0.5 * a * Math.sin(t * 0.9); P.look = 0.4 * a * Math.sin(t * 1.1); P.hip = 0;
    P.edgeL = P.edgeR = 0; P.stance = 0.34 + 0.12 * a; P.lead = 0.35 * a * Math.sin(t * 0.6); P.plantL = P.plantR = 0; P.gaze = 0; P.wind = sp;
    P.armL[0] = 0.34 + 0.14 * a; P.armL[1] = -0.12 + 0.34 * a * Math.sin(t * 0.9); P.armL[2] = 0.18 + 0.2 * a * Math.cos(t);
    P.armR[0] = 0.34 + 0.14 * a; P.armR[1] = -0.12 - 0.34 * a * Math.sin(t * 0.8 + 0.6); P.armR[2] = 0.18 - 0.2 * a * Math.cos(t * 1.1);
    this.fig.solve(P, dt);
    this.x = c.x; this.z = c.z; this.y = c.y - 0.30; this.speed = sp; this.carve = 0; this.foot.set(c.x, c.y - 0.3, c.z);
    if (sp > 0.4) this.heading = Math.atan2(v.x, -v.z);
    this._surface();
  }
}
