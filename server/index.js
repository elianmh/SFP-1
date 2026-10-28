import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import bcrypt from 'bcrypt';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { runMigrations } from './schema.js';
import { query } from './db.js';
import { renderBlogPostPage } from './lib/blogPostPage.js';
import { renderBlogArchivePage } from './lib/blogArchivePage.js';
import { renderFaqPage } from './lib/faqPage.js';
import { renderPageWithLang } from './lib/pageSeo.js';
import { renderStorePage } from './lib/storePage.js';
import { renderProductPage } from './lib/productPage.js';
import { renderPergolaDetailPage } from './lib/pergolaPage.js';
import { renderFurnitureCatalog, renderFurnitureDetail } from './lib/furniturePage.js';
import { listFurniture, getFurniture } from './lib/furnitureCatalog.js';
import furnitureRoutes from './routes/furniture.js';
import { renderBodyI18n } from './lib/bodyI18n.js';
import { renderAreaPage, renderAreaHubPage } from './lib/areaPage.js';
import { SERVICE_AREAS } from '../src/data/serviceAreas.js';
import inquiryRoutes  from './routes/inquiries.js';
import orderRoutes    from './routes/orders.js';
import authRoutes     from './routes/auth.js';
import adminRoutes    from './routes/admin.js';
import reviewRoutes   from './routes/reviews.js';
import trackingRoutes from './routes/tracking.js';
import portalRoutes   from './routes/portal.js';
import chatRoutes     from './routes/chat.js';
import blogRoutes     from './routes/blog.js';
import faqRoutes      from './routes/faq.js';
import catalogRoutes  from './routes/catalog.js';
import portfolioRoutes from './routes/portfolio.js';
import webhookRoutes  from './routes/webhooks.js';
import { registerObjectStorageRoutes } from './replit_integrations/object_storage/index.js';
import { configureRequestSecurity } from './middleware/requestSecurity.js';
import { optimizeExistingImages } from '../scripts/optimize-existing-images.js';
import {
  getAgentFriendly404Markdown,
  getAgentMarkdown,
  selectDocumentRepresentation,
} from './lib/agentMarkdown.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const PORT = isProd ? (Number(process.env.PORT) || 5000) : 3001;

// ── Resolve the built stylesheet href once at startup ──────
// server-rendered templates that build their own <head> from scratch
// (areaPage.js) can't hardcode "/src/style.css" — that raw source path
// only exists in dev (served live by Vite). In production, Vite's build
// renames it to a content-hashed file under /assets (e.g.
// /assets/style-XXXX.css), so we read the already-built dist/index.html
// once and reuse whatever href Vite actually wrote there. Without this,
// those pages silently loaded zero CSS in production (unstyled nav,
// visible hamburger checkbox, stacked links) while looking fine in dev.
function resolveMainStylesheetHref() {
  if (!isProd) return '/src/style.css';
  try {
    const html = readFileSync(join(__dirname, '..', 'dist', 'index.html'), 'utf8');
    const match = html.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+style[^"]*\.css)"/);
    if (match) return match[1];
  } catch (err) {
    console.error('[CSS] Could not resolve built stylesheet href, falling back:', err.message);
  }
  return '/src/style.css';
}
const MAIN_STYLESHEET_HREF = resolveMainStylesheetHref();

const app = express();
app.disable('x-powered-by');

// ── Middleware ────────────────────────────────────────────
// Security headers: sets Content-Security-Policy, X-Frame-Options,
// X-Content-Type-Options, HSTS, etc. CSP is relaxed for the directives
// this site actually needs (inline scripts/styles used across the
// server-rendered pages, LeadConnector chat widget, Google Fonts, and
// media/blob URLs for the hero video), otherwise those would silently break.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https:'],
      // The site relies on inline onclick="" handlers in several server-
      // rendered templates (areaPage.js, blogPostPage.js, etc.) — helmet's
      // CSP defaults scriptSrcAttr to 'none' even when scriptSrc allows
      // 'unsafe-inline', which silently breaks those buttons. Explicitly
      // allow inline event-handler attributes to match scriptSrc.
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      fontSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https:', 'wss:'],
      mediaSrc: ["'self'", 'data:', 'blob:', 'https:'],
      frameSrc: ["'self'", 'https:'],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
