---
name: Tile click-to-select vs tap-to-enlarge
description: Pattern for adding a "view larger" affordance to a clickable tile/card without breaking its existing primary click action.
---

When a grid/mosaic of `<button>` tiles already has a primary click behavior (e.g. toggle selection into a tray/chips), don't replace or wrap that click with a lightbox/modal — it silently breaks the existing feature.

**Why:** the button's click handler is the site's real interactive contract (e.g. materials sample picker); overloading it changes established behavior users and other code may depend on.

**How to apply:** add a small explicit secondary control inside the tile (e.g. an absolutely-positioned zoom/magnifier icon, visible on hover/focus) with its own click handler that calls `e.stopPropagation()` / checks `e.target.closest(...)` before the primary handler runs, so the lightbox only opens from that control while the rest of the tile still performs the original action.
