// Server-renders the 20 major-Florida-city service-area pages (Miami to
// Tampa, both coasts, plus Orlando/Kissimmee) and the /areas.html hub,
// per request, in the requested language (?lang=es). This mirrors the
// dynamic-rendering pattern used for /store.html, /blog.html and
// /blog/<slug> (see storePage.js / blogArchivePage.js / blogPostPage.js)
// instead of shipping 20 pre-generated English-only static files, so a
// single data model (src/data/serviceAreas.js) drives both languages from
// one source of truth.
import { SERVICE_AREAS, BUSINESS } from '../../src/data/serviceAreas.js';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Localized chrome strings (nav, buttons, section labels) — kept in sync
// with the phrasing already used across the bilingual site (src/i18n.js)
// rather than inventing new terms for this one page type.
const STRINGS = {
  en: {
    navPackages: 'Packages', navPortfolio: 'Portfolio', navAreas: 'Service Areas',
    navStore: 'Patio Shopping', navBlog: 'Blog', navFinancing: 'Financing', navContact: 'Contact', navFaq: 'FAQ',
    login: 'Client Login', quote: 'Request a Quote', viewPackages: 'View Packages',
    whyChoose: 'Why', homeownersChoose: 'Homeowners Choose Us',
    studioNote1: 'Our design studio sits at',
    neighborhoodsTitle: 'Neighborhoods We Serve in',
    portfolioLine: 'Curious what a project actually looks like nearby? Browse our',
    portfolioLink: 'completed portfolio', andSee: 'for real installs, or see answers to common questions on our',
    faqLink: 'FAQ page',
    packagesTitle: 'Design Packages Available in',
    essential: 'Essential', essentialDesc: '2D floor plan, 3D renders & mood board.',
    signature: 'Signature', signatureDesc: 'Video consult, 4 photorealistic renders & specs.',
    masterPlan: 'Master Plan', masterPlanDesc: 'Site walk, full FF&E, itemized cost estimate.',
    seeFullPackages: 'See Full Package Details',
    faqsTitle: 'FAQs',
    nearbyTitle: 'Nearby Areas We Also Serve',
    seeAll: 'See all', serviceAreasWord: 'service areas',
    getStarted: 'Get Started', letsDesign: 'Let\u2019s Design Your', backyard: 'Backyard',
    freeConsult: 'Request a Free Consultation',
    servingLabel: 'Serving',
    heroTitlePrefix: 'Aluminum & Metal Pergolas, Outdoor Kitchens in',
    heroDesc: 'Custom aluminum pergolas, metal pergolas, modern outdoor kitchens and luxury gazebos, engineered for the Florida sun.',
    alsoServing: 'We also serve the surrounding area, including',
    hubLabel: 'Statewide Service Areas',
    hubTitle: 'Cities We Serve Across Florida',
    hubDesc: 'From our design studio in Hialeah Gardens, we design and install custom pergolas, outdoor kitchens and gazebos in',
    hubDescSuffix: 'major Florida cities spanning both coasts, from Miami to Tampa, including Orlando.',
    milesAway: 'mi away', zipWord: 'zip',
    infraTitle: 'We Build Across Florida',
    infraDesc: 'Our team travels to every city on this list to design and build projects on-site \u2014 we already have the crews, equipment and design infrastructure in place statewide, so distance never limits what we can take on.',
    footerCopy: '\u00a9 2026 South Florida Patio. All rights reserved.',
    footerPrivacy: 'Privacy Policy', footerTerms: 'Terms &amp; Conditions',
  },
  es: {
    navPackages: 'Paquetes', navPortfolio: 'Portafolio', navAreas: '\u00c1reas de Servicio',
    navStore: 'Tienda de Patios', navBlog: 'Blog', navFinancing: 'Financiamiento', navContact: 'Contacto', navFaq: 'Preguntas Frecuentes',
    login: 'Acceso Clientes', quote: 'Solicitar Cotizaci\u00f3n', viewPackages: 'Ver Paquetes',
    whyChoose: 'Por Qu\u00e9 los Propietarios de', homeownersChoose: 'Nos Eligen',
    studioNote1: 'Nuestro estudio de diseño está en',
    neighborhoodsTitle: 'Vecindarios que Atendemos en',
    portfolioLine: '¿Curioso por saber cómo luce un proyecto cercano? Explora nuestro',
    portfolioLink: 'portafolio completo', andSee: 'para ver instalaciones reales, o consulta respuestas a preguntas frecuentes en nuestra',
    faqLink: 'página de Preguntas Frecuentes',
    packagesTitle: 'Paquetes de Diseño Disponibles en',
    essential: 'Esencial', essentialDesc: 'Plano 2D, renders 3D y tablero de inspiración.',
    signature: 'Signature', signatureDesc: 'Consulta por video, 4 renders fotorrealistas y especificaciones.',
    masterPlan: 'Plan Maestro', masterPlanDesc: 'Visita al sitio, mobiliario completo, presupuesto detallado.',
    seeFullPackages: 'Ver Todos los Detalles de Paquetes',
    faqsTitle: 'Preguntas Frecuentes',
    nearbyTitle: 'Otras \u00c1reas Cercanas que Atendemos',
    seeAll: 'Ver las', serviceAreasWord: '\u00e1reas de servicio',
    getStarted: 'Comienza', letsDesign: 'Diseñemos el Patio de Tu Casa en', backyard: '',
    freeConsult: 'Solicitar una Consulta Gratuita',
    servingLabel: 'Sirviendo a',
    heroTitlePrefix: 'Pérgolas de Aluminio y Metal, Cocinas Exteriores en',
    heroDesc: 'Pérgolas de aluminio personalizadas, pérgolas metálicas, cocinas exteriores modernas y gazebos de lujo, diseñados para el sol de Florida.',
    alsoServing: 'También servimos a las áreas circundantes, incluyendo',
    hubLabel: '\u00c1reas de Servicio en Todo el Estado',
    hubTitle: 'Ciudades que Atendemos en Toda Florida',
    hubDesc: 'Desde nuestro estudio de diseño en Hialeah Gardens, diseñamos e instalamos pérgolas personalizadas, cocinas exteriores y gazebos en',
    hubDescSuffix: 'ciudades importantes de Florida en ambas costas, desde Miami hasta Tampa, incluyendo Orlando.',
    milesAway: 'mi de distancia', zipWord: 'código postal',
    infraTitle: 'Construimos en Toda Florida',
    infraDesc: 'Nuestro equipo viaja a cada una de estas ciudades para diseñar y construir proyectos en el sitio \u2014 ya contamos con los equipos, herramientas e infraestructura de diseño necesarios en todo el estado, así que la distancia nunca limita lo que podemos asumir.',
    footerCopy: '\u00a9 2026 South Florida Patio. Todos los derechos reservados.',
    footerPrivacy: 'Pol\u00edtica de Privacidad', footerTerms: 'T\u00e9rminos y Condiciones',
  },
};