// Gzip/brotli-eligible compression for HTML/CSS/JS/JSON responses —
// addresses Ahrefs' "Not compressed" audit finding across all pages.
app.use(compression());
app.use(cors({
  origin: isProd ? false : ['http://localhost:5000', 'http://0.0.0.0:5000'],
  credentials: true,
}));
configureRequestSecurity(app);
// Multipart uploads have their own limits. Ordinary JSON/form requests should
// never be large enough to justify retaining 10 MB per connection.
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Request logger (dev only)
if (!isProd) {
  app.use((req, _res, next) => {
    if (req.path.startsWith('/api')) console.log(`[API] ${req.method} ${req.path}`);
    next();
  });
}

// ── Legacy runtime-uploaded images (pre-Object-Storage) ────
// Older admin uploads were written to disk under public/images. Since the
// container's disk is wiped on every redeploy, this folder is no longer
// where new uploads go (see registerObjectStorageRoutes below), but it's
// kept mounted so any pre-existing files already baked into the repo/dist
// keep resolving.
app.use('/images', express.static(join(__dirname, '..', 'public', 'images')));

// ── Persistent runtime-uploaded files (catalog/portfolio/products/blog/
// reviews) ───────────────────────────────────────────────────────────
// All admin uploads now go to Replit Object Storage instead of local disk,
// because the container filesystem is rebuilt from scratch on every
// deploy/redeploy — anything written to public/images at runtime was
// silently lost the next time the app was published. Files are served from
// /public-objects/<subfolder>/<filename> and persist across redeploys.
registerObjectStorageRoutes(app);

// ── API Routes ────────────────────────────────────────────
// IMPORTANT: /api/admin/reviews MUST be mounted before /api/admin.
// The admin router uses router.use(requireAuth, requireAdmin) which would intercept
// the Google OAuth /callback route (no Bearer token on Google redirect).
app.use('/api/inquiries',        inquiryRoutes);
app.use('/api/orders',           orderRoutes);
app.use('/api/auth',             authRoutes);
app.use('/api/admin/reviews',    reviewRoutes);   // ← before /api/admin
app.use('/api/admin',            adminRoutes);
app.use('/api/track',            trackingRoutes);
app.use('/api/portal',           portalRoutes);
app.use('/api/chat',             chatRoutes);
app.use('/api/blog',             blogRoutes);
app.use('/api/faq',              faqRoutes);
app.use('/api/catalog',          catalogRoutes);
app.use('/api/furniture',        furnitureRoutes);
app.use('/api/portfolio',        portfolioRoutes);
app.use('/api/webhooks',         webhookRoutes);

// ── Public site settings (read-only, safe subset) ──────────
app.get('/api/settings', async (_req, res) => {
  try {
    const result = await query(
      `SELECT key, value FROM site_settings WHERE key = ANY($1)`,
      [['store_banner', 'theme', 'package_card_images', 'packages_hero_video', 'lead_qualification']]
    );
    const settings = {};
    result.rows.forEach(row => { settings[row.key] = row.value; });
    res.json(settings);
  } catch (err) {
    console.error('[Settings] Failed to load public settings:', err.message);
    res.json({});
  }
});

// Health + status
// Public payload is intentionally minimal — version/env/integration flags
// were previously exposed to any unauthenticated caller, which is
// unnecessary information disclosure. Uptime monitors only need `status`.
// The detailed payload is available to logged-in admins at
// GET /api/admin/health (see server/routes/admin.js).
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ── Canonical homepage redirect ───────────────────────────
// /index.html (and /index.html#section) are not the canonical homepage URL.
// Permanently redirect crawlers/users to / so link equity and crawl budget
// only ever accrue to the single canonical address.
app.get('/index.html', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/' + query);
});

// ── Clean URL aliases (no .html) ─────────────────────────
// Serve /login → /login.html, /admin → /admin.html, /portal → /portal.html
// Works in both dev (served from project root via static) and prod (dist).
const htmlAlias = (file) => (_req, res) => {
  const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
  res.sendFile(join(base, file));
};
app.get('/login',  htmlAlias('login.html'));
app.get('/admin',  htmlAlias('admin.html'));
app.get('/portal', htmlAlias('portal.html'));

