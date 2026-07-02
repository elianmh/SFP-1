import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

// ── Public: get published FAQs, grouped by category ───────
router.get('/', async (req, res) => {
  try {
    const lang = req.query.lang === 'en' ? 'en' : 'es';
    const result = await query(`
      SELECT id, question, answer, category, sort_order, language
      FROM faqs
      WHERE status = 'published' AND language = $1
      ORDER BY category ASC, sort_order ASC, id ASC
    `, [lang]);
    res.json({ faqs: result.rows });
  } catch (err) {
    console.error('[FAQ] get faqs error:', err.message);
    res.status(500).json({ error: 'Could not load FAQs.' });
  }
});

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS
// ═══════════════════════════════════════════════════════════

// ── Admin: list all FAQs (any status) ──────────────────────
router.get('/admin', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, question, answer, category, sort_order, status, language, created_at, updated_at
      FROM faqs
      ORDER BY category ASC, sort_order ASC, id ASC
    `);
    res.json({ faqs: result.rows });
  } catch (err) {
    console.error('[FAQ] admin list error:', err.message);
    res.status(500).json({ error: 'Could not load FAQs.' });
  }
});

// ── Admin: create a FAQ ────────────────────────────────────
router.post('/admin', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { question, answer, category, sort_order, status, language } = req.body;
    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({ error: 'Question and answer are required.' });
    }
    const allowedStatus = ['published', 'hidden'];
    const faqStatus = allowedStatus.includes(status) ? status : 'published';
    const faqLang = language === 'en' ? 'en' : 'es';

    const result = await query(
      `INSERT INTO faqs (question, answer, category, sort_order, status, language)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [question.trim(), answer.trim(), category?.trim() || 'General',
       Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0, faqStatus, faqLang]
    );

    res.json({ ok: true, id: result.rows[0].id });
  } catch (err) {
    console.error('[FAQ] admin create error:', err.message);
    res.status(500).json({ error: 'Could not create FAQ.' });
  }
});

// ── Admin: update a FAQ ────────────────────────────────────
router.put('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { question, answer, category, sort_order, status, language } = req.body;
    const allowedStatus = ['published', 'hidden'];
    const faqStatus = allowedStatus.includes(status) ? status : null;
    const faqLang = language === 'en' || language === 'es' ? language : null;

    await query(
      `UPDATE faqs
       SET question   = COALESCE($1, question),
           answer     = COALESCE($2, answer),
           category   = COALESCE($3, category),
           sort_order = COALESCE($4, sort_order),
           status     = COALESCE($5, status),
           language   = COALESCE($6, language),
           updated_at = NOW()
       WHERE id = $7`,
      [question?.trim() || null, answer?.trim() || null,
       category?.trim() || null,
       sort_order !== undefined && sort_order !== null && sort_order !== '' ? Number(sort_order) : null,
       faqStatus, faqLang, id]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('[FAQ] admin update error:', err.message);
    res.status(500).json({ error: 'Could not update FAQ.' });
  }
});

// ── Admin: delete a FAQ ─────────────────────────────────────
router.delete('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM faqs WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[FAQ] admin delete error:', err.message);
    res.status(500).json({ error: 'Could not delete FAQ.' });
  }
});

export default router;
