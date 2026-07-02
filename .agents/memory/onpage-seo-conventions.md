---
name: On-page SEO conventions for this site
description: How meta tags, canonical, schema, and robots rules are structured across the static multi-page site
---

- Every public-facing page needs its own `<link rel="canonical">`, `<meta name="description">`, and Open Graph/Twitter tags in `<head>` — pages are plain static HTML with duplicated headers, nothing is inherited from a shared layout.
- Private/internal pages (login, admin, portal, setup, and similar account/back-office pages) must get `<meta name="robots" content="noindex, nofollow">` in `<head>`, and their paths should be added to `public/robots.txt` as `Disallow` rules.
- The homepage's core NAP/LocalBusiness JSON-LD is defined as a **static** `<script type="application/ld+json">` block in `index.html`'s `<head>`, separate from the client-side JSON-LD injected by `src/seo.js` (which fetches `/api/catalog.json` on DOMContentLoaded for Organization/Products/Services). Keep the static block for core NAP data so it doesn't depend on JS execution — don't remove it in favor of the dynamic one.
- Hero/visual sections that only show a stylized logo image (no real heading text) need a real `<h1>` for SEO/accessibility — use the `.sr-only` utility class (visually hidden, screen-reader accessible) in `src/style.css` rather than adding visible heading text that would clash with the design.