// Service-model sentence per distance tier. Distance figures themselves are
// never shown to site visitors (see src/data/serviceAreas.js for the raw
// data, kept for internal reference / SEO structured data only) — client-
// facing copy instead emphasizes that our team travels to every one of
// these locations to build projects and already has the infrastructure in
// place to do so, regardless of how far the city is from our home studio.
const TIER_COPY = {
  core: {
    en: (a) => `Our team regularly builds projects near ${a.landmark} and knows the neighborhood well \u2014 we have the crews, equipment and design infrastructure in place for fast in-person site visits here.`,
    es: (a) => `Nuestro equipo construye proyectos con regularidad cerca de ${a.landmark_es || a.landmark} y conoce bien el vecindario \u2014 contamos con los equipos, herramientas e infraestructura de diseño necesarios para visitas rápidas en persona en esta zona.`,
  },
  regional: {
    en: (a) => `${a.name} is part of our expanded Florida service area \u2014 our team travels here to develop projects on a regular basis, and we have the design and installation infrastructure in place to support it, with consultations available by video call.`,
    es: (a) => `${a.name} forma parte de nuestra zona de servicio ampliada en Florida \u2014 nuestro equipo viaja hasta aquí para desarrollar proyectos de forma regular, y contamos con la infraestructura de diseño e instalación necesaria para respaldarlo, con consultas disponibles por videollamada.`,
  },
  expanded: {
    en: (a) => `${a.name} is part of our statewide Florida service area \u2014 our team travels here to develop projects, backed by the same design and installation infrastructure we use across the state. Design consultations happen by video call with photorealistic renders, with installation crews scheduled out to this region on a regular circuit.`,
    es: (a) => `${a.name} forma parte de nuestra zona de servicio estatal en Florida \u2014 nuestro equipo viaja hasta aquí para desarrollar proyectos, respaldado por la misma infraestructura de diseño e instalación que utilizamos en todo el estado. Las consultas de diseño se realizan por videollamada con renders fotorrealistas, y los equipos de instalación se programan en esta región de forma regular.`,
  },
};