// ── Canonical URL redirects (no .html) ────────────────────
// /areas, /faq, and /blog are extensionless aliases for pages whose
// declared canonical (in the HTML, sitemap, and llms.txt) is the .html
// route. Serving both formats as 200s forces crawlers to consolidate
// duplicate URLs; 301-redirecting the alias to its canonical keeps a
// single crawlable address per page.
const redirectTo = (path) => (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, path + query);
};
app.get('/faq',   redirectTo('/faq.html'));
app.get('/blog',  redirectTo('/blog.html'));
// SMS 10DLC compliance panels commonly expect /privacy-policy and /terms
// style URLs — alias every reasonable variant to the canonical .html pages
// so whatever URL is pasted into a carrier/compliance form resolves.
app.get(['/privacy', '/privacy-policy'], redirectTo('/privacy.html'));
app.get(['/terms', '/terms-of-service', '/terms-and-conditions'], redirectTo('/terms.html'));
app.get('/about', redirectTo('/about.html'));

// ── Agent-friendly Markdown content negotiation ────────────
// Primary public documents have a concise Markdown representation at the
// same canonical URL. Vary: Accept prevents CDNs from mixing HTML and
// Markdown cache entries. Unsupported media types receive a real 406.
app.use((req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method)) return next();
  const markdown = getAgentMarkdown(req.path);
  if (!markdown) return next();

  res.vary('Accept');
  const representation = selectDocumentRepresentation(req.get('Accept'));
  if (!representation) {
    return res.status(406).type('text/plain; charset=utf-8')
      .send('Not Acceptable. Available representations: text/html, text/markdown.');
  }
  if (representation === 'markdown') {
    return res.status(200).type('text/markdown; charset=utf-8').send(markdown);
  }
  next();
});

// ── Legacy /en/ and /es/ path-prefix redirects ────────────
// This site never used /en/ or /es/ path prefixes for language (it uses
// ?lang=es on the .html routes), but Google has indexed
// https://southfloridapatio.com/en/ from somewhere (old sitemap, external
// backlink, or a prior site structure) and users clicking that result get a
// 404. Rather than leave a dead indexed URL, permanently redirect the
// prefix to the real canonical page so both users and Googlebot land on
// working content and the stale URL drops out of the index over time.
app.get(['/en', '/en/'], (_req, res) => res.redirect(301, '/'));
app.get('/en/*', (req, res) => {
  const rest = req.params[0] || '';
  res.redirect(301, '/' + rest);
});
app.get(['/es', '/es/'], (_req, res) => res.redirect(301, '/?lang=es'));
app.get('/es/*', (req, res) => {
  const rest = req.params[0] || '';
  const sep = rest.includes('?') ? '&' : '?';
  res.redirect(301, `/${rest}${sep}lang=es`);
});

// ── Service-area pages: server-render per city + language ─────────────
// /areas.html is the hub listing all 20 major-Florida-city service areas;
// /areas/<slug>.html is the per-city landing page. Both are rendered per
// request from src/data/serviceAreas.js (single bilingual data source)
// instead of shipping 20+1 pre-generated English-only static files, so
// ?lang=es works the same way it does for /store.html and /blog.html.
app.get('/areas.html', (req, res) => {
  const lang = req.query.lang === 'es' ? 'es' : 'en';
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.send(renderAreaHubPage(lang, MAIN_STYLESHEET_HREF));
});
app.get('/areas', redirectTo('/areas.html'));
app.get('/areas/:slug.html', (req, res, next) => {
  const area = SERVICE_AREAS.find((a) => a.slug === req.params.slug);
  if (!area) return next();
  const lang = req.query.lang === 'es' ? 'es' : 'en';
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.send(renderAreaPage(area, lang, MAIN_STYLESHEET_HREF));
});

