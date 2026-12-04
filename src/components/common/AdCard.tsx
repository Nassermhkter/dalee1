import React from 'react';
import {
  MapPin,
  Eye,
  Star,
  Calendar,
  ArrowUpLeft,
  Briefcase,
  Building2,
  Store,
  ShoppingBag,
  Wrench,
  Megaphone,
} from 'lucide-react';
import { AdType, Advertisement } from '../../types/daleel.ts';
import { AD_TYPE_LABELS, formatArabicDate, formatPrice } from '../../lib/format.ts';
import { Link } from '../../lib/router.tsx';
import { SafeImage } from './SafeImage.tsx';
import { CountdownBadge } from './CountdownBadge.tsx';

interface AdCardProps {
  ad: Advertisement;
  variant?: 'grid' | 'compact' | 'list';
  compactMobile?: boolean;
}

const AD_TYPE_ICONS: Record<AdType, React.ComponentType<{ className?: string }>> = {
  job: Briefcase,
  real_estate: Building2,
  store: Store,
  product: ShoppingBag,
  service: Wrench,
  general: Megaphone,
};

function getDisplayValue(ad: Advertisement): {
  primaryValue: string | null;
  oldValue: string | null;
  discountPct: number;
} {
  const formattedPrice = formatPrice(ad.price, ad.currency);
  const formattedOldPrice = formatPrice(ad.oldPrice, ad.currency);

  const pNum = ad.price != null ? Number(ad.price) : NaN;
  const oNum = ad.oldPrice != null ? Number(ad.oldPrice) : NaN;
  const discountPct =
    !Number.isNaN(pNum) && !Number.isNaN(oNum) && oNum > 0 && oNum > pNum
      ? Math.round(((oNum - pNum) / oNum) * 100)
      : 0;

  if (formattedPrice) {
    return { primaryValue: formattedPrice, oldValue: formattedOldPrice, discountPct };
  }

  if (ad.advertisementType === 'job' && ad.customFields?.salary) {
    return {
      primaryValue: String(ad.customFields.salary),
      oldValue: null,
      discountPct: 0,
    };
  }

  return { primaryValue: null, oldValue: null, discountPct: 0 };
}

function getTypeSubtitle(ad: Advertisement): string | null {
  const cf = ad.customFields || {};
  if (ad.advertisementType === 'job') {
    return [cf.employmentType, cf.companyName].filter(Boolean).join(' · ') || null;
  }
  if (ad.advertisementType === 'real_estate') {
    const parts = [cf.dealType, cf.propertyType, cf.areaSqm ? `${cf.areaSqm} م²` : null].filter(Boolean);
    return parts.join(' · ') || null;
  }
  if (ad.advertisementType === 'store') {
    return cf.businessType ? String(cf.businessType) : null;
  }
  if (ad.advertisementType === 'product' && cf.productCondition) {
    return String(cf.productCondition);
  }
  return null;
}

