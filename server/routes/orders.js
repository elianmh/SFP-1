import { Router } from 'express';
import { query } from '../db.js';
import { syncOrderToNotion } from '../integrations/notion.js';
import { pushOrderToGHL } from '../integrations/ghl.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { sendOrderConfirmationEmail, sendOrderAdminNotification } from '../lib/email.js';
import { resolveOrderItems } from '../lib/orderItems.js';
import { calculateOrderPricing } from '../../src/orderPricing.js';
import { addOrderPricingRoutes } from './orderPricing.js';

function notifyCreatedOrder(order) {
  return Promise.allSettled([
    syncOrderToNotion(order).then(async pageId => {
      if (pageId) await query('UPDATE orders SET notion_page_id=$1 WHERE id=$2', [pageId, order.id]);
    }),
    pushOrderToGHL(order).then(async ghlId => {
      if (ghlId && typeof ghlId === 'string') {
        await query('UPDATE orders SET ghl_contact_id=$1 WHERE id=$2', [ghlId, order.id]);
        if (order.contact_id) await query('UPDATE contacts SET ghl_contact_id=$1 WHERE id=$2 AND ghl_contact_id IS NULL', [ghlId, order.contact_id]);
      }
    }),
    sendOrderConfirmationEmail(order), sendOrderAdminNotification(order),
  ]).then(results => results.forEach(r => { if (r.status === 'rejected') console.error('[Sync]', r.reason?.message); }));
}

