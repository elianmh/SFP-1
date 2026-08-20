---
name: Crawlable pergola project pages
description: URL and rendering convention for public, database-backed pergola project detail pages.
---

Each active pergola must have a self-canonical URL at `/pergolas/<slug>.html`, with its Spanish variant at `?lang=es`. The interactive catalog can link to these pages, but is not the canonical target for a specific project.

**Why:** Pergola content is managed in PostgreSQL and changes independently of the Vite build. Server-rendering the detail route provides Google with real content, metadata, images, language alternates, structured data, and project navigation before client JavaScript runs.

**How to apply:** Keep new or renamed active pergolas discoverable through the dynamically generated sitemap and public project links. Do not create a static HTML file per pergola or point external links to `catalogo.html?page=...`.