'use strict';
/**
 * Visual effects: pooled billboard particles, bullet tracers, glow halos and tumbling debris.
 */
var M = require('./math');
var m4 = M.m4;

var MAXP = 640, MAXQ = 1000;

function FX() {
  var n = MAXP;
  this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
  this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
  this.life = new Float32Array(n); this.max = new Float32Array(n);
  this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
  this.cr = new Float32Array(n); this.cg = new Float32Array(n); this.cb = new Float32Array(n); this.ca = new Float32Array(n);
  this.grav = new Float32Array(n); this.drag = new Float32Array(n);
  this.flag = new Uint8Array(n);   // 1 additive, 2 stretched along velocity, 4 bounce on floor
  this.floor = new Float32Array(n);
  this.cursor = 0;
  this.alive = 0;
  this.beams = [];
  this.debris = [];
  this.halos = [];
  this.lts = [];     // short-lived point lights: muzzle flashes, blasts, pulses
  this.imm = [];     // immediate additive sprites for this frame: x,y,z,size,r,g,b,a
  this.immCol = [];  // immediate vertical light columns: x,y0,y1,z,width,r,g,b,a
  this.immVm = [];   // same, drawn in the viewmodel pass
  this.bufA = new Float32Array(MAXQ * 36);
  this.bufB = new Float32Array(MAXQ * 36);
  this.nA = 0; this.nB = 0;
  this.bufV = new Float32Array(32 * 36);
  this.nV = 0;
  this._m = m4.create();
}

FX.prototype.clear = function () {
  for (var i = 0; i < MAXP; i++) this.life[i] = 0;
  this.beams.length = 0;
  this.debris.length = 0;
  this.lts.length = 0;
  this.imm.length = 0;
  this.immCol.length = 0;
  this.immVm.length = 0;
};

FX.prototype.spawn = function (x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, flag) {
  var i = this.cursor;
  // find a free slot (or recycle the oldest after one lap)
  for (var k = 0; k < 12; k++) { if (this.life[i] <= 0) break; i = (i + 1) % MAXP; }
  this.cursor = (i + 1) % MAXP;
  this.px[i] = x; this.py[i] = y; this.pz[i] = z;
  this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
  this.life[i] = life; this.max[i] = life;
  this.s0[i] = s0; this.s1[i] = s1;
  this.cr[i] = r; this.cg[i] = g; this.cb[i] = b; this.ca[i] = a;
  this.grav[i] = grav || 0; this.drag[i] = drag || 0;
  this.flag[i] = flag || 0;
  this.floor[i] = -1000;
  return i;
};

function rnd(a, b) { return a + Math.random() * (b - a); }

/** A light that fades out over `life` seconds. col = [r,g,b]; k scales its brightness. */
FX.prototype.light = function (x, y, z, radius, col, k, life) {
  var L = this.lts;
  if (L.length >= 10) L.shift();
  k = k === undefined ? 1 : k;
  L.push({ x: x, y: y, z: z, rad: radius, r: col[0] * k, g: col[1] * k, b: col[2] * k, t: 0, life: life || 0.12 });
};

/** Hand this frame's lights to the renderer. */
FX.prototype.pushLights = function (r) {
  for (var i = 0; i < this.lts.length; i++) {
    var l = this.lts[i], k = 1 - l.t / l.life;
    if (k > 0) r.addLight(l.x, l.y, l.z, l.rad, l.r * k, l.g * k, l.b * k);
  }
};

/** Bullet impact on a wall: sparks + dust puff. n = surface normal. */
FX.prototype.impact = function (x, y, z, nx, ny, nz, col) {
  var i, c = col || [1, 0.85, 0.5];
  for (i = 0; i < 5; i++) {
    this.spawn(x, y, z, nx * rnd(2, 6) + rnd(-2.5, 2.5), ny * rnd(2, 6) + rnd(-1, 3.5), nz * rnd(2, 6) + rnd(-2.5, 2.5),
      rnd(0.15, 0.35), 0.05, 0.01, c[0], c[1], c[2], 1, 14, 1.5, 3);
  }
  this.spawn(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, nx * 0.6, ny * 0.6 + 0.3, nz * 0.6, 0.45, 0.12, 0.5, 0.8, 0.8, 0.85, 0.35, 0, 2, 0);
  this.spawn(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, 0, 0, 0, 0.09, 0.3, 0.05, c[0], c[1], c[2], 0.9, 0, 0, 1);
};

