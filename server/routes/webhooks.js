/**
 * Inbound webhook routes
 *
 * POST /api/webhooks/ghl?secret=<GHL_INBOUND_WEBHOOK_SECRET>
 *   Receives contact events from GoHighLevel and stores them as
 *   inquiries in the local mini-CRM so leads from the chat widget
 *   and GHL workflows appear alongside web-form leads in the admin panel.
 *
 * HOW TO CONNECT FROM GHL:
 *   Settings → Integrations → Webhooks → Add Webhook  (or use a Workflow action)
 *   URL:    https://<your-domain>/api/webhooks/ghl?secret=<GHL_INBOUND_WEBHOOK_SECRET>
 *   Events: Contact Created  (optionally also: Contact Updated)
 *   Method: POST / JSON
 *
 * GHL also supports a "Custom Headers" field — you may alternatively send the
 * secret as the header  x-webhook-secret: <value>  and omit the query param.
 */

import { Router } from 'express';
import { query }  from '../db.js';

const router = Router();

// ── Auth helper ───────────────────────────────────────────────────────────────
function verifySecret(req, res) {
  const configured = process.env.GHL_INBOUND_WEBHOOK_SECRET;
  if (!configured) {
    console.warn('[Webhook/GHL] GHL_INBOUND_WEBHOOK_SECRET not set — endpoint is unprotected!');
    return true;
  }
  const provided = req.query.secret || req.headers['x-webhook-secret'];
  if (provided !== configured) {
    res.status(401).json({ error: 'Invalid or missing webhook secret.' });
    return false;
  }
  return true;
}

// ── GHL payload normaliser ────────────────────────────────────────────────────
// GHL sends contact data in several shapes (ContactCreate event, workflow webhook,
// chat widget form submission). This collapses them all into one flat object.
function parseGHLPayload(body) {
  // Some triggers nest contact data under a "contact" key
  const c = body.contact || body;

  const firstName = c.firstName  || c.first_name  || '';
  const lastName  = c.lastName   || c.last_name   || '';
  const fullName  = (
    c.fullName   || c.full_name   || c.name        ||
    `${firstName} ${lastName}`.trim()
  ).trim();

  const email   = (c.email || body.email || '').trim().toLowerCase();
  const phone   = (c.phone || c.phone_number || c.phoneRaw || body.phone || '').trim() || null;
  const zipCode = (c.postalCode || c.postal_code || c.zip || body.zip || '').trim() || null;

  // ghl_contact_id — used for deduplication
  const ghlId = c.id || c.contactId || c.contact_id || body.id || null;

  // Source label
  const rawSource = c.source || body.source || 'chat_widget';
  const source = rawSource.startsWith('ghl_') ? rawSource : `ghl_${rawSource}`;

  // Language detection
  const language = c.language || body.language || 'en';

  // Free-text message / notes
  const message = (
    c.message || c.question || c.notes ||
    body.message || body.question || ''
  ).trim() || null;

  // Custom-fields array [{fieldKey, value}] → look for package/interest hint
  const customFields = Array.isArray(c.customFields) ? c.customFields
                     : Array.isArray(body.customFields) ? body.customFields : [];
  const packageField = customFields.find((f) =>
    /package|interest|service|pergola|patio|kitchen/i.test(f.fieldKey || f.key || f.id || '')
  );
  const packageInterest = packageField?.value || null;

  // Tags → fallback package hint
  const tags = Array.isArray(c.tags) ? c.tags : Array.isArray(body.tags) ? body.tags : [];
  const packageTag = !packageInterest
    ? (tags.find((t) => /pergola|patio|kitchen|cover|bioclimatic/i.test(t)) || null)
    : null;

  return {
    name:             fullName || email,
    email,
    phone,
    zip_code:         zipCode,
    message,
    package_interest: packageInterest || packageTag,
    language,
    source,
    ghl_contact_id:   ghlId ? String(ghlId) : null,
  };
}

// ── POST /api/webhooks/ghl ────────────────────────────────────────────────────
router.post('/ghl', async (req, res) => {
  if (!verifySecret(req, res)) return;

  const body = req.body || {};

  // GHL sends a test ping (empty body or {type:"test"}) when you save the webhook
  if (!body.email && !body.contact?.email && !body.id) {
    return res.json({ ok: true, message: 'Ping received' });
  }

  const {
    name, email, phone, zip_code, message,
    package_interest, language, source, ghl_contact_id,
  } = parseGHLPayload(body);

  const eventType = body.type || body.event || 'ContactCreate';

  if (!email) {
    console.warn('[Webhook/GHL] No email in payload — skipped:', JSON.stringify(body).slice(0, 200));
    return res.json({ ok: true, message: 'Skipped — no email in payload' });
  }

  console.log(`[Webhook/GHL] ${eventType} → ${email} (ghl_id: ${ghl_contact_id})`);

  try {
    // ── Upsert contact ──────────────────────────────────────
    const contactRes = await query(
      `INSERT INTO contacts (email, name, phone, source, language, ghl_contact_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE
         SET name           = COALESCE(EXCLUDED.name, contacts.name),
             phone          = COALESCE(EXCLUDED.phone, contacts.phone),
             ghl_contact_id = COALESCE(EXCLUDED.ghl_contact_id, contacts.ghl_contact_id),
             updated_at     = NOW()
       RETURNING id`,
      [email, name, phone, source, language, ghl_contact_id]
    );
    const contactId = contactRes.rows[0].id;

    // ── Deduplicate by ghl_contact_id ───────────────────────
    if (ghl_contact_id) {
      const dup = await query(
        `SELECT id FROM inquiries WHERE ghl_contact_id = $1 LIMIT 1`,
        [ghl_contact_id]
      );
      if (dup.rows.length > 0) {
        console.log(`[Webhook/GHL] Duplicate ghl_id ${ghl_contact_id} — skipped`);
        return res.json({ ok: true, message: 'Already in CRM', id: dup.rows[0].id });
      }
    }

    // ── Insert inquiry ──────────────────────────────────────
    const inqRes = await query(
      `INSERT INTO inquiries
         (contact_id, name, email, phone, zip_code, message,
          package_interest, language, source, ghl_contact_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id`,
      [contactId, name, email, phone, zip_code, message,
       package_interest, language, source, ghl_contact_id]
    );
    const inquiryId = inqRes.rows[0].id;

    // ── Auto-classify (fire-and-forget) ────────────────────
    query('SELECT classify_contact($1)', [contactId])
      .catch((e) => console.error('[Webhook/GHL][Classify]', e.message));

    // ── Log event ───────────────────────────────────────────
    query(
      `INSERT INTO contact_events (contact_id, event_type, event_data)
       VALUES ($1, 'inquiry_submitted', $2)`,
      [contactId, JSON.stringify({ inquiry_id: inquiryId, source, ghl_event: eventType, ghl_contact_id })]
    ).catch(() => {});

    console.log(`[Webhook/GHL] Stored as inquiry #${inquiryId}`);
    return res.status(201).json({ success: true, id: inquiryId });

  } catch (err) {
    console.error('[Webhook/GHL] Error:', err.message);
    return res.status(500).json({ error: 'Failed to store lead.' });
  }
});

// ── GET /api/webhooks/ghl — connectivity check ────────────────────────────────
// GHL sometimes sends a GET request to verify the URL before saving.
router.get('/ghl', (req, res) => {
  if (!verifySecret(req, res)) return;
  res.json({
    ok:        true,
    service:   'South Florida Patio — GHL Inbound Webhook',
    timestamp: new Date().toISOString(),
  });
});

export default router;
