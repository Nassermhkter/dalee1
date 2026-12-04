import React, { useEffect, useState } from 'react';
import { X, ArrowUpLeft, Volume2, VolumeX } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { safeExternalHref } from '../../lib/format.ts';
import { Banner } from '../../types/daleel.ts';
import { SafeImage } from './SafeImage.tsx';

function isPopupVideo(b: Banner): boolean {
  if (b.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(b.imageUrl || '');
}

export function PublicPopupBanner() {
  const { banners } = usePlatform();
  const [activePopup, setActivePopup] = useState<Banner | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const popups = banners.filter((b) => {
      if (b.placement !== 'popup') return false;
      if (b.deviceTarget === 'desktop' && isMobile) return false;
      if (b.deviceTarget === 'mobile' && !isMobile) return false;
      try {
        if (sessionStorage.getItem(`daleel_popup_dismissed_${b.id}`) === '1') {
          return false;
        }
      } catch {
        // ignore storage errors
      }
      return true;
    });

    if (popups.length > 0) {
      const timer = setTimeout(() => {
        setActivePopup(popups[0]);
      }, 900);
      return () => clearTimeout(timer);
    }
    setActivePopup(null);
  }, [banners]);

  useEffect(() => {
    if (!activePopup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activePopup) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(`daleel_popup_dismissed_${activePopup.id}`, '1');
    } catch {
      // ignore
    }
    setActivePopup(null);
  };

  const href = safeExternalHref(activePopup.targetUrl);
  const videoMode = isPopupVideo(activePopup);
  const hasTitle = Boolean(activePopup.title && activePopup.title.trim());
  const hasDesc = Boolean(activePopup.description && activePopup.description.trim());

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activePopup.title || 'إعلان ترويجي'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={dismiss}
    >
      <div
        className="relative w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="إغلاق النافذة المنبثقة"
          className="absolute top-3 left-3 z-20 w-9 h-9 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center shadow-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
          {videoMode ? (
            <>
              <video
                src={activePopup.imageUrl}
                autoPlay
                muted={isMuted}
                loop
                playsInline
                className="w-full h-full object-cover"
              />
              {activePopup.allowSound !== false && (
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                  className="absolute bottom-3 left-3 z-20 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
            </>
          ) : (
            <SafeImage
              src={activePopup.imageUrl}
              alt={activePopup.title || 'إعلان ترويجي'}
              fallbackLabel={activePopup.title || 'إعلان'}
              className="w-full h-full object-cover"
            />
          )}
        </div>

        {(hasTitle || hasDesc || href) && (
          <div className="p-5 space-y-3 text-right">
            {hasTitle && (
              <h3 className="font-display text-lg font-extrabold text-slate-900 leading-snug">
                {activePopup.title}
              </h3>
            )}
            {hasDesc && (
              <p className="text-sm text-slate-600 leading-relaxed">{activePopup.description}</p>
            )}
            <div className="flex items-center gap-2.5 pt-1">
              {href &&
                (href.startsWith('http') ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={dismiss}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <span>عرض التفاصيل</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </a>
                ) : (
                  <Link
                    to={href}
                    onClick={dismiss}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <span>عرض التفاصيل</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </Link>
                ))}
              <button
                type="button"
                onClick={dismiss}
                className="px-4 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
