// Opt-in development smoke test. All test-owned database rows are removed in finally.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pool from '../server/db.js';
import { signToken } from '../server/middleware/auth.js';
import { seedFurniture, applyFurnitureCorrections } from '../server/lib/furnitureCatalog.js';

if (process.env.NODE_ENV === 'production' || !process.env.REPLIT_DEV_DOMAIN) throw new Error('Development only.');
const base = `https://${process.env.REPLIT_DEV_DOMAIN}`;
const id = `INTEGRATION-${randomUUID()}`;
const fixture = {
  id, name: 'Integration table', name_es: '', original_name: 'Original table',
  category: 'Dining Tables', material: 'Teak', images: [], variants: [{ medidas: 'Small' }, { medidas: 'Large' }],
  published: false, supplier_code: 'PRIVATE-TEST', source_page: 1, review_flags: ['sin foto'], sort_order: 999999,
};
let userId;
let authorization;
async function call(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}), ...options.headers },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  return { status: response.status, data: await response.json() };
}
try {
  const applianceBefore = await pool.query('SELECT id,name_en,price,status FROM products ORDER BY id');
  await seedFurniture([fixture]);
  const user = await pool.query(`INSERT INTO users(email,name,password_hash,role,email_verified) VALUES($1,'Furniture integration fixture','disabled-test-password','admin',true) RETURNING id`, [`${id.toLowerCase()}@example.com`]);
  userId = user.rows[0].id;
  const token = signToken({ userId, nonce: id });
  await pool.query(`INSERT INTO sessions(user_id,token,expires_at) VALUES($1,$2,NOW()+interval '5 minutes')`, [userId, token]);
  authorization = `Bearer ${token}`;
  assert.equal((await call(`/api/furniture/${id}`)).status, 404);
  assert.equal((await call(`/api/furniture/admin/products/${id}`, { method: 'PATCH', body: { published: true } })).status, 400);
  assert.equal((await call(`/api/furniture/admin/products/${id}`, { method: 'PATCH', body: { featured: 'true' } })).status, 400);
  // Use an existing durable image rather than creating an orphaned test upload.
  const image = (await pool.query('SELECT images->>0 AS path FROM furniture_products WHERE published=true LIMIT 1')).rows[0].path;
  await pool.query(`UPDATE furniture_products SET images=$1::jsonb WHERE id=$2`, [JSON.stringify([image]), id]);
  const edited = await call(`/api/furniture/admin/products/${id}`, { method: 'PATCH', body: { name: 'Edited test table', name_es: 'Mesa de prueba', published: true, featured: true } });
  assert.equal(edited.status, 200);
  const publicProduct = (await call(`/api/furniture/${id}`)).data.product;
  assert.equal(publicProduct.name, 'Edited test table');
  assert.ok(!('supplier_code' in publicProduct) && !('price' in publicProduct));
  await seedFurniture([fixture]);
  assert.equal((await call(`/api/furniture/${id}`)).data.product.name, 'Edited test table', 'Re-import must preserve admin edits');
  const payload = { product_id: id, variant_index: 1, quantity: 3, name: 'Integration Fixture', email: 'furniture-test@example.com', zip: '33018', message: 'Test request: remove on completion', language: 'es', dimensions: 'FORGED', product_name: 'FORGED' };
  assert.equal((await call('/api/furniture/requests', { method: 'POST', body: { ...payload, variant_index: 2 } })).status, 400);
  const created = await call('/api/furniture/requests', { method: 'POST', body: payload });
  assert.equal(created.status, 201);
  const requestId = created.data.id;
  const requests = await call('/api/furniture/admin/requests?status=new');
  const saved = requests.data.requests.find(r => r.id === requestId);
  assert.ok(saved);
  assert.equal(saved.dimensions, 'Large');
  assert.equal(saved.product_name, 'Mesa de prueba');
  assert.equal(saved.quantity, 3);
  assert.equal((await call(`/api/furniture/admin/requests/${requestId}`, { method: 'PATCH', body: { status: 'contacted' } })).status, 200);
  assert.equal((await pool.query('SELECT status FROM furniture_requests WHERE id=$1', [requestId])).rows[0].status, 'contacted');
  const correction = {
    revision: id,
    changes: [{ id, before: { name: fixture.name, material: 'Teak', variants: fixture.variants }, after: { name: 'Corrected import name', material: 'Solid teak', variants: [{ medidas: 'Corrected size' }] } }],
    removed: [],
  };
  assert.equal(await applyFurnitureCorrections(correction), true);
  const corrected = (await call(`/api/furniture/${id}`)).data.product;
  assert.equal(corrected.name, 'Edited test table', 'Corrections must preserve administrator edits');
  assert.equal(corrected.material, 'Solid teak', 'Corrections must update unchanged source fields');
  assert.equal(corrected.variants[0].medidas, 'Corrected size');
  assert.equal((await pool.query('SELECT dimensions FROM furniture_requests WHERE id=$1', [requestId])).rows[0].dimensions, 'Large', 'Old inquiries retain the originally requested size');
  await pool.query(`UPDATE furniture_products SET material='Teak' WHERE id=$1`, [id]);
  assert.equal(await applyFurnitureCorrections(correction), false);
  assert.equal((await call(`/api/furniture/${id}`)).data.product.material, 'Teak', 'Applied corrections never run again over later edits');
  await call(`/api/furniture/admin/products/${id}`, { method: 'PATCH', body: { published: false } });
  assert.equal((await call(`/api/furniture/${id}`)).status, 404);
  assert.equal((await call('/api/furniture/requests', { method: 'POST', body: payload })).status, 400);
  await pool.query(`UPDATE users SET role='client' WHERE id=$1`, [userId]);
  assert.equal((await call('/api/furniture/admin/products')).status, 403);
  const applianceAfter = await pool.query('SELECT id,name_en,price,status FROM products ORDER BY id');
  assert.deepEqual(applianceAfter.rows, applianceBefore.rows);
  console.log('PASS: authenticated editing, draft/publish rules, idempotent seed/corrections, preserved edits and inquiry snapshots, request workflow, staff authorization, unchanged appliances.');
} finally {
  await pool.query('DELETE FROM furniture_requests WHERE product_id=$1', [id]);
  await pool.query('DELETE FROM furniture_products WHERE id=$1', [id]);
  if (userId) await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  await pool.query('DELETE FROM furniture_import_corrections WHERE revision=$1', [id]);
  await pool.end();
}
