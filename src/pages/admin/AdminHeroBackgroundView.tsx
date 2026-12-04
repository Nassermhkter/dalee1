import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  INITIAL_HERO_BACKGROUND_CONFIG,
  INITIAL_HERO_BACKGROUND_PROFILE,
  usePlatform,
} from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import {
  adminFetch,
  uploadAdminAnimatedMedia,
  uploadAdminImage,
  uploadAdminVideo,
} from '../../lib/adminApi.ts';
import {
  HeroBackgroundAnimation,
  HeroBackgroundConfig,
  HeroBackgroundProfile,
  HeroBackgroundSize,
  HeroMediaType,
  HeroTextTheme,
} from '../../types/daleel.ts';
import {
  DEFAULT_DALEEL_HERO_FALLBACK_IMAGE,
  HeroBackgroundLayer,
  useHeroAppearance,
} from '../../components/common/HeroBackgroundLayer.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';

const MEDIA_TYPE_OPTIONS: Array<{
  value: HeroMediaType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'default',
    label: 'الخلفية الافتراضية',
    desc: 'خلفية دليل القياسية',
    icon: Layers,
  },
  {
    value: 'image',
    label: 'صورة ثابتة',
    desc: 'JPG / PNG / WebP',
    icon: ImageIcon,
  },
  {
    value: 'video',
    label: 'فيديو خلفية',
    desc: 'MP4 / WebM صامت متكرر',
    icon: Video,
  },
  {
    value: 'animated',
    label: 'خلفية متحركة',
    desc: 'GIF / WebP متحرك',
    icon: Film,
  },
  {
    value: 'custom',
    label: 'لون أو تدرج',
    desc: 'ألوان وتدرجات مخصصة',
    icon: Palette,
  },
];

const GRADIENT_PRESETS = [
  {
    name: 'كحلي دليل الكلاسيكي',
    mode: 'gradient' as const,
    solidColor: '#0F172A',
    gradientStart: '#0F172A',
    gradientMiddle: '#1E293B',
    gradientEnd: '#0B3B49',
    useMiddleColor: true,
    gradientAngle: 135,
  },
  {
    name: 'أزرق محيطي عميق',
    mode: 'gradient' as const,
    solidColor: '#0B2447',
    gradientStart: '#0B2447',
    gradientMiddle: '#19376D',
    gradientEnd: '#0F4C75',
    useMiddleColor: true,
    gradientAngle: 120,
  },
  {
    name: 'زمردي ليلي هادئ',
    mode: 'gradient' as const,
    solidColor: '#062C30',
    gradientStart: '#062C30',
    gradientMiddle: '#05595B',
    gradientEnd: '#0F172A',
    useMiddleColor: true,
    gradientAngle: 145,
  },
  {
    name: 'كحلي موحد داكن',
    mode: 'solid' as const,
    solidColor: '#0F172A',
    gradientStart: '#0F172A',
    gradientMiddle: '#1E293B',
    gradientEnd: '#0F172A',
    useMiddleColor: false,
    gradientAngle: 135,
  },
];

const ANCHOR_POINTS = [
  { x: 100, y: 0, label: 'أعلى اليمين' },
  { x: 50, y: 0, label: 'أعلى الوسط' },
  { x: 0, y: 0, label: 'أعلى اليسار' },
  { x: 100, y: 50, label: 'وسط اليمين' },
  { x: 50, y: 50, label: 'المنتصف' },
  { x: 0, y: 50, label: 'وسط اليسار' },
  { x: 100, y: 100, label: 'أسفل اليمين' },
  { x: 50, y: 100, label: 'أسفل الوسط' },
  { x: 0, y: 100, label: 'أسفل اليسار' },
];

function cloneConfig(c: HeroBackgroundConfig): HeroBackgroundConfig {
  return {
    enabled: Boolean(c.enabled),
    useSeparateMobile: Boolean(c.useSeparateMobile),
    updatedAt: c.updatedAt ?? null,
    desktop: {
      ...INITIAL_HERO_BACKGROUND_PROFILE,
      ...(c.desktop || {}),
      custom: {
        ...INITIAL_HERO_BACKGROUND_PROFILE.custom,
        ...(c.desktop?.custom || {}),
      },
    },
    mobile: {
      ...INITIAL_HERO_BACKGROUND_PROFILE,
      ...(c.mobile || {}),
      custom: {
        ...INITIAL_HERO_BACKGROUND_PROFILE.custom,
        ...(c.mobile?.custom || {}),
      },
    },
  };
}

