import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createMemoryUploader, saveUploadedFile, saveUploadedImage, objectStorageService } from '../lib/objectStorageUpload.js';

const router = Router();

// Apply auth to all admin routes
router.use(requireAuth, requireAdmin);

// Detailed health/status — version, env, integration flags. Kept behind
// admin auth since it's only useful for our own debugging, not visitors.
router.get('/health', (_req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.json({
    status:  'ok',
    version: '2.0.0',
    env:     isProd ? 'production' : 'development',
    time:    new Date().toISOString(),
    integrations: {
      notion:         !!(process.env.NOTION_TOKEN && process.env.NOTION_INQUIRIES_DB),
      ghl:            !!(process.env.GHL_WEBHOOK_URL || (process.env.GHL_API_KEY && process.env.GHL_LOCATION_ID)),
      google_reviews: !!(process.env.GOOGLE_CLIENT_ID),
    },
  });
});

// ── Image upload security helpers ─────────────────────────

// MIME → safe extension whitelist (derived from server-verified MIME, not filename)
const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png':  'png',
  'image/webp': 'webp',
  'image/gif':  'gif',
};

// Strip everything except alphanumeric, hyphens, underscores to prevent
// path traversal via a crafted product ID (e.g. "../../etc/passwd").
function sanitizeSlug(raw) {
  return String(raw || 'product')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'product';
}

// Multer setup for product image uploads — buffered in memory, then written
// to the persistent Object Storage bucket (see saveUploadedFile below).
const upload = createMemoryUploader(ALLOWED_MIME, 10);
// Six 10 MB files keeps the request's worst-case in-memory footprint bounded
// to 60 MB while still supporting useful batch uploads.
const uploadMedia = createMemoryUploader(ALLOWED_MIME, 10, 6);

// Video MIME whitelist for site-wide background videos (e.g. the Packages
// page header). Kept separate from ALLOWED_MIME/upload above since videos
// need a much larger size cap than product photos.
const ALLOWED_VIDEO_MIME = { 'video/mp4': 'mp4', 'video/webm': 'webm' };
const uploadVideo = createMemoryUploader(ALLOWED_VIDEO_MIME, 100);

// ── Shared media library ────────────────────────────────────
// The library stores only searchable metadata. Image files are always
// written to persistent Object Storage and can safely be referenced by more
// than one page, so no delete route is exposed here.
router.get('/media', async (req, res) => {
  try {
    const search = String(req.query.q || '').trim().slice(0, 120);
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 120, 200));
    const params = [];
    let where = '';
    if (search) {
      params.push(`%${search}%`);
      where = `WHERE path ILIKE $1 OR original_name ILIKE $1`;
    }
    params.push(limit);
    const result = await query(`
      SELECT id, path, original_name, mime_type, file_size, source, created_at
      FROM media_library
      ${where}
      ORDER BY created_at DESC, id DESC
      LIMIT $${params.length}
    `, params);
    return res.json({ media: result.rows });
  } catch (err) {
    console.error('[Admin] GET /media error:', err.message);
    return res.status(500).json({ error: 'Could not load the media library.' });
  }
});

router.post('/media/upload', (req, res) => {
  uploadMedia.array('images', 6)(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.files?.length) return res.status(400).json({ error: 'Choose at least one image.' });
    try {
      const media = [];
      for (const file of req.files) {
        const optimized = await saveUploadedImage(file, 'media', 'image');
        const inserted = await query(`
          INSERT INTO media_library (path, original_name, mime_type, file_size, source)
          VALUES ($1, $2, $3, $4, 'library')
          ON CONFLICT (path) DO UPDATE SET path = EXCLUDED.path
          RETURNING id, path, original_name, mime_type, file_size, source, created_at
        `, [optimized.path, String(file.originalname || '').slice(0, 255) || null, optimized.mimeType, optimized.fileSize]);
        media.push(inserted.rows[0]);
      }
      return res.status(201).json({ ok: true, media });
    } catch (uploadErr) {
      console.error('[Admin] POST /media/upload error:', uploadErr.message);
      return res.status(500).json({ error: 'Could not save the uploaded images.' });
    }
  });
});

// Product catalog is stored in Postgres (see server/schema.js `products`
// table) — not in public/api/catalog.json. The JSON file is only used as a
// one-time seed on first startup. Writing to it here would not work in
// production, since the running server serves the built `dist/` snapshot
// from the last deploy, not the live source file.
function rowToProduct(row) {
  return {
    id: row.id,
    name_en: row.name_en,
    name_es: row.name_es,
    category: row.category,
    subcategory: row.subcategory,
    price: Number(row.price),
    stripe_id: row.stripe_id,
    status: row.status,
    badge_color: row.badge_color,
    cart_action: row.cart_action,
    tags: row.tags || [],
    compatible_with: row.compatible_with || [],
    description_en: row.description_en,
    description_es: row.description_es,
    images: row.images || [],
    variant: row.variant || null,
  };
}

