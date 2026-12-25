// ─────────────────────────────────────────────────────────────
// weapons — pooled projectiles, explosions, shockwaves, the nuke
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { NUKE, POI, ELEMENTS } from './config.js';
import { rand, segPointDistSq, dist2, TAU, clamp } from './util.js';
import { heightAt, waterLevel } from './world.js';
import { GFX } from './gfx.js';
import { gravityAt } from './physics.js';
import { Geo, MAT } from './geo.js';

const _c = new THREE.Color(), _d = new THREE.Object3D(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _w = new THREE.Color(0xffffff);
const MAXP = 150, MAXB = 28, NO_PERKS = [], _p0 = new THREE.Vector3(), _nd = new THREE.Vector3();

export class Combat {
  constructor(G) {
    this.G = G;
    const geo = new THREE.CylinderGeometry(0.07, 0.11, 1.5, 6).rotateX(Math.PI / 2);
    this.im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MAXP);
    this.im.frustumCulled = false; this.im.renderOrder = 6;
    _d.scale.setScalar(0); _d.updateMatrix();
    for (let i = 0; i < MAXP; i++) { this.im.setMatrixAt(i, _d.matrix); this.im.setColorAt(i, _c.set(0xffffff)); }
    G.scene.add(this.im);
    // solid cores so shells / goo balls read against a bright sky
    this.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MAXP);
    this.balls.frustumCulled = false;
    for (let i = 0; i < MAXP; i++) { this.balls.setMatrixAt(i, _d.matrix); this.balls.setColorAt(i, _c.set(0xffffff)); }
    G.scene.add(this.balls);
    // soap-film bubbles for the Bubble Caster: thin-film colours on the rim, see-through in the middle
    this.bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uT: GFX.u.time, uSun: GFX.u.sunDir, uK: { value: GFX.hdr ? 1.5 : 1 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vC; uniform float uT;
        void main(){ vC = instanceColor; vec3 p = position; float w = sin(uT * 9.0 + position.y * 5.0 + float(gl_InstanceID)) * 0.035; p *= 1.0 + w;
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); vN = vW; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vC; uniform float uT; uniform vec3 uSun; uniform float uK;
        void main(){ vec3 n = normalize(vN); float f = 1.0 - abs(dot(n, normalize(vV))); float rim = pow(f, 2.2);
          float ph = f * 6.0 + n.y * 2.0 + uT * 0.7; vec3 film = 0.5 + 0.5 * cos(6.2831 * (ph + vec3(0.0, 0.33, 0.67)));
          vec3 h = normalize(normalize(vV) + normalize(uSun)); float spec = pow(max(dot(n, h), 0.0), 90.0);
          vec3 col = mix(vC, film, 0.55) * (0.35 + rim * 1.6) + vec3(spec) * 3.0;
          gl_FragColor = vec4(col * uK, clamp(0.16 + rim * 0.75 + spec, 0.0, 1.0)); }`,
    }), MAXB);
    this.bub.frustumCulled = false; this.bub.renderOrder = 6;
    for (let i = 0; i < MAXB; i++) { this.bub.setMatrixAt(i, _d.matrix); this.bub.setColorAt(i, _c.set(0xffffff)); }
    G.scene.add(this.bub);
    this.bubN = 0;
    this.items = [];
    for (let i = 0; i < MAXP; i++) this.items.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), prev: new THREE.Vector3() });
    this.head = 0;
    this.nuke = null;
    this._trace = { e: null, nest: null, dist: 0 };
    this.ray = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.ray.frustumCulled = false; this.ray.visible = false; this.ray.renderOrder = 7; G.scene.add(this.ray);
    this.rayT = 0; this.beamAcc = 0;

    const mg = new Geo().cyl(0.9, 0.9, 5, 0xf4f7ff, { p: [0, 0, 0], seg: 10 }).cone(0.9, 2.2, 0xff4d5e, { p: [0, -3.6, 0], r: [Math.PI, 0, 0], seg: 10 })
      .box(0.12, 1.6, 1.6, 0xff4d5e, { p: [0, 2.4, 0.9] }).box(0.12, 1.6, 1.6, 0xff4d5e, { p: [0, 2.4, -0.9] }).box(1.6, 1.6, 0.12, 0xff4d5e, { p: [0.9, 2.4, 0] }).box(1.6, 1.6, 0.12, 0xff4d5e, { p: [-0.9, 2.4, 0] })
      .cyl(0.92, 0.92, 0.5, 0xffd23f, { p: [0, -1.2, 0], seg: 10 });
    this.missile = mg.mesh(MAT.shiny, false);
    this.missile.visible = false;
    G.scene.add(this.missile);
  }

  /**
   * o: { origin, dir, speed, dmg, color, owner, shell, splash, range, push, size, gravity, round,
   *      el, crit, weakMul, pierce, homing, bounce, by, item, flame, potent, perks }
   */
  fire(o) {
    const it = this.items[this.head]; this.head = (this.head + 1) % MAXP;
    it.alive = true; it.p.copy(o.origin); it.prev.copy(o.origin); it.v.copy(o.dir).multiplyScalar(o.speed);
    it.dmg = o.dmg; it.owner = o.owner; it.splash = o.splash || 0; it.grav = o.gravity ?? (o.shell ? gravityAt(o.origin.x) : 0);
    it.bubble = !!o.bubble; it.drag = o.drag || 0; it.wob = Math.random() * 6.28;
    it.life = (o.range || 120) / o.speed; it.color = o.color; it.size = o.size || 1; it.push = o.push || 0;
    it.round = !!(o.shell || o.round); it.t = 0; it.src = o.src || null;
    it.el = o.el || null; it.crit = o.crit || 0; it.weakMul = o.weakMul || 2; it.pierce = o.pierce || 0; it.homing = o.homing || 0; it.bounce = o.bounce || 0;
    it.by = o.by || (o.owner === 'player' ? 'player' : null); it.item = o.item || null; it.flame = !!o.flame; it.potent = !!o.potent; it.perks = o.perks || NO_PERKS;
    it.seen = it.pierce || it.flame || it.bounce ? [] : null; it.home = o.target || null; it.speed = o.speed;
    return it;
  }

  /** resolve one hit on a monster: weak spot, crit, element, perks */
  strike(e, s, dir, aimFrom, aimDir) {
    const G = this.G, perks = s.perks || NO_PERKS;
    let weak = false;
    const wr = e.weakPoint(_v);
    if (wr && aimFrom) {
      // was the shot lined up with the weak spot?
      _v2.copy(_v).sub(aimFrom); const along = _v2.dot(aimDir);
      weak = along > 0 && _v2.addScaledVector(aimDir, -along).lengthSq() < wr * wr;
    }
    const crit = Math.random() < (s.crit || 0) + (e.st.dazzle > 0 ? 0.2 : 0);
    const dmg = s.dmg * (weak ? s.weakMul || 2 : 1) * (crit ? 1.8 : 1);
    const dealt = e.hit(dmg, dir, s.owner, s.push || 0, { el: s.el, crit, weak, by: s.by, item: s.item, potent: s.potent });
    if (s.by === 'player') {
      if (weak) G.bus.emit('weak', e);
      if (perks.includes('leech') && dealt > 0) G.player.heal(Math.min(6, dealt * 0.03));
      if (perks.includes('chain') && !s.noChain) {
        let best = null, bd = 9;
        for (const o of G.enemies.list) { if (o === e || !o.alive || o.immune) continue; const d = o.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = o; } }
        if (best) { G.hazards.bolt(e.center(_v).clone(), best.center(_v2).clone(), s.color || 0xffffff, 0.1, 0.14, 0.1); best.hit(dealt * 0.35, dir, s.owner, 0, { el: s.el, by: s.by, item: s.item, chained: true }); }
      }
    }
    return dealt;
  }

  shock(pos, radius, dmg, owner, el) {
    const G = this.G;
    _v.copy(pos); _v.y = Math.max(heightAt(pos.x, pos.z), waterLevel(pos.x)) + 0.25;
    G.fx.ring(_v, owner === 'enemy' ? (el ? ELEMENTS[el].color : 0xd87aff) : 0x35e4ff, 0.6, radius, 0.45);
    G.fx.burst(_v, 0xffffff, 10, radius * 1.4, { size: 0.5, life: 0.4, up: 2, gravity: 10 });
    G.audio.sfx('thump', { at: pos });
    if (owner === 'enemy') {
      if (dmg > 0) {
        if (G.targetGrounded && dist2(pos.x, pos.z, G.targetPos.x, G.targetPos.z) < radius + G.targetRadius) G.hurt(dmg, pos, el);
        if (G.squad) G.squad.areaHit(pos.x, pos.z, radius, dmg * 0.5, el);
      }
    } else {
      for (const e of G.enemies.list) if (e.alive && !e.immune && e.pos.distanceTo(pos) < radius + e.rad) e.hit(dmg, _v2.copy(e.pos).sub(pos).normalize(), owner, 8, { el, by: 'player' });
    }
    G.fx.shake(clamp(1 - G.camera.position.distanceTo(pos) / 40, 0, 1) * 0.6);
  }

  /** a bubble bursts: a crown of water, a soaking for everything close by */
  soak(pos, radius, dmg, s, direct) {
    const G = this.G;
    if (G.sun) G.sun.splash(pos, 0.9 + radius * 0.16); else G.fx.ring(pos, 0x7ff4f0, 0.2, radius, 0.35);
    G.audio.sfx('impact', { at: pos, vol: 0.8, pitch: 0.92 + Math.random() * 0.2 });
    for (const e of G.enemies.list) {
      if (!e.alive || e.immune) continue;
      const d = e.center(_v).distanceTo(pos) - e.rad;
      if (d > radius) continue;
      e.soak(5);
      if (e !== direct && dmg > 0) e.hit(dmg * 0.45 * (1 - 0.5 * clamp(d / radius, 0, 1)), _v2.copy(e.pos).sub(pos).setY(0.3).normalize(), s.owner, 2, { el: s.el, by: s.by, item: s.item, potent: s.potent });
    }
    for (const n of G.enemies.nests) if (n.alive && n.core.distanceTo(pos) < radius + 4) n.hit(dmg * 0.6, s.owner);
  }

  explode(pos, radius, dmg, owner, s = {}) {
    const G = this.G, el = s.el;
    G.fx.boom(pos, radius * 0.55, el && el !== 'goo' ? ELEMENTS[el].color : owner === 'enemy' ? 0xc070ff : 0xffb04a);
    G.audio.sfx('boom', { at: pos });
    G.fx.shake(clamp(1 - G.camera.position.distanceTo(pos) / 60, 0, 1) * 0.9);
    if (owner === 'enemy') {
      if (G.targetPos.distanceTo(pos) < radius + G.targetRadius) G.hurt(dmg, pos, el);
      if (G.squad) G.squad.areaHit(pos.x, pos.z, radius, dmg * 0.5, el);
      return;
    }
    const pos2 = _p0.copy(pos);
    for (const e of G.enemies.list) {
      if (!e.alive || e.immune) continue;
      const d = e.center(_v).distanceTo(pos2) - e.rad;
      if (d < radius) e.hit(dmg * (1 - 0.6 * clamp(d / radius, 0, 1)), _v2.copy(e.pos).sub(pos2).setY(0.4).normalize(), owner, 9, { el, by: s.by, item: s.item, potent: s.potent });
    }
    for (const n of G.enemies.nests) if (n.alive && n.core.distanceTo(pos2) < radius + 5) n.hit(dmg * 0.8, owner);
  }

  /** nearest thing along a ray: monsters, nest cores, then the ground. → { e, nest, dist } */
  trace(origin, dir, range, skip) {
    const G = this.G, out = this._trace;
    out.e = null; out.nest = null; out.dist = range;
    for (const e of G.enemies.list) {
      if (!e.alive || e.immune || (skip && skip.includes(e))) continue;
      e.center(_v); _v2.copy(_v).sub(origin);
      const along = _v2.dot(dir); if (along < 0 || along > out.dist + e.rad) continue;
      const side2 = _v2.lengthSq() - along * along, rr = e.rad + 0.35;
      if (side2 < rr * rr) { const d = along - Math.sqrt(rr * rr - side2); if (d < out.dist) { out.dist = Math.max(0, d); out.e = e; } }
    }
    for (const n of G.enemies.nests) {
      if (!n.alive) continue;
      _v2.copy(n.core).sub(origin); const along = _v2.dot(dir); if (along < 0 || along > out.dist) continue;
      if (_v2.lengthSq() - along * along < 9) { out.dist = along; out.e = null; out.nest = n; }
    }
    const g = G.world.rayGround(origin, dir, out.dist);
    if (g >= 0 && g < out.dist) { out.dist = g; out.e = null; out.nest = null; }
    return out;
  }

  /** railgun: an instant line that goes through every monster */
  rail(origin, dir, s) {
    const G = this.G, range = s.range || 160;
    let end = G.world.rayGround(origin, dir, range); if (end < 0) end = range;
    if (s.by === 'player' && G.sun) G.sun.rayHit(origin, dir, end, s);
    let n = 0;
    for (const e of G.enemies.list) {
      if (!e.alive || e.immune) continue;
      e.center(_v); _v2.copy(_v).sub(origin);
      const along = _v2.dot(dir); if (along < 0 || along > end + e.rad) continue;
      const rr = e.rad + 0.6;
      if (_v2.lengthSq() - along * along < rr * rr) { this.strike(e, s, dir, origin, dir); n++; }
    }
    for (const nest of G.enemies.nests) { if (!nest.alive) continue; _v2.copy(nest.core).sub(origin); const along = _v2.dot(dir); if (along > 0 && along < end && _v2.lengthSq() - along * along < 12) nest.hit(s.dmg * 1.5, s.owner); }
    _p0.copy(origin).addScaledVector(dir, end);
    G.hazards.bolt(origin.clone(), _p0.clone(), s.color, 0.16, 0.3, 0);
    G.hazards.bolt(origin.clone(), _p0.clone(), 0xffffff, 0.06, 0.4, 0);
    G.fx.flash(_p0, s.color, 3, 0.2, 20); G.fx.burst(_p0, s.color, 12, 9, { size: 0.5, life: 0.4 });
    return n;
  }

  /** arc caster: lightning that hops between monsters */
  arc(origin, dir, s, first) {
    const G = this.G, hits = [];
    let e = first || this.trace(origin, dir, s.range || 42).e, from = origin.clone(), dmg = s.dmg;
    if (!e && s.by === 'player' && G.sun) { const ld = G.sun.rayHit(origin, dir, s.range || 42, s); if (ld >= 0) { G.hazards.bolt(from, _p0.copy(origin).addScaledVector(dir, ld).clone(), s.color, 0.12, 0.16, 0.12); return 0; } }
    if (!e) { _p0.copy(origin).addScaledVector(dir, 14).add(_v.set(rand(-2, 2), rand(-1, 2), rand(-2, 2))); G.hazards.bolt(from, _p0.clone(), s.color, 0.1, 0.14, 0.16); return 0; }
    for (let hop = 0; e && hop <= (s.chain || 4); hop++) {
      hits.push(e);
      const to = e.center(_v).clone();
      G.hazards.bolt(from, to, hop ? s.color : 0xffffff, hop ? 0.11 : 0.17, 0.18, 0.14);
      _d.position.copy(to); this.strike(e, { ...s, dmg, noChain: true }, _v2.copy(to).sub(from).normalize(), hop ? null : origin, dir);
      dmg *= 0.78; from = to;
      let best = null, bd = 12;
      for (const o of G.enemies.list) { if (!o.alive || o.immune || hits.includes(o)) continue; const d = o.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = o; } }
      e = best;
    }
    return hits.length;
  }

  /** held beam: call every frame while the trigger is down */
  beamTick(origin, dir, s, dt) {
    const G = this.G, r = this.trace(origin, dir, s.range || 55), b = this.ray;
    _p0.copy(origin).addScaledVector(dir, r.dist);
    b.visible = true; b.position.copy(origin); b.lookAt(_p0);
    const w = 0.05 + Math.sin(G.time * 60) * 0.012;
    b.scale.set(w, w, r.dist); b.material.color.set(s.color).multiplyScalar(GFX.hdr ? 3.5 : 1.2);
    this.rayT = 0.06;
    G.fx.spark(_p0.x, _p0.y, _p0.z, s.color, 1.3 + Math.random(), 0.2);
    this.beamAcc += dt;
    if (this.beamAcc >= 0.125) {
      const k = this.beamAcc; this.beamAcc = 0;
      if (!r.e && !r.nest && s.by === 'player' && G.sun) G.sun.rayHit(origin, dir, r.dist + 0.7, s);
      if (r.e) this.strike(r.e, { ...s, dmg: s.dmg * k }, dir, origin, dir);
      else if (r.nest) r.nest.hit(s.dmg * k * 1.5, s.owner);
      else G.fx.burst(_p0, s.color, 3, 4, { size: 0.4, life: 0.3 });
    }
  }

  // ---------- the big one ----------
  launchNuke(target) {
    if (this.nuke) return false;
    const G = this.G;
    const start = new THREE.Vector3(target.x + 70, target.y + 280, target.z - 50);
    this.nuke = { t: 0, phase: 0, target: target.clone(), start, beep: 0, emit: 0, kills: 0 };
    this.missile.visible = true; this.missile.position.copy(start);
    _q.setFromUnitVectors(_v.set(0, -1, 0), _v2.copy(target).sub(start).normalize());
    this.missile.quaternion.copy(_q);
    G.audio.sfx('siren');
    return true;
  }

  _nuke(dt) {
    const n = this.nuke, G = this.G, fx = G.fx, FALL = 2.3;
    n.t += dt;
    if (n.phase === 0) {
      const k = Math.min(1, n.t / FALL);
      this.missile.position.lerpVectors(n.start, n.target, k * k);
      n.beep -= dt;
      if (n.beep <= 0) { n.beep = 0.32; fx.ring(_v.copy(n.target).setY(n.target.y + 0.4), 0xff4d5e, NUKE.radius * 0.9, 2, 0.32); G.audio.sfx('beep', { pitch: 1 + k }); }
      fx.puff(this.missile.position, _v.set(rand(-1, 1), rand(1, 3), rand(-1, 1)), 1.4, 0.7, 0xfff2c0, 0x888899, 1.5, -1, 1);
      fx.spark(this.missile.position.x, this.missile.position.y + 3, this.missile.position.z, 0xffa040, 4, 0.25);
      if (k >= 1) { n.phase = 1; n.t = 0; this.missile.visible = false; this._detonate(n); }
      return;
    }
    // mushroom cloud
    n.emit -= dt;
    const p = n.target;
    if (n.t < 2.3 && n.emit <= 0) {
      n.emit = 0.03;
      _v.set(p.x + rand(-4, 4), p.y + 2 + n.t * 10, p.z + rand(-4, 4));
      fx.puff(_v, _v2.set(rand(-1, 1), 20, rand(-1, 1)), rand(4.5, 6.5), rand(2.6, 3.6), n.t < 0.6 ? 0xfff0b0 : 0xffb060, 0x5a4c58, 0.7, -1.5, 0.7);
      if (n.t > 0.45) {
        const a = rand(TAU), r = rand(4, 16), hgt = Math.min(62, 18 + n.t * 26);
        _v.set(p.x + Math.cos(a) * r, p.y + hgt + rand(-3, 3), p.z + Math.sin(a) * r);
        fx.puff(_v, _v2.set(Math.cos(a) * 8, 5, Math.sin(a) * 8), rand(6.5, 9.5), rand(3.2, 4.6), n.t < 1 ? 0xffe090 : 0xff9a50, 0x6a5864, 0.6, -0.6, 0.8);
      }
      if (n.t < 0.7) for (let i = 0; i < 3; i++) {
        const a = rand(TAU), r = 6 + n.t * 80;
        _v.set(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); _v.y = Math.max(heightAt(_v.x, _v.z), 0) + 1;
        fx.puff(_v, _v2.set(Math.cos(a) * 16, 2, Math.sin(a) * 16), rand(2.5, 4), rand(0.9, 1.5), 0xf2e2b8, 0x9a8f88, 1.2, -1, 1.5);
      }
    }
    if (n.t > 7) this.nuke = null;
  }

  _detonate(n) {
    const G = this.G, fx = G.fx, p = n.target;
    G.audio.sfx('nuke');
    G.ui.whiteout();
    G.haptic([60, 40, 200]);
    fx.shake(1.6);
    fx.flash(p, 0xfff6d0, 46, 0.9, 400);
    fx.ring(_v.copy(p).setY(p.y + 0.6), 0xffffff, 4, NUKE.radius * 1.25, 1.1);
    fx.ring(_v.copy(p).setY(p.y + 1.2), 0xffb060, 2, NUKE.radius * 0.9, 1.6);
    fx.burst(p, 0xffd070, 60, 60, { size: 2.2, life: 1.4, up: 20, gravity: 14, spread: 4 });
    fx.debris(p, 0x6a5864, 40, 34, { size: 0.7, life: 2.2 });
    let kills = 0;
    for (const e of G.enemies.list) {
      if (!e.alive) continue;
      const d = e.pos.distanceTo(p);
      if (d > NUKE.radius) continue;
      if (e.boss) { if (!e.immune) e.hit(Math.min(NUKE.dmg * (1 + G.save.cores.length * 0.5), e.maxHp * 0.25), _v.set(0, 1, 0), 'nuke', 0); }
      else { e.hit(99999, _v.copy(e.pos).sub(p).setY(2).normalize(), 'nuke', 20); kills++; }
    }
    for (const nest of G.enemies.nests) if (nest.alive && nest.core.distanceTo(p) < NUKE.radius) nest.hit(NUKE.dmg, 'nuke');
    let shield = false;
    if (G.world.shieldUp && dist2(p.x, p.z, POI.crater[0], POI.crater[1]) < 96 + NUKE.radius * 0.8) shield = true;
    G.bus.emit('nuke', { kills, pos: p, shield });
  }

  // ---------- per frame ----------
  update(dt) {
    const G = this.G, world = G.world, enemies = G.enemies.list;
    let any = false;
    const hadBub = this.bubN; this.bubN = 0;
    for (let i = 0; i < MAXP; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      any = true;
      it.prev.copy(it.p);
      it.v.y -= it.grav * dt;
      if (it.drag) {
        // a soap bubble is almost all air: drag eats its speed within a second, then the wind carries it
        const sp = it.v.length(), w = GFX.u.wind.value, floor = 9;
        if (sp > floor) it.v.multiplyScalar(Math.max(floor / sp, 1 - it.drag * dt));
        it.v.x += w.x * w.z * 5 * dt; it.v.z += w.y * w.z * 5 * dt;
      }
      it.p.addScaledVector(it.v, dt);
      it.life -= dt; it.t += dt;
      let dead = it.life <= 0, hitEnemy = null;
      const p = it.p, q = it.prev;

      // seekers bend toward their target
      if (it.homing) {
        let tx, ty, tz;
        if (it.owner === 'enemy') { tx = G.targetPos.x; ty = G.targetPos.y; tz = G.targetPos.z; }
        else { if (!it.home || !it.home.alive || it.home.immune) { it.home = null; let bd = 60; for (const e of enemies) { if (!e.alive || e.immune) continue; const d = e.pos.distanceTo(p); if (d < bd) { bd = d; it.home = e; } } } if (it.home) { it.home.center(_v); tx = _v.x; ty = _v.y; tz = _v.z; } }
        if (tx !== undefined) { _v2.set(tx - p.x, ty - p.y, tz - p.z).normalize().multiplyScalar(it.speed); it.v.lerp(_v2, Math.min(1, it.homing * dt * (it.owner === 'enemy' ? Math.min(1, it.t) : 2.2))); it.v.setLength(it.speed); }
        if (it.owner !== 'enemy' && it.t < 0.25) it.speed = Math.min(it.speed + 90 * dt, 70);
      }
      if (it.owner !== 'enemy') {
        for (const e of enemies) {
          if (!e.alive || e.immune || (it.seen && it.seen.includes(e))) continue;
          e.center(_v);
          const rr = e.rad + 0.3 + it.size * (it.flame ? 0.5 : 0.12);
          if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, _v.x, _v.y, _v.z) < rr * rr) { hitEnemy = e; break; }
        }
        if (!hitEnemy && G.sun && it.owner !== 'bolt' && G.sun.hitSegment(q, p, it)) { dead = true; it.splash = 0; it.popped = true; }
        if (hitEnemy) {
          _nd.copy(it.v).normalize();
          this.strike(hitEnemy, it, _nd, q, _nd);
          if (it.flame) it.seen.push(hitEnemy);
          else if (it.bounce > 0) {
            // ricochet to the nearest other monster
            it.bounce--; it.seen.push(hitEnemy); it.life = Math.max(it.life, 1.2);
            let best = null, bd = 26;
            for (const e of enemies) { if (!e.alive || e.immune || it.seen.includes(e)) continue; const d = e.pos.distanceTo(p); if (d < bd) { bd = d; best = e; } }
            if (best) { best.center(_v); it.v.set(_v.x - p.x, _v.y - p.y, _v.z - p.z).setLength(it.speed); G.audio.sfx('ring', { at: p, pitch: 1.6, vol: 0.4 }); }
            else dead = true;
          } else if (it.pierce > 0) { it.pierce--; it.seen.push(hitEnemy); }
          else dead = true;
        } else {
          for (const n of G.enemies.nests) {
            if (!n.alive) continue;
            const inCore = segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, n.core.x, n.core.y, n.core.z) < 12;
            const inMound = dist2(p.x, p.z, n.pos.x, n.pos.z) < 5.2 && p.y < n.pos.y + 5;
            if (inCore || inMound) { n.hit(it.dmg * (inCore ? 1.5 : 1) * (it.flame ? 0.5 : 1), it.owner); dead = true; if (!it.splash) G.fx.burst(p, 0xff8af0, 6, 6, { size: 0.5, life: 0.3 }); break; }
          }
        }
        if (!dead && world.shieldUp) {
          const dx = p.x - POI.crater[0], dz = p.z - POI.crater[1];
          if (dx * dx + p.y * p.y + dz * dz < 96 * 96) { dead = true; world.shieldMat.uniforms.uHit.value = 1; G.fx.burst(p, 0xd87aff, 8, 5, { size: 0.6, life: 0.4 }); G.audio.sfx('shield', { at: p }); G.nudge('shieldShot'); }
        }
      } else {
        const tp = G.targetPos;
        const rr = G.targetRadius + 0.35 * it.size;
        if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, tp.x, tp.y, tp.z) < rr * rr) { if (!it.splash) G.hurt(it.dmg, q, it.el); dead = true; G.fx.burst(p, it.color, 8, 5, { size: 0.5, life: 0.3 }); }
        else if (G.squad) for (const m of G.squad.active) { if (m.down) continue; if (segPointDistSq(q.x, q.y, q.z, p.x, p.y, p.z, m.aim.x, m.aim.y, m.aim.z) < 0.8) { if (!it.splash) m.hurt(it.dmg, q, it.el); dead = true; G.fx.burst(p, it.color, 6, 5, { size: 0.5, life: 0.3 }); break; } }
      }
      if (!dead) {
        const gy = Math.max(heightAt(p.x, p.z), waterLevel(p.x));
        if (p.y < gy) {
          p.y = gy + 0.1;
          if (it.bounce > 0 && it.v.y < 0) { it.v.y = Math.abs(it.v.y) * 0.8 + 2; it.bounce--; }
          else { dead = true; if (!it.splash && !it.flame) { G.fx.burst(p, it.color, 5, 4, { size: 0.4, life: 0.3, up: 2 }); } }
        }
        else if (world.blocked(p.x, p.y, p.z)) { dead = true; if (!it.splash) G.fx.burst(p, it.color, 5, 4, { size: 0.4, life: 0.3 }); }
      }
      if (dead) {
        if (it.bubble) { if (!it.popped) this.soak(p, it.splash * (it.perks.includes('giant') ? 1.35 : 1), it.dmg, it, hitEnemy); }
        else if (it.splash && it.life > 0) this.explode(p, it.splash * (it.perks.includes('giant') ? 1.35 : 1), it.dmg, it.owner, it);
        it.alive = false; it.popped = false;
        _d.scale.setScalar(0); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix); this.balls.setMatrixAt(i, _d.matrix);
        continue;
      }
      // draw
      if (it.bubble) {
        if (this.bubN < MAXB) {
          const grow = Math.min(1, it.t * 9), wob = 1 + Math.sin(it.t * 26 + it.wob) * 0.07 * Math.max(0, 1 - it.t * 1.6);
          _d.position.copy(p); _d.quaternion.identity(); _d.scale.set(0.2 * it.size * grow * wob, 0.2 * it.size * grow / wob, 0.2 * it.size * grow * wob); _d.updateMatrix();
          this.bub.setMatrixAt(this.bubN, _d.matrix); this.bub.setColorAt(this.bubN, _c.set(it.color)); this.bubN++;
        }
        if (it.t < 0.5 && Math.random() < 0.5) G.fx.spark(p.x + rand(-0.1, 0.1), p.y + rand(-0.1, 0.1), p.z + rand(-0.1, 0.1), 0xbffbff, 0.35, 0.35);
        _d.scale.setScalar(0); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix); this.balls.setMatrixAt(i, _d.matrix);
        continue;
      }
      if (it.flame) {
        const k = it.t * 1.6;
        if (Math.random() < 0.8) G.fx.puff(p, _v.copy(it.v).multiplyScalar(0.25), 0.5 + k * 2.4, 0.28, it.t < 0.2 ? 0xfff2c0 : it.color, 0x552010, 1.6, -4, 1);
        it.size = 1 + k * 5;
        _d.scale.setScalar(0); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix);
        continue;
      }
      _d.position.copy(p);
      _d.quaternion.setFromUnitVectors(_z, _v.copy(it.v).normalize());
      if (it.round) {
        _d.scale.set(it.size * 2.6, it.size * 2.6, it.size * 0.5); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix);
        _d.scale.setScalar(it.size * 0.2); _d.updateMatrix(); this.balls.setMatrixAt(i, _d.matrix);
        this.balls.setColorAt(i, _c.set(it.color).lerp(_w, 0.35));
        if (Math.random() < 0.7) G.fx.spark(p.x, p.y, p.z, it.color, 0.9 * it.size, 0.28);
      } else { _d.scale.set(it.size, it.size, it.size * Math.min(1, it.t * 14)); _d.updateMatrix(); this.im.setMatrixAt(i, _d.matrix); }
      this.im.setColorAt(i, _c.set(it.color));
    }
    if (any || this._dirty) { this.im.instanceMatrix.needsUpdate = true; this.im.instanceColor.needsUpdate = true; this.balls.instanceMatrix.needsUpdate = true; this.balls.instanceColor.needsUpdate = true; }
    this._dirty = any;
    if (this.bubN || hadBub) { for (let i = this.bubN; i < hadBub; i++) { _d.scale.setScalar(0); _d.updateMatrix(); this.bub.setMatrixAt(i, _d.matrix); } this.bub.count = Math.max(this.bubN, 1); this.bub.instanceMatrix.needsUpdate = true; this.bub.instanceColor.needsUpdate = true; if (!this.bubN) { _d.scale.setScalar(0); _d.updateMatrix(); this.bub.setMatrixAt(0, _d.matrix); } }
    if (this.nuke) this._nuke(dt);
    if (this.rayT > 0) { this.rayT -= dt; if (this.rayT <= 0) { this.ray.visible = false; this.beamAcc = 0; } }
  }
}
