import { z } from 'zod';

export const AD_TYPES = ['job', 'product', 'store', 'real_estate', 'service', 'general'] as const;
export type AdType = (typeof AD_TYPES)[number];

export const AD_STATUSES = [
  'draft',
  'pending_review',
  'active',
  'rejected',
  'revision_requested',
  'paused',
  'suspended',
  'expired',
  'archived',
] as const;
export type AdStatus = (typeof AD_STATUSES)[number];

export const ALLOWED_CURRENCIES = ['ر.ي', '$', 'ر.س'] as const;
export type AllowedCurrency = (typeof ALLOWED_CURRENCIES)[number];

export const REQUEST_STATUSES = [
  'new',
  'reviewing',
  'contacted',
  'approved',
  'rejected',
  'completed',
] as const;

export const BANNER_PLACEMENTS = [
  'site_top',
  'home_hero',
  'home_between',
  'home_bottom',
  'category_page',
  'offers_page',
  'popup',
] as const;

export const BANNER_MEDIA_TYPES = ['image', 'video'] as const;

export const BANNER_SIZES = [
  'default',
  'compact',
  'medium',
  'large',
  'square',
  'portrait',
  'custom',
] as const;

export const DEVICE_TARGETS = ['all', 'desktop', 'mobile'] as const;

export function isSafeUrl(val: string | null | undefined): boolean {
  if (!val || val.trim() === '') return true;
  const trimmed = val.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const safeOptionalUrl = z
  .string()
  .max(2000)
  .refine((v) => isSafeUrl(v), { message: 'الرابط يجب أن يبدأ بـ http:// أو https:// أو مساراً داخلياً' })
  .optional()
  .nullable();

export const jobFieldsSchema = z
  .object({
    jobTitle: z.string().max(200).optional().default(''),
    companyName: z.string().max(200).optional().default(''),
    workLocation: z.string().max(200).optional().default(''),
    salary: z.string().max(120).optional().default(''),
    employmentType: z.string().max(100).optional().default(''),
    qualifications: z.string().max(2000).optional().default(''),
    experience: z.string().max(500).optional().default(''),
    applyMethod: z.string().max(500).optional().default(''),
    applyLink: safeOptionalUrl,
  })
  .passthrough();

export const productFieldsSchema = z
  .object({
    productCondition: z.string().max(100).optional().default(''),
    storeName: z.string().max(200).optional().default(''),
    productLink: safeOptionalUrl,
  })
  .passthrough();

export const storeFieldsSchema = z
  .object({
    businessType: z.string().max(150).optional().default(''),
    address: z.string().max(300).optional().default(''),
    coverImage: safeOptionalUrl,
    socialLinksText: z.string().max(1000).optional().default(''),
  })
  .passthrough();

export const realEstateFieldsSchema = z
  .object({
    propertyType: z.string().max(100).optional().default(''),
    dealType: z.string().max(50).optional().default(''),
    areaSqm: z.string().max(50).optional().default(''),
    rooms: z.string().max(30).optional().default(''),
    bathrooms: z.string().max(30).optional().default(''),
  })
  .passthrough();

export const serviceFieldsSchema = z
  .object({
    providerName: z.string().max(200).optional().default(''),
    serviceScope: z.string().max(300).optional().default(''),
  })
  .passthrough();

export const generalFieldsSchema = z
  .object({
    extraNotes: z.string().max(2000).optional().default(''),
  })
  .passthrough();

export function validateCustomFields(
  type: AdType,
  rawFields: unknown
): Record<string, unknown> {
  const obj = typeof rawFields === 'object' && rawFields !== null ? rawFields : {};
  switch (type) {
    case 'job':
      return jobFieldsSchema.parse(obj);
    case 'product':
      return productFieldsSchema.parse(obj);
    case 'store':
      return storeFieldsSchema.parse(obj);
    case 'real_estate':
      return realEstateFieldsSchema.parse(obj);
    case 'service':
      return serviceFieldsSchema.parse(obj);
    case 'general':
    default:
      return generalFieldsSchema.parse(obj);
  }
}

export const advertisementInputSchema = z.object({
  title: z.string().trim().min(3, 'عنوان الإعلان يجب أن لا يقل عن 3 أحرف').max(220),
  slug: z.string().trim().max(250).optional(),
  description: z.string().trim().min(10, 'وصف الإعلان يجب أن لا يقل عن 10 أحرف').max(15000),
  advertisementType: z.enum(AD_TYPES),
  categoryId: z.coerce.number().int().positive('يجب اختيار التصنيف'),
  mainImage: safeOptionalUrl,
  galleryImages: z.array(z.string().refine((v) => isSafeUrl(v))).max(15).optional().default([]),
  price: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional(),
  oldPrice: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional(),
  currency: z
    .enum(ALLOWED_CURRENCIES, { message: 'العملة يجب أن تكون ريال يمني أو دولار أمريكي أو ريال سعودي' })
    .optional()
    .default('ر.ي'),
  city: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().max(250).optional().nullable(),
  advertiserName: z.string().trim().max(200).optional().nullable(),
  contactPhone: z.string().trim().max(50).optional().nullable(),
  whatsapp: z.string().trim().max(50).optional().nullable(),
  externalUrl: safeOptionalUrl,
  customFields: z.record(z.string(), z.unknown()).optional().default({}),
  isFeatured: z.boolean().optional().default(false),
  status: z.enum(AD_STATUSES).optional().default('draft'),
  startAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  durationDays: z.union([z.coerce.number().int().positive().max(3650), z.literal(''), z.null()]).optional(),
  sortOrder: z.coerce.number().int().optional().default(0),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'اسم التصنيف مطلوب').max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  icon: z.string().trim().min(1).max(60).optional().default('Layers'),
  image: safeOptionalUrl,
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().optional().default(0),
});

