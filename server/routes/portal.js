import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// ── GET /api/portal/orders ── client's own orders ─────────
router.get('/orders', async (req, res) => {
  try {
    const userEmail = req.user.email;
    // Find contact by email
    const contactRes = await query(
      `SELECT * FROM contacts WHERE email = $1`,
      [userEmail]
    );
    const contact = contactRes.rows[0] || null;

    let orders = [];
    if (contact) {
      const ordersRes = await query(
        `SELECT * FROM orders WHERE contact_id = $1 OR customer_email = $2 ORDER BY created_at DESC`,
        [contact.id, userEmail]
      );
      orders = ordersRes.rows;
    } else {
      // Fallback: search by email directly
      const ordersRes = await query(
        `SELECT * FROM orders WHERE customer_email = $1 ORDER BY created_at DESC`,
        [userEmail]
      );
      orders = ordersRes.rows;
    }

    return res.json({ orders, contact });
  } catch (err) {
    console.error('[Portal] GET /orders error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// ── GET /api/portal/documents ── client's own documents ───
router.get('/documents', async (req, res) => {
  try {
    const userEmail = req.user.email;
    const contactRes = await query(`SELECT id FROM contacts WHERE email = $1`, [userEmail]);
    const contact = contactRes.rows[0] || null;
    if (!contact) return res.json({ documents: [] });
    const docs = await query(
      `SELECT id, name, type, file_path, uploaded_at FROM documents WHERE contact_id = $1 ORDER BY uploaded_at DESC`,
      [contact.id]
    );
    return res.json({ documents: docs.rows });
  } catch (err) {
    console.error('[Portal] GET /documents error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch documents.' });
  }
});

// ── GET /api/portal/timeline ── client's own activity history ──
router.get('/timeline', async (req, res) => {
  try {
    const userEmail = req.user.email;
    const contactRes = await query(`SELECT id FROM contacts WHERE email = $1`, [userEmail]);
    const contact = contactRes.rows[0] || null;
    if (!contact) return res.json({ events: [] });
    const evts = await query(
      `SELECT id, event_type, event_data, created_at FROM contact_events WHERE contact_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [contact.id]
    );
    return res.json({ events: evts.rows });
  } catch (err) {
    console.error('[Portal] GET /timeline error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch timeline.' });
  }
});

// ── GET /api/portal/profile ── current user profile ───────
router.get('/profile', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, email, name, role, created_at FROM users WHERE id = $1`,
      [req.user.user_id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

export default router;
