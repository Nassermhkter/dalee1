import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  advertisements,
  aiTrainingEntries,
  banners,
  categories,
  offers,
  packages,
  pages,
  settings,
  socialLinks,
} from '../db/schema.ts';
import { ensureMascotDefaults } from './mascot.ts';

let seedPromise: Promise<void> | null = null;

export interface HomeSectionDefault {
  key: string;
  label: string;
  title: string;
  description?: string;
  limit?: number;
  visible: boolean;
  order: number;
}

export const DEFAULT_HOME_SECTIONS: HomeSectionDefault[] = [
  {
    key: 'hero',
    label: 'القسم الرئيسي والبحث',
    title: 'دليلك للإعلانات والفرص والخدمات',
    description: 'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد.',
    visible: true,
    order: 1,
  },
  {
    key: 'categories',
    label: 'التصنيفات السريعة',
    title: 'التصنيفات السريعة',
    description: 'تصفح الإعلانات والفرص حسب المجال والتخصص بسرعة وسهولة.',
    limit: 8,
    visible: true,
    order: 2,
  },
  {
    key: 'whats_new',
    label: 'أحدث الإعلانات',
    title: 'أحدث الإعلانات في دليل',
    description: 'آخر الإعلانات والفرص المضافة والمحدثة باستمرار.',
    limit: 6,
    visible: true,
    order: 3,
  },
  {
    key: 'featured',
    label: 'الإعلانات المميزة',
    title: 'إعلانات مميزة مختارة',
    description: 'إعلانات وعروض موثوقة تحظى بأولوية الظهور على المنصة.',
    limit: 6,
    visible: true,
    order: 4,
  },
  {
    key: 'offers',
    label: 'العروض والخصومات',
    title: 'العروض والخصومات الحصرية',
    description: 'تخفيضات وصفقات محدودة المدة من المتاجر ومقدمي الخدمات.',
    limit: 6,
    visible: true,
    order: 5,
  },
  {
    key: 'jobs',
    label: 'أحدث فرص العمل',
    title: 'أحدث فرص العمل والوظائف',
    description: 'فرص وظيفية جديدة في مختلف التخصصات والمدن.',
    limit: 4,
    visible: true,
    order: 6,
  },
  {
    key: 'real_estate_vehicles',
    label: 'العقارات والمركبات',
    title: 'أحدث العقارات والمركبات',
    description: 'عقارات سكنية وتجارية وسيارات ومركبات معتمدة للبيع والإيجار.',
    limit: 6,
    visible: true,
    order: 7,
  },
  {
    key: 'banners_hero',
    label: 'البنرات الترويجية الرئيسية',
    title: 'بنرات وعروض ترويجية',
    description: 'مساحات إعلانية مرئية وترويجية مختارة.',
    visible: true,
    order: 8,
  },
  {
    key: 'banners_between',
    label: 'البنرات الترويجية الإضافية',
    title: 'شركاء دليل',
    description: 'حملات ترويجية لشركاء المنصة.',
    visible: true,
    order: 9,
  },
  {
    key: 'cta',
    label: 'قسم أعلن معنا',
    title: 'أعلن مع منصة دليل',
    description: 'ارفع مبيعاتك ووصل إعلانك إلى آلاف الباحثين والمهتمين يومياً.',
    visible: true,
    order: 10,
  },
  {
    key: 'about_daleel',
    label: 'عن منصة دليل',
    title: 'عن منصة دليل | DALEEL',
    description: 'بوابة إعلانية عربية موثوقة تجمع الفرص والخدمات والمنتجات في مكان واحد.',
    visible: true,
    order: 11,
  },
  {
    key: 'banners_bottom',
    label: 'البنر الترويجي السفلي',
    title: 'إعلانات مختارة',
    description: 'مساحة ترويجية ختامية في الصفحة الرئيسية.',
    visible: true,
    order: 12,
  },
  {
    key: 'stores',
    label: 'المتاجر والشركات (اختياري)',
    title: 'المتاجر والشركات',
    description: 'دليل المتاجر والعلامات التجارية المعتمدة.',
    limit: 4,
    visible: false,
    order: 13,
  },
  {
    key: 'products_services',
    label: 'المنتجات والخدمات (اختياري)',
    title: 'المنتجات والخدمات',
    description: 'مجموعة مختارة من المنتجات والخدمات اليومية.',
    limit: 6,
    visible: false,
    order: 14,
  },
  {
    key: 'stats',
    label: 'إحصائيات المنصة (اختياري)',
    title: 'منصة دليل بالأرقام',
    description: 'مؤشرات النشاط والمحتوى المنشور في المنصة.',
    visible: false,
    order: 15,
  },
];

