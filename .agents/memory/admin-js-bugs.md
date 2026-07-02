---
name: Admin panel JS bugs
description: Three bugs that killed all admin.html JavaScript; fixed patterns to avoid repeating.
---

## Bugs fixed in admin.html

### 1. `loadSafe()` calls not closed
`const loadX = loadSafe(async function() { ... }` needs `});` to close, not just `}`.
Two functions had bare `}`: `loadReviews` and `loadUsers`.

**Why:** The unclosed `loadSafe(` call caused "missing ) after argument list" SyntaxError, preventing ALL admin JS from running.

**How to apply:** Every time you add or edit a `const loadX = loadSafe(async function() {` block, verify the closing line is `});` not `}`.

### 2. `loadTab('analytics')` called before `const loadAnalytics` initialized
`const` declarations have a Temporal Dead Zone — calling `loadTab('analytics')` immediately after defining `loadTab` but BEFORE `const loadAnalytics = loadSafe(...)` causes ReferenceError.

**Fix:** Move the initial `loadTab('analytics')` call to the very bottom of the script (after all `const load*` declarations).

### 3. Palette picker IIFE in inline `<script>` caused SyntaxError
Embedding a complex IIFE with accented characters and nested arrow functions inside an HTML `<script>` tag caused "missing ) after argument list". 

**Fix:** Move complex inline JS to an external `.js` file and load with `<script src="...">`. This avoids HTML parser interference with JS content.
