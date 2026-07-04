// Generates static, crawlable product detail pages for the store catalog.
// Run with: node scripts/generate-product-pages.mjs
// Output: /store/<slug>.html  (one per product row in the `products` table,
// always the English variant — the `?lang=es` variant is server-rendered
// on request from the same product data, see server/index.js's
// /store/:slug route and server/lib/productPage.js's shared renderer.)
//
// Product data lives in Postgres (see server/schema.js), not in
// public/api/catalog.json — that file is only a one-time seed. storeInfo
// (currency, etc.) rarely changes and still lives in the static file.

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { query } from '../server/db.js';
import { renderProductPage, slugFor } from '../server/lib/productPage.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const storeDir = join(root, 'store');
mkdirSync(storeDir, { recursive: true });

const productsResult = await query(`SELECT * FROM products ORDER BY sort_order, id`);
const PRODUCTS = productsResult.rows.map((row) => ({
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
}));

for (const p of PRODUCTS) {
  writeFileSync(join(storeDir, `${slugFor(p.id)}.html`), renderProductPage(p, PRODUCTS, 'en'));
}

console.log(`Generated ${PRODUCTS.length} product detail pages in /store/.`);
