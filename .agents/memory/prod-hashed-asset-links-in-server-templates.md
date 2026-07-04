---
name: Hardcoded /src asset paths break in production for server-built <head> templates
description: Server-side page builders that construct their own <head> HTML from scratch must not hardcode dev-only /src/*.css or /src/*.js paths — resolve the real built href at runtime instead.
---

Any server-rendered page whose `<head>` is built as a raw JS template string (not read from an already-built `dist/*.html` file) must not hardcode a raw source path like `/src/style.css`. That path only exists in dev, where Vite serves source files live. In production, Vite renames the stylesheet to a content-hashed file under `/assets/` (e.g. `/assets/style-XXXX.css`), so a hardcoded `/src/...` link 404s silently and the page loads with zero site CSS — producing unstyled/stacked/overlapping nav and layout, with no console error to point at the cause.

**Why:** This exact bug hit the "Service Areas" hub/city pages (`server/lib/areaPage.js`), which build their own HTML string per-request instead of reading a pre-built dist template — so they had no way to know the real hashed CSS filename.

**How to apply:** At server startup, read the already-built `dist/index.html` (or any known-good template) once and regex-extract the actual stylesheet `<link>` href Vite wrote there, then pass that resolved href into any template-string-based page builder instead of a hardcoded path. Pages that instead read a real `dist/*.html` file as their template (e.g. `faqPage.js`, `blogPostPage.js`) don't have this problem since they inherit the correct hashed link automatically.
