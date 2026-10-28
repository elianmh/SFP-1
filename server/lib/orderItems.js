import { query } from '../db.js';

export async function resolveOrderItems(items, language = 'en') {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw new Error('Order must contain 1–100 items.');
  const result = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || item.id.length > 150 || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 100) throw new Error('Invalid product or quantity.');
    if (item.type === 'furniture') {
      const p = (await query('SELECT id,name,name_es,images,variants FROM furniture_products WHERE id=$1 AND published=true', [item.id])).rows[0];
      if (!p || !Number.isInteger(item.variant_index) || !p.variants[item.variant_index]) throw new Error('Furniture or selected size is no longer available.');
      result.push({ id: p.id, type: 'furniture', name: language === 'es' && p.name_es ? p.name_es : p.name,
        variant_index: item.variant_index, dimensions: p.variants[item.variant_index].medidas,
        price: null, qty: item.qty, image: p.images[0] || '' });
    } else {
      if (item.type && item.type !== 'appliance') throw new Error('Invalid product type.');
      const p = (await query(`SELECT id,name_en,name_es,price,images FROM products WHERE id=$1 AND status IN ('active','coming_soon') AND cart_action='add_to_cart'`, [item.id])).rows[0];
      if (!p) throw new Error('An appliance is no longer available.');
      result.push({ id: p.id, type: 'appliance', name: language === 'es' && p.name_es ? p.name_es : p.name_en,
        price: Number(p.price), qty: item.qty, image: p.images[0]?.src || p.images[0] || '' });
    }
  }
  return result;
}
