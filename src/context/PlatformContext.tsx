import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AiAssistantPublicConfig,
  Banner,
  Category,
  HeroBackgroundConfig,
  HeroBackgroundProfile,
  HomeSectionConfig,
  MascotPublishedBundle,
  SocialLink,
  UiDisplayConfig,
  WhatsNewConfig,
} from '../types/daleel.ts';
import { apiFetchJson } from '../lib/http.ts';

interface PublicPageLink {
  id: number;
  title: string;
  slug: string;
}

export const INITIAL_UI_DISPLAY_CONFIG: UiDisplayConfig = {
  categoryDisplayMode: 'icon',
  categoryIconShape: 'rounded',
  categoryIconSize: 'md',
  categoryMobileCols: 3,
  categoryDesktopCols: 8,
  adsMobileCols: 2,
  adsDesktopCols: 3,
  defaultAdsView: 'grid',
};

export const INITIAL_AI_ASSISTANT_CONFIG: AiAssistantPublicConfig = {
  enabled: true,
  name: 'دليل',
  welcomeMessage:
    'مرحباً بك! أنا دليل، مساعدك الذكي داخل المنصة. اسألني عن أحدث الإعلانات أو تفاصيل أي وظيفة أو عرض أو خدمة.',
  suggestedQuestions: [
    'لخّص لي أحدث الإضافات اليوم في المنصة',
    'ما هي الوظائف المتاحة وتفاصيلها؟',
    'ما أبرز العروض والخصومات الحالية؟',
    'كيف أعلن عن نشاطي أو متجري في دليل؟',
  ],
};

export const INITIAL_HERO_BACKGROUND_PROFILE: HeroBackgroundProfile = {
  mediaType: 'default',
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
  size: 'cover',
  animation: 'none',
  playbackSpeed: 1,
  textTheme: 'auto',
  custom: {
    mode: 'gradient',
    solidColor: '#0F172A',
    gradientStart: '#0F172A',
    gradientMiddle: '#1E293B',
    gradientEnd: '#0B3B49',
    useMiddleColor: true,
    gradientAngle: 135,
  },
};

export const INITIAL_HERO_BACKGROUND_CONFIG: HeroBackgroundConfig = {
  enabled: true,
  useSeparateMobile: false,
  desktop: { ...INITIAL_HERO_BACKGROUND_PROFILE },
  mobile: { ...INITIAL_HERO_BACKGROUND_PROFILE },
  updatedAt: null,
};