function head(title, description, canonicalPath, lang, cssHref) {
  const canonical = lang === 'es' ? `https://southfloridapatio.com${canonicalPath}?lang=es` : `https://southfloridapatio.com${canonicalPath}`;
  const altEn = `https://southfloridapatio.com${canonicalPath}`;
  const altEs = `https://southfloridapatio.com${canonicalPath}?lang=es`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="keywords" content="aluminum pergola, metal pergola, modern pergola, aluminum patio, aluminum terrace, metal terrace, pérgola de aluminio, pérgola metálica, pérgola moderna, terraza de aluminio, terraza metálica, patio de aluminio" />
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="en" href="${altEn}" />
  <link rel="alternate" hreflang="es" href="${altEs}" />
  <link rel="alternate" hreflang="x-default" href="${altEn}" />
  <link rel="icon" type="image/png" href="/favicon.png" />
  <link rel="apple-touch-icon" href="/favicon.png" />

  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="https://southfloridapatio.com/og-image.png" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="South Florida Patio" />
  <meta property="og:locale" content="${lang === 'es' ? 'es_ES' : 'en_US'}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="https://southfloridapatio.com/og-image.png" />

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
}

function header(t, lang) {
  const langSuffix = lang === 'es' ? '?lang=es' : '';
  const home = lang === 'es' ? '/?lang=es' : '/';
  const contactHref = lang === 'es' ? '/?lang=es#contact' : '/#contact';
  return `  <header class="site-header" id="site-header">
    <div class="header-inner">
      <a href="${home}" class="logo">South Florida Patio</a>
      <nav class="main-nav">
        <a href="/areas.html${langSuffix}" class="nav-link" style="color: var(--color-gold);">${t.navAreas}</a>
        <a href="/store.html${langSuffix}" class="nav-link">${t.navStore}</a>
        <a href="/financing.html${langSuffix}" class="nav-link">${t.navFinancing}</a>
        <a href="${contactHref}" class="nav-link">${t.navContact}</a>
      </nav>
      <div class="header-actions">
        <a href="tel:${BUSINESS.phone}" class="header-phone">${BUSINESS.phoneDisplay}</a>
        <a href="/login.html" class="btn-client-login" id="nav-login-link">${t.login}</a>
      </div>
      <button class="mobile-menu-btn" aria-label="Open menu">
        <span></span><span></span><span></span>
      </button>
    </div>
  </header>

  <div class="mobile-menu-overlay">
    <nav class="mobile-nav">
      <a href="/areas.html${langSuffix}" class="mobile-nav-link">${t.navAreas}</a>
      <a href="/store.html${langSuffix}" class="mobile-nav-link">${t.navStore}</a>
      <a href="/financing.html${langSuffix}" class="mobile-nav-link">${t.navFinancing}</a>
      <a href="${contactHref}" class="mobile-nav-link">${t.navContact}</a>
      <a href="tel:${BUSINESS.phone}" class="mobile-nav-link mobile-nav-phone">${BUSINESS.phoneDisplay}</a>
    </nav>
  </div>`;
}

