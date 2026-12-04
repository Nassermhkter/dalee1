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
  Megaphone,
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
import {
  AdminPageHeader,
  EmptyState,
  FilterDrawer,
  LoadingState,
  ResponsiveDataTable,
} from '../../components/admin/ui/index.ts';
import type { AdminNavIntent } from './AdminPanel.tsx';

export function AdminAdsView({ navIntent }: { navIntent?: AdminNavIntent | null }) {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();

  const [ads, setAds] = useState<Advertisement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<number | null>(null);

  const [extendAd, setExtendAd] = useState<Advertisement | null>(null);
  const [extendDays, setExtendDays] = useState('14');

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.openCreate) {
      setEditingAdId(null);
      setFormModalOpen(true);
    }
    if (typeof navIntent.statusFilter === 'string') {
      setStatusFilter(navIntent.statusFilter);
    }
  }, [navIntent]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (typeFilter) qs.set('type', typeFilter);
      if (categoryFilter) qs.set('categoryId', categoryFilter);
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
  }, [q, statusFilter, typeFilter, categoryFilter, dateFrom, dateTo, getFreshToken, showToast]);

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

  const resetFilters = () => {
    setQ('');
    setStatusFilter('');
    setTypeFilter('');
    setCategoryFilter('');
    setDateFrom('');
    setDateTo('');
  };

  const activeFilterCount = [statusFilter, typeFilter, categoryFilter, dateFrom, dateTo].filter(
    Boolean
  ).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="إدارة الإعلانات"
        description="إضافة، تعديل، معاينة، تمييز، تمديد مدة الإعلانات المنتهية، وإدارة حالات النشر."
        meta={
          <span className="text-xs font-bold text-slate-500 tabular-nums">({ads.length})</span>
        }
        actions={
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
        }
      />

      {/* Filter Bar (Drawer on mobile, inline grid on desktop) */}
      <FilterDrawer
        activeCount={activeFilterCount}
        onReset={resetFilters}
        title="تصفية الإعلانات"
        searchSlot={
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث بالعنوان أو المعلن أو المدينة..."
              className="w-full h-11 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs focus:bg-white focus:outline-none"
            />
          </div>
        }
      >
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="تصفية حسب الحالة"
          className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
        >
          <option value="">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="pending_review">قيد مراجعة الإدارة</option>
          <option value="revision_requested">مطلوب تعديل من العميل</option>
          <option value="rejected">مرفوض</option>
          <option value="suspended">معلق إدارياً</option>
          <option value="expired">منتهي</option>
          <option value="draft">مسودة</option>
          <option value="paused">متوقف مؤقتاً</option>
          <option value="archived">مؤرشف</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="تصفية حسب النوع"
          className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
        >
          <option value="">كل الأنواع</option>
          {Object.entries(AD_TYPE_LABELS).map(([k, lbl]) => (
            <option key={k} value={k}>
              {lbl}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="تصفية حسب التصنيف"
          className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
        >
          <option value="">كل التصنيفات</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 md:contents gap-2.5">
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
      </FilterDrawer>

      {/* Ads List */}
      {loading ? (
        <LoadingState rows={5} variant="list" />
      ) : ads.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="لا توجد إعلانات مطابقة"
          description="يمكنك تغيير معايير التصفية أو إضافة إعلان جديد عبر المعالج الإرشادي."
          action={
            activeFilterCount > 0 || q ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-900"
              >
                مسح التصفية وعرض الكل
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingAdId(null);
                  setFormModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-5 min-h-[42px] rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة إعلان جديد</span>
              </button>
            )
          }
        />
      ) : (
        <ResponsiveDataTable
          items={ads}
          keyExtractor={(ad) => ad.id}
          headers={[
            { key: 'ad', label: 'الإعلان' },
            { key: 'type', label: 'النوع والتصنيف' },
            { key: 'price', label: 'السعر' },
            { key: 'status', label: 'الحالة' },
            { key: 'expires', label: 'الانتهاء' },
            { key: 'views', label: 'المشاهدات' },
            { key: 'actions', label: 'إجراءات' },
          ]}
          renderMobileCard={(ad) => (
            <div className="p-3.5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-100">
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

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAdId(ad.id);
                    setFormModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 min-h-[40px] rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>

                {ad.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(ad, 'paused')}
                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>إيقاف</span>
                  </button>
                ) : ad.status === 'expired' ? (
                  <button
                    type="button"
                    onClick={() => setExtendAd(ad)}
                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تمديد</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(ad, 'active')}
                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>نشر</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleToggleFeatured(ad)}
                  className={`inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl border text-xs font-semibold ${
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
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-600 flex items-center justify-center"
                >
                  <Clock className="w-4 h-4" />
                </button>

                <a
                  href={`/ad/${encodeURIComponent(ad.slug)}?preview=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="معاينة الإعلان"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-600 flex items-center justify-center"
                >
                  <Eye className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => handleDelete(ad)}
                  title="حذف"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mr-auto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          renderDesktopRow={(ad) => (
            <tr className="hover:bg-slate-50/70">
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
              <td className="py-3 px-4 whitespace-nowrap">
                <div className="font-semibold text-slate-800">
                  {AD_TYPE_LABELS[ad.advertisementType]}
                </div>
                <div className="text-[11px] text-slate-500">{ad.categoryName}</div>
              </td>
              <td className="py-3 px-4 whitespace-nowrap tabular-nums font-semibold text-slate-900">
                {formatPrice(ad.price, ad.currency) || '—'}
              </td>
              <td className="py-3 px-4 whitespace-nowrap">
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
              <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">
                {ad.expiresAt ? formatArabicDate(ad.expiresAt) : 'دائم'}
              </td>
              <td className="py-3 px-4 whitespace-nowrap tabular-nums font-bold text-slate-900">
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
          )}
        />
      )}

      {/* Create/Edit 5-Step Modal */}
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
            <h3 className="font-display text-lg font-bold text-slate-900">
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
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExtendAd(null)}
                className="px-4 min-h-[42px] rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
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
