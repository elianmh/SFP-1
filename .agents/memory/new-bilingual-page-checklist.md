---
name: New bilingual static page checklist
description: Steps required when adding a new mostly-static bilingual page so ?lang=es SSR translation and nav links actually work everywhere.
---

Adding a new "mostly-static" bilingual page (like packages.html, store.html, privacy.html) requires more than creating the .html file and adding i18n keys. It also needs:

1. `src/i18n.js` — add the page's `nav.*` and content keys to both `en` and `es` translation objects.
2. `src/seoMeta.js` — add a `PAGE_META` entry (path, en/es title/description/OG).
3. `server/index.js` — register the page in `STATIC_LANG_PAGES` and `STATIC_LANG_KEYS` so the Express server SSR-renders the language-matched head and body via `renderBodyI18n`.
4. `server/index.js` — add the page to the `bilingualPages` list used for sitemap hreflang annotations.
5. **`vite.config.js`** — add a proxy rule (`'^/<page>\\.html': { target: 'http://localhost:3001', ... }`) under `server.proxy`, AND add the page to `build.rollupOptions.input`.
6. Add the nav link across every page that has its own header markup: index.html (main-nav + mobile-nav), packages.html, store.html, privacy.html, terms.html, `server/lib/areaPage.js` (service-area pages — needs its own `STRINGS.en/es` nav string too), and `scripts/generate-product-pages.mjs` header()/mobile nav template.

**Why:** Step 5 is easy to miss. Without the vite dev proxy rule, Vite's dev server serves the raw static HTML file directly instead of proxying to the Express SSR route, so `?lang=es` silently returns English text in dev even though production (which always goes through the Express server) would be correctly localized. This causes a dev/prod parity bug that's easy to miss because English pages still load fine (200 OK) — only the Spanish variant is silently wrong.

**How to apply:** Whenever creating a new static bilingual page, treat vite.config.js proxy + rollupOptions.input as a required step, not optional. After adding it, restart the dev workflow (Vite only reads proxy config at startup) and verify with `curl ".../page.html?lang=es" | grep <a known i18n key>` to confirm real Spanish text appears server-side, not just via a browser screenshot (which uses client-side JS translation and would hide this bug).
