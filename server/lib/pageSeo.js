// Generic server-side head renderer for the "mostly static" bilingual pages
// (home, packages, store, privacy, terms, blog). Each of these ships one
// English-language body by default; the client-side language toggle
// (setLang/toggleLang in src/i18n.js) swaps the *visible* copy in the
// browser. This renderer makes sure non-JS crawlers/social bots also get a
// language-matched <html lang>, title, description, canonical and OG/
// Twitter tags for BOTH languages, via a `?lang=es` query-string variant of
// the same URL — plus hreflang alternates tying the two together — instead
// of every visitor and every bot always seeing the single default-English
// head baked into the static file.
import { PAGE_META } from '../../src/seoMeta.js';
import { SERVICE_AREAS } from '../../src/data/serviceAreas.js';

function attrEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
    .replace(/\n/g, ' ');
}

const SITE = 'https://southfloridapatio.com';

// The homepage's HomeAndConstructionBusiness JSON-LD block ships a
// hand-written `areaServed` array in the static index.html file. That list
// previously covered only 5 Miami-Dade cities while the indexable
// service-area system (src/data/serviceAreas.js + /areas.html +
// /areas/:slug.html) publishes 20 statewide Florida cities, so crawlers saw
// conflicting location signals for the same business entity. Regenerating
// the array here from SERVICE_AREAS keeps the homepage schema in lockstep
// with whatever cities actually have indexable service-area pages, instead
// of requiring a second manual edit every time that list changes.
const AREA_SERVED_RE = /("areaServed"\s*:\s*)\[[\s\S]*?\]/;
function injectAreaServed(html) {
  if (!AREA_SERVED_RE.test(html)) return html;
  const entries = SERVICE_AREAS
    .map((a) => `      { "@type": "City", "name": "${a.name}, ${a.state || 'FL'}" }`)
    .join(',\n');
  return html.replace(AREA_SERVED_RE, `$1[\n${entries}\n    ]`);
}

export function renderPageWithLang(template, pageKey, lang = 'en') {
  const page = PAGE_META[pageKey];
  if (!page) return template;
  const meta = page[lang] || page.en;
  const path = page.path;

  const canonicalUrl = lang === 'es' ? `${SITE}${path}?lang=es` : `${SITE}${path}`;
  const altEn = `${SITE}${path}`;
  const altEs = `${SITE}${path}?lang=es`;

  let html = template;

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${lang}">`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${attrEsc(meta.title)}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${attrEsc(meta.description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${attrEsc(canonicalUrl)}" />\n  <link rel="alternate" hreflang="en" href="${attrEsc(altEn)}" />\n  <link rel="alternate" hreflang="es" href="${attrEsc(altEs)}" />\n  <link rel="alternate" hreflang="x-default" href="${attrEsc(altEn)}" />`
  );
  // og:url must track the language-specific canonical (default vs ?lang=es)
  // so social scrapers consolidate shares against the correct variant.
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
    /<meta property="og:image" content="\/([^"]*)"\s*\/?>/,
    `<meta property="og:image" content="${SITE}/$1" />`
  );
  html = html.replace(
    /<meta name="twitter:image" content="\/([^"]*)"\s*\/?>/,
    `<meta name="twitter:image" content="${SITE}/$1" />`
  );
  if (meta.ogTitle || meta.title) {
    html = html.replace(
      /<meta property="og:title" content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${attrEsc(meta.ogTitle || meta.title)}" />`
    );
  }
  if (meta.ogDescription || meta.description) {
    html = html.replace(
      /<meta property="og:description" content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${attrEsc(meta.ogDescription || meta.description)}" />`
    );
  }
  if (meta.twitterTitle || meta.ogTitle || meta.title) {
    html = html.replace(
      /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:title" content="${attrEsc(meta.twitterTitle || meta.ogTitle || meta.title)}" />`
    );
  }
  if (meta.twitterDescription || meta.ogDescription || meta.description) {
    html = html.replace(
      /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:description" content="${attrEsc(meta.twitterDescription || meta.ogDescription || meta.description)}" />`
    );
  }
  html = html.replace('<meta property="og:locale" content="en_US" />', '');
  html = html.replace(
    '</head>',
    `  <meta property="og:locale" content="${lang === 'es' ? 'es_ES' : 'en_US'}" />\n</head>`
  );

  html = injectAreaServed(html);

  return html;
}
