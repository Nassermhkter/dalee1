import React, { useRef, useState } from 'react';
import { ArrowUpLeft, ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { safeExternalHref } from '../../lib/format.ts';
import { Banner, BannerPlacement } from '../../types/daleel.ts';
import { SafeImage } from './SafeImage.tsx';

function isVideoMedia(b: Banner): boolean {
  if (b.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(b.imageUrl || '');
}

function getBannerDimensions(b: Banner): {
  frameClass: string;
  customStyle?: React.CSSProperties;
} {
  const size = b.bannerSize || 'default';
  switch (size) {
    case 'compact':
      return { frameClass: 'h-[120px] sm:h-[160px] lg:h-[190px] w-full' };
    case 'medium':
      return { frameClass: 'h-[200px] sm:h-[260px] lg:h-[320px] w-full' };
    case 'large':
      return { frameClass: 'h-[250px] sm:h-[370px] lg:h-[450px] w-full' };
    case 'square':
      return { frameClass: 'aspect-square max-h-[380px] sm:max-h-[420px] w-full mx-auto' };
    case 'portrait':
      return { frameClass: 'aspect-[3/4] max-h-[460px] sm:max-h-[540px] w-full mx-auto' };
    case 'custom': {
      const mobileH = b.customHeightMobile && b.customHeightMobile >= 60 ? `${b.customHeightMobile}px` : '220px';
      const desktopH = b.customHeight && b.customHeight >= 60 ? `${b.customHeight}px` : '340px';
      const customW = b.customWidth?.trim() || '100%';
      return {
        frameClass:
          'w-[var(--banner-w,100%)] max-w-full h-[var(--banner-h-m,220px)] md:h-[var(--banner-h-d,340px)] mx-auto',
        customStyle: {
          '--banner-w': customW,
          '--banner-h-m': mobileH,
          '--banner-h-d': desktopH,
        } as React.CSSProperties,
      };
    }
    case 'default':
    default:
      return { frameClass: 'aspect-[16/8] sm:aspect-[21/6] w-full' };
  }
}

export function BannerStrip({ placement }: { placement: BannerPlacement }) {
  const { banners } = usePlatform();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});
  const [mutedMap, setMutedMap] = useState<Record<number, boolean>>({});
  const [activeSlide, setActiveSlide] = useState(0);

  const matching = banners.filter((b) => b.placement === placement);
  if (matching.length === 0) return null;

  if (placement === 'site_top') {
    const topBanner = matching[0];
    const href = safeExternalHref(topBanner.targetUrl);
    const labelText = topBanner.title?.trim() || topBanner.description?.trim() || '';
    if (!labelText && !href) return null;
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
          {labelText && <span className="font-medium truncate">{labelText}</span>}
          {href &&
            (href.startsWith('http') ? (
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
            ))}
        </div>
      </div>
    );
  }

  const toggleBannerSound = (e: React.MouseEvent, bannerId: number) => {
    e.preventDefault();
    e.stopPropagation();
    setMutedMap((prev) => {
      const currentMuted = prev[bannerId] ?? true;
      const nextMuted = !currentMuted;
      const vid = videoRefs.current[bannerId];
      if (vid) {
        vid.muted = nextMuted;
        if (!nextMuted) {
          vid.play().catch(() => {});
        }
      }
      return { ...prev, [bannerId]: nextMuted };
    });
  };

  const hasPortraitOrSquare = matching.some(
    (b) => b.bannerSize === 'portrait' || b.bannerSize === 'square'
  );
  const isRollCarousel = matching.length > 1 || placement === 'offers_page';

  const scrollBySlide = (direction: 'next' | 'prev') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = el.clientWidth * 0.85;
    // In RTL, scrollLeft moves negatively towards left (next items in visual roll)
    const delta = direction === 'next' ? -step : step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || matching.length <= 1) return;
    const width = el.clientWidth || 1;
    const rawIdx = Math.round(Math.abs(el.scrollLeft) / width);
    setActiveSlide(Math.min(Math.max(rawIdx, 0), matching.length - 1));
  };

  const renderBannerCard = (banner: Banner) => {
    const href = safeExternalHref(banner.targetUrl);
    const videoMode = isVideoMedia(banner);
    const isMuted = mutedMap[banner.id] ?? true;
    const allowSound = banner.allowSound !== false;
    const hasTitle = Boolean(banner.title && banner.title.trim());
    const hasDesc = Boolean(banner.description && banner.description.trim());
    const hasText = hasTitle || hasDesc;
    const { frameClass, customStyle } = getBannerDimensions(banner);

    const card = (
      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-[#F1F5F9] group ${frameClass}`}
        style={customStyle}
      >
        {videoMode ? (
          <video
            ref={(node) => {
              videoRefs.current[banner.id] = node;
            }}
            src={banner.imageUrl}
            autoPlay
            muted={isMuted}
            loop
            playsInline
            preload="metadata"
            aria-label={banner.title || 'فيديو بنر إعلاني'}
            className="w-full h-full object-cover"
          />
        ) : (
          <SafeImage
            src={banner.imageUrl}
            alt={banner.title || 'بنر إعلاني'}
            fallbackLabel={banner.title || 'بنر'}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        )}

        {/* Sound toggle icon right on top of video */}
        {videoMode && allowSound && (
          <button
            type="button"
            onClick={(e) => toggleBannerSound(e, banner.id)}
            aria-label={isMuted ? 'تشغيل صوت الفيديو' : 'كتم صوت الفيديو'}
            title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-black/70 hover:bg-black/85 text-white border border-white/25 backdrop-blur-sm text-xs font-bold shadow-md transition-colors min-h-[38px]"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isMuted ? 'صوت' : 'كتم'}</span>
          </button>
        )}

        {/* Text overlay only if admin provided text (allows clean text-free graphic/video banners) */}
        {hasText && (
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/20 to-transparent flex items-end p-4 sm:p-8 pointer-events-none">
            <div className="max-w-2xl text-white">
              {hasTitle && (
                <h3 className="text-base sm:text-2xl font-bold leading-snug mb-1 text-balance">
                  {banner.title}
                </h3>
              )}
              {hasDesc && (
                <p className="text-xs sm:text-sm text-slate-100 line-clamp-2 mb-2.5">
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
        )}
      </div>
    );

    if (href) {
      return href.startsWith('http') ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="block w-full">
          {card}
        </a>
      ) : (
        <Link to={href} className="block w-full">
          {card}
        </Link>
      );
    }
    return card;
  };

  if (!isRollCarousel) {
    const single = matching[0];
    const visibilityClass =
      single.deviceTarget === 'desktop'
        ? 'hidden md:block'
        : single.deviceTarget === 'mobile'
        ? 'block md:hidden'
        : 'block';
    return <div className={visibilityClass}>{renderBannerCard(single)}</div>;
  }

  return (
    <div className="relative group/roll">
      {/* Touch-Swipe Horizontal Roll Track */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex items-stretch gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory touch-pan-x scroll-smooth pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {matching.map((banner) => {
          const visibilityClass =
            banner.deviceTarget === 'desktop'
              ? 'hidden md:block'
              : banner.deviceTarget === 'mobile'
              ? 'block md:hidden'
              : 'block';
          const slideWidthClass = hasPortraitOrSquare
            ? 'w-[82%] sm:w-[48%] lg:w-[32%]'
            : 'w-full';

          return (
            <div
              key={banner.id}
              className={`shrink-0 snap-center ${slideWidthClass} ${visibilityClass}`}
            >
              {renderBannerCard(banner)}
            </div>
          );
        })}
      </div>

      {/* Desktop prev/next roll arrows + mobile-friendly dots */}
      {matching.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => scrollBySlide('prev')}
            aria-label="البنر السابق"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-900 border border-slate-200 shadow-md items-center justify-center opacity-0 group-hover/roll:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollBySlide('next')}
            aria-label="البنر التالي"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-900 border border-slate-200 shadow-md items-center justify-center opacity-0 group-hover/roll:opacity-100 transition-opacity"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center justify-center gap-1.5 mt-2.5">
            {matching.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                aria-label={`الانتقال إلى البنر ${idx + 1}`}
                onClick={() => {
                  const el = scrollRef.current;
                  if (!el) return;
                  el.scrollTo({ left: -idx * el.clientWidth, behavior: 'smooth' });
                  setActiveSlide(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  activeSlide === idx ? 'w-6 bg-slate-900' : 'w-1.5 bg-slate-300'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
