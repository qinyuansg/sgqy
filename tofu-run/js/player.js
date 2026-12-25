// ─────────────────────────────────────────────────────────────
// Player — momentum carve physics, tuck + ollie, air spins and
// grabs, rail grinds, landing judgement, procedural rider mesh
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, clamp, damp } from './config.js';
import { heightAt, slopeAlong, SLOPE_ANGLE } from './world.js';

const PI = Math.PI, TAU = PI * 2;

export function shadowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(20,30,60,0.55)');
  grad.addColorStop(1, 'rgba(20,30,60,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

// a soft blob that lies on the fall line (the hill is never flat)
export function blobShadow(tex, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  m.rotation.x = -(PI / 2 + SLOPE_ANGLE);
  m.renderOrder = -1;
  return m;
}

export function buildRider(c = {}) {
  const col = { suit: 0x1b2330, accent: 0x59e6ff, board: 0x0e1420, top: 0x59e6ff, tofu: true, ...c };
  const g = new THREE.Group();
  const mats = {
    suit: new THREE.MeshLambertMaterial({ color: col.suit }),
    pants: new THREE.MeshLambertMaterial({ color: 0x14181f }),
    accent: new THREE.MeshBasicMaterial({ color: col.accent }),
    board: new THREE.MeshLambertMaterial({ color: col.board }),
    top: new THREE.MeshBasicMaterial({ color: col.top }),
    shell: new THREE.MeshLambertMaterial({ color: 0xe8ecf2 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x0c0f14 }),
  };

  // board — a pill-shaped deck with rounded nose and tail, pointing along -z
  const boardG = new THREE.Group();
  const pill = new THREE.CapsuleGeometry(0.155, 1.3, 4, 14);
  const deck = new THREE.Mesh(pill, mats.board);
  deck.rotation.x = PI / 2; deck.scale.set(1, 1, 0.15); deck.position.y = 0.07;
  const sheet = new THREE.Mesh(pill, mats.top);
  sheet.rotation.x = PI / 2; sheet.scale.set(0.62, 0.9, 0.05); sheet.position.y = 0.097;
  boardG.add(deck, sheet);
  for (const zs of [-0.29, 0.29]) {
    const bind = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.07, 0.2), mats.dark);
    bind.position.set(0, 0.125, zs);
    boardG.add(bind);
  }
  g.add(boardG);

  // rider rig — stands sideways on the board, chest to the toe edge
  const rig = new THREE.Group();
  rig.position.y = 0.12;
  rig.rotation.y = -PI / 2 * 0.78;

  const legGeo = new THREE.CapsuleGeometry(0.085, 0.42, 3, 8);
  const legL = new THREE.Mesh(legGeo, mats.pants);
  legL.position.set(-0.26, 0.36, 0); legL.rotation.z = 0.18;
  const legR = new THREE.Mesh(legGeo, mats.pants);
  legR.position.set(0.26, 0.36, 0); legR.rotation.z = -0.18;
  rig.add(legL, legR);

  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.18, 3, 10), mats.pants);
  hips.position.y = 0.66; hips.rotation.z = PI / 2;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.4, 4, 10), mats.suit);
  torso.position.y = 1.0;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), mats.accent);
  band.position.y = 1.05;
  rig.add(hips, torso, band);

  // arms hang from shoulder pivots so they can be posed
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.4, 3, 8);
  const arm = sx => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.22, 1.22, 0);
    const mesh = new THREE.Mesh(armGeo, mats.suit);
    mesh.position.y = -0.26;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mats.dark);
    glove.position.y = -0.52;
    pivot.add(mesh, glove);
    rig.add(pivot);
    return pivot;
  };
  const armL = arm(-1), armR = arm(1);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), mats.shell);
  head.position.y = 1.44;
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, TAU, 0.95, 0.6), mats.accent);
  visor.position.set(0, 1.45, -0.025);
  visor.rotation.x = -0.2;
  rig.add(head, visor);

  let tofuBox = null;
  if (col.tofu) {
    // the delivery box on the rider's back
    tofuBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.24),
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x445566, emissiveIntensity: 0.35 }));
    tofuBox.position.set(0, 1.07, 0.25);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.3), mats.accent);
    strap.position.set(0, 1.07, 0.25);
    rig.add(tofuBox, strap);
  }

  g.add(rig);
  return { group: g, boardG, rig, armL, armR, mats, tofuBox };
}

