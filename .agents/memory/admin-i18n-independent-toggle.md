---
name: Admin panel independent language toggle
description: How admin.html gets its own EN/ES toggle sharing src/i18n.js without coupling to the public site's language state.
---

`src/i18n.js` originally hard-coded a single `localStorage` key (`sfp_lang`) shared by every page that imports it. `initI18n()` now accepts an options object: `initI18n({ storageKey, defaultLang })`. Passing a distinct `storageKey` (e.g. `sfp_admin_lang`) gives a page its own independent language state — same translation dictionary and `t()`/`applyTranslations()` machinery, but a separate persisted value — so toggling language in the admin panel never changes what a public visitor sees, and vice versa. There's also a new `setLang(lang)` export alongside `toggleLang()`.

**Why:** The admin panel needed its own EN/ES toggle affecting the whole admin UI, independent from the public storefront's language. Reusing the same module (rather than duplicating the translation dictionary) keeps `admin.*` keys alongside public-site keys in one file.

**How to apply:** Admin panel keys are namespaced `admin.*` in the same `en`/`es` blocks. `data-i18n` must go on a wrapper `<span>` around text-only content, never directly on an element that also contains other markup (e.g. an icon `<span>`) — `applyTranslations()` does `el.innerHTML = val`, which wipes sibling markup. Non-classic-script pages (like `admin.html`, which uses one big inline `<script>`) load i18n via a separate small `<script type="module">` that imports from `/src/i18n.js` and exposes needed functions via `window.AdminI18n = {...}` for the classic script to call. Dynamic/DB-backed lists that need to react to the admin language should listen for the existing `sfp:langchange` window event (dispatched by `setLang`/`toggleLang`) and re-render/filter, e.g. filtering FAQ admin rows by `f.language === adminLang`.