/** Hit on a robot: bright shards in the team colour. */
FX.prototype.hitSparks = function (x, y, z, dx, dy, dz, col, big) {
  var n = big ? 12 : 6;
  for (var i = 0; i < n; i++) {
    this.spawn(x, y, z, -dx * rnd(1, 4) + rnd(-3, 3), rnd(0, 4.5), -dz * rnd(1, 4) + rnd(-3, 3),
      rnd(0.2, 0.5), big ? 0.09 : 0.06, 0.01, col[0], col[1], col[2], 1, 16, 1, 3);
  }
  this.spawn(x, y, z, 0, 0, 0, 0.1, big ? 0.7 : 0.4, 0.1, col[0], col[1], col[2], 0.85, 0, 0, 1);
};

FX.prototype.explosion = function (x, y, z, radius, col) {
  var i, c = col || [1, 0.6, 0.2];
  this.light(x, y + 0.4, z, radius * 3.2, c, 2.6, 0.45);
  this.spawn(x, y, z, 0, 0, 0, 0.16, radius * 0.5, radius * 1.5, 1, 0.95, 0.8, 1, 0, 0, 1);
  this.spawn(x, y, z, 0, 0, 0, 0.35, radius * 0.6, radius * 1.9, c[0], c[1], c[2], 0.7, 0, 0, 1);
  for (i = 0; i < 14; i++) {
    var a = Math.random() * M.TAU, e = rnd(-0.2, 1.2), sp = rnd(2, 7);
    this.spawn(x, y, z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 1, Math.sin(a) * Math.cos(e) * sp,
      rnd(0.35, 0.7), radius * 0.25, radius * 0.6, c[0], c[1] * rnd(0.6, 1), c[2], 0.85, -1, 2.2, 1);
  }
  for (i = 0; i < 9; i++) {
    a = Math.random() * M.TAU; sp = rnd(1, 3.5);
    this.spawn(x + rnd(-0.5, 0.5), y + rnd(0, 0.6), z + rnd(-0.5, 0.5), Math.cos(a) * sp, rnd(0.6, 2.4), Math.sin(a) * sp,
      rnd(0.8, 1.5), radius * 0.3, radius * 0.9, 0.22, 0.2, 0.24, 0.5, -0.6, 1.4, 0);
  }
  for (i = 0; i < 18; i++) {
    a = Math.random() * M.TAU; e = rnd(0, 1.3); sp = rnd(6, 16);
    this.spawn(x, y, z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp,
      rnd(0.3, 0.8), 0.09, 0.02, 1, 0.85, 0.5, 1, 18, 0.8, 3);
  }
};

/** Expanding ring-ish pulse (stun, heal, pad). */
FX.prototype.pulse = function (x, y, z, radius, col, n) {
  n = n || 16;
  this.light(x, y + 0.5, z, radius * 2.2, col, 1.5, 0.4);
  for (var i = 0; i < n; i++) {
    var a = i / n * M.TAU, sp = radius * 2.4;
    this.spawn(x, y, z, Math.cos(a) * sp, rnd(-0.3, 0.6), Math.sin(a) * sp, 0.42, 0.35, 0.05, col[0], col[1], col[2], 0.9, 0, 3.5, 1);
  }
  this.spawn(x, y, z, 0, 0, 0, 0.3, radius * 0.4, radius * 1.6, col[0], col[1], col[2], 0.55, 0, 0, 1);
};