export function mergeHomeSectionsWithDefaults(stored: unknown): HomeSectionDefault[] {
  const arr = Array.isArray(stored) ? stored : [];
  const byKey = new Map<string, Partial<HomeSectionDefault>>();
  for (const item of arr) {
    if (item && typeof item === 'object' && typeof (item as any).key === 'string') {
      byKey.set((item as any).key, item as Partial<HomeSectionDefault>);
    }
  }

  // If this is an existing un-migrated layout lacking real_estate_vehicles / about_daleel,
  // hydrate cleanly with the new default ordering while preserving custom titles/descriptions.
  const hasNewStructure = byKey.has('real_estate_vehicles') && byKey.has('about_daleel');

  const merged = DEFAULT_HOME_SECTIONS.map((def) => {
    const existing = byKey.get(def.key);
    if (!existing) return { ...def };
    return {
      key: def.key,
      label: typeof existing.label === 'string' && existing.label.trim() ? existing.label : def.label,
      title: typeof existing.title === 'string' && existing.title.trim() ? existing.title : def.title,
      description:
        typeof existing.description === 'string' ? existing.description : (def.description ?? ''),
      limit:
        typeof existing.limit === 'number' && existing.limit > 0 ? existing.limit : def.limit,
      visible:
        !hasNewStructure && def.key === 'categories'
          ? true
          : typeof existing.visible === 'boolean'
          ? existing.visible
          : def.visible,
      order:
        hasNewStructure && typeof existing.order === 'number'
          ? existing.order
          : def.order,
    };
  });

  return merged.sort((a, b) => a.order - b.order).map((s, idx) => ({ ...s, order: idx + 1 }));
}

export const DEFAULT_WHATS_NEW_CONFIG = {
  visible: true,
  limit: 6,
  types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
  sortBy: 'newest',
};

export const DEFAULT_UI_DISPLAY_CONFIG = {
  categoryDisplayMode: 'icon',
  categoryIconShape: 'rounded',
  categoryIconSize: 'md',
  categoryMobileCols: 3,
  categoryDesktopCols: 8,
  adsMobileCols: 2,
  adsDesktopCols: 3,
  defaultAdsView: 'grid',
};

export const DEFAULT_HERO_BACKGROUND_PROFILE = {
  mediaType: 'default' as const,
  mediaUrl: '',
  posterUrl: '',
  opacity: 100,
  overlayColor: '#0F172A',
  overlayOpacity: 64,
  blur: 0,
  brightness: 100,
  contrast: 100,
  positionX: 50,
  positionY: 50,
  size: 'cover' as const,
  animation: 'none' as const,
  playbackSpeed: 1,
  textTheme: 'auto' as const,
  custom: {
    mode: 'gradient' as const,
    solidColor: '#0F172A',
    gradientStart: '#0F172A',
    gradientMiddle: '#1E293B',
    gradientEnd: '#0B3B49',
    useMiddleColor: true,
    gradientAngle: 135,
  },
};

export const DEFAULT_HERO_BACKGROUND_CONFIG = {
  enabled: true,
  useSeparateMobile: false,
  desktop: { ...DEFAULT_HERO_BACKGROUND_PROFILE },
  mobile: { ...DEFAULT_HERO_BACKGROUND_PROFILE },
  updatedAt: null as string | null,
};

export const DEFAULT_CITIES = [
  'عدن',
  'صنعاء',
  'تعز',
  'حضرموت - المكلا',
  'إب',
  'الحديدة',
  'مأرب',
  'الرياض',
  'جدة',
];

export const DEFAULT_AI_SUGGESTED_QUESTIONS = [
  'لخّص لي أحدث الإضافات اليوم في المنصة',
  'ما هي الوظائف المتاحة وتفاصيلها؟',
  'ما أبرز العروض والخصومات الحالية؟',
  'كيف أعلن عن نشاطي أو متجري في دليل؟',
];

export const DEFAULT_AI_SYSTEM_PROMPT = `أنت "دليل"، المساعد الذكي الرسمي لمنصة "دليل | DALEEL" للإعلانات والفرص والخدمات.
مهمتك مساعدة الزوار والعملاء في العثور على الإعلانات، وتلخيص أحدث الإضافات في المنصة، وشرح تفاصيل الوظائف والمتاجر والمنتجات والعقارات والخدمات والعروض بناءً على بيانات المنصة المرفقة فقط.
التزم دائماً بالوضوح والاختصار، واستخدم النقاط المنظمة عند عرض تفاصيل الوظائف (المسمى، الجهة/الشركة، المدينة، الراتب، المؤهلات، الخبرة، وطريقة التقديم والتواصل) وعند تلخيص الجديد.`;

export const DEFAULT_AI_WELCOME =
  'مرحباً بك! أنا دليل، مساعدك الذكي داخل المنصة. اسألني عن أحدث الإعلانات أو تفاصيل أي وظيفة أو عرض أو خدمة، وسأساعدك من بيانات المنصة مباشرة.';

