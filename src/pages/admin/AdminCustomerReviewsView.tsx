import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileEdit,
  Megaphone,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
  XCircle,
  Loader2,
  Eye,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import {
  AD_STATUS_LABELS,
  AD_TYPE_LABELS,
  EDIT_REQUEST_STATUS_LABELS,
  formatArabicDateTime,
  formatPrice,
} from '../../lib/format.ts';
import {
  AdEditHistoryItem,
  AdReviewItem,
  AdType,
  AdminCustomerAdReviewItem,
  AdminEditRequestItem,
} from '../../types/daleel.ts';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
} from '../../components/admin/ui/index.ts';

export function AdminCustomerReviewsView() {
  const { getFreshToken } = useAuth();
  const { categories, cities } = usePlatform();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'ads' | 'edit_requests'>('ads');
  const [loading, setLoading] = useState(true);

  const [ads, setAds] = useState<AdminCustomerAdReviewItem[]>([]);
  const [adStatusFilter, setAdStatusFilter] = useState('pending_review');
  const [q, setQ] = useState('');

  const [editRequests, setEditRequests] = useState<AdminEditRequestItem[]>([]);

  // Ad Review Modal
  const [activeAd, setActiveAd] = useState<AdminCustomerAdReviewItem | null>(null);
  const [adHistory, setAdHistory] = useState<{
    reviews: AdReviewItem[];
    editHistory: AdEditHistoryItem[];
    galleryImages: string[];
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [durationDays, setDurationDays] = useState('30');
  const [markFeatured, setMarkFeatured] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Final Admin Edit Modal
  const [finalEditReq, setFinalEditReq] = useState<AdminEditRequestItem | null>(null);
  const [feTitle, setFeTitle] = useState('');
  const [feDescription, setFeDescription] = useState('');
  const [feType, setFeType] = useState<AdType>('general');
  const [feCategoryId, setFeCategoryId] = useState<number>(1);
  const [fePrice, setFePrice] = useState('');
  const [feCurrency, setFeCurrency] = useState('ر.س');
  const [feCity, setFeCity] = useState('');
  const [fePhone, setFePhone] = useState('');
  const [feNote, setFeNote] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (adStatusFilter !== 'all') qs.set('status', adStatusFilter);
      if (q.trim()) qs.set('q', q.trim());

      const [adsRes, reqsRes] = await Promise.all([
        adminFetch<{ items: AdminCustomerAdReviewItem[] }>(
          `/api/admin/customer-ads?${qs.toString()}`,
          getFreshToken
        ),
        adminFetch<{ items: AdminEditRequestItem[] }>('/api/admin/edit-requests', getFreshToken),
      ]);
      setAds(adsRes.items || []);
      setEditRequests(reqsRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل طابور المراجعة', 'error');
    } finally {
      setLoading(false);
    }
  }, [adStatusFilter, q, getFreshToken, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openReviewModal = async (ad: AdminCustomerAdReviewItem) => {
    setActiveAd(ad);
    setReviewNotes(ad.reviewNotes || '');
    setMarkFeatured(ad.isFeatured);
    setAdHistory(null);
    try {
      const hist = await adminFetch<{
        reviews: AdReviewItem[];
        editHistory: AdEditHistoryItem[];
        galleryImages: string[];
      }>(`/api/admin/customer-ads/${ad.id}/history`, getFreshToken);
      setAdHistory(hist);
    } catch {
      // non-fatal
    }
  };

  const handleAdModeration = async (
    action: 'approve' | 'reject' | 'request_revision' | 'suspend' | 'reactivate'
  ) => {
    if (!activeAd) return;
    if ((action === 'reject' || action === 'request_revision' || action === 'suspend') && !reviewNotes.trim()) {
      showToast('يرجى كتابة سبب أو ملاحظة واضحة للعميل قبل التنفيذ', 'error');
      return;
    }
    setActionBusy(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/customer-ads/${activeAd.id}/review`,
        getFreshToken,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            notes: reviewNotes.trim() || null,
            durationDays: Number(durationDays) || 30,
            isFeatured: markFeatured,
          }),
        }
      );
      showToast(res.message, 'success');
      setActiveAd(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تنفيذ إجراء المراجعة', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const openFinalEditEditor = async (req: AdminEditRequestItem) => {
    setFinalEditReq(req);
    setFeNote(req.adminNotes || '');
    try {
      const res = await adminFetch<{ ad: any }>(`/api/admin/ads/${req.advertisementId}`, getFreshToken);
      const a = res.ad;
      setFeTitle(a.title || '');
      setFeDescription(a.description || '');
      setFeType(a.advertisementType || 'general');
      setFeCategoryId(a.categoryId || categories[0]?.id || 1);
      setFePrice(a.price || '');
      setFeCurrency(a.currency || 'ر.س');
      setFeCity(a.city || '');
      setFePhone(a.contactPhone || '');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل بيانات الإعلان', 'error');
    }
  };

  const handleApplyFinalEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!finalEditReq) return;
    setActionBusy(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/edit-requests/${finalEditReq.id}/apply-final-edit`,
        getFreshToken,
        {
          method: 'POST',
          body: JSON.stringify({
            title: feTitle.trim(),
            description: feDescription.trim(),
            advertisementType: feType,
            categoryId: Number(feCategoryId),
            price: fePrice !== '' ? fePrice : null,
            currency: feCurrency,
            city: feCity || null,
            contactPhone: fePhone.trim(),
            editNote: feNote.trim() || 'تنفيذ التعديل الإداري النهائي الثالث وإغلاق التعديلات',
          }),
        }
      );
      showToast(res.message, 'success');
      setFinalEditReq(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تطبيق التعديل النهائي', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleEditReqDecision = async (
    reqId: number,
    action: 'approve' | 'reject' | 'clarification_needed'
  ) => {
    setActionBusy(true);
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/edit-requests/${reqId}/review`,
        getFreshToken,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث حالة الطلب', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="مراجعة إعلانات العملاء وطلبات التعديل"
        description="اعتماد أو رفض إعلانات العملاء وتنفيذ التعديل الإداري النهائي الثالث (2+1)."
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('ads')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border ${
            subTab === 'ads'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>إعلانات العملاء ({ads.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('edit_requests')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border ${
            subTab === 'edit_requests'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <FileEdit className="w-4 h-4" />
          <span>طلبات التعديل النهائي ({editRequests.length})</span>
        </button>
      </div>

      {loading ? (
        <LoadingState rows={5} variant="list" />
      ) : subTab === 'ads' ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="بحث بعنوان الإعلان أو اسم/بريد العميل..."
                className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>
            <select
              value={adStatusFilter}
              onChange={(e) => setAdStatusFilter(e.target.value)}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-bold"
            >
              <option value="pending_review">بانتظار المراجعة</option>
              <option value="revision_requested">مطلوب تعديل من العميل</option>
              <option value="active">نشط ومنشور</option>
              <option value="rejected">مرفوض</option>
              <option value="suspended">معلق إدارياً</option>
              <option value="all">جميع إعلانات العملاء</option>
            </select>
          </div>

          {ads.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="لا توجد إعلانات في هذه الفئة"
              description="إعلانات العملاء الجديدة أو المعدّلة ستظهر هنا فور إرسالها للمراجعة."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {ads.map((ad) => (
                <div
                  key={ad.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex gap-3.5 min-w-0">
                    {ad.mainImage && (
                      <img
                        src={ad.mainImage}
                        alt=""
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-extrabold text-slate-900">
                          {ad.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] text-[11px] font-bold">
                          {AD_STATUS_LABELS[ad.status]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-2">
                        <span>العميل: <strong>{ad.customerName}</strong> ({ad.customerPhone})</span>
                        <span>· {ad.categoryName}</span>
                        {ad.price && <span>· {formatPrice(ad.price, ad.currency)}</span>}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        تعديلات العميل: {ad.customerEditCount || 0}/2 · التعديل النهائي: {ad.adminFinalEditUsed ? 'مستخدم ومغلق' : 'متاح'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReviewModal(ad)}
                    className="px-4 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Eye className="w-4 h-4" />
                    <span>مراجعة والبت</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : editRequests.length === 0 ? (
        <EmptyState
          icon={FileEdit}
          title="لا توجد طلبات تعديل نهائي"
          description="تصل هنا الطلبات عندما يستنفد العميل تعديليه الذاتيين ويطلب تعديلاً نهائياً من الإدارة."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {editRequests.map((er) => (
            <div key={er.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900">
                    {er.adTitle}
                  </h3>
                  <div className="text-xs text-slate-500">
                    العميل: {er.customerName} · {er.customerPhone} · {formatArabicDateTime(er.createdAt)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-xs font-bold">
                  {EDIT_REQUEST_STATUS_LABELS[er.status]}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs space-y-1.5">
                <div><strong>التعديلات المطلوبة:</strong> {er.requestedChanges}</div>
                <div><strong>توضيح العميل:</strong> {er.explanation}</div>
                {Array.isArray(er.supportingImages) && er.supportingImages.length > 0 && (
                  <div className="pt-2">
                    <div className="font-bold text-slate-700 mb-1.5">صور داعمة مرفقة:</div>
                    <div className="flex flex-wrap gap-2">
                      {er.supportingImages.map((imgUrl, idx) => (
                        <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer">
                          <img
                            src={imgUrl}
                            alt={`صورة داعمة ${idx + 1}`}
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {er.status !== 'completed' && !er.adminFinalEditUsed ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openFinalEditEditor(er)}
                      className="px-4 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <FileEdit className="w-4 h-4" />
                      <span>تنفيذ التعديل النهائي وقفل التعديلات</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleEditReqDecision(er.id, 'clarification_needed')}
                      className="px-3.5 min-h-[40px] rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold"
                    >
                      طلب توضيح
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleEditReqDecision(er.id, 'reject')}
                      className="px-3.5 min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold"
                    >
                      رفض الطلب
                    </button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <Lock className="w-4 h-4" />
                    تم إغلاق التعديل النهائي لهذا الإعلان
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ad Moderation Modal */}
      {activeAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">{activeAd.title}</h3>
                <p className="text-xs text-slate-500">
                  {activeAd.customerName} · {AD_TYPE_LABELS[activeAd.advertisementType]} · {activeAd.categoryName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAd(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
              <p className="text-slate-800 whitespace-pre-line leading-relaxed">{activeAd.description}</p>
              <div className="flex flex-wrap gap-3 pt-2 text-slate-600">
                {activeAd.price && <span>السعر: <strong>{formatPrice(activeAd.price, activeAd.currency)}</strong></span>}
                {activeAd.city && <span>المدينة: <strong>{activeAd.city}</strong></span>}
                <span>الهاتف: <strong dir="ltr">{activeAd.contactPhone}</strong></span>
              </div>
              {activeAd.mainImage && (
                <img src={activeAd.mainImage} alt="" className="mt-2 h-36 rounded-xl object-cover border border-slate-200" />
              )}
            </div>

            {adHistory && adHistory.editHistory.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-slate-900">سجل التعديلات ({adHistory.editHistory.length})</div>
                {adHistory.editHistory.map((h) => (
                  <div key={h.id} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between">
                    <span>{h.note || h.editType}</span>
                    <span className="text-slate-400">{formatArabicDateTime(h.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">مدة النشر (أيام)</label>
                <input
                  type="number"
                  min="1"
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
              </div>
              <label className="flex items-center gap-2 font-bold text-slate-800 pt-5">
                <input
                  type="checkbox"
                  checked={markFeatured}
                  onChange={(e) => setMarkFeatured(e.target.checked)}
                />
                <span>تمييز الإعلان في الرئيسية</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات المراجعة للعميل</label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="ملاحظة النشر، التعديلات المطلوبة، أو سبب الرفض/التعليق..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {activeAd.status !== 'active' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleAdModeration('approve')}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد ونشر</span>
                </button>
              )}
              {activeAd.status !== 'revision_requested' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleAdModeration('request_revision')}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>طلب تعديل</span>
                </button>
              )}
              {activeAd.status !== 'rejected' && activeAd.status !== 'active' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleAdModeration('reject')}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  <XCircle className="w-4 h-4" />
                  <span>رفض وإعادة الرصيد</span>
                </button>
              )}
              {activeAd.status === 'active' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleAdModeration('suspend')}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>تعليق الإعلان</span>
                </button>
              )}
              {activeAd.status === 'suspended' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleAdModeration('reactivate')}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  <span>إعادة تفعيل الإعلان</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Final Edit Modal (3rd Final Edit) */}
      {finalEditReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  تنفيذ التعديل الإداري النهائي
                </h3>
                <p className="text-xs text-slate-500">
                  سيتم حفظ التعديل وإغلاق التعديلات الإضافية نهائياً لهذا الإعلان.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFinalEditReq(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-2">
              <div><strong>طلب العميل:</strong> {finalEditReq.requestedChanges}</div>
              {finalEditReq.explanation && (
                <div><strong>التوضيح:</strong> {finalEditReq.explanation}</div>
              )}
              {Array.isArray(finalEditReq.supportingImages) && finalEditReq.supportingImages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {finalEditReq.supportingImages.map((imgUrl, idx) => (
                    <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer">
                      <img
                        src={imgUrl}
                        alt=""
                        className="w-16 h-16 rounded-lg object-cover border border-amber-300 bg-white"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleApplyFinalEdit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={feTitle}
                  onChange={(e) => setFeTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الوصف *</label>
                <textarea
                  required
                  rows={4}
                  value={feDescription}
                  onChange={(e) => setFeDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">التصنيف</label>
                  <select
                    value={feCategoryId}
                    onChange={(e) => setFeCategoryId(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">المدينة</label>
                  <select
                    value={feCity}
                    onChange={(e) => setFeCity(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  >
                    <option value="">غير محدد</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">السعر</label>
                  <input
                    type="text"
                    value={fePrice}
                    onChange={(e) => setFePrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">رقم التواصل *</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={fePhone}
                    onChange={(e) => setFePhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-left"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ملاحظة للإعلان / العميل</label>
                <input
                  type="text"
                  value={feNote}
                  onChange={(e) => setFeNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
              </div>

              <button
                type="submit"
                disabled={actionBusy}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                {actionBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>تطبيق التعديل النهائي وإغلاق التعديلات</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
