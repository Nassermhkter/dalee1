import React, { useEffect, useState } from 'react';
import {
  Search,
  ArrowLeft,
  Sparkles,
  Tag,
  MapPin,
  Store as StoreIcon,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { Advertisement, HomeSectionConfig, Offer } from '../../types/daleel.ts';
import { AdCard } from '../../components/common/AdCard.tsx';
import { BannerStrip } from '../../components/common/BannerStrip.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { CountdownBadge } from '../../components/common/CountdownBadge.tsx';
import { CategoryVisual } from '../../components/common/CategoryIcon.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { HeroBackgroundLayer, useHeroAppearance } from '../../components/common/HeroBackgroundLayer.tsx';
import { buildWhatsappUrl, formatPrice } from '../../lib/format.ts';
import { apiFetchJson } from '../../lib/http.ts';

interface HomePayload {
  featuredAds: Advertisement[];
  latestAds: Advertisement[];
  jobsAds: Advertisement[];
  realEstateVehiclesAds: Advertisement[];
  storesAds: Advertisement[];
  productsServicesAds: Advertisement[];
  offers: Offer[];
  aboutPage?: {
    title: string;
    content: string;
    featuredImage: string | null;
    extraData?: Record<string, any>;
  } | null;
  stats: {
    activeAds: number;
    totalViews: number;
    activeCategories: number;
    activeStores: number;
  };
}

const CAT_MOBILE_GRID: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const CAT_DESKTOP_GRID: Record<4 | 6 | 8, string> = {
  4: 'lg:grid-cols-4',
  6: 'lg:grid-cols-6',
  8: 'lg:grid-cols-8',
};

const ADS_MOBILE_GRID: Record<1 | 2, string> = {
  1: 'grid-cols-1 gap-5',
  2: 'grid-cols-2 gap-3 sm:gap-6',
};

const ADS_DESKTOP_GRID: Record<3 | 4, string> = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};

