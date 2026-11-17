import { responsiveImageAttributes } from '../../src/responsiveImage.js';

// Server-renders the full product catalog into the initial HTML for
// /store.html (and /store.html?lang=es), so search engines and non-rendering
// AI crawlers (GPTBot, ClaudeBot, PerplexityBot, etc.) — which never run the
// client-side loadCatalog()/render() in store.html — see real product cards
// with /store/<sku>.html links, names, prices and images instead of the
// empty #store-grid shell. The client script still runs afterward for
// progressive enhancement (search/filter/sort stay fully interactive).

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function badgeHTML(p) {
  if (p.status === 'limited_stock') return `<span class="badge badge-limited">⚡ Limited</span>`;
  if (p.status === 'new')           return `<span class="badge badge-new">NEW INVENTORY</span>`;
  if (p.status === 'coming_soon')   return `<span class="badge badge-soon">Próximamente</span>`;
  return '';
}

function cardHTML(p, lang) {
  const name = lang === 'es' ? (p.name_es || p.name_en) : p.name_en;
  const price = `$${Number(p.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const subcat = p.subcategory
    ? `<div class="product-meta">${esc(p.category)} · ${esc(p.subcategory)}</div>`
    : `<div class="product-meta">${esc(p.category)}</div>`;

  const img = (p.images && p.images[0]) ? p.images[0] : '';
  let actionBtn;
  if (p.status === 'coming_soon') {
    actionBtn = `<button class="btn btn-gold" style="width:100%;margin-top:auto;" onclick="event.preventDefault();event.stopPropagation();window.openNotifyModal('${esc(p.id)}','${esc(name).replace(/'/g, "\\'")}')">Notify Me</button>`;
  } else {
    actionBtn = `<button class="btn btn-outline" style="width:100%;margin-top:auto;" onclick="event.preventDefault();event.stopPropagation();window.addToCart('${esc(p.id)}','${esc(name).replace(/'/g, "\\'")}',${p.price},'${esc(img)}')">Add to Cart</button>`;
  }

  let imgBlock;
  if (p.images && p.images.length >= 2) {
    imgBlock = `<div class="product-img-wrap">
                <img class="product-img-1" ${responsiveImageAttributes(p.images[0], { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw' })} alt="${esc(name)}" />
                <img class="product-img-2" ${responsiveImageAttributes(p.images[1], { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw' })} alt="${esc(name)}" />
              </div>`;
  } else if (p.images && p.images.length === 1) {
    imgBlock = `<div class="product-img-wrap">
                <img class="product-img-1" ${responsiveImageAttributes(p.images[0], { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw' })} alt="${esc(name)}" />
              </div>`;
  } else {
    imgBlock = `<div class="product-img"></div>`;
  }

  const langSuffix = lang === 'es' ? '?lang=es' : '';
  return `<a class="product-card"
          href="/store/${esc(p.id.toLowerCase())}.html${langSuffix}"
          data-id="${esc(p.id)}"
          data-name="${esc(name.toLowerCase())}"
          data-category="${esc(p.category)}"
          data-subcat="${esc(p.subcategory || '')}"
          data-status="${esc(p.status)}"
          data-price="${p.price}">
          ${badgeHTML(p)}
          ${imgBlock}
          ${subcat}
          <h3 class="product-title">${esc(name)}</h3>
          <span class="product-price">${price}</span>
          ${actionBtn}
        </a>`;
}

const GRID_RE = /<div class="store-grid" id="store-grid">[\s\S]*?<\/div>\n(\s*)<div class="empty-state" id="empty-state">/;
const HEAD_CLOSE_RE = /<\/head>/;

function itemListSchema(products) {
  const itemListElement = products.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `https://southfloridapatio.com/store/${p.id.toLowerCase()}.html`,
    name: p.name_en,
  }));
  const schema = {
    '@context': 'https://schema.org/',
    '@type': 'ItemList',
    name: 'South Florida Patio Store Catalog',
    numberOfItems: products.length,
    itemListElement,
  };
  // JSON.stringify output cannot contain "</" that would prematurely close
  // the <script> tag if a product name ever included it.
  return JSON.stringify(schema).replace(/<\/script/gi, '<\\/script');
}

export function renderStorePage(template, products, lang = 'en') {
  const cardsHtml = products.map((p) => cardHTML(p, lang)).join('\n      ');
  // Use a replacer function (not a plain string) so literal `$` sequences in
  // product prices/names (e.g. "$1,123.75") are never misinterpreted as
  // String.replace's special `$1`/`$&`/etc. backreference patterns, which
  // would otherwise silently corrupt any price whose text happens to
  // contain "$" followed by a digit.
  let html = template.replace(GRID_RE, (_match, indent) =>
    `<div class="store-grid" id="store-grid">
      ${cardsHtml}
      </div>\n${indent}<div class="empty-state" id="empty-state" style="display:none;">`
  );
  html = html.replace(
    HEAD_CLOSE_RE,
    () => `  <script type="application/ld+json">${itemListSchema(products)}</script>\n</head>`
  );
  return html;
}
