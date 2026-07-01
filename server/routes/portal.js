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