// ── GET /api/admin/products ───────────────────────────────
router.get('/products', async (_req, res) => {
  try {
    const result = await query(`SELECT * FROM products ORDER BY sort_order, id`);
    const products = result.rows.map(rowToProduct);
    return res.json({ products, total: products.length });
  } catch (err) {
    console.error('[Admin] GET /products error:', err.message);
    return res.status(500).json({ error: 'Failed to read catalog.' });
  }
});

// ── POST /api/admin/products ─── create new product ───────
router.post('/products', async (req, res) => {
  try {
    const {
      id, name_en, name_es, category, subcategory,
      price, stripe_id, status, badge_color, cart_action,
      tags, compatible_with, description_en, description_es, images
    } = req.body;

    if (!id || !name_en || !category || !price) {
      return res.status(400).json({ error: 'id, name_en, category, price are required.' });
    }

    const existing = await query(`SELECT id FROM products WHERE id = $1`, [id]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'Product with this ID already exists.' });
    }

    const cleanTags = Array.isArray(tags) ? tags : (tags ? tags.split(',').map(t => t.trim()) : []);
    const cleanCompat = Array.isArray(compatible_with) ? compatible_with : [];
    const cleanImages = Array.isArray(images) ? images : [];

    const result = await query(
      `INSERT INTO products (
        id, name_en, name_es, category, subcategory, price, stripe_id, status,
        badge_color, cart_action, tags, compatible_with, description_en, description_es, images
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING *`,
      [
        id, name_en, name_es || name_en, category, subcategory || null,
        Number(price), stripe_id || null, status || 'active',
        badge_color || null, cart_action || 'add_to_cart',
        cleanTags, cleanCompat, description_en || '', description_es || description_en || '',
        JSON.stringify(cleanImages),
      ]
    );

    return res.status(201).json({ success: true, product: rowToProduct(result.rows[0]) });
  } catch (err) {
    console.error('[Admin] POST /products error:', err.message);
    return res.status(500).json({ error: 'Failed to create product.' });
  }
});

// ── PUT /api/admin/products/:id ─── update product ────────
router.put('/products/:id', async (req, res) => {
  try {
    const existing = await query(`SELECT * FROM products WHERE id = $1`, [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Product not found.' });

    const updates = { ...req.body };
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.tags && !Array.isArray(updates.tags)) {
      updates.tags = updates.tags.split(',').map(t => t.trim());
    }

    const merged = { ...rowToProduct(existing.rows[0]), ...updates, id: req.params.id };

    const result = await query(
      `UPDATE products SET
        name_en = $1, name_es = $2, category = $3, subcategory = $4, price = $5,
        stripe_id = $6, status = $7, badge_color = $8, cart_action = $9,
        tags = $10, compatible_with = $11, description_en = $12, description_es = $13,
        images = $14, updated_at = NOW()
      WHERE id = $15
      RETURNING *`,
      [
        merged.name_en, merged.name_es, merged.category, merged.subcategory, merged.price,
        merged.stripe_id, merged.status, merged.badge_color, merged.cart_action,
        merged.tags, merged.compatible_with, merged.description_en, merged.description_es,
        JSON.stringify(merged.images || []), req.params.id,
      ]
    );

    return res.json({ success: true, product: rowToProduct(result.rows[0]) });
  } catch (err) {
    console.error('[Admin] PUT /products/:id error:', err.message);
    return res.status(500).json({ error: 'Failed to update product.' });
  }
});

// ── PATCH /api/admin/products/bulk-status ─── bulk status update ──
router.patch('/products/bulk-status', async (req, res) => {
  try {
    const { ids, status } = req.body;
    const allowed = ['active', 'limited_stock', 'new', 'coming_soon'];
    if (!Array.isArray(ids) || !ids.length) {
      return res.status(400).json({ error: 'ids must be a non-empty array.' });
    }
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }
    const result = await query(
      `UPDATE products SET status = $1, updated_at = NOW() WHERE id = ANY($2::varchar[])`,
      [status, ids]
    );
    return res.json({ success: true, updated: result.rowCount });
  } catch (err) {
    console.error('[Admin] PATCH /products/bulk-status error:', err.message);
    return res.status(500).json({ error: 'Failed to bulk update products.' });
  }
});

