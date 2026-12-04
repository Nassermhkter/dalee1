import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Search,
  Eye,
  ShieldAlert,
  CheckCircle2,
  Ban,
  KeyRound,
  MailCheck,
  AlertTriangle,
  Loader2,
  X,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import {
  AD_STATUS_LABELS,
  CUSTOMER_STATUS_LABELS,
  EDIT_REQUEST_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PURCHASE_STATUS_LABELS,
  formatArabicDate,
  formatArabicDateTime,
  formatPrice,
} from '../../lib/format.ts';
import { AdminCustomerDossier, AdminCustomerRecord } from '../../types/daleel.ts';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
} from '../../components/admin/ui/index.ts';

export function AdminCustomersView() {
  const { getFreshToken } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<AdminCustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [dossier, setDossier] = useState<AdminCustomerDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierTab, setDossierTab] = useState<'overview' | 'ads' | 'payments' | 'history' | 'violations'>('overview');

  const [statusReason, setStatusReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [generatedResetCode, setGeneratedResetCode] = useState<{ code: string; email: string } | null>(null);

  // Violation modal state
  const [violationReason, setViolationReason] = useState('');
  const [violationNotes, setViolationNotes] = useState('');
  const [violationSeverity, setViolationSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [violationSuspendAccount, setViolationSuspendAccount] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await adminFetch<{ items: AdminCustomerRecord[] }>(
        `/api/admin/customers?${qs.toString()}`,
        getFreshToken
      );
      setItems(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب قائمة العملاء', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, getFreshToken, showToast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openDossier = async (cid: number) => {
    setDossierLoading(true);
    setDossierTab('overview');
    setGeneratedResetCode(null);
    setStatusReason('');
    try {
      const res = await adminFetch<AdminCustomerDossier>(
        `/api/admin/customers/${cid}`,
        getFreshToken
      );
      setDossier(res);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب ملف العميل', 'error');
    } finally {
      setDossierLoading(false);
    }
  };

  const handleStatusUpdate = async (targetStatus: 'active' | 'suspended' | 'banned') => {
    if (!dossier) return;
    if ((targetStatus === 'suspended' || targetStatus === 'banned') && !statusReason.trim()) {
      showToast('يرجى كتابة سبب الإيقاف أو الحظر قبل التنفيذ', 'error');
      return;
    }
    setActionLoading(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/customers/${dossier.customer.id}/status`,
        getFreshToken,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: targetStatus,
            reason: statusReason.trim() || null,
          }),
        }
      );
      showToast(res.message, 'success');
      await openDossier(dossier.customer.id);
      loadCustomers();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث حالة الحساب', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!dossier) return;
    setActionLoading(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/customers/${dossier.customer.id}/verify-email`,
        getFreshToken,
        { method: 'POST' }
      );
      showToast(res.message, 'success');
      await openDossier(dossier.customer.id);
      loadCustomers();
    } catch (err: any) {
      showToast(err?.message || 'تعذر توثيق البريد', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateResetCode = async () => {
    if (!dossier) return;
    setActionLoading(true);
    try {
      const res = await adminFetch<{ resetCode: string; email: string; message: string }>(
        `/api/admin/customers/${dossier.customer.id}/generate-reset-code`,
        getFreshToken,
        { method: 'POST' }
      );
      setGeneratedResetCode({ code: res.resetCode, email: res.email });
      showToast(res.message, 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر توليد رمز الاستعادة', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogViolation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier || !violationReason.trim()) return;
    setActionLoading(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/customers/${dossier.customer.id}/violations`,
        getFreshToken,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: violationReason.trim(),
            notes: violationNotes.trim() || null,
            severity: violationSeverity,
            suspendAccount: violationSuspendAccount,
          }),
        }
      );
      showToast(res.message, 'success');
      setViolationReason('');
      setViolationNotes('');
      setViolationSuspendAccount(false);
      await openDossier(dossier.customer.id);
      loadCustomers();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تسجيل المخالفة', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="إدارة العملاء والمعلنين"
        description="عرض حسابات العملاء، أرصدة الإعلانات، الباقات المشتراة، سجل المدفوعات، والمخالفات."
        meta={<span className="text-xs font-bold text-slate-500 tabular-nums">({items.length})</span>}
        actions={
          <button
            type="button"
            onClick={loadCustomers}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <RefreshCw className="w-4 h-4" />
            <span>تحديث</span>
          </button>
        }
      />

      {/* Search & Status Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالاسم، البريد الإلكتروني، رقم الجوال، أو المدينة..."
            className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 px-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-bold text-slate-800"
        >
          <option value="all">جميع الحالات</option>
          <option value="active">نشط</option>
          <option value="suspended">موقوف مؤقتاً</option>
          <option value="banned">محظور</option>
        </select>
      </div>

      {/* Customers List */}
      {loading ? (
        <LoadingState rows={5} variant="list" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="لا يوجد عملاء مسجلون مطابقون"
          description="سيظهر هنا جميع العملاء المسجلين مع باقاتهم وأرصدتهم وإعلاناتهم."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {items.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold text-slate-400 tabular-nums">#{c.id}</span>
                  <h3 className="font-display text-base font-extrabold text-slate-900">{c.fullName}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                      c.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    {CUSTOMER_STATUS_LABELS[c.status]}
                  </span>
                  {c.emailVerified ? (
                    <span className="text-[11px] font-bold text-emerald-700">· بريد موثق</span>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-600">· غير موثق</span>
                  )}
                </div>

                <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                  <span dir="ltr">{c.email}</span>
                  <span>·</span>
                  <span dir="ltr" className="tabular-nums">{c.phone}</span>
                  {c.city && <span>· {c.city}</span>}
                  <span>· التسجيل: {formatArabicDate(c.createdAt)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold tabular-nums">
                  <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-slate-900">
                    الرصيد المتاح: {c.credits.availableCredits} / {c.credits.totalCredits}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                    منشور: {c.adsStats.published}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800">
                    معلق للمراجعة: {c.adsStats.pending}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700">
                    مرفوض: {c.adsStats.rejected}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                    الباقات: {c.purchasedPackagesCount}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openDossier(c.id)}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <Eye className="w-4 h-4" />
                  <span>فتح الملف الكامل</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer Dossier Modal */}
      {(dossier || dossierLoading) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  {dossier ? `ملف العميل: ${dossier.customer.fullName} (#${dossier.customer.id})` : 'جاري تحميل ملف العميل...'}
                </h2>
                {dossier && (
                  <p className="text-xs text-slate-500">
                    {dossier.customer.email} · {dossier.customer.phone}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDossier(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {dossierLoading || !dossier ? (
              <div className="p-12 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-700" />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Sub-tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
                  {[
                    { key: 'overview', label: 'الإجراءات والملخص' },
                    { key: 'ads', label: `الإعلانات (${dossier.ads.length})` },
                    { key: 'payments', label: `المدفوعات والباقات (${dossier.payments.length})` },
                    { key: 'history', label: 'النشاط وطلبات التعديل' },
                    { key: 'violations', label: `المخالفات (${dossier.violations.length})` },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDossierTab(t.key as any)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                        dossierTab === t.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-[#F8FAFC] text-slate-700 border-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {dossierTab === 'overview' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                        <div className="font-bold text-slate-900 text-sm">بيانات الحساب</div>
                        <div>الحالة: <strong>{CUSTOMER_STATUS_LABELS[dossier.customer.status]}</strong></div>
                        <div>توثيق البريد: <strong>{dossier.customer.emailVerified ? 'موثق' : 'غير موثق'}</strong></div>
                        <div>تاريخ التسجيل: <strong>{formatArabicDateTime(dossier.customer.createdAt)}</strong></div>
                        <div>آخر دخول: <strong>{dossier.customer.lastLoginAt ? formatArabicDateTime(dossier.customer.lastLoginAt) : '—'}</strong></div>
                        {dossier.customer.suspensionReason && (
                          <div className="text-red-700">سبب الإيقاف: {dossier.customer.suspensionReason}</div>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                        <div className="font-bold text-slate-900 text-sm">أدوات الدعم السريع</div>
                        <div className="flex flex-wrap gap-2">
                          {!dossier.customer.emailVerified && (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={handleVerifyEmail}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                            >
                              <MailCheck className="w-3.5 h-3.5" />
                              <span>توثيق البريد يدوياً</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={handleGenerateResetCode}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>توليد رمز استعادة كلمة المرور</span>
                          </button>
                        </div>

                        {generatedResetCode && (
                          <div className="rounded-xl bg-white border border-emerald-300 p-3 text-xs space-y-1">
                            <div className="font-bold text-emerald-800">تم توليد رمز استعادة صالح لمدة 30 دقيقة:</div>
                            <div className="font-mono text-base font-extrabold text-slate-900 tracking-widest">
                              {generatedResetCode.code}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              أرسل هذا الرمز للعميل ليستخدمه في صفحة /forgot-password مع بريده ({generatedResetCode.email}).
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Account Status Control */}
                    <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="font-bold text-sm text-slate-900">التحكم في حالة الحساب</div>
                      <input
                        type="text"
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                        placeholder="سبب الإيقاف / الحظر أو ملاحظة التفعيل..."
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        {dossier.customer.status !== 'active' && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('active')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>إعادة تفعيل الحساب</span>
                          </button>
                        )}
                        {dossier.customer.status !== 'suspended' && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('suspended')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                          >
                            <ShieldAlert className="w-4 h-4" />
                            <span>إيقاف الحساب مؤقتاً</span>
                          </button>
                        )}
                        {dossier.customer.status !== 'banned' && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('banned')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                          >
                            <Ban className="w-4 h-4" />
                            <span>حظر الحساب نهائياً</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {dossierTab === 'ads' && (
                  <div className="space-y-2.5">
                    {dossier.ads.length === 0 ? (
                      <p className="text-xs text-slate-500">لا توجد إعلانات لهذا العميل.</p>
                    ) : (
                      dossier.ads.map((a) => (
                        <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 text-xs flex items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-slate-900">{a.title}</div>
                            <div className="text-slate-500 mt-0.5">
                              التعديلات الذاتية: {a.customerEditCount || 0}/2 · التعديل النهائي: {a.adminFinalEditUsed ? 'مستخدم' : 'متاح'} · {formatArabicDate(a.createdAt)}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] font-bold text-slate-800">
                            {AD_STATUS_LABELS[a.status] || a.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {dossierTab === 'payments' && (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <div className="font-bold text-xs text-slate-900">الباقات المشتراة ({dossier.purchases.length})</div>
                      {dossier.purchases.length === 0 ? (
                        <p className="text-xs text-slate-500">لا توجد باقات مشتراة.</p>
                      ) : (
                        dossier.purchases.map((p) => (
                          <div key={p.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs flex justify-between">
                            <span>{p.packageName} ({p.totalCredits} إعلان · {p.validityDays} يوم)</span>
                            <strong>{PURCHASE_STATUS_LABELS[p.status]}</strong>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="font-bold text-xs text-slate-900">سجل المدفوعات ({dossier.payments.length})</div>
                      {dossier.payments.length === 0 ? (
                        <p className="text-xs text-slate-500">لا توجد معاملات دفع.</p>
                      ) : (
                        dossier.payments.map((pay) => (
                          <div key={pay.id} className="rounded-xl border border-slate-200 p-3 text-xs flex justify-between">
                            <div>
                              <span className="font-mono font-bold">{pay.reference}</span> — {formatPrice(pay.amount, pay.currency)} ({PAYMENT_METHOD_LABELS[pay.paymentMethod]})
                            </div>
                            <strong>{PAYMENT_STATUS_LABELS[pay.status]}</strong>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="font-bold text-xs text-slate-900">سجل حركات الرصيد ({dossier.creditHistory.length})</div>
                      {dossier.creditHistory.length === 0 ? (
                        <p className="text-xs text-slate-500">لا توجد حركات رصيد مسجلة.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-3">
                          {dossier.creditHistory.map((h) => (
                            <div key={h.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                              <div>
                                <div className="font-bold text-slate-900">{h.note || h.type}</div>
                                <div className="text-[11px] text-slate-400">{formatArabicDateTime(h.createdAt)}</div>
                              </div>
                              <div className="text-left tabular-nums shrink-0">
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

                {dossierTab === 'history' && (
                  <div className="space-y-5 text-xs">
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">
                        سجل تعديلات الإعلانات ({(dossier.editHistory || []).length})
                      </div>
                      {!dossier.editHistory || dossier.editHistory.length === 0 ? (
                        <p className="text-slate-500">لا توجد تعديلات مسجلة على إعلانات هذا العميل.</p>
                      ) : (
                        dossier.editHistory.map((eh) => (
                          <div key={eh.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-slate-900">
                                إعلان #{eh.advertisementId} · {eh.editType === 'admin_final_edit' ? 'تعديل إداري نهائي' : 'تعديل عميل'} (#{eh.editNumber})
                              </div>
                              {eh.note && <div className="text-slate-600 mt-0.5">{eh.note}</div>}
                            </div>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {formatArabicDateTime(eh.createdAt)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">طلبات التعديل النهائي ({dossier.editRequests.length})</div>
                      {dossier.editRequests.length === 0 ? (
                        <p className="text-slate-500">لا توجد طلبات تعديل نهائي.</p>
                      ) : (
                        dossier.editRequests.map((er) => (
                          <div key={er.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-1.5">
                            <div className="flex justify-between font-bold">
                              <span>إعلان #{er.advertisementId}</span>
                              <span>{EDIT_REQUEST_STATUS_LABELS[er.status]}</span>
                            </div>
                            <div className="text-slate-700">{er.requestedChanges}</div>
                            {Array.isArray(er.supportingImages) && er.supportingImages.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {er.supportingImages.map((imgUrl, idx) => (
                                  <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer">
                                    <img
                                      src={imgUrl}
                                      alt=""
                                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white"
                                    />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">سجل نشاط العميل ({dossier.activityLogs.length})</div>
                      {dossier.activityLogs.map((l) => (
                        <div key={l.id} className="py-2 border-b border-slate-100 flex justify-between">
                          <span>{l.action} ({l.entityType})</span>
                          <span className="text-slate-400">{formatArabicDateTime(l.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {dossierTab === 'violations' && (
                  <div className="space-y-4">
                    <form onSubmit={handleLogViolation} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                      <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>تسجيل مخالفة إدارية جديدة</span>
                      </div>
                      <input
                        type="text"
                        required
                        value={violationReason}
                        onChange={(e) => setViolationReason(e.target.value)}
                        placeholder="سبب المخالفة *"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={violationSeverity}
                          onChange={(e) => setViolationSeverity(e.target.value as any)}
                          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                        >
                          <option value="low">مخالفة منخفضة</option>
                          <option value="medium">مخالفة متوسطة</option>
                          <option value="high">مخالفة جسيمة</option>
                        </select>
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={violationSuspendAccount}
                            onChange={(e) => setViolationSuspendAccount(e.target.checked)}
                          />
                          <span>إيقاف حساب العميل فوراً</span>
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        value={violationNotes}
                        onChange={(e) => setViolationNotes(e.target.value)}
                        placeholder="تفاصيل إضافية (اختياري)..."
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={actionLoading}
                        className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                      >
                        تسجيل المخالفة
                      </button>
                    </form>

                    {dossier.violations.map((v) => (
                      <div key={v.id} className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 text-xs space-y-1">
                        <div className="font-bold text-red-900">{v.reason}</div>
                        {v.notes && <div className="text-red-800">{v.notes}</div>}
                        <div className="text-[11px] text-red-600">{formatArabicDateTime(v.createdAt)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
