import { Router } from 'express';
import bcrypt from 'bcrypt';
import { query } from '../db.js';
import { signToken, requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
const SALT_ROUNDS = 12;

// ── POST /api/auth/login ──────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

  try {
    const result = await query(
      `SELECT id, email, name, role, password_hash FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password.' });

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

// ── POST /api/auth/signup ── public self-registration (client role only) ──
router.post('/signup', async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Name, email, and password required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  try {
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email.trim().toLowerCase()]);
    if (existing.rows.length) return res.status(409).json({ error: 'Email already registered.' });

    const hash   = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'client') RETURNING id, email, name, role`,
      [email.trim().toLowerCase(), name.trim(), hash]
    );
    const user  = result.rows[0];
    const token = signToken({ id: user.id, email: user.email, role: user.role });
    await query(
      `INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, token]
    );
    return res.status(201).json({ success: true, token, user });
  } catch (err) {
    console.error('[Auth] Signup error:', err.message);
    return res.status(500).json({ error: 'Registration failed.' });
  }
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
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, name, role`,
      [email.trim().toLowerCase(), name.trim(), hash, targetRole]
    );
    return res.status(201).json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error('[Auth] Register error:', err.message);
    return res.status(500).json({ error: 'Registration failed.' });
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
      `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'admin') RETURNING id, email, name, role`,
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

export default router;
