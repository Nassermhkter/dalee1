import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { and, desc, eq, ilike, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  advertisements,
  aiTrainingEntries,
  categories,
  offers,
  pages,
  settings,
} from '../db/schema.ts';
import { syncExpiredAdvertisements } from './expiry.ts';
import {
  DEFAULT_AI_SUGGESTED_QUESTIONS,
  DEFAULT_AI_SYSTEM_PROMPT,
  DEFAULT_AI_WELCOME,
  ensureInitialData,
} from './seed.ts';
import type {
  AdType,
  AiAssistantAdminConfig,
  AiAssistantPublicConfig,
  AiRecommendedAd,
} from '../types/daleel.ts';

export class AssistantApiError extends Error {
  status: number;
  adminDetail?: string;
  constructor(status: number, message: string, adminDetail?: string) {
    super(message);
    this.status = status;
    this.adminDetail = adminDetail;
  }
}

export interface AssistantChatContextInput {
  adSlug?: string;
  searchQuery?: string;
  categorySlug?: string;
  city?: string;
  adType?: AdType;
}

export interface AssistantChatResult {
  reply: string;
  recommendedAds: AiRecommendedAd[];
  followUpSuggestions: string[];
  stats: {
    searchedAdsCount: number;
    latestAdsCount: number;
    offersCount: number;
    trainingRulesUsed: number;
  };
}

const STOP_WORDS = new Set([
  'في',
  'من',
  'على',
  'الى',
  'إلى',
  'عن',
  'هل',
  'ما',
  'ماذا',
  'كيف',
  'كم',
  'متى',
  'أين',
  'اين',
  'لي',
  'لنا',
  'لهم',
  'هو',
  'هي',
  'هذا',
  'هذه',
  'تلك',
  'ذلك',
  'التي',
  'الذي',
  'مع',
  'أو',
  'او',
  'و',
  'يا',
  'لو',
  'عنها',
  'عنه',
  'منصة',
  'دليل',
  'اعلان',
  'إعلان',
  'اعلانات',
  'إعلانات',
  'معلومات',
  'تفاصيل',
  'ابحث',
  'أبحث',
  'اريد',
  'أريد',
  'ابي',
  'أبي',
  'ابغى',
  'عشان',
  'حسب',
  'فقط',
  'لخص',
  'لخّص',
  'تلخيص',
]);

const AD_TYPE_AR: Record<string, string> = {
  job: 'وظيفة',
  product: 'منتج',
  store: 'متجر / شركة',
  real_estate: 'عقار',
  service: 'خدمة',
  general: 'إعلان عام',
};

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AssistantApiError(
      503,
      'خدمة المساعد الذكي غير مهيأة حالياً لعدم توفر مفتاح Gemini API في إعدادات الخادم (Settings > Secrets).'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeJsonArray(raw: string | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function getAssistantConfigFromSettings(): Promise<AiAssistantAdminConfig> {
  const rows = await db.select().from(settings);
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.settingKey] = r.settingValue;
  }

  return {
    enabled: map.ai_assistant_enabled !== 'false',
    name: map.ai_assistant_name?.trim() || 'دليل',
    welcomeMessage: map.ai_assistant_welcome?.trim() || DEFAULT_AI_WELCOME,
    systemPrompt: map.ai_assistant_system_prompt?.trim() || DEFAULT_AI_SYSTEM_PROMPT,
    strictPlatformOnly: map.ai_assistant_strict_mode !== 'false',
    suggestedQuestions: safeJsonArray(
      map.ai_assistant_suggested_questions,
      DEFAULT_AI_SUGGESTED_QUESTIONS
    ),
  };
}

export function toPublicAssistantConfig(cfg: AiAssistantAdminConfig): AiAssistantPublicConfig {
  return {
    enabled: cfg.enabled,
    name: cfg.name,
    welcomeMessage: cfg.welcomeMessage,
    suggestedQuestions: cfg.suggestedQuestions,
  };
}

function extractSearchKeywords(text: string): string[] {
  const normalized = text
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const expanded: string[] = [];
  for (const w of normalized) {
    if (!expanded.includes(w)) expanded.push(w);
    if (w.startsWith('ال') && w.length > 4) {
      const stripped = w.slice(2);
      if (!STOP_WORDS.has(stripped) && !expanded.includes(stripped)) {
        expanded.push(stripped);
      }
    }
  }
  return expanded.slice(0, 8);
}

