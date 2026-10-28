import { readFileSync } from 'node:fs';
const SITE = 'https://southfloridapatio.com';
function furnitureCartModule() {
  if (process.env.NODE_ENV !== 'production') return '/src/furnitureCart.js';
  const manifest = JSON.parse(readFileSync(new URL('../../dist/.vite/manifest.json', import.meta.url), 'utf8'));
  const file = manifest['src/furnitureCart.js']?.file;
  if (!file) throw new Error('Furniture cart bundle is missing from the build manifest.');
  return `/${file}`;
}

const TEXT = {
  en: {
    eyebrow: 'South Florida Patio · Outdoor living',
    home: 'Home',
    appliances: 'Appliances',
    furniture: 'Furniture',
    financing: 'Financing',
    contact: 'Contact',
    login: 'Login',
    language: 'ES',
    heroKicker: 'The teak collection',
    heroTitle: 'A slower kind of<br>outdoor living.',
    heroBody: 'Considered teak furniture for long lunches, salt air, and the everyday rituals of a Florida patio.',
    introKicker: 'Made for the open air',
    introTitle: 'A place to gather.<br>A little more room to stay.',
    introBody: 'Explore enduring forms in natural teak, selected to bring warmth and ease to life outside.',
    search: 'Search the collection',
    searchPlaceholder: 'Try “dining” or “lounge”',
    category: 'Collection',
    allCategories: 'All furniture',
    sort: 'Sort by',
    featured: 'Featured',
    sortName: 'Name',
    sortNewest: 'Recently added',
    apply: 'Apply filters',
    resultSingular: 'piece',
    resultPlural: 'pieces',
    showing: 'Showing',
    of: 'of',
    explore: 'Explore piece',
    emptyTitle: 'A quiet moment between collections.',
    emptyBody: 'No pieces match those filters. Try another search or view the full collection.',
    clear: 'View all furniture',
    editorialKicker: 'The material',
    editorialTitle: 'A natural fit for the Florida sun.',
    editorialBody: 'Teak has long belonged outdoors. Its rich grain and naturally weather-ready character bring an honest, lasting warmth to the patio.',
    showroomCta: 'Visit our showroom',
    back: 'Furniture collection',
    material: 'Material',
    dimensions: 'Available sizes',
    chooseSize: 'Select a size',
    quantity: 'Quantity',
    inquiryTitle: 'Make it yours.',
    inquiryNote: 'Our team will contact you to confirm pricing and availability.',
    name: 'Your name',
    email: 'Email address',
    zip: 'ZIP code',
    message: 'A note for our team',
    messagePlaceholder: 'Tell us a little about your patio or project.',
    submit: 'Contact Us to Order',
    submitting: 'Sending request…',
    success: 'Thank you. Our team will be in touch shortly.',
    error: 'We could not send your request. Please try again.',
    unavailable: 'This item is not available right now.',
    footerLine: 'Outdoor living, thoughtfully considered.',
    showroomLabel: 'South Florida Patio showroom',
    copyright: '© South Florida Patio',
    detailTitle: 'Teak outdoor furniture',
    detailDescription: 'Explore the South Florida Patio teak furniture collection. Request information about sizes, pricing, and availability.',
  },
  es: {
    eyebrow: 'South Florida Patio · Vida al aire libre',
    home: 'Inicio',
    appliances: 'Electrodomésticos',
    furniture: 'Muebles',
    financing: 'Financiamiento',
    contact: 'Contacto',
    login: 'Ingresar',
    language: 'EN',
    heroKicker: 'La colección de teca',
    heroTitle: 'Una forma más<br>serena de vivir afuera.',
    heroBody: 'Muebles de teca para sobremesas largas, brisa salada y los rituales cotidianos del patio en Florida.',
    introKicker: 'Hecho para el aire libre',
    introTitle: 'Un lugar para reunirse.<br>Y quedarse un poco más.',
    introBody: 'Descubra diseños perdurables en teca natural, elegidos para aportar calidez y comodidad a la vida exterior.',
    search: 'Buscar en la colección',
    searchPlaceholder: 'Busque por nombre o referencia',
    category: 'Colección',
    allCategories: 'Todos los muebles',
    sort: 'Ordenar por',
    featured: 'Destacados',
    sortName: 'Nombre',
    sortNewest: 'Recién añadidos',
    apply: 'Aplicar filtros',
    resultSingular: 'pieza',
    resultPlural: 'piezas',
    showing: 'Mostrando',
    of: 'de',
    explore: 'Ver pieza',
    emptyTitle: 'Una pausa entre colecciones.',
    emptyBody: 'No encontramos piezas con esos filtros. Pruebe otra búsqueda o vea toda la colección.',
    clear: 'Ver todos los muebles',
    editorialKicker: 'El material',
    editorialTitle: 'Natural bajo el sol de Florida.',
    editorialBody: 'La teca siempre ha pertenecido al exterior. Su veta rica y su carácter naturalmente resistente al clima aportan una calidez auténtica y duradera al patio.',
    showroomCta: 'Visite nuestra sala de exhibición',
    back: 'Colección de muebles',
    material: 'Material',
    dimensions: 'Tamaños disponibles',
    chooseSize: 'Seleccione un tamaño',
    quantity: 'Cantidad',
    inquiryTitle: 'Hágalo suyo.',
    inquiryNote: 'Nuestro equipo se comunicará con usted para confirmar el precio y la disponibilidad.',
    name: 'Su nombre',
    email: 'Correo electrónico',
    zip: 'Código postal',
    message: 'Un mensaje para nuestro equipo',
    messagePlaceholder: 'Cuéntenos un poco sobre su patio o proyecto.',
    submit: 'Contáctenos para ordenar',
    submitting: 'Enviando solicitud…',
    success: 'Gracias. Nuestro equipo se comunicará pronto.',
    error: 'No pudimos enviar su solicitud. Inténtelo de nuevo.',
    unavailable: 'Este artículo no está disponible en este momento.',
    footerLine: 'Espacios exteriores, pensados con cuidado.',
    showroomLabel: 'Sala de exhibición de South Florida Patio',
    copyright: '© South Florida Patio',
    detailTitle: 'Muebles de exterior de teca',
    detailDescription: 'Descubra la colección de muebles de teca de South Florida Patio. Solicite información sobre tamaños, precios y disponibilidad.',
  },
};

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const validLang = (lang) => lang === 'es' ? 'es' : 'en';
const productText = (product, field, lang) => (
  field === 'category' ? categoryName(product?.category, lang) : lang === 'es'
    ? (product?.[`${field}_es`] || product?.[field] || '')
    : (product?.[field] || '')
);
const imageList = (product) => (
  Array.isArray(product?.images) ? product.images.filter((image) => typeof image === 'string' && image.trim()) : []
);
const absoluteImage = (image) => {
  if (!image) return `${SITE}/og-image.png`;
  return /^https?:\/\//i.test(image) ? image : `${SITE}${image.startsWith('/') ? '' : '/'}${image}`;
};
const furniturePath = (lang, query = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  if (lang === 'es') params.set('lang', 'es');
  const suffix = params.toString();
  return `/furniture${suffix ? `?${suffix}` : ''}`;
};
const detailPath = (product, lang) => `/furniture/${encodeURIComponent(String(product.id))}${lang === 'es' ? '?lang=es' : ''}`;
const alternateDetailPath = (product, lang) => `${SITE}${detailPath(product, lang)}`;
const link = (href, label, attrs = '') => `<a href="${esc(href)}"${attrs}>${label}</a>`;