export class Player {
  constructor(scene) {
    this.scene = scene;
    Object.assign(this, buildRider({}));
    scene.add(this.group);
    this.shadow = blobShadow(shadowTexture(), 2.3);
    scene.add(this.shadow);
    this.mods = { dragMul: 1, turnMul: 1, leanMul: 1 };
    this.reset();
  }

  setColors(c) {
    this.mats.suit.color.set(c.suit);
    this.mats.board.color.set(c.board);
    // glowing trim is pushed bright so the bloom catches it
    this.mats.accent.color.set(c.accent).multiplyScalar(1.5);
    this.mats.top.color.set(c.top).multiplyScalar(1.7);
  }

  reset() {
    this.x = 0; this.z = -6;
    this.y = heightAt(0, -6);
    this.prevX = this.x; this.prevZ = this.z;
    this.prevGroundY = this.y;
    this.heading = 0;       // 0 = straight downhill (-z)
    this.speed = 0;
    this.vy = 0;
    this.lean = 0;
    this.grounded = true;
    this.inPowder = false;
    this.airTime = 0;
    this.airPeak = 0;
    this.carveIntensity = 0;
    this.crashed = false;
    // tuck / ollie
    this.crouchT = 0;
    this.tuck = false;
    this.crouch = 0;        // smoothed pose amount
    // air tricks
    this.spin = 0;          // radians turned in this air
    this.spinRate = 0;
    this.grabT = 0;
    this.grabbing = false;
    this.switch = false;    // riding tail-first after an odd half-spin
    this.visYaw = 0;
    // rails
    this.rail = null;
    this.grindDist = 0;
    this.slide = false;
    // one-frame events for the game to read
    this.landed = null;
    this.justLaunched = false;
    this.ollied = false;
    this.grindEnded = null;
    this.group.visible = true;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(0, 0, 0);
    this.rig.position.y = 0.12;
    this.rig.scale.y = 1;
    this.rig.rotation.set(0, -PI / 2 * 0.78, 0);
    this.boardG.rotation.set(0, 0, 0);
  }

  startGrind(rail) {
    this.rail = rail;
    this.grindDist = 0;
    this.grounded = false;
    this.spin = 0; this.spinRate = 0; this.grabT = 0;
  }

  // helmet save: stay up, lose most of the speed
  stumble() {
    this.speed *= 0.4;
    this.spin = 0; this.spinRate = 0; this.rail = null;
    this.heading *= 0.3;
  }

  _pop(extra) {
    this.vy += extra;
    this.grounded = false;
    this.airTime = 0; this.airPeak = 0;
    this.justLaunched = true;
    this.ollied = true;
  }