export function AdCard({ ad, variant = 'grid', compactMobile = false }: AdCardProps) {
  const { primaryValue, oldValue, discountPct } = getDisplayValue(ad);
  const typeLabel = AD_TYPE_LABELS[ad.advertisementType] || 'إعلان';
  const typeSubtitle = getTypeSubtitle(ad);
  const locationText = [ad.city, ad.location].filter(Boolean).join(' - ');
  const publishedDate = formatArabicDate(ad.startAt || ad.createdAt);
  const TypeIcon = AD_TYPE_ICONS[ad.advertisementType] || Megaphone;

  const renderMediaFallback = (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F1F5F9] text-slate-500 p-3 text-center">
      <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-2 shadow-2xs">
        <TypeIcon className="w-5 h-5 text-slate-700" />
      </div>
      <span className="text-[11px] font-bold text-slate-600 line-clamp-1">{typeLabel}</span>
    </div>
  );

  if (variant === 'list') {
    return (
      <Link
        to={`/ad/${encodeURIComponent(ad.slug)}`}
        className="group flex flex-row bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
      >
        <div className="relative w-28 sm:w-52 shrink-0 bg-[#F1F5F9] overflow-hidden">
          {ad.mainImage ? (
            <SafeImage
              src={ad.mainImage}
              alt={ad.title}
              fallbackLabel={ad.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            renderMediaFallback
          )}
          {ad.isFeatured && (
            <div className="absolute top-2 right-2 flex items-center gap-1 bg-white/95 text-slate-900 border border-slate-200/90 px-2 py-0.5 rounded-md text-[11px] font-bold shadow-xs">
              <Star className="w-3 h-3 fill-slate-900 text-slate-900" />
              <span>مميز</span>
            </div>
          )}
          {discountPct > 0 && (
            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-extrabold tabular-nums">
              -{discountPct}%
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0 p-3.5 sm:p-5">
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] sm:text-xs text-slate-500 mb-1.5">
            <span className="font-bold text-slate-800">{typeLabel}</span>
            {ad.categoryName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[140px]">{ad.categoryName}</span>
              </>
            )}
            {locationText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 truncate max-w-[180px]">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  {locationText}
                </span>
              </>
            )}
          </div>

          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2 mb-1 group-hover:text-slate-700 transition-colors">
            {ad.title}
          </h3>

          {(typeSubtitle || ad.description) && (
            <p className="hidden sm:line-clamp-1 text-xs text-slate-500 mb-2">
              {typeSubtitle || ad.description}
            </p>
          )}

          <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            {primaryValue ? (
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-sm sm:text-base font-extrabold text-slate-900">
                  {primaryValue}
                </span>
                {oldValue && (
                  <span className="text-[11px] text-slate-400 line-through">{oldValue}</span>
                )}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                <span>التفاصيل</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </span>
            )}

            <div className="flex items-center gap-3 shrink-0 text-xs text-slate-400">
              {publishedDate && (
                <span className="hidden sm:inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {publishedDate}
                </span>
              )}
              {ad.expiresAt && (
                <div className="hidden md:block">
                  <CountdownBadge expiresAt={ad.expiresAt} variant="compact" />
                </div>
              )}
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Eye className="w-3.5 h-3.5" />
                {ad.viewCount}
              </span>
            </div>
          </div>
        </div>
      </Link>
    );
  }

  const isCompact = variant === 'compact' || compactMobile;

  return (
    <Link
      to={`/ad/${encodeURIComponent(ad.slug)}`}
      className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 h-full"
    >
      {/* 4:3 Media Zone */}
      <div className="relative aspect-[4/3] w-full bg-[#F1F5F9] overflow-hidden">
        {ad.mainImage ? (
          <SafeImage
            src={ad.mainImage}
            alt={ad.title}
            fallbackLabel={ad.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          renderMediaFallback
        )}

        {ad.isFeatured && (
          <div
            className={`absolute flex items-center gap-1 bg-white/95 text-slate-900 border border-slate-200/90 rounded-lg font-bold shadow-xs ${
              isCompact
                ? 'top-2 right-2 px-2 py-0.5 text-[10px] sm:text-xs sm:top-3 sm:right-3 sm:px-2.5 sm:py-1'
                : 'top-3 right-3 px-2.5 py-1 text-xs'
            }`}
          >
            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-slate-900 text-slate-900" />
            <span>مميز</span>
          </div>
        )}

        {discountPct > 0 && (
          <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] sm:text-xs font-extrabold tabular-nums shadow-xs">
            خصم {discountPct}%
          </div>
        )}
      </div>

      {/* Content Zone */}
      <div className={`flex flex-col flex-1 ${isCompact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'}`}>
        {/* Category + Ad Type */}
        <div
          className={`flex items-center flex-wrap gap-1 text-slate-500 mb-1.5 ${
            isCompact ? 'text-[10px] sm:text-xs' : 'text-xs mb-2 gap-1.5'
          }`}
        >
          <span className="font-bold text-slate-800">{typeLabel}</span>
          {ad.categoryName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[115px]">{ad.categoryName}</span>
            </>
          )}
        </div>

        {/* Title */}
        <h3
          className={`font-display font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-slate-700 transition-colors ${
            isCompact ? 'text-xs sm:text-base mb-1.5' : 'text-base mb-1.5'
          }`}
        >
          {ad.title}
        </h3>

        {/* City & Location + Subtitle */}
        <div className={`space-y-1 ${isCompact ? 'mb-2' : 'mb-3'}`}>
          {locationText && (
            <div
              className={`flex items-center gap-1 text-slate-500 truncate ${
                isCompact ? 'text-[10px] sm:text-xs' : 'text-xs'
              }`}
            >
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{locationText}</span>
            </div>
          )}
          {typeSubtitle && (
            <p
              className={`text-[11px] text-slate-500 truncate ${
                isCompact ? 'hidden sm:block' : 'block'
              }`}
            >
              {typeSubtitle}
            </p>
          )}
        </div>

        {/* Bottom Price / Date / Views / Details */}
        <div
          className={`mt-auto border-t border-slate-100 ${
            isCompact ? 'pt-2 sm:pt-3 space-y-1.5' : 'pt-3 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            {primaryValue ? (
              <div className="flex items-baseline flex-wrap gap-1.5 tabular-nums min-w-0">
                <span
                  className={`font-extrabold text-slate-900 truncate ${
                    isCompact ? 'text-xs sm:text-base' : 'text-base'
                  }`}
                >
                  {primaryValue}
                </span>
                {oldValue && (
                  <span className="text-[10px] sm:text-xs text-slate-400 line-through">
                    {oldValue}
                  </span>
                )}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-slate-700">
                <span>التفاصيل</span>
                <ArrowUpLeft className="w-3 h-3" />
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-slate-400 tabular-nums shrink-0">
              <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              {ad.viewCount}
            </span>
          </div>

          <div
            className={`flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-400 ${
              isCompact ? 'hidden sm:flex' : 'flex'
            }`}
          >
            {publishedDate ? (
              <span className="inline-flex items-center gap-1 truncate">
                <Calendar className="w-3 h-3 shrink-0" />
                {publishedDate}
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-0.5 font-bold text-slate-700 group-hover:text-slate-900 shrink-0">
              <span>التفاصيل</span>
              <ArrowUpLeft className="w-3 h-3" />
            </span>
          </div>

          {ad.expiresAt && (
            <div className={isCompact ? 'hidden sm:block' : ''}>
              <CountdownBadge expiresAt={ad.expiresAt} variant="compact" />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