export const INITIAL_MASCOT_BUNDLE: MascotPublishedBundle = {
  settings: {
    enabled: true,
    floatingButtonEnabled: true,
    defaultExpression: 'neutral',
    idleExpression: 'relaxed',
    welcomeExpression: 'welcome',
    thinkingExpression: 'thinking',
    animationEnabled: true,
    animationSpeed: 'normal',
    mascotSize: 'md',
    mobileVisibility: true,
    desktopVisibility: true,
    greetingText: 'مرحباً بك! أنا دليل، مساعدك الذكي التفاعلي داخل المنصة.',
    buttonPosition: 'bottom_left',
  },
  expressions: [
    { id: 1, nameAr: 'مرحب', identifier: 'welcome', imagePath: '/mascots/daleel_welcome.png', active: true, isSystem: true, sortOrder: 1 },
    { id: 2, nameAr: 'سعيد جداً', identifier: 'happy', imagePath: '/mascots/daleel_happy.png', active: true, isSystem: true, sortOrder: 2 },
    { id: 3, nameAr: 'متحمس', identifier: 'excited', imagePath: '/mascots/daleel_excited.png', active: true, isSystem: true, sortOrder: 3 },
    { id: 4, nameAr: 'مفكر', identifier: 'thinking', imagePath: '/mascots/daleel_thinking.png', active: true, isSystem: true, sortOrder: 4 },
    { id: 5, nameAr: 'فضولي', identifier: 'curious', imagePath: '/mascots/daleel_curious.png', active: true, isSystem: true, sortOrder: 5 },
    { id: 6, nameAr: 'مندهش / تنبيه', identifier: 'surprised', imagePath: '/mascots/daleel_surprised.png', active: true, isSystem: true, sortOrder: 6 },
    { id: 7, nameAr: 'واثق', identifier: 'confident', imagePath: '/mascots/daleel_confident.png', active: true, isSystem: true, sortOrder: 7 },
    { id: 8, nameAr: 'ضاحك', identifier: 'laughing', imagePath: '/mascots/daleel_laughing.png', active: true, isSystem: true, sortOrder: 8 },
    { id: 9, nameAr: 'مرتاح', identifier: 'relaxed', imagePath: '/mascots/daleel_relaxed.png', active: true, isSystem: true, sortOrder: 9 },
    { id: 10, nameAr: 'يعمل / ينجز مهمة', identifier: 'working', imagePath: '/mascots/daleel_working.png', active: true, isSystem: true, sortOrder: 10 },
    { id: 11, nameAr: 'عادي / محايد', identifier: 'neutral', imagePath: '/mascots/daleel_neutral.png', active: true, isSystem: true, sortOrder: 11 },
    { id: 12, nameAr: 'حزين', identifier: 'sad', imagePath: '/mascots/daleel_sad.png', active: true, isSystem: true, sortOrder: 12 },
    { id: 13, nameAr: 'غاضب', identifier: 'angry', imagePath: '/mascots/daleel_angry.png', active: true, isSystem: true, sortOrder: 13 },
    { id: 14, nameAr: 'متعب', identifier: 'tired', imagePath: '/mascots/daleel_tired.png', active: true, isSystem: true, sortOrder: 14 },
    { id: 15, nameAr: 'محب', identifier: 'loving', imagePath: '/mascots/daleel_loving.png', active: true, isSystem: true, sortOrder: 15 },
    { id: 16, nameAr: 'تحقيق إنجاز', identifier: 'achievement', imagePath: '/mascots/daleel_achievement.png', active: true, isSystem: true, sortOrder: 16 },
  ],
  rules: [],
  publishedAt: null,
};

