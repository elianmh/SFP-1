import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStoreCategoryTabs, filterStoreCategories } from '../src/storeCategoryNav.js';

const products = [
  { id:'grill', category:'Grills & Griddles', subcategory:null, status:'active' },
  { id:'burner', category:'Accessories', subcategory:'Burners', status:'active' },
  { id:'oven', category:'Accessories', subcategory:'Specialty Grills', status:'new' },
  { id:'insert', category:'Accessories', subcategory:'Cooking Inserts', status:'new' },
  { id:'cover', category:'Accessories', subcategory:'Covers', status:'active' },
  { id:'drawer', category:'Drawers & Doors', subcategory:'Drawers', status:'active' },
  { id:'fridge', category:'Drawers & Doors', subcategory:'Refrigeration', status:'active' },
  { id:'ice', category:'Beverage', subcategory:'Refrigeration', status:'new' },
];
test('category menus expose only populated catalog groups with working selections', () => {
  const tabs = buildStoreCategoryTabs(products);
  assert.equal(tabs[0].label,'All Products');
  for (const tab of tabs) {
    assert.ok(filterStoreCategories(products,tab.selection).length > 0, tab.label);
    for (const child of tab.children) {
      assert.ok(filterStoreCategories(products,child.selection).length > 0, child.label);
    }
  }
  assert.equal(new Set(tabs.map(tab => tab.key)).size,tabs.length);
  assert.equal(buildStoreCategoryTabs([]).length,1);
});
test('grill submenu includes burners and specialty ovens without changing catalog categories', () => {
  const grills = buildStoreCategoryTabs(products).find(tab => tab.label === 'BBQ Grills');
  assert.deepEqual(filterStoreCategories(products,grills.selection).map(p => p.id),['grill']);
  const burner = grills.children.find(child => child.label === 'Side Burners');
  assert.deepEqual(filterStoreCategories(products,burner.selection).map(p => p.id),['burner']);
});
test('refrigeration tab includes products across both legacy catalog categories', () => {
  const tab = buildStoreCategoryTabs(products).find(tab => tab.key === 'refrigeration');
  assert.deepEqual(filterStoreCategories(products,tab.selection).map(p => p.id),['fridge','ice']);
});
test('submenu filters, new arrivals and all products select the expected products', () => {
  const tabs = buildStoreCategoryTabs(products);
  const inserts = tabs.find(tab => tab.label === 'Accessories').children.find(child => child.label === 'Cooking Inserts');
  assert.deepEqual(filterStoreCategories(products,inserts.selection).map(p => p.id),['insert']);
  assert.deepEqual(filterStoreCategories(products,tabs.find(tab => tab.key === 'new').selection).map(p => p.id),['oven','insert','ice']);
  assert.equal(filterStoreCategories(products,tabs[0].selection).length,products.length);
});
test('navigation and subcategories are translated without changing filter values', () => {
  const english = buildStoreCategoryTabs(products,'en');
  const spanish = buildStoreCategoryTabs(products,'es');
  assert.equal(spanish[0].label,'Todos los productos');
  assert.equal(spanish.find(tab => tab.key === 'refrigeration').label,'Refrigeración y hielo');
  assert.ok(spanish.find(tab => tab.label === 'Accesorios').children.some(child => child.label === 'Cubiertas'));
  assert.deepEqual(spanish.map(tab => [tab.selection,tab.children.map(child => child.selection)]),
    english.map(tab => [tab.selection,tab.children.map(child => child.selection)]));
});
