import { defineConfig } from 'vite';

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
        login:    'login.html',
        admin:    'admin.html',
        portal:   'portal.html',
        setup:    'setup.html',
      },
    },
  },
});