export const bannerInputSchema = z.object({
  title: z.string().trim().max(200).optional().default(''),
  description: z.string().trim().max(500).optional().nullable(),
  mediaType: z.enum(BANNER_MEDIA_TYPES).optional().default('image'),
  imageUrl: z
    .string()
    .trim()
    .min(1, 'وسائط البنر (صورة أو فيديو) مطلوبة')
    .refine((v) => isSafeUrl(v), 'رابط الصورة أو الفيديو غير صالح'),
  targetUrl: safeOptionalUrl,
  placement: z.enum(BANNER_PLACEMENTS).default('home_hero'),
  deviceTarget: z.enum(DEVICE_TARGETS).default('all'),
  bannerSize: z.enum(BANNER_SIZES).optional().default('default'),
  customWidth: z.string().trim().max(30).optional().nullable(),
  customHeight: z.union([z.coerce.number().int().min(60).max(1600), z.literal(''), z.null()]).optional(),
  customHeightMobile: z
    .union([z.coerce.number().int().min(60).max(1200), z.literal(''), z.null()])
    .optional(),
  allowSound: z.boolean().optional().default(true),
  startAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().optional().default(0),
});

export const NOTIFICATION_RECIPIENTS = ['customer', 'admin', 'all'] as const;
export const NOTIFICATION_KINDS = [
  'ad_new',
  'offer_new',
  'request_new',
  'message_new',
  'announcement',
] as const;

export const notificationInputSchema = z.object({
  recipientType: z.enum(NOTIFICATION_RECIPIENTS).default('customer'),
  notificationType: z.enum(NOTIFICATION_KINDS).default('announcement'),
  title: z.string().trim().min(2, 'عنوان الإشعار مطلوب').max(200),
  body: z.string().trim().min(2, 'محتوى الإشعار مطلوب').max(2000),
  linkUrl: safeOptionalUrl,
  playSound: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

export const adminLoginInputSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(200),
  password: z.string().min(4, 'يرجى إدخال كلمة المرور').max(200),
});

export const adminPasswordSetupSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم الكامل مطلوب').max(120).optional(),
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(200),
  password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف').max(200),
});

export const adminChangePasswordSchema = z.object({
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(8, 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف').max(200),
});

export const offerInputSchema = z.object({
  title: z.string().trim().min(2, 'عنوان العرض مطلوب').max(200),
  description: z.string().trim().max(3000).optional().nullable(),
  imageUrl: safeOptionalUrl,
  oldPrice: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional(),
  newPrice: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional().default(0),
  currency: z
    .enum(ALLOWED_CURRENCIES, { message: 'العملة يجب أن تكون ريال يمني أو دولار أمريكي أو ريال سعودي' })
    .optional()
    .default('ر.ي'),
  startAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  providerName: z.string().trim().max(200).optional().nullable(),
  advertisementId: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
});

export const pageInputSchema = z.object({
  title: z.string().trim().min(2, 'عنوان الصفحة مطلوب').max(200),
  slug: z.string().trim().min(2, 'الرابط المختصر مطلوب').max(120),
  content: z.string().trim().min(5, 'محتوى الصفحة مطلوب').max(50000),
  featuredImage: safeOptionalUrl,
  metaDescription: z.string().trim().max(300).optional().nullable(),
  extraData: z.record(z.string(), z.unknown()).optional().default({}),
  isPublished: z.boolean().optional().default(true),
});

export const adRequestInputSchema = z.object({
  customerName: z.string().trim().min(2, 'الاسم الكامل مطلوب').max(120),
  phone: z.string().trim().min(6, 'رقم الهاتف مطلوب').max(40),
  whatsapp: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')).nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  advertisementType: z.string().trim().min(2, 'نوع الإعلان مطلوب').max(80),
  categoryName: z.string().trim().max(120).optional().nullable(),
  packageName: z.string().trim().max(120).optional().nullable(),
  durationDays: z.union([z.coerce.number().int().min(1).max(365), z.literal(''), z.null()]).optional(),
  isFeatured: z.boolean().optional().default(false),
  imageUrl: safeOptionalUrl,
  requestDescription: z.string().trim().min(10, 'يرجى كتابة وصف مختصر للطلب (10 أحرف على الأقل)').max(3000),
  preferredContact: z.enum(['whatsapp', 'phone', 'email']).default('whatsapp'),
});

export const contactMessageInputSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(120),
  email: z.string().trim().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')).nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  subject: z.string().trim().min(2, 'موضوع الرسالة مطلوب').max(200),
  message: z.string().trim().min(5, 'نص الرسالة مطلوب').max(5000),
});

