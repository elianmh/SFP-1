import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderProductPage } from '../server/lib/productPage.js';

const updates = JSON.parse(readFileSync(new URL('../server/data/appliance-product-updates.json', import.meta.url), 'utf8'));
const products = updates[0].products;
test('supplied appliances use their existing SKU and requested retail prices', () => {
  assert.deepEqual(products.map(p => [p.id, p.price, p.images.length]), [
    ['KO-PIZZAOVEN',1499,8], ['KO-LUX-ICE',1999,7], ['KO-LUX-FRIDGE',1999,3],
  ]);
  assert.equal(new Set(products.map(p => p.id)).size, 3);
  assert.ok(products.every(p => p.images.every(path => path.startsWith('/public-objects/products/'))));
  assert.ok(!products.some(p => p.id === 'KO-FRIDGE'), 'Do not change the other refrigerator model');
});
test('latest catalog package has ten unique SKUs and only confirmed price changes', () => {
  const latest = updates.find(update => update.products.length === 10);
  assert.equal(latest.products.length, 10);
  assert.equal(new Set(latest.products.map(p => p.id)).size, 10);
  assert.deepEqual(latest.products.map(p => [p.id,p.price]), [
    ['KO-PIZZAOVEN',1873.75], ['KO-LUX-ICE',2498.75], ['KO-GRDL32',1248.75],
    ['KO-SF-INST',623.75], ['KO-OVEN-INST',686.25], ['KO-DBL-FRIDGE',2970],
    ['KO-SPD-RL',149], ['KO-KAMADO-CVR',89], ['KO-PIZZA-STONE',89], ['KO-WARM-RACK',149],
  ]);
  assert.equal(latest.products.reduce((total,p) => total+p.images.length,0), 42);
  assert.ok(latest.products.every(p => p.images.every(path => path.startsWith('/public-objects/products/'))));
  assert.deepEqual(latest.price_updates.map(p => [p.id,p.new_price]), [
    ['KO-LUX-FRIDGE',2998.75], ['KO-LUX-KEG',3599.99], ['KO-CHAR32',3118.75],
    ['KO-21-KAMADO',1873.75], ['KO-30CKT-SNK',3311.25],
  ]);
  assert.ok(latest.products.every(p => !p.stripe_id && !p._source_url));
});
test('owner-confirmed sink correction updates only its price', () => {
  const correction = updates.at(-1);
  assert.deepEqual(correction.products, []);
  assert.deepEqual(correction.price_updates, [{ id:'KO-SINK', new_price:998.75 }]);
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
