import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  advertisementCredits,
  advertisementEditHistory,
  advertisementEditRequests,
  advertisementImages,
  advertisementReviews,
  advertisements,
  auditLogs,
  categories,
  creditTransactions,
  customers,
  customerActivityLogs,
  customerNotifications,
  customerViolations,
  mediaFiles,
  notifications,
  packagePurchases,
  packages,
  paymentTransactions,
  settings,
} from '../db/schema.ts';
import { recordMascotEventLog } from './mascot.ts';
import {
  type AuthRequest,
  type CustomerAuthRequest,
  clearCustomerSessionCookie,
  createCustomerToken,
  hashPasswordScrypt,
  hashSha256Hex,
  requireActiveCustomer,
  requireAdmin,
  requireAuth,
  requireCustomerAuth,
  setCustomerSessionCookie,
  verifyPasswordScrypt,
} from '../middleware/auth.ts';
import { syncExpiredAdvertisements } from './expiry.ts';
import { DEFAULT_PAYMENT_METHODS_CONFIG, ensureInitialData } from './seed.ts';
import {
  adminAdReviewSchema,
  adminCustomerStatusSchema,
  adminCustomerViolationSchema,
  adminEditRequestReviewSchema,
  adminPaymentReviewSchema,
  createArabicSlug,
  customerAdInputSchema,
  customerChangePasswordSchema,
  customerEditRequestInputSchema,
  customerForgotPasswordSchema,
  customerLoginSchema,
  customerProfileUpdateSchema,
  customerRegisterSchema,
  customerResetPasswordSchema,
  packageInputSchema,
  packagePurchaseInputSchema,
  paymentMethodsConfigSchema,
  paymentProofUploadSchema,
  validateCustomFields,
} from './validation.ts';

const customerImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 6 * 1024 * 1024, // 6MB max for customer images & payment proofs
    files: 1,
  },
});

const customerAuthAttempts = new Map<string, { count: number; resetAt: number }>();

function checkCustomerAuthRateLimit(key: string, maxAttempts = 15): boolean {
  const now = Date.now();
  const entry = customerAuthAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    customerAuthAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= maxAttempts) return false;
  entry.count += 1;
  return true;
}

const customerUploadRateMap = new Map<number, { count: number; resetAt: number }>();

function checkCustomerUploadRateLimit(customerId: number): boolean {
  const now = Date.now();
  const entry = customerUploadRateMap.get(customerId);
  if (!entry || entry.resetAt <= now) {
    customerUploadRateMap.set(customerId, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 40) return false;
  entry.count += 1;
  return true;
}

function normalizePhoneDigits(raw: string | null | undefined): string {
  return (raw || '').replace(/[^0-9]/g, '');
}

async function logAdminAudit(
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
    console.error('Admin audit log error:', err);
  }
}

async function logCustomerActivity(
  customerId: number,
  action: string,
  entityType: string,
  entityId?: string | number | null,
  details?: Record<string, unknown>,
  ipAddress?: string | null
) {
  try {
    await db.insert(customerActivityLogs).values({
      customerId,
      action,
      entityType,
      entityId: entityId != null ? String(entityId) : null,
      details: details ?? {},
      ipAddress: ipAddress || null,
    });
  } catch (err) {
    console.error('Customer activity log error:', err);
  }
}

async function notifyCustomer(
  customerId: number,
  type: string,
  title: string,
  body: string,
  linkUrl?: string | null
) {
  try {
    await db.insert(customerNotifications).values({
      customerId,
      type,
      title: title.slice(0, 200),
      body: body.slice(0, 2000),
      linkUrl: linkUrl || '/dashboard',
      isRead: false,
      playSound: true,
    });
  } catch (err) {
    console.error('Customer notification insert error:', err);
  }
}

async function notifyAdmins(
  notificationType: 'ad_new' | 'offer_new' | 'request_new' | 'message_new' | 'announcement',
  title: string,
  body: string,
  linkUrl = '/admin'
) {
  try {
    await db.insert(notifications).values({
      recipientType: 'admin',
      notificationType,
      title: title.slice(0, 200),
      body: body.slice(0, 2000),
      linkUrl,
      playSound: true,
      isActive: true,
    });
  } catch (err) {
    console.error('Admin notification insert error:', err);
  }
}

async function getPaymentMethodsConfig() {
  const rows = await db
    .select()
    .from(settings)
    .where(eq(settings.settingKey, 'payment_methods_config'))
    .limit(1);

  if (rows.length === 0) return DEFAULT_PAYMENT_METHODS_CONFIG;
  try {
    const parsed = paymentMethodsConfigSchema.safeParse(JSON.parse(rows[0].settingValue));
    return parsed.success ? parsed.data : DEFAULT_PAYMENT_METHODS_CONFIG;
  } catch {
    return DEFAULT_PAYMENT_METHODS_CONFIG;
  }
}

