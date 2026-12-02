import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Star,
  PauseCircle,
  PlayCircle,
  Archive,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { Advertisement, Category } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import {
  AD_STATUS_LABELS,
  AD_TYPE_LABELS,
  formatArabicDate,
  formatPrice,
} from '../../lib/format.ts';
import { AdminAdFormModal } from './AdminAdFormModal.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';

export function AdminAdsView() {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();

  const [ads, setAds] = useState<Advertisement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<number | null>(null);

  const [extendAd, setExtendAd] = useState<Advertisement | null>(null);
  const [extendDays, setExtendDays] = useState('14');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (typeFilter) qs.set('type', typeFilter);
      if (dateFrom) qs.set('dateFrom', dateFrom);
      if (dateTo) qs.set('dateTo', dateTo);

      const [adsRes, catsRes] = await Promise.all([
        adminFetch<{ items: Advertisement[] }>(`/api/admin/ads?${qs.toString()}`, getFreshToken),
        adminFetch<{ items: Category[] }>('/api/admin/categories', getFreshToken),
      ]);
      setAds(adsRes.items || []);
      setCategories(catsRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب الإعلانات', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, typeFilter, dateFrom, dateTo, getFreshToken, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (ad: Advertisement, newStatus: string) => {
    try {
      await adminFetch(`/api/admin/ads/${ad.id}/status`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      showToast('تم تحديث حالة الإعلان', 'success');
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير الحالة', 'error');
    }
  };

  const handleToggleFeatured = async (ad: Advertisement) => {
    try {
      await adminFetch(`/api/admin/ads/${ad.id}/status`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ isFeatured: !ad.isFeatured }),
      });
      showToast(ad.isFeatured ? 'تم إلغاء التمييز' : 'تم تمييز الإعلان', 'success');
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث التمييز', 'error');
    }
  };

  const handleDelete = async (ad: Advertisement) => {
    const ok = await confirm({
      title: 'تأكيد حذف الإعلان',
      message: `هل أنت متأكد من حذف إعلان «${ad.title}» نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`,
      confirmText: 'نعم، حذف الإعلان',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/ads/${ad.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف الإعلان بنجاح', 'success');
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الإعلان', 'error');
    }
  };

  const handleExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendAd) return;
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/ads/${extendAd.id}/extend`,
        getFreshToken,
        {
          method: 'PATCH',
          body: JSON.stringify({ days: Number(extendDays), republish: true }),
        }
      );
      showToast(res.message, 'success');
      setExtendAd(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تمديد الإعلان', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">إدارة الإعلانات</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إضافة، تعديل، معاينة، تمييز، تمديد مدة الإعلانات المنتهية، وإدارة حالات النشر.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingAdId(null);
            setFormModalOpen(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة إعلان جديد</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالعنوان أو المعلن..."
            className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs focus:bg-white focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 sm:contents gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
          >
            <option value="">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="expired">منتهي</option>
            <option value="draft">مسودة</option>
            <option value="paused">متوقف مؤقتاً</option>
            <option value="archived">مؤرشف</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
          >
            <option value="">كل الأنواع</option>
            {Object.entries(AD_TYPE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 sm:contents gap-2.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="من تاريخ"
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="إلى تاريخ"
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
          />
        </div>
      </div>

      {/* Ads List (Mobile Cards + Desktop Table) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري تحميل الإعلانات...</div>
        ) : ads.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            لا توجد إعلانات مطابقة حالياً.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {ads.map((ad) => (
                <div key={ad.id} className="p-3.5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      <SafeImage
                        src={ad.mainImage}
                        alt={ad.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-600 truncate">
                          {AD_TYPE_LABELS[ad.advertisementType]} · {ad.categoryName}
                        </span>
                        <span
                          className={`font-bold shrink-0 ${
                            ad.status === 'active'
                              ? 'text-emerald-700'
                              : ad.status === 'expired'
                              ? 'text-red-600'
                              : ad.status === 'paused'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {AD_STATUS_LABELS[ad.status] || ad.status}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-900 line-clamp-2">
                        {ad.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                        {ad.price && (
                          <span className="font-extrabold text-slate-900">
                            {formatPrice(ad.price, ad.currency)}
                          </span>
                        )}
                        <span>{ad.city || '—'}</span>
                        <span>{ad.viewCount} مشاهدة</span>
                        <span>{ad.expiresAt ? formatArabicDate(ad.expiresAt) : 'دائم'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Touch Action Row */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdId(ad.id);
                        setFormModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    {ad.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ad, 'paused')}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>إيقاف</span>
                      </button>
                    ) : ad.status === 'expired' ? (
                      <button
                        type="button"
                        onClick={() => setExtendAd(ad)}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تمديد</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ad, 'active')}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>نشر</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(ad)}
                      className={`inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl border text-xs font-semibold ${
                        ad.isFeatured
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-[#F8FAFC] border-slate-200 text-slate-600'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${ad.isFeatured ? 'fill-current' : ''}`} />
                      <span>{ad.isFeatured ? 'مميز' : 'تمييز'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExtendAd(ad)}
                      title="تمديد المدة"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-600 flex items-center justify-center"
                    >
                      <Clock className="w-4 h-4" />
                    </button>

                    <a
                      href={`/ad/${encodeURIComponent(ad.slug)}?preview=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="معاينة الإعلان"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-600 flex items-center justify-center"
                    >
                      <Eye className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDelete(ad)}
                      title="حذف"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mr-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">الإعلان</th>
                    <th className="py-3.5 px-3 font-bold">النوع والتصنيف</th>
                    <th className="py-3.5 px-3 font-bold">السعر</th>
                    <th className="py-3.5 px-3 font-bold">الحالة</th>
                    <th className="py-3.5 px-3 font-bold">الانتهاء</th>
                    <th className="py-3.5 px-3 font-bold">المشاهدات</th>
                    <th className="py-3.5 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ads.map((ad) => (
                    <tr key={ad.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-12 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                            <SafeImage
                              src={ad.mainImage}
                              alt={ad.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 line-clamp-1">{ad.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {ad.city || '—'} · ترتيب {ad.sortOrder ?? 0}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {AD_TYPE_LABELS[ad.advertisementType]}
                        </div>
                        <div className="text-[11px] text-slate-500">{ad.categoryName}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums font-semibold text-slate-900">
                        {formatPrice(ad.price, ad.currency) || '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            ad.status === 'active'
                              ? 'text-emerald-700'
                              : ad.status === 'expired'
                              ? 'text-red-600'
                              : ad.status === 'paused'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {AD_STATUS_LABELS[ad.status] || ad.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums text-slate-600">
                        {ad.expiresAt ? formatArabicDate(ad.expiresAt) : 'دائم'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums font-bold text-slate-900">
                        {ad.viewCount}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`/ad/${encodeURIComponent(ad.slug)}?preview=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="معاينة الإعلان"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleToggleFeatured(ad)}
                            title={ad.isFeatured ? 'إلغاء التمييز' : 'تمييز الإعلان'}
                            className={`p-1.5 rounded-lg ${
                              ad.isFeatured
                                ? 'text-amber-600 bg-amber-50'
                                : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${ad.isFeatured ? 'fill-current' : ''}`} />
                          </button>
                          {ad.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ad, 'paused')}
                              title="إيقاف مؤقت"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50"
                            >
                              <PauseCircle className="w-4 h-4" />
                            </button>
                          ) : ad.status === 'expired' ? (
                            <button
                              type="button"
                              onClick={() => setExtendAd(ad)}
                              title="إعادة نشر وتمديد"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ad, 'active')}
                              title="نشر الإعلان"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            >
                              <PlayCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExtendAd(ad)}
                            title="تمديد المدة"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Clock className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ad, 'archived')}
                            title="أرشفة"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAdId(ad.id);
                              setFormModalOpen(true);
                            }}
                            title="تعديل"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ad)}
                            title="حذف"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Create/Edit Modal */}
      {formModalOpen && (
        <AdminAdFormModal
          adId={editingAdId}
          categories={categories}
          onClose={() => setFormModalOpen(false)}
          onSaved={() => {
            setFormModalOpen(false);
            loadData();
          }}
        />
      )}

      {/* Extend Expiration Modal */}
      {extendAd && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleExtendSubmit}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-[#172554]">
              تمديد وإعادة نشر الإعلان
            </h3>
            <p className="text-xs text-slate-600">{extendAd.title}</p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                عدد الأيام الإضافية
              </label>
              <input
                type="number"
                min={1}
                max={365}
                required
                value={extendDays}
                onChange={(e) => setExtendDays(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExtendAd(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold"
              >
                تمديد وتفعيل الآن
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
