import React from 'react';
import { ArrowUpLeft } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { safeExternalHref } from '../../lib/format.ts';
import { Banner, BannerPlacement } from '../../types/daleel.ts';
import { SafeImage } from './SafeImage.tsx';

function isVideoMedia(b: Banner): boolean {
  if (b.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(b.imageUrl || '');
}

export function BannerStrip({ placement }: { placement: BannerPlacement }) {
  const { banners } = usePlatform();
  const matching = banners.filter((b) => b.placement === placement);
  if (matching.length === 0) return null;

  if (placement === 'site_top') {
    const topBanner = matching[0];
    const href = safeExternalHref(topBanner.targetUrl);
    return (
      <div
        className={`bg-[#F1F5F9] border-b border-slate-200 text-slate-800 text-xs py-2 px-4 ${
          topBanner.deviceTarget === 'desktop'
            ? 'hidden md:block'
            : topBanner.deviceTarget === 'mobile'
            ? 'block md:hidden'
            : 'block'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-3 text-center">
          <span className="font-medium truncate">{topBanner.title}</span>
          {href && (
            href.startsWith('http') ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 text-slate-900 hover:text-slate-700 font-bold whitespace-nowrap shrink-0"
              >
                التفاصيل
              </a>
            ) : (
              <Link
                to={href}
                className="underline underline-offset-4 text-slate-900 hover:text-slate-700 font-bold whitespace-nowrap shrink-0"
              >
                التفاصيل
              </Link>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {matching.map((banner) => {
        const href = safeExternalHref(banner.targetUrl);
        const videoMode = isVideoMedia(banner);
        const visibilityClass =
          banner.deviceTarget === 'desktop'
            ? 'hidden md:block'
            : banner.deviceTarget === 'mobile'
            ? 'block md:hidden'
            : 'block';

        const card = (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#F1F5F9] group">
            <div className="aspect-[21/8] sm:aspect-[21/6] w-full overflow-hidden">
              {videoMode ? (
                <video
                  src={banner.imageUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={banner.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <SafeImage
                  src={banner.imageUrl}
                  alt={banner.title}
                  fallbackLabel={banner.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              )}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/25 to-transparent flex items-end p-5 sm:p-8 pointer-events-none">
              <div className="max-w-2xl text-white">
                <h3 className="text-lg sm:text-2xl font-bold leading-snug mb-1 text-balance">
                  {banner.title}
                </h3>
                {banner.description && (
                  <p className="text-xs sm:text-sm text-slate-100 line-clamp-2 mb-3">
                    {banner.description}
                  </p>
                )}
                {href && (
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-slate-900/70 backdrop-blur-xs px-3 py-1 rounded-lg border border-white/20">
                    <span>استعرض المزيد</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </span>
                )}
              </div>
            </div>
          </div>
        );

        return (
          <div key={banner.id} className={visibilityClass}>
            {href ? (
              href.startsWith('http') ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="block">
                  {card}
                </a>
              ) : (
                <Link to={href} className="block">
                  {card}
                </Link>
              )
            ) : (
              card
            )}
          </div>
        );
      })}
    </div>
  );
}
