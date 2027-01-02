// Small building blocks shared by both apps.
import { html, h, useState, useEffect, useLayoutEffect, useRef, useContext, createContext, useCallback } from './lib/h.js';
import { ICONS } from './data/icons.js';
import { flower, flowerLine } from './art.js';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function Icon({ n, s = 24, c = '' }) {
  const p = ICONS[n] || ICONS['b:' + n] || ICONS.info;
  return html`<svg class=${'ic ' + c} viewBox="0 0 256 256" width=${s} height=${s} fill="currentColor" aria-hidden="true" focusable="false">
    ${p[1] && html`<path d=${p[1]} opacity=".2" />`}<path d=${p[0]} /></svg>`;
}

/** Trusted drawings only: art.js never includes saved data. */
export const Art = ({ svg, c = '', ...rest }) => html`<span class=${'art ' + c} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: svg }} ...${rest} />`;

export const Tile = ({ n, tint = 'home', s = 40 }) => html`<span class=${'tile t-' + tint} style=${{ width: s + 'px', height: s + 'px' }}><${Icon} n=${n} s=${Math.round(s * 0.6)} /></span>`;

export const My = ({ children, c = '' }) => {
  const app = useApp();
  if (!children || app?.lang === 'en') return null;
  return html`<span class=${'my ' + c} lang="my">${children}</span>`;
};

export const Btn = ({ k = '', ic, children, ...p }) => html`<button type="button" class=${'btn ' + k} ...${p}>${ic && html`<${Icon} n=${ic} s=${20} />`}<span>${children}</span></button>`;
export const LinkBtn = ({ k = '', ic, children, ...p }) => html`<a class=${'btn ' + k} target="_blank" rel="noopener noreferrer" ...${p}>${ic && html`<${Icon} n=${ic} s=${20} />`}<span>${children}</span></a>`;

