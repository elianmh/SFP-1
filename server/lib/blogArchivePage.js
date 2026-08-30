import { responsiveImageAttributes } from '../../src/responsiveImage.js';

// Server-renders the published post list into the initial HTML for the
// blog archive (/blog.html, /blog.html?lang=es). Search engines and
// non-rendering AI crawlers (GPTBot, ClaudeBot, PerplexityBot, etc.) only
// ever see the first HTML response — they never run loadPosts() in
// blog.html's client script — so the loading skeleton + empty #posts-grid
// that ship by default leave them with no post titles, excerpts, or
// /blog/<slug> links to follow. This renderer swaps that shell for real
// article cards before the response goes out, while leaving the client
// script in place so it can still progressively re-fetch/refresh the list.

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDate(dateStr, lang) {
  const d = new Date(dateStr);
  const locale = lang === 'es' ? 'es-ES' : 'en-US';
  return d.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
}

// Mirrors the client-side i18n strings used by loadPosts() in blog.html
// (src/i18n.js: blog.badge.client / blog.by / blog.readmore / blog.empty).
const STRINGS = {
  en: { clientBadge: 'Client Story', by: 'by', readmore: 'Read more', empty: 'No posts published yet. Check back soon!' },
  es: { clientBadge: 'Historia de Cliente', by: 'por', readmore: 'Leer más', empty: '¡Aún no hay publicaciones! Vuelve pronto.' },
};

// Anchored on the *known, literal* start (posts-loading) and end (the
// `data-i18n="blog.empty"` paragraph's own closing tags) of the block being
// replaced. A previous version of this regex ended on a bare `</div>\n(\s*)
// </div>` sequence, which — since blog.html's #posts-empty is followed by
// `</main>` rather than another `</div>` — actually matched all the way past
// the sidebar's review form to the *first* unrelated double-`</div>` further
// down the page, silently deleting everything in between whenever the posts
// list was empty. Ending on the blog.empty paragraph itself (whose inner
// text may be server-translated by renderBodyI18n before this runs) avoids
// depending on what tag happens to follow #posts-empty in the template.
const POSTS_BLOCK_RE = /<div id="posts-loading" class="loading-pulse"[^>]*>[\s\S]*?<div id="posts-empty" class="empty-state"[^>]*>[\s\S]*?<p data-i18n="blog\.empty">[\s\S]*?<\/p>\s*<\/div>/;
const HEAD_CLOSE_RE = /<\/head>/;

// Mirrors the ItemList pattern already used for the store catalog
// (server/lib/storePage.js) — gives the blog archive the same explicit,
// machine-readable collection model instead of leaving crawlers to infer
// the page's post links purely from raw HTML anchors.
function collectionSchema(posts, lang) {
  const itemListElement = posts.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `https://southfloridapatio.com/blog/${p.slug}`,
    name: p.title,
  }));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: lang === 'es' ? 'Blog de South Florida Patio' : 'South Florida Patio Blog',
    url: lang === 'es' ? 'https://southfloridapatio.com/blog.html?lang=es' : 'https://southfloridapatio.com/blog.html',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: posts.length,
      itemListElement,
    },
  };
  // JSON.stringify output cannot contain "</" that would prematurely close
  // the <script> tag if a post title ever included it.
  return JSON.stringify(schema).replace(/<\/script/gi, '<\\/script');
}

export function renderBlogArchivePage(template, posts, lang = 'en') {
  const strings = STRINGS[lang] || STRINGS.en;

  const cardsHtml = posts.map((p) => {
    const badge = p.type === 'admin'
      ? '<span class="post-type-badge badge-admin">South Florida Patio</span>'
      : `<span class="post-type-badge badge-client">${esc(strings.clientBadge)}</span>`;
    const date = formatDate(p.published_at || p.created_at, lang);
    const cover = p.cover_image
      ? `<img class="post-cover" ${responsiveImageAttributes(p.cover_image, { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw' })} alt="${esc(p.title)}" />`
      : '<div class="post-cover-placeholder">🏡</div>';
    return `<div class="post-card" data-slug="${esc(p.slug)}">
      ${cover}
      <div class="post-body">
        <div class="post-meta">${badge}<span>${esc(date)}</span>${p.author_name ? `<span>${esc(strings.by)} ${esc(p.author_name)}</span>` : ''}</div>
        <div class="post-title">${esc(p.title)}</div>
        ${p.excerpt ? `<div class="post-excerpt">${esc(p.excerpt)}</div>` : ''}
        <a class="post-readmore" href="/blog/${esc(p.slug)}">${esc(strings.readmore)} &rarr;</a>
      </div>
    </div>`;
  }).join('\n    ');

  const replacement = posts.length
    ? `<div id="posts-loading" class="loading-pulse" style="display:none;">
      <div class="pulse-line" style="width:60%"></div>
      <div class="pulse-line" style="width:100%;height:180px;border-radius:14px;"></div>
      <div class="pulse-line" style="width:80%"></div>
      <div class="pulse-line" style="width:100%;height:180px;border-radius:14px;"></div>
    </div>
    <div id="posts-grid" class="posts-grid" style="display:flex;">
    ${cardsHtml}
    </div>
    <div id="posts-empty" class="empty-state" style="display:none;">
      <div class="ico">📝</div>
      <p data-i18n="blog.empty">${esc(strings.empty)}</p>
    </div>`
    : `<div id="posts-loading" class="loading-pulse" style="display:none;">
      <div class="pulse-line" style="width:60%"></div>
      <div class="pulse-line" style="width:100%;height:180px;border-radius:14px;"></div>
      <div class="pulse-line" style="width:80%"></div>
      <div class="pulse-line" style="width:100%;height:180px;border-radius:14px;"></div>
    </div>
    <div id="posts-grid" class="posts-grid" style="display:none;"></div>
    <div id="posts-empty" class="empty-state" style="display:block;">
      <div class="ico">📝</div>
      <p data-i18n="blog.empty">${esc(strings.empty)}</p>
    </div>`;

  // Passed as a function (not a plain string) so literal `$` sequences in
  // post titles/excerpts (e.g. "$5,000 renovation") are never misinterpreted
  // as String.replace's special `$1`/`$&`/etc. backreference patterns.
  let html = template.replace(POSTS_BLOCK_RE, () => replacement);
  html = html.replace(
    HEAD_CLOSE_RE,
    () => `  <script type="application/ld+json">${collectionSchema(posts, lang)}</script>\n</head>`
  );
  return html;
}