async function generateUniqueCustomerAdSlug(baseText: string, excludeId?: number): Promise<string> {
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

function buildAdSnapshot(ad: {
  title: string;
  description: string;
  advertisementType: string;
  categoryId: number;
  mainImage: string | null;
  price: string | null;
  oldPrice: string | null;
  currency: string;
  city: string | null;
  location: string | null;
  advertiserName: string | null;
  contactPhone: string | null;
  whatsapp: string | null;
  externalUrl: string | null;
  customFields: Record<string, unknown>;
  status: string;
}) {
  return {
    title: ad.title,
    description: ad.description,
    advertisementType: ad.advertisementType,
    categoryId: ad.categoryId,
    mainImage: ad.mainImage,
    price: ad.price,
    oldPrice: ad.oldPrice,
    currency: ad.currency,
    city: ad.city,
    location: ad.location,
    advertiserName: ad.advertiserName,
    contactPhone: ad.contactPhone,
    whatsapp: ad.whatsapp,
    externalUrl: ad.externalUrl,
    customFields: ad.customFields,
    status: ad.status,
  };
}

export function registerCustomerRoutes(app: Express) {
  // ==========================================
  // PUBLIC PACKAGES & PAYMENT INSTRUCTIONS
  // ==========================================
  app.get('/api/public/packages', async (_req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const [items, paymentMethods, defaultCurrencyRow] = await Promise.all([
        db
          .select()
          .from(packages)
          .where(and(eq(packages.isActive, true), eq(packages.isArchived, false)))
          .orderBy(asc(packages.sortOrder), asc(packages.id)),
        getPaymentMethodsConfig(),
        db
          .select()
          .from(settings)
          .where(eq(settings.settingKey, 'default_currency'))
          .limit(1),
      ]);

      res.json({
        items,
        paymentMethods,
        defaultCurrency: defaultCurrencyRow[0]?.settingValue || 'ر.س',
      });
    } catch (error) {
      console.error('Public packages error:', error);
      res.status(500).json({ error: 'تعذر جلب الباقات الإعلانية حالياً' });
    }
  });

  // ==========================================
  // CUSTOMER AUTHENTICATION (EMAIL + PASSWORD ONLY)
  // ==========================================
  app.post('/api/customer/auth/register', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const ip = req.ip || 'unknown';
      if (!checkCustomerAuthRateLimit(`reg:${ip}`, 12)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد المسموح لإنشاء الحسابات، يرجى المحاولة بعد 15 دقيقة.',
        });
      }

      const parsed = customerRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات التسجيل غير مكتملة',
        });
      }

      const d = parsed.data;
      const normalizedEmail = d.email.trim().toLowerCase();
      const phoneNormalized = normalizePhoneDigits(d.phone);

      const [existingEmail, existingPhone] = await Promise.all([
        db
          .select({ id: customers.id })
          .from(customers)
          .where(sql`LOWER(${customers.email}) = ${normalizedEmail}`)
          .limit(1),
        db
          .select({ id: customers.id })
          .from(customers)
          .where(eq(customers.phoneNormalized, phoneNormalized))
          .limit(1),
      ]);

      if (existingEmail.length > 0) {
        return res.status(409).json({ error: 'البريد الإلكتروني مسجل مسبقاً في المنصة' });
      }
      if (existingPhone.length > 0) {
        return res.status(409).json({ error: 'رقم الجوال مسجل مسبقاً لحساب آخر' });
      }

      const verifyCode = String(crypto.randomInt(100000, 999999));
      const passwordHash = hashPasswordScrypt(d.password);
      const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const [created] = await db
        .insert(customers)
        .values({
          fullName: d.fullName.trim(),
          phone: d.phone.trim(),
          phoneNormalized,
          whatsapp: d.whatsapp?.trim() || d.phone.trim(),
          city: d.city?.trim() || null,
          email: normalizedEmail,
          passwordHash,
          status: 'active',
          emailVerified: false,
          emailVerifyCodeHash: hashSha256Hex(verifyCode),
          emailVerifyExpiresAt: verifyExpires,
          lastLoginAt: new Date(),
        })
        .returning({
          id: customers.id,
          fullName: customers.fullName,
          phone: customers.phone,
          whatsapp: customers.whatsapp,
          city: customers.city,
          email: customers.email,
          status: customers.status,
          suspensionReason: customers.suspensionReason,
          emailVerified: customers.emailVerified,
          lastLoginAt: customers.lastLoginAt,
          createdAt: customers.createdAt,
        });

      const token = createCustomerToken(created.id, created.email);
      setCustomerSessionCookie(req, res, token);

      await Promise.all([
        logCustomerActivity(created.id, 'register', 'customer', created.id, { email: created.email }, ip),
        notifyCustomer(
          created.id,
          'email_verification',
          'مرحباً بك في منصة دليل — رمز تأكيد البريد الإلكتروني',
          `شكراً لتسجيلك في منصة دليل. رمز تأكيد البريد الإلكتروني الخاص بك هو: ${verifyCode} (صالح لمدة 24 ساعة). يمكنك إدخاله من تبويب إعدادات الحساب في لوحتك.`,
          '/dashboard?tab=profile'
        ),
        notifyAdmins(
          'announcement',
          `تسجيل عميل جديد: ${created.fullName}`,
          `انضم العميل ${created.fullName} (${created.email} · ${created.phone}) إلى المنصة.`,
          '/admin'
        ),
        recordMascotEventLog({ eventKey: 'registration_success', priority: 'high', source: 'backend_verified' }),
      ]);

      res.status(201).json({
        token,
        customer: created,
        mascotEvent: {
          eventKey: 'registration_success',
          source: 'backend_verified',
          nonce: `reg-${created.id}-${Date.now()}`,
        },
        message: 'تم إنشاء حسابك بنجاح! يمكنك الآن استعراض الباقات وإدارة إعلاناتك.',
      });
    } catch (error) {
      console.error('Customer register error:', error);
      res.status(500).json({ error: 'تعذر إنشاء الحساب حالياً، يرجى المحاولة لاحقاً' });
    }
  });

  app.post('/api/customer/auth/login', async (req: Request, res: Response) => {
    try {
      await ensureInitialData();
      const ip = req.ip || 'unknown';
      if (!checkCustomerAuthRateLimit(`login:${ip}`, 15)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد الأقصى لمحاولات تسجيل الدخول. يرجى المحاولة بعد 15 دقيقة.',
        });
      }

      const parsed = customerLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'يرجى إدخال البريد الإلكتروني وكلمة المرور',
        });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const rows = await db
        .select()
        .from(customers)
        .where(sql`LOWER(${customers.email}) = ${normalizedEmail}`)
        .limit(1);

      if (rows.length === 0 || !verifyPasswordScrypt(parsed.data.password, rows[0].passwordHash)) {
        return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      }

      const row = rows[0];
      if (row.status === 'banned') {
        return res.status(403).json({
          error: row.suspensionReason
            ? `تم حظر هذا الحساب: ${row.suspensionReason}`
            : 'تم حظر هذا الحساب من استخدام المنصة',
        });
      }

      const now = new Date();
      await db
        .update(customers)
        .set({ lastLoginAt: now, updatedAt: now })
        .where(eq(customers.id, row.id));

      const token = createCustomerToken(row.id, row.email);
      setCustomerSessionCookie(req, res, token);

      await Promise.all([
        logCustomerActivity(row.id, 'login', 'customer', row.id, {}, ip),
        recordMascotEventLog({ eventKey: 'login_success', priority: 'low', source: 'backend_verified' }),
      ]);

      res.json({
        token,
        customer: {
          id: row.id,
          fullName: row.fullName,
          phone: row.phone,
          whatsapp: row.whatsapp,
          city: row.city,
          email: row.email,
          status: row.status,
          suspensionReason: row.suspensionReason,
          emailVerified: row.emailVerified,
          lastLoginAt: now,
          createdAt: row.createdAt,
        },
        mascotEvent: {
          eventKey: 'login_success',
          source: 'backend_verified',
          nonce: `login-${row.id}-${Date.now()}`,
        },
        message: 'تم تسجيل الدخول بنجاح',
      });
    } catch (error) {
      console.error('Customer login error:', error);
      res.status(500).json({ error: 'تعذر تسجيل الدخول حالياً' });
    }
  });

  app.post('/api/customer/auth/logout', (req: Request, res: Response) => {
    clearCustomerSessionCookie(req, res);
    res.json({ message: 'تم تسجيل الخروج بنجاح' });
  });

  app.get('/api/customer/auth/me', requireCustomerAuth, async (req: CustomerAuthRequest, res: Response) => {
    res.json({
      customer: req.customerUser,
      token: req.customerToken,
    });
  });

  app.post(
    '/api/customer/auth/verify-email',
    requireCustomerAuth,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const code = String(req.body?.code || '').trim();
        if (code.length < 4) {
          return res.status(400).json({ error: 'يرجى إدخال رمز التأكيد الصحيح' });
        }

        const [row] = await db
          .select()
          .from(customers)
          .where(eq(customers.id, req.customerUser!.id))
          .limit(1);

        if (!row) return res.status(404).json({ error: 'الحساب غير موجود' });
        if (row.emailVerified) {
          return res.json({ emailVerified: true, message: 'تم تأكيد البريد الإلكتروني مسبقاً' });
        }

        if (
          !row.emailVerifyCodeHash ||
          !row.emailVerifyExpiresAt ||
          row.emailVerifyExpiresAt < new Date() ||
          row.emailVerifyCodeHash !== hashSha256Hex(code)
        ) {
          return res.status(400).json({ error: 'رمز التأكيد غير صحيح أو منتهي الصلاحية' });
        }

        await db
          .update(customers)
          .set({
            emailVerified: true,
            emailVerifyCodeHash: null,
            emailVerifyExpiresAt: null,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, row.id));

        await logCustomerActivity(row.id, 'verify_email', 'customer', row.id, {}, req.ip);

        res.json({ emailVerified: true, message: 'تم تأكيد بريدك الإلكتروني بنجاح' });
      } catch (error) {
        console.error('Verify email error:', error);
        res.status(500).json({ error: 'تعذر تأكيد البريد الإلكتروني' });
      }
    }
  );

  app.post(
    '/api/customer/auth/resend-verification',
    requireCustomerAuth,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const code = String(crypto.randomInt(100000, 999999));
        await db
          .update(customers)
          .set({
            emailVerifyCodeHash: hashSha256Hex(code),
            emailVerifyExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            updatedAt: new Date(),
          })
          .where(eq(customers.id, req.customerUser!.id));

        await notifyCustomer(
          req.customerUser!.id,
          'email_verification',
          'رمز تأكيد البريد الإلكتروني الجديد',
          `رمز التأكيد الجديد الخاص بحسابك هو: ${code} (صالح لمدة 24 ساعة).`,
          '/dashboard?tab=profile'
        );

        res.json({ message: 'تم إرسال رمز تأكيد جديد إلى إشعارات حسابك' });
      } catch (error) {
        console.error('Resend verification error:', error);
        res.status(500).json({ error: 'تعذر إرسال رمز التأكيد' });
      }
    }
  );

  app.post('/api/customer/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const ip = req.ip || 'unknown';
      if (!checkCustomerAuthRateLimit(`forgot:${ip}`, 8)) {
        return res.status(429).json({
          error: 'تم إرسال طلبات كثيرة، يرجى الانتظار 15 دقيقة قبل المحاولة مجدداً.',
        });
      }

      const parsed = customerForgotPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'يرجى إدخال البريد الإلكتروني الصحيح',
        });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const rows = await db
        .select({
          id: customers.id,
          fullName: customers.fullName,
          phone: customers.phone,
          email: customers.email,
        })
        .from(customers)
        .where(sql`LOWER(${customers.email}) = ${normalizedEmail}`)
        .limit(1);

      if (rows.length > 0) {
        const code = String(crypto.randomInt(100000, 999999));
        await db
          .update(customers)
          .set({
            resetTokenHash: hashSha256Hex(code),
            resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
            updatedAt: new Date(),
          })
          .where(eq(customers.id, rows[0].id));

        await notifyAdmins(
          'announcement',
          `طلب استعادة كلمة مرور: ${rows[0].fullName}`,
          `طلب العميل ${rows[0].fullName} (${rows[0].email} · ${rows[0].phone}) استعادة كلمة المرور. يمكنك توليد رمز استعادة وإرساله له من قسم إدارة العملاء.`,
          '/admin'
        );
      }

      res.json({
        message:
          'تم استلام طلب استعادة كلمة المرور. في حال وجود حساب مطابق، يمكنك استلام رمز الاستعادة عبر التواصل مع إدارة المنصة أو استخدام الرمز المرسل إليك.',
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'تعذر معالجة طلب استعادة كلمة المرور' });
    }
  });

  app.post('/api/customer/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const ip = req.ip || 'unknown';
      if (!checkCustomerAuthRateLimit(`reset:${ip}`, 10)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد المسموح للمحاولات، يرجى الانتظار 15 دقيقة.',
        });
      }

      const parsed = customerResetPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'بيانات إعادة تعيين كلمة المرور غير صالحة',
        });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const rows = await db
        .select()
        .from(customers)
        .where(sql`LOWER(${customers.email}) = ${normalizedEmail}`)
        .limit(1);

      if (
        rows.length === 0 ||
        !rows[0].resetTokenHash ||
        !rows[0].resetTokenExpiresAt ||
        rows[0].resetTokenExpiresAt < new Date() ||
        rows[0].resetTokenHash !== hashSha256Hex(parsed.data.code.trim())
      ) {
        return res.status(400).json({ error: 'رمز الاستعادة غير صحيح أو منتهي الصلاحية' });
      }

      const newHash = hashPasswordScrypt(parsed.data.newPassword);
      await db
        .update(customers)
        .set({
          passwordHash: newHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(customers.id, rows[0].id));

      await logCustomerActivity(rows[0].id, 'reset_password', 'customer', rows[0].id, {}, ip);

      res.json({ message: 'تم تحديث كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.' });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'تعذر إعادة تعيين كلمة المرور' });
    }
  });

  app.post(
    '/api/customer/auth/change-password',
    requireCustomerAuth,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const parsed = customerChangePasswordSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات تغيير كلمة المرور غير صالحة',
          });
        }

        const [row] = await db
          .select()
          .from(customers)
          .where(eq(customers.id, req.customerUser!.id))
          .limit(1);

        if (!row || !verifyPasswordScrypt(parsed.data.currentPassword, row.passwordHash)) {
          return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
        }

        await db
          .update(customers)
          .set({
            passwordHash: hashPasswordScrypt(parsed.data.newPassword),
            updatedAt: new Date(),
          })
          .where(eq(customers.id, row.id));

        await logCustomerActivity(row.id, 'change_password', 'customer', row.id, {}, req.ip);

        res.json({ message: 'تم تغيير كلمة المرور بنجاح' });
      } catch (error) {
        console.error('Customer change password error:', error);
        res.status(500).json({ error: 'تعذر تغيير كلمة المرور' });
      }
    }
  );

  app.patch(
    '/api/customer/auth/profile',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const parsed = customerProfileUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات الملف الشخصي غير صالحة',
          });
        }

        const phoneNormalized = normalizePhoneDigits(parsed.data.phone);
        const dupPhone = await db
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              eq(customers.phoneNormalized, phoneNormalized),
              ne(customers.id, req.customerUser!.id)
            )
          )
          .limit(1);

        if (dupPhone.length > 0) {
          return res.status(409).json({ error: 'رقم الجوال مسجل مسبقاً لحساب آخر' });
        }

        const [updated] = await db
          .update(customers)
          .set({
            fullName: parsed.data.fullName.trim(),
            phone: parsed.data.phone.trim(),
            phoneNormalized,
            whatsapp: parsed.data.whatsapp?.trim() || parsed.data.phone.trim(),
            city: parsed.data.city?.trim() || null,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, req.customerUser!.id))
          .returning({
            id: customers.id,
            fullName: customers.fullName,
            phone: customers.phone,
            whatsapp: customers.whatsapp,
            city: customers.city,
            email: customers.email,
            status: customers.status,
            suspensionReason: customers.suspensionReason,
            emailVerified: customers.emailVerified,
            lastLoginAt: customers.lastLoginAt,
            createdAt: customers.createdAt,
          });

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'update_profile',
            'customer',
            req.customerUser!.id,
            {},
            req.ip
          ),
          recordMascotEventLog({ eventKey: 'profile_updated', priority: 'low', source: 'backend_verified' }),
        ]);

        res.json({
          customer: updated,
          mascotEvent: {
            eventKey: 'profile_updated',
            source: 'backend_verified',
            nonce: `prof-${updated.id}-${Date.now()}`,
          },
          message: 'تم حفظ بيانات الحساب بنجاح',
        });
      } catch (error) {
        console.error('Update customer profile error:', error);
        res.status(500).json({ error: 'تعذر تحديث بيانات الحساب' });
      }
    }
  );

  // ==========================================
  // CUSTOMER IMAGE UPLOAD (AD IMAGES & PAYMENT PROOFS)
  // ==========================================
  app.post(
    '/api/customer/upload-image',
    requireCustomerAuth,
    requireActiveCustomer,
    (req: CustomerAuthRequest, res: Response, next) => {
      customerImageUpload.single('image')(req, res, (err: any) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'حجم الصورة يجب أن لا يتجاوز 6 ميجابايت' });
          }
          return res.status(400).json({ error: err.message || 'تعذر استقبال ملف الصورة' });
        }
        next();
      });
    },
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        if (!checkCustomerUploadRateLimit(req.customerUser!.id)) {
          return res.status(429).json({
            error: 'تم تجاوز الحد المسموح لرفع الصور مؤقتاً، يرجى المحاولة لاحقاً.',
          });
        }
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: 'يرجى اختيار ملف صورة للرفع' });
        }

        const metadata = await sharp(req.file.buffer).metadata().catch(() => null);
        if (!metadata || !metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) {
          return res.status(400).json({
            error: 'صيغة الصورة غير مدعومة. يُسمح فقط بـ JPG وPNG وWebP.',
          });
        }

        const optimized = await sharp(req.file.buffer)
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();

        const [stored] = await db
          .insert(mediaFiles)
          .values({
            filename: `cust-${req.customerUser!.id}-${Date.now()}.webp`,
            mimeType: 'image/webp',
            dataBase64: optimized.toString('base64'),
            sizeBytes: optimized.length,
          })
          .returning({ id: mediaFiles.id });

        res.status(201).json({
          url: `/api/media/${stored.id}.webp`,
          id: stored.id,
          sizeBytes: optimized.length,
        });
      } catch (error) {
        console.error('Customer upload image error:', error);
        res.status(500).json({ error: 'تعذر رفع الصورة ومعالجتها' });
      }
    }
  );

  // ==========================================
  // CUSTOMER DASHBOARD, PACKAGES, PAYMENTS & CREDITS
  // ==========================================
  app.get('/api/customer/dashboard', requireCustomerAuth, async (req: CustomerAuthRequest, res: Response) => {
    try {
      await syncExpiredAdvertisements();
      const cid = req.customerUser!.id;
      const now = new Date();

      const [
        creditAllocations,
        purchases,
        payments,
        myAdsRaw,
        creditHistory,
        editRequests,
        notifs,
        violations,
        paymentMethods,
      ] = await Promise.all([
        db
          .select()
          .from(advertisementCredits)
          .where(eq(advertisementCredits.customerId, cid))
          .orderBy(desc(advertisementCredits.createdAt)),
        db
          .select()
          .from(packagePurchases)
          .where(eq(packagePurchases.customerId, cid))
          .orderBy(desc(packagePurchases.createdAt)),
        db
          .select({
            id: paymentTransactions.id,
            reference: paymentTransactions.reference,
            packageId: paymentTransactions.packageId,
            packageName: packages.name,
            packagePurchaseId: paymentTransactions.packagePurchaseId,
            amount: paymentTransactions.amount,
            currency: paymentTransactions.currency,
            paymentMethod: paymentTransactions.paymentMethod,
            paymentProofUrl: paymentTransactions.paymentProofUrl,
            payerNotes: paymentTransactions.payerNotes,
            status: paymentTransactions.status,
            adminNotes: paymentTransactions.adminNotes,
            reviewedAt: paymentTransactions.reviewedAt,
            createdAt: paymentTransactions.createdAt,
            updatedAt: paymentTransactions.updatedAt,
          })
          .from(paymentTransactions)
          .leftJoin(packages, eq(paymentTransactions.packageId, packages.id))
          .where(eq(paymentTransactions.customerId, cid))
          .orderBy(desc(paymentTransactions.createdAt)),
        db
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
            customerEditCount: advertisements.customerEditCount,
            adminFinalEditRequested: advertisements.adminFinalEditRequested,
            adminFinalEditUsed: advertisements.adminFinalEditUsed,
            editingLocked: advertisements.editingLocked,
            reviewNotes: advertisements.reviewNotes,
            reviewedAt: advertisements.reviewedAt,
            suspendedReason: advertisements.suspendedReason,
            startAt: advertisements.startAt,
            expiresAt: advertisements.expiresAt,
            viewCount: advertisements.viewCount,
            createdAt: advertisements.createdAt,
            updatedAt: advertisements.updatedAt,
          })
          .from(advertisements)
          .leftJoin(categories, eq(advertisements.categoryId, categories.id))
          .where(eq(advertisements.customerId, cid))
          .orderBy(desc(advertisements.createdAt)),
        db
          .select()
          .from(creditTransactions)
          .where(eq(creditTransactions.customerId, cid))
          .orderBy(desc(creditTransactions.createdAt))
          .limit(60),
        db
          .select()
          .from(advertisementEditRequests)
          .where(eq(advertisementEditRequests.customerId, cid))
          .orderBy(desc(advertisementEditRequests.createdAt)),
        db
          .select()
          .from(customerNotifications)
          .where(eq(customerNotifications.customerId, cid))
          .orderBy(desc(customerNotifications.createdAt))
          .limit(50),
        db
          .select()
          .from(customerViolations)
          .where(eq(customerViolations.customerId, cid))
          .orderBy(desc(customerViolations.createdAt)),
        getPaymentMethodsConfig(),
      ]);

      const adIds = myAdsRaw.map((a) => a.id);
      const galleryRows =
        adIds.length > 0
          ? await db
              .select()
              .from(advertisementImages)
              .where(inArray(advertisementImages.advertisementId, adIds))
              .orderBy(asc(advertisementImages.sortOrder))
          : [];

      const galleryByAd = new Map<number, string[]>();
      for (const g of galleryRows) {
        const list = galleryByAd.get(g.advertisementId) || [];
        list.push(g.imageUrl);
        galleryByAd.set(g.advertisementId, list);
      }

      const ads = myAdsRaw.map((a) => ({
        ...a,
        galleryImages: galleryByAd.get(a.id) || [],
      }));

      let totalCredits = 0;
      let usedCredits = 0;
      let reservedCredits = 0;
      let availableCredits = 0;
      let activeExpiresAt: Date | null = null;

      for (const alloc of creditAllocations) {
        if (alloc.status === 'active' || alloc.status === 'exhausted') {
          if (alloc.expiresAt > now) {
            totalCredits += alloc.totalCredits;
            usedCredits += alloc.usedCredits;
            reservedCredits += alloc.reservedCredits;
            const rem = Math.max(0, alloc.totalCredits - alloc.usedCredits - alloc.reservedCredits);
            availableCredits += rem;
            if (!activeExpiresAt || alloc.expiresAt > activeExpiresAt) {
              activeExpiresAt = alloc.expiresAt;
            }
          }
        }
      }

      const activePurchase =
        purchases.find((p) => p.status === 'active' && p.expiresAt && p.expiresAt > now) || null;

      // Authoritative backend mascot signal for customer dashboard state
      let mascotEvent: { eventKey: string; source: 'backend_verified'; nonce: string } | null = null;
      const latestUnread = notifs.find((n) => !n.isRead);
      if (latestUnread) {
        if (latestUnread.type === 'payment_update' && latestUnread.title.includes('تفعيل')) {
          mascotEvent = { eventKey: 'payment_confirmed', source: 'backend_verified', nonce: `n-${latestUnread.id}` };
        } else if (latestUnread.type === 'payment_update' && latestUnread.title.includes('رفض')) {
          mascotEvent = { eventKey: 'payment_failed', source: 'backend_verified', nonce: `n-${latestUnread.id}` };
        } else if (latestUnread.type === 'ad_review' && latestUnread.title.includes('نشر')) {
          mascotEvent = { eventKey: 'ad_published', source: 'backend_verified', nonce: `n-${latestUnread.id}` };
        } else if (latestUnread.type === 'ad_review' && latestUnread.title.includes('رفض')) {
          mascotEvent = { eventKey: 'ad_rejected', source: 'backend_verified', nonce: `n-${latestUnread.id}` };
        } else if (latestUnread.type === 'ad_review' && latestUnread.title.includes('تعليق')) {
          mascotEvent = { eventKey: 'important_warning', source: 'backend_verified', nonce: `n-${latestUnread.id}` };
        }
      }
      if (!mascotEvent && activeExpiresAt) {
        const msLeft = activeExpiresAt.getTime() - now.getTime();
        if (msLeft > 0 && msLeft <= 5 * 24 * 60 * 60 * 1000) {
          mascotEvent = { eventKey: 'package_expiring', source: 'backend_verified', nonce: `expiring-${activeExpiresAt.toISOString().slice(0, 10)}` };
        }
      }
      if (!mascotEvent && availableCredits === 0) {
        const hasExpired = purchases.some((p) => p.status === 'expired');
        if (hasExpired) {
          mascotEvent = { eventKey: 'package_expired', source: 'backend_verified', nonce: `expired-${req.customerUser!.id}` };
        } else if (purchases.some((p) => p.status === 'active')) {
          mascotEvent = { eventKey: 'ad_limit_reached', source: 'backend_verified', nonce: `limit-${req.customerUser!.id}` };
        }
      }

      res.json({
        serverNow: now.toISOString(),
        customer: req.customerUser,
        summary: {
          totalCredits,
          usedCredits,
          reservedCredits,
          availableCredits,
          activePackageName: activePurchase?.packageName || null,
          activePackageExpiresAt: activeExpiresAt ? activeExpiresAt.toISOString() : null,
          totalAds: ads.length,
          publishedAds: ads.filter((a) => a.status === 'active').length,
          pendingAds: ads.filter((a) => a.status === 'pending_review').length,
          revisionAds: ads.filter((a) => a.status === 'revision_requested').length,
          rejectedAds: ads.filter((a) => a.status === 'rejected').length,
          suspendedAds: ads.filter((a) => a.status === 'suspended').length,
          unreadNotifications: notifs.filter((n) => !n.isRead).length,
          pendingPayments: payments.filter((p) => p.status === 'pending' || p.status === 'under_review').length,
        },
        creditAllocations,
        purchases,
        payments,
        ads,
        creditHistory,
        editRequests,
        notifications: notifs,
        violations,
        paymentMethods,
        mascotEvent,
      });
    } catch (error) {
      console.error('Customer dashboard error:', error);
      res.status(500).json({ error: 'تعذر تحميل لوحة العميل' });
    }
  });

  app.post(
    '/api/customer/packages/:id/purchase',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const packageId = Number(req.params.id);
        if (Number.isNaN(packageId) || packageId <= 0) {
          return res.status(400).json({ error: 'معرف الباقة غير صالح' });
        }

        const parsed = packagePurchaseInputSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات الدفع غير صالحة',
          });
        }

        const [pkg] = await db
          .select()
          .from(packages)
          .where(
            and(
              eq(packages.id, packageId),
              eq(packages.isActive, true),
              eq(packages.isArchived, false)
            )
          )
          .limit(1);

        if (!pkg) {
          return res.status(404).json({ error: 'الباقة المحددة غير متوفرة حالياً' });
        }

        const effectiveAmount =
          pkg.promoPrice != null && Number(pkg.promoPrice) >= 0 ? pkg.promoPrice : pkg.price;
        const reference = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(100, 999)}`;
        const d = parsed.data;

        const created = await db.transaction(async (tx) => {
          const [purchase] = await tx
            .insert(packagePurchases)
            .values({
              customerId: req.customerUser!.id,
              packageId: pkg.id,
              packageName: pkg.name,
              packageSnapshot: {
                id: pkg.id,
                name: pkg.name,
                price: pkg.price,
                promoPrice: pkg.promoPrice,
                currency: pkg.currency,
                adCredits: pkg.adCredits,
                validityDays: pkg.validityDays,
                features: pkg.features,
              },
              totalCredits: pkg.adCredits,
              validityDays: pkg.validityDays,
              status: 'pending',
            })
            .returning();

          const [transaction] = await tx
            .insert(paymentTransactions)
            .values({
              reference,
              customerId: req.customerUser!.id,
              packageId: pkg.id,
              packagePurchaseId: purchase.id,
              amount: effectiveAmount,
              currency: pkg.currency,
              paymentMethod: d.paymentMethod,
              paymentProofUrl: d.paymentProofUrl || null,
              payerNotes: d.payerNotes || null,
              status: d.paymentProofUrl ? 'under_review' : 'pending',
            })
            .returning();

          return { purchase, transaction };
        });

        const paymentMethods = await getPaymentMethodsConfig();

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'initiate_package_purchase',
            'payment_transaction',
            created.transaction.id,
            { reference, packageId: pkg.id, amount: effectiveAmount },
            req.ip
          ),
          notifyAdmins(
            'request_new',
            `طلب شراء باقة جديد: ${pkg.name} (${reference})`,
            `العميل ${req.customerUser!.fullName} طلب الاشتراك في ${pkg.name} بمبلغ ${effectiveAmount} ${pkg.currency}.`,
            '/admin'
          ),
          recordMascotEventLog({ eventKey: 'package_purchased', priority: 'high', source: 'backend_verified' }),
        ]);

        res.status(201).json({
          purchase: created.purchase,
          transaction: created.transaction,
          paymentMethods,
          mascotEvent: {
            eventKey: 'package_purchased',
            source: 'backend_verified',
            nonce: `pkg-${created.transaction.id}-${Date.now()}`,
          },
          message:
            'تم تسجيل طلب الاشتراك بنجاح. يرجى إتمام التحويل ورفع صورة الإيصال ليتم تفعيل الباقة من الإدارة.',
        });
      } catch (error) {
        console.error('Package purchase error:', error);
        res.status(500).json({ error: 'تعذر إنشاء طلب الاشتراك حالياً' });
      }
    }
  );

  app.post(
    '/api/customer/payments/:id/proof',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const paymentId = Number(req.params.id);
        if (Number.isNaN(paymentId) || paymentId <= 0) {
          return res.status(400).json({ error: 'معرف العملية غير صالح' });
        }

        const parsed = paymentProofUploadSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'يرجى إرفاق صورة إيصال الدفع',
          });
        }

        const [txRow] = await db
          .select()
          .from(paymentTransactions)
          .where(
            and(
              eq(paymentTransactions.id, paymentId),
              eq(paymentTransactions.customerId, req.customerUser!.id)
            )
          )
          .limit(1);

        if (!txRow) {
          return res.status(404).json({ error: 'عملية الدفع غير موجودة' });
        }

        if (!['pending', 'under_review', 'rejected'].includes(txRow.status)) {
          return res.status(400).json({
            error: 'لا يمكن تعديل إثبات الدفع لهذه العملية في حالتها الحالية',
          });
        }

        const [updated] = await db
          .update(paymentTransactions)
          .set({
            paymentProofUrl: parsed.data.paymentProofUrl,
            payerNotes: parsed.data.payerNotes ?? txRow.payerNotes,
            status: 'under_review',
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, txRow.id))
          .returning();

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'upload_payment_proof',
            'payment_transaction',
            txRow.id,
            { reference: txRow.reference },
            req.ip
          ),
          notifyAdmins(
            'request_new',
            `تم رفع إيصال دفع جديد (${txRow.reference})`,
            `قام العميل ${req.customerUser!.fullName} برفع إثبات الدفع للعملية المرجعية ${txRow.reference}، بانتظار المراجعة والاعتماد.`,
            '/admin'
          ),
        ]);

        res.json({
          transaction: updated,
          message: 'تم إرسال إثبات الدفع بنجاح وهو الآن قيد المراجعة من الإدارة.',
        });
      } catch (error) {
        console.error('Upload payment proof error:', error);
        res.status(500).json({ error: 'تعذر حفظ إثبات الدفع' });
      }
    }
  );

  // ==========================================
  // CUSTOMER ADVERTISEMENT SUBMISSION & 2+1 EDIT POLICY
  // ==========================================
  app.post(
    '/api/customer/ads',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        await syncExpiredAdvertisements();
        const parsed = customerAdInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات الإعلان غير مكتملة',
          });
        }

        const data = parsed.data;
        const customFields = validateCustomFields(data.advertisementType, data.customFields);

        const [catRow] = await db
          .select({ id: categories.id, isActive: categories.isActive })
          .from(categories)
          .where(eq(categories.id, data.categoryId))
          .limit(1);

        if (!catRow || !catRow.isActive) {
          return res.status(400).json({ error: 'التصنيف المحدد غير متاح' });
        }

        const slug = await generateUniqueCustomerAdSlug(data.title);
        const now = new Date();
        const durationDays = data.durationDays ? Number(data.durationDays) : 30;

        const txResult = await db.transaction(async (tx) => {
          const lockRes = await tx.execute(sql`
            SELECT id, package_purchase_id, total_credits, used_credits, reserved_credits, expires_at
            FROM advertisement_credits
            WHERE customer_id = ${req.customerUser!.id}
              AND status = 'active'
              AND expires_at > ${now}
              AND (total_credits - used_credits - reserved_credits) > 0
            ORDER BY expires_at ASC, id ASC
            LIMIT 1
            FOR UPDATE
          `);

          const rows = (lockRes.rows || []) as Array<{
            id: number;
            package_purchase_id: number;
            total_credits: number;
            used_credits: number;
            reserved_credits: number;
            expires_at: string | Date;
          }>;

          if (rows.length === 0) {
            return { noCredits: true as const };
          }

          const alloc = rows[0];
          const newReserved = Number(alloc.reserved_credits) + 1;
          const remainingAfter =
            Number(alloc.total_credits) - Number(alloc.used_credits) - newReserved;

          await tx
            .update(advertisementCredits)
            .set({
              reservedCredits: newReserved,
              updatedAt: now,
            })
            .where(eq(advertisementCredits.id, alloc.id));

          const expiresAt = new Date(now.getTime() + durationDays * 86400_000);

          const [ad] = await tx
            .insert(advertisements)
            .values({
              title: data.title,
              slug,
              description: data.description,
              advertisementType: data.advertisementType,
              categoryId: data.categoryId,
              customerId: req.customerUser!.id,
              packagePurchaseId: alloc.package_purchase_id,
              creditAllocationId: alloc.id,
              mainImage: data.mainImage || null,
              price: data.price !== '' && data.price != null ? String(data.price) : null,
              oldPrice: data.oldPrice !== '' && data.oldPrice != null ? String(data.oldPrice) : null,
              currency: data.currency || 'ر.س',
              city: data.city || req.customerUser!.city || null,
              location: data.location || null,
              advertiserName: data.advertiserName || req.customerUser!.fullName,
              contactPhone: data.contactPhone,
              whatsapp: data.whatsapp || req.customerUser!.whatsapp || data.contactPhone,
              externalUrl: data.externalUrl || null,
              customFields,
              isFeatured: false,
              status: 'pending_review',
              customerEditCount: 0,
              adminFinalEditRequested: false,
              adminFinalEditUsed: false,
              editingLocked: false,
              startAt: now,
              expiresAt,
              sortOrder: 0,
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

          await tx.insert(creditTransactions).values({
            customerId: req.customerUser!.id,
            creditAllocationId: alloc.id,
            advertisementId: ad.id,
            type: 'reserve',
            amount: -1,
            balanceAfter: Math.max(0, remainingAfter),
            note: `حجز رصيد لإعلان قيد المراجعة: ${ad.title}`,
            actorType: 'customer',
            actorId: req.customerUser!.id,
          });

          await tx.insert(advertisementReviews).values({
            advertisementId: ad.id,
            action: 'submit',
            fromStatus: null,
            toStatus: 'pending_review',
            notes: 'تقديم الإعلان للمراجعة من حساب العميل',
          });

          return { noCredits: false as const, ad };
        });

        if (txResult.noCredits) {
          await recordMascotEventLog({
            eventKey: 'ad_limit_reached',
            priority: 'critical',
            source: 'backend_verified',
          });
          return res.status(402).json({
            code: 'NO_CREDITS',
            mascotEvent: {
              eventKey: 'ad_limit_reached',
              source: 'backend_verified',
              nonce: `nocred-${Date.now()}`,
            },
            error:
              'لا يوجد لديك رصيد إعلانات متاح أو انتهت صلاحية الباقة الحالية. يرجى شراء باقة وتأكيد الدفع أولاً.',
          });
        }

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'submit_ad',
            'advertisement',
            txResult.ad.id,
            { title: txResult.ad.title },
            req.ip
          ),
          notifyCustomer(
            req.customerUser!.id,
            'ad_submitted',
            `تم استلام إعلانك: ${txResult.ad.title}`,
            'إعلانك الآن قيد المراجعة من إدارة المنصة، وسيتم حجز نقطة رصيد واحدة مؤقتاً لحين البت فيه.',
            '/dashboard?tab=ads'
          ),
          notifyAdmins(
            'ad_new',
            `إعلان عميل بانتظار المراجعة: ${txResult.ad.title}`,
            `أرسل العميل ${req.customerUser!.fullName} إعلاناً جديداً (${txResult.ad.title}) للمراجعة والاعتماد.`,
            '/admin'
          ),
          recordMascotEventLog({ eventKey: 'ad_submitted', priority: 'high', source: 'backend_verified' }),
        ]);

        res.status(201).json({
          ad: txResult.ad,
          mascotEvent: {
            eventKey: 'ad_submitted',
            source: 'backend_verified',
            nonce: `adsub-${txResult.ad.id}-${Date.now()}`,
          },
          message: 'تم إرسال إعلانك بنجاح وهو الآن قيد المراجعة الإدارية قبل النشر.',
        });
      } catch (error) {
        console.error('Customer submit ad error:', error);
        res.status(500).json({ error: 'تعذر إرسال الإعلان حالياً' });
      }
    }
  );

  app.patch(
    '/api/customer/ads/:id',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const adId = Number(req.params.id);
        if (Number.isNaN(adId) || adId <= 0) {
          return res.status(400).json({ error: 'معرف الإعلان غير صالح' });
        }

        const parsed = customerAdInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات التعديل غير صالحة',
          });
        }

        const data = parsed.data;
        const customFields = validateCustomFields(data.advertisementType, data.customFields);

        const [catRow] = await db
          .select({ id: categories.id, isActive: categories.isActive })
          .from(categories)
          .where(eq(categories.id, data.categoryId))
          .limit(1);

        if (!catRow || !catRow.isActive) {
          return res.status(400).json({ error: 'التصنيف المحدد غير متاح' });
        }

        const newSlug = await generateUniqueCustomerAdSlug(data.title, adId);
        const now = new Date();

        const txResult = await db.transaction(async (tx) => {
          const lockRes = await tx.execute(sql`
            SELECT * FROM advertisements WHERE id = ${adId} AND customer_id = ${req.customerUser!.id} FOR UPDATE
          `);
          const existing = (lockRes.rows || [])[0] as any;
          if (!existing) {
            return { notFound: true as const };
          }

          if (['suspended', 'archived', 'expired'].includes(existing.status)) {
            return {
              blocked: true as const,
              error: 'لا يمكن تعديل هذا الإعلان في حالته الحالية (موقوف أو منتهي أو مؤرشف).',
            };
          }

          const currentCount = Number(existing.customer_edit_count || 0);
          const isLocked = Boolean(existing.editing_locked);

          if (isLocked || currentCount >= 2) {
            return {
              editLimitReached: true as const,
              error:
                'لقد استنفدت الحد الأقصى للتعديلات الذاتية (مرتان). يمكنك إرسال طلب تعديل إداري نهائي من خلال زر "طلب تعديل من الإدارة".',
            };
          }

          const nextEditCount = currentCount + 1;
          const nextLocked = nextEditCount >= 2;
          const prevStatus = String(existing.status);
          // Published / active / rejected / revision_requested edits enter re-review without deducting extra credits
          const nextStatus =
            prevStatus === 'draft' ? 'draft' : 'pending_review';

          const prevSnapshot = buildAdSnapshot({
            title: existing.title,
            description: existing.description,
            advertisementType: existing.advertisement_type,
            categoryId: existing.category_id,
            mainImage: existing.main_image,
            price: existing.price,
            oldPrice: existing.old_price,
            currency: existing.currency,
            city: existing.city,
            location: existing.location,
            advertiserName: existing.advertiser_name,
            contactPhone: existing.contact_phone,
            whatsapp: existing.whatsapp,
            externalUrl: existing.external_url,
            customFields: existing.custom_fields || {},
            status: prevStatus,
          });

          const [updatedAd] = await tx
            .update(advertisements)
            .set({
              title: data.title,
              slug: newSlug,
              description: data.description,
              advertisementType: data.advertisementType,
              categoryId: data.categoryId,
              mainImage: data.mainImage || null,
              price: data.price !== '' && data.price != null ? String(data.price) : null,
              oldPrice: data.oldPrice !== '' && data.oldPrice != null ? String(data.oldPrice) : null,
              currency: data.currency || 'ر.س',
              city: data.city || null,
              location: data.location || null,
              advertiserName: data.advertiserName || req.customerUser!.fullName,
              contactPhone: data.contactPhone,
              whatsapp: data.whatsapp || req.customerUser!.whatsapp || data.contactPhone,
              externalUrl: data.externalUrl || null,
              customFields,
              status: nextStatus,
              customerEditCount: nextEditCount,
              editingLocked: nextLocked,
              updatedAt: now,
            })
            .where(eq(advertisements.id, adId))
            .returning();

          await tx.delete(advertisementImages).where(eq(advertisementImages.advertisementId, adId));
          if (data.galleryImages.length > 0) {
            await tx.insert(advertisementImages).values(
              data.galleryImages.map((url, idx) => ({
                advertisementId: adId,
                imageUrl: url,
                sortOrder: idx,
              }))
            );
          }

          await tx.insert(advertisementEditHistory).values({
            advertisementId: adId,
            actorType: 'customer',
            actorId: req.customerUser!.id,
            editType: prevStatus === 'revision_requested' ? 'customer_resubmit' : 'customer_edit',
            editNumber: nextEditCount,
            previousSnapshot: prevSnapshot,
            newSnapshot: buildAdSnapshot(updatedAd),
            note: data.editNote || `التعديل الذاتي رقم ${nextEditCount} من أصل 2`,
          });

          if (prevStatus !== nextStatus || nextStatus === 'pending_review') {
            await tx.insert(advertisementReviews).values({
              advertisementId: adId,
              action: 'submit',
              fromStatus: prevStatus,
              toStatus: nextStatus,
              notes: `تعديل رقم ${nextEditCount} من العميل وإرسال للمراجعة (بدون خصم رصيد إضافي)`,
            });
          }

          return { notFound: false as const, blocked: false as const, editLimitReached: false as const, ad: updatedAd };
        });

        if ('notFound' in txResult && txResult.notFound) {
          return res.status(404).json({ error: 'الإعلان غير موجود' });
        }
        if ('blocked' in txResult && txResult.blocked) {
          return res.status(400).json({ error: txResult.error });
        }
        if ('editLimitReached' in txResult && txResult.editLimitReached) {
          return res.status(403).json({ code: 'EDIT_LIMIT_REACHED', error: txResult.error });
        }

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'edit_ad',
            'advertisement',
            adId,
            { editCount: txResult.ad.customerEditCount },
            req.ip
          ),
          notifyAdmins(
            'ad_new',
            `تعديل عميل على إعلان للمراجعة: ${txResult.ad.title}`,
            `أجرى العميل ${req.customerUser!.fullName} التعديل رقم ${txResult.ad.customerEditCount} على الإعلان «${txResult.ad.title}».`,
            '/admin'
          ),
        ]);

        res.json({
          ad: txResult.ad,
          message: `تم حفظ التعديل رقم ${txResult.ad.customerEditCount} من 2 بنجاح وإرسال الإعلان للمراجعة دون خصم رصيد إضافي.`,
        });
      } catch (error) {
        console.error('Customer edit ad error:', error);
        res.status(500).json({ error: 'تعذر حفظ تعديل الإعلان' });
      }
    }
  );

  app.post(
    '/api/customer/ads/:id/cancel',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const adId = Number(req.params.id);
        if (Number.isNaN(adId) || adId <= 0) {
          return res.status(400).json({ error: 'معرف الإعلان غير صالح' });
        }

        const now = new Date();
        const txResult = await db.transaction(async (tx) => {
          const lockRes = await tx.execute(sql`
            SELECT * FROM advertisements WHERE id = ${adId} AND customer_id = ${req.customerUser!.id} FOR UPDATE
          `);
          const ad = (lockRes.rows || [])[0] as any;
          if (!ad) return { notFound: true as const };

          if (!['pending_review', 'revision_requested', 'draft'].includes(ad.status)) {
            return {
              invalidState: true as const,
              error: 'يمكن إلغاء الإعلانات التي لا تزال قيد المراجعة أو المسودة فقط.',
            };
          }

          await tx
            .update(advertisements)
            .set({ status: 'archived', updatedAt: now })
            .where(eq(advertisements.id, adId));

          if (ad.credit_allocation_id) {
            const consumedRows = await tx
              .select({ id: creditTransactions.id })
              .from(creditTransactions)
              .where(
                and(
                  eq(creditTransactions.advertisementId, adId),
                  eq(creditTransactions.type, 'consume')
                )
              )
              .limit(1);

            const releasedRows = await tx
              .select({ id: creditTransactions.id })
              .from(creditTransactions)
              .where(
                and(
                  eq(creditTransactions.advertisementId, adId),
                  eq(creditTransactions.type, 'release')
                )
              )
              .limit(1);

            if (consumedRows.length === 0 && releasedRows.length === 0) {
              const allocRows = await tx.execute(sql`
                SELECT * FROM advertisement_credits WHERE id = ${ad.credit_allocation_id} FOR UPDATE
              `);
              const alloc = (allocRows.rows || [])[0] as any;
              if (alloc && Number(alloc.reserved_credits) > 0) {
                const newReserved = Math.max(0, Number(alloc.reserved_credits) - 1);
                const availAfter =
                  Number(alloc.total_credits) - Number(alloc.used_credits) - newReserved;
                await tx
                  .update(advertisementCredits)
                  .set({ reservedCredits: newReserved, updatedAt: now })
                  .where(eq(advertisementCredits.id, alloc.id));

                await tx.insert(creditTransactions).values({
                  customerId: req.customerUser!.id,
                  creditAllocationId: alloc.id,
                  advertisementId: adId,
                  type: 'release',
                  amount: 1,
                  balanceAfter: Math.max(0, availAfter),
                  note: `إلغاء الإعلان قبل النشر وإرجاع الرصيد المحجوز: ${ad.title}`,
                  actorType: 'customer',
                  actorId: req.customerUser!.id,
                });
              }
            }
          }

          return { notFound: false as const, invalidState: false as const };
        });

        if ('notFound' in txResult && txResult.notFound) {
          return res.status(404).json({ error: 'الإعلان غير موجود' });
        }
        if ('invalidState' in txResult && txResult.invalidState) {
          return res.status(400).json({ error: txResult.error });
        }

        await logCustomerActivity(
          req.customerUser!.id,
          'cancel_ad',
          'advertisement',
          adId,
          {},
          req.ip
        );

        res.json({ message: 'تم إلغاء الإعلان وإعادة الرصيد المحجوز إلى حسابك.' });
      } catch (error) {
        console.error('Customer cancel ad error:', error);
        res.status(500).json({ error: 'تعذر إلغاء الإعلان' });
      }
    }
  );

  app.post(
    '/api/customer/ads/:id/edit-request',
    requireCustomerAuth,
    requireActiveCustomer,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const adId = Number(req.params.id);
        if (Number.isNaN(adId) || adId <= 0) {
          return res.status(400).json({ error: 'معرف الإعلان غير صالح' });
        }

        const parsed = customerEditRequestInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات طلب التعديل غير مكتملة',
          });
        }

        const [ad] = await db
          .select()
          .from(advertisements)
          .where(and(eq(advertisements.id, adId), eq(advertisements.customerId, req.customerUser!.id)))
          .limit(1);

        if (!ad) {
          return res.status(404).json({ error: 'الإعلان غير موجود' });
        }

        if (ad.customerEditCount < 2) {
          return res.status(400).json({
            error: `لا يزال بإمكانك تعديل الإعلان مباشرة (متبقي ${2 - ad.customerEditCount} تعديل ذاتي).`,
          });
        }

        if (ad.adminFinalEditUsed) {
          return res.status(403).json({
            error: 'تم استهلاك التعديل الإداري النهائي الوحيد لهذا الإعلان ولا يمكن طلب تعديلات إضافية.',
          });
        }

        const existingOpen = await db
          .select({ id: advertisementEditRequests.id })
          .from(advertisementEditRequests)
          .where(
            and(
              eq(advertisementEditRequests.advertisementId, adId),
              inArray(advertisementEditRequests.status, ['pending', 'approved', 'clarification_needed'])
            )
          )
          .limit(1);

        if (existingOpen.length > 0) {
          return res.status(409).json({
            error: 'يوجد طلب تعديل مفتوح قيد المعالجة لهذا الإعلان بالفعل.',
          });
        }

        const [created] = await db.transaction(async (tx) => {
          const [reqRow] = await tx
            .insert(advertisementEditRequests)
            .values({
              advertisementId: adId,
              customerId: req.customerUser!.id,
              requestedChanges: parsed.data.requestedChanges,
              explanation: parsed.data.explanation,
              supportingImages: parsed.data.supportingImages || [],
              status: 'pending',
            })
            .returning();

          await tx
            .update(advertisements)
            .set({ adminFinalEditRequested: true, updatedAt: new Date() })
            .where(eq(advertisements.id, adId));

          return [reqRow];
        });

        await Promise.all([
          logCustomerActivity(
            req.customerUser!.id,
            'request_admin_final_edit',
            'advertisement_edit_request',
            created.id,
            { adId },
            req.ip
          ),
          notifyAdmins(
            'request_new',
            `طلب تعديل نهائي على إعلان: ${ad.title}`,
            `طلب العميل ${req.customerUser!.fullName} تنفيذ التعديل النهائي عبر الإدارة على إعلان «${ad.title}».`,
            '/admin'
          ),
        ]);

        res.status(201).json({
          editRequest: created,
          message: 'تم إرسال طلب التعديل النهائي إلى الإدارة بنجاح، وسيتم إشعارك فور مراجعته.',
        });
      } catch (error) {
        console.error('Submit edit request error:', error);
        res.status(500).json({ error: 'تعذر إرسال طلب التعديل' });
      }
    }
  );

  app.patch(
    '/api/customer/notifications/:id/read',
    requireCustomerAuth,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        await db
          .update(customerNotifications)
          .set({ isRead: true })
          .where(
            and(
              eq(customerNotifications.id, id),
              eq(customerNotifications.customerId, req.customerUser!.id)
            )
          );
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'تعذر تحديث الإشعار' });
      }
    }
  );

  app.post(
    '/api/customer/notifications/read-all',
    requireCustomerAuth,
    async (req: CustomerAuthRequest, res: Response) => {
      try {
        await db
          .update(customerNotifications)
          .set({ isRead: true })
          .where(eq(customerNotifications.customerId, req.customerUser!.id));
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'تعذر تحديث الإشعارات' });
      }
    }
  );

  // ==========================================
  // ADMIN: PACKAGES & PAYMENT METHODS MANAGEMENT
  // ==========================================
  app.get('/api/admin/packages', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureInitialData();
      const [items, purchaseCounts] = await Promise.all([
        db
          .select()
          .from(packages)
          .where(eq(packages.isArchived, false))
          .orderBy(asc(packages.sortOrder), asc(packages.id)),
        db
          .select({ packageId: packagePurchases.packageId, total: count() })
          .from(packagePurchases)
          .groupBy(packagePurchases.packageId),
      ]);
      const countMap = new Map<number, number>();
      for (const p of purchaseCounts) countMap.set(p.packageId, Number(p.total));
      res.json({
        items: items.map((pkg) => ({
          ...pkg,
          purchasesCount: countMap.get(pkg.id) ?? 0,
        })),
      });
    } catch (error) {
      console.error('Admin packages list error:', error);
      res.status(500).json({ error: 'تعذر جلب الباقات' });
    }
  });

  app.post('/api/admin/packages', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = packageInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الباقة غير صالحة' });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(packages)
        .values({
          name: d.name,
          description: d.description || '',
          price: String(d.price),
          promoPrice: d.promoPrice !== '' && d.promoPrice != null ? String(d.promoPrice) : null,
          currency: d.currency,
          adCredits: d.adCredits,
          validityDays: d.validityDays,
          features: d.features,
          additionalBenefits: d.additionalBenefits || null,
          badge: d.badge || null,
          sortOrder: d.sortOrder ?? 0,
          isActive: d.isActive ?? true,
          isArchived: false,
        })
        .returning();

      await logAdminAudit(req.adminUser!.email, 'create_package', 'package', created.id, {
        name: created.name,
        credits: created.adCredits,
      });

      res.status(201).json({ package: created, message: 'تمت إضافة الباقة بنجاح' });
    } catch (error) {
      console.error('Create package error:', error);
      res.status(500).json({ error: 'تعذر إنشاء الباقة' });
    }
  });

  app.patch('/api/admin/packages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const parsed = packageInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الباقة غير صالحة' });
      }
      const d = parsed.data;
      const [updated] = await db
        .update(packages)
        .set({
          name: d.name,
          description: d.description || '',
          price: String(d.price),
          promoPrice: d.promoPrice !== '' && d.promoPrice != null ? String(d.promoPrice) : null,
          currency: d.currency,
          adCredits: d.adCredits,
          validityDays: d.validityDays,
          features: d.features,
          additionalBenefits: d.additionalBenefits || null,
          badge: d.badge || null,
          sortOrder: d.sortOrder ?? 0,
          isActive: d.isActive ?? true,
          updatedAt: new Date(),
        })
        .where(eq(packages.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'الباقة غير موجودة' });
      await logAdminAudit(req.adminUser!.email, 'update_package', 'package', id, { name: updated.name });
      res.json({ package: updated, message: 'تم تحديث الباقة بنجاح' });
    } catch (error) {
      console.error('Update package error:', error);
      res.status(500).json({ error: 'تعذر تحديث الباقة' });
    }
  });

  app.patch('/api/admin/packages/:id/toggle', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const isActive = Boolean(req.body?.isActive);
      const [updated] = await db
        .update(packages)
        .set({ isActive, updatedAt: new Date() })
        .where(eq(packages.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'الباقة غير موجودة' });
      await logAdminAudit(req.adminUser!.email, 'toggle_package', 'package', id, { isActive });
      res.json({ package: updated, message: isActive ? 'تم تفعيل الباقة' : 'تم إيقاف الباقة' });
    } catch (error) {
      console.error('Toggle package error:', error);
      res.status(500).json({ error: 'تعذر تحديث حالة الباقة' });
    }
  });

  app.delete('/api/admin/packages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const [{ value: refCount }] = await db
        .select({ value: count() })
        .from(packagePurchases)
        .where(eq(packagePurchases.packageId, id));

      if (refCount > 0) {
        await db
          .update(packages)
          .set({ isActive: false, isArchived: true, updatedAt: new Date() })
          .where(eq(packages.id, id));
        await logAdminAudit(req.adminUser!.email, 'archive_package', 'package', id);
        return res.json({
          message: 'تمت أرشفة الباقة وتعطيلها مع الحفاظ على سجل اشتراكات العملاء السابقين.',
        });
      }

      const [deleted] = await db.delete(packages).where(eq(packages.id, id)).returning({ id: packages.id });
      if (!deleted) return res.status(404).json({ error: 'الباقة غير موجودة' });
      await logAdminAudit(req.adminUser!.email, 'delete_package', 'package', id);
      res.json({ message: 'تم حذف الباقة بنجاح' });
    } catch (error) {
      console.error('Delete package error:', error);
      res.status(500).json({ error: 'تعذر حذف الباقة' });
    }
  });

  app.get('/api/admin/payment-methods', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const config = await getPaymentMethodsConfig();
      res.json({ config });
    } catch (error) {
      console.error('Get payment methods error:', error);
      res.status(500).json({ error: 'تعذر جلب إعدادات الدفع' });
    }
  });

  app.put('/api/admin/payment-methods', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = paymentMethodsConfigSchema.safeParse(req.body?.config ?? req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الدفع غير صالحة' });
      }
      await db
        .insert(settings)
        .values({
          settingKey: 'payment_methods_config',
          settingValue: JSON.stringify(parsed.data),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: settings.settingKey,
          set: { settingValue: JSON.stringify(parsed.data), updatedAt: new Date() },
        });
      await logAdminAudit(req.adminUser!.email, 'update_payment_methods', 'settings', 'payment_methods_config');
      res.json({ config: parsed.data, message: 'تم حفظ إعدادات ووسائل الدفع بنجاح' });
    } catch (error) {
      console.error('Save payment methods error:', error);
      res.status(500).json({ error: 'تعذر حفظ إعدادات الدفع' });
    }
  });

  // ==========================================
  // ADMIN: PAYMENTS VERIFICATION & CREDIT ALLOCATION
  // ==========================================
  app.get('/api/admin/payments', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const conditions: any[] = [];
      if (status && status !== 'all') {
        conditions.push(eq(paymentTransactions.status, status));
      }
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(paymentTransactions.reference, pattern),
            ilike(customers.fullName, pattern),
            ilike(customers.email, pattern),
            ilike(customers.phone, pattern)
          )
        );
      }

      const items = await db
        .select({
          id: paymentTransactions.id,
          reference: paymentTransactions.reference,
          customerId: paymentTransactions.customerId,
          customerName: customers.fullName,
          customerEmail: customers.email,
          customerPhone: customers.phone,
          packageId: paymentTransactions.packageId,
          packageName: packages.name,
          packageCredits: packages.adCredits,
          packageValidityDays: packages.validityDays,
          packagePurchaseId: paymentTransactions.packagePurchaseId,
          amount: paymentTransactions.amount,
          currency: paymentTransactions.currency,
          paymentMethod: paymentTransactions.paymentMethod,
          paymentProofUrl: paymentTransactions.paymentProofUrl,
          payerNotes: paymentTransactions.payerNotes,
          status: paymentTransactions.status,
          adminNotes: paymentTransactions.adminNotes,
          reviewedAt: paymentTransactions.reviewedAt,
          createdAt: paymentTransactions.createdAt,
        })
        .from(paymentTransactions)
        .innerJoin(customers, eq(paymentTransactions.customerId, customers.id))
        .innerJoin(packages, eq(paymentTransactions.packageId, packages.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(paymentTransactions.createdAt));

      res.json({ items });
    } catch (error) {
      console.error('Admin payments list error:', error);
      res.status(500).json({ error: 'تعذر جلب سجل المدفوعات' });
    }
  });

  app.post('/api/admin/payments/:id/review', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const paymentId = Number(req.params.id);
      if (Number.isNaN(paymentId) || paymentId <= 0) {
        return res.status(400).json({ error: 'معرف عملية الدفع غير صالح' });
      }

      const parsed = adminPaymentReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات المراجعة غير صالحة' });
      }

      const { action, adminNotes } = parsed.data;
      const now = new Date();

      const txResult = await db.transaction(async (tx) => {
        const lockRes = await tx.execute(sql`
          SELECT * FROM payment_transactions WHERE id = ${paymentId} FOR UPDATE
        `);
        const payRow = (lockRes.rows || [])[0] as any;
        if (!payRow) return { notFound: true as const };

        const purchaseRows = await tx.execute(sql`
          SELECT * FROM package_purchases WHERE id = ${payRow.package_purchase_id} FOR UPDATE
        `);
        const purchase = (purchaseRows.rows || [])[0] as any;
        if (!purchase) return { notFound: true as const };

        if (action === 'approve') {
          if (payRow.status === 'approved') {
            return { duplicateError: 'تم اعتماد هذه العملية وإضافة الرصيد مسبقاً.' as const };
          }
          if (payRow.status === 'cancelled' || payRow.status === 'refunded') {
            return { invalidTransition: 'لا يمكن اعتماد عملية ملغاة أو مستردة.' as const };
          }

          const existingAlloc = await tx
            .select({ id: advertisementCredits.id })
            .from(advertisementCredits)
            .where(eq(advertisementCredits.packagePurchaseId, purchase.id))
            .limit(1);

          if (existingAlloc.length > 0) {
            return { duplicateError: 'تم تخصيص رصيد لهذه الباقة مسبقاً.' as const };
          }

          const validityDays = Number(purchase.validity_days || 30);
          const totalCredits = Number(purchase.total_credits || 1);
          const expiresAt = new Date(now.getTime() + validityDays * 86400_000);

          const [updatedPay] = await tx
            .update(paymentTransactions)
            .set({
              status: 'approved',
              adminNotes: adminNotes || payRow.admin_notes,
              reviewedByAdminId: req.adminUser!.id,
              reviewedAt: now,
              updatedAt: now,
            })
            .where(eq(paymentTransactions.id, paymentId))
            .returning();

          await tx
            .update(packagePurchases)
            .set({
              status: 'active',
              startsAt: now,
              expiresAt,
              approvedByAdminId: req.adminUser!.id,
              updatedAt: now,
            })
            .where(eq(packagePurchases.id, purchase.id));

          const [creditAlloc] = await tx
            .insert(advertisementCredits)
            .values({
              customerId: payRow.customer_id,
              packagePurchaseId: purchase.id,
              totalCredits,
              usedCredits: 0,
              reservedCredits: 0,
              expiresAt,
              status: 'active',
            })
            .returning();

          await tx.insert(creditTransactions).values({
            customerId: payRow.customer_id,
            creditAllocationId: creditAlloc.id,
            type: 'allocate',
            amount: totalCredits,
            balanceAfter: totalCredits,
            note: `تفعيل ${purchase.package_name} (${payRow.reference})`,
            actorType: 'admin',
            actorId: req.adminUser!.id,
          });

          return {
            ok: true as const,
            customerId: Number(payRow.customer_id),
            payment: updatedPay,
            notifTitle: `تم تفعيل باقتك: ${purchase.package_name}`,
            notifBody: `تم تأكيد الدفع (${payRow.reference}) وإضافة ${totalCredits} رصيد إعلان إلى حسابك صالحة لمدة ${validityDays} يوماً.`,
            message: `تم اعتماد الدفع وتفعيل الباقة وإضافة ${totalCredits} رصيد إعلان للعميل بنجاح.`,
          };
        }

        if (action === 'under_review') {
          if (payRow.status === 'approved') {
            return { invalidTransition: 'العملية معتمدة بالفعل.' as const };
          }
          const [updatedPay] = await tx
            .update(paymentTransactions)
            .set({
              status: 'under_review',
              adminNotes: adminNotes ?? payRow.admin_notes,
              reviewedByAdminId: req.adminUser!.id,
              reviewedAt: now,
              updatedAt: now,
            })
            .where(eq(paymentTransactions.id, paymentId))
            .returning();
          return {
            ok: true as const,
            customerId: Number(payRow.customer_id),
            payment: updatedPay,
            notifTitle: null as string | null,
            notifBody: null as string | null,
            message: 'تم تحديث حالة الدفع إلى قيد المراجعة.',
          };
        }

        if (action === 'reject' || action === 'cancel') {
          if (payRow.status === 'approved') {
            return { invalidTransition: 'لا يمكن رفض عملية معتمدة، استخدم خيار الاسترداد.' as const };
          }
          const targetStatus = action === 'reject' ? 'rejected' : 'cancelled';
          const [updatedPay] = await tx
            .update(paymentTransactions)
            .set({
              status: targetStatus,
              adminNotes: adminNotes ?? payRow.admin_notes,
              reviewedByAdminId: req.adminUser!.id,
              reviewedAt: now,
              updatedAt: now,
            })
            .where(eq(paymentTransactions.id, paymentId))
            .returning();

          await tx
            .update(packagePurchases)
            .set({ status: 'cancelled', updatedAt: now })
            .where(eq(packagePurchases.id, purchase.id));

          return {
            ok: true as const,
            customerId: Number(payRow.customer_id),
            payment: updatedPay,
            notifTitle: action === 'reject' ? `تم رفض عملية الدفع (${payRow.reference})` : `تم إلغاء الطلب (${payRow.reference})`,
            notifBody: adminNotes || 'يرجى مراجعة بيانات الدفع وإعادة المحاولة أو التواصل مع الإدارة.',
            message: action === 'reject' ? 'تم رفض عملية الدفع وإشعار العميل' : 'تم إلغاء عملية الدفع',
          };
        }

        // action === 'refund'
        if (payRow.status !== 'approved') {
          return { invalidTransition: 'يمكن استرداد العمليات المعتمدة فقط.' as const };
        }
        const allocRows = await tx.execute(sql`
          SELECT * FROM advertisement_credits WHERE package_purchase_id = ${purchase.id} FOR UPDATE
        `);
        const alloc = (allocRows.rows || [])[0] as any;
        if (alloc) {
          const used = Number(alloc.used_credits || 0);
          const reserved = Number(alloc.reserved_credits || 0);
          if (reserved > 0) {
            return {
              invalidTransition: 'يوجد إعلانات قيد المراجعة محجوزة على هذه الباقة. بت فيها أولاً قبل الاسترداد.',
            };
          }
          const remaining = Math.max(0, Number(alloc.total_credits) - used);
          await tx
            .update(advertisementCredits)
            .set({ status: 'revoked', updatedAt: now })
            .where(eq(advertisementCredits.id, alloc.id));

          if (remaining > 0) {
            await tx.insert(creditTransactions).values({
              customerId: payRow.customer_id,
              creditAllocationId: alloc.id,
              type: 'refund',
              amount: -remaining,
              balanceAfter: 0,
              note: `استرداد الدفع وإلغاء الرصيد المتبقي (${payRow.reference})`,
              actorType: 'admin',
              actorId: req.adminUser!.id,
            });
          }
        }

        const [updatedPay] = await tx
          .update(paymentTransactions)
          .set({
            status: 'refunded',
            adminNotes: adminNotes ?? payRow.admin_notes,
            reviewedByAdminId: req.adminUser!.id,
            reviewedAt: now,
            updatedAt: now,
          })
          .where(eq(paymentTransactions.id, paymentId))
          .returning();

        await tx
          .update(packagePurchases)
          .set({ status: 'refunded', updatedAt: now })
          .where(eq(packagePurchases.id, purchase.id));

        return {
          ok: true as const,
          customerId: Number(payRow.customer_id),
          payment: updatedPay,
          notifTitle: `تم استرداد عملية الدفع (${payRow.reference})`,
          notifBody: adminNotes || 'تم إتمام الاسترداد وإلغاء الرصيد المرتبط بالباقة.',
          message: 'تم تسجيل الاسترداد وإيقاف الرصيد المرتبط بنجاح',
        };
      });

      if ('notFound' in txResult) return res.status(404).json({ error: 'عملية الدفع غير موجودة' });
      if ('duplicateError' in txResult) return res.status(409).json({ error: txResult.duplicateError });
      if ('invalidTransition' in txResult) return res.status(400).json({ error: txResult.invalidTransition });

      if (txResult.notifTitle && txResult.notifBody) {
        await notifyCustomer(
          txResult.customerId,
          'payment_update',
          txResult.notifTitle,
          txResult.notifBody,
          '/dashboard?tab=payments'
        );
      }
      await logAdminAudit(req.adminUser!.email, `payment_${action}`, 'payment_transaction', paymentId, {
        adminNotes,
      });

      if (action === 'approve') {
        await recordMascotEventLog({
          eventKey: 'payment_confirmed',
          priority: 'high',
          source: 'backend_verified',
        });
      } else if (action === 'reject') {
        await recordMascotEventLog({
          eventKey: 'payment_failed',
          priority: 'critical',
          source: 'backend_verified',
        });
      }

      res.json({ payment: txResult.payment, message: txResult.message });
    } catch (error) {
      console.error('Admin review payment error:', error);
      res.status(500).json({ error: 'تعذر معالجة مراجعة الدفع' });
    }
  });

  // ==========================================
  // ADMIN: CUSTOMERS MANAGEMENT & VIOLATIONS
  // ==========================================
  app.get('/api/admin/customers', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await syncExpiredAdvertisements();
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

      const conditions: any[] = [];
      if (status && status !== 'all') {
        conditions.push(eq(customers.status, status));
      }
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(customers.fullName, pattern),
            ilike(customers.email, pattern),
            ilike(customers.phone, pattern),
            ilike(customers.city, pattern)
          )
        );
      }

      const [customerRows, creditsRows, adsRows, purchasesRows] = await Promise.all([
        db
          .select({
            id: customers.id,
            fullName: customers.fullName,
            phone: customers.phone,
            whatsapp: customers.whatsapp,
            city: customers.city,
            email: customers.email,
            status: customers.status,
            suspensionReason: customers.suspensionReason,
            emailVerified: customers.emailVerified,
            lastLoginAt: customers.lastLoginAt,
            createdAt: customers.createdAt,
          })
          .from(customers)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(customers.createdAt)),
        db.select().from(advertisementCredits),
        db
          .select({
            customerId: advertisements.customerId,
            status: advertisements.status,
            total: count(),
          })
          .from(advertisements)
          .where(isNotNull(advertisements.customerId))
          .groupBy(advertisements.customerId, advertisements.status),
        db
          .select({
            customerId: packagePurchases.customerId,
            status: packagePurchases.status,
            total: count(),
          })
          .from(packagePurchases)
          .groupBy(packagePurchases.customerId, packagePurchases.status),
      ]);

      const now = new Date();
      const creditMap = new Map<
        number,
        { totalCredits: number; usedCredits: number; reservedCredits: number; availableCredits: number }
      >();
      for (const c of creditsRows) {
        if ((c.status === 'active' || c.status === 'exhausted') && c.expiresAt > now) {
          const cur = creditMap.get(c.customerId) || {
            totalCredits: 0,
            usedCredits: 0,
            reservedCredits: 0,
            availableCredits: 0,
          };
          cur.totalCredits += c.totalCredits;
          cur.usedCredits += c.usedCredits;
          cur.reservedCredits += c.reservedCredits;
          cur.availableCredits += Math.max(0, c.totalCredits - c.usedCredits - c.reservedCredits);
          creditMap.set(c.customerId, cur);
        }
      }

      const adMap = new Map<
        number,
        { published: number; pending: number; rejected: number; total: number }
      >();
      for (const a of adsRows) {
        if (!a.customerId) continue;
        const cur = adMap.get(a.customerId) || { published: 0, pending: 0, rejected: 0, total: 0 };
        const n = Number(a.total);
        cur.total += n;
        if (a.status === 'active') cur.published += n;
        if (a.status === 'pending_review' || a.status === 'revision_requested') cur.pending += n;
        if (a.status === 'rejected' || a.status === 'suspended') cur.rejected += n;
        adMap.set(a.customerId, cur);
      }

      const pkgMap = new Map<number, number>();
      for (const p of purchasesRows) {
        if (p.status === 'active' || p.status === 'expired') {
          pkgMap.set(p.customerId, (pkgMap.get(p.customerId) || 0) + Number(p.total));
        }
      }

      res.json({
        items: customerRows.map((c) => ({
          ...c,
          credits: creditMap.get(c.id) || {
            totalCredits: 0,
            usedCredits: 0,
            reservedCredits: 0,
            availableCredits: 0,
          },
          adsStats: adMap.get(c.id) || { published: 0, pending: 0, rejected: 0, total: 0 },
          purchasedPackagesCount: pkgMap.get(c.id) || 0,
        })),
      });
    } catch (error) {
      console.error('Admin customers list error:', error);
      res.status(500).json({ error: 'تعذر جلب قائمة العملاء' });
    }
  });

  app.get('/api/admin/customers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const cid = Number(req.params.id);
      if (Number.isNaN(cid) || cid <= 0) {
        return res.status(400).json({ error: 'معرف العميل غير صالح' });
      }

      const [customer] = await db
        .select({
          id: customers.id,
          fullName: customers.fullName,
          phone: customers.phone,
          whatsapp: customers.whatsapp,
          city: customers.city,
          email: customers.email,
          status: customers.status,
          suspensionReason: customers.suspensionReason,
          emailVerified: customers.emailVerified,
          lastLoginAt: customers.lastLoginAt,
          createdAt: customers.createdAt,
          updatedAt: customers.updatedAt,
        })
        .from(customers)
        .where(eq(customers.id, cid))
        .limit(1);

      if (!customer) return res.status(404).json({ error: 'العميل غير موجود' });

      const [
        purchases,
        credits,
        payments,
        ads,
        creditHistory,
        editRequests,
        violations,
        activityLogs,
      ] = await Promise.all([
        db
          .select()
          .from(packagePurchases)
          .where(eq(packagePurchases.customerId, cid))
          .orderBy(desc(packagePurchases.createdAt)),
        db
          .select()
          .from(advertisementCredits)
          .where(eq(advertisementCredits.customerId, cid))
          .orderBy(desc(advertisementCredits.createdAt)),
        db
          .select({
            id: paymentTransactions.id,
            reference: paymentTransactions.reference,
            packageName: packages.name,
            amount: paymentTransactions.amount,
            currency: paymentTransactions.currency,
            paymentMethod: paymentTransactions.paymentMethod,
            paymentProofUrl: paymentTransactions.paymentProofUrl,
            status: paymentTransactions.status,
            adminNotes: paymentTransactions.adminNotes,
            createdAt: paymentTransactions.createdAt,
          })
          .from(paymentTransactions)
          .leftJoin(packages, eq(paymentTransactions.packageId, packages.id))
          .where(eq(paymentTransactions.customerId, cid))
          .orderBy(desc(paymentTransactions.createdAt)),
        db
          .select({
            id: advertisements.id,
            title: advertisements.title,
            slug: advertisements.slug,
            advertisementType: advertisements.advertisementType,
            status: advertisements.status,
            customerEditCount: advertisements.customerEditCount,
            adminFinalEditRequested: advertisements.adminFinalEditRequested,
            adminFinalEditUsed: advertisements.adminFinalEditUsed,
            viewCount: advertisements.viewCount,
            createdAt: advertisements.createdAt,
          })
          .from(advertisements)
          .where(eq(advertisements.customerId, cid))
          .orderBy(desc(advertisements.createdAt)),
        db
          .select()
          .from(creditTransactions)
          .where(eq(creditTransactions.customerId, cid))
          .orderBy(desc(creditTransactions.createdAt))
          .limit(50),
        db
          .select()
          .from(advertisementEditRequests)
          .where(eq(advertisementEditRequests.customerId, cid))
          .orderBy(desc(advertisementEditRequests.createdAt)),
        db
          .select()
          .from(customerViolations)
          .where(eq(customerViolations.customerId, cid))
          .orderBy(desc(customerViolations.createdAt)),
        db
          .select()
          .from(customerActivityLogs)
          .where(eq(customerActivityLogs.customerId, cid))
          .orderBy(desc(customerActivityLogs.createdAt))
          .limit(50),
      ]);

      const adIds = ads.map((a) => a.id);
      const editHistory =
        adIds.length > 0
          ? await db
              .select()
              .from(advertisementEditHistory)
              .where(inArray(advertisementEditHistory.advertisementId, adIds))
              .orderBy(desc(advertisementEditHistory.createdAt))
              .limit(60)
          : [];

      res.json({
        customer,
        purchases,
        credits,
        payments,
        ads,
        creditHistory,
        editRequests,
        editHistory,
        violations,
        activityLogs,
      });
    } catch (error) {
      console.error('Admin customer detail error:', error);
      res.status(500).json({ error: 'تعذر جلب ملف العميل' });
    }
  });

  app.patch(
    '/api/admin/customers/:id/status',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const cid = Number(req.params.id);
        const parsed = adminCustomerStatusSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
        }

        const { status, reason } = parsed.data;
        const [updated] = await db
          .update(customers)
          .set({
            status,
            suspensionReason: status === 'active' ? null : reason || null,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, cid))
          .returning({
            id: customers.id,
            fullName: customers.fullName,
            email: customers.email,
            status: customers.status,
            suspensionReason: customers.suspensionReason,
          });

        if (!updated) return res.status(404).json({ error: 'العميل غير موجود' });

        await Promise.all([
          logAdminAudit(req.adminUser!.email, 'update_customer_status', 'customer', cid, {
            status,
            reason,
          }),
          notifyCustomer(
            cid,
            'account_status',
            status === 'active'
              ? 'تمت إعادة تفعيل حسابك'
              : status === 'suspended'
              ? 'تم إيقاف حسابك مؤقتاً'
              : 'تم حظر الحساب',
            status === 'active'
              ? 'تمت إعادة تفعيل حسابك بنجاح ويمكنك الآن متابعة إدارة إعلاناتك.'
              : reason || 'يرجى التواصل مع إدارة المنصة للمراجعة.',
            '/dashboard'
          ),
        ]);

        res.json({ customer: updated, message: 'تم تحديث حالة حساب العميل بنجاح' });
      } catch (error) {
        console.error('Admin update customer status error:', error);
        res.status(500).json({ error: 'تعذر تحديث حالة العميل' });
      }
    }
  );

  app.post(
    '/api/admin/customers/:id/verify-email',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const cid = Number(req.params.id);
        const [updated] = await db
          .update(customers)
          .set({ emailVerified: true, emailVerifyCodeHash: null, updatedAt: new Date() })
          .where(eq(customers.id, cid))
          .returning({ id: customers.id, emailVerified: customers.emailVerified });
        if (!updated) return res.status(404).json({ error: 'العميل غير موجود' });
        await logAdminAudit(req.adminUser!.email, 'verify_customer_email', 'customer', cid);
        res.json({ message: 'تم توثيق بريد العميل يدوياً' });
      } catch {
        res.status(500).json({ error: 'تعذر توثيق البريد' });
      }
    }
  );

  app.post(
    '/api/admin/customers/:id/generate-reset-code',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const cid = Number(req.params.id);
        const code = String(crypto.randomInt(100000, 999999));
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        const [updated] = await db
          .update(customers)
          .set({
            resetTokenHash: hashSha256Hex(code),
            resetTokenExpiresAt: expiresAt,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, cid))
          .returning({ id: customers.id, email: customers.email });

        if (!updated) return res.status(404).json({ error: 'العميل غير موجود' });
        await logAdminAudit(req.adminUser!.email, 'generate_customer_reset_code', 'customer', cid);

        res.json({
          code,
          resetCode: code,
          email: updated.email,
          expiresAt: expiresAt.toISOString(),
          message: 'تم توليد رمز استعادة كلمة المرور (صالح لمدة 30 دقيقة).',
        });
      } catch {
        res.status(500).json({ error: 'تعذر توليد رمز الاستعادة' });
      }
    }
  );

  app.post(
    '/api/admin/customers/:id/violations',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const cid = Number(req.params.id);
        const parsed = adminCustomerViolationSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات المخالفة غير صالحة' });
        }

        const d = parsed.data;
        const [cust] = await db
          .select({ id: customers.id })
          .from(customers)
          .where(eq(customers.id, cid))
          .limit(1);
        if (!cust) return res.status(404).json({ error: 'العميل غير موجود' });

        const violation = await db.transaction(async (tx) => {
          const [v] = await tx
            .insert(customerViolations)
            .values({
              customerId: cid,
              advertisementId: d.advertisementId || null,
              adminId: req.adminUser!.id,
              reason: d.reason,
              severity: d.severity,
              notes: d.notes || null,
              accountSuspended: Boolean(d.suspendAccount),
            })
            .returning();

          if (d.advertisementId) {
            await tx
              .update(advertisements)
              .set({
                status: 'suspended',
                suspendedReason: d.reason,
                reviewedAt: new Date(),
                reviewedByAdminId: req.adminUser!.id,
                updatedAt: new Date(),
              })
              .where(
                and(eq(advertisements.id, d.advertisementId), eq(advertisements.customerId, cid))
              );

            await tx.insert(advertisementReviews).values({
              advertisementId: d.advertisementId,
              adminId: req.adminUser!.id,
              action: 'suspend',
              toStatus: 'suspended',
              notes: `مخالفة: ${d.reason}`,
            });
          }

          if (d.suspendAccount) {
            await tx
              .update(customers)
              .set({
                status: 'suspended',
                suspensionReason: d.reason,
                updatedAt: new Date(),
              })
              .where(eq(customers.id, cid));
          }

          return v;
        });

        await Promise.all([
          logAdminAudit(req.adminUser!.email, 'log_customer_violation', 'customer', cid, {
            reason: d.reason,
            suspendAccount: d.suspendAccount,
            advertisementId: d.advertisementId,
          }),
          notifyCustomer(
            cid,
            'violation',
            'تنبيه مخالفة إدارية',
            `تم تسجيل مخالفة: ${d.reason}${d.suspendAccount ? ' — تم إيقاف الحساب مؤقتاً.' : ''}`,
            '/dashboard'
          ),
        ]);

        res.status(201).json({ violation, message: 'تم تسجيل المخالفة واتخاذ الإجراء بنجاح' });
      } catch (error) {
        console.error('Log customer violation error:', error);
        res.status(500).json({ error: 'تعذر تسجيل المخالفة' });
      }
    }
  );

  // ==========================================
  // ADMIN: CUSTOMER AD SUBMISSION MODERATION & EDIT REQUESTS
  // ==========================================
  app.get('/api/admin/customer-ads', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await syncExpiredAdvertisements();
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const conditions: any[] = [isNotNull(advertisements.customerId)];
      if (status && status !== 'all') {
        conditions.push(eq(advertisements.status, status));
      }
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(advertisements.title, pattern),
            ilike(customers.fullName, pattern),
            ilike(customers.email, pattern),
            ilike(customers.phone, pattern)
          )
        );
      }

      const items = await db
        .select({
          id: advertisements.id,
          title: advertisements.title,
          slug: advertisements.slug,
          description: advertisements.description,
          advertisementType: advertisements.advertisementType,
          categoryId: advertisements.categoryId,
          categoryName: categories.name,
          customerId: advertisements.customerId,
          customerName: customers.fullName,
          customerEmail: customers.email,
          customerPhone: customers.phone,
          customerStatus: customers.status,
          mainImage: advertisements.mainImage,
          price: advertisements.price,
          currency: advertisements.currency,
          city: advertisements.city,
          contactPhone: advertisements.contactPhone,
          whatsapp: advertisements.whatsapp,
          customFields: advertisements.customFields,
          isFeatured: advertisements.isFeatured,
          status: advertisements.status,
          customerEditCount: advertisements.customerEditCount,
          adminFinalEditRequested: advertisements.adminFinalEditRequested,
          adminFinalEditUsed: advertisements.adminFinalEditUsed,
          editingLocked: advertisements.editingLocked,
          reviewNotes: advertisements.reviewNotes,
          reviewedAt: advertisements.reviewedAt,
          suspendedReason: advertisements.suspendedReason,
          expiresAt: advertisements.expiresAt,
          viewCount: advertisements.viewCount,
          createdAt: advertisements.createdAt,
          updatedAt: advertisements.updatedAt,
        })
        .from(advertisements)
        .innerJoin(customers, eq(advertisements.customerId, customers.id))
        .innerJoin(categories, eq(advertisements.categoryId, categories.id))
        .where(and(...conditions))
        .orderBy(desc(advertisements.updatedAt), desc(advertisements.createdAt));

      res.json({ items });
    } catch (error) {
      console.error('Admin customer ads error:', error);
      res.status(500).json({ error: 'تعذر جلب إعلانات العملاء' });
    }
  });

  app.get(
    '/api/admin/customer-ads/:id/history',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const adId = Number(req.params.id);
        const [reviews, editHistory, editRequests, gallery] = await Promise.all([
          db
            .select()
            .from(advertisementReviews)
            .where(eq(advertisementReviews.advertisementId, adId))
            .orderBy(desc(advertisementReviews.createdAt)),
          db
            .select()
            .from(advertisementEditHistory)
            .where(eq(advertisementEditHistory.advertisementId, adId))
            .orderBy(desc(advertisementEditHistory.createdAt)),
          db
            .select()
            .from(advertisementEditRequests)
            .where(eq(advertisementEditRequests.advertisementId, adId))
            .orderBy(desc(advertisementEditRequests.createdAt)),
          db
            .select()
            .from(advertisementImages)
            .where(eq(advertisementImages.advertisementId, adId))
            .orderBy(asc(advertisementImages.sortOrder)),
        ]);

        res.json({
          reviews,
          editHistory,
          editRequests,
          galleryImages: gallery.map((g) => g.imageUrl),
        });
      } catch (error) {
        console.error('Ad history error:', error);
        res.status(500).json({ error: 'تعذر جلب سجل الإعلان' });
      }
    }
  );

  app.post(
    '/api/admin/customer-ads/:id/review',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const adId = Number(req.params.id);
        if (Number.isNaN(adId) || adId <= 0) {
          return res.status(400).json({ error: 'معرف الإعلان غير صالح' });
        }

        const parsed = adminAdReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات المراجعة غير صالحة' });
        }

        const d = parsed.data;
        const now = new Date();

        const txResult = await db.transaction(async (tx) => {
          const lockRes = await tx.execute(sql`
            SELECT * FROM advertisements WHERE id = ${adId} AND customer_id IS NOT NULL FOR UPDATE
          `);
          const ad = (lockRes.rows || [])[0] as any;
          if (!ad) return { notFound: true as const };

          const prevStatus = String(ad.status);
          const customerId = Number(ad.customer_id);
          const allocId = ad.credit_allocation_id ? Number(ad.credit_allocation_id) : null;

          if (d.action === 'approve') {
            if (prevStatus === 'active') {
              return { invalidState: 'هذا الإعلان منشور ونشط بالفعل.' as const };
            }

            // Convert reserved -> consumed ONLY if not already consumed
            if (allocId) {
              const alreadyConsumed = await tx
                .select({ id: creditTransactions.id })
                .from(creditTransactions)
                .where(
                  and(
                    eq(creditTransactions.advertisementId, adId),
                    eq(creditTransactions.type, 'consume')
                  )
                )
                .limit(1);

              if (alreadyConsumed.length === 0) {
                const allocRows = await tx.execute(sql`
                  SELECT * FROM advertisement_credits WHERE id = ${allocId} FOR UPDATE
                `);
                const alloc = (allocRows.rows || [])[0] as any;
                if (alloc) {
                  const newReserved = Math.max(0, Number(alloc.reserved_credits) - 1);
                  const newUsed = Number(alloc.used_credits) + 1;
                  const remaining = Math.max(0, Number(alloc.total_credits) - newUsed - newReserved);
                  const nextAllocStatus = remaining === 0 && newReserved === 0 ? 'exhausted' : alloc.status;

                  await tx
                    .update(advertisementCredits)
                    .set({
                      reservedCredits: newReserved,
                      usedCredits: newUsed,
                      status: nextAllocStatus,
                      updatedAt: now,
                    })
                    .where(eq(advertisementCredits.id, allocId));

                  await tx.insert(creditTransactions).values({
                    customerId,
                    creditAllocationId: allocId,
                    advertisementId: adId,
                    type: 'consume',
                    amount: 0,
                    balanceAfter: remaining,
                    note: `اعتماد ونشر الإعلان واستهلاك 1 رصيد نهائياً: ${ad.title}`,
                    actorType: 'admin',
                    actorId: req.adminUser!.id,
                  });
                }
              }
            }

            const expiresAt =
              d.durationDays && Number(d.durationDays) > 0
                ? new Date(now.getTime() + Number(d.durationDays) * 86400_000)
                : ad.expires_at
                ? new Date(ad.expires_at)
                : new Date(now.getTime() + 30 * 86400_000);

            const [updatedAd] = await tx
              .update(advertisements)
              .set({
                status: 'active',
                startAt: now,
                expiresAt,
                isFeatured: d.isFeatured ?? ad.is_featured,
                reviewNotes: d.notes || null,
                reviewedAt: now,
                reviewedByAdminId: req.adminUser!.id,
                suspendedReason: null,
                updatedAt: now,
              })
              .where(eq(advertisements.id, adId))
              .returning();

            await tx.insert(advertisementReviews).values({
              advertisementId: adId,
              adminId: req.adminUser!.id,
              action: 'approve',
              fromStatus: prevStatus,
              toStatus: 'active',
              notes: d.notes || 'تمت الموافقة ونشر الإعلان',
            });

            return {
              ok: true as const,
              customerId,
              ad: updatedAd,
              notifTitle: `تمت الموافقة ونشر إعلانك: ${updatedAd.title}`,
              notifBody: 'أصبح إعلانك متاحاً الآن للجميع على منصة دليل.',
              notifLink: `/ad/${updatedAd.slug}`,
              message: 'تم اعتماد الإعلان ونشره وتثبيت خصم الرصيد بنجاح',
            };
          }

          if (d.action === 'reject') {
            if (allocId) {
              const consumedOrReleased = await tx
                .select({ id: creditTransactions.id })
                .from(creditTransactions)
                .where(
                  and(
                    eq(creditTransactions.advertisementId, adId),
                    inArray(creditTransactions.type, ['consume', 'release'])
                  )
                )
                .limit(1);

              if (consumedOrReleased.length === 0) {
                const allocRows = await tx.execute(sql`
                  SELECT * FROM advertisement_credits WHERE id = ${allocId} FOR UPDATE
                `);
                const alloc = (allocRows.rows || [])[0] as any;
                if (alloc && Number(alloc.reserved_credits) > 0) {
                  const newReserved = Math.max(0, Number(alloc.reserved_credits) - 1);
                  const remaining =
                    Number(alloc.total_credits) - Number(alloc.used_credits) - newReserved;
                  await tx
                    .update(advertisementCredits)
                    .set({ reservedCredits: newReserved, updatedAt: now })
                    .where(eq(advertisementCredits.id, allocId));

                  await tx.insert(creditTransactions).values({
                    customerId,
                    creditAllocationId: allocId,
                    advertisementId: adId,
                    type: 'release',
                    amount: 1,
                    balanceAfter: Math.max(0, remaining),
                    note: `إرجاع الرصيد المحجوز بعد رفض الإعلان: ${ad.title}`,
                    actorType: 'admin',
                    actorId: req.adminUser!.id,
                  });
                }
              }
            }

            const [updatedAd] = await tx
              .update(advertisements)
              .set({
                status: 'rejected',
                reviewNotes: d.notes || 'تم رفض الإعلان من المراجعة',
                reviewedAt: now,
                reviewedByAdminId: req.adminUser!.id,
                updatedAt: now,
              })
              .where(eq(advertisements.id, adId))
              .returning();

            await tx.insert(advertisementReviews).values({
              advertisementId: adId,
              adminId: req.adminUser!.id,
              action: 'reject',
              fromStatus: prevStatus,
              toStatus: 'rejected',
              notes: d.notes || 'تم رفض الإعلان',
            });

            return {
              ok: true as const,
              customerId,
              ad: updatedAd,
              notifTitle: `تم رفض إعلانك: ${updatedAd.title}`,
              notifBody: d.notes || 'لم يوافق الإعلان معايير النشر، وتم إرجاع الرصيد المحجوز إلى حسابك.',
              notifLink: '/dashboard?tab=ads',
              message: 'تم رفض الإعلان وإعادة الرصيد المحجوز للعميل',
            };
          }

          if (d.action === 'request_revision') {
            const [updatedAd] = await tx
              .update(advertisements)
              .set({
                status: 'revision_requested',
                reviewNotes: d.notes || 'يرجى إجراء التعديلات المطلوبة وإعادة الإرسال.',
                reviewedAt: now,
                reviewedByAdminId: req.adminUser!.id,
                updatedAt: now,
              })
              .where(eq(advertisements.id, adId))
              .returning();

            await tx.insert(advertisementReviews).values({
              advertisementId: adId,
              adminId: req.adminUser!.id,
              action: 'request_revision',
              fromStatus: prevStatus,
              toStatus: 'revision_requested',
              notes: d.notes || 'مطلوب تعديل من العميل',
            });

            return {
              ok: true as const,
              customerId,
              ad: updatedAd,
              notifTitle: `مطلوب تعديل على إعلانك: ${updatedAd.title}`,
              notifBody: d.notes || 'يرجى مراجعة ملاحظات الإدارة وتعديل الإعلان لإعادة نشره.',
              notifLink: '/dashboard?tab=ads',
              message: 'تم إرسال طلب التعديل للعميل مع الاحتفاظ بالرصيد المحجوز',
            };
          }

          if (d.action === 'suspend') {
            const reasonText = d.violationReason || d.notes || 'مخالفة شروط وضوابط النشر';
            const [updatedAd] = await tx
              .update(advertisements)
              .set({
                status: 'suspended',
                suspendedReason: reasonText,
                reviewNotes: d.notes || reasonText,
                reviewedAt: now,
                reviewedByAdminId: req.adminUser!.id,
                updatedAt: now,
              })
              .where(eq(advertisements.id, adId))
              .returning();

            await tx.insert(advertisementReviews).values({
              advertisementId: adId,
              adminId: req.adminUser!.id,
              action: 'suspend',
              fromStatus: prevStatus,
              toStatus: 'suspended',
              notes: reasonText,
            });

            if (d.violationReason) {
              await tx.insert(customerViolations).values({
                customerId,
                advertisementId: adId,
                adminId: req.adminUser!.id,
                reason: d.violationReason,
                severity: d.violationSeverity || 'medium',
                notes: d.notes || null,
                accountSuspended: Boolean(d.suspendAccount),
              });
            }

            if (d.suspendAccount) {
              await tx
                .update(customers)
                .set({ status: 'suspended', suspensionReason: reasonText, updatedAt: now })
                .where(eq(customers.id, customerId));
            }

            return {
              ok: true as const,
              customerId,
              ad: updatedAd,
              notifTitle: `تم تعليق إعلانك: ${updatedAd.title}`,
              notifBody: `السبب: ${reasonText}`,
              notifLink: '/dashboard?tab=ads',
              message: 'تم تعليق الإعلان المخالف بنجاح',
            };
          }

          // reactivate
          const [updatedAd] = await tx
            .update(advertisements)
            .set({
              status: 'active',
              suspendedReason: null,
              reviewNotes: d.notes || null,
              reviewedAt: now,
              reviewedByAdminId: req.adminUser!.id,
              updatedAt: now,
            })
            .where(eq(advertisements.id, adId))
            .returning();

          await tx.insert(advertisementReviews).values({
            advertisementId: adId,
            adminId: req.adminUser!.id,
            action: 'reactivate',
            fromStatus: prevStatus,
            toStatus: 'active',
            notes: d.notes || 'تمت إعادة تفعيل الإعلان',
          });

          return {
            ok: true as const,
            customerId,
            ad: updatedAd,
            notifTitle: `تمت إعادة تفعيل إعلانك: ${updatedAd.title}`,
            notifBody: 'عاد إعلانك للظهور على منصة دليل.',
            notifLink: `/ad/${updatedAd.slug}`,
            message: 'تمت إعادة تفعيل الإعلان بنجاح',
          };
        });

        if ('notFound' in txResult) return res.status(404).json({ error: 'إعلان العميل غير موجود' });
        if ('invalidState' in txResult) return res.status(400).json({ error: txResult.invalidState });

        await Promise.all([
          logAdminAudit(req.adminUser!.email, `customer_ad_${d.action}`, 'advertisement', adId, {
            notes: d.notes,
          }),
          notifyCustomer(
            txResult.customerId,
            'ad_review',
            txResult.notifTitle,
            txResult.notifBody,
            txResult.notifLink
          ),
        ]);

        if (d.action === 'approve') {
          await recordMascotEventLog({
            eventKey: 'ad_published',
            priority: 'high',
            source: 'backend_verified',
          });
        } else if (d.action === 'reject') {
          await recordMascotEventLog({
            eventKey: 'ad_rejected',
            priority: 'high',
            source: 'backend_verified',
          });
        } else if (d.action === 'suspend') {
          await recordMascotEventLog({
            eventKey: 'important_warning',
            priority: 'critical',
            source: 'backend_verified',
          });
        }

        res.json({ ad: txResult.ad, message: txResult.message });
      } catch (error) {
        console.error('Admin review customer ad error:', error);
        res.status(500).json({ error: 'تعذر تنفيذ إجراء المراجعة' });
      }
    }
  );

  // ==========================================
  // ADMIN: 3RD FINAL EDIT REQUESTS
  // ==========================================
  app.get('/api/admin/edit-requests', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const items = await db
        .select({
          id: advertisementEditRequests.id,
          advertisementId: advertisementEditRequests.advertisementId,
          adTitle: advertisements.title,
          adSlug: advertisements.slug,
          adStatus: advertisements.status,
          customerEditCount: advertisements.customerEditCount,
          adminFinalEditUsed: advertisements.adminFinalEditUsed,
          customerId: advertisementEditRequests.customerId,
          customerName: customers.fullName,
          customerEmail: customers.email,
          customerPhone: customers.phone,
          requestedChanges: advertisementEditRequests.requestedChanges,
          explanation: advertisementEditRequests.explanation,
          supportingImages: advertisementEditRequests.supportingImages,
          status: advertisementEditRequests.status,
          adminNotes: advertisementEditRequests.adminNotes,
          completedAt: advertisementEditRequests.completedAt,
          createdAt: advertisementEditRequests.createdAt,
          updatedAt: advertisementEditRequests.updatedAt,
        })
        .from(advertisementEditRequests)
        .innerJoin(advertisements, eq(advertisementEditRequests.advertisementId, advertisements.id))
        .innerJoin(customers, eq(advertisementEditRequests.customerId, customers.id))
        .where(status && status !== 'all' ? eq(advertisementEditRequests.status, status) : undefined)
        .orderBy(desc(advertisementEditRequests.createdAt));

      res.json({ items });
    } catch (error) {
      console.error('Admin edit requests list error:', error);
      res.status(500).json({ error: 'تعذر جلب طلبات التعديل النهائي' });
    }
  });

  app.post(
    '/api/admin/edit-requests/:id/review',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const reqId = Number(req.params.id);
        const parsed = adminEditRequestReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
        }

        const [row] = await db
          .select()
          .from(advertisementEditRequests)
          .where(eq(advertisementEditRequests.id, reqId))
          .limit(1);

        if (!row) return res.status(404).json({ error: 'طلب التعديل غير موجود' });
        if (row.status === 'completed') {
          return res.status(400).json({ error: 'تم تنفيذ هذا الطلب وإغلاقه مسبقاً' });
        }

        const nextStatus =
          parsed.data.action === 'approve'
            ? 'approved'
            : parsed.data.action === 'reject'
            ? 'rejected'
            : 'clarification_needed';
        const [updated] = await db
          .update(advertisementEditRequests)
          .set({
            status: nextStatus,
            adminNotes: parsed.data.adminNotes || row.adminNotes,
            reviewedByAdminId: req.adminUser!.id,
            updatedAt: new Date(),
          })
          .where(eq(advertisementEditRequests.id, reqId))
          .returning();

        await Promise.all([
          logAdminAudit(req.adminUser!.email, `edit_request_${nextStatus}`, 'advertisement_edit_request', reqId),
          notifyCustomer(
            row.customerId,
            'edit_request',
            nextStatus === 'approved'
              ? 'تمت الموافقة المبدئية على طلب التعديل النهائي'
              : nextStatus === 'rejected'
              ? 'تم رفض طلب التعديل النهائي'
              : 'مطلوب توضيح بخصوص طلب التعديل',
            parsed.data.adminNotes || 'يرجى مراجعة حالة طلب التعديل في لوحتك.',
            '/dashboard?tab=edit_requests'
          ),
        ]);

        res.json({ editRequest: updated, message: 'تم تحديث حالة طلب التعديل بنجاح' });
      } catch (error) {
        console.error('Review edit request error:', error);
        res.status(500).json({ error: 'تعذر معالجة طلب التعديل' });
      }
    }
  );

  app.post(
    '/api/admin/edit-requests/:id/apply-final-edit',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const reqId = Number(req.params.id);
        const parsed = customerAdInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'بيانات التعديل النهائي غير صالحة',
          });
        }

        const data = parsed.data;
        const customFields = validateCustomFields(data.advertisementType, data.customFields);
        const now = new Date();

        const txResult = await db.transaction(async (tx) => {
          const reqLock = await tx.execute(sql`
            SELECT * FROM advertisement_edit_requests WHERE id = ${reqId} FOR UPDATE
          `);
          const editReq = (reqLock.rows || [])[0] as any;
          if (!editReq) return { notFound: true as const };
          if (editReq.status === 'completed') {
            return { invalidState: 'تم تطبيق التعديل النهائي لهذا الطلب مسبقاً.' as const };
          }

          const adLock = await tx.execute(sql`
            SELECT * FROM advertisements WHERE id = ${editReq.advertisement_id} FOR UPDATE
          `);
          const ad = (adLock.rows || [])[0] as any;
          if (!ad) return { notFound: true as const };
          if (ad.admin_final_edit_used) {
            return { invalidState: 'تم استهلاك التعديل الإداري النهائي الوحيد لهذا الإعلان مسبقاً.' as const };
          }

          const newSlug = await generateUniqueCustomerAdSlug(data.title, Number(ad.id));
          const prevSnapshot = buildAdSnapshot({
            title: ad.title,
            description: ad.description,
            advertisementType: ad.advertisement_type,
            categoryId: ad.category_id,
            mainImage: ad.main_image,
            price: ad.price,
            oldPrice: ad.old_price,
            currency: ad.currency,
            city: ad.city,
            location: ad.location,
            advertiserName: ad.advertiser_name,
            contactPhone: ad.contact_phone,
            whatsapp: ad.whatsapp,
            externalUrl: ad.external_url,
            customFields: ad.custom_fields || {},
            status: ad.status,
          });

          const [updatedAd] = await tx
            .update(advertisements)
            .set({
              title: data.title,
              slug: newSlug,
              description: data.description,
              advertisementType: data.advertisementType,
              categoryId: data.categoryId,
              mainImage: data.mainImage || null,
              price: data.price !== '' && data.price != null ? String(data.price) : null,
              oldPrice: data.oldPrice !== '' && data.oldPrice != null ? String(data.oldPrice) : null,
              currency: data.currency || 'ر.س',
              city: data.city || null,
              location: data.location || null,
              advertiserName: data.advertiserName || ad.advertiser_name,
              contactPhone: data.contactPhone,
              whatsapp: data.whatsapp || ad.whatsapp,
              externalUrl: data.externalUrl || null,
              customFields,
              adminFinalEditUsed: true,
              editingLocked: true,
              reviewedAt: now,
              reviewedByAdminId: req.adminUser!.id,
              updatedAt: now,
            })
            .where(eq(advertisements.id, Number(ad.id)))
            .returning();

          if (Array.isArray(data.galleryImages) && data.galleryImages.length > 0) {
            await tx.delete(advertisementImages).where(eq(advertisementImages.advertisementId, Number(ad.id)));
            await tx.insert(advertisementImages).values(
              data.galleryImages.map((url, idx) => ({
                advertisementId: Number(ad.id),
                imageUrl: url,
                sortOrder: idx,
              }))
            );
          }

          const [completedReq] = await tx
            .update(advertisementEditRequests)
            .set({
              status: 'completed',
              adminNotes: data.editNote || 'تم تنفيذ التعديل النهائي المعتمد من الإدارة.',
              reviewedByAdminId: req.adminUser!.id,
              completedAt: now,
              updatedAt: now,
            })
            .where(eq(advertisementEditRequests.id, reqId))
            .returning();

          await tx.insert(advertisementEditHistory).values({
            advertisementId: Number(ad.id),
            actorType: 'admin',
            actorId: req.adminUser!.id,
            editType: 'admin_final_edit',
            editNumber: 3,
            previousSnapshot: prevSnapshot,
            newSnapshot: buildAdSnapshot(updatedAd),
            note: data.editNote || 'التعديل الإداري النهائي الثالث وإغلاق التعديلات الإضافية',
          });

          await tx.insert(advertisementReviews).values({
            advertisementId: Number(ad.id),
            adminId: req.adminUser!.id,
            action: 'final_edit',
            fromStatus: ad.status,
            toStatus: updatedAd.status,
            notes: data.editNote || 'تنفيذ التعديل الإداري النهائي وقفل التعديلات',
          });

          return {
            ok: true as const,
            customerId: Number(editReq.customer_id),
            ad: updatedAd,
            editRequest: completedReq,
          };
        });

        if ('notFound' in txResult) return res.status(404).json({ error: 'الطلب أو الإعلان غير موجود' });
        if ('invalidState' in txResult) return res.status(400).json({ error: txResult.invalidState });

        await Promise.all([
          logAdminAudit(req.adminUser!.email, 'apply_admin_final_edit', 'advertisement', txResult.ad.id, {
            editRequestId: reqId,
          }),
          notifyCustomer(
            txResult.customerId,
            'edit_completed',
            `تم تنفيذ التعديل النهائي على إعلانك: ${txResult.ad.title}`,
            'طبّقت الإدارة التعديل النهائي المعتمد على إعلانك وتم إغلاق التعديلات الإضافية لهذا الإعلان.',
            '/dashboard?tab=ads'
          ),
        ]);

        res.json({
          ad: txResult.ad,
          editRequest: txResult.editRequest,
          message: 'تم تطبيق التعديل النهائي وقفل التعديلات الإضافية للإعلان بنجاح',
        });
      } catch (error) {
        console.error('Apply admin final edit error:', error);
        res.status(500).json({ error: 'تعذر تنفيذ التعديل النهائي' });
      }
    }
  );
}
