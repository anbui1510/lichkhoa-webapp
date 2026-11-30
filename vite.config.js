import path from 'path';
import { fileURLToPath } from 'url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function verifyGoogleIdToken(idToken, expectedAud = '') {
  const token = String(idToken || '').trim();
  if (!token) throw new Error('Thiếu idToken.');
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Google token không hợp lệ.');
  }
  if (expectedAud && data.aud && data.aud !== expectedAud) {
    throw new Error('Token không khớp Client ID OAuth (aud).');
  }
  if (!data.email || String(data.email_verified) !== 'true') {
    throw new Error('Email Google chưa xác minh hoặc thiếu trong token.');
  }
  return String(data.email).toLowerCase();
}

/** Dev: proxy POST /api/sheet-bridge → Apps Script (+ verify token như Pages Function). */
function sheetBridgeDevProxy({ bridgeUrl, proxySecret, clientId }) {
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
          (async () => {
            let payload = {};
            try {
              payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Body không phải JSON.' }));
              return;
            }
            if (proxySecret) {
              try {
                const email = await verifyGoogleIdToken(payload.idToken, clientId);
                payload = { ...payload, verifiedEmail: email, proxySecret };
              } catch (error) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: error?.message || 'Token không hợp lệ.' }));
                return;
              }
            }
            const upstream = await fetch(bridgeUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(payload),
              redirect: 'follow',
            });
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
          })().catch((error) => {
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
  const proxySecret = String(env.SHEET_BRIDGE_PROXY_SECRET || env.BRIDGE_PROXY_SECRET || '').trim();
  const clientId = String(env.VITE_GOOGLE_CLIENT_ID || '').trim();

  return {
    plugins: [
      react(),
      tailwindcss(),
      sheetBridgeDevProxy({ bridgeUrl, proxySecret, clientId }),
    ],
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
