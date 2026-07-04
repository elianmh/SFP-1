---
name: Admin image-CRUD delete safety
description: Rule for any admin CRUD section whose images may be reused elsewhere on the site (e.g. homepage catalog materials reusing portfolio/product photos).
---

When an admin CRUD table stores a *reference* (path) to an image that may also be rendered elsewhere on the site (hero, portfolio, products, other galleries), the delete endpoint must only remove the DB row — never call `unlink`/`fs.rm` on the image file.

**Why:** Several admin sections (e.g. the homepage Catalog mosaic) were seeded with placeholder rows that point at images already used by unrelated pages. If delete unlinks the file, removing one row silently breaks images shown elsewhere on the live site.

**How to apply:** Contrast with `admin.js` products `DELETE /products/:id/images`, which *does* unlink from disk — that's safe there because each product image path is unique to that product. For any new admin resource, check whether its image field is a shared/reused path before copying that unlink pattern; if reuse is possible (or the field was seeded from existing site imagery), skip the disk delete entirely and only delete the DB row.
