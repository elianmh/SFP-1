// Generates static, crawlable product detail pages for the store catalog.
// Run with: node scripts/generate-product-pages.mjs
// Output: /store/<slug>.html  (one per product row in the `products` table)
//
// Product data lives in Postgres (see server/schema.js), not in
// public/api/catalog.json — that file is only a one-time seed. storeInfo
// (currency, etc.) rarely changes and still lives in the static file.

import { writeFileSync, mkdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { BUSINESS } from '../src/data/serviceAreas.js';
import { query } from '../server/db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const storeDir = join(root, 'store');
mkdirSync(storeDir, { recursive: true });

const catalog = JSON.parse(readFileSync(join(root, 'public', 'api', 'catalog.json'), 'utf-8'));
const CURRENCY = catalog.storeInfo.currency;

const productsResult = await query(`SELECT * FROM products ORDER BY sort_order, id`);
const PRODUCTS = productsResult.rows.map((row) => ({
  id: row.id,
  name_en: row.name_en,
  name_es: row.name_es,
  category: row.category,
  subcategory: row.subcategory,
  price: Number(row.price),
  stripe_id: row.stripe_id,
  status: row.status,
  badge_color: row.badge_color,
  cart_action: row.cart_action,
  tags: row.tags || [],
  compatible_with: row.compatible_with || [],
  description_en: row.description_en,
  description_es: row.description_es,
  images: row.images || [],
  variant: row.variant || null,
}));

export const slugFor = (sku) => sku.toLowerCase();

const escAttr = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const escText = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const availabilitySchema = (status) => {
  if (status === 'coming_soon') return 'https://schema.org/PreOrder';
  if (status === 'active' || status === 'new') return 'https://schema.org/InStock';
  if (status === 'limited_stock') return 'https://schema.org/LimitedAvailability';
  return 'https://schema.org/OutOfStock';
};

const absoluteUrl = (url) => {
  if (!url) return 'https://southfloridapatio.com/og-image.png';
  if (/^https?:\/\//i.test(url)) return url;
  return `https://southfloridapatio.com${url.startsWith('/') ? '' : '/'}${url}`;
};

const head = (title, description, canonicalPath, image) => {
  const canonicalUrl = `https://southfloridapatio.com${canonicalPath}`;
  const absImage = absoluteUrl(image);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escAttr(title)}</title>
  <meta name="description" content="${escAttr(description)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="icon" type="image/png" href="/favicon.png" />
  <link rel="apple-touch-icon" href="/favicon.png" />

  <meta property="og:title" content="${escAttr(title)}" />
  <meta property="og:description" content="${escAttr(description)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${escAttr(absImage)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="South Florida Patio" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escAttr(title)}" />
  <meta name="twitter:description" content="${escAttr(description)}" />
  <meta name="twitter:image" content="${escAttr(absImage)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preconnect" href="https://api.fontshare.com" crossorigin />
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Outfit:wght@300;400;500;600&family=Raleway:wght@300;400;500;600;700&display=swap" onload="this.onload=null;this.rel='stylesheet'" />
  <link rel="preload" as="style" href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap" onload="this.onload=null;this.rel='stylesheet'" />
  <noscript>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Outfit:wght@300;400;500;600&family=Raleway:wght@300;400;500;600;700&display=swap" />
    <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap" />
  </noscript>
  <script src="/palette-loader.js"></script>
  <link rel="stylesheet" href="/src/style.css">
</head>`;
};

const header = () => `  <header class="site-header" id="site-header">
    <div class="header-inner">
      <a href="/" class="logo">South Florida Patio</a>
      <nav class="main-nav">
        <a href="/packages.html" class="nav-link">Packages</a>
        <a href="/#portfolio" class="nav-link">Portfolio</a>
        <a href="/areas.html" class="nav-link">Service Areas</a>
        <a href="/store.html" class="nav-link" style="color: var(--color-gold);">Patio Shopping</a>
        <a href="/blog.html" class="nav-link">Blog</a>
        <a href="/financing.html" class="nav-link">Financing</a>
        <a href="/#contact" class="nav-link">Contact</a>
      </nav>
      <div class="header-actions">
        <a href="tel:${BUSINESS.phone}" class="header-phone">${BUSINESS.phoneDisplay}</a>
        <a href="/login.html" class="btn-client-login" id="nav-login-link">Client Login</a>
      </div>
      <button class="mobile-menu-btn" aria-label="Open menu">
        <span></span><span></span><span></span>
      </button>
    </div>
  </header>

  <div class="mobile-menu-overlay">
    <nav class="mobile-nav">
      <a href="/packages.html" class="mobile-nav-link">Packages</a>
      <a href="/#portfolio" class="mobile-nav-link">Portfolio</a>
      <a href="/areas.html" class="mobile-nav-link">Service Areas</a>
      <a href="/store.html" class="mobile-nav-link">Patio Shopping</a>
      <a href="/blog.html" class="mobile-nav-link">Blog</a>
      <a href="/financing.html" class="mobile-nav-link">Financing</a>
      <a href="/#contact" class="mobile-nav-link">Contact</a>
      <a href="tel:${BUSINESS.phone}" class="mobile-nav-link mobile-nav-phone">${BUSINESS.phoneDisplay}</a>
    </nav>
  </div>`;

const footer = () => `  <footer class="site-footer">
    <div class="container footer-inner">
      <a href="/" class="footer-logo">South Florida Patio</a>
      <address class="footer-copy" style="font-style: normal;">
        ${BUSINESS.address}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.zip}
        &nbsp;·&nbsp;
        <a href="tel:${BUSINESS.phone}" style="color: inherit;">${BUSINESS.phoneDisplay}</a>
      </address>
      <span class="footer-copy">&copy; 2026 South Florida Patio. All rights reserved.</span>
      <div class="footer-links">
        <a href="/#packages">Packages</a>
        <a href="/#portfolio">Portfolio</a>
        <a href="/areas.html">Service Areas</a>
        <a href="/store.html">Patio Shopping</a>
        <a href="/faq.html">FAQ</a>
        <a href="/blog.html">Blog</a>
        <a href="/#contact">Contact</a>
        <a href="/privacy.html">Privacy Policy</a>
        <a href="/terms.html">Terms &amp; Conditions</a>
        <a href="https://www.instagram.com/southfloridapatio/" target="_blank" rel="noopener noreferrer">Instagram</a>
      </div>
    </div>
  </footer>`;

const scripts = () => `  <script type="module" src="/src/main.js"></script>
  <script type="module" src="/src/cart.js"></script>
  <script>
    (function() {
      fetch('/api/track/pageview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: location.pathname }),
      }).catch(() => {});
      const u = JSON.parse(localStorage.getItem('sfp_user') || 'null');
      const link = document.getElementById('nav-login-link');
      if (u && link) {
        link.textContent = u.role === 'admin' ? 'Admin Panel' : 'My Portal';
        link.href = u.role === 'admin' ? '/admin.html' : '/portal.html';
      }
    })();
  </script>
  <script src="https://widgets.leadconnectorhq.com/loader.js" data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js" data-widget-id="6a483f00c579066080d59166" data-source="WEB_USER"></script>

