import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MessageCircle,
  Phone,
  ShieldCheck,
  Send,
  Search,
  Upload,
  Loader2,
  X,
  ArrowUpLeft,
  Star,
  Clock,
  Layers,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Link } from '../../lib/router.tsx';
import {
  buildWhatsappUrl,
  formatArabicDateTime,
  REQUEST_STATUS_LABELS,
} from '../../lib/format.ts';
import { RequestStatus } from '../../types/daleel.ts';
import { SeoHead } from '../../components/common/SeoHead.tsx';

const AD_PACKAGES = [
  {
    name: 'الباقة الأساسية',
    desc: 'نشر الإعلان ضمن التصنيف المناسب مع تفاصيل التواصل الكاملة.',
  },
  {
    name: 'الباقة المميزة (أولوية عرض)',
    desc: 'أولوية ظهور في الصفحة الرئيسية وشارة إعلان مميز.',
  },
  {
    name: 'باقة المتاجر والشركات',
    desc: 'إبراز هوية المتجر أو الشركة مع روابط الموقع والخرائط.',
  },
  {
    name: 'باقة البنرات الترويجية',
    desc: 'مساحة بنر صورة أو فيديو في أقسام المنصة الحيوية.',
  },
];

const DURATION_OPTIONS = [7, 14, 30, 60, 90] as const;

