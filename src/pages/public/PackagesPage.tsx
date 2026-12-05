import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Clock,
  ArrowLeft,
  Building2,
  Wallet,
  Banknote,
} from 'lucide-react';
import { PackagePlan, PaymentMethodType, PaymentMethodsConfig, PaymentTransactionItem } from '../../types/daleel.ts';
import { useCustomerAuth } from '../../context/CustomerAuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { apiFetchJson } from '../../lib/http.ts';
import { customerFetch, uploadCustomerImage } from '../../lib/customerApi.ts';
import { formatPrice, PAYMENT_METHOD_LABELS } from '../../lib/format.ts';
import { SeoHead } from '../../components/common/SeoHead.tsx';

export function PackagesPage() {
  const { customer } = useCustomerAuth();
  const { showToast } = useToast();
  const { navigate } = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [packagesList, setPackagesList] = useState<PackagePlan[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodsConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedPkg, setSelectedPkg] = useState<PackagePlan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('bank_transfer');
  const [payerNotes, setPayerNotes] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdTx, setCreatedTx] = useState<PaymentTransactionItem | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetchJson<any>(
      '/api/public/packages',
      { cache: 'no-store' },
      'تعذر تحميل قائمة الباقات حالياً'
    )
      .then((data) => {
        if (!active) return;
        setPackagesList(Array.isArray(data?.items) ? data.items : []);
        if (data?.paymentMethods) setPaymentMethods(data.paymentMethods);
      })
      .catch((err) => {
        if (active) showToast(err?.message || 'تعذر تحميل قائمة الباقات حالياً', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const openSubscribeModal = (pkg: PackagePlan) => {
    if (!customer) {
      showToast('يرجى تسجيل الدخول أو إنشاء حساب عميل أولاً للاشتراك في الباقة', 'info');
      navigate('/login?redirect=%2Fpackages');
      return;
    }
    if (customer.status !== 'active') {
      showToast('حسابك موقوف حالياً ولا يمكنك شراء باقة جديدة، راجع لوحة العميل للتفاصيل.', 'error');
      return;
    }
    setSelectedPkg(pkg);
    setCreatedTx(null);
    setPayerNotes('');
    setPaymentProofUrl('');
    if (paymentMethods?.bankTransferEnabled) setPaymentMethod('bank_transfer');
    else if (paymentMethods?.walletEnabled) setPaymentMethod('wallet');
    else if (paymentMethods?.cashEnabled) setPaymentMethod('cash');
    else setPaymentMethod('manual');
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const { url } = await uploadCustomerImage(file, 'payment-proofs');
      setPaymentProofUrl(url);
      showToast('تم رفع صورة إيصال الدفع بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر رفع صورة الإيصال', 'error');
    } finally {
      setUploadingProof(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setSubmitting(true);
    try {
      const res = await customerFetch<{
        transaction: PaymentTransactionItem;
        message: string;
      }>(`/api/customer/packages/${selectedPkg.id}/purchase`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod,
          paymentProofUrl: paymentProofUrl || null,
          payerNotes: payerNotes.trim() || null,
        }),
      });
      setCreatedTx(res.transaction);
      showToast(res.message || 'تم تسجيل طلب الاشتراك بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر إرسال طلب الاشتراك', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <SeoHead
        title="باقات النشر والاشتراك"
        description="اختر باقة الإعلانات المناسبة لنشاطك على منصة دليل، واستمتع برصيد إعلاني مرن ومراجعة سريعة."
      />

      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#F1F5F9] text-slate-800 text-xs font-bold">
            <Layers className="w-4 h-4" />
            <span>باقات المعلنين والاشتراكات</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900">
            باقات الإعلانات المعتمدة في دليل
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            اشترك في الباقة المناسبة لاحتياجك لتحصل على رصيد إعلاني فوري بعد تأكيد التحويل من الإدارة، مع إمكانية إدارة إعلاناتك وتعديلها بسهولة من لوحة المعلن.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {customer ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
            >
              <span>الذهاب إلى لوحة المعلن</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center justify-center px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
              >
                إنشاء حساب معلن
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-5 min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-sm font-bold transition-colors"
              >
                تسجيل الدخول
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Packages Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 bg-white border border-slate-200 rounded-2xl animate-pulse p-6" />
          ))}
        </div>
      ) : packagesList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <Layers className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            لا توجد باقات متاحة حالياً
          </h2>
          <p className="text-sm text-slate-500">
            يمكنك طلب نشر إعلان مباشرة عبر صفحة تواصل / أعلن معنا.
          </p>
          <Link
            to="/advertise"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            أعلن معنا
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {packagesList.map((pkg) => {
            const hasPromo =
              pkg.promoPrice !== null &&
              pkg.promoPrice !== '' &&
              Number(pkg.promoPrice) < Number(pkg.price);
            const displayPrice = hasPromo
              ? formatPrice(pkg.promoPrice, pkg.currency)
              : formatPrice(pkg.price, pkg.currency);
            const oldPriceFmt = hasPromo ? formatPrice(pkg.price, pkg.currency) : null;

            const isHighlighted = Boolean(pkg.badge && (pkg.badge.includes('طلباً') || pkg.badge.includes('مميز')));

            return (
              <div
                key={pkg.id}
                className={`relative bg-white rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                  isHighlighted
                    ? 'border-2 border-slate-900 shadow-sm'
                    : 'border border-slate-200'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-slate-900">
                        {pkg.name}
                      </h2>
                      {pkg.description && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          {pkg.description}
                        </p>
                      )}
                    </div>
                    {pkg.badge && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold shrink-0">
                        <Sparkles className="w-3 h-3" />
                        <span>{pkg.badge}</span>
                      </span>
                    )}
                  </div>

                  {/* Price */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                        {displayPrice || `${pkg.price} ${pkg.currency}`}
                      </span>
                      {oldPriceFmt && (
                        <span className="text-sm text-slate-400 line-through tabular-nums">
                          {oldPriceFmt}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-xs font-bold text-slate-700">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] tabular-nums">
                        {pkg.adCredits} {pkg.adCredits === 1 ? 'إعلان' : 'إعلانات'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        صالحة لمدة {pkg.validityDays} يوماً
                      </span>
                    </div>
                  </div>

                  {/* Features */}
                  {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                    <ul className="space-y-2.5 pt-2 border-t border-slate-100">
                      {pkg.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {pkg.additionalBenefits && (
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-3 text-[11px] text-slate-500">
                      <strong className="text-slate-700">مزايا وشروط إضافية:</strong> {pkg.additionalBenefits}
                    </div>
                  )}
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openSubscribeModal(pkg)}
                    className={`w-full min-h-[44px] rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 ${
                      isHighlighted
                        ? 'bg-slate-900 hover:bg-slate-800 text-white'
                        : 'bg-[#F1F5F9] hover:bg-slate-900 text-slate-900 hover:text-white border border-slate-200'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>اشترك في الباقة</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Instructions Box */}
      {paymentMethods && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-slate-800" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              طرق الدفع المعتمدة وتفعيل الباقات
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {paymentMethods.bankTransferEnabled && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Building2 className="w-4 h-4" />
                  <span>التحويل البنكي</span>
                </div>
                {paymentMethods.bankName && (
                  <div>البنك: <strong>{paymentMethods.bankName}</strong></div>
                )}
                {paymentMethods.accountName && (
                  <div>اسم الحساب: <strong>{paymentMethods.accountName}</strong></div>
                )}
                {paymentMethods.accountNumber && (
                  <div>رقم الحساب: <strong dir="ltr" className="tabular-nums">{paymentMethods.accountNumber}</strong></div>
                )}
                {paymentMethods.iban && (
                  <div>الآيبان (IBAN): <strong dir="ltr" className="tabular-nums">{paymentMethods.iban}</strong></div>
                )}
              </div>
            )}

            {paymentMethods.walletEnabled && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Wallet className="w-4 h-4" />
                  <span>المحفظة الإلكترونية</span>
                </div>
                {paymentMethods.walletProvider && (
                  <div>الخدمة: <strong>{paymentMethods.walletProvider}</strong></div>
                )}
                {paymentMethods.walletNumber && (
                  <div>رقم المحفظة: <strong dir="ltr" className="tabular-nums">{paymentMethods.walletNumber}</strong></div>
                )}
              </div>
            )}

            {paymentMethods.cashEnabled && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Banknote className="w-4 h-4" />
                  <span>الدفع النقدي المباشر</span>
                </div>
                {paymentMethods.cashInstructions && (
                  <div className="leading-relaxed">{paymentMethods.cashInstructions}</div>
                )}
              </div>
            )}
          </div>

          {paymentMethods.instructions && (
            <p className="text-xs sm:text-sm text-slate-600 bg-[#F1F5F9] rounded-xl p-4 leading-relaxed">
              {paymentMethods.instructions}
            </p>
          )}
        </section>
      )}

      {/* Subscription Checkout Modal */}
      {selectedPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  {createdTx ? 'تم إنشاء طلب الاشتراك' : `الاشتراك في ${selectedPkg.name}`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {selectedPkg.adCredits} إعلان · صالحة لمدة {selectedPkg.validityDays} يوماً
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdTx ? (
              <div className="space-y-4 text-center py-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900">رقم العملية المرجعي</div>
                  <div
                    dir="ltr"
                    className="inline-block px-4 py-1.5 rounded-xl bg-[#F1F5F9] border border-slate-200 font-mono text-sm font-extrabold text-slate-900"
                  >
                    {createdTx.reference}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {createdTx.paymentProofUrl
                    ? 'تم استلام طلبك وإيصال الدفع بحالة «قيد مراجعة الدفع». ستضاف نقاط الباقة إلى حسابك فور اعتماد الإدارة.'
                    : 'تم تسجيل طلب الاشتراك بنجاح. يمكنك رفع صورة إيصال التحويل من صفحة المدفوعات في لوحة العميل.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    to="/dashboard?tab=payments"
                    onClick={() => setSelectedPkg(null)}
                    className="px-5 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                  >
                    متابعة الدفع في لوحة المعلن
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedPkg(null)}
                    className="px-5 min-h-[44px] rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePurchaseSubmit} className="space-y-4">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600">المبلغ المستحق للدفع:</span>
                  <span className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatPrice(
                      selectedPkg.promoPrice && Number(selectedPkg.promoPrice) < Number(selectedPkg.price)
                        ? selectedPkg.promoPrice
                        : selectedPkg.price,
                      selectedPkg.currency
                    )}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    وسيلة الدفع المستخدمة *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    {(['bank_transfer', 'wallet', 'cash', 'manual'] as PaymentMethodType[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>

                {paymentMethods && (
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-700 space-y-1.5">
                    {paymentMethod === 'bank_transfer' && paymentMethods.bankTransferEnabled && (
                      <>
                        <div className="font-bold text-slate-900">بيانات التحويل البنكي:</div>
                        <div>{paymentMethods.bankName} — {paymentMethods.accountName}</div>
                        {paymentMethods.accountNumber && (
                          <div dir="ltr" className="font-mono">{paymentMethods.accountNumber}</div>
                        )}
                        {paymentMethods.iban && (
                          <div dir="ltr" className="font-mono">IBAN: {paymentMethods.iban}</div>
                        )}
                      </>
                    )}
                    {paymentMethod === 'wallet' && paymentMethods.walletEnabled && (
                      <>
                        <div className="font-bold text-slate-900">بيانات المحفظة الإلكترونية:</div>
                        <div>{paymentMethods.walletProvider}</div>
                        <div dir="ltr" className="font-mono">{paymentMethods.walletNumber}</div>
                      </>
                    )}
                    {paymentMethod === 'cash' && paymentMethods.cashEnabled && (
                      <>
                        <div className="font-bold text-slate-900">بيانات الدفع النقدي:</div>
                        <div>{paymentMethods.cashInstructions}</div>
                      </>
                    )}
                    {paymentMethods.instructions && (
                      <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                        {paymentMethods.instructions}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    إرفاق صورة إيصال التحويل / الدفع (يمكنك رفعه الآن أو لاحقاً)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingProof}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-slate-900"
                    >
                      {uploadingProof ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span>{uploadingProof ? 'جاري الرفع...' : paymentProofUrl ? 'تغيير صورة الإيصال' : 'رفع صورة الإيصال'}</span>
                    </button>
                    {paymentProofUrl && (
                      <button
                        type="button"
                        onClick={() => setPaymentProofUrl('')}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 text-red-600 flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {paymentProofUrl && (
                    <img
                      src={paymentProofUrl}
                      alt="معاينة الإيصال"
                      className="mt-2 h-28 w-auto rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    ملاحظات الدفع (رقم المرجع البنكي / اسم المحول)
                  </label>
                  <textarea
                    rows={2}
                    value={payerNotes}
                    onChange={(e) => setPayerNotes(e.target.value)}
                    placeholder="اكتب اسم المرسل أو رقم الحوالة لتسريع التأكيد..."
                    className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitting || uploadingProof}
                    className="flex-1 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>تأكيد طلب الاشتراك</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPkg(null)}
                    className="px-4 min-h-[44px] rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
