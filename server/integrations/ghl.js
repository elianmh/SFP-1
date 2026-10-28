// GoHighLevel integration
// Supports two patterns:
//   1. Webhook (GHL_WEBHOOK_URL) — push data to a GHL workflow trigger
//   2. REST API v2 (GHL_API_KEY + GHL_LOCATION_ID) — create/update contacts directly

const GHL_BASE = 'https://services.leadconnectorhq.com';

function webhookUrl() { return process.env.GHL_WEBHOOK_URL || null; }
function apiKey()     { return process.env.GHL_API_KEY || null; }
function locationId() { return process.env.GHL_LOCATION_ID || null; }

function isConfigured() {
  return !!(webhookUrl() || (apiKey() && locationId()));
}

// ── Generic fetch helper ──────────────────────────────────
async function ghlFetch(path, options = {}) {
  const url = `${GHL_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${apiKey()}`,
      'Version': '2021-07-28',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GHL ${options.method || 'GET'} ${path} → ${res.status}: ${body.substring(0, 200)}`);
  }
  return res.json();
}

// ── Send contact via Webhook ──────────────────────────────
async function sendToWebhook(payload) {
  const url = webhookUrl();
  if (!url) return null;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`GHL Webhook → ${res.status}`);
  console.log('[GHL] Webhook sent OK');
  return true;
}

// ── Create or update contact via REST API ─────────────────
async function upsertContact({ name, email, phone, tags = [], customFields = {} }) {
  if (!apiKey() || !locationId()) return null;

  const nameParts = (name || '').trim().split(' ');
  const firstName = nameParts[0] || '';
  const lastName  = nameParts.slice(1).join(' ') || '';

  const body = {
    locationId: locationId(),
    firstName,
    lastName,
    email,
    phone: phone || undefined,
    tags,
    customFields: Object.entries(customFields).map(([key, value]) => ({ key, field_value: value })),
    source: 'South Florida Patio Website',
  };

  try {
    const result = await ghlFetch('/contacts/', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    console.log('[GHL] Contact upserted:', result?.contact?.id);
    return result?.contact?.id || null;
  } catch (err) {
    console.error('[GHL] Contact upsert failed:', err.message);
    return null;
  }
}

// ── High-level helpers ────────────────────────────────────
export async function pushInquiryToGHL(inquiry) {
  if (!isConfigured()) {
    console.log('[GHL] Skipped — GHL_WEBHOOK_URL or GHL_API_KEY not configured');
    return null;
  }

  const payload = {
    type:            'inquiry',
    name:            inquiry.name,
    email:           inquiry.email,
    phone:           inquiry.phone,
    zip:             inquiry.zip_code,
    city:            inquiry.city,
    project_type:    inquiry.project_type,
    project_goal:    inquiry.project_goal,
    package:         inquiry.package_interest,
    budget:          inquiry.budget_range,
    backyard_size:   inquiry.backyard_size,
    timeline:        inquiry.timeline,
    message:         inquiry.message,
    language:        inquiry.language,
    source:          inquiry.source || 'contact_form',
    utm_source:      inquiry.utm_source,
    utm_medium:      inquiry.utm_medium,
    utm_campaign:    inquiry.utm_campaign,
    utm_content:     inquiry.utm_content,
    meta_campaign_id: inquiry.meta_campaign_id,
    meta_ad_set_id:  inquiry.meta_ad_set_id,
    meta_ad_id:      inquiry.meta_ad_id,
    tags:            ['south-florida-patio', 'inquiry', inquiry.package_interest].filter(Boolean),
    timestamp:       new Date().toISOString(),
  };

  if (webhookUrl()) {
    try { return await sendToWebhook(payload); } catch (e) { console.error('[GHL] Webhook error:', e.message); }
  }

  if (apiKey() && locationId()) {
    return upsertContact({
      name:  inquiry.name,
      email: inquiry.email,
      phone: inquiry.phone,
      tags:  payload.tags,
      customFields: {
        package_interest: inquiry.package_interest,
        budget_range:     inquiry.budget_range,
        backyard_size:    inquiry.backyard_size,
        timeline:         inquiry.timeline,
        city:             inquiry.city,
        zip_code:         inquiry.zip_code,
        project_type:     inquiry.project_type,
        project_goal:     inquiry.project_goal,
        utm_source:       inquiry.utm_source,
        utm_medium:       inquiry.utm_medium,
        utm_campaign:     inquiry.utm_campaign,
        utm_content:      inquiry.utm_content,
        meta_campaign_id: inquiry.meta_campaign_id,
        meta_ad_set_id:   inquiry.meta_ad_set_id,
        meta_ad_id:       inquiry.meta_ad_id,
      },
    });
  }
  return null;
}

export async function pushOrderToGHL(order) {
  if (!isConfigured()) return null;

  const payload = {
    type:           'order',
    name:           order.customer_name,
    email:          order.customer_email,
    phone:          order.customer_phone,
    total:          order.total,
    pricing_pending: !!order.pricing_pending,
    total_label: order.pricing_pending ? 'Consultar con la tienda' : String(order.total),
    payment_method: order.payment_method,
    items:          order.items,
    language:       order.language,
    tags:           ['south-florida-patio', 'order', order.payment_method].filter(Boolean),
    timestamp:      new Date().toISOString(),
  };

  if (webhookUrl()) {
    try { return await sendToWebhook(payload); } catch (e) { console.error('[GHL] Order webhook error:', e.message); }
  }

  if (apiKey() && locationId()) {
    return upsertContact({
      name:  order.customer_name,
      email: order.customer_email,
      phone: order.customer_phone,
      tags:  payload.tags,
    });
  }
  return null;
}

export { isConfigured };
