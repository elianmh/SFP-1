---
name: Programmatic city SEO pages
description: How local-SEO service-area city pages were approached on a static multi-page Vite site — use when adding/editing city or area landing pages.
---

This site (South Florida Patio) is a static multi-page Vite app: each route is a real
`.html` file (index.html, packages.html, store.html, etc.), not a client-side-routed SPA.
Because of that, programmatic SEO pages (e.g. per-city landing pages) can be plain static
HTML — Googlebot doesn't need to execute JS to see the content, so no SSR/dynamic Express
rendering was required.

**Approach used:** a data file (`src/data/serviceAreas.js`) holds one unique, verifiable
local fact per city (real distance from the business address, a real nearby landmark, a
short locally-relevant blurb) — never just the city name swapped into an identical
template. A Node generator script (`scripts/generate-service-area-pages.mjs`) reads that
data and writes static `.html` files, a hub/index page, and `sitemap.xml`. New/changed
cities just mean editing the data file and re-running the generator.

**Why:** avoids thin/duplicate-content pSEO pages, which is the main risk called out by
the programmatic-seo skill — local service-area pages are legitimate for a business with
one physical location serving nearby cities, as long as each page has real information
gain (distance, landmark, locally-relevant copy) rather than templated boilerplate.

**How to apply:** for any new city/area page work on this project, add entries to
`src/data/serviceAreas.js` (with real geocoded distance + a genuine local landmark) and
rerun the generator rather than hand-writing near-duplicate HTML files. Also remember to
add new page entries to `vite.config.js`'s `rollupOptions.input` (or the `areaInputs`
helper) so the production build actually bundles them.