interface TrackedRequestData {
  id: number;
  customerName: string;
  advertisementType: string;
  categoryName: string | null;
  packageName: string | null;
  durationDays: number | null;
  isFeatured: boolean;
  city: string | null;
  imageUrl: string | null;
  status: RequestStatus;
  adminNotes: string | null;
  convertedAdId: number | null;
  convertedAdSlug: string | null;
  convertedAdTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export function AdvertisePage() {
  const { settings, categories, cities } = usePlatform();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'create' | 'track'>('create');

  // Create form state
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [advertisementType, setAdvertisementType] = useState('منتج');
  const [categoryName, setCategoryName] = useState('');
  const [packageName, setPackageName] = useState(AD_PACKAGES[0].name);
  const [durationDays, setDurationDays] = useState<number>(30);
  const [isFeatured, setIsFeatured] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [requestDescription, setRequestDescription] = useState('');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{ requestNumber: number; phone: string } | null>(null);

  // Tracking state
  const [trackId, setTrackId] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedResult, setTrackedResult] = useState<TrackedRequestData | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  const whatsappHref = buildWhatsappUrl(
    settings.contact_whatsapp,
    'مرحباً إدارة منصة دليل، أرغب في طلب نشر إعلان جديد.'
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch('/api/public/ad-requests/upload-image', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذر رفع الصورة');
      setImageUrl(json.url);
      showToast('تم رفع صورة الإعلان المبدئية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الصورة', 'error');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const submittedPhone = phone.trim();
    try {
      const res = await fetch('/api/public/ad-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone: submittedPhone,
          whatsapp: whatsapp.trim() || null,
          email: email.trim() || null,
          city: city.trim() || null,
          advertisementType,
          categoryName: categoryName || null,
          packageName: packageName || null,
          durationDays,
          isFeatured,
          imageUrl: imageUrl || null,
          requestDescription,
          preferredContact,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذر إرسال الطلب');

      setSubmittedInfo({ requestNumber: json.requestNumber, phone: submittedPhone });
      setCustomerName('');
      setPhone('');
      setWhatsapp('');
      setEmail('');
      setCity('');
      setCategoryName('');
      setIsFeatured(false);
      setImageUrl('');
      setRequestDescription('');
      showToast(json.message, 'success');
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء إرسال الطلب', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const executeTrackLookup = async (idVal: string, phoneVal: string) => {
    const cleanId = idVal.trim().replace(/^#/, '');
    const cleanPhone = phoneVal.trim();
    if (!cleanId || !cleanPhone) {
      setTrackingError('يرجى إدخال رقم الطلب المرجعي ورقم الهاتف المرتبط بالطلب.');
      return;
    }
    setTrackingLoading(true);
    setTrackingError(null);
    setTrackedResult(null);
    try {
      const qs = new URLSearchParams({
        requestId: cleanId,
        phone: cleanPhone,
      });
      const res = await fetch(`/api/public/ad-requests/track?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'لم يتم العثور على طلب مطابق');
      setTrackedResult(json.request);
    } catch (err: any) {
      setTrackingError(err?.message || 'تعذر التحقق من حالة الطلب');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeTrackLookup(trackId, trackPhone);
  };

  const openTrackWithSubmitted = () => {
    if (!submittedInfo) return;
    const idStr = String(submittedInfo.requestNumber);
    const phoneStr = submittedInfo.phone;
    setTrackId(idStr);
    setTrackPhone(phoneStr);
    setMode('track');
    executeTrackLookup(idStr, phoneStr);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <SeoHead
        title="أعلن معنا"
        description="اطلب نشر إعلانك على منصة دليل (DALEEL) واختر الباقة والمدة وتابع حالة طلبك بسهولة."
      />

      {/* Header */}
      <div className="bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 sm:p-10 space-y-5">
        <div className="space-y-2.5">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
            أعلن معنا في منصة دليل
          </h1>
          <p className="text-slate-600 max-w-2xl text-sm sm:text-base leading-relaxed">
            للحفاظ على جودة وموثوقية المحتوى المنشور، تتم مراجعة ونشر جميع الإعلانات عبر إدارة
            المنصة. يمكنك إرسال طلب نشر متكامل مع الصورة والباقة والمدة أو متابعة حالة طلب سابق.
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="خيارات صفحة أعلن معنا"
          className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'create'}
            onClick={() => setMode('create')}
            className={`inline-flex items-center gap-2 px-4 sm:px-5 min-h-[42px] rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              mode === 'create'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>إرسال طلب إعلان جديد</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'track'}
            onClick={() => setMode('track')}
            className={`inline-flex items-center gap-2 px-4 sm:px-5 min-h-[42px] rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              mode === 'track'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>تتبع حالة طلب</span>
          </button>
        </div>

        {/* Link to Customer Packages & Self-Service Dashboard */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-slate-700">
            <strong className="text-slate-900">هل تفضل الاشتراك في باقة وإدارة إعلاناتك مباشرة؟</strong>{' '}
            اشترك في إحدى باقاتنا وارفع إعلاناتك من لوحة العميل الخاصة بك.
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/packages"
              className="px-4 min-h-[38px] inline-flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              تصفح الباقات
            </Link>
            <Link
              to="/dashboard"
              className="px-4 min-h-[38px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-900 text-xs font-bold"
            >
              حسابي ولوحة المعلن
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Sidebar: How it works + Packages preview + Direct contact */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              كيف يتم نشر إعلانك؟
            </h2>
            <ol className="space-y-4 text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <div>
                  <div className="font-bold text-slate-900">تحديد الباقة والتفاصيل</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختر التصنيف والباقة والمدة المقترحة وأرفق صورة الإعلان المبدئية.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <div>
                  <div className="font-bold text-slate-900">المراجعة والتواصل السريع</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تراجع الإدارة الطلب وتنسق معك عبر الواتساب أو الهاتف لتأكيد الاعتماد.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  3
                </span>
                <div>
                  <div className="font-bold text-slate-900">النشر ومتابعة الحالة</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تابع حالة طلبك برقم المرجع واحصل على رابط الإعلان المباشر فور نشره.
                  </p>
                </div>
              </li>
            </ol>

            {/* Quick Packages Summary */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Layers className="w-4 h-4 text-slate-600" />
                <span>الباقات المتوفرة</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {AD_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.name}
                    className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="font-bold text-slate-900">{pkg.name}</div>
                    <div className="text-slate-500 mt-0.5">{pkg.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-slate-700" />
                <span>قنوات التواصل السريعة مع الإدارة</span>
              </div>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>التواصل عبر واتساب الإدارة</span>
                </a>
              )}
              {settings.contact_phone && (
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F1F5F9] border border-slate-200 hover:bg-slate-200/70 text-slate-900 font-bold text-sm transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span dir="ltr">{settings.contact_phone}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Main Column: Create Form OR Track Lookup */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
          {mode === 'track' ? (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  تتبع حالة طلب الإعلان
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  أدخل الرقم المرجعي للطلب ورقم الهاتف المستخدم عند التقديم للاطلاع على آخر التحديثات.
                </p>
              </div>

              <form onSubmit={handleTrackSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الطلب المرجعي *
                  </label>
                  <input
                    type="text"
                    required
                    value={trackId}
                    onChange={(e) => setTrackId(e.target.value)}
                    placeholder="مثال: 12"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الهاتف *
                  </label>
                  <input
                    type="tel"
                    required
                    value={trackPhone}
                    onChange={(e) => setTrackPhone(e.target.value)}
                    placeholder="77xxxxxxx"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="w-full h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60 transition-colors"
                  >
                    {trackingLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>استعلام</span>
                  </button>
                </div>
              </form>

              {trackingError && (
                <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs sm:text-sm text-red-700">
                  {trackingError}
                </div>
              )}

              {trackedResult && (
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                    <div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        طلب #{trackedResult.id}
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {trackedResult.customerName}
                      </h3>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        trackedResult.status === 'approved' || trackedResult.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : trackedResult.status === 'rejected'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-slate-900 text-white'
                      }`}
                    >
                      {REQUEST_STATUS_LABELS[trackedResult.status] || trackedResult.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                    <div>
                      <span className="text-slate-500">نوع الإعلان:</span>{' '}
                      <strong className="text-slate-900">{trackedResult.advertisementType}</strong>
                    </div>
                    {trackedResult.categoryName && (
                      <div>
                        <span className="text-slate-500">التصنيف:</span>{' '}
                        <strong className="text-slate-900">{trackedResult.categoryName}</strong>
                      </div>
                    )}
                    {trackedResult.packageName && (
                      <div>
                        <span className="text-slate-500">الباقة المختارة:</span>{' '}
                        <strong className="text-slate-900">{trackedResult.packageName}</strong>
                      </div>
                    )}
                    {trackedResult.durationDays && (
                      <div>
                        <span className="text-slate-500">المدة المقترحة:</span>{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {trackedResult.durationDays} يوم
                        </strong>
                      </div>
                    )}
                    {trackedResult.city && (
                      <div>
                        <span className="text-slate-500">المدينة:</span>{' '}
                        <strong className="text-slate-900">{trackedResult.city}</strong>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-500">تمييز الإعلان:</span>{' '}
                      <strong className="text-slate-900">
                        {trackedResult.isFeatured ? 'مطلوب (مميز)' : 'عادي'}
                      </strong>
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        تاريخ التقديم: {formatArabicDateTime(trackedResult.createdAt)}
                      </span>
                      <span>آخر تحديث: {formatArabicDateTime(trackedResult.updatedAt)}</span>
                    </div>
                  </div>

                  {trackedResult.imageUrl && (
                    <div className="pt-1">
                      <div className="text-xs font-bold text-slate-700 mb-1.5">الصورة المرفقة:</div>
                      <img
                        src={trackedResult.imageUrl}
                        alt="صورة الطلب"
                        className="h-28 w-auto rounded-xl border border-slate-200 object-cover"
                      />
                    </div>
                  )}

                  {trackedResult.adminNotes && (
                    <div className="rounded-xl bg-white border border-slate-200 p-3.5 text-xs text-slate-700">
                      <div className="font-bold text-slate-900 mb-1">ملاحظة الإدارة:</div>
                      <p className="whitespace-pre-line">{trackedResult.adminNotes}</p>
                    </div>
                  )}

                  {trackedResult.convertedAdSlug && (
                    <div className="pt-2">
                      <Link
                        to={`/ad/${encodeURIComponent(trackedResult.convertedAdSlug)}`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                      >
                        <span>عرض الإعلان المنشور: {trackedResult.convertedAdTitle}</span>
                        <ArrowUpLeft className="w-4 h-4" />
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : submittedInfo !== null ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-slate-900">
                تم تسجيل طلب الإعلان بنجاح
              </h2>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F1F5F9] border border-slate-200 text-sm font-bold text-slate-900 tabular-nums">
                <ClipboardCheck className="w-4 h-4 text-slate-700" />
                <span>رقم الطلب المرجعي: #{submittedInfo.requestNumber}</span>
              </div>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                حُفظ طلبك في نظام إدارة المنصة بحالة «جديد»، وسيتواصل معك فريقنا عبر وسيلة التواصل
                التي اخترتها. احتفظ برقم الطلب المرجعي لمتابعة الحالة في أي وقت.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={openTrackWithSubmitted}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                >
                  <Search className="w-4 h-4" />
                  <span>تتبع حالة هذا الطلب الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedInfo(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-900 text-sm font-bold"
                >
                  إرسال طلب إعلان آخر
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 mb-1">
                  نموذج طلب نشر إعلان
                </h2>
                <p className="text-xs text-slate-500">
                  يُرسل هذا النموذج الطلب إلى إدارة المنصة للمراجعة ولا ينشر الإعلان تلقائياً.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    اسم العميل / الجهة *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="الاسم الكامل أو اسم المتجر"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الهاتف / الجوال *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77xxxxxxx"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الواتساب (اختياري)
                  </label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="96777xxxxxxx"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    المدينة
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">اختر المدينة</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نوع الإعلان المطلوب *
                  </label>
                  <select
                    value={advertisementType}
                    onChange={(e) => setAdvertisementType(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="وظيفة">وظيفة</option>
                    <option value="منتج">منتج</option>
                    <option value="متجر">متجر / شركة</option>
                    <option value="عقار">عقار</option>
                    <option value="خدمة">خدمة</option>
                    <option value="عرض ترويجي">عرض وخصم</option>
                    <option value="بنر إعلاني">بنر / رول أب</option>
                    <option value="إعلان عام">إعلان عام</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    التصنيف المقترح
                  </label>
                  <select
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">تحديد تلقائي من الإدارة</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الباقة الإعلانية
                  </label>
                  <select
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    {AD_PACKAGES.map((pkg) => (
                      <option key={pkg.name} value={pkg.name}>
                        {pkg.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    مدة النشر المقترحة
                  </label>
                  <select
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none tabular-nums"
                  >
                    {DURATION_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d} يوم
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    وسيلة التواصل المفضلة
                  </label>
                  <select
                    value={preferredContact}
                    onChange={(e) =>
                      setPreferredContact(e.target.value as 'whatsapp' | 'phone' | 'email')
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="whatsapp">واتساب</option>
                    <option value="phone">اتصال هاتفي</option>
                    <option value="email">بريد إلكتروني</option>
                  </select>
                </div>
              </div>

              {/* Optional Image Upload + Featured Request */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      صورة مبدئية للإعلان (اختياري)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      JPG / PNG / WebP بحد أقصى 5 ميجابايت
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-900 transition-colors"
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{uploadingImage ? 'جاري الرفع...' : 'رفع صورة'}</span>
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        aria-label="إزالة الصورة"
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-red-600 flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {imageUrl && (
                  <div className="pt-1">
                    <img
                      src={imageUrl}
                      alt="معاينة الصورة المرفوعة"
                      className="h-28 w-auto rounded-xl border border-slate-200 object-cover bg-white"
                    />
                  </div>
                )}

                <label className="inline-flex items-center gap-2 pt-2 border-t border-slate-200/70 text-xs font-bold text-slate-900 cursor-pointer w-full">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>أرغب في تمييز الإعلان وإظهاره في مقدمة الصفحة الرئيسية</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  وصف تفصيلي للإعلان المطلوب *
                </label>
                <textarea
                  required
                  rows={4}
                  value={requestDescription}
                  onChange={(e) => setRequestDescription(e.target.value)}
                  placeholder="اذكر عنوان الإعلان، التفاصيل الأساسية، السعر أو الراتب إن وجد، وأي ملاحظات أخرى..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingImage}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الإعلان'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
