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
    { eyebrow: 'BY THE WATER', title: 'A room that opens to the view.', body: 'The structure draws the eye toward the water while creating a sheltered place to gather, cook and unwind.' },
    { eyebrow: 'MATERIAL & LIGHT', title: 'Warmth, shade and open sky.', body: 'Textured wood, clean lines and shifting daylight give the outdoor space its own quiet rhythm.' },
    { eyebrow: 'MADE FOR LIVING', title: 'Everyday moments, elevated.', body: 'From an early coffee to a long dinner, each angle is designed to feel effortless and connected.' },
    { eyebrow: 'MIAMI VIBES', title: 'Built around the way you live outside.', body: 'A relaxed composition of pool, patio and pergola makes the landscape feel like another room of the home.' },
  ],
  es: [
    { eyebrow: 'JUNTO AL AGUA', title: 'Un espacio que se abre hacia la vista.', body: 'La estructura dirige la mirada al agua y crea un lugar protegido para reunirse, cocinar y descansar.' },
    { eyebrow: 'MATERIAL Y LUZ', title: 'Calidez, sombra y cielo abierto.', body: 'La madera texturizada, las líneas limpias y la luz cambiante dan al exterior un ritmo sereno.' },
    { eyebrow: 'HECHO PARA VIVIR', title: 'Momentos cotidianos, mejorados.', body: 'Desde el café de la mañana hasta una cena larga, cada ángulo está pensado para sentirse natural y conectado.' },
    { eyebrow: 'MIAMI VIBES', title: 'Diseñado para vivir más al aire libre.', body: 'Una composición relajada de piscina, patio y pérgola hace que el paisaje se sienta como otra habitación del hogar.' },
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
function editorialText(copyIndex, extraClass = '') {
  const entry = editorialCopy[state.lang][copyIndex % editorialCopy[state.lang].length];
  return `
    <section class="catalog-editorial-copy ${extraClass}">
      <p class="catalog-editorial-eyebrow">${entry.eyebrow}</p>
      <h3>${entry.title}</h3>
      <p>${entry.body}</p>
    </section>
  `;
}
function buildEditorialSections(page, photos) {
  const sections = [];
  let cursor = 0;
  let copyIndex = 0;
  const photo = (index, className = '') => editorialPhoto(page, photos[index], index, className);

  if (photos.length >= 3) {
    sections.push(`
      <section class="catalog-story-section is-opening">
        <div class="catalog-story-opening-images">
          ${photo(0, 'is-opening-left')}
          ${photo(1, 'is-opening-right')}
        </div>
        ${editorialText(copyIndex++, 'is-opening-copy')}
        <div class="catalog-story-feature">
          ${photo(2, 'is-opening-feature')}
        </div>
      </section>
    `);
    cursor = 3;
  } else if (photos.length === 2) {
    sections.push(`
      <section class="catalog-story-section is-opening is-opening-compact">
        <div class="catalog-story-opening-images">
          ${photo(0, 'is-opening-left')}
          ${photo(1, 'is-opening-right')}
        </div>
        ${editorialText(copyIndex++, 'is-opening-copy')}
      </section>
    `);
    cursor = 2;
  } else if (photos.length === 1) {
    sections.push(`
      <section class="catalog-story-section is-solo-feature">
        ${photo(0, 'is-solo-photo')}
        ${editorialText(copyIndex++, 'is-solo-copy')}
      </section>
    `);
    cursor = 1;
  }

  while (cursor < photos.length) {
    const remaining = photos.length - cursor;
    if (remaining >= 4) {
      const start = cursor;
      sections.push(`
        <section class="catalog-story-section is-collage">
          <div class="catalog-story-collage">
            ${photo(start, 'is-collage-a')}
            ${photo(start + 1, 'is-collage-b')}
            ${editorialText(copyIndex++, 'is-collage-copy')}
            ${photo(start + 2, 'is-collage-c')}
            ${photo(start + 3, 'is-collage-d')}
          </div>
        </section>
      `);
      cursor += 4;
    } else if (remaining >= 2) {
      const start = cursor;
      sections.push(`
        <section class="catalog-story-section is-split">
          <div class="catalog-story-split-main">${photo(start, 'is-split-main-photo')}</div>
          ${editorialText(copyIndex++, 'is-split-copy')}
          <div class="catalog-story-split-detail">${photo(start + 1, 'is-split-detail-photo')}</div>
        </section>
      `);
      cursor += 2;
    } else {
      sections.push(`
        <section class="catalog-story-section is-solo-feature">
          ${photo(cursor, 'is-solo-photo')}
          ${editorialText(copyIndex++, 'is-solo-copy')}
        </section>
      `);
      cursor += 1;
    }
  }

  return sections.join('');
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
    grid.innerHTML = `
      <article class="catalog-project-detail">
        <div class="catalog-project-detail-heading">
          <p class="catalog-card-kicker">${state.lang === 'es' ? 'PROYECTO DE PÉRGOLA' : 'PERGOLA PROJECT'}</p>
          <h2>${esc(text(page, 'title'))}</h2>
          <p>${esc(text(page, 'description'))}</p>
        </div>
        <div class="catalog-project-detail-photos">
          ${photos.length ? buildEditorialSections(page, photos) : `
            <p class="catalog-detail-empty">${state.lang === 'es' ? 'Las fotos de este proyecto se están preparando.' : 'Project photos are being prepared.'}</p>
          `}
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