function header(lang, current = 'furniture', languageHref = furniturePath(lang === 'en' ? 'es' : 'en')) {
  const t = TEXT[lang];
  const localized = path => lang === 'es' ? `${path}?lang=es` : path;
  return `<div class="furn-topline">${esc(t.eyebrow)}</div>
  <header class="furn-header">
    <div class="furn-header-inner">
      <a class="furn-brand" href="${localized('/')}" aria-label="South Florida Patio"><img src="/logo-hero.webp" alt="South Florida Patio"></a>
      <nav class="furn-nav" aria-label="${lang === 'es' ? 'Navegación principal' : 'Main navigation'}">
        ${link(localized('/'), esc(t.home))}
        ${link(localized('/store.html'), esc(t.appliances))}
        ${link(furniturePath(lang), esc(t.furniture), current === 'furniture' ? ' aria-current="page"' : '')}
        ${link(localized('/financing.html'), esc(t.financing))}
        ${link(lang === 'es' ? '/?lang=es#contact' : '/#contact', esc(t.contact))}
      </nav>
      <div class="furn-actions">
        <button type="button" id="cart-btn" class="furn-cart-btn" aria-label="${lang === 'es' ? 'Abrir carrito' : 'Open cart'}">${lang === 'es' ? 'Carrito' : 'Cart'} (<span id="cart-count">0</span>)</button>
        <a class="furn-lang" href="${esc(languageHref)}" lang="${lang === 'en' ? 'es' : 'en'}" aria-label="${lang === 'en' ? 'Ver en español' : 'View in English'}">${esc(t.language)}</a>
        ${link('/login.html', esc(t.login))}
      </div>
    </div>
  </header>`;
}

