/* ==========================================================================
   Le Bon Secret — storefront redesign
   Vanilla JS, no dependencies. Content comes from js/data.js (LBS_DATA).
   ========================================================================== */
(() => {
  'use strict';

  const D = window.LBS_DATA;
  const doc = document;
  const root = doc.documentElement;
  const $ = (s, r = doc) => r.querySelector(s);
  const $$ = (s, r = doc) => Array.from(r.querySelectorAll(s));
  const mq = q => (window.matchMedia ? window.matchMedia(q).matches : false);
  const REDUCE = mq('(prefers-reduced-motion: reduce)');
  const FINE = mq('(hover: hover) and (pointer: fine)');
  const EASE = 'cubic-bezier(.16,1,.3,1)';

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const asset = p => (window.LBS_INLINE && window.LBS_INLINE[p]) || p;
  const money = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const el = html => { const t = doc.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const ic = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Storage that never throws (sandboxed previews block it). */
  const box = kind => ({
    get(k, d) { try { const v = window[kind].getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { window[kind].setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  });
  const store = box('localStorage');
  const session = box('sessionStorage');

  /* ---------- Catalogue helpers ---------- */
  const P = D.products;
  const byHandle = Object.fromEntries(P.map(p => [p.handle, p]));
  const byVariant = {};
  P.forEach(p => p.variants.forEach(v => { byVariant[v.id] = { p, v }; }));
  const BRANDS = [...new Set(P.map(p => p.vendor))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  const inCollection = h => P.filter(p => h === 'all' || p.collections.includes(h));
  const variantLabel = (p, v) => (p.option ? `${p.option}: ${v.title}` : '');

  const pimg = (p, o = {}) =>
    `<img class="${o.cls || ''}" src="${asset(`assets/img/p/${p.img}${o.sm ? '-sm' : ''}.webp`)}" alt="${esc(o.alt != null ? o.alt : p.title)}" width="1000" height="${Math.round(1000 * p.ratio)}" ${o.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false">`;

  function card(p, i = 0, reveal = true) {
    const multi = !!p.option;
    return `<article class="card" data-handle="${p.handle}"${reveal ? ` data-reveal="up" style="--d:${(i % 4) * 0.07}s"` : ''}>
      <div class="card__media">
        <a class="card__link" href="#/products/${p.handle}" tabindex="-1" aria-hidden="true">${pimg(p, { sm: true, cls: 'card__img', alt: '' })}</a>
        <div class="card__quick"><button class="card__add" type="button" data-quick="${p.handle}" aria-label="${multi ? 'Choose' : 'Add'} — ${esc(p.title)}">${ic('plus')}<span>${multi ? 'Choose' : 'Add'}</span></button></div>
      </div>
      <div class="card__body">
        <span class="card__maker eyebrow">${esc(p.maker)}</span>
        <span class="card__price">${money(p.price)}</span>
        <h3 class="card__name"><a href="#/products/${p.handle}">${esc(p.name)}</a></h3>
      </div>
    </article>`;
  }

  const crumbs = items => `<nav class="crumbs" aria-label="Breadcrumb">${items.map((it, i) => (i < items.length - 1 ? `<a href="${it[1]}">${esc(it[0])}</a><i></i>` : `<span aria-current="page">${esc(it[0])}</span>`)).join('')}</nav>`;

  function rail(products, { title, count, link, linkLabel, end = true }) {
    return `<div data-railsec>
      <div class="wrap sec-head">
        <h2 class="h-lg" data-reveal="lines">${title}</h2>
        <div class="sec-head__meta">
          ${count ? `<span class="sec-head__count">${count}</span>` : ''}
          ${link ? `<a class="link-arrow" href="${link}">${esc(linkLabel)}${ic('arrow')}</a>` : ''}
          <div class="rail-nav"><button type="button" data-rail-prev aria-label="Previous">${ic('arrow')}</button><button type="button" data-rail-next aria-label="Next">${ic('arrow')}</button></div>
        </div>
      </div>
      <div class="rail" data-rail>
        ${products.map((p, i) => card(p, i)).join('')}
        ${end && link ? `<a class="rail__end" href="${link}" data-reveal="up"><b>${esc(linkLabel)}</b>${ic('arrow')}</a>` : ''}
      </div>
      <div class="rail-bar"><i></i></div>
    </div>`;
  }

  /* ---------- Illustrations ---------- */
  const ART = {
    compass: `<svg class="pillar__icon" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" data-reveal="draw" aria-hidden="true">
      <circle cx="48" cy="48" r="29" pathLength="1" data-dr/>
      <circle cx="48" cy="48" r="21" pathLength="1" data-dr opacity=".45" style="--k:1"/>
      ${Array.from({ length: 12 }, (_, i) => { const a = (i * 30 * Math.PI) / 180; return `<circle class="pop" cx="${(48 + 39 * Math.sin(a)).toFixed(1)}" cy="${(48 - 39 * Math.cos(a)).toFixed(1)}" r="1.15" fill="currentColor" stroke="none" style="--k:${i}"/>`; }).join('')}
      <g class="needle"><path d="M48 25 52.4 48 48 71 43.6 48Z" pathLength="1" data-dr style="--k:2"/><path class="rf pop" d="M48 25 52.4 48h-8.8Z"/></g>
      <circle class="pop" cx="48" cy="48" r="1.5" fill="currentColor" stroke="none"/>
    </svg>`,
    gem: `<svg class="pillar__icon" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" data-reveal="draw" aria-hidden="true">
      <path class="rf pop" d="M38 42h20L48 77Z" opacity=".92"/>
      <path d="M30 25h36l14 17-32 35L16 42Z" pathLength="1" data-dr/>
      <path d="M16 42h64" pathLength="1" data-dr style="--k:1"/>
      <path d="m30 25 8 17 10-17 10 17 8-17" pathLength="1" data-dr style="--k:2"/>
      <path d="m38 42 10 35 10-35" pathLength="1" data-dr style="--k:3"/>
      <path class="twinkle r" d="M80 10v10M75 15h10"/>
      <path class="twinkle r" d="M12 62v7M8.5 65.500h7"/>
    </svg>`,
    hanger: `<svg class="pillar__icon" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" data-reveal="draw" aria-hidden="true">
      <path d="M48 27v-3c0-4.500 7-5 7-11a7 7 0 0 0-14-.500" pathLength="1" data-dr/>
      <path d="M48 27 15 50c-3.600 2.600-1.800 8 2.600 8h60.800c4.400 0 6.200-5.400 2.600-8L48 27Z" pathLength="1" data-dr style="--k:1"/>
      <g class="swing" style="transform-origin:64px 58px"><path d="M64 58v8" pathLength="1" data-dr style="--k:2"/><path class="r" d="M57.500 66h13v20L64 81.500 57.500 86Z" pathLength="1" data-dr style="--k:3"/><circle class="rf pop" cx="64" cy="71.500" r="1.500"/></g>
    </svg>`,
    envelope: `<svg class="contact__art" viewBox="0 -46 200 186" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path class="flap" d="M14 30 100 98l86-68"/>
      <g class="letter"><path d="M36 30V-14h128v44" fill="var(--ivory)"/><path d="M52 2h58M52 13h96M52 24h72" opacity=".55"/></g>
      <path d="M14 30h172v106H14Z"/>
      <path d="M14 136 80 82M186 136l-66-54"/>
      <g class="seal"><circle class="r" cx="100" cy="97" r="17"/><use href="#lbs-emblem" x="91.500" y="85" width="17" height="23" style="color:var(--ivory)"/></g>
    </svg>`,
    bag: `<svg class="bag__art" viewBox="0 0 96 110" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 36h60l6 64H12l6-64Z"/><path d="M34 47V28a14 14 0 0 1 28 0v19"/><use href="#lbs-emblem" x="40" y="57" width="16" height="21" style="color:var(--ruby)"/></svg>`,
  };

  /* ======================================================================
     Views
     ====================================================================== */
  function viewHome() {
    const feats = D.featured.map(f => ({ ...f, p: byHandle[f.handle] }));
    const brandSet = BRANDS.map(b => `<a href="#/collections/all?brand=${encodeURIComponent(b)}">${esc(b)}</a><svg viewBox="0 0 144 191" aria-hidden="true"><use href="#lbs-emblem"/></svg>`).join('');
    const html = `
    <section class="hero" id="hero" data-theme="dark">
      <div class="hero__media" id="hero-media">
        <img src="${asset('assets/img/hero-poster.webp')}" alt="" fetchpriority="high" decoding="async">
        <video id="hero-video" muted loop playsinline preload="auto" aria-hidden="true" tabindex="-1"></video>
        <div class="hero__shade"></div><div class="hero__grain"></div>
      </div>
      <div class="hero__inner" id="hero-inner">
        <p class="hero__kicker eyebrow" data-reveal="fade" style="--d:.1s"><i></i>Le Bon Secret</p>
        <h1 class="hero__title" data-reveal="lines">Europe’s Best-Kept Fashion <em>Secrets</em></h1>
        <div class="hero__foot" data-reveal="up" style="--d:.45s">
          <p class="hero__lede">European fashion and accessories, selected for style and value.</p>
          <a class="btn btn--ivory" href="#/collections/all" data-magnetic><span>Shop the edit</span>${ic('arrow')}</a>
        </div>
      </div>
      <div class="hero__scroll" aria-hidden="true"><span>Scroll</span><i></i></div>
    </section>

    <div class="marquee" aria-label="Brands">
      <div class="marquee__track"><div class="marquee__set">${brandSet}</div><div class="marquee__set" aria-hidden="true">${brandSet.replace(/<a /g, '<a tabindex="-1" ')}</div></div>
    </div>

    <section class="sec">
      <div class="wrap">
        <header class="sec-head">
          <h2 class="h-xl" data-reveal="lines">The Designer <em>Edit</em></h2>
          <div class="sec-head__meta"><a class="link-arrow" href="#/collections/all">Shop the edit${ic('arrow')}</a></div>
        </header>
        <div class="edit__grid">
          ${feats.map((f, i) => `
          <a class="feature feature--${i ? 'b' : 'a'}" href="#/products/${f.handle}" data-cursor="View" data-tilt>
            <div class="feature__frame" data-reveal="mask" style="--d:${i * 0.15}s">
              <div class="m"><div class="mi">
                <span class="feature__tag eyebrow">${esc(f.p.maker)}</span>
                <span class="feature__price">${money(f.p.price)}</span>
                ${pimg(f.p, { cls: 'feature__img', alt: f.title })}
              </div></div>
            </div>
            <div class="feature__cap" data-reveal="up" style="--d:${0.2 + i * 0.15}s">
              <h3 class="h-md">${esc(f.title)}</h3>
              <span class="link-arrow">View details${ic('arrow')}</span>
            </div>
          </a>`).join('')}
        </div>
      </div>
    </section>

    <section class="sec sec--paper">
      <div class="wrap">
        <header class="sec-head">
          <h2 class="h-xl" data-reveal="lines">Shop by <em>collection</em></h2>
          <div class="sec-head__meta"><a class="link-arrow" href="#/collections">Collections${ic('arrow')}</a></div>
        </header>
        <div class="panels" data-reveal="up">
          ${D.collections.map((c, i) => `
          <a class="panel" href="#/collections/${c.handle}" data-cursor="View">
            <div class="panel__top eyebrow"><span>${plural(c.count, 'item', 'items')}</span><span>${String(i + 1).padStart(2, '0')} / ${String(D.collections.length).padStart(2, '0')}</span></div>
            ${pimg(byHandle[c.img], { cls: 'panel__img', alt: c.title })}
            <div class="panel__meta"><h3>${esc(c.title)}</h3><span class="panel__go">${ic('arrow')}</span></div>
          </a>`).join('')}
        </div>
      </div>
    </section>

    <section class="sec sec--tight">
      ${rail(P, { title: 'Catalog', count: plural(P.length, 'item', 'items'), link: '#/collections/all', linkLabel: 'View all' })}
    </section>

    <section class="sec detail" data-theme="dark">
      <div class="wrap">
        <div class="detail__top">
          <div class="detail__copy">
            <h2 class="h-xl" data-reveal="lines">An eye for <em>detail</em></h2>
            <p class="lede" data-reveal="up" style="--d:.2s">European brands, selected for design and quality.</p>
          </div>
          <figure class="detail__fig" data-reveal="up">
            <div class="detail__frame"><img src="${asset('assets/img/atelier-card.webp')}" alt="Le Bon Secret card with the ruby emblem, on midnight linen beside ruby silk" loading="lazy" decoding="async" data-parallax=".1"></div>
          </figure>
        </div>
        <dl class="stats" data-reveal="up">
          <div><dt>Items</dt><dd data-count="${P.length}">${P.length}</dd></div>
          <div><dt>Brands</dt><dd data-count="${BRANDS.length}">${BRANDS.length}</dd></div>
          <div><dt>Collections</dt><dd data-count="${D.collections.length}">${D.collections.length}</dd></div>
        </dl>
        <ol class="pillars">
          <li class="pillar" data-reveal="up">${ART.compass}<h3><span>01 /</span>European discovery</h3><p>From established houses to independent labels.</p></li>
          <li class="pillar" data-reveal="up" style="--d:.12s">${ART.gem}<h3><span>02 /</span>Style and value</h3><p>Distinctive pieces, selected with value in mind.</p></li>
          <li class="pillar" data-reveal="up" style="--d:.24s">${ART.hanger}<h3><span>03 /</span>Personal sourcing</h3><p>The pieces you choose, sourced to order, subject to availability.</p><a class="btn btn--ivory btn--sm" href="#/pages/contact"><span>Ask about a piece</span>${ic('arrow')}</a></li>
        </ol>
      </div>
    </section>`;

    return {
      title: 'Le Bon Secret', nav: 'home', home: true, html,
      mount(main) {
        const v = $('#hero-video', main);
        if (v && !REDUCE) {
          v.src = asset(window.innerWidth < 700 ? 'assets/video/hero-sm.mp4' : 'assets/video/hero.mp4');
          v.addEventListener('playing', () => v.classList.add('is-playing'), { once: true });
          const p = v.play();
          if (p && p.catch) p.catch(() => {});
        }
      },
    };
  }

  /* ---------- Collections index ---------- */
  function viewCollections() {
    const html = `<div class="page">
      <div class="wrap phead">
        ${crumbs([['Home', '#/'], ['Collections']])}
        <div class="phead__row"><h1 data-reveal="lines">Collections</h1><p class="phead__count"><b>${D.collections.length}</b>collections</p></div>
      </div>
      <div class="wrap"><div class="cindex">
        ${D.collections.map((c, i) => `<a class="crow" href="#/collections/${c.handle}" data-reveal="up" style="--d:${i * 0.08}s">
          <span class="crow__n">${String(i + 1).padStart(2, '0')}</span>
          <span class="crow__t">${esc(c.title)}</span>
          <span class="crow__c">${plural(c.count, 'item', 'items')}</span>
          <span class="crow__img">${pimg(byHandle[c.img], { sm: true, alt: '' })}</span>
        </a>`).join('')}
        <a class="crow" href="#/collections/all" data-reveal="up" style="--d:${D.collections.length * 0.08}s">
          <span class="crow__n">${String(D.collections.length + 1).padStart(2, '0')}</span>
          <span class="crow__t">Catalog</span>
          <span class="crow__c">${plural(P.length, 'item', 'items')}</span>
          <span class="crow__img">${pimg(byHandle[D.featured[1].handle], { sm: true, alt: '' })}</span>
        </a>
      </div></div>
    </div>`;
    return { title: 'Collections – Le Bon Secret', nav: 'collections', html };
  }

  /* ---------- Catalog / collection / search ---------- */
  const SORTS = [
    ['featured', 'Featured'],
    ['title-asc', 'Alphabetically, A–Z'],
    ['title-desc', 'Alphabetically, Z–A'],
    ['price-asc', 'Price, low to high'],
    ['price-desc', 'Price, high to low'],
    ['date-asc', 'Date, old to new'],
    ['date-desc', 'Date, new to old'],
  ];

  function viewCatalog(handle, query, isSearch) {
    const col = D.collections.find(c => c.handle === handle);
    if (!isSearch && handle !== 'all' && !col) return viewLost();
    const q = isSearch ? (query.get('q') || '').trim() : '';
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const base = isSearch
      ? P.filter(p => words.every(w => (p.title + ' ' + p.vendor + ' ' + p.collections.join(' ')).toLowerCase().includes(w)))
      : inCollection(handle);
    const title = isSearch ? 'Search' : col ? col.title : 'Products';
    const top = Math.max(250, Math.ceil(Math.max(0, ...base.map(p => p.price)) / 250) * 250);
    const BINS = 16;
    const hi = base.length ? Math.max(...base.map(p => p.price)) : 0;

    const st = {
      brands: new Set(query.getAll('brand').filter(b => BRANDS.includes(b))),
      stock: new Set(),
      min: 0, max: top,
      sort: SORTS.some(s => s[0] === query.get('sort')) ? query.get('sort') : 'featured',
      size: store.get('lbs-grid', 's') === 'l' ? 'l' : 's',
    };
    const brandsHere = BRANDS.filter(b => base.some(p => p.vendor === b));
    const stockCount = { in: base.filter(p => p.variants.some(v => v.available)).length };
    stockCount.out = base.length - stockCount.in;

    const html = `<div class="page">
      <div class="wrap phead">
        ${crumbs(isSearch ? [['Home', '#/'], ['Search']] : col ? [['Home', '#/'], ['Collections', '#/collections'], [col.title]] : [['Home', '#/'], ['Catalog']])}
        <div class="phead__row">
          <h1 data-reveal="lines">${esc(title)}</h1>
          <p class="phead__count" aria-live="polite"><b id="n-count">${base.length}</b><span id="n-label">${base.length === 1 ? 'item' : 'items'}</span></p>
        </div>
      </div>
      <div class="wrap">
        <div class="colchips" data-reveal="up">
          <span class="colchip__label">Shop by collection</span>
          <a class="colchip${!isSearch && handle === 'all' ? ' is-on' : ''}" href="#/collections/all"><b>All</b><small>${P.length}</small></a>
          ${D.collections.map(c => `<a class="colchip${c.handle === handle ? ' is-on' : ''}" href="#/collections/${c.handle}"><i>${pimg(byHandle[c.img], { sm: true, alt: '' })}</i><b>${esc(c.title)}</b><small>${c.count}</small></a>`).join('')}
        </div>
      </div>
      <div class="toolbar" id="toolbar">
        <div class="wrap toolbar__in">
          <button class="tbtn" id="f-toggle" type="button" aria-expanded="false" aria-controls="tray">${ic('sliders')}<span>Filter</span><b id="f-n" hidden>0</b></button>
          <div class="toolbar__chips" id="f-chips"></div>
          <div class="toolbar__right">
            <div class="sort">
              <button class="tbtn" id="sort-btn" type="button" aria-haspopup="listbox" aria-expanded="false">${ic('sort')}<span>Sort</span><span class="sort__val" id="sort-val"></span></button>
              <div class="sort__menu" id="sort-menu" role="listbox" aria-label="Sort" hidden>
                ${SORTS.map(s => `<button type="button" role="option" data-sort="${s[0]}">${s[1]}${ic('check')}</button>`).join('')}
              </div>
            </div>
            <div class="gridsw" role="group" aria-label="Column grid">
              <button type="button" data-size="l" aria-label="Large grid">${ic('grid-l')}</button>
              <button type="button" data-size="s" aria-label="Compact grid">${ic('grid-s')}</button>
            </div>
          </div>
        </div>
      </div>
      <div class="tray" id="tray"><div class="tray__clip"><div class="wrap tray__in">
        <div class="fgroup">
          <h3>Availability</h3>
          <label class="check${stockCount.in ? '' : ' is-disabled'}"><input type="checkbox" data-stock="in"><i>${ic('check')}</i>In stock<small>${stockCount.in}</small></label>
          <label class="check${stockCount.out ? '' : ' is-disabled'}"><input type="checkbox" data-stock="out"><i>${ic('check')}</i>Out of stock<small>${stockCount.out}</small></label>
        </div>
        <div class="fgroup">
          <h3>Price <button type="button" id="price-reset" hidden>Reset</button></h3>
          <div class="hist" id="hist" aria-hidden="true">${'<i></i>'.repeat(BINS)}</div>
          <div class="range">
            <div class="range__fill" id="range-fill"></div>
            <input type="range" id="r-min" min="0" max="${top}" step="10" value="0" aria-label="Minimum price">
            <input type="range" id="r-max" min="0" max="${top}" step="10" value="${top}" aria-label="Maximum price">
          </div>
          <div class="range__vals"><span id="v-min"></span><span id="v-max"></span></div>
          <p class="range__note">The highest price is ${money(hi)}</p>
        </div>
        <div class="fgroup">
          <h3>Brand</h3>
          <div class="brands">${brandsHere.map(b => `<label class="check"><input type="checkbox" data-brand="${esc(b)}"${st.brands.has(b) ? ' checked' : ''}><i>${ic('check')}</i>${esc(b)}<small>${base.filter(p => p.vendor === b).length}</small></label>`).join('')}</div>
        </div>
      </div></div></div>
      <div class="wrap"><div class="grid" id="grid" data-size="${st.size}"></div></div>
    </div>`;

    return {
      title: `${title} – Le Bon Secret`, nav: isSearch ? '' : handle === 'all' ? 'catalog' : 'collections', html,
      mount(main) {
        const grid = $('#grid', main), tray = $('#tray', main), fToggle = $('#f-toggle', main);
        const nodes = new Map(base.map((p, i) => [p.handle, el(card(p, i))]));
        const rMin = $('#r-min', main), rMax = $('#r-max', main);
        const bars = $$('#hist i', main);
        const counts = Array(BINS).fill(0);
        base.forEach(p => { counts[Math.min(BINS - 1, Math.floor((p.price / top) * BINS))]++; });
        const peak = Math.max(1, ...counts);
        bars.forEach((b, i) => { b.style.height = `${counts[i] ? 14 + (counts[i] / peak) * 86 : 3}%`; b.dataset.n = counts[i]; });

        const sorted = list => {
          const a = list.slice();
          const t = (x, y) => x.title.localeCompare(y.title, 'en', { sensitivity: 'base' });
          switch (st.sort) {
            case 'title-desc': return a.sort((x, y) => t(y, x));
            case 'price-asc': return a.sort((x, y) => x.price - y.price);
            case 'price-desc': return a.sort((x, y) => y.price - x.price);
            case 'date-asc': return a.sort((x, y) => x.created.localeCompare(y.created));
            case 'date-desc': return a.sort((x, y) => y.created.localeCompare(x.created));
            default: return a.sort(t);
          }
        };
        const current = () => sorted(base.filter(p => {
          const avail = p.variants.some(v => v.available);
          if (st.brands.size && !st.brands.has(p.vendor)) return false;
          if (st.stock.size === 1 && (st.stock.has('in') ? !avail : avail)) return false;
          return p.price >= st.min && p.price <= st.max;
        }));

        function paintRange() {
          const a = (st.min / top) * 100, b = (st.max / top) * 100;
          const fill = $('#range-fill', main);
          fill.style.left = a + '%'; fill.style.width = Math.max(0, b - a) + '%';
          $('#v-min', main).textContent = money(st.min); $('#v-max', main).textContent = money(st.max);
          bars.forEach((bar, i) => { const lo = (i / BINS) * top, up = ((i + 1) / BINS) * top; bar.classList.toggle('is-on', up > st.min && lo < st.max); });
          $('#price-reset', main).hidden = st.min === 0 && st.max === top;
        }

        function paint(animate) {
          const list = current();
          const before = new Map();
          if (animate && !REDUCE) $$('.card', grid).forEach(n => before.set(n, n.getBoundingClientRect()));
          if (list.length) {
            const frag = doc.createDocumentFragment();
            list.forEach(p => frag.appendChild(nodes.get(p.handle)));
            grid.replaceChildren(frag);
          } else {
            grid.innerHTML = `<div class="grid__empty"><p>${isSearch && !base.length ? `No results found for “${esc(q)}”. Check the spelling or use a different word or phrase.` : 'No products found'}</p>${isSearch && !base.length ? `<a class="btn btn--ghost" href="#/collections/all"><span>Continue shopping</span>${ic('arrow')}</a>` : `<button class="btn btn--ghost" type="button" data-clear><span>Clear all</span></button>`}</div>`;
          }
          if (animate && !REDUCE) {
            list.forEach((p, i) => {
              const n = nodes.get(p.handle), a = before.get(n), b = n.getBoundingClientRect();
              n.classList.add('is-in');
              if (a) {
                const dx = a.left - b.left, dy = a.top - b.top, s = a.width / b.width;
                if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(s - 1) > 0.01) n.animate([{ transform: `translate(${dx}px,${dy}px) scale(${s})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 800, easing: EASE });
              } else {
                n.animate([{ opacity: 0, transform: 'translateY(26px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: Math.min(i, 8) * 40, easing: EASE, fill: 'backwards' });
              }
            });
          }
          Reveal.scan(grid);

          $('#n-count', main).textContent = list.length;
          $('#n-label', main).textContent = isSearch ? (list.length === 1 ? 'result' : 'results') : list.length === 1 ? 'item' : 'items';
          $('#sort-val', main).textContent = SORTS.find(s => s[0] === st.sort)[1];
          $$('#sort-menu [data-sort]', main).forEach(b => b.setAttribute('aria-selected', b.dataset.sort === st.sort));
          $$('.gridsw [data-size]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.size === st.size));

          const chips = [];
          if (isSearch && q) chips.push(`<a class="fchip" href="#/collections/all" aria-label="Clear search">“${esc(q)}”${ic('close')}</a>`);
          st.stock.forEach(s => chips.push(`<button class="fchip" type="button" data-rm-stock="${s}">${s === 'in' ? 'In stock' : 'Out of stock'}${ic('close')}</button>`));
          if (st.min > 0 || st.max < top) chips.push(`<button class="fchip" type="button" data-rm-price>${money(st.min)} – ${money(st.max)}${ic('close')}</button>`);
          st.brands.forEach(b => chips.push(`<button class="fchip" type="button" data-rm-brand="${esc(b)}">${esc(b)}${ic('close')}</button>`));
          const n = st.stock.size + st.brands.size + (st.min > 0 || st.max < top ? 1 : 0);
          if (n > 1) chips.push('<button class="fchip fchip--clear" type="button" data-clear>Clear all</button>');
          $('#f-chips', main).innerHTML = chips.join('');
          const badge = $('#f-n', main); badge.hidden = !n; badge.textContent = n;

          const qs = new URLSearchParams();
          if (isSearch && q) qs.set('q', q);
          st.brands.forEach(b => qs.append('brand', b));
          if (st.sort !== 'featured') qs.set('sort', st.sort);
          Router.replace((isSearch ? '#/search' : `#/collections/${handle}`) + (qs.toString() ? '?' + qs : ''));
        }

        function clearAll() {
          st.brands.clear(); st.stock.clear(); st.min = 0; st.max = top;
          rMin.value = 0; rMax.value = top;
          $$('.tray input[type=checkbox]', main).forEach(c => { c.checked = false; });
          paintRange(); paint(true);
        }

        const closeSort = () => { $('#sort-menu', main).hidden = true; $('#sort-btn', main).setAttribute('aria-expanded', 'false'); };
        onMain('click', e => {
          const t = e.target.closest('button, a');
          if (!t) { closeSort(); return; }
          if (t.id === 'f-toggle') {
            const open = !tray.classList.contains('is-open');
            tray.classList.toggle('is-open', open); fToggle.setAttribute('aria-expanded', open);
            if (open) { const y = $('#toolbar', main).getBoundingClientRect().top + window.scrollY - (root.classList.contains('hdr-shown') ? parseFloat(getComputedStyle(root).getPropertyValue('--hdr-h')) : 0); if (window.scrollY > y) window.scrollTo({ top: y, behavior: REDUCE ? 'auto' : 'smooth' }); }
          } else if (t.id === 'sort-btn') {
            const m = $('#sort-menu', main); m.hidden = !m.hidden; t.setAttribute('aria-expanded', !m.hidden);
            if (!m.hidden) { const sel = $('[aria-selected="true"]', m); if (sel) sel.focus(); }
            return;
          } else if (t.dataset.sort) { st.sort = t.dataset.sort; paint(true); $('#sort-btn', main).focus(); }
          else if (t.dataset.size) { st.size = t.dataset.size; store.set('lbs-grid', st.size); const b = new Map(); $$('.card', grid).forEach(n => b.set(n, n.getBoundingClientRect())); grid.dataset.size = st.size; if (!REDUCE) $$('.card', grid).forEach(n => { const a = b.get(n), c = n.getBoundingClientRect(); n.animate([{ transform: `translate(${a.left - c.left}px,${a.top - c.top}px) scale(${a.width / c.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 800, easing: EASE }); }); paint(false); }
          else if (t.dataset.rmStock) { st.stock.delete(t.dataset.rmStock); $(`[data-stock="${t.dataset.rmStock}"]`, main).checked = false; paint(true); }
          else if (t.dataset.rmBrand) { st.brands.delete(t.dataset.rmBrand); const c = $$('[data-brand]', main).find(x => x.dataset.brand === t.dataset.rmBrand); if (c) c.checked = false; paint(true); }
          else if ('rmPrice' in t.dataset || t.id === 'price-reset') { st.min = 0; st.max = top; rMin.value = 0; rMax.value = top; paintRange(); paint(true); }
          else if ('clear' in t.dataset) clearAll();
          closeSort();
        });
        onMain('keydown', e => {
          if (e.key === 'Escape' && !$('#sort-menu', main).hidden) { closeSort(); $('#sort-btn', main).focus(); }
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest('#sort-menu')) {
            e.preventDefault();
            const opts = $$('#sort-menu button', main); const i = opts.indexOf(doc.activeElement);
            opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus();
          }
        });
        onMain('change', e => {
          const t = e.target;
          if (t.dataset.brand) { t.checked ? st.brands.add(t.dataset.brand) : st.brands.delete(t.dataset.brand); paint(true); }
          else if (t.dataset.stock) { t.checked ? st.stock.add(t.dataset.stock) : st.stock.delete(t.dataset.stock); paint(true); }
          else if (t === rMin || t === rMax) paint(true);
        });
        const onRange = e => {
          let a = +rMin.value, b = +rMax.value;
          if (a > b - 10) { if (e.target === rMin) { a = b - 10; rMin.value = a; } else { b = a + 10; rMax.value = b; } }
          st.min = a; st.max = b; paintRange();
        };
        rMin.addEventListener('input', onRange); rMax.addEventListener('input', onRange);

        paintRange(); paint(false);
        if (st.brands.size) { tray.classList.add('is-open'); fToggle.setAttribute('aria-expanded', 'true'); }
      },
    };
  }

  /* ---------- Product ---------- */
  function refCard(p) {
    const r = p.ref; if (!r) return '';
    return `<section class="ref" aria-label="Price reference" data-reveal="up">
      <div class="ref__head"><span class="eyebrow">Price reference</span><span class="ref__date">${ic('clock')}Checked ${esc(r.date)}</span></div>
      <div class="ref__flow">
        <div class="ref__amt"><strong class="num">${esc(r.eur)}${r.was ? `<s>${esc(r.was)}</s>` : ''}</strong><span>Source price${r.at ? ` · ${esc(r.at)}` : ''}</span>${r.off ? `<em>${esc(r.off)}</em>` : ''}</div>
        <div class="ref__line" aria-hidden="true"></div>
        <div class="ref__amt"><strong class="num">${r.approx ? '≈ ' : ''}${esc(r.sgd)}</strong><span>${esc(r.label)}</span></div>
      </div>
      <p class="ref__foot">${ic('info')}<span>${esc(r.excl)}.</span></p>
    </section>`;
  }

  function viewProduct(handle) {
    const p = byHandle[handle];
    if (!p) return viewLost();
    const others = P.filter(o => o !== p);
    const score = o => (o.vendor === p.vendor ? 2 : 0) + (o.collections.some(c => p.collections.includes(c)) ? 3 : 0);
    const related = others.map((o, i) => [o, score(o), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 8).map(x => x[0]);
    const html = `<div class="page">
      <div class="wrap">
        <div style="padding-top:clamp(16px,2vw,28px)">${crumbs([['Home', '#/'], ['Catalog', '#/collections/all'], [p.maker]])}</div>
        <div class="pdp">
          <div class="pdp__gallery">
            <div class="pdp__stage" id="stage" role="button" tabindex="0" aria-label="Zoom image" data-reveal="mask">
              <div class="m"><div class="mi">${pimg(p, { eager: true })}</div></div>
              <svg class="pdp__mark" viewBox="0 0 144 191" aria-hidden="true"><use href="#lbs-emblem"/></svg>
              <span class="pdp__hint eyebrow">${ic('zoom')}Zoom</span>
            </div>
          </div>
          <div class="pdp__info">
            <div data-reveal="fade">
              <a class="pdp__maker eyebrow" href="#/collections/all?brand=${encodeURIComponent(p.vendor)}">${esc(p.maker)}</a>
            </div>
            <h1 class="pdp__title" data-reveal="lines">${esc(p.name)}</h1>
            <div class="pdp__price" data-reveal="up" style="--d:.15s"><strong class="num">${money(p.price)}</strong><span>SGD</span></div>
            ${p.option ? `<div class="opt" data-reveal="up" style="--d:.2s">
              <div class="opt__label"><span>${esc(p.option)}</span><b id="opt-val">${esc(p.variants[0].title)}</b></div>
              <div class="opt__pills" role="radiogroup" aria-label="${esc(p.option)}">${p.variants.map((v, i) => `<button class="pill" type="button" role="radio" aria-checked="${i === 0}" data-vid="${v.id}"${v.available ? '' : ' disabled'}>${esc(v.title)}</button>`).join('')}</div>
            </div>` : ''}
            <div class="buy" id="buy" data-reveal="up" style="--d:.25s">
              <div class="qty qty--lg"><button type="button" data-q="-1" aria-label="Decrease quantity">${ic('minus')}</button><output id="qty" aria-live="polite">1</output><button type="button" data-q="1" aria-label="Increase quantity">${ic('plus')}</button></div>
              <button class="btn btn--block" id="add" type="button">${ic('bag')}<span class="btn__swap"><span>Add to cart</span><span>Added</span></span></button>
              <a class="btn btn--ghost btn--block" id="buy-now" href="#" target="_blank" rel="noopener"><span>Buy it now</span>${ic('arrow-ne')}</a>
              <a class="buy__more" id="buy-more" href="#" target="_blank" rel="noopener">More payment options</a>
            </div>
            <p class="promise" data-reveal="up">${ic('hanger')}<span>The pieces you choose, sourced to order, subject to availability.</span></p>
            ${refCard(p)}
            <section class="pdp__block" data-reveal="up"><h2>Details</h2><div class="prose">${p.desc.map(d => `<p>${d}</p>`).join('')}</div></section>
            ${p.note.length ? `<section class="pdp__block" data-reveal="up"><h2>Sourcing note</h2><div class="prose prose--note">${p.note.map(d => `<p>${d}</p>`).join('')}</div></section>` : ''}
            <a class="ask" href="#/pages/contact?piece=${p.handle}" data-reveal="up"><span>${ic('chat')}Questions about this piece?</span>${ic('arrow')}</a>
          </div>
        </div>
      </div>
      <section class="sec sec--tight sec--paper">
        ${rail(related, { title: 'You may also like', link: '#/collections/all', linkLabel: 'View all' })}
      </section>
      <div class="buybar" id="buybar"><div class="wrap buybar__in">
        <div class="buybar__img">${pimg(p, { sm: true, alt: '' })}</div>
        <div class="buybar__t"><b>${esc(p.title)}</b><small id="bb-sub"></small></div>
        <button class="btn btn--sm" id="bb-add" type="button">${ic('bag')}<span>Add to cart</span></button>
      </div></div>
    </div>`;

    return {
      title: `${p.title} – Le Bon Secret`, nav: 'catalog', html,
      mount(main) {
        let v = p.variants.find(x => x.available) || p.variants[0], qty = 1;
        const add = $('#add', main), buybar = $('#buybar', main);
        const sync = () => {
          $$('.opt .pill', main).forEach(b => b.setAttribute('aria-checked', String(+b.dataset.vid === v.id)));
          const ov = $('#opt-val', main); if (ov) ov.textContent = v.title;
          $('#qty', main).textContent = qty;
          const url = `${D.shop.url}/cart/${v.id}:${qty}`;
          $('#buy-now', main).href = url; $('#buy-more', main).href = url;
          $('#bb-sub', main).textContent = [p.option ? v.title : '', money(p.price)].filter(Boolean).join(' · ');
        };
        const doAdd = btn => {
          Cart.add(v.id, qty);
          if (btn === add) { add.classList.add('is-done'); setTimeout(() => add.classList.remove('is-done'), 1800); }
          setTimeout(() => Bag.open(), REDUCE ? 0 : 450);
        };
        onMain('click', e => {
          const t = e.target.closest('button');
          if (!t) return;
          if (t.dataset.vid && t.closest('.opt')) { v = p.variants.find(x => x.id === +t.dataset.vid); sync(); }
          else if (t.dataset.q && t.closest('#buy')) { qty = clamp(qty + +t.dataset.q, 1, 9); sync(); }
          else if (t === add || t.id === 'bb-add') doAdd(t);
        });
        onMain('keydown', e => {
          const g = e.target.closest('.opt__pills'); if (!g || !/^Arrow/.test(e.key)) return;
          e.preventDefault();
          const pills = $$('.pill:not([disabled])', g); const i = pills.indexOf(doc.activeElement);
          const n = pills[(i + (/Right|Down/.test(e.key) ? 1 : -1) + pills.length) % pills.length]; n.focus(); n.click();
        });
        sync();

        const stage = $('#stage', main);
        const setOrigin = e => { const r = stage.getBoundingClientRect(); stage.style.setProperty('--zx', clamp(((e.clientX - r.left) / r.width) * 100, 0, 100) + '%'); stage.style.setProperty('--zy', clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) + '%'); };
        stage.addEventListener('click', e => { setOrigin(e); stage.classList.toggle('is-zoom'); });
        stage.addEventListener('pointermove', e => { if (stage.classList.contains('is-zoom')) setOrigin(e); });
        stage.addEventListener('pointerleave', () => stage.classList.remove('is-zoom'));
        stage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stage.classList.toggle('is-zoom'); } });

        /* sticky buy bar once the main buy block has scrolled away (measured on
           scroll, so a jump straight past the block still shows it) */
        const buy = $('#buy', main); let tick = 0;
        const checkBar = () => { tick = 0; buybar.classList.toggle('is-on', buy.getBoundingClientRect().bottom < 0); };
        window.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(checkBar); }, { passive: true, signal: viewAC.signal });
      },
    };
  }

  /* ---------- Contact ---------- */
  function viewContact(query) {
    const piece = byHandle[query.get('piece')];
    const html = `<div class="page"><div class="wrap">
      <div class="phead">${crumbs([['Home', '#/'], ['Contact']])}</div>
      <div class="contact" id="contact">
        <div class="contact__copy">
          <h1 class="display" data-reveal="lines">Contact</h1>
          <p class="lede" data-reveal="up" style="--d:.15s">Questions about a piece or your order? We’d love to hear from you.</p>
          <div data-reveal="up" style="--d:.3s">${ART.envelope}</div>
        </div>
        <form class="contact__form" id="contact-form" novalidate data-reveal="up" style="--d:.2s">
          <div class="field"><input id="c-name" name="contact[name]" type="text" autocomplete="name" placeholder=" "><label for="c-name">Name</label></div>
          <div class="field"><input id="c-email" name="contact[email]" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" required placeholder=" " aria-describedby="c-email-err"><label for="c-email">Email*</label><p class="field__err" id="c-email-err">Enter a valid email address.</p></div>
          <div class="field"><input id="c-phone" name="contact[phone]" type="tel" autocomplete="tel" placeholder=" "><label for="c-phone">Phone</label></div>
          <div class="field"><textarea id="c-body" name="contact[body]" rows="4" placeholder=" ">${piece ? esc(piece.title) + '\n\n' : ''}</textarea><label for="c-body">Comment</label></div>
          <button class="btn contact__submit" type="submit" data-magnetic><span>Submit</span>${ic('arrow')}</button>
        </form>
      </div>
    </div></div>`;
    return {
      title: 'Contact – Le Bon Secret', nav: 'contact', html,
      mount(main) {
        const form = $('#contact-form', main), email = $('#c-email', main);
        const ok = () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
        email.addEventListener('input', () => { if (ok()) email.closest('.field').classList.remove('is-bad'); });
        form.addEventListener('submit', e => {
          e.preventDefault();
          if (!ok()) { email.closest('.field').classList.add('is-bad'); email.setAttribute('aria-invalid', 'true'); email.focus(); return; }
          $('#contact', main).classList.add('is-sent');
          const done = el(`<div class="contact__done" role="status"><span class="eyebrow" style="color:var(--ruby)">Contact</span><h2>Thanks for contacting us.</h2><p>We’ll get back to you as soon as possible.</p><small>Design preview: this form is not connected to the store inbox yet, so nothing was sent.</small></div>`);
          form.replaceWith(done);
        });
      },
    };
  }

  /* ---------- Policy & not found ---------- */
  function viewPolicy() {
    return {
      title: 'Privacy policy – Le Bon Secret', nav: '',
      html: `<div class="page"><div class="wrap">
        <div class="phead">${crumbs([['Home', '#/'], ['Privacy policy']])}<div class="phead__row"><h1 data-reveal="lines" style="font-size:clamp(2.8rem,7vw,7rem)">Privacy policy</h1></div></div>
        <div class="policy"><div class="policy__body" data-reveal="up">${D.privacy}</div></div>
      </div></div>`,
    };
  }
  function viewLost() {
    return {
      title: '404 Not Found – Le Bon Secret', nav: '',
      html: `<div class="lost"><svg viewBox="0 0 144 191" aria-hidden="true"><use href="#lbs-emblem"/></svg><h1 class="h-xl">Page not found</h1><a class="btn" href="#/collections/all"><span>Continue shopping</span>${ic('arrow')}</a></div>`,
    };
  }

  /* ======================================================================
     Router
     ====================================================================== */
  const main = $('#main');
  const veil = $('#veil');
  const hdr = $('#hdr');
  let leaveFns = [];
  const onLeave = fn => leaveFns.push(fn);
  /* listeners a view puts on shared nodes (main, window) are tied to this
     controller and dropped when the view is replaced */
  let viewAC = new AbortController();
  const onMain = (type, fn) => main.addEventListener(type, fn, { signal: viewAC.signal });
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const Router = {
    current: '', view: null, first: true, busy: false,
    parse(href) {
      let h = (href || '').replace(/^#/, '') || '/';
      if (h[0] !== '/') h = '/';
      const i = h.indexOf('?');
      const path = (i < 0 ? h : h.slice(0, i)).replace(/\/+$/, '') || '/';
      return { path, query: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) };
    },
    resolve(href) {
      const { path, query } = this.parse(href);
      const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
      if (!seg.length) return viewHome();
      if (seg[0] === 'collections' && seg.length === 1) return viewCollections();
      if (seg[0] === 'collections' && seg.length === 2) return viewCatalog(seg[1], query, false);
      if (seg[0] === 'products' && seg.length === 2) return viewProduct(seg[1]);
      if (seg[0] === 'pages' && seg[1] === 'contact') return viewContact(query);
      if (seg[0] === 'policies' && seg[1] === 'privacy-policy') return viewPolicy();
      if (seg[0] === 'search') return viewCatalog('all', query, true);
      if (seg[0] === 'cart') { setTimeout(() => Bag.open(), 500); return viewCatalog('all', query, false); }
      return viewLost();
    },
    replace(href) {
      this.current = href;
      try { history.replaceState(null, '', href); } catch (e) { /* sandboxed */ }
    },
    go(href) {
      if (this.busy) return;
      if (href === this.current) { window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }); return; }
      this.current = href;
      try { history.pushState(null, '', href); } catch (e) { /* sandboxed */ }
      this.render();
    },
    async render() {
      this.busy = true;
      const animate = !this.first && !REDUCE;
      Overlay.closeAll();
      if (animate) { veil.classList.remove('is-out'); veil.classList.add('is-in'); await wait(560); }
      leaveFns.forEach(f => { try { f(); } catch (e) { /* ignore */ } }); leaveFns = [];
      viewAC.abort(); viewAC = new AbortController();
      const view = this.resolve(this.current);
      this.view = view;
      main.innerHTML = view.html;
      doc.title = view.title;
      root.classList.toggle('is-home', !!view.home);
      $$('.hdr__nav a').forEach(a => a.classList.toggle('is-active', a.dataset.nav === view.nav));
      window.scrollTo(0, 0);
      Scroll.reset();
      if (view.mount) view.mount(main);
      enhance(main);
      if (animate) {
        await wait(60);
        veil.classList.remove('is-in'); veil.classList.add('is-out');
        setTimeout(() => veil.classList.remove('is-out'), 640);
      }
      if (!this.first) main.focus({ preventScroll: true });
      this.first = false; this.busy = false;
    },
  };

  doc.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#/"]');
    if (!a || a.target === '_blank') return;
    e.preventDefault();
    Router.go(a.getAttribute('href'));
  });
  const onHash = () => { const h = location.hash || '#/'; if (h[1] === '/' && h !== Router.current) { Router.current = h; Router.render(); } };
  window.addEventListener('hashchange', onHash);
  window.addEventListener('popstate', onHash);

  /* ======================================================================
     Motion: reveals, line splitting, scroll effects
     ====================================================================== */
  const Reveal = {
    io: null, live: false, pending: new Set(),
    init() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in'); this.io.unobserve(e.target);
        if (e.target.matches('.stats')) countUp(e.target);
      }), { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    },
    scan(scope) {
      $$('[data-reveal]:not(.is-in)', scope).forEach(n => {
        if (!this.io) { n.classList.add('is-in'); return; }
        if (this.live) this.io.observe(n); else this.pending.add(n);
      });
    },
    start() {
      this.live = true;
      this.pending.forEach(n => { if (this.io && n.isConnected) this.io.observe(n); else n.classList.add('is-in'); });
      this.pending.clear();
    },
  };

  function splitLines(node) {
    if (!node._src) node._src = node.innerHTML;
    const tokens = [];
    const walk = (n, tag) => n.childNodes.forEach(c => {
      if (c.nodeType === 3) c.textContent.split(/\s+/).filter(Boolean).forEach(w => tokens.push({ w, tag }));
      else if (c.nodeType === 1) walk(c, c.tagName.toLowerCase());
    });
    const tmp = doc.createElement('div'); tmp.innerHTML = node._src; walk(tmp, null);
    const wrap = t => (t.tag ? `<${t.tag}>${esc(t.w)}</${t.tag}>` : esc(t.w));
    node.innerHTML = tokens.map(t => `<span style="display:inline-block">${wrap(t)}</span>`).join(' ');
    const lines = []; let top = null;
    Array.from(node.children).forEach((s, i) => {
      const y = s.offsetTop;
      if (top === null || Math.abs(y - top) > 4) { lines.push([]); top = y; }
      lines[lines.length - 1].push(tokens[i]);
    });
    node.innerHTML = lines.map((l, i) => `<span class="ln"><span class="ln__in" style="--i:${i}">${l.map(wrap).join(' ')}</span></span>`).join(' ');
    node.classList.add('is-split');
    node._w = node.offsetWidth;
  }

  function countUp(scope) {
    if (REDUCE) return;
    $$('[data-count]', scope).forEach((n, i) => {
      const to = +n.dataset.count, t0 = performance.now() + i * 120, dur = 1300;
      n.textContent = '0';
      const step = t => { const k = clamp((t - t0) / dur, 0, 1); n.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  const Scroll = {
    last: 0, hidden: false, ticking: false, para: [], hero: null, heroIn: null, heroMedia: null,
    reset() {
      this.last = 0; this.hidden = false;
      this.hero = $('#hero'); this.heroIn = $('#hero-inner'); this.heroMedia = $('#hero-media');
      this.para = REDUCE ? [] : $$('[data-parallax]');
      this.frame();
    },
    frame() {
      this.ticking = false;
      const y = window.scrollY, vh = window.innerHeight;
      const overDark = !!this.hero && y < this.hero.offsetHeight - hdr.offsetHeight * 0.6;
      if (y > this.last + 4 && y > 260 && !Overlay.any()) this.hidden = true;
      else if (y < this.last - 4 || y < 120) this.hidden = false;
      hdr.classList.toggle('is-hidden', this.hidden);
      hdr.classList.toggle('on-dark', overDark);
      hdr.classList.toggle('is-solid', !overDark && y > 6);
      root.classList.toggle('hdr-shown', !this.hidden);
      this.last = y;
      if (this.hero && !REDUCE && y < vh * 1.2) {
        const k = clamp(y / this.hero.offsetHeight, 0, 1);
        this.heroMedia.style.transform = `translate3d(0,${k * 14}%,0) scale(${1 + k * 0.12})`;
        this.heroIn.style.transform = `translate3d(0,${-k * 90}px,0)`;
        this.heroIn.style.opacity = String(1 - k * 1.5);
      }
      this.para.forEach(n => {
        const r = n.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const d = clamp((r.top + r.height / 2 - vh / 2) * -(parseFloat(n.dataset.parallax) || 0.1), -r.height * 0.07, r.height * 0.07);
        n.style.transform = `translate3d(0,${d.toFixed(1)}px,0)`;
      });
    },
    on() { if (!this.ticking) { this.ticking = true; requestAnimationFrame(() => this.frame()); } },
  };
  window.addEventListener('scroll', () => Scroll.on(), { passive: true });

  function initRail(r) {
    const sec = r.closest('[data-railsec]') || r.parentNode;
    const bar = $('.rail-bar i', sec), prev = $('[data-rail-prev]', sec), next = $('[data-rail-next]', sec);
    const update = () => {
      const max = r.scrollWidth - r.clientWidth, w = clamp(r.clientWidth / r.scrollWidth, 0.08, 1), k = max > 0 ? clamp(r.scrollLeft / max, 0, 1) : 0;
      if (bar) { bar.style.width = w * 100 + '%'; bar.style.transform = `translateX(${(k * (1 - w) / w) * 100}%)`; }
      if (prev) prev.disabled = r.scrollLeft < 4;
      if (next) next.disabled = r.scrollLeft > max - 4;
    };
    const step = dir => r.scrollBy({ left: dir * Math.max(260, r.clientWidth * 0.7), behavior: REDUCE ? 'auto' : 'smooth' });
    if (prev) prev.addEventListener('click', () => step(-1));
    if (next) next.addEventListener('click', () => step(1));
    r.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    onLeave(() => window.removeEventListener('resize', update));
    update(); setTimeout(update, 400);

    /* drag to scroll with a little glide */
    let down = false, moved = false, x0 = 0, s0 = 0, vx = 0, lx = 0, lt = 0, raf = 0;
    r.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button || e.target.closest('button')) return;
      down = true; moved = false; x0 = lx = e.clientX; s0 = r.scrollLeft; vx = 0; lt = performance.now(); cancelAnimationFrame(raf);
    });
    const onMove = e => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 6) { moved = true; r.classList.add('is-drag'); }
      if (moved) { r.scrollLeft = s0 - dx; const now = performance.now(); vx = (e.clientX - lx) / Math.max(1, now - lt); lx = e.clientX; lt = now; }
    };
    window.addEventListener('pointermove', onMove);
    const up = () => {
      if (!down) return; down = false;
      if (!moved) return;
      setTimeout(() => r.classList.remove('is-drag'), 0);
      let v = vx * 16;
      const glide = () => { if (Math.abs(v) < 0.4) return; r.scrollLeft -= v; v *= 0.94; raf = requestAnimationFrame(glide); };
      if (!REDUCE) glide();
    };
    window.addEventListener('pointerup', up);
    r.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    r.addEventListener('dragstart', e => e.preventDefault());
    onLeave(() => { window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); });
  }

  function magnetic(n) {
    if (!FINE || REDUCE || n._mag) return; n._mag = true;
    n.addEventListener('mousemove', e => { const r = n.getBoundingClientRect(); n.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 16}px,${((e.clientY - r.top) / r.height - 0.5) * 12}px)`; });
    n.addEventListener('mouseleave', () => { n.style.transform = ''; });
  }
  function tilt(n) {
    if (!FINE || REDUCE) return;
    const frame = $('.feature__frame', n), img = $('.feature__img', n);
    n.addEventListener('mousemove', e => {
      const r = frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      frame.style.transform = `perspective(1400px) rotateX(${(-y * 3.2).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg)`;
      img.style.setProperty('--px', (x * -14).toFixed(1) + 'px'); img.style.setProperty('--py', (y * -14).toFixed(1) + 'px');
    });
    n.addEventListener('mouseleave', () => { frame.style.transform = ''; });
  }

  function enhance(scope) {
    $$('[data-reveal="lines"]', scope).forEach(n => { try { splitLines(n); } catch (e) { n.classList.add('is-split'); } });
    Reveal.scan(scope);
    $$('[data-rail]', scope).forEach(initRail);
    $$('[data-magnetic]', scope).forEach(magnetic);
    $$('[data-tilt]', scope).forEach(tilt);
  }
  let rw = window.innerWidth, rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (window.innerWidth === rw) return; rw = window.innerWidth;
      $$('[data-reveal="lines"].is-split').forEach(n => { if (n.offsetWidth !== n._w) { try { splitLines(n); } catch (e) { /* keep */ } } });
      Scroll.on();
    }, 180);
  });

  /* Cursor bubble over editorial media */
  (function cursor() {
    const c = $('#cursor');
    if (!FINE || REDUCE) { c.remove(); return; }
    const label = $('span', c);
    let tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0;
    const loop = () => { x += (tx - x) * 0.2; y += (ty - y) * 0.2; c.style.setProperty('--x', x.toFixed(1) + 'px'); c.style.setProperty('--y', y.toFixed(1) + 'px'); raf = on || Math.abs(tx - x) > 0.5 ? requestAnimationFrame(loop) : 0; };
    doc.addEventListener('mousemove', e => {
      tx = e.clientX; ty = e.clientY;
      const t = e.target.closest && e.target.closest('[data-cursor]');
      if (t && !on) { x = tx; y = ty; }
      on = !!t; c.classList.toggle('is-on', on);
      if (t) label.textContent = t.dataset.cursor;
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    doc.addEventListener('mouseleave', () => { on = false; c.classList.remove('is-on'); });
    window.addEventListener('scroll', () => { if (on) { on = false; c.classList.remove('is-on'); } }, { passive: true });
  })();

  /* Ruby silk: fine threads drifting across the closing band */
  (function silk() {
    const cv = $('#silk'); if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    let w = 0, h = 0, t = 0, run = false, raf = 0, last = 0;
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 1.5); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d); ctx.setTransform(d, 0, 0, d, 0, 0); draw(); };
    function draw() {
      ctx.clearRect(0, 0, w, h);
      const N = 54, stepX = Math.max(14, w / 70);
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        ctx.beginPath();
        for (let x = -stepX; x <= w + stepX; x += stepX) {
          const u = x / w;
          const y = h * (0.02 + 0.96 * k)
            + Math.sin(u * 3.1 + t * 0.55 + k * 2.6) * h * 0.2
            + Math.sin(u * 6.7 - t * 0.33 + k * 5.2) * h * 0.05
            + Math.cos(u * 1.4 + t * 0.21) * h * 0.22 * (k - 0.5);
          if (x <= -stepX) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        const a = 0.04 + 0.2 * Math.pow(Math.sin(k * Math.PI), 2);
        ctx.strokeStyle = `rgba(255,${(150 + 70 * k) | 0},${(172 + 50 * k) | 0},${a.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    const loop = now => { if (!run) return; if (now - last > 32) { t += 0.022; last = now; draw(); } raf = requestAnimationFrame(loop); };
    size();
    window.addEventListener('resize', size);
    if (REDUCE || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(es => { run = es[0].isIntersecting; cancelAnimationFrame(raf); if (run) raf = requestAnimationFrame(loop); }).observe(cv);
  })();

  /* ======================================================================
     Overlays: menu, search, cart
     ====================================================================== */
  const Overlay = {
    open: new Set(), back: null,
    any() { return this.open.size > 0; },
    show(node, focusEl) {
      if (this.open.has(node)) return;
      this.back = doc.activeElement;
      node.hidden = false; void node.offsetWidth; node.classList.add('is-open');
      this.open.add(node); root.classList.add('is-locked');
      setTimeout(() => { const f = focusEl || $('button, [href], input', node); if (f) f.focus({ preventScroll: true }); }, 120);
    },
    hide(node) {
      if (!this.open.has(node)) return;
      node.classList.remove('is-open'); this.open.delete(node);
      if (!this.open.size) root.classList.remove('is-locked');
      setTimeout(() => { if (!this.open.has(node)) node.hidden = true; }, REDUCE ? 0 : 720);
      if (this.back && this.back.focus && doc.contains(this.back)) this.back.focus({ preventScroll: true });
    },
    closeAll() { Array.from(this.open).forEach(n => (n.id === 'menu' ? Menu.close() : this.hide(n))); },
  };
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape' && Overlay.any()) Overlay.closeAll();
    if (e.key === '/' && !Overlay.any() && !/input|textarea|select/i.test(doc.activeElement.tagName)) { e.preventDefault(); Search.open(); }
    if (e.key === 'Tab' && Overlay.any()) {
      const node = Array.from(Overlay.open).pop();
      const scope = node.id === 'menu' ? [hdr, node] : [node];
      const f = scope.flatMap(s => $$('a[href], button:not([disabled]), input, textarea', s)).filter(n => n.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(doc.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
    }
  });
  $$('[data-close]').forEach(n => n.addEventListener('click', () => Overlay.hide(n.closest('.search, .bag'))));

  const Menu = {
    node: $('#menu'), btn: $('#burger'),
    open() { hdr.classList.add('menu-open'); hdr.classList.remove('is-hidden'); this.btn.setAttribute('aria-expanded', 'true'); Overlay.show(this.node, this.btn); },
    close() { hdr.classList.remove('menu-open'); this.btn.setAttribute('aria-expanded', 'false'); Overlay.hide(this.node); },
    toggle() { Overlay.open.has(this.node) ? this.close() : this.open(); },
  };
  Menu.btn.addEventListener('click', () => Menu.toggle());

  const Search = {
    node: $('#search'), input: $('#search-input'), body: $('#search-body'),
    open() { this.paint(); Overlay.show(this.node, this.input); },
    paint() {
      const q = this.input.value.trim().toLowerCase();
      if (!q) {
        this.body.innerHTML = `<div class="search__cols">
          <div><span class="search__label eyebrow">Collections</span><div class="search__list">${D.collections.map(c => `<a href="#/collections/${c.handle}"><span>${esc(c.title)}</span><small>${c.count}</small></a>`).join('')}<a href="#/collections/all"><span>Catalog</span><small>${P.length}</small></a></div></div>
          <div><span class="search__label eyebrow">Brands</span><div class="chips">${BRANDS.map(b => `<a class="chip" href="#/collections/all?brand=${encodeURIComponent(b)}">${esc(b)}</a>`).join('')}</div></div>
        </div>`;
        return;
      }
      const words = q.split(/\s+/);
      const hits = P.filter(p => words.every(w => (p.title + ' ' + p.vendor + ' ' + p.collections.join(' ')).toLowerCase().includes(w)));
      this.body.innerHTML = hits.length
        ? `<span class="search__label eyebrow">Products · ${hits.length}</span><div class="search__results">${hits.map(p => `<a class="sres" href="#/products/${p.handle}"><span class="sres__img">${pimg(p, { sm: true, alt: '' })}</span><span><span class="sres__maker eyebrow">${esc(p.maker)}</span><span class="sres__name">${esc(p.name)}</span></span><span class="sres__price">${money(p.price)}</span></a>`).join('')}</div>`
        : `<p class="search__none">No results found for “${esc(this.input.value.trim())}”. Check the spelling or use a different word or phrase.</p>`;
    },
  };
  $('#open-search').addEventListener('click', () => Search.open());
  Search.input.addEventListener('input', () => Search.paint());
  $('#search-form').addEventListener('submit', e => { e.preventDefault(); const q = Search.input.value.trim(); if (q) Router.go('#/search?q=' + encodeURIComponent(q)); });

  /* ---------- Cart ---------- */
  const toastEl = $('#toast'); let toastT = 0;
  const toast = msg => { toastEl.innerHTML = ic('check') + `<span>${esc(msg)}</span>`; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2600); };

  const Cart = {
    items: (store.get('lbs-cart', []) || []).filter(i => i && byVariant[i.id] && i.qty > 0),
    save() { store.set('lbs-cart', this.items); Bag.paint(); },
    count() { return this.items.reduce((n, i) => n + i.qty, 0); },
    total() { return this.items.reduce((n, i) => n + i.qty * byVariant[i.id].p.price, 0); },
    add(id, qty = 1) { const it = this.items.find(i => i.id === id); if (it) it.qty = clamp(it.qty + qty, 1, 99); else this.items.push({ id, qty }); this.save(); Bag.bump(); },
    set(id, qty) { const it = this.items.find(i => i.id === id); if (!it) return; if (qty < 1) return this.remove(id); it.qty = clamp(qty, 1, 99); this.save(); },
    remove(id) { this.items = this.items.filter(i => i.id !== id); this.save(); },
    url() { return `${D.shop.url}/cart/${this.items.map(i => `${i.id}:${i.qty}`).join(',')}`; },
  };

  const Bag = {
    node: $('#bag'), body: $('#bag-body'), foot: $('#bag-foot'), badge: $('#bag-count'),
    open() { Overlay.show(this.node); },
    bump() { this.badge.classList.remove('pop'); void this.badge.offsetWidth; this.badge.classList.add('pop'); },
    paint() {
      const n = Cart.count();
      this.badge.hidden = !n; this.badge.textContent = n;
      $('#bag-head-count').textContent = n || '';
      $('#open-bag').setAttribute('aria-label', n ? `Cart, ${plural(n, 'item', 'items')}` : 'Cart');
      const inCart = new Set(Cart.items.map(i => byVariant[i.id].p.handle));
      const more = P.filter(p => !inCart.has(p.handle)).slice(0, n ? 3 : 4);
      const moreHtml = more.length ? `<div class="bag__more"><div class="bag__more-head"><h3>You may also like</h3><a class="link-arrow" href="#/collections/all">View all${ic('arrow')}</a></div>${more.map(p => `<div class="mini"><a class="mini__img" href="#/products/${p.handle}" tabindex="-1" aria-hidden="true">${pimg(p, { sm: true, alt: '' })}</a><a href="#/products/${p.handle}"><span class="mini__name">${esc(p.title)}</span><br><span class="mini__price">${money(p.price)}</span></a><button class="mini__add" type="button" data-quick="${p.handle}" data-in-bag aria-label="${p.option ? 'Choose' : 'Add'} — ${esc(p.title)}">${ic('plus')}</button></div>`).join('')}</div>` : '';
      if (!n) {
        this.body.innerHTML = `<div class="bag__empty">${ART.bag}<h3>Your cart is empty</h3><p>Have an account? <a class="text-link" href="${D.shop.url}/account" target="_blank" rel="noopener">Log in</a> to check out faster.</p><a class="btn" href="#/collections/all"><span>Continue shopping</span>${ic('arrow')}</a></div>${moreHtml}`;
        this.foot.innerHTML = '';
        return;
      }
      this.body.innerHTML = Cart.items.map(i => {
        const { p, v } = byVariant[i.id];
        return `<div class="line" data-id="${i.id}">
          <a class="line__img" href="#/products/${p.handle}" tabindex="-1" aria-hidden="true">${pimg(p, { sm: true, alt: '' })}</a>
          <div>
            <div class="line__top"><div><span class="line__maker eyebrow">${esc(p.maker)}</span><a class="line__name" href="#/products/${p.handle}">${esc(p.name)}</a>${p.option ? `<p class="line__var">${esc(variantLabel(p, v))}</p>` : ''}</div><span class="line__price">${money(p.price * i.qty)}</span></div>
            <div class="line__bot"><div class="qty"><button type="button" data-step="-1" aria-label="Decrease quantity">${ic('minus')}</button><output>${i.qty}</output><button type="button" data-step="1" aria-label="Increase quantity">${ic('plus')}</button></div><button class="line__rm" type="button" data-remove>${ic('trash')}Remove</button></div>
          </div>
        </div>`;
      }).join('') + moreHtml;
      this.foot.innerHTML = `<div class="bag__total"><span>Estimated total</span><strong class="num">${money(Cart.total())}<small>SGD</small></strong></div>
        <p class="bag__fine">Taxes and duties may apply. Shipping is calculated at checkout.</p>
        <a class="btn btn--block" href="${Cart.url()}" target="_blank" rel="noopener"><span>Check out</span>${ic('arrow-ne')}</a>`;
    },
  };
  $('#open-bag').addEventListener('click', () => Bag.open());
  Bag.node.addEventListener('click', e => {
    const line = e.target.closest('.line'); if (!line) return;
    const id = +line.dataset.id, it = Cart.items.find(i => i.id === id); if (!it) return;
    const s = e.target.closest('[data-step]');
    if (s) Cart.set(id, it.qty + +s.dataset.step);
    else if (e.target.closest('[data-remove]')) Cart.remove(id);
  });

  /* Quick add from any card (grid, rails, cart suggestions) */
  doc.addEventListener('click', e => {
    const b = e.target.closest('[data-quick]');
    const pick = e.target.closest('[data-pick]');
    const shut = e.target.closest('[data-sizes-close]');
    $$('.card__sizes').forEach(s => { if (!s.contains(e.target) && !(b && b.parentNode === s.parentNode)) s.remove(); });
    if (shut) { const s = shut.closest('.card__sizes'); const add = s && s.parentNode.querySelector('.card__add'); s.remove(); if (add) add.focus(); return; }
    if (pick) {
      const { p, v } = byVariant[+pick.dataset.pick];
      const cardEl = pick.closest('.card');
      pick.closest('.card__sizes').remove();
      Cart.add(v.id, 1); flash(cardEl); toast(`Added to cart — ${p.name}, ${v.title}`);
      return;
    }
    if (!b) return;
    const p = byHandle[b.dataset.quick];
    if (!p.option) { Cart.add(p.variants[0].id, 1); flash(b.closest('.card')); if (!('inBag' in b.dataset)) toast(`Added to cart — ${p.name}`); return; }
    if ('inBag' in b.dataset) { Router.go('#/products/' + p.handle); return; }
    const host = b.parentNode;
    if ($('.card__sizes', host)) return;
    const panel = el(`<div class="card__sizes" role="group" aria-label="${esc(p.option)}"><span class="card__sizes-label eyebrow">${esc(p.option)}<button type="button" data-sizes-close aria-label="Close">${ic('close')}</button></span>${p.variants.map(v => `<button class="pill" type="button" data-pick="${v.id}"${v.available ? '' : ' disabled'}>${esc(v.title)}</button>`).join('')}</div>`);
    host.appendChild(panel);
    const f = $('.pill', panel); if (f) f.focus({ preventScroll: true });
  });
  function flash(cardEl) { if (!cardEl) return; cardEl.classList.remove('is-added'); void cardEl.offsetWidth; cardEl.classList.add('is-added'); setTimeout(() => cardEl.classList.remove('is-added'), 1200); }

  $('#to-top').addEventListener('click', () => window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }));

  /* ======================================================================
     Intro: the emblem opens like a keyhole onto the page
     ====================================================================== */
  function intro() {
    const node = $('#intro');
    const isHome = Router.parse(Router.current).path === '/';
    if (REDUCE || !isHome || session.get('lbs-intro', false) || !node) { if (node) node.remove(); return Promise.resolve(); }
    session.set('lbs-intro', true);
    return new Promise(done => {
      const W = window.innerWidth, H = window.innerHeight;
      const mw = clamp(W * 0.16, 84, 132), base = mw / 144;
      node.style.setProperty('--intro-w', mw + 'px');
      const hole = $('#intro-hole');
      const cx = W / 2, cy = H / 2;
      const setHole = s => hole.setAttribute('transform', `translate(${cx} ${cy}) scale(${s})`);
      setHole(0);
      node.classList.add('is-on'); root.classList.add('is-locked');
      const finish = () => { node.remove(); root.classList.remove('is-locked'); };
      let skipped = false;
      node.addEventListener('click', () => { skipped = true; });
      setTimeout(() => {
        setHole(base); node.classList.add('is-opening');
        const end = (Math.hypot(W, H) / 144) * 3.4, t0 = performance.now(), dur = 1500;
        let released = false;
        const step = t => {
          const k = skipped ? 1 : clamp((t - t0) / dur, 0, 1);
          const e = k < 0.5 ? 16 * k * k * k * k * k : 1 - Math.pow(-2 * k + 2, 5) / 2;
          setHole(base + (end - base) * e);
          if (k > 0.3 && !released) { released = true; done(); }
          if (k < 1) requestAnimationFrame(step);
          else { node.classList.add('is-leaving'); setTimeout(finish, 460); }
        };
        requestAnimationFrame(step);
      }, 1250);
    });
  }

  /* ======================================================================
     Boot
     ====================================================================== */
  window.addEventListener('error', () => root.classList.remove('anim'));
  if (!REDUCE) root.classList.add('anim');
  Reveal.init();
  Router.current = location.hash && location.hash[1] === '/' ? location.hash : '#/';
  Bag.paint();
  enhance($('#ftr'));
  Router.render().then(() => intro()).then(() => { root.classList.add('is-ready'); Reveal.start(); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => { $$('[data-reveal="lines"].is-split').forEach(n => { try { splitLines(n); } catch (e) { /* keep */ } }); });
})();