function detectIntentTypes(text: string): AdType[] {
  const detected: AdType[] = [];
  if (/(وظيف|وظائ|عمل|توظيف|راتب|مهندس|محاسب|دوام|مؤهل|تقديم|وضيف)/i.test(text)) {
    detected.push('job');
  }
  if (/(عقار|شقق|شقة|فيلا|فلل|ارض|أرض|بيت|مكتب|ايجار|إيجار|بيع)/i.test(text)) {
    detected.push('real_estate');
  }
  if (/(متجر|متاجر|محل|شركة|شركات|معرض)/i.test(text)) {
    detected.push('store');
  }
  if (/(منتج|منتجات|جهاز|اجهزة|أجهزة|لابتوب|سماعة|سيارة|سيارات|شراء)/i.test(text)) {
    detected.push('product');
  }
  if (/(خدمة|خدمات|استشار|صيانة|تصميم|تاسيس|تأسيس)/i.test(text)) {
    detected.push('service');
  }
  return detected;
}

function formatAdForPrompt(ad: {
  id: number;
  title: string;
  slug: string;
  description: string;
  advertisementType: string;
  categoryName: string | null;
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
  isFeatured: boolean;
  createdAt: Date;
  expiresAt: Date | null;
}) {
  return {
    slug: ad.slug,
    url: `/ad/${encodeURIComponent(ad.slug)}`,
    title: ad.title,
    type: AD_TYPE_AR[ad.advertisementType] || ad.advertisementType,
    category: ad.categoryName || '',
    city: ad.city || '',
    location: ad.location || '',
    price: ad.price ? `${ad.price} ${ad.currency}` : 'غير محدد / حسب الاتفاق',
    oldPrice: ad.oldPrice ? `${ad.oldPrice} ${ad.currency}` : null,
    advertiserName: ad.advertiserName || '',
    contactPhone: ad.contactPhone || '',
    whatsapp: ad.whatsapp || '',
    externalUrl: ad.externalUrl || '',
    isFeatured: ad.isFeatured,
    publishedAt: ad.createdAt.toISOString().slice(0, 10),
    expiresAt: ad.expiresAt ? ad.expiresAt.toISOString().slice(0, 10) : null,
    description: ad.description.slice(0, 750),
    details: ad.customFields || {},
  };
}