function footer(t, lang) {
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
        &nbsp;\u00b7&nbsp;
        <a href="tel:${BUSINESS.phone}" style="color: inherit;">${BUSINESS.phoneDisplay}</a>
      </address>
      <span class="footer-copy">${t.footerCopy}</span>
      <div class="footer-links">
        <a href="${packagesHref}">${t.navPackages}</a>
        <a href="${portfolioHref}">${t.navPortfolio}</a>
        <a href="/areas.html${langSuffix}">${t.navAreas}</a>
        <a href="/faq.html${langSuffix}">${t.navFaq}</a>
        <a href="/blog.html${langSuffix}">${t.navBlog}</a>
        <a href="${contactHref}">${t.navContact}</a>
        <a href="/privacy.html${langSuffix}">${t.footerPrivacy}</a>
        <a href="/terms.html${langSuffix}">${t.footerTerms}</a>
        <a href="https://www.instagram.com/southfloridapatio/" target="_blank" rel="noopener noreferrer">Instagram</a>
      </div>
    </div>
  </footer>`;
}

function scripts() {
  return `  <script type="module" src="/src/main.js"></script>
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
}

// Mirrors the ItemList pattern already used for the store catalog
// (server/lib/storePage.js) — the statewide /areas.html hub renders a grid
// of city links but previously shipped no structured data at all, leaving
// crawlers to infer the hub-to-city relationship purely from raw anchors.
function areaHubCollectionSchema(lang) {
  const isEs = lang === 'es';
  const itemListElement = SERVICE_AREAS.map((a, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `https://southfloridapatio.com/areas/${a.slug}.html${isEs ? '?lang=es' : ''}`,
    name: `${a.name}, FL`,
    // Distance is structured data for search engines only — never rendered
    // as visible on-page text (see TIER_COPY comment above for why).
    item: {
      '@type': 'City',
      name: `${a.name}, FL`,
      geo: { '@type': 'GeoCoordinates', distanceFromMiamiStudioMiles: a.distanceMi },
    },
  }));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: isEs ? 'Áreas de Servicio | South Florida Patio' : 'Service Areas | South Florida Patio',
    url: `https://southfloridapatio.com/areas.html${isEs ? '?lang=es' : ''}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: SERVICE_AREAS.length,
      itemListElement,
    },
  };
  return JSON.stringify(schema).replace(/<\/script/gi, '<\\/script');
}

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
    areaServed: { '@type': 'City', name: `${area.name}, FL` },
    url: `https://southfloridapatio.com/areas/${area.slug}.html`,
    priceRange: '$$-$$$',
  };
}

function faqSchema(area, lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: area.faqs.map((f) => ({
      '@type': 'Question',
      name: lang === 'es' ? (f.q_es || f.q) : f.q,
      acceptedAnswer: { '@type': 'Answer', text: lang === 'es' ? (f.a_es || f.a) : f.a },
    })),
  };
}

function nearbyAreasLinks(current, lang) {
  return current.nearby
    .map((slug) => SERVICE_AREAS.find((a) => a.slug === slug))
    .filter(Boolean)
    .map((a) => `<a href="/areas/${a.slug}.html${lang === 'es' ? '?lang=es' : ''}" class="nav-link" style="display:inline-block;margin:4px 10px 4px 0;">${a.name}</a>`)
    .join('\n            ');
}

function neighborhoodsList(area, lang) {
  const list = lang === 'es' ? (area.neighborhoods_es || area.neighborhoods) : area.neighborhoods;
  return list.map((n) => `<li style="margin-bottom: 6px;">${n}</li>`).join('\n        ');
}

function faqBlock(area, lang) {
  return area.faqs
    .map((f) => `      <div style="margin-bottom: 20px;">
        <h3 style="font-family: var(--font-display); font-size: 1.1rem; margin-bottom: 8px;">${lang === 'es' ? (f.q_es || f.q) : f.q}</h3>
        <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.7;">${lang === 'es' ? (f.a_es || f.a) : f.a}</p>
      </div>`)
    .join('\n');
}

