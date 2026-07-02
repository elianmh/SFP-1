---
name: Palette system architecture
description: How the runtime color-palette theming works (palette-loader.js / palette-admin.js / style.css) and conventions to follow when adding or editing palettes.
---

The site has a runtime, no-rebuild theming system: `public/palette-loader.js` defines named palettes (`clasico`, `deepforest`, `emerald`, `sunset`, `miami`, `cream`, `heritage`) as sets of CSS custom properties, reads the active one from `localStorage['sfp_palette']` (default `heritage`), and writes the vars onto `document.documentElement`. `public/palette-admin.js` mirrors the same palette defs for the admin picker UI and must be kept in sync manually — it's a separate array, not shared code.

**`--color-gold` vs `--color-cta`:** originally a single `--color-gold` var was reused for both accent/label text AND primary CTA button backgrounds (`.btn-gold`). The official brand guide assigns different roles to different brand colors (e.g. heritage: orange for labels/tags, green for CTA buttons), so `--color-cta` / `--color-cta-hover` / `--color-cta-rgb` were split out as their own vars, with `.btn-gold` reading `--color-cta` (falling back to `--color-gold` via CSS `var(--color-cta, var(--color-gold))` for safety). Every palette must define both sets even if they're equal, or CTA buttons will use the fallback gold color.

**`--color-overlay-rgb`:** always represents a dark tint, independent of whether the palette's background is light or dark, because it backs elements that sit on top of the hero video (`.video-overlay`, `.site-header`, `.hero-quicklink`, `.feature-card`, scroll-scene text backdrops). Never point this at a light bg-primary-rgb.

**`data-palette` attribute:** `palette-loader.js` now also sets `document.documentElement.setAttribute('data-palette', key)` alongside the CSS vars. This lets `style.css` apply palette-specific structural overrides (not just color swaps) via `[data-palette="heritage"] .some-class { ... }` — used e.g. to remove the full-screen `.video-overlay` wash for the heritage theme and instead give only text-bearing blocks (`.scene-content` in text-only scroll scenes, `.scroll-indicator`, a radial glow behind `.scene-logo-wrap`) a translucent backdrop chip, keeping the rest of the hero video fully visible. Follow this same `[data-palette="X"]` pattern for any future per-theme structural (not just color) requests.
