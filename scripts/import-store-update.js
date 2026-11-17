// Import the supplied bilingual catalog update without publishing unconfirmed
// stock/model changes or copying placeholder payment identifiers.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { saveUploadedImage } from '../server/lib/objectStorageUpload.js';

const archive = process.argv[2];
if (!archive) throw new Error('Pass the store update ZIP path.');
const entries = unzipSync(readFileSync(archive));
for (const path of Object.keys(entries)) {
  if (path.startsWith('/') || path.includes('\\') || path.split('/').includes('..')) throw new Error('Unsafe archive path.');
}
if (!entries['sfp-catalog-update.json']) throw new Error('Catalog update is missing.');
const source = JSON.parse(new TextDecoder().decode(entries['sfp-catalog-update.json']));
const revision = createHash('sha256').update(readFileSync(archive)).digest('hex');
const manifest = new URL('../server/data/appliance-product-updates.json', import.meta.url);
const updates = JSON.parse(readFileSync(manifest, 'utf8'));
if (updates.some(update => update.revision === revision)) {
  console.log('This archive has already been imported.');
  process.exit(0);
}
const ids = new Set();
for (const p of source.new_products) {
  if (!p.id || ids.has(p.id) || !p.name_en || !p.name_es || !p.description_en || !p.description_es ||
      !Number.isFinite(p.price) || p.price <= 0 || !p.images?.length) throw new Error(`Invalid product: ${p.id}`);
  ids.add(p.id);
  for (const path of p.images) {
    if (!path.startsWith('/images/products/') || !entries[path.slice(1)]) throw new Error(`Missing photo: ${path}`);
  }
}
const products = [];
for (const p of source.new_products) {
  const images = [];
  for (const path of p.images) {
    const photo = await saveUploadedImage({
      buffer: Buffer.from(entries[path.slice(1)]), mimetype: 'image/jpeg', originalname: path,
    }, 'products', p.id.toLowerCase());
    images.push(photo.path);
  }
  products.push({
    id: p.id, name_en: p.name_en, name_es: p.name_es,
    category: p.category, subcategory: p.subcategory, price: p.price,
    status: p.status, badge_color: p.badge_color,
    tags: p.tags || [], compatible_with: p.compatible_with || [],
    description_en: p.description_en, description_es: p.description_es, images,
  });
}
// The source explicitly requires owner confirmation for KO-SINK. Never infer
// that confirmation from a general request to import the package.
const price_updates = source.price_updates
  .filter(p => p.id !== 'KO-SINK')
  .map(p => ({ id: p.id, new_price: p.new_price }));
updates.push({ revision, products, price_updates });
writeFileSync(manifest, JSON.stringify(updates, null, 2) + '\n');
console.log(JSON.stringify({
  revision, products: products.map(p => ({ id: p.id, price: p.price, photos: p.images.length })),
  price_updates, deferred: ['KO-SINK', ...(source.stock_alerts || []).map(p => p.id), ...(source.not_found_on_kokomo || []).map(p => p.id)],
}, null, 2));
