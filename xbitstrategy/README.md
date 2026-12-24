# XbitStrategy — site redesign

A static rebuild of [xbitstrategy.com](https://xbitstrategy.com) with the original copy kept and the
visual design, motion and interaction redone. No framework and no dependencies: one Python script
turns `src/` into a ready-to-host site.

## Open it

- **Quick look:** open `XbitStrategy-preview.html` in a browser. It is the whole site in one file
  (fonts and images embedded, pages switch in place).
- **The real site:** `dist/` holds the 14 pages plus a 404, `sitemap.xml` and `robots.txt`.

```sh
python3 -m http.server 8000 --directory dist   # then open http://localhost:8000
```

## Change and rebuild

```sh
python3 build.py        # rewrites dist/ and XbitStrategy-preview.html
```

| Where | What |
| --- | --- |
| `build.py` | All page copy, navigation, footer, SVG illustrations and page templates |
| `src/styles.css` | Design tokens (colours, type, spacing) and every component |
| `src/app.js` | Starfield, scroll reveals, compass, form, menu, preview router |
| `src/img/`, `src/fonts/` | Artwork (WebP, two sizes each) and self-hosted fonts |

## Before going live

1. **Connect the contact form.** `FORM_ENDPOINT` at the top of `build.py` is empty, so the form
   tells visitors their enquiry was *not* sent. Set it to a URL that accepts a `multipart/form-data`
   POST and answers with a 2xx status (Formspree, Basin, a serverless function, …), then rebuild.
   Fields sent: `name`, `email`, `company`, `interest`, `goal`, `timing`, and a hidden honeypot
   `website` that should be empty.
2. **Check `SITE_URL`** in `build.py` — it feeds canonical links, the sitemap and share images.
3. **Deploy `dist/`** to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3).
   Links are relative, so it also works from a sub-folder. Point the host's "not found" page at
   `404.html`.

The current site is hosted on Framer; this build replaces it rather than plugging into it.

## What changed, what didn't

Kept word for word: every heading, paragraph, button label, form field, option, page title and
meta description, the URL structure, the brand palette and the original artwork.

Added for the design, beyond the original copy: section numbers (`01`–`03`), a `SCROLL` cue,
Singapore's coordinates in the hero, a Singapore clock in the footer, the compass bearing readout,
form validation messages, and a "Page not found" page.

Design notes: each page opens under a night sky, reads on light paper and closes on a planet
horizon. Type is Newsreader (display), DM Sans (text) and DM Mono (labels). The logo is redrawn as
vector. Motion pauses off-screen and is switched off for visitors who ask for reduced motion; the
site still reads correctly with JavaScript disabled.
