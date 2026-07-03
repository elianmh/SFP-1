// Server-renders the faq.html shell with the initial-language FAQ list and
// FAQPage JSON-LD already baked into the HTML response, so non-JS crawlers
// (and social/AI bots) see real, language-matched content and structured
// data on the very first request instead of an empty `{}` placeholder that
// only gets filled in after client-side fetches complete.

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function attrEsc(s) {
  return esc(s).replace(/\n/g, ' ');
}

function slugify(s) {
  return String(s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
}

function groupByCategory(faqs) {
  const groups = new Map();
  faqs.forEach((f) => {
    const cat = f.category || 'General';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(f);
  });
  return groups;
}

const META = {
  en: {
    title: 'Frequently Asked Questions | South Florida Patio',
    description: "Answers to the most common questions about aluminum pergolas, permits, pricing, warranty, and South Florida Patio's service area in Miami-Dade, Broward, and Palm Beach.",
    ogDescription: 'Answers to the most common questions about cost, permits, materials, and warranty for our aluminum pergolas in South Florida.',
  },
  es: {
    title: 'Preguntas Frecuentes | South Florida Patio',
    description: 'Respuestas a las preguntas más comunes sobre pérgolas de aluminio, permisos, precios, garantía y área de servicio de South Florida Patio en Miami-Dade, Broward y Palm Beach.',
    ogDescription: 'Respuestas a las preguntas más comunes sobre costos, permisos, materiales y garantía de nuestras pérgolas de aluminio en el sur de Florida.',
  },
};

const SITE = 'https://southfloridapatio.com';
const FAQ_PATH = '/faq.html';

export function renderFaqPage(template, faqs, lang = 'en') {
  const meta = META[lang] || META.en;

  const canonicalUrl = lang === 'es' ? `${SITE}${FAQ_PATH}?lang=es` : `${SITE}${FAQ_PATH}`;
  const altEn = `${SITE}${FAQ_PATH}`;
  const altEs = `${SITE}${FAQ_PATH}?lang=es`;

  let html = template;

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${lang}">`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${attrEsc(meta.description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${attrEsc(canonicalUrl)}" />\n  <link rel="alternate" hreflang="en" href="${attrEsc(altEn)}" />\n  <link rel="alternate" hreflang="es" href="${attrEsc(altEs)}" />\n  <link rel="alternate" hreflang="x-default" href="${attrEsc(altEn)}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${attrEsc(meta.title)}" />`
  );
  if (html.includes('property="og:url"')) {
    html = html.replace(
      /<meta property="og:url" content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${attrEsc(canonicalUrl)}" />`
    );
  } else {
    html = html.replace(
      /<meta property="og:title" content="[^"]*"\s*\/?>/,
      (match) => `${match}\n  <meta property="og:url" content="${attrEsc(canonicalUrl)}" />`
    );
  }
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${attrEsc(meta.ogDescription)}" />`
  );
  html = html.replace(
    /<meta property="og:image" content="\/([^"]*)"\s*\/?>/,
    `<meta property="og:image" content="${SITE}/$1" />`
  );
  html = html.replace(
    /<meta name="twitter:image" content="\/([^"]*)"\s*\/?>/,
    `<meta name="twitter:image" content="${SITE}/$1" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${attrEsc(meta.title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${attrEsc(meta.ogDescription)}" />`
  );

  // FAQPage schema built only from the FAQs being server-rendered below —
  // never mixed with the other language's questions.
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
  // JSON.stringify does not escape `</script`, U+2028, or U+2029 — any of
  // those inside a question/answer sourced from the DB could otherwise
  // break out of the <script> element (stored XSS) or produce invalid JS
  // string literals. Escape them for safe inline-script embedding.
  const schemaJson = JSON.stringify(schema)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  html = html.replace(
    /<script type="application\/ld\+json" id="faq-schema">\{\}<\/script>/,
    `<script type="application/ld+json" id="faq-schema">${schemaJson}</script>`
  );

  const catsHtml = faqs.length
    ? [...groupByCategory(faqs).keys()].map((cat) =>
        `<a href="#cat-${esc(slugify(cat))}" class="faq-cat-chip">${esc(cat)}</a>`
      ).join('')
    : '';

  const contentHtml = faqs.length
    ? [...groupByCategory(faqs).entries()].map(([cat, items]) =>
        `<div class="faq-category-block" id="cat-${esc(slugify(cat))}">` +
          `<div class="faq-category-title">${esc(cat)}</div>` +
          items.map((f) =>
            `<div class="faq-item">` +
              `<button class="faq-q" type="button"><span>${esc(f.question)}</span><span class="plus">+</span></button>` +
              `<div class="faq-a"><div class="faq-a-inner">${esc(f.answer)}</div></div>` +
            `</div>`
          ).join('') +
        `</div>`
      ).join('')
    : '';

  // These two use replacer functions (not plain strings) because FAQ
  // answers commonly contain literal "$" pricing (e.g. "From $350") — as a
  // plain-string replacement argument, String.replace treats "$1"/"$&"/etc.
  // as special backreference patterns and would silently corrupt them.
  html = html.replace(
    '<div class="faq-cats" id="faq-cats"></div>',
    () => `<div class="faq-cats" id="faq-cats">${catsHtml}</div>`
  );

  if (faqs.length) {
    html = html.replace(
      /<div id="faq-loading" class="loading-pulse">[\s\S]*?<\/div>/,
      '<div id="faq-loading" class="loading-pulse" style="display:none;"></div>'
    );
    html = html.replace(
      '<div id="faq-content" style="display:none;"></div>',
      () => `<div id="faq-content">${contentHtml}</div>`
    );
  } else {
    html = html.replace(
      /<div id="faq-loading" class="loading-pulse">[\s\S]*?<\/div>/,
      '<div id="faq-loading" class="loading-pulse" style="display:none;"></div>'
    );
    html = html.replace(
      '<div id="faq-empty" class="empty-state" style="display:none;">',
      '<div id="faq-empty" class="empty-state">'
    );
  }

  return html;
}
