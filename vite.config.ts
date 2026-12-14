import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev-only middleware: allows the desktop AdminView to write edited CatalogData
 * directly back to `src/data/catalog.override.json` during `npm run dev`.
 */
function devCatalogWritebackPlugin(): Plugin {
  return {
    name: 'dev-catalog-writeback',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/catalog', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const dir = path.resolve(process.cwd(), 'src/data');
            fs.mkdirSync(dir, { recursive: true });
            const target = path.join(dir, 'catalog.override.json');
            fs.writeFileSync(target, JSON.stringify(parsed, null, 2), 'utf8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, path: 'src/data/catalog.override.json' }));
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: String(err) }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), devCatalogWritebackPlugin()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'icons';
            if (
              id.includes('react') ||
              id.includes('zustand') ||
              id.includes('zod') ||
              id.includes('idb-keyval')
            ) {
              return 'vendor';
            }
          }
          return undefined;
        },
      },
    },
  },
});
