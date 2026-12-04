import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HeroBackgroundAnimation,
  HeroBackgroundConfig,
  HeroBackgroundProfile,
} from '../../types/daleel.ts';
import { safeExternalHref } from '../../lib/format.ts';

export const DEFAULT_DALEEL_HERO_FALLBACK_IMAGE =
  '/src/assets/images/hero_daleel_skyline_1796196264236.jpg';

function hexToRgba(hex: string, alphaPercent: number): string {
  const clean = (hex || '#0F172A').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(15, 23, 42, ${Math.max(0, Math.min(1, alphaPercent / 100))})`;
  }
  const a = Math.max(0, Math.min(1, alphaPercent / 100));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function getRelativeLuminance(hex: string): number {
  const clean = (hex || '#0F172A').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const channels = [full.slice(0, 2), full.slice(2, 4), full.slice(4, 6)].map((part) => {
    const val = parseInt(part, 16) / 255;
    if (Number.isNaN(val)) return 0;
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function resolveEffectiveHeroProfile(
  config: HeroBackgroundConfig,
  isMobileViewport: boolean
): HeroBackgroundProfile {
  if (!isMobileViewport || !config.useSeparateMobile) {
    return config.desktop;
  }

  const desktop = config.desktop;
  const mobile = config.mobile;

  // Inherit desktop media seamlessly if no mobile-specific media was uploaded/configured
  const mobileNeedsMediaUrl =
    mobile.mediaType === 'image' || mobile.mediaType === 'video' || mobile.mediaType === 'animated';
  const mobileHasOwnUrl = Boolean(safeExternalHref(mobile.mediaUrl));

  if (mobileNeedsMediaUrl && !mobileHasOwnUrl) {
    return {
      ...mobile,
      mediaType: desktop.mediaType,
      mediaUrl: desktop.mediaUrl,
      posterUrl: mobile.posterUrl || desktop.posterUrl,
      custom: desktop.custom,
    };
  }

  return mobile;
}

export function useHeroAppearance(
  config: HeroBackgroundConfig,
  viewportOverride?: 'desktop' | 'mobile'
) {
  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (viewportOverride || typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobileScreen(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [viewportOverride]);

  const isMobile = viewportOverride ? viewportOverride === 'mobile' : isMobileScreen;
  const profile = useMemo(
    () => resolveEffectiveHeroProfile(config, isMobile),
    [config, isMobile]
  );

  const isLightSurface = useMemo(() => {
    if (!config.enabled) return true;
    if (profile.textTheme === 'dark') return true;
    if (profile.textTheme === 'light') return false;

    if (profile.mediaType === 'custom' && profile.overlayOpacity < 35) {
      if (profile.custom.mode === 'solid') {
        return getRelativeLuminance(profile.custom.solidColor) > 0.45;
      }
      const avgLum =
        (getRelativeLuminance(profile.custom.gradientStart) +
          getRelativeLuminance(profile.custom.gradientEnd)) /
        2;
      return avgLum > 0.45;
    }
    return false;
  }, [config.enabled, profile]);

  return { isMobile, profile, isLightSurface };
}

function getAnimationClass(animation: HeroBackgroundAnimation, reducedMotion: boolean): string {
  if (reducedMotion) return '';
  switch (animation) {
    case 'subtle_zoom':
      return 'hero-anim-subtle-zoom';
    case 'slow_pan':
      return 'hero-anim-slow-pan';
    case 'pulse_glow':
      return 'hero-anim-pulse-glow';
    default:
      return '';
  }
}

export function HeroBackgroundLayer({
  config,
  viewportOverride,
  headline,
}: {
  config: HeroBackgroundConfig;
  viewportOverride?: 'desktop' | 'mobile';
  headline?: string;
}) {
  const { isMobile, profile } = useHeroAppearance(config, viewportOverride);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [saveData, setSaveData] = useState(false);

  const safeMediaUrl = safeExternalHref(profile.mediaUrl);
  const safePosterUrl = safeExternalHref(profile.posterUrl);

  // Reset error fallback state whenever the configured media changes
  useEffect(() => {
    setMediaFailed(false);
  }, [profile.mediaType, profile.mediaUrl]);

  // Respect prefers-reduced-motion and mobile save-data preferences
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener('change', syncMotion);

    const conn = (navigator as any).connection;
    if (conn && typeof conn.saveData === 'boolean') {
      setSaveData(conn.saveData);
    }

    return () => mq.removeEventListener('change', syncMotion);
  }, []);

  // Apply playback speed & pause/play based on reduced motion
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      vid.playbackRate = Math.max(0.25, Math.min(2, Number(profile.playbackSpeed) || 1));
    } catch {
      // ignore unsupported rate
    }
    if (reducedMotion) {
      vid.pause();
    } else {
      vid.play().catch(() => {});
    }
  }, [profile.playbackSpeed, safeMediaUrl, reducedMotion]);

  if (!config.enabled) {
    return null;
  }

  const effectiveType =
    mediaFailed ||
    ((profile.mediaType === 'image' ||
      profile.mediaType === 'video' ||
      profile.mediaType === 'animated') &&
      !safeMediaUrl)
      ? 'default'
      : profile.mediaType;

  const filterParts: string[] = [];
  if (profile.blur > 0) filterParts.push(`blur(${profile.blur}px)`);
  if (profile.brightness !== 100) filterParts.push(`brightness(${profile.brightness}%)`);
  if (profile.contrast !== 100) filterParts.push(`contrast(${profile.contrast}%)`);

  const mediaStyle: React.CSSProperties = {
    opacity: Math.max(0, Math.min(1, profile.opacity / 100)),
    filter: filterParts.length > 0 ? filterParts.join(' ') : undefined,
    objectPosition: `${profile.positionX}% ${profile.positionY}%`,
    objectFit: profile.size,
  };

  const backgroundStyle: React.CSSProperties = {
    opacity: Math.max(0, Math.min(1, profile.opacity / 100)),
    filter: filterParts.length > 0 ? filterParts.join(' ') : undefined,
    backgroundPosition: `${profile.positionX}% ${profile.positionY}%`,
    backgroundSize: profile.size,
  };

  const animClass = getAnimationClass(profile.animation, reducedMotion);

  const customGradientCss =
    profile.custom.mode === 'solid'
      ? profile.custom.solidColor
      : profile.custom.useMiddleColor
      ? `linear-gradient(${profile.custom.gradientAngle}deg, ${profile.custom.gradientStart} 0%, ${profile.custom.gradientMiddle} 50%, ${profile.custom.gradientEnd} 100%)`
      : `linear-gradient(${profile.custom.gradientAngle}deg, ${profile.custom.gradientStart} 0%, ${profile.custom.gradientEnd} 100%)`;

  const overlayRgba = hexToRgba(profile.overlayColor, profile.overlayOpacity);
  const overlayEdgeRgba = hexToRgba(
    profile.overlayColor,
    Math.min(95, profile.overlayOpacity + 12)
  );

  // Respect mobile saveData: render poster or default fallback instead of heavy auto-stream video
  const skipVideoForDataSaver = effectiveType === 'video' && isMobile && saveData;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden bg-slate-950"
    >
      {/* Layer 1: Media / Gradient / Default DALEEL Backdrop */}
      {effectiveType === 'video' && safeMediaUrl && !skipVideoForDataSaver ? (
        <video
          ref={videoRef}
          key={safeMediaUrl}
          src={safeMediaUrl}
          poster={safePosterUrl || DEFAULT_DALEEL_HERO_FALLBACK_IMAGE}
          autoPlay={!reducedMotion}
          muted
          loop
          playsInline
          controls={false}
          disablePictureInPicture
          preload={isMobile ? 'metadata' : 'auto'}
          tabIndex={-1}
          onError={() => setMediaFailed(true)}
          style={mediaStyle}
          className={`absolute inset-0 w-full h-full ${animClass}`}
        />
      ) : effectiveType === 'video' && skipVideoForDataSaver ? (
        <img
          src={safePosterUrl || DEFAULT_DALEEL_HERO_FALLBACK_IMAGE}
          alt=""
          decoding="async"
          style={mediaStyle}
          className={`absolute inset-0 w-full h-full ${animClass}`}
        />
      ) : (effectiveType === 'image' || effectiveType === 'animated') && safeMediaUrl ? (
        <img
          key={safeMediaUrl}
          src={safeMediaUrl}
          alt={headline || ''}
          decoding="async"
          fetchPriority="high"
          onError={() => setMediaFailed(true)}
          style={mediaStyle}
          className={`absolute inset-0 w-full h-full ${animClass}`}
        />
      ) : effectiveType === 'custom' ? (
        <div
          style={{
            ...backgroundStyle,
            background: customGradientCss,
          }}
          className={`absolute inset-0 w-full h-full ${animClass}`}
        />
      ) : (
        <img
          src={DEFAULT_DALEEL_HERO_FALLBACK_IMAGE}
          alt={headline || ''}
          decoding="async"
          fetchPriority="high"
          style={mediaStyle}
          className={`absolute inset-0 w-full h-full ${animClass}`}
        />
      )}

      {/* Layer 2: Configurable Contrast Overlay Scrim */}
      {profile.overlayOpacity > 0 && (
        <div
          style={{
            background: `linear-gradient(180deg, ${overlayEdgeRgba} 0%, ${overlayRgba} 52%, ${overlayEdgeRgba} 100%)`,
          }}
          className="absolute inset-0"
        />
      )}
    </div>
  );
}