export function HomePage() {
  const { settings, categories, cities, homeSections, whatsNewConfig, uiDisplayConfig, heroBackground } =
    usePlatform();
  const { navigate } = useRouter();
  const { isLightSurface: heroIsLight } = useHeroAppearance(heroBackground);

  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQ, setSearchQ] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [searchCity, setSearchCity] = useState('');

  useEffect(() => {
    let active = true;
    let lastLoadedAt = 0;

    const fetchHome = async (initial = false) => {
      if (initial) setLoading(true);
      const delays = initial ? [0, 700, 1800] : [0];
      let lastErr: any = null;
      for (let attempt = 0; attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
        }
        if (!active) return;
        try {
          lastLoadedAt = Date.now();
          const json = await apiFetchJson<HomePayload>(
            '/api/public/home',
            { cache: 'no-store' },
            'تعذر تحميل البيانات'
          );
          if (active) {
            setData(json);
            setError(null);
            setLoading(false);
          }
          return;
        } catch (err: any) {
          lastErr = err;
          if (!(err instanceof TypeError)) break;
        }
      }
      if (active && initial) {
        setError(lastErr?.message || 'حدث خطأ أثناء تحميل الصفحة الرئيسية');
        setLoading(false);
      }
    };

    fetchHome(true);

    const maybeRefresh = () => {
      if (Date.now() - lastLoadedAt > 10_000) {
        fetchHome(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') maybeRefresh();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'daleel_sync_ts') fetchHome(false);
    };
    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('daleel_sync');
        channel.onmessage = () => fetchHome(false);
      } catch {
        channel = null;
      }
    }

    window.addEventListener('focus', maybeRefresh);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);

    return () => {
      active = false;
      window.removeEventListener('focus', maybeRefresh);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set('q', searchQ.trim());
    if (searchCat) params.set('category', searchCat);
    if (searchCity) params.set('city', searchCity);
    const qs = params.toString();
    navigate(qs ? `/ads?${qs}` : '/ads');
  };

  const orderedSections = [...homeSections]
    .filter((s) => s.visible)
    .sort((a, b) => a.order - b.order);

  const whatsappHref = buildWhatsappUrl(
    settings.contact_whatsapp,
    'مرحباً إدارة منصة دليل، أرغب في الاستفسار عن نشر إعلان.'
  );

  const adsGridClass = `${ADS_MOBILE_GRID[uiDisplayConfig.adsMobileCols] || 'grid-cols-2 gap-3 sm:gap-6'} md:grid-cols-2 ${
    ADS_DESKTOP_GRID[uiDisplayConfig.adsDesktopCols] || 'lg:grid-cols-3'
  }`;

  const compactAdsMobile = uiDisplayConfig.adsMobileCols === 2;

  const renderSection = (sec: HomeSectionConfig) => {
    const key = sec.key;
    const customTitle = sec.title;
    const customDesc = sec.description?.trim() || '';

    switch (key) {
      case 'hero': {
        const align =
          settings.hero_text_align === 'right' ||
          settings.hero_text_align === 'left' ||
          settings.hero_text_align === 'center'
            ? settings.hero_text_align
            : 'center';
        const hasMediaBackdrop = !heroIsLight;

        const alignTextClass =
          align === 'right' ? 'text-right mr-0 ml-auto' : align === 'left' ? 'text-left ml-0 mr-auto' : 'text-center mx-auto';
        const subtitleAlignClass =
          align === 'right' ? 'mr-0 ml-auto' : align === 'left' ? 'ml-0 mr-auto' : 'mx-auto';

        return (
          <section
            key="hero"
            className={`relative border-b overflow-hidden ${
              hasMediaBackdrop ? 'bg-slate-950 border-slate-900 text-white' : 'bg-white border-slate-200/80'
            }`}
          >
            <HeroBackgroundLayer
              config={heroBackground}
              headline={settings.hero_title || 'دليلك للإعلانات والفرص والخدمات'}
            />

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
              <div className={`max-w-3xl space-y-3.5 sm:space-y-4 ${alignTextClass}`}>
                <h1
                  className={`font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-balance ${
                    hasMediaBackdrop ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {settings.hero_title || customTitle || 'دليلك للإعلانات والفرص والخدمات'}
                </h1>
                <p
                  className={`text-sm sm:text-lg leading-relaxed max-w-2xl ${subtitleAlignClass} ${
                    hasMediaBackdrop ? 'text-slate-100' : 'text-slate-500'
                  }`}
                >
                  {settings.hero_subtitle ||
                    customDesc ||
                    'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد بواجهة عربية سريعة ومحدثة باستمرار.'}
                </p>
              </div>

              {/* Search Container */}
              <form
                onSubmit={handleSearchSubmit}
                className={`mt-7 sm:mt-10 max-w-4xl ${
                  align === 'right' ? 'mr-0 ml-auto' : align === 'left' ? 'ml-0 mr-auto' : 'mx-auto'
                } ${
                  hasMediaBackdrop
                    ? 'bg-white/95 backdrop-blur-sm border-white/40 shadow-xl'
                    : 'bg-[#F1F5F9] border-slate-200/90'
                } rounded-2xl p-2.5 sm:p-3 border grid grid-cols-2 sm:grid-cols-12 gap-2 sm:gap-2.5 text-slate-900`}
              >
                <div className="col-span-2 sm:col-span-5 relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="ابحث عن إعلان، وظيفة، متجر، عقار..."
                    className="w-full h-11 pr-10 pl-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-slate-900 transition-colors"
                  />
                </div>

                <div className="col-span-1 sm:col-span-3">
                  <select
                    value={searchCat}
                    onChange={(e) => setSearchCat(e.target.value)}
                    aria-label="التصنيف"
                    className="w-full h-11 px-2.5 sm:px-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-slate-900 transition-colors"
                  >
                    <option value="">كل التصنيفات</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-1 sm:col-span-2">
                  <select
                    value={searchCity}
                    onChange={(e) => setSearchCity(e.target.value)}
                    aria-label="المدينة"
                    className="w-full h-11 px-2.5 sm:px-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-slate-900 transition-colors"
                  >
                    <option value="">كل المدن</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    بحث
                  </button>
                </div>
              </form>
            </div>
          </section>
        );
      }

      case 'categories': {
        if (categories.length === 0) return null;
        const limit = sec.limit && sec.limit > 0 ? sec.limit : 8;
        const visibleCats = categories.slice(0, limit);
        const catGridClass = `${
          CAT_MOBILE_GRID[uiDisplayConfig.categoryMobileCols] || 'grid-cols-3'
        } sm:grid-cols-4 ${
          CAT_DESKTOP_GRID[uiDisplayConfig.categoryDesktopCols] || 'lg:grid-cols-8'
        }`;

        return (
          <section key="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
            <div className="flex items-end justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {customTitle}
                </h2>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>جميع التصنيفات</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            <div className={`grid gap-2.5 sm:gap-3.5 ${catGridClass}`}>
              {visibleCats.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${encodeURIComponent(cat.slug)}`}
                  className="group bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 hover:shadow-sm p-3 sm:p-4 flex flex-col items-center text-center transition-all"
                >
                  <CategoryVisual
                    icon={cat.icon}
                    image={cat.image}
                    name={cat.name}
                    mode={uiDisplayConfig.categoryDisplayMode}
                    shape={uiDisplayConfig.categoryIconShape}
                    size={uiDisplayConfig.categoryIconSize}
                    className="mb-2.5 group-hover:scale-105 transition-transform"
                  />
                  <span className="font-display text-xs sm:text-sm font-bold text-slate-900 line-clamp-1">
                    {cat.name}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {cat.activeCount ?? 0} إعلان
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      }

      case 'banners_hero':
        return (
          <section key="banners_hero" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
            <BannerStrip placement="home_hero" />
          </section>
        );

      case 'whats_new':
        if (!whatsNewConfig.visible || !data || data.latestAds.length === 0) return null;
        return (
          <section key="whats_new" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {customTitle}
                </h2>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?sort=newest"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>تصفح الكل</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.latestAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'featured':
        if (!data || data.featuredAds.length === 0) return null;
        return (
          <section key="featured" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-slate-600" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {customTitle}
                  </h2>
                </div>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?featured=1"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>عرض المميزة</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.featuredAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'offers':
        if (!data || data.offers.length === 0) return null;
        return (
          <section key="offers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <Tag className="w-5 h-5 text-slate-600" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {customTitle}
                  </h2>
                </div>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/offers"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>جميع العروض</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.offers.map((offer) => {
                const oldP = formatPrice(offer.oldPrice, offer.currency);
                const newP =
                  Number(offer.newPrice) > 0 ? formatPrice(offer.newPrice, offer.currency) : null;
                const oldNum = offer.oldPrice ? Number(offer.oldPrice) : 0;
                const newNum = Number(offer.newPrice);
                const discountPct =
                  oldNum > 0 && newNum >= 0 && oldNum > newNum
                    ? Math.round(((oldNum - newNum) / oldNum) * 100)
                    : 0;
                const provider = offer.providerName || offer.advertiserName || offer.adTitle || '';

                const cardInner = (
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="relative aspect-[16/9] bg-[#F1F5F9] overflow-hidden">
                      <SafeImage
                        src={offer.imageUrl}
                        alt={offer.title}
                        fallbackLabel={offer.title}
                        className="w-full h-full object-cover"
                      />
                      {discountPct > 0 && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold tabular-nums">
                          خصم {discountPct}%
                        </span>
                      )}
                    </div>
                    <div
                      className={
                        compactAdsMobile ? 'p-3 sm:p-5 flex-1 flex flex-col' : 'p-5 flex-1 flex flex-col'
                      }
                    >
                      {(provider || offer.city) && (
                        <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-500 mb-1">
                          {provider && (
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 truncate max-w-[160px]">
                              <StoreIcon className="w-3 h-3 shrink-0" />
                              {provider}
                            </span>
                          )}
                          {offer.city && (
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              {offer.city}
                            </span>
                          )}
                        </div>
                      )}

                      <h3
                        className={`font-display font-bold text-slate-900 mb-1.5 line-clamp-2 ${
                          compactAdsMobile ? 'text-xs sm:text-base' : 'text-base'
                        }`}
                      >
                        {offer.title}
                      </h3>
                      {offer.description && (
                        <p
                          className={`text-xs sm:text-sm text-slate-600 line-clamp-2 mb-3 sm:mb-4 ${
                            compactAdsMobile ? 'hidden sm:block' : ''
                          }`}
                        >
                          {offer.description}
                        </p>
                      )}
                      <div className="mt-auto pt-2.5 sm:pt-3 border-t border-slate-100 space-y-2">
                        <div className="flex items-baseline flex-wrap gap-2 tabular-nums">
                          {newP && (
                            <span
                              className={`font-extrabold text-slate-900 ${
                                compactAdsMobile ? 'text-sm sm:text-lg' : 'text-lg'
                              }`}
                            >
                              {newP}
                            </span>
                          )}
                          {oldP && (
                            <span className="text-[11px] sm:text-xs text-slate-400 line-through">
                              {oldP}
                            </span>
                          )}
                        </div>
                        {offer.expiresAt && (
                          <div className={compactAdsMobile ? 'hidden sm:block' : ''}>
                            <CountdownBadge expiresAt={offer.expiresAt} variant="compact" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
                return offer.adSlug ? (
                  <Link key={offer.id} to={`/ad/${encodeURIComponent(offer.adSlug)}`}>
                    {cardInner}
                  </Link>
                ) : (
                  <Link key={offer.id} to="/offers">
                    {cardInner}
                  </Link>
                );
              })}
            </div>
          </section>
        );

      case 'jobs':
        if (!data || data.jobsAds.length === 0) return null;
        return (
          <section key="jobs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {customTitle}
                </h2>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?type=job"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>جميع الوظائف</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div
              className={`grid ${ADS_MOBILE_GRID[uiDisplayConfig.adsMobileCols] || 'grid-cols-2 gap-3 sm:gap-5'} md:grid-cols-2 lg:grid-cols-4`}
            >
              {data.jobsAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'real_estate_vehicles':
        if (!data || data.realEstateVehiclesAds.length === 0) return null;
        return (
          <section
            key="real_estate_vehicles"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14"
          >
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-slate-600" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {customTitle}
                  </h2>
                </div>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?type=real_estate"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.realEstateVehiclesAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'banners_between':
        return (
          <section key="banners_between" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
            <BannerStrip placement="home_between" />
          </section>
        );

      case 'stores':
        if (!data || data.storesAds.length === 0) return null;
        return (
          <section key="stores" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {customTitle}
                </h2>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?type=store"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>دليل المتاجر</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div
              className={`grid ${ADS_MOBILE_GRID[uiDisplayConfig.adsMobileCols] || 'grid-cols-2 gap-3 sm:gap-5'} md:grid-cols-2 lg:grid-cols-4`}
            >
              {data.storesAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'products_services':
        if (!data || data.productsServicesAds.length === 0) return null;
        return (
          <section
            key="products_services"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14"
          >
            <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {customTitle}
                </h2>
                {customDesc && <p className="text-xs sm:text-sm text-slate-500 mt-1">{customDesc}</p>}
              </div>
              <Link
                to="/ads?type=product"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>استعراض الكل</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.productsServicesAds.map((ad) => (
                <AdCard key={ad.id} ad={ad} compactMobile={compactAdsMobile} />
              ))}
            </div>
          </section>
        );

      case 'stats':
        if (!data) return null;
        return (
          <section key="stats" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 text-center mb-6 sm:mb-8">
                {customTitle}
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-center tabular-nums">
                <div className="p-3 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-100">
                  <div className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                    {data.stats.activeAds}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium">إعلاناً نشطاً</div>
                </div>
                <div className="p-3 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-100">
                  <div className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                    {data.stats.activeCategories}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium">تصنيفاً رئيسياً</div>
                </div>
                <div className="p-3 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-100">
                  <div className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                    {data.stats.activeStores}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium">متجراً وشركة</div>
                </div>
                <div className="p-3 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-100">
                  <div className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                    {new Intl.NumberFormat('ar-SA').format(data.stats.totalViews)}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium">إجمالي المشاهدات</div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'cta':
        return (
          <section key="cta" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="bg-[#F1F5F9] border border-slate-200 text-slate-900 rounded-2xl p-6 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-xl sm:text-3xl font-extrabold leading-snug text-slate-900">
                  {settings.advertise_cta_title || customTitle}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {settings.advertise_cta_subtitle ||
                    customDesc ||
                    'تراجع إدارة منصة دليل جميع طلبات الإعلان بعناية لضمان الجودة والموثوقية.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/advertise"
                  className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm transition-colors whitespace-nowrap"
                >
                  اطلب نشر إعلانك الآن
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    تواصل عبر واتساب
                  </a>
                )}
              </div>
            </div>
          </section>
        );

      case 'about_daleel': {
        const aboutText =
          data?.aboutPage?.content ||
          customDesc ||
          settings.site_description ||
          'منصة دليل (DALEEL) هي بوابة إعلانية عربية تجمع الوظائف والعقارات والمركبات والمتاجر والمنتجات والخدمات في تجربة بحث عربية سريعة وموثوقة.';
        const vision = data?.aboutPage?.extraData?.vision;

        return (
          <section key="about_daleel" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-slate-800" />
                  <span>موثوقية وجودة إعلانية</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                  {customTitle}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed line-clamp-3">
                  {aboutText}
                </p>
                {vision && (
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed border-r-2 border-slate-900 pr-3">
                    {String(vision)}
                  </p>
                )}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <span>تعرف أكثر على دليل</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-slate-900 text-xs sm:text-sm font-bold transition-colors"
                  >
                    <span>تواصل معنا</span>
                  </Link>
                </div>
              </div>

              {data && (
                <div className="lg:col-span-4 grid grid-cols-2 gap-3 tabular-nums">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      {data.stats.activeAds}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">إعلاناً نشطاً</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      {data.stats.activeCategories}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">تصنيفاً</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      {data.stats.activeStores}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">متجراً وشركة</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      {new Intl.NumberFormat('ar-SA').format(data.stats.totalViews)}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">مشاهدة</div>
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      }

      case 'banners_bottom':
        return (
          <section key="banners_bottom" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
            <BannerStrip placement="home_bottom" />
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <SeoHead
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: settings.site_name || 'دليل | DALEEL',
          description: settings.site_description || 'دليلك للإعلانات والفرص والخدمات',
          url: window.location.origin,
        }}
      />

      {error ? (
        <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <p className="text-red-700 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : loading ? (
        <div>
          <div className="h-64 bg-white border-b border-slate-200 animate-pulse" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-64 sm:h-72 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        <div>{orderedSections.map((sec) => renderSection(sec))}</div>
      )}
    </>
  );
}
