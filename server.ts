import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { createApp } from './src/server/app.ts';
import { syncExpiredAdvertisements } from './src/server/expiry.ts';

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  let httpServer: http.Server | null = null;

  const app = await createApp({
    attachFrontend: async (expressApp) => {
      if (process.env.NODE_ENV !== 'production') {
        const selfDestructSw = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', async () => {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((c) => c.navigate(c.url));
  } catch {}
});
`;
        expressApp.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.send(selfDestructSw);
        });

        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
          server: {
            middlewareMode: true,
            hmr: process.env.DISABLE_HMR !== 'true',
            ws: httpServer ? { server: httpServer } : undefined,
          },
          appType: 'spa',
        });
        expressApp.use(vite.middlewares);
      } else {
        const distDir = path.resolve(process.cwd(), 'dist');
        expressApp.use(
          express.static(distDir, {
            setHeaders: (res, filePath) => {
              const base = path.basename(filePath);
              if (
                base === 'index.html' ||
                base === 'sw.js' ||
                base === 'registerSW.js' ||
                base === 'manifest.webmanifest' ||
                base.startsWith('workbox-')
              ) {
                res.setHeader(
                  'Cache-Control',
                  'no-store, no-cache, must-revalidate, proxy-revalidate'
                );
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
              } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
                res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
              }
            },
          })
        );
        expressApp.get('*', (_req, res) => {
          res.setHeader(
            'Cache-Control',
            'no-store, no-cache, must-revalidate, proxy-revalidate'
          );
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
    },
  });

  httpServer = http.createServer(app);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DALEEL server running on http://0.0.0.0:${PORT}`);

    // Background 5-minute sweep for expired advertisements (no startup probe, safe interval)
    setInterval(() => {
      syncExpiredAdvertisements(true).catch(() => {});
    }, 5 * 60 * 1000);
  });
}

startServer();

