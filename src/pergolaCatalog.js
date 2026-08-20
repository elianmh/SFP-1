const requestedLang = new URLSearchParams(location.search).get('lang');
const requestedView = new URLSearchParams(location.search).get('view');
const requestedPage = new URLSearchParams(location.search).get('page');
const savedLang = (() => { try { return localStorage.getItem('sfp_lang'); } catch { return null; } })();
const mobileViewport = window.matchMedia('(max-width: 760px)');
const state = {
  pages: [],
  index: 0,
  photoIndex: 0,
  lightboxPageIndex: null,
  lightboxPhotoIndex: 0,
  mobileStacked: mobileViewport.matches,
  gallery: requestedView === 'gallery',
  detail: requestedView === 'project' && Boolean(requestedPage),
  detailGridScale: mobileViewport.matches ? 2 : 3,
  lang: requestedLang === 'es' || (!requestedLang && savedLang === 'es') ? 'es' : 'en',
};
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const text = (page, key) => state.lang === 'es' ? (page[`${key}_es`] || page[key]) : page[key];
const imagesFor = (page) => {
  const images = Array.isArray(page?.images) && page.images.length ? page.images : (page?.image ? [{ image: page.image, is_cover: true }] : []);
  return [...images]
    .filter((photo) => typeof photo?.image === 'string' && photo.image)
    .sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || Number(a.sort_order || 0) - Number(b.sort_order || 0));
};

function selectPage(index) {
  state.index = index;
  state.photoIndex = 0;
}
function closeLightbox() {
  state.lightboxPageIndex = null;
  $('catalog-lightbox').hidden = true;
}
function renderLightbox() {
  const page = state.pages[state.lightboxPageIndex];
  const photos = imagesFor(page);
  if (!page || !photos.length) return closeLightbox();
  state.lightboxPhotoIndex = Math.max(0, Math.min(state.lightboxPhotoIndex, photos.length - 1));
  const photo = photos[state.lightboxPhotoIndex];
  $('catalog-lightbox-image').src = photo.image;
  $('catalog-lightbox-image').alt = text(page, 'title');
  $('catalog-lightbox-count').textContent = photos.length > 1 ? `${state.lightboxPhotoIndex + 1} / ${photos.length}` : '';
  $('catalog-lightbox-thumbs').innerHTML = photos.map((thumb, index) => `
    <button
      class="catalog-lightbox-thumb ${index === state.lightboxPhotoIndex ? 'active' : ''}"
      type="button"
      data-lightbox-photo="${index}"
      aria-label="${state.lang === 'es' ? 'Ver foto' : 'View photo'} ${index + 1}"
      aria-current="${index === state.lightboxPhotoIndex ? 'true' : 'false'}">
      <img src="${esc(thumb.image)}" alt="" loading="lazy" />
    </button>
  `).join('');
  $('catalog-lightbox-prev').disabled = state.lightboxPhotoIndex === 0;
  $('catalog-lightbox-next').disabled = state.lightboxPhotoIndex === photos.length - 1;
  $('catalog-lightbox').hidden = false;
}
function openLightbox(pageIndex, photoIndex = 0) {
  state.lightboxPageIndex = pageIndex;
  state.lightboxPhotoIndex = photoIndex;
  renderLightbox();
}
function moveLightbox(delta) {
  if (state.lightboxPageIndex === null) return;
  const photos = imagesFor(state.pages[state.lightboxPageIndex]);
  const next = state.lightboxPhotoIndex + delta;
  if (next < 0 || next >= photos.length) return;
  state.lightboxPhotoIndex = next;
  renderLightbox();
}
function selectLightboxPhoto(index) {
  if (state.lightboxPageIndex === null) return;
  const photos = imagesFor(state.pages[state.lightboxPageIndex]);
  if (index < 0 || index >= photos.length) return;
  state.lightboxPhotoIndex = index;
  renderLightbox();
}

