import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { db, isDatabaseConfigured } from '../db/index.ts';
import {
  administrators,
  advertisementCredits,
  advertisementEditRequests,
  advertisementImages,
  advertisementRequests,
  advertisements,
  advertisementViews,
  aiTrainingEntries,
  auditLogs,
  banners,
  categories,
  contactMessages,
  customers,
  mediaFiles,
  notifications,
  offers,
  pages,
  paymentTransactions,
  settings,
  socialLinks,
} from '../db/schema.ts';
import { registerCustomerRoutes } from './customerRoutes.ts';
import {
  type AuthRequest,
  createCustomAdminToken,
  findActiveAdmin,
  findActiveAdminById,
  hashPasswordScrypt,
  optionalAuth,
  requireAdmin,
  requireAuth,
  timingSafeStringEqual,
  verifyPasswordScrypt,
} from '../middleware/auth.ts';
import { syncExpiredAdvertisements } from './expiry.ts';
import {
  DEFAULT_AI_SUGGESTED_QUESTIONS,
  DEFAULT_AI_WELCOME,
  DEFAULT_CITIES,
  DEFAULT_HERO_BACKGROUND_CONFIG,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_UI_DISPLAY_CONFIG,
  DEFAULT_WHATS_NEW_CONFIG,
  ensureInitialData,
  mergeHomeSectionsWithDefaults,
} from './seed.ts';
import {
  AssistantApiError,
  getAssistantConfigFromSettings,
  runDaleelAssistant,
  toPublicAssistantConfig,
} from './assistant.ts';
import { getPublishedMascotBundle } from './mascot.ts';
import { registerMascotRoutes } from './mascotRoutes.ts';
import {
  AD_STATUSES,
  adminChangePasswordSchema,
  adminLoginInputSchema,
  adminPasswordSetupSchema,
  adRequestInputSchema,
  advertisementInputSchema,
  aiAssistantConfigSchema,
  aiTrainingInputSchema,
  ALLOWED_CURRENCIES,
  bannerInputSchema,
  categoryInputSchema,
  contactMessageInputSchema,
  createArabicSlug,
  heroBackgroundConfigSchema,
  isSafeUrl,
  notificationInputSchema,
  offerInputSchema,
  pageInputSchema,
  publicAssistantChatSchema,
  REQUEST_STATUSES,
  validateCustomFields,
} from './validation.ts';

function getMediaStorageDir(): string {
  return process.env.VERCEL
    ? path.join(os.tmpdir(), 'daleel-media')
    : path.resolve(process.cwd(), 'storage/media');
}

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogv',
};

const STREAM_MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
  gif: 'image/gif',
  webp: 'image/webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024, // 12MB (allows animated GIFs as well as static images)
    files: 1,
  },
});

const uploadVideo = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        const dir = getMediaStorageDir();
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      } catch (err: any) {
        cb(err, os.tmpdir());
      }
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_VIDEO_MIMES[(file.mimetype || '').toLowerCase()] || 'bin';
      cb(null, `${crypto.randomUUID()}.${ext}`);
    },
  }),
  limits: {
    fileSize: 45 * 1024 * 1024, // 45MB streamed directly to disk (never DB binary)
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_VIDEO_MIMES[mime]) {
      cb(new Error('صيغة الفيديو غير مدعومة. يُسمح فقط بملفات MP4 وWebM.'));
      return;
    }
    cb(null, true);
  },
});

async function hasValidVideoSignature(filePath: string, ext: string): Promise<boolean> {
  try {
    const fd = await fs.promises.open(filePath, 'r');
    try {
      const buf = Buffer.alloc(32);
      const { bytesRead } = await fd.read(buf, 0, 32, 0);
      if (bytesRead < 8) return false;
      if (ext === 'mp4' || ext === 'mov') {
        return buf.subarray(4, 8).toString('ascii') === 'ftyp';
      }
      if (ext === 'webm') {
        return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
      }
      if (ext === 'ogv') {
        return buf.subarray(0, 4).toString('ascii') === 'OggS';
      }
      return false;
    } finally {
      await fd.close();
    }
  } catch {
    return false;
  }
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count += 1;
  return true;
}

const assistantRateMap = new Map<string, { count: number; resetAt: number }>();

function checkAssistantRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = assistantRateMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    assistantRateMap.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) {
    return false;
  }
  entry.count += 1;
  return true;
}

const publicUploadRateMap = new Map<string, { count: number; resetAt: number }>();

function checkPublicUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = publicUploadRateMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    publicUploadRateMap.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

function normalizePhoneDigits(raw: string | null | undefined): string {
  return (raw || '').replace(/[^0-9]/g, '');
}

async function logAudit(
  adminEmail: string,
  action: string,
  entityType: string,
  entityId?: string | number | null,
  details?: Record<string, unknown>
) {
  try {
    await db.insert(auditLogs).values({
      adminEmail,
      action,
      entityType,
      entityId: entityId != null ? String(entityId) : null,
      details: details ?? {},
    });
  } catch (err) {
    console.error('Audit log insert error:', err);
  }
}

async function getSettingsMap(): Promise<Record<string, string>> {
  const rows = await db.select().from(settings);
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.settingKey] = row.settingValue;
  }
  return map;
}

