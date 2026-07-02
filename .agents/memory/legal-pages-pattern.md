---
name: Legal pages bilingual pattern
description: How standalone long-form legal pages (privacy, terms) handle bilingual EN/ES content on this static multi-page site.
---

The site's normal i18n system (`src/i18n.js`, `data-i18n` attrs with short string keys) is not used for long-form legal documents — the text is too long/structured (headings, lists) to comfortably live as single translation-map entries.

Instead, standalone legal pages (e.g. privacy.html, terms.html) render both full-language versions inline, each wrapped in a block with `data-legal-lang="en"` / `data-legal-lang="es"`, and toggle visibility via `html[data-active-lang]` CSS selectors. A small inline script reads/writes the same `localStorage.sfp_lang` key the rest of the site uses, and listens for clicks on the shared `.lang-toggle` button to flip `data-active-lang` on `<html>`.

**Why:** keeps these pages consistent with the site's existing language toggle UX without forcing large multi-paragraph legal text through the single-string i18n map (which would bloat i18n.js and make legal review harder).

**How to apply:** when adding another long-form static page that needs bilingual support, reuse this pattern (dual `data-legal-lang` blocks + CSS toggle) rather than adding many new keys to `src/i18n.js`. Short UI chrome (nav, footer, buttons) on the same page can still use normal `data-i18n` keys.

Also relevant: new static HTML pages must be added to `vite.config.js` `rollupOptions.input` and to the sitemap generator (`scripts/generate-service-area-pages.mjs` → `sitemapXML()`) or they won't be built/indexed correctly.