FX.prototype.dust = function (x, y, z, n, col) {
  var c = col || [0.85, 0.87, 0.92];
  for (var i = 0; i < n; i++) {
    var a = Math.random() * M.TAU, sp = rnd(0.6, 2.2);
    this.spawn(x, y + 0.05, z, Math.cos(a) * sp, rnd(0.2, 0.9), Math.sin(a) * sp, rnd(0.3, 0.6), 0.15, 0.55, c[0], c[1], c[2], 0.3, 0, 2.5, 0);
  }
};

/** Rising motes (heal, lobby ambience). */
FX.prototype.motes = function (x, y, z, col, n, spread) {
  for (var i = 0; i < n; i++) {
    this.spawn(x + rnd(-spread, spread), y + rnd(0, 1.4), z + rnd(-spread, spread), rnd(-0.2, 0.2), rnd(0.6, 1.6), rnd(-0.2, 0.2),
      rnd(0.5, 1.0), 0.1, 0.02, col[0], col[1], col[2], 0.9, 0, 0.5, 1);
  }
};

/** Confetti-like shards for celebrations. */
FX.prototype.confetti = function (x, y, z, n) {
  var cols = [[0.25, 0.88, 1], [1, 0.31, 0.58], [1, 0.8, 0.32], [0.32, 0.96, 0.63], [0.7, 0.55, 1]];
  for (var i = 0; i < n; i++) {
    var c = cols[i % cols.length], a = Math.random() * M.TAU, sp = rnd(1, 5);
    this.spawn(x + rnd(-1, 1), y, z + rnd(-1, 1), Math.cos(a) * sp, rnd(5, 11), Math.sin(a) * sp, rnd(1.4, 2.6), 0.09, 0.07, c[0], c[1], c[2], 1, 9, 1.2, 1);
  }
};

/**
 * Tracer. speed > 0: a short streak that travels from a to b. speed = 0: a full beam that fades.
 */
FX.prototype.beam = function (x0, y0, z0, x1, y1, z1, col, width, speed, life) {
  if (this.beams.length > 48) this.beams.shift();
  var dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < 0.3) return;
  this.beams.push({
    x0: x0, y0: y0, z0: z0, dx: dx / len, dy: dy / len, dz: dz / len, len: len,
    r: col[0], g: col[1], b: col[2], w: width, speed: speed || 0, t: 0, life: speed ? len / speed + 0.03 : (life || 0.25)
  });
};

/** Tumbling solid chunk (used when a Striker shatters). */
FX.prototype.addDebris = function (mesh, mat, vx, vy, vz, life, tint, floorY) {
  if (this.debris.length > 80) this.debris.shift();
  var d = {
    mesh: mesh, m: new Float32Array(16), x: mat[12], y: mat[13], z: mat[14],
    vx: vx, vy: vy, vz: vz, ax: rnd(-7, 7), ay: rnd(-7, 7), az: rnd(-7, 7), rx: 0, ry: 0, rz: 0,
    life: life, max: life, tint: tint || null, floor: floorY === undefined ? 0 : floorY, base: new Float32Array(16), rest: false
  };
  for (var i = 0; i < 16; i++) d.base[i] = mat[i];
  d.base[12] = 0; d.base[13] = 0; d.base[14] = 0;
  this.debris.push(d);
};

