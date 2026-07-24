// Shared renderer for crawlable product detail pages (/store/<sku>.html).
// Used both by scripts/generate-product-pages.mjs (build-time, writes the
// static English file that ships in every deploy) and by server/index.js
// (request-time, for the `?lang=es` variant — see the /store/:slug route)
// so the English and Spanish outputs can never drift out of sync.
import { BUSINESS } from '../../src/data/serviceAreas.js';

const SITE = 'https://southfloridapatio.com';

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
  if (!url) return `${SITE}/og-image.png`;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const slugFor = (sku) => sku.toLowerCase();

// Small body-copy dictionary — this page's static chrome (labels, buttons,
// section headings) isn't wired into src/i18n.js since it's server-rendered
// per-product rather than client-toggled, so it needs its own EN/ES pairs.
const T = {
  en: {
    breadcrumbStore: 'Patio Shopping',
    inStock: 'In Stock',
    limitedStock: 'Limited Stock',
    comingSoon: 'Coming Soon',
    sku: 'SKU',
    addToCart: 'Add to Cart',
    notifyMe: 'Notify Me',
    viewInStore: 'View in Store',
    requestQuote: 'Request a Quote',
    compatibleAccessories: 'Compatible Accessories',
    relatedProducts: 'Related Products',
    navPackages: 'Packages',
    navPortfolio: 'Portfolio',
    navAreas: 'Service Areas',
    navStore: 'Patio Shopping',
    navBlog: 'Blog',
    navFinancing: 'Financing',
    navContact: 'Contact',
    navFaq: 'FAQ',
    clientLogin: 'Client Login',
    footerCopy: '© 2026 South Florida Patio. All rights reserved.',
    footerPrivacy: 'Privacy Policy',
    footerTerms: 'Terms & Conditions',
    instagram: 'Instagram',
  },
  es: {
    breadcrumbStore: 'Compras de Patio',
    inStock: 'En Stock',
    limitedStock: 'Stock Limitado',
    comingSoon: 'Próximamente',
    sku: 'SKU',
    addToCart: 'Agregar al Carrito',
    notifyMe: 'Avisarme',
    viewInStore: 'Ver en la Tienda',
    requestQuote: 'Solicitar Cotización',
    compatibleAccessories: 'Accesorios Compatibles',
    relatedProducts: 'Productos Relacionados',
    navPackages: 'Paquetes',
    navPortfolio: 'Portafolio',
    navAreas: 'Áreas de Servicio',
    navStore: 'Compras de Patio',
    navBlog: 'Blog',
    navFinancing: 'Financiamiento',
    navContact: 'Contacto',
    navFaq: 'Preguntas Frecuentes',
    clientLogin: 'Acceso de Cliente',
    footerCopy: '© 2026 South Florida Patio. Todos los derechos reservados.',
    footerPrivacy: 'Política de Privacidad',
    footerTerms: 'Términos y Condiciones',
    instagram: 'Instagram',
  },
};

const head = (title, description, canonicalPath, image, lang, cssHref = '/src/style.css') => {
  const enUrl = `${SITE}${canonicalPath}`;
  const esUrl = `${SITE}${canonicalPath}?lang=es`;
  const canonicalUrl = lang === 'es' ? esUrl : enUrl;
  const absImage = absoluteUrl(image);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <!-- Meta Pixel Code -->
  <script>
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '1643598053168828');
  fbq('track', 'PageView');
  </script>
  <noscript><img height="1" width="1" style="display:none"
  src="https://www.facebook.com/tr?id=1643598053168828&ev=PageView&noscript=1"
  /></noscript>
  <!-- End Meta Pixel Code -->
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escAttr(title)}</title>
  <meta name="description" content="${escAttr(description)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="en" href="${enUrl}" />
  <link rel="alternate" hreflang="es" href="${esUrl}" />
  <link rel="alternate" hreflang="x-default" href="${enUrl}" />
  <link rel="icon" type="image/png" href="/favicon.png" />
  <link rel="apple-touch-icon" href="/favicon.png" />

  <meta property="og:title" content="${escAttr(title)}" />
  <meta property="og:description" content="${escAttr(description)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${escAttr(absImage)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="South Florida Patio" />
  <meta property="og:locale" content="${lang === 'es' ? 'es_ES' : 'en_US'}" />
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
  <link rel="stylesheet" href="${cssHref}">
