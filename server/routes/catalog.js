import { Router } from 'express';
import { getClient, query } from '../db.js';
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
const PERGOLA_TIERS = ['basic', 'medium', 'luxury'];

function slugify(name, fallback) {
  const base = String(name || '').toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return base || fallback || `material-${Date.now()}`;
}
function normalizePergolaTier(value, fallback = null) {
  if (value === undefined || value === null) return fallback;
  const tier = String(value).trim().toLowerCase();
  if (!tier) return null;
  return PERGOLA_TIERS.includes(tier) ? tier : null;
}

const router = Router();

async function withTransaction(work) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function getPergolaPages(whereClause = '', params = []) {
  const result = await query(`
    SELECT p.id, p.slug, p.title, p.title_es, p.description, p.description_es,
           p.image, p.tier, p.sort_order, p.status, p.created_at, p.updated_at,
           COALESCE(
             json_agg(
               json_build_object(
                 'id', i.id,
                 'image', i.image,
                 'sort_order', i.sort_order,
                 'is_cover', i.is_cover
               )
               ORDER BY i.is_cover DESC, i.sort_order ASC, i.id ASC
             ) FILTER (WHERE i.id IS NOT NULL),
             '[]'::json
           ) AS images
    FROM pergola_catalog_pages p
    LEFT JOIN pergola_catalog_images i ON i.pergola_page_id = p.id
    ${whereClause}
    GROUP BY p.id
    ORDER BY p.sort_order ASC, p.id ASC
  `, params);
  return result.rows;
}

// ── Public: active pergola collection pages and their galleries ─
router.get('/pergolas', async (_req, res) => {
  try {
    res.json({ pages: await getPergolaPages(`WHERE p.status = 'active'`) });
  } catch (err) {
    console.error('[Catalog] get pergola pages error:', err.message);
    res.status(500).json({ error: 'Could not load pergola catalog.' });
  }
});

// ── Admin: pergola collection pages ─────────────────────────
router.get('/admin/pergolas', requireAuth, requireAdmin, async (_req, res) => {
  try {
    res.json({ pages: await getPergolaPages() });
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
    const tier = normalizePergolaTier(req.body?.tier, 'basic');
    if (!tier) return res.status(400).json({ error: 'Tier must be Basic, Medium, or Luxury.' });
    const pageId = await withTransaction(async (client) => {
      const takenResult = await client.query(`SELECT slug FROM pergola_catalog_pages`);
      const taken = new Set(takenResult.rows.map((row) => row.slug));
      let slug = slugify(title, 'pergola');
      let n = 2;
      while (taken.has(slug)) slug = `${slugify(title, 'pergola')}-${n++}`;
      const pageStatus = ['active', 'hidden'].includes(status) ? status : 'active';
      const result = await client.query(`
        INSERT INTO pergola_catalog_pages
          (slug, title, title_es, description, description_es, image, sort_order, status, tier)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
      `, [
        slug, title.trim(), title_es?.trim() || title.trim(),
        description?.trim() || '', description_es?.trim() || description?.trim() || '',
        image.trim(), Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0, pageStatus, tier,
      ]);
      const page = result.rows[0];
      await client.query(`
        INSERT INTO pergola_catalog_images (pergola_page_id, image, sort_order, is_cover)
        VALUES ($1, $2, 0, true)
      `, [page.id, page.image]);
      return page.id;
    });
    res.status(201).json({ ok: true, page: (await getPergolaPages('WHERE p.id = $1', [pageId]))[0] });
  } catch (err) {
    console.error('[Catalog] admin pergola create error:', err.message);
    res.status(500).json({ error: 'Could not create pergola page.' });
  }
});

