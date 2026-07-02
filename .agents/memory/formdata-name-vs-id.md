---
name: FormData field name mismatch
description: Silent form submission bugs from confusing HTML id with name attributes in FormData.get().
---

When reading a submitted `<form>` with `new FormData(form).get('x')`, the key `'x'` must match the input's `name` attribute, not its `id`. It's easy to write the handler using the `id` values (since those are what you see in CSS selectors / `getElementById`), which silently returns `null` for every field instead of throwing — the request goes out with empty/missing data and looks like a backend bug.

**Why:** A production "Get a Quote" contact form appeared broken (submissions weren't showing up in the admin panel) because the JS handler used `fd.get('c-name')` etc. (the input `id`s) instead of `fd.get('name')` (the actual `name` attributes). No error was thrown; it just silently sent incomplete/empty data.

**How to apply:** When debugging "form data not saving" or "values are null/undefined" issues, first diff the input `name=` attributes against the exact keys used in `FormData.get(...)` calls — don't assume `id` and `name` match.
