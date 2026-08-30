import { responsiveImageAttributes } from './responsiveImage.js';

const requestedLang = new URLSearchParams(location.search).get('lang');
const requestedView = new URLSearchParams(location.search).get('view');
const cleanProjectRoute = location.pathname.match(/^\/pergolas\/([a-z0-9-]+)\.html$/i);
const requestedPage = cleanProjectRoute?.[1] || new URLSearchParams(location.search).get('page');
const savedLang = (() => { try { return localStorage.getItem('sfp_lang'); } catch { return null; } })();
const mobileViewport = window.matchMedia('(max-width: 760px)');
const state = {
  pages: [],
  index: 0,
  photoIndex: 0,
  lightboxPageIndex: null,
  lightboxPhotoIndex: 0,
  lightboxZoom: 1,
  lightboxPanX: 0,
  lightboxPanY: 0,
  mobileStacked: mobileViewport.matches,
  gallery: requestedView === 'gallery',
  detail: Boolean(cleanProjectRoute) || (requestedView === 'project' && Boolean(requestedPage)),
  lang: requestedLang === 'es' || (!requestedLang && savedLang === 'es') ? 'es' : 'en',
};
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const projectUrl = (page) => {
  const langSuffix = state.lang === 'es' ? '?lang=es' : '';
  return `/pergolas/${encodeURIComponent(page.slug)}.html${langSuffix}`;
};
const text = (page, key) => state.lang === 'es' ? (page[`${key}_es`] || page[key]) : page[key];
const imagesFor = (page) => {
  const images = Array.isArray(page?.images) && page.images.length ? page.images : (page?.image ? [{ image: page.image, is_cover: true }] : []);
  return [...images]
    .filter((photo) => typeof photo?.image === 'string' && photo.image)
    .sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || Number(a.sort_order || 0) - Number(b.sort_order || 0));
};
const tierFor = (page) => ['basic', 'medium', 'luxury'].includes(page?.tier) ? page.tier : 'basic';
const tierBadge = (page) => {
  const tier = tierFor(page);
  const label = tier.charAt(0).toUpperCase() + tier.slice(1);
  return `<span class="catalog-tier-seal catalog-tier-${tier}">${label}</span>`;
};

