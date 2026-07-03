---
name: "Not interested" pipeline stage pattern
description: How the CRM archives a client as "not interested" without losing them or letting auto-classification revive them.
---

`contacts.pipeline_stage` is a free-text `VARCHAR(50)` (not a strict enum), so new stage values can be added without a migration beyond adding a column for extra data (`not_interested_reason TEXT`).

**Why:** The CRM already had an auto-scoring function, `classify_contact()`, that recalculates `pipeline_stage` from scratch every time a new inquiry/order event comes in. If an admin manually archives a client as "not interested," a new inquiry would otherwise silently pull them back into `lead`/`prospect` on the next classify run, undoing the archive.

**How to apply:** Any manually-set/admin-controlled stage that overlaps with an auto-classified field needs an explicit guard inside the classification function: check the current value first and skip the overwrite (while still updating other derived fields like score/ltv) if it matches the manual override. Same pattern would apply to any other "sticky" manual flag added later (e.g. a future "VIP override" or "blacklisted" flag).
