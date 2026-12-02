import React from 'react';
import {
  Briefcase,
  Building2,
  Car,
  Store,
  ShoppingBag,
  Wrench,
  Percent,
  Megaphone,
  Layers,
  Smartphone,
  Laptop,
  Home,
  Sofa,
  Utensils,
  GraduationCap,
  HeartPulse,
  Plane,
  Shirt,
  Sparkles,
  Camera,
  Truck,
  Hammer,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import {
  CategoryDisplayMode,
  CategoryIconShape,
  CategoryIconSize,
} from '../../types/daleel.ts';
import { SafeImage } from './SafeImage.tsx';

export interface CategoryIconOption {
  key: string;
  label: string;
  Component: React.ComponentType<{ className?: string }>;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: 'Briefcase', label: 'وظائف وأعمال', Component: Briefcase },
  { key: 'Building2', label: 'عقارات ومباني', Component: Building2 },
  { key: 'Car', label: 'سيارات ومركبات', Component: Car },
  { key: 'Store', label: 'متاجر ومعارض', Component: Store },
  { key: 'ShoppingBag', label: 'تسوق ومنتجات', Component: ShoppingBag },
  { key: 'Wrench', label: 'خدمات وصيانة', Component: Wrench },
  { key: 'Percent', label: 'عروض وخصومات', Component: Percent },
  { key: 'Megaphone', label: 'إعلانات عامة', Component: Megaphone },
  { key: 'Layers', label: 'تصنيف عام', Component: Layers },
  { key: 'Smartphone', label: 'هواتف وتقنية', Component: Smartphone },
  { key: 'Laptop', label: 'حواسيب وبرامج', Component: Laptop },
  { key: 'Home', label: 'منازل وشقق', Component: Home },
  { key: 'Sofa', label: 'أثاث ومفروشات', Component: Sofa },
  { key: 'Utensils', label: 'مطاعم ومقاهي', Component: Utensils },
  { key: 'GraduationCap', label: 'تعليم وتدريب', Component: GraduationCap },
  { key: 'HeartPulse', label: 'صحة وطب', Component: HeartPulse },
  { key: 'Plane', label: 'سفر وسياحة', Component: Plane },
  { key: 'Shirt', label: 'أزياء وملابس', Component: Shirt },
  { key: 'Sparkles', label: 'تجميل وعناية', Component: Sparkles },
  { key: 'Camera', label: 'تصوير وإعلام', Component: Camera },
  { key: 'Truck', label: 'نقل وشحن', Component: Truck },
  { key: 'Hammer', label: 'بناء ومقاولات', Component: Hammer },
  { key: 'Zap', label: 'طاقة وكهرباء', Component: Zap },
  { key: 'ShieldCheck', label: 'خدمات معتمدة', Component: ShieldCheck },
];

export const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> =
  Object.fromEntries(CATEGORY_ICON_OPTIONS.map((item) => [item.key, item.Component]));

export function getCategoryIconComponent(iconKey?: string | null) {
  if (iconKey && CATEGORY_ICON_MAP[iconKey]) {
    return CATEGORY_ICON_MAP[iconKey];
  }
  return Layers;
}

const SHAPE_CLASSES: Record<CategoryIconShape, string> = {
  rounded: 'rounded-2xl',
  circle: 'rounded-full',
  square: 'rounded-md',
};

const SIZE_BOX_CLASSES: Record<CategoryIconSize, string> = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11 sm:w-12 sm:h-12',
  lg: 'w-14 h-14 sm:w-16 sm:h-16',
};

const SIZE_ICON_CLASSES: Record<CategoryIconSize, string> = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5 sm:w-6 sm:h-6',
  lg: 'w-7 h-7 sm:w-8 sm:h-8',
};

interface CategoryVisualProps {
  icon?: string | null;
  image?: string | null;
  name: string;
  mode?: CategoryDisplayMode;
  shape?: CategoryIconShape;
  size?: CategoryIconSize;
  className?: string;
}

export function CategoryVisual({
  icon,
  image,
  name,
  mode = 'icon',
  shape = 'rounded',
  size = 'md',
  className = '',
}: CategoryVisualProps) {
  const IconComp = getCategoryIconComponent(icon);
  const shapeCls = SHAPE_CLASSES[shape] || SHAPE_CLASSES.rounded;
  const boxCls = SIZE_BOX_CLASSES[size] || SIZE_BOX_CLASSES.md;
  const iconCls = SIZE_ICON_CLASSES[size] || SIZE_ICON_CLASSES.md;

  if (mode === 'image' && image) {
    return (
      <div
        className={`${boxCls} ${shapeCls} overflow-hidden bg-[#F1F5F9] border border-slate-200/80 shrink-0 ${className}`}
      >
        <SafeImage
          src={image}
          alt={name}
          fallbackLabel={name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
    );
  }

  if (mode === 'both' && image) {
    return (
      <div
        className={`relative ${boxCls} ${shapeCls} overflow-hidden bg-slate-800 text-white flex items-center justify-center shrink-0 ${className}`}
      >
        <SafeImage
          src={image}
          alt={name}
          fallbackLabel={name}
          className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
        />
        <div className="relative z-10 flex items-center justify-center w-full h-full bg-slate-900/30">
          <IconComp className={`${iconCls} drop-shadow-xs`} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${boxCls} ${shapeCls} bg-[#F1F5F9] border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 transition-colors ${className}`}
    >
      <IconComp className={iconCls} />
    </div>
  );
}
