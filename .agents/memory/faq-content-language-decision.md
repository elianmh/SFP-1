---
name: FAQ content language decision
description: FAQ table is bilingual via a `language` column (per-row EN/ES), same pattern as blog_posts/site_reviews. Superseded the earlier single-language decision.
---

FAQ content is bilingual: `faqs` (and `blog_posts`, `site_reviews`) each have a `language` VARCHAR(5) column; public GET routes accept `?lang=en|es` and filter by it. Admin CRUD stores/edits the `language` field per row via a `<select>` in the modal.

**Why:** User demanded full bilingual EN/ES support across all pages including blog/reviews/FAQ. Per-row `language` column matches the existing convention already used for contacts/inquiries, so no new pattern was introduced.

**How to apply:** Default language differs by content type — FAQs default to `'es'`, blog posts/reviews default to `'en'`. Reviews (user-generated) are never machine-translated; they're tagged at submission time and filtered by the current toggle. Frontend toggle (`src/i18n.js` `toggleLang()`) dispatches a `sfp:langchange` CustomEvent that DB-backed pages listen for to refetch content in the new language.
