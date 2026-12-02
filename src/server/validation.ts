import { z } from 'zod';

export const AD_TYPES = ['job', 'product', 'store', 'real_estate', 'service', 'general'] as const;
export type AdType = (typeof AD_TYPES)[number];

export const AD_STATUSES = ['draft', 'active', 'paused', 'expired', 'archived'] as const;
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
] as const;

export const BANNER_MEDIA_TYPES = ['image', 'video'] as const;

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
  title: z.string().trim().min(2, 'عنوان البنر مطلوب').max(200),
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
  startAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().optional().default(0),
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
  newPrice: z.coerce.number().nonnegative('السعر الجديد مطلوب'),
  currency: z
    .enum(ALLOWED_CURRENCIES, { message: 'العملة يجب أن تكون ريال يمني أو دولار أمريكي أو ريال سعودي' })
    .optional()
    .default('ر.ي'),
  startAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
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
  advertisementType: z.string().trim().min(2, 'نوع الإعلان مطلوب').max(80),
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
