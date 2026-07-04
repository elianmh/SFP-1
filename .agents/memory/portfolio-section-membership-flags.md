---
name: Portfolio section membership flags
description: "Our Projects" mosaic and "Recent Work" grid on the homepage are driven by independent boolean flags on portfolio_projects, not a single derived one.
---

`portfolio_projects` has two independent booleans — `show_in_recent` and `show_in_projects` — each defaulting differently. A project can appear in Recent Work, the Our Projects mosaic, both, or neither.

**Why:** the mosaic used to be implied as `show_in_recent = false` (a single exclusive flag), so checking "Recent Work" for a project silently removed it from Our Projects and vice versa. Users expect to control both placements independently, and an all-projects-checked-for-Recent-Work state should not mean the mosaic goes empty.

**How to apply:** when adding new "show project X in section Y" toggles, prefer one boolean per section rather than deriving one section's membership from another's negation — it silently breaks when both are meant to overlap. When splitting an existing derived flag like this, backfill new columns from the old logic once (guarded on column-not-existing) so existing visible state doesn't change during the migration itself, but be ready to also reset defaults if the backfill produces empty state for an important section.
