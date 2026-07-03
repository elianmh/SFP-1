---
name: Hero text color over video background
description: Why hero text on a video/scroll-scene background must not use the generic --color-text-primary variable
---

The site's palette system exposes `--color-text-primary` per palette (see `palette-system.md`), tuned for readability on each palette's *body section* background (light or dark). The hero section, however, always sits over a dark autoplay video regardless of the active palette.

Some palettes (e.g. "heritage") set `--color-text-primary` to a dark color (deep green) because their body sections use a light cream background. Reusing that same variable for hero text over the video makes the text nearly invisible (dark text on a dark video).

**Why:** the hero's background is independent of the palette-driven body background, so palette-scoped text-color variables don't apply there.

**How to apply:** any text rendered directly over the hero video/overlay (h1, taglines, etc.) should use a hardcoded light color (e.g. `#ffffff` or `rgba(255,255,255,0.5)` for secondary/tagline text) with a dark `text-shadow` for contrast, rather than `var(--color-text-primary)`. This mirrors the existing `.scene-tagline` pattern already in `src/style.css`. If a palette needs different treatment specifically in the hero, use a `[data-palette="X"] .hero-title` override, not the shared variable.
