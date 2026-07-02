---
name: Public vs admin settings routes
description: How to expose site-wide toggles (banners, feature flags) safely to public pages while keeping writes admin-only.
---

When a site-wide setting (e.g. a banner toggle) needs to be read by an unauthenticated public page but written only by admins, split it into two routes:

- A public `GET` endpoint mounted directly on the app (not under the admin router), selecting only the specific keys that are safe to expose.
- Admin `GET`/`PUT` endpoints under the existing admin-protected router, reusing its `requireAuth`/`requireAdmin` middleware.

**Why:** Admin routers are usually wrapped in `router.use(requireAuth, requireAdmin)` at the top, so any settings route added there would 401 for public visitors. A generic key/value `site_settings` table (key, jsonb value) works well for this since it avoids new tables per toggle.

**How to apply:** Whitelist the keys returned by the public endpoint explicitly (don't dump the whole table) so future admin-only settings don't leak by accident.
