import { responsiveImageAttributes } from '../../src/responsiveImage.js';

// Renders a standalone, crawlable HTML page for a single published blog
// post at /blog/<slug>. Reuses the blog.html shell (nav/footer/css/sidebar
// widgets) but swaps in per-post metadata and server-rendered article
// content so search engines see real content without running JavaScript.

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function attrEsc(s) {
  return esc(s).replace(/\n/g, ' ');
}

function absoluteUrl(url) {
  if (!url) return 'https://southfloridapatio.com/og-image.png';
  if (/^https?:\/\//i.test(url)) return url;
  return `https://southfloridapatio.com${url.startsWith('/') ? '' : '/'}${url}`;
}

function truncate(text, max) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}

function formatDate(dateStr, lang) {
  const d = new Date(dateStr);
  const locale = lang === 'es' ? 'es-ES' : 'en-US';
  return d.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
}

function safeIsoDate(value, fallback = new Date(0).toISOString()) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function safeJsonLd(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// Localized chrome strings for the article wrapper. Search engines and AI
// crawlers use the document language, surrounding UI, and social metadata
// to classify content — if a Spanish post's body text sits inside English
// labels ("Client Story", "By", "Back to all stories"), that mismatch
// weakens language targeting even though the content itself isn't blocked.
const STRINGS = {
  en: {
    titleSuffix: 'South Florida Patio Blog',
    adminLabel:  'South Florida Patio',
    clientLabel: 'Client Story',
    by:          'By',
    backLink:    '\u2190 Back to all stories',
    reviewsTitle: 'Client Reviews',
  },
  es: {
    titleSuffix: 'Blog de South Florida Patio',
    adminLabel:  'South Florida Patio',
    clientLabel: 'Historia de Cliente',
    by:          'Por',
    backLink:    '\u2190 Volver a todas las historias',
    reviewsTitle: 'Reseñas de Clientes',
  },
};

export function renderBlogPostPage(template, post, reviews, lang = 'en') {
  const strings     = STRINGS[lang] || STRINGS.en;
  const canonical   = `https://southfloridapatio.com/blog/${post.slug}`;
  const title       = `${post.title} | ${strings.titleSuffix}`;
  const sourceDescription = truncate(post.excerpt || post.content || '', 500);
  const expandedDescription = sourceDescription.length < 120
    ? `${sourceDescription.replace(/[.\s]*$/, '.')} ${lang === 'es'
      ? 'Descubre ideas, materiales y consejos para pérgolas, cocinas exteriores y patios personalizados de South Florida Patio en el sur de Florida.'
      : 'Discover design ideas, materials and planning tips for custom pergolas, outdoor kitchens and patios from South Florida Patio in South Florida.'}`
    : sourceDescription;
  const description = truncate(expandedDescription, 160);
  const image       = absoluteUrl(post.cover_image);
  const publishedAt = post.published_at || post.created_at;
  const modifiedAt  = post.updated_at || publishedAt;
  const dateHuman   = formatDate(publishedAt, lang);
  const authorName  = post.author_name || 'South Florida Patio';

  let html = template;

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${lang}">`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${attrEsc(description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${canonical}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${attrEsc(title)}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${attrEsc(description)}" />`
  );
  html = html.replace(
    /<meta property="og:image" content="[^"]*" \/>/,
    `<meta property="og:image" content="${image}" />`
  );
  html = html.replace(
    /<meta property="og:type" content="[^"]*" \/>/,
    `<meta property="og:type" content="article" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${attrEsc(title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${attrEsc(description)}" />`
  );
  html = html.replace(
    /<meta name="twitter:image" content="[^"]*" \/>/,
    `<meta name="twitter:image" content="${image}" />`
  );

  const ogLocale = lang === 'es' ? 'es_ES' : 'en_US';
  html = html.replace(/<meta property="og:locale" content="[^"]*"\s*\/?>/, '');
  const publishedIso = safeIsoDate(publishedAt);
  const modifiedIso = safeIsoDate(modifiedAt, publishedIso);
  const articleMeta = [
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:locale" content="${ogLocale}" />`,
    `<meta property="article:published_time" content="${publishedIso}" />`,
    `<meta property="article:modified_time" content="${modifiedIso}" />`,
    post.author_name ? `<meta property="article:author" content="${attrEsc(post.author_name)}" />` : '',
  ].filter(Boolean).join('\n  ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    headline: post.title,
    description,
    image,
    datePublished: publishedIso,
    dateModified: modifiedIso,
    author: { '@type': 'Person', name: authorName },
    publisher: {
      '@type': 'Organization',
      name: 'South Florida Patio',
      logo: { '@type': 'ImageObject', url: 'https://southfloridapatio.com/favicon.png' },
    },
  };

  html = html.replace(
    '</head>',
    `  ${articleMeta}\n  <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>\n</head>`
  );

  // Replace the generic hero with a per-post hero (single, article-specific H1).
  html = html.replace(
    /<!-- Hero -->[\s\S]*?<!-- Main layout -->/,
    `<!-- Hero -->
<div class="blog-hero">
  <div class="blog-hero-label">${post.type === 'admin' ? esc(strings.adminLabel) : esc(strings.clientLabel)}</div>
  <h1>${esc(post.title)}</h1>
  <p>${esc(dateHuman)}${post.author_name ? ' · ' + esc(strings.by + ' ' + post.author_name) : ''}</p>
</div>

<!-- Main layout -->`
  );

  const coverHtml = post.cover_image
    ? `<img class="post-article-cover" ${responsiveImageAttributes(post.cover_image, {
      sizes: '(max-width: 760px) 100vw, 800px',
      loading: 'eager',
      fetchPriority: 'high',
    })} alt="${attrEsc(post.title)}" />`
    : '';

  const reviewsHtml = reviews.length
    ? `<div class="post-article-reviews">
        <div class="sidebar-title" style="border:none;padding:0;margin-bottom:14px;">${esc(strings.reviewsTitle)}</div>
        ${reviews.map((r) => {
          const stars = '★'.repeat(r.rating || 5) + '☆'.repeat(5 - (r.rating || 5));
          return `<div class="review-item">
            <div class="review-reviewer">${esc(r.name)}</div>
            <div class="review-stars">${stars}</div>
            <div class="review-text">${esc(r.content)}</div>
          </div>`;
        }).join('\n')}
      </div>`
    : '';

  const articleHtml = `<main>
    <a href="/blog.html${lang === 'es' ? '?lang=es' : ''}" class="post-back-link">${esc(strings.backLink)}</a>
    <article class="post-card" style="padding:0;">
      ${coverHtml}
      <div class="post-body">
        ${post.excerpt ? `<p class="post-excerpt" style="margin-bottom:16px;">${esc(post.excerpt)}</p>` : ''}
        <div class="post-article-content">${esc(post.content || '')}</div>
      </div>
    </article>
    ${reviewsHtml}
  </main>`;

  // Passed as a function (not a plain string) so literal `$` sequences in
  // the post body/excerpt (e.g. "$5,000 renovation") are never
  // misinterpreted as String.replace's special `$1`/`$&`/etc. backreference
  // patterns, which would otherwise silently corrupt dollar amounts.
  html = html.replace(/<main>[\s\S]*?<\/main>/, () => articleHtml);

  return html;
}
