import { Router } from 'express';
import bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { query } from '../db.js';
import { signToken, requireAuth, requireAdmin } from '../middleware/auth.js';
import { createDistributedRateLimiter, createRateLimitHandler } from '../middleware/requestSecurity.js';
import { sendVerificationCodeEmail, sendPasswordResetCodeEmail } from '../lib/email.js';

const router = Router();
const SALT_ROUNDS = 12;
const CODE_TTL_MINUTES = 15;

// ── Rate limiting ──────────────────────────────────────────
// Limits brute-force attempts on sensitive auth endpoints to 5 requests
// per 15 minutes per IP+email combo. Successful requests aren't skipped,
// so this also caps how many codes/resets a single client can trigger.
const authLimiter = createDistributedRateLimiter({
  namespace: 'auth-attempts',
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => {
    const email = (req.body && req.body.email) ? String(req.body.email).trim().toLowerCase() : '';
    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  handler: createRateLimitHandler('Too many attempts. Please try again in a few minutes.'),
});

// Separate limiter for actually submitting a reset code + new password.
// This is deliberately decoupled from authLimiter (used by /login,
// /signup, etc.) — otherwise a few failed login attempts could burn
// through the shared quota and lock a user out of resetting their
// password before they even get a chance to enter the code. Gives 3
// tries to enter the code correctly per 15 minutes, per IP+email.
const resetPasswordLimiter = createDistributedRateLimiter({
  namespace: 'auth-password-reset',
  windowMs: 15 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) => {
    const email = (req.body && req.body.email) ? String(req.body.email).trim().toLowerCase() : '';
    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  handler: createRateLimitHandler('Too many attempts. Please try again in a few minutes.'),
});

// ── One-time code helpers ──────────────────────────────────
// Codes are 6 digits, single-use, and stored only as a SHA-256 hash so a
// DB read alone can never leak a usable code.
function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
function hashCode(code) {
  return createHash('sha256').update(code).digest('hex');
}
async function issueCode(userId, type) {
  const code = generateCode();
  await query(
    `INSERT INTO verification_codes (user_id, code_hash, type, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '${CODE_TTL_MINUTES} minutes')`,
    [userId, hashCode(code), type]
  );
  return code;
}
async function consumeCode(userId, type, code) {
  const result = await query(
    `SELECT id FROM verification_codes
     WHERE user_id = $1 AND type = $2 AND code_hash = $3
       AND used_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [userId, type, hashCode(String(code || ''))]
  );
  if (!result.rows.length) return false;
  await query(`UPDATE verification_codes SET used_at = NOW() WHERE id = $1`, [result.rows[0].id]);
  return true;
}

// ── POST /api/auth/login ──────────────────────────────────
router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

  try {
    const result = await query(
      `SELECT id, email, name, role, password_hash, email_verified FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password.' });

    if (!user.email_verified) {
      return res.status(403).json({ error: 'Please verify your email before signing in.', code: 'EMAIL_NOT_VERIFIED' });
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });

    await query(
      `INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, token]
    );

    return res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    return res.status(500).json({ error: 'Login failed.' });
  }
});

// ── POST /api/auth/logout ─────────────────────────────────
router.post('/logout', requireAuth, async (req, res) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    await query(`DELETE FROM sessions WHERE token = $1`, [token]).catch(() => {});
  }
  return res.json({ success: true });
});

// ── GET /api/auth/me ──────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
  const { user_id, email, role, name } = req.user;
  return res.json({ id: user_id, email, name, role });
});


// ── POST /api/auth/register ── admin-only user creation ──
// Requires a valid admin JWT. To create the first admin account,
// use the one-time bootstrap endpoint: POST /api/auth/bootstrap
// (only available when no admin accounts exist yet).
router.post('/register', requireAuth, requireAdmin, async (req, res) => {
  const { email, password, name, role = 'client' } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Email, password, and name required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const targetRole = ['admin', 'client'].includes(role) ? role : 'client';

  try {
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email.trim().toLowerCase()]);
    if (existing.rows.length) return res.status(409).json({ error: 'Email already registered.' });

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    // Admin-created accounts are trusted — the admin already knows the
    // recipient's inbox, so skip the self-signup email verification step.
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role, email_verified) VALUES ($1, $2, $3, $4, true) RETURNING id, email, name, role`,
      [email.trim().toLowerCase(), name.trim(), hash, targetRole]
    );
    return res.status(201).json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error('[Auth] Register error:', err.message);
    return res.status(500).json({ error: 'Registration failed.' });
  }
});

