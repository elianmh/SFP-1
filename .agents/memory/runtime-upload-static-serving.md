---
name: Runtime-uploaded images need their own static mount
description: Production only served the Vite dist/ build as static; images uploaded at runtime (admin image uploads) live outside dist and 404'd in production only.
---

Any admin-uploaded file (catalog materials, portfolio projects, etc.) is written to `public/images/<subfolder>` at request time by multer. `dist/` is a point-in-time build snapshot copied at deploy time, so runtime uploads never end up in it.

**Why:** the prod branch of `server/index.js` only did `app.use(express.static(dist))`. That covers build-time assets (which Vite copies from `public/` into `dist/` at build), but anything uploaded *after* the build (i.e. every admin upload in production) has no route serving it — request 404s, image renders broken. Worked fine in dev because Vite's dev server itself serves `public/` live.

**How to apply:** any Express app that lets admins upload files into a `public/`-style folder at runtime must mount a dedicated static route for that folder (e.g. `app.use('/images', express.static(join(__dirname, '..', 'public', 'images')))`) unconditionally — not just inside the `isProd` dist-serving block. Mount it early, before the prod catch-all 404 handler.
