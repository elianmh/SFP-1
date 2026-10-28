import { initCart, addFurnitureToCart } from './cart.js';

document.addEventListener('DOMContentLoaded', () => {
  initCart();
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-furniture-add]');
    if (!button || button.disabled) return;
    const es = document.documentElement.lang === 'es';
    const old = button.textContent;
    const notice = button.parentElement.querySelector('[data-cart-notice]');
    button.disabled = true; button.textContent = es ? 'Agregando…' : 'Adding…';
    if (notice) notice.textContent = '';
    try {
      const response = await fetch(`/api/furniture/${encodeURIComponent(button.dataset.furnitureAdd)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Item unavailable.');
      const detail = button.closest('[data-furniture-inquiry]');
      const index = detail ? Number(detail.querySelector('[name="variant_index"]').value) : 0;
      const quantity = detail ? Number(detail.querySelector('[name="quantity"]').value) : 1;
      addFurnitureToCart(data.product, index, quantity);
      if (notice) notice.textContent = es ? 'Agregado al carrito.' : 'Added to cart.';
    } catch (err) {
      if (notice) notice.textContent = es ? 'No se pudo agregar. Verifique el tamaño y la cantidad e inténtelo de nuevo.' : err.message;
    } finally { button.disabled = false; button.textContent = old; }
  });
});