async function createPlatformNotification(params: {
  recipientType: 'customer' | 'admin' | 'all';
  notificationType: 'ad_new' | 'offer_new' | 'request_new' | 'message_new' | 'announcement';
  title: string;
  body: string;
  linkUrl?: string | null;
  playSound?: boolean;
}) {
  try {
    await db.insert(notifications).values({
      recipientType: params.recipientType,
      notificationType: params.notificationType,
      title: params.title.slice(0, 200),
      body: params.body.slice(0, 2000),
      linkUrl: params.linkUrl || null,
      playSound: params.playSound ?? true,
      isActive: true,
    });
  } catch (err) {
    console.error('Notification insert error:', err);
  }
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function resolveHeroBackgroundConfig(settingsMap: Record<string, string>) {
  if (settingsMap.hero_background_config) {
    const raw = safeJsonParse<unknown>(settingsMap.hero_background_config, null);
    const parsed = heroBackgroundConfigSchema.safeParse(raw);
    if (parsed.success) {
      return parsed.data;
    }
  }

  // Graceful fallback migration from legacy hero settings if hero_background_config was not configured yet
  const legacyType = settingsMap.hero_media_type;
  const legacyVideo = (settingsMap.hero_video || '').trim();
  const legacyImage = (settingsMap.hero_image || '').trim();
  const defaultSkyline = '/src/assets/images/hero_daleel_skyline_1796196264236.jpg';

  if (legacyType === 'video' && legacyVideo && isSafeUrl(legacyVideo)) {
    return {
      ...DEFAULT_HERO_BACKGROUND_CONFIG,
      desktop: {
        ...DEFAULT_HERO_BACKGROUND_CONFIG.desktop,
        mediaType: 'video' as const,
        mediaUrl: legacyVideo,
      },
      mobile: {
        ...DEFAULT_HERO_BACKGROUND_CONFIG.mobile,
        mediaType: 'video' as const,
        mediaUrl: legacyVideo,
      },
    };
  }

  if (legacyType === 'image' && legacyImage && legacyImage !== defaultSkyline && isSafeUrl(legacyImage)) {
    return {
      ...DEFAULT_HERO_BACKGROUND_CONFIG,
      desktop: {
        ...DEFAULT_HERO_BACKGROUND_CONFIG.desktop,
        mediaType: 'image' as const,
        mediaUrl: legacyImage,
      },
      mobile: {
        ...DEFAULT_HERO_BACKGROUND_CONFIG.mobile,
        mediaType: 'image' as const,
        mediaUrl: legacyImage,
      },
    };
  }

  if (legacyType === 'none') {
    return {
      ...DEFAULT_HERO_BACKGROUND_CONFIG,
      enabled: false,
    };
  }

  return DEFAULT_HERO_BACKGROUND_CONFIG;
}

function activeAdCondition(now: Date) {
  return and(
    eq(advertisements.status, 'active'),
    lte(advertisements.startAt, now),
    or(isNull(advertisements.expiresAt), sql`${advertisements.expiresAt} > ${now}`)
  );
}

function activeWindowCondition(startCol: any, expiresCol: any, isActiveCol: any, now: Date) {
  return and(
    eq(isActiveCol, true),
    or(isNull(startCol), lte(startCol, now)),
    or(isNull(expiresCol), sql`${expiresCol} > ${now}`)
  );
}

async function getPublicOffersList(now: Date) {
  const offerRows = await db
    .select({
      id: offers.id,
      title: offers.title,
      description: offers.description,
      imageUrl: offers.imageUrl,
      oldPrice: offers.oldPrice,
      newPrice: offers.newPrice,
      currency: offers.currency,
      startAt: offers.startAt,
      expiresAt: offers.expiresAt,
      providerName: offers.providerName,
      advertisementId: offers.advertisementId,
      adSlug: advertisements.slug,
      adTitle: advertisements.title,
      advertiserName: advertisements.advertiserName,
      city: advertisements.city,
      contactPhone: advertisements.contactPhone,
      whatsapp: advertisements.whatsapp,
    })
    .from(offers)
    .leftJoin(advertisements, eq(offers.advertisementId, advertisements.id))
    .where(activeWindowCondition(offers.startAt, offers.expiresAt, offers.isActive, now))
    .orderBy(desc(offers.id));

  const linkedAdIds = new Set(
    offerRows.map((o) => o.advertisementId).filter((v): v is number => typeof v === 'number')
  );

  // Also automatically surface active ads published under the "العروض والخصومات" category
  const offerCategoryAds = await db
    .select({
      id: advertisements.id,
      title: advertisements.title,
      slug: advertisements.slug,
      description: advertisements.description,
      mainImage: advertisements.mainImage,
      oldPrice: advertisements.oldPrice,
      price: advertisements.price,
      currency: advertisements.currency,
      startAt: advertisements.startAt,
      expiresAt: advertisements.expiresAt,
      advertiserName: advertisements.advertiserName,
      city: advertisements.city,
      contactPhone: advertisements.contactPhone,
      whatsapp: advertisements.whatsapp,
    })
    .from(advertisements)
    .innerJoin(categories, eq(advertisements.categoryId, categories.id))
    .where(and(activeAdCondition(now), eq(categories.slug, 'العروض-والخصومات')))
    .orderBy(desc(advertisements.id));

  const mappedAdsAsOffers = offerCategoryAds
    .filter((ad) => !linkedAdIds.has(ad.id))
    .map((ad) => ({
      id: -ad.id,
      title: ad.title,
      description: ad.description,
      imageUrl: ad.mainImage,
      oldPrice: ad.oldPrice,
      newPrice: ad.price ?? '0',
      currency: ad.currency || 'ر.ي',
      startAt: ad.startAt,
      expiresAt: ad.expiresAt,
      providerName: ad.advertiserName,
      advertisementId: ad.id,
      adSlug: ad.slug,
      adTitle: ad.title,
      advertiserName: ad.advertiserName,
      city: ad.city,
      contactPhone: ad.contactPhone,
      whatsapp: ad.whatsapp,
    }));

  return [...offerRows, ...mappedAdsAsOffers];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function generateUniqueAdSlug(baseText: string, excludeId?: number): Promise<string> {
  const base = createArabicSlug(baseText);
  let candidate = base;
  let counter = 1;
  while (counter < 50) {
    const existing = await db
      .select({ id: advertisements.id })
      .from(advertisements)
      .where(
        excludeId
          ? and(eq(advertisements.slug, candidate), ne(advertisements.id, excludeId))
          : eq(advertisements.slug, candidate)
      )
      .limit(1);
    if (existing.length === 0) return candidate;
    counter++;
    candidate = `${base}-${counter}`;
  }
  return `${base}-${Date.now()}`;
}

async function generateUniqueCategorySlug(baseText: string, excludeId?: number): Promise<string> {
  const base = createArabicSlug(baseText);
  let candidate = base;
  let counter = 1;
  while (counter < 50) {
    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        excludeId
          ? and(eq(categories.slug, candidate), ne(categories.id, excludeId))
          : eq(categories.slug, candidate)
      )
      .limit(1);
    if (existing.length === 0) return candidate;
    counter++;
    candidate = `${base}-${counter}`;
  }
  return `${base}-${Date.now()}`;
}

export function registerRoutes(app: Express) {
  // Health endpoint (optional ?checkDb=1 tests connectivity without exposing secrets)
  app.get('/api/health', async (req, res) => {
    const dbConfigured = isDatabaseConfigured();
    if (req.query.checkDb === '1') {
      try {
        await db.execute(sql`SELECT 1`);
        return res.json({
          ok: true,
          dbConfigured,
          dbConnected: true,
          serverNow: new Date().toISOString(),
        });
      } catch (err: any) {
        console.error('Health DB check failed:', err?.message || err);
        return res.status(503).json({
          ok: false,
          dbConfigured,
          dbConnected: false,
          error: 'تعذر الاتصال بقاعدة البيانات حالياً',
          serverNow: new Date().toISOString(),
        });
      }
    }
    res.json({ ok: true, dbConfigured, serverNow: new Date().toISOString() });
  });

  // ==========================================
  // MEDIA SERVING (PERSISTENT IN POSTGRESQL + HTTP RANGE FOR VIDEO)
  // ==========================================
  app.get('/api/media/:file', async (req: Request, res: Response) => {
    try {
      const rawParam = String(req.params.file || '');
      const idMatch = rawParam.match(/^(\d+)(?:\.[a-z0-9]+)?$/i);
      if (!idMatch) {
        return res.status(404).json({ error: 'الملف غير موجود' });
      }
      const mediaId = Number(idMatch[1]);
      const rows = await db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.id, mediaId))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'الملف غير موجود' });
      }
      const file = rows[0];
      const buffer = Buffer.from(file.dataBase64, 'base64');
      const total = buffer.length;
      const mimeType = file.mimeType || 'image/webp';

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (mimeType === 'image/svg+xml') {
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      }

      const rangeHeader = req.headers.range;
      if (rangeHeader && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace(/bytes=/, '').split('-');
        const start = startStr ? parseInt(startStr, 10) : 0;
        const end = endStr ? parseInt(endStr, 10) : total - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= total ||
          start > end
        ) {
          res.setHeader('Content-Range', `bytes */${total}`);
          return res.status(416).end();
        }

        const chunk = buffer.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', chunk.length);
        return res.send(chunk);
      }

      res.setHeader('Content-Length', total);
      res.send(buffer);
    } catch (error) {
      console.error('Error serving media:', error);
      res.status(500).json({ error: 'تعذر تحميل الملف' });
    }
  });

  // Filesystem Media Streaming Route (Videos & Animated GIF/WebP with HTTP Range 206)
  app.get('/api/media/stream/:filename', async (req: Request, res: Response) => {
    try {
      const filename = String(req.params.filename || '');
      const match = filename.match(/^[a-z0-9-]+\.(mp4|webm|mov|ogv|gif|webp)$/i);
      if (!match) {
        return res.status(404).json({ error: 'الملف غير موجود' });
      }
      const ext = match[1].toLowerCase();
      const mediaDir = getMediaStorageDir();
      const resolvedPath = path.resolve(mediaDir, filename);
      if (!resolvedPath.startsWith(mediaDir + path.sep)) {
        return res.status(404).json({ error: 'الملف غير موجود' });
      }

      const stat = await fs.promises.stat(resolvedPath).catch(() => null);
      if (!stat || !stat.isFile()) {
        return res.status(404).json({ error: 'الملف غير موجود' });
      }

      const total = stat.size;
      const mimeType = STREAM_MIME_BY_EXT[ext] || 'application/octet-stream';

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      const rangeHeader = req.headers.range;
      if (rangeHeader && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace(/bytes=/, '').split('-');
        const start = startStr ? parseInt(startStr, 10) : 0;
        const end = endStr ? parseInt(endStr, 10) : total - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= total ||
          start > end
        ) {
          res.setHeader('Content-Range', `bytes */${total}`);
          return res.status(416).end();
        }

        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', end - start + 1);
        const stream = fs.createReadStream(resolvedPath, { start, end });
        stream.on('error', () => {
          if (!res.headersSent) res.status(500).end();
        });
        return stream.pipe(res);
      }

      res.setHeader('Content-Length', total);
      const stream = fs.createReadStream(resolvedPath);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
      return stream.pipe(res);
    } catch (error) {
      console.error('Error streaming media:', error);
      res.status(500).json({ error: 'تعذر تحميل الملف' });
    }
  });

  // ==========================================
  // DYNAMIC PWA MANIFEST (SYNCED WITH ADMIN APP ICON)
  // ==========================================
  app.get('/manifest.webmanifest', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const settingsMap = await getSettingsMap();
      const customAppIcon = (settingsMap.app_icon_url || '').trim();
      const siteName = (settingsMap.site_name || 'منصة دليل | DALEEL').trim();
      const shortName = siteName.split('|')[0]?.trim() || 'دليل';
      const siteDesc = (
        settingsMap.site_description ||
        'منصة دليل الشاملة للإعلانات والوظائف والعقارات والخدمات والمتاجر والمنتجات'
      ).trim();

      const icons = customAppIcon
        ? [
            {
              src: customAppIcon,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: customAppIcon,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ]
        : [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ];

      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        id: '/',
        name: siteName,
        short_name: shortName,
        description: siteDesc,
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        theme_color: '#ffffff',
        background_color: '#f8fafc',
        icons,
      });
    } catch (error) {
      console.error('Dynamic manifest error:', error);
      res.status(500).json({ error: 'تعذر تحميل ملف التطبيق' });
    }
  });

  // ==========================================
  // SEO: SITEMAP.XML & ROBOTS.TXT
  // ==========================================
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\n\nSitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const baseUrl = (
        process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`
      ).replace(/\/$/, '');
      const now = new Date();

      const [activeCats, publishedPages, activeAds] = await Promise.all([
        db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true)),
        db.select({ slug: pages.slug, updatedAt: pages.updatedAt }).from(pages).where(eq(pages.isPublished, true)),
        db
          .select({ slug: advertisements.slug, updatedAt: advertisements.updatedAt })
          .from(advertisements)
          .where(activeAdCondition(now)),
      ]);

      const urls: Array<{ loc: string; lastmod?: string; priority: string }> = [
        { loc: `${baseUrl}/`, priority: '1.0' },
        { loc: `${baseUrl}/ads`, priority: '0.9' },
        { loc: `${baseUrl}/offers`, priority: '0.9' },
        { loc: `${baseUrl}/advertise`, priority: '0.8' },
        { loc: `${baseUrl}/contact`, priority: '0.7' },
        { loc: `${baseUrl}/about`, priority: '0.7' },
      ];

      for (const c of activeCats) {
        urls.push({
          loc: `${baseUrl}/category/${encodeURIComponent(c.slug)}`,
          priority: '0.8',
        });
      }
      for (const p of publishedPages) {
        if (p.slug !== 'about') {
          urls.push({
            loc: `${baseUrl}/page/${encodeURIComponent(p.slug)}`,
            lastmod: p.updatedAt?.toISOString(),
            priority: '0.6',
          });
        }
      }
      for (const ad of activeAds) {
        urls.push({
          loc: `${baseUrl}/ad/${encodeURIComponent(ad.slug)}`,
          lastmod: ad.updatedAt?.toISOString(),
          priority: '0.8',
        });
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${
              u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : ''
            }\n    <priority>${u.priority}</priority>\n  </url>`
        )
        .join('\n')}\n</urlset>`;

      res.type('application/xml').send(xml);
    } catch (error) {
      console.error('Sitemap generation error:', error);
      res.status(500).type('text/plain').send('Error generating sitemap');
    }
  });

  // ==========================================
  // PUBLIC API ROUTES
  // ==========================================
  app.get('/api/public/bootstrap', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const now = new Date();

      const [settingsMap, cats, activeBanners, socials, cmsPages, mascotBundle] = await Promise.all([
        getSettingsMap(),
        db
          .select()
          .from(categories)
          .where(eq(categories.isActive, true))
          .orderBy(asc(categories.sortOrder), asc(categories.id)),
        db
          .select()
          .from(banners)
          .where(activeWindowCondition(banners.startAt, banners.expiresAt, banners.isActive, now))
          .orderBy(asc(banners.sortOrder), desc(banners.id)),
        db
          .select()
          .from(socialLinks)
          .where(eq(socialLinks.isActive, true))
          .orderBy(asc(socialLinks.sortOrder)),
        db
          .select({ id: pages.id, title: pages.title, slug: pages.slug })
          .from(pages)
          .where(eq(pages.isPublished, true))
          .orderBy(asc(pages.id)),
        getPublishedMascotBundle(),
      ]);

      // Active ad counts per category
      const catCounts = await db
        .select({
          categoryId: advertisements.categoryId,
          count: count(),
        })
        .from(advertisements)
        .where(activeAdCondition(now))
        .groupBy(advertisements.categoryId);

      const countMap = new Map<number, number>();
      for (const row of catCounts) {
        countMap.set(row.categoryId, Number(row.count));
      }

      const categoriesWithCount = cats.map((c) => ({
        ...c,
        activeCount: countMap.get(c.id) ?? 0,
      }));

      const publicSettings = { ...settingsMap };
      delete publicSettings.ai_assistant_system_prompt;
      delete publicSettings.ai_assistant_strict_mode;

      res.json({
        serverNow: now.toISOString(),
        settings: publicSettings,
        cities: safeJsonParse<string[]>(settingsMap.cities_list, DEFAULT_CITIES),
        homeSections: mergeHomeSectionsWithDefaults(
          safeJsonParse(settingsMap.home_sections, DEFAULT_HOME_SECTIONS)
        ),
        whatsNewConfig: safeJsonParse(settingsMap.whats_new_config, DEFAULT_WHATS_NEW_CONFIG),
        uiDisplayConfig: safeJsonParse(settingsMap.ui_display_config, DEFAULT_UI_DISPLAY_CONFIG),
        heroBackground: resolveHeroBackgroundConfig(settingsMap),
        aiAssistant: {
          enabled: settingsMap.ai_assistant_enabled !== 'false',
          name: settingsMap.ai_assistant_name?.trim() || 'دليل',
          welcomeMessage: settingsMap.ai_assistant_welcome?.trim() || DEFAULT_AI_WELCOME,
          suggestedQuestions: safeJsonParse<string[]>(
            settingsMap.ai_assistant_suggested_questions,
            DEFAULT_AI_SUGGESTED_QUESTIONS
          ),
        },
        mascot: mascotBundle,
        categories: categoriesWithCount,
        banners: activeBanners,
        socialLinks: socials,
        pages: cmsPages,
      });
    } catch (error) {
      console.error('Public bootstrap error:', error);
      res.status(500).json({ error: 'تعذر تحميل بيانات المنصة حالياً' });
    }
  });

  // Public Daleel AI Assistant Chat (grounded strictly in platform DB & Admin training)
  app.post('/api/public/assistant/chat', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkAssistantRateLimit(clientIp)) {
        return res.status(429).json({
          error: 'تم إرسال عدد كبير من الاستفسارات خلال فترة قصيرة، يرجى الانتظار قليلاً ثم المحاولة.',
        });
      }

      const parsed = publicAssistantChatSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات الاستفسار غير صالحة',
        });
      }

      const result = await runDaleelAssistant({
        message: parsed.data.message,
        history: parsed.data.history,
        context: parsed.data.context,
        allowWhenDisabled: false,
      });

      res.json({
        reply: result.reply,
        recommendedAds: result.recommendedAds,
        followUpSuggestions: result.followUpSuggestions,
      });
    } catch (error: any) {
      if (error instanceof AssistantApiError) {
        return res.status(error.status).json({ error: error.message });
      }
      console.error('Public assistant chat error:', error);
      res.status(500).json({ error: 'تعذر الرد من المساعد دليل حالياً' });
    }
  });

  app.get('/api/public/home', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const now = new Date();
      const settingsMap = await getSettingsMap();
      const whatsNewCfg = safeJsonParse(settingsMap.whats_new_config, DEFAULT_WHATS_NEW_CONFIG);
      const mergedSections = mergeHomeSectionsWithDefaults(
        safeJsonParse(settingsMap.home_sections, DEFAULT_HOME_SECTIONS)
      );
      const getSectionLimit = (sectionKey: string, fallbackLimit: number) => {
        const found = mergedSections.find((s) => s.key === sectionKey);
        const val = Number(found?.limit);
        return !Number.isNaN(val) && val > 0 ? Math.min(val, 24) : fallbackLimit;
      };

      const activeWhere = activeAdCondition(now);

      const baseSelect = {
        id: advertisements.id,
        title: advertisements.title,
        slug: advertisements.slug,
        description: advertisements.description,
        advertisementType: advertisements.advertisementType,
        categoryId: advertisements.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        mainImage: advertisements.mainImage,
        price: advertisements.price,
        oldPrice: advertisements.oldPrice,
        currency: advertisements.currency,
        city: advertisements.city,
        location: advertisements.location,
        advertiserName: advertisements.advertiserName,
        contactPhone: advertisements.contactPhone,
        whatsapp: advertisements.whatsapp,
        externalUrl: advertisements.externalUrl,
        customFields: advertisements.customFields,
        isFeatured: advertisements.isFeatured,
        status: advertisements.status,
        startAt: advertisements.startAt,
        expiresAt: advertisements.expiresAt,
        viewCount: advertisements.viewCount,
        createdAt: advertisements.createdAt,
      };

      const whatsNewTypes =
        Array.isArray(whatsNewCfg.types) && whatsNewCfg.types.length > 0
          ? whatsNewCfg.types
          : ['job', 'product', 'store', 'real_estate', 'service', 'general'];
      const whatsNewLimit = Math.min(
        Math.max(Number(whatsNewCfg.limit) || getSectionLimit('whats_new', 6), 1),
        24
      );
      const featuredLimit = getSectionLimit('featured', 6);
      const jobsLimit = getSectionLimit('jobs', 4);
      const realEstateVehiclesLimit = getSectionLimit('real_estate_vehicles', 6);
      const storesLimit = getSectionLimit('stores', 4);
      const productsServicesLimit = getSectionLimit('products_services', 6);
      const offersLimit = getSectionLimit('offers', 6);

      const [
        featuredAds,
        latestAds,
        jobsAds,
        realEstateVehiclesAds,
        storesAds,
        productsServicesAds,
        activeOffers,
        statsRows,
        categoriesCountRow,
        aboutPageRows,
      ] = await Promise.all([
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(and(activeWhere, eq(advertisements.isFeatured, true)))
          .orderBy(asc(advertisements.sortOrder), desc(advertisements.createdAt))
          .limit(featuredLimit),
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(and(activeWhere, inArray(advertisements.advertisementType, whatsNewTypes)))
          .orderBy(
            whatsNewCfg.sortBy === 'most_viewed'
              ? desc(advertisements.viewCount)
              : whatsNewCfg.sortBy === 'featured_first'
              ? desc(advertisements.isFeatured)
              : desc(advertisements.createdAt)
          )
          .limit(whatsNewLimit),
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(and(activeWhere, eq(advertisements.advertisementType, 'job')))
          .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
          .limit(jobsLimit),
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(
            and(
              activeWhere,
              or(
                eq(advertisements.advertisementType, 'real_estate'),
                inArray(categories.slug, ['العقارات', 'السيارات-والمركبات'])
              )
            )
          )
          .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
          .limit(realEstateVehiclesLimit),
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(and(activeWhere, eq(advertisements.advertisementType, 'store')))
          .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
          .limit(storesLimit),
        db
          .select(baseSelect)
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(and(activeWhere, inArray(advertisements.advertisementType, ['product', 'service'])))
          .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
          .limit(productsServicesLimit),
        getPublicOffersList(now).then((list) => list.slice(0, offersLimit)),
        db
          .select({
            activeCount: count(),
            totalViews: sql<number>`COALESCE(SUM(${advertisements.viewCount}), 0)`,
          })
          .from(advertisements)
          .where(activeWhere),
        db
          .select({ count: count() })
          .from(categories)
          .where(eq(categories.isActive, true)),
        db
          .select({
            title: pages.title,
            content: pages.content,
            featuredImage: pages.featuredImage,
            extraData: pages.extraData,
          })
          .from(pages)
          .where(and(eq(pages.slug, 'about'), eq(pages.isPublished, true)))
          .limit(1),
      ]);

      const [storesCountRow] = await db
        .select({ count: count() })
        .from(advertisements)
        .where(and(activeWhere, eq(advertisements.advertisementType, 'store')));

      res.json({
        serverNow: now.toISOString(),
        featuredAds,
        latestAds,
        jobsAds,
        realEstateVehiclesAds,
        storesAds,
        productsServicesAds,
        offers: activeOffers,
        aboutPage: aboutPageRows[0] ?? null,
        stats: {
          activeAds: Number(statsRows[0]?.activeCount ?? 0),
          totalViews: Number(statsRows[0]?.totalViews ?? 0),
          activeCategories: Number(categoriesCountRow[0]?.count ?? 0),
          activeStores: Number(storesCountRow?.count ?? 0),
        },
      });
    } catch (error) {
      console.error('Public home error:', error);
      res.status(500).json({ error: 'تعذر تحميل الصفحة الرئيسية' });
    }
  });

  app.get('/api/public/ads', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const now = new Date();

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const typeParam = typeof req.query.type === 'string' ? req.query.type.trim() : '';
      const cityParam = typeof req.query.city === 'string' ? req.query.city.trim() : '';
      const currencyParam = typeof req.query.currency === 'string' ? req.query.currency.trim() : '';
      const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
      const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
      const featuredOnly = req.query.featured === '1' || req.query.featured === 'true';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured_newest';
      const page = Math.max(Number(req.query.page) || 1, 1);
      const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 48);
      const offset = (page - 1) * limit;

      const conditions: any[] = [activeAdCondition(now)];

      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(advertisements.title, pattern),
            ilike(advertisements.description, pattern),
            ilike(advertisements.city, pattern),
            ilike(advertisements.advertiserName, pattern)
          )
        );
      }

      if (categoryParam) {
        const numericCat = Number(categoryParam);
        if (!Number.isNaN(numericCat) && numericCat > 0) {
          conditions.push(eq(advertisements.categoryId, numericCat));
        } else {
          const decodedSlug = decodeURIComponent(categoryParam);
          conditions.push(eq(categories.slug, decodedSlug));
        }
      }

      if (typeParam) {
        conditions.push(eq(advertisements.advertisementType, typeParam));
      }

      if (cityParam) {
        conditions.push(eq(advertisements.city, cityParam));
      }

      if (currencyParam) {
        conditions.push(eq(advertisements.currency, currencyParam));
      }

      if (featuredOnly) {
        conditions.push(eq(advertisements.isFeatured, true));
      }

      if (minPrice !== null && !Number.isNaN(minPrice)) {
        conditions.push(sql`${advertisements.price} >= ${minPrice}`);
      }

      if (maxPrice !== null && !Number.isNaN(maxPrice)) {
        conditions.push(sql`${advertisements.price} <= ${maxPrice}`);
      }

      const whereClause = and(...conditions);

      let orderByClauses: any[] = [
        desc(advertisements.isFeatured),
        asc(advertisements.sortOrder),
        desc(advertisements.createdAt),
      ];
      if (sort === 'newest') {
        orderByClauses = [desc(advertisements.createdAt)];
      } else if (sort === 'oldest') {
        orderByClauses = [asc(advertisements.createdAt)];
      } else if (sort === 'price_asc') {
        orderByClauses = [sql`${advertisements.price} ASC NULLS LAST`, desc(advertisements.createdAt)];
      } else if (sort === 'price_desc') {
        orderByClauses = [sql`${advertisements.price} DESC NULLS LAST`, desc(advertisements.createdAt)];
      } else if (sort === 'most_viewed') {
        orderByClauses = [desc(advertisements.viewCount), desc(advertisements.createdAt)];
      }

      const [totalResult, items] = await Promise.all([
        db
          .select({ value: count() })
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(whereClause),
        db
          .select({
            id: advertisements.id,
            title: advertisements.title,
            slug: advertisements.slug,
            description: advertisements.description,
            advertisementType: advertisements.advertisementType,
            categoryId: advertisements.categoryId,
            categoryName: categories.name,
            categorySlug: categories.slug,
            mainImage: advertisements.mainImage,
            price: advertisements.price,
            oldPrice: advertisements.oldPrice,
            currency: advertisements.currency,
            city: advertisements.city,
            location: advertisements.location,
            advertiserName: advertisements.advertiserName,
            contactPhone: advertisements.contactPhone,
            whatsapp: advertisements.whatsapp,
            externalUrl: advertisements.externalUrl,
            customFields: advertisements.customFields,
            isFeatured: advertisements.isFeatured,
            status: advertisements.status,
            startAt: advertisements.startAt,
            expiresAt: advertisements.expiresAt,
            viewCount: advertisements.viewCount,
            createdAt: advertisements.createdAt,
          })
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(whereClause)
          .orderBy(...orderByClauses)
          .limit(limit)
          .offset(offset),
      ]);

      const total = Number(totalResult[0]?.value ?? 0);
      res.json({
        serverNow: now.toISOString(),
        items,
        total,
        page,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      });
    } catch (error) {
      console.error('Public ads query error:', error);
      res.status(500).json({ error: 'تعذر جلب الإعلانات' });
    }
  });

  app.get('/api/public/ads/:slug', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const now = new Date();
      const slug = decodeURIComponent(String(req.params.slug || ''));
      const isPreview = req.query.preview === '1';

      let isAdminPreview = false;
      if (isPreview) {
        if (typeof req.customAdminId === 'number') {
          const admin = await findActiveAdminById(req.customAdminId);
          if (admin) isAdminPreview = true;
        } else if (req.user) {
          const admin = await findActiveAdmin(req.user.uid, req.user.email);
          if (admin) isAdminPreview = true;
        }
      }

      const rows = await db
        .select({
          id: advertisements.id,
          title: advertisements.title,
          slug: advertisements.slug,
          description: advertisements.description,
          advertisementType: advertisements.advertisementType,
          categoryId: advertisements.categoryId,
          categoryName: categories.name,
          categorySlug: categories.slug,
          mainImage: advertisements.mainImage,
          price: advertisements.price,
          oldPrice: advertisements.oldPrice,
          currency: advertisements.currency,
          city: advertisements.city,
          location: advertisements.location,
          advertiserName: advertisements.advertiserName,
          contactPhone: advertisements.contactPhone,
          whatsapp: advertisements.whatsapp,
          externalUrl: advertisements.externalUrl,
          customFields: advertisements.customFields,
          isFeatured: advertisements.isFeatured,
          status: advertisements.status,
          startAt: advertisements.startAt,
          expiresAt: advertisements.expiresAt,
          viewCount: advertisements.viewCount,
          createdAt: advertisements.createdAt,
          updatedAt: advertisements.updatedAt,
        })
        .from(advertisements)
        .innerJoin(categories, eq(advertisements.categoryId, categories.id))
        .where(
          isAdminPreview
            ? eq(advertisements.slug, slug)
            : and(eq(advertisements.slug, slug), activeAdCondition(now))
        )
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'الإعلان غير موجود أو انتهت صلاحيته' });
      }

      const ad = rows[0];

      // Record view only for non-preview public views
      if (!isAdminPreview) {
        await Promise.all([
          db
            .update(advertisements)
            .set({ viewCount: sql`${advertisements.viewCount} + 1` })
            .where(eq(advertisements.id, ad.id)),
          db.insert(advertisementViews).values({ advertisementId: ad.id }),
        ]);
        ad.viewCount += 1;
      }

      const [gallery, linkedOffers, similarAds] = await Promise.all([
        db
          .select()
          .from(advertisementImages)
          .where(eq(advertisementImages.advertisementId, ad.id))
          .orderBy(asc(advertisementImages.sortOrder)),
        db
          .select()
          .from(offers)
          .where(
            and(
              eq(offers.advertisementId, ad.id),
              activeWindowCondition(offers.startAt, offers.expiresAt, offers.isActive, now)
            )
          ),
        db
          .select({
            id: advertisements.id,
            title: advertisements.title,
            slug: advertisements.slug,
            advertisementType: advertisements.advertisementType,
            categoryId: advertisements.categoryId,
            categoryName: categories.name,
            categorySlug: categories.slug,
            mainImage: advertisements.mainImage,
            price: advertisements.price,
            oldPrice: advertisements.oldPrice,
            currency: advertisements.currency,
            city: advertisements.city,
            isFeatured: advertisements.isFeatured,
            expiresAt: advertisements.expiresAt,
            viewCount: advertisements.viewCount,
            createdAt: advertisements.createdAt,
          })
          .from(advertisements)
          .innerJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(
            and(
              activeAdCondition(now),
              eq(advertisements.categoryId, ad.categoryId),
              ne(advertisements.id, ad.id)
            )
          )
          .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
          .limit(4),
      ]);

      res.json({
        serverNow: now.toISOString(),
        ad,
        images: gallery,
        offers: linkedOffers,
        similarAds,
        isPreview: isAdminPreview,
      });
    } catch (error) {
      console.error('Public ad detail error:', error);
      res.status(500).json({ error: 'تعذر تحميل تفاصيل الإعلان' });
    }
  });

  app.get('/api/public/offers', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements();
      const now = new Date();
      const items = await getPublicOffersList(now);

      res.json({ serverNow: now.toISOString(), items });
    } catch (error) {
      console.error('Public offers error:', error);
      res.status(500).json({ error: 'تعذر تحميل العروض' });
    }
  });

  app.get('/api/public/notifications', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const items = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.isActive, true),
            inArray(notifications.recipientType, ['customer', 'all'])
          )
        )
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(30);

      res.json({
        serverNow: new Date().toISOString(),
        items,
      });
    } catch (error) {
      console.error('Public notifications error:', error);
      res.status(500).json({ error: 'تعذر تحميل الإشعارات' });
    }
  });

  app.get('/api/public/pages/:slug', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const slug = decodeURIComponent(String(req.params.slug || ''));
      const rows = await db
        .select()
        .from(pages)
        .where(and(eq(pages.slug, slug), eq(pages.isPublished, true)))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'الصفحة غير موجودة' });
      }
      res.json({ page: rows[0] });
    } catch (error) {
      console.error('Public page error:', error);
      res.status(500).json({ error: 'تعذر تحميل محتوى الصفحة' });
    }
  });

  app.post(
    '/api/public/ad-requests/upload-image',
    upload.single('image'),
    async (req: Request, res: Response) => {
      try {
        const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
        if (!checkPublicUploadRateLimit(clientIp)) {
          return res.status(429).json({
            error: 'تم تجاوز الحد المسموح لرفع الصور، يرجى المحاولة لاحقاً.',
          });
        }
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: 'يرجى اختيار ملف صورة للرفع' });
        }
        if (req.file.buffer.length > 5 * 1024 * 1024) {
          return res.status(400).json({ error: 'حجم الصورة يجب أن لا يتجاوز 5 ميجابايت' });
        }

        const metadata = await sharp(req.file.buffer).metadata().catch(() => null);
        if (
          !metadata ||
          !metadata.format ||
          !['jpeg', 'png', 'webp'].includes(metadata.format)
        ) {
          return res.status(400).json({
            error: 'نوع الصورة غير مدعوم. يُسمح فقط بـ JPG وPNG وWebP.',
          });
        }

        const optimizedBuffer = await sharp(req.file.buffer)
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();

        const [stored] = await db
          .insert(mediaFiles)
          .values({
            filename: `req-${Date.now()}.webp`,
            mimeType: 'image/webp',
            dataBase64: optimizedBuffer.toString('base64'),
            sizeBytes: optimizedBuffer.length,
          })
          .returning({ id: mediaFiles.id });

        res.status(201).json({ url: `/api/media/${stored.id}.webp` });
      } catch (error) {
        console.error('Public ad request upload error:', error);
        res.status(500).json({ error: 'تعذر رفع الصورة حالياً' });
      }
    }
  );

  app.post('/api/public/ad-requests', async (req: Request, res: Response) => {
    try {
      const parsed = adRequestInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات الطلب غير مكتملة',
        });
      }

      const [created] = await db
        .insert(advertisementRequests)
        .values({
          customerName: parsed.data.customerName,
          phone: parsed.data.phone,
          whatsapp: parsed.data.whatsapp || null,
          email: parsed.data.email || null,
          city: parsed.data.city || null,
          advertisementType: parsed.data.advertisementType,
          categoryName: parsed.data.categoryName || null,
          packageName: parsed.data.packageName || null,
          durationDays:
            parsed.data.durationDays !== '' && parsed.data.durationDays != null
              ? Number(parsed.data.durationDays)
              : null,
          isFeatured: Boolean(parsed.data.isFeatured),
          imageUrl: parsed.data.imageUrl || null,
          requestDescription: parsed.data.requestDescription,
          preferredContact: parsed.data.preferredContact,
          status: 'new',
        })
        .returning({ id: advertisementRequests.id, createdAt: advertisementRequests.createdAt });

      const settingsMap = await getSettingsMap();
      await createPlatformNotification({
        recipientType: 'admin',
        notificationType: 'request_new',
        title: `طلب نشر إعلان جديد (#${created.id})`,
        body: `${parsed.data.customerName} طلب نشر إعلان (${parsed.data.advertisementType}${
          parsed.data.packageName ? ` - ${parsed.data.packageName}` : ''
        }): ${parsed.data.requestDescription.slice(0, 120)}`,
        linkUrl: '/admin',
        playSound: settingsMap.notifications_admin_sound !== 'false',
      });

      res.status(201).json({
        message: 'تم استلام طلب نشر إعلانك بنجاح. سيقوم فريق منصة دليل بمراجعته والتواصل معك قريباً.',
        requestNumber: created.id,
      });
    } catch (error) {
      console.error('Create ad request error:', error);
      res.status(500).json({ error: 'تعذر إرسال الطلب حالياً، يرجى المحاولة مرة أخرى' });
    }
  });

  app.get('/api/public/ad-requests/track', async (req: Request, res: Response) => {
    try {
      const requestId = Number(req.query.requestId);
      const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';
      const inputDigits = normalizePhoneDigits(rawPhone);

      if (Number.isNaN(requestId) || requestId <= 0 || inputDigits.length < 6) {
        return res.status(400).json({
          error: 'يرجى إدخال رقم الطلب المرجعي ورقم الهاتف المرتبط بالطلب',
        });
      }

      const [row] = await db
        .select()
        .from(advertisementRequests)
        .where(eq(advertisementRequests.id, requestId))
        .limit(1);

      if (!row) {
        return res.status(404).json({ error: 'لم يتم العثور على طلب بهذه البيانات' });
      }

      const storedPhoneDigits = normalizePhoneDigits(row.phone);
      const storedWaDigits = normalizePhoneDigits(row.whatsapp);
      const tailLen = Math.min(8, inputDigits.length);
      const inputTail = inputDigits.slice(-tailLen);

      const matchesPhone =
        storedPhoneDigits.length >= 6 &&
        (storedPhoneDigits === inputDigits || storedPhoneDigits.endsWith(inputTail));
      const matchesWa =
        storedWaDigits.length >= 6 &&
        (storedWaDigits === inputDigits || storedWaDigits.endsWith(inputTail));

      if (!matchesPhone && !matchesWa) {
        return res.status(404).json({ error: 'لم يتم العثور على طلب بهذه البيانات' });
      }

      let convertedAdSlug: string | null = null;
      if (row.convertedAdId) {
        const [adRow] = await db
          .select({ slug: advertisements.slug, status: advertisements.status })
          .from(advertisements)
          .where(eq(advertisements.id, row.convertedAdId))
          .limit(1);
        if (adRow && adRow.status === 'active') {
          convertedAdSlug = adRow.slug;
        }
      }

      res.json({
        request: {
          id: row.id,
          customerName: row.customerName,
          advertisementType: row.advertisementType,
          categoryName: row.categoryName,
          packageName: row.packageName,
          durationDays: row.durationDays,
          isFeatured: row.isFeatured,
          status: row.status,
          adminNotes: row.adminNotes,
          convertedAdSlug,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        },
      });
    } catch (error) {
      console.error('Track ad request error:', error);
      res.status(500).json({ error: 'تعذر الاستعلام عن حالة الطلب حالياً' });
    }
  });

  app.post('/api/public/contact', async (req: Request, res: Response) => {
    try {
      const parsed = contactMessageInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'يرجى التحقق من الحقول المدخلة',
        });
      }

      await db.insert(contactMessages).values({
        name: parsed.data.name,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        subject: parsed.data.subject,
        message: parsed.data.message,
      });

      const settingsMap = await getSettingsMap();
      await createPlatformNotification({
        recipientType: 'admin',
        notificationType: 'message_new',
        title: `رسالة تواصل جديدة: ${parsed.data.subject}`,
        body: `من ${parsed.data.name}: ${parsed.data.message.slice(0, 140)}`,
        linkUrl: '/admin',
        playSound: settingsMap.notifications_admin_sound !== 'false',
      });

      res.status(201).json({
        message: 'تم إرسال رسالتك إلى إدارة المنصة بنجاح، شكراً لتواصلك معنا.',
      });
    } catch (error) {
      console.error('Contact message error:', error);
      res.status(500).json({ error: 'تعذر إرسال الرسالة حالياً' });
    }
  });

  // ==========================================
  // ADMIN AUTH & BOOTSTRAP
  // ==========================================
  app.get('/api/admin/auth-status', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const [{ value: adminCount }] = await db.select({ value: count() }).from(administrators);
      const envAuthEnabled = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
      res.json({
        hasAdmins: adminCount > 0 || envAuthEnabled,
      });
    } catch (error) {
      console.error('Auth status check error:', error);
      res.status(500).json({ error: 'تعذر التحقق من حالة الإدارة' });
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const ip = req.ip || 'unknown';
      if (!checkLoginRateLimit(ip)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد الأقصى لمحاولات تسجيل الدخول. يرجى المحاولة بعد 15 دقيقة.',
        });
      }

      const parsed = adminLoginInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'يرجى إدخال البريد الإلكتروني وكلمة المرور',
        });
      }

      const email = parsed.data.email.trim().toLowerCase();
      const password = parsed.data.password;

      const rows = await db
        .select()
        .from(administrators)
        .where(sql`LOWER(${administrators.email}) = ${email}`)
        .limit(1);

      let matchedAdmin: {
        id: number;
        firebaseUid: string | null;
        fullName: string;
        email: string;
        role: string;
        isActive: boolean;
      } | null = null;

      if (rows.length > 0) {
        const row = rows[0];
        if (!row.isActive) {
          return res.status(403).json({ error: 'هذا الحساب الإداري معطل حالياً' });
        }

        const hashValid = row.passwordHash ? verifyPasswordScrypt(password, row.passwordHash) : false;
        const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const envPass = process.env.ADMIN_PASSWORD || '';
        const envValid =
          Boolean(envEmail && envPass) &&
          envEmail === email &&
          timingSafeStringEqual(password, envPass);

        if (hashValid || envValid) {
          matchedAdmin = {
            id: row.id,
            firebaseUid: row.firebaseUid,
            fullName: row.fullName,
            email: row.email,
            role: row.role,
            isActive: row.isActive,
          };
        }
      } else {
        const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const envPass = process.env.ADMIN_PASSWORD || '';
        if (envEmail && envPass && envEmail === email && timingSafeStringEqual(password, envPass)) {
          const [created] = await db
            .insert(administrators)
            .values({
              fullName: 'مدير المنصة',
              email,
              passwordHash: hashPasswordScrypt(password),
              role: 'super_admin',
              isActive: true,
            })
            .returning({
              id: administrators.id,
              firebaseUid: administrators.firebaseUid,
              fullName: administrators.fullName,
              email: administrators.email,
              role: administrators.role,
              isActive: administrators.isActive,
            });
          matchedAdmin = created;
        }
      }

      if (!matchedAdmin) {
        return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      }

      const token = createCustomAdminToken(matchedAdmin.id, matchedAdmin.email);
      await logAudit(matchedAdmin.email, 'password_login', 'administrator', matchedAdmin.id);

      return res.json({
        authorized: true,
        token,
        admin: matchedAdmin,
      });
    } catch (error) {
      console.error('Admin password login error:', error);
      res.status(500).json({ error: 'تعذر إتمام تسجيل الدخول حالياً' });
    }
  });

  app.post('/api/admin/setup-admin', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      if (process.env.ADMIN_PASSWORD) {
        return res.status(403).json({ error: 'تم تكوين بيانات الإدارة مسبقاً' });
      }

      const parsed = adminPasswordSetupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات التفعيل غير صالحة',
        });
      }

      const email = parsed.data.email.trim().toLowerCase();
      const fullName = parsed.data.fullName || 'مدير المنصة';
      const passwordHash = hashPasswordScrypt(parsed.data.password);

      const result = await db.transaction(async (tx) => {
        const [{ value: existingCount }] = await tx.select({ value: count() }).from(administrators);
        if (existingCount > 0) {
          return { alreadyExists: true as const };
        }
        const [created] = await tx
          .insert(administrators)
          .values({
            fullName,
            email,
            passwordHash,
            role: 'super_admin',
            isActive: true,
          })
          .returning({
            id: administrators.id,
            firebaseUid: administrators.firebaseUid,
            fullName: administrators.fullName,
            email: administrators.email,
            role: administrators.role,
            isActive: administrators.isActive,
          });
        return { alreadyExists: false as const, admin: created };
      });

      if (result.alreadyExists) {
        return res.status(403).json({ error: 'تم إعداد حساب المدير مسبقاً' });
      }

      const token = createCustomAdminToken(result.admin.id, result.admin.email);
      await logAudit(email, 'setup_initial_password_admin', 'administrator', result.admin.id);

      return res.status(201).json({
        authorized: true,
        token,
        admin: result.admin,
      });
    } catch (error) {
      console.error('Admin setup error:', error);
      res.status(500).json({ error: 'تعذر إعداد حساب الإدارة' });
    }
  });

  app.post('/api/admin/change-password', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = adminChangePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'كلمة المرور الجديدة غير صالحة',
        });
      }

      const [row] = await db
        .select()
        .from(administrators)
        .where(eq(administrators.id, req.adminUser!.id))
        .limit(1);

      if (!row) {
        return res.status(404).json({ error: 'حساب المدير غير موجود' });
      }

      if (row.passwordHash) {
        const current = parsed.data.currentPassword || '';
        if (!verifyPasswordScrypt(current, row.passwordHash)) {
          return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
        }
      }

      const newHash = hashPasswordScrypt(parsed.data.newPassword);
      await db
        .update(administrators)
        .set({ passwordHash: newHash, updatedAt: new Date() })
        .where(eq(administrators.id, row.id));

      await logAudit(row.email, 'change_password', 'administrator', row.id);
      res.json({ message: 'تم تحديث كلمة المرور بنجاح' });
    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({ error: 'تعذر تحديث كلمة المرور' });
    }
  });

  app.get('/api/admin/session', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      if (typeof req.customAdminId === 'number') {
        const customAdmin = await findActiveAdminById(req.customAdminId);
        if (customAdmin) {
          return res.json({ authorized: true, admin: customAdmin });
        }
        return res.status(401).json({ authorized: false, canClaimInitialAdmin: false });
      }

      const email = (req.user?.email || '').trim().toLowerCase();
      const admin = await findActiveAdmin(req.user!.uid, email);

      if (admin) {
        return res.json({ authorized: true, admin });
      }

      const [{ value: adminCount }] = await db.select({ value: count() }).from(administrators);
      const envInitialEmail = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();

      if (adminCount === 0) {
        if (envInitialEmail && envInitialEmail === email) {
          const [created] = await db
            .insert(administrators)
            .values({
              firebaseUid: req.user!.uid,
              fullName: req.user!.name || email.split('@')[0] || 'المدير العام',
              email,
              role: 'super_admin',
              isActive: true,
            })
            .returning({
              id: administrators.id,
              firebaseUid: administrators.firebaseUid,
              fullName: administrators.fullName,
              email: administrators.email,
              role: administrators.role,
              isActive: administrators.isActive,
            });
          await logAudit(email, 'bootstrap_admin', 'administrator', created.id);
          return res.json({ authorized: true, admin: created });
        }

        if (!envInitialEmail) {
          return res.json({
            authorized: false,
            canClaimInitialAdmin: true,
            email,
            name: req.user?.name || '',
          });
        }
      }

      return res.json({
        authorized: false,
        canClaimInitialAdmin: false,
        email,
      });
    } catch (error) {
      console.error('Admin session check error:', error);
      res.status(500).json({ error: 'تعذر التحقق من جلسة الإدارة' });
    }
  });

  app.post('/api/admin/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user) {
        return res.status(400).json({ error: 'يتطلب التفعيل تسجيل الدخول بحساب Google' });
      }
      const email = (req.user?.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'البريد الإلكتروني غير متوفر في حساب المصادقة' });
      }

      const envInitialEmail = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
      if (envInitialEmail && envInitialEmail !== email) {
        return res.status(403).json({ error: 'هذا البريد غير مخول لإنشاء الحساب الإداري الأول' });
      }

      const result = await db.transaction(async (tx) => {
        const [{ value: existingCount }] = await tx.select({ value: count() }).from(administrators);
        if (existingCount > 0) {
          return { alreadyClaimed: true as const };
        }
        const fullName =
          typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2
            ? req.body.fullName.trim()
            : req.user?.name || 'مدير منصة دليل';
        const [created] = await tx
          .insert(administrators)
          .values({
            firebaseUid: req.user!.uid,
            fullName,
            email,
            role: 'super_admin',
            isActive: true,
          })
          .returning({
            id: administrators.id,
            firebaseUid: administrators.firebaseUid,
            fullName: administrators.fullName,
            email: administrators.email,
            role: administrators.role,
            isActive: administrators.isActive,
          });
        return { alreadyClaimed: false as const, admin: created };
      });

      if (result.alreadyClaimed) {
        return res.status(403).json({ error: 'تم إعداد المدير الأول مسبقاً' });
      }

      await logAudit(email, 'claim_initial_admin', 'administrator', result.admin.id);
      res.status(201).json({ authorized: true, admin: result.admin });
    } catch (error) {
      console.error('Admin bootstrap error:', error);
      res.status(500).json({ error: 'تعذر تفعيل حساب الإدارة الأول' });
    }
  });

  // ==========================================
  // ADMIN UPLOAD (IMAGES, ANIMATED GIFS & STREAMED VIDEOS)
  // ==========================================
  app.post(
    '/api/admin/upload',
    requireAuth,
    requireAdmin,
    upload.single('image'),
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: 'يرجى اختيار ملف صورة للرفع' });
        }

        const metadata = await sharp(req.file.buffer).metadata().catch(() => null);
        if (
          !metadata ||
          !metadata.format ||
          !['jpeg', 'png', 'webp', 'gif'].includes(metadata.format)
        ) {
          return res.status(400).json({
            error: 'نوع الملف غير مدعوم. يُسمح فقط بصور PNG وJPG وWebP وGIF.',
          });
        }

        const preserveAnimated =
          metadata.format === 'gif' ||
          (req.query.preserveAnimated === '1' && metadata.format === 'webp' && (metadata.pages ?? 1) > 1);

        if (preserveAnimated) {
          const ext = metadata.format === 'gif' ? 'gif' : 'webp';
          const mimeType = ext === 'gif' ? 'image/gif' : 'image/webp';
          const filename = `${crypto.randomUUID()}.${ext}`;

          const [storedAnimated] = await db
            .insert(mediaFiles)
            .values({
              filename,
              mimeType,
              dataBase64: req.file.buffer.toString('base64'),
              sizeBytes: req.file.buffer.length,
            })
            .returning({ id: mediaFiles.id });

          const url = `/api/media/${storedAnimated.id}.${ext}`;

          await logAudit(req.adminUser!.email, 'upload_animated_media', 'media', storedAnimated.id, {
            mimeType,
            sizeBytes: req.file.buffer.length,
          });

          return res.status(201).json({
            url,
            id: storedAnimated.id,
            filename,
            mimeType,
            animated: true,
            sizeBytes: req.file.buffer.length,
          });
        }

        const optimizedBuffer = await sharp(req.file.buffer)
          .rotate()
          .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 84 })
          .toBuffer();

        const safeName = `${Date.now()}.webp`;
        const [stored] = await db
          .insert(mediaFiles)
          .values({
            filename: safeName,
            mimeType: 'image/webp',
            dataBase64: optimizedBuffer.toString('base64'),
            sizeBytes: optimizedBuffer.length,
          })
          .returning({ id: mediaFiles.id });

        const url = `/api/media/${stored.id}.webp`;
        await logAudit(req.adminUser!.email, 'upload_image', 'media', stored.id, {
          sizeBytes: optimizedBuffer.length,
        });

        res.status(201).json({ url, id: stored.id, mimeType: 'image/webp', sizeBytes: optimizedBuffer.length });
      } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'فشل رفع الصورة ومعالجتها' });
      }
    }
  );

  app.post(
    '/api/admin/upload-video',
    requireAuth,
    requireAdmin,
    (req: AuthRequest, res: Response, next) => {
      uploadVideo.single('video')(req, res, (err: any) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'حجم الفيديو يتجاوز الحد المسموح (45 ميجابايت)' });
          }
          return res.status(400).json({ error: err.message || 'تعذر استقبال ملف الفيديو' });
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file || !req.file.path || !req.file.filename) {
          return res.status(400).json({ error: 'يرجى اختيار ملف فيديو للرفع' });
        }

        const rawMime = (req.file.mimetype || '').toLowerCase();
        const ext = ALLOWED_VIDEO_MIMES[rawMime];
        if (!ext) {
          await fs.promises.unlink(req.file.path).catch(() => {});
          return res.status(400).json({
            error: 'صيغة الفيديو غير مدعومة. يُسمح فقط بملفات MP4 وWebM.',
          });
        }

        const validMagic = await hasValidVideoSignature(req.file.path, ext);
        if (!validMagic) {
          await fs.promises.unlink(req.file.path).catch(() => {});
          return res.status(400).json({
            error: 'محتوى ملف الفيديو غير صالح أو تالف. يرجى رفع ملف MP4 أو WebM حقيقي.',
          });
        }

        const url = `/api/media/stream/${req.file.filename}`;
        await logAudit(req.adminUser!.email, 'upload_video', 'media', req.file.filename, {
          mimeType: rawMime,
          sizeBytes: req.file.size,
          storage: 'filesystem',
        });

        res.status(201).json({
          url,
          filename: req.file.filename,
          mimeType: rawMime,
          sizeBytes: req.file.size,
        });
      } catch (error) {
        if (req.file?.path) {
          await fs.promises.unlink(req.file.path).catch(() => {});
        }
        console.error('Video upload error:', error);
        res.status(500).json({ error: 'فشل رفع الفيديو' });
      }
    }
  );

  // ==========================================
  // ADMIN DASHBOARD & ANALYTICS
  // ==========================================
  app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      await syncExpiredAdvertisements(true);
      const now = new Date();
      const fourteenDaysAgo = new Date(now.getTime() - 13 * 86400_000);
      const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

      const [
        adStatusCounts,
        featuredCountRow,
        totalViewsRow,
        catsCountRow,
        activeBannersRow,
        requestStatusCounts,
        unreadMsgRow,
        categoryDist,
        adsGrowthRaw,
        dailyViewsRaw,
        monthlyViewsRaw,
        recentRequests,
        recentLogs,
        customerStatusRows,
        pendingPaymentsRow,
        approvedPaymentsRow,
        pendingEditRequestsRow,
        activeCreditsRow,
      ] = await Promise.all([
        db
          .select({ status: advertisements.status, count: count() })
          .from(advertisements)
          .groupBy(advertisements.status),
        db
          .select({ count: count() })
          .from(advertisements)
          .where(eq(advertisements.isFeatured, true)),
        db
          .select({ total: sql<number>`COALESCE(SUM(${advertisements.viewCount}), 0)` })
          .from(advertisements),
        db.select({ count: count() }).from(categories),
        db.select({ count: count() }).from(banners).where(eq(banners.isActive, true)),
        db
          .select({ status: advertisementRequests.status, count: count() })
          .from(advertisementRequests)
          .groupBy(advertisementRequests.status),
        db
          .select({ count: count() })
          .from(contactMessages)
          .where(eq(contactMessages.isRead, false)),
        db
          .select({
            name: categories.name,
            count: count(advertisements.id),
          })
          .from(categories)
          .leftJoin(advertisements, eq(categories.id, advertisements.categoryId))
          .groupBy(categories.id, categories.name)
          .orderBy(desc(count(advertisements.id))),
        db
          .select({
            month: sql<string>`TO_CHAR(${advertisements.createdAt}, 'YYYY-MM')`,
            count: count(),
          })
          .from(advertisements)
          .where(gte(advertisements.createdAt, sixMonthsAgo))
          .groupBy(sql`TO_CHAR(${advertisements.createdAt}, 'YYYY-MM')`)
          .orderBy(sql`TO_CHAR(${advertisements.createdAt}, 'YYYY-MM')`),
        db
          .select({
            day: sql<string>`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM-DD')`,
            count: count(),
          })
          .from(advertisementViews)
          .where(gte(advertisementViews.viewedAt, fourteenDaysAgo))
          .groupBy(sql`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM-DD')`)
          .orderBy(sql`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM-DD')`),
        db
          .select({
            month: sql<string>`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM')`,
            count: count(),
          })
          .from(advertisementViews)
          .where(gte(advertisementViews.viewedAt, sixMonthsAgo))
          .groupBy(sql`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM')`)
          .orderBy(sql`TO_CHAR(${advertisementViews.viewedAt}, 'YYYY-MM')`),
        db
          .select()
          .from(advertisementRequests)
          .orderBy(desc(advertisementRequests.createdAt))
          .limit(5),
        db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.createdAt))
          .limit(8),
        db
          .select({ status: customers.status, count: count() })
          .from(customers)
          .groupBy(customers.status),
        db
          .select({ count: count() })
          .from(paymentTransactions)
          .where(inArray(paymentTransactions.status, ['pending', 'under_review'])),
        db
          .select({
            total: sql<number>`COALESCE(SUM(${paymentTransactions.amount}), 0)`,
            count: count(),
          })
          .from(paymentTransactions)
          .where(eq(paymentTransactions.status, 'approved')),
        db
          .select({ count: count() })
          .from(advertisementEditRequests)
          .where(inArray(advertisementEditRequests.status, ['pending', 'clarification_needed'])),
        db
          .select({
            remaining: sql<number>`COALESCE(SUM(GREATEST(${advertisementCredits.totalCredits} - ${advertisementCredits.usedCredits} - ${advertisementCredits.reservedCredits}, 0)), 0)`,
          })
          .from(advertisementCredits)
          .where(eq(advertisementCredits.status, 'active')),
      ]);

      const statusMap: Record<string, number> = {
        active: 0,
        expired: 0,
        draft: 0,
        paused: 0,
        archived: 0,
        pending_review: 0,
        rejected: 0,
        revision_requested: 0,
        suspended: 0,
      };
      let totalAds = 0;
      for (const row of adStatusCounts) {
        statusMap[row.status] = Number(row.count);
        totalAds += Number(row.count);
      }

      let totalRequests = 0;
      let newRequests = 0;
      for (const row of requestStatusCounts) {
        totalRequests += Number(row.count);
        if (row.status === 'new') newRequests = Number(row.count);
      }

      let totalCustomers = 0;
      let activeCustomers = 0;
      let suspendedCustomers = 0;
      for (const row of customerStatusRows) {
        const c = Number(row.count);
        totalCustomers += c;
        if (row.status === 'active') activeCustomers = c;
        if (row.status === 'suspended' || row.status === 'banned') suspendedCustomers += c;
      }

      res.json({
        serverNow: now.toISOString(),
        kpis: {
          totalAds,
          activeAds: statusMap.active,
          expiredAds: statusMap.expired,
          draftAds: statusMap.draft,
          pausedAds: statusMap.paused,
          archivedAds: statusMap.archived,
          pendingCustomerAds: statusMap.pending_review + statusMap.revision_requested,
          pendingReviewAds: statusMap.pending_review,
          revisionRequestedAds: statusMap.revision_requested,
          rejectedAds: statusMap.rejected,
          suspendedAds: statusMap.suspended,
          featuredAds: Number(featuredCountRow[0]?.count ?? 0),
          totalCategories: Number(catsCountRow[0]?.count ?? 0),
          activeBanners: Number(activeBannersRow[0]?.count ?? 0),
          totalRequests,
          newRequests,
          unreadMessages: Number(unreadMsgRow[0]?.count ?? 0),
          totalViews: Number(totalViewsRow[0]?.total ?? 0),
          totalCustomers,
          activeCustomers,
          suspendedCustomers,
          pendingPayments: Number(pendingPaymentsRow[0]?.count ?? 0),
          approvedPaymentsTotal: Number(approvedPaymentsRow[0]?.total ?? 0),
          approvedPaymentsCount: Number(approvedPaymentsRow[0]?.count ?? 0),
          pendingEditRequests: Number(pendingEditRequestsRow[0]?.count ?? 0),
          activeCustomerCredits: Number(activeCreditsRow[0]?.remaining ?? 0),
        },
        charts: {
          statusBreakdown: statusMap,
          categoryDistribution: categoryDist.map((c) => ({
            name: c.name,
            count: Number(c.count),
          })),
          adsGrowth: adsGrowthRaw.map((r) => ({ label: r.month, count: Number(r.count) })),
          dailyViews: dailyViewsRaw.map((r) => ({ label: r.day, count: Number(r.count) })),
          monthlyViews: monthlyViewsRaw.map((r) => ({ label: r.month, count: Number(r.count) })),
        },
        recentRequests,
        recentLogs,
      });
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'تعذر تحميل إحصائيات لوحة التحكم' });
    }
  });

  // ==========================================
  // ADMIN ADVERTISEMENTS CRUD
  // ==========================================
  app.get('/api/admin/ads', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await syncExpiredAdvertisements(true);
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
      const categoryIdParam =
        typeof req.query.categoryId === 'string' ? Number(req.query.categoryId) : NaN;
      const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
      const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';

      const conditions: any[] = [];
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(advertisements.title, pattern),
            ilike(advertisements.advertiserName, pattern),
            ilike(advertisements.city, pattern)
          )
        );
      }
      if (status && (AD_STATUSES as readonly string[]).includes(status)) {
        conditions.push(eq(advertisements.status, status));
      }
      if (type) {
        conditions.push(eq(advertisements.advertisementType, type));
      }
      if (!Number.isNaN(categoryIdParam) && categoryIdParam > 0) {
        conditions.push(eq(advertisements.categoryId, categoryIdParam));
      }
      if (dateFrom) {
        const d = new Date(dateFrom);
        if (!Number.isNaN(d.getTime())) conditions.push(gte(advertisements.createdAt, d));
      }
      if (dateTo) {
        const d = new Date(dateTo);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          conditions.push(lte(advertisements.createdAt, d));
        }
      }

      const rows = await db
        .select({
          id: advertisements.id,
          title: advertisements.title,
          slug: advertisements.slug,
          description: advertisements.description,
          advertisementType: advertisements.advertisementType,
          categoryId: advertisements.categoryId,
          categoryName: categories.name,
          mainImage: advertisements.mainImage,
          price: advertisements.price,
          oldPrice: advertisements.oldPrice,
          currency: advertisements.currency,
          city: advertisements.city,
          location: advertisements.location,
          advertiserName: advertisements.advertiserName,
          contactPhone: advertisements.contactPhone,
          whatsapp: advertisements.whatsapp,
          externalUrl: advertisements.externalUrl,
          customFields: advertisements.customFields,
          isFeatured: advertisements.isFeatured,
          status: advertisements.status,
          startAt: advertisements.startAt,
          expiresAt: advertisements.expiresAt,
          viewCount: advertisements.viewCount,
          sortOrder: advertisements.sortOrder,
          customerId: advertisements.customerId,
          customerEditCount: advertisements.customerEditCount,
          adminFinalEditUsed: advertisements.adminFinalEditUsed,
          editingLocked: advertisements.editingLocked,
          createdAt: advertisements.createdAt,
          updatedAt: advertisements.updatedAt,
        })
        .from(advertisements)
        .innerJoin(categories, eq(advertisements.categoryId, categories.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(advertisements.createdAt));

      res.json({ serverNow: new Date().toISOString(), items: rows });
    } catch (error) {
      console.error('Admin ads list error:', error);
      res.status(500).json({ error: 'تعذر جلب قائمة الإعلانات' });
    }
  });

  app.get('/api/admin/ads/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف الإعلان غير صالح' });
      const rows = await db.select().from(advertisements).where(eq(advertisements.id, id)).limit(1);
      if (rows.length === 0) return res.status(404).json({ error: 'الإعلان غير موجود' });

      const gallery = await db
        .select()
        .from(advertisementImages)
        .where(eq(advertisementImages.advertisementId, id))
        .orderBy(asc(advertisementImages.sortOrder));

      res.json({ ad: rows[0], galleryImages: gallery.map((g) => g.imageUrl) });
    } catch (error) {
      console.error('Admin get ad error:', error);
      res.status(500).json({ error: 'تعذر جلب بيانات الإعلان' });
    }
  });

  app.post('/api/admin/ads', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = advertisementInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات الإعلان غير صالحة',
        });
      }
      const data = parsed.data;
      const customFields = validateCustomFields(data.advertisementType, data.customFields);

      const startAt = data.startAt ? new Date(data.startAt) : new Date();
      let expiresAt: Date | null = null;
      if (data.expiresAt) {
        expiresAt = new Date(data.expiresAt);
      } else if (data.durationDays && Number(data.durationDays) > 0) {
        expiresAt = new Date(startAt.getTime() + Number(data.durationDays) * 86400_000);
      }

      const slug = await generateUniqueAdSlug(data.slug || data.title);

      const created = await db.transaction(async (tx) => {
        const [ad] = await tx
          .insert(advertisements)
          .values({
            title: data.title,
            slug,
            description: data.description,
            advertisementType: data.advertisementType,
            categoryId: data.categoryId,
            mainImage: data.mainImage || null,
            price: data.price !== '' && data.price != null ? String(data.price) : null,
            oldPrice: data.oldPrice !== '' && data.oldPrice != null ? String(data.oldPrice) : null,
            currency: data.currency || 'ر.ي',
            city: data.city || null,
            location: data.location || null,
            advertiserName: data.advertiserName || null,
            contactPhone: data.contactPhone || null,
            whatsapp: data.whatsapp || null,
            externalUrl: data.externalUrl || null,
            customFields,
            isFeatured: data.isFeatured,
            status:
              expiresAt && expiresAt <= new Date() && data.status === 'active'
                ? 'expired'
                : data.status,
            startAt,
            expiresAt,
            sortOrder: data.sortOrder ?? 0,
          })
          .returning();

        if (data.galleryImages.length > 0) {
          await tx.insert(advertisementImages).values(
            data.galleryImages.map((url, idx) => ({
              advertisementId: ad.id,
              imageUrl: url,
              sortOrder: idx,
            }))
          );
        }
        return ad;
      });

      await logAudit(req.adminUser!.email, 'create_ad', 'advertisement', created.id, {
        title: created.title,
        type: created.advertisementType,
      });

      if (created.status === 'active') {
        const settingsMap = await getSettingsMap();
        if (settingsMap.notifications_auto_on_ad !== 'false') {
          await createPlatformNotification({
            recipientType: 'customer',
            notificationType: 'ad_new',
            title: `إعلان جديد: ${created.title}`,
            body: created.description.slice(0, 140),
            linkUrl: `/ad/${created.slug}`,
            playSound: settingsMap.notifications_customer_sound !== 'false',
          });
        }
      }

      res.status(201).json({ ad: created, message: 'تم إنشاء الإعلان بنجاح' });
    } catch (error) {
      console.error('Admin create ad error:', error);
      res.status(500).json({ error: 'تعذر إنشاء الإعلان' });
    }
  });

  app.patch('/api/admin/ads/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف الإعلان غير صالح' });

      const parsed = advertisementInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات التعديل غير صالحة',
        });
      }
      const data = parsed.data;
      const customFields = validateCustomFields(data.advertisementType, data.customFields);

      const startAt = data.startAt ? new Date(data.startAt) : new Date();
      let expiresAt: Date | null = null;
      if (data.expiresAt) {
        expiresAt = new Date(data.expiresAt);
      } else if (data.durationDays && Number(data.durationDays) > 0) {
        expiresAt = new Date(startAt.getTime() + Number(data.durationDays) * 86400_000);
      }

      const slug = await generateUniqueAdSlug(data.slug || data.title, id);

      const updated = await db.transaction(async (tx) => {
        const [ad] = await tx
          .update(advertisements)
          .set({
            title: data.title,
            slug,
            description: data.description,
            advertisementType: data.advertisementType,
            categoryId: data.categoryId,
            mainImage: data.mainImage || null,
            price: data.price !== '' && data.price != null ? String(data.price) : null,
            oldPrice: data.oldPrice !== '' && data.oldPrice != null ? String(data.oldPrice) : null,
            currency: data.currency || 'ر.ي',
            city: data.city || null,
            location: data.location || null,
            advertiserName: data.advertiserName || null,
            contactPhone: data.contactPhone || null,
            whatsapp: data.whatsapp || null,
            externalUrl: data.externalUrl || null,
            customFields,
            isFeatured: data.isFeatured,
            status:
              expiresAt && expiresAt <= new Date() && data.status === 'active'
                ? 'expired'
                : data.status,
            startAt,
            expiresAt,
            sortOrder: data.sortOrder ?? 0,
            updatedAt: new Date(),
          })
          .where(eq(advertisements.id, id))
          .returning();

        if (!ad) return null;

        await tx.delete(advertisementImages).where(eq(advertisementImages.advertisementId, id));
        if (data.galleryImages.length > 0) {
          await tx.insert(advertisementImages).values(
            data.galleryImages.map((url, idx) => ({
              advertisementId: id,
              imageUrl: url,
              sortOrder: idx,
            }))
          );
        }
        return ad;
      });

      if (!updated) return res.status(404).json({ error: 'الإعلان غير موجود' });

      await logAudit(req.adminUser!.email, 'update_ad', 'advertisement', id, {
        title: updated.title,
      });

      res.json({ ad: updated, message: 'تم تحديث الإعلان بنجاح' });
    } catch (error) {
      console.error('Admin update ad error:', error);
      res.status(500).json({ error: 'تعذر تحديث الإعلان' });
    }
  });

  app.patch('/api/admin/ads/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status, isFeatured, sortOrder } = req.body ?? {};
      const existingRows = await db
        .select({ status: advertisements.status })
        .from(advertisements)
        .where(eq(advertisements.id, id))
        .limit(1);
      if (existingRows.length === 0) return res.status(404).json({ error: 'الإعلان غير موجود' });

      const updates: Record<string, any> = { updatedAt: new Date() };

      if (status !== undefined) {
        if (!(AD_STATUSES as readonly string[]).includes(status)) {
          return res.status(400).json({ error: 'حالة الإعلان غير صالحة' });
        }
        updates.status = status;
      }
      if (typeof isFeatured === 'boolean') updates.isFeatured = isFeatured;
      if (typeof sortOrder === 'number') updates.sortOrder = sortOrder;

      const [updated] = await db
        .update(advertisements)
        .set(updates)
        .where(eq(advertisements.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'الإعلان غير موجود' });

      await logAudit(req.adminUser!.email, 'update_ad_status', 'advertisement', id, updates);

      if (existingRows[0].status !== 'active' && updated.status === 'active') {
        const settingsMap = await getSettingsMap();
        if (settingsMap.notifications_auto_on_ad !== 'false') {
          await createPlatformNotification({
            recipientType: 'customer',
            notificationType: 'ad_new',
            title: `تم نشر إعلان جديد: ${updated.title}`,
            body: updated.description.slice(0, 140),
            linkUrl: `/ad/${updated.slug}`,
            playSound: settingsMap.notifications_customer_sound !== 'false',
          });
        }
      }

      res.json({ ad: updated, message: 'تم تحديث حالة الإعلان' });
    } catch (error) {
      console.error('Update ad status error:', error);
      res.status(500).json({ error: 'تعذر تحديث حالة الإعلان' });
    }
  });

  app.patch('/api/admin/ads/:id/extend', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { days, expiresAt, republish } = req.body ?? {};
      const existing = await db.select().from(advertisements).where(eq(advertisements.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'الإعلان غير موجود' });

      const now = new Date();
      let newExpires: Date | null = null;
      if (expiresAt) {
        newExpires = new Date(expiresAt);
      } else if (Number(days) > 0) {
        const base =
          existing[0].expiresAt && existing[0].expiresAt > now ? existing[0].expiresAt : now;
        newExpires = new Date(base.getTime() + Number(days) * 86400_000);
      } else {
        return res.status(400).json({ error: 'يرجى تحديد عدد الأيام أو تاريخ انتهاء صالح' });
      }

      const [updated] = await db
        .update(advertisements)
        .set({
          expiresAt: newExpires,
          status: republish !== false ? 'active' : existing[0].status,
          updatedAt: now,
        })
        .where(eq(advertisements.id, id))
        .returning();

      await logAudit(req.adminUser!.email, 'extend_ad', 'advertisement', id, {
        expiresAt: newExpires.toISOString(),
      });
      res.json({ ad: updated, message: 'تم تمديد وإعادة نشر الإعلان بنجاح' });
    } catch (error) {
      console.error('Extend ad error:', error);
      res.status(500).json({ error: 'تعذر تمديد الإعلان' });
    }
  });

  app.delete('/api/admin/ads/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [deleted] = await db
        .delete(advertisements)
        .where(eq(advertisements.id, id))
        .returning({ id: advertisements.id, title: advertisements.title });

      if (!deleted) return res.status(404).json({ error: 'الإعلان غير موجود' });

      await logAudit(req.adminUser!.email, 'delete_ad', 'advertisement', id, {
        title: deleted.title,
      });
      res.json({ message: 'تم حذف الإعلان بنجاح' });
    } catch (error) {
      console.error('Delete ad error:', error);
      res.status(500).json({ error: 'تعذر حذف الإعلان' });
    }
  });

  // ==========================================
  // ADMIN CATEGORIES CRUD
  // ==========================================
  app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [rows, counts] = await Promise.all([
        db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
        db
          .select({ categoryId: advertisements.categoryId, total: count() })
          .from(advertisements)
          .groupBy(advertisements.categoryId),
      ]);
      const countMap = new Map<number, number>();
      for (const c of counts) {
        countMap.set(c.categoryId, Number(c.total));
      }
      res.json({
        items: rows.map((cat) => ({
          ...cat,
          adsCount: countMap.get(cat.id) ?? 0,
        })),
      });
    } catch (error) {
      console.error('Admin categories error:', error);
      res.status(500).json({ error: 'تعذر جلب التصنيفات' });
    }
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = categoryInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const slug = await generateUniqueCategorySlug(parsed.data.slug || parsed.data.name);
      const [created] = await db
        .insert(categories)
        .values({
          name: parsed.data.name,
          slug,
          description: parsed.data.description || null,
          icon: parsed.data.icon,
          image: parsed.data.image || null,
          isActive: parsed.data.isActive,
          sortOrder: parsed.data.sortOrder,
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_category', 'category', created.id, {
        name: created.name,
      });
      res.status(201).json({ category: created, message: 'تم إضافة التصنيف بنجاح' });
    } catch (error) {
      console.error('Create category error:', error);
      res.status(500).json({ error: 'تعذر إضافة التصنيف' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const parsed = categoryInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const slug = await generateUniqueCategorySlug(parsed.data.slug || parsed.data.name, id);
      const [updated] = await db
        .update(categories)
        .set({
          name: parsed.data.name,
          slug,
          description: parsed.data.description || null,
          icon: parsed.data.icon,
          image: parsed.data.image || null,
          isActive: parsed.data.isActive,
          sortOrder: parsed.data.sortOrder,
        })
        .where(eq(categories.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'التصنيف غير موجود' });
      await logAudit(req.adminUser!.email, 'update_category', 'category', id, { name: updated.name });
      res.json({ category: updated, message: 'تم تعديل التصنيف بنجاح' });
    } catch (error) {
      console.error('Update category error:', error);
      res.status(500).json({ error: 'تعذر تعديل التصنيف' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [{ value: adRefs }] = await db
        .select({ value: count() })
        .from(advertisements)
        .where(eq(advertisements.categoryId, id));

      if (adRefs > 0) {
        return res.status(400).json({
          error: `لا يمكن حذف التصنيف لوجود ${adRefs} إعلان مرتبط به. يمكنك تعطيله أو نقل الإعلانات أولاً.`,
        });
      }

      const [deleted] = await db
        .delete(categories)
        .where(eq(categories.id, id))
        .returning({ id: categories.id, name: categories.name });
      if (!deleted) return res.status(404).json({ error: 'التصنيف غير موجود' });

      await logAudit(req.adminUser!.email, 'delete_category', 'category', id, { name: deleted.name });
      res.json({ message: 'تم حذف التصنيف بنجاح' });
    } catch (error) {
      console.error('Delete category error:', error);
      res.status(500).json({ error: 'تعذر حذف التصنيف' });
    }
  });

  // ==========================================
  // ADMIN BANNERS CRUD
  // ==========================================
  app.get('/api/admin/banners', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(banners)
        .orderBy(asc(banners.sortOrder), desc(banners.id));
      res.json({ items: rows });
    } catch (error) {
      console.error('Admin banners error:', error);
      res.status(500).json({ error: 'تعذر جلب البنرات' });
    }
  });

  app.post('/api/admin/banners', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = bannerInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(banners)
        .values({
          title: d.title || '',
          description: d.description || null,
          mediaType: d.mediaType || 'image',
          imageUrl: d.imageUrl,
          targetUrl: d.targetUrl || null,
          placement: d.placement,
          deviceTarget: d.deviceTarget,
          bannerSize: d.bannerSize || 'default',
          customWidth: d.customWidth || null,
          customHeight:
            d.customHeight !== '' && d.customHeight != null ? Number(d.customHeight) : null,
          customHeightMobile:
            d.customHeightMobile !== '' && d.customHeightMobile != null
              ? Number(d.customHeightMobile)
              : null,
          allowSound: d.allowSound ?? true,
          startAt: d.startAt ? new Date(d.startAt) : null,
          expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
          isActive: d.isActive,
          sortOrder: d.sortOrder,
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_banner', 'banner', created.id, {
        title: created.title,
        mediaType: created.mediaType,
        placement: created.placement,
        bannerSize: created.bannerSize,
      });
      res.status(201).json({ banner: created, message: 'تم إضافة البنر بنجاح' });
    } catch (error) {
      console.error('Create banner error:', error);
      res.status(500).json({ error: 'تعذر إضافة البنر' });
    }
  });

  app.patch('/api/admin/banners/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const parsed = bannerInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const d = parsed.data;
      const [updated] = await db
        .update(banners)
        .set({
          title: d.title || '',
          description: d.description || null,
          mediaType: d.mediaType || 'image',
          imageUrl: d.imageUrl,
          targetUrl: d.targetUrl || null,
          placement: d.placement,
          deviceTarget: d.deviceTarget,
          bannerSize: d.bannerSize || 'default',
          customWidth: d.customWidth || null,
          customHeight:
            d.customHeight !== '' && d.customHeight != null ? Number(d.customHeight) : null,
          customHeightMobile:
            d.customHeightMobile !== '' && d.customHeightMobile != null
              ? Number(d.customHeightMobile)
              : null,
          allowSound: d.allowSound ?? true,
          startAt: d.startAt ? new Date(d.startAt) : null,
          expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
          isActive: d.isActive,
          sortOrder: d.sortOrder,
        })
        .where(eq(banners.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'البنر غير موجود' });
      await logAudit(req.adminUser!.email, 'update_banner', 'banner', id, {
        title: updated.title,
        mediaType: updated.mediaType,
        placement: updated.placement,
        bannerSize: updated.bannerSize,
      });
      res.json({ banner: updated, message: 'تم تحديث البنر بنجاح' });
    } catch (error) {
      console.error('Update banner error:', error);
      res.status(500).json({ error: 'تعذر تحديث البنر' });
    }
  });

  app.delete('/api/admin/banners/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [deleted] = await db.delete(banners).where(eq(banners.id, id)).returning({ id: banners.id });
      if (!deleted) return res.status(404).json({ error: 'البنر غير موجود' });
      await logAudit(req.adminUser!.email, 'delete_banner', 'banner', id);
      res.json({ message: 'تم حذف البنر بنجاح' });
    } catch (error) {
      console.error('Delete banner error:', error);
      res.status(500).json({ error: 'تعذر حذف البنر' });
    }
  });

  // ==========================================
  // ADMIN OFFERS CRUD
  // ==========================================
  app.get('/api/admin/offers', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: offers.id,
          title: offers.title,
          description: offers.description,
          imageUrl: offers.imageUrl,
          oldPrice: offers.oldPrice,
          newPrice: offers.newPrice,
          currency: offers.currency,
          startAt: offers.startAt,
          expiresAt: offers.expiresAt,
          isActive: offers.isActive,
          providerName: offers.providerName,
          advertisementId: offers.advertisementId,
          adTitle: advertisements.title,
          advertiserName: advertisements.advertiserName,
          city: advertisements.city,
          createdAt: offers.createdAt,
        })
        .from(offers)
        .leftJoin(advertisements, eq(offers.advertisementId, advertisements.id))
        .orderBy(desc(offers.id));
      res.json({ items: rows });
    } catch (error) {
      console.error('Admin offers error:', error);
      res.status(500).json({ error: 'تعذر جلب العروض' });
    }
  });

  app.post('/api/admin/offers', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = offerInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(offers)
        .values({
          title: d.title,
          description: d.description || null,
          imageUrl: d.imageUrl || null,
          oldPrice: d.oldPrice !== '' && d.oldPrice != null ? String(d.oldPrice) : null,
          newPrice: d.newPrice !== '' && d.newPrice != null ? String(d.newPrice) : '0',
          currency: d.currency || 'ر.ي',
          startAt: d.startAt ? new Date(d.startAt) : null,
          expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
          isActive: d.isActive,
          providerName: d.providerName || null,
          advertisementId:
            d.advertisementId !== '' && d.advertisementId != null ? Number(d.advertisementId) : null,
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_offer', 'offer', created.id, { title: created.title });

      if (created.isActive) {
        const settingsMap = await getSettingsMap();
        if (settingsMap.notifications_auto_on_offer !== 'false') {
          await createPlatformNotification({
            recipientType: 'customer',
            notificationType: 'offer_new',
            title: `عرض وتخفيض جديد: ${created.title}`,
            body:
              (created.description && created.description.slice(0, 140)) ||
              `سعر العرض الآن ${created.newPrice} ${created.currency}`,
            linkUrl: '/offers',
            playSound: settingsMap.notifications_customer_sound !== 'false',
          });
        }
      }

      res.status(201).json({ offer: created, message: 'تم إضافة العرض بنجاح' });
    } catch (error) {
      console.error('Create offer error:', error);
      res.status(500).json({ error: 'تعذر إضافة العرض' });
    }
  });

  app.patch('/api/admin/offers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const parsed = offerInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const [existingOffer] = await db
        .select({ isActive: offers.isActive })
        .from(offers)
        .where(eq(offers.id, id))
        .limit(1);
      if (!existingOffer) return res.status(404).json({ error: 'العرض غير موجود' });

      const d = parsed.data;
      const [updated] = await db
        .update(offers)
        .set({
          title: d.title,
          description: d.description || null,
          imageUrl: d.imageUrl || null,
          oldPrice: d.oldPrice !== '' && d.oldPrice != null ? String(d.oldPrice) : null,
          newPrice: d.newPrice !== '' && d.newPrice != null ? String(d.newPrice) : '0',
          currency: d.currency || 'ر.ي',
          startAt: d.startAt ? new Date(d.startAt) : null,
          expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
          isActive: d.isActive,
          providerName: d.providerName || null,
          advertisementId:
            d.advertisementId !== '' && d.advertisementId != null ? Number(d.advertisementId) : null,
        })
        .where(eq(offers.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'العرض غير موجود' });
      await logAudit(req.adminUser!.email, 'update_offer', 'offer', id, { title: updated.title });

      if (!existingOffer.isActive && updated.isActive) {
        const settingsMap = await getSettingsMap();
        if (settingsMap.notifications_auto_on_offer !== 'false') {
          await createPlatformNotification({
            recipientType: 'customer',
            notificationType: 'offer_new',
            title: `تم تفعيل عرض: ${updated.title}`,
            body:
              (updated.description && updated.description.slice(0, 140)) ||
              `سعر العرض الآن ${updated.newPrice} ${updated.currency}`,
            linkUrl: '/offers',
            playSound: settingsMap.notifications_customer_sound !== 'false',
          });
        }
      }

      res.json({ offer: updated, message: 'تم تحديث العرض بنجاح' });
    } catch (error) {
      console.error('Update offer error:', error);
      res.status(500).json({ error: 'تعذر تحديث العرض' });
    }
  });

  app.delete('/api/admin/offers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [deleted] = await db.delete(offers).where(eq(offers.id, id)).returning({ id: offers.id });
      if (!deleted) return res.status(404).json({ error: 'العرض غير موجود' });
      await logAudit(req.adminUser!.email, 'delete_offer', 'offer', id);
      res.json({ message: 'تم حذف العرض بنجاح' });
    } catch (error) {
      console.error('Delete offer error:', error);
      res.status(500).json({ error: 'تعذر حذف العرض' });
    }
  });

  // ==========================================
  // ADMIN PAGES CRUD
  // ==========================================
  app.get('/api/admin/pages', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db.select().from(pages).orderBy(asc(pages.id));
      res.json({ items: rows });
    } catch (error) {
      console.error('Admin pages error:', error);
      res.status(500).json({ error: 'تعذر جلب الصفحات' });
    }
  });

  app.post('/api/admin/pages', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = pageInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const d = parsed.data;
      const cleanSlug = createArabicSlug(d.slug);
      const [created] = await db
        .insert(pages)
        .values({
          title: d.title,
          slug: cleanSlug,
          content: d.content,
          featuredImage: d.featuredImage || null,
          metaDescription: d.metaDescription || null,
          extraData: d.extraData ?? {},
          isPublished: d.isPublished,
          updatedAt: new Date(),
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_page', 'page', created.id, { slug: created.slug });
      res.status(201).json({ page: created, message: 'تم إنشاء الصفحة بنجاح' });
    } catch (error) {
      console.error('Create page error:', error);
      res.status(500).json({ error: 'تعذر إنشاء الصفحة (ربما الرابط المختصر مستخدم مسبقاً)' });
    }
  });

  app.patch('/api/admin/pages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const parsed = pageInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      }
      const d = parsed.data;
      const cleanSlug = createArabicSlug(d.slug);
      const [updated] = await db
        .update(pages)
        .set({
          title: d.title,
          slug: cleanSlug,
          content: d.content,
          featuredImage: d.featuredImage || null,
          metaDescription: d.metaDescription || null,
          extraData: d.extraData ?? {},
          isPublished: d.isPublished,
          updatedAt: new Date(),
        })
        .where(eq(pages.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'الصفحة غير موجودة' });
      await logAudit(req.adminUser!.email, 'update_page', 'page', id, { slug: updated.slug });
      res.json({ page: updated, message: 'تم حفظ الصفحة بنجاح' });
    } catch (error) {
      console.error('Update page error:', error);
      res.status(500).json({ error: 'تعذر تحديث الصفحة' });
    }
  });

  app.delete('/api/admin/pages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const existing = await db.select().from(pages).where(eq(pages.id, id)).limit(1);
      if (existing.length === 0) return res.status(404).json({ error: 'الصفحة غير موجودة' });
      if (['about', 'privacy', 'terms'].includes(existing[0].slug)) {
        return res.status(400).json({ error: 'لا يمكن حذف الصفحات الأساسية للمنصة، يمكنك تعديلها أو إلغاء نشرها' });
      }
      await db.delete(pages).where(eq(pages.id, id));
      await logAudit(req.adminUser!.email, 'delete_page', 'page', id);
      res.json({ message: 'تم حذف الصفحة بنجاح' });
    } catch (error) {
      console.error('Delete page error:', error);
      res.status(500).json({ error: 'تعذر حذف الصفحة' });
    }
  });

  // ==========================================
  // ADMIN SETTINGS & SOCIAL LINKS
  // ==========================================
  app.get('/api/admin/settings', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      const [settingsMap, socials] = await Promise.all([
        getSettingsMap(),
        db.select().from(socialLinks).orderBy(asc(socialLinks.sortOrder), asc(socialLinks.id)),
      ]);
      settingsMap.home_sections = JSON.stringify(
        mergeHomeSectionsWithDefaults(safeJsonParse(settingsMap.home_sections, DEFAULT_HOME_SECTIONS))
      );
      res.json({ settings: settingsMap, socialLinks: socials });
    } catch (error) {
      console.error('Get admin settings error:', error);
      res.status(500).json({ error: 'تعذر جلب الإعدادات' });
    }
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const incomingSettings = req.body?.settings;
      const incomingSocials = req.body?.socialLinks;

      const URL_SETTING_KEYS = new Set([
        'main_logo',
        'mini_logo',
        'admin_login_logo',
        'app_splash_logo',
        'app_icon_url',
        'favicon_url',
        'og_image',
        'hero_image',
        'hero_video',
      ]);

      if (incomingSettings && typeof incomingSettings === 'object') {
        for (const [key, value] of Object.entries(incomingSettings)) {
          if (typeof key === 'string' && key !== 'initial_seed_done') {
            const valStr = typeof value === 'string' ? value : JSON.stringify(value);
            if (URL_SETTING_KEYS.has(key) && !isSafeUrl(valStr)) {
              return res.status(400).json({ error: `الرابط المدخل للحقل ${key} غير صالح` });
            }
            if (
              key === 'hero_background_config' &&
              valStr
            ) {
              const parsedHero = heroBackgroundConfigSchema.safeParse(safeJsonParse(valStr, null));
              if (!parsedHero.success) {
                return res.status(400).json({
                  error: parsedHero.error.issues[0]?.message || 'إعدادات خلفية الواجهة الرئيسية غير صالحة',
                });
              }
            }
            if (
              key === 'default_currency' &&
              !(ALLOWED_CURRENCIES as readonly string[]).includes(valStr)
            ) {
              return res.status(400).json({
                error: 'العملة الافتراضية يجب أن تكون ريال يمني أو دولار أمريكي أو ريال سعودي',
              });
            }
            await db
              .insert(settings)
              .values({ settingKey: key, settingValue: valStr, updatedAt: new Date() })
              .onConflictDoUpdate({
                target: settings.settingKey,
                set: { settingValue: valStr, updatedAt: new Date() },
              });
          }
        }
      }

      if (Array.isArray(incomingSocials)) {
        await db.transaction(async (tx) => {
          await tx.delete(socialLinks);
          const valid = incomingSocials.filter(
            (s) =>
              s &&
              typeof s.platform === 'string' &&
              s.platform.trim() &&
              typeof s.url === 'string' &&
              isSafeUrl(s.url)
          );
          if (valid.length > 0) {
            await tx.insert(socialLinks).values(
              valid.map((s, idx) => ({
                platform: s.platform.trim(),
                url: s.url.trim(),
                isActive: Boolean(s.isActive ?? true),
                sortOrder: Number(s.sortOrder ?? idx + 1),
              }))
            );
          }
        });
      }

      await logAudit(req.adminUser!.email, 'update_settings', 'settings', 'platform');
      res.json({ message: 'تم حفظ إعدادات المنصة والهوية البصرية بنجاح' });
    } catch (error) {
      console.error('Save settings error:', error);
      res.status(500).json({ error: 'تعذر حفظ الإعدادات' });
    }
  });

  // ==========================================
  // ADMIN HERO BACKGROUND MANAGEMENT
  // ==========================================
  app.get('/api/admin/hero-background', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      const settingsMap = await getSettingsMap();
      const config = resolveHeroBackgroundConfig(settingsMap);
      res.json({ config });
    } catch (error) {
      console.error('Get hero background error:', error);
      res.status(500).json({ error: 'تعذر جلب إعدادات خلفية الواجهة الرئيسية' });
    }
  });

  app.put('/api/admin/hero-background', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = heroBackgroundConfigSchema.safeParse(req.body?.config ?? req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات خلفية الواجهة الرئيسية غير صالحة',
        });
      }

      const nowIso = new Date().toISOString();
      const savedConfig = {
        ...parsed.data,
        updatedAt: nowIso,
      };

      // Persist structured config and sync legacy hero fields gracefully
      const legacyType = !savedConfig.enabled
        ? 'none'
        : savedConfig.desktop.mediaType === 'video'
        ? 'video'
        : savedConfig.desktop.mediaType === 'image' || savedConfig.desktop.mediaType === 'animated'
        ? 'image'
        : savedConfig.desktop.mediaType === 'default'
        ? 'image'
        : 'none';

      const legacyImage =
        savedConfig.desktop.mediaType === 'image' || savedConfig.desktop.mediaType === 'animated'
          ? savedConfig.desktop.mediaUrl
          : savedConfig.desktop.mediaType === 'default'
          ? '/src/assets/images/hero_daleel_skyline_1796196264236.jpg'
          : '';

      const legacyVideo =
        savedConfig.desktop.mediaType === 'video' ? savedConfig.desktop.mediaUrl : '';

      const updates: Array<{ key: string; value: string }> = [
        { key: 'hero_background_config', value: JSON.stringify(savedConfig) },
        { key: 'hero_media_type', value: legacyType },
        { key: 'hero_image', value: legacyImage },
        { key: 'hero_video', value: legacyVideo },
      ];

      await db.transaction(async (tx) => {
        for (const item of updates) {
          await tx
            .insert(settings)
            .values({ settingKey: item.key, settingValue: item.value, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: settings.settingKey,
              set: { settingValue: item.value, updatedAt: new Date() },
            });
        }
      });

      await logAudit(req.adminUser!.email, 'update_hero_background', 'settings', 'hero_background_config', {
        enabled: savedConfig.enabled,
        desktopType: savedConfig.desktop.mediaType,
        useSeparateMobile: savedConfig.useSeparateMobile,
        mobileType: savedConfig.mobile.mediaType,
      });

      res.json({
        config: savedConfig,
        message: 'تم حفظ ونشر خلفية الواجهة الرئيسية بنجاح',
      });
    } catch (error) {
      console.error('Save hero background error:', error);
      res.status(500).json({ error: 'تعذر حفظ خلفية الواجهة الرئيسية' });
    }
  });

  app.post(
    '/api/admin/hero-background/restore-default',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const nowIso = new Date().toISOString();
        const restored = {
          ...DEFAULT_HERO_BACKGROUND_CONFIG,
          updatedAt: nowIso,
        };

        const updates: Array<{ key: string; value: string }> = [
          { key: 'hero_background_config', value: JSON.stringify(restored) },
          { key: 'hero_media_type', value: 'image' },
          { key: 'hero_image', value: '/src/assets/images/hero_daleel_skyline_1796196264236.jpg' },
          { key: 'hero_video', value: '' },
        ];

        await db.transaction(async (tx) => {
          for (const item of updates) {
            await tx
              .insert(settings)
              .values({ settingKey: item.key, settingValue: item.value, updatedAt: new Date() })
              .onConflictDoUpdate({
                target: settings.settingKey,
                set: { settingValue: item.value, updatedAt: new Date() },
              });
          }
        });

        await logAudit(req.adminUser!.email, 'restore_hero_background_default', 'settings', 'hero_background_config');
        res.json({
          config: restored,
          message: 'تمت استعادة الخلفية الافتراضية للواجهة الرئيسية بنجاح',
        });
      } catch (error) {
        console.error('Restore default hero background error:', error);
        res.status(500).json({ error: 'تعذر استعادة الخلفية الافتراضية' });
      }
    }
  );

  // ==========================================
  // ADMIN CUSTOMER AD REQUESTS
  // ==========================================
  app.get('/api/admin/requests', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(advertisementRequests)
        .orderBy(desc(advertisementRequests.createdAt));
      res.json({ items: rows });
    } catch (error) {
      console.error('Admin requests error:', error);
      res.status(500).json({ error: 'تعذر جلب طلبات العملاء' });
    }
  });

  app.patch('/api/admin/requests/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status, adminNotes } = req.body ?? {};
      const updates: Record<string, any> = { updatedAt: new Date() };
      if (status !== undefined) {
        if (!(REQUEST_STATUSES as readonly string[]).includes(status)) {
          return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
        }
        updates.status = status;
      }
      if (typeof adminNotes === 'string') updates.adminNotes = adminNotes;

      const [updated] = await db
        .update(advertisementRequests)
        .set(updates)
        .where(eq(advertisementRequests.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'الطلب غير موجود' });
      await logAudit(req.adminUser!.email, 'update_request', 'advertisement_request', id, updates);
      res.json({ request: updated, message: 'تم تحديث حالة الطلب بنجاح' });
    } catch (error) {
      console.error('Update request error:', error);
      res.status(500).json({ error: 'تعذر تحديث الطلب' });
    }
  });

  app.post(
    '/api/admin/requests/:id/convert',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const [reqRow] = await db
          .select()
          .from(advertisementRequests)
          .where(eq(advertisementRequests.id, id))
          .limit(1);

        if (!reqRow) return res.status(404).json({ error: 'الطلب غير موجود' });

        const allCats = await db
          .select()
          .from(categories)
          .orderBy(asc(categories.sortOrder));

        if (allCats.length === 0) {
          return res.status(400).json({ error: 'يرجى إنشاء تصنيف واحد على الأقل قبل التحويل' });
        }

        const matchedCategory = reqRow.categoryName
          ? allCats.find((c) => c.name === reqRow.categoryName || c.slug === reqRow.categoryName)
          : undefined;
        const targetCategory = matchedCategory || allCats[0];

        const typeMap: Record<string, string> = {
          وظيفة: 'job',
          منتج: 'product',
          متجر: 'store',
          عقار: 'real_estate',
          خدمة: 'service',
        };
        const adType = typeMap[reqRow.advertisementType] || 'general';
        const title = `إعلان ${reqRow.customerName} — ${reqRow.advertisementType}`;
        const slug = await generateUniqueAdSlug(title);

        const settingsMap = await getSettingsMap();
        const defaultCurrency = (ALLOWED_CURRENCIES as readonly string[]).includes(
          settingsMap.default_currency || ''
        )
          ? settingsMap.default_currency
          : 'ر.ي';

        const now = new Date();
        const expiresAt =
          reqRow.durationDays && reqRow.durationDays > 0
            ? new Date(now.getTime() + reqRow.durationDays * 86400_000)
            : null;

        const createdAd = await db.transaction(async (tx) => {
          const [ad] = await tx
            .insert(advertisements)
            .values({
              title,
              slug,
              description: reqRow.requestDescription,
              advertisementType: adType,
              categoryId: targetCategory.id,
              mainImage: reqRow.imageUrl || null,
              city: reqRow.city || null,
              currency: defaultCurrency,
              advertiserName: reqRow.customerName,
              contactPhone: reqRow.phone,
              whatsapp: (reqRow.whatsapp || reqRow.phone).replace(/[^0-9]/g, ''),
              isFeatured: Boolean(reqRow.isFeatured),
              status: 'draft',
              startAt: now,
              expiresAt,
              customFields: reqRow.packageName ? { extraNotes: `الباقة: ${reqRow.packageName}` } : {},
            })
            .returning();

          await tx
            .update(advertisementRequests)
            .set({
              status: 'completed',
              convertedAdId: ad.id,
              updatedAt: new Date(),
            })
            .where(eq(advertisementRequests.id, id));

          return ad;
        });

        await logAudit(req.adminUser!.email, 'convert_request_to_ad', 'advertisement_request', id, {
          adId: createdAd.id,
        });

        res.status(201).json({
          ad: createdAd,
          message: 'تم تحويل الطلب إلى مسودة إعلان بنجاح ويمكنك استكمال تفاصيله ونشره الآن.',
        });
      } catch (error) {
        console.error('Convert request error:', error);
        res.status(500).json({ error: 'تعذر تحويل الطلب إلى إعلان' });
      }
    }
  );

  app.delete('/api/admin/requests/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [deleted] = await db
        .delete(advertisementRequests)
        .where(eq(advertisementRequests.id, id))
        .returning({ id: advertisementRequests.id });
      if (!deleted) return res.status(404).json({ error: 'الطلب غير موجود' });
      await logAudit(req.adminUser!.email, 'delete_request', 'advertisement_request', id);
      res.json({ message: 'تم حذف الطلب بنجاح' });
    } catch (error) {
      console.error('Delete request error:', error);
      res.status(500).json({ error: 'تعذر حذف الطلب' });
    }
  });

  // ==========================================
  // ADMIN CONTACT MESSAGES
  // ==========================================
  app.get('/api/admin/messages', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(contactMessages)
        .orderBy(desc(contactMessages.createdAt));
      res.json({ items: rows });
    } catch (error) {
      console.error('Admin messages error:', error);
      res.status(500).json({ error: 'تعذر جلب الرسائل' });
    }
  });

  app.patch('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const isRead = Boolean(req.body?.isRead ?? true);
      const [updated] = await db
        .update(contactMessages)
        .set({ isRead })
        .where(eq(contactMessages.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'الرسالة غير موجودة' });
      res.json({ messageRecord: updated });
    } catch (error) {
      console.error('Update message error:', error);
      res.status(500).json({ error: 'تعذر تحديث الرسالة' });
    }
  });

  app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [deleted] = await db
        .delete(contactMessages)
        .where(eq(contactMessages.id, id))
        .returning({ id: contactMessages.id });
      if (!deleted) return res.status(404).json({ error: 'الرسالة غير موجودة' });
      await logAudit(req.adminUser!.email, 'delete_message', 'contact_message', id);
      res.json({ message: 'تم حذف الرسالة بنجاح' });
    } catch (error) {
      console.error('Delete message error:', error);
      res.status(500).json({ error: 'تعذر حذف الرسالة' });
    }
  });

  // ==========================================
  // ADMIN MANAGEMENT & AUDIT LOGS
  // ==========================================
  app.get('/api/admin/administrators', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: administrators.id,
          fullName: administrators.fullName,
          email: administrators.email,
          role: administrators.role,
          isActive: administrators.isActive,
          createdAt: administrators.createdAt,
        })
        .from(administrators)
        .orderBy(asc(administrators.id));
      res.json({ items: rows });
    } catch (error) {
      console.error('List admins error:', error);
      res.status(500).json({ error: 'تعذر جلب قائمة المدراء' });
    }
  });

  app.post('/api/admin/administrators', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      if (req.adminUser!.role !== 'super_admin') {
        return res.status(403).json({ error: 'إضافة المدراء متاحة فقط للمدير العام' });
      }
      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const role = String(req.body?.role || 'admin');
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      if (fullName.length < 2 || !email.includes('@')) {
        return res.status(400).json({ error: 'يرجى إدخال الاسم والبريد الإلكتروني بشكل صحيح' });
      }
      if (rawPassword && rawPassword.length < 8) {
        return res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 8 أحرف' });
      }
      const [created] = await db
        .insert(administrators)
        .values({
          fullName,
          email,
          passwordHash: rawPassword ? hashPasswordScrypt(rawPassword) : null,
          role: ['super_admin', 'admin', 'editor'].includes(role) ? role : 'admin',
          isActive: true,
        })
        .returning({
          id: administrators.id,
          fullName: administrators.fullName,
          email: administrators.email,
          role: administrators.role,
          isActive: administrators.isActive,
          createdAt: administrators.createdAt,
        });
      await logAudit(req.adminUser!.email, 'add_administrator', 'administrator', created.id, {
        email: created.email,
      });
      res.status(201).json({ administrator: created, message: 'تمت إضافة المدير بنجاح' });
    } catch (error) {
      console.error('Add admin error:', error);
      res.status(500).json({ error: 'تعذر إضافة المدير (ربما البريد مسجل مسبقاً)' });
    }
  });

  app.patch('/api/admin/administrators/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      if (req.adminUser!.role !== 'super_admin') {
        return res.status(403).json({ error: 'تعديل صلاحيات المدراء متاح فقط للمدير العام' });
      }
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف المدير غير صالح' });
      if (id === req.adminUser!.id && req.body?.isActive === false) {
        return res.status(400).json({ error: 'لا يمكنك تعطيل حسابك الحالي' });
      }
      const updates: Record<string, any> = { updatedAt: new Date() };
      if (typeof req.body?.isActive === 'boolean') updates.isActive = req.body.isActive;
      if (typeof req.body?.role === 'string') {
        if (!['super_admin', 'admin', 'editor'].includes(req.body.role)) {
          return res.status(400).json({ error: 'الدور الوظيفي المحدد غير صالح' });
        }
        updates.role = req.body.role;
      }
      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
        updates.fullName = req.body.fullName.trim();
      }
      const [updated] = await db
        .update(administrators)
        .set(updates)
        .where(eq(administrators.id, id))
        .returning({
          id: administrators.id,
          fullName: administrators.fullName,
          email: administrators.email,
          role: administrators.role,
          isActive: administrators.isActive,
        });
      if (!updated) return res.status(404).json({ error: 'الحساب غير موجود' });
      await logAudit(req.adminUser!.email, 'update_administrator', 'administrator', id, updates);
      res.json({ administrator: updated, message: 'تم تحديث بيانات المدير' });
    } catch (error) {
      console.error('Update admin error:', error);
      res.status(500).json({ error: 'تعذر تحديث بيانات المدير' });
    }
  });

  app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(100);
      res.json({ items: rows });
    } catch (error) {
      console.error('Audit logs error:', error);
      res.status(500).json({ error: 'تعذر جلب سجل التدقيق' });
    }
  });

  // ==========================================
  // ADMIN DALEEL AI ASSISTANT TRAINING & CONFIG
  // ==========================================
  app.get('/api/admin/assistant', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      const [config, entries] = await Promise.all([
        getAssistantConfigFromSettings(),
        db
          .select()
          .from(aiTrainingEntries)
          .orderBy(desc(aiTrainingEntries.priority), desc(aiTrainingEntries.id)),
      ]);
      res.json({
        config,
        publicConfig: toPublicAssistantConfig(config),
        entries,
      });
    } catch (error) {
      console.error('Get admin assistant error:', error);
      res.status(500).json({ error: 'تعذر جلب إعدادات وتدريب المساعد دليل' });
    }
  });

  app.put('/api/admin/assistant/config', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = aiAssistantConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات إعدادات المساعد غير صالحة',
        });
      }

      const d = parsed.data;
      const pairs: Array<{ settingKey: string; settingValue: string }> = [
        { settingKey: 'ai_assistant_enabled', settingValue: d.enabled ? 'true' : 'false' },
        { settingKey: 'ai_assistant_name', settingValue: d.name },
        { settingKey: 'ai_assistant_welcome', settingValue: d.welcomeMessage },
        { settingKey: 'ai_assistant_system_prompt', settingValue: d.systemPrompt },
        { settingKey: 'ai_assistant_strict_mode', settingValue: d.strictPlatformOnly ? 'true' : 'false' },
        { settingKey: 'ai_assistant_suggested_questions', settingValue: JSON.stringify(d.suggestedQuestions) },
      ];

      for (const p of pairs) {
        await db
          .insert(settings)
          .values({ settingKey: p.settingKey, settingValue: p.settingValue, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: settings.settingKey,
            set: { settingValue: p.settingValue, updatedAt: new Date() },
          });
      }

      await logAudit(req.adminUser!.email, 'update_ai_assistant_config', 'assistant', 'config', {
        enabled: d.enabled,
        strictPlatformOnly: d.strictPlatformOnly,
      });

      const updated = await getAssistantConfigFromSettings();
      res.json({ config: updated, message: 'تم حفظ إعدادات وتوجيهات تدريب المساعد دليل بنجاح' });
    } catch (error) {
      console.error('Update AI assistant config error:', error);
      res.status(500).json({ error: 'تعذر حفظ إعدادات المساعد دليل' });
    }
  });

  app.post('/api/admin/assistant/training', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = aiTrainingInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات القاعدة التدريبية غير صالحة',
        });
      }

      const d = parsed.data;
      const [created] = await db
        .insert(aiTrainingEntries)
        .values({
          title: d.title,
          category: d.category,
          questionPattern: d.questionPattern || null,
          answerGuidance: d.answerGuidance,
          priority: d.priority,
          isActive: d.isActive,
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_ai_training', 'ai_training', created.id, {
        title: created.title,
        category: created.category,
      });

      res.status(201).json({ item: created, message: 'تمت إضافة قاعدة التدريب للمساعد دليل بنجاح' });
    } catch (error) {
      console.error('Create AI training error:', error);
      res.status(500).json({ error: 'تعذر إضافة قاعدة التدريب' });
    }
  });

  app.patch('/api/admin/assistant/training/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف القاعدة غير صالح' });

      const parsed = aiTrainingInputSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات التعديل غير صالحة',
        });
      }

      const d = parsed.data;
      const updates: Record<string, any> = { updatedAt: new Date() };
      if (d.title !== undefined) updates.title = d.title;
      if (d.category !== undefined) updates.category = d.category;
      if (d.questionPattern !== undefined) updates.questionPattern = d.questionPattern || null;
      if (d.answerGuidance !== undefined) updates.answerGuidance = d.answerGuidance;
      if (d.priority !== undefined) updates.priority = d.priority;
      if (d.isActive !== undefined) updates.isActive = d.isActive;

      const [updated] = await db
        .update(aiTrainingEntries)
        .set(updates)
        .where(eq(aiTrainingEntries.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'قاعدة التدريب غير موجودة' });

      await logAudit(req.adminUser!.email, 'update_ai_training', 'ai_training', id, {
        title: updated.title,
      });

      res.json({ item: updated, message: 'تم تحديث قاعدة التدريب بنجاح' });
    } catch (error) {
      console.error('Update AI training error:', error);
      res.status(500).json({ error: 'تعذر تحديث قاعدة التدريب' });
    }
  });

  app.delete('/api/admin/assistant/training/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف القاعدة غير صالح' });

      const [deleted] = await db
        .delete(aiTrainingEntries)
        .where(eq(aiTrainingEntries.id, id))
        .returning({ id: aiTrainingEntries.id, title: aiTrainingEntries.title });

      if (!deleted) return res.status(404).json({ error: 'قاعدة التدريب غير موجودة' });

      await logAudit(req.adminUser!.email, 'delete_ai_training', 'ai_training', id, {
        title: deleted.title,
      });

      res.json({ message: 'تم حذف قاعدة التدريب بنجاح' });
    } catch (error) {
      console.error('Delete AI training error:', error);
      res.status(500).json({ error: 'تعذر حذف قاعدة التدريب' });
    }
  });

  app.post('/api/admin/assistant/test', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = publicAssistantChatSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'يرجى إدخال سؤال للتجربة',
        });
      }

      const result = await runDaleelAssistant({
        message: parsed.data.message,
        history: parsed.data.history,
        context: parsed.data.context,
        allowWhenDisabled: true,
      });

      res.json(result);
    } catch (error: any) {
      if (error instanceof AssistantApiError) {
        return res.status(error.status).json({
          error: error.message,
          detail: error.adminDetail || undefined,
        });
      }
      console.error('Admin test AI assistant error:', error);
      res.status(500).json({ error: 'تعذر تشغيل اختبار المساعد دليل' });
    }
  });

  // ==========================================
  // ADMIN NOTIFICATIONS MANAGEMENT & BROADCAST
  // ==========================================
  app.get('/api/admin/notifications', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const items = await db
        .select()
        .from(notifications)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(60);
      res.json({
        serverNow: new Date().toISOString(),
        items,
      });
    } catch (error) {
      console.error('Admin notifications list error:', error);
      res.status(500).json({ error: 'تعذر جلب سجل الإشعارات' });
    }
  });

  app.post('/api/admin/notifications', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = notificationInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات الإشعار غير صالحة',
        });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(notifications)
        .values({
          recipientType: d.recipientType,
          notificationType: d.notificationType,
          title: d.title,
          body: d.body,
          linkUrl: d.linkUrl || null,
          playSound: d.playSound,
          isActive: d.isActive,
        })
        .returning();

      await logAudit(req.adminUser!.email, 'create_notification', 'notification', created.id, {
        recipientType: created.recipientType,
        title: created.title,
      });

      res.status(201).json({ item: created, message: 'تم إرسال الإشعار بنجاح' });
    } catch (error) {
      console.error('Create notification error:', error);
      res.status(500).json({ error: 'تعذر إرسال الإشعار' });
    }
  });

  app.patch('/api/admin/notifications/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف الإشعار غير صالح' });
      const updates: Record<string, any> = {};
      if (typeof req.body?.isActive === 'boolean') updates.isActive = req.body.isActive;
      if (typeof req.body?.playSound === 'boolean') updates.playSound = req.body.playSound;
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'لا توجد بيانات للتحديث' });
      }
      const [updated] = await db
        .update(notifications)
        .set(updates)
        .where(eq(notifications.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'الإشعار غير موجود' });
      res.json({ item: updated, message: 'تم تحديث حالة الإشعار' });
    } catch (error) {
      console.error('Update notification error:', error);
      res.status(500).json({ error: 'تعذر تحديث الإشعار' });
    }
  });

  app.delete('/api/admin/notifications/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'معرف الإشعار غير صالح' });
      const [deleted] = await db
        .delete(notifications)
        .where(eq(notifications.id, id))
        .returning({ id: notifications.id });
      if (!deleted) return res.status(404).json({ error: 'الإشعار غير موجود' });
      await logAudit(req.adminUser!.email, 'delete_notification', 'notification', id);
      res.json({ message: 'تم حذف الإشعار' });
    } catch (error) {
      console.error('Delete notification error:', error);
      res.status(500).json({ error: 'تعذر حذف الإشعار' });
    }
  });

  // Register Customer Accounts, Paid Packages, Manual Payments & 2+1 Moderation Routes
  registerCustomerRoutes(app);

  // Register DALEEL Mascot & Event-Based Emotion Engine Routes
  registerMascotRoutes(app);
}