FX.prototype.update = function (dt) {
  var i, alive = 0;
  for (i = 0; i < MAXP; i++) {
    if (this.life[i] <= 0) continue;
    this.life[i] -= dt;
    if (this.life[i] <= 0) continue;
    alive++;
    var dr = this.drag[i];
    if (dr) { var k = Math.max(0, 1 - dr * dt); this.vx[i] *= k; this.vy[i] *= k; this.vz[i] *= k; }
    this.vy[i] -= this.grav[i] * dt;
    this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
  }
  this.alive = alive;
  for (i = this.lts.length - 1; i >= 0; i--) {
    this.lts[i].t += dt;
    if (this.lts[i].t >= this.lts[i].life) this.lts.splice(i, 1);
  }
  for (i = this.beams.length - 1; i >= 0; i--) {
    var b = this.beams[i];
    b.t += dt;
    if (b.t >= b.life) this.beams.splice(i, 1);
  }
  for (i = this.debris.length - 1; i >= 0; i--) {
    var d = this.debris[i];
    d.life -= dt;
    if (d.life <= 0) { this.debris.splice(i, 1); continue; }
    if (!d.rest) {
      d.vy -= 20 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.rx += d.ax * dt; d.ry += d.ay * dt; d.rz += d.az * dt;
      if (d.y < d.floor + 0.12) {
        d.y = d.floor + 0.12;
        if (Math.abs(d.vy) < 1.6) { d.rest = true; }
        d.vy = -d.vy * 0.38; d.vx *= 0.6; d.vz *= 0.6; d.ax *= 0.5; d.ay *= 0.5; d.az *= 0.5;
      }
    }
  }
};

/** Queue debris meshes into the renderer. */
FX.prototype.drawSolids = function (r) {
  var m = this._m;
  for (var i = 0; i < this.debris.length; i++) {
    var d = this.debris[i];
    var s = Math.min(1, d.life / 0.5);
    m4.fromTranslation(m, d.x, d.y, d.z);
    m4.rotateY(m, m, d.ry); m4.rotateX(m, m, d.rx); m4.rotateZ(m, m, d.rz);
    m4.scale(m, m, s, s, s);
    m4.multiply(m, m, d.base);
    r.draw(d.mesh, m, 1, d.tint, 0.3);
  }
};

function quad(buf, n, x, y, z, ax, ay, az, bx, by, bz, r, g, b, a) {
  // corners: centre ± a ± b
  var o = n * 36;
  buf[o] = x - ax - bx; buf[o + 1] = y - ay - by; buf[o + 2] = z - az - bz; buf[o + 3] = 0; buf[o + 4] = 0; buf[o + 5] = r; buf[o + 6] = g; buf[o + 7] = b; buf[o + 8] = a;
  o += 9;
  buf[o] = x + ax - bx; buf[o + 1] = y + ay - by; buf[o + 2] = z + az - bz; buf[o + 3] = 1; buf[o + 4] = 0; buf[o + 5] = r; buf[o + 6] = g; buf[o + 7] = b; buf[o + 8] = a;
  o += 9;
  buf[o] = x + ax + bx; buf[o + 1] = y + ay + by; buf[o + 2] = z + az + bz; buf[o + 3] = 1; buf[o + 4] = 1; buf[o + 5] = r; buf[o + 6] = g; buf[o + 7] = b; buf[o + 8] = a;
  o += 9;
  buf[o] = x - ax + bx; buf[o + 1] = y - ay + by; buf[o + 2] = z - az + bz; buf[o + 3] = 0; buf[o + 4] = 1; buf[o + 5] = r; buf[o + 6] = g; buf[o + 7] = b; buf[o + 8] = a;
}

