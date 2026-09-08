import { Router } from 'express';
import { createHash, randomBytes } from 'crypto';
import { createDistributedRateLimiter, createRateLimitHandler } from '../middleware/requestSecurity.js';
import { query } from '../db.js';
import { syncInquiryToNotion } from '../integrations/notion.js';
import { pushInquiryToGHL } from '../integrations/ghl.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  sendInquiryConfirmationEmail,
  sendInquiryNotificationEmail,
  sendInquiryVerificationCodeEmail,
} from '../lib/email.js';

const router = Router();

// ── Email verification helpers (anti-fake submissions) ─────
// A 6-digit code is emailed from the company mailbox on submit; the inquiry
// is flagged email_verified once the visitor types it back. Only the SHA-256
// hash is stored, and codes expire after 15 minutes.
const VERIFY_TTL_MINUTES = 15;
const hashCode = (code) => createHash('sha256').update(String(code || '')).digest('hex');
const generateCode = () => String(Math.floor(100000 + Math.random() * 900000));

const verifyLimiter = createDistributedRateLimiter({
  namespace: 'inquiry-verification',
  windowMs: 10 * 60 * 1000,
  limit: 10,
  handler: createRateLimitHandler('Too many attempts. Please try again in a few minutes.'),
});

// Stricter cap for resends — each one sends a real email.
const resendLimiter = createDistributedRateLimiter({
  namespace: 'inquiry-verification-resend',
  windowMs: 10 * 60 * 1000,
  limit: 3,
  handler: createRateLimitHandler('Too many resend requests. Please try again later.'),
});

// Sends the code email FIRST and only persists the new hash if the send
// succeeded, so a failed resend never invalidates a still-valid older code.
async function issueInquiryCode(inquiry) {
  const code = generateCode();
  const sent = await sendInquiryVerificationCodeEmail(inquiry.email, inquiry.name, code, inquiry.language);
  if (sent && sent.success) {
    await query(
      `UPDATE inquiries
          SET verify_code_hash = $1,
              verify_code_expires_at = NOW() + INTERVAL '${VERIFY_TTL_MINUTES} minutes'
        WHERE id = $2`,
      [hashCode(code), inquiry.id]
    );
  }
  return sent;
}