const copy = {
  en: {
    'catalog.book.nav': 'PERGOLAS', 'catalog.book.collections': 'COLLECTIONS',
    'nav.contact': 'CONTACT', 'hero.cta1': 'GET A QUOTE',
    'catalog.book.eyebrow': 'SOUTH FLORIDA PATIO', 'catalog.book.title': 'Pergola Collection',
    'catalog.book.intro': 'Minimalist design.<br>Premium materials.<br>Spaces that transform.',
    'catalog.book.promise': 'We create spaces<br>to enjoy without limits.',
    'catalog.book.projectGallery': 'VIEW PHOTO GALLERY', 'catalog.book.loading': 'Loading collection…',
    'catalog.book.empty': 'The collection is being prepared. Check back soon.',
    'catalog.book.gallery': 'VIEW ALL PERGOLAS', 'catalog.book.single': 'VIEW ONE PERGOLA',
    'catalog.book.projectBack': '← VIEW ALL PERGOLAS', 'catalog.book.viewProject': 'VIEW PROJECT',
  },
  es: {
    'catalog.book.nav': 'PÉRGOLAS', 'catalog.book.collections': 'COLECCIONES',
    'nav.contact': 'CONTACTO', 'hero.cta1': 'COTIZAR',
    'catalog.book.eyebrow': 'SOUTH FLORIDA PATIO', 'catalog.book.title': 'Colección de Pérgolas',
    'catalog.book.intro': 'Diseño minimalista.<br>Materiales premium.<br>Estilo que transforma.',
    'catalog.book.promise': 'Creamos espacios<br>para disfrutar sin límites.',
    'catalog.book.projectGallery': 'VER GALERÍA DE FOTOS', 'catalog.book.loading': 'Cargando colección…',
    'catalog.book.empty': 'La colección se está preparando. Regresa pronto.',
    'catalog.book.gallery': 'VER TODAS LAS PÉRGOLAS', 'catalog.book.single': 'VER UNA PÉRGOLA',
    'catalog.book.projectBack': '← VER TODAS LAS PÉRGOLAS', 'catalog.book.viewProject': 'VER PROYECTO',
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
const editorialCopy = {
  en: [
    { eyebrow: 'MIAMI VIBES', title: 'Outdoor living, tuned to the rhythm of Miami.', body: 'An open-air room shaped by water, warm timber and the changing light of the day.' },
    { eyebrow: 'A PLACE TO GATHER', title: 'Room for long afternoons.', body: 'Every detail is composed to make the transition from poolside to dinner feel effortless.' },
    { eyebrow: 'IN BALANCE', title: 'Warm materials. Open sky.', body: 'The architecture frames the view while the palette keeps the atmosphere calm, tactile and inviting.' },
    { eyebrow: 'THE SOUTH FLORIDA WAY', title: 'Designed for the moments between moments.', body: 'A setting that works beautifully in the quiet hours and comes alive when friends arrive.' },
  ],
  es: [
    { eyebrow: 'MIAMI VIBES', title: 'La vida al aire libre al ritmo de Miami.', body: 'Un espacio abierto definido por el agua, la madera cálida y la luz cambiante del día.' },
    { eyebrow: 'UN LUGAR PARA REUNIRSE', title: 'Espacio para tardes sin prisa.', body: 'Cada detalle hace que pasar de la piscina a la cena se sienta natural y sencillo.' },
    { eyebrow: 'EN EQUILIBRIO', title: 'Materiales cálidos. Cielo abierto.', body: 'La arquitectura enmarca la vista mientras la paleta mantiene una atmósfera serena y acogedora.' },
    { eyebrow: 'EL ESTILO DEL SUR DE FLORIDA', title: 'Diseñado para los momentos entre momentos.', body: 'Un escenario que funciona en las horas tranquilas y cobra vida cuando llegan los invitados.' },
  ],
};
function editorialPhoto(page, photo, index, extraClass = '') {
  return `
    <figure class="catalog-detail-photo ${extraClass}">
      <button class="catalog-image-button" type="button" data-open-lightbox="${state.index}" data-photo-index="${index}" aria-label="${state.lang === 'es' ? 'Ampliar foto' : 'Expand photo'} ${index + 1}">
        <img src="${esc(photo.image)}" alt="${esc(text(page, 'title'))} — ${index + 1}" loading="${index === 0 ? 'eager' : 'lazy'}" />
        <span>⤢</span>
      </button>
      <figcaption>${String(index + 1).padStart(2, '0')} / ${String(state.pages[state.index] ? imagesFor(state.pages[state.index]).length : 0).padStart(2, '0')}</figcaption>
    </figure>
  `;
}
function editorialText(copyIndex) {
  const copy = editorialCopy[state.lang][copyIndex % editorialCopy[state.lang].length];
  return `
    <section class="catalog-editorial-copy">
      <p class="catalog-editorial-eyebrow">${copy.eyebrow}</p>
      <h3>${copy.title}</h3>
      <p>${copy.body}</p>
    </section>
  `;
}
function buildEditorialSections(page, photos) {
  const sections = [];
  let cursor = 0;
  let copyIndex = 0;
  const addPhotos = (type, count) => {
    if (cursor >= photos.length) return;
    const sectionPhotos = photos.slice(cursor, cursor + count);
    cursor += sectionPhotos.length;
    sections.push({
      type,
      content: sectionPhotos.map((photo, offset) => editorialPhoto(page, photo, cursor - sectionPhotos.length + offset)).join(''),
    });
  };
  const addText = () => {
    if (cursor < photos.length) {
      sections.push({ type: 'copy', content: editorialText(copyIndex++) });
    }
  };
  addPhotos('hero', 1);
  addText();
  addPhotos('pair', 2);
  addText();
  addPhotos('feature', 1);
  addPhotos('mosaic', 3);
  addText();
  addPhotos('pair', 2);
  addPhotos('feature', 1);
  addPhotos('pair', 2);
  addText();
  addPhotos('feature', 1);
  return sections.map((section) => `
    <div class="catalog-editorial-section is-${section.type}">
      ${section.content}
    </div>
  `).join('');
}
function buildAppleGallery(page, photos, offset) {
  const zoomInLabel = state.lang === 'es' ? 'Aumentar tamaño de celdas' : 'Make tiles larger';
  const zoomOutLabel = state.lang === 'es' ? 'Reducir tamaño de celdas' : 'Make tiles smaller';
  const galleryLabel = state.lang === 'es' ? 'Galería visual' : 'Visual gallery';
  const photoLabel = state.lang === 'es' ? 'fotos' : 'photos';
  return `
    <section class="catalog-apple-gallery" aria-label="${galleryLabel}">
      <div class="catalog-apple-gallery-heading">
        <div>
          <p class="catalog-editorial-eyebrow">${state.lang === 'es' ? 'LA HISTORIA CONTINÚA' : 'THE STORY CONTINUES'}</p>
          <h3>${state.lang === 'es' ? 'Detalles para descubrir' : 'Details to discover'}</h3>
          <p>${photos.length} ${photoLabel}</p>
        </div>
        <div class="catalog-grid-zoom" role="group" aria-label="${state.lang === 'es' ? 'Tamaño de la cuadrícula' : 'Grid size'}">
          <button type="button" data-grid-zoom="out" aria-label="${zoomOutLabel}" title="${zoomOutLabel}">−</button>
          <span aria-live="polite">${state.detailGridScale} ×</span>
          <button type="button" data-grid-zoom="in" aria-label="${zoomInLabel}" title="${zoomInLabel}">＋</button>
        </div>
      </div>
      <div class="catalog-apple-grid" data-grid-scale="${state.detailGridScale}" style="--grid-columns:${state.detailGridScale}">
        ${photos.map((photo, index) => editorialPhoto(
          page,
          photo,
          offset + index,
          `catalog-grid-tile is-grid-pattern-${index + 1}`
        )).join('')}
      </div>
    </section>
  `;
}
function render() {
  const grid = $('catalog-grid');
  const page = state.pages[state.index];
  const galleryToggle = $('catalog-gallery-toggle');
  const projectGalleryButton = $('catalog-project-gallery');
  const projectBack = $('catalog-project-back');
  const controls = document.querySelector('.catalog-controls');
  const hasPages = state.pages.length > 0;
  const shouldShowGallery = !state.detail && (state.gallery || state.mobileStacked);
  galleryToggle.style.display = state.mobileStacked || state.detail ? 'none' : (hasPages ? '' : 'none');
  galleryToggle.setAttribute('aria-pressed', String(shouldShowGallery));
  galleryToggle.innerHTML = shouldShowGallery
    ? copy[state.lang]['catalog.book.single']
    : copy[state.lang]['catalog.book.gallery'];
  grid.classList.toggle('is-gallery', shouldShowGallery);
  grid.classList.toggle('is-detail', state.detail);
  controls.classList.toggle('is-hidden', shouldShowGallery || state.detail || !hasPages);
  projectGalleryButton.hidden = shouldShowGallery || state.detail || !page || !imagesFor(page).length;
  projectBack.hidden = !state.detail;
  $('catalog-status').style.display = page ? 'none' : 'block';
  if (!page) { $('catalog-status').textContent = copy[state.lang]['catalog.book.empty']; grid.innerHTML = ''; return; }
  $('catalog-page-count').textContent = state.detail
    ? `${state.index + 1} / ${state.pages.length}`
    : shouldShowGallery
      ? `${state.pages.length} ${state.lang === 'es' ? 'PÉRGOLAS' : 'PERGOLAS'}`
      : `${state.index + 1} / ${state.pages.length}`;
  document.title = state.detail
    ? `${text(page, 'title')} | South Florida Patio`
    : state.lang === 'es' ? 'Colección de Pérgolas | South Florida Patio' : 'Pergola Collection | South Florida Patio';
  if (state.detail) {
    const photos = imagesFor(page);
    const editorialPhotos = photos.slice(0, Math.min(6, photos.length));
    const gridPhotos = photos.slice(6);
    grid.innerHTML = `
      <article class="catalog-project-detail">
        <div class="catalog-project-detail-heading">
          <p class="catalog-card-kicker">${state.lang === 'es' ? 'PROYECTO DE PÉRGOLA' : 'PERGOLA PROJECT'}</p>
          <h2>${esc(text(page, 'title'))}</h2>
          <p>${esc(text(page, 'description'))}</p>
        </div>
        <div class="catalog-project-detail-photos">
          ${photos.length ? buildEditorialSections(page, editorialPhotos) : `
            <p class="catalog-detail-empty">${state.lang === 'es' ? 'Las fotos de este proyecto se están preparando.' : 'Project photos are being prepared.'}</p>
          `}
          ${gridPhotos.length > 0 ? buildAppleGallery(page, gridPhotos, editorialPhotos.length) : ''}
        </div>
      </article>`;
    return;
  }
  if (shouldShowGallery) {
    grid.innerHTML = state.pages.map((galleryPage, i) => {
      const photos = imagesFor(galleryPage);
      const cover = photos[0]?.image;
      const photoCount = photos.length;
      const photoLabel = state.lang === 'es'
        ? `VER ${photoCount} ${photoCount === 1 ? 'FOTO' : 'FOTOS'}`
        : `VIEW ${photoCount} ${photoCount === 1 ? 'PHOTO' : 'PHOTOS'}`;
      return `
        <article class="catalog-gallery-card" data-gallery-page="${i}">
          ${cover ? `
            <button class="catalog-image-button" type="button" data-open-lightbox="${i}" data-photo-index="0" aria-label="View ${esc(text(galleryPage, 'title'))} photos">
              <img src="${esc(cover)}" alt="${esc(text(galleryPage, 'title'))}" loading="lazy" />
              <span>⤢</span>
            </button>` : ''}
          <div class="catalog-card-copy">
            <h2>${esc(text(galleryPage, 'title'))}</h2>
            <button class="catalog-gallery-view-photos" type="button" data-enter-project="${i}" aria-label="${state.lang === 'es' ? 'Ver proyecto' : 'View project'}">
              ${photoLabel} <span aria-hidden="true">→</span>
            </button>
            <p class="catalog-card-kicker">${state.lang === 'es' ? 'LÍNEA DE PÉRGOLA' : 'PERGOLA LINE'}</p>
          </div>
        </article>`;
    }).join('');
  } else {
    const photos = imagesFor(page);
    if (!photos.length) {
      grid.innerHTML = `
        <article class="catalog-card">
          <div class="catalog-card-copy">
            <h2>${esc(text(page, 'title'))}</h2>
            <p class="catalog-card-kicker">${state.lang === 'es' ? 'LÍNEA DE PÉRGOLA' : 'PERGOLA LINE'}</p>
            <p>${state.lang === 'es' ? 'Las fotos de este proyecto se están preparando.' : 'Project photos are being prepared.'}</p>
          </div>
        </article>`;
      $('catalog-prev').disabled = state.index === 0;
      $('catalog-next').disabled = state.index === state.pages.length - 1;
      $('catalog-dots').innerHTML = state.pages.map((_, i) => `<button class="${i === state.index ? 'active' : ''}" data-page="${i}" aria-label="${i + 1}"></button>`).join('');
      return;
    }
    state.photoIndex = Math.max(0, Math.min(state.photoIndex, photos.length - 1));
    const selectedPhoto = photos[state.photoIndex];
    const photoCount = photos.length === 1
      ? (state.lang === 'es' ? '1 FOTO DEL PROYECTO' : '1 PROJECT PHOTO')
      : `${photos.length} ${state.lang === 'es' ? 'FOTOS DEL PROYECTO' : 'PROJECT PHOTOS'}`;
    grid.innerHTML = `
      <article class="catalog-card">
        <button class="catalog-image-button" type="button" data-open-lightbox="${state.index}" data-photo-index="${state.photoIndex}" aria-label="Expand ${esc(text(page, 'title'))} photo">
          <img src="${esc(selectedPhoto.image)}" alt="${esc(text(page, 'title'))}" />
          <span>⤢</span>
        </button>
        ${photos.length > 1 ? `
          <div class="catalog-photo-thumbs" aria-label="${state.lang === 'es' ? 'Fotos del proyecto' : 'Project photos'}">
            ${photos.map((photo, index) => `
              <button class="catalog-photo-thumb ${index === state.photoIndex ? 'active' : ''}" type="button" data-select-photo="${index}" aria-label="${state.lang === 'es' ? 'Ver foto' : 'View photo'} ${index + 1}">
                <img src="${esc(photo.image)}" alt="" loading="lazy" />
              </button>`).join('')}
          </div>` : ''}
        <p class="catalog-photo-count">${photoCount}</p>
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
  const url = new URL(location.href);
  url.searchParams.set('lang', state.lang);
  if (state.detail && page) {
    url.searchParams.set('page', page.id);
    url.searchParams.set('view', 'project');
  } else if (state.gallery || state.mobileStacked) {
    url.searchParams.delete('page');
    url.searchParams.set('view', 'gallery');
  } else if (page) {
    url.searchParams.set('page', page.id);
    url.searchParams.delete('view');
  }
  history.replaceState({}, '', url);
}
async function load() {
  try {
    const response = await fetch('/api/catalog/pergolas');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    state.pages = data.pages || [];
    const requestedIndex = state.pages.findIndex((page) =>
      String(page.id) === requestedPage || String(page.slug) === requestedPage
    );
    if (requestedIndex >= 0) state.index = requestedIndex;
    else if (state.detail) state.detail = false;
    render();
    syncPageUrl();
  } catch {
    $('catalog-status').textContent = state.lang === 'es' ? 'No se pudo cargar el catálogo.' : 'The catalog could not be loaded.';
  }
}
$('catalog-prev').addEventListener('click', () => { if (state.index) { selectPage(state.index - 1); render(); syncPageUrl(); } });
$('catalog-next').addEventListener('click', () => { if (state.index < state.pages.length - 1) { selectPage(state.index + 1); render(); syncPageUrl(); } });
$('catalog-dots').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { selectPage(Number(b.dataset.page)); render(); syncPageUrl(); } });
$('catalog-gallery-toggle').addEventListener('click', () => { state.gallery = !state.gallery; render(); syncPageUrl(); });
$('catalog-project-back').addEventListener('click', () => {
  state.detail = false;
  state.gallery = true;
  render();
  syncPageUrl();
});
$('catalog-grid').addEventListener('click', (e) => {
  const gridZoom = e.target.closest('[data-grid-zoom]');
  if (gridZoom) {
    const minScale = state.mobileStacked ? 1 : 2;
    const maxScale = 5;
    const direction = gridZoom.dataset.gridZoom === 'in' ? -1 : 1;
    state.detailGridScale = Math.max(minScale, Math.min(maxScale, state.detailGridScale + direction));
    render();
    return;
  }
  const thumbnail = e.target.closest('[data-select-photo]');
  if (thumbnail) {
    state.photoIndex = Number(thumbnail.dataset.selectPhoto);
    render();
    return;
  }
  const button = e.target.closest('[data-open-lightbox]');
  if (button) return openLightbox(Number(button.dataset.openLightbox), Number(button.dataset.photoIndex || 0));
  const enterButton = e.target.closest('[data-enter-project]');
  if (enterButton) {
    selectPage(Number(enterButton.dataset.enterProject));
    state.detail = true;
    state.gallery = false;
    render();
    syncPageUrl();
    return;
  }
  if (state.gallery) {
    const card = e.target.closest('[data-gallery-page]');
    if (card) {
      selectPage(Number(card.dataset.galleryPage));
      state.detail = true;
      state.gallery = false;
      render();
      syncPageUrl();
    }
  }
});
$('catalog-lightbox-close').addEventListener('click', closeLightbox);
$('catalog-lightbox-prev').addEventListener('click', () => moveLightbox(-1));
$('catalog-lightbox-next').addEventListener('click', () => moveLightbox(1));
$('catalog-lightbox-thumbs').addEventListener('click', (e) => {
  const thumbnail = e.target.closest('[data-lightbox-photo]');
  if (thumbnail) selectLightboxPhoto(Number(thumbnail.dataset.lightboxPhoto));
});
$('catalog-lightbox').addEventListener('click', (e) => { if (e.target.id === 'catalog-lightbox') closeLightbox(); });
let lightboxTouchStartX = 0;
$('catalog-lightbox').addEventListener('touchstart', (e) => { lightboxTouchStartX = e.changedTouches[0]?.clientX || 0; }, { passive: true });
$('catalog-lightbox').addEventListener('touchend', (e) => {
  const distance = (e.changedTouches[0]?.clientX || 0) - lightboxTouchStartX;
  if (Math.abs(distance) < 45) return;
  moveLightbox(distance < 0 ? 1 : -1);
}, { passive: true });
$('catalog-project-gallery').addEventListener('click', () => {
  const page = state.pages[state.index];
  const photos = imagesFor(page);
  if (photos.length) openLightbox(state.index, Math.min(state.photoIndex, photos.length - 1));
});
$('catalog-lang').addEventListener('click', () => {
  state.lang = state.lang === 'es' ? 'en' : 'es';
  try { localStorage.setItem('sfp_lang', state.lang); } catch {}
  applyCopy();
  syncPageUrl();
});
mobileViewport.addEventListener('change', () => {
  state.mobileStacked = mobileViewport.matches;
  state.detailGridScale = Math.min(state.detailGridScale, mobileViewport.matches ? 2 : 5);
  render();
});
document.addEventListener('keydown', (e) => {
  if (state.lightboxPageIndex !== null) {
    if (e.key === 'ArrowLeft') moveLightbox(-1);
    if (e.key === 'ArrowRight') moveLightbox(1);
    if (e.key === 'Escape') closeLightbox();
    return;
  }
  if (!state.gallery && !state.mobileStacked && e.key === 'ArrowLeft') $('catalog-prev').click();
  if (!state.gallery && !state.mobileStacked && e.key === 'ArrowRight') $('catalog-next').click();
  if (e.key === 'Escape') closeLightbox();
});
applyCopy();
load();