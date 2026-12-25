// ─────────────────────────────────────────────────────────────
// companion — Pip, the rescue robot. Follows you, talks to you,
// and gains abilities from the modules you build.
// Body, hover loop and victory cheer come from the Sunwake pack
// (Pip.glb); if that file is missing the old built-in robot is used.
// ─────────────────────────────────────────────────────────────
import * as THREE from './vendor/three.module.js';
import { PAINTS } from './config.js';
import { damp, dampAngle, rand, clamp } from './util.js';
import { heightAt } from './world.js';
import * as Models from './models.js';
import { spawn } from './assets.js';

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _d = new THREE.Vector3();
const TRIM = new THREE.Color().setRGB(1, 0.168, 0.012);      // the pack's own apricot enamel (linear)

export class Bolt {
  constructor(G) {
    this.G = G;
    // Pip's orange shell parts sit on their own material so paint jobs can recolour them
    this.pip = spawn('Pip', {
      variant: 'buddy', own: true,
      part: (n) => (/Apricot|Orange/.test(n) ? 'E' : ''),
      recolor: { 'Apricot | shell': { color: new THREE.Color(1, 1, 1) }, 'Orange | rubber': { color: new THREE.Color(0.58, 0.58, 0.58) } },
    });
    if (this.pip) {
      this.mesh = new THREE.Group(); this.mesh.add(this.pip.root);
      this.pip.root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
      this.pip.play('Idle_Hover', { fade: 0 });
      this.face = this.pip.node('Expression');
      const helmet = this.pip.node('Helmet');
      const hat = new THREE.Group(); hat.position.set(0, 0.165, 0); hat.scale.setScalar(0.6); helmet.add(hat);
      this.parts = { hat };
      // soft glow under the jets so Pip lights the ground he hovers over
      this.jet = new THREE.PointLight(0x5ff0e0, 0, 4.5, 2); this.jet.position.set(0, 0.12, 0); this.mesh.add(this.jet);
    } else {
      this.mesh = Models.bolt();
      this.parts = this.mesh.userData;
    }
    G.scene.add(this.mesh);
    this.pos = new THREE.Vector3().copy(G.player.pos).add(_v.set(1.5, 2, -2));
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.t = 0; this.blink = 2; this.mood = 0; this.cool = 1; this.joy = 0; this.cheerT = 0; this.lean = 0; this.chirpT = 0; this.idleT = 0;
    this.bubble = document.getElementById('boltSay'); this.bubbleText = document.getElementById('boltSayText');
    this.sayT = 0; this.queue = [];
    this.applyCosmetics();
  }

  applyCosmetics() {
    const c = this.G.save.cosmetics, paint = PAINTS[c.paint] || PAINTS.sun;
    this.rainbow = c.paint === 'rainbow';
    if (!this.rainbow) Models.ACCENT.color.set(paint.hex);
    if (this.pip && this.pip.parts.E) { if (c.paint === 'sun') this.pip.parts.E.color.copy(TRIM); else if (!this.rainbow) this.pip.parts.E.color.set(paint.hex); }
    const hat = this.parts.hat;
    while (hat.children.length) hat.remove(hat.children[0]);
    const h = Models.hat(c.hat);
    if (h) hat.add(h);
  }

  /** speech bubble. Short, friendly lines only. */
  say(text, dur = 4.2, urgent = false) {
    if (urgent) { this.queue.length = 0; this.sayT = 0; }
    if (this.sayT > 0) { if (this.queue.length < 2 && this.queue[this.queue.length - 1]?.text !== text && this.current !== text) this.queue.push({ text, dur }); return; }
    this.current = text;
    this.bubbleText.textContent = text;
    this.bubble.classList.add('on');
    this.sayT = dur; this.joy = 0.6;
    this.G.audio.sfx('bolt', { at: this.pos });
  }
  /** a full-body celebration (plays the pack's Rescue_Cheer clip) */
  cheer(big = false) {
    this.joy = 1.2;
    if (this.pip && this.cheerT <= 0) { this.pip.play('Rescue_Cheer', { loop: false, fade: 0.15, hold: true }); this.cheerT = 1.6; }
    if (big || this.chirpT <= 0) { this.G.audio.sfx('pip', { at: this.pos, vol: big ? 1 : 0.7 }); this.chirpT = 2.5; }
  }

