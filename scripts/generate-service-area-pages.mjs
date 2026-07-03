// Generates static, self-contained HTML landing pages for each nearby
// service area (local SEO). Run with: node scripts/generate-service-area-pages.mjs
// Output: /areas/<slug>.html  +  /areas.html (hub/index page)

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { SERVICE_AREAS, BUSINESS } from '../src/data/serviceAreas.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const areasDir = join(root, 'areas');
mkdirSync(areasDir, { recursive: true });

const head = (title, description, canonicalPath) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta name="keywords" content="aluminum pergola, metal pergola, modern pergola, aluminum patio, aluminum terrace, metal terrace, pérgola de aluminio, pérgola metálica, pérgola moderna, terraza de aluminio, terraza metálica, patio de aluminio" />
  <link rel="canonical" href="https://southfloridapatio.com${canonicalPath}" />
  <link rel="icon" type="image/png" href="/favicon.png" />
  <link rel="apple-touch-icon" href="/favicon.png" />

  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="/og-image.png" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="South Florida Patio" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="/og-image.png" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Outfit:wght@300;400;500;600&family=Raleway:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <link href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap" rel="stylesheet" />
  <script src="/palette-loader.js"></script>
  <link rel="stylesheet" href="/src/style.css">
</head>`;

const header = (activeAreas = false) => `  <header class="site-header" id="site-header">
    <div class="header-inner">
      <a href="/" class="logo">South Florida Patio</a>
      <nav class="main-nav">
        <a href="/packages.html" class="nav-link">Packages</a>
        <a href="/#portfolio" class="nav-link">Portfolio</a>
        <a href="/areas.html" class="nav-link"${activeAreas ? ' style="color: var(--color-gold);"' : ''}>Service Areas</a>
        <a href="/store.html" class="nav-link">Patio Shopping</a>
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
        <a href="/faq.html">FAQ</a>
        <a href="/#contact">Contact</a>
        <a href="/privacy.html">Privacy Policy</a>
        <a href="/terms.html">Terms &amp; Conditions</a>
        <a href="https://www.instagram.com/southfloridapatio/" target="_blank" rel="noopener noreferrer">Instagram</a>
      </div>
    </div>
  </footer>`;

const scripts = () => `  <script type="module" src="/src/main.js"></script>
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
</body>
</html>
`;

function localBusinessSchema(area) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    name: BUSINESS.name,
    image: 'https://southfloridapatio.com/og-image.png',
    telephone: BUSINESS.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: BUSINESS.address,
      addressLocality: BUSINESS.city,
      addressRegion: BUSINESS.state,
      postalCode: BUSINESS.zip,
      addressCountry: 'US',
    },
    areaServed: {
      '@type': 'City',
      name: `${area.name}, FL`,
    },
    url: `https://southfloridapatio.com/areas/${area.slug}.html`,
    priceRange: '$$-$$$',
  };
}

function faqSchema(area) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: area.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.a,
      },
    })),
  };
}

function nearbyAreasLinks(current) {
  return current.nearby
    .map((slug) => SERVICE_AREAS.find((a) => a.slug === slug))
    .filter(Boolean)
    .map((a) => `<a href="/areas/${a.slug}.html" class="nav-link" style="display:inline-block;margin:4px 10px 4px 0;">${a.name}</a>`)
    .join('\n            ');
}

function neighborhoodsList(area) {
  return area.neighborhoods.map((n) => `<li style="margin-bottom: 6px;">${n}</li>`).join('\n        ');
}

function faqBlock(area) {
  return area.faqs
    .map(
      (f) => `      <div style="margin-bottom: 20px;">
        <h3 style="font-family: var(--font-display); font-size: 1.1rem; margin-bottom: 8px;">${f.q}</h3>
        <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.7;">${f.a}</p>
      </div>`
    )
    .join('\n');
}