/** Build this frame's vertex data for the given camera. */
FX.prototype.build = function (cam, time) {
  var rx = cam.right[0], ry = cam.right[1], rz = cam.right[2], ux = cam.up[0], uy = cam.up[1], uz = cam.up[2];
  var cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2];
  var nA = 0, nB = 0, i, A = this.bufA, B = this.bufB;
  // glow halos (additive)
  for (i = 0; i < this.halos.length && nB < MAXQ; i++) {
    var h = this.halos[i];
    var s = h.size * (0.9 + 0.1 * Math.sin(time * 1.7 + i * 2.1)), al = 0.2;
    quad(B, nB++, h.x, h.y, h.z, rx * s, ry * s, rz * s, ux * s, uy * s, uz * s, h.col[0], h.col[1], h.col[2], al);
  }
  for (i = 0; i < MAXP; i++) {
    if (this.life[i] <= 0) continue;
    var t = 1 - this.life[i] / this.max[i];
    var sz = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
    var a = this.ca[i] * (1 - t * t);
    var f = this.flag[i], x = this.px[i], y = this.py[i], z = this.pz[i];
    var add = (f & 1) === 1;
    if (add ? nB >= MAXQ : nA >= MAXQ) continue;
    if (f & 2) {
      // stretched along velocity
      var vx = this.vx[i], vy = this.vy[i], vz = this.vz[i];
      var sp = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      var k = Math.min(0.6, sp * 0.035) + sz;
      var dx = vx / sp, dy = vy / sp, dz = vz / sp;
      // side = d x toCam
      var tx = cx - x, ty = cy - y, tz = cz - z;
      var sx = dy * tz - dz * ty, sy = dz * tx - dx * tz, szz = dx * ty - dy * tx;
      var sl = Math.sqrt(sx * sx + sy * sy + szz * szz) || 1;
      sx = sx / sl * sz; sy = sy / sl * sz; szz = szz / sl * sz;
      quad(add ? B : A, add ? nB++ : nA++, x, y, z, dx * k, dy * k, dz * k, sx, sy, szz, this.cr[i], this.cg[i], this.cb[i], a);
    } else {
      quad(add ? B : A, add ? nB++ : nA++, x, y, z, rx * sz, ry * sz, rz * sz, ux * sz, uy * sz, uz * sz, this.cr[i], this.cg[i], this.cb[i], a);
    }
  }
  // tracers
  for (i = 0; i < this.beams.length && nB < MAXQ - 1; i++) {
    var b = this.beams[i], h0, h1, alpha;
    if (b.speed) {
      h1 = Math.min(b.len, b.t * b.speed + 1.2);
      h0 = Math.max(0, h1 - Math.min(9, b.len * 0.45));
      alpha = 0.95;
      if (h1 <= h0) continue;
    } else { h0 = 0; h1 = b.len; alpha = 1 - b.t / b.life; alpha *= alpha; }
    var mx = b.x0 + b.dx * (h0 + h1) / 2, my = b.y0 + b.dy * (h0 + h1) / 2, mz = b.z0 + b.dz * (h0 + h1) / 2;
    var hl = (h1 - h0) / 2;
    var wx = cx - mx, wy = cy - my, wz = cz - mz;
    var px = b.dy * wz - b.dz * wy, py = b.dz * wx - b.dx * wz, pz = b.dx * wy - b.dy * wx;
    var pl = Math.sqrt(px * px + py * py + pz * pz) || 1;
    var w = b.w * (b.speed ? 1 : (0.5 + alpha * 0.5));
    px = px / pl * w; py = py / pl * w; pz = pz / pl * w;
    // beam quads use u = 0.5 so the falloff only runs across the width
    var o = nB * 36;
    quad(B, nB++, mx, my, mz, b.dx * hl, b.dy * hl, b.dz * hl, px, py, pz, b.r, b.g, b.b, alpha);
    B[o + 3] = 0.5; B[o + 12] = 0.5; B[o + 21] = 0.5; B[o + 30] = 0.5;
    if (b.speed) { B[o + 8] = 0; B[o + 35] = 0; } // tail fades out
  }
  // vertical light columns, turned to face the camera around the up axis
  var ic = this.immCol;
  for (i = 0; i + 8 < ic.length && nB < MAXQ; i += 9) {
    var qx = ic[i], qz = ic[i + 3], hh = (ic[i + 2] - ic[i + 1]) / 2;
    var sxx = -(cz - qz), szz2 = cx - qx, sl2 = Math.sqrt(sxx * sxx + szz2 * szz2) || 1, cwid = ic[i + 4];
    var oc = nB * 36;
    quad(B, nB++, qx, ic[i + 1] + hh, qz, 0, hh, 0, sxx / sl2 * cwid, 0, szz2 / sl2 * cwid, ic[i + 5], ic[i + 6], ic[i + 7], ic[i + 8]);
    B[oc + 3] = 0.5; B[oc + 12] = 0.5; B[oc + 21] = 0.5; B[oc + 30] = 0.5;
    B[oc + 17] = 0; B[oc + 26] = 0;   // fades out towards the sky
  }
  ic.length = 0;
  // immediate sprites
  var im = this.imm;
  for (i = 0; i + 7 < im.length && nB < MAXQ; i += 8) {
    var s2 = im[i + 3];
    quad(B, nB++, im[i], im[i + 1], im[i + 2], rx * s2, ry * s2, rz * s2, ux * s2, uy * s2, uz * s2, im[i + 4], im[i + 5], im[i + 6], im[i + 7]);
  }
  im.length = 0;
  this.nA = nA; this.nB = nB;
  var nV = 0, iv = this.immVm, V = this.bufV;
  for (i = 0; i + 7 < iv.length && nV < 32; i += 8) {
    var s3 = iv[i + 3];
    quad(V, nV++, iv[i], iv[i + 1], iv[i + 2], rx * s3, ry * s3, rz * s3, ux * s3, uy * s3, uz * s3, iv[i + 4], iv[i + 5], iv[i + 6], iv[i + 7]);
  }
  iv.length = 0;
  this.nV = nV;
};