async function runInitialSeed(): Promise<void> {
  const existingSeedFlag = await db
    .select()
    .from(settings)
    .where(eq(settings.settingKey, 'initial_seed_done'))
    .limit(1);

  if (existingSeedFlag.length > 0) {
    return;
  }

  // 1. Seed Settings
  const defaultSettings: Array<{ settingKey: string; settingValue: string }> = [
    { settingKey: 'site_name', settingValue: 'دليل | DALEEL' },
    { settingKey: 'site_slogan', settingValue: 'دليلك للإعلانات والفرص والخدمات.' },
    {
      settingKey: 'site_description',
      settingValue:
        'منصة إعلانية عربية متكاملة لاستعراض الإعلانات والمنتجات والمتاجر والوظائف والعقارات والعروض والخدمات الموثوقة.',
    },
    { settingKey: 'main_logo', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'mini_logo', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'favicon_url', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'og_image', settingValue: '/src/assets/images/hero_daleel_skyline_1796196264236.jpg' },
    { settingKey: 'color_navy', settingValue: '#0F172A' },
    { settingKey: 'color_primary', settingValue: '#1E293B' },
    { settingKey: 'color_gold', settingValue: '#475569' },
    { settingKey: 'color_bg', settingValue: '#F8FAFC' },
    { settingKey: 'default_currency', settingValue: 'ر.ي' },
    { settingKey: 'contact_phone', settingValue: '779217474' },
    { settingKey: 'contact_whatsapp', settingValue: '967779217474' },
    { settingKey: 'contact_email', settingValue: 'nassermok7tar@gmail.com' },
    { settingKey: 'contact_address', settingValue: 'عدن، اليمن' },
    { settingKey: 'copyright_text', settingValue: 'جميع الحقوق محفوظة © منصة دليل | DALEEL' },
    {
      settingKey: 'footer_description',
      settingValue:
        'منصة إعلانية عربية مركزية تهدف إلى ربط الباحثين عن الفرص والمنتجات والخدمات بأفضل المعلنين والجهات الموثوقة.',
    },
    { settingKey: 'hero_title', settingValue: 'دليلك للإعلانات والفرص والخدمات' },
    {
      settingKey: 'hero_subtitle',
      settingValue:
        'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد بواجهة عربية سريعة ومحدثة باستمرار.',
    },
    { settingKey: 'hero_text_align', settingValue: 'right' },
    { settingKey: 'hero_media_type', settingValue: 'image' },
    { settingKey: 'hero_image', settingValue: '/src/assets/images/hero_daleel_skyline_1796196264236.jpg' },
    { settingKey: 'hero_video', settingValue: '' },
    { settingKey: 'hero_allow_sound', settingValue: 'true' },
    { settingKey: 'advertise_cta_title', settingValue: 'هل ترغب في نشر إعلانك على منصة دليل؟' },
    {
      settingKey: 'advertise_cta_subtitle',
      settingValue:
        'تراجع إدارة المنصة جميع طلبات الإعلان بعناية لضمان الجودة والموثوقية. أرسل طلبك الآن وسيتواصل معك فريقنا خلال وقت وجيز.',
    },
    { settingKey: 'cities_list', settingValue: JSON.stringify(DEFAULT_CITIES) },
    { settingKey: 'home_sections', settingValue: JSON.stringify(DEFAULT_HOME_SECTIONS) },
    { settingKey: 'whats_new_config', settingValue: JSON.stringify(DEFAULT_WHATS_NEW_CONFIG) },
    { settingKey: 'ui_display_config', settingValue: JSON.stringify(DEFAULT_UI_DISPLAY_CONFIG) },
    { settingKey: 'hero_background_config', settingValue: JSON.stringify(DEFAULT_HERO_BACKGROUND_CONFIG) },
  ];

  for (const s of defaultSettings) {
    await db
      .insert(settings)
      .values(s)
      .onConflictDoNothing({ target: settings.settingKey });
  }

  // 2. Seed 8 Categories if empty
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  let insertedCats: Array<{ id: number; slug: string }> = [];
  if (catCount === 0) {
    insertedCats = await db
      .insert(categories)
      .values([
        {
          name: 'الوظائف وفرص العمل',
          slug: 'الوظائف-وفرص-العمل',
          description: 'فرص وظيفية متنوعة في كبرى الشركات والمؤسسات.',
          icon: 'Briefcase',
          image: '/src/assets/images/about_daleel_office_1796196265225.jpg',
          isActive: true,
          sortOrder: 1,
        },
        {
          name: 'العقارات',
          slug: 'العقارات',
          description: 'فلل وشقق ومكاتب تجارية وأراضٍ للبيع والإيجار.',
          icon: 'Building2',
          image: '/src/assets/images/banner_real_estate_1796196263808.jpg',
          isActive: true,
          sortOrder: 2,
        },
        {
          name: 'السيارات والمركبات',
          slug: 'السيارات-والمركبات',
          description: 'سيارات جديدة ومستعملة ومركبات تجارية معتمدة.',
          icon: 'Car',
          image: '/src/assets/images/hero_daleel_skyline_1796196264236.jpg',
          isActive: true,
          sortOrder: 3,
        },
        {
          name: 'المتاجر والشركات',
          slug: 'المتاجر-والشركات',
          description: 'دليل المتاجر المحلية والشركات والعلامات التجارية.',
          icon: 'Store',
          image: '/src/assets/images/banner_business_showcase_1796196264835.jpg',
          isActive: true,
          sortOrder: 4,
        },
        {
          name: 'المنتجات',
          slug: 'المنتجات',
          description: 'منتجات إلكترونية ومنزلية وتجارية مختارة بعناية.',
          icon: 'ShoppingBag',
          image: '/src/assets/images/banner_tech_products_1796196263378.jpg',
          isActive: true,
          sortOrder: 5,
        },
        {
          name: 'الخدمات',
          slug: 'الخدمات',
          description: 'خدمات مهنية واستشارية وتقنية وصيانة متكاملة.',
          icon: 'Wrench',
          image: '/src/assets/images/about_daleel_office_1796196265225.jpg',
          isActive: true,
          sortOrder: 6,
        },
        {
          name: 'العروض والخصومات',
          slug: 'العروض-والخصومات',
          description: 'أقوى التخفيضات الموسمية والعروض الحصرية.',
          icon: 'Percent',
          image: '/src/assets/images/banner_business_showcase_1796196264835.jpg',
          isActive: true,
          sortOrder: 7,
        },
        {
          name: 'الإعلانات العامة',
          slug: 'الإعلانات-العامة',
          description: 'إعلانات عامة وفعاليات ومبادرات متنوعة.',
          icon: 'Megaphone',
          image: '/src/assets/images/hero_daleel_skyline_1796196264236.jpg',
          isActive: true,
          sortOrder: 8,
        },
      ])
      .returning({ id: categories.id, slug: categories.slug });
  } else {
    insertedCats = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
  }

  // 3. Seed CMS Pages
  const [{ value: pagesCount }] = await db.select({ value: count() }).from(pages);
  if (pagesCount === 0) {
    await db.insert(pages).values([
      {
        title: 'من نحن',
        slug: 'about',
        content:
          'منصة دليل (DALEEL) هي بوابة إعلانية عربية مركزية مصممة لتقديم تجربة بحث وتصفح راقية وموثوقة للزوار، تجمع بين الإعلانات المبوبة والوظائف والمتاجر والعقارات والمنتجات والخدمات تحت إشراف إداري مباشر يضمن دقة البيانات وجودة المحتوى.',
        featuredImage: '/src/assets/images/about_daleel_office_1796196265225.jpg',
        metaDescription: 'تعرف على رؤية ورسالة وأهداف منصة دليل (DALEEL) للإعلانات والفرص والخدمات.',
        extraData: {
          vision: 'أن نكون المرجع العربي الأول والأكثر موثوقية للوصول إلى الفرص التجارية والوظيفية والخدمات المعتمدة.',
          mission: 'توفير بيئة إعلانية منظمة وآمنة وخالية من العشوائية عبر مراجعة واعتماد كل إعلان قبل نشره.',
          goals: [
            'رفع جودة وموثوقية المحتوى الإعلاني العربي.',
            'تسهيل وصول الزوار إلى الوظائف والمتاجر والعروض الحقيقية.',
            'تمكين أصحاب المشاريع والشركات من عرض خدماتهم بأسلوب احترافي.',
          ],
        },
        isPublished: true,
      },
      {
        title: 'سياسة الخصوصية',
        slug: 'privacy',
        content:
          'تحترم منصة دليل (DALEEL) خصوصية زوارها ومعلنيها وتلتزم بحماية البيانات المقدمة عبر نماذج طلب الإعلان والتواصل. لا يتم بيع أو مشاركة بيانات التواصل الخاصة بطلبات الإعلان مع أي أطراف خارجية غير معنية بتنفيذ الخدمة الإعلانية.',
        featuredImage: null,
        metaDescription: 'سياسة الخصوصية وحماية البيانات في منصة دليل.',
        extraData: {},
        isPublished: true,
      },
      {
        title: 'شروط الاستخدام',
        slug: 'terms',
        content:
          'تخضع جميع الإعلانات المنشورة على منصة دليل للمراجعة الإدارية المسبقة والالتزام بالأنظمة المحلية والضوابط المهنية. تحتفظ إدارة المنصة بحق قبول أو تعديل أو إيقاف أي إعلان في حال انتهاء مدته أو مخالفته لمعايير الجودة.',
        featuredImage: null,
        metaDescription: 'الشروط والأحكام المنظمة لاستخدام منصة دليل.',
        extraData: {},
        isPublished: true,
      },
    ]);
  }

  // 4. Seed Social Links
  const [{ value: socialCount }] = await db.select({ value: count() }).from(socialLinks);
  if (socialCount === 0) {
    await db.insert(socialLinks).values([
      { platform: 'X (تويتر)', url: 'https://x.com', isActive: true, sortOrder: 1 },
      { platform: 'إنستغرام', url: 'https://instagram.com', isActive: true, sortOrder: 2 },
      { platform: 'لينكدإن', url: 'https://linkedin.com', isActive: true, sortOrder: 3 },
    ]);
  }

  // 5. Seed Banners
  const [{ value: bannerCount }] = await db.select({ value: count() }).from(banners);
  if (bannerCount === 0) {
    const now = new Date();
    const thirtyDays = new Date(now.getTime() + 30 * 86400_000);
    await db.insert(banners).values([
      {
        title: 'أعلن عن متجرك ومنتجاتك في صدارة منصة دليل',
        description: 'باقات عرض حصرية للشركات والعلامات التجارية في مختلف المدن.',
        imageUrl: '/src/assets/images/banner_business_showcase_1796196264835.jpg',
        targetUrl: '/advertise',
        placement: 'home_hero',
        deviceTarget: 'all',
        startAt: now,
        expiresAt: thirtyDays,
        isActive: true,
        sortOrder: 1,
      },
      {
        title: 'استكشف أحدث الفرص العقارية والمشاريع السكنية',
        description: 'عروض عقارية موثوقة ومحدثة مع تواصل مباشر.',
        imageUrl: '/src/assets/images/banner_real_estate_1796196263808.jpg',
        targetUrl: '/ads?type=real_estate',
        placement: 'home_between',
        deviceTarget: 'all',
        startAt: now,
        expiresAt: thirtyDays,
        isActive: true,
        sortOrder: 2,
      },
    ]);
  }

  // 6. Seed Starter Real Database Ads & Offers (only once on fresh DB)
  const [{ value: adsCount }] = await db.select({ value: count() }).from(advertisements);
  if (adsCount === 0 && insertedCats.length > 0) {
    const findCat = (slug: string) => insertedCats.find((c) => c.slug === slug)?.id ?? insertedCats[0].id;
    const now = new Date();
    const inDays = (d: number) => new Date(now.getTime() + d * 86400_000);

    const createdAds = await db
      .insert(advertisements)
      .values([
        {
          title: 'فيلا سكنية فاخرة بتصميم معماري حديث في حي الملقا',
          slug: 'فيلا-سكنية-فاخرة-حي-الملقا',
          description:
            'فيلا مستقلة بتشطيبات فاخرة ومسبح خاص وحديقة أمامية واسعة، قريبة من المحاور الرئيسية والخدمات التعليمية والتجارية.',
          advertisementType: 'real_estate',
          categoryId: findCat('العقارات'),
          mainImage: '/src/assets/images/banner_real_estate_1796196263808.jpg',
          price: '3450000',
          oldPrice: '3700000',
          currency: 'ر.س',
          city: 'الرياض',
          location: 'حي الملقا - شمال الرياض',
          advertiserName: 'مجموعة المدار العقارية',
          contactPhone: '+966501112233',
          whatsapp: '966501112233',
          customFields: {
            propertyType: 'فيلا مستقلة',
            dealType: 'بيع',
            areaSqm: '480',
            rooms: '6',
            bathrooms: '7',
          },
          isFeatured: true,
          status: 'active',
          startAt: now,
          expiresAt: inDays(14),
          viewCount: 142,
          sortOrder: 1,
        },
        {
          title: 'مهندس برمجيات واجهات أمامية (React / TypeScript)',
          slug: 'مهندس-برمجيات-واجهات-امامية-react',
          description:
            'نبحث عن مطور واجهات أمامية متمرس للانضمام إلى فريق المنتجات الرقمية لبناء منصات سحابية عالية الأداء.',
          advertisementType: 'job',
          categoryId: findCat('الوظائف-وفرص-العمل'),
          mainImage: '/src/assets/images/about_daleel_office_1796196265225.jpg',
          price: '16000',
          currency: 'ر.س',
          city: 'الرياض',
          location: 'حي العليا - مركز الأعمال',
          advertiserName: 'شركة آفاق التقنية',
          contactPhone: '+966502223344',
          whatsapp: '966502223344',
          customFields: {
            jobTitle: 'مهندس واجهات أمامية أول',
            companyName: 'شركة آفاق التقنية',
            workLocation: 'الرياض (عمل هجين)',
            salary: '14,000 - 18,000 ر.س شهرياً',
            employmentType: 'دوام كامل',
            qualifications: 'بكالوريوس علوم حاسب أو ما يعادله وإجادة React وTypeScript.',
            experience: '3 إلى 5 سنوات في تطوير تطبيقات الويب الحديثة',
            applyMethod: 'إرسال السيرة الذاتية عبر البريد أو الواتساب الرسمي للشركة',
          },
          isFeatured: true,
          status: 'active',
          startAt: now,
          expiresAt: inDays(9),
          viewCount: 98,
          sortOrder: 2,
        },
        {
          title: 'حزمة أجهزة العمل الذكي الاحترافية (لابتوب + سماعة عازلة)',
          slug: 'حزمة-اجهزة-العمل-الذكي-الاحترافية',
          description:
            'باقة متكاملة لبيئة العمل والإنتاجية تشمل حاسباً محمولاً عالي المواصفات مع سماعة رأس لاسلكية بعزل ضوضاء نشط وضمان سنتين.',
          advertisementType: 'product',
          categoryId: findCat('المنتجات'),
          mainImage: '/src/assets/images/banner_tech_products_1796196263378.jpg',
          price: '4899',
          oldPrice: '5699',
          currency: 'ر.س',
          city: 'جدة',
          location: 'طريق الملك عبدالعزيز',
          advertiserName: 'متجر مدى للإلكترونيات',
          contactPhone: '+966503334455',
          whatsapp: '966503334455',
          customFields: {
            productCondition: 'جديد بضمان الوكيل',
            storeName: 'متجر مدى للإلكترونيات',
          },
          isFeatured: true,
          status: 'active',
          startAt: now,
          expiresAt: inDays(6),
          viewCount: 215,
          sortOrder: 3,
        },
        {
          title: 'دار النخبة للتصميم والأزياء المعاصرة — فرع التحلية',
          slug: 'دار-النخبة-للتصميم-والازياء-التحلية',
          description:
            'معرض متكامل يقدم تشكيلات الأزياء الراقية والاكسسوارات المصممة محلياً بجودة عالية وخدمة تفصيل خاصة.',
          advertisementType: 'store',
          categoryId: findCat('المتاجر-والشركات'),
          mainImage: '/src/assets/images/banner_business_showcase_1796196264835.jpg',
          currency: 'ر.س',
          city: 'جدة',
          location: 'شارع الأمير محمد بن عبدالعزيز (التحلية)',
          advertiserName: 'دار النخبة التجارية',
          contactPhone: '+966504445566',
          whatsapp: '966504445566',
          customFields: {
            businessType: 'معرض أزياء وتجارة تجزئة',
            address: 'شارع التحلية، مركز النخبة التجاري، الدور الأرضي',
          },
          isFeatured: false,
          status: 'active',
          startAt: now,
          expiresAt: inDays(21),
          viewCount: 74,
          sortOrder: 4,
        },
        {
          title: 'استشارات وتأسيس الهويات البصرية والمتاجر الإلكترونية للشركات',
          slug: 'استشارات-وتاسيس-الهويات-البصرية',
          description:
            'باقة خدمات احترافية للشركات الناشئة تشمل تصميم الهوية البصرية الكاملة وإعداد البنية الرقمية وحملات الإطلاق.',
          advertisementType: 'service',
          categoryId: findCat('الخدمات'),
          mainImage: '/src/assets/images/about_daleel_office_1796196265225.jpg',
          price: '3200',
          oldPrice: '4000',
          currency: 'ر.س',
          city: 'الدمام',
          location: 'الخبر - الكورنيش',
          advertiserName: 'استوديو إبداع الأعمال',
          contactPhone: '+966505556677',
          whatsapp: '966505556677',
          customFields: {
            providerName: 'استوديو إبداع الأعمال',
            serviceScope: 'تشمل جميع مناطق المملكة عن بُعد وحضورياً بالمنطقة الشرقية',
          },
          isFeatured: false,
          status: 'active',
          startAt: now,
          expiresAt: inDays(12),
          viewCount: 63,
          sortOrder: 5,
        },
      ])
      .returning({ id: advertisements.id });

    if (createdAds.length >= 3) {
      await db.insert(offers).values([
        {
          title: 'خصم 14% على باقة العمل الذكي الاحترافية',
          description: 'عرض لفترة محدودة مع شحن مجاني لجميع المدن.',
          imageUrl: '/src/assets/images/banner_tech_products_1796196263378.jpg',
          oldPrice: '5699',
          newPrice: '4899',
          currency: 'ر.س',
          startAt: now,
          expiresAt: inDays(6),
          isActive: true,
          advertisementId: createdAds[2].id,
        },
        {
          title: 'عرض تأسيس الهوية البصرية للشركات الناشئة',
          description: 'خصم 20% عند التعاقد هذا الشهر مع متجر مدى وإبداع الأعمال.',
          imageUrl: '/src/assets/images/banner_business_showcase_1796196264835.jpg',
          oldPrice: '4000',
          newPrice: '3200',
          currency: 'ر.س',
          startAt: now,
          expiresAt: inDays(10),
          isActive: true,
          advertisementId: createdAds[4]?.id ?? createdAds[0].id,
        },
      ]);
    }
  }

  await ensureAiDefaults();

  await db
    .insert(settings)
    .values({ settingKey: 'initial_seed_done', settingValue: 'true' })
    .onConflictDoNothing({ target: settings.settingKey });
}

