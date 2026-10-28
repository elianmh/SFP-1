import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateFurnitureRequest, PUBLIC_FURNITURE_FIELDS } from '../server/lib/furnitureCatalog.js';
import { renderFurnitureCatalog, renderFurnitureDetail } from '../server/lib/furniturePage.js';

const seed = JSON.parse(readFileSync(new URL('../server/data/furniture-catalog.json', import.meta.url), 'utf8'));
const product = { id: 'TEST-CHAIR', name: 'Teak Chair', name_es: 'Silla de teca', category: 'Lounge Chairs', description: '<script>alert(1)</script>', material: 'Teak', images: ['/public-objects/furniture/test.jpg'], variants: [{ medidas: '31½"W × 25"D' }, { medidas: '40"W × 28"D' }], featured: false };
const request = { product_id: product.id, name: 'Test Customer', email: 'test@example.com', zip: '33018', message: '', quantity: 2, variant_index: 1, language: 'es' };

test('furniture import preserves all rows, variants and review drafts without duplicate keys', () => {
  assert.equal(seed.length, 961);
  assert.equal(new Set(seed.map(p => p.id)).size, seed.length);
  assert.equal(seed.filter(p => p.published).length, 886);
  assert.equal(seed.filter(p => !p.published).length, 75);
  assert.equal(seed.reduce((count, p) => count + p.variants.length, 0), 1033);
  assert.equal(seed.find(p => p.id === 'SGE-18266W-P125').variants.length, 1);
  assert.equal(seed.find(p => p.id === 'SGE-18266W-P125-2').variants.length, 1);
  assert.ok(seed.find(p => p.id === 'SGA-21925B-P126-2'));
  assert.ok(!seed.some(p => ['QuotationSheet', 'THEEND'].includes(p.id)));
  assert.ok(seed.every(p => !p.review_flags.length || !p.published));
  assert.ok(seed.filter(p => p.published).every(p => p.images.length));
  assert.ok(seed.every(p => p.images.every(path => path.startsWith('/public-objects/furniture/'))));
});

test('public furniture contract excludes price and private supplier metadata', () => {
  assert.doesNotMatch(PUBLIC_FURNITURE_FIELDS, /price|supplier|source_page|review_flags|original_name/);
  const html = renderFurnitureDetail(product);
  assert.match(html, /Contact Us to Order/);
  assert.match(html, /confirm pricing and availability/);
  assert.match(html, /data-furniture-add=/);
  assert.doesNotMatch(html, /add_to_cart|name="phone"/i);
  assert.match(html, /name="variant_index"/);
  assert.match(html, /31½&quot;W × 25&quot;D/);
  assert.match(html, /&lt;script&gt;alert/);
  assert.doesNotMatch(html, /<script>alert/);
});

test('requests validate actual size, quantity, contact fields and published existence', () => {
  assert.equal(validateFurnitureRequest(request, product), null);
  assert.equal(validateFurnitureRequest(request, null), 'This item is not available.');
  for (const patch of [{ variant_index: -1 }, { variant_index: 2 }, { variant_index: '1' }, { quantity: 0 }, { quantity: 101 }, { quantity: 1.5 }, { name: '' }, { email: 'bad' }, { zip: 'XX' }, { language: 'xx' }, { message: 'a'.repeat(4001) }]) {
    assert.ok(validateFurnitureRequest({ ...request, ...patch }, product), JSON.stringify(patch));
  }
});

test('catalog is crawlable, bilingual and preserves filter/pagination language state', () => {
  const html = renderFurnitureCatalog({ products: [product], total: 30, page: 1, pages: 2, categories: [{ category: 'Lounge Chairs', count: 30 }], query: { q: 'teak', category: 'Lounge Chairs', sort: 'name' } }, 'es');
  assert.match(html, /<html lang="es">/);
  assert.match(html, /Sillones de exterior/);
  assert.match(html, /Silla de teca/);
  assert.match(html, /\/furniture\/TEST-CHAIR\?lang=es/);
  assert.match(html, /sort=name&amp;page=2&amp;lang=es/);
  assert.match(html, /href="\/store.html\?lang=es"/);
  assert.match(html, /hreflang="en"/);
});
