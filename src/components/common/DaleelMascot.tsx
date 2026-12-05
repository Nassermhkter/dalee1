import React, { useEffect, useState } from 'react';
import { MascotAnimationSpeed, MascotExpressionItem } from '../../types/daleel.ts';

interface DaleelMascotProps {
  expression?: MascotExpressionItem | null;
  imagePath?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  animationEnabled?: boolean;
  animationSpeed?: MascotAnimationSpeed;
  className?: string;
  decorative?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<DaleelMascotProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
  custom: '',
};

const SPEED_DURATIONS: Record<MascotAnimationSpeed, string> = {
  slow: '4.4s',
  normal: '3.2s',
  fast: '2.2s',
};

function getAnimationClass(identifier?: string): string {
  switch (identifier) {
    case 'welcome':
    case 'happy':
    case 'loving':
      return 'daleel-mascot-anim-welcome';
    case 'thinking':
    case 'curious':
    case 'working':
      return 'daleel-mascot-anim-thinking';
    case 'excited':
    case 'laughing':
    case 'achievement':
    case 'confident':
      return 'daleel-mascot-anim-excited';
    case 'surprised':
    case 'angry':
    case 'sad':
      return 'daleel-mascot-anim-alert';
    default:
      return 'daleel-mascot-anim-idle';
  }
}

export function DaleelMascot({
  expression,
  imagePath,
  alt,
  size = 'md',
  animationEnabled = true,
  animationSpeed = 'normal',
  className = '',
  decorative = false,
}: DaleelMascotProps) {
  const targetSrc = imagePath || expression?.imagePath || '/mascots/daleel_neutral.png';
  const [src, setSrc] = useState(targetSrc);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    if (targetSrc === src) return;
    setTransitioning(true);
    const t = window.setTimeout(() => {
      setSrc(targetSrc);
      setTransitioning(false);
    }, 90);
    return () => window.clearTimeout(t);
  }, [targetSrc, src]);

  const animClass = animationEnabled ? getAnimationClass(expression?.identifier) : '';
  const durStyle = animationEnabled
    ? ({ '--mascot-dur': SPEED_DURATIONS[animationSpeed] || '3.2s' } as React.CSSProperties)
    : undefined;

  return (
    <div
      style={durStyle}
      className={`relative inline-flex items-center justify-center shrink-0 select-none bg-transparent ${SIZE_CLASSES[size]} ${animClass} ${className}`}
    >
      <img
        src={src}
        alt={decorative ? '' : alt || `شخصية دليل - ${expression?.nameAr || 'مساعد دليل'}`}
        aria-hidden={decorative ? true : undefined}
        loading="eager"
        decoding="async"
        draggable={false}
        onError={() => {
          if (src !== '/mascots/daleel_neutral.png') {
            setSrc('/mascots/daleel_neutral.png');
          }
        }}
        className={`w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.22)] transition-[opacity,transform] duration-200 ${
          transitioning ? 'opacity-65 scale-90' : 'opacity-100 scale-100'
        }`}
      />
    </div>
  );
}
