import { readFileSync, existsSync } from 'node:fs';
import { query, getClient } from '../db.js';

// Furniture is inquiry-only and deliberately independent of appliance products.
export const PUBLIC_FURNITURE_FIELDS = 'id,name,name_es,category,description,description_es,material,images,variants,featured,updated_at';

export async function migrateFurniture() {
  await query(`
    CREATE TABLE IF NOT EXISTS furniture_products (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, name_es TEXT NOT NULL DEFAULT '',
      original_name TEXT NOT NULL, category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', description_es TEXT NOT NULL DEFAULT '',
      material TEXT NOT NULL DEFAULT '', images JSONB NOT NULL DEFAULT '[]',
      variants JSONB NOT NULL DEFAULT '[]', published BOOLEAN NOT NULL DEFAULT false,
      featured BOOLEAN NOT NULL DEFAULT false, sort_order INTEGER NOT NULL DEFAULT 0,
      supplier_code TEXT, source_page INTEGER, review_flags JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS furniture_published_category ON furniture_products(published,category);
    CREATE TABLE IF NOT EXISTS furniture_requests (
      id SERIAL PRIMARY KEY, product_id TEXT NOT NULL REFERENCES furniture_products(id),
      product_name TEXT NOT NULL, variant_index INTEGER NOT NULL,
      dimensions TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100),
      name TEXT NOT NULL, email TEXT NOT NULL, zip TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '', language TEXT NOT NULL DEFAULT 'en',
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  const seedPath = new URL('../data/furniture-catalog.json', import.meta.url);
  if (existsSync(seedPath)) await seedFurniture(JSON.parse(readFileSync(seedPath, 'utf8')));
  const correctionsPath = new URL('../data/furniture-catalog-corrections.json', import.meta.url);
  if (existsSync(correctionsPath)) {
    for (const correction of JSON.parse(readFileSync(correctionsPath, 'utf8'))) {
      await applyFurnitureCorrections(correction);
    }
  }
}

const IMPORT_FIELD_TYPES = {
  name: 'text', name_es: 'text', original_name: 'text', category: 'text',
  material: 'text', images: 'jsonb', variants: 'jsonb', published: 'boolean',
  supplier_code: 'text', source_page: 'integer', review_flags: 'jsonb', sort_order: 'integer',
};

export async function applyFurnitureCorrections(correction) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(738219405)');
    await client.query(`CREATE TABLE IF NOT EXISTS furniture_import_corrections (
      revision TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const applied = await client.query('SELECT revision FROM furniture_import_corrections WHERE revision=$1', [correction.revision]);
    if (applied.rows.length) { await client.query('COMMIT'); return false; }
    for (const change of correction.changes) {
      const sets = [];
      const params = [change.id];
      for (const [field, after] of Object.entries(change.after)) {
        const type = IMPORT_FIELD_TYPES[field];
        if (!type || !(field in change.before)) throw new Error('Invalid furniture correction field.');
        const encode = value => type === 'jsonb' ? JSON.stringify(value) : value;
        params.push(encode(change.before[field]), encode(after));
        // Three-way merge: replace the old imported value, not a later admin edit.
        sets.push(`${field}=CASE WHEN ${field} IS NOT DISTINCT FROM $${params.length - 1}::${type} THEN $${params.length}::${type} ELSE ${field} END`);
      }
      if (sets.length) await client.query(`UPDATE furniture_products SET ${sets.join(',')},updated_at=NOW() WHERE id=$1`, params);
    }
    for (const removed of correction.removed) {
      // Remove only unchanged source artifacts. Never delete an administrator's
      // edits or a product with a saved inquiry; request snapshots remain intact.
      await client.query(`DELETE FROM furniture_products p WHERE p.id=$1
        AND to_jsonb(p) @> $2::jsonb
        AND NOT EXISTS(SELECT 1 FROM furniture_requests r WHERE r.product_id=p.id)`,
      [removed.id, JSON.stringify(removed.before)]);
    }
    await client.query('INSERT INTO furniture_import_corrections(revision) VALUES($1)', [correction.revision]);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}

export async function seedFurniture(products) {
  // Never overwrite subsequent administrator edits on restart or re-import.
  const result = await query(`
    INSERT INTO furniture_products
      (id,name,name_es,original_name,category,material,images,variants,published,
       supplier_code,source_page,review_flags,sort_order)
    SELECT id,name,COALESCE(name_es,''),original_name,category,material,images,variants,published,
           supplier_code,source_page,review_flags,sort_order
    FROM jsonb_to_recordset($1::jsonb) AS p(
      id text,name text,name_es text,original_name text,category text,material text,
      images jsonb,variants jsonb,published boolean,supplier_code text,source_page integer,
      review_flags jsonb,sort_order integer)
    ON CONFLICT (id) DO NOTHING
  `, [JSON.stringify(products)]);
  return result.rowCount;
}

export async function listFurniture(input = {}, admin = false) {
  const q = String(input.q || '').trim().slice(0, 150);
  const category = String(input.category || '').slice(0, 100);
  const sort = ['featured', 'name', 'newest'].includes(input.sort) ? input.sort : 'featured';
  const filters = admin ? [] : ['published = true'];
  const params = [];
  if (q) { params.push(`%${q}%`); filters.push(`(name ILIKE $${params.length} OR name_es ILIKE $${params.length} OR id ILIKE $${params.length})`); }
  if (category) { params.push(category); filters.push(`category = $${params.length}`); }
  if (admin && ['published', 'draft'].includes(input.status)) filters.push(`published = ${input.status === 'published'}`);
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const total = Number((await query(`SELECT COUNT(*) AS total FROM furniture_products ${where}`, params)).rows[0].total);
  const pages = Math.max(1, Math.ceil(total / 24));
  const page = Math.min(pages, Math.max(1, Number.parseInt(input.page, 10) || 1));
  const order = sort === 'name' ? 'name ASC,id ASC' : sort === 'newest' ? 'created_at DESC,id ASC' : 'featured DESC,sort_order ASC,id ASC';
  const result = await query(`SELECT ${admin ? '*' : PUBLIC_FURNITURE_FIELDS} FROM furniture_products ${where} ORDER BY ${order} LIMIT 24 OFFSET $${params.length + 1}`, [...params, (page - 1) * 24]);
  const categories = (await query(`SELECT category,COUNT(*)::int AS count FROM furniture_products ${admin ? '' : 'WHERE published = true'} GROUP BY category ORDER BY category`)).rows;
  return { products: result.rows, total, pages, page, categories, query: { q, category, sort } };
}

export async function getFurniture(id, admin = false) {
  return (await query(`SELECT ${admin ? '*' : PUBLIC_FURNITURE_FIELDS} FROM furniture_products WHERE id=$1 ${admin ? '' : 'AND published = true'}`, [id])).rows[0] || null;
}

export function validateFurnitureRequest(body, product) {
  if (!product) return 'This item is not available.';
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 160) return 'Please enter your name.';
  if (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) return 'Please enter a valid email.';
  if (!Number.isInteger(body.variant_index) || body.variant_index < 0 || body.variant_index >= product.variants.length) return 'Please select a valid size.';
  if (!Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > 100) return 'Quantity must be between 1 and 100.';
  if (typeof body.zip !== 'string' || !/^\d{5}(-\d{4})?$/.test(body.zip.trim())) return 'Please enter a valid ZIP code.';
  if (body.message != null && (typeof body.message !== 'string' || body.message.length > 4000)) return 'Message must be under 4,000 characters.';
  if (!['en', 'es'].includes(body.language)) return 'Invalid language.';
  return null;
}
