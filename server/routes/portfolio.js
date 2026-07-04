import { Router } from 'express';
import { mkdirSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORTFOLIO_IMAGES_PATH = resolve(join(__dirname, '../../public/images/portfolio'));
mkdirSync(PORTFOLIO_IMAGES_PATH, { recursive: true });

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png':  'png',
  'image/webp': 'webp',
  'image/gif':  'gif',
};

const uploadProjectImage = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PORTFOLIO_IMAGES_PATH),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || 'bin';
      cb(null, `project-${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) cb(null, true);
    else cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed.'));
  },
});

function slugify(name, fallback) {
  const base = String(name || '').toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return base || fallback || `project-${Date.now()}`;
}

const router = Router();

// ── Public: active projects for the homepage Portfolio grid ──
// Always shows the most recently added projects first, so newly added
// work never gets buried behind older entries — no manual re-ordering
// needed. Capped at 8 so the "recent" grid stays recent.
router.get('/projects', async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, name, name_es, image, sort_order
      FROM portfolio_projects
      WHERE status = 'active'
      ORDER BY created_at DESC, id DESC
      LIMIT 8
    `);
    const projects = result.rows.map(r => ({
      id: r.slug || String(r.id),
      name: r.name,
      name_es: r.name_es || r.name,
      image: r.image,
    }));
    res.json({ projects });
  } catch (err) {
    console.error('[Portfolio] get projects error:', err.message);
    res.status(500).json({ error: 'Could not load portfolio projects.' });
  }
});

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS — note: none of these ever delete image
// files from disk. Project photos are frequently reused
// elsewhere on the site (catalog mosaic, hero, etc.), so
// removing a project here must only ever remove its row —
// never touch the underlying file.
// ═══════════════════════════════════════════════════════════

router.get('/admin', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, name, name_es, image, sort_order, status, created_at, updated_at
      FROM portfolio_projects
      ORDER BY sort_order ASC, id ASC
    `);
    res.json({ projects: result.rows });
  } catch (err) {
    console.error('[Portfolio] admin list error:', err.message);
    res.status(500).json({ error: 'Could not load portfolio projects.' });
  }
});

router.post('/admin', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, name_es, image, sort_order, status } = req.body;
    if (!name?.trim() || !image?.trim()) {
      return res.status(400).json({ error: 'Name and image are required.' });
    }
    const allowedStatus = ['active', 'hidden'];
    const projStatus = allowedStatus.includes(status) ? status : 'active';

    const existingSlugs = await query(`SELECT slug FROM portfolio_projects`);
    const taken = new Set(existingSlugs.rows.map(r => r.slug));
    let slug = slugify(name);
    let n = 2;
    while (taken.has(slug)) { slug = `${slugify(name)}-${n++}`; }

    const result = await query(
      `INSERT INTO portfolio_projects (slug, name, name_es, image, sort_order, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [slug, name.trim(), name_es?.trim() || name.trim(), image.trim(),
       Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0, projStatus]
    );

    res.json({ ok: true, id: result.rows[0].id });
  } catch (err) {
    console.error('[Portfolio] admin create error:', err.message);
    res.status(500).json({ error: 'Could not create project.' });
  }
});

router.put('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, name_es, image, sort_order, status } = req.body;
    const allowedStatus = ['active', 'hidden'];
    const projStatus = allowedStatus.includes(status) ? status : null;

    await query(
      `UPDATE portfolio_projects
       SET name       = COALESCE($1, name),
           name_es    = COALESCE($2, name_es),
           image      = COALESCE($3, image),
           sort_order = COALESCE($4, sort_order),
           status     = COALESCE($5, status),
           updated_at = NOW()
       WHERE id = $6`,
      [name?.trim() || null, name_es?.trim() || null, image?.trim() || null,
       sort_order !== undefined && sort_order !== null && sort_order !== '' ? Number(sort_order) : null,
       projStatus, id]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('[Portfolio] admin update error:', err.message);
    res.status(500).json({ error: 'Could not update project.' });
  }
});

// Removes the project from the Portfolio section only. The image file
// itself is intentionally left untouched on disk — see note above.
router.delete('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await query(`DELETE FROM portfolio_projects WHERE id = $1`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Project not found.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[Portfolio] admin delete error:', err.message);
    res.status(500).json({ error: 'Could not delete project.' });
  }
});

// ── Bulk actions ──────────────────────────────────────────
// Same delete-never-touches-file rule applies here; bulk delete only
// removes rows.
function parseIds(ids) {
  if (!Array.isArray(ids)) return [];
  return ids.map((id) => Number(id)).filter((id) => Number.isInteger(id));
}

router.post('/admin/bulk-delete', requireAuth, requireAdmin, async (req, res) => {
  try {
    const ids = parseIds(req.body?.ids);
    if (!ids.length) return res.status(400).json({ error: 'No projects selected.' });
    const result = await query(`DELETE FROM portfolio_projects WHERE id = ANY($1::int[])`, [ids]);
    res.json({ ok: true, count: result.rowCount });
  } catch (err) {
    console.error('[Portfolio] bulk delete error:', err.message);
    res.status(500).json({ error: 'Could not delete selected projects.' });
  }
});

router.post('/admin/bulk-status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const ids = parseIds(req.body?.ids);
    const { status } = req.body || {};
    if (!ids.length) return res.status(400).json({ error: 'No projects selected.' });
    if (!['active', 'hidden'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const result = await query(
      `UPDATE portfolio_projects SET status = $1, updated_at = NOW() WHERE id = ANY($2::int[])`,
      [status, ids]
    );
    res.json({ ok: true, count: result.rowCount });
  } catch (err) {
    console.error('[Portfolio] bulk status error:', err.message);
    res.status(500).json({ error: 'Could not update selected projects.' });
  }
});

// ── POST /api/portfolio/admin/upload ── upload a new project photo ──
// Returns the resulting /images/portfolio/... path; it's up to the caller
// to attach it to a project via POST/PUT above.
router.post('/admin/upload', requireAuth, requireAdmin, uploadProjectImage.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
  res.json({ ok: true, path: `/images/portfolio/${req.file.filename}` });
});

export default router;