function selectPage(index) {
  state.index = index;
  state.photoIndex = 0;
}
function closeLightbox() {
  state.lightboxPageIndex = null;
  resetLightboxZoom();
  $('catalog-lightbox').hidden = true;
}
const LIGHTBOX_MIN_ZOOM = 1;
const LIGHTBOX_MAX_ZOOM = 4;
function clampLightboxPan() {
  const image = $('catalog-lightbox-image');
  const maxX = Math.max(0, (image.clientWidth * (state.lightboxZoom - 1)) / 2);
  const maxY = Math.max(0, (image.clientHeight * (state.lightboxZoom - 1)) / 2);
  state.lightboxPanX = Math.max(-maxX, Math.min(maxX, state.lightboxPanX));
  state.lightboxPanY = Math.max(-maxY, Math.min(maxY, state.lightboxPanY));
}
function updateLightboxZoomUI() {
  const image = $('catalog-lightbox-image');
  const zoomReset = $('catalog-lightbox-zoom-reset');
  const stage = document.querySelector('.catalog-lightbox-image-stage');
  image.style.transform = `translate3d(${state.lightboxPanX}px, ${state.lightboxPanY}px, 0) scale(${state.lightboxZoom})`;
  image.classList.toggle('is-zoomed', state.lightboxZoom > 1);
  stage.classList.toggle('is-zoomed', state.lightboxZoom > 1);
  zoomReset.textContent = `${state.lightboxZoom}×`;
  $('catalog-lightbox-zoom-out').disabled = state.lightboxZoom <= LIGHTBOX_MIN_ZOOM;
  $('catalog-lightbox-zoom-in').disabled = state.lightboxZoom >= LIGHTBOX_MAX_ZOOM;
  zoomReset.disabled = state.lightboxZoom === LIGHTBOX_MIN_ZOOM && state.lightboxPanX === 0 && state.lightboxPanY === 0;
}
function setLightboxZoom(nextZoom) {
  state.lightboxZoom = Math.max(LIGHTBOX_MIN_ZOOM, Math.min(LIGHTBOX_MAX_ZOOM, Number(nextZoom.toFixed(2))));
  clampLightboxPan();
  updateLightboxZoomUI();
}
function resetLightboxZoom() {
  state.lightboxZoom = LIGHTBOX_MIN_ZOOM;
  state.lightboxPanX = 0;
  state.lightboxPanY = 0;
  if ($('catalog-lightbox-image')) updateLightboxZoomUI();
}
function changeLightboxZoom(delta) {
  setLightboxZoom(state.lightboxZoom + delta);
}
function renderLightbox() {
  const page = state.pages[state.lightboxPageIndex];
  const photos = imagesFor(page);
  if (!page || !photos.length) return closeLightbox();
  state.lightboxPhotoIndex = Math.max(0, Math.min(state.lightboxPhotoIndex, photos.length - 1));
  const photo = photos[state.lightboxPhotoIndex];
  resetLightboxZoom();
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
      <img ${responsiveImageAttributes(thumb.image, { sizes: '74px' })} alt="" />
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
  resetLightboxZoom();
  renderLightbox();
}
function selectLightboxPhoto(index) {
  if (state.lightboxPageIndex === null) return;
  const photos = imagesFor(state.pages[state.lightboxPageIndex]);
  if (index < 0 || index >= photos.length) return;
  state.lightboxPhotoIndex = index;
  resetLightboxZoom();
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
     'catalog.book.previousProject': 'PREVIOUS PROJECT', 'catalog.book.nextProject': 'NEXT PROJECT',
     'catalog.book.zoomIn': 'Zoom in', 'catalog.book.zoomOut': 'Zoom out', 'catalog.book.zoomReset': 'Reset zoom',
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
     'catalog.book.previousProject': 'PROYECTO ANTERIOR', 'catalog.book.nextProject': 'SIGUIENTE PROYECTO',
     'catalog.book.zoomIn': 'Acercar', 'catalog.book.zoomOut': 'Alejar', 'catalog.book.zoomReset': 'Restablecer zoom',
  },
};
function applyCopy() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = copy[state.lang][el.dataset.i18n];
    if (value) el.innerHTML = value;
  });
  $('catalog-lang').textContent = state.lang === 'es' ? 'EN' : 'ES';
  $('catalog-lightbox-zoom-in').setAttribute('aria-label', copy[state.lang]['catalog.book.zoomIn']);
  $('catalog-lightbox-zoom-in').title = copy[state.lang]['catalog.book.zoomIn'];
  $('catalog-lightbox-zoom-out').setAttribute('aria-label', copy[state.lang]['catalog.book.zoomOut']);
  $('catalog-lightbox-zoom-out').title = copy[state.lang]['catalog.book.zoomOut'];
  $('catalog-lightbox-zoom-reset').setAttribute('aria-label', copy[state.lang]['catalog.book.zoomReset']);
  $('catalog-lightbox-zoom-reset').title = copy[state.lang]['catalog.book.zoomReset'];
  $('catalog-prev-label').textContent = copy[state.lang]['catalog.book.previousProject'];
  $('catalog-next-label').textContent = copy[state.lang]['catalog.book.nextProject'];
  $('catalog-detail-prev-label').textContent = copy[state.lang]['catalog.book.previousProject'];
  $('catalog-detail-next-label').textContent = copy[state.lang]['catalog.book.nextProject'];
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
        <img ${responsiveImageAttributes(photo.image, { sizes: '(max-width: 760px) 100vw, 800px', loading: index === 0 ? 'eager' : 'lazy', fetchPriority: index === 0 ? 'high' : undefined })} alt="${esc(text(page, 'title'))} — ${index + 1}" />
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
  const projectNavigation = $('catalog-detail-navigation');
  const controls = document.querySelector('.catalog-controls');
  const hasPages = state.pages.length > 0;
  const shouldShowGallery = !state.detail && (state.gallery || state.mobileStacked);
  const showProjectNavigation = !shouldShowGallery && hasPages;
  galleryToggle.style.display = state.mobileStacked || state.detail ? 'none' : (hasPages ? '' : 'none');
  galleryToggle.setAttribute('aria-pressed', String(shouldShowGallery));
  galleryToggle.innerHTML = shouldShowGallery
    ? copy[state.lang]['catalog.book.single']
    : copy[state.lang]['catalog.book.gallery'];
  grid.classList.toggle('is-gallery', shouldShowGallery);
  grid.classList.toggle('is-detail', state.detail);
  // The old footer pager is redundant in the full-grid view and makes it
  // look as though "next project" changes the whole collection. Project
  // navigation lives with the one-project/magazine experience instead.
  controls.classList.add('is-hidden');
  projectGalleryButton.hidden = shouldShowGallery || state.detail || !page || !imagesFor(page).length;
  if (!projectGalleryButton.hidden) {
    const photoTotal = imagesFor(page).length;
    projectGalleryButton.innerHTML = state.lang === 'es'
      ? `VER ${photoTotal} ${photoTotal === 1 ? 'FOTO' : 'FOTOS'} <span aria-hidden="true">→</span>`
      : `VIEW ${photoTotal} ${photoTotal === 1 ? 'PHOTO' : 'PHOTOS'} <span aria-hidden="true">→</span>`;
    projectGalleryButton.setAttribute(
      'aria-label',
      state.lang === 'es' ? 'Ver el proyecto completo' : 'View the full project'
    );
  }
  projectBack.hidden = !state.detail;
  projectNavigation.hidden = !showProjectNavigation;
  $('catalog-detail-prev').disabled = state.index === 0;
  $('catalog-detail-next').disabled = state.index === state.pages.length - 1;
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
           <div class="catalog-title-with-tier">
             <h2>${esc(text(page, 'title'))}</h2>
             ${tierBadge(page)}
           </div>
          <p>${esc(text(page, 'description'))}</p>
          <button class="catalog-project-photo-count" type="button" data-open-lightbox="${state.index}" data-photo-index="0">
            ${state.lang === 'es' ? `VER ${photos.length} ${photos.length === 1 ? 'FOTO' : 'FOTOS'}` : `VIEW ${photos.length} ${photos.length === 1 ? 'PHOTO' : 'PHOTOS'}`}
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <div class="catalog-project-detail-photos">
          ${photos.length ? buildEditorialSections(page, photos) : `
            <p class="catalog-detail-empty">${state.lang === 'es' ? 'Las fotos de este proyecto se están preparando.' : 'Project photos are being prepared.'}</p>
          `}
        </div>
        <nav class="catalog-detail-inline-navigation" aria-label="${state.lang === 'es' ? 'Navegación entre proyectos' : 'Project navigation'}">
          <button type="button" data-move-project="-1" ${state.index === 0 ? 'disabled' : ''}>
            <span aria-hidden="true">←</span> ${copy[state.lang]['catalog.book.previousProject']}
          </button>
          <a href="/catalogo.html${state.lang === 'es' ? '?lang=es&view=gallery' : '?view=gallery'}">${copy[state.lang]['catalog.book.projectBack']}</a>
          <button type="button" data-move-project="1" ${state.index === state.pages.length - 1 ? 'disabled' : ''}>
            ${copy[state.lang]['catalog.book.nextProject']} <span aria-hidden="true">→</span>
          </button>
        </nav>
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
               <img ${responsiveImageAttributes(cover, { sizes: '(max-width: 760px) 100vw, (max-width: 980px) 50vw, 25vw' })} alt="${esc(text(galleryPage, 'title'))}" />
              <span>⤢</span>
            </button>` : ''}
          <div class="catalog-card-copy">
             <div class="catalog-title-with-tier">
               <h2>${esc(text(galleryPage, 'title'))}</h2>
               ${tierBadge(galleryPage)}
             </div>
            <a class="catalog-gallery-view-photos" href="${esc(projectUrl(galleryPage))}" data-enter-project="${i}" aria-label="${state.lang === 'es' ? 'Ver proyecto' : 'View project'}">
              ${photoLabel} <span aria-hidden="true">→</span>
            </a>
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
             <div class="catalog-title-with-tier">
               <h2>${esc(text(page, 'title'))}</h2>
               ${tierBadge(page)}
             </div>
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
           <img ${responsiveImageAttributes(selectedPhoto.image, { sizes: '(max-width: 760px) 100vw, 900px', loading: 'eager', fetchPriority: 'high' })} alt="${esc(text(page, 'title'))}" />
          <span>⤢</span>
        </button>
        ${photos.length > 1 ? `
          <div class="catalog-photo-thumbs" aria-label="${state.lang === 'es' ? 'Fotos del proyecto' : 'Project photos'}">
            ${photos.map((photo, index) => `
              <button class="catalog-photo-thumb ${index === state.photoIndex ? 'active' : ''}" type="button" data-select-photo="${index}" aria-label="${state.lang === 'es' ? 'Ver foto' : 'View photo'} ${index + 1}">
                 <img ${responsiveImageAttributes(photo.image, { sizes: '74px' })} alt="" />
              </button>`).join('')}
          </div>` : ''}
     <button class="catalog-project-photo-count catalog-project-enter-detail" type="button" data-enter-project="${state.index}" aria-label="${state.lang === 'es' ? 'Ver todas las fotos del proyecto' : 'View all project photos'}">
       ${state.lang === 'es' ? `VER ${photos.length} ${photos.length === 1 ? 'FOTO' : 'FOTOS'}` : `VIEW ${photos.length} ${photos.length === 1 ? 'PHOTO' : 'PHOTOS'}`}
       <span aria-hidden="true">→</span>
     </button>
        <div class="catalog-card-copy">
           <div class="catalog-title-with-tier">
             <h2>${esc(text(page, 'title'))}</h2>
             ${tierBadge(page)}
           </div>
          <p class="catalog-card-kicker">${state.lang === 'es' ? 'LÍNEA DE PÉRGOLA' : 'PERGOLA LINE'}</p>
          <p>${esc(text(page, 'description'))}</p>
        </div>
      </article>`;
  }
  $('catalog-prev').disabled = state.index === 0;
  $('catalog-next').disabled = state.index === state.pages.length - 1;
  $('catalog-dots').innerHTML = state.pages.map((_, i) => `<button class="${i === state.index ? 'active' : ''}" data-page="${i}" aria-label="${i + 1}"></button>`).join('');
}
function moveProject(delta) {
  const nextIndex = state.index + delta;
  if (nextIndex < 0 || nextIndex >= state.pages.length) return;
  selectPage(nextIndex);
  render();
  syncPageUrl();
}
function syncPageUrl() {
  const page = state.pages[state.index];
  const url = new URL(location.href);
  if (state.detail && page) {
    url.pathname = `/pergolas/${encodeURIComponent(page.slug)}.html`;
    url.search = state.lang === 'es' ? '?lang=es' : '';
  } else if (state.gallery || state.mobileStacked) {
    url.pathname = '/catalogo.html';
    url.search = state.lang === 'es' ? '?lang=es&view=gallery' : '?view=gallery';
  } else if (page) {
    url.pathname = '/catalogo.html';
    url.search = state.lang === 'es'
      ? `?lang=es&page=${encodeURIComponent(page.id)}`
      : `?page=${encodeURIComponent(page.id)}`;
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
$('catalog-prev').addEventListener('click', () => moveProject(-1));
$('catalog-next').addEventListener('click', () => moveProject(1));
$('catalog-detail-prev').addEventListener('click', () => moveProject(-1));
$('catalog-detail-next').addEventListener('click', () => moveProject(1));
$('catalog-dots').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { selectPage(Number(b.dataset.page)); render(); syncPageUrl(); } });
$('catalog-gallery-toggle').addEventListener('click', () => { state.gallery = !state.gallery; render(); syncPageUrl(); });
$('catalog-project-back').addEventListener('click', () => {
  state.detail = false;
  state.gallery = true;
  render();
  syncPageUrl();
});
$('catalog-grid').addEventListener('click', (e) => {
  const projectMove = e.target.closest('[data-move-project]');
  if (projectMove) {
    moveProject(Number(projectMove.dataset.moveProject));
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
    // Gallery cards use crawlable anchors. Let the browser request the
    // server-rendered detail page so the URL also works without JavaScript.
    if (enterButton.tagName === 'A') return;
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
$('catalog-lightbox-zoom-in').addEventListener('click', () => changeLightboxZoom(.5));
$('catalog-lightbox-zoom-out').addEventListener('click', () => changeLightboxZoom(-.5));
$('catalog-lightbox-zoom-reset').addEventListener('click', resetLightboxZoom);
$('catalog-lightbox-thumbs').addEventListener('click', (e) => {
  const thumbnail = e.target.closest('[data-lightbox-photo]');
  if (thumbnail) selectLightboxPhoto(Number(thumbnail.dataset.lightboxPhoto));
});
$('catalog-lightbox').addEventListener('click', (e) => { if (e.target.id === 'catalog-lightbox') closeLightbox(); });
const lightboxImageStage = document.querySelector('.catalog-lightbox-image-stage');
const lightboxImage = $('catalog-lightbox-image');
let lightboxPointer = null;
lightboxImageStage.addEventListener('wheel', (e) => {
  if (state.lightboxPageIndex === null) return;
  e.preventDefault();
  changeLightboxZoom(e.deltaY < 0 ? .25 : -.25);
}, { passive:false });
lightboxImage.addEventListener('dblclick', () => {
  setLightboxZoom(state.lightboxZoom > 1 ? 1 : 2);
});
lightboxImageStage.addEventListener('pointerdown', (e) => {
  if (state.lightboxZoom <= 1) return;
  lightboxPointer = { id:e.pointerId, x:e.clientX, y:e.clientY };
  lightboxImageStage.classList.add('is-panning');
  lightboxImageStage.setPointerCapture?.(e.pointerId);
  e.preventDefault();
});
lightboxImageStage.addEventListener('pointermove', (e) => {
  if (!lightboxPointer || lightboxPointer.id !== e.pointerId) return;
  state.lightboxPanX += e.clientX - lightboxPointer.x;
  state.lightboxPanY += e.clientY - lightboxPointer.y;
  lightboxPointer.x = e.clientX;
  lightboxPointer.y = e.clientY;
  clampLightboxPan();
  updateLightboxZoomUI();
});
function stopLightboxPan(e) {
  if (!lightboxPointer || lightboxPointer.id !== e.pointerId) return;
  lightboxPointer = null;
  lightboxImageStage.classList.remove('is-panning');
}
lightboxImageStage.addEventListener('pointerup', stopLightboxPan);
lightboxImageStage.addEventListener('pointercancel', stopLightboxPan);
let lightboxTouchStartX = 0;
$('catalog-lightbox').addEventListener('touchstart', (e) => {
  if (state.lightboxZoom > 1) return;
  lightboxTouchStartX = e.changedTouches[0]?.clientX || 0;
}, { passive: true });
$('catalog-lightbox').addEventListener('touchend', (e) => {
  if (state.lightboxZoom > 1) return;
  const distance = (e.changedTouches[0]?.clientX || 0) - lightboxTouchStartX;
  if (Math.abs(distance) < 45) return;
  moveLightbox(distance < 0 ? 1 : -1);
}, { passive: true });
$('catalog-project-gallery').addEventListener('click', () => {
  state.detail = true;
  state.gallery = false;
  render();
  syncPageUrl();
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
    if (e.key === '+' || e.key === '=') { e.preventDefault(); changeLightboxZoom(.5); return; }
    if (e.key === '-' || e.key === '_') { e.preventDefault(); changeLightboxZoom(-.5); return; }
    if (e.key === '0') { e.preventDefault(); resetLightboxZoom(); return; }
    if (e.key === 'ArrowLeft') moveLightbox(-1);
    if (e.key === 'ArrowRight') moveLightbox(1);
    if (e.key === 'Escape') closeLightbox();
    return;
  }
  if (!state.gallery && !state.mobileStacked && e.key === 'ArrowLeft') moveProject(-1);
  if (!state.gallery && !state.mobileStacked && e.key === 'ArrowRight') moveProject(1);
  if (e.key === 'Escape') closeLightbox();
});
applyCopy();
load();