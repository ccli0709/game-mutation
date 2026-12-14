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
          retu