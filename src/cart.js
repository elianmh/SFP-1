import { t, getLang } from './i18n.js';
import { jsPDF } from 'jspdf';
import { calculateOrderPricing } from './orderPricing.js';

function readCart() {
  try { const data = JSON.parse(localStorage.getItem('sfp_cart')); return Array.isArray(data) ? data : []; } catch { return []; }
}
let cart = readCart();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cartLang = () => new URLSearchParams(location.search).get('lang') || getLang();
const consultStore = () => cartLang() === 'es' ? 'Consultar con la tienda' : 'Consult with the store';
const isFurniture = item => item.type === 'furniture';
const hasFurniture = () => cart.some(isFurniture);
const cartPricing = () => calculateOrderPricing(cart, FL_TAX_RATE);
const lineKey = item => item.type === 'furniture' ? `furniture:${item.id}:${item.variant_index}` : `appliance:${item.id}`;

// DOM Elements
let cartModal;
let cartItemsContainer;
let cartTotalContainer;
let cartCountBadge;

function saveCart() {
  localStorage.setItem('sfp_cart', JSON.stringify(cart));
}

export function initCart() {
  if (document.getElementById('cart-sidebar')) return;
  injectCartHTML();
  updateCartUI();

  // Setup global add to cart function so inline onclicks work
  window.addToCart = (id, name, price, image = '') => {
    cart = readCart();
    const existing = cart.find(item => !isFurniture(item) && item.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ id, name, price, qty: 1, image });
    }
    saveCart();
    updateCartUI();
    openCart();
    // Meta Pixel — standard event: item added to cart
    if (window.fbq) {
      window.fbq('track', 'AddToCart', {
        content_ids: [String(id)],
        content_name: name,
        content_type: 'product',
        value: parseFloat((price || 0).toFixed(2)),
        currency: 'USD',
      });
    }
  };
  window.addFurnitureToCart = addFurnitureToCart;
  window.addEventListener('storage', event => {
    if (event.key === 'sfp_cart') { cart = readCart(); updateCartUI(); document.getElementById('checkout-modal').style.display = 'none'; }
  });
}

export function addFurnitureToCart(product, variantIndex = 0, qty = 1) {
  if (!Number.isInteger(qty) || qty < 1 || qty > 100 || !product.variants[variantIndex]) throw new Error('Select a valid size and quantity.');
  cart = readCart();
  const item = { id: product.id, type: 'furniture', name: cartLang() === 'es' && product.name_es ? product.name_es : product.name,
    price: null, variant_index: variantIndex, dimensions: product.variants[variantIndex].medidas,
    qty, image: product.images[0] || '' };
  const existing = cart.find(row => lineKey(row) === lineKey(item));
  if (existing && existing.qty + qty > 100) throw new Error('Maximum quantity per size is 100.');
  if (existing) existing.qty += qty; else cart.push(item);
  saveCart(); updateCartUI(); openCart();
}

