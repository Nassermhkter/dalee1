import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  Loader2,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Save,
  AlertCircle,
  Send,
} from 'lucide-react';
import { AdType, Category, CustomerAdItem } from '../../types/daleel.ts';
import { AD_TYPE_LABELS, CURRENCY_OPTIONS } from '../../lib/format.ts';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { customerFetch, uploadCustomerImage } from '../../lib/customerApi.ts';
import { useCustomerAuth } from '../../context/CustomerAuthContext.tsx';

interface Props {
  editingAd: CustomerAdItem | null;
  categories: Category[];
  availableCredits: number;
  onClose: () => void;
  onSaved: () => void;
}

const STEPS = [
  { key: 'basic', label: 'المعلومات الأساسية' },
  { key: 'details', label: 'التفاصيل والسعر' },
  { key: 'contact', label: 'التواصل والصور' },
];

export function CustomerAdModal({
  editingAd,
  categories,
  availableCredits,
  onClose,
  onSaved,
}: Props) {
  const { cities, settings } = usePlatform();
  const { customer } = useCustomerAuth();
  const { showToast } = useToast();
  const mainImgRef = useRef<HTMLInputElement>(null);
  const galleryImgRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [advertisementType, setAdvertisementType] = useState<AdType>(
    editingAd?.advertisementType || 'general'
  );
  const [categoryId, setCategoryId] = useState<number>(
    editingAd?.categoryId || categories[0]?.id || 1
  );
  const [title, setTitle] = useState(editingAd?.title || '');
  const [description, setDescription] = useState(editingAd?.description || '');
  const [price, setPrice] = useState(editingAd?.price || '');
  const [oldPrice, setOldPrice] = useState(editingAd?.oldPrice || '');
  const [currency, setCurrency] = useState(
    editingAd?.currency || settings.default_currency || 'ر.س'
  );
  const [city, setCity] = useState(editingAd?.city || customer?.city || '');
  const [location, setLocation] = useState(editingAd?.location || '');
  const [advertiserName, setAdvertiserName] = useState(
    editingAd?.advertiserName || customer?.fullName || ''
  );
  const [contactPhone, setContactPhone] = useState(
    editingAd?.contactPhone || customer?.phone || ''
  );
  const [whatsapp, setWhatsapp] = useState(
    editingAd?.whatsapp || customer?.whatsapp || customer?.phone || ''
  );
  const [externalUrl, setExternalUrl] = useState(editingAd?.externalUrl || '');
  const [mainImage, setMainImage] = useState(editingAd?.mainImage || '');
  const [galleryImages, setGalleryImages] = useState<string[]>(
    editingAd?.galleryImages || []
  );
  const [customFields, setCustomFields] = useState<Record<string, any>>(
    editingAd?.customFields || {}
  );
  const [editNote, setEditNote] = useState('');

  const setCF = (key: string, val: string) => {
    setCustomFields((prev) => ({ ...prev, [key]: val }));
  };

  const handleMainImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMain(true);
    try {
      const { url } = await uploadCustomerImage(file, 'ads');
      setMainImage(url);
      showToast('تم رفع الصورة الرئيسية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر رفع الصورة', 'error');
    } finally {
      setUploadingMain(false);
      if (mainImgRef.current) mainImgRef.current.value = '';
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingGallery(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const { url } = await uploadCustomerImage(file, 'ads');
        uploaded.push(url);
      }
      setGalleryImages((prev) => [...prev, ...uploaded].slice(0, 8));
      showToast('تم رفع صور المعرض بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر رفع صور المعرض', 'error');
    } finally {
      setUploadingGallery(false);
      if (galleryImgRef.current) galleryImgRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 3) {
      setErrorMsg('يرجى كتابة عنوان واضح للإعلان (3 أحرف على الأقل)');
      setStep(0);
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg('يرجى كتابة وصف تفصيلي للإعلان (10 أحرف على الأقل)');
      setStep(0);
      return;
    }
    if (contactPhone.trim().length < 5) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح للتواصل');
      setStep(2);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        advertisementType,
        categoryId: Number(categoryId),
        mainImage: mainImage.trim() || null,
        galleryImages,
        price: price !== '' ? price : null,
        oldPrice: oldPrice !== '' ? oldPrice : null,
        currency,
        city: city.trim() || null,
        location: location.trim() || null,
        advertiserName: advertiserName.trim() || customer?.fullName || null,
        contactPhone: contactPhone.trim(),
        whatsapp: whatsapp.trim() || null,
        externalUrl: externalUrl.trim() || null,
        customFields,
        editNote: editNote.trim() || undefined,
      };

      const res = editingAd
        ? await customerFetch<{ message: string }>(`/api/customer/ads/${editingAd.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await customerFetch<{ message: string }>('/api/customer/ads', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      showToast(res.message || 'تم حفظ الإعلان بنجاح', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الإعلان، راجع الحقول وحاول مجدداً');
    } finally {
      setSaving(false);
    }
  };

  const editNumber = (editingAd?.customerEditCount || 0) + 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white shrink-0">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              {editingAd ? `تعديل الإعلان (${editNumber} من 2)` : 'إضافة إعلان جديد من رصيدك'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingAd
                ? 'بعد الحفظ سيُرسل الإعلان للمراجعة الإدارية دون خصم رصيد إضافي.'
                : `رصيدك المتاح حالياً: ${availableCredits} نقطة · تُحجز نقطة واحدة وتُخصم نهائياً عند الاعتماد.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center gap-2 shrink-0">
          {STEPS.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStep(idx)}
              className={`flex-1 py-2 px-2 rounded-xl text-xs font-bold transition-colors text-center ${
                step === idx
                  ? 'bg-slate-900 text-white'
                  : idx < step
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {idx + 1}. {s.label}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نوع الإعلان *
                  </label>
                  <select
                    value={advertisementType}
                    onChange={(e) => setAdvertisementType(e.target.value as AdType)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    {(Object.keys(AD_TYPE_LABELS) as AdType[]).map((t) => (
                      <option key={t} value={t}>
                        {AD_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    التصنيف *
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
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
                  عنوان الإعلان *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="اكتب عنواناً واضحاً ومختصراً يجذب الباحثين..."
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الوصف الكامل للإعلان *
                </label>
                <textarea
                  required
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اذكر كافة التفاصيل والمميزات والشروط بوضوح..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    السعر / الراتب (اختياري)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    السعر قبل الخصم (اختياري)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={oldPrice}
                    onChange={(e) => setOldPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    العملة
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Type-specific custom fields */}
              {advertisementType === 'job' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">المسمى الوظيفي</label>
                    <input
                      type="text"
                      value={customFields.jobTitle || ''}
                      onChange={(e) => setCF('jobTitle', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم الشركة / الجهة</label>
                    <input
                      type="text"
                      value={customFields.companyName || ''}
                      onChange={(e) => setCF('companyName', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">نوع الدوام</label>
                    <input
                      type="text"
                      value={customFields.employmentType || ''}
                      onChange={(e) => setCF('employmentType', e.target.value)}
                      placeholder="دوام كامل / جزئي / عن بعد"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">الخبرة المطلوبة</label>
                    <input
                      type="text"
                      value={customFields.experience || ''}
                      onChange={(e) => setCF('experience', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {advertisementType === 'real_estate' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">نوع العقار</label>
                    <input
                      type="text"
                      value={customFields.propertyType || ''}
                      onChange={(e) => setCF('propertyType', e.target.value)}
                      placeholder="شقة / فيلا / أرض / محل"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">نوع العرض</label>
                    <input
                      type="text"
                      value={customFields.dealType || ''}
                      onChange={(e) => setCF('dealType', e.target.value)}
                      placeholder="للبيع / للإيجار"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">المساحة (م²)</label>
                    <input
                      type="text"
                      value={customFields.areaSqm || ''}
                      onChange={(e) => setCF('areaSqm', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {advertisementType === 'product' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">حالة المنتج</label>
                    <input
                      type="text"
                      value={customFields.productCondition || ''}
                      onChange={(e) => setCF('productCondition', e.target.value)}
                      placeholder="جديد / مستعمل"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم المتجر / العلامة</label>
                    <input
                      type="text"
                      value={customFields.storeName || ''}
                      onChange={(e) => setCF('storeName', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {advertisementType === 'store' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">مجال النشاط التجاري</label>
                    <input
                      type="text"
                      value={customFields.businessType || ''}
                      onChange={(e) => setCF('businessType', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المتجر</label>
                    <input
                      type="text"
                      value={customFields.address || ''}
                      onChange={(e) => setCF('address', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {advertisementType === 'service' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">مقدم الخدمة</label>
                    <input
                      type="text"
                      value={customFields.providerName || ''}
                      onChange={(e) => setCF('providerName', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">نطاق الخدمة</label>
                    <input
                      type="text"
                      value={customFields.serviceScope || ''}
                      onChange={(e) => setCF('serviceScope', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {editingAd && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    ملاحظة سبب التعديل (اختياري للإدارة)
                  </label>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="مثال: تحديث السعر وإضافة صورة أوضح..."
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">المدينة</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  >
                    <option value="">اختر المدينة</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">العنوان التفصيلي / الحي</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المعلن</label>
                  <input
                    type="text"
                    value={advertiserName}
                    onChange={(e) => setAdvertiserName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف للتواصل *</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الواتساب</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">رابط خارجي (اختياري)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left"
                />
              </div>

              {/* Images Upload */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">الصورة الرئيسية للإعلان</div>
                    <div className="text-[11px] text-slate-500">تظهر في بطاقة الإعلان الرئيسية</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={mainImgRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleMainImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingMain}
                      onClick={() => mainImgRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                    >
                      {uploadingMain ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span>{mainImage ? 'تغيير الصورة' : 'رفع الصورة الرئيسية'}</span>
                    </button>
                    {mainImage && (
                      <button
                        type="button"
                        onClick={() => setMainImage('')}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-white border border-slate-200 text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                {mainImage && (
                  <img
                    src={mainImage}
                    alt="الصورة الرئيسية"
                    className="h-28 w-auto rounded-xl border border-slate-200 object-cover bg-white"
                  />
                )}

                <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-900">صور إضافية للمعرض (حتى 8 صور)</div>
                    </div>
                    <div>
                      <input
                        ref={galleryImgRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleGalleryUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingGallery}
                        onClick={() => galleryImgRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                      >
                        {uploadingGallery ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>إضافة صور للمعرض</span>
                      </button>
                    </div>
                  </div>

                  {galleryImages.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {galleryImages.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white">
                          <img src={url} alt="" className="w-full h-20 object-cover" />
                          <button
                            type="button"
                            onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                            className="absolute top-1 left-1 w-6 h-6 rounded-lg bg-slate-900/80 text-white flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <div>
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 px-5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold"
                >
                  <span>التالي</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={saving || uploadingMain || uploadingGallery}
                  className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingAd ? (
                    <Save className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {saving
                      ? 'جاري الحفظ...'
                      : editingAd
                      ? 'حفظ التعديل وإرسال للمراجعة'
                      : 'إرسال الإعلان للمراجعة'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