function getMediaTypeLabel(t: HeroMediaType): string {
  return MEDIA_TYPE_OPTIONS.find((o) => o.value === t)?.label || 'الافتراضية';
}

export function AdminHeroBackgroundView() {
  const { getFreshToken } = useAuth();
  const { settings, refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);

  const [published, setPublished] = useState<HeroBackgroundConfig>(INITIAL_HERO_BACKGROUND_CONFIG);
  const [draft, setDraft] = useState<HeroBackgroundConfig>(INITIAL_HERO_BACKGROUND_CONFIG);

  const [editorTab, setEditorTab] = useState<'desktop' | 'mobile'>('desktop');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<{ config: HeroBackgroundConfig }>('/api/admin/hero-background', getFreshToken)
      .then((res) => {
        if (!active) return;
        const normalized = cloneConfig(res.config || INITIAL_HERO_BACKGROUND_CONFIG);
        setPublished(normalized);
        setDraft(cloneConfig(normalized));
      })
      .catch((err) => showToast(err?.message || 'تعذر تحميل إعدادات خلفية الواجهة الرئيسية', 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getFreshToken, showToast]);

  const isDirty = useMemo(
    () =>
      JSON.stringify({ ...draft, updatedAt: null }) !==
      JSON.stringify({ ...published, updatedAt: null }),
    [draft, published]
  );

  const activeProfile: HeroBackgroundProfile =
    editorTab === 'desktop' ? draft.desktop : draft.mobile;

  const { isLightSurface: previewIsLight } = useHeroAppearance(draft, previewDevice);

  const updateProfile = (updater: (prev: HeroBackgroundProfile) => HeroBackgroundProfile) => {
    setDraft((prev) => ({
      ...prev,
      [editorTab]: updater(editorTab === 'desktop' ? prev.desktop : prev.mobile),
    }));
  };

  const handleSelectEditorTab = (tab: 'desktop' | 'mobile') => {
    setEditorTab(tab);
    setPreviewDevice(tab);
  };

  const handleUploadPrimaryMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      let url = '';
      if (activeProfile.mediaType === 'video') {
        url = await uploadAdminVideo(file, getFreshToken);
        showToast('تم رفع الفيديو وتجهيزه في المعاينة (اضغط حفظ ونشر لاعتماده)', 'success');
      } else if (activeProfile.mediaType === 'animated') {
        url = await uploadAdminAnimatedMedia(file, getFreshToken);
        showToast('تم رفع الخلفية المتحركة مع الحفاظ على الحركة في المعاينة', 'success');
      } else {
        url = await uploadAdminImage(file, getFreshToken);
        showToast('تم رفع الصورة وتجهيزها في المعاينة (اضغط حفظ ونشر لاعتماده)', 'success');
      }
      updateProfile((p) => ({
        ...p,
        mediaType: p.mediaType === 'default' || p.mediaType === 'custom' ? 'image' : p.mediaType,
        mediaUrl: url,
      }));
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع ملف الوسائط', 'error');
    } finally {
      setUploadingMedia(false);
      if (mediaInputRef.current) mediaInputRef.current.value = '';
    }
  };

  const handleUploadPoster = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    try {
      const url = await uploadAdminImage(file, getFreshToken);
      updateProfile((p) => ({ ...p, posterUrl: url }));
      showToast('تم رفع الصورة الاحتياطية للفيديو', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الصورة الاحتياطية', 'error');
    } finally {
      setUploadingPoster(false);
      if (posterInputRef.current) posterInputRef.current.value = '';
    }
  };

  const handleRemoveMedia = async () => {
    if (!activeProfile.mediaUrl) return;
    const ok = await confirm({
      title: 'إزالة وسائط الخلفية الحالية',
      message:
        editorTab === 'mobile'
          ? 'سيتم مسح الوسائط المخصصة للهاتف، وستُستخدم خلفية سطح المكتب تلقائياً على الهواتف. هل تريد المتابعة؟'
          : 'سيتم إزالة ملف الوسائط الحالي من المسودة. يمكنك رفع ملف بديل أو حفظ التغييرات بعد ذلك.',
      confirmText: 'إزالة الوسائط',
      danger: true,
    });
    if (!ok) return;
    updateProfile((p) => ({ ...p, mediaUrl: '', posterUrl: '' }));
  };

  const handleCopyDesktopToMobile = () => {
    setDraft((prev) => ({
      ...prev,
      useSeparateMobile: true,
      mobile: {
        ...prev.desktop,
        custom: { ...prev.desktop.custom },
      },
    }));
    showToast('تم نسخ إعدادات سطح المكتب إلى تبويب الهاتف للتعديل المستقل', 'success');
  };

  const handleSaveAndPublish = async () => {
    if (
      draft.enabled &&
      (draft.desktop.mediaType === 'image' ||
        draft.desktop.mediaType === 'video' ||
        draft.desktop.mediaType === 'animated') &&
      !draft.desktop.mediaUrl.trim()
    ) {
      showToast('يرجى رفع وسائط سطح المكتب أو إدخال رابط مباشر قبل النشر', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await adminFetch<{ config: HeroBackgroundConfig; message: string }>(
        '/api/admin/hero-background',
        getFreshToken,
        {
          method: 'PUT',
          body: JSON.stringify({ config: draft }),
        }
      );
      const saved = cloneConfig(res.config);
      setPublished(saved);
      setDraft(cloneConfig(saved));
      await refreshBootstrap();
      showToast(res.message || 'تم حفظ ونشر خلفية الواجهة الرئيسية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ ونشر التغييرات', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefault = async () => {
    const ok = await confirm({
      title: 'استعادة الخلفية الافتراضية',
      message:
        'سيتم إرجاع خلفية الواجهة الرئيسية في الموقع العام إلى خلفية دليل الافتراضية على سطح المكتب والهاتف. هل أنت متأكد؟',
      confirmText: 'استعادة ونشر الافتراضية',
      danger: true,
    });
    if (!ok) return;

    setRestoring(true);
    try {
      const res = await adminFetch<{ config: HeroBackgroundConfig; message: string }>(
        '/api/admin/hero-background/restore-default',
        getFreshToken,
        { method: 'POST' }
      );
      const saved = cloneConfig(res.config);
      setPublished(saved);
      setDraft(cloneConfig(saved));
      await refreshBootstrap();
      showToast(res.message || 'تمت استعادة الخلفية الافتراضية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر استعادة الخلفية الافتراضية', 'error');
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">
        جاري تحميل إعدادات خلفية الواجهة الرئيسية...
      </div>
    );
  }

  const acceptAttribute =
    activeProfile.mediaType === 'video'
      ? 'video/mp4,video/webm'
      : activeProfile.mediaType === 'animated'
      ? 'image/gif,image/webp'
      : 'image/jpeg,image/jpg,image/png,image/webp';

  const heroAlign =
    settings.hero_text_align === 'right' ||
    settings.hero_text_align === 'left' ||
    settings.hero_text_align === 'center'
      ? settings.hero_text_align
      : 'right';

  const alignTextClass =
    heroAlign === 'right'
      ? 'text-right mr-0 ml-auto'
      : heroAlign === 'left'
      ? 'text-left ml-0 mr-auto'
      : 'text-center mx-auto';

  const publishedDesktopPreviewUrl =
    published.desktop.mediaType === 'default'
      ? DEFAULT_DALEEL_HERO_FALLBACK_IMAGE
      : published.desktop.mediaUrl;

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
            إدارة خلفية الواجهة الرئيسية
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            تحكم كامل بخلفيات القسم الرئيسي (صورة، فيديو بدون أزرار، GIF متحرك، أو ألوان وتدرجات مخصصة) مع معاينة حية قبل النشر.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={restoring || saving}
            onClick={handleRestoreDefault}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50 whitespace-nowrap"
          >
            {restoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            <span>استعادة الخلفية الافتراضية</span>
          </button>

          <button
            type="button"
            disabled={saving || restoring}
            onClick={handleSaveAndPublish}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-50 whitespace-nowrap shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'جاري النشر...' : 'حفظ ونشر التغييرات'}</span>
          </button>
        </div>
      </div>

      {/* Currently Published Status Bar + Master Switch */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-16 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shrink-0 flex items-center justify-center">
            {!published.enabled ? (
              <span className="text-[10px] font-bold text-slate-300">معطلة</span>
            ) : published.desktop.mediaType === 'video' && publishedDesktopPreviewUrl ? (
              <video
                src={publishedDesktopPreviewUrl}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            ) : published.desktop.mediaType === 'custom' ? (
              <div
                className="w-full h-full"
                style={{
                  background:
                    published.desktop.custom.mode === 'solid'
                      ? published.desktop.custom.solidColor
                      : `linear-gradient(${published.desktop.custom.gradientAngle}deg, ${published.desktop.custom.gradientStart}, ${published.desktop.custom.gradientEnd})`,
                }}
              />
            ) : (
              <SafeImage
                src={publishedDesktopPreviewUrl || DEFAULT_DALEEL_HERO_FALLBACK_IMAGE}
                alt="الخلفية المنشورة حالياً"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-900">الخلفية المنشورة حالياً:</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  published.enabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {published.enabled ? 'مفعلة' : 'معطلة (واجهة نظيفة)'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-bold">
                {getMediaTypeLabel(published.desktop.mediaType)}
              </span>
              {published.useSeparateMobile && (
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                  إعدادات هاتف مستقلة
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 truncate tabular-nums">
              {published.updatedAt
                ? `آخر نشر: ${new Date(published.updatedAt).toLocaleString('ar-YE')}`
                : 'الإعداد الافتراضي للمنصة'}
            </div>
          </div>
        </div>

        {/* Enable/Disable Toggle */}
        <label className="inline-flex items-center justify-between md:justify-end gap-3 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer shrink-0">
          <span className="text-xs font-bold text-slate-800">تفعيل خلفية الواجهة الرئيسية</span>
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="w-4 h-4 accent-slate-900 cursor-pointer"
          />
        </label>
      </div>

      {/* Unsaved Draft Warning */}
      {isDirty && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
          <span className="font-bold">
            لديك تعديلات في المسودة لم تُنشر بعد — المعاينة الحية تعرض تعديلاتك ولن تظهر للزوار حتى تضغط «حفظ ونشر التغييرات».
          </span>
          <button
            type="button"
            onClick={() => setDraft(cloneConfig(published))}
            className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 font-bold underline shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تجاهل التعديلات</span>
          </button>
        </div>
      )}

      {/* Main Split Workspace: Controls + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Right Controls Column */}
        <div className="xl:col-span-7 space-y-5">
          {/* Desktop / Mobile Profile Switcher */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleSelectEditorTab('desktop')}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                    editorTab === 'desktop'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                  <span>إعدادات سطح المكتب</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectEditorTab('mobile')}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                    editorTab === 'mobile'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>إعدادات الهاتف</span>
                </button>
              </div>

              {editorTab === 'mobile' && (
                <button
                  type="button"
                  onClick={handleCopyDesktopToMobile}
                  className="text-xs font-bold text-slate-700 hover:text-slate-900 underline text-right"
                >
                  نسخ إعدادات سطح المكتب للهاتف
                </button>
              )}
            </div>

            {editorTab === 'mobile' && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      تخصيص خلفية وتموضع مستقل للهاتف
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      عند التعطيل تُستخدم إعدادات سطح المكتب تلقائياً. عند التفعيل يمكنك تغيير التموضع والشفافية أو رفع وسائط خاصة بالهاتف.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.useSeparateMobile}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, useSeparateMobile: e.target.checked }))
                    }
                    className="w-4 h-4 accent-slate-900 shrink-0"
                  />
                </label>
                {draft.useSeparateMobile && !draft.mobile.mediaUrl.trim() && (
                  <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5">
                    ملاحظة: لعدم رفع وسائط خاصة بالهاتف، ستُعرض خلفية سطح المكتب تلقائياً مع تطبيق تموضع وتراكب الهاتف المحددة أدناه.
                  </p>
                )}
              </div>
            )}

            {/* Background Type Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-800">نوع الخلفية</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {MEDIA_TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = activeProfile.mediaType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateProfile((p) => ({ ...p, mediaType: opt.value }))}
                      className={`p-2.5 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-bold leading-tight">{opt.label}</span>
                      <span
                        className={`text-[10px] leading-tight ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Media Upload / URL / Replace / Remove (image, video, animated) */}
            {(activeProfile.mediaType === 'image' ||
              activeProfile.mediaType === 'video' ||
              activeProfile.mediaType === 'animated') && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    {activeProfile.mediaType === 'video'
                      ? 'ملف أو رابط الفيديو (MP4 / WebM)'
                      : activeProfile.mediaType === 'animated'
                      ? 'ملف أو رابط الخلفية المتحركة (GIF / WebP)'
                      : 'ملف أو رابط الصورة (JPG / PNG / WebP)'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {activeProfile.mediaType === 'video'
                      ? 'يُحفظ كملف بث سريع بدون تحميل قاعدة البيانات (الحد 45 ميجابايت)'
                      : 'الحد الأقصى 12 ميجابايت'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={activeProfile.mediaUrl}
                    onChange={(e) => updateProfile((p) => ({ ...p, mediaUrl: e.target.value }))}
                    placeholder="https://... أو ارفع ملفاً من جهازك"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                  />
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept={acceptAttribute}
                    onChange={handleUploadPrimaryMedia}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => mediaInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {uploadingMedia ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {uploadingMedia
                        ? 'جاري الرفع...'
                        : activeProfile.mediaUrl
                        ? 'استبدال الملف'
                        : 'رفع من الجهاز'}
                    </span>
                  </button>
                  {activeProfile.mediaUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveMedia}
                      className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة</span>
                    </button>
                  )}
                </div>

                {/* Video Poster Fallback + Playback Speed */}
                {activeProfile.mediaType === 'video' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-700">
                        صورة غلاف احتياطية للفيديو (لمتصفحات توفير البيانات)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          dir="ltr"
                          value={activeProfile.posterUrl}
                          onChange={(e) =>
                            updateProfile((p) => ({ ...p, posterUrl: e.target.value }))
                          }
                          placeholder="اختياري — رابط صورة"
                          className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-mono"
                        />
                        <input
                          ref={posterInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleUploadPoster}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingPoster}
                          onClick={() => posterInputRef.current?.click()}
                          className="h-9 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-800 shrink-0"
                        >
                          {uploadingPoster ? 'رفع...' : 'رفع'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>سرعة تشغيل الفيديو</span>
                        <span className="tabular-nums font-mono">{activeProfile.playbackSpeed}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1.75}
                        step={0.25}
                        value={activeProfile.playbackSpeed}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            playbackSpeed: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Custom Solid Color & Gradient Builder */}
            {activeProfile.mediaType === 'custom' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    إعداد اللون أو التدرج المخصص
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          custom: { ...p.custom, mode: 'gradient' },
                        }))
                      }
                      className={`px-3 py-1 rounded-md text-xs font-bold ${
                        activeProfile.custom.mode === 'gradient'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      تدرج خطي
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          custom: { ...p.custom, mode: 'solid' },
                        }))
                      }
                      className={`px-3 py-1 rounded-md text-xs font-bold ${
                        activeProfile.custom.mode === 'solid'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      لون موحد
                    </button>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-2">
                  {GRADIENT_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          custom: { ...preset },
                        }))
                      }
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-400 text-[11px] font-bold text-slate-800"
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                        style={{
                          background:
                            preset.mode === 'solid'
                              ? preset.solidColor
                              : `linear-gradient(${preset.gradientAngle}deg, ${preset.gradientStart}, ${preset.gradientEnd})`,
                        }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>

                {activeProfile.custom.mode === 'solid' ? (
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-bold text-slate-700">اللون الأساسي:</label>
                    <input
                      type="color"
                      value={activeProfile.custom.solidColor}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          custom: { ...p.custom, solidColor: e.target.value },
                        }))
                      }
                      className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={activeProfile.custom.solidColor}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          custom: { ...p.custom, solidColor: e.target.value },
                        }))
                      }
                      className="w-28 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          لون البداية
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={activeProfile.custom.gradientStart}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientStart: e.target.value },
                              }))
                            }
                            className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={activeProfile.custom.gradientStart}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientStart: e.target.value },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-slate-700">لون الوسط</label>
                          <input
                            type="checkbox"
                            checked={activeProfile.custom.useMiddleColor}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, useMiddleColor: e.target.checked },
                              }))
                            }
                            aria-label="تفعيل اللون الأوسط للتدرج"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            disabled={!activeProfile.custom.useMiddleColor}
                            value={activeProfile.custom.gradientMiddle}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientMiddle: e.target.value },
                              }))
                            }
                            className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer disabled:opacity-40"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            disabled={!activeProfile.custom.useMiddleColor}
                            value={activeProfile.custom.gradientMiddle}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientMiddle: e.target.value },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono disabled:opacity-40"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          لون النهاية
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={activeProfile.custom.gradientEnd}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientEnd: e.target.value },
                              }))
                            }
                            className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={activeProfile.custom.gradientEnd}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                custom: { ...p.custom, gradientEnd: e.target.value },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>زاوية التدرج</span>
                        <span className="tabular-nums font-mono">
                          {activeProfile.custom.gradientAngle}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={5}
                        value={activeProfile.custom.gradientAngle}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            custom: { ...p.custom, gradientAngle: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Advanced Visual Customization */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sliders className="w-4 h-4 text-slate-700" />
              <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                التخصيص البصري المتقدم ({editorTab === 'desktop' ? 'سطح المكتب' : 'الهاتف'})
              </h3>
            </div>

            {/* Overlay & Contrast */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">لون طبقة التعتيم (Overlay)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={activeProfile.overlayColor}
                    onChange={(e) =>
                      updateProfile((p) => ({ ...p, overlayColor: e.target.value }))
                    }
                    className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={activeProfile.overlayColor}
                    onChange={(e) =>
                      updateProfile((p) => ({ ...p, overlayColor: e.target.value }))
                    }
                    className="flex-1 h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>شفافية طبقة التعتيم (لضمان وضوح النص)</span>
                  <span className="tabular-nums font-mono">{activeProfile.overlayOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  value={activeProfile.overlayOpacity}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, overlayOpacity: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900 mt-2"
                />
              </div>
            </div>

            {/* Opacity, Blur, Brightness, Contrast */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>شفافية الخلفية</span>
                  <span className="tabular-nums font-mono">{activeProfile.opacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeProfile.opacity}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, opacity: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>درجة الضبابية (Blur)</span>
                  <span className="tabular-nums font-mono">{activeProfile.blur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={activeProfile.blur}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, blur: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>السطوع (Brightness)</span>
                  <span className="tabular-nums font-mono">{activeProfile.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={180}
                  value={activeProfile.brightness}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, brightness: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>التباين (Contrast)</span>
                  <span className="tabular-nums font-mono">{activeProfile.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={activeProfile.contrast}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, contrast: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900"
                />
              </div>
            </div>

            {/* Position X/Y + 3x3 Focal Anchor + Size */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-3 border-t border-slate-100">
              <div className="sm:col-span-5 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  نقطة الارتكاز السريعة (X / Y)
                </label>
                <div className="grid grid-cols-3 gap-1.5 w-36 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                  {ANCHOR_POINTS.map((pt) => {
                    const isSelected =
                      activeProfile.positionX === pt.x && activeProfile.positionY === pt.y;
                    return (
                      <button
                        key={pt.label}
                        type="button"
                        title={pt.label}
                        onClick={() =>
                          updateProfile((p) => ({ ...p, positionX: pt.x, positionY: pt.y }))
                        }
                        className={`h-7 rounded-md flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-400 hover:bg-slate-200'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-current" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>الموضع الأفقي (X)</span>
                    <span className="tabular-nums font-mono">{activeProfile.positionX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeProfile.positionX}
                    onChange={(e) =>
                      updateProfile((p) => ({ ...p, positionX: Number(e.target.value) }))
                    }
                    className="w-full accent-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>الموضع العمودي (Y)</span>
                    <span className="tabular-nums font-mono">{activeProfile.positionY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeProfile.positionY}
                    onChange={(e) =>
                      updateProfile((p) => ({ ...p, positionY: Number(e.target.value) }))
                    }
                    className="w-full accent-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Size, Animation & Text Contrast Theme */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">حجم الخلفية</label>
                <select
                  value={activeProfile.size}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, size: e.target.value as HeroBackgroundSize }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
                >
                  <option value="cover">تغطية كاملة (Cover)</option>
                  <option value="contain">احتواء كامل (Contain)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  تأثير الحركة الخفيف
                </label>
                <select
                  value={activeProfile.animation}
                  onChange={(e) =>
                    updateProfile((p) => ({
                      ...p,
                      animation: e.target.value as HeroBackgroundAnimation,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
                >
                  <option value="none">بدون حركة</option>
                  <option value="subtle_zoom">تقريب وتباعد ناعم</option>
                  <option value="slow_pan">تحريك سينمائي بطيء</option>
                  <option value="pulse_glow">توهج وتنفس هادئ</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  لون نصوص الواجهة
                </label>
                <select
                  value={activeProfile.textTheme}
                  onChange={(e) =>
                    updateProfile((p) => ({
                      ...p,
                      textTheme: e.target.value as HeroTextTheme,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
                >
                  <option value="auto">تلقائي ذكي حسب التباين</option>
                  <option value="light">نصوص بيضاء (للخلفيات الداكنة)</option>
                  <option value="dark">نصوص داكنة (للخلفيات الفاتحة)</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Live Preview Column */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-slate-700" />
                <span className="font-display text-sm font-extrabold text-slate-900">
                  معاينة حية قبل النشر
                </span>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>سطح المكتب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>الهاتف</span>
                </button>
              </div>
            </div>

            {/* Preview Frame */}
            <div className="flex justify-center bg-slate-100 rounded-xl p-3 border border-slate-200/80">
              <div
                className={`relative overflow-hidden rounded-xl border transition-all duration-300 ${
                  previewDevice === 'mobile' ? 'w-full max-w-[340px]' : 'w-full'
                } ${
                  !previewIsLight
                    ? 'bg-slate-950 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <HeroBackgroundLayer
                  config={draft}
                  viewportOverride={previewDevice}
                  headline={settings.hero_title || 'دليلك للإعلانات والفرص والخدمات'}
                />

                <div
                  className={`relative z-10 ${
                    previewDevice === 'mobile' ? 'px-4 py-7' : 'px-5 py-9'
                  }`}
                >
                  <div className={`space-y-2 ${alignTextClass}`}>
                    <h3
                      className={`font-display font-extrabold leading-tight ${
                        previewDevice === 'mobile' ? 'text-lg' : 'text-xl'
                      } ${!previewIsLight ? 'text-white' : 'text-slate-900'}`}
                    >
                      {settings.hero_title || 'دليلك للإعلانات والفرص والخدمات'}
                    </h3>
                    <p
                      className={`leading-relaxed line-clamp-3 ${
                        previewDevice === 'mobile' ? 'text-[11px]' : 'text-xs'
                      } ${!previewIsLight ? 'text-slate-100' : 'text-slate-600'}`}
                    >
                      {settings.hero_subtitle ||
                        'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد بواجهة عربية سريعة ومحدثة باستمرار.'}
                    </p>
                  </div>

                  {/* Mock Search Box Matching Live Hero Layout */}
                  <div
                    className={`mt-5 rounded-xl p-2 border grid grid-cols-2 gap-1.5 text-[11px] text-slate-800 ${
                      !previewIsLight
                        ? 'bg-white/95 border-white/40 shadow-lg'
                        : 'bg-[#F1F5F9] border-slate-200'
                    }`}
                  >
                    <div className="col-span-2 h-8 px-2.5 rounded-lg bg-white border border-slate-200 flex items-center gap-1.5 text-slate-400">
                      <Search className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">ابحث عن إعلان، وظيفة، متجر...</span>
                    </div>
                    <div className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 flex items-center text-slate-700 font-medium">
                      كل التصنيفات
                    </div>
                    <div className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 flex items-center text-slate-700 font-medium">
                      كل المدن
                    </div>
                    <div className="col-span-2 h-8 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center">
                      بحث
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed bg-slate-50 rounded-xl p-3 border border-slate-200/70">
              <Sparkles className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              <span>
                يُطبق نظام الحفاظ على وضوح النصوص وتفاعل نموذج البحث فوق الخلفية تلقائياً، مع دعم التشغيل الصامت المتكرر للفيديو بدون أزرار تحكم في الصفحة العامة واحترام تفضيل تقليل الحركة.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
