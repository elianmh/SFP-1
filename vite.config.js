import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
import { SERVICE_AREAS } from './src/data/serviceAreas.js';

const areaInputs = Object.fromEntries(
  SERVICE_AREAS.map((a) => [`area-${a.slug}`, `areas/${a.slug}.html`])
);

const catalog = JSON.parse(readFileSync('./public/api/catalog.json', 'utf-8'));
const productInputs = Object.fromEntries(
  catalog.products.map((p) => [`product-${p.id.toLowerCase()}`, `store/${p.id.toLowerCase()}.html`])
);

export default defineConfig({
  server: {
    port: 5000,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        bypass(req) {
          // Static JSON files (catalog, etc.) served by Vite directly
          if (req.url?.endsWith('.json')) return req.url;
        },
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main:     'index.html',
        packages: 'packages.html',
        store:    'store.html',
        blog:     'blog.html',
        faq:      'faq.html',
        login:    'login.html',
        admin:    'admin.html',
        portal:   'portal.html',
        setup:    'setup.html',
        areas:    'areas.html',
        privacy:  'privacy.html',
        terms:    'terms.html',
        ...areaInputs,
        ...productInputs,
      },
    },
  },
});