interface PlatformContextValue {
  loaded: boolean;
  error: string | null;
  settings: Record<string, string>;
  cities: string[];
  homeSections: HomeSectionConfig[];
  whatsNewConfig: WhatsNewConfig;
  uiDisplayConfig: UiDisplayConfig;
  heroBackground: HeroBackgroundConfig;
  aiAssistant: AiAssistantPublicConfig;
  mascotBundle: MascotPublishedBundle;
  categories: Category[];
  banners: Banner[];
  socialLinks: SocialLink[];
  pages: PublicPageLink[];
  serverOffsetMs: number;
  getServerNowMs: () => number;
  refreshBootstrap: (broadcast?: boolean) => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue>({
  loaded: false,
  error: null,
  settings: {},
  cities: [],
  homeSections: [],
  whatsNewConfig: {
    visible: true,
    limit: 6,
    types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
    sortBy: 'newest',
  },
  uiDisplayConfig: INITIAL_UI_DISPLAY_CONFIG,
  heroBackground: INITIAL_HERO_BACKGROUND_CONFIG,
  aiAssistant: INITIAL_AI_ASSISTANT_CONFIG,
  mascotBundle: INITIAL_MASCOT_BUNDLE,
  categories: [],
  banners: [],
  socialLinks: [],
  pages: [],
  serverOffsetMs: 0,
  getServerNowMs: () => Date.now(),
  refreshBootstrap: async () => {},
});

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [cities, setCities] = useState<string[]>([]);
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>([]);
  const [whatsNewConfig, setWhatsNewConfig] = useState<WhatsNewConfig>({
    visible: true,
    limit: 6,
    types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
    sortBy: 'newest',
  });
  const [uiDisplayConfig, setUiDisplayConfig] = useState<UiDisplayConfig>(
    INITIAL_UI_DISPLAY_CONFIG
  );
  const [heroBackground, setHeroBackground] = useState<HeroBackgroundConfig>(
    INITIAL_HERO_BACKGROUND_CONFIG
  );
  const [aiAssistant, setAiAssistant] = useState<AiAssistantPublicConfig>(
    INITIAL_AI_ASSISTANT_CONFIG
  );
  const [mascotBundle, setMascotBundle] = useState<MascotPublishedBundle>(
    INITIAL_MASCOT_BUNDLE
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [pages, setPages] = useState<PublicPageLink[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const applyThemeTokens = (s: Record<string, string>) => {
    const root = document.documentElement;
    if (s.color_navy) root.style.setProperty('--brand-navy', s.color_navy);
    if (s.color_primary) root.style.setProperty('--brand-primary', s.color_primary);
    if (s.color_gold) root.style.setProperty('--brand-gold', s.color_gold);
    if (s.color_bg) root.style.setProperty('--brand-bg', s.color_bg);
    const DEFAULT_BRAND_LOGO = '/assets/aistudio/1796372444639_3f618798.png';
    const faviconHref = s.favicon_url || s.app_icon_url || s.main_logo || DEFAULT_BRAND_LOGO;
    if (faviconHref) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = faviconHref;
    }

    const appIconHref = s.app_icon_url || s.favicon_url || s.main_logo || DEFAULT_BRAND_LOGO;
    if (appIconHref) {
      let appleLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
      if (!appleLink) {
        appleLink = document.createElement('link');
        appleLink.rel = 'apple-touch-icon';
        document.head.appendChild(appleLink);
      }
      appleLink.href = appIconHref;
    }

    const ogImgHref = s.og_image || s.main_logo || DEFAULT_BRAND_LOGO;
    if (ogImgHref) {
      const ogMeta = document.querySelector<HTMLMetaElement>("meta[property='og:image']");
      if (ogMeta) {
        ogMeta.content = ogImgHref;
      }
    }

    try {
      localStorage.setItem(
        'daleel_splash_meta',
        JSON.stringify({
          enabled: s.app_splash_enabled === 'true',
          logo: s.app_splash_logo || s.main_logo || DEFAULT_BRAND_LOGO,
          title: s.app_splash_title || s.site_name || 'دليل | DALEEL',
          subtitle: s.app_splash_subtitle || s.site_slogan || 'دليلك للإعلانات والفرص والخدمات',
          bg: s.app_splash_bg || '#FFFFFF',
        })
      );
    } catch {
      // ignore storage errors
    }
  };

  const lastFetchRef = React.useRef<number>(0);
  const hasLoadedDataRef = React.useRef<boolean>(false);

  const refreshBootstrap = useCallback(async (broadcast = true) => {
    const delays = [0, 700, 1800];
    let lastErr: any = null;

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt] > 0) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
      }
      try {
        lastFetchRef.current = Date.now();
        const data = await apiFetchJson<any>(
          '/api/public/bootstrap',
          { cache: 'no-store' },
          'تعذر تحميل إعدادات المنصة'
        );

        if (data.serverNow) {
          const srv = new Date(data.serverNow).getTime();
          if (!Number.isNaN(srv)) {
            setServerOffsetMs(srv - Date.now());
          }
        }
        setSettings(data.settings || {});
        applyThemeTokens(data.settings || {});
        setCities(Array.isArray(data.cities) ? data.cities : []);
        setHomeSections(Array.isArray(data.homeSections) ? data.homeSections : []);
        if (data.whatsNewConfig) setWhatsNewConfig(data.whatsNewConfig);
        if (data.uiDisplayConfig && typeof data.uiDisplayConfig === 'object') {
          setUiDisplayConfig({
            ...INITIAL_UI_DISPLAY_CONFIG,
            ...data.uiDisplayConfig,
          });
        }
        if (data.heroBackground && typeof data.heroBackground === 'object') {
          setHeroBackground({
            ...INITIAL_HERO_BACKGROUND_CONFIG,
            ...data.heroBackground,
            desktop: {
              ...INITIAL_HERO_BACKGROUND_PROFILE,
              ...(data.heroBackground.desktop || {}),
              custom: {
                ...INITIAL_HERO_BACKGROUND_PROFILE.custom,
                ...(data.heroBackground.desktop?.custom || {}),
              },
            },
            mobile: {
              ...INITIAL_HERO_BACKGROUND_PROFILE,
              ...(data.heroBackground.mobile || {}),
              custom: {
                ...INITIAL_HERO_BACKGROUND_PROFILE.custom,
                ...(data.heroBackground.mobile?.custom || {}),
              },
            },
          });
        }
        if (data.aiAssistant && typeof data.aiAssistant === 'object') {
          setAiAssistant({
            ...INITIAL_AI_ASSISTANT_CONFIG,
            ...data.aiAssistant,
          });
        }
        if (data.mascot && typeof data.mascot === 'object') {
          setMascotBundle({
            settings: {
              ...INITIAL_MASCOT_BUNDLE.settings,
              ...(data.mascot.settings || {}),
            },
            expressions:
              Array.isArray(data.mascot.expressions) && data.mascot.expressions.length > 0
                ? data.mascot.expressions
                : INITIAL_MASCOT_BUNDLE.expressions,
            rules: Array.isArray(data.mascot.rules) ? data.mascot.rules : [],
            publishedAt: data.mascot.publishedAt ?? null,
          });
        }
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setBanners(Array.isArray(data.banners) ? data.banners : []);
        setSocialLinks(Array.isArray(data.socialLinks) ? data.socialLinks : []);
        setPages(Array.isArray(data.pages) ? data.pages : []);
        setError(null);
        hasLoadedDataRef.current = true;
        setLoaded(true);

        if (broadcast && typeof window !== 'undefined') {
          try {
            localStorage.setItem('daleel_sync_ts', String(Date.now()));
            if ('BroadcastChannel' in window) {
              const ch = new BroadcastChannel('daleel_sync');
              ch.postMessage({ type: 'bootstrap_updated', ts: Date.now() });
              ch.close();
            }
          } catch {
            // ignore storage/channel errors
          }
        }
        return;
      } catch (err: any) {
        lastErr = err;
        // Retry only on transient network errors (e.g. server restarting or offline)
        const isTransient = err instanceof TypeError;
        if (!isTransient) break;
      }
    }

    if (!hasLoadedDataRef.current) {
      setError(lastErr?.message || 'تعذر الاتصال بالخادم حالياً، يُرجى المحاولة مجدداً');
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    refreshBootstrap(false);

    const maybeRefresh = () => {
      if (Date.now() - lastFetchRef.current > 15_000) {
        refreshBootstrap(false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        maybeRefresh();
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'daleel_sync_ts') {
        refreshBootstrap(false);
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('daleel_sync');
        channel.onmessage = () => {
          refreshBootstrap(false);
        };
      } catch {
        channel = null;
      }
    }

    window.addEventListener('focus', maybeRefresh);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('focus', maybeRefresh);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, [refreshBootstrap]);

  const getServerNowMs = useCallback(() => Date.now() + serverOffsetMs, [serverOffsetMs]);

  return (
    <PlatformContext.Provider
      value={{
        loaded,
        error,
        settings,
        cities,
        homeSections,
        whatsNewConfig,
        uiDisplayConfig,
        heroBackground,
        aiAssistant,
        mascotBundle,
        categories,
        banners,
        socialLinks,
        pages,
        serverOffsetMs,
        getServerNowMs,
        refreshBootstrap,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  return useContext(PlatformContext);
}
