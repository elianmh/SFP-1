// Shared server-rendered site footer — same markup/classes as the static
// pages' <footer class="site-footer"> (see index.html). Rendered per-language
// (no data-i18n needed: these pages are SSR'd for ?lang=en|es).
import { BUSINESS } from '../../src/data/serviceAreas.js';

const L = {
  en: {
    tagline: 'Custom aluminum pergolas, outdoor kitchens, and luxury outdoor living spaces — designed and built in Miami, Florida.',
    explore: 'Explore', shop: 'Shop &amp; Services', company: 'Company',
    packages: 'Packages', portfolio: 'Portfolio', catalog: 'Catalog', engineering: 'Engineering',
    areas: 'Service Areas', store: 'Store', packagesPage: 'Packages', financing: 'Financing',
    blog: 'Blog', faq: 'FAQ', contact: 'Contact', login: 'Client Login',
    privacy: 'Privacy Policy', terms: 'Terms &amp; Conditions',
    payments: 'We accept',
    copy: '&copy; 2026 South Florida Patio. All rights reserved.',
    credit: 'Website by',
  },
  es: {
    tagline: 'Pérgolas de aluminio a medida, cocinas exteriores y espacios de vida al aire libre de lujo — diseñados y construidos en Miami, Florida.',
    explore: 'Explorar', shop: 'Tienda y Servicios', company: 'Compañía',
    packages: 'Paquetes', portfolio: 'Portafolio', catalog: 'Catálogo', engineering: 'Ingeniería',
    areas: 'Áreas de Servicio', store: 'Tienda', packagesPage: 'Paquetes', financing: 'Financiamiento',
    blog: 'Blog', faq: 'Preguntas Frecuentes', contact: 'Contacto', login: 'Portal de Clientes',
    privacy: 'Política de Privacidad', terms: 'Términos y Condiciones',
    payments: 'Aceptamos',
    copy: '&copy; 2026 South Florida Patio. Todos los derechos reservados.',
    credit: 'Sitio web por',
  },
};

export function buildSiteFooter(lang = 'en') {
  const t = L[lang] || L.en;
  const q = lang === 'es' ? '?lang=es' : '';
  const home = lang === 'es' ? '/?lang=es' : '/';
  const hash = (h) => (lang === 'es' ? `/?lang=es#${h}` : `/#${h}`);
  return `  <footer class="site-footer" id="site-footer">
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <a href="${home}" class="footer-logo">South Florida Patio</a>
          <p class="footer-tagline">${t.tagline}</p>
          <a href="tel:${BUSINESS.phone}" class="footer-contact-line">${BUSINESS.phoneDisplay}</a>
          <span class="footer-contact-line">${BUSINESS.address}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.zip}</span>
          <div class="footer-social">
            <a href="https://www.instagram.com/southfloridapatio/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2m0-2.2C8.7 0 8.3 0 7 .1 5.8.2 4.9.4 4.1.7c-.8.3-1.5.7-2.2 1.4C1.2 2.8.8 3.5.5 4.3.2 5.1 0 6 0 7.2 0 8.4 0 8.8 0 12s0 3.6.1 4.8c.1 1.2.3 2.1.6 2.9.3.8.7 1.5 1.4 2.2.7.7 1.4 1.1 2.2 1.4.8.3 1.7.5 2.9.6C8.4 24 8.8 24 12 24s3.6 0 4.8-.1c1.2-.1 2.1-.3 2.9-.6.8-.3 1.5-.7 2.2-1.4.7-.7 1.1-1.4 1.4-2.2.3-.8.5-1.7.6-2.9.1-1.2.1-1.6.1-4.8s0-3.6-.1-4.8c-.1-1.2-.3-2.1-.6-2.9-.3-.8-.7-1.5-1.4-2.2C21.2 1.4 20.5 1 19.7.7c-.8-.3-1.7-.5-2.9-.6C15.6 0 15.2 0 12 0zm0 5.8a6.2 6.2 0 100 12.4 6.2 6.2 0 000-12.4zm0 10.2a4 4 0 110-8 4 4 0 010 8zm7.8-10.4a1.4 1.4 0 11-2.8 0 1.4 1.4 0 012.8 0z"/></svg>
            </a>
            <a href="https://www.facebook.com/SFpatio" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.7 4.53-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.32l-.53 3.49h-2.79V24C19.61 23.09 24 18.09 24 12.07z"/></svg>
            </a>
          </div>
        </div>
        <div class="footer-col">
          <h4 class="footer-col-title">${t.explore}</h4>
          <ul>
            <li><a href="${hash('packages')}">${t.packages}</a></li>
            <li><a href="${hash('portfolio')}">${t.portfolio}</a></li>
            <li><a href="${hash('catalog')}">${t.catalog}</a></li>
            <li><a href="${hash('engineering')}">${t.engineering}</a></li>
            <li><a href="/areas.html${q}">${t.areas}</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4 class="footer-col-title">${t.shop}</h4>
          <ul>
            <li><a href="/store.html${q}">${t.store}</a></li>
            <li><a href="/packages.html${q}">${t.packagesPage}</a></li>
            <li><a href="/financing.html${q}">${t.financing}</a></li>
            <li><a href="/blog.html${q}">${t.blog}</a></li>
            <li><a href="/faq.html${q}">${t.faq}</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4 class="footer-col-title">${t.company}</h4>
          <ul>
            <li><a href="${hash('contact')}">${t.contact}</a></li>
            <li><a href="/login.html${q}">${t.login}</a></li>
            <li><a href="/privacy.html${q}">${t.privacy}</a></li>
            <li><a href="/terms.html${q}">${t.terms}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-payments">
        <span class="footer-payments-label">${t.payments}</span>
        <svg viewBox="0 0 60 38" role="img" aria-label="Visa"><rect width="60" height="38" rx="4" fill="#1a1f71"/><text x="30" y="25" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-style="italic" font-weight="bold" fill="#ffffff">VISA</text></svg>
        <svg viewBox="0 0 60 38" role="img" aria-label="Mastercard"><rect width="60" height="38" rx="4" fill="#252525"/><circle cx="24" cy="19" r="10" fill="#eb001b"/><circle cx="36" cy="19" r="10" fill="#f79e1b" fill-opacity="0.9"/></svg>
        <svg viewBox="0 0 60 38" role="img" aria-label="American Express"><rect width="60" height="38" rx="4" fill="#2e77bc"/><text x="30" y="17" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="bold" fill="#ffffff">AMERICAN</text><text x="30" y="28" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="bold" fill="#ffffff">EXPRESS</text></svg>
        <svg viewBox="0 0 60 38" role="img" aria-label="PayPal"><rect width="60" height="38" rx="4" fill="#003087"/><text x="30" y="24" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-style="italic" font-weight="bold" fill="#ffffff">Pay<tspan fill="#009cde">Pal</tspan></text></svg>
      </div>
      <div class="footer-bottom">
        <div class="footer-copy-wrap">
          <span class="footer-copy">${t.copy}</span>
          <span class="footer-copy footer-credit">${t.credit} <a href="https://myspecialistcrew.com/" target="_blank" rel="noopener noreferrer">Specialist Crew</a></span>
        </div>
        <div class="footer-legal-links">
          <a href="/privacy.html${q}">${t.privacy}</a>
          <a href="/terms.html${q}">${t.terms}</a>
        </div>
      </div>
    </div>
  </footer>`;
}
