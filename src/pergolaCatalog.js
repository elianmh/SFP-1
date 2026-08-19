const requestedLang = new URLSearchParams(location.search).get('lang');
const requestedView = new URLSearchParams(location.search).get('view');
const savedLang = (() => { try { return localStorage.getItem('sfp_lang'); } catch { return null; } })();
const state = { pages: [], index: 0, gallery: requestedView === 'gallery', lang: requestedLang === 'es' || (!requestedLang && savedLang === 'es') ? 'es' : 'en' };
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const text = (page, key) => state.lang === 'es' ? (page[`${key}_es`] || page[key]) : page[key];

const copy = {
  en: {
    'catalog.book.nav': 'PERGOLAS', 'catalog.book.collections': 'COLLECTIONS',
    'nav.contact': 'CONTACT', 'hero.cta1': 'GET A QUOTE',
    'catalog.book.eyebrow': 'SOUTH FLORIDA PATIO', 'catalog.book.title': 'Pergola Collection',
    'catalog.book.intro': 'Minimalist design.<br>Premium materials.<br>Spaces that transform.',
    'catalog.book.promise': 'We create spaces<br>to enjoy without limits.',
    'catalog.book.rotate': '↻ Rotate for landscape', 'catalog.book.loading': 'Loading collection…',
    'catalog.book.empty': 'The collection is being prepared. Check back soon.',
    'catalog.book.gallery': 'VIEW ALL PERGOLAS', 'catalog.book.single': 'VIEW ONE PERGOLA',
  },
  es: {
    'catalog.book.nav': 'PÉRGOLAS', 'catalog.book.collections': 'COLECCIONES',
    'nav.contact': 'CONTACTO', 'hero.cta1': 'COTIZAR',
    'catalog.book.eyebrow': 'SOUTH FLORIDA PATIO', 'catalog.book.title': 'Colección de Pérgolas',
    'catalog.book.intro': 'Diseño minimalista.<br>Materiales premium.<br>Estilo que transforma.',
    'catalog.book.promise': 'Creamos espacios<br>para disfrutar sin límites.',
    'catalog.book.rotate': '↻ Gira para ver horizontal', 'catalog.book.loading': 'Cargando colección…',
    'catalog.book.empty': 'La colección se está preparando. Regresa pronto.',
    'catalog.book.gallery': 'VER TODAS LAS PÉRGOLAS', 'catalog.book.single': 'VER UNA PÉRGOLA',
  },
};
function applyCopy() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = copy[state.lang][el.dataset.i18n];
    if (value) el.innerHTML = value;
  });
  $('catalog-lang').textContent = state.lang === 'es' ? 'EN' : 'ES';
  render();
}
function render() {
  const grid = $('catalog-grid');
  const page = state.pages[state.index];
  const galleryToggle = $('catalog-gallery-toggle');
  const controls = document.querySelector('.catalog-controls');
  const hasPages = state.pages.length > 0;
  galleryToggle.style.display = hasPages ? '' : 'none';
  galleryToggle.setAttribute('aria-pressed', String(state.gallery));
  galleryToggle.innerHTML = state.gallery
    ? copy[state.lang]['catalog.book.single']
    : copy[state.lang]['catalog.book.gallery'];
  grid.classList.toggle('is-gallery', state.gallery);
  controls.classList.toggle('is-hidden', state.gallery || !hasPages);
  $('catalog-status').style.display = page ? 'none' : 'block';
  if (!page) { $('catalog-status').textContent = copy[state.lang]['catalog.book.empty']; grid.innerHTML = ''; return; }
  $('catalog-page-count').textContent = state.gallery
    ? `${state.pages.length} ${state.lang === 'es' ? 'PÉRGOLAS' : 'PERGOLAS'}`
    : `${state.index + 1} / ${state.pages.length}`;
  if (state.gallery) {
    grid.innerHTML = state.pages.map((galleryPage, i) => `
      <article class="catalog-gallery-card" data-gallery-page="${i}">
        <button class="catalog-image-button" type="button" data-lightbox="${esc(galleryPage.image)}">
          <img src="${esc(galleryPage.image)}" alt="${esc(text(galleryPage, 'title'))}" loading="lazy" />
          <span>⤢</span>
        </button>
        <div class="catalog-card-copy">
          <h2>${esc(text(galleryPage, 'title'))}</h2>
          <p class="catalog-card-kicker">${state.lang === 'es' ? 'LÍNEA DE PÉRGOLA' : 'PERGOLA LINE'}</p>
        </div>
      </article>`).join('');
  } else {
    grid.innerHTML = `
      <article class="catalog-card">
        <button class="catalog-image-button" type="button" data-lightbox="${esc(page.image)}">
          <img src="${esc(page.image)}" alt="${esc(text(page, 'title'))}" />
          <span>⤢</span>
        </button>
        <div class="catalog-card-copy">
          <h2>${esc(text(page, 'title'))}</h2>
          <p class="catalog-card-kicker">${state.lang === 'es' ? 'LÍNEA DE PÉRGOLA' : 'PERGOLA LINE'}</p>
          <p>${esc(text(page, 'description'))}</p>
        </div>
      </article>`;
  }
  $('catalog-prev').disabled = state.index === 0;
  $('catalog-next').disabled = state.index === state.pages.length - 1;
  $('catalog-dots').innerHTML = state.pages.map((_, i) => `<button class="${i === state.index ? 'active' : ''}" data-page="${i}" aria-label="${i + 1}"></button>`).join('');
}
function syncPageUrl() {
  const page = state.pages[state.index];
  if (!page) return;
  const url = new URL(location.href);
  url.searchParams.set('page', page.id);
  url.searchParams.set('lang', state.lang);
  if (state.gallery) url.searchParams.set('view', 'gallery');
  else url.searchParams.delete('view');
  history.replaceState({}, '', url);
}
async function load() {
  try {
    const response = await fetch('/api/catalog/pergolas');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    state.pages = data.pages || [];
    const requestedPage = new URLSearchParams(location.search).get('page');
    const requestedIndex = state.pages.findIndex((page) =>
      String(page.id) === requestedPage || String(page.slug) === requestedPage
    );
    if (requestedIndex >= 0) state.index = requestedIndex;
    render();
    syncPageUrl();
  } catch {
    $('catalog-status').textContent = state.lang === 'es' ? 'No se pudo cargar el catálogo.' : 'The catalog could not be loaded.';
  }
}
$('catalog-prev').addEventListener('click', () => { if (state.index) { state.index--; render(); syncPageUrl(); } });
$('catalog-next').addEventListener('click', () => { if (state.index < state.pages.length - 1) { state.index++; render(); syncPageUrl(); } });
$('catalog-dots').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { state.index = Number(b.dataset.page); render(); syncPageUrl(); } });
$('catalog-gallery-toggle').addEventListener('click', () => { state.gallery = !state.gallery; render(); syncPageUrl(); });
$('catalog-grid').addEventListener('click', (e) => {
  const button = e.target.closest('[data-lightbox]');
  if (button) {
    $('catalog-lightbox-image').src = button.dataset.lightbox;
    $('catalog-lightbox').hidden = false;
    return;
  }
  if (state.gallery) {
    const card = e.target.closest('[data-gallery-page]');
    if (card) {
      state.index = Number(card.dataset.galleryPage);
      state.gallery = false;
      render();
      syncPageUrl();
    }
  }
});
$('catalog-lightbox-close').addEventListener('click', () => { $('catalog-lightbox').hidden = true; });
$('catalog-lightbox').addEventListener('click', (e) => { if (e.target.id === 'catalog-lightbox') e.currentTarget.hidden = true; });
$('catalog-lang').addEventListener('click', () => {
  state.lang = state.lang === 'es' ? 'en' : 'es';
  try { localStorage.setItem('sfp_lang', state.lang); } catch {}
  applyCopy();
  syncPageUrl();
});
$('catalog-rotate').addEventListener('click', () => document.body.classList.toggle('catalog-landscape'));
document.addEventListener('keydown', (e) => {
  if (!state.gallery && e.key === 'ArrowLeft') $('catalog-prev').click();
  if (!state.gallery && e.key === 'ArrowRight') $('catalog-next').click();
  if (e.key === 'Escape') $('catalog-lightbox-close').click();
});
applyCopy();
load();