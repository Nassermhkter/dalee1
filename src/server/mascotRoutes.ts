import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { eq, sql } from 'drizzle-orm';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  auditLogs,
  mascotEventRules,
  mascotExpressions,
  mascotSettings,
  mediaFiles,
} from '../db/schema.ts';
import { type AuthRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import {
  FRONTEND_ALLOWED_MASCOT_EVENTS,
  MASCOT_CATALOG_EVENTS,
  getDraftMascotState,
  getPublishedMascotBundle,
  getRecentMascotLogs,
  markMascotDraftDirty,
  publishMascotChanges,
  recordMascotEventLog,
  sanitizeSvgMarkup,
} from './mascot.ts';

const mascotAssetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const publicEventRateMap = new Map<string, { count: number; resetAt: number }>();

function checkPublicMascotEventRate(ip: string): boolean {
  const now = Date.now();
  const entry = publicEventRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    publicEventRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 90) return false;
  entry.count += 1;
  return true;
}

const mascotSettingsSchema = z.object({
  enabled: z.boolean(),
  floatingButtonEnabled: z.boolean(),
  defaultExpression: z.string().trim().min(1).max(60),
  idleExpression: z.string().trim().min(1).max(60),
  welcomeExpression: z.string().trim().min(1).max(60),
  thinkingExpression: z.string().trim().min(1).max(60),
  animationEnabled: z.boolean(),
  animationSpeed: z.enum(['slow', 'normal', 'fast']),
  mascotSize: z.enum(['sm', 'md', 'lg']),
  mobileVisibility: z.boolean(),
  desktopVisibility: z.boolean(),
  greetingText: z.string().trim().min(1).max(300),
  buttonPosition: z.enum(['bottom_left', 'bottom_right']),
});

const expressionCreateSchema = z.object({
  nameAr: z.string().trim().min(1, 'يرجى كتابة الاسم العربي للتعبير').max(80),
  identifier: z
    .string()
    .trim()
    .min(2, 'المعرف الداخلي قصير جداً')
    .max(60)
    .regex(/^[a-z0-9_]+$/, 'المعرف الداخلي يجب أن يكون حروفاً إنجليزية صغيرة وأرقام و _ فقط'),
  imagePath: z.string().trim().min(1, 'يرجى رفع أو اختيار صورة التعبير').max(500),
  active: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(999).optional().default(50),
});

const expressionUpdateSchema = z.object({
  nameAr: z.string().trim().min(1).max(80).optional(),
  identifier: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_]+$/)
    .optional(),
  imagePath: z.string().trim().min(1).max(500).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

const ruleConditionSchema = z
  .object({
    routePrefix: z.string().trim().max(120).optional(),
    onlyFirstVisit: z.boolean().optional(),
    requireAuth: z.boolean().optional(),
    untilFinished: z.boolean().optional(),
    inactivitySeconds: z.number().int().min(5).max(3600).optional(),
  })
  .optional()
  .default({});

const eventRuleSchema = z.object({
  ruleName: z.string().trim().min(2, 'يرجى كتابة اسم القاعدة').max(120),
  eventKey: z
    .string()
    .trim()
    .min(2, 'يرجى تحديد مفتاح الحدث')
    .max(80)
    .regex(/^[a-z0-9_]+$/, 'مفتاح الحدث يجب أن يكون بالإنجليزية الصغيرة و _ فقط'),
  expressionId: z.number().int().positive(),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  duration: z.number().int().min(0).max(120_000),
  cooldown: z.number().int().min(0).max(600_000),
  conditionConfig: ruleConditionSchema,
  customMessage: z.string().trim().max(260).nullable().optional(),
  active: z.boolean().optional().default(true),
});

function isSafeImagePath(url: string): boolean {
  if (!url) return false;
  if (
    url.startsWith('/mascots/') ||
    url.startsWith('/api/media/') ||
    url.startsWith('/assets/')
  ) {
    return !url.includes('..');
  }
  return false;
}

