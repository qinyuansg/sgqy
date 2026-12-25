// ─────────────────────────────────────────────────────────────
// Entities — glowing boost orbs, slow skiers, grind rails, tofu
// delivery gates, flying-tofu animation, collisions, close calls
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, hash, clamp, lerp, damp } from './config.js';
import { heightAt, kickerInfo, kickerAt, KICK } from './world.js';
import { difficulty } from './zones.js';
import { shadowTexture, blobShadow } from './player.js';

// squared distance from point (px,pz) to the segment the player swept this frame
function sweptDist2(px, pz, player) {
  const ax = player.prevX ?? player.x, az = player.prevZ ?? player.z;
  const dx = player.x - ax, dz = player.z - az;
  const L2 = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = clamp(t, 0, 1);
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

function glowTex(inner, outer) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTex(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
  const g = cv.getContext('2d');
  // dark glass panel so it reads against bright snow and sky
  g.fillStyle = 'rgba(8,18,32,0.72)';
  if (g.roundRect) { g.beginPath(); g.roundRect(2, 2, 508, 92, 18); g.fill(); }
  else g.fillRect(2, 2, 508, 92);
  g.strokeStyle = 'rgba(70,220,255,0.95)';
  g.lineWidth = 3;
  if (g.roundRect) { g.beginPath(); g.roundRect(4, 4, 504, 88, 16); g.stroke(); }
  else g.strokeRect(4, 4, 504, 88);
  g.font = '700 42px -apple-system, "SF Pro Display", Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (g.letterSpacing !== undefined) g.letterSpacing = '10px';
  g.fillStyle = 'rgba(150,240,255,1)';
  g.fillText(text, 260, 52);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SKIER_COLORS = [0xd7263d, 0x1f6feb, 0x2fa14f, 0xe8842c, 0x8250df];
const RAIL_H = 0.62, RAIL_RAMP = 2.6;

export class Entities {
  constructor(scene) {
    this.scene = scene;
    this.magnet = 0;                 // extra orb reach from gear
    this.orbGeo = new THREE.SphereGeometry(0.48, 14, 12);
    this.orbMat = new THREE.MeshBasicMaterial({ color: 0x8ff0ff });
    this.orbGlowMat = new THREE.SpriteMaterial({
      map: glowTex('rgba(120,235,255,1)', 'rgba(60,190,255,0)'),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0x6feaff, transparent: true, opacity: 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.beamGeo = new THREE.CylinderGeometry(0.05, 0.12, 3.4, 8, 1, true);
    this.gateLineMat = new THREE.MeshBasicMaterial({
      color: 0x6feaff, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.pylonMat = new THREE.MeshLambertMaterial({ color: 0xdfe9f2, emissive: 0x1c4a5c, emissiveIntensity: 0.6 });
    this.pylonGlowMat = new THREE.MeshBasicMaterial({
      color: 0x6feaff, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.bannerMat = new THREE.MeshBasicMaterial({
      map: bannerTex('TOFU  DROP'), transparent: true, side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.tofuGeo = new THREE.BoxGeometry(0.34, 0.3, 0.24);
    this.tofuMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    // rails
    this.railSteel = new THREE.MeshLambertMaterial({ color: 0x59657a });
    this.railGlow = new THREE.MeshBasicMaterial({ color: 0xff5fa8 });
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    // skiers
    this.shadowTex = shadowTexture();
    this.skierDark = new THREE.MeshLambertMaterial({ color: 0x23272e });
    this.skierSkin = new THREE.MeshLambertMaterial({ color: 0xe9d8c8 });
    this.skierJackets = SKIER_COLORS.map(c => new THREE.MeshLambertMaterial({ color: c }));
    this.skierGeo = {
      body: new THREE.CapsuleGeometry(0.22, 0.55, 4, 10),
      legs: new THREE.CapsuleGeometry(0.16, 0.4, 3, 8),
      head: new THREE.SphereGeometry(0.15, 12, 10),
      hat: new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, 1.1),
      ski: new THREE.BoxGeometry(0.11, 0.04, 1.85),
      pole: new THREE.CylinderGeometry(0.015, 0.015, 1.15, 5),
    };
    this.reset();
  }

  // brighter emissives as the light goes (values past 1 feed the bloom)
  setGlow(glow) {
    const k = 1.15 + glow * 1.1;
    this.orbMat.color.setRGB(0.28, 0.87, 1.0).multiplyScalar(k * 1.3);
    this.pylonGlowMat.color.setRGB(0.16, 0.82, 1.0).multiplyScalar(k);
    this.railGlow.color.setRGB(1.0, 0.12, 0.4).multiplyScalar(k * 1.5);
    this.tofuMat.color.setScalar(1.6);
    // additive light reads much stronger over sunlit snow than at night
    this.beamMat.opacity = 0.1 + Math.min(glow, 1.3) * 0.15;
    this.orbGlowMat.opacity = 0.5 + Math.min(glow, 1.3) * 0.38;
  }

  reset() {
    if (this.orbs) {
      for (const o of this.orbs) this.scene.remove(o.group);
      for (const s of this.skiers) this.scene.remove(s.group);
      for (const gt of this.gates) this.scene.remove(gt.group);
      for (const f of this.flying) this.scene.remove(f.mesh);
      for (const r of this.rails) this.scene.remove(r.group);
    }
    this.orbs = [];
    this.skiers = [];
    this.gates = [];
    this.flying = [];
    this.rails = [];
    this.orbCursor = -130;
    this.skierCursor = -200;
    this.gateCursor = -380;
    this.railCursor = -520;
    this.time = 0;
  }

  // ---------- spawning ----------
  _spawnOrbLine(z) {
    let seed = Math.floor(-z * 3.1);
    const rnd = () => hash(seed++ * 2.13);
    const n = 5 + Math.floor(rnd() * 3);
    const x0 = (rnd() * 2 - 1) * 9;
    const curve = (rnd() * 2 - 1) * 4;
    for (let i = 0; i < n; i++) {
      const zz = z - i * 6;
      const xx = clamp(x0 + Math.sin(i / (n - 1) * Math.PI) * curve, -CFG.pisteHalf + 2, CFG.pisteHalf - 2);
      // keep clear of kicker lips (awkward mid-air placement)
      const gi = Math.round((-zz - 150) / KICK.spacing);
      const k = kickerInfo(gi);
      if (k && zz < k.z0 - KICK.len && zz > k.z0 - KICK.len - 14) continue;
      const group = new THREE.Group();
      const core = new THREE.Mesh(this.orbGeo, this.orbMat);
      const glow = new THREE.Sprite(this.orbGlowMat);
      glow.scale.setScalar(3.4);
      const beam = new THREE.Mesh(this.beamGeo, this.beamMat);
      beam.position.y = 1.5;
      group.add(core, glow, beam);
      const baseY = heightAt(xx, zz) + 1.15;
      group.position.set(xx, baseY, zz);
      this.scene.add(group);
      this.orbs.push({ group, x: xx, z: zz, baseY, phase: i * 0.7 });
    }
  }

  _buildSkier(seed) {
    const g = new THREE.Group(), G = this.skierGeo;
    const jacket = this.skierJackets[Math.floor(hash(seed) * SKIER_COLORS.length)];
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m;
    };
    add(G.body, jacket, 0, 0.95, 0).rotation.x = -0.18;
    add(G.legs, this.skierDark, 0, 0.45, 0);
    add(G.head, this.skierSkin, 0, 1.48, -0.08);
    add(G.hat, jacket, 0, 1.52, -0.08);
    for (const sx of [-0.16, 0.16]) add(G.ski, this.skierDark, sx, 0.05, -0.15);
    for (const sx of [-0.34, 0.34]) {
      const p = add(G.pole, this.skierDark, sx, 0.75, 0.12);
      p.rotation.x = 0.5;
    }
    const sh = blobShadow(this.shadowTex, 1.9);
    sh.position.y = 0.06;
    g.add(sh);
    return g;
  }

  // One skier, or a ski-school snake of three. Some of them drift onto the
  // line you are riding, so sitting in one lane is never safe for long.
  _spawnSkiers(z, diff) {
    let seed = Math.floor(-z * 5.7);
    const rnd = () => hash(seed++ * 3.31);
    const school = rnd() < Math.min(0.1 + (diff - 1) * 0.5, 0.4);
    const x0 = (rnd() * 2 - 1) * 10;
    const base = {
      vz: -(6.5 + rnd() * 4.5),
      weaveA: (2 + rnd() * 3) * Math.min(diff, 1.5),
      weaveW: 0.5 + rnd() * 0.5,
      phase: rnd() * 6.28,
      seek: rnd() < 0.45 ? (rnd() * 2 - 1) * 2.5 : null,   // offset from your line, or not interested
    };
    const dir = x0 > 0 ? -1 : 1;
    for (let i = 0; i < (school ? 3 : 1); i++) {
      this._spawnSkier(z - i * 7, clamp(x0 + dir * i * 3.4, -11, 11), { ...base, phase: base.phase - i * 0.5 }, seed + i * 17);
    }
  }

  _spawnSkier(z, x0, o, seed) {
    const group = this._buildSkier(seed);
    const skier = { group, x0, x: x0, z, ...o, passed: false };
    group.position.set(x0, heightAt(x0, z), z);
    this.scene.add(group);
    this.skiers.push(skier);
  }

  // a delivery gate is a lane you have to aim for; it narrows as the mountain gets harder
  _spawnGate(z, diff = 1) {
    const group = new THREE.Group();
    const first = z > -500;                                  // the opening gate is wide and near the middle
    const half = first ? 5.6 : clamp(4.7 - (diff - 1) * 2.4, 3.1, 4.7);
    const x0 = (hash(Math.floor(-z) * 0.77) * 2 - 1) * (CFG.pisteHalf - half - 2.5) * (first ? 0.3 : 1);
    for (const sx of [x0 - half, x0 + half]) {
      const y = heightAt(sx, z);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 6.5, 10), this.pylonMat);
      pylon.position.set(sx, y + 3.25, z);
      group.add(pylon);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.6, 6), this.pylonGlowMat);
      core.position.set(sx, y + 3.3, z);
      group.add(core);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), this.pylonGlowMat);
      tip.position.set(sx, y + 6.6, z);
      group.add(tip);
    }
    const midY = heightAt(x0, z);
    const bw = (half * 2 + 0.8) / 10.5;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.9), this.bannerMat);
    banner.position.set(x0, midY + 6.3, z);
    group.add(banner);
    // the drop line, painted in light on the snow between the pylons
    const N = 8, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const x = x0 - half + (i / N) * half * 2;
      pos.push(x, heightAt(x, z + 0.9) + 0.07, z + 0.9, x, heightAt(x, z - 0.9) + 0.07, z - 0.9);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lg.setIndex(idx);
    group.add(new THREE.Mesh(lg, this.gateLineMat));
    this.scene.add(group);
    this.gates.push({ group, banner, bw, z, x: x0, half, done: false, perfect: false });
  }

  // a straight steel rail with a short run-up, sitting on the piste
  _spawnRail(z) {
    let seed = Math.floor(-z * 2.3);
    const rnd = () => hash(seed++ * 4.57);
    const x = (rnd() * 2 - 1) * 8;
    const len = 14 + rnd() * 12;
    const z0 = z, z1 = z - len;
    // never across a kicker or under a delivery gate
    for (let zz = z0 + 6; zz >= z1 - 6; zz -= 3) if (kickerAt(x, zz) > 0.01) return;
    if (this.gates.some(g => g.z < z0 + 30 && g.z > z1 - 30)) return;

    const yA = heightAt(x, z0) + RAIL_H, yB = heightAt(x, z1) + RAIL_H;
    const yR = heightAt(x, z0 + RAIL_RAMP) + 0.1;
    const rail = {
      x, z0, z1, zs: z0 + RAIL_RAMP, done: false,
      yAt(zz) {
        if (zz > z0) return lerp(yR, yA, clamp((z0 + RAIL_RAMP - zz) / RAIL_RAMP, 0, 1));
        return lerp(yA, yB, clamp((z0 - zz) / len, 0, 1));
      },
    };
    const group = new THREE.Group();
    const bar = (ax, ay, az, bx, by, bz, w, h, mat) => {
      const m = new THREE.Mesh(this.boxGeo, mat);
      const L = Math.hypot(by - ay, bz - az);
      m.scale.set(w, h, L);
      m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      m.rotation.x = Math.atan2(by - ay, az - bz);
      group.add(m);
    };
    bar(x, yA - 0.07, z0, x, yB - 0.07, z1, 0.2, 0.12, this.railSteel);
    bar(x, yA, z0, x, yB, z1, 0.09, 0.035, this.railGlow);
    bar(x, yR - 0.07, rail.zs, x, yA - 0.07, z0, 0.2, 0.12, this.railSteel);
    bar(x, yR, rail.zs, x, yA, z0, 0.09, 0.035, this.railGlow);
    for (let i = 0; i <= 3; i++) {
      const zz = lerp(z0, z1, i / 3), top = lerp(yA, yB, i / 3) - 0.12;
      const leg = new THREE.Mesh(this.boxGeo, this.railSteel);
      leg.scale.set(0.1, RAIL_H, 0.1);
      leg.position.set(x, top - RAIL_H / 2 + 0.05, zz);
      group.add(leg);
    }
    this.scene.add(group);
    rail.group = group;
    this.rails.push(rail);
  }

  deliverAnim(from, gate) {
    const mesh = new THREE.Mesh(this.tofuGeo, this.tofuMat);
    mesh.position.copy(from);
    this.scene.add(mesh);
    const sx = from.x < gate.x ? gate.x - gate.half : gate.x + gate.half;
    const target = new THREE.Vector3(sx, heightAt(sx, gate.z) + 5.8, gate.z);
    this.flying.push({ mesh, from: from.clone(), to: target, t: 0 });
  }

  // ---------- per-frame ----------
  update(dt, player, world, cb) {
    this.time += dt;
    const pz = player.z;
    const diff = difficulty(-pz);

    // spawn ahead
    while (this.orbCursor > pz - 520) {
      this.orbCursor -= 95 + hash(Math.floor(-this.orbCursor) * 1.3) * 70;
      this._spawnOrbLine(this.orbCursor);
    }
    while (this.skierCursor > pz - 520) {
      this.skierCursor -= (90 + hash(Math.floor(-this.skierCursor) * 2.9) * 70) / diff;
      if (hash(Math.floor(-this.skierCursor) * 4.7) < 0.85) this._spawnSkiers(this.skierCursor, diff);
    }
    while (this.gateCursor > pz - 700) {
      this._spawnGate(this.gateCursor, difficulty(-this.gateCursor));
      this.gateCursor -= 460 + hash(Math.floor(-this.gateCursor)) * 140;
    }
    while (this.railCursor > pz - 520) {
      this._spawnRail(this.railCursor);
      this.railCursor -= 210 + hash(Math.floor(-this.railCursor) * 1.9) * 170;
    }

    // orbs: bob, spin, collect, cull
    const reach = 1.7 + this.magnet, reach2 = reach * reach;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (o.z > pz + 25) { this.scene.remove(o.group); this.orbs.splice(i, 1); continue; }
      o.group.position.y = o.baseY + Math.sin(this.time * 3 + o.phase) * 0.22;
      o.group.rotation.y += dt * 2;
      const dy = o.group.position.y - player.y;
      if (sweptDist2(o.x, o.z, player) < reach2 && Math.abs(dy) < 2.4 + this.magnet) {
        cb.collectOrb(o.group.position.clone());
        this.scene.remove(o.group);
        this.orbs.splice(i, 1);
      }
    }

    // skiers: glide + weave, crash check, close calls, cull
    for (let i = this.skiers.length - 1; i >= 0; i--) {
      const s = this.skiers[i];
      if (s.z > pz + 40) { this.scene.remove(s.group); this.skiers.splice(i, 1); continue; }
      s.z += s.vz * dt;
      // a few seconds before you meet, a seeking skier traverses towards your line
      if (s.seek !== null && s.z > pz - 130 && s.z < pz - 25) {
        s.x0 += (clamp(player.x + s.seek, -11, 11) - s.x0) * damp(1.1, dt);
      }
      const prevX = s.x;
      s.x = clamp(s.x0 + Math.sin(this.time * s.weaveW + s.phase) * s.weaveA, -CFG.pisteHalf + 1, CFG.pisteHalf - 1);
      const y = heightAt(s.x, s.z);
      s.group.position.set(s.x, y, s.z);
      s.group.rotation.y = Math.atan2(s.x - prevX, -s.vz * dt || 1e-4) * 0.7;
      s.group.rotation.z = Math.sin(this.time * s.weaveW + s.phase) * 0.08;

      if (!player.crashed) {
        if (sweptDist2(s.x, s.z, player) < 1.3 && player.y < y + 2.0) cb.crash('skier');
        else if (!s.passed && pz < s.z) {
          s.passed = true;
          if (Math.abs(player.x - s.x) < 2.7 && player.speed > 15 && player.y < y + 2.5) cb.nearMiss('skier');
        }
      }
    }

    // trees + scenery collision, tree-line close calls
    if (!player.crashed) {
      for (const t of world.nearTrees(player.x, player.z)) {
        const rr = t.r + 0.45;
        if (sweptDist2(t.x, t.z, player) < rr * rr && player.y < t.top) {
          cb.crash('tree');
          break;
        }
        if (!t.nm && pz < t.z && pz > t.z - 6) {
          t.nm = true;
          if (Math.abs(player.x - t.x) < t.r + 2.0 && player.speed > 18 && player.y < t.top) cb.nearMiss('tree');
        }
      }
      if (!player.crashed) {
        for (const s of world.sceneryCollidables(player.z)) {
          if (sweptDist2(s.x, s.z, player) < s.r * s.r) { cb.crash(s.label); break; }
        }
      }
    }

    // rails: lock on from the run-up, or by dropping onto the steel from the air
    for (let i = this.rails.length - 1; i >= 0; i--) {
      const r = this.rails[i];
      if (r.z1 > pz + 40) { this.scene.remove(r.group); this.rails.splice(i, 1); continue; }
      if (r.done || player.rail || player.crashed) continue;
      if (pz > r.zs || pz < r.z1 + 2 || Math.abs(player.x - r.x) > 0.95) continue;
      const dy = player.y - r.yAt(pz);
      const fromRunUp = player.grounded && pz > r.z0 - 1.5;
      const fromAir = !player.grounded && player.vy < 4;
      if ((fromRunUp || fromAir) && dy < 0.9 && dy > -1.1) {
        r.done = true;
        cb.grindStart(r);
      }
    }

    // gates: delivery trigger / missed, pulse, cull
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const gt = this.gates[i];
      if (gt.z > pz + 60) { this.scene.remove(gt.group); this.gates.splice(i, 1); continue; }
      gt.banner.position.y += Math.sin(this.time * 1.8) * dt * 0.35;
      const sc = 1 + Math.sin(this.time * 2.4) * 0.02;
      gt.banner.scale.set(sc * gt.bw, sc * gt.bw, 1);
      if (!gt.done && !player.crashed) {
        if (player.z <= gt.z + 1.2 && player.z >= gt.z - 3.5) {
          gt.done = true;
          const off = Math.abs(player.x - gt.x);
          gt.perfect = off < 1.1;
          if (off <= gt.half) cb.delivery(gt);
          else cb.missedGate(gt);
        } else if (player.z < gt.z - 3.5) {
          gt.done = true;
          cb.missedGate(gt);
        }
      }
    }

    // flying tofu delivery animation
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt * 2.1;
      if (f.t >= 1) {
        cb.tofuArrived?.(f.to);
        this.scene.remove(f.mesh);
        this.flying.splice(i, 1);
        continue;
      }
      const t = f.t;
      f.mesh.position.lerpVectors(f.from, f.to, t);
      f.mesh.position.y += Math.sin(t * Math.PI) * 3.2;
      f.mesh.rotation.x += dt * 7;
      f.mesh.rotation.y += dt * 5;
    }
  }
}
