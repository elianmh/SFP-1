---
name: Reduced-motion vs infinite marquees
description: Why carousels looked "crazy fast" for some users and how the reduced-motion CSS must treat infinite marquees.
---

The global `@media (prefers-reduced-motion: reduce)` rule sets `animation-duration: 0.01ms !important` on everything. For **infinite looping marquees** (materials mosaic, catalog rows, package showcase) this makes the loop restart thousands of times per second — the images flash by frantically instead of stopping.

**Why:** A user with OS-level "reduce motion" enabled reported the carousels moving "super fast"; slowing the normal `animation` durations had no effect because the reduced-motion override won.

**How to apply:** Any new infinite `animation: ... linear infinite` marquee must get an explicit `animation-duration` override inside the reduced-motion media block (see section 20 of `src/style.css`). Never let the blanket 0.01ms rule apply to an infinite loop.

Same issue applies to **transitions that mask a mechanical swap**: the hero's two-video crossfade (`.dual-video` opacity 1.5s) collapsed to 0.01ms under reduced motion, turning the loop point into a visible blink. Any fade that hides a source swap needs its own `transition-duration` override in that block too.

**Second lesson — fixed durations vs row width:** a 0%→-50% marquee's *perceived* speed = (row width / 2) / duration. With `width: max-content`, adding more images makes the same duration much faster. The fix is constant px/s: JS measures `scrollWidth / 2` and sets a per-row `--marquee-duration` custom property (≈40 px/s), which both the normal rules and the reduced-motion overrides read via `var()`. Never hardcode a marquee duration for admin-managed image lists.
