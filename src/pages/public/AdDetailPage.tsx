import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageCircle,
  ExternalLink,
  MapPin,
  Calendar,
  Eye,
  Building2,
  ArrowRight,
  Star,
  Bot,
} from 'lucide-react';
import { Advertisement, AdvertisementImage, Offer } from '../../types/daleel.ts';
import {
  AD_TYPE_LABELS,
  buildWhatsappUrl,
  formatArabicDate,
  formatPrice,
  safeExternalHref,
} from '../../lib/format.ts';
import { Link, useRouter } from '../../lib/router.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useAssistant } from '../../context/AssistantContext.tsx';
import { apiFetchJson } from '../../lib/http.ts';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { CountdownBadge } from '../../components/common/CountdownBadge.tsx';
import { AdCard } from '../../components/common/AdCard.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

const CUSTOM_FIELD_LABELS: Record<string, string> = {
  jobTitle: 'المسمى الوظيفي',
  companyName: 'اسم الشركة / الجهة',
  workLocation: 'مكان العمل',
  salary: 'الراتب',
  employmentType: 'نوع الدوام',
  qualifications: 'المؤهلات المطلوبة',
  experience: 'الخبرات',
  applyMethod: 'طريقة التقديم',
  applyLink: 'رابط التقديم',
  productCondition: 'حالة المنتج',
  storeName: 'اسم المتجر',
  productLink: 'رابط المنتج',
  businessType: 'نوع النشاط',
  address: 'العنوان',
  socialLinksText: 'روابط التواصل الاجتماعي',
  propertyType: 'نوع العقار',
  dealType: 'نوع العملية',
  areaSqm: 'المساحة (م²)',
  rooms: 'عدد الغرف',
  bathrooms: 'عدد الحمامات',
  providerName: 'اسم مقدم الخدمة',
  serviceScope: 'نطاق الخدمة',
  extraNotes: 'معلومات إضافية',
};

