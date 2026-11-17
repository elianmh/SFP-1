// Reads the supplied product package; stores photos in durable App Storage and
// creates a versioned data update. Applying the update is handled at app startup.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { saveUploadedImage } from '../server/lib/objectStorageUpload.js';

const archive = process.argv[2];
if (!archive) throw new Error('Pass the product ZIP path.');
const entries = unzipSync(readFileSync(archive));
const files = new Map();
for (const [raw, bytes] of Object.entries(entries)) {
  const path = raw.replaceAll('\\', '/');
  if (path.startsWith('/') || path.split('/').includes('..')) throw new Error('Unsafe archive path.');
  files.set(path, bytes);
}
const sourcePath = [...files.keys()].find(path => path.endsWith('/products.json'));
if (!sourcePath) throw new Error('products.json is missing.');
const root = sourcePath.slice(0, sourcePath.lastIndexOf('/') + 1);
const products = JSON.parse(new TextDecoder().decode(files.get(sourcePath)));
const spanish = {
  'KO-PIZZAOVEN': {
    name: 'Horno de pizza Kokomo de acero inoxidable de 32" a leña',
    subcategory: 'Wood-Fired Ovens',
    description: 'Horno de pizza a leña de acero inoxidable con carrito; puede usarse independiente o empotrado.',
    features: ['Construcción completamente en acero inoxidable', 'Funciona con leña, carbón vegetal y pellets', 'Ladrillos cerámicos de alta temperatura que calientan toda la superficie de cocción', 'Carrito incluido; también puede instalarse empotrado', 'Kit de cuatro accesorios incluido', 'Bandeja para retirar las cenizas', 'Indicador de temperatura integrado', 'Garantía de por vida'],
  },
  'KO-LUX-ICE': {
    name: 'Máquina de hielo Kokomo LUX para exteriores',
    subcategory: 'Ice Makers',
    description: 'Máquina de hielo de acero inoxidable, apta para exteriores y diseñada para su cocina al aire libre.',
    features: ['Apta para exteriores', 'Depósito con capacidad para 20 lb de hielo', 'Pala para hielo incluida', 'Construcción en acero inoxidable'],
  },
  'KO-LUX-FRIDGE': {
    name: 'Refrigerador de exterior Kokomo Professional Luxury de 24"',
    subcategory: 'Refrigeration',
    description: 'Refrigerador de exterior de 24" en acero inoxidable de grado 304 con termostato digital.',
    features: ['Apto para exteriores', 'Acero inoxidable de grado 304', 'Capacidad de 5.5 pies cúbicos', '23.8" de ancho × 23.6" de fondo × 34" de alto', 'Puerta reversible y manija tipo barra', 'Termostato digital con pantalla'],
  },
};
const imported = [];
for (const product of products) {
  const translation = spanish[product.sku];
  if (!translation || product.currency !== 'USD' || !Number.isFinite(product.price) || product.price <= 0) throw new Error(`Unrecognized or invalid product: ${product.sku}`);
  const images = [];
  for (const path of product.images) {
    const bytes = files.get(root + path);
    if (!bytes) throw new Error(`Missing photo: ${path}`);
    const saved = await saveUploadedImage({ buffer: Buffer.from(bytes), mimetype: 'image/jpeg', originalname: path }, 'products', product.sku.toLowerCase());
    images.push(saved.path);
  }
  imported.push({ id: product.sku, name_en: product.name, name_es: translation.name,
    category: product.category, subcategory: translation.subcategory, price: product.price,
    description_en: `${product.short}\n\n${product.features.join(' • ')}`,
    description_es: `${translation.description}\n\n${translation.features.join(' • ')}`,
    images, tags: ['Kokomo'] });
}
if (new Set(imported.map(p => p.id)).size !== imported.length) throw new Error('Duplicate SKU in archive.');
const revision = createHash('sha256').update(JSON.stringify(imported)).digest('hex');
const path = 'server/data/appliance-product-updates.json';
const updates = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
if (!updates.some(update => update.revision === revision)) {
  updates.push({ revision, products: imported });
  writeFileSync(path, JSON.stringify(updates, null, 2) + '\n');
}
console.log(JSON.stringify({ products: imported.map(p => ({ id: p.id, price: p.price, photos: p.images.length })), revision }));