router.put('/admin/pergolas/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { title, title_es, description, description_es, image, sort_order, status } = req.body || {};
    const pageStatus = ['active', 'hidden'].includes(status) ? status : null;
    const tierProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'tier');
    const tier = normalizePergolaTier(req.body?.tier);
    if (tierProvided && !tier) {
      return res.status(400).json({ error: 'Tier must be Basic, Medium, or Luxury.' });
    }
    const pageId = await withTransaction(async (client) => {
      const result = await client.query(`
        UPDATE pergola_catalog_pages
        SET title=COALESCE($1,title), title_es=COALESCE($2,title_es),
            description=COALESCE($3,description), description_es=COALESCE($4,description_es),
             image=COALESCE($5,image), sort_order=COALESCE($6,sort_order),
             status=COALESCE($7,status), tier=COALESCE($8,tier), updated_at=NOW()
        WHERE id=$9 RETURNING *
      `, [
        title?.trim() || null, title_es?.trim() || null,
        description !== undefined ? String(description).trim() : null,
        description_es !== undefined ? String(description_es).trim() : null,
        image?.trim() || null,
        sort_order !== undefined && sort_order !== '' ? Number(sort_order) : null,
        pageStatus, tier, req.params.id,
      ]);
      if (!result.rowCount) return null;
      const id = result.rows[0].id;
      if (image?.trim()) {
        await client.query(`SELECT id FROM pergola_catalog_images WHERE pergola_page_id = $1 FOR UPDATE`, [id]);
        await client.query(`UPDATE pergola_catalog_images SET is_cover = false WHERE pergola_page_id = $1`, [id]);
        const existingImage = await client.query(`
          SELECT id FROM pergola_catalog_images
          WHERE pergola_page_id = $1 AND image = $2
        `, [id, image.trim()]);
        if (existingImage.rowCount) {
          await client.query(`UPDATE pergola_catalog_images SET is_cover = true WHERE id = $1`, [existingImage.rows[0].id]);
        } else {
          await client.query(`
            INSERT INTO pergola_catalog_images (pergola_page_id, image, sort_order, is_cover)
            VALUES ($1, $2, 0, true)
          `, [id, image.trim()]);
        }
      }
      return id;
    });
    if (!pageId) return res.status(404).json({ error: 'Pergola page not found.' });
    res.json({ ok: true, page: (await getPergolaPages('WHERE p.id = $1', [pageId]))[0] });
  } catch (err) {
    console.error('[Catalog] admin pergola update error:', err.message);
    res.status(500).json({ error: 'Could not update pergola page.' });
  }
});

