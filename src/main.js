/* ═══════════════════════════════════════════════════════════════
   SOUTH FLORIDA PATIO — V2 JavaScript Engine
   ═══════════════════════════════════════════════════════════════ */

import { initI18n, t } from './i18n.js';
import { initCart } from './cart.js';
import { responsiveImageAttributes } from './responsiveImage.js';
// NOTE: the old custom chat.js floating widget is intentionally disabled —
// it rendered its own button in the same bottom-right corner as the
// LeadConnector chat widget script tag now injected on every page, so the
// two icons stacked/overlapped. The LeadConnector widget replaces it.
// The chat.js code + its /api/chat backend route are left in place in case
// this needs to be re-enabled later.

initI18n();

// Marquee rows scroll 0% → -50% of their own width, so a fixed CSS duration
// gets faster the more images a row holds. Compute the duration from the
// row's real width instead so every marquee moves at the same calm px/s.
export function setMarqueeSpeed(el, pxPerSecond = 40) {
  if (!el) return;
  const half = el.scrollWidth / 2;
  if (half > 0) el.style.setProperty('--marquee-duration', `${Math.max(half / pxPerSecond, 20)}s`);
}
// initCart() is handled by DOMContentLoaded inside cart.js or here.

// Meta Pixel — standard event: someone taps a phone link to call the business.
document.addEventListener('click', (e) => {
  const tel = e.target.closest && e.target.closest('a[href^="tel:"]');
  if (tel && window.fbq) window.fbq('track', 'Contact', { content_name: 'phone_call_click' });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ─── Conversion narrative ─────────────────────────────────────────────
     Keeps the existing API-driven portfolio and inquiry flow, while making
     the first visit read like a considered architectural consultation. */
  const safeText = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const storyAnchor = document.querySelector('#packages');
  const story = document.createElement('div');
  story.className = 'conversion-story';
  let featuredProjects = [];
  let minimumInvestment = 15000;
  const renderStory = () => { story.innerHTML = `
    <section class="conversion-block investment-band" id="investment">
      <div>
        <div class="conversion-kicker">${t('landing.investment.kicker')}</div><h2 class="conversion-heading">${t('landing.investment.title')}</h2><p class="conversion-intro">${t('landing.investment.intro')}</p>
      </div>
      <div>
        <div class="investment-label">${t('landing.investment.label')}</div>
        <div class="investment-number" data-min-investment>$${minimumInvestment.toLocaleString('en-US')}+</div>
        <p class="investment-note">${t('landing.investment.note')}</p>
      </div>
    </section>
    <section class="conversion-block project-showcase" id="featured-projects">
      <div class="conversion-kicker">${t('landing.projects.kicker')}</div><h2 class="conversion-heading">${t('landing.projects.title')}</h2><p class="conversion-intro">${t('landing.projects.intro')}</p>
      <div class="project-grid" data-featured-projects><div class="project-card"><div class="project-card-copy"><p>${t('landing.loading')}</p></div></div></div>
    </section>
    <section class="conversion-block">
      <div class="conversion-kicker">${t('landing.studio.kicker')}</div><h2 class="conversion-heading">${t('landing.studio.title')}</h2>
      <div class="studio-grid">
        <div class="studio-point"><b>${t('landing.studio.b1')}</b><p>${t('landing.studio.d1')}</p></div><div class="studio-point"><b>${t('landing.studio.b2')}</b><p>${t('landing.studio.d2')}</p></div><div class="studio-point"><b>${t('landing.studio.b3')}</b><p>${t('landing.studio.d3')}</p></div><div class="studio-point"><b>${t('landing.studio.b4')}</b><p>${t('landing.studio.d4')}</p></div>
      </div>
    </section>
    <section class="conversion-block" id="fit">
      <div class="fit-layout">
        <div><div class="conversion-kicker">${t('landing.fit.kicker')}</div><h2 class="conversion-heading">${t('landing.fit.title')}</h2><ul class="fit-list"><li>${t('landing.fit.li1')}</li><li>${t('landing.fit.li2')}</li><li>${t('landing.fit.li3')}</li><li>${t('landing.fit.li4')}</li></ul></div>
        <div><div class="conversion-kicker">${t('landing.fit.before')}</div><h2 class="conversion-heading">${t('landing.fit.beforeTitle')}</h2><p class="conversion-intro">${t('landing.fit.beforeText')}</p></div>
      </div>
    </section>
    <section class="conversion-block">
      <div class="conversion-kicker">${t('landing.process.kicker')}</div><h2 class="conversion-heading">${t('landing.process.title')}</h2>
      <div class="process-rail">
        <div class="process-step"><span>01</span><h3>${t('landing.process.1t')}</h3><p>${t('landing.process.1d')}</p></div><div class="process-step"><span>02</span><h3>${t('landing.process.2t')}</h3><p>${t('landing.process.2d')}</p></div><div class="process-step"><span>03</span><h3>${t('landing.process.3t')}</h3><p>${t('landing.process.3d')}</p></div><div class="process-step"><span>04</span><h3>${t('landing.process.4t')}</h3><p>${t('landing.process.4d')}</p></div>
      </div>
    </section>`;
  };
  renderStory();
  if (storyAnchor) storyAnchor.parentNode.insertBefore(story, storyAnchor);

  const renderFeatured = (projects) => {
    featuredProjects = projects;
    const grid = story.querySelector('[data-featured-projects]');
    if (!grid || !projects.length) return;
    grid.innerHTML = projects.slice(0, 3).map((p, index) => `
      <article class="project-card">
        <img ${responsiveImageAttributes(p.image, { sizes: '(max-width: 700px) 100vw, 50vw' })} alt="${safeText(p.name || t('landing.projects.title'))}" />
        <div class="project-card-copy"><span class="project-card-meta">${safeText(p.city || '')}${p.type ? ` · ${safeText(p.type)}` : ''}</span><h3>${safeText(document.documentElement.lang === 'es' ? (p.name_es || p.name) : p.name)}</h3><p>${safeText(p.description || t('landing.projectFallback'))}</p></div>
      </article>`).join('');
  };
  fetch('/api/portfolio/projects').then((r) => r.ok ? r.json() : null).then((data) => {
    const projects = data?.projects || [];
    renderFeatured(projects);
    if (projects[0]?.image) document.documentElement.style.setProperty('--hero-project-image', `url("${projects[0].image}")`);
  }).catch(() => {});
  fetch('/api/settings').then((r) => r.ok ? r.json() : null).then((data) => {
    const value = Number(data?.lead_qualification?.minimum_construction_investment);
    if (Number.isFinite(value) && value > 0) minimumInvestment = value;
    const formatted = `$${minimumInvestment.toLocaleString('en-US')}+`;
    story.querySelector('[data-min-investment]').textContent = formatted;
    document.querySelectorAll('[data-hero-min-investment]').forEach((el) => { el.textContent = formatted; });
  }).catch(() => {});
  window.addEventListener('sfp:langchange', () => { renderStory(); renderFeatured(featuredProjects); });
  document.querySelectorAll('.highlight-icon').forEach((el, index) => { el.textContent = ['01','02','03','04'][index] || '•'; el.classList.add('no-emoji'); });
  document.querySelectorAll('[data-i18n="blog.review.btn"],[data-i18n="blog.review.google.btn"]').forEach((el) => { el.textContent = el.textContent.replace(/^[^A-Za-z]+/, ''); });

  /* ─── 1. SEAMLESS DUAL VIDEO LOOP & OVERLAY ─────────────────────────────── */
  const videoA = document.getElementById('video-A');
  const videoBg = document.querySelector('.video-bg');
  const videoOverlay = document.querySelector('.video-overlay');
  const scenes = document.querySelectorAll('.scroll-scene');
  let totalCinematicHeight = 0;

  // Dual Video Loop Engine — only video-A ships in the initial HTML (with
  // preload="none" + poster) so the homepage isn't asked to fetch two
  // copies of the hero clip before the visitor does anything. video-B is
  // created here, lazily, once video-A actually starts playing, and is
  // only used for the crossfade handoff.
  if (videoA && videoBg) {
    let activeVideo = videoA;
    let nextVideo = null;
    const crossfadeDuration = 1.0; // 1 second crossfade
    let didScheduleNext = false;

    function createNextVideo() {
      const v = document.createElement('video');
      v.id = 'video-B';
      v.className = 'dual-video';
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      videoA.querySelectorAll('source').forEach((source) => {
        v.appendChild(source.cloneNode());
      });
      videoOverlay ? videoBg.insertBefore(v, videoOverlay) : videoBg.appendChild(v);
      return v;
    }

    videoA.play().catch(e => console.log('Autoplay prevented', e));

    function monitorVideo() {
      if (!nextVideo && activeVideo.duration > 0 &&
          activeVideo.currentTime >= (activeVideo.duration - crossfadeDuration * 2)) {
        // Lazily instantiate the second video shortly before it's needed.
        nextVideo = createNextVideo();
      }

      if (nextVideo && !didScheduleNext && activeVideo.duration > 0 &&
          activeVideo.currentTime >= (activeVideo.duration - crossfadeDuration)) {

        didScheduleNext = true;
        nextVideo.currentTime = 0;
        nextVideo.play().catch(e => console.log(e));

        // CSS Transition handles the fade via classes
        nextVideo.classList.add('active-video');
        activeVideo.classList.remove('active-video');

        // Wait for crossfade to finish, then pause old video
        setTimeout(() => {
          activeVideo.pause();
          // Swap logic
          const temp = activeVideo;
          activeVideo = nextVideo;
          nextVideo = temp;
          didScheduleNext = false;
        }, crossfadeDuration * 1000);
      }
      requestAnimationFrame(monitorVideo);
    }
    requestAnimationFrame(monitorVideo);
  }

  // Cinematic Scroll Overlay calculation
  function calculateCinematicHeight() {
    totalCinematicHeight = 0;
    scenes.forEach(s => totalCinematicHeight += s.offsetHeight);
    updateOverlay();
  }

  function updateOverlay() {
    if (!totalCinematicHeight) return;
    const scrollY = window.scrollY;
    const clampedScroll = Math.max(0, Math.min(scrollY, totalCinematicHeight));
    const progress = totalCinematicHeight > 0 ? clampedScroll / totalCinematicHeight : 0;
    
    if (videoOverlay) {
      // Keep the video clean in every theme — no scroll-driven color wash
      // that tints the footage with the theme's background color.
      videoOverlay.style.background = 'transparent';
    }
  }

  window.addEventListener('scroll', updateOverlay, { passive: true });
  window.addEventListener('resize', calculateCinematicHeight);
  calculateCinematicHeight();


  /* ─── 2. SCENE CONTENT VISIBILITY ────────────────────────── */
  const sceneObserverOptions = {
    root: null,
    rootMargin: '0px',
    threshold: [0, 0.1, 0.3, 0.6, 1.0]
  };

  const sceneObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      // Scene content visibility
      if (entry.intersectionRatio >= 0.3) {
        entry.target.classList.add('visible');
      } else if (entry.intersectionRatio < 0.1) {
        entry.target.classList.remove('visible');
      }
    });
  }, sceneObserverOptions);

  document.querySelectorAll('.scene-content').forEach(content => {
    sceneObserver.observe(content);
  });

  /* ─── 3. HEADER SCROLL EFFECT ────────────────────────────── */
  const header = document.getElementById('site-header');
  
  function updateHeader() {
    if (window.scrollY > 50) {
      header.classList.add('header-scrolled');
    } else {
      header.classList.remove('header-scrolled');
    }
  }
  
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader(); // Init


  /* ─── 4. MOBILE MENU ─────────────────────────────────────── */
  const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
  const mobileMenuOverlay = document.querySelector('.mobile-menu-overlay');
  
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      document.body.classList.toggle('menu-open');
      if (document.body.classList.contains('menu-open')) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    });
  }

  // Close menu on link click
  if (mobileMenuOverlay) {
    const mobileLinks = mobileMenuOverlay.querySelectorAll('.mobile-nav-link');
    mobileLinks.forEach(link => {
      link.addEventListener('click', () => {
        document.body.classList.remove('menu-open');
        document.body.style.overflow = '';
      });
    });
  }


  /* ─── 3b. RE-SCROLL TO HASH AFTER ASYNC CONTENT LOADS ───────
     Materials, Portfolio, Blog and Reviews are all fetched from the API
     and injected into the page *after* the initial render. If someone
     navigates here with a URL hash (e.g. clicking "Contact" from another
     page → "/#contact"), the browser jumps to that anchor immediately,
     before that async content has added its height to the page. The
     later content then pushes everything below it further down, leaving
     the scroll position stuck inside an earlier section (commonly
     Materials) instead of landing on the intended one (e.g. Contact).
     Fix: whenever one of those async sections finishes rendering, if the
     URL still carries the original hash, re-run the scroll-into-view. */
  function rescrollToHashIfNeeded() {
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ block: 'start' });
  }
  window.__sfpRescrollToHash = rescrollToHashIfNeeded;

  /* ─── 4b. CATALOG MOSAIC (infinite, draggable, tap-to-select) ───
     Three rows of material photos, each auto-scrolling side to side in an
     infinite loop (CSS animation). A row can be grabbed with a mouse or a
     finger and dragged — that pauses the auto-scroll while dragging, then
     hands back to it on release. Tapping a tile (when the tap wasn't part
     of a drag) toggles it into the selection stack, which later feeds the
     "Get a Quote" form. */
  const selectedMaterials = new Map(); // id -> material
  let CATALOG_MATERIALS = []; // fetched from /api/catalog/materials — admin-managed

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getMaterialName(m) {
    const lang = document.documentElement.lang || 'en';
    return lang === 'es' ? (m.name_es || m.name) : m.name;
  }

  function buildRowItems(rowIndex, totalRows) {
    const n = CATALOG_MATERIALS.length;
    const perRow = Math.ceil(n / totalRows);
    const start = rowIndex * perRow;
    const items = CATALOG_MATERIALS.slice(start, start + perRow);
    return items.length ? items : CATALOG_MATERIALS.slice(0, perRow);
  }

  function tileMarkup(m) {
    const name = escapeHtml(getMaterialName(m));
    return `
      <div class="catalog-tile" data-id="${m.id}">
        <img ${responsiveImageAttributes(m.image, { sizes: '220px' })} alt="${name}" draggable="false" />
        <div class="catalog-tile-label">${name}</div>
        <div class="catalog-tile-check">&#10003;</div>
      </div>`;
  }

  function renderCatalogRow(rowEl, items, direction) {
    if (!rowEl) return;
    rowEl.dataset.dir = direction;
    // Duplicate the row's items so the 0%→-50% translate loop is seamless.
    rowEl.innerHTML = [...items, ...items].map(tileMarkup).join('');
  }

  function makeRowDraggable(rowEl) {
    if (!rowEl) return;
    let isDown = false;
    let dragged = false;
    let startX = 0;
    let startTranslate = 0;

    function currentTranslateX() {
      const m = new DOMMatrixReadOnly(window.getComputedStyle(rowEl).transform);
      return m.m41 || 0;
    }
    function down(x) {
      isDown = true;
      dragged = false;
      startX = x;
      startTranslate = currentTranslateX();
      rowEl.classList.add('dragging');
      rowEl.style.transform = `translate3d(${startTranslate}px,0,0)`;
    }
    function move(x) {
      if (!isDown) return;
      const dx = x - startX;
      if (Math.abs(dx) > 4) dragged = true;
      rowEl.style.transform = `translate3d(${startTranslate + dx}px,0,0)`;
    }
    function up() {
      if (!isDown) return;
      isDown = false;
      rowEl.classList.remove('dragging');
      // Hand control back to the CSS loop. A small visual jump back to the
      // keyframe path is an acceptable tradeoff for keeping this simple.
      setTimeout(() => { rowEl.style.transform = ''; }, 60);
    }

    rowEl.addEventListener('mousedown', (e) => { down(e.clientX); e.preventDefault(); });
    window.addEventListener('mousemove', (e) => move(e.clientX));
    window.addEventListener('mouseup', up);
    rowEl.addEventListener('touchstart', (e) => down(e.touches[0].clientX), { passive: true });
    rowEl.addEventListener('touchmove', (e) => move(e.touches[0].clientX), { passive: true });
    rowEl.addEventListener('touchend', up);

    rowEl.addEventListener('click', (e) => {
      if (dragged) { dragged = false; return; }
      const tile = e.target.closest('.catalog-tile');
      if (tile) toggleMaterialSelection(tile.dataset.id);
    });
  }

  function toggleMaterialSelection(id) {
    const material = CATALOG_MATERIALS.find((m) => m.id === id);
    if (!material) return;
    const tiles = document.querySelectorAll(`.catalog-tile[data-id="${id}"]`);
    if (selectedMaterials.has(id)) {
      selectedMaterials.delete(id);
      tiles.forEach((el) => el.classList.remove('selected'));
    } else {
      selectedMaterials.set(id, material);
      tiles.forEach((el) => el.classList.add('selected'));
    }
    renderCatalogStack();
  }

  function renderCatalogStack() {
    const stackEl = document.getElementById('catalog-stack');
    const thumbsEl = document.getElementById('catalog-stack-thumbs');
    const countEl = document.getElementById('catalog-stack-count');
    if (stackEl && thumbsEl && countEl) {
      const items = [...selectedMaterials.values()];
      countEl.textContent = String(items.length);
      stackEl.style.display = items.length ? 'flex' : 'none';
      const shown = items.slice(-5);
      thumbsEl.innerHTML = shown.map((m, i) => `
        <div class="catalog-stack-thumb" data-id="${m.id}"
             style="left:${i * 6}px; transform: rotate(${(i - (shown.length - 1) / 2) * 6}deg); z-index:${i};">
          <img ${responsiveImageAttributes(m.image, { sizes: '56px' })} alt="" />
        </div>`).join('');
      thumbsEl.querySelectorAll('.catalog-stack-thumb').forEach((thumb) => {
        thumb.addEventListener('click', () => toggleMaterialSelection(thumb.dataset.id));
      });
    }
    renderQuoteMaterialsSummary();
  }

  function renderQuoteMaterialsSummary() {
    const summaryEl = document.getElementById('catalog-selected-summary');
    if (!summaryEl) return;
    const items = [...selectedMaterials.values()];
    if (!items.length) {
      summaryEl.innerHTML = `<p class="catalog-summary-empty" data-i18n="catalog.summary.empty">${t('catalog.summary.empty')}</p>`;
      return;
    }
    summaryEl.innerHTML = items.map((m) => {
      const name = escapeHtml(getMaterialName(m));
      return `<div class="csm-thumb" title="${name}"><img ${responsiveImageAttributes(m.image, { sizes: '64px' })} alt="${name}" /></div>`;
    }).join('');
  }

  async function initCatalog() {
    const rows = [
      { el: document.getElementById('catalog-row-1'), dir: 'normal' },
      { el: document.getElementById('catalog-row-2'), dir: 'reverse' },
      { el: document.getElementById('catalog-row-3'), dir: 'normal' },
    ];
    if (!rows[0].el) return;
    try {
      const res = await fetch('/api/catalog/materials');
      if (res.ok) {
        const data = await res.json();
        CATALOG_MATERIALS = data.materials || [];
      }
    } catch (_) { /* fall through with whatever we have (likely empty) */ }
    if (!CATALOG_MATERIALS.length) return; // nothing to show — admin hasn't added materials yet
    rows.forEach((row, i) => renderCatalogRow(row.el, buildRowItems(i, rows.length), row.dir));
    rows.forEach((row) => makeRowDraggable(row.el));
    rows.forEach((row) => setMarqueeSpeed(row.el));
    renderQuoteMaterialsSummary();
    rescrollToHashIfNeeded();
  }

  initCatalog();

  /* ─── 4a. PORTFOLIO GRID (recent, named builds) ───────────────
     Static-ish grid of completed projects, admin-managed via
     /api/portfolio/admin. Sits above the Catalog mosaic. */
  let PORTFOLIO_PROJECTS = [];

  function getProjectName(p) {
    const lang = document.documentElement.lang || 'en';
    return lang === 'es' ? (p.name_es || p.name) : p.name;
  }

  function renderPortfolioGrid() {
    const grid = document.getElementById('portfolio-grid');
    if (!grid || !PORTFOLIO_PROJECTS.length) return;
    grid.innerHTML = PORTFOLIO_PROJECTS.map((p) => {
      const name = escapeHtml(getProjectName(p));
      return `
        <article class="portfolio-item">
          <img ${responsiveImageAttributes(p.image, { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw' })} alt="${name}" />
          <div class="portfolio-overlay"><span class="portfolio-name">${name}</span></div>
        </article>`;
    }).join('');
  }

  async function initPortfolio() {
    const grid = document.getElementById('portfolio-grid');
    if (!grid) return;
    try {
      const res = await fetch('/api/portfolio/projects');
      if (res.ok) {
        const data = await res.json();
        // "Recent Work" and "Our Projects" (mosaic) are independent
        // flags now — a project can show in either, both, or neither.
        // See the materials mosaic script for the mosaic side.
        PORTFOLIO_PROJECTS = (data.projects || [])
          .filter((p) => p.showInRecent !== false)
          .slice(0, 8);
      }
    } catch (_) { /* fall through with whatever we have (likely empty) */ }
    renderPortfolioGrid();
    rescrollToHashIfNeeded();
  }

  initPortfolio();
  window.addEventListener('sfp:langchange', renderPortfolioGrid);

  // Tile/summary labels follow the active language; re-render text in place.
  window.addEventListener('sfp:langchange', () => {
    document.querySelectorAll('.catalog-tile').forEach((tile) => {
      const material = CATALOG_MATERIALS.find((m) => m.id === tile.dataset.id);
      if (!material) return;
      const label = tile.querySelector('.catalog-tile-label');
      const img = tile.querySelector('img');
      const name = getMaterialName(material);
      if (label) label.textContent = name;
      if (img) img.alt = name;
    });
    renderQuoteMaterialsSummary();
  });


  /* ─── 5. MULTI-STEP CONTACT FORM ─────────────────────────── */
  const contactForm = document.getElementById('contact-form');
  const steps = document.querySelectorAll('.form-step');
  const dots = document.querySelectorAll('.progress-dot');
  let currentStep = 1;

  function goToStep(stepNum) {
    steps.forEach(s => s.classList.remove('active'));
    dots.forEach(d => {
      d.classList.remove('active');
      if (parseInt(d.dataset.step) < stepNum) {
        d.classList.add('completed');
      } else {
        d.classList.remove('completed');
      }
    });

    const targetStep = document.querySelector(`.form-step[data-step="${stepNum}"]`);
    const targetDot = document.querySelector(`.progress-dot[data-step="${stepNum}"]`);
    
    if (targetStep) targetStep.classList.add('active');
    if (targetDot) targetDot.classList.add('active');
    
    currentStep = stepNum;
  }

  // Next buttons
  document.querySelectorAll('.form-next').forEach(btn => {
    btn.addEventListener('click', () => {
      // Basic validation
      const currentStepEl = document.querySelector(`.form-step[data-step="${currentStep}"]`);
      const inputs = currentStepEl.querySelectorAll('input[required], select[required], textarea[required]');
      let valid = true;
      
      inputs.forEach(input => {
        if (!input.checkValidity()) {
          input.reportValidity();
          valid = false;
        }
      });
      
      if (valid && currentStep < 3) {
        goToStep(currentStep + 1);
      }
    });
  });

  // Back buttons
  document.querySelectorAll('.form-back').forEach(btn => {
    btn.addEventListener('click', () => {
      if (currentStep > 1) goToStep(currentStep - 1);
    });
  });

  // Budget selector
  const budgetOptions = document.querySelectorAll('.budget-option');
  const budgetInput = document.getElementById('c-budget');
  
  budgetOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      budgetOptions.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      if (budgetInput) {
        budgetInput.value = opt.dataset.value;
      }
    });
  });

  // Form submission
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn = contactForm.querySelector('[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '…'; }
      const formError = document.getElementById('form-error');
      if (formError) formError.style.display = 'none';

      // Collect all form fields
      const fd = new FormData(contactForm);
      const params = new URLSearchParams(window.location.search);
      const attribution = {
        utm_source: params.get('utm_source') || '',
        utm_medium: params.get('utm_medium') || '',
        utm_campaign: params.get('utm_campaign') || '',
        utm_content: params.get('utm_content') || '',
        meta_campaign_id: params.get('campaign_id') || params.get('meta_campaign_id') || '',
        meta_ad_set_id: params.get('adset_id') || params.get('ad_set_id') || params.get('meta_ad_set_id') || '',
        meta_ad_id: params.get('ad_id') || params.get('meta_ad_id') || '',
      };
      const isMetaTraffic = ['meta', 'facebook', 'instagram', 'ig'].includes(attribution.utm_source.toLowerCase())
        || Boolean(attribution.meta_campaign_id || attribution.meta_ad_set_id || attribution.meta_ad_id);
      const payload = {
        name:             (fd.get('name')     || '').trim(),
        email:            (fd.get('email')    || '').trim(),
        phone:            '',
        city:             (fd.get('city')     || '').trim(),
        project_type:     (fd.get('project_type') || '').trim(),
        project_goal:     (fd.get('message')  || '').trim(),
        zip_code:         (fd.get('zip')      || '').trim(),
        backyard_size:    (fd.get('size')     || '').trim(),
        budget_range:     (fd.get('budget')   || '').trim(),
        package_interest: (fd.get('package')  || '').trim(),
        timeline:         (fd.get('timeline') || '').trim(),
        message:          (fd.get('message')  || '').trim(),
        language:         document.documentElement.lang || 'en',
        source:           isMetaTraffic ? 'meta_ads' : 'contact_form',
        attribution,
        tc_accepted:      true,
        tc_version:       '1.1',
        sms_consent:      fd.get('sms_consent') === 'on',
        selected_materials: [...selectedMaterials.values()].map((m) => ({
          id: m.id, name: getMaterialName(m), image: m.image,
        })),
      };

      let inquiryId = null;
      let needsVerification = false;
      try {
        const res = await fetch('/api/inquiries', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed.');
        inquiryId = data.id;
        needsVerification = data.verification === 'sent' && !!data.verify_token;
        if (needsVerification) {
          pendingVerifyToken = data.verify_token;
          try { sessionStorage.setItem('sfp_verify_token', pendingVerifyToken); } catch {}
        }
        // Meta Pixel — standard event: lead form submitted successfully
        if (window.fbq) {
          window.fbq('track', 'Lead', {
            content_name: 'quote_request_form',
            content_category: payload.package_interest || 'general',
          });
        }
      } catch (err) {
        console.warn('[Form] API error (non-blocking):', err.message);
        const errorEl = document.getElementById('form-error');
        if (errorEl) {
          errorEl.textContent = t('landing.formError');
          errorEl.style.display = 'block';
        }
        return;
      } finally {
        if (submitBtn) { submitBtn.disabled = false; }
      }

      // Hide all steps
      steps.forEach(s => s.style.display = 'none');
      document.querySelector('.form-progress').style.display = 'none';

      // Show either the email-code verification step (anti-fake-lead check)
      // or the plain success message when no code email could be sent.
      const successEl = document.getElementById('form-success');
      if (needsVerification && inquiryId) {
        const verifyEl = document.getElementById('form-verify');
        if (verifyEl) verifyEl.style.display = 'block';
        const codeInput = document.getElementById('verify-code-input');
        if (codeInput) { codeInput.value = ''; codeInput.focus(); }
        // Fresh inquiry — restore the resend link in case a previous one hid it
        const resendEl = document.getElementById('verify-resend-link');
        if (resendEl) resendEl.style.display = '';
        return; // success shown after the code is confirmed (or skipped)
      }
      if (successEl) successEl.style.display = 'block';
      scheduleFormReset();
    });

    // Show success then reset the whole form back to step 1 after 4s.
    function scheduleFormReset() {
      const successEl = document.getElementById('form-success');
      setTimeout(() => {
        contactForm.reset();
        steps.forEach(s => s.style.display = '');
        document.querySelector('.form-progress').style.display = 'flex';
        if (successEl) successEl.style.display = 'none';

        // Reset budget
        budgetOptions.forEach(o => o.classList.remove('selected'));
         const defaultBudget = document.querySelector('.budget-option[data-value="30k-50k"]');
        if (defaultBudget) defaultBudget.classList.add('selected');
         if (budgetInput) budgetInput.value = '30k-50k';

        // Reset catalog selection too — a fresh inquiry shouldn't inherit
        // the previous one's materials.
        selectedMaterials.clear();
        document.querySelectorAll('.catalog-tile.selected').forEach((el) => el.classList.remove('selected'));
        renderCatalogStack();

        goToStep(1);
      }, 4000);
    }

    // ── Email code verification (anti-fake submissions) ────
    // The opaque token also survives a reload within the tab session.
    let pendingVerifyToken = null;
    try { pendingVerifyToken = sessionStorage.getItem('sfp_verify_token') || null; } catch {}
    const verifyBtn    = document.getElementById('verify-code-btn');
    const verifyInput  = document.getElementById('verify-code-input');
    const verifyErr    = document.getElementById('verify-error');
    const resendLink   = document.getElementById('verify-resend-link');
    const verifyPanel  = document.getElementById('form-verify');

    function showVerifyError(msg) {
      if (!verifyErr) return;
      verifyErr.textContent = msg;
      verifyErr.style.display = 'block';
    }

    function finishVerification() {
      if (verifyPanel) verifyPanel.style.display = 'none';
      if (verifyErr) verifyErr.style.display = 'none';
      pendingVerifyToken = null;
      try { sessionStorage.removeItem('sfp_verify_token'); } catch {}
      const successEl = document.getElementById('form-success');
      if (successEl) successEl.style.display = 'block';
      scheduleFormReset();
    }

    if (verifyBtn) {
      verifyBtn.addEventListener('click', async () => {
        const code = (verifyInput?.value || '').trim();
        const isEs = (document.documentElement.lang || 'en') === 'es';
        if (!/^\d{6}$/.test(code)) {
          showVerifyError(isEs ? 'Ingresa el código de 6 dígitos.' : 'Enter the 6-digit code.');
          return;
        }
        if (!pendingVerifyToken) { finishVerification(); return; }
        verifyBtn.disabled = true;
        try {
          const res = await fetch('/api/inquiries/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: pendingVerifyToken, code }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Invalid code.');
          finishVerification();
        } catch (err) {
          showVerifyError(isEs ? 'Código inválido o vencido. Revisa tu correo e intenta de nuevo.' : 'Invalid or expired code. Check your email and try again.');
        } finally {
          verifyBtn.disabled = false;
        }
      });
    }

    if (resendLink) {
      resendLink.addEventListener('click', async (e) => {
        e.preventDefault();
        if (!pendingVerifyToken) return;
        const isEs = (document.documentElement.lang || 'en') === 'es';
        try {
          const res = await fetch('/api/inquiries/resend-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: pendingVerifyToken }),
          });
          const data = await res.json();
          if (!res.ok) {
            // Hard cap of 3 resends per inquiry (anti-bot)
            if (data.code === 'RESEND_LIMIT') {
              resendLink.style.display = 'none';
              showVerifyError(isEs
                ? 'Ya se alcanzó el límite de reenvíos. Revisa tu bandeja de spam o envía el formulario de nuevo.'
                : 'Resend limit reached. Check your spam folder or submit the form again.');
              return;
            }
            throw new Error(data.error || 'Failed.');
          }
          if (verifyErr) verifyErr.style.display = 'none';
          resendLink.textContent = isEs ? 'Código reenviado ✓' : 'Code resent ✓';
          setTimeout(() => {
            resendLink.textContent = isEs ? 'Reenviar código' : 'Resend code';
          }, 4000);
        } catch {
          showVerifyError(isEs ? 'No se pudo reenviar el código. Intenta en unos minutos.' : 'Could not resend the code. Try again in a few minutes.');
        }
      });
    }
  }


  /* ─── 7. SCROLL REVEAL FOR NORMAL SECTIONS ───────────────── */
  const revealElements = document.querySelectorAll('.section-label, .section-title, .package-card, .highlight-item, .contact-card');
  
  const revealOptions = {
    root: null,
    rootMargin: '0px 0px -50px 0px',
    threshold: 0.1
  };

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, revealOptions);

  revealElements.forEach(el => {
    // Make sure they have transition classes applied from CSS initially
    revealObserver.observe(el);
  });

  /* ─── 8. BLOG POSTS ─────────────────────────────────────── */
  (async function loadBlogSection() {
    try {
      const res = await fetch('/api/blog/posts');
      if (!res.ok) return;
      const data = await res.json();
      const posts = (data.posts || []).slice(0, 6);
      if (!posts.length) return;

      const section = document.getElementById('blog');
      const grid    = document.getElementById('blog-grid');
      if (!section || !grid) return;

      section.style.display = '';

      const lang = document.documentElement.lang || 'en';
      const readLabel = lang === 'es' ? 'Leer más →' : 'Read more →';

      grid.innerHTML = posts.map(p => {
        const date = new Date(p.published_at || p.created_at).toLocaleDateString(
          lang === 'es' ? 'es-US' : 'en-US',
          { year: 'numeric', month: 'long', day: 'numeric' }
        );
        const safeTitle   = p.title.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
        const safeExcerpt = p.excerpt ? p.excerpt.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : '';
        const imgHtml = p.cover_image
          ? '<img class="blog-card-img" ' + responsiveImageAttributes(p.cover_image, { sizes: '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw' }) + ' alt="' + safeTitle + '" />'
          : '<div class="blog-card-img-placeholder">🌿</div>';
        const safeSlug = encodeURIComponent(p.slug || '');
        return '<a class="blog-card" href="/blog/' + safeSlug + '">' +
          imgHtml +
          '<div class="blog-card-body">' +
            '<div class="blog-card-date">' + date + '</div>' +
            '<h3 class="blog-card-title">' + safeTitle + '</h3>' +
            (safeExcerpt ? '<p class="blog-card-excerpt">' + safeExcerpt + '</p>' : '') +
            '<span class="blog-card-read">' + readLabel + '</span>' +
          '</div>' +
        '</a>';
      }).join('');

      grid.querySelectorAll('.blog-card').forEach(c => revealObserver.observe(c));
      rescrollToHashIfNeeded();
    } catch (_) { /* silently ignore — blog is optional */ }
  })();

  /* ─── 9. REVIEW MODAL ────────────────────────────────────── */
  let _reviewRating = 5;
  const reviewOverlay = document.getElementById('review-modal-overlay');
  const openReviewBtn = document.getElementById('open-review-modal');
  const closeReviewBtn = document.getElementById('review-modal-close');

  if (openReviewBtn)  openReviewBtn.addEventListener('click',  () => reviewOverlay.classList.add('open'));
  if (closeReviewBtn) closeReviewBtn.addEventListener('click', () => reviewOverlay.classList.remove('open'));
  if (reviewOverlay)  reviewOverlay.addEventListener('click', e => { if (e.target === reviewOverlay) reviewOverlay.classList.remove('open'); });

  const starEls = document.querySelectorAll('#review-stars span');
  function setStars(n) {
    _reviewRating = n;
    starEls.forEach(x => x.classList.toggle('active', Number(x.dataset.val) <= n));
  }
  starEls.forEach(s => {
    s.addEventListener('click',      () => setStars(Number(s.dataset.val)));
    s.addEventListener('mouseenter', () => starEls.forEach(x => x.classList.toggle('active', Number(x.dataset.val) <= Number(s.dataset.val))));
  });
  if (starEls.length) {
    document.getElementById('review-stars').addEventListener('mouseleave', () => setStars(_reviewRating));
    setStars(5);
  }

  /* ─── 9a-2. REVIEW PHOTO LIGHTBOX ────────────────────────── */
  (function initPhotoLightbox() {
    const overlay = document.getElementById('photo-lightbox-overlay');
    const img = document.getElementById('photo-lightbox-img');
    const closeBtn = document.getElementById('photo-lightbox-close');
    if (!overlay || !img) return;

    function open(src) {
      img.src = src;
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
    function close() {
      overlay.classList.remove('open');
      img.src = '';
      document.body.style.overflow = '';
    }
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.addEventListener('click', (e) => {
      if (e.target.matches('.review-bubble-photos img')) open(e.target.src);
    });
  })();

  /* ─── 9b. REVIEWS SUMMARY BANNER ─────────────────────────── */
  (async function initReviewsSummary() {
    const wrap  = document.getElementById('reviews-summary');
    const toggle = document.getElementById('reviews-summary-toggle');
    const sortSel = document.getElementById('reviews-sort');
    if (!wrap) return;

    let allReviews = [];

    function starStr(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

    function renderList() {
      const list = document.getElementById('reviews-summary-list');
      const sorted = allReviews.slice();
      if (sortSel.value === 'high') sorted.sort((a, b) => b.rating - a.rating);
      else if (sortSel.value === 'low') sorted.sort((a, b) => a.rating - b.rating);
      else sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      list.innerHTML = sorted.map(r => {
        const name = (r.name || '').replace(/</g, '&lt;');
        const photos = Array.isArray(r.photos) && r.photos.length
          ? '<div class="review-bubble-photos">' + r.photos.map((p, i) => '<img ' + responsiveImageAttributes(p, { sizes: '160px' }) + ' alt="Photo ' + (i + 1) + ' from ' + (name || 'customer') + '\u2019s South Florida Patio review" />').join('') + '</div>'
          : '';
        const text = (r.content || '').replace(/</g, '&lt;');
        return '<div class="review-bubble">' +
          '<div class="review-bubble-head"><span class="review-bubble-name">' + name + '</span>' +
          '<span class="review-bubble-stars">' + starStr(r.rating || 5) + '</span></div>' +
          '<div class="review-bubble-text">' + text + '</div>' + photos +
          '</div>';
      }).join('');
    }

    try {
      const res = await fetch('/api/blog/reviews');
      const data = await res.json();
      allReviews = Array.isArray(data.reviews) ? data.reviews : [];
      if (!allReviews.length) return;

      const avg = allReviews.reduce((s, r) => s + (r.rating || 0), 0) / allReviews.length;
      document.getElementById('reviews-summary-score').textContent = avg.toFixed(1);
      document.getElementById('reviews-summary-stars').textContent = starStr(Math.round(avg));
      const countLabel = t('reviews.summary.count');
      document.getElementById('reviews-summary-count').textContent = allReviews.length + ' ' + countLabel;

      renderList();
      wrap.style.display = 'block';

      toggle.addEventListener('click', () => wrap.classList.toggle('open'));
      sortSel.addEventListener('change', renderList);
      rescrollToHashIfNeeded();
    } catch (_) { /* silently ignore — banner is optional */ }
  })();

  const rvSubmit = document.getElementById('rv-submit');
  if (rvSubmit) {
    rvSubmit.addEventListener('click', async () => {
      const name    = (document.getElementById('rv-name').value || '').trim();
      const content = (document.getElementById('rv-msg').value  || '').trim();
      if (!name || !content) return;
      rvSubmit.disabled = true;
      try {
        const r = await fetch('/api/blog/reviews', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ name, content, rating: _reviewRating }),
        });
        if (r.ok) {
          const successEl = document.getElementById('rv-success');
          successEl.style.display = 'block';
          document.getElementById('rv-name').value = '';
          document.getElementById('rv-msg').value  = '';
          setStars(5);
          setTimeout(() => {
            reviewOverlay.classList.remove('open');
            successEl.style.display = 'none';
          }, 2600);
        }
      } catch (_) { /* silent */ }
      rvSubmit.disabled = false;
    });
  }

});

