import { Router } from 'express';
import { randomBytes } from 'crypto';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

// NOTE: /callback is intentionally NOT behind auth middleware.
// Google's redirect URL will not carry a Bearer token.
// All other routes apply requireAuth + requireAdmin per-route.

const GOOGLE_CLIENT_ID     = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI         = process.env.GOOGLE_REDIRECT_URI ||
  (process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}/api/admin/reviews/callback`
    : 'http://localhost:3001/api/admin/reviews/callback');

const SCOPES = 'https://www.googleapis.com/auth/business.manage';

// In-memory CSRF state store (short-lived, keyed by random state value)
const pendingStates = new Map();
const STATE_TTL_MS  = 10 * 60 * 1000; // 10 minutes

function generateState() {
  const state = randomBytes(24).toString('hex');
  pendingStates.set(state, Date.now());
  // Cleanup stale states
  for (const [k, ts] of pendingStates) {
    if (Date.now() - ts > STATE_TTL_MS) pendingStates.delete(k);
  }
  return state;
}

function consumeState(state) {
  const ts = pendingStates.get(state);
  if (!ts || Date.now() - ts > STATE_TTL_MS) return false;
  pendingStates.delete(state);
  return true;
}

// ── GET /api/admin/reviews/status ─────────────────────────
router.get('/status', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const r = await query(`SELECT account_name, location_name FROM google_oauth LIMIT 1`);
    if (!r.rows.length) return res.json({ connected: false });
    return res.json({
      connected:     true,
      account_name:  r.rows[0].account_name,
      location_name: r.rows[0].location_name,
    });
  } catch {
    return res.json({ connected: false });
  }
});

// ── GET /api/admin/reviews/auth ── start OAuth flow ───────
router.get('/auth', requireAuth, requireAdmin, (_req, res) => {
  if (!GOOGLE_CLIENT_ID) {
    return res.status(503).json({
      error: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.',
    });
  }
  const state = generateState();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id',     GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri',  REDIRECT_URI);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope',         SCOPES);
  url.searchParams.set('access_type',   'offline');
  url.searchParams.set('prompt',        'consent');
  url.searchParams.set('state',         state);
  return res.json({ auth_url: url.toString() });
});

// ── GET /api/admin/reviews/callback ── OAuth callback (NO auth middleware)
router.get('/callback', async (req, res) => {
  const { code, error, state } = req.query;

  if (error) return res.status(400).send(`Google OAuth error: ${error}`);
  if (!code)  return res.status(400).send('No authorization code received from Google.');

  // CSRF state verification
  if (!state || !consumeState(state)) {
    return res.status(400).send('Invalid or expired OAuth state. Please try connecting again from the admin panel.');
  }

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(503).send('Google OAuth credentials are not configured on this server.');
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id:     GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri:  REDIRECT_URI,
        grant_type:    'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokens.access_token) throw new Error('No access token in Google response.');

    // Fetch account info
    const accountsRes = await fetch(
      'https://mybusinessaccountmanagement.googleapis.com/v1/accounts',
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    );
    const accountsData = await accountsRes.json();
    const account      = accountsData.accounts?.[0];
    const accountName  = account?.name || '';

    // Fetch first location
    let locationName = '';
    if (accountName) {
      const locRes = await fetch(
        `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title`,
        { headers: { Authorization: `Bearer ${tokens.access_token}` } }
      );
      const locData = await locRes.json();
      locationName  = locData.locations?.[0]?.name || '';
    }

    await query(`DELETE FROM google_oauth`);
    await query(
      `INSERT INTO google_oauth (access_token, refresh_token, token_expiry, account_name, location_name)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour', $3, $4)`,
      [tokens.access_token, tokens.refresh_token || null, accountName, locationName]
    );

    return res.redirect('/admin.html#reviews');
  } catch (err) {
    console.error('[Reviews] OAuth callback error:', err.message);
    return res.status(500).send('OAuth failed: ' + err.message);
  }
});

async function getAccessToken() {
  const r = await query(`SELECT * FROM google_oauth LIMIT 1`);
  if (!r.rows.length) throw new Error('Google not connected.');
  const row = r.rows[0];

  if (new Date(row.token_expiry) > new Date()) return row.access_token;

  if (!row.refresh_token) throw new Error('No refresh token. Please reconnect Google.');
  const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: row.refresh_token,
      client_id:     GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      grant_type:    'refresh_token',
    }),
  });
  const data = await refreshRes.json();
  if (!data.access_token) throw new Error('Failed to refresh Google token.');
  await query(
    `UPDATE google_oauth SET access_token = $1, token_expiry = NOW() + INTERVAL '1 hour'`,
    [data.access_token]
  );
  return data.access_token;
}

// ── GET /api/admin/reviews ─── list reviews ───────────────
router.get('/', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const token        = await getAccessToken();
    const r            = await query(`SELECT location_name FROM google_oauth LIMIT 1`);
    const locationName = r.rows[0]?.location_name;
    if (!locationName) return res.status(503).json({ error: 'No Google Business location configured.' });

    const apiRes = await fetch(
      `https://mybusiness.googleapis.com/v4/${locationName}/reviews?pageSize=50`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await apiRes.json();
    return res.json({ reviews: data.reviews || [], totalReviewCount: data.totalReviewCount || 0 });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/admin/reviews/:reviewId/reply ─────────────────
router.put('/:reviewId/reply', requireAuth, requireAdmin, async (req, res) => {
  const { comment } = req.body;
  if (!comment) return res.status(400).json({ error: 'comment required.' });
  try {
    const token        = await getAccessToken();
    const r            = await query(`SELECT location_name FROM google_oauth LIMIT 1`);
    const locationName = r.rows[0]?.location_name;
    if (!locationName) return res.status(503).json({ error: 'No location configured.' });

    const reviewName = `${locationName}/reviews/${req.params.reviewId}`;
    const apiRes = await fetch(`https://mybusiness.googleapis.com/v4/${reviewName}/reply`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ comment }),
    });
    const data = await apiRes.json();
    if (data.error) return res.status(400).json({ error: data.error.message });
    return res.json({ success: true, reply: data });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/admin/reviews/:reviewId/reply ──────────────
router.delete('/:reviewId/reply', requireAuth, requireAdmin, async (req, res) => {
  try {
    const token        = await getAccessToken();
    const r            = await query(`SELECT location_name FROM google_oauth LIMIT 1`);
    const locationName = r.rows[0]?.location_name;
    const reviewName   = `${locationName}/reviews/${req.params.reviewId}`;
    await fetch(`https://mybusiness.googleapis.com/v4/${reviewName}/reply`, {
      method:  'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/admin/reviews/disconnect ──────────────────
router.delete('/disconnect', requireAuth, requireAdmin, async (_req, res) => {
  await query(`DELETE FROM google_oauth`).catch(() => {});
  return res.json({ success: true });
});

export default router;
