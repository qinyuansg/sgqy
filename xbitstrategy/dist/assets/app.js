/* XbitStrategy interactions. Plain JavaScript, no dependencies. */
(() => {
  'use strict';
  window.__xbit = 1;

  const root = document.documentElement;
  const single = root.dataset.mode === 'single';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  root.classList.add('js');

  /* Single-file build: images are embedded once and assigned here. */
  const assets = window.__XBIT_ASSETS;
  if (assets) $$('img[data-a]').forEach((img) => { img.src = assets[img.dataset.a]; });

  /* ---------- Reveal on scroll ---------- */
  const io = 'IntersectionObserver' in window && !reduce
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
        }
      }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 })
    : null;

  function reveal(scope) {
    const els = $$('[data-reveal], [data-lines]', scope);
    if (!io) { els.forEach((el) => el.classList.add('is-in')); return; }
    els.forEach((el) => { el.classList.remove('is-in'); io.observe(el); });
  }

  /* ---------- Pointer, shared animation frame ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    pointer.tx = e.clientX / innerWidth - 0.5;
    pointer.ty = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  /* ---------- Starfield ---------- */
  const fields = new Map();

  class Stars {
    constructor(canvas) {
      this.c = canvas;
      this.g = canvas.getContext('2d');
      this.density = Number(canvas.dataset.density || 1);
      this.visible = false;
      this.stars = [];
      this.shot = null;
      this.nextShot = 2500 + Math.random() * 5000;
      this.resize();
    }
    resize() {
      const r = this.c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.w = r.width; this.h = r.height;
      this.c.width = Math.round(r.width * dpr);
      this.c.height = Math.round(r.height * dpr);
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(340, Math.round((r.width * r.height) / 4600 * this.density));
      this.stars = Array.from({ length: n }, () => ({
        x: Math.random(), y: Math.random(),
        r: 0.35 + Math.random() ** 3 * 1.3,
        a: 0.22 + Math.random() * 0.7,
        s: 0.5 + Math.random() * 1.8,
        p: Math.random() * 6.283,
        d: 0.2 + Math.random() * 0.8,
      }));
      this.draw(0);
    }
    draw(t) {
      const { g, w, h } = this;
      if (!w) return;
      g.clearRect(0, 0, w, h);
      for (const s of this.stars) {
        const tw = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * 0.001 * s.s + s.p);
        const x = s.x * w - pointer.x * s.d * 26;
        const y = s.y * h - pointer.y * s.d * 16;
        g.globalAlpha = s.a * tw;
        g.fillStyle = s.r > 1.2 ? '#d6e6ff' : '#ffffff';
        g.beginPath(); g.arc(x, y, s.r, 0, 6.283); g.fill();
        if (s.r > 1.25) {
          g.globalAlpha = s.a * tw * 0.16;
          g.beginPath(); g.arc(x, y, s.r * 4.2, 0, 6.283); g.fill();
        }
      }
      if (reduce) return;
      /* an occasional shooting star */
      if (!this.shot && t > this.nextShot) {
        const ang = (200 + Math.random() * 22) * Math.PI / 180;
        this.shot = { x: w * (0.35 + Math.random() * 0.6), y: h * Math.random() * 0.35, vx: Math.cos(ang) * 1.05, vy: -Math.sin(ang) * 1.05, t0: t, life: 720 + Math.random() * 380 };
      }
      if (this.shot) {
        const k = (t - this.shot.t0) / this.shot.life;
        if (k >= 1) { this.shot = null; this.nextShot = t + 7000 + Math.random() * 11000; }
        else {
          const sx = this.shot.x + this.shot.vx * (t - this.shot.t0);
          const sy = this.shot.y + this.shot.vy * (t - this.shot.t0);
          const len = 150;
          const grad = g.createLinearGradient(sx, sy, sx - this.shot.vx * len, sy - this.shot.vy * len);
          grad.addColorStop(0, 'rgba(255,255,255,' + (Math.sin(k * Math.PI) * 0.9).toFixed(3) + ')');
          grad.addColorStop(1, 'rgba(180,211,255,0)');
          g.globalAlpha = 1; g.strokeStyle = grad; g.lineWidth = 1.2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - this.shot.vx * len, sy - this.shot.vy * len); g.stroke();
        }
      }
    }
  }

  const seen = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          const f = fields.get(e.target);
          if (f) { f.visible = e.isIntersecting; continue; }
          /* decorative SVG/CSS animation: pause while off screen */
          e.target.classList.toggle('is-paused', !e.isIntersecting);
          $$('svg', e.target).concat(e.target.matches('svg') ? [e.target] : []).forEach((svg) => {
            if (!svg.pauseAnimations) return;
            if (e.isIntersecting && !reduce) svg.unpauseAnimations(); else svg.pauseAnimations();
          });
        }
      }, { rootMargin: '120px' })
    : null;

  const resizer = 'ResizeObserver' in window
    ? new ResizeObserver((entries) => { for (const e of entries) { const f = fields.get(e.target); if (f) f.resize(); } })
    : null;

  /* ---------- Parallax targets ---------- */
  let parallax = [];
  let scrubs = [];

  function frame(t) {
    pointer.x = lerp(pointer.x, pointer.tx, 0.05);
    pointer.y = lerp(pointer.y, pointer.ty, 0.05);
    fields.forEach((f) => { if (f.visible) f.draw(t); });
    if (!reduce) {
      for (const el of parallax) {
        el.style.setProperty('--mx', pointer.x.toFixed(4));
        el.style.setProperty('--my', pointer.y.toFixed(4));
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Header ---------- */
  const header = $('.site-header');
  const menu = $('.menu');
  const menuBtn = $('.menu-btn');
  let lastY = scrollY;
  let menuOpen = false;

  function onScroll() {
    const y = scrollY;
    header.classList.toggle('is-stuck', y > 24);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-hidden', y > lastY && y > 560 && !menuOpen);
      lastY = y;
    }
    const max = root.scrollHeight - innerHeight;
    root.style.setProperty('--read', max > 0 ? clamp(y / max, 0, 1).toFixed(4) : '0');
    if (!reduce) {
      for (const el of parallax) {
        const host = el.closest('section, header') || el;
        const r = host.getBoundingClientRect();
        el.style.setProperty('--sy', clamp(-r.top / Math.max(r.height, 1), 0, 1).toFixed(4));
      }
    }
    /* words light up as the paragraph crosses the viewport */
    for (const s of scrubs) {
      const r = s.el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > innerHeight + 80) continue;
      const p = clamp((innerHeight * 0.9 - r.top) / (r.height + innerHeight * 0.42), 0, 1);
      const lit = p * (s.words.length + 9);
      s.words.forEach((w, i) => w.style.setProperty('--o', clamp((lit - i) / 9, 0.16, 1).toFixed(3)));
    }
  }
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });

  /* hover pill in the desktop navigation */
  const links = $('.nav-links');
  const pill = $('.nav-pill');
  if (links && pill) {
    links.addEventListener('pointerover', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      pill.style.width = a.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
      pill.style.opacity = '1';
    });
    links.addEventListener('pointerleave', () => { pill.style.opacity = '0'; });
  }

  function setMenu(open) {
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) header.classList.remove('is-hidden');
  }
  if (menu && menuBtn) {
    menu.inert = true;
    menuBtn.addEventListener('click', () => setMenu(!menuOpen));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); menuBtn.focus(); } });
    matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches && menuOpen) setMenu(false); });
  }

  /* ---------- Pointer-lit surfaces, tilt, magnetic buttons ---------- */
  function lightUp(el) {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px-x', (e.clientX - r.left).toFixed(1) + 'px');
      el.style.setProperty('--px-y', (e.clientY - r.top).toFixed(1) + 'px');
    }, { passive: true });
  }

  function tilt(el) {
    if (reduce) return;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.classList.add('is-tilting');
      el.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
    }, { passive: true });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--rx', '0deg');
    });
  }

  function magnetic(el) {
    if (reduce) return;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      el.style.transition = 'transform .18s ease-out, box-shadow .5s, background-color .3s';
      el.style.transform = 'translate(' + (x * 0.16).toFixed(1) + 'px,' + (y * 0.28).toFixed(1) + 'px)';
    }, { passive: true });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1), box-shadow .5s, background-color .3s';
      el.style.transform = '';
    });
  }

  /* ---------- Compass: the needle follows the pointer ---------- */
  function compass(card) {
    const svg = $('.ins--compass', card);
    if (!svg || reduce) return;
    const needle = $('.needle', svg);
    const out = $('.bearing', svg);
    const home = 38;
    let cur = home, target = home, tracking = false, raf = 0;
    const step = () => {
      const d = ((target - cur + 540) % 360) - 180;
      cur += d * 0.14;
      needle.style.setProperty('--bearing', cur.toFixed(2) + 'deg');
      out.textContent = String(Math.round(((cur % 360) + 360) % 360)).padStart(3, '0') + '°';
      if (tracking || Math.abs(d) > 0.15) { raf = requestAnimationFrame(step); return; }
      raf = 0; cur = home;
      needle.style.removeProperty('--bearing');
      needle.classList.add('needle--idle');
    };
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = svg.getBoundingClientRect();
      target = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
      if (!tracking) { tracking = true; needle.classList.remove('needle--idle'); }
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    card.addEventListener('pointerleave', () => { tracking = false; target = home; });
  }

  /* ---------- Paragraph that lights up word by word ---------- */
  function scrub(el) {
    if (reduce || el.dataset.ready) return null;
    el.dataset.ready = '1';
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const words = text.split(/(\s+)/).map((part) => {
      if (!part.trim()) { el.append(part); return null; }
      const span = document.createElement('span');
      span.className = 'w'; span.setAttribute('aria-hidden', 'true'); span.textContent = part;
      el.append(span);
      return span;
    }).filter(Boolean);
    return { el, words };
  }

  /* ---------- Enquiry form ---------- */
  function enquiry(form) {
    if (form.dataset.ready) { form.preselect(); return; }
    form.dataset.ready = '1';
    const required = ['name', 'email', 'interest', 'goal'];
    const tests = {
      name: (v) => v.length > 0,
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
      interest: (v) => v.length > 0,
      goal: (v) => v.length > 0,
    };
    const btn = $('.submit', form);
    const label = $('.submit-label', form);
    const status = $('.form-status', form);
    const meter = $$('.meter i', form);
    const next = $('[data-next]');
    const touched = new Set();
    let busy = false;
    const val = (n) => String(form.elements[n].value || '').trim();
    const fieldOf = (n) => { const el = form.elements[n]; return (el.length && !el.tagName ? el[0] : el).closest('.field'); };

    function update() {
      const done = required.filter((n) => tests[n](val(n)));
      meter.forEach((m, i) => m.classList.toggle('on', i < done.length));
      const ready = done.length === required.length;
      btn.setAttribute('aria-disabled', String(!ready));
      if (!busy) label.textContent = ready ? 'Send enquiry' : 'Complete required fields';
      required.forEach((n) => { if (touched.has(n)) fieldOf(n).classList.toggle('has-error', !tests[n](val(n))); });
      return ready;
    }
    function say(kind, text) { status.className = 'form-status is-' + kind; status.textContent = text; }

    /* arriving from a service page preselects that area */
    form.preselect = () => {
      const query = new URLSearchParams(root.dataset.query || location.search || (location.hash.split('?')[1] || ''));
      const wanted = { 'market-entry': 'Market Entry', web3: 'Web3 Strategy', ai: 'XbitStudio · Applied AI' }[query.get('interest')];
      if (wanted && !form.classList.contains('is-sent')) $$('input[name="interest"]', form).forEach((r) => { r.checked = r.value === wanted; });
      update();
    };

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('focusout', (e) => { if (tests[e.target.name]) { touched.add(e.target.name); update(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      required.forEach((n) => touched.add(n));
      if (!update()) {
        const bad = required.find((n) => !tests[n](val(n)));
        const el = form.elements[bad];
        (el.length && !el.tagName ? el[0] : el).focus();
        return;
      }
      if (form.elements.website.value) return; /* spam trap */
      busy = true; btn.classList.add('is-busy'); label.textContent = 'Sending…'; status.className = 'form-status';
      try {
        const endpoint = form.dataset.endpoint;
        if (endpoint) {
          const res = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
          if (!res.ok) throw new Error('send failed');
        } else if (form.dataset.preview) {
          await new Promise((r) => setTimeout(r, 900));
        } else {
          busy = false; btn.classList.remove('is-busy'); update();
          say('info', 'This form isn’t connected to an inbox yet, so your enquiry wasn’t sent.');
          return;
        }
        form.classList.add('is-sent');
        $$('input, textarea', form).forEach((el) => { el.disabled = true; });
        say('ok', 'Thanks. Your enquiry has been sent. We’ll reply by email.' + (endpoint ? '' : ' (Preview only: nothing was sent.)'));
        if (next) next.textContent = 'We’ll review your enquiry and reply by email. If there’s a fit, we’ll suggest a conversation to agree on the scope and next step.';
      } catch (err) {
        say('err', 'We couldn’t send your enquiry. Please try again.');
      } finally {
        busy = false; btn.classList.remove('is-busy'); update();
      }
    });
    form.preselect();
  }

  /* ---------- Per-page setup ---------- */
  const wired = new WeakSet();
  function once(el) { if (wired.has(el)) return false; wired.add(el); return true; }

  function initPage(scope) {
    $$('canvas.stars', scope).forEach((c) => {
      if (once(c)) {
        const f = new Stars(c);
        fields.set(c, f);
        if (seen) seen.observe(c); else f.visible = true;
        if (resizer) resizer.observe(c);
      } else fields.get(c).resize();
    });
    $$('.instrument, .gyro, .hero-art, .orbits', scope).forEach((el) => { if (once(el) && seen) seen.observe(el); });
    $$('.spot, .art, .wordmark', scope).forEach((el) => { if (once(el)) lightUp(el); });
    $$('[data-tilt]', scope).forEach((el) => { if (once(el)) tilt(el); });
    $$('.btn:not(.submit)', scope).forEach((el) => { if (once(el)) magnetic(el); });
    $$('[data-compass]', scope).forEach((el) => { if (once(el)) compass(el); });
    $$('.cta', scope).forEach((el) => {
      if (!once(el)) return;
      el.addEventListener('pointermove', (e) => { el.style.setProperty('--gx', (e.clientX / innerWidth * 100).toFixed(1) + '%'); }, { passive: true });
    });
    $$('.enquiry', scope).forEach(enquiry);
    const live = single ? scope : document;
    parallax = $$('[data-parallax]', live);
    scrubs = $$('[data-scrub]', live).map((el) => scrub(el) || scrubs.find((s) => s.el === el)).filter(Boolean);
    if (reduce) $$('svg', scope).forEach((svg) => svg.pauseAnimations && svg.pauseAnimations());
    reveal(scope);
    onScroll();
  }

  /* ---------- Footer clock ---------- */
  const clock = $('[data-clock]');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit', hour12: false });
    const tick = () => { const now = new Date(); clock.dateTime = now.toISOString(); clock.textContent = fmt.format(now) + ' SGT'; };
    tick(); setInterval(tick, 15000);
  }

  /* ---------- Single-file build: a small router over the embedded pages ---------- */
  if (single) {
    const pages = new Map($$('main[data-route]').map((m) => [m.dataset.route, m]));
    const path = () => location.hash.replace(/^#\/?/, '').split('?')[0].replace(/\/$/, '');
    let current = null;
    const show = (route, instant) => {
      const page = pages.get(route) || pages.get('');
      if (page === current) { scrollTo({ top: 0, behavior: instant ? 'auto' : 'smooth' }); return; }
      const swap = () => {
        current = page;
        pages.forEach((p) => { p.hidden = p !== page; });
        document.body.dataset.page = page.dataset.page;
        document.body.dataset.kind = page.dataset.kind || '';
        document.title = page.dataset.title;
        $$('[data-nav]').forEach((a) => {
          if (a.dataset.nav === page.dataset.navkey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
        header.classList.remove('is-hidden');
        root.style.scrollBehavior = 'auto';
        scrollTo(0, 0);
        root.style.scrollBehavior = '';
        lastY = 0;
        initPage(page);
      };
      if (document.startViewTransition && !reduce && !instant) document.startViewTransition(swap); else swap();
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#/"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const href = a.getAttribute('href');
      root.dataset.query = href.split('?')[1] || '';
      try { history.pushState(null, '', href); } catch (err) { /* sandboxed frame: navigate without history */ }
      show(href.replace(/^#\/?/, '').split('?')[0].replace(/\/$/, ''));
    });
    addEventListener('popstate', () => show(path()));
    show(path(), true);
  } else {
    initPage(document);
  }

  requestAnimationFrame(frame);
})();
