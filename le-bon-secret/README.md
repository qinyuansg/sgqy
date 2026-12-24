# Le Bon Secret — storefront redesign (front-end prototype)

A redesign of the Le Bon Secret Shopify storefront (`ma7923-9w.myshopify.com`),
built as a static, dependency-free prototype: plain HTML, CSS and JavaScript,
no build step, no framework, no third-party requests.

Every word of store content is kept: the 13 products with their descriptions,
sourcing notes and source links, the three collections, the contact page copy
and the privacy policy. Only the presentation changed.

## Run it

```bash
cd le-bon-secret
python3 -m http.server 8000      # then open http://localhost:8000
```

Or build one self-contained file that opens straight from disk:

```bash
python3 tools/build_single.py    # -> dist/le-bon-secret.html (about 4 MB)
```

## What is in here

| Path | What it is |
| --- | --- |
| `index.html` | Page shell: header, menu, search, cart drawer, footer, SVG icon sprite |
| `css/lbs.css` | The whole design system and every page style |
| `js/lbs.js` | Router, views, cart, filters, motion |
| `js/data.js` | The store catalogue (products, collections, policy text) as captured from the live store |
| `assets/` | Product photos (WebP, two sizes), hero film and poster, self-hosted fonts, logo |
| `tools/build_single.py` | Bundles everything into one HTML file |

Pages: home, collections, catalog (with collection, brand, price and
availability filters, sorting and two grid sizes), product, search, contact,
privacy policy, not-found. Routes mirror the Shopify URLs
(`#/collections/dresses`, `#/products/<handle>`, `#/pages/contact`, …).

## Design

- **Palette** taken from the logo: ruby `#981638`, midnight `#0B1226`,
  ink `#131C33`, ivory `#FAF9F6`, paper `#F1ECE4`.
- **Type**: Cormorant for display, Jost for interface and body text.
- **Motion**: emblem intro, page transitions, line-by-line heading reveals,
  hero parallax, brand marquee, draggable product rails, animated filter grid,
  line-drawn icons. All of it is switched off under `prefers-reduced-motion`.
- Responsive from 360 px up; keyboard reachable, with focus trapping in the
  menu, search and cart.

## What is real and what is preview-only

- **Cart and checkout are real.** The cart is kept in the browser, and
  "Check out" / "Buy it now" open the live store's cart with the chosen
  variants and quantities (`/cart/<variant>:<qty>,…`).
- **The contact form is preview-only.** It validates and shows the store's
  confirmation message, but nothing is sent — it is not wired to the store
  inbox. The success state says so.
- **Catalogue data is a snapshot** (December 2026). Prices, stock and new
  products do not update until `js/data.js` is regenerated or the design is
  ported to the theme.

## Taking it live

The store runs the Horizon theme. Shipping this design means porting it into
that theme (sections, snippets and `assets/`), which needs the theme files —
a theme export in this repository, or Shopify CLI / theme access. The CSS and
JS here are written to move over largely as they are; `js/data.js` is replaced
by Liquid output.
