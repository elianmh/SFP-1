const $ = id => document.getElementById(id);
const token = localStorage.getItem('sfp_token');
let user;
try { user = JSON.parse(localStorage.getItem('sfp_user') || '{}'); } catch { user = {}; }
if (!token || user.role !== 'admin') location.replace('/login.html');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { page: 1, requestPage: 1, products: [], editing: null };

async function api(path, options = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api/furniture/admin${path}`, { ...options, headers });
  if (response.status === 401 || response.status === 403) {
    location.replace('/login.html');
    throw new Error('Inicia sesión como administrador.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}
function failure(err) { $('notice').textContent = err.message; }
function pagination(id, page, pages, onChange) {
  const el = $(id);
  el.replaceChildren();
  const previous = document.createElement('button');
  previous.textContent = 'Anterior'; previous.disabled = page <= 1;
  previous.onclick = () => onChange(page - 1);
  const next = document.createElement('button');
  next.textContent = 'Siguiente'; next.disabled = page >= pages;
  next.onclick = () => onChange(page + 1);
  const text = document.createElement('span'); text.textContent = `${page} / ${pages}`;
  el.append(previous, text, next);
}
let loadId = 0;
async function loadProducts() {
  const thisLoad = ++loadId;
  $('notice').textContent = '';
  const params = new URLSearchParams(new FormData($('filters')));
  params.set('page', state.page);
  try {
    const data = await api(`/products?${params}`);
    if (thisLoad !== loadId) return;
    state.page = data.page; state.products = data.products;
    $('summary').textContent = `${data.summary.total} muebles · ${data.summary.published} publicados · ${data.summary.drafts} borradores`;
    const category = $('category-filter').value;
    $('category-filter').innerHTML = '<option value="">Todas</option>' + data.categories.map(c => `<option value="${esc(c.category)}">${esc(c.category)} (${c.count})</option>`).join('');
    $('category-filter').value = category;
    $('category-options').innerHTML = data.categories.map(c => `<option value="${esc(c.category)}"></option>`).join('');
    $('product-list').innerHTML = data.products.length ? data.products.map(p => `
      <article class="product">
        ${p.images[0] ? `<img src="${esc(p.images[0])}" alt="${esc(p.name)}" loading="lazy">` : '<p>Sin foto</p>'}
        <span class="tag ${p.published ? '' : 'draft'}">${p.published ? 'Publicado' : 'Borrador'}${p.featured ? ' · Destacado' : ''}</span>
        <h2>${esc(p.name)}</h2><p>${esc(p.category)}</p><p>Ref. ${esc(p.id)}</p>
        ${p.review_flags.length ? `<p>${esc(p.review_flags.join(' · '))}</p>` : ''}
        <button data-edit="${esc(p.id)}">Editar</button>
        ${p.published ? `<a href="/furniture/${encodeURIComponent(p.id)}" target="_blank" rel="noopener">Ver en la tienda ↗</a>` : ''}
      </article>`).join('') : '<p>No hay resultados.</p>';
    pagination('product-pagination', data.page, data.pages, page => { state.page = page; loadProducts(); });
  } catch (err) { failure(err); }
}
function showPhotos() {
  $('edit-photos').innerHTML = state.editing.images.map(path => `<img src="${esc(path)}" alt="Foto del producto">`).join('');
}
function openEditor(id) {
  state.editing = state.products.find(p => p.id === id);
  if (!state.editing) return;
  const p = state.editing;
  for (const field of ['name', 'name_es', 'category', 'description', 'description_es', 'material']) $('edit-form').elements[field].value = p[field] || '';
  for (const field of ['published', 'featured']) $('edit-form').elements[field].checked = p[field];
  $('internal-info').textContent = `Ref. ${p.id} · Código interno: ${p.supplier_code || 'Sin código'} · Página de origen: ${p.source_page}\nNombre original: ${p.original_name}`;
  $('review-flags').textContent = p.review_flags.length ? `Revisar antes de publicar: ${p.review_flags.join(' · ')}` : '';
  $('edit-variants').textContent = 'Medidas originales:\n' + p.variants.map((v, i) => `${i + 1}. ${v.medidas || 'No especificadas'}`).join('\n\n');
  $('edit-notice').textContent = ''; $('photo-input').value = '';
  showPhotos(); $('editor').showModal();
}
$('product-list').addEventListener('click', event => {
  const button = event.target.closest('[data-edit]');
  if (button) openEditor(button.dataset.edit);
});
$('close-editor').onclick = () => $('editor').close();
$('edit-form').onsubmit = async event => {
  event.preventDefault();
  const button = $('save-product'); button.disabled = true; $('edit-notice').textContent = '';
  const form = new FormData(event.currentTarget);
  const body = Object.fromEntries(['name', 'name_es', 'category', 'description', 'description_es', 'material'].map(key => [key, form.get(key)]));
  body.published = form.has('published'); body.featured = form.has('featured');
  try {
    await api(`/products/${encodeURIComponent(state.editing.id)}`, { method: 'PATCH', body: JSON.stringify(body) });
    $('editor').close(); await loadProducts();
  } catch (err) { $('edit-notice').textContent = err.message; }
  finally { button.disabled = false; }
};
$('photo-input').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  const save = $('save-product'); save.disabled = true; event.target.disabled = true;
  $('edit-notice').textContent = 'Subiendo foto…';
  try {
    const form = new FormData(); form.append('image', file);
    const data = await api(`/products/${encodeURIComponent(state.editing.id)}/images`, { method: 'POST', body: form });
    state.editing.images = data.product.images;
    showPhotos(); $('edit-notice').textContent = 'Foto guardada.';
  } catch (err) { $('edit-notice').textContent = err.message; }
  finally { save.disabled = false; event.target.disabled = false; event.target.value = ''; }
};
$('filters').onsubmit = event => { event.preventDefault(); state.page = 1; loadProducts(); };
let requestLoadId = 0;
async function loadRequests() {
  const thisLoad = ++requestLoadId;
  $('notice').textContent = '';
  try {
    const data = await api(`/requests?page=${state.requestPage}&status=${encodeURIComponent($('request-status').value)}`);
    if (thisLoad !== requestLoadId) return;
    $('request-list').innerHTML = data.requests.length ? data.requests.map(r => `
      <article class="request">
        <small>#${r.id} · ${esc(new Date(r.created_at).toLocaleString())}</small>
        <h2>${esc(r.product_name)}</h2>
        <p>Ref. ${esc(r.product_id)} · Cantidad: ${r.quantity}</p>
        <p><strong>Medidas elegidas</strong>\n${esc(r.dimensions || 'No especificadas')}</p>
        <p><strong>${esc(r.name)}</strong> · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a> · ZIP ${esc(r.zip)} · ${esc(r.language.toUpperCase())}</p>
        <p>${esc(r.message || 'Sin mensaje adicional.')}</p>
        <label>Estado<select data-request="${r.id}" data-previous="${esc(r.status)}">${[['new', 'Nueva'], ['contacted', 'Contactada'], ['closed', 'Cerrada']].map(([v, label]) => `<option value="${v}" ${r.status === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      </article>`).join('') : '<p>No hay solicitudes en este estado.</p>';
    pagination('request-pagination', data.page, data.pages, page => { state.requestPage = page; loadRequests(); });
  } catch (err) { failure(err); }
}
$('request-list').onchange = async event => {
  const select = event.target.closest('[data-request]'); if (!select) return;
  select.disabled = true;
  try {
    await api(`/requests/${select.dataset.request}`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) });
    await loadRequests();
  } catch (err) { failure(err); select.value = select.dataset.previous; select.disabled = false; }
};
$('request-status').onchange = () => { state.requestPage = 1; loadRequests(); };
function tab(requests) {
  $('products-panel').hidden = requests; $('requests-panel').hidden = !requests;
  $('products-tab').setAttribute('aria-pressed', String(!requests)); $('requests-tab').setAttribute('aria-pressed', String(requests));
  if (requests) loadRequests(); else loadProducts();
}
$('products-tab').onclick = () => tab(false);
$('requests-tab').onclick = () => tab(true);
if (token && user.role === 'admin') loadProducts();
