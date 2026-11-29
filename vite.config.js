import path from 'path';
import { fileURLToPath } from 'url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Dev: proxy POST /api/sheet-bridge → Apps Script (giống Pages Function). */
function sheetBridgeDevProxy(bridgeUrl) {
  return {
    name: 'sheet-bridge-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/sheet-bridge', (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          next();
          return;
        }
        if (!bridgeUrl) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: 'Chưa có VITE_SHEET_BRIDGE_URL trong .env — không proxy được bridge.',
            })
          );
          return;
        }
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          const body = Buffer.concat(chunks);
          fetch(bridgeUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body,
            redirect: 'follow',
          })
            .then(async (upstream) => {
              const text = await upstream.text();
              let data;
              try {
                data = text ? JSON.parse(text) : {};
              } catch {
                res.statusCode = 502;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(
                  JSON.stringify({
                    error:
                      'Bridge trả HTML thay vì JSON (Google chặn hoặc Who has access chưa phải Anyone).',
                  })
                );
                return;
              }
              const status = data?.error
                ? upstream.status >= 400
                  ? upstream.status
                  : 400
                : upstream.ok
                  ? 200
                  : upstream.status;
              res.statusCode = status;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify(data));
            })
            .catch((error) => {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: error?.message || 'Proxy bridge thất bại.' }));
            });
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const bridgeUrl = String(env.VITE_SHEET_BRIDGE_URL || '').trim();

  return {
    plugins: [react(), tailwindcss(), sheetBridgeDevProxy(bridgeUrl)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
      include: ['exceljs', 'jspdf', 'jspdf-autotable'],
    },
    server: {
      port: 5173,
      host: true,
      allowedHosts: true,
      proxy: {
        // sheet-bridge handled by plugin middleware (before this proxy).
        '/api': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: true,
      port: 4173,
      allowedHosts: true,
    },
  };
});
