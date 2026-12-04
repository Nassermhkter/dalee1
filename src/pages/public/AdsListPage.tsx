import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, LayoutGrid, Grid2X2, List, Bot, Layers } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useAssistant } from '../../context/AssistantContext.tsx';
import { useRouter } from '../../lib/router.tsx';
import { Advertisement } from '../../types/daleel.ts';
import { AD_TYPE_LABELS, CURRENCY_OPTIONS } from '../../lib/format.ts';
import { AdCard } from '../../components/common/AdCard.tsx';
import { BannerStrip } from '../../components/common/BannerStrip.tsx';
import { CategoryVisual } from '../../components/common/CategoryIcon.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

type ViewMode = 'grid' | 'compact' | 'list';

export function AdsListPage({ categorySlug }: { categorySlug?: string }) {
  const { categories, cities, uiDisplayConfig, aiAssistant } = usePlatform();
  const { openAssistant } = useAssistant();
  const { search, navigate } = useRouter();
  const params = new URLSearchParams(search);

  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(categorySlug || params.get('category') || '');
  const [type, setType] = useState(params.get('type') || '');
  const [city, setCity] = useState(params.get('city') || '');
  const [currencyFilter, setCurrencyFilter] = useState(params.get('currency') || '');
  const [minPrice, setMinPrice] = useState(params.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') || '');
  const [sort, setSort] = useState(params.get('sort') || 'featured_newest');
  const [featured, setFeatured] = useState(params.get('featured') === '1');
  const [page, setPage] = useState(Number(params.get('page')) || 1);
  const [viewMode, setViewMode] = useState<ViewMode>(uiDisplayConfig.defaultAdsView || 'grid');

  const [items, setItems] = useState<Advertisement[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(uiDisplayConfig.defaultAdsView || 'grid');
  }, [uiDisplayConfig.defaultAdsView]);

  useEffect(() => {
    const p = new URLSearchParams(search);
    setQ(p.get('q') || '');
    setCategory(categorySlug || p.get('category') || '');
    setType(p.get('type') || '');
    setCity(p.get('city') || '');
    setCurrencyFilter(p.get('currency') || '');
    setMinPrice(p.get('minPrice') || '');
    setMaxPrice(p.get('maxPrice') || '');
    setSort(p.get('sort') || 'featured_newest');
    setFeatured(p.get('featured') === '1');
    setPage(Number(p.get('page')) || 1);
  }, [search, categorySlug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (category) qs.set('category', category);
    if (type) qs.set('type', type);
    if (city) qs.set('city', city);
    if (currencyFilter) qs.set('currency', currencyFilter);
    if (minPrice) qs.set('minPrice', minPrice);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    if (sort) qs.set('sort', sort);
    if (featured) qs.set('featured', '1');
    qs.set('page', String(page));
    qs.set('limit', '12');

    fetch(`/api/public/ads?${qs.toString()}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'تعذر تحميل الإعلانات');
        return json;
      })
      .then((json) => {
        if (active) {
          setItems(json.items || []);
          setTotal(json.total || 0);
          setTotalPages(json.totalPages || 1);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'حدث خطأ أثناء تحميل الإعلانات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, type, city, currencyFilter, minPrice, maxPrice, sort, featured, page]);

  const activeCategoryObj = category
    ? categories.find((c) => c.slug === category || String(c.id) === category)
    : null;

  const pageTitle = activeCategoryObj
    ? activeCategoryObj.name
    : featured
    ? 'الإعلانات المميزة'
    : 'جميع الإعلانات';

  const resetFilters = () => {
    setQ('');
    setType('');
    setCity('');
    setCurrencyFilter('');
    setMinPrice('');
    setMaxPrice('');
    setSort('featured_newest');
    setFeatured(false);
    setPage(1);
    if (categorySlug) {
      navigate(`/category/${encodeURIComponent(categorySlug)}`);
    } else {
      setCategory('');
      navigate('/ads');
    }
  };

  const resultsContainerClass =
    viewMode === 'list'
      ? 'grid grid-cols-1 gap-4'
      : viewMode === 'compact'
      ? 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5'
      : `${
          uiDisplayConfig.adsMobileCols === 2
            ? 'grid grid-cols-2 gap-3 sm:gap-6'
            : 'grid grid-cols-1 gap-5'
        } md:grid-cols-2 ${
          uiDisplayConfig.adsDesktopCols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        }`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <SeoHead
        title={pageTitle}
        description={
          activeCategoryObj?.description ||
          'تصفح جميع الإعلانات النشطة والوظائف والعقارات والمتاجر والعروض في منصة دليل.'
        }
      />

      {categorySlug && <BannerStrip placement="category_page" />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            {pageTitle}
          </h1>
          {activeCategoryObj?.description && (
            <p className="text-sm text-slate-600 mt-1">{activeCategoryObj.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          {aiAssistant.enabled && (
            <button
              type="button"
              onClick={() =>
                openAssistant(
                  q.trim()
                    ? `لخّص لي الإعلانات المتاحة حول "${q.trim()}" في المنصة`
                    : 'لخّص لي أبرز الإعلانات المتوفرة حسب هذا التصفح في المنصة',
                  {
                    searchQuery: q.trim() || undefined,
                    categorySlug: category || undefined,
                    city: city || undefined,
                    adType: (type as any) || undefined,
                  }
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-slate-200 text-xs font-bold text-slate-800 transition-colors whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>لخّص النتائج مع {aiAssistant.name}</span>
            </button>
          )}
          <div className="text-xs sm:text-sm text-slate-500 tabular-nums">
            إجمالي النتائج: <span className="font-bold text-slate-900">{total}</span>
          </div>

          {/* Visitor View Switcher */}
          <div
            role="group"
            aria-label="أسلوب عرض النتائج"
            className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="عرض شبكي"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">شبكي</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compact')}
              title="شبكة مكثفة"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewMode === 'compact'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Grid2X2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مكثف</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="عرض قائمة"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewMode === 'list'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">قائمة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Explore Categories Section (Organized inside Ads Page) */}
      {!categorySlug && categories.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-600" />
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                استكشاف التصنيفات
              </h2>
            </div>
            {category && (
              <button
                type="button"
                onClick={() => {
                  setCategory('');
                  setPage(1);
                }}
                className="text-xs font-bold text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap"
              >
                عرض كل التصنيفات
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-3">
            {categories.map((cat) => {
              const isSelected = category === cat.slug || category === String(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(isSelected ? '' : cat.slug);
                    setPage(1);
                  }}
                  className={`group rounded-xl border p-2.5 sm:p-3 flex flex-col items-center text-center transition-all ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                      : 'bg-[#F8FAFC] border-slate-200/80 hover:bg-white hover:border-slate-300 text-slate-900'
                  }`}
                >
                  <div className={isSelected ? 'brightness-0 invert' : ''}>
                    <CategoryVisual
                      icon={cat.icon}
                      image={cat.image}
                      name={cat.name}
                      mode={uiDisplayConfig.categoryDisplayMode}
                      shape={uiDisplayConfig.categoryIconShape}
                      size="sm"
                      className="mb-1.5"
                    />
                  </div>
                  <div className="font-display text-[11px] sm:text-xs font-bold line-clamp-1 leading-snug">
                    {cat.name}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 tabular-nums ${
                      isSelected ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {cat.activeCount ?? 0} إعلان
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="w-4 h-4 text-slate-600" />
            <span>البحث والتصفية</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تعيين</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالعنوان أو الوصف..."
              className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
            />
          </div>

          {!categorySlug && (
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              aria-label="التصنيف"
              className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
            >
              <option value="">كل التصنيفات</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            aria-label="نوع الإعلان"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            <option value="">كل الأنواع</option>
            {Object.entries(AD_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
            aria-label="المدينة"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            <option value="">كل المدن</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="الترتيب"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            <option value="featured_newest">المميزة أولاً</option>
            <option value="newest">الأحدث</option>
            <option value="oldest">الأقدم</option>
            <option value="price_asc">السعر: من الأقل</option>
            <option value="price_desc">السعر: من الأعلى</option>
            <option value="most_viewed">الأكثر مشاهدة</option>
          </select>
        </div>

        {/* Price range row */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">السعر من:</span>
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="0"
              className="w-24 sm:w-28 h-9 px-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">إلى:</span>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="غير محدد"
              className="w-24 sm:w-28 h-9 px-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">العملة:</span>
            <select
              value={currencyFilter}
              onChange={(e) => {
                setCurrencyFilter(e.target.value);
                setPage(1);
              }}
              aria-label="العملة"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs focus:bg-white focus:border-slate-900 focus:outline-none"
            >
              <option value="">كل العملات</option>
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer mr-auto">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => {
                setFeatured(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>الإعلانات المميزة فقط</span>
          </label>
        </div>
      </div>

      {/* Results */}
      {error ? (
        <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-700 text-sm">
          {error}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 sm:h-80 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <h3 className="font-display text-lg font-bold text-slate-900">
            لا توجد إعلانات مطابقة لخيارات البحث الحالية
          </h3>
          <p className="text-sm text-slate-500">
            جرّب تعديل كلمات البحث أو إزالة بعض الفلاتر لعرض المزيد من النتائج.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            عرض جميع الإعلانات
          </button>
        </div>
      ) : (
        <>
          <div className={resultsContainerClass}>
            {items.map((ad) => (
              <AdCard
                key={ad.id}
                ad={ad}
                variant={viewMode === 'list' ? 'list' : viewMode === 'compact' ? 'compact' : 'grid'}
                compactMobile={uiDisplayConfig.adsMobileCols === 2}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                السابق
              </button>
              <span className="text-sm text-slate-600 px-3 tabular-nums">
                صفحة {page} من {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                التالي
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
