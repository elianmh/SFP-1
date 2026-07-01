import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

// ── POST /api/track/pageview ──────────────────────────────
router.post('/pageview', async (req, res) => {
  const { path } = req.body;
  if (!path) return res.status(400).json({ error: 'path required.' });
  try {
    await query(`INSERT INTO page_views (path) VALUES ($1)`, [path.substring(0, 255)]);
    return res.status(201).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to track view.' });
  }
});

export default router;
