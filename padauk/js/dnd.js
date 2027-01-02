// Drag and drop for fingers, mouse and keyboard.
//  - the grip starts at once; the rest of a row starts after a short press
//  - a floating copy follows the finger, the list makes room, edges scroll by themselves
//  - targets are found in the page: [data-key] rows, [data-zone] lists, [data-dock] buttons
import { useRef, useEffect, useState } from './lib/h.js';

const PRESS = 320;

export function useDrag({ root, scroller, onDrop, onStart, axis = 'y', press = true, enabled = true }) {
  const [drag, setDrag] = useState(null); // { id, zone, before, dock }
  const live = useRef({});
  const cb = useRef({});
  cb.current = { onDrop, onStart };

  useEffect(() => {
    const block = (e) => { if (live.current.on && e.cancelable) e.preventDefault(); };
    const el = root.current;
    el?.addEventListener('touchmove', block, { passive: false });
    return () => { el?.removeEventListener('touchmove', block); stop(false); };
  }, []);

  const find = (x, y, id) => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (!root.current?.contains(el)) continue;
      const dock = el.closest('[data-dock]');
      if (dock) return { dock: dock.dataset.dock };
      const zone = el.closest('[data-zone]');
      if (!zone) continue;
      if (zone.dataset.zone === '') return null;
      const rows = [...zone.querySelectorAll('[data-key]')].filter((r) => r.dataset.key !== id && !r.dataset.still);
      if (axis === 'zone') return { zone: zone.dataset.zone, before: null };
      const hit = rows.find((r) => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; });
      return { zone: zone.dataset.zone, before: hit ? hit.dataset.key : null };
    }
    return null;
  };

  const lift = (e, id, src) => {
    const box = root.current.getBoundingClientRect();
    const r = src.getBoundingClientRect();
    const g = src.cloneNode(true);
    g.classList.add('ghost'); g.removeAttribute('data-key'); g.removeAttribute('id');
    g.style.width = `${r.width}px`; g.style.height = `${r.height}px`;
    root.current.append(g);
    Object.assign(live.current, { on: true, far: false, x0: e.clientX, y0: e.clientY, id, g, dx: e.clientX - r.left, dy: e.clientY - r.top, box, x: e.clientX, y: e.clientY });
    place();
    const t = find(e.clientX, e.clientY, id) || {};
    live.current.t = t;
    setDrag({ id, ...t });
    navigator.vibrate?.(12);
    cb.current.onStart?.(id);
    document.body.classList.add('dragging');
    live.current.raf = requestAnimationFrame(tick);
  };

  const place = () => {
    const l = live.current;
    const b = root.current.getBoundingClientRect();
    const dock = Boolean(l.t?.dock); // over a button the copy shrinks and steps up, so the words on the button stay readable
    l.g.style.transformOrigin = `${l.dx}px ${l.dy}px`;
    l.g.style.transform = `translate(${l.x - l.dx - b.left}px, ${l.y - l.dy - b.top - (dock ? 62 : 0)}px) scale(${dock ? 0.45 : 1.03})`;
  };

  const tick = () => {
    const l = live.current;
    if (!l.on) return;
    const sc = scroller?.current;
    if (sc) {
      const b = sc.getBoundingClientRect();
      const top = b.top + 90; const bot = b.bottom - 150;
      const v = l.y < top ? -(top - l.y) / 7 : l.y > bot && !l.t?.dock ? (l.y - bot) / 9 : 0;
      if (v) { sc.scrollTop += v; update(); }
    }
    l.raf = requestAnimationFrame(tick);
  };

  const update = () => {
    const l = live.current;
    const t = find(l.x, l.y, l.id) || {};
    if (t.zone !== l.t?.zone || t.before !== l.t?.before || t.dock !== l.t?.dock) { l.t = t; setDrag({ id: l.id, ...t }); }
  };

  const move = (e) => {
    const l = live.current;
    if (l.wait) {
      if (Math.hypot(e.clientX - l.sx, e.clientY - l.sy) > 8) cancelWait();
      return;
    }
    if (!l.on) return;
    l.x = e.clientX; l.y = e.clientY;
    if (Math.hypot(l.x - l.x0, l.y - l.y0) > 5) l.far = true;
    update(); place();
  };
  const cancelWait = () => { const l = live.current; clearTimeout(l.wait); l.wait = 0; off(); };
  const off = () => { live.current.off?.forEach((f) => f()); live.current.off = null; };
  const end = () => stop(true);
  const cancel = () => stop(false);
  const stop = (drop) => {
    const l = live.current;
    off();
    if (l.wait) { clearTimeout(l.wait); l.wait = 0; return; }
    if (!l.on) return;
    l.on = false;
    cancelAnimationFrame(l.raf);
    document.body.classList.remove('dragging');
    l.g?.remove();
    if (l.far || !l.now) l.ended = Date.now();
    setDrag(null);
    if (drop && l.far && l.t && (l.t.zone || l.t.dock)) cb.current.onDrop?.(l.id, l.t);
    l.t = null;
  };

  // A finger keeps talking to the element it first touched, even after the list has moved that element
  // to another part of the day. Pointer events get cancelled or lost then, touch events do not.
  const follow = (e) => {
    const on = (el, name, f) => { el.addEventListener(name, f, { passive: false }); return () => el.removeEventListener(name, f); };
    live.current.off = e.pointerType === 'touch'
      ? [on(e.target, 'touchmove', (t) => { if (live.current.on && t.cancelable) t.preventDefault(); move(t.targetTouches[0] || t.changedTouches[0]); }), on(e.target, 'touchend', end), on(e.target, 'touchcancel', cancel)]
      : [on(window, 'pointermove', move), on(window, 'pointerup', end), on(window, 'pointercancel', cancel)];
  };

  const begin = (e, id, now) => {
    if (e.isPrimary === false) { if (live.current.wait) cancelWait(); return; } // two fingers: not a drag
    if (!enabled || (e.button !== undefined && e.button > 0) || live.current.on) return;
    const src = e.currentTarget.closest('[data-key]') || e.currentTarget;
    const ev = { clientX: e.clientX, clientY: e.clientY };
    Object.assign(live.current, { sx: e.clientX, sy: e.clientY, now });
    off(); follow(e);
    if (now) { e.preventDefault(); e.stopPropagation(); lift(ev, id, src); } else live.current.wait = setTimeout(() => { live.current.wait = 0; if (src.isConnected) lift(ev, id, src); }, PRESS);
  };

  return {
    drag,
    grip: (id) => ({ onPointerDown: (e) => begin(e, id, true), onContextMenu: (e) => e.preventDefault() }),
    hold: (id) => (press ? { onPointerDown: (e) => begin(e, id, false), onContextMenu: (e) => e.preventDefault() } : {}),
    // a click that ends a drag should not also open the row
    wasDrag: () => Date.now() - (live.current.ended || 0) < 250,
  };
}