</body>
</html>
`;

function productSchema(p) {
  const url = `https://southfloridapatio.com/store/${slugFor(p.id)}.html`;
  return {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: p.name_en,
    sku: p.id,
    description: p.description_en,
    url,
    image: (p.images || []).map((img) => `https://southfloridapatio.com${img}`),
    brand: { '@type': 'Brand', name: 'KoKoMo' },
    category: p.category,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: CURRENCY,
      price: p.price,
      availability: availabilitySchema(p.status),
    },
  };
}

function breadcrumbSchema(p) {
  const url = `https://southfloridapatio.com/store/${slugFor(p.id)}.html`;
  return {
    '@context': 'https://schema.org/',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Patio Shopping', item: 'https://southfloridapatio.com/store.html' },
      { '@type': 'ListItem', position: 2, name: p.category, item: 'https://southfloridapatio.com/store.html' },
      { '@type': 'ListItem', position: 3, name: p.name_en, item: url },
    ],
  };
}

function relatedProducts(p) {
  return PRODUCTS
    .filter((o) => o.id !== p.id && o.category === p.category)
    .slice(0, 4);
}

function compatibleLinks(p) {
  if (!p.compatible_with || !p.compatible_with.length) return '';
  const links = p.compatible_with
    .map((sku) => {
      const match = PRODUCTS.find((o) => o.id === sku);
      const label = match ? match.name_en : sku;
      return `<a href="/store/${slugFor(sku)}.html" class="pd-compat-chip" style="display:inline-block;margin:4px 8px 4px 0;padding:6px 12px;border:1px solid var(--color-border);border-radius:20px;font-size:13px;text-decoration:none;color:inherit;">${label}</a>`;
    })
    .join('\n            ');
  return `
      <h2 class="section-title" style="font-size: 1.4rem; margin-top: 40px;">Compatible Accessories</h2>
      <div style="margin-top: 12px;">
            ${links}
      </div>`;
}

