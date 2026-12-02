import React, { useEffect, useState } from 'react';
import { Search, ArrowLeft, Sparkles, Tag } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { Advertisement, Offer } from '../../types/daleel.ts';
import { AdCard } from '../../components/common/AdCard.tsx';
import { BannerStrip } from '../../components/common/BannerStrip.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { CountdownBadge } from '../../components/common/CountdownBadge.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { CategoryVisual } from '../../components/common/CategoryIcon.tsx';
import { buildWhatsappUrl, formatPrice } from '../../lib/format.ts';

interface HomePayload {
  featuredAds: Advertisement[];
  latestAds: Advertisement[];
  jobsAds: Advertisement[];
  storesAds: Advertisement[];
  productsServicesAds: Advertisement[];
  offers: Offer[];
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
  const { settings, categories, cities, homeSections, whatsNewConfig, uiDisplayConfig } =
    usePlatform();
  const { navigate } = useRouter();

  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQ, setSearchQ] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [searchCity, setSearchCity] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/public/home')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'تعذر تحميل البيانات');
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'حدث خطأ أثناء تحميل الصفحة الرئيسية');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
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

  const catGridClass = `${CAT_MOBILE_GRID[uiDisplayConfig.categoryMobileCols] || 'grid-cols-3'} sm:grid-cols-4 ${
    CAT_DESKTOP_GRID[uiDisplayConfig.categoryDesktopCols] || 'lg:grid-cols-8'
  }`;

  const adsGridClass = `${ADS_MOBILE_GRID[uiDisplayConfig.adsMobileCols] || 'grid-cols-2 gap-3 sm:gap-6'} md:grid-cols-2 ${
    ADS_DESKTOP_GRID[uiDisplayConfig.adsDesktopCols] || 'lg:grid-cols-3'
  }`;

  const compactAdsMobile = uiDisplayConfig.adsMobileCols === 2;

  const renderSection = (key: string, customTitle: string) => {
    switch (key) {
      case 'hero':
        return (
          <section key="hero" className="relative bg-white border-b border-slate-200/80 overflow-hidden">
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
              <div className="max-w-3xl mx-auto text-center space-y-3.5 sm:space-y-4">
                <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-slate-900 text-balance">
                  {settings.hero_title || customTitle}
                </h1>
                <p className="text-sm sm:text-lg text-slate-500 leading-relaxed max-w-2xl mx-auto">
                  {settings.hero_subtitle ||
                    'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد.'}
                </p>
              </div>

              {/* Clean Light Gray Search Container */}
              <form
                onSubmit={handleSearchSubmit}
                className="mt-7 sm:mt-10 max-w-4xl mx-auto bg-[#F1F5F9] rounded-2xl p-2.5 sm:p-3 border border-slate-200/90 grid grid-cols-2 sm:grid-cols-12 gap-2 sm:gap-2.5 text-slate-900"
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

      case 'categories':
        if (categories.length === 0) return null;
        return (
          <section key="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
              <Link
                to="/ads"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>كل الإعلانات</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            <div className={`grid ${catGridClass} gap-2.5 sm:gap-4`}>
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${encodeURIComponent(cat.slug)}`}
                  className="group bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 flex flex-col items-center text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
                >
                  <CategoryVisual
                    icon={cat.icon}
                    image={cat.image}
                    name={cat.name}
                    mode={uiDisplayConfig.categoryDisplayMode}
                    shape={uiDisplayConfig.categoryIconShape}
                    size={uiDisplayConfig.categoryIconSize}
                    className="mb-2 sm:mb-3"
                  />
                  <div className="font-display text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                    {cat.name}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 tabular-nums">
                    {cat.activeCount ?? 0} إعلان
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'banners_hero':
        return (
          <section key="banners_hero" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
            <BannerStrip placement="home_hero" />
          </section>
        );

      case 'featured':
        if (!data || data.featuredAds.length === 0) return null;
        return (
          <section key="featured" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-slate-600" />
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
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

      case 'whats_new':
        if (!whatsNewConfig.visible || !data || data.latestAds.length === 0) return null;
        return (
          <section key="whats_new" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-6">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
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

      case 'banners_between':
        return (
          <section key="banners_between" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
            <BannerStrip placement="home_between" />
          </section>
        );

      case 'jobs':
        if (!data || data.jobsAds.length === 0) return null;
        return (
          <section key="jobs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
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

      case 'stores':
        if (!data || data.storesAds.length === 0) return null;
        return (
          <section key="stores" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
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
          <section key="products_services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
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

      case 'offers':
        if (!data || data.offers.length === 0) return null;
        return (
          <section key="offers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-slate-600" />
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{customTitle}</h2>
              </div>
            </div>
            <div className={`grid ${adsGridClass}`}>
              {data.offers.map((offer) => {
                const oldP = formatPrice(offer.oldPrice, offer.currency);
                const newP = formatPrice(offer.newPrice, offer.currency);
                const cardInner = (
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="aspect-[16/9] bg-[#F1F5F9] overflow-hidden">
                      <SafeImage
                        src={offer.imageUrl}
                        alt={offer.title}
                        fallbackLabel={offer.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className={compactAdsMobile ? 'p-3 sm:p-5 flex-1 flex flex-col' : 'p-5 flex-1 flex flex-col'}>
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
                            <span className="text-[11px] sm:text-xs text-slate-400 line-through">{oldP}</span>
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
                  <div key={offer.id}>{cardInner}</div>
                );
              })}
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
        <div>{orderedSections.map((sec) => renderSection(sec.key, sec.title))}</div>
      )}
    </>
  );
}