export async function ensureAiDefaults(): Promise<void> {
  const aiSettingsDefaults: Array<{ settingKey: string; settingValue: string }> = [
    { settingKey: 'ai_assistant_enabled', settingValue: 'true' },
    { settingKey: 'ai_assistant_name', settingValue: 'دليل' },
    { settingKey: 'ai_assistant_welcome', settingValue: DEFAULT_AI_WELCOME },
    { settingKey: 'ai_assistant_system_prompt', settingValue: DEFAULT_AI_SYSTEM_PROMPT },
    { settingKey: 'ai_assistant_strict_mode', settingValue: 'true' },
    {
      settingKey: 'ai_assistant_suggested_questions',
      settingValue: JSON.stringify(DEFAULT_AI_SUGGESTED_QUESTIONS),
    },
  ];

  for (const s of aiSettingsDefaults) {
    await db
      .insert(settings)
      .values(s)
      .onConflictDoNothing({ target: settings.settingKey });
  }

  const [{ value: trainingCount }] = await db.select({ value: count() }).from(aiTrainingEntries);
  if (trainingCount === 0) {
    await db.insert(aiTrainingEntries).values([
      {
        title: 'عرض تفاصيل الوظائف للمتقدمين',
        category: 'jobs',
        questionPattern: 'ما هي الوظائف المتاحة؟ أو أخبرني عن تفاصيل الوظيفة',
        answerGuidance:
          'عند السؤال عن أي وظيفة، اعرض: المسمى الوظيفي، اسم الشركة/الجهة، المدينة ومكان العمل، الراتب المعلن، نوع الدوام، المؤهلات والخبرات المطلوبة، وطريقة التقديم أو أرقام التواصل المرفقة بالإعلان فقط.',
        priority: 100,
        isActive: true,
      },
      {
        title: 'تلخيص الجديد في المنصة',
        category: 'general',
        questionPattern: 'ما الجديد اليوم؟ لخص لي أحدث الإعلانات',
        answerGuidance:
          'عند طلب تلخيص الجديد، ركّز على أحدث الإعلانات والعروض النشطة المضافة مؤخراً، واذكر عنوان كل إعلان ونوعه والمدينة والسعر أو الراتب مع ترشيح بطاقات الإعلانات المطابقة ليتمكن الزائر من فتحها مباشرة.',
        priority: 90,
        isActive: true,
      },
      {
        title: 'العملات المعتمدة وطريقة التسعير',
        category: 'faq',
        questionPattern: 'ما هي العملات المستخدمة في الأسعار؟',
        answerGuidance:
          'تُعرض الأسعار والرواتب في منصة دليل حسب ما تحدده الإدارة لكل إعلان: بالريال اليمني (ر.ي)، أو الدولار الأمريكي ($)، أو الريال السعودي (ر.س). انقل السعر والعملة كما هما في الإعلان دون تحويل أو تخمين.',
        priority: 80,
        isActive: true,
      },
      {
        title: 'طريقة طلب نشر إعلان جديد في دليل',
        category: 'policy',
        questionPattern: 'كيف أنشر إعلاني أو أعلن عن وظيفة أو متجر؟',
        answerGuidance:
          'نشر الإعلانات في منصة دليل يخضع لمراجعة واعتماد إدارة المنصة لضمان الجودة والموثوقية. وجّه العميل إلى صفحة "أعلن معنا" (/advertise) لإرسال طلب الإعلان، أو التواصل مع إدارة المنصة في عدن عبر الهاتف أو الواتساب أو البريد الظاهر في بيانات التواصل الرسمية.',
        priority: 75,
        isActive: true,
      },
    ]);
  }
}

