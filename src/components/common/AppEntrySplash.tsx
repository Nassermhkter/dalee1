import React, { useEffect, useState } from 'react';
import { usePlatform } from '../../context/PlatformContext.tsx';

interface CachedSplashMeta {
  enabled: boolean;
  logo: string;
  title: string;
  subtitle: string;
  bg: string;
}

const DEFAULT_LOGO = '/assets/aistudio/1796372444639_3f618798.png';

function readCachedSplashMeta(): CachedSplashMeta | null {
  try {
    const raw = localStorage.getItem('daleel_splash_meta');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        enabled: Boolean(parsed.enabled),
        logo: typeof parsed.logo === 'string' ? parsed.logo : '',
        title: typeof parsed.title === 'string' ? parsed.title : '',
        subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : '',
        bg: typeof parsed.bg === 'string' && parsed.bg ? parsed.bg : '#FFFFFF',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function AppEntrySplash() {
  const { loaded, settings } = usePlatform();
  const [cachedMeta] = useState<CachedSplashMeta | null>(() => readCachedSplashMeta());
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (sessionStorage.getItem('daleel_splash_shown') === '1') return false;
      const cached = readCachedSplashMeta();
      if (cached?.enabled) {
        sessionStorage.setItem('daleel_splash_shown', '1');
        return true;
      }
    } catch {
      return false;
    }
    return false;
  });

  useEffect(() => {
    if (!loaded) return;
    if (settings.app_splash_enabled !== 'true') {
      setVisible(false);
      return;
    }

    try {
      if (sessionStorage.getItem('daleel_splash_shown') === '1') {
        if (visible) {
          const timer = window.setTimeout(() => setVisible(false), 1100);
          return () => window.clearTimeout(timer);
        }
        return;
      }
      sessionStorage.setItem('daleel_splash_shown', '1');
    } catch {
      return;
    }

    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [loaded, settings.app_splash_enabled, visible]);

  if (!visible) return null;

  const splashLogo =
    settings.app_splash_logo ||
    settings.main_logo ||
    cachedMeta?.logo ||
    DEFAULT_LOGO;
  const siteName =
    settings.app_splash_title ||
    settings.site_name ||
    cachedMeta?.title ||
    'دليل | DALEEL';
  const subtitle =
    settings.app_splash_subtitle ||
    settings.site_slogan ||
    cachedMeta?.subtitle ||
    'دليلك للإعلانات والفرص والخدمات';
  const bgColor = settings.app_splash_bg || cachedMeta?.bg || '#FFFFFF';

  return (
    <div
      onClick={() => setVisible(false)}
      role="button"
      tabIndex={0}
      aria-label="إغلاق شاشة الترحيب"
      style={{ backgroundColor: bgColor }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 p-6 cursor-pointer transition-opacity"
    >
      <img
        src={splashLogo}
        alt={siteName}
        className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-contain shadow-sm"
        referrerPolicy="no-referrer"
      />
      <div className="text-center space-y-1.5 max-w-sm">
        <div className="font-display text-2xl font-extrabold text-slate-900">{siteName}</div>
        {subtitle && (
          <div className="text-xs sm:text-sm text-slate-600 leading-relaxed">{subtitle}</div>
        )}
      </div>
    </div>
  );
}
