import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createMemoryUploader, saveUploadedFile } from '../lib/objectStorageUpload.js';

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png':  'png',
  'image/webp': 'webp',
  'image/gif':  'gif',
};

const uploadMaterialImage = createMemoryUploader(ALLOWED_MIME, 10);
const uploadPergolaImage = createMemoryUploader(ALLOWED_MIME, 15);

function slugify(name, fallback) {
  const base = String(name || '').toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return base || fallback || `material-${Date.now()}`;
}

const router = Router();

// ── Public: active pergola collection pages ─────────────────
router.get('/pergolas', async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, title, title_es, description, description_es, image, sort_order
      FROM pergola_catalog_pages
      WHERE status = 'active'
      ORDER BY sort_order ASC, id ASC
    `);
    res.json({ pages: result.rows });
  } catch (err) {
    console.error('[Catalog] get pergola pages error:', err.message);
    res.status(500).json({ error: 'Could not load pergola catalog.' });
  }
});

// ── Admin: pergola collection pages ─────────────────────────
router.get('/admin/pergolas', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, title, title_es, description, description_es, image,
             sort_order, status, created_at, updated_at
      FROM pergola_catalog_pages ORDER BY sort_order ASC, id ASC
    `);
    res.json({ pages: result.rows });
  } catch (err) {
    console.error('[Catalog] admin pergola list error:', err.message);
    res.status(500).json({ error: 'Could not load pergola catalog.' });
  }
});

router.post('/admin/pergolas', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { title, title_es, description, description_es, image, sort_order, status } = req.body || {};
    if (!title?.trim() || !image?.trim()) {
      return res.status(400).json({ error: 'English title and image are required.' });
    }
    const takenResult = await query(`SELECT slug FROM pergola_catalog_pages`);
    const taken = new Set(takenResult.rows.map((r) => r.slug));
    let slug = slugify(title, 'pergola');
    let n = 2;
    while (taken.has(slug)) slug = `${slugify(title, 'pergola')}-${n++}`;
    const pageStatus = ['active', 'hidden'].includes(status) ? status : 'active';
    const result = await query(`
      INSERT INTO pergola_catalog_pages
        (slug, title, title_es, description, description_es, image, sort_order, status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [
      slug, title.trim(), title_es?.trim() || title.trim(),
      description?.trim() || '', description_es?.trim() || description?.trim() || '',
      image.trim(), Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0, pageStatus,
    ]);
    res.status(201).json({ ok: true, page: result.rows[0] });
  } catch (err) {
    console.error('[Catalog] admin pergola create error:', err.message);
    res.status(500).json({ error: 'Could not create pergola page.' });
  }
});

router.put('/admin/pergolas/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { title, title_es, description, description_es, image, sort_order, status } = req.body || {};
    const pageStatus = ['active', 'hidden'].includes(status) ? status : null;
    const result = await query(`
      UPDATE pergola_catalog_pages
      SET title=COALESCE($1,title), title_es=COALESCE($2,title_es),
          description=COALESCE($3,description), description_es=COALESCE($4,description_es),
          image=COALESCE($5,image), sort_order=COALESCE($6,sort_order),
          status=COALESCE($7,status), updated_at=NOW()
      WHERE id=$8 RETURNING *
    `, [
      title?.trim() || null, title_es?.trim() || null,
      description !== undefined ? String(description).trim() : null,
      description_es !== undefined ? String(description_es).trim() : null,
      image?.trim() || null,
      sort_order !== undefined && sort_order !== '' ? Number(sort_order) : null,
      pageStatus, req.params.id,
    ]);
    if (!result.rowCount) return res.status(404).json({ error: 'Pergola page not found.' });
    res.json({ ok: true, page: result.rows[0] });
  } catch (err) {
    console.error('[Catalog] admin pergola update error:', err.message);
    res.status(500).json({ error: 'Could not update pergola page.' });
  }
});

router.delete('/admin/pergolas/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await query(`DELETE FROM pergola_catalog_pages WHERE id=$1`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Pergola page not found.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[Catalog] admin pergola delete error:', err.message);
    res.status(500).json({ error: 'Could not delete pergola page.' });
  }
});

router.post('/admin/pergolas/upload', requireAuth, requireAdmin,
  uploadPergolaImage.single('image'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
    try {
      const path = await saveUploadedFile(req.file, 'catalog/pergolas', 'pergola', ALLOWED_MIME);
      res.json({ ok: true, path });
    } catch (err) {
      console.error('[Catalog] pergola upload error:', err.message);
      res.status(500).json({ error: 'Could not save pergola image.' });
    }
  });

// ── Public: active materials for the homepage catalog mosaic ──
router.get('/materials', async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, name, name_es, image, sort_order
      FROM catalog_materials
      WHERE status = 'active'
      ORDER BY sort_order ASC, id ASC
    `);
    const materials = result.rows.map(r => ({
      id: r.slug || String(r.id),
      name: r.name,
      name_es: r.name_es || r.name,
      image: r.image,
    }));
    res.json({ materials });
  } catch (err) {
    console.error('[Catalog] get materials error:', err.message);
    res.status(500).json({ error: 'Could not load catalog materials.' });
  }
});

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS — note: none of these ever delete image
// files from disk. Placeholder (and even real) material photos
// are frequently reused elsewhere on the site (hero, packages,
// product photos, etc.), so removing a material from the
// catalog must only ever remove its row here — never touch the
// underlying file, which may still be rendered on other pages.
// ═══════════════════════════════════════════════════════════