</head>`;
};

const header = (lang) => {
  const t = T[lang] || T.en;
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const home = lang === 'es' ? '/?lang=es' : '/';
  const portfolioHref = lang === 'es' ? '/?lang=es#portfolio' : '/#portfolio';
  const contactHref = lang === 'es' ? '/?lang=es#contact' : '/#contact';
  return `  <header class="site-header" id="site-header">
    <div class="header-inner">
      <a href="${home}" class="logo">South Florida Patio</a>
      <nav class="main-nav">
        <a href="/packages.html${langSuffix}" class="nav-link">${t.navPackages}</a>
        <a href="${portfolioHref}" class="nav-link">${t.navPortfolio}</a>
        <a href="/areas.html${langSuffix}" class="nav-link">${t.navAreas}</a>
        <a href="/store.html${langSuffix}" class="nav-link" style="color: var(--color-gold);">${t.navStore}</a>
        <a href="/blog.html${langSuffix}" class="nav-link">${t.navBlog}</a>
        <a href="/financing.html${langSuffix}" class="nav-link">${t.navFinancing}</a>
        <a href="${contactHref}" class="nav-link">${t.navContact}</a>
      </nav>
      <div class="header-actions">
        <a href="tel:${BUSINESS.phone}" class="header-phone">${BUSINESS.phoneDisplay}</a>
        <a href="/login.html" class="btn-client-login" id="nav-login-link">${t.clientLogin}</a>
      </div>
      <button class="mobile-menu-btn" aria-label="Open menu">
        <span></span><span></span><span></span>
      </button>
    </div>
  </header>

  <div class="mobile-menu-overlay">
    <nav class="mobile-nav">
      <a href="/packages.html${langSuffix}" class="mobile-nav-link">${t.navPackages}</a>
      <a href="${portfolioHref}" class="mobile-nav-link">${t.navPortfolio}</a>
      <a href="/areas.html${langSuffix}" class="mobile-nav-link">${t.navAreas}</a>
      <a href="/store.html${langSuffix}" class="mobile-nav-link">${t.navStore}</a>
      <a href="/blog.html${langSuffix}" class="mobile-nav-link">${t.navBlog}</a>
      <a href="/financing.html${langSuffix}" class="mobile-nav-link">${t.navFinancing}</a>
      <a href="${contactHref}" class="mobile-nav-link">${t.navContact}</a>
      <a href="tel:${BUSINESS.phone}" class="mobile-nav-link mobile-nav-phone">${BUSINESS.phoneDisplay}</a>
    </nav>
  </div>`;
};

const footer = (lang) => {
  const t = T[lang] || T.en;
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const home = lang === 'es' ? '/?lang=es' : '/';
  const packagesHref = lang === 'es' ? '/?lang=es#packages' : '/#packages';
  const portfolioHref = lang === 'es' ? '/?lang=es#portfolio' : '/#portfolio';
  const contactHref = lang === 'es' ? '/?lang=es#contact' : '/#contact';
  return `  <footer class="site-footer">
    <div class="container footer-inner">
      <a href="${home}" class="footer-logo">South Florida Patio</a>
      <address class="footer-copy" style="font-style: normal;">
        ${BUSINESS.address}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.zip}
        &nbsp;·&nbsp;
        <a href="tel:${BUSINESS.phone}" style="color: inherit;">${BUSINESS.phoneDisplay}</a>
      </address>
      <span class="footer-copy">${t.footerCopy}</span>
      <div class="footer-links">
        <a href="${packagesHref}">${t.navPackages}</a>
        <a href="${portfolioHref}">${t.navPortfolio}</a>
        <a href="/areas.html${langSuffix}">${t.navAreas}</a>
        <a href="/store.html${langSuffix}">${t.navStore}</a>
        <a href="/faq.html${langSuffix}">${t.navFaq}</a>
        <a href="/blog.html${langSuffix}">${t.navBlog}</a>
        <a href="${contactHref}">${t.navContact}</a>
        <a href="/privacy.html${langSuffix}">${t.footerPrivacy}</a>
        <a href="/terms.html${langSuffix}">${t.footerTerms}</a>
        <a href="https://www.instagram.com/southfloridapatio/" target="_blank" rel="noopener noreferrer">${t.instagram}</a>
      </div>
    </div>
  </footer>`;
};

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

function productSchema(p, lang) {
  const url = `${SITE}/store/${slugFor(p.id)}.html${lang === 'es' ? '?lang=es' : ''}`;
  const name = lang === 'es' ? (p.name_es || p.name_en) : p.name_en;
  const description = lang === 'es' ? (p.description_es || p.description_en) : p.description_en;
  return {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name,
    sku: p.id,
    description,
    url,
    image: (p.images || []).map((img) => `${SITE}${img}`),
    brand: { '@type': 'Brand', name: 'KoKoMo' },
    category: p.category,
    inLanguage: lang,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'USD',
      price: p.price,
      availability: availabilitySchema(p.status),
    },
  };
}

function breadcrumbSchema(p, lang, name) {
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const url = `${SITE}/store/${slugFor(p.id)}.html${langSuffix}`;
  const storeUrl = `${SITE}/store.html${langSuffix}`;
  const storeLabel = T[lang].breadcrumbStore;
  return {
    '@context': 'https://schema.org/',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: storeLabel, item: storeUrl },
      { '@type': 'ListItem', position: 2, name: p.category, item: storeUrl },
      { '@type': 'ListItem', position: 3, name, item: url },
    ],
  };
}

function relatedProducts(p, allProducts) {
  return allProducts
    .filter((o) => o.id !== p.id && o.category === p.category)
    .slice(0, 4);
}

function compatibleLinks(p, allProducts, lang) {
  if (!p.compatible_with || !p.compatible_with.length) return '';
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const links = p.compatible_with
    .map((sku) => {
      const match = allProducts.find((o) => o.id === sku);
      const label = match ? (lang === 'es' ? (match.name_es || match.name_en) : match.name_en) : sku;
      return `<a href="/store/${slugFor(sku)}.html${langSuffix}" class="pd-compat-chip" style="display:inline-block;margin:4px 8px 4px 0;padding:6px 12px;border:1px solid var(--color-border);border-radius:20px;font-size:13px;text-decoration:none;color:inherit;">${label}</a>`;
    })
    .join('\n            ');
  return `
      <h2 class="section-title" style="font-size: 1.4rem; margin-top: 40px;">${T[lang].compatibleAccessories}</h2>
      <div style="margin-top: 12px;">
            ${links}
      </div>`;
}

function relatedLinks(p, allProducts, lang) {
  const related = relatedProducts(p, allProducts);
  if (!related.length) return '';
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const cards = related
    .map((o) => {
      const name = lang === 'es' ? (o.name_es || o.name_en) : o.name_en;
      return `
        <a href="/store/${slugFor(o.id)}.html${langSuffix}" style="display:block; padding: 16px; border: 1px solid var(--color-border); border-radius: 12px; text-decoration: none; color: inherit;">
          <h3 style="font-family: var(--font-display); font-size: 1rem; color: var(--color-gold);">${escText(name)}</h3>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-top: 6px;">$${o.price.toFixed(2)}</p>
        </a>`;
    })
    .join('\n');
  return `
  <section class="section pt-0">
    <div class="container">
      <h2 class="section-title">${T[lang].relatedProducts}</h2>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 20px;">
        ${cards}
      </div>
    </div>
  </section>`;
}

// allProducts is needed for related/compatible-accessory cross-links, which
// need every product's localized name — pass the full catalog array.
export function renderProductPage(p, allProducts, lang = 'en', cssHref = '/src/style.css') {
  const t = T[lang] || T.en;
  const slug = slugFor(p.id);
  const name = lang === 'es' ? (p.name_es || p.name_en) : p.name_en;
  const description = lang === 'es' ? (p.description_es || p.description_en) : p.description_en;
  const title = `${name} | South Florida Patio Store`;
  const metaDescription = description.length > 155
    ? `${description.slice(0, 152)}...`
    : description;
  const mainImage = (p.images && p.images[0]) ? p.images[0] : '/og-image.png';
  const schema = JSON.stringify(productSchema(p, lang));
  const breadcrumbLdJson = JSON.stringify(breadcrumbSchema(p, lang, name));
  const gallery = (p.images || [])
    .map((img) => `<img src="${img}" alt="${escAttr(name)}" loading="lazy" style="width:100%;border-radius:12px;margin-bottom:12px;" />`)
    .join('\n        ');
  const price = `$${p.price.toFixed(2)}`;
  const statusLabel = p.status === 'coming_soon' ? t.comingSoon
    : p.status === 'limited_stock' ? t.limitedStock
    : t.inStock;
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const storeHref = `/store.html${langSuffix}`;
  const contactHref = lang === 'es' ? '/?lang=es#contact' : '/#contact';

  return `${head(title, metaDescription, `/store/${slug}.html`, mainImage, lang, cssHref)}