FX.prototype.draw = function (r) {
  r.drawQuads(this.bufA, this.nA, false);
  r.drawQuads(this.bufB, this.nB, true);
};

FX.prototype.drawVm = function (r) {
  r.drawQuads(this.bufV, this.nV, true);
};

/** Additive sprite for this frame only. */
FX.prototype.sprite = function (x, y, z, size, col, a) { this.imm.push(x, y, z, size, col[0], col[1], col[2], a); };
/** A soft vertical beam of light for this frame only. */
FX.prototype.column = function (x, y0, y1, z, width, col, a) { this.immCol.push(x, y0, y1, z, width, col[0], col[1], col[2], a); };
FX.prototype.spriteVm = function (x, y, z, size, col, a) { this.immVm.push(x, y, z, size, col[0], col[1], col[2], a); };

/* ------------------------------------------------- surface-aware events (called by the simulation) */

/** A projectile, pellet or blade met a surface. surf: see maps.js; energy in joules. */
FX.prototype.surfaceHit = function (surf, x, y, z, nx, ny, nz, dx, dy, dz, energy) { void surf; void dx; void dy; void dz; void energy; this.impact(x, y, z, nx, ny, nz, null); };
/** A fighter was hit. dir = travel direction of the hit. */
FX.prototype.bodyHit = function (x, y, z, dx, dy, dz, col, head) { void dy; this.hitSparks(x, y, z, dx, 0, dz, col, head); };
/** A shot left the muzzle of weapon id. own = the local player's viewmodel. */
FX.prototype.muzzle = function (id, x, y, z, dx, dy, dz, own) { void id; void dx; void dy; void dz; void own; this.light(x, y, z, 5.5, [1, 0.8, 0.5], 1.2, 0.08); };
/** kind: 'cracker' | 'rocket' | 'slam' */
FX.prototype.blast = function (kind, x, y, z, radius) { void kind; this.explosion(x, y, z, radius, [1, 0.6, 0.25]); };
/** side: 0 left, 1 right; speed in m/s */
FX.prototype.footstep = function (surf, x, y, z, yaw, side, speed) { void surf; void yaw; void side; if (speed > 5) this.dust(x, y, z, 1); };
/** Something of the given size (metres) broke a water surface at y. */
FX.prototype.splash = function (x, y, z, size) { this.dust(x, y, z, Math.ceil(size * 6)); };
/** Leave a dart standing in a surface. kind = weapon id. */
FX.prototype.stick = function (kind, x, y, z, dx, dy, dz) { void kind; void x; void y; void z; void dx; void dy; void dz; };
/** A thin jet from a punctured vat this frame. */
FX.prototype.jet = function (x, y, z, vx, vy, vz, col) { this.spawn(x, y, z, vx, vy, vz, 0.6, 0.03, 0.02, col[0], col[1], col[2], 0.9, 9.81, 0, 0); };

module.exports = FX;
