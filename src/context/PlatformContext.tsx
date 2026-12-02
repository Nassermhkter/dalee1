import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AiAssistantPublicConfig,
  Banner,
  Category,
  HomeSectionConfig,
  SocialLink,
  UiDisplayConfig,
  WhatsNewConfig,
} from '../types/daleel.ts';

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

interface PlatformContextValue {
  loaded: boolean;
  error: string | null;
  settings: Record<string, string>;
  cities: string[];
  homeSections: HomeSectionConfig[];
  whatsNewConfig: WhatsNewConfig;
  uiDisplayConfig: UiDisplayConfig;
  aiAssistant: AiAssistantPublicConfig;
  categories: Category[];
  banners: Banner[];
  socialLinks: SocialLink[];
  pages: PublicPageLink[];
  serverOffsetMs: number;
  getServerNowMs: () => number;
  refreshBootstrap: () => Promise<void>;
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
  aiAssistant: INITIAL_AI_ASSISTANT_CONFIG,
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
  const [aiAssistant, setAiAssistant] = useState<AiAssistantPublicConfig>(
    INITIAL_AI_ASSISTANT_CONFIG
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
    if (s.favicon_url) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = s.favicon_url;
    }
  };

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل إعدادات المنصة');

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
      if (data.aiAssistant && typeof data.aiAssistant === 'object') {
        setAiAssistant({
          ...INITIAL_AI_ASSISTANT_CONFIG,
          ...data.aiAssistant,
        });
      }
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setBanners(Array.isArray(data.banners) ? data.banners : []);
      setSocialLinks(Array.isArray(data.socialLinks) ? data.socialLinks : []);
      setPages(Array.isArray(data.pages) ? data.pages : []);
      setError(null);
    } catch (err: any) {
      console.error('Bootstrap fetch error:', err);
      setError(err?.message || 'حدث خطأ أثناء تحميل بيانات المنصة');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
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
        aiAssistant,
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