function cityPageHTML(area) {
  const title = `Aluminum & Metal Pergolas, Outdoor Kitchens in ${area.name}, FL | South Florida Patio`;
  const description = `South Florida Patio designs and installs custom aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos for homeowners in ${area.name}, FL (zip ${area.zip}) — about ${area.distanceMi} miles from our Miami design studio.`;
  const schema = JSON.stringify(localBusinessSchema(area));
  const faqLdJson = JSON.stringify(faqSchema(area));

  return `${head(title, description, `/areas/${area.slug}.html`)}
<body class="page-service-area">
${header(true)}

  <script type="application/ld+json">${schema}</script>
  <script type="application/ld+json">${faqLdJson}</script>

  <section class="section" style="padding-top: 150px; padding-bottom: 60px; background: linear-gradient(rgba(10,10,10,0.75), rgba(10,10,10,0.75)), url('/images/service-area-map.png') center/cover no-repeat;">
    <div class="container text-center">
      <span class="section-label">Serving ${area.name}, FL ${area.zip}</span>
      <h1 class="scene-title" style="font-size: 3rem; margin-bottom: 20px; color: #fff;">Aluminum &amp; Metal Pergolas, Outdoor Kitchens in ${area.name}, FL</h1>
      <p style="max-width: 700px; margin: 0 auto 30px; color: rgba(255,255,255,0.85); font-family: var(--font-body);">
        Custom aluminum pergolas, metal pergolas, modern outdoor kitchens and luxury gazebos, engineered for the Florida sun and installed
        by the same team that serves our home base just ${area.distanceMi} miles away.
      </p>
      <div class="scene-cta" style="justify-content: center;">
        <a href="/#contact" class="btn btn-gold">Request a Quote</a>
        <a href="/packages.html" class="btn btn-outline">View Packages</a>
      </div>
    </div>
  </section>

  <section class="section pt-0">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">Why ${area.name} Homeowners Choose Us</h2>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; margin-bottom: 16px;">
        ${area.blurb}
      </p>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
        Our design studio sits at ${BUSINESS.address}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.zip} — about
        ${area.distanceMi} miles from ${area.name}, near ${area.landmark}. That proximity means faster site visits,
        local permitting knowledge, and a crew that already knows the neighborhood.
      </p>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
        ${area.localNote}
      </p>
    </div>
  </section>

  <section class="section" style="background: var(--color-bg-secondary);">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">Neighborhoods We Serve in ${area.name}</h2>
      <ul style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; padding-left: 20px;">
        ${neighborhoodsList(area)}
      </ul>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; margin-top: 16px;">
        Curious what a project actually looks like nearby? Browse our <a href="/#portfolio" style="color: var(--color-gold);">completed portfolio</a>
        for real installs, or see answers to common questions on our <a href="/faq.html" style="color: var(--color-gold);">FAQ page</a>.
      </p>
    </div>
  </section>

  <section class="section pt-0">
    <div class="container text-center">
      <h2 class="section-title">Design Packages Available in ${area.name}</h2>
      <div class="packages-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; margin-top: 30px;">
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #C8B89A;">Essential</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">2D floor plan, 3D renders &amp; mood board.</p>
          <span style="font-family: var(--font-mono); color: #C8B89A;">$350 – $450</span>
        </div>
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #3A7D44;">Signature</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">Video consult, 4 photorealistic renders &amp; specs.</p>
          <span style="font-family: var(--font-mono); color: #3A7D44;">$550 – $750</span>
        </div>
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #4b8aca;">Master Plan</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">Site walk, full FF&amp;E, itemized cost estimate.</p>
          <span style="font-family: var(--font-mono); color: #4b8aca;">$800 – $1,000</span>
        </div>
      </div>
      <a href="/packages.html" class="btn btn-gold" style="margin-top: 30px; display: inline-block;">See Full Package Details</a>
    </div>
  </section>

  <section class="section" style="background: var(--color-bg-secondary);">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">${area.name} FAQs</h2>
${faqBlock(area)}
    </div>
  </section>

  <section class="section pt-0">
    <div class="container">
      <h2 class="section-title text-center">Nearby Areas We Also Serve</h2>
      <div style="max-width: 900px; margin: 20px auto 0; text-align: center;">
            ${nearbyAreasLinks(area)}
      </div>
      <p class="text-center" style="margin-top: 16px;">
        <a href="/areas.html" class="nav-link">See all ${SERVICE_AREAS.length} service areas &rarr;</a>
      </p>
    </div>
  </section>

  <section class="contact section" id="contact">
    <div class="container text-center">
      <span class="section-label">Get Started</span>
      <h2 class="section-title">Let's Design Your ${area.name} Backyard</h2>
      <a href="/#contact" class="btn btn-gold" style="margin-top: 20px; display: inline-block;">Request a Free Consultation</a>
    </div>
  </section>

${footer()}
${scripts()}`;
}

function hubPageHTML() {
  const title = 'Service Areas | South Florida Patio — Aluminum & Metal Pergolas Near Miami';
  const description = `South Florida Patio designs and builds custom aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos across ${SERVICE_AREAS.length} cities near our Miami studio, including ${SERVICE_AREAS.slice(0, 3).map(a => a.name).join(', ')} and more.`;

  const cards = SERVICE_AREAS.map((a) => `
        <a href="/areas/${a.slug}.html" style="display:block; padding: 24px; border: 1px solid var(--color-border); border-radius: 12px; text-decoration: none; color: inherit;">
          <h3 style="font-family: var(--font-display); color: var(--color-gold);">${a.name}, FL</h3>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-top: 6px;">${a.distanceMi} mi away · zip ${a.zip}</p>
        </a>`).join('\n');

  return `${head(title, description, '/areas.html')}
<body class="page-service-area">
${header(true)}

  <section class="section" style="padding-top: 150px; padding-bottom: 60px; text-align: center; background: linear-gradient(rgba(10,10,10,0.75), rgba(10,10,10,0.75)), url('/images/service-area-map.png') center/cover no-repeat;">
    <div class="container">
      <span class="section-label">Local Service Areas</span>
      <h1 class="scene-title" style="font-size: 3rem; margin-bottom: 20px;">Cities We Serve Near Miami, FL</h1>
      <p style="max-width: 700px; margin: 0 auto; color: var(--color-text-secondary); font-family: var(--font-body);">
        From our design studio at ${BUSINESS.address}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.zip}, we build
        custom pergolas, outdoor kitchens and gazebos across ${SERVICE_AREAS.length} nearby cities and neighborhoods.
      </p>
    </div>
  </section>

  <section class="section pt-0">
    <div class="container">
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px;">
        ${cards}
      </div>
    </div>
  </section>

${footer()}
${scripts()}`;
}

for (const area of SERVICE_AREAS) {
  writeFileSync(join(areasDir, `${area.slug}.html`), cityPageHTML(area));
}
writeFileSync(join(root, 'areas.html'), hubPageHTML());

// Note: sitemap.xml is no longer generated statically here — it is served
// dynamically at runtime from GET /sitemap.xml (server/index.js), which
// includes static pages, service areas, store products (read from
// public/api/catalog.json), and published blog posts (DB-driven content
// that can't be known at build time).

console.log(`Generated ${SERVICE_AREAS.length} service-area pages + areas.html hub page.`);
