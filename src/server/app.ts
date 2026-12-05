import express, { type Express } from 'express';
import path from 'path';
import { registerRoutes } from './routes.ts';

interface CreateAppOptions {
  attachFrontend?: (app: Express) => Promise<void> | void;
}

let cachedServerlessApp: Express | null = null;

export async function createApp(options: CreateAppOptions = {}): Promise<Express> {
  if (!options.attachFrontend && cachedServerlessApp) {
    return cachedServerlessApp;
  }

  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Basic security headers (keeping iframe compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Prevent browser/proxy caching on dynamic API endpoints & handle optional CORS
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const allowedOrigin = process.env.CORS_ORIGIN?.trim();
    const requestOrigin = req.headers.origin;
    if (allowedOrigin && requestOrigin && requestOrigin === allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Daleel-CSRF');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }

    next();
  });

  registerRoutes(app);

  // Serve generated assets in standalone/dev deployments
  app.use(
    '/src/assets',
    express.static(path.resolve(process.cwd(), 'src/assets'), {
      maxAge: '7d',
    })
  );

  // API 404 JSON fallback — guarantees /api/* never returns HTML
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'نقطة النهاية المطلوبة غير موجودة' });
  });

  if (options.attachFrontend) {
    await options.attachFrontend(app);
  }

  // Error middleware
  app.use(
    (
      err: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Unhandled server error:', err);
      if (res.headersSent) return;
      if (err?.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: 'حجم الملف يتجاوز الحد المسموح (5 ميجابايت للصور و20 ميجابايت للفيديو)',
        });
      }
      if (err?.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'تنسيق البيانات المرسلة غير صالح' });
      }
      res.status(500).json({ error: 'حدث خطأ غير متوقع في الخادم' });
    }
  );

  if (!options.attachFrontend) {
    cachedServerlessApp = app;
  }

  return app;
}