function relatedLinks(p) {
  const related = relatedProducts(p);
  if (!related.length) return '';
  const cards = related
    .map((o) => `
        <a href="/store/${slugFor(o.id)}.html" style="display:block; padding: 16px; border: 1px solid var(--color-border); border-radius: 12px; text-decoration: none; color: inherit;">
          <h3 style="font-family: var(--font-display); font-size: 1rem; color: var(--color-gold);">${o.name_en}</h3>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-top: 6px;">$${o.price.toFixed(2)}</p>
        </a>`)
    .join('\n');
  return `
  <section class="section pt-0">
    <div class="container">
      <h2 class="section-title">Related Products</h2>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 20px;">
        ${cards}
      </div>
    </div>
  </section>`;
}

function productPageHTML(p) {
  const slug = slugFor(p.id);
  const title = `${p.name_en} | South Florida Patio Store`;
  const description = p.description_en.length > 155
    ? `${p.description_en.slice(0, 152)}...`
    : p.description_en;
  const mainImage = (p.images && p.images[0]) ? p.images[0] : '/og-image.png';
  const schema = JSON.stringify(productSchema(p));
  const breadcrumbLdJson = JSON.stringify(breadcrumbSchema(p));
  const gallery = (p.images || [])
    .map((img) => `<img src="${img}" alt="${escAttr(p.name_en)}" loading="lazy" style="width:100%;border-radius:12px;margin-bottom:12px;" />`)
    .join('\n        ');
  const price = `$${p.price.toFixed(2)}`;
  const statusLabel = p.status === 'coming_soon' ? 'Coming Soon'
    : p.status === 'limited_stock' ? 'Limited Stock'
    : 'In Stock';

  return `${head(title, description, `/store/${slug}.html`, mainImage)}
<body class="page-store">
${header()}

  <script type="application/ld+json">${schema}</script>
  <script type="application/ld+json">${breadcrumbLdJson}</script>

  <section class="section" style="padding-top: 150px; padding-bottom: 60px;">
    <div class="container">
      <p style="font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px;">
        <a href="/store.html" style="color: inherit;">Patio Shopping</a> / <a href="/store.html" style="color: inherit;">${escText(p.category)}</a> / ${escText(p.name_en)}
      </p>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 50px; align-items: flex-start;">
        <div>
          ${gallery}
        </div>
        <div>
          <span class="section-label">${p.category}</span>
          <h1 class="scene-title" style="font-size: 2.2rem; margin-bottom: 16px;">${escText(p.name_en)}</h1>
          <p style="font-family: var(--font-mono); font-size: 1.6rem; color: var(--color-gold); margin-bottom: 8px;">${price}</p>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px;">${statusLabel} · SKU: ${p.id}</p>
          <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
            ${escText(p.description_en)}
          </p>
          <div class="scene-cta" style="margin-top: 30px;">
            <a href="/store.html" class="btn btn-gold">View in Store</a>
            <a href="/#contact" class="btn btn-outline">Request a Quote</a>
          </div>
          ${compatibleLinks(p)}
        </div>
      </div>
    </div>
  </section>
${relatedLinks(p)}

${footer()}
${scripts()}`;
}

for (const p of PRODUCTS) {
  writeFileSync(join(storeDir, `${slugFor(p.id)}.html`), productPageHTML(p));
}

console.log(`Generated ${PRODUCTS.length} product detail pages in /store/.`);
