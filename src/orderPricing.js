export const CONSULT_STORE = 'Consultar con la tienda';
export function calculateOrderPricing(items, taxRate = 0.07) {
  let cents = 0;
  let pricingPending = false;
  for (const item of items) {
    if (item.type === 'furniture' && item.price == null) { pricingPending = true; continue; }
    const price = Number(item.price);
    if (!Number.isFinite(price) || price < 0) throw new Error('Invalid item price.');
    cents += Math.round(price * 100) * item.qty;
  }
  const taxCents = Math.round(cents * taxRate);
  return { subtotal: cents / 100, tax_amount: taxCents / 100, tax_rate: taxRate,
    pricing_pending: pricingPending, total: pricingPending ? null : (cents + taxCents) / 100 };
}