export const AI_TRAINING_CATEGORIES = [
  'general',
  'jobs',
  'real_estate',
  'stores',
  'products',
  'services',
  'faq',
  'policy',
] as const;

export const aiTrainingInputSchema = z.object({
  title: z.string().trim().min(2, 'عنوان القاعدة التدريبية مطلوب').max(200),
  category: z.enum(AI_TRAINING_CATEGORIES).default('general'),
  questionPattern: z.string().trim().max(500).optional().nullable(),
  answerGuidance: z.string().trim().min(5, 'محتوى التوجيه أو الإجابة مطلوب').max(5000),
  priority: z.coerce.number().int().min(-100).max(1000).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const aiAssistantConfigSchema = z.object({
  enabled: z.boolean(),
  name: z.string().trim().min(2, 'اسم المساعد مطلوب').max(60),
  welcomeMessage: z.string().trim().min(5, 'رسالة الترحيب مطلوبة').max(600),
  systemPrompt: z.string().trim().min(10, 'التعليمات الأساسية للتدريب مطلوبة').max(6000),
  strictPlatformOnly: z.boolean(),
  suggestedQuestions: z.array(z.string().trim().min(2).max(160)).max(8),
});

export const publicAssistantChatSchema = z.object({
  message: z.string().trim().min(1, 'يرجى كتابة سؤالك أولاً').max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().max(2500),
      })
    )
    .max(12)
    .optional()
    .default([]),
  context: z
    .object({
      adSlug: z.string().trim().max(260).optional(),
      searchQuery: z.string().trim().max(200).optional(),
      categorySlug: z.string().trim().max(150).optional(),
      city: z.string().trim().max(120).optional(),
      adType: z.enum(AD_TYPES).optional(),
    })
    .optional(),
});

export const HERO_MEDIA_TYPES = ['default', 'image', 'video', 'animated', 'custom'] as const;
export const HERO_BG_SIZES = ['cover', 'contain'] as const;
export const HERO_BG_ANIMATIONS = ['none', 'subtle_zoom', 'slow_pan', 'pulse_glow'] as const;
export const HERO_CUSTOM_MODES = ['solid', 'gradient'] as const;
export const HERO_TEXT_THEMES = ['auto', 'light', 'dark'] as const;

const safeHexColorSchema = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'صيغة اللون غير صالحة (يجب أن تكون Hex مثل #0F172A)');

const safeMediaUrlField = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => isSafeUrl(v), {
    message: 'رابط الوسائط غير صالح؛ يجب أن يبدأ بـ http:// أو https:// أو مساراً داخلياً',
  })
  .default('');

export const heroCustomBackgroundSchema = z.object({
  mode: z.enum(HERO_CUSTOM_MODES).default('gradient'),
  solidColor: safeHexColorSchema.default('#0F172A'),
  gradientStart: safeHexColorSchema.default('#0F172A'),
  gradientMiddle: safeHexColorSchema.default('#1E293B'),
  gradientEnd: safeHexColorSchema.default('#0B3B49'),
  useMiddleColor: z.boolean().default(true),
  gradientAngle: z.coerce.number().min(0).max(360).default(135),
});

