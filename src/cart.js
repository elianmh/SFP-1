import { t, getLang } from './i18n.js';

let cart = JSON.parse(localStorage.getItem('sfp_cart')) || [];

// DOM Elements
let cartModal;
let cartItemsContainer;
let cartTotalContainer;
let cartCountBadge;

function saveCart() {
  localStorage.setItem('sfp_cart', JSON.stringify(cart));
}

export function initCart() {
  injectCartHTML();
  updateCartUI();

  // Setup global add to cart function so inline onclicks work
  window.addToCart = (id, name, price) => {
    const existing = cart.find(item => item.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ id, name, price, qty: 1 });
    }
    saveCart();
    updateCartUI();
    openCart();
  };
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
        <div style="display: flex; justify-content: space-between; font-family: var(--font-mono); margin-bottom: 10px;">
          <span data-i18n="cart.total">Total</span>
          <span id="cart-total-amount">$0.00</span>
        </div>
        <p style="font-size: 11px; color: var(--color-text-muted); margin-bottom: 20px;" data-i18n="checkout.fees_included">All prices include processing fees</p>
        <button id="checkout-btn" class="btn btn-gold" style="width: 100%;" data-i18n="btn.checkout">Checkout</button>
      </div>
    </div>
    <div id="cart-overlay" style="position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 9998; display: none;"></div>
    
    <!-- Checkout Modal (Stub) -->
    <div id="checkout-modal" style="position: fixed; inset: 0; background: rgba(12, 14, 14, 0.95); z-index: 10000; display: none; align-items: center; justify-content: center; backdrop-filter: blur(10px);">
      <div style="background: var(--color-bg-card); padding: 40px; border-radius: var(--radius-md); max-width: 500px; width: 100%; border: 1px solid var(--color-border);">
        <h2 style="font-family: var(--font-display); margin-bottom: 20px;" data-i18n="btn.checkout">Checkout</h2>
        <p style="font-size: 14px; color: var(--color-text-secondary); margin-bottom: 20px;">
          Select your payment method below.
        </p>
        
        <div style="margin-bottom: 30px;">
          <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
            <input type="checkbox" id="tc-checkbox" />
            <span style="font-size: 12px; color: var(--color-text-muted);" data-i18n="terms.must_accept">You must accept the Terms & Conditions to proceed.</span>
          </label>
        </div>

        <button id="pay-stripe" class="btn btn-outline" style="width: 100%; margin-bottom: 10px;" data-i18n="btn.pay_online">Pay Online (Stripe)</button>
        <button id="pay-zelle" class="btn btn-gold" style="width: 100%;" data-i18n="btn.pay_zelle">Pay via Zelle / Cash</button>
        <button id="cancel-checkout" style="margin-top: 20px; width: 100%; text-align: center; color: var(--color-text-secondary); font-size: 12px; text-decoration: underline;">Cancel</button>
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
  
  document.getElementById('checkout-btn').addEventListener('click', () => {
    if (cart.length === 0) return;
    closeCart();
    document.getElementById('checkout-modal').style.display = 'flex';
  });

  document.getElementById('cancel-checkout').addEventListener('click', () => {
    document.getElementById('checkout-modal').style.display = 'none';
  });

  // Secure Checkout Connector Stubs
  document.getElementById('pay-stripe').addEventListener('click', () => processCheckout('STRIPE'));
  document.getElementById('pay-zelle').addEventListener('click', () => processCheckout('ZELLE'));
}

export function openCart() {
  cartModal.style.right = '0';
  document.getElementById('cart-overlay').style.display = 'block';
}

export function closeCart() {
  cartModal.style.right = '-400px';
  document.getElementById('cart-overlay').style.display = 'none';
}

function updateCartUI() {
  if (!cartItemsContainer) return;
  
  cartItemsContainer.innerHTML = '';
  let total = 0;
  let count = 0;

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `<p style="color: var(--color-text-muted); text-align: center; margin-top: 40px;" data-i18n="cart.empty">${t('cart.empty')}</p>`;
  } else {
    cart.forEach((item, index) => {
      total += item.price * item.qty;
      count += item.qty;
      
      const itemEl = document.createElement('div');
      itemEl.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding-bottom: 16px; margin-bottom: 16px; border-bottom: 1px solid var(--color-border);';
      itemEl.innerHTML = `
        <div>
          <h4 style="font-family: var(--font-heading); font-size: 14px;">${item.name}</h4>
          <span style="font-family: var(--font-mono); color: var(--color-gold); font-size: 12px;">$${item.price.toFixed(2)} x ${item.qty}</span>
        </div>
        <button onclick="window.removeFromCart(${index})" style="color: #d9534f; font-size: 1.2rem;">&times;</button>
      `;
      cartItemsContainer.appendChild(itemEl);
    });
  }

  cartTotalContainer.textContent = `$${total.toFixed(2)}`;
  if(cartCountBadge) cartCountBadge.textContent = count;
  
  // Re-apply translations for injected content if needed
  // applyTranslations(); 
}

window.removeFromCart = (index) => {
  cart.splice(index, 1);
  saveCart();
  updateCartUI();
};

// ==========================================
// E-COMMERCE BACKEND CONNECTOR STUBS
// ==========================================
async function processCheckout(method) {
  const tcAccepted = document.getElementById('tc-checkbox').checked;
  if (!tcAccepted) {
    alert(t('terms.must_accept'));
    return;
  }

  // Log T&C Acceptance
  const tcLog = {
    timestamp: new Date().toISOString(),
    ip: '127.0.0.1', // STUB: Should be captured by backend
    tc_version: "1.0",
    language: getLang(),
    accepted: true
  };
  console.log("Logged T&C Acceptance:", tcLog);
  // TO-DO: Send tcLog to database securely

  const orderPayload = {
    items: cart,
    method: method,
    language: getLang(),
    // STRIPE_WEBHOOK_URL: "https://..." (Configured securely on server)
  };

  console.log("Processing Order:", orderPayload);

  if (method === 'STRIPE') {
    // TO-DO: Replace with fetch('/api/create-checkout-session')
    alert("Redirecting to Stripe Hosted Checkout... (STUB)\n\nDeveloper: Insert Stripe API call here using the STRIPE_PRICE_ID mappings from the .env file.");
  } else if (method === 'ZELLE') {
    // ZELLE / CASH PENDING FLOW
    // TO-DO: Replace with fetch('/api/submit-pending-order')
    alert(t('order.pending_zelle') + "\n\n(STUB: PENDING_MANUAL_PAYMENT record created in DB. Automation email triggered to client and team.)");
    cart = [];
    saveCart();
    window.location.href = '/index.html';
  }
}

// Initialize on script load
document.addEventListener('DOMContentLoaded', initCart);
