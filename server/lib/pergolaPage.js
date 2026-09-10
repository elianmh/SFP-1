import { responsiveImageAttributes } from '../../src/responsiveImage.js';

const SITE = 'https://southfloridapatio.com';

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const absoluteUrl = (value) => {
  if (!value) return `${SITE}/og-image.png`;
  return /^https?:\/\//i.test(value) ? value : `${SITE}${value.startsWith('/') ? '' : '/'}${value}`;
};

const pageText = (page, field, lang) => (
  lang === 'es' ? (page[`${field}_es`] || page[field] || '') : (page[field] || '')
);

const pageUrl = (page, lang) => (
  `${SITE}/pergolas/${encodeURIComponent(page.slug)}.html${lang === 'es' ? '?lang=es' : ''}`
);

const imagesFor = (page) => (
  Array.isArray(page.images) && page.images.length
    ? page.images
    : (page.image ? [{ image: page.image, is_cover: true }] : [])
);

function projectMarkup(page, allPages, lang) {
  const index = allPages.findIndex((candidate) => candidate.id === page.id);
  const previous = index > 0 ? allPages[index - 1] : null;
  const next = index >= 0 && index < allPages.length - 1 ? allPages[index + 1] : null;
  const title = pageText(page, 'title', lang);
  const description = pageText(page, 'description', lang);
  const photos = imagesFor(page);
  const tier = ['basic', 'medium', 'luxury'].includes(page.tier) ? page.tier : 'basic';
  const tierLabel = tier.charAt(0).toUpperCase() + tier.slice(1);
  const projectLabel = lang === 'es' ? 'PROYECTO DE PÉRGOLA' : 'PERGOLA PROJECT';
  const galleryLabel = lang === 'es'
    ? `VER ${photos.length} ${photos.length === 1 ? 'FOTO' : 'FOTOS'}`
    : `VIEW ${photos.length} ${photos.length === 1 ? 'PHOTO' : 'PHOTOS'}`;
  const previousLabel = lang === 'es' ? '← PROYECTO ANTERIOR' : '← PREVIOUS PROJECT';
  const nextLabel = lang === 'es' ? 'SIGUIENTE PROYECTO →' : 'NEXT PROJECT →';
  const allLabel = lang === 'es' ? 'VER TODAS LAS PÉRGOLAS' : 'VIEW ALL PERGOLAS';
  const catalogUrl = `/catalogo.html${lang === 'es' ? '?lang=es&view=gallery' : '?view=gallery'}`;

  return `<article class="catalog-project-detail">
    <div class="catalog-project-detail-heading">
      <p class="catalog-card-kicker">${projectLabel}</p>
      <div class="catalog-title-with-tier">
        <h2>${esc(title)}</h2>
        <span class="catalog-tier-seal catalog-tier-${tier}">${esc(tierLabel)}</span>
      </div>
      ${description ? `<p>${esc(description)}</p>` : ''}
      <a class="catalog-project-photo-count" href="#project-photos">${galleryLabel}<span aria-hidden="true">↓</span></a>
    </div>
    <div class="catalog-project-detail-photos" id="project-photos">
      ${photos.map((photo, index) => `
        <figure class="catalog-detail-photo is-solo-photo">
          <img ${responsiveImageAttributes(photo.image, {
            sizes: '(max-width: 760px) 100vw, 800px',
            loading: index === 0 ? 'eager' : 'lazy',
            fetchPriority: index === 0 ? 'high' : undefined,
          })} alt="${esc(`${title} — ${index + 1}`)}" />
          <figcaption>${String(index + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}</figcaption>
        </figure>
      `).join('') || `<p class="catalog-detail-empty">${lang === 'es' ? 'Las fotos de este proyecto se están preparando.' : 'Project photos are being prepared.'}</p>`}
    </div>
    <nav class="catalog-detail-inline-navigation" aria-label="${lang === 'es' ? 'Navegación entre proyectos' : 'Project navigation'}">
      ${previous ? `<a href="${esc(pageUrl(previous, lang))}">${previousLabel}</a>` : '<span></span>'}
      <a href="${catalogUrl}">${allLabel}</a>
      ${next ? `<a href="${esc(pageUrl(next, lang))}">${nextLabel}</a>` : '<span></span>'}
    </nav>
  </article>`;
}

export function renderPergolaDetailPage(template, page, allPages, lang) {
  const title = pageText(page, 'title', lang);
  const sourceDescription = pageText(page, 'description', lang)
    || (lang === 'es'
      ? `Explora el proyecto de pérgola ${title} de South Florida Patio.`
      : `Explore the ${title} pergola project by South Florida Patio.`);
  const expandedDescription = sourceDescription.length < 120
    ? `${sourceDescription.replace(/[.\s]*$/, '.')} ${lang === 'es'
      ? 'Descubre ideas para tu espacio exterior y solicita una evaluación personalizada en Florida.'
      : 'Discover ideas for your outdoor space and request a tailored project evaluation in Florida.'}`
    : sourceDescription;
  const description = expandedDescription.length > 160
    ? `${expandedDescription.slice(0, 157).trimEnd()}...`
    : expandedDescription;
  const canonical = pageUrl(page, lang);
  const enUrl = pageUrl(page, 'en');
  const esUrl = pageUrl(page, 'es');
  const image = absoluteUrl(imagesFor(page)[0]?.image || page.image);
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: title,
        description,
        url: canonical,
        inLanguage: lang,
        primaryImageOfPage: image,
      },
      {
        '@type': 'ImageGallery',
        name: title,
        image: imagesFor(page).map((photo) => absoluteUrl(photo.image)),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'South Florida Patio', item: SITE },
          { '@type': 'ListItem', position: 2, name: lang === 'es' ? 'Colección de Pérgolas' : 'Pergola Collection', item: `${SITE}/catalogo.html${lang === 'es' ? '?lang=es' : ''}` },
          { '@type': 'ListItem', position: 3, name: title, item: canonical },
        ],
      },
    ],
  };
  const meta = `
  <meta name="robots" content="index,follow" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="en" href="${esc(enUrl)}" />
  <link rel="alternate" hreflang="es" href="${esc(esUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(enUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(`${title} | South Florida Patio`)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(`${title} | South Florida Patio`)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`;

  let html = template
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(`${title} | South Florida Patio`)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, meta)
    .replace(
      /<h1[^>]*data-i18n="catalog\.book\.title"[^>]*>[\s\S]*?<\/h1>/,
      `<h1>${esc(title)}</h1>`
    )
    .replace(
      '<div id="catalog-grid" class="catalog-grid"></div>',
      `<div id="catalog-grid" class="catalog-grid is-detail">${projectMarkup(page, allPages, lang)}</div>`
    )
    .replace('<div id="catalog-status"', '<div id="catalog-status" style="display:none"');

  return html;
}