/* PERGOLA COLLECTION MOSAIC — "Our Projects"
   Tiles pull from the public pergola collection and link directly to
   the corresponding page in the editorial catalog. */
document.addEventListener('DOMContentLoaded', async () => {
  const track = document.querySelector('[data-materials-track]');
  const marquee = document.querySelector('[data-materials-marquee]');
  if (!track || !marquee) return;

  const SHAPES = ['landscape', 'wide', 'square', 'landscape'];
  function escapeAttr(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  let pergolaPages = [];
  try {
    const res = await fetch('/api/catalog/pergolas');
    if (res.ok) {
      const data = await res.json();
      pergolaPages = data.pages || [];
    }
  } catch (_) { /* leave empty; section will just show nothing */ }

  const lang = document.documentElement.lang || 'en';
  const catalogUrl = (page) => `/pergolas/${encodeURIComponent(page.slug)}.html${lang === 'es' ? '?lang=es' : ''}`;
  const zoomLabel = lang === 'es' ? 'Ver imagen ampliada' : 'View larger image';

  track.innerHTML = pergolaPages.map((p, i) => {
    const name = lang === 'es' ? (p.title_es || p.title) : p.title;
    const shape = SHAPES[i % SHAPES.length];
    return `
      <div class="material-tile" data-shape="${shape}" data-name="${escapeAttr(name)}" data-image="${escapeAttr(p.image)}">
        <a class="material-tile-link" href="${escapeAttr(catalogUrl(p))}" aria-label="${escapeAttr(name)}">
          <img ${responsiveImageAttributes(p.image, { sizes: '180px' })} alt="${escapeAttr(name)}">
        </a>
        <button type="button" class="material-tile-zoom" aria-label="${escapeAttr(zoomLabel)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
        </button>
      </div>`;
  }).join('');

  // ── Lightbox: tap the zoom corner to view the photo a bit bigger ──
  let lightbox = document.querySelector('.material-lightbox');
  if (!lightbox) {
    lightbox = document.createElement('div');
    lightbox.className = 'material-lightbox';
    lightbox.innerHTML = `
      <button type="button" class="material-lightbox-close" aria-label="Close">&times;</button>
      <img class="material-lightbox-img" src="" alt="">`;
    document.body.appendChild(lightbox);
  }
  const lightboxImg = lightbox.querySelector('.material-lightbox-img');
  const lightboxClose = lightbox.querySelector('.material-lightbox-close');

  function openLightbox(src, alt) {
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });

  if (!pergolaPages.length) {
    marquee.style.display = 'none';
    return;
  }

  const originalTiles = Array.from(track.children);
  originalTiles.forEach((tile) => {
    const clone = tile.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.setAttribute('tabindex', '-1');
    clone.querySelectorAll('a, button').forEach((element) => element.setAttribute('tabindex', '-1'));
    clone.classList.add('material-tile-clone');
    track.appendChild(clone);
  });
  setMarqueeSpeed(track);

  originalTiles.forEach((tile) => {
    const zoom = tile.querySelector('.material-tile-zoom');
    const openTileLightbox = (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLightbox(tile.dataset.image, tile.dataset.name);
    };
    zoom.addEventListener('click', openTileLightbox);
  });
});