export const DEFAULT_PAYMENT_METHODS_CONFIG = {
  bankTransferEnabled: true,
  bankName: 'مصرف الراجحي / الكريمي',
  accountName: 'منصة دليل للإعلانات والخدمات',
  accountNumber: '0000-0000-0000',
  iban: '',
  walletEnabled: true,
  walletProvider: 'محفظة جيب / ون كاش / STC Pay',
  walletNumber: '779217474',
  cashEnabled: false,
  cashInstructions: '',
  instructions:
    'يرجى تحويل قيمة الباقة إلى أحد الحسابات المعتمدة أعلاه، ثم رفع صورة إيصال التحويل أو إدخال رقم المرجع ليتم اعتماد الباقة وإضافة رصيد الإعلانات إلى حسابك فوراً بعد المراجعة.',
};

export async function ensurePlatformFeatureDefaults(): Promise<void> {
  const featureDefaults: Array<{ settingKey: string; settingValue: string }> = [
    { settingKey: 'hero_text_align', settingValue: 'right' },
    { settingKey: 'hero_media_type', settingValue: 'image' },
    { settingKey: 'hero_video', settingValue: '' },
    { settingKey: 'hero_allow_sound', settingValue: 'true' },
    { settingKey: 'admin_login_logo', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'app_splash_logo', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'app_icon_url', settingValue: '/assets/aistudio/1796372444639_3f618798.png' },
    { settingKey: 'app_splash_enabled', settingValue: 'true' },
    { settingKey: 'app_splash_title', settingValue: '' },
    { settingKey: 'app_splash_subtitle', settingValue: '' },
    { settingKey: 'app_splash_bg', settingValue: '#FFFFFF' },
    { settingKey: 'notifications_customer_sound', settingValue: 'true' },
    { settingKey: 'notifications_admin_sound', settingValue: 'true' },
    { settingKey: 'notifications_auto_on_ad', settingValue: 'true' },
    { settingKey: 'notifications_auto_on_offer', settingValue: 'true' },
    { settingKey: 'notifications_sound_tone', settingValue: 'chime' },
    { settingKey: 'hero_background_config', settingValue: JSON.stringify(DEFAULT_HERO_BACKGROUND_CONFIG) },
    { settingKey: 'payment_methods_config', settingValue: JSON.stringify(DEFAULT_PAYMENT_METHODS_CONFIG) },
  ];

  for (const s of featureDefaults) {
    await db
      .insert(settings)
      .values(s)
      .onConflictDoNothing({ target: settings.settingKey });
  }

  const [{ value: pkgCount }] = await db.select({ value: count() }).from(packages);
  if (pkgCount === 0) {
    await db.insert(packages).values([
      {
        name: 'الباقة الأساسية',
        description: 'مناسبة للأفراد والمعلنين الجدد لنشر إعلاناتهم بسهولة.',
        price: '50',
        promoPrice: null,
        currency: 'ر.س',
        adCredits: 5,
        validityDays: 30,
        features: [
          'نشر حتى 5 إعلانات خلال 30 يوماً',
          'إتاحة تعديل الإعلان حتى مرتين ذاتياً',
          'مراجعة واعتماد سريع من الإدارة',
          'ظهور في نتائج البحث والتصنيفات',
        ],
        additionalBenefits: 'تفعيل رصيد الإعلانات فور تأكيد الدفع',
        badge: 'بداية ذكية',
        sortOrder: 1,
        isActive: true,
        isArchived: false,
      },
      {
        name: 'الباقة القياسية',
        description: 'الخيار الأكثر طلباً لأصحاب الأعمال والمتاجر النشطة.',
        price: '90',
        promoPrice: '79',
        currency: 'ر.س',
        adCredits: 10,
        validityDays: 60,
        features: [
          'نشر حتى 10 إعلانات خلال 60 يوماً',
          'أولوية في مراجعة الإعلانات وتفعيلها',
          'إتاحة تعديلين ذاتيين + تعديل نهائي عبر الإدارة',
          'تقارير مشاهدات وإحصائيات لكل إعلان',
        ],
        additionalBenefits: 'خصم ترويجي محدود المدة',
        badge: 'الأكثر طلباً',
        sortOrder: 2,
        isActive: true,
        isArchived: false,
      },
      {
        name: 'الباقة الاحترافية',
        description: 'مصممة للشركات والجهات ذات الحملات الإعلانية المتواصلة.',
        price: '160',
        promoPrice: null,
        currency: 'ر.س',
        adCredits: 20,
        validityDays: 90,
        features: [
          'نشر حتى 20 إعلاناً خلال 90 يوماً',
          'أولوية قصوى في مراجعة وتحديث الإعلانات',
          'لوحة تحكم كاملة للرصيد والمدفوعات والتعديلات',
          'دعم مباشر لطلبات التعديل الإضافية',
        ],
        additionalBenefits: 'أفضل قيمة لسعر الإعلان الواحد',
        badge: 'أفضل قيمة',
        sortOrder: 3,
        isActive: true,
        isArchived: false,
      },
    ]);
  }
}

export async function ensureInitialData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await runInitialSeed();
      await ensureAiDefaults();
      await ensurePlatformFeatureDefaults();
      await ensureMascotDefaults();
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
