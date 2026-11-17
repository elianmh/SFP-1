import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderProductPage } from '../server/lib/productPage.js';

const updates = JSON.parse(readFileSync(new URL('../server/data/appliance-product-updates.json', import.meta.url), 'utf8'));
const products = updates.at(-1).products;
test('supplied appliances use their existing SKU and requested retail prices', () => {
  assert.deepEqual(products.map(p => [p.id, p.price, p.images.length]), [
    ['KO-PIZZAOVEN',1499,8], ['KO-LUX-ICE',1999,7], ['KO-LUX-FRIDGE',1999,3],
  ]);
  assert.equal(new Set(products.map(p => p.id)).size, 3);
  assert.ok(products.every(p => p.images.every(path => path.startsWith('/public-objects/products/'))));
  assert.ok(!products.some(p => p.id === 'KO-FRIDGE'), 'Do not change the other refrigerator model');
});
test('new product pages have bilingual content, accurate prices and a cart bundle', () => {
  for (const p of products) {
    const product = { ...p, status:'active', cart_action:'add_to_cart', tags:[], compatible_with:[] };
    for (const lang of ['en','es']) {
      const html = renderProductPage(product, [product], lang);
      assert.ok(html.includes(lang === 'es' ? p.name_es.replaceAll('&','&amp;').replaceAll('<','&lt;') : p.name_en.replaceAll('&','&amp;').replaceAll('<','&lt;')));
      assert.match(html, new RegExp(`"price":\\s*"?${p.price}`));
      assert.ok(html.includes(p.images[0]));
      assert.match(html, /\/src\/productEntry.js/);
    }
  }
});
