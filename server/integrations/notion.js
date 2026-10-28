// Notion integration via Replit Connectors SDK
// Auth is handled automatically — no NOTION_TOKEN needed.
// Optionally set NOTION_INQUIRIES_DB and NOTION_ORDERS_DB env vars
// with the Notion database IDs you want to sync into.

import { ReplitConnectors } from '@replit/connectors-sdk';

let _connectors = null;

function getConnectors() {
  if (!_connectors) _connectors = new ReplitConnectors();
  return _connectors;
}

async function notionRequest(path, options = {}) {
  const connectors = getConnectors();
  const res = await connectors.proxy('notion', path, {
    method: options.method || 'GET',
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  return res.json();
}

function isConfigured() {
  return !!(process.env.NOTION_INQUIRIES_DB || process.env.NOTION_ORDERS_DB);
}

// ── Inquiries ─────────────────────────────────────────────
export async function syncInquiryToNotion(inquiry) {
  if (!process.env.NOTION_INQUIRIES_DB) {
    console.log('[Notion] Skipped — NOTION_INQUIRIES_DB not set');
    return null;
  }
  try {
    const data = await notionRequest('/v1/pages', {
      method: 'POST',
      body: {
        parent: { database_id: process.env.NOTION_INQUIRIES_DB },
        properties: {
          Name:             { title:       [{ text: { content: inquiry.name || '—' } }] },
          Email:            { email:       inquiry.email || null },
          Phone:            { phone_number: inquiry.phone || null },
          Status:           { select:      { name: capitalize(inquiry.status || 'new') } },
          Package:          inquiry.package_interest
                              ? { select: { name: inquiry.package_interest } }
                              : { select: null },
          Budget:           { rich_text: [{ text: { content: inquiry.budget_range || '' } }] },
          'Backyard Size':  { rich_text: [{ text: { content: inquiry.backyard_size || '' } }] },
          Timeline:         { rich_text: [{ text: { content: inquiry.timeline || '' } }] },
          'Zip Code':       { rich_text: [{ text: { content: inquiry.zip_code || '' } }] },
          Message:          { rich_text: [{ text: { content: (inquiry.message || '').substring(0, 2000) } }] },
          Language:         { select:    { name: (inquiry.language || 'en').toUpperCase() } },
          Source:           { select:    { name: inquiry.source || 'contact_form' } },
          'Created At':     { date:      { start: new Date().toISOString() } },
        },
      },
    });
    if (data?.id) {
      console.log('[Notion] Inquiry synced → page', data.id);
      return data.id;
    }
    console.warn('[Notion] Inquiry sync unexpected response:', JSON.stringify(data).substring(0, 200));
    return null;
  } catch (err) {
    console.error('[Notion] Inquiry sync failed:', err.message);
    return null;
  }
}

// ── Orders ────────────────────────────────────────────────
export async function syncOrderToNotion(order) {
  if (!process.env.NOTION_ORDERS_DB) {
    console.log('[Notion] Skipped — NOTION_ORDERS_DB not set');
    return null;
  }
  try {
    const itemsSummary = (order.items || [])
      .map(i => `${i.name}${i.dimensions ? ' — '+i.dimensions : ''} x${i.qty || 1} (${i.price == null ? 'Consultar con la tienda' : '$'+Number(i.price).toFixed(2)})`)
      .join('\n');

    const data = await notionRequest('/v1/pages', {
      method: 'POST',
      body: {
        parent: { database_id: process.env.NOTION_ORDERS_DB },
        properties: {
          Name:             { title:       [{ text: { content: order.customer_name || order.customer_email || '—' } }] },
          Email:            { email:       order.customer_email || null },
          Phone:            { phone_number: order.customer_phone || null },
          Total:            { number:      order.pricing_pending ? null : Number(order.total) || 0 },
          'Payment Method': { select:      { name: (order.payment_method || 'pending').toUpperCase() } },
          Status:           { select:      { name: capitalize(order.status || 'pending') } },
          Items:            { rich_text:   [{ text: { content: itemsSummary.substring(0, 2000) } }] },
          Language:         { select:      { name: (order.language || 'en').toUpperCase() } },
          'Created At':     { date:        { start: new Date().toISOString() } },
        },
      },
    });
    if (data?.id) {
      console.log('[Notion] Order synced → page', data.id);
      return data.id;
    }
    return null;
  } catch (err) {
    console.error('[Notion] Order sync failed:', err.message);
    return null;
  }
}

// ── Update status on an existing Notion page ─────────────
export async function updateNotionStatus(pageId, status) {
  if (!pageId) return;
  try {
    await notionRequest(`/v1/pages/${pageId}`, {
      method: 'PATCH',
      body: { properties: { Status: { select: { name: capitalize(status) } } } },
    });
  } catch (err) {
    console.error('[Notion] Status update failed:', err.message);
  }
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ') : str;
}

export { isConfigured };