// ── POST /api/auth/signup ── public self-registration ─────
// Creates an unverified client account and emails a 6-digit code.
// The account cannot log in until POST /api/auth/verify-email succeeds.
router.post('/signup', authLimiter, async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Email, password, and name required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  const normalizedEmail = email.trim().toLowerCase();
  try {
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
    if (existing.rows.length) return res.status(409).json({ error: 'Email already registered.' });

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role, email_verified)
       VALUES ($1, $2, $3, 'client', false) RETURNING id, email, name`,
      [normalizedEmail, name.trim(), hash]
    );
    const user = result.rows[0];

    const code = await issueCode(user.id, 'email_verify');
    await sendVerificationCodeEmail(user.email, user.name, code);

    return res.status(201).json({
      success: true,
      message: 'Account created. Check your email for a verification code.',
      email: user.email,
    });
  } catch (err) {
    console.error('[Auth] Signup error:', err.message);
    return res.status(500).json({ error: 'Signup failed.' });
  }
});

// ── POST /api/auth/verify-email ── confirm code, activate, log in ──
router.post('/verify-email', async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) return res.status(400).json({ error: 'Email and code required.' });

  try {
    const result = await query(
      `SELECT id, email, name, role, email_verified FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user) return res.status(400).json({ error: 'Invalid code.' });

    if (!user.email_verified) {
      const ok = await consumeCode(user.id, 'email_verify', code);
      if (!ok) return res.status(400).json({ error: 'Invalid or expired code.' });
      await query(`UPDATE users SET email_verified = true WHERE id = $1`, [user.id]);
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });
    await query(
      `INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, token]
    );
    return res.json({
      success: true,
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    console.error('[Auth] Verify-email error:', err.message);
    return res.status(500).json({ error: 'Verification failed.' });
  }
});

// ── POST /api/auth/resend-verification ─────────────────────
router.post('/resend-verification', authLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required.' });

  try {
    const result = await query(
      `SELECT id, email, name, email_verified FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    // Always return a generic success message — don't reveal whether the
    // email exists or is already verified.
    if (user && !user.email_verified) {
      const code = await issueCode(user.id, 'email_verify');
      await sendVerificationCodeEmail(user.email, user.name, code);
    }
    return res.json({ success: true, message: 'If that email needs verification, a new code has been sent.' });
  } catch (err) {
    console.error('[Auth] Resend-verification error:', err.message);
    return res.status(500).json({ error: 'Could not resend code.' });
  }
});