export function registerMascotRoutes(app: Express): void {
  // Public published mascot configuration
  app.get('/api/public/mascot', async (_req: Request, res: Response) => {
    try {
      const bundle = await getPublishedMascotBundle();
      res.json(bundle);
    } catch (error) {
      console.error('Public mascot fetch error:', error);
      res.status(500).json({ error: 'تعذر تحميل إعدادات شخصية دليل' });
    }
  });

  // Public frontend-permitted event telemetry (no PII, strict eventKey allowlist)
  app.post('/api/public/mascot/events', async (req: Request, res: Response) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkPublicMascotEventRate(ip)) {
        return res.status(429).json({ error: 'تم تجاوز حد تسجيل الأحداث المؤقت' });
      }
      const eventKey = typeof req.body?.eventKey === 'string' ? req.body.eventKey.trim() : '';
      if (!eventKey || !FRONTEND_ALLOWED_MASCOT_EVENTS.has(eventKey)) {
        return res.status(400).json({ error: 'حدث غير مصرح بتسجيله من الواجهة العامة' });
      }
      await recordMascotEventLog({
        eventKey,
        source: 'frontend',
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Public mascot event error:', error);
      res.status(500).json({ error: 'تعذر تسجيل الحدث' });
    }
  });

  // Admin: Get full Mascot Control Center state (draft + published snapshot + logs)
  app.get('/api/admin/mascot', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [draft, publishedBundle, recentLogs] = await Promise.all([
        getDraftMascotState(),
        getPublishedMascotBundle(),
        getRecentMascotLogs(40),
      ]);
      res.json({
        ...draft,
        publishedBundle,
        recentLogs,
        catalogEvents: MASCOT_CATALOG_EVENTS,
      });
    } catch (error) {
      console.error('Admin mascot load error:', error);
      res.status(500).json({ error: 'تعذر تحميل مركز التحكم بشخصية دليل' });
    }
  });

  // Admin: Save general settings (Draft mode until Publish)
  app.put(
    '/api/admin/mascot/settings',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const parsed = mascotSettingsSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات الإعدادات غير صالحة',
          });
        }

        const draft = await getDraftMascotState();
        const exprIdentifiers = new Set(draft.expressions.map((e) => e.identifier));
        for (const key of [
          parsed.data.defaultExpression,
          parsed.data.idleExpression,
          parsed.data.welcomeExpression,
          parsed.data.thinkingExpression,
        ]) {
          if (!exprIdentifiers.has(key)) {
            return res.status(400).json({ error: `التعبير المحدد غير موجود: ${key}` });
          }
        }

        const now = new Date();
        if (draft.settings.id) {
          await db
            .update(mascotSettings)
            .set({
              enabled: parsed.data.enabled,
              floatingButtonEnabled: parsed.data.floatingButtonEnabled,
              defaultExpression: parsed.data.defaultExpression,
              idleExpression: parsed.data.idleExpression,
              welcomeExpression: parsed.data.welcomeExpression,
              thinkingExpression: parsed.data.thinkingExpression,
              animationEnabled: parsed.data.animationEnabled,
              animationSpeed: parsed.data.animationSpeed,
              mascotSize: parsed.data.mascotSize,
              mobileVisibility: parsed.data.mobileVisibility,
              desktopVisibility: parsed.data.desktopVisibility,
              greetingText: parsed.data.greetingText,
              buttonPosition: parsed.data.buttonPosition,
              hasUnpublishedChanges: true,
              updatedBy: req.adminUser!.email,
              updatedAt: now,
            })
            .where(eq(mascotSettings.id, draft.settings.id));
        }

        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'update_mascot_settings',
          entityType: 'mascot_settings',
          entityId: String(draft.settings.id || 1),
          details: parsed.data,
        });

        const updated = await getDraftMascotState();
        res.json({ settings: updated.settings });
      } catch (error) {
        console.error('Update mascot settings error:', error);
        res.status(500).json({ error: 'تعذر حفظ إعدادات الشخصية' });
      }
    }
  );

  // Admin: Upload mascot expression asset (PNG, WebP, GIF, or sanitized SVG)
  app.post(
    '/api/admin/mascot/upload-asset',
    requireAuth,
    requireAdmin,
    mascotAssetUpload.single('image'),
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: 'يرجى اختيار ملف صورة للتعبير' });
        }

        const origName = (req.file.originalname || '').toLowerCase();
        const declaredMime = (req.file.mimetype || '').toLowerCase();
        const isSvgAttempt =
          declaredMime === 'image/svg+xml' ||
          origName.endsWith('.svg') ||
          req.file.buffer.toString('utf8', 0, Math.min(256, req.file.buffer.length)).includes('<svg');

        if (isSvgAttempt) {
          const rawSvg = req.file.buffer.toString('utf8');
          let sanitized: string;
          try {
            sanitized = sanitizeSvgMarkup(rawSvg);
          } catch (svgErr: any) {
            return res.status(400).json({ error: svgErr?.message || 'ملف SVG مرفوض أمنياً' });
          }

          const svgBuf = Buffer.from(sanitized, 'utf8');
          const [stored] = await db
            .insert(mediaFiles)
            .values({
              filename: `mascot-${Date.now()}.svg`,
              mimeType: 'image/svg+xml',
              dataBase64: svgBuf.toString('base64'),
              sizeBytes: svgBuf.length,
            })
            .returning({ id: mediaFiles.id });

          const url = `/api/media/${stored.id}.svg`;
          await db.insert(auditLogs).values({
            adminEmail: req.adminUser!.email,
            action: 'upload_mascot_svg',
            entityType: 'mascot_asset',
            entityId: String(stored.id),
            details: { sizeBytes: svgBuf.length },
          });

          return res.status(201).json({
            url,
            mimeType: 'image/svg+xml',
            sizeBytes: svgBuf.length,
            width: 360,
            height: 380,
          });
        }

        const metadata = await sharp(req.file.buffer).metadata().catch(() => null);
        if (!metadata || !metadata.format || !['png', 'webp', 'gif'].includes(metadata.format)) {
          return res.status(400).json({
            error: 'نوع الملف غير مدعوم للشخصية. يُسمح بـ PNG و WebP و GIF و SVG المعقم فقط.',
          });
        }

        const w = metadata.width || 0;
        const h = metadata.height || 0;
        if (w < 48 || h < 48 || w > 2400 || h > 2400) {
          return res.status(400).json({
            error: 'أبعاد الصورة غير مناسبة (يجب أن تكون بين 48×48 و 2400×2400 بكسل).',
          });
        }

        // Preserve animated GIF / animated WebP in PostgreSQL mediaFiles
        if (metadata.format === 'gif' || (metadata.format === 'webp' && (metadata.pages ?? 1) > 1)) {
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

          await db.insert(auditLogs).values({
            adminEmail: req.adminUser!.email,
            action: 'upload_mascot_animated',
            entityType: 'mascot_asset',
            entityId: String(storedAnimated.id),
            details: { mimeType, sizeBytes: req.file.buffer.length, width: w, height: h },
          });

          return res.status(201).json({
            url,
            mimeType,
            sizeBytes: req.file.buffer.length,
            width: w,
            height: h,
          });
        }

        // Normalize raster PNG/WebP preserving alpha transparency inside 512x512 RGBA PNG
        const optimizedPng = await sharp(req.file.buffer)
          .rotate()
          .ensureAlpha()
          .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
          .png({ compressionLevel: 9 })
          .toBuffer();

        const optMeta = await sharp(optimizedPng).metadata();

        const [stored] = await db
          .insert(mediaFiles)
          .values({
            filename: `mascot-${Date.now()}.png`,
            mimeType: 'image/png',
            dataBase64: optimizedPng.toString('base64'),
            sizeBytes: optimizedPng.length,
          })
          .returning({ id: mediaFiles.id });

        const url = `/api/media/${stored.id}.png`;
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'upload_mascot_png',
          entityType: 'mascot_asset',
          entityId: String(stored.id),
          details: {
            mimeType: 'image/png',
            sizeBytes: optimizedPng.length,
            width: optMeta.width,
            height: optMeta.height,
          },
        });

        res.status(201).json({
          url,
          mimeType: 'image/png',
          sizeBytes: optimizedPng.length,
          width: optMeta.width || w,
          height: optMeta.height || h,
        });
      } catch (error) {
        console.error('Mascot asset upload error:', error);
        res.status(500).json({ error: 'تعذر معالجة وحفظ أصل الشخصية' });
      }
    }
  );

  // Admin: Create new expression
  app.post(
    '/api/admin/mascot/expressions',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const parsed = expressionCreateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات التعبير غير صالحة',
          });
        }
        if (!isSafeImagePath(parsed.data.imagePath)) {
          return res.status(400).json({ error: 'مسار الصورة غير مصرح به، يرجى رفع الصورة من الجهاز' });
        }

        const existing = await db
          .select({ id: mascotExpressions.id })
          .from(mascotExpressions)
          .where(eq(mascotExpressions.identifier, parsed.data.identifier))
          .limit(1);
        if (existing.length > 0) {
          return res.status(409).json({ error: 'يوجد تعبير بنفس المعرف الداخلي مسبقاً' });
        }

        const [created] = await db
          .insert(mascotExpressions)
          .values({
            nameAr: parsed.data.nameAr,
            identifier: parsed.data.identifier,
            imagePath: parsed.data.imagePath,
            active: parsed.data.active,
            isSystem: false,
            sortOrder: parsed.data.sortOrder,
          })
          .returning();

        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'create_mascot_expression',
          entityType: 'mascot_expression',
          entityId: String(created.id),
          details: { identifier: created.identifier, nameAr: created.nameAr },
        });

        res.status(201).json({ expression: created });
      } catch (error) {
        console.error('Create mascot expression error:', error);
        res.status(500).json({ error: 'تعذر إضافة التعبير الجديد' });
      }
    }
  );

  // Admin: Update / replace image / toggle expression
  app.patch(
    '/api/admin/mascot/expressions/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'معرف التعبير غير صالح' });
        }

        const parsed = expressionUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات التحديث غير صالحة',
          });
        }

        const [existing] = await db
          .select()
          .from(mascotExpressions)
          .where(eq(mascotExpressions.id, id))
          .limit(1);
        if (!existing) {
          return res.status(404).json({ error: 'التعبير غير موجود' });
        }

        if (parsed.data.imagePath !== undefined && !isSafeImagePath(parsed.data.imagePath)) {
          return res.status(400).json({ error: 'مسار الصورة غير صالح' });
        }

        if (
          parsed.data.identifier &&
          parsed.data.identifier !== existing.identifier &&
          existing.isSystem
        ) {
          return res.status(400).json({ error: 'لا يمكن تغيير المعرف الداخلي للتعابير الأساسية' });
        }

        if (parsed.data.identifier && parsed.data.identifier !== existing.identifier) {
          const dup = await db
            .select({ id: mascotExpressions.id })
            .from(mascotExpressions)
            .where(eq(mascotExpressions.identifier, parsed.data.identifier))
            .limit(1);
          if (dup.length > 0) {
            return res.status(409).json({ error: 'المعرف الداخلي مستخدم لتعبير آخر' });
          }
        }

        const [updated] = await db
          .update(mascotExpressions)
          .set({
            ...(parsed.data.nameAr !== undefined ? { nameAr: parsed.data.nameAr } : {}),
            ...(parsed.data.identifier !== undefined ? { identifier: parsed.data.identifier } : {}),
            ...(parsed.data.imagePath !== undefined ? { imagePath: parsed.data.imagePath } : {}),
            ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
            ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
            updatedAt: new Date(),
          })
          .where(eq(mascotExpressions.id, id))
          .returning();

        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'update_mascot_expression',
          entityType: 'mascot_expression',
          entityId: String(id),
          details: parsed.data,
        });

        res.json({ expression: updated });
      } catch (error) {
        console.error('Update mascot expression error:', error);
        res.status(500).json({ error: 'تعذر تحديث التعبير' });
      }
    }
  );

  // Admin: Delete custom expression safely
  app.delete(
    '/api/admin/mascot/expressions/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'معرف التعبير غير صالح' });
        }

        const [existing] = await db
          .select()
          .from(mascotExpressions)
          .where(eq(mascotExpressions.id, id))
          .limit(1);
        if (!existing) {
          return res.status(404).json({ error: 'التعبير غير موجود' });
        }
        if (existing.isSystem) {
          return res.status(400).json({
            error: 'لا يمكن حذف التعابير الأساسية للنظام، يمكنك تعطيلها أو استبدال صورتها فقط.',
          });
        }

        const [sRow] = await db.select().from(mascotSettings).limit(1);
        if (
          sRow &&
          [
            sRow.defaultExpression,
            sRow.idleExpression,
            sRow.welcomeExpression,
            sRow.thinkingExpression,
          ].includes(existing.identifier)
        ) {
          return res.status(400).json({
            error: 'هذا التعبير معين حالياً ضمن الإعدادات الأساسية؛ يرجى تغييره أولاً قبل الحذف.',
          });
        }

        const linkedRules = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(mascotEventRules)
          .where(eq(mascotEventRules.expressionId, id));
        if ((linkedRules[0]?.count || 0) > 0) {
          return res.status(400).json({
            error: 'هذا التعبير مرتبط بقواعد أحداث قائمة؛ يرجى تعديل القواعد أولاً.',
          });
        }

        await db.delete(mascotExpressions).where(eq(mascotExpressions.id, id));
        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'delete_mascot_expression',
          entityType: 'mascot_expression',
          entityId: String(id),
          details: { identifier: existing.identifier, nameAr: existing.nameAr },
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('Delete mascot expression error:', error);
        res.status(500).json({ error: 'تعذر حذف التعبير' });
      }
    }
  );

  // Admin: Create event rule
  app.post(
    '/api/admin/mascot/rules',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const parsed = eventRuleSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات قاعدة الحدث غير صالحة',
          });
        }

        const [expr] = await db
          .select({ id: mascotExpressions.id })
          .from(mascotExpressions)
          .where(eq(mascotExpressions.id, parsed.data.expressionId))
          .limit(1);
        if (!expr) {
          return res.status(400).json({ error: 'التعبير المحدد غير موجود' });
        }

        const [created] = await db
          .insert(mascotEventRules)
          .values({
            ruleName: parsed.data.ruleName,
            eventKey: parsed.data.eventKey,
            expressionId: parsed.data.expressionId,
            priority: parsed.data.priority,
            duration: parsed.data.duration,
            cooldown: parsed.data.cooldown,
            conditionConfig: (parsed.data.conditionConfig || {}) as Record<string, unknown>,
            customMessage: parsed.data.customMessage?.trim() || null,
            active: parsed.data.active,
            isCustom: true,
          })
          .returning();

        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'create_mascot_rule',
          entityType: 'mascot_event_rule',
          entityId: String(created.id),
          details: { eventKey: created.eventKey, priority: created.priority },
        });

        res.status(201).json({ rule: created });
      } catch (error) {
        console.error('Create mascot rule error:', error);
        res.status(500).json({ error: 'تعذر إضافة قاعدة الحدث' });
      }
    }
  );

  // Admin: Update event rule
  app.patch(
    '/api/admin/mascot/rules/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'معرف القاعدة غير صالح' });
        }

        const parsed = eventRuleSchema.partial().safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات تعديل القاعدة غير صالحة',
          });
        }

        const [existing] = await db
          .select()
          .from(mascotEventRules)
          .where(eq(mascotEventRules.id, id))
          .limit(1);
        if (!existing) {
          return res.status(404).json({ error: 'القاعدة غير موجودة' });
        }

        if (parsed.data.expressionId !== undefined) {
          const [expr] = await db
            .select({ id: mascotExpressions.id })
            .from(mascotExpressions)
            .where(eq(mascotExpressions.id, parsed.data.expressionId))
            .limit(1);
          if (!expr) {
            return res.status(400).json({ error: 'التعبير المحدد غير موجود' });
          }
        }

        const [updated] = await db
          .update(mascotEventRules)
          .set({
            ...(parsed.data.ruleName !== undefined ? { ruleName: parsed.data.ruleName } : {}),
            ...(parsed.data.eventKey !== undefined ? { eventKey: parsed.data.eventKey } : {}),
            ...(parsed.data.expressionId !== undefined
              ? { expressionId: parsed.data.expressionId }
              : {}),
            ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
            ...(parsed.data.duration !== undefined ? { duration: parsed.data.duration } : {}),
            ...(parsed.data.cooldown !== undefined ? { cooldown: parsed.data.cooldown } : {}),
            ...(parsed.data.conditionConfig !== undefined
              ? { conditionConfig: parsed.data.conditionConfig as Record<string, unknown> }
              : {}),
            ...(parsed.data.customMessage !== undefined
              ? { customMessage: parsed.data.customMessage?.trim() || null }
              : {}),
            ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
            updatedAt: new Date(),
          })
          .where(eq(mascotEventRules.id, id))
          .returning();

        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'update_mascot_rule',
          entityType: 'mascot_event_rule',
          entityId: String(id),
          details: parsed.data,
        });

        res.json({ rule: updated });
      } catch (error) {
        console.error('Update mascot rule error:', error);
        res.status(500).json({ error: 'تعذر تحديث قاعدة الحدث' });
      }
    }
  );

  // Admin: Delete custom event rule
  app.delete(
    '/api/admin/mascot/rules/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'معرف القاعدة غير صالح' });
        }

        const [existing] = await db
          .select()
          .from(mascotEventRules)
          .where(eq(mascotEventRules.id, id))
          .limit(1);
        if (!existing) {
          return res.status(404).json({ error: 'القاعدة غير موجودة' });
        }
        if (!existing.isCustom) {
          return res.status(400).json({
            error: 'لا يمكن حذف القاعدة الأساسية للمنصة، يمكنك تعطيلها بدلاً من ذلك.',
          });
        }

        await db.delete(mascotEventRules).where(eq(mascotEventRules.id, id));
        await markMascotDraftDirty(req.adminUser!.email);
        await db.insert(auditLogs).values({
          adminEmail: req.adminUser!.email,
          action: 'delete_mascot_rule',
          entityType: 'mascot_event_rule',
          entityId: String(id),
          details: { ruleName: existing.ruleName, eventKey: existing.eventKey },
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('Delete mascot rule error:', error);
        res.status(500).json({ error: 'تعذر حذف القاعدة' });
      }
    }
  );

  // Admin: Test an event rule before publishing
  app.post(
    '/api/admin/mascot/rules/:id/test',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'معرف القاعدة غير صالح' });
        }

        const [rule] = await db
          .select({
            id: mascotEventRules.id,
            ruleName: mascotEventRules.ruleName,
            eventKey: mascotEventRules.eventKey,
            expressionId: mascotEventRules.expressionId,
            priority: mascotEventRules.priority,
            duration: mascotEventRules.duration,
            cooldown: mascotEventRules.cooldown,
            customMessage: mascotEventRules.customMessage,
            expressionIdentifier: mascotExpressions.identifier,
            expressionNameAr: mascotExpressions.nameAr,
            expressionImagePath: mascotExpressions.imagePath,
          })
          .from(mascotEventRules)
          .leftJoin(mascotExpressions, eq(mascotEventRules.expressionId, mascotExpressions.id))
          .where(eq(mascotEventRules.id, id))
          .limit(1);

        if (!rule) {
          return res.status(404).json({ error: 'القاعدة غير موجودة' });
        }

        await recordMascotEventLog({
          eventKey: rule.eventKey,
          expressionId: rule.expressionId,
          priority: (['critical', 'high', 'medium', 'low'].includes(rule.priority)
            ? rule.priority
            : 'low') as any,
          source: 'admin_test',
        });

        res.json({ ok: true, previewRule: rule });
      } catch (error) {
        console.error('Test mascot rule error:', error);
        res.status(500).json({ error: 'تعذر اختبار القاعدة' });
      }
    }
  );

  // Admin: Publish draft mascot settings/expressions/rules to live public platform
  app.post(
    '/api/admin/mascot/publish',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const publishedBundle = await publishMascotChanges(req.adminUser!.email);
        res.json({ ok: true, publishedBundle });
      } catch (error) {
        console.error('Publish mascot error:', error);
        res.status(500).json({ error: 'تعذر نشر إعدادات شخصية دليل' });
      }
    }
  );
}
