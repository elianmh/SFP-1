import { existsSync, readFileSync } from 'node:fs';
import { getClient } from '../db.js';

// Explicit catalog corrections run on both existing and newly published
// databases, once only. Subsequent administrator edits remain authoritative.
export async function applyApplianceProductUpdates(updates) {
  if (!updates) {
    const path = new URL('../data/appliance-product-updates.json', import.meta.url);
    if (!existsSync(path)) return [];
    updates = JSON.parse(readFileSync(path, 'utf8'));
  }
  const client = await getClient();
  const applied = [];
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(738219406)');
    await client.query(`CREATE TABLE IF NOT EXISTS appliance_product_updates (
      revision TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    for (const update of updates) {
      if ((await client.query('SELECT revision FROM appliance_product_updates WHERE revision=$1', [update.revision])).rows.length) continue;
      for (const product of update.products) {
        if (!product.id || !Number.isFinite(product.price) || product.price <= 0 || !product.images?.length) throw new Error('Invalid appliance product update.');
        await client.query(`
          INSERT INTO products AS existing
            (id,name_en,name_es,category,subcategory,price,status,cart_action,
             description_en,description_es,images,tags,sort_order)
          VALUES($1,$2,$3,$4,$5,$6,'active','add_to_cart',$7,$8,$9::jsonb,$10,
                 (SELECT COALESCE(MAX(sort_order),0)+1 FROM products))
          ON CONFLICT(id) DO UPDATE SET
            name_en=EXCLUDED.name_en,name_es=EXCLUDED.name_es,
            category=EXCLUDED.category,subcategory=EXCLUDED.subcategory,
            price=EXCLUDED.price,status='active',cart_action='add_to_cart',
            description_en=EXCLUDED.description_en,description_es=EXCLUDED.description_es,
            images=EXCLUDED.images || COALESCE((
              SELECT jsonb_agg(image) FROM jsonb_array_elements(existing.images) AS image
              WHERE NOT EXCLUDED.images @> jsonb_build_array(image)
            ),'[]'::jsonb),
            tags=ARRAY(SELECT DISTINCT unnest(COALESCE(existing.tags,'{}') || EXCLUDED.tags)),
            updated_at=NOW()
        `, [product.id, product.name_en, product.name_es, product.category, product.subcategory,
          product.price, product.description_en, product.description_es,
          JSON.stringify(product.images), product.tags || []]);
      }
      await client.query('INSERT INTO appliance_product_updates(revision) VALUES($1)', [update.revision]);
      applied.push(update.revision);
    }
    await client.query('COMMIT');
    return applied;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}