function injectCartHTML() {
  // Inject Cart Sidebar
  const cartHTML = `
    <div id="cart-sidebar" style="position: fixed; top: 0; right: -400px; width: 100%; max-width: 400px; height: 100vh; background: var(--color-bg-secondary); z-index: 9999; border-left: 1px solid var(--color-border); transition: right 0.3s ease; display: flex; flex-direction: column;">
      <div style="padding: 20px; border-bottom: 1px solid var(--color-border); display: flex; justify-content: space-between; align-items: center;">
        <h2 style="font-family: var(--font-display); font-size: 1.5rem;" data-i18n="nav.store">Cart</h2>
        <button id="close-cart" style="font-size: 1.5rem; color: var(--color-text-secondary);">&times;</button>
      </div>
      <div id="cart-items" style="flex: 1; overflow-y: auto; padding: 20px;"></div>
      <div style="padding: 20px; border-top: 1px solid var(--color-border); background: var(--color-bg-primary);">
        <div style="font-family: var(--font-mono); font-size: 13px; display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--color-text-secondary); font-size: 13px;">
            <input type="checkbox" id="cart-tax-toggle" style="cursor: pointer;" />
            <span>Add Tax</span>
          </label>
          <div style="display: flex; justify-content: space-between; font-size: 15px; font-weight: 600; padding-top: 6px; border-top: 1px solid var(--color-border); color: var(--color-text-primary);">
            <span data-i18n="cart.total">Total</span>
            <span id="cart-total-amount">$0.00</span>
          </div>
        </div>
        <button id="checkout-btn" class="btn btn-gold" style="width: 100%; margin-bottom: 10px;">Request Order</button>
        <button id="download-quote-btn" class="btn btn-outline" style="width: 100%;" data-i18n="btn.download_quote">Download Quote as PDF</button>
      </div>
    </div>
    <div id="cart-overlay" style="position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 9998; display: none;"></div>
    
    <style>
      #checkout-modal { scrollbar-width: thin; }
      .co-wrap {
        display: grid;
        grid-template-columns: 1fr 340px;
        gap: 0;
        background: var(--color-bg-card);
        border-radius: var(--radius-md);
        border: 1px solid var(--color-border);
        max-width: 860px;
        width: 95%;
        overflow: hidden;
      }
      .co-left  { padding: 36px 32px; }
      .co-right {
        background: var(--color-bg-secondary);
        border-left: 1px solid var(--color-border);
        padding: 36px 28px;
        display: flex;
        flex-direction: column;
        gap: 0;
      }
      .co-label {
        display: block;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: .04em;
        color: var(--color-text-muted);
        margin-bottom: 6px;
        text-transform: uppercase;
      }
      .co-input {
        width: 100%;
        padding: 10px 12px;
        background: var(--color-bg-primary);
        border: 1px solid var(--color-border);
        border-radius: 6px;
        color: var(--color-text-primary);
        font-family: var(--font-body);
        font-size: 14px;
        box-sizing: border-box;
      }
      .co-input:focus { outline: 2px solid var(--color-gold); border-color: var(--color-gold); }
      .co-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        font-size: 13px;
        padding: 5px 0;
        color: var(--color-text-secondary);
      }
      .co-row.total-row {
        font-size: 16px;
        font-weight: 700;
        color: var(--color-text-primary);
        border-top: 2px solid var(--color-border);
        padding-top: 12px;
        margin-top: 6px;
      }
      .co-item-row {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        padding: 10px 0;
        border-bottom: 1px solid var(--color-border);
        font-size: 13px;
      }
      .co-item-row:last-of-type { border-bottom: none; }
      .co-item-thumb {
        width: 44px;
        height: 44px;
        object-fit: cover;
        border-radius: 4px;
        flex-shrink: 0;
        background: var(--color-bg-primary);
      }
      .co-item-info { flex: 1; min-width: 0; }
      .co-item-name { font-size: 13px; line-height: 1.3; color: var(--color-text-primary); }
      .co-item-meta { font-size: 11px; color: var(--color-text-muted); margin-top: 2px; }
      .co-item-price { font-family: var(--font-mono); font-size: 13px; color: var(--color-gold); white-space: nowrap; }
      @media (max-width: 640px) {
        .co-wrap {
          grid-template-columns: 1fr;
          width: 100%;
          border-radius: 0;
          min-height: 100dvh;
        }
        .co-right {
          border-left: none;
          border-bottom: 1px solid var(--color-border);
          order: -1;
          padding: 24px 20px;
        }
        .co-left { padding: 24px 20px; }
      }
    </style>

    <!-- Request Order Modal -->
    <div id="checkout-modal" style="position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 10000; display: none; align-items: flex-start; justify-content: center; backdrop-filter: blur(6px); overflow-y: auto; padding: 24px 0;">
      <div class="co-wrap">

        <!-- LEFT — Contact form -->
        <div class="co-left">
          <h2 style="font-family: var(--font-display); font-size: 1.5rem; margin-bottom: 6px;">Request Order</h2>
          <p style="font-size: 13px; color: var(--color-text-secondary); margin-bottom: 24px; line-height: 1.5;">
            We'll review your request and follow up to confirm details and payment.
          </p>

          <div style="display: flex; flex-direction: column; gap: 16px; margin-bottom: 24px;">
            <div>
              <label class="co-label" for="order-name">Full Name *</label>
              <input type="text" id="order-name" class="co-input" placeholder="Jane Doe" />
            </div>
            <div>
              <label class="co-label" for="order-email">Email * <span style="font-weight:400;text-transform:none;">(confirmation sent here)</span></label>
              <input type="email" id="order-email" class="co-input" placeholder="jane@example.com" />
            </div>
            <div>
              <label class="co-label" for="order-address">Shipping Address *</label>
              <textarea id="order-address" rows="3" class="co-input" style="resize:vertical;" placeholder="Street, city, state, ZIP"></textarea>
            </div>
          </div>

          <div style="margin-bottom: 24px;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer;">
              <input type="checkbox" id="tc-checkbox" style="margin-top: 3px; flex-shrink:0;" />
              <span style="font-size: 12px; color: var(--color-text-muted); line-height: 1.6;">
                I have read and agree to the <a href="#" id="open-tc-modal" style="color: var(--color-gold); text-decoration: underline; font-weight: 500;">Terms &amp; Conditions</a> and <a href="/privacy.html" target="_blank" style="color: var(--color-gold); text-decoration: underline; font-weight: 500;">Privacy Policy</a>.
              </span>
            </label>
          </div>

          <button id="submit-order-request" class="btn btn-gold" style="width: 100%; font-size: 15px; padding: 14px;">Request Order</button>
          <button id="cancel-checkout" style="margin-top: 14px; width: 100%; text-align: center; color: var(--color-text-muted); font-size: 12px; text-decoration: underline; background:none; border:none; cursor:pointer;">Cancel</button>
        </div>

        <!-- RIGHT — Order summary -->
        <div class="co-right">
          <h3 style="font-family: var(--font-display); font-size: 1rem; margin-bottom: 16px; color: var(--color-text-primary);">Order Summary</h3>

          <!-- Items list -->
          <div id="checkout-items-list" style="margin-bottom: 16px;"></div>

          <!-- Price breakdown -->
          <div style="border-top: 1px solid var(--color-border); padding-top: 12px;">
            <div class="co-row">
              <span>Items (<span id="checkout-item-count">0</span>)</span>
              <span id="checkout-subtotal">$0.00</span>
            </div>
            <div class="co-row">
              <span>Shipping &amp; handling</span>
              <span style="color: var(--color-gold); font-weight:600;">Contact us</span>
            </div>
            <div class="co-row">
              <span>Estimated tax</span>
              <span id="checkout-tax">$0.00</span>
            </div>
            <div class="co-row total-row">
              <span>Total to pay</span>
              <span id="checkout-total" style="color: var(--color-gold);">$0.00</span>
            </div>
          </div>

          <p style="font-size: 10px; color: var(--color-text-muted); margin-top: 14px; line-height: 1.5;">
            Final pricing, taxes, and shipping will be confirmed by our team before any charge is processed.
          </p>
        </div>

      </div>
    </div>

    <!-- Terms & Conditions Modal -->
    <div id="tc-modal" style="position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 10001; display: none; align-items: center; justify-content: center; backdrop-filter: blur(8px);">
      <div style="background: var(--color-bg-card); padding: 40px; border-radius: var(--radius-md); max-width: 700px; width: 95%; max-height: 80vh; border: 1px solid var(--color-border); display: flex; flex-direction: column;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-shrink: 0;">
          <h2 style="font-family: var(--font-display); font-size: 1.5rem;">Terms &amp; Conditions</h2>
          <button id="close-tc-modal" style="background: none; border: none; color: var(--color-text-muted); font-size: 1.8rem; cursor: pointer;">&times;</button>
        </div>
        <div style="overflow-y: auto; flex: 1; padding-right: 10px; font-family: var(--font-body); font-size: 13px; color: var(--color-text-secondary); line-height: 1.8;">
          <p style="color: var(--color-text-muted); font-size: 11px; margin-bottom: 20px;">The South Florida Patio — thesouthfloridapatio.com · Version 1.0 · Effective June 2026</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">1. Services &amp; Products</h3>
          <p>The South Florida Patio offers conceptual outdoor design services and KoKoMo branded outdoor kitchen products. All design packages are conceptual in nature and do not include engineering plans, permitting drawings, or construction services unless explicitly stated. Products are sold as-is subject to manufacturer availability.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">2. Pricing &amp; Fees</h3>
          <p>All prices displayed on this website include applicable payment processing fees. Prices are in US Dollars (USD) and are subject to change without notice. The price displayed at the time of purchase is the final price you will be charged.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">3. Payment</h3>
          <p>We accept payment via major credit/debit cards processed securely through Stripe, as well as Zelle and cash. For Zelle and cash payments, your order will be held for 48 hours pending confirmation of receipt. Failure to complete payment within this window may result in cancellation of your order.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">4. No Storage of Payment Data</h3>
          <p>We do not store your credit card information. All card payments are processed exclusively through Stripe's secure platform. By choosing to pay online, you agree to Stripe's Terms of Service (stripe.com/terms).</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">5. Refund &amp; Cancellation — Design Packages</h3>
          <p>Design packages may be cancelled within 24 hours of purchase for a full refund, provided work has not yet commenced. Once the design process has begun, a 50% cancellation fee applies. No refunds are issued after delivery of the final dossier.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">6. Refund &amp; Cancellation — Products</h3>
          <p>Product orders may be cancelled before shipment for a full refund. Once shipped, returns are subject to the manufacturer's return policy. Customers are responsible for return shipping costs unless the item is defective or incorrectly shipped.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">7. Shipping</h3>
          <p>Shipping costs are calculated at checkout based on order total per our published shipping schedule. The South Florida Patio is not responsible for delays caused by carriers, customs, or circumstances outside our control.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">8. Design Deliverables</h3>
          <p>All design files, renders, and mood boards delivered as part of a design package are for the client's personal use only. Redistribution, resale, or reproduction without written consent is prohibited.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">9. No Guarantee of Construction Costs</h3>
          <p>Any cost estimates provided as part of a design package are referential only and do not constitute a binding quote.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">10. Limitation of Liability</h3>
          <p>The South Florida Patio shall not be liable for any indirect, incidental, or consequential damages. Our total liability shall not exceed the amount paid for the specific service or product giving rise to the claim.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">11. Governing Law</h3>
          <p>These terms are governed by the laws of the State of Florida, United States. Any disputes shall be resolved in the courts of Miami-Dade County, Florida.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">12. Your Data</h3>
          <p>We do not sell your personal information. We use it to process your order, communicate with you about it, and — unless you opt out — send you marketing communications. See our full <a href="/privacy.html" target="_blank" style="color: var(--color-gold); text-decoration: underline;">Privacy Policy</a> for details.</p>

          <h3 style="color: var(--color-gold); font-size: 14px; margin: 20px 0 8px;">13. Contact</h3>
          <p>For questions, cancellations, or disputes: thesouthfloridapatio.com</p>

          <p style="margin-top: 20px;">For the complete, up-to-date Terms &amp; Conditions covering website use and quote requests, see our <a href="/terms.html" target="_blank" style="color: var(--color-gold); text-decoration: underline;">full Terms &amp; Conditions page</a>.</p>
        </div>
        <button id="accept-tc-btn" class="btn btn-gold" style="width: 100%; margin-top: 20px; flex-shrink: 0;">I Accept / Acepto</button>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', cartHTML);

  cartModal = document.getElementById('cart-sidebar');
  cartItemsContainer = document.getElementById('cart-items');
  cartTotalContainer = document.getElementById('cart-total-amount');
  cartCountBadge = document.getElementById('cart-count');

  // Event Listeners
  document.getElementById('cart-btn')?.addEventListener('click', openCart);
  document.getElementById('close-cart').addEventListener('click', closeCart);
  document.getElementById('cart-overlay').addEventListener('click', closeCart);
  
  document.getElementById('cart-tax-toggle').addEventListener('change', updateCartUI);

  document.getElementById('checkout-btn').addEventListener('click', () => {
    if (cart.length === 0) return;
    closeCart();

    const subtotal = cartPricing().subtotal;
    const totalQty = cart.reduce((s, i) => s + i.qty, 0);
    const tax      = subtotal * FL_TAX_RATE;
    const total    = subtotal + tax;
    const el = (id) => document.getElementById(id);

    // Populate items list
    const itemsList = el('checkout-items-list');
    if (itemsList) {
      itemsList.innerHTML = cart.map(item => {
        const thumb = item.image
          ? `<img class="co-item-thumb" src="${esc(item.image)}" alt="" />`
          : `<div class="co-item-thumb"></div>`;
        const lineTotal = isFurniture(item) ? consultStore() : `$${(item.price * item.qty).toFixed(2)}`;
        return `<div class="co-item-row">
          ${thumb}
          <div class="co-item-info">
            <div class="co-item-name">${esc(item.name)}</div>
            <div class="co-item-meta">Qty: ${item.qty} · ${isFurniture(item) ? esc(item.dimensions) : `$${Number(item.price).toFixed(2)} each`}</div>
          </div>
          <div class="co-item-price">${esc(lineTotal)}</div>
        </div>`;
      }).join('');
    }

    // Price rows — always show full breakdown
    if (el('checkout-item-count')) el('checkout-item-count').textContent = totalQty;
    if (el('checkout-subtotal'))   el('checkout-subtotal').textContent   = hasFurniture() ? consultStore() : `$${subtotal.toFixed(2)}`;
    if (el('checkout-tax'))        el('checkout-tax').textContent        = hasFurniture() ? consultStore() : `$${tax.toFixed(2)}`;
    if (el('checkout-total'))      el('checkout-total').textContent      = hasFurniture() ? consultStore() : `$${total.toFixed(2)}`;

    document.getElementById('checkout-modal').style.display = 'flex';

    // Meta Pixel — standard event: checkout started
    if (window.fbq && !hasFurniture()) {
      window.fbq('track', 'InitiateCheckout', {
        content_ids: cart.map(i => String(i.id)),
        content_type: 'product',
        num_items: totalQty,
        value: parseFloat(total.toFixed(2)),
        currency: 'USD',
      });
    }
  });

  document.getElementById('download-quote-btn').addEventListener('click', downloadQuotePDF);

  document.getElementById('cancel-checkout').addEventListener('click', () => {
    document.getElementById('checkout-modal').style.display = 'none';
  });

  document.getElementById('submit-order-request').addEventListener('click', submitOrderRequest);

  // Terms & Conditions Modal
  document.getElementById('open-tc-modal').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('tc-modal').style.display = 'flex';
  });

  document.getElementById('close-tc-modal').addEventListener('click', () => {
    document.getElementById('tc-modal').style.display = 'none';
  });

  document.getElementById('accept-tc-btn').addEventListener('click', () => {
    document.getElementById('tc-checkbox').checked = true;
    document.getElementById('tc-modal').style.display = 'none';
  });
}

export function openCart() {
  cart = readCart();
  updateCartUI();
  cartModal.style.right = '0';
  document.getElementById('cart-overlay').style.display = 'block';
}

export function closeCart() {
  cartModal.style.right = '-400px';
  document.getElementById('cart-overlay').style.display = 'none';
}

const FL_TAX_RATE = 0.07;

function updateCartUI() {
  if (!cartItemsContainer) return;
  
  cartItemsContainer.innerHTML = '';
  let subtotal = 0;
  let count = 0;

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `<p style="color: var(--color-text-muted); text-align: center; margin-top: 40px;" data-i18n="cart.empty">${t('cart.empty')}</p>`;
  } else {
    cart.forEach((item, index) => {
      subtotal += isFurniture(item) ? 0 : Number(item.price) * item.qty;
      count += item.qty;
      
      const itemEl = document.createElement('div');
      itemEl.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 16px; margin-bottom: 16px; border-bottom: 1px solid var(--color-border);';
      const thumb = item.image
        ? `<img src="${esc(item.image)}" alt="" style="width: 44px; height: 44px; object-fit: contain; border-radius: 6px; flex-shrink: 0;" />`
        : `<div style="width: 44px; height: 44px; border-radius: 6px; background: var(--color-bg-primary); flex-shrink: 0;"></div>`;
      itemEl.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
          ${thumb}
          <div style="min-width: 0;">
            <h4 style="font-family: var(--font-heading); font-size: 14px;">${esc(item.name)}</h4>
            ${isFurniture(item) ? `<small style="display:block;max-height:54px;overflow:auto;font-size:10px">${esc(item.dimensions)}</small>` : ''}
            <span style="font-family: var(--font-mono); color: var(--color-gold); font-size: 12px;">${isFurniture(item) ? consultStore() : `$${Number(item.price).toFixed(2)}`} × ${item.qty}</span>
            <label style="display:block;font-size:11px">${cartLang() === 'es' ? 'Cantidad' : 'Quantity'} <input aria-label="${cartLang() === 'es' ? 'Cantidad' : 'Quantity'}" data-cart-quantity="${index}" type="number" min="1" max="100" value="${item.qty}" style="width:65px;padding:4px"></label>
          </div>
        </div>
        <button onclick="window.removeFromCart(${index})" style="color: #d9534f; font-size: 1.2rem; flex-shrink: 0;">&times;</button>
      `;
      cartItemsContainer.appendChild(itemEl);
      itemEl.querySelector('[data-cart-quantity]').addEventListener('change', event => {
        const qty = Number(event.target.value);
        if (!Number.isInteger(qty) || qty < 1 || qty > 100) { event.target.value = item.qty; return; }
        item.qty = qty; saveCart(); updateCartUI();
      });
    });
  }

  const taxToggle  = document.getElementById('cart-tax-toggle');
  const includeTax = taxToggle ? taxToggle.checked : false;
  const tax        = subtotal * FL_TAX_RATE;
  const displayed  = includeTax ? subtotal + tax : subtotal;

  cartTotalContainer.textContent = hasFurniture() ? consultStore() : `$${displayed.toFixed(2)}`;
  if (cartCountBadge) cartCountBadge.textContent = count;
  
  // Re-apply translations for injected content if needed
  // applyTranslations(); 
}

