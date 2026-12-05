import React, { useEffect, useMemo, useState } from 'react';
import { Tag, ArrowUpLeft, PhoneCall, Store, MapPin, Phone, Clock } from 'lucide-react';
import { Offer } from '../../types/daleel.ts';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { buildWhatsappUrl, computeCountdown, formatPrice } from '../../lib/format.ts';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { CountdownBadge } from '../../components/common/CountdownBadge.tsx';
import { BannerStrip } from '../../components/common/BannerStrip.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { apiFetchJson } from '../../lib/http.ts';

export function OffersPage() {
  const { settings, getServerNowMs } = usePlatform();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'discount' | 'price_asc'>('newest');
  const [nowMs, setNowMs] = useState(() => getServerNowMs());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(getServerNowMs());
    }, 5000);
    return () => clearInterval(timer);
  }, [getServerNowMs]);

  useEffect(() => {
    let active = true;
    let lastLoadedAt = 0;

    const fetchOffers = async (initial = false) => {
      if (initial) setLoading(true);
      try {
        lastLoadedAt = Date.now();
        const json = await apiFetchJson<any>(
          '/api/public/offers',
          { cache: 'no-store' },
          'تعذر تحميل العروض'
        );
        if (active) {
          setOffers(Array.isArray(json.items) ? json.items : []);
          setError(null);
        }
      } catch (err: any) {
        if (active && initial) setError(err?.message || 'حدث خطأ أثناء تحميل العروض');
      } finally {
        if (active && initial) setLoading(false);
      }
    };

    fetchOffers(true);

    const maybeRefresh = () => {
      if (Date.now() - lastLoadedAt > 8_000) fetchOffers(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') maybeRefresh();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'daleel_sync_ts') fetchOffers(false);
    };
    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('daleel_sync');
        channel.onmessage = () => fetchOffers(false);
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

  const activeOffers = useMemo(() => {
    return offers.filter((offer) => {
      if (!offer.expiresAt) return true;
      const parts = computeCountdown(offer.expiresAt, nowMs);
      return !parts?.expired;
    });
  }, [offers, nowMs]);

  const sortedOffers = useMemo(() => {
    const list = [...activeOffers];
    if (sortBy === 'discount') {
      return list.sort((a, b) => {
        const discA =
          a.oldPrice && Number(a.oldPrice) > Number(a.newPrice)
            ? (Number(a.oldPrice) - Number(a.newPrice)) / Number(a.oldPrice)
            : 0;
        const discB =
          b.oldPrice && Number(b.oldPrice) > Number(b.newPrice)
            ? (Number(b.oldPrice) - Number(b.newPrice)) / Number(b.oldPrice)
            : 0;
        return discB - discA;
      });
    }
    if (sortBy === 'price_asc') {
      return list.sort((a, b) => Number(a.newPrice) - Number(b.newPrice));
    }
    return list;
  }, [activeOffers, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <SeoHead
        title="العروض والخصومات"
        description="تصفح أحدث العروض والخصومات الحصرية في منصة دليل من المتاجر والخدمات المعتمدة."
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
            <Tag className="w-4 h-4" />
            <span>عروض حصرية ومحدثة تلقائياً</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            العروض والخصومات
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            استكشف أقوى التخفيضات والصفقات اليومية من المتاجر ومقدمي الخدمات المعتمدين مع متابعة صلاحية العرض لحظياً.
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span className="text-xs sm:text-sm text-slate-500 tabular-nums">
            العروض النشطة: <strong className="text-slate-900">{sortedOffers.length}</strong>
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="ترتيب العروض"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium focus:border-slate-900 focus:outline-none"
          >
            <option value="newest">الأحدث إضافة</option>
            <option value="discount">الأعلى نسبة خصم</option>
            <option value="price_asc">الأقل سعراً</option>
          </select>
        </div>
      </div>

      {/* Touch-Swipeable Roll-Up Banner Carousel (Images & Video with Sound Control) */}
      <BannerStrip placement="offers_page" />

      {/* Offers Grid */}
      {error ? (
        <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-700 text-sm">
          {error}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : sortedOffers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 sm:p-14 text-center space-y-3">
          <Tag className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            لا توجد عروض نشطة حالياً
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            تُضاف العروض والخصومات الجديدة هنا تلقائياً فور نشرها من الإدارة، وتُزال العروض المنتهية تلقائياً لضمان دقة الصلاحية.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/ads"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
            >
              <span>تصفح جميع الإعلانات</span>
              <ArrowUpLeft className="w-4 h-4" />
            </Link>
            <Link
              to="/advertise"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-900 text-sm font-bold"
            >
              <span>أعلن عن عرضك الآن</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {sortedOffers.map((offer) => {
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
            const waHref = buildWhatsappUrl(
              offer.whatsapp || settings.contact_whatsapp,
              `مرحباً، أرغب بالاستفسار عن العرض: ${offer.title}`
            );

            return (
              <div
                key={offer.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[16/9] bg-[#F1F5F9] overflow-hidden">
                  <SafeImage
                    src={offer.imageUrl}
                    alt={offer.title}
                    fallbackLabel={offer.title}
                    className="w-full h-full object-cover"
                  />
                  {discountPct > 0 && (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-extrabold tabular-nums shadow-sm">
                      خصم {discountPct}%
                    </span>
                  )}
                  {offer.expiresAt && (
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 border border-slate-200/80 text-[10px] font-bold text-emerald-700 shadow-xs">
                      <Clock className="w-3 h-3" />
                      <span>ساري</span>
                    </span>
                  )}
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col">
                  {(provider || offer.city) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500 mb-2">
                      {provider && (
                        <span className="inline-flex items-center gap-1 text-slate-700 font-bold truncate max-w-[65%]">
                          <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{provider}</span>
                        </span>
                      )}
                      {offer.city && (
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{offer.city}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 mb-1.5 line-clamp-2">
                    {offer.title}
                  </h2>
                  {offer.description && (
                    <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mb-3">
                      {offer.description}
                    </p>
                  )}

                  <div className="mt-auto pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-baseline flex-wrap gap-2 tabular-nums">
                      {newP && (
                        <span className="text-lg sm:text-xl font-extrabold text-slate-900">
                          {newP}
                        </span>
                      )}
                      {oldP && (
                        <span className="text-xs text-slate-400 line-through">{oldP}</span>
                      )}
                    </div>

                    {offer.expiresAt ? (
                      <CountdownBadge expiresAt={offer.expiresAt} variant="compact" />
                    ) : (
                      <div className="text-[11px] font-medium text-emerald-700">
                        عرض مستمر حالياً
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      {offer.adSlug ? (
                        <Link
                          to={`/ad/${encodeURIComponent(offer.adSlug)}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                        >
                          <span>عرض التفاصيل</span>
                          <ArrowUpLeft className="w-3.5 h-3.5" />
                        </Link>
                      ) : waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>اطلب العرض عبر واتساب</span>
                        </a>
                      ) : null}

                      {offer.contactPhone && (
                        <a
                          href={`tel:${offer.contactPhone}`}
                          title="اتصال مباشر"
                          aria-label={`اتصال بـ ${offer.title}`}
                          className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 transition-colors shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
