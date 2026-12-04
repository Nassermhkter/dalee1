import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X, FileText } from 'lucide-react';
import { CmsPage } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { formatArabicDate } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import {
  AdminPageHeader,
  CollapsibleSection,
  EmptyState,
  LoadingState,
  ResponsiveDataTable,
} from '../../components/admin/ui/index.ts';

export function AdminPagesView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();

  const [pages, setPages] = useState<CmsPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CmsPage | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);

  const [vision, setVision] = useState('');
  const [mission, setMission] = useState('');
  const [goalsText, setGoalsText] = useState('');
  const [extraInfo, setExtraInfo] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState('');

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        slug,
        content,
        featuredImage,
        metaDescription,
        isPublished,
        vision,
        mission,
        goalsText,
        extraInfo,
      }),
    [title, slug, content, featuredImage, metaDescription, isPublished, vision, mission, goalsText, extraInfo]
  );
  const isDirty = showForm && Boolean(initialSnapshot) && currentSnapshot !== initialSnapshot;
  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(isDirty);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: CmsPage[] }>('/api/admin/pages', getFreshToken);
      setPages(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب الصفحات', 'error');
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
    setSlug('');
    setContent('');
    setFeaturedImage('');
    setMetaDescription('');
    setVision('');
    setMission('');
    setGoalsText('');
    setExtraInfo('');
    setIsPublished(true);
    setInitialSnapshot(
      JSON.stringify({
        title: '',
        slug: '',
        content: '',
        featuredImage: '',
        metaDescription: '',
        isPublished: true,
        vision: '',
        mission: '',
        goalsText: '',
        extraInfo: '',
      })
    );
    setShowForm(true);
  };

  const openEdit = (p: CmsPage) => {
    const init = {
      title: p.title,
      slug: p.slug,
      content: p.content,
      featuredImage: p.featuredImage || '',
      metaDescription: p.metaDescription || '',
      isPublished: p.isPublished,
      vision: (p.extraData?.vision as string) || '',
      mission: (p.extraData?.mission as string) || '',
      goalsText: Array.isArray(p.extraData?.goals) ? (p.extraData.goals as string[]).join('\n') : '',
      extraInfo: (p.extraData?.extraInfo as string) || '',
    };
    setEditing(p);
    setTitle(init.title);
    setSlug(init.slug);
    setContent(init.content);
    setFeaturedImage(init.featuredImage);
    setMetaDescription(init.metaDescription);
    setVision(init.vision);
    setMission(init.mission);
    setGoalsText(init.goalsText);
    setExtraInfo(init.extraInfo);
    setIsPublished(init.isPublished);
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
      const extraData: Record<string, any> = {};
      if (slug === 'about' || vision || mission || goalsText || extraInfo) {
        extraData.vision = vision;
        extraData.mission = mission;
        extraData.goals = goalsText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean);
        extraData.extraInfo = extraInfo;
      }

      const payload = {
        title,
        slug,
        content,
        featuredImage: featuredImage || null,
        metaDescription: metaDescription || null,
        extraData,
        isPublished,
      };
      if (editing) {
        await adminFetch(`/api/admin/pages/${editing.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم حفظ الصفحة بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/pages', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إنشاء الصفحة بنجاح', 'success');
      }
      setShowForm(false);
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الصفحة', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: CmsPage) => {
    const ok = await confirm({
      title: 'حذف الصفحة',
      message: `هل تريد حذف صفحة «${p.title}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/pages/${p.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف الصفحة', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الصفحة', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="إدارة الصفحات والمحتوى"
        description="تحرير صفحات من نحن، سياسة الخصوصية، شروط الاستخدام، وإنشاء صفحات إضافية للمنصة."
        actions={
          <button
            type="button"
            onClick={openNew}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صفحة</span>
          </button>
        }
      />

      {loading ? (
        <LoadingState rows={4} />
      ) : pages.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="لا توجد صفحات ديناميكية بعد"
          description="أنشئ صفحة جديدة مثل من نحن أو الشركاء لتظهر في المنصة."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صفحة</span>
            </button>
          }
        />
      ) : (
        <ResponsiveDataTable
          items={pages}
          keyExtractor={(p) => p.id}
          headers={[
            { key: 'title', label: 'العنوان' },
            { key: 'slug', label: 'الرابط' },
            { key: 'status', label: 'الحالة' },
            { key: 'updated', label: 'آخر تحديث' },
            { key: 'actions', label: 'إجراءات' },
          ]}
          renderMobileCard={(p) => (
            <div className="p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="font-bold text-sm text-slate-900 truncate">{p.title}</div>
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                  <span dir="ltr">{p.slug === 'about' ? '/about' : `/page/${p.slug}`}</span>
                  <span>·</span>
                  <span className={p.isPublished ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                    {p.isPublished ? 'منشورة' : 'مخفية'}
                  </span>
                  <span>·</span>
                  <span>{formatArabicDate(p.updatedAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  aria-label={`تعديل ${p.title}`}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {!['about', 'privacy', 'terms'].includes(p.slug) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    aria-label={`حذف ${p.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
          renderDesktopRow={(p) => (
            <tr className="hover:bg-slate-50/70">
              <td className="py-3 px-4 font-bold text-slate-900">{p.title}</td>
              <td className="py-3 px-4 text-slate-500" dir="ltr">
                {p.slug === 'about' ? '/about' : `/page/${p.slug}`}
              </td>
              <td className="py-3 px-4">
                <span className={p.isPublished ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                  {p.isPublished ? 'منشورة' : 'مخفية'}
                </span>
              </td>
              <td className="py-3 px-4 text-slate-500">{formatArabicDate(p.updatedAt)}</td>
              <td className="py-3 px-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                    aria-label={`تعديل ${p.title}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {!['about', 'privacy', 'terms'].includes(p.slug) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                      aria-label={`حذف ${p.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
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
          aria-label={editing ? `تحرير: ${editing.title}` : 'صفحة جديدة'}
        >
          <form
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-3xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-slate-200 shrink-0">
              <h3 className="font-display text-base font-bold text-slate-900 truncate">
                {editing ? `تحرير: ${editing.title}` : 'إضافة صفحة جديدة'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الصفحة *</label>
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
                    الرابط المختصر (Slug) *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editing && ['about', 'privacy', 'terms'].includes(editing.slug))}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="مثال: faq أو partners"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">محتوى الصفحة *</label>
                <textarea
                  required
                  rows={6}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm leading-relaxed"
                />
              </div>

              {(slug === 'about' || editing?.slug === 'about') && (
                <CollapsibleSection
                  title="حقول صفحة «من نحن» الإضافية"
                  subtitle="الرؤية والرسالة وأهداف المنصة والمعلومات الإضافية."
                  defaultOpen
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">الرؤية</label>
                      <textarea
                        rows={2}
                        value={vision}
                        onChange={(e) => setVision(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">الرسالة</label>
                      <textarea
                        rows={2}
                        value={mission}
                        onChange={(e) => setMission(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      أهداف المنصة (كل هدف في سطر مستقل)
                    </label>
                    <textarea
                      rows={3}
                      value={goalsText}
                      onChange={(e) => setGoalsText(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">معلومات إضافية</label>
                    <textarea
                      rows={2}
                      value={extraInfo}
                      onChange={(e) => setExtraInfo(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs"
                    />
                  </div>
                </CollapsibleSection>
              )}

              <ImageUploadField
                label="صورة الصفحة البارزة (اختياري)"
                value={featuredImage}
                onChange={setFeaturedImage}
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  وصف محركات البحث (Meta Description)
                </label>
                <input
                  type="text"
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                />
                <span>الصفحة منشورة للزوار</span>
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
                <span>{saving ? 'جاري الحفظ...' : 'حفظ الصفحة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
