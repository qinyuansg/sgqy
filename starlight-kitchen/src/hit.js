/* Starlight Kitchen: tap targets. Every 3D thing the player can touch gets an invisible button that follows it on
   screen. Buttons are generous (small fingers), work with a keyboard, and react on press rather than on release. */
import * as THREE from 'three';
import { project, pxPerUnit } from './engine.js';

const list = new Set(), _v = new THREE.Vector3(), _p = {};
let layer = null;

function place(h) {
  if (h.at) h.at(_v); else h.obj.getWorldPosition(_v);
  _v.y += h.dy;
  project(_v, _p);
  const size = Math.max(h.min, h.r * 2 * pxPerUnit(_v));
  if (Math.abs(size - h.size) > 1) { h.size = size; h.el.style.width = h.el.style.height = size.toFixed(0) + 'px'; }
  h.el.style.transform = `translate(${(_p.x - h.size / 2).toFixed(1)}px, ${(_p.y - h.size / 2).toFixed(1)}px)`;
  h.el.style.visibility = _p.behind ? 'hidden' : '';
}

export const HIT = {
  list,
  /* obj: a THREE.Object3D to follow, or at(out): a function that writes a world position.  r: radius in world units */
  add({ id, obj = null, at = null, r = .2, dy = 0, min = 72, tag = null, label = '', onTap }) {
    layer = layer || document.getElementById('hits');
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'hit'; el.dataset.id = id;
    if (label) el.setAttribute('aria-label', label);
    if (tag) el.innerHTML = `<svg class="tag ${tag.cls || ''}"><use href="#i-${tag.icon}"/></svg>`;
    const h = { id, el, obj, at, r, dy, min, size: 0, on: true, onTap };
    let pressed = 0;
    const fire = e => { if (h.on && h.onTap) h.onTap(h, e); };
    el.addEventListener('pointerdown', e => { if (e.button > 0) return; pressed = performance.now(); fire(e); });
    el.addEventListener('click', e => { if (performance.now() - pressed > 700) fire(e); });      // keyboard and assistive taps
    el.addEventListener('contextmenu', e => e.preventDefault());
    h.remove = () => { list.delete(h); el.remove(); };
    h.enable = v => { h.on = v; el.disabled = !v; };
    h.glow = v => el.classList.toggle('glow', !!v);
    layer.appendChild(el); list.add(h); place(h);
    return h;
  },
  update() { for (const h of list) place(h); },
  clear() { for (const h of [...list]) h.remove(); },
  get(id) { for (const h of list) if (h.id === id) return h; return null; },
  enableAll(v) { for (const h of list) h.enable(v); },
};
