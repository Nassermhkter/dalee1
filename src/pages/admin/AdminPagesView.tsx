import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X } from 'lucide-react';
import { CmsPage } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { formatArabicDate } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';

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

  // Extra fields specifically for About page
  const [vision, setVision] = useState('');
  const [mission, setMission] = useState('');
  const [goalsText, setGoalsText] = useState('');
  const [extraInfo, setExtraInfo] = useState('');
  const [saving, setSaving] = useState(false);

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
    setShowForm(true);
  };

  const openEdit = (p: CmsPage) => {
    setEditing(p);
    setTitle(p.title);
    setSlug(p.slug);
    setContent(p.content);
    setFeaturedImage(p.featuredImage || '');
    setMetaDescription(p.metaDescription || '');
    setVision((p.extraData?.vision as string) || '');
    setMission((p.extraData?.mission as string) || '');
    setGoalsText(
      Array.isArray(p.extraData?.goals) ? (p.extraData.goals as string[]).join('\n') : ''
    );
    setExtraInfo((p.extraData?.extraInfo as string) || '');
    setIsPublished(p.isPublished);
    setShowForm(true);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
            إدارة الصفحات والمحتوى
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تحرير صفحات من نحن، سياسة الخصوصية، شروط الاستخدام، وإنشاء صفحات إضافية للمنصة.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة صفحة</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">
              {editing ? `تحرير: ${editing.title}` : 'صفحة جديدة'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الصفحة *</label>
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
                الرابط المختصر (Slug) *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editing && ['about', 'privacy', 'terms'].includes(editing.slug))}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="مثال: faq أو partners"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm disabled:opacity-60"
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
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-extrabold text-[#172554]">
                حقول صفحة «من نحن» الإضافية
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">الرؤية</label>
                  <textarea
                    rows={2}
                    value={vision}
                    onChange={(e) => setVision(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">الرسالة</label>
                  <textarea
                    rows={2}
                    value={mission}
                    onChange={(e) => setMission(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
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
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">معلومات إضافية</label>
                <textarea
                  rows={2}
                  value={extraInfo}
                  onChange={(e) => setExtraInfo(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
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
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#172554] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>الصفحة منشورة للزوار</span>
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
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الصفحة'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {pages.map((p) => (
                <div key={p.id} className="p-3.5 flex items-center justify-between gap-3">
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
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 flex items-center justify-center"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {!['about', 'privacy', 'terms'].includes(p.slug) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label={`حذف ${p.title}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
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
                    <th className="py-3 px-4 font-bold">الرابط</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">آخر تحديث</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pages.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{p.title}</td>
                      <td className="py-3 px-4 text-slate-500">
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
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {!['about', 'privacy', 'terms'].includes(p.slug) && (
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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