export const Row = ({ ic, tint, t, d, my, right, onClick, chev = true, c = '' }) => {
  const inner = html`${ic && html`<${Tile} n=${ic} tint=${tint || 'home'} s=${38} />`}
    <span class="row-t"><b>${t}</b>${my && html`<${My}>${my}<//>`}${d && html`<small>${d}</small>`}</span>
    ${right}${onClick && chev && html`<${Icon} n="b:caret-right" s=${16} c="chev" />`}`;
  return onClick ? html`<button type="button" class=${'row ' + c} onClick=${onClick}>${inner}</button>` : html`<div class=${'row ' + c}>${inner}</div>`;
};

export function Seg({ value, items, onChange, label }) {
  const i = items.findIndex((x) => x[0] === value);
  return html`<div class="seg" role="tablist" aria-label=${label} style=${{ '--n': items.length, '--i': i }}><i />
    ${items.map(([v, t]) => html`<button type="button" role="tab" aria-selected=${v === value} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
}

/** Words that are not sent yet. They are still there when the sheet is opened again or the page is updated. */
export const drafts = {};
export function useDraft(app, key, init = '') {
  const id = `${app.demo ? 'sample' : 'home'}:${app.side}:${key}`;
  const [v, set] = useState(drafts[id] ?? init);
  return [v, (x) => { drafts[id] = x; set(x); }, () => { delete drafts[id]; }];
}

export const Toggle = ({ on, onChange, label }) => html`<button type="button" class="tog" role="switch" aria-checked=${on} aria-label=${label} onClick=${() => onChange(!on)}><i /></button>`;

export const Flowers = ({ v = 0, onChange, label, s = 30 }) => html`<div class="flw" role=${onChange ? 'radiogroup' : 'img'} aria-label=${onChange ? label : `${label}: ${v} of 5`}>
  ${[1, 2, 3, 4, 5].map((n) => (onChange
    ? html`<button type="button" role="radio" aria-checked=${v === n} aria-label=${`${n} of 5`} class=${n <= v ? 'on' : ''} onClick=${() => onChange(n)}><${Art} svg=${n <= v ? flower(s) : flowerLine(s)} /></button>`
    : html`<span class=${n <= v ? 'on' : ''}><${Art} svg=${flower(s)} /></span>`))}</div>`;

export const Empty = ({ art, t, d, children }) => html`<div class="empty">${art && html`<${Art} svg=${art} />`}<b>${t}</b>${d && html`<p>${d}</p>`}${children}</div>`;

/* ---------- bottom sheet ---------- */

export function Sheet({ title, my, onClose, children, k = '', foot }) {
  const ref = useRef();
  const body = useRef();
  const [out, setOut] = useState(false);
  const close = useCallback(() => { setOut(true); setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200); }, [onClose]);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  }, []);
  // Escape closes the top sheet, also when the button that had the focus is gone
  useEffect(() => {
    const f = (e) => {
      const me = ref.current; const app = me?.closest('.app');
      if (e.key !== 'Escape' || !app || [...app.querySelectorAll('.sheet')].at(-1) !== me) return;
      const a = document.activeElement;
      if (a && a !== document.body && !app.contains(a)) return;
      e.stopImmediatePropagation(); close();
    };
    document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f);
  }, [close]);
  const onKey = (e) => {
    if (e.key === 'Tab') {
      const f = [...ref.current.querySelectorAll('button:not([disabled]),a[href],input,textarea,select,[tabindex="0"]')].filter((x) => x.offsetParent);
      if (!f.length) return;
      const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a === ref.current)) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  // pull the grabber down to close
  const drag = useRef(null);
  const down = (e) => { drag.current = { y: e.clientY, d: 0 }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (!drag.current) return; const d = Math.max(0, e.clientY - drag.current.y); drag.current.d = d; ref.current.style.transform = `translateY(${d}px)`; ref.current.style.transition = 'none'; };
  const up = () => { const d = drag.current?.d || 0; drag.current = null; if (!ref.current) return; ref.current.style.transition = ''; ref.current.style.transform = ''; if (d > 90) close(); };
  return html`<div class=${'sheet-w ' + (out ? 'out' : '')}>
    <div class="scrim" onClick=${close} />
    <section class=${'sheet ' + k} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref} onKeyDown=${onKey}>
      <header onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}><i class="grab" /><div><h2>${title}</h2>${my && html`<${My}>${my}<//>`}</div>
        <button type="button" class="x" aria-label="Close" onPointerDown=${(e) => e.stopPropagation()} onClick=${close}><${Icon} n="b:x" s=${18} /></button></header>
      <div class="sheet-b" ref=${body}>${typeof children === 'function' ? children(close) : children}</div>
      ${foot && html`<footer>${typeof foot === 'function' ? foot(close) : foot}</footer>`}
    </section></div>`;
}

/* ---------- falling petals ---------- */

export function Petals({ burst }) {
  const [on, setOn] = useState([]);
  useEffect(() => {
    if (!burst?.n || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const many = burst.big ? 34 : 10;
    const list = Array.from({ length: many }, (_, i) => ({ id: `${burst.n}-${i}`, x: 4 + Math.random() * 92, d: Math.random() * (burst.big ? 0.9 : 0.35), t: 1.5 + Math.random() * 1.3, r: Math.random() * 360, s: 0.7 + Math.random() * 0.8, w: (Math.random() - 0.5) * 90 }));
    setOn(list);
    const id = setTimeout(() => setOn([]), 3600);
    return () => clearTimeout(id);
  }, [burst?.n]);
  return html`<div class="petals" aria-hidden="true">${on.map((p) => html`<i key=${p.id} style=${{ left: p.x + '%', animationDelay: p.d + 's', animationDuration: p.t + 's', '--r': p.r + 'deg', '--s': p.s, '--w': p.w + 'px' }} />`)}</div>`;
}

/* ---------- lists glide to their new place ---------- */

export function useFlip(ref, sel = '[data-key]') {
  const pos = useRef(new Map());
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const base = box.getBoundingClientRect();
    const now = new Map();
    for (const el of box.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      const at = { x: r.left - base.left, y: r.top - base.top };
      now.set(el.dataset.key, at);
      const was = pos.current.get(el.dataset.key);
      if (was && !still && (Math.abs(was.y - at.y) > 1 || Math.abs(was.x - at.x) > 1) && Math.abs(was.y - at.y) < 900) {
        el.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }
    pos.current = now;
  });
}

/* ---------- read aloud ---------- */

export const canSpeak = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
export function speak(text, lang = 'en-SG') {
  if (!canSpeak()) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').startsWith(lang)) || speechSynthesis.getVoices().find((x) => x.lang?.startsWith('en'));
    if (v) u.voice = v;
    u.lang = v?.lang || lang; u.rate = 0.85;
    speechSynthesis.speak(u);
  } catch { /* the phone has no voice: the text is still on the screen */ }
}
export const Speak = ({ text, label = 'Listen' }) => (canSpeak() ? html`<button type="button" class="ib" aria-label=${label} title=${label} onClick=${(e) => { e.stopPropagation(); speak(text); }}><${Icon} n="speaker-high" s=${22} /></button>` : null);

export const gTranslate = (text, to = 'my') => `https://translate.google.com/?sl=auto&tl=${to}&op=translate&text=${encodeURIComponent(text)}`;
export const waLink = (text, phone = '') => `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); return ok;
  } catch { return false; }
}
export { html, h };