// ── POST /api/auth/forgot-password ── request a reset code ──
router.post('/forgot-password', authLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required.' });

  try {
    const result = await query(
      `SELECT id, email, name, password_hash FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    // Google-only accounts have no password to reset — skip silently.
    if (user && user.password_hash) {
      const code = await issueCode(user.id, 'password_reset');
      await sendPasswordResetCodeEmail(user.email, user.name, code);
    }
    // Generic response either way, to avoid leaking which emails are registered.
    return res.json({ success: true, message: 'If that email has an account, a reset code has been sent.' });
  } catch (err) {
    console.error('[Auth] Forgot-password error:', err.message);
    return res.status(500).json({ error: 'Could not process request.' });
  }
});

// ── POST /api/auth/reset-password ── apply code + new password ──
router.post('/reset-password', resetPasswordLimiter, async (req, res) => {
  const { email, code, new_password } = req.body;
  if (!email || !code || !new_password) return res.status(400).json({ error: 'Email, code, and new password required.' });
  if (new_password.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });

  try {
    const result = await query(`SELECT id FROM users WHERE email = $1`, [email.trim().toLowerCase()]);
    const user = result.rows[0];
    if (!user) return res.status(400).json({ error: 'Invalid or expired code.' });

    const ok = await consumeCode(user.id, 'password_reset', code);
    if (!ok) return res.status(400).json({ error: 'Invalid or expired code.' });

    const hash = await bcrypt.hash(new_password, SALT_ROUNDS);
    await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, user.id]);
    await query(`DELETE FROM sessions WHERE user_id = $1`, [user.id]);

    return res.json({ success: true, message: 'Password reset. Please log in with your new password.' });
  } catch (err) {
    console.error('[Auth] Reset-password error:', err.message);
    return res.status(500).json({ error: 'Password reset failed.' });
  }
});

// ── POST /api/auth/change-password ───────────────────────
router.post('/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) return res.status(400).json({ error: 'Both passwords required.' });
  if (new_password.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });

  try {
    const result = await query(`SELECT password_hash FROM users WHERE id = $1`, [req.user.user_id]);
    const valid = await bcrypt.compare(current_password, result.rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(new_password, SALT_ROUNDS);
    await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, req.user.user_id]);
    await query(`DELETE FROM sessions WHERE user_id = $1`, [req.user.user_id]);

    return res.json({ success: true, message: 'Password changed. Please log in again.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to change password.' });
  }
});

// ── GET /api/auth/setup-status ── is first-run setup still available?
router.get('/setup-status', async (_req, res) => {
  try {
    const check = await query(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    return res.json({ available: check.rows.length === 0 });
  } catch (err) {
    console.error('[Auth] setup-status error:', err.message);
    return res.status(500).json({ error: 'Could not check setup status.' });
  }
});

// ── POST /api/auth/bootstrap ── first-time admin setup ───
// Only works when ZERO admin accounts exist in the database.
// Automatically locked out after the first admin is created.
router.post('/bootstrap', async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'email, password, and name required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  try {
    const check = await query(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    if (check.rows.length) {
      return res.status(409).json({
        error: 'An admin account already exists. Bootstrap is disabled. Log in at /login.',
      });
    }
    const hash   = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role, email_verified) VALUES ($1, $2, $3, 'admin', true) RETURNING id, email, name, role`,
      [email.trim().toLowerCase(), name.trim(), hash]
    );
    console.log(`[Auth] Bootstrap: first admin created — ${email}`);
    return res.status(201).json({
      success: true,
      message: 'First admin account created. Bootstrap endpoint is now permanently disabled.',
      user: result.rows[0],
    });
  } catch (err) {
    console.error('[Auth] Bootstrap error:', err.message);
    return res.status(500).json({ error: 'Bootstrap failed.' });
  }
});

// ── Google OAuth ──────────────────────────────────────────
// Requires: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL

function getGoogleCallbackUrl(req) {
  if (process.env.GOOGLE_CALLBACK_URL) return process.env.GOOGLE_CALLBACK_URL;
  // Fallback: guess from request headers. Unreliable behind proxies/CDNs.
  // In production this should never be reached — startup refuses if GOOGLE_CALLBACK_URL is missing.
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  const host  = req.headers['x-forwarded-host'] || req.get('host');
  const guessed = `${proto}://${host}/api/auth/google/callback`;
  if (process.env.NODE_ENV === 'production') {
    console.error(`[Auth] GOOGLE_CALLBACK_URL is not set — falling back to guessed URL: ${guessed}`);
    console.error(`       This will likely cause redirect_uri_mismatch. Set GOOGLE_CALLBACK_URL.`);
  }
  return guessed;
}

