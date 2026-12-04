import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  FileEdit,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  X,
  ExternalLink,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { customerFetch, uploadCustomerImage } from '../../lib/customerApi.ts';
import {
  AD_STATUS_LABELS,
  AD_TYPE_LABELS,
  CUSTOMER_STATUS_LABELS,
  EDIT_REQUEST_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PURCHASE_STATUS_LABELS,
  formatArabicDate,
  formatArabicDateTime,
  formatPrice,
} from '../../lib/format.ts';
import {
  AdStatus,
  CustomerAdItem,
  CustomerDashboardData,
  PaymentTransactionItem,
} from '../../types/daleel.ts';
import { CustomerAdModal } from '../../components/customer/CustomerAdModal.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

type DashboardTab =
  | 'overview'
  | 'ads'
  | 'packages'
  | 'payments'
  | 'edit_requests'
  | 'notifications'
  | 'profile';

const VALID_TABS: DashboardTab[] = [
  'overview',
  'ads',
  'packages',
  'payments',
  'edit_requests',
  'notifications',
  'profile',
];

function adStatusBadgeClass(status: AdStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'pending_review':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'revision_requested':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'rejected':
    case 'suspended':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function CustomerDashboardPage() {
  const { customer, loading: authLoading, logout, refreshMe } = useCustomerAuth();
  const { categories, cities } = usePlatform();
  const { showToast } = useToast();
  const { search, navigate } = useRouter();

  const initialTabParam = (() => {
    try {
      const raw = new URLSearchParams(search).get('tab');
      const normalized = raw === 'settings' ? 'profile' : raw;
      return normalized && VALID_TABS.includes(normalized as DashboardTab)
        ? (normalized as DashboardTab)
        : 'overview';
    } catch {
      return 'overview';
    }
  })();

  const [tab, setTab] = useState<DashboardTab>(initialTabParam);
  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [adFilter, setAdFilter] = useState<string>('all');

  // Modals
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<CustomerAdItem | null>(null);
  const [editRequestAd, setEditRequestAd] = useState<CustomerAdItem | null>(null);
  const [reqChanges, setReqChanges] = useState('');
  const [reqExplanation, setReqExplanation] = useState('');
  const [reqSupportingImages, setReqSupportingImages] = useState<string[]>([]);
  const [uploadingEditReqImg, setUploadingEditReqImg] = useState(false);
  const [submittingEditReq, setSubmittingEditReq] = useState(false);
  const editReqImgInputRef = useRef<HTMLInputElement>(null);

  // Payment proof modal
  const [proofPayment, setProofPayment] = useState<PaymentTransactionItem | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [savingProof, setSavingProof] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);

  // Email verification
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  // Profile & password forms
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [city, setCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const d = await customerFetch<CustomerDashboardData>('/api/customer/dashboard');
      setData(d);
      setFullName(d.customer.fullName);
      setPhone(d.customer.phone);
      setWhatsapp(d.customer.whatsapp || '');
      setCity(d.customer.city || '');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل بيانات لوحة العميل', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (customer) {
      loadDashboard();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [customer, authLoading, loadDashboard]);

  useEffect(() => {
    try {
      const raw = new URLSearchParams(search).get('tab');
      const normalized = raw === 'settings' ? 'profile' : raw;
      if (normalized && VALID_TABS.includes(normalized as DashboardTab)) {
        setTab(normalized as DashboardTab);
      }
    } catch {
      // ignore
    }
  }, [search]);

  const isAccountActive = data?.customer.status === 'active';

  const handleOpenCreateAd = () => {
    if (!isAccountActive) {
      showToast('حسابك غير نشط حالياً ولا يمكنك إضافة إعلانات جديدة.', 'error');
      return;
    }
    if ((data?.summary.availableCredits || 0) <= 0) {
      showToast('لا يوجد لديك رصيد إعلانات متاح. اشترك في باقة أولاً.', 'info');
      navigate('/packages');
      return;
    }
    setEditingAd(null);
    setAdModalOpen(true);
  };

  const handleOpenEditAd = (ad: CustomerAdItem) => {
    if (!isAccountActive) {
      showToast('حسابك موقوف حالياً ولا يمكنك تعديل الإعلانات.', 'error');
      return;
    }
    if (ad.adminFinalEditUsed || ad.editingLocked || (ad.customerEditCount || 0) >= 2) {
      setEditRequestAd(ad);
      setReqChanges('');
      setReqExplanation('');
      setReqSupportingImages([]);
      return;
    }
    setEditingAd(ad);
    setAdModalOpen(true);
  };

  const handleCancelAd = async (ad: CustomerAdItem) => {
    try {
      const res = await customerFetch<{ message: string }>(`/api/customer/ads/${ad.id}/cancel`, {
        method: 'POST',
      });
      showToast(res.message || 'تم إلغاء الإعلان وإرجاع الرصيد', 'success');
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'تعذر إلغاء الإعلان', 'error');
    }
  };

  const handleEditReqImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (reqSupportingImages.length + files.length > 6) {
      showToast('الحد الأقصى 6 صور داعمة لطلب التعديل', 'error');
      return;
    }
    setUploadingEditReqImg(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const { url } = await uploadCustomerImage(file, 'edit-requests');
        uploadedUrls.push(url);
      }
      setReqSupportingImages((prev) => [...prev, ...uploadedUrls].slice(0, 6));
      showToast('تم إرفاق الصور الداعمة', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الصورة', 'error');
    } finally {
      setUploadingEditReqImg(false);
      if (editReqImgInputRef.current) editReqImgInputRef.current.value = '';
    }
  };

  const handleSubmitEditRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRequestAd) return;
    setSubmittingEditReq(true);
    try {
      const res = await customerFetch<{ message: string }>(
        `/api/customer/ads/${editRequestAd.id}/edit-request`,
        {
          method: 'POST',
          body: JSON.stringify({
            requestedChanges: reqChanges.trim(),
            explanation: reqExplanation.trim(),
            supportingImages: reqSupportingImages,
          }),
        }
      );
      showToast(res.message || 'تم إرسال طلب التعديل النهائي', 'success');
      setEditRequestAd(null);
      setReqSupportingImages([]);
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'تعذر إرسال طلب التعديل', 'error');
    } finally {
      setSubmittingEditReq(false);
    }
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const { url } = await uploadCustomerImage(file, 'payment-proofs');
      setProofUrl(url);
      showToast('تم رفع صورة الإيصال', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الإيصال', 'error');
    } finally {
      setUploadingProof(false);
      if (proofInputRef.current) proofInputRef.current.value = '';
    }
  };

  const handleSavePaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofPayment || !proofUrl) return;
    setSavingProof(true);
    try {
      const res = await customerFetch<{ message: string }>(
        `/api/customer/payments/${proofPayment.id}/proof`,
        {
          method: 'POST',
          body: JSON.stringify({
            paymentProofUrl: proofUrl,
            payerNotes: proofNotes.trim() || null,
          }),
        }
      );
      showToast(res.message || 'تم إرسال إيصال الدفع', 'success');
      setProofPayment(null);
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإيصال', 'error');
    } finally {
      setSavingProof(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyingEmail(true);
    try {
      const res = await customerFetch<{ message: string }>('/api/customer/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode.trim() }),
      });
      showToast(res.message || 'تم توثيق البريد الإلكتروني بنجاح', 'success');
      setVerifyCode('');
      await refreshMe();
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'رمز التحقق غير صحيح', 'error');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await customerFetch<{ message: string }>(
        '/api/customer/auth/resend-verification',
        { method: 'POST' }
      );
      showToast(res.message || 'تم إرسال رمز تحقق جديد إلى إشعاراتك', 'success');
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'تعذر إرسال رمز جديد', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await customerFetch<{ message: string }>('/api/customer/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim() || null,
          city: city.trim() || null,
        }),
      });
      showToast(res.message || 'تم تحديث البيانات الشخصية', 'success');
      await refreshMe();
      loadDashboard();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الملف الشخصي', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('كلمة المرور الجديدة وتأكيدها غير متطابقتين', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await customerFetch<{ message: string }>('/api/customer/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword: confirmPassword,
        }),
      });
      showToast(res.message || 'تم تغيير كلمة المرور بنجاح', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير كلمة المرور', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleMarkAllNotifsRead = async () => {
    try {
      await customerFetch('/api/customer/notifications/read-all', { method: 'POST' });
      loadDashboard();
    } catch {
      // ignore
    }
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-slate-800" />
        <p className="text-sm text-slate-600">جاري تحميل لوحة حسابك...</p>
      </div>
    );
  }

  if (!customer || !data) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <SeoHead title="لوحة المعلن" />
        <div className="bg-white border border-slate-200 rounded-2xl p-7 text-center space-y-4">
          <User className="w-10 h-10 text-slate-700 mx-auto" />
          <h1 className="font-display text-xl font-extrabold text-slate-900">
            سجل الدخول للوصول إلى لوحة المعلن
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            تابع رصيد إعلاناتك، حالة المراجعة، طلبات التعديل، وسجل المدفوعات في مكان واحد.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Link
              to="/login?redirect=%2Fdashboard"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-900 text-white text-sm font-bold"
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/register?redirect=%2Fdashboard"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900 text-sm font-bold"
            >
              إنشاء حساب جديد
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredAds =
    adFilter === 'all' ? data.ads : data.ads.filter((a) => a.status === adFilter);

  const tabItems: Array<{ key: DashboardTab; label: string; icon: any; badge?: number }> = [
    { key: 'overview', label: 'نظرة عامة', icon: Layers },
    { key: 'ads', label: 'إعلاناتي', icon: Megaphone, badge: data.summary.totalAds },
    { key: 'packages', label: 'الباقات والرصيد', icon: CreditCard },
    {
      key: 'payments',
      label: 'المدفوعات',
      icon: Upload,
      badge: data.summary.pendingPayments > 0 ? data.summary.pendingPayments : undefined,
    },
    { key: 'edit_requests', label: 'طلبات التعديل', icon: FileEdit },
    {
      key: 'notifications',
      label: 'الإشعارات',
      icon: Bell,
      badge: data.summary.unreadNotifications > 0 ? data.summary.unreadNotifications : undefined,
    },
    { key: 'profile', label: 'الحساب والأمان', icon: User },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <SeoHead title="لوحة المعلن — حسابي" />

      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
              مرحباً، {data.customer.fullName}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                data.customer.status === 'active'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {CUSTOMER_STATUS_LABELS[data.customer.status]}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {data.customer.email} · <span dir="ltr">{data.customer.phone}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenCreateAd}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة إعلان جديد</span>
          </button>
          <Link
            to="/packages"
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-900 text-xs sm:text-sm font-bold"
          >
            <CreditCard className="w-4 h-4" />
            <span>شراء باقة</span>
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {/* Account Suspension Banner */}
      {data.customer.status !== 'active' && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5 flex items-start gap-3 text-red-800">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <div className="font-bold">
              حسابك {data.customer.status === 'banned' ? 'محظور' : 'موقوف مؤقتاً'} من النشر والتعديل
            </div>
            {data.customer.suspensionReason && (
              <div>السبب المسجل: {data.customer.suspensionReason}</div>
            )}
            <p className="text-red-700/90 text-xs">
              يمكنك الاطلاع على سجل إعلاناتك ومدفوعاتك والمخالفات، والتواصل مع الإدارة لإعادة التفعيل.
            </p>
          </div>
        </div>
      )}

      {/* Email Verification Prompt */}
      {!data.customer.emailVerified && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-900 space-y-0.5">
              <div className="font-bold">تأكيد البريد الإلكتروني</div>
              <p className="text-xs text-amber-800">
                أرسلنا رمز التحقق إلى تبويب «الإشعارات» داخل حسابك. أدخل الرمز لتوثيق بريدك الإلكتروني.
              </p>
            </div>
          </div>
          <form onSubmit={handleVerifyEmail} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              dir="ltr"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="رمز التحقق"
              className="h-10 w-32 px-3 rounded-xl border border-amber-300 bg-white text-sm text-center font-mono"
            />
            <button
              type="submit"
              disabled={verifyingEmail}
              className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              {verifyingEmail ? 'جاري التحقق...' : 'تأكيد البريد'}
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              className="h-10 px-3 rounded-xl border border-amber-300 bg-white text-amber-900 text-xs font-bold"
            >
              إرسال رمز جديد
            </button>
          </form>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {tabItems.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-slate-900'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <div className="text-xs font-bold text-slate-500">الرصيد المتاح للنشر</div>
              <div className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                {data.summary.availableCredits}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                من إجمالي {data.summary.totalCredits} · محجوز: {data.summary.reservedCredits}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <div className="text-xs font-bold text-slate-500">إعلانات منشورة</div>
              <div className="font-display text-3xl font-extrabold text-emerald-700 tabular-nums">
                {data.summary.publishedAds}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                إجمالي الإعلانات: {data.summary.totalAds}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <div className="text-xs font-bold text-slate-500">قيد المراجعة / التعديل</div>
              <div className="font-display text-3xl font-extrabold text-amber-600 tabular-nums">
                {data.summary.pendingAds + data.summary.revisionAds}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                مطلوب تعديل: {data.summary.revisionAds}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <div className="text-xs font-bold text-slate-500">الباقة النشطة الحالية</div>
              <div className="font-display text-base font-extrabold text-slate-900 truncate">
                {data.summary.activePackageName || 'لا توجد باقة نشطة'}
              </div>
              <div className="text-[11px] text-slate-500">
                {data.summary.activePackageExpiresAt
                  ? `تنتهي في ${formatArabicDate(data.summary.activePackageExpiresAt)}`
                  : 'اشترك في باقة لتفعيل رصيدك'}
              </div>
            </div>
          </div>

          {/* Pending Payments Banner */}
          {data.summary.pendingPayments > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-700">
                لديك <strong className="text-slate-900 tabular-nums">{data.summary.pendingPayments}</strong> طلب دفع باقة بانتظار المراجعة أو رفع الإيصال.
              </div>
              <button
                type="button"
                onClick={() => setTab('payments')}
                className="px-4 min-h-[40px] rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
              >
                عرض المدفوعات ورفع الإيصال
              </button>
            </div>
          )}

          {/* Quick Ads List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">أحدث إعلاناتك</h2>
              <button
                type="button"
                onClick={() => setTab('ads')}
                className="text-xs font-bold text-slate-700 hover:underline"
              >
                عرض الكل
              </button>
            </div>
            {data.ads.length === 0 ? (
              <div className="text-center py-8 text-xs sm:text-sm text-slate-500 space-y-3">
                <p>لم تقم بنشر أي إعلان بعد.</p>
                {data.summary.availableCredits > 0 ? (
                  <button
                    type="button"
                    onClick={handleOpenCreateAd}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    ابدأ بإضافة أول إعلان الآن
                  </button>
                ) : (
                  <Link
                    to="/packages"
                    className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    استعراض الباقات والاشتراك
                  </Link>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.ads.slice(0, 4).map((ad) => (
                  <div key={ad.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{ad.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ad.categoryName || AD_TYPE_LABELS[ad.advertisementType]} · {formatArabicDate(ad.createdAt)}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 ${adStatusBadgeClass(
                        ad.status
                      )}`}
                    >
                      {AD_STATUS_LABELS[ad.status] || ad.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MY ADS (Strict 2+1 Policy Enforcement) */}
      {tab === 'ads' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: 'الكل' },
                { key: 'active', label: 'نشط' },
                { key: 'pending_review', label: 'قيد المراجعة' },
                { key: 'revision_requested', label: 'مطلوب تعديل' },
                { key: 'rejected', label: 'مرفوض' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setAdFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    adFilter === f.key
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-[#F8FAFC] text-slate-700 border-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleOpenCreateAd}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إعلان جديد ({data.summary.availableCredits} رصيد)</span>
            </button>
          </div>

          {filteredAds.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              لا توجد إعلانات مطابقة للتصفية المحددة.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredAds.map((ad) => {
                const editCount = ad.customerEditCount || 0;
                const remainingSelfEdits = Math.max(0, 2 - editCount);
                const finalEditUsed = Boolean(ad.adminFinalEditUsed || ad.editingLocked);
                const canSelfEdit = isAccountActive && remainingSelfEdits > 0 && !finalEditUsed;
                const canRequestFinalEdit =
                  isAccountActive && remainingSelfEdits === 0 && !finalEditUsed;
                const canCancel = ['pending_review', 'revision_requested', 'draft'].includes(ad.status);

                return (
                  <div
                    key={ad.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row gap-4 justify-between"
                  >
                    <div className="flex gap-4 min-w-0">
                      {ad.mainImage ? (
                        <img
                          src={ad.mainImage}
                          alt={ad.title}
                          className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-[#F1F5F9] border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                          <Megaphone className="w-6 h-6" />
                        </div>
                      )}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold text-slate-900">
                            {ad.title}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${adStatusBadgeClass(
                              ad.status
                            )}`}
                          >
                            {AD_STATUS_LABELS[ad.status] || ad.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                          <span>{ad.categoryName || AD_TYPE_LABELS[ad.advertisementType]}</span>
                          {ad.city && <span>· {ad.city}</span>}
                          {ad.price && (
                            <span className="font-bold text-slate-800 tabular-nums">
                              · {formatPrice(ad.price, ad.currency)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Eye className="w-3.5 h-3.5" /> {ad.viewCount}
                          </span>
                        </div>

                        {/* Edit quota indicator */}
                        <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                          {finalEditUsed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">
                              <Lock className="w-3 h-3" />
                              التعديلات مكتملة ومغلقة (استُنفدت فرصتا العميل + التعديل الإداري النهائي)
                            </span>
                          ) : remainingSelfEdits > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-slate-800 font-bold tabular-nums">
                              <Edit3 className="w-3 h-3" />
                              التعديلات الذاتية المتبقية: {remainingSelfEdits} من 2
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                              <AlertTriangle className="w-3 h-3" />
                              استنفدت التعديلين الذاتيين — متاح طلب تعديل نهائي عبر الإدارة
                            </span>
                          )}
                        </div>

                        {ad.reviewNotes && (
                          <div className="mt-2 rounded-xl bg-[#F8FAFC] border border-slate-200 p-2.5 text-xs text-slate-700">
                            <strong className="text-slate-900">ملاحظة المراجعة:</strong> {ad.reviewNotes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end justify-end gap-2 shrink-0">
                      {ad.status === 'active' && (
                        <Link
                          to={`/ad/${encodeURIComponent(ad.slug)}`}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>معاينة على الموقع</span>
                        </Link>
                      )}

                      {canSelfEdit && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditAd(ad)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل الإعلان ({remainingSelfEdits} متبقي)</span>
                        </button>
                      )}

                      {canRequestFinalEdit && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditAd(ad)}
                          disabled={Boolean(ad.adminFinalEditRequested)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold disabled:opacity-60"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>
                            {ad.adminFinalEditRequested
                              ? 'تم إرسال طلب التعديل للإدارة'
                              : 'طلب تعديل من الإدارة'}
                          </span>
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelAd(ad)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إلغاء واسترجاع الرصيد</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PACKAGES & CREDITS */}
      {tab === 'packages' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900">تخصيصات رصيد الإعلانات</h2>
              <Link
                to="/packages"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                شراء باقة جديدة
              </Link>
            </div>
            {data.creditAllocations.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">لا توجد تخصيصات رصيد نشطة أو سابقة حتى الآن.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.creditAllocations.map((c) => {
                  const rem = Math.max(0, c.totalCredits - c.usedCredits - c.reservedCredits);
                  return (
                    <div key={c.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">رصيد باقة #{c.packagePurchaseId}</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700">
                          {c.status === 'active' ? 'نشط' : c.status === 'exhausted' ? 'مستهلك' : c.status === 'expired' ? 'منتهي' : 'ملغى'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center pt-1">
                        <div className="bg-white rounded-lg p-2 border border-slate-100">
                          <div className="text-slate-400">الإجمالي</div>
                          <div className="font-bold text-slate-900 tabular-nums">{c.totalCredits}</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 border border-slate-100">
                          <div className="text-slate-400">المتاح</div>
                          <div className="font-bold text-emerald-700 tabular-nums">{rem}</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 border border-slate-100">
                          <div className="text-slate-400">محجوز</div>
                          <div className="font-bold text-amber-600 tabular-nums">{c.reservedCredits}</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 border border-slate-100">
                          <div className="text-slate-400">مستخدم</div>
                          <div className="font-bold text-slate-700 tabular-nums">{c.usedCredits}</div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        تاريخ الانتهاء: {formatArabicDate(c.expiresAt)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">الباقات المشتراة</h2>
            {data.purchases.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">لم تقم بطلب أي باقة بعد.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-2">الباقة</th>
                      <th className="py-2.5 px-2">الإعلانات</th>
                      <th className="py-2.5 px-2">المدة</th>
                      <th className="py-2.5 px-2">الحالة</th>
                      <th className="py-2.5 px-2">تاريخ الانتهاء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.purchases.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-2 font-bold text-slate-900">{p.packageName}</td>
                        <td className="py-3 px-2 tabular-nums">{p.totalCredits}</td>
                        <td className="py-3 px-2 tabular-nums">{p.validityDays} يوم</td>
                        <td className="py-3 px-2 font-bold">{PURCHASE_STATUS_LABELS[p.status]}</td>
                        <td className="py-3 px-2 text-slate-500">
                          {p.expiresAt ? formatArabicDate(p.expiresAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">سجل حركة الرصيد</h2>
            {data.creditHistory.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد حركات مسجلة.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {data.creditHistory.map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{h.note || h.type}</div>
                      <div className="text-[11px] text-slate-500">{formatArabicDateTime(h.createdAt)}</div>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <span
                        className={`font-extrabold ${
                          h.amount > 0 ? 'text-emerald-700' : h.amount < 0 ? 'text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {h.amount > 0 ? `+${h.amount}` : h.amount}
                      </span>
                      <div className="text-[10px] text-slate-400">المتبقي: {h.balanceAfter}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENTS & RECEIPTS */}
      {tab === 'payments' && (
        <div className="space-y-4">
          {data.payments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">لا توجد معاملات دفع مسجلة حتى الآن.</p>
              <Link
                to="/packages"
                className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                اختيار باقة والاشتراك
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {data.payments.map((pay) => (
                <div
                  key={pay.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-slate-900">
                        {pay.reference}
                      </span>
                      <span className="font-bold text-sm text-slate-900">
                        {pay.packageName || `باقة #${pay.packageId}`}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                          pay.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : pay.status === 'rejected'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[pay.status]}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                      <span className="tabular-nums font-bold text-slate-900">
                        {formatPrice(pay.amount, pay.currency)}
                      </span>
                      <span>· {PAYMENT_METHOD_LABELS[pay.paymentMethod]}</span>
                      <span>· {formatArabicDateTime(pay.createdAt)}</span>
                    </div>
                    {pay.adminNotes && (
                      <div className="text-xs text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-3 py-2 mt-1">
                        <strong>ملاحظة الإدارة:</strong> {pay.adminNotes}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pay.paymentProofUrl && (
                      <a
                        href={pay.paymentProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-bold text-slate-800"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض الإيصال</span>
                      </a>
                    )}
                    {isAccountActive && ['pending', 'under_review', 'rejected'].includes(pay.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setProofPayment(pay);
                          setProofUrl(pay.paymentProofUrl || '');
                          setProofNotes(pay.payerNotes || '');
                        }}
                        className="px-4 min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{pay.paymentProofUrl ? 'تحديث الإيصال' : 'رفع إيصال الدفع'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: EDIT REQUESTS */}
      {tab === 'edit_requests' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            طلبات التعديل النهائي المرفوعة للإدارة
          </h2>
          {data.editRequests.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              لم تقم برفع أي طلب تعديل نهائي. تتاح هذه الميزة بعد استخدام التعديلين الذاتيين للإعلان.
            </p>
          ) : (
            <div className="space-y-3">
              {data.editRequests.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">إعلان #{r.advertisementId}</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 font-bold">
                      {EDIT_REQUEST_STATUS_LABELS[r.status]}
                    </span>
                  </div>
                  <div className="text-slate-700">
                    <strong>التعديلات المطلوبة:</strong> {r.requestedChanges}
                  </div>
                  <div className="text-slate-600">
                    <strong>التوضيح:</strong> {r.explanation}
                  </div>
                  {Array.isArray(r.supportingImages) && r.supportingImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.supportingImages.map((imgUrl, idx) => (
                        <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer">
                          <img
                            src={imgUrl}
                            alt={`صورة داعمة ${idx + 1}`}
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  {r.adminNotes && (
                    <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-slate-800">
                      <strong>رد الإدارة:</strong> {r.adminNotes}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">{formatArabicDateTime(r.createdAt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: NOTIFICATIONS & VIOLATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">إشعارات الحساب</h2>
              {data.summary.unreadNotifications > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllNotifsRead}
                  className="text-xs font-bold text-slate-700 hover:underline"
                >
                  تحديد الكل كمقروء
                </button>
              )}
            </div>
            {data.notifications.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">لا توجد إشعارات حالياً.</p>
            ) : (
              <div className="space-y-2.5">
                {data.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                      n.isRead ? 'bg-white border-slate-200' : 'bg-[#F8FAFC] border-slate-900/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{n.title}</span>
                      <span className="text-[11px] text-slate-400">{formatArabicDateTime(n.createdAt)}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {data.violations.length > 0 && (
            <div className="bg-white border border-red-200 rounded-2xl p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-base font-bold text-red-800">سجل المخالفات والتنبيهات</h2>
              <div className="space-y-2.5">
                {data.violations.map((v) => (
                  <div key={v.id} className="rounded-xl bg-red-50/70 border border-red-200 p-3.5 text-xs text-red-900 space-y-1">
                    <div className="font-bold">{v.reason}</div>
                    {v.notes && <div className="text-red-800">{v.notes}</div>}
                    <div className="text-[11px] text-red-600">{formatArabicDateTime(v.createdAt)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: PROFILE & SECURITY */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900">تحديث البيانات الشخصية</h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">الاسم الكامل *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الجوال *</label>
              <input
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>حفظ التعديلات</span>
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-700" />
              <h2 className="font-display text-base font-bold text-slate-900">تغيير كلمة المرور</h2>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">كلمة المرور الحالية *</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">كلمة المرور الجديدة *</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">تأكيد كلمة المرور الجديدة *</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="px-6 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>تحديث كلمة المرور</span>
            </button>
          </form>
        </div>
      )}

      {/* Create / Self-Edit Ad Modal */}
      {adModalOpen && (
        <CustomerAdModal
          editingAd={editingAd}
          categories={categories}
          availableCredits={data.summary.availableCredits}
          onClose={() => {
            setAdModalOpen(false);
            setEditingAd(null);
          }}
          onSaved={loadDashboard}
        />
      )}

      {/* 3rd Final Edit Request Modal */}
      {editRequestAd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  طلب تعديل نهائي من الإدارة
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  الإعلان: {editRequestAd.title} (استنفد فرصتي التعديل الذاتي 2/2)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditRequestAd(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  التعديلات المطلوبة بالتفصيل *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reqChanges}
                  onChange={(e) => setReqChanges(e.target.value)}
                  placeholder="مثال: تغيير السعر إلى 1500 وتحديث رقم التواصل..."
                  className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  سبب طلب التعديل الثالث النهائي *
                </label>
                <textarea
                  required
                  rows={2}
                  value={reqExplanation}
                  onChange={(e) => setReqExplanation(e.target.value)}
                  placeholder="اشرح سبب الحاجة إلى التعديل الإداري النهائي..."
                  className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    صور داعمة اختيارية (حتى 6 صور)
                  </label>
                  <input
                    ref={editReqImgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleEditReqImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingEditReqImg || reqSupportingImages.length >= 6}
                    onClick={() => editReqImgInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-slate-800 disabled:opacity-50"
                  >
                    {uploadingEditReqImg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingEditReqImg ? 'جاري الرفع...' : 'إرفاق صور'}</span>
                  </button>
                </div>
                {reqSupportingImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {reqSupportingImages.map((url, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setReqSupportingImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="حذف الصورة"
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/80 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submittingEditReq || uploadingEditReqImg}
                  className="flex-1 min-h-[42px] rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submittingEditReq && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>إرسال طلب التعديل للإدارة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditRequestAd(null)}
                  className="px-4 min-h-[42px] rounded-xl border border-slate-200 text-xs font-bold"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Proof Upload Modal */}
      {proofPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  رفع إيصال الدفع ({proofPayment.reference})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProofPayment(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePaymentProof} className="space-y-4">
              <div>
                <input
                  ref={proofInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleProofFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingProof}
                  onClick={() => proofInputRef.current?.click()}
                  className="w-full min-h-[44px] rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-2"
                >
                  {uploadingProof ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{proofUrl ? 'تغيير صورة الإيصال' : 'اختيار صورة الإيصال *'}</span>
                </button>
                {proofUrl && (
                  <img
                    src={proofUrl}
                    alt="الإيصال"
                    className="mt-3 max-h-48 w-auto mx-auto rounded-xl border border-slate-200 object-contain"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ملاحظات الدفع (اختياري)</label>
                <textarea
                  rows={2}
                  value={proofNotes}
                  onChange={(e) => setProofNotes(e.target.value)}
                  placeholder="اسم المحول أو رقم الحوالة..."
                  className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingProof || uploadingProof || !proofUrl}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {savingProof && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>إرسال الإيصال للمراجعة</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