// ── POST /api/inquiries — submit contact form ─────────────
router.post('/', async (req, res) => {
  const {
    name, email, phone,
    city, project_type, project_goal, zip_code, backyard_size, budget_range,
    package_interest, timeline, message,
    language = 'en', source = 'contact_form',
    selected_materials = [],
    sms_consent = false,
    attribution = {},
  } = req.body;
  const qualificationSources = new Set(['contact_form', 'meta_ads', 'landing_page']);
  const isQualificationLead = qualificationSources.has(source);
  const allowedProjectTypes = new Set(['custom_pergola', 'pergola_kitchen', 'patio_transformation', 'replacement_upgrade', 'not_sure']);
  const allowedBudgets = new Set(['under-15k', '15k-30k', '30k-50k', '50k-plus']);
  const allowedTimelines = new Set(['asap', '1-3months', '3-6months', 'planning']);

  // Only persist the small, safe subset of fields from each catalog item —
  // never trust arbitrary client JSON straight into the DB.
  const materialsToStore = Array.isArray(selected_materials)
    ? selected_materials
        .filter((m) => m && typeof m === 'object' && m.id)
        .map((m) => ({
          id: String(m.id).slice(0, 100),
          name: String(m.name || '').slice(0, 200),
          image: String(m.image || '').slice(0, 500),
        }))
        .slice(0, 50)
    : [];

  if (!name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: 'Name and email are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (isQualificationLead) {
    if (!city?.trim() || !zip_code?.trim() || !project_goal?.trim()) {
      return res.status(400).json({ error: 'City, ZIP code, and project goal are required.' });
    }
    if (!allowedProjectTypes.has(project_type)) {
      return res.status(400).json({ error: 'Choose a valid project type.' });
    }
    if (!allowedBudgets.has(budget_range)) {
      return res.status(400).json({ error: 'Choose a valid investment range.' });
    }
    if (!allowedTimelines.has(timeline)) {
      return res.status(400).json({ error: 'Choose a valid project timeline.' });
    }
  }

  const emailLower = email.trim().toLowerCase();
  const safeText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) || null : null;
  const attributionToStore = attribution && typeof attribution === 'object' && !Array.isArray(attribution)
    ? {
        utm_source: safeText(attribution.utm_source, 200),
        utm_medium: safeText(attribution.utm_medium, 200),
        utm_campaign: safeText(attribution.utm_campaign, 300),
        utm_content: safeText(attribution.utm_content, 300),
        meta_campaign_id: safeText(attribution.meta_campaign_id, 200),
        meta_ad_set_id: safeText(attribution.meta_ad_set_id, 200),
        meta_ad_id: safeText(attribution.meta_ad_id, 200),
      }
    : {};

  try {
    // Upsert contact
    const contactRes = await query(
      `INSERT INTO contacts (email, name, phone, source, language)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             phone = COALESCE(EXCLUDED.phone, contacts.phone),
             updated_at = NOW()
       RETURNING id`,
      [emailLower, name.trim(), phone?.trim() || null, source, language]
    );
    const contactId = contactRes.rows[0].id;

    // Insert inquiry
    const inqRes = await query(
      `INSERT INTO inquiries
         (contact_id, name, email, phone, zip_code, backyard_size,
          budget_range, package_interest, timeline, message, language, source,
           selected_materials, sms_consent, sms_consent_at, verify_token, city,
           project_type, project_goal,
           utm_source, utm_medium, utm_campaign, utm_content,
           meta_campaign_id, meta_ad_set_id, meta_ad_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, CASE WHEN $14 THEN NOW() ELSE NULL END, $15,
                $16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
       RETURNING *`,
      [
        contactId, name.trim(), emailLower, phone?.trim() || null,
        zip_code || null, backyard_size || null, budget_range || null,
        package_interest || null, timeline || null, message?.trim() || null,
        language, source, JSON.stringify(materialsToStore),
        sms_consent === true,
        randomBytes(24).toString('hex'),
         safeText(city, 120),
         safeText(project_type, 120),
         safeText(project_goal, 4000),
         attributionToStore.utm_source,
         attributionToStore.utm_medium,
         attributionToStore.utm_campaign,
         attributionToStore.utm_content,
         attributionToStore.meta_campaign_id,
         attributionToStore.meta_ad_set_id,
         attributionToStore.meta_ad_id,
      ]
    );
    const inquiry = inqRes.rows[0];

    // Auto-classify contact based on new data (fire-and-forget)
    query('SELECT classify_contact($1)', [contactId]).catch(e => console.error('[Classify]', e.message));
    // Log event
    query(
      `INSERT INTO contact_events (contact_id, event_type, event_data)
       VALUES ($1, 'inquiry_submitted', $2)`,
      [contactId, JSON.stringify({ inquiry_id: inquiry.id, package: package_interest, budget: budget_range })]
    ).catch(() => {});

    // Sync to external services + send emails (fire-and-forget, don't block response)
    Promise.allSettled([
      syncInquiryToNotion(inquiry).then(async (pageId) => {
        if (pageId) {
          await query('UPDATE inquiries SET notion_page_id=$1 WHERE id=$2', [pageId, inquiry.id]);
          await query('UPDATE contacts SET notion_page_id=$1 WHERE id=$2 AND notion_page_id IS NULL', [pageId, contactId]);
        }
      }),
      pushInquiryToGHL(inquiry).then(async (ghlId) => {
        if (ghlId && typeof ghlId === 'string') {
          await query('UPDATE inquiries SET ghl_contact_id=$1 WHERE id=$2', [ghlId, inquiry.id]);
          await query('UPDATE contacts SET ghl_contact_id=$1 WHERE id=$2 AND ghl_contact_id IS NULL', [ghlId, contactId]);
        }
      }),
      sendInquiryConfirmationEmail(inquiry),
      sendInquiryNotificationEmail(inquiry),
    ]).then((results) => {
      results.forEach((r) => { if (r.status === 'rejected') console.error('[Sync]', r.reason?.message); });
    });

    // Send the verification code synchronously so the frontend knows whether
    // to show the code-entry step (email configured) or plain success (not).
    let verification = 'skipped';
    try {
      const sent = await issueInquiryCode(inquiry);
      if (sent && sent.success) verification = 'sent';
    } catch (e) {
      console.error('[Verify] Could not send inquiry code:', e.message);
    }

    return res.status(201).json({
      success: true,
      id: inquiry.id,
      verification,
      // Opaque token the frontend uses for the verify/resend endpoints —
      // never expose sequential ids on those public routes.
      verify_token: verification === 'sent' ? inquiry.verify_token : undefined,
      message: 'Inquiry submitted successfully.',
    });
  } catch (err) {
    console.error('[API] POST /inquiries error:', err.message);
    return res.status(500).json({ error: 'Failed to submit inquiry. Please try again.' });
  }
});