export const heroBackgroundProfileSchema = z.object({
  mediaType: z.enum(HERO_MEDIA_TYPES).default('default'),
  mediaUrl: safeMediaUrlField,
  posterUrl: safeMediaUrlField,
  opacity: z.coerce.number().min(0).max(100).default(100),
  overlayColor: safeHexColorSchema.default('#0F172A'),
  overlayOpacity: z.coerce.number().min(0).max(95).default(62),
  blur: z.coerce.number().min(0).max(24).default(0),
  brightness: z.coerce.number().min(30).max(180).default(100),
  contrast: z.coerce.number().min(50).max(180).default(100),
  positionX: z.coerce.number().min(0).max(100).default(50),
  positionY: z.coerce.number().min(0).max(100).default(50),
  size: z.enum(HERO_BG_SIZES).default('cover'),
  animation: z.enum(HERO_BG_ANIMATIONS).default('none'),
  playbackSpeed: z.coerce.number().min(0.25).max(2).default(1),
  textTheme: z.enum(HERO_TEXT_THEMES).default('auto'),
  custom: heroCustomBackgroundSchema.default({
    mode: 'gradient',
    solidColor: '#0F172A',
    gradientStart: '#0F172A',
    gradientMiddle: '#1E293B',
    gradientEnd: '#0B3B49',
    useMiddleColor: true,
    gradientAngle: 135,
  }),
});

export const heroBackgroundConfigSchema = z.object({
  enabled: z.boolean().default(true),
  useSeparateMobile: z.boolean().default(false),
  desktop: heroBackgroundProfileSchema,
  mobile: heroBackgroundProfileSchema,
  updatedAt: z.string().nullable().optional(),
});

export const CUSTOMER_STATUSES = ['active', 'suspended', 'banned'] as const;
export const PAYMENT_STATUSES = [
  'pending',
  'under_review',
  'approved',
  'rejected',
  'cancelled',
  'refunded',
] as const;
export const EDIT_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'clarification_needed',
  'completed',
] as const;

export const customerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'الاسم الكامل يجب أن لا يقل عن حرفين').max(120),
    phone: z
      .string()
      .trim()
      .min(6, 'رقم الجوال مطلوب (6 أرقام على الأقل)')
      .max(40)
      .refine((v) => v.replace(/[^0-9]/g, '').length >= 6, {
        message: 'يرجى إدخال رقم جوال صحيح',
      }),
    email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(200),
    password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف').max(200),
    confirmPassword: z.string().min(8, 'يرجى تأكيد كلمة المرور').max(200),
    city: z.string().trim().max(120).optional().nullable(),
    whatsapp: z.string().trim().max(40).optional().nullable(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'كلمتا المرور غير متطابقتين',
  });

export const customerLoginSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(200),
  password: z.string().min(1, 'يرجى إدخال كلمة المرور').max(200),
});

export const customerProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم الكامل مطلوب').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'رقم الجوال مطلوب')
    .max(40)
    .refine((v) => v.replace(/[^0-9]/g, '').length >= 6, {
      message: 'يرجى إدخال رقم جوال صحيح',
    }),
  city: z.string().trim().max(120).optional().nullable(),
  whatsapp: z.string().trim().max(40).optional().nullable(),
});

export const customerChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'يرجى إدخال كلمة المرور الحالية').max(200),
    newPassword: z.string().min(8, 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف').max(200),
    confirmNewPassword: z.string().min(8, 'يرجى تأكيد كلمة المرور الجديدة').max(200),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'كلمتا المرور الجديدتان غير متطابقتين',
  });

export const customerForgotPasswordSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(200),
});

