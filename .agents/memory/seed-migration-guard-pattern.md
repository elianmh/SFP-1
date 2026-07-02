---
name: Seed migration guard pattern
description: DB seed blocks guarded by "table empty" checks silently skip backfilling new columns/languages on existing installs.
---

When a schema migration adds a new column (e.g. `language`) to a table that already has seed data, gating the seed INSERT block on `SELECT COUNT(*) FROM table === 0` means the new column's seed rows (e.g. English translations) never get inserted on an existing DB — the block is skipped entirely because the table isn't empty.

**Why:** Discovered when adding bilingual FAQ seed data: the `faqs` table already had 47 Spanish rows from an earlier migration, so the "seed if empty" guard silently prevented the new English seed rows from ever being inserted, even after adding the `language` column and English content array. `?lang=en` looked like it worked (200 response, no error) but silently returned Spanish rows.

**How to apply:** When backfilling a new dimension (language, variant, etc.) into existing seeded data, guard each dimension's seed independently (e.g. `COUNT(*) WHERE language = 'en'` and `WHERE language = 'es'`, insert whichever is missing) rather than one blanket `COUNT(*) === 0` check on the whole table. Always verify seeded row counts per dimension directly against the DB after a migration, not just via one API call — a "successful" response can mask a silently-skipped seed block.
