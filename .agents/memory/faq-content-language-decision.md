---
name: FAQ content language decision
description: Why FAQ table/content is single-language (Spanish) instead of bilingual columns like other content types.
---

FAQ content (question/answer) is stored as single-language Spanish text in the `faqs` table, unlike some other site content that uses bilingual columns or `[data-legal-lang]` blocks.

**Why:** The user's request and source SEO brief were Spanish-only; admin-managed FAQ CRUD content was treated as single-language by default since no bilingual requirement was stated. This was an implicit choice, not explicitly confirmed with the user.

**How to apply:** If the user later asks for English FAQ support, don't assume a bilingual-columns migration path — check current admin patterns (blog posts, etc.) for the established convention first, and confirm with the user whether they want per-row language variants or a separate localized table.