  update(dt) {
    const G = this.G, p = G.player, cam = G.camera;
    this.t += dt; this.chirpT -= dt;
    if (this.rainbow) { Models.ACCENT.color.setHSL((this.t * 0.25) % 1, 0.95, 0.6); if (this.pip) this.pip.parts.E.color.copy(Models.ACCENT.color); }

    // hover spot: ahead and to the left of whatever the hero is doing
    const veh = G.vehicle, pip = this.pip;
    cam.getWorldDirection(_f); _f.y = 0; _f.normalize();
    _r.set(-_f.z, 0, _f.x);
    if (veh) _v.copy(veh.pos).addScaledVector(_r, veh.radius + 2.2).addScaledVector(_f, 2);
    else if (pip) _v.copy(p.eye).addScaledVector(_f, 2.5).addScaledVector(_r, -1.25);          // on foot: close by, clear of the tool hand
    else _v.copy(p.eye).addScaledVector(_f, 3.9).addScaledVector(_r, -2.3);
    _v.y += (veh ? 2.4 : pip ? -0.62 : 0.2) + Math.sin(this.t * 2.1) * (pip ? 0.03 : 0.12);
    const minY = Math.max(heightAt(_v.x, _v.z), 0) + (pip ? 0.35 : 0.9);
    if (_v.y < minY) _v.y = minY;
    if (this.pos.distanceTo(_v) > 60) this.pos.copy(_v);
    const k = veh ? 6 : 4.2, px = this.pos.x, pz = this.pos.z;
    this.pos.x = damp(this.pos.x, _v.x, k, dt); this.pos.y = damp(this.pos.y, _v.y, k, dt); this.pos.z = damp(this.pos.z, _v.z, k, dt);
    const spd = Math.hypot(this.pos.x - px, this.pos.z - pz) / Math.max(dt, 1e-4);

    // look at the nearest monster, else glance at the hero
    let target = null, td = 34;
    for (const e of G.enemies.list) { if (!e.alive || e.immune || e.tutorial && !G.has('laser')) continue; const d = e.pos.distanceTo(this.pos); if (d < td) { td = d; target = e; } }
    if (target && this.sayT <= 0) _d.copy(target.pos).sub(this.pos);
    else if (G.sun && G.sun.focus && this.sayT <= 0) _d.copy(G.sun.focus).sub(this.pos);       // watch the sun lock the hero is working on
    else if (this.sayT > 0 && !veh) _d.copy(p.eye).sub(this.pos);                   // talk to the hero's face
    else if (!veh && this.idleT > 1.4) _d.copy(p.eye).sub(this.pos);                // nothing going on: turn round and keep the hero company
    else _d.copy(p.eye).sub(this.pos).addScaledVector(_f, 5);
    this.idleT = !target && spd < 0.6 && Math.hypot(p.vel.x, p.vel.z) < 0.5 ? this.idleT + dt : 0;
    this.yaw = dampAngle(this.yaw, Math.atan2(_d.x, _d.z), 7, dt);
    this.mood = damp(this.mood, target ? 1 : 0, 5, dt);
    this.joy = Math.max(0, this.joy - dt);

    // laser eye
    this.cool -= dt;
    if (target && G.has('laser') && this.cool <= 0 && !G.calm) {
      const smart = G.has('brain'), int = G.save.skills.int;
      this.cool = (int >= 6 ? 0.5 : 0.95) * (smart ? 0.85 : 1);
      target.center(_d);
      _v.copy(this.pos); if (pip) _v.y += 0.42;
      if (smart && target.vel) _d.addScaledVector(target.vel, td / 80);
      _d.sub(_v).normalize();
      G.combat.fire({ origin: _v, dir: _d, speed: 80, dmg: (9 + int * 1.6) * (smart ? 1.8 : 1), color: Models.ACCENT.color.getHex(), owner: 'bolt', range: 45, size: 0.8, push: 1 });
      G.audio.sfx('pew', { vol: 0.35, pitch: 1.5, at: this.pos });
      this.joy = 0.15;
    }

    // animate
    const m = this.mesh;
    m.position.copy(this.pos);
    this.blink -= dt;
    let ey = 1, ex = 1;
    if (this.blink < 0.12) { ey = 0.12; if (this.blink < 0) this.blink = rand(2, 5); }
    if (pip) {
      // real size (0.61 m); he leans into his flight like a small drone
      m.scale.setScalar(veh ? 1.6 : 1);
      this.lean = damp(this.lean, clamp(spd * 0.05, 0, 0.45), 5, dt);
      m.rotation.set(this.lean, this.yaw, Math.sin(this.t * 1.3) * 0.03, 'YXZ');
      if (this.cheerT > 0) { this.cheerT -= dt; if (this.cheerT <= 0) pip.play('Idle_Hover', { fade: 0.3 }); }
      pip.update(dt);
      if (this.joy > 0 && this.cheerT <= 0) m.position.y += Math.abs(Math.sin(this.joy * 14)) * 0.05;
      if (this.face && ey < 1) this.face.scale.y *= ey;                       // blink on top of the clip's own expression track
      this.jet.intensity = (G.lowPower ? 0 : 1.4) * (0.8 + Math.sin(this.t * 9) * 0.2);
    } else {
      const parts = this.parts;
      m.scale.setScalar(veh ? 1 : 0.8);
      m.rotation.set(Math.sin(this.t * 1.7) * 0.06 + this.vel.z * 0.01, this.yaw, Math.sin(this.t * 1.3) * 0.08);
      if (this.joy > 0) { ey = 0.45; ex = 1.25; m.position.y += Math.abs(Math.sin(this.joy * 14)) * 0.18; }
      else if (this.mood > 0.5) { ey = Math.min(ey, 0.7); ex = 1.1; }
      parts.eyes.scale.set(ex, ey, 1);
      parts.handL.position.y = -0.22 + Math.sin(this.t * 3) * 0.05; parts.handR.position.y = -0.22 + Math.cos(this.t * 3) * 0.05;
      parts.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
    }
    this.parts.hat.rotation.y = this.G.save.cosmetics.hat === 'cap' ? this.t * 6 : 0;

    // speech bubble follows Pip on screen
    if (this.sayT > 0) {
      this.sayT -= dt;
      _v.copy(this.pos); _v.y += pip ? 0.72 : 0.75; _v.project(cam);
      const w = G.ui.w, h = G.ui.h;
      const on = _v.z < 1;
      const x = clamp(((_v.x + 1) / 2) * w, 140, w - 140), left = x < 400 && G.squad.active.length > 0;      // keep clear of the squad plates
      const y = clamp(((1 - _v.y) / 2) * h, h > w ? (left ? 340 : 215) : (left ? Math.min(250, h * 0.62) : 150), h - 150);
      this.bubble.style.transform = `translate(${on ? x : w / 2}px, ${on ? y : h * 0.3}px) translate(-50%, -100%)`;
      if (this.sayT <= 0) { this.bubble.classList.remove('on'); this.current = null; }
    } else if (this.queue.length) { const q = this.queue.shift(); this.say(q.text, q.dur); }
  }
}