// ── Standalone crawlable article pages: /blog/<slug> ──────
// Published blog posts get their own self-canonical, real HTML page with
// per-post title/description/OG/Twitter/JSON-LD metadata, instead of only
// existing behind a client-rendered modal on /blog.html.
app.get('/blog/:slug', async (req, res, next) => {
  const { slug } = req.params;
  if (!/^[a-z0-9-]+$/.test(slug)) return next();
  try {
    const result = await query(
      `SELECT * FROM blog_posts WHERE slug = $1 AND status = 'published'`,
      [slug]
    );
    if (!result.rows.length) return next();
    const post = result.rows[0];

    const reviewsResult = await query(
      `SELECT name, rating, content FROM site_reviews
       WHERE post_id = $1 AND status = 'approved' ORDER BY created_at DESC`,
      [post.id]
    );

    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    const template = readFileSync(join(base, 'blog.html'), 'utf8');
    const lang = post.language === 'es' ? 'es' : 'en';
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderBlogPostPage(template, post, reviewsResult.rows, lang));
  } catch (err) {
    console.error('[Server] Failed to render blog post page:', err.message);
    next();
  }
});
// ── FAQ page: server-render the active language's questions + a matching
// FAQPage JSON-LD directly into the initial HTML (instead of shipping an
// empty schema placeholder that only fills in after client-side fetches
// complete). Language defaults to English — matching this page's
// `<html lang="en">` — and can be requested explicitly via ?lang=es so the
// Spanish content/schema pair is also independently crawlable.
async function renderFaqRoute(req, res) {
  try {
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    const result = await query(
      `SELECT id, question, answer, category, sort_order, language
       FROM faqs
       WHERE status = 'published' AND language = $1
       ORDER BY category ASC, sort_order ASC, id ASC`,
      [lang]
    );
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    const template = readFileSync(join(base, 'faq.html'), 'utf8');
    // Route through the same head (renderPageWithLang) + body (renderBodyI18n)
    // localization pipeline used by the other mostly-static bilingual pages
    // (blog.html, store.html, index/packages/privacy/terms/financing), so the
    // FAQ page's nav/CTA/footer chrome and og:locale are real Spanish from
    // the first byte instead of only being swapped in client-side, before
    // renderFaqPage() layers in the FAQ-specific title/schema/content.
    const withLangHead = renderPageWithLang(template, 'faq', lang);
    const withBodyLang = renderBodyI18n(withLangHead, lang);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderFaqPage(withBodyLang, result.rows, lang));
  } catch (err) {
    console.error('[Server] Failed to render FAQ page:', err.message);
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    res.sendFile(join(base, 'faq.html'));
  }
}
app.get('/faq.html', renderFaqRoute);

// ── Blog archive: server-render the published post list (per language)
// directly into the initial HTML for /blog.html and /blog.html?lang=es, so
// crawlers get real `<a href="/blog/<slug>">` article links and copy
// without waiting on the client-side fetch in loadPosts(). The client
// script still runs afterward for progressive enhancement (e.g. refreshing
// the list on a language toggle without a full page reload).
async function renderBlogArchiveRoute(req, res) {
  try {
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    const result = await query(
      `SELECT id, title, slug, excerpt, author_name, type, cover_image, language, published_at, created_at
       FROM blog_posts
       WHERE status = 'published' AND language = $1
       ORDER BY published_at DESC NULLS LAST, created_at DESC
       LIMIT 50`,
      [lang]
    );
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    const template = readFileSync(join(base, 'blog.html'), 'utf8');
    const withLangHead = renderPageWithLang(template, 'blog', lang);
    const withBodyLang = renderBodyI18n(withLangHead, lang);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderBlogArchivePage(withBodyLang, result.rows, lang));
  } catch (err) {
    console.error('[Server] Failed to render blog archive page:', err.message);
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    res.sendFile(join(base, 'blog.html'));
  }
}
app.get('/blog.html', renderBlogArchiveRoute);