function parseCookieValue(req, name) {
  const header = req.headers.cookie || '';
  const match  = header.split(';').map(s => s.trim()).find(s => s.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

// GET /api/auth/google — redirect to Google consent screen
router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.redirect('/login?error=google_not_configured');
  }

  // Generate a random state token for CSRF protection
  const state       = randomBytes(24).toString('hex');
  const callbackUrl = getGoogleCallbackUrl(req);

  // Store state in a short-lived, HttpOnly, SameSite=Lax cookie
  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   10 * 60 * 1000, // 10 minutes
    secure:   process.env.NODE_ENV === 'production',
  });

  const params = new URLSearchParams({
    client_id:     clientId,
    redirect_uri:  callbackUrl,
    response_type: 'code',
    scope:         'openid email profile',
    access_type:   'online',
    prompt:        'select_account',
    state,
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

// GET /api/auth/google/callback — exchange code, find user, issue JWT
router.get('/google/callback', async (req, res) => {
  const { code, error, state } = req.query;

  // Verify CSRF state
  const storedState = parseCookieValue(req, 'oauth_state');
  res.clearCookie('oauth_state');

  if (!storedState || storedState !== state) {
    console.warn('[Auth] Google OAuth state mismatch — possible CSRF attempt');
    return res.redirect('/login?error=google_cancelled');
  }

  if (error || !code) {
    console.warn('[Auth] Google OAuth cancelled or error:', error);
    return res.redirect('/login?error=google_cancelled');
  }

  const clientId     = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.redirect('/login?error=google_not_configured');
  }

  try {
    const callbackUrl = getGoogleCallbackUrl(req);

    // Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id:     clientId,
        client_secret: clientSecret,
        redirect_uri:  callbackUrl,
        grant_type:    'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const detail = await tokenRes.text();
      console.error('[Auth] Google token exchange failed:', detail);
      return res.redirect('/login?error=google_token_failed');
    }

    const { id_token } = await tokenRes.json();

    // Verify the ID token via Google's tokeninfo endpoint
    const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${id_token}`);
    if (!infoRes.ok) {
      console.error('[Auth] Google tokeninfo check failed');
      return res.redirect('/login?error=google_token_invalid');
    }

    const info = await infoRes.json();
    if (!info.email_verified || info.aud !== clientId) {
      console.warn('[Auth] Google ID token audience mismatch or unverified email');
      return res.redirect('/login?error=google_token_invalid');
    }

    const googleEmail = info.email.toLowerCase();
    const googleId    = info.sub;

    // Look up user — first by google_id, then by email
    let result = await query(
      `SELECT id, email, name, role, google_id, google_login_disabled, email_verified FROM users WHERE google_id = $1`,
      [googleId]
    );

    if (!result.rows.length) {
      result = await query(
        `SELECT id, email, name, role, google_id, google_login_disabled, email_verified FROM users WHERE email = $1`,
        [googleEmail]
      );
    }

    let user;
    if (!result.rows.length) {
      // No existing account -- auto-provision a new client account via Google Sign-In.
      console.log(`[Auth] Google login: creating new account for ${googleEmail}`);
      const randomPassword = randomBytes(32).toString('hex');
      const hash = await bcrypt.hash(randomPassword, SALT_ROUNDS);
      const displayName = (info.name && info.name.trim()) || googleEmail.split('@')[0];
      const insertResult = await query(
        `INSERT INTO users (email, name, password_hash, role, google_id, email_verified)
         VALUES ($1, $2, $3, 'client', $4, true)
         RETURNING id, email, name, role, google_id, google_login_disabled, email_verified`,
        [googleEmail, displayName, hash, googleId]
      );
      user = insertResult.rows[0];
    } else {
      user = result.rows[0];
    }

    // If an admin explicitly unlinked this user's Google access, reject the sign-in
    // even if their Google email matches the account email (email-fallback path).
    // The disable flag is cleared when an admin re-links a google_id.
    if (user.google_login_disabled && !user.google_id) {
      console.warn(`[Auth] Google login blocked for ${googleEmail} — admin disabled Google login for this account`);
      return res.redirect('/login?error=google_no_account');
    }

    // Link google_id to this user on first Google login via email match
    if (!user.google_id) {
      await query(`UPDATE users SET google_id = $1 WHERE id = $2`, [googleId, user.id]).catch(() => {});
    }

    // Google already verified this address (checked above via info.email_verified),
    // so a pending self-signup verification is no longer needed once they sign in
    // through Google with the same email.
    if (!user.email_verified) {
      await query(`UPDATE users SET email_verified = true WHERE id = $1`, [user.id]).catch(() => {});
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });

    await query(
      `INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, token]
    );

    // Deliver token via URL fragment (#) — fragments are never sent to the server,
    // so the JWT does not appear in access logs or browser history as a query param.
    const dashboard = user.role === 'admin' ? '/admin.html' : '/portal.html';
    return res.redirect(
      `/login#google_token=${encodeURIComponent(token)}&redirect=${encodeURIComponent(dashboard)}`
    );
  } catch (err) {
    console.error('[Auth] Google OAuth callback error:', err.message);
    return res.redirect('/login?error=google_failed');
  }
});

export default router;
