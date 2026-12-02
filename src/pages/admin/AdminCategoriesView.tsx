import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X } from 'lucide-react';
import { Category } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { CATEGORY_ICON_OPTIONS, CategoryVisual } from '../../components/common/CategoryIcon.tsx';

export function AdminCategoriesView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap, uiDisplayConfig } = usePlatform();
  const { showToast, confirm } = useToast();

  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Layers');
  const [image, setImage] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: Category[] }>('/api/admin/categories', getFreshToken);
      setItems(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب التصنيفات', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setIcon('Layers');
    setImage('');
    setSortOrder(items.length + 1);
    setIsActive(true);
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setIcon(cat.icon || 'Layers');
    setImage(cat.image || '');
    setSortOrder(cat.sortOrder);
    setIsActive(cat.isActive);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        description: description || null,
        icon,
        image: image || null,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await adminFetch(`/api/admin/categories/${editing.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم تعديل التصنيف بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/categories', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة التصنيف بنجاح', 'success');
      }
      setShowForm(false);
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ التصنيف', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    const ok = await confirm({
      title: 'حذف التصنيف',
      message: `هل تريد حذف تصنيف «${cat.name}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/categories/${cat.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف التصنيف بنجاح', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف التصنيف', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">إدارة التصنيفات والأيقونات</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إضافة وتعديل وحذف وترتيب تصنيفات الإعلانات واختيار الأيقونة المناسبة لكل تصنيف.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة تصنيف</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">
              {editing ? 'تعديل التصنيف' : 'تصنيف جديد'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم التصنيف *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الترتيب</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Visual Arabic Icon Picker + Live Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">
                اختر أيقونة التصنيف ({CATEGORY_ICON_OPTIONS.length} أيقونة)
              </label>
              <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                <span>معاينة:</span>
                <CategoryVisual
                  icon={icon}
                  image={image || null}
                  name={name || 'تصنيف'}
                  mode={uiDisplayConfig.categoryDisplayMode}
                  shape={uiDisplayConfig.categoryIconShape}
                  size="sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-60 overflow-y-auto p-1">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const IconComp = opt.Component;
                const selected = icon === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIcon(opt.key)}
                    className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-all ${
                      selected
                        ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] ring-2 ring-[#2563EB]/20 font-bold'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <IconComp className="w-5 h-5" />
                    <span className="text-[11px] leading-tight line-clamp-1">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">وصف مختصر</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <ImageUploadField label="صورة التصنيف (اختياري)" value={image} onChange={setImage} />
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#172554] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>التصنيف نشط وظاهر للزوار</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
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
              <span>{saving ? 'جاري الحفظ...' : 'حفظ'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">لا توجد تصنيفات بعد.</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {items.map((cat) => (
                <div key={cat.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryVisual
                      icon={cat.icon}
                      image={cat.image}
                      name={cat.name}
                      mode={uiDisplayConfig.categoryDisplayMode}
                      shape={uiDisplayConfig.categoryIconShape}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{cat.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2">
                        <span className="tabular-nums">ترتيب {cat.sortOrder}</span>
                        <span>·</span>
                        <span className={cat.isActive ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                          {cat.isActive ? 'نشط' : 'معطل'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label={`تعديل ${cat.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      aria-label={`حذف ${cat.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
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
                    <th className="py-3 px-4 font-bold">الترتيب</th>
                    <th className="py-3 px-4 font-bold">الأيقونة</th>
                    <th className="py-3 px-4 font-bold">الاسم</th>
                    <th className="py-3 px-4 font-bold">الرابط (Slug)</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 tabular-nums font-bold">{cat.sortOrder}</td>
                      <td className="py-3 px-4">
                        <CategoryVisual
                          icon={cat.icon}
                          image={cat.image}
                          name={cat.name}
                          mode={uiDisplayConfig.categoryDisplayMode}
                          shape={uiDisplayConfig.categoryIconShape}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{cat.name}</td>
                      <td className="py-3 px-4 text-slate-500">{cat.slug}</td>
                      <td className="py-3 px-4">
                        <span className={cat.isActive ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                          {cat.isActive ? 'نشط' : 'معطل'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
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
