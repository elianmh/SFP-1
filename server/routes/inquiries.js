import { Router } from 'express';
import { query } from '../db.js';
import { syncInquiryToNotion } from '../integrations/notion.js';
import { pushInquiryToGHL } from '../integrations/ghl.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { sendInquiryConfirmationEmail, sendInquiryNotificationEmail } from '../lib/email.js';

const router = Router();

// ── POST /api/inquiries — submit contact form ─────────────
router.post('/', async (req, res) => {
  const {
    name, email, phone,
    zip_code, backyard_size, budget_range,
    package_interest, timeline, message,
    language = 'en', source = 'contact_form',
    selected_materials = [],
    sms_consent = false,
  } = req.body;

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

  const emailLower = email.trim().toLowerCase();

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
          selected_materials, sms_consent, sms_consent_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, CASE WHEN $14 THEN NOW() ELSE NULL END)
       RETURNING *`,
      [
        contactId, name.trim(), emailLower, phone?.trim() || null,
        zip_code || null, backyard_size || null, budget_range || null,
        package_interest || null, timeline || null, message?.trim() || null,
        language, source, JSON.stringify(materialsToStore),
        sms_consent === true,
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

    return res.status(201).json({
      success: true,
      id: inquiry.id,
      message: 'Inquiry submitted successfully.',
    });
  } catch (err) {
    console.error('[API] POST /inquiries error:', err.message);
    return res.status(500).json({ error: 'Failed to submit inquiry. Please try again.' });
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
