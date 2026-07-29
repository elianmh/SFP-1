---
name: SMS consent A2P compliance pattern
description: How SMS opt-in consent is structured across form, DB, and legal pages for carrier/A2P review.
---
The quote form has a **separate, optional, unchecked** SMS consent checkbox (distinct from the required T&C checkbox) whose disclosure text must name SOUTH FLORIDA PATIO DESIGN INC., message frequency, msg&data rates, STOP/HELP, and link to privacy/terms. Consent + timestamp are persisted (`sms_consent`, `sms_consent_at` on inquiries) as opt-in proof.

**Why:** Carrier/A2P compliance review (LeadConnector/Twilio-style) fails forms with pre-checked, required, or missing-disclosure consent; and any implied-consent language elsewhere (e.g. Terms §2 saying "by submitting you consent to SMS") contradicts the explicit opt-in model and can fail review.

**How to apply:** When editing the form, terms.html, or privacy.html, keep all SMS mentions opt-in-only. Privacy §3.1 must keep the "no mobile information shared with third parties" statement; Terms §2.1 must keep STOP/HELP, rates, carrier liability, 18+ items. Both legal pages are bilingual — edit EN and ES blocks together.