export function renderAreaPage(area, lang = 'en', cssHref = '/src/style.css') {
  const t = STRINGS[lang] || STRINGS.en;
  const isEs = lang === 'es';
  const title = isEs
    ? `Pérgolas de Aluminio y Metal, Cocinas Exteriores en ${area.name}, FL | South Florida Patio`
    : `Aluminum & Metal Pergolas, Outdoor Kitchens in ${area.name}, FL | South Florida Patio`;
  const description = isEs
    ? `South Florida Patio diseña e instala pérgolas de aluminio personalizadas, cocinas exteriores modernas y gazebos para propietarios en ${area.name}, FL (código postal ${area.zip}) — a unas ${area.distanceMi} millas de nuestro estudio en Hialeah Gardens.`
    : `South Florida Patio designs and installs custom aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos for homeowners in ${area.name}, FL (zip ${area.zip}) — about ${area.distanceMi} miles from our Hialeah Gardens design studio.`;
  const schema = JSON.stringify(localBusinessSchema(area));
  const faqLdJson = JSON.stringify(faqSchema(area, lang));
  const blurb = isEs ? (area.blurb_es || area.blurb) : area.blurb;
  const localNote = isEs ? (area.localNote_es || area.localNote) : area.localNote;
  const tierSentence = (TIER_COPY[area.tier] || TIER_COPY.regional)[isEs ? 'es' : 'en'](area);
  const nearbyTowns = isEs ? (area.nearbyTowns_es || area.nearbyTowns) : area.nearbyTowns;
  const nearbyTownsText = (nearbyTowns || []).join(', ');

  return `${head(title, description, `/areas/${area.slug}.html`, lang, cssHref)}
<body class="page-service-area">
${header(t, lang)}

  <script type="application/ld+json">${schema}</script>
  <script type="application/ld+json">${faqLdJson}</script>

  <section class="section" style="padding-top: 150px; padding-bottom: 60px; background: linear-gradient(rgba(10,10,10,0.75), rgba(10,10,10,0.75)), url('/images/service-area-map.webp') center/cover no-repeat;">
    <div class="container text-center">
      <span class="section-label">${t.servingLabel} ${area.name}, FL ${area.zip}</span>
      <h1 class="scene-title" style="font-size: 3rem; margin-bottom: 20px; color: #fff;">${t.heroTitlePrefix} ${area.name}, FL</h1>
      <p style="max-width: 700px; margin: 0 auto 30px; color: rgba(255,255,255,0.85); font-family: var(--font-body);">
        ${t.heroDesc}
      </p>
      <div class="scene-cta" style="justify-content: center;">
        <a href="/${isEs ? '?lang=es' : ''}#contact" class="btn btn-gold">${t.quote}</a>
        <a href="/packages.html${isEs ? '?lang=es' : ''}" class="btn btn-outline">${t.viewPackages}</a>
      </div>
    </div>
  </section>

  <section class="section pt-0">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">${t.whyChoose} ${area.name} ${t.homeownersChoose}</h2>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; margin-bottom: 16px;">
        ${blurb}
      </p>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
        ${tierSentence}
      </p>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
        ${localNote}
      </p>
      ${nearbyTownsText ? `<p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">${t.alsoServing} ${nearbyTownsText}.</p>` : ''}
    </div>
  </section>

  <section class="section" style="background: var(--color-bg-secondary);">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">${t.neighborhoodsTitle} ${area.name}</h2>
      <ul style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; padding-left: 20px;">
        ${neighborhoodsList(area, lang)}
      </ul>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8; margin-top: 16px;">
        ${t.portfolioLine} <a href="/${isEs ? '?lang=es' : ''}#portfolio" style="color: var(--color-gold);">${t.portfolioLink}</a> ${t.andSee} <a href="/faq.html${isEs ? '?lang=es' : ''}" style="color: var(--color-gold);">${t.faqLink}</a>.
      </p>
    </div>
  </section>

  <section class="section pt-0">
    <div class="container text-center">
      <h2 class="section-title">${t.packagesTitle} ${area.name}</h2>
      <div class="packages-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; margin-top: 30px;">
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #C8B89A;">${t.essential}</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">${t.essentialDesc}</p>
          <span style="font-family: var(--font-mono); color: #C8B89A;">$350 \u2013 $450</span>
        </div>
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #3A7D44;">${t.signature}</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">${t.signatureDesc}</p>
          <span style="font-family: var(--font-mono); color: #3A7D44;">$550 \u2013 $750</span>
        </div>
        <div style="padding: 24px; border: 1px solid var(--color-border); border-radius: 12px;">
          <h3 style="font-family: var(--font-display); color: #4b8aca;">${t.masterPlan}</h3>
          <p style="font-size: 14px; color: var(--color-text-secondary); margin: 10px 0;">${t.masterPlanDesc}</p>
          <span style="font-family: var(--font-mono); color: #4b8aca;">$800 \u2013 $1,000</span>
        </div>
      </div>
      <a href="/packages.html${isEs ? '?lang=es' : ''}" class="btn btn-gold" style="margin-top: 30px; display: inline-block;">${t.seeFullPackages}</a>
    </div>
  </section>

  <section class="section" style="background: var(--color-bg-secondary);">
    <div class="container" style="max-width: 800px;">
      <h2 class="section-title">${area.name} ${t.faqsTitle}</h2>
${faqBlock(area, lang)}
    </div>
  </section>

  <section class="section pt-0">
    <div class="container">
      <h2 class="section-title text-center">${t.nearbyTitle}</h2>
      <div style="max-width: 900px; margin: 20px auto 0; text-align: center;">
            ${nearbyAreasLinks(area, lang)}
      </div>
      <p class="text-center" style="margin-top: 16px;">
        <a href="/areas.html${isEs ? '?lang=es' : ''}" class="nav-link">${t.seeAll} ${SERVICE_AREAS.length} ${t.serviceAreasWord} &rarr;</a>
      </p>
    </div>
  </section>

  <section class="contact section" id="contact">
    <div class="container text-center">
      <span class="section-label">${t.getStarted}</span>
      <h2 class="section-title">${t.letsDesign} ${area.name} ${t.backyard}</h2>
      <a href="/${isEs ? '?lang=es' : ''}#contact" class="btn btn-gold" style="margin-top: 20px; display: inline-block;">${t.freeConsult}</a>
    </div>
  </section>

${footer(t, lang)}
${scripts()}`;
}

export function renderAreaHubPage(lang = 'en', cssHref = '/src/style.css') {
  const t = STRINGS[lang] || STRINGS.en;
  const isEs = lang === 'es';
  const title = isEs
    ? '\u00c1reas de Servicio | South Florida Patio \u2014 Pérgolas de Aluminio y Metal en Toda Florida'
    : 'Service Areas | South Florida Patio \u2014 Aluminum & Metal Pergolas Across Florida';
  const description = isEs
    ? `South Florida Patio diseña y construye pérgolas de aluminio, cocinas exteriores modernas y gazebos en ${SERVICE_AREAS.length} ciudades de Florida, desde Miami hasta Tampa en ambas costas, incluyendo Orlando.`
    : `South Florida Patio designs and builds custom aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos across ${SERVICE_AREAS.length} major Florida cities spanning both coasts from Miami to Tampa, including Orlando.`;

  const cards = SERVICE_AREAS.map((a) => `
        <a href="/areas/${a.slug}.html${isEs ? '?lang=es' : ''}" style="display:block; padding: 24px; border: 1px solid var(--color-border); border-radius: 12px; text-decoration: none; color: inherit;">
          <h3 style="font-family: var(--font-display); color: var(--color-gold);">${a.name}, FL</h3>
          <p style="font-size: 13px; color: var(--color-text-muted); margin-top: 6px;">${t.zipWord} ${a.zip}</p>
        </a>`).join('\n');

  return `${head(title, description, '/areas.html', lang, cssHref)}
<body class="page-service-area">
${header(t, lang)}

  <script type="application/ld+json">${areaHubCollectionSchema(lang)}</script>

  <section class="section" style="padding-top: 150px; padding-bottom: 60px; text-align: center; background: linear-gradient(rgba(10,10,10,0.75), rgba(10,10,10,0.75)), url('/images/service-area-map.webp') center/cover no-repeat;">
    <div class="container">
      <span class="section-label">${t.hubLabel}</span>
      <h1 class="scene-title" style="font-size: 3rem; margin-bottom: 20px;">${t.hubTitle}</h1>
      <p style="max-width: 700px; margin: 0 auto; color: var(--color-text-secondary); font-family: var(--font-body);">
        ${t.hubDesc} ${SERVICE_AREAS.length} ${t.hubDescSuffix}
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

  <section class="section pt-0">
    <div class="container" style="max-width: 800px; text-align: center;">
      <h2 class="section-title">${t.infraTitle}</h2>
      <p style="font-family: var(--font-body); color: var(--color-text-secondary); line-height: 1.8;">
        ${t.infraDesc}
      </p>
    </div>
  </section>

${footer(t, lang)}
${scripts()}`;
}
