import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderPricing } from '../src/orderPricing.js';

test('furniture-only and mixed requests have unknown, not zero or partial, totals', () => {
  const furniture = { type: 'furniture', price: null, qty: 3 };
  const appliance = { type: 'appliance', price: 129.99, qty: 2 };
  assert.deepEqual(calculateOrderPricing([furniture]), { subtotal: 0, tax_amount: 0, tax_rate: 0.07, pricing_pending: true, total: null });
  assert.deepEqual(calculateOrderPricing([appliance, furniture]), { subtotal: 259.98, tax_amount: 18.2, tax_rate: 0.07, pricing_pending: true, total: null });
  assert.equal(furniture.price, null);
});
test('manual furniture unit prices add to existing appliances and tax', () => {
  const items = [{ type: 'appliance', price: 129.99, qty: 2 }, { type: 'furniture', price: 500, qty: 3 }];
  assert.deepEqual(calculateOrderPricing(items), { subtotal: 1759.98, tax_amount: 123.2, tax_rate: 0.07, pricing_pending: false, total: 1883.18 });
});
test('appliance-only totals and cent rounding remain correct', () => {
  assert.equal(calculateOrderPricing([{ price: 0.1, qty: 3 }, { price: 0.2, qty: 1 }], 0).total, 0.5);
  assert.equal(calculateOrderPricing([{ price: 129.99, qty: 2 }]).total, 278.18);
  assert.throws(() => calculateOrderPricing([{ price: -1, qty: 1 }]));
});