  update(dt, input, boosting) {
    const p = this;
    p.prevX = p.x; p.prevZ = p.z;
    p.landed = null;
    p.justLaunched = false;
    p.ollied = false;
    p.grindEnded = null;

    const crouchIn = input.crouch && !p.crashed;
    const charge = clamp(p.crouchT / CFG.ollieMaxT, 0, 1);
    const release = !crouchIn && p.crouchT >= CFG.ollieMin;

    if (p.rail && !p.crashed) {
      // locked onto a rail: it carries you straight, you choose when to hop off
      p.lean += (clamp(input.lean, -1, 1) - p.lean) * damp(CFG.leanResponse, dt);
      p.heading *= 1 - damp(10, dt);
      p.x += (p.rail.x - p.x) * damp(14, dt);
      p.speed = Math.max(9, p.speed + (CFG.accel * 0.6 - CFG.drag * p.speed * p.speed) * dt);
      p.z -= p.speed * dt;
      p.grindDist += p.speed * dt;
      p.slide = Math.abs(p.lean) > 0.5;
      p.carveIntensity = 0; p.inPowder = false; p.tuck = false;
      const ry = p.rail.yAt(p.z);
      p.vy = (ry - p.y) / Math.max(dt, 1e-4);
      p.y = ry;
      if (p.z < p.rail.z1 || (release && p.grounded === false)) {
        p.grindEnded = { dist: p.grindDist, slide: p.slide };
        p.rail = null;
        p.vy += release ? CFG.ollieBase + charge * CFG.ollieCharge : 2.4;
        p.airTime = 0; p.airPeak = 0;
        p.ollied = release;
      }
      p.crouchT = crouchIn ? p.crouchT + dt : 0;
      this._pose(dt, boosting);
      return;
    }

    if (!p.crashed) {
      // lean has momentum: follows input, never instant
      p.lean += (clamp(input.lean, -1, 1) - p.lean) * damp(CFG.leanResponse * p.mods.leanMul, dt);

      if (p.grounded) {
        p.tuck = crouchIn && p.crouchT > 0.15;
        const speedFac = p.speed / (p.speed + 9);
        const turnRate = p.lean * CFG.turnRate * p.mods.turnMul * speedFac * (p.tuck ? CFG.tuckTurn : 1);
        p.heading += turnRate * dt;
        // soft clamp — you can traverse but never ride back uphill
        p.heading = clamp(p.heading, -CFG.maxHeading, CFG.maxHeading);
        // at crawl speed, gravity re-orients the board downhill
        if (p.speed < 4) p.heading *= 1 - damp(1.6, dt) * ((4 - p.speed) / 4);

        p.inPowder = Math.abs(p.x) > CFG.pisteHalf + 0.5;
        p.carveIntensity = clamp(Math.abs(turnRate) * (p.speed / 30), 0, 2);

        let a = CFG.accel * Math.cos(p.heading);
        const dragMul = (boosting ? CFG.boostDragMul : 1) * (p.tuck ? CFG.tuckDrag : 1) * p.mods.dragMul;
        a -= CFG.drag * dragMul * p.speed * p.speed;
        a -= CFG.carveScrub * Math.abs(turnRate) * p.speed * 0.32;
        if (p.inPowder) {
          const depth = clamp((Math.abs(p.x) - CFG.pisteHalf) / (CFG.powderEdge - CFG.pisteHalf), 0, 1.4);
          a -= CFG.powderDrag * (0.4 + depth) * p.speed;
        }
        if (boosting) a += CFG.boostThrust;
        p.speed = Math.max(0.5, p.speed + a * dt);

        // let go of the crouch and the board pops
        if (release) p._pop(CFG.ollieBase + charge * CFG.ollieCharge);
      } else {
        p.airTime += dt;
        p.carveIntensity = 0;
        p.tuck = false;
        // airborne: momentum preserved, tiny air drag
        p.speed = Math.max(0, p.speed - 0.02 * p.speed * dt);

        // hold a side to spin, hold both to grab (the spin keeps turning under a grab)
        p.grabbing = crouchIn && p.airTime > 0.12;
        if (p.grabbing) p.grabT += dt;
        // the first instant off the snow is still a carve, not a spin
        const want = input.crouch || p.airTime < 0.14 ? 0 : clamp(input.lean, -1, 1);
        if (want !== 0) {
          p.spinRate += (-want * CFG.spinMax - p.spinRate) * damp(CFG.spinAccel, dt);
        } else if (p.grabbing) {
          p.spinRate *= 1 - damp(0.3, dt);
        } else {
          // hands off: the rotation settles onto the nearest clean half-turn
          p.spinRate *= 1 - damp(3.4, dt);
          const near = Math.round(p.spin / PI) * PI;
          p.spin += (near - p.spin) * damp(5.5, dt);
        }
        p.spin += p.spinRate * dt;
      }
      p.crouchT = crouchIn ? p.crouchT + dt : 0;

      const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
      p.x += fx * p.speed * dt;
      p.z += fz * p.speed * dt;
    } else {
      // crashed: tumble to a stop
      p.speed = Math.max(0, p.speed - 22 * dt);
      const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
      p.x += fx * p.speed * dt;
      p.z += fz * p.speed * dt;
      p.carveIntensity = 0;
      p.tuck = false; p.rail = null;
    }

    // vertical
    const g = heightAt(p.x, p.z);
    p.vy -= CFG.gravity * dt;
    const predY = p.y + p.vy * dt;
    if (p.grounded) {
      if (predY <= g + 0.35) {
        p.y = g;
        p.vy = (g - p.prevGroundY) / Math.max(dt, 1e-4);
        p.prevGroundY = g;
      } else {
        p.grounded = false;
        p.airTime = 0; p.airPeak = 0;
        p.justLaunched = p.vy > 1.5;
        p.y = predY;
      }
    } else {
      p.y = predY;
      p.airPeak = Math.max(p.airPeak, p.y - g);
      if (p.y <= g) {
        p.y = g;
        // How hard it lands is the speed of the rider *into the slope*: coming
        // down onto a steep landing is smooth, coming down onto the flat is not.
        // Carrying on at the slope's own rate keeps the board on the snow at
        // any frame rate.
        const vGround = (g - heightAt(p.prevX, p.prevZ)) / Math.max(dt, 1e-4);
        const impact = vGround - p.vy - 2.5;
        p.grounded = true;
        p.vy = vGround;
        p.prevGroundY = g;
        if (!p.crashed) this._land(impact);
      }
    }

    this._pose(dt, boosting);
  }