// ── Mostly-static bilingual pages: server-render a language-matched head
// (lang/title/description/canonical/hreflang/OG/Twitter) for both the
// default English URL and its `?lang=es` variant, so each language has its
// own crawlable, self-canonical target instead of every visitor and bot
// always receiving the single default-English head baked into the file.
const STATIC_LANG_PAGES = {
  '/':             'index.html',
  '/packages.html':'packages.html',
  '/about.html':   'about.html',
  '/privacy.html': 'privacy.html',
  '/terms.html':   'terms.html',
  '/financing.html':'financing.html',
};
const STATIC_LANG_KEYS = {
  '/':             'index',
  '/packages.html':'packages',
  '/about.html':   'about',
  '/privacy.html': 'privacy',
  '/terms.html':   'terms',
  '/financing.html':'financing',
};
function renderStaticLangPage(urlPath) {
  return (req, res, next) => {
    try {
      const lang = req.query.lang === 'es' ? 'es' : 'en';
      const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
      const template = readFileSync(join(base, STATIC_LANG_PAGES[urlPath]), 'utf8');
      const withLangHead = renderPageWithLang(template, STATIC_LANG_KEYS[urlPath], lang);
      let out = renderBodyI18n(withLangHead, lang);
      // privacy.html/terms.html ship both languages' text as parallel
      // `[data-legal-lang]` blocks toggled by a `data-active-lang` attribute
      // on <html> — that attribute is normally only set by client JS after
      // reading localStorage, so an `?lang=es` crawler/bot would otherwise
      // see the English block on first paint. Set it server-side so the
      // correct block is visible immediately, matching the requested lang.
      if ((urlPath === '/privacy.html' || urlPath === '/terms.html') && lang === 'es') {
        out = out.replace('<html lang="es">', '<html lang="es" data-active-lang="es">');
      }
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.send(out);
    } catch (err) {
      console.error(`[Server] Failed to render ${urlPath}:`, err.message);
      next();
    }
  };
}
Object.keys(STATIC_LANG_PAGES).forEach((urlPath) => {
  app.get(urlPath, renderStaticLangPage(urlPath));
});

// ── Product catalog (Postgres-backed) ──────────────────────
// storeInfo rarely changes and isn't admin-editable, so it stays in the
// static JSON file; product data comes from the `products` table so admin
// edits (status, price, stock, etc.) persist across deploys and are
// reflected for every visitor immediately.
function rowToCatalogProduct(row) {
  return {
    id: row.id,
    name_en: row.name_en,
    name_es: row.name_es,
    category: row.category,
    subcategory: row.subcategory,
    price: Number(row.price),
    stripe_id: row.stripe_id,
    status: row.status,
    badge_color: row.badge_color,
    cart_action: row.cart_action,
    tags: row.tags || [],
    compatible_with: row.compatible_with || [],
    description_en: row.description_en,
    description_es: row.description_es,
    images: row.images || [],
    variant: row.variant || null,
  };
}
async function getCatalogProducts() {
  const result = await query(`SELECT * FROM products ORDER BY sort_order, id`);
  return result.rows.map(rowToCatalogProduct);
}
async function getPublishedPergolaPages() {
  const result = await query(`
    SELECT p.id, p.slug, p.title, p.title_es, p.description, p.description_es,
           p.image, p.tier, p.sort_order,
           COALESCE(
             json_agg(
               json_build_object(
                 'id', i.id,
                 'image', i.image,
                 'sort_order', i.sort_order,
                 'is_cover', i.is_cover
               )
               ORDER BY i.is_cover DESC, i.sort_order ASC, i.id ASC
             ) FILTER (WHERE i.id IS NOT NULL),
             '[]'::json
           ) AS images
    FROM pergola_catalog_pages p
    LEFT JOIN pergola_catalog_images i ON i.pergola_page_id = p.id
    WHERE p.status = 'active'
    GROUP BY p.id
    ORDER BY p.sort_order ASC, p.id ASC
  `);
  return result.rows;
}
function getStoreInfo() {
  const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..', 'public');
  try {
    const catalog = JSON.parse(readFileSync(join(base, 'api', 'catalog.json'), 'utf-8'));
    return catalog.storeInfo || {};
  } catch {
    return {};
  }
}

// Serves the live catalog as JSON (products from the DB) so admin edits
// show up for customers immediately, without waiting on a rebuild/deploy.
// Declared before static file serving so it takes priority over any
// leftover /api/catalog.json file in dist/public.
app.get('/api/catalog.json', async (_req, res) => {
  try {
    const products = await getCatalogProducts();
    res.json({ storeInfo: getStoreInfo(), products });
  } catch (err) {
    console.error('[Server] Failed to serve /api/catalog.json:', err.message);
    res.status(500).json({ error: 'Failed to load catalog.' });
  }
});

// ── Store catalog page: server-render the full product grid (per language)
// directly into the initial HTML for /store.html and /store.html?lang=es,
// so crawlers get real /store/<sku>.html links, names, prices and images
// without waiting on the client-side loadCatalog()/render() in store.html.
// The client script still runs afterward for progressive enhancement
// (search/filter/sort remain fully interactive).
async function renderStoreRoute(req, res, next) {
  try {
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    const template = readFileSync(join(base, 'store.html'), 'utf8');
    const withLangHead = renderPageWithLang(template, 'store', lang);
    const withBodyLang = renderBodyI18n(withLangHead, lang);
    const products = await getCatalogProducts();
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderStorePage(withBodyLang, products, lang));
  } catch (err) {
    console.error('[Server] Failed to render /store.html:', err.message);
    next();
  }
}
app.get('/store.html', renderStoreRoute);