export const customerResetPasswordSchema = z
  .object({
    email: z.string().trim().email('يرجى إدخال البريد الإلكتروني').max(200),
    code: z.string().trim().min(4, 'رمز الاستعادة مطلوب').max(128),
    newPassword: z.string().min(8, 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف').max(200),
    confirmNewPassword: z.string().min(8, 'يرجى تأكيد كلمة المرور الجديدة').max(200),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'كلمتا المرور غير متطابقتين',
  });

export const packageInputSchema = z.object({
  name: z.string().trim().min(2, 'اسم الباقة مطلوب').max(140),
  description: z.string().trim().max(2000).optional().default(''),
  price: z.coerce.number().nonnegative('سعر الباقة يجب أن يكون رقماً غير سالب'),
  promoPrice: z
    .union([z.coerce.number().nonnegative(), z.literal(''), z.null()])
    .optional(),
  currency: z.enum(ALLOWED_CURRENCIES).optional().default('ر.س'),
  adCredits: z.coerce.number().int().min(1, 'رصيد الإعلانات يجب أن يكون 1 على الأقل').max(5000),
  validityDays: z.coerce.number().int().min(1, 'مدة الصلاحية يجب أن تكون يوماً واحداً على الأقل').max(3650),
  features: z.array(z.string().trim().min(1).max(300)).max(25).optional().default([]),
  additionalBenefits: z.string().trim().max(1000).optional().nullable(),
  badge: z.string().trim().max(60).optional().nullable(),
  sortOrder: z.coerce.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const paymentMethodsConfigSchema = z.object({
  bankTransferEnabled: z.boolean().default(true),
  bankName: z.string().trim().max(200).default(''),
  accountName: z.string().trim().max(200).default(''),
  accountNumber: z.string().trim().max(120).default(''),
  iban: z.string().trim().max(120).default(''),
  walletEnabled: z.boolean().default(true),
  walletProvider: z.string().trim().max(200).default(''),
  walletNumber: z.string().trim().max(120).default(''),
  cashEnabled: z.boolean().default(false),
  cashInstructions: z.string().trim().max(1000).default(''),
  instructions: z.string().trim().max(2000).default(''),
});

export const packagePurchaseInputSchema = z.object({
  paymentMethod: z.enum(['bank_transfer', 'wallet', 'cash', 'manual']).default('bank_transfer'),
  payerNotes: z.string().trim().max(1000).optional().nullable(),
  paymentProofUrl: safeOptionalUrl,
});

export const paymentProofUploadSchema = z.object({
  paymentProofUrl: z
    .string()
    .trim()
    .min(1, 'يرجى رفع صورة إيصال الدفع')
    .refine((v) => isSafeUrl(v), { message: 'رابط صورة الإيصال غير صالح' }),
  payerNotes: z.string().trim().max(1000).optional().nullable(),
});

export const adminPaymentReviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'under_review', 'refund', 'cancel']),
  adminNotes: z.string().trim().max(1500).optional().nullable(),
});

export const customerAdInputSchema = z.object({
  title: z.string().trim().min(3, 'عنوان الإعلان يجب أن لا يقل عن 3 أحرف').max(220),
  description: z.string().trim().min(10, 'وصف الإعلان يجب أن لا يقل عن 10 أحرف').max(15000),
  advertisementType: z.enum(AD_TYPES),
  categoryId: z.coerce.number().int().positive('يجب اختيار التصنيف'),
  mainImage: safeOptionalUrl,
  galleryImages: z.array(z.string().refine((v) => isSafeUrl(v))).max(10).optional().default([]),
  price: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional(),
  oldPrice: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null()]).optional(),
  currency: z.enum(ALLOWED_CURRENCIES).optional().default('ر.س'),
  city: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().max(250).optional().nullable(),
  advertiserName: z.string().trim().max(200).optional().nullable(),
  contactPhone: z.string().trim().min(5, 'رقم التواصل مطلوب').max(50),
  whatsapp: z.string().trim().max(50).optional().nullable(),
  externalUrl: safeOptionalUrl,
  customFields: z.record(z.string(), z.unknown()).optional().default({}),
  durationDays: z.union([z.coerce.number().int().min(1).max(365), z.literal(''), z.null()]).optional(),
  editNote: z.string().trim().max(500).optional().nullable(),
});

export const customerEditRequestInputSchema = z.object({
  requestedChanges: z.string().trim().min(5, 'يرجى توضيح التعديلات المطلوبة بالتفصيل').max(4000),
  explanation: z.string().trim().min(5, 'يرجى ذكر سبب طلب التعديل').max(2000),
  supportingImages: z.array(z.string().refine((v) => isSafeUrl(v))).max(6).optional().default([]),
});

export const adminAdReviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'request_revision', 'suspend', 'reactivate']),
  notes: z.string().trim().max(2000).optional().nullable(),
  durationDays: z.union([z.coerce.number().int().min(1).max(3650), z.literal(''), z.null()]).optional(),
  isFeatured: z.boolean().optional(),
  violationReason: z.string().trim().max(500).optional().nullable(),
  violationSeverity: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  suspendAccount: z.boolean().optional().default(false),
});

export const adminEditRequestReviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'clarification_needed']),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
});

export const adminCustomerStatusSchema = z.object({
  status: z.enum(CUSTOMER_STATUSES),
  reason: z.string().trim().max(1000).optional().nullable(),
});

export const adminCustomerViolationSchema = z.object({
  advertisementId: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  reason: z.string().trim().min(3, 'يرجى كتابة سبب المخالفة').max(500),
  severity: z.enum(['low', 'medium', 'high']).default('medium'),
  notes: z.string().trim().max(2000).optional().nullable(),
  suspendAccount: z.boolean().optional().default(false),
});

export function createArabicSlug(text: string): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^\u0600-\u06FFa-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `item-${Date.now()}`;
}

