import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderStorePage } from '../server/lib/storePage.js';
import { renderProductPage } from '../server/lib/productPage.js';

const template = readFileSync(new URL('../store.html', import.meta.url), 'utf8');
const product = {
  id:'TEST-NEW', name_en:'New appliance', name_es:'Appliance nuevo', price:149,
  category:'Accessories', subcategory:'Cooking Inserts', status:'new',
  cart_action:'add_to_cart', images:['/images/test.jpg'],
  tags:[], compatible_with:[], description_en:'Description', description_es:'Descripción',
};
test('recent appliances show NEW INVENTORY in server-rendered cards and detail pages', () => {
  for (const lang of ['en','es']) {
    const page = renderStorePage(template,[product],lang);
    assert.match(page,/<span class="badge badge-new">NEW INVENTORY<\/span>/);
    assert.ok(renderProductPage(product,[product],lang).includes('>NEW INVENTORY</span>'));
    assert.ok(!renderProductPage({...product,status:'active'},[],lang).includes('>NEW INVENTORY</span>'));
  }
});
test('client cards and drawer use the same inventory label', () => {
  assert.match(template,/p\.status === 'new'.*NEW INVENTORY/);
  assert.match(template,/new:\s*\{\s*text: 'NEW INVENTORY'/);
});
test('new appliance creation defaults to new inventory without changing edit defaults', () => {
  const admin = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../server/routes/admin.js', import.meta.url), 'utf8');
  assert.match(admin,/f\('p-status'\)\.value = product\?\.status \|\| 'new'/);
  assert.match(api,/Number\(price\), stripe_id \|\| null, status \|\| 'new'/);
});
