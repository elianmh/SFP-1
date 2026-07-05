import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

// ── POST /api/webhooks/ghl — receive leads FROM GoHighLevel/LeadConnector ──
// Configure a Workflow in GHL (trigger: "Form Submitted" / chat widget) with a
// Webhook action pointing here, optionally with ?secret=YOUR_SECRET appended
// to the URL if GHL_INBOUND_WEBHOOK_SECRET is set, to keep this endpoint private.
router.post('/ghl', async (req, res) => {
  const configuredSecret = process.env.GHL_INBOUND_WEBHOOK_SECRET;
  if (configuredSecret) {
    const provided = req.query.secret || req.headers['x-webhook-secret'];
    if (provided !== configuredSecret) {
      return res.status(401).json({ error: 'Invalid or missing webhook secret.' });
    }
  }

  const body = req.body || {};
  const contact = body.contact || body;

  const name = (
    contact.full_name || contact.name ||
    [contact.first_name, contact.last_name].filter(Boolean).join(' ') ||
    ''
  ).trim();
  const email = (contact.email || '').trim().toLowerCase();
  const phone = (contact.phone || contact.phone_number || '').trim() || null;
  const message = (
    contact.message || contact.question || contact.notes ||
    body.message || ''
  ).trim() || null;

  if (!name || !email) {
    console.warn('[GHL Webhook] Rejected — missing name/email in payload:', JSON.stringify(body).slice(0, 300));
    return res.status(400).json({ error: 'Name and email are required.' });
  }

  try {
    const contactRes = await query(
      `INSERT INTO contacts (email, name, phone, source, language)
       VALUES ($1, $2, $3, 'chat_widget', 'en')
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             phone = COALESCE(EXCLUDED.phone, contacts.phone),
             updated_at = NOW()
       RETURNING id`,
      [email, name, phone]
    );
    const contactId = contactRes.rows[0].id;

    const inqRes = await query(
      `INSERT INTO inquiries (contact_id, name, email, phone, message, language, source)
       VALUES ($1, $2, $3, $4, $5, 'en', 'chat_widget')
       RETURNING id`,
      [contactId, name, email, phone, message]
    );

    query('SELECT classify_contact($1)', [contactId]).catch((e) => console.error('[Classify]', e.message));
    query(
      `INSERT INTO contact_events (contact_id, event_type, event_data)
       VALUES ($1, 'inquiry_submitted', $2)`,
      [contactId, JSON.stringify({ inquiry_id: inqRes.rows[0].id, source: 'chat_widget' })]
    ).catch(() => {});

    console.log('[GHL Webhook] Chat widget lead captured:', email);
    return res.status(201).json({ success: true, id: inqRes.rows[0].id });
  } catch (err) {
    console.error('[GHL Webhook] Failed to store lead:', err.message);
    return res.status(500).json({ error: 'Failed to store lead.' });
  }
});

export default router;
