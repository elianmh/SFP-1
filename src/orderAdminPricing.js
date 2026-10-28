const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => `$${Number(value).toFixed(2)}`;
let currentOrder;
const dialog = document.createElement('dialog');
dialog.style.cssText = 'width:min(780px,95vw);max-height:90vh;overflow:auto;background:#17221f;color:#f5f1e9;border:1px solid #8b7958;border-radius:12px;padding:28px';
document.body.append(dialog);
function preview() {
  const values = [...dialog.querySelectorAll('[data-price-index]')];
  if (values.some(input => input.value === '' || !input.validity.valid)) {
    dialog.querySelector('[data-price-preview]').textContent = 'Total: Consultar con la tienda — ingrese el precio de todos los muebles.';
    return;
  }
  let subtotal = currentOrder.items.reduce((sum, item) => sum + (item.type === 'furniture' ? 0 : Number(item.price) * item.qty), 0);
  for (const input of values) subtotal += (Number(input.value) || 0) * currentOrder.items[Number(input.dataset.priceIndex)].qty;
  const tax = Math.round(subtotal * Number(currentOrder.tax_rate || 0) * 100) / 100;
  dialog.querySelector('[data-price-preview]').textContent = `Subtotal: ${money(subtotal)} · Impuestos: ${money(tax)} · Total: ${money(subtotal + tax)}`;
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-order-pricing]');
  if (!button) return;
  try { currentOrder = JSON.parse(button.dataset.orderPricing); } catch { return; }
  dialog.innerHTML = `<form>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:16px"><h2>Pedido #${esc(currentOrder.id)} · Precios de muebles</h2><button type="button" data-close-pricing style="padding:8px" aria-label="Cerrar">×</button></div>
    <p>${esc(currentOrder.customer_name)} · ${esc(currentOrder.customer_email)}</p>
    <p>Ingrese el precio por unidad de cada mueble. Los precios de appliances se conservan. Estos precios no se publican en el catálogo.</p>
    ${currentOrder.items.map((item, index) => `<section style="padding:16px 0;border-bottom:1px solid #53635c">
      <strong>${esc(item.name)}</strong> · Cantidad: ${esc(item.qty)}
      ${item.dimensions ? `<p style="font-size:12px;white-space:pre-wrap">${esc(item.dimensions)}</p>` : ''}
      ${item.type === 'furniture'
        ? `<label style="display:block;margin-top:10px">Precio unitario ($) <input type="number" min="0.01" max="10000000" step="0.01" required data-price-index="${index}" value="${item.price == null ? '' : esc(item.price)}" style="padding:10px;width:160px;color:#202a24;background:white;border:1px solid #777"></label>`
        : `<p>${money(item.price)} por unidad · ${money(item.price * item.qty)}</p>`}
    </section>`).join('')}
    <p data-price-preview style="font-weight:bold"></p><p role="alert" data-price-error style="color:#ffbf9b"></p>
    <button type="submit" style="padding:12px 24px;background:#c2a26b;color:#171b17;border:0;cursor:pointer">Guardar precios y recalcular</button>
  </form>`;
  dialog.querySelector('[data-close-pricing]').onclick = () => dialog.close();
  dialog.addEventListener('input', preview);
  preview();
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const submit = dialog.querySelector('[type=submit]');
    submit.disabled = true; dialog.querySelector('[data-price-error]').textContent = '';
    try {
      const furniture_prices = [...dialog.querySelectorAll('[data-price-index]')].map(input => ({ index: Number(input.dataset.priceIndex), price: Number(input.value) }));
      const response = await fetch(`/api/orders/${currentOrder.id}/pricing`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sfp_token') || ''}` },
        body: JSON.stringify({ furniture_prices, updated_at: currentOrder.updated_at }),
      });
      if ([401, 403].includes(response.status)) { location.href = '/login.html'; return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudieron guardar los precios.');
      dialog.close();
      window.dispatchEvent(new Event('order-pricing-updated'));
    } catch (err) { dialog.querySelector('[data-price-error]').textContent = err.message; }
    finally { submit.disabled = false; }
  };
  dialog.showModal();
});
