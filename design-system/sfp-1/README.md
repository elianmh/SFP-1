# SFP-1 Design System

SFP-1 is the visual language for South Florida Patio: warm, architectural outdoor living presented with the confidence of a premium editorial brand. It combines a deep botanical foundation for the main site with a quiet, paper-like surface for catalog and project storytelling.

## Status

This is an extracted design system. It is documented and ready for review, but it is **not applied to product screens yet**.

## Brand principles

1. **Material first** — let wood, stone, water, sky, and structure carry the visual story.
2. **Editorial rhythm** — use deliberate whitespace, asymmetric composition, and calm pacing instead of generic card grids.
3. **Warm contrast** — forest tones create trust; orange/gold is reserved for action and emphasis.
4. **Quiet utility** — controls should be obvious, compact, and visually secondary to the project photography.
5. **Bilingual clarity** — English and Spanish copy must share the same hierarchy and never depend on color alone.

## Color roles

### Brand / dark surfaces

| Token | Value | Use |
| --- | --- | --- |
| `--sfp-bg-primary` | `#0a2f17` | Main dark background |
| `--sfp-bg-secondary` | `#0d3a1c` | Secondary dark sections |
| `--sfp-bg-card` | `#123f22` | Dark cards and elevated surfaces |
| `--sfp-accent` | `#f4923a` | Primary accent, progress, selected states |
| `--sfp-accent-hover` | `#ffab5c` | Accent hover and active feedback |
| `--sfp-text-on-dark` | `#f7f2e4` | Primary text on dark surfaces |
| `--sfp-text-on-dark-secondary` | `#b9cdb8` | Supporting text on dark surfaces |
| `--sfp-text-on-dark-muted` | `#5f7d63` | Metadata and low-emphasis text |

### Catalog / editorial surfaces

| Token | Value | Use |
| --- | --- | --- |
| `--sfp-catalog-surface` | `#f7f7f3` | Catalog page background |
| `--sfp-paper` | `#ffffff` | Project story surface and image breathing room |
| `--sfp-ink` | `#27372b` | Primary catalog ink |
| `--sfp-forest` | `#405b47` | Catalog headings, primary actions |
| `--sfp-forest-muted` | `#526654` | Secondary actions and labels |
| `--sfp-body-muted` | `#778176` | Descriptions and supporting copy |
| `--sfp-line` | `#e5e7dd` | Dividers and quiet boundaries |
| `--sfp-image-placeholder` | `#e7ebe4` | Image loading and empty states |

Use color by role, not by component. Orange/gold should not become a general button color on the editorial catalog surface; the catalog uses forest green for its primary action to preserve the calm reading experience.

## Typography

| Token | Typeface | Role |
| --- | --- | --- |
| `--sfp-font-display` | `Clash Display` | Large brand statements and hero display |
| `--sfp-font-heading` | `Raleway` | Structured headings and navigation hierarchy |
| `--sfp-font-body` | `Outfit` | Body copy, descriptions, and form text |
| `--sfp-font-ui` | `Instrument Sans` | Buttons, labels, counters, metadata |
| `--sfp-font-mono` | `Fragment Mono` | Technical values, codes, or precise data only |

Editorial project titles may use a restrained serif fallback (`Georgia, serif`) when the composition calls for a magazine voice. That is a content-mode decision, not a replacement for the global heading system.

## Spacing and shape

| Token | Value |
| --- | --- |
| `--sfp-space-xs` | `4px` |
| `--sfp-space-sm` | `8px` |
| `--sfp-space-md` | `16px` |
| `--sfp-space-lg` | `32px` |
| `--sfp-space-xl` | `64px` |
| `--sfp-space-2xl` | `128px` |
| `--sfp-radius-sm` | `6px` |
| `--sfp-radius-md` | `12px` |
| `--sfp-radius-lg` | `20px` |

Project photography should generally use square or consistent landscape frames with visible paper space around each image. Avoid arbitrary mixed aspect ratios inside one story unless the composition is intentionally editorial.

## Motion

```css
--sfp-ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--sfp-duration-fast: 0.2s;
--sfp-duration-normal: 0.4s;
--sfp-duration-slow: 0.8s;
```

Use motion for image reveal, hover affordance, page transitions, and state feedback. Respect `prefers-reduced-motion`; do not use motion to communicate essential information.

## Component language

- **Header:** compact, sticky, border-led, with the quote action as the only filled navigation control.
- **Primary action:** forest green on light/editorial surfaces; accent orange on dark brand surfaces.
- **Labels:** uppercase Instrument Sans with generous tracking and restrained contrast.
- **Image controls:** controls sit on the image edge, use a circular low-contrast surface, and never obscure the image story.
- **Project stories:** one visual idea per block, generous paper space, consistent counters, and individual image opening in the lightbox.
- **Catalog navigation:** bilingual, explicit, and reversible; never hide the route to return to all pergolas.

## Responsive behavior

- At `980px`, dense multi-column catalog views reduce to two columns.
- At `760px`, catalog content becomes a single reading column, navigation simplifies, and image groups stack vertically.
- Touch targets remain at least 44px where practical.
- Any interactive gallery must retain keyboard access and a clear focus state.

## Accessibility contract

- Every meaningful image gets an informative bilingual-safe `alt` value.
- Zoom, close, next, previous, and grid density controls need visible labels or accessible names.
- Color is never the only state indicator.
- Reading order must remain logical when an editorial composition collapses on mobile.
- Lightbox focus and escape behavior must remain intact when a new gallery presentation is introduced.

## Applying SFP-1

When applying this system to a screen, read `docs/AGENTS.md` first. Use the role tokens and interaction contracts above, preserve existing data behavior, and do not replace a working catalog flow with static placeholder content.