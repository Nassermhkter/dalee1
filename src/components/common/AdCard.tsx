import React from 'react';
import { MapPin, Eye, Star } from 'lucide-react';
import { Advertisement } from '../../types/daleel.ts';
import { AD_TYPE_LABELS, formatPrice } from '../../lib/format.ts';
import { Link } from '../../lib/router.tsx';
import { SafeImage } from './SafeImage.tsx';
import { CountdownBadge } from './CountdownBadge.tsx';

interface AdCardProps {
  ad: Advertisement;
  variant?: 'grid' | 'compact' | 'list';
  compactMobile?: boolean;
}

export function AdCard({ ad, variant = 'grid', compactMobile = false }: AdCardProps) {
  const formattedPrice = formatPrice(ad.price, ad.currency);
  const formattedOldPrice = formatPrice(ad.oldPrice, ad.currency);
  const typeLabel = AD_TYPE_LABELS[ad.advertisementType] || 'إعلان';

  if (variant === 'list') {
    return (
      <Link
        to={`/ad/${encodeURIComponent(ad.slug)}`}
        className="group flex flex-row bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
      >
        <div className="relative w-28 sm:w-48 shrink-0 bg-[#F1F5F9] overflow-hidden">
          <SafeImage
            src={ad.mainImage}
            alt={ad.title}
            fallbackLabel={ad.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {ad.isFeatured && (
            <div className="absolute top-2 right-2 flex items-center gap-1 bg-white/95 text-slate-900 border border-slate-200/90 px-2 py-0.5 rounded-md text-[11px] font-bold shadow-xs">
              <Star className="w-3 h-3 fill-slate-900 text-slate-900" />
              <span>مميز</span>
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0 p-3.5 sm:p-5">
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] sm:text-xs text-slate-500 mb-1.5">
            <span className="font-semibold text-slate-700">{typeLabel}</span>
            {ad.categoryName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[120px]">{ad.categoryName}</span>
              </>
            )}
            {ad.city && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {ad.city}
                </span>
              </>
            )}
          </div>

          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2 mb-1.5 group-hover:text-slate-700 transition-colors">
            {ad.title}
          </h3>

          {ad.description && (
            <p className="hidden sm:line-clamp-1 text-xs text-slate-500 mb-2">{ad.description}</p>
          )}

          <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            {formattedPrice ? (
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-sm sm:text-base font-extrabold text-slate-900">
                  {formattedPrice}
                </span>
                {formattedOldPrice && (
                  <span className="text-[11px] text-slate-400 line-through">
                    {formattedOldPrice}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-500">عرض التفاصيل</span>
            )}

            <div className="flex items-center gap-3 shrink-0">
              {ad.expiresAt && (
                <div className="hidden sm:block">
                  <CountdownBadge expiresAt={ad.expiresAt} variant="compact" />
                </div>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums">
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
      className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
    >
      {/* 4:3 Media Zone */}
      <div className="relative aspect-[4/3] w-full bg-[#F1F5F9] overflow-hidden">
        <SafeImage
          src={ad.mainImage}
          alt={ad.title}
          fallbackLabel={ad.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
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
      </div>

      {/* Content Zone */}
      <div className={`flex flex-col flex-1 ${isCompact ? 'p-3 sm:p-5' : 'p-4 sm:p-5'}`}>
        <div
          className={`flex items-center flex-wrap gap-1 text-slate-500 mb-1.5 ${
            isCompact ? 'text-[11px] sm:text-xs' : 'text-xs mb-2 gap-1.5'
          }`}
        >
          <span className="font-semibold text-slate-700">{typeLabel}</span>
          {ad.categoryName && (
            <>
              <span aria-hidden="true" className={isCompact ? 'hidden sm:inline' : ''}>
                ·
              </span>
              <span className={`truncate max-w-[120px] ${isCompact ? 'hidden sm:inline' : ''}`}>
                {ad.categoryName}
              </span>
            </>
          )}
          {ad.city && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 truncate max-w-[90px] sm:max-w-none">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                {ad.city}
              </span>
            </>
          )}
        </div>

        <h3
          className={`font-display font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-slate-700 transition-colors ${
            isCompact ? 'text-xs sm:text-base mb-1.5 sm:mb-2' : 'text-base mb-2'
          }`}
        >
          {ad.title}
        </h3>

        {ad.advertiserName && (
          <p
            className={`text-xs text-slate-500 truncate ${
              isCompact ? 'hidden sm:block mb-3' : 'mb-3'
            }`}
          >
            {ad.advertiserName}
          </p>
        )}

        <div
          className={`mt-auto border-t border-slate-100 ${
            isCompact ? 'pt-2 sm:pt-3 space-y-1.5 sm:space-y-2' : 'pt-3 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            {formattedPrice ? (
              <div className="flex items-baseline flex-wrap gap-1.5 tabular-nums min-w-0">
                <span
                  className={`font-extrabold text-slate-900 truncate ${
                    isCompact ? 'text-xs sm:text-base' : 'text-base'
                  }`}
                >
                  {formattedPrice}
                </span>
                {formattedOldPrice && (
                  <span className="text-[10px] sm:text-xs text-slate-400 line-through">
                    {formattedOldPrice}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">عرض التفاصيل</span>
            )}

            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-slate-400 tabular-nums shrink-0">
              <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              {ad.viewCount}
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