// ── DELETE /api/admin/products/:id ────────────────────────
router.delete('/products/:id', async (req, res) => {
  try {
    const result = await query(`DELETE FROM products WHERE id = $1`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Product not found.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('[Admin] DELETE /products/:id error:', err.message);
    return res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// ── POST /api/admin/products/:id/images ─── upload image ──
router.post('/products/:id/images', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
  try {
    const slug = sanitizeSlug(req.params.id || `product-${Date.now()}`);
    const { path: imgPath } = await saveUploadedImage(req.file, 'products', slug);
    const result = await query(
      `UPDATE products SET images = images || $1::jsonb, updated_at = NOW() WHERE id = $2 RETURNING id`,
      [JSON.stringify([imgPath]), req.params.id]
    );
    if (!result.rowCount) {
      console.error('[Admin] Image uploaded but product not found:', req.params.id);
    }
    return res.json({ success: true, path: imgPath });
  } catch (err) {
    console.error('[Admin] POST /products/:id/images error:', err.message);
    return res.status(500).json({ error: 'Image saved but catalog update failed.' });
  }
});

// ── DELETE /api/admin/products/:id/images ─── remove image from catalog + object storage
router.delete('/products/:id/images', async (req, res) => {
  const { path: imgPath } = req.body;
  if (!imgPath || typeof imgPath !== 'string') {
    return res.status(400).json({ error: 'path required.' });
  }

  // Reject paths that don't start with the expected prefix to catch obvious misuse early.
  if (!imgPath.startsWith('/public-objects/products/')) {
    return res.status(400).json({ error: 'Invalid image path.' });
  }

  try {
    const existing = await query(`SELECT images FROM products WHERE id = $1`, [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Product not found.' });

    const remaining = (existing.rows[0].images || []).filter(p => p !== imgPath);
    await query(
      `UPDATE products SET images = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(remaining), req.params.id]
    );

    // Delete from Object Storage; ignore "not found" (already gone is fine).
    await objectStorageService.deletePublicObject(imgPath).catch(err => {
      console.error('[Admin] object storage delete error:', err.message);
    });

    return res.json({ success: true });
  } catch (err) {
    console.error('[Admin] DELETE /products/:id/images error:', err.message);
    return res.status(500).json({ error: 'Failed to remove image.' });
  }
});

const PROJECT_STAGES = ['new_lead', 'contacted', 'quote_sent', 'contract_signed', 'in_production', 'installation', 'completed', 'warranty'];

// ── POST /api/admin/clients ── manually create a client ───
router.post('/clients', async (req, res) => {
  const { name, email, phone, notes, zip_code } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required.' });
  try {
    const existing = await query(`SELECT id FROM contacts WHERE email = $1`, [email.trim().toLowerCase()]);
    if (existing.rows.length) return res.status(409).json({ error: 'A contact with this email already exists.' });

    const result = await query(
      `INSERT INTO contacts (name, email, phone, zip_code, notes, source, pipeline_stage, project_stage, last_activity_at)
       VALUES ($1, $2, $3, $4, $5, 'manual', 'client', 'new_lead', NOW())
       RETURNING *`,
      [name.trim(), email.trim().toLowerCase(), phone?.trim() || null, zip_code?.trim() || null, notes?.trim() || null]
    );
    const client = result.rows[0];
    await query(
      `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'note_added', $2)`,
      [client.id, JSON.stringify({ note: 'Client created manually by admin.' })]
    );
    return res.status(201).json({ success: true, client });
  } catch (err) {
    console.error('[Admin] POST /clients error:', err.message);
    return res.status(500).json({ error: 'Failed to create client.' });
  }
});

// ── POST /api/admin/clients/:id/create-login ── portal login ──
router.post('/clients/:id/create-login', async (req, res) => {
  try {
    const c = await query(`SELECT * FROM contacts WHERE id = $1`, [req.params.id]);
    if (!c.rows.length) return res.status(404).json({ error: 'Client not found.' });
    const contact = c.rows[0];

    const existingUser = await query(`SELECT id FROM users WHERE contact_id = $1 OR email = $2`, [contact.id, contact.email]);
    if (existingUser.rows.length) return res.status(409).json({ error: 'This client already has a portal login.' });

    const bcrypt = (await import('bcrypt')).default;
    const crypto = (await import('crypto')).default;
    const tempPassword = crypto.randomBytes(6).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) + 'A1!';
    const hash = await bcrypt.hash(tempPassword, 12);

    const userResult = await query(
      `INSERT INTO users (email, name, password_hash, role, contact_id, email_verified) VALUES ($1, $2, $3, 'client', $4, true) RETURNING id, email, name, role, contact_id`,
      [contact.email, contact.name || contact.email, hash, contact.id]
    );

    await query(
      `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'portal_login_created', $2)`,
      [contact.id, JSON.stringify({ email: contact.email })]
    );
    await query(`UPDATE contacts SET last_activity_at = NOW() WHERE id = $1`, [contact.id]);

    return res.status(201).json({ success: true, user: userResult.rows[0], temp_password: tempPassword });
  } catch (err) {
    console.error('[Admin] POST /clients/:id/create-login error:', err.message);
    return res.status(500).json({ error: 'Failed to create portal login.' });
  }
});

// ── POST /api/admin/clients/:id/events ── log a call/email/note ──
router.post('/clients/:id/events', async (req, res) => {
  const { event_type, note } = req.body;
  const allowed = ['call_logged', 'email_sent', 'note_added'];
  if (!allowed.includes(event_type)) return res.status(400).json({ error: 'Invalid event type.' });
  if (!note || !note.trim()) return res.status(400).json({ error: 'A note/description is required.' });
  try {
    const c = await query(`SELECT id FROM contacts WHERE id = $1`, [req.params.id]);
    if (!c.rows.length) return res.status(404).json({ error: 'Client not found.' });

    const result = await query(
      `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, $2, $3) RETURNING *`,
      [req.params.id, event_type, JSON.stringify({ note: note.trim() })]
    );
    await query(`UPDATE contacts SET last_activity_at = NOW() WHERE id = $1`, [req.params.id]);
    return res.status(201).json({ success: true, event: result.rows[0] });
  } catch (err) {
    console.error('[Admin] POST /clients/:id/events error:', err.message);
    return res.status(500).json({ error: 'Failed to log activity.' });
  }
});

// ── PATCH /api/admin/clients/:id/events/:eventId ── edit a logged activity ──
const EDITABLE_EVENT_TYPES = ['call_logged', 'email_sent', 'note_added'];
router.patch('/clients/:id/events/:eventId', async (req, res) => {
  const { note } = req.body;
  if (!note || !note.trim()) return res.status(400).json({ error: 'A note/description is required.' });
  try {
    const evt = await query(
      `SELECT * FROM contact_events WHERE id = $1 AND contact_id = $2`,
      [req.params.eventId, req.params.id]
    );
    if (!evt.rows.length) return res.status(404).json({ error: 'Activity entry not found.' });
    if (!EDITABLE_EVENT_TYPES.includes(evt.rows[0].event_type)) {
      return res.status(400).json({ error: 'This type of activity entry cannot be edited.' });
    }
    const result = await query(
      `UPDATE contact_events SET event_data = jsonb_set(event_data, '{note}', to_jsonb($1::text)) WHERE id = $2 RETURNING *`,
      [note.trim(), req.params.eventId]
    );
    return res.json({ success: true, event: result.rows[0] });
  } catch (err) {
    console.error('[Admin] PATCH /clients/:id/events/:eventId error:', err.message);
    return res.status(500).json({ error: 'Failed to update activity entry.' });
  }
});

// ── DELETE /api/admin/clients/:id/events/:eventId ── remove a logged activity ──
router.delete('/clients/:id/events/:eventId', async (req, res) => {
  try {
    const result = await query(
      `DELETE FROM contact_events WHERE id = $1 AND contact_id = $2 RETURNING id`,
      [req.params.eventId, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Activity entry not found.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('[Admin] DELETE /clients/:id/events/:eventId error:', err.message);
    return res.status(500).json({ error: 'Failed to delete activity entry.' });
  }
});

// ── GET /api/admin/clients ────────────────────────────────
router.get('/clients', async (req, res) => {
  const { stage, exclude_stage, limit = 100, offset = 0, search } = req.query;
  try {
    const conditions = [];
    const params = [];
    if (stage)  { conditions.push(`pipeline_stage = $${params.length+1}`); params.push(stage); }
    if (exclude_stage) { conditions.push(`(pipeline_stage IS DISTINCT FROM $${params.length+1})`); params.push(exclude_stage); }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Number(limit), Number(offset));
    const result = await query(
      `SELECT id, email, name, phone, pipeline_stage, lead_score,
              total_inquiries, total_orders, ltv, last_activity_at, source, created_at, tags
       FROM contacts ${where}
       ORDER BY last_activity_at DESC NULLS LAST
       LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    const count = await query(`SELECT COUNT(*) FROM contacts ${where}`, params.slice(0, -2));
    return res.json({ clients: result.rows, total: Number(count.rows[0].count) });
  } catch (err) {
    console.error('[Admin] GET /clients error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch clients.' });
  }
});

// ── GET /api/admin/clients/:id ── client detail ────────────
router.get('/clients/:id', async (req, res) => {
  try {
    const c = await query(`SELECT * FROM contacts WHERE id = $1`, [req.params.id]);
    if (!c.rows.length) return res.status(404).json({ error: 'Client not found.' });
    const inqs = await query(`SELECT * FROM inquiries WHERE contact_id = $1 ORDER BY created_at DESC`, [req.params.id]);
    const ords = await query(`SELECT * FROM orders WHERE contact_id = $1 ORDER BY created_at DESC`, [req.params.id]);
    const evts = await query(`SELECT * FROM contact_events WHERE contact_id = $1 ORDER BY created_at DESC LIMIT 50`, [req.params.id]);
    const docs = await query(`SELECT * FROM documents WHERE contact_id = $1 ORDER BY uploaded_at DESC`, [req.params.id]);
    const loginRes = await query(`SELECT id, email, created_at FROM users WHERE contact_id = $1 OR email = $2`, [req.params.id, c.rows[0].email]);
    return res.json({
      client: c.rows[0], inquiries: inqs.rows, orders: ords.rows, events: evts.rows,
      documents: docs.rows, portal_user: loginRes.rows[0] || null, project_stages: PROJECT_STAGES,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch client.' });
  }
});

// ── PATCH /api/admin/clients/:id ── update client notes/tags/stage/name
const PIPELINE_STAGES = ['lead', 'prospect', 'proposal_sent', 'client', 'vip_client', 'inactive', 'not_interested'];
router.patch('/clients/:id', async (req, res) => {
  const { notes, tags, pipeline_stage, project_stage, name, phone, not_interested_reason, project_cost, estimated_profit } = req.body;
  if (project_stage !== undefined && !PROJECT_STAGES.includes(project_stage)) {
    return res.status(400).json({ error: 'Invalid project stage.' });
  }
  if (pipeline_stage !== undefined && !PIPELINE_STAGES.includes(pipeline_stage)) {
    return res.status(400).json({ error: 'Invalid pipeline stage.' });
  }
  if (pipeline_stage === 'not_interested' && (!not_interested_reason || !not_interested_reason.trim())) {
    return res.status(400).json({ error: 'A reason is required to mark a client as not interested.' });
  }
  if (name !== undefined && !name.trim()) {
    return res.status(400).json({ error: 'Name cannot be empty.' });
  }
  try {
    const sets = [];
    const params = [];
    if (notes !== undefined) { params.push(notes); sets.push(`notes = $${params.length}`); }
    if (tags  !== undefined) { params.push(tags);  sets.push(`tags  = $${params.length}`); }
    if (name  !== undefined) { params.push(name.trim()); sets.push(`name = $${params.length}`); }
    if (phone !== undefined) { params.push(phone.trim() || null); sets.push(`phone = $${params.length}`); }
    if (pipeline_stage !== undefined) { params.push(pipeline_stage); sets.push(`pipeline_stage = $${params.length}`); }
    if (project_stage  !== undefined) { params.push(project_stage);  sets.push(`project_stage = $${params.length}`); }
    if (project_cost !== undefined) { params.push(project_cost === null || project_cost === '' ? null : Number(project_cost)); sets.push(`project_cost = $${params.length}`); }
    if (estimated_profit !== undefined) { params.push(estimated_profit === null || estimated_profit === '' ? null : Number(estimated_profit)); sets.push(`estimated_profit = $${params.length}`); }
    if (pipeline_stage === 'not_interested') {
      params.push(not_interested_reason.trim()); sets.push(`not_interested_reason = $${params.length}`);
    } else if (pipeline_stage !== undefined) {
      sets.push(`not_interested_reason = NULL`);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update.' });
    sets.push(`last_activity_at = NOW()`);
    params.push(req.params.id);
    const result = await query(`UPDATE contacts SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`, params);
    if (!result.rows.length) return res.status(404).json({ error: 'Client not found.' });
    if (project_stage !== undefined) {
      await query(
        `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'project_stage_changed', $2)`,
        [req.params.id, JSON.stringify({ project_stage })]
      );
    }
    if (name !== undefined) {
      await query(
        `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'note_added', $2)`,
        [req.params.id, JSON.stringify({ note: `Name updated to "${name.trim()}"` })]
      );
    }
    if (pipeline_stage === 'not_interested') {
      await query(
        `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'marked_not_interested', $2)`,
        [req.params.id, JSON.stringify({ reason: not_interested_reason.trim() })]
      );
    } else if (pipeline_stage !== undefined) {
      await query(
        `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'stage_changed', $2)`,
        [req.params.id, JSON.stringify({ pipeline_stage })]
      );
    }
    return res.json({ success: true, client: result.rows[0] });
  } catch (err) {
    console.error('[Admin] PATCH /clients/:id error:', err.message);
    return res.status(500).json({ error: 'Failed to update client.' });
  }
});

// ── Documents upload (contract / warranty / invoice / other) ──
// Buffered in memory, then written to the persistent Object Storage bucket
// (see server/lib/objectStorageUpload.js) — same reasoning as product/
// catalog/portfolio images: the container disk does not survive redeploys.
const ALLOWED_DOC_MIME = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};
const uploadDoc = createMemoryUploader(ALLOWED_DOC_MIME, 15);

// ── POST /api/admin/clients/:id/documents ── upload a document ──
router.post('/clients/:id/documents', (req, res) => {
  uploadDoc.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
    const { name, type } = req.body;
    const allowedTypes = ['contract', 'warranty', 'invoice', 'other'];
    const docType = allowedTypes.includes(type) ? type : 'other';
    try {
      const c = await query(`SELECT id FROM contacts WHERE id = $1`, [req.params.id]);
      if (!c.rows.length) return res.status(404).json({ error: 'Client not found.' });
      const filePath = await saveUploadedFile(req.file, 'documents', `contact-${sanitizeSlug(req.params.id)}`, ALLOWED_DOC_MIME);
      const result = await query(
        `INSERT INTO documents (contact_id, name, type, file_path) VALUES ($1, $2, $3, $4) RETURNING *`,
        [req.params.id, (name && name.trim()) || req.file.originalname, docType, filePath]
      );
      await query(
        `INSERT INTO contact_events (contact_id, event_type, event_data) VALUES ($1, 'document_added', $2)`,
        [req.params.id, JSON.stringify({ name: result.rows[0].name, type: docType })]
      );
      await query(`UPDATE contacts SET last_activity_at = NOW() WHERE id = $1`, [req.params.id]);
      return res.status(201).json({ success: true, document: result.rows[0] });
    } catch (e) {
      console.error('[Admin] POST /clients/:id/documents error:', e.message);
      return res.status(500).json({ error: 'Failed to save document.' });
    }
  });
});

// ── DELETE /api/admin/documents/:id ────────────────────────
router.delete('/documents/:id', async (req, res) => {
  try {
    const d = await query(`SELECT * FROM documents WHERE id = $1`, [req.params.id]);
    if (!d.rows.length) return res.status(404).json({ error: 'Document not found.' });
    const doc = d.rows[0];
    await query(`DELETE FROM documents WHERE id = $1`, [req.params.id]);
    if (typeof doc.file_path === 'string' && doc.file_path.startsWith('/public-objects/')) {
      await objectStorageService.deletePublicObject(doc.file_path).catch(err => {
        console.error('[Admin] object storage delete error:', err.message);
      });
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete document.' });
  }
});

// ── GET /api/admin/orders ─────────────────────────────────
router.get('/orders', async (req, res) => {
  const { status, limit = 50, offset = 0 } = req.query;
  try {
    const conditions = [];
    const params = [];
    if (status) { conditions.push(`status = $${params.length+1}`); params.push(status); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Number(limit), Number(offset));
    const result = await query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    const count = await query(`SELECT COUNT(*) FROM orders ${where}`, params.slice(0, -2));
    return res.json({ orders: result.rows, total: Number(count.rows[0].count) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// ── PATCH /api/admin/orders/:id/status ───────────────────
router.patch('/orders/:id/status', async (req, res) => {
  const { status } = req.body;
  const allowed = ['pending','pending_payment','confirmed','processing','shipped','delivered','cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  try {
    const r = await query(`UPDATE orders SET status=$1 WHERE id=$2 RETURNING *`, [status, req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ success: true, order: r.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update order.' });
  }
});

// ── GET /api/admin/analytics ──────────────────────────────
const PERIOD_INTERVALS = { day: '1 day', week: '7 days', month: '30 days', year: '365 days' };
const CLOSED_STAGES = ['client', 'vip_client'];

router.get('/analytics', async (req, res) => {
  const period = PERIOD_INTERVALS[req.query.period] ? req.query.period : 'all';
  const interval = PERIOD_INTERVALS[period] || null;
  const periodClause = interval ? `WHERE created_at > NOW() - INTERVAL '${interval}'` : '';
  try {
    const [views, inqMonth, inqTotal, ordMonth, ordTotal, rev, pipeline, topPages,
           periodViews, periodInquiries, periodOrders, periodRevenue, periodContacts] = await Promise.all([
      query(`SELECT COUNT(*) FROM page_views`),
      query(`SELECT COUNT(*) FROM inquiries WHERE created_at > NOW() - INTERVAL '30 days'`),
      query(`SELECT COUNT(*) FROM inquiries`),
      query(`SELECT COUNT(*) FROM orders WHERE created_at > NOW() - INTERVAL '30 days'`),
      query(`SELECT COUNT(*) FROM orders`),
      query(`SELECT COALESCE(SUM(total),0) AS revenue FROM orders WHERE status IN ('confirmed','processing','shipped','delivered')`),
      query(`SELECT pipeline_stage, COUNT(*) AS count FROM contacts GROUP BY pipeline_stage ORDER BY count DESC`),
      query(`SELECT path, COUNT(*) AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 10`),
      query(`SELECT COUNT(*) FROM page_views ${periodClause}`),
      query(`SELECT COUNT(*) FROM inquiries ${periodClause}`),
      query(`SELECT COUNT(*) FROM orders ${periodClause}`),
      query(`SELECT COALESCE(SUM(total),0) AS revenue FROM orders ${interval ? `WHERE created_at > NOW() - INTERVAL '${interval}' AND` : 'WHERE'} status IN ('confirmed','processing','shipped','delivered')`),
      query(`SELECT pipeline_stage, COUNT(*) AS count FROM contacts ${periodClause} GROUP BY pipeline_stage`),
    ]);

    let contacted = 0, failed = 0, closed = 0;
    periodContacts.rows.forEach(r => {
      const n = Number(r.count);
      contacted += n;
      if (r.pipeline_stage === 'not_interested') failed += n;
      else if (CLOSED_STAGES.includes(r.pipeline_stage)) closed += n;
    });
    const active = contacted - failed - closed;

    return res.json({
      page_views:       Number(views.rows[0].count),
      inquiries_month:  Number(inqMonth.rows[0].count),
      inquiries_total:  Number(inqTotal.rows[0].count),
      orders_month:     Number(ordMonth.rows[0].count),
      orders_total:     Number(ordTotal.rows[0].count),
      revenue:          Number(rev.rows[0].revenue),
      pipeline:         pipeline.rows,
      top_pages:        topPages.rows,
      period,
      period_stats: {
        page_views: Number(periodViews.rows[0].count),
        inquiries:  Number(periodInquiries.rows[0].count),
        orders:     Number(periodOrders.rows[0].count),
        revenue:    Number(periodRevenue.rows[0].revenue),
      },
      funnel: { contacted, failed, active, closed },
    });
  } catch (err) {
    console.error('[Admin] GET /analytics error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

// ── Expenses ledger (advertising / agency / subscriptions / payments) ──
const EXPENSE_CATEGORIES = ['advertising', 'agency', 'subscriptions', 'payments', 'other'];

router.get('/expenses', async (req, res) => {
  const { category, from, to, limit = 200, offset = 0 } = req.query;
  try {
    const conditions = [];
    const params = [];
    if (category) { conditions.push(`category = $${params.length+1}`); params.push(category); }
    if (from) { conditions.push(`expense_date >= $${params.length+1}`); params.push(from); }
    if (to)   { conditions.push(`expense_date <= $${params.length+1}`); params.push(to); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Number(limit), Number(offset));
    const result = await query(
      `SELECT * FROM expenses ${where} ORDER BY expense_date DESC, id DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    const total = await query(`SELECT COALESCE(SUM(amount),0) AS total FROM expenses ${where}`, params.slice(0, -2));
    return res.json({ expenses: result.rows, total: Number(total.rows[0].total) });
  } catch (err) {
    console.error('[Admin] GET /expenses error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch expenses.' });
  }
});

router.post('/expenses', async (req, res) => {
  const { category, description, amount, expense_date } = req.body;
  const cat = EXPENSE_CATEGORIES.includes(category) ? category : 'other';
  const amt = Number(amount);
  if (!amt || amt <= 0) return res.status(400).json({ error: 'A positive amount is required.' });
  try {
    const result = await query(
      `INSERT INTO expenses (category, description, amount, expense_date)
       VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE)) RETURNING *`,
      [cat, (description || '').trim() || null, amt, expense_date || null]
    );
    return res.status(201).json({ success: true, expense: result.rows[0] });
  } catch (err) {
    console.error('[Admin] POST /expenses error:', err.message);
    return res.status(500).json({ error: 'Failed to create expense.' });
  }
});

router.delete('/expenses/:id', async (req, res) => {
  try {
    const result = await query(`DELETE FROM expenses WHERE id = $1 RETURNING id`, [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Expense not found.' });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete expense.' });
  }
});

// ── GET /api/admin/finance/summary ── revenue vs spend + rough CAC ──
router.get('/finance/summary', async (req, res) => {
  try {
    const [revenue, byCategory, totalExpenses, newClients30d, contractTotals] = await Promise.all([
      query(`SELECT COALESCE(SUM(total),0) AS revenue FROM orders WHERE status IN ('confirmed','processing','shipped','delivered')`),
      query(`SELECT category, COALESCE(SUM(amount),0) AS total FROM expenses GROUP BY category`),
      query(`SELECT COALESCE(SUM(amount),0) AS total FROM expenses`),
      query(`SELECT COUNT(*) FROM contacts WHERE pipeline_stage IN ('client','vip_client') AND last_activity_at > NOW() - INTERVAL '30 days'`),
      query(`SELECT COALESCE(SUM(project_cost),0) AS investment, COALESCE(SUM(estimated_profit),0) AS est_profit FROM contacts`),
    ]);
    const categoryTotals = { advertising: 0, agency: 0, subscriptions: 0, payments: 0, other: 0 };
    byCategory.rows.forEach(r => { categoryTotals[r.category] = Number(r.total); });
    const rev = Number(revenue.rows[0].revenue);
    const totalExp = Number(totalExpenses.rows[0].total);
    const clients30d = Number(newClients30d.rows[0].count);
    const adSpend = categoryTotals.advertising;
    const totalInvestment    = Number(contractTotals.rows[0].investment);
    const totalEstimatedProfit = Number(contractTotals.rows[0].est_profit);
    return res.json({
      revenue: rev,
      total_expenses: totalExp,
      net_profit: rev - totalExp,
      by_category: categoryTotals,
      estimated_cac: clients30d > 0 ? Math.round((adSpend / clients30d) * 100) / 100 : null,
      new_clients_30d: clients30d,
      total_investment: totalInvestment,
      total_estimated_profit: totalEstimatedProfit,
    });
  } catch (err) {
    console.error('[Admin] GET /finance/summary error:', err.message);
    return res.status(500).json({ error: 'Failed to compute finance summary.' });
  }
});

// ── GET /api/admin/users ─── list portal users ────────────
router.get('/users', async (req, res) => {
  try {
    const result = await query(`SELECT id, email, name, role, google_id, created_at FROM users ORDER BY created_at DESC`);
    return res.json({ users: result.rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// ── PATCH /api/admin/users/:id/google ── set or clear google_id
router.patch('/users/:id/google', async (req, res) => {
  const { google_id } = req.body;
  const newGoogleId = google_id && typeof google_id === 'string' ? google_id.trim() : null;

  try {
    // If setting a non-null value, ensure it's not already used by another user
    if (newGoogleId) {
      const conflict = await query(
        `SELECT id FROM users WHERE google_id = $1 AND id != $2`,
        [newGoogleId, req.params.id]
      );
      if (conflict.rows.length) {
        return res.status(409).json({ error: 'That Google ID is already linked to another account.' });
      }
    }

    // Clearing google_id sets google_login_disabled=true so the email-fallback
    // auto-link in the Google OAuth callback cannot immediately re-link the user.
    // Setting a google_id clears the disable flag (admin is explicitly enabling Google login).
    const result = await query(
      `UPDATE users
          SET google_id = $1, google_login_disabled = $2
        WHERE id = $3
        RETURNING id, email, name, role, google_id, google_login_disabled`,
      [newGoogleId, newGoogleId === null, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'User not found.' });
    return res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error('[Admin] PATCH /users/:id/google error:', err.message);
    return res.status(500).json({ error: 'Failed to update Google link.' });
  }
});

// ── DELETE /api/admin/users/:id ───────────────────────────
router.delete('/users/:id', async (req, res) => {
  if (Number(req.params.id) === req.user.user_id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }
  try {
    await query(`DELETE FROM sessions WHERE user_id = $1`, [req.params.id]);
    await query(`DELETE FROM users WHERE id = $1`, [req.params.id]);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// ── POST /api/admin/users/create ── admin creates a new user (any role)
router.post('/users/create', async (req, res) => {
  const { email, name, password, role = 'client' } = req.body;
  if (!email || !name || !password) return res.status(400).json({ error: 'email, name, and password required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const targetRole = ['admin', 'client'].includes(role) ? role : 'client';

  try {
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email.trim().toLowerCase()]);
    if (existing.rows.length) return res.status(409).json({ error: 'Email already registered.' });

    const bcrypt = (await import('bcrypt')).default;
    const hash   = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (email, name, password_hash, role, email_verified) VALUES ($1, $2, $3, $4, true) RETURNING id, email, name, role`,
      [email.trim().toLowerCase(), name.trim(), hash, targetRole]
    );
    return res.status(201).json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error('[Admin] POST /users/create error:', err.message);
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

// ── POST /api/admin/settings/upload-image ── generic site image ──
// Used by the Appearance tab (package card backgrounds, etc). Returns the
// persistent Object Storage URL; caller then saves it into site_settings
// via PUT /settings/:key.
router.post('/settings/upload-image', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
  try {
    const { path: imgPath } = await saveUploadedImage(req.file, 'site', 'bg');
    return res.json({ success: true, path: imgPath });
  } catch (err) {
    console.error('[Admin] POST /settings/upload-image error:', err.message);
    return res.status(500).json({ error: 'Failed to upload image.' });
  }
});

// ── POST /api/admin/settings/upload-video ── generic site video ──
router.post('/settings/upload-video', (req, res) => {
  uploadVideo.single('video')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No video uploaded.' });
    try {
      const vidPath = await saveUploadedFile(req.file, 'site', 'bg-video', ALLOWED_VIDEO_MIME);
      return res.json({ success: true, path: vidPath });
    } catch (e) {
      console.error('[Admin] POST /settings/upload-video error:', e.message);
      return res.status(500).json({ error: 'Failed to upload video.' });
    }
  });
});

// ── GET /api/admin/settings ── read all site settings ─────
router.get('/settings', async (_req, res) => {
  try {
    const result = await query(`SELECT key, value FROM site_settings`);
    const settings = {};
    result.rows.forEach(row => { settings[row.key] = row.value; });
    return res.json({ settings });
  } catch (err) {
    console.error('[Admin] GET /settings error:', err.message);
    return res.status(500).json({ error: 'Failed to load settings.' });
  }
});

// ── PUT /api/admin/settings/:key ── upsert one setting ─────
router.put('/settings/:key', async (req, res) => {
  const { key } = req.params;
  const value = req.body?.value ?? {};
  if (!/^[a-z0-9_]{1,100}$/.test(key)) {
    return res.status(400).json({ error: 'Invalid settings key.' });
  }
  try {
    const result = await query(
      `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()
       RETURNING key, value`,
      [key, JSON.stringify(value)]
    );
    return res.json({ success: true, setting: result.rows[0] });
  } catch (err) {
    console.error('[Admin] PUT /settings/:key error:', err.message);
    return res.status(500).json({ error: 'Failed to update setting.' });
  }
});

export default router;