// ── Crawlable pergola project pages: /pergolas/<slug>.html ──────────────
// The interactive catalog remains available at /catalogo.html, while each
// active project receives a complete HTML page with its own canonical URL,
// images, project-to-project links, language alternates and structured data.
// This lets search engines discover the work without needing to run client JS.
app.get('/pergolas/:slug', async (req, res, next) => {
  const raw = req.params.slug;
  const hasExt = raw.endsWith('.html');
  const slug = hasExt ? raw.slice(0, -5) : raw;
  if (!/^[a-z0-9-]+$/.test(slug)) return next();
  try {
    const pages = await getPublishedPergolaPages();
    const page = pages.find((candidate) => candidate.slug === slug);
    if (!page) return next();
    if (!hasExt) {
      const suffix = req.query.lang === 'es' ? '?lang=es' : '';
      return res.redirect(301, `/pergolas/${slug}.html${suffix}`);
    }
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
    const template = readFileSync(join(base, 'catalogo.html'), 'utf8');
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderPergolaDetailPage(template, page, pages, lang));
  } catch (err) {
    console.error('[Server] Failed to render pergola project page:', err.message);
    next(err);
  }
});

// /setup disabled — admin is provisioned via ADMIN_EMAIL + ADMIN_PASSWORD env/secret at startup
app.get('/setup',  (_req, res) => res.redirect('/login'));