// ── POST /api/inquiries/verify — confirm email code ───────
// Identified by the opaque verify_token (returned at submit), never by id.
router.post('/verify', verifyLimiter, async (req, res) => {
  const { token, code } = req.body || {};
  if (typeof token !== 'string' || !token || !code) {
    return res.status(400).json({ error: 'Token and code are required.' });
  }
  try {
    const result = await query(
      `UPDATE inquiries
          SET email_verified = TRUE,
              email_verified_at = NOW(),
              verify_code_hash = NULL,
              verify_code_expires_at = NULL
        WHERE verify_token = $1
          AND email_verified = FALSE
          AND verify_code_hash = $2
          AND verify_code_expires_at > NOW()
        RETURNING id, contact_id`,
      [token, hashCode(code)]
    );
    if (!result.rows.length) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }
    query(
      `INSERT INTO contact_events (contact_id, event_type, event_data)
       VALUES ($1, 'inquiry_email_verified', $2)`,
      [result.rows[0].contact_id, JSON.stringify({ inquiry_id: result.rows[0].id })]
    ).catch(() => {});
    return res.json({ success: true });
  } catch (err) {
    console.error('[API] POST /inquiries/verify error:', err.message);
    return res.status(500).json({ error: 'Verification failed. Please try again.' });
  }
});

// ── POST /api/inquiries/resend-code — resend the code ─────
router.post('/resend-code', resendLimiter, async (req, res) => {
  const { token } = req.body || {};
  if (typeof token !== 'string' || !token) return res.status(400).json({ error: 'Token is required.' });
  try {
    const result = await query(
      `SELECT id, name, email, language, verify_resend_count FROM inquiries
        WHERE verify_token = $1 AND email_verified = FALSE`,
      [token]
    );
    if (!result.rows.length) return res.status(400).json({ error: 'Nothing to verify for this inquiry.' });
    const inquiry = result.rows[0];
    // Hard cap: max 3 resends per inquiry, ever — stops bots/abuse even
    // across rate-limit windows or distributed IPs.
    if ((inquiry.verify_resend_count || 0) >= 3) {
      return res.status(429).json({ error: 'Resend limit reached.', code: 'RESEND_LIMIT' });
    }
    const sent = await issueInquiryCode(inquiry);
    if (!sent || !sent.success) return res.status(500).json({ error: 'Could not send the code. Try again later.' });
    await query(`UPDATE inquiries SET verify_resend_count = COALESCE(verify_resend_count,0) + 1 WHERE id = $1`, [inquiry.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('[API] POST /inquiries/resend-code error:', err.message);
    return res.status(500).json({ error: 'Could not resend code.' });
  }
});

// ── GET /api/inquiries/admin — list all (admin only) ─────
router.get('/admin', requireAuth, requireAdmin, async (req, res) => {
  const { status, limit = 50, offset = 0 } = req.query;
  try {
    const conditions = [];
    const params = [];
    if (status) { conditions.push(`status = $${params.length + 1}`); params.push(status); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Number(limit), Number(offset));
    const result = await query(
      `SELECT * FROM inquiries ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const count = await query(`SELECT COUNT(*) FROM inquiries ${where}`, params.slice(0, -2));
    return res.json({ inquiries: result.rows, total: Number(count.rows[0].count) });
  } catch (err) {
    console.error('[API] GET /admin/inquiries error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch inquiries.' });
  }
});

// ── DELETE /api/inquiries/:id (admin only) ────────────────
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query(`DELETE FROM inquiries WHERE id=$1 RETURNING id`, [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Inquiry not found.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('[API] DELETE /inquiries/:id error:', err.message);
    return res.status(500).json({ error: 'Failed to delete inquiry.' });
  }
});

// ── PATCH /api/inquiries/:id/status (admin only) ─────────
router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['new', 'contacted', 'qualified', 'proposal_sent', 'closed_won', 'closed_lost'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
  }
  try {
    const result = await query(
      `UPDATE inquiries SET status=$1 WHERE id=$2 RETURNING *`,
      [status, id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Inquiry not found.' });
    return res.json({ success: true, inquiry: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update status.' });
  }
});

export default router;