function footer(lang) {
  const t = TEXT[lang];
  return `<section class="furn-showroom">
    <p>${esc(t.showroomLabel)}</p>
    <address>10990 NW 138 St, Hialeah Gardens, FL 33018</address>
  </section>
  <footer class="furn-footer">
    <div class="furn-footer-inner">
      <a class="furn-footer-brand" href="/">South Florida Patio</a>
      <nav class="furn-footer-nav" aria-label="${lang === 'es' ? 'Navegación de pie de página' : 'Footer navigation'}">
        ${link(`/store.html${lang === 'es' ? '?lang=es' : ''}`, esc(t.appliances))}
        ${link(furniturePath(lang), esc(t.furniture))}
        ${link(`/financing.html${lang === 'es' ? '?lang=es' : ''}`, esc(t.financing))}
        ${link(lang === 'es' ? '/?lang=es#contact' : '/#contact', esc(t.contact))}
      </nav>
      <small>${esc(t.footerLine)} · ${esc(t.copyright)}</small>
    </div>
  </footer>`;
}

function documentPage({ lang, title, description, canonical, image, body, schema, alternates }) {
  const alternatesMarkup = alternates ? `
    <link rel="alternate" hreflang="en" href="${esc(alternates.en)}">
    <link rel="alternate" hreflang="es" href="${esc(alternates.es)}">
    <link rel="alternate" hreflang="x-default" href="${esc(alternates.en)}">` : '';
  const ld = schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="${esc(canonical)}">
  ${alternatesMarkup}
  <link rel="icon" type="image/png" href="/favicon.png">
  <link rel="apple-touch-icon" href="/favicon.png">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="South Florida Patio">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <link rel="stylesheet" href="/furniture.css">
  <script defer src="/furniture.js"></script>
  <script type="module" src="${furnitureCartModule()}"></script>
  ${ld}
</head>
<body class="furniture-page">${body}</body>
</html>`;
}

function categoryName(category, lang) {
  const value = typeof category === 'string' ? category : category?.category || '';
  const spanish = {
    'Lounge Chairs': 'Sillones de exterior', 'Dining Tables': 'Mesas de comedor',
    'Sofas & Loveseats': 'Sofás', 'Ottomans': 'Otomanas', 'Coffee Tables': 'Mesas de centro',
    'Dining Chairs': 'Sillas de comedor', 'Chaise Lounges': 'Tumbonas',
    'Sectionals': 'Sofás modulares', 'Side Tables': 'Mesas auxiliares',
    'Other': 'Otros', 'Bar Tables': 'Mesas de bar', 'Bar & Counter Stools': 'Taburetes',
  };
  return lang === 'es' ? category?.category_es || spanish[value] || value : value;
}

function productCard(product, lang, index) {
  const t = TEXT[lang];
  const name = productText(product, 'name', lang) || t.detailTitle;
  const category = productText(product, 'category', lang);
  const material = productText(product, 'material', lang);
  const image = imageList(product)[0];
  const url = detailPath(product, lang);
  return `<article class="furn-card">
    <a class="furn-card-image-link" href="${esc(url)}" aria-label="${esc(`${t.explore}: ${name}`)}">
      ${image ? `<img class="furn-card-image" src="${esc(image)}" alt="${esc(name)}" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>` : `<div class="furn-card-image" role="img" aria-label="${esc(name)}"></div>`}
    </a>
    <div class="furn-card-info">
      ${category ? `<p class="furn-card-category">${esc(category)}</p>` : ''}
      <h2 class="furn-card-title"><a href="${esc(url)}">${esc(name)}</a></h2>
      ${material ? `<p class="furn-card-material">${esc(material)}</p>` : ''}
      <a class="furn-card-link" href="${esc(url)}">${esc(t.explore)} <span aria-hidden="true">→</span></a>
      <div class="furn-cart-action"><button type="button" class="furn-button" data-furniture-add="${esc(product.id)}">${lang === 'es' ? 'Agregar al carrito' : 'Add to cart'}</button><small>${lang === 'es' ? 'Precio: consultar con la tienda' : 'Price: consult with the store'}${product.variants?.length > 1 ? `<br><a href="${esc(url)}#furn-variant">${lang === 'es' ? 'Tamaño 1 seleccionado · Cambiar tamaño' : 'Size 1 selected · Change size'}</a>` : ''}</small><p data-cart-notice role="status"></p></div>
    </div>
  </article>`;
}

function pagination(data, query, lang) {
  const pages = Math.max(1, Number(data.pages) || 1);
  const page = Math.min(pages, Math.max(1, Number(data.page) || 1));
  if (pages < 2) return '';
  const hrefFor = (number) => furniturePath(lang, { ...query, page: number });
  const prevLabel = lang === 'es' ? 'Anterior' : 'Previous';
  const nextLabel = lang === 'es' ? 'Siguiente' : 'Next';
  let items = '';
  if (page > 1) items += `<a href="${esc(hrefFor(page - 1))}" rel="prev" aria-label="${prevLabel}">←</a>`;
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i += 1) {
    items += i === page
      ? `<span class="is-current" aria-current="page">${i}</span>`
      : `<a href="${esc(hrefFor(i))}">${i}</a>`;
  }
  if (page < pages) items += `<a href="${esc(hrefFor(page + 1))}" rel="next" aria-label="${nextLabel}">→</a>`;
  return `<nav class="furn-pagination" aria-label="${lang === 'es' ? 'Paginación' : 'Pagination'}">${items}</nav>`;
}

export function renderFurnitureCatalog(data = {}, lang = 'en') {
  lang = validLang(lang);
  const t = TEXT[lang];
  const query = data.query || {};
  const products = Array.isArray(data.products) ? data.products : [];
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const total = Math.max(0, Number(data.total) || 0);
  const currentPage = Math.max(1, Number(data.page) || 1);
  const firstImage = products.map((product) => imageList(product)[0]).find(Boolean);
  const heroImage = firstImage || '/logo-hero.webp';
  const categoryOptions = categories.map((item) => {
    const value = typeof item === 'string' ? item : item?.category;
    const label = categoryName(item, lang);
    const count = typeof item === 'object' ? ` (${Number(item.count) || 0})` : '';
    return `<option value="${esc(value)}"${String(query.category || '') === String(value || '') ? ' selected' : ''}>${esc(label)}${count}</option>`;
  }).join('');
  const resultStart = total ? (currentPage - 1) * 24 + 1 : 0;
  const resultEnd = Math.min(total, (currentPage - 1) * 24 + products.length);
  const title = lang === 'es' ? 'Muebles de Teca para Exterior | South Florida Patio' : 'Teak Outdoor Furniture | South Florida Patio';
  const description = lang === 'es'
    ? 'Descubra muebles de exterior de teca seleccionados para patios en Florida. Explore la colección y solicite información.'
    : 'Discover considered teak outdoor furniture selected for Florida patios. Explore the collection and request details.';
  const canonical = `${SITE}/furniture${lang === 'es' ? '?lang=es' : ''}`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: canonical,
    inLanguage: lang,
    image: absoluteImage(heroImage),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: total,
      itemListElement: products.map((product, index) => ({
        '@type': 'ListItem',
        position: (currentPage - 1) * 24 + index + 1,
        url: alternateDetailPath(product, lang),
        name: productText(product, 'name', lang),
      })),
    },
  };
  const oppositeLang = lang === 'en' ? 'es' : 'en';
  const langQuery = {
    q: query.q,
    category: query.category,
    sort: query.sort,
    page: data.page,
  };
  const body = `${header(lang, 'furniture', furniturePath(oppositeLang, langQuery))}
  <main>
    <section class="furn-hero">
      <img class="furn-hero-image" src="${esc(heroImage)}" alt="" fetchpriority="high">
      <div class="furn-hero-copy">
        <p class="furn-eyebrow">${esc(t.heroKicker)}</p>
        <h1>${t.heroTitle}</h1>
        <p>${esc(t.heroBody)}</p>
      </div>
    </section>
    <section class="furn-wrap" aria-labelledby="collection-intro">
      <div class="furn-intro">
        <div><p class="furn-eyebrow">${esc(t.introKicker)}</p><h2 id="collection-intro">${t.introTitle}</h2></div>
        <p class="furn-intro-note">${esc(t.introBody)}</p>
      </div>
      <div class="furn-controls">
        <form class="furn-filter-form" method="get" action="/furniture">
          <input type="hidden" name="lang" value="${lang}">
          <div class="furn-field"><label for="furn-q">${esc(t.search)}</label><input id="furn-q" name="q" type="search" value="${esc(query.q || '')}" placeholder="${esc(t.searchPlaceholder)}"></div>
          <div class="furn-field"><label for="furn-category">${esc(t.category)}</label><select id="furn-category" name="category"><option value="">${esc(t.allCategories)}</option>${categoryOptions}</select></div>
          <div class="furn-field"><label for="furn-sort">${esc(t.sort)}</label><select id="furn-sort" name="sort">
            <option value="featured"${(!query.sort || query.sort === 'featured') ? ' selected' : ''}>${esc(t.featured)}</option>
            <option value="name"${query.sort === 'name' ? ' selected' : ''}>${esc(t.sortName)}</option>
            <option value="newest"${query.sort === 'newest' ? ' selected' : ''}>${esc(t.sortNewest)}</option>
          </select></div>
          <button class="furn-button" type="submit">${esc(t.apply)} <span aria-hidden="true">→</span></button>
        </form>
      </div>
      <div class="furn-results-line"><span>${esc(t.showing)} ${resultStart}–${resultEnd} ${esc(t.of)} ${total} ${esc(total === 1 ? t.resultSingular : t.resultPlural)}</span>${query.q || query.category ? `<a href="${esc(furniturePath(lang))}">${esc(t.clear)}</a>` : ''}</div>
      ${products.length
        ? `<div class="furn-grid">${products.map((product, index) => productCard(product, lang, index)).join('')}</div>${pagination(data, query, lang)}`
        : `<div class="furn-empty"><p class="furn-eyebrow">${esc(t.heroKicker)}</p><h2>${esc(t.emptyTitle)}</h2><p>${esc(t.emptyBody)}</p><a class="furn-button" href="${esc(furniturePath(lang))}">${esc(t.clear)}</a></div>`}
      <section class="furn-editorial">
        <img class="furn-editorial-image" src="${esc(imageList(products[0])[1] || firstImage || heroImage)}" alt="" loading="lazy">
        <div class="furn-editorial-copy"><p class="furn-eyebrow">${esc(t.editorialKicker)}</p><h2>${esc(t.editorialTitle)}</h2><p>${esc(t.editorialBody)}</p><a class="furn-card-link" href="/#contact">${esc(t.showroomCta)} <span aria-hidden="true">→</span></a></div>
      </section>
    </section>
  </main>
  ${footer(lang)}`;
  return documentPage({
    lang, title, description, canonical, image: absoluteImage(heroImage), body, schema,
    alternates: { en: `${SITE}/furniture`, es: `${SITE}/furniture?lang=es` },
  });
}

export function renderFurnitureDetail(product, lang = 'en') {
  lang = validLang(lang);
  const t = TEXT[lang];
  if (!product) {
    const title = lang === 'es' ? 'Mueble no encontrado | South Florida Patio' : 'Furniture item not found | South Florida Patio';
    const body = `${header(lang)}<main class="furn-wrap furn-detail-fallback"><p class="furn-eyebrow">${esc(t.furniture)}</p><h1>${esc(t.emptyTitle)}</h1><p>${esc(t.emptyBody)}</p>${link(furniturePath(lang), esc(t.clear), ' class="furn-button"')}</main>${footer(lang)}`;
    return documentPage({ lang, title, description: t.detailDescription, canonical: `${SITE}/furniture`, image: `${SITE}/og-image.png`, body });
  }
  const name = productText(product, 'name', lang) || t.detailTitle;
  const description = productText(product, 'description', lang) || t.detailDescription;
  const category = productText(product, 'category', lang);
  const material = productText(product, 'material', lang);
  const images = imageList(product);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const image = images[0] || '/logo-hero.webp';
  const canonical = alternateDetailPath(product, lang);
  const title = `${name} | ${lang === 'es' ? 'Muebles de Teca' : 'Teak Furniture'} | South Florida Patio`;
  const variantLabel = (variant) => variant?.medidas || '';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    category,
    material,
    image: images.map(absoluteImage),
    url: canonical,
    brand: { '@type': 'Brand', name: 'South Florida Patio' },
  };
  const body = `${header(lang, 'furniture', detailPath(product, lang === 'en' ? 'es' : 'en'))}
  <main class="furn-wrap">
    <div class="furn-detail-top">${link(furniturePath(lang), `← ${esc(t.back)}`)}</div>
    <article class="furn-detail">
      <section class="furn-gallery" aria-label="${lang === 'es' ? 'Fotos del producto' : 'Product photos'}">
        <div class="furn-gallery-main">${images.length ? `<img id="furn-main-image" src="${esc(image)}" alt="${esc(name)}" fetchpriority="high">` : `<div class="furn-card-image" role="img" aria-label="${esc(name)}"></div>`}</div>
        ${images.length > 1 ? `<div class="furn-gallery-thumbs">${images.map((src, index) => `<button class="furn-gallery-thumb" type="button" data-gallery-image="${esc(src)}" data-gallery-alt="${esc(`${name} — ${index + 1}`)}" aria-label="${esc(lang === 'es' ? `Ver foto ${index + 1}` : `View photo ${index + 1}`)}" aria-pressed="${index === 0 ? 'true' : 'false'}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </section>
      <section class="furn-detail-copy">
        <p class="furn-eyebrow">${esc(category || t.heroKicker)}</p>
        <h1 class="furn-detail-title">${esc(name)}</h1>
        ${description ? `<p class="furn-detail-desc">${esc(description)}</p>` : ''}
        ${material ? `<dl class="furn-detail-material"><dt>${esc(t.material)}</dt><dd>${esc(material)}</dd></dl>` : ''}
        <form class="furn-inquiry" data-furniture-inquiry data-product-id="${esc(product.id)}" data-language="${lang}">
          <h2>${esc(t.inquiryTitle)}</h2>
          <p class="furn-inquiry-note">${esc(t.inquiryNote)}</p>
          <div class="furn-form-fields">
            ${variants.length ? `<div class="furn-field"><label for="furn-variant">${esc(t.dimensions)}</label><select id="furn-variant" name="variant_index" required>${variants.map((variant, index) => `<option value="${index}" data-measurements="${esc(variantLabel(variant))}"${index === 0 ? ' selected' : ''}>${lang === 'es' ? 'Tamaño' : 'Size'} ${index + 1} — ${esc(variantLabel(variant).slice(0, 70) || (lang === 'es' ? 'Consultar medidas' : 'Ask for dimensions'))}</option>`).join('')}</select><p class="furn-measurements" data-variant-measurements>${esc(variantLabel(variants[0]))}</p></div>` : `<input type="hidden" name="variant_index" value="0" data-variant-hidden>`}
            <div class="furn-form-row">
              <div class="furn-field"><label for="furn-quantity">${esc(t.quantity)}</label><input id="furn-quantity" name="quantity" type="number" min="1" max="100" value="1" required></div>
            </div>
            <div class="furn-cart-action"><button type="button" class="furn-button" data-furniture-add="${esc(product.id)}">${lang === 'es' ? 'Agregar al carrito' : 'Add to cart'}</button><small>${lang === 'es' ? 'Puede combinar varios muebles y appliances en un solo pedido. Precio: consultar con la tienda.' : 'Combine furniture and appliances in one order. Price: consult with the store.'}</small><p data-cart-notice role="status"></p></div>
            <div class="furn-field"><label for="furn-name">${esc(t.name)}</label><input id="furn-name" name="name" type="text" autocomplete="name" maxlength="120" required></div>
            <div class="furn-field"><label for="furn-email">${esc(t.email)}</label><input id="furn-email" name="email" type="email" autocomplete="email" maxlength="254" required></div>
            <div class="furn-field"><label for="furn-zip">${esc(t.zip)}</label><input id="furn-zip" name="zip" type="text" autocomplete="postal-code" inputmode="numeric" pattern="[0-9]{5}(-[0-9]{4})?" maxlength="10" required></div>
            <div class="furn-field"><label for="furn-message">${esc(t.message)}</label><textarea id="furn-message" name="message" maxlength="2000" placeholder="${esc(t.messagePlaceholder)}"></textarea></div>
            <button class="furn-button" type="submit">${esc(t.submit)} <span aria-hidden="true">→</span></button>
          </div>
          <p class="furn-form-status" data-form-status role="status" aria-live="polite"></p>
        </form>
      </section>
    </article>
  </main>
  ${footer(lang)}`;
  return documentPage({
    lang, title, description, canonical, image: absoluteImage(image), body, schema,
    alternates: { en: alternateDetailPath(product, 'en'), es: alternateDetailPath(product, 'es') },
  });
}