// ── Dynamic sitemap: static pages + service areas + published blog posts ──
app.get('/sitemap.xml', async (_req, res) => {
  try {
    const SITE = 'https://southfloridapatio.com';
    // Pages that ship a server-rendered `?lang=es` variant (see
    // STATIC_LANG_PAGES / renderFaqRoute above) get bilingual hreflang
    // annotations pointing search engines at both language targets;
    // everything else is listed as a single language-neutral URL.
    const bilingualPages = [
      '/', '/packages.html', '/about.html', '/store.html', '/privacy.html', '/terms.html', '/financing.html', '/blog.html', '/faq.html',
      '/areas.html', '/furniture', ...SERVICE_AREAS.map((a) => `/areas/${a.slug}.html`),
    ];
    const monolingualPages = [];
    const furniturePages = await query('SELECT id FROM furniture_products WHERE published=true');
    bilingualPages.push(...furniturePages.rows.map(p => `/furniture/${encodeURIComponent(p.id)}`));
    try {
      const products = await getCatalogProducts();
      // Product detail pages now serve a real, self-canonical Spanish
      // variant via ?lang=es (server/lib/productPage.js), so they get the
      // same hreflang-annotated bilingual <url> pair as the other
      // server-rendered bilingual pages instead of a single English-only
      // <loc> entry.
      bilingualPages.push(...products.map((p) => `/store/${p.id.toLowerCase()}.html`));
    } catch (_) { /* catalog not available — skip product URLs */ }
    try {
      const pergolaPages = await getPublishedPergolaPages();
      bilingualPages.push(...pergolaPages.map((page) => `/pergolas/${page.slug}.html`));
    } catch (_) { /* pergola catalog not available — skip project URLs */ }
    const postsResult = await query(
      `SELECT slug FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC NULLS LAST`
    );
    const blogPages = postsResult.rows.map((r) => `/blog/${r.slug}`);

    const bilingualUrls = bilingualPages.map((p) => {
      const enUrl = `${SITE}${p}`;
      const esUrl = `${SITE}${p}?lang=es`;
      return (
        `  <url>\n` +
        `    <loc>${enUrl}</loc>\n` +
        `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />\n` +
        `    <xhtml:link rel="alternate" hreflang="es" href="${esUrl}" />\n` +
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />\n` +
        `  </url>\n` +
        `  <url>\n` +
        `    <loc>${esUrl}</loc>\n` +
        `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />\n` +
        `    <xhtml:link rel="alternate" hreflang="es" href="${esUrl}" />\n` +
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />\n` +
        `  </url>`
      );
    });
    const plainUrls = [...monolingualPages, ...blogPages]
      .map((p) => `  <url><loc>${SITE}${p}</loc></url>`);
    const urls = [...bilingualUrls, ...plainUrls].join('\n');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`
    );
  } catch (err) {
    console.error('[Sitemap] Failed to generate:', err.message);
    res.status(500).type('application/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n'
    );
  }
});

// ── Local SEO city landing pages: /areas/<city> → 301 → /areas/<city>.html ──
// The .html route is the declared canonical (self-canonical page + sitemap
// entry), so the extensionless alias redirects instead of serving a second
// 200 for the same content.
app.get('/areas/:slug', (req, res, next) => {
  const slug = req.params.slug;
  if (!/^[a-z0-9-]+$/.test(slug)) return next();
  if (!SERVICE_AREAS.some((a) => a.slug === slug)) return next();
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, `/areas/${slug}.html${query}`);
});

// ── Crawlable product detail pages: /store/<sku>[.html] → /store/<sku>.html ──
// Every internal link (store grid cards, compatible-accessory chips, product
// page templates, sitemap.xml) points to the `.html` form, so that must
// resolve directly; the extension-less form is 301-redirected to the
// canonical `.html` URL instead of serving duplicate content at both
// addresses (same reasoning as /areas/:slug above).
app.get('/store/:slug', async (req, res, next) => {
  const raw = req.params.slug;
  const hasExt = raw.endsWith('.html');
  const slug = hasExt ? raw.slice(0, -5) : raw;
  if (!/^[a-z0-9-]+$/.test(slug)) return next();
  const base = isProd ? join(__dirname, '..', 'dist') : join(__dirname, '..');
  const filePath = join(base, 'store', `${slug}.html`);
  if (!hasExt) {
    if (!existsSync(filePath)) return next();
    return res.redirect(301, `/store/${slug}.html`);
  }
  // Always render dynamically from the DB so admin edits (price, status,
  // description, images) appear immediately without a static rebuild.
  // The pre-generated .html files in store/ act as a fallback only.
  try {
    const products = await getCatalogProducts();
    const product = products.find((p) => p.id.toLowerCase() === slug);
    if (!product) {
      if (existsSync(filePath)) return res.sendFile(filePath);
      return next();
    }
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(renderProductPage(product, products, lang, MAIN_STYLESHEET_HREF));
  } catch (err) {
    console.error('[Server] Failed to render product page:', err.message);
    if (existsSync(filePath)) return res.sendFile(filePath);
    next(err);
  }
});

// ── 404 for unknown API paths ─────────────────────────────
// Must run before the static/catch-all fallback below, otherwise unmatched
// /api/* requests would be served the homepage HTML with a 200 instead of
// a proper JSON 404.
app.get('/furniture', async (req, res, next) => {
  try {
    res.type('html').send(renderFurnitureCatalog(await listFurniture(req.query), req.query.lang === 'es' ? 'es' : 'en'));
  } catch (err) { next(err); }
});
app.get('/furniture/:id', async (req, res, next) => {
  try {
    const product = await getFurniture(req.params.id);
    if (!product) return res.status(404).type('html').send('<!doctype html><html><head><title>Furniture not found</title><meta name="robots" content="noindex"></head><body><h1>Furniture not found / Mueble no disponible</h1><a href="/furniture">Back to furniture / Volver a muebles</a></body></html>');
    res.type('html').send(renderFurnitureDetail(product, req.query.lang === 'es' ? 'es' : 'en'));
  } catch (err) { next(err); }
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

// ── Production: serve Vite dist ──────────────────────────
// Any GET request that doesn't match a static file or one of the explicit
// routes above is a genuinely unknown URL — return a real 404 page instead
// of silently serving the homepage (soft-404s waste crawl budget and can
// get junk URLs indexed).
if (isProd) {
  const dist = join(__dirname, '..', 'dist');
  app.use(express.static(dist));
  app.get('*', (req, res) => {
    res.vary('Accept');
    if (selectDocumentRepresentation(req.get('Accept')) === 'markdown') {
      return res.status(404).type('text/markdown; charset=utf-8')
        .send(getAgentFriendly404Markdown());
    }
    res.status(404).sendFile(join(dist, '404.html'));
  });
}

// ── Global error handler ─────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err.message);
  if (err.code === 'RATE_LIMIT_STORE_UNAVAILABLE') {
    res.set('Retry-After', '5');
    return res.status(503).json({
      error: 'Request protection is temporarily unavailable. Please try again shortly.',
    });
  }
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large. Max 10MB.' });
  res.status(500).json({ error: 'Internal server error.' });
});

// ── Ensure admin account exists from env vars ─────────────
// ADMIN_EMAIL (env var) + ADMIN_PASSWORD (secret) → auto-creates admin on boot.
// No endpoint, no UI, no secret code — purely server-side at startup.
async function ensureAdminAccount() {
  const email    = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log('   Admin: ADMIN_EMAIL or ADMIN_PASSWORD not set — skipping auto-create.');
    return;
  }

  try {
    const existing = await query(
      `SELECT id, role FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    // Only set the password from ADMIN_PASSWORD when the account is first created.
    // On subsequent boots we must NOT touch password_hash — the admin may have
    // changed their password via the app (forgot-password/change-password), and
    // overwriting it here would silently revert that change on every restart.
    if (existing.rows.length) {
      await query(
        `UPDATE users SET role = 'admin', email_verified = true WHERE id = $1`,
        [existing.rows[0].id]
      );
      console.log(`   Admin: ensured role/verification for ${email} ✓`);
      return;
    }

    // Create fresh admin account
    const hash = await bcrypt.hash(password, 12);
    await query(
      `INSERT INTO users (email, name, password_hash, role, email_verified) VALUES ($1, $2, $3, 'admin', true)`,
      [email.trim().toLowerCase(), email.split('@')[0], hash]
    );
    console.log(`   Admin: created ${email} ✓`);
  } catch (err) {
    console.error(`   Admin: failed to ensure admin account — ${err.message}`);
  }
}

// ── Boot ─────────────────────────────────────────────────
async function start() {
  try {
    await runMigrations();
    await ensureAdminAccount();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n🚀 API Server ready on port ${PORT}`);
      console.log(`   Health: http://localhost:${PORT}/api/health`);
      // Validate Google OAuth config — hard error in production, warning in dev
      const gClientId    = process.env.GOOGLE_CLIENT_ID;
      const gCallbackUrl = process.env.GOOGLE_CALLBACK_URL;
      if (gClientId && !gCallbackUrl) {
        if (isProd) {
          console.error(`[Server] FATAL: GOOGLE_CLIENT_ID is set but GOOGLE_CALLBACK_URL is missing.`);
          console.error(`         Google OAuth will fail with redirect_uri_mismatch in production.`);
          console.error(`         Set GOOGLE_CALLBACK_URL=https://<your-domain>/api/auth/google/callback`);
          console.error(`         Refusing to start to prevent a broken auth flow.`);
          process.exit(1);
        }
        console.warn(`   Google: ⚠ GOOGLE_CLIENT_ID is set but GOOGLE_CALLBACK_URL is missing.`);
        console.warn(`           OAuth redirects will be guessed from request headers — this WILL`);
        console.warn(`           break behind proxies/CDNs. Set GOOGLE_CALLBACK_URL to fix this.`);
        console.warn(`           Example: https://<your-domain>/api/auth/google/callback`);
      }
      if (!isProd) {
        console.log(`   Notion: ${process.env.NOTION_TOKEN ? '✓ configured' : '✗ not set'}`);
        console.log(`   GHL:    ${process.env.GHL_WEBHOOK_URL || process.env.GHL_API_KEY ? '✓ configured' : '✗ not set'}`);
        if (gClientId && gCallbackUrl) {
          console.log(`   Google: ✓ configured (callback: ${gCallbackUrl})`);
        } else if (!gClientId) {
          console.log(`   Google: ✗ not configured`);
        }
      }
      console.log('');
      // Existing production uploads predate the responsive image pipeline.
      // Start serving first, then migrate them in the background so deployment
      // health checks are never delayed. The job is content-addressed and
      // idempotent; after the first successful run it finds no candidates.
      if (isProd) {
        const timer = setTimeout(() => {
          optimizeExistingImages().catch((error) => {
            console.error('[Images] Background optimization failed:', error.message);
          });
        }, 5_000);
        timer.unref();
      }
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
