import React, { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  Layers,
  Settings,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Eye,
  RotateCcw,
  Save,
  X,
  Loader2,
  Search,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import {
  CURRENCY_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatArabicDateTime,
  formatPrice,
} from '../../lib/format.ts';
import {
  AdminPaymentItem,
  PackagePlan,
  PaymentMethodsConfig,
} from '../../types/daleel.ts';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
} from '../../components/admin/ui/index.ts';

export function AdminPackagesPaymentsView() {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();

  const [subTab, setSubTab] = useState<'payments' | 'packages' | 'methods'>('payments');
  const [loading, setLoading] = useState(true);

  // Payments state
  const [payments, setPayments] = useState<AdminPaymentItem[]>([]);
  const [payStatusFilter, setPayStatusFilter] = useState('all');
  const [payQuery, setPayQuery] = useState('');
  const [reviewingPayment, setReviewingPayment] = useState<AdminPaymentItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Packages state
  const [packagesList, setPackagesList] = useState<PackagePlan[]>([]);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PackagePlan | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState('100');
  const [pkgPromo, setPkgPromo] = useState('');
  const [pkgCurrency, setPkgCurrency] = useState('ر.س');
  const [pkgCredits, setPkgCredits] = useState('5');
  const [pkgDays, setPkgDays] = useState('30');
  const [pkgFeaturesText, setPkgFeaturesText] = useState('');
  const [pkgAdditionalBenefits, setPkgAdditionalBenefits] = useState('');
  const [pkgBadge, setPkgBadge] = useState('');
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgSortOrder, setPkgSortOrder] = useState('1');

  // Payment Methods state
  const [methodsConfig, setMethodsConfig] = useState<PaymentMethodsConfig | null>(null);
  const [savingMethods, setSavingMethods] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (payStatusFilter !== 'all') qs.set('status', payStatusFilter);
      if (payQuery.trim()) qs.set('q', payQuery.trim());

      const [payRes, pkgRes, methRes] = await Promise.all([
        adminFetch<{ items: AdminPaymentItem[] }>(`/api/admin/payments?${qs.toString()}`, getFreshToken),
        adminFetch<{ items: PackagePlan[] }>('/api/admin/packages', getFreshToken),
        adminFetch<{ config: PaymentMethodsConfig }>('/api/admin/payment-methods', getFreshToken),
      ]);
      setPayments(payRes.items || []);
      setPackagesList(pkgRes.items || []);
      setMethodsConfig(methRes.config);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل بيانات الباقات والمدفوعات', 'error');
    } finally {
      setLoading(false);
    }
  }, [payStatusFilter, payQuery, getFreshToken, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handlePaymentAction = async (
    action: 'approve' | 'reject' | 'under_review' | 'cancel' | 'refund'
  ) => {
    if (!reviewingPayment) return;
    setActionBusy(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/payments/${reviewingPayment.id}/review`,
        getFreshToken,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            adminNotes: reviewNotes.trim() || null,
          }),
        }
      );
      showToast(res.message, 'success');
      setReviewingPayment(null);
      setReviewNotes('');
      loadAll();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تنفيذ إجراء المراجعة', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const openCreatePkg = () => {
    setEditingPkg(null);
    setPkgName('');
    setPkgDesc('');
    setPkgPrice('100');
    setPkgPromo('');
    setPkgCurrency('ر.س');
    setPkgCredits('5');
    setPkgDays('30');
    setPkgFeaturesText('');
    setPkgAdditionalBenefits('');
    setPkgBadge('');
    setPkgActive(true);
    setPkgSortOrder(String(packagesList.length + 1));
    setPkgModalOpen(true);
  };

  const openEditPkg = (p: PackagePlan) => {
    setEditingPkg(p);
    setPkgName(p.name);
    setPkgDesc(p.description || '');
    setPkgPrice(p.price);
    setPkgPromo(p.promoPrice || '');
    setPkgCurrency(p.currency);
    setPkgCredits(String(p.adCredits));
    setPkgDays(String(p.validityDays));
    setPkgFeaturesText((p.features || []).join('\n'));
    setPkgAdditionalBenefits(p.additionalBenefits || '');
    setPkgBadge(p.badge || '');
    setPkgActive(p.isActive);
    setPkgSortOrder(String(p.sortOrder));
    setPkgModalOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      const features = pkgFeaturesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const payload = {
        name: pkgName.trim(),
        description: pkgDesc.trim() || '',
        price: Number(pkgPrice),
        promoPrice: pkgPromo.trim() !== '' ? Number(pkgPromo) : null,
        currency: pkgCurrency,
        adCredits: Number(pkgCredits),
        validityDays: Number(pkgDays),
        features,
        additionalBenefits: pkgAdditionalBenefits.trim() || null,
        badge: pkgBadge.trim() || null,
        isActive: pkgActive,
        sortOrder: Number(pkgSortOrder) || 0,
      };
      if (editingPkg) {
        const res = await adminFetch<{ message: string }>(
          `/api/admin/packages/${editingPkg.id}`,
          getFreshToken,
          { method: 'PATCH', body: JSON.stringify(payload) }
        );
        showToast(res.message, 'success');
      } else {
        const res = await adminFetch<{ message: string }>('/api/admin/packages', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast(res.message, 'success');
      }
      setPkgModalOpen(false);
      loadAll();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الباقة', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleTogglePackageActive = async (p: PackagePlan) => {
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/packages/${p.id}/toggle`,
        getFreshToken,
        { method: 'PATCH' }
      );
      showToast(res.message, 'success');
      loadAll();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير حالة الباقة', 'error');
    }
  };

  const handleArchivePackage = async (p: PackagePlan) => {
    const ok = await confirm({
      title: 'تأكيد أرشفة الباقة',
      message: `هل تريد أرشفة باقة «${p.name}» وإخفاءها عن المبيعات الجديدة؟ لن يتأثر العملاء المشتركون سابقاً.`,
      confirmText: 'نعم، أرشفة',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/packages/${p.id}`,
        getFreshToken,
        { method: 'DELETE' }
      );
      showToast(res.message, 'success');
      loadAll();
    } catch (err: any) {
      showToast(err?.message || 'تعذر أرشفة الباقة', 'error');
    }
  };

  const handleSaveMethods = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!methodsConfig) return;
    setSavingMethods(true);
    try {
      const res = await adminFetch<{ message: string }>('/api/admin/payment-methods', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify(methodsConfig),
      });
      showToast(res.message, 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ إعدادات الدفع', 'error');
    } finally {
      setSavingMethods(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="الباقات ومراجعة المدفوعات"
        description="تأكيد إيصالات التحويل وإضافة رصيد الإعلانات للعملاء، وإدارة الباقات وبيانات الدفع."
        actions={
          subTab === 'packages' && (
            <button
              type="button"
              onClick={openCreatePkg}
              className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة باقة جديدة</span>
            </button>
          )
        }
      />

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('payments')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border ${
            subTab === 'payments'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>مراجعة المدفوعات ({payments.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('packages')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border ${
            subTab === 'packages'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>الباقات الإعلانية ({packagesList.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('methods')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border ${
            subTab === 'methods'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>طرق الدفع والتعليمات</span>
        </button>
      </div>

      {loading ? (
        <LoadingState rows={5} variant="list" />
      ) : subTab === 'payments' ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={payQuery}
                onChange={(e) => setPayQuery(e.target.value)}
                placeholder="بحث برقم المرجع TXN أو اسم العميل أو الهاتف..."
                className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <select
              value={payStatusFilter}
              onChange={(e) => setPayStatusFilter(e.target.value)}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-bold"
            >
              <option value="all">جميع المدفوعات</option>
              <option value="pending">بانتظار الإيصال</option>
              <option value="under_review">قيد المراجعة</option>
              <option value="approved">مؤكد</option>
              <option value="rejected">مرفوض</option>
              <option value="refunded">مسترد</option>
            </select>
          </div>

          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="لا توجد عمليات دفع مطابقة"
              description="عند اشتراك العملاء في الباقات ستظهر طلبات الدفع وإيصالاتها هنا."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {payments.map((pay) => (
                <div
                  key={pay.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#F1F5F9]">
                        {pay.reference}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{pay.customerName}</span>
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
                      <span>الباقة: <strong className="text-slate-900">{pay.packageName}</strong> ({pay.packageCredits} إعلان)</span>
                      <span className="tabular-nums font-bold text-slate-900">
                        {formatPrice(pay.amount, pay.currency)}
                      </span>
                      <span>· {PAYMENT_METHOD_LABELS[pay.paymentMethod]}</span>
                      <span>· {formatArabicDateTime(pay.createdAt)}</span>
                    </div>
                    {pay.payerNotes && (
                      <div className="text-xs text-slate-600">ملاحظة العميل: {pay.payerNotes}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {pay.paymentProofUrl && (
                      <a
                        href={pay.paymentProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-bold"
                      >
                        <Eye className="w-4 h-4" />
                        <span>الإيصال</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReviewingPayment(pay);
                        setReviewNotes(pay.adminNotes || '');
                      }}
                      className="px-4 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      مراجعة وتنفيذ إجراء
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : subTab === 'packages' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {packagesList.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-extrabold text-slate-900">{p.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {p.isActive ? 'مفعلة' : 'معطلة'}
                  </span>
                </div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatPrice(p.promoPrice && Number(p.promoPrice) < Number(p.price) ? p.promoPrice : p.price, p.currency)}
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  {p.adCredits} إعلان · {p.validityDays} يوم · المشتريات: {p.purchasesCount || 0}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEditPkg(p)}
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-xs font-bold text-slate-900"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePackageActive(p)}
                  className={`px-3 min-h-[38px] rounded-xl border text-xs font-bold ${
                    p.isActive
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {p.isActive ? 'تعطيل' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  onClick={() => handleArchivePackage(p)}
                  className="min-w-[38px] min-h-[38px] rounded-xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : methodsConfig ? (
        <form onSubmit={handleSaveMethods} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <label className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <input
                  type="checkbox"
                  checked={methodsConfig.bankTransferEnabled}
                  onChange={(e) =>
                    setMethodsConfig({
                      ...methodsConfig,
                      bankTransferEnabled: e.target.checked,
                    })
                  }
                />
                <span>تفعيل التحويل البنكي</span>
              </label>
              <input
                type="text"
                value={methodsConfig.bankName}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    bankName: e.target.value,
                  })
                }
                placeholder="اسم البنك"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <input
                type="text"
                value={methodsConfig.accountName}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    accountName: e.target.value,
                  })
                }
                placeholder="اسم صاحب الحساب"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <input
                type="text"
                value={methodsConfig.accountNumber}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    accountNumber: e.target.value,
                  })
                }
                placeholder="رقم الحساب"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <input
                type="text"
                value={methodsConfig.iban}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    iban: e.target.value,
                  })
                }
                placeholder="IBAN"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <label className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <input
                  type="checkbox"
                  checked={methodsConfig.walletEnabled}
                  onChange={(e) =>
                    setMethodsConfig({
                      ...methodsConfig,
                      walletEnabled: e.target.checked,
                    })
                  }
                />
                <span>تفعيل المحفظة الإلكترونية</span>
              </label>
              <input
                type="text"
                value={methodsConfig.walletProvider}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    walletProvider: e.target.value,
                  })
                }
                placeholder="اسم المحفظة والخدمة"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <input
                type="text"
                value={methodsConfig.walletNumber}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    walletNumber: e.target.value,
                  })
                }
                placeholder="رقم المحفظة"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <label className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <input
                type="checkbox"
                checked={methodsConfig.cashEnabled}
                onChange={(e) =>
                  setMethodsConfig({
                    ...methodsConfig,
                    cashEnabled: e.target.checked,
                  })
                }
              />
              <span>تفعيل الدفع النقدي المباشر</span>
            </label>
            <input
              type="text"
              value={methodsConfig.cashInstructions}
              onChange={(e) =>
                setMethodsConfig({
                  ...methodsConfig,
                  cashInstructions: e.target.value,
                })
              }
              placeholder="عنوان المكتب ورقم التواصل للدفع النقدي..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">تعليمات الدفع الظاهرة للعملاء</label>
            <textarea
              rows={3}
              value={methodsConfig.instructions}
              onChange={(e) => setMethodsConfig({ ...methodsConfig, instructions: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingMethods}
            className="px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            {savingMethods ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>حفظ إعدادات الدفع</span>
          </button>
        </form>
      ) : null}

      {/* Payment Review Modal */}
      {reviewingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  مراجعة الدفع ({reviewingPayment.reference})
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewingPayment.customerName} — {reviewingPayment.packageName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingPayment(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewingPayment.paymentProofUrl ? (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-center">
                <img
                  src={reviewingPayment.paymentProofUrl}
                  alt="إيصال الدفع"
                  className="max-h-64 w-auto mx-auto rounded-lg object-contain"
                />
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                لم يرفع العميل صورة إيصال بعد.
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">ملاحظة الإدارة للعميل</label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="سبب القبول أو الرفض أو ملاحظة التحقق..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {reviewingPayment.status !== 'approved' && reviewingPayment.status !== 'refunded' && (
                <>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handlePaymentAction('approve')}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>اعتماد الدفع وإضافة الرصيد</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handlePaymentAction('reject')}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رفض</span>
                  </button>
                </>
              )}
              {reviewingPayment.status === 'approved' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handlePaymentAction('refund')}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>تسجيل استرداد وإلغاء الرصيد</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Package Form Modal */}
      {pkgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                {editingPkg ? `تعديل الباقة: ${editingPkg.name}` : 'إضافة باقة جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setPkgModalOpen(false)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePackage} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم الباقة *</label>
                <input
                  type="text"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الوصف</label>
                <textarea
                  rows={2}
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">السعر *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={pkgPrice}
                    onChange={(e) => setPkgPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">سعر العرض</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pkgPromo}
                    onChange={(e) => setPkgPromo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">العملة</label>
                  <select
                    value={pkgCurrency}
                    onChange={(e) => setPkgCurrency(e.target.value)}
                    className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>{c.value}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">عدد الإعلانات *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pkgCredits}
                    onChange={(e) => setPkgCredits(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الصلاحية (أيام) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pkgDays}
                    onChange={(e) => setPkgDays(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الترتيب</label>
                  <input
                    type="number"
                    value={pkgSortOrder}
                    onChange={(e) => setPkgSortOrder(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">المزايا (سطر لكل ميزة)</label>
                <textarea
                  rows={3}
                  value={pkgFeaturesText}
                  onChange={(e) => setPkgFeaturesText(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={pkgBadge}
                  onChange={(e) => setPkgBadge(e.target.value)}
                  placeholder="شارة الباقة (مثال: الأكثر طلباً)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
                <input
                  type="text"
                  value={pkgAdditionalBenefits}
                  onChange={(e) => setPkgAdditionalBenefits(e.target.value)}
                  placeholder="مزايا وشروط إضافية"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold">
                  <input type="checkbox" checked={pkgActive} onChange={(e) => setPkgActive(e.target.checked)} />
                  <span>مفعلة ومتاحة للاشتراك</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={actionBusy}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 text-white font-bold text-sm"
              >
                {actionBusy ? 'جاري الحفظ...' : 'حفظ الباقة'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