// Add a gallery photo. Object Storage owns the file; this row only assigns
// the saved URL to the project and is safe to delete later without unlinking it.
router.post('/admin/pergolas/:id/images', requireAuth, requireAdmin, async (req, res) => {
  try {
    const image = String(req.body?.image || '').trim();
    if (!image) return res.status(400).json({ error: 'An image path is required.' });
    const pageId = Number(req.params.id);
    const outcome = await withTransaction(async (client) => {
      const page = await client.query(`SELECT id FROM pergola_catalog_pages WHERE id = $1 FOR UPDATE`, [pageId]);
      if (!page.rowCount) return { error: 'Pergola page not found.', status: 404 };
      const existing = await client.query(`
        SELECT id FROM pergola_catalog_images
        WHERE pergola_page_id = $1 AND image = $2
      `, [pageId, image]);
      if (existing.rowCount) return { error: 'This photo is already in the gallery.', status: 409 };

      const imageCount = await client.query(`SELECT COUNT(*)::int AS count FROM pergola_catalog_images WHERE pergola_page_id = $1`, [pageId]);
      const makeCover = req.body?.is_cover === true || imageCount.rows[0].count === 0;
      if (makeCover) await client.query(`UPDATE pergola_catalog_images SET is_cover = false WHERE pergola_page_id = $1`, [pageId]);
      const inserted = await client.query(`
        INSERT INTO pergola_catalog_images (pergola_page_id, image, sort_order, is_cover)
        VALUES (
          $1, $2,
          COALESCE((SELECT MAX(sort_order) + 1 FROM pergola_catalog_images WHERE pergola_page_id = $1), 0),
          $3
        )
        RETURNING id, image, sort_order, is_cover
      `, [pageId, image, makeCover]);
      if (makeCover) await client.query(`UPDATE pergola_catalog_pages SET image = $1, updated_at = NOW() WHERE id = $2`, [image, pageId]);
      return { image: inserted.rows[0] };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.status(201).json({ ok: true, image: outcome.image });
  } catch (err) {
    console.error('[Catalog] add pergola gallery image error:', err.message);
    res.status(500).json({ error: 'Could not add the gallery photo.' });
  }
});

router.put('/admin/pergolas/:id/images/:imageId/cover', requireAuth, requireAdmin, async (req, res) => {
  try {
    const pageId = Number(req.params.id);
    const imageId = Number(req.params.imageId);
    const updated = await withTransaction(async (client) => {
      await client.query(`SELECT id FROM pergola_catalog_pages WHERE id = $1 FOR UPDATE`, [pageId]);
      const selected = await client.query(`
        SELECT id, image FROM pergola_catalog_images
        WHERE id = $1 AND pergola_page_id = $2 FOR UPDATE
      `, [imageId, pageId]);
      if (!selected.rowCount) return false;
      await client.query(`UPDATE pergola_catalog_images SET is_cover = false WHERE pergola_page_id = $1`, [pageId]);
      await client.query(`UPDATE pergola_catalog_images SET is_cover = true WHERE id = $1`, [imageId]);
      await client.query(`UPDATE pergola_catalog_pages SET image = $1, updated_at = NOW() WHERE id = $2`, [selected.rows[0].image, pageId]);
      return true;
    });
    if (!updated) return res.status(404).json({ error: 'Gallery photo not found.' });
    res.json({ ok: true, page: (await getPergolaPages('WHERE p.id = $1', [pageId]))[0] });
  } catch (err) {
    console.error('[Catalog] set pergola cover error:', err.message);
    res.status(500).json({ error: 'Could not set the cover photo.' });
  }
});

router.put('/admin/pergolas/:id/images/order', requireAuth, requireAdmin, async (req, res) => {
  try {
    const pageId = Number(req.params.id);
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map(Number).filter(Number.isInteger)
      : [];
    if (!ids.length || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'A unique list of gallery photo IDs is required.' });
    }
    const isValidGallery = await withTransaction(async (client) => {
      await client.query(`SELECT id FROM pergola_catalog_pages WHERE id = $1 FOR UPDATE`, [pageId]);
      const gallery = await client.query(`
        SELECT id FROM pergola_catalog_images WHERE pergola_page_id = $1 ORDER BY id FOR UPDATE
      `, [pageId]);
      if (gallery.rows.length !== ids.length || gallery.rows.some((row) => !ids.includes(row.id))) return false;
      for (let index = 0; index < ids.length; index++) {
        await client.query(`UPDATE pergola_catalog_images SET sort_order = $1 WHERE id = $2 AND pergola_page_id = $3`, [index, ids[index], pageId]);
      }
      return true;
    });
    if (!isValidGallery) {
      return res.status(400).json({ error: 'The gallery photo list does not match this pergola.' });
    }
    res.json({ ok: true, page: (await getPergolaPages('WHERE p.id = $1', [pageId]))[0] });
  } catch (err) {
    console.error('[Catalog] reorder pergola gallery error:', err.message);
    res.status(500).json({ error: 'Could not reorder the gallery.' });
  }
});

router.delete('/admin/pergolas/:id/images/:imageId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const pageId = Number(req.params.id);
    const imageId = Number(req.params.imageId);
    const outcome = await withTransaction(async (client) => {
      const page = await client.query(`SELECT id FROM pergola_catalog_pages WHERE id = $1 FOR UPDATE`, [pageId]);
      if (!page.rowCount) return { error: 'Pergola page not found.', status: 404 };
      const gallery = await client.query(`
        SELECT id, image, is_cover FROM pergola_catalog_images
        WHERE pergola_page_id = $1 ORDER BY is_cover DESC, sort_order ASC, id ASC FOR UPDATE
      `, [pageId]);
      const target = gallery.rows.find((image) => image.id === imageId);
      if (!target) return { error: 'Gallery photo not found.', status: 404 };
      if (gallery.rows.length <= 1) return { error: 'A pergola needs at least one photo.', status: 400 };

      await client.query(`DELETE FROM pergola_catalog_images WHERE id = $1 AND pergola_page_id = $2`, [imageId, pageId]);
      if (target.is_cover) {
        const replacement = gallery.rows.find((image) => image.id !== imageId);
        await client.query(`UPDATE pergola_catalog_images SET is_cover = true WHERE id = $1`, [replacement.id]);
        await client.query(`UPDATE pergola_catalog_pages SET image = $1, updated_at = NOW() WHERE id = $2`, [replacement.image, pageId]);
      }
      return { ok: true };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.json({ ok: true, page: (await getPergolaPages('WHERE p.id = $1', [pageId]))[0] });
  } catch (err) {
    console.error('[Catalog] remove pergola gallery image error:', err.message);
    res.status(500).json({ error: 'Could not remove the gallery photo.' });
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
