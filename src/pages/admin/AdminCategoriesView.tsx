import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X, Layers } from 'lucide-react';
import { Category } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { CATEGORY_ICON_OPTIONS, CategoryVisual } from '../../components/common/CategoryIcon.tsx';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
  ResponsiveDataTable,
} from '../../components/admin/ui/index.ts';
import type { AdminNavIntent } from './AdminPanel.tsx';

export function AdminCategoriesView({ navIntent }: { navIntent?: AdminNavIntent | null }) {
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
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');

  const formSnapshot = useMemo(
    () => JSON.stringify({ name, description, icon, image, sortOrder, isActive }),
    [name, description, icon, image, sortOrder, isActive]
  );
  const isDirty = showForm && Boolean(initialFormSnapshot) && formSnapshot !== initialFormSnapshot;
  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(isDirty);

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

  const openNew = useCallback(() => {
    setEditing(null);
    const nextOrder = items.length + 1;
    setName('');
    setDescription('');
    setIcon('Layers');
    setImage('');
    setSortOrder(nextOrder);
    setIsActive(true);
    setInitialFormSnapshot(
      JSON.stringify({
        name: '',
        description: '',
        icon: 'Layers',
        image: '',
        sortOrder: nextOrder,
        isActive: true,
      })
    );
    setShowForm(true);
  }, [items.length]);

  useEffect(() => {
    if (navIntent?.openCreate) {
      openNew();
    }
  }, [navIntent?.nonce, navIntent?.openCreate, openNew]);

  const openEdit = (cat: Category) => {
    setEditing(cat);
    const nextDesc = cat.description || '';
    const nextIcon = cat.icon || 'Layers';
    const nextImage = cat.image || '';
    setName(cat.name);
    setDescription(nextDesc);
    setIcon(nextIcon);
    setImage(nextImage);
    setSortOrder(cat.sortOrder);
    setIsActive(cat.isActive);
    setInitialFormSnapshot(
      JSON.stringify({
        name: cat.name,
        description: nextDesc,
        icon: nextIcon,
        image: nextImage,
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
      })
    );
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
    const linkedCount = cat.adsCount ?? 0;
    if (linkedCount > 0) {
      showToast(
        `لا يمكن حذف تصنيف «${cat.name}» لوجود ${linkedCount} إعلان مرتبط به. يمكنك تعطيله مؤقتاً أو نقل الإعلانات أولاً.`,
        'error'
      );
      return;
    }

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
      <AdminPageHeader
        title="إدارة التصنيفات والأيقونات"
        description="إضافة وتعديل وحذف وترتيب تصنيفات الإعلانات، متابعة عدد الإعلانات المرتبطة، واختيار الأيقونة المناسبة لكل تصنيف."
        actions={
          <button
            type="button"
            onClick={openNew}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة تصنيف</span>
          </button>
        }
      />

      {loading ? (
        <LoadingState rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="لا توجد تصنيفات بعد"
          description="أضف تصنيفاً جديداً لتنظيم الإعلانات والخدمات على المنصة."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة تصنيف</span>
            </button>
          }
        />
      ) : (
        <ResponsiveDataTable
          items={items}
          keyExtractor={(cat) => cat.id}
          headers={[
            { key: 'order', label: 'الترتيب' },
            { key: 'icon', label: 'الأيقونة' },
            { key: 'name', label: 'الاسم' },
            { key: 'adsCount', label: 'الإعلانات المرتبطة' },
            { key: 'slug', label: 'الرابط (Slug)' },
            { key: 'status', label: 'الحالة' },
            { key: 'actions', label: 'إجراءات' },
          ]}
          renderMobileCard={(cat) => {
            const linkedCount = cat.adsCount ?? 0;
            return (
              <div className="p-3.5 flex items-center justify-between gap-3">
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
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="tabular-nums">ترتيب {cat.sortOrder}</span>
                      <span>·</span>
                      <span className="tabular-nums font-semibold text-slate-700">
                        {linkedCount} إعلان
                      </span>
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
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    aria-label={`حذف ${cat.name}`}
                    title={linkedCount > 0 ? 'مرتبط بإعلانات — التعطيل متاح عبر التعديل' : 'حذف التصنيف'}
                    className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center ${
                      linkedCount > 0
                        ? 'bg-slate-50 border-slate-200 text-slate-400'
                        : 'bg-red-50 border-red-200 text-red-600'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          }}
          renderDesktopRow={(cat) => {
            const linkedCount = cat.adsCount ?? 0;
            return (
              <tr className="hover:bg-slate-50/70">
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
                <td className="py-3 px-4 tabular-nums font-semibold text-slate-700">
                  {linkedCount} إعلان
                </td>
                <td className="py-3 px-4 text-slate-500" dir="ltr">
                  {cat.slug}
                </td>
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
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                      aria-label={`تعديل ${cat.name}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      title={linkedCount > 0 ? 'مرتبط بإعلانات' : 'حذف التصنيف'}
                      className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center ${
                        linkedCount > 0
                          ? 'text-slate-300 hover:bg-slate-100'
                          : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                      }`}
                      aria-label={`حذف ${cat.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          }}
        />
      )}

      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'تعديل التصنيف' : 'تصنيف جديد'}
        >
          <form
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-slate-200 shrink-0">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editing ? `تعديل التصنيف: ${editing.name}` : 'إضافة تصنيف جديد'}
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

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم التصنيف *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الترتيب</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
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
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-56 overflow-y-auto p-1">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const IconComp = opt.Component;
                    const selected = icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIcon(opt.key)}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2.5 min-h-[64px] rounded-xl border text-center transition-all ${
                          selected
                            ? 'border-slate-900 bg-slate-900 text-white font-bold'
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
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>

              <ImageUploadField label="صورة التصنيف (اختياري)" value={image} onChange={setImage} />

              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>التصنيف نشط وظاهر للزوار</span>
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
                <span>{saving ? 'جاري الحفظ...' : 'حفظ التصنيف'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