window.removeFromCart = (index) => {
  cart.splice(index, 1);
  saveCart();
  updateCartUI();
};

// ==========================================
// REQUEST ORDER FLOW
// ==========================================
async function submitOrderRequest() {
  const tcAccepted = document.getElementById('tc-checkbox').checked;
  if (!tcAccepted) {
    alert(t('terms.must_accept'));
    return;
  }

  const name    = document.getElementById('order-name').value.trim();
  const email   = document.getElementById('order-email').value.trim();
  const address = document.getElementById('order-address').value.trim();

  if (!name || !email || !address) {
    alert('Please fill in your name, email, and shipping address.');
    return;
  }

  const submitBtn = document.getElementById('submit-order-request');
  const origTxt   = submitBtn?.textContent || '';
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting…'; }

  const orderSubtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const orderTax      = orderSubtotal * FL_TAX_RATE;
  const orderTotal    = orderSubtotal + orderTax;

  const orderPayload = {
    customer_name:    name,
    customer_email:   email,
    shipping_address: address,
    items:            cart.map(i => ({ id: i.id, type: i.type || 'appliance', variant_index: i.variant_index, qty: i.qty || 1 })),
    tax_rate:         FL_TAX_RATE,
    payment_method:   'request_order',
    tc_accepted:      true,
    tc_version:       '1.0',
    language:         cartLang(),
  };

  try {
    const res  = await fetch('/api/orders', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(orderPayload),
    });
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || 'Order failed. Please try again.');
      return;
    }

    alert(`Thanks, ${name}! Your order request (#${data.id}) has been received. We'll email you at ${email} to confirm details and payment.`);

    // Meta Pixel — standard event: purchase (order request confirmed)
    if (window.fbq && !hasFurniture()) {
      window.fbq('track', 'Purchase', {
        content_ids: cart.map(i => String(i.id)),
        content_type: 'product',
        num_items: cart.reduce((s, i) => s + (i.qty || 1), 0),
        value: parseFloat(orderTotal.toFixed(2)),
        currency: 'USD',
      });
    }

    cart = [];
    saveCart();
    updateCartUI();
    document.getElementById('checkout-modal').style.display = 'none';
    document.getElementById('order-name').value = '';
    document.getElementById('order-email').value = '';
    document.getElementById('order-address').value = '';
    document.getElementById('tc-checkbox').checked = false;

  } catch (err) {
    console.error('[Cart] Order submission error:', err.message);
    alert('Network error. Please check your connection and try again.');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origTxt; }
  }
}