export function createOrdersRouter({ notifyOrder = notifyCreatedOrder } = {}) {
const router = Router();
addOrderPricingRoutes(router);

// ── POST /api/orders — submit an order ───────────────────
router.post('/', async (req, res) => {
  const {
    customer_name, customer_email, customer_phone, shipping_address,
    items: submittedItems, payment_method = 'pending',
    tc_accepted = false, tc_version = '1.0',
    language = 'en', notes,
    tax_rate = 0, tax_amount = 0,
  } = req.body;

  if (!Array.isArray(submittedItems) || !submittedItems.length || submittedItems.length > 100) {
    return res.status(400).json({ error: 'Order must contain at least one item.' });
  }
  if (typeof customer_name !== 'string' || !customer_name.trim() || customer_name.length > 255
    || typeof customer_email !== 'string' || customer_email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email.trim())
    || typeof shipping_address !== 'string' || !shipping_address.trim() || shipping_address.length > 5000) {
    return res.status(400).json({ error: 'Name, email, and shipping address are required.' });
  }
  if (tc_accepted !== true) {
    return res.status(400).json({ error: 'Terms & Conditions must be accepted.' });
  }
  if (!['en', 'es'].includes(language) || typeof payment_method !== 'string' || payment_method.length > 20
    || typeof tc_version !== 'string' || tc_version.length > 20
    || (customer_phone != null && (typeof customer_phone !== 'string' || customer_phone.length > 50))
    || (notes != null && (typeof notes !== 'string' || notes.length > 5000))) return res.status(400).json({ error: 'Invalid order details.' });

  try {
    let items;
    try { items = await resolveOrderItems(submittedItems, language); }
    catch (err) { return res.status(400).json({ error: err.message }); }
    const totals = calculateOrderPricing(items, Number(tax_rate) === 0.07 ? 0.07 : 0);
    const { subtotal, total, pricing_pending } = totals;
    const appliedTax = totals.tax_amount;
    // Upsert contact if email provided
    let contactId = null;
    if (customer_email) {
      const emailLower = customer_email.trim().toLowerCase();
      const contactRes = await query(
        `INSERT INTO contacts (email, name, phone, source, language)
         VALUES ($1, $2, $3, 'store', $4)
         ON CONFLICT (email) DO UPDATE
           SET name = COALESCE(EXCLUDED.name, contacts.name),
               phone = COALESCE(EXCLUDED.phone, contacts.phone),
               updated_at = NOW()
         RETURNING id`,
        [emailLower, customer_name?.trim() || null, customer_phone?.trim() || null, language]
      );
      contactId = contactRes.rows[0].id;
    }

    // Insert order
    const orderRes = await query(
      `INSERT INTO orders
         (contact_id, customer_name, customer_email, customer_phone, shipping_address,
          items, subtotal, total, payment_method, status,
          tc_accepted, tc_version, tc_accepted_at, language, notes,pricing_pending,tax_rate,tax_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),$13,$14,$15,$16,$17)
       RETURNING *`,
      [
        contactId,
        customer_name?.trim() || null,
        customer_email?.trim().toLowerCase() || null,
        customer_phone?.trim() || null,
        shipping_address?.trim() || null,
        JSON.stringify(items),
        subtotal,
        total,
        payment_method,
        'pending',
        tc_accepted,
        tc_version,
        language,
        notes?.trim() || null,
        pricing_pending, totals.tax_rate, appliedTax,
      ]
    );
    const order = { ...orderRes.rows[0], tax_amount: appliedTax };

    // Log T&C acceptance
    if (tc_accepted) {
      await query(
        `INSERT INTO tc_logs (order_id, ip_address, user_agent, tc_version, language)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          order.id,
          req.ip || req.headers['x-forwarded-for'] || 'unknown',
          req.headers['user-agent'] || 'unknown',
          tc_version,
          language,
        ]
      );
    }

    // Auto-classify + log event
    if (contactId) {
      query('SELECT classify_contact($1)', [contactId]).catch(e => console.error('[Classify]', e.message));
      query(
        `INSERT INTO contact_events (contact_id, event_type, event_data)
         VALUES ($1, 'order_placed', $2)`,
        [contactId, JSON.stringify({ order_id: order.id, total, payment_method })]
      ).catch(() => {});
    }

    // Fire-and-forget external syncs + confirmation emails
    notifyOrder(order).catch(err => console.error('[Order notification]', err.message));

    return res.status(201).json({
      success: true,
      id: order.id,
      status: order.status,
      total: order.total,
      pricing_pending: order.pricing_pending,
      payment_method: order.payment_method,
      message: 'Order request received. We will reach out shortly to confirm details.',
    });
  } catch (err) {
    console.error('[API] POST /orders error:', err.message);
    return res.status(500).json({ error: 'Failed to place order. Please try again.' });
  }
});

// ── GET /api/orders/admin — list orders (admin only) ─────
// By default only non-archived orders are returned. Pass archived=true to view the
// archive (e.g. test orders that were removed from the main dashboard view).
router.get('/admin', requireAuth, requireAdmin, async (req, res) => {
  const { status, limit = 50, offset = 0, archived } = req.query;
  try {
    const conditions = [];
    const params = [];
    conditions.push(`archived = $${params.length + 1}`);
    params.push(archived === 'true');
    if (status) { conditions.push(`status = $${params.length + 1}`); params.push(status); }
    const where = `WHERE ${conditions.join(' AND ')}`;
    params.push(Number(limit), Number(offset));
    const result = await query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const count = await query(`SELECT COUNT(*) FROM orders ${where}`, params.slice(0, -2));
    return res.json({ orders: result.rows, total: Number(count.rows[0].count) });
  } catch (err) {
    console.error('[API] GET /admin/orders error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// ── PATCH /api/orders/:id/status (admin only) ────────────
router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['pending', 'pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
  }
  try {
    const result = await query(`UPDATE orders SET status=$1 WHERE id=$2 RETURNING *`, [status, id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ success: true, order: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// ── PATCH /api/orders/:id/archive (admin only) ───────────
// Orders are never hard-deleted from the dashboard — they're archived instead,
// with a required reason (e.g. test orders, duplicates), so the history is preserved.
router.patch('/:id/archive', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason?.trim()) {
    return res.status(400).json({ error: 'A reason is required to archive an order.' });
  }
  try {
    const result = await query(
      `UPDATE orders SET archived=TRUE, archived_reason=$1, archived_at=NOW() WHERE id=$2 RETURNING *`,
      [reason.trim(), id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ success: true, order: result.rows[0] });
  } catch (err) {
    console.error('[API] PATCH /orders/:id/archive error:', err.message);
    return res.status(500).json({ error: 'Failed to archive order.' });
  }
});

// ── DELETE /api/orders/:id (admin only) ──────────────────
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query(`DELETE FROM orders WHERE id=$1 RETURNING id`, [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('[API] DELETE /orders/:id error:', err.message);
    return res.status(500).json({ error: 'Failed to delete order.' });
  }
});

// ── PATCH /api/orders/:id/unarchive (admin only) ─────────
router.patch('/:id/unarchive', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query(
      `UPDATE orders SET archived=FALSE, archived_reason=NULL, archived_at=NULL WHERE id=$1 RETURNING *`,
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ success: true, order: result.rows[0] });
  } catch (err) {
    console.error('[API] PATCH /orders/:id/unarchive error:', err.message);
    return res.status(500).json({ error: 'Failed to unarchive order.' });
  }
});

return router;
}
export default createOrdersRouter();
