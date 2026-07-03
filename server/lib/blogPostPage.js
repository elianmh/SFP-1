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

export function renderBlogPostPage(template, post, reviews, lang = 'en') {
  const canonical   = `https://southfloridapatio.com/blog/${post.slug}`;
  const title       = `${post.title} | South Florida Patio Blog`;
  const description = truncate(post.excerpt || post.content || '', 160);
  const image       = absoluteUrl(post.cover_image);
  const publishedAt = post.published_at || post.created_at;
  const modifiedAt  = post.updated_at || publishedAt;
  const dateHuman   = formatDate(publishedAt, lang);
  const authorName  = post.author_name || 'South Florida Patio';

  let html = template;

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

  const articleMeta = [
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="article:published_time" content="${new Date(publishedAt).toISOString()}" />`,
    `<meta property="article:modified_time" content="${new Date(modifiedAt).toISOString()}" />`,
    post.author_name ? `<meta property="article:author" content="${attrEsc(post.author_name)}" />` : '',
  ].filter(Boolean).join('\n  ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    headline: post.title,
    description,
    image,
    datePublished: new Date(publishedAt).toISOString(),
    dateModified: new Date(modifiedAt).toISOString(),
    author: { '@type': 'Person', name: authorName },
    publisher: {
      '@type': 'Organization',
      name: 'South Florida Patio',
      logo: { '@type': 'ImageObject', url: 'https://southfloridapatio.com/favicon.png' },
    },
  };

  html = html.replace(
    '</head>',
    `  ${articleMeta}\n  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n</head>`
  );

  // Replace the generic hero with a per-post hero (single, article-specific H1).
  html = html.replace(
    /<!-- Hero -->[\s\S]*?<!-- Main layout -->/,
    `<!-- Hero -->
<div class="blog-hero">
  <div class="blog-hero-label">${post.type === 'admin' ? 'South Florida Patio' : 'Client Story'}</div>
  <h1>${esc(post.title)}</h1>
  <p>${esc(dateHuman)}${post.author_name ? ' · ' + esc('By ' + post.author_name) : ''}</p>
</div>

<!-- Main layout -->`
  );

  const coverHtml = post.cover_image
    ? `<img class="post-article-cover" src="${esc(post.cover_image)}" alt="${attrEsc(post.title)}" />`
    : '';

  const reviewsHtml = reviews.length
    ? `<div class="post-article-reviews">
        <div class="sidebar-title" style="border:none;padding:0;margin-bottom:14px;">Client Reviews</div>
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
    <a href="/blog" class="post-back-link">&larr; Back to all stories</a>
    <article class="post-card" style="padding:0;">
      ${coverHtml}
      <div class="post-body">
        ${post.excerpt ? `<p class="post-excerpt" style="margin-bottom:16px;">${esc(post.excerpt)}</p>` : ''}
        <div class="post-article-content">${esc(post.content || '')}</div>
      </div>
    </article>
    ${reviewsHtml}
  </main>`;

  html = html.replace(/<main>[\s\S]*?<\/main>/, articleHtml);

  return html;
}
