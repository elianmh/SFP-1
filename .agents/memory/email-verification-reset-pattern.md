---
name: Email verification codes and password reset pattern
description: How self-signup email verification and password reset codes are implemented, and how they interact with Google OAuth.
---

Self-registered (non-Google) users get `email_verified=false` on signup and a 6-digit code (SHA-256 hashed, 15-min TTL, single-use) stored in `verification_codes` (type `email_verify`/`password_reset`). `/login` rejects unverified users with 403 `EMAIL_NOT_VERIFIED`. Password reset uses the same table/type with a generic "if that email has an account..." response on `/forgot-password` to avoid email enumeration.

Accounts created by an admin (bootstrap, admin `create-login`, admin `/users/create`) are trusted and get `email_verified=true` immediately — only public self-signup requires the code flow.

**Why:** user explicitly scoped verification to "cuando se registren sin google" (only for non-Google self-registration), and Google already verifies email ownership.

**How to apply:** when a user signs in via Google and their account (matched by email or google_id) still has `email_verified=false`, flip it to `true` on that login — Google's assertion supersedes the pending code. Any new account-creation path must decide explicitly whether it's "trusted" (admin-created → verified true) or "public self-signup" (→ verified false + must go through the code flow) — don't default silently.