// ==========================================
// PDF QUOTE DOWNLOAD
// ==========================================
async function imageToDataURL(url) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.error('[Cart] Failed to load product image for PDF:', url, err.message);
    return null;
  }
}

async function downloadQuotePDF() {
  if (cart.length === 0) return;

  const btn = document.getElementById('download-quote-btn');
  const origTxt = btn.textContent;
  btn.disabled = true;
  btn.textContent = '…';

  try {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 40;
    let y = 50;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('South Florida Patio', marginX, y);
    y += 22;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text('Sample Catalog Quote', marginX, y);
    y += 16;
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, marginX, y);
    doc.text('This quote reflects sample catalog pricing and is not a final invoice.', marginX, y + 12);
    doc.setTextColor(0);
    y += 34;

    // Table header
    const colImg = marginX;
    const colName = marginX + 60;
    const colPrice = marginX + 340;
    const colQty = marginX + 410;
    const colSubtotal = pageWidth - marginX - 70;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Photo', colImg, y);
    doc.text('Product', colName, y);
    doc.text('Price', colPrice, y);
    doc.text('Qty', colQty, y);
    doc.text('Subtotal', colSubtotal, y);
    y += 8;
    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 14;
    doc.setFont('helvetica', 'normal');

    let total = 0;
    for (const item of cart) {
      const rowHeight = 50;
      if (y + rowHeight > doc.internal.pageSize.getHeight() - 60) {
        doc.addPage();
        y = 50;
      }

      if (item.image) {
        const dataUrl = await imageToDataURL(item.image);
        if (dataUrl) {
          try {
            const format = dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
            doc.addImage(dataUrl, format, colImg, y - 10, 40, 40);
          } catch (err) {
            console.error('[Cart] Could not embed image in PDF:', err.message);
          }
        }
      }

      const subtotal = item.price * item.qty;
      total += subtotal;

      doc.setFontSize(10);
      doc.text(doc.splitTextToSize(item.name + (isFurniture(item) ? ` · Size ${item.variant_index + 1}` : ''), 260), colName, y);
      doc.text(isFurniture(item) ? 'Consultar' : `$${Number(item.price).toFixed(2)}`, colPrice, y);
      doc.text(`${item.qty}`, colQty, y);
      doc.text(isFurniture(item) ? 'Consultar' : `$${subtotal.toFixed(2)}`, colSubtotal, y);

      y += rowHeight;
    }

    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(hasFurniture() ? `Total: ${consultStore()}` : `Total: $${total.toFixed(2)}`, hasFurniture() ? marginX : colSubtotal - 40, y);

    y += 30;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      doc.splitTextToSize(
        'This is a preliminary quote based on our sample product catalog. Final pricing, availability, and taxes will be confirmed by our team before any charge is processed. Contact us at thesouthfloridapatio.com to finalize your order.',
        pageWidth - marginX * 2
      ),
      marginX, y
    );

    doc.save(`SFP-Quote-${Date.now()}.pdf`);
  } catch (err) {
    console.error('[Cart] Failed to generate PDF quote:', err.message);
    alert('Could not generate the PDF quote. Please try again.');
  } finally {
    btn.disabled = false;
    btn.textContent = origTxt;
  }
}

// Initialize on script load
document.addEventListener('DOMContentLoaded', initCart);
