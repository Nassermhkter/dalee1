import { AdStatus, AdType, BannerPlacement, RequestStatus } from '../types/daleel.ts';

export const AD_TYPE_LABELS: Record<AdType, string> = {
  job: 'وظيفة',
  product: 'منتج',
  store: 'متجر / شركة',
  real_estate: 'عقار',
  service: 'خدمة',
  general: 'إعلان عام',
};

export const AD_STATUS_LABELS: Record<AdStatus, string> = {
  active: 'نشط',
  draft: 'مسودة',
  paused: 'متوقف مؤقتاً',
  expired: 'منتهي',
  archived: 'مؤرشف',
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'جديد',
  reviewing: 'قيد المراجعة',
  contacted: 'تم التواصل',
  approved: 'تمت الموافقة',
  rejected: 'مرفوض',
  completed: 'مكتمل',
};

export const BANNER_PLACEMENT_LABELS: Record<BannerPlacement, string> = {
  site_top: 'أعلى الموقع',
  home_hero: 'الصفحة الرئيسية (رئيسي)',
  home_between: 'بين أقسام الرئيسية',
  home_bottom: 'أسفل الصفحة الرئيسية',
  category_page: 'صفحات التصنيفات',
};

export const CURRENCY_OPTIONS = [
  { value: 'ر.ي', label: 'ريال يمني (ر.ي)' },
  { value: '$', label: 'دولار أمريكي ($)' },
  { value: 'ر.س', label: 'ريال سعودي (ر.س)' },
] as const;

export function formatPrice(value: string | number | null | undefined, currency = 'ر.ي'): string | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  return `${new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 2 }).format(num)} ${currency}`;
}

export function formatArabicDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d);
}

export function formatArabicDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export interface CountdownParts {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
}

export function computeCountdown(expiresAt: string | null | undefined, serverNowMs: number): CountdownParts | null {
  if (!expiresAt) return null;
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return null;
  const diff = target - serverNowMs;
  if (diff <= 0) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: 'منتهي',
    };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    expired: false,
    days,
    hours,
    minutes,
    seconds,
    label: `${pad(days)} أيام : ${pad(hours)} ساعة : ${pad(minutes)} دقيقة`,
  };
}

export function buildWhatsappUrl(rawPhone: string | null | undefined, messageText?: string): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const textParam = messageText ? `?text=${encodeURIComponent(messageText)}` : '';
  return `https://wa.me/${digits}${textParam}`;
}

export function safeExternalHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'http:' || u.protocol === 'https:') return trimmed;
  } catch {
    return null;
  }
  return null;
}