export async function runDaleelAssistant(params: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  context?: AssistantChatContextInput;
  allowWhenDisabled?: boolean;
}): Promise<AssistantChatResult> {
  await ensureInitialData();
  await syncExpiredAdvertisements(true);

  const config = await getAssistantConfigFromSettings();
  if (!config.enabled && !params.allowWhenDisabled) {
    throw new AssistantApiError(403, 'المساعد الذكي دليل غير مفعّل حالياً من قبل الإدارة.');
  }

  const now = new Date();
  const activeAdFilter = and(
    eq(advertisements.status, 'active'),
    lte(advertisements.startAt, now),
    or(isNull(advertisements.expiresAt), sql`${advertisements.expiresAt} > ${now}`)
  );

  const activeOfferFilter = and(
    eq(offers.isActive, true),
    or(isNull(offers.startAt), lte(offers.startAt, now)),
    or(isNull(offers.expiresAt), sql`${offers.expiresAt} > ${now}`)
  );

  // Load settings, categories, offers, pages, training entries
  const [settingsRows, activeCategories, activeOffers, publishedPages, trainingRows] =
    await Promise.all([
      db.select().from(settings),
      db
        .select({
          id: categories.id,
          name: categories.name,
          slug: categories.slug,
          description: categories.description,
        })
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(categories.sortOrder, categories.id),
      db
        .select({
          id: offers.id,
          title: offers.title,
          description: offers.description,
          oldPrice: offers.oldPrice,
          newPrice: offers.newPrice,
          currency: offers.currency,
          expiresAt: offers.expiresAt,
          adSlug: advertisements.slug,
          adTitle: advertisements.title,
        })
        .from(offers)
        .leftJoin(advertisements, eq(offers.advertisementId, advertisements.id))
        .where(activeOfferFilter)
        .orderBy(desc(offers.createdAt))
        .limit(8),
      db
        .select({
          title: pages.title,
          slug: pages.slug,
          content: pages.content,
        })
        .from(pages)
        .where(eq(pages.isPublished, true))
        .limit(8),
      db
        .select()
        .from(aiTrainingEntries)
        .where(eq(aiTrainingEntries.isActive, true))
        .orderBy(desc(aiTrainingEntries.priority), desc(aiTrainingEntries.id))
        .limit(40),
    ]);

  const settingsMap: Record<string, string> = {};
  for (const r of settingsRows) {
    settingsMap[r.settingKey] = r.settingValue;
  }

  // Custom platform search inside active advertisements
  const combinedQueryText = [params.message, params.context?.searchQuery || ''].join(' ').trim();
  const keywords = extractSearchKeywords(combinedQueryText);
  const intentTypes = detectIntentTypes(combinedQueryText);

  const selectAdFields = {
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
    createdAt: advertisements.createdAt,
    expiresAt: advertisements.expiresAt,
  };

  // 1. Focused ad if visitor is viewing a specific ad page
  let focusedAd: (typeof selectAdFields extends never ? never : any) | null = null;
  if (params.context?.adSlug) {
    const cleanSlug = decodeURIComponent(params.context.adSlug);
    const rows = await db
      .select(selectAdFields)
      .from(advertisements)
      .leftJoin(categories, eq(advertisements.categoryId, categories.id))
      .where(
        and(
          activeAdFilter,
          or(eq(advertisements.slug, params.context.adSlug), eq(advertisements.slug, cleanSlug))
        )
      )
      .limit(1);
    if (rows.length > 0) {
      focusedAd = rows[0];
    }
  }

  // 2. Targeted platform search matching keywords / filters / intent
  const searchConditions: any[] = [activeAdFilter];
  if (params.context?.categorySlug) {
    const matchedCat = activeCategories.find(
      (c) =>
        c.slug === params.context?.categorySlug ||
        c.slug === decodeURIComponent(params.context?.categorySlug || '')
    );
    if (matchedCat) {
      searchConditions.push(eq(advertisements.categoryId, matchedCat.id));
    }
  }
  if (params.context?.city) {
    searchConditions.push(ilike(advertisements.city, `%${params.context.city}%`));
  }
  if (params.context?.adType) {
    searchConditions.push(eq(advertisements.advertisementType, params.context.adType));
  }

  const orTerms: any[] = [];
  for (const kw of keywords) {
    const pattern = `%${kw}%`;
    orTerms.push(
      ilike(advertisements.title, pattern),
      ilike(advertisements.description, pattern),
      ilike(advertisements.city, pattern),
      ilike(advertisements.location, pattern),
      ilike(advertisements.advertiserName, pattern),
      sql`${advertisements.customFields}::text ILIKE ${pattern}`
    );
  }
  for (const t of intentTypes) {
    orTerms.push(eq(advertisements.advertisementType, t));
  }
  if (orTerms.length > 0) {
    searchConditions.push(or(...orTerms));
  }

  const matchedAds = await db
    .select(selectAdFields)
    .from(advertisements)
    .leftJoin(categories, eq(advertisements.categoryId, categories.id))
    .where(and(...searchConditions))
    .orderBy(desc(advertisements.isFeatured), desc(advertisements.createdAt))
    .limit(12);

  // 3. Latest active ads (for "تلخيص الجديد" and general platform awareness)
  const latestAds = await db
    .select(selectAdFields)
    .from(advertisements)
    .leftJoin(categories, eq(advertisements.categoryId, categories.id))
    .where(activeAdFilter)
    .orderBy(desc(advertisements.createdAt), desc(advertisements.id))
    .limit(8);

  // Deduplicate active candidate ads map for slug verification
  const allCandidateAdsMap = new Map<string, (typeof latestAds)[number]>();
  if (focusedAd) allCandidateAdsMap.set(focusedAd.slug, focusedAd);
  for (const ad of matchedAds) allCandidateAdsMap.set(ad.slug, ad);
  for (const ad of latestAds) allCandidateAdsMap.set(ad.slug, ad);

  // Build strict platform-grounded system instruction + context
  const trainingSection =
    trainingRows.length > 0
      ? trainingRows
          .map(
            (t, idx) =>
              `${idx + 1}. [${t.category}] ${t.title}` +
              (t.questionPattern ? `\n   أسئلة مشابهة: ${t.questionPattern}` : '') +
              `\n   التوجيه المعتمد: ${t.answerGuidance}`
          )
          .join('\n')
      : 'لا توجد قواعد تدريب إضافية.';

  const platformGroundContext = {
    platformInfo: {
      name: settingsMap.site_name || 'دليل | DALEEL',
      slogan: settingsMap.site_slogan || 'دليلك للإعلانات والفرص والخدمات.',
      address: settingsMap.contact_address || 'عدن، اليمن',
      phone: settingsMap.contact_phone || '',
      whatsapp: settingsMap.contact_whatsapp || '',
      email: settingsMap.contact_email || '',
      defaultCurrency: settingsMap.default_currency || 'ر.ي',
    },
    categories: activeCategories.map((c) => ({
      name: c.name,
      slug: c.slug,
      description: c.description || '',
    })),
    currentViewedAd: focusedAd ? formatAdForPrompt(focusedAd) : null,
    matchedSearchAds: matchedAds.map(formatAdForPrompt),
    latestPlatformAds: latestAds.map(formatAdForPrompt),
    activeOffers: activeOffers.map((o) => ({
      title: o.title,
      description: o.description || '',
      newPrice: `${o.newPrice} ${o.currency}`,
      oldPrice: o.oldPrice ? `${o.oldPrice} ${o.currency}` : null,
      expiresAt: o.expiresAt ? o.expiresAt.toISOString().slice(0, 10) : null,
      linkedAdSlug: o.adSlug || null,
      linkedAdTitle: o.adTitle || null,
    })),
    pagesSummary: publishedPages.map((p) => ({
      title: p.title,
      slug: p.slug,
      content: p.content.slice(0, 400),
    })),
    platformSections: [
      { label: 'كل الإعلانات', path: '/ads' },
      { label: 'الوظائف', path: '/ads?type=job' },
      { label: 'المتاجر والشركات', path: '/ads?type=store' },
      { label: 'العقارات', path: '/ads?type=real_estate' },
      { label: 'المنتجات', path: '/ads?type=product' },
      { label: 'الخدمات', path: '/ads?type=service' },
      { label: 'أعلن معنا (طلب نشر إعلان)', path: '/advertise' },
      { label: 'تواصل معنا', path: '/contact' },
    ],
  };

  const strictRulesBlock = config.strictPlatformOnly
    ? `قواعد الالتزام الصارمة بالمنصة فقط:
1. أجب باللغة العربية فقط وباسم "${config.name}"، واستخدم أسطراً واضحة ونقاطاً بسيطة (•) دون استخدام رموز Markdown مثل ** أو ## أو أقواس الروابط.
2. ساعد العميل في كل ما يحتاجه داخل المنصة (البحث عن الإعلانات والوظائف والعقارات والمنتجات والمتاجر والخدمات والعروض، تلخيص الجديد، شرح تفاصيل الإعلانات وطرق التواصل، طريقة نشر إعلان جديد عبر صفحة "أعلن معنا"، معلومات التواصل مع إدارة المنصة، وسياسات الصفحات المنشورة)، وذلك بالاعتماد حصرياً على بيانات المنصة وتوجيهات التدريب المرفقة دون اختلاق أي معلومة خارجية.
3. إذا بحث العميل عن شيء غير موجود في الإعلانات النشطة المرفقة، أخبره بوضوح ولطف أنه لا يتوفر حالياً إعلان مطابق داخل المنصة، واقترح عليه أقرب تصنيف متاح أو تصفح صفحة الإعلانات (/ads) أو إرسال طلب عبر صفحة "أعلن معنا" (/advertise).
4. عند سؤال العميل عن "وظيفة" أو تفاصيلها، اذكر كل المعلومات الحقيقية المتوفرة في الإعلان والحقول المخصصة (المسمى الوظيفي، اسم الشركة/الجهة، المدينة ومكان العمل، الراتب والعملة، نوع الدوام، المؤهلات، الخبرة، وطريقة التقديم والتواصل).
5. عند سؤال العميل عن "الجديد"، لخّص أحدث الإضافات والعروض النشطة المرفقة بشكل نقاط منظمة ومختصرة.
6. في حقل recommendedSlugs أدرج فقط قيَم slug المطابقة تماماً للإعلانات الحقيقية الموجودة في matchedSearchAds أو latestPlatformAds أو currentViewedAd ذات الصلة بالسؤال (بحد أقصى 4 إعلانات).`
    : `أجب باللغة العربية باسم "${config.name}" وساعد العميل في كل استفساراته حول المنصة وخدماتها وإعلاناتها مع إعطاء الأولوية القصوى لبيانات المنصة المرفقة وتوجيهات الإدارة، وعدم اختلاق أي بيانات إعلانية غير موجودة في السياق.`;

  const systemInstruction = `${config.systemPrompt}

${strictRulesBlock}

=== تدريب الإدارة وقواعد المعرفة المعتمدة ===
${trainingSection}

=== بيانات المنصة الحية ونتائج البحث المخصص (مصدر الحقيقة الوحيد) ===
${JSON.stringify(platformGroundContext)}`;

  const historyText = (params.history || [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'العميل' : config.name}: ${m.text}`)
    .join('\n');

  const userPrompt = historyText
    ? `سجل المحادثة السابق:\n${historyText}\n\nسؤال العميل الحالي:\n${params.message}`
    : params.message;

  const ai = createGeminiClient();

  const callGenerateWithRetry = async () => {
    const maxAttempts = 3;
    let lastError: any;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'الرد العربي الواضح والمنظم للعميل بناءً على بيانات المنصة وتدريب الإدارة فقط.',
                },
                recommendedSlugs: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'قائمة slug للإعلانات الحقيقية ذات الصلة بالسؤال من البيانات المرفقة فقط (0 إلى 4 عناصر).',
                },
                followUpSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 إلى 3 أسئلة متابعة قصيرة بالعربية تناسب استفسار العميل.',
                },
              },
              required: ['reply', 'recommendedSlugs', 'followUpSuggestions'],
            },
          },
        });
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');
        const code = Number(err?.status || err?.code || 0);
        const isTransient =
          code === 503 ||
          code === 500 ||
          msg.includes('"code":503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand');
        if (!isTransient || attempt === maxAttempts) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 600 * attempt));
      }
    }
    throw lastError;
  };

  try {
    const response = await callGenerateWithRetry();

    const rawText = (response.text || '').trim();
    if (!rawText) {
      throw new AssistantApiError(502, 'لم يتم استلام رد من المساعد الذكي، يرجى المحاولة مرة أخرى.');
    }

    let parsed: {
      reply?: string;
      recommendedSlugs?: string[];
      followUpSuggestions?: string[];
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, recommendedSlugs: [], followUpSuggestions: [] };
    }

    const recommendedAds: AiRecommendedAd[] = [];
    const seenSlugs = new Set<string>();
    for (const rawSlug of parsed.recommendedSlugs || []) {
      const candidate =
        allCandidateAdsMap.get(rawSlug) ||
        allCandidateAdsMap.get(decodeURIComponent(rawSlug));
      if (candidate && !seenSlugs.has(candidate.slug)) {
        seenSlugs.add(candidate.slug);
        recommendedAds.push({
          id: candidate.id,
          title: candidate.title,
          slug: candidate.slug,
          advertisementType: candidate.advertisementType as AdType,
          categoryName: candidate.categoryName,
          city: candidate.city,
          price: candidate.price,
          currency: candidate.currency,
          mainImage: candidate.mainImage,
          advertiserName: candidate.advertiserName,
        });
      }
      if (recommendedAds.length >= 4) break;
    }

    return {
      reply: (parsed.reply || '').trim() || 'عذراً، تعذر صياغة الرد. يرجى إعادة طرح سؤالك.',
      recommendedAds,
      followUpSuggestions: (parsed.followUpSuggestions || [])
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 3),
      stats: {
        searchedAdsCount: matchedAds.length,
        latestAdsCount: latestAds.length,
        offersCount: activeOffers.length,
        trainingRulesUsed: trainingRows.length,
      },
    };
  } catch (err: any) {
    if (err instanceof AssistantApiError) throw err;

    const statusCode = Number(err?.status || err?.code || 0);
    const errMsg = String(err?.message || '');

    if (statusCode === 403 || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
      throw new AssistantApiError(
        503,
        'تعذر الاتصال بالمساعد الذكي: يرجى التحقق من مفتاح Gemini API في إعدادات الخادم (Settings > Secrets).',
        errMsg
      );
    }
    if (statusCode === 429 || errMsg.includes('RESOURCE_EXHAUSTED')) {
      throw new AssistantApiError(
        429,
        'تم الوصول إلى الحد الأقصى لطلبات المساعد الذكي مؤقتاً، يرجى المحاولة بعد قليل.',
        errMsg
      );
    }
    if (statusCode === 503 || errMsg.includes('"code":503') || errMsg.includes('UNAVAILABLE')) {
      throw new AssistantApiError(
        503,
        'يشهد المساعد الذكي ضغطاً مؤقتاً حالياً، يرجى إعادة المحاولة بعد لحظات قليلة.',
        errMsg
      );
    }
    if (statusCode === 404 || errMsg.includes('NOT_FOUND')) {
      throw new AssistantApiError(502, 'نموذج المساعد الذكي المطلوب غير متاح حالياً.', errMsg);
    }

    console.error('Daleel AI Assistant error:', err);
    throw new AssistantApiError(
      500,
      'حدث خطأ أثناء معالجة سؤالك عبر المساعد دليل، يرجى المحاولة مجدداً.',
      errMsg || String(err)
    );
  }
}
