import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X, Tag, ExternalLink, Percent } from 'lucide-react';
import { Advertisement, Offer } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { CURRENCY_OPTIONS, formatArabicDate, formatPrice } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
  ResponsiveDataTable,
} from '../../components/admin/ui/index.ts';

function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminOffersView() {
  const { getFreshToken } = useAuth();
  const { settings, refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();

  const [offers, setOffers] = useState<Offer[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Offer | null>(null);

  const [title, setTitle] = useState('');
  const [providerName, setProviderName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [currency, setCurrency] = useState(settings.default_currency || 'ر.ي');
  const [startAt, setStartAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [advertisementId, setAdvertisementId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState('');

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        providerName,
        description,
        imageUrl,
        oldPrice,
        newPrice,
        currency,
        startAt,
        expiresAt,
        advertisementId,
        isActive,
      }),
    [
      title,
      providerName,
      description,
      imageUrl,
      oldPrice,
      newPrice,
      currency,
      startAt,
      expiresAt,
      advertisementId,
      isActive,
    ]
  );

  const isDirty = showForm && Boolean(initialSnapshot) && currentSnapshot !== initialSnapshot;
  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(isDirty);

  const discountPreview = useMemo(() => {
    const oldNum = Number(oldPrice);
    const newNum = Number(newPrice || 0);
    if (!Number.isFinite(oldNum) || oldNum <= 0 || !Number.isFinite(newNum) || newNum >= oldNum) {
      return null;
    }
    const percent = Math.round(((oldNum - newNum) / oldNum) * 100);
    const savings = oldNum - newNum;
    return { percent, savings };
  }, [oldPrice, newPrice]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [offersRes, adsRes] = await Promise.all([
        adminFetch<{ items: Offer[] }>('/api/admin/offers', getFreshToken),
        adminFetch<{ items: Advertisement[] }>('/api/admin/ads', getFreshToken),
      ]);
      setOffers(offersRes.items || []);
      setAds(adsRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب العروض', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    const defCurrency = settings.default_currency || 'ر.ي';
    setEditing(null);
    setTitle('');
    setProviderName('');
    setDescription('');
    setImageUrl('');
    setOldPrice('');
    setNewPrice('');
    setCurrency(defCurrency);
    setStartAt('');
    setExpiresAt('');
    setAdvertisementId('');
    setIsActive(true);
    setInitialSnapshot(
      JSON.stringify({
        title: '',
        providerName: '',
        description: '',
        imageUrl: '',
        oldPrice: '',
        newPrice: '',
        currency: defCurrency,
        startAt: '',
        expiresAt: '',
        advertisementId: '',
        isActive: true,
      })
    );
    setShowForm(true);
  };

  const openEdit = (o: Offer) => {
    const init = {
      title: o.title,
      providerName: o.providerName || '',
      description: o.description || '',
      imageUrl: o.imageUrl || '',
      oldPrice: o.oldPrice ?? '',
      newPrice: o.newPrice ?? '',
      currency: o.currency || settings.default_currency || 'ر.ي',
      startAt: toLocalDateTimeInput(o.startAt),
      expiresAt: toLocalDateTimeInput(o.expiresAt),
      advertisementId: o.advertisementId ? String(o.advertisementId) : '',
      isActive: o.isActive,
    };
    setEditing(o);
    setTitle(init.title);
    setProviderName(init.providerName);
    setDescription(init.description);
    setImageUrl(init.imageUrl);
    setOldPrice(init.oldPrice);
    setNewPrice(init.newPrice);
    setCurrency(init.currency);
    setStartAt(init.startAt);
    setExpiresAt(init.expiresAt);
    setAdvertisementId(init.advertisementId);
    setIsActive(init.isActive);
    setInitialSnapshot(JSON.stringify(init));
    setShowForm(true);
  };

  const closeForm = async () => {
    const ok = await confirmDiscardIfDirty();
    if (!ok) return;
    setShowForm(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        providerName: providerName.trim() || null,
        description: description || null,
        imageUrl: imageUrl || null,
        oldPrice: oldPrice === '' ? null : Number(oldPrice),
        newPrice: newPrice === '' ? 0 : Number(newPrice),
        currency,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        advertisementId: advertisementId ? Number(advertisementId) : null,
        isActive,
      };
      if (editing) {
        await adminFetch(`/api/admin/offers/${editing.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم تحديث العرض بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/offers', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة العرض بنجاح', 'success');
      }
      setShowForm(false);
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ العرض', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (o: Offer) => {
    const ok = await confirm({
      title: 'حذف العرض',
      message: `هل تريد حذف عرض «${o.title}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/offers/${o.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف العرض', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف العرض', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="إدارة العروض والخصومات"
        description="تظهر العروض المفعلة تلقائياً في المنصة وفي صفحة العروض والخصومات (/offers). يمكن إضافة بنرات الرول الفيديو والصور من قسم «البنرات»."
        actions={
          <>
            <a
              href="/offers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>معاينة صفحة العروض</span>
            </a>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة عرض</span>
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingState rows={5} />
      ) : offers.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="لا توجد عروض مسجلة بعد"
          description="أضف أول عرض أو خصم حصري ليظهر مباشرة للعملاء."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة عرض</span>
            </button>
          }
        />
      ) : (
        <ResponsiveDataTable
          items={offers}
          keyExtractor={(o) => o.id}
          headers={[
            { key: 'title', label: 'العنوان' },
            { key: 'price', label: 'السعر الجديد / السابق' },
            { key: 'expires', label: 'الانتهاء' },
            { key: 'status', label: 'الحالة' },
            { key: 'actions', label: 'إجراءات' },
          ]}
          renderMobileCard={(o) => (
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900">{o.title}</div>
                  {(o.providerName || o.advertiserName || o.adTitle) && (
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {o.providerName || o.advertiserName || `مرتبط بـ: ${o.adTitle}`}
                    </div>
                  )}
                </div>
                <span
                  className={`text-xs font-bold shrink-0 ${
                    o.isActive ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  {o.isActive ? 'مفعل' : 'متوقف'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs tabular-nums">
                  <span className="font-extrabold text-slate-900">
                    {formatPrice(o.newPrice, o.currency)}
                  </span>
                  {o.oldPrice && (
                    <span className="text-slate-400 line-through mr-2">
                      {formatPrice(o.oldPrice, o.currency)}
                    </span>
                  )}
                  {o.expiresAt && (
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      ينتهي: {formatArabicDate(o.expiresAt)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(o)}
                    aria-label={`تعديل ${o.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(o)}
                    aria-label={`حذف ${o.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
          renderDesktopRow={(o) => (
            <tr className="hover:bg-slate-50/70">
              <td className="py-3 px-4">
                <div className="font-bold text-slate-900">{o.title}</div>
                {(o.providerName || o.advertiserName || o.adTitle) && (
                  <div className="text-[11px] text-slate-400">
                    {o.providerName || o.advertiserName || `مرتبط بـ: ${o.adTitle}`}
                  </div>
                )}
              </td>
              <td className="py-3 px-4 tabular-nums">
                <span className="font-bold text-slate-900">
                  {formatPrice(o.newPrice, o.currency)}
                </span>
                {o.oldPrice && (
                  <span className="text-slate-400 line-through mr-2">
                    {formatPrice(o.oldPrice, o.currency)}
                  </span>
                )}
              </td>
              <td className="py-3 px-4 tabular-nums text-slate-600">
                {o.expiresAt ? formatArabicDate(o.expiresAt) : 'غير محدد'}
              </td>
              <td className="py-3 px-4">
                <span className={o.isActive ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                  {o.isActive ? 'مفعل' : 'متوقف'}
                </span>
              </td>
              <td className="py-3 px-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(o)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                    aria-label={`تعديل ${o.title}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(o)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                    aria-label={`حذف ${o.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          )}
        />
      )}

      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'تعديل العرض' : 'عرض جديد'}
        >
          <form
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-slate-200 shrink-0">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editing ? `تعديل العرض: ${editing.title}` : 'إضافة عرض جديد'}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان العرض *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    اسم المتجر أو مقدم العرض (اختياري)
                  </label>
                  <input
                    type="text"
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    placeholder="مثال: متجر النخبة / مركز الرواد"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ربط بمتجر أو منتج (اختياري)
                  </label>
                  <select
                    value={advertisementId}
                    onChange={(e) => setAdvertisementId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    <option value="">بدون ربط</option>
                    {ads.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تفاصيل العرض</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">السعر السابق</label>
                  <input
                    type="number"
                    step="0.01"
                    value={oldPrice}
                    onChange={(e) => setOldPrice(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    السعر الجديد (اختياري)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="اتركه فارغاً أو 0 للعروض العامة"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">العملة</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {discountPreview && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
                  <div className="inline-flex items-center gap-1.5 font-bold">
                    <Percent className="w-4 h-4 text-emerald-700" />
                    <span>معاينة نسبة الخصم التلقائية:</span>
                  </div>
                  <div className="font-extrabold tabular-nums">
                    خصم {discountPreview.percent}% (توفير{' '}
                    {formatPrice(String(discountPreview.savings), currency)})
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    تاريخ البداية (اتركه فارغاً ليظهر فوراً)
                  </label>
                  <input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الانتهاء</label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                  />
                </div>
              </div>

              <ImageUploadField label="صورة العرض" value={imageUrl} onChange={setImageUrl} />

              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>العرض مفعل</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 px-4 sm:px-6 py-3 border-t border-slate-200 bg-[#F8FAFC] shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ العرض'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