export function AdDetailPage({ slug }: { slug: string }) {
  const { search } = useRouter();
  const { getFreshToken } = useAuth();
  const { aiAssistant } = usePlatform();
  const { openAssistant } = useAssistant();
  const isPreview = new URLSearchParams(search).get('preview') === '1';

  const [ad, setAd] = useState<Advertisement | null>(null);
  const [images, setImages] = useState<AdvertisementImage[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [similarAds, setSimilarAds] = useState<Advertisement[]>([]);
  const [activeImg, setActiveImg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      try {
        const headers: Record<string, string> = {};
        if (isPreview) {
          const token = await getFreshToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
        const url = `/api/public/ads/${encodeURIComponent(slug)}${isPreview ? '?preview=1' : ''}`;
        const json = await apiFetchJson<any>(
          url,
          { headers },
          'الإعلان غير موجود أو انتهت صلاحيته'
        );
        if (!active) return;

        setAd(json.ad);
        setImages(json.images || []);
        setOffers(json.offers || []);
        setSimilarAds(json.similarAds || []);

        const allImgs: string[] = [];
        if (json.ad?.mainImage) allImgs.push(json.ad.mainImage);
        for (const im of json.images || []) {
          if (im.imageUrl && !allImgs.includes(im.imageUrl)) allImgs.push(im.imageUrl);
        }
        setActiveImg(allImgs[0] || null);
        setError(null);
      } catch (err: any) {
        if (active) setError(err?.message || 'تعذر تحميل تفاصيل الإعلان');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug, isPreview, getFreshToken]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !ad) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <SeoHead title="الإعلان غير متاح" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {error || 'الإعلان غير موجود'}
        </h1>
        <p className="text-sm text-slate-600">
          قد يكون هذا الإعلان قد انتهت مدته أو تم إيقافه من قبل إدارة المنصة.
        </p>
        <Link
          to="/ads"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى الإعلانات</span>
        </Link>
      </div>
    );
  }

  const allPhotos: string[] = [];
  if (ad.mainImage) allPhotos.push(ad.mainImage);
  for (const im of images) {
    if (im.imageUrl && !allPhotos.includes(im.imageUrl)) allPhotos.push(im.imageUrl);
  }

  const priceStr = formatPrice(ad.price, ad.currency);
  const oldPriceStr = formatPrice(ad.oldPrice, ad.currency);
  const whatsappUrl = buildWhatsappUrl(
    ad.whatsapp,
    `مرحباً، أستفسر بخصوص إعلانكم على منصة دليل: ${ad.title}`
  );
  const externalHref = safeExternalHref(ad.externalUrl || ad.customFields?.applyLink || ad.customFields?.productLink);

  const visibleCustomEntries = Object.entries(ad.customFields || {}).filter(([key, val]) => {
    if (key === 'coverImage' || key === 'applyLink' || key === 'productLink') return false;
    return val !== null && val !== undefined && String(val).trim() !== '';
  });

  let schemaJson: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: ad.title,
    description: ad.description,
    url: window.location.href,
  };
  if (ad.advertisementType === 'job') {
    schemaJson = {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: ad.customFields?.jobTitle || ad.title,
      description: ad.description,
      datePosted: ad.startAt,
      validThrough: ad.expiresAt || undefined,
      hiringOrganization: ad.customFields?.companyName || ad.advertiserName
        ? { '@type': 'Organization', name: ad.customFields?.companyName || ad.advertiserName }
        : undefined,
    };
  } else if (ad.advertisementType === 'product') {
    schemaJson = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: ad.title,
      description: ad.description,
      image: ad.mainImage || undefined,
      offers: ad.price
        ? {
            '@type': 'Offer',
            price: ad.price,
            priceCurrency: 'SAR',
            availability: 'https://schema.org/InStock',
          }
        : undefined,
    };
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      <SeoHead
        title={ad.title}
        description={ad.description.slice(0, 155)}
        image={ad.mainImage}
        schemaJson={schemaJson}
      />

      {isPreview && (
        <div className="rounded-xl bg-[#F1F5F9] border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900 text-center">
          وضع المعاينة الإدارية — هذا الإعلان قد لا يكون منشوراً للزوار بعد.
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-slate-900">
          الرئيسية
        </Link>
        <span>/</span>
        <Link to="/ads" className="hover:text-slate-900">
          الإعلانات
        </Link>
        {ad.categoryName && ad.categorySlug && (
          <>
            <span>/</span>
            <Link
              to={`/category/${encodeURIComponent(ad.categorySlug)}`}
              className="hover:text-slate-900"
            >
              {ad.categoryName}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-slate-900 font-semibold truncate max-w-xs">{ad.title}</span>
      </nav>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Content Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Gallery */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="aspect-[16/10] bg-[#F1F5F9] relative">
              <SafeImage
                src={activeImg}
                alt={ad.title}
                fallbackLabel={ad.title}
                className="w-full h-full object-cover"
              />
              {ad.isFeatured && (
                <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-white/95 text-slate-900 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs">
                  <Star className="w-3.5 h-3.5 fill-slate-900 text-slate-900" />
                  <span>إعلان مميز</span>
                </div>
              )}
            </div>

            {allPhotos.length > 1 && (
              <div className="p-3 border-t border-slate-100 flex items-center gap-2.5 overflow-x-auto">
                {allPhotos.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImg(imgUrl)}
                    className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      activeImg === imgUrl
                        ? 'border-slate-900 opacity-100'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${ad.title} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title & Description */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
              <span className="font-bold text-slate-700">
                {AD_TYPE_LABELS[ad.advertisementType] || 'إعلان'}
              </span>
              {ad.categoryName && (
                <>
                  <span>·</span>
                  <span>{ad.categoryName}</span>
                </>
              )}
              {(ad.city || ad.location) && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {[ad.city, ad.location].filter(Boolean).join(' - ')}
                  </span>
                </>
              )}
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                {ad.viewCount} مشاهدة
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
              {ad.title}
            </h1>

            <div className="pt-2 border-t border-slate-100">
              <h2 className="font-display text-base font-bold text-slate-900 mb-2.5">
                التفاصيل والوصف
              </h2>
              <p className="text-slate-700 leading-8 whitespace-pre-line text-sm sm:text-base">
                {ad.description}
              </p>
            </div>

            {visibleCustomEntries.length > 0 && (
              <div className="pt-5 border-t border-slate-100">
                <h2 className="font-display text-base font-bold text-slate-900 mb-4">
                  مواصفات ومعلومات إضافية
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                  {visibleCustomEntries.map(([key, value]) => (
                    <div key={key} className="border-b border-slate-100 pb-3">
                      <dt className="text-xs text-slate-500 mb-1">
                        {CUSTOM_FIELD_LABELS[key] || key}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 whitespace-pre-line">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {offers.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                العروض المرتبطة بهذا الإعلان
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {offers.map((offer) => (
                  <div key={offer.id} className="border border-slate-200 rounded-xl p-4 space-y-2 bg-[#F8FAFC]">
                    <div className="font-bold text-slate-900 text-sm">{offer.title}</div>
                    {offer.description && (
                      <p className="text-xs text-slate-600">{offer.description}</p>
                    )}
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="font-extrabold text-slate-900">
                        {formatPrice(offer.newPrice, offer.currency)}
                      </span>
                      {offer.oldPrice && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatPrice(offer.oldPrice, offer.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Left Sticky Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            {priceStr && (
              <div className="pb-4 border-b border-slate-100">
                <div className="text-xs text-slate-500 mb-1">السعر / القيمة</div>
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {priceStr}
                  </span>
                  {oldPriceStr && (
                    <span className="text-sm text-slate-400 line-through">{oldPriceStr}</span>
                  )}
                </div>
              </div>
            )}

            {ad.expiresAt && <CountdownBadge expiresAt={ad.expiresAt} variant="detailed" />}

            {ad.advertiserName && (
              <div className="flex items-center gap-3 pt-1">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">الجهة المعلنة</div>
                  <div className="text-sm font-bold text-slate-900">{ad.advertiserName}</div>
                </div>
              </div>
            )}

            {/* Contact Action Buttons */}
            <div className="space-y-2.5 pt-2">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تواصل عبر واتساب</span>
                </a>
              )}

              {ad.contactPhone && (
                <a
                  href={`tel:${ad.contactPhone}`}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F1F5F9] border border-slate-200 hover:bg-slate-200/70 text-slate-900 font-bold text-sm transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>اتصال هاتفي ({ad.contactPhone})</span>
                </a>
              )}

              {aiAssistant.enabled && (
                <button
                  type="button"
                  onClick={() =>
                    openAssistant(
                      `لخّص لي كافة تفاصيل ومعلومات "${ad.title}" المتوفرة في المنصة`,
                      { adSlug: ad.slug }
                    )
                  }
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-slate-200 hover:bg-[#F8FAFC] text-slate-800 font-bold text-xs sm:text-sm transition-colors"
                >
                  <Bot className="w-4 h-4 text-slate-700" />
                  <span>اسأل {aiAssistant.name} عن هذا الإعلان</span>
                </button>
              )}

              {externalHref && (
                <a
                  href={externalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-bold text-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>زيارة الرابط الخارجي</span>
                </a>
              )}
            </div>

            {/* Publish & Expiry Dates */}
            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
              {ad.startAt && (
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    تاريخ النشر
                  </span>
                  <span className="font-medium text-slate-700">
                    {formatArabicDate(ad.startAt)}
                  </span>
                </div>
              )}
              {ad.expiresAt && (
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    تاريخ الانتهاء
                  </span>
                  <span className="font-medium text-slate-700">
                    {formatArabicDate(ad.expiresAt)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Similar Ads */}
      {similarAds.length > 0 && (
        <section className="pt-6 border-t border-slate-200">
          <h2 className="font-display text-2xl font-bold text-slate-900 mb-6">إعلانات مشابهة</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {similarAds.map((item) => (
              <AdCard key={item.id} ad={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
