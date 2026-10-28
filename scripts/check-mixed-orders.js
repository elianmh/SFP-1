// Development-only HTTP tests: real persistence, no external email/CRM notifications.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import pool from '../server/db.js';
import { createOrdersRouter } from '../server/routes/orders.js';
import { signToken } from '../server/middleware/auth.js';
import { seedFurniture } from '../server/lib/furnitureCatalog.js';
if (process.env.NODE_ENV === 'production') throw new Error('Development only.');
const suffix = randomUUID();
const id = `MIXED-${suffix}`;
const email = `mixed-${suffix}@example.com`;
let userId, server;
let token = '';
let orderIds = [];
const notified = [];
const app = express();
app.use(express.json());
app.use('/api/orders', createOrdersRouter({ notifyOrder: async order => { notified.push(order.id); } }));
app.use((err, req, res, next) => { console.error(err.message); res.status(500).json({ error: err.message }); });
try {
  const sourceImage = (await pool.query('SELECT images->>0 AS path FROM furniture_products WHERE published=true LIMIT 1')).rows[0].path;
  await seedFurniture([{ id, name: 'Test furniture', name_es: 'Mueble de prueba', original_name: 'Test furniture', category: 'Dining Tables', material: 'Teak', images: [sourceImage], variants: [{ medidas: 'Small exact dimensions' }, { medidas: 'Large exact dimensions' }], published: true, supplier_code: 'PRIVATE', source_page: 1, review_flags: [], sort_order: 99999 }]);
  await pool.query(`INSERT INTO products(id,name_en,price,status,cart_action) VALUES($1,'Test appliance',129.99,'active','add_to_cart')`, [id]);
  userId = (await pool.query(`INSERT INTO users(email,name,password_hash,role,email_verified) VALUES($1,'Mixed test','disabled-test-password','admin',true) RETURNING id`, [`admin-${email}`])).rows[0].id;
  token = signToken({ userId, nonce: id });
  await pool.query(`INSERT INTO sessions(user_id,token,expires_at) VALUES($1,$2,NOW()+interval '5 minutes')`, [userId, token]);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(path, method = 'GET', body, auth = false) {
    const r = await fetch(base + '/api/orders' + path, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, data: await r.json() };
  }
  const furniture = variant => ({ id, type: 'furniture', variant_index: variant, qty: 2, price: 0.01, name: 'FORGED', dimensions: 'FORGED' });
  const appliance = { id, type: 'appliance', qty: 2, price: 0.01 };
  const payload = items => ({ customer_name: 'Mixed integration fixture', customer_email: email, shipping_address: 'Test address, FL 33018', items, tc_accepted: true, language: 'es', payment_method: 'request_order', tax_rate: 0.07 });
  for (const items of [[furniture(0), furniture(1)], [appliance, furniture(1)], [appliance]]) {
    const created = await call('', 'POST', payload(items));
    assert.equal(created.status, 201, JSON.stringify(created.data));
    orderIds.push(created.data.id);
    const saved = (await pool.query('SELECT * FROM orders WHERE id=$1', [created.data.id])).rows[0];
    const pending = items.some(item => item.type === 'furniture');
    assert.equal(saved.pricing_pending, pending);
    assert.equal(saved.total === null, pending);
    for (const item of saved.items) {
      if (item.type === 'furniture') {
        assert.equal(item.price, null); assert.equal(item.name, 'Mueble de prueba');
        assert.match(item.dimensions, /exact dimensions/);
      } else assert.equal(item.price, 129.99, 'Appliance price must come from the catalog');
    }
    if (!pending) assert.equal(Number(saved.total), 278.18);
  }
  assert.equal((await call('', 'POST', payload([furniture(99)]))).status, 400);
  assert.equal((await call('', 'POST', payload([{ ...appliance, qty: 0 }]))).status, 400);
  const mixed = (await pool.query('SELECT * FROM orders WHERE id=$1', [orderIds[1]])).rows[0];
  const priceBody = { updated_at: mixed.updated_at.toISOString(), furniture_prices: [{ index: 1, price: 500 }] };
  assert.equal((await call(`/${mixed.id}/pricing`, 'PATCH', priceBody)).status, 401);
  assert.equal((await call(`/${mixed.id}/pricing`, 'PATCH', { ...priceBody, furniture_prices: [{ index: 1, price: -1 }] }, true)).status, 400);
  assert.equal((await call(`/${mixed.id}/pricing`, 'PATCH', { ...priceBody, furniture_prices: [{ index: 0, price: 500 }] }, true)).status, 400);
  assert.equal((await call(`/${mixed.id}/pricing`, 'PATCH', { ...priceBody, updated_at: '2000-01-01T00:00:00.000Z' }, true)).status, 409);
  const priced = await call(`/${mixed.id}/pricing`, 'PATCH', priceBody, true);
  assert.equal(priced.status, 200, JSON.stringify(priced.data));
  assert.equal(priced.data.order.pricing_pending, false);
  assert.equal(Number(priced.data.order.total), 1348.18);
  assert.equal(Number(priced.data.order.tax_amount), 88.2);
  assert.equal(priced.data.order.items[0].price, 129.99);
  assert.equal(priced.data.order.items[1].dimensions, 'Large exact dimensions');
  assert.equal((await pool.query('SELECT images FROM furniture_products WHERE id=$1', [id])).rowCount, 1);
  assert.equal(notified.length, 3);
  console.log('PASS: furniture-only, mixed and appliance-only orders; exact variants; authoritative appliance prices; pending totals; admin-only manual pricing; tax and persistence; concurrency protection. No external notifications sent.');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  const contacts = (await pool.query('SELECT id FROM contacts WHERE email=$1', [email])).rows;
  for (const contact of contacts) await pool.query('DELETE FROM orders WHERE contact_id=$1', [contact.id]);
  await pool.query('DELETE FROM contacts WHERE email=$1', [email]);
  await pool.query('DELETE FROM products WHERE id=$1', [id]);
  await pool.query('DELETE FROM furniture_products WHERE id=$1', [id]);
  if (userId) await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  await pool.end();
}
