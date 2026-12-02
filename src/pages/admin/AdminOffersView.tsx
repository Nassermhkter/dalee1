import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X } from 'lucide-react';
import { Advertisement, Offer } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { CURRENCY_OPTIONS, formatArabicDate, formatPrice } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';

export function AdminOffersView() {
  const { getFreshToken } = useAuth();
  const { settings } = usePlatform();
  const { showToast, confirm } = useToast();

  const [offers, setOffers] = useState<Offer[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Offer | null>(null);

  const [title, setTitle] = useState('');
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
    setEditing(null);
    setTitle('');
    setDescription('');
    setImageUrl('');
    setOldPrice('');
    setNewPrice('');
    setCurrency(settings.default_currency || 'ر.ي');
    setStartAt('');
    setExpiresAt('');
    setAdvertisementId('');
    setIsActive(true);
    setShowForm(true);
  };

  const openEdit = (o: Offer) => {
    setEditing(o);
    setTitle(o.title);
    setDescription(o.description || '');
    setImageUrl(o.imageUrl || '');
    setOldPrice(o.oldPrice ?? '');
    setNewPrice(o.newPrice ?? '');
    setCurrency(o.currency || settings.default_currency || 'ر.ي');
    setStartAt(o.startAt ? o.startAt.slice(0, 16) : '');
    setExpiresAt(o.expiresAt ? o.expiresAt.slice(0, 16) : '');
    setAdvertisementId(o.advertisementId ? String(o.advertisementId) : '');
    setIsActive(o.isActive);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        description: description || null,
        imageUrl: imageUrl || null,
        oldPrice: oldPrice === '' ? null : Number(oldPrice),
        newPrice: Number(newPrice),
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
      load();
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
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف العرض', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">إدارة العروض</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إنشاء عروض وخصومات وربطها بالمتاجر أو المنتجات مع تحديد تواريخ البداية والانتهاء.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة عرض</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">
              {editing ? 'تعديل العرض' : 'عرض جديد'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان العرض *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ربط بمتجر أو منتج (اختياري)
              </label>
              <select
                value={advertisementId}
                onChange={(e) => setAdvertisementId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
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
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">السعر الجديد *</label>
              <input
                type="number"
                step="0.01"
                required
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">العملة</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ البداية</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الانتهاء</label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
              />
            </div>
          </div>
          <ImageUploadField label="صورة العرض" value={imageUrl} onChange={setImageUrl} />
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#172554] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>العرض مفعل</span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ العرض'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
        ) : offers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">لا توجد عروض مسجلة بعد.</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {offers.map((o) => (
                <div key={o.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900">{o.title}</div>
                      {o.adTitle && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          مرتبط بـ: {o.adTitle}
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
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(o)}
                        aria-label={`حذف ${o.title}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-bold">العنوان</th>
                    <th className="py-3 px-4 font-bold">السعر الجديد / السابق</th>
                    <th className="py-3 px-4 font-bold">الانتهاء</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {offers.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{o.title}</div>
                        {o.adTitle && (
                          <div className="text-[11px] text-slate-400">مرتبط بـ: {o.adTitle}</div>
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
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(o)}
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
    </div>
  );
}
