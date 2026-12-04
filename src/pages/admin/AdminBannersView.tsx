import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  Image as ImageIcon,
  Video,
  Upload,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  Banner,
  BannerMediaType,
  BannerPlacement,
  BannerSizePreset,
  DeviceTarget,
} from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch, uploadAdminVideo } from '../../lib/adminApi.ts';
import { BANNER_PLACEMENT_LABELS, BANNER_SIZE_LABELS, formatArabicDate } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import {
  AdminPageHeader,
  EmptyState,
  FormStepper,
  LoadingState,
  type StepDefinition,
} from '../../components/admin/ui/index.ts';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import type { AdminNavIntent } from './AdminPanel.tsx';

function isBannerVideo(b: Pick<Banner, 'mediaType' | 'imageUrl'>): boolean {
  if (b.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(b.imageUrl || '');
}

const BANNER_WIZARD_STEPS: StepDefinition[] = [
  { key: 'type', label: 'نوع البنر', shortLabel: 'النوع' },
  { key: 'media', label: 'الوسائط والرفع', shortLabel: 'الوسائط' },
  { key: 'placement', label: 'موضع الظهور والأجهزة', shortLabel: 'الموضع' },
  { key: 'size', label: 'القياس والأبعاد', shortLabel: 'القياس' },
  { key: 'schedule', label: 'الجدولة والتفعيل', shortLabel: 'الجدولة' },
  { key: 'content', label: 'النصوص والرابط', shortLabel: 'النصوص' },
  { key: 'review', label: 'المعاينة والحفظ', shortLabel: 'الحفظ' },
];

export function AdminBannersView({ navIntent }: { navIntent?: AdminNavIntent | null }) {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();
  const videoFileRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [isDirty, setIsDirty] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<BannerMediaType>('image');
  const [imageUrl, setImageUrl] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [placement, setPlacement] = useState<BannerPlacement>('home_hero');
  const [deviceTarget, setDeviceTarget] = useState<DeviceTarget>('all');
  const [bannerSize, setBannerSize] = useState<BannerSizePreset>('default');
  const [customWidth, setCustomWidth] = useState('100%');
  const [customHeight, setCustomHeight] = useState('340');
  const [customHeightMobile, setCustomHeightMobile] = useState('220');
  const [allowSound, setAllowSound] = useState(true);
  const [startAt, setStartAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);

  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(showForm && isDirty);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: Banner[] }>('/api/admin/banners', getFreshToken);
      setItems(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب البنرات', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toDateInput = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const openNew = useCallback(() => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setMediaType('image');
    setImageUrl('');
    setTargetUrl('');
    setPlacement('home_hero');
    setDeviceTarget('all');
    setBannerSize('default');
    setCustomWidth('100%');
    setCustomHeight('340');
    setCustomHeightMobile('220');
    setAllowSound(true);
    setStartAt('');
    setExpiresAt('');
    setIsActive(true);
    setSortOrder(items.length + 1);
    setStepIndex(0);
    setIsDirty(false);
    setShowForm(true);
  }, [items.length]);

  useEffect(() => {
    if (navIntent?.openCreate) {
      openNew();
    }
  }, [navIntent, openNew]);

  const openEdit = (b: Banner) => {
    setEditing(b);
    setTitle(b.title || '');
    setDescription(b.description || '');
    setMediaType(isBannerVideo(b) ? 'video' : 'image');
    setImageUrl(b.imageUrl);
    setTargetUrl(b.targetUrl || '');
    setPlacement(b.placement);
    setDeviceTarget(b.deviceTarget);
    setBannerSize((b.bannerSize as BannerSizePreset) || 'default');
    setCustomWidth(b.customWidth || '100%');
    setCustomHeight(b.customHeight != null ? String(b.customHeight) : '340');
    setCustomHeightMobile(b.customHeightMobile != null ? String(b.customHeightMobile) : '220');
    setAllowSound(b.allowSound !== false);
    setStartAt(toDateInput(b.startAt));
    setExpiresAt(toDateInput(b.expiresAt));
    setIsActive(b.isActive);
    setSortOrder(b.sortOrder);
    setStepIndex(0);
    setIsDirty(false);
    setShowForm(true);
  };

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const handleCloseForm = async () => {
    const ok = await confirmDiscardIfDirty();
    if (ok) {
      setShowForm(false);
      setIsDirty(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const url = await uploadAdminVideo(file, getFreshToken);
      setImageUrl(url);
      markDirty();
      showToast('تم رفع فيديو البنر بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الفيديو', 'error');
    } finally {
      setUploadingVideo(false);
      if (videoFileRef.current) videoFileRef.current.value = '';
    }
  };

  const handleNextStep = () => {
    if (stepIndex === 1 && !imageUrl.trim()) {
      showToast('يرجى رفع أو إدخال رابط الصورة أو الفيديو أولاً', 'error');
      return;
    }
    setStepIndex((s) => Math.min(s + 1, BANNER_WIZARD_STEPS.length - 1));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!imageUrl.trim()) {
      setStepIndex(1);
      showToast('وسائط البنر (صورة أو فيديو) مطلوبة', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        mediaType,
        imageUrl: imageUrl.trim(),
        targetUrl: targetUrl.trim() || null,
        placement,
        deviceTarget,
        bannerSize,
        customWidth: bannerSize === 'custom' ? customWidth.trim() || '100%' : null,
        customHeight: bannerSize === 'custom' && customHeight ? Number(customHeight) : null,
        customHeightMobile:
          bannerSize === 'custom' && customHeightMobile ? Number(customHeightMobile) : null,
        allowSound,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
        sortOrder: Number(sortOrder) || 0,
      };
      if (editing) {
        await adminFetch(`/api/admin/banners/${editing.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم تحديث البنر بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/banners', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة البنر بنجاح', 'success');
      }
      setIsDirty(false);
      setShowForm(false);
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ البنر', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (b: Banner) => {
    try {
      await adminFetch(`/api/admin/banners/${b.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({
          title: b.title || '',
          description: b.description || null,
          mediaType: isBannerVideo(b) ? 'video' : 'image',
          imageUrl: b.imageUrl,
          targetUrl: b.targetUrl || null,
          placement: b.placement,
          deviceTarget: b.deviceTarget,
          bannerSize: b.bannerSize || 'default',
          customWidth: b.customWidth || null,
          customHeight: b.customHeight ?? null,
          customHeightMobile: b.customHeightMobile ?? null,
          allowSound: b.allowSound !== false,
          startAt: b.startAt,
          expiresAt: b.expiresAt,
          isActive: !b.isActive,
          sortOrder: b.sortOrder,
        }),
      });
      showToast(b.isActive ? 'تم إيقاف البنر مؤقتاً' : 'تم تفعيل البنر', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث حالة البنر', 'error');
    }
  };

  const handleDelete = async (b: Banner) => {
    const ok = await confirm({
      title: 'حذف البنر',
      message: `هل تريد حذف البنر «${b.title || 'بنر بدون عنوان'}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/banners/${b.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف البنر', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف البنر', 'error');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="إدارة البنرات والنوافذ المنبثقة"
        description="إضافة بنرات صور أو فيديو، رول أب، ونوافذ منبثقة (Pop-ups) عبر معالج خطوة بخطوة مع التحكم الكامل بالقياس والموضع."
        actions={
          <button
            type="button"
            onClick={openNew}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة بنر جديد</span>
          </button>
        }
      />

      <div className="bg-[#F1F5F9] border border-slate-200 rounded-2xl p-3.5 sm:p-4 text-xs text-slate-700 leading-relaxed">
        <strong className="text-slate-900">موضع البنر أسفل النص الرئيسي أو النافذة المنبثقة:</strong>{' '}
        لتغيير البنر أسفل نص{' '}
        <span className="font-bold text-slate-900">«دليلك للإعلانات والفرص والخدمات»</span> اختر موضع{' '}
        <span className="font-bold text-slate-900">«البنر أسفل نص...»</span>، ولعرض إعلان منبثق لزوار
        المنصة اختر <span className="font-bold text-slate-900">«نافذة منبثقة (Pop-up)»</span>.
      </div>

      {loading ? (
        <LoadingState rows={4} variant="cards" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="لا توجد بنرات مسجلة بعد"
          description="أضف أول بنر ترويجي صورة أو فيديو لعرضه في الصفحة الرئيسية أو صفحة العروض."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة بنر</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((b) => {
            const videoMode = isBannerVideo(b);
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/6] bg-slate-100 relative">
                  {videoMode ? (
                    <video
                      src={b.imageUrl}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={b.imageUrl}
                      alt={b.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 text-slate-900 text-[11px] font-bold border border-slate-200">
                    {videoMode ? <Video className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                    <span>{videoMode ? 'فيديو' : 'صورة'}</span>
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">
                      {BANNER_PLACEMENT_LABELS[b.placement]}
                    </span>
                    <span className={b.isActive ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                      {b.isActive ? 'مفعل' : 'متوقف'}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm">
                    {b.title?.trim() || 'بنر مرئي بدون كتابة'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    الحجم: {BANNER_SIZE_LABELS[b.bannerSize || 'default']} · الجهاز:{' '}
                    {b.deviceTarget === 'all' ? 'الكل' : b.deviceTarget === 'desktop' ? 'كمبيوتر' : 'هاتف'}
                    {videoMode ? (b.allowSound !== false ? ' · بصوت اختياري' : ' · صامت') : ''}
                    {b.expiresAt ? ` · ينتهي ${formatArabicDate(b.expiresAt)}` : ''}
                  </div>
                  <div className="mt-auto pt-2.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(b)}
                      className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-bold ${
                        b.isActive
                          ? 'bg-[#F8FAFC] border-slate-200 text-slate-700'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      }`}
                    >
                      {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{b.isActive ? 'إيقاف' : 'تفعيل'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-slate-900 text-xs font-bold text-white"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 7-Step Guided Banner Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 shadow-2xl w-full max-w-3xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 bg-slate-50/70 shrink-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                    {editing ? 'تعديل البنر' : 'إضافة بنر جديد'}
                  </h3>
                  {isDirty && (
                    <span className="text-[11px] font-bold text-amber-700">توجد تعديلات غير محفوظة</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-200/60 flex items-center justify-center"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FormStepper
                steps={BANNER_WIZARD_STEPS}
                currentStep={stepIndex}
                allowFreeNavigation={Boolean(editing)}
                onStepSelect={(idx) => setStepIndex(idx)}
              />
            </div>

            {/* Modal Step Content */}
            <form onSubmit={handleSave} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
              {/* STEP 1: Media Type */}
              {stepIndex === 0 && (
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-700">اختر نوع وسائط البنر *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setMediaType('image');
                      }}
                      className={`p-4 rounded-2xl border text-right flex items-center gap-3 transition-all min-h-[76px] ${
                        mediaType === 'image'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <ImageIcon className="w-6 h-6 shrink-0" />
                      <div>
                        <div className="font-display text-sm font-extrabold">بنر صورة (أو GIF)</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            mediaType === 'image' ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          مناسب للعروض والشرائح السريعة والبنرات الثابتة
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setMediaType('video');
                      }}
                      className={`p-4 rounded-2xl border text-right flex items-center gap-3 transition-all min-h-[76px] ${
                        mediaType === 'video'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <Video className="w-6 h-6 shrink-0" />
                      <div>
                        <div className="font-display text-sm font-extrabold">بنر فيديو تفاعلي</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            mediaType === 'video' ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          تشغيل تلقائي متكرر مع خيار زر الصوت للعميل
                        </div>
                      </div>
                    </button>
                  </div>

                  {mediaType === 'video' && (
                    <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowSound}
                        onChange={(e) => {
                          markDirty();
                          setAllowSound(e.target.checked);
                        }}
                      />
                      <span>إتاحة زر تشغيل الصوت فوق الفيديو للعملاء</span>
                    </label>
                  )}
                </div>
              )}

              {/* STEP 2: Media Upload */}
              {stepIndex === 1 && (
                <div className="space-y-4">
                  {mediaType === 'image' ? (
                    <ImageUploadField
                      label="صورة البنر *"
                      value={imageUrl}
                      onChange={(url) => {
                        markDirty();
                        setImageUrl(url);
                      }}
                    />
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-xs font-bold text-slate-700">
                        ملف أو رابط الفيديو *
                      </label>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          required
                          value={imageUrl}
                          onChange={(e) => {
                            markDirty();
                            setImageUrl(e.target.value);
                          }}
                          placeholder="رابط فيديو MP4 / WebM أو ارفع فيديو من جهازك"
                          className="flex-1 h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-slate-900 focus:outline-none"
                        />
                        <input
                          ref={videoFileRef}
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,video/ogg"
                          onChange={handleVideoUpload}
                          className="hidden"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={uploadingVideo}
                            onClick={() => videoFileRef.current?.click()}
                            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
                          >
                            {uploadingVideo ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Upload className="w-4 h-4" />
                            )}
                            <span>{uploadingVideo ? 'جاري الرفع...' : 'رفع فيديو'}</span>
                          </button>
                          {imageUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                markDirty();
                                setImageUrl('');
                              }}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 flex items-center justify-center"
                              aria-label="إزالة الفيديو"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        الصيغ المدعومة: MP4, WebM, MOV, OGG بحد أقصى 45 ميجابايت.
                      </p>
                      {imageUrl && (
                        <div className="w-full sm:w-72 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                          <video
                            src={imageUrl}
                            controls
                            muted
                            loop
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: Placement & Device Target */}
              {stepIndex === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">مكان الظهور</label>
                    <select
                      value={placement}
                      onChange={(e) => {
                        markDirty();
                        setPlacement(e.target.value as BannerPlacement);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    >
                      {Object.entries(BANNER_PLACEMENT_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الجهاز المستهدف
                    </label>
                    <select
                      value={deviceTarget}
                      onChange={(e) => {
                        markDirty();
                        setDeviceTarget(e.target.value as DeviceTarget);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    >
                      <option value="all">جميع الأجهزة</option>
                      <option value="desktop">الكمبيوتر فقط</option>
                      <option value="mobile">الهاتف فقط</option>
                    </select>
                  </div>
                </div>
              )}

              {/* STEP 4: Size & Custom Dimensions */}
              {stepIndex === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      مقاس وحجم البنر
                    </label>
                    <select
                      value={bannerSize}
                      onChange={(e) => {
                        markDirty();
                        setBannerSize(e.target.value as BannerSizePreset);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    >
                      {Object.entries(BANNER_SIZE_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>

                  {bannerSize === 'custom' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          العرض (مثال: 100% أو 960px)
                        </label>
                        <input
                          type="text"
                          value={customWidth}
                          onChange={(e) => {
                            markDirty();
                            setCustomWidth(e.target.value);
                          }}
                          placeholder="100%"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          الارتفاع للكمبيوتر (px)
                        </label>
                        <input
                          type="number"
                          min={60}
                          max={1600}
                          value={customHeight}
                          onChange={(e) => {
                            markDirty();
                            setCustomHeight(e.target.value);
                          }}
                          placeholder="340"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          الارتفاع للهاتف (px)
                        </label>
                        <input
                          type="number"
                          min={60}
                          max={1200}
                          value={customHeightMobile}
                          onChange={(e) => {
                            markDirty();
                            setCustomHeightMobile(e.target.value);
                          }}
                          placeholder="220"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 5: Schedule & Activation */}
              {stepIndex === 4 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        تاريخ بداية الظهور (اختياري)
                      </label>
                      <input
                        type="datetime-local"
                        value={startAt}
                        onChange={(e) => {
                          markDirty();
                          setStartAt(e.target.value);
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        تاريخ انتهاء الظهور (اختياري)
                      </label>
                      <input
                        type="datetime-local"
                        value={expiresAt}
                        onChange={(e) => {
                          markDirty();
                          setExpiresAt(e.target.value);
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        ترتيب الظهور
                      </label>
                      <input
                        type="number"
                        value={sortOrder}
                        onChange={(e) => {
                          markDirty();
                          setSortOrder(Number(e.target.value));
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={(e) => {
                            markDirty();
                            setIsActive(e.target.checked);
                          }}
                        />
                        <span>البنر مفعل وظاهر</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 6: Optional Texts & Target Link */}
              {stepIndex === 5 && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 text-xs text-slate-600">
                    يمكنك ترك العنوان والوصف فارغين للحصول على بنر مرئي صافي بدون أي كتابة.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        العنوان (اختياري)
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => {
                          markDirty();
                          setTitle(e.target.value);
                        }}
                        placeholder="اتركه فارغاً لبنر صافي بدون نصوص"
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        الرابط عند الضغط (اختياري)
                      </label>
                      <input
                        type="text"
                        value={targetUrl}
                        onChange={(e) => {
                          markDirty();
                          setTargetUrl(e.target.value);
                        }}
                        placeholder="/offers أو /ads أو https://..."
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      وصف مختصر (اختياري)
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => {
                        markDirty();
                        setDescription(e.target.value);
                      }}
                      placeholder="اختياري — يُخفى تلقائياً عند تركه فارغاً"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* STEP 7: Final Preview */}
              {stepIndex === 6 && (
                <div className="space-y-4">
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/6] relative">
                    {mediaType === 'video' ? (
                      <video
                        src={imageUrl}
                        muted
                        loop
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <SafeImage src={imageUrl} alt={title} className="w-full h-full object-cover" />
                    )}
                    {(title.trim() || description.trim()) && (
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/20 to-transparent p-4 flex flex-col justify-end text-white">
                        {title.trim() && (
                          <div className="font-display text-base font-extrabold">{title}</div>
                        )}
                        {description.trim() && (
                          <div className="text-xs text-slate-200 mt-0.5">{description}</div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">النوع:</span>
                      <span className="font-bold text-slate-900">
                        {mediaType === 'video' ? 'فيديو' : 'صورة'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">الموضع:</span>
                      <span className="font-bold text-slate-900">
                        {BANNER_PLACEMENT_LABELS[placement]}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">المقاس:</span>
                      <span className="font-bold text-slate-900">
                        {BANNER_SIZE_LABELS[bannerSize]}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">الحالة:</span>
                      <span className="font-bold text-slate-900">
                        {isActive ? 'مفعل' : 'متوقف'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </form>

            {/* Footer */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4">
              {stepIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                >
                  إلغاء
                </button>
              )}

              <div className="flex items-center gap-2">
                {editing && stepIndex < BANNER_WIZARD_STEPS.length - 1 && (
                  <button
                    type="button"
                    disabled={saving || uploadingVideo}
                    onClick={() => handleSave()}
                    className="hidden sm:inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'جاري الحفظ...' : 'حفظ سريع'}</span>
                  </button>
                )}

                {stepIndex < BANNER_WIZARD_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center justify-center gap-1.5 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                  >
                    <span>التالي</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving || uploadingVideo}
                    onClick={() => handleSave()}
                    className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'جاري الحفظ...' : 'حفظ البنر'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
