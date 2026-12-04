import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Plus,
  Trash2,
  Home,
  Palette,
  LayoutGrid,
  MapPin,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { CURRENCY_OPTIONS } from '../../lib/format.ts';
import {
  CategoryDisplayMode,
  CategoryIconShape,
  CategoryIconSize,
  SocialLink,
  UiDisplayConfig,
} from '../../types/daleel.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import { CategoryVisual } from '../../components/common/CategoryIcon.tsx';
import {
  AdminPageHeader,
  CollapsibleSection,
  LoadingState,
  StickyActionBar,
} from '../../components/admin/ui/index.ts';

const GENERAL_KEYS = [
  'site_name',
  'site_slogan',
  'default_currency',
  'site_description',
  'main_logo',
  'mini_logo',
  'favicon_url',
  'og_image',
  'color_navy',
  'color_primary',
  'color_gold',
  'color_bg',
  'contact_phone',
  'contact_whatsapp',
  'contact_email',
  'contact_address',
  'footer_description',
  'copyright_text',
] as const;

export function AdminSettingsView({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [citiesText, setCitiesText] = useState('');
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
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const buildSnapshot = (
    map: Record<string, string>,
    cities: string,
    ui: UiDisplayConfig,
    links: SocialLink[]
  ) => {
    const picked: Record<string, string> = {};
    for (const k of GENERAL_KEYS) {
      picked[k] = map[k] ?? '';
    }
    return JSON.stringify({ picked, cities, ui, links });
  };

  const currentSnapshot = useMemo(
    () => buildSnapshot(settingsMap, citiesText, uiDisplay, socials),
    [settingsMap, citiesText, uiDisplay, socials]
  );
  const isDirty = Boolean(savedSnapshot) && currentSnapshot !== savedSnapshot;
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    let active = true;
    adminFetch<{ settings: Record<string, string>; socialLinks: SocialLink[] }>(
      '/api/admin/settings',
      getFreshToken
    )
      .then((res) => {
        if (!active) return;
        const s = res.settings || {};
        let initCities = '';
        try {
          const parsedCities = JSON.parse(s.cities_list || '[]');
          initCities = Array.isArray(parsedCities) ? parsedCities.join('\n') : '';
        } catch {
          initCities = '';
        }
        let initUi: UiDisplayConfig = {
          categoryDisplayMode: 'icon',
          categoryIconShape: 'rounded',
          categoryIconSize: 'md',
          categoryMobileCols: 3,
          categoryDesktopCols: 8,
          adsMobileCols: 2,
          adsDesktopCols: 3,
          defaultAdsView: 'grid',
        };
        try {
          const parsedUi = JSON.parse(s.ui_display_config || '{}');
          if (parsedUi && typeof parsedUi === 'object') {
            initUi = { ...initUi, ...parsedUi };
          }
        } catch {
          // ignore
        }
        const initSocials = res.socialLinks || [];

        setSettingsMap(s);
        setCitiesText(initCities);
        setUiDisplay(initUi);
        setSocials(initSocials);
        setSavedSnapshot(buildSnapshot(s, initCities, initUi, initSocials));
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

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const latest = await adminFetch<{ settings: Record<string, string> }>(
        '/api/admin/settings',
        getFreshToken
      );

      const citiesArr = citiesText
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);

      const updatedFields: Record<string, string> = {};
      for (const k of GENERAL_KEYS) {
        if (settingsMap[k] !== undefined) {
          updatedFields[k] = settingsMap[k];
        }
      }

      const payloadSettings: Record<string, string> = {
        ...(latest.settings || {}),
        ...updatedFields,
        cities_list: JSON.stringify(citiesArr),
        ui_display_config: JSON.stringify(uiDisplay),
      };

      await adminFetch('/api/admin/settings', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify({
          settings: payloadSettings,
          socialLinks: socials,
        }),
      });
      setSavedSnapshot(currentSnapshot);
      await refreshBootstrap();
      showToast('تم حفظ جميع إعدادات المنصة والهوية بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState rows={5} />;
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="إعدادات المنصة والهوية البصرية"
        description="تعديل الشعارات، الألوان، المدن، تنسيق الشبكة والأيقونات، وبيانات التواصل والتذييل."
        actions={
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        }
      />

      {onNavigateTab && (
        <div className="rounded-2xl bg-[#F1F5F9] border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900 block mb-0.5">
              ترتيب أقسام الرئيسية وخلفية الواجهة ونصوص البحث:
            </strong>
            تُدار الآن بشكل موحد من صفحة «إدارة الصفحة الرئيسية».
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('homepage')}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Home className="w-4 h-4" />
            <span>فتح إدارة الصفحة الرئيسية</span>
          </button>
        </div>
      )}

      {/* 1. Identity & Logos */}
      <CollapsibleSection
        title="الهوية العامة والشعارات"
        subtitle="اسم المنصة، الشعار التسويقي، العملة، وصف SEO، والشعارات الأساسية."
        icon={Sparkles}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنصة</label>
            <input
              type="text"
              value={settingsMap.site_name || ''}
              onChange={(e) => setField('site_name', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الشعار التسويقي</label>
            <input
              type="text"
              value={settingsMap.site_slogan || ''}
              onChange={(e) => setField('site_slogan', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العملة الافتراضية</label>
            <select
              value={settingsMap.default_currency || 'ر.ي'}
              onChange={(e) => setField('default_currency', e.target.value)}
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
      </CollapsibleSection>

      {/* 2. Colors & Theme */}
      <CollapsibleSection
        title="الألوان والمظهر العام"
        subtitle="تخصيص درجات الألوان الأساسية والتفاعلية والخلفية العامة للمنصة."
        icon={Palette}
        defaultOpen={false}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  className="w-11 h-11 rounded-lg border border-slate-200 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={settingsMap[c.key] || ''}
                  onChange={(e) => setField(c.key, e.target.value)}
                  dir="ltr"
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      {/* 3. Grid, Icons & Mobile Experience Customization */}
      <CollapsibleSection
        title="تخصيص الشبكة وعرض الأيقونات وتجربة الهاتف"
        subtitle="التحكم بشكل أيقونات التصنيفات وحجمها وعدد الأعمدة على الهاتف والكمبيوتر."
        icon={LayoutGrid}
        defaultOpen={false}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2">
          <div className="text-xs text-slate-500">
            تُطبّق هذه التغييرات مباشرة على شبكة التصنيفات وبطاقات الإعلانات للزوار.
          </div>
          <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 shrink-0 self-start sm:self-auto">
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
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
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
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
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
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="sm">صغير (مكثف)</option>
              <option value="md">متوسط (متوازن)</option>
              <option value="lg">كبير (بارز)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              العرض الافتراضي لصفحة الإعلانات
            </label>
            <select
              value={uiDisplay.defaultAdsView}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  defaultAdsView: e.target.value as 'grid' | 'list',
                }))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="grid">عرض شبكي (بطاقات)</option>
              <option value="list">عرض قائمة (أفقي)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              أعمدة التصنيفات على الهاتف
            </label>
            <select
              value={uiDisplay.categoryMobileCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryMobileCols: Number(e.target.value) as 2 | 3 | 4,
                }))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={2}>عمودان في الصف (2)</option>
              <option value={3}>3 أعمدة في الصف (3)</option>
              <option value={4}>4 أعمدة مكثفة (4)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              أعمدة التصنيفات على الكمبيوتر
            </label>
            <select
              value={uiDisplay.categoryDesktopCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  categoryDesktopCols: Number(e.target.value) as 4 | 6 | 8,
                }))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={4}>4 أعمدة</option>
              <option value={6}>6 أعمدة</option>
              <option value={8}>8 أعمدة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              عرض بطاقات الإعلانات على الهاتف
            </label>
            <select
              value={uiDisplay.adsMobileCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  adsMobileCols: Number(e.target.value) as 1 | 2,
                }))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={2}>بطاقتان في الصف (شبكي)</option>
              <option value={1}>بطاقة واحدة عريضة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              أعمدة الإعلانات على الكمبيوتر
            </label>
            <select
              value={uiDisplay.adsDesktopCols}
              onChange={(e) =>
                setUiDisplay((p) => ({
                  ...p,
                  adsDesktopCols: Number(e.target.value) as 3 | 4,
                }))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value={3}>3 أعمدة</option>
              <option value={4}>4 أعمدة</option>
            </select>
          </div>
        </div>
      </CollapsibleSection>

      {/* 4. Cities List */}
      <CollapsibleSection
        title="المدن والمناطق المتاحة"
        subtitle="إدارة المدن التي تظهر في البحث والنماذج."
        icon={MapPin}
        defaultOpen={false}
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            قائمة المدن المتاحة في البحث والنماذج (كل مدينة في سطر)
          </label>
          <textarea
            rows={4}
            value={citiesText}
            onChange={(e) => setCitiesText(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
        </div>
      </CollapsibleSection>

      {/* 5. Contact, Footer & Social Links */}
      <CollapsibleSection
        title="بيانات التواصل والتذييل وروابط التواصل الاجتماعي"
        subtitle="أرقام الهاتف والواتساب والبريد والعنوان وروابط الشبكات الاجتماعية."
        icon={Phone}
        defaultOpen={false}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
            <input
              type="text"
              value={settingsMap.contact_phone || ''}
              onChange={(e) => setField('contact_phone', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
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
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              value={settingsMap.contact_email || ''}
              onChange={(e) => setField('contact_email', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العنوان الجغرافي</label>
            <input
              type="text"
              value={settingsMap.contact_address || ''}
              onChange={(e) => setField('contact_address', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              وصف التذييل (Footer)
            </label>
            <input
              type="text"
              value={settingsMap.footer_description || ''}
              onChange={(e) => setField('footer_description', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نص حقوق الملكية</label>
            <input
              type="text"
              value={settingsMap.copyright_text || ''}
              onChange={(e) => setField('copyright_text', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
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
              className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-[#F1F5F9] text-xs font-bold text-slate-900 hover:bg-slate-200"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة رابط</span>
            </button>
          </div>
          {socials.map((soc, idx) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row gap-2 sm:items-center p-2.5 sm:p-0 rounded-xl bg-slate-50 sm:bg-transparent border sm:border-0 border-slate-200"
            >
              <input
                type="text"
                placeholder="المنصة (مثال: X)"
                value={soc.platform}
                onChange={(e) => {
                  const next = [...socials];
                  next[idx] = { ...next[idx], platform: e.target.value };
                  setSocials(next);
                }}
                className="w-full sm:w-40 h-11 px-3 rounded-lg border border-slate-200 bg-white sm:bg-slate-50 text-sm sm:text-xs"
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
                className="flex-1 w-full h-11 px-3 rounded-lg border border-slate-200 bg-white sm:bg-slate-50 text-sm sm:text-xs"
              />
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs min-h-[40px]">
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
                  className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      <StickyActionBar
        visible={isDirty}
        aboveBottomNav
        statusText="لديك تعديلات غير محفوظة في إعدادات المنصة"
      >
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
        </button>
      </StickyActionBar>
    </form>
  );
}