<body class="page-store">
${header(lang)}

  <script type="application/ld+json">${schema}</script>
  <script type="application/ld+json">${breadcrumbLdJson}</script>

  <section class="section" style="padding-top: 150px; padding-bottom: 60px;">
    <div class="container">
      <p style="font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px;">
        <a href="${storeHref}" style="color: inherit;">${t.breadcrumbStore}</a> / <a href="${storeHref}" style="color: inherit;">${escText(p.category)}</a> / ${escText(name)}
      </p>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 50px; align-items: flex-start;">
        <div>
          ${gallery}
        </div>
        <div>
          <span class="section-label">${p.category}</span>
          <h1 class="scene-title" style="font-size: 2.2rem; margin-bottom: 16px;">${escText(name)}</h1>
          <p style="font-family: var(--font-mono); font-size: 1.6rem; color: var(--color-gold); margin-bottom: 8px;">${price}</p>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px;">${statusLabel} · ${t.sku}: ${p.id}</p>
          <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
            ${escText(description)}
          </p>
          <div class="scene-cta" style="margin-top: 30px;">
            ${p.status === 'coming_soon' || p.cart_action === 'notify_me'
              ? `<button class="btn btn-gold" onclick="window.openNotifyModal && window.openNotifyModal('${p.id}','${escAttr(name)}')">${t.notifyMe}</button>`
              : `<button class="btn btn-gold" onclick="window.addToCart && window.addToCart('${p.id}','${escAttr(name)}',${p.price},'${mainImage}')">${t.addToCart} — ${price}</button>`
            }
            <a href="${contactHref}" class="btn btn-outline">${t.requestQuote}</a>
          </div>
          ${compatibleLinks(p, allProducts, lang)}
        </div>
      </div>
    </div>
  </section>
${relatedLinks(p, allProducts, lang)}

${footer(lang)}
${scripts()}`;
}
