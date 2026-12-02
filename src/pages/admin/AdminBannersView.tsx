import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Edit2, Trash2, Save, X, Image as ImageIcon, Video, Upload, Loader2 } from 'lucide-react';
import { Banner, BannerMediaType, BannerPlacement, DeviceTarget } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch, uploadAdminVideo } from '../../lib/adminApi.ts';
import { BANNER_PLACEMENT_LABELS, formatArabicDate } from '../../lib/format.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { SafeImage } from '../../components/common/SafeImage.tsx';

function isBannerVideo(b: Pick<Banner, 'mediaType' | 'imageUrl'>): boolean {
  if (b.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(b.imageUrl || '');
}

export function AdminBannersView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();
  const videoFileRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<BannerMediaType>('image');
  const [imageUrl, setImageUrl] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [placement, setPlacement] = useState<BannerPlacement>('home_hero');
  const [deviceTarget, setDeviceTarget] = useState<DeviceTarget>('all');
  const [startAt, setStartAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: Banner[] }>('/api/admin/banners', getFreshToken);
      setItems(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب البنرات', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 16) : '');

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setMediaType('image');
    setImageUrl('');
    setTargetUrl('');
    setPlacement('home_hero');
    setDeviceTarget('all');
    setStartAt('');
    setExpiresAt('');
    setIsActive(true);
    setSortOrder(items.length + 1);
    setShowForm(true);
  };

  const openEdit = (b: Banner) => {
    setEditing(b);
    setTitle(b.title);
    setDescription(b.description || '');
    setMediaType(isBannerVideo(b) ? 'video' : 'image');
    setImageUrl(b.imageUrl);
    setTargetUrl(b.targetUrl || '');
    setPlacement(b.placement);
    setDeviceTarget(b.deviceTarget);
    setStartAt(toDateInput(b.startAt));
    setExpiresAt(toDateInput(b.expiresAt));
    setIsActive(b.isActive);
    setSortOrder(b.sortOrder);
    setShowForm(true);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const url = await uploadAdminVideo(file, getFreshToken);
      setImageUrl(url);
      showToast('تم رفع فيديو البنر بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الفيديو', 'error');
    } finally {
      setUploadingVideo(false);
      if (videoFileRef.current) videoFileRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        description: description || null,
        mediaType,
        imageUrl,
        targetUrl: targetUrl || null,
        placement,
        deviceTarget,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
        sortOrder: Number(sortOrder) || 0,
      };
      if (editing) {
        await adminFetch(`/api/admin/banners/${editing.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم تحديث البنر بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/banners', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة البنر بنجاح', 'success');
      }
      setShowForm(false);
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ البنر', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: Banner) => {
    const ok = await confirm({
      title: 'حذف البنر',
      message: `هل تريد حذف البنر «${b.title}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/banners/${b.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف البنر', 'success');
      await load();
      refreshBootstrap();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف البنر', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
            إدارة الرول أب والبنرات الإعلانية
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إضافة بنرات صور أو فيديو، وتحديد مواضع ظهورها والأجهزة المستهدفة وجدولتها الزمنية.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة بنر</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              {editing ? 'تعديل البنر' : 'إضافة بنر جديد'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">العنوان *</label>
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
                الرابط عند الضغط
              </label>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/ads أو https://..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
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

          {/* Banner Media Type Toggle (Image or Video) */}
          <div className="space-y-3 pt-1">
            <label className="block text-xs font-bold text-slate-700">نوع وسائط البنر *</label>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
              <button
                type="button"
                onClick={() => setMediaType('image')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  mediaType === 'image'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>صورة بنر</span>
              </button>
              <button
                type="button"
                onClick={() => setMediaType('video')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  mediaType === 'video'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>فيديو بنر</span>
              </button>
            </div>

            {mediaType === 'image' ? (
              <ImageUploadField label="صورة البنر *" value={imageUrl} onChange={setImageUrl} />
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  ملف أو رابط الفيديو *
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    required
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="رابط فيديو MP4 / WebM أو ارفع فيديو من جهازك"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    ref={videoFileRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/ogg"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingVideo}
                    onClick={() => videoFileRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    {uploadingVideo ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{uploadingVideo ? 'جاري الرفع...' : 'رفع فيديو'}</span>
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="h-10 px-3 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 text-xs"
                      aria-label="إزالة الفيديو"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  الصيغ المدعومة: MP4, WebM, MOV, OGG بحد أقصى 20 ميجابايت. يُعرض تلقائياً بصوت مكتوم وحلقة متكررة.
                </p>
                {imageUrl && (
                  <div className="w-full sm:w-64 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    <video
                      src={imageUrl}
                      controls
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">مكان الظهور</label>
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as BannerPlacement)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              >
                {Object.entries(BANNER_PLACEMENT_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الجهاز المستهدف</label>
              <select
                value={deviceTarget}
                onChange={(e) => setDeviceTarget(e.target.value as DeviceTarget)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              >
                <option value="all">جميع الأجهزة</option>
                <option value="desktop">الكمبيوتر فقط</option>
                <option value="mobile">الهاتف فقط</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ترتيب الظهور</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                تاريخ بداية الظهور (اختياري)
              </label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                تاريخ انتهاء الظهور (اختياري)
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>البنر مفعل</span>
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
              disabled={saving || uploadingVideo}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ البنر'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">جاري التحميل...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-sm text-slate-500">لا توجد بنرات مسجلة بعد.</div>
        ) : (
          items.map((b) => {
            const videoMode = isBannerVideo(b);
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/6] bg-slate-100 relative">
                  {videoMode ? (
                    <video
                      src={b.imageUrl}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={b.imageUrl}
                      alt={b.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 text-slate-900 text-[11px] font-bold border border-slate-200">
                    {videoMode ? <Video className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                    <span>{videoMode ? 'فيديو' : 'صورة'}</span>
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">
                      {BANNER_PLACEMENT_LABELS[b.placement]}
                    </span>
                    <span className={b.isActive ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                      {b.isActive ? 'مفعل' : 'متوقف'}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm">{b.title}</div>
                  <div className="text-[11px] text-slate-500">
                    الجهاز: {b.deviceTarget === 'all' ? 'الكل' : b.deviceTarget === 'desktop' ? 'كمبيوتر' : 'هاتف'}
                    {b.expiresAt ? ` · ينتهي ${formatArabicDate(b.expiresAt)}` : ''}
                  </div>
                  <div className="mt-auto pt-2 flex justify-end gap-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-slate-100 text-xs font-bold text-slate-900"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-red-50 text-xs font-bold text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
