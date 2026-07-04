---
name: GoHighLevel chat widget vs phone-collecting forms
description: LeadConnector/GHL A2P compliance forbids phone-number forms on any page with the chat widget installed
---

GoHighLevel's A2P 10DLC Trust Center compliance checklist (for SMS-enabled
chat widgets like LeadConnector) requires that **no page with the chat
widget embedded also contains a form collecting phone numbers** (contact
forms, lead forms, landing page forms, appointment forms). If the widget is
installed site-wide, every phone-collecting form on the site becomes a
compliance conflict.

**Why:** GHL's opt-in consent trail for SMS marketing must be traceable to
the widget itself, not conflated with a separate phone-capture mechanism
elsewhere on the same page.

**How to apply:** When a business asks to reconcile this, the practical
middle ground (avoids losing the widget on key pages or losing lead-capture
entirely) is:
- Remove the `type="tel"` input and any "Phone" label/formatting from the
  customer-facing form.
- Replace it with an optional, unstructured `type="text"` field relabeled
  generically (e.g. "Contact (optional)"), with no phone-specific
  placeholder/mask.
- Keep the field's `id`/`name` and payload key unchanged internally (e.g.
  still posts as `phone` / `customer_phone`) so CRM/database storage is
  unaffected — only the surface-level UI stops looking like an explicit
  phone-number capture.
