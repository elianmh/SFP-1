// Usage: node scripts/import-furniture.js attached_assets/catalog.zip
// Images go to durable App Storage; only the private catalog manifest is committed.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { createHash } from 'node:crypto';
import { ObjectStorageService } from '../server/replit_integrations/object_storage/index.js';

const archive = process.argv[2];
if (!archive) throw new Error('Pass the furniture ZIP path.');
const catalogPath = 'server/data/furniture-catalog.json';
const correctionsPath = 'server/data/furniture-catalog-corrections.json';
const previous = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : [];
const entries = unzipSync(readFileSync(archive));
const files = new Map();
for (const [raw, bytes] of Object.entries(entries)) {
  const path = raw.replaceAll('\\', '/');
  if (path.startsWith('/') || path.split('/').includes('..')) throw new Error('Unsafe archive path');
  files.set(path, bytes);
}
const source = JSON.parse(new TextDecoder().decode(files.get('productos.json')));
const storage = new ObjectStorageService();
const images = new Map();
const photoFiles = [...files].filter(([path]) => /^fotos\/.*\.(jpg|jpeg|png)$/i.test(path));
let done = 0;
let cursor = 0;
async function worker() {
  while (cursor < photoFiles.length) {
    const [path, bytes] = photoFiles[cursor++];
    const hash = createHash('sha256').update(bytes).digest('hex');
    const ext = path.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const url = await storage.uploadPublicBuffer(Buffer.from(bytes), 'furniture', `${hash}.${ext}`, ext === 'png' ? 'image/png' : 'image/jpeg', { ifNotExists: true });
    images.set(path, url);
    if (++done % 100 === 0) console.log(`Uploaded ${done}/${photoFiles.length} photos`);
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
const result = new Map();
for (const [index, p] of source.entries()) {
  let id = p.id;
  const existing = result.get(id);
  // One duplicate is the same table with two sizes; preserve both variants.
  if (existing && existing.original_name === p.nombre_sugerido && existing.category === p.categoria) {
    for (const variant of p.variantes) {
      if (!existing.variants.some(v => v.medidas === variant.medidas)) existing.variants.push(variant);
    }
    continue;
  }
  if (existing) {
    let suffix = 2;
    while (result.has(`${p.id}-${suffix}`)) suffix++;
    id = `${p.id}-${suffix}`;
  }
  const photos = p.fotos.map(path => {
    if (!images.has(path)) throw new Error(`Missing image: ${path}`);
    return images.get(path);
  });
  result.set(id, {
    id, name: p.nombre_sugerido, name_es: '', original_name: p.nombre_sugerido,
    category: p.categoria, material: p.material, images: photos, variants: p.variantes,
    published: p.revisar.length === 0 && photos.length > 0,
    supplier_code: p.codigo_fabrica, source_page: p.pagina_pdf, review_flags: p.revisar,
    sort_order: index,
  });
}
mkdirSync('server/data', { recursive: true });
const changes = [];
const removed = [];
for (const before of previous) {
  const after = result.get(before.id);
  if (!after) { removed.push({ id: before.id, before }); continue; }
  const beforeFields = {};
  const afterFields = {};
  for (const field of Object.keys(after)) {
    // Source-row renumbering after removing a placeholder is not an editorial reorder.
    if (field === 'id' || field === 'sort_order' || JSON.stringify(before[field]) === JSON.stringify(after[field])) continue;
    beforeFields[field] = before[field];
    afterFields[field] = after[field];
  }
  if (Object.keys(afterFields).length) changes.push({ id: before.id, before: beforeFields, after: afterFields });
}
if (changes.length || removed.length) {
  const revision = createHash('sha256').update(JSON.stringify([...result.values()])).digest('hex');
  const corrections = existsSync(correctionsPath) ? JSON.parse(readFileSync(correctionsPath, 'utf8')) : [];
  if (!corrections.some(c => c.revision === revision)) corrections.push({ revision, changes, removed });
  writeFileSync(correctionsPath, JSON.stringify(corrections, null, 2) + '\n');
}
writeFileSync(catalogPath, JSON.stringify([...result.values()], null, 2) + '\n');
console.log(JSON.stringify({ source: source.length, products: result.size, published: [...result.values()].filter(p => p.published).length, drafts: [...result.values()].filter(p => !p.published).length, photos: images.size }));
