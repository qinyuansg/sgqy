// ─────────────────────────────────────────────────────────────
// input — touch first (floating stick + drag-to-look + big buttons),
// with keyboard / mouse and gamepads for desktop
// ─────────────────────────────────────────────────────────────
import { clamp } from './util.js';

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lf', ArrowLeft: 'lf', KeyD: 'rt', ArrowRight: 'rt',
};
const ACTIONS = { KeyE: 'use', KeyQ: 'nuke', KeyR: 'swap', Tab: 'swap', KeyV: 'call', Escape: 'menu', KeyM: 'menu', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash', KeyG: 'order', KeyT: 'squad', KeyB: 'view', KeyN: 'map' };
// standard gamepad buttons → actions (pressed once)
const PAD = { 1: 'dash', 2: 'use', 3: 'swap', 4: 'order', 5: 'squad', 8: 'map', 9: 'menu', 12: 'nuke', 13: 'call', 11: 'view' };

export class Input {
  constructor(root, canvas) {
    this.root = root; this.canvas = canvas;
    this.move = { x: 0, y: 0 };
    this.lookX = 0; this.lookY = 0;
    this.fire = false; this.jump = false; this.down = false;
    this.pressed = new Set();
    this.keys = {};
    this.enabled = false;
    this.touch = false;
    this.locked = false;
    this.sens = 1;
    this.stickId = null; this.lookId = null; this.fireIds = new Set();
    this.stickEl = document.getElementById('stick'); this.knobEl = document.getElementById('stickKnob');
    this.sx = 0; this.sy = 0; this.lx = 0; this.ly = 0;
    this.mouseFire = false; this.keyFire = false; this.btnFire = false; this.padFire = false; this.padJump = false; this.padDown = false; this.padPrev = []; this.pad = false;
    this._bind();
  }

  _bind() {
    const root = this.root;
    root.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 2) { if (!this.locked) { this.lookId = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; } return; }   // right-drag: look without firing
        if (e.button !== 0) return;
        this.mouseFire = true;
        if (!this.locked) { this.lookId = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; this._lock(); }
        return;
      }
      this.touch = true; document.body.classList.add('touch');
      const r = root.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < r.width * 0.42 && this.stickId === null) {
        this.stickId = e.pointerId; this.sx = x; this.sy = y;
        this.stickEl.style.left = x + 'px'; this.stickEl.style.top = y + 'px'; this.stickEl.classList.add('on');
        this.knobEl.style.transform = 'translate(-50%,-50%)';
      } else if (this.lookId === null) { this.lookId = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; }
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse' && this.locked) { this.lookX += e.movementX * 0.0023 * this.sens; this.lookY += e.movementY * 0.0023 * this.sens; return; }
      if (e.pointerId === this.stickId) {
        const r = this.root.getBoundingClientRect();
        let dx = e.clientX - r.left - this.sx, dy = e.clientY - r.top - this.sy;
        const R = 56, d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        this.move.x = dx / R; this.move.y = -dy / R;
        this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (e.pointerId === this.lookId) {
        const k = (e.pointerType === 'mouse' ? 0.004 : 0.0056) * this.sens;
        this.lookX += (e.clientX - this.lx) * k; this.lookY += (e.clientY - this.ly) * k;
        this.lx = e.clientX; this.ly = e.clientY;
      }
    });
    const up = (e) => {
      if (e.pointerType === 'mouse') { this.mouseFire = false; if (e.pointerId === this.lookId) this.lookId = null; }
      if (e.pointerId === this.stickId) { this.stickId = null; this.move.x = this.move.y = 0; this.stickEl.classList.remove('on'); }
      if (e.pointerId === this.lookId) this.lookId = null;
      if (this.fireIds.delete(e.pointerId)) this.btnFire = this.fireIds.size > 0;
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('wheel', (e) => { if (this.enabled && Math.abs(e.deltaY) > 4) this.pressed.add(e.deltaY > 0 ? 'swap' : 'swapPrev'); }, { passive: true });

    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; if (this.locked) this.lookId = null; });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (ACTIONS[e.code]) this.pressed.add(ACTIONS[e.code]);
      if (e.code === 'Space') { this.pressed.add('jump'); e.preventDefault(); }
      if (e.code === 'KeyF') this.keyFire = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; if (e.code === 'KeyF') this.keyFire = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseFire = this.keyFire = false; });
  }

  _lock() {
    try { const p = this.canvas.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch { /* frame may refuse; drag-look still works */ }
  }
  unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* ignore */ } }

  /** hold button: also lets the same finger drag the camera (fire + aim with one thumb) */
  hold(el, name, alsoLook = false) {
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      if (!this.enabled) return;
      this.touch = e.pointerType !== 'mouse' || this.touch;
      el.classList.add('down');
      if (name === 'fire') { this.fireIds.add(e.pointerId); this.btnFire = true; }
      else { this[name + 'Btn'] = true; if (name === 'jump') this.pressed.add('jump'); }
      el._pid = e.pointerId;
      if (alsoLook && this.lookId === null && e.pointerType !== 'mouse') { this.lookId = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; }
    });
    const up = (e) => { if (el._pid !== e.pointerId) return; el._pid = null; el.classList.remove('down'); if (name !== 'fire') this[name + 'Btn'] = false; };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  tap(el, action) {
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (this.enabled) { this.pressed.add(action); el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 140); } });
  }

  /** call once per frame before reading */
  poll() {
    const k = this.keys;
    if (this.stickId === null) {
      this.move.x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      this.move.y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      const l = Math.hypot(this.move.x, this.move.y); if (l > 1) { this.move.x /= l; this.move.y /= l; }
    }
    this._pad();
    this.fire = this.btnFire || this.mouseFire || this.keyFire || this.padFire;
    this.jump = !!(this.jumpBtn || k.Space || this.padJump);
    this.down = !!(this.downBtn || k.ShiftLeft || k.KeyC || this.padDown);
    this.lookY = clamp(this.lookY, -0.5, 0.5);
  }
  /** gamepad: left stick moves, right stick looks, RT fires, A jumps */
  _pad() {
    this.padFire = this.padJump = this.padDown = false;
    let gp = null;
    try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected && g.mapping === 'standard') { gp = g; break; } } catch { return; }
    if (!gp) return;
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82), b = gp.buttons, on = (i) => !!(b[i] && (b[i].pressed || b[i].value > 0.4));
    const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (lx || ly || rx || ry || b.some((x) => x.pressed)) this.pad = true;
    if (!this.enabled) { this.padPrev = b.map((x) => x.pressed); return; }
    if (this.stickId === null && (lx || ly)) { this.move.x = lx; this.move.y = -ly; }
    this.lookX += rx * Math.abs(rx) * 0.045 * this.sens; this.lookY += ry * Math.abs(ry) * 0.032 * this.sens;
    this.padFire = on(7); this.padJump = on(0); this.padDown = on(6);
    for (const i in PAD) if (on(i) && !this.padPrev[i]) this.pressed.add(PAD[i]);
    if (on(0) && !this.padPrev[0]) this.pressed.add('jump');
    this.padPrev = b.map((x, i) => on(i));
  }
  take(a) { return this.pressed.delete(a); }
  endFrame() { this.pressed.clear(); this.lookX = 0; this.lookY = 0; }
  reset() { this.move.x = this.move.y = 0; this.btnFire = this.mouseFire = this.keyFire = false; this.fireIds.clear(); this.jumpBtn = this.downBtn = false; this.stickId = this.lookId = null; this.stickEl.classList.remove('on'); this.pressed.clear(); this.keys = {}; }
}