  // judge the landing: how far round, how square to the fall line
  _land(impact) {
    const p = this;
    const half = Math.round(p.spin / PI);
    const off = Math.abs(p.spin - half * PI);
    const quality = off < CFG.landClean ? 'clean' : off < CFG.landSketchy ? 'sketchy' : 'bail';
    p.landed = {
      impact: Math.max(impact, 0), air: p.airTime, height: p.airPeak,
      deg: Math.abs(half) * 180, dir: Math.sign(half), grab: p.grabT,
      quality, wasSwitch: p.switch,
    };
    if (impact > 0) p.speed *= Math.max(0.6, 1 - impact * 0.022);
    if (quality === 'sketchy') p.speed *= 0.72;
    if (quality !== 'bail' && (half & 1)) p.switch = !p.switch;
    p.spin = 0; p.spinRate = 0; p.grabT = 0; p.grabbing = false;
    p.crouch = Math.min(1, p.crouch + 0.5 + Math.max(impact, 0) * 0.05); // absorb with the knees
  }

  _pose(dt, boosting) {
    const p = this;
    p.group.position.set(p.x, p.y, p.z);
    p.group.rotation.order = 'YXZ';

    // extra yaw: the air spin, a boardslide, or riding switch
    let yaw = p.spin + (p.switch ? PI : 0);
    if (p.rail && p.slide) yaw += PI / 2 * Math.sign(p.lean || 1);
    p.visYaw -= Math.round((p.visYaw - yaw) / TAU) * TAU;   // never unwind whole turns
    p.visYaw += (yaw - p.visYaw) * damp(p.grounded ? 12 : 40, dt);
    p.group.rotation.y = -p.heading + p.visYaw;

    let pitch;
    if (p.rail) pitch = -SLOPE_ANGLE * Math.cos(p.visYaw);
    else if (p.grounded) pitch = Math.atan(slopeAlong(p.x, p.z, p.heading)) * Math.cos(p.visYaw);
    else pitch = clamp(p.vy * 0.03, -0.35, 0.3) * Math.cos(p.visYaw); // nose follows the arc
    p.group.rotation.x += (pitch - p.group.rotation.x) * damp(10, dt);
    const roll = (p.grounded ? -p.lean * 0.5 : 0) * Math.cos(p.visYaw);
    p.group.rotation.z += (roll - p.group.rotation.z) * damp(8, dt);

    // knees: tuck, grab, boost and landings all fold the rider
    const air = !p.grounded && !p.rail;
    const target = p.grabbing ? 0.95 : p.tuck || p.crouchT > 0 ? 0.8 : boosting ? 0.45
      : air ? 0.25 : clamp(p.speed / 70, 0, 0.18);
    p.crouch += (target - p.crouch) * damp(p.grabbing ? 14 : 9, dt);
    p.rig.scale.y = 1 - p.crouch * 0.4;
    p.rig.rotation.z = -p.lean * (p.grounded ? 0.32 : 0.12);
    p.rig.rotation.x = air ? 0.14 : 0;

    // arms: out for balance, up in the air, back hand down to the board in a grab
    const sway = Math.sin(p.z * 0.35) * 0.05;
    let aL = 1.05 + p.lean * 0.25 + sway, aR = -1.05 + p.lean * 0.25 - sway;
    if (air) { aL = 1.75; aR = -1.75; }
    if (p.grabbing) { aL = 2.3; aR = -0.25; }
    if (p.tuck) { aL = 0.45; aR = -0.45; }
    p.armL.rotation.z += (aL - p.armL.rotation.z) * damp(10, dt);
    p.armR.rotation.z += (aR - p.armR.rotation.z) * damp(10, dt);
    const tweak = p.grabbing ? 0.32 : 0;
    p.boardG.rotation.x += (tweak - p.boardG.rotation.x) * damp(10, dt);

    if (p.crashed) {
      p.group.rotation.z += dt * 9;
      p.group.rotation.x += dt * 5;
      p.rig.rotation.z += dt * 4;
    }

    // blob shadow, laid on the slope
    const gY = heightAt(p.x, p.z);
    const lift = clamp(p.y - gY, 0, 8);
    this.shadow.position.set(p.x, gY + 0.06, p.z);
    this.shadow.material.opacity = 0.6 * (1 - lift / 9);
    const s = 1 + lift * 0.1;
    this.shadow.scale.set(s, s, 1);
  }
}