router.get('/admin', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, slug, name, name_es, image, sort_order, status, created_at, updated_at
      FROM catalog_materials
      ORDER BY sort_order ASC, id ASC
    `);
    res.json({ materials: result.rows });
  } catch (err) {
    console.error('[Catalog] admin list error:', err.message);
    res.status(500).json({ error: 'Could not load catalog materials.' });
  }
});

router.post('/admin', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, name_es, image, sort_order, status } = req.body;
    if (!name?.trim() || !image?.trim()) {
      return res.status(400).json({ error: 'Name and image are required.' });
    }
    const allowedStatus = ['active', 'hidden'];
    const matStatus = allowedStatus.includes(status) ? status : 'active';

    const existingSlugs = await query(`SELECT slug FROM catalog_materials`);
    const taken = new Set(existingSlugs.rows.map(r => r.slug));
    let slug = slugify(name);
    let n = 2;
    while (taken.has(slug)) { slug = `${slugify(name)}-${n++}`; }

    const result = await query(
      `INSERT INTO catalog_materials (slug, name, name_es, image, sort_order, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [slug, name.trim(), name_es?.trim() || name.trim(), image.trim(),
       Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0, matStatus]
    );

    res.json({ ok: true, id: result.rows[0].id });
  } catch (err) {
    console.error('[Catalog] admin create error:', err.message);
    res.status(500).json({ error: 'Could not create material.' });
  }
});

router.put('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, name_es, image, sort_order, status } = req.body;
    const allowedStatus = ['active', 'hidden'];
    const matStatus = allowedStatus.includes(status) ? status : null;

    await query(
      `UPDATE catalog_materials
       SET name       = COALESCE($1, name),
           name_es    = COALESCE($2, name_es),
           image      = COALESCE($3, image),
           sort_order = COALESCE($4, sort_order),
           status     = COALESCE($5, status),
           updated_at = NOW()
       WHERE id = $6`,
      [name?.trim() || null, name_es?.trim() || null, image?.trim() || null,
       sort_order !== undefined && sort_order !== null && sort_order !== '' ? Number(sort_order) : null,
       matStatus, id]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('[Catalog] admin update error:', err.message);
    res.status(500).json({ error: 'Could not update material.' });
  }
});

// Removes the material from the catalog only. The image file itself is
// intentionally left untouched on disk — see note above.
router.delete('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await query(`DELETE FROM catalog_materials WHERE id = $1`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Material not found.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[Catalog] admin delete error:', err.message);
    res.status(500).json({ error: 'Could not delete material.' });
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
    if (!ids.length) return res.status(400).json({ error: 'No materials selected.' });
    const result = await query(`DELETE FROM catalog_materials WHERE id = ANY($1::int[])`, [ids]);
    res.json({ ok: true, count: result.rowCount });
  } catch (err) {
    console.error('[Catalog] bulk delete error:', err.message);
    res.status(500).json({ error: 'Could not delete selected materials.' });
  }
});

router.post('/admin/bulk-status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const ids = parseIds(req.body?.ids);
    const { status } = req.body || {};
    if (!ids.length) return res.status(400).json({ error: 'No materials selected.' });
    if (!['active', 'hidden'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const result = await query(
      `UPDATE catalog_materials SET status = $1, updated_at = NOW() WHERE id = ANY($2::int[])`,
      [status, ids]
    );
    res.json({ ok: true, count: result.rowCount });
  } catch (err) {
    console.error('[Catalog] bulk status error:', err.message);
    res.status(500).json({ error: 'Could not update selected materials.' });
  }
});

// ── POST /api/catalog/admin/upload ── upload a new material photo ──
// Returns the resulting /public-objects/catalog/... path (persistent Object
// Storage — survives redeploys); it's up to the caller to attach it to a
// material via POST/PUT above.
router.post('/admin/upload', requireAuth, requireAdmin, uploadMaterialImage.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
  try {
    const path = await saveUploadedFile(req.file, 'catalog', 'material', ALLOWED_MIME);
    res.json({ ok: true, path });
  } catch (err) {
    console.error('[Catalog] upload error:', err.message);
    res.status(500).json({ error: 'Could not save uploaded image.' });
  }
});

export default router;
