import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createMemoryUploader, saveUploadedImage } from '../lib/objectStorageUpload.js';
import { listFurniture, getFurniture, validateFurnitureRequest } from '../lib/furnitureCatalog.js';

const router = Router();
const upload = createMemoryUploader({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }, 10);
const handle = fn => async (req, res, next) => {
  try { await fn(req, res); } catch (err) { next(err); }
};

router.get('/', handle(async (req, res) => res.json(await listFurniture(req.query))));
router.post('/requests', handle(async (req, res) => {
  const body = req.body || {};
  const product = typeof body.product_id === 'string' ? await getFurniture(body.product_id) : null;
  const error = validateFurnitureRequest(body, product);
  if (error) return res.status(400).json({ error });
  // Product name and dimensions are server-owned snapshots, never trusted from the browser.
  const result = await query(`
    INSERT INTO furniture_requests
      (product_id,product_name,variant_index,dimensions,quantity,name,email,zip,message,language)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id
  `, [
    product.id, body.language === 'es' && product.name_es ? product.name_es : product.name,
    body.variant_index, product.variants[body.variant_index].medidas, body.quantity,
    body.name.trim(), body.email.trim().toLowerCase(), body.zip.trim(), (body.message || '').trim(), body.language,
  ]);
  res.status(201).json({ success: true, id: result.rows[0].id });
}));

router.use('/admin', requireAuth, requireAdmin);
router.get('/admin/products', handle(async (req, res) => {
  const data = await listFurniture(req.query, true);
  const summary = (await query(`SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE published)::int AS published,COUNT(*) FILTER(WHERE NOT published)::int AS drafts FROM furniture_products`)).rows[0];
  res.json({ ...data, summary });
}));
router.get('/admin/requests', handle(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const status = ['new', 'contacted', 'closed'].includes(req.query.status) ? req.query.status : '';
  const values = status ? [status] : [];
  const where = status ? 'WHERE status=$1' : '';
  const total = Number((await query(`SELECT COUNT(*) AS total FROM furniture_requests ${where}`, values)).rows[0].total);
  const rows = (await query(`SELECT * FROM furniture_requests ${where} ORDER BY created_at DESC LIMIT 30 OFFSET $${values.length + 1}`, [...values, (page - 1) * 30])).rows;
  res.json({ requests: rows, total, page, pages: Math.max(1, Math.ceil(total / 30)) });
}));
router.patch('/admin/requests/:id', handle(async (req, res) => {
  if (!['new', 'contacted', 'closed'].includes(req.body?.status)) return res.status(400).json({ error: 'Invalid status.' });
  const result = await query('UPDATE furniture_requests SET status=$1 WHERE id=$2 RETURNING *', [req.body.status, req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: 'Request not found.' });
  res.json({ request: result.rows[0] });
}));
router.patch('/admin/products/:id', handle(async (req, res) => {
  const existing = await getFurniture(req.params.id, true);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  const body = req.body || {};
  const edits = {};
  for (const key of ['name', 'name_es', 'category', 'description', 'description_es', 'material']) {
    if (body[key] === undefined) continue;
    const max = ['description', 'description_es', 'material'].includes(key) ? 5000 : 200;
    if (typeof body[key] !== 'string' || body[key].length > max || (['name', 'category'].includes(key) && !body[key].trim())) return res.status(400).json({ error: `Invalid ${key}.` });
    edits[key] = body[key].trim();
  }
  for (const key of ['published', 'featured']) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') return res.status(400).json({ error: `Invalid ${key}.` });
    edits[key] = body[key];
  }
  if (edits.published && !existing.images.length) return res.status(400).json({ error: 'Add a photo before publishing.' });
  const entries = Object.entries(edits);
  if (!entries.length) return res.status(400).json({ error: 'No changes supplied.' });
  const sets = entries.map(([key], index) => `${key}=$${index + 1}`);
  const result = await query(`UPDATE furniture_products SET ${sets.join(',')},updated_at=NOW() WHERE id=$${entries.length + 1} RETURNING *`, [...entries.map(([, value]) => value), existing.id]);
  res.json({ product: result.rows[0] });
}));
router.post('/admin/products/:id/images', upload.single('image'), handle(async (req, res) => {
  const product = await getFurniture(req.params.id, true);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  if (!req.file) return res.status(400).json({ error: 'Select a JPG, PNG or WebP image.' });
  if (product.images.length >= 12) return res.status(400).json({ error: 'Maximum 12 photos per product.' });
  const saved = await saveUploadedImage(req.file, 'furniture', 'furniture');
  const result = await query(`UPDATE furniture_products SET images=images || $1::jsonb,updated_at=NOW() WHERE id=$2 RETURNING *`, [JSON.stringify([saved.path]), product.id]);
  res.status(201).json({ product: result.rows[0] });
}));
router.get('/:id', handle(async (req, res) => {
  const product = await getFurniture(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json({ product });
}));
export default router;
