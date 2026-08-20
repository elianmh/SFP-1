# SFP-1 Implementation Rules

Read this file before creating or changing any UI that consumes SFP-1.

## Source of truth

- Use `../tokens.css` for token names and `../README.md` for component and accessibility contracts.
- Do not copy raw colors or spacing values into a new component when an SFP token exists.
- Do not apply these tokens globally to the existing site until the user explicitly approves the design system.

## Product behavior

- Keep South Florida Patio's existing bilingual EN/ES behavior.
- Keep catalog data backed by the existing API and PostgreSQL model.
- Keep runtime images served from persistent Object Storage.
- Preserve individual image opening, keyboard navigation, counters, and lightbox escape behavior.
- New galleries must adapt to their photo count; never rely on a fixed number of hardcoded photos.

## Visual behavior

- The catalog is editorial and image-led, not a generic card gallery.
- Use paper-white breathing room to separate project images.
- Use consistent image frames within one story and keep composition readable on mobile.
- Make hover, focus, zoom, and density controls obvious without covering important image content.
- Avoid introducing a second unrelated palette or typography system.

## Validation

Before presenting a screen that consumes SFP-1:

1. Run the project's build and `git diff --check`.
2. Check the screen at desktop and mobile widths.
3. Check that EN and ES labels remain complete.
4. Check image loading, lightbox opening, keyboard focus, and reduced-motion behavior.
5. Confirm that no existing route or API behavior changed unintentionally.