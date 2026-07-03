---
name: Product catalog storage architecture
description: Why the store's product catalog lives in Postgres (`products` table), not in public/api/catalog.json, and the dev-proxy pitfall this fixed.
---

Product catalog data (status, price, stock, images, etc.) lives in the Postgres `products` table, not in `public/api/catalog.json`. That file is kept only as a one-time seed for the table (guarded on "table empty").

**Why:** `dist/` is gitignored and rebuilt fresh from source on every deploy. Any admin edit written to a file under `public/` would (a) never reach the currently-running production `dist` copy that's actually served to visitors, and (b) even if the write path were repointed at `dist` directly, get silently wiped on the next redeploy since `dist` regenerates from the checked-in source file. This is the generic failure mode for any admin-editable content stored as a static file when the app builds a separate `dist/` snapshot for production — same category of bug as why `blog_posts`/`faqs`/`site_reviews`/`site_settings` are already DB-backed.

**How to apply:** Any new admin-editable content must be DB-backed (or otherwise persisted outside the build output), never a static JSON/file under `public/`. `storeInfo` (currency, business name) is fine to keep static since it's not admin-edited.

Related pitfall fixed at the same time: Vite's dev proxy had a `bypass` rule serving any `/api/*.json` request as a static file directly (skipping the Express proxy entirely), so even after moving data to Postgres, `GET /api/catalog.json` in dev kept returning the stale static file instead of hitting the DB-backed route. Removed the bypass — watch for similar "serve JSON directly" bypass/rewrite rules in dev proxies whenever converting a static JSON endpoint to a dynamic one.

Known follow-up not yet fixed: product image uploads (multer) write to `public/images/products`, which has the identical prod/dist path-mismatch problem, plus files written to a running container's disk don't survive a redeploy either way. Needs object storage to be durable.
