import React, { useEffect, useState } from 'react';
import { Save, ArrowUp, ArrowDown, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { AD_TYPE_LABELS, CURRENCY_OPTIONS } from '../../lib/format.ts';
import {
  AdType,
  CategoryDisplayMode,
  CategoryIconShape,
  CategoryIconSize,
  HomeSectionConfig,
  SocialLink,
  UiDisplayConfig,
  WhatsNewConfig,
} from '../../types/daleel.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { CategoryVisual } from '../../components/common/CategoryIcon.tsx';

export function AdminSettingsView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [citiesText, setCitiesText] = useState('');
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>([]);
  const [whatsNew, setWhatsNew] = useState<WhatsNewConfig>({
    visible: true,
    limit: 6,
    types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
    sortBy: 'newest',
  });
  const [uiDisplay, setUiDisplay] = useState<UiDisplayConfig>({
    categoryDisplayMode: 'icon',
    categoryIconShape: 'rounded',
    categoryIconSize: 'md',
    categoryMobileCols: 3,
    categoryDesktopCols: 8,
    adsMobileCols: 2,
    adsDesktopCols: 3,
    defaultAdsView: 'grid',
  });
  const [socials, setSocials] = useState<SocialLink[]>([]);

  useEffect(() => {
    let active = true;
    adminFetch<{ settings: Record<string, string>; socialLinks: SocialLink[] }>(
      '/api/admin/settings',
      getFreshToken
    )
      .then((res) => {
        if (!active) return;
        const s = res.settings || {};
        setSettingsMap(s);
        try {
          const parsedCities = JSON.parse(s.cities_list || '[]');
          setCitiesText(Array.isArray(parsedCities) ? parsedCities.join('\n') : '');
        } catch {
          setCitiesText('');
        }
        try {
          const parsedSec = JSON.parse(s.home_sections || '[]');
          if (Array.isArray(parsedSec)) {
            setHomeSections([...parsedSec].sort((a, b) => a.order - b.order));
          }
        } catch {
          // ignore
        }
        try {
          const parsedWN = JSON.parse(s.whats_new_config || '{}');
          if (parsedWN && typeof parsedWN === 'object') {
            setWhatsNew((prev) => ({ ...prev, ...parsedWN }));
          }
        } catch {
          // ignore
        }
        try {
          const parsedUi = JSON.parse(s.ui_display_config || '{}');
          if (parsedUi && typeof parsedUi === 'object') {
            setUiDisplay((prev) => ({ ...prev, ...parsedUi }));
          }
        } catch {
          // ignore
        }
        setSocials(res.socialLinks || []);
      })
      .catch((err) => showToast(err?.message || 'تعذر جلب الإعدادات', 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getFreshToken, showToast]);

  const setField = (key: string, val: string) => {
    setSettingsMap((prev) => ({ ...prev, [key]: val }));
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const next = [...homeSections];
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setHomeSections(next.map((item, idx) => ({ ...item, order: idx + 1 })));
  };

  const toggleWhatsNewType = (type: AdType) => {
    setWhatsNew((prev) => {
      const exists = prev.types.includes(type);
      const nextTypes = exists ? prev.types.filter((t) => t !== type) : [...prev.types, type];
      return { ...prev, types: nextTypes };
    });
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const citiesArr = citiesText
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);

      const payloadSettings: Record<string, string> = {
        ...settingsMap,
        cities_list: JSON.stringify(citiesArr),
        home_sections: JSON.stringify(homeSections),
        whats_new_config: JSON.stringify(whatsNew),
        ui_display_config: JSON.stringify(uiDisplay),
      };

      await adminFetch('/api/admin/settings', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify({
          settings: payloadSettings,
          socialLinks: socials,
        }),
      });
      await refreshBootstrap();
      showToast('تم حفظ جميع إعدادات المنصة والهوية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">جاري تحميل الإعدادات...</div>;
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
            إعدادات المنصة والهوية البصرية
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تعديل الشعارات، الألوان، نصوص الواجهة، ترتيب أقسام الرئيسية، إعدادات الجديد، والتواصل.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}</span>
        </button>
      </div>

      {/* Identity & Logos */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
        <h3 className="font-display text-base font-bold text-[#172554] border-b border-slate-100 pb-3">
          الهوية العامة والشعارات
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنصة</label>
            <input
              type="text"
              value={settingsMap.site_name || ''}
              onChange={(e) => setField('site_name', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الشعار التسويقي</label>
            <input
              type="text"
              value={settingsMap.site_slogan || ''}
              onChange={(e) => setField('site_slogan', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العملة الافتراضية</label>
            <select
              value={settingsMap.default_currency || 'ر.ي'}
              onChange={(e) => setField('default_currency', e.target.value)}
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

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">الوصف التعريفي (SEO)</label>
          <textarea
            rows={2}
            value={settingsMap.site_description || ''}
            onChange={(e) => setField('site_description', e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <ImageUploadField
            label="الشعار الرئيسي (Header Logo)"
            value={settingsMap.main_logo || ''}
            onChange={(url) => setField('main_logo', url)}
          />
          <ImageUploadField
            label="الشعار المصغر (Mini Logo)"
            value={settingsMap.mini_logo || ''}
            onChange={(url) => setField('mini_logo', url)}
          />
          <ImageUploadField
            label="أيقونة الموقع (Favicon)"
            value={settingsMap.favicon_url || ''}
            onChange={(url) => setField('favicon_url', url)}
          />
          <ImageUploadField
            label="صورة المشاركة الاجتماعية (Open Graph)"
            value={settingsMap.og_image || ''}
            onChange={(url) => setField('og_image', url)}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          {[
            { key: 'color_navy', label: 'اللون الأساسي الداكن' },
            { key: 'color_primary', label: 'اللون التفاعلي الأساسي' },
            { key: 'color_gold', label: 'لون التمييز الثانوي' },
            { key: 'color_bg', label: 'لون الخلفية العام' },
          ].map((c) => (
            <div key={c.key}>
              <label className="block text-xs font-bold text-slate-700 mb-1">{c.label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settingsMap[c.key] || '#0F172A'}
                  onChange={(e) => setField(c.key, e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
                />
                <input
                  type="text"
                  value={settingsMap[c.key] || ''}
                  onChange={(e) => setField(c.key, e.target.value)}
                  dir="ltr"
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Grid, Icons & Mobile Experience Customization */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#172554]">
              تخصيص الشبكة وعرض الأيقونات وتجربة الهاتف
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              تحكم بطريقة عرض أيقونات التصنيفات وشكلها وحجمها وعدد الأعمدة الشبكية على الهاتف والكمبيوتر.
            </p>
          </div>
          <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 shrink-0">
            <span className="text-xs font-bold text-slate-500">معاينة الأيقونة:</span>
            <CategoryVisual
              icon="Store"
              image="/src/assets/images/banner_business_showcase_1796196264835.jpg"
              name="المتاجر"
              mode={uiDisplay.categoryDisplayMode}
              shape={uiDisplay.categoryIconShape}
              size={uiDisplay.categoryIconSize}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نمط عرض التصنيفات</label>
            <select
              value={uiDisplay.categoryDisplayMode}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryDisplayMode: e.target.value as CategoryDisplayMode,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="icon">أيقونة ملونة فقط</option>
              <option value="image">صورة التصنيف المصغرة</option>
              <option value="both">أيقونة فوق خلفية الصورة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">شكل إطار الأيقونة</label>
            <select
              value={uiDisplay.categoryIconShape}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryIconShape: e.target.value as CategoryIconShape,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="rounded">زوايا دائرية حديثة</option>
              <option value="circle">دائري كامل</option>
              <option value="square">مربع بحواف خفيفة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">حجم الأيقونة</label>
            <select
              value={uiDisplay.categoryIconSize}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryIconSize: e.target.value as CategoryIconSize,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="sm">صغير (مكثف)</option>
              <option value="md">متوسط (متوازن)</option>
              <option value="lg">كبير (بارز)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العرض الافتراضي لصفحة الإعلانات</label>
            <select
              value={uiDisplay.defaultAdsView}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  defaultAdsView: e.target.value as 'grid' | 'list',
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="grid">عرض شبكي (بطاقات)</option>
              <option value="list">عرض قائمة (أفقي)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">أعمدة التصنيفات على الهاتف</label>
            <select
              value={uiDisplay.categoryMobileCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryMobileCols: Number(e.target.value) as 2 | 3 | 4,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={2}>عمودان في الصف (2)</option>
              <option value={3}>3 أعمدة في الصف (3)</option>
              <option value={4}>4 أعمدة مكثفة (4)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">أعمدة التصنيفات على الكمبيوتر</label>
            <select
              value={uiDisplay.categoryDesktopCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryDesktopCols: Number(e.target.value) as 4 | 6 | 8,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={4}>4 أعمدة</option>
              <option value={6}>6 أعمدة</option>
              <option value={8}>8 أعمدة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عرض بطاقات الإعلانات على الهاتف</label>
            <select
              value={uiDisplay.adsMobileCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  adsMobileCols: Number(e.target.value) as 1 | 2,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={2}>بطاقتان في الصف (شبكي)</option>
              <option value={1}>بطاقة واحدة عريضة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">أعمدة الإعلانات على الكمبيوتر</label>
            <select
              value={uiDisplay.adsDesktopCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  adsDesktopCols: Number(e.target.value) as 3 | 4,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={3}>3 أعمدة</option>
              <option value={4}>4 أعمدة</option>
            </select>
          </div>
        </div>
      </section>

      {/* Hero & Cities */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#172554] border-b border-slate-100 pb-3">
          نصوص القسم الرئيسي (Hero) والمدن
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان Hero</label>
            <input
              type="text"
              value={settingsMap.hero_title || ''}
              onChange={(e) => setField('hero_title', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              عنوان دعوة المعلنين (CTA)
            </label>
            <input
              type="text"
              value={settingsMap.advertise_cta_title || ''}
              onChange={(e) => setField('advertise_cta_title', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">وصف Hero</label>
          <textarea
            rows={2}
            value={settingsMap.hero_subtitle || ''}
            onChange={(e) => setField('hero_subtitle', e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">وصف دعوة المعلنين</label>
          <textarea
            rows={2}
            value={settingsMap.advertise_cta_subtitle || ''}
            onChange={(e) => setField('advertise_cta_subtitle', e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
        </div>
        <ImageUploadField
          label="صورة خلفية الصفحة الرئيسية (Hero Image)"
          value={settingsMap.hero_image || ''}
          onChange={(url) => setField('hero_image', url)}
        />
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            قائمة المدن المتاحة (كل مدينة في سطر)
          </label>
          <textarea
            rows={4}
            value={citiesText}
            onChange={(e) => setCitiesText(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
        </div>
      </section>

      {/* What's New Section Config */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#172554] border-b border-slate-100 pb-3">
          إدارة قسم الجديد (أحدث الإضافات)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-center">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#172554] cursor-pointer">
              <input
                type="checkbox"
                checked={whatsNew.visible}
                onChange={(e) => setWhatsNew((p) => ({ ...p, visible: e.target.checked }))}
              />
              <span>إظهار قسم الجديد</span>
            </label>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عدد العناصر</label>
            <input
              type="number"
              min={1}
              max={24}
              value={whatsNew.limit}
              onChange={(e) => setWhatsNew((p) => ({ ...p, limit: Number(e.target.value) || 6 }))}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ترتيب العناصر</label>
            <select
              value={whatsNew.sortBy}
              onChange={(e) =>
                setWhatsNew((p) => ({
                  ...p,
                  sortBy: e.target.value as 'newest' | 'most_viewed' | 'featured_first',
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="newest">الأحدث إضافة</option>
              <option value="featured_first">المميزة أولاً</option>
              <option value="most_viewed">الأكثر مشاهدة</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            أنواع المحتوى الظاهرة في قسم الجديد:
          </label>
          <div className="flex flex-wrap gap-3">
            {(Object.entries(AD_TYPE_LABELS) as Array<[AdType, string]>).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsNew.types.includes(k)}
                  onChange={() => toggleWhatsNewType(k)}
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Homepage Sections Order, Visibility & Titles */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
          ترتيب وإظهار وعناوين أقسام الصفحة الرئيسية
        </h3>
        <div className="space-y-2.5">
          {homeSections.map((sec, idx) => (
            <div
              key={sec.key}
              className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70"
            >
              <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    disabled={idx === 0}
                    className="min-w-[36px] min-h-[36px] rounded-lg bg-white border border-slate-200 disabled:opacity-40 flex items-center justify-center"
                    aria-label="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    disabled={idx === homeSections.length - 1}
                    className="min-w-[36px] min-h-[36px] rounded-lg bg-white border border-slate-200 disabled:opacity-40 flex items-center justify-center"
                    aria-label="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="sm:hidden text-xs font-bold text-slate-900 truncate">{sec.label}</span>
              </div>
              <div className="hidden sm:block text-xs font-bold text-slate-900 w-44 shrink-0">
                {sec.label}
              </div>
              <input
                type="text"
                value={sec.title}
                onChange={(e) => {
                  const next = [...homeSections];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setHomeSections(next);
                }}
                className="flex-1 h-10 sm:h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm sm:text-xs"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sec.visible}
                  onChange={(e) => {
                    const next = [...homeSections];
                    next[idx] = { ...next[idx], visible: e.target.checked };
                    setHomeSections(next);
                  }}
                />
                <span>ظاهر</span>
              </label>
            </div>
          ))}
        </div>
      </section>

      {/* Contact, Footer & Social Links */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#172554] border-b border-slate-100 pb-3">
          بيانات التواصل والتذييل وروابط التواصل الاجتماعي
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
            <input
              type="text"
              value={settingsMap.contact_phone || ''}
              onChange={(e) => setField('contact_phone', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رقم الواتساب (بدون +)
            </label>
            <input
              type="text"
              value={settingsMap.contact_whatsapp || ''}
              onChange={(e) => setField('contact_whatsapp', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              value={settingsMap.contact_email || ''}
              onChange={(e) => setField('contact_email', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العنوان الجغرافي</label>
            <input
              type="text"
              value={settingsMap.contact_address || ''}
              onChange={(e) => setField('contact_address', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">وصف التذييل (Footer)</label>
            <input
              type="text"
              value={settingsMap.footer_description || ''}
              onChange={(e) => setField('footer_description', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نص حقوق الملكية</label>
            <input
              type="text"
              value={settingsMap.copyright_text || ''}
              onChange={(e) => setField('copyright_text', e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
        </div>

        {/* Social Links */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">روابط التواصل الاجتماعي</label>
            <button
              type="button"
              onClick={() =>
                setSocials((p) => [
                  ...p,
                  { platform: '', url: 'https://', isActive: true, sortOrder: p.length + 1 },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة رابط</span>
            </button>
          </div>
          {socials.map((soc, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row gap-2 sm:items-center p-2.5 sm:p-0 rounded-xl bg-slate-50 sm:bg-transparent border sm:border-0 border-slate-200">
              <input
                type="text"
                placeholder="المنصة (مثال: X)"
                value={soc.platform}
                onChange={(e) => {
                  const next = [...socials];
                  next[idx] = { ...next[idx], platform: e.target.value };
                  setSocials(next);
                }}
                className="w-full sm:w-40 h-10 sm:h-9 px-3 rounded-lg border border-slate-200 bg-white sm:bg-slate-50 text-sm sm:text-xs"
              />
              <input
                type="url"
                placeholder="https://..."
                value={soc.url}
                onChange={(e) => {
                  const next = [...socials];
                  next[idx] = { ...next[idx], url: e.target.value };
                  setSocials(next);
                }}
                className="flex-1 w-full h-10 sm:h-9 px-3 rounded-lg border border-slate-200 bg-white sm:bg-slate-50 text-sm sm:text-xs"
              />
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={soc.isActive}
                    onChange={(e) => {
                      const next = [...socials];
                      next[idx] = { ...next[idx], isActive: e.target.checked };
                      setSocials(next);
                    }}
                  />
                  <span>مفعل</span>
                </label>
                <button
                  type="button"
                  onClick={() => setSocials((p) => p.filter((_, i) => i !== idx))}
                  aria-label="حذف الرابط"
                  className="min-w-[38px] min-h-[38px] rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}</span>
        </button>
      </div>
    </form>
  );
}
