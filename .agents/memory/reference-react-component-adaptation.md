---
name: Adapting a shared React reference component into vanilla JS pages
description: How to handle a user pasting a React/shadcn component from another project as "use what you need" for this site
---

When a user shares a full React component (JSX, hooks, shadcn/ui, Tailwind classes) as a reference for "use what you need," treat it as a **content and logic spec**, not code to paste in. This site (and similarly-built static multi-page Vite sites) has no React runtime.

**Why:** Pasting JSX directly breaks the build; the useful parts of these references are almost always: the domain data/formulas (e.g. tiered rate tables, amortization math), the copy (bilingual strings), and the layout structure — not the component implementation.

**How to apply:**
- Extract data tables/business logic (e.g. tier thresholds, rate math) into a plain JS module loaded via `<script type="module" src="/src/<name>.js">` — no new Vite rollup entry needed since it's a script reference, not a bundler input.
- Extract copy into the site's i18n dictionary (`src/i18n.js`) under a new namespace; keep numeric/tier data language-agnostic and only localize labels.
- Rebuild layout with the site's existing inline-style/CSS conventions instead of Tailwind/shadcn classes.
- Any dynamically-rendered (JS-driven) text must re-render on the site's `sfp:langchange` event, since `applyTranslations()` only covers static `data-i18n` elements.
