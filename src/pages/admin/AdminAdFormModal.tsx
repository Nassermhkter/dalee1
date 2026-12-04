import React, { useEffect, useState } from 'react';
import { X, Eye, Save, Plus, Trash2, Loader2, ArrowRight, ArrowLeft } from 'lucide-react';
import { AdStatus, AdType, Advertisement, Category } from '../../types/daleel.ts';
import { AD_TYPE_LABELS, CURRENCY_OPTIONS, formatPrice } from '../../lib/format.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch, uploadAdminImage } from '../../lib/adminApi.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { FormStepper, type StepDefinition } from '../../components/admin/ui/index.ts';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';

function toLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

const AD_WIZARD_STEPS: StepDefinition[] = [
  { key: 'basic', label: 'المعلومات الأساسية', shortLabel: 'الأساسية' },
  { key: 'details', label: 'التفاصيل المخصصة', shortLabel: 'التفاصيل' },
  { key: 'pricing', label: 'السعر والجدولة والحالة', shortLabel: 'السعر والمدة' },
  { key: 'contact', label: 'الموقع والتواصل', shortLabel: 'التواصل' },
  { key: 'media', label: 'الصور والمعاينة والنشر', shortLabel: 'الصور والنشر' },
];

export function AdminAdFormModal({
  adId,
  categories,
  onClose,
  onSaved,
}: {
  adId: number | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { getFreshToken } = useAuth();
  const { cities, settings } = usePlatform();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(Boolean(adId));
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [isDirty, setIsDirty] = useState(false);

  const [advertisementType, setAdvertisementType] = useState<AdType>('general');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mainImage, setMainImage] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [hasPriceValue, setHasPriceValue] = useState<'yes' | 'no'>('yes');
  const [price, setPrice] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [currency, setCurrency] = useState(settings.default_currency || 'ر.ي');
  const [city, setCity] = useState('');
  const [location, setLocation] = useState('');
  const [advertiserName, setAdvertiserName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<AdStatus>('active');
  const [sortOrder, setSortOrder] = useState(0);

  const [startAt, setStartAt] = useState(() => toLocalDatetimeInput(new Date().toISOString()));
  const [expiryMode, setExpiryMode] = useState<'days' | 'manual' | 'none'>('days');
  const [durationDays, setDurationDays] = useState('14');
  const [expiresAt, setExpiresAt] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, any>>({});

  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!adId) return;
    let active = true;
    setLoading(true);
    adminFetch<{ ad: Advertisement; galleryImages: string[] }>(
      `/api/admin/ads/${adId}`,
      getFreshToken
    )
      .then((res) => {
        if (!active) return;
        const a = res.ad;
        setAdvertisementType(a.advertisementType);
        setCategoryId(a.categoryId);
        setTitle(a.title);
        setDescription(a.description);
        setMainImage(a.mainImage || '');
        setGalleryImages(res.galleryImages || []);
        setPrice(a.price ?? '');
        setOldPrice(a.oldPrice ?? '');
        setHasPriceValue(a.price !== null && a.price !== undefined && a.price !== '' ? 'yes' : 'no');
        setCurrency(a.currency || settings.default_currency || 'ر.ي');
        setCity(a.city || '');
        setLocation(a.location || '');
        setAdvertiserName(a.advertiserName || '');
        setContactPhone(a.contactPhone || '');
        setWhatsapp(a.whatsapp || '');
        setExternalUrl(a.externalUrl || '');
        setIsFeatured(a.isFeatured);
        setStatus(a.status);
        setSortOrder(a.sortOrder ?? 0);
        setStartAt(toLocalDatetimeInput(a.startAt));
        if (a.expiresAt) {
          setExpiryMode('manual');
          setExpiresAt(toLocalDatetimeInput(a.expiresAt));
        } else {
          setExpiryMode('none');
          setExpiresAt('');
        }
        setCustomFields(a.customFields || {});
        setIsDirty(false);
      })
      .catch((err) => {
        showToast(err?.message || 'تعذر تحميل بيانات الإعلان', 'error');
        onClose();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adId, getFreshToken, onClose, settings.default_currency, showToast]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const setCF = (key: string, val: string) => {
    markDirty();
    setCustomFields((prev) => ({ ...prev, [key]: val }));
  };

  const handleRequestClose = async () => {
    const ok = await confirmDiscardIfDirty();
    if (ok) onClose();
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const uploaded: string[] = [];
      for (const f of Array.from(files)) {
        const url = await uploadAdminImage(f, getFreshToken);
        uploaded.push(url);
      }
      setGalleryImages((prev) => [...prev, ...uploaded]);
      markDirty();
      showToast('تم رفع صور المعرض بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع إحدى الصور', 'error');
    }
    e.target.value = '';
  };

  const validateCurrentStep = (): boolean => {
    if (stepIndex === 0) {
      if (title.trim().length < 3) {
        showToast('يرجى إدخال عنوان الإعلان (3 أحرف على الأقل)', 'error');
        return false;
      }
      if (description.trim().length < 10) {
        showToast('يرجى كتابة وصف واضح للإعلان (10 أحرف على الأقل)', 'error');
        return false;
      }
    }
    if (stepIndex === 2 && expiryMode === 'manual' && !expiresAt) {
      showToast('يرجى تحديد تاريخ ووقت انتهاء الإعلان', 'error');
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateCurrentStep()) return;
    setStepIndex((s) => Math.min(s + 1, AD_WIZARD_STEPS.length - 1));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (title.trim().length < 3) {
      setStepIndex(0);
      showToast('يرجى إدخال عنوان الإعلان (3 أحرف على الأقل)', 'error');
      return;
    }
    if (description.trim().length < 10) {
      setStepIndex(0);
      showToast('يرجى كتابة وصف للإعلان (10 أحرف على الأقل)', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        advertisementType,
        categoryId: Number(categoryId),
        title: title.trim(),
        description: description.trim(),
        mainImage: mainImage || null,
        galleryImages,
        price: hasPriceValue === 'yes' && price !== '' ? Number(price) : null,
        oldPrice: hasPriceValue === 'yes' && oldPrice !== '' ? Number(oldPrice) : null,
        currency,
        city: city || null,
        location: location || null,
        advertiserName: advertiserName || null,
        contactPhone: contactPhone || null,
        whatsapp: whatsapp || null,
        externalUrl: externalUrl || null,
        customFields,
        isFeatured,
        status,
        sortOrder: Number(sortOrder) || 0,
        startAt: startAt ? new Date(startAt).toISOString() : new Date().toISOString(),
        expiresAt:
          expiryMode === 'manual' && expiresAt ? new Date(expiresAt).toISOString() : null,
        durationDays: expiryMode === 'days' ? Number(durationDays) || 14 : null,
      };

      const url = adId ? `/api/admin/ads/${adId}` : '/api/admin/ads';
      const method = adId ? 'PATCH' : 'POST';
      const res = await adminFetch<{ message: string }>(url, getFreshToken, {
        method,
        body: JSON.stringify(payload),
      });
      setIsDirty(false);
      showToast(res.message || 'تم حفظ الإعلان بنجاح', 'success');
      onSaved();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعلان', 'error');
    } finally {
      setSaving(false);
    }
  };

  const selectedCategoryName = categories.find((c) => c.id === Number(categoryId))?.name || '';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 shadow-2xl w-full max-w-4xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 bg-slate-50/70 shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                {adId ? 'تعديل الإعلان' : 'إضافة إعلان جديد'}
              </h2>
              {isDirty && (
                <span className="text-[11px] font-bold text-amber-700">توجد تعديلات غير محفوظة</span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                  previewMode
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{previewMode ? 'التحرير' : 'معاينة'}</span>
              </button>
              <button
                type="button"
                onClick={handleRequestClose}
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 flex items-center justify-center"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {!loading && !previewMode && (
            <FormStepper
              steps={AD_WIZARD_STEPS}
              currentStep={stepIndex}
              allowFreeNavigation={Boolean(adId)}
              onStepSelect={(idx) => setStepIndex(idx)}
            />
          )}
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-12 flex items-center justify-center flex-1">
            <Loader2 className="w-7 h-7 animate-spin text-slate-900" />
          </div>
        ) : previewMode ? (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-semibold text-amber-900">
              معاينة شكل الإعلان قبل الحفظ والنشر
            </div>
            <div className="aspect-[16/7] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <SafeImage
                src={mainImage}
                alt={title || 'معاينة'}
                fallbackLabel={title || 'بدون صورة'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                {AD_TYPE_LABELS[advertisementType]} {selectedCategoryName ? `· ${selectedCategoryName}` : ''}{' '}
                {city ? `· ${city}` : ''}
              </div>
              <h3 className="font-display text-2xl font-extrabold text-slate-900">
                {title || 'عنوان الإعلان'}
              </h3>
              {hasPriceValue === 'yes' && price && (
                <div className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatPrice(price, currency)}
                </div>
              )}
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pt-2">
                {description || 'وصف الإعلان سيظهر هنا...'}
              </p>
            </div>
          </div>
        ) : (
          <form
            id="admin-ad-form"
            onSubmit={handleSubmit}
            className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5"
          >
            {/* STEP 1: Basic Information */}
            {stepIndex === 0 && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">نوع الإعلان *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {(Object.entries(AD_TYPE_LABELS) as Array<[AdType, string]>).map(
                      ([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            markDirty();
                            setAdvertisementType(key);
                          }}
                          className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                            advertisementType === key
                              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {advertisementType === 'job'
                        ? 'عنوان إعلان الوظيفة *'
                        : advertisementType === 'product'
                        ? 'اسم المنتج *'
                        : advertisementType === 'store'
                        ? 'اسم المتجر / الشركة *'
                        : advertisementType === 'service'
                        ? 'اسم الخدمة *'
                        : 'عنوان الإعلان *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => {
                        markDirty();
                        setTitle(e.target.value);
                      }}
                      placeholder="أدخل عنواناً واضحاً وجذاباً"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">التصنيف *</label>
                    <select
                      value={categoryId}
                      onChange={(e) => {
                        markDirty();
                        setCategoryId(Number(e.target.value));
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {advertisementType === 'job'
                      ? 'تفاصيل الوظيفة *'
                      : advertisementType === 'real_estate'
                      ? 'تفاصيل العقار *'
                      : 'التفاصيل والوصف *'}
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={description}
                    onChange={(e) => {
                      markDirty();
                      setDescription(e.target.value);
                    }}
                    placeholder="اكتب كافة التفاصيل المهمة للباحثين والعملاء..."
                    className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-slate-900 focus:outline-none leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* STEP 2: Type-Specific Custom Fields */}
            {stepIndex === 1 && (
              <div className="space-y-4">
                {advertisementType === 'job' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                    <div className="text-xs font-extrabold text-slate-900">حقول إعلان الوظيفة</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          المسمى الوظيفي
                        </label>
                        <input
                          type="text"
                          value={customFields.jobTitle || ''}
                          onChange={(e) => setCF('jobTitle', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          اسم الشركة أو الجهة
                        </label>
                        <input
                          type="text"
                          value={customFields.companyName || ''}
                          onChange={(e) => {
                            setCF('companyName', e.target.value);
                            setAdvertiserName(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">مكان العمل</label>
                        <input
                          type="text"
                          value={customFields.workLocation || ''}
                          onChange={(e) => setCF('workLocation', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          الراتب (إن وجد)
                        </label>
                        <input
                          type="text"
                          value={customFields.salary || ''}
                          onChange={(e) => setCF('salary', e.target.value)}
                          placeholder="مثال: 150,000 ر.ي أو 500 $"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">نوع الدوام</label>
                        <select
                          value={customFields.employmentType || ''}
                          onChange={(e) => setCF('employmentType', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        >
                          <option value="">اختر...</option>
                          <option value="دوام كامل">دوام كامل</option>
                          <option value="دوام جزئي">دوام جزئي</option>
                          <option value="عن بُعد">عن بُعد</option>
                          <option value="عمل مرن / تعاقد">عمل مرن / تعاقد</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">الخبرات</label>
                        <input
                          type="text"
                          value={customFields.experience || ''}
                          onChange={(e) => setCF('experience', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          المؤهلات المطلوبة
                        </label>
                        <input
                          type="text"
                          value={customFields.qualifications || ''}
                          onChange={(e) => setCF('qualifications', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          طريقة التقديم
                        </label>
                        <input
                          type="text"
                          value={customFields.applyMethod || ''}
                          onChange={(e) => setCF('applyMethod', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          رابط التقديم
                        </label>
                        <input
                          type="url"
                          value={customFields.applyLink || ''}
                          onChange={(e) => setCF('applyLink', e.target.value)}
                          placeholder="https://..."
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {advertisementType === 'product' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                    <div className="text-xs font-extrabold text-slate-900">حقول إعلان المنتج</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">حالة المنتج</label>
                        <select
                          value={customFields.productCondition || ''}
                          onChange={(e) => setCF('productCondition', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        >
                          <option value="">اختر...</option>
                          <option value="جديد">جديد</option>
                          <option value="مستعمل - كالجديد">مستعمل - كالجديد</option>
                          <option value="مستعمل">مستعمل</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">اسم المتجر</label>
                        <input
                          type="text"
                          value={customFields.storeName || ''}
                          onChange={(e) => {
                            setCF('storeName', e.target.value);
                            setAdvertiserName(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">رابط المنتج</label>
                        <input
                          type="url"
                          value={customFields.productLink || ''}
                          onChange={(e) => setCF('productLink', e.target.value)}
                          placeholder="https://..."
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {advertisementType === 'store' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                    <div className="text-xs font-extrabold text-slate-900">حقول إعلان المتجر</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">نوع النشاط</label>
                        <input
                          type="text"
                          value={customFields.businessType || ''}
                          onChange={(e) => setCF('businessType', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">العنوان</label>
                        <input
                          type="text"
                          value={customFields.address || ''}
                          onChange={(e) => {
                            setCF('address', e.target.value);
                            setLocation(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          روابط التواصل الاجتماعي للمتجر
                        </label>
                        <input
                          type="text"
                          value={customFields.socialLinksText || ''}
                          onChange={(e) => setCF('socialLinksText', e.target.value)}
                          placeholder="انستغرام / سناب / الموقع..."
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                    </div>
                    <ImageUploadField
                      label="صورة الغلاف للمتجر"
                      value={customFields.coverImage || ''}
                      onChange={(url) => setCF('coverImage', url)}
                    />
                  </div>
                )}

                {advertisementType === 'real_estate' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                    <div className="text-xs font-extrabold text-slate-900">حقول إعلان العقار</div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">نوع العقار</label>
                        <input
                          type="text"
                          value={customFields.propertyType || ''}
                          onChange={(e) => setCF('propertyType', e.target.value)}
                          placeholder="فيلا / شقة / أرض"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">نوع العملية</label>
                        <select
                          value={customFields.dealType || ''}
                          onChange={(e) => setCF('dealType', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        >
                          <option value="">اختر...</option>
                          <option value="بيع">بيع</option>
                          <option value="إيجار">إيجار</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">المساحة (م²)</label>
                        <input
                          type="text"
                          value={customFields.areaSqm || ''}
                          onChange={(e) => setCF('areaSqm', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">عدد الغرف</label>
                        <input
                          type="text"
                          value={customFields.rooms || ''}
                          onChange={(e) => setCF('rooms', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">الحمامات</label>
                        <input
                          type="text"
                          value={customFields.bathrooms || ''}
                          onChange={(e) => setCF('bathrooms', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {advertisementType === 'service' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                    <div className="text-xs font-extrabold text-slate-900">حقول إعلان الخدمة</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          اسم مقدم الخدمة
                        </label>
                        <input
                          type="text"
                          value={customFields.providerName || ''}
                          onChange={(e) => {
                            setCF('providerName', e.target.value);
                            setAdvertiserName(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">نطاق الخدمة</label>
                        <input
                          type="text"
                          value={customFields.serviceScope || ''}
                          onChange={(e) => setCF('serviceScope', e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {advertisementType === 'general' && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                    <div className="text-xs font-extrabold text-slate-900">ملاحظات إضافية (اختياري)</div>
                    <textarea
                      rows={3}
                      value={customFields.extraNotes || ''}
                      onChange={(e) => setCF('extraNotes', e.target.value)}
                      placeholder="أي ملاحظات أو شروط إضافية تود إضافتها للإعلان العام..."
                      className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: Pricing & Schedule & Status */}
            {stepIndex === 2 && (
              <div className="space-y-5">
                {/* Explicit Pricing Yes/No Choice */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <label className="text-xs font-extrabold text-slate-900">
                      هل تريد إضافة قيمة / سعر للإعلان؟
                    </label>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setHasPriceValue('yes');
                        }}
                        className={`px-3.5 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                          hasPriceValue === 'yes'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        نعم — إضافة قيمة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setHasPriceValue('no');
                          setPrice('');
                          setOldPrice('');
                        }}
                        className={`px-3.5 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                          hasPriceValue === 'no'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        لا — بدون قيمة
                      </button>
                    </div>
                  </div>

                  {hasPriceValue === 'yes' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {advertisementType === 'job' ? 'الراتب / القيمة' : 'السعر / القيمة'}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={price}
                          onChange={(e) => {
                            markDirty();
                            setPrice(e.target.value);
                          }}
                          placeholder="أدخل القيمة الرقمية"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          السعر السابق (اختياري)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={oldPrice}
                          onChange={(e) => {
                            markDirty();
                            setOldPrice(e.target.value);
                          }}
                          placeholder="اختياري"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">العملة</label>
                        <select
                          value={currency}
                          onChange={(e) => {
                            markDirty();
                            setCurrency(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:border-slate-900 focus:outline-none"
                        >
                          {CURRENCY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Schedule & Publishing Settings */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                  <div className="text-xs font-extrabold text-slate-900">
                    مدة الإعلان والنشر والعد التنازلي
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        تاريخ بداية النشر
                      </label>
                      <input
                        type="datetime-local"
                        value={startAt}
                        onChange={(e) => {
                          markDirty();
                          setStartAt(e.target.value);
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        تحديد تاريخ الانتهاء
                      </label>
                      <select
                        value={expiryMode}
                        onChange={(e) => {
                          markDirty();
                          setExpiryMode(e.target.value as 'days' | 'manual' | 'none');
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                      >
                        <option value="days">مدة بالأيام من تاريخ البداية</option>
                        <option value="manual">تحديد التاريخ والوقت يدوياً</option>
                        <option value="none">بدون تاريخ انتهاء</option>
                      </select>
                    </div>
                    {expiryMode === 'days' && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          عدد الأيام
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={durationDays}
                          onChange={(e) => {
                            markDirty();
                            setDurationDays(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                    )}
                    {expiryMode === 'manual' && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          تاريخ ووقت الانتهاء
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={expiresAt}
                          onChange={(e) => {
                            markDirty();
                            setExpiresAt(e.target.value);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">الحالة</label>
                      <select
                        value={status}
                        onChange={(e) => {
                          markDirty();
                          setStatus(e.target.value as AdStatus);
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                      >
                        <option value="active">نشر فوراً (نشط)</option>
                        <option value="draft">حفظ كمسودة</option>
                        <option value="paused">متوقف مؤقتاً</option>
                        <option value="archived">مؤرشف</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        ترتيب الظهور (الأصغر أولاً)
                      </label>
                      <input
                        type="number"
                        value={sortOrder}
                        onChange={(e) => {
                          markDirty();
                          setSortOrder(Number(e.target.value));
                        }}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isFeatured}
                          onChange={(e) => {
                            markDirty();
                            setIsFeatured(e.target.checked);
                          }}
                          className="rounded border-slate-300 text-slate-900"
                        />
                        <span>تحديد كإعلان مميز</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Location & Contact */}
            {stepIndex === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">المدينة</label>
                  <select
                    value={city}
                    onChange={(e) => {
                      markDirty();
                      setCity(e.target.value);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    <option value="">غير محددة</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الحي / الموقع التفصيلي
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => {
                      markDirty();
                      setLocation(e.target.value);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    اسم المعلن / الجهة
                  </label>
                  <input
                    type="text"
                    value={advertiserName}
                    onChange={(e) => {
                      markDirty();
                      setAdvertiserName(e.target.value);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم التواصل</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => {
                      markDirty();
                      setContactPhone(e.target.value);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    واتساب (بالصيغة الدولية)
                  </label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => {
                      markDirty();
                      setWhatsapp(e.target.value);
                    }}
                    placeholder="96777xxxxxxxx"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                {advertisementType === 'general' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الرابط الخارجي
                    </label>
                    <input
                      type="url"
                      value={externalUrl}
                      onChange={(e) => {
                        markDirty();
                        setExternalUrl(e.target.value);
                      }}
                      placeholder="https://..."
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: Images & Live Review */}
            {stepIndex === 4 && (
              <div className="space-y-5">
                <ImageUploadField
                  label={
                    advertisementType === 'store'
                      ? 'شعار المتجر / الصورة الرئيسية'
                      : advertisementType === 'job'
                      ? 'صورة الإعلان أو شعار الجهة'
                      : 'الصورة الرئيسية للإعلان'
                  }
                  value={mainImage}
                  onChange={(url) => {
                    markDirty();
                    setMainImage(url);
                  }}
                />

                {advertisementType !== 'job' && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">صور إضافية للمعرض</label>
                      <label className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-900 cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                        <span>رفع صور للمعرض</span>
                        <input
                          type="file"
                          multiple
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleGalleryUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {galleryImages.length > 0 && (
                      <div className="flex flex-wrap gap-2.5">
                        {galleryImages.map((gUrl, idx) => (
                          <div
                            key={idx}
                            className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200"
                          >
                            <SafeImage src={gUrl} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => {
                                markDirty();
                                setGalleryImages((prev) => prev.filter((_, i) => i !== idx));
                              }}
                              className="absolute top-1 left-1 bg-red-600 text-white rounded-md p-1"
                              aria-label="حذف الصورة"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Summary Preview Card */}
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                  <div className="text-xs font-extrabold text-slate-900">ملخص سريع قبل النشر</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 block">النوع:</span>
                      <span className="font-bold text-slate-900">
                        {AD_TYPE_LABELS[advertisementType]}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">التصنيف:</span>
                      <span className="font-bold text-slate-900">{selectedCategoryName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">السعر:</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {hasPriceValue === 'yes' && price ? formatPrice(price, currency) : 'بدون قيمة'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">الحالة:</span>
                      <span className="font-bold text-slate-900">
                        {status === 'active'
                          ? 'نشر فوراً'
                          : status === 'draft'
                          ? 'مسودة'
                          : status === 'paused'
                          ? 'متوقف'
                          : 'مؤرشف'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </form>
        )}

        {/* Fixed Wizard Footer Actions */}
        {!loading && !previewMode && (
          <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4">
            <div className="flex items-center gap-2">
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
                  onClick={handleRequestClose}
                  className="px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                >
                  إلغاء
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {adId && stepIndex < AD_WIZARD_STEPS.length - 1 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSubmit()}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ سريع'}</span>
                </button>
              )}

              {stepIndex < AD_WIZARD_STEPS.length - 1 ? (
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
                  disabled={saving}
                  onClick={() => handleSubmit()}
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'جاري الحفظ...' : adId ? 'حفظ التعديلات' : 'نشر وحفظ الإعلان'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
