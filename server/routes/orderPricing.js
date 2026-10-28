import { getClient } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { calculateOrderPricing } from '../../src/orderPricing.js';

export function addOrderPricingRoutes(router) {
  router.patch('/:id/pricing', requireAuth, requireAdmin, async (req, res, next) => {
    const prices = req.body?.furniture_prices;
    if (!Array.isArray(prices) || !prices.length || prices.length > 100 || prices.some(p =>
      !Number.isInteger(p.index) || typeof p.price !== 'number' || !Number.isFinite(p.price) || p.price <= 0 || p.price > 10000000 || Math.abs(p.price * 100 - Math.round(p.price * 100)) > 0.00001)
      || new Set(prices.map(p => p.index)).size !== prices.length) return res.status(400).json({ error: 'Enter a valid unit price for every furniture item (maximum two decimals).' });
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const order = (await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [req.params.id])).rows[0];
      if (!order) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Order not found.' }); }
      if (!req.body.updated_at || new Date(order.updated_at).toISOString() !== req.body.updated_at) {
        await client.query('ROLLBACK'); return res.status(409).json({ error: 'The order changed. Reload it before saving prices.' });
      }
      const indices = order.items.flatMap((item, index) => item.type === 'furniture' ? [index] : []);
      if (prices.length !== indices.length || !indices.every(index => prices.some(p => p.index === index))) {
        await client.query('ROLLBACK'); return res.status(400).json({ error: 'Price every furniture item, without changing appliances.' });
      }
      const items = order.items.map((item, index) => item.type === 'furniture' ? { ...item, price: prices.find(p => p.index === index).price } : item);
      const totals = calculateOrderPricing(items, Number(order.tax_rate));
      const saved = (await client.query(`UPDATE orders SET items=$1,subtotal=$2,tax_amount=$3,total=$4,
        pricing_pending=false,updated_at=NOW() WHERE id=$5 RETURNING *`,
      [JSON.stringify(items), totals.subtotal, totals.tax_amount, totals.total, order.id])).rows[0];
      await client.query('COMMIT');
      res.json({ success: true, order: saved });
    } catch (err) { await client.query('ROLLBACK'); next(err); }
    finally { client.release(); }
  });
